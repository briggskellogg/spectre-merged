# File-only. Dot-sourcing never starts or inspects a process.
# The range setup the bridge runs in one in-game pass (builds from v51).
# Each line: kind (S script, C native command), retry-while-initializing flag,
# target, then up to two strings the step's result must contain. The steps,
# their order and their success conditions match the step-by-step launcher path
# kept in start-merged.ps1 for earlier builds.
function Get-RangeSetupSteps {
    $q = [char]34
    function T([string]$Key, [string]$Value = 'true') { "$q$Key$q" + ':' + $Value }
    $installed = T 'installed'
    return @(
        @('S','0','mod/candidate/arm-practice-readiness.js',(((T 'installed'),(T 'pending'),(T 'blocked')) -join ',')),
        @('S','0','mod/recovery-status.js',(T 'cleanBaseline')),
        @('C','0','recoverylocal'),
        @('S','0','mod/configure-local-range.js',(T 'healthTracking' ($q + 'false' + $q))),
        @('S','0','mod/configure-original-shop.js',(T 'configured')),
        @('S','0','mod/configure-native-local.js',(T 'configured'),(T 'firstPerson')),
        @('S','0','mod/restore-local-input-preferences.js',$installed,(T 'matchesSaved')),
        @('S','0','mod/configure-local-boundaries.js',(T 'configured'),(T 'doorClosed')),
        @('S','0','mod/prepare-local-identity-cache.js',(T 'prepared'),(T 'standalone')),
        # Live v51 run: localpresentation was rejected in the same pass as
        # recoverylocal and accepted about 200 ms later, so these native steps may
        # wait for the game's own simulation to catch up.
        @('C','1','overlapidentity'),
        @('C','1','localpresentation'),
        @('C','1','restoreweapons'),
        @('S','0','mod/restore-local-buying.js',$installed),
        @('S','0','mod/restore-local-sponsors.js',$installed,(T 'errors' '[]')),
        @('S','0','mod/restore-local-puck.js',$installed),
        @('S','0','mod/restore-local-screen-effects.js',$installed),
        @('S','0','mod/restore-local-swap-queue.js',$installed),
        @('S','0','mod/restore-local-grenades.js',$installed),
        @('S','0','mod/restore-local-dummy-lifecycle.js',$installed),
        @('S','0','mod/restore-local-offline-ui.js',$installed),
        @('S','0','mod/restore-local-navigation.js',$installed),
        @('S','0','mod/recovery-status.js',(T 'cleanBaseline')),
        @('C','1','weaponpresentationstatus'),
        @('S','0','mod/candidate/synchronize-practice-audio-state.js',(T 'synchronized')),
        @('S','1','mod/candidate/finish-practice-readiness.js',(T 'ready'))
    )
}

function Write-RangeSetupManifest([string]$Path) {
    $lines = foreach ($step in (Get-RangeSetupSteps)) { $step -join "`t" }
    [IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))
}
