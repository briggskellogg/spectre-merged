param([int]$LoginTimeoutSeconds = 600, [switch]$OpenRange, [switch]$WindowedTest, [switch]$CandidateReadiness, [switch]$CandidateWeaponEffects, [switch]$CandidateWeaponPresentation,
      [ValidateSet('Baseline','NativeRecovery','NativeLocal')][string]$RecoveryMode = 'NativeLocal')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
. (Join-Path $PSScriptRoot 'launcher-build.ps1')
$selectedBuild = $null
$presentationStatusVersion = if ($CandidateWeaponPresentation) { 'v49' } else { 'v48' }
# User preference: normal desktop launches always use the newest completed
# build, including candidates. Explicit comparison switches remain available.
if ($RecoveryMode -eq 'NativeLocal' -and !$CandidateWeaponEffects -and !$CandidateWeaponPresentation) {
    $selectedBuild = Get-LatestLauncherBuild (Join-Path $root 'runtime/native')
    $CandidateReadiness = $CandidateReadiness -or $selectedBuild.readiness
    $CandidateWeaponPresentation = $selectedBuild.firingPresentation
    $CandidateWeaponEffects = $selectedBuild.weaponEffects -and !$selectedBuild.firingPresentation
    $presentationStatusVersion = $selectedBuild.statusVersion
    Write-Output "Spectre Merged: newest completed build v$($selectedBuild.version)."
}
if ($CandidateReadiness -and $RecoveryMode -ne 'NativeLocal') { throw 'Candidate readiness requires NativeLocal recovery.' }
if (($CandidateWeaponEffects -or $CandidateWeaponPresentation) -and $RecoveryMode -ne 'NativeLocal') { throw 'Candidate weapon presentation requires NativeLocal recovery.' }
if ($CandidateWeaponEffects -and $CandidateWeaponPresentation) { throw 'Choose one weapon candidate.' }
if ($CandidateWeaponEffects -or $CandidateWeaponPresentation) { $CandidateReadiness = $true }
$runtime = Join-Path $root 'runtime'
. (Join-Path $PSScriptRoot 'local-practice-protocol.ps1')
$lock = $null
$session = $null
try {
    $lock = [IO.File]::Open((Join-Path $runtime 'merged-startup.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    function Run-Mod([string]$Name) {
        try {
            $output = & (Join-Path $PSScriptRoot 'run-local-script.ps1') -File (Join-Path $root "mod/$Name")
        } catch [TimeoutException] {
            # Development probes share this mailbox. A busy observation must not
            # terminate the launcher that owns Practice travel and menu return.
            if ($Name -eq 'startup-status.js') { return [pscustomobject]@{stage='busy'} }
            throw
        }
        $json = @($output | Where-Object { $_ -match '^\{.*\}$' } | ForEach-Object { $_ | ConvertFrom-Json })
        if ($json.Count) { return $json[-1] }
        if ($Name -eq 'startup-status.js') { return [pscustomobject]@{stage='loading'} }
        throw "No structured result from $Name. See logs/local-script-result.txt."
    }
    function Send-LocalCommand([string]$Command) {
        $mailboxLock=$null
        $mailboxDeadline=[datetime]::UtcNow.AddSeconds(10)
        do {
            try { $mailboxLock=[IO.File]::Open((Join-Path $runtime 'local-command.lock'),'OpenOrCreate','ReadWrite','None') }
            catch [IO.IOException] {
                if([datetime]::UtcNow -ge $mailboxDeadline){throw}
                Start-Sleep -Milliseconds 200
            }
        } while(!$mailboxLock)
        try {
        $request = [guid]::NewGuid().ToString('N') + ':' + $Command
        [IO.File]::WriteAllText((Join-Path $runtime 'native-command-v9.txt'), $request)
        Start-Sleep -Milliseconds 1600
        return $request
        } finally {$mailboxLock.Dispose()}
    }
    & (Join-Path $PSScriptRoot 'start-local.ps1')
    & (Join-Path $PSScriptRoot 'launch-client.ps1') -WindowedTest:$WindowedTest
    $record = Get-Content -LiteralPath (Join-Path $runtime 'client-process.json') -Raw | ConvertFrom-Json
    $game = Get-Process -Id $record.id
    $session=@{id=[guid]::NewGuid().ToString('N');startedUtc=[datetime]::UtcNow.ToString('o');heartbeatUtc='';state='welcome';consumedRequestId='';clientId=$record.id}
    Write-PracticeSession $session $runtime
    $deadline = [datetime]::UtcNow.AddSeconds(60)
    do {
        Start-Sleep -Milliseconds 500
        $game.Refresh()
        if ($game.HasExited) { throw 'The game closed before its window was ready.' }
    } while ($game.MainWindowHandle -eq [IntPtr]::Zero -and [datetime]::UtcNow -lt $deadline)
    if ($game.MainWindowHandle -eq [IntPtr]::Zero) { throw 'The game window did not become ready.' }
    [IO.File]::WriteAllText((Join-Path $runtime 'native-command-v9.txt'), 'startup:status')
    if ($selectedBuild) {
        & (Join-Path $PSScriptRoot 'load-project-mod.ps1') -Module RangeBridge -SelectedBuild $selectedBuild
    } else {
        & (Join-Path $PSScriptRoot 'load-project-mod.ps1') -Module RangeBridge -CandidateWeaponEffects:$CandidateWeaponEffects -CandidateWeaponPresentation:$CandidateWeaponPresentation
    }
    if ($RecoveryMode -eq 'NativeLocal') {
        # Initialize original code pages using the community loader's unwind
        # technique before exercising recovered abilities. Wait for this process;
        # a previous session's completion log must never satisfy this gate.
        & (Join-Path $PSScriptRoot 'load-project-mod.ps1') -Module PagePrimer
        $primerLog = Join-Path $root 'logs/page-primer.log'
        $primerIdentity = 'pid=' + $game.Id + ' creation=' + $game.StartTime.ToFileTimeUtc()
        $primerDeadline = [datetime]::UtcNow.AddSeconds(60)
        do {
            $game.Refresh()
            if ($game.HasExited) { throw 'The game closed during original code-page initialization.' }
            $primerText = ''
            # The native writer can still hold the log exclusively while it
            # initializes pages. A sharing violation means keep waiting.
            try {
                if (Test-Path -LiteralPath $primerLog) { $primerText = [IO.File]::ReadAllText($primerLog) }
            } catch [IO.IOException] { }
            if ($primerText -match ('(?m)^Complete: ' + [regex]::Escape($primerIdentity) + ' attempted=\d+ readable=\d+ unchanged=\d+\r?$')) { break }
            if ([datetime]::UtcNow -ge $primerDeadline) { throw 'Original code-page initialization did not complete for this client. See logs/page-primer.log.' }
            Start-Sleep -Milliseconds 250
        } while ($true)
        Write-Output 'Original code-page initialization completed for this client.'
    }
    Start-Sleep -Seconds 2
    $prepared = $false
    $deadline = [datetime]::UtcNow.AddSeconds($LoginTimeoutSeconds)
    Write-Output 'Spectre Merged: click PRESS TO PLAY to open the main menu.'
    do {
        $state = Run-Mod 'startup-status.js'
        if (!$prepared -and $state.stage -notin @('loading','busy')) {
            $preparation = Run-Mod 'prepare-local-session.js'
            if ($preparation.firstPlayerTimeout -ne 86400) { throw 'Could not prepare the local session.' }
            $prepared = $true
        }
        if ($state.stage -eq 'menu') { break }
        if ($state.stage -eq 'range') { throw 'A range was opened outside the launcher. Restart using Start Spectre Merged.cmd.' }
        if ([datetime]::UtcNow -ge $deadline) { throw 'Timed out waiting for the main menu. Close the game and start Spectre Merged again.' }
        Start-Sleep -Seconds 2
    } while ($true)
    do {
    $session.state='menu'
    $menuUIDeadline=[datetime]::UtcNow.AddSeconds(30)
    do {
        $offlineUI=Run-Mod 'restore-local-offline-ui.js'
        if(!$offlineUI.installed){throw 'Local menu UI setup failed.'}
        if($offlineUI.menuReady){break}
        if([datetime]::UtcNow -ge $menuUIDeadline){throw 'The original Play screen did not finish loading.'}
        Start-Sleep -Milliseconds 500
    } while($true)
    Write-PracticeSession $session $runtime
    Write-Output 'Main menu ready. Customize in LOCKER, then choose PRACTICE and START. Keep this launcher open.'
    if (!$OpenRange) {
        do {
            $game.Refresh()
            if($game.HasExited){return}
            Write-PracticeSession $session $runtime
            $practiceRequest=Read-PracticeRequest $session $runtime
            if($practiceRequest){break}
            Start-Sleep -Milliseconds 500
        } while($true)
        $session.consumedRequestId=$practiceRequest.id
    }
    $OpenRange=$false
    $session.state='loading-range'
    Write-PracticeSession $session $runtime
    Write-Output 'Loading the local practice range...'
    $null = Send-LocalCommand 'range'
    $deadline = [datetime]::UtcNow.AddSeconds(90)
    do {
        $state = Run-Mod 'startup-status.js'
        if ($state.stage -eq 'range') { break }
        if ([datetime]::UtcNow -ge $deadline) { throw 'The range did not become ready.' }
        Start-Sleep -Seconds 2
    } while ($true)
    if ($CandidateReadiness) {
        # Travel creates a fresh JS realm. Hold input on that real controller;
        # a menu-realm prototype hook does not survive into the range.
        $readyGate=Run-Mod 'candidate/arm-practice-readiness.js'
        if (!$readyGate.installed -or !$readyGate.pending -or !$readyGate.blocked) { throw 'Practice initialization input restriction could not be armed.' }
    }
    $original = Run-Mod 'recovery-status.js'
    if (!$original.cleanBaseline) { throw 'Recovery requires a standalone original range with two player bodies and no experimental squad modules.' }
    $command = switch ($RecoveryMode) { 'NativeLocal' { 'recoverylocal' } 'NativeRecovery' { 'recoveryscheduler' } default { 'recoverybase' } }
    $request = Send-LocalCommand $command
    $reply = Join-Path $runtime 'native-recovery-result.json'
    $deadline = [datetime]::UtcNow.AddSeconds(10)
    do {
        $recovery = $null
        if (Test-Path -LiteralPath $reply) {
            try { $recovery = Get-Content -LiteralPath $reply -Raw | ConvertFrom-Json } catch { $recovery = $null }
        }
        if ($recovery -and $recovery.request -eq $request) { break }
        if ([datetime]::UtcNow -ge $deadline) { throw 'The original simulation setup did not acknowledge this request.' }
        Start-Sleep -Milliseconds 250
    } while ($true)
    if (!$recovery.configured) { throw "Original simulation setup failed: $($recovery.error)" }
    $range = Run-Mod 'configure-local-range.js'
    if ($range.healthTracking -ne 'false') { throw 'Local practice timeout protection was not applied.' }
    $shop=Run-Mod 'configure-original-shop.js'
    if(!$shop.configured){throw 'Original practice shop catalog could not be configured.'}
    if ($RecoveryMode -eq 'NativeLocal') {
        $local=Run-Mod 'configure-native-local.js'
        if(!$local.configured -or !$local.firstPerson){throw 'Original local player presentation setup failed.'}
        $preferences=Run-Mod 'restore-local-input-preferences.js'
        if(!$preferences.installed -or !$preferences.matchesSaved){throw 'Original input preferences did not reach the local player.'}
        $boundaries=Run-Mod 'configure-local-boundaries.js'
        if(!$boundaries.configured -or !$boundaries.doorClosed){throw 'Local training boundary setup failed.'}
        $identity=Run-Mod 'prepare-local-identity-cache.js'
        if(!$identity.prepared -or !$identity.standalone){throw 'Original overlap identity-cache owner could not be initialized.'}
        $identityRequest=Send-LocalCommand 'overlapidentity'
        $identityDeadline=[datetime]::UtcNow.AddSeconds(10)
        do {
            $identityResult=$null
            try {
                $identityPath=Join-Path $runtime 'native-overlap-result.json'
                if(Test-Path -LiteralPath $identityPath){$identityResult=Get-Content -LiteralPath $identityPath -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop}
            } catch { $identityResult=$null }
            if($identityResult -and $identityResult.request -eq $identityRequest){break}
            if([datetime]::UtcNow -ge $identityDeadline){throw 'Original overlap identity-cache initialization did not acknowledge this range.'}
            Start-Sleep -Milliseconds 250
        } while($true)
        if(!$identityResult.configured){throw 'Original overlap identity-cache initialization failed.'}
        $null=Send-LocalCommand 'localpresentation'
        $null=Send-LocalCommand 'restoreweapons'
        $buying=Run-Mod 'restore-local-buying.js'
        if(!$buying.installed){throw 'Local original-economy request setup failed.'}
        $sponsors=Run-Mod 'restore-local-sponsors.js'
        if(!$sponsors.installed -or $sponsors.errors.Count){throw 'Local original-sponsor request setup failed.'}
        $puck=Run-Mod 'restore-local-puck.js'
        if(!$puck.installed){throw 'Local original-puck factory setup failed.'}
        $screenEffects=Run-Mod 'restore-local-screen-effects.js'
        if(!$screenEffects.installed){throw 'Local original screen-effect setup failed.'}
        $swapQueue=Run-Mod 'restore-local-swap-queue.js'
        if(!$swapQueue.installed){throw 'Local original-swap queue setup failed.'}
        $grenades=Run-Mod 'restore-local-grenades.js'
        if(!$grenades.installed){throw 'Local original-grenade factory setup failed.'}
        $dummyLifecycle=Run-Mod 'restore-local-dummy-lifecycle.js'
        if(!$dummyLifecycle.installed){throw 'Local original-dummy lifecycle setup failed.'}
        $offlineUI=Run-Mod 'restore-local-offline-ui.js'
        if(!$offlineUI.installed){throw 'Local range UI setup failed.'}
        $navigation=Run-Mod 'restore-local-navigation.js'
        if(!$navigation.installed){throw 'Local return-to-menu setup failed.'}
    }
    # Recovery baseline: keep the original two-avatar roster and original input.
    # NativeLocal adds only the tested missing registration/request/factory pieces.
    # Experimental squad, replacement movement and damage remain excluded.
    # A loaded map is not proof of complete recovered gameplay.
    $baseline = Run-Mod 'recovery-status.js'
    if (!$baseline.cleanBaseline) { throw 'The original two-body range baseline did not load cleanly. See logs/local-script-result.txt.' }
    if ($CandidateWeaponEffects -or $CandidateWeaponPresentation) {
        $effectsRequest=Send-LocalCommand 'weaponpresentationstatus'
        $effectsDeadline=[datetime]::UtcNow.AddSeconds(10)
        do {
            $effectsResult=$null
            try {
                $effectsPath=Join-Path $runtime 'native-weapon-presentation-result.json'
                if(Test-Path -LiteralPath $effectsPath){$effectsResult=Get-Content -LiteralPath $effectsPath -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop}
            } catch { $effectsResult=$null }
            if($effectsResult -and $effectsResult.request -eq $effectsRequest){break}
            if([datetime]::UtcNow -ge $effectsDeadline){throw 'Weapon effects candidate did not acknowledge this range. Input remains held.'}
            Start-Sleep -Milliseconds 250
        } while($true)
        if(!$effectsResult.configured){throw 'Weapon effects candidate failed original-code verification or two-body weapon setup. Input remains held.'}
        if($effectsResult.candidate -ne $presentationStatusVersion){throw 'The loaded weapon presentation build does not match the selected build.'}
        if($CandidateWeaponPresentation -and !$effectsResult.firingConfigured){throw 'Firing presentation candidate did not verify. Input remains held.'}
    }
    if ($CandidateReadiness) {
        $audioPhase=Run-Mod 'candidate/synchronize-practice-audio-state.js'
        if (!$audioPhase.synchronized) { throw 'Candidate original audio phase synchronization failed.' }
        $readyGate=Run-Mod 'candidate/finish-practice-readiness.js'
        if (!$readyGate.ready) { throw 'Candidate range initialization did not complete.' }
        $readyGate | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $root 'logs/practice-readiness-latest.json')
    }
    Write-Output "Original two-body practice range loaded ($RecoveryMode). Recovery is incomplete; see SPECTRE-MERGED.md for verified behavior and remaining issues."
    $session.state='range'
    Write-PracticeSession $session $runtime
    do {
        Start-Sleep -Seconds 3
        $game.Refresh()
        if($game.HasExited){return}
        $state=Run-Mod 'startup-status.js'
        if($state.stage -eq 'leaving-range' -and $session.state -ne 'returning-menu'){
            $session.state='returning-menu'
            Write-PracticeSession $session $runtime
            $null=Send-LocalCommand 'menu'
        }
        if($state.stage -eq 'menu'){
            $null=Send-LocalCommand 'recoverystop'
            $completionDeadline=[datetime]::UtcNow.AddSeconds(15)
            do {
                $completion=Run-Mod 'finish-local-practice-queue.js'
                if($completion.ready){break}
                if([datetime]::UtcNow -ge $completionDeadline){throw 'The original Practice menu did not finish returning from the range.'}
                Start-Sleep -Milliseconds 500
            } while($true)
            break
        }
    } while($true)
    } while($true)
} catch {
    Write-Error $_
    exit 1
} finally {
    if($session){$session.state='closed';Write-PracticeSession $session $runtime}
    if ($lock) { $lock.Dispose() }
}
