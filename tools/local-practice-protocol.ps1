function Write-PracticeSession($Session, [string]$Runtime) {
    $path=Join-Path $Runtime 'local-launch-session.json'
    # Use an exclusive write, paired with the backend's retrying reader.
    # ReplaceFile failed consistently on this runtime directory after travel.
    # An exclusive handle prevents readers observing a partly written JSON record.
    $deadline=[datetime]::UtcNow.AddSeconds(15)
    do {
        $stream=$null
        try {
            $stream=[IO.File]::Open($path,'OpenOrCreate','Write','None')
            $Session.heartbeatUtc=[datetime]::UtcNow.ToString('o')
            $bytes=[Text.UTF8Encoding]::new($false).GetBytes(($Session | ConvertTo-Json))
            $stream.Write($bytes,0,$bytes.Length)
            $stream.SetLength($bytes.Length)
            $stream.Flush()
            break
        } catch [IO.IOException] {
            if([datetime]::UtcNow -ge $deadline){throw}
        } finally {if($stream){$stream.Dispose()}}
        # A travel-time sharing conflict outlasted the old three-second window.
        # Keep the heartbeat truthful and never let a reader see partial JSON.
        Start-Sleep -Milliseconds 100
    } while($true)
}

function Read-PracticeRequest($Session, [string]$Runtime) {
    $path=Join-Path $Runtime 'local-practice-request.json'
    if(!(Test-Path -LiteralPath $path)){return $null}
    $request=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    if($Session.state -ne 'menu' -or $request.sessionId -ne $Session.id -or
       $request.id -eq $Session.consumedRequestId){return $null}
    $guidValue=[guid]::Empty
    if(![guid]::TryParse($request.id,[ref]$guidValue)){throw 'Invalid local Practice request ID.'}
    if($request.map -ne '/Game/Maps/Production/ShootingRange/ShootingRange_P'){throw 'Unsupported local Practice map.'}
    if(([datetime]$request.createdUtc).ToUniversalTime() -lt ([datetime]$Session.startedUtc).ToUniversalTime()){
        throw 'Practice request predates this launcher session.'
    }
    return $request
}
