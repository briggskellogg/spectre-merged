// Offline test of stage 15 (three bodies, the second puck while the first body travels):
//   mod/candidate/three-body-two-pucks.js   (the disc list and the slot pointer, R1 and R6 to R8)
//   mod/candidate/three-body-puck-key-5.js  (the key step, version 5: version 3 with R2 to R5)
//   mod/candidate/three-body-puck-paint-2.js and mod/candidate/three-body-colours-2.js (R7)
//   mod/probe/three-body-two-pucks-drive.js (the session's driver, run through every trial in the stand-in)
// Run: node tools/test-three-body-two-pucks.cjs [--session <folder>]
//
// (a) The predecessors' own tests over the new files, each in a child process with the version number read back to the
//     predecessor's (nothing else changed): tools/test-three-body-puck-key-2.cjs over version 5 (with its 66 planted
//     faults), tools/test-three-body-puck-paint.cjs over the paint step's version 5 (with its 65 planted faults; one of
//     them names a line version 5 changed and is put on the changed line), tools/test-three-body-colours.cjs over the
//     colours step's version 3. Their last lines must be clean.
// (b) A stand-in of the engine objects the steps touch (ours; it shows the steps' logic, never what the game's native code
//     does). It models: ONE redeploy slot per player with the bundle's SetActiveRedeployActor (77698-77716: Traveling for
//     a disc, Deploying for a projectile, idle for nothing; a write of the actor already there does nothing; a disc
//     written over another disc while Traveling does NOT redo the travelling state's set-up, 77729: the stand-in keeps
//     which disc the countdown belongs to); GetActiveRedeployActor hiding a disc with no time left (77742); the
//     unconditional SetActiveRedeployActor(null) at ANY disc's end (42377, 42384); the body looked up at the landing
//     (68176) and again in the factory (mod/restore-local-puck.js 22); Ethereal on a travelling body (42086, 42125);
//     the loose BlockRecall tag on the thrower during the flight (68146, 68172) and the Recalling effect of the throw
//     group (16524); the throw machine active until the landing plus 0.25 s (16474-16508); the puck's can-activate
//     (16723-16737) and the equip input blocked during the throw (16523) for the native take-out; the swap queued while
//     a redeploy is in progress (19885) and resumed by the local queue's rule (mod/restore-local-swap-queue.js 37-55);
//     the HUD store's swap flags; the engine refusing a two-argument delegate Add with a closure ("Closures inherit 'this'
//     and do not support binding; use the 1-param version of .Add") and GetControlRotation on the player controller
//     ("function is not defined on type"). Checks by rule R1 to R8, the removal, another writer of the slot, the swap
//     into the other body while one travels (both answers of the native next), one look per engine frame; (added in
//     the fix round) a swap that permutes ps.AvatarStates (the step stays, the order counted, the pointer right), a real
//     change of the set of bodies (the step removes itself), R5's drop when an aim begins; the stand-in's redeploy
//     machine keeps RedeployFinishTime and RedeployDuration as the bundle does (77658-77667 set at the travelling
//     state's set-up, -1 at the exit 77843-77847), and the picture probe mod/probe/screen-shot.js runs in it as it is
//     (its console command counted).
// (c) R7: the changed blocks of the paint and colours steps run alone against stand-in discs and flights.
// (d) The driver probe through its eight trials in the stand-in (each ends 'done', its findings as the terms expect),
//     with the picture probe following in c1 and t2 (the pictures and their view aids), the redeploy clock of p1, and
//     the driver's bodies named by identity after a permutation of the list.
// (e) Planted faults: each a change of one file's text; each must fail at least one check of (b) to (d).
// Required as a module (not run), it gives the stand-in (makeWorld, install) and the sources, and runs nothing.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process');
const TOOLS = __dirname, ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FILES = {
  two: 'mod/candidate/three-body-two-pucks.js', key: 'mod/candidate/three-body-puck-key-5.js',
  paint: 'mod/candidate/three-body-puck-paint-2.js', colours: 'mod/candidate/three-body-colours-2.js',
  drive: 'mod/probe/three-body-two-pucks-drive.js'
};
const SRC0 = {}; for (const k of Object.keys(FILES)) SRC0[k] = rd(FILES[k]);
const SHOT_SRC = rd('mod/probe/screen-shot.js');
const ADD_REFUSAL = "Closures inherit 'this' and do not support binding; use the 1-param version of .Add";

function checker() {
  const r = { passed: 0, failed: 0, fails: [] };
  r.check = (name, ok, detail) => { if (ok) r.passed++; else { r.failed++; r.fails.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 300))); } };
  return r;
}

// ------------------------------------------------------------------ (a) the predecessors' tests
function child(testFile, from, to, srcText, extra) {
  let t = fs.readFileSync(path.join(TOOLS, testFile), 'utf8');
  if (t.split(from).length !== 2) return { line: 'the test no longer has its source line once: ' + from.slice(0, 60) };
  t = t.replace(from, () => to);
  for (const [a, b] of extra || []) { if (t.split(a).length !== 2) return { line: 'the test no longer has once: ' + a.slice(0, 60) }; t = t.replace(a, () => b); }
  t = 'const __SRC = ' + JSON.stringify(srcText) + ';\n(function (__dirname, __filename) {\n' + t.replace("'use strict';", '') + '\n})(' +
    JSON.stringify(TOOLS) + ', ' + JSON.stringify(path.join(TOOLS, testFile)) + ');\n';
  const run = cp.spawnSync(process.execPath, ['-'], { input: t, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: TOOLS });
  const lines = String(run.stdout || '').trim().split('\n');
  return { line: lines[lines.length - 1] || '', fails: lines.filter(l => /FAIL|NOT caught|NOT PLACED|not planted/.test(l)).slice(0, 4), err: String(run.stderr || '').slice(0, 200) };
}
function predecessors(C) {
  const k = child('test-three-body-puck-key-2.cjs', "const SRC = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-2.js'), 'utf8');",
    'const SRC = __SRC;', SRC0.key.replace('const VERSION=5,', 'const VERSION=3,'));
  C.check('(a) version 3\'s test over the key step\'s version 5 (its 66 faults)', /^(\d+) passed, 0 failed; 66 of 66 faults caught$/.test(k.line) && Number(k.line.split(' ')[0]) >= 600, k.line + ' ' + (k.fails || []).join(' | ') + ' ' + (k.err || ''));
  const p = child('test-three-body-puck-paint.cjs', "const SRC = fs.readFileSync(FILE, 'utf8');", 'const SRC = __SRC;',
    SRC0.paint.replace(' const VERSION=5,LOOK_MS=1,', ' const VERSION=4,LOOK_MS=1,'),
    [["['the thrown puck\\'s body taken anew at every tick', \"if(!flight||flight.actor!==actor){\", \"if(true){\"],",
      "['the thrown puck\\'s body taken anew at every tick', \"if(!flightOf.has(a)){\", \"if(true){\"],"]]);
  C.check('(a) the paint test over the paint step\'s version 5 (its 65 faults)', /^(\d+) passed, 0 failed; 65 of 65 faults caught/.test(p.line) && !/NOT CLEAN/.test(p.line), p.line + ' ' + (p.fails || []).join(' | ') + ' ' + (p.err || ''));
  const c = child('test-three-body-colours.cjs', "const STEP = fs.readFileSync(path.join(ROOT, 'mod/three-body-colours.js'), 'utf8');", 'const STEP = __SRC;',
    SRC0.colours.replace(' const VERSION=3,TICK_MS=50,', ' const VERSION=2,TICK_MS=50,'));
  C.check('(a) the colours test over the colours step\'s version 3', /^(\d+) passed, 0 failed$/.test(c.line) && Number(c.line.split(' ')[0]) >= 100, c.line + ' ' + (c.fails || []).join(' | ') + ' ' + (c.err || ''));
  return [k.line, p.line, c.line];
}

// ------------------------------------------------------------------ (b) the stand-in engine
const FRAME_MS = 7, TRAVEL_SPEED = 1500, MAX_TRAVEL = 8, FLIGHT_MS = 450, COOLDOWN_MS = 250, LIFESPAN_MS = 125;
function makeWorld(opt) {
  opt = Object.assign({ bodies: 3, factory: true, afterSwapNext: 'old', accelerated: false, flightMs: FLIGHT_MS, invalidLanding: false, permuteOnSwap: false }, opt || {});
  const W = { t: 1000000, frame: 1000, intervals: new Map(), nextId: 1, log: [], refusals: { add2: 0, controlRotation: 0 }, slotWrites: [], equipCalls: 0,
    cancelCalls: 0, nativeTakeOuts: 0, foreignWrites: 0, opt, view: { Pitch: 0, Yaw: 0, Roll: 0 }, viewWrites: [], consoleShots: 0 };
  const delegate = name => {
    const d = { fns: [], Add(...a) { if (a.length !== 1) { W.refusals.add2++; throw Error(ADD_REFUSAL); } d.fns.push(a[0]); }, Remove(f) { const i = d.fns.indexOf(f); if (i >= 0) d.fns.splice(i, 1); }, Broadcast(...a) { for (const f of d.fns.slice()) f(...a); } };
    return d;
  };
  const tagSet = () => new Set();
  const hasTag = (set, name) => { for (const t of set) if (t === name || t.startsWith(name + '.')) return true; return false; };
  class FGameplayTag { constructor() { this.TagName = ''; } }
  class FKey { constructor() { this.KeyName = ''; } }
  const vec = (X, Y, Z) => ({ X, Y, Z });
  const NAMES = ['alpha', 'beta', 'omega'];
  function machine(name) {
    const m = { name, active: false, state: null, OnFixedTickBP: delegate('tick'), IsActive: () => m.active, GetCurrentStateName: () => m.active ? m.state : 'None',
      toString: () => '[' + name + ' - <<UStateMachine>>]' };
    return m;
  }
  const pistols = [], pucks = [], pawns = [], states = [];
  const ps = { tags: tagSet(), toString: () => '[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]' };
  for (let i = 0; i < opt.bodies; i++) {
    const p = { i, tags: tagSet(), alive: true, loc: vec(900 - i * 80, -10050 - (i ? 160 : 0), i ? 308 : 90), hand: null, pending: null, dead: false,
      toString: () => '[BP_Spectre_Pawn_FT_C_' + (100 + i) + ' - <<ASpectrePlayerPawn>>]' };
    const pistol = { slot: 1, owner: p, GetSlot: () => 1, toString: () => '[BP_Pistol_SemiAuto_C_' + (200 + i) + ' - <<ASpectreWeapon>>]' };
    const tm = machine('RT_ThrowSM_' + i);
    const ability = { ThrowSM: tm, RechargeEffectClass: null, CooldownGameplayEffectClass: null, ItemStackCost: 0, bIsActive: false,
      K2_CancelAbility() { W.cancelCalls++; cancelThrow(p); }, toString: () => '[JSGA_RedeployThrow_' + (300 + i) + ' - <<USpectreAbility>>]' };
    const puck = { slot: 32, owner: p, ability, GetSlot: () => 32, GetPrimaryAbilityInstance: () => ability, SetHasBeenEquipped() {}, GetItemEquipProgress: () => 1, GetCurrentState: () => 3,
      toString: () => '[BP_DualityPuck_C_' + (400 + i) + ' - <<ASpectreEquippableItem>>]' };
    const sm = machine('SwapSM_' + i); sm.TargetNextPawn = null;
    const swap = { SwapSM: sm, toString: () => '[GA_Swap_C_' + (500 + i) + ' - <<USpectreAbility>>]' };
    p.hand = pistol;
    Object.assign(p, {
      pistol, puck, swap,
      GetPrimaryEquippedItem: () => p.hand, IsAlive: () => p.alive, K2_GetActorLocation: () => vec(p.loc.X, p.loc.Y, p.loc.Z),
      getLocation: () => p.loc, hasTag: t => hasTag(p.tags, t.TagName), EquipItemBySlot: s => { W.equipCalls++; nativeEquip(p, s, 'script'); },
      AvatarState: { GetAllInventoryItems: () => ({ OutItems: [pistol, puck] }) }, GetOwningPlayerState: () => ps,
      GetSpectreAbilitySystemComponent: () => ({ ActivatableAbilities: { Items: [{ ReplicatedInstances: [swap] }] } }),
      ForceViewRotation() {}, GetControlRotation: () => Object.assign({}, W.view), GetMesh1P: () => ({ AnimScriptInstance: { Montage_Play: () => 1 } }), Mesh: { AnimScriptInstance: { Montage_Play: () => 1 } }, IsFirstPerson: () => true,
      HolsterItem() {}
    });
    Object.defineProperty(p, 'PendingPrimaryItem', { get: () => p.pending });
    pistols.push(pistol); pucks.push(puck); pawns.push(p);
    states.push({ pawn: p, getPawn: () => p, getAvatarId: () => i + 1, toString: () => '[BP_SpectreAvatarState_C_' + (600 + i) + ' - <<ASpectreAvatarState>>]' });
  }
  let order = states.slice();
  W.control = pawns[0]; W.next = pawns[1 % pawns.length];
  const RM = { active: false, state: null, actor: null, configured: null, RedeployFinishTime: -1, RedeployDuration: -1, IsActive: () => RM.active, GetCurrentStateName: () => RM.active ? RM.state : 'None',
    GetRedeployTimeRemaining: () => RM.state === 'Targeting' ? -1 : (RM.actor && RM.actor.isDisc ? RM.actor.GetRedeployTimeRemaining() : 0) };
  function rmTo(s) {
    if (!RM.active || RM.state !== s) {
      RM.active = true;
      // the travelling state's set-up (bundle 77658-77667): duration and finish time from the disc and the fixed-tick time
      if (s === 'Traveling') { RM.configured = RM.actor; RM.RedeployDuration = RM.actor.GetRedeployDuration(); RM.RedeployFinishTime = W.t / 1000 + RM.actor.GetRedeployTimeRemaining(); }
      RM.state = s;
    }
  }
  // the exit (bundle 77843-77847): duration and finish time back to -1
  function beginIdle() { if (!getActive()) { if (RM.active) { RM.RedeployDuration = -1; RM.RedeployFinishTime = -1; } RM.active = false; RM.state = null; RM.configured = null; } }
  function setActive(a, who) {
    W.slotWrites.push({ who, from: RM.actor, to: a, frame: W.frame, state: RM.active ? RM.state : 'None' });
    if (RM.actor !== a) {
      RM.actor = a;
      if (a && a.isDisc) rmTo('Traveling'); else if (a && a.isProjectile) rmTo('Deploying'); else beginIdle();
    }
  }
  function getActive() { const a = RM.actor; if (a && a.isDisc) return a.GetRedeployTimeRemaining() > 0 ? a : null; return a; }
  const avatarRecalling = () => pawns.some(p => hasTag(p.tags, 'Ability.Recalling'));
  const inProgress = () => hasTag(ps.tags, 'Ability.Recalling') || avatarRecalling() || (RM.active && ['Throwing', 'Traveling', 'Deploying'].includes(RM.state));
  Object.assign(ps, {
    getValidAvatarStates: () => order.slice(),
    UpdateNextAvatarState() { const c = order.findIndex(s => s.pawn === W.control); for (const k of [1, 2]) { const s = order[(c + k) % order.length]; if (s && s.pawn !== W.control && s.pawn.alive) { W.next = s.pawn; return; } } },
    GetNextUncontrolledAvatar: () => W.next, SetActiveRedeployActor: a => setActive(a, W.who || 'script'), GetActiveRedeployActor: getActive,
    IsRedeployInProgress: inProgress, RedeploySM: RM, hasTag: t => hasTag(ps.tags, t.TagName), GetTeamNum: () => 0, getAvatarPawns: () => pawns.slice()
  });
  Object.defineProperty(ps, 'AvatarStates', { get: () => order.slice(), set: v => { order = Array.from(v); } });
  const hud = { owner: ps, isSwapInProgress: false, isSwapPending: false };
  const pc = { PlayerState: ps, K2_GetPawn: () => W.control, IsInputKeyDown: () => false, SetControlRotation(r) { W.view = { Pitch: r.Pitch, Yaw: r.Yaw, Roll: 0 }; W.viewWrites.push([W.t, r.Pitch, r.Yaw]); }, toString: () => '[BP_SpectreShootingRangeController_C_1 - <<ASpectrePlayerController>>]',
    GetControlRotation() { W.refusals.controlRotation++; throw Error('function is not defined on type'); } };
  const world = { toString: () => '[ShootingRange_P]' };
  // ---- discs, projectiles
  let serial = 0;
  function makeDisc(body, landing) {
    const d = { isDisc: true, dead: false, K2_GetActorLocation: () => vec(landing.X, landing.Y, landing.Z), PawnToRedeploy: body, ActorToRedeploy: body, PawnDeployLocation: { Location: landing, IsValid: () => true }, OnRedeployFinished: delegate('fin'),
      start: W.t, toString: () => '[AC_DualityRedeployDisc_C_' + (++serial + 7000) + ' - <<ASpectreStatefulActor>>]' };
    const dist = Math.hypot(body.loc.X - landing.X, body.loc.Y - landing.Y) + Math.abs(body.loc.Z - landing.Z);
    d.duration = Math.min(MAX_TRAVEL, Math.max(0.3, dist / TRAVEL_SPEED)) * 1000;
    if (opt.travelMs) d.duration = opt.travelMs;
    d.end = W.t + d.duration; d.done = false;
    d.GetRedeployTimeRemaining = () => d.done || d.dead ? 0 : Math.max(0, (d.end - W.t) / 1000);
    d.GetRedeployDuration = () => d.duration / 1000;
    body.tags.add('Ability.Status.Ethereal');
    if (opt.accelerated) ps.tags.add('Ability.Recalling.Accelerated');
    W.discs.push(d);
    return d;
  }
  W.discs = []; W.projectiles = [];
  const factory = function (psArg, sourceItem, discClass, location) {
    const target = ps.GetNextUncontrolledAvatar();
    if (!target || !target.alive) return null;
    const d = makeDisc(target, location.Location);
    W.who = 'factory'; ps.SetActiveRedeployActor(d); W.who = null;
    return d;
  };
  const LibDuality = { SpawnRedeployDiscForPlayer: opt.factory ? factory : function () { return null; },
    GetRedeployDisc: p => { const a = getActive(); return a && a.isDisc ? a : null; } };
  W.originalFactory = LibDuality.SpawnRedeployDiscForPlayer;
  function throwFrom(p) {
    const tm = p.puck.ability.ThrowSM;
    tm.state = 'Release'; p.hand = p.pistol; p.puck.ability.bIsActive = true;
    p.tags.add('Ability.Recalling');
    RM_begin('Throwing');
    const proj = { isProjectile: true, dead: false, thrower: p, landAt: W.t + opt.flightMs, landing: aimLanding(p), toString: () => '[GAP_RedeployThrowProjectile_C_' + (++serial + 8000) + ' - <<AActor>>]' };
    W.projectiles.push(proj);
    W.later(30, () => { tm.state = 'ProjectileThrownButNotActive'; p.tags.add('Ability.Status.BlockRecall'); W.who = 'game-throw'; ps.SetActiveRedeployActor(proj); W.who = null; });
  }
  function RM_begin(s) { rmTo(s); }
  function aimLanding(p) { const a = W.aim || { dx: -400, dy: 0 }; return vec(p.loc.X + a.dx, p.loc.Y + a.dy, 0); }
  function explode(proj) {
    const p = proj.thrower;
    p.tags.delete('Ability.Status.BlockRecall'); p.tags.delete('Ability.Recalling');
    const tm = p.puck.ability.ThrowSM; tm.state = 'Cooldown';
    W.later(COOLDOWN_MS, () => { tm.active = false; tm.state = null; p.puck.ability.bIsActive = false; if (getActive() === null) beginIdle(); });
    const next = ps.GetNextUncontrolledAvatar();
    proj.dead = true;
    if (!opt.invalidLanding && next && next.alive) LibDuality.SpawnRedeployDiscForPlayer(ps, p.puck, {}, { Location: proj.landing, IsValid: () => true }, 1);
    if (RM.actor === proj) { W.who = 'game-destroyed'; setActive(null, 'game-destroyed'); W.who = null; }
  }
  function finishDisc(d) {
    d.done = true;
    d.PawnToRedeploy.tags.delete('Ability.Status.Ethereal');
    d.PawnToRedeploy.loc = vec(d.PawnDeployLocation.Location.X, d.PawnDeployLocation.Location.Y, 90);
    d.OnRedeployFinished.Broadcast(true);
    W.who = 'game-arrival'; setActive(null, 'game-arrival'); W.who = null;
    ps.tags.delete('Ability.Recalling.Accelerated');
    W.later(LIFESPAN_MS, () => { d.dead = true; });
  }
  // ---- the native take-out (puck-swap.md row 1: the equip of slot 32; refused when the ability cannot activate, 16679)
  function canActivate(p) {
    const tm = p.puck.ability.ThrowSM, nx = ps.GetNextUncontrolledAvatar();
    return !LibDuality.GetRedeployDisc(ps) && !tm.active && pawns.filter(q => q.alive).length > 1 && !!nx && !hasTag(nx.tags, 'Ability.Status.Ethereal') && nx.alive &&
      !inProgress() && !hasTag(ps.tags, 'Ability.Status.Throw') && !hasTag(p.tags, 'Ability.Status.BlockRecall');
  }
  function nativeEquip(p, slot, who) {
    if (slot !== 32 || p !== W.control) return;
    if (p.hand === p.puck || p.pending === p.puck) return;
    if (!canActivate(p)) { W.log.push(['equip-refused', who, W.frame]); return; }
    W.nativeTakeOuts++; W.log.push(['take-out', who, W.frame]);
    p.pending = p.puck;
    const tm = p.puck.ability.ThrowSM; tm.active = true; tm.state = 'Equipping'; p.puck.ability.bIsActive = true;
    W.later(50, () => { p.hand = p.puck; p.pending = null; });
    W.later(100, () => { if (tm.active && tm.state === 'Equipping') { tm.state = 'Targeting'; rmTo('Targeting'); } });
  }
  function cancelThrow(p) {
    const tm = p.puck.ability.ThrowSM;
    if (!tm.active) return;
    tm.active = false; tm.state = null; p.puck.ability.bIsActive = false;
    if (getActive() === null) beginIdle();
    W.later(20, () => { if (p.hand === p.puck) p.hand = p.pistol; });
  }
  // ---- the swap
  function swapPress() {
    const p = W.control, sm = p.swap.SwapSM;
    if (sm.active) return;
    const target = ps.GetNextUncontrolledAvatar();
    if (!target || !target.alive) return;
    sm.active = true; sm.TargetNextPawn = target; hud.isSwapInProgress = true;
    if (inProgress()) { sm.state = 'SwapRecallQueued'; hud.isSwapPending = true; W.log.push(['swap-queued', W.frame]); }
    else { sm.state = 'StartTransfer'; W.later(200, () => transfer(p, target)); }
  }
  function transfer(from, target) {
    const sm = from.swap.SwapSM;
    sm.active = false; sm.state = null; hud.isSwapInProgress = false; hud.isSwapPending = false;
    if (hasTag(target.tags, 'Ability.Status.Ethereal')) W.log.push(['swap-into-travelling', W.frame]);
    W.control = target;
    if (W.opt.afterSwapNext === 'old') W.next = from; else W.next = pawns.find(q => q !== target && q !== from);
    if (W.opt.permuteOnSwap) { order = order.slice().reverse(); W.log.push(['list-permuted', W.frame]); }
    W.log.push(['swapped', pawns.indexOf(target), W.frame]);
  }
  function queueTick() {
    for (const p of pawns) {
      const sm = p.swap.SwapSM;
      if (!sm.active || sm.state !== 'SwapRecallQueued') continue;
      if (inProgress()) continue;
      const target = ps.GetNextUncontrolledAvatar();
      if (target !== sm.TargetNextPawn) { sm.active = false; sm.state = null; hud.isSwapInProgress = false; hud.isSwapPending = false; W.log.push(['swap-cancelled', W.frame]); continue; }
      sm.state = 'StartTransfer'; hud.isSwapPending = false; W.later(200, () => transfer(p, target));
    }
  }
  // ---- input
  const held = new Set(); let prevHeld = new Set();
  W.input = function (pcArg, action, how) { if (how === 0) held.add(action); else held.delete(action); };
  function inputTick() {
    const p = W.control;
    for (const a of held) {
      if (prevHeld.has(a)) continue;
      if (a === 'DualityEquipment') { if (p.hand !== p.puck && !(p.puck.ability.ThrowSM.active && p.puck.ability.ThrowSM.state !== 'Equipping' && p.puck.ability.ThrowSM.state !== 'Targeting')) nativeEquip(p, 32, 'game'); }
      else if (a === 'Fire') { const tm = p.puck.ability.ThrowSM; if (p.hand === p.puck && tm.active && tm.state === 'Targeting') throwFrom(p); }
      else if (a === 'AbilityCancel') { if (p.hand === p.puck) cancelThrow(p); }
      else if (a === 'UseDualitySwap') swapPress();
    }
    prevHeld = new Set(held);
  }
  // ---- time
  const later = []; W.later = (ms, fn) => later.push({ at: W.t + ms, fn });
  function gameTick() {
    inputTick();
    for (const job of later.slice().sort((a, b) => a.at - b.at)) if (job.at <= W.t) { later.splice(later.indexOf(job), 1); job.fn(); }
    for (const proj of W.projectiles) if (!proj.dead && W.t >= proj.landAt) explode(proj);
    for (const d of W.discs) if (!d.done && !d.dead && W.t >= d.end) finishDisc(d);
    queueTick();
    for (const m of pawns.flatMap(p => [p.swap.SwapSM, p.puck.ability.ThrowSM])) if (m.active) m.OnFixedTickBP.Broadcast();
  }
  W.step = function (ms) {
    const end = W.t + (ms === undefined ? FRAME_MS : ms);
    while (W.t < end) {
      W.t += FRAME_MS; W.frame++;
      gameTick();
      for (const fn of Array.from(W.intervals.values())) { fn(); fn(); }
    }
  };
  W.until = function (pred, cap) { const end = W.t + (cap || 10000); while (W.t < end) { W.step(); if (pred()) return true; } return false; };
  // ---- the context
  const ctx = {
    GWorld: world, LocalRangeController: pc, global: null, console,
    Date: { now: () => W.t }, Math, JSON, String, Number, Array, Object, Set, Map, Error, RegExp, isNaN, parseInt, Boolean, Symbol, Infinity, NaN,
    setInterval: (fn) => { const id = W.nextId++; W.intervals.set(id, fn); return id; }, clearInterval: id => { W.intervals.delete(id); },
    setTimeout: (fn, ms) => { W.later(ms || 0, fn); return 0; },
    IsValidUObject: o => !!o && !o.dead,
    LibSystem: { GetFrameCount: () => W.frame, GetPathName: o => String(o) },
    LibFixedTick: { GetCurrentFrame: () => W.frame, GetCurrentTime: () => W.t / 1000 },
    LibJavascript: { GetNetMode: () => 0 },
    LibGameplay: { GetPlayerController: () => pc, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => opt.bodies }), GetCurrentLevelName: () => 'ShootingRange_P', GetTimeSeconds: () => W.t / 1000 },
    LibSpectreGameplay: { IsPlayerActionHeld: (pawn, action) => pawn === W.control && held.has(action) },
    LibDuality, UJavascriptLibrary: { IsPendingKill: o => !!o && !!o.dead },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': (pcArg, a, how) => W.input(pcArg, a, how), '^AAcN8ZpFIEUU5jP4ytMSocxbD': () => {} },
    UNavigationSystemV1: { FindPathToLocationSynchronously: (w, from, to) => ({ IsValid: () => true, IsPartial: () => false, PathPoints: [from, to] }) },
    FRotator: { makeRotator: (p, y, r) => ({ Pitch: p, Yaw: y, Roll: r }) }, FGameplayTag, FKey,
    UKismetSystemLibrary: { ExecuteConsoleCommand: (w, cmd) => { if (/^shot/.test(cmd)) W.consoleShots++; } }
  };
  ctx.global = ctx;
  ctx.debug = { MobXStore: { players: new Map([[1, hud]]) } };
  ctx.localPuckFactory = opt.factory ? { attempts: [] } : undefined;
  vm.createContext(ctx);
  W.ctx = ctx; W.ps = ps; W.pc = pc; W.pawns = pawns; W.RM = RM; W.hud = hud; W.LibDuality = LibDuality; W.held = held;
  W.run = (src, word) => { ctx.scriptStageWord = word === undefined ? '' : word; const raw = vm.runInContext(src, ctx); try { return JSON.parse(raw); } catch (e) { return { raw }; } };
  W.press = (action, ms) => { held.add(action); W.step(ms || 63); held.delete(action); };
  W.foreign = a => { W.foreignWrites++; setActive(a, 'foreign'); };
  W.slotOf = () => { const a = getActive(); return !a ? '-' : (a.isDisc ? 'disc-' + pawns.indexOf(a.PawnToRedeploy) : 'proj'); };
  W.inHand = () => W.control.hand === W.control.puck;
  W.aiming = () => W.inHand() && W.control.puck.ability.ThrowSM.active && W.control.puck.ability.ThrowSM.state === 'Targeting';
  W.travelling = b => W.discs.some(d => !d.done && !d.dead && d.PawnToRedeploy === pawns[b]);
  W.idx = p => pawns.indexOf(p);
  W.order = () => order.slice(); W.setOrder = v => { order = Array.from(v); }; W.states = states;
  W.spread = () => { pawns[0].loc = vec(0, -8000, 90); pawns[1].loc = vec(3000, -8000, 90); pawns[2].loc = vec(6000, -8000, 90); W.control = pawns[0]; W.next = pawns[1]; };
  W.throwX = () => { W.press('DualityEquipment'); W.until(() => W.aiming(), 2000); W.step(200); W.press('Fire', 70); };
  return W;
}

function install(W, srcs) {
  const r = {};
  r.key = W.run(srcs.key, '');
  r.two = W.run(srcs.two, '');
  return r;
}

// ------------------------------------------------------------------ (b) the checks
function scenarios(C, srcs) {
  // B1 install, check texts, words, R8
  {
    const W = makeWorld();
    const r = install(W, srcs);
    C.check('B1 the key step installs with its check text', r.key.installed === true && r.key.check === 'three-body-puck-key:5:cancel:installed' && r.key.version === 5, JSON.stringify(r.key).slice(0, 200));
    C.check('B1 the two-pucks step installs with its check text', r.two.installed === true && r.two.check === 'three-body-two-pucks:1:installed', JSON.stringify(r.two).slice(0, 200));
    C.check('B1 the factory is wrapped, a timer runs', W.LibDuality.SpawnRedeployDiscForPlayer !== W.originalFactory && W.intervals.size === 1);
    const st = W.run(srcs.two, 'pucks-state');
    C.check('B1 pucks-state reports without installing again', st.present === true && st.report.installed === true && st.report.list.length === 0 && W.intervals.size === 1, JSON.stringify(st).slice(0, 200));
    const off = W.run(srcs.two, 'pucks-hold-off');
    C.check('B1 pucks-hold-off turns the hold off', off.hold === false && W.ctx.threeBodyTwoPucks.hold() === false);
    const on = W.run(srcs.two, 'pucks-hold-on');
    C.check('B1 pucks-hold-on turns it on', on.hold === true);
    const st2 = W.run(srcs.two, 'state');
    C.check('B1 a foreign word installs (a stale word never blocks the setup)', st2.installed === true && st2.word === null && st2['removed-earlier'] === true);
    const w2 = makeWorld({ bodies: 2 });
    const r2 = install(w2, srcs);
    C.check('B1 R8: two bodies, inert: nothing wrapped, no timer', r2.two.installed === false && /not three bodies/.test(r2.two.why) && w2.LibDuality.SpawnRedeployDiscForPlayer === w2.originalFactory && w2.intervals.size === 0, JSON.stringify(r2.two));
    const w3 = makeWorld({ factory: false });
    w3.ctx.localPuckFactory = undefined;
    const r3 = install(w3, srcs);
    C.check('B1 without the local factory: inert', r3.two.installed === false && /factory/.test(r3.two.why) && w3.intervals.size === 0, JSON.stringify(r3.two));
    const none = makeWorld();
    none.run(srcs.key, '');
    const s0 = none.run(srcs.two, 'pucks-state');
    C.check('B1 pucks-state with none installed: present false, nothing installed', s0.present === false && none.intervals.size === 0, JSON.stringify(s0));
  }
  // B2 R1 and R6: one throw, the thrown body selected, the slot left to the game, the swap queues into it
  {
    const W = makeWorld(); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.throwX();
    W.until(() => W.travelling(X), 3000);
    const mine = () => W.slotWrites.filter(w => w.who === 'script');
    W.step(100);
    C.check('B2 R1: the thrown body stays selected during its travel', W.idx(W.ps.GetNextUncontrolledAvatar()) === X);
    C.check('B2 R6: the slot holds the travelling selected body\'s disc, no write of the step', W.slotOf() === 'disc-' + X && mine().length === 0, JSON.stringify(mine().map(w => [w.from && String(w.from), w.to && String(w.to)])));
    C.check('B2 the countdown belongs to that disc (the travelling state set up for it)', W.RM.configured === W.RM.actor && W.RM.state === 'Traveling');
    // R6: no write while a swap runs or the HUD's swap flags are set (an aid changes the selected body meanwhile)
    {
      const sm = W.pawns[0].swap.SwapSM, n0 = mine().length;
      sm.active = true; sm.state = 'SwapRecallQueued'; W.hud.isSwapInProgress = true; W.next = W.pawns[[1, 2].find(i => i !== X)];
      W.step(100);
      const quiet = mine().length === n0;
      sm.active = false; sm.state = null; W.step(50);
      const quiet2 = mine().length === n0;
      W.hud.isSwapInProgress = false; W.next = W.pawns[X]; W.step(30);
      C.check('B2 R6: no write while a swap machine runs, nor while the HUD swap flags are set', quiet && quiet2 && W.slotOf() === 'disc-' + X);
    }
    W.press('UseDualitySwap');
    C.check('B2 the swap is queued into the travelling body', W.pawns[0].swap.SwapSM.state === 'SwapRecallQueued');
    W.until(() => !W.travelling(X), 12000);
    W.step(3 * FRAME_MS);
    C.check('B2 the disc leaves the list within three frames of its end', W.ctx.threeBodyTwoPucks.report().list.length === 0, JSON.stringify(W.ctx.threeBodyTwoPucks.report().list));
    W.until(() => W.idx(W.control) === X, 12000);
    C.check('B2 the owner arrives in the thrown body as today', W.idx(W.control) === X && mine().length === 0, W.log.slice(-4));
    const rep = W.ctx.threeBodyTwoPucks.report();
    C.check('B2 the disc was listed and left the list at its end, with its landing', rep.history.length === 1 && rep.history[0].body === X && rep.history[0]['distance-cm'] === 0 && rep.list.length === 0, JSON.stringify(rep.history));
    C.check('B2 no foreign change seen', rep.foreign.count === 0, JSON.stringify(rep.foreign));
  }
  // B3 R2, R6 at X's arrival, R3, the order of writes
  {
    const W = makeWorld(); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX();
    W.until(() => W.travelling(X), 3000);
    W.until(() => !W.control.puck.ability.ThrowSM.active, 1000);
    W.step(30);
    const f0 = W.frame, equip0 = W.equipCalls;
    W.held.add('DualityEquipment');
    W.until(() => W.idx(W.ps.GetNextUncontrolledAvatar()) === Y, 200);
    const fChoice = W.frame;
    const nullW = W.slotWrites.filter(w => w.frame === fChoice && w.to === null && w.who === 'script');
    C.check('B3 R2: in one look the slot to nothing, then the other body chosen, then one take-out asked', nullW.length === 1 && W.equipCalls === equip0 + 1, JSON.stringify({ n: nullW.length, e: W.equipCalls - equip0 }));
    W.step(70); W.held.delete('DualityEquipment');
    W.until(() => W.aiming(), 500);
    C.check('B3 R2: the other body\'s puck in hand and aiming while the first travels', W.aiming() && W.idx(W.ps.GetNextUncontrolledAvatar()) === Y && W.travelling(X));
    C.check('B3 R2: one take-out only (the game refused its own on the same press)', W.log.filter(l => l[0] === 'take-out' && l[2] > f0).length === 1 && W.log.some(l => l[0] === 'equip-refused' && l[1] === 'game' && l[2] > f0), JSON.stringify(W.log.filter(l => l[2] > f0)));
    W.step(100);
    W.press('Fire', 70);
    W.until(() => W.travelling(Y), 3000);
    W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    const rep = W.ctx.threeBodyTwoPucks.report();
    C.check('B3 two discs listed while both travel', W.travelling(X) && W.travelling(Y) && rep.list.length === 2, JSON.stringify(rep.list));
    C.check('B3 R1: the second thrown body selected, its disc in the slot', W.idx(W.ps.GetNextUncontrolledAvatar()) === Y && W.slotOf() === 'disc-' + Y);
    // R3: both travelling: the puck key selects the other, no item change
    const hand0 = W.control.hand, e0 = W.equipCalls;
    W.held.add('DualityEquipment');
    W.until(() => W.idx(W.ps.GetNextUncontrolledAvatar()) === X, 200);
    const fr3 = W.frame;
    W.step(70); W.held.delete('DualityEquipment'); W.step(30);
    C.check('B3 R3: the other (travelling) body selected, no take-out, the hand unchanged', W.idx(W.ps.GetNextUncontrolledAvatar()) === X && W.equipCalls === e0 && W.control.hand === hand0);
    const after = W.slotWrites.filter(w => w.frame >= fr3 && w.who === 'script');
    C.check('B3 R3/R6: the slot to nothing first, the new disc in a later look', after.length >= 2 && after[0].to === null && after[1].to && after[1].to.PawnToRedeploy === W.pawns[X] && after[1].frame > after[0].frame, JSON.stringify(after.map(w => [w.frame, w.to && String(w.to)])));
    C.check('B3 the countdown follows the slot (set up for the disc in it)', W.RM.configured === W.RM.actor && W.slotOf() === 'disc-' + X);
    C.check('B3 never a direct write from one disc to another', !W.slotWrites.some(w => w.who === 'script' && w.from && w.from.isDisc && w.to && w.to.isDisc && w.from !== w.to));
    // the swap queues into the selected travelling body and resumes at its arrival
    W.press('UseDualitySwap');
    C.check('B3 the swap queues into the selected travelling body', W.control.swap.SwapSM.state === 'SwapRecallQueued' && W.control.swap.SwapSM.TargetNextPawn === W.pawns[X]);
    W.until(() => !W.travelling(X) && !W.travelling(Y), 12000);
    W.step(600);
    const h = W.ctx.threeBodyTwoPucks.report().history;
    C.check('B3 each body arrives at its own disc', h.length === 2 && h.every(e => e['distance-cm'] === 0) && new Set(h.map(e => e.body)).size === 2, JSON.stringify(h));
    C.check('B3 no write while the machine was Targeting, Throwing or Deploying', !W.slotWrites.some(w => w.who === 'script' && ['Targeting', 'Throwing', 'Deploying'].includes(w.state)));
  }
  // B3b X arrives while Y travels and Y is selected: the slot re-registered from nothing, one look later
  {
    const W = makeWorld({ travelMs: 1500 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000);
    W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500); W.step(50); W.press('Fire', 70);
    W.until(() => W.travelling(Y), 3000);
    W.until(() => !W.travelling(X), 3000);
    const fArr = W.frame;
    W.step(30);
    C.check('B3b at X\'s arrival (the game empties the slot) Y\'s disc is put back within a look or two', W.slotOf() === 'disc-' + Y && W.RM.configured === W.RM.actor,
      JSON.stringify(W.slotWrites.filter(w => w.frame >= fArr - 1).map(w => [w.who, w.frame, w.to && String(w.to)])));
    C.check('B3b no foreign change seen at the game\'s own arrival write', W.ctx.threeBodyTwoPucks.report().foreign.count === 0);
  }
  // B4 R4: Y's puck in hand while X travels, the puck key refused 'travelling', no replay
  {
    const W = makeWorld({ travelMs: 4000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000);
    W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500); W.step(100);
    const c0 = W.cancelCalls;
    W.press('DualityEquipment'); W.step(300);
    const k = W.ctx.threeBodyPuckKey.report(), t = W.ctx.threeBodyTwoPucks.report();
    C.check('B4 R4: refused as travelling, no replay (no cancel), the puck still in hand, the selection kept', k.ignored.travelling === 1 && W.cancelCalls === c0 && W.aiming() && W.idx(W.ps.GetNextUncontrolledAvatar()) === Y && k.pullout.replays === 0,
      JSON.stringify({ ig: k.ignored, c: W.cancelCalls - c0, r: k.pullout.replays }));
    C.check('B4 R4: the refusal reported in the two-pucks step\'s state', t.refusals.counts.travelling === 1, JSON.stringify(t.refusals));
    // R6: nothing written while the machine is Targeting, even when the selected body changes to a travelling one
    const n0 = W.slotWrites.filter(w => w.who === 'script').length;
    W.next = W.pawns[X]; W.step(100); W.next = W.pawns[Y]; W.step(30);
    C.check('B4 R6: no write while Targeting (the selected body made the travelling one by an aid for 100 ms)', W.slotWrites.filter(w => w.who === 'script').length === n0 && W.aiming() && W.RM.state === 'Targeting');
    // a press with the selected body free while another travels: the game's own take-out, the step takes nothing
    W.press('AbilityCancel'); W.step(200);
    const k0 = W.ctx.threeBodyPuckKey.report().travel, g0 = W.nativeTakeOuts;
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500);
    const k1 = W.ctx.threeBodyPuckKey.report().travel;
    C.check('B4 a press with the selected body free: the game takes the puck out once, the step ignores it (selected-free)', W.aiming() && W.nativeTakeOuts === g0 + 1 && k1['take-outs'] === k0['take-outs'] && (k1.ignored['selected-free'] || 0) === (k0.ignored['selected-free'] || 0) + 1, JSON.stringify(k1));
  }
  // B5 R5: the press during the flight held and carried out; hold off: nothing; dropped by a swap, by expiry, at no disc
  for (const hold of [true, false]) {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    if (!hold) W.run(srcs.two, 'pucks-hold-off');
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.RM.state === 'Deploying', 1000); W.step(60);
    W.press('DualityEquipment');
    const t1 = W.ctx.threeBodyTwoPucks.report();
    W.until(() => W.aiming(), 1500);
    const k = W.ctx.threeBodyPuckKey.report().travel;
    if (hold) {
      C.check('B5 R5 hold on: the press in the flight held, then the other body\'s puck taken out after the disc started', t1.held !== null && W.aiming() && W.idx(W.ps.GetNextUncontrolledAvatar()) === Y && W.travelling(X) && k['held-done'] === 1 && k['take-outs'] === 1, JSON.stringify(k));
    } else {
      W.step(800);
      C.check('B5 R5 hold off: nothing happens, refused flight-hold-off', !W.inHand() && W.idx(W.ps.GetNextUncontrolledAvatar()) === X && k.ignored['flight-hold-off'] === 1 && W.ctx.threeBodyTwoPucks.report().refusals.counts['flight-hold-off'] === 1, JSON.stringify(k));
    }
  }
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    W.throwX(); W.until(() => W.RM.state === 'Deploying', 1000); W.step(60);
    W.press('DualityEquipment'); W.step(20); W.press('UseDualitySwap'); W.step(1500);
    C.check('B5 R5: a held press dropped when a swap begins', W.ctx.threeBodyPuckKey.report().travel.dropped['swap-began'] === 1 && !W.inHand(), JSON.stringify(W.ctx.threeBodyPuckKey.report().travel));
    const W2 = makeWorld({ flightMs: 5600 }); install(W2, srcs); W2.spread();
    W2.throwX(); W2.until(() => W2.RM.state === 'Deploying', 1000); W2.step(60);
    W2.press('DualityEquipment'); W2.step(6000);
    C.check('B5 R5: a held press dropped after 5 s', W2.ctx.threeBodyPuckKey.report().travel.dropped.expired === 1 && !W2.inHand(), JSON.stringify(W2.ctx.threeBodyPuckKey.report().travel));
    const W3 = makeWorld({ invalidLanding: true }); install(W3, srcs); W3.spread();
    W3.throwX(); W3.until(() => W3.RM.state === 'Deploying', 1000); W3.step(60);
    W3.press('DualityEquipment'); W3.step(1500);
    C.check('B5 R5: a held press with no disc started dropped (not-travelling)', W3.ctx.threeBodyPuckKey.report().travel.dropped['not-travelling'] === 1 && !W3.inHand(), JSON.stringify(W3.ctx.threeBodyPuckKey.report().travel));
  }
  // B6 the recalling tag kept on the player state (an accelerated redeploy): the choice refused, the slot put back
  {
    const W = makeWorld({ accelerated: true, travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.step(100);
    const k = W.ctx.threeBodyPuckKey.report().travel;
    C.check('B6 a refusal of the choice (redeploy) is counted, nothing taken out, the slot put back to the travelling selected body', k.refused.redeploy === 1 && !W.inHand() && W.slotOf() === 'disc-' + X && W.RM.configured === W.RM.actor, JSON.stringify(k));
  }
  // B7 another writer of the slot: seen once, never fought
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.throwX(); W.until(() => W.travelling(X), 3000); W.step(50);
    const n0 = W.slotWrites.filter(w => w.who === 'script').length;
    W.foreign(null);
    W.step(300);
    const rep = W.ctx.threeBodyTwoPucks.report();
    C.check('B7 a foreign write is seen and the pointer does not write against it', rep.foreign.count === 1 && W.slotWrites.filter(w => w.who === 'script').length === n0 && W.slotOf() === '-', JSON.stringify(rep.foreign));
    C.check('B7 the yield is counted in the state', rep.yielded > 10);
  }
  // B8 the swap into the free body while one travels: the pointer right whichever body the native selects after it
  for (const mode of ['old', 'third']) {
    const W = makeWorld({ travelMs: 4000, afterSwapNext: mode }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500);
    W.press('AbilityCancel'); W.step(100);
    W.press('UseDualitySwap'); W.until(() => W.idx(W.control) === Y, 1000); W.step(50);
    const next = W.idx(W.ps.GetNextUncontrolledAvatar());
    const want = next === X ? 'disc-' + X : '-';
    C.check('B8 swap into the free body (native next: ' + mode + '): the slot follows the selected body', W.slotOf() === want && (want === '-' || W.RM.configured === W.RM.actor), JSON.stringify({ next, slot: W.slotOf() }));
    C.check('B8 no swap into a travelling body', !W.log.some(l => l[0] === 'swap-into-travelling'));
  }
  // B9 removal: the game's rule back
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500); W.step(50); W.press('Fire', 70); W.until(() => W.travelling(Y), 3000);
    W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.step(60);
    C.check('B9 setup: X selected and in the slot, Y\'s disc the newest', W.slotOf() === 'disc-' + X);
    const r = W.run(srcs.two, 'pucks-remove');
    W.step(40);
    C.check('B9 removal: the factory function put back', W.LibDuality.SpawnRedeployDiscForPlayer === W.originalFactory && r.report.factory === 'put-back', JSON.stringify(r.report && r.report.factory));
    C.check('B9 removal: the slot to the newest running disc (nothing first, the disc at the next look), the timer off after', W.slotOf() === 'disc-' + Y && W.RM.configured === W.RM.actor && W.intervals.size === 0, JSON.stringify(r.removed));
    C.check('B9 removal: the list empty', r.report.list.length === 0 && W.ctx.threeBodyTwoPucks.discs().length === 0);
    W.until(() => !W.travelling(X) && !W.travelling(Y), 9000); W.step(400);
    W.throwX(); W.until(() => W.travelling(W.idx(W.ps.GetNextUncontrolledAvatar())), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    const n0 = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.press('DualityEquipment'); W.step(400);
    C.check('B9 after removal a press during the travel changes nothing (the game refuses the puck)', !W.inHand() && W.idx(W.ps.GetNextUncontrolledAvatar()) === n0);
  }
  // B10 the engine's refusals: no two-argument Add, no GetControlRotation; the stand-in refuses both
  {
    const W = makeWorld(); install(W, srcs); W.spread();
    W.throwX(); W.step(3000);
    C.check('B10 no step called a two-argument delegate Add or GetControlRotation', W.refusals.add2 === 0 && W.refusals.controlRotation === 0, JSON.stringify(W.refusals));
    let a = null, b = null;
    try { W.pawns[0].swap.SwapSM.OnFixedTickBP.Add(W.ctx, () => 1); } catch (e) { a = String(e.message); }
    try { W.pc.GetControlRotation(); } catch (e) { b = String(e.message); }
    C.check('B10 the stand-in refuses a two-argument Add with a closure and GetControlRotation', a === ADD_REFUSAL && b === 'function is not defined on type');
    const code = (srcs.two + '\n' + srcs.key + '\n' + srcs.drive).split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    // The controller's GetControlRotation is refused; the pawn's (the game's own form, bundle 82344) is the driver's view read.
    C.check('B10 the code (comment lines aside) calls neither form', !/\.Add\([^)]*,/.test(code) && !/\b(pc|LocalRangeController|controller)\.GetControlRotation/.test(code) &&
      !/GetControlRotation/.test(srcs.two + srcs.key));
  }
  // B11 one look per engine frame (the stand-in runs every timer twice a frame)
  {
    const W = makeWorld(); install(W, srcs);
    const f0 = W.frame, l0 = W.ctx.threeBodyTwoPucks.report().looks;
    W.step(70);
    const r = W.ctx.threeBodyTwoPucks.report();
    C.check('B11 one look per engine frame', r.looks - l0 === W.frame - f0 && r.runs >= 2 * (W.frame - f0), JSON.stringify({ looks: r.looks - l0, frames: W.frame - f0, runs: r.runs }));
  }
  // B14 the key step's guard against a second take-out: the game's own take-out already begun when the step would ask
  // one (the stand-in's game never does this on its own: here the write of nothing is made to start it, a test aid)
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.run(srcs.two, 'pucks-remove'); W.step(30);
    const e0 = W.equipCalls;
    W.held.add('DualityEquipment');
    W.ctx.threeBodyPuckKey.travelLook({ frame: W.frame, hold: true, flight: false, travelling: [W.pawns[X]], note() {}, setHeld() {},
      write: a => { W.ps.SetActiveRedeployActor(a); W.control.pending = W.control.puck; return W.ps.GetActiveRedeployActor() === a; } });
    W.held.delete('DualityEquipment');
    const k = W.ctx.threeBodyPuckKey.report().travel;
    C.check('B14 the game\'s take-out already begun: the step asks none (game-took-out), the other body chosen', W.equipCalls === e0 && k['game-took-out'] === 1 && W.idx(W.ps.GetNextUncontrolledAvatar()) === Y, JSON.stringify(k));
    // (added by the independent checker) R8: a removal with nothing to finish (the slot already the newest disc) turns the timer off at once
    C.check('B14 R8: the removal with nothing to finish leaves no timer running', W.intervals.size === 0 && W.ctx.threeBodyTwoPucks.report()['timer-set'] === false, JSON.stringify({ n: W.intervals.size }));
  }
  // B16 (added by the independent checker) R8: a removal while a puck flies leaves the flying puck registered (the game's own write, bundle 68122)
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    W.throwX(); W.until(() => W.slotOf() === 'proj', 3000);
    const seen = W.slotOf(), w0 = W.slotWrites.filter(w => w.who === 'script').length;
    const r = W.run(srcs.two, 'pucks-remove'); W.step(40);
    C.check('B16 R8: the removal during a flight writes nothing over the flying puck', seen === 'proj' && W.slotOf() === 'proj' && W.slotWrites.filter(w => w.who === 'script').length === w0 && W.intervals.size === 0,
      JSON.stringify({ seen, now: W.slotOf(), removed: r.removed }));
  }
  // B15 (added by the independent checker) R2: the other body dead: refused 'other-dead' before any write; the slot kept
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.pawns[Y].alive = false;
    const e0 = W.equipCalls, w0 = W.slotWrites.filter(w => w.who === 'script').length;
    W.press('DualityEquipment'); W.step(200);
    const k = W.ctx.threeBodyPuckKey.report().travel;
    C.check('B15 R2: the other body dead: no write, no choice, no take-out, refused other-dead', W.slotWrites.filter(w => w.who === 'script').length === w0 && W.equipCalls === e0 &&
      W.idx(W.ps.GetNextUncontrolledAvatar()) === X && W.slotOf() === 'disc-' + X && (k.refused || {})['other-dead'] === 1, JSON.stringify(k));
  }
  // B17 (fix round, F1) a swap that permutes ps.AvatarStates: the step stays installed, the new order is counted, the slot
  // pointer follows the new selected body, and a disc is still named by its body (identity, not place)
  for (const mode of ['old', 'third']) {
    const W = makeWorld({ travelMs: 4000, afterSwapNext: mode, permuteOnSwap: true }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar()), Y = [1, 2].find(i => i !== X);
    W.throwX(); W.until(() => W.travelling(X), 3000); W.until(() => !W.control.puck.ability.ThrowSM.active, 1000); W.step(30);
    W.press('DualityEquipment'); W.until(() => W.aiming(), 500);
    W.press('AbilityCancel'); W.step(100);
    W.press('UseDualitySwap'); W.until(() => W.idx(W.control) === Y, 1000); W.step(50);
    const rep = W.ctx.threeBodyTwoPucks.report();
    const permuted = W.log.some(l => l[0] === 'list-permuted') && JSON.stringify(W.order().map(s => W.idx(s.pawn))) !== '[0,1,2]';
    C.check('B17 F1: a swap that permutes the list (native next: ' + mode + '): the step stays installed, the new order counted', permuted && rep.active === true && rep.removed === false &&
      rep['order-changes'] >= 1 && JSON.stringify(rep.order) === JSON.stringify(W.order().map(s => W.idx(s.pawn))), JSON.stringify({ permuted, active: rep.active, why: rep.why, n: rep['order-changes'], order: rep.order }));
    const next = W.idx(W.ps.GetNextUncontrolledAvatar());
    const want = next === X ? 'disc-' + X : '-';
    C.check('B17 F1: after the permutation the slot pointer is right for the new selected body (native next: ' + mode + ')', W.slotOf() === want && (want === '-' || W.RM.configured === W.RM.actor), JSON.stringify({ next, slot: W.slotOf() }));
    W.until(() => !W.travelling(X), 6000); W.step(60);
    const h = W.ctx.threeBodyTwoPucks.report().history;
    C.check('B17 F1: the disc that ended is named by its body, not by its place now (native next: ' + mode + ')', h.length === 1 && h[0].body === X && h[0]['distance-cm'] === 0, JSON.stringify(h));
  }
  // B18 (fix round, F1) a real change of the set of bodies: one gone, or a new one in the place of one: removed as before
  for (const how of ['one-gone', 'a-new-one']) {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    W.step(50);
    const o = W.order();
    if (how === 'one-gone') W.setOrder(o.slice(0, 2));
    else { const q = { i: 9, alive: true, toString: () => '[BP_Spectre_Pawn_FT_C_199 - <<ASpectrePlayerPawn>>]' }; W.setOrder([o[0], o[1], { pawn: q, getPawn: () => q, getAvatarId: () => 9 }]); }
    W.step(30);
    const rep = W.ctx.threeBodyTwoPucks.report();
    C.check('B18 F1: the set of bodies changed (' + how + '): the step removes itself (roster-changed), the factory put back, no timer', rep.removed === true && rep.why === 'roster-changed' &&
      W.LibDuality.SpawnRedeployDiscForPlayer === W.originalFactory && W.intervals.size === 0, JSON.stringify({ removed: rep.removed, why: rep.why, n: W.intervals.size }));
  }
  // B19 (fix round, F4) R5: a held press dropped when an aim begins during the flight (test aid: the puck put in hand for
  // three frames while the first puck flies); nothing is carried out after the disc started
  {
    const W = makeWorld({ travelMs: 3000 }); install(W, srcs); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.throwX(); W.until(() => W.RM.state === 'Deploying', 1000); W.step(30);
    W.press('DualityEquipment');
    const held = W.ctx.threeBodyTwoPucks.report().held !== null && W.RM.state === 'Deploying';
    const p = W.control;
    p.hand = p.puck; W.step(3 * FRAME_MS); p.hand = p.pistol;
    W.until(() => W.travelling(X), 2000); W.step(700);
    const k = W.ctx.threeBodyPuckKey.report().travel;
    C.check('B19 F4 R5: a held press dropped when an aim begins in the flight; nothing carried out after the disc started', held && (k.dropped || {})['aim-began'] === 1 && (k['held-done'] || 0) === 0 &&
      (k['take-outs'] || 0) === 0 && !W.inHand() && W.idx(W.ps.GetNextUncontrolledAvatar()) === X && W.ctx.threeBodyTwoPucks.report().held === null, JSON.stringify({ held, k }));
  }
  // B12 the key step without the two-pucks step: version 3 and R4 only (the travel look never called)
  {
    const W = makeWorld({ travelMs: 3000 }); W.run(srcs.key, ''); W.spread();
    const X = W.idx(W.ps.GetNextUncontrolledAvatar());
    W.throwX(); W.until(() => W.travelling(X), 3000); W.step(400);
    W.press('DualityEquipment'); W.step(400);
    C.check('B12 without the two-pucks step a press during the travel changes nothing', !W.inHand() && W.idx(W.ps.GetNextUncontrolledAvatar()) === X && W.ctx.threeBodyPuckKey.report().travel.looks === 0);
  }
}

// ------------------------------------------------------------------ (c) R7: the changed blocks alone
function blockOf(src, start, end) { const i = src.indexOf(start), j = src.indexOf(end, i); return i >= 0 && j > i ? src.slice(i, j) : null; }
function r7(C, srcs) {
  const valid = o => !!o && !o.dead;
  const mk = (name, body) => ({ name, PawnToRedeploy: body, toString: () => name, NiagaraTrail: { trail: name } });
  const bodies = ['b0', 'b1', 'b2'];
  const dX = mk('discX', 'b1'), dY = mk('discY', 'b2'), proj = mk('proj', null);
  // paint
  const pb = blockOf(srcs.paint, '  const actor=read(()=>ps.GetActiveRedeployActor());', '  // Records of an owner');
  C.check('(c) the paint step\'s changed block found', !!pb);
  if (pb) {
    const run = (slot, listed, flights) => {
      const f = new Function('read', 'valid', 'ps', 'LibDuality', 'global', 'flightOf', 'now', 'lastHandAt', 'lastHandTarget', 'HAND_MEMORY_MS', 'next', 'bodyOf', 'subjects',
        'let flight=null;\n' + pb + '\nreturn flight;');
      const subjects = [], fo = new Map();
      const two = listed === null ? undefined : { discs: () => listed, flights: () => flights };
      f(g => { try { return g(); } catch (e) { return null; } }, valid, { GetActiveRedeployActor: () => slot }, { GetRedeployDisc: () => (slot && slot.name.startsWith('disc') ? slot : null) },
        { threeBodyTwoPucks: two }, fo, () => 0, -1e9, null, 1000, 1, b => bodies.indexOf(b), subjects);
      return subjects.map(s => s[0] + ':' + s[1].name + ':' + s[2]);
    };
    C.check('(c) paint: both listed discs are subjects in their own bodies\' colours (the slot holds X)', JSON.stringify(run(dX, [dX, dY], [])) === JSON.stringify(['disc:discX:1', 'disc:discY:2']), JSON.stringify(run(dX, [dX, dY], [])));
    C.check('(c) paint: a listed disc keeps its colour with the slot empty', JSON.stringify(run(null, [dX], [])) === JSON.stringify(['disc:discX:1']));
    C.check('(c) paint: a listed flight stays a subject after the slot was emptied', JSON.stringify(run(null, [], [proj])) === JSON.stringify(['flight:proj:1']));
    C.check('(c) paint: without the two-pucks step only the slot (version 4)', JSON.stringify(run(dY, null, null)) === JSON.stringify(['disc:discY:2']));
  }
  const cb = blockOf(srcs.colours, '  const actor=read(()=>ps.GetActiveRedeployActor());', '  tickMarkers();');
  C.check('(c) the colours step\'s changed block found', !!cb);
  if (cb) {
    const run = (slot, listed, flights) => {
      const calls = [];
      const f = new Function('read', 'valid', 'ps', 'LibDuality', 'global', 'flightOf', 'discOf', 'now', 'lastHandAt', 'lastHandTarget', 'HAND_MEMORY_MS', 'next', 'bodyOf', 'handle', 'niagaraOf', 'assetName', 'ASSET', 'niagaraIo', 'lastSig', 'find', 'entries', 'counts', 'firstLook', 'materialIo',
        'let flight=null,disc=null;\n' + cb + '\nreturn disc;');
      const two = listed === null ? undefined : { discs: () => listed, flights: () => flights };
      f(g => { try { return g(); } catch (e) { return null; } }, valid, { GetActiveRedeployActor: () => slot }, { GetRedeployDisc: () => (slot && slot.name.startsWith('disc') ? slot : null) },
        { threeBodyTwoPucks: two }, new Map(), new Map(), () => 0, -1e9, null, 1000, 'b0', b => b, (kind, obj, s, target) => calls.push(kind + ':' + (obj.trail || obj.c || obj) + ':' + target),
        d => [{ c: d.name + '-path' }], c => 'ns_duality_recall_path', { path: 'ns_duality_recall_path', ring: 'ns_duality_recall_spawn' }, c => ({}), null, () => null, [], { 'disc-emissive': { skipped: 0 } }, () => ({}), () => ({}));
      return calls;
    };
    C.check('(c) colours: both listed discs get their path in their own bodies\' colours', JSON.stringify(run(dX, [dX, dY], [])) === JSON.stringify(['path:discX-path:b1', 'path:discY-path:b2']), JSON.stringify(run(dX, [dX, dY], [])));
    C.check('(c) colours: a listed flight keeps its trail after the slot was emptied', JSON.stringify(run(null, [], [proj])) === JSON.stringify(['trail:proj:b0']), JSON.stringify(run(null, [], [proj])));
    C.check('(c) colours: without the two-pucks step only the slot (version 2)', JSON.stringify(run(dY, null, null)) === JSON.stringify(['path:discY-path:b2']));
  }
}

// ------------------------------------------------------------------ (d) the driver through its trials
const PLAN_TRIALS = ['p1', 'g1', 'c1', 't5on', 't5off', 't2', 't6', 'z1'];
function driveTrial(W, srcs, name, secs) {
  const start = W.run(srcs.drive, 'start-' + name);
  W.step((secs || 14) * 1000);
  return { start, trial: W.run(srcs.drive, 'trial-' + name), end: W.run(srcs.drive, 'end-' + name), rows: [1, 2, 3, 4, 5].map(p => W.run(srcs.drive, 'rows-' + name + '-' + p)) };
}
function driver(C, srcs) {
  const W = makeWorld({ travelMs: 2600 }); install(W, srcs); W.spread();
  const fields = W.run(srcs.drive, 'fields');
  C.check('(d) fields: every read answered, none threw in the stand-in', fields.fields && !JSON.stringify(fields.fields).includes('ERROR') && fields.fields.bodies.length === 3, JSON.stringify(fields).slice(0, 300));
  W.run(srcs.two, 'pucks-remove');
  const out = {};
  for (const name of PLAN_TRIALS) {
    if (name === 'c1') { W.run(srcs.two, 'pucks-install'); out.follow1 = W.run(SHOT_SRC, 'follow-on'); }
    if (name === 't5on') { out.shots1 = W.run(SHOT_SRC, 'state'); W.run(SHOT_SRC, 'follow-off'); }
    if (name === 't2') out.follow2 = W.run(SHOT_SRC, 'follow-on');
    if (name === 't6') { out.shots2 = W.run(SHOT_SRC, 'state'); W.run(SHOT_SRC, 'follow-off'); }
    if (name === 't5off') W.run(srcs.two, 'pucks-hold-off');
    if (name === 't2') { W.run(srcs.two, 'pucks-hold-on'); W.spread(); }
    if (name === 't6') W.spread();
    if (name === 'z1') W.run(srcs.two, 'pucks-remove');
    out[name] = driveTrial(W, srcs, name);
    const t = out[name].trial;
    C.check('(d) trial ' + name + ' started and ended done, no timeout, no error', out[name].start.started === true && t.ended === 'done' && t.timeouts.length === 0 && t.errors.length === 0, JSON.stringify({ s: out[name].start.error, e: t.ended, to: t.timeouts, er: t.errors }));
  }
  const F = n => out[n].trial.findings;
  C.check('(d) p1: the aid write of nothing leaves the machine idle and the disc running', F('p1')['aid-null'] && F('p1')['aid-null'].after === 'None' && F('p1')['aid-null']['x-remaining'] > 0, JSON.stringify(F('p1')['aid-null']));
  C.check('(d) p1: re-registering from idle: Traveling', F('p1')['aid-register'] && F('p1')['aid-register'].state === 'Traveling', JSON.stringify(F('p1')['aid-register']));
  // F2: the clock of the redeploy machine: set while X travels, -1 after the write of nothing, set again (fixed-tick time
  // plus the disc's time left) after the re-registration from idle
  const ck = k => F('p1')[k] || {};
  const near = c => typeof c.finish === 'number' && typeof c.now === 'number' && typeof c['x-remaining'] === 'number' && Math.abs(c.finish - (c.now + c['x-remaining'])) <= 0.02;
  C.check('(d) p1 F2: before the write of nothing the finish time is the fixed-tick time plus the disc\'s time left', near(ck('clock-before')) && ck('clock-before').duration > 0, JSON.stringify(ck('clock-before')));
  C.check('(d) p1 F2: after the write of nothing the finish time and the duration are -1 (the machine exited)', ck('clock-null').finish === -1 && ck('clock-null').duration === -1, JSON.stringify(ck('clock-null')));
  C.check('(d) p1 F2: after the re-registration the set-up ran again: finish time = fixed-tick time + the disc\'s time left', near(ck('clock-register')) && ck('clock-register').duration > 0 && ck('clock-register').state === 'Traveling', JSON.stringify(ck('clock-register')));
  C.check('(d) fields: the clock\'s reads and the view read answered', typeof fields.fields['redeploy-finish-time'] === 'number' && typeof fields.fields['redeploy-duration'] === 'number' &&
    typeof fields.fields['fixed-tick-time'] === 'number' && fields.fields.bodies.every(b => Array.isArray(b.view)), JSON.stringify(fields.fields).slice(0, 300));
  // F3: the pictures
  const pics = n => out[n].trial.pictures || [];
  C.check('(d) F3: the picture probe followed in c1 and t2', out.follow1 && out.follow1.following === true && out.follow2 && out.follow2.following === true);
  C.check('(d) F3: c1 took its one picture (the swap queued, X travelling)', pics('c1').length === 1 && pics('c1')[0].taken === true && pics('c1')[0].label === 'x-travels', JSON.stringify(pics('c1')));
  C.check('(d) F3: t2 took a picture at each landing and each arrival', JSON.stringify(pics('t2').map(p => p.label)) === JSON.stringify(['x-landed', 'y-landed', 'x-arrived', 'y-arrived']) &&
    pics('t2').every(p => p.taken === true), JSON.stringify(pics('t2')));
  const aided = pics('c1').concat(pics('t2')).filter(p => /^test-aid/.test(String(p.aid)));
  C.check('(d) F3: every view aid written back, or said why not', aided.length >= 1 && aided.every(p => /^test-aid: written back|^not written back: the body in control changed/.test(String(p.back))), JSON.stringify(aided));
  C.check('(d) F3: no picture taken in the other trials', ['p1', 'g1', 't5on', 't5off', 't6', 'z1'].every(n => pics(n).length === 0));
  // the picture probe's list is kept across its replies in one script context: the two lists joined without repeats
  const asked = [out.shots1, out.shots2].reduce((a, s) => a.concat(((s && s.asked) || []).filter(x => !a.some(y => JSON.stringify(y) === JSON.stringify(x)))), []);
  C.check('(d) F3: the pictures the engine was asked for are the driver\'s (count and labels)', W.consoleShots === 5 && asked.length === 5 &&
    asked.every(a => /^twopucks (c1|t2) /.test(a[1])), JSON.stringify({ shots: W.consoleShots, asked }));
  // F1: the driver names bodies by identity when the list's order changes
  const f1 = W.run(srcs.drive, 'fields').fields;
  W.setOrder(W.order().reverse());
  const f2 = W.run(srcs.drive, 'fields').fields;
  C.check('(d) F1: after a permutation of the list the driver names the same bodies (in control, next), the change counted', f1['in-control'] === f2['in-control'] && f1.next === f2.next &&
    f1['in-control'] === W.idx(W.control) && f2.roster && f2.roster['order-changes'] >= 1, JSON.stringify({ f1: [f1['in-control'], f1.next], f2: [f2['in-control'], f2.next, f2.roster] }));
  C.check('(d) p1: C7 shut (the disc in the slot): no puck in hand', F('p1')['c7shut-hand'] !== 32, JSON.stringify(F('p1')));
  C.check('(d) p1: the choice from a timer chooses the other body', F('p1')['aid-choose'] && F('p1')['aid-choose'].chosen === true && F('p1')['aid-choose'].next === F('p1').y);
  C.check('(d) p1: C7 open: the puck came into the hand', typeof F('p1')['c7open-out-ms'] === 'number');
  C.check('(d) c1: in the thrown body after the swap', typeof F('c1')['in-x-ms'] === 'number');
  C.check('(d) t5on: the other puck out while X travels; T4 refused (puck kept, selection kept)', F('t5on')['y-out-x-travelling'] === true && F('t5on')['t4-hand'] === 32 && F('t5on')['t4-next'] === F('t5on').y, JSON.stringify(F('t5on')));
  C.check('(d) t5off: nothing after the press in the flight', F('t5off')['after-hand'] !== 32 && F('t5off')['after-next'] === F('t5off').x, JSON.stringify(F('t5off')));
  C.check('(d) t2: Y\'s puck out while X travelled (the reader\'s R2 line)', typeof F('t2')['y-out-ms'] === 'number' && F('t2')['y-out-x-travelling'] === true, JSON.stringify(F('t2')));
  C.check('(d) t2: two discs alive, R3 selects X with no item change, the swap lands in X', F('t2')['two-alive'] === true && F('t2')['t3-next'] === F('t2').x && F('t2')['t3-hand'] !== 32 && typeof F('t2')['in-x-ms'] === 'number', JSON.stringify(F('t2')));
  C.check('(d) t6: X arrived with Y\'s puck in the air; T4 refused', F('t6')['x-arrived-with-y-in-air'] === true && F('t6')['t4-hand'] === 32 && F('t6')['t4-next'] === F('t6').y, JSON.stringify(F('t6')));
  C.check('(d) z1: after removal a press during the travel changes nothing', F('z1')['after-hand'] !== 32 && F('z1')['after-next'] === F('z1').x, JSON.stringify(F('z1')));
  const rowsOK = PLAN_TRIALS.every(n => out[n].rows[0].rows && out[n].rows[0].rows.length > 5 && out[n].rows.every(r => JSON.stringify(r).length < 6900));
  C.check('(d) every trial has rows, every reply under 6,900 bytes', rowsOK);
  // (added by the independent checker) the reader's H line: g1's rows with no gap over 150 ms
  const g1rows = out.g1.rows.reduce((a, r) => a.concat(Array.isArray(r.rows) ? r.rows : []), []);
  const g1gap = g1rows.slice(1).reduce((m, r, i) => Math.max(m, r[0] - g1rows[i][0]), 0);
  C.check('(d) g1: rows with no gap over 150 ms (the reader\'s H line)', g1rows.length > 5 && g1gap <= 150, JSON.stringify({ rows: g1rows.length, gap: g1gap }));
  return out;
}

// ------------------------------------------------------------------ (e) the planted faults
const FAULTS = [
  ['two', 'the pointer writes disc to disc directly', "  if(cur!==null)write(null,want?'nothing-before-disc':'selected-free');\n  else if(S.nulledFrame!==S.frame)write(want,'selected-travels');", "  write(want,'direct');"],
  ['two', 'the pointer writes while the machine is Targeting', "(st==='Targeting'||st==='Throwing'||st==='Deploying')?", "(st==='Throwing'||st==='Deploying')?"],
  ['two', 'the pointer ignores a swap', "(swapRunning()?'swap':(hudSwap()?'swap-flags':", "(false?'swap':(false?'swap-flags':"],
  ['two', 'the disc in the same look as the write of nothing', "  else if(S.nulledFrame!==S.frame)write(want,'selected-travels');", "  else write(want,'selected-travels');"],
  ['two', 'a foreign change fought', "   if(s.every((v,i)=>v===S.yieldSig[i])){S.yielded++;S.after=cur;return;}", "   if(false){S.yielded++;}"],
  ['two', 'the disc not leaving the list at its end', "   if(running(x))continue;", "   if(valid(x.disc))continue;"],
  ['two', 'the factory not put back at removal', "LibDuality.SpawnRedeployDiscForPlayer=prev;S.factory='put-back';", "S.factory='put-back';"],
  ['two', 'the removal leaves the slot as it is', "    if(cur!==null&&newest!==null){write(null,'removal');S.finishing={want:newest,looks:0};out.finishing=true;}\n    else write(newest,'removal');", "    out.finishing=false;"],
  ['two', 'inert check of three bodies dropped', "if(states.length!==3||expected!==3)return inert(", "if(states.length<2)return inert("],
  ['two', 'two looks a frame', "  if(f!==null){if(f===S.frame)return;S.frame=f;}\n  S.looks++;\n  if(S.finishing)", "  if(f!==null){S.frame=f;}\n  S.looks++;\n  if(S.finishing)"],
  ['two', 'the key step\'s look not called', "  if(key&&typeof key.travelLook==='function'){", "  if(false){"],
  ['two', 'the hold on by default dropped', "S={installed:false,active:false,removed:false,why:'',hold:true,", "S={installed:false,active:false,removed:false,why:'',hold:false,"],
  ['two', 'the factory wrapper lists nothing', "   try{if(S.active&&disc)addDisc(disc);}catch(e){fail('list',e);}", "   "],
  ['two', 'a delegate Add with two arguments (the engine refuses it)', "  LibDuality.SpawnRedeployDiscForPlayer=mine;", "  LibDuality.SpawnRedeployDiscForPlayer=mine;\n  pc.PlayerState.RedeploySM.IsActive&&swaps[0].OnFixedTickBP.Add(api,()=>look());"],
  ['key', 'R4 dropped', "  if(otherTravels(now.pawn)){S.ignored.travelling++;", "  if(false){S.ignored.travelling++;"],
  ['key', 'R2 takes the puck out before the choice', "  if(ctx.write(null,'key-'+how)!==true)return refuse('write-failed');\n  let r;\n  try{r=chooseOther(ps);}", "  pawn.EquipItemBySlot(PUCK_SLOT);if(ctx.write(null,'key-'+how)!==true)return refuse('write-failed');\n  let r;\n  try{r=chooseOther(ps);}"],
  ['key', 'R2 without the write of nothing', "  if(ctx.write(null,'key-'+how)!==true)return refuse('write-failed');", ""],
  ['key', 'R3 takes a puck out for a travelling body', "  if(travelling.includes(o.pawn)){T['selected-travelling']++;", "  if(false){T['selected-travelling']++;"],
  ['key', 'R5 the hold ignored', "    if(ctx.hold===true){T.held=", "    if(false){T.held="],
  ['key', 'R5 the held press carried out during the flight', "    else if(!flight){T.held=null;ctx.setHeld(null);T['held-done']++;", "    else {T.held=null;ctx.setHeld(null);T['held-done']++;"],
  ['key', 'R5 never expires', "    if(Date.now()-T.held.at>HOLD_MS)drop='expired';", "    if(false)drop='expired';"],
  ['key', 'R5 not dropped by a swap', "    else if(swapRunning()||hudSwap())drop='swap-began';", ""],
  ['key', 'R5 a held press not checked for a travelling body at the carrying out', "  if(!travelling.includes(next)){tcount('dropped','not-travelling');", "  if(false){tcount('dropped','not-travelling');"],
  ['key', 'a second take-out when the game took it', "  if(isPuck(h)||isPuck(pend)){T['game-took-out']++;", "  if(false){T['game-took-out']++;"],
  ['key', 'a press with the selected body free taken by the travel look', "   if(!travelling.includes(read(()=>ps.GetNextUncontrolledAvatar()))){tcount('ignored','selected-free');return;}", ""],
  ['key', 'the flight not read from the throw machine', "(thr!==null&&thr!=='Equipping'&&thr!==AIM_STATE)", "false"],
  ['paint', 'paint: listed discs not taken', "  for(const d of listedDiscs)if(valid(d)&&!discs.includes(d))discs.push(d);", ""],
  ['paint', 'paint: listed flights not taken', "  for(const a of listedFlights)if(valid(a)&&!flying.includes(a))flying.push(a);", ""],
  ['colours', 'colours: listed discs not taken', "  for(const x of listedDiscs)if(valid(x)&&!ds.includes(x))ds.push(x);", ""],
  ['colours', 'colours: listed flights not taken', "  for(const a of listedFlights)if(valid(a)&&!flying.includes(a))flying.push(a);", ""],
  ['drive', 'drive: the disc step never sees the disc', "  disc:{name:'disc',do:()=>{},until:c=>{if(travelling(c,c.x)){", "  disc:{name:'disc',do:()=>{},until:c=>{if(false){"],
  ['drive', 'drive: t2 fires Y before its puck is out', "S.disc,...picture('x-landed'),press('press',PUCK,'puck-r2'),yout,", "S.disc,...picture('x-landed'),press('press',PUCK,'puck-r2'),"],
  ['drive', 'drive: the aid re-registers nothing', "try{ps.SetActiveRedeployActor(c.xdisc);}", "try{}"],
  // added by the independent checker (each was missed before its check was added)
  ['two', 'removal: the timer left running when nothing is to finish', "  if(!S.finishing&&timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}\n  S.removal=out;", "  S.removal=out;"],
  ['key', 'R2: a dead other body not refused', "  if(read(()=>o.pawn.IsAlive())!==true)return refuse('other-dead');\n", "\n"],
  ['drive', 'drive: rows every 1000 ms instead of 100', "ROW_MS=100,", "ROW_MS=1000,"],
  ['two', 'removal: a flying puck written over', "   if(cur&&!read(()=>LibDuality.GetRedeployDisc(ps)))out.flight=", "   if(false)out.flight="],
  // added in the fix round (F1 to F4)
  ['two', 'F1: the step ends when only the order of the list changed (the check before the fix)',
    "  if(now_.length!==3||new Set(now_).size!==3||!now_.every(p=>!!p&&pawns.includes(p)))return false;", "  if(now_.length!==3||!now_.every((p,i)=>p===pawns[i]))return false;"],
  ['two', 'F1: a changed set of bodies not noticed', "  if(now_.length!==3||new Set(now_).size!==3||!now_.every(p=>!!p&&pawns.includes(p)))return false;", "  if(false)return false;"],
  ['two', 'F1: a new order not counted', "   S.orders.count++;S.orders.last=", "   S.orders.last="],
  ['drive', 'F1: the driver names bodies by their place in the list now', "const pawns=()=>{const R=roster();return R?R.pawns:live();};", "const pawns=()=>live();"],
  ['drive', 'F2: the clock after the re-registration read before it',
    "{name:'aid-register',do:c=>{let err=null;try{ps.SetActiveRedeployActor(c.xdisc);}catch(e){err=bad(e);}F(c,'clock-register',clock(c));",
    "{name:'aid-register',do:c=>{F(c,'clock-register',clock(c));let err=null;try{ps.SetActiveRedeployActor(c.xdisc);}catch(e){err=bad(e);}"],
  ['drive', 'F2: the clock after the write of nothing not read', "F(c,'clock-null',clock(c));", ""],
  ['drive', 'F3: t2 takes no picture after Y\'s landing', "   ...picture('y-landed'),", "   "],
  ['drive', 'F3: c1 takes no picture', "press('swap',SWAP,'swap'),...picture('x-travels'),", "press('swap',SWAP,'swap'),"],
  ['drive', 'F3: the view aid never written back (and not said)', "    if(now_!==rec.body)rec.back=", "    if(true){}else if(now_!==rec.body)rec.back="],
  ['key', 'F4: R5 not dropped when an aim begins', "    else if(puckIn||thr==='Equipping'||thr===AIM_STATE)drop='aim-began';\n", ""]
];

function runAll(srcs, quiet) {
  const C = checker();
  try { scenarios(C, srcs); } catch (e) { C.check('(b) the scenarios ran without throwing', false, e.stack); }
  try { r7(C, srcs); } catch (e) { C.check('(c) R7 ran without throwing', false, e.stack); }
  let out = null;
  try { out = driver(C, srcs); } catch (e) { C.check('(d) the driver ran without throwing', false, e.stack); }
  C.out = out;
  return C;
}

if (require.main !== module) { module.exports = { makeWorld, install, SRC0, FILES }; return; }

const C = checker();
const pre = predecessors(C);
const main = runAll(SRC0);
C.passed += main.passed; C.failed += main.failed; C.fails.push(...main.fails);
let caught = 0;
for (const [file, name, a, b] of FAULTS) {
  const srcs = Object.assign({}, SRC0);
  if (srcs[file].split(a).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  srcs[file] = srcs[file].replace(a, () => b);
  const r = runAll(srcs, true);
  if (r.failed > 0) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed + ' check(s) fail, first: ' + r.fails[0].slice(0, 160)); }
  else console.log('fault NOT caught: ' + name);
}
for (const f of C.fails) console.log('  FAIL ' + f);
console.log('predecessors: ' + pre.join(' | '));
console.log(C.passed + ' passed, ' + C.failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(C.failed || caught !== FAULTS.length ? 1 : 0);
