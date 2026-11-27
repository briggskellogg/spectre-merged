param([Parameter(Mandatory=$true)][ValidateSet('status','legacyinput','bufferedinput','offlineclient','localpresentation','firepress','firerelease','aimpress','aimrelease','crouchpress','crouchrelease','jumppress','jumprelease','sprintpress','sprintrelease','zoompress','zoomrelease','grantweapon','restoreweapons','shottrace')][string]$Command)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$record=Get-Content (Join-Path $root 'runtime/client-process.json') -Raw | ConvertFrom-Json
$game=Get-Process -Id $record.id -ErrorAction Stop
if($game.Path -ne $record.executable -or $game.StartTime.ToUniversalTime().Ticks -ne ([datetime]$record.started).ToUniversalTime().Ticks){throw 'The recorded game process has changed.'}
$lock=$null
try {
    $deadline=[datetime]::UtcNow.AddSeconds(10)
    do {
        try {$lock=[IO.File]::Open((Join-Path $root 'runtime/local-command.lock'),'OpenOrCreate','ReadWrite','None')}
        catch [IO.IOException] {if([datetime]::UtcNow -ge $deadline){throw}; Start-Sleep -Milliseconds 100}
    }while(!$lock)
    $request=[guid]::NewGuid().ToString('N')+':'+$Command
    [IO.File]::WriteAllText((Join-Path $root 'runtime/native-command-v9.txt'),$request)
    Start-Sleep -Milliseconds 1600
    Write-Output $request
} finally {if($lock){$lock.Dispose()}}

