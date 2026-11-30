# File-only checks of the in-game range setup manifest. No game is launched.
# Verifies what the bridge's manifest reader requires, that every script exists,
# that each success condition names a key the script actually returns, that the
# manifest without a version covers every setup step of the step-by-step
# launcher path, and that a later build's list differs from it only by the steps
# limited to that build.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot 'range-setup-manifest.ps1')
function Require($Value, [string]$Message) { if (!$Value) { throw $Message } }

$bridge = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'LocalRangeBridge.cpp') -Raw
function Read-Manifest([int]$BuildVersion) {
    $path = Join-Path ([IO.Path]::GetTempPath()) ('range-setup-manifest-' + [guid]::NewGuid().ToString('N') + '.txt')
    try {
        if ($BuildVersion) { Write-RangeSetupManifest $path $BuildVersion } else { Write-RangeSetupManifest $path }
        $bytes = [IO.File]::ReadAllBytes($path)
        Require ($bytes[0] -ne 0xEF) 'Manifest must not start with a byte-order mark.'
        return ,@([IO.File]::ReadAllText($path) -split "`n" | Where-Object { $_ })
    } finally {
        if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path }
    }
}
function Test-Lines($Lines) {
    Require ($Lines.Count -gt 0 -and $Lines.Count -le 48) 'Manifest step count is outside the bridge limit.'
    $scripts = 0; $commands = 0
    foreach ($line in $Lines) {
        Require ($line.Length -lt 511) "Manifest line too long: $line"
        $fields = $line -split "`t"
        Require ($fields.Count -ge 3 -and $fields.Count -le 5) "Unexpected field count: $line"
        Require ($fields[0] -in @('S','C')) "Unknown step kind: $line"
        Require ($fields[1] -in @('0','1')) "Unknown retry flag: $line"
        Require ($fields[2].Length -lt 160 -and $fields[2] -notmatch '\.\.|:') "Unsafe or long target: $line"
        foreach ($check in $fields[3..($fields.Count - 1)]) { if ($fields.Count -gt 3) { Require ($check.Length -gt 0 -and $check.Length -lt 96) "Bad success condition: $line" } }
        if ($fields[0] -eq 'S') {
            $scripts++
            Require ($fields.Count -ge 4) "Script step has no success condition: $line"
            $file = Join-Path $root $fields[2]
            Require (Test-Path -LiteralPath $file -PathType Leaf) "Script missing: $($fields[2])"
            Require ((Get-Item -LiteralPath $file).Length -le 65534) "Script exceeds the bridge size limit: $($fields[2])"
            $source = Get-Content -LiteralPath $file -Raw
            foreach ($check in $fields[3..($fields.Count - 1)]) {
                foreach ($key in [regex]::Matches($check, '"(\w+)":') | ForEach-Object { $_.Groups[1].Value }) {
                    Require ($source -match ('\b' + [regex]::Escape($key) + '\b')) "Script $($fields[2]) never returns '$key'."
                }
            }
        } else {
            $commands++
            Require ($bridge.Contains('":' + $fields[2] + '"')) "Bridge has no native command '$($fields[2])'."
        }
    }
    return "$($Lines.Count) setup steps ($scripts scripts, $commands native)"
}

$base = Read-Manifest 0
$summary = Test-Lines $base
# Every script and native command the step-by-step path runs after travel
# must also be in the manifest, in the same relative order.
$launcher = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'start-merged.ps1') -Raw
$legacy = $launcher.Substring($launcher.IndexOf('$null = Send-LocalCommand ''range'''))
$legacy = $legacy.Substring(0, $legacy.IndexOf('$session.state=''range'''))
# The recovery mode is sent through a variable; NativeLocal is 'recoverylocal'.
$expected = [regex]::Matches($legacy, "Run-Mod '([^']+)'|Send-LocalCommand '([^']+)'|Send-LocalCommand (\`$command)") | ForEach-Object {
    if ($_.Groups[1].Success) { 'mod/' + $_.Groups[1].Value } elseif ($_.Groups[2].Success) { $_.Groups[2].Value } else { 'recoverylocal' }
} | Where-Object { $_ -notin @('range','mod/startup-status.js') }
$actual = $base | ForEach-Object { ($_ -split "`t")[2] }
Require (($expected -join '|') -eq ($actual -join '|')) ("Manifest differs from the step-by-step path.`nexpected: " + ($expected -join ', ') + "`nactual:   " + ($actual -join ', '))

# Builds up to v58 keep exactly that list.
foreach ($version in 51, 58) {
    Require (((Read-Manifest $version) -join "`n") -ceq ($base -join "`n")) "The list for v$version differs from the list those builds passed with."
}
# From v59 one step is added, directly after the dummy's own step and before the
# step that installs the leave handler which removes it again.
$feedback = 'mod/restore-local-damage-feedback.js'
# From v60 a second one: the explosion-actor step, directly after the grenade factory's step.
$explosions = 'mod/restore-local-explosion-actors.js'
# And the world-sounds step, directly after the screen effects' step.
$sounds = 'mod/restore-local-world-sounds.js'
# And the more-sounds step, directly after the world-sounds step.
$moreSounds = 'mod/restore-local-more-sounds.js'
# And the barrier-sections step, directly after the explosion-actor step.
$barrier = 'mod/restore-local-barrier-sections.js'
# And the two swap-sound steps, directly after the more-sounds step.
$operationSounds = 'mod/restore-local-operation-sounds.js'
$viewerSounds = 'mod/restore-local-viewer-sounds.js'
# And, from v65 only, the step for every other actor's operation sounds, directly after the viewer-sounds step.
$allOperationSounds = 'mod/restore-local-all-operation-sounds.js'
# And, from v65 only, the kill-feed step, directly after the damage feedback step.
$killFeed = 'mod/restore-local-kill-feed.js'
# And, from v65 only, the kit actors' state machines, directly before the leave handler's step.
$actorMachines = 'mod/restore-local-actor-state-machines.js'
# And, from v65 only, the range dummy's flinch and death animation, directly after the kill-feed step.
$enemy = 'mod/restore-local-enemy-presentation.js'
foreach ($version in 59, 60) {
    $later = Read-Manifest $version
    $laterSummary = Test-Lines $later
    $targets = @($later | ForEach-Object { ($_ -split "`t")[2] })
    $at = [array]::IndexOf($targets, $feedback)
    Require ($at -gt 0 -and $targets[$at - 1] -eq 'mod/restore-local-dummy-lifecycle.js') "v${version}: the damage feedback step must follow the dummy's step."
    Require ($at -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the damage feedback step must come before the leave handler's step."
    Require ((@($later | Where-Object { ($_ -split "`t")[2] -notin @($feedback, $explosions, $sounds, $moreSounds, $barrier, $operationSounds, $viewerSounds) }) -join "`n") -ceq ($base -join "`n")) "v${version}: the list differs from the earlier one by more than the steps added for later builds."
    Require ($later[$at] -ceq ("S`t0`t$feedback`t" + '"installed":true' + "`t" + '"hooked":true')) "v${version}: unexpected damage feedback step: $($later[$at])"
    $boom = [array]::IndexOf($targets, $explosions)
    if ($version -lt 60) {
        Require ([array]::IndexOf($targets, $sounds) -lt 0) "v${version}: this build passed without the world-sounds step and must not get it."
        Require ([array]::IndexOf($targets, $moreSounds) -lt 0) "v${version}: this build passed without the more-sounds step and must not get it."
        Require ([array]::IndexOf($targets, $barrier) -lt 0) "v${version}: this build passed without the barrier-sections step and must not get it."
        Require ([array]::IndexOf($targets, $operationSounds) -lt 0 -and [array]::IndexOf($targets, $viewerSounds) -lt 0) "v${version}: this build passed without the swap-sound steps and must not get them."
        Require ($boom -lt 0) "v${version}: this build passed without the explosion-actor step and must not get it."
        Require ($later.Count -eq $base.Count + 1) "v${version}: unexpected number of steps: $($later.Count)"
    } else {
        Require ($boom -gt 0 -and $targets[$boom - 1] -eq 'mod/restore-local-grenades.js') "v${version}: the explosion-actor step must follow the grenade factory's step."
        Require ($boom -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the explosion-actor step must come before the leave handler's step."
        Require ($later[$boom] -ceq ("S`t0`t$explosions`t" + '"installed":true')) "v${version}: unexpected explosion-actor step: $($later[$boom])"
        $loud = [array]::IndexOf($targets, $sounds)
        Require ($loud -gt 0 -and $targets[$loud - 1] -eq 'mod/restore-local-screen-effects.js') "v${version}: the world-sounds step must follow the screen effects' step."
        Require ($loud -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the world-sounds step must come before the leave handler's step."
        Require ($later[$loud] -ceq ("S`t0`t$sounds`t" + '"installed":true')) "v${version}: unexpected world-sounds step: $($later[$loud])"
        $after = [array]::IndexOf($targets, $moreSounds)
        Require ($after -gt 0 -and $targets[$after - 1] -eq $sounds) "v${version}: the more-sounds step must follow the world-sounds step."
        Require ($after -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the more-sounds step must come before the leave handler's step."
        Require ($later[$after] -ceq ("S`t0`t$moreSounds`t" + '"installed":true')) "v${version}: unexpected more-sounds step: $($later[$after])"
        $wall = [array]::IndexOf($targets, $barrier)
        Require ($wall -gt 0 -and $targets[$wall - 1] -eq $explosions) "v${version}: the barrier-sections step must follow the explosion-actor step."
        Require ($wall -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the barrier-sections step must come before the leave handler's step."
        Require ($later[$wall] -ceq ("S`t0`t$barrier`t" + '"installed":true')) "v${version}: unexpected barrier-sections step: $($later[$wall])"
        $op = [array]::IndexOf($targets, $operationSounds)
        Require ($op -gt 0 -and $targets[$op - 1] -eq $moreSounds -and $targets[$op + 1] -eq $viewerSounds) "v${version}: the two swap-sound steps must follow the more-sounds step, operation sounds first."
        Require (($op + 1) -lt [array]::IndexOf($targets, 'mod/restore-local-navigation.js')) "v${version}: the swap-sound steps must come before the leave handler's step."
        Require ($later[$op] -ceq ("S`t0`t$operationSounds`t" + '"installed":true')) "v${version}: unexpected operation-sounds step: $($later[$op])"
        Require ($later[$op + 1] -ceq ("S`t0`t$viewerSounds`t" + '"installed":true')) "v${version}: unexpected viewer-sounds step: $($later[$op + 1])"
        Require ($later.Count -eq $base.Count + 7) "v${version}: unexpected number of steps: $($later.Count)"
    }
}
# The leave handler removes what that step installs.
$navigation = Get-Content -LiteralPath (Join-Path $root 'mod/restore-local-navigation.js') -Raw
Require ($navigation.Contains('if(global.localDamageFeedback){global.localDamageFeedback.dispose();global.localDamageFeedback=null;}')) 'The leave handler does not remove the damage feedback adapter.'
Require ($navigation.Contains('if(global.localExplosionActors){global.localExplosionActors.dispose();global.localExplosionActors=null;}')) 'The leave handler does not remove the explosion-actor adapter.'
Require ($navigation.Contains('if(global.localWorldSounds){global.localWorldSounds.dispose();global.localWorldSounds=null;}')) 'The leave handler does not remove the world-sounds adapter.'
Require ($navigation.Contains('if(global.localMoreSounds){global.localMoreSounds.dispose();global.localMoreSounds=null;}')) 'The leave handler does not remove the more-sounds adapter.'
Require ($navigation.Contains('if(global.localBarrierSections){global.localBarrierSections.dispose();global.localBarrierSections=null;}')) 'The leave handler does not remove the barrier-sections adapter.'
Require ($navigation.Contains('if(global.localOperationSounds){global.localOperationSounds.dispose();global.localOperationSounds=null;}')) 'The leave handler does not remove the operation-sounds adapter.'
Require ($navigation.Contains('if(global.localViewerSounds){global.localViewerSounds.dispose();global.localViewerSounds=null;}')) 'The leave handler does not remove the viewer-sounds adapter.'
Require ($navigation.Contains('if(global.localOperationSoundsWide){global.localOperationSoundsWide.dispose();global.localOperationSoundsWide=null;}')) 'The leave handler does not remove the all-operation-sounds adapter.'
Require ($navigation.Contains('if(global.localKillFeed){global.localKillFeed.dispose();global.localKillFeed=null;}')) 'The leave handler does not remove the kill-feed adapter.'
Require ($navigation.Contains('if(global.localActorMachines){global.localActorMachines.dispose();global.localActorMachines=null;}')) 'The leave handler does not remove the actor-state-machines adapter.'
Require ($navigation.Contains('if(global.localEnemyPresentation){global.localEnemyPresentation.dispose();global.localEnemyPresentation=null;}')) 'The leave handler does not remove the enemy-presentation adapter.'
# v61 to v64 keep the list v60 passed with; v65 has four steps more, the all-operation-sounds step
# directly after the viewer-sounds step, the kill-feed step directly after the damage feedback step,
# the enemy-presentation step directly after the kill-feed step, and the actor-state-machines step
# directly before the leave handler's step.
$sixty = Read-Manifest 60
foreach ($version in 61, 62, 63, 64) {
    Require (((Read-Manifest $version) -join "`n") -ceq ($sixty -join "`n")) "The list for v$version differs from the list that build passed with."
}
Require (@($sixty | Where-Object { ($_ -split "`t")[2] -eq $allOperationSounds }).Count -eq 0) 'v60 passed without the all-operation-sounds step and must not get it.'
$sixtyFive = Read-Manifest 65
$targets65 = @($sixtyFive | ForEach-Object { ($_ -split "`t")[2] })
$wide = [array]::IndexOf($targets65, $allOperationSounds)
Require ($wide -gt 0 -and $targets65[$wide - 1] -eq $viewerSounds) 'v65: the all-operation-sounds step must follow the viewer-sounds step.'
Require ($wide -lt [array]::IndexOf($targets65, 'mod/restore-local-navigation.js')) 'v65: the all-operation-sounds step must come before the leave handler''s step.'
Require ($sixtyFive[$wide] -ceq ("S`t0`t$allOperationSounds`t" + '"installed":true')) "v65: unexpected all-operation-sounds step: $($sixtyFive[$wide])"
Require (@($sixty | Where-Object { ($_ -split "`t")[2] -eq $killFeed }).Count -eq 0) 'v60 passed without the kill-feed step and must not get it.'
$kill = [array]::IndexOf($targets65, $killFeed)
Require ($kill -gt 0 -and $targets65[$kill - 1] -eq $feedback) 'v65: the kill-feed step must follow the damage feedback step.'
Require ($kill -lt [array]::IndexOf($targets65, 'mod/restore-local-navigation.js')) 'v65: the kill-feed step must come before the leave handler''s step.'
Require ($sixtyFive[$kill] -ceq ("S`t0`t$killFeed`t" + '"installed":true')) "v65: unexpected kill-feed step: $($sixtyFive[$kill])"
Require (@($sixty | Where-Object { ($_ -split "`t")[2] -eq $actorMachines }).Count -eq 0) 'v60 passed without the actor-state-machines step and must not get it.'
$machines = [array]::IndexOf($targets65, $actorMachines)
Require ($machines -gt 0 -and $targets65[$machines + 1] -eq 'mod/restore-local-navigation.js') 'v65: the actor-state-machines step must come directly before the leave handler''s step.'
Require ($sixtyFive[$machines] -ceq ("S`t0`t$actorMachines`t" + '"installed":true')) "v65: unexpected actor-state-machines step: $($sixtyFive[$machines])"
Require (@($targets65 | Where-Object { $_ -eq $actorMachines }).Count -eq 1) 'v65: the actor-state-machines step must be in the list once.'
Require (@($sixty | Where-Object { ($_ -split "`t")[2] -eq $enemy }).Count -eq 0) 'v60 passed without the enemy-presentation step and must not get it.'
$enemyAt = [array]::IndexOf($targets65, $enemy)
Require ($enemyAt -gt 0 -and $targets65[$enemyAt - 1] -eq $killFeed) 'v65: the enemy-presentation step must come directly after the kill-feed step.'
Require ($enemyAt -gt [array]::IndexOf($targets65, 'mod/restore-local-dummy-lifecycle.js')) 'v65: the enemy-presentation step must come after the dummy lifecycle step, whose death call it wraps.'
Require ($enemyAt -lt [array]::IndexOf($targets65, 'mod/restore-local-navigation.js')) 'v65: the enemy-presentation step must come before the leave handler''s step.'
# Its success text is the field every reply of the script begins with, never 'installed': an optional step must not be
# able to stop the setup (tools/test-enemy-presentation.cjs shows the field first in every reply, also on a refusal).
Require ($sixtyFive[$enemyAt] -ceq ("S`t0`t$enemy`t" + '"ran":true')) "v65: unexpected enemy-presentation step: $($sixtyFive[$enemyAt])"
Require (@($targets65 | Where-Object { $_ -eq $enemy }).Count -eq 1) 'v65: the enemy-presentation step must be in the list once.'
Require ((@($sixtyFive | Where-Object { ($_ -split "`t")[2] -notin @($allOperationSounds, $killFeed, $actorMachines, $enemy) }) -join "`n") -ceq ($sixty -join "`n")) 'v65: the list differs from v60''s in more than the four steps.'
Require ($sixtyFive.Count -eq $sixty.Count + 4) "v65: unexpected number of steps: $($sixtyFive.Count)"
# The step's file is the candidate's code from the first code line on (tools/test-enemy-presentation.cjs checks it
# too), and with no word it installs the arrangement run enemy3 proved (Role 1 from a dummy's first hit), and every
# reply begins with the setup's success text.
$enemyStep = Get-Content -LiteralPath (Join-Path $root $enemy) -Raw
$enemyCandidate = Get-Content -LiteralPath (Join-Path $root 'mod/candidate/enemy-presentation.js') -Raw
Require ($enemyStep.Substring($enemyStep.IndexOf('(function(){')) -ceq $enemyCandidate.Substring($enemyCandidate.IndexOf('(function(){'))) 'The enemy-presentation step is not the candidate''s code.'
Require ($enemyStep.Contains("const word=String(global.scriptStageWord||'install');") -and $enemyStep.Contains("const modes={'install':'at-hit','install-at-hit':'at-hit','install-from-spawn':'from-start'};")) 'The enemy-presentation step''s plain word is not the install at the first hit.'
Require ($enemyStep.Contains("const say=v=>{") -and $enemyStep.Contains("try{return JSON.stringify(Object.assign({ran:true},v));}")) 'The enemy-presentation step''s replies do not begin with the setup''s success text.'
# The step's file is the candidate's code from the first code line on (tools/test-actor-state-machines.cjs checks it
# too), and with no word it takes only the entries proven in the game.
$machinesStep = Get-Content -LiteralPath (Join-Path $root $actorMachines) -Raw
$machinesCandidate = Get-Content -LiteralPath (Join-Path $root 'mod/candidate/actor-state-machines.js') -Raw
Require ($machinesStep.Substring($machinesStep.IndexOf('(function(){')) -ceq $machinesCandidate.Substring($machinesCandidate.IndexOf('(function(){'))) 'The actor-state-machines step is not the candidate''s code.'
Require ($machinesStep.Contains("if(word==='install'){chosen='proven';}")) 'The actor-state-machines step''s plain word does not take the proven entries only.'
# The damage feedback adapter the kill-feed step attaches to has the consumer hook.
$adapter = Get-Content -LiteralPath (Join-Path $root $feedback) -Raw
Require ($adapter.Contains("if(typeof state.onAnnounce==='function'){try{state.onAnnounce(entry,hit.owned,hit.victim,hit);}catch(e){fail('consumer: '+e);}}")) 'The damage feedback adapter has no consumer hook for the kill-feed step.'
# The launcher passes the selected build's version to the list.
Require ($launcher.Contains("Write-RangeSetupManifest (Join-Path `$runtime 'range-setup-manifest.txt') ([int]`$selectedBuild.version)")) 'The launcher does not pass the build version to the setup list.'
Write-Output "PASS: $summary without a version and for v51 to v58; v59 one step more (damage feedback); from v60 $laterSummary; bridge limits, script presence, returned keys, parity with the step-by-step path, removal on leaving. No game launched."
