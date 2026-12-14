param(
  [string]$EnvironmentRecord,
  [string]$BaseUrl = 'http://127.0.0.1:8080',
  [string]$ManagementUrl = 'http://127.0.0.1:8081',
  [string]$PrometheusUrl = 'http://127.0.0.1:9090',
  [string]$GrpcUrl = '127.0.0.1:9091',
  [string]$K6 = 'k6',
  [switch]$Execute
)
$ErrorActionPreference = 'Stop'
$manifestPath = Join-Path $PSScriptRoot 'final-suite.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$plan = @()
for ($repetition = 1; $repetition -le [int]$manifest.repetitions; $repetition++) {
  $orderedProtocols = @($manifest.protocolOrderByRepetition[$repetition - 1])
  foreach ($workload in $manifest.workloads) {
    foreach ($protocol in $orderedProtocols) {
      if ($workload.protocols -contains $protocol) {
        $plan += [pscustomobject]@{
          labels = @($workload.scenario)
          workload = [string]$workload.scenario
          profile = [string]$workload.profile
          vus = [int]$workload.vus
          mix = [string]$workload.mix
          protocol = [string]$protocol
          repetition = $repetition
        }
      }
    }
  }
  foreach ($vus in $manifest.s4S8CapacityWorkload.vus) {
    foreach ($protocol in $orderedProtocols) {
      $plan += [pscustomobject]@{
        labels = @($manifest.s4S8CapacityWorkload.labels)
        workload = [string]$manifest.s4S8CapacityWorkload.scenario
        profile = [string]$manifest.s4S8CapacityWorkload.profile
        vus = [int]$vus
        mix = ''
        protocol = [string]$protocol
        repetition = $repetition
      }
    }
  }
}
if (!$Execute) {
  Write-Output ("Plan only: {0} sequential runs; no test was started." -f $plan.Count)
  Write-Output ($plan | Format-Table repetition,labels,workload,profile,vus,protocol -AutoSize | Out-String)
  Write-Output 'Run with -Execute -EnvironmentRecord <verified-file> only after final team image, dataset and environment gates are ready.'
  exit 0
}
if (!$EnvironmentRecord -or !(Test-Path -LiteralPath $EnvironmentRecord -PathType Leaf)) {
  throw '-Execute requires an existing verified -EnvironmentRecord.'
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
  $env:DURATION_SECONDS = [string]$manifest.measurementSeconds
  $env:THINK_TIME_SECONDS = [string]$manifest.thinkTimeSeconds
  $env:REQUEST_TIMEOUT = [string]$manifest.requestTimeout
  $env:READY_FOR_MEASUREMENT = 'yes'
  if ($item.mix) { $env:S5_MIX = $item.mix } else { Remove-Item Env:S5_MIX -ErrorAction SilentlyContinue }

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
    $run = Get-Content -LiteralPath (Join-Path $folder.FullName 'run.json') -Raw | ConvertFrom-Json
  }
  $record = [pscustomobject]@{
    suiteId = $suiteId
    labels = $item.labels
    workload = $item.workload
    profile = $item.profile
    vus = $item.vus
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
    -and $run.resultStatus -eq 'completed-review-required'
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
}
$outPath = Join-Path $PSScriptRoot "results/final-suite-$suiteId.json"
New-Item -ItemType Directory -Path (Split-Path $outPath) -Force | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($outPath, ($suite | ConvertTo-Json -Depth 30), $utf8)
Write-Output ("Suite record: {0}" -f $outPath)
Write-Output ("Runs completed: {0}/{1}; stopped={2}; reason={3}" -f $runHistory.Count,$plan.Count,[bool]$stopReason,$stopReason)
if ($stopReason) { throw "Final suite stopped safely: $stopReason" }
