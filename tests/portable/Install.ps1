param([switch]$CheckOnly)
$ErrorActionPreference='Stop'
$branch='azra/qa-final-acceptance'
$origin='https://github.com/berkanguness/MicroServiceBenchmarkPlatform.git'
$base=Join-Path $env:LOCALAPPDATA 'YM491'
$repo=Join-Path $base 'qa'
$source=Join-Path $base 'compose'
$desktop=Join-Path ([Environment]::GetFolderPath('Desktop')) 'YM491 Otomasyon'
$missing=@()
foreach($exe in 'git','node','npm.cmd','pwsh','docker','tar.exe','curl.exe','wsl.exe'){
 if(!(Get-Command $exe -ErrorAction SilentlyContinue)){$missing+=$exe}
}
if(!(Get-Command k6 -ErrorAction SilentlyContinue) -and !(Test-Path "$HOME/.copilot/tools/k6/*/k6.exe")){$missing+='k6'}
if($missing){throw "Gerekli araçlar eksik: $missing"}
if([int](& node -p "process.versions.node.split('.')[0]") -lt 22){throw 'Node 22+ gerekli'}
docker compose version
if($LASTEXITCODE){throw 'Docker Compose bulunamadı'}
if($CheckOnly){Write-Host 'Ön kontrol geçti. Kurulum yapılmadı.';return}
if(Test-Path "$desktop/config/local.json"){throw 'Mevcut masaüstü ayarları korundu. BASLAT.cmd kullanın.'}
if((Read-Host 'GitHub QA kodunu, npm paketlerini ve yerel ayarları kurmak için KUR') -cne 'KUR'){exit 1}
if(!(Test-Path $repo)){
 git clone --branch $branch -- $origin $repo
 if($LASTEXITCODE){throw 'GitHub erişimi gerekli'}
}
if((git -C $repo remote get-url origin) -ne $origin -or (git -C $repo branch --show-current) -ne $branch -or (git -C $repo status --porcelain)){throw 'QA dizini farklı. Dosyalar korundu.'}
git -C $repo fetch origin main $branch
if($LASTEXITCODE -or (git -C $repo rev-parse HEAD) -ne (git -C $repo rev-parse "origin/$branch")){throw 'QA sürümünü inceleyin'}
$sha=git -C $repo rev-parse origin/main
if($sha -notmatch '^[a-f0-9]{40}$'){throw 'main doğrulanamadı'}
foreach($app in 'frontend','tests/ui'){
 if(!(Test-Path "$repo/$app/node_modules/.package-lock.json")){
  npm.cmd --prefix "$repo/$app" ci --no-fund --no-audit
  if($LASTEXITCODE){throw "npm ci başarısız: $app"}
 }
}
& pwsh -NoProfile -File "$repo/tests/desktop/KURULUM.ps1" -Apply
exit $LASTEXITCODE
