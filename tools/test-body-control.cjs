// Offline test of mod/probe/body-control.js (session bodyctl1) against a stand-in of the engine objects
// it touches. Proves the probe's logic only; nothing here says what the game does.
// The stand-in's defaults follow what rangefacts1 measured (logs/feel-rangefacts1-script-7-...json):
// an AI-held body at Role 2 stays in place while its velocity reads 171 every few looks; K2_DestroyActor
// on the spawned controller leaves it in the world. A body at Role 3 walks at 420 cm/s (the match bots'
// speed, logs/match-combat-facts-1-codexmatch1203q.json) - a stand-in choice so that both letters occur.
// Then planted faults: each is a change to the probe's text that one check or more must catch.
// usage: node tools/test-body-control.cjs
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'mod', 'probe', 'body-control.js'), 'utf8');
const SHOT_KEY = '^AAUPoB9NhwxFxvBLyyiwUupgv', INPUT_KEY = '^AAgNh6FqdtXuHkP3IqNE87lBE';

function makeWorld(opt) {
    opt = Object.assign({ role3Moves: true, role2Moves: false, destroyWorks: false, destroyBot: true, focal: true,
        shotSpends: true, triggerSticks: false, possessThrows: false, unpossessWorks: true, roleWritable: true,
        playerIn: 0, noDummy: false, holdDummy: true, moveCode: 2, placeThrowsAfter: 0, roleStuck: false, betaForeign: false }, opt || {});
    let clock = 1000000, nextId = 1;
    const timers = new Map();
    const log = [];
    const V = (x, y, z) => ({ X: x, Y: y, Z: z });
    const cls = n => { const f = function () {}; f.toString = () => 'function ' + n + '() {\n    [native code]\n}'; return f; };
    const AAIController = cls('AAIController'), ASpectrePlayerPawn = cls('ASpectrePlayerPawn'), AActor = cls('AActor');
    const DummyCtrlClass = cls('BP_Spectre_AIController_Dummy_C');
    const actors = { ai: [], pawns: [] };
    function item(count) { return { GetItemCount: () => count }; }
    function Gun(owner) {
        const g = { isGun: true, clip: 12, total: 48, MyPawn: owner, firing: false, toString: () => '[BP_Pistol_SemiAuto_C_1 - <<ASpectreWeapon>>]',
            GetCurrentAmmoInClip() { return this.clip; }, GetCurrentAmmo() { return this.total; }, GetCurrentState() { return 4; } };
        return g;
    }
    function Pawn(label, at) {
        const p = { label, Role: 2, alive: true, at: V(at[0], at[1], at[2]), yaw: 0, vel: 0, Controller: null, PlayerState: null, owner: null,
            FixedTickInputProxy: { FixedTickInput: null }, toString() { return '[BP_Spectre_Pawn_FT_C_' + label + ' - <<ASpectrePlayerPawn>>]'; },
            GetLocalRole() { return this.Role; }, IsAlive() { return this.alive; }, K2_GetActorLocation() { if (this.AIHeld && opt.placeThrowsAfter && ++this.looks > opt.placeThrowsAfter) throw Error('stand-in: place unreadable'); return V(this.at.X, this.at.Y, this.at.Z); }, looks: 0,
            K2_GetActorRotation() { return { Yaw: this.yaw, Pitch: 0, Roll: 0 }; }, GetVelocity() { return V(this.vel, 0, 0); },
            GetOwner() { return this.owner; }, SetOwner(o) { this.owner = o; }, GetOwningPlayerState() { return ps; },
            IsFiring() { return this.gun ? this.gun.firing : false; }, GetPrimaryEquippedItem() { return this.gun; }, GetTransform() { return { at: this.at }; } };
        let role = 2;
        Object.defineProperty(p, 'Role', { get() { return role; }, set(v) { if (opt.roleWritable && !(opt.roleStuck && role === 3)) role = v; }, enumerable: true });
        p.gun = Gun(p);
        return p;
    }
    const ps = { money: 800, toString: () => '[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]',
        GetMoney() { return this.money; }, GetSpendableAmountMoney() { return this.money; }, GetSponsor() { return sponsor; },
        redeploy: null, GetActiveRedeployActor() { return this.redeploy; } };
    const sponsor = { toString: () => '[Sponsor_Soldier - <<USponsor>>]' };
    const bodies = [Pawn('alpha', [0, 0, 60]), Pawn('beta', [400, 0, 60]), Pawn('omega', [800, 0, 60])];
    const states = bodies.map((b, i) => { const s = { getPawn: () => b, getPlayerState: () => ps, getAvatarId: () => i,
        getPrimaryEquipment: () => item(2), getSecondaryEquipment: () => item(1), getTertiaryEquipment: () => item(1) }; b.AvatarState = s; return s; });
    ps.AvatarStates = states;
    const pc = { toString: () => '[BP_SpectreShootingRangeController_C_1 - <<ASpectrePlayerController>>]', PlayerState: ps, pawn: null,
        K2_GetPawn() { return this.pawn; } };
    function possessByPlayer(b) { if (pc.pawn) pc.pawn.Controller = null; pc.pawn = b; b.Controller = pc; }
    for (const b of bodies) b.owner = pc;
    possessByPlayer(bodies[opt.playerIn]);
    const foreign = { toString: () => '[SomeOtherController_C_1 - <<AController>>]' };
    if (opt.betaForeign) bodies[1].Controller = foreign;
    ps.GetNextUncontrolledAvatar = () => bodies.find(b => !b.Controller) || null;
    const gm = { NumBots: 1, GameState: null };
    const dummyPS = { toString: () => '[BP_SpectrePlayerState_C_9 - <<ASpectrePlayerState>>]' };
    const gs = { PlayerArray: [ps, dummyPS], GetMaxAvatarsPerPlayer: () => 3 };
    gm.GameState = gs;
    const dummy = Pawn('dummy', [3000, 0, 60]);
    dummy.toString = () => '[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]';
    dummy.Role = 3;
    const dummyCtrl = { GetClass: () => DummyCtrlClass, toString: () => '[BP_Spectre_AIController_Dummy_C_1 - <<ABP_Spectre_AIController_Dummy_C>>]' };
    dummy.Controller = opt.holdDummy ? dummyCtrl : null;
    actors.ai.push(dummyCtrl);
    actors.pawns.push(...bodies);
    if (!opt.noDummy) actors.pawns.push(dummy);
    const calls = [];
    function AI() {
        const aiPS = { toString: () => '[BP_SpectrePlayerState_C_' + (nextId++) + ' - <<ASpectrePlayerState>>]', GetMoney: () => 0, GetSponsor: () => null,
            pendingKill: false, K2_DestroyActor() { this.pendingKill = true; const i = gs.PlayerArray.indexOf(this); if (i >= 0) gs.PlayerArray.splice(i, 1); } };
        const a = { id: nextId++, pawn: null, goal: null, focus: null, ctrl: { Yaw: 0, Pitch: 0 }, PlayerState: aiPS, pendingKill: false,
            toString() { return '[BP_Spectre_AIController_Dummy_C_' + this.id + ' - <<ABP_Spectre_AIController_Dummy_C>>]'; },
            GetLocalRole() { return 3; },
            Possess(p) { calls.push('possess'); if (opt.possessThrows) throw Error('native possession failed');
                if (p.Controller === pc) pc.pawn = null;
                p.Controller = this; this.pawn = p; p.PlayerState = aiPS; p.owner = this; p.AIHeld = true; },
            UnPossess() { calls.push('unpossess'); if (!opt.unpossessWorks) return; if (this.pawn) { this.pawn.Controller = null; this.pawn.PlayerState = null; this.pawn.vel = 0; this.pawn.AIHeld = false; } this.pawn = null; this.goal = null; },
            StopMovement() { this.goal = null; if (this.pawn) this.pawn.vel = 0; },
            StopLogic() {}, K2_GetPawn() { return this.pawn; },
            MoveToLocation(goal) { calls.push('move'); if (opt.moveCode === 2) this.goal = goal; return opt.moveCode; }, GetMoveStatus() { return this.goal ? 2 : 0; },
            K2_DestroyActor() { calls.push('destroy-actor'); if (opt.destroyWorks) remove(this); },
            GetControlRotation() { return { Yaw: this.ctrl.Yaw, Pitch: this.ctrl.Pitch }; },
            K2_ClearFocus() { this.focus = null; } };
        if (opt.focal) a.K2_SetFocalPoint = function (pt) { calls.push('focus'); this.focus = pt; };
        a[SHOT_KEY] = function () { calls.push('shot'); const g = this.pawn && this.pawn.gun; if (g && opt.shotSpends) g.clip--; if (g && opt.triggerSticks) g.firing = true; };
        return a;
    }
    function remove(a) { a.pendingKill = true; const i = actors.ai.indexOf(a); if (i >= 0) actors.ai.splice(i, 1); }
    if (opt.destroyBot) gm.DestroyBot = function (a) { calls.push('destroy-bot'); if (a.pawn) { a.pawn.alive = false; } remove(a); gm.NumBots--;
        const i = gs.PlayerArray.indexOf(a.PlayerState); if (i >= 0) gs.PlayerArray.splice(i, 1); };
    function tickWorld(ms) {
        for (const a of actors.ai) {
            const p = a.pawn;
            if (!p) continue;
            if (a.goal) {
                const moves = p.Role === 3 ? opt.role3Moves : opt.role2Moves;
                if (moves) {
                    const dx = a.goal.X - p.at.X, dy = a.goal.Y - p.at.Y, d = Math.hypot(dx, dy), step = 420 * ms / 1000;
                    if (d > 50) { p.at.X += dx / d * Math.min(step, d); p.at.Y += dy / d * Math.min(step, d); p.vel = 420; } else { a.goal = null; p.vel = 0; }
                } else {
                    // rangefacts1: the place stays (after one 13 cm settle), the velocity reads 171 in three looks of four.
                    if (!a.settled) { p.at.X -= 13; a.settled = true; }
                    a.flip = ((a.flip || 0) + 1) % 4; p.vel = a.flip ? 171 : 0;
                }
            }
            if (a.focus) {
                const want = Math.atan2(a.focus.Y - p.at.Y, a.focus.X - p.at.X) * 180 / Math.PI;
                a.ctrl.Yaw = want; p.yaw = want;
            }
        }
    }
    function setT(fn, ms, interval) { const id = nextId++; timers.set(id, { fn, due: clock + Math.max(1, ms), ms: Math.max(1, ms), interval }); return id; }
    function advance(ms) {
        const end = clock + ms;
        let lastTick = clock;
        while (true) {
            let next = null;
            for (const [id, t] of timers) if (next === null || t.due < timers.get(next).due) next = id;
            if (next === null || timers.get(next).due > end) break;
            const t = timers.get(next);
            tickWorld(t.due - lastTick); lastTick = t.due; clock = t.due;
            if (t.interval) t.due += t.ms; else timers.delete(next);
            t.fn();
        }
        tickWorld(end - lastTick); clock = end;
    }
    const input = function (who, action, ev) {
        log.push(action + ':' + ev);
        if (ev !== 0) return;
        if (action === 'UseDualitySwap') { const cur = bodies.indexOf(pc.pawn); for (let k = 1; k < 3; k++) { const b = bodies[(cur + k) % 3]; if (!b.Controller) { possessByPlayer(b); break; } } }
        if (action === 'Fire' && log.includes('DualityEquipment:0')) { ps.redeploy = { r: 1 }; const b = ps.GetNextUncontrolledAvatar(); if (b) b.at.X += 600;
            setT(() => { ps.redeploy = null; }, 900, false); }
    };
    const ctx = {
        GWorld: { w: 1 }, LocalRangeController: pc, Merged: undefined,
        LibJavascript: { GetNetMode: () => 0 },
        LibGameplay: { GetAllActorsOfClass: (w, k) => ({ OutActors: k === AAIController ? actors.ai.slice() : actors.pawns.slice() }),
            GetGameMode: () => gm, GetGameState: () => gs },
        LibSpectreGameplay: { SpawnActorFromClass: (w, k) => { calls.push('spawn'); if (k !== DummyCtrlClass) return null; const a = AI(); actors.ai.push(a); gm.NumBots++; gs.PlayerArray.push(a.PlayerState); return a; } },
        UNavigationSystemV1: { FindPathToLocationSynchronously: (w, from, to) => ({ IsValid: () => true, IsPartial: () => false,
            PathPoints: [V(from.X, from.Y, from.Z), V((from.X + to.X) / 2, from.Y + 100, from.Z), V(to.X, to.Y, to.Z)] }) },
        UMTInputBlueprintFunctionLibrary: { [INPUT_KEY]: input },
        UJavascriptLibrary: { IsPendingKill: o => !!(o && o.pendingKill) },
        AAIController, ASpectrePlayerPawn, AActor,
        ASpectreWeapon: { Cast: x => x && x.isGun ? x : null },
        Date: { now: () => clock },
        setInterval: (f, ms) => setT(f, ms, true), clearInterval: id => timers.delete(id),
        setTimeout: (f, ms) => setT(f, ms, false), clearTimeout: id => timers.delete(id),
        JSON, Math, Object, Array, String, Number, Error, Set, Map, RegExp
    };
    ctx.global = ctx;
    vm.createContext(ctx);
    return { foreign, ctx, advance, bodies, pc, ps, gm, gs, actors, dummy, calls, log, timers, opt, setWorld: w => { ctx.GWorld = w; } };
}

let passed = 0, failed = 0;
const failures = [];
function check(cond, label) { if (cond) passed++; else { failed++; failures.push(label); } }

function run(W, source, word, waitMs) {
    W.ctx.global.scriptStageWord = word;
    let out;
    try { out = JSON.parse(vm.runInContext(source, W.ctx)); } catch (e) { out = { error: 'TEST: ' + e.message }; }
    if (waitMs) W.advance(waitMs);
    return out;
}

function scenarios(source, checkFn) {
    const c = checkFn;
    // S1: as measured, with a stand-in where Role 3 walks
    {
        const W = makeWorld();
        const f = run(W, source, 'facts');
        c(f.baseline && f.baseline.bodies.length === 3 && f.baseline['player-body'] === 'alpha', 'S1 facts: three bodies, the player in alpha');
        c(f.baseline && f.baseline['ai-controllers'] === 1 && f.baseline['player-array'] === 2, 'S1 facts: counts');
        c(run(W, source, 'facts').error, 'S1 facts twice refused');
        const ma = run(W, source, 'move-a', 5000);
        c(ma.trial && ma.trial.state === 'moving' && ma.trial['move-code'] === 2, 'S1 move-a started');
        const ra = run(W, source, 'report-a').trial;
        c(ra.state === 'done' && ra.judged && ra.judged.letter === 'did not move', 'S1 A: did not move (place stood, velocity read)');
        c(ra.judged && ra.judged['max-velocity-read'] === 171, 'S1 A: the velocity read is kept apart');
        c(ra.judged && ra.judged.rows >= 150 && ra.rows.length === ra.judged.rows, 'S1 A: a row at every look for 3 s');
        c(ra.release && ra.release.clean === 1, 'S1 A: release clean');
        c(W.bodies[1].Controller === null && W.bodies[1].Role === 2 && W.bodies[1].owner === W.pc && W.bodies[1].PlayerState === null, 'S1 A: beta as before');
        c(run(W, source, 'move-a').error, 'S1 A twice refused');
        run(W, source, 'move-b', 5000);
        const rb = run(W, source, 'report-b').trial;
        c(rb.mode === 'role-3' && rb.judged && rb.judged.letter === 'moved', 'S1 B: moved at role 3');
        c(rb.judged && rb.judged['top-speed-cm-s'] > 350 && rb.judged['top-speed-cm-s'] < 480, 'S1 B: speed from places');
        c(rb.release && rb.release['role-as-before'] === 1 && W.bodies[1].Role === 2, 'S1 B: role back to 2');
        run(W, source, 'move-c', 5000);
        const rc = run(W, source, 'report-c').trial;
        c(rc.body === 'omega' && rc.mode === 'role-3' && rc.judged.letter === 'moved', 'S1 C: omega in B\'s way');
        c(W.bodies[2].Role === 2 && W.bodies[2].Controller === null, 'S1 C: omega as before');
        const h = run(W, source, 'hold', 1000);
        c(h.trial && h.trial.state === 'holding' && h.trial.mode === 'role-3', 'S1 hold taken in C\'s way');
        c(h.trial.f && h.trial.f.kept === 1 && h.trial.f['pawn-player-state-is-ai'] === 1, 'S1 F: state kept, pawn player state the AI\'s');
        run(W, source, 'look', 3000);
        const d = run(W, source, 'report-d').trial;
        c(d.letter === 'looked (body turned)', 'S1 D: looked');
        run(W, source, 'shoot', 3000);
        const e = run(W, source, 'report-e').trial;
        c(e.letter === 'shot' && e.spent === 1, 'S1 E: one round spent');
        const u = run(W, source, 'unhold');
        c(u.unhold && u.unhold.clean === 1 && W.bodies[1].Controller === null && W.bodies[1].Role === 2, 'S1 unhold clean');
        c(W.actors.ai.every(a => !a.focus), 'S1 (checker) the focus cleared at the unhold');
        c(W.timers.size === 0, 'S1 (checker) no timer left after the unhold (the hold deadline cleared)');
        c(W.actors.ai.length === 2, 'S1 the controller still there before release');
        const r = run(W, source, 'release').released;
        c(r && r.clean === 1 && r['controller-left'] === 0 && r['ai-player-state-left'] === 0, 'S1 release clean');
        c(r && r.steps.indexOf('destroy-bot:1') >= 0, 'S1 the game mode\'s DestroyBot used');
        c(W.calls.indexOf('move') >= 0 && W.calls.filter(x => x === 'spawn').length === 1, 'S1 one controller for the session');
        c(run(W, source, 'move-a').error, 'S1 no trial after release');
        const w1 = run(W, source, 'who-1').who;
        c(w1 && w1.one === 1 && w1['player-body'] === 'alpha', 'S1 who-1');
        run(W, source, 'swap-1', 4000);
        const s1 = run(W, source, 'report-swap-1').g;
        c(s1.state === 'done' && /^swapped \(alpha -> beta\)/.test(s1.letter), 'S1 swap-1');
        run(W, source, 'swap-2', 4000);
        const s2 = run(W, source, 'report-swap-2').g;
        c(/^swapped/.test(s2.letter), 'S1 swap-2');
        run(W, source, 'puck', 7000);
        const pk = run(W, source, 'report-puck').g;
        c(/^puck thrown/.test(pk.letter) && pk['redeploy-seen'] === 1, 'S1 puck');
        const fin = run(W, source, 'final');
        c(fin.final && fin.final['as-start'] === 1, 'S1 final as at the start');
        c(fin.letters && fin.letters.a === 'did not move' && fin.letters.b === 'moved' && fin.letters.released === 'released clean', 'S1 letters');
        c(W.timers.size === 0, 'S1 no timer left in the stand-in');
        c(W.log.filter(x => /:0$/.test(x)).length === W.log.filter(x => /:1$/.test(x)).length, 'S1 every press released');
    }
    // S2: K2_DestroyActor does nothing (as measured) and DestroyBot is missing
    {
        const W = makeWorld({ destroyBot: false });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000);
        const r = run(W, source, 'release').released;
        c(r && r.clean === 0 && r['controller-left'] === 1 && r.steps.indexOf('destroy-bot: missing routine') >= 0, 'S2 controller left reported, missing routine named');
        c(r && r['ai-player-state-left'] === 0, 'S2 the AI player state removed');
        const fin = run(W, source, 'final');
        c(fin.final && fin.final['ai-controllers-as-start'] === 0 && fin.final['as-start'] === 0, 'S2 final not as start');
    }
    // S3: the focal routine is missing
    {
        const W = makeWorld({ focal: false });
        run(W, source, 'facts'); run(W, source, 'hold', 500);
        const d = run(W, source, 'look', 2500);
        c(d.trial && d.trial.state === 'skipped' && /missing routine/.test(d.trial.why), 'S3 D skipped with the missing routine named');
        run(W, source, 'unhold');
        c(W.bodies[1].Controller === null, 'S3 beta free');
    }
    // S4: the player is in beta
    {
        const W = makeWorld({ playerIn: 1 });
        run(W, source, 'facts');
        const a = run(W, source, 'move-a', 5000);
        c(a.trial && a.trial.state === 'skipped' && /player is in beta/.test(a.trial.why), 'S4 A skipped: the player is in beta');
        c(W.pc.pawn === W.bodies[1] && W.bodies[1].Controller === W.pc, 'S4 the player keeps beta');
        run(W, source, 'move-b', 5000);
        const cc = run(W, source, 'move-c', 5000);
        c(cc.trial && cc.trial.state === 'skipped' && /by the rule/.test(cc.trial.why), 'S4 C skipped by its rule');
        const rc4 = run(W, source, 'report-c');
        c(!rc4.error && rc4.trial && rc4.trial.state === 'skipped', 'S4 the report of a skipped trial reads');
    }
    // S5: UnPossess does nothing: the release leaves the controller on beta -> halted
    {
        const W = makeWorld({ unpossessWorks: false });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000);
        const ra = run(W, source, 'report-a');
        c(ra.halted && ra.trial.release && ra.trial.release.clean === 0, 'S5 A release not clean, halted');
        const b = run(W, source, 'move-b', 5000);
        c(b.trial && b.trial.state === 'halted', 'S5 B answers halted');
        const rb5 = run(W, source, 'report-b');
        c(!rb5.error && rb5.trial && rb5.trial.state === 'halted', 'S5 the report of a halted trial reads');
        c(W.bodies[1].Role === 2, 'S5 role never touched after the halt');
        const r = run(W, source, 'release').released;
        c(r && r.steps.some(x => /still holds/.test(x)) && W.calls.indexOf('destroy-bot') < 0 && W.bodies[1].alive, 'S5 no removal while the controller holds beta');
    }
    // S6: the trigger stays held after the shot
    {
        const W = makeWorld({ triggerSticks: true });
        run(W, source, 'facts'); run(W, source, 'hold', 500); run(W, source, 'shoot', 3000);
        const e = run(W, source, 'report-e');
        c(e.halted && /trigger still held/.test(e.trial.letter) && W.bodies[1].Controller === null, 'S6 halted and beta let go');
    }
    // S7: the hold's own deadline
    {
        const W = makeWorld();
        run(W, source, 'facts'); run(W, source, 'hold', 41000);
        c(W.bodies[1].Controller === null && W.bodies[1].Role === 2, 'S7 the hold let go by its deadline');
        const u = run(W, source, 'unhold');
        c(u.unhold === 'nothing held' && /deadline/.test(u.trial.state), 'S7 unhold finds nothing held');
    }
    // S8: the world changes during a trial
    {
        const W = makeWorld();
        run(W, source, 'facts'); run(W, source, 'move-a', 500);
        const n = W.calls.length;
        W.setWorld({ w: 2 }); W.advance(4000);
        c(W.calls.slice(n).length === 0, 'S8 nothing is called on the old world\'s objects');
        c(W.timers.size === 0, 'S8 the trial\'s timer ends with the world');
        c(run(W, source, 'report-a').error, 'S8 a new world refuses the old record');
    }
    // S9: the role write does not take; then possession throws at role 3
    {
        const W = makeWorld({ roleWritable: false });
        run(W, source, 'facts');
        const b = run(W, source, 'move-b', 5000);
        c(b.trial && b.trial.state === 'failed' && /did not read 3/.test(b.trial.errors.join(' ')), 'S9 B refused when the role does not read 3');
        c(W.bodies[1].Controller === null, 'S9 beta not taken');
        const W2 = makeWorld({ possessThrows: true });
        run(W2, source, 'facts');
        const b2 = run(W2, source, 'move-b', 5000);
        c(b2.trial && b2.trial.state === 'failed' && W2.bodies[1].Role === 2 && W2.bodies[1].Controller === null, 'S9 possession throws: role back, beta free');
    }
    // S10: the shot routine spends nothing
    {
        const W = makeWorld({ shotSpends: false });
        run(W, source, 'facts'); run(W, source, 'hold', 500); run(W, source, 'shoot', 3000);
        const e = run(W, source, 'report-e').trial;
        c(e.letter === 'not shot' && e.calls === 1, 'S10 not shot when the clip is unchanged');
    }
    // S11: words in the wrong order or unknown
    {
        const W = makeWorld();
        c(run(W, source, 'move-a').error, 'S11 a trial before facts refused');
        run(W, source, 'facts');
        const g = run(W, source, 'swap-1', 4000);
        c(g.g && g.g.state === 'skipped' && W.pc.pawn === W.bodies[0], 'S11 G before release skipped, nothing pressed');
        c(run(W, source, 'nonsense').error, 'S11 unknown word');
        c(run(W, source, 'report-c').trial.state === 'not run', 'S11 a report of a trial not run');
    }
    // S15 (checker): the role cannot be put back after B: not clean, halted
    {
        const W = makeWorld({ roleStuck: true });
        run(W, source, 'facts'); run(W, source, 'move-b', 5000);
        const rb = run(W, source, 'report-b');
        c(rb.trial.release && rb.trial.release.clean === 0 && rb.trial.release['role-as-before'] === 0 && rb.halted, 'S15 a role not back is not clean and halts');
    }
    // S16 (checker): release while holding and looking: every timer ends
    {
        const W = makeWorld();
        run(W, source, 'facts'); run(W, source, 'hold', 300); run(W, source, 'look', 300);
        const r = run(W, source, 'release').released;
        c(r && W.timers.size === 0 && W.bodies[1].Controller === null, 'S16 the release ends every timer and lets beta go');
    }
    // S17 (checker): a body held by another controller is never taken
    {
        const W = makeWorld({ betaForeign: true });
        run(W, source, 'facts');
        const a = run(W, source, 'move-a', 5000);
        c(a.trial && a.trial.state === 'failed' && /has a controller/.test(a.trial.why) && W.bodies[1].Controller === W.foreign, 'S17 beta with another controller not taken');
    }
    // S18 (checker): a role changed by the end is seen by final
    {
        const W = makeWorld();
        run(W, source, 'facts'); W.bodies[2].Role = 3;
        const f = run(W, source, 'final').final;
        c(f && f['roles-as-start'] === 0 && f['as-start'] === 0, 'S18 final sees a role not as at the start');
    }
    // S19 (checker): DestroyBot missing, K2_DestroyActor works: the controller removed by it
    {
        const W = makeWorld({ destroyBot: false, destroyWorks: true });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000);
        const r = run(W, source, 'release').released;
        c(r && r.clean === 1 && W.calls.indexOf('destroy-actor') >= 0 && r['controller-left'] === 0, 'S19 K2_DestroyActor used when DestroyBot is missing');
    }
    // S12 (checker): the game refuses the move request: its own letter, never "did not move"; beta let go
    {
        const W = makeWorld({ moveCode: 0 });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000);
        const ra = run(W, source, 'report-a').trial;
        c(ra.state === 'done' && ra.ended === 'move refused' && ra.judged.letter === 'move refused', 'S12 a refused move reads "move refused"');
        c(ra.release && ra.release.clean === 1 && W.bodies[1].Controller === null, 'S12 beta let go after the refusal');
    }
    // S13 (checker): a look of the move watcher throws: the trial ends, beta is let go, the probe halts
    {
        const W = makeWorld({ placeThrowsAfter: 20 });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000);
        const ra = run(W, source, 'report-a');
        c(ra.trial.state === 'done' && ra.trial.ended === 'watcher error' && ra.halted, 'S13 the watcher error ends the trial and halts');
        c(W.bodies[1].Controller === null && W.bodies[1].Role === 2 && W.timers.size === 0, 'S13 beta let go, no timer left');
    }
    // S14 (checker): the release could not free beta: G sends no input
    {
        const W = makeWorld({ unpossessWorks: false });
        run(W, source, 'facts'); run(W, source, 'move-a', 5000); run(W, source, 'release');
        const n = W.log.length;
        const g = run(W, source, 'swap-1', 4000);
        c(g.g && g.g.state === 'skipped' && /still holds a body/.test(g.g.why) && W.log.length === n, 'S14 no swap input while the probe controller holds beta');
        const w = run(W, source, 'who-1').who;
        c(w && w['next-uncontrolled'] === 'omega' && w.bodies[1]['controller-is'] === 'probe-ai' && w.bodies[1]['owner-is-player'] === 1 && typeof w['num-bots'] === 'number', 'S14 who reads the owner, the next uncontrolled body and NumBots');
    }
}

// Used by a rehearsal of the reader (a stand-in session made from this file's stand-in): no test is run then.
if (require.main !== module) { module.exports = { makeWorld, run, SOURCE }; return; }
// ---- the probe as it is
scenarios(SOURCE, check);
const base = { passed, failed, failures: failures.slice() };

// ---- planted faults: each must make at least one check fail
const FAULTS = [
    ['a release that leaves a controller', "s('unpossess', () => call(ai, 'UnPossess', 'unpossess'));", ''],
    ['a role not put back', "if (h.roleSet && read(() => p.GetLocalRole()) !== h.roleBefore) s('role-put-back', () => { p.Role = h.roleBefore; });", ''],
    ['"moved" without a changed place', "out.letter = max >= MOVED_CM", "out.letter = out['max-velocity-read'] >= MOVED_CM"],
    ['a missing routine passes silently', "return typeof v === 'function' ? v : null;", "return typeof v === 'function' ? v : function () {};"],
    ['the halt not respected', "if (st.halted) { st.trials[t] = { trial: t, state: 'halted', why: st.halted }; return say(Object.assign(head(st), { trial: st.trials[t] })); }", ''],
    ['the owner not put back', "if (read(() => p.GetOwner()) !== h.ownerBefore) s('owner-put-back', () => call(p, 'SetOwner', 'set-owner', [h.ownerBefore]));", ''],
    ['no deadline on the hold', "after(st, HOLD_MS,", "(() => {})(st, HOLD_MS,"],
    ['removal while the controller holds a body', "if (read(() => ai.K2_GetPawn())) r.steps.push('the controller still holds ' + name(read(() => ai.K2_GetPawn())) + ': not removed');\n                else {", "{"],
    ['the shot judged by the call', "rec.letter = rec.spent > 0 ? 'shot' : 'not shot';", "rec.letter = rec.calls ? 'shot' : 'not shot';"],
    ['a trial on the player\'s own body', "if (read(() => st.pc.K2_GetPawn()) === p) throw Error('the player is in ' + b.name + ': it is never taken');", ''],
    ['the final ignores the AI controller count', "'ai-controllers-as-start': now['ai-controllers'] === base['ai-controllers'] ? 1 : 0,", "'ai-controllers-as-start': 1,"],
    ['a watcher timer left in the list', "const i = st.timers.indexOf(t); if (i >= 0) st.timers.splice(i, 1); };", "};"],
    ['C ignores its rule', "if (moveLetter(st.trials.a) === 'moved') return 'as-is';", "return 'as-is';"],
    ['possession failure not undone', "rec.steps.push('possess threw: ' + text(e)); letGo(st, 'possession failed', rec); throw e;", "rec.steps.push('possess threw: ' + text(e)); st.holding = null; throw e;"],
    ['the trigger left held not judged', "if (rec.after[1]) { rec.letter += ', trigger still held';", "if (false) { rec.letter += ', trigger still held';"],
    ['the AI player state left in the array', "try { call(aps, 'K2_DestroyActor', 'destroy-actor'); r.steps.push('destroy-left-player-state:1'); }", "try { r.steps.push('destroy-left-player-state:1'); }"],
    ['a press never released', "after(st, ms, () => input.call(UMTInputBlueprintFunctionLibrary, st.pc, action, 1));", ''],
    ['the trial keeps running past 3 s', "if (ms >= TRIAL_MS || ms >= TRIAL_CAP_MS)", "if (ms >= TRIAL_CAP_MS * 10)"],
    ['the world check dropped', "if (!scoped(st)) { rec.state = 'world left'; clearTimers(st); return; }", ''],
    // the checker's ten (V1g)
    ['checker: the move watcher error not caught', "} catch (e) { rec.errors.push('watcher: ' + text(e)); fault(st, 'the move watcher threw'); finishTrial(st, rec, 'watcher error'); }", "} catch (e) { throw e; }"],
    ['checker: a refused move judged "did not move"', "if (why === 'move refused') rec.judged.letter = 'move refused';", ''],
    ['checker: G sends input while the probe holds a body', "if (st.ai && st.bodies.some(b => whoHolds(st, b.pawn) === 'probe-ai'))", "if (false)"],
    ['checker: the clean check ignores the role', "check['no-controller'] && check['role-as-before'] && check['player-same-body']", "check['no-controller'] && check['player-same-body']"],
    ['checker: the release keeps the timers', "if (st.released) return say(Object.assign(head(st), { error: 'ERROR: released already', released: st.released }));\n            clearTimers(st);", "if (st.released) return say(Object.assign(head(st), { error: 'ERROR: released already', released: st.released }));"],
    ['checker: a body with a controller is taken', "if (read(() => p.Controller)) throw Error(b.name + ' has a controller: ' + name(read(() => p.Controller)));", ''],
    ['checker: the final ignores the roles', "'roles-as-start': now.bodies.every((b, i) => b.role === base.bodies[i].role) ? 1 : 0,", "'roles-as-start': 1,"],
    ['checker: no K2_DestroyActor when DestroyBot is missing', "if (listed()) { try { call(ai, 'K2_DestroyActor', 'destroy-actor'); r.steps.push('destroy-actor:1'); }", "if (listed()) { try { r.steps.push('destroy-actor:1'); }"],
    ['checker: the unhold keeps the hold deadline', "const rec = st.trials.f;\n            clearTimers(st);", "const rec = st.trials.f;"],
    ['checker: the focus never cleared', "if (h.focus) s('clear-focus', () => call(ai, 'K2_ClearFocus', 'clear-focus'));", ''],
    ['G allowed before release', "if (!st.released) { rec.state = 'skipped'; rec.why = 'not released yet: G comes after release'; return say(Object.assign(head(st), { g: rec })); }", '']
];
let caught = 0;
const missed = [];
for (const [label, from, to] of FAULTS) {
    if (SOURCE.split(from).length !== 2) { missed.push(label + ' (TEXT NOT FOUND ONCE)'); continue; }
    const mutated = SOURCE.replace(from, to);
    let f = 0;
    passed = 0; failed = 0; failures.length = 0;
    try { scenarios(mutated, (cond) => { if (!cond) f++; }); } catch (e) { f++; }
    if (f > 0) caught++; else missed.push(label);
}
for (const x of base.failures) console.log('FAILED: ' + x);
for (const x of missed) console.log('FAULT NOT CAUGHT: ' + x);
console.log(base.passed + ' passed, ' + base.failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(base.failed === 0 && caught === FAULTS.length ? 0 : 1);
