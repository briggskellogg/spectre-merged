# Unattended diagnostic session. Nobody is meant to see, hear or touch this game
# instance:
#   - its window is parked off screen and behind everything by a guard that also
#     hands the foreground back at once if the game takes it (TestWindowGuard.cs);
#   - its sound is turned down through the game's own master volume, at run time
#     only (nothing is saved); the first seconds before scripts can run are audible;
#   - the player's saved game settings are copied first and put back if changed;
#   - it refuses to start over a full-screen application, or beside another client;
#   - a separate watchdog closes the test client if this runner dies.
# It starts the normal launcher, presses the welcome screen's play button through
# the game's own handler, starts Practice through the lobby as the menu's START
# does, runs the requested stages, saves recordings under logs/feel-<Tag>-*.json,
# copies the flight recorder at every stage boundary, and reports how the
# process ended. Progress is written to logs/hands-off-<Tag>.txt as it happens.
#
# Stages: idle, pace, stack, scene, symbols, census, aim, recoil, reload, recoilmax, move, dummy, hitfacts, gate, hits, hitsetup, dumps, leave, reenter.
# 'gate' then 'hits' go to the dummy through the puck gate and record what the shooter is told when shots land,
# without and with mod/restore-local-damage-feedback.js. 'dumps', and the cue log inside 'hits', need build v59 or later.
# 'hitsetup' (after 'gate') checks the same thing as the range setup of builds from v59 leaves it: it installs
# nothing, fires six body shots at a fresh dummy and prints PASS or FAIL. It may be used once per range entry.
# 'leave' may be used again after 'reenter'. -HoldHandoff makes the first leave with the bridge's state file
# held open, so that the bridge's replace of it is refused and the launcher has to continue from the pending copy.
# 'stack' needs build v55 or later (stack sampler).
# 'baseline' then 'client' (v56 or later) record the same aim and movement inputs under the
# frame pacing the range starts with and with the fixed-tick frame limiter switched off.
# 'pace' needs build v54 or later (frame trace and timer period commands).
param([string]$Tag = 'auto',
      [string[]]$Stages = @('idle','frames','aim','recoil','reload','move','dummy','leave','reenter'),
      [int]$IdleSeconds = 20, [int]$BuildVersion = 0, [switch]$KeepOpen, [switch]$Visible, [switch]$DirectRange,
      [switch]$Audible, [switch]$Force, [switch]$HoldHandoff)
$ErrorActionPreference = 'Stop'
# Started with -File, a comma-separated list arrives as one string, not an array.
$Stages = @($Stages | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$logs = Join-Path $root 'logs'
$log = Join-Path $logs "launcher-$Tag.txt"
$transcript = Join-Path $logs "hands-off-$Tag.txt"
$gameExe = [IO.Path]::GetFullPath((Join-Path $runtime 'client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'))
$utf8 = [Text.UTF8Encoding]::new($false)
Remove-Item -LiteralPath $transcript, $log, "$log.err" -ErrorAction SilentlyContinue
Get-ChildItem -LiteralPath $logs -Filter "blackbox-$Tag-*.bin" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
Get-ChildItem -LiteralPath $logs -Filter "feel-$Tag-*.json" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
# Progress never goes down the pipeline: several functions below return a value
# that is tested, and pipeline text would become part of that value.
function Say([string]$Text) {
    $line = '[{0:HH:mm:ss.fff}] {1}' -f [datetime]::Now, $Text
    [IO.File]::AppendAllText($transcript, $line + [Environment]::NewLine, $utf8)
    Write-Host $line
}
Add-Type -TypeDefinition (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'TestWindowGuard.cs') -Raw)
if (Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue) { throw 'A Spectre client is already running; close it first.' }
if (!$Visible -and !$Force) {
    $busy = [SpectreMerged.Desktop]::FullScreenForeground()
    if ($busy) { throw "A full-screen application ($busy) is in front; an unattended session is not started over it. Use -Force to override." }
}
# The player's saved settings (display, audio, input). A windowed test run must not change them.
$saved = @{}
foreach ($folder in 'Spectre\Saved\Config\WindowsClient', 'Spectre\Saved\SaveGames') {
    $path = Join-Path $env:LOCALAPPDATA $folder
    if (Test-Path -LiteralPath $path) {
        foreach ($file in Get-ChildItem -LiteralPath $path -File) { if ($file.Length -lt 4MB) { $saved[$file.FullName] = [IO.File]::ReadAllBytes($file.FullName) } }
    }
}
Say "session $Tag starting: build $(if ($BuildVersion) { "v$BuildVersion" } else { 'latest' }), stages $($Stages -join ', '); $($saved.Count) saved settings files copied"
Say ('in front: {0}; last keyboard or mouse use {1:0} s ago' -f [SpectreMerged.Desktop]::ForegroundProcess(), [SpectreMerged.Desktop]::IdleSeconds())
$arguments = @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'start-merged.ps1'))
if ($DirectRange) { $arguments += '-OpenRange' }
if (!$Visible) { $arguments += '-WindowedTest' }
if ($BuildVersion) { $arguments += @('-BuildVersion',"$BuildVersion") }
if (!$Visible) { [SpectreMerged.TestWindowGuard]::Start($gameExe, '') }
$launcher = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru
$script:game = $null
$script:watchdog = $null
$script:snapshots = 0
$script:feedbackRuns = 0
$script:gateRuns = 0
$script:leaves = 0
function Get-Game {
    if (!$script:game) {
        $script:game = Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $gameExe } | Select-Object -First 1
        if ($script:game) {
            # Keep a handle so the exit code stays readable after the process ends.
            try { $null = $script:game.Handle } catch { }
            Start-Watchdog
        }
    }
    return $script:game
}
function Start-Watchdog {
    # Dead man's switch: if this runner disappears, close exactly this test client and its launcher.
    if ($KeepOpen -or $script:watchdog -or !$script:game) { return }
    $command = "Wait-Process -Id $PID -ErrorAction SilentlyContinue; Start-Sleep -Seconds 3; " +
        "`$p = Get-Process -Id $($script:game.Id) -ErrorAction SilentlyContinue; " +
        "if (`$p -and `$p.StartTime.ToFileTimeUtc() -eq $($script:game.StartTime.ToFileTimeUtc())) { Stop-Process -Id `$p.Id -Force }; " +
        "`$l = Get-Process -Id $($launcher.Id) -ErrorAction SilentlyContinue; " +
        "if (`$l -and `$l.StartTime.ToFileTimeUtc() -eq $($launcher.StartTime.ToFileTimeUtc())) { Stop-Process -Id `$l.Id -Force }"
    try { $script:watchdog = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoLogo','-NoProfile','-Command',$command) -WindowStyle Hidden -PassThru } catch { Say "watchdog not started: $_" }
}
function Test-GameAlive { $process = Get-Game; if (!$process) { return $false }; $process.Refresh(); return !$process.HasExited }
function Read-Log {
    # The launcher holds its log open for writing; read it without excluding the writer.
    if (!(Test-Path -LiteralPath $log)) { return '' }
    try {
        $stream = [IO.FileStream]::new($log, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
        try { $reader = [IO.StreamReader]::new($stream); return $reader.ReadToEnd() } finally { $stream.Dispose() }
    } catch { return '' }
}
function Get-LogCount([string]$Pattern) { return ([regex]::Matches((Read-Log), $Pattern)).Count }
function Wait-Log([string]$Pattern, [int]$Seconds, [scriptblock]$Meanwhile = $null) {
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    do {
        $null = Get-Game
        if ((Read-Log) -match $Pattern) { return }
        $launcher.Refresh()
        if ($launcher.HasExited) { throw "The launcher exited while waiting for '$Pattern'." }
        if ($Meanwhile) { & $Meanwhile }
        Start-Sleep -Milliseconds 1000
    } while ([datetime]::UtcNow -lt $deadline)
    throw "Timed out waiting for '$Pattern'."
}
function Wait-LogCount([string]$Pattern, [int]$Count, [int]$Seconds) {
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    do {
        if ((Get-LogCount $Pattern) -ge $Count) { return $true }
        $launcher.Refresh()
        if ($launcher.HasExited -or !(Test-GameAlive)) { return $false }
        Start-Sleep -Milliseconds 1000
    } while ([datetime]::UtcNow -lt $deadline)
    return $false
}
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    $temp = Join-Path $runtime 'feel-probe-run.js'
    [IO.File]::WriteAllText($temp, $Text, $utf8)
    $lines = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File $temp -TimeoutSeconds $Timeout
    return ($lines | Where-Object { $_ -match '^[\{\[]' } | Select-Object -Last 1)
}
function Invoke-GameFile([string]$Relative, [int]$Timeout = 20) { return Invoke-GameScript (Get-Content -LiteralPath (Join-Path $root $Relative) -Raw) $Timeout }
function Save([string]$Name, [string]$Json) {
    [IO.File]::WriteAllText((Join-Path $logs "feel-$Tag-$Name.json"), $Json, $utf8)
    Say "saved feel-$Tag-$Name.json ($($Json.Length) chars)"
}
function Send-BridgeCommand([string]$Command) {
    # Same mailbox the launcher uses, under the same lock.
    $lock = $null
    $deadline = [datetime]::UtcNow.AddSeconds(15)
    do {
        try { $lock = [IO.File]::Open((Join-Path $runtime 'local-command.lock'), 'OpenOrCreate', 'ReadWrite', 'None') }
        catch [IO.IOException] { if ([datetime]::UtcNow -ge $deadline) { throw }; Start-Sleep -Milliseconds 150 }
    } while (!$lock)
    try {
        [IO.File]::WriteAllText((Join-Path $runtime 'native-command-v9.txt'), ([guid]::NewGuid().ToString('N') + ':' + $Command))
        Start-Sleep -Milliseconds 1800
    } finally { $lock.Dispose() }
}
function Copy-Shared([string]$From, [string]$To) {
    # The recorder file is a live memory mapping in the game; read it without excluding the writer.
    try {
        $stream = [IO.FileStream]::new($From, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        try { $bytes = New-Object byte[] $stream.Length; $null = $stream.Read($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
        [IO.File]::WriteAllBytes($To, $bytes)
    } catch { }
}
function Snapshot-Recorder([string]$Label) {
    $script:snapshots++
    Copy-Shared (Join-Path $logs 'blackbox.bin') (Join-Path $logs ('blackbox-{0}-{1:00}-{2}.bin' -f $Tag, $script:snapshots, $Label))
}
$silence = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const gi=USpectreGameInstance.Cast(LibGameplay.GetGameInstance(GWorld));if(!gi)return JSON.stringify({silenced:false,error:'no game instance'});gi.SetMasterVolume(0);return JSON.stringify({silenced:true});}catch(e){return JSON.stringify({silenced:false,error:String(e)});}})();"
$script:silenced = $false
function Set-Silence([string]$When, [switch]$Quiet) {
    # The game's own master volume, for this process only: the saved setting is not touched.
    if ($Audible) { return }
    try {
        $result = Invoke-GameScript $silence 6
        if ($result -match '"silenced":true') { if (!$script:silenced -or !$Quiet) { Say "silence ($When): applied" }; $script:silenced = $true }
        elseif (!$Quiet) { Say "silence ($When): $result" }
    } catch { if (!$Quiet) { Say "silence ($When) not applied: $_" } }
}
function Save-GameConsole([string]$Name) {
    # The client's log console (hidden by the guard) is the only place its own log lines appear.
    $process = $script:game
    if (!$process) { return }
    $file = Join-Path $logs "console-$Tag-$Name.txt"
    try {
        $reader = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'read-game-console.ps1'),'-ProcessId',"$($process.Id)",'-Out',$file) -WindowStyle Hidden -PassThru
        if (!$reader.WaitForExit(20000)) { try { $reader.Kill() } catch { }; Say "log console ($Name): the reader did not finish"; return }
        $count = if (Test-Path -LiteralPath $file) { @(Get-Content -LiteralPath $file).Count } else { 0 }
        Say "log console ($Name): $count lines saved to console-$Tag-$Name.txt"
    } catch { Say "log console ($Name) not read: $_" }
}
$collectSource = Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-collect.js') -Raw
$probeSource = Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-start.js') -Raw
function Probe([string]$Name, [string]$Config, [int]$DurationMs, [scriptblock]$During = $null) {
    $began = [datetime]::UtcNow
    $started = $null
    try { $started = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.feelProbeConfig=$Config;`n" + $probeSource) } catch { Say "probe $Name could not be sent: $_"; return }
    if ($started -notmatch '"started":true') { Say "probe $Name did not start: $started"; return }
    if ($During) { try { & $During } catch { Say "probe $Name mid-probe step failed: $_" } }
    $remaining = $DurationMs + 700 - ([datetime]::UtcNow - $began).TotalMilliseconds
    if ($remaining -gt 0) { Start-Sleep -Milliseconds $remaining }
    $from = 0; $page = 0; $total = 0; $stop = ''
    do {
        $text = $null
        try { $text = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.feelProbeFrom=$from;`n" + $collectSource) } catch { Say "probe ${Name}: collect failed from row ${from}: $_"; break }
        if (!$text) { Say "probe ${Name}: no result from row $from"; break }
        Save $(if ($page) { "$Name.p$page" } else { $Name }) $text
        # Why the probe ended is in its first file only. Read it before the next test replaces $Matches.
        if (!$page -and $text -match '"stopReason":"([^"]*)"') { $stop = $Matches[1] }
        if ($text -notmatch '^\{"collected":true,"total":(\d+),"next":(\d+)') { break }
        $total = [int]$Matches[1]; $from = [int]$Matches[2]; $page++
    } while ($from -lt $total -and $page -lt 12)
    # A probe that a hand on the controls (or anything else) cut short still saves a file; say so here.
    Say "probe ${Name}: $total rows, ended by: $(if ($stop) { $stop } else { 'nothing recorded' })$(if ($stop -and $stop -ne 'duration') { ' - NOT A FULL RECORDING' })"
}
function Get-BridgeLineCount {
    $file = Join-Path $logs 'range-bridge.log'
    if (!(Test-Path -LiteralPath $file)) { return 0 }
    try { return @(Get-Content -LiteralPath $file).Count } catch { return 0 }
}
function Get-BridgeLines([int]$After, [string]$Pattern, [int]$Max = 60) {
    # What the bridge logged since a point, for the transcript (the bridge's own log is cumulative).
    $file = Join-Path $logs 'range-bridge.log'
    if (!(Test-Path -LiteralPath $file)) { return @() }
    try { return @(Get-Content -LiteralPath $file | Select-Object -Skip $After | Where-Object { $_ -match $Pattern } | Select-Object -First $Max | ForEach-Object { $_ -replace '^\[[0-9/]+\]\s*', '' }) } catch { return @() }
}
function Get-HitSummary([string]$Name) {
    # One line from a saved probe: what the shooter was told, and what happened to the dummy.
    $file = Join-Path $logs "feel-$Tag-$Name.json"
    if (!(Test-Path -LiteralPath $file)) { return "${Name}: no recording" }
    try {
        $data = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
        $events = @($data.events)
        $told = @($events | Where-Object { $_.type -eq 'hit-told' }).Count
        $sounds = @($events | Where-Object { $_.type -eq 'UISound' } | ForEach-Object { $_.event -replace ' - .*$', '' })
        $hp = [array]::IndexOf(@($data.columns), 'hp'); $armor = [array]::IndexOf(@($data.columns), 'armor'); $clip = [array]::IndexOf(@($data.columns), 'clip')
        $rows = @($data.rows)
        # A long recording continues in feel-<Tag>-<Name>.p1.json and so on (rows only; events are all in the first file).
        for ($page = 1; $page -lt 12; $page++) {
            $more = Join-Path $logs "feel-$Tag-$Name.p$page.json"
            if (!(Test-Path -LiteralPath $more)) { break }
            $rows += @((Get-Content -LiteralPath $more -Raw | ConvertFrom-Json).rows)
        }
        $first = $rows[0]; $last = $rows[$rows.Count - 1]
        $low = ($rows | ForEach-Object { $_[$hp] } | Where-Object { $null -ne $_ } | Measure-Object -Minimum).Minimum
        return ('{0}: rounds {1} -> {2}; dummy health {3} -> {4} (lowest {5}), armour {6} -> {7}; damage notifications {8}; interface sounds {9}{10}; stop: {11}' -f
            $Name, $first[$clip], $last[$clip], $first[$hp], $last[$hp], $low, $first[$armor], $last[$armor], $told, $sounds.Count,
            $(if ($sounds.Count) { ' (' + ($sounds -join ', ') + ')' } else { '' }), $data.stopReason)
    } catch { return "${Name}: summary failed: $_" }
}
function Get-ProbeSounds([string]$Name) {
    # The interface sound events a saved probe recorded, in order, as one line.
    $file = Join-Path $logs "feel-$Tag-$Name.json"
    if (!(Test-Path -LiteralPath $file)) { return '' }
    try { return (@((Get-Content -LiteralPath $file -Raw | ConvertFrom-Json).events | Where-Object { $_.type -eq 'UISound' } | ForEach-Object { $_.event -replace ' - .*$', '' }) -join ', ') } catch { return "unreadable: $_" }
}
function Get-Counter([string]$Json, [string]$Name) {
    if ($Json -match ('"' + $Name + '":(\d+)')) { return [int]$Matches[1] }
    return -1
}
function Get-HandoffState([string]$Path) {
    # The state named in one of the bridge's two hand-off files. Opened so that neither the bridge nor the
    # launcher is kept from it.
    if (!(Test-Path -LiteralPath $Path)) { return 'no file' }
    try {
        $stream = [IO.FileStream]::new($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        try { $text = [IO.StreamReader]::new($stream).ReadToEnd() } finally { $stream.Dispose() }
        if ($text -match '"state":"([^"]*)"') { return $Matches[1] }
        return 'no state in it'
    } catch { return 'unreadable' }
}
$frameSource =Get-Content -LiteralPath (Join-Path $root 'mod/probe/frame-rate-start.js') -Raw
$script:lastFrames = ''
function FrameProbe([string]$Name, [string]$Command = '', [int]$DurationMs = 3000) {
    # Engine frame-rate settings and three seconds of measured frame pacing, optionally after one console command.
    $script:lastFrames = ''
    try {
        $started = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.frameProbeConfig={durationMs:$DurationMs,command:'$Command'};`n" + $frameSource)
        if ($started -notmatch '"started":true') { Say "frame probe $Name did not start: $started"; return }
        Start-Sleep -Milliseconds ($DurationMs + 600)
        $script:lastFrames = Invoke-GameFile 'mod/probe/frame-rate-collect.js'
        Save "frames-$Name" $script:lastFrames
    } catch { Say "frame probe $Name failed: $_" }
}
function Save-FrameTrace([string]$Name) {
    $trace = Join-Path $logs 'frame-trace.tsv'
    Remove-Item -LiteralPath $trace -ErrorAction SilentlyContinue
    Send-BridgeCommand 'frametrace'
    if (Test-Path -LiteralPath $trace) { Copy-Shared $trace (Join-Path $logs "frame-trace-$Tag-$Name.tsv"); Say "frame trace $Name saved" } else { Say "frame trace $Name was not written" }
}
$lobbyState = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const pc=LibGameplay.GetPlayerController(GWorld,0);if(!pc||String(pc).includes('ShootingRangeController'))return JSON.stringify({menu:false});const lobby=USubsystemBlueprintLibrary.GetLocalPlayerSubsystem(pc,USpectrePragmaLobbySubsystem.StaticClass);const s=lobby.LobbyState;return JSON.stringify({menu:true,inFlight:lobby.IsPredictiveServiceRequestInFlight(),mode:s.LobbyMode,map:s.Map,matchmaking:s.LobbyMatchmakingState,canStart:s.bCanStartGame,owner:s.bIsLobbyOwner,players:s.LobbyPlayers.length,inLobby:s.bInLobby,rejoin:lobby.CanRejoinMatch(),loggedIn:lobby.IsLoggedIn()});}catch(e){return JSON.stringify({error:String(e).slice(0,160)});}})();"
function Start-Practice([int]$ExpectedLoads) {
    # Primary: the same lobby calls as the menu's Practice selection and START button.
    # The launcher printing its loading line is the proof that the request arrived.
    $begin = $null
    try { $begin = Invoke-GameFile 'mod/probe/start-practice.js' } catch { $begin = "script error: $_" }
    Say "practice start: $begin"
    $deadline = [datetime]::UtcNow.AddSeconds(40)
    do {
        Start-Sleep -Milliseconds 1500
        if ((Get-LogCount 'Loading the local practice range') -ge $ExpectedLoads) { Say 'practice: the launcher accepted the START request made through the lobby'; return $true }
        $state = ''
        try { $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.autoPractice||{step:'none'});})();" 6 } catch { }
        if ($state -match '"error"') { Say "practice start through the lobby FAILED: $state"; break }
    } while ([datetime]::UtcNow -lt $deadline)
    if ((Get-LogCount 'Loading the local practice range') -ge $ExpectedLoads) { return $true }
    # Fallback, so the rest of the session still runs: queue the request exactly as the
    # local backend would have written it. The lobby failure above stands as a finding.
    Say 'practice: FALLBACK - writing the practice request the local backend would have written'
    try {
        $session = $null
        for ($attempt = 0; $attempt -lt 20 -and !$session; $attempt++) {
            try { $session = Get-Content -LiteralPath (Join-Path $runtime 'local-launch-session.json') -Raw | ConvertFrom-Json } catch { Start-Sleep -Milliseconds 100 }
        }
        $request = [ordered]@{ id = [guid]::NewGuid().ToString('N'); sessionId = $session.id; map = '/Game/Maps/Production/ShootingRange/ShootingRange_P'; createdUtc = [datetime]::UtcNow.ToString('o') }
        $path = Join-Path $runtime 'local-practice-request.json'
        [IO.File]::WriteAllText("$path.tmp", ($request | ConvertTo-Json -Compress), $utf8)
        Move-Item -LiteralPath "$path.tmp" -Destination $path -Force
    } catch { Say "practice fallback failed: $_"; return $false }
    return (Wait-LogCount 'Loading the local practice range' $ExpectedLoads 20)
}
$outcome = 'incomplete'
try {
    Wait-Log 'Project mod loaded \(RangeBridge\)' 240
    [SpectreMerged.TestWindowGuard]::SetLabel('Spectre Merged - AUTOMATED TEST, do not use')
    # Nothing is sent to the game before the launcher has finished its own start-up exchange.
    Wait-Log 'click PRESS TO PLAY' 240
    Set-Silence 'welcome screen'
    # Pressed once, and only when the button is actually showing.
    $press = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const pc=LibGameplay.GetPlayerController(GWorld,0),c=pc.GetHUD().GetMenuContainer();if(!String(c).includes('PressToPlay'))return JSON.stringify({pressed:false,container:String(c)});if(global.autoPressAt&&Date.now()-global.autoPressAt<45000)return JSON.stringify({pressed:false,waiting:true});const v=c.PlayButton.GetVisibility();if(v!==0&&v!==4)return JSON.stringify({pressed:false,buttonVisibility:v});global.autoPressAt=Date.now();c.handlePlayButtonClicked();return JSON.stringify({pressed:true});}catch(e){return JSON.stringify({pressed:false,error:String(e)});}})();"
    $script:pressed = $false
    Wait-Log 'Main menu ready' 180 {
        if (!$script:silenced) { Set-Silence 'welcome screen, retry' -Quiet }
        try { $r = Invoke-GameScript $press 6; if ($r -match '"pressed":true' -and !$script:pressed) { $script:pressed = $true; Say 'welcome screen: play button pressed through its own handler' } elseif ($r -match '"error"') { Say "welcome screen: $r" } } catch { }
    }
    Say 'main menu ready'
    Set-Silence 'main menu'
    Snapshot-Recorder 'menu'
    FrameProbe 'menu'
    try { Say "lobby before Practice: $(Invoke-GameScript $lobbyState 6)" } catch { }
    if (!$DirectRange) {
        Start-Sleep -Seconds 3
        if (!(Start-Practice 1)) { throw 'Practice could not be started.' }
    }
    Wait-Log 'practice range loaded' 240
    Say (((Read-Log) -split "`r?`n" | Where-Object { $_ -match 'practice range loaded' } | Select-Object -Last 1))
    Start-Sleep -Seconds 3
    Set-Silence 'range'
    Save 'info' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js')
    foreach ($stage in $Stages) {
        if (!(Test-GameAlive)) { throw "The game process ended before stage '$stage'." }
        Snapshot-Recorder $stage
        Say "stage: $stage"
        switch ($stage) {
            'idle' { Start-Sleep -Seconds $IdleSeconds }
            'pace' {
                # What paces the frame loop? Quiet stretches under one condition each, the recorder
                # copied at every boundary and the per-frame trace saved after each.
                FrameProbe 'range-default'
                $defaultFps = if ($script:lastFrames -match '"maxFps":(-?[0-9.]+)') { $Matches[1] } else { '0' }
                Start-Sleep -Seconds 6
                Save-FrameTrace 'default'
                Snapshot-Recorder 'pace-timer1000'
                Send-BridgeCommand 'timerperiod 1000'
                Start-Sleep -Seconds 9
                Save-FrameTrace 'timer1000'
                Send-BridgeCommand 'timerperiod 50'
                Start-Sleep -Seconds 2
                Snapshot-Recorder 'pace-fps240'
                FrameProbe 'fps240' 't.MaxFPS 240'
                Start-Sleep -Seconds 5
                Save-FrameTrace 'fps240'
                Snapshot-Recorder 'pace-fps0'
                FrameProbe 'fps0' 't.MaxFPS 0'
                Start-Sleep -Seconds 5
                Save-FrameTrace 'fps0'
                Snapshot-Recorder 'pace-restore'
                FrameProbe 'restored' "t.MaxFPS $defaultFps"
            }
            'frames' {
                # How the frame loop is running right now: rates, then the last few seconds frame by frame.
                FrameProbe 'range'
                Save-FrameTrace 'range'
            }
            'fps' {
                # Does the frame rate change what a shot or an aim transition does? The same inputs at
                # 144, 240 and unlimited frames a second (the engine's own cap; client pacing required).
                foreach ($limit in 144, 240, 0) {
                    FrameProbe "limit$limit" "t.MaxFPS $limit" 2000
                    Probe "taps-fps$limit" "{fire:'tap',shots:2,gapMs:1300,durationMs:4200,sampleMs:1}" 4200
                    Probe "aim-fps$limit" "{adsToggles:2,durationMs:3200,sampleMs:1}" 3200
                    Probe "move-fps$limit" "{record:'move',face:{yaw:180},script:[{at:700,axis:'MoveForward',value:1},{at:1900,axis:'MoveForward',value:0}],durationMs:2600,sampleMs:1}" 2600
                }
                Probe 'reload-fps' "{script:[{at:700,action:'Reload',event:0},{at:800,action:'Reload',event:1}],durationMs:3200}" 3200
            }
            'swap' {
                # Swap to the other body and back with the original input; the recorded position follows the possessed body.
                Probe 'swap' "{record:'move',expectViewChange:true,script:[{at:700,action:'UseDualitySwap',event:0},{at:800,action:'UseDualitySwap',event:1},{at:3400,action:'UseDualitySwap',event:0},{at:3500,action:'UseDualitySwap',event:1}],durationMs:6200}" 6200
                try { Save 'after-swap' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js') } catch { Say "after swap: $_" }
            }
            'puck' {
                # Take out the puck and throw it with the original inputs.
                Probe 'puck' "{record:'move',expectViewChange:true,script:[{at:700,action:'DualityEquipment',event:0},{at:800,action:'DualityEquipment',event:1},{at:2200,action:'Fire',event:0},{at:2300,action:'Fire',event:1}],durationMs:7000}" 7000
                try { Save 'after-puck' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js') } catch { Say "after puck: $_" }
            }
            'baseline' {
                Save-FrameTrace 'server'
                Probe 'aim-toggle-server' "{adsToggles:4,durationMs:5400,sampleMs:1}" 5400
                Probe 'move-forward-server' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:2200,axis:'MoveForward',value:0},{at:2900,axis:'MoveForward',value:-1},{at:4300,axis:'MoveForward',value:0}],durationMs:5200,sampleMs:1}" 5200
            }
            'client' {
                Snapshot-Recorder 'client-pacing'
                Send-BridgeCommand 'pacing client'
                Start-Sleep -Seconds 2
                FrameProbe 'client'
                Start-Sleep -Seconds 3
                Save-FrameTrace 'client'
                Probe 'aim-toggle-client' "{adsToggles:4,durationMs:5400,sampleMs:1}" 5400
                Probe 'move-forward-client' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:2200,axis:'MoveForward',value:0},{at:2900,axis:'MoveForward',value:-1},{at:4300,axis:'MoveForward',value:0}],durationMs:5200,sampleMs:1}" 5200
                Probe 'move-strafe-client' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveRight',value:1},{at:1700,axis:'MoveRight',value:-1},{at:2700,axis:'MoveRight',value:0},{at:3100,action:'Jump',event:0},{at:3200,action:'Jump',event:1}],durationMs:5000,sampleMs:1}" 5000
                Probe 'rapid-client' "{fire:'tap',shots:5,gapMs:220,durationMs:4500,sampleMs:1}" 4500
                Probe 'reload-client' "{script:[{at:700,action:'Reload',event:0},{at:800,action:'Reload',event:1}],durationMs:4000}" 4000
                $samples = Join-Path $logs 'stack-samples.txt'
                Remove-Item -LiteralPath $samples -ErrorAction SilentlyContinue
                Send-BridgeCommand 'stacksample'
                Start-Sleep -Seconds 2
                if (Test-Path -LiteralPath $samples) { Copy-Shared $samples (Join-Path $logs "stack-samples-$Tag-client.txt") }
                Snapshot-Recorder 'client-pacing-end'
            }
            'stack' {
                # Where the game thread is while each frame waits: 240 instantaneous samples.
                $samples = Join-Path $logs 'stack-samples.txt'
                Remove-Item -LiteralPath $samples -ErrorAction SilentlyContinue
                Send-BridgeCommand 'stacksample'
                Start-Sleep -Seconds 2
                if (Test-Path -LiteralPath $samples) { Copy-Shared $samples (Join-Path $logs "stack-samples-$Tag.txt"); Say 'stack samples saved' } else { Say 'stack samples were not written' }
            }
            'scene' {
                try { Save 'scene' (Invoke-GameFile 'mod/probe/range-scene.js') } catch { Say "scene: $_" }
            }
            'symbols' {
                # One-time table of every function object and its native entry point.
                Remove-Item -LiteralPath (Join-Path $logs 'native-symbols.tsv') -ErrorAction SilentlyContinue
                Send-BridgeCommand 'symbols'
                $table = Join-Path $logs 'native-symbols.tsv'
                $until = [datetime]::UtcNow.AddSeconds(30)
                while (!(Test-Path -LiteralPath $table) -and (Test-GameAlive) -and [datetime]::UtcNow -lt $until) { Start-Sleep -Seconds 1 }
                Start-Sleep -Seconds 3
                if (Test-Path -LiteralPath $table) { Copy-Shared $table (Join-Path $logs "native-symbols-$Tag.tsv"); Say "symbols: $((Get-Item -LiteralPath $table).Length) bytes" } else { Say 'symbols: no table was written' }
            }
            'census' {
                # Log every server call the engine absorbs from the local controller and bodies from here on.
                Send-BridgeCommand 'servercalls'
                Send-BridgeCommand 'aimstate'
            }
            'aim' {
                # Five aim in/out cycles recorded on every rendered frame, then a held aim with the
                # view-state fields logged by the bridge while aimed and again after release.
                Probe 'aim-toggle' "{adsToggles:5,durationMs:6400,sampleMs:1}" 6400
                Probe 'aim-hold' "{ads:true,adsHoldMs:3000,fire:'none',durationMs:5200,sampleMs:1}" 5200 { Start-Sleep -Milliseconds 1300; Send-BridgeCommand 'aimstate'; Start-Sleep -Milliseconds 1400; Send-BridgeCommand 'aimstate' }
            }
            'recoil' {
                # Starting pistol, 12 rounds: spaced hip shots, a fast string, then aimed shots.
                Probe 'taps'  "{fire:'tap',shots:3,gapMs:1200,durationMs:5500}" 5500
                Probe 'rapid' "{fire:'tap',shots:5,gapMs:220,durationMs:4500,sampleMs:1}" 4500
                Probe 'ads-taps' "{ads:true,fire:'tap',shots:2,gapMs:1200,durationMs:6500}" 6500
            }
            'reload' {
                Probe 'reload' "{script:[{at:700,action:'Reload',event:0},{at:800,action:'Reload',event:1}],durationMs:5000}" 5000
            }
            'recoilmax' {
                # Ten shots as fast as the starting pistol goes without the view starting to re-centre in
                # between, for setting each shot's kick beside the authored list. 188 ms apart: the pistol
                # can fire again after 170.5 ms (352 rounds a minute), and after a single shot the view
                # starts back about 200 ms later (recordings of November 27). Needs a full magazine, so
                # it belongs after 'reload'.
                Probe 'rapid-max' "{fire:'tap',shots:10,gapMs:188,durationMs:5200,sampleMs:1}" 5200
            }
            'move' {
                # Forward, stop, back, strafe, jump, crouch and slow-walk along a fixed heading with the original inputs.
                Probe 'move-forward' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:2200,axis:'MoveForward',value:0},{at:2900,axis:'MoveForward',value:-1},{at:4300,axis:'MoveForward',value:0}],durationMs:5200,sampleMs:1}" 5200
                Probe 'move-strafe' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveRight',value:1},{at:1700,axis:'MoveRight',value:-1},{at:2700,axis:'MoveRight',value:0},{at:3100,action:'Jump',event:0},{at:3200,action:'Jump',event:1}],durationMs:5000,sampleMs:1}" 5000
                Probe 'move-crouch' "{record:'move',face:{yaw:0},script:[{at:700,action:'UseCrouchHold',event:0},{at:1000,axis:'MoveForward',value:1},{at:2200,action:'UseCrouchHold',event:1},{at:3400,axis:'MoveForward',value:0}],durationMs:4600}" 4600
                Probe 'move-walk' "{record:'move',face:{yaw:180},script:[{at:700,axis:'MoveForward',value:1},{at:1700,action:'UseWalkHold',event:0},{at:3000,action:'UseWalkHold',event:1},{at:3900,axis:'MoveForward',value:0}],durationMs:4800}" 4800
            }
            'dummy' {
                $walk = $null
                try { $walk = Invoke-GameFile 'mod/probe/walk-to-dummy.js' } catch { $walk = "script error: $_" }
                Say "walk: $walk"
                $state = ''
                $deadline = [datetime]::UtcNow.AddSeconds(50)
                do { Start-Sleep -Seconds 2; try { $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.probeWalk||{});})();" } catch { $state = '' } } while ($state -notmatch '"done":true' -and [datetime]::UtcNow -lt $deadline)
                if ($state) { Save 'walk' $state }
                Say "walk result: $(if ($state.Length -gt 220) { $state.Substring(0, 220) } else { $state })"
                Start-Sleep -Seconds 1
                Probe 'dummy' "{aimDummy:true,fire:'tap',shots:2,gapMs:1500,durationMs:5500}" 5500
                # Enough hits to finish the dummy, to see how far the game's own death handling gets.
                Probe 'dummy-kill' "{aimDummy:true,fire:'tap',shots:9,gapMs:400,durationMs:7500}" 7500
            }
            'hitfacts' {
                # What the client offers for telling a shooter about a hit, read from the running game.
                try { Save 'hit-facts' (Invoke-GameFile 'mod/probe/hit-facts.js') } catch { Say "hit facts: $_" }
            }
            'gate' {
                # To the dummy the way the range is built: walk to the gate, throw the puck through it,
                # swap to the body it places, walk on. Original inputs only. A second crossing in the
                # same run (after 'reenter') keeps its own recordings: gate-2, after-gate-2.
                $script:gateRuns++
                $crossing = if ($script:gateRuns -gt 1) { "-$($script:gateRuns)" } else { '' }
                $begin = $null
                try { $begin = Invoke-GameFile 'mod/probe/through-gate.js' } catch { $begin = "script error: $_" }
                Say "gate: $begin"
                $state = ''
                $deadline = [datetime]::UtcNow.AddSeconds(85)
                do { Start-Sleep -Seconds 2; try { $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.probeGate||{});})();" } catch { $state = '' } } while ($state -notmatch '"done":true' -and (Test-GameAlive) -and [datetime]::UtcNow -lt $deadline)
                if ($state) { Save "gate$crossing" $state }
                $why = if ($state -match '"why":"([^"]*)"') { $Matches[1] } else { 'no result' }
                $distance = if ($state -match '"distance":(-?\d+)') { $Matches[1] } else { '?' }
                $meets = if ($state -match '"firstMeets":"([^"]*)"') { $Matches[1] } else { '?' }
                $swapped = $state -match '"swapped":true'
                Say "gate result: $why; body swapped: $swapped; $distance cm from the dummy; a shot at its chest first meets: $meets"
                try { Save "after-gate$crossing" (Invoke-GameFile 'mod/probe/shot-pipeline-info.js') } catch { Say "after gate: $_" }
            }
            'hits' {
                # What the shooter is told when shots land on the dummy: first as the build is, then
                # with the damage-feedback adapter installed for this session only (it is not part of
                # any build's range setup). Starting pistol, one fresh dummy at 100 health and 50 armour:
                #   before     2 body shots                      (armour hit, armour hit; nothing told)
                #   body       2 body shots                      (armour broken, then no armour)
                #   kill       3 body shots                      (no armour, the kill, one into the dead dummy)
                #   head       3 head shots at the next dummy    (headshot, armour broken + headshot, headshot kill)
                #   armor      1 body shot at the next dummy     (a plain armour hit)
                #   synthetic  no shots: the game's own notification sent directly, once per case, and
                #              its kill handler once, after the adapter is removed (mod/probe/notify-check.js)
                # The adapter's counters say how far each damage application got; "hooked" alone proves nothing.
                Start-Sleep -Seconds 1
                $bridgeMark = Get-BridgeLineCount
                # From here the bridge logs which cues applied effects ask for and which are played (v59 or later).
                Send-BridgeCommand 'cuecensus'
                Probe 'hits-before' "{aimDummy:true,watchSounds:true,fire:'tap',shots:2,gapMs:1200,durationMs:4400}" 4400
                Say (Get-HitSummary 'hits-before')
                $installed = ''
                try { $installed = Invoke-GameFile 'mod/restore-local-damage-feedback.js' } catch { $installed = "script error: $_" }
                Say "damage feedback adapter: $installed"
                Probe 'hits-body' "{aimDummy:true,watchSounds:true,fire:'tap',shots:2,gapMs:1200,durationMs:4400}" 4400
                Say (Get-HitSummary 'hits-body')
                # The third shot lands on the dummy after it died and before the range replaces it (1.5 s).
                Probe 'hits-kill' "{aimDummy:true,watchSounds:true,fire:'tap',shots:3,gapMs:1000,durationMs:5200}" 5200
                Say (Get-HitSummary 'hits-kill')
                # The range's own respawn takes 1.5 s; the next probe looks the new dummy up when it starts.
                Start-Sleep -Seconds 3
                Probe 'hits-head' "{aimDummy:true,aimBone:'head',watchSounds:true,fire:'tap',shots:3,gapMs:1300,durationMs:6000}" 6000
                Say (Get-HitSummary 'hits-head')
                Start-Sleep -Seconds 3
                Probe 'hits-armor' "{aimDummy:true,watchSounds:true,fire:'tap',shots:1,gapMs:1200,durationMs:3200}" 3200
                Say (Get-HitSummary 'hits-armor')
                $report = ''
                try { $report = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localDamageFeedback;return JSON.stringify(s?s.report():{installed:false});}catch(e){return JSON.stringify({error:String(e)});}})();" } catch { $report = "script error: $_" }
                if ($report) { Save 'hit-adapter' $report }
                Say "damage feedback adapter after the shots: $(if ($report.Length -gt 520) { $report.Substring(0, 520) } else { $report })"
                # The game's calls reached the adapter only if these rose; a hooked adapter with zero executions observed nothing.
                $seen = if ($report -match '"components":(\d+),"adds":(\d+),"unmatched":(\d+),"executions":(\d+)') { "library calls seen $($Matches[1]) and $($Matches[2]), unmatched $($Matches[3]), damage applications $($Matches[4])" } else { 'no counters in the report' }
                Say "damage feedback adapter verdict: $seen"
                foreach ($line in (Get-BridgeLines $bridgeMark 'Cue census|Original dummy damage|Original shot collision actor=BP_Spectre_Bot' 90)) { Say "  bridge: $line" }
                # Taken out again before anything else runs, as the range's own leave step will do once it is part of the setup.
                try { Say "damage feedback adapter removed: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localDamageFeedback;if(s){s.dispose();global.localDamageFeedback=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "damage feedback adapter removal: $_" }
                # The receiving end on its own: the game's notification sent directly for each case, then its kill
                # handler. Expected sound events, in order: armour; armour break and armour; no armour; headshot;
                # nothing for the kill shot; then the kill sounds.
                Start-Sleep -Seconds 1
                Probe 'hits-synthetic' "{watchSounds:true,fire:'none',durationMs:7000}" 7000 {
                    $sent = $null
                    try { $sent = Invoke-GameFile 'mod/probe/notify-check.js' } catch { $sent = "script error: $_" }
                    Say "direct notifications: $sent"
                }
                Say (Get-HitSummary 'hits-synthetic')
                try { Say "direct notifications result: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.probeNotify||{});})();")" } catch { Say "direct notifications result: $_" }
            }
            'hitsetup' {
                # The damage feedback adapter exactly as the range setup left it (builds from v59): nothing
                # is installed or changed here. Six body shots with the starting pistol at a fresh dummy
                # (100 health, 50 armour): armour, armour, armour broken, no armour, no armour, the kill.
                $script:feedbackRuns++
                $name = "feedback-$($script:feedbackRuns)"
                $adapterState = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localDamageFeedback;return JSON.stringify(s?s.report():{installed:false});}catch(e){return JSON.stringify({error:String(e)});}})();"
                $before = ''
                try { $before = Invoke-GameScript $adapterState } catch { $before = "script error: $_" }
                Say "damage feedback as the range setup left it: $(if ($before.Length -gt 320) { $before.Substring(0, 320) } else { $before })"
                Start-Sleep -Seconds 1
                Probe $name "{aimDummy:true,watchSounds:true,fire:'tap',shots:6,gapMs:900,durationMs:7200}" 7200
                Say (Get-HitSummary $name)
                $after = ''
                try { $after = Invoke-GameScript $adapterState } catch { $after = "script error: $_" }
                if ($after) { Save "$name-adapter" $after }
                $expected = 'S_HitMarker_Armor, S_HitMarker_Armor, S_Break_Armor, S_HitMarker_Armor, S_HitMarker_Body, S_HitMarker_Body, S_HUD_Kill_2ndBody, S_HUD_Kill_Trial_Epic_Kill1'
                $heard = Get-ProbeSounds $name
                $delta = @{}
                foreach ($counter in 'executions','sent','kills','unmatched','notApplied','notAvatar','otherShooters','unsolicited','leftToGame') { $delta[$counter] = (Get-Counter $after $counter) - (Get-Counter $before $counter) }
                $counted = $before -match '"hooked":true' -and $after -match '"hooked":true' -and $after -match '"errors":\[\]' -and
                    $delta.executions -eq 6 -and $delta.sent -eq 6 -and $delta.kills -eq 1 -and $delta.unmatched -eq 0 -and $delta.notApplied -eq 0 -and
                    $delta.notAvatar -eq 0 -and $delta.otherShooters -eq 0 -and $delta.unsolicited -eq 0 -and $delta.leftToGame -eq 0
                Say ("damage feedback from the range setup ($name): " + $(if ($heard -eq $expected -and $counted) { 'PASS - six hits told, the expected eight sounds in order, counters exact, no errors' } else { "FAIL - sounds [$heard]; counters $(($delta.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name) +$($_.Value)" }) -join ', '); adapter $(if ($after.Length -gt 320) { $after.Substring(0, 320) } else { $after })" }))
            }
            'dumps' {
                # Function bodies the saved image cannot show: the handlers for "you did damage"
                # (function-table slot 0x818 of the player state, the slot its entry code at
                # image+0x36dca3c calls), "you got a kill" (0x820) and the death broadcast (0x808),
                # read from a live player state's own table. Read-only; needs build v59 or later; a
                # command line holds 94 characters, hence two. Read with tools/read-code-dump.py.
                $since = [datetime]::Now
                $bridgeMark = Get-BridgeLineCount
                Send-BridgeCommand 'dumpcode @BP_SpectrePlayerState_C_+818:600,@BP_SpectrePlayerState_C_+820:600'
                Send-BridgeCommand 'dumpcode @BP_SpectrePlayerState_C_+808:800'
                Start-Sleep -Seconds 2
                $dumps = @(Get-ChildItem -LiteralPath $logs -Filter 'code-*.txt' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $since.AddSeconds(-2) })
                Say "code dumps: $($dumps.Count) written$(if ($dumps.Count) { ' (' + (($dumps | ForEach-Object { $_.Name }) -join ', ') + ')' })"
                foreach ($line in (Get-BridgeLines $bridgeMark 'Code dump' 20)) { Say "  bridge: $line" }
            }
            'leave' {
                # The same hook the original Leave Match confirmation reaches. The menu has come back when the
                # launcher has printed its ready line once more than there have been leaves in this run.
                $script:leaves++
                $leave = ''
                # With -HoldHandoff the first leave is made while the bridge's state file is held open the way a
                # reader holds it. Windows then refuses the bridge's replace of that file (it happened by
                # chance in run 'ver59' on November 27, 2026, and the menu never came back), so this leave only
                # completes if the launcher goes on from the pending copy.
                $stateFile = Join-Path $runtime 'range-lifecycle.json'
                $pendingNotes = Get-LogCount 'continuing from its pending copy'
                $held = $null
                if ($HoldHandoff -and $script:leaves -eq 1) {
                    try { $held = [IO.FileStream]::new($stateFile, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite); Say 'hand-off: the state file is held open on purpose during this leave' } catch { Say "hand-off: the state file could not be held open: $_" }
                }
                $returned = $false
                try {
                    # Also says what became of the damage feedback adapter, which the leave handler is to remove.
                    try { $leave = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const had=!!global.localDamageFeedback;LocalRangeController.LeaveMatch();return JSON.stringify({left:true,damageFeedback:had?(global.localDamageFeedback?'STILL INSTALLED':'removed by the leave handler'):'was not installed'});}catch(e){return JSON.stringify({left:false,error:String(e)});}})();" } catch { $leave = "script error: $_" }
                    Say "leave: $leave"
                    # While the launcher completes the return, record what the lobby reports (changes only).
                    $lastLobby = ''; $lobbyLines = 0
                    $leaveDeadline = [datetime]::UtcNow.AddSeconds(60)
                    do {
                        Start-Sleep -Milliseconds 1500
                        if ((Get-LogCount 'Main menu ready') -ge ($script:leaves + 1)) { $returned = $true; break }
                        $launcher.Refresh()
                        $now = ''
                        try { $now = Invoke-GameScript $lobbyState 6 } catch { }
                        if ($now -and $now -ne $lastLobby -and $lobbyLines -lt 12) { $lastLobby = $now; $lobbyLines++; Say "lobby after leaving: $now" }
                        if ($launcher.HasExited -and $lobbyLines -ge 1 -and [datetime]::UtcNow -gt $leaveDeadline.AddSeconds(-25)) { break }
                    } while ((Test-GameAlive) -and [datetime]::UtcNow -lt $leaveDeadline)
                    Say "hand-off: state file says '$(Get-HandoffState $stateFile)', pending copy says '$(Get-HandoffState "$stateFile.tmp")'$(if ($held) { ' (state file still held open)' })"
                } finally { if ($held) { $held.Dispose() } }
                Say ("hand-off: the launcher " + $(if ((Get-LogCount 'continuing from its pending copy') -gt $pendingNotes) { 'says it continued from the pending copy' } else { 'read the state file itself (no pending-copy line for this leave)' }))
                Say ("menu return: " + $(if ($returned) { 'launcher reports the main menu ready again' } elseif (Test-GameAlive) { 'launcher did not report the menu ready (see its log)' } else { 'THE GAME ENDED while returning to the menu' }))
                if ($returned) { Set-Silence 'menu again' }
                # Watch the menu for half a minute: a session on November 26 ended about four seconds after this point.
                $watchUntil = [datetime]::UtcNow.AddSeconds(30)
                while ((Test-GameAlive) -and [datetime]::UtcNow -lt $watchUntil) { Start-Sleep -Seconds 1 }
                Say ("after leaving: game " + $(if (Test-GameAlive) { 'still running 30 s after leaving the range' } else { 'ENDED after leaving the range' }))
            }
            'reenter' {
                if ((Get-LogCount 'Main menu ready') -lt 2) { Say 'reenter skipped: the menu did not come back'; break }
                if (!(Start-Practice 2)) { Say 'reenter: Practice could not be started again'; break }
                $again = Wait-LogCount 'practice range loaded' 2 120
                Say ("reenter: " + $(if ($again) { 'second range entry completed its in-game setup' } else { 'second range entry did NOT complete' }))
                if ($again) {
                    Start-Sleep -Seconds 4
                    Set-Silence 'range again'
                    Save 'info-reentry' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js')
                    Probe 'aim-reentry' "{adsToggles:2,durationMs:3600,sampleMs:1}" 3600
                    Start-Sleep -Seconds 6
                }
            }
            default { Say "unknown stage '$stage' skipped" }
        }
    }
    Snapshot-Recorder 'end'
    Save-GameConsole 'end'
    $outcome = if (Test-GameAlive) { 'completed with the game still running' } else { 'completed; the game had already ended' }
} catch {
    $outcome = "stopped: $_"
} finally {
    Say "session $Tag $outcome"
    $process = $script:game
    if ($outcome -like 'stopped*' -and (Test-GameAlive)) { Save-GameConsole 'stopped' }
    $endedByItself = $process -and $(try { $process.Refresh(); $process.HasExited } catch { $true })
    if (!$KeepOpen -and $process -and !$endedByItself) {
        try { foreach ($line in (& (Join-Path $PSScriptRoot 'stop-client.ps1'))) { Say "stop-client: $line" } } catch { Say "stop-client: $_" }
    }
    Start-Sleep -Seconds 3
    if ($process) {
        try { $process.Refresh(); if ($process.HasExited) { Say ('game exit code 0x{0:X8} at {1:HH:mm:ss} ({2})' -f $process.ExitCode, $process.ExitTime, $(if ($endedByItself) { 'ENDED BY ITSELF' } else { 'closed by this runner' })) } } catch { Say "exit code unavailable: $_" }
    } else { Say 'no game process was ever seen' }
    try { $launcher.Refresh(); if (!$launcher.HasExited -and !$KeepOpen) { Stop-Process -Id $launcher.Id -Force } } catch { }
    if (!$Visible) {
        [SpectreMerged.TestWindowGuard]::Stop()
        Say ('window guard: a test window was in the foreground for {0} ms in total; {1} windows seen, {2} moves, {3} requests to minimize, {4} console hides' -f [SpectreMerged.TestWindowGuard]::FocusedMilliseconds, [SpectreMerged.TestWindowGuard]::WindowsSeen, [SpectreMerged.TestWindowGuard]::Moves, [SpectreMerged.TestWindowGuard]::MinimizeRequests, [SpectreMerged.TestWindowGuard]::ConsolesHidden)
        foreach ($note in [SpectreMerged.TestWindowGuard]::Events()) { Say "  guard $note" }
    }
    Copy-Shared (Join-Path $logs 'blackbox.bin') (Join-Path $logs "blackbox-$Tag.bin")
    foreach ($tail in $log, "$log.err") {
        if ((Test-Path -LiteralPath $tail) -and (Get-Item -LiteralPath $tail).Length -gt 0 -and $outcome -like 'stopped*') {
            Say "--- last lines of $(Split-Path $tail -Leaf)"
            foreach ($line in (Get-Content -LiteralPath $tail -Tail 12)) { Say "  $line" }
        }
    }
    $changed = @()
    foreach ($path in $saved.Keys) {
        $now = if (Test-Path -LiteralPath $path) { [IO.File]::ReadAllBytes($path) } else { $null }
        if ($null -eq $now -or [Convert]::ToBase64String($now) -ne [Convert]::ToBase64String($saved[$path])) {
            try { [IO.File]::WriteAllBytes($path, $saved[$path]); $changed += (Split-Path $path -Leaf) } catch { Say "could not restore $(Split-Path $path -Leaf): $_" }
        }
    }
    Say $(if ($changed.Count) { "saved settings changed by this run and restored: $($changed -join ', ')" } else { 'saved settings unchanged' })
    Say 'runner finished'
}
