# Offline only: writes a separate candidate DLL; never launches/attaches.
param([switch]$FiringPresentation, [int]$Version=0, [switch]$Stage)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$zig = Join-Path $root 'runtime/zig/zig-windows-x86_64-0.13.0/zig.exe'
$baseline = Join-Path $root 'runtime/native/LocalRangeBridge-v47.dll'
$before = (Get-FileHash -LiteralPath $baseline -Algorithm SHA256).Hash
$priorCache = $env:ZIG_GLOBAL_CACHE_DIR
$env:ZIG_GLOBAL_CACHE_DIR = Join-Path $root 'runtime/zig-cache'
Push-Location $root
try {
    python tools/prepare-native-copies.py
    if ($LASTEXITCODE -ne 0) { throw 'Original function relocation checks failed.' }
    python tools/audit-weapon-presentation.py
    if ($LASTEXITCODE -ne 0) { throw 'Saved weapon presentation evidence checks failed.' }
    & $zig cc -x c++ -O2 -fms-extensions -fno-exceptions -o runtime/native/test-weapon-native-copies.exe tools/test-weapon-native-copies.cpp
    if ($LASTEXITCODE -ne 0) { throw 'Isolated native-copy test compilation failed.' }
    & './runtime/native/test-weapon-native-copies.exe' | Tee-Object -FilePath logs/weapon-native-copy-tests.txt
    if ($LASTEXITCODE -ne 0) { throw 'Isolated native-copy checks failed.' }
    if (!$Version) { $Version = if ($FiringPresentation) { 50 } else { 48 } }
    if (($FiringPresentation -and $Version -lt 49) -or (!$FiringPresentation -and $Version -ne 48)) { throw 'Invalid presentation build version.' }
    $output = "runtime/native/LocalRangeBridge-v$Version-candidate.dll"
    $staged = "runtime/native/LocalRangeBridge-v$Version-staging.dll"
    $defines = @('-DSPECTRE_WEAPON_FX_CANDIDATE=1')
    if ($FiringPresentation) {
        $defines += '-DSPECTRE_WEAPON_FIRE_CANDIDATE=1'
        $defines += "-DSPECTRE_PRESENTATION_BUILD=$Version"
    }
    & $zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions @defines -o $staged tools/LocalRangeBridge.cpp -luser32 -ldbghelp
    if ($LASTEXITCODE -ne 0) { throw 'Candidate bridge compilation failed.' }
    if ((Get-FileHash -LiteralPath $baseline -Algorithm SHA256).Hash -ne $before) { throw 'Baseline DLL changed unexpectedly.' }
    # Failed compilation leaves the selected completed DLL intact. An in-use
    # destination fails here, before publishing a mismatched build record.
    if (Test-Path -LiteralPath $output) { [IO.File]::Replace((Join-Path $root $staged),(Join-Path $root $output),[NullString]::Value) }
    else { [IO.File]::Move((Join-Path $root $staged),(Join-Path $root $output)) }
    . (Join-Path $PSScriptRoot 'launcher-build.ps1')
    Register-LauncherBuild -NativeDirectory (Join-Path $root 'runtime/native') -Version $Version -File ([IO.Path]::GetFileName($output)) -Readiness $true -WeaponEffects $true -FiringPresentation ([bool]$FiringPresentation) -StatusVersion "v$Version" -Lifecycle ($Version -ge 51) -Staged ([bool]$Stage)
    if ($Stage) { Write-Output "Staged v$Version for testing (start-merged.ps1 -BuildVersion $Version). The desktop launch target is unchanged." }
    else { Write-Output 'Desktop launcher will select the newest completed build automatically.' }
    Write-Output 'Candidate compiled separately. Live behavior and runtime unwind verification remain untested. No game was launched.'
} finally {
    Pop-Location
    $env:ZIG_GLOBAL_CACHE_DIR = $priorCache
    if ((Get-FileHash -LiteralPath $baseline -Algorithm SHA256).Hash -ne $before) { throw 'Baseline DLL changed unexpectedly.' }
}
