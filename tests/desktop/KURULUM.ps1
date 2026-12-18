param([switch]$Apply)

$ErrorActionPreference = 'Stop'

function Check-Exit {
    if ($LASTEXITCODE -ne 0) {
        throw "Komut basarisiz: $LASTEXITCODE"
    }
}

$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "../..")).Path

Set-Location -LiteralPath $repo

foreach ($tool in 'git','node','npm.cmd','docker','pwsh') {
    if (!(Get-Command $tool -ErrorAction SilentlyContinue)) {
        throw "Eksik arac: $tool"
    }
}

$k6 = Get-Command k6.exe -ErrorAction SilentlyContinue
if (!$k6) {
    $k6 = Get-ChildItem "$env:USERPROFILE\.copilot\tools\k6" -Filter k6.exe -Recurse -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -First 1
}
if (!$k6) {
    throw 'k6 bulunamadi. Once k6 kurun.'
}

if ((git branch --show-current) -ne 'azra/qa-final-acceptance') {
    throw 'Yanlis QA dali.'
}

$sha = git rev-parse origin/main
Check-Exit

$folder = Join-Path $env:LOCALAPPDATA "YM491\portable-$sha"
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) 'YM491 Otomasyon'

Write-Host "Backend SHA: $sha"
Write-Host "Kurulum: $folder"
Write-Host "Masaustu: $desktop"

if (!$Apply) {
    Write-Host 'PLAN MODU: Degisiklik yapilmadi.'
    exit 0
}

if ((Read-Host 'Yeni yerel kurulum icin KUR yazin') -cne 'KUR') {
    exit 0
}

if ($env:DOCKER_HOST -or $env:DOCKER_CONTEXT) {
    throw 'Yalniz yerel Docker desteklenir.'
}

$endpoint = docker context inspect --format '{{.Endpoints.docker.Host}}'
Check-Exit
if ($endpoint -notmatch '^npipe:////\./pipe/') {
    throw 'Yerel Docker Desktop gerekli.'
}



$mutex = [System.Threading.Mutex]::new($false, 'Local\YM491PortableInstallation')
$acquired = $false
try {
    $acquired = $mutex.WaitOne(0)
} catch [System.Threading.AbandonedMutexException] {
    $acquired = $true
}
if (!$acquired) {
    $mutex.Dispose()
    throw 'Baska bir kurulum devam ediyor.'
}

try {
    if (Test-Path -LiteralPath $desktop) {
        throw 'Mevcut masaustu kurulumu korunuyor. BASLAT.cmd kullanin.'
    }

    foreach ($name in 'LAB_DB_PASSWORD','GRAFANA_ADMIN_PASSWORD','GIT_SHA','COMPOSE_FILE','COMPOSE_PROJECT_NAME','COMPOSE_ENV_FILES','COMPOSE_PROFILES') {
        if ([Environment]::GetEnvironmentVariable($name)) {
            throw "Cakisan ortam degiskeni: $name"
        }
    }

$ownerFile = Join-Path $folder 'installation-owner.txt'
$owner = $null

if (Test-Path -LiteralPath $ownerFile) {
    $owner = (Get-Content -LiteralPath $ownerFile -Raw).Trim()
    if ($owner -notmatch '^[a-f0-9]{32}$') {
        throw 'Gecersiz kurulum kimligi.'
    }
}

if ((Get-Process k6 -ErrorAction SilentlyContinue) -or (Test-Path -LiteralPath "$repo/tests/k6/results/campaign.lock")) {
    throw 'Etkin k6 veya kampanya kilidi var.'
}
docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    docker desktop start --timeout 180
    Check-Exit
}
$existing = @(docker ps -a --format '{{json .}}')
Check-Exit

foreach ($line in $existing) {
    $item = $line | ConvertFrom-Json
    if ($item.Names -match '^(lab-postgres|lab-result-service|patient-service|lab-prometheus|lab-grafana|lab-cadvisor|lab-frontend)$' -or
        $item.Labels -match 'com\.docker\.compose\.project=ym491local(,|$)') {
        if (!$owner -or $item.Labels -notmatch "(^|,)ym491.installation=$owner(,|$)") {
            throw 'Baska kuruluma ait konteyner bulundu.'
        }
    }
}

$volumes = @(docker volume ls --format '{{json .}}')
Check-Exit

foreach ($line in $volumes) {
    $item = $line | ConvertFrom-Json
    if ($item.Name -match '^ym491local_') {
        if (!$owner -or $item.Labels -notmatch "(^|,)ym491.installation=$owner(,|$)") {
            throw 'Baska kuruluma ait veri birimi bulundu.'
        }
    }
}

New-Item -ItemType Directory -Force -Path $folder | Out-Null

if (!$owner) {
    $owner = [Guid]::NewGuid().ToString('N')
    New-Item -ItemType File -Path $ownerFile -Value $owner | Out-Null
}

git archive -o "$folder\source.zip" $sha docker-compose.yml services pom.xml monitoring .dockerignore frontend tests/k6
Check-Exit
Expand-Archive -LiteralPath "$folder\source.zip" -DestinationPath $folder -Force

function New-Password {
    [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
}

$envFile = Join-Path $folder '.env'

if (!(Test-Path $envFile)) {
    @(
        "LAB_DB_PASSWORD=$(New-Password)"
        "GRAFANA_ADMIN_PASSWORD=$(New-Password)"
        "GIT_SHA=$sha"
    ) | Set-Content $envFile -Encoding ASCII
}

@"
services:
  postgres:
    cpus: 1
    mem_limit: 768m
  lab-result-service:
    cpus: 2
    mem_limit: 1g
    build:
      args:
        GIT_SHA: "$sha"
    environment:
      APP_DATASET_VERIFY_MODE: full
  patient-service:
    cpus: 1
    mem_limit: 512m
    environment:
      JAVA_TOOL_OPTIONS: "-XX:+UseG1GC -Xmx256m"
"@ | Set-Content "$folder\docker-compose.override.yml" -Encoding ASCII


$ownershipFile = Join-Path $folder 'ownership.yml'
$ownership = @('services:')

foreach ($service in 'postgres','lab-result-service','patient-service','frontend','prometheus','grafana','cadvisor') {
    $ownership += "  $($service):"
    $ownership += '    labels:'
    $ownership += "      ym491.installation: $owner"
}

$ownership += 'volumes:'
foreach ($volume in 'lab-pgdata','lab-grafana-data','lab-prom-data') {
    $ownership += "  $($volume):"
    $ownership += '    labels:'
    $ownership += "      ym491.installation: $owner"
}

$ownership | Set-Content $ownershipFile -Encoding ASCII

$argsCompose = @(
    'compose','-p','ym491local',
    '--env-file',$envFile,
    '-f',"$folder\docker-compose.yml",
    '-f',"$folder\docker-compose.override.yml",
    '-f',$ownershipFile
)

docker @argsCompose --profile k6 config --quiet
Check-Exit

function Wait-BuildResources {
    for ($i = 0; $i -lt 12; $i++) {
        $samples = @(1..3 | ForEach-Object {
            $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
            $cpu = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
            Start-Sleep -Seconds 2
            [pscustomobject]@{ AvailableMBytes=$m.AvailableMBytes; PagesPersec=$m.PagesPersec; Cpu=$cpu.PercentProcessorTime }
        })

        $unsafe = @($samples | Where-Object {
            $null -eq $_.Cpu -or $_.Cpu -ge 90 -or
            $null -eq $_.PagesPersec -or $_.AvailableMBytes -lt 2048 -or
            $_.PagesPersec -ge 1000
        })

        if ($unsafe.Count -eq 0) {
            Write-Host 'Kaynak kontrolu basarili.'
            return
        }

        Write-Host 'Kaynaklar bekleniyor...'
        Start-Sleep -Seconds 5
    }

    throw 'Kararli kaynak penceresi bulunamadi.'
}

$env:COMPOSE_PARALLEL_LIMIT = '1'

foreach ($service in 'lab-result-service','patient-service','frontend') {
    Wait-BuildResources
    docker @argsCompose build $service
    Check-Exit
}

Wait-BuildResources
docker @argsCompose up -d --no-build --wait --wait-timeout 300
Check-Exit

node tests/k6/verify-deployment.mjs --bff
Check-Exit


$stage = "$desktop.pending-$owner"

New-Item -ItemType Directory -Force -Path $stage | Out-Null

Copy-Item "$repo\tests\desktop\*" $stage -Recurse -Force

foreach ($dir in 'config','logs','reports','state') {
    New-Item -ItemType Directory -Force -Path (Join-Path $stage $dir) | Out-Null
}

@{
    repo = $repo
    source = $folder
    branch = 'azra/qa-final-acceptance'
    project = 'ym491local'
} | ConvertTo-Json | Set-Content "$stage\config\local.json" -Encoding UTF8

foreach ($file in 'BASLAT.cmd','manager.mjs','config/local.json') {
    if (!(Test-Path -LiteralPath (Join-Path $stage $file) -PathType Leaf)) {
        throw "Eksik kurulum dosyasi: $file"
    }
}

[System.IO.Directory]::Move($stage,$desktop)

Write-Host 'Yerel kurulum tamamlandi. BASLAT.cmd kullanilabilir.'

} finally {
    $mutex.ReleaseMutex()
    $mutex.Dispose()
}
