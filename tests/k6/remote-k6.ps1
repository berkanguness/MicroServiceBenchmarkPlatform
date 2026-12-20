param([Parameter(Mandatory)][string]$RequestBase64)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if ($PSVersionTable.PSVersion.Major -lt 7) { throw 'Remote k6 worker requires PowerShell 7 or later.' }

$request = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($RequestBase64)) | ConvertFrom-Json
if ($request.runId -notmatch '^[0-9a-f]{32}$') { throw 'Invalid remote run ID.' }
if ($request.mode -notin @('smoke','load') -or $request.protocol -notin @('rest','graphql','grpc','both','all')) {
  throw 'Invalid remote run selection.'
}
if ($request.arguments -isnot [array] -or !$request.arguments.Count) { throw 'Missing k6 argument array.' }
foreach ($argument in $request.arguments) {
  if ($null -eq $argument -or ([string]$argument).Contains([char]0)) { throw 'Invalid k6 argument.' }
}

$root = Join-Path $env:LOCALAPPDATA 'YM491'
$repo = Join-Path $root 'Remote-Generator-fa1416f'
$results = Join-Path $root 'Remote-Runs'
$runDir = Join-Path $results $request.runId
$heartbeatPath = Join-Path $runDir 'controller.heartbeat'
$cancelPath = Join-Path $runDir 'controller.cancel'
$readyPath = Join-Path $runDir 'generator.ready'
$startPath = Join-Path $runDir 'controller.start'
$workerPath = Join-Path $root 'remote-k6.ps1'
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Save-Json([string]$Path, $Value) {
  [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Value -Depth 50), $utf8)
}

function Get-FileSha256([string]$Path) {
  if (!(Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
  $stream = [IO.File]::OpenRead($Path)
  try {
    return ([Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream))).ToLowerInvariant()
  } finally { $stream.Dispose() }
}

function Write-GeneratorSamples {
  Save-Json (Join-Path $runDir 'generator-resource-monitor.json') @($samples)
}

function Get-GeneratorSample([string]$Phase, [System.Diagnostics.Process]$Process) {
  $sample = [ordered]@{
    timestamp = [DateTimeOffset]::UtcNow.ToString('o')
    phase = $Phase
    availableMiB = $null
    pagesPerSec = $null
    hostCpuPercent = $null
    logicalProcessors = $null
    k6CpuPercentHost = $null
    k6WorkingSetMiB = $null
    monitorError = $null
    containerFailure = $null
    readinessFailure = $null
  }
  try {
    $memory = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory -ErrorAction Stop
    $processor = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'" -ErrorAction Stop
    $cores = [int](Get-CimInstance Win32_ComputerSystem -ErrorAction Stop).NumberOfLogicalProcessors
    if (!$memory -or !$processor -or $cores -lt 1) { throw 'Generator performance counters returned no data.' }
    $sample.availableMiB = [double]$memory.AvailableMBytes
    $sample.pagesPerSec = [double]$memory.PagesPersec
    $sample.hostCpuPercent = [double]$processor.PercentProcessorTime
    $sample.logicalProcessors = $cores
    if ($Process) {
      $Process.Refresh()
      $now = [DateTimeOffset]::UtcNow
      $cpuSeconds = $Process.TotalProcessorTime.TotalSeconds
      if ($script:PreviousK6Sample) {
        $elapsed = ($now - $script:PreviousK6Sample.timestamp).TotalSeconds
        if ($elapsed -gt 0) {
          $sample.k6CpuPercentHost = [math]::Round((($cpuSeconds - $script:PreviousK6Sample.cpuSeconds) / $elapsed / $cores) * 100, 1)
        }
      } else {
        $sample.k6CpuPercentHost = 0
      }
      $sample.k6WorkingSetMiB = [math]::Round($Process.WorkingSet64 / 1MB, 1)
      $script:PreviousK6Sample = @{ timestamp=$now; cpuSeconds=$cpuSeconds }
    }
  } catch {
    $sample.monitorError = "Generator resource sample failed: $($_.Exception.Message)"
  }
  return [pscustomobject]$sample
}

function Get-HeartbeatDecision {
  if (Test-Path -LiteralPath $cancelPath) {
    return [pscustomobject]@{ stop=$true; code='controller-cancelled'; reason='Controller requested cancellation.' }
  }
  if (!(Test-Path -LiteralPath $heartbeatPath)) {
    return [pscustomobject]@{ stop=$true; code='controller-heartbeat-lost'; reason='Controller heartbeat file is missing.' }
  }
  $age = ([DateTime]::UtcNow - (Get-Item -LiteralPath $heartbeatPath).LastWriteTimeUtc).TotalSeconds
  if ($age -gt 25) {
    return [pscustomobject]@{ stop=$true; code='controller-heartbeat-lost'; reason="Controller heartbeat was $([math]::Round($age,1)) seconds old." }
  }
  return $null
}

function Wait-ForControllerStart {
  [IO.File]::WriteAllText($readyPath, [DateTime]::UtcNow.ToString('o'), $utf8)
  $nextSample = [DateTimeOffset]::UtcNow
  while (!(Test-Path -LiteralPath $startPath -PathType Leaf)) {
    $heartbeatDecision = Get-HeartbeatDecision
    if ($heartbeatDecision) { throw $heartbeatDecision.reason }
    if ([DateTimeOffset]::UtcNow -ge $nextSample) {
      $script:samples += Get-GeneratorSample 'preflight' $null
      Write-GeneratorSamples
      $decision = Get-ResourceSafetyDecision -Samples $script:samples
      if ($decision) {
        $script:safetyStop = $decision
        throw "Generator safety gate: $($decision.reason)"
      }
      $nextSample = [DateTimeOffset]::UtcNow.AddSeconds(5)
    }
    Start-Sleep -Milliseconds 250
  }
  $controllerK6StartedAt = [IO.File]::ReadAllText($startPath).Trim()
  $null = [DateTimeOffset]::Parse($controllerK6StartedAt)
  return $controllerK6StartedAt
}

function Invoke-GuardedK6([string[]]$Arguments, [string]$Phase) {
  $executable = (Get-Command 'k6.exe' -ErrorAction Stop).Source
  $controllerK6StartedAt = if ($Phase -eq 'preflight') {
    [IO.File]::ReadAllText($heartbeatPath).Trim()
  } else {
    Wait-ForControllerStart
  }
  $null = [DateTimeOffset]::Parse($controllerK6StartedAt)
  $startInfo = New-Object System.Diagnostics.ProcessStartInfo
  $startInfo.FileName = $executable
  $startInfo.WorkingDirectory = $repo
  $startInfo.UseShellExecute = $false
  $startInfo.RedirectStandardOutput = $true
  $startInfo.RedirectStandardError = $true
  $startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
  $startInfo.StandardErrorEncoding = [Text.Encoding]::UTF8
  foreach ($argument in $Arguments) { [void]$startInfo.ArgumentList.Add([string]$argument) }

  $process = New-Object System.Diagnostics.Process
  $process.StartInfo = $startInfo
  if (!$process.Start()) { throw 'Remote k6 process could not be started.' }
  $script:CurrentK6Process = $process
  $script:CurrentK6Pid = $process.Id
  $script:K6StartedAt = [DateTimeOffset]::UtcNow.ToString('o')
  $script:ControllerK6StartedAt = $controllerK6StartedAt
  $script:K6ProcessTerminated = $false
  $stdoutTask = $process.StandardOutput.ReadToEndAsync()
  $stderrTask = $process.StandardError.ReadToEndAsync()
  $script:PreviousK6Sample = $null
  $decision = $null

  while (!$process.HasExited) {
    if ($process.WaitForExit(5000)) { break }
    $decision = Get-HeartbeatDecision
    if (!$decision) {
      $sample = Get-GeneratorSample $Phase $process
      if ($Phase -eq 'load' -and $script:IsS8) {
        $elapsed = [DateTimeOffset]::Parse($sample.timestamp) - [DateTimeOffset]::Parse($script:K6StartedAt)
        $info = Get-S8ResourcePhase $elapsed.TotalSeconds
        $sample.phase = $info.phase
        $sample | Add-Member -NotePropertyName recoveryWindow -NotePropertyValue $info.recoveryWindow
      }
      $script:samples += $sample
      Write-GeneratorSamples
      $decision = Get-ResourceSafetyDecision -Samples $script:samples
    }
    if ($decision) {
      $script:safetyStop = $decision
      Stop-GuardedK6 -Child $process -Decision $decision
      break
    }
  }

  $process.WaitForExit()
  $process.Refresh()
  $script:K6EndedAt = $process.ExitTime.ToUniversalTime().ToString('o')
  $script:K6ExitCode = [int]$process.ExitCode
  $script:K6ProcessTerminated = $process.HasExited
  $script:stdoutText += $stdoutTask.GetAwaiter().GetResult()
  $script:stderrText += $stderrTask.GetAwaiter().GetResult()
  $script:CurrentK6Process = $null
  return [int]$process.ExitCode
}

$samples = @()
$stdoutText = ''
$stderrText = ''
$safetyStop = $null
$recoveryAlert = $null
$workerError = $null
$k6StartedAt = $null
$k6EndedAt = $null
$k6ExitCode = $null
$currentK6Pid = $null
$exitCode = 1
$startedAt = [DateTimeOffset]::UtcNow.ToString('o')
$completedAt = $null
$k6Version = $null
$environmentTopology = $request.executionTopology
$script:K6ProcessTerminated = $false
$resourceGuardLimits = $null
$ownsRunDirectory = $false

try {
  if (!(Test-Path -LiteralPath $repo -PathType Container)) { throw 'Remote generator repository is missing.' }
  if (!(Test-Path -LiteralPath $results -PathType Container)) { [void][IO.Directory]::CreateDirectory($results) }
  if (Test-Path -LiteralPath $runDir) { throw 'Remote run directory already exists.' }
  New-Item -ItemType Directory -Path $runDir -ErrorAction Stop | Out-Null
  $ownsRunDirectory = $true
  [IO.File]::WriteAllText($heartbeatPath, [DateTime]::UtcNow.ToString('o'), $utf8)

  if ($request.qaSha) {
    $repoSha = (& git -C $repo rev-parse HEAD 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $repoSha -ne $request.qaSha) { throw 'Remote repository SHA does not match the controller.' }
    $trackedChanges = & git -C $repo status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0 -or $trackedChanges) { throw 'Remote repository has tracked changes.' }
  }

  if ($request.executionTopology.mode -ne 'two-machine' -or
      $request.executionTopology.controller.name -ne 'Merve' -or
      $request.executionTopology.controller.address -ne '192.168.1.48' -or
      $request.executionTopology.generator.name -ne 'Acer' -or
      $request.executionTopology.generator.address -ne '192.168.1.36' -or
      $request.executionTopology.generator.user -ne 'Mert Tunçsezen' -or
      $request.executionTopology.paths.repository -ne '%LOCALAPPDATA%\YM491\Remote-Generator-fa1416f' -or
      $request.executionTopology.paths.worker -ne '%LOCALAPPDATA%\YM491\remote-k6.ps1' -or
      $request.executionTopology.paths.results -ne '%LOCALAPPDATA%\YM491\Remote-Runs') {
    throw 'Remote execution topology is invalid.'
  }
  Import-Module (Join-Path $repo 'tests\k6\resource-guard.psm1') -Force
  $resourceGuardLimits = Get-ResourceGuardLimits

  $versionOutput = & (Get-Command 'k6.exe' -ErrorAction Stop).Source version 2>&1
  if ($LASTEXITCODE -ne 0) { throw 'Remote k6 version command failed.' }
  $k6Version = ($versionOutput | Out-String).Trim()

  $stable = $false
  for ($sampleNumber = 1; $sampleNumber -le 12; $sampleNumber++) {
    $heartbeatDecision = Get-HeartbeatDecision
    if ($heartbeatDecision) { throw $heartbeatDecision.reason }
    $samples += Get-GeneratorSample 'preflight' $null
    Write-GeneratorSamples
    $decision = Get-ResourceSafetyDecision -Samples $samples
    if ($decision) {
      $safetyStop = $decision
      throw "Generator safety gate: $($decision.reason)"
    }
    if (Test-ResourceStabilityWindow -Samples $samples) { $stable = $true; break }
    if ($sampleNumber -lt 12) { Start-Sleep -Seconds 5 }
  }
  if (!$stable) {
    $safetyStop = [pscustomobject]@{
      stop=$true
      code='generator-no-stable-window'
      reason='No three consecutive generator samples met the preflight stability limits within 12 attempts.'
    }
    throw $safetyStop.reason
  }

  $arguments = @($request.arguments | ForEach-Object { [string]$_ })
  for ($index = 0; $index -lt ($arguments.Count - 1); $index++) {
    if ($arguments[$index] -eq '-e' -and $arguments[$index + 1] -like 'K6_VERSION=*') {
      $arguments[$index + 1] = "K6_VERSION=$k6Version"
    }
  }
  $script:IsS8 = $request.mode -eq 'load' -and $arguments -contains 'PROFILE=s8'
  if ($script:IsS8) {
    . (Join-Path $repo 'tests\k6\s8-phase.ps1')
    foreach ($key in 'WARMUP_SECONDS','S8_BASELINE_SECONDS','S8_RAMP_UP_SECONDS','S8_SATURATION_SECONDS','S8_RAMP_DOWN_SECONDS','S8_RECOVERY_SECONDS') {
      $values = @($arguments | Where-Object { $_ -like "$key=*" })
      if ($values.Count -ne 1 -or $values[0] -notmatch '^[A-Z0-9_]+=([1-9][0-9]*)$') { throw "Missing or invalid phase duration: $key" }
      [Environment]::SetEnvironmentVariable($key, $Matches[1], 'Process')
    }
  }
  if ($request.preflightArguments -is [array] -and $request.preflightArguments.Count) {
    $preflightArguments = @($request.preflightArguments | ForEach-Object { [string]$_ })
    for ($index = 0; $index -lt ($preflightArguments.Count - 1); $index++) {
      if ($preflightArguments[$index] -eq '-e' -and $preflightArguments[$index + 1] -like 'K6_VERSION=*') {
        $preflightArguments[$index + 1] = "K6_VERSION=$k6Version"
      }
    }
    $preflightExitCode = Invoke-GuardedK6 $preflightArguments 'preflight'
    if ($preflightExitCode -ne 0) { throw 'Remote gRPC S1 contract preflight failed.' }
    $preflightOutput = Join-Path $runDir 'preflight-grpc-summary.json'
    if (!(Test-Path -LiteralPath $preflightOutput -PathType Leaf)) { throw 'Remote gRPC preflight summary is missing.' }
    $preflightSummary = Get-Content -LiteralPath $preflightOutput -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($preflightSummary.data.metrics.checks.values.rate -ne 1) { throw 'Remote gRPC S1 contract preflight did not pass.' }
    [IO.File]::WriteAllText((Join-Path $runDir 'preflight-grpc.log'), $stdoutText, $utf8)
    $stdoutText = ''
  }
  $exitCode = Invoke-GuardedK6 $arguments $(if ($request.mode -eq 'load') { 'load' } else { 'smoke' })

  for ($sampleNumber = 1; $sampleNumber -le 9; $sampleNumber++) {
    if ($sampleNumber -gt 6 -and (Test-ResourceStabilityWindow -Samples $samples)) { break }
    Start-Sleep -Seconds 5
    $samples += Get-GeneratorSample 'recovery' $null
    Write-GeneratorSamples
    $recoveryDecision = Get-ResourceSafetyDecision -Samples @($samples | Select-Object -Last 4)
    if ($recoveryDecision) { $recoveryAlert = $recoveryDecision }
  }
  if (!(Test-ResourceStabilityWindow -Samples $samples) -and !$recoveryAlert) {
    $recoveryAlert = @{ code='generator-unstable-recovery'; reason='Final three generator samples not stable.' }
  }
  if ($safetyStop -or $recoveryAlert) { $exitCode = 1 }
  elseif ($k6ExitCode -ne 0) { $exitCode = $k6ExitCode }
} catch {
  $workerError = $_.Exception.Message
  if (!$safetyStop -and $workerError -match 'heartbeat') {
    $safetyStop = [pscustomobject]@{ stop=$true; code='controller-heartbeat-lost'; reason=$workerError }
  }
  if ($script:CurrentK6Process -and !$script:CurrentK6Process.HasExited) {
    $stopDecision = if ($safetyStop) { $safetyStop } else {
      [pscustomobject]@{ stop=$true; code='remote-worker-error'; reason=$workerError }
    }
    $safetyStop = $stopDecision
    Stop-GuardedK6 -Child $script:CurrentK6Process -Decision $stopDecision
    $script:CurrentK6Process.WaitForExit()
  }
  $exitCode = 1
} finally {
  $completedAt = [DateTimeOffset]::UtcNow.ToString('o')
  if ($ownsRunDirectory) {
    $resourcePath = Join-Path $runDir 'generator-resource-monitor.json'
    $stdoutPath = Join-Path $runDir 'console.stdout.log'
    $stderrPath = Join-Path $runDir 'console.stderr.log'
    $safetyPath = Join-Path $runDir 'safety-stop.json'
    Write-GeneratorSamples
    [IO.File]::WriteAllText($stdoutPath, $stdoutText, $utf8)
    [IO.File]::WriteAllText($stderrPath, $stderrText, $utf8)
    Save-Json $safetyPath @{ runId=$request.runId; decision=$safetyStop; limits=$resourceGuardLimits }
    $runRecord = [ordered]@{
      runId = $request.runId
      mode = $request.mode
      protocol = $request.protocol
      exitCode = $exitCode
      k6ExitCode = $k6ExitCode
      startedAt = $startedAt
      k6StartedAt = $script:K6StartedAt
      controllerK6StartedAt = $script:ControllerK6StartedAt
      k6EndedAt = $script:K6EndedAt
      completedAt = $completedAt
      k6Version = $k6Version
      k6ProcessId = $script:CurrentK6Pid
      k6ProcessTerminated = $script:K6ProcessTerminated
      hostName = [Environment]::MachineName
      executionTopology = $environmentTopology
      safetyStop = $safetyStop
      recoveryAlert = $recoveryAlert
      workerError = $workerError
      resourceGuardLimits = $resourceGuardLimits
      resourceMonitorSamples = $samples.Count
      rawSha256 = Get-FileSha256 (Join-Path $runDir 'raw.json')
      summarySha256 = Get-FileSha256 (Join-Path $runDir 'summary.json')
      generatorTelemetrySha256 = Get-FileSha256 $resourcePath
      stdoutSha256 = Get-FileSha256 $stdoutPath
      stderrSha256 = Get-FileSha256 $stderrPath
    }
    Save-Json (Join-Path $runDir 'run.json') $runRecord
  }
}

if ($workerError) { [Console]::Error.WriteLine($workerError) }
exit $exitCode
