$ErrorActionPreference = 'Stop'
$spectreRoot = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $spectreRoot 'runtime'
$backendDir = Join-Path $runtime 'backend'
$dotnet = Join-Path $runtime 'dotnet/dotnet.exe'
$recordPath = Join-Path $runtime 'backend-process.json'
& (Join-Path $PSScriptRoot 'apply-local-branding.ps1')
$menuConfigChanged = & (Join-Path $PSScriptRoot 'apply-local-menu.ps1')
# A surviving HTTP process does not imply its database survived. Verify/start
# the local database before reusing a backend, so login cannot reach a dead DB.
& (Join-Path $PSScriptRoot 'initialize-local.ps1')
if (!$?) { throw 'Database setup failed.' }
if (Test-Path -LiteralPath $recordPath) {
    $record = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
    $existing = Get-Process -Id $record.id -ErrorAction SilentlyContinue
    if ($existing -and $existing.Path -eq $dotnet -and $existing.StartTime.ToUniversalTime().Ticks -eq ([datetime]$record.started).ToUniversalTime().Ticks) {
        if ($menuConfigChanged -or $existing.StartTime.ToUniversalTime() -lt (Get-Item (Join-Path $backendDir 'Processors.dll')).LastWriteTimeUtc -or $record.localPracticeVersion -ne 1) {
            # Responses are cached at startup. Restart only this recorded project service.
            Stop-Process -Id $existing.Id
            $existing.WaitForExit(5000) | Out-Null
        } else {
            $healthy = $false
            try { $healthy = [bool](Invoke-RestMethod -Uri 'http://127.0.0.1:21330/v1/info' -TimeoutSec 2) } catch { }
            if ($healthy) {
                Write-Output "Project backend and database are ready (PID $($existing.Id))."
                return
            }
            Stop-Process -Id $existing.Id
            $existing.WaitForExit(5000) | Out-Null
        }
    }
}
$env:DOTNET_ROOT = Join-Path $runtime 'dotnet'
$env:DOTNET_CLI_HOME = Join-Path $runtime 'dotnet-home'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:SPECTRE_LOG_DIR = Join-Path $spectreRoot 'logs'
$env:SPECTRE_LOCAL_PRACTICE_ROOT = $runtime
$backendProcess = Start-Process -FilePath $dotnet -ArgumentList ('"' + (Join-Path $backendDir 'BackendServer.dll') + '"') -WorkingDirectory $backendDir -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $spectreRoot 'logs/backend-stdout.log') -RedirectStandardError (Join-Path $spectreRoot 'logs/backend-stderr.log')
@{ id = $backendProcess.Id; started = $backendProcess.StartTime.ToUniversalTime().ToString('o'); executable = $dotnet; localPracticeVersion = 1 } | ConvertTo-Json | Set-Content -LiteralPath $recordPath
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 500
    $backendProcess.Refresh()
    if ($backendProcess.HasExited) { throw "Backend exited with code $($backendProcess.ExitCode). See logs/backend-stderr.log." }
    try {
        $info = Invoke-RestMethod -Uri 'http://127.0.0.1:21330/v1/info' -TimeoutSec 2
        if ($info) { Write-Output "Local backend is responding at http://127.0.0.1:21330 (PID $($backendProcess.Id))."; exit 0 }
    } catch { }
}
throw 'Backend did not become ready within the startup check. See the project logs.'
