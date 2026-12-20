# S8b variant of monitoring-overhead/acer-guarded-k6.ps1 (same guard, same load script); additionally writes a gzip CSV
# of every k6 sample (points.csv.gz) so per-second errors around the DB outage can be computed. See s8b-outage/PROTOKOL.md.
param(
  [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{32}$')][string]$RunId,
  [Parameter(Mandatory)][ValidateSet('rest','graphql','grpc')][string]$Protocol,
  [Parameter(Mandatory)][int]$Rate,
  [Parameter(Mandatory)][int]$PreAllocated,
  [Parameter(Mandatory)][int]$MaxVus,
  [Parameter(Mandatory)][int]$WarmupSeconds,
  [Parameter(Mandatory)][int]$Seconds,
  [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{40}$')][string]$GitSha,
  [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{64}$')][string]$Dataset,
  [Parameter(Mandatory)][string]$TargetHost
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Join-Path $env:LOCALAPPDATA 'YM491'
$repo = Join-Path $root 'Remote-Generator-fa1416f'
$out = Join-Path $root "S8b-Runs\$RunId"
New-Item -ItemType Directory -Force $out | Out-Null
Import-Module (Join-Path $repo 'tests\k6\resource-guard.psm1') -Force
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($Path, $Value) { [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Value -Depth 20), $utf8) }
$script:prev = $null
function Get-Sample([string]$Phase, $Process) {
  $s = [ordered]@{ timestamp=[DateTimeOffset]::UtcNow.ToString('o'); phase=$Phase; availableMiB=$null; pagesPerSec=$null
    hostCpuPercent=$null; k6CpuPercentHost=$null; monitorError=$null; containerFailure=$null; readinessFailure=$null }
  try {
    $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    $p = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
    $cores = [int](Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors
    $s.availableMiB = [double]$m.AvailableMBytes; $s.pagesPerSec = [double]$m.PagesPersec; $s.hostCpuPercent = [double]$p.PercentProcessorTime
    if ($Process) {
      $Process.Refresh(); $now = [DateTimeOffset]::UtcNow; $cpu = $Process.TotalProcessorTime.TotalSeconds
      $s.k6CpuPercentHost = if ($script:prev) { [math]::Round((($cpu - $script:prev.cpu) / ($now - $script:prev.t).TotalSeconds / $cores) * 100, 1) } else { 0 }
      $script:prev = @{ t=$now; cpu=$cpu }
    }
  } catch { $s.monitorError = $_.Exception.Message }
  [pscustomobject]$s
}
$hashes = [ordered]@{}
foreach ($f in 'tests\k6\load.js','tests\k6\load-grpc.js','tests\k6\lib\config.mjs','tests\k6\resource-guard.psm1') {
  $hashes[$f.Replace('\','/')] = (Get-FileHash (Join-Path $repo $f)).Hash.ToLower()
}
$head = (git -C $repo rev-parse HEAD).Trim()
$verdict = [ordered]@{ runId=$RunId; protocol=$Protocol; generatorHead=$head; hashes=$hashes; k6StartedAt=$null; k6EndedAt=$null
  k6Exit=$null; guardStop=$null; preflightStable=$false }
$samples = @()
for ($i = 0; $i -lt 12; $i++) {
  $samples += Get-Sample 'preflight' $null
  if (Get-ResourceSafetyDecision -Samples $samples) { break }
  if (Test-ResourceStabilityWindow -Samples $samples) { $verdict.preflightStable = $true; break }
  Start-Sleep 5
}
if (!$verdict.preflightStable) {
  $d = Get-ResourceSafetyDecision -Samples $samples
  $verdict.guardStop = if ($d) { $d } else { @{ code='generator-unstable-preflight'; reason='No three stable samples in 12 attempts.' } }
  Save-Json "$out\generator-samples.json" @($samples); Save-Json "$out\verdict.json" $verdict; exit 3
}
$script = if ($Protocol -eq 'grpc') { 'load-grpc.js' } else { 'load.js' }
$env:PROFILE='arrival-rate'; $env:WORKLOAD='S9'; $env:S9_OPERATION='S1'; $env:PROTOCOL=$Protocol
$env:ARRIVAL_RATE="$Rate"; $env:PREALLOCATED_VUS="$PreAllocated"; $env:MAX_VUS="$MaxVus"; $env:VUS="$PreAllocated"
$env:WARMUP_SECONDS="$WarmupSeconds"; $env:DURATION_SECONDS="$Seconds"; $env:THINK_TIME_SECONDS='0'; $env:REQUEST_TIMEOUT='30s'
$env:READY_FOR_MEASUREMENT='yes'; $env:RUN_ID=$RunId; $env:GIT_SHA=$GitSha; $env:DATASET_CHECKSUM=$Dataset; $env:EVIDENCE='backend'
$env:K6_CSV_TIME_FORMAT='unix_milli'
$env:BASE_URL="http://${TargetHost}:8080"; $env:GRPC_URL="${TargetHost}:9091"
$k6 = (Get-Command k6).Source
$psi = [Diagnostics.ProcessStartInfo]::new($k6)
foreach ($a in @('run','--quiet','--no-color','--summary-trend-stats','avg,min,med,max,p(90),p(95),p(99)','--summary-export',"$out\summary.json",'--out',"csv=$out\points.csv.gz",$script)) { $psi.ArgumentList.Add($a) }
$psi.WorkingDirectory = Join-Path $repo 'tests\k6'; $psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
$child = [Diagnostics.Process]::Start($psi)
$verdict.k6StartedAt = [DateTimeOffset]::UtcNow.ToString('o')
[IO.File]::WriteAllText("$out\k6.started", $verdict.k6StartedAt, $utf8)  # the controller times the outage from this marker
$stdout = $child.StandardOutput.ReadToEndAsync(); $stderr = $child.StandardError.ReadToEndAsync()
while (!$child.HasExited) {
  Start-Sleep 5
  if ($child.HasExited) { break }
  $samples += Get-Sample 'load' $child
  $d = Get-ResourceSafetyDecision -Samples $samples
  if ($d) { $verdict.guardStop = $d; Stop-GuardedK6 -Child $child -Decision $d; break }
  if (Test-Path "$out\controller.cancel") { $verdict.guardStop = @{ code='controller-guard-stop'; reason=(Get-Content "$out\controller.cancel" -Raw) }; $child.Kill(); break }
}
$child.WaitForExit()
$verdict.k6EndedAt = [DateTimeOffset]::UtcNow.ToString('o'); $verdict.k6Exit = $child.ExitCode
[IO.File]::WriteAllText("$out\k6.out.txt", $stdout.Result + "`n--- stderr ---`n" + $stderr.Result, $utf8)
Save-Json "$out\generator-samples.json" @($samples); Save-Json "$out\verdict.json" $verdict
if ($verdict.guardStop) { exit 4 }
exit $child.ExitCode
