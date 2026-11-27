$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'local-practice-protocol.ps1')
$root=Split-Path $PSScriptRoot -Parent
$fixture=Join-Path $root ('runtime/menu-flow-checks/'+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path $fixture
$session=@{id=[guid]::NewGuid().ToString('N');startedUtc=[datetime]::UtcNow.ToString('o');heartbeatUtc='';state='menu';consumedRequestId=''}
Write-PracticeSession $session $fixture
$path=Join-Path $fixture 'local-launch-session.json'
$holder=Start-Job -ArgumentList $path -ScriptBlock {
    param($path)
    $stream=[IO.File]::Open($path,'Open','Read','Read')
    try { 'locked'; Start-Sleep -Seconds 5 } finally {$stream.Dispose()}
}
try {
    $deadline=[datetime]::UtcNow.AddSeconds(10)
    do {
        $ready=@(Receive-Job $holder -Keep)
        if($ready -contains 'locked'){break}
        if([datetime]::UtcNow -ge $deadline){throw 'Lock fixture did not start.'}
        Start-Sleep -Milliseconds 50
    } while($true)
    $start=[datetime]::UtcNow
    $session.state='loading-range'
    Write-PracticeSession $session $fixture
    $elapsed=([datetime]::UtcNow-$start).TotalSeconds
    $saved=Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    if($elapsed -lt 3 -or $saved.state -ne 'loading-range' -or $saved.id -ne $session.id){throw 'Contended session write did not preserve the record.'}
    if(([datetime]$saved.heartbeatUtc).ToUniversalTime() -lt $start.AddSeconds(3)){throw 'Heartbeat was generated before the lock cleared.'}
    Write-Output "PASS: session write survived a five-second reader lock; complete JSON and fresh heartbeat ($([math]::Round($elapsed,2)) seconds)."
} finally {
    Stop-Job $holder
    Remove-Job $holder
}
