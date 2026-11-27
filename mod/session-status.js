// Read-only acceptance check against the live original-client world.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const m = global.Merged;
    if (!m || m.world !== GWorld) return JSON.stringify({ ready: false, reason: 'The squad is not loaded.' });
    const errors = {};
    for (const name of ['controls', 'pucks', 'buy', 'combat', 'labels']) {
        if (!m[name]) errors[name] = ['Module missing'];
        else if (m[name].errors.length) errors[name] = m[name].errors;
    }
    const pawn = m.controller.K2_GetPawn();
    const roster = m.status();
    const friendly = m.squad.length === 3 && new Set(m.squad).size === 3 && m.squad.every(p => IsValidUObject(p) && p.GetTeamNum() === 0 && p.IsAlive());
    const enemies = m.enemies.length === 3 && new Set(m.enemies).size === 3 && m.enemies.every(p => IsValidUObject(p) && p.GetTeamNum() === 1);
    const possession = pawn === m.squad[m.active] && pawn.IsFirstPerson() && m.controller.CurrentViewTarget === pawn;
    const inventory = m.puckItems && m.puckItems.length === 3 && m.puckItems.every(p => IsValidUObject(p.item));
    const ready = friendly && enemies && possession && inventory && m.playerState.AvatarStates.length === 3 &&
        Object.keys(errors).length === 0 && m.buy.entries.length === 19 && m.labels.items.length === 6;
    return JSON.stringify({ ready: !!ready, roster, possession, puckInventory: !!inventory,
        weapons: m.buy && m.buy.entries.length, errors, worldTime: LibGameplay.GetTimeSeconds(GWorld) });
})();
