param([switch]$CheckOnly,[switch]$Apply)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'Resolve-K6.ps1')
function Checked {param([string]$Exe,[string[]]$Arguments);& $Exe @Arguments;if($LASTEXITCODE -ne 0){throw "$Exe failed; evidence retained."}}
foreach($exe in 'git','node','npm.cmd','docker','pwsh'){
    if(!(Get-Command $exe -ErrorAction SilentlyContinue)){throw "Required tool missing: $exe"}
}
$k6=Resolve-K6Executable
if([int](& node -p "process.versions.node.split('.')[0]") -lt 22){throw 'Node 22+ required.'}
if((Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum).Sum/1GB -lt 16){throw 'Use the planned 16 GB computer for this clean installation.'}
if($env:DOCKER_HOST -or $env:DOCKER_CONTEXT){throw 'Local Docker Desktop context required.'}
$endpoint=& docker context inspect --format '{{.Endpoints.docker.Host}}'
if($LASTEXITCODE -ne 0 -or $endpoint -notlike 'npipe://*'){throw 'Start local Docker Desktop with Linux containers.'}
$sha=(& git rev-parse HEAD).Trim()
if($LASTEXITCODE -ne 0 -or $sha -notmatch '^[a-f0-9]{40}$'){throw 'A frozen Git checkout is required.'}
Checked node @('tests/k6/lib/image-pins.mjs','--check')
Checked docker @('compose','version')
if($CheckOnly -or !$Apply){Write-Host 'FROZEN INSTALL PRECHECK PASSED. Use -Apply on the 16 GB PC.';exit 0}
if(@(& git status --porcelain --untracked-files=no).Count){throw 'Tracked source is modified.'}
$existing=@(& docker ps -a --filter 'label=com.docker.compose.project=ym491local' --format '{{.Names}}')
if($LASTEXITCODE -ne 0 -or $existing.Count){throw 'Existing ym491local installation preserved. Use its recorded checkout.'}
if(Test-Path -LiteralPath (Join-Path $root '.env')){throw 'Existing .env preserved; inspect it before installing.'}
function New-LocalSecret {
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try{$bytes=New-Object byte[] 24;$rng.GetBytes($bytes);return ([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant()}
    finally{$rng.Dispose()}
}
$keys=@('LAB_DB_PASSWORD','GRAFANA_ADMIN_PASSWORD','GIT_SHA');$old=@{}
foreach($key in $keys){$old[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
try{
    $env:LAB_DB_PASSWORD=New-LocalSecret;$env:GRAFANA_ADMIN_PASSWORD=New-LocalSecret;$env:GIT_SHA=$sha
    $envFile=Join-Path $root '.env'
    $lines=@("LAB_DB_PASSWORD=$env:LAB_DB_PASSWORD","GRAFANA_ADMIN_PASSWORD=$env:GRAFANA_ADMIN_PASSWORD","GIT_SHA=$sha")
    [IO.File]::WriteAllText($envFile,($lines -join "`n")+"`n",(New-Object Text.UTF8Encoding($false)))
    $compose=@('compose','-p','ym491local','--env-file',$envFile,'-f','docker-compose.yml','-f','docker-compose.qa-live.yml','-f','docker-compose.frozen.yml','--profile','qa-live')
    Checked docker ($compose+@('config','--quiet'))
    Checked docker ($compose+@('up','-d','--build'))
    $ready=$false
    for($i=0;$i -lt 90;$i++){
        try{
            $r=Invoke-RestMethod 'http://127.0.0.1:8081/actuator/health/readiness' -TimeoutSec 5
            $t=Invoke-RestMethod 'http://127.0.0.1:9090/api/v1/targets' -TimeoutSec 5
            $bad=@(@('lab-result-service','cadvisor','prometheus','qa-live-k6') | Where-Object {
                $job=$_;$m=@($t.data.activeTargets | Where-Object {$_.labels.job -eq $job})
                $m.Count -ne 1 -or $m[0].health -ne 'up'
            })
            if($r.status -eq 'UP' -and $t.status -eq 'success' -and !$bad.Count){$ready=$true;break}
        }catch{}
        Start-Sleep -Seconds 2
    }
    if(!$ready){throw 'Backend/monitoring not ready. No workload started.'}
    New-Item -ItemType Directory -Path tests/k6/results -Force | Out-Null
    @{qaSha=$sha;backendSha=$sha;official=$false;installedAt=(Get-Date).ToString('o')} |
        ConvertTo-Json | Set-Content tests/k6/results/frozen-environment.json -Encoding UTF8
    Checked node @('tests/k6/verify-deployment.mjs','--backend-sha',$sha,'--bff')
    Checked npm.cmd @('--prefix','frontend','ci','--no-fund','--no-audit')
    Checked npm.cmd @('--prefix','frontend','run','build')
    $launcher=Join-Path ([Environment]::GetFolderPath('Desktop')) 'YM491 Deneyleri.cmd'
    $uiScript=Join-Path $root 'tests/portable/Start-UI.ps1'
    [IO.File]::WriteAllText($launcher,"@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$uiScript`"`r`npause`r`n")
    Write-Host '16 GB FROZEN INSTALL READY. No load test was started.' -ForegroundColor Green
    Write-Host 'Continue with docs/qa/HAFTASONU-DONDURULMUS-PLAN.md.'
}finally{foreach($key in $keys){[Environment]::SetEnvironmentVariable($key,$old[$key],'Process')}}
