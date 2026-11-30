# File-only. Dot-sourcing never starts or inspects a process.
# The range setup the bridge runs in one in-game pass (builds from v51).
# Each line: kind (S script, C native command), retry-while-initializing flag,
# target, then up to two strings the step's result must contain. The steps,
# their order and their success conditions match the step-by-step launcher path
# kept in start-merged.ps1 for earlier builds.
#
# A build is only the bridge DLL; this list is read from the working folder at
# every launch. A step added after a build was verified is therefore limited to
# the builds that passed an unattended run with it, so that an earlier build
# keeps exactly the list it passed with. Without a version the list is the one
# builds v51 to v58 use.
function Get-RangeSetupSteps([int]$BuildVersion = 0) {
    $q = [char]34
    function T([string]$Key, [string]$Value = 'true') { "$q$Key$q" + ':' + $Value }
    $installed = T 'installed'
    $steps = @(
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
    if ($BuildVersion -lt 59) { return $steps }
    # From v59: the shooter is told about hits and kills. The script stands in for
    # the two notifications the dedicated server sent; the game's own handlers pick
    # the sounds. Unattended run 'hits1' of November 27, 2026 passed with the script
    # installed by the test itself; what the run that installs it through this step
    # showed is written in FIRST-PRINCIPLES.md, sixth session.
    $with = New-Object System.Collections.ArrayList
    foreach ($step in $steps) {
        [void]$with.Add($step)
        if ($step[2] -eq 'mod/restore-local-dummy-lifecycle.js') {
            [void]$with.Add(@('S','0','mod/restore-local-damage-feedback.js',$installed,(T 'hooked')))
        }
    }
    if ($BuildVersion -lt 60) { return $with.ToArray() }
    # From v60: when a projectile whose class names an explosion actor explodes, that
    # actor is spawned through the game's own spawn function, for every projectile
    # class and not only the three the grenade factory serves. The script stands in
    # for the one spawn call the dedicated server made. What the unattended run
    # with this step showed is written in FIRST-PRINCIPLES.md, seventh session.
    $more = New-Object System.Collections.ArrayList
    foreach ($step in $with) {
        [void]$more.Add($step)
        if ($step[2] -eq 'mod/restore-local-grenades.js') {
            [void]$more.Add(@('S','0','mod/restore-local-explosion-actors.js',$installed))
            # Also from v60, directly after it: the Hex Barrier's sections, which the dedicated
            # server spawned when the barrier was placed; the script spawns them through the
            # game's own spawn function. What the unattended run with this step showed is
            # written in FIRST-PRINCIPLES.md.
            [void]$more.Add(@('S','0','mod/restore-local-barrier-sections.js',$installed))
        }
        # Also from v60: world and ability sounds. The game's script plays them through the
        # vision manager as "server", which in the client does nothing; the script makes those
        # calls as a client makes them. What the unattended run with this step showed is
        # written in FIRST-PRINCIPLES.md.
        if ($step[2] -eq 'mod/restore-local-screen-effects.js') {
            [void]$more.Add(@('S','0','mod/restore-local-world-sounds.js',$installed))
            # Also from v60, directly after it: sounds for one viewer or team, team voice lines and
            # the kit's sound set, whose script functions are empty in the client; the script plays
            # them through the client's own receiving ends. What the unattended run with this step
            # showed is written in FIRST-PRINCIPLES.md.
            [void]$more.Add(@('S','0','mod/restore-local-more-sounds.js',$installed))
            # Also from v60, directly after it: the one-shot sounds of state-machine operations on the
            # player's own bodies (the body swap's transfer sound), which the dedicated server's copy
            # of each state machine asked for, and the playing of a sound meant for one viewer when
            # that viewer is one of the player's own bodies. What the unattended runs with these two
            # steps showed is written in FIRST-PRINCIPLES.md.
            [void]$more.Add(@('S','0','mod/restore-local-operation-sounds.js',$installed))
            [void]$more.Add(@('S','0','mod/restore-local-viewer-sounds.js',$installed))
        }
    }
    if ($BuildVersion -lt 65) { return $more.ToArray() }
    # From v65, directly after the viewer-sounds step: the same answer for the one-shot and
    # looping sounds of every other actor's state machine (a placed trap, an ability's loop),
    # which the dedicated server gave for every actor. What the unattended runs with this
    # step showed is written in FIRST-PRINCIPLES.md.
    $all = New-Object System.Collections.ArrayList
    foreach ($step in $more) {
        # Also from v65, directly before the step that installs the leave handler, which
        # takes it out again: the state machines of placed and spawned kit actors that the
        # dedicated server started (the Dead Zone field, the Nano Sphere, the Pathmaker
        # dome), started in their first state by the machine's own start once the actor's
        # own begin-play has run. It needs nothing but the range: no other step's adapter.
        # What the unattended runs with this step showed is written in FIRST-PRINCIPLES.md.
        if ($step[2] -eq 'mod/restore-local-navigation.js') {
            [void]$all.Add(@('S','0','mod/restore-local-actor-state-machines.js',$installed))
        }
        [void]$all.Add($step)
        if ($step[2] -eq 'mod/restore-local-viewer-sounds.js') {
            [void]$all.Add(@('S','0','mod/restore-local-all-operation-sounds.js',$installed))
        }
        # Also from v65, directly after the damage-feedback step, whose consumer hook it
        # attaches to: the kill feed entry, the call of the HUD's own ShowKillEvent that every
        # client's copy of the victim's death multicast made. What the unattended runs with
        # this step showed is written in FIRST-PRINCIPLES.md.
        if ($step[2] -eq 'mod/restore-local-damage-feedback.js') {
            [void]$all.Add(@('S','0','mod/restore-local-kill-feed.js',$installed))
            # Also from v65, directly after the kill-feed step: the range dummy's own flinch and
            # death animation, which a client's copy of an enemy showed (Role 1 from a dummy's
            # first hit, Role 3 back at its ragdoll). It wraps the dummy lifecycle adapter's death
            # call and chains after the kill feed's consumer on the damage-feedback hook, so both
            # must be installed first; the leave handler takes it out again. It is optional: its
            # success text is "ran":true, which every reply of the script begins with, so that a
            # missing adapter or an error of its own (installed false, with a reason, in the
            # reply) never stops the setup with the player's input held. What the unattended runs
            # with this step showed is written in FIRST-PRINCIPLES.md.
            [void]$all.Add(@('S','0','mod/restore-local-enemy-presentation.js',(T 'ran')))
        }
    }
    return $all.ToArray()
}

function Write-RangeSetupManifest([string]$Path, [int]$BuildVersion = 0) {
    $lines = foreach ($step in (Get-RangeSetupSteps $BuildVersion)) { $step -join "`t" }
    [IO.File]::WriteAllText($Path, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))
}
