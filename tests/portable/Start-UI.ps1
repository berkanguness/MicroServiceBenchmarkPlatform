param([string]$Approval)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'Resolve-K6.ps1')
$k6=Resolve-K6Executable
$env:Path=[IO.Path]::GetDirectoryName($k6)+';'+$env:Path
if(Get-NetTCPConnection -LocalPort 4173,5180 -State Listen -ErrorAction SilentlyContinue){throw 'UI ports are already in use; existing processes were preserved.'}
if(!(Test-Path frontend/dist/index.html)){throw 'Build frontend first: npm.cmd --prefix frontend run build'}
if($Approval){$Approval=(Resolve-Path -LiteralPath $Approval).Path}
$preview=Start-Process -FilePath $env:ComSpec -ArgumentList @('/d','/c','npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort') -WorkingDirectory (Join-Path $root 'frontend') -PassThru
try{
    $ready=$false
    for($i=0;$i -lt 30;$i++){
        try{$r=Invoke-WebRequest 'http://127.0.0.1:4173' -UseBasicParsing -TimeoutSec 2;if($r.StatusCode -eq 200){$ready=$true;break}}catch{}
        Start-Sleep -Seconds 1
    }
    if(!$ready){throw 'Frontend preview did not start.'}
    Write-Host 'Open http://127.0.0.1:5180 and select Performans Testi. No load starts automatically.' -ForegroundColor Green
    if($Approval){& node tests/k6/web-runner.mjs --approval $Approval}
    else{& node tests/k6/web-runner.mjs}
    if($LASTEXITCODE -ne 0){throw 'Local UI runner stopped with an error.'}
}finally{
    if(!$preview.HasExited){& taskkill.exe /PID $preview.Id /T /F | Out-Null}
}
