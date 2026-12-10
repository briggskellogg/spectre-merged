param([string]$Tag, [string]$Command, [string]$Patch = '', [switch]$CheckOnly, [string]$Argument = '')
# -Argument: one build number handed to the command (the ability measuring commands take it), or nothing.
if ($Argument -notmatch '^[0-9]*$') { "NOT STARTED: -Argument takes a build number or nothing"; exit 1 }
# Checks before an unattended session, then starts its command as a process of its own. Starts nothing unless every
# check holds. Never forces anything: a game left running, a transcript of the same tag, changed key files or a patch
# that does not fit each stop it here.
$ErrorActionPreference = 'Stop'
$root = 'C:\Users\FLP02\Documents\MineScape\SpectreMerge'
Set-Location -LiteralPath $root
$bad = @()
$saved = Join-Path $env:LOCALAPPDATA 'Spectre\Saved'
$live = @{ 'Input.ini' = (Join-Path $saved 'Config\WindowsClient\Input.ini'); 'SpectreSettings.sav' = (Join-Path $saved 'SaveGames\SpectreSettings.sav') }
foreach ($name in $live.Keys) {
    $b = Get-ChildItem -Path (Join-Path $root 'runtime\player-settings\2026-11-29-2032') -Recurse -Filter $name | Select-Object -First 1
    $same = (Get-FileHash -Algorithm SHA256 -LiteralPath $live[$name]).Hash -eq (Get-FileHash -Algorithm SHA256 -LiteralPath $b.FullName).Hash
    "{0}: {1}" -f $name, $(if ($same) { 'same as the backup' } else { 'DIFFERS from the backup' })
    if (-not $same) { $bad += "$name differs from the backup" }
}
$game = @(Get-Process | Where-Object { $_.ProcessName -like '*Spectre*' })
"game processes: $($game.Count)"
if ($game.Count) { $bad += 'a game process is running' }
# Applications the owner had in front when a session was refused: no session starts while one of them still runs,
# in front or not. Their names stay in a local file under logs (which is not in the repository), one per line.
$holdFile = Join-Path $root 'logs\hold-while-running.txt'
if (Test-Path -LiteralPath $holdFile) {
    $held = @(Get-Content -LiteralPath $holdFile | Where-Object { $_ -and (Get-Process -Name $_ -ErrorAction SilentlyContinue) })
    "applications on the hold list still running: $($held.Count)"
    if ($held.Count) { $bad += 'an application of the owner that was in front at an earlier refusal is still running' }
}
$transcript = Join-Path $root "logs\hands-off-$Tag.txt"
if (Test-Path -LiteralPath $transcript) { $bad += "a transcript of $Tag exists" }
if (-not (Test-Path -LiteralPath (Join-Path $root $Command))) { $bad += "no command $Command" }
"latest-build.json: " + (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $root 'runtime\native\latest-build.json')).Hash.Substring(0, 16).ToLower() + ' (v' + ((Get-Content -LiteralPath (Join-Path $root 'runtime\native\latest-build.json') -Raw | ConvertFrom-Json).version) + ')'
if ($Patch) {
    & git -c core.autocrlf=false apply --check $Patch 2>&1 | Out-Null
    "patch fits: $($LASTEXITCODE -eq 0)"
    if ($LASTEXITCODE -ne 0) { $bad += 'the session patch does not fit' }
}
"changed in the tree among runner, launcher, step list: " + ((& git status --short -- tools/run-hands-off-session.ps1 tools/start-merged.ps1 tools/range-setup-manifest.ps1) -join '; ')
if ($bad.Count) { "NOT STARTED: " + ($bad -join '; '); exit 1 }
if ($CheckOnly) { 'checks hold; nothing started (check only)'; exit 0 }
$cmd = Join-Path $root $Command
$p = Start-Process -FilePath "$env:SystemRoot\System32\cmd.exe" -ArgumentList '/c', (('"{0}"' -f $cmd) + $(if ($Argument) { " $Argument" } else { '' })) -WorkingDirectory $root -WindowStyle Minimized -PassThru
"started $Tag at $(Get-Date -Format 'HH:mm:ss') as process $($p.Id)"
