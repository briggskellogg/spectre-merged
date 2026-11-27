// Spectre Merged: local three-body squad and three stationary opponents.
// Run after configure-local-range.js and the native :offlineclient command.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    if (global.Merged && global.Merged.world === GWorld) return JSON.stringify(global.Merged.status());
    const pc = LocalRangeController;
    const ps = pc.PlayerState;
    const gm = LibGameplay.GetGameMode(GWorld);
    const stores = global.debug.MobXStore;
    const initialPawns = Array.from(ps.getAvatarPawns());
    if (initialPawns.length !== 2) throw new Error('Squad setup requires a fresh range with exactly two player bodies.');
    const yellow = initialPawns[0];
    const red = initialPawns[1];
    const originalEnemy = Array.from(LibGameplay.GetAllActorsOfClass(GWorld, ASpectrePlayerPawn).OutActors)
        .find(p => p.GetTeamNum() === 1);
    if (!originalEnemy || !originalEnemy.Controller) throw new Error('The original stationary enemy is unavailable.');
    const controllerClass = originalEnemy.Controller.GetClass();
    const aiPawnKey = '^AAYKndd2z1uW6bHdtubWtob+7'; // Verified build 173322 AI pawn class property.
    const savedAiPawnClass = gm[aiPawnKey];
    if (savedAiPawnClass !== originalEnemy.GetClass()) throw new Error('Unexpected game-mode pawn class.');
    const origin = yellow.K2_GetActorLocation();
    const facing = yellow.getRotation();
    const spawnControllers = [];
    const spawned = [];

    function location(dx, dy) {
        const v = yellow.K2_GetActorLocation();
        v.X = origin.X + dx; v.Y = origin.Y + dy; v.Z = origin.Z;
        return v;
    }
    function place(pawn, dx, dy) {
        LibDuality.SetPawnLocationAndRotation(pawn, location(dx, dy), facing);
    }
    function setTeam(pawn, team) {
        const owner = pawn.GetOwningPlayerState();
        if (owner) owner.TeamAlignmentComp.SetTeamNum(team);
        LibSpectre.SetTeamNumForActor(pawn, team);
        LibSpectre.SetTeamNumForActor(pawn.AvatarState, team);
    }
    function equipCopy(pawn, template) {
        if (!template) return null;
        const item = LibSpectreGameplay.SpawnActorFromClass(GWorld, template.GetClass(), pawn.GetTransform());
        if (!item) throw new Error('Could not create a squad inventory item.');
        const result = pawn.TryReplaceItemAtSlotIndex(item, -1);
        if (!result.bItemWasAddedToInventory) {
            item.K2_DestroyActor();
            throw new Error('The squad inventory rejected its item.');
        }
        return item;
    }
    function createCharacter(team, dx, dy, fullPlayerBody, id) {
        const transform = yellow.GetTransform();
        transform.Translation = location(dx, dy);
        const controller = LibSpectreGameplay.SpawnActorFromClass(GWorld, controllerClass, transform);
        if (!controller || !controller.PlayerState) throw new Error('Could not create a local character controller.');
        spawnControllers.push(controller);
        controller.PlayerState.PlayerId = id;
        controller.PlayerState.bIsABot = !fullPlayerBody;
        gm[aiPawnKey] = fullPlayerBody ? gm.DefaultPawnClass : savedAiPawnClass;
        try { gm.RestartPlayer(controller); } finally { gm[aiPawnKey] = savedAiPawnClass; }
        const pawn = controller.K2_GetPawn();
        if (!pawn) throw new Error('The local character did not spawn.');
        spawned.push(pawn);
        controller.BrainComponent.StopLogic('Spectre Merged stationary character');
        controller.StopMovement();
        setTeam(pawn, team);
        place(pawn, dx, dy);
        if (fullPlayerBody) {
            const pistol = equipCopy(pawn, yellow.GetPrimaryEquippedItem());
            equipCopy(pawn, yellow.LastItemEquipped);
            pawn.EquipItem(pistol, true, true, true);
            controller.UnPossess();
        }
        return pawn;
    }

    try {
        const blue = createCharacter(0, 250, 180, true, 501);
        const oldOwner = blue.GetOwningPlayerState();
        const avatar = blue.AvatarState;
        // Transfer the third avatar while retaining its unique native avatar handle.
        oldOwner.AvatarStates = Array.from(oldOwner.AvatarStates).filter(a => a !== avatar);
        avatar.SetOwner(ps);
        blue.OwningPlayerState = ps;
        ps.AvatarStates = Array.from(ps.AvatarStates).concat([avatar]);
        const playerStore = Array.from(stores.players.values()).find(s => s.owner === ps);
        if (!playerStore) throw new Error('The local player HUD store is unavailable.');
        const sample = stores.avatars.values().next().value;
        const thirdStore = new sample.constructor(ps, avatar);
        stores.avatars.set(avatar.getAvatarId(), thirdStore);
        playerStore.avatarStates.set(avatar.getAvatarId(), thirdStore);
        place(red, 250, -180);
        const enemies = [originalEnemy,
            createCharacter(1, 1100, 0, false, 502),
            createCharacter(1, 1100, 350, false, 503)];
        originalEnemy.Controller.BrainComponent.StopLogic('Spectre Merged stationary enemy');
        originalEnemy.Controller.StopMovement();
        place(originalEnemy, 1100, -350);

        const merged = global.Merged = {
            world: GWorld, controller: pc, playerState: ps,
            squad: [yellow, red, blue], enemies, colors: ['yellow', 'red', 'blue'],
            active: 0, selectedPuck: 1, spawnControllers,
            switchTo(index) {
                if (index < 0 || index > 2) throw new Error('Invalid squad index.');
                const target = this.squad[index];
                if (!target || !target.IsAlive()) return false;
                pc.Possess(target);
                ps.ActiveAvatar = target.AvatarState;
                ps.OnActiveAvatarChanged.Broadcast(ps, target.AvatarState);
                pc.CurrentViewTarget = target;
                pc.SpectreSetViewTargetWithBlend(0, 'Spectre Merged squad', target, 0, 0, 1, false);
                stores.local.setViewTarget(target);
                stores.local.setViewTargetPlayerState(ps);
                target.EnableInput(pc);
                this.active = index;
                this.selectedPuck = (index + 1) % 3;
                LibScript.GetHUD().getInGameMenuContainer().MainLayer.ClearScreens();
                UWidgetBlueprintLibrary.SetInputMode_GameOnly(pc);
                UWidgetBlueprintLibrary.SetFocusToGameViewport();
                pc.bShowMouseCursor = false;
                // The range opens its practice menu when native possession changes.
                // Clear it after that notification has completed, restoring gameplay focus.
                setTimeout(() => {
                    if (global.Merged !== this || GWorld !== this.world || this.buy && this.buy.open) return;
                    const hud = LibScript.GetHUD();
                    if (hud) hud.getInGameMenuContainer().MainLayer.ClearScreens();
                    UWidgetBlueprintLibrary.SetInputMode_GameOnly(pc);
                    UWidgetBlueprintLibrary.SetFocusToGameViewport();
                    pc.bShowMouseCursor = false;
                }, 100);
                return pc.K2_GetPawn() === target && target.IsFirstPerson();
            },
            cycle() { return this.switchTo((this.active + 1) % 3); },
            status() {
                return { active: this.colors[this.active],
                    squad: this.squad.map((p, i) => ({ color: this.colors[i], pawn: String(p), team: p.GetTeamNum(), alive: p.IsAlive() })),
                    enemies: this.enemies.map(p => ({ pawn: String(p), team: p.GetTeamNum(), alive: p.IsAlive() })),
                    avatars: ps.AvatarStates.length };
            }
        };
        if (!merged.switchTo(0)) throw new Error('Initial squad possession failed.');
        return JSON.stringify(merged.status());
    } catch (error) {
        gm[aiPawnKey] = savedAiPawnClass;
        return JSON.stringify({ error: String(error), created: spawned.map(p => String(p)), restartRequired: true });
    }
})();
