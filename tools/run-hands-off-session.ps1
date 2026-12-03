# Unattended diagnostic session. Nobody is meant to see, hear or touch this game
# instance:
#   - its window is parked off screen and behind everything by a guard that also
#     hands the foreground back at once if the game takes it (TestWindowGuard.cs);
#   - its sound is turned down through the game's own master volume, at run time
#     only (nothing is saved); the first seconds before scripts can run are audible;
#   - the player's saved game settings are copied first and put back if changed;
#   - it refuses to start over a full-screen application, or beside another client;
#   - a separate watchdog closes the test client if this runner dies;
#   - a small notice in the top right corner of the screen (tools/show-test-notice.ps1) says for as long as this
#     runner lives that a test is running and the game should not be started: the test's game holds the one local
#     sign-in. It takes no keyboard and no foreground. -NoNotice leaves it out.
# It starts the normal launcher, presses the welcome screen's play button through
# the game's own handler, starts Practice through the lobby as the menu's START
# does, runs the requested stages, saves recordings under logs/feel-<Tag>-*.json,
# copies the flight recorder at every stage boundary, and reports how the
# process ended. Progress is written to logs/hands-off-<Tag>.txt as it happens.
#
# Stages: idle, pace, stack, scene, symbols, census, aim, aimtrace, aimtraceonly, recoil, reload, recoilmax, move, sprint, dummy, hitfacts, gate, hits, hitsetup,
# abilities, kits, kitsthree, kitsfix, barrier, soundsoff, soundson, soundsreport, serverfacts, combatevents, presentation, dumps, overlapcensus,
# leave, reenter.
# 'overlapcensus' (build v63 or later) sends the bridge's overlap census and saves its counts as
# logs/feel-<Tag>-overlap-census-<n>.json; the line it prints for image-table-range-world must read 0.
# 'deathon', 'deathoff', 'deathstatus' (build v64 or later) send the bridge's 'deathpresentation on', 'off' or 'status'
# (tools/LocalDeathPresentation.h), print its status line and save the counts as logs/feel-<Tag>-death-status-<n>.json
# (n counts the three stages together). The piece is off at every range setup; 'deathon' belongs after 'gate'.
# From v65 the bridge switches it on by itself after each completed range setup (runtime/death-presentation.txt
# whose first word is "off" prevents that); the status line then also carries setup-attempts, setup-outcome and
# setup-opt-out, saved after 'removals', and the first use of these stages also says the bridge's lines since its start.
# 'presentation' (after 'gate'; fresh dummy, six rounds) records what the game's script asks to play (sounds,
# animations, effects, gameplay cues; mod/probe/presentation-census.js) with the bridge's cue census on, in named
# phases: standing, six pistol shots with the kill, the dummy's respawn, a reload, and the kits Soldier, Guardian and
# AreaControl (label 'census'). One file per phase, logs/feel-<Tag>-census-<phase>.json, and one printed line per
# distinct call with its count. The census is removed at the end of the stage whatever happened.
# 'gate' then 'hits' go to the dummy through the puck gate and record what the shooter is told when shots land,
# without and with mod/restore-local-damage-feedback.js. 'dumps', and the cue log inside 'hits', need build v59 or later.
# 'hitsetup' (after 'gate') checks the same thing as the range setup of builds from v59 leaves it: it installs
# nothing, fires six body shots at a fresh dummy and prints PASS or FAIL. It may be used once per range entry.
# 'leave' may be used again after 'reenter'. -HoldHandoff makes the first leave with the bridge's state file
# held open, so that the bridge's replace of it is refused and the launcher has to continue from the pending copy.
# 'stack' needs build v55 or later (stack sampler).
# 'sprint' records two movement probes like 'move' (logs/feel-<Tag>-sprint-out.json facing yaw 0, then
# logs/feel-<Tag>-sprint-back.json facing yaw 180): forward from 700 ms, the action UseSprintHold pressed at 1700 and
# released at 2900, forward released at 3300, 4000 ms each. A scripted action, so it cannot see the player's key file.
# Then the same twice more with RemoteThrowUtility pressed and released together with UseSprintHold (the owner's key file
# has both on LeftAlt): logs/feel-<Tag>-sprint-key.json facing yaw 0 and logs/feel-<Tag>-sprint-key-back.json facing yaw 180.
# A second 'sprint' in the same run saves its four files with -2 after the name (sprint-out-2, ...), a third with -3.
# 'aimtrace' (a bridge with the aimtrace command) records the aim presentation frame by frame beside an aim-toggle
# recording and prints what tools/read-aim-trace.py and tools/count-aim-backsteps.py make of them; it may be used in
# every range entry. -AimOriginalFirst writes runtime/aim-presentation.txt (the word original) before the launcher
# starts, so that the first range entry runs the original aim routine; 'reenter' removes the file before Practice is
# started again, and the runner's end always removes it.
# 'aimtraceonly' sends the bridge's 'aimtrace 2000' alone (reads only: no call counting, and no probe of the runner's
# own beside it): for a script stage started just before it that makes the presses itself (mod/probe/aim-matrix.js).
# It waits for the trace (about 8.3 s at 240 frames a second) and keeps it as aim-trace-<Tag>-N.tsv, N counted
# together with 'aimtrace'.
# 'abilities' (after 'gate'; it presses the three equipment keys, Fire and AltFire) runs mod/probe/ability-check.js
# as the build is and again with mod/candidate/general-explosion-actors.js installed for that pass only.
# 'kits' (after 'gate') walks the sponsor kits in one range entry: each is selected through the range's own sponsor
# request (mod/probe/kit-select.js), then mod/probe/kit-abilities.js presses its three equipment keys and both mouse
# buttons; one recording per kit, logs/feel-<Tag>-kit-<KitPass>-<sponsor>.json. -Kits takes a comma list of asset-name
# fragments, walked in the order given (default: all, Soldier, Guardian and AreaControl first, then the others in the
# game state's order), -KitPass a label for the file names and printed lines (default 'asis'). The sponsor the
# session started with is selected again at the end. About 50 s per kit, so about 8 minutes for all nine.
# 'kitsfix' (after 'gate') installs mod/candidate/explosion-actors-2.js, makes the same walk with the label 'fix',
# prints and saves the candidate's report after each kit (feel-<Tag>-kit-fix-<sponsor>-candidate.json), and removes
# the candidate at the end. No walk when it does not install. Same -Kits; it is meant for a range entry of its own.
# 'kitsthree' (after 'gate') walks Soldier, Guardian and AreaControl with whatever the range setup installed, label
# 'three', and prints and saves the explosion-actor adapter's report after each kit without removing it.
# 'serverfacts' (fresh dummy, six rounds) counts what the client still does of the server's work around a kill.
# 'combatevents' (fresh dummy, six rounds) does the same with mod/candidate/damage-feedback-v4.js and
# mod/candidate/local-combat-events.js installed, then removes both and sends mod/restore-local-damage-feedback.js
# again. That adapter is then a reinstalled one with counters from zero: 'hitsetup' belongs before it.
# 'script:<file>[:<word>[:<seconds>]]' sends one file under mod/probe or mod/candidate as it is, with
# global.scriptStageWord (the word), global.scriptStageTag (the session tag) and global.scriptStageLogs (the logs
# folder) set first, saves the reply as feel-<Tag>-script-<n>-<file name>[-<word>].json and then waits the seconds.
# For measurement scripts that need no stage of their own; nothing is removed afterwards.
# -MenuStages takes 'script:' stages (comma list) that are sent at the main menu, just before Practice is started:
# for a measurement that has to be running while the range loads (mod/probe/screen-shot.js).
# -LoadStages takes 'script:' stages that are sent again and again while the first range entry loads, until one
# answers "started":true: for a measurement that must begin with the range's first moments (the 'load-' word of
# mod/probe/screen-shot.js). A script context does not outlive a level change (measured in run listen1), so nothing
# started at the menu can do that.
# Pictures the engine wrote during the run (mod/probe/screen-shot.js) are moved to logs/shot-<Tag>-<nnn>.png at the
# end, in the order they were written; pictures that were there before the run are not touched.
# -MasterVolume (0 to 1) sets the game's own master volume to that instead of 0, for sessions that record what the
# game plays (mod/probe/sound-capture.js): the test is then audible at that volume.
# 'baseline' then 'client' (v56 or later) record the same aim and movement inputs under the
# frame pacing the range starts with and with the fixed-tick frame limiter switched off.
# 'pace' needs build v54 or later (frame trace and timer period commands).
# -MatchExperiment (block-1130, tools/pending/block-1130/matchload.md): a session that never asks for Practice and
# sends no bridge range command (no rangebatch, deathstatus, overlapcensus, leave): at the main menu, after
# -MenuStages, it sends mod/probe/match-load.js 'facts' and then the travel word -MatchTravel (default 'travel'; the
# probe calls the menu controller's own travel function), waits for the new world by sending the probe's 'state'
# every 5 s (at most -MatchLoadSeconds, default 180), sends 'watch', then mod/probe/screen-shot.js with the word
# -MatchPictures (default 'series-6-25000-match'; empty for none), waits -MatchWatchSeconds (default 150), and
# saves 'collect-<n>' pages, 'stop' and a last 'state' as feel-<Tag>-script-<n>-match-load-<word>.json. -Stages
# and -LoadStages are not used; -DirectRange is refused. The session then ends as every session does: the runner
# closes the test game (the bridge cannot travel back from a match map: it finds its world only by the range's name).
# While the watch runs, a quiet 'state' every 10 s ends the wait early if the watch's world has gone (match-watch-gone).
# At the end it also names any file that is new in Saved\Config\WindowsClient or Saved\SaveGames (not removed).
# block-1130c (tools/pending/block-1130c/match-travel.md): -MatchTravel also takes the probe's route words
# travel-<level|console>-<long|short>-<Map>_P; and if the menu realm that asked the travel still answers six polls
# in a row (about 30 s; a map load blocks the game thread, so that realm cannot answer once loading began), the
# wait ends with 'match: the menu that asked the travel still answers ...: the engine did not take the travel'.
param([string]$Tag = 'auto',
      [string[]]$Stages = @('idle','frames','aim','recoil','reload','move','dummy','leave','reenter'),
      [int]$IdleSeconds = 20, [int]$BuildVersion = 0, [switch]$KeepOpen, [switch]$Visible, [switch]$DirectRange,
      [switch]$Audible, [switch]$Force, [switch]$HoldHandoff, [switch]$AimOriginalFirst,
      [string]$Kits = '', [string]$KitPass = 'asis', [string]$MasterVolume = '', [string]$MenuStages = '', [string]$LoadStages = '', [switch]$NoNotice, [switch]$Overwrite,
      [switch]$MatchExperiment, [string]$MatchTravel = 'travel', [int]$MatchLoadSeconds = 180, [int]$MatchWatchSeconds = 150, [string]$MatchPictures = 'series-6-25000-match')
$ErrorActionPreference = 'Stop'
# Started with -File, a comma-separated list arrives as one string, not an array.
$Stages = @($Stages | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($MatchExperiment -and $DirectRange) { throw '-MatchExperiment never asks for the range: -DirectRange is refused with it.' }
if ($MatchExperiment -and $MatchTravel -notmatch '^travel(-guess|-[A-Za-z]+_P|-(level|console)-(long|short)-[A-Za-z]+_P)?$') { throw "-MatchTravel '$MatchTravel' is not a travel word of mod/probe/match-load.js." }
if ($MatchExperiment -and $MatchPictures -notmatch '^[A-Za-z0-9._-]*$') { throw "-MatchPictures '$MatchPictures' refused." }
if ($MatchExperiment) { $Stages = @(); $LoadStages = '' }
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$logs = Join-Path $root 'logs'
$log = Join-Path $logs "launcher-$Tag.txt"
$transcript = Join-Path $logs "hands-off-$Tag.txt"
$gameExe = [IO.Path]::GetFullPath((Join-Path $runtime 'client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'))
$utf8 = [Text.UTF8Encoding]::new($false)
# A tag names a run for good: its files are evidence that the record cites. On November 28, 2026 a second run
# tagged 'hits1' deleted the files of the first. A tag that already has a transcript is refused unless -Overwrite.
if ((Test-Path -LiteralPath $transcript) -and !$Overwrite -and $Tag -ne 'auto') { throw "A run tagged '$Tag' already exists (logs/hands-off-$Tag.txt). Choose another tag, or pass -Overwrite to replace its files." }
Remove-Item -LiteralPath $transcript, $log, "$log.err" -ErrorAction SilentlyContinue
Get-ChildItem -LiteralPath $logs -Filter "blackbox-$Tag-*.bin" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
Get-ChildItem -LiteralPath $logs -Filter "feel-$Tag-*.json" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
# Sound recordings of an earlier run with this tag. The engine writes them under Saved\Wwise (mod/probe/sound-capture.js,
# measured in run listen0); Collect-SoundCaptures moves them to logs/ when the run ends.
$captureTag = $Tag.ToLowerInvariant() -replace '[^a-z0-9]', ''
$captureFolder = Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Wwise'
foreach ($folder in $captureFolder, $logs) { Get-ChildItem -LiteralPath $folder -Filter "smcapture-$captureTag-*.wav" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue }
# Pictures (mod/probe/screen-shot.js): the engine writes them under Saved\Screenshots. Those already there are the
# player's and stay; only files written after this moment are collected.
$shotFolder = Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Screenshots'
$shotsBefore = @{}
if (Test-Path -LiteralPath $shotFolder) { foreach ($file in Get-ChildItem -LiteralPath $shotFolder -Recurse -File -ErrorAction SilentlyContinue) { $shotsBefore[$file.FullName] = $true } }
Get-ChildItem -LiteralPath $logs -Filter "shot-$Tag-*.png" -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
$MenuStageList = @($MenuStages -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$LoadStageList = @($LoadStages -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ -like 'script:mod/probe/*.js*' })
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
# -MatchExperiment only (second reading, block-1130): the copy above puts back files that changed, but a file a match map
# writes anew in these two folders would not be named at all. Their names now, to compare at the end (reported, never removed).
function Get-SavedFolderFiles { foreach ($folder in 'Spectre\Saved\Config\WindowsClient', 'Spectre\Saved\SaveGames') { $path = Join-Path $env:LOCALAPPDATA $folder; if (Test-Path -LiteralPath $path) { foreach ($file in Get-ChildItem -LiteralPath $path -File) { $file.FullName } } } }
$savedNamesBefore = @()
if ($MatchExperiment) { $savedNamesBefore = @(Get-SavedFolderFiles) }
Say "session $Tag starting: build $(if ($BuildVersion) { "v$BuildVersion" } else { 'latest' }), stages $($Stages -join ', '); $($saved.Count) saved settings files copied"
Say ('in front: {0}; last keyboard or mouse use {1:0} s ago' -f [SpectreMerged.Desktop]::ForegroundProcess(), [SpectreMerged.Desktop]::IdleSeconds())
$script:notice = $null
if (!$Visible -and !$NoNotice) {
    try { $script:notice = Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',('"{0}"' -f (Join-Path $PSScriptRoot 'show-test-notice.ps1')),'-ParentId',"$PID",'-Text','"An automated Spectre Merged test is running."') -WindowStyle Hidden -PassThru }
    catch { Say "notice on screen not shown: $_" }
}
$arguments = @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'start-merged.ps1'))
if ($DirectRange) { $arguments += '-OpenRange' }
if (!$Visible) { $arguments += '-WindowedTest' }
if ($BuildVersion) { $arguments += @('-BuildVersion',"$BuildVersion") }
if (!$Visible) { [SpectreMerged.TestWindowGuard]::Start($gameExe, '') }
# Which aim presentation the bridge runs is chosen by this file, for unattended sessions only. The owner's own
# sessions must never find it: it is removed before the second range entry, whenever this runner ends, by the
# watchdog if this runner dies, and here if an earlier run left one behind.
$aimChoice = Join-Path $runtime 'aim-presentation.txt'
function Remove-AimChoice([string]$When) {
    $had = Test-Path -LiteralPath $aimChoice
    if ($had) {
        try { Remove-Item -LiteralPath $aimChoice -Force -ErrorAction Stop }
        catch { Say "aim presentation ($When): runtime/aim-presentation.txt COULD NOT BE REMOVED ($_) - delete it by hand before anyone plays"; return }
    }
    if ($had -or $AimOriginalFirst) { Say "aim presentation ($When): runtime/aim-presentation.txt $(if ($had) { 'removed' } else { 'was already gone' })" }
}
if ($AimOriginalFirst) {
    [IO.File]::WriteAllText($aimChoice, 'original')
    Say "aim presentation: wrote runtime/aim-presentation.txt containing 'original' - the first range entry is to run the original aim routine$(if ($Stages -notcontains 'reenter') { ' (no reenter stage: so will the whole run)' })"
} else { Remove-AimChoice 'start, left by an earlier run' }
try { $launcher = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru }
catch { Remove-AimChoice 'the launcher could not be started'; throw }
$script:game = $null
$script:watchdog = $null
$script:snapshots = 0
$script:feedbackRuns = 0
$script:gateRuns = 0
$script:leaves = 0
$script:aimTraces = 0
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
    # With -AimOriginalFirst it first takes runtime/aim-presentation.txt away, also under -KeepOpen (then it does only that).
    if ($script:watchdog -or !$script:game -or ($KeepOpen -and !$AimOriginalFirst)) { return }
    $command = "Wait-Process -Id $PID -ErrorAction SilentlyContinue; " + $(if ($AimOriginalFirst) { "Remove-Item -LiteralPath '$($aimChoice -replace "'", "''")' -Force -ErrorAction SilentlyContinue; " } else { '' })
    if (!$KeepOpen) { $command += "Start-Sleep -Seconds 3; " +
        "`$p = Get-Process -Id $($script:game.Id) -ErrorAction SilentlyContinue; " +
        "if (`$p -and `$p.StartTime.ToFileTimeUtc() -eq $($script:game.StartTime.ToFileTimeUtc())) { Stop-Process -Id `$p.Id -Force }; " +
        "`$l = Get-Process -Id $($launcher.Id) -ErrorAction SilentlyContinue; " +
        "if (`$l -and `$l.StartTime.ToFileTimeUtc() -eq $($launcher.StartTime.ToFileTimeUtc())) { Stop-Process -Id `$l.Id -Force }" }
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
$volumeText = '0'
if ($MasterVolume) {
    $volumeValue = [double]::Parse($MasterVolume, [Globalization.CultureInfo]::InvariantCulture)
    if ($volumeValue -lt 0 -or $volumeValue -gt 1) { throw '-MasterVolume takes a value from 0 to 1.' }
    $volumeText = $volumeValue.ToString('0.###', [Globalization.CultureInfo]::InvariantCulture)
}
$silence = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const gi=USpectreGameInstance.Cast(LibGameplay.GetGameInstance(GWorld));if(!gi)return JSON.stringify({silenced:false,error:'no game instance'});gi.SetMasterVolume($volumeText);return JSON.stringify({silenced:true});}catch(e){return JSON.stringify({silenced:false,error:String(e)});}})();"
$script:silenced = $false
function Set-Silence([string]$When, [switch]$Quiet) {
    # The game's own master volume, for this process only: the saved setting is not touched.
    if ($Audible) { return }
    try {
        $result = Invoke-GameScript $silence 6
        if ($result -match '"silenced":true') { if (!$script:silenced -or !$Quiet) { Say "silence ($When): applied$(if ($volumeText -ne '0') { " (master volume $volumeText, AUDIBLE)" })" }; $script:silenced = $true }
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
function Invoke-ScriptStage([string]$Stage) {
    # 'script:<file>[:<word>[:<seconds>]]': one measurement script as it is. The word, the tag and the logs folder are
    # given to it as globals; the folder is spelled in character codes because the engine rewrites reflected names
    # in script text, string literals included.
    $parts = $Stage.Split(':')
    $relative = if ($parts.Count -gt 1) { $parts[1] } else { '' }
    $word = if ($parts.Count -gt 2) { $parts[2] } else { '' }
    $wait = 0
    if ($parts.Count -gt 3 -and !([int]::TryParse($parts[3], [ref]$wait))) { Say "script stage: '$($parts[3])' is not a number of seconds"; return }
    if ($relative -notmatch '^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$') { Say "script stage: '$relative' is not a file under mod/probe or mod/candidate"; return }
    if ($word -notmatch '^[A-Za-z0-9._-]*$') { Say "script stage: word '$word' refused"; return }
    $file = Join-Path $root $relative
    if (!(Test-Path -LiteralPath $file)) { Say "script stage: $relative not found"; return }
    $script:scriptStages = [int]$script:scriptStages + 1
    $name = 'script-{0}-{1}' -f $script:scriptStages, [IO.Path]::GetFileNameWithoutExtension($relative)
    if ($word) { $name += "-$word" }
    $codes = ($logs.Replace('\', '/').ToCharArray() | ForEach-Object { [int]$_ }) -join ','
    $text = "if(typeof GWorld!=='undefined'){global.scriptStageWord='$word';global.scriptStageTag='$($Tag.ToLowerInvariant() -replace '[^a-z0-9]', '')';global.scriptStageLogs=String.fromCharCode($codes);}`n" + (Get-Content -LiteralPath $file -Raw)
    $reply = Invoke-GameScript $text 30
    if ($reply) { Save $name $reply; Say "script $relative $(if ($word) { "($word) " })answered: $(if ("$reply".Length -gt 1400) { "$reply".Substring(0, 1400) } else { $reply })" }
    else { Say "script $relative $(if ($word) { "($word) " })gave no reply" }
    if ($wait -gt 0) { Start-Sleep -Seconds $wait }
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
function Invoke-DeathPresentationStage([string]$Word) {
    # Stages 'deathon', 'deathoff', 'deathstatus' (build v64 or later, tools/LocalDeathPresentation.h): the bridge's
    # 'deathpresentation <word>' command and its one "Death presentation status:" line, saved as
    # feel-<Tag>-death-status-<n>.json with the line's own field names in a fixed order, then the word and the reason.
    # Also said: every other "Death presentation" line the bridge logged since the previous use of these stages
    # (the proof, a refusal, the install, the removal, each ring and each deferred call with its delay).
    $script:deathStatuses = [int]$script:deathStatuses + 1
    $n = $script:deathStatuses
    $fields = @('on', 'installed', 'pending', 'rings', 'remembered', 'passed-off', 'passed-inside', 'passed-not-qualified', 'passed-repeat',
        'passed-full', 'passed-other-thread', 'other-entries', 'calls', 'routine-calls', 'routine-rang', 'bridge-event-calls', 'plain-event-calls',
        'dropped', 'installs', 'refusals', 'removals')
    # v65 adds three fields for the attempt after the range setup; a v64 bridge's line has none of them.
    $setupNumbers = @('setup-attempts', 'setup-opt-out')
    $mark = Get-BridgeLineCount
    $from = if ($null -ne $script:deathMark) { [int]$script:deathMark } else { $mark }
    if ($null -eq $script:deathMark) {
        # The first use in this run: from the bridge's own start in this game process, so that the lines of the first
        # range setup's attempt (v65: "Death presentation at range setup: ...", the proof, the install) are said too.
        $bridgeLog = Join-Path $logs 'range-bridge.log'
        try {
            if (Test-Path -LiteralPath $bridgeLog) {
                $start = @(Select-String -LiteralPath $bridgeLog -Pattern 'Bridge initialized windowThread=' -SimpleMatch | Select-Object -Last 1)
                if ($start.Count -and $start[0].LineNumber -le $mark) { $from = $start[0].LineNumber - 1 }
            }
        } catch { }
    }
    Send-BridgeCommand "deathpresentation $Word"
    $line = $null
    for ($try = 0; $try -lt 20 -and !$line; $try++) {
        if ($try) { Start-Sleep -Milliseconds 500 }
        $line = @(Get-BridgeLines $mark 'Death presentation status: ' 4) | Select-Object -Last 1
    }
    # 'Death presentation:' (no space: "already on", "the command takes ...", "tick stopped after exception=...") and the
    # game's fault inside a call ('ProcessEvent exception=') are said too; from v65 also 'Death presentation at range setup:'.
    # In the log's order; the 'at range setup' lines (at most about 33 per range entry) have their own limit of 80, so that
    # the proof lines of many "not ready" attempts (up to 7 each) cannot push the final line out; the others at most 80.
    $bridgeSaid = @(Get-BridgeLines $from '(Death presentation( (proof|not installed|installed|removal|ring|call|at range setup)|:)|ProcessEvent exception=)' 5000)
    $setupSaid = 0; $otherSaid = 0
    foreach ($other in $bridgeSaid) {
        if ($other -like '*Death presentation at range setup: *') { $setupSaid++; if ($setupSaid -le 80) { Say "death presentation ${n}: bridge: $other" } }
        else { $otherSaid++; if ($otherSaid -le 80) { Say "death presentation ${n}: bridge: $other" } }
    }
    if ($setupSaid -gt 80 -or $otherSaid -gt 80) { Say "death presentation ${n}: bridge: not said: $([math]::Max(0, $setupSaid - 80)) 'at range setup' lines and $([math]::Max(0, $otherSaid - 80)) other lines (they are in logs/range-bridge.log)" }
    $script:deathMark = Get-BridgeLineCount
    if (!$line) { Say "death presentation $n ($Word): the bridge logged no status line (a bridge before v64, or the log was not readable)"; return }
    $values = @{}
    $counts = ($line -split '; reason: ', 2)[0]
    foreach ($match in [regex]::Matches($counts, '([a-z][a-z-]*)=(\d+)')) { $values[$match.Groups[1].Value] = [long]$match.Groups[2].Value }
    $reason = if ($line -match '; reason: (.*)$') { $Matches[1].Trim() } else { '' }
    $setupOutcome = if ($counts -match '(^| )setup-outcome=([a-z-]+)') { $Matches[2] } else { $null }
    $parts = @('"status":' + $n)
    foreach ($field in $fields) { $parts += '"' + $field + '":' + $(if ($values.ContainsKey($field)) { "$($values[$field])" } else { 'null' }) }
    $parts += '"setup-attempts":' + $(if ($values.ContainsKey('setup-attempts')) { "$($values['setup-attempts'])" } else { 'null' })
    $parts += '"setup-outcome":' + $(if ($null -ne $setupOutcome) { '"' + $setupOutcome + '"' } else { 'null' })
    $parts += '"setup-opt-out":' + $(if ($values.ContainsKey('setup-opt-out')) { "$($values['setup-opt-out'])" } else { 'null' })
    $parts += '"word":"' + $Word + '"'
    $parts += '"reason":"' + ($reason -replace '["\\]', '') + '"'
    Save "death-status-$n" ('{' + ($parts -join ',') + '}')
    $missing = @($fields | Where-Object { !$values.ContainsKey($_) })
    if ($missing.Count) { Say "death presentation ${n}: not in the line: $($missing -join ', ')" }
    $setupMissing = @($setupNumbers | Where-Object { !$values.ContainsKey($_) }) + @(if ($null -eq $setupOutcome) { 'setup-outcome' })
    if ($setupMissing.Count -eq 3) { Say "death presentation ${n}: at range setup: no setup fields in the line (a bridge before v65)" }
    else {
        if ($setupMissing.Count) { Say "death presentation ${n}: at range setup: not in the line: $($setupMissing -join ', ')" }
        Say ('death presentation {0}: at range setup: attempts {1}, outcome {2}, opt-out file {3}' -f $n, $values['setup-attempts'], $setupOutcome,
            $(if ($values['setup-opt-out'] -eq 1) { 'seen (first word off)' } elseif ($values.ContainsKey('setup-opt-out')) { 'not seen' } else { '?' }))
    }
    Say ('death presentation {0} ({1}): on {2}, installed {3}; rings {4} (remembered {5}, passed inside the bridge''s call {6}, not qualifying {7}, while off {8}, repeats {9}); deferred calls {10}: the death routine {11}, it made the event call {12}, the bridge made it {13}, plain event calls {14}, dropped {15}; pending {16}; reason: {17}' -f
        $n, $Word, $values['on'], $values['installed'], $values['rings'], $values['remembered'], $values['passed-inside'], $values['passed-not-qualified'],
        $values['passed-off'], $values['passed-repeat'], $values['calls'], $values['routine-calls'], $values['routine-rang'], $values['bridge-event-calls'],
        $values['plain-event-calls'], $values['dropped'], $values['pending'], $reason)
    if ($Word -eq 'on' -and $values['installed'] -ne 1) { Say "death presentation ${n}: NOT INSTALLED - the range runs as v63 ($reason)" }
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
function Get-Field($Object, [string]$Name) {
    # A member of a parsed result by name; $null when the object or the member is missing. ($null.count is 0 in
    # PowerShell and a text has a Length: neither may be read as a member of a result.)
    if ($null -eq $Object -or $Object -is [string] -or $Object -is [valuetype] -or $Object -is [array]) { return $null }
    $member = $Object.PSObject.Properties[$Name]
    if ($member) { return $member.Value }
    return $null
}
function Get-List($Object, [string]$Name) {
    # The same for a list: always an array, empty when missing. Assign the result before piping it.
    $value = Get-Field $Object $Name
    if ($null -eq $value) { return ,@() }
    return ,@($value)
}
function Get-ShortName($Value) {
    # "[BP_Thing_C_2147479403 - <<AClass>>]" -> "BP_Thing"
    if ($null -eq $Value) { return 'none' }
    $text = ("$Value" -replace '^\[', '') -replace ' - <<.*$', ''
    $text = $text -replace '_C_\d+$', ''
    if ($text.Length -gt 60) { return $text.Substring(0, 60) }
    return $text
}
function Test-Json([string]$Text) {
    if (!$Text) { return $false }
    try { $null = $Text | ConvertFrom-Json; return $true } catch { return $false }
}
function Read-Saved([string]$Name) {
    # A saved result as an object; $null when there is no file or it is not whole JSON.
    $file = Join-Path $logs "feel-$Tag-$Name.json"
    if (!(Test-Path -LiteralPath $file)) { return $null }
    try { return (Get-Content -LiteralPath $file -Raw | ConvertFrom-Json) } catch { return $null }
}
function Get-GameValue([string]$Expression) {
    # One value from the game's script context as JSON text; '' when it did not arrive whole (a script reply is
    # cut near 49,000 characters, mod/probe/feel-probe-collect.js) or could not be read.
    $text = ''
    try { $text = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const v=$Expression;return JSON.stringify({v:v===undefined?null:v});}catch(e){return JSON.stringify({v:null,error:String(e).slice(0,160)});}})();" } catch { return '' }
    if (!$text -or $text.Length -lt 7 -or !$text.StartsWith('{"v":') -or $text.StartsWith('{"v":null,"error":') -or !(Test-Json $text)) { return '' }
    return $text.Substring(5, $text.Length - 6)
}
function Get-GameObject([string]$Expression, [string[]]$Keys, [hashtable]$Lists = @{}) {
    # An object from the game's script context as JSON text: in one reply when it fits, otherwise put together
    # from the named members, each fetched alone (and for a member named in $Lists, that many of its elements,
    # one by one). What still did not arrive is null and named under "notFetched".
    $whole = Get-GameValue $Expression
    if ($whole) { return $whole }
    $parts = @(); $missing = @()
    foreach ($key in $Keys) {
        if ($Lists.ContainsKey($key)) {
            $items = @()
            for ($i = 0; $i -lt $Lists[$key]; $i++) {
                $item = Get-GameValue "($Expression)['$key'][$i]"
                if (!$item) { $item = 'null'; $missing += "$key $i" }
                $items += $item
            }
            $value = '[' + ($items -join ',') + ']'
        } else {
            $value = Get-GameValue "($Expression)['$key']"
            if (!$value) { $value = 'null'; $missing += $key }
        }
        $parts += '"' + $key + '":' + $value
    }
    return '{' + ($parts -join ',') + ',"inParts":true,"notFetched":[' + (($missing | ForEach-Object { '"' + $_ + '"' }) -join ',') + ']}'
}
$python = @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python3*\python.exe') -ErrorAction SilentlyContinue | Sort-Object { [int]($_.Directory.Name -replace '\D', '') } -Descending | ForEach-Object { $_.FullName }) +
    @(Get-Command 'python.exe' -All -ErrorAction SilentlyContinue | Where-Object { $_.Source -notlike '*\WindowsApps\*' } | ForEach-Object { $_.Source }) | Select-Object -First 1
function Invoke-Reader([string]$Script, [string[]]$Arguments) {
    # A file-only reader under tools/ run on saved files: its output lines, or one line saying why there are none.
    if (!$python) { return @("$Script not run: no python.exe found") }
    try {
        $info = New-Object Diagnostics.ProcessStartInfo
        $info.FileName = $python
        $info.Arguments = ((@((Join-Path $root "tools/$Script")) + $Arguments) | ForEach-Object { '"' + $_ + '"' }) -join ' '
        $info.UseShellExecute = $false; $info.RedirectStandardOutput = $true; $info.RedirectStandardError = $true; $info.CreateNoWindow = $true
        $process = [Diagnostics.Process]::Start($info)
        $problems = $process.StandardError.ReadToEndAsync()
        $text = $process.StandardOutput.ReadToEnd()
        if (!$process.WaitForExit(30000)) { try { $process.Kill() } catch { }; return @("$Script did not finish in 30 s") }
        $lines = @($text -split "`r?`n" | Where-Object { $_.Trim() })
        if (!$lines.Count) { $last = @($problems.Result -split "`r?`n" | Where-Object { $_.Trim() }) | Select-Object -Last 1; return @("$Script printed nothing (exit code $($process.ExitCode))$(if ($last) { ": $last" })") }
        return $lines
    } catch { return @("$Script could not be run: $_") }
}
function Collect-SoundCaptures {
    # The engine's recordings of this run are moved to logs/ and read by tools/read-sound-capture.py: its first lines
    # are printed, the whole reading (markers, onsets, level per 10 ms) goes to feel-<Tag>-capture-<name>.json.
    $files = @(Get-ChildItem -LiteralPath $captureFolder -Filter "smcapture-$captureTag-*.wav" -ErrorAction SilentlyContinue | Sort-Object Name)
    foreach ($file in $files) {
        $target = Join-Path $logs $file.Name
        $megabytes = [math]::Round($file.Length / 1MB, 1)
        try { Move-Item -LiteralPath $file.FullName -Destination $target -Force } catch { Say "sound recording $($file.Name) could not be moved to logs: $_"; continue }
        $name = [IO.Path]::GetFileNameWithoutExtension($file.Name) -replace "^smcapture-$captureTag-", ''
        Say "sound recording: logs/$($file.Name) ($megabytes MB)"
        foreach ($line in (Invoke-Reader 'read-sound-capture.py' @($target, '--json', (Join-Path $logs "feel-$Tag-capture-$name.json")) | Select-Object -First 5)) { Say "  $line" }
    }
    if (!$files.Count -and ($Stages | Where-Object { $_ -like 'script:mod/probe/sound-capture.js*' })) { Say 'sound recording: the run asked for one and no file was found' }
}
function Collect-ScreenShots {
    # The engine's pictures of this run, in the order they were written, as logs/shot-<Tag>-<nnn>.<ext>.
    if (!(Test-Path -LiteralPath $shotFolder)) { if ($Stages + $MenuStageList + $LoadStageList | Where-Object { $_ -like 'script:mod/probe/screen-shot.js*' }) { Say 'pictures: the run asked for some and the engine made no Screenshots folder' }; return }
    $files = @(Get-ChildItem -LiteralPath $shotFolder -Recurse -File -ErrorAction SilentlyContinue | Where-Object { !$shotsBefore.ContainsKey($_.FullName) } | Sort-Object LastWriteTimeUtc, Name)
    $n = 0
    foreach ($file in $files) {
        $n++
        try { Move-Item -LiteralPath $file.FullName -Destination (Join-Path $logs ('shot-{0}-{1:000}{2}' -f $Tag, $n, $file.Extension.ToLowerInvariant())) -Force } catch { Say "picture $($file.Name) could not be moved to logs: $_" }
    }
    if ($files.Count) { Say "pictures: $($files.Count) moved to logs as shot-$Tag-001 to shot-$Tag-$('{0:000}' -f $files.Count) (first written $($files[0].LastWriteTime.ToString('HH:mm:ss.fff')), last $($files[-1].LastWriteTime.ToString('HH:mm:ss.fff')); from $(Split-Path $files[0].FullName -Parent))" }
    elseif ($Stages + $MenuStageList + $LoadStageList | Where-Object { $_ -like 'script:mod/probe/screen-shot.js*' }) { Say 'pictures: the run asked for some and none was written' }
}
function Get-AimTraceLines([string]$File) {
    # The short end of tools/read-aim-trace.py: its first line, the flag counts as one line, and its reading.
    $lines = @(Invoke-Reader 'read-aim-trace.py' @($File, '--limit', '0'))
    $reading = [array]::IndexOf($lines, 'reading')
    if ($reading -lt 0) { return @($lines | Select-Object -Last 4) }
    $flags = @($lines | Where-Object { $_ -match '^\s+(NO-ADVANCE|BACKWARD|W-KNOCK|NO-ENTRY|COPY!=X)\s' } | ForEach-Object { ($_.Trim() -replace '\s+', ' ') })
    return @($lines[0]) + $(if ($flags.Count) { @('flags (count; first frame after a step / other frames): ' + ($flags -join '; ')) } else { @() }) + @($lines | Select-Object -Skip ($reading + 1) | ForEach-Object { $_.Trim() } | Select-Object -First 6)
}
function Get-AbilityLines([string]$Name) {
    # A saved result of mod/probe/ability-check.js as a few lines: where the body stood, then per slot the item,
    # its count before and after, what appeared, and the state names in the order they were read.
    $data = Read-Saved $Name
    if ($null -eq $data) { return @("${Name}: no readable result") }
    $lines = @()
    try {
        $stand = Get-Field $data 'stand'
        $errors = Get-List $data 'errors'; $events = Get-List $data 'events'; $held = Get-List $data 'held'; $missing = Get-List $data 'notFetched'
        $tags = @($events | ForEach-Object { Get-Field $_ 'tag' } | Where-Object { $_ } | Select-Object -Unique | Select-Object -First 6)
        $lines += ('{0}: {1} after {2} ms; {3} cm from the dummy, view {4} degrees off it; events {5}{6}; errors {7}{8}; inputs left held: {9}{10}' -f $Name,
            $(if (Get-Field $data 'done') { "ended ($(Get-Field $data 'why'))" } else { 'NOT FINISHED' }), (Get-Field $data 'ms'), (Get-Field $stand 'distance'), (Get-Field $stand 'yaw-off'),
            $events.Count, $(if ($tags.Count) { ' (' + ($tags -join ', ') + ')' } else { '' }), $errors.Count, $(if ($errors.Count) { ' (first: ' + "$($errors[0])" + ')' } else { '' }),
            $(if ($held.Count) { $held -join ', ' } else { 'none' }), $(if ($missing.Count) { '; NOT FETCHED: ' + ($missing -join ', ') } else { '' }))
        $index = 0
        foreach ($slot in (Get-List $data 'slots')) {
            if ($null -eq $slot) { $lines += "  slot ${index}: not fetched"; $index++; continue }
            $before = Get-Field $slot 'before'; $end = Get-Field $slot 'end'
            $reads = @($before, (Get-Field $slot 'selected')) + (Get-List $slot 'samples') + @($end)
            $states = @(); $active = $false
            foreach ($read in $reads) {
                if ((Get-Field $read 'active') -eq $true) { $active = $true }
                $state = Get-Field $read 'state'
                $now = if ($state -is [string]) { $state } else { Get-Field $state 'name' }
                if ($now) { $now = "$now"; if ($now.Length -gt 40) { $now = $now.Substring(0, 40) }; if (!$states.Count -or $states[-1] -ne $now) { $states += $now } }
            }
            $projectiles = Get-List $slot 'projectiles'; $overlaps = Get-List $slot 'overlaps'; $shields = Get-List $slot 'shields'; $others = Get-List $slot 'others'
            $thrown = if ($projectiles.Count) { 'yes (' + (@($projectiles | Select-Object -First 2 | ForEach-Object { "$(Get-ShortName (Get-Field $_ 'name')), effect class $(Get-Field $_ 'effect'), exploded: $(if ((Get-Field $_ 'exploded') -eq $true) { 'yes' } else { 'no' })" }) -join '; ') + $(if ($projectiles.Count -gt 2) { "; and $($projectiles.Count - 2) more" }) + ')' } else { 'no' }
            $calls = Get-Field $slot 'calls'
            $counted = if ($calls) { @($calls.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" }) -join ', ' } else { '' }
            $lines += ('  slot {0} {1}: item {2}; count {3} -> {4} (limit {5}); projectile: {6}; effect actor: {7}; shield: {8}; active seen: {9}; states: {10}; dummy health {11} -> {12}{13}{14}' -f $index, (Get-Field $slot 'action'),
                (Get-ShortName (Get-Field $before 'item')), (Get-Field $before 'count'), (Get-Field $end 'count'), (Get-Field $before 'limit'), $thrown,
                $(if ($overlaps.Count) { "yes ($(Get-ShortName (Get-Field $overlaps[0] 'name'))$(if ($overlaps.Count -gt 1) { " and $($overlaps.Count - 1) more" }))" } else { 'no' }),
                $(if ($shields.Count) { "yes ($(Get-ShortName (Get-Field $shields[0] 'name')))" } else { 'no' }), $(if ($active) { 'yes' } else { 'no' }),
                $(if ($states.Count) { $states -join ' > ' } else { 'none read' }), (Get-Field $before 'dummy-health'), (Get-Field $end 'dummy-health'),
                $(if ($others.Count) { "; other new actors: $(@($others | Select-Object -First 3 | ForEach-Object { Get-ShortName $_ }) -join ', ')" } else { '' }), $(if ($counted) { "; calls: $counted" } else { '' }))
            $index++
        }
        if (!$index) { $lines += '  no slots in the result' }
    } catch { $lines += "  ${Name}: summary failed: $_" }
    return $lines
}
function Invoke-AbilityPass([string]$Name) {
    # One run of mod/probe/ability-check.js (three slots, 21.2 s by its own count), polled until it says done or
    # 45 s have passed, saved as feel-<Tag>-<Name>.json and summed up. $true when the probe was scheduled.
    $bridgeMark = Get-BridgeLineCount
    $begin = ''
    try { $begin = Invoke-GameFile 'mod/probe/ability-check.js' } catch { $begin = "script error: $_" }
    Say "${Name}: $(if ("$begin".Length -gt 300) { "$begin".Substring(0, 300) } else { $begin })"
    if ($begin -notmatch '"scheduled":true') { Say "${Name}: the ability check was not scheduled; nothing was pressed"; return $false }
    $state = ''
    $deadline = [datetime]::UtcNow.AddSeconds(45)
    do {
        Start-Sleep -Seconds 2
        try { $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';const t=global.probeAbility||{};return JSON.stringify({done:!!t.done,why:t.why||'',slots:(t.slots||[]).length,errors:(t.errors||[]).length});})();" } catch { $state = '' }
    } while ($state -notmatch '"done":true' -and (Test-GameAlive) -and [datetime]::UtcNow -lt $deadline)
    if ($state -notmatch '"done":true') { Say "${Name}: NOT DONE after 45 s ($state) - its timers may still press inputs" }
    $result = Get-GameObject 'global.probeAbility' @('done', 'why', 'ms', 'timers', 'stand', 'held', 'errors', 'events', 'events-dropped', 'slots') @{ slots = 3 }
    if ($result) { Save $Name $result }
    foreach ($line in (Get-AbilityLines $Name)) { Say $line }
    foreach ($line in (Get-BridgeLines $bridgeMark 'Server call from local|Local projectile event binding|Original projectile display' 30)) { Say "  bridge: $line" }
    return $true
}
function Send-KitSelect([string]$Config) {
    # mod/probe/kit-select.js with its choice written in front, the way Probe passes its configuration. The choice
    # is a number or a word the script knows ({index:3}, {restore:true}, {list:true}): a sponsor's name written
    # into a script text could be rewritten by the engine. Returns the reply text, or why there is none.
    $source = Get-Content -LiteralPath (Join-Path $root 'mod/probe/kit-select.js') -Raw
    $reply = ''
    try { $reply = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.kitSelectConfig=$Config;`n" + $source) } catch { $reply = "script error: $_" }
    if (!$reply) { return 'no reply' }
    return "$reply"
}
function Read-KitReport {
    # global.kitSelect.report() as a parsed object; $null when it did not arrive.
    $text = Get-GameValue '(global.kitSelect&&global.kitSelect.report?global.kitSelect.report():null)'
    if (!$text -or $text -eq 'null') { return $null }
    try { return ($text | ConvertFrom-Json) } catch { return $null }
}
function Wait-KitSelection([int]$Seconds = 15) {
    # Polls the selection once a second until it says complete or $Seconds have passed (at most 30 polls).
    # Returns the last report that arrived, or $null.
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    $last = $null; $tries = 0
    do {
        Start-Sleep -Milliseconds 1000
        $tries++
        $now = Read-KitReport
        if ($null -ne $now) { $last = $now; if ((Get-Field $now 'complete') -eq $true) { return $now } }
    } while ($tries -lt 30 -and [datetime]::UtcNow -lt $deadline -and (Test-GameAlive))
    return $last
}
function Get-KitSelectionLine($Report) {
    # One line from a selection report: what was asked for and how far it got.
    if ($null -eq $Report) { return 'no report arrived' }
    $yes = { param($v) if ($v -eq $true) { 'yes' } elseif ($v -eq $false) { 'no' } else { "$v" } }
    $bodies = @()
    $index = 0
    foreach ($body in (Get-List $Report 'bodies')) {
        $items = Get-List $body 'items'
        $items = @($items | ForEach-Object { "$(Get-ShortName (Get-Field $_ 'item-class')) $(Get-Field $_ 'count')" })
        $bodies += "body ${index}: $(if ($items.Count) { $items -join ', ' } else { 'no items' })"
        $index++
    }
    $errors = Get-List $Report 'stand-in-errors'
    return ('requested {0} (call: {1}); the player state names it: {2}; loading cleared: {3}; the stand-in initialized it: {4}; {5}; classes match the sponsor''s granted list: {6}; stand-in errors: {7}' -f
        (Get-Field $Report 'requested'), (Get-Field $Report 'call'), (& $yes (Get-Field $Report 'is-player-sponsor')), (& $yes (Get-Field $Report 'pending-cleared')),
        (& $yes (Get-Field $Report 'initialized-is-it')), $(if ($bodies.Count) { $bodies -join '; ' } else { 'bodies not read' }), (& $yes (Get-Field $Report 'classes-match')),
        $(if ($errors.Count) { $errors -join ' | ' } else { 'none' }))
}
function Get-KitSlotEffect($Slot) {
    # Why a slot of mod/probe/kit-abilities.js counts as having shown an effect, or '' when it does not. Counted:
    # an effect actor (overlap actor) or medic shield appeared, a tag came on the dummy, the dummy lost health or
    # armour, or the heal's own effect was counted on the body. An explosion alone, deployed actors of other
    # kinds and tags on the player's own body are listed per slot but not counted.
    if ($null -eq $Slot) { return '' }
    $why = @()
    if ((Get-List $Slot 'overlaps').Count) { $why += 'effect actor' }
    if ((Get-List $Slot 'shields').Count) { $why += 'shield' }
    $changes = Get-List $Slot 'tag-changes'
    if (@($changes | Where-Object { (Get-Field $_ 'side') -eq 'dummy' -and (Get-List $_ 'added').Count }).Count) { $why += 'tag on the dummy' }
    $before = Get-Field $Slot 'before'
    $reads = (Get-List $Slot 'samples') + @(Get-Field $Slot 'end')
    foreach ($key in 'dummy-health', 'dummy-armor') {
        $first = Get-Field $before $key
        if ($first -is [int] -or $first -is [long] -or $first -is [double] -or $first -is [decimal]) {
            $lower = @($reads | ForEach-Object { Get-Field $_ $key } | Where-Object { ($_ -is [int] -or $_ -is [long] -or $_ -is [double] -or $_ -is [decimal]) -and $_ -lt $first }).Count
            if ($lower) { $why += $(if ($key -eq 'dummy-health') { 'dummy lost health' } else { 'dummy lost armour' }) }
        }
    }
    # More of the heal's own effect than before the slot key: an effect already on the body when the slot began
    # (left by an earlier slot or kit) is not this slot's.
    $healBefore = Get-Field $before 'heal-effects'
    if (!($healBefore -is [int] -or $healBefore -is [long] -or $healBefore -is [double])) { $healBefore = 0 }
    $heal = @(@((Get-Field $Slot 'selected'), (Get-Field $Slot 'end')) | ForEach-Object { Get-Field $_ 'heal-effects' } | Where-Object { ($_ -is [int] -or $_ -is [long] -or $_ -is [double]) -and $_ -gt $healBefore }).Count
    if ($heal) { $why += 'heal effect' }
    return ($why -join ', ')
}
function Get-KitAbilityLines([string]$Name) {
    # A saved result of mod/probe/kit-abilities.js as a few lines: where the body stood, then per slot the item and
    # its ability, the charges, each projectile (exploded or not, by event or by flag, its effect class), the effect
    # actors, the classes of every new actor, the tags that came and went on the body and on the dummy, whether the
    # ability was seen active, the state names in the order read, the dummy's health and whether an effect showed.
    $data = Read-Saved $Name
    if ($null -eq $data) { return @("  ${Name}: no readable result") }
    $lines = @()
    try {
        $stand = Get-Field $data 'stand'
        $errors = Get-List $data 'errors'; $events = Get-List $data 'events'; $held = Get-List $data 'held'; $missing = Get-List $data 'notFetched'
        $listeners = Get-Field $data 'listeners'
        $tags = @($events | ForEach-Object { Get-Field $_ 'tag' } | Where-Object { $_ } | Select-Object -Unique | Select-Object -First 6)
        $lines += ('  {0}: {1} after {2} ms; {3} cm from the dummy, view {4} degrees off it; events {5}{6}; errors {7}{8}; inputs left held: {9}; projectile listeners added {10}, removed {11}, left on destroyed ones {12}, on pending-kill ones {13}{14}{15}{16}' -f $Name,
            $(if (Get-Field $data 'done') { "ended ($(Get-Field $data 'why'))" } else { 'NOT FINISHED' }), (Get-Field $data 'ms'), (Get-Field $stand 'distance'), (Get-Field $stand 'yaw-off'),
            $events.Count, $(if ($tags.Count) { ' (' + ($tags -join ', ') + ')' } else { '' }), $errors.Count, $(if ($errors.Count) { ' (first: ' + "$($errors[0])" + ')' } else { '' }),
            $(if ($held.Count) { $held -join ', ' } else { 'none' }), (Get-Field $listeners 'added'), (Get-Field $listeners 'removed'), (Get-Field $listeners 'left-on-destroyed'), (Get-Field $listeners 'left-on-pending-kill'),
            $(if ((Get-List $listeners 'not-removed').Count) { '; NOT REMOVED: ' + ((Get-List $listeners 'not-removed') -join ' | ') } else { '' }),
            $(if (Get-Field $data 'body-now') { "; the body changed to $(Get-Field $data 'body-now')" } else { '' }), $(if ($missing.Count) { '; NOT FETCHED: ' + ($missing -join ', ') } else { '' }))
        $roles = Get-Field $data 'roles'
        if ($roles) {
            # Role as read, and in brackets GetLocalRole() where it differs or the plain read failed.
            $role = { param($k) $a = Get-Field $roles $k; $b = Get-Field $roles "$k-local"; if ($null -ne $b -and "$b" -ne "$a") { "$a (local $b)" } else { "$a" } }
            $lines += ('    roles: body {0}, its avatar state {1}, player state {2}, controller {3}; avatar states {4}' -f (& $role 'pawn'), (& $role 'avatar'), (& $role 'player-state'), (& $role 'controller'), (Get-Field $roles 'avatar-states'))
        }
        $index = 0
        foreach ($slot in (Get-List $data 'slots')) {
            if ($null -eq $slot) { $lines += "    slot ${index}: not fetched"; $index++; continue }
            $before = Get-Field $slot 'before'; $end = Get-Field $slot 'end'
            $reads = @($before, (Get-Field $slot 'selected')) + (Get-List $slot 'samples') + @($end)
            $states = @(); $active = $false
            foreach ($read in $reads) {
                if ((Get-Field $read 'active') -eq $true) { $active = $true }
                $state = Get-Field $read 'state'
                $now = if ($state -is [string]) { $state } else { Get-Field $state 'name' }
                if ($now) { $now = "$now"; if ($now.Length -gt 40) { $now = $now.Substring(0, 40) }; if (!$states.Count -or $states[-1] -ne $now) { $states += $now } }
            }
            $what = Get-Field $slot 'what'; $charges = Get-Field $slot 'charges'
            $chain = Get-List $what 'ability-chain'
            $chain = @($chain | Select-Object -First 3)
            $projectiles = Get-List $slot 'projectiles'
            $overlaps = Get-List $slot 'overlaps'; $shields = Get-List $slot 'shields'
            $classes = Get-Field $slot 'new-classes'
            # The classes of every actor that appeared in this slot (the census, plus the effect actors and shields
            # by their names), for "did the effect class a projectile names appear".
            $appeared = @()
            if ($classes) { $appeared += @($classes.PSObject.Properties | ForEach-Object { $_.Name }) }
            $appeared += @(@($overlaps) + @($shields) | ForEach-Object { ("$(Get-Field $_ 'name')" -replace '^\[', '' -replace ' - .*$', '') -replace '_\d+\]?$', '' })
            $classesFull = (Get-Field $slot 'new-classes-dropped') -gt 0
            $leftAt = Get-Field $slot 'left-at'
            $leftKnown = $leftAt -is [int] -or $leftAt -is [long] -or $leftAt -is [double]
            # Per projectile (at most 12 are recorded): exploded and how that was seen; whether the explosion event
            # came and how many ms after the left press; the effect class it names and whether an actor of that
            # class appeared in the slot; destroyed; the largest distance between actor and movement position.
            $thrown = if ($projectiles.Count) { (@($projectiles | ForEach-Object {
                    $by = Get-Field $_ 'exploded-by'; $eventAt = Get-Field $_ 'event-at'
                    $eventText = if ($null -ne $eventAt) { "event yes$(if ($leftKnown) { ' +' + ($eventAt - $leftAt) + ' ms after left' })" } else { 'event no' }
                    $effectClass = "$(Get-Field $_ 'effect')"
                    $effectText = if ($effectClass -and $effectClass -ne 'none' -and $effectClass -notlike 'unreadable*') { "effect $effectClass appeared: $(if ($appeared -contains $effectClass) { 'yes' } elseif ($classesFull) { 'not among the classes listed' } else { 'no' })" } else { "effect $(if ($effectClass) { $effectClass } else { 'not read' })" }
                    $drift = Get-Field $_ 'drift-max'
                    "$(Get-ShortName (Get-Field $_ 'name')) exploded $(if ((Get-Field $_ 'exploded') -eq $true) { "yes ($by)" } else { 'no' }), $eventText, $effectText$(if ($null -ne (Get-Field $_ 'destroyed-at')) { ', destroyed' })$(if ($null -ne $drift) { ", drift $drift cm" })" }) -join '; ') +
                $(if (Get-Field $slot 'projectiles-dropped') { "; and $(Get-Field $slot 'projectiles-dropped') more not recorded" }) } else { 'none' }
            $setup = Get-Field $slot 'setup'
            $setupText = ''
            if ($null -ne $setup -and !($setup -is [string])) {
                $defaults = Get-Field $setup 'projectile-defaults'
                $yesNo = { param($v) if ($v -is [bool]) { if ($v) { 'yes' } else { 'no' } } elseif ($null -eq $v) { 'not read' } else { "$v" } }
                $setupText = "; set-up: takes a charge $(& $yesNo (Get-Field $setup 'consumes'))$(if (Get-Field $setup 'projectile-class') { ", throws $(Get-Field $setup 'projectile-class')$(if ($defaults) { " (effect $(Get-Field $defaults 'effect'), fuse $(Get-Field $defaults 'fuse'), without rotation $(& $yesNo (Get-Field $defaults 'without-rotation')), mesh rotation $(& $yesNo (Get-Field $defaults 'mesh-rotation')))" })" })$(if (Get-Field $setup 'placed') { ", places $(Get-Field $setup 'placed')" })$(if (Get-Field $setup 'placement-target') { ", target $(Get-Field $setup 'placement-target')" })"
            } elseif ($setup) { $setupText = "; set-up: $setup" }
            $classText = if ($classes) { @($classes.PSObject.Properties | Select-Object -First 8 | ForEach-Object { "$($_.Name) x$($_.Value)" }) } else { @() }
            $classCount = if ($classes) { @($classes.PSObject.Properties).Count } else { 0 }
            $tagText = @()
            $allChanges = Get-List $slot 'tag-changes'
            foreach ($side in 'self', 'dummy') {
                $changes = @($allChanges | Where-Object { (Get-Field $_ 'side') -eq $side })
                $came = @($changes | ForEach-Object { Get-List $_ 'added' } | ForEach-Object { $_ } | Select-Object -Unique | Select-Object -First 6)
                $went = @($changes | ForEach-Object { Get-List $_ 'removed' } | ForEach-Object { $_ } | Select-Object -Unique | Select-Object -First 6)
                $tagText += "tags on $(if ($side -eq 'self') { 'self' } else { 'the dummy' }): $(if ($came.Count -or $went.Count) { "came $(if ($came.Count) { $came -join ', ' } else { 'none' }); went $(if ($went.Count) { $went -join ', ' } else { 'none' })" } else { 'no change' })"
            }
            $calls = Get-Field $slot 'calls'
            $counted = if ($calls) { @($calls.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" }) -join ', ' } else { '' }
            $effect = Get-KitSlotEffect $slot
            $lines += ('    slot {0} {1}: item {2} (ability {3}{4}){22}; charges {5} -> {6} -> {7} -> {8} (cost {9}, limit {10}); projectiles: {11}; effect actor: {12}; shield: {13}; new actor classes: {14}; {15}; activation seen: {16}; states: {17}; dummy health {18} -> {19}{20}; effect: {21}' -f $index, (Get-Field $slot 'action'),
                (Get-ShortName (Get-Field $what 'item-class')), (Get-ShortName (Get-Field $what 'ability-class')), $(if ($chain.Count) { ', script classes ' + ($chain -join ' > ') } else { '' }),
                (Get-Field $charges 'before'), (Get-Field $charges 'after-key'), (Get-Field $charges 'after-taps'), (Get-Field $charges 'end'), (Get-Field $charges 'stack-cost'), (Get-Field $before 'limit'),
                $thrown, $(if ($overlaps.Count) { "yes ($(Get-ShortName (Get-Field $overlaps[0] 'name'))$(if ($overlaps.Count -gt 1) { " and $($overlaps.Count - 1) more" }))" } else { 'no' }),
                $(if ($shields.Count) { "yes ($(Get-ShortName (Get-Field $shields[0] 'name')))" } else { 'no' }),
                $(if ($classCount) { ($classText -join ', ') + $(if ($classCount -gt 8) { " and $($classCount - 8) more classes" }) } else { 'none' }),
                ($tagText -join '; '), $(if ($active) { 'yes' } else { 'no' }), $(if ($states.Count) { $states -join ' > ' } else { 'none read' }),
                (Get-Field $before 'dummy-health'), (Get-Field $end 'dummy-health'), $(if ($counted) { "; calls: $counted" } else { '' }), $(if ($effect) { "yes ($effect)" } else { 'none seen' }), $setupText)
            $index++
        }
        if (!$index) { $lines += '    no slots in the result' }
    } catch { $lines += "  ${Name}: summary failed: $_" }
    return $lines
}
function Invoke-KitAbilityPass([string]$Name) {
    # One run of mod/probe/kit-abilities.js (three slots, 21.2 s by its own count), polled until it says done or
    # 45 s have passed (then stopped through its own stop handle), saved as feel-<Tag>-<Name>.json and summed up.
    # Returns 'done', 'not done', 'not started', 'inputs held' (an input could not be released) or 'no result'.
    $begin = ''
    try { $begin = Invoke-GameFile 'mod/probe/kit-abilities.js' } catch { $begin = "script error: $_" }
    Say "  ${Name}: $(if ("$begin".Length -gt 300) { "$begin".Substring(0, 300) } else { $begin })"
    if ($begin -notmatch '"scheduled":true') { Say "  ${Name}: the kit ability check was not scheduled; nothing was pressed"; return 'not started' }
    $state = ''; $tries = 0
    $deadline = [datetime]::UtcNow.AddSeconds(45)
    do {
        Start-Sleep -Seconds 2
        $tries++
        try { $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';const t=global.probeKit||{};return JSON.stringify({done:!!t.done,why:t.why||'',slots:(t.slots||[]).length,errors:(t.errors||[]).length});})();" } catch { $state = '' }
    } while ($state -notmatch '"done":true' -and $tries -lt 30 -and (Test-GameAlive) -and [datetime]::UtcNow -lt $deadline)
    $done = $state -match '"done":true'
    if (!$done) {
        Say "  ${Name}: NOT DONE after 45 s ($state) - its timers may still press inputs"
        # The probe's own full stop (inputs released, counters and listeners off, timers cleared), from here.
        $stopped = ''
        try { $stopped = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const t=global.probeKit;if(!t||typeof t.stop!=='function')return JSON.stringify({stopped:false,error:'no stop handle'});return JSON.stringify({stopped:t.stop('stopped by the runner after 45 s'),held:t.held});}catch(e){return JSON.stringify({stopped:false,error:String(e).slice(0,160)});}})();" } catch { $stopped = "script error: $_" }
        Say "  ${Name}: stop asked for: $stopped"
    }
    $result = Get-GameObject 'global.probeKit' @('done', 'why', 'ms', 'timers', 'stand', 'roles', 'held', 'errors', 'events', 'events-dropped', 'listeners', 'body-now', 'slots') @{ slots = 3 }
    if ($result) { Save $Name $result }
    foreach ($line in (Get-KitAbilityLines $Name)) { Say $line }
    # An input the probe could not release stays down in the game: no further kit may be walked on top of it.
    $saved = Read-Saved $Name
    if ($null -eq $saved) { return 'no result' }
    if ((Get-List $saved 'held').Count -or "$(Get-Field $saved 'why')" -eq 'an input could not be released') { return 'inputs held' }
    if ($done) { return 'done' }
    return 'not done'
}
function Invoke-KitWalk([string]$Pass = 'asis', [switch]$CandidateReport, [string]$Only = '', [scriptblock]$OnKit = $null) {
    # The 'kits' and 'kitsfix' stages: every sponsor kit (or those -Kits names) selected in turn through the range's
    # own sponsor request, each walked by mod/probe/kit-abilities.js, then the starting sponsor selected again. A
    # selection that is not complete after 15 s is recorded with what was missing and the walk goes on; a probe that
    # is not done after 45 s is stopped through its own stop handle and ends the walk, and so does a probe that could
    # not release an input or whose result could not be read. With -CandidateReport the report of the explosion-actor
    # candidate (global.localExplosionActors) is printed and saved after each kit. The bridge's server-call census is
    # switched on first: it logs each absorbed server function the first time it is seen, and keeps the later calls
    # as counts that it prints only when the range is left (tools/LocalServerCalls.h 38-48, 80-89). So per kit this
    # can show which server functions were first absorbed during that kit, not how often each was called.
    # -OnKit (the 'presentation' stage): called as & $OnKit 'before' <short name> before a kit's selection, and as
    # & $OnKit 'after' <short name> when the next kit begins or, for the last one, before the starting sponsor is
    # selected again. Whatever it prints goes nowhere; a failure in it is said and the walk goes on.
    $pass = $Pass -replace '[^A-Za-z0-9_-]', ''
    if (!$pass) { $pass = 'asis' }
    $censusMark = Get-BridgeLineCount
    Send-BridgeCommand 'servercalls'
    Start-Sleep -Seconds 1
    foreach ($line in (Get-BridgeLines $censusMark 'Server call census' 6)) { Say "  bridge: $line" }
    $listed = Send-KitSelect '{list:true}'
    $data = $null
    if (Test-Json $listed) { $data = $listed | ConvertFrom-Json; Save "kit-$pass-sponsors" $listed }
    $first = Get-Field $data 'first'
    $sponsors = Get-List $first 'sponsors'
    $sponsors = @($sponsors | Where-Object { $null -ne (Get-Field $_ 'asset') })
    if ($null -eq $data -or (Get-Field $data 'error') -or !$sponsors.Count) {
        Say "kits ($pass): the sponsor list could not be read; nothing was selected: $(if ("$listed".Length -gt 300) { "$listed".Substring(0, 300) } else { $listed })"
        return
    }
    $start = Get-Field $first 'start'
    $random = Get-Field $first 'random'
    Say ("kits ($pass): {0} sponsors in the game state list: {1}; the game mode's random selection: {2}; the session started with {3}" -f $sponsors.Count,
        (@($sponsors | ForEach-Object { "$(Get-Field $_ 'asset') ($(Get-Field $_ 'display'))" }) -join ', '),
        $(if ($random -is [string]) { $random } elseif ($null -eq $random) { 'not read' } else { @($random) -join ', ' }), $(if ($start) { $start } else { 'no sponsor' }))
    # Which sponsors, in which order. With -Kits: those whose asset name contains a fragment (any case), in the order
    # the fragments are given (a fragment that matches several takes them in the game state's order; each sponsor
    # once). Without: the known ground first (Soldier, Guardian, AreaControl), then the others in the game state's order.
    # -Only (a stage's own list) goes before -Kits (the run's list).
    $fragments = @("$(if ($Only) { $Only } else { $Kits })" -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    $explicit = $fragments.Count -gt 0
    if (!$explicit) { $fragments = @('Soldier', 'Guardian', 'AreaControl') }
    $wanted = @(); $taken = @{}
    foreach ($fragment in $fragments) {
        $hits = @($sponsors | Where-Object { "$(Get-Field $_ 'asset')" -like "*$fragment*" })
        if (!$hits.Count -and $explicit) { Say "kits ($pass): no sponsor matches '$fragment'" }
        foreach ($hit in $hits) { $key = "$(Get-Field $hit 'index')"; if (!$taken.ContainsKey($key)) { $taken[$key] = $true; $wanted += $hit } }
    }
    if (!$explicit) { foreach ($sponsor in $sponsors) { $key = "$(Get-Field $sponsor 'index')"; if (!$taken.ContainsKey($key)) { $taken[$key] = $true; $wanted += $sponsor } } }
    Say "kits ($pass): order: $(@($wanted | ForEach-Object { "$(Get-Field $_ 'asset')" -replace '^Sponsor_', '' }) -join ', ')"
    $walked = @(); $skipped = @(); $effects = 0; $slotsSeen = 0
    $kitOpen = ''
    try {
        foreach ($sponsor in $wanted) {
            if (!(Test-GameAlive)) { Say "kits ($pass): the game ended; the walk stops"; break }
            $asset = "$(Get-Field $sponsor 'asset')"; $index = [int](Get-Field $sponsor 'index')
            $short = $asset -replace '^Sponsor_', ''
            $name = "kit-$pass-$($asset -replace '[^A-Za-z0-9_-]', '')"
            if ($OnKit) {
                if ($kitOpen) { try { $null = & $OnKit 'after' $kitOpen } catch { Say "kits ($pass): the step after $kitOpen failed: $_" } }
                $kitOpen = $short
                try { $null = & $OnKit 'before' $short } catch { Say "kits ($pass): the step before $short failed: $_" }
            }
            $mark = Get-BridgeLineCount
            Say "kit ${short} ($pass): selecting $asset (index $index)"
            $reply = Send-KitSelect "{index:$index}"
            $asked = $null
            if (Test-Json $reply) { $asked = $reply | ConvertFrom-Json }
            if ($null -eq $asked -or (Get-Field $asked 'error') -or "$(Get-Field $asked 'requested')" -ne $asset) {
                Say "kit ${short} ($pass): selection REFUSED or not the one asked for: $(if ("$reply".Length -gt 300) { "$reply".Substring(0, 300) } else { $reply })"
                $skipped += "$short (selection refused)"; continue
            }
            $report = Wait-KitSelection 15
            if ($null -ne $report) { Save "$name-select" ($report | ConvertTo-Json -Depth 12 -Compress) }
            if ((Get-Field $report 'complete') -ne $true) {
                $missing = Get-List $report 'missing'
                Say "kit ${short} ($pass): selection NOT COMPLETE after 15 s - missing: $(if ($missing.Count) { $missing -join '; ' } elseif ($null -eq $report) { 'no report arrived' } else { 'nothing named' }); nothing pressed for this kit, the walk goes on"
                Say "  selection: $(Get-KitSelectionLine $report)"
                $skipped += "$short (selection timed out)"; continue
            }
            Say "  selection: $(Get-KitSelectionLine $report)"
            $status = Invoke-KitAbilityPass $name
            if ($CandidateReport) {
                # What the candidate did during this kit (its counters run on from the install, they are not reset).
                $report = Get-GameValue "(global.localExplosionActors?global.localExplosionActors.report():null)"
                if ($report -and $report -ne 'null') { Save "$name-candidate" $report }
                Say "  explosion-actor candidate after ${short}: $(if (!$report) { 'no report arrived' } elseif ("$report".Length -gt 500) { "$report".Substring(0, 500) } else { $report })"
            }
            $saved = Read-Saved $name
            $shown = 0; $count = 0
            foreach ($slot in (Get-List $saved 'slots')) { $count++; if (Get-KitSlotEffect $slot) { $shown++ } }
            $newCalls = @(Get-BridgeLines $mark 'Server call from local' 30)
            Say "  server calls first absorbed during this kit: $(if ($newCalls.Count) { @($newCalls | ForEach-Object { if ($_ -match ': (\S+) flags=') { $Matches[1] } else { $_ } }) -join ', ' } else { 'none new' })"
            foreach ($line in (Get-BridgeLines $mark 'Local projectile event binding|Original projectile display' 12)) { Say "  bridge: $line" }
            if ($status -eq 'not started') { $skipped += "$short (probe did not start)"; continue }
            $walked += "$short $shown/$count"; $effects += $shown; $slotsSeen += $count
            if ($status -eq 'inputs held') { $heldList = Get-List $saved 'held'; Say "kits ($pass): the walk stops after $short because its probe could not release an input ($($heldList -join ', '))"; $skipped += "the rest (an input could not be released)"; break }
            if ($status -eq 'no result') { Say "kits ($pass): the walk stops after $short because its result could not be read (whether an input is still held is not known)"; $skipped += "the rest (a result could not be read)"; break }
            if ($status -ne 'done') { Say "kits ($pass): the walk stops after $short because its probe did not finish"; $skipped += "the rest (a probe did not finish)"; break }
            if (Get-Field $saved 'body-now') { Say "kits ($pass): the possessed body changed during $short; the next kits start from the body then possessed (see their distance to the dummy)" }
        }
    } finally {
        if ($OnKit -and $kitOpen) { try { $null = & $OnKit 'after' $kitOpen } catch { Say "kits ($pass): the step after $kitOpen failed: $_" } }
        # Whatever happened above: the sponsor the session started with, selected again the same way.
        $back = 'not tried (no starting sponsor recorded)'
        if ($start) {
            $reply = Send-KitSelect '{restore:true}'
            if ((Test-Json $reply) -and !(Get-Field ($reply | ConvertFrom-Json) 'error')) {
                $report = Wait-KitSelection 15
                if ($null -ne $report) { Save "kit-$pass-restore" ($report | ConvertTo-Json -Depth 12 -Compress) }
                $back = if ((Get-Field $report 'complete') -eq $true -and "$(Get-Field $report 'requested')" -eq "$start") { 'yes' } else { "NOT COMPLETE after 15 s ($(if ($null -eq $report) { 'no report arrived' } else { (Get-List $report 'missing') -join '; ' }))" }
            } else { $back = "REFUSED: $(if ("$reply".Length -gt 200) { "$reply".Substring(0, 200) } else { $reply })" }
        }
        Say "kits ($pass): starting sponsor $start put back: $back"
        Say ("kits ($pass): walked {0} of {1}: {2}; slots with an effect: {3} of {4}{5} (counted: an effect actor or shield appeared, a tag came on the dummy, the dummy lost health or armour, or the heal effect was counted)" -f
            $walked.Count, $wanted.Count, $(if ($walked.Count) { $walked -join ', ' } else { 'none' }), $effects, $slotsSeen, $(if ($skipped.Count) { '; not walked: ' + ($skipped -join ', ') } else { '' }))
    }
}
function ConvertTo-CensusLabel([string]$Text) {
    # A phase label as mod/probe/presentation-census.js takes it: lower-case letters, digits and hyphens, at most
    # 40 characters (a reflected name written into a script text would be rewritten by the engine).
    $label = ("$Text".ToLower() -replace '[^a-z0-9-]', '')
    if ($label.Length -gt 40) { $label = $label.Substring(0, 40) }
    if (!$label) { return 'phase' }
    return $label
}
function Get-CensusWords([string]$Label) {
    # Plain words for an entry point label of mod/probe/presentation-census.js (the game's names are in its header).
    switch ($Label) {
        'audio-play-sound' { return 'game sound on an emitter' }
        'audio-play-sound-local-pawn' { return 'game sound for the local body' }
        'audio-play-sound-to-viewer' { return 'sound for one viewer (an empty function in this client)' }
        'audio-play-sound-to-team' { return 'sound for a team' }
        'audio-play-local-sound' { return 'local sound' }
        'audio-post-global-sound' { return 'global sound (an empty function in this client)' }
        'audio-stop-one-shot' { return 'stop of a one-shot sound' }
        'audio-play-looping-sound' { return 'looping sound started' }
        'audio-play-local-looping-sound' { return 'local looping sound started' }
        'audio-update-looping-sound' { return 'looping sound moved along (counted only)' }
        'audio-update-local-looping-sound' { return 'local looping sound moved along (counted only)' }
        'audio-stop-looping-sound' { return 'looping sound stopped' }
        'audio-stop-local-looping-sound' { return 'local looping sound stopped' }
        'audio-ui-sound' { return 'interface sound' }
        'audio-set-gameplay-state' { return 'audio state for the round phase' }
        'audio-set-match-state' { return 'audio state for the match' }
        'audio-player-voice' { return 'player voice line' }
        'audio-generic-voice' { return 'voice line' }
        'audio-generic-voice-by-tag' { return 'voice line by tag' }
        'audio-voice-locally' { return 'voice line for the local body' }
        'audio-voice-to-team' { return 'team voice line (an empty function in this client)' }
        'audio-voice-globally' { return 'voice line for all (an empty function in this client)' }
        'script-play-ak-event' { return 'sound event on an actor' }
        'script-play-delayed-ak-event' { return 'delayed sound event on an actor' }
        'ak-post-event' { return 'Wwise event on an actor' }
        'ak-post-event-at-location' { return 'Wwise event at a place' }
        'ak-spawn-component-at-location' { return 'Wwise sound component placed in the world' }
        'ak-stop-actor' { return 'Wwise stop of an actor''s sounds' }
        'ak-set-state' { return 'Wwise state set' }
        'ak-event-post-on-component' { return 'Wwise event on a sound component' }
        'ak-component-post-event' { return 'Wwise event from a sound component' }
        'vision-play-sound' { return 'vision manager sound by name' }
        'vision-play-instant-sound' { return 'vision manager sound event' }
        'vision-play-instant-to-viewer' { return 'vision manager sound event for one viewer' }
        'vision-play-local-sound-first-person' { return 'vision manager local sound, first person' }
        'vision-play-local-sound-third-person' { return 'vision manager local sound, third person' }
        'vision-play-instant-local-sound' { return 'vision manager local sound event' }
        'vision-start-looping-sound' { return 'vision manager looping sound started' }
        'vision-start-local-looping-first-person' { return 'vision manager local looping sound started, first person' }
        'vision-start-local-looping-third-person' { return 'vision manager local looping sound started, third person' }
        'vision-stop-looping-sound' { return 'vision manager looping sound stopped' }
        'vision-stop-one-shot' { return 'vision manager one-shot sound stopped' }
        'spectre-audio-player-voice' { return 'player voice event (native)' }
        'spectre-audio-generic-voice' { return 'voice event (native)' }
        'spectre-audio-generic-voice-by-tag' { return 'voice event by tag (native)' }
        'spectre-audio-generic-voice-params-by-tag' { return 'voice event by tag with settings (native)' }
        'spectre-audio-state' { return 'audio state set (native)' }
        'anim-montage-play' { return 'montage played on a body' }
        'item-montage-play' { return 'montage played on an item' }
        'widget-play-animation' { return 'interface animation' }
        'widget-play-animation-forward' { return 'interface animation forward' }
        'widget-play-animation-reverse' { return 'interface animation backward' }
        'pawn-hit-reaction' { return 'hit reaction on a body' }
        'fx-spawn-system-at-location' { return 'particle effect at a place' }
        'fx-spawn-system-attached' { return 'particle effect attached to something' }
        'fx-spawn-emitter-at-location' { return 'old-style particle emitter at a place' }
        'cue-execute' { return 'gameplay cue executed' }
        'cue-add-local' { return 'local gameplay cue added' }
        'cue-remove-local' { return 'local gameplay cue removed' }
    }
    return $Label
}
function Start-CensusPhase([string]$Label) {
    # global.presentationCensus.mark(label). Returns the label the census gave the phase (one used before gets
    # -2, -3 ...), or '' when it did not take it. The open phase is kept in $script:censusOpen.
    $label = ConvertTo-CensusLabel $Label
    $reply = ''
    try { $reply = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.presentationCensus;if(!s||!s.active)return JSON.stringify({marked:false,error:'no active census'});return JSON.stringify(s.mark('$label'));}catch(e){return JSON.stringify({marked:false,error:String(e).slice(0,160)});}})();" } catch { $reply = "script error: $_" }
    if ("$reply" -match '^\{"marked":true,"phase":"([a-z0-9-]+)"') { $script:censusOpen = $Matches[1]; return $script:censusOpen }
    Say "census: phase $label NOT MARKED: $(if (!$reply) { 'no reply' } elseif ("$reply".Length -gt 200) { "$reply".Substring(0, 200) } else { $reply })"
    return ''
}
function Get-CensusPart([string]$Kind, [string]$Phase, [int]$From) {
    # One part (at most 100 rows) of a phase, as a parsed object; $null when it did not arrive whole.
    $text = Get-GameValue "(global.presentationCensus?global.presentationCensus.page('$Kind','$Phase',$From,100):null)"
    if (!$text -or $text -eq 'null') { return $null }
    try { return ($text | ConvertFrom-Json) } catch { return $null }
}
function Get-CensusLines([string]$Phase, $Data) {
    # A saved phase of the census as lines: what was asked how often, then one line per distinct entry point, event
    # and owner with its count, in the order first asked (at most 40 lines).
    $summary = Get-Field $Data 'summary'
    $tally = Get-List $Data 'tally'; $missing = Get-List $Data 'notFetched'
    $calls = Get-Field $summary 'calls'
    $lines = @()
    $notFetched = if ($missing.Count) { '; NOT FETCHED: ' + ($missing -join ', ') } else { '' }
    if ($null -eq $summary) { return @("census ${Phase}: no summary arrived$notFetched") }
    if ($calls -eq 0) { return @("census ${Phase}: nothing was asked to play through any watched entry point$notFetched") }
    $lines += ('census {0}: {1} calls asked to play; {2} records kept{3}; {4} distinct{5}{6}' -f $Phase, $calls, (Get-Field $summary 'records'),
        $(if ((Get-Field $summary 'dropped') -gt 0) { ", $(Get-Field $summary 'dropped') NOT KEPT (the census keeps 600 records in all)" } else { '' }),
        (Get-Field $summary 'distinct'), $(if ((Get-Field $summary 'tally-dropped') -gt 0) { " (and $(Get-Field $summary 'tally-dropped') calls beyond the 400 distinct rows a phase keeps)" } else { '' }), $notFetched)
    $shown = 0
    foreach ($row in $tally) {
        if ($shown -ge 40) { break }
        $back = Get-List $row 'returned'
        $lines += ('    {0} x {1}: {2}, from {3}; came back: {4}' -f (Get-Field $row 'count'), (Get-CensusWords "$(Get-Field $row 'entry')"), (Get-Field $row 'event'), (Get-Field $row 'owner'),
            $(if ($back.Count) { $back -join ' / ' } else { 'not known' }))
        $shown++
    }
    if ($tally.Count -gt $shown) { $lines += "    and $($tally.Count - $shown) more distinct calls in feel-$Tag-census-$Phase.json" }
    return $lines
}
function Save-CensusPhase([string]$Phase) {
    # A phase's records and tally, fetched in parts, saved together as feel-<Tag>-census-<phase>.json and printed.
    # A part that does not arrive is named under notFetched; what arrived is still saved.
    $records = @(); $tally = @(); $summary = $null; $missing = @()
    foreach ($kind in 'records', 'tally') {
        $from = 0; $page = 0; $items = @()
        do {
            $part = Get-CensusPart $kind $Phase $from
            $partError = Get-Field $part 'error'
            if ($null -eq $part -or $partError) { $missing += "$kind from $from$(if ($partError) { " ($partError)" })"; break }
            $summary = Get-Field $part 'phase'
            $list = Get-List $part 'items'
            $items += $list
            $total = Get-Field $part 'total'; $next = Get-Field $part 'next'
            if (!($total -is [int] -or $total -is [long]) -or !($next -is [int] -or $next -is [long]) -or $next -le $from) { break }
            $from = [int]$next; $page++
        } while ($from -lt $total -and $page -lt 12)
        if ($kind -eq 'records') { $records = $items } else { $tally = $items }
    }
    $data = [ordered]@{ phase = $Phase; summary = $summary; records = @($records); tally = @($tally); notFetched = @($missing) }
    $json = ConvertTo-Json -InputObject $data -Depth 8 -Compress
    Save "$(if ($script:censusPrefix) { $script:censusPrefix } else { 'census' })-$Phase" $json
    $saved = $null
    try { $saved = $json | ConvertFrom-Json } catch { }
    foreach ($line in (Get-CensusLines $Phase $saved)) { Say $line }
}
function Close-CensusPhase([string]$Phase, [string]$Next) {
    # The next phase is marked first, so that nothing the game asks for while this one is fetched is counted in it.
    $opened = Start-CensusPhase $Next
    Save-CensusPhase $Phase
    return $opened
}
function Wait-CensusDummy([int]$Seconds = 8) {
    # Until a range dummy with health above zero stands (the range replaces a dead one 1.5 s later,
    # mod/restore-local-dummy-lifecycle.js), read once a second. Returns one line.
    $expression = "(()=>{const d=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectrePlayerPawn).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));if(!d)return -1;return Math.round(d.AvatarState.getHealth());})()"
    $last = 'not read'
    for ($i = 0; $i -lt $Seconds; $i++) {
        $value = Get-GameValue $expression
        if ("$value" -match '^-?\d+$') {
            $last = [int]$value
            if ($last -gt 0) { return "census respawn: a dummy stands with health $last (after $i s of waiting)" }
        }
        if (!(Test-GameAlive)) { break }
        Start-Sleep -Seconds 1
    }
    return "census respawn: NO LIVING DUMMY after $Seconds s (last read: $(if ("$last" -eq '-1') { 'no dummy' } else { $last }))"
}
function Invoke-PresentationCensus {
    # The 'presentation' stage: mod/probe/presentation-census.js installed, the bridge's cue census switched on
    # (tools/LocalDiagnostics.h 164-227: the next 48 cue requests from applied effects and 96 cues handed to their
    # presentation), then named phases, each marked before it begins and fetched once the next one is marked:
    #   stand            2 s of standing still
    #   pistol           six body shots at the dummy as 'hitsetup' fires them (armour hits, body hits, the kill)
    #   respawn          until the range's new dummy stands (at most 8 s)
    #   reload           a reload, as the 'reload' stage presses it
    #   kit-soldier, kit-guardian, kit-areacontrol
    #                    the three kits walked by Invoke-KitWalk with the label 'census'
    #   after-kit-areacontrol
    #                    the starting sponsor selected again
    # (the short pauses in between are phases of their own, counted in the report and not saved). Each saved phase
    # is feel-<Tag>-census-<phase>.json. At the end: the bridge's cue census lines, the census's report
    # (feel-<Tag>-census-report.json) and its removal, whatever happened above.
    $script:censusOpen = ''
    # A census in a later range entry of the same run saves under census2-..., census3-..., so none overwrites another
    # (the entries are counted by the leaves before them).
    $script:censusPrefix = if ([int]$script:leaves -ge 1) { "census$([int]$script:leaves + 1)" } else { 'census' }
    $install = ''
    try { $install = Invoke-GameFile 'mod/probe/presentation-census.js' } catch { $install = "script error: $_" }
    $reply = $null
    if (Test-Json $install) { Save "$($script:censusPrefix)-install" $install; $reply = $install | ConvertFrom-Json }
    $cueMark = Get-BridgeLineCount
    $cueSent = $false
    try {
        if ((Get-Field $reply 'installed') -ne $true) { Say "census: NOT INSTALLED - nothing was walked: $(if (!$install) { 'no reply' } elseif ("$install".Length -gt 400) { "$install".Substring(0, 400) } else { $install })"; return }
        $entries = Get-Field $reply 'entries'
        $off = @()
        if ($entries) { $off = @($entries.PSObject.Properties | Where-Object { "$($_.Value)" -notlike 'wrapped*' } | ForEach-Object { "$($_.Name) ($($_.Value))" }) }
        Say "census: installed; $(Get-Field $reply 'watched') entry points watched$(if ($off.Count) { '; not watched: ' + ($off -join '; ') })"
        $unreachable = Get-List $reply 'not-reachable'
        if ($unreachable.Count) { Say "census: not reachable from a script sent into the range: $(@($unreachable | ForEach-Object { "$(Get-Field $_ 'label') ($(Get-Field $_ 'note'))" }) -join '; ')" }
        Send-BridgeCommand 'cuecensus'
        $cueSent = $true
        $open = Start-CensusPhase 'stand'
        if (!$open) { throw 'the census did not take its first mark; nothing was walked' }
        Start-Sleep -Seconds 2
        $null = Close-CensusPhase $open 'pause-after-stand'
        $open = Start-CensusPhase 'pistol'
        if ($open) {
            Probe 'census-pistol' "{aimDummy:true,watchSounds:true,fire:'tap',shots:6,gapMs:900,durationMs:7200}" 7200
            Say (Get-HitSummary 'census-pistol')
            $respawn = Close-CensusPhase $open 'respawn'
            Say (Wait-CensusDummy 8)
            if ($respawn) { $null = Close-CensusPhase $respawn 'pause-after-respawn' }
        } else { Say 'census: the pistol phase was not marked; its shots are not fired' }
        $open = Start-CensusPhase 'reload'
        if ($open) {
            Probe 'census-reload' "{script:[{at:700,action:'Reload',event:0},{at:800,action:'Reload',event:1}],durationMs:5000}" 5000
            $null = Close-CensusPhase $open 'pause-after-reload'
        } else { Say 'census: the reload phase was not marked; no reload is pressed' }
        # Per kit: marked before its selection, fetched when the next kit begins (or, for the last, before the
        # starting sponsor is selected again); the phase opened then holds the restore and is fetched below.
        $onKit = {
            param($When, $Short)
            $label = ConvertTo-CensusLabel "kit-$Short"
            if ($When -eq 'before') { $null = Start-CensusPhase $label } else { $null = Close-CensusPhase $script:censusOpen "after-$label" }
        }
        Invoke-KitWalk $script:censusPrefix -Only 'Soldier,Guardian,AreaControl' -OnKit $onKit
        if ($script:censusOpen -like 'after-kit-*') { Save-CensusPhase $script:censusOpen }
    } finally {
        # The bridge's cue census since the command: its start (or why it did not start), then each logged request
        # and handled cue. Its limits are its own (48 and 96), whatever this stage still did after they were used up.
        if ($cueSent) {
            $cueLines = @(Get-BridgeLines $cueMark 'Cue census' 160)
            if (!$cueLines.Count) { Say 'census: the bridge logged no cue census line (a bridge without the command, or the log was not readable)' }
            foreach ($line in $cueLines) { Say "  bridge: $line" }
        }
        $report = Get-GameValue '(global.presentationCensus?global.presentationCensus.report():null)'
        if ($report -and $report -ne 'null') {
            Save "$($script:censusPrefix)-report" $report
            $data = $null
            try { $data = $report | ConvertFrom-Json } catch { }
            $never = Get-List $data 'never-called'; $errors = Get-List $data 'errors'
            Say ('census: {0} records kept in all, {1} not kept (the limit is 600); census errors: {2}{3}' -f (Get-Field $data 'kept'), (Get-Field $data 'dropped'), $errors.Count, $(if ($errors.Count) { " (first: $($errors[0]))" } else { '' }))
            Say "census: watched and never asked for during the whole census: $(if ($never.Count) { $never -join ', ' } else { 'none' })"
        } else { Say 'census: no report arrived' }
        $removed = ''
        try { $removed = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.presentationCensus;if(!s)return JSON.stringify({disposed:false,error:'no census'});const r=s.dispose();global.presentationCensus=null;return JSON.stringify(r);}catch(e){return JSON.stringify({disposed:false,error:String(e).slice(0,160)});}})();" } catch { $removed = "script error: $_" }
        Say "census removed: $(if (!$removed) { 'NO REPLY - whether its wrappers are still in place is not known' } elseif ("$removed".Length -gt 400) { "$removed".Substring(0, 400) } else { $removed })"
    }
}
function Get-ServerFactLines([string]$Name) {
    # A saved result of mod/probe/server-facts-collect.js as a few lines: which wrapped functions were called,
    # which event tags arrived, and the kill-count facts. A count of 0 is not proof that native code did not run
    # the function (see the probe's header); only counts above 0 and the events are positive facts.
    $data = Read-Saved $Name
    if ($null -eq $data) { return @("${Name}: no readable result") }
    $lines = @()
    try {
        $before = Get-Field $data 'before'; $during = Get-Field $data 'during'; $after = Get-Field $data 'after'
        $called = @(); $silent = @(); $unwatched = @()
        $calls = Get-Field $during 'calls'
        if ($calls) {
            foreach ($row in $calls.PSObject.Properties) {
                $count = Get-Field $row.Value 'count'; $state = Get-Field $row.Value 'state'
                if ($count -gt 0) { $by = Get-Field $row.Value 'by'; $called += "$($row.Name) x$count$(if ($by) { ' (' + (@($by.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" }) -join ', ') + ')' })" }
                elseif ($state -eq 'wrapped' -or "$state" -like 'shares the wrapper*') { $silent += $row.Name }
                else { $unwatched += "$($row.Name) [$state]" }
            }
        }
        $lines += "${Name}: calls counted: $(if ($called.Count) { $called -join '; ' } else { 'none' }) | watched, count 0: $(if ($silent.Count) { $silent -join ', ' } else { 'none' })$(if ($unwatched.Count) { ' | not watched: ' + ($unwatched -join ', ') })"
        $events = Get-List $during 'events'
        $groups = @($events | Group-Object { "$(Get-Field $_ 'tag') on $(Get-Field $_ 'on')" } | ForEach-Object { "$($_.Name) x$($_.Count)" })
        $listeners = Get-Field $during 'listeners'
        $lines += "  events heard: $($events.Count)$(if ((Get-Field $during 'dropped') -gt 0) { " (and $(Get-Field $during 'dropped') dropped)" })$(if ($groups.Count) { ': ' + ($groups -join '; ') }); listeners: $(if ($listeners) { @($listeners.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" }) -join ', ' } else { 'none' })"
        $killsBefore = Get-Field $before 'kills'; $killsAfter = Get-Field $after 'kills'; $write = Get-Field $before 'killWrite'; $dummy = Get-Field $before 'dummy'; $dummyAfter = Get-Field $after 'dummy'
        $lines += ('  kill count: getter {0} -> {1}, property {2} -> {3}; a script write to it: {4}; dummy before: health {5}, armour {6}, unlimited health {7}, in the player array {8}, among the listed player states {9}; dummy after: alive {10}, health {11}, dead flag {12}' -f
            (Get-Field $killsBefore 'getter'), (Get-Field $killsAfter 'getter'), (Get-Field $killsBefore 'property'), (Get-Field $killsAfter 'property'),
            $(if ($null -eq $write) { 'not read' } elseif ((Get-Field $write 'tried') -ne $true) { "not tried (type $(Get-Field $write 'type'))" } else { "sticks $(Get-Field $write 'sticks'), getter follows $(Get-Field $write 'getterFollows'), restored $(Get-Field $write 'restored')" }),
            (Get-Field $dummy 'health'), (Get-Field $dummy 'armor'), (Get-Field $dummy 'unlimitedHealth'), (Get-Field $dummy 'inPlayerArray'), (Get-Field $dummy 'inListedPlayerStates'),
            (Get-Field $dummyAfter 'alive'), (Get-Field $dummyAfter 'health'), (Get-Field $dummyAfter 'pawnDead'))
        $removed = Get-Field $after 'removed'; $left = Get-List $removed 'left'; $errors = Get-List $data 'errors'; $missing = Get-List $data 'notFetched'
        $lines += "  taken out again: $(Get-Field $removed 'wrappers') wrappers, $(Get-Field $removed 'listeners') listeners; left in place: $(if ($left.Count) { 'STILL WRAPPED: ' + ($left -join ', ') } elseif ($removed) { 'none' } else { 'UNKNOWN (no removal record)' }); probe errors: $($errors.Count)$(if ($errors.Count) { " (first: $($errors[0]))" })$(if ($missing.Count) { '; NOT FETCHED: ' + ($missing -join ', ') })"
    } catch { $lines += "  ${Name}: summary failed: $_" }
    return $lines
}
function Invoke-ServerFacts([string]$ArmName, [string]$ShotsName, [string]$CollectName) {
    # mod/probe/server-facts.js armed, six body shots at the dummy with the starting pistol (they kill a fresh one:
    # 100 health, 50 armour), then mod/probe/server-facts-collect.js at once: it returns the counts and takes every
    # wrapper and listener out again. Both answers are saved. $true when the collection arrived.
    $armed = ''
    try { $armed = Invoke-GameFile 'mod/probe/server-facts.js' } catch { $armed = "script error: $_" }
    if ($armed) { Save $ArmName $armed }
    $isArmed = $armed -match '^\{"armed":true'
    if ($isArmed) { Probe $ShotsName "{aimDummy:true,watchSounds:true,fire:'tap',shots:6,gapMs:900,durationMs:6400}" 6400; Say (Get-HitSummary $ShotsName) }
    else { Say "server facts ($ArmName): NOT ARMED, no shots fired: $(if ("$armed".Length -gt 300) { "$armed".Substring(0, 300) } else { $armed })" }
    # Sent whether or not arming said yes: a probe that failed half way may have placed wrappers.
    $collected = ''
    try { $collected = Invoke-GameFile 'mod/probe/server-facts-collect.js' } catch { $collected = "script error: $_" }
    if ($collected -match '^\{"collected":true' -and !(Test-Json $collected)) {
        Say "server facts ($CollectName): the answer came back cut ($("$collected".Length) chars); fetching it in parts"
        $collected = Get-GameObject 'global.probeServer' @('done', 'before', 'during', 'after', 'errors')
    }
    if ($collected) { Save $CollectName $collected }
    if (!$isArmed) { Say "server facts ($CollectName): $(if ("$collected".Length -gt 300) { "$collected".Substring(0, 300) } else { $collected })"; return $false }
    foreach ($line in (Get-ServerFactLines $CollectName)) { Say $line }
    return ($collected -match '^\{"(collected|done)":true')
}
function Get-CombatEventLines([string]$CollectName, [string]$ReportName) {
    # The pass lines for mod/candidate/local-combat-events.js (tools/pending/draft-server-probes-and-events.json,
    # "integrate"), from the saved server-facts collection and the candidate's own report.
    $data = Read-Saved $CollectName; $report = Read-Saved $ReportName
    if ($null -eq $data) { return @("combat events: no readable collection ($CollectName); nothing judged") }
    $lines = @()
    try {
        $before = Get-Field $data 'before'; $during = Get-Field $data 'during'; $after = Get-Field $data 'after'
        $live = { param($side) $maps = Get-List (Get-Field $side 'report') 'maps'; return ,@($maps | Where-Object { "$(Get-Field $_ 'where')" -like '*a live instance*' }) }
        $rowsBefore = & $live $before; $rowsAfter = & $live $after
        $sizeBefore = 0; foreach ($row in $rowsBefore) { $sizeBefore += [int](Get-Field $row 'size') }
        $entry = $null
        foreach ($row in $rowsAfter) { $entries = Get-List $row 'entries'; foreach ($e in $entries) { if (!$entry -and (Get-Field $e 'dealt') -ge 1 -and (Get-Field $e 'dealtSum') -lt 0) { $entry = $e } } }
        $sentBefore = Get-Field (Get-Field $before 'adapter') 'sent'; $sentAfter = Get-Field (Get-Field $after 'adapter') 'sent'
        $adapterSent = if ($null -ne $sentBefore -and $null -ne $sentAfter) { $sentAfter - $sentBefore } else { $null }
        $damageSent = Get-Field $report 'damageSent'; $killSent = Get-Field $report 'killSent'
        $events = Get-List $during 'events'
        $damaged = @($events | Where-Object { (Get-Field $_ 'on') -eq 'local-state' -and (Get-Field $_ 'tag') -eq 'GameplayEvent.PlayerDamaged.Attacker' }).Count
        $killed = @($events | Where-Object { (Get-Field $_ 'on') -eq 'local-state' -and (Get-Field $_ 'tag') -eq 'GameplayEvent.PlayerKilled.Killer' }).Count
        $mark = { param($ok) if ($ok) { 'PASS' } else { 'FAIL' } }
        $lines += "combat events, damage event: $(& $mark ($entry -and $sizeBefore -eq 0 -and $null -ne $adapterSent -and $damageSent -ge 1 -and $damageSent -eq $adapterSent)) - combat report on a live instance: $($rowsBefore.Count) map(s) with $sizeBefore entries before, $($rowsAfter.Count) map(s) after; $(if ($entry) { "an entry with $(Get-Field $entry 'dealt') damage records summing $(Get-Field $entry 'dealtSum')" } else { 'no entry with damage dealt' }); candidate sent $damageSent, adapter announced $adapterSent"
        $lines += "combat events, delivery to the player state: $(& $mark ($null -ne $adapterSent -and $adapterSent -ge 1 -and $damaged -eq $adapterSent -and $killed -eq 1)) - GameplayEvent.PlayerDamaged.Attacker heard $damaged times for $adapterSent announced hits; GameplayEvent.PlayerKilled.Killer heard $killed times (candidate sent $killSent)"
        $lines += "combat events, kill shot: $(& $mark ($entry -and (Get-Field $entry 'dealtKill') -eq $true)) - $(if ($entry) { "the entry's kill-shot flag is $(Get-Field $entry 'dealtKill')" } else { 'no entry to read it from' })"
        if ($damageSent -ge 1 -and !$entry -and !$damaged) { $answers = Get-List $report 'answers'; $lines += "combat events: sent and nothing received - tags asked $(Get-Field $report 'tagsAsked'), placed $(Get-Field $report 'tagsPlaced'); the delivery call answered: $($answers -join ', ')" }
        $errors = Get-List $report 'errors'
        $lines += $(if ($null -eq $report) { "combat events: no readable candidate report ($ReportName)" } else { "combat events, candidate: reached $(Get-Field $report 'reached'); seen $(Get-Field $report 'seen'), no amount $(Get-Field $report 'noAmount'), no avatars $(Get-Field $report 'noAvatars'), tags from flags $(Get-Field $report 'tagsFromFlags'); attached $(Get-Field $report 'attached'); errors $($errors.Count)$(if ($errors.Count) { " (first: $($errors[0]))" })" })
    } catch { $lines += "combat events: summary failed: $_" }
    return $lines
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
function Invoke-MatchWord([string]$Word, [int]$Timeout = 30, [switch]$Keep) {
    # One word of mod/probe/match-load.js with the same globals the 'script:' stage sets. -Keep saves the reply as
    # feel-<Tag>-script-<n>-match-load-<word>.json and prints it; without it (the 'state' polls) nothing is saved.
    $codes = ($logs.Replace('\', '/').ToCharArray() | ForEach-Object { [int]$_ }) -join ','
    $text = "if(typeof GWorld!=='undefined'){global.scriptStageWord='$Word';global.scriptStageTag='$captureTag';global.scriptStageLogs=String.fromCharCode($codes);}`n" + (Get-Content -LiteralPath (Join-Path $root 'mod/probe/match-load.js') -Raw)
    $reply = $null
    try { $reply = Invoke-GameScript $text $Timeout } catch { if ($Keep) { Say "match: '$Word' gave no reply: $_" }; return $null }
    if ($Keep) {
        $script:scriptStages = [int]$script:scriptStages + 1
        if ($reply) { Save ('script-{0}-match-load-{1}' -f $script:scriptStages, $Word) $reply; Say "match: '$Word' answered: $(if ("$reply".Length -gt 1400) { "$reply".Substring(0, 1400) } else { $reply })" }
        else { Say "match: '$Word' gave no reply" }
    }
    return $reply
}
function Invoke-MatchExperiment {
    # -MatchExperiment (see the header). Only scripts are sent; no bridge command, no Practice request.
    Say "match experiment: travel word '$MatchTravel', load wait at most $MatchLoadSeconds s, watch $MatchWatchSeconds s, pictures '$MatchPictures'; -Stages and -LoadStages are not used"
    Snapshot-Recorder 'match-facts'
    $null = Invoke-MatchWord 'facts' 30 -Keep
    Snapshot-Recorder 'match-travel'
    $travel = Invoke-MatchWord $MatchTravel 30 -Keep
    if ("$travel" -notmatch '"travel-asked":true') { Say 'match: no travel was made (the reply above says why); the session ends here'; return }
    $travelAt = [datetime]::UtcNow
    # While the level loads a script cannot be answered: those tries time out quietly (as the -LoadStages tries do).
    $ready = $null; $menuAgain = 0; $menuSame = 0; $tries = 0; $last = ''
    $deadline = $travelAt.AddSeconds($MatchLoadSeconds)
    do {
        Start-Sleep -Seconds 5
        if (!(Test-GameAlive)) { Say ('match: THE GAME ENDED while the match map was loading ({0:0} s after the travel)' -f ([datetime]::UtcNow - $travelAt).TotalSeconds); return }
        $tries++
        $state = Invoke-MatchWord 'state' 6
        if ($state -and $state -ne $last) { $last = $state; Say ('match: state {0:0} s after the travel: {1}' -f ([datetime]::UtcNow - $travelAt).TotalSeconds, $(if ("$state".Length -gt 600) { "$state".Substring(0, 600) } else { $state })) }
        if ("$state" -match '"ready":1') { $ready = $state; break }
        # A fresh realm on the main menu that knows of no travel: the travel failed and the menu came back.
        if ("$state" -match '"not-ready":"still the main menu"' -and "$state" -match '"knows-travel":0') { $menuAgain++; if ($menuAgain -ge 2) { Say 'match: the main menu came back in a fresh script realm: the travel did not reach the map'; return } }
        # block-1130c: the realm that asked the travel answering again and again means the load never began.
        if ("$state" -match '"not-ready":"still the main menu"' -and "$state" -match '"knows-travel":1') { $menuSame++ } else { $menuSame = 0 }
        if ($menuSame -ge 6) { Say ('match: the menu that asked the travel still answers {0:0} s after it ({1} answers in a row): the engine did not take the travel' -f ([datetime]::UtcNow - $travelAt).TotalSeconds, $menuSame); return }
    } while ([datetime]::UtcNow -lt $deadline)
    if (!$ready) { Say "match: the new world never answered ready ($tries tries in $MatchLoadSeconds s)"; return }
    Save 'match-ready' $ready
    Say ('match: the new world answered ready {0:0} s after the travel, on try {1}' -f ([datetime]::UtcNow - $travelAt).TotalSeconds, $tries)
    Set-Silence 'match map'
    Snapshot-Recorder 'match-watch'
    $watch = Invoke-MatchWord 'watch' 30 -Keep
    if ("$watch" -notmatch '"started":true') { Say 'match: the watch did not start' }
    if ($MatchPictures) { try { Invoke-ScriptStage "script:mod/probe/screen-shot.js:$MatchPictures" } catch { Say "match pictures: $_" } }
    $watchFrom = [datetime]::UtcNow
    # Second reading: the watch's rows live only in this world's script realm. If the game's own code leaves the map
    # during the watch (an aborted match returning to the menu, for instance), the rows are gone with the realm and only
    # the moment can still be written down. So a quiet 'state' every 10th second while the watch runs: an answer without
    # an active watch is saved as match-watch-gone, printed, and ends the wait (the pages are then asked at once).
    $looks = 0
    while (([datetime]::UtcNow - $watchFrom).TotalSeconds -lt $MatchWatchSeconds) {
        if (!(Test-GameAlive)) { Say ('match: THE GAME ENDED {0:0} s after the watch began' -f ([datetime]::UtcNow - $watchFrom).TotalSeconds); return }
        Start-Sleep -Seconds 1
        $looks++
        if ("$watch" -match '"started":true' -and $looks % 10 -eq 0) {
            $look = Invoke-MatchWord 'state' 6
            if ($look -and "$look" -notmatch '"watch":\{"active":true') {
                Save 'match-watch-gone' $look
                Say ('match: the watch is no longer running {0:0} s after it began; the world answers: {1}' -f ([datetime]::UtcNow - $watchFrom).TotalSeconds, $(if ("$look".Length -gt 600) { "$look".Substring(0, 600) } else { $look }))
                break
            }
        }
    }
    Snapshot-Recorder 'match-collect'
    for ($page = 0; $page -lt 12; $page++) {
        $collected = Invoke-MatchWord "collect-$page" 30 -Keep
        if (!$collected -or "$collected" -match '"done":true' -or "$collected" -match '"error"') { break }
    }
    $null = Invoke-MatchWord 'stop' 30 -Keep
    $null = Invoke-MatchWord 'state' 10 -Keep
    if ($MatchPictures) { try { Invoke-ScriptStage 'script:mod/probe/screen-shot.js:state' } catch { Say "match pictures: $_" } }
    Say ("match: game " + $(if (Test-GameAlive) { 'still running at the end of the match experiment' } else { 'ENDED during the match experiment' }))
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
    foreach ($menuStage in $MenuStageList) {
        if ($menuStage -like 'script:*') { Say "menu stage: $menuStage"; try { Invoke-ScriptStage $menuStage } catch { Say "menu stage: $_" } }
        else { Say "menu stage '$menuStage' skipped: only script: stages run at the menu" }
    }
    # Everything from the Practice request to the last range stage is skipped by a match experiment (not re-indented).
    if ($MatchExperiment) { Invoke-MatchExperiment } else {
    if (!$DirectRange) {
        Start-Sleep -Seconds 3
        if (!(Start-Practice 1)) { throw 'Practice could not be started.' }
    }
    # While the range loads: each -LoadStages script is sent until it answers that it started. Sent quietly (a
    # script cannot be answered while the level is loading; those tries just time out).
    $script:loadPending = @($LoadStageList)
    $script:loadTries = 0
    Wait-Log 'practice range loaded' 240 {
        foreach ($loadStage in @($script:loadPending)) {
            $parts = $loadStage.Split(':'); $script:loadTries++
            try {
                $text = "if(typeof GWorld!=='undefined'){global.scriptStageWord='$($parts[2])';global.scriptStageTag='$captureTag';}`n" + (Get-Content -LiteralPath (Join-Path $root $parts[1]) -Raw)
                $reply = Invoke-GameScript $text 3
                if ($reply -match '"started":true') { $script:loadPending = @($script:loadPending | Where-Object { $_ -ne $loadStage }); Save "load-$([IO.Path]::GetFileNameWithoutExtension($parts[1]))" $reply; Say "load stage $loadStage started on try $($script:loadTries)" }
            } catch { }
        }
    }
    foreach ($loadStage in @($script:loadPending)) { Say "load stage $loadStage never started ($($script:loadTries) tries)" }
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
            'sprint' {
                # Forward, then the sprint action held and released while still going forward; out and back again.
                # A second use in the same run gets its own files (sprint-out-2 and so on), as 'gate' does: Save
                # overwrites a file of the same name.
                $script:sprintPasses = [int]$script:sprintPasses + 1
                $pass = if ($script:sprintPasses -gt 1) { "-$($script:sprintPasses)" } else { '' }
                Probe "sprint-out$pass" "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:1700,action:'UseSprintHold',event:0},{at:2900,action:'UseSprintHold',event:1},{at:3300,axis:'MoveForward',value:0}],durationMs:4000}" 4000
                Probe "sprint-back$pass" "{record:'move',face:{yaw:180},script:[{at:700,axis:'MoveForward',value:1},{at:1700,action:'UseSprintHold',event:0},{at:2900,action:'UseSprintHold',event:1},{at:3300,axis:'MoveForward',value:0}],durationMs:4000}" 4000
                # The same with the second action the owner's key file puts on LeftAlt (RemoteThrowUtility, LeftAlt by
                # default, DefaultInput.ini 185; UseSprintHold on LeftAlt in the owner's Input.ini): both pressed and
                # released together, as one LeftAlt press would send them.
                Probe "sprint-key$pass" "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:1700,action:'UseSprintHold',event:0},{at:1700,action:'RemoteThrowUtility',event:0},{at:2900,action:'UseSprintHold',event:1},{at:2900,action:'RemoteThrowUtility',event:1},{at:3300,axis:'MoveForward',value:0}],durationMs:4000}" 4000
                Probe "sprint-key-back$pass" "{record:'move',face:{yaw:180},script:[{at:700,axis:'MoveForward',value:1},{at:1700,action:'UseSprintHold',event:0},{at:1700,action:'RemoteThrowUtility',event:0},{at:2900,action:'UseSprintHold',event:1},{at:2900,action:'RemoteThrowUtility',event:1},{at:3300,axis:'MoveForward',value:0}],durationMs:4000}" 4000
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
            'aimtrace' {
                # The aim presentation frame by frame (bridge command aimtrace: 2000 rendered frames, about 8.3 s at
                # 240 a second, with call counting) beside three aim in/out cycles recorded by the probe. The bridge
                # writes logs/aim-trace.tsv on the frame after the last row. Kept per use: aim-trace-<Tag>-N.tsv and
                # the recording aim-trace-N.
                $script:aimTraces++
                $name = "aim-trace-$($script:aimTraces)"
                try {
                    $trace = Join-Path $logs 'aim-trace.tsv'
                    $copy = Join-Path $logs "aim-trace-$Tag-$($script:aimTraces).tsv"
                    Remove-Item -LiteralPath $trace, $copy -ErrorAction SilentlyContinue
                    $bridgeMark = Get-BridgeLineCount
                    Send-BridgeCommand 'aimtrace 2000 calls'
                    Probe $name "{adsToggles:3,durationMs:4400,sampleMs:1}" 4400
                    # Finished when the file is there and has stopped growing (the bridge then logs "Aim trace written").
                    $size = -1; $settled = $false
                    $deadline = [datetime]::UtcNow.AddSeconds(40)
                    do {
                        Start-Sleep -Milliseconds 1000
                        $now = if (Test-Path -LiteralPath $trace) { (Get-Item -LiteralPath $trace).Length } else { -1 }
                        $settled = $now -gt 0 -and $now -eq $size
                        $size = $now
                    } while (!$settled -and (Test-GameAlive) -and [datetime]::UtcNow -lt $deadline)
                    if ($size -gt 0) { Copy-Shared $trace $copy }
                    foreach ($line in (Get-BridgeLines $bridgeMark 'Aim trace|Aim presentation' 12)) { Say "  bridge: $line" }
                    if (Test-Path -LiteralPath $copy) {
                        Say "aim trace $($script:aimTraces): $size bytes$(if (!$settled) { ' (still growing or the wait ended early)' }), saved as aim-trace-$Tag-$($script:aimTraces).tsv"
                        foreach ($line in (Get-AimTraceLines $copy)) { Say "  trace: $line" }
                    } else { Say "aim trace $($script:aimTraces): logs/aim-trace.tsv was not written within 40 s of the recording" }
                    Say "  recording: $(@(Invoke-Reader 'count-aim-backsteps.py' @("$Tag-$name", $logs)) | Select-Object -Last 1)"
                } catch { Say "aimtrace: $_" }
            }
            'aimtraceonly' {
                # The bridge's per-frame trace alone: 2000 rendered frames, reads only (no 'calls'), no probe of the runner's.
                # The presses come from a script stage started just before this one (mod/probe/aim-matrix.js).
                $script:aimTraces++
                try {
                    $trace = Join-Path $logs 'aim-trace.tsv'
                    $copy = Join-Path $logs "aim-trace-$Tag-$($script:aimTraces).tsv"
                    Remove-Item -LiteralPath $trace, $copy -ErrorAction SilentlyContinue
                    $bridgeMark = Get-BridgeLineCount
                    Send-BridgeCommand 'aimtrace 2000'
                    $size = -1; $settled = $false
                    $deadline = [datetime]::UtcNow.AddSeconds(40)
                    do {
                        Start-Sleep -Milliseconds 1000
                        $now = if (Test-Path -LiteralPath $trace) { (Get-Item -LiteralPath $trace).Length } else { -1 }
                        $settled = $now -gt 0 -and $now -eq $size
                        $size = $now
                    } while (!$settled -and (Test-GameAlive) -and [datetime]::UtcNow -lt $deadline)
                    if ($size -gt 0) { Copy-Shared $trace $copy }
                    foreach ($line in (Get-BridgeLines $bridgeMark 'Aim trace' 6)) { Say "  bridge: $line" }
                    if (Test-Path -LiteralPath $copy) {
                        Say "aim trace $($script:aimTraces) (trace only): $size bytes$(if (!$settled) { ' (still growing or the wait ended early)' }), saved as aim-trace-$Tag-$($script:aimTraces).tsv"
                        foreach ($line in (Get-AimTraceLines $copy)) { Say "  trace: $line" }
                    } else { Say "aim trace $($script:aimTraces) (trace only): logs/aim-trace.tsv was not written within 40 s" }
                } catch { Say "aimtraceonly: $_" }
            }
            'abilities' {
                # Where each of the three equipment slots stops (mod/probe/ability-check.js presses the slot key, Fire
                # and for the heal AltFire; it expects the body about 4 m from the dummy and facing it, where 'gate'
                # leaves it). First as the build is, with the bridge logging the server calls the engine absorbs;
                # then with the stand-in for the stripped explosion-actor spawn installed for that pass only.
                try {
                    Send-BridgeCommand 'servercalls'
                    Start-Sleep -Seconds 1
                    if (Invoke-AbilityPass 'abilities-as-is') {
                        $candidate = ''
                        try { $candidate = Invoke-GameFile 'mod/candidate/general-explosion-actors.js' } catch { $candidate = "script error: $_" }
                        Say "explosion-actor candidate: $candidate"
                        try {
                            if ($candidate -match '"installed":true') { $null = Invoke-AbilityPass 'abilities-with-candidate' } else { Say 'abilities: the candidate is not installed; no second pass' }
                            $report = Get-GameValue "(global.localExplosionActors?global.localExplosionActors.report():null)"
                            if ($report -and $report -ne 'null') { Save 'explosion-candidate' $report }
                            Say "explosion-actor candidate after the pass: $(if ("$report".Length -gt 420) { "$report".Substring(0, 420) } else { $report })"
                        } finally {
                            # Taken out again before anything else runs, whatever happened above.
                            try { Say "explosion-actor candidate removed: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localExplosionActors;if(s){s.dispose();global.localExplosionActors=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "explosion-actor candidate removal: $_" }
                        }
                    }
                } catch { Say "abilities: $_" }
            }
            'kits' {
                # Every sponsor kit in this range entry (Invoke-KitWalk above): selected through the range's own sponsor
                # request, walked by mod/probe/kit-abilities.js, the starting sponsor selected again at the end. Expects
                # the body where 'gate' leaves it. Installs nothing; may be followed by 'hitsetup' or 'leave'.
                try { Invoke-KitWalk $KitPass } catch { Say "kits: $_" }
            }
            'kitsthree' {
                # The three kits the game itself hands out (Soldier, Guardian, AreaControl), walked with whatever
                # the range setup installed and nothing added, pass label 'three'. For a run in which the setup
                # itself installs the explosion-actor adapter: its report (global.localExplosionActors) is printed
                # and saved after each kit, and it is left in place so that 'leave' has to take it out.
                try { Invoke-KitWalk 'three' -CandidateReport -Only 'Soldier,Guardian,AreaControl' } catch { Say "kitsthree: $_" }
            }
            'soundsoff' {
                # The world-sounds adapter of the range setup, switched off without removing it: what follows
                # shows the game as it is.
                try { Say "world sounds paused: $(Get-GameValue "(global.localWorldSounds?(global.localWorldSounds.pause(),global.localWorldSounds.report()):null)")" } catch { Say "soundsoff: $_" }
                # The more-sounds adapter the same way (viewer and team sounds, voice lines, the sponsor sound set).
                try { Say "more sounds paused: $(Get-GameValue "(global.localMoreSounds?(global.localMoreSounds.pause(),!global.localMoreSounds.enabled):null)")" } catch { Say "soundsoff (more sounds): $_" }
            }
            'soundson' {
                try { Say "world sounds resumed: $(Get-GameValue "(global.localWorldSounds?(global.localWorldSounds.resume(),global.localWorldSounds.report()):null)")" } catch { Say "soundson: $_" }
                try { Say "more sounds resumed: $(Get-GameValue "(global.localMoreSounds?(global.localMoreSounds.resume(),!!global.localMoreSounds.enabled):null)")" } catch { Say "soundson (more sounds): $_" }
            }
            'soundsreport' {
                # What the world-sounds, more-sounds and barrier-sections adapters counted so far (saved as
                # feel-<Tag>-world-sounds-<n>.json, feel-<Tag>-more-sounds-<n>.json and
                # feel-<Tag>-barrier-sections-<n>.json).
                try {
                    $script:soundReports = [int]$script:soundReports + 1
                    $report = Get-GameValue "(global.localWorldSounds?global.localWorldSounds.report():null)"
                    if ($report -and $report -ne 'null') { Save "world-sounds-$($script:soundReports)" $report }
                    Say "world sounds report $($script:soundReports): $(if (!$report) { 'no report arrived' } elseif ("$report".Length -gt 900) { "$report".Substring(0, 900) } else { $report })"
                    # Then the more-sounds adapter's report (feel-<Tag>-more-sounds-<n>.json, same counter).
                    $moreReport = Get-GameValue "(global.localMoreSounds?global.localMoreSounds.report():null)"
                    if ($moreReport -and $moreReport -ne 'null') { Save "more-sounds-$($script:soundReports)" $moreReport }
                    Say "more sounds report $($script:soundReports): $(if (!$moreReport -or $moreReport -eq 'null') { 'no more-sounds adapter' } elseif ("$moreReport".Length -gt 1400) { "$moreReport".Substring(0, 1400) } else { $moreReport })"
                    # Then the barrier-sections adapter's report (feel-<Tag>-barrier-sections-<n>.json, same counter).
                    $barrierReport = Get-GameValue "(global.localBarrierSections?global.localBarrierSections.report():null)"
                    if ($barrierReport -and $barrierReport -ne 'null') { Save "barrier-sections-$($script:soundReports)" $barrierReport }
                    Say "barrier sections report $($script:soundReports): $(if (!$barrierReport -or $barrierReport -eq 'null') { 'no barrier-sections adapter' } elseif ("$barrierReport".Length -gt 900) { "$barrierReport".Substring(0, 900) } else { $barrierReport })"
                    # Then the two swap-sound adapters' reports (feel-<Tag>-operation-sounds-<n>.json and
                    # feel-<Tag>-viewer-sounds-<n>.json, same counter).
                    foreach ($pair in @(@('operation-sounds', 'localOperationSounds'), @('viewer-sounds', 'localViewerSounds'))) {
                        $swapReport = Get-GameValue "(global.$($pair[1])?global.$($pair[1]).report():null)"
                        if ($swapReport -and $swapReport -ne 'null') { Save "$($pair[0])-$($script:soundReports)" $swapReport }
                        Say "$($pair[0]) report $($script:soundReports): $(if (!$swapReport -or $swapReport -eq 'null') { 'no such adapter' } elseif ("$swapReport".Length -gt 700) { "$swapReport".Substring(0, 700) } else { $swapReport })"
                    }
                } catch { Say "soundsreport: $_" }
            }
            'presentation' {
                # What the game asks to play, per action (Invoke-PresentationCensus above): the census of
                # mod/probe/presentation-census.js and the bridge's cue census, then standing still, six pistol shots
                # at the dummy, its respawn, a reload and the kits Soldier, Guardian and AreaControl, each a named
                # phase saved as feel-<Tag>-census-<phase>.json; the census is removed at the end whatever happened.
                # After 'gate', on a fresh dummy, with six rounds in the pistol. Called 'presentation' because
                # 'census' is already the stage that switches on the bridge's server-call census.
                try { Invoke-PresentationCensus } catch { Say "presentation: $_" }
            }
            'kitsfix' {
                # The same walk with the second explosion-actor candidate (mod/candidate/explosion-actors-2.js)
                # installed for this stage only, pass label 'fix'; after each kit the candidate's report is printed
                # and saved (feel-<Tag>-kit-fix-<Sponsor>-candidate.json). No walk when it does not install. Taken
                # out again at the end whatever happened, as 'abilities' takes out its candidate.
                $candidate = ''
                try { $candidate = Invoke-GameFile 'mod/candidate/explosion-actors-2.js' } catch { $candidate = "script error: $_" }
                Say "explosion-actor candidate 2: $(if ("$candidate".Length -gt 300) { "$candidate".Substring(0, 300) } elseif ($candidate) { $candidate } else { 'no reply' })"
                try {
                    if ($candidate -match '"installed":true') { Invoke-KitWalk 'fix' -CandidateReport } else { Say 'kitsfix: the candidate is not installed; no walk' }
                } catch { Say "kitsfix: $_" }
                finally {
                    try { Say "explosion-actor candidate removed: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localExplosionActors;if(s){s.dispose();global.localExplosionActors=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "explosion-actor candidate removal: $_" }
                }
            }
            'barrier' {
                # The Hex Barrier's sections: mod/candidate/barrier-sections.js installed for this stage only, then the
                # Bloom kit walked (label 'barrier'); the candidate's report is printed and saved
                # (feel-<Tag>-barrier-candidate.json) and the candidate taken out again whatever happened.
                $candidate = ''
                try { $candidate = Invoke-GameFile 'mod/candidate/barrier-sections.js' } catch { $candidate = "script error: $_" }
                Say "barrier-section candidate: $(if ("$candidate".Length -gt 300) { "$candidate".Substring(0, 300) } elseif ($candidate) { $candidate } else { 'no reply' })"
                try {
                    if ($candidate -match '"installed":true') {
                        Invoke-KitWalk 'barrier' -CandidateReport -Only 'Guardian'
                        $report = Get-GameValue "(global.localBarrierSections?global.localBarrierSections.report():null)"
                        if ($report -and $report -ne 'null') { Save 'barrier-candidate' $report }
                        Say "barrier-section candidate after the walk: $(if (!$report) { 'no report arrived' } elseif ("$report".Length -gt 900) { "$report".Substring(0, 900) } else { $report })"
                    } else { Say 'barrier: the candidate is not installed; no walk' }
                } catch { Say "barrier: $_" }
                finally {
                    try { Say "barrier-section candidate removed: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localBarrierSections;if(s){s.dispose();global.localBarrierSections=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "barrier-section candidate removal: $_" }
                }
            }
            'serverfacts' {
                # What the standalone client still does of the dedicated server's work around a kill, as the build
                # is: nothing is installed. Needs a fresh dummy and six rounds; the dummy is dead afterwards and
                # the range replaces it 1.5 s later.
                try { $null = Invoke-ServerFacts 'server-arm' 'server-shots' 'server-collect' } catch { Say "serverfacts: $_" }
            }
            'combatevents' {
                # The same measurement with the sender for the combat events in place: the candidate copy of the
                # damage feedback adapter (version 4: the v3 adapter plus a consumer hook) replaces the one the
                # range setup installed, mod/candidate/local-combat-events.js attaches to it. Needs a fresh dummy
                # and six rounds. Afterwards both are taken out, and the session is put back as it was: with
                # mod/restore-local-damage-feedback.js sent again unless no adapter was installed before.
                $adapterState = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localDamageFeedback;return JSON.stringify(s?{installed:true,version:s.version,active:s.active,hooked:s.hooked,consumer:typeof s.onAnnounce}:{installed:false});}catch(e){return JSON.stringify({error:String(e)});}})();"
                $was = ''
                try { $was = Invoke-GameScript $adapterState } catch { $was = "script error: $_" }
                Say "damage feedback adapter before the candidates: $was"
                try {
                    $adapter = ''
                    try { $adapter = Invoke-GameFile 'mod/candidate/damage-feedback-v4.js' } catch { $adapter = "script error: $_" }
                    Say "damage feedback adapter, candidate copy: $(if ("$adapter".Length -gt 320) { "$adapter".Substring(0, 320) } else { $adapter })"
                    $candidate = ''
                    if ($adapter -match '"installed":true') { try { $candidate = Invoke-GameFile 'mod/candidate/local-combat-events.js' } catch { $candidate = "script error: $_" } }
                    Say "combat events candidate: $(if ($candidate) { $candidate } else { 'not sent (the adapter copy is not installed)' })"
                    if ($candidate -match '"installed":true' -and $candidate -match '"attached":true') {
                        $null = Invoke-ServerFacts 'combat-arm' 'combat-shots' 'combat-collect'
                        $report = Get-GameValue "(global.localCombatEvents?global.localCombatEvents.report():null)"
                        if ($report -and $report -ne 'null') { Save 'combat-events' $report }
                        foreach ($line in (Get-CombatEventLines 'combat-collect' 'combat-events')) { Say $line }
                    } else { Say 'combatevents: the candidate is not installed and attached; no shots fired' }
                } catch { Say "combatevents: $_" }
                finally {
                    # The candidate first, then the adapter copy it was attached to.
                    try { Say "combat events candidate removed: $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localCombatEvents;if(s){s.dispose();global.localCombatEvents=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "combat events candidate removal: $_" }
                    if ($was -match '"installed":false') {
                        # No adapter before this stage: none is left behind.
                        try { Say "damage feedback adapter copy removed (none was installed before): $(Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const s=global.localDamageFeedback;if(s){s.dispose();global.localDamageFeedback=null;}return JSON.stringify({disposed:!!s});}catch(e){return JSON.stringify({error:String(e)});}})();")" } catch { Say "damage feedback adapter copy removal: $_" }
                    } else {
                        $restored = ''
                        try { $restored = Invoke-GameFile 'mod/restore-local-damage-feedback.js' } catch { $restored = "script error: $_" }
                        Say "damage feedback adapter of the range setup sent again: $(if ("$restored".Length -gt 320) { "$restored".Substring(0, 320) } else { $restored })"
                        try { Say "damage feedback adapter now: $(Invoke-GameScript $adapterState)" } catch { Say "damage feedback adapter now: $_" }
                    }
                }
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
            'overlapcensus' {
                # The bridge's census of the two overlap component classes (build v63 or later, LocalOverlapIdentity.h): one
                # "Overlap census:" line in range-bridge.log, saved as feel-<Tag>-overlap-census-<n>.json with the line's own
                # field names, in a fixed order. A proving run is judged by image-table-range-world, the instances in the range
                # world still on an image table: it must be 0. It may be used any number of times, also after 'leave'.
                $script:overlapCensuses = [int]$script:overlapCensuses + 1
                $n = $script:overlapCensuses
                $fields = @('instances', 'on-bridge-table', 'on-image-table', 'on-other-table', 'image-table-template', 'image-table-range-world',
                    'image-table-elsewhere', 'unreadable', 'range-configured', 'armed', 'classes-on-bridge-wrapper', 'classes-on-game-wrapper',
                    'constructions-seen', 'constructions-moved', 'constructions-template', 'constructions-off-thread', 'constructions-unarmed', 'sort-declines')
                $censusMark = Get-BridgeLineCount
                Send-BridgeCommand 'overlapcensus'
                $line = $null
                for ($try = 0; $try -lt 20 -and !$line; $try++) {
                    if ($try) { Start-Sleep -Milliseconds 500 }
                    $line = @(Get-BridgeLines $censusMark 'Overlap census' 4) | Select-Object -Last 1
                }
                if (!$line) { Say "overlap census ${n}: the bridge logged no census line (a bridge before v63, or the log was not readable)" }
                elseif ($line -notmatch '^Overlap census: ') { Say "overlap census ${n}: $line" }
                else {
                    $values = @{}
                    foreach ($match in [regex]::Matches($line, '([a-z][a-z-]*)=(\d+)')) { $values[$match.Groups[1].Value] = [long]$match.Groups[2].Value }
                    $parts = @('"census":' + $n)
                    foreach ($field in $fields) { $parts += '"' + $field + '":' + $(if ($values.ContainsKey($field)) { "$($values[$field])" } else { 'null' }) }
                    Save "overlap-census-$n" ('{' + ($parts -join ',') + '}')
                    $missing = @($fields | Where-Object { !$values.ContainsKey($_) })
                    if ($missing.Count) { Say "overlap census ${n}: not in the line: $($missing -join ', ')" }
                    Say ('overlap census {0}: {1} instances; on this bridge''s table {2}; on an image table {3} (templates and default objects {4}, in the range world {5}, elsewhere {6}); on another table {7}; constructions moved {8} of {9} seen ({10} off the game thread); sort declines {11}' -f
                        $n, $values['instances'], $values['on-bridge-table'], $values['on-image-table'], $values['image-table-template'], $values['image-table-range-world'],
                        $values['image-table-elsewhere'], $values['on-other-table'], $values['constructions-moved'], $values['constructions-seen'], $values['constructions-off-thread'], $values['sort-declines'])
                    # Review 2: 0 is only a pass while a range is configured (otherwise every instance counts as
                    # 'elsewhere') and when no object faulted while it was counted (such an object is in no subcount).
                    $judged = $values['image-table-range-world']; $configured = $values['range-configured']; $unreadable = $values['unreadable']
                    Say "overlap census ${n}: instances in the range world still on an image table: $(if ($null -eq $judged) { 'NOT IN THE LINE' } elseif ($judged -ne 0) { "$judged - MUST BE 0" } elseif ($configured -ne 1) { '0, NOT JUDGED: no range was configured at this census' } elseif ($unreadable -ne 0) { "0, NOT JUDGED: $unreadable objects could not be read" } else { '0 (must be 0: holds)' })"
                    # The bridge names up to 8 of the instances that number counts, after its census line.
                    foreach ($named in @(Get-BridgeLines $censusMark 'Overlap instance in the range world still on an image table' 8)) { Say "overlap census ${n}: bridge: $named" }
                }
            }
            'deathon' { try { Invoke-DeathPresentationStage 'on' } catch { Say "deathon: $_" } }
            'deathoff' { try { Invoke-DeathPresentationStage 'off' } catch { Say "deathoff: $_" } }
            'deathstatus' { try { Invoke-DeathPresentationStage 'status' } catch { Say "deathstatus: $_" } }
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
                # The second entry is to run the build's own aim presentation: the choice file goes before Practice is started.
                Remove-AimChoice 'before the second range entry'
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
            default {
                if ($stage -like 'script:*') { try { Invoke-ScriptStage $stage } catch { Say "script stage: $_" } }
                else { Say "unknown stage '$stage' skipped" }
            }
        }
    }
    }
    Snapshot-Recorder 'end'
    Save-GameConsole 'end'
    $outcome = if (Test-GameAlive) { 'completed with the game still running' } else { 'completed; the game had already ended' }
} catch {
    $outcome = "stopped: $_"
} finally {
    # First of all, and whatever else fails below: the owner's own sessions must never find the aim choice file.
    try { Remove-AimChoice 'runner end' } catch { try { Remove-Item -LiteralPath $aimChoice -Force -ErrorAction SilentlyContinue } catch { } }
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
    try { Collect-SoundCaptures } catch { Say "sound recordings: $_" }
    try { Collect-ScreenShots } catch { Say "pictures: $_" }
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
    if ($MatchExperiment) {
        try {
            $newFiles = @(Get-SavedFolderFiles | Where-Object { $savedNamesBefore -notcontains $_ } | ForEach-Object { Split-Path $_ -Leaf })
            Say $(if ($newFiles.Count) { "saved settings: NEW FILES written by this run, left in place for the owner to decide: $($newFiles -join ', ')" } else { 'saved settings: no new file in Saved\Config\WindowsClient or Saved\SaveGames' })
        } catch { Say "saved settings: new files not checked: $_" }
    }
    try { if ($script:notice -and !$script:notice.HasExited) { Stop-Process -Id $script:notice.Id -Force } } catch { }
    Say 'runner finished'
}
