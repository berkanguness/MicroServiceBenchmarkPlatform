param([switch]$CheckOnly)

$ErrorActionPreference = 'Stop'

function Get-Resources {
    $os = Get-CimInstance Win32_OperatingSystem
    $cpu = (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average
    if ($null -eq $os.FreePhysicalMemory -or $null -eq $cpu) { throw 'RAM veya CPU okunamadi.' }
    [PSCustomObject]@{
        FreeKiB = $os.FreePhysicalMemory
        Time = (Get-Date).ToString('o')
        TotalRAM_GB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
        FreeRAM_GB = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
        CPU_Percent = $cpu
    }
}

function Assert-Idle {
    $cfg = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'config/local.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($cfg.project -ne 'ym491local' -or !(Test-Path -LiteralPath $cfg.repo -PathType Container)) {
        throw 'Yerel proje ayarlari gecersiz.'
    }
    if ((Get-Process k6 -ErrorAction SilentlyContinue) -or
        (Test-Path -LiteralPath (Join-Path $cfg.repo 'tests/k6/results/campaign.lock'))) {
        throw 'Aktif yuk testi veya kampanya kilidi var.'
    }
}

if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) { throw 'Harici Docker baglami kullanilamaz.' }
if (!(Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI bulunamadi.' }
$endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
if ($LASTEXITCODE -ne 0 -or $endpoint -notmatch '^npipe:////\./pipe/') { throw 'Yerel Docker baglami gerekli.' }
Assert-Idle
$before = Get-Resources
$attempted = @()
$started = @()
$logDir = Join-Path $PSScriptRoot 'logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$log = Join-Path $logDir ('test-resources-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.json')
$completed = $false
try {
if (!$CheckOnly) {
    Write-Host 'WhatsApp ve Spotify pencerelerine normal kapatma istegi gonderilecek. ChatGPT, Codex ve sistem islemleri korunur.'
    if ((Read-Host 'Onay icin KAPAT yazin') -cne 'KAPAT') { exit 2 }
    Assert-Idle
    foreach ($app in Get-Process -Name 'WhatsApp.Root','WhatsApp','Spotify','SpotifyLauncher' -ErrorAction SilentlyContinue) {
        if ($app.SessionId -eq (Get-Process -Id $PID).SessionId -and $app.MainWindowHandle -ne 0) {
            if ($app.CloseMainWindow()) { $attempted += $app.ProcessName }
        }
    }
    if ($attempted.Count) { Start-Sleep -Seconds 15 }
}
$after = Get-Resources

# AUTO-DOCKER-READY
function Test-DockerReady {
    try { & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null } catch { return $false }
    return ($LASTEXITCODE -eq 0)
}

Write-Host 'Docker motoru kontrol ediliyor...'


if (!(Test-DockerReady)) {
    Write-Host 'Docker kapali. Otomatik baslatiliyor...'

    if ($CheckOnly) { throw 'Docker kapali.' }
    & docker desktop start --detach
    if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop baslatilamadi.' }

    $deadline = (Get-Date).AddSeconds(180)

    while (!(Test-DockerReady)) {
        if ((Get-Date) -ge $deadline) {
            throw 'Docker 180 saniye icinde hazir olmadi.'
        }
        Start-Sleep -Seconds 5
    }
}

Write-Host 'DOCKER MOTORU HAZIR' -ForegroundColor Green

Get-Resources | Format-Table


# AUTO-SERVICES-READY

$expected = @(
    'lab-postgres',
    'lab-result-service',
    'patient-service',
    'lab-prometheus',
    'lab-grafana',
    'lab-cadvisor',
    'lab-frontend'
)

$existing = @(docker ps -a --filter 'label=com.docker.compose.project=ym491local' --format '{{.Names}}')

if ($LASTEXITCODE -ne 0) {
    throw 'Container envanteri okunamadi.'
}

foreach ($name in $expected) {
    if ($name -notin $existing) {
        throw "Container eksik: $name. Kurulum menusu gerekli."
    }
}

$volume = docker inspect --format '{{range .Mounts}}{{.Name}}{{end}}' lab-postgres
if ($LASTEXITCODE -ne 0 -or $volume -ne 'ym491local_lab-pgdata') { throw 'PostgreSQL volume uyusmuyor.' }
function Wait-StableResources {
    $stable = 0

    for ($i = 0; $i -lt 36; $i++) {
        $r = Get-Resources
        $r | Format-Table | Out-Host

        $paging = (Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).PagesPersec

        $r | Add-Member -NotePropertyName PagesPerSec -NotePropertyValue $paging
        if ($r.FreeKiB -ge 786432 -and
            $r.CPU_Percent -lt 90 -and
            $null -ne $paging -and $paging -lt 1000) {
            $stable++
        } else {
            $stable = 0
        }

        if ($stable -ge 3) { return $r }
        Start-Sleep -Seconds 5
    }

    throw 'Kaynaklar dengelenmedi. Guvenli durdurma.'
}

function Get-LocalService($name) {
    $json = docker inspect --type container --format '{{json .State}}' $name
    if ($LASTEXITCODE -ne 0) { throw "Container okunamadi: $name" }
    return ($json | ConvertFrom-Json)
}
function Test-ServiceReady($name,$state) {
    if (!$state.Running -or $state.Paused -or $state.Restarting -or $state.OOMKilled) { return $false }
    if ($state.Health) { return $state.Health.Status -eq 'healthy' }
    return $name -notin 'lab-postgres','lab-result-service','patient-service','lab-cadvisor','lab-frontend'
}

foreach ($name in $expected) {
    $state = Get-LocalService $name
    if (!$state.Running) {
        if ($CheckOnly) { throw "Servis kapali: $name" }
        $null = Wait-StableResources
        Assert-Idle
        docker start $name
        if ($LASTEXITCODE -ne 0) { throw "Baslatilamadi: $name" }
        $started += $name
    }
    for ($i = 0; $i -lt 60; $i++) {
        $state = Get-LocalService $name
        if (Test-ServiceReady $name $state) { break }
        if (!$state.Running -or $state.Paused) { throw "Servis kullanilamiyor: $name" }
        Start-Sleep -Seconds 2
    }
    if (!(Test-ServiceReady $name $state)) { throw "Servis hazir olmadi: $name" }
}
$final = Wait-StableResources
Assert-Idle
foreach ($name in $expected) {
    if (!(Test-ServiceReady $name (Get-LocalService $name))) { throw "Servis hazir degil: $name" }
}
$completed = $true
Write-Host '7 SERVIS HAZIR - UYGULAMA DOGRULAMASI AYRI YAPILIR'
} finally {
    [pscustomobject]@{
        Before=$before; After=$after; Final=$final; Completed=$completed
        CheckOnly=[bool]$CheckOnly; CloseRequested=$attempted; Started=$started
        GainedRAM_GB=$(if ($after) { [math]::Round(($after.FreeRAM_GB - $before.FreeRAM_GB),2) })
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $log -Encoding UTF8
}
exit 0
