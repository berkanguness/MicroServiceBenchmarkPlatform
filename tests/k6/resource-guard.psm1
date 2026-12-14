$script:ResourceGuardLimits = [ordered]@{
  availableMiB = 600
  availableSamples = 3
  pagesPerSec = 1000
  pagingSamples = 3
  hostCpuPercent = 95
  hostCpuSamples = 4
  k6CpuPercentHost = 70
  k6CpuSamples = 3
  sampleIntervalSeconds = 5
}

function Test-ResourceStreak {
  param(
    [object[]]$Samples,
    [string]$Property,
    [double]$Threshold,
    [ValidateSet('atMost','atLeast')][string]$Comparison,
    [int]$Count
  )

  if ($Samples.Count -lt $Count) { return $false }
  for ($index = $Samples.Count - $Count; $index -lt $Samples.Count; $index++) {
    $value = $Samples[$index].$Property
    if ($null -eq $value) { return $false }
    if ($Comparison -eq 'atMost' -and [double]$value -gt $Threshold) { return $false }
    if ($Comparison -eq 'atLeast' -and [double]$value -lt $Threshold) { return $false }
  }
  return $true
}

function Get-ResourceSafetyDecision {
  param([Parameter(Mandatory)][object[]]$Samples)

  if (!$Samples.Count) { return $null }
  foreach ($sample in $Samples) {
    if ($sample.monitorError) {
      return [pscustomobject]@{ stop = $true; code = 'monitor-unavailable'; reason = [string]$sample.monitorError }
    }
    if ($sample.containerFailure) {
      return [pscustomobject]@{ stop = $true; code = 'container-failure'; reason = [string]$sample.containerFailure }
    }
    if ($sample.readinessFailure) {
      return [pscustomobject]@{ stop = $true; code = 'backend-not-ready'; reason = [string]$sample.readinessFailure }
    }
  }

  if (Test-ResourceStreak $Samples 'availableMiB' $script:ResourceGuardLimits.availableMiB 'atMost' $script:ResourceGuardLimits.availableSamples) {
    return [pscustomobject]@{ stop = $true; code = 'host-memory-low'; reason = "Available host RAM stayed at or below $($script:ResourceGuardLimits.availableMiB) MiB for $($script:ResourceGuardLimits.availableSamples) samples." }
  }
  if (Test-ResourceStreak $Samples 'pagesPerSec' $script:ResourceGuardLimits.pagesPerSec 'atLeast' $script:ResourceGuardLimits.pagingSamples) {
    return [pscustomobject]@{ stop = $true; code = 'sustained-paging'; reason = "Pages/sec stayed at or above $($script:ResourceGuardLimits.pagesPerSec) for $($script:ResourceGuardLimits.pagingSamples) samples; one-off spikes do not stop a run." }
  }
  if (Test-ResourceStreak $Samples 'hostCpuPercent' $script:ResourceGuardLimits.hostCpuPercent 'atLeast' $script:ResourceGuardLimits.hostCpuSamples) {
    return [pscustomobject]@{ stop = $true; code = 'host-cpu-saturated'; reason = "Host CPU stayed at or above $($script:ResourceGuardLimits.hostCpuPercent)% for $($script:ResourceGuardLimits.hostCpuSamples) samples." }
  }
  if (Test-ResourceStreak $Samples 'k6CpuPercentHost' $script:ResourceGuardLimits.k6CpuPercentHost 'atLeast' $script:ResourceGuardLimits.k6CpuSamples) {
    return [pscustomobject]@{ stop = $true; code = 'load-generator-saturated'; reason = "k6 used at least $($script:ResourceGuardLimits.k6CpuPercentHost)% of total host CPU for $($script:ResourceGuardLimits.k6CpuSamples) samples." }
  }
  return $null
}

function Get-ResourceGuardLimits {
  return [pscustomobject]$script:ResourceGuardLimits
}

function Test-ResourceStabilityWindow {
  param([Parameter(Mandatory)][object[]]$Samples)

  $requiredSamples = 3
  if ($Samples.Count -lt $requiredSamples) { return $false }
  $window = @($Samples | Select-Object -Last $requiredSamples)
  foreach ($sample in $window) {
    if ($sample.monitorError -or $sample.containerFailure -or $sample.readinessFailure) { return $false }
    if ($null -eq $sample.availableMiB -or [double]$sample.availableMiB -le $script:ResourceGuardLimits.availableMiB) { return $false }
    if ($null -eq $sample.pagesPerSec -or [double]$sample.pagesPerSec -ge $script:ResourceGuardLimits.pagesPerSec) { return $false }
    if ($null -eq $sample.hostCpuPercent -or [double]$sample.hostCpuPercent -ge $script:ResourceGuardLimits.hostCpuPercent) { return $false }
  }
  return $true
}

function Stop-GuardedK6 {
  param([System.Diagnostics.Process]$Child, $Decision)
  if (!$Decision.stop -or $Child.HasExited) { return }
  if ($Child.ProcessName -ne 'k6') { throw 'Unexpected child executable' }
  $Child.Kill()
  if (!$Child.WaitForExit(5000)) { throw 'k6 did not exit' }
}

Export-ModuleMember -Function Stop-GuardedK6, Get-ResourceSafetyDecision, Get-ResourceGuardLimits, Test-ResourceStabilityWindow
