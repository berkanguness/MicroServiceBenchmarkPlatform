# S8b: PostgreSQL outage under load (pre-registered in PROTOKOL.md). Merve controller, Acer load generator.
# Per trial: unchanged deployment (monitoring ON), open-model S1 at 200 req/s from Acer (30 s warm-up + 300 s
# measurement), lab-postgres stopped at measurement second 60 and started exactly 10 s after it stopped.
# Official campaigns are not touched; this never calls campaign.mjs or run.ps1.
param(
  [Parameter(Mandatory)][string]$OutRoot,
  [int]$Repetitions = 3,
  [int]$Rate = 200, [int]$PreAllocated = 50, [int]$MaxVus = 100,
  [int]$WarmupSeconds = 30, [int]$Seconds = 300, [int]$OutageAtSecond = 60, [int]$OutageSeconds = 10,
  [string]$GeneratorHost = '192.168.1.36', [string]$GeneratorUser = 'Mert Tunçsezen', [string]$TargetHost = '192.168.1.48',
  [string]$BackendSha = 'f5230d954ab7648b193c6ca5fe98eafeef62e755',
  # Pre-registered single re-run of invalid trials (PROTOKOL.md): keys like 'r1/grpc', run as attempt 2 with the saved plan.
  [string[]]$Rerun,
  # Planned slots that were never started (time limit): run them as attempt 1 with the saved plan (night plan round 2/3).
  [switch]$Missing,
  # Night plan time limit: no trial starts after this local time (the running trial finishes within its fixed length).
  [datetime]$NotAfter = [datetime]::MaxValue
)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$qaRoot = (Resolve-Path (Join-Path $here '..\..\..')).Path
Import-Module (Join-Path $here '..\resource-guard.psm1') -Force
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($Path, $Value) { [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Value -Depth 20), $utf8) }
function Log($m) { $l = '{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m; Write-Host $l; Add-Content (Join-Path $OutRoot 'run.log') $l }
New-Item -ItemType Directory -Force $OutRoot | Out-Null
$ssh = 'C:\Windows\System32\OpenSSH\ssh.exe'; $scp = 'C:\Windows\System32\OpenSSH\scp.exe'
$sshConfig = Join-Path $OutRoot 'acer-ssh.config'
[IO.File]::WriteAllText($sshConfig, "Host acer-gen`n  HostName $GeneratorHost`n  User `"$GeneratorUser`"`n  IdentityFile `"$(Join-Path $HOME '.ssh\ym491_ed25519')`"`n  BatchMode yes`n  ConnectTimeout 10`n", $utf8)
# -n (stdin from NUL): without it a poll in a hidden console returns only after the long k6 ssh session ends (measured 21 Dec: 26.6 s vs 2.7 s).
function Invoke-Acer([string]$Command) { & $ssh -n -F $sshConfig acer-gen $Command }
$MarkerWaitSeconds = 150  # Acer preflight is at most 12 x 5 s; the marker must appear within this bound
if (git -C $qaRoot status --porcelain -- tests/k6) { throw 'Commit tests/k6 before running.' }
$qaSha = (git -C $qaRoot rev-parse HEAD).Trim()
function Get-Info { Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 5 }
$info0 = Get-Info
if ($info0.build.git.sha -ne $BackendSha) { throw "backend $($info0.build.git.sha) is not $BackendSha" }
if ((Invoke-WebRequest 'http://127.0.0.1:8081/actuator/prometheus' -SkipHttpErrorCheck -TimeoutSec 5).StatusCode -ne 200) { throw 'Monitoring must be ON (bench,seed) for S8b.' }
$dataset = $info0.lab.dataset.checksumSha256
$planPath = Join-Path $OutRoot 'plan.json'
if ($Rerun) {
  $saved = Get-Content $planPath -Raw | ConvertFrom-Json
  foreach ($k in 'rate','preAllocatedVUs','maxVUs','warmupSeconds','seconds','outageAtSecond','outageSeconds') { if ($saved.$k -ne (Get-Variable -Name @{rate='Rate';preAllocatedVUs='PreAllocated';maxVUs='MaxVus';warmupSeconds='WarmupSeconds';seconds='Seconds';outageAtSecond='OutageAtSecond';outageSeconds='OutageSeconds'}[$k] -ValueOnly)) { throw "plan.json $k differs" } }
  if ($saved.dataset -ne $dataset) { throw 'dataset changed since the plan was saved' }
}
$plan = [ordered]@{ qaSha=$qaSha; backendSha=$BackendSha; dataset=$dataset; rate=$Rate; preAllocatedVUs=$PreAllocated; maxVUs=$MaxVus
  warmupSeconds=$WarmupSeconds; seconds=$Seconds; outageAtSecond=$OutageAtSecond; outageSeconds=$OutageSeconds; repetitions=$Repetitions
  order=@(); createdAt=[DateTimeOffset]::UtcNow.ToString('o') }
for ($r = 1; $r -le $Repetitions; $r++) { foreach ($k in 0..2) { $plan.order += [ordered]@{ repetition=$r; protocol=@('rest','graphql','grpc')[($k + $r - 1) % 3] } } }
$attempt = 1
if ($Rerun) { $attempt = $(if ($Missing) { 1 } else { 2 }); $plan.order = @($saved.order | Where-Object { $Rerun -contains ('r{0}/{1}' -f $_.repetition, $_.protocol) }); if ($plan.order.Count -ne $Rerun.Count) { throw 'unknown re-run key' }; Log "$(if ($Missing) { 'not-yet-run slots (attempt 1)' } else { 're-run (attempt 2, pre-registered once-only rule)' }): $($Rerun -join ', '); QA $qaSha" }
else { if (Test-Path $planPath) { throw 'plan.json exists: use -Rerun for the pre-registered re-run' }; Save-Json $planPath $plan
  Log ("plan sha256 {0}; QA {1} dataset {2}" -f (Get-FileHash $planPath).Hash.ToLower(), $qaSha, $dataset) }
& $scp -q -F $sshConfig (Join-Path $here 'acer-s8b-k6.ps1') 'acer-gen:AppData/Local/YM491/onoff/acer-s8b-k6.ps1'
if ($LASTEXITCODE) { throw 'Could not copy acer-s8b-k6.ps1' }
function Wait-AcerWindow { while ($true) { $n = Get-Date; if (($n.Hour % 2 -eq 1) -and $n.Minute -ge 40 -and $n.Minute -lt 53) { Log 'waiting for Acer maintenance window'; Start-Sleep 30 } else { return } } }
function Get-HostSample([string]$Phase) {
  $s = [ordered]@{ timestamp=[DateTimeOffset]::UtcNow.ToString('o'); phase=$Phase; availableMiB=$null; pagesPerSec=$null; hostCpuPercent=$null; monitorError=$null; containerFailure=$null; readinessFailure=$null }
  try { $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory; $p = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
    $s.availableMiB = [double]$m.AvailableMBytes; $s.pagesPerSec = [double]$m.PagesPersec; $s.hostCpuPercent = [double]$p.PercentProcessorTime } catch { $s.monitorError = $_.Exception.Message }
  [pscustomobject]$s
}
function Restore-Postgres { if ((docker inspect -f '{{.State.Running}}' lab-postgres) -ne 'true') { Log 'SAFETY: lab-postgres was not running; starting it'; docker start lab-postgres | Out-Null } }
try {
foreach ($row in $plan.order) {
  Wait-AcerWindow
  if ((Get-Date).AddSeconds($WarmupSeconds + $Seconds + 60) -gt $NotAfter) { Log "time limit $NotAfter reached; no further trials"; break }
  $id = [guid]::NewGuid().ToString('N'); $dir = Join-Path $OutRoot ("r{0}-{1}-a{2}-{3}" -f $row.repetition, $row.protocol, $attempt, $id.Substring(0,8)); New-Item -ItemType Directory $dir | Out-Null
  $before = Get-Info
  $events = [ordered]@{ id=$id; repetition=$row.repetition; protocol=$row.protocol; attempt=$attempt; qaSha=$qaSha; datasetBefore=$before.lab.dataset.checksumSha256 }
  $cmd = "pwsh -NoProfile -File `$env:LOCALAPPDATA\YM491\onoff\acer-s8b-k6.ps1 -RunId $id -Protocol $($row.protocol) -Rate $Rate -PreAllocated $PreAllocated -MaxVus $MaxVus -WarmupSeconds $WarmupSeconds -Seconds $Seconds -GitSha $qaSha -Dataset $dataset -TargetHost $TargetHost"
  $proc = Start-Process -FilePath $ssh -ArgumentList @('-n', '-F', "`"$sshConfig`"", 'acer-gen', $cmd) -NoNewWindow -PassThru -RedirectStandardOutput "$dir\ssh.out" -RedirectStandardError "$dir\ssh.err"
  $started = $null; $markerDeadline = (Get-Date).AddSeconds($MarkerWaitSeconds); $polls = 0; $badValue = $null
  while (!$proc.HasExited -and !$started -and (Get-Date) -lt $markerDeadline) {
    Start-Sleep 2; $polls++
    $t = Invoke-Acer "Get-Content `$env:LOCALAPPDATA\YM491\S8b-Runs\$id\k6.started -ErrorAction SilentlyContinue"
    if ($t) { $parsed = [DateTimeOffset]::MinValue; if ([DateTimeOffset]::TryParse("$t".Trim(), [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::None, [ref]$parsed)) { $started = $parsed } else { $badValue = "$t" } }
  }
  $events.markerPolls = $polls
  if (!$started) {
    $events.markerError = if ($badValue) { "k6.started not a timestamp: $badValue" } elseif ($proc.HasExited) { 'ssh/k6 ended before k6.started was read' } else { "k6.started not read within $MarkerWaitSeconds s" }
    Log "MARKER FAILURE r$($row.repetition) $($row.protocol): $($events.markerError); cancelling the Acer run"
    if (!$proc.HasExited) { Invoke-Acer "Set-Content `$env:LOCALAPPDATA\YM491\S8b-Runs\$id\controller.cancel 'marker-timeout'" | Out-Null }
  }
  $hostSamples = @(); $stop = $null
  if ($started) {
    $events.k6StartedAt = $started.ToString('o')
    $stopAt = $started.AddSeconds($WarmupSeconds + $OutageAtSecond)
    while ([DateTimeOffset]::UtcNow -lt $stopAt) { $hostSamples += Get-HostSample 'load'; if (!$stop) { $stop = Get-ResourceSafetyDecision -Samples $hostSamples }; Start-Sleep 2 }
    if (!$stop -and !$proc.HasExited) {
      $events.stopCommandAt = [DateTimeOffset]::UtcNow.ToString('o'); docker stop -t 10 lab-postgres | Out-Null; $stopped = [DateTimeOffset]::UtcNow
      $events.stoppedAt = $stopped.ToString('o')
      $startAt = $stopped.AddSeconds($OutageSeconds); while ([DateTimeOffset]::UtcNow -lt $startAt) { Start-Sleep -Milliseconds 100 }
      $events.startCommandAt = [DateTimeOffset]::UtcNow.ToString('o'); docker start lab-postgres | Out-Null
      $deadline = (Get-Date).AddSeconds(120)
      while ((docker inspect -f '{{.State.Health.Status}}' lab-postgres) -ne 'healthy' -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
      $events.postgresHealthyAt = [DateTimeOffset]::UtcNow.ToString('o')
    } else { Log "outage not injected (guard stop or k6 ended early)" }
    while (!$proc.HasExited) { $hostSamples += Get-HostSample 'load'; if (!$stop) { $stop = Get-ResourceSafetyDecision -Samples $hostSamples; if ($stop) { Invoke-Acer "Set-Content `$env:LOCALAPPDATA\YM491\S8b-Runs\$id\controller.cancel '$($stop.code)'" | Out-Null } }; Start-Sleep 5 }
  }
  $proc.WaitForExit()
  & $scp -q -F $sshConfig "acer-gen:AppData/Local/YM491/S8b-Runs/$id/*" "$dir/"
  $deadline = (Get-Date).AddSeconds(120)
  while ((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy' -and (Get-Date) -lt $deadline) { Start-Sleep 2 }
  $after = Get-Info
  $events.datasetAfter = $after.lab.dataset.checksumSha256; $events.datasetVerifiedAfter = $after.lab.dataset.verifiedAt
  $events.serviceHealthyAfter = (docker inspect -f '{{.State.Health.Status}}' lab-result-service) -eq 'healthy'
  $events.serviceRestarts = [int](docker inspect -f '{{.RestartCount}}' lab-result-service)
  $events.controllerGuardStop = $stop; $events.sshExit = $proc.ExitCode
  Save-Json "$dir\events.json" $events; Save-Json "$dir\host-samples.json" @($hostSamples)
  Log ("{0} r{1}: k6 ssh exit {2}, outage injected {3}" -f $row.protocol, $row.repetition, $proc.ExitCode, [bool]$events.startCommandAt)
  Start-Sleep 20
}
} finally { Restore-Postgres }
Log 'series finished'
