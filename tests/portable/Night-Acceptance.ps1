param([switch]$SkipLive,[string]$ReuseUiFromSha,[string]$BackendSha)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'Resolve-K6.ps1')
$k6Executable=Resolve-K6Executable
$env:Path=[IO.Path]::GetDirectoryName($k6Executable)+';'+$env:Path
function Run-Checked {
    param([string]$Exe,[string[]]$Arguments)
    & $Exe @Arguments
    if($LASTEXITCODE -ne 0){throw "$Exe failed. Inspect output; no passing result was recorded."}
}
if(Get-Process k6 -ErrorAction SilentlyContinue){throw 'Active k6; finish it first.'}
if(Test-Path tests/k6/results/campaign.lock){throw 'Campaign lock exists; inspect it before proceeding.'}
if($ReuseUiFromSha){
    if($ReuseUiFromSha -notmatch '^[a-f0-9]{40}$'){throw 'Full prior checked source SHA required.'}
    & git cat-file -e ($ReuseUiFromSha+'^{commit}')
    if($LASTEXITCODE -ne 0){throw 'Prior checked source commit unavailable.'}
    $allowed=@('services/LabResultService/src/test/java/com/benchmark/lab_result_service/adapter/grpc/SerializationProbeTest.java','tests/portable/Night-Acceptance.ps1')
    $changed=@(& git diff --name-only $ReuseUiFromSha HEAD)
    if($LASTEXITCODE -ne 0 -or @($changed | Where-Object {$_ -notin $allowed}).Count -ne 0){throw 'Other sources changed; prior checks cannot be reused.'}
    & git diff HEAD --quiet
    if($LASTEXITCODE -ne 0){throw 'Uncommitted changes invalidate prior checks.'}
    Write-Host '107 regresyon ve 11 UI sonucu korunuyor. Serilestirmeden devam ediliyor.'
}else{
Run-Checked node @('--test','tests/k6/unit/backend-source.test.mjs','tests/k6/unit/live-metrics.test.mjs','tests/k6/unit/live-exporter.test.mjs')
Run-Checked npm.cmd @('--prefix','frontend','ci')
Run-Checked npm.cmd @('--prefix','frontend','run','build')
Run-Checked npm.cmd @('--prefix','tests/k6','test')
Run-Checked npm.cmd @('--prefix','tests/ui','ci')
Push-Location tests/ui
try {Run-Checked npx.cmd @('playwright','test')} finally {Pop-Location}

}
$sha=(& git rev-parse HEAD).Trim()
if($LASTEXITCODE -ne 0 -or $sha -notmatch '^[a-f0-9]{40}$'){throw 'Frozen source SHA unavailable.'}
Run-Checked docker @('build','-f','monitoring/qa-live/Dockerfile.serialization','--build-arg',"GIT_SHA=$sha",'-t','ym491-serialization:night','.')
$cid=(& docker create ym491-serialization:night).Trim()
if($LASTEXITCODE -ne 0){throw 'Serialization evidence container unavailable.'}
New-Item -ItemType Directory -Path tests/k6/results -Force | Out-Null
$serial=Join-Path $root ('tests/k6/results/serialization-'+$sha.Substring(0,8)+'.json')
try {Run-Checked docker @('cp',($cid+':/workspace/services/LabResultService/target/serialization-probe.json'),$serial)}
finally {& docker rm $cid | Out-Null}
$encoding=Get-Content -LiteralPath $serial -Raw -Encoding UTF8 | ConvertFrom-Json
if($encoding.gitSha -ne $sha -or @($encoding.rows).Count -ne 7){throw 'Serialization evidence incomplete or wrong source.'}
if($SkipLive){Write-Host 'CODE CHECKS PASSED; live Grafana acceptance explicitly skipped.';exit 0}
if($env:DOCKER_HOST -or $env:DOCKER_CONTEXT){throw 'Local Docker context required.'}
$endpoint=& docker context inspect --format '{{.Endpoints.docker.Host}}'
if($LASTEXITCODE -ne 0 -or $endpoint -notlike 'npipe://*'){throw 'Local Docker Desktop required.'}
$lab=@(& docker inspect lab-result-service | ConvertFrom-Json)[0]
$grafana=@(& docker inspect lab-grafana | ConvertFrom-Json)[0]
$project=$lab.Config.Labels.'com.docker.compose.project'
if(!$project -or $project -ne $grafana.Config.Labels.'com.docker.compose.project'){throw 'Service project mismatch.'}
$keys=@('LAB_DB_PASSWORD','GRAFANA_ADMIN_PASSWORD','GIT_SHA','PROFILE','WORKLOAD','VUS','WARMUP_SECONDS','DURATION_SECONDS','THINK_TIME_SECONDS','REQUEST_TIMEOUT','READY_FOR_MEASUREMENT','PREFLIGHT_ONLY','S5_MIX','S9_OPERATION','CONNECTION_MODE','ARRIVAL_RATE','PREALLOCATED_VUS','MAX_VUS','SPIKE_STAGES')
$old=@{}
foreach($k in $keys){$old[$k]=[Environment]::GetEnvironmentVariable($k,'Process')}
$temp=Join-Path $env:TEMP ('ym491-night-'+[guid]::NewGuid().ToString('N')+'.env')
[IO.File]::WriteAllText($temp,'')
try{
    foreach($k in $keys){Remove-Item ('Env:'+ $k) -ErrorAction SilentlyContinue}
    $env:LAB_DB_PASSWORD=($lab.Config.Env | Where-Object {$_ -like 'DB_PASSWORD=*'} | Select-Object -First 1).Substring(12)
    $grafanaSecret=$grafana.Config.Env | Where-Object {$_ -like 'GF_SECURITY_ADMIN_PASSWORD=*'} | Select-Object -First 1
    if(!$grafanaSecret){throw 'Grafana credential unavailable; no password reset was attempted.'}
    $env:GRAFANA_ADMIN_PASSWORD=$grafanaSecret.Substring('GF_SECURITY_ADMIN_PASSWORD='.Length)
    $env:GIT_SHA=$sha
    $compose=@('compose','-p',$project,'--env-file',$temp,'-f',(Join-Path $root 'docker-compose.yml'),'-f',(Join-Path $root 'docker-compose.qa-live.yml'),'--profile','qa-live')
    # Recreate only monitoring components; PostgreSQL/backend/BFF are untouched.
    Run-Checked docker ($compose+@('up','-d','--no-deps','qa-live-exporter','prometheus','grafana'))
    $requiredJobs=@('lab-result-service','cadvisor','prometheus','qa-live-k6')
    $up=$false
    $targetSnapshot=@()
    $lastApiError=''
    $deadline=(Get-Date).AddSeconds(120)
    while((Get-Date) -lt $deadline){
        try{
            $targets=Invoke-RestMethod 'http://127.0.0.1:9090/api/v1/targets' -TimeoutSec 5
            $targetSnapshot=@($targets.data.activeTargets)
            $pending=@($requiredJobs | Where-Object {
                $job=$_
                $found=@($targetSnapshot | Where-Object {$_.labels.job -eq $job})
                $found.Count -ne 1 -or $found[0].health -ne 'up'
            })
            if($targets.status -eq 'success' -and $pending.Count -eq 0){
                $up=$true
                break
            }
            $lastApiError=''
        }catch{$lastApiError=$_.Exception.Message}
        Start-Sleep -Seconds 2
    }
    if(!$up){
        $targetSnapshot | Select-Object @{N='Job';E={$_.labels.job}},health,scrapeUrl,lastScrape,lastError | Format-Table -Wrap
        if($lastApiError){Write-Host $lastApiError}
        throw 'Required Prometheus targets not ready; no pilot started.'
    }
    Write-Host 'PROMETHEUS: 4/4 scrape targets UP' -ForegroundColor Green
    $auth='Basic '+[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('admin:'+$env:GRAFANA_ADMIN_PASSWORD))
    $dashboard=Invoke-RestMethod 'http://127.0.0.1:3000/api/dashboards/uid/ym491-k6-live' -Headers @{Authorization=$auth} -TimeoutSec 10
    if(@($dashboard.dashboard.panels | Where-Object {$_.title -like 'k6 p*'}).Count -ne 2){throw 'Grafana p95/p99 dashboard did not load.'}
    $verifyArgs=@('tests/k6/verify-deployment.mjs','--bff')
    if($BackendSha){$verifyArgs+=@('--backend-sha',$BackendSha)}
    Run-Checked node $verifyArgs
    $env:PROFILE='shakedown';$env:WORKLOAD='S1';$env:VUS='1';$env:WARMUP_SECONDS='6';$env:DURATION_SECONDS='30';$env:THINK_TIME_SECONDS='0.25';$env:REQUEST_TIMEOUT='5s'
    $runId=[guid]::NewGuid().ToString('N')
    Run-Checked pwsh @('-NoProfile','-File','tests/k6/run.ps1','-Mode','load','-Protocol','rest','-TrialId',$runId,'-K6',$k6Executable)
    $folder=Join-Path $root ('tests/k6/results/'+$runId+'-load-rest')
    $run=Get-Content (Join-Path $folder 'run.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    $summary=Get-Content (Join-Path $folder 'summary.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if($run.exitCode -ne 0 -or $run.safetyStop -or $run.recoveryAlert -or $summary.successfulOperations -le 0 -or $summary.successfulOperations -ne $summary.totalOperations){throw 'Pilot invalid; its evidence is retained.'}
    foreach($quantile in @('0.95','0.99')){
        $found=$false
        $query='ym491_k6_live_quantile_ms{run_id="'+$runId+'",quantile="'+$quantile+'"}'
        for($i=0;$i -lt 30;$i++){
            $r=Invoke-RestMethod ('http://127.0.0.1:9090/api/v1/query?query='+[uri]::EscapeDataString($query)) -TimeoutSec 5
            if(@($r.data.result).Count -eq 1){$found=$true;break}
            Start-Sleep -Seconds 2
        }
        if(!$found){throw "Real k6 quantile $quantile not found in Prometheus."}
    }
    Run-Checked node @('tests/ui/verify-k6-charts.mjs',$runId)
    $record=[ordered]@{checkedAt=(Get-Date).ToString('o');qaSha=$sha;official=$false;serializationFile=[IO.Path]::GetFileName($serial);k6ChartReplayVerified=$true;grafanaDashboardUid='ym491-k6-live';prometheusExporterUp=$true;liveQuantilesVerified=$true;pilotRunId=$runId;successfulOperations=$summary.successfulOperations;totalOperations=$summary.totalOperations;reusedUiSourceSha=$ReuseUiFromSha;scope='Code readiness and 1-VU integration pilot; no official/high-load campaign'}
    $record | ConvertTo-Json -Depth 5 | Set-Content tests/k6/results/night-acceptance.json -Encoding UTF8
    Write-Host 'NIGHT ACCEPTANCE PASSED - evidence: tests/k6/results/night-acceptance.json' -ForegroundColor Green
}finally{
    foreach($k in $keys){[Environment]::SetEnvironmentVariable($k,$old[$k],'Process')}
    if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -Force}
}
