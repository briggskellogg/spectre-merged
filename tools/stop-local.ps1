$ErrorActionPreference = 'Stop'
$spectreRoot = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $spectreRoot 'runtime'
$recordPath = Join-Path $runtime 'backend-process.json'
if (Test-Path -LiteralPath $recordPath) {
    $record = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
    $backendProcess = Get-Process -Id $record.id -ErrorAction SilentlyContinue
    if ($backendProcess -and $backendProcess.Path -eq $record.executable -and $backendProcess.StartTime.ToUniversalTime().Ticks -eq ([datetime]$record.started).ToUniversalTime().Ticks) {
        Stop-Process -Id $backendProcess.Id
        Write-Output 'Project backend stopped.'
    }
}
& (Join-Path $runtime 'pgsql/bin/pg_ctl.exe') status -D (Join-Path $runtime 'postgres-data') *> $null
if ($LASTEXITCODE -eq 0) {
    & (Join-Path $runtime 'pgsql/bin/pg_ctl.exe') stop -D (Join-Path $runtime 'postgres-data') -m fast -w
    if ($LASTEXITCODE -ne 0) { throw 'Could not stop the project database; check its status.' }
}
