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

if ((git branch --show-current) -ne 'azratuncsezen-qa-performance-roadmap') {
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
if ($endpoint -notlike 'npipe://*') {
    throw 'Yerel Docker Desktop gerekli.'
}

$existing = docker ps -a --format '{{.Names}}'
Check-Exit

if ($existing -match '^(lab-postgres|lab-result-service|patient-service|lab-prometheus|lab-grafana|lab-cadvisor)$') {
    throw 'Mevcut proje konteynerleri var. Ilk kurulum iptal edildi.'
}

$volumes = docker volume ls --format '{{.Name}}'
Check-Exit
if ($volumes -match '^ym491local_') {
    throw 'Mevcut proje verileri var. Ilk kurulum iptal edildi.'
}

New-Item -ItemType Directory -Force -Path $folder | Out-Null

git archive -o "$folder\source.tar" $sha docker-compose.yml services pom.xml monitoring .dockerignore
Check-Exit
tar.exe -xf "$folder\source.tar" -C $folder
Check-Exit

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

$argsCompose = @(
    'compose','-p','ym491local',
    '--env-file',$envFile,
    '-f',"$folder\docker-compose.yml",
    '-f',"$folder\docker-compose.override.yml"
)

docker @argsCompose config --quiet
Check-Exit

function Wait-BuildResources {
    for ($i = 0; $i -lt 12; $i++) {
        $samples = @(1..3 | ForEach-Object {
            $m = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
            Start-Sleep -Seconds 2
            $m
        })

        $unsafe = @($samples | Where-Object {
            $_.AvailableMBytes -lt 2048 -or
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

foreach ($service in 'lab-result-service','patient-service') {
    Wait-BuildResources
    docker @argsCompose build $service
    Check-Exit
}

docker @argsCompose up -d --no-build --wait --wait-timeout 300
Check-Exit

node tests/k6/verify-deployment.mjs --bff
Check-Exit

New-Item -ItemType Directory -Force -Path $desktop | Out-Null

Copy-Item "$repo\tests\desktop\*" $desktop -Recurse -Force

foreach ($dir in 'config','logs','reports','state') {
    New-Item -ItemType Directory -Force -Path (Join-Path $desktop $dir) | Out-Null
}

@{
    repo = $repo
    source = $folder
    branch = 'azratuncsezen-qa-performance-roadmap'
    project = 'ym491local'
} | ConvertTo-Json | Set-Content "$desktop\config\local.json" -Encoding UTF8

Write-Host 'Yerel kurulum tamamlandi. BASLAT.cmd kullanilabilir.'
