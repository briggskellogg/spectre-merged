# Paints the puck in the game the PLAYER is playing (the three-body Practice range): sends the paint step
# mod/candidate/three-body-puck-paint.js with one word, the way the unattended test's 'script:' stage sends it
# (tools/run-hands-off-session.ps1, Invoke-ScriptStage: the word, a tag and the logs folder as globals, the folder
# spelled in character codes because the engine rewrites reflected names in script text; then the file as it is,
# through tools/run-local-script.ps1). The step ran that way in the test session threebody9 (December 11).
# It changes no start file, no setup list and nothing the game loads, and writes no saved setting. The step ends by
# itself when the range is left; a new range entry needs the word again (-Wait sends it at every entry).
# Words: on (default; the top half of the puck and its light take the colour of the body it will move), off (the
# game's own puck back), state (what the step reports). It refuses unless exactly one game is running, in the range,
# and no unattended test is running, as tools/record-player-aim.ps1 does.
# -Wait: stays open, waits for the game and the range, sends the word at every range entry, ends when the game closes.
# -PrintOnly: builds the text and prints its parts' sizes and the step text's SHA-256; sends nothing.
param([ValidateSet('on', 'off', 'state')][string]$Word = 'on', [switch]$Wait, [int]$WaitMinutes = 15, [switch]$PrintOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$logs = Join-Path $root 'logs'
$utf8 = [Text.UTF8Encoding]::new($false)
$stepFile = Join-Path $root 'mod\candidate\three-body-puck-paint.js'
if (!(Test-Path -LiteralPath $stepFile -PathType Leaf)) { Write-Host 'NOT SENT: the paint step is missing (mod\candidate\three-body-puck-paint.js).'; exit 1 }
$codes = ($logs.Replace('\', '/').ToCharArray() | ForEach-Object { [int]$_ }) -join ','
$prefix = "if(typeof GWorld!=='undefined'){global.scriptStageWord='$Word';global.scriptStageTag='demo';global.scriptStageLogs=String.fromCharCode($codes);}`n"
$text = $prefix + (Get-Content -LiteralPath $stepFile -Raw)
if ($PrintOnly) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $hash = -join ($sha.ComputeHash($utf8.GetBytes($text.Substring($prefix.Length))) | ForEach-Object { $_.ToString('x2') })
    $sha.Dispose()
    Write-Host "word: $Word"
    Write-Host "prefix: $($prefix.Length) characters; the logs folder as $(@($codes -split ',').Count) character codes"
    Write-Host "prefix without the codes: $(($prefix -replace [regex]::Escape($codes), '<codes>').TrimEnd())"
    Write-Host "step text: $($text.Length - $prefix.Length) characters, SHA-256 $hash"
    Write-Host 'nothing sent (print only)'
    exit 0
}
function Get-Games { return @(Get-Process | Where-Object { $_.Name -match 'SpectreClient' }) }
function Get-RangeState {
    try { return "$((Get-Content -LiteralPath (Join-Path $runtime 'range-lifecycle.json') -Raw | ConvertFrom-Json).state)" } catch { return '' }
}
function Test-UnattendedTest {
    return [bool]@(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'run-hands-off' }).Count
}
function Test-Ready {
    $games = Get-Games
    if ($games.Count -ne 1) { return "$($games.Count) game processes are running (exactly one is needed)" }
    if (Test-UnattendedTest) { return 'an unattended test is running' }
    $state = Get-RangeState
    if ($state -ne 'range') { return "the game is not in the range (state: $(if ($state) { $state } else { 'unknown' }))" }
    return ''
}
# Sends the word once. True only when the game answered what the word asks for (on: installed).
function Send-Word {
    if ($Word -eq 'on') {
        foreach ($body in 'alpha', 'beta', 'omega') {
            if (!(Test-Path -LiteralPath (Join-Path $runtime "puck-textures\ready\$body\T_DualityPuck_BCL.png") -PathType Leaf)) {
                Write-Host "NOT SENT: the picture for $body is missing (runtime\puck-textures\ready\$body)."
                return $false
            }
        }
    }
    $reply = $null
    try {
        [IO.File]::WriteAllText((Join-Path $runtime 'feel-probe-run.js'), $text, $utf8)
        $reply = (& (Join-Path $PSScriptRoot 'run-local-script.ps1') -File (Join-Path $runtime 'feel-probe-run.js') -TimeoutSeconds 30) | Where-Object { $_ -match '^[\{\[]' } | Select-Object -Last 1
    } catch { Write-Host "NOT SENT: $($_.Exception.Message)"; return $false }
    if (!$reply) { Write-Host 'NO REPLY from the game; nothing is known to have changed.'; return $false }
    try { [IO.File]::WriteAllText((Join-Path $logs ('paint-pucks-{0}-{1}.json' -f (Get-Date).ToString('yyyyMMdd-HHmmss'), $Word)), $reply, $utf8) } catch { }
    $short = if ("$reply".Length -gt 500) { "$reply".Substring(0, 500) + ' ...' } else { "$reply" }
    if ($Word -eq 'on') {
        if ("$reply" -match '"installed":true') {
            Write-Host "$((Get-Date).ToString('HH:mm:ss')) PAINTED: the top half of the puck and its light now take the colour of the body it will move."
            return $true
        }
        $why = if ("$reply" -match '"error":"([^"]*)"') { $Matches[1] } else { $short }
        Write-Host "$((Get-Date).ToString('HH:mm:ss')) NOT PAINTED: $why"
        return $false
    }
    Write-Host "$((Get-Date).ToString('HH:mm:ss')) the step answered ($Word): $short"
    return $true
}
if (!$Wait) {
    $why = Test-Ready
    if ($why) { Write-Host "NOT SENT: $why."; exit 1 }
    if (Send-Word) { exit 0 } else { exit 2 }
}
Write-Host "Waiting for the three-body Practice range (up to $WaitMinutes minutes for the game to appear). Leave this window open."
$deadline = (Get-Date).AddMinutes($WaitMinutes)
$seenGame = $false; $wasRange = $false; $tries = 0
while ($true) {
    $games = Get-Games
    if (!$games.Count) {
        if ($seenGame) { Write-Host 'The game has closed. Done.'; exit 0 }
        if ((Get-Date) -gt $deadline) { Write-Host 'No game appeared. Nothing was sent.'; exit 1 }
        Start-Sleep -Seconds 2
        continue
    }
    $seenGame = $true
    # Whether an unattended test is running is asked before every send (Test-Ready), not at every look.
    $isRange = ($games.Count -eq 1) -and ((Get-RangeState) -eq 'range')
    if (!$isRange) { $tries = 0 }
    if ($isRange -and !$wasRange -and $tries -lt 5) {
        # A moment for the range to settle, then the word; a try that did not take is made again (five at most
        # per range entry).
        Start-Sleep -Seconds 3
        $tries++
        if ((Test-Ready) -ne '' -or !(Send-Word)) { $isRange = $false }
    }
    $wasRange = $isRange
    Start-Sleep -Seconds 1
}
