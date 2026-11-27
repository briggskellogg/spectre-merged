# Isolated file fixtures only. No DLL is loaded and no launcher is executed.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'launcher-build.ps1')
$project = Split-Path $PSScriptRoot -Parent
$fixture = Join-Path $project ('runtime/launcher-selection-test-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $fixture
function Require($Value, [string]$Message) { if (!$Value) { throw $Message } }
function Must-Fail([scriptblock]$Action) {
    $failed = $false
    try { & $Action } catch { $failed = $true }
    Require $failed 'Expected selection to reject invalid/incomplete build.'
}
try {
    foreach ($version in @(47,48,49)) {
        [IO.File]::WriteAllText((Join-Path $fixture "LocalRangeBridge-v$version.dll"),"fixture-$version")
    }
    Register-LauncherBuild $fixture 47 'LocalRangeBridge-v47.dll'
    Require ((Get-LatestLauncherBuild $fixture).version -eq 47) 'Initial baseline selection failed.'
    Register-LauncherBuild $fixture 49 'LocalRangeBridge-v49.dll' $true $true $true 'v49'
    $latest = Get-LatestLauncherBuild $fixture
    Require ($latest.version -eq 49 -and $latest.readiness -and $latest.weaponEffects -and $latest.firingPresentation) 'Latest build capabilities were lost.'
    Register-LauncherBuild $fixture 48 'LocalRangeBridge-v48.dll' $true $true $false 'v48'
    Require ((Get-LatestLauncherBuild $fixture).version -eq 49) 'An older comparison build downgraded the launcher.'
    $dll = Join-Path $fixture 'LocalRangeBridge-v49.dll'
    [IO.File]::WriteAllText($dll,'rebuilt-49')
    Must-Fail { Get-LatestLauncherBuild $fixture }
    Register-LauncherBuild $fixture 49 'LocalRangeBridge-v49.dll' $true $true $true 'v49'
    Require ((Get-LatestLauncherBuild $fixture).sha256 -ne $latest.sha256) 'Completed rebuild did not refresh its hash.'
    Must-Fail { Register-LauncherBuild $fixture 50 'LocalRangeBridge-v50.dll' }
    Require ((Get-LatestLauncherBuild $fixture).version -eq 49) 'Missing build changed the selection.'
    Must-Fail { Register-LauncherBuild $fixture 49 'LocalRangeBridge-v49.dll' $false $false $true 'v49' }
    $invalid = Get-LatestLauncherBuild $fixture
    $invalid.file = '../outside.dll'
    Must-Fail { Assert-LauncherBuild $fixture $invalid }
    Require ((Get-LatestLauncherBuild $fixture).version -eq 49) 'Invalid build modified the valid record.'
    Write-Output 'PASS: newest version, startup capabilities, no downgrade, changed-file rejection, completed rebuild, missing build, invalid capabilities and path validation. No game launched.'
} finally {
    # Delete only direct fixture files, then its empty directory; never recursive.
    Get-ChildItem -LiteralPath $fixture -File | ForEach-Object { Remove-Item -LiteralPath $_.FullName }
    Remove-Item -LiteralPath $fixture
}
