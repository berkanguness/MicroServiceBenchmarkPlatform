# Night chain (21 Dec 2026), v2. Runs the rest of the night plan without user input, detached from the Claude session:
# round 1  ON/OFF analysis -> client cancel (<= 30 min) -> S8b (<= 150 min, incl. its single pre-registered re-run)
# round 2  only unfinished work, each task <= half its round-1 budget, round total <= 120 min
# round 3  only still-unfinished work, each task <= a quarter, round total <= 75 min
# then     night report, SHA inventory, scope section, Git commit/push and draft PR, all under the verified Azra identity.
# Every step has its own error boundary and a real deadline. No load starts after -NoNewLoadAfter; at -HardStop
# everything of ours is stopped and the database, service and monitoring are left healthy.
param(
  [Parameter(Mandatory)][int]$WaitPid,
  [Parameter(Mandatory)][string]$Work,
  [datetime]$NoNewLoadAfter = '2026-12-21T09:30:00',
  [datetime]$HardStop = '2026-12-21T10:30:00',
  [string]$StubDir,          # test mode: runners and analysis replaced by scripts in this folder, no Docker/Acer/Git writes
  [switch]$NoGit,
  [double]$ChildGraceMinutes = 8   # extra time for the trial already running when the start limit passes
)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$k6dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = (Resolve-Path (Join-Path $k6dir '..\..')).Path
$test = [bool]$StubDir
if ($test) { $NoGit = $true }
$status = Join-Path $Work 'night-chain-status.json'; $log = Join-Path $Work 'night-chain.log'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$pwsh = (Get-Command pwsh).Source
# Runner script paths. Named apart from per-step results: PowerShell names are case-insensitive, so a local $r once hid
# this table and the S8b re-run started with -File '' (21 Dec 02:49, exit 64).
$script:RunnerPaths = @{
  onoffAnalyze = if ($test) { Join-Path $StubDir 'analyze.ps1' } else { $null }
  cancel = if ($test) { Join-Path $StubDir 'cancel.ps1' } else { Join-Path $k6dir 'client-cancel\run-cancel.ps1' }
  s8b    = if ($test) { Join-Path $StubDir 's8b.ps1' }    else { Join-Path $k6dir 's8b-outage\run-s8b.ps1' }
}
$state = [ordered]@{ pid=$PID; version=2; test=$test; startedAt=(Get-Date).ToString('o'); noNewLoadAfter=$NoNewLoadAfter.ToString('o'); hardStop=$HardStop.ToString('o'); step='start'; steps=[ordered]@{}; heartbeat=$null }
function Save { $state.heartbeat = (Get-Date).ToString('o'); [IO.File]::WriteAllText($status, ($state | ConvertTo-Json -Depth 10), $utf8) }
function Log($m) { Add-Content $log ('{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m) }
function Step($name, $info) { $state.step = $name; $state.steps[$name] = $info; Save; Log "$name $(ConvertTo-Json $info -Compress -Depth 6)" }
function Min([datetime[]]$t) { ($t | Sort-Object)[0] }
$reportBy = $HardStop.AddMinutes(-45)   # last hour is for closing; child deadlines never pass this

function Assert-Normal {
  if ($test) { return [ordered]@{ at=(Get-Date).ToString('o'); healthy=$true; test=$true } }
  try {
    if ((docker inspect -f '{{.State.Running}}' lab-postgres) -ne 'true') { Log 'SAFETY: starting lab-postgres'; docker start lab-postgres | Out-Null }
    $deadline = (Get-Date).AddSeconds(180)
    while (((docker inspect -f '{{.State.Health.Status}}' lab-postgres) -ne 'healthy' -or (docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy') -and (Get-Date) -lt $deadline) { Start-Sleep 3 }
    $prom = (Invoke-WebRequest 'http://127.0.0.1:8081/actuator/prometheus' -SkipHttpErrorCheck -TimeoutSec 5).StatusCode
    $info = Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 5
    $o = [ordered]@{ at=(Get-Date).ToString('o'); postgres=(docker inspect -f '{{.State.Health.Status}}' lab-postgres); service=(docker inspect -f '{{.State.Health.Status}}' lab-result-service)
      monitoringOn=($prom -eq 200); backend=$info.build.git.sha; dataset=$info.lab.dataset.checksumSha256 }
    $o.healthy = $o.postgres -eq 'healthy' -and $o.service -eq 'healthy' -and $o.monitoringOn -and $o.dataset -eq 'a6d4e0a7507fd54ec62b0e8e540092e0f92e8ed8ebf559ea2ab8cd2d307dfd7d'
    return $o
  } catch { return [ordered]@{ at=(Get-Date).ToString('o'); healthy=$false; error=$_.Exception.Message } }
}
function Stop-AcerK6 {   # ask our generator script on Acer to stop its k6 (it watches controller.cancel)
  if ($test) { Log 'TEST: Stop-AcerK6 called'; return }
  $cfg = Join-Path $Work 's8b-run1\acer-ssh.config'; if (!(Test-Path $cfg)) { return }
  & 'C:\Windows\System32\OpenSSH\ssh.exe' -F $cfg acer-gen "Get-ChildItem `$env:LOCALAPPDATA\YM491\S8b-Runs -Directory -EA SilentlyContinue | Sort-Object LastWriteTime -Desc | Select-Object -First 1 | ForEach-Object { Set-Content (Join-Path `$_.FullName 'controller.cancel') 'night-chain-deadline' }" 2>$null | Out-Null
}
# Runs a script in its own pwsh with a hard deadline; on expiry the whole process tree is stopped.
function Invoke-Child([string]$Name, [string]$File, [string[]]$ArgList, [datetime]$Deadline, [scriptblock]$OnTimeout) {
  $out = Join-Path $Work "$Name.out"; $err = Join-Path $Work "$Name.err"
  $p = Start-Process -FilePath $pwsh -ArgumentList (@('-NoProfile', '-File', "`"$File`"") + $ArgList) -PassThru -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err
  $state.steps["$Name-child"] = @{ pid=$p.Id; deadline=$Deadline.ToString('o') }; Save
  while (!$p.HasExited -and (Get-Date) -lt $Deadline) { Start-Sleep 5; Save }
  if (!$p.HasExited) {
    Log "${Name}: deadline $Deadline reached, stopping PID $($p.Id) tree"
    if ($OnTimeout) { try { & $OnTimeout } catch { Log "${Name} OnTimeout error: $($_.Exception.Message)" } }
    & taskkill.exe /PID $p.Id /T /F 2>$null | Out-Null; $p.WaitForExit(30000) | Out-Null
    return @{ exit=$null; timedOut=$true }
  }
  $p.WaitForExit(); return @{ exit=$p.ExitCode; timedOut=$false }
}
# One task inside its own error boundary; the environment is checked afterwards whatever happened.
$stopLoad = $false
function Run-Task([string]$Name, [scriptblock]$Body) {
  $t0 = Get-Date; $info = [ordered]@{ startedAt=$t0.ToString('o') }
  try { $bodyResult = & $Body; if ($bodyResult) { foreach ($k in $bodyResult.Keys) { $info[$k] = $bodyResult[$k] } }; if (!$info.Contains('status')) { $info.status = 'finished' } }
  catch { $info.status = 'error'; $info.error = $_.Exception.Message; $info.line = $_.InvocationInfo.ScriptLineNumber }
  $info.endedAt = (Get-Date).ToString('o'); $info.minutes = [math]::Round(((Get-Date) - $t0).TotalMinutes, 1)
  $info.normal = Assert-Normal
  if (!$info.normal.healthy) { $script:stopLoad = $true; Log "${Name}: environment not healthy afterwards; no further load" }
  Step $Name $info
}
function Load-Allowed([int]$NeedMinutes) { -not $stopLoad -and (Get-Date) -lt $NoNewLoadAfter -and (Get-Date).AddMinutes($NeedMinutes) -lt $reportBy }

# ---------- Git (mandatory Azra identity) ----------
$AZRA_NAME = 'Azra Tunçsezen'; $AZRA_MAIL = '86585315+azratuncsezen@users.noreply.github.com'; $BRANCH = 'azra/final-delivery-20261221'
function Get-Token { $t = "protocol=https`nhost=github.com`nusername=azratuncsezen`n`n" | git -C $repo credential fill 2>$null | Where-Object { $_ -like 'password=*' }; if ($t) { $t.Substring(9) } }
function Test-Identity {
  $env:GIT_AUTHOR_NAME = $null; $env:GIT_AUTHOR_EMAIL = $null; $env:GIT_COMMITTER_NAME = $null; $env:GIT_COMMITTER_EMAIL = $null
  $a = (git -C $repo var GIT_AUTHOR_IDENT) -replace ' \d+ [+-]\d+$', ''; $c = (git -C $repo var GIT_COMMITTER_IDENT) -replace ' \d+ [+-]\d+$', ''
  $b = (git -C $repo branch --show-current).Trim(); $want = "$AZRA_NAME <$AZRA_MAIL>"
  $acct = $null; try { $tok = Get-Token; $u = Invoke-RestMethod 'https://api.github.com/user' -Headers @{ Authorization = "Bearer $tok" } -TimeoutSec 20; $acct = "$($u.login) $($u.id)" } catch { $acct = 'error: ' + $_.Exception.Message } finally { $tok = $null }
  $ok = $a -eq $want -and $c -eq $want -and $b -eq $BRANCH -and $acct -eq 'azratuncsezen 86585315'
  return [ordered]@{ ok=$ok; author=$a; committer=$c; branch=$b; pushAccount=$acct }
}
function Commit-Push([string]$Message, [string[]]$Paths) {
  if ($NoGit) { return @{ git='skipped (test/NoGit)' } }
  $id = Test-Identity
  if (!$id.ok) { Log "GIT BLOCKED: identity not verified $(ConvertTo-Json $id -Compress)"; return @{ git='blocked: identity not verified'; identity=$id } }
  git -C $repo add -- $Paths
  if (!(git -C $repo diff --cached --name-only)) { return @{ git='nothing to commit'; identity=$id } }
  git -C $repo commit -q -m "$Message`n`nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
  if ($LASTEXITCODE) { return @{ git="commit failed ($LASTEXITCODE)"; identity=$id } }
  $meta = git -C $repo log -1 --format='%H|%an <%ae>|%cn <%ce>'; $h, $am, $cm = $meta -split '\|'
  if ($am -ne "$AZRA_NAME <$AZRA_MAIL>" -or $cm -ne "$AZRA_NAME <$AZRA_MAIL>") { Log "GIT: commit $h metadata wrong; not pushing"; return @{ git='commit metadata mismatch; not pushed'; commit=$h } }
  git -C $repo push -q origin $BRANCH 2>&1 | Out-Null
  $remote = ((git -C $repo ls-remote origin "refs/heads/$BRANCH") -split "`t")[0]
  return @{ git=$(if ($remote -eq $h) { 'pushed' } else { "push not confirmed (remote $remote)" }); commit=$h; identity=$id }
}
function Update-PR([string]$Body) {
  if ($NoGit) { return @{ pr='skipped (test/NoGit)' } }
  $id = Test-Identity; if (!$id.ok) { return @{ pr='blocked: identity not verified' } }
  $tok = Get-Token; $h = @{ Authorization = "Bearer $tok"; Accept = 'application/vnd.github+json' }
  try {
    $api = 'https://api.github.com/repos/berkanguness/MicroServiceBenchmarkPlatform'
    $open = @(Invoke-RestMethod "$api/pulls?state=open&head=berkanguness:$BRANCH" -Headers $h -TimeoutSec 30)
    if ($open.Count) { $pr = Invoke-RestMethod "$api/pulls/$($open[0].number)" -Method Patch -Headers $h -Body (@{ body=$Body } | ConvertTo-Json) -ContentType 'application/json'; return @{ pr='updated'; url=$pr.html_url; draft=$pr.draft } }
    $pr = Invoke-RestMethod "$api/pulls" -Method Post -Headers $h -ContentType 'application/json' -Body (@{ title='YM491: Azra teknik kapanış — ölçümler, kanıtlar ve QA (taslak)'; head=$BRANCH; base='main'; draft=$true; body=$Body } | ConvertTo-Json)
    return @{ pr='created (draft)'; url=$pr.html_url; draft=$pr.draft }
  } catch { return @{ pr='error: ' + $_.Exception.Message } } finally { $tok = $null; $h = $null }
}

Save; Log "chain v2 started (test=$test), waiting for PID $WaitPid"
try {
  # ---------- round 1 ----------
  Run-Task 'r1-wait-onoff' {
    while ((Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) -and (Get-Date) -lt $NoNewLoadAfter) { Start-Sleep 20; Save }
    if (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) { return @{ status='timeout: ON/OFF re-run still running at 09:30 (not ours to kill)' } }
    @{ status='finished'; lastLog=@(Get-Content (Join-Path $Work 'onoff-run4\run.log') -Tail 2 -ErrorAction SilentlyContinue) }
  }
  Run-Task 'r1-onoff-analysis' {
    if ($test) { $o = & $pwsh -NoProfile -File $script:RunnerPaths.onoffAnalyze 2>&1 | Out-String; $code = $LASTEXITCODE }
    else { $o = node (Join-Path $k6dir 'monitoring-overhead\analyze.mjs') (Join-Path $Work 'onoff-run4') 2>&1 | Out-String; $code = $LASTEXITCODE }
    if ($code) { throw "analysis exit $code`: $o" }
    @{ overall=$o.Trim() }
  }
  $cancelOk = { param($dir) $f = Join-Path $dir 'results.json'; (Test-Path $f) -and @((Get-Content $f -Raw | ConvertFrom-Json).results).Count -ge 9 }
  Run-Task 'r1-cancel' {
    if (!(Load-Allowed 30)) { return @{ status='skipped: time' } }
    $childResult = Invoke-Child 'cancel-run1' $script:RunnerPaths.cancel @('-OutRoot', "`"$(Join-Path $Work 'cancel-run1')`"") (Min @((Get-Date).AddMinutes(30), $reportBy))
    @{ status=$(if ($childResult.timedOut) { 'timeout' } elseif ($childResult.exit) { "exit $($childResult.exit)" } elseif (& $cancelOk (Join-Path $Work 'cancel-run1')) { 'finished' } else { 'incomplete results' }); exit=$childResult.exit }
  }
  $s8bOut = Join-Path $Work 's8b-run1'
  $s8bState = { # slots planned / done / invalid-attempt-1, from the runner's own files
    if ($test) { return @{ notRun=@(Get-Content (Join-Path $StubDir 'notrun.txt') -ErrorAction SilentlyContinue | Where-Object { $_ }); invalid1=@(Get-Content (Join-Path $StubDir 'invalid1.txt') -ErrorAction SilentlyContinue | Where-Object { $_ }) } }
    if (!(Test-Path (Join-Path $s8bOut 'plan.json'))) { return @{ notRun=@('all'); invalid1=@() } }
    $planned = @((Get-Content (Join-Path $s8bOut 'plan.json') -Raw | ConvertFrom-Json).order | ForEach-Object { 'r{0}/{1}' -f $_.repetition, $_.protocol })
    $done = @(Get-ChildItem $s8bOut -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'events.json') } | ForEach-Object { $n = $_.Name -split '-'; "$($n[0])/$($n[1])" })
    $inv = node --input-type=module -e "import { analyze } from 'file:///$($k6dir.Replace('\','/'))/s8b-outage/analyze-s8b.mjs'; const a = analyze(process.argv[1]); console.log(Object.entries(a.slots).filter(([k, t]) => !t.valid && t.attempt === 1 && !a.trials.some((x) => x.repetition === t.repetition && x.protocol === t.protocol && x.attempt === 2)).map(([k]) => k).join(','))" $s8bOut
    @{ notRun=@($planned | Where-Object { $done -notcontains $_ }); invalid1=@("$inv".Trim() -split ',' | Where-Object { $_ }) }
  }
  $s8bStart = Get-Date; $s8bEnd1 = $s8bStart.AddMinutes(150)
  Run-Task 'r1-s8b' {
    if (!(Load-Allowed 10)) { return @{ status='skipped: time' } }
    $notAfter = Min @($NoNewLoadAfter, $s8bEnd1, $reportBy)
    $childResult = Invoke-Child 's8b-run1' $script:RunnerPaths.s8b @('-OutRoot', "`"$s8bOut`"", '-NotAfter', "`"$($notAfter.ToString('s'))`"") (Min @($notAfter.AddMinutes($ChildGraceMinutes), $reportBy)) { Stop-AcerK6 }
    $st = & $s8bState
    $info = @{ status=$(if ($childResult.timedOut) { 'timeout' } elseif ($childResult.exit) { "exit $($childResult.exit)" } else { 'finished' }); exit=$childResult.exit; notRun=$st.notRun; invalidAttempt1=$st.invalid1 }
    if ($st.invalid1.Count -and (Load-Allowed 10) -and (Get-Date) -lt $s8bEnd1) {   # the single pre-registered re-run, inside the 150 min budget
      $rr = Invoke-Child 's8b-rerun' $script:RunnerPaths.s8b (@('-OutRoot', "`"$s8bOut`"", '-NotAfter', "`"$((Min @($NoNewLoadAfter, $s8bEnd1, $reportBy)).ToString('s'))`"", '-Rerun') + ($st.invalid1 -join ',')) (Min @($s8bEnd1.AddMinutes($ChildGraceMinutes), $reportBy)) { Stop-AcerK6 }
      $info.rerun = @{ keys=$st.invalid1; exit=$rr.exit; timedOut=$rr.timedOut }
    }
    $info
  }
  # ---------- rounds 2 and 3: only unfinished work, with smaller budgets ----------
  foreach ($round in @(@{ n=2; div=2; total=120 }, @{ n=3; div=4; total=75 })) {
    $roundEnd = Min @((Get-Date).AddMinutes($round.total), $reportBy)
    Run-Task "r$($round.n)-cancel" {
      if (& $cancelOk (Join-Path $Work 'cancel-run1')) { return @{ status='not needed' } }
      if (Test-Path (Join-Path $Work 'cancel-run2')) { return @{ status='not repeated: round-2 attempt already made (same command would repeat)' } }
      $budget = 30 / $round.div
      if ($budget -lt 20) { return @{ status="not run: a full cancel run needs ~18-20 min, budget $budget min" } }
      if (!(Load-Allowed $budget)) { return @{ status='skipped: time' } }
      $childResult = Invoke-Child 'cancel-run2' $script:RunnerPaths.cancel @('-OutRoot', "`"$(Join-Path $Work 'cancel-run2')`"") (Min @((Get-Date).AddMinutes($budget), $roundEnd))
      @{ status=$(if ($childResult.timedOut) { 'timeout' } elseif ($childResult.exit) { "exit $($childResult.exit)" } else { 'finished' }); exit=$childResult.exit; note='diagnostic: round-1 run produced no complete results' }
    }
    Run-Task "r$($round.n)-s8b" {
      $st = & $s8bState
      if (!$st.notRun.Count) { return @{ status='not needed (no unstarted slots)'; invalidAfterRerun='see analysis' } }
      if ($st.notRun -contains 'all') { return @{ status='not run: no S8b plan (round 1 did not start)' } }
      $budget = 150 / $round.div
      if (!(Load-Allowed 10)) { return @{ status='skipped: time'; notRun=$st.notRun } }
      $notAfter = Min @($NoNewLoadAfter, (Get-Date).AddMinutes($budget), $roundEnd)
      $childResult = Invoke-Child "s8b-r$($round.n)" $script:RunnerPaths.s8b (@('-OutRoot', "`"$s8bOut`"", '-NotAfter', "`"$($notAfter.ToString('s'))`"", '-Missing', '-Rerun') + ($st.notRun -join ',')) (Min @($notAfter.AddMinutes($ChildGraceMinutes), $reportBy)) { Stop-AcerK6 }
      @{ status=$(if ($childResult.timedOut) { 'timeout' } elseif ($childResult.exit) { "exit $($childResult.exit)" } else { 'finished' }); slots=$st.notRun }
    }
  }
  Run-Task 's8b-analysis' {
    if ($test -or !(Test-Path (Join-Path $s8bOut 'plan.json'))) { return @{ status='skipped' } }
    $o = node (Join-Path $k6dir 's8b-outage\analyze-s8b.mjs') $s8bOut 2>&1 | Out-String; if ($LASTEXITCODE) { throw "analyze-s8b exit $LASTEXITCODE`: $o" }
    @{ overall=$o.Trim() }
  }
} finally {
  # ---------- closing: always ----------
  Run-Task 'close-environment' { @{ note='database started if needed, service and monitoring checked' } }
  Run-Task 'report' {
    if ($test) { return @{ status='skipped (test)' } }
    $o = node (Join-Path $repo 'docs\qa\teslim\make-night-report.mjs') $Work 2>&1 | Out-String; if ($LASTEXITCODE) { throw "report exit $LASTEXITCODE`: $o" }
    @{ summary=$o.Trim() }
  }
  Run-Task 'git' {
    $g = Commit-Push 'Night results: ON/OFF, client cancel, S8b, report and SHA inventory' @('docs/qa/teslim')
    $body = "Taslak PR: Azra'nın YM491 teknik kapanışı. Main'e merge edilmeyecek; açık işler GECE-RAPORU.md ve KAPSAM-ESLESTIRME-AZRA.md'de.`n`n" + ($(if (Test-Path (Join-Path $repo 'docs\qa\teslim\GECE-RAPORU.md')) { (Get-Content (Join-Path $repo 'docs\qa\teslim\GECE-RAPORU.md') -TotalCount 14) -join "`n" } else { '' })) + "`n`n🤖 Generated with [Claude Code](https://claude.com/claude-code)"
    $g + (Update-PR $body)
  }
  $state.step = 'done'; Save; Log 'chain v2 done'
}
