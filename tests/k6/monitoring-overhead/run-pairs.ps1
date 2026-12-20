# Paired monitoring ON/OFF experiment controller (Merve). See PROTOKOL.md for the pre-registered design.
# For every trial lab-result-service is recreated from the same image in the requested mode (ON: bench,seed;
# OFF: bench,bench-nomon,seed), the mode is verified, and the same open-model S1 load is driven from Acer by
# acer-guarded-k6.ps1. Both machines run the unchanged official resource guard (resource-guard.psm1).
# Official campaigns are not touched: this script never calls campaign.mjs or run.ps1.
param(
  [Parameter(Mandatory)][string]$OutRoot,
  [int]$Pairs = 5,
  [int]$Rate = 200,
  [int]$PreAllocated = 50,
  [int]$MaxVus = 100,
  [int]$WarmupSeconds = 30,
  [int]$Seconds = 120,
  [string]$Frozen = 'C:\Users\Merve\AppData\Local\YM491\Frozen-9db12327',
  [string]$GeneratorHost = '192.168.1.36',
  [string]$GeneratorUser = 'Mert Tunçsezen',
  [string]$TargetHost = '192.168.1.48',
  [string]$BackendSha = 'f5230d954ab7648b193c6ca5fe98eafeef62e755',
  [switch]$ScheduleOnly,
  # Pre-registered pair re-run (PROTOKOL.md): keys like '1/grpc'; both arms run again as attempt 2 in the same OutRoot.
  [string[]]$RerunPairs
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$qaRoot = (Resolve-Path (Join-Path $here '..\..\..')).Path
Import-Module (Join-Path $here '..\resource-guard.psm1') -Force
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Save-Json($Path, $Value) { [IO.File]::WriteAllText($Path, (ConvertTo-Json -InputObject $Value -Depth 20), $utf8) }
function Log($m) { $line = '{0} {1}' -f (Get-Date -Format 'HH:mm:ss'), $m; Write-Host $line; Add-Content (Join-Path $OutRoot 'run.log') $line }
$ssh = 'C:\Windows\System32\OpenSSH\ssh.exe'; $scp = 'C:\Windows\System32\OpenSSH\scp.exe'
$key = Join-Path $HOME '.ssh\ym491_ed25519'
# scp.exe rejects a user name with a space when it is given inline, so ssh and scp both use a generated config alias.
New-Item -ItemType Directory -Force $OutRoot | Out-Null
$sshConfig = Join-Path $OutRoot 'acer-ssh.config'
[IO.File]::WriteAllText($sshConfig, "Host acer-gen`n  HostName $GeneratorHost`n  User `"$GeneratorUser`"`n  IdentityFile `"$key`"`n  BatchMode yes`n  ConnectTimeout 10`n", (New-Object System.Text.UTF8Encoding($false)))
$remote = 'acer-gen'
function Invoke-Acer([string]$Command) { & $ssh -F $sshConfig $remote $Command }
$compose = @('compose','-p','ym491local','-f',"$Frozen\docker-compose.yml",'-f',"$Frozen\docker-compose.qa-live.yml",'-f',"$Frozen\docker-compose.frozen.yml")
$nomon = Join-Path $here 'nomon.compose.yml'

New-Item -ItemType Directory -Force $OutRoot | Out-Null
$qaSha = (git -C $qaRoot rev-parse HEAD).Trim()
if (git -C $qaRoot status --porcelain -- tests/k6) { throw 'QA checkout has uncommitted tests/k6 changes; commit before running.' }
$dataset = (Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 5)
$datasetSha = [string]$dataset.lab.dataset.checksumSha256
if ($datasetSha -notmatch '^[0-9a-f]{64}$') { throw "Dataset checksum not found in /actuator/info: $($dataset.lab | ConvertTo-Json -Compress)" }

$schedulePath = Join-Path $OutRoot 'schedule.json'
if (!(Test-Path $schedulePath)) {
  $protocols = @('rest','graphql','grpc'); $rows = @()
  for ($p = 1; $p -le $Pairs; $p++) {
    for ($k = 0; $k -lt 3; $k++) {
      $protocol = $protocols[($k + $p - 1) % 3]
      $first = if ([Security.Cryptography.RandomNumberGenerator]::GetInt32(2)) { 'ON' } else { 'OFF' }
      foreach ($mode in @($first, $(if ($first -eq 'ON') { 'OFF' } else { 'ON' }))) {
        $rows += [ordered]@{ pair=$p; protocol=$protocol; mode=$mode; firstMode=$first }
      }
    }
  }
  Save-Json $schedulePath ([ordered]@{ createdAt=[DateTimeOffset]::UtcNow.ToString('o'); qaSha=$qaSha; backendSha=$BackendSha
    dataset=$datasetSha; rate=$Rate; preAllocatedVUs=$PreAllocated; maxVUs=$MaxVus; warmupSeconds=$WarmupSeconds
    seconds=$Seconds; workload='S1 (open model, S9 arrival-rate executor)'; rows=$rows })
}
$schedule = Get-Content $schedulePath -Raw | ConvertFrom-Json
Log ("schedule sha256 {0}" -f (Get-FileHash $schedulePath).Hash.ToLower())
if ($ScheduleOnly) { return }

function Set-Mode([string]$Mode) {
  $dargs = @($compose)
  if ($Mode -eq 'OFF') { $dargs += @('-f', $nomon) }
  $dargs += @('up','-d','--no-deps','--no-build','--force-recreate','lab-result-service')
  & docker @dargs 2>&1 | Out-Null
  if ($LASTEXITCODE) { throw "docker compose up failed for mode $Mode" }
  $deadline = (Get-Date).AddSeconds(300)
  while ((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy') {
    if ((Get-Date) -gt $deadline) { throw "lab-result-service not healthy in mode $Mode" }
    Start-Sleep 3
  }
  $prom = (Invoke-WebRequest 'http://127.0.0.1:8081/actuator/prometheus' -SkipHttpErrorCheck -TimeoutSec 5).StatusCode
  $info = Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 5
  $envs = docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' lab-result-service | Where-Object { $_ -like 'SPRING_PROFILES_ACTIVE=*' }
  $expected = if ($Mode -eq 'ON') { 'SPRING_PROFILES_ACTIVE=bench,seed' } else { 'SPRING_PROFILES_ACTIVE=bench,bench-nomon,seed' }
  [ordered]@{ mode=$Mode; prometheusStatus=$prom; profiles=$envs; backendSha=$info.build.git.sha
    containerId=(docker inspect -f '{{.Id}}' lab-result-service); imageId=(docker inspect -f '{{.Image}}' lab-result-service)
    modeVerified=($envs -eq $expected -and (($Mode -eq 'ON' -and $prom -eq 200) -or ($Mode -eq 'OFF' -and $prom -eq 404)) -and $info.build.git.sha -eq $BackendSha) }
}
function Get-BackendSample {
  $raw = docker exec lab-result-service cat /sys/fs/cgroup/cpu.stat /sys/fs/cgroup/memory.current
  [ordered]@{ timestamp=[DateTimeOffset]::UtcNow.ToString('o')
    usageUsec=[int64](($raw | Where-Object { $_ -like 'usage_usec *' }) -split ' ')[1]; memoryBytes=[int64]($raw | Select-Object -Last 1) }
}
function Get-HostSample([string]$Phase) {
  $s = [ordered]@{ timestamp=[DateTimeOffset]::UtcNow.ToString('o'); phase=$Phase; availableMiB=$null; pagesPerSec=$null; hostCpuPercent=$null
    monitorError=$null; containerFailure=$null; readinessFailure=$null }
  try {
    $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory; $p = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
    $s.availableMiB = [double]$m.AvailableMBytes; $s.pagesPerSec = [double]$m.PagesPersec; $s.hostCpuPercent = [double]$p.PercentProcessorTime
    if ((docker inspect -f '{{.State.Health.Status}}' lab-result-service) -ne 'healthy') { $s.readinessFailure = 'lab-result-service not healthy' }
  } catch { $s.monitorError = $_.Exception.Message }
  [pscustomobject]$s
}
function Wait-AcerWindow {
  # Acer runs the Windows storage optimizer analysis at xx:49 on odd hours (measured 20 Dec); a trial must not overlap it.
  while ($true) { $n = Get-Date; if (($n.Hour % 2 -eq 1) -and $n.Minute -ge 42 -and $n.Minute -lt 53) { Log 'waiting for Acer maintenance window'; Start-Sleep 30 } else { return } }
}

function Wait-AcerQuiet {
  # Scheduling only (guard limits unchanged): do not start a trial while Windows servicing (TiWorker/TrustedInstaller)
  # runs on Acer or while it pages; such a trial would be rejected by the generator preflight anyway.
  $deadline = (Get-Date).AddMinutes(60)
  while ((Get-Date) -lt $deadline) {
    $probe = Invoke-Acer '$c0 = (Get-Process TiWorker -ErrorAction SilentlyContinue | Measure-Object CPU -Sum).Sum; $s = 1..3 | % { (Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).PagesPersec; Start-Sleep 4 }; $busy = [int](((Get-Process TiWorker -ErrorAction SilentlyContinue | Measure-Object CPU -Sum).Sum - $c0) -gt 1); "{0} {1}" -f ($s | Measure -Maximum).Maximum, $busy'
    $parts = "$probe".Trim() -split ' '
    if ($parts.Count -eq 2 -and [double]$parts[0] -lt 1000 -and [int]$parts[1] -eq 0) { return }
    Log "generator busy (max pages/s $($parts[0]), TiWorker active $($parts[1])); waiting"
    Start-Sleep 60
  }
  Log 'generator still busy after 60 min; trial proceeds and the guard decides'
}

function Invoke-Trial($Row, [int]$Attempt) {
  $id = [guid]::NewGuid().ToString('N')
  $dir = Join-Path $OutRoot ("p{0}-{1}-{2}-a{3}-{4}" -f $Row.pair, $Row.protocol, $Row.mode, $Attempt, $id.Substring(0,8))
  New-Item -ItemType Directory $dir | Out-Null
  Wait-AcerWindow
  Wait-AcerQuiet
  $start =[DateTimeOffset]::UtcNow.ToString('o')
  $mode = Set-Mode $Row.mode
  Save-Json "$dir\mode.json" $mode
  if (!$mode.modeVerified) { Save-Json "$dir\trial.json" ([ordered]@{ id=$id; valid=$false; reason='mode not verified' }); return $false }
  $hostSamples = @()
  for ($i = 0; $i -lt 12; $i++) { $hostSamples += Get-HostSample 'preflight'; if (Test-ResourceStabilityWindow -Samples $hostSamples) { break }; Start-Sleep 5 }
  if (!(Test-ResourceStabilityWindow -Samples $hostSamples)) { Save-Json "$dir\host-samples.json" @($hostSamples); Save-Json "$dir\trial.json" ([ordered]@{ id=$id; valid=$false; reason='controller preflight unstable' }); return $false }
  $cmd = "pwsh -NoProfile -File `$env:LOCALAPPDATA\YM491\onoff\acer-guarded-k6.ps1 -RunId $id -Protocol $($Row.protocol) -Rate $Rate -PreAllocated $PreAllocated -MaxVus $MaxVus -WarmupSeconds $WarmupSeconds -Seconds $Seconds -GitSha $qaSha -Dataset $datasetSha -TargetHost $TargetHost"
  $proc = Start-Process -FilePath $ssh -ArgumentList @('-F', "`"$sshConfig`"", $remote, $cmd) -NoNewWindow -PassThru -RedirectStandardOutput "$dir\ssh.out" -RedirectStandardError "$dir\ssh.err"
  $backend = @(); $stop = $null
  while (!$proc.HasExited) {
    $backend += Get-BackendSample
    $hostSamples += Get-HostSample 'load'
    if (!$stop) {
      $stop = Get-ResourceSafetyDecision -Samples @($hostSamples | Where-Object phase -eq 'load')
      if ($stop) { Log "controller guard stop: $($stop.code)"; Invoke-Acer "Set-Content `"`$env:LOCALAPPDATA\YM491\OnOff-Runs\$id\controller.cancel`" '$($stop.code)'" | Out-Null }
    }
    Start-Sleep 5
  }
  $proc.WaitForExit(); $backend += Get-BackendSample
  & $scp -q -F $sshConfig "${remote}:AppData/Local/YM491/OnOff-Runs/$id/*" "$dir/"
  Save-Json "$dir\backend-samples.json" @($backend); Save-Json "$dir\host-samples.json" @($hostSamples)
  $verdict = if (Test-Path "$dir\verdict.json") { Get-Content "$dir\verdict.json" -Raw | ConvertFrom-Json } else { $null }
  # Same completeness rule as analyze.mjs (PROTOKOL.md "Geçerlilik"), so invalid pairs are re-run automatically.
  $complete = $false
  if (Test-Path "$dir\summary.json") {
    $m = (Get-Content "$dir\summary.json" -Raw | ConvertFrom-Json).metrics; $expected = $Rate * $Seconds
    $complete = [int64]$m.qa_started.count -eq $expected -and [int64]$m.qa_successes.count -eq $expected -and [double]$m.qa_failure_rate.value -eq 0 -and
      [int64]($m.dropped_iterations.count ?? 0) -eq 0 -and [int64]($m.qa_data_integrity_errors.count ?? 0) -eq 0
  }
  $valid = $proc.ExitCode -eq 0 -and $verdict -and !$verdict.guardStop -and !$stop -and $verdict.k6Exit -eq 0 -and (Test-Path "$dir\summary.json") -and
    $verdict.generatorHead -eq 'dc6d73ac13279c1f49779884b804bf4409d2c15a' -and $mode.imageId -eq $script:imageId -and $complete
  Save-Json "$dir\trial.json" ([ordered]@{ id=$id; pair=$Row.pair; protocol=$Row.protocol; mode=$Row.mode; firstMode=$Row.firstMode; attempt=$Attempt
    start=$start; end=[DateTimeOffset]::UtcNow.ToString('o'); sshExit=$proc.ExitCode; controllerGuardStop=$stop; valid=[bool]$valid })
  Log ("pair {0} {1} {2} attempt {3}: {4}" -f $Row.pair, $Row.protocol, $Row.mode, $Attempt, $(if ($valid) { 'completed' } else { 'INVALID' }))
  return [bool]$valid
}

$script:imageId = docker inspect -f '{{.Image}}' lab-result-service
& $scp -q -F $sshConfig (Join-Path $here 'acer-guarded-k6.ps1') "${remote}:AppData/Local/YM491/onoff/acer-guarded-k6.ps1"
if ($LASTEXITCODE) { throw 'Could not copy acer-guarded-k6.ps1 to the generator' }
Log "QA $qaSha backend $BackendSha dataset $datasetSha image $($script:imageId)"
$failedPairs = @()
try {
  # Execute in schedule.json order (Group-Object would sort the pairs alphabetically).
  $keys = [Collections.Generic.List[string]]::new()
  foreach ($r in $schedule.rows) { $k = "$($r.pair)/$($r.protocol)"; if (!$keys.Contains($k)) { $keys.Add($k) } }
  if ($RerunPairs) { $keys = [Collections.Generic.List[string]]::new(); $failedPairs = @(); foreach ($k in $RerunPairs) { $rows = @($schedule.rows | Where-Object { "$($_.pair)/$($_.protocol)" -eq $k }); if ($rows.Count -ne 2) { throw "Unknown pair $k" }; $failedPairs += ,$rows } }
  foreach ($k in $keys) {
    $rows = @($schedule.rows | Where-Object { "$($_.pair)/$($_.protocol)" -eq $k })
    $ok = $true
    foreach ($row in $rows) { if ($ok) { $ok = Invoke-Trial $row 1 } }
    if (!$ok) { $failedPairs += ,$rows }
  }
  foreach ($rows in $failedPairs) {
    Log "re-running pair $($rows[0].pair) $($rows[0].protocol) once (pre-registered rule)"
    $ok = $true
    foreach ($row in $rows) { if ($ok) { $ok = Invoke-Trial $row 2 } }
  }
} finally {
  Log 'restoring monitoring ON (bench,seed)'
  $restored = Set-Mode 'ON'
  Save-Json (Join-Path $OutRoot 'restored-mode.json') $restored
  Log "restored modeVerified=$($restored.modeVerified)"
}
