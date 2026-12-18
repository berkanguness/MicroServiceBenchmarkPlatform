param([switch]$NoPush)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'Resolve-K6.ps1')
function Checked {param([string]$Exe,[string[]]$Arguments);& $Exe @Arguments;if($LASTEXITCODE -ne 0){throw "$Exe failed. Technical closure NOT recorded."}}
if(Get-Process k6 -ErrorAction SilentlyContinue){throw 'Another k6 run is active. Let it finish; nothing was changed.'}
if(Test-Path tests/k6/results/campaign.lock){throw 'Campaign lock exists. Inspect the previous run before continuing.'}
if($env:DOCKER_HOST -or $env:DOCKER_CONTEXT){throw 'Local Docker context required.'}
$endpoint=& docker context inspect --format '{{.Endpoints.docker.Host}}'
if($LASTEXITCODE -ne 0 -or $endpoint -notlike 'npipe://*'){throw 'Local Docker Desktop required.'}
$branch=(& git branch --show-current).Trim()
if($branch -notlike 'azra/technical-closure-*'){throw 'Use the isolated technical closure branch.'}
if(@(& git status --porcelain --untracked-files=no).Count){throw 'Tracked source is modified. Existing work preserved.'}
$k6=Resolve-K6Executable
$env:Path=[IO.Path]::GetDirectoryName($k6)+';'+$env:Path
$k6Version=(& $k6 version | Out-String).Trim()
if($LASTEXITCODE -ne 0){throw 'k6 version failed.'}
$image=@(& docker image inspect node:24-alpine | ConvertFrom-Json)[0]
if($LASTEXITCODE -ne 0 -or !$image){throw 'The existing node:24-alpine QA observer image was not found.'}
$nodeDigest=@($image.RepoDigests | Where-Object {$_ -match '(?:^|/)node@sha256:[a-f0-9]{64}$'}) | Select-Object -First 1
if(!$nodeDigest){throw 'Node registry digest unavailable; no floating-image freeze was accepted.'}
$manifest='tests/portable/image-pins.json'
$pins=Get-Content $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
$pins.images | Add-Member -NotePropertyName 'node:24-alpine' -NotePropertyValue ($nodeDigest.Split('@')[-1]) -Force
$pins | ConvertTo-Json -Depth 5 | Set-Content $manifest -Encoding UTF8
Checked node @('tests/k6/lib/image-pins.mjs')
Checked node @('tests/k6/lib/image-pins.mjs','--check')
foreach($entry in $pins.images.PSObject.Properties){
    Write-Host ('Checking registry pin: '+$entry.Name)
    & docker buildx imagetools inspect ($entry.Name+'@'+$entry.Value) --raw | Out-Null
    if($LASTEXITCODE -ne 0){throw ('Registry pin cannot be resolved: '+$entry.Name)}
}
Checked git @('add','--',$manifest,'docker-compose.qa-live.yml')
& git diff --cached --quiet
if($LASTEXITCODE -eq 1){Checked git @('commit','-m','Freeze the live QA observer to its verified registry digest')}
elseif($LASTEXITCODE -ne 0){throw 'Git index check failed.'}
$sha=(& git rev-parse HEAD).Trim()
$info=Invoke-RestMethod 'http://127.0.0.1:8081/actuator/info' -TimeoutSec 10
$backendSha=[string]$info.build.git.sha
if($backendSha -notmatch '^[a-f0-9]{40}$'){throw 'Running backend source is unavailable.'}
Checked git @('cat-file','-e',($backendSha+'^{commit}'))
Checked powershell.exe @('-NoProfile','-ExecutionPolicy','Bypass','-File','tests/portable/Night-Acceptance.ps1','-BackendSha',$backendSha)
$night=Get-Content tests/k6/results/night-acceptance.json -Raw -Encoding UTF8 | ConvertFrom-Json
if($night.qaSha -ne $sha -or !$night.k6ChartReplayVerified -or !$night.liveQuantilesVerified){throw 'Final source acceptance incomplete.'}
$hash=[Security.Cryptography.SHA256]::Create()
try{$k6Hash=([BitConverter]::ToString($hash.ComputeHash([IO.File]::ReadAllBytes($k6)))).Replace('-','').ToLowerInvariant()}
finally{$hash.Dispose()}
$record=[ordered]@{passed=$true;checkedAt=(Get-Date).ToString('o');qaSha=$sha;backendSha=$backendSha;official=$false;imagePins=10;k6Version=$k6Version;k6ExeSha256=$k6Hash;pilotRunId=$night.pilotRunId;chartReplayVerified=$true;scope='Technical source closure; 200/500 VU, monitoring overhead and final report remain QA work';runtimeNote='Current backend was preserved. The clean 16 GB installer builds the frozen source and verifies its exact SHA.'}
$record | ConvertTo-Json -Depth 5 | Set-Content tests/k6/results/technical-closure.json -Encoding UTF8
$desktop=[Environment]::GetFolderPath('Desktop')
$package=Join-Path $desktop ('YM491-19Aralik-Hazir-'+$sha.Substring(0,8))
New-Item -ItemType Directory -Path $package -Force | Out-Null
Checked git @('bundle','create',(Join-Path $package 'YM491.bundle'),$branch)
@{qaSha=$sha;branch=$branch;origin='https://github.com/berkanguness/MicroServiceBenchmarkPlatform.git'} |
    ConvertTo-Json | Set-Content (Join-Path $package 'frozen-source.json') -Encoding UTF8
Copy-Item (Join-Path $PSScriptRoot 'Restore-Frozen.ps1') (Join-Path $package 'KUR.ps1')
[IO.File]::WriteAllText((Join-Path $package 'KUR.cmd'),"@echo off`r`npowershell.exe -NoProfile -ExecutionPolicy Bypass -File `"%~dp0KUR.ps1`"`r`npause`r`n")
Copy-Item tests/k6/results/technical-closure.json $package
Copy-Item docs/qa/HAFTASONU-DONDURULMUS-PLAN.md $package
$zip=$package+'.zip'
Compress-Archive -LiteralPath $package -DestinationPath $zip -Force
if(!$NoPush){Checked git @('push','-u','origin',$branch)}
Write-Host 'TEKNIK KAPANIS GECTI - YARIN QA DENEYLERI' -ForegroundColor Green
Write-Host "Transfer paketi: $zip"
Write-Host "Kanit: $root/tests/k6/results/technical-closure.json"
Write-Host "https://github.com/berkanguness/MicroServiceBenchmarkPlatform/compare/azra/weekend-ready-20261218-230418...${branch}?expand=1"
