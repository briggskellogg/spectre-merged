// Session-only controls for the standalone world. No saved key maps are changed.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const merged = global.Merged;
    if (!merged || merged.world !== GWorld) throw new Error('Create the local squad first.');
    if (merged.controls && merged.controls.timer) clearInterval(merged.controls.timer);
    const pc = merged.controller;
    // The fixed-input layer can retain X after Unreal's key map is rebuilt.
    // Block only the original swap ability; squad possession is handled below.
    const blockSwap = new FGameplayTag(); blockSwap.TagName = 'Ability.Status.BlockSwap';
    for (const pawn of merged.squad) {
        pawn.AvatarState.removeGameplayTag(blockSwap);
        pawn.AvatarState.addGameplayTag(blockSwap);
    }
    const keys = {};
    for (const name of ['W', 'A', 'S', 'D', 'X', 'R', 'B']) {
        const key = new FKey(); key.KeyName = name; keys[name] = key;
    }
    // Remove the original two-avatar swap from X for this process only.
    const oldSwap = new FInputActionKeyMapping();
    oldSwap.ActionName = 'UseDualitySwap'; oldSwap.Key.KeyName = 'X';
    const settings = UInputSettings.GetInputSettings();
    settings.RemoveActionMapping(oldSwap, true);
    settings.ForceRebuildKeymaps();
    const controls = merged.controls = { lastFrameTime: -1, lastCycle: -1, lastActivity: -1, errors: [], manualAxes: true, held: {} };
    controls.timer = setInterval(() => {
        try {
            if (GWorld !== merged.world || !IsValidUObject(pc)) {
                clearInterval(controls.timer);
                return;
            }
            const now = LibGameplay.GetTimeSeconds(GWorld);
            if (now === controls.lastFrameTime) return;
            controls.lastFrameTime = now;
            // The original idle notifier runs even when match penalties are disabled.
            if (controls.lastActivity < 0 || now - controls.lastActivity > 30) {
                merged.playerState.UpdateLastActiveTime();
                controls.lastActivity = now;
            }
            // Capture an existing projectile's target before this frame changes selection.
            if (merged.pucks) merged.updatePucks();
            if (now - controls.lastCycle < .8) {
                const hud = LibScript.GetHUD(), layer = hud.getInGameMenuContainer().MainLayer;
                if (!layer.IsEmpty()) {
                    layer.ClearScreens();
                    UWidgetBlueprintLibrary.SetInputMode_GameOnly(pc);
                    UWidgetBlueprintLibrary.SetFocusToGameViewport();
                    pc.bShowMouseCursor = false;
                }
            }
            const pressed = {};
            for (const name of ['X', 'R', 'B']) {
                const held = pc.IsInputKeyDown(keys[name]) || pc.WasInputKeyJustPressed(keys[name]);
                pressed[name] = held && !controls.held[name];
                controls.held[name] = held;
            }
            if (merged.buy) {
                if (pressed.B && now - merged.buy.lastToggle > .3) {
                    merged.buy.lastToggle = now;
                    merged.buy.setOpen(!merged.buy.open);
                }
                if (merged.buy.open) return;
            }
            const pawn = pc.K2_GetPawn();
            if (!pawn || !pawn.IsAlive()) return;
            if (pc.IsMovementInputAllowed() && !pc.IsMoveInputIgnored() &&
                pressed.X && now - controls.lastCycle > 0.45) {
                controls.lastCycle = now;
                merged.cycle();
            }
            if (merged.pucks) {
                const equipped = pawn.GetPrimaryEquippedItem();
                if (String(equipped).includes('BP_RedeployThrow_Equipment') &&
                    pressed.R && now - merged.pucks.lastToggle > .3) {
                    merged.pucks.lastToggle = now;
                    merged.selectNextPuck();
                }
                merged.updatePucks();
            }
            if (!controls.manualAxes) return;
            if (pc.IsMovementInputAllowed() && !pc.IsMoveInputIgnored()) {
                const down = key => pc.IsInputKeyDown(key) || pc.WasInputKeyJustPressed(key);
                const forward = Number(down(keys.W)) - Number(down(keys.S));
                const right = Number(down(keys.D)) - Number(down(keys.A));
                if (forward || right) {
                    const angle = pawn.GetActorEyesViewPoint().OutRotation.Yaw * Math.PI / 180;
                    const length = Math.max(1, Math.sqrt(forward * forward + right * right));
                    const direction = FVector.makeVector(
                        (Math.cos(angle) * forward - Math.sin(angle) * right) / length,
                        (Math.sin(angle) * forward + Math.cos(angle) * right) / length, 0);
                    pawn.AddMovementInput(direction, 1, false);
                }
            }
            if (pc.IsLookInputAllowed() && !pc.IsLookInputIgnored()) {
                // Native input already integrates mouse look into control rotation.
                // Standalone's fixed-tick presentation does not propagate it to ViewState.
                // Raw mouse deltas can already be consumed by the time this callback runs.
                const rotation = pawn.GetControlRotation();
                rotation.Pitch = ((rotation.Pitch + 180) % 360 + 360) % 360 - 180;
                rotation.Pitch = Math.max(-85, Math.min(85, rotation.Pitch));
                pawn.ForceViewRotation(rotation);
            }
        } catch (error) {
            if (controls.errors.length < 10) controls.errors.push(String(error));
        }
    }, 0);
    return JSON.stringify({ ready: true, cycle: 'X', axes: 'WASD and mouse' });
})();
