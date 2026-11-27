$ErrorActionPreference = 'Stop'
$spectreRoot = Split-Path $PSScriptRoot -Parent
$env:DOTNET_ROOT = Join-Path $spectreRoot 'runtime/dotnet'
$env:DOTNET_CLI_HOME = Join-Path $spectreRoot 'runtime/dotnet-home'
$env:NUGET_PACKAGES = Join-Path $spectreRoot 'runtime/nuget'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_NOLOGO = '1'
# The upstream Processors project enables its local test identity support
# only when this MSBuild property is explicitly passed for Release builds.
& (Join-Path $env:DOTNET_ROOT 'dotnet.exe') publish (Join-Path $spectreRoot 'upstream/PragmaBackend-current/BackendServer/BackendServer.csproj') -c Release -p:DO_TICKET_BYPASS=true -o (Join-Path $spectreRoot 'runtime/backend') --nologo *> (Join-Path $spectreRoot 'logs/backend-build.log')
if ($LASTEXITCODE -ne 0) { Get-Content (Join-Path $spectreRoot 'logs/backend-build.log') -Tail 30; throw 'Backend build failed.' }
& (Join-Path $PSScriptRoot 'apply-local-branding.ps1')
$null = & (Join-Path $PSScriptRoot 'apply-local-menu.ps1')
Write-Output 'Local backend build succeeded.'
