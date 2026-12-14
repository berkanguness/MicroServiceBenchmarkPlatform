param([string]$K6='k6')
$ErrorActionPreference='Stop'
Import-Module "$PSScriptRoot/../resource-guard.psm1" -Force
$dir=New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid()))
$path=Join-Path $dir.FullName 'idle.js'
Set-Content $path "import { sleep } from 'k6'; export default function(){sleep(1)}"
$child=Start-Process $K6 -ArgumentList "run --quiet --duration 45s --vus 1 `"$path`"" -PassThru -WindowStyle Hidden -RedirectStandardOutput "$dir/out" -RedirectStandardError "$dir/err"
try {
  Start-Sleep -Seconds 3
  $sample=@{availableMiB=500;hostCpuPercent=10;pagesPerSec=0}
  if (Get-ResourceSafetyDecision @($sample)) { throw 'Spike tripped guard' }
  if ($child.HasExited) { throw 'Idle process ended early' }
  $decision=Get-ResourceSafetyDecision @($sample,$sample,$sample)
  if ($decision.code -ne 'host-memory-low'){throw 'Streak missed'}
  Stop-GuardedK6 $child $decision
  if (!$child.HasExited -or $child.ExitCode -eq 0){throw 'Termination not observed'}
  Write-Output "PASS isolated idle k6 PID $($child.Id), exit $($child.ExitCode)"
} finally {
  if (!$child.HasExited){$child.Kill()}
}
