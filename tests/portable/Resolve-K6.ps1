function Resolve-K6Executable {
    param([string]$Requested='k6')
    if ($Requested -notin @('k6','k6.exe')) {
        $command=Get-Command $Requested -ErrorAction SilentlyContinue
        if (!$command) { throw 'Specified k6 executable was not found.' }
        if ($command.Path) { return $command.Path }
        return $command.Source
    }
    $base=Join-Path $env:USERPROFILE '.copilot/tools/k6'
    $portable=Get-ChildItem -LiteralPath $base -Filter k6.exe -File -Recurse -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1
    if ($portable) { return $portable.FullName }
    $command=Get-Command k6.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    throw 'k6.exe not found in PATH or .copilot/tools/k6. No workload was started.'
}
