# Called from both hosts using their own clock and the same k6 phase durations.
function Get-S8ResourcePhase([double]$elapsedSeconds) {
  $warmup = [double]$env:WARMUP_SECONDS
  $baseline = [double]$env:S8_BASELINE_SECONDS
  $rampUp = [double]$env:S8_RAMP_UP_SECONDS
  $saturation = [double]$env:S8_SATURATION_SECONDS
  $rampDown = [double]$env:S8_RAMP_DOWN_SECONDS
  $recovery = [double]$env:S8_RECOVERY_SECONDS
  if ($elapsedSeconds -lt 0 -or ($warmup,$baseline,$rampUp,$saturation,$rampDown,$recovery | Where-Object { $_ -le 0 })) {
    throw 'Invalid S8 clock or phase duration.'
  }
  $baselineEnd = $warmup + $baseline
  $saturationStart = $baselineEnd + $rampUp
  $saturationEnd = $saturationStart + $saturation
  $recoveryStart = $saturationEnd + $rampDown
  if ($elapsedSeconds -lt $warmup) { return [pscustomobject]@{ phase='load'; recoveryWindow=$null } }
  if ($elapsedSeconds -lt $baselineEnd) { return [pscustomobject]@{ phase='s8_baseline'; recoveryWindow=$null } }
  if ($elapsedSeconds -lt $saturationStart) { return [pscustomobject]@{ phase='s8_ramp-up'; recoveryWindow=$null } }
  if ($elapsedSeconds -lt $saturationEnd) { return [pscustomobject]@{ phase='s8_saturation'; recoveryWindow=$null } }
  if ($elapsedSeconds -lt $recoveryStart) { return [pscustomobject]@{ phase='s8_ramp-down'; recoveryWindow=$null } }
  $recoveryElapsed = $elapsedSeconds - $recoveryStart
  if ($recoveryElapsed -ge $recovery) { return [pscustomobject]@{ phase='s8_complete'; recoveryWindow=$null } }
  return [pscustomobject]@{
    phase = 's8_recovery'
    recoveryWindow = "w$([math]::Floor($recoveryElapsed / 30) + 1)"
  }
}
