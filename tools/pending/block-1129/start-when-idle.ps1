# Starts tools\pending\block-1129\run-block.cmd once the machine is free: no game process, no full-screen
# application in front (the runner's own test, tools\TestWindowGuard.cs), and no keyboard or mouse use for
# -IdleMinutes. It gives up at -Until (local time, the next time the clock shows it) and then starts nothing.
# It launches nothing but that one file and changes nothing; every change of state and the start are written to
# logs\block-1129-wait.txt. The player's word for the block: "Yes, run it tonight" (November 29, 2026).
param([int]$IdleMinutes = 10, [string]$Until = '06:30', [int]$EverySeconds = 20)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
Set-Location $root
$log = Join-Path $root 'logs\block-1129-wait.txt'
function Say([string]$Text) { Add-Content -LiteralPath $log -Value ('[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $Text) -Encoding utf8 }
try {
    Add-Type -TypeDefinition (Get-Content -LiteralPath (Join-Path $root 'tools\TestWindowGuard.cs') -Raw)
    $deadline = [datetime]::Today.Add([timespan]::Parse($Until))
    if ($deadline -le (Get-Date)) { $deadline = $deadline.AddDays(1) }
    Say "waiting for a free machine: no game, no full-screen application in front, $IdleMinutes min without keyboard or mouse; giving up at $($deadline.ToString('yyyy-MM-dd HH:mm'))"
    $last = ''
    while ((Get-Date) -lt $deadline) {
        $game = @(Get-Process | Where-Object { $_.ProcessName -like 'Spectre*' }).Count
        $busy = [SpectreMerged.Desktop]::FullScreenForeground()
        $idle = [SpectreMerged.Desktop]::IdleSeconds()
        $state = if ($game) { 'a game process is running' } elseif ($busy) { "full screen in front: $busy" } elseif ($idle -lt $IdleMinutes * 60) { 'in use' } else { 'free' }
        if ($state -ne $last) { Say ('{0} (last keyboard or mouse use {1:0} s ago)' -f $state, $idle); $last = $state }
        if ($state -eq 'free') {
            Say 'starting the block'
            & cmd.exe /c (Join-Path $root 'tools\pending\block-1129\run-block.cmd')
            Say "the block returned (exit code $LASTEXITCODE)"
            exit 0
        }
        Start-Sleep -Seconds $EverySeconds
    }
    Say 'gave up: the machine was not free before the deadline; nothing was started'
    exit 2
} catch {
    Say "waiter stopped on an error: $_"
    exit 3
}
