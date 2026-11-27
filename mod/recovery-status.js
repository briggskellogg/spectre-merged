// Observes the original range without injecting gameplay, input or timers.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const result = { cleanBaseline: false, gameplayVerified: false, errors: {} };
    function read(name, fn) { try { result[name] = fn(); } catch (e) { result.errors[name] = String(e); } }
    const pc = LocalRangeController, pawn = pc && pc.K2_GetPawn();
    read('controller', () => String(pc));
    read('pawn', () => String(pawn));
    read('customModulesLoaded', () => !!global.Merged);
    read('netMode', () => LibJavascript.GetNetMode(GWorld));
    read('avatars', () => Array.from(pc.PlayerState.getAvatarPawns()).map(p => ({ state: String(p.AvatarState), pawn: String(p) })));
    read('position', () => pawn.K2_GetActorLocation());
    read('controlRotation', () => pawn.GetControlRotation());
    read('eyes', () => pawn.GetActorEyesViewPoint());
    read('renderCamera', () => ({ location: pc.PlayerCameraManager.K2_GetActorLocation(), rotation: pc.PlayerCameraManager.K2_GetActorRotation(), target: String(pc.PlayerCameraManager.ViewTarget.Target) }));
    read('equipped', () => String(pawn.GetPrimaryEquippedItem()));
    read('frame', () => LibFixedTick.GetCurrentFrame(GWorld));
    read('worldTime', () => LibGameplay.GetTimeSeconds(GWorld));
    read('firstPerson', () => pawn.IsFirstPerson());
    read('movementInputAllowed', () => pc.IsMovementInputAllowed());
    read('inputIgnored', () => ({ movement: pc.IsMoveInputIgnored(), look: pc.IsLookInputIgnored() }));
    read('inputScheme', () => String(pc.PlayerInput.CurrentInputScheme));
    read('avatarSimulation', () => Array.from(pc.PlayerState.getAvatarPawns()).map(p => ({
        pawn: String(p), possessed: p === pawn, alive: p.IsAlive(),
        fixedAuthority: p.HasFixedTickAuthority(),
        input: String(p.FixedTickInputProxy.FixedTickInput),
        actorPosition: p.K2_GetActorLocation(),
        simulationPosition: p.SpectreMovement.GetMovementStateLocation(),
        eyes: p.GetActorEyesViewPoint(), controlRotation: p.GetControlRotation(),
        equipped: String(p.GetPrimaryEquippedItem())
    })));
    result.cleanBaseline = result.netMode === 0 && !result.customModulesLoaded && !!result.avatars && result.avatars.length === 2 &&
        result.controller.includes('ShootingRangeController') && !!pawn;
    return JSON.stringify(result);
})();
