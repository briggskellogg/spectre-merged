param([Parameter(Mandatory=$true)][string]$File, [int]$TimeoutSeconds=10)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$mailboxLock=$null
try {
    $lockDeadline=[datetime]::UtcNow.AddSeconds($TimeoutSeconds)
    do {
        try { $mailboxLock=[IO.File]::Open((Join-Path $root 'runtime/local-command.lock'),'OpenOrCreate','ReadWrite','None') }
        catch [IO.IOException] { if([datetime]::UtcNow -ge $lockDeadline){throw [TimeoutException]::new('Local script mailbox is busy.')}; Start-Sleep -Milliseconds 200 }
    } while(!$mailboxLock)
$source=(Resolve-Path -LiteralPath $File).Path
$text=[IO.File]::ReadAllText($source)
if ([Text.Encoding]::UTF8.GetByteCount($text) -gt 65534) { throw 'Local script exceeds the bridge size limit.' }
$record=Get-Content -LiteralPath (Join-Path $root 'runtime/client-process.json') -Raw | ConvertFrom-Json
$client=Get-Process -Id $record.id -ErrorAction Stop
if ($client.StartTime.ToUniversalTime().Ticks -ne ([datetime]$record.started).ToUniversalTime().Ticks) { throw 'The recorded game process has changed.' }
$result=Join-Path $root 'logs/local-script-result.txt'
$previous=if(Test-Path -LiteralPath $result){(Get-Item -LiteralPath $result).LastWriteTimeUtc.Ticks}else{0}
[IO.File]::WriteAllText((Join-Path $root 'runtime/local-probe.js'),$text,[Text.UTF8Encoding]::new($false))
$request=[guid]::NewGuid().ToString('N')+':script'
[IO.File]::WriteAllText((Join-Path $root 'runtime/native-command-v9.txt'),$request)
$deadline=[datetime]::UtcNow.AddSeconds($TimeoutSeconds)
do {
    Start-Sleep -Milliseconds 250
    $client.Refresh()
    if($client.HasExited){throw 'The project game exited while running the local script.'}
    if((Test-Path -LiteralPath $result) -and (Get-Item -LiteralPath $result).LastWriteTimeUtc.Ticks -gt $previous){
        $reply=Get-Content -LiteralPath $result -Raw
        if($reply -match ('(?m)^Completed '+[regex]::Escape($request)+'\r?$')) {
            $reply -split '\r?\n' | Where-Object { $_ -notlike 'Completed *' }
            return
        }
    }
}while([datetime]::UtcNow -lt $deadline)
throw 'The local game did not return a script result before the timeout.'
} finally { if($mailboxLock){$mailboxLock.Dispose()} }
