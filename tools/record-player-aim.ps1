# Records the mouse button beside the aim state in the game the PLAYER is playing, for -Seconds seconds, and
# only with their word for that recording. It sends mod/probe/aim-watch.js (reads on a timer; presses, moves and
# changes nothing), waits, fetches the rows with mod/probe/aim-watch-collect.js and saves
# logs\aim-watch-<Name>.json. -DelaySeconds waits first, so the player can get from the chat back to the game.
# It refuses unless exactly one game is running and it is in the range.
param([int]$Seconds = 40, [int]$DelaySeconds = 8, [string]$Name = '1')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$logs = Join-Path $root 'logs'
$utf8 = [Text.UTF8Encoding]::new($false)
function Test-Ready {
    $games = @(Get-Process | Where-Object { $_.Name -match 'SpectreClient' })
    if ($games.Count -ne 1) { return "$($games.Count) game processes are running (exactly one is needed)" }
    if (@(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'run-hands-off' }).Count) { return 'an unattended test is running' }
    $life = $null
    try { $life = Get-Content -LiteralPath (Join-Path $runtime 'range-lifecycle.json') -Raw | ConvertFrom-Json } catch { }
    if (!$life -or "$($life.state)" -ne 'range') { return "the game is not in the range (state: $(if ($life) { $life.state } else { 'unknown' }))" }
    return ''
}
function Send-Script([string]$Text) {
    $temp = Join-Path $runtime 'feel-probe-run.js'
    [IO.File]::WriteAllText($temp, $Text, $utf8)
    $lines = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File $temp -TimeoutSeconds 20
    return ($lines | Where-Object { $_ -match '^[\{\[]' } | Select-Object -Last 1)
}
$why = Test-Ready
if ($why) { "NOT STARTED: $why"; exit 1 }
if ($DelaySeconds -gt 0) { Start-Sleep -Seconds $DelaySeconds }
$why = Test-Ready
if ($why) { "NOT STARTED: $why"; exit 1 }
$Seconds = [Math]::Min([Math]::Max($Seconds, 1), 90)
$probe = Get-Content -LiteralPath (Join-Path $root 'mod\probe\aim-watch.js') -Raw
$reply = Send-Script ("global.aimWatchConfig={seconds:$Seconds};`n" + $probe)
"recording started at $((Get-Date).ToString('HH:mm:ss')) for $Seconds s: $reply"
if ("$reply" -notmatch '"started":true') { 'the recorder did not start; nothing was recorded'; exit 2 }
Start-Sleep -Seconds ($Seconds + 1)
$collect = Get-Content -LiteralPath (Join-Path $root 'mod\probe\aim-watch-collect.js') -Raw
$from = 0; $first = $null; $rows = New-Object System.Collections.ArrayList
for ($page = 0; $page -lt 40; $page++) {
    $text = Send-Script ("global.aimWatchFrom=$from;`n" + $collect)
    if (!$text) { "page $page did not arrive"; break }
    $data = $text | ConvertFrom-Json
    if ($data.collected -ne $true) { "collect refused: $text"; break }
    if ($null -eq $first) { $first = $data }
    foreach ($row in $data.rows) { [void]$rows.Add($row) }
    if ([int]$data.next -ge [int]$data.total -or [int]$data.next -le $from) { break }
    $from = [int]$data.next
}
if ($null -eq $first) { 'nothing collected'; exit 3 }
$out = [ordered]@{ columns = $first.columns; weapons = $first.weapons; bodies = $first.bodies; errors = $first.errors; samples = $first.samples
    dropped = $first.dropped; why = $first.why; ms = $first.ms; seconds = $first.seconds; total = $first.total; rows = $rows }
$file = Join-Path $logs "aim-watch-$Name.json"
[IO.File]::WriteAllText($file, ($out | ConvertTo-Json -Depth 6 -Compress), $utf8)
"saved logs\aim-watch-$Name.json: $($rows.Count) of $($first.total) rows, $($first.samples) samples, ended by: $($first.why)"
