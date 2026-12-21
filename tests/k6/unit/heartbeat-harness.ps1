# Drives controller-heartbeat.psm1 against unit/fake-ssh.ps1 and prints a JSON result for one scenario.
param([Parameter(Mandatory)][string]$Scenario, [Parameter(Mandatory)][string]$Dir)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '../controller-heartbeat.psm1') -Force
$pwshPath = (Get-Process -Id $PID).Path
$fake = Join-Path $PSScriptRoot 'fake-ssh.ps1'

function Set-Behavior($Default, $Calls = @()) {
  [IO.File]::WriteAllText((Join-Path $Dir 'behavior.json'), (@{ calls = @($Calls); default = $Default } | ConvertTo-Json -Depth 5))
}
function Get-Calls {
  $path = Join-Path $Dir 'calls.jsonl'
  if (!(Test-Path -LiteralPath $path)) { return @() }
  return @(Get-Content -LiteralPath $path | Where-Object { $_ } | ForEach-Object { $_ | ConvertFrom-Json })
}
function Start-Test([hashtable]$Options = @{}) {
  $arguments = @{
    SshPath = $pwshPath
    SshArgumentPrefix = @('-NoLogo', '-NoProfile', '-File', $fake, $Dir)
    CommandPrefix = 'fake '
    HeartbeatScriptTemplate = 'HEARTBEAT {{TIMESTAMP}}'
    CancelScript = 'CANCEL-SCRIPT'
    IntervalSeconds = 0.2
    CallTimeoutSeconds = 5
    FailureBudgetSeconds = 10
    MonitorStaleSeconds = 10
  }
  foreach ($key in $Options.Keys) { $arguments[$key] = $Options[$key] }
  return Start-ControllerHeartbeat @arguments
}
function Wait-Until([scriptblock]$Condition, [double]$Seconds) {
  $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
  while ([DateTime]::UtcNow -lt $deadline) { if (& $Condition) { return $true }; Start-Sleep -Milliseconds 50 }
  return [bool](& $Condition)
}
function Test-PidAlive([int]$ProcessId) { return [bool](Get-Process -Id $ProcessId -ErrorAction SilentlyContinue) }

$ok = @{ delay = 0; exit = 0; out = '' }
$result = [ordered]@{ scenario = $Scenario }

switch ($Scenario) {
  'delayed-sampling' {
    # The "monitor" blocks for 3 s (slow Get-ResourceSample / Save-Json); heartbeats must keep flowing.
    Set-Behavior $ok
    $hb = Start-Test
    Set-ControllerMonitorProgress $hb
    Start-Sleep -Seconds 3
    Set-ControllerMonitorProgress $hb
    $result.heartbeatsDuringBlock = @(Get-Calls | Where-Object kind -eq 'heartbeat').Count
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Stop-ControllerHeartbeat $hb
    $result.timestampReplaced = (@(Get-Calls | Where-Object { !$_.timestampReplaced }).Count -eq 0)
  }
  'stalled-monitor' {
    Set-Behavior $ok
    $hb = Start-Test @{ MonitorStaleSeconds = 1 }
    $result.detected = Wait-Until { Get-ControllerHeartbeatFailure $hb } 8
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Start-Sleep -Milliseconds 300
    $before = @(Get-Calls | Where-Object kind -eq 'heartbeat').Count
    Start-Sleep -Milliseconds 900
    $result.heartbeatsAfterFailure = @(Get-Calls | Where-Object kind -eq 'heartbeat').Count - $before
    $result.cancelCalls = @(Get-Calls | Where-Object kind -eq 'cancel').Count
    $result.cancelSent = [bool]$hb.State.cancelSent
    Stop-ControllerHeartbeat $hb
  }
  'transient-failure' {
    Set-Behavior $ok @(@{ delay = 0; exit = 1; err = 'Remote run directory is missing.' }, @{ delay = 0; exit = 1; err = 'Remote run directory is missing.' })
    $hb = Start-Test @{ FailureBudgetSeconds = 5 }
    # Observe the retry outcome, not an arbitrary process startup delay.
    $null = Wait-Until { $hb.State.successCount -ge 1 -or (Get-ControllerHeartbeatFailure $hb) } 5
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Stop-ControllerHeartbeat $hb
    $report = Get-ControllerHeartbeatReport $hb
    $result.failureCount = $report.failureCount
    $result.successCount = $report.successCount
    $result.firstEntryError = $report.entries[0].error
  }
  'fatal-failure' {
    Set-Behavior @{ delay = 0; exit = 1; out = ''; err = 'boom-ssh-down' }
    $hb = Start-Test @{ FailureBudgetSeconds = 1 }
    $result.detected = Wait-Until { Get-ControllerHeartbeatFailure $hb } 8
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Start-Sleep -Milliseconds 400
    $before = (Get-Calls).Count
    Start-Sleep -Milliseconds 800
    $result.callsAfterFailure = (Get-Calls).Count - $before
    Stop-ControllerHeartbeat $hb
  }
  'hung-call' {
    Set-Behavior $ok @(@{ delay = 30000; exit = 0; out = '' })
    $hb = Start-Test @{ CallTimeoutSeconds = 1; FailureBudgetSeconds = 10 }
    $null = Wait-Until { (Get-ControllerHeartbeatReport $hb).successCount -ge 1 } 8
    $report = Get-ControllerHeartbeatReport $hb
    $result.firstTimedOut = [bool]$report.entries[0].timedOut
    $result.successCount = $report.successCount
    $result.failure = Get-ControllerHeartbeatFailure $hb
    $first = Get-Calls | Select-Object -First 1
    $result.hungProcessAlive = Test-PidAlive ([int]$first.pid)
    Stop-ControllerHeartbeat $hb
  }
  'cancellation' {
    # A call is in flight (hanging); stopping must kill it and end heartbeats promptly.
    Set-Behavior @{ delay = 30000; exit = 0; out = '' }
    $hb = Start-Test @{ CallTimeoutSeconds = 20 }
    $null = Wait-Until { (Get-Calls).Count -ge 1 } 8
    $inFlightPid = [int](Get-Calls | Select-Object -First 1).pid
    $watch = [Diagnostics.Stopwatch]::StartNew()
    Stop-ControllerHeartbeat $hb
    $result.stopSeconds = [math]::Round($watch.Elapsed.TotalSeconds, 2)
    $result.inFlightAlive = Test-PidAlive $inFlightPid
    Start-Sleep -Milliseconds 800
    $result.callsAfterStop = (Get-Calls).Count - 1
    $result.finished = [bool]$hb.State.finished
    $result.runspaceState = [string]$hb.Runspace.RunspaceStateInfo.State
    Stop-ControllerHeartbeat $hb   # idempotent
    $result.secondStopOk = $true
  }
  'startup-handshake' {
    Set-Behavior @{ delay = 0; exit = 0; out = 'YM491_K6_START_ACK=2026-12-20T08:25:15.4419057Z' } @(@{ delay = 0; exit = 0; out = '' }, @{ delay = 0; exit = 0; out = '' })
    $hb = Start-Test
    $result.ackBeforeStart = [bool]$hb.State.startAckUtc
    $result.acked = Wait-Until { $hb.State.startAckUtc } 8
    $result.startSignal = $hb.State.controllerStartUtc.UtcDateTime.ToString("o")
    $result.callsAtAck = (Get-Calls).Count
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Stop-ControllerHeartbeat $hb
  }
  'heartbeat-loss-simulation' {
    Set-Behavior @{ delay = 0; exit = 0; out = 'YM491_K6_START_ACK' }
    $hb = Start-Test @{ SimulateLossAfterSeconds = 1 }
    $result.simulated = Wait-Until { $hb.State.simulationActive } 8
    Start-Sleep -Milliseconds 300
    $before = (Get-Calls).Count
    Start-Sleep -Milliseconds 900
    $result.callsAfterSimulation = (Get-Calls).Count - $before
    $result.cancelCalls = @(Get-Calls | Where-Object kind -eq 'cancel').Count
    $result.failure = Get-ControllerHeartbeatFailure $hb
    Stop-ControllerHeartbeat $hb
  }
  default { throw "Unknown scenario $Scenario" }
}
$result | ConvertTo-Json -Depth 6 -Compress
