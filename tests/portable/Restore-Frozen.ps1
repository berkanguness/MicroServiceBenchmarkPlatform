$ErrorActionPreference='Stop'
$m=Get-Content (Join-Path $PSScriptRoot 'frozen-source.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$repo=Join-Path $env:LOCALAPPDATA ('YM491/Frozen-'+$m.qaSha.Substring(0,8))
if(Test-Path -LiteralPath $repo){throw 'Existing frozen installation preserved.'}
New-Item -ItemType Directory -Path (Split-Path $repo -Parent) -Force | Out-Null
& git clone --branch $m.branch -- (Join-Path $PSScriptRoot 'YM491.bundle') $repo
if($LASTEXITCODE -ne 0){throw 'Frozen bundle could not be restored.'}
& git -C $repo remote set-url origin $m.origin
if($LASTEXITCODE -ne 0 -or (& git -C $repo rev-parse HEAD).Trim() -ne $m.qaSha){throw 'Restored source SHA mismatch.'}
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tests/portable/Install.ps1') -Apply
if($LASTEXITCODE -ne 0){throw 'Clean installation stopped. Existing data was not deleted.'}
