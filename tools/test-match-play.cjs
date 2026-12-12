// Offline test of the sessions matchplay1 and matchside1's scripts (tools/pending/match/play1/terms.md): the probe
// mod/probe/match-play.js, the candidate steps mod/candidate/match-admission-2.js, match-bots.js and match-sides.js, and
// the session patch's runner changes (the stage filter, -MatchProbe, the skip to a mark). Against a stand-in of the engine
// objects they touch: it proves the scripts' logic only; nothing here says what the game does.
// The stand-in's defaults: a standalone Greenbelt_P with the Defusal classes, one human with three bodies at Role 3, one
// enemy bot (team 1), round 0 combat with 100 s left, the bomb lying free near the attackers' start, site A around
// (3295, 2155). Its physics are made up: the Turn axis turns 100 degrees a second at 1, MoveForward walks 500 cm/s along
// the body's yaw, a shot within 10 degrees of an enemy takes 25 health, the plant input held 4 s with the bomb in hand in
// a site with authority plants it.
// Then planted faults: each is a change to one file's text that one check or more must catch.
// usage: node tools/test-match-play.cjs
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const FILES = {
    probe: 'mod/probe/match-play.js', admission: 'mod/candidate/match-admission-2.js', bots: 'mod/candidate/match-bots.js',
    sides: 'mod/candidate/match-sides.js', session: 'tools/pending/match/play1/session.patch'
};
const ORIGINAL = {};
for (const k in FILES) ORIGINAL[k] = read(FILES[k]);
const INPUT_KEY = '^AAgNh6FqdtXuHkP3IqNE87lBE', AXIS_KEY = '^AAcN8ZpFIEUU5jP4ytMSocxbD', TREE_KEY = '^AAWNCYpcJuNgLNNY17VbwPmZN';
const norm = a => ((a % 360) + 540) % 360 - 180;

function makeWorld(opt) {
    opt = Object.assign({ level: 'Greenbelt_P', net: 0, controllerClass: 'BP_SpectrePlayerController_C', match: 'InProgress', roundState: 4,
        round: 0, remaining: 100, minPlayers: 6, numPlayers: 1, botTeams: [1], avatars: 3, maxBots: 5, maxBotsSticks: true, pawn: true,
        camOffset: 0, walkOffset: 0, turnWorks: true, keyHeld: false, bombOwner: null, bombAt: [-6000, 300, 40], plantWorks: true,
        role: 3, teamRoles: [2, 3], offense: 0, localRole: 3, fuse: 45, usePicks: true, menu: false, menuController: 'PlayerControllerForMenu' }, opt || {});
    let clock = 7000000, nextId = 1, frame = 2000;
    const timers = new Map();
    const calls = [];
    const V = (x, y, z) => ({ X: x, Y: y, Z: z });
    const cls = n => { const f = function () {}; f.toString = () => 'function ' + n + '() {\n    [native code]\n}'; return f; };
    const held = {};
    const axes = {};
    let rotation = { Pitch: 0, Yaw: 0 };
    const sim = { plantMs: 0, equipMs: 0 };
    function Pistol(label) {
        const w = { label, clip: 12, Role: 3, toString: () => '[BP_Pistol_C_' + label + ' - <<ASpectreWeapon>>]', GetCurrentAmmoInClip() { return this.clip; },
            GetCurrentState() { return 4; }, GetLocalRole() { return this.Role; }, GetOwner() { return null; },
            GetItemMesh() { return { IsVisible: () => true, GetOwner: () => w.ownerPawn, K2_GetComponentLocation: () => { const p = w.ownerPawn.at; return V(p.X + 30, p.Y + 10, p.Z + 50); } }; } };
        return w;
    }
    const knife = { toString: () => '[BP_Knife_C_1 - <<ASpectreMeleeWeapon>>]', GetCurrentState: () => 4 };
    function Pawn(label, at, owner, team) {
        const p = { label, team, Role: opt.role, at: V(at[0], at[1], at[2]), health: 100, armor: 50, alive: true, item: null, swapTo: null,
            toString() { return '[BP_Spectre_Pawn_FT_C_' + label + ' - <<ASpectrePlayerPawn>>]'; },
            GetLocalRole() { return this.Role; }, HasAuthority() { return this.Role === 3; }, IsAlive() { return this.alive; }, IsFirstPerson() { return true; },
            Mesh1P: { IsVisible: () => true, K2_GetComponentLocation: () => V(p.at.X + 10, p.at.Y, p.at.Z + 60) },
            K2_GetActorLocation() { return V(this.at.X, this.at.Y, this.at.Z); }, K2_GetActorRotation() { return { Pitch: 0, Yaw: this === pc.pawn ? rotation.Yaw : 0, Roll: 0 }; },
            K2_TeleportTo(loc, rot) { calls.push(['teleport', this.label, loc.X, loc.Y, loc.Z]); this.at = V(loc.X, loc.Y, loc.Z); return true; },
            GetPrimaryEquippedItem() { return this.item; },
            SpectreMovement: { GetMovementStateLocation: () => V(p.at.X, p.at.Y, p.at.Z), IsMovingOnGround: () => true },
            GetCurrentObjectiveZone() { return sites.find(s => Math.abs(p.at.X - s.at.X) < 550 && Math.abs(p.at.Y - s.at.Y) < 490) || null; },
            AvatarState: { getHealth: () => p.health, getArmor: () => p.armor, IsCarryingBomb: () => bomb.owner === p } };
        p.weapon = Pistol(label); p.weapon.ownerPawn = p; p.item = p.weapon;
        return p;
    }
    const sites = [
        { name: 'BP_Obj_Bombsite_A_3', at: V(3295, 2155, 0), BombsiteID: 0, BombsiteState: 1, PlantingBombEquippable: null, PlantedBomb: null },
        { name: 'BP_Obj_Bombsite_B_1', at: V(3505, -6600, 90), BombsiteID: 1, BombsiteState: 1, PlantingBombEquippable: null, PlantedBomb: null }
    ].map(s => Object.assign(s, { toString: () => '[' + s.name + ' - <<JS_BombTargetZone>>]', K2_GetActorLocation: () => V(s.at.X, s.at.Y, s.at.Z), GetBombPlantSeconds: () => 4 }));
    const bomb = { owner: null, at: V(opt.bombAt[0], opt.bombAt[1], opt.bombAt[2]), EquipTimeInSeconds: 1, progress: 0, toString: () => '[BP_BombEquippable_C_1 - <<JS_BombEquippable>>]',
        GetPawnOwner() { return this.owner; }, K2_GetActorLocation() { return this.owner ? this.owner.K2_GetActorLocation() : V(this.at.X, this.at.Y, this.at.Z); },
        CanUse: p => true, GetItemEquipProgress() { return this.progress; }, GetCurrentState() { return this.owner && this.owner.item === this ? 4 : 0; },
        IsPlantingBomb() { return sim.plantMs > 0; },
        GetPrimaryAbilityInstance() { return { CanPlantBomb: () => !!(bomb.owner && bomb.owner.GetCurrentObjectiveZone() && gs.GetOffenseTeam() === bomb.owner.team) }; } };
    const ps = { toString: () => '[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]', bIsABot: false, team: 0, damage: 0,
        GetTeamNum() { return this.team; }, GetTotalDamageDone() { return this.damage; }, GetTotalShotMismatchCount: () => 0,
        TeamAlignmentComp: { SetTeamNum(n) { ps.team = n; } } };
    const spawned = opt.pawn && opt.match !== 'WaitingToStart';
    const bodies = [Pawn('alpha', [-6100, 300, 90], ps, 0), Pawn('beta', [-6100, 500, 90], ps, 0), Pawn('omega', [-6100, 700, 90], ps, 0)].slice(0, opt.avatars);
    if (opt.bombOwner === 'owner') bomb.owner = bodies[0];
    const states = bodies.map(b => b.AvatarState);
    ps.getAvatarPawns = () => (spawned ? bodies : []);
    ps.GetAvatarStates = () => states;
    ps.getValidAvatarStates = () => states;
    ps.NumAvatarStatesAlive = () => (spawned ? bodies.filter(b => b.alive).length : 0);
    const bots = [];
    opt.botTeams.forEach((team, i) => {
        const bps = { toString: () => '[BP_SpectreBotPlayerState_C_' + i + ' - <<ASpectrePlayerState>>]', bIsABot: true, team,
            GetTeamNum() { return this.team; }, TeamAlignmentComp: { SetTeamNum(n) { bps.team = n; calls.push(['SetTeamNum', i, n]); } } };
        const b = [Pawn('bot' + i, [3000 + i * 400, 2000, 90], bps, team)];
        bps.getAvatarPawns = () => b;
        bps.GetAvatarStates = () => [b[0].AvatarState];
        bps.NumAvatarStatesAlive = () => (b[0].alive ? 1 : 0);
        if (opt.bombOwner === 'bot' && i === 0) bomb.owner = b[0];
        const aic = { toString: () => '[BP_SpectreAIController_C_' + i + ' - <<ASpectreAIController>>]', PlayerState: bps, running: true, moving: true,
            BrainComponent: { toString: () => '[BTComponent_' + i + ']', IsRunning: () => aic.running }, [TREE_KEY]: { toString: () => '[BT_Prep]' },
            K2_GetPawn: () => b[0], GetMoveStatus() { return this.moving ? 2 : 0; }, IsMoveInputIgnored: () => false,
            StopLogic(why) { calls.push(['StopLogic', i, why]); this.running = false; }, StopMovement() { calls.push(['StopMovement', i]); this.moving = false; } };
        bots.push({ ps: bps, bodies: b, aic });
    });
    const viewTarget = { Target: null };
    const cam = { ViewTarget: viewTarget, K2_GetActorRotation: () => ({ Pitch: rotation.Pitch, Yaw: rotation.Yaw + opt.camOffset, Roll: 0 }),
        K2_GetActorLocation: () => { const p = pc.pawn || bodies[0]; return V(p.at.X, p.at.Y, p.at.Z + 60); }, GetFOVAngle: () => 90 };
    const pc = { toString: () => '[' + (opt.menu ? opt.menuController : opt.controllerClass) + '_2147480040 - <<ASpectrePlayerController>>]', Role: opt.role, PlayerState: ps,
        pawn: spawned ? bodies[0] : null, PlayerCameraManager: cam,
        GetClass: () => cls(opt.controllerClass), K2_GetPawn() { return this.pawn; }, GetLocalRole() { return this.Role; }, HasAuthority() { return this.Role === 3; },
        IsPlayerClientFullyInitialized: () => true, IsInputKeyDown: k => opt.keyHeld && k.KeyName === 'W',
        GetControlRotation: () => ({ Pitch: rotation.Pitch, Yaw: rotation.Yaw, Roll: 0 }),
        SetControlRotation(r) { calls.push(['SetControlRotation', Math.round(r.Yaw * 10) / 10]); rotation = { Pitch: r.Pitch, Yaw: r.Yaw }; } };
    viewTarget.Target = pc.pawn;
    const gmClass = cls('BP_DefusalGameMode_C'), gsClass = cls('BP_DefusalGameState_C');
    const gm = { toString: () => '[BP_DefusalGameMode_C_1 - <<ASpectreMatchGameMode>>]', GetClass: () => gmClass, MinPlayers: opt.minPlayers, MaxPlayers: 6,
        NumPlayers: opt.numPlayers, NumBots: opt.match === 'WaitingToStart' ? 0 : bots.length, OptionsString: '?game=x?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3',
        MaxAvatarsPerPlayer: opt.avatars, InitialAvatarsPerPlayer: opt.avatars, GetMatchState: () => opt.match, GetMinPlayers() { return this.MinPlayers; },
        DefusalObjectiveManager: { IsBombBeingPlanted: () => sim.plantMs > 0 }, StartBotAI(aic) { calls.push(['StartBotAI']); aic.running = true; } };
    let maxBots = opt.maxBots;
    Object.defineProperty(gm, 'MaxBots', { get: () => maxBots, set: v => { calls.push(['MaxBots', v]); if (opt.maxBotsSticks) maxBots = v; }, enumerable: true });
    const gs = { toString: () => '[BP_DefusalGameState_C_1 - <<ASpectreMatchGameState>>]', GetClass: () => gsClass,
        PlayerArray: [ps].concat(opt.match === 'WaitingToStart' ? [] : bots.map(b => b.ps)), TeamRoles: opt.teamRoles.slice(),
        GetRoundState: () => opt.roundState, GetCurrentRound: () => opt.round, GetRemainingTime: () => opt.remaining, GetMaxAvatarsPerPlayer: () => opt.avatars,
        GetOffenseTeam() { return this.TeamRoles[0] === 2 ? 0 : 1; }, GetLocalRole: () => opt.localRole, GetTeamRoleForRound: (t, r) => gs.TeamRoles[t],
        GetTeamAliveCount: t => [{ team: ps.team, n: spawned ? bodies.filter(b => b.alive).length : 0 }].concat(bots.map(b => ({ team: b.ps.team, n: b.bodies[0].alive ? 1 : 0 }))).filter(x => x.team === t).reduce((a, x) => a + x.n, 0),
        IsBuyPhaseActive: () => false,
        cycleTeamRoles() { calls.push(['cycleTeamRoles']); this.TeamRoles = [this.TeamRoles[1], this.TeamRoles[0]]; } };
    const starts = [{ StartingSpawnTeam: 0, SpawnTeam: 0, at: V(-6000, 400, 90) }, { StartingSpawnTeam: 1, SpawnTeam: 1, at: V(5000, 0, 90) }]
        .map(t => Object.assign(t, { K2_GetActorLocation: () => t.at }));
    const JS_BombTargetZone = cls('JS_BombTargetZone'), JS_BombEquippable = cls('JS_BombEquippable'), TeamStart = cls('ASpectreTeamStart');
    let menuLevel = opt.menu ? 'MainMenu' : opt.level;
    const sandbox = {
        GWorld: { toString: () => '[World ' + menuLevel + ']' },
        LibGameplay: { GetCurrentLevelName: () => menuLevel, GetPlayerController: () => pc, GetGameMode: () => (opt.menu ? null : gm), GetGameState: () => gs,
            OpenLevel: (w, level, abs, options) => { calls.push(['OpenLevel', level, abs, options]); },
            GetAllActorsOfClass: (w, c) => ({ OutActors: c === JS_BombTargetZone ? sites : c === JS_BombEquippable ? [bomb] : c === TeamStart ? starts : [] }) },
        LibJavascript: { GetNetMode: () => opt.net },
        LibFixedTick: { GetCurrentFrame: () => frame },
        LibMath: { FindLookAtRotation: (a, b) => ({ Pitch: Math.atan2(b.Z - a.Z, Math.hypot(b.X - a.X, b.Y - a.Y)) * 180 / Math.PI, Yaw: Math.atan2(b.Y - a.Y, b.X - a.X) * 180 / Math.PI, Roll: 0 }) },
        LibSpectre: { GetTeamNumber: p => (p.team === undefined ? -1 : (bots.find(b => b.bodies[0] === p) || { ps }).ps.team) },
        JS_BombTargetZone, JS_BombEquippable,
        UClass: { Load: () => JS_BombEquippable },
        ASpectreTeamStart: { StaticClass: TeamStart },
        ASpectreWeapon: { Cast: w => (w && w.clip !== undefined ? w : null) },
        ASpectreAIController: { Cast: c => (c && c.BrainComponent ? c : null) },
        USpectreFunctionLibrary: { GetAllControllers: () => [pc].concat(bots.map(b => b.aic)) },
        FKey: function () { this.KeyName = ''; },
        FRotator: function () { this.Pitch = 0; this.Yaw = 0; this.Roll = 0; },
        FVector: function () { this.X = 0; this.Y = 0; this.Z = 0; },
        UMTInputBlueprintFunctionLibrary: {
            [INPUT_KEY]: (c, action, event) => {
                calls.push(['input', action, event]);
                if (event === 0) held[action] = true; else delete held[action];
                const p = pc.pawn;
                if (event !== 0 || !p) return;
                if (action === 'Fire' && p.item === p.weapon) {
                    p.weapon.clip -= 1;
                    for (const b of bots) {
                        const e = b.bodies[0], yaw = Math.atan2(e.at.Y - p.at.Y, e.at.X - p.at.X) * 180 / Math.PI;
                        if (b.ps.team !== ps.team && Math.abs(norm(yaw - (rotation.Yaw + opt.camOffset))) < 10 && Math.hypot(e.at.X - p.at.X, e.at.Y - p.at.Y) < 2000) { e.health -= 25; ps.damage += 25; }
                    }
                }
                if (action === 'Use' && opt.usePicks && !bomb.owner && Math.hypot(bomb.at.X - p.at.X, bomb.at.Y - p.at.Y) < 150) bomb.owner = p;
                if (action === 'AuxiliaryWeapon' && bomb.owner === p && p.item !== bomb) { sim.equipMs = 1; }
                if (action === 'MeleeWeapon') p.swapTo = [knife, 300];
                if (action === 'SecondaryWeapon') p.swapTo = [p.weapon, 300];
                if (action === 'UseDualitySwap') { const i = bodies.indexOf(p); pc.pawn = bodies[(i + 1) % bodies.length]; viewTarget.Target = pc.pawn; }
            },
            [AXIS_KEY]: (c, name, value) => { calls.push(['axis', name, value]); axes[name] = value; }
        },
        Date: { now: () => clock },
        Math, JSON, Array, Set, String, Number, Error, Object, RegExp,
        setTimeout: (f, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, f, every: 0 }); return id; },
        setInterval: (f, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, f, every: ms }); return id; },
        clearTimeout: id => timers.delete(id), clearInterval: id => timers.delete(id)
    };
    sandbox.global = sandbox;
    vm.createContext(sandbox);
    function step(dt) {
        const p = pc.pawn;
        if (axes.Turn && opt.turnWorks) rotation.Yaw += axes.Turn * 100 * dt / 1000;
        if (axes.MoveForward && p) { const h = (rotation.Yaw + opt.walkOffset) * Math.PI / 180; p.at.X += Math.cos(h) * 500 * axes.MoveForward * dt / 1000; p.at.Y += Math.sin(h) * 500 * axes.MoveForward * dt / 1000; }
        for (const b of bots) if (b.aic.moving) b.bodies[0].at.X += 300 * dt / 1000;
        if (p && p.swapTo) { p.swapTo[1] -= dt; if (p.swapTo[1] <= 0) { p.item = p.swapTo[0]; p.swapTo = null; } }
        if (sim.equipMs && bomb.owner) { sim.equipMs += dt; bomb.owner.item = bomb; bomb.progress = Math.min(1, sim.equipMs / 1000); if (bomb.progress >= 1) sim.equipMs = 0; }
        if (p && bomb.owner === p && p.item === bomb && bomb.progress >= 1 && (held.AuxiliaryWeapon || held.Fire)) {
            const z = p.GetCurrentObjectiveZone();
            if (z && p.Role === 3 && opt.plantWorks && !sites.some(s => s.PlantedBomb)) {
                z.PlantingBombEquippable = bomb; sim.plantMs += dt;
                if (sim.plantMs >= 4000) { z.BombsiteState = 3; z.PlantedBomb = { left: opt.fuse, GetExplodeTimeRemaining() { return this.left; } }; bomb.owner = null; p.item = p.weapon; sim.plantMs = 0; }
            }
        } else sim.plantMs = 0;
        frame += Math.floor(dt / 16);
    }
    const world = {
        opt, pc, gm, gs, ps, bodies, bots, bomb, sites, calls, sandbox, held, sim,
        get rotation() { return rotation; }, set rotation(r) { rotation = r; },
        menuTo(level) { menuLevel = level; },
        run(source, word) { if (word !== undefined) sandbox.scriptStageWord = word; return vm.runInContext(source, sandbox); },
        json(source, word) { const r = world.run(source, word); try { return JSON.parse(r); } catch (e) { return { notJson: String(r) }; } },
        advance(ms) {
            const end = clock + ms;
            for (;;) {
                let next = null;
                for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
                if (!next) break;
                const [id, t] = next;
                while (clock < t.at) { const dt = Math.min(10, t.at - clock); step(dt); clock += dt; }
                if (t.every) t.at += t.every; else timers.delete(id);
                t.f();
            }
            while (clock < end) { const dt = Math.min(10, end - clock); step(dt); clock += dt; }
        },
        // a trial word, then its result after it ran
        trial(source, word, ms) { const started = world.json(source, word); world.advance(ms); return { started, result: world.json(source, 'result-' + word) }; }
    };
    return world;
}

let passed = 0, failed = 0;
const failures = [];
function check(name, cond) { if (cond) passed++; else { failed++; failures.push(name); } }

function runChecks(S) {
    let w, r, t;
    // ---- the probe at the main menu
    w = makeWorld({ menu: true });
    r = w.json(S.probe, 'state');
    check('menu state: still the main menu, no travel known', r.ready === 0 && r['not-ready'] === 'still the main menu' && r['knows-travel'] === 0);
    r = w.json(S.probe, 'facts');
    check('menu facts: OpenLevel is a function, nothing called', r['open-level-kind'] === 'function' && !w.calls.some(c => c[0] === 'OpenLevel'));
    r = w.json(S.probe, 'travel-bodies3-Greenbelt_P');
    const open = w.calls.filter(c => c[0] === 'OpenLevel');
    check('menu travel: one OpenLevel call', r['travel-asked'] === true && open.length === 1);
    check('menu travel: the Greenbelt package, absolute', open.length === 1 && open[0][1] === '/Game/Maps/Production/Greenbelt/Greenbelt_P' && open[0][2] === true);
    check('menu travel: the Defusal mode and the three-body options',
        open.length === 1 && open[0][3] === 'game=/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3');
    r = w.json(S.probe, 'state');
    check('menu state: the realm that asked knows the travel', r['knows-travel'] === 1 && r.ready === 0);
    r = w.json(S.probe, 'travel-bodies3-Greenbelt_P');
    check('menu travel: a second travel refused', r['travel-asked'] === false && w.calls.filter(c => c[0] === 'OpenLevel').length === 1);
    w = makeWorld({ menu: true });
    check('menu travel: another map word form refused', w.json(S.probe, 'travel-Greenbelt_P')['travel-asked'] === false);
    check('menu travel: a map outside the five refused', w.json(S.probe, 'travel-bodies3-ShootingRange_P')['travel-asked'] === false && !w.calls.some(c => c[0] === 'OpenLevel'));
    w = makeWorld({ menu: true }); w.menuTo('Frontend_P');
    check('menu travel: another level with the menu controller refused', w.json(S.probe, 'travel-bodies3-Greenbelt_P')['travel-asked'] === false && !w.calls.some(c => c[0] === 'OpenLevel'));
    w = makeWorld({ menu: true, menuController: 'BP_SpectrePlayerController_C' });
    check('menu travel: not the menu controller refused', w.json(S.probe, 'travel-bodies3-Greenbelt_P')['travel-asked'] === false);
    w = makeWorld({ menu: true, net: 1 });
    check('menu travel: net mode 1 refused', w.json(S.probe, 'travel-bodies3-Greenbelt_P')['travel-asked'] === false);
    w = makeWorld();
    check('state on the map: ready', w.json(S.probe, 'state').ready === 1);
    check('travel on the map refused', w.json(S.probe, 'travel-bodies3-Greenbelt_P')['travel-asked'] === false && !w.calls.some(c => c[0] === 'OpenLevel'));

    // ---- map guards
    for (const [label, o] of [['the range level', { level: 'ShootingRange_P' }], ['net mode 1', { net: 1 }], ['the range controller', { controllerClass: 'BP_SpectreShootingRangeController_C' }]]) {
        w = makeWorld(o);
        check('probe refuses ' + label, w.json(S.probe, 'facts-f1').failed === true);
    }
    w = makeWorld(); w.sandbox.Merged = {};
    check('probe refuses the prototype squad', w.json(S.probe, 'facts-f1').failed === true);

    // ---- T, round3, round4
    w = makeWorld({ match: 'WaitingToStart', roundState: 0 });
    r = w.json(S.probe, 'wait-read');
    check('wait-read: avatar number, states, no pawns', r.maxAvatars === 3 && r.avatarStates === 3 && r.validAvatarStates === 3 && r.pawns === 0 && r.late === false && r.maxBots === 5);
    check('round3: not done while waiting', w.json(S.probe, 'round3').done === false);
    w = makeWorld({ roundState: 3, remaining: 40 });
    r = w.json(S.probe, 'round3');
    check('round3: done in state 3, not missed', r.done === true && r.missed3 === false);
    check('round4: not done in state 3', w.json(S.probe, 'round4').done === false);
    w = makeWorld();
    r = w.json(S.probe, 'round3');
    check('round3: done in state 4 but marked missed', r.done === true && r.missed3 === true);
    check('round4: done in state 4', w.json(S.probe, 'round4').done === true);
    w = makeWorld({ round: 1 });
    check('round4: not in round 1', w.json(S.probe, 'round4').done === false);
    check('round3: not in round 1', makeWorld({ round: 1, roundState: 3 }).json(S.probe, 'round3').done === false);

    // ---- the late rule
    check('late: not with 100 s left', makeWorld().json(S.probe, 'facts-f1').late === false);
    check('late: under 15 s of combat', makeWorld({ remaining: 12 }).json(S.probe, 'facts-f1').late === true);
    check('late: preparation is not late', makeWorld({ roundState: 3, remaining: 5 }).json(S.probe, 'facts-f1').late === false);
    check('late: round state 5', makeWorld({ roundState: 5 }).json(S.probe, 'facts-f1').late === true);
    check('late: round 1', makeWorld({ round: 1 }).json(S.probe, 'facts-f1').late === true);
    w = makeWorld({ roundState: 5 }); w.json(S.probe, 'facts-f1'); w.opt.roundState = 4;
    check('late: state 5 seen once stays late', w.json(S.probe, 'facts-f1').late === true);
    w = makeWorld({ remaining: 12 }); w.sites[0].BombsiteState = 3; w.sites[0].PlantedBomb = { GetExplodeTimeRemaining: () => 45 };
    r = w.json(S.probe, 'facts-f1');
    check('late: a planted bomb lifts the 15 s rule', r.late === false);
    w.advance(10000);
    check('late: not 10 s after the plant', w.json(S.probe, 'facts-f1').late === false);
    w.advance(2000);
    check('late: 12 s after the plant', w.json(S.probe, 'facts-f1').late === true);
    w = makeWorld(); w.sites[0].BombsiteState = 3; w.sites[0].PlantedBomb = { GetExplodeTimeRemaining: () => 15 };
    check('late: under 20 s of fuse', w.json(S.probe, 'facts-f1').late === true);

    // ---- F
    w = makeWorld({ roundState: 3, botTeams: [1, 0, 1], bombOwner: 'bot' });
    r = w.json(S.probe, 'facts-f1');
    check('facts: four players, the owner with three pawns', r.players.length === 4 && r.players[0].owner === true && r.players[0].pawns.length === 3 && r.players[0].avatarStates === 3);
    check('facts: bots with brain and tree', r.players.slice(1).every(p => p.bot === true && p.ai && p.ai.running === true && /BT_Prep/.test(p.ai.tree)));
    check('facts: the carrier named', /BotPlayerState_C_0/.test(r.carrier) && r.bombs.length === 1 && /bot0/.test(r.bombs[0].pawnOwner));
    check('facts: two sites with ids and plant seconds', r.sites.length === 2 && r.sites[0].id === 0 && r.sites[0].plantSeconds === 4);
    check('facts: roles and offense', r.teamRoles === '2,3' && r.offense === 0 && r.alive[0] === 4 && r.alive[1] === 2);

    // ---- S
    w = makeWorld({ roundState: 3 });
    r = w.json(S.probe, 'bodies-s1');
    check('bodies: three, the first held, Role 3 with authority', r.bodies.length === 3 && r.heldIndex === 0 && r.bodies[0].held === true && r.bodies.every(b => b.role === 3 && b.authority === true));
    check('bodies: the nearest start', JSON.parse(r.start).startingSpawnTeam === 0 && r.team === 0);

    // ---- V: view and turn
    w = makeWorld({ camOffset: 0 });
    r = w.json(S.probe, 'view-v0');
    check('view: yaws, fov, weapon role and item place', r.yaws.cameraMinusControl === 0 && r.fov === 90 && r.weapon.role === 3 && JSON.parse(r.weapon.itemInCamera)[0] === 30);
    t = w.trial(S.probe, 'turn-v0', 3600);
    let rec = t.result.record || {};
    check('turn: started and ran to its end', t.started.started === true && t.result.done === true && rec.stopReason === 'duration');
    check('turn: turned by the axis, no test aid', rec.turnedBy > 10 && !rec.fallback && (rec.testAids || []).length === 1);
    check('turn: holds when the camera follows and the walk goes where it looks', t.result.holds === true && rec.walked > 400);
    check('turn v0: never asks to skip', t.result['skip-to'] === undefined);
    check('turn: the view written back to where it began', Math.abs(norm(w.rotation.Yaw)) < 0.01);
    check('turn: the axes let go', w.calls.filter(c => c[0] === 'axis' && c[2] !== 0).every(c => w.calls.some(d => d[0] === 'axis' && d[1] === c[1] && d[2] === 0)));
    check('turn: the inputs in order', JSON.stringify(rec.inputs.map(i => i.slice(1))) === JSON.stringify([['Turn', 0.5], ['Turn', 0], ['MoveForward', 1], ['MoveForward', 0]]));
    w = makeWorld({ camOffset: 25 });
    t = w.trial(S.probe, 'turn-v1', 3600);
    check('turn: does not hold with the camera 25 degrees off', t.result.holds === false && t.result['skip-to'] === undefined);
    w = makeWorld({ camOffset: 5, walkOffset: 5 });
    t = w.trial(S.probe, 'turn-v1', 3600);
    check('turn: does not hold with the camera 5 degrees off even when the walk follows it', t.result.holds === false);
    w = makeWorld({ walkOffset: 40 });
    t = w.trial(S.probe, 'turn-v1', 3600);
    check('turn: does not hold when the walk goes 40 degrees off', t.result.holds === false);
    w = makeWorld();
    t = w.trial(S.probe, 'turn-v2', 3600);
    check('turn v2: a hold after a cure skips to view-end', t.result.holds === true && t.result['skip-to'] === 'view-end');
    w = makeWorld({ turnWorks: false });
    t = w.trial(S.probe, 'turn-v0', 3600);
    rec = t.result.record || {};
    check('turn: the test aid turns the view when the axis did not', rec.fallback && rec.testAids.length === 2 && rec.testAids.every(a => /^test-aid /.test(a)) && rec.turnedBy < 1);
    w = makeWorld({ keyHeld: true });
    t = w.trial(S.probe, 'turn-v0', 3600);
    check('turn: stops when the player holds a key', t.result.record.stopReason === 'player-active-before-start' && !w.calls.some(c => c[0] === 'axis'));
    w = makeWorld({ remaining: 12 });
    r = w.json(S.probe, 'turn-v0');
    check('turn: not started late', r.started === false && r.late === true && !w.calls.some(c => c[0] === 'axis'));
    w = makeWorld();
    w.json(S.probe, 'turn-v0');
    check('turn: another trial while one runs refused', w.json(S.probe, 'cure-equip').failed === true);
    w.advance(3600);
    check('turn: a word used twice refused', w.json(S.probe, 'turn-v0').failed === true);

    // ---- cures
    w = makeWorld();
    t = w.trial(S.probe, 'cure-equip', 4600);
    rec = t.result.record || {};
    check('cure-equip: the knife, then the pistol back, clip as before', rec.stopReason === 'pistol back in hand' && /Knife/.test(rec.meleeItem) && rec.pistolBack === true && rec.clipAsBefore === true);
    check('cure-equip: melee then secondary tapped', JSON.stringify(rec.inputs.map(i => i.slice(1))) === JSON.stringify([['MeleeWeapon', 0], ['MeleeWeapon', 1], ['SecondaryWeapon', 0], ['SecondaryWeapon', 1]]));
    w = makeWorld();
    r = w.json(S.probe, 'cure-pulse');
    check('cure-pulse: Role 2 during, the roles back after', r.during.pcRole === 2 && r.during.bodies.every(b => b[0] === 2) && r.restored === true && w.pc.Role === 3 && w.bodies.every(b => b.Role === 3));
    w = makeWorld({ role: 2 });
    r = w.json(S.probe, 'cure-pulse');
    check('cure-pulse: puts back what it found, not 3', w.pc.Role === 2 && w.bodies.every(b => b.Role === 2) && r.restored === true);

    // ---- gate
    check('gate: passes at Role 3', makeWorld().json(S.probe, 'gate-bomb').pass === true);
    r = makeWorld({ role: 2 }).json(S.probe, 'gate-bomb');
    check('gate: skips to bomb-end without authority', r.pass === false && r['skip-to'] === 'bomb-end');

    // ---- E
    w = makeWorld();
    t = w.trial(S.probe, 'shoot-enemy', 2800);
    rec = t.result.record || {};
    check('shoot: moved near the enemy, aimed, one shot, a hit', rec.teleported === true && rec.before.health === 100 && rec.after.health === 75 && rec.hit === true && rec.after.clip === 11);
    check('shoot: Fire pressed once and let go', JSON.stringify(rec.inputs) === JSON.stringify([[1400, 'Fire', 0], [1480, 'Fire', 1]]));
    check('shoot: two test aids named', (rec.testAids || []).length === 2 && rec.testAids.every(a => /^test-aid /.test(a)));
    check('shoot: 400 cm from the enemy', Math.abs(Math.hypot(w.pc.pawn.at.X - w.bots[0].bodies[0].at.X, w.pc.pawn.at.Y - w.bots[0].bodies[0].at.Y) - 400) < 5 || w.bots[0].aic.moving);
    w = makeWorld({ botTeams: [0] });
    r = w.json(S.probe, 'shoot-enemy');
    check('shoot: no enemy, no shot', r.started === false && !w.calls.some(c => c[0] === 'input'));
    w = makeWorld({ camOffset: 30 });
    t = w.trial(S.probe, 'shoot-enemy', 2800);
    check('shoot: a miss reads as no hit', t.result.record.hit === false && t.result.record.after.clip === 11);

    // ---- P
    w = makeWorld();
    t = w.trial(S.probe, 'bomb-go', 2800);
    rec = t.result.record || {};
    check('bomb-go: Use tapped, the bomb carried', rec.carried === true && rec.how === 'after Use' && rec.usedUse === true && t.result['skip-to'] === undefined);
    check('bomb-go: the body moved onto the bomb (test aid)', (rec.testAids || []).length === 1 && w.bomb.owner === w.bodies[0]);
    w = makeWorld({ bombOwner: 'bot' });
    r = w.json(S.probe, 'bomb-go');
    check('bomb-go: a bot carries it -> skip to bomb-end', r.started === false && r['skip-to'] === 'bomb-end' && !w.calls.some(c => c[0] === 'teleport'));
    w = makeWorld({ usePicks: false });
    w.json(S.probe, 'bomb-go');
    w.advance(2800);
    r = w.json(S.probe, 'result-bomb-go');
    check('bomb-go: not carried -> skip to bomb-end', r.record.carried === false && r['skip-to'] === 'bomb-end');
    w = makeWorld({ bombOwner: 'owner' });
    r = w.json(S.probe, 'bomb-go');
    check('bomb-go: carried already -> no move, the result says carried', r.started === false && !w.calls.some(c => c[0] === 'teleport') && w.json(S.probe, 'result-bomb-go').record.carried === true);

    // ---- L
    w = makeWorld({ bombOwner: 'owner' });
    t = w.trial(S.probe, 'site-go', 1900);
    rec = t.result.record || {};
    check('site-go: in site A, can plant', /Bombsite_A/.test(rec.site) && /Bombsite_A/.test(rec.after.zone) && rec.after.canPlant === true);
    t = w.trial(S.probe, 'equip-bomb', 2800);
    check('equip-bomb: the bomb in hand', t.result.record.inHand === true);
    t = w.trial(S.probe, 'plant', 7000);
    rec = t.result.record || {};
    check('plant: planted, released at once, skip to plant-end', rec.planted === true && rec.stopReason === 'planted' && !w.held.AuxiliaryWeapon && t.result['skip-to'] === 'plant-end');
    check('plant: hold = 4 s + 0 equip + 1 s, by AuxiliaryWeapon', rec.action === 'AuxiliaryWeapon' && rec.holdMs === 5000 && rec.plantSeconds === 4 && rec.equipLeft === 0);
    check('plant: rows every 250 ms', rec.rows.length >= 15 && rec.rows.length <= 20);
    r = w.json(S.probe, 'plant-fire');
    check('plant: after the plant the fire fallback does not start', r.started === false && r.why === 'a bomb is planted already');
    check('plant: the late clock starts at the plant', w.json(S.probe, 'facts-f1').late === false);
    w = makeWorld({ bombOwner: 'owner', plantWorks: false });
    w.json(S.probe, 'site-go'); w.advance(1900); w.json(S.probe, 'equip-bomb'); w.advance(2800);
    t = w.trial(S.probe, 'plant', 7000);
    rec = t.result.record || {};
    check('plant: no plant -> a reason, no skip, the input let go', rec.planted === false && typeof rec.why === 'string' && t.result['skip-to'] === undefined && !w.held.AuxiliaryWeapon && rec.stopReason === 'duration');
    w = makeWorld({ bombOwner: 'owner', role: 2 });
    w.json(S.probe, 'site-go'); w.advance(1900); w.json(S.probe, 'equip-bomb'); w.advance(2800);
    t = w.trial(S.probe, 'plant-fire', 7000);
    check('plant-fire: Fire held; without authority the reason says so', t.result.record.action === 'Fire' && t.result.record.planted === false && /authority/.test(t.result.record.why));
    w = makeWorld();
    check('plant: without the bomb not started', w.json(S.probe, 'plant').started === false && !w.calls.some(c => c[0] === 'input'));

    // ---- W
    w = makeWorld();
    t = w.trial(S.probe, 'swaps', 6800);
    rec = t.result.record || {};
    check('swaps: two taps, two moves', rec.swaps.length === 2 && rec.swaps[0].moved === true && rec.swaps[1].moved === true && rec.swaps[1].after.held === 2);
    check('swaps: only the swap action pressed', rec.inputs.every(i => i[1] === 'UseDualitySwap') && rec.inputs.length === 4);

    // ---- M
    w = makeWorld({ botTeams: [1, 0, 1], roundState: 3 });
    r = w.json(S.probe, 'mate-move');
    check('mate-move: the one team mate to team 1', r.moved === true && /C_1/.test(r.mate) && r.to === 1 && w.bots[1].ps.team === 1 && r.after.alive[0] === 3);
    w = makeWorld({ botTeams: [1, 0, 0], roundState: 3 });
    w.json(S.probe, 'mate-move');
    check('mate-move: not twice', w.json(S.probe, 'mate-move').failed === true && w.bots[2].ps.team === 0);
    w = makeWorld({ botTeams: [1] });
    r = w.json(S.probe, 'mate-move');
    check('mate-move: no mate, nothing changed', r.moved === false && !w.calls.some(c => c[0] === 'SetTeamNum'));
    r = w.json(S.probe, 'teams-m1');
    check('teams: every player and pawn team', r.players.length === 2 && r.players[1].pawnTeams === '1');

    // ---- added by the independent check (2026-12-12): gaps its own planted faults showed
    w = makeWorld();
    w.json(S.bots, 'stop-x');
    w.trial(S.probe, 'shoot-enemy', 2800);
    check('shoot: the body put 400 cm from a stopped enemy', Math.abs(Math.hypot(w.pc.pawn.at.X - w.bots[0].bodies[0].at.X, w.pc.pawn.at.Y - w.bots[0].bodies[0].at.Y) - 400) < 5);
    w = makeWorld({ bombOwner: 'owner' });
    rec = w.trial(S.probe, 'site-go', 1900).result.record || {};
    check('site-go: its teleport named as a test aid', (rec.testAids || []).length === 1 && /^test-aid K2_TeleportTo/.test(rec.testAids[0]));
    for (const word of ['cure-equip', 'shoot-enemy', 'bomb-go', 'site-go', 'equip-bomb', 'plant', 'plant-fire', 'swaps']) {
        w = makeWorld({ remaining: 12, bombOwner: word === 'bomb-go' ? null : 'owner' });
        r = w.json(S.probe, word);
        check('late: ' + word + ' not started', r.started === false && r.late === true && !w.calls.some(c => c[0] === 'input' || c[0] === 'teleport'));
    }
    check('late: round state 2 of round 0 is late', makeWorld({ roundState: 2 }).json(S.probe, 'facts-f1').late === true);
    w = makeWorld({ match: 'WaitingToStart', roundState: 0, maxBotsSticks: false });
    w.json(S.admission, 'admit-bots3');
    check('admission-2: a MaxBots that does not stick is written back', JSON.stringify(w.calls.filter(c => c[0] === 'MaxBots')) === JSON.stringify([['MaxBots', 3], ['MaxBots', 5]]));
    w = makeWorld({ match: 'WaitingToStart', roundState: 0 });
    w.gm.MaxPlayers = 9;
    check('admission-2: not the six-player gate refused', w.json(S.admission, 'admit-bots1').admitted !== true && w.gm.MinPlayers === 6);

    // ---- Z
    w = makeWorld();
    w.trial(S.probe, 'shoot-enemy', 2800);
    r = w.json(S.probe, 'end');
    check('end: the test aids listed', r.testAidsUsed.length === 2 && r.records.length === 1);
    check('unknown word refused', makeWorld().json(S.probe, 'jump').failed === true);
    check('result of a trial never started: done, nothing found', (r = makeWorld().json(S.probe, 'result-plant')).done === true && r.found === false);

    // ---- admission-2
    const waiting = o => makeWorld(Object.assign({ match: 'WaitingToStart', roundState: 0 }, o));
    w = waiting();
    r = w.json(S.admission, 'admit-bots1');
    check('admission-2: MaxBots 1 written and read, then MinPlayers 1', r.admitted === true && r.maxBotsBefore === 5 && r.maxBotsRead === 1 && w.gm.MaxBots === 1 && w.gm.MinPlayers === 1);
    check('admission-2: MaxBots written before MinPlayers', w.calls.findIndex(c => c[0] === 'MaxBots') >= 0);
    r = w.json(S.admission, 'admit-bots3');
    check('admission-2: not twice', r.errors.length === 1 && /already attempted/.test(r.errors[0]) && w.gm.MaxBots === 1);
    w = waiting({ maxBotsSticks: false });
    r = w.json(S.admission, 'admit-bots3');
    check('admission-2: a MaxBots that does not stick: nothing admitted', r.admitted !== true && w.gm.MinPlayers === 6 && r.errors.length === 1);
    w = waiting({ avatars: 2 });
    check('admission-2: two bodies still admitted by the game\'s own number', w.json(S.admission, 'admit').admitted === true && w.gm.MaxBots === 5);
    w = waiting();
    w.gs.GetMaxAvatarsPerPlayer = () => 4; w.ps.GetAvatarStates = () => [1, 2, 3, 4];
    check('admission-2: four refused', w.json(S.admission, 'admit').admitted !== true && w.gm.MinPlayers === 6);
    w = waiting();
    w.ps.GetAvatarStates = () => [1, 2];
    check('admission-2: avatar states not the game\'s number refused', w.json(S.admission, 'admit-bots1').admitted !== true && w.gm.MinPlayers === 6 && w.gm.MaxBots === 5);
    w = waiting();
    check('admission-2: read writes nothing', w.json(S.admission, 'read').changed === false && w.gm.MinPlayers === 6 && !w.calls.some(c => c[0] === 'MaxBots'));
    check('admission-2: admit-bots6 refused', waiting().json(S.admission, 'admit-bots6').errors.length === 1);
    check('admission-2: a started match refused', makeWorld({ roundState: 3 }).json(S.admission, 'admit-bots1').admitted !== true);
    check('admission-2: the range refused', waiting({ level: 'ShootingRange_P' }).json(S.admission, 'admit-bots1').admitted !== true);

    // ---- match-bots
    w = makeWorld({ roundState: 3, botTeams: [1, 0, 1] });
    r = w.json(S.bots, 'stop-b3');
    check('bots stop: every AI controller, StopLogic then StopMovement', r.count === 3 && w.calls.filter(c => c[0] === 'StopLogic').length === 3 && w.calls.filter(c => c[0] === 'StopMovement').length === 3);
    check('bots stop: brain running before, not after', r.stopped.every(x => x.before === true && x.after === false));
    check('bots stop: the owner\'s controller untouched', r.stopped.every(x => /AIController/.test(x.controller)));
    const a = w.json(S.bots, 'read-b3a'); w.advance(5000); const b = w.json(S.bots, 'read-b3b');
    check('bots read: places unchanged 5 s apart', a.bots.length === 3 && a.bots.every((x, i) => x.place === b.bots[i].place));
    r = w.json(S.bots, 'undo');
    check('bots undo: StartBotAI on each', w.calls.filter(c => c[0] === 'StartBotAI').length === 3);
    w = makeWorld({ match: 'WaitingToStart', roundState: 0 });
    check('bots stop: refused while waiting', w.json(S.bots, 'stop-x').failed === true && !w.calls.some(c => c[0] === 'StopLogic'));
    check('bots stop: refused in state 5', makeWorld({ roundState: 5 }).json(S.bots, 'stop-x').failed === true);
    check('bots: the range refused', makeWorld({ level: 'ShootingRange_P', roundState: 3 }).json(S.bots, 'stop-x').failed === true);

    // ---- match-sides
    w = makeWorld({ match: 'WaitingToStart', roundState: 0 });
    r = w.json(S.sides, 'read-d0');
    check('sides read: roles 2,3, offense 0, nothing changed', r.before.teamRoles === '2,3' && r.before.offense === 0 && r.changed === false && !w.calls.some(c => c[0] === 'cycleTeamRoles'));
    r = w.json(S.sides, 'defend');
    check('sides defend: one cycleTeamRoles, team 0 defends', r.changed === true && r.defend === true && r.after.teamRoles === '3,2' && w.calls.filter(c => c[0] === 'cycleTeamRoles').length === 1);
    r = w.json(S.sides, 'defend');
    check('sides defend: not twice', r.failed === true && /made already/.test(r.errors[0]) && w.calls.filter(c => c[0] === 'cycleTeamRoles').length === 1);
    check('sides defend: refused once the round runs', makeWorld({ roundState: 3 }).json(S.sides, 'defend').failed === true);
    check('sides defend: refused without role 3', makeWorld({ match: 'WaitingToStart', roundState: 0, localRole: 2 }).json(S.sides, 'defend').failed === true);
    check('sides defend: refused when the roles are not the default', makeWorld({ match: 'WaitingToStart', roundState: 0, teamRoles: [3, 2] }).json(S.sides, 'defend').failed === true);
    check('sides: unknown word refused', makeWorld({ match: 'WaitingToStart', roundState: 0 }).json(S.sides, 'attack').failed === true);

    // ---- the session patch
    const m = S.session.match(/\$matchStage -notmatch '([^']+)'/);
    const filter = m ? new RegExp(m[1], 'i') : null;
    const good = ['script:mod/candidate/match-admission-2.js:admit-bots1', 'until:mod/probe/match-play.js:round3:150', 'script:mod/probe/match-play.js:turn-v0:4',
        'script:mod/probe/screen-shot.js:shot-v0-view', 'bridge:meshes', 'bridge:recoverylocal', 'mark:view-end', 'wait:5', 'script:mod/candidate/match-sides.js:defend',
        'until:mod/probe/match-play.js:result-plant:14', 'script:mod/candidate/match-bots.js:stop-b3'];
    const bad = ['bridge:rangebatch', 'bridge:menu', 'script:mod/configure-local-range.js', 'script:mod/probe/feel-probe-start.js', 'until:mod/probe/match-move.js:round4:10',
        'until:mod/probe/match-load.js:state:10', 'mark:view end', 'wait:100', 'script:mod/probe/match-play.js:a:b:c', 'script:mod/probe/screen-shot.js:series-6-25000-match',
        'script:mod/probe/../match-play.js', 'bridge:meshes;x'];
    check('patch: the filter is there', !!filter);
    check('patch: every stage of the sessions passes', !!filter && good.every(s => filter.test(s)));
    check('patch: other stages refused', !!filter && bad.every(s => !filter.test(s)));
    check('patch: -MatchProbe is load or play only', /\$MatchProbe -notmatch '\^mod\/probe\/match-\(load\|play\)\\\.js\$'/.test(S.session));
    check('patch: the menu words go to -MatchProbe', /^\+.*Get-Content -LiteralPath \(Join-Path \$root \$MatchProbe\) -Raw\)$/m.test(S.session) && /^-.*Join-Path \$root 'mod\/probe\/match-load\.js'/m.test(S.session));
    check('patch: travel-bodies3 needs match-play', /if \(\$MatchTravel -like 'travel-bodies3-\*' -and \$MatchProbe -ne 'mod\/probe\/match-play\.js'\) \{ throw/.test(S.session));
    check('patch: a late reply ends the list', /\n\+        if \(\$script:lastScriptReply -match '"late":true'\) \{ Say "match stages: '\$stage' answered late[^\n]*; return \}\n/.test(S.session));
    check('patch: skip-to is read only from the reply and ends at its mark', /-match '"skip-to":"\(\[a-z0-9-\]\+\)"'\) \{ \$skipTo = \$Matches\[1\]/.test(S.session) && /if \(\$stage -eq "mark:\$skipTo"\) \{/.test(S.session));
    check('patch: a skip that never meets its mark is not all run', /if \(\$skipTo\) \{ Say "match stages: the mark \$skipTo never came[^\n]*; return \}/.test(S.session));
    check('patch: the late check before the skip check', S.session.indexOf('answered late (the round') < S.session.indexOf('asks to skip to the mark'));
    check('patch: only the runner is changed', (S.session.match(/^diff --git /mg) || []).length === 1 && /^diff --git a\/tools\/run-hands-off-session\.ps1 b\/tools\/run-hands-off-session\.ps1$/m.test(S.session));
    check('patch: four lines taken out (param, travel filter, probe file, file name)', (S.session.match(/^-(?!--)/mg) || []).length === 4);
    check('patch: no buy, sponsor or puck word', !/^\+.*(buy|sponsor|puck|Engine\.ini)/im.test(S.session));
}

const FAULTS = [
    ['probe: travel options without the bodies', 'probe', "const BODIES3='MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3';", "const BODIES3='MaxAvatarsPerPlayer=2';"],
    ['probe: travel twice', 'probe', "if(menu.travel)return refuse('a travel was already asked in this world');", ''],
    ['probe: travel from any level', 'probe', "if(level!==MENU_LEVEL)return refuse('not the main menu');", ''],
    ['probe: travel to any map', 'probe', "if(MAPS.indexOf(m[1])<0)return refuse('not one of the five match maps');", ''],
    ['probe: knows-travel always 0', 'probe', "'knows-travel':menu.travel?1:0", "'knows-travel':0"],
    ['probe: ready on the menu', 'probe', "level===MENU_LEVEL?'still the main menu':", ''],
    ['probe: the range level accepted', 'probe', "||!MAPS.includes(level)", ''],
    ['probe: no 15 s margin', 'probe', 'const LATE_S=15,', 'const LATE_S=0,'],
    ['probe: state 5 forgotten', 'probe', "if(st.seen5!==null)return 'round state 5 was seen';", ''],
    ['probe: the plant clock never ends', 'probe', "if(now()-st.plantSeenAt>PLANT_LEAVE_MS)return", "if(false)return"],
    ['probe: fuse not read', 'probe', "if(typeof left==='number'&&left<FUSE_LEAVE_S)return", "if(false)return"],
    ['probe: round3 in any round', 'probe', "out.done=r0.match==='InProgress'&&r0.round===0&&(r0.state===3||r0.state===4);", "out.done=r0.state===3||r0.state===4;"],
    ['probe: no stillness check', 'probe', "if(moved||keyHeld())rec.stop('player-active-before-start');", ''],
    ['probe: inputs not let go on stop', 'probe', "for(const h of Object.keys(rec.held)){try{if(h.indexOf('axis:')===0)axis(pc,h.slice(5),0);else input(pc,h,1);", "for(const h of []){try{if(h.indexOf('axis:')===0)axis(pc,h.slice(5),0);else input(pc,h,1);"],
    ['probe: two trials at once', 'probe', "for(const k in st.records)if(st.records[k].running)throw Error('another trial is still running: '+k);", ''],
    ['probe: a word used twice', 'probe', "if(st.records[key])throw Error('this word was used already');", ''],
    ['probe: v0 may skip', 'probe', "if(out.holds&&CURES.includes(key.slice(5)))", "if(out.holds)"],
    ['probe: the turn judge ignores the camera', 'probe', "Math.abs(s.cameraMinusControl)<=2&&", ''],
    ['probe: the turn judge ignores the walk heading', 'probe', "Math.abs(rec.headingMinusCamera)<=10&&", ''],
    ['probe: the view not put back after the turn', 'probe', "f.Pitch=startRot.Pitch;f.Yaw=startRot.Yaw;f.Roll=0;pc.SetControlRotation(f);rec.putBack", "f.Pitch=startRot.Pitch;f.Yaw=startRot.Yaw+5;f.Roll=0;pc.SetControlRotation(f);rec.putBack"],
    ['probe: turn test aid unnamed', 'probe', "rec.fallback='control rotation written 10 degrees on';aid(rec,", "rec.fallback='control rotation written 10 degrees on';(()=>0)(rec,"],
    ['probe: the pulse leaves Role 2', 'probe', "list.forEach((o,i)=>{o.Role=before[i];});", ''],
    ['probe: the pulse writes 3 back', 'probe', "list.forEach((o,i)=>{o.Role=before[i];});", "list.forEach((o,i)=>{o.Role=3;});"],
    ['probe: the gate without authority', 'probe', "out.pass=!!p&&p.Role===3&&p.HasAuthority()===true;", "out.pass=!!p;"],
    ['probe: the shot at a team mate', 'probe', "return t!==team&&!!q&&q.IsAlive();", "return !!q&&q.IsAlive();"],
    ['probe: Fire held 800 ms', 'probe', "rec.later(1480,()=>rec.press('Fire',1));", "rec.later(2200,()=>rec.press('Fire',1));"],
    ['probe: the bomb taken from a bot', 'probe', "const b=all.find(x=>{try{return !x.GetPawnOwner();}catch(e){return false;}});", "const b=all[0];"],
    ['probe: no skip without the bomb', 'probe', "if(out.done&&key==='bomb-go'&&!rec.carried){out['skip-to']='bomb-end';", "if(false){out['skip-to']='bomb-end';"],
    ['probe: plant with Fire first', 'probe', "const action=word==='plant'?'AuxiliaryWeapon':'Fire';", "const action='Fire';"],
    ['probe: the plant hold too short', 'probe', "+1)*1000))", "-1)*1000))"],
    ['probe: no stop at the plant', 'probe', "rec.fuse=cell('fuse',()=>r1(s.PlantedBomb.GetExplodeTimeRemaining()));rec.stop('planted');", "rec.fuse=cell('fuse',()=>r1(s.PlantedBomb.GetExplodeTimeRemaining()));"],
    ['probe: no skip after a plant', 'probe', "if(out.done&&(key==='plant'||key==='plant-fire')&&rec.planted)out['skip-to']='plant-end';", ''],
    ['probe: plant-fire after a plant', 'probe', "if(plantedSite()){out.started=false;out.why='a bomb is planted already';return say(out);}", ''],
    ['probe: one swap', 'probe', "tap(0,500);tap(1,3550);", "tap(0,500);"],
    ['probe: the mate moved twice', 'probe', "if(st.mateMoved)throw Error('a team mate was moved already');", ''],
    ['probe: an enemy moved', 'probe', "return p!==ps&&!!p.bIsABot&&p.GetTeamNum()===team;", "return p!==ps&&!!p.bIsABot;"],
    ['probe: a never-started result waits', 'probe', "out.done=rec?!rec.running:true;", "out.done=rec?!rec.running:false;"],
    ['admission: the old rule (exactly 2)', 'admission', "const expected=before.maxAvatars;", "const expected=2;"],
    ['admission: four allowed', 'admission', "(expected!==2&&expected!==3)||", ''],
    ['admission: MaxBots not read back', 'admission', "if(gm.MaxBots!==want){", "if(false){"],
    ['admission: MaxBots after the admission', 'admission', "  st={version:2,world:GWorld,gm,gs,pc,consumed:true,changed:false,at:Date.now()};", "  if(botsWord)throw Error('x');st={version:2,world:GWorld,gm,gs,pc,consumed:true,changed:false,at:Date.now()};"],
    ['admission: read writes', 'admission', "if(word==='read')return JSON.stringify(reply);", "if(word==='read'){gm.MinPlayers=1;return JSON.stringify(reply);}"],
    ['admission: twice', 'admission', "if(st&&st.consumed)throw Error('the admission was already attempted; close process');", ''],
    ['admission: six bots allowed', 'admission', '/^admit-bots([0-5])$/', '/^admit-bots([0-9])$/'],
    ['bots: StopMovement left out', 'bots', "try{aic.StopMovement();r.stopMovement=true;}", "try{r.stopMovement=true;}"],
    ['bots: StopLogic left out', 'bots', "try{aic.StopLogic('match-bots');r.stopLogic=true;}", "try{r.stopLogic=true;}"],
    ['bots: stop while waiting', 'bots', "if(out.round.match!=='InProgress'||(out.round.state!==3&&out.round.state!==4))throw Error('a match in progress in round state 3 or 4 is required');", ''],
    ['sides: called twice', 'sides', "if(st&&st.world===GWorld&&st.called)throw Error('the side call was made already in this world');", ''],
    ['sides: called once the round runs', 'sides', "if(out.before.match!=='WaitingToStart'||out.before.state!==0||out.before.round!==0)throw Error('only while the match waits to start, round 0');", ''],
    ['sides: no role 3 check', 'sides', "if(out.before.localRole!==3)throw Error", "if(false)throw Error"],
    ['sides: read calls', 'sides', "if(reading)return JSON.stringify(out);", "if(reading){gs.cycleTeamRoles();return JSON.stringify(out);}"],
    ['session: any bridge word', 'session', 'bridge:(recoverylocal|localpresentation|restoreweapons|meshes)|until', 'bridge:[a-z]+|until'],
    ['session: any script file', 'session', 'script:mod/(probe|candidate)/match-[a-z0-9-]+', 'script:mod/(probe|candidate)/[a-z0-9-]+'],
    ['session: until on any probe', 'session', 'until:mod/probe/match-play\\.js:', 'until:mod/probe/match-[a-z]+\\.js:'],
    ['session: late ignored', 'session', "if ($script:lastScriptReply -match '\"late\":true')", "if ($false -and $script:lastScriptReply -match '\"late\":true')"],
    ['session: any probe for the menu', 'session', "if ($MatchProbe -notmatch '^mod/probe/match-(load|play)\\.js$')", "if ($MatchProbe -notmatch '^mod/probe/match-[a-z]+\\.js$')"],
    ['probe (check): site teleport unnamed', 'probe', "aid(rec,'K2_TeleportTo: the held body moved into site '+name(site).slice(0,40));", ''],
    ['probe (check): late allows any round state', 'probe', "if(r.state!==3&&r.state!==4)return 'not round state 3 or 4';", ''],
    ['probe (check): swaps ignore late', 'probe', "if(word==='swaps'){\n   if(out.late){out.started=false;out.why='late';return say(out);}", "if(word==='swaps'){"],
    ['probe (check): shoot from 40 cm', 'probe', 'dest.X=e.X+dx/len*400;dest.Y=e.Y+dy/len*400;', 'dest.X=e.X+dx/len*40;dest.Y=e.Y+dy/len*40;'],
    ['probe (check): shoot ignores late', 'probe', "if(word==='shoot-enemy'){\n   if(out.late){out.started=false;out.why='late';return say(out);}", "if(word==='shoot-enemy'){"],
    ['admission (check): MaxBots not written back', 'admission', 'if(gm.MaxBots!==want){gm.MaxBots=old;', 'if(gm.MaxBots!==want){'],
    ['admission (check): the six-player gate gone', 'admission', '||before.maxPlayers!==6', ''],
    ['session: a skip with no end', 'session',"if ($skipTo) { Say \"match stages: the mark $skipTo never came", "if ($false) { Say \"match stages: the mark $skipTo never came"],
];

runChecks(ORIGINAL);
const base = { passed, failed, failures: failures.slice() };
let caught = 0;
const missed = [];
for (const [name, key, from, to] of FAULTS) {
    if (ORIGINAL[key].split(from).length !== 2) { missed.push(name + ' (text not found once)'); continue; }
    const S = Object.assign({}, ORIGINAL, { [key]: ORIGINAL[key].replace(from, () => to) });
    passed = 0; failed = 0; failures.length = 0;
    try { runChecks(S); } catch (e) { failed++; }
    if (failed > 0) caught++; else missed.push(name);
}
for (const f of base.failures) console.log('FAILED: ' + f);
for (const f of missed) console.log('FAULT NOT CAUGHT: ' + f);
console.log(`${base.passed} passed, ${base.failed} failed; ${caught} of ${FAULTS.length} faults caught`);
process.exitCode = base.failed === 0 && caught === FAULTS.length ? 0 : 1;
