# Diagnostic session with nobody at the controls. Starts the normal launcher,
# presses the welcome screen's play button through the game's own handler,
# travels to the range, runs the scripted probes, saves their recordings under
# logs/feel-*.json and closes the game again. The game window will appear on
# screen while it runs; nothing should touch mouse or keyboard meanwhile (the
# probes refuse to send input, and stop, if they see the player's hands).
param([string]$Tag = 'auto', [switch]$KeepOpen, [int]$BuildVersion = 0)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $root 'runtime'
$log = Join-Path $root "logs/launcher-$Tag.txt"
if (Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue) { throw 'A Spectre client is already running; close it first.' }
Remove-Item -LiteralPath $log -ErrorAction SilentlyContinue
$arguments = @('-NoLogo','-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'start-merged.ps1'),'-OpenRange')
if ($BuildVersion) { $arguments += @('-BuildVersion',"$BuildVersion") }
$launcher = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru
function Read-Log { if (Test-Path -LiteralPath $log) { try { return [IO.File]::ReadAllText($log) } catch { return '' } } return '' }
function Wait-Log([string]$Pattern, [int]$Seconds, [scriptblock]$Meanwhile = $null) {
    $deadline = [datetime]::UtcNow.AddSeconds($Seconds)
    do {
        $text = Read-Log
        if ($text -match $Pattern) { return }
        $launcher.Refresh()
        if ($launcher.HasExited) { throw "The launcher exited while waiting for '$Pattern'. See $log and $log.err." }
        if ($Meanwhile) { & $Meanwhile }
        Start-Sleep -Seconds 2
    } while ([datetime]::UtcNow -lt $deadline)
    throw "Timed out waiting for '$Pattern'."
}
function Invoke-GameScript([string]$Text, [int]$Timeout = 20) {
    $temp = Join-Path $runtime 'feel-probe-run.js'
    [IO.File]::WriteAllText($temp, $Text, [Text.UTF8Encoding]::new($false))
    $lines = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File $temp -TimeoutSeconds $Timeout
    return ($lines | Where-Object { $_ -match '^[\{\[]' } | Select-Object -Last 1)
}
function Save([string]$Name, [string]$Json) {
    $out = Join-Path $root "logs/feel-$Tag-$Name.json"
    [IO.File]::WriteAllText($out, $Json, [Text.UTF8Encoding]::new($false))
    Write-Output "saved feel-$Tag-$Name.json ($($Json.Length) chars)"
}
function Probe([string]$Name, [string]$Config, [int]$DurationMs) {
    $start = Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-start.js') -Raw
    $started = Invoke-GameScript ("if(typeof GWorld!=='undefined')global.feelProbeConfig=$Config;`n" + $start)
    if ($started -notmatch '"started":true') { Write-Output "probe $Name did not start: $started"; return }
    Start-Sleep -Milliseconds ($DurationMs + 700)
    Save $Name (Invoke-GameScript (Get-Content -LiteralPath (Join-Path $root 'mod/probe/feel-probe-collect.js') -Raw))
}
try {
    Wait-Log 'click PRESS TO PLAY' 240
    # The welcome screen's own play-button handler starts the local login.
    # Pressed once, and only when the button is actually showing.
    $press = "(function(){if(typeof GWorld==='undefined')return 'Aux';try{const pc=LibGameplay.GetPlayerController(GWorld,0),c=pc.GetHUD().GetMenuContainer();if(!String(c).includes('PressToPlay'))return JSON.stringify({pressed:false,container:String(c)});if(global.autoPressAt&&Date.now()-global.autoPressAt<45000)return JSON.stringify({pressed:false,waiting:true});const v=c.PlayButton.GetVisibility();if(v!==0&&v!==4)return JSON.stringify({pressed:false,buttonVisibility:v});global.autoPressAt=Date.now();c.handlePlayButtonClicked();return JSON.stringify({pressed:true});}catch(e){return JSON.stringify({pressed:false,error:String(e)});}})();"
    Wait-Log 'Main menu ready' 180 { try { $null = Invoke-GameScript $press 10 } catch { } }
    Wait-Log 'practice range loaded|Range setup stopped' 240
    if ((Read-Log) -notmatch 'practice range loaded') { throw 'Range setup failed. See the launcher log.' }
    Write-Output (((Read-Log) -split "`r?`n" | Where-Object { $_ -match 'practice range loaded' } | Select-Object -Last 1))
    Start-Sleep -Seconds 4
    Save 'info' (Invoke-GameScript (Get-Content -LiteralPath (Join-Path $root 'mod/probe/shot-pipeline-info.js') -Raw))
    # Starting pistol, 12 rounds. Hip fire: spaced shots, then a fast string.
    Probe 'taps'  "{fire:'tap',shots:3,gapMs:1200,durationMs:5500}" 5500
    Probe 'rapid' "{fire:'tap',shots:5,gapMs:220,durationMs:4500}" 4500
    Probe 'ads'   "{ads:true,fire:'tap',shots:2,gapMs:1200,durationMs:6500}" 6500
    Probe 'adstoggle' "{adsToggles:6,fire:'none',durationMs:7500}" 7500
    # Walk to the dummy along the game's own navigation path, then shoot it:
    # once as the game is configured now, once with the controller as authority.
    $walk = Invoke-GameScript (Get-Content -LiteralPath (Join-Path $runtime 'walk-native-dummy-path.js') -Raw)
    Write-Output "walk: $walk"
    $deadline = [datetime]::UtcNow.AddSeconds(25)
    do { Start-Sleep -Seconds 2; $state = Invoke-GameScript (Get-Content -LiteralPath (Join-Path $runtime 'read-native-dummy-path.js') -Raw) } while ($state -notmatch '"done":true' -and [datetime]::UtcNow -lt $deadline)
    $null = Invoke-GameScript (Get-Content -LiteralPath (Join-Path $runtime 'stop-test-axis-inputs.js') -Raw)
    Start-Sleep -Seconds 1
    Probe 'dummy-now' "{aimDummy:true,fire:'tap',shots:1,gapMs:1500,durationMs:4000}" 4000
    Probe 'dummy-controller-authority' "{aimDummy:true,fire:'tap',shots:1,gapMs:1500,durationMs:4000,authority:['controller']}" 4000
    Save 'info-after' (Invoke-GameScript (Get-Content -LiteralPath (Join-Path $root 'mod/probe/shot-pipeline-info.js') -Raw))
} finally {
    if (!$KeepOpen) {
        try { & (Join-Path $PSScriptRoot 'stop-client.ps1') } catch { Write-Output "stop-client: $_" }
        Start-Sleep -Seconds 2
        if (!$launcher.HasExited) { try { Stop-Process -Id $launcher.Id } catch { } }
    }
}
