$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$env:DOTNET_ROOT=Join-Path $root 'runtime/dotnet'
$env:DOTNET_CLI_HOME=Join-Path $root 'runtime/dotnet-home'
$env:NUGET_PACKAGES=Join-Path $root 'runtime/nuget'
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
$fixture=Join-Path $root ('runtime/menu-flow-checks/'+[guid]::NewGuid().ToString('N'))
& (Join-Path $env:DOTNET_ROOT 'dotnet.exe') run --project (Join-Path $PSScriptRoot 'menu-flow-checks/MenuFlowChecks.csproj') -c Release -- $fixture
if($LASTEXITCODE -ne 0){throw 'Menu request checks failed.'}
. (Join-Path $PSScriptRoot 'local-practice-protocol.ps1')
$session=Get-Content (Join-Path $fixture 'local-launch-session.json') -Raw | ConvertFrom-Json
$request=Read-PracticeRequest $session $fixture
if(!$request){throw 'The launcher could not read the backend request.'}
$session.consumedRequestId=$request.id
Write-PracticeSession $session $fixture
if(Read-PracticeRequest $session $fixture){throw 'Consumed request replayed.'}
$session.id=[guid]::NewGuid().ToString('N')
if(Read-PracticeRequest $session $fixture){throw 'Old-session request replayed.'}
Write-Output 'PASS: backend-produced request accepted by launcher; consumed and old-session requests ignored. No game launched.'
