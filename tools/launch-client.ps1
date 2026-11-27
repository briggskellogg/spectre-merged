param([string]$Map = '', [switch]$OverrideStartupMap, [switch]$WindowedTest)
$ErrorActionPreference = 'Stop'
function Get-LocalSha256([string]$FilePath) {
    $stream = [IO.File]::OpenRead($FilePath)
    $hasher = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-', '') }
    finally { $hasher.Dispose(); $stream.Dispose() }
}
$spectreRoot = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $spectreRoot 'runtime'
$gameBin = Join-Path $runtime 'client/LATEST_STOCK/Spectre/Binaries/Win64'
$gameExe = Join-Path $gameBin 'SpectreClient-Win64-Shipping.exe'
$existingGame = Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $gameExe }
if ($existingGame) { throw "The project client is already running (PID $($existingGame.Id)); close it before launching another test." }
$patch = Join-Path $spectreRoot 'downloads/BEClient_x64-1.0.dll'
if ((Get-LocalSha256 $patch) -ne '35F0C36517A6C919D74E33F0A414785D8743BFA371D7ECB61CC065CEB7F9BDB8') { throw 'Unexpected community patch hash.' }
$backup = Join-Path $runtime 'backups/BEClient_x64-stock.dll'
New-Item -ItemType Directory -Force -Path (Split-Path $backup -Parent) | Out-Null
$installedPatch = Join-Path $gameBin 'BattlEye/BEClient_x64.dll'
if (!(Test-Path -LiteralPath $backup)) { Copy-Item -LiteralPath $installedPatch -Destination $backup }
if ((Get-LocalSha256 $installedPatch) -ne (Get-LocalSha256 $patch)) {
    Copy-Item -LiteralPath $patch -Destination $installedPatch -Force
}

$sseDir = Join-Path $runtime 'sse'
New-Item -ItemType Directory -Force -Path $sseDir | Out-Null
foreach ($filename in @('SmartSteamLoader_x64.exe', 'SmartSteamEmu64.dll')) {
    $source = Join-Path $spectreRoot "upstream/SpectreLauncher-0.2.4/src-tauri/assets/sse/$filename"
    $target = Join-Path $sseDir $filename
    if (!(Test-Path -LiteralPath $target) -or (Get-LocalSha256 $source) -ne (Get-LocalSha256 $target)) {
        Copy-Item -LiteralPath $source -Destination $target -Force
    }
}
$userDir = Join-Path $runtime 'client-user'
New-Item -ItemType Directory -Force -Path $userDir | Out-Null
$gameLog = Join-Path $spectreRoot 'logs/SpectreClient.log'
$arguments = "-PragmaBackendAddress=http://127.0.0.1:21330 -PragmaEnvironment=live -MULTIHOME=127.0.0.1 -port=17777 -UserDir=$userDir -abslog=$gameLog -log"
# Normal launches must respect the original saved display mode/resolution.
# Keep the bounded developer window available only as an explicit test option.
if($WindowedTest){$arguments += ' -windowed -ResX=1280 -ResY=720'}
if ($Map) {
    if ($Map -notmatch '^/Game/[A-Za-z0-9_/]+$') { throw 'Map must be a verified /Game/ package path.' }
    $arguments = "$Map $arguments"
    if ($OverrideStartupMap) {
        $arguments += " -ini:Engine:[/Script/EngineSettings.GameMapsSettings]:GameDefaultMap=$Map -ini:Game:[/Script/Spectre.SpectreGameInstance]:WelcomeScreenMap=$Map"
    }
}
if ($gameExe.Contains(' ') -or $sseDir.Contains(' ')) { throw 'This local emulator configuration requires paths without spaces.' }
$ini = @"
[Launcher]
Target = $gameExe
StartIn = $gameBin
CommandLine = $arguments
SteamClientPath64 = SmartSteamEmu64.dll
Persist = 0
InjectDll = 1
ParanoidMode = 0

[SmartSteamEmu]
AppId = 2641470
Language = english
SteamIdGeneration = Manual
ManualSteamId = 76561199012345678
PersonaName = SpectreMergeLocal
Offline = 0
EnableHTTP = 0
EnableOverlay = 0
StorageOnAppdata = 0
SeparateStorageByName = 0
"@
[IO.File]::WriteAllText((Join-Path $sseDir 'SmartSteamEmu.ini'), $ini)
$env:STEAMID = '76561199012345678'
$env:SteamGameId = '2641470'
$env:SteamAppID = '2641470'
$env:SteamOverlayGameId = '2641470'
$loaderProcess = Start-Process -FilePath (Join-Path $sseDir 'SmartSteamLoader_x64.exe') -WorkingDirectory $sseDir -WindowStyle Hidden -PassThru
@{ id = $loaderProcess.Id; started = $loaderProcess.StartTime.ToUniversalTime().ToString('o'); executable = (Join-Path $sseDir 'SmartSteamLoader_x64.exe') } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $runtime 'loader-process.json')
Write-Output "Local client launch requested (loader PID $($loaderProcess.Id))."
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 500
    $gameProcess = Get-Process -Name 'SpectreClient-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $gameExe }
    if ($gameProcess) {
        @{ id = $gameProcess.Id; started = $gameProcess.StartTime.ToUniversalTime().ToString('o'); executable = $gameExe; map = $Map; overrideStartupMap = [bool]$OverrideStartupMap } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $runtime 'client-process.json')
        Write-Output "Spectre process started (PID $($gameProcess.Id))."
        exit 0
    }
    $loaderProcess.Refresh()
    if ($loaderProcess.HasExited) {
        throw "Community loader exited before Spectre was detected (exit code $($loaderProcess.ExitCode))."
    }
}
throw 'The community loader did not start a detectable Spectre process within ten seconds.'
