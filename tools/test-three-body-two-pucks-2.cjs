// Offline test of stage 15's second issue (three bodies, the second puck while the first body travels):
//   mod/candidate/three-body-two-pucks-2.js      (A1 the arrival from the factory's record; A4 the header on the countdown)
//   mod/candidate/three-body-puck-key-6.js       (A2 a press after the release with the puck still in hand)
//   mod/candidate/restore-local-puck-order-2.js  (A3 the disc registered again once it runs; optional)
//   mod/probe/three-body-two-pucks-drive-2.js    (the driver of session twopucks2, through all its trials)
// Run: node tools/test-three-body-two-pucks-2.cjs [--quick]   (--quick: (b) and (c) only, no children, no faults; never a pass)
//
// (a) Earlier tests over the new files, each in a child process, nothing of them edited on disk:
//     tools/test-three-body-puck-key-2.cjs over version 6 (VERSION read back to 3; its 66 planted faults);
//     tools/test-three-body-two-pucks.cjs (stage 15's first test: its stand-in, scenarios, R7 blocks and driver) with
//     its two step files replaced by version 2 and version 6 and their check texts and version numbers read back; its
//     own children run as they do. The planted faults of that test whose text the new versions no longer hold are
//     listed (named below, NOT_PLACED_EXPECTED) and must be exactly those; its one check of version 5's rule that A2
//     changes (B19, named below, FAIL_EXPECTED) must fail, and no other.
// (b) A second stand-in (ours; it shows the steps' logic against what twopucks1 measured, never what native code does):
//     - the REAL local factory mod/restore-local-puck.js runs in it (registers the disc before it starts it, writes its
//       record at OnRedeployFinished): a disc spawned has no time left until StartPawnRedeploy;
//     - the throw as twopucks1 g1 measured it: the throw machine Release at Fire with the puck STILL the item in hand,
//       ProjectileThrownButNotActive with the projectile registered 230 ms later, CooldownState and the hand changed
//       500 ms after the throw ("keeps the thrown puck as the item in hand for half a second"), the machine ended at
//       560 ms, the projectile exploding at 720 ms into the factory;
//     - a body is moved, OnRedeployFinished broadcast and the slot emptied only one frame after the frame in which its
//       disc's time ran out (so a look in that frame sees the disc ended and the body not yet moved);
//     - the travel lasts the distance over 1500 cm/s (at most 8 s); the travelling state's set-up takes the active disc
//       only when it has time left (bundle 77739-77746, 77658-77667), so the factory's own registration leaves the
//       duration and the finish time at -1; the HUD store row gets state, duration and finish at every transition;
//     - while Targeting, the machine's time left is the predicted duration for the selected body to the point the view
//       aims at (bundle 77759-77761, 16201-16203); a 'wall' option makes headings in a range land at the owner's feet.
//     Checks per fix; the old versions (two-pucks 1, key 5) must FAIL in it where the game showed a fault (the early
//     press not held; the arrival read early), the new pass.
// (c) The driver through its nine trials in the second stand-in (gating on states, the sweep, separate landings, the
//     arrivals, the clock and colour columns, a trial whose state never comes: not arranged and judged by nothing).
// (d) Planted faults, each a change of one new file's text, each must fail a check of (b) or (c).
// The independent checker added N12 to N15, two driver checks (the picture's view put back; a key down) and eight
// planted faults that the earlier checks did not catch (a failed redeploy's record, the range gone with a disc ending,
// a disc name given again, the order step's slot and clock guards, the driver's key-down refusal and view put-back).
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process');
const TOOLS = __dirname, ROOT = path.join(__dirname, '..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const FILES = {
  two: 'mod/candidate/three-body-two-pucks-2.js', key: 'mod/candidate/three-body-puck-key-6.js',
  order: 'mod/candidate/restore-local-puck-order-2.js', drive: 'mod/probe/three-body-two-pucks-drive-2.js'
};
const OLD = { two: rd('mod/candidate/three-body-two-pucks.js'), key: rd('mod/candidate/three-body-puck-key-5.js') };
const SRC0 = {}; for (const k of Object.keys(FILES)) SRC0[k] = rd(FILES[k]);
const FACTORY = rd('mod/restore-local-puck.js');
const SHOT_SRC = rd('mod/probe/screen-shot.js');
const ADD_REFUSAL = "Closures inherit 'this' and do not support binding; use the 1-param version of .Add";

function checker() {
  const r = { passed: 0, failed: 0, fails: [] };
  r.check = (name, ok, detail) => { if (ok) r.passed++; else { r.failed++; r.fails.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 300))); } };
  return r;
}

// ------------------------------------------------------------------ (a) earlier tests over the new files
function childRun(testFile, swaps) {
  let t = fs.readFileSync(path.join(TOOLS, testFile), 'utf8');
  for (const [a, b, n] of swaps) {
    const count = t.split(a).length - 1;
    if (count !== (n || 1)) return { line: 'the test no longer has ' + (n || 1) + ' of: ' + a.slice(0, 70) + ' (has ' + count + ')' };
    t = t.split(a).join(b);
  }
  t = '(function (__dirname, __filename) {\n' + t.replace("'use strict';", '') + '\n})(' + JSON.stringify(TOOLS) + ', ' + JSON.stringify(path.join(TOOLS, testFile)) + ');\n';
  const run = cp.spawnSync(process.execPath, ['-'], { input: t, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: TOOLS });
  const lines = String(run.stdout || '').trim().split('\n');
  return { line: lines[lines.length - 1] || '', lines, err: String(run.stderr || '').slice(0, 300) };
}
// The first test's planted faults whose text version 2 or version 6 no longer holds (A2 changed these two lines).
const NOT_PLACED_EXPECTED = ['the flight not read from the throw machine', 'F4: R5 not dropped when an aim begins'];
// The first test's one check that holds version 5's rule A2 changes: its test aid puts the puck in hand (no aim of the
// throw machine) during the flight and wants the held press dropped as 'aim-began'. Under A2 only Equipping or Targeting
// is an aim, so version 6 keeps the press held (as the game showed it must: the thrown puck stays in hand after the
// release). It must fail, and it alone.
const FAIL_EXPECTED = ['B19 F4 R5: a held press dropped when an aim begins in the flight; nothing carried out after the disc started'];
function earlier(C) {
  const vk = "const SRC = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-puck-key-2.js'), 'utf8');";
  const k = childRun('test-three-body-puck-key-2.cjs', [[vk, 'const SRC = ' + JSON.stringify(SRC0.key.replace(' const VERSION=6,', ' const VERSION=3,')) + ';']]);
  C.check('(a) version 3\'s test over the key step\'s version 6 (its 66 faults)', /^(\d+) passed, 0 failed; 66 of 66 faults caught$/.test(k.line) && Number(k.line.split(' ')[0]) >= 600, k.line + ' ' + (k.lines || []).filter(l => /NOT caught|NOT PLACED|FAIL/.test(l)).slice(0, 4).join(' | ') + ' ' + k.err);
  const f = childRun('test-three-body-two-pucks.cjs', [
    ["two: 'mod/candidate/three-body-two-pucks.js', key: 'mod/candidate/three-body-puck-key-5.js',", "two: 'mod/candidate/three-body-two-pucks-2.js', key: 'mod/candidate/three-body-puck-key-6.js',"],
    ["SRC0.key.replace('const VERSION=5,', 'const VERSION=3,')", "SRC0.key.replace('const VERSION=6,', 'const VERSION=3,')"],
    ["r.key.check === 'three-body-puck-key:5:cancel:installed' && r.key.version === 5", "r.key.check === 'three-body-puck-key:6:cancel:installed' && r.key.version === 6"],
    ["r.two.check === 'three-body-two-pucks:1:installed'", "r.two.check === 'three-body-two-pucks:2:installed'"],
    // run from standard input, require.main is not this module: the guard that makes it a module is taken out
    ['if (require.main !== module) {', 'if (false) {']]);
  const m = /^(\d+) passed, (\d+) failed; (\d+) of (\d+) faults caught$/.exec(f.line);
  const notPlaced = (f.lines || []).filter(l => /^FAULT NOT PLACED/.test(l)).map(l => l.replace(/^FAULT NOT PLACED \(the text is not found once\): /, ''));
  const notCaught = (f.lines || []).filter(l => /^fault NOT caught/.test(l));
  const failed = (f.lines || []).filter(l => /^  FAIL /.test(l)).map(l => l.replace(/^  FAIL /, '').split(': {')[0]);
  C.check('(a) the first test over version 2 and version 6: every check passes but B19 (version 5\'s rule A2 changes)', !!m && Number(m[2]) === FAIL_EXPECTED.length && Number(m[1]) >= 110 &&
    JSON.stringify(failed) === JSON.stringify(FAIL_EXPECTED), f.line + ' ' + JSON.stringify(failed).slice(0, 400) + ' ' + f.err);
  C.check('(a) the first test\'s faults: all placed are caught; the not placed are exactly the two lines A2 changed', !!m && notCaught.length === 0 &&
    JSON.stringify(notPlaced.sort()) === JSON.stringify(NOT_PLACED_EXPECTED.slice().sort()) && Number(m[3]) === Number(m[4]) - NOT_PLACED_EXPECTED.length,
    JSON.stringify({ line: f.line, notPlaced, notCaught }));
  return [k.line, f.line];
}

// ------------------------------------------------------------------ (b) the second stand-in
const FRAME_MS = 7, SPEED = 1500, MAX_TRAVEL = 8;
const ENUM = { Targeting: 1, Throwing: 2, Deploying: 3, Traveling: 4 };
function makeWorld(opt) {
  // (the checker added: failDeploy, the game's failure path, OnRedeployFinished(false) and no move, bundle 42381; sameName,
  // every disc with one name, as a name the engine gives again; keysDown, the keys the controller reads as down)
  opt = Object.assign({ handMs: 500, ptbnaMs: 230, machineEndMs: 560, flightMs: 720, R: 1200, wall: null, startDelayFrames: 0, travelMs: null, afterSwapNext: 'old', failDeploy: false, sameName: false }, opt || {});
  const W = { t: 1000000, frame: 1000, intervals: new Map(), nextId: 1, log: [], refusals: { add2: 0, controlRotation: 0 }, slotWrites: [], opt, keysDown: new Set(), viewLog: [],
    view: { Pitch: 0, Yaw: 180, Roll: 0 }, consoleShots: 0, nativeTakeOuts: 0, discs: [], projectiles: [], setups: [] };
  const delegate = () => { const d = { fns: [], Add(...a) { if (a.length !== 1) { W.refusals.add2++; throw Error(ADD_REFUSAL); } d.fns.push(a[0]); }, Remove(f) { const i = d.fns.indexOf(f); if (i >= 0) d.fns.splice(i, 1); }, Broadcast(...a) { for (const f of d.fns.slice()) f(...a); } }; return d; };
  const hasTag = (set, name) => { for (const t of set) if (t === name || t.startsWith(name + '.')) return true; return false; };
  class FGameplayTag { constructor() { this.TagName = ''; } }
  class FKey { constructor() { this.KeyName = ''; } }
  const vec = (X, Y, Z) => ({ X, Y, Z });
  const dist = (a, b) => Math.hypot(a.X - b.X, a.Y - b.Y);
  const travelS = (p, loc) => Math.min(MAX_TRAVEL, dist(p.loc, loc) / SPEED);
  function machine(name) {
    const m = { name, active: false, state: null, OnFixedTickBP: delegate(), IsActive: () => m.active, GetCurrentStateName: () => m.active ? m.state : 'None', toString: () => '[' + name + ' - <<UStateMachine>>]' };
    return m;
  }
  const pawns = [], states = [];
  const ps = { tags: new Set(), toString: () => '[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]' };
  const asc = { toString: () => '[ASC]' };
  for (let i = 0; i < 3; i++) {
    const p = { i, tags: new Set(), alive: true, loc: vec(i * 3000, -8000, 90), hand: null, pending: null, dead: false, toString: () => '[BP_Spectre_Pawn_FT_C_' + (100 + i) + ' - <<ASpectrePlayerPawn>>]' };
    const pistol = { GetSlot: () => 1, toString: () => '[BP_Pistol_SemiAuto_C_' + (200 + i) + ' - <<ASpectreWeapon>>]' };
    const tm = machine('RT_ThrowSM_' + i);
    const ability = { ThrowSM: tm, bIsActive: false, K2_CancelAbility() { cancelThrow(p); }, toString: () => '[JSGA_RedeployThrow_' + (300 + i) + ']' };
    const puck = { ability, GetSlot: () => 32, GetPrimaryAbilityInstance: () => ability, SetHasBeenEquipped() {}, GetItemEquipProgress: () => 1, GetCurrentState: () => 3, toString: () => '[BP_DualityPuck_C_' + (400 + i) + ']' };
    const sm = machine('SwapSM_' + i); sm.TargetNextPawn = null;
    const swap = { SwapSM: sm, toString: () => '[GA_Swap_C_' + (500 + i) + ' - <<USpectreAbility>>]' };
    p.hand = pistol;
    Object.assign(p, { pistol, puck, swap,
      GetPrimaryEquippedItem: () => p.hand, IsAlive: () => p.alive, K2_GetActorLocation: () => vec(p.loc.X, p.loc.Y, p.loc.Z), getLocation: () => p.loc,
      hasTag: t => hasTag(p.tags, t.TagName), EquipItemBySlot: s => nativeEquip(p, s, 'script'),
      AvatarState: { GetAllInventoryItems: () => ({ OutItems: [pistol, puck] }) }, GetOwningPlayerState: () => ps, K2_GetAbilitySystemComponent: () => asc,
      GetSpectreAbilitySystemComponent: () => ({ ActivatableAbilities: { Items: [{ ReplicatedInstances: [swap] }] } }),
      ForceViewRotation(r) { W.view = { Pitch: r.Pitch, Yaw: r.Yaw, Roll: 0 }; W.viewLog.push([W.t, r.Pitch, r.Yaw]); }, GetControlRotation: () => Object.assign({}, W.view),
      GetMesh1P: () => ({ AnimScriptInstance: { Montage_Play: () => 1 } }), Mesh: { AnimScriptInstance: { Montage_Play: () => 1 } }, IsFirstPerson: () => true, HolsterItem() {} });
    Object.defineProperty(p, 'PendingPrimaryItem', { get: () => p.pending });
    pawns.push(p);
    states.push({ pawn: p, getPawn: () => p, getAvatarId: () => i + 1, hasTag: () => false, toString: () => '[BP_SpectreAvatarState_C_' + (600 + i) + ']' });
  }
  let order = states.slice();
  W.control = pawns[0]; W.next = pawns[1];
  const hud = { owner: ps, isSwapInProgress: false, isSwapPending: false, redeployState: 0, redeployDuration: -1, redeployFinishTime: -1, isRedeployInProgress: false };
  const RM = { active: false, state: null, actor: null, RedeployFinishTime: -1, RedeployDuration: -1, PredictedRedeployDuration: -1,
    IsActive: () => RM.active, GetCurrentStateName: () => RM.active ? RM.state : 'None',
    GetRedeployTimeRemaining: () => (RM.active && RM.state === 'Targeting') ? RM.PredictedRedeployDuration : (getActive() && getActive().isDisc ? getActive().GetRedeployTimeRemaining() : 0),
    GetRedeployDuration: () => (RM.active && RM.state === 'Targeting') ? RM.PredictedRedeployDuration : (getActive() && getActive().isDisc ? getActive().GetRedeployDuration() : RM.RedeployDuration) };
  const inProgress = () => hasTag(ps.tags, 'Ability.Recalling') || pawns.some(p => hasTag(p.tags, 'Ability.Recalling')) || (RM.active && ['Throwing', 'Traveling', 'Deploying'].includes(RM.state));
  function store() { hud.redeployState = RM.active ? ENUM[RM.state] || 0 : 0; hud.redeployDuration = RM.RedeployDuration; hud.redeployFinishTime = RM.RedeployFinishTime; hud.isRedeployInProgress = inProgress(); }
  function rmTo(s) {
    if (!RM.active || RM.state !== s) {
      RM.active = true; RM.state = s;
      // the travelling state's set-up (77658-77667): only with an active disc that has time left (77739-77746)
      if (s === 'Traveling') { const a = getActive(); if (a && a.isDisc) { RM.RedeployDuration = a.GetRedeployDuration(); RM.RedeployFinishTime = W.t / 1000 + a.GetRedeployTimeRemaining(); W.setups.push({ t: W.t, disc: a, left: a.GetRedeployTimeRemaining() }); } }
    }
    store();
  }
  function exitSM() { RM.active = false; RM.state = null; RM.RedeployDuration = -1; RM.RedeployFinishTime = -1; }
  function beginIdle() { if (!getActive()) { if (RM.active) exitSM(); } store(); }
  function setActive(a, who) {
    W.slotWrites.push({ who, from: RM.actor, to: a, frame: W.frame, state: RM.active ? RM.state : 'None' });
    if (RM.actor !== a) { RM.actor = a; if (a && a.isDisc) rmTo('Traveling'); else if (a && a.isProjectile) rmTo('Deploying'); else beginIdle(); }
  }
  function getActive() { const a = RM.actor; if (a && a.isDisc) return a.GetRedeployTimeRemaining() > 0 ? a : null; return a; }
  Object.assign(ps, {
    getValidAvatarStates: () => order.slice(), GetNextUncontrolledAvatar: () => W.next, SetActiveRedeployActor: a => setActive(a, W.who || 'script'), GetActiveRedeployActor: getActive,
    IsRedeployInProgress: inProgress, RedeploySM: RM, hasTag: t => hasTag(ps.tags, t.TagName), GetTeamNum: () => 0,
    UpdateNextAvatarState() { const c = order.findIndex(s => s.pawn === W.control); for (const k of [1, 2]) { const s = order[(c + k) % order.length]; if (s && s.pawn !== W.control && s.pawn.alive) { W.next = s.pawn; return; } } } });
  Object.defineProperty(ps, 'AvatarStates', { get: () => order.slice(), set: v => { order = Array.from(v); } });
  const pc = { PlayerState: ps, K2_GetPawn: () => W.control, IsInputKeyDown: k => !!k && W.keysDown.has(k.KeyName), SetControlRotation(r) { W.view = { Pitch: r.Pitch, Yaw: r.Yaw, Roll: 0 }; },
    GetControlRotation() { W.refusals.controlRotation++; throw Error('function is not defined on type'); }, toString: () => '[BP_SpectreShootingRangeController_C_1 - <<ASpectrePlayerController>>]' };
  const world = { toString: () => '[ShootingRange_P]' };
  let serial = 0;
  // ---- the disc as the engine spawns it: no time left until StartPawnRedeploy
  function spawnDisc(owner, transform) {
    const d = { isDisc: true, dead: false, started: false, ended: false, finished: false, PawnToRedeploy: null, PawnDeployLocation: null, OnRedeployFinished: delegate(), OnRedeployTimerChanged: delegate(),
      SpawnedActorDataComponent: { GetSourcePlayerState: () => ps }, GetInstigator: () => owner, K2_DestroyActor() { d.dead = true; },
      K2_GetActorLocation: () => vec(transform.loc.X, transform.loc.Y, transform.loc.Z), toString: () => '[AC_DualityRedeployDisc_C_' + (opt.sameName ? 7777 : ++serial + 7000) + ' - <<ASpectreStatefulActor>>]' };
    const name = String(d); d.toString = () => name;
    d.GetRedeployTimeRemaining = () => (!d.started || d.ended || d.dead || W.t < d.begin) ? 0 : Math.max(0, (d.end - W.t) / 1000);
    d.GetRedeployDuration = () => d.started ? d.duration / 1000 : 0;
    d.StartPawnRedeploy = (target) => {
      d.PawnToRedeploy = target; d.ActorToRedeploy = target; d.started = true;
      d.duration = opt.travelMs || Math.max(0.05, travelS(target, d.PawnDeployLocation.Location)) * 1000;
      d.begin = W.t + opt.startDelayFrames * FRAME_MS; d.end = d.begin + d.duration;
      target.tags.add('Ability.Status.Ethereal');
    };
    W.discs.push(d);
    return d;
  }
  // ---- the throw as twopucks1 g1 measured it
  function aimLanding(p) {
    const y = W.view.Yaw, a = y * Math.PI / 180;
    if (opt.wall && ((y - opt.wall[0] + 360) % 360) <= ((opt.wall[1] - opt.wall[0] + 360) % 360)) return vec(p.loc.X + 50 * Math.cos(a), p.loc.Y + 50 * Math.sin(a), 90);
    return vec(p.loc.X + opt.R * Math.cos(a), p.loc.Y + opt.R * Math.sin(a), 90);
  }
  function throwFrom(p) {
    const tm = p.puck.ability.ThrowSM;
    tm.state = 'Release';
    p.tags.add('Ability.Recalling');
    rmTo('Throwing');
    const proj = { isProjectile: true, dead: false, thrower: p, landAt: W.t + opt.flightMs, landing: aimLanding(p), toString: () => '[GAP_RedeployThrowProjectile_C_' + (++serial + 8000) + ' - <<AActor>>]' };
    W.projectiles.push(proj); W.lastThrow = { t: W.t, landing: proj.landing };
    W.later(opt.ptbnaMs, () => { if (tm.active) tm.state = 'ProjectileThrownButNotActive'; p.tags.add('Ability.Status.BlockRecall'); W.who = 'game-throw'; setActive(proj, 'game-throw'); W.who = null; });
    W.later(opt.handMs, () => { if (tm.active) tm.state = 'CooldownState'; if (p.hand === p.puck) p.hand = p.pistol; });
    W.later(opt.machineEndMs, () => { tm.active = false; tm.state = null; p.puck.ability.bIsActive = false; });
  }
  const discClass = { GetDefaultObject: () => ({ RedeployBehavior: 0 }) };
  function explode(proj) {
    const p = proj.thrower;
    p.tags.delete('Ability.Status.BlockRecall'); p.tags.delete('Ability.Recalling');
    proj.dead = true;
    const next = ps.GetNextUncontrolledAvatar();
    if (next && next.alive) LibDuality.SpawnRedeployDiscForPlayer(ps, p.puck, discClass, { Location: proj.landing, Rotation: {}, IsValid: () => true }, 1);
    if (RM.actor === proj) { W.who = 'game-destroyed'; setActive(null, 'game-destroyed'); W.who = null; }
  }
  function endDiscs() {
    for (const d of W.discs) {
      if (!d.started || d.dead || d.finished) continue;
      if (d.ended) {
        // one frame after its end was visible: the move, the broadcast (42358, 42374), the slot emptied (42377)
        d.finished = true;
        const b = d.PawnToRedeploy, L = d.PawnDeployLocation.Location;
        if (!opt.failDeploy) b.loc = vec(L.X, L.Y, 90);
        b.tags.delete('Ability.Status.Ethereal');
        d.OnRedeployFinished.Broadcast(!opt.failDeploy);
        W.who = 'game-arrival'; setActive(null, 'game-arrival'); W.who = null;
        W.later(125, () => { d.dead = true; });
      } else if (W.t >= d.end) { d.ended = true; if (RM.actor === d) store(); }
    }
  }
  function canActivate(p) {
    const tm = p.puck.ability.ThrowSM, nx = ps.GetNextUncontrolledAvatar();
    return !LibDuality.GetRedeployDisc(ps) && !tm.active && !!nx && !hasTag(nx.tags, 'Ability.Status.Ethereal') && nx.alive && !inProgress() && !hasTag(p.tags, 'Ability.Status.BlockRecall');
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
    if (RM.active && RM.state === 'Targeting') { RM.active = false; beginIdle(); if (getActive()) rmTo(getActive().isDisc ? 'Traveling' : 'Deploying'); }
    W.later(20, () => { if (p.hand === p.puck) p.hand = p.pistol; });
  }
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
    W.next = W.opt.afterSwapNext === 'old' ? from : pawns.find(q => q !== target && q !== from);
    W.log.push(['swapped', pawns.indexOf(target), W.frame]);
  }
  function queueTick() {
    for (const p of pawns) {
      const sm = p.swap.SwapSM;
      if (!sm.active || sm.state !== 'SwapRecallQueued' || inProgress()) continue;
      const target = ps.GetNextUncontrolledAvatar();
      if (target !== sm.TargetNextPawn) { sm.active = false; sm.state = null; hud.isSwapInProgress = false; hud.isSwapPending = false; W.log.push(['swap-cancelled', W.frame]); continue; }
      sm.state = 'StartTransfer'; hud.isSwapPending = false; W.later(200, () => transfer(p, target));
    }
  }
  const held = new Set(); let prevHeld = new Set();
  W.input = (pcArg, action, how) => { if (how === 0) held.add(action); else held.delete(action); };
  function inputTick() {
    const p = W.control;
    for (const a of held) {
      if (prevHeld.has(a)) continue;
      const tm = p.puck.ability.ThrowSM;
      if (a === 'DualityEquipment') { if (p.hand !== p.puck && !tm.active) nativeEquip(p, 32, 'game'); }
      else if (a === 'Fire') { if (p.hand === p.puck && tm.active && tm.state === 'Targeting') throwFrom(p); }
      else if (a === 'AbilityCancel') { if (p.hand === p.puck && tm.active && (tm.state === 'Targeting' || tm.state === 'Equipping')) cancelThrow(p); }
      else if (a === 'UseDualitySwap') swapPress();
    }
    prevHeld = new Set(held);
  }
  function predict() {
    const p = W.control, tm = p.puck.ability.ThrowSM;
    if (RM.active && RM.state === 'Targeting' && tm.active && tm.state === 'Targeting') RM.PredictedRedeployDuration = travelS(W.next, aimLanding(p));
  }
  const later = []; W.later = (ms, fn) => later.push({ at: W.t + ms, fn });
  function gameTick() {
    inputTick();
    for (const job of later.slice().sort((a, b) => a.at - b.at)) if (job.at <= W.t) { later.splice(later.indexOf(job), 1); job.fn(); }
    for (const proj of W.projectiles) if (!proj.dead && W.t >= proj.landAt) explode(proj);
    endDiscs();
    predict();
    queueTick();
    for (const m of pawns.flatMap(p => [p.swap.SwapSM, p.puck.ability.ThrowSM])) if (m.active) m.OnFixedTickBP.Broadcast();
  }
  W.step = ms => { const end = W.t + (ms === undefined ? FRAME_MS : ms); while (W.t < end) { W.t += FRAME_MS; W.frame++; gameTick(); for (const fn of Array.from(W.intervals.values())) { fn(); fn(); } } };
  W.until = (pred, cap) => { const end = W.t + (cap || 10000); while (W.t < end) { W.step(); if (pred()) return true; } return false; };
  const LibDuality = {
    SpawnRedeployDiscForPlayer() { W.log.push(['shipped-factory']); return null; },
    GetRedeployDisc: () => { const a = getActive(); return a && a.isDisc ? a : null; },
    CanPawnTeleportToLocation: () => true,
    GetRedeployDurationForPawnWithScale: (p, loc, s) => travelS(p, loc) * (s === undefined ? 1 : s),
    GetNearestValidSpawnLocation: (loc) => ({ Location: vec(loc.X, loc.Y, 90), Rotation: {}, IsValid: () => true })
  };
  const ctx = {
    GWorld: world, LocalRangeController: pc, global: null, console,
    Date: { now: () => W.t }, Math, JSON, String, Number, Array, Object, Set, Map, Error, RegExp, isNaN, parseInt, Boolean, Symbol, Infinity, NaN,
    setInterval: fn => { const id = W.nextId++; W.intervals.set(id, fn); return id; }, clearInterval: id => { W.intervals.delete(id); },
    setTimeout: (fn, ms) => { W.later(ms || 0, fn); return 0; },
    IsValidUObject: o => !!o && !o.dead,
    LibSystem: { GetFrameCount: () => W.frame, GetPathName: o => String(o) },
    LibFixedTick: { GetCurrentFrame: () => W.frame, GetCurrentTime: () => W.t / 1000 },
    LibScript: { GetCurrentTime: () => W.t / 1000 },
    LibJavascript: { GetNetMode: () => 0 },
    LibGameplay: { GetPlayerController: () => pc, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => 3 }), GetCurrentLevelName: () => 'ShootingRange_P', GetTimeSeconds: () => W.t / 1000 },
    LibSpectreGameplay: { IsPlayerActionHeld: (pawn, action) => pawn === W.control && held.has(action) },
    LibSpectre: { SpectreSpawnActor: (psA, cls, transform, ascA, team, arr, src, owner) => spawnDisc(owner, transform) },
    FTransform: { makeTransform: (loc, rot) => ({ loc, rot }) },
    FVector: { makeVector: (X, Y, Z) => vec(X, Y, Z), upVector: vec(0, 0, 1) },
    LibDuality, UJavascriptLibrary: { IsPendingKill: o => !!o && !!o.dead },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': (pcArg, a, how) => W.input(pcArg, a, how), '^AAcN8ZpFIEUU5jP4ytMSocxbD': () => {} },
    FRotator: { makeRotator: (p, y, r) => ({ Pitch: p, Yaw: y, Roll: r }) }, FGameplayTag, FKey,
    UKismetSystemLibrary: { ExecuteConsoleCommand: (w, cmd) => { if (/^shot/.test(cmd)) W.consoleShots++; } }
  };
  ctx.global = ctx;
  ctx.debug = { MobXStore: { players: new Map([[1, hud]]) } };
  vm.createContext(ctx);
  W.ctx = ctx; W.ps = ps; W.pc = pc; W.pawns = pawns; W.RM = RM; W.hud = hud; W.LibDuality = LibDuality; W.held = held;
  W.run = (src, word) => { ctx.scriptStageWord = word === undefined ? '' : word; const raw = vm.runInContext(src, ctx); try { return JSON.parse(raw); } catch (e) { return { raw }; } };
  W.press = (action, ms) => { held.add(action); W.step(ms || 63); held.delete(action); };
  W.inHand = () => W.control.hand === W.control.puck;
  W.aiming = () => W.inHand() && W.control.puck.ability.ThrowSM.active && W.control.puck.ability.ThrowSM.state === 'Targeting';
  W.tm = () => W.control.puck.ability.ThrowSM;
  W.travelling = b => W.discs.some(d => d.started && !d.ended && !d.dead && d.PawnToRedeploy === pawns[b]);
  W.discOf = b => W.discs.find(d => d.started && !d.ended && !d.dead && d.PawnToRedeploy === pawns[b]) || null;
  W.idx = p => pawns.indexOf(p);
  W.order = () => order.slice(); W.setOrder = v => { order = Array.from(v); };
  W.factory = () => W.run(FACTORY, '');
  W.takeOut = () => { W.press('DualityEquipment'); return W.until(() => W.aiming(), 2000); };
  W.throwX = yaw => { W.takeOut(); W.view = { Pitch: 10, Yaw: yaw === undefined ? 180 : yaw, Roll: 0 }; W.step(200); held.add('Fire'); W.step(FRAME_MS); W.fireAt = W.t; W.step(63); held.delete('Fire'); };
  W.shotsStandIn = () => {
    // stand-ins of the paint and colours steps' reports (the driver's colour column counts them)
    const NAMES = ['alpha', 'beta', 'omega'];
    const live = () => W.discs.filter(d => d.started && !d.ended && !d.dead);
    ctx.threeBodyPuckPaint = { report: () => ({ slots: live().map(d => ({ part: 'disc', shows: NAMES[W.idx(d.PawnToRedeploy)] })) }) };
    ctx.localThreeBodyColours = { report: () => ({ parts: { path: { entries: live().map(d => ({ live: true, target: W.idx(d.PawnToRedeploy), 'target-name': NAMES[W.idx(d.PawnToRedeploy)] })) } } }) };
  };
  return W;
}
function install(W, srcs, withOrder) {
  const r = { factory: W.factory() };
  if (withOrder === 'below') r.order = W.run(srcs.order, 'order-on');
  r.key = W.run(srcs.key, '');
  r.two = W.run(srcs.two, '');
  if (withOrder === 'above') r.order = W.run(srcs.order, 'order-on');
  return r;
}
const two = W => W.ctx.threeBodyTwoPucks.report();
const keyRep = W => W.ctx.threeBodyPuckKey.report();
const sumObj = o => Object.values(o || {}).reduce((a, b) => a + b, 0);

// A1: where the step's history puts the arrival, in the second stand-in
function arrival(srcs) {
  const W = makeWorld(); install(W, srcs);
  W.throwX(180);
  const X = 1, landing = W.lastThrow.landing;
  W.until(() => two(W).history.length >= 1, 12000);
  W.step(300);
  const h = two(W).history[0] || {};
  const d = Array.isArray(h.arrived) ? Math.hypot(h.arrived[0] - landing.X, h.arrived[1] - landing.Y) : null;
  return { h, d, X, moved: W.pawns[X].loc.X === landing.X };
}
// A2: a press 150 ms after the fire tap with the thrown puck still in hand
function early(srcs, hold, atMs) {
  const W = makeWorld(); install(W, srcs);
  if (hold === false) W.run(srcs.two, 'pucks-hold-off');
  W.throwX(180);
  const fire = W.fireAt;
  W.until(() => W.t - fire >= (atMs || 150), 2000);
  const at = { hand: W.inHand(), thr: W.tm().active ? W.tm().state : null, disc: W.travelling(1) };
  const k0 = keyRep(W), ign0 = sumObj(k0.ignored), tt0 = k0['to-travel'] || 0, tp0 = (k0.travel || {}).presses || 0;
  W.press('DualityEquipment');
  const k1 = keyRep(W);
  W.until(() => W.travelling(1), 3000);
  W.step(500);
  const k2 = keyRep(W);
  return { W, at, next: W.idx(W.next), hand: W.inHand(), x: W.travelling(1), ignored: sumObj(k1.ignored) - ign0, toTravel: (k1['to-travel'] || 0) - tt0, travelPresses: ((k1.travel || {}).presses || 0) - tp0,
    travel: k2.travel || {}, takeOuts: W.nativeTakeOuts };
}

function scenarios(C, srcs) {
  // N1 install
  {
    const W = makeWorld(); const r = install(W, srcs);
    C.check('N1 the factory, the key step (version 6) and the two-pucks step (version 2) install with their check texts',
      r.key.installed === true && r.key.check === 'three-body-puck-key:6:cancel:installed' && r.key.version === 6 && r.two.installed === true && r.two.check === 'three-body-two-pucks:2:installed' && r.two.version === 2,
      JSON.stringify([r.key.check, r.two.check, r.two.why]));
  }
  // N2 A1: the arrival from the factory's record; the first read kept as such
  {
    const a = arrival(srcs), h = a.h;
    C.check('N2 A1 the history\'s arrival is the factory record\'s (at the landing, success true)', h['arrival-source'] === 'factory-record' && a.d !== null && a.d <= 5 && h.success === true && h.record === true && h['distance-cm'] <= 5, JSON.stringify(h));
    C.check('N2 A1 the first read is kept, named, with its time (in this stand-in it saw the body before the move)', !!h['first-read'] && typeof h['first-read'].ms === 'number' && h['first-read']['distance-cm'] > 100, JSON.stringify(h['first-read']));
    C.check('N2 A1 the entry keeps the place read when it was written', !!h['read-at-entry'] && Array.isArray(h['read-at-entry'].at), JSON.stringify(h['read-at-entry']));
    const old = arrival({ two: OLD.two, key: OLD.key });
    C.check('N2 A1 version 1 FAILS here as in the game: its arrival is the early read (the body at its start)', old.h['distance-cm'] > 100 && old.moved === true, JSON.stringify(old.h));
  }
  // N3 A1 without a record (another factory): a later read
  {
    const W = makeWorld(); install(W, srcs);
    W.ctx.localPuckFactory.attempts.length = 0;
    const push = W.ctx.localPuckFactory.attempts.push;
    W.ctx.localPuckFactory.attempts.push = function () { const r = push.apply(this, arguments); this.length = 0; return r; };
    W.throwX(180);
    W.until(() => two(W).history.length >= 1, 12000);
    const h = two(W).history[0] || {};
    C.check('N3 A1 with no record of the disc: the entry is a later read at the landing, named so', h['arrival-source'] === 'later-read' && h['distance-cm'] <= 5 && h.record === false && h['read-at-entry'].looks >= 5, JSON.stringify(h));
  }
  // N4 A2: the early press held and carried out once the disc started
  {
    const e = early(srcs, true, 150);
    C.check('N4 A2 the press was made with the thrown puck in hand, the machine in a thrown state, no disc', e.at.hand === true && ['Release', 'ThrowProjectile', 'ProjectileThrownButNotActive'].includes(e.at.thr) && e.at.disc === false, JSON.stringify(e.at));
    C.check('N4 A2 held and carried out: the other body selected, its puck out while X travels', e.next === 2 && e.hand === true && e.x === true && e.travel.holds >= 1 && e.travel['held-done'] >= 1 && e.travel['in-hand-flight'] >= 1, JSON.stringify({ next: e.next, hand: e.hand, x: e.x, t: e.travel }));
    C.check('N4 A2 one owner per press: the tick counted it only as to-travel, never as ignored', e.toTravel === 1 && e.ignored === 0 && e.travelPresses === 1, JSON.stringify({ toTravel: e.toTravel, ignored: e.ignored, tp: e.travelPresses }));
    const o = early({ two: OLD.two, key: OLD.key, order: srcs.order, drive: srcs.drive }, true, 150);
    C.check('N4 A2 version 5 FAILS here as in the game: the early press neither held nor carried out', o.next === 1 && o.hand === false && (o.travel.holds || 0) === 0 && o.ignored === 1, JSON.stringify({ next: o.next, hand: o.hand, t: o.travel, ign: o.ignored }));
    const late = early(srcs, true, 600);
    C.check('N4 A2 a press after the puck left the hand is held too', late.at.hand === false && late.next === 2 && late.hand === true && late.toTravel <= 1 && late.ignored === 0 && late.travelPresses === 1, JSON.stringify({ at: late.at, next: late.next, hand: late.hand, tt: late.toTravel, ig: late.ignored, tp: late.travelPresses }));
    const off = early(srcs, false, 150);
    C.check('N4 A2 with the hold off the early press is refused (nothing selected, no puck out)', off.next === 1 && off.hand === false && (off.travel.ignored || {})['flight-hold-off'] === 1 && off.toTravel === 1 && off.ignored === 0, JSON.stringify({ next: off.next, t: off.travel.ignored }));
  }
  // N5 A2: the drop of a held press when an aim begins (Equipping or Targeting), not for the puck in hand alone
  {
    const W = makeWorld(); install(W, srcs);
    W.throwX(180);
    const fire = W.fireAt;
    W.until(() => W.t - fire >= 600, 2000);
    W.press('DualityEquipment');
    const heldNow = !!keyRep(W).travel.held;
    const tm = W.tm(); tm.active = true; tm.state = 'Targeting'; W.control.hand = W.control.puck;
    W.step(30);
    const t = keyRep(W).travel;
    C.check('N5 A2 a held press is dropped when an aim begins', heldNow === true && t.held === null && (t.dropped || {})['aim-began'] === 1, JSON.stringify(t.dropped));
  }
  // N6 A2: a press with the puck in hand while aiming stays version 3's (the travel look leaves it)
  {
    const W = makeWorld(); install(W, srcs);
    W.takeOut();
    const k0 = keyRep(W);
    W.press('DualityEquipment');
    W.step(400);
    const k1 = keyRep(W);
    C.check('N6 A2 a press while aiming is the tick\'s (a choice), not the travel look\'s', k1.presses === k0.presses + 1 && (k1.travel.presses || 0) === (k0.travel.presses || 0) && (k1['to-travel'] || 0) === (k0['to-travel'] || 0) && W.idx(W.next) === 2,
      JSON.stringify({ p: [k0.presses, k1.presses], tp: [k0.travel.presses, k1.travel.presses], next: W.idx(W.next) }));
  }
  // N7 two discs at once, R3, the swap queued into X, the removal (as in version 1, in the second stand-in)
  {
    const W = makeWorld(); install(W, srcs);
    W.throwX(180);
    W.until(() => W.travelling(1), 3000);
    W.press('DualityEquipment');
    W.until(() => W.aiming() && W.idx(W.next) === 2, 2000);
    W.view = { Pitch: 10, Yaw: 90, Roll: 0 }; W.step(100);
    W.press('Fire', 70);
    const both = W.until(() => W.travelling(1) && W.travelling(2), 3000);
    C.check('N7 two discs alive at once (X and Y)', both === true && two(W).list.length === 2, JSON.stringify(two(W).list));
    W.press('DualityEquipment');
    W.step(100);
    C.check('N7 R3: a press with both travelling selects the other, no puck out', !W.inHand() && W.idx(W.next) === 1, JSON.stringify({ next: W.idx(W.next) }));
    W.press('UseDualitySwap');
    W.until(() => W.idx(W.control) === 1, 9000);
    C.check('N7 the swap queued into X lands in X after its arrival (not before)', W.idx(W.control) === 1 && !W.log.some(l => l[0] === 'swap-into-travelling'), JSON.stringify(W.log.slice(-6)));
    W.until(() => two(W).history.length >= 2, 9000);
    C.check('N7 both arrivals from the factory records', two(W).history.filter(h => h['arrival-source'] === 'factory-record' && h['distance-cm'] <= 5).length === 2, JSON.stringify(two(W).history));
    const rem = W.run(srcs.two, 'pucks-remove');
    C.check('N7 the removal puts the factory back', rem.removed && rem.removed.factory === 'put-back', JSON.stringify(rem.removed));
  }
  // N8 A1: a disc ending at the removal goes into the history with what is known
  {
    const W = makeWorld(); install(W, srcs);
    W.throwX(180);
    W.until(() => W.discs.some(d => d.ended), 9000);
    const pending = two(W).ending.length;
    const r = W.run(srcs.two, 'pucks-remove');
    const h = (r.report && r.report.history) || [];
    C.check('N8 a disc ended but not yet arrived at the removal goes into the history (at-removal, its first read kept)', pending === 1 && h.length === 1 && h[0]['arrival-source'] === 'at-removal' && !!h[0]['first-read'], JSON.stringify({ pending, h }));
  }
  // N9 A3: the order step
  {
    const base = makeWorld(); install(base, srcs);
    base.throwX(180); base.until(() => base.travelling(1), 3000);
    C.check('N9 A3 without the order step the factory\'s registration leaves the clock at -1 (as measured)', base.RM.RedeployDuration === -1 && base.RM.RedeployFinishTime === -1 && base.RM.state === 'Traveling' && base.hud.redeployDuration === -1,
      JSON.stringify([base.RM.RedeployDuration, base.RM.state]));
    for (const where of ['below', 'above']) {
      const W = makeWorld(); const r = install(W, srcs, where);
      C.check('N9 A3 order step installs (' + where + ' the two-pucks step) with its check text', r.order.installed === true && r.order.check === 'restore-local-puck-order:2:installed', JSON.stringify(r.order));
      W.throwX(180); W.until(() => W.travelling(1), 3000);
      const d = W.discOf(1), left = d.GetRedeployTimeRemaining();
      C.check('N9 A3 (' + where + ') the disc registered again once running: duration and finish = now + time left, the HUD row too', W.RM.state === 'Traveling' && W.RM.RedeployDuration > 0 &&
        Math.abs(W.RM.RedeployFinishTime - (W.t / 1000 + left)) <= 0.02 && W.hud.redeployDuration > 0 && W.ps.GetActiveRedeployActor() === d, JSON.stringify([W.RM.RedeployDuration, W.RM.RedeployFinishTime, W.t / 1000 + left]));
      const o = W.ctx.localPuckOrder.report();
      C.check('N9 A3 (' + where + ') counted once, in the call; the two-pucks step saw no foreign write', o['registered-again'] === 1 && o.last[0]['in-call'] === true && two(W).foreign.count === 0, JSON.stringify({ o: o.last, f: two(W).foreign }));
    }
    // a swap queued before the registration is not resumed by it (no tick between the two writes)
    {
      const W = makeWorld(); install(W, srcs, 'above');
      W.throwX(180);
      W.until(() => W.projectiles.length && W.RM.state === 'Deploying', 2000);
      W.press('UseDualitySwap');
      W.until(() => W.travelling(1), 3000);
      W.step(50);
      C.check('N9 A3 a swap queued in the flight stays queued through the second registration', W.idx(W.control) === 0 && W.pawns[0].swap.SwapSM.state === 'SwapRecallQueued' && W.ctx.localPuckOrder.report()['with-swap-queued'] === 1,
        JSON.stringify({ c: W.idx(W.control), s: W.pawns[0].swap.SwapSM.state, log: W.log.slice(-3) }));
      W.until(() => W.idx(W.control) === 1, 9000);
      C.check('N9 A3 the queued swap lands after the arrival', W.idx(W.control) === 1 && !W.log.some(l => l[0] === 'swap-into-travelling'));
    }
    // a disc that has no time left right after its start: registered again at the first look where it has
    {
      const W = makeWorld({ startDelayFrames: 3 }); install(W, srcs, 'above');
      W.throwX(180); W.until(() => W.travelling(1), 3000); W.step(30);
      const o = W.ctx.localPuckOrder.report();
      C.check('N9 A3 a disc with no time left at its start: registered again later, out of the call', o['registered-again'] === 1 && o['no-time-left'] === 1 && o.last[0]['in-call'] === false && W.RM.RedeployDuration > 0 && o['timer-set'] === false, JSON.stringify(o));
    }
    // the word, the removal
    {
      const W = makeWorld(); install(W, srcs);
      const prev = W.LibDuality.SpawnRedeployDiscForPlayer;
      const none = W.run(srcs.order, '');
      C.check('N9 A3 without its word nothing is installed or changed', none.installed === false && W.LibDuality.SpawnRedeployDiscForPlayer === prev && !W.ctx.localPuckOrder, JSON.stringify(none));
      W.run(srcs.order, 'order-on');
      const off = W.run(srcs.order, 'order-off');
      C.check('N9 A3 order-off puts the old order back', off.off && off.off.factory === 'put-back' && W.LibDuality.SpawnRedeployDiscForPlayer === prev, JSON.stringify(off));
      W.throwX(180); W.until(() => W.travelling(1), 3000);
      C.check('N9 A3 after order-off the factory registers as before (clock -1)', W.RM.RedeployDuration === -1);
    }
  }
  // N10 A4: what the header says of the countdown
  {
    const s = srcs.two;
    C.check('N10 A4 the header no longer says the HUD keeps its countdown', !/HUD keeps its countdown/.test(s), 'found');
    C.check('N10 A4 the header says no countdown shows under the factory as it is, and why', /no countdown shows for any travel/.test(s) && s.replace(/\n\/\/ /g, ' ').includes('registers the disc before it starts it') && /77658-77667/.test(s) && /93408-93432/.test(s));
  }
  // N12 to N15 (added by the independent checker; each answers a planted fault the checks above did not see)
  // N12 A1: a failed redeploy (OnRedeployFinished(false), bundle 42381): the record's false is an arrival read at once
  {
    const W = makeWorld({ failDeploy: true }); install(W, srcs);
    W.throwX(180);
    W.until(() => two(W).history.length >= 1, 12000);
    const h = two(W).history[0] || {};
    C.check('N12 A1 a failed redeploy: the entry is the factory record\'s, success false, written within a few looks of the end', h['arrival-source'] === 'factory-record' &&
      h.success === false && h.record === true && !!h['read-at-entry'] && h['read-at-entry'].looks <= 5, JSON.stringify(h));
  }
  // N13 A1: the range gone (out of scope) with a disc ended but not yet written: the entry is kept ('at-removal')
  {
    const W = makeWorld(); install(W, srcs);
    W.throwX(180);
    W.until(() => W.discs.some(d => d.ended), 9000);
    const pending = two(W).ending.length;
    W.ctx.GWorld = { toString: () => '[OtherWorld]' };
    W.step(30);
    const r = two(W), h = r.history || [];
    C.check('N13 A1 the range gone with a disc ended: the step quits and keeps the entry (at-removal, the first read kept)', pending === 1 && r.removed === true && r.why === 'out-of-scope' &&
      h.length === 1 && h[0]['arrival-source'] === 'at-removal' && !!h[0]['first-read'], JSON.stringify({ pending, why: r.why, h }));
  }
  // N14 A1: two discs under one name (a name given again): each arrival is its own disc's record (the newest)
  {
    const W = makeWorld({ sameName: true }); install(W, srcs);
    W.throwX(180); W.until(() => two(W).history.length >= 1, 12000); W.step(300);
    W.throwX(90); const second = W.lastThrow.landing;
    W.until(() => two(W).history.length >= 2, 12000);
    const h = two(W).history[1] || {};
    const d = Array.isArray(h.arrived) ? Math.hypot(h.arrived[0] - second.X, h.arrived[1] - second.Y) : null;
    C.check('N14 A1 a second disc with the first disc\'s name: its arrival is its own record (at its own landing)', h['arrival-source'] === 'factory-record' && d !== null && d <= 5,
      JSON.stringify({ h, second }));
  }
  // N15 A3: the order step leaves alone a disc that is not in the slot after the factory, and one whose clock is set
  {
    const W = makeWorld(); install(W, srcs);
    const f = W.LibDuality.SpawnRedeployDiscForPlayer;
    W.LibDuality.SpawnRedeployDiscForPlayer = function () { const d = f.apply(this, arguments); W.ps.SetActiveRedeployActor(null); return d; };
    W.run(srcs.order, 'order-on');
    W.throwX(180); W.until(() => W.travelling(1), 3000); W.step(30);
    const o = W.ctx.localPuckOrder.report();
    C.check('N15 A3 a disc not in the slot after the factory: counted not-in-slot, not registered', o['not-in-slot'] === 1 && o['registered-again'] === 0 && o['not-traveling'] === 0,
      JSON.stringify(o));
  }
  {
    const W = makeWorld(); install(W, srcs);
    const f = W.LibDuality.SpawnRedeployDiscForPlayer;
    W.LibDuality.SpawnRedeployDiscForPlayer = function () { const d = f.apply(this, arguments); if (d) { W.ps.SetActiveRedeployActor(null); W.ps.SetActiveRedeployActor(d); } return d; };
    W.run(srcs.order, 'order-on');
    const n0 = W.slotWrites.length;
    W.throwX(180); W.until(() => W.travelling(1), 3000); W.step(30);
    const o = W.ctx.localPuckOrder.report();
    C.check('N15 A3 a disc whose clock is already set: counted already-set, no second registration', o['already-set'] === 1 && o['registered-again'] === 0 && W.RM.RedeployDuration > 0,
      JSON.stringify({ o: o.last, n: W.slotWrites.length - n0 }));
  }
  // N11 the engine refusals never met
  {
    const W = makeWorld(); install(W, srcs, 'above'); W.throwX(180); W.until(() => W.travelling(1), 3000); W.step(4000);
    C.check('N11 no two-argument delegate Add and no controller GetControlRotation', W.refusals.add2 === 0 && W.refusals.controlRotation === 0, JSON.stringify(W.refusals));
  }
}

// ------------------------------------------------------------------ (c) the driver
const TRIALS = ['g1', 'c2', 'e1', 'e2', 't2', 'e3', 't6', 'z1', 'o1'];
function driveTrial(W, srcs, name, secs) {
  const start = W.run(srcs.drive, 'start-' + name);
  W.step((secs || 20) * 1000);
  const rows = [];
  for (let p = 1; p <= 12; p++) { const r = W.run(srcs.drive, 'rows-' + name + '-' + p); if (!r.rows || !r.rows.length) break; rows.push(r); }
  return { start, trial: W.run(srcs.drive, 'trial-' + name), end: W.run(srcs.drive, 'end-' + name), rows };
}
const spread = W => { W.pawns[0].loc = { X: 0, Y: -8000, Z: 90 }; W.pawns[1].loc = { X: 3000, Y: -8000, Z: 90 }; W.pawns[2].loc = { X: 6000, Y: -8000, Z: 90 }; W.control = W.pawns[0]; W.next = W.pawns[1]; };
function driver(C, srcs) {
  const W = makeWorld({ wall: [300, 60] }); install(W, srcs); W.shotsStandIn();
  const fields = W.run(srcs.drive, 'fields');
  C.check('(c) fields: every read answered, none threw', fields.fields && !JSON.stringify(fields.fields).includes('ERROR') && fields.fields.bodies.length === 3 &&
    fields.fields.bodies.every(b => typeof b['duration-to-owner'] === 'number') && typeof fields.fields['script-time'] === 'number' && Array.isArray(fields.fields['nearest-valid-spawn']), JSON.stringify(fields).slice(0, 400));
  W.run(srcs.two, 'pucks-remove');
  const out = {};
  for (const name of TRIALS) {
    spread(W);
    if (name === 'c2') { W.run(srcs.two, 'pucks-install'); out.follow1 = W.run(SHOT_SRC, 'follow-on'); }
    if (name === 'e3') { W.run(SHOT_SRC, 'follow-off'); W.run(srcs.two, 'pucks-hold-off'); }
    if (name === 't6') W.run(srcs.two, 'pucks-hold-on');
    if (name === 'z1') W.run(srcs.two, 'pucks-remove');
    if (name === 'o1') out.order = W.run(srcs.order, 'order-on');
    const v0 = W.viewLog.length;
    out[name] = driveTrial(W, srcs, name);
    out[name].views = W.viewLog.slice(v0);
    const t = out[name].trial;
    C.check('(c) trial ' + name + ' started and ended done, no timeout, no error', out[name].start.started === true && t.ended === 'done' && t.timeouts.length === 0 && t.errors.length === 0,
      JSON.stringify({ s: out[name].start.error, e: t.ended, to: t.timeouts, er: t.errors }));
  }
  const F = n => out[n].trial.findings;
  const rowsOf = n => out[n].rows.reduce((a, r) => a.concat(r.rows), []);
  // the sweep and the landings
  const sw = F('g1')['x-sweep'] || {};
  C.check('(c) the sweep: twelve headings, one chosen by the prediction with at least the need, not in the wall', sw.ok === true && sw.by === 'prediction' && sw.samples.length === 12 && (sw.chosen > 60 && sw.chosen < 300) && sw.samples.every(s => s.length === 4), JSON.stringify(sw).slice(0, 300));
  C.check('(c) every trial\'s X landing read back from its disc, away from the owner (no throw into the wall)', TRIALS.every(n => Array.isArray(F(n)['x-landing']) && F(n)['x-throw-cm'] >= 1000), JSON.stringify(TRIALS.map(n => F(n)['x-throw-cm'])));
  C.check('(c) t2: Y\'s landing at least 5 m from X\'s, both read back', F('t2')['landings-apart-cm'] >= 500 && F('t2')['y-aim'] && F('t2')['y-aim'].ok === true, JSON.stringify([F('t2')['landings-apart-cm'], F('t2')['y-aim']]));
  // presses on their states
  const st = (n, k) => F(n)[k + '-state'] || {};
  C.check('(c) c2: the swap pressed with the machine Traveling and X with at least 1 s left', st('c2', 'swap').machine === 'Traveling' && st('c2', 'swap')['x-left'] >= 1 && typeof F('c2')['in-x-ms'] === 'number', JSON.stringify(st('c2', 'swap')));
  C.check('(c) e1: pressed 150 ms or more after Fire with the puck in hand in a thrown state, then held and carried out', F('e1')['early-after-fire-ms'] >= 150 && F('e1')['early-after-fire-ms'] < 250 && st('e1', 'early').hand === 32 &&
    ['Release', 'ThrowProjectile', 'ProjectileThrownButNotActive'].includes(st('e1', 'early').throw) && F('e1')['y-out-x-travelling'] === true, JSON.stringify({ ms: F('e1')['early-after-fire-ms'], s: st('e1', 'early') }));
  C.check('(c) e1: T4 (Y aiming, X travelling) refused: puck kept, selection kept', F('e1')['t4-hand'] === 32 && F('e1')['t4-next'] === F('e1').y, JSON.stringify(F('e1')));
  C.check('(c) e2: pressed with the puck out of the hand in the flight; held and carried out', st('e2', 'late').hand !== 32 && st('e2', 'late').flight === true && F('e2')['y-out-x-travelling'] === true, JSON.stringify(st('e2', 'late')));
  C.check('(c) e3 (hold off): the early press refused, nothing after it; X landed 3 m or more from every other body', st('e3', 'early').hand === 32 && F('e3')['after-hand'] !== 32 && F('e3')['after-next'] === F('e3').x &&
    F('e3')['x-landing-bodies-cm'].filter(v => v !== null).every(v => v >= 300), JSON.stringify(F('e3')));
  C.check('(c) t2: Y out while X travelled, two discs, R3 no puck, the swap into X after its arrival', F('t2')['y-out-x-travelling'] === true && F('t2')['two-alive'] === true && F('t2')['t3-hand'] !== 32 &&
    st('t2', 'swap').next === F('t2').x && typeof F('t2')['in-x-ms'] === 'number' && F('t2')['in-x-ms'] >= F('t2')['x-end-ms'], JSON.stringify(F('t2')));
  {
    const ctlX = rowsOf('t2').filter(r => r[5] === F('t2').x).map(r => r[0]), two2 = out.t2.end.end['two-pucks'];
    C.check('(c) t2: Y fired only with its predicted travel 0.3 s or more longer than X\'s time left; X (selected) arrived first; the owner first in X at or after X\'s end; no foreign change',
      st('t2', 'y-fire').predicted > st('t2', 'y-fire')['x-left'] + 0.3 && F('t2')['x-end-ms'] < F('t2')['y-end-ms'] && ctlX.length > 0 && ctlX[0] >= F('t2')['x-end-ms'] && two2.foreign.count === 0,
      JSON.stringify([st('t2', 'y-fire'), F('t2')['x-end-ms'], F('t2')['y-end-ms'], ctlX[0], two2.foreign]));
  }
  C.check('(c) t6: Y fired with X\'s last 0.6 s; X ended with Y in the air', st('t6', 'y-fire')['x-left'] <= 0.6 && F('t6')['x-ended-with-y-in-air'] === true && F('t6')['t4-hand'] === 32, JSON.stringify(F('t6')));
  C.check('(c) z1: after removal a press during the travel changes nothing', F('z1')['after-hand'] !== 32 && F('z1')['after-next'] === F('z1').x, JSON.stringify(F('z1')));
  // arrivals
  C.check('(c) arrivals: the factory record and the driver\'s own read 300 ms after the end, both at the landing', ['g1', 't2', 'o1'].every(n => F(n)['x-record'] && F(n)['x-record'].success === true && F(n)['x-record'].cm <= 5 && F(n)['x-arrived-cm'] <= 5) &&
    F('t2')['y-record'] && F('t2')['y-record'].success === true && F('t2')['y-arrived-cm'] <= 5, JSON.stringify(['g1', 't2', 'o1'].map(n => [F(n)['x-record'], F(n)['x-arrived-cm']])));
  // the clock column: [duration, finish, now, hud]
  const trav = n => rowsOf(n).filter(r => r[3] === 'Traveling' && Array.isArray(r[12]));
  C.check('(c) clock g1 (the factory as it is): Traveling rows with duration -1 and no HUD value', trav('g1').length >= 5 && trav('g1').every(r => r[12][0] === -1 && r[12][1] === -1 && r[12][3] === null), JSON.stringify(trav('g1').slice(0, 2)));
  C.check('(c) clock o1 (the new order): Traveling rows with the duration set and the HUD value = finish - now', trav('o1').length >= 5 && trav('o1').every(r => r[12][0] > 0 && typeof r[12][3] === 'number' && Math.abs(r[12][3] - Math.max(r[12][1] - r[12][2], 0)) <= 0.011),
    JSON.stringify(trav('o1').slice(0, 2)));
  C.check('(c) clock t2: a Traveling row with the numbers set after the step\'s re-registration', trav('t2').some(r => r[12][0] > 0), JSON.stringify(trav('t2').map(r => r[12]).slice(0, 4)));
  C.check('(c) order o1: the order step registered the trial\'s disc again', out.order && out.order.installed === true && out.o1.end.end.order && out.o1.end.end.order['registered-again'] >= 1, JSON.stringify(out.o1.end.end.order));
  // colours with two discs
  const two2 = rowsOf('t2').filter(r => String(r[10]).split(';').length === 2);
  C.check('(c) colours: rows with two discs carry each body\'s paint and colour numbers', two2.length >= 3 && two2.every(r => /^p:b1o1\|c:b1o1$/.test(r[13])), JSON.stringify(two2.slice(0, 2).map(r => [r[10], r[13]])));
  // pictures
  const pics = n => out[n].trial.pictures || [];
  C.check('(c) pictures: c2 one (x-travels), t2 four, none in the others', JSON.stringify(pics('c2').map(p => p.label)) === '["x-travels"]' &&
    JSON.stringify(pics('t2').map(p => p.label)) === JSON.stringify(['x-landed', 'y-landed', 'x-arrived', 'y-arrived']) && ['g1', 'e1', 'e2', 'e3', 't6', 'z1', 'o1'].every(n => pics(n).length === 0) && W.consoleShots === 5,
    JSON.stringify({ c2: pics('c2'), t2: pics('t2').map(p => p.label), shots: W.consoleShots }));
  C.check('(c) replies under 6,900 bytes, rows with no gap over 150 ms', TRIALS.every(n => out[n].rows.every(r => JSON.stringify(r).length < 6900) && JSON.stringify(out[n].trial).length < 6900) &&
    TRIALS.every(n => { const rs = rowsOf(n); return rs.length > 5 && rs.slice(1).every((r, i) => r[0] - rs[i][0] <= 150); }));
  // (added by the independent checker) each picture's view aid really written back: in t2, the view write right after
  // the aid's own write is the view read before the picture
  {
    const aided = pics('t2').filter(p => /^test-aid: the view written/.test(String(p.aid)) && /^test-aid: written back \(read\)/.test(String(p.back)));
    const views = out.t2.views;
    const back = aided.map(p => {
      const m = /\((-?\d+), (-?\d+)\)$/.exec(String(p.aid)); if (!m) return false;
      const i = views.findIndex(v => Math.round(v[1]) === Number(m[1]) && Math.round(v[2]) === Number(m[2]));
      const n = i >= 0 ? views[i + 1] : null;
      return !!n && Math.round(n[1]) === p.view[0] && Math.round(n[2]) === p.view[1];
    });
    C.check('(c) t2: every picture view aid written, then the view read before written back (the next view write)', aided.length >= 1 && back.every(x => x === true),
      JSON.stringify({ aided: aided.map(p => [p.label, p.aid, p.back, p.view]), back }));
  }
  // (added by the independent checker) a key down: the driver presses nothing and says so
  {
    const V = makeWorld(); install(V, srcs); spread(V);
    const start = V.run(srcs.drive, 'start-g1');
    V.keysDown.add('LeftShift');
    V.step(6000);
    const t = V.run(srcs.drive, 'trial-g1');
    const ev = (t.events || []).map(e => e[1]);
    C.check('(c) a key down after the start: no press made, the refusal recorded, the trial ended by its fatal step', start.started === true && ev.includes('refused-puck-out') &&
      !ev.some(e => /^tap-/.test(e)) && V.nativeTakeOuts === 0 && /^timeout-out$/.test(String(t.ended)), JSON.stringify({ e: t.ended, ev }));
  }
  // e1 where the puck leaves the hand at 100 ms: the early press not arranged, never made
  {
    const V = makeWorld({ handMs: 100 }); install(V, srcs); spread(V);
    const t = driveTrial(V, srcs, 'e1').trial;
    C.check('(c) not arranged: e1 with the puck out of the hand at 150 ms ends not-arranged-early, no press made', t.ended === 'not-arranged-early' && t.findings['early-ms'] === undefined && !t.events.some(e => e[1] === 'tap-early'),
      JSON.stringify({ e: t.ended, ev: t.events.map(e => e[1]) }));
  }
  // e3 with the other body standing where the best heading would land: the heading chosen lands away from it
  {
    // g1 first, so the throw's distance is known (as in the session, where g1 runs first)
    const V = makeWorld(); install(V, srcs); spread(V); driveTrial(V, srcs, 'g1'); spread(V); V.pawns[1].loc = { X: 1039, Y: -7400, Z: 90 };
    V.run(srcs.two, 'pucks-hold-off');
    const t = driveTrial(V, srcs, 'e3').trial;
    C.check('(c) e3: the landing kept 3 m or more from every body, the other body standing on the best heading', t.ended === 'done' && t.findings['x-landing-bodies-cm'].filter(v => v !== null).every(v => v >= 300) &&
      t.findings['x-sweep'].samples.some(s => s[3] < 300), JSON.stringify([t.ended, t.findings['x-landing-bodies-cm'], t.findings['x-sweep']]));
  }
  // t2 with short throws (3 m): Y's heading turned until its landing is 6 m from X's
  {
    const V = makeWorld({ R: 300 }); install(V, srcs); spread(V);
    const t = driveTrial(V, srcs, 't2').trial;
    // (travels under 2 s here: the presses after Y's throw, which X must arrive before, may not be arranged)
    C.check('(c) t2 with 3 m throws: Y\'s heading skips those near X\'s landing, the landings 5 m or more apart', (t.ended === 'done' || /^not-arranged-(t3|swap)$/.test(t.ended)) && t.findings['y-aim'].tries.some(x => x[2] === 'near') && t.findings['landings-apart-cm'] >= 500,
      JSON.stringify([t.ended, t.findings['y-aim'], t.findings['landings-apart-cm'], t.timeouts]));
  }
  // not arranged: a state that never comes (c2 with a travel of 0.6 s)
  {
    const V = makeWorld({ travelMs: 600 }); install(V, srcs); spread(V);
    const r = driveTrial(V, srcs, 'c2');
    const t = r.trial;
    C.check('(c) not arranged: c2 with a short travel ends not-arranged-swap, no swap pressed, the puck put away', t.ended === 'not-arranged-swap' && t.findings['swap-arranged'] === false && t.findings['swap-ms'] === undefined &&
      !t.events.some(e => e[1] === 'tap-swap') && !V.inHand(), JSON.stringify({ e: t.ended, f: t.findings['swap-arranged'], ev: t.events.map(e => e[1]) }));
  }
  return out;
}

// ------------------------------------------------------------------ (d) planted faults
const FAULTS = [
  ['two', 'A1: the arrival never taken from the record', "   if(r&&r.success!==undefined&&r.success!==null)source='factory-record';", "   if(false)source='factory-record';"],
  ['two', 'A1: the record not found (the disc not matched)', "if(r&&typeof r==='object'&&r.disc===name)return r;", "if(false)return r;"],
  ['two', 'A1: the arrival is the first read again', "const arrived=fromRecord?where(read(()=>r.after)):at;", "const arrived=E.at;"],
  ['two', 'A1: the first read not kept', "   'first-read':{at:E.at,ms:E.ms,frame:E.frame,'distance-cm':flat(E.at,x.landing)},\n", "\n"],
  ['two', 'A1: no later read without a record', "   else if(!r&&waited>=LATER_LOOKS)source='later-read';\n", ""],
  ['two', 'A1: an ending disc dropped at the removal', "  try{flushEnding(true);}catch(e){fail('flush',e);}", ""],
  ['two', 'A4: the header says the HUD keeps its countdown again', "under the factory as it is, no countdown shows for any travel", "the HUD keeps its countdown"],
  ['key', 'A2: the return on puck in hand in any state (version 5)', "   if(puckIn&&aiming)return;\n", "   if(puckIn)return;\n"],
  ['key', 'A2: a held press dropped for the puck in hand alone (version 5)', "    else if(aiming)drop='aim-began';", "    else if(puckIn||aiming)drop='aim-began';"],
  ['key', 'A2: the tick counts the press too', "&&!S.mustRelease&&travelOwns(now))S['to-travel']++;", "&&false)S['to-travel']++;"],
  ['key', 'A2: the tick takes the aiming press from version 3', "const travelOwns=now=>twoCurrent()&&!(now['in-hand']&&(now['throw-state']==='Equipping'||now['throw-state']===AIM_STATE));", "const travelOwns=now=>twoCurrent();"],
  ['key', 'A2: no drop when an aim begins', "    else if(aiming)drop='aim-began';", ""],
  ['key', 'A2: in-hand-flight not counted', "   if(puckIn&&THROWN.includes(thr))T['in-hand-flight']++;\n", "\n"],
  ['order', 'A3: no write of nothing first (the set-up never reruns)', "try{ps.SetActiveRedeployActor(null);ps.SetActiveRedeployActor(disc);}", "try{ps.SetActiveRedeployActor(disc);}"],
  ['order', 'A3: registered again without time left', "  if(left<=0)return false;\n", ""],
  ['order', 'A3: order-off leaves the wrapper', "LibDuality.SpawnRedeployDiscForPlayer=prev;S.factory='put-back';", "S.factory='put-back';"],
  ['order', 'A3: installs without its word', " if(own!=='order-on')return finish(", " if(false)return finish("],
  ['order', 'A3: no later look for a disc without time left', "  if(again(rec,disc))return;\n", "  again(rec,disc);return;\n"],
  ['drive', 'drive: the swap pressed without waiting on its state', "pressWhen('swap',SWAP,c=>machine()==='Traveling'&&leftOf(c,c.x)>=1.0,", "pressWhen('swap',SWAP,c=>true,"],
  ['drive', 'drive: the early press without its state', " const early=(c)=>handPuck()&&EARLY.includes(throwState(ctrl()))&&!travelling(c,c.x);", " const early=(c)=>true;"],
  ['drive', 'drive: the early press at once (no 150 ms)', "   if(Date.now()-c.fireAt<after)return false;\n", ""],
  ['drive', 'drive: the sweep ignores the owner\'s feet', "&&!(num(W.feet)&&Math.abs(s[k]-W.feet)<FEET_S)", ""],
  ['drive', 'drive: Y aimed without the distance to X\'s landing', "if(num(apart)&&apart<APART_CM){A.tries.push([yaw,apart,'near']);continue;}", ""],
  ['drive', 'drive: the arrival read at the end (no 300 ms)', "Date.now()-c.endAt[who]>=READ_AFTER_MS", "true"],
  ['drive', 'drive: the HUD value without the state rule', "const hud=ss===4&&num(sd)&&sd>0&&num(sf)&&num(t)?Math.max(sf-t,0):null;", "const hud=num(sf)&&num(t)?Math.max(sf-t,0):null;"],
  ['drive', 'drive: the colour column without paint numbers', "if(s&&s.part==='disc'){", "if(false){"],
  ['drive', 'drive: a press not arranged made anyway', "    if((s.arrange||s.fatal)&&!s.tidy&&!c.cut){", "    if(false){"],
  ['drive', 'drive: e3 landing not kept away from bodies', "&&!(num(s[3])&&s[3]<AWAY_CM)", ""],
  ['drive', 'drive: Y fired without waiting for X to arrive first', "&&num(predicted())&&predicted()>leftOf(c,c.x)+Y_AFTER_S,2500,", ",2500,"],
  // added by the independent checker (each was missed by the checks before N12 to N15 and the two driver checks it added)
  ['two', 'A1: a failed record (success false) not taken as an arrival', "if(r&&r.success!==undefined&&r.success!==null)source='factory-record';", "if(r&&r.success===true)source='factory-record';"],
  ['two', 'A1: success reported true whatever the record says', "success:r?(r.success===undefined?null:r.success):null,", "success:true,"],
  ['two', 'A1: an ending disc dropped when the range is gone', "  try{flushEnding(false);}catch(e){fail('flush',e);}\n  S.list=[];S.flights=[];", "  S.list=[];S.flights=[];"],
  ['two', 'A1: the oldest record of a disc name taken', "for(let i=list.length-1;i>=0;i--){const r=list[i];if(r&&typeof r==='object'&&r.disc===name)return r;}", "for(let i=0;i<list.length;i++){const r=list[i];if(r&&typeof r==='object'&&r.disc===name)return r;}"],
  ['order', 'A3: registered again when the slot is not the disc', "if(slot!==disc){S['not-in-slot']++;rec.result='not-in-slot: '+label(slot);return true;}", ""],
  ['order', 'A3: registered again when the clock is already set', "if(typeof dur==='number'&&dur>0){S['already-set']++;rec.result='already-set';return true;}", ""],
  ['drive', 'drive: a press made while a key is down', "  if(down.length){c.events.push([Date.now()-c.began,'refused-'+name,down.join(' ')]);return false;}\n", ""],
  ['drive', 'drive: the picture\'s view not written back', "else{writeView(rec.body,rec.prior.Pitch,rec.prior.Yaw);rec.back=", "else{rec.back="]
];

function runAll(srcs) {
  const C = checker();
  try { scenarios(C, srcs); } catch (e) { C.check('(b) the scenarios ran without throwing', false, e.stack); }
  try { driver(C, srcs); } catch (e) { C.check('(c) the driver ran without throwing', false, e.stack); }
  return C;
}

if (require.main !== module) { module.exports = { makeWorld, install, SRC0, FILES }; return; }
const C = checker();
const QUICK = process.argv.includes('--quick');
const pre = QUICK ? ['(skipped: --quick)'] : earlier(C);
const main = runAll(SRC0);
C.passed += main.passed; C.failed += main.failed; C.fails.push(...main.fails);
let caught = 0;
for (const [file, name, a, b] of (QUICK ? [] : FAULTS)) {
  const srcs = Object.assign({}, SRC0);
  if (srcs[file].split(a).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  srcs[file] = srcs[file].replace(a, () => b);
  const r = runAll(srcs);
  if (r.failed > 0) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed + ' check(s) fail, first: ' + r.fails[0].slice(0, 160)); }
  else console.log('fault NOT caught: ' + name);
}
for (const f of C.fails) console.log('  FAIL ' + f);
console.log('earlier: ' + pre.join(' | '));
console.log(C.passed + ' passed, ' + C.failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exit(QUICK || C.failed || caught !== FAULTS.length ? 1 : 0);
