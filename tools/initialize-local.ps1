$ErrorActionPreference = 'Stop'
$spectreRoot = Split-Path $PSScriptRoot -Parent
$runtime = Join-Path $spectreRoot 'runtime'
$pgBin = Join-Path $runtime 'pgsql/bin'
$data = Join-Path $runtime 'postgres-data'
$configPath = Join-Path $runtime 'local-settings.json'

if (!(Test-Path -LiteralPath $configPath)) {
    $secretBytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($secretBytes)
    $rng.Dispose()
    [ordered]@{ database = 'pragmabackend'; port = 55432; username = 'postgres'; password = [Convert]::ToBase64String($secretBytes) } |
        ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding utf8
}
$local = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
$env:PGPASSWORD = $local.password
try {
    if (!(Test-Path -LiteralPath (Join-Path $data 'PG_VERSION'))) {
        $passwordFile = Join-Path $runtime 'initdb-password.tmp'
        try {
            [IO.File]::WriteAllText($passwordFile, $local.password)
            & (Join-Path $pgBin 'initdb.exe') -D $data -U $local.username --pwfile=$passwordFile --auth=scram-sha-256 --encoding=UTF8 --locale=C
            if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed.' }
        } finally {
            if (Test-Path -LiteralPath $passwordFile) { Remove-Item -LiteralPath $passwordFile }
        }
        Add-Content -LiteralPath (Join-Path $data 'postgresql.conf') -Value "`nlisten_addresses = '127.0.0.1'`nport = $($local.port)`n"
    }
    & (Join-Path $pgBin 'pg_ctl.exe') status -D $data *> $null
    if ($LASTEXITCODE -ne 0) {
        & (Join-Path $pgBin 'pg_ctl.exe') start -D $data -l (Join-Path $spectreRoot 'logs/postgres.log') -w
        if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL startup failed.' }
    }
    $exists = & (Join-Path $pgBin 'psql.exe') -h 127.0.0.1 -p $local.port -U $local.username -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'pragmabackend'"
    if ($LASTEXITCODE -ne 0) { throw 'Could not query PostgreSQL.' }
    if ($exists -ne '1') {
        & (Join-Path $pgBin 'createdb.exe') -h 127.0.0.1 -p $local.port -U $local.username $local.database
        if ($LASTEXITCODE -ne 0) { throw 'Could not create backend database.' }
    }
    # Standard input preserves SQL identifier quotes in both Windows PowerShell 5 and PowerShell 7.
    'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS hstore;' |
        & (Join-Path $pgBin 'psql.exe') -h 127.0.0.1 -p $local.port -U $local.username -d $local.database -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) { throw 'Could not create required database extensions.' }
} finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }

$backendResources = Join-Path $runtime 'backend/resources'
New-Item -ItemType Directory -Path $backendResources -Force | Out-Null
$config = Get-Content -LiteralPath (Join-Path $spectreRoot 'upstream/PragmaBackend-current/BackendServer/resources/env.example.json') -Raw | ConvertFrom-Json
$config.DB_DATABASE = $local.database
$config.DB_HOST = '127.0.0.1'
$config.DB_PORT = $local.port
$config.DB_USERNAME = $local.username
$config.DB_PASSWORD = $local.password
$config.DB_CONNECT_TIMEOUT_S = 10
$config.STEAM_AUTH_WHITELIST = '76561199012345678'
foreach ($endpoint in $config.Kestrel.Endpoints.PSObject.Properties) {
    $endpoint.Value.Url = $endpoint.Value.Url.Replace('0.0.0.0', '127.0.0.1')
}
$config | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $backendResources 'env.json') -Encoding utf8
Write-Output 'Local database initialized and backend configuration saved.'
