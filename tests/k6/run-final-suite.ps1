param(
  [string]$EnvironmentRecord,
  [string]$BaseUrl = 'http://127.0.0.1:8080',
  [string]$ManagementUrl = 'http://127.0.0.1:8081',
  [string]$PrometheusUrl = 'http://127.0.0.1:9090',
  [string]$GrpcUrl = '127.0.0.1:9091',
  [string]$K6 = 'k6',
  [switch]$AsJson,
  [switch]$Execute
)
$ErrorActionPreference = 'Stop'
$manifestPath = Join-Path $PSScriptRoot 'final-suite.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$plan = @()
for ($repetition = 1; $repetition -le [int]$manifest.repetitions; $repetition++) {
  $orderedProtocols = @($manifest.protocolOrderByRepetition[$repetition - 1])
  foreach ($workload in $manifest.workloads) {
    foreach ($protocol in $orderedProtocols) {
      if ($workload.protocols -contains $protocol) {
        $plan += [pscustomobject]@{
          labels = if ($workload.labels) { @($workload.labels) } else { @($workload.scenario) }
          workload = [string]$workload.scenario
          profile = [string]$workload.profile
          vus = [int]$workload.vus
          thinkTimeSeconds = if ($null -ne $workload.thinkTimeSeconds) { [double]$workload.thinkTimeSeconds } else { [double]$manifest.thinkTimeSeconds }
          seconds = [int]$manifest.measurementSeconds
          mix = [string]$workload.mix
          spikeStages = $null
          arrivalRate = $null
          preAllocatedVUs = $null
          maxVUs = $null
          operation = $null
          connectionMode = $null
          status = 'configured'
          protocol = [string]$protocol
          repetition = $repetition
        }
      }
    }
  }
  foreach ($vus in $manifest.s4Scalability.vus) {
    foreach ($protocol in $orderedProtocols) {
      $plan += [pscustomobject]@{
        labels = @($manifest.s4Scalability.labels)
        workload = [string]$manifest.s4Scalability.scenario
        profile = [string]$manifest.s4Scalability.profile
        vus = [int]$vus
        thinkTimeSeconds = if ($null -ne $manifest.s4Scalability.thinkTimeSeconds) { [double]$manifest.s4Scalability.thinkTimeSeconds } else { [double]$manifest.thinkTimeSeconds }
        seconds = [int]$manifest.measurementSeconds
        mix = ''
        spikeStages = $null
        arrivalRate = $null
        preAllocatedVUs = $null
        maxVUs = $null
        operation = $null
        connectionMode = $null
        status = 'configured'
        protocol = [string]$protocol
        repetition = $repetition
      }
    }
  }
  foreach ($protocol in $orderedProtocols) {
    if ($manifest.s8Recovery.protocols -contains $protocol) {
      $plan += [pscustomobject]@{
        labels = @($manifest.s8Recovery.labels)
        workload = [string]$manifest.s8Recovery.scenario
        profile = [string]$manifest.s8Recovery.profile
        vus = [int]$manifest.s8Recovery.baselineVus
        seconds = [int]$manifest.s8Recovery.baselineSeconds + [int]$manifest.s8Recovery.rampUpSeconds + [int]$manifest.s8Recovery.saturationSeconds + [int]$manifest.s8Recovery.rampDownSeconds + [int]$manifest.s8Recovery.recoverySeconds
        mix = ''
        spikeStages = $null
        arrivalRate = $null
        preAllocatedVUs = $null
        maxVUs = $null
        operation = $null
        connectionMode = $null
        status = 'team-approval-required'
        protocol = [string]$protocol
        repetition = $repetition
      }
    }
  }
  foreach ($definition in @($manifest.required500Vus, $manifest.spike, $manifest.soak)) {
    foreach ($protocol in $orderedProtocols) {
      if ($definition.protocols -contains $protocol) {
        $stagesJson = if ($definition.stages) { ConvertTo-Json -InputObject @($definition.stages) -Compress -Depth 10 } else { $null }
        $plan += [pscustomobject]@{
          labels = @($definition.labels)
          workload = [string]$definition.scenario
          profile = [string]$definition.profile
          vus = [int]$definition.vus
          thinkTimeSeconds = if ($null -ne $definition.thinkTimeSeconds) { [double]$definition.thinkTimeSeconds } else { [double]$manifest.thinkTimeSeconds }
          seconds = [int]$definition.seconds
          mix = ''
          spikeStages = $stagesJson
          arrivalRate = $null
          preAllocatedVUs = $null
          maxVUs = $null
          operation = $null
          connectionMode = $null
          status = if ($definition.profile -eq 'high' -or $definition.profile -eq 'spike') { 'requires-lower-load-safety-gate' } else { 'team-duration-approval-required' }
          protocol = [string]$protocol
          repetition = $repetition
        }
      }
    }
  }
  foreach ($protocol in $orderedProtocols) {
    if ($manifest.s9ArrivalRate.protocols -contains $protocol) {
      $plan += [pscustomobject]@{
        labels = @($manifest.s9ArrivalRate.labels)
        workload = [string]$manifest.s9ArrivalRate.scenario
        profile = [string]$manifest.s9ArrivalRate.profile
        vus = if ($manifest.s9ArrivalRate.preAllocatedVUs) { [int]$manifest.s9ArrivalRate.preAllocatedVUs } else { 0 }
        seconds = [int]$manifest.measurementSeconds
        mix = ''
        spikeStages = $null
        arrivalRate = $manifest.s9ArrivalRate.targetRps
        preAllocatedVUs = $manifest.s9ArrivalRate.preAllocatedVUs
        maxVUs = $manifest.s9ArrivalRate.maxVUs
        operation = [string]$manifest.s9ArrivalRate.operation
        connectionMode = $null
        status = [string]$manifest.s9ArrivalRate.status
        protocol = [string]$protocol
        repetition = $repetition
      }
    }
  }
  foreach ($mode in $manifest.s10ConnectionReuse.modes) {
    foreach ($protocol in $orderedProtocols) {
      if ($manifest.s10ConnectionReuse.protocols -contains $protocol) {
        $plan += [pscustomobject]@{
          labels = @($manifest.s10ConnectionReuse.labels)
          workload = [string]$manifest.s10ConnectionReuse.scenario
          profile = [string]$manifest.s10ConnectionReuse.profile
          vus = [int]$manifest.s10ConnectionReuse.vus
          seconds = [int]$manifest.s10ConnectionReuse.seconds
          mix = ''
          spikeStages = $null
          arrivalRate = $null
          preAllocatedVUs = $null
          maxVUs = $null
          operation = [string]$manifest.s10ConnectionReuse.operation
          connectionMode = [string]$mode
          status = [string]$manifest.s10ConnectionReuse.status
          protocol = [string]$protocol
          repetition = $repetition
        }
      }
    }
  }
}
$deferredRunCount = 0
foreach ($gate in $manifest.gatedRunCounts.PSObject.Properties) {
  $deferredRunCount += [int]$gate.Value.runs
}
$projectedRunCount = $plan.Count + $deferredRunCount
if ($projectedRunCount -ne [int]$manifest.projectedKnownRunCount) {
  throw "Final-suite manifest count mismatch: generated $projectedRunCount; declared $($manifest.projectedKnownRunCount)."
}
$timed = $projectedRunCount - $manifest.gatedRunCounts.'S8-fault-subtests'.runs
$duration = ($plan | Measure-Object seconds -Sum).Sum + ($timed - $plan.Count) * $manifest.measurementSeconds + $timed * ($manifest.warmupSeconds + 30)
if ($timed -ne $manifest.projectedBenchmarkRunCountExcludingS8FaultSubtests -or $duration -ne $manifest.estimatedLowerBoundSecondsExcludingS8FaultSubtests) {
  throw "Plan duration mismatch: $timed timed rows, $duration seconds."
}
$core = @($plan | Where-Object {
  $_.profile -in @('s1-200','high','spike') -or ($_.profile -eq 'capacity' -and $_.workload -in @('S2','S2b')) -or
  ($_.profile -eq 'capacity' -and $_.workload -eq 'S1' -and $_.vus -eq 50)
})
$common = $manifest.gatedRunCounts.'monitoring-overhead'.runs + $manifest.gatedRunCounts.'S8-fault-subtests'.runs
if (($core.Count + $common) -ne 96 -or ($plan.Count + $common) -ne 204 -or $projectedRunCount -ne 330) { throw "Campaign counts mismatch: $($core.Count), $common, $($plan.Count), $projectedRunCount" }
if ($AsJson) {
  if ($Execute) { throw 'AsJson is plan-only' }
  foreach ($row in $plan) { $row | Add-Member -NotePropertyName core -NotePropertyValue ($row -in $core) }
  ConvertTo-Json -InputObject $plan -Depth 12 -Compress
  exit 0
}
if (!$Execute) {
  Write-Output ("Plan only: {0} configured direct-load rows + {1} gated rows = {2} projected runs; no test was started." -f $plan.Count,$deferredRunCount,$projectedRunCount)
  Write-Output ("Estimated lower bound: {0}" -f $manifest.estimatedLowerBound)
  Write-Output ($plan | Format-Table repetition,labels,workload,profile,vus,seconds,protocol,status -AutoSize | Out-String)
  Write-Output 'The 200-VU S4 point reuses the mandatory S1/200-VU run; S9/S10 and listed dependency gates remain blocked in the complete-suite execution path.'
  exit 0
}
if ($deferredRunCount -gt 0 -or @($plan | Where-Object { $_.status -ne 'configured' }).Count -gt 0) {
  throw "Execution refused before starting k6: the full 18-scenario plan has $deferredRunCount dependency-gated runs and unresolved method/safety approvals."
}
if (!$EnvironmentRecord -or !(Test-Path -LiteralPath $EnvironmentRecord -PathType Leaf)) {
  throw '-Execute requires an existing verified -EnvironmentRecord.'
}
$environment = Get-Content -LiteralPath $EnvironmentRecord -Raw -Encoding UTF8 | ConvertFrom-Json
$approval = $environment.s8RecoveryApproval
$approvalMatches = $approval -and
  $approval.approved -eq $true -and
  $approval.acceptanceVersion -eq $manifest.s8Recovery.acceptanceVersion -and
  $approval.approvedBy -and
  $approval.approvedAt -and
  $approval.evidence -and
  $approval.baselineVus -eq [int]$manifest.s8Recovery.baselineVus -and
  $approval.saturationVus -eq [int]$manifest.s8Recovery.saturationVus -and
  $approval.baselineSeconds -eq [int]$manifest.s8Recovery.baselineSeconds -and
  $approval.rampUpSeconds -eq [int]$manifest.s8Recovery.rampUpSeconds -and
  $approval.saturationSeconds -eq [int]$manifest.s8Recovery.saturationSeconds -and
  $approval.rampDownSeconds -eq [int]$manifest.s8Recovery.rampDownSeconds -and
  $approval.recoverySeconds -eq [int]$manifest.s8Recovery.recoverySeconds
if (!$approvalMatches) {
  throw 'The verified environment record must contain dated team approval matching the proposed S8 run parameters.'
}
$methodologyValid = ([int]$manifest.repetitions) -eq 3 -and ([int]$manifest.warmupSeconds) -eq 30 -and ([int]$manifest.measurementSeconds) -eq 120 -and ([int]$manifest.thinkTimeSeconds) -eq 0 -and ([string]$manifest.requestTimeout) -eq '30s'
if (!$methodologyValid) {
  throw 'Final suite methodology does not match the approved 30/120/3, zero think-time, 30-second timeout plan.'
}
$runScript = Join-Path $PSScriptRoot 'run.ps1'
$runHistory = @()
$suiteId = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$startedAt = (Get-Date).ToString('o')
$stopReason = $null

foreach ($item in $plan) {
  $env:PROFILE = $item.profile
  $env:WORKLOAD = $item.workload
  $env:VUS = [string]$item.vus
  $env:WARMUP_SECONDS = [string]$manifest.warmupSeconds
  $env:DURATION_SECONDS = [string]$item.seconds
  $env:THINK_TIME_SECONDS = [string]$manifest.thinkTimeSeconds
  $env:REQUEST_TIMEOUT = [string]$manifest.requestTimeout
  $env:READY_FOR_MEASUREMENT = 'yes'
  foreach ($key in @('ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','S9_OPERATION','CONNECTION_MODE','SPIKE_STAGES','S5_MIX')) {
    Remove-Item "Env:$key" -ErrorAction SilentlyContinue
  }
  if ($item.workload -eq 'S8') {
    $env:S8_BASELINE_VUS = [string]$manifest.s8Recovery.baselineVus
    $env:S8_SATURATION_VUS = [string]$manifest.s8Recovery.saturationVus
    $env:S8_BASELINE_SECONDS = [string]$manifest.s8Recovery.baselineSeconds
    $env:S8_RAMP_UP_SECONDS = [string]$manifest.s8Recovery.rampUpSeconds
    $env:S8_SATURATION_SECONDS = [string]$manifest.s8Recovery.saturationSeconds
    $env:S8_RAMP_DOWN_SECONDS = [string]$manifest.s8Recovery.rampDownSeconds
    $env:S8_RECOVERY_SECONDS = [string]$manifest.s8Recovery.recoverySeconds
  }
  if ($item.mix) { $env:S5_MIX = $item.mix } else { Remove-Item Env:S5_MIX -ErrorAction SilentlyContinue }
  if ($item.spikeStages) { $env:SPIKE_STAGES = $item.spikeStages }
  if ($item.arrivalRate) {
    $env:ARRIVAL_RATE = [string]$item.arrivalRate
    $env:PREALLOCATED_VUS = [string]$item.preAllocatedVUs
    $env:MAX_VUS = [string]$item.maxVUs
    $env:S9_OPERATION = [string]$item.operation
  }
  if ($item.connectionMode) { $env:CONNECTION_MODE = [string]$item.connectionMode }

  $runStarted = Get-Date
  $runError = $null
  try {
    & $runScript -Mode load -Protocol $item.protocol -BaseUrl $BaseUrl -ManagementUrl $ManagementUrl `
      -PrometheusUrl $PrometheusUrl -GrpcUrl $GrpcUrl -K6 $K6 -EnvironmentRecord $EnvironmentRecord
  } catch { $runError = $_.Exception.Message }

  $folder = Get-ChildItem (Join-Path $PSScriptRoot 'results') -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.CreationTime -ge $runStarted } |
    Sort-Object CreationTime -Descending | Select-Object -First 1
  $run = $null
  if ($folder -and (Test-Path -LiteralPath (Join-Path $folder.FullName 'run.json'))) {
    $run = Get-Content -LiteralPath (Join-Path $folder.FullName 'run.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  }
  $record = [pscustomobject]@{
    suiteId = $suiteId
    labels = $item.labels
    planStatus = $item.status
    workload = $item.workload
    profile = $item.profile
    vus = $item.vus
    seconds = $item.seconds
    arrivalRate = $item.arrivalRate
    connectionMode = $item.connectionMode
    protocol = $item.protocol
    repetition = $item.repetition
    runId = if ($run) { $run.runId } else { $null }
    resultFolder = if ($folder) { $folder.Name } else { $null }
    exitCode = if ($run) { $run.exitCode } else { $null }
    resultStatus = if ($run) { $run.resultStatus } elseif ($folder) { 'run-record-missing' } else { 'no-run-folder' }
    safetyStop = if ($run) { $run.safetyStop } else { $null }
    recoveryAlert = if ($run) { $run.recoveryAlert } else { $null }
    error = $runError
  }
  $runHistory += $record
  $completed = $run -and $run.exitCode -eq 0 -and !$run.safetyStop -and !$run.recoveryAlert `
    -and $run.resultStatus -eq 'completed-review-required' `
    -and ($item.workload -ne 'S8' -or $run.s8EvaluationStatus -eq 'passed')
  if (!$completed) {
    $stopReason = if ($runError) { $runError } elseif ($run -and $run.safetyStop) {
      [string]$run.safetyStop.reason
    } elseif ($run -and $run.recoveryAlert) {
      [string]$run.recoveryAlert.reason
    } else { "Run failed validity gate: $($record.runId)" }
    break
  }
}

$remaining = @()
if ($stopReason) {
  $remaining = @($plan | Select-Object -Skip $runHistory.Count)
}
$suite = [pscustomobject]@{
  suiteId = $suiteId
  startedAt = $startedAt
  completedAt = (Get-Date).ToString('o')
  environmentRecord = (Resolve-Path $EnvironmentRecord).Path
  protocolOrderByRepetition = $manifest.protocolOrderByRepetition
  completedRuns = $runHistory
  stopped = [bool]$stopReason
  stopReason = $stopReason
  remainingPlan = $remaining
  notIncluded = $manifest.notIncluded
  projectedKnownRunCount = $manifest.projectedKnownRunCount
  deferredRunCount = $deferredRunCount
  estimatedLowerBound = $manifest.estimatedLowerBound
}
$outPath = Join-Path $PSScriptRoot "results/final-suite-$suiteId.json"
New-Item -ItemType Directory -Path (Split-Path $outPath) -Force | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($outPath, ($suite | ConvertTo-Json -Depth 30), $utf8)
Write-Output ("Suite record: {0}" -f $outPath)
Write-Output ("Runs completed: {0}/{1}; stopped={2}; reason={3}" -f $runHistory.Count,$plan.Count,[bool]$stopReason,$stopReason)
if ($stopReason) { throw "Final suite stopped safely: $stopReason" }
