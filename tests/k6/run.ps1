param(
  [ValidateSet('smoke','load')][string]$Mode = 'smoke',
  [ValidateSet('rest','graphql','grpc','both','all')][string]$Protocol = 'rest',
  [ValidateSet('local','remote')][string]$Generator = 'local',
  [string]$BaseUrl = 'http://127.0.0.1:8080',
  [string]$ManagementUrl = 'http://127.0.0.1:8081',
  [string]$PrometheusUrl = 'http://127.0.0.1:9090',
  [string]$GrpcUrl = '127.0.0.1:9091',
  [string]$K6 = 'k6',
  [ValidateSet('backend','mock-only')][string]$Evidence = 'backend',
  [ValidatePattern('^[0-9a-f]{32}$')][string]$TrialId,
  [switch]$Pilot,
  [string]$EnvironmentRecord,
  [ValidateRange(1,60)][int]$SimulateHeartbeatLossAfterSeconds = 0
)
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot 'resource-guard.psm1') -Force
Import-Module (Join-Path $PSScriptRoot 'controller-heartbeat.psm1') -Force
if ($Mode -eq 'load' -and $Protocol -in @('both','all')) { throw 'Yük testi tek protokolle çalışır: rest, graphql veya grpc.' }
if ($Generator -eq 'remote' -and $PSVersionTable.PSVersion.Major -lt 7) { throw 'Remote generator execution requires PowerShell 7 or later.' }
$profile = if ($env:PROFILE) { $env:PROFILE } else { 'shakedown' }
$runId = if ($TrialId) { $TrialId } elseif ($Generator -eq 'remote') { [Guid]::NewGuid().ToString('N') } else { Get-Date -Format 'yyyyMMdd-HHmmss-fff' }
$startedAt = (Get-Date).ToString('o')
$out = Join-Path $PSScriptRoot "results/$runId-$Mode-$Protocol"
New-Item -ItemType Directory -Path $out | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($path, $value) { [IO.File]::WriteAllText($path, ($value | ConvertTo-Json -Depth 50), $utf8) }
function Get-JsonStringField([string]$Json, [string]$Name) {
  $pattern = '"' + [regex]::Escape($Name) + '"\s*:\s*"((?:\\.|[^"\\])*)"'
  $match = [regex]::Match($Json, $pattern)
  if (!$match.Success) { return $null }
  return $match.Groups[1].Value
}
$executionTopology = [ordered]@{ mode='single-machine' }
if ($Generator -eq 'remote') {
  $executionTopology = [ordered]@{
    mode='two-machine'
    controller=[ordered]@{ name='Merve'; address='192.168.1.48' }
    generator=[ordered]@{ name='Acer'; address='192.168.1.36'; user='Mert Tunçsezen' }
    paths=[ordered]@{
      repository='%LOCALAPPDATA%\YM491\Remote-Generator-fa1416f'
      worker='%LOCALAPPDATA%\YM491\remote-k6.ps1'
      results='%LOCALAPPDATA%\YM491\Remote-Runs'
    }
  }
  if ($BaseUrl -eq 'http://127.0.0.1:8080') { $BaseUrl = "http://$($executionTopology.controller.address):8080" }
  if ($GrpcUrl -eq '127.0.0.1:9091') { $GrpcUrl = "$($executionTopology.controller.address):9091" }
}
$remoteRunRecord = $null
$remoteStartedAt = $null
$remoteCompletedAt = $null
$controllerK6StartedAt = $null
$remoteK6StartedAt = $null
$sshExitCode = $null
$remoteRunRecord = $null
$remoteK6EndedAt = $null
$generatorRunSha256 = $null
$script:RemoteK6StartConfirmedAt = $null
$remoteTransferError = $null

function ConvertTo-EncodedPowerShell([string]$Script) {
  return [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($Script))
}

function Get-RemoteSshArgumentPrefix {
  $key = Join-Path $HOME '.ssh\ym491_ed25519'
  if (!(Test-Path -LiteralPath $key -PathType Leaf)) { throw "SSH identity key is missing: $key" }
  return @('-i',$key,'-o','BatchMode=yes','-o','ConnectTimeout=8','-o','ServerAliveInterval=5',
    '-o','ServerAliveCountMax=3','-o','StrictHostKeyChecking=yes','-l',
    [string]$executionTopology.generator.user,[string]$executionTopology.generator.address)
}

function Get-RemoteSshArguments([string]$Command) {
  return @(Get-RemoteSshArgumentPrefix) + $Command
}

$remoteCommandPrefix = 'pwsh.exe -NoLogo -NoProfile -EncodedCommand '

# {{TIMESTAMP}} is replaced by the heartbeat worker on every call.
function Get-RemoteSignalScript([ValidateSet('heartbeat','cancel')][string]$Action) {
  $remoteRunPath = "Join-Path (Join-Path `$env:LOCALAPPDATA 'YM491\Remote-Runs') '$runId'"
  if ($Action -eq 'heartbeat') {
    return "`$dir=$remoteRunPath; if (!(Test-Path -LiteralPath `$dir -PathType Container)) { throw 'Remote run directory is missing.' }; [IO.File]::WriteAllText((Join-Path `$dir 'controller.heartbeat'),'{{TIMESTAMP}}'); `$ready=Join-Path `$dir 'generator.ready'; `$start=Join-Path `$dir 'controller.start'; if (!(Test-Path -LiteralPath (Join-Path `$dir 'controller.cancel')) -and (Test-Path -LiteralPath `$ready) -and !(Test-Path -LiteralPath `$start)) { [IO.File]::WriteAllText(`$start,'{{TIMESTAMP}}') }; if (Test-Path -LiteralPath `$start) { Write-Output ('YM491_K6_START_ACK=' + [IO.File]::ReadAllText(`$start).Trim()) }"
  }
  return "`$dir=$remoteRunPath; if (!(Test-Path -LiteralPath `$dir -PathType Container)) { throw 'Remote run directory is missing.' }; [IO.File]::WriteAllText((Join-Path `$dir 'controller.cancel'),'controller-requested-cancellation')"
}

# Explicit cancellation has a hard timeout; the 25 s remote watchdog remains the fallback.
function Invoke-RemoteCancel {
  $sshExecutable = (Get-Command 'ssh.exe' -ErrorAction Stop).Source
  $command = ConvertTo-RemoteCommand $remoteCommandPrefix (Get-RemoteSignalScript 'cancel')
  $result = Invoke-BoundedProcess -FilePath $sshExecutable -ArgumentList (Get-RemoteSshArguments $command) -TimeoutSeconds 12
  if (!$result.ok) { throw "Remote cancel failed: $($result.error)" }
}

function Receive-RemoteArtifacts {
  $remoteUser = [string]$executionTopology.generator.user
  $remoteRunPath = "C:/Users/$remoteUser/AppData/Local/YM491/Remote-Runs/$runId"
  $localRunPath = (Resolve-Path -LiteralPath $out).Path.Replace('\','/')
  $quote = { param([string]$Path) '"' + $Path.Replace('"','\"') + '"' }
  $files = @(
    @('run.json','generator-run.json'),
    @('generator-resource-monitor.json','generator-resource-monitor.json'),
    @('console.stdout.log','generator-console.stdout.log'),
    @('console.stderr.log','generator-console.stderr.log'),
    @('safety-stop.json','generator-safety-stop.json')
  )
  $commands = foreach ($file in $files) {
    'get {0} {1}' -f (& $quote "$remoteRunPath/$($file[0])"),(& $quote "$localRunPath/$($file[1])")
  }
  $optional = @(
    @('raw.json','raw.json'),
    @('summary.json','summary.json'),
    @('preflight-grpc-summary.json','preflight-grpc-summary.json'),
    @('preflight-grpc.log','preflight-grpc.log')
  )
  foreach ($file in $optional) {
    $commands += '-get {0} {1}' -f (& $quote "$remoteRunPath/$($file[0])"),(& $quote "$localRunPath/$($file[1])")
  }
  $batch = ($commands -join "`n") + "`n"
  $target = "$remoteUser@$($executionTopology.generator.address)"
  $sftpArgs = @('-i',(Join-Path $HOME '.ssh\ym491_ed25519'),'-o','BatchMode=yes',
    '-o','ConnectTimeout=8','-o','StrictHostKeyChecking=yes','-b','-',$target)
  $output = $batch | & sftp.exe @sftpArgs 2>&1
  if ($LASTEXITCODE -ne 0) { throw "Remote artifact transfer failed: $($output | Out-String)" }
}
function Get-DockerNames {
  try {
    $names = @(& docker ps --format '{{.Names}}' 2>$null)
    if ($LASTEXITCODE -ne 0) { return @() }
    return @($names | Where-Object { $_ -match '^lab-' -or $_ -eq 'patient-service' })
  } catch { return @() }
}
function Get-DockerSnapshot([string[]]$names) {
  if (!$names.Count) { return @() }
  $json = & docker inspect @names 2>$null | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'Docker inspect failed during resource monitoring.' }
  $parsed = ConvertFrom-Json -InputObject $json
  return $parsed
}
. (Join-Path $PSScriptRoot 's8-phase.ps1')
function Get-ResourceSample([string]$phase, [string[]]$names, $baseline, $process, [string]$managementUrl, [string]$prometheusUrl) {
  $sample = [ordered]@{
    timestamp = (Get-Date).ToString('o')
    phase = $phase
    recoveryWindow = $null
    availableMiB = $null
    hostCpuPercent = $null
    logicalProcessors = $null
    pagesPerSec = $null
    pageReadsPerSec = $null
    k6CpuPercentHost = $null
    k6WorkingSetMiB = $null
    readiness = $null
    hikariMetrics = @()
    jvmMetrics = @()
    prometheusError = $null
    containers = @()
    dockerStats = @()
    dockerStatsAt = $null
    monitorError = $null
    containerFailure = $null
    readinessFailure = $null
  }
  try {
    $memory = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory -ErrorAction Stop
    $processors = Get-CimInstance Win32_Processor -ErrorAction Stop
    if (!$memory -or !$processors) { throw 'Host performance counters returned no data.' }
    $sample.availableMiB = [math]::Round($memory.AvailableBytes / 1MB, 0)
    $sample.pagesPerSec = [double]$memory.PagesPersec
    $sample.pageReadsPerSec = [double]$memory.PageReadsPersec
    $sample.hostCpuPercent = [math]::Round(($processors | Measure-Object -Property LoadPercentage -Average).Average, 1)
    $sample.logicalProcessors = [int](Get-CimInstance Win32_ComputerSystem -ErrorAction Stop).NumberOfLogicalProcessors
  } catch { $sample.monitorError = "Host resource sample failed: $($_.Exception.Message)" }

  if ($process) {
    try {
      $process.Refresh()
      $now = Get-Date
      $cpuSeconds = $process.TotalProcessorTime.TotalSeconds
      if ($script:PreviousK6Sample) {
        $elapsed = ($now - $script:PreviousK6Sample.timestamp).TotalSeconds
        $logical = [math]::Max(1, [int](Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors)
        if ($elapsed -gt 0) {
          $sample.k6CpuPercentHost = [math]::Round((($cpuSeconds - $script:PreviousK6Sample.cpuSeconds) / $elapsed / $logical) * 100, 1)
        }
      }
      $sample.k6WorkingSetMiB = [math]::Round($process.WorkingSet64 / 1MB, 1)
      $script:PreviousK6Sample = @{ timestamp = $now; cpuSeconds = $cpuSeconds }
    } catch { $sample.monitorError = "k6 process sample failed: $($_.Exception.Message)" }
  }

  if ($names.Count) {
    try {
      $containers = @(Get-DockerSnapshot $names)
      foreach ($container in $containers) {
        $name = $container.Name.TrimStart('/')
        $health = if ($container.State.Health) { [string]$container.State.Health.Status } else { $null }
        $snapshot = [pscustomobject]@{
          name = $name
          id = $container.Id
          status = [string]$container.State.Status
          health = $health
          restartCount = [int]$container.RestartCount
          oomKilled = [bool]$container.State.OOMKilled
        }
        $sample.containers += $snapshot
        $previous = $baseline[$name]
        if ($snapshot.status -ne 'running' -or $snapshot.oomKilled -or ($health -eq 'unhealthy')) {
          $sample.containerFailure = "$name status=$($snapshot.status) health=$health oomKilled=$($snapshot.oomKilled)"
          break
        }
        if ($previous -and $previous.id -ne $snapshot.id) {
          $sample.containerFailure = "$name container identity changed"
          break
        }
        if ($previous -and $snapshot.restartCount -gt $previous.restartCount) {
          $sample.containerFailure = "$name restart count changed $($previous.restartCount)->$($snapshot.restartCount)"
          break
        }
      }
      $statsStarted = Get-Date
      $statsOutput = & docker stats --no-stream --format '{{json .}}' @names 2>$null
      if ($LASTEXITCODE -ne 0) { throw 'Docker stats failed' }
      # Estimate the Docker observation time independently from the host probe.
      $sample.dockerStatsAt = $statsStarted.AddMilliseconds(((Get-Date) - $statsStarted).TotalMilliseconds / 2).ToString('o')
      if ($LASTEXITCODE -eq 0) {
        foreach ($line in $statsOutput) {
          if ($line) { $sample.dockerStats += (ConvertFrom-Json $line) }
        }
      }
    } catch { $sample.containerFailure = "Docker resource/health sampling failed: $($_.Exception.Message)" }
  }

  if ($phase -in @('load','s8_baseline','s8_ramp-up','s8_saturation','s8_ramp-down','s8_complete')) {
    $sample.readiness = 'not-polled-during-load'
  } else {
    try {
      $health = Invoke-RestMethod "$($managementUrl.TrimEnd('/'))/actuator/health/readiness" -TimeoutSec 3
      $sample.readiness = [string]$health.status
      if ($sample.readiness -ne 'UP') { $sample.readinessFailure = "Backend readiness=$($sample.readiness)." }
    } catch {
      $sample.readiness = 'unavailable'
      $sample.readinessFailure = "Backend readiness probe failed: $($_.Exception.Message)"
    }
  }
  try {
    $query = '{__name__=~"hikaricp_connections_(active|idle|max|min|pending)|hikaricp_connections_timeout_total|jvm_gc_pause_seconds_count|jvm_threads_live_threads|jvm_memory_used_bytes"}'
    $encoded = [Uri]::EscapeDataString($query)
    $prometheus = Invoke-RestMethod "$($prometheusUrl.TrimEnd('/'))/api/v1/query?query=$encoded" -TimeoutSec 3
    if ($prometheus.status -ne 'success') { throw "Prometheus query status=$($prometheus.status)" }
    foreach ($metric in $prometheus.data.result) {
      if ($metric.metric.__name__ -like 'jvm_*') {
        $sample.jvmMetrics += [pscustomobject]@{ metric=[string]$metric.metric.__name__; labels=$metric.metric; value=[double]$metric.value[1]; timestamp=[double]$metric.value[0] }
        continue
      }
      $sample.hikariMetrics += [pscustomobject]@{
        metric = [string]$metric.metric.__name__
        labels = $metric.metric
        value = [double]$metric.value[1]
      }
    }
  } catch {
    $sample.prometheusError = $_.Exception.Message
  }
  return [pscustomobject]$sample
}
function Assert-AbsoluteEndpoint($name, $value) {
  try { $uri = [Uri]$value } catch { throw "$name geçerli mutlak bir URL olmalı: $value" }
  if (!$uri.IsAbsoluteUri -or $uri.Scheme -notin @('http','https')) { throw "$name yalnız http/https mutlak URL olmalı: $value" }
}
function Assert-GrpcTarget($value) {
  if ($value -notmatch '^(\[[0-9a-fA-F:]+\]|[^/:]+):[0-9]{1,5}$') { throw "GrpcUrl host:port biçiminde olmalı: $value" }
  try { $uri = [Uri]("http://$value") } catch { throw "GrpcUrl geçerli host:port olmalı: $value" }
  if ($uri.Port -lt 1 -or $uri.Port -gt 65535 -or $uri.AbsolutePath -ne '/') { throw "GrpcUrl geçerli host:port olmalı: $value" }
}
Assert-AbsoluteEndpoint 'BaseUrl' $BaseUrl
Assert-AbsoluteEndpoint 'ManagementUrl' $ManagementUrl
if ($Protocol -in @('grpc','all')) { Assert-GrpcTarget $GrpcUrl }

if ($Pilot -and ($Mode -ne 'load' -or $profile -notin @('arrival-rate','connection') -or $BaseUrl -ne 'http://127.0.0.1:8080' -or $GrpcUrl -ne '127.0.0.1:9091')) { throw 'Only local S9/S10 pilots allowed' }
if ($SimulateHeartbeatLossAfterSeconds -gt 0 -and
    ($Generator -ne 'remote' -or $Mode -ne 'load' -or $profile -ne 'shakedown' -or [int]$env:VUS -ne 1)) {
  throw 'Heartbeat-loss simulation is restricted to a remote 1 VU shakedown.'
}
$official = !$Pilot -and $Mode -eq 'load' -and $profile -ne 'shakedown'
$info = $null
$environmentHash = $null
try {
  $info = Invoke-RestMethod "$($ManagementUrl.TrimEnd('/'))/actuator/info" -TimeoutSec 10
  Save-Json (Join-Path $out 'actuator-info.json') $info
} catch {
  [IO.File]::WriteAllText((Join-Path $out 'metadata-unavailable.txt'), 'Actuator info could not be collected. Not a verified benchmark run.', $utf8)
}
if ($official) {
  if ($Evidence -ne 'backend') { throw 'Resmi ölçüm Evidence=mock-only olamaz.' }
  if (!$info -or !$info.build.git.sha -or !$info.lab.dataset.checksumSha256) { throw 'Ölçüm öncesi Actuator sürüm/veri bilgisi gerekli.' }
  $sha = [string]$info.build.git.sha
  $checksum = [string]$info.lab.dataset.checksumSha256
  if ($sha -eq 'unknown' -or $sha -notmatch '^[0-9a-fA-F]{7,40}$') { throw 'Actuator build.git.sha geçerli bir Git SHA değil.' }
  if ($checksum -notmatch '^[0-9a-fA-F]{64}$') { throw 'Actuator lab.dataset.checksumSha256 geçerli bir SHA-256 değil.' }
  $localSha = (& git rev-parse HEAD 2>$null | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or !$localSha) { throw 'Aktif depo Git SHA okunamadı.' }
  if ($TrialId) {
    if (!$EnvironmentRecord) { throw 'Missing approval' }
    $verified = Get-Content -LiteralPath $EnvironmentRecord -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($verified.qaSha -ne $localSha -or $verified.backendSha -ne $sha -or $verified.dataset -ne $checksum -or $verified.approved -ne $true -or !$verified.approvalRef -or $sha.Length -ne 40) { throw 'Campaign identity mismatch' }
  } elseif (!$localSha.StartsWith($sha, [StringComparison]::OrdinalIgnoreCase) -and !$sha.StartsWith($localSha, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Git SHA uyuşmazlığı: depo=$localSha actuator=$sha"
  }
  if (!$EnvironmentRecord) { throw 'Doruk ile hazırlanan ortam kaydını -EnvironmentRecord ile verin.' }
  $environment = Get-Content -LiteralPath $EnvironmentRecord -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($Generator -eq 'remote') {
    $topology = $environment.executionTopology
    if ($topology.mode -ne 'two-machine' -or
        $topology.controller.name -ne 'Merve' -or $topology.controller.address -ne '192.168.1.48' -or
        $topology.generator.name -ne 'Acer' -or $topology.generator.address -ne '192.168.1.36' -or !$topology.generator.user -or
        $topology.paths.repository -ne '%LOCALAPPDATA%\YM491\Remote-Generator-fa1416f' -or
        $topology.paths.worker -ne '%LOCALAPPDATA%\YM491\remote-k6.ps1' -or
        $topology.paths.results -ne '%LOCALAPPDATA%\YM491\Remote-Runs') {
      throw 'Approval topology does not match the configured two-machine generator.'
    }
    if ($topology.generator.user -ne 'Mert Tunçsezen') { throw 'Approval generator account mismatch.' }
    $executionTopology = $topology
  } elseif ($environment.executionTopology.mode -eq 'two-machine') {
    throw 'The approval requires the remote generator; use -Generator remote.'
  }
  foreach ($key in @('resourceLimits','imageDigests','cachePolicy','protocolOrder','repetition','monitoringMode','equivalenceEvidence','fullVerificationEvidence')) {
    if (!$environment.$key) { throw "Ortam kaydında eksik: $key" }
  }
  if ($profile -eq 's8') {
    $approval = $environment.s8RecoveryApproval
    $approvalMatches = $approval -and
      $approval.approved -eq $true -and
      $approval.acceptanceVersion -eq 's8-recovery-v1' -and
      $approval.approvedBy -and
      $approval.approvedAt -and
      $approval.evidence -and
      $approval.baselineVus -eq [int]$env:S8_BASELINE_VUS -and
      $approval.saturationVus -eq [int]$env:S8_SATURATION_VUS -and
      $approval.baselineSeconds -eq [int]$env:S8_BASELINE_SECONDS -and
      $approval.rampUpSeconds -eq [int]$env:S8_RAMP_UP_SECONDS -and
      $approval.saturationSeconds -eq [int]$env:S8_SATURATION_SECONDS -and
      $approval.rampDownSeconds -eq [int]$env:S8_RAMP_DOWN_SECONDS -and
      $approval.recoverySeconds -eq [int]$env:S8_RECOVERY_SECONDS
    if (!$approvalMatches) {
      throw 'S8 resmi koşusu için deney parametreleriyle eşleşen, tarihli ekip onayı ortam kaydında bulunmalı.'
    }
  }
  # Preserve the exact UTF-8 bytes approved by the team. PowerShell may reformat timestamps.
  [IO.File]::Copy((Resolve-Path -LiteralPath $EnvironmentRecord).Path,(Join-Path $out 'environment.json'))
  # Use .NET directly: a child Windows PowerShell can inherit a PSModulePath
  # without the Utility module containing Get-FileHash. Hash the saved bytes.
  $sha256 = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [IO.File]::ReadAllBytes((Join-Path $out 'environment.json'))
    $environmentHash = ([BitConverter]::ToString($sha256.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant()
  } finally { $sha256.Dispose() }

  try {
    $ready = Invoke-WebRequest -UseBasicParsing "$($ManagementUrl.TrimEnd('/'))/actuator/health/readiness" -TimeoutSec 10
    if (($(if ($ready.Content -is [byte[]]) { [Text.Encoding]::UTF8.GetString($ready.Content) } else { [string]$ready.Content }) | ConvertFrom-Json).status -ne 'UP') { throw 'Readiness durumu UP değil.' }
    if ($ready.StatusCode -lt 200 -or $ready.StatusCode -ge 300) { throw "Readiness status=$($ready.StatusCode)" }
  } catch { throw "Readiness ön kontrolü başarısız: $($_.Exception.Message)" }

  try {
    if ($Protocol -eq 'rest') {
      $probe = Invoke-WebRequest -UseBasicParsing "$($BaseUrl.TrimEnd('/'))/api/v1/patients/3/summary" -TimeoutSec 10
      $probeContentType = [string]$probe.Headers['Content-Type']
      if ($probe.StatusCode -ne 200 -or $probeContentType -notmatch 'application/json') { throw "REST ön kontrolü status=$($probe.StatusCode) content-type=$probeContentType" }
      $probeBodyPath = Join-Path $out 'preflight-rest-body.json'
      [IO.File]::WriteAllText($probeBodyPath, [string]$probe.Content, $utf8)
      & node (Join-Path $PSScriptRoot 'preflight.mjs') rest ([string]$probe.StatusCode) $probeContentType $probeBodyPath
      if ($LASTEXITCODE -ne 0) { throw 'REST ön kontrol sözleşme doğrulaması başarısız.' }
    } elseif ($Protocol -eq 'graphql') {
      $body = & node (Join-Path $PSScriptRoot 'preflight.mjs') --graphql-body
      if ($LASTEXITCODE -ne 0) { throw 'GraphQL ön kontrol sorgusu üretilemedi.' }
      $probe = Invoke-WebRequest -UseBasicParsing "$($BaseUrl.TrimEnd('/'))/graphql" -Method Post -ContentType 'application/json' -Headers @{ Accept='application/json' } -Body $body -TimeoutSec 10
      $probeContentType = [string]$probe.Headers['Content-Type']
      if ($probe.StatusCode -ne 200 -or $probeContentType -notmatch 'application/json|application/graphql-response\+json') { throw "GraphQL ön kontrolü status=$($probe.StatusCode) content-type=$probeContentType" }
      $probeBodyPath = Join-Path $out 'preflight-graphql-body.json'
      [IO.File]::WriteAllText($probeBodyPath, [string]$probe.Content, $utf8)
      & node (Join-Path $PSScriptRoot 'preflight.mjs') graphql ([string]$probe.StatusCode) $probeContentType $probeBodyPath
      if ($LASTEXITCODE -ne 0) { throw 'GraphQL ön kontrol sözleşme doğrulaması başarısız.' }
    }
  } catch { throw "Uç nokta ön kontrolü başarısız: $($_.Exception.Message)" }
}
. (Join-Path $PSScriptRoot '../portable/Resolve-K6.ps1')
$version = 'remote'
if ($Generator -eq 'local') {
  $K6 = Resolve-K6Executable -Requested $K6
  $version = (& $K6 version | Out-String).Trim()
  if ($LASTEXITCODE -ne 0) { throw 'k6 version komutu başarısız.' }
}
$protoDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..\services\CommonProto\src\main\proto')).Path
if ($official) {
  if ($environment.approved -isnot [bool] -or !$environment.approved -or !$environment.approvalRef -or !$environment.approvedBy -or !$environment.approvedAt) {
    throw 'Dated team approval required before official load'
  }
  if (($profile -in @('s1-200','spike','high','s8') -or [int]$env:VUS -ge 200 -or [int]$env:MAX_VUS -ge 200 -or [int]$env:DURATION_SECONDS -gt 120) -and
      ($environment.safetyApproved -isnot [bool] -or !$environment.safetyApproved -or !$environment.lowerLoadEvidence)) { throw 'Safety evidence required' }
  if ($profile -in @('high','spike') -and ($environment.highLoadApproved -isnot [bool] -or !$environment.highLoadApproved -or !$environment.generatorCapacityEvidence)) { throw 'High load not approved' }
  if (!$TrialId) { throw 'Official measurements require campaign.mjs and verified preparation' }
}
if ($official -and $Protocol -eq 'grpc' -and $Generator -eq 'local') {
  $preflightSummary = Join-Path $out 'preflight-grpc-summary.json'
  $preflightArgs = @('run','-e','PROTOCOL=grpc','-e','PREFLIGHT_ONLY=yes','-e',"GRPC_URL=$GrpcUrl",
    '-e',"PROTO_DIR=$protoDir",'-e',"SUMMARY_PATH=$preflightSummary",(Join-Path $PSScriptRoot 'smoke.js'))
  & $K6 @preflightArgs 2>&1 | Tee-Object -FilePath (Join-Path $out 'preflight-grpc.log')
  if ($LASTEXITCODE -ne 0) { throw 'gRPC S1 sözleşme ön kontrolü başarısız.' }
  $preflight = Get-Content -LiteralPath $preflightSummary -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($preflight.data.metrics.checks.values.rate -ne 1) { throw 'gRPC S1 sözleşme ön kontrolü geçmedi.' }
}
$arguments = @('run','--out',"json=$(Join-Path $out 'raw.json')",'-e',"PROFILE=$profile",'-e',"EVIDENCE=$Evidence",'-e',"RUN_ID=$runId",'-e',"PROTOCOL=$Protocol",'-e',"BASE_URL=$BaseUrl",'-e',"SUMMARY_PATH=$(Join-Path $out 'summary.json')")
$arguments += @('-e',"K6_VERSION=$version",'-e',("QA_PILOT=" + $(if ($Pilot) {'yes'} else {'no'})))
foreach ($key in @('WORKLOAD','VUS','DURATION_SECONDS','WARMUP_SECONDS','THINK_TIME_SECONDS','REQUEST_TIMEOUT','S5_MIX','SPIKE_STAGES','ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','S9_OPERATION','CONNECTION_MODE','READY_FOR_MEASUREMENT','S8_BASELINE_VUS','S8_SATURATION_VUS','S8_BASELINE_SECONDS','S8_RAMP_UP_SECONDS','S8_SATURATION_SECONDS','S8_RAMP_DOWN_SECONDS','S8_RECOVERY_SECONDS')) {
  $value = [Environment]::GetEnvironmentVariable($key)
  if ($value) { $arguments += @('-e',"$key=$value") }
}
if ($info.build.git.sha) { $arguments += @('-e',"GIT_SHA=$($info.build.git.sha)") }
if ($info.lab.dataset.checksumSha256) { $arguments += @('-e',"DATASET_CHECKSUM=$($info.lab.dataset.checksumSha256)") }
if ($environmentHash) { $arguments += @('-e',"ENVIRONMENT_SHA256=$environmentHash") }
$arguments += @('-e',"GRPC_URL=$GrpcUrl",'-e',"PROTO_DIR=$protoDir")
$script = if ($Mode -eq 'load' -and $Protocol -eq 'grpc') { 'load-grpc.js' } else { "$Mode.js" }
$arguments += (Join-Path $PSScriptRoot $script)
$exit = 1
$safetyStop = $null
$controllerSafetyStop = $null
$generatorSafetyStop = $null
$resourceSamples = @()
$recoveryAlert = $null
$k6StartedAt = $null
$k6EndedAt = $null
try {
  if ($Mode -eq 'smoke' -and $TrialId) {
    $names = @(Get-DockerNames)
    $checks = @()
    for ($i=0; $i -lt 3; $i++) {
      $checks += Get-ResourceSample 'preflight' $names @{} $null $ManagementUrl $PrometheusUrl
      if ($i -lt 2) { Start-Sleep -Seconds 5 }
    }
    if (!(Test-ResourceStabilityWindow -Samples $checks)) { throw 'Unsafe preparation window' }
  }
  if ($Generator -eq 'remote') {
    $containerNames = @()
    $baseline = @{}
    if ($Mode -eq 'load') {
      $containerNames = @(Get-DockerNames)
      if ($Evidence -eq 'backend' -and $containerNames -notcontains 'lab-result-service') { throw 'Missing lab-result-service resource telemetry' }
      if ($containerNames.Count) {
        foreach ($container in @(Get-DockerSnapshot $containerNames)) {
          $baseline[$container.Name.TrimStart('/')] = [pscustomobject]@{
            restartCount = [int]$container.RestartCount
            id = $container.Id
          }
        }
      }
      $resourcePath = Join-Path $out 'resource-monitor.json'
      $guardLimits = Get-ResourceGuardLimits
      $preflightStable = $false
      for ($sampleNumber = 1; $sampleNumber -le 12; $sampleNumber++) {
        $resourceSamples += Get-ResourceSample 'preflight' $containerNames $baseline $null $ManagementUrl $PrometheusUrl
        Save-Json $resourcePath $resourceSamples
        $decision = Get-ResourceSafetyDecision -Samples $resourceSamples
        if ($decision) {
          $safetyStop = $decision
          Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='preflight'; decision=$decision; samples=$resourceSamples; limits=$guardLimits }
          throw "Kaynak güvenlik kapısı testi başlatmadı: $($decision.reason)"
        }
        if (Test-ResourceStabilityWindow -Samples $resourceSamples) { $preflightStable = $true; break }
        if ($sampleNumber -lt 12) { Start-Sleep -Seconds 5 }
      }
      if (!$preflightStable) {
        $safetyStop = [pscustomobject]@{ stop=$true; code='no-stable-window'; reason='No three consecutive host samples met the preflight stability limits within 12 attempts.' }
        Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='preflight'; decision=$safetyStop; samples=$resourceSamples; limits=$guardLimits }
        throw "Kaynak güvenlik kapısı testi başlatmadı: $($safetyStop.reason)"
      }
    } else {
      $resourcePath = Join-Path $out 'resource-monitor.json'
      if ($checks) { $resourceSamples += $checks }
      Save-Json $resourcePath $resourceSamples
    }

    $remoteRepo = "C:\Users\$($executionTopology.generator.user)\AppData\Local\YM491\Remote-Generator-fa1416f"
    $remoteRunPath = "C:\Users\$($executionTopology.generator.user)\AppData\Local\YM491\Remote-Runs\$runId"
    $remoteProtoDir = Join-Path $remoteRepo 'services\CommonProto\src\main\proto'
    $remoteScript = Join-Path $remoteRepo "tests\k6\$script"
    $remoteArguments = @($arguments | ForEach-Object { [string]$_ })
    for ($index = 0; $index -lt $remoteArguments.Count; $index++) {
      if ($remoteArguments[$index] -like 'json=*raw.json') { $remoteArguments[$index] = "json=$remoteRunPath\raw.json" }
      if ($remoteArguments[$index] -like 'SUMMARY_PATH=*') { $remoteArguments[$index] = "SUMMARY_PATH=$remoteRunPath\summary.json" }
      if ($remoteArguments[$index] -like 'PROTO_DIR=*') { $remoteArguments[$index] = "PROTO_DIR=$remoteProtoDir" }
      if ($remoteArguments[$index] -eq (Join-Path $PSScriptRoot $script)) { $remoteArguments[$index] = $remoteScript }
    }
    $remotePreflightArguments = @()
    if ($official -and $Protocol -eq 'grpc') {
      $remotePreflightArguments = @('run','-e','PROTOCOL=grpc','-e','PREFLIGHT_ONLY=yes','-e',"GRPC_URL=$GrpcUrl",
        '-e',"PROTO_DIR=$remoteProtoDir",'-e',"SUMMARY_PATH=$remoteRunPath\preflight-grpc-summary.json",
        (Join-Path $remoteRepo 'tests\k6\smoke.js'))
    }
    $qaSha = (& git rev-parse HEAD 2>$null | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $qaSha -notmatch '^[0-9a-f]{40}$') { throw 'Controller Git SHA could not be verified for remote execution.' }
    $request = [ordered]@{
      runId = $runId
      mode = $Mode
      protocol = $Protocol
      qaSha = $qaSha
      executionTopology = $executionTopology
      arguments = $remoteArguments
      preflightArguments = $remotePreflightArguments
    }
    $requestBase64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($request | ConvertTo-Json -Depth 20 -Compress)))
    $workerPath = "Join-Path `$env:LOCALAPPDATA 'YM491\remote-k6.ps1'"
    $workerHash = (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'remote-k6.ps1') -Algorithm SHA256).Hash.ToLowerInvariant()
    $launchScript = "`$worker=$workerPath; `$actual=(Get-FileHash -LiteralPath `$worker -Algorithm SHA256).Hash.ToLowerInvariant(); if (`$actual -ne '$workerHash') { throw 'Remote worker hash mismatch.' }; & `$worker -RequestBase64 '$requestBase64'; exit `$LASTEXITCODE"
    # The generator's sshd runs this through its DefaultShell (PowerShell -Command), which reports only
    # success/failure; forward pwsh's real exit code so the SSH and worker exit codes can be compared.
    $remoteCommand = $remoteCommandPrefix + (ConvertTo-EncodedPowerShell $launchScript) + '; exit $LASTEXITCODE'
    $sshPath = (Get-Command 'ssh.exe' -ErrorAction Stop).Source
    $sshArgs = Get-RemoteSshArguments $remoteCommand
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = $sshPath
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [Text.Encoding]::UTF8
    $startInfo.StandardErrorEncoding = [Text.Encoding]::UTF8
    foreach ($argument in $sshArgs) { [void]$startInfo.ArgumentList.Add([string]$argument) }
    $sshProcess = New-Object System.Diagnostics.Process
    $sshProcess.StartInfo = $startInfo
    $remoteStartedAt = Get-Date
    if (!$sshProcess.Start()) { throw 'SSH generator process could not be started.' }
    $sshStdoutTask = $sshProcess.StandardOutput.ReadToEndAsync()
    $sshStderrTask = $sshProcess.StandardError.ReadToEndAsync()
    $cancelRequested = $false
    $heartbeatSimulationActive = $false
    $heartbeat = $null
    try {
      # Heartbeats run in their own runspace with hard per-call timeouts, so slow resource
      # sampling, JSON writes or SSH calls here can no longer starve the remote watchdog.
      $heartbeat = Start-ControllerHeartbeat -SshPath $sshPath -SshArgumentPrefix @(Get-RemoteSshArgumentPrefix) `
        -CommandPrefix $remoteCommandPrefix -HeartbeatScriptTemplate (Get-RemoteSignalScript 'heartbeat') `
        -CancelScript (Get-RemoteSignalScript 'cancel') -SimulateLossAfterSeconds $SimulateHeartbeatLossAfterSeconds
      while (!$sshProcess.WaitForExit(5000)) {
        Set-ControllerMonitorProgress $heartbeat
        $samplePhase = if ($Mode -eq 'load') { 'load' } else { 'smoke' }
        $phaseInfo = $null
        if ($Mode -eq 'load' -and $profile -eq 's8' -and $heartbeat.State.controllerStartUtc) {
          $phaseInfo = Get-S8ResourcePhase ([DateTimeOffset]::UtcNow - $heartbeat.State.controllerStartUtc).TotalSeconds
          $samplePhase = $phaseInfo.phase
        }
        $sample = Get-ResourceSample $samplePhase $containerNames $baseline $null $ManagementUrl $PrometheusUrl
        if ($phaseInfo) { $sample.recoveryWindow = $phaseInfo.recoveryWindow }
        elseif ($Mode -eq 'load' -and $profile -eq 's8') { $sample.phase = 'remote_wait' }
        $resourceSamples += $sample
        Save-Json $resourcePath $resourceSamples
        $decision = Get-ResourceSafetyDecision -Samples $resourceSamples
        Set-ControllerMonitorProgress $heartbeat
        if ($decision -and !$cancelRequested) {
          $safetyStop = $decision
          $controllerSafetyStop = $decision
          $cancelRequested = $true
          Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase=$samplePhase; decision=$decision; samples=$resourceSamples; limits=(Get-ResourceGuardLimits) }
          Stop-ControllerHeartbeat $heartbeat
          try { Invoke-RemoteCancel } catch {
            $remoteTransferError = "Explicit cancellation failed; watchdog fallback will stop k6: $($_.Exception.Message)"
          }
        }

        $heartbeatFailure = Get-ControllerHeartbeatFailure $heartbeat
        if ($heartbeatFailure -and !$cancelRequested) {
          # Controller-side cause is kept; the remote watchdog code is stored separately.
          $cancelRequested = $true
          if (!$controllerSafetyStop) { $controllerSafetyStop = $heartbeatFailure }
          if (!$safetyStop) { $safetyStop = $controllerSafetyStop }
          Stop-ControllerHeartbeat $heartbeat
          try { Invoke-RemoteCancel } catch {
            $remoteTransferError = "Explicit cancellation failed; watchdog fallback will stop k6: $($_.Exception.Message)"
          }
        }
        if ($heartbeat.State.startAckUtc -and !$script:RemoteK6StartConfirmedAt) {
          $script:RemoteK6StartConfirmedAt = $heartbeat.State.startAckUtc
        }
        if ($heartbeat.State.simulationActive -and !$heartbeatSimulationActive) {
          $heartbeatSimulationActive = $true
          Write-Host 'Heartbeat-loss test active: controller updates stopped; remote watchdog remains enabled.'
        }
      }
    } catch {
      if ($heartbeat) { Stop-ControllerHeartbeat $heartbeat }
      try { Invoke-RemoteCancel } catch {
        $remoteTransferError = "Explicit cancellation failed; watchdog fallback will stop k6: $($_.Exception.Message)"
      }
      # Heartbeats are stopped and cancel is requested; the worker stops k6 itself. Bound the wait.
      if (!$sshProcess.WaitForExit(180000)) {
        try { $sshProcess.Kill($true) } catch { }
        $remoteTransferError = "Generator SSH session did not end within 180 s after cancellation and was terminated; remote watchdog is the fallback. $remoteTransferError"
      }
      throw
    } finally {
      if ($heartbeat) {
        Stop-ControllerHeartbeat $heartbeat
        $heartbeatReport = Get-ControllerHeartbeatReport $heartbeat
        if ($heartbeatReport.failure -and !$controllerSafetyStop) {
          $controllerSafetyStop = $heartbeatReport.failure
          if (!$safetyStop) { $safetyStop = $controllerSafetyStop }
        }
        if ($heartbeat.State.startAckUtc -and !$script:RemoteK6StartConfirmedAt) { $script:RemoteK6StartConfirmedAt = $heartbeat.State.startAckUtc }
        if ($heartbeat.State.simulationActive) { $heartbeatSimulationActive = $true }
        Save-Json (Join-Path $out 'controller-heartbeat.json') $heartbeatReport
      }
      $sshProcess.WaitForExit()
    }
    $remoteCompletedAt = Get-Date
    $sshStdout = $sshStdoutTask.GetAwaiter().GetResult()
    $sshStderr = $sshStderrTask.GetAwaiter().GetResult()
    [IO.File]::WriteAllText((Join-Path $out 'controller-ssh.stdout.log'), $sshStdout, $utf8)
    [IO.File]::WriteAllText((Join-Path $out 'controller-ssh.stderr.log'), $sshStderr, $utf8)
    $sshExitCode = [int]$sshProcess.ExitCode
    $exit = $sshExitCode
    $sshProcess.Dispose()
    try {
      Receive-RemoteArtifacts
      $remoteRunJson = Get-Content -LiteralPath (Join-Path $out 'generator-run.json') -Raw -Encoding UTF8
      $remoteRunRecord = $remoteRunJson | ConvertFrom-Json
      $remoteK6StartedAt = Get-JsonStringField $remoteRunJson 'k6StartedAt'
      $remoteK6EndedAt = Get-JsonStringField $remoteRunJson 'k6EndedAt'
      $controllerK6StartedAt = Get-JsonStringField $remoteRunJson 'controllerK6StartedAt'
      $generatorRunSha256 = (Get-FileHash -LiteralPath (Join-Path $out 'generator-run.json') -Algorithm SHA256).Hash.ToLowerInvariant()
      if (Test-Path -LiteralPath (Join-Path $out 'summary.json') -PathType Leaf) {
        Copy-Item -LiteralPath (Join-Path $out 'summary.json') -Destination (Join-Path $out 'generator-summary.json')
      }
    } catch {
      $remoteTransferError = $_.Exception.Message
      throw
    }
    if ($remoteRunRecord.runId -cne $runId -or $remoteRunRecord.mode -cne $Mode -or $remoteRunRecord.protocol -cne $Protocol) {
      throw "Generator manifest mismatch: expected $runId/$Mode/$Protocol, got $($remoteRunRecord.runId)/$($remoteRunRecord.mode)/$($remoteRunRecord.protocol)."
    }
    if ($null -eq $remoteRunRecord.exitCode -or $remoteRunRecord.exitCode -ne $sshExitCode) {
      throw "Remote exit-code mismatch for $runId (SSH=$sshExitCode, worker=$($remoteRunRecord.exitCode), k6=$($remoteRunRecord.k6ExitCode))."
    }
    if ($remoteRunRecord.executionTopology.mode -ne $executionTopology.mode -or
        $remoteRunRecord.executionTopology.generator.address -ne $executionTopology.generator.address) {
      throw 'Remote topology evidence mismatch.'
    }
    foreach ($artifact in @(
      @{ name='raw.json'; hash=$remoteRunRecord.rawSha256 },
      @{ name='summary.json'; hash=$remoteRunRecord.summarySha256 },
      @{ name='generator-resource-monitor.json'; hash=$remoteRunRecord.generatorTelemetrySha256 },
      @{ name='generator-console.stdout.log'; hash=$remoteRunRecord.stdoutSha256 },
      @{ name='generator-console.stderr.log'; hash=$remoteRunRecord.stderrSha256 }
    )) {
      $artifactPath = Join-Path $out $artifact.name
      if ($artifact.hash) {
        if (!(Test-Path -LiteralPath $artifactPath -PathType Leaf)) { throw "Remote artifact missing after transfer: $($artifact.name)" }
        $localHash = (Get-FileHash -LiteralPath $artifactPath -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($localHash -ne $artifact.hash) { throw "Remote artifact integrity check failed: $($artifact.name)" }
      } elseif (Test-Path -LiteralPath $artifactPath -PathType Leaf) {
        throw "Unexpected unverified remote artifact: $($artifact.name)"
      }
    }
    if ($exit -eq 0 -and (!$remoteK6StartedAt -or !$remoteK6EndedAt -or !$controllerK6StartedAt)) { throw 'Remote k6 timestamps are missing.' }
    if ($remoteK6StartedAt -and $remoteK6EndedAt -and
        [DateTimeOffset]::Parse($remoteK6StartedAt,[Globalization.CultureInfo]::InvariantCulture) -gt
        [DateTimeOffset]::Parse($remoteK6EndedAt,[Globalization.CultureInfo]::InvariantCulture)) {
      throw 'Remote k6 timestamps are out of order.'
    }
    if ($exit -eq 0 -and $Mode -eq 'load' -and $profile -eq 's8' -and
        (!$heartbeat.State.controllerStartUtc -or [DateTimeOffset]::Parse($controllerK6StartedAt) -ne $heartbeat.State.controllerStartUtc)) {
      throw 'Remote S8 controller clock not confirmed.'
    }
    $version = [string]$remoteRunRecord.k6Version
    # Keep the controller-side first cause; the generator's own decision is stored separately.
    $generatorSafetyStop = $remoteRunRecord.safetyStop
    if ($generatorSafetyStop -and !$safetyStop) { $safetyStop = $generatorSafetyStop }
    if ($remoteRunRecord.recoveryAlert) { $recoveryAlert = $remoteRunRecord.recoveryAlert }
    if ($heartbeatSimulationActive -and $generatorSafetyStop.code -ne 'controller-heartbeat-lost') {
      throw 'Heartbeat-loss pilot did not stop through the remote watchdog.'
    }
    if ($official -and $Protocol -eq 'grpc') {
      $preflight = Get-Content -LiteralPath (Join-Path $out 'preflight-grpc-summary.json') -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($preflight.data.metrics.checks.values.rate -ne 1) { throw 'Remote gRPC S1 contract preflight did not pass.' }
    }

    if ($Mode -eq 'load') {
      for ($sampleNumber = 1; $sampleNumber -le 9; $sampleNumber++) {
        if ($sampleNumber -gt 6 -and ($recoveryAlert -or (Test-ResourceStabilityWindow -Samples $resourceSamples))) { break }
        Start-Sleep -Seconds 5
        $resourceSamples += Get-ResourceSample 'recovery' $containerNames $baseline $null $ManagementUrl $PrometheusUrl
        Save-Json $resourcePath $resourceSamples
        $recoveryDecision = Get-ResourceSafetyDecision -Samples @($resourceSamples | Select-Object -Last 4)
        if ($recoveryDecision) { $recoveryAlert = $recoveryDecision }
      }
      if (!(Test-ResourceStabilityWindow -Samples $resourceSamples) -and !$recoveryAlert) {
        $recoveryAlert = @{code='unstable-recovery';reason='Final three controller samples not stable'}
      }
      if ($safetyStop -or $recoveryAlert) { $exit = 1 }
    }
  }
  if ($Generator -eq 'local' -and $Mode -eq 'load') {
    $containerNames = @(Get-DockerNames)
    $baseline = @{}
    if ($Evidence -eq 'backend' -and $containerNames -notcontains 'lab-result-service') { throw 'Missing lab-result-service resource telemetry' }
    if ($containerNames.Count) {
      foreach ($container in @(Get-DockerSnapshot $containerNames)) {
        $baseline[$container.Name.TrimStart('/')] = [pscustomobject]@{
          restartCount = [int]$container.RestartCount
          id = $container.Id
        }
      }
    }

    $resourcePath = Join-Path $out 'resource-monitor.json'
    $guardLimits = Get-ResourceGuardLimits
    $preflightStable = $false
    for ($sampleNumber = 1; $sampleNumber -le 12; $sampleNumber++) {
      $resourceSamples += Get-ResourceSample 'preflight' $containerNames $baseline $null $ManagementUrl $PrometheusUrl
      Save-Json $resourcePath $resourceSamples
      $decision = Get-ResourceSafetyDecision -Samples $resourceSamples
      if ($decision) {
        $safetyStop = $decision
        Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='preflight'; decision=$decision; samples=$resourceSamples; limits=$guardLimits }
        Save-Json (Join-Path $out 'run.json') @{ runId=$runId; mode=$Mode; protocol=$Protocol; exitCode=1; startedAt=$startedAt; completedAt=(Get-Date).ToString('o'); profile=$profile; safetyStop=$safetyStop; resultStatus='not-started-safety-gate' }
        throw "Kaynak güvenlik kapısı testi başlatmadı: $($decision.reason)"
      }
      if (Test-ResourceStabilityWindow -Samples $resourceSamples) { $preflightStable = $true; break }
      if ($sampleNumber -lt 12) { Start-Sleep -Seconds 5 }
    }
    if (!$preflightStable) {
      $safetyStop = [pscustomobject]@{ stop=$true; code='no-stable-window'; reason='No three consecutive host samples met the preflight stability limits within 12 attempts.' }
      Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='preflight'; decision=$safetyStop; samples=$resourceSamples; limits=$guardLimits }
      Save-Json (Join-Path $out 'run.json') @{ runId=$runId; mode=$Mode; protocol=$Protocol; exitCode=1; startedAt=$startedAt; completedAt=(Get-Date).ToString('o'); profile=$profile; safetyStop=$safetyStop; resultStatus='not-started-no-stable-window' }
      throw "Kaynak güvenlik kapısı testi başlatmadı: $($safetyStop.reason)"
    }

    $stdoutPath = Join-Path $out 'console.stdout.log'
    $stderrPath = Join-Path $out 'console.stderr.log'
    $nativeArguments = ($arguments | ForEach-Object { '"' + ([string]$_).Replace('"','\"') + '"' }) -join ' '
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    $startInfo.FileName = (Get-Command $K6 -ErrorAction Stop).Source
    $startInfo.Arguments = $nativeArguments
    $startInfo.WorkingDirectory = (Get-Location).Path
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $startInfo.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $k6Process = New-Object System.Diagnostics.Process
    $k6Process.StartInfo = $startInfo
    $k6StartedAt = Get-Date
    if (!$k6Process.Start()) { throw 'k6 process could not be started.' }
    $stdoutTask = $k6Process.StandardOutput.ReadToEndAsync()
    $stderrTask = $k6Process.StandardError.ReadToEndAsync()
    $script:PreviousK6Sample = @{ timestamp=$k6StartedAt; cpuSeconds=0 }
    try {
      # First probe immediately, then keep absolute deadlines. Never relabel recovery as load.
      $nextSample = $k6StartedAt.AddSeconds(-5)
      $measurementEnd = $null
      if ($profile -ne 's8' -and $env:WARMUP_SECONDS -and $env:DURATION_SECONDS) {
        $measurementEnd = $k6StartedAt.AddSeconds([double]$env:WARMUP_SECONDS + [double]$env:DURATION_SECONDS)
      }
      while (!$k6Process.HasExited) {
        $deadline = $nextSample.AddSeconds(5)
        if ($measurementEnd -and $nextSample -lt $measurementEnd -and $deadline -gt $measurementEnd) {
          $deadline = $measurementEnd
        }
        $nextSample = $deadline
        $delay = [math]::Max(0, [int]($nextSample - (Get-Date)).TotalMilliseconds)
        if ($delay -gt 0 -and $k6Process.WaitForExit($delay)) { break }
        if ((Get-Date) -gt $nextSample.AddSeconds(5)) { $nextSample = Get-Date }
        $k6Process.Refresh()
        if ($k6Process.HasExited) { break }
        $samplePhase = 'load'
        $recoveryWindow = $null
        if ($profile -eq 's8') {
          $phaseInfo = Get-S8ResourcePhase ((Get-Date) - $k6StartedAt).TotalSeconds
          $samplePhase = [string]$phaseInfo.phase
          $recoveryWindow = $phaseInfo.recoveryWindow
        }
        $sample = Get-ResourceSample $samplePhase $containerNames $baseline $k6Process $ManagementUrl $PrometheusUrl
        $sample.recoveryWindow = $recoveryWindow
        $resourceSamples += $sample
        Save-Json $resourcePath $resourceSamples
        $decision = Get-ResourceSafetyDecision -Samples $resourceSamples
        $lastSample = $resourceSamples[-1]
        Write-Host ("Resource guard: RAM={0}MiB CPU={1}% Pages/sec={2} k6={3}% readiness={4}" -f `
          $lastSample.availableMiB,$lastSample.hostCpuPercent,$lastSample.pagesPerSec,$lastSample.k6CpuPercentHost,$lastSample.readiness)
        if ($decision) {
          $safetyStop = $decision
          Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='load'; decision=$decision; samples=$resourceSamples; limits=$guardLimits }
          Stop-GuardedK6 $k6Process $safetyStop
          $k6Process.WaitForExit()
          break
        }
      }
    } catch {
      $safetyStop = [pscustomobject]@{ stop=$true; code='resource-monitor-error'; reason=$_.Exception.Message }
      Stop-GuardedK6 $k6Process $safetyStop
      Save-Json (Join-Path $out 'safety-stop.json') @{ runId=$runId; phase='load'; decision=$safetyStop; samples=$resourceSamples; limits=$guardLimits }
      $k6Process.Refresh()
      $k6Process.WaitForExit()
    }
    $k6Process.WaitForExit()
    $k6Process.Refresh()
    $k6EndedAt = $k6Process.ExitTime
    if ($safetyStop) { $exit = 1 } else { $exit = $k6Process.ExitCode }

    for ($sampleNumber = 1; $sampleNumber -le 9; $sampleNumber++) {
      if ($sampleNumber -gt 6 -and ($recoveryAlert -or (Test-ResourceStabilityWindow -Samples $resourceSamples))) { break }
      Start-Sleep -Seconds 5
      $resourceSamples += Get-ResourceSample 'recovery' $containerNames $baseline $null $ManagementUrl $PrometheusUrl
      Save-Json $resourcePath $resourceSamples
      $recoveryDecision = Get-ResourceSafetyDecision -Samples @($resourceSamples | Select-Object -Last 4)
      if ($recoveryDecision) { $recoveryAlert = $recoveryDecision }
    }

    if (!(Test-ResourceStabilityWindow -Samples $resourceSamples) -and !$recoveryAlert) {
      $recoveryAlert = @{code='unstable-recovery';reason='Final three samples not stable'}
    }
    $stdoutText = $stdoutTask.GetAwaiter().GetResult()
    $stderrText = $stderrTask.GetAwaiter().GetResult()
    [IO.File]::WriteAllText($stdoutPath, $stdoutText, $utf8)
    [IO.File]::WriteAllText($stderrPath, $stderrText, $utf8)
    $consoleText = $stdoutText
    if ($stderrText) { $consoleText += "`r`n--- stderr ---`r`n$stderrText" }
    [IO.File]::WriteAllText((Join-Path $out 'console.log'), $consoleText, $utf8)
    if ($consoleText) { Get-Content -LiteralPath (Join-Path $out 'console.log') -Tail 35 | Write-Host }
  } elseif ($Generator -eq 'local') {
    & $K6 @arguments 2>&1 | Tee-Object -FilePath (Join-Path $out 'console.log')
    $exit = $LASTEXITCODE
  }
  if ($Mode -eq 'load' -and $exit -eq 0) {
    $summary = Get-Content -LiteralPath (Join-Path $out 'summary.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($summary.status -ne 'completed') { $exit = 1 }
    if ($Pilot -and ($summary.config.official -or !$summary.config.pilot -or $summary.totalOperations -le 0 -or $summary.totalOperations -ne $summary.successfulOperations -or $summary.incompleteOperations -ne 0 -or $summary.droppedIterations -gt 0 -or ($profile -eq 'arrival-rate' -and $summary.startedOperations -ne $summary.scheduledMeasurementIterations))) { $exit = 1 }
    if ($official -and $profile -ne 's8') {
      & node (Join-Path $PSScriptRoot 'summarize.mjs') --validate (Join-Path $out 'summary.json')
      if ($LASTEXITCODE -ne 0) { $exit = 1 }
    }
  }
} catch {
  if ($exit -eq 0) { $exit = 1 }
  throw
} finally {
  Save-Json (Join-Path $out 'run.json') @{
    sshExitCode=$sshExitCode
    workerExitCode=$remoteRunRecord.exitCode
    generatorK6ExitCode=$remoteRunRecord.k6ExitCode
    runId=$runId
    mode=$Mode
    protocol=$Protocol
    baseUrl=$BaseUrl
    managementUrl=$ManagementUrl
    prometheusUrl=$PrometheusUrl
    grpcUrl=$GrpcUrl
    environmentRecordSha256=$environmentHash
    executionTopology=$executionTopology
    generatorRunSha256=$generatorRunSha256
    controllerStartedAt=$(if($remoteStartedAt){$remoteStartedAt.ToString('o')}else{$null})
    controllerCompletedAt=$(if($remoteCompletedAt){$remoteCompletedAt.ToString('o')}else{$null})
    controllerK6StartedAt=$controllerK6StartedAt
    remoteTransferError=$remoteTransferError
    exitCode=$exit
    startedAt=$startedAt
    k6StartedAt=$(if($Generator -eq 'remote'){$remoteK6StartedAt}elseif($k6StartedAt){$k6StartedAt.ToString('o')}else{$null})
    k6EndedAt=$(if($Generator -eq 'remote'){$remoteK6EndedAt}elseif($k6EndedAt){$k6EndedAt.ToString('o')}else{$null})
    completedAt=(Get-Date).ToString('o')
    k6Version=$version
    profile=$env:PROFILE
    evidence=$Evidence
    safetyStop=$safetyStop
    controllerSafetyStop=$controllerSafetyStop
    generatorSafetyStop=$generatorSafetyStop
    recoveryAlert=$recoveryAlert
    resourceGuardLimits=(Get-ResourceGuardLimits)
    resourceMonitorSamples=$resourceSamples.Count
    resultStatus=$(if ($safetyStop) { 'safety-stopped-invalid' } elseif ($recoveryAlert) { 'recovery-invalid' } elseif ($exit -eq 0) { 'completed-review-required' } else { 'failed-review-required' })
    note='Exit code alone does not establish equivalence, monitoring overhead or benchmark validity.'
  }
}
if ($Mode -eq 'load' -and $profile -eq 's8' -and (Test-Path -LiteralPath (Join-Path $out 'summary.json'))) {
  $evaluationPath = Join-Path $out 's8-evaluation.json'
  & node (Join-Path $PSScriptRoot 's8-evaluate.mjs') (Join-Path $out 'summary.json') `
    (Join-Path $out 'run.json') (Join-Path $out 'resource-monitor.json') $evaluationPath
  if ($LASTEXITCODE -ne 0) { $exit = 1 }
  $runRecord = Get-Content -LiteralPath (Join-Path $out 'run.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $evaluation = Get-Content -LiteralPath $evaluationPath -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($evaluation.evaluation.status -ne 'passed') { $exit = 1 }
  $summary = Get-Content -LiteralPath (Join-Path $out 'summary.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $summary | Add-Member -NotePropertyName s8Evaluation -NotePropertyValue $evaluation -Force
  Save-Json (Join-Path $out 'summary.json') $summary
  if ($official) {
    & node (Join-Path $PSScriptRoot 'summarize.mjs') --validate (Join-Path $out 'summary.json')
    if ($LASTEXITCODE -ne 0) { $exit = 1 }
  }
  $runRecord | Add-Member -NotePropertyName s8EvaluationStatus -NotePropertyValue $evaluation.evaluation.status -Force
  $runRecord | Add-Member -NotePropertyName s8RecoverySeconds -NotePropertyValue $evaluation.evaluation.recoverySeconds -Force
  $runRecord | Add-Member -NotePropertyName s8TargetMet -NotePropertyValue $evaluation.evaluation.targetMet -Force
  $runRecord | Add-Member -NotePropertyName exitCode -NotePropertyValue $exit -Force
  Save-Json (Join-Path $out 'run.json') $runRecord
}
Write-Host "Sonuç klasörü: $out"
if ($recoveryAlert) { throw "Recovery failed: $($recoveryAlert.code)" }
if ($exit -ne 0) { throw "k6 exit code: $exit. Sonuçları inceleyin." }
