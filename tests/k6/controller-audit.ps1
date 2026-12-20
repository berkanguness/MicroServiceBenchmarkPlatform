# Local, read-only inspection of two-machine trial records. Never print SSH logs or approval secrets.
param([string]$Results = (Join-Path $PSScriptRoot 'results'))
$ErrorActionPreference = 'Stop'

function Read-Record([string]$File) {
  if (Test-Path -LiteralPath $File -PathType Leaf) {
    return (Get-Content -Raw -LiteralPath $File -Encoding UTF8 | ConvertFrom-Json)
  }
}
$rows = foreach ($dir in Get-ChildItem -LiteralPath $Results -Directory) {
  if ($dir.Name -notmatch '^([a-f0-9]{32})-(smoke|load)-(all|grpc|rest|graphql|both)$') { continue }
  $id = $Matches[1]
  $path = $dir.FullName
  $manifest = Join-Path $path 'generator-run.json'
  $run = Read-Record (Join-Path $path 'run.json')
  $worker = Read-Record $manifest
  if (!$worker -and $run.executionTopology.mode -ne 'two-machine') { continue }
  $heartbeat = Read-Record (Join-Path $path 'controller-heartbeat.json')
  $summary = Read-Record (Join-Path $path 'generator-summary.json')
  $issues = @()
  if (!$run -or !$worker) { $issues += 'missing-record' }
  if ($run.runId -cne $id -or $worker.runId -cne $id -or $worker.mode -ne $run.mode -or
      $worker.protocol -ne $run.protocol) { $issues += 'identity' }
  if ($run.remoteTransferError) { $issues += 'transfer' }
  if (!$heartbeat -or $heartbeat.failure) { $issues += 'heartbeat' }
  if ($null -ne $run.sshExitCode -and $run.sshExitCode -ne $worker.exitCode) { $issues += 'ssh-worker-exit' }
  if ($run.exitCode -ne 0 -or $worker.exitCode -ne 0 -or $worker.k6ExitCode -ne 0 -or $worker.workerError) { $issues += 'failed' }
  if ($run.safetyStop -or $worker.safetyStop -or $run.recoveryAlert -or $worker.recoveryAlert) { $issues += 'resource-stop' }
  if ($run.mode -eq 'smoke' -and $run.protocol -eq 'all') {
    $v = $summary.data.metrics.checks.values
    if ($v.passes -ne 44 -or $v.fails -ne 0 -or $v.rate -ne 1) { $issues += 'incomplete-smoke' }
  }
  $hashes = @{
    'generator-run.json'=$run.generatorRunSha256
    'generator-summary.json'=$worker.summarySha256
    'raw.json'=$worker.rawSha256
    'generator-resource-monitor.json'=$worker.generatorTelemetrySha256
    'generator-console.stdout.log'=$worker.stdoutSha256
    'generator-console.stderr.log'=$worker.stderrSha256
  }
  foreach ($file in $hashes.Keys) {
    $source = Join-Path $path $file
    if (!$hashes[$file] -or !(Test-Path -LiteralPath $source -PathType Leaf) -or
        (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $hashes[$file]) { $issues += "hash:$file" }
  }
  [pscustomobject]@{
    runId=$id; controller=$run.exitCode; ssh=$run.sshExitCode; worker=$worker.exitCode
    k6=$worker.k6ExitCode; checks=$summary.data.metrics.checks.values.passes
    heartbeatFailure=$heartbeat.failure.code; issues=$issues
  }
}
ConvertTo-Json -InputObject @($rows) -Depth 5
