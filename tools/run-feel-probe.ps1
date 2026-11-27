# Diagnostic, run by hand while the range is loaded and nobody is touching the
# mouse or keyboard. Starts one scripted feel probe, waits for it, and saves the
# recording to logs/feel-<Name>.json. Uses the ordinary script mailbox.
param([Parameter(Mandatory=$true)][string]$Name, [Parameter(Mandatory=$true)][string]$Config, [int]$WaitMs = 8000)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$temp = Join-Path $root 'runtime/feel-probe-run.js'
function Invoke-Probe([string]$Text) {
    [IO.File]::WriteAllText($temp, $Text, [Text.UTF8Encoding]::new($false))
    $lines = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File $temp -TimeoutSeconds 20
    return ($lines | Where-Object { $_ -match '^\{' } | Select-Object -Last 1)
}
$start = Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-start.js') -Raw
$collect = Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-collect.js') -Raw
# The config is set in the same script as the start, in the context that owns the world.
$started = Invoke-Probe ("if(typeof GWorld!=='undefined')global.feelProbeConfig=$Config;`n" + $start)
Write-Output $started
if ($started -notmatch '"started":true') { exit 1 }
Start-Sleep -Milliseconds $WaitMs
$result = Invoke-Probe $collect
$out = Join-Path $root "logs/feel-$Name.json"
[IO.File]::WriteAllText($out, $result, [Text.UTF8Encoding]::new($false))
Write-Output "saved $out ($($result.Length) chars)"
