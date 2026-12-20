# Controller -> generator heartbeat, decoupled from the controller's resource-sampling loop.
#
# Why: the remote watchdog (remote-k6.ps1, 25 s) stops k6 when controller.heartbeat is stale.
# The heartbeat used to be sent from the same synchronous loop as resource sampling, JSON
# writes and an unbounded `ssh.exe` call, so any stall there starved the heartbeat, and a
# single failed call ended heartbeats for good.
#
# Rules implemented here (fail-closed):
#  * heartbeats come from a dedicated runspace, every call has a hard timeout and the child
#    process is killed on timeout/stop (no orphan ssh);
#  * a failed call is retried until FailureBudgetSeconds pass without any success;
#  * the controller monitoring loop must report progress (Set-ControllerMonitorProgress);
#    if it stops for MonitorStaleSeconds heartbeats STOP and a cancel is sent, so a dead
#    monitor can never keep the generator alive;
#  * the first failure is kept (never overwritten) and every call is logged for evidence.
# The 25 s remote watchdog threshold and the resource-guard limits are not touched.

$script:ModulePath = $PSCommandPath
$script:StartAckMarker = 'YM491_K6_START_ACK'

function Invoke-BoundedProcess {
  param(
    [Parameter(Mandatory)][string]$FilePath,
    [Parameter(Mandatory)][string[]]$ArgumentList,
    [Parameter(Mandatory)][double]$TimeoutSeconds,
    $State
  )
  $result = [ordered]@{ ok = $false; exitCode = $null; timedOut = $false; output = ''; error = $null; durationMs = 0 }
  $startedAt = [DateTime]::UtcNow
  $process = New-Object System.Diagnostics.Process
  try {
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $FilePath
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardInput = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
    $startInfo.StandardErrorEncoding = [Text.Encoding]::UTF8
    foreach ($argument in $ArgumentList) { [void]$startInfo.ArgumentList.Add([string]$argument) }
    $process.StartInfo = $startInfo
    if (!$process.Start()) { throw 'Process could not be started.' }
    if ($State) { $State.currentProcess = $process }
    try { $process.StandardInput.Close() } catch { }
    $stdoutTask = $process.StandardOutput.ReadToEndAsync()
    $stderrTask = $process.StandardError.ReadToEndAsync()
    if (!$process.WaitForExit([int][math]::Ceiling($TimeoutSeconds * 1000))) {
      $result.timedOut = $true
      try { $process.Kill($true) } catch { }
      [void]$process.WaitForExit(5000)
    }
    $stdout = if ($stdoutTask.Wait(2000)) { [string]$stdoutTask.Result } else { '' }
    $stderr = if ($stderrTask.Wait(2000)) { [string]$stderrTask.Result } else { '' }
    $result.output = $stdout
    if ($process.HasExited) { $result.exitCode = [int]$process.ExitCode }
    if ($result.timedOut) {
      $result.error = "Process exceeded $TimeoutSeconds s and was killed."
    } elseif ($result.exitCode -ne 0) {
      $detail = (($stderr + ' ' + $stdout).Trim())
      if ($detail.Length -gt 400) { $detail = $detail.Substring(0, 400) }
      $result.error = "Process exit code $($result.exitCode): $detail"
    } else {
      $result.ok = $true
    }
  } catch {
    $result.error = "Process invocation failed: $($_.Exception.Message)"
  } finally {
    if ($State) { $State.currentProcess = $null }
    try { if (!$process.HasExited) { $process.Kill($true) } } catch { }
    $process.Dispose()
    $result.durationMs = [int]([DateTime]::UtcNow - $startedAt).TotalMilliseconds
  }
  return [pscustomobject]$result
}

function ConvertTo-RemoteCommand([string]$Prefix, [string]$ScriptText) {
  return $Prefix + [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($ScriptText))
}

function Set-HeartbeatFailure($State, [string]$Code, [string]$Reason) {
  if ($State.failure) { return }   # first cause wins
  $State.failure = [pscustomobject]@{
    stop = $true
    code = $Code
    reason = $Reason
    observedAt = [DateTime]::UtcNow.ToString('o')
  }
}

function Add-HeartbeatLog($State, [string]$Kind, $Call) {
  $State.log.Enqueue([pscustomobject]@{
    at = [DateTime]::UtcNow.ToString('o')
    kind = $Kind
    ok = [bool]$Call.ok
    timedOut = [bool]$Call.timedOut
    exitCode = $Call.exitCode
    durationMs = [int]$Call.durationMs
    error = $Call.error
    startAck = ([string]$Call.output).Contains($script:StartAckMarker)
  })
}

function Wait-HeartbeatInterval($State, [double]$Seconds) {
  $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
  while (!$State.stopRequested -and [DateTime]::UtcNow -lt $deadline) { [Threading.Thread]::Sleep(25) }
}

function Invoke-HeartbeatLoop {
  param([Parameter(Mandatory)]$State, [Parameter(Mandatory)]$Config)
  $started = [DateTime]::UtcNow
  $lastSuccess = $null
  try {
    while (!$State.stopRequested) {
      $now = [DateTime]::UtcNow

      $silence = ($now - $State.monitorProgressUtc).TotalSeconds
      if ($silence -gt $Config.MonitorStaleSeconds) {
        Set-HeartbeatFailure $State 'controller-monitor-stalled' ("Controller resource monitoring made no progress for {0} seconds; heartbeats stopped." -f [math]::Round($silence, 1))
        # The monitoring thread cannot cancel for itself while it is stalled.
        $cancel = Invoke-BoundedProcess -FilePath $Config.SshPath -TimeoutSeconds $Config.CancelTimeoutSeconds -State $State -ArgumentList @(
          $Config.SshArgumentPrefix + (ConvertTo-RemoteCommand $Config.CommandPrefix $Config.CancelScript))
        Add-HeartbeatLog $State 'cancel' $cancel
        $State.cancelSent = $cancel.ok
        break
      }

      if ($Config.SimulateLossAfterSeconds -gt 0 -and $State.startAckUtc -and
          ($now - $State.startAckUtc).TotalSeconds -ge $Config.SimulateLossAfterSeconds) {
        $State.simulationActive = $true   # deliberate: stop sending, remote watchdog must react
        break
      }

      $script = $Config.HeartbeatScriptTemplate.Replace('{{TIMESTAMP}}', $now.ToString('o'))
      $call = Invoke-BoundedProcess -FilePath $Config.SshPath -TimeoutSeconds $Config.CallTimeoutSeconds -State $State -ArgumentList @(
        $Config.SshArgumentPrefix + (ConvertTo-RemoteCommand $Config.CommandPrefix $script))
      if ($State.stopRequested) { break }
      Add-HeartbeatLog $State 'heartbeat' $call
      if ($call.ok) {
        $lastSuccess = [DateTime]::UtcNow
        $State.lastSuccessUtc = $lastSuccess
        $State.successCount++
        if (!$State.controllerStartUtc -and [string]$call.output -match 'YM491_K6_START_ACK=(\d{4}-\d\d-\d\dT[\d:.]+Z)') {
          $State.controllerStartUtc = [DateTimeOffset]::Parse($Matches[1], [Globalization.CultureInfo]::InvariantCulture)
        }
        if (([string]$call.output).Contains($script:StartAckMarker) -and !$State.startAckUtc) {
          $State.startAckUtc = [DateTime]::UtcNow
        }
      } else {
        $State.failureCount++
        $reference = if ($lastSuccess) { $lastSuccess } else { $started }
        $withoutSuccess = ([DateTime]::UtcNow - $reference).TotalSeconds
        if ($withoutSuccess -gt $Config.FailureBudgetSeconds) {
          Set-HeartbeatFailure $State 'controller-heartbeat-failed' ("No successful heartbeat for {0} seconds. Last error: {1}" -f [math]::Round($withoutSuccess, 1), $call.error)
          break
        }
      }
      Wait-HeartbeatInterval $State $Config.IntervalSeconds
    }
  } catch {
    Set-HeartbeatFailure $State 'controller-heartbeat-internal-error' $_.Exception.Message
  } finally {
    $State.finished = $true
  }
}

function Start-ControllerHeartbeat {
  param(
    [Parameter(Mandatory)][string]$SshPath,
    [Parameter(Mandatory)][string[]]$SshArgumentPrefix,
    [Parameter(Mandatory)][string]$CommandPrefix,
    [Parameter(Mandatory)][string]$HeartbeatScriptTemplate,
    [Parameter(Mandatory)][string]$CancelScript,
    [double]$IntervalSeconds = 4,
    [double]$CallTimeoutSeconds = 10,
    [double]$FailureBudgetSeconds = 15,
    [double]$MonitorStaleSeconds = 20,
    [double]$CancelTimeoutSeconds = 8,
    [double]$SimulateLossAfterSeconds = 0
  )
  $state = [hashtable]::Synchronized(@{
    stopRequested = $false
    finished = $false
    monitorProgressUtc = [DateTime]::UtcNow
    startedUtc = [DateTime]::UtcNow
    lastSuccessUtc = $null
    startAckUtc = $null
    controllerStartUtc = $null
    simulationActive = $false
    cancelSent = $false
    failure = $null
    successCount = 0
    failureCount = 0
    currentProcess = $null
    log = (New-Object 'System.Collections.Concurrent.ConcurrentQueue[object]')
  })
  $config = [pscustomobject]@{
    SshPath = $SshPath
    SshArgumentPrefix = @($SshArgumentPrefix)
    CommandPrefix = $CommandPrefix
    HeartbeatScriptTemplate = $HeartbeatScriptTemplate
    CancelScript = $CancelScript
    IntervalSeconds = $IntervalSeconds
    CallTimeoutSeconds = $CallTimeoutSeconds
    FailureBudgetSeconds = $FailureBudgetSeconds
    MonitorStaleSeconds = $MonitorStaleSeconds
    CancelTimeoutSeconds = $CancelTimeoutSeconds
    SimulateLossAfterSeconds = $SimulateLossAfterSeconds
  }
  $runspace = [runspacefactory]::CreateRunspace()
  $runspace.Open()
  $shell = [powershell]::Create()
  $shell.Runspace = $runspace
  [void]$shell.AddScript({
    param($ModulePath, $State, $Config)
    try {
      Import-Module $ModulePath -Force
      Invoke-HeartbeatLoop -State $State -Config $Config
    } catch {
      # Fail closed and visibly: without this the generator would only report a stale heartbeat.
      if (!$State.failure) {
        $State.failure = [pscustomobject]@{ stop = $true; code = 'controller-heartbeat-internal-error'; reason = $_.Exception.Message; observedAt = [DateTime]::UtcNow.ToString('o') }
      }
      $State.finished = $true
    }
  }).AddArgument($script:ModulePath).AddArgument($state).AddArgument($config)
  $handle = $shell.BeginInvoke()
  return [pscustomobject]@{ State = $state; Config = $config; Shell = $shell; Runspace = $runspace; Handle = $handle; Stopped = $false }
}

function Set-ControllerMonitorProgress {
  param([Parameter(Mandatory)]$Heartbeat)
  $Heartbeat.State.monitorProgressUtc = [DateTime]::UtcNow
}

function Get-ControllerHeartbeatFailure {
  param([Parameter(Mandatory)]$Heartbeat)
  return $Heartbeat.State.failure
}

function Stop-ControllerHeartbeat {
  param([Parameter(Mandatory)]$Heartbeat, [double]$TimeoutSeconds = 20)
  if ($Heartbeat.Stopped) { return }
  $Heartbeat.Stopped = $true
  $Heartbeat.State.stopRequested = $true
  $inFlight = $Heartbeat.State.currentProcess
  if ($inFlight) { try { if (!$inFlight.HasExited) { $inFlight.Kill($true) } } catch { } }
  if (!$Heartbeat.Handle.AsyncWaitHandle.WaitOne([int]($TimeoutSeconds * 1000))) {
    try { $Heartbeat.Shell.Stop() } catch { }
    Set-HeartbeatFailure $Heartbeat.State 'controller-heartbeat-stop-timeout' "Heartbeat worker did not stop within $TimeoutSeconds seconds."
  }
  $inFlight = $Heartbeat.State.currentProcess
  if ($inFlight) { try { if (!$inFlight.HasExited) { $inFlight.Kill($true) } } catch { } }
  try { [void]$Heartbeat.Shell.EndInvoke($Heartbeat.Handle) } catch { }
  $Heartbeat.Shell.Dispose()
  $Heartbeat.Runspace.Dispose()
}

function Get-ControllerHeartbeatReport {
  param([Parameter(Mandatory)]$Heartbeat)
  $state = $Heartbeat.State
  $entries = @($state.log.ToArray())
  $successTimes = @($entries | Where-Object { $_.kind -eq 'heartbeat' -and $_.ok } | ForEach-Object { [DateTimeOffset]::Parse($_.at) })
  $maxGap = $null
  if ($successTimes.Count -gt 1) {
    $maxGap = 0.0
    for ($index = 1; $index -lt $successTimes.Count; $index++) {
      $maxGap = [math]::Max($maxGap, ($successTimes[$index] - $successTimes[$index - 1]).TotalSeconds)
    }
    $maxGap = [math]::Round($maxGap, 2)
  }
  return [pscustomobject]@{
    startedAt = $state.startedUtc.ToString('o')
    config = [pscustomobject]@{
      intervalSeconds = $Heartbeat.Config.IntervalSeconds
      callTimeoutSeconds = $Heartbeat.Config.CallTimeoutSeconds
      failureBudgetSeconds = $Heartbeat.Config.FailureBudgetSeconds
      monitorStaleSeconds = $Heartbeat.Config.MonitorStaleSeconds
    }
    successCount = $state.successCount
    failureCount = $state.failureCount
    maxSuccessGapSeconds = $maxGap
    startAckAt = $(if ($state.startAckUtc) { $state.startAckUtc.ToString('o') } else { $null })
    simulationActive = [bool]$state.simulationActive
    cancelSent = [bool]$state.cancelSent
    failure = $state.failure
    entries = $entries
  }
}

Export-ModuleMember -Function ConvertTo-RemoteCommand, Invoke-BoundedProcess, Invoke-HeartbeatLoop, Start-ControllerHeartbeat, Stop-ControllerHeartbeat, Set-ControllerMonitorProgress, Get-ControllerHeartbeatFailure, Get-ControllerHeartbeatReport
