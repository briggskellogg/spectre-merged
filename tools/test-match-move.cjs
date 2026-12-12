// Offline test of the session matchmove1's scripts (tools/pending/match/move1/terms.md): the probe mod/probe/match-move.js,
// the five candidate steps mod/candidate/match-*.js (admission, input focus, native local, input preferences, role), the
// stage filter the session patch adds to the runner, and the guards of the bridge patch's text. Against a stand-in of the
// engine objects they touch: it proves the scripts' logic only; nothing here says what the game does.
// The stand-in's defaults: a standalone Greenbelt_P with the Defusal classes, one human with two bodies at Role 3 (the
// engine's authority role in a standalone game; not measured on this map), five bots, round 0 combat with 100 s left.
// Then planted faults: each is a change to one file's text that one check or more must catch.
// usage: node tools/test-match-move.cjs
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const FILES = {
    probe: 'mod/probe/match-move.js', admission: 'mod/candidate/match-admission.js', focus: 'mod/candidate/match-input-focus.js',
    native: 'mod/candidate/match-native-local.js', prefs: 'mod/candidate/match-input-preferences.js', role: 'mod/candidate/match-role.js',
    session: 'tools/pending/match/move1/session.patch', bridge: 'tools/pending/match/move1/bridge-match-world.patch'
};
const ORIGINAL = {};
for (const k in FILES) ORIGINAL[k] = read(FILES[k]);
const INPUT_KEY = '^AAgNh6FqdtXuHkP3IqNE87lBE', AXIS_KEY = '^AAcN8ZpFIEUU5jP4ytMSocxbD', MOVE_FLAG = '^ABCEV9TQHm60E+JETnxhPlGLe';

function makeWorld(opt) {
    opt = Object.assign({ level: 'Greenbelt_P', net: 0, controllerClass: 'BP_SpectrePlayerController_C', match: 'InProgress', roundState: 4,
        round: 0, remaining: 100, minPlayers: 6, numPlayers: 1, numBots: 5, pawn: true, exposed: true, avatars: 2, armsVisible: true,
        turnAt: null, keyHeld: false, carrier: 2 }, opt || {});
    let clock = 5000000, nextId = 1, frame = 1000;
    const timers = new Map();
    const calls = [];
    const V = (x, y, z) => ({ X: x, Y: y, Z: z });
    const cls = n => { const f = function () {}; f.toString = () => 'function ' + n + '() {\n    [native code]\n}'; return f; };
    let axisForward = 0, rotation = { Pitch: 0, Yaw: 90 };
    function Weapon() {
        return { clip: 12, toString: () => '[BP_Rifle_C_1 - <<ASpectreWeapon>>]', GetCurrentAmmoInClip() { return this.clip; }, GetCurrentState() { return 1; } };
    }
    function Pawn(label, at, owner) {
        const p = { label, Role: 3, at: V(at[0], at[1], at[2]), weapon: Weapon(), toString() { return '[BP_Spectre_Pawn_FT_C_' + label + ' - <<ASpectrePlayerPawn>>]'; },
            GetLocalRole() { return this.Role; }, HasAuthority() { return this.Role === 3; }, HasFixedTickAuthority() { return true; }, IsAlive() { return true; },
            IsFirstPerson() { return true; }, Mesh1P: { IsVisible: () => opt.armsVisible, bHiddenInGame: false }, Mesh3P: { IsVisible: () => !opt.armsVisible },
            K2_GetActorLocation() { return V(this.at.X, this.at.Y, this.at.Z); }, GetVelocity() { return V(this === pc.pawn ? axisForward * 500 : 0, 0, 0); },
            GetControlRotation() { return { Pitch: rotation.Pitch, Yaw: rotation.Yaw }; }, GetPrimaryEquippedItem() { return this.weapon; },
            SpectreMovement: { SpectreMovementState: {}, GetMovementStateLocation: () => V(p.at.X, p.at.Y, p.at.Z) },
            GetOwningPlayerState() { return owner; }, EnableInput(c) { calls.push(['EnableInput', this.label, c === pc]); } };
        return p;
    }
    const ps = { toString: () => '[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]', bIsABot: false, GetTeamNum: () => 0 };
    const bodies = [Pawn('alpha', [0, 0, 90], ps), Pawn('beta', [300, 0, 90], ps), Pawn('omega', [600, 0, 90], ps)].slice(0, opt.avatars);
    const states = bodies.map(b => { const s = { getPawn: () => b, getPlayerState: () => ps, IsCarryingBomb: () => false }; b.AvatarState = s; return s; });
    ps.getAvatarPawns = () => (opt.pawn ? bodies : []);
    ps.GetAvatarStates = () => states;
    ps.NumAvatarStatesAlive = () => (opt.pawn ? bodies.length : 0);
    const bots = [];
    for (let i = 0; i < opt.numBots; i++) {
        const bps = { toString: () => '[BP_SpectreBotPlayerState_C_' + i + ' - <<ASpectrePlayerState>>]', bIsABot: true, GetTeamNum: () => (i < 2 ? 0 : 1) };
        const b = [Pawn('bot' + i, [1000 + i * 100, 500, 90], bps)];
        bps.getAvatarPawns = () => b;
        bps.GetAvatarStates = () => [{ IsCarryingBomb: () => i === opt.carrier }];
        bots.push({ ps: bps, bodies: b });
    }
    const viewTarget = { Target: null };
    const pc = { toString: () => '[' + opt.controllerClass + '_2147480040 - <<ASpectrePlayerController>>]', Role: 3, PlayerState: ps,
        pawn: opt.pawn ? bodies[0] : null, bShowMouseCursor: true, PlayerCameraManager: { ViewTarget: viewTarget }, ignores: [],
        GetClass: () => cls(opt.controllerClass), K2_GetPawn() { return this.pawn; }, GetLocalRole() { return this.Role; }, HasAuthority() { return this.Role === 3; },
        IsMovementInputAllowed: () => true, IsMoveInputIgnored: () => false, IsPlayerClientFullyInitialized: () => true,
        IsInputKeyDown: k => opt.keyHeld && k.KeyName === 'W',
        AddClientIgnoresServerViewTargetReason(r) { this.ignores.push(r); },
        SpectreSetViewTargetWithBlend(i, why, target) { viewTarget.Target = target; calls.push(['SetViewTarget', why]); },
        InputPreferences: null, GetInputPreferences() { return this.InputPreferences; },
        ServerSetInputPreferences(v) { calls.push(['ServerSetInputPreferences-original']); },
        updateInputPreferencesFromGameUserSettings() {},
        UpdateControllerFromUserSettings() { this.ServerSetInputPreferences({ RecoilBehavior: 1, bRecoilPitchCorrectionEnabled: true, EndWalkWhenFiringBehavior: 0 }); } };
    for (const b of bodies) b.owner = pc;
    const gmClass = cls('BP_DefusalGameMode_C'), gsClass = cls('BP_DefusalGameState_C');
    const gm = { toString: () => '[BP_DefusalGameMode_C_1 - <<ASpectreMatchGameMode>>]', GetClass: () => gmClass, MinPlayers: opt.minPlayers, MaxPlayers: 6,
        NumPlayers: opt.numPlayers, NumBots: opt.match === 'WaitingToStart' ? 0 : opt.numBots, bAllowMatchHealthTracking: true,
        RoundTimers: { RoundCombatTimeoutSeconds: 120 }, GetMatchState: () => opt.match, GetMinPlayers() { return this.MinPlayers; } };
    const gs = { toString: () => '[BP_DefusalGameState_C_1 - <<ASpectreMatchGameState>>]', GetClass: () => gsClass,
        PlayerArray: [ps].concat(opt.match === 'WaitingToStart' ? [] : bots.map(b => b.ps)), TeamRoles: [1, 2],
        GetRoundState: () => opt.roundState, GetCurrentRound: () => opt.round, GetRemainingTime: () => opt.remaining, GetMaxAvatarsPerPlayer: () => opt.avatars };
    const settings = { GetRecoilBehavior: () => 1, GetRecoilPitchCorrectionEnabled: () => true, GetGamepadConfig: () => ({ EndWalkWhenFiringBehavior: 0 }) };
    const sandbox = {
        GWorld: { toString: () => '[World Greenbelt_P]' },
        LibGameplay: { GetCurrentLevelName: () => opt.level, GetPlayerController: () => pc, GetGameMode: () => gm, GetGameState: () => gs },
        LibJavascript: { GetNetMode: () => opt.net },
        LibFixedTick: { GetCurrentFrame: () => frame },
        LibSystem: { GetFrameCount: () => frame * 2 },
        ASpectreWeapon: { Cast: w => w || null },
        FKey: function () { this.KeyName = ''; },
        UMTInputBlueprintFunctionLibrary: {
            [INPUT_KEY]: (c, action, event) => { calls.push(['input', action, event]); if (action === 'Fire' && event === 0 && pc.pawn) pc.pawn.weapon.clip -= 1; },
            [AXIS_KEY]: (c, name, value) => { calls.push(['axis', name, value]); if (name === 'MoveForward') axisForward = value; }
        },
        UWidgetBlueprintLibrary: { SetInputMode_GameOnly: c => { calls.push(['SetInputMode_GameOnly', c === pc]); }, SetFocusToGameViewport: () => { calls.push(['SetFocusToGameViewport']); } },
        USpectreGameUserSettings: { Cast: s => s }, UGameUserSettings: { GetGameUserSettings: () => settings },
        Date: { now: () => clock },
        Math, JSON, Array, Set, String, Number, Error, Object,
        setTimeout: (f, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, f, every: 0 }); return id; },
        setInterval: (f, ms) => { const id = nextId++; timers.set(id, { at: clock + ms, f, every: ms }); return id; },
        clearTimeout: id => timers.delete(id), clearInterval: id => timers.delete(id)
    };
    if (opt.exposed) { sandbox.LocalRangeController = pc; sandbox.LocalRangePawn = pc.pawn; }
    sandbox.global = sandbox;
    vm.createContext(sandbox);
    const world = {
        opt, pc, gm, gs, bodies, bots, calls, sandbox, settings,
        run(source, word) { if (word !== undefined) sandbox.scriptStageWord = word; return vm.runInContext(source, sandbox); },
        json(source, word) { const r = world.run(source, word); try { return JSON.parse(r); } catch (e) { return { notJson: String(r) }; } },
        advance(ms) {
            const end = clock + ms;
            for (;;) {
                let next = null;
                for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
                if (!next) break;
                const [id, t] = next;
                if (t.at > clock) {
                    // the forward axis moves the possessed pawn at 500 cm/s while held
                    if (axisForward && pc.pawn) pc.pawn.at.X += axisForward * 500 * (t.at - clock) / 1000;
                    frame += Math.floor((t.at - clock) / 16);
                    clock = t.at;
                }
                if (opt.turnAt !== null && clock >= world.turnBase + opt.turnAt) rotation.Yaw = 120;
                if (t.every) t.at += t.every; else timers.delete(id);
                t.f();
            }
            if (axisForward && pc.pawn) pc.pawn.at.X += axisForward * 500 * (end - clock) / 1000;
            clock = end;
        },
        get axis() { return axisForward; },
        turnBase: clock
    };
    return world;
}

let passed = 0, failed = 0;
const failures = [];
function check(name, cond) { if (cond) passed++; else { failed++; failures.push(name); } }

function runChecks(S) {
    // ---- the probe
    let w = makeWorld({ roundState: 3, remaining: 30 });
    let r = w.json(S.probe, 'round4');
    check('probe round4: not done in state 3', r.done === false && r.seen3 !== null && r.seen4 === null);
    w.opt.roundState = 4; w.opt.remaining = 120; w.advance(2000);
    r = w.json(S.probe, 'round4');
    check('probe round4: done in round 0 state 4, state 3 seen first', r.done === true && r.seen3 === 0 && r.seen4 === 2000);
    w = makeWorld({ round: 1 });
    check('probe round4: not done in round 1', w.json(S.probe, 'round4').done === false);
    w = makeWorld({ match: 'WaitingPostMatch' });
    check('probe round4: not done unless the match is in progress', w.json(S.probe, 'round4').done === false);
    for (const [label, o] of [['the range level', { level: 'ShootingRange_P' }], ['net mode 1', { net: 1 }], ['the range controller', { controllerClass: 'BP_SpectreShootingRangeController_C' }]]) {
        w = makeWorld(o);
        r = w.json(S.probe, 'read-x');
        check('probe refuses ' + label, r.failed === true && !r.pawn);
    }
    w = makeWorld(); w.sandbox.Merged = {};
    check('probe refuses the prototype squad', w.json(S.probe, 'read-x').failed === true);
    w = makeWorld();
    r = w.json(S.probe, 'read-a1');
    check('probe read: pawn role, authority, arms, place, frame', r.pawn && r.pawn.role === 3 && r.pawn.authority === true && r.pawn.armsVisible === true &&
        r.pawn.place === '[0,0,90]' && r.round.fixedFrame === 1000 && r.controller.viewTargetIsPawn === false && r.exposed === true);
    check('probe read: both bodies, the possessed one marked', r.bodies.length === 2 && r.bodies[0].possessed === true && r.bodies[1].possessed === false);
    check('probe read: clip and weapon', r.pawn.clip === 12 && /BP_Rifle_C/.test(r.pawn.weapon));
    check('probe read: not late with 100 s left', r.late === false);
    w = makeWorld({ armsVisible: false });
    check('probe read: arms visibility read from the first-person mesh', w.json(S.probe, 'read-a1').pawn.armsVisible === false);
    w = makeWorld({ remaining: 10 });
    check('probe read: late with 10 s left', w.json(S.probe, 'read-a1').late === true);
    w = makeWorld({ roundState: 5 });
    check('probe read: late after combat', w.json(S.probe, 'read-a1').late === true);
    w = makeWorld({ exposed: false });
    check('probe read: exposed false without the bridge controller', w.json(S.probe, 'read-a1').exposed === false);
    w = makeWorld({ pawn: false });
    r = w.json(S.probe, 'read-a1');
    check('probe read: no pawn reads as null', r.pawn === null && !r.failed);
    // press
    w = makeWorld();
    r = w.json(S.probe, 'press-a');
    check('probe press: started', r.started === true && r.before && r.before.place === '[0,0,90]');
    check('probe press: nothing pressed at once', !w.calls.some(c => c[0] === 'axis'));
    w.advance(3000);
    r = w.json(S.probe, 'result-press-a');
    const rec = r.record || {};
    check('probe press: carried out to its duration', r.done === true && rec.stopReason === 'duration' && rec.ended === 2600);
    check('probe press: forward 1 at 700 ms and 0 at 1700 ms', JSON.stringify(rec.inputs) === JSON.stringify([[700, 'MoveForward', 1], [1700, 'MoveForward', 0]]));
    check('probe press: the pawn moved about 500 cm', rec.after && Math.abs(JSON.parse(rec.after.place)[0] - 500) < 20);
    check('probe press: the axis is released at the end', w.axis === 0);
    check('probe press: rows recorded every 16 ms', rec.rows.length > 150 && rec.rows.length <= 400);
    check('probe press: a second press of the same label refused', w.json(S.probe, 'press-a').failed === true);
    // fire
    w = makeWorld();
    w.json(S.probe, 'fire-a');
    w.advance(2500);
    r = w.json(S.probe, 'result-fire-a');
    check('probe fire: one shot, clip 12 -> 11', r.record && r.record.before.clip === 12 && r.record.after.clip === 11 && r.record.stopReason === 'duration');
    check('probe fire: Fire pressed at 700 and let go at 780', r.record && JSON.stringify(r.record.inputs) === JSON.stringify([[700, 'Fire', 0], [780, 'Fire', 1]]));
    w = makeWorld();
    w.json(S.probe, 'press-a');
    check('probe: another press while one runs refused', w.json(S.probe, 'fire-a').failed === true);
    // late press
    w = makeWorld({ remaining: 12 });
    r = w.json(S.probe, 'press-a');
    w.advance(3000);
    check('probe press: refused when late, nothing pressed', r.started === false && r.late === true && !w.calls.some(c => c[0] === 'axis'));
    // a person at the controls
    w = makeWorld({ turnAt: 200 });
    w.json(S.probe, 'press-a'); w.advance(3000);
    r = w.json(S.probe, 'result-press-a');
    check('probe press: a view turn before 450 ms stops it, nothing pressed', r.record && r.record.stopReason === 'player-active-before-start' && !w.calls.some(c => c[0] === 'axis' && c[2] === 1));
    w = makeWorld({ keyHeld: true });
    w.json(S.probe, 'press-a'); w.advance(3000);
    r = w.json(S.probe, 'result-press-a');
    check('probe press: a held movement key stops it', r.record && r.record.stopReason === 'player-active-before-start');
    w = makeWorld({ turnAt: 1000 });
    w.json(S.probe, 'press-a'); w.advance(3000);
    r = w.json(S.probe, 'result-press-a');
    check('probe press: a view turn while pressed stops it and lets go', r.record && r.record.stopReason === 'player-input-detected' && w.axis === 0 &&
        w.calls.filter(c => c[0] === 'axis').slice(-1)[0][2] === 0);
    w = makeWorld({ turnAt: 740 });
    w.json(S.probe, 'fire-a'); w.advance(3000);
    check('probe fire: stopped early, Fire is let go', w.calls.filter(c => c[0] === 'input').slice(-1)[0][2] === 1);
    // side
    w = makeWorld();
    r = w.json(S.probe, 'side-a1');
    check('probe side: the carrier named', /BotPlayerState_C_2/.test(r.carrier));
    check('probe side: every player and bot body read', r.players.length === 6 && r.players.filter(p => p.bot === true).length === 5 && r.players[1].bodies[0] === '[1000,500,90]');
    check('probe side: team and roles', r.team === 0 && r.teamRoles === '1,2');
    check('probe result: unknown label', w.json(S.probe, 'result-press-zz').found === false);
    // checker's additions (M2g)
    w = makeWorld(); w.pc.Role = 2;
    r = w.json(S.probe, 'read-a1');
    check('probe read: authority read from the pawn, the controller apart', r.pawn.authority === true && r.controller.authority === false && r.pawn.armsHiddenInGame === false);
    check('probe read: late in round 1', makeWorld({ round: 1 }).json(S.probe, 'read-a1').late === true);
    w = makeWorld({ turnAt: 200 });
    w.json(S.probe, 'press-a'); w.advance(3000);
    check('probe press: stopped before its press, nothing at all is sent', !w.calls.some(c => c[0] === 'axis'));
    w = makeWorld({ turnAt: 200 });
    w.json(S.probe, 'fire-a'); w.advance(3000);
    check('probe fire: stopped before its press, nothing at all is sent', !w.calls.some(c => c[0] === 'input') && w.json(S.probe, 'result-fire-a').record.after.clip === 12);
    check('probe: unknown word fails', w.json(S.probe, 'jump-a').failed === true);

    // ---- admission
    const waiting = { match: 'WaitingToStart', roundState: 0, pawn: false };
    w = makeWorld(waiting);
    r = w.json(S.admission, 'read');
    check('admission read: changes nothing', w.gm.MinPlayers === 6 && r.changed === false && r.before && r.before.minField === 6);
    r = w.json(S.admission, 'admit');
    check('admission admit: MinPlayers 6 -> 1, read back', w.gm.MinPlayers === 1 && r.admitted === true && r.changed === true && r.requiresProcessExit === true && r.errors.length === 0);
    r = w.json(S.admission, 'admit');
    check('admission: a second admit refused', r.errors.length === 1 && /already/.test(r.errors[0]));
    for (const [label, o] of [['a started match', { match: 'InProgress', roundState: 0, pawn: false }], ['round 1', Object.assign({}, waiting, { round: 1 })],
        ['two humans', Object.assign({}, waiting, { numPlayers: 2 })], ['MinPlayers not 6', Object.assign({}, waiting, { minPlayers: 2 })],
        ['the range level', Object.assign({}, waiting, { level: 'ShootingRange_P' })], ['a spawned pawn', Object.assign({}, waiting, { pawn: true })],
        ['the range controller', Object.assign({}, waiting, { controllerClass: 'BP_SpectreShootingRangeController_C' })], ['three avatars', Object.assign({}, waiting, { avatars: 3 })]]) {
        w = makeWorld(o);
        const m0 = w.gm.MinPlayers;
        r = w.json(S.admission, 'admit');
        check('admission refuses ' + label, w.gm.MinPlayers === m0 && r.errors.length === 1 && !r.admitted);
    }
    w = makeWorld(waiting);
    { const other = function () {}; other.toString = () => 'function BP_ShootingRangeGameMode_C() {\n    [native code]\n}'; w.gm.GetClass = () => other; }
    r = w.json(S.admission, 'admit');
    check('admission refuses another game mode class', w.gm.MinPlayers === 6 && r.errors.length === 1 && !r.admitted);

    // ---- native local (no role change)
    w = makeWorld();
    r = w.json(S.native);
    check('native local: configured', r.configured === true && r.avatars === 2);
    check('native local: the movement flag on each body', w.bodies.every(b => b.SpectreMovement.SpectreMovementState[MOVE_FLAG] === true));
    check('native local: view target the pawn, reason added once', w.pc.PlayerCameraManager.ViewTarget.Target === w.bodies[0] && w.pc.ignores.length === 1);
    check('native local: no Role written', w.pc.Role === 3 && w.bodies.every(b => b.Role === 3));
    w.json(S.native);
    check('native local: a second run adds no second reason', w.pc.ignores.length === 1);
    w = makeWorld({ exposed: false });
    r = w.json(S.native);
    check('native local: refuses without the bridge controller', r.configured === false && !w.bodies.some(b => b.SpectreMovement.SpectreMovementState[MOVE_FLAG]));
    w = makeWorld({ controllerClass: 'BP_SpectreShootingRangeController_C' });
    check('native local: refuses the range controller', w.json(S.native).configured === false);
    w = makeWorld({ level: 'ShootingRange_P' });
    check('native local: refuses the range level', w.json(S.native).configured === false);
    w = makeWorld(); w.bodies[1].GetOwningPlayerState = () => ({});
    check('native local: refuses a body of another player state', w.json(S.native).configured === false && !w.bodies.some(b => b.SpectreMovement.SpectreMovementState[MOVE_FLAG]));
    w = makeWorld(); w.bodies[1].HasFixedTickAuthority = () => false;
    check('native local: refuses a body without fixed-tick authority', w.json(S.native).configured === false && !w.bodies.some(b => b.SpectreMovement.SpectreMovementState[MOVE_FLAG]));

    // ---- input focus
    w = makeWorld();
    r = w.json(S.focus);
    check('input focus: the three routines and the cursor', r.configured === true && w.calls.some(c => c[0] === 'SetInputMode_GameOnly' && c[1]) &&
        w.calls.some(c => c[0] === 'SetFocusToGameViewport') && w.calls.some(c => c[0] === 'EnableInput' && c[2]) && w.pc.bShowMouseCursor === false);
    check('input focus: the game mode untouched', w.gm.bAllowMatchHealthTracking === true && w.gm.RoundTimers.RoundCombatTimeoutSeconds === 120);
    w = makeWorld({ level: 'ShootingRange_P' });
    check('input focus: refuses the range level', w.json(S.focus).configured === false && !w.calls.length);

    // ---- input preferences
    w = makeWorld();
    r = w.json(S.prefs);
    check('input preferences: delivered locally, matches the saved settings', r.installed === true && r.deliveries === 1 && !w.calls.some(c => c[0] === 'ServerSetInputPreferences-original'));
    r = w.json(S.prefs);
    check('input preferences: a second run wraps once', r.installed === true && r.deliveries === 2);
    w = makeWorld({ level: 'ShootingRange_P' });
    check('input preferences: refuses the range level', w.json(S.prefs).installed === false);
    w = makeWorld();
    w.settings.GetRecoilBehavior = () => 2;
    check('input preferences: a mismatch fails', w.json(S.prefs).installed === false);
    w = makeWorld();
    w.pc.UpdateControllerFromUserSettings = function () { this.InputPreferences = { RecoilBehavior: 1, bRecoilPitchCorrectionEnabled: true, EndWalkWhenFiringBehavior: 0 }; };
    check('input preferences: no local delivery fails', w.json(S.prefs).installed === false);

    // ---- role
    w = makeWorld();
    r = w.json(S.role, 'undo');
    check('role: undo without set refused', r.errors.length === 1 && w.pc.Role === 3);
    r = w.json(S.role, 'set');
    check('role set: controller and both bodies at 2', r.set === true && w.pc.Role === 2 && w.bodies.every(b => b.Role === 2) && r.after.authority.every(a => a === false));
    check('role set: a second set refused', w.json(S.role, 'set').errors.length === 1);
    r = w.json(S.role, 'undo');
    check('role undo: the recorded roles back', r.undone === true && w.pc.Role === 3 && w.bodies.every(b => b.Role === 3) && r.after.authority.every(a => a === true));
    w = makeWorld({ exposed: false });
    check('role: refuses without the bridge controller', w.json(S.role, 'set').errors.length === 1 && w.pc.Role === 3);
    w = makeWorld({ level: 'ShootingRange_P' });
    check('role: refuses the range level', w.json(S.role, 'set').errors.length === 1 && w.pc.Role === 3);
    check('role: unknown word refused', makeWorld().json(S.role, 'flip').errors.length === 1);

    // ---- the session patch's stage filter (PowerShell's -notmatch is case-insensitive: the flag i)
    const m = S.session.match(/\$matchStage -notmatch '([^']+)'/);
    const filter = m ? new RegExp(m[1], 'i') : null;
    const good = ['script:mod/candidate/match-admission.js:admit', 'until:mod/probe/match-move.js:round4:170', 'script:mod/probe/match-move.js:press-a:3',
        'script:mod/probe/screen-shot.js:shot-a-before-press:1', 'bridge:recoverylocal', 'bridge:localpresentation', 'bridge:restoreweapons', 'wait:10',
        'script:mod/candidate/match-role.js:set', 'script:mod/candidate/match-native-local.js'];
    const bad = ['bridge:rangebatch', 'bridge:range', 'bridge:menu', 'script:mod/probe/feel-probe-start.js', 'script:mod/configure-native-local.js',
        'script:mod/probe/screen-shot.js:series-6-25000-match', 'until:mod/probe/match-load.js:state:10', 'wait:100', 'script:mod/probe/match-move.js:a:b:c',
        'bridge:recoverylocal;x', 'script:mod/probe/../configure-local-range.js'];
    check('session patch: the filter is there', !!filter);
    check('session patch: every stage of the session passes', !!filter && good.every(s => filter.test(s)));
    check('session patch: other stages refused', !!filter && bad.every(s => !filter.test(s)));
    check('session patch: no bridge word but the three', /bridge:\(recoverylocal\|localpresentation\|restoreweapons\)/.test(S.session) && !/bridge:\[/.test(S.session));
    check('session patch: only with -MatchExperiment', /if \(\$MatchStageList\.Count -and !\$MatchExperiment\) \{ throw/.test(S.session));
    check('session patch: a late reply ends the list', /\n\+        if \(\$script:lastScriptReply -match '"late":true'\) \{ Say "match stages: '\$stage' answered late[^\n]*; return \}\n/.test(S.session));
    check('session patch: only the runner is changed', (S.session.match(/^diff --git /mg) || []).length === 1 && /^diff --git a\/tools\/run-hands-off-session\.ps1 b\/tools\/run-hands-off-session\.ps1$/m.test(S.session));
    check('session patch: no line taken out but the one it replaces (the param line)', (S.session.match(/^-(?!--)/mg) || []).length === 1);

    // ---- the bridge patch: every added line inside a build-82 guard, nothing taken out
    const added = S.bridge.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).map(l => l.slice(1));
    let depth = 0, outside = 0, opened = 0;
    for (const l of added) {
        if (/^#if SPECTRE_PRESENTATION_BUILD>=82\s*$/.test(l)) { depth++; opened++; continue; }
        if (/^#endif\s*$/.test(l)) { depth--; continue; }
        if (depth !== 1) outside++;
    }
    check('bridge patch: every added line under #if SPECTRE_PRESENTATION_BUILD>=82', depth === 0 && outside === 0 && opened === 6);
    check('bridge patch: no line taken out', !S.bridge.split('\n').some(l => l.startsWith('-') && !l.startsWith('---')));
    check('bridge patch: the range world name kept out of the candidates', /strcmp\(name,"ShootingRange_P"\)!=0/.test(S.bridge));
    check('bridge patch: only where the range world was not found', /if\(!found\.world&&matchCandidateCount/.test(S.bridge));
    check('bridge patch: exactly one match world or none', /if\(matches!=1\)chosen=0;/.test(S.bridge));
    check('bridge patch: a match world never starts the range setup', /if\(matchWorldAccepted&&f\.world==matchWorldAccepted\)return;/.test(S.bridge));
    check('bridge patch: candidates only under /Game/Maps/Production/', /strncmp\(p,"\/Game\/Maps\/Production\/",22\)==0/.test(S.bridge));
    check('bridge patch: the accepted world is logged', /log\("Match world accepted=%s package=%s/.test(S.bridge) && /log\("Recovery on the match world=%s/.test(S.bridge));
}

const FAULTS = [
    ['probe: no late margin', 'probe', 'const LATE_S=15;', 'const LATE_S=0;'],
    ['probe: round4 done in any round', 'probe', "now.state===4&&now.round===0;return", "now.state===4;return"],
    ['probe: round4 without the match state', 'probe', "out.done=now.match==='InProgress'&&", 'out.done='],
    ['probe: the range level accepted', 'probe', "||!maps.includes(level)", ''],
    ['probe: the match controller not checked', 'probe', "if(!String(pc.GetClass()).includes(spell('BP_Spectre|Player|Controller_C')))throw Error('the match controller is required');", ''],
    ['probe: arms read from the third-person mesh', 'probe', 'p.Mesh1P.IsVisible()', 'p.Mesh3P.IsVisible()'],
    ['probe: press not refused when late', 'probe', "if(late){out.started=false;out.why='late';return JSON.stringify(out);}", ''],
    ['probe: no stillness check', 'probe', "if(moved(ctrl(),start)||keyHeld()){rec.stop('player-active-before-start');return;}", ''],
    ['probe: the axis not released on stop', 'probe', "if(isPress&&rec.inputs.length)try{axis(pc,'MoveForward',0);}catch(e){}", ''],
    ['probe: Fire not let go on stop', 'probe', "if(isFire&&rec.inputs.length)try{input(pc,'Fire',1);}catch(e){}", ''],
    ['probe: forward held two seconds', 'probe', "schedule(1700,", "schedule(2700,"],
    ['probe: a label used twice', 'probe', "if(st.records[word])throw Error('this label was used already');", ''],
    ['probe: two presses at once', 'probe', "for(const k in st.records)if(st.records[k].running)throw Error('another press is still running');", ''],
    ['probe: the carrier never named', 'probe', 'if(as&&as.IsCarryingBomb())', 'if(false)'],
    ['admission: MinPlayers 2', 'admission', 'gm.MinPlayers=1;', 'gm.MinPlayers=2;'],
    ['admission: read writes', 'admission', "if(word!=='admit')return JSON.stringify(reply);", "if(word!=='admit'){gm.MinPlayers=1;return JSON.stringify(reply);}"],
    ['admission: twice', 'admission', "if(st&&st.consumed)throw Error('the admission was already attempted; close process');", ''],
    ['admission: any round', 'admission', "||before.round!==0||before.currentRound!==0", ''],
    ['admission: any number of humans', 'admission', 'before.numPlayers!==1||', ''],
    ['admission: a spawned pawn allowed', 'admission', "if(pc.K2_GetPawn()||before.players[0].bodies.length!==0||before.players[0].alive!==0||", "if("],
    ['admission: any level', 'admission', "||!maps.includes(before.level)", ''],
    ['native: the role change back in', 'native', "p.SpectreMovement.SpectreMovementState['^ABCEV9TQHm60E+JETnxhPlGLe']=true;", "p.Role=2;p.SpectreMovement.SpectreMovementState['^ABCEV9TQHm60E+JETnxhPlGLe']=true;"],
    ['native: any controller', 'native', "const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;", 'const pc=LibGameplay.GetPlayerController(GWorld,0);'],
    ['native: the range controller accepted', 'native', "||!String(pc).includes(spell('BP_Spectre|Player|Controller_C'))", ''],
    ['native: the reason added every time', 'native', 'if(global.localMatchViewController!==pc){', 'if(true){'],
    ['native: no movement flag', 'native', "=true;\n  }", "=false;\n  }"],
    ['focus: the game mode written', 'focus', 'pc.bShowMouseCursor=false;', 'pc.bShowMouseCursor=false;LibGameplay.GetGameMode(GWorld).RoundTimers.RoundCombatTimeoutSeconds=-1;'],
    ['focus: the pawn input left out', 'focus', "q('enablePawn',()=>p.EnableInput(pc));", ''],
    ['focus: any level', 'focus', "||!maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))", ''],
    ['prefs: the original handler called', 'prefs', 'pc.InputPreferences=value;', 'pc.InputPreferences=value;original.apply(this,arguments);'],
    ['prefs: any level', 'prefs', "&&maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))", ''],
    ['prefs: wrapped twice', 'prefs', 'if(!state||state.controller!==pc){', 'if(true){'],
    ['role: undo writes 2', 'role', 'pc.Role=st.controller;', 'pc.Role=2;'],
    ['role: bodies not put back', 'role', 'st.pawns.forEach((p,i)=>{p.Role=st.bodies[i];});', ''],
    ['role: the controller not set', 'role', "   pc.Role=2;\n", ''],
    ['role: set twice', 'role', "if(global.localMatchRole)throw Error('the role change was made already');", ''],
    ['role: any level', 'role', "||!maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))", ''],
    ['session: any bridge word', 'session', 'bridge:(recoverylocal|localpresentation|restoreweapons)|until', 'bridge:[a-z]+|until'],
    ['session: any script file', 'session', 'script:mod/(probe|candidate)/match-[a-z0-9-]+', 'script:mod/(probe|candidate)/[a-z0-9-]+'],
    ['session: any picture word', 'session', 'screen-shot\\.js:shot-[a-z0-9-]+', 'screen-shot\\.js:[a-z0-9-]+'],
    ['session: late ignored', 'session', "if ($script:lastScriptReply -match '\"late\":true')", "if ($false -and $script:lastScriptReply -match '\"late\":true')"],
    ['bridge: a line outside the guard', 'bridge', '+    else if(found.world)matchWorldAccepted=0; // the range\'s world: no match world is remembered\n+#endif', '+#endif\n+    else if(found.world)matchWorldAccepted=0;'],
    ['bridge: the range world a candidate', 'bridge', '&&strcmp(name,"ShootingRange_P")!=0', ''],
    ['bridge: the first of several taken', 'bridge', 'if(matches!=1)chosen=0;', ''],
    ['bridge: the lifecycle on the match world', 'bridge', 'if(matchWorldAccepted&&f.world==matchWorldAccepted)return;', ''],
    ['bridge: a match world over the range world', 'bridge', 'if(!found.world&&matchCandidateCount', 'if(matchCandidateCount'],
    // the independent checker's faults (M2g)
    ['checker: probe authority read from the controller', 'probe', "authority:cell('pawn authority',()=>p.HasAuthority())", "authority:cell('pawn authority',()=>pc.HasAuthority())"],
    ['checker: probe late in any round', 'probe', 'const late=!(now.state===4&&now.round===0&&', 'const late=!(now.state===4&&'],
    ['checker: probe no stop on player input while pressed', 'probe', "if(base&&moved(ctrl(),base)){rec.stop('player-input-detected');return;}", ''],
    ['checker: probe press moves backward', 'probe', "axis(pc,'MoveForward',1);rec.inputs.push", "axis(pc,'MoveForward',-1);rec.inputs.push"],
    ['checker: probe Fire pressed twice by the schedule', 'probe', "schedule(780,()=>{input(pc,'Fire',1);", "schedule(780,()=>{input(pc,'Fire',0);"],
    ['checker: probe lets go of a key it never pressed', 'probe', "if(isPress&&rec.inputs.length)try", 'if(isPress)try'],
    ['checker: native the bodies\' owner not checked', 'native', 'pawns.some(p=>!p||p.GetOwningPlayerState()!==ps||', 'pawns.some(p=>!p||'],
    ['checker: native fixed-tick authority not checked', 'native', "if(pawns.some(p=>!p.HasFixedTickAuthority()))throw new Error('Original avatar simulation authority missing');", ''],
    ['checker: admission game mode class not checked', 'admission', "!name(gm.GetClass()).includes(spell('BP_Defusal|Game|Mode_C'))||", ''],
    ['checker: prefs no local delivery accepted', 'prefs', '||state.deliveries===0', ''],
    ['checker: focus cursor shown', 'focus', 'pc.bShowMouseCursor=false;', 'pc.bShowMouseCursor=true;'],
    ['checker: bridge any map folder a candidate', 'bridge', 'strncmp(p,"/Game/Maps/Production/",22)', 'strncmp(p,"/Game/Maps/",11)'],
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
