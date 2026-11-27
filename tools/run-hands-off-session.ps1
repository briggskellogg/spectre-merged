# Unattended diagnostic session. Nobody is meant to see or touch this game
# instance: it runs in a small window that is moved off screen, never keeps
# keyboard focus, is titled as an automated test, and is closed at the end.
# It starts the normal launcher, presses the welcome screen's play button through
# the game's own handler, travels to the range, runs the requested stages, saves
# recordings under logs/feel-<Tag>-*.json, then reports how the process ended
# and decodes the bridge's flight recorder.
#
# Stages: idle, symbols, census, aim, recoil, move, dummy, leave, reenter. Practice is started through
# the lobby, as the menu's own START does, unless -DirectRange is given. The player's saved display settings are
# checked before and after and restored if this run changed them.
param([string]$Tag = 'auto', [string[]]$Stages = @('idle','symbols','census','aim','recoil','move','dummy','leave','reenter'), [int]$IdleSeconds = 20,
      [int]$BuildVersion = 0, [switch]$KeepOpen, [switch]$Visible, [switch]$DirectRange)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$log = Join-Path $root "logs/launcher-$Tag.txt"
$gameExe = Join-Path $runtime 'client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'
if (Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue) { throw 'A Spectre client is already running; close it first.' }
Add-Type -Namespace SpectreMerged -Name Window -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int command);
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int cx, int cy, uint flags);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SetWindowText(IntPtr window, string text);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out long rect);
'@
$settingsFile = Join-Path $env:LOCALAPPDATA 'Spectre/Saved/Config/WindowsClient/GameUserSettings.ini'
$settingsBefore = if (Test-Path -LiteralPath $settingsFile) { [IO.File]::ReadAllBytes($settingsFile) } else { $null }
Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue
$arguments = @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'start-merged.ps1'))
if ($DirectRange) { $arguments += '-OpenRange' }
if (!$Visible) { $arguments += '-WindowedTest' }
if ($BuildVersion) { $arguments += @('-BuildVersion',"$BuildVersion") }
$launcher = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru
$script:game = $null
function Get-Game {
    if (!$script:game) {
        $script:game = Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $gameExe } | Select-Object -First 1
        if ($script:game) { try { $null = $script:game.Handle } catch { } }
    }
    return $script:game
}
function Hide-GameWindow {
    # Off screen, behind everything, never the active window, clearly labelled.
    if ($Visible) { return }
    $process = Get-Game
    if (!$process) { return }
    $process.Refresh()
    if ($process.HasExited) { return }
    $window = $process.MainWindowHandle
    if ($window -eq [IntPtr]::Zero) { return }
    $null = [SpectreMerged.Window]::SetWindowPos($window, [IntPtr]1, -8000, -8000, 0, 0, 0x0011)
    if ([SpectreMerged.Window]::GetForegroundWindow() -eq $window) {
        $null = [SpectreMerged.Window]::ShowWindow($window, 7)
        Start-Sleep -Milliseconds 300
        $null = [SpectreMerged.Window]::ShowWindow($window, 4)
        $null = [SpectreMerged.Window]::SetWindowPos($window, [IntPtr]1, -8000, -8000, 0, 0, 0x0011)
    }
    if ($script:labelled) { $null = [SpectreMerged.Window]::SetWindowText($window, 'Spectre Merged - AUTOMATED TEST, do not use') }
}
function Read-Log {
    # The launcher holds its log open for writing; read it without excluding the writer.
    if (!(Test-Path -LiteralPath $log)) { return '' }
    try {
        $stream = [IO.FileStream]::new($log, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
        try { $reader = [IO.StreamReader]::new($stream); return $reader.ReadToEnd() } finally { $stream.Dispose() }
    } catch { return '' }
}
function Wait-Log([string]$Pattern, [int]$Seconds, [scriptblock]$Meanwhile = $null) {
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    do {
        Hide-GameWindow
        if ((Read-Log) -match $Pattern) { return }
        $launcher.Refresh()
        if ($launcher.HasExited) { throw "The launcher exited while waiting for '$Pattern'. See $log and $log.err." }
        if ($Meanwhile) { & $Meanwhile }
        Start-Sleep -Milliseconds 1500
    } while ([datetime]::UtcNow -lt $deadline)
    throw "Timed out waiting for '$Pattern'."
}
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    $temp = Join-Path $runtime 'feel-probe-run.js'
    [IO.File]::WriteAllText($temp, $Text, [Text.UTF8Encoding]::new($false))
    $lines = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File $temp -TimeoutSeconds $Timeout
    return ($lines | Where-Object { $_ -match '^[\{\[]' } | Select-Object -Last 1)
}
function Invoke-GameFile([string]$Relative, [int]$Timeout = 20) { return Invoke-GameScript (Get-Content -LiteralPath (Join-Path $root $Relative) -Raw) $Timeout }
function Save([string]$Name, [string]$Json) {
    [IO.File]::WriteAllText((Join-Path $root "logs/feel-$Tag-$Name.json"), $Json, [Text.UTF8Encoding]::new($false))
    Write-Output "saved feel-$Tag-$Name.json ($($Json.Length) chars)"
}
function Probe([string]$Name, [string]$Config, [int]$DurationMs) {
    $started = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.feelProbeConfig=$Config;`n" + (Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-start.js') -Raw))
    if ($started -notmatch '"started":true') { Write-Output "probe $Name did not start: $started"; return }
    Start-Sleep -Milliseconds ($DurationMs + 700)
    Save $Name (Invoke-GameFile 'mod/probe/feel-probe-collect.js')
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
function Get-LogCount([string]$Pattern) { return ([regex]::Matches((Read-Log), $Pattern)).Count }
function Wait-LogCount([string]$Pattern, [int]$Count, [int]$Seconds, [string]$FailPattern = 'start-merged\.ps1 :') {
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    do {
        Hide-GameWindow
        if ((Get-LogCount $Pattern) -ge $Count) { return $true }
        if ((Read-Log) -match $FailPattern) { return $false }
        if (!(Test-GameAlive)) { return $false }
        Start-Sleep -Milliseconds 1500
    } while ([datetime]::UtcNow -lt $deadline)
    return $false
}
function Start-PracticeThroughLobby {
    # Same lobby calls as the menu's Practice selection and START button.
    $begin = Invoke-GameFile 'mod/probe/start-practice.js'
    Write-Output "practice start: $begin"
    $deadline = [datetime]::UtcNow.AddSeconds(40)
    do {
        Start-Sleep -Seconds 2
        $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.autoPractice||{step:'none'});})();"
        if ($state -match '"step":"started"') { return $true }
        if ($state -match '"error"') { Write-Output "practice start failed: $state"; return $false }
    } while ([datetime]::UtcNow -lt $deadline)
    Write-Output "practice start did not finish: $state"
    return $false
}
function Test-GameAlive { $process = Get-Game; if (!$process) { return $false }; $process.Refresh(); return !$process.HasExited }
$outcome = 'incomplete'
try {
    Wait-Log 'Project mod loaded \(RangeBridge\)' 240
    Wait-Log 'click PRESS TO PLAY' 240
    $script:labelled = $true
    # Pressed once, and only when the button is actually showing.
    $press = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const pc=LibGameplay.GetPlayerController(GWorld,0),c=pc.GetHUD().GetMenuContainer();if(!String(c).includes('PressToPlay'))return JSON.stringify({pressed:false,container:String(c)});if(global.autoPressAt&&Date.now()-global.autoPressAt<45000)return JSON.stringify({pressed:false,waiting:true});const v=c.PlayButton.GetVisibility();if(v!==0&&v!==4)return JSON.stringify({pressed:false,buttonVisibility:v});global.autoPressAt=Date.now();c.handlePlayButtonClicked();return JSON.stringify({pressed:true});}catch(e){return JSON.stringify({pressed:false,error:String(e)});}})();"
    Wait-Log 'Main menu ready' 180 { try { $null = Invoke-GameScript $press 10 } catch { } }
    if (!$DirectRange) {
        Start-Sleep -Seconds 3
        if (!(Start-PracticeThroughLobby)) { throw 'Practice could not be started through the lobby. Rerun with -DirectRange to travel directly.' }
    }
    Wait-Log 'practice range loaded|Range setup stopped' 240
    if ((Read-Log) -notmatch 'practice range loaded') { throw 'Range setup failed. See the launcher log.' }
    Write-Output (((Read-Log) -split "`r?`n" | Where-Object { $_ -match 'practice range loaded' } | Select-Object -Last 1))
    Start-Sleep -Seconds 3
    Hide-GameWindow
    Save 'info' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js')
    foreach ($stage in $Stages) {
        if (!(Test-GameAlive)) { throw "The game process ended before stage '$stage'." }
        Write-Output "stage: $stage"
        switch ($stage) {
            'idle' { Start-Sleep -Seconds $IdleSeconds }
            'symbols' {
                # One-time table of every function object and its native entry point.
                Send-BridgeCommand 'symbols'
                Start-Sleep -Seconds 4
                $table = Join-Path $root 'logs/native-symbols.tsv'
                if (Test-Path -LiteralPath $table) { Copy-Item -LiteralPath $table -Destination (Join-Path $root "logs/native-symbols-$Tag.tsv") -Force; Write-Output "symbols: $((Get-Content -LiteralPath $table | Measure-Object -Line).Lines) rows" }
            }
            'census' {
                # Log every server call the engine absorbs from the local controller and bodies from here on.
                Send-BridgeCommand 'servercalls'
                Send-BridgeCommand 'aimstate'
            }
            'aim' {
                Probe 'aim-toggle' "{adsToggles:5,durationMs:7000}" 7000
                Send-BridgeCommand 'aimstate'
                Probe 'aim-hold' "{ads:true,fire:'none',durationMs:5000}" 5000
            }
            'recoil' {
                # Starting pistol, 12 rounds: spaced hip shots, a fast string, then aimed shots.
                Probe 'taps'  "{fire:'tap',shots:3,gapMs:1200,durationMs:5500}" 5500
                Probe 'rapid' "{fire:'tap',shots:5,gapMs:220,durationMs:4500}" 4500
                Probe 'ads-taps' "{ads:true,fire:'tap',shots:2,gapMs:1200,durationMs:6500}" 6500
            }
            'move' {
                # Forward, stop, strafe, jump, crouch and walk along a fixed heading with the original inputs.
                Probe 'move-forward' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveForward',value:1},{at:2200,axis:'MoveForward',value:0},{at:2900,axis:'MoveForward',value:-1},{at:4300,axis:'MoveForward',value:0}],durationMs:5200}" 5200
                Probe 'move-strafe' "{record:'move',face:{yaw:0},script:[{at:700,axis:'MoveRight',value:1},{at:1700,axis:'MoveRight',value:-1},{at:2700,axis:'MoveRight',value:0},{at:3100,action:'Jump',event:0},{at:3200,action:'Jump',event:1}],durationMs:5000}" 5000
                Probe 'move-crouch' "{record:'move',face:{yaw:0},script:[{at:700,action:'UseCrouchHold',event:0},{at:1000,axis:'MoveForward',value:1},{at:2200,action:'UseCrouchHold',event:1},{at:3400,axis:'MoveForward',value:0}],durationMs:4600}" 4600
            }
            'dummy' {
                $walk = Invoke-GameFile 'mod/probe/walk-to-dummy.js'
                Write-Output "walk: $walk"
                $deadline = [datetime]::UtcNow.AddSeconds(25)
                do { Start-Sleep -Seconds 2; $state = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';return JSON.stringify(global.probeWalk||{});})();" } while ($state -notmatch '"done":true' -and [datetime]::UtcNow -lt $deadline)
                Write-Output "walk result: $state"
                Start-Sleep -Seconds 1
                Probe 'dummy' "{aimDummy:true,fire:'tap',shots:2,gapMs:1500,durationMs:5500}" 5500
            }
            'leave' {
                # The same hook the original Leave Match confirmation reaches.
                $leave = Invoke-GameScript "(function(){if(typeof GWorld==='undefined')return 'Aux';try{LocalRangeController.LeaveMatch();return JSON.stringify({left:true});}catch(e){return JSON.stringify({left:false,error:String(e)});}})();"
                Write-Output "leave: $leave"
                $returned = Wait-LogCount 'Main menu ready' 2 60
                Write-Output ("menu return: " + $(if ($returned) { 'launcher reports the main menu ready again' } elseif (Test-GameAlive) { 'launcher did not report the menu ready (see its log)' } else { 'THE GAME ENDED while returning to the menu' }))
                # Watch the menu for half a minute: the third session on November 26 ended about four seconds after this point.
                $watchUntil = [datetime]::UtcNow.AddSeconds(30)
                while ((Test-GameAlive) -and [datetime]::UtcNow -lt $watchUntil) { Start-Sleep -Seconds 1 }
                Write-Output ("after leaving: game " + $(if (Test-GameAlive) { 'still running 30 s after leaving the range' } else { 'ENDED after leaving the range' }))
            }
            'reenter' {
                if ((Get-LogCount 'Main menu ready') -lt 2) { Write-Output 'reenter skipped: the menu did not come back'; break }
                if (!(Start-PracticeThroughLobby)) { Write-Output 'reenter: Practice could not be started again'; break }
                $again = Wait-LogCount 'practice range loaded' 2 120
                Write-Output ("reenter: " + $(if ($again) { 'second range entry completed its in-game setup' } else { 'second range entry did NOT complete' }))
                if ($again) { Start-Sleep -Seconds 10; Save 'info-reentry' (Invoke-GameFile 'mod/probe/shot-pipeline-info.js') }
            }
        }
    }
    $outcome = if (Test-GameAlive) { 'completed with the game still running' } else { 'completed; the game had already ended' }
} catch {
    $outcome = "stopped: $_"
} finally {
    Write-Output "session $Tag $outcome"
    $process = Get-Game
    $endedByItself = $process -and $(try { $process.Refresh(); $process.HasExited } catch { $true })
    if (!$KeepOpen -and $process -and !$endedByItself) {
        try { & (Join-Path $PSScriptRoot 'stop-client.ps1') } catch { Write-Output "stop-client: $_" }
    }
    Start-Sleep -Seconds 3
    if ($process) {
        try { $process.Refresh(); if ($process.HasExited) { Write-Output ('game exit code 0x{0:X8} at {1:HH:mm:ss} ({2})' -f $process.ExitCode, $process.ExitTime, $(if ($endedByItself) { 'ended by itself' } else { 'closed by this runner' })) } } catch { Write-Output "exit code unavailable: $_" }
    }
    if (!$launcher.HasExited) { try { Stop-Process -Id $launcher.Id } catch { } }
    Copy-Item -LiteralPath (Join-Path $root 'logs/blackbox.bin') -Destination (Join-Path $root "logs/blackbox-$Tag.bin") -ErrorAction SilentlyContinue
    if ($settingsBefore -and (Test-Path -LiteralPath $settingsFile)) {
        $after = [IO.File]::ReadAllBytes($settingsFile)
        if ([Convert]::ToBase64String($after) -ne [Convert]::ToBase64String($settingsBefore)) {
            [IO.File]::WriteAllBytes($settingsFile, $settingsBefore)
            Write-Output 'saved display settings were changed by this run and have been restored'
        } else { Write-Output 'saved display settings unchanged' }
    }
}
