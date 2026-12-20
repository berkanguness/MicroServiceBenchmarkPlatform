# Client-cancellation probe controller (Merve, local k6, low load). Pre-registered rules: PROTOKOL.md.
param([Parameter(Mandatory)][string]$OutRoot, [string]$K6 = 'C:\Program Files\k6\k6.exe', [int]$Repetitions = 3)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$qaRoot = (Resolve-Path (Join-Path $here '..\..\..')).Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($Path, $Value) { [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Value -Depth 20), $utf8) }
function Log($m) { $l = '{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m; Write-Host $l; Add-Content (Join-Path $OutRoot 'run.log') $l }
New-Item -ItemType Directory -Force $OutRoot | Out-Null
if (git -C $qaRoot status --porcelain -- tests/k6) { throw 'Commit tests/k6 before running.' }
$qaSha = (git -C $qaRoot rev-parse HEAD).Trim()
function Get-Pool([string]$Protocol) {
  $t = (Invoke-WebRequest 'http://127.0.0.1:8081/actuator/prometheus' -TimeoutSec 3).Content -split "`n"
  $v = { param($re) [double](($t | Where-Object { $_ -match $re } | Select-Object -First 1) -split ' ')[-1] }
  [ordered]@{ timestamp=[DateTimeOffset]::UtcNow.ToString('o'); active=(& $v '^hikaricp_connections_active\{'); pending=(& $v '^hikaricp_connections_pending\{')
    aborted=(& $v ('^lab_errors_total\{.*code="CLIENT_ABORTED",protocol="' + $Protocol.ToUpper() + '"')) }
}
function Invoke-K6([string]$Dir, [hashtable]$Env) {
  foreach ($k in $Env.Keys) { Set-Item "env:$k" $Env[$k] }
  $p = Start-Process -FilePath $K6 -ArgumentList @('run', '--quiet', '--summary-export', "$Dir\summary-$($Env.PHASE).json", (Join-Path $here 'cancel.js')) -NoNewWindow -PassThru -RedirectStandardOutput "$Dir\k6-$($Env.PHASE).out" -RedirectStandardError "$Dir\k6-$($Env.PHASE).err"
  return $p
}
$protoDir = (Resolve-Path (Join-Path $qaRoot 'services\CommonProto\src\main\proto')).Path
$info = Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info'
$results = @()
foreach ($rep in 1..$Repetitions) { foreach ($protocol in 'rest', 'graphql', 'grpc') {
  $dir = Join-Path $OutRoot "$protocol-r$rep"; New-Item -ItemType Directory -Force $dir | Out-Null
  if ((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy') { throw 'lab-result-service not healthy' }
  $env0 = @{ PROTOCOL=$protocol; PROTO_DIR=$protoDir; PHASE='baseline'; TIMEOUT_MS='10000' }
  $b = Invoke-K6 $dir $env0; $b.WaitForExit()
  $bs = (Get-Content "$dir\summary-baseline.json" -Raw | ConvertFrom-Json).metrics
  $median = [double]$bs.baseline_ms.med
  $timeoutMs = [math]::Max(1, [math]::Floor($median / 2))
  Log "$protocol baseline median ${median} ms -> client timeout ${timeoutMs} ms"
  Start-Sleep 5
  $samples = @(Get-Pool $protocol)
  $started = [DateTimeOffset]::UtcNow
  $k = Invoke-K6 $dir @{ PROTOCOL=$protocol; PROTO_DIR=$protoDir; PHASE='cancel'; TIMEOUT_MS="$timeoutMs" }
  while (!$k.HasExited) { $samples += Get-Pool $protocol; Start-Sleep 1 }
  $cancelEnd = $started.AddSeconds(30)
  $until = (Get-Date).AddSeconds(30)
  while ((Get-Date) -lt $until) { $samples += Get-Pool $protocol; Start-Sleep 1 }
  Save-Json "$dir\pool-samples.json" @($samples)
  $m = (Get-Content "$dir\summary-cancel.json" -Raw | ConvertFrom-Json).metrics
  $after = $samples | Where-Object { [DateTimeOffset]::Parse($_.timestamp) -ge $cancelEnd }
  $firstFree = $after | Where-Object { $_.active -eq 0 -and $_.pending -eq 0 } | Select-Object -First 1
  $released = if ($firstFree) { [math]::Round(([DateTimeOffset]::Parse($firstFree.timestamp) - $cancelEnd).TotalSeconds, 1) } else { $null }
  $last = $samples[-1]
  $r = [ordered]@{ protocol=$protocol; baselineMedianMs=$median; clientTimeoutMs=$timeoutMs
    cancelled=[int]($m.cancel_timeout.count); completedDespiteTimeout=[int]($m.cancel_ok.count); otherErrors=[int]($m.cancel_other.count)
    afterOk=[int]($m.after_ok.count); afterErrors=[int]($m.after_err.count)
    serverClientAborted=($last.aborted - $samples[0].aborted); maxActive=($samples | Measure-Object active -Maximum).Maximum
    maxPending=($samples | Measure-Object pending -Maximum).Maximum; releasedSeconds=$released; leakedConnections=$last.active
    healthyAfter=((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -eq 'healthy'); k6Exit=$k.ExitCode }
  $r.pass = $r.cancelled -gt 0 -and $null -ne $released -and $released -le 5 -and $r.leakedConnections -eq 0 -and $r.afterErrors -eq 0 -and $r.afterOk -eq 100 -and $r.healthyAfter
  $r.repetition = $rep; $r.serverCancelled = $r.serverClientAborted -gt 0
  # Source rule lib/evidence.mjs S8c additionally requires serverCancelled === true (PROTOKOL.md addendum, before the first run).
  $r.sourceRulePass = $r.pass -and $r.serverCancelled
  Save-Json "$dir\result.json" $r; $results += [pscustomobject]$r
  Log ("{0} r{7}: cancelled={1} serverAborted={2} released={3}s leaked={4} after={5}/100 pass={6} sourceRulePass={8}" -f $protocol, $r.cancelled, $r.serverClientAborted, $released, $r.leakedConnections, $r.afterOk, $r.pass, $rep, $r.sourceRulePass)
} }
Save-Json (Join-Path $OutRoot 'results.json') ([ordered]@{ qaSha=$qaSha; backendSha=$info.build.git.sha; dataset=$info.lab.dataset.checksumSha256; results=$results })
