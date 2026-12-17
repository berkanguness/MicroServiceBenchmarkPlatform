param([string]$K6='k6',[ValidateSet('S3','S5','S9','reuse','fresh')][string[]]$Cases=@('S9','S3','S5','reuse','fresh'),[string[]]$Protocols=@('rest','graphql','grpc'))
$ErrorActionPreference='Stop'
$initial=Invoke-RestMethod http://127.0.0.1:8081/actuator/info
if ($initial.build.git.sha -notmatch '^[a-f0-9]{40}$' -or $initial.lab.dataset.checksumSha256 -notmatch '^[a-f0-9]{64}$'){throw 'Missing identity'}
foreach ($case in $Cases) {
  foreach ($protocol in $Protocols) {
    foreach ($key in 'ARRIVAL_RATE','S9_OPERATION','PREALLOCATED_VUS','MAX_VUS','CONNECTION_MODE','S5_MIX','READY_FOR_MEASUREMENT'){Remove-Item "Env:$key" -ErrorAction SilentlyContinue}
    $env:PROFILE='shakedown'
    $env:WORKLOAD=$case
    $env:WARMUP_SECONDS='2'
    $env:DURATION_SECONDS='10'
    $env:VUS=if ($case -eq 'S5'){'2'}else{'1'}
    $env:THINK_TIME_SECONDS='0.15'
    $env:REQUEST_TIMEOUT='5s'
    if ($case -eq 'S9'){
      $env:PROFILE='arrival-rate'
      $env:S9_OPERATION='S1'
      $env:ARRIVAL_RATE='3'
      $env:PREALLOCATED_VUS='1'
      $env:MAX_VUS='2'
      $env:THINK_TIME_SECONDS='0'
    } elseif ($case -in 'reuse','fresh'){
      $env:PROFILE='connection'
      $env:WORKLOAD='S10'
      $env:CONNECTION_MODE=$case
      $env:THINK_TIME_SECONDS='0'
    }
    Write-Host "Pilot $case $protocol"
    & "$PSScriptRoot/run.ps1" -K6 $K6 -Mode load -Protocol $protocol -Pilot:($case -in 'S9','reuse','fresh')
    $after=Invoke-RestMethod http://127.0.0.1:8081/actuator/info
    if ($initial.build.git.sha -ne $after.build.git.sha -or $initial.lab.dataset.checksumSha256 -ne $after.lab.dataset.checksumSha256){throw 'Service identity changed'}
  }
}
