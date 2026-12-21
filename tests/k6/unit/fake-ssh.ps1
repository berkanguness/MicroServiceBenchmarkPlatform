# Test double for ssh.exe. Behavior comes from <Dir>/behavior.json: { "calls": [ {delay,exit,out,err} ], "default": {...} }.
param([string]$Dir, [string]$Command)
$ErrorActionPreference = 'Stop'
$countPath = Join-Path $Dir 'count'
$index = if (Test-Path -LiteralPath $countPath) { [int](Get-Content -LiteralPath $countPath -Raw) } else { 0 }
Set-Content -LiteralPath $countPath -Value ($index + 1) -NoNewline
$behavior = Get-Content -LiteralPath (Join-Path $Dir 'behavior.json') -Raw | ConvertFrom-Json
$step = if ($index -lt @($behavior.calls).Count) { @($behavior.calls)[$index] } else { $behavior.default }
$decoded = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String(($Command -split ' ')[-1]))
$kind = if ($decoded.Contains('CANCEL-SCRIPT')) { 'cancel' } else { 'heartbeat' }
$entry = [ordered]@{ index = $index; pid = $PID; kind = $kind; at = [DateTime]::UtcNow.ToString('o'); timestampReplaced = !$decoded.Contains('{{TIMESTAMP}}') }
[IO.File]::AppendAllText((Join-Path $Dir 'calls.jsonl'), (($entry | ConvertTo-Json -Compress) + "`n"))
if ($step.delay) { Start-Sleep -Milliseconds ([int]$step.delay) }
if ($step.out) { [Console]::Out.Write([string]$step.out) }
if ($step.exit) { [Console]::Error.Write([string]$step.err); exit ([int]$step.exit) }
exit 0
