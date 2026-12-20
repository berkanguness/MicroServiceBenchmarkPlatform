# Night chain (21 Dec 2026): runs the remaining measurement steps in order without user input, detached from the
# Claude session. ON/OFF analysis -> client cancel -> S8b -> S8b single re-run of invalid trials -> safe end state.
# No new load starts after 09:30; everything stops by 10:30. Each step's limits come from its own PROTOKOL.md.
param(
  [Parameter(Mandatory)][int]$WaitPid,          # the running ON/OFF re-run host process
  [Parameter(Mandatory)][string]$Work,          # scratch folder holding onoff-run4 and the new output folders
  [datetime]$NoNewLoadAfter = '2026-12-21T09:30:00',
  [datetime]$HardStop = '2026-12-21T10:30:00'
)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$k6dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$status = Join-Path $Work 'night-chain-status.json'; $log = Join-Path $Work 'night-chain.log'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$state = [ordered]@{ pid=$PID; startedAt=(Get-Date).ToString('o'); step='wait-onoff'; steps=[ordered]@{}; heartbeat=$null }
function Save { $state.heartbeat = (Get-Date).ToString('o'); [IO.File]::WriteAllText($status, ($state | ConvertTo-Json -Depth 8), $utf8) }
function Log($m) { $l = '{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m; Add-Content $log $l }
function Step($name, $info) { $state.step = $name; $state.steps[$name] = $info; Save; Log "$name $(ConvertTo-Json $info -Compress -Depth 5)" }
function Assert-Normal {
  if ((docker inspect -f '{{.State.Running}}' lab-postgres) -ne 'true') { Log 'SAFETY: starting lab-postgres'; docker start lab-postgres | Out-Null }
  $deadline = (Get-Date).AddSeconds(180)
  while ((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy' -and (Get-Date) -lt $deadline) { Start-Sleep 3 }
  $prom = (Invoke-WebRequest 'http://127.0.0.1:8081/actuator/prometheus' -SkipHttpErrorCheck -TimeoutSec 5).StatusCode
  $info = Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 5
  [ordered]@{ at=(Get-Date).ToString('o'); postgres=(docker inspect -f '{{.State.Health.Status}}' lab-postgres); service=(docker inspect -f '{{.State.Health.Status}}' lab-result-service)
    monitoringOn=($prom -eq 200); backend=$info.build.git.sha; dataset=$info.lab.dataset.checksumSha256 }
}
Save; Log "chain started, waiting for PID $WaitPid"
try {
  while (Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) { Save; Start-Sleep 20 }
  $onoff = Join-Path $Work 'onoff-run4'
  Step 'onoff-rerun-ended' @{ at=(Get-Date).ToString('o'); lastLog=@(Get-Content (Join-Path $onoff 'run.log') -Tail 2) }
  $verdict = node (Join-Path $k6dir 'monitoring-overhead\analyze.mjs') $onoff 2>&1 | Out-String
  Step 'onoff-analysis' @{ at=(Get-Date).ToString('o'); overall=$verdict.Trim(); normal=(Assert-Normal) }

  if ((Get-Date) -lt $NoNewLoadAfter) {
    $t0 = Get-Date; $out = Join-Path $Work 'cancel-run1'
    Step 'cancel' @{ startedAt=$t0.ToString('o'); outRoot=$out; status='running' }
    & (Join-Path $k6dir 'client-cancel\run-cancel.ps1') -OutRoot $out *>> (Join-Path $Work 'cancel-run1.out')
    Step 'cancel' @{ startedAt=$t0.ToString('o'); endedAt=(Get-Date).ToString('o'); outRoot=$out; status='finished'; normal=(Assert-Normal) }
  } else { Step 'cancel' @{ status='skipped: after 09:30' } }

  if ((Get-Date) -lt $NoNewLoadAfter) {
    $t0 = Get-Date; $out = Join-Path $Work 's8b-run1'
    $notAfter = @($NoNewLoadAfter, $t0.AddMinutes(150)) | Sort-Object | Select-Object -First 1
    Step 's8b' @{ startedAt=$t0.ToString('o'); outRoot=$out; notAfter=$notAfter.ToString('o'); status='running' }
    & (Join-Path $k6dir 's8b-outage\run-s8b.ps1') -OutRoot $out -NotAfter $notAfter *>> (Join-Path $Work 's8b-run1.out')
    $a = node --input-type=module -e "import { analyze } from 'file:///$($k6dir.Replace('\','/'))/s8b-outage/analyze-s8b.mjs'; const a = analyze(process.argv[1]); console.log(Object.entries(a.slots).filter(([k, t]) => !t.valid && t.attempt === 1).map(([k]) => k).join(','))" $out
    $planned = @((Get-Content (Join-Path $out 'plan.json') -Raw | ConvertFrom-Json).order | ForEach-Object { 'r{0}/{1}' -f $_.repetition, $_.protocol })
    $done = @(Get-ChildItem $out -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'events.json') } | ForEach-Object { ($_.Name -split '-')[0] + '/' + ($_.Name -split '-')[1] })
    $notRun = @($planned | Where-Object { $done -notcontains $_ })
    Step 's8b' @{ startedAt=$t0.ToString('o'); endedAt=(Get-Date).ToString('o'); outRoot=$out; status='attempt-1 finished'; invalidAttempt1="$a"; notRun=$notRun; normal=(Assert-Normal) }
    if ($a -and (Get-Date) -lt $notAfter) {
      & (Join-Path $k6dir 's8b-outage\run-s8b.ps1') -OutRoot $out -Rerun @("$a".Trim() -split ',') -NotAfter $notAfter *>> (Join-Path $Work 's8b-run1.out')
      Step 's8b-rerun' @{ endedAt=(Get-Date).ToString('o'); keys="$a"; normal=(Assert-Normal) }
    }
    $s = node (Join-Path $k6dir 's8b-outage\analyze-s8b.mjs') $out 2>&1 | Out-String
    Step 's8b-analysis' @{ at=(Get-Date).ToString('o'); overall=$s.Trim() }
  } else { Step 's8b' @{ status='skipped: after 09:30' } }
} catch {
  Step 'error' @{ at=(Get-Date).ToString('o'); message=$_.Exception.Message; line=$_.InvocationInfo.ScriptLineNumber }
} finally {
  Step 'final-state' @{ at=(Get-Date).ToString('o'); normal=(Assert-Normal) }
  $state.step = 'done'; Save; Log 'chain done'
}
