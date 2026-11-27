# Builds and checks local files only. This script never starts or attaches to Spectre.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$zig = Join-Path $root 'runtime/zig/zig-windows-x86_64-0.13.0/zig.exe'
Push-Location $root
try {
    python tools/prepare-native-copies.py
    if ($LASTEXITCODE -ne 0) { throw 'Original function relocation audit failed.' }
    & $zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions -o runtime/native/LocalPagePrimer-v3.dll tools/LocalPagePrimer.cpp
    if ($LASTEXITCODE -ne 0) { throw 'Original code-page initialization helper compilation failed.' }
    & $zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions -o runtime/native/LocalRangeBridge-v47.dll tools/LocalRangeBridge.cpp -luser32 -ldbghelp
    if ($LASTEXITCODE -ne 0) { throw 'Recovery bridge compilation failed.' }
    & $zig cc -x c++ -O2 -fms-extensions -fno-exceptions -o runtime/native/test-recovery-gates.exe tools/test-recovery-gates.cpp
    if ($LASTEXITCODE -ne 0) { throw 'Isolated recovery test compilation failed.' }
    & './runtime/native/test-recovery-gates.exe' | Tee-Object -FilePath logs/recovery-gates-test.txt
    if ($LASTEXITCODE -ne 0) { throw 'Isolated native recovery test failed.' }
    & $zig cc -x c++ -O2 -fms-extensions -fno-exceptions -o runtime/native/test-local-presentation.exe tools/test-local-presentation.cpp
    if ($LASTEXITCODE -ne 0) { throw 'Presentation test compilation failed.' }
    & './runtime/native/test-local-presentation.exe' | Tee-Object -FilePath logs/local-presentation-test.txt
    if ($LASTEXITCODE -ne 0) { throw 'Presentation restoration test failed.' }
    python tools/audit-recovery.py
    if ($LASTEXITCODE -ne 0) { throw 'Original-client file audit failed.' }
    node --check mod/recovery-status.js
    if ($LASTEXITCODE -ne 0) { throw 'Recovery status script syntax check failed.' }
    node --check mod/configure-native-local.js
    if ($LASTEXITCODE -ne 0) { throw 'Native local configuration syntax check failed.' }
    node --check mod/restore-local-offline-ui.js
    if ($LASTEXITCODE -ne 0) { throw 'Local offline UI syntax check failed.' }
    foreach ($script in @('configure-original-shop','configure-local-boundaries','prepare-local-identity-cache','restore-local-buying','restore-local-sponsors','restore-local-puck','restore-local-screen-effects','restore-local-swap-queue','restore-local-grenades','restore-local-dummy-lifecycle','restore-local-navigation','finish-local-practice-queue')) {
        node --check "mod/$script.js"
        if ($LASTEXITCODE -ne 0) { throw "Script syntax check failed: $script" }
    }
    . (Join-Path $PSScriptRoot 'launcher-build.ps1')
    Register-LauncherBuild -NativeDirectory (Join-Path $root 'runtime/native') -Version 47 -File 'LocalRangeBridge-v47.dll'
    Write-Output 'Offline checks passed. No game was launched. Gameplay remains unverified.'
} finally { Pop-Location }




