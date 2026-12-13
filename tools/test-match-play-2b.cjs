'use strict';
// The second issue (matchplay2b): a copy of tools/test-match-play-2.cjs with the names changed (the tag, the folder
// play2b, the probe mod/probe/match-play-2b.js, the reader tools/read-matchplay2b.py) and three checks added at the end,
// each with planted faults: (a) the probe is matchplay2's code byte for byte once full-line comments are removed from
// both; (b) the generator's size rule refuses a script over 64,000 bytes; (c) the reader names the bridge's size
// refusal first and never answers complete with it.
// Offline test of the session matchplay2b (tools/pending/match/play2b/terms.md): the probe mod/probe/match-play-2b.js, the
// stage list the command sends (run-matchplay2b.cmd, -MatchStages), the session patch's filters and the reader
// tools/read-matchplay2b.py, against a STAND-IN of the engine objects and a stand-in of the runner's match stages. It proves
// the scripts' logic only: nothing here has met the game. The other session files (match-admission-2.js, match-bots.js,
// the start-up steps, the bridge words) are answered by stubs in the form of their matchplay1 replies (MEASURED there);
// mod/probe/screen-shot.js runs as it is.
// The stand-in refuses what the engine is known to refuse: the player controller's GetControlRotation and the camera
// manager's GetCameraRotation ("function is not defined on type ...", MEASURED matchplay1 and abil1a), and a delegate Add
// with two arguments ("Closures inherit 'this' and do not support binding; use the 1-param version of .Add", MEASURED
// store3).
// Then planted faults: each changes one piece of text of the probe or the reader, and the checks must fail.
// usage: node tools/test-match-play-2b.cjs        (Python: %LOCALAPPDATA%\Programs\Python\Python312\python.exe, else python)
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const FILES = {probe: 'mod/probe/match-play-2b.js', reader: 'tools/read-matchplay2b.py', shot: 'mod/probe/screen-shot.js'};
// (matchplay2b) copy: the probe's file as the comment-strip check reads it (the faults of the other checks change
// 'probe', which the stand-in runs); gen: the generator, run by the size check.
FILES.old = 'mod/probe/match-' + 'play-2.js'; FILES.gen = 'tools/pending/match/play2b/make_matchplay2b_cmd.py';
const ORIGINAL = {probe: read(FILES.probe), reader: read(FILES.reader), shot: read(FILES.shot), copy: read(FILES.probe), gen: read(FILES.gen)};
const CMD = read('tools/pending/match/play2b/run-matchplay2b.cmd');
const PATCH = read('tools/pending/match/play2b/session.patch');
const PY = (() => { const c = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Python', 'Python312', 'python.exe') : ''; return c && fs.existsSync(c) ? c : 'python'; })();
const REFUSE_PC = "function is not defined on type 'BP_SpectrePlayerController_C'";
const REFUSE_CAM = "function is not defined on type 'BP_SpectreCameraManager_C'";
const CLOSURE = "Closures inherit 'this' and do not support binding; use the 1-param version of .Add";
const INPUT = '^AAgNh6FqdtXuHkP3IqNE87lBE', AXIS = '^AAcN8ZpFIEUU5jP4ytMSocxbD';
const ALLOWED_INPUTS = ['Turn', 'MoveForward', 'MeleeWeapon', 'SecondaryWeapon', 'Fire', 'Use', 'AuxiliaryWeapon', 'UseDualitySwap'];
const cmdLine = CMD.split(/\r?\n/).find(l => l.includes(' -MatchStages '));
const STAGES = cmdLine.split(' -MatchStages ')[1].split(' > logs')[0].split(',');
const TRAVEL = /-MatchTravel (\S+)/.exec(cmdLine)[1];
const P = 'script:mod/probe/match-play-2b.js:', U = 'until:mod/probe/match-play-2b.js:', SHOT = 'script:mod/probe/screen-shot.js:shot-';

// ---------------------------------------------------------------- the stand-in world
function makeWorld(opt) {
  opt = Object.assign({structCopy: true, structRefused: false, roundsOption: true, cureNeedsMs: 1000, cureNeedsEquip: false, drift: 0, role2NoEffect: false,
    roleRevert: false, hitsRegister: true, aimErrorDeg: 0, turnAxisWorks: true, walkBlocked: false, botsRestartAfterPlantMs: 3000, fuseS: 50, combatS: 120,
    prepS: 40, forceState5AtCombatMs: null, startScore: [0, 0], pistolBackMs: 700, startWinner: null, roleRevertOthers: false}, opt || {});
  const W = {opt, t: 0, timers: [], nextId: 1, pictures: 0, aid: {teleport: 0, rotation: 0}, pressed: new Set(), axes: {}, inputLog: [], errors: [],
    level: 'MainMenu', match: 'WaitingToStart', round: 0, state: 0, stateAt: 0, startAt: null, score: opt.startScore.slice(), reason: 0, money: 800, damage: 0,
    plantAt: null, plantRound: null, planted: null, botRunning: true, pcRole: 3, role2At: null, equipInRole2: false, raised: false, raisedAt: 0, frozen: false,
    fuseOverride: null, remainingOverride: null, forceWinner: opt.startWinner, heldIndex: 0, generation: 0, plantHoldStart: null, equipAt: null, failShot: false, travel: null};
  const ctl = W.ctl = {Pitch: 0, Yaw: 0};
  const frame = (pitch, yaw) => { const p = pitch * Math.PI / 180, y = yaw * Math.PI / 180;
    return {f: [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)], r: [-Math.sin(y), Math.cos(y), 0], u: [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)]}; };
  W.frame = frame;
  const LOW = W.LOW = [38.3, 17.1, -26.3], UP = W.UP = [30, 12, -14];
  // timers: the probe's setTimeout/setInterval and the stand-in's own delays, on one clock
  W.setTimeout = (fn, ms) => { const id = W.nextId++; W.timers.push({id, at: W.t + Math.max(0, +ms || 0), fn, every: 0}); return id; };
  W.setInterval = (fn, ms) => { const id = W.nextId++; W.timers.push({id, at: W.t + Math.max(10, +ms || 10), fn, every: Math.max(10, +ms || 10)}); return id; };
  W.clear = id => { W.timers = W.timers.filter(x => x.id !== id); };
  W.later = (ms, fn) => W.setTimeout(fn, ms);
  W.fire = () => { for (let g = 0; g < 2000; g++) { let due = null; for (const x of W.timers) if (x.at <= W.t && (!due || x.at < due.at || (x.at === due.at && x.id < due.id))) due = x;
    if (!due) return; if (due.every) due.at += due.every; else W.timers.splice(W.timers.indexOf(due), 1); try { due.fn(); } catch (e) { W.errors.push(String(e)); } } };
  W.advance = ms => { const end = W.t + ms; while (W.t < end) { W.t += 10; W.fire(); if (W.t % 50 === 0) W.tick(); } };
  // bodies, items
  W.camLoc = b => ({X: b.loc.X, Y: b.loc.Y, Z: b.loc.Z + 64});
  W.offset = () => { if (W.pcRole === 2 && !opt.role2NoEffect) return UP; if (W.raised) return [UP[0], UP[1], UP[2] - opt.drift * (W.t - W.raisedAt) / 1000]; return LOW; };
  W.itemPlace = b => { const c = W.camLoc(b), fr = frame(ctl.Pitch, ctl.Yaw), o = W.offset().slice(); if (W.axes.MoveForward) o[2] += 0.5 * Math.sin(W.t / 90);
    return {X: c.X + fr.f[0] * o[0] + fr.r[0] * o[1] + fr.u[0] * o[2], Y: c.Y + fr.f[1] * o[0] + fr.r[1] * o[1] + fr.u[1] * o[2], Z: c.Z + fr.f[2] * o[0] + fr.r[2] * o[1] + fr.u[2] * o[2]}; };
  const makeWeapon = (label, owner, kind) => ({label, kind, isWeapon: true, state: 4, clip: 12, Role: 3, toString() { return label; }, GetCurrentState() { return this.state; },
    GetCurrentAmmoInClip() { return this.clip; }, GetOwner() { return owner; }, GetItemMesh() { return {K2_GetComponentLocation: () => W.itemPlace(owner), IsVisible: () => true}; }});
  const makeBody = (label, loc, team, owner) => {
    const b = {label, team, owner, loc: {X: loc[0], Y: loc[1], Z: loc[2]}, yaw: 0, _role: 3, alive: true, health: 100, armor: 50, item: null,
      toString() { return label; }, K2_GetActorLocation() { return {X: this.loc.X, Y: this.loc.Y, Z: this.loc.Z}; },
      K2_GetActorRotation() { return {Pitch: 0, Yaw: this.owner && W.held() === this ? ctl.Yaw : this.yaw, Roll: 0}; },
      GetControlRotation() { return this.owner && W.held() === this ? {Pitch: ctl.Pitch, Yaw: ctl.Yaw, Roll: 0} : {Pitch: 0, Yaw: this.yaw, Roll: 0}; },
      GetActorEyesViewPoint() { return {OutLocation: W.camLoc(this), OutRotation: this.GetControlRotation()}; },
      K2_TeleportTo(d) { W.aid.teleport++; this.loc = {X: d.X, Y: d.Y, Z: 90}; return true; },
      HasAuthority() { return this._role === 3; }, HasFixedTickAuthority() { return this._role === 3; }, IsAlive() { return this.alive; }, IsFirstPerson() { return true; },
      GetPrimaryEquippedItem() { return this.item; }, GetCurrentObjectiveZone() { return W.zoneOf(this); }};
    Object.defineProperty(b, 'Role', {get() { return b._role; }, set(v) { const was = b._role; b._role = v; if ((opt.roleRevert || (opt.roleRevertOthers && W.held() !== b)) && was === 2 && v === 3) W.later(200, () => { b._role = 2; }); }});
    b.AvatarState = {getHealth: () => b.health, getArmor: () => b.armor};
    b.SpectreMovement = {IsMovingOnGround: () => true, GetMovementStateLocation: () => b.K2_GetActorLocation()};
    if (owner) { b.pistol = makeWeapon(label + '_pistol', b, 'pistol'); b.knife = makeWeapon(label + '_knife', b, 'knife'); b.item = b.pistol; }
    return b;
  };
  const mkSite = (label, id, x, y) => ({label, BombsiteID: id, BombsiteState: 0, PlantedBomb: null, PlantingBombEquippable: null, x, y, ext: [550, 490, 100],
    toString() { return label; }, GetBombPlantSeconds() { return 4; }, K2_GetActorLocation() { return {X: x, Y: y, Z: 0}; }});
  W.sites = [mkSite('BP_Bombsite_A_C_0', 0, 3295, 2155), mkSite('BP_Bombsite_B_C_0', 1, 0, -3000)];
  W.zoneOf = b => W.sites.find(s => Math.abs(b.loc.X - s.x) <= s.ext[0] && Math.abs(b.loc.Y - s.y) <= s.ext[1]) || null;
  W.bomb = {owner: null, planted: false, loc: {X: -2900, Y: 200, Z: 5}, EquipTimeInSeconds: 1, toString() { return 'BP_BombEquippable_C_0'; },
    GetPawnOwner() { return this.owner; }, K2_GetActorLocation() { return this.owner ? this.owner.K2_GetActorLocation() : {X: this.loc.X, Y: this.loc.Y, Z: this.loc.Z}; },
    GetCurrentState() { return W.held().item === this ? 4 : 0; }, GetItemEquipProgress() { return W.held().item === this ? 1 : (W.equipAt !== null ? Math.min(1, (W.t - W.equipAt) / 1000) : 0); },
    IsPlantingBomb() { return W.plantHoldStart !== null; }, GetPrimaryAbilityInstance() { return {CanPlantBomb: () => !!W.zoneOf(W.held()) && W.held().item === W.bomb}; }};
  W.newBodies = () => { W.generation++; const g = W.generation;
    W.bodies = [0, 1, 2].map(i => makeBody('BP_Avatar_C_g' + g + '_' + i, [-3000, i * 150, 90], 0, true)); W.heldIndex = 0;
    W.enemy = makeBody('BP_Avatar_C_enemy_g' + g, [-1000, 800, 90], 1, false); W.enemy.yaw = 180; W.raised = false;
    W.bomb.owner = null; W.bomb.planted = false; W.bomb.loc = {X: -2900, Y: 200, Z: 5};
    for (const s of W.sites) { s.BombsiteState = 0; s.PlantedBomb = null; } W.plantAt = null; W.plantHoldStart = null; W.equipAt = null; };
  W.held = () => W.bodies ? W.bodies[W.heldIndex] : null;
  W.plant = (s, b) => { W.plantAt = W.t; W.plantRound = W.round; s.BombsiteState = 3;
    const pb = W.planted = {exploded: false, toString() { return 'BP_ActivatedBomb_C_0'; }, HasBombExploded() { return this.exploded; },
      GetExplodeTimeRemaining() { return W.fuseOverride !== null ? W.fuseOverride : Math.max(0, opt.fuseS - (W.t - W.plantAt) / 1000); }};
    s.PlantedBomb = pb; W.bomb.owner = null; W.bomb.planted = true; W.bomb.loc = {X: b.loc.X, Y: b.loc.Y, Z: 5}; b.item = b.pistol; W.plantHoldStart = null;
    if (opt.botsRestartAfterPlantMs !== null) W.later(opt.botsRestartAfterPlantMs, () => { W.botRunning = true; }); };
  W.fireShot = b => { if (b.pistol.clip <= 0) return; b.pistol.clip--; const c = W.camLoc(b), e = W.enemy, t = {X: e.loc.X, Y: e.loc.Y, Z: e.loc.Z + 35}, fr = frame(ctl.Pitch, ctl.Yaw);
    const d = [t.X - c.X, t.Y - c.Y, t.Z - c.Z], n = Math.hypot(d[0], d[1], d[2]), ang = Math.acos(Math.max(-1, Math.min(1, (fr.f[0] * d[0] + fr.f[1] * d[1] + fr.f[2] * d[2]) / n))) * 180 / Math.PI;
    if (ang <= 1.5 && opt.hitsRegister && e.alive) { const a = Math.min(e.armor, 12); e.armor -= a; e.health -= 25 - a; W.damage += 25; if (e.health <= 0) e.alive = false; } };
  W.input = (who, action, event) => { W.inputLog.push([W.t, action, event]); if (event === 0) W.pressed.add(action); else W.pressed.delete(action);
    const b = W.held();
    if (event === 0) {
      if (action === 'MeleeWeapon') W.later(300, () => { b.item = b.knife; });
      if (action === 'SecondaryWeapon') { b.pistol.state = 2; b.item = b.pistol; if (W.pcRole === 2) W.equipInRole2 = true; if (opt.pistolBackMs !== null) W.later(opt.pistolBackMs, () => { b.pistol.state = 4; }); }
      if (action === 'Fire' && b.item === b.pistol) W.fireShot(b);
      if ((action === 'AuxiliaryWeapon' || action === 'Fire') && W.bomb.owner === b) {
        if (b.item !== W.bomb) { if (action === 'AuxiliaryWeapon') { W.equipAt = W.t; W.later(1000, () => { if (W.bomb.owner === b) b.item = W.bomb; }); } }
        else W.plantHoldStart = W.t;
      }
      if (action === 'Use' && !W.bomb.owner && !W.bomb.planted && Math.hypot(b.loc.X - W.bomb.loc.X, b.loc.Y - W.bomb.loc.Y) < 100) W.bomb.owner = b;
      if (action === 'UseDualitySwap') W.later(200, () => { W.heldIndex = (W.heldIndex + 1) % W.bodies.length; });
    } else if (action === 'AuxiliaryWeapon' || action === 'Fire') W.plantHoldStart = null;
  };
  W.axisFn = (who, n, v) => { W.inputLog.push([W.t, n, v]); W.axes[n] = v; if (v) W.pressed.add('axis:' + n); else W.pressed.delete('axis:' + n); };
  W.roleWrite = v => { if (W.pcRole === 3 && v === 2) { W.role2At = W.t; W.equipInRole2 = false; }
    if (W.pcRole === 2 && v === 3) { const stood = W.t - W.role2At; W.raised = !opt.role2NoEffect && stood >= opt.cureNeedsMs && (!opt.cureNeedsEquip || W.equipInRole2); W.raisedAt = W.t; }
    W.pcRole = v; };
  // the round clock
  W.dur = s => s === 3 ? opt.prepS * 1000 : s === 4 ? opt.combatS * 1000 : s === 5 ? 7000 : s === 1 ? 2000 : 1e12;
  W.remaining = () => Math.max(0, (W.dur(W.state) - (W.t - W.stateAt)) / 1000);
  W.enter = s => { W.state = s; W.stateAt = W.t; if (s === 3 || s === 4) W.botRunning = true; };
  W.canStart = () => W.round + 1 < gm.MaxRoundsPerMatch;
  W.tick = () => { const b = W.held(); if (!b) return;
    if (opt.turnAxisWorks && W.axes.Turn) ctl.Yaw += W.axes.Turn * 200 * 0.05;
    if (W.axes.MoveForward && !opt.walkBlocked) { const y = ctl.Yaw * Math.PI / 180; b.loc.X += Math.cos(y) * 400 * W.axes.MoveForward * 0.05; b.loc.Y += Math.sin(y) * 400 * W.axes.MoveForward * 0.05; }
    if (!W.bomb.owner && !W.bomb.planted && Math.hypot(b.loc.X - W.bomb.loc.X, b.loc.Y - W.bomb.loc.Y) < 60) W.bomb.owner = b;
    if (W.plantHoldStart !== null && b.item === W.bomb && W.zoneOf(b) && W.t - W.plantHoldStart >= 4000 && W.plantAt === null && W.match === 'InProgress' && W.state === 4) W.plant(W.zoneOf(b), b);
    W.clock(); };
  W.clock = () => {
    if (W.frozen) return;
    if (W.match === 'WaitingToStart') { if (W.startAt !== null && W.t >= W.startAt) { W.match = 'InProgress'; W.enter(3); } return; }
    if (W.match !== 'InProgress') return;
    const el = W.t - W.stateAt;
    if (W.state === 3 && el >= W.dur(3)) W.enter(4);
    else if (W.state === 4) {
      if (W.plantAt !== null && W.plantRound === W.round) { if (W.t - W.plantAt >= opt.fuseS * 1000) { W.planted.exploded = true; W.score[0]++; W.reason = 3; W.enter(5); } }
      else if (opt.forceState5AtCombatMs !== null && el >= opt.forceState5AtCombatMs) { W.reason = 1; W.enter(5); }
      else if (el >= W.dur(4)) { W.score[1]++; W.reason = 2; W.enter(5); }
    } else if (W.state === 5 && el >= 7000) { if (W.canStart()) { W.round++; W.newBodies(); W.enter(1); } else W.match = 'WaitingPostMatch'; }
    else if (W.state === 1 && el >= 2000) W.enter(3);
  };
  // the engine objects
  const struct = (o, key, init) => { let v = Object.assign({}, init);
    Object.defineProperty(o, key, {enumerable: true, get() { return opt.structCopy || opt.structRefused ? Object.assign({}, v) : v; },
      set(n) { if (opt.structRefused) throw new Error('the stand-in refuses this struct write'); v = Object.assign({}, n); }}); };
  const gm = W.gm = {toString() { return 'BP_DefusalGameMode_C_0'; }, GetClass() { return 'BP_DefusalGameMode_C'; }, GetMatchState() { return W.match; },
    MaxBots: 0, NumBots: 0, MinPlayers: 2, MaxAvatarsPerPlayer: 3, InitialAvatarsPerPlayer: 3, OptionsString: '', MaxRoundsPerRole: 1, MaxRoundsPerMatch: 2, bEnableOvertimeRules: false,
    GetMatchWinnerTeam() { if (W.forceWinner !== null) return W.forceWinner; const g = gm.MatchScoreGoal, hi = Math.max(W.score[0], W.score[1]);
      return hi >= g.TeamScoreGoal && Math.abs(W.score[0] - W.score[1]) >= g.TeamScoreGoalMinDelta ? W.score.indexOf(hi) : -1; },
    canStartNewRound() { return W.canStart(); }, DefusalObjectiveManager: {IsBombBeingPlanted: () => W.plantHoldStart !== null}};
  struct(gm, 'MatchScoreGoal', {TeamScoreGoal: 8, TeamScoreGoalMinDelta: 2});
  W.delegates = [];
  const ps = {toString() { return 'BP_SpectrePlayerState_C_0'; }, bIsABot: false, GetTeamNum() { return 0; },
    GetAvatarStates() { return W.bodies.map(b => ({IsCarryingBomb: () => W.bomb.owner === b})); }, getValidAvatarStates() { return ps.GetAvatarStates(); },
    getAvatarPawns() { return W.bodies.slice(); }, NumAvatarStatesAlive() { return W.bodies.filter(b => b.alive).length; }, GetMoney() { return W.money; }, GetTotalDamageDone() { return W.damage; }};
  const botPS = {toString() { return 'BP_SpectrePlayerState_C_1'; }, bIsABot: true, GetTeamNum() { return 1; }, GetAvatarStates() { return [{IsCarryingBomb: () => false}]; },
    getAvatarPawns() { return [W.enemy]; }, NumAvatarStatesAlive() { return W.enemy.alive ? 1 : 0; }};
  const bot = W.bot = {isAI: true, toString() { return 'BP_SpectreAIController_C_0'; }, PlayerState: botPS, K2_GetPawn() { return W.enemy; }, BrainComponent: {IsRunning: () => W.botRunning}, [ '^AAWNCYpcJuNgLNNY17VbwPmZN' ]: 'BT_Bot'};
  const gs = W.gs = {GetRoundState() { return W.state; }, GetCurrentRound() { return W.round; }, GetRemainingTime() { return W.remainingOverride !== null ? W.remainingOverride : W.remaining(); },
    GetTeamScore(i) { return W.score[i]; }, GetMaxAvatarsPerPlayer() { return 3; }, get PlayerArray() { return [ps, botPS]; }, TeamRoles: [1, 2], GetOffenseTeam() { return 0; },
    GetTeamAliveCount(i) { return i === 0 ? W.bodies.filter(b => b.alive).length : (W.enemy.alive ? 1 : 0); }, GetRoundResultReason() { return W.reason; }, IsBuyPhaseActive() { return W.state === 3; },
    MaxRoundsPerRole: 1, MaxRoundsPerMatch: 2, OnRoundStateChanged: {Add(fn) { if (arguments.length > 1) throw new Error(CLOSURE); W.delegates.push(fn); }}};
  struct(gs, 'MatchScoreGoal', {TeamScoreGoal: 8, TeamScoreGoalMinDelta: 2});
  const cam = W.cam = {toString() { return 'BP_SpectreCameraManager_C_0'; }, K2_GetActorLocation() { return W.camLoc(W.held()); }, K2_GetActorRotation() { return {Pitch: ctl.Pitch, Yaw: ctl.Yaw, Roll: 0}; },
    GetCameraRotation() { throw new TypeError(REFUSE_CAM); }, GetCameraLocation() { throw new TypeError(REFUSE_CAM); }, GetFOVAngle() { return 90; },
    get ViewTarget() { return {Target: W.held(), POV: {Location: cam.K2_GetActorLocation(), Rotation: cam.K2_GetActorRotation(), FOV: 90}}; }};
  const pc = W.pc = {toString() { return 'BP_SpectrePlayerController_C_0'; }, GetClass() { return 'BP_SpectrePlayerController_C'; }, K2_GetPawn() { return W.held(); },
    get PlayerState() { return ps; }, get PlayerCameraManager() { return cam; }, GetControlRotation() { throw new TypeError(REFUSE_PC); },
    SetControlRotation(r) { W.aid.rotation++; ctl.Pitch = r.Pitch; ctl.Yaw = r.Yaw + opt.aimErrorDeg; }, IsInputKeyDown() { return false; }, HasAuthority() { return W.pcRole === 3; }};
  Object.defineProperty(pc, 'Role', {get() { return W.pcRole; }, set(v) { W.roleWrite(v); }});
  const menuPC = {toString() { return 'PlayerControllerForMenu_C_0'; }}, menuGM = {toString() { return 'BP_MenuGameMode_C_0'; }, GetMatchState() { return 'InProgress'; }};
  const ZONE = function JSBombTargetZone() {}, BOMBC = function JSBombEquippable() {}, START = {cls: 'start'};
  const starts = [{StartingSpawnTeam: 0, SpawnTeam: 0, K2_GetActorLocation: () => ({X: -3000, Y: 0, Z: 0})}];
  const LibGameplay = {GetCurrentLevelName: () => W.level, GetPlayerController: () => W.level === 'MainMenu' ? menuPC : pc, GetGameMode: () => W.level === 'MainMenu' ? menuGM : gm,
    GetGameState: () => gs, GetAllActorsOfClass: (w, c) => ({OutActors: c === ZONE ? W.sites : c === BOMBC ? [W.bomb] : c === START ? starts : []}),
    OpenLevel: (w, level, absolute, options) => { W.travel = {level, options}; }};
  W.globals = {GWorld: {world: 'menu'}, LibGameplay, LibJavascript: {GetNetMode: () => 0}, LibFixedTick: {GetCurrentFrame: () => Math.floor(W.t / 16)},
    LibMath: {FindLookAtRotation(a, b) { const dx = b.X - a.X, dy = b.Y - a.Y, dz = b.Z - a.Z; return {Pitch: Math.atan2(dz, Math.hypot(dx, dy)) * 180 / Math.PI, Yaw: Math.atan2(dy, dx) * 180 / Math.PI, Roll: 0}; }},
    LibSystem: {GetActorBounds(s) { return {Origin: s.K2_GetActorLocation(), BoxExtent: {X: s.ext[0], Y: s.ext[1], Z: s.ext[2]}}; }},
    UMTInputBlueprintFunctionLibrary: {[INPUT]: W.input, [AXIS]: W.axisFn},
    UKismetSystemLibrary: {ExecuteConsoleCommand: () => { if (W.failShot) throw new Error('the stand-in refuses this picture'); W.pictures++; }},
    FKey: class { constructor() { this.KeyName = ''; } }, FVector: class { constructor() { this.X = 0; this.Y = 0; this.Z = 0; } }, FRotator: class { constructor() { this.Pitch = 0; this.Yaw = 0; this.Roll = 0; } },
    ASpectreWeapon: {Cast: o => o && o.isWeapon ? o : null}, ASpectreAIController: {Cast: o => o && o.isAI ? o : null}, USpectreFunctionLibrary: {GetAllControllers: () => [pc, bot]},
    ASpectreTeamStart: {StaticClass: START}, JS_BombTargetZone: ZONE, JS_BombEquippable: BOMBC, UClass: {Load: () => null},
    setTimeout: W.setTimeout, setInterval: W.setInterval, clearTimeout: W.clear, clearInterval: W.clear, Date: {now: () => 1.8e12 + W.t}};
  W.load = ctx => { W.level = 'Greenbelt_P'; ctx.GWorld = {world: 'map'}; const o = (W.travel && W.travel.options) || ''; gm.OptionsString = o;
    const asked = /MaxRoundsPerRole=99/.test(o) && /MaxRoundsPerMatch=99/.test(o) && opt.roundsOption;
    gm.MaxRoundsPerRole = asked ? 99 : 1; gm.MaxRoundsPerMatch = asked ? 99 : 2; gs.MaxRoundsPerRole = gm.MaxRoundsPerRole; gs.MaxRoundsPerMatch = gm.MaxRoundsPerMatch;
    W.newBodies(); };
  W.admit = () => { gm.MaxBots = 1; gm.MinPlayers = 1; W.startAt = W.t + 3000; };
  W.set = o => { W.match = o.match || 'InProgress'; W.round = o.round || 0; W.state = o.state; W.remainingOverride = o.remaining !== undefined ? o.remaining : null;
    W.score = (o.score || [0, 0]).slice(); W.forceWinner = o.winner !== undefined ? o.winner : null; };
  return W;
}
const compiled = new Map();
function makeContext(W) { const ctx = Object.assign({}, W.globals); ctx.global = ctx; vm.createContext(ctx); return ctx; }
function runScript(ctx, text, word) { let s = compiled.get(text); if (!s) { s = new vm.Script(text); compiled.set(text, s); } ctx.scriptStageWord = word; return String(s.runInContext(ctx)); }
const parse = s => { try { return JSON.parse(s); } catch (e) { return {unparsed: String(s).slice(0, 200)}; } };

// ---------------------------------------------------------------- the stand-in of the runner's match stages
const STUB_BRIDGE = {recoverylocal: 'Recovery configured=1 (stand-in)', localpresentation: 'Local presentation groups=3 (stand-in)', restoreweapons: 'Original weapon initialization enabled (stand-in)'};
function stub(W, file, word) {
  if (file === 'mod/candidate/match-admission-2.js') { const before = W.gm.MaxBots; W.admit(); return {admitted: true, maxBotsBefore: before, maxBotsRead: W.gm.MaxBots, maxBotsAsked: 1, errors: []}; }
  if (file === 'mod/candidate/match-bots.js') {
    const round = {round: W.round, state: W.state};
    if (/^stop/.test(word)) { if (W.match !== 'InProgress' || (W.state !== 3 && W.state !== 4)) return {word, round, stopped: [], refused: 'not round state 3 or 4'};
      const before = W.botRunning; W.botRunning = false; return {word, round, stopped: [{controller: 'BP_SpectreAIController_C_0', before, after: W.botRunning}]}; }
    return {word, round, bots: [{controller: 'BP_SpectreAIController_C_0', running: W.botRunning, place: JSON.stringify([W.enemy.loc.X, W.enemy.loc.Y, W.enemy.loc.Z])}]};
  }
  if (file === 'mod/candidate/match-input-focus.js' || file === 'mod/candidate/match-native-local.js') return {configured: true};
  if (file === 'mod/candidate/match-input-preferences.js') return {installed: true};
  return {failed: true, errors: ['the stand-in has no stub for ' + file]};
}
const stamp = t => { const s = 10 * 3600 + 56 * 60 + t / 1000; const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return '[' + [h, m].map(v => String(v).padStart(2, '0')).join(':') + ':' + x.toFixed(3).padStart(6, '0') + ']'; };
function simulate(T, opt, ro) {
  ro = ro || {};
  const W = makeWorld(opt), ctx = makeContext(W), tag = 'matchplay2b';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'matchplay2b-test-'));
  const tr = [], say = s => tr.push(stamp(W.t) + ' ' + s);
  const save = (name, text) => fs.writeFileSync(path.join(dir, 'feel-' + tag + '-' + name + '.json'), text);
  const replies = [];
  say('session matchplay2b starting: build v82, stages ; 23 saved settings files copied');
  let n = 0;
  const probe = word => { const r = runScript(ctx, T.probe, word); W.advance(600); return r; };
  n++; save('script-' + n + '-match-play-2b-facts', probe('facts'));
  n++; const trv = probe(TRAVEL); save('script-' + n + '-match-play-2b-' + TRAVEL, trv);
  W.load(ctx); W.advance(2000);
  const ready = probe('state'); fs.writeFileSync(path.join(dir, 'feel-' + tag + '-match-ready.json'), ready);
  if (/"ready":1/.test(ready)) say('match: the new world answered ready 5 s after the travel, on try 1');
  let skipTo = '', stopped = false, bridgeN = 0;
  for (const stage of STAGES) {
    if (skipTo) { if (stage === 'mark:' + skipTo) { say('match stages: mark ' + skipTo + ' reached; the stages after it run'); skipTo = ''; } else say("match stages: skipped '" + stage + "' (skip to mark " + skipTo + ')'); continue; }
    if (stage.startsWith('mark:')) { say('match stages: mark ' + stage.slice(5)); continue; }
    const parts = stage.split(':'); let last = '';
    if (stage.startsWith('script:')) {
      n++; const base = path.basename(parts[1], '.js'), word = parts[2] || '', name = 'script-' + n + '-' + base + (word ? '-' + word : '');
      if (stage.startsWith(SHOT) && ro.shotFail === stage) W.failShot = true;
      let reply = parts[1] === FILES.probe ? runScript(ctx, T.probe, word) : parts[1] === FILES.shot ? runScript(ctx, T.shot, word) : JSON.stringify(stub(W, parts[1], word));
      W.failShot = false; W.advance(600);
      if (ro.failStage === stage) reply = JSON.stringify({word, errors: ['a planted throw'], failed: true});
      last = reply; if (ro.dropStage !== stage) save(name, reply); replies.push([stage, parse(reply)]);
      say('script ' + parts[1] + ' answered: ' + reply.slice(0, 300));
      if (parts[3]) W.advance(1000 * +parts[3]);
    } else if (stage.startsWith('bridge:')) {
      bridgeN++; fs.writeFileSync(path.join(dir, 'feel-' + tag + '-bridge-' + bridgeN + '-' + parts[1] + '.txt'), STUB_BRIDGE[parts[1]] + '\n'); W.advance(3000);
      say("bridge '" + parts[1] + "' (bridge stage " + bridgeN + '): ' + STUB_BRIDGE[parts[1]]);
    } else if (stage.startsWith('wait:')) W.advance(1000 * +parts[1]);
    else if (stage.startsWith('until:')) {
      const word = parts[2], limit = 1000 * +parts[3], from = W.t; let reply = '';
      do { reply = runScript(ctx, T.probe, word); W.advance(600); if (/"done":true/.test(reply)) break; W.advance(1000); } while (W.t - from < limit);
      n++; if (ro.failStage === stage) reply = JSON.stringify({word, errors: ['a planted throw'], failed: true});
      last = reply; if (ro.dropStage !== stage) save('script-' + n + '-match-play-2b-' + word, reply); replies.push([stage, parse(reply)]);
      say("until '" + word + "': " + (/"done":true/.test(reply) ? 'done' : 'NOT DONE') + ': ' + reply.slice(0, 300));
    }
    if (/"late":true/.test(last)) { say("match stages: '" + stage + "' answered late (the round is near its end or over); the stages after it are not run"); stopped = true; break; }
    const m = /"skip-to":"([a-z0-9-]+)"/.exec(last); if (m) { skipTo = m[1]; say("match stages: '" + stage + "' asks to skip to the mark " + skipTo); }
  }
  if (!stopped) { if (skipTo) say('match stages: the mark ' + skipTo + ' never came: every stage after the ask was skipped'); else say('match stages: all run'); }
  say('game exit code 0xFFFFFFFF at 11:00:05 (closed by this runner)');
  say('pictures: ' + W.pictures + ' moved to logs as shot-matchplay2b-001 to shot-matchplay2b-' + String(W.pictures).padStart(3, '0') + ' (stand-in)');
  say('saved settings unchanged'); say('saved settings: no new file in Saved\\Config\\WindowsClient or Saved\\SaveGames'); say('runner finished');
  const w = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  w('hands-off-' + tag + '.txt', tr.join('\n') + '\n');
  w('launcher-' + tag + '.txt', 'Spectre Merged: selected build v82.\n');
  w('range-bridge-' + tag + '.txt', '[1/1] Match world accepted=Greenbelt_P package=/Game/Maps/Production/Greenbelt/Greenbelt_P candidates=21 with match controller=1\n');
  w('series-' + tag + '.txt', ['===== series started =====', 'the 12 files the session depends on have the hashes this command was made for',
    'build v82 is registered and its DLL is the one made for the match sessions (3AD304866183)', 'session patch applied to tools\\run-hands-off-session.ps1',
    'session patch taken out; tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 are byte for byte as before the session',
    'saved settings files are byte for byte as before the run', 'mod\\candidate holds the same files as before the session (names, sizes and SHA-256)', 'series finished'].join('\r\n') + '\r\n');
  w(tag + '-database-before.txt', 'database folder before the run: newest 2026-12-12T10:00:00.0000000Z (\\base\\pg_stat), 1000 files\r\n');
  w(tag + '-database-after.txt', 'database folder after the run: newest 2026-12-12T10:00:00.0000000Z (\\base\\pg_stat), 1000 files\r\n');
  return {W, ctx, dir, tr: tr.join('\n'), replies, stopped};
}
function readFolder(T, dir) {
  let file = path.join(root, FILES.reader);
  if (T.reader !== ORIGINAL.reader) { file = path.join(dir, 'reader-variant.py'); fs.writeFileSync(file, T.reader); }
  const r = cp.spawnSync(PY, ['-B', file, 'matchplay2b', '--logs', dir], {encoding: 'utf8', env: Object.assign({}, process.env, {PYTHONIOENCODING: 'utf-8'})});
  const out = (r.stdout || '') + (r.stderr || '');
  const a = /^ANSWER (complete|INCOMPLETE)/m.exec(out), parts = {}, pm = /^PARTS (.*?) \(/m.exec(out);
  if (pm) for (const kv of pm[1].split(' ')) { const [k, v] = kv.split('='); parts[k] = v; }
  return {status: r.status, out, answer: a ? a[1] : null, parts};
}
function prepare(T, opt, checkState) {
  const W = makeWorld(opt), ctx = makeContext(W);
  const call = w => { const s = runScript(ctx, T.probe, w); W.advance(600); return parse(s); };
  call('facts'); const tr = call(TRAVEL); W.load(ctx); W.advance(1000);
  call('wait-read'); const fw = call('forms-wait'); const g = call('goal-99'); W.admit();
  const want = checkState || 3;
  for (let i = 0; i < 2000 && !(W.match === 'InProgress' && W.state === want); i++) W.advance(100);
  call('facts-f1'); const rc = call('rounds-check'); call('bodies-s1'); const fp = call('forms-pawn');
  return {W, ctx, call, g, rc, tr, fw, fp};
}

// ---------------------------------------------------------------- the checks
const STOP = {stop: true};
function runChecks(T, stopEarly) {
  const results = []; let failed = 0; const temp = [];
  const check = (name, ok, detail) => { results.push([name, !!ok, ok ? '' : String(detail === undefined ? '' : (typeof detail === 'string' ? detail : JSON.stringify(detail))).slice(0, 300)]); if (!ok) { failed++; if (stopEarly) throw STOP; } };
  const sims = {};
  const sim = (key, opt, ro) => { if (!sims[key]) { const s = simulate(T, opt, ro); s.read = readFolder(T, s.dir); temp.push(s.dir); sims[key] = s; } return sims[key]; };
  const reply = (s, stage) => { const r = s.replies.find(x => x[0] === stage); return r ? r[1] : null; };
  try {
    // -- the refusals the stand-in must make, and that the probe never relies on them
    { const W = makeWorld({});
      let e1 = ''; try { W.pc.GetControlRotation(); } catch (e) { e1 = String(e); } check('stand-in refuses pc.GetControlRotation', e1.includes(REFUSE_PC), e1);
      W.newBodies(); let e2 = ''; try { W.cam.GetCameraRotation(); } catch (e) { e2 = String(e); } check('stand-in refuses the camera manager GetCameraRotation', e2.includes(REFUSE_CAM), e2);
      let e3 = ''; try { W.gs.OnRoundStateChanged.Add(() => 0, {}); } catch (e) { e3 = String(e); } check('stand-in refuses a two-argument delegate Add with a closure', e3.includes(CLOSURE), e3);
      let e4 = ''; try { W.gs.OnRoundStateChanged.Add(() => 0); } catch (e) { e4 = String(e); } check('stand-in takes the one-argument Add', e4 === '', e4);
      const code = T.probe.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
      check('the probe adds no delegate', !/\.Add\(/.test(code));
      check('the probe never calls GetCameraRotation or GetCameraLocation', !/GetCamera(Rotation|Location)\(/.test(code));
      check('the probe never calls the controller\'s GetControlRotation', !/\bpc\.GetControlRotation\(/.test(code));
      check('the probe never opens a menu, a store or the puck', !/buy|sponsor|store|puck|SaveIfDirty|ExecuteConsoleCommand/i.test(code.replace(/restore|IsBuyPhaseActive|buyPhase|buy phase/gi, '')));
    }
    // -- the late rule, read directly (terms.md, "The late rule")
    { const {W, call, rc, g, fw, fp} = prepare(T, {});
      check('forms-wait: every new read form answers in the stand-in', fw.formsRefused && fw.formsRefused.length === 0, fw);
      check('goal-99 holds on both objects (by the struct form where the field form does not stick)', g.held === true && g.goal.objects.mode.struct && g.goal.objects.mode.struct.ok, g.goal);
      check('forms-pawn: the pawn control rotation answers', fp.forms && fp.forms['pawn-control-rotation'].ok === true, fp.forms);
      check('rounds-check: honoured in the stand-in with the options and the stand-in', rc.honoured === true, rc.why);
      W.frozen = true;
      const late = (o, w) => { W.set(o); return call(w || 'facts-l'); };
      let r = late({state: 4, remaining: 60}); check('round 0 combat with time left is not late', r.late === false, r.lateWhy);
      r = late({state: 4, remaining: 14}); check('round 0 combat with under 15 s and no plant is late', r.late === true, r);
      r = late({state: 5}); check('round 0 state 5 while honoured is not late', r.late === false, r.lateWhy);
      r = late({match: 'WaitingPostMatch', state: 5}); check('a match state other than InProgress is late', r.late === true && /InProgress/.test(r.lateWhy), r.lateWhy);
      r = late({round: 1, state: 1}); check('round 1 before its preparation (state 1) is not late when honoured', r.late === false, r.lateWhy);
      r = late({round: 1, state: 3}); check('round 1 preparation is not late when honoured', r.late === false, r.lateWhy);
      r = late({round: 1, state: 4, remaining: 110}); check('round 1 combat with 110 s left is not late', r.late === false, r.lateWhy);
      r = late({round: 1, state: 4, remaining: 90}); check('round 1 combat with 90 s left is late', r.late === true, r.lateWhy);
      r = late({round: 1, state: 5}); check('round 1 state 5 is late', r.late === true, r.lateWhy);
      r = late({round: 2, state: 3}); check('round 2 is late', r.late === true && /round 0 or round 1/.test(r.lateWhy), r.lateWhy);
      r = late({round: 1, state: 3, score: [2, 0]}); check('a team with 2 points is late', r.late === true && /points/.test(r.lateWhy), r.lateWhy);
      r = late({state: 4, remaining: 60, score: [1, 0], winner: 0}); check('a match winner named is late', r.late === true && /winner/.test(r.lateWhy), r.lateWhy);
    }
    { const {W, call, rc} = prepare(T, {roundsOption: false}); W.frozen = true;
      check('rounds-check: not honoured when the many-round options are not taken', rc.honoured === false && rc.why.some(x => /MaxRoundsPerMatch/.test(x)), rc.why);
      W.set({state: 5}); let r = call('facts-a'); check('round 0 state 5 while NOT honoured is late', r.late === true && /state 5/.test(r.lateWhy), r.lateWhy);
      W.set({state: 4, remaining: 60}); r = call('facts-b'); check('after a state 5 seen while not honoured, round 0 combat is late', r.late === true, r.lateWhy);
      W.set({round: 1, state: 3}); r = call('facts-c'); check('round 1 while not honoured is late', r.late === true && /not honoured/.test(r.lateWhy), r.lateWhy);
    }
    { const {W, call} = prepare(T, {roundsOption: false}); W.frozen = true;
      W.set({state: 4, remaining: 60}); W.plant(W.sites[0], W.held());
      let r = call('facts-p0'); check('a plant just seen (not honoured) is not late', r.late === false, r.lateWhy);
      W.advance(20000); r = call('facts-p1'); check('20 s after the plant with 30 s of fuse (not honoured) is not late', r.late === false, r.lateWhy);
      W.advance(8000); r = call('facts-p2'); check('29 s after the plant (not honoured) is late', r.late === true && /after the plant/.test(r.lateWhy), r.lateWhy);
    }
    { const {W, call} = prepare(T, {roundsOption: false}); W.frozen = true;
      W.set({state: 4, remaining: 60}); W.plant(W.sites[0], W.held()); W.fuseOverride = 19;
      const r = call('facts-f'); check('a fuse under 20 s (not honoured) is late', r.late === true && /fuse|less than 20/.test(r.lateWhy), r.lateWhy);
    }
    { const {W, call} = prepare(T, {}); W.frozen = true;
      W.set({state: 4, remaining: 60}); W.plant(W.sites[0], W.held()); W.advance(40000); W.fuseOverride = 5;
      const r = call('facts-h'); check('honoured: 40 s after the plant with 5 s of fuse is not late (the fuse may run out)', r.late === false, r.lateWhy);
    }
    { const {rc} = prepare(T, {startScore: [1, 0]});
      check('rounds-check: not honoured when a score is not 0', rc.honoured === false && rc.why.some(x => /scores/.test(x)), rc.why);
    }
    // (checker) the other rounds-check conditions, round 0 outside states 3 to 5, and the gate without a plant
    { const {rc} = prepare(T, {}, 4);
      check('rounds-check: not honoured when read after the combat began', rc.honoured === false && rc.why.some(x => /after the combat began/.test(x)), rc.why);
    }
    { const {rc} = prepare(T, {startWinner: 0});
      check('rounds-check: not honoured when a match winner is named', rc.honoured === false && rc.why.some(x => /winner/.test(x)), rc.why);
    }
    { const {W, call, rc} = prepare(T, {}); W.frozen = true;
      W.set({state: 4, remaining: 60}); const gr = call('gate-rounds');
      check('gate-rounds: honoured but no plant skips R', rc.honoured === true && gr['skip-to'] === 'r-end' && /no plant/.test(gr.skipWhy), gr);
      W.set({state: 6}); const r = call('facts-s6'); check('round 0 in a state other than 3, 4 or 5 is late', r.late === true && /state 3 or 4/.test(r.lateWhy), r.lateWhy);
    }
    // -- the stillness check and letting go of inputs
    { const {W, ctx, call} = prepare(T, {}); W.advance(41000);
      const s = parse(runScript(ctx, T.probe, 'turn-s')); W.advance(200); W.ctl.Yaw += 5; W.advance(3500);
      const r = call('result-turn-s');
      check('a trial stops when the view moved before it began', s.started === true && r.record && r.record.stopReason === 'player-active-before-start', r.record && r.record.stopReason);
      check('nothing is held after a stopped trial', W.pressed.size === 0, [...W.pressed]);
    }
    // -- the session patch's filters and the command
    { const m = /\$matchStage -notmatch '([^']+)'/.exec(PATCH.split('\n').filter(l => l.startsWith('+')).join('\n'));
      check('the session patch holds the stage filter', !!m);
      const re = new RegExp(m[1], 'i');
      check('every stage of the command passes the session patch filter', STAGES.every(s => re.test(s)), STAGES.filter(s => !re.test(s)));
      for (const bad of ['bridge:meshes', 'until:mod/probe/match-play.js:round3:150', 'script:mod/probe/screen-shot.js:follow-x', 'script:mod/candidate/three-body-store.js:open',
        'script:mod/candidate/configure-local-range.js', 'until:mod/probe/match-play-2b.js:round5:7000', 'wait:100'])
        check('the patch filter refuses ' + bad, !re.test(bad));
      const probeRe = /\$MatchProbe -notmatch '([^']+)'/.exec(PATCH); const pr = new RegExp(probeRe[1], 'i');
      check('-MatchProbe takes mod/probe/match-play-2b.js and refuses another', pr.test('mod/probe/match-play-2b.js') && !pr.test('mod/probe/match-play-3.js'));
      check('the travel word is travel-rounds99-Greenbelt_P', TRAVEL === 'travel-rounds99-Greenbelt_P' && /-rounds99-\[A-Za-z\]\+_P/.test(PATCH));
      check('every line of the command is under 8000 characters', CMD.split(/\r?\n/).every(l => l.length < 8000));
      check('the command holds no machine path', !new RegExp('[A-Za-z]:' + '\\\\' + 'Users|' + '\\\\' + 'Users' + '\\\\').test(CMD + PATCH));
      check('the stage list never names a menu, a store, the puck or a role step', !STAGES.some(s => /buy|sponsor|puck|match-role|configure-local-range|three-body/.test(s)));
    }
    // -- the whole session in the stand-in, read by the reader
    { const s = sim('main', {}); if (process.env.MATCHPLAY2_SHOW) console.log(s.read.out + '\n' + s.tr);
      check('main: the reader answers complete with exit 0', s.read.answer === 'complete' && s.read.status === 0, s.read.out.split('\n').filter(l => l.startsWith('!!')).join(' | ') || s.read.out.slice(-600));
      check('main: every part is r', Object.keys(s.read.parts).length === 17 && Object.values(s.read.parts).every(v => v === 'r'), s.read.parts);
      check('main: all stages ran', /match stages: all run/.test(s.tr));
      check('main: no reply threw', s.replies.every(([, r]) => r.failed !== true), s.replies.filter(([, r]) => r.failed).map(x => x[0]));
      check('main: no reply met a refused form', s.replies.every(([, r]) => !/not defined on type|Closures inherit/.test(JSON.stringify(r.errors || []))), s.replies.map(([, r]) => r.errors).filter(e => e && e.length).slice(0, 3));
      const v = reply(s, P + 'view-v0');
      check('main: the view reads its control rotation from the pawn', v && Array.isArray(v.view.control) && v.view.control.every(x => typeof x === 'number'), v && v.view);
      check('main: the camera rotation reads', v && Array.isArray(v.view.camera), v && v.view);
      const d = v && v.view.item ? Math.hypot(v.view.item[0] - 38.3, v.view.item[1] - 17.1, v.view.item[2] + 26.3) : 99;
      check('main: the item before any cure sits where the stand-in puts it (low)', d < 1, v && v.view.item);
      const c250 = reply(s, U + 'result-cure-250:25'), c1000 = reply(s, U + 'result-cure-1000:25');
      check('main: cure-250 does not hold (the item drops back)', c250 && c250.record.judge.holds === false && c250.record.judge.decided === true, c250 && c250.record.judge);
      check('main: cure-1000 holds', c1000 && c1000.record.judge.holds === true, c1000 && c1000.record.judge);
      check('main: the cure after the one that held is skipped', /skipped 'script:mod\/probe\/match-play-2b\.js:cure-1000-equip:1'/.test(s.tr));
      check('main: the cure pictures were taken by the probe', c1000 && c1000.record.pictures.length === 3 && c1000.record.pictures.every(p => p[1] === true), c1000 && c1000.record.pictures);
      const e = reply(s, U + 'result-shoot-3:8');
      check('main: the aim read back from the pawn within 1 degree', e && e.record.aimRead && e.record.aimRead.angleControl <= 1, e && e.record.aimRead);
      check('main: three shots read, a hit registered', e && e.record.shots.length === 3 && e.record.hit === true && e.record.reading === 'a hit registered', e && e.record);
      const pb = reply(s, U + 'result-bomb-walk:10'), sw = reply(s, U + 'result-site-walk:8'), pl = reply(s, U + 'result-plant:14');
      check('main: the bomb carried by walking onto it', pb && pb.record.carried === true && pb.record.how === 'by walking onto it', pb && pb.record);
      check('main: site A entered by walking', sw && sw.record.how === 'by walking in', sw && sw.record.how);
      check('main: planted', pl && pl.record.planted === true, pl && pl.record.why);
      const bw = reply(s, U + 'result-bots-watch:14');
      check('main: the watch saw a bot brain running after the plant', bw && bw.record.anyRunning === true, bw && bw.record);
      check('main: the bots stopped again after the plant', !!reply(s, 'script:mod/candidate/match-bots.js:stop-p1'));
      const a5 = reply(s, P + 'after5');
      check('main: round 0 ended by the fuse with the attackers scoring', a5 && a5.exploded === true && a5.scores.t0 === 1 && a5.reason === 3, a5);
      const rb = reply(s, P + 'r1-read-b');
      check('main: round 1 read with three new bodies at Role 3', rb && rb.count === 3 && rb.newBodies === 3 && rb.rolesAll3 === true, rb && {count: rb.count, newBodies: rb.newBodies, roles: rb.roles});
      check('main: the view read again in round 1', !!reply(s, U + 'result-turn-r1:6'));
      const z = reply(s, P + 'end');
      check('main: every test aid is named', z && z.testAidsUsed.length === s.W.aid.teleport + s.W.aid.rotation && z.testAidsUsed.every(a => /^test-aid /.test(a[1])), z && {aids: z.testAidsUsed.length, calls: s.W.aid});
      check('main: no input is held at the end', s.W.pressed.size === 0, [...s.W.pressed]);
      check('main: the controller and the bodies read Role 3 at the end', s.W.pcRole === 3 && s.W.bodies.every(b => b.Role === 3));
      check('main: only the named inputs were pressed', s.W.inputLog.every(x => ALLOWED_INPUTS.includes(x[1])), [...new Set(s.W.inputLog.map(x => x[1]))]);
      check('main: no timer of the probe threw', s.W.errors.length === 0, s.W.errors.slice(0, 3));
      check('main: no reply before the end answered late', s.replies.every(([, r]) => r.late !== true), s.replies.filter(([, r]) => r.late).map(x => x[0]));
      // (checker) the cure that held really turned (by the Turn axis, no aid) and walked
      check('main: cure-1000 turned by the Turn axis and walked', c1000 && c1000.record.turnedBy >= 1 && !c1000.record.fallback && c1000.record.walked >= 50, c1000 && [c1000.record.turnedBy, c1000.record.fallback, c1000.record.walked]);
      // (checker) the reader on copies of this good folder, each with one thing wrong: never complete
      const wrong = (label, edit) => {
        const d = fs.mkdtempSync(path.join(os.tmpdir(), 'matchplay2b-wrong-')); temp.push(d);
        for (const f of fs.readdirSync(s.dir)) fs.copyFileSync(path.join(s.dir, f), path.join(d, f));
        edit(d); const r = readFolder(T, d);
        check('wrong folder (' + label + '): INCOMPLETE, exit 1', r.answer === 'INCOMPLETE' && r.status === 1, r.out.split('\n').filter(l => l.startsWith('!!')).join(' | ') || r.out.slice(-300));
      };
      const edit = (d, pattern, fn) => { const f = fs.readdirSync(d).find(x => pattern.test(x)); if (!f) throw new Error('no file ' + pattern); const p = path.join(d, f); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
      const T_ = /^hands-off-matchplay2b\.txt$/;
      wrong('not closed by the runner', d => edit(d, T_, t => t.replace('closed by this runner', 'ended by itself')));
      wrong('saved settings changed', d => edit(d, T_, t => t.replace('saved settings unchanged', 'saved settings changed by this run and restored: GameUserSettings.ini')));
      wrong('a series line missing', d => edit(d, /^series-matchplay2b\.txt$/, t => t.replace(/mod\\candidate holds the same files[^\r\n]*/, 'x')));
      wrong('the travel without MaxRoundsPerMatch', d => edit(d, /-match-play-2b-travel-rounds99-Greenbelt_P\.json$/, t => t.split('?MaxRoundsPerMatch=99').join('')));
      wrong('an extra bridge file', d => fs.writeFileSync(path.join(d, 'feel-matchplay2b-bridge-7-meshes.txt'), 'x\n'));
      wrong('an until not done', d => edit(d, /-match-play-2b-result-shoot-3\.json$/, t => t.replace('"done":true', '"done":false')));
      wrong('the cure verdict edited', d => edit(d, /-match-play-2b-result-cure-1000\.json$/, t => t.split('"holds":true').join('"holds":false')));
      wrong('round 1 state 5 in a reply', d => edit(d, /-match-play-2b-facts-r1\.json$/, t => t.replace(/"round":\{"match":"InProgress","state":[0-9]+,"round":1/, '"round":{"match":"InProgress","state":5,"round":1')));
      wrong('one picture more than taken', d => edit(d, T_, t => t.replace(/pictures: ([0-9]+) moved/, (m, n) => 'pictures: ' + (+n + 1) + ' moved')));
      wrong('a start-up step not configured', d => edit(d, /-match-input-focus\.json$/, t => t.replace('"configured":true', '"configured":false')));
      check('main: no trial\'s timers threw', s.replies.every(([, r]) => !(r.record && r.record.errors && r.record.errors.length)), s.replies.filter(([, r]) => r.record && r.record.errors && r.record.errors.length).map(x => [x[0], x[1].record.errors]));
      wrong('a trial\'s timer threw', d => edit(d, /-match-play-2b-result-cure-1000\.json$/, t => t.replace(/("record":\{[^]*?"errors":)\[\]/, '$1["TypeError: a planted throw"]')));
    }
    { const s = sim('cap', {cureNeedsEquip: true, pistolBackMs: 3000}); const c = reply(s, U + 'result-cure-1000-equip:25');
      check('equip cap: the reference is read while Role 2 stands when the cap comes under 1000 ms after the pistol', c && c.record.reference && c.record.reference.roles.pcRole === 2 && /4000 ms cap/.test(c.record.backWhy) && c.record.backAt - c.record.r2At <= 4100, c && [c.record.backWhy, c.record.r2At, c.record.backAt, c.record.reference && c.record.reference.roles]);
    }
    { const s = sim('nopistol', {cureNeedsEquip: true, pistolBackMs: null}); const c = reply(s, U + 'result-cure-1000-equip:25');
      check('equip cap: the pistol never back, the roles back at 4000 ms, no reference, no hold', c && /did not end/.test(c.record.backWhy) && c.record.backAt - c.record.r2At <= 4100 && !c.record.reference && c.record.judge.holds === false && c.record.restored === true, c && [c.record.backWhy, c.record.r2At, c.record.backAt]);
    }
    { const s = sim('revertothers', {roleRevertOthers: true}); const c = reply(s, U + 'result-cure-1000:25');
      check('a body other than the held one stays at Role 2: no hold', c && c.record.judge.holds === false && c.record.judge.rolesBack === false, c && c.record.judge);
    }
    { const s = sim('nothonoured', {roundsOption: false});
      check('not honoured: complete, R skipped by its rule', s.read.answer === 'complete' && s.read.parts.R === 's', [s.read.parts, s.read.out.split('\n').filter(l => l.startsWith('!!'))]);
      check('not honoured: the fuse is never waited for', !s.replies.some(([st]) => st.startsWith(U + 'round5')));
      check('not honoured: the end ran before the late rule', !!reply(s, P + 'end'));
    }
    { const s = sim('fieldform', {structCopy: false}); const g = reply(s, P + 'goal-99');
      check('field form sticks: goal-99 holds by the field form, the struct form untried', g && g.held === true && !g.goal.objects.mode.struct, g && g.goal);
    }
    { const s = sim('structrefused', {structRefused: true}); const g = reply(s, P + 'goal-99');
      check('no form holds: goal-99 says so, R skipped, complete', g && g.held === false && s.read.parts.R === 's' && s.read.answer === 'complete', [g && g.goal, s.read.parts]);
    }
    { const s = sim('drift', {drift: 1});
      check('drift: no cure holds, all three tried, complete', s.read.answer === 'complete' && /C: the first cure that held: none/.test(s.read.out) && !!reply(s, U + 'result-cure-1000-equip:25'), s.read.out.split('\n').filter(l => /^\S* *C /.test(l.trim()) || l.startsWith('!!')));
    }
    { const s = sim('equip', {cureNeedsEquip: true}); const c = reply(s, U + 'result-cure-1000-equip:25');
      check('equip: only the re-equip cure holds, pressed while Role 2 stood', c && c.record.judge.holds === true && s.W.equipInRole2 === true && c.record.inputs.some(x => x[1] === 'MeleeWeapon') && c.record.inputs.some(x => x[1] === 'SecondaryWeapon'), c && c.record.judge);
    }
    { const s = sim('quick', {cureNeedsMs: 200});
      check('quick: cure-250 holds, the others are skipped', reply(s, U + 'result-cure-250:25').record.judge.holds === true && !reply(s, P + 'cure-1000:1'));
    }
    { const s = sim('noeffect', {role2NoEffect: true}); const c = reply(s, U + 'result-cure-250:25');
      check('Role 2 moves nothing: the verdict is "not decided"', c && c.record.judge.decided === false && c.record.judge.holds === false && /not decided/.test(c.record.judge.verdict), c && c.record.judge);
    }
    { const s = sim('revert', {roleRevert: true}); const c = reply(s, U + 'result-cure-1000:25');
      check('roles do not stay 3: no hold', c && c.record.judge.holds === false && c.record.judge.rolesBack === false, c && c.record.judge);
    }
    { const s = sim('nohits', {hitsRegister: false}); const e = reply(s, U + 'result-shoot-3:8');
      check('no hits with the aim within 1 degree: "hits do not register on a map"', e && e.record.reading === 'hits do not register on a map', e && e.record.reading);
    }
    { const s = sim('aimoff', {hitsRegister: false, aimErrorDeg: 5}); const e = reply(s, U + 'result-shoot-3:8');
      check('no hits with the aim 5 degrees off: nothing concluded', e && /nothing is concluded/.test(e.record.reading), e && [e.record.reading, e.record.aimRead]);
    }
    { const s = sim('deadturn', {turnAxisWorks: false}); const t = reply(s, U + 'result-turn-v0:6');
      check('a dead Turn axis: the test aid turns the view and is named', t && t.record.fallback && t.record.testAids.some(a => /turned 10 degrees/.test(a)), t && t.record.testAids);
    }
    { const s = sim('blocked', {walkBlocked: true}); const pb = reply(s, U + 'result-bomb-walk:10'), sw = reply(s, U + 'result-site-walk:8');
      check('walking blocked: the placements are the fallback and are named', pb && pb.record.how === 'by standing on it after the placement' && sw && /placed inside/.test(sw.record.how) && reply(s, U + 'result-plant:14').record.planted === true, [pb && pb.record.how, sw && sw.record.how]);
    }
    { const s = sim('quietbots', {botsRestartAfterPlantMs: null});
      check('no brain runs after the plant: the second stop is skipped, complete', !reply(s, 'script:mod/candidate/match-bots.js:stop-p1') && s.read.answer === 'complete', s.read.parts);
    }
    // -- the reader on wrong folders
    { const s = sim('threw', {}, {failStage: P + 'view-v0'});
      check('a stage that threw: INCOMPLETE, its part x, exit 1', s.read.answer === 'INCOMPLETE' && s.read.parts.V === 'x' && s.read.status === 1, s.read.parts);
    }
    { const s = sim('missing', {}, {dropStage: U + 'result-shoot-3:8'});
      check('a reply missing: INCOMPLETE, its part x', s.read.answer === 'INCOMPLETE' && s.read.parts.E === 'x', s.read.parts);
    }
    { const s = sim('picture', {}, {shotFail: SHOT + 'e-shot'});
      check('a picture not taken: INCOMPLETE, its part x', s.read.answer === 'INCOMPLETE' && s.read.parts.E === 'x', s.read.parts);
    }
    { const s = sim('state5', {roundsOption: false, forceState5AtCombatMs: 15000});
      check('state 5 while not honoured: the list stops at once', s.stopped === true && /answered late/.test(s.tr), s.tr.split('\n').slice(-8).join(' | '));
      const after = STAGES.indexOf(s.replies[s.replies.length - 1][0]) + 1;
      check('state 5 while not honoured: no stage after the late one ran', after > 0 && !s.replies.some(([st]) => STAGES.indexOf(st) >= after));
      check('state 5 while not honoured: INCOMPLETE, the state 5 line marked', s.read.answer === 'INCOMPLETE' && /!! round state 5 read in round 0/.test(s.read.out), s.read.out.split('\n').filter(l => l.startsWith('!!')));
      check('state 5 while not honoured: the late reply is named as not done', /did not do its work: answered late/.test(s.read.out));
    }
    // ---------------------------------------------------------------- (matchplay2b) the three added checks
    // (a) the probe is matchplay2's code: full-line comments (a line whose first non-blank characters are //) removed from
    // both files, the rest compared byte for byte; the header names the source and its sha256.
    { const strip = s => s.split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
      const oldBytes = fs.readFileSync(path.join(root, FILES.old)), oldText = oldBytes.toString('utf8');
      const a = strip(oldText), b = strip(T.copy);
      let at = 0; while (at < a.length && a[at] === b[at]) at++;
      check('2b (a): the probe\'s code equals ' + FILES.old + '\'s byte for byte once full-line comments are removed', a === b,
        'first difference at character ' + at + ': ' + JSON.stringify(a.slice(at, at + 60)) + ' / ' + JSON.stringify(b.slice(at, at + 60)));
      const sha = crypto.createHash('sha256').update(oldBytes).digest('hex');
      const head = T.copy.split('\n').filter(l => l.trim().startsWith('//')).join('\n');
      check('2b (a): the header names the source file and its sha256', head.includes('// It is ' + FILES.old + ' (sha256 ' + sha + ')\n'), head.slice(0, 300));
      check('2b (a): the probe is under 60,000 bytes', Buffer.byteLength(T.copy, 'utf8') < 60000, Buffer.byteLength(T.copy, 'utf8'));
    }
    // (b) the size rule of the generator: a copy of every script the session sends, run through --check --sizes-root; as
    // they are it passes, and with one padded over 64,000 bytes it fails and names it (the probe, a stage script, and one
    // the runner sends by itself).
    { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'matchplay2b-sizes-')); temp.push(d);
      const named = new Set((CMD.match(/mod[\\/][A-Za-z0-9._\\/-]+?\.js/g) || []).map(x => x.split('\\').join('/')));
      for (const x of ['mod/probe/match-play-2b.js', 'mod/probe/frame-rate-start.js', 'mod/probe/frame-rate-collect.js']) named.add(x);
      for (const rel of named) { fs.mkdirSync(path.dirname(path.join(d, rel)), {recursive: true}); fs.copyFileSync(path.join(root, rel), path.join(d, rel)); }
      let gen = path.join(root, FILES.gen);
      if (T.gen !== ORIGINAL.gen) { gen = path.join(d, 'gen-variant.py'); fs.writeFileSync(gen, T.gen); }
      const run = () => { const r = cp.spawnSync(PY, ['-B', gen, root, '--check', '--sizes-root', d], {encoding: 'utf8', env: Object.assign({}, process.env, {PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1'})}); return {status: r.status, out: (r.stdout || '') + (r.stderr || '')}; };
      const r0 = run();
      check('2b (b): the generator\'s check passes with the scripts as they are, and prints the three largest', r0.status === 0 && /size rule: [0-9]+ scripts sent, all at most 64000 bytes; the three largest: /.test(r0.out), r0.out.slice(-400));
      for (const rel of ['mod/probe/match-play-2b.js', 'mod/candidate/match-bots.js', 'mod/probe/frame-rate-start.js']) {
        const p = path.join(d, rel), keep = fs.readFileSync(p);
        fs.writeFileSync(p, Buffer.concat([keep, Buffer.from('\n//' + 'x'.repeat(Math.max(0, 64001 - keep.length)) + '\n')]));
        const r1 = run(); fs.writeFileSync(p, keep);
        check('2b (b): a script padded over 64,000 bytes fails the generator\'s check and is named: ' + rel, r1.status === 1 && r1.out.includes(rel + ' is ') && /REFUSED/.test(r1.out), r1.out.slice(-400));
      }
    }
    // (c) the reader on a transcript with the bridge's size refusal: named first, INCOMPLETE, exit 1; also when every
    // other reading of a good folder is there.
    { const refusal = ["[16:39:41.900] match: 'facts' gave no reply: Local script exceeds the bridge size limit.",
        "[16:39:41.916] match: 'travel-rounds99-Greenbelt_P' gave no reply: Local script exceeds the bridge size limit.",
        '[16:39:41.917] match: no travel was made (the reply above says why); the session ends here'];
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'matchplay2b-refused-')); temp.push(d);
      fs.writeFileSync(path.join(d, 'hands-off-matchplay2b.txt'), ['[16:39:09.395] session matchplay2b starting: build v82, stages ; 23 saved settings files copied'].concat(refusal,
        ['[16:39:42.296] session matchplay2b completed with the game still running', '[16:39:45.757] game exit code 0xFFFFFFFF at 16:39:42 (closed by this runner)',
         '[16:39:45.935] saved settings unchanged', '[16:39:45.948] runner finished']).join('\n') + '\n');
      const r1 = readFolder(T, d), first1 = r1.out.split('\n')[0];
      check('2b (c): the size refusal alone: named first, INCOMPLETE, exit 1', r1.status === 1 && r1.answer === 'INCOMPLETE' && /^!! A SCRIPT WAS TOO LARGE FOR THE BRIDGE: 2 line/.test(first1) && first1.includes('exceeds the bridge size limit'), r1.out.slice(0, 400));
      const s = sim('main', {}), e = fs.mkdtempSync(path.join(os.tmpdir(), 'matchplay2b-refused-good-')); temp.push(e);
      for (const f of fs.readdirSync(s.dir)) fs.copyFileSync(path.join(s.dir, f), path.join(e, f));
      fs.appendFileSync(path.join(e, 'hands-off-matchplay2b.txt'), "[11:00:09.000] script mod/probe/match-play-2b.js (end) gave no reply: Local script exceeds the bridge size limit.\n");
      const r2 = readFolder(T, e), first2 = r2.out.split('\n')[0];
      check('2b (c): a good folder with one size refusal: named first, never complete, exit 1', r2.status === 1 && r2.answer === 'INCOMPLETE' && /^!! A SCRIPT WAS TOO LARGE FOR THE BRIDGE: 1 line/.test(first2), r2.out.slice(0, 400));
    }
  } catch (e) { if (e !== STOP) { results.push(['the checks threw: ' + String(e && e.stack || e).slice(0, 400), false, '']); failed++; } }
  for (const d of temp) { try { fs.rmSync(d, {recursive: true, force: true}); } catch (e) {} }
  return {results, failed};
}

// ---------------------------------------------------------------- run, then the planted faults
const FAULTS = [
  ['late: state 5 not honoured', 'probe', "if(r.state===5)return honoured()?'':'round state 5 while the many-round options were not honoured';", "if(r.state===5)return '';"],
  ['late: match not InProgress', 'probe', "if(r.match!=='InProgress')return 'the match state is not InProgress';", "if(false)return 'x';"],
  ['late: round past 1', 'probe', "if(r.round!==0&&r.round!==1)return", "if(r.round>5)return"],
  ['late: score guard', 'probe', "sc.max>=SCORE_LEAVE)return", "sc.max>=99)return"],
  ['late: match winner', 'probe', "w!==-1)return 'the game mode names a match winner';", "w===-7)return 'x';"],
  ['late: round 1 combat time', 'probe', "r.remaining>=R1_COMBAT_MIN_S)return '';", "r.remaining>=0)return '';"],
  ['late: round 1 not honoured', 'probe', "if(!honoured())return 'round 1 reached while the options were not honoured';", ''],
  ['late: time after the plant', 'probe', 'now()-st.plantSeenAt>PLANT_LEAVE_MS)', 'now()-st.plantSeenAt>PLANT_LEAVE_MS*9)'],
  ['late: fuse guard', 'probe', 'left<FUSE_LEAVE_S)return', 'left<0)return'],
  ['late: 15 s of combat', 'probe', 'r.remaining<LATE_S)return', 'r.remaining<0)return'],
  ['late: state 5 seen before', 'probe', 'if(st.seen5!==null&&!honoured())return', 'if(false)return'],
  ['late: round 1 states before 3', 'probe', "if(typeof r.state==='number'&&r.state>=0&&r.state<=3)return '';", "if(r.state===3)return '';"],
  ['hold: 40 cm', 'probe', 'HOLD_CM=4,DIFF_CM=4', 'HOLD_CM=40,DIFF_CM=4'],
  ['hold: decided always', 'probe', "j.decided=typeof j.referenceFromBefore==='number'&&j.referenceFromBefore>DIFF_CM;", 'j.decided=true;'],
  ['hold: roles not read', 'probe', 'j.rolesBack=!!(j.checks.a&&j.checks.a.roles3&&j.checks.d&&j.checks.d.roles3);', 'j.rolesBack=true;'],
  ['cure: roles not put back', 'probe', 'list.forEach((o,i)=>{try{o.Role=beforeRoles[i];}catch(e){}});', ''],
  ['cure: skip whatever the verdict', 'probe', "rec.judge&&rec.judge.holds===true)out['skip-to']='cure-end';", "rec.judge)out['skip-to']='cure-end';"],
  ['aid: a teleport not named', 'probe', "aid(rec,'K2_TeleportTo: the held body moved 400 cm from the enemy '+name(tp).slice(0,40));", ''],
  ['inputs: not let go at a stop', 'probe', 'for(const h of Object.keys(rec.held)){', 'for(const h of []){'],
  ['stillness: not checked', 'probe', "if((start&&c?turned(start,c):turned(startCam,m))||keyHeld())rec.stop('player-active-before-start');", ''],
  ['shot: aim taken as within', 'probe', "rec.aimWithin=typeof angle==='number'&&angle<=AIM_DEG;", 'rec.aimWithin=true;'],
  ['rounds: gate ignores the options', 'probe', 'const why=st.roundsHonoured!==true?', 'const why=false?'],
  ['rounds: scores not checked', 'probe', 'if(v.scores.t0!==0||v.scores.t1!==0)why.push', 'if(false)why.push'],
  ['goal: no struct fallback', 'probe', '    if(!r.held){\n', '    if(false){\n'],
  ['view: the controller form', 'probe', 'const ctrlOf=p=>{try{const r=p.GetControlRotation();', 'const ctrlOf=p=>{try{const r=pc.GetControlRotation();'],
  ['view: the refused camera form', 'probe', 'const camRot=()=>{try{const r=cam().K2_GetActorRotation();', 'const camRot=()=>{try{const r=cam().GetCameraRotation();'],
  ['bots: skip inverted', 'probe', "rec.anyRunning!==true){out['skip-to']='restop-end'", "rec.anyRunning===true){out['skip-to']='restop-end'"],
  ['reader: late not counted', 'reader', "    if r.get('late') is True:\n        return 'answered late: %s' % r.get('lateWhy')\n", ''],
  ['reader: picture not checked', 'reader', "if stage.startswith(SHOT) and r.get('taken') is not True:", 'if False:'],
  ['reader: hold 40 cm', 'reader', 'HOLD_CM = 4.0      #', 'HOLD_CM = 40.0      #'],
  ['reader: skips from the first occurrence', 'reader', 'for i in occurrences.get(s, [])[::-1][:n]:', 'for i in occurrences.get(s, [])[:n]:'],
  ['reader: complete always', 'reader', "complete = all(v in ('r', 's') for v in letters.values()) and not marked", 'complete = True'],
  ['reader: state 5 guard', 'reader', "if rd.get('state') == 5 and rd.get('round') == 0 and not honoured:", 'if False:'],
  ['reader: no s by a gate', 'reader', "askers = [i for i in own if status.get(i) == 'ran' and isinstance(replies.get(i), dict) and replies[i].get('skip-to')]", 'askers = []'],
  ['reader: a throw not counted', 'reader', "    if r.get('failed') is True:\n        return", "    if False:\n        return"],
  // the independent checker's planted faults (each caught by a check the checker added or by an earlier one)
  ["checker c01 rounds-check: state 3 not required","probe","if(r0.state!==3)why.push(","if(false)why.push("],
  ["checker c02 rounds-check: goal not checked","probe","if(v.modeGoal!==GOAL||v.stateGoal!==GOAL)why.push","if(false)why.push"],
  ["checker c03 rounds-check: winner not checked","probe","if(v.winner!==-1)why.push","if(false)why.push"],
  ["checker c04 gate-rounds: plant not required","probe","st.plantSeenAt===null?'no plant was seen","false?'no plant was seen"],
  ["checker c05 cure: 250 stands 1000","probe","standMs=word==='cure-250'?250:1000","standMs=word==='cure-250'?1000:1000"],
  ["checker c06 cure: reference read after put-back","probe","rec.later(standMs-50,","rec.later(standMs+50,"],
  ["checker c07 cure: no turn","probe","rec.yawBeforeTurn=(ctrlOf(p)||camRot()||{}).Yaw;rec.axis('Turn',0.5);","rec.yawBeforeTurn=(ctrlOf(p)||camRot()||{}).Yaw;"],
  ["checker c08 cure: no walk","probe","rec.from=vec(p.K2_GetActorLocation());rec.axis('MoveForward',1);","rec.from=vec(p.K2_GetActorLocation());"],
  ["checker c09 cure: d at 1 s","probe","rec.later(10000,()=>{rec.checks.d=","rec.later(1000,()=>{rec.checks.d="],
  ["checker c10 cure: equip cap 40 s","probe","rec.later(4000,()=>{if(!back)","rec.later(40000,()=>{if(!back)"],
  ["checker c11 shot: chest 135 cm","probe","CHEST_CM=35","CHEST_CM=135"],
  ["checker c12 late: round 1 state 5 allowed","probe","if(r.state===4&&typeof r.remaining==='number'&&r.remaining>=R1_COMBAT_MIN_S)return '';","if(r.state>=4)return '';"],
  ["checker c13 travel: no MaxRoundsPerMatch","probe","const ROUNDS99='MaxRoundsPerRole=99?MaxRoundsPerMatch=99';","const ROUNDS99='MaxRoundsPerRole=99';"],
  ["checker c14 late: plant when honoured never late but also round0 state5 not honoured passes","probe","if(st.seen5!==null&&!honoured())return 'round state 5 was seen while the options were not honoured';\n    if(r.state!==3&&r.state!==4)return 'round 0 is not in state 3 or 4';","if(st.seen5!==null&&!honoured())return 'round state 5 was seen while the options were not honoured';"],
  ["checker c15 cure: roles3 ignores bodies","probe","row.bodies.length>0&&row.bodies.every(b=>b[0]===3)","true"],
  ["checker c16 reader: until not done not counted","reader","if stage.startswith('until:') and r.get('done') is not True:","if False:"],
  ["checker c17 reader: bridge order not marked","reader","say('bridge files: %d found, %d matched to bridge stages in order' % (len(bridge_files), bridge_next), True)","say('bridge files: %d found, %d matched to bridge stages in order' % (len(bridge_files), bridge_next), False)"],
  ["checker c18 reader: closed-by-runner not checked","reader","if 'closed by this runner' not in transcript:","if False:"],
  ["checker c19 reader: travel options not checked","reader","OPTIONS in str((tr.get('travel') or {}).get('options'))","True"],
  ["checker c20 reader: verdict mismatch not marked","reader","if holds != (j.get('holds') is True):","if False:"],
  ["checker c21 reader: round 1 state 5 not marked","reader","(rd.get('round') == 1 and rd.get('state') == 5) or ",""],
  ["checker c22 reader: picture count not marked","reader","(int(pics.group(1)) if pics else 0) != asked + own)","False)"],
  ["checker c23 reader: saved settings changed not marked","reader","say('saved settings CHANGED by the run (restored by the runner): ' + re.search(r'saved settings changed by this run and restored: (.*)', transcript).group(1)[:160], True)","say('x', False)"],
  ["checker c24 reader: series lines not required","reader","say('%s: %s' % (label, 'yes' if ok else 'NO line in the series file'), not ok)","say('%s: %s' % (label, 'yes' if ok else 'NO line in the series file'), False)"],
  ["checker c25 reader: failed start-up step not counted","reader","if stage.startswith('script:mod/candidate/%s.js' % step) and r.get(key) is not True:","if False:"],
  ["checker c26 cure: reference after the cap allowed","probe","rec.later(950,()=>{if(back)return;rec.reference=","rec.later(950,()=>{rec.reference="],
  ["checker c27 cure: no reference at the cap","probe","if(phase==='done'&&!rec.reference){rec.reference=viewRead();picture(rec,word+'-during');}",""],
  ["checker c28 reader: a trial's timer throw not counted","reader","if stage.startswith('until:') and rec.get('errors'):","if False:"],

  // (matchplay2b) the faults of the three added checks
  ["2b a1 copy: one character of code changed","copy","HOLD_CM=4,DIFF_CM=4","HOLD_CM=5,DIFF_CM=4"],
  ["2b a2 copy: a code line added","copy","const out={probe:'match-play-2',version:1,word,errors:[]};","const out={probe:'match-play-2',version:1,word,errors:[]};out.extra=1;"],
  ["2b a3 copy: the header's sha256 wrong","copy","// It is mod/probe/match-play-2.js (sha256 ","// It is mod/probe/match-play-2.js (sha256 0"],
  ["2b b1 gen: the size rule off","gen","        if sizes[rel] > SIZE_LIMIT:","        if False:"],
  ["2b b2 gen: the runner's own sends not counted","gen","for rel in sorted(named | set(sent) | set(RUNNER_SENDS)):","for rel in sorted(named | set(sent)):"],
  ["2b b3 gen: the size rule does not fail the check","gen","    sys.exit(0 if all(same.values()) and not size_bad else 1)","    sys.exit(0 if all(same.values()) else 1)"],
  ["2b c1 reader: the size refusal not read","reader","    if refused:\n","    if False:\n"],
  ["2b c2 reader: the size refusal not marked","reader","% (len(refused), short(re.sub(r'^\\[[^\\]]*\\] *', '', refused[0]), 200)), True)","% (len(refused), short(re.sub(r'^\\[[^\\]]*\\] *', '', refused[0]), 200)), False)"],
];
const base = runChecks(ORIGINAL, false);
for (const [name, ok, detail] of base.results) if (!ok) console.log('FAIL ' + name + (detail ? ': ' + detail : ''));
let caught = 0;
for (const [name, key, from, to] of (process.argv.includes('--no-faults') ? [] : FAULTS)) {
  const count = ORIGINAL[key].split(from).length - 1;
  if (count !== 1) { console.log('FAULT TEXT NOT FOUND ONCE (' + count + '): ' + name); continue; }
  const T = Object.assign({}, ORIGINAL, {[key]: ORIGINAL[key].replace(from, to)});
  const r = runChecks(T, true);
  if (r.failed > 0) { caught++; if (process.env.MATCHPLAY2_SHOW) console.log('caught ' + name + ' by: ' + r.results.find(x => !x[1])[0]); } else console.log('FAULT NOT CAUGHT: ' + name);
}
const passed = base.results.filter(x => x[1]).length;
console.log(passed + ' passed, ' + base.failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(base.failed === 0 && caught === FAULTS.length ? 0 : 1);
