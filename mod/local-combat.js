// Local practice damage. The shipping client's firearm server trace path is unavailable.
// Keep native firing, then resolve a map collision trace with the original damage table.
(function () {
    if (typeof GWorld === 'undefined') return 'Aux';
    const m = global.Merged;
    if (m.combat) m.combat.dispose();
    const combat = m.combat = { bindings: [], meleeBindings: [], down: new Map(), hits: [], errors: [], shots: 0, meleeHits: 0, defeats: 0 };
    combat.dispose = function () {
        if (this.timer) clearInterval(this.timer);
        for (const binding of this.bindings) if (IsValidUObject(binding.weapon)) binding.weapon.HandleWeaponFired.Remove(binding.handle);
        for (const binding of this.meleeBindings) if (IsValidUObject(binding.weapon)) binding.weapon.ProcessMeleeHit = binding.original;
        for (const pawn of this.down.keys()) if (IsValidUObject(pawn)) {
            pawn.SetActorHiddenInGame(false); pawn.SetActorEnableCollision(true); pawn.AvatarState.setHealth(100);
        }
    };
    for (const pawn of m.enemies) {
        for (const name of ['Cheat.UnlimitedHealth', 'Cheat.UnlimitedArmor']) {
            const tag = new FGameplayTag(); tag.TagName = name; pawn.AvatarState.removeGameplayTag(tag);
        }
        pawn.AvatarState.setHealth(100);
    }
    const traceChannel = LibSpectre.GetTraceTypeQueryFromCollisionChannel(3);
    combat.resetEnemies = function () {
        for (const pawn of m.enemies) if (IsValidUObject(pawn)) {
            pawn.SetActorHiddenInGame(false); pawn.SetActorEnableCollision(true);
            pawn.AvatarState.setHealth(100); pawn.AvatarState.setArmor(0);
        }
        this.down.clear();
    };
    combat.canAttack = function (pawn) {
        return global.Merged === m && GWorld === m.world && !(m.buy && m.buy.open) && pawn === m.squad[m.active];
    };
    combat.recordHit = function (target, damage, weaponId, region, before, health) {
        this.hits.push({ enemy: m.enemies.indexOf(target) + 1, weapon: weaponId, region, damage, before, health });
        if (this.hits.length > 40) this.hits.shift();
        if (health <= 0 && !this.down.has(target)) {
            this.defeats++;
            this.down.set(target, LibGameplay.GetTimeSeconds(GWorld) + 3);
            target.SetActorEnableCollision(false); target.SetActorHiddenInGame(true);
        }
    };
    combat.applyHit = function (target, damage, weaponId, region) {
        if (!m.enemies.includes(target) || this.down.has(target) || !Number.isFinite(damage) || damage <= 0) return;
        damage = Math.round(damage);
        const avatar = target.AvatarState;
        const armorDamage = Math.min(avatar.getArmor(), Math.floor(damage * .66));
        const before = avatar.getHealth(), health = Math.max(0, before - (damage - armorDamage));
        avatar.setArmor(avatar.getArmor() - armorDamage); avatar.setHealth(health);
        this.recordHit(target, damage, weaponId, region, before, health);
    };
    combat.fire = function (weapon, pawn) {
        if (!this.canAttack(pawn)) return;
        this.shots++;
        const config = weapon.LocalWeaponConfig;
        if (!config || !config.damage || !config.damage.length) return;
        const eye = pawn.GetActorEyesViewPoint();
        const rotation = LibMath.ComposeRotators(eye.OutRotation, pawn.GetWeaponAimRotation(0));
        const yaw = rotation.Yaw * Math.PI / 180, pitch = rotation.Pitch * Math.PI / 180;
        const direction = FVector.makeVector(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch));
        const right = FVector.makeVector(-Math.sin(yaw), Math.cos(yaw), 0);
        const up = FVector.makeVector(-Math.cos(yaw) * Math.sin(pitch), -Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch));
        const pellets = config.pelletOffsets && config.pelletOffsets.length ? config.pelletOffsets : [{ x: 0, y: 0 }];
        // The original fixed pellet pattern and base cone provide local shotgun damage.
        // Dynamic bloom and wall penetration still require the original server trace path.
        const cone = pellets.length > 1 ? Math.tan(config.spread.spread.baseValue * Math.PI / 180) : 0;
        for (const pellet of pellets) {
            const ray = direction.add(right.vectorScale(pellet.x * cone)).add(up.vectorScale(pellet.y * cone)).normalized();
            const end = eye.OutLocation.add(ray.vectorScale(20000));
            const hit = LibSystem.LineTraceSingle(GWorld, eye.OutLocation, end, traceChannel, true, [pawn], 0, new FHitResult(), true, FLinearColor.GREEN, FLinearColor.GREEN, 0).OutHit;
            if (!hit.bBlockingHit || !m.enemies.includes(hit.Actor) || this.down.has(hit.Actor)) continue;
            const metres = hit.Distance / 100;
            let table = config.damage[0];
            for (const row of config.damage) if (metres >= row.distance) table = row;
            const bone = String(hit.BoneName).toLowerCase();
            const region = /head|neck/.test(bone) ? 'head' : /arm|hand|thigh|calf|foot|leg/.test(bone) ? 'limb' : 'body';
            this.applyHit(hit.Actor, table[region], config.id, region);
        }
    };
    combat.timer = setInterval(() => {
        try {
            if (global.Merged !== m || GWorld !== m.world) { clearInterval(combat.timer); return; }
            const now = LibGameplay.GetTimeSeconds(GWorld);
            for (const [pawn, ready] of combat.down) if (now >= ready && IsValidUObject(pawn)) {
                pawn.AvatarState.setHealth(100); pawn.SetActorEnableCollision(true); pawn.SetActorHiddenInGame(false);
                combat.down.delete(pawn);
            }
            for (const pawn of m.squad) for (const weapon of pawn.AvatarState.GetAllInventoryItems().OutItems) {
                if (ObjectIsA(weapon, ASpectreMeleeEquippable) && !combat.meleeBindings.some(b => b.weapon === weapon)) {
                    const original = weapon.ProcessMeleeHit;
                    weapon.ProcessMeleeHit = function (result, effect) {
                        const target = result.HitResult.Actor;
                        const eligible = combat.canAttack(pawn) && m.enemies.includes(target) && !combat.down.has(target);
                        const healthBefore = eligible ? target.AvatarState.getHealth() : 0;
                        const armorBefore = eligible ? target.AvatarState.getArmor() : 0;
                        original.call(this, result, effect);
                        try {
                            if (eligible) {
                                combat.meleeHits++;
                                const health = target.AvatarState.getHealth(), armor = target.AvatarState.getArmor();
                                // The script-based knife can apply its original effect locally.
                                if (health !== healthBefore || armor !== armorBefore) {
                                    combat.recordHit(target, result.DamageDone, 'knife', 'melee', healthBefore, health);
                                } else combat.applyHit(target, result.DamageDone, 'knife', 'melee');
                            }
                        } catch (e) { if (combat.errors.length < 10) combat.errors.push(String(e)); }
                    };
                    combat.meleeBindings.push({ weapon, original });
                }
                if (!ObjectIsA(weapon, ASpectreWeapon) || combat.bindings.some(b => b.weapon === weapon)) continue;
                const handle = weapon.HandleWeaponFired.Add(() => {
                    try { combat.fire(weapon, pawn); } catch (e) { if (combat.errors.length < 10) combat.errors.push(String(e)); }
                });
                combat.bindings.push({ weapon, handle });
            }
            combat.bindings = combat.bindings.filter(b => IsValidUObject(b.weapon));
            combat.meleeBindings = combat.meleeBindings.filter(b => IsValidUObject(b.weapon));
        } catch (e) { if (combat.errors.length < 10) combat.errors.push(String(e)); }
    }, 100);
    return JSON.stringify({ ready: true, enemies: m.enemies.length, resetSeconds: 3 });
})();
