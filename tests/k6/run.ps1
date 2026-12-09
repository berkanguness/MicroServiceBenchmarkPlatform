param(
  [ValidateSet('smoke','load')][string]$Mode = 'smoke',
  [ValidateSet('rest','graphql','grpc','both','all')][string]$Protocol = 'rest',
  [string]$BaseUrl = 'http://127.0.0.1:8080',
  [string]$ManagementUrl = 'http://127.0.0.1:8081',
  [string]$GrpcUrl = '127.0.0.1:9091',
  [string]$K6 = 'k6',
  [ValidateSet('backend','mock-only')][string]$Evidence = 'backend',
  [string]$EnvironmentRecord
)
$ErrorActionPreference = 'Stop'
if ($Mode -eq 'load' -and $Protocol -in @('both','all')) { throw 'Yük testi tek protokolle çalışır: rest, graphql veya grpc.' }
$profile = if ($env:PROFILE) { $env:PROFILE } else { 'shakedown' }
$runId = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
$startedAt = (Get-Date).ToString('o')
$out = Join-Path $PSScriptRoot "results/$runId-$Mode-$Protocol"
New-Item -ItemType Directory -Path $out | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($path, $value) { [IO.File]::WriteAllText($path, ($value | ConvertTo-Json -Depth 50), $utf8) }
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

$official = $Mode -eq 'load' -and $profile -ne 'shakedown'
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
  if (!$localSha.StartsWith($sha, [StringComparison]::OrdinalIgnoreCase) -and !$sha.StartsWith($localSha, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Git SHA uyuşmazlığı: depo=$localSha actuator=$sha"
  }
  if (!$EnvironmentRecord) { throw 'Doruk ile hazırlanan ortam kaydını -EnvironmentRecord ile verin.' }
  $environment = Get-Content -LiteralPath $EnvironmentRecord -Raw | ConvertFrom-Json
  foreach ($key in @('resourceLimits','imageDigests','cachePolicy','protocolOrder','repetition','monitoringMode','equivalenceEvidence','fullVerificationEvidence')) {
    if (!$environment.$key) { throw "Ortam kaydında eksik: $key" }
  }
  Save-Json (Join-Path $out 'environment.json') $environment
  # Use .NET directly: a child Windows PowerShell can inherit a PSModulePath
  # without the Utility module containing Get-FileHash. Hash the saved bytes.
  $sha256 = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [IO.File]::ReadAllBytes((Join-Path $out 'environment.json'))
    $environmentHash = ([BitConverter]::ToString($sha256.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant()
  } finally { $sha256.Dispose() }

  try {
    $ready = Invoke-WebRequest -UseBasicParsing "$($ManagementUrl.TrimEnd('/'))/actuator/health/readiness" -TimeoutSec 10
    if (($ready.Content | ConvertFrom-Json).status -ne 'UP') { throw 'Readiness durumu UP değil.' }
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
$version = (& $K6 version | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { throw 'k6 version komutu başarısız.' }
$protoDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..\services\CommonProto\src\main\proto')).Path
if ($official -and $Protocol -eq 'grpc') {
  $preflightSummary = Join-Path $out 'preflight-grpc-summary.json'
  $preflightArgs = @('run','-e','PROTOCOL=grpc','-e','PREFLIGHT_ONLY=yes','-e',"GRPC_URL=$GrpcUrl",
    '-e',"PROTO_DIR=$protoDir",'-e',"SUMMARY_PATH=$preflightSummary",(Join-Path $PSScriptRoot 'smoke.js'))
  & $K6 @preflightArgs 2>&1 | Tee-Object -FilePath (Join-Path $out 'preflight-grpc.log')
  if ($LASTEXITCODE -ne 0) { throw 'gRPC S1 sözleşme ön kontrolü başarısız.' }
  $preflight = Get-Content -LiteralPath $preflightSummary -Raw | ConvertFrom-Json
  if ($preflight.data.metrics.checks.values.rate -ne 1) { throw 'gRPC S1 sözleşme ön kontrolü geçmedi.' }
}
$arguments = @('run','--out',"json=$(Join-Path $out 'raw.json')",'-e',"PROFILE=$profile",'-e',"EVIDENCE=$Evidence",'-e',"RUN_ID=$runId",'-e',"PROTOCOL=$Protocol",'-e',"BASE_URL=$BaseUrl",'-e',"SUMMARY_PATH=$(Join-Path $out 'summary.json')")
$arguments += @('-e',"K6_VERSION=$version")
if ($info.build.git.sha) { $arguments += @('-e',"GIT_SHA=$($info.build.git.sha)") }
if ($info.lab.dataset.checksumSha256) { $arguments += @('-e',"DATASET_CHECKSUM=$($info.lab.dataset.checksumSha256)") }
if ($environmentHash) { $arguments += @('-e',"ENVIRONMENT_SHA256=$environmentHash") }
$arguments += @('-e',"GRPC_URL=$GrpcUrl",'-e',"PROTO_DIR=$protoDir")
$script = if ($Mode -eq 'load' -and $Protocol -eq 'grpc') { 'load-grpc.js' } else { "$Mode.js" }
$arguments += (Join-Path $PSScriptRoot $script)
$exit = 1
try {
  & $K6 @arguments 2>&1 | Tee-Object -FilePath (Join-Path $out 'console.log')
  $exit = $LASTEXITCODE
  if ($Mode -eq 'load' -and $exit -eq 0) {
    $summary = Get-Content -LiteralPath (Join-Path $out 'summary.json') -Raw | ConvertFrom-Json
    if ($summary.status -ne 'completed') { $exit = 1 }
    if ($official) {
      & node (Join-Path $PSScriptRoot 'summarize.mjs') --validate (Join-Path $out 'summary.json')
      if ($LASTEXITCODE -ne 0) { $exit = 1 }
    }
  }
} finally {
  Save-Json (Join-Path $out 'run.json') @{ runId=$runId; mode=$Mode; protocol=$Protocol; baseUrl=$BaseUrl; grpcUrl=$GrpcUrl; environmentRecordSha256=$environmentHash; exitCode=$exit; startedAt=$startedAt; completedAt=(Get-Date).ToString('o'); k6Version=$version; profile=$env:PROFILE; evidence=$Evidence; note='Exit code alone does not establish equivalence, monitoring overhead or benchmark validity.' }
}
Write-Host "Sonuç klasörü: $out"
if ($exit -ne 0) { throw "k6 exit code: $exit. Sonuçları inceleyin." }
