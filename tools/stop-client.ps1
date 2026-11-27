$ErrorActionPreference = 'Stop'
$spectreRoot = Split-Path $PSScriptRoot -Parent
$recordPath = Join-Path $spectreRoot 'runtime/client-process.json'
if (Test-Path -LiteralPath $recordPath) {
    $record = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
    $expectedExe = Join-Path $spectreRoot 'runtime/client/LATEST_STOCK/Spectre/Binaries/Win64/SpectreClient-Win64-Shipping.exe'
    $client = Get-Process -Id $record.id -ErrorAction SilentlyContinue
    if ($client) {
        if ($client.Path -ne $expectedExe -or $client.StartTime.ToUniversalTime().Ticks -ne ([datetime]$record.started).ToUniversalTime().Ticks) { throw 'Process identity differs from the recorded test client; no process stopped.' }
        Stop-Process -Id $client.Id
        $client.WaitForExit(5000) | Out-Null
        Write-Output 'Project test client stopped.'
    } else { Write-Output 'Project client is already stopped.' }
} else { Write-Output 'No recorded project client to stop.' }
$loaderRecordPath = Join-Path $spectreRoot 'runtime/loader-process.json'
if (Test-Path -LiteralPath $loaderRecordPath) {
    $loaderRecord = Get-Content -LiteralPath $loaderRecordPath -Raw | ConvertFrom-Json
    $loader = Get-Process -Id $loaderRecord.id -ErrorAction SilentlyContinue
    $expectedLoader = Join-Path $spectreRoot 'runtime/sse/SmartSteamLoader_x64.exe'
    if ($loader) {
        if ($loader.Path -ne $expectedLoader -or $loader.StartTime.ToUniversalTime().Ticks -ne ([datetime]$loaderRecord.started).ToUniversalTime().Ticks) { throw 'Loader identity differs from the recorded project process; no loader stopped.' }
        Stop-Process -Id $loader.Id
        $loader.WaitForExit(5000) | Out-Null
        Write-Output 'Project loader stopped.'
    }
}
