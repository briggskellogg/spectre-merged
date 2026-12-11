// Offline test of the SECOND ability measuring round: mod/probe/ability-measure2-run.js, the reader
// tools/read-ability-measure2.py, the commands tools/pending/abilities/measure/run-abil2a.cmd and run-abil2b.cmd and
// their generator make_abil2_cmd.py. File-only: it starts no game and no runner, and it writes no file (the reader
// is given its files on standard input). It runs the probe in a Node vm against a stand-in of the game objects it
// touches, with a fake clock. The stand-in is mine: it shows the probe's own logic, not that the game answers so.
// It also reads, and never changes, the first round's probe and two of the first round's raw reply files in logs/,
// for the paging proof (section 6).
// usage: node tools/test-ability-measure2.cjs      exit code 0 when every check passes
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const root = path.join(__dirname, '..');
const RUN = fs.readFileSync(path.join(root, 'mod/probe/ability-measure2-run.js'), 'utf8');
const RUN1 = fs.readFileSync(path.join(root, 'mod/probe/ability-measure-run.js'), 'utf8');
const MEASURE = path.join(root, 'tools/pending/abilities/measure');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail !== undefined ? ': ' + String(detail).slice(0, 400) : '')); } };
const guarded = (label, fn) => { try { fn(); } catch (e) { check(label + ' (the group ran without throwing)', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); } };
const DAMAGE_AT = 49092;

// ---------- the stand-in game ----------
function makeGame(opt = {}) {
  const clock = { t: 5000000, seq: 0 };
  const timers = new Map();
  const g = { clock, timers, inputs: [], held: new Set(), log: [], traceEnds: [], maxStr: 0, camera: 0 };
  const cls = n => ({ name: n, toString: () => 'function ' + n + '() { [native code] }' });
  const AActor = cls('AActor'), AAbilityProjectile = cls('AAbilityProjectile'), ASpectrePlayerPawn = cls('ASpectrePlayerPawn'), UPrimitiveComponent = cls('UPrimitiveComponent');
  const actors = [];
  const add = (a, kinds) => { a.kinds = ['AActor'].concat(kinds || []); a.dead = false; actors.push(a); return a; };
  let serial = 100;
  const named = (name, kind) => '[' + name + '_' + (serial++) + ' - <<' + (kind || 'AActor') + '>>]';
  const V = (X, Y, Z) => ({ X, Y, Z });
  const rot = { Pitch: 0, Yaw: opt.startYaw === undefined ? 109 : opt.startYaw, Roll: 0 };
  const dummyAt = V(395, 0, 100);
  const tagsOf = list => () => ({ GameplayTags: list.map(t => ({ TagName: t })) });
  let cur = null;
  const makeDummy = (health, armour) => {
    const s = { health, armour, detected: false };
    const d = add({ s: named('BP_Spectre_Bot_ShootingRange_Dummy_C', 'ASpectrePlayerPawn'), st: s, K2_GetActorLocation: () => ({ ...dummyAt }),
      K2_GetActorRotation: () => ({ Pitch: 0, Yaw: 180, Roll: 0 }),
      CapsuleComponent: { GetScaledCapsuleHalfHeight: () => 88, GetCollisionEnabled: () => 1 }, Mesh: { GetSocketLocation: () => V(395, 0, 160), GetCollisionEnabled: () => 1 } }, ['ASpectrePlayerPawn']);
    d.AvatarState = { getHealth: () => s.health, getArmor: opt.noArmourReader ? undefined : () => s.armour,
      GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf((s.health < 100 ? ['Ability.Status.Hit'] : []).concat(s.detected ? ['Ability.Status.Effect.Negative.Detected'] : [])) }) };
    d.toString = () => d.s;
    return d;
  };
  cur = makeDummy(opt.dummyHealth === undefined ? 100 : opt.dummyHealth, opt.dummyArmour === undefined ? 50 : opt.dummyArmour);
  // A killed dummy as the range leaves it (runs deathshow2, enemy1): the old body stays without its avatar state, and
  // a new dummy at 100/50 stands in its place about 1.5 s later.
  g.replaceDummy = () => { cur.AvatarState = null; cur = makeDummy(100, 50); return cur; };
  const damage = n => {
    const s = cur.st; if (cur.dying) return;
    const a = Math.min(s.armour, 17); s.armour -= a; s.health = Math.max(0, s.health - (n - a));
    if (s.health <= 0) { cur.dying = true; if (opt.respawn !== false) later(1500, () => g.replaceDummy()); }
  };
  g.killDummy = () => { cur.st.health = 0; cur.st.armour = 0; cur.dying = true; later(1500, () => g.replaceDummy()); };
  const ability = { state: 'None', ThrowSM: null };
  ability.ThrowSM = { GetCurrentStateName: () => ability.state, IsActive: () => ability.state !== 'None' };
  const item = (name) => { const o = { s: named(name, 'ASpectreInventoryItemBase'), GetItemCount: () => (opt.count === undefined ? 2 : opt.count), GetPrimaryAbilityInstance: () => ability }; o.toString = () => o.s; return o; };
  const slots = opt.slots || { primary: 'BP_Guardian_Bee_Barrier_Equipment_TS_C', secondary: 'BP_Guardian_Bee_Heal_Equipment_TS_C', tertiary: 'BP_Guardian_Bee_Toxin_Equipment_C' };
  const items = { primary: item(slots.primary), secondary: item(slots.secondary), tertiary: item(slots.tertiary) };
  const weapon = item('BP_Pistol_Weapon_C');
  let inHand = opt.startInHand === 'primary' ? items.primary : weapon;
  const world = { toString: () => 'World' };
  let wall = null;
  const body = add({
    s: named('BP_Spectre_Pawn_FT_C', 'ASpectrePlayerPawn'), K2_GetActorLocation: () => V(0, 0, 100),
    GetActorEyesViewPoint: () => { if (opt.eyeThrowsAfter && clock.t - g.start > opt.eyeThrowsAfter) throw Error('eye view gone'); return { OutLocation: V(0, 0, 164), OutRotation: { ...rot } }; },
    ForceViewRotation: r => { g.log.push(['force-view', clock.t]); if (opt.follow !== false) { rot.Pitch = r.Pitch; rot.Yaw = r.Yaw; } },
    GetControlRotation: () => ({ ...rot }),
    GetPrimaryEquippedItem: () => inHand, GetItemEquipInputName: () => 'SecondaryWeapon',
    AvatarState: { getHealth: () => 100, getArmor: () => 50, GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf(['Cheat.UnlimitedHealth']) }),
      getPrimaryEquipment: () => items.primary, getSecondaryEquipment: () => items.secondary, getTertiaryEquipment: () => items.tertiary }
  }, ['ASpectrePlayerPawn']);
  body.toString = () => body.s;
  let possessed = body;
  // The game's camera manager has no GetCameraRotation (MEASURED: the first round's error in every use).
  const pc = { toString: () => '[BP_SpectreShootingRangeController_C_1 - <<APlayerController>>]', K2_GetPawn: () => possessed,
    SetControlRotation: () => g.log.push(['control-rotation', clock.t]),
    PlayerCameraManager: { GetCameraRotation: () => { g.camera++; throw TypeError("function is not defined on type 'BP_SpectreCameraManager_C'"); } } };
  g.changeBody = () => { possessed = add({ toString: () => '[Other_1 - <<x>>]' }); };
  const component = (name, klass, at, enabled, profile, radius) => {
    const c = { toString: () => '[' + name + ' - <<' + klass + '>>]', GetCollisionEnabled: () => enabled, GetCollisionProfileName: () => profile,
      GetCollisionResponseToChannel: ch => (ch === 3 ? 2 : 1), IsVisible: () => true, K2_GetComponentLocation: () => ({ ...at }) };
    if (radius !== undefined) c.GetScaledSphereRadius = () => radius;
    return c;
  };
  // Checker, 2026-12-10: the Hex Barrier as the first round's record has it (logs/feel-abil1a-script-48..51, hex-barrier
  // moments[0].components): every section's Sphere (collision 0) and StaticMesh (collision 1, Shot Block) stand at one
  // shared place, the barrier's pivot, which lies on the body-to-dummy line, on the floor and 70 cm up; each section's
  // Box, Niagara and PostProcessCollision (collision 1, Shot Ignore) stand at the section's own place on the arc. Where
  // the mesh's geometry is, is given here by its bounds' centre (the stand-in's assumption, stated as such).
  const hexPart = (name, klass, at, enabled, shotResp, boundsAt) => ({ toString: () => '[' + name + ' - <<' + klass + '>>]', GetCollisionEnabled: () => enabled, GetCollisionProfileName: () => 'Custom',
    GetCollisionResponseToChannel: ch => (ch === 14 ? shotResp : 0), IsVisible: () => true, K2_GetComponentLocation: () => ({ ...at }), boundsOrigin: boundsAt });
  const spawnHexRound1 = () => {
    const pivot = V(128, 0, 0), arc = [V(300, 30, 0), V(240, 160, 0), V(240, -160, 0), V(150, 200, 0)];
    let first = null;
    arc.forEach(P => {
      const parts = [hexPart('Sphere', 'USphereComponent', pivot, 0, 0), hexPart('Box', 'UBoxComponent', P, 0, 0), hexPart('Niagara', 'UNiagaraComponent', V(P.X, P.Y, 66), 0, 0),
        hexPart('StaticMesh', 'UStaticMeshComponent', V(pivot.X, pivot.Y, 70), 1, 2, V(P.X, P.Y, 100)), hexPart('PostProcessCollision', 'UBoxComponent', V(P.X, P.Y, 67), 1, 0)];
      const s = add({ s: named('BP_Medic_ShieldSection_TS_C'), K2_GetActorLocation: () => ({ ...pivot }), GetLifeSpan: () => 0, K2_GetComponentsByClass: () => parts,
        HealthComponent: { hp: 150, bIgnoreDamageFromSameTeam: false, GetCurrentHealth() { return this.hp; } } });
      s.toString = () => s.s;
      if (!first) first = s;
    });
    wall = first;
  };
  const spawnWall = () => {
    if (opt.hexRound1) { spawnHexRound1(); return; }
    const boxes = opt.spline
      ? [component('Box', 'UBoxComponent', V(1000, 800, -239), 1, 'Custom'), component('Box', 'UBoxComponent', V(250, 0, 150), 1, 'Custom'), component('Box', 'UBoxComponent', V(600, -400, 150), 1, 'Custom')]
      : [component('Box', 'UBoxComponent', V(250, -50, 150), 1, 'Custom'), component('Box', 'UBoxComponent', V(250, 0, 150), 1, 'Custom'), component('Box', 'UBoxComponent', V(250, 50, 150), 1, 'Custom')];
    const parts = boxes.concat([component('Shield Effect', 'UNiagaraComponent', V(250, 0, 150), 0, 'NoCollision'), component('ShieldSphereCollision', 'USphereComponent', V(250, 0, 0), 1, 'BlockAllDamage', 180)]);
    wall = add({ s: named(opt.spline ? 'AR_Wall_Spline_C' : 'BP_Medic_ShieldSection_TS_C'), K2_GetActorLocation: () => (opt.spline ? V(0, 0, 0) : V(250, 0, 150)), GetLifeSpan: () => 0,
      K2_GetComponentsByClass: () => parts, BlockingCollisionComponents: boxes, WallSM: { GetCurrentStateName: () => 'WallActive', InterpolatedState: null, WallCollisionEnableIndex: 3 },
      HealthComponent: { hp: 150, bIgnoreDamageFromSameTeam: true, GetCurrentHealth() { return this.hp; } } });
    wall.toString = () => wall.s;
    if (opt.wallLife) later(opt.wallLife, () => { wall.dead = true; });
  };
  const spawnProjectile = (cls, life) => {
    const born = clock.t;
    const sim = () => { const s = (clock.t - born) / 1000; return V(30 + 700 * s, 0, 150 - 200 * s * s); };
    const p = add({ s: named(cls || 'GAP_Momentum_LightningBall_C', 'AAbilityProjectile'),
      K2_GetActorLocation: () => (clock.t - born < 30 ? sim() : V(21112, -41136, -27395)), GetLifeSpan: () => 0,
      get bExploded() { return clock.t - born > 1000; },
      ProjectileMovementComp: { GetMovementStateLocation: () => sim(), get Velocity() { return V(700, 0, 0); } },
      CollisionComp: { K2_GetComponentLocation: () => p.K2_GetActorLocation() } }, ['AAbilityProjectile']);
    p.toString = () => p.s;
    if (life) later(life, () => { p.dead = true; });
    return p;
  };
  const pulse = () => {
    let k = 0;
    const wave = () => { spawnProjectile('GAP_Primary_Recon_Sensor_Projectile_C', 1000); if (k === 0) later(200, () => { cur.st.detected = true; }); if (++k < 15) later(2000, wave); };
    later(400, wave);
  };
  g.spawnMany = n => { for (let i = 0; i < n; i++) spawnProjectile(); };
  let pressedSlot = null;
  const input = (who, action, event) => {
    if (who !== pc) throw Error('wrong controller');
    if (opt.inputThrowsOn === action && event === 0) throw Error('input refused');
    g.inputs.push([clock.t, action, event]);
    if (event === 0) g.held.add(action); else g.held.delete(action);
    if (event !== 0) return;
    const slotOf = { PrimaryEquipment: 'primary', SecondaryEquipment: 'secondary', TertiaryEquipment: 'tertiary' };
    if (slotOf[action]) { pressedSlot = slotOf[action]; if (!opt.noEquip) inHand = items[pressedSlot]; ability.state = 'Equipping'; if (opt.useOnSlot) { spawnWall(); ability.state = 'Active'; } if (opt.kind === 'pulse') { ability.state = 'SensorIdle'; pulse(); } }
    if (action === 'SecondaryWeapon') inHand = weapon;
    if (action === 'Fire' && inHand === weapon) { if (wall && !wall.dead && !opt.shotsPass) wall.HealthComponent.hp -= 20; else damage(26); }
    if ((action === 'Fire' || action === 'AbilityConfirm') && pressedSlot && inHand === items[pressedSlot]) {
      ability.state = 'Throwing';
      if (opt.kind === 'thrown') spawnProjectile(null, opt.projectileLife); else if (!wall) spawnWall();
      pressedSlot = null;
      later(400, () => { inHand = opt.keepAbilityInHand ? inHand : weapon; ability.state = 'None'; });
    }
  };
  function later(ms, fn) { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: 0 }); return id; }
  const hit = (actor, d) => ({ bBlockingHit: true, Actor: actor, Distance: d, Location: V(d, 0, 150), Component: '[Box - <<x>>]' });
  const none = () => ({ bBlockingHit: false, Actor: null, Distance: 0, Location: V(0, 0, 0), Component: null });
  const wallUp = () => wall && !wall.dead;
  const traced = (s, e) => { g.traceEnds.push([{ ...s }, { ...e }]); };
  const forward = (s, e) => {
    traced(s, e);
    if (opt.traceNothing) return none();
    if (wallUp()) return hit(wall, opt.wallBeyond ? 420 : 250);
    if (opt.traceOther) return hit(opt.traceOther, 200);
    return hit(cur, 395);
  };
  const ctxJSON = { parse: JSON.parse, stringify: (...a) => { const s = JSON.stringify(...a); if (typeof s === 'string' && s.length > g.maxStr) g.maxStr = s.length; return s; } };
  const ctx = {
    GWorld: world, LocalRangeController: pc, Date: { now: () => clock.t }, JSON: ctxJSON, Math, Number, String, Array, Object, Set, Map, Error, RegExp,
    setTimeout: (fn, ms) => later(Math.max(0, ms || 0), fn), clearTimeout: id => timers.delete(id),
    setInterval: (fn, ms) => { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: ms }); return id; }, clearInterval: id => timers.delete(id),
    LibJavascript: { GetNetMode: () => 0 }, AActor, AAbilityProjectile, ASpectrePlayerPawn, UPrimitiveComponent,
    LibGameplay: { GetAllActorsOfClass: (w, c) => ({ OutActors: actors.filter(a => !a.dead && a.kinds.includes(c.name)) }) },
    UJavascriptLibrary: { IsPendingKill: a => !!a.dead },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': input },
    FVector: { makeVector: (x, y, z) => V(x, y, z) },
    LibMath: { FindLookAtRotation: (E, P) => ({ Pitch: Math.atan2(P.Z - E.Z, Math.hypot(P.X - E.X, P.Y - E.Y)) * 180 / Math.PI, Yaw: Math.atan2(P.Y - E.Y, P.X - E.X) * 180 / Math.PI, Roll: 0 }) },
    LibSystem: { GetComponentBounds: c => ({ Origin: c.boundsOrigin ? { ...c.boundsOrigin } : c.K2_GetComponentLocation(), BoxExtent: V(50, 50, 50), SphereRadius: c.GetScaledSphereRadius ? c.GetScaledSphereRadius() : 87 }) },
    LibScript: { CheckPawnLineOfSightToActor: (a, b) => ({ $: !wallUp(), OutHit: hit(wallUp() ? wall : b, wallUp() ? 250 : 395) }) },
    LibTrace: {
      LineTraceShot: (s, e, ign) => (ign && ign[0] === body ? forward(s, e) : (traced(s, e), wallUp() ? hit(wall, 150) : hit(body, 330))),
      LineTraceByCollisionChannel: (s, e, ign, ch) => (ign && ign[0] === body ? forward(s, e) : (traced(s, e), ch === 3 && wallUp() ? hit(wall, 150) : hit(body, 330)))
    }
  };
  ctx.global = ctx;
  if (!opt.noKitSelect) ctx.kitSelect = { report: () => ({ complete: true, 'player-sponsor': opt.sponsor || 'Sponsor_Guardian' }) };
  vm.createContext(ctx);
  g.ctx = ctx; g.items = items; g.weapon = weapon; g.wall = () => wall; g.actors = actors; g.body = body; g.dummy = () => cur;
  g.run = (src, word) => { ctx.scriptStageWord = word; const r = vm.runInContext(src, ctx); g.lastReply = r; if (r.length > g.maxStr) g.maxStr = r.length; return JSON.parse(r); };
  g.advance = ms => {
    const end = clock.t + ms;
    for (;;) {
      let next = null;
      for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at || (t.at === next[1].at && id < next[0]))) next = [id, t];
      if (!next) break;
      const [id, t] = next;
      clock.t = Math.max(clock.t, t.at);
      if (t.every) t.at = clock.t + t.every; else timers.delete(id);
      t.fn();
    }
    clock.t = end;
  };
  g.start = clock.t;
  return g;
}
const balanced = g => { const held = new Set(); for (const [, a, e] of g.inputs) { if (e === 0) held.add(a); else held.delete(a); } return held.size === 0 && g.held.size === 0; };
const keysOk = (v, bad = []) => {
  if (Array.isArray(v)) { v.forEach(x => keysOk(x, bad)); return bad; }
  if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (!/^[a-z0-9-]+$/.test(k)) bad.push(k); keysOk(v[k], bad); }
  return bad;
};
const collect = (g, n = 4) => { const pages = []; for (let i = 1; i <= n; i++) pages.push(g.run(RUN, 'collect-' + i)); return pages; };
// The probe's piece format read back in JS (the reader does the same in Python).
const assembleJS = pages => {
  const rec = {}, arr = {}, mom = {}; let mc = null;
  for (const p of pages) {
    if (typeof p.chunk !== 'string') continue;
    for (const line of p.chunk.split('\n')) {
      const x = JSON.parse(line);
      if (x[0] === 'k') rec[x[1]] = x[2];
      else if (x[0] === 'n') { if (x[1] === 'moments') mc = x[2]; else (arr[x[1]] = arr[x[1]] || { n: null, items: {} }).n = x[2]; }
      else if (x[0] === 'a') { const a = (arr[x[1]] = arr[x[1]] || { n: null, items: {} }); x[3].forEach((e, j) => { a.items[x[2] + j] = e; }); }
      else if (x[0] === 'm') (mom[x[1]] = mom[x[1]] || {})[x[2]] = x[3];
    }
  }
  for (const k of Object.keys(arr)) { rec[k] = []; for (let j = 0; j < arr[k].n; j++) rec[k].push(arr[k].items[j]); }
  if (mc !== null) { rec.moments = []; for (let j = 0; j < mc; j++) rec.moments.push(mom[j]); }
  return rec;
};
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
// Pages in the probe's format for a record made here (for the reader cases): scalars as 'k', moments as 'm'.
const toPages = (rec, serial) => {
  const lines = [];
  for (const k of Object.keys(rec)) {
    if (k === 'moments' && Array.isArray(rec[k])) { lines.push(JSON.stringify(['n', k, rec[k].length])); rec[k].forEach((m, i) => { for (const f of Object.keys(m)) lines.push(JSON.stringify(['m', i, f, m[f]])); }); }
    else lines.push(JSON.stringify(['k', k, rec[k]]));
  }
  const chunk = lines.join('\n');
  return [{ use: rec.use, serial, page: 1, pages: 1, done: true, format: 'pieces-1', 'record-characters': chunk.length, chunk, 'page-characters': chunk.length, 'page-hash': fnv(chunk), 'hash-now': fnv(chunk), 'length-now': chunk.length, 'nul-now': 0 }];
};
const WALL_SLOTS = { primary: 'BP_Guardian_Bee_Barrier_Equipment_TS_C', secondary: 'BP_Guardian_Bee_Heal_Equipment_TS_C', tertiary: 'BP_Guardian_Bee_Toxin_Equipment_C' };
const NANO_SLOTS = { primary: 'BP_Momentum_Reflection_Equipment_C', secondary: 'BP_Momentum_Secondary_LightWall_Equipment_C', tertiary: 'BP_Momentum_Tertiary_LightningBall_Equipment_C' };
const PULSE_SLOTS = { primary: 'BP_Recon_Enhanced_Secondary_Reveal_Equipment_C', secondary: 'BP_Primary_Recon_HeartbeatSensor_Equipment_C', tertiary: 'BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C' };
const MORR_SLOTS = { primary: 'BP_AreaControl_VisionBlocker_Equipment_C', secondary: 'BP_AreaControl_Secondary_Equipment_C', tertiary: 'BP_AreaControl_Tertiary_Equipment_C' };
const table = makeGame().run(RUN, 'abilities').abilities;
const wait = k => table[k]['stage-wait-s'] * 1000;

// ---------- 1. the text ----------
guarded('texts', () => {
  const code = RUN.replace(/^\s*\/\/.*$/gm, '');
  check('probe under the bridge limit with the runner prefix', Buffer.byteLength(RUN) + 600 < 65534, Buffer.byteLength(RUN));
  check('probe asks for no console command', !/ExecuteConsoleCommand/.test(RUN));
  check('probe binds no listener', !/\.(Add|AddDynamic|Remove)\(/.test(RUN));
  check('probe defines no property on game objects', !/defineProperty/.test(RUN));
  check('probe spawns nothing', !/Spawn[A-Za-z]*\(/.test(RUN));
  const setters = (RUN.match(/\.Set[A-Za-z]+\(/g) || []).filter(s => s !== '.SetControlRotation(');
  check('probe calls no setter but the aim', setters.length === 0, setters);
  check('probe names no sponsor asset in plain text', !/Remnant|AugmentedReality|AreaControl|Lookout|Guardian/.test(code));
  check('probe writes no item class in plain text', !/BP_[A-Za-z_]*Equipment/.test(code));
  // Correction 1: the spare camera reading is gone; the view's second reading is the pawn's control rotation.
  check('correction 1: no camera manager reading in the code', !/PlayerCameraManager|GetCameraRotation/.test(code));
  check('correction 1: the pawn\'s control rotation is read instead', /R\.body\.GetControlRotation\(\)/.test(code));
  // Correction 3: no health is written; nothing is removed by the probe (the game's own routines only).
  check('correction 3: no health or armour write', !/\.(set|Set)(Health|Armor|Armour|CurrentHealth)\b|Health\s*=[^=]|InitialHealth/.test(code));
  check('correction 4: the probe destroys nothing and resets no round', !/K2_DestroyActor|RoundReset|SetLifeSpan|OnDeathBP/.test(code));
  check('the frozen first-round probe is not what the commands name', !/ability-measure-run\.js/.test(fs.readFileSync(path.join(MEASURE, 'run-abil2a.cmd'), 'utf8').replace(/ability-measure2-run/g, '')));
});

// ---------- 2. the table ----------
guarded('table', () => {
  const W = ['prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'forcefield', 'hex-barrier'];
  const T = ['patches', 'dazzler', 'pulsefinder', 'splinter-grenade', 'nano-sphere', 'meltdown'];
  check('table holds the thirteen uses of the second round', W.concat(T).every(k => table[k]) && Object.keys(table).length === 13, Object.keys(table));
  for (const k of Object.keys(table)) {
    const c = table[k];
    check(k + ': every moment inside the window', Math.max(...c.moments) < c.window, JSON.stringify(c));
    check(k + ': the stage wait covers kit wait, the wait for leftovers, lead-in and window', c['stage-wait-s'] * 1000 >= 4000 + 4000 + c.pre + c['left-delay'] + c.window, c['stage-wait-s']);
    check(k + ': need is 26 per own shot', c.need === ((c.shot ? 2 : 0) + (c.section ? 1 : 0)) * 26, c.need);
    check(k + ': a fresh-dummy wait exactly when shots or a damage reading need it', (c['fresh-wait-s'] > 0) === (c.need > 0 || c.fresh === true), JSON.stringify(c));
  }
  // Correction 5 (walls, judgement 1a sections 10.2, 10.5, 10.6, 10.8).
  const p = table.partition;
  check('partition: window at least 14 s (5 s + 3.5 s after the wall appears, plus margin)', p.window >= 14000, p.window);
  check('partition: moments after 5 s and after 8.5 s', p.moments.some(m => m > 5000 && m < 8500) && p.moments.some(m => m > 8500), p.moments);
  check('prepared-wall: moments after its 7 s active time', table['prepared-wall'].moments.some(m => m > 7000), table['prepared-wall'].moments);
  check('smoke-shift: aimed beyond the dummy (the body outside the smoke, the dummy inside)', /^floor-beyond-\d+$/.test(table['smoke-shift'].aim), table['smoke-shift'].aim);
  check('hyper-dome: aimed beyond the dummy (the dome between, not around the body)', /^floor-beyond-\d+$/.test(table['hyper-dome'].aim), table['hyper-dome'].aim);
  check('smoke-shift: window covers its 14.0 s life (MEASURED) after the throw', table['smoke-shift'].window >= 15000, table['smoke-shift'].window);
  check('hyper-dome: window covers its end, 17.6 s after the use (MEASURED)', table['hyper-dome'].window >= 18000, table['hyper-dome'].window);
  check('hex-barrier: placed by distance from the eye, between body and dummy', /^floor-from-eye-\d+$/.test(table['hex-barrier'].aim) && Number(/\d+$/.exec(table['hex-barrier'].aim)[0]) <= 150, table['hex-barrier'].aim);
  check('hex-barrier: a section shot after the dummy shot, ending inside the window', table['hex-barrier'].section > table['hex-barrier'].shot + 2000 && table['hex-barrier'].section + 2100 < table['hex-barrier'].window, JSON.stringify(table['hex-barrier']));
  check('forcefield: a moment after its ShuttingDown (U+5.2 s, MEASURED) to read its collision off', table.forcefield.moments.some(m => m >= 6000), table.forcefield.moments);
  // Correction 6 (thrown, judgement 1b section 14).
  check('patches: window past its 14.5 s fuse with a moment after it', table.patches.window > 14500 && table.patches.moments.some(m => m > 14500), JSON.stringify(table.patches));
  check('dazzler: moments on both sides of its explosion at U+1102 (MEASURED)', table.dazzler.moments.some(m => m < 1102 && m > 900) && table.dazzler.moments.some(m => m > 1102 && m < 1400), table.dazzler.moments);
  const sp = table['splinter-grenade'];
  check('splinter: at least three moments among the child explosions U+1667 to U+2786 (MEASURED)', sp.moments.filter(m => m >= 1667 && m <= 2786).length >= 3, sp.moments);
  check('splinter and meltdown: damage readings need a fresh dummy', sp.fresh === true && table.meltdown.fresh === true);
  check('pulsefinder and splinter: rows capped after the first objects (record size)', JSON.stringify(table.pulsefinder.thin) === '[3,25]' && JSON.stringify(sp.thin) === '[2,30]');
  check('nano-sphere: window past its end at U+8.5 s (MEASURED)', table['nano-sphere'].window >= 9000, table['nano-sphere'].window);
  const codes = /'hex-barrier':A\('primary',\[([0-9,]+)\]/.exec(RUN);
  check('item codes decode to the class of the first round', codes && String.fromCharCode.apply(null, codes[1].split(',').map(Number)) === 'BP_Guardian_Bee_Barrier_Equipment_TS_C');
  const c1 = /'pulsefinder':A\('secondary',\[([0-9,]+)\]/.exec(RUN);
  check('pulsefinder codes decode', c1 && String.fromCharCode.apply(null, c1[1].split(',').map(Number)) === 'BP_Primary_Recon_HeartbeatSensor_Equipment_C');
});

// ---------- 3. the commands and their generator ----------
const py = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs/Python/Python312/python.exe'), 'python'].filter(Boolean).find(p => { try { cp.execFileSync(p, ['--version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } });
const ORDER = {};
guarded('commands', () => {
  const KIT_OF = { forcefield: 'monark', 'prepared-wall': 'monark', partition: 'ghostlink', 'vector-wall': 'vector', 'smoke-shift': 'morrgen', 'hyper-dome': 'muu', 'hex-barrier': 'bloom',
    'nano-sphere': 'vector', patches: 'muu', dazzler: 'muu', pulsefinder: 'umbra', 'splinter-grenade': 'pinnacle', meltdown: 'morrgen' };
  if (!py) check('python found for the generator', false);
  else {
    let r = { status: 0, out: '' };
    try { r.out = cp.execFileSync(py, [path.join(MEASURE, 'make_abil2_cmd.py'), '--check'], { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) }); } catch (e) { r = { status: e.status, out: String(e.stdout) }; }
    check('the commands are what make_abil2_cmd.py makes from the first round\'s', r.status === 0 && /run-abil2a\.cmd: as made/.test(r.out) && /run-abil2b\.cmd: as made/.test(r.out), r.out);
  }
  for (const [tag, first] of [['abil2a', 'abil1a'], ['abil2b', 'abil1b']]) {
    const text = fs.readFileSync(path.join(MEASURE, 'run-' + tag + '.cmd'), 'utf8');
    const old = fs.readFileSync(path.join(MEASURE, 'run-' + first + '.cmd'), 'utf8');
    // Only the session name, the probe's, reader's and terms' names and the stage list differ from the first round.
    const a = old.split('\r\n'), b = text.split('\r\n');
    check(tag + ' as many lines as the first round\'s command, CRLF kept', a.length === b.length && b.length > 100, a.length + ' ' + b.length);
    const back = l => l.split(tag).join(first).replace(/ability-measure2-run\.js/g, 'ability-measure-run.js').replace(/read-ability-measure2\.py/g, 'read-ability-measure.py').replace(/terms-2\.md/g, 'terms.md');
    const strip = l => l.replace(/-Stages \S+/, '-Stages X');
    const bad = [];
    for (let i = 0; i < a.length; i++) if (strip(back(b[i] || '')) !== strip(a[i])) bad.push(i + 1);
    check(tag + ' differs from ' + first + ' only by the names and the stage list', bad.length === 0, bad);
    const line = b.find(l => /run-hands-off-session\.ps1 -Tag/.test(l)) || '';
    check(tag + ' runner line under the cmd limit with the build number and the longest tag', line.length + 40 < 8000, line.length);
    check(tag + ' no force, no visible, no overwrite', !/-Force|-Visible|-Overwrite/.test(line));
    check(tag + ' tag and build switch', line.includes('-Tag %TAG% %BUILDARG% ') && text.includes('set "SESSION=' + tag + '"') && text.includes('set "TAG=%SESSION%-v%BUILD%"') && text.includes('set "BUILDARG=-BuildVersion %BUILD%"'));
    check(tag + ' guards kept: existing transcript, game running, build record, fresh copy, settings lists, pictures, crash-dump line, numbered-run clash',
      /if exist logs\\hands-off-%TAG%\.txt \(.*exit \/b 1\)/.test(text) && /tasklist\.exe" \| "%SystemRoot%\\System32\\find\.exe" \/i "Spectre" > nul && \(.*goto done\)/.test(text) &&
      text.includes('if defined BUILDARG if not exist runtime\\native\\build-v%BUILD%.json') && /call :backup\r?\nif errorlevel 1/.test(text) && text.includes('call :settings logs\\%TAG%-settings-after.txt') &&
      text.includes('call :shots after') && text.includes('python tools\\read-crash-dump.py latest before any cause is named') && /for %%F in \(logs\\feel-%SESSION%-v\*-\*\.json logs\\shot-%SESSION%-v\*-\*\.png logs\\blackbox-%SESSION%-v\*\.bin\)/.test(text));
    check(tag + ' the files it needs include the new probe and reader', text.includes('mod\\probe\\ability-measure2-run.js mod\\probe\\ability-measure-kit.js') && text.includes('tools\\read-ability-measure2.py) do if not exist'));
    check(tag + ' reader run on the tag', text.includes('tools\\read-ability-measure2.py %TAG% > logs\\%TAG%-readings.txt'));
    const stages = (/-Stages (\S+)/.exec(line) || [])[1].split(',');
    check(tag + ' starts with gate and ends with leave', stages[0] === 'gate' && stages[stages.length - 1] === 'leave');
    for (const s of stages) if (s.startsWith('script:')) { const f = s.split(':')[1]; check(tag + ' file under mod/probe exists ' + f, /^mod\/probe\//.test(f) && fs.existsSync(path.join(root, f))); check(tag + ' word allowed ' + s, /^[A-Za-z0-9._-]*$/.test(s.split(':')[2] || '')); }
    let kit = null;
    ORDER[tag] = [];
    for (let i = 0; i < stages.length; i++) {
      const s = stages[i];
      let m = /ability-measure-kit\.js:kit-([a-z]+)$/.exec(s);
      if (m) { kit = m[1]; check(tag + ' kit-select follows kit-' + kit, stages[i + 1] === 'script:mod/probe/kit-select.js::3' && stages[i + 2] === 'script:mod/probe/ability-measure-kit.js:report'); continue; }
      m = /ability-measure2-run\.js:use-([a-z-]+):(\d+)$/.exec(s);
      if (m) {
        ORDER[tag].push(m[1]);
        check(tag + ' ' + m[1] + ' under its own kit', KIT_OF[m[1]] === kit, kit);
        check(tag + ' ' + m[1] + ' wait covers the use', Number(m[2]) >= table[m[1]]['stage-wait-s'], m[2]);
        for (let p = 1; p <= 4; p++) check(tag + ' ' + m[1] + ' collect-' + p, stages[i + p] === 'script:mod/probe/ability-measure2-run.js:collect-' + p);
        const f = /fresh-dummy-([a-z-]+):(\d+)$/.exec(stages[i - 1] || '');
        if (table[m[1]]['fresh-wait-s']) check(tag + ' ' + m[1] + ' has its fresh-dummy step just before it, after the kit', f && f[1] === m[1] && Number(f[2]) >= table[m[1]]['fresh-wait-s'] && /kit\.js:report$/.test(stages[i - 2]), stages.slice(i - 2, i + 1));
        else check(tag + ' ' + m[1] + ' has no fresh-dummy step', !f);
      }
    }
    const waits = stages.map(s => /:(use|fresh-dummy)-[a-z-]+:(\d+)$/.exec(s)).filter(Boolean).reduce((x, m) => x + Number(m[2]), 0);
    check(tag + ' fixed waits under seven minutes', waits < 420, waits);
  }
  // Correction 4: the order.
  const A = ORDER.abil2a, B = ORDER.abil2b;
  check('abil2a: the seven walls', A.length === 7, A);
  check('abil2a: hex-barrier last (it stands for good), forcefield just before it', A[6] === 'hex-barrier' && A[5] === 'forcefield', A);
  check('abil2b: the six repeated thrown uses, no use whose object stays for good on the line (arc-sentry, glare-burst)', B.length === 6 && !B.includes('arc-sentry') && !B.includes('glare-burst'), B);
  check('abil2b: meltdown last (it kills the dummy)', B[B.length - 1] === 'meltdown', B);
  check('abil2b: pulsefinder after patches and dazzler and before the damage uses', B.indexOf('pulsefinder') > B.indexOf('dazzler') && B.indexOf('pulsefinder') < B.indexOf('splinter-grenade'), B);
  const reader = fs.readFileSync(path.join(root, 'tools/read-ability-measure2.py'), 'utf8');
  const list = name => ((new RegExp('^' + name + " = \\[([^\\]]*)\\]", 'm').exec(reader) || [])[1] || '').split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean).join(',');
  check('reader lists the walls in the order of abil2a', list('WALLS') === A.join(','), list('WALLS'));
  check('reader lists the thrown uses in the order of abil2b', list('THROWN') === B.join(','), list('THROWN'));
});

// ---------- 4. a wall use (corrections 1, 5) ----------
const recs = {};
guarded('wall use', () => {
  const g = makeGame({ kind: 'wall' });
  const r = g.run(RUN, 'use-hex-barrier');
  check('wall use scheduled', r.scheduled === true, JSON.stringify(r));
  check('second use refused while running', /a use is still running/.test(g.run(RUN, 'use-hex-barrier').error || ''));
  g.advance(wait('hex-barrier'));
  const pages = collect(g), rec = assembleJS(pages);
  recs.hex = { rec, pages, g };
  check('the pieces read back to the probe\'s own record', canon(rec) === canon(g.ctx.abilityMeasure2.run.rec), canon(rec).slice(0, 200));
  check('wall use ended at its window and is valid', rec.end.why === 'window-end' && rec.valid === true, rec.end.why + ' ' + JSON.stringify(rec['invalid-why']));
  check('correction 1: no error at all in the record (the first round had the camera error in every use)', rec.errors.length === 0, JSON.stringify(rec.errors));
  check('correction 1: the camera manager was never asked', g.camera === 0, g.camera);
  check('correction 1: the control rotation reading is a number', typeof rec['facing-before']['control-yaw-off'] === 'number' && typeof rec['facing-at-use']['control-yaw-off'] === 'number', JSON.stringify(rec['facing-before']));
  check('wall presses balanced', balanced(g));
  check('wall moments recorded', rec.moments.length === table['hex-barrier'].moments.length, rec.moments.length);
  // Correction 5: traces past the target.
  const t = rec.baseline.traces;
  check('correction 5: the trace lengths to the dummy and the body are recorded', t['dummy-cm'] === Math.round(Math.hypot(395, 0, 64)) && typeof t['body-cm'] === 'number', JSON.stringify(t).slice(0, 300));
  const fwd = g.traceEnds.find(([s, e]) => s.X === 0 && s.Z === 164 && e.X > 395);
  check('correction 5: the forward traces end 150 cm beyond the dummy\'s centre', fwd && Math.abs(Math.hypot(fwd[1].X - 395, fwd[1].Y, fwd[1].Z - 100) - 150) < 0.01, JSON.stringify(fwd));
  const back = g.traceEnds.find(([s, e]) => s.X === 395 && s.Z === 160);
  check('correction 5: the back traces end 150 cm beyond the eye (behind the body)', back && back[1].X < 0 && Math.abs(Math.hypot(back[1].X, back[1].Y, back[1].Z - 164) - 150) < 0.01, JSON.stringify(back));
  check('correction 5: a forward hit on the dummy is marked as the target', t['vis-forward'].target === true && t['shot-forward'].target === true, JSON.stringify(t['vis-forward']));
  check('correction 5: a hit on the wall is not the target', rec.moments[0].traces['vis-forward'].target === false && rec.moments[0].traces['vis-forward'].own === true);
  const parts = rec.moments[0].components[0].parts;
  check('correction 5 / 10.11: effect parts skipped and counted', parts.skipped === 1 && !parts.list.some(x => /Niagara/.test(x.name)), JSON.stringify(parts).slice(0, 300));
  const sphere = parts.list.find(x => /ShieldSphereCollision/.test(x.name));
  check('correction 5: a sphere part gives its radius and every part its bounds', sphere && sphere.radius === 180 && parts.list.every(x => Array.isArray(x.bounds) && x.bounds.length === 3), JSON.stringify(sphere));
  check('correction 5 / 10.8: the actor\'s health flag for its own team is read', rec.moments[0].components[0].fields['ignore-same-team'] === true, JSON.stringify(rec.moments[0].components[0].fields));
  check('correction 5 / 14.7: the dummy\'s head, yaw and collision at every moment', rec.moments.every(m => Array.isArray(m.dummy.head) && m.dummy.yaw === 180 && m.dummy.capsule === 1 && m.dummy.mesh === 1), JSON.stringify(rec.moments[0].dummy));
  check('hex-barrier: aim point 120 cm from the eye', rec.aim['point-from-eye-cm'] === 120, JSON.stringify(rec.aim));
  const ss = rec['section-shot'];
  check('correction 5 / 10.8: the section shot aims at the part nearest the line and reads the healths', ss && ss.target && ss.target['off-line-cm'] === 0 && Array.isArray(ss['actors-before']) && Array.isArray(ss['actors-after']) && ss.facing && ss.facing.valid === true, JSON.stringify(ss).slice(0, 400));
  check('pictures asked', rec.pictures.map(p => p[1]).join(',') === 'control,before,m500,m2000,shot,m6000,section-shot', rec.pictures.map(p => p[1]).join(','));
  check('record labels lower-case and hyphenated', keysOk(rec).length === 0, keysOk(rec).slice(0, 10));
  check('reply labels lower-case', keysOk(pages).length === 0);
  check('collect beyond the pages', pages.some(p => p.beyond === true));
  check('dummy at the start and its need recorded', rec['dummy-at-k']['health-and-armour'] === 150 && rec['dummy-at-k'].need === 78, JSON.stringify(rec['dummy-at-k']));
});
guarded('spline wall across', () => {
  const g = makeGame({ kind: 'wall', spline: true });
  g.run(RUN, 'use-partition'.replace('partition', 'hex-barrier')); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  const cross = rec.moments[0].cross;
  check('correction 5 / 10.7: across a spline wall through the box nearest the line, not its actor place', cross.length === 1 && cross[0].centre === 'box-1-of-3' && cross[0]['off-line-cm'] === 0, JSON.stringify(cross).slice(0, 300));
  recs.spline = rec;
});

// ---------- 5. paging (correction 2) ----------
guarded('paging', () => {
  const g = makeGame({ kind: 'pulse', slots: PULSE_SLOTS, sponsor: 'Sponsor_Recon' });
  g.run(RUN, 'use-pulsefinder'); g.advance(wait('pulsefinder'));
  const pages = collect(g), rec = assembleJS(pages);
  recs.pulse = { rec, pages };
  check('pulsefinder valid at its window', rec.valid === true && rec.end.why === 'window-end', JSON.stringify(rec['invalid-why']));
  check('pulsefinder pieces read back to the record', canon(rec) === canon(g.ctx.abilityMeasure2.run.rec));
  const waves = rec.projectiles.filter(p => p.cls === 'GAP_Primary_Recon_Sensor_Projectile_C');
  check('pulsefinder: the first three waves keep all rows, the others at most 25', waves.slice(0, 3).every(p => !p['rows-cap']) && waves.slice(3).every(p => p['rows-cap'] === 25 && p.rows.length <= 25), waves.map(p => p.rows.length).join(','));
  check('correction 2: no string the probe built reached 49,092 characters', g.maxStr < DAMAGE_AT, g.maxStr);
  check('correction 2: every page at most 24,000 characters, every reply under 44,000', pages.every(p => typeof p.chunk !== 'string' || p.chunk.length <= 24000) && pages.every(p => JSON.stringify(p).length < 44000));
  check('correction 2: every page carries its length and hash, and they match', pages.filter(p => typeof p.chunk === 'string').every(p => p['page-characters'] === p.chunk.length && p['page-hash'] === fnv(p.chunk) && p['hash-now'] === p['page-hash'] && p['nul-now'] === 0));
  check('correction 2: one JSON piece per line', pages.filter(p => typeof p.chunk === 'string').every(p => p.chunk.split('\n').every(l => { try { JSON.parse(l); return true; } catch (e) { return false; } })));
  // A big record: thinned to four pages, still no long string.
  const g2 = makeGame({ kind: 'thrown', slots: NANO_SLOTS, sponsor: 'Sponsor_Momentum' });
  g2.run(RUN, 'use-nano-sphere'); g2.advance(1000); g2.spawnMany(14); g2.advance(wait('nano-sphere'));
  const p2 = collect(g2), r2 = assembleJS(p2);
  check('a large record fits four pages', p2[0].pages <= 4 && r2.done === true && r2.projectiles.length === 12, p2[0].pages);
  check('a large record: no string reached 49,092 characters', g2.maxStr < DAMAGE_AT, g2.maxStr);
  // A page damaged inside the game after it was packed is named at collect time.
  const g3 = makeGame({ kind: 'pulse', slots: PULSE_SLOTS, sponsor: 'Sponsor_Recon' });
  g3.run(RUN, 'use-pulsefinder'); g3.advance(wait('pulsefinder'));
  const run = g3.ctx.abilityMeasure2.run;
  const c = run.pages[0]; run.pages[0] = c.slice(0, 100) + '\u0000'.repeat(5) + c.slice(105);
  const d = g3.run(RUN, 'collect-1');
  check('correction 2: a page changed after packing shows a different hash and its NUL count at collect', d['hash-now'] !== d['page-hash'] && d['nul-now'] === 5 && d['nul-first'] === 100, JSON.stringify({ a: d['hash-now'], b: d['page-hash'], n: d['nul-now'] }));
});

// ---------- 6. the paging fault of the first round (correction 2: the proof) ----------
guarded('first-round paging proof', () => {
  // The first round's split, taken from the frozen probe text (read only), on records of the two damaged lengths.
  const m = /function split\(s\)\{[\s\S]*?\n  \}/.exec(RUN1);
  check('the first round\'s split is found in its probe', !!m);
  const split = new Function('PAGE', 'PAGE_ESCAPED', m[0] + '\nreturn split;')(30000, 42000);
  for (const n of [79766, 56915]) {
    const rows = []; let s = '{"probe":"ability-measure-run","projectiles":[';
    for (let i = 0; s.length < n - 40; i++) { const r = '[' + (1000 + i) + ',[-64338,-56430,-26510],[-1031,-8202,154],[0,0,0],0],'; s += r; }
    s = (s.slice(0, n - 3) + ']}').padEnd(n, ' ');
    const pages = split(s);
    check('first round\'s split of a ' + n + '-character record writes no NUL', pages.every(p => p.indexOf('\u0000') < 0), n);
    check('first round\'s split of a ' + n + '-character record joins back whole, page 2 from character 30,000', pages.join('') === s && pages[0].length === 30000 && pages[1].slice(19092 - 0, 19092 + 10) === s.slice(DAMAGE_AT, DAMAGE_AT + 10), pages.map(p => p.length));
  }
  // The raw replies of the first round (read only): the NUL characters are written as the six-character escape, so
  // they were in the script's string when the reply was made; at the same record character in both records, while
  // the two replies' heads differ in length.
  const files = [['feel-abil1b-script-32-ability-measure-run-collect-2.json', 25], ['feel-abil1b-script-40-ability-measure-run-collect-2.json', 23]];
  const present = files.every(([f]) => fs.existsSync(path.join(root, 'logs', f)));
  if (!present) { console.log('note: the first round\'s raw replies are not in logs/; the four checks on them are not run'); return; }
  const heads = [];
  for (const [f, n] of files) {
    const raw = fs.readFileSync(path.join(root, 'logs', f));
    const o = JSON.parse(raw.toString('utf8'));
    const at = o.chunk.indexOf('\u0000');
    check(f + ': no raw NUL byte; ' + n + ' escaped ones', raw.indexOf(0) < 0 && raw.toString('latin1').split('\\u0000').length - 1 === n);
    check(f + ': the run starts at page character 19,092 = record character 49,092', at === 19092 && 30000 + at === DAMAGE_AT && o.chunk.slice(at, at + n) === '\u0000'.repeat(n));
    heads.push(raw.toString('latin1').indexOf('\\u0000'));
  }
  check('the two replies put the run at reply characters 5 apart, the length difference of their heads (use names): tied to the record, not the reply', heads[1] - heads[0] === 'splinter-grenade'.length - 'pulsefinder'.length, heads);
});

// ---------- 7. the dummy (correction 3) ----------
guarded('dummy', () => {
  // A use whose own shots could kill the dummy does not start.
  const g = makeGame({ kind: 'wall', dummyHealth: 46, dummyArmour: 0 });
  g.run(RUN, 'use-hex-barrier'); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  check('correction 3: a dummy at 46 against a need of 78: the use does not start, nothing pressed', /^dummy-could-die/.test(rec.end.why) && g.inputs.length === 0 && rec.valid === false, rec.end.why + ' ' + g.inputs.length);
  // fresh-dummy: fires the pistol until the range replaces the dummy; the next use reads it.
  const r = g.run(RUN, 'fresh-dummy-hex-barrier');
  check('fresh-dummy scheduled with its wait', r.scheduled === true && r['fresh-wait-s'] === table['hex-barrier']['fresh-wait-s'], JSON.stringify(r));
  check('a use is refused while the fresh-dummy step runs', /fresh-dummy step is still running/.test(g.run(RUN, 'use-hex-barrier').error || ''));
  g.advance(table['hex-barrier']['fresh-wait-s'] * 1000);
  const f = g.ctx.abilityMeasure2.fresh.summary();
  check('correction 3: fresh-dummy fired until the dummy died and a new one at 150 stood', f.why === 'replaced' && f.shots === 2 && f['died-ms'] !== null && f['health-after'] === 150, JSON.stringify(f));
  check('correction 3: fresh-dummy presses balanced and only Fire pressed', balanced(g) && g.inputs.every(x => x[1] === 'Fire'), JSON.stringify(g.inputs));
  g.run(RUN, 'use-hex-barrier'); g.advance(wait('hex-barrier'));
  const next = assembleJS(collect(g));
  check('correction 3: the next use carries the fresh-dummy summary and runs', next['fresh-dummy'] && next['fresh-dummy'].why === 'replaced' && next.end.why === 'window-end' && next.valid === true, JSON.stringify(next['fresh-dummy']));
  recs.fresh = next;
  // Not needed at full health; refused with the ability item in hand.
  const g2 = makeGame({ kind: 'wall' });
  check('fresh-dummy not needed at full health, nothing pressed', g2.run(RUN, 'fresh-dummy-hex-barrier').fresh.why === 'not-needed' && g2.inputs.length === 0);
  const g3 = makeGame({ kind: 'wall', dummyHealth: 20, dummyArmour: 0, startInHand: 'primary' });
  check('fresh-dummy with no weapon in hand presses nothing', g3.run(RUN, 'fresh-dummy-hex-barrier').fresh.why === 'no-weapon-in-hand' && g3.inputs.length === 0);
  // A damage use needs a full dummy.
  const g4 = makeGame({ kind: 'thrown', slots: MORR_SLOTS, sponsor: 'Sponsor_AreaControl', dummyHealth: 90, dummyArmour: 50 });
  g4.run(RUN, 'use-meltdown'); g4.advance(wait('meltdown'));
  const m4 = assembleJS(collect(g4));
  check('correction 3: a damage use (meltdown) at 140 does not start', /^dummy-not-fresh/.test(m4.end.why) && g4.inputs.length === 0, m4.end.why);
  const f4 = g4.run(RUN, 'fresh-dummy-meltdown');
  g4.advance(table.meltdown['fresh-wait-s'] * 1000);
  check('correction 3: fresh-dummy for a damage use kills a 140 dummy and waits for a full one', g4.ctx.abilityMeasure2.fresh.why === 'replaced' && g4.ctx.abilityMeasure2.fresh.shots >= 5, JSON.stringify(g4.ctx.abilityMeasure2.fresh.summary()) + JSON.stringify(f4).slice(0, 100));
  // Stop during the fresh-dummy step.
  const g5 = makeGame({ kind: 'wall', dummyHealth: 60, dummyArmour: 0 });
  g5.run(RUN, 'fresh-dummy-hex-barrier'); g5.advance(30);
  const s5 = g5.run(RUN, 'stop');
  check('stop ends a fresh-dummy step and releases', s5['fresh-stopped'] === true && balanced(g5) && g5.ctx.abilityMeasure2.fresh.why === 'stopped-from-outside', JSON.stringify(s5).slice(0, 300));
  // A dummy that dies during a use: the moment is recorded; readings before it stand.
  const g6 = makeGame({ kind: 'wall' });
  g6.run(RUN, 'use-hex-barrier'); g6.advance(7000); g6.killDummy(); g6.advance(wait('hex-barrier'));
  const d6 = assembleJS(collect(g6));
  check('correction 3: the death within a use is recorded and the use stays valid', typeof d6['dummy-died'] === 'number' && d6.valid === true && d6.end.why === 'window-end', d6['dummy-died'] + ' ' + JSON.stringify(d6['invalid-why']));
  check('the death time lies between the moments 2000 and 6000 (the use\'s run clock)', d6.moments[1].ms < d6['dummy-died'] && d6.moments[2].ms > d6['dummy-died'], [d6.moments.map(m => m.ms), d6['dummy-died']]);
  recs.died = d6;
});

// ---------- 8. what an earlier use leaves (correction 4) ----------
guarded('leftovers', () => {
  const g = makeGame({ kind: 'thrown', slots: NANO_SLOTS, sponsor: 'Sponsor_Momentum', projectileLife: 12500 });
  g.run(RUN, 'use-nano-sphere'); g.advance(wait('nano-sphere'));
  const first = assembleJS(collect(g));
  check('first use leaves its object standing at its end', first.end['still-present'].length >= 1, JSON.stringify(first.end));
  g.run(RUN, 'use-nano-sphere'); g.advance(wait('nano-sphere'));
  const second = assembleJS(collect(g));
  const lw = second['left-wait'];
  check('correction 4: the next use waited for what the previous one left, and it went', lw && lw.waited >= 0 && lw.waited < 4000 && lw.gone.length === 1 && lw['still-standing'].length === 0, JSON.stringify(lw));
  check('correction 4: the wait is counted before K', second.times.k >= lw.waited, second.times.k + ' ' + lw.waited);
  const h = makeGame({ kind: 'wall' });
  h.run(RUN, 'use-hex-barrier'); h.advance(wait('hex-barrier')); collect(h);
  h.run(RUN, 'use-hex-barrier'); h.advance(wait('hex-barrier'));
  const stays = assembleJS(collect(h));
  check('correction 4: an object that stays is waited for 4 s, named, and the use goes on', stays['left-wait'].waited >= 4000 && stays['left-wait']['still-standing'].length === 1 && stays.end.why === 'window-end', JSON.stringify(stays['left-wait']));
  check('the before traces of that use flag the leftover', stays.baseline.traces['vis-forward'].leftover === true, JSON.stringify(stays.baseline.traces['vis-forward']));
  recs.leftover = stays;
});

// ---------- 9. what still holds from the first round ----------
guarded('first-round behaviour', () => {
  const g = makeGame({ kind: 'wall', follow: false });
  g.run(RUN, 'use-hex-barrier'); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  check('facing off makes the use invalid', rec.valid === false && rec['invalid-why'].some(w => /^facing-before/.test(w)));
  recs.facingOff = rec;
  const p = makeGame({ kind: 'thrown', slots: { primary: 'BP_Vanguard_Primary_Equipment_C', secondary: 'BP_Vanguard_Secondary_Equipment_C', tertiary: 'BP_Vanguard_Tertiary_Pathmaker_Equipment_C' }, sponsor: 'Sponsor_Kit8' });
  p.run(RUN, 'use-patches'); for (let i = 0; i < 400 && !(p.held.has('Fire') && p.held.has('AbilityConfirm')); i++) p.advance(50);
  check('left held before stop', p.held.has('Fire') && p.held.has('AbilityConfirm'), [...p.held]);
  const s = p.run(RUN, 'stop');
  check('stop releases every press', s.stopped === true && balanced(p));
  const b = makeGame({ kind: 'wall', eyeThrowsAfter: 2500 });
  b.run(RUN, 'use-hex-barrier'); b.advance(40000);
  check('a throwing step ends the use and releases', /step-threw|tick-threw/.test(assembleJS(collect(b)).end.why) && balanced(b));
  const c = makeGame({ kind: 'wall' });
  c.run(RUN, 'use-hex-barrier'); c.advance(3100); c.changeBody(); c.advance(40000);
  check('body change ends the use and releases', assembleJS(collect(c)).end.why === 'body-changed' && balanced(c));
  const d = makeGame({ kind: 'wall', inputThrowsOn: 'AbilityConfirm' });
  d.run(RUN, 'use-hex-barrier'); d.advance(40000);
  check('a refused input ends the use and releases', /step-threw/.test(assembleJS(collect(d)).end.why) && balanced(d));
  const e = makeGame({ kind: 'wall' });
  e.run(RUN, 'use-forcefield'); e.advance(30000);
  check('wrong item: kit not ready, nothing pressed', assembleJS(collect(e)).end.why === 'kit-not-ready' && e.inputs.length === 0);
  const f = makeGame({ kind: 'wall', noEquip: true });
  f.run(RUN, 'use-hex-barrier'); f.advance(wait('hex-barrier'));
  const fr = assembleJS(collect(f));
  check('the pistol in hand at the left press makes the use invalid', fr.valid === false && fr['invalid-why'].some(w => /^not-in-hand-at-use-BP_Pistol_Weapon_C/.test(w)));
  recs.inhand = fr;
  const z = makeGame({ kind: 'wall', count: 0 });
  z.run(RUN, 'use-hex-barrier'); z.advance(wait('hex-barrier'));
  check('no charge: kit not ready, nothing pressed', assembleJS(collect(z)).end.why === 'kit-not-ready' && z.inputs.length === 0);
  const w = makeGame({ kind: 'wall', noArmourReader: true });
  w.run(RUN, 'use-hex-barrier'); w.advance(wait('hex-barrier'));
  const wr = assembleJS(collect(w));
  check('a missing member (the dummy\'s armour reader) does not throw: the use ends with a named reason and releases', /^(dummy-could-die|window-end)/.test(wr.end.why) && balanced(w), wr.end.why);
  const u = makeGame();
  check('unknown words are error texts', /^ERROR: /.test(u.run(RUN, 'use-nothing').error || '') && /^ERROR: /.test(u.run(RUN, 'jump').error || '') && /^ERROR: /.test(u.run(RUN, 'collect-1').error || '') && /^ERROR: /.test(u.run(RUN, 'fresh-dummy-nothing').error || ''));
  check('word cleared', u.ctx.scriptStageWord === '');
});

// ---------- 10. the reader ----------
const readerRun = (args, files) => {
  try { return { code: 0, text: cp.execFileSync(py, [path.join(root, 'tools/read-ability-measure2.py')].concat(args, ['--stdin-files']), { input: JSON.stringify(files), encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) }) }; }
  catch (e) { return { code: e.status, text: String(e.stdout) + String(e.stderr) }; }
};
const GOOD = tag => ['[10:00:00.000] session ' + tag + ' starting: build ' + (/-v(\d+)$/.test(tag) ? 'v' + /-v(\d+)$/.exec(tag)[1] : 'latest') + ', stages gate, idle',
  '[10:01:00.000] gate result: arrived; body swapped: True; 395 cm from the dummy; a shot at its chest first meets: nothing',
  '[10:05:00.000] session ' + tag + ' completed with the game still running',
  '[10:05:03.000] game exit code 0x00000000 at 10:05:03 (closed by this runner)',
  '[10:05:04.000] sound recording: logs/smcapture-x-walls.wav (1.2 MB)',
  '[10:05:05.000] saved settings unchanged'].join('\n') + '\n';
const clone = x => JSON.parse(JSON.stringify(x));
const filesOf = (tag, o = {}) => {
  const F = {}; let n = 1, serial = 100;
  const w = (probe, word, data) => { F['feel-' + tag + '-script-' + (n++) + '-' + probe + '-' + word + '.json'] = JSON.stringify(data); };
  for (const [word, data] of o.kits || []) w('ability-measure-kit', word, data);
  for (const u of o.uses || []) {
    const [key, rec0, pagesIn] = u;
    const s = ++serial;
    if (o.fresh && o.fresh[key]) w('ability-measure2-run', 'fresh-dummy-' + key, o.fresh[key]);
    w('ability-measure2-run', 'use-' + key, { scheduled: true, use: key, serial: s, 'stage-wait-s': 1 });
    const pages = pagesIn ? pagesIn.map(p => Object.assign({}, p, { serial: s, use: key })) : toPages(Object.assign(clone(rec0), { use: key, serial: s }), s);
    pages.forEach((p, i) => w('ability-measure2-run', 'collect-' + (i + 1), p));
  }
  F['hands-off-' + tag + '.txt'] = o.transcript === undefined ? GOOD(tag) : o.transcript;
  if (o.launcher !== null) F['launcher-' + tag + '.txt'] = o.launcher !== undefined ? o.launcher : 'Spectre Merged: ' + (/-v(\d+)$/.test(tag) ? 'selected build v' + /-v(\d+)$/.exec(tag)[1] : 'newest completed build v68') + '.\n';
  F['series-' + tag + '.txt'] = '==== attempt started\n10:00 saved settings files are byte for byte as before the run\n';
  if (o.bridge !== undefined) F['range-bridge-' + tag + '.txt'] = o.bridge;
  return F;
};
const readerCase = (o, tag = 'abil2t', extra = []) => readerRun([tag].concat(extra), filesOf(tag, o));
const line = (text, mark, who, reading) => new RegExp('^(!! |   )' + mark.replace(/\./g, '\\.') + '\\s*\\| ' + who + '\\s*\\| ' + reading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\|', 'm').test(text);
if (!py) check('python found for the reader tests', false);
else {
  guarded('reader: clean wall use from the probe\'s own pages', () => {
    const r = readerCase({ uses: [['hex-barrier', null, recs.hex.pages.filter(p => typeof p.chunk === 'string')]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('reader runs on the probe\'s pages', /lines marked !!/.test(r.text), r.text.slice(-600));
    check('reader: the record line says every page arrived as packed', line(r.text, 'ok', 'hex-barrier', 'record') && /every page as packed/.test(r.text), r.text.slice(0, 1500));
    check('reader: the wall use is valid', line(r.text, 'ok', 'hex-barrier', 'valid'), r.text.slice(0, 2500));
    check('correction 1: no error line for the facing (control rotation read)', line(r.text, 'ok', 'hex-barrier', 'facing-before') && /control-yaw-off -?\d/.test(r.text) && line(r.text, 'ok', 'hex-barrier', 'errors'), r.text.slice(0, 3000));
    check('correction 5: the trace case words: the dummy first before the use', /traces-before\s+\| .*vis-forward BP_Spectre_Bot_ShootingRange_Dummy_C 395 cm \[target first\]/.test(r.text), r.text.slice(0, 3000));
    check('correction 5: the trace case words: the wall before the target at a moment', /traces at 500 ms\s+\| .*vis-forward BP_Medic_ShieldSection_TS_C \(OWN\) 250 cm \[own before target\]/.test(r.text), r.text.slice(0, 4000));
    check('correction 5: the placement line puts the wall before the dummy', /placement\s+\| 500 ms vis-forward: own BP_Medic_ShieldSection_TS_C at 250 cm, the dummy's centre at 400 cm \(150 cm before it\)/.test(r.text), (r.text.match(/placement.*$/m) || [''])[0]);
    check('correction 5: geometry of a sphere part against the eye and the dummy', /geometry at 500 ms\s+\| BP_Medic_ShieldSection_TS_C#0: .*ShieldSphereCollision r 180 \(sphere\): eye \d+ cm from its centre \((inside|outside)\), dummy \d+ cm \((inside|outside)\)/.test(r.text), (r.text.match(/geometry at 500.*$/m) || [''])[0]);
    check('reader: the section shot line names its target', /section-shot\s+\| target BP_Medic_ShieldSection_TS_C#0 .* \((bounds-origin|part-place), blocks shots (True|False); 0 cm off the line\)/.test(r.text), (r.text.match(/section-shot.*$/m) || [''])[0]);
    check('reader: the dummy\'s pose at each moment', /dummy at 500 ms\s+\| \d+\/\d+ tags .*head \[395, 0, 160\] yaw 180 capsule 1 mesh 1/.test(r.text), (r.text.match(/dummy at 500 ms.*$/m) || [''])[0]);
    check('reader: dummy at the start against the need', /dummy-at-start\s+\| health and armour 150; the use's shots need more than 78/.test(r.text));
  });
  guarded('reader: trace cases', () => {
    const base = clone(recs.hex.rec);
    const T = base.baseline.traces;
    T['vis-forward'] = { blocking: false, actor: null, own: false, leftover: false, target: false, component: null, distance: 0, at: [0, 0, 0] };
    T['shot-forward'] = Object.assign({}, T['shot-forward'], { target: false, actor: 'BP_Other_C', distance: 450 });
    T['vis-back'] = Object.assign({}, T['vis-back'], { target: false, actor: 'BP_Crate_C', distance: 120, own: false, leftover: false });
    const r = readerCase({ uses: [['hex-barrier', base]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 5: a line that met nothing says not even the target was met', /vis-forward None 0 cm \[nothing, not even the target\]/.test(r.text), (r.text.match(/traces-before.*$/m) || [''])[0]);
    check('correction 5: a first hit beyond the dummy\'s centre says so', /shot-forward BP_Other_C 450 cm \[beyond target\]/.test(r.text), (r.text.match(/traces-before.*$/m) || [''])[0]);
    check('correction 5: another actor before the body on the back line', /vis-back BP_Crate_C 120 cm \[other before target\]/.test(r.text), (r.text.match(/traces-before.*$/m) || [''])[0]);
  });
  guarded('reader: damaged and missing pages', () => {
    const pages = recs.pulse.pages.filter(p => typeof p.chunk === 'string').map(clone);
    check('the pulsefinder record has at least two pages for this case', pages.length >= 2, pages.length);
    const at = Math.min(19092, pages[1].chunk.length - 40);
    pages[1].chunk = pages[1].chunk.slice(0, at) + '\u0000'.repeat(25) + pages[1].chunk.slice(at + 25);
    const r = readerCase({ uses: [['pulsefinder', null, pages]] }, 'abil2t', ['--expect', 'pulsefinder']);
    const start = pages[0]['page-characters'];
    check('correction 2: the reader names a damaged page with the NUL run and its record character', new RegExp('!! ERROR\\s+\\| pulsefinder\\s+\\| record-damaged\\s+\\| page 2 DAMAGED: 25 NUL characters from page character ' + at + ' \\(record character ' + (start + at) + '\\)').test(r.text), (r.text.match(/record-damaged.*$/m) || [''])[0]);
    check('correction 2: a damaged record is not reported missing', !/MISSING \| pulsefinder\s+\| record/.test(r.text), r.text.slice(0, 1500));
    check('correction 2: what parsed is still read (the use\'s validity and its kit)', line(r.text, 'ok', 'pulsefinder', 'valid') && line(r.text, 'ok', 'pulsefinder', 'kit'), r.text.slice(0, 2500));
    check('correction 2: the lost line or elements are named', /record-damaged\s+\| page 2 line \d+ does not parse and is lost|record-damaged\s+\| [a-z-]+: \d+ of \d+ elements lost/.test(r.text), r.text.slice(0, 2500));
    const lost = recs.pulse.pages.filter(p => typeof p.chunk === 'string').map(clone).filter(p => p.page !== 2);
    const r2 = readerCase({ uses: [['pulsefinder', null, lost]] }, 'abil2t', ['--expect', 'pulsefinder']);
    check('a page that never arrived is named, and the rest is read', /record-damaged\s+\| page 2 of \d+ is missing/.test(r2.text) && line(r2.text, 'ok', 'pulsefinder', 'valid'), r2.text.slice(0, 2000));
  });
  guarded('reader: the dummy', () => {
    const r = readerCase({ uses: [['hex-barrier', recs.died]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 3: readings before the death stand', line(r.text, 'ok', 'hex-barrier', 'traces at 500 ms') && line(r.text, 'ok', 'hex-barrier', 'traces at 2000 ms') && line(r.text, 'ok', 'hex-barrier', 'valid'), r.text.slice(0, 3000));
    check('correction 3: readings after the death are marked one by one', line(r.text, 'INVALID', 'hex-barrier', 'traces at 6000 ms') && line(r.text, 'INVALID', 'hex-barrier', 'dummy at 6000 ms') && /AFTER THE DUMMY DIED/.test(r.text), r.text.slice(0, 4000));
    check('correction 3: the death is shown, not counted', line(r.text, '..', 'hex-barrier', 'dummy-died'));
    check('correction 3: the section shot after the death is INVALID', line(r.text, 'INVALID', 'hex-barrier', 'section-shot') || line(r.text, 'MISSING', 'hex-barrier', 'section-shot'), (r.text.match(/section-shot.*$/m) || [''])[0]);
    const f = readerCase({ uses: [['hex-barrier', recs.fresh]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 3: the fresh-dummy line of a use that had one', line(f.text, 'ok', 'hex-barrier', 'fresh-dummy') && /fresh-dummy\s+\| replaced: health and armour 46 -> 150, 2 shots/.test(f.text), (f.text.match(/fresh-dummy.*$/m) || [''])[0]);
    const none = clone(recs.hex.rec); none['fresh-dummy'] = null;
    const n2 = readerCase({ uses: [['hex-barrier', none]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 3: a shot use without a fresh-dummy step is MISSING it', line(n2.text, 'MISSING', 'hex-barrier', 'fresh-dummy'));
    const bad = clone(recs.fresh); bad['fresh-dummy'].why = 'not-replaced';
    const b2 = readerCase({ uses: [['hex-barrier', bad]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 3: a fresh-dummy step that did not get a new dummy is an ERROR', line(b2.text, 'ERROR', 'hex-barrier', 'fresh-dummy'));
  });
  guarded('reader: leftovers and waits', () => {
    const r = readerCase({ uses: [['hex-barrier', recs.leftover]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('correction 4: the wait for what the previous use left is shown', /left-wait\s+\| waited \d+ ms for what use serial \d+ left: gone \[\]; still standing \['BP_Medic_ShieldSection_TS_C'\]/.test(r.text), (r.text.match(/left-wait.*$/m) || [''])[0]);
    check('a before trace first meeting a leftover is INVALID', line(r.text, 'INVALID', 'hex-barrier', 'leftover-in-the-way'));
  });
  guarded('reader: the first round\'s lines still hold', () => {
    const inv = readerCase({ uses: [['hex-barrier', recs.facingOff]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('an invalid use is marked', line(inv.text, 'INVALID', 'hex-barrier', 'valid') && line(inv.text, 'INVALID', 'hex-barrier', 'facing-before'));
    const ih = readerCase({ uses: [['hex-barrier', recs.inhand]] }, 'abil2t', ['--expect', 'hex-barrier']);
    check('the pistol in hand at the left press is INVALID', /!! INVALID\s+\| hex-barrier\s+\| in-hand-at-use\s+\| BP_Pistol_Weapon_C/.test(ih.text));
    const pf = readerCase({ uses: [['pulsefinder', recs.pulse.rec]] }, 'abil2t', ['--expect', 'pulsefinder']);
    check('pulsefinder: Detected tag and waves read', /detected-on-dummy\s+\| \+Ability\.Status\.Effect\.Negative\.Detected at \d+ ms/.test(pf.text) && /waves\s+\| 12 waves rowed, 3 more not rowed/.test(pf.text), pf.text.slice(0, 3000));
    check('pulsefinder: a capped wave says so', /projectile\s+\| GAP_Primary_Recon_Sensor_Projectile_C .*rows \d+ \(capped at 25\)/.test(pf.text));
    const blind = clone(recs.hex.rec); blind.baseline.traces['sight-body-to-dummy'].seen = false;
    check('a wall whose before sight does not see the dummy is INVALID', line(readerCase({ uses: [['hex-barrier', blind]] }, 'abil2t', ['--expect', 'hex-barrier']).text, 'INVALID', 'hex-barrier', 'wall-comparison'));
    const ended = readerCase({ transcript: GOOD('abil2t').replace('(closed by this runner)', '(ENDED BY ITSELF)') }, 'abil2t', ['--expect', '']);
    check('a game that ended by itself is an ERROR with the crash-dump line', line(ended.text, 'ERROR', 'session', 'game exit') && /read-crash-dump\.py latest before any cause is named/.test(ended.text));
    const far = readerCase({ transcript: GOOD('abil2t').replace('395 cm from the dummy', '900 cm from the dummy') }, 'abil2t', ['--expect', '']);
    check('a gate 900 cm from the dummy is INVALID', line(far.text, 'INVALID', 'session', 'gate'));
    const clean = readerCase({}, 'abil2t', ['--expect', '']);
    check('a clean session marks no session line but the missing bridge slice', !/^!! .*\| session /m.test(clean.text) && line(clean.text, 'MISSING', 'bridge', 'log of the run'), clean.text.slice(0, 1200));
    const wrong = readerCase({ launcher: 'Spectre Merged: newest completed build v68.\n' }, 'abil2t-v81', ['--expect', '']);
    check('a numbered run loaded from another build is INVALID', line(wrong.text, 'INVALID', 'session', 'built from'));
    const kitBad = readerCase({ kits: [['kit-bloom', { probe: 'ability-measure-kit', word: 'kit-bloom', next: 'kit-select', kit: 'bloom' }], ['report', { probe: 'ability-measure-kit', word: 'report', complete: true, 'player-sponsor': 'Sponsor_Remnant', requested: 'Sponsor_Remnant', bodies: [] }]] }, 'abil2t', ['--expect', '']);
    check('a kit report naming another sponsor is INVALID', line(kitBad.text, 'INVALID', 'kit', 'report script 2'), kitBad.text.slice(0, 1500));
    const V81 = '[1/1] Original projectile display initialization installed on 19 of 19 projectile classes\n';
    const b81 = readerCase({ bridge: V81 }, 'abil2t-v81', ['--expect', '']);
    check('v81 install line read', line(b81.text, 'ok', 'bridge', 'display install'));
    const dflt = readerCase({}, 'abil2b-v81', []);
    check('tag abil2b-v81 expects the abil2b uses', /!! MISSING \| meltdown\s+\| scheduled/.test(dflt.text) && /!! MISSING \| patches\s+\| scheduled/.test(dflt.text), dflt.text.slice(0, 2000));
    const nano = makeGame({ kind: 'thrown', slots: NANO_SLOTS, sponsor: 'Sponsor_Momentum' });
    nano.run(RUN, 'use-nano-sphere'); nano.advance(wait('nano-sphere'));
    const nr = assembleJS(collect(nano));
    const fixed = clone(nr); for (const p of fixed.projectiles) for (const r of p.rows) r[1] = r[2].slice();
    const F = Object.assign(filesOf('abil2b', { uses: [['nano-sphere', nr]] }), filesOf('abil2b-v81', { uses: [['nano-sphere', fixed]] }));
    const cmp = readerRun(['--compare', 'abil2b', 'abil2b-v81'], F);
    check('compare: both builds side by side, PASS for the object on its path', cmp.code === 0 && /^nano-sphere\s+\| GAP_Momentum_LightningBall_C\s+\| x1 0-1000 max \d{4,}, after \d+, 0-500 within 1 \d+\/\d+ no\s+\| x1 0-1000 max 0, after 0, 0-500 within 1 (\d+)\/\1 PASS$/m.test(cmp.text), cmp.text.slice(0, 1500));
  });
}

// ---------- 11. the checker's cases (adversarial second reading, 2026-12-10) ----------
// Cases the sections above do not reach. Each says what it shows; the stand-in is still this file's own.
const useClock = (g, key) => { for (let i = 0; i < 2000; i++) { const R = g.ctx.abilityMeasure2 && g.ctx.abilityMeasure2.run; if (R && R.rec.use === key && R.rec.times['t-use'] !== undefined) return R; g.advance(10); } return null; };
guarded('checker: a dummy that dies between two of the probe\'s 100 ms health samples, just before a moment', () => {
  // The probe samples the dummy every 5th tick (100 ms); a moment runs on its own timer. A death 5 ms before the
  // 6000 ms moment is seen by the moment's own dummy reading (health 0) before the sample dates it.
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-hex-barrier');
  const R = useClock(g, 'hex-barrier');
  check('checker B: the use reached its use moment', !!R);
  const t6000 = R.rec['started-at'] + R.rec.times['t-use'] + 6000;
  g.advance(t6000 - 5 - g.clock.t); g.killDummy(); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  const m = rec.moments.find(x => x.at === 6000);
  // In this stand-in the moments fall on the sample grid (U = K + 3000), so the sample and the moment share a
  // millisecond. In the game the timers have no common phase: the record is given the sample 40 ms after the moment,
  // as a sample that fell later would have dated it.
  check('checker B (precondition): the moment read the dead dummy', m && m.dummy.health === 0 && rec['dummy-died'] <= m.ms + 5, JSON.stringify({ died: rec['dummy-died'], ms: m && m.ms, h: m && m.dummy.health }));
  rec['dummy-died'] = m.ms + 40;
  const r = readerCase({ uses: [['hex-barrier', rec]] }, 'abil2t', ['--expect', 'hex-barrier']);
  check('checker B: a moment whose own dummy reading shows the death is INVALID (traces and dummy)', line(r.text, 'INVALID', 'hex-barrier', 'traces at 6000 ms') && line(r.text, 'INVALID', 'hex-barrier', 'dummy at 6000 ms'), (r.text.match(/^.*traces at 6000 ms.*$/m) || [''])[0].slice(0, 300));
  check('checker B: the moments before it stand', line(r.text, 'ok', 'hex-barrier', 'traces at 2000 ms'));
});
guarded('checker: a shot whose after-reading came after the death', () => {
  // The shot's after-reading is taken 710 ms after the Fire press (probe: press at +300, after at +1010); the first
  // reader voided a shot only if the death was at most 650 ms after the press.
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-hex-barrier');
  const R = useClock(g, 'hex-barrier');
  const K = R.rec.times.k, t0 = R.rec['started-at'];
  // tick samples at K + 100 m; the shot is fired at U + 2600 + 300 = K + 5900; the after-reading at K + 6610.
  g.advance(t0 + K + 6560 - g.clock.t); g.killDummy(); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  const s = rec.shot;
  check('checker C (precondition): death dated after fired+650 and before the after-reading', typeof rec['dummy-died'] === 'number' && rec['dummy-died'] > s['fired-ms'] + 650 && s['dummy-after'].health === 0, JSON.stringify({ died: rec['dummy-died'], fired: s['fired-ms'], after: s['dummy-after'] }));
  const r = readerCase({ uses: [['hex-barrier', rec]] }, 'abil2t', ['--expect', 'hex-barrier']);
  check('checker C: the shot read after the death is INVALID', line(r.text, 'INVALID', 'hex-barrier', 'shot-shot'), (r.text.match(/^.*shot-shot.*$/m) || [''])[0].slice(0, 300));
  check('checker C: the control shot before the death stands', !line(r.text, 'INVALID', 'hex-barrier', 'control-shot'), (r.text.match(/^.*control-shot.*$/m) || [''])[0].slice(0, 300));
});
guarded('checker: damage at exactly record character 49,092', () => {
  const g = makeGame({ kind: 'pulse', slots: PULSE_SLOTS, sponsor: 'Sponsor_Recon' });
  g.run(RUN, 'use-pulsefinder'); g.advance(1000); g.spawnMany(14); g.advance(wait('pulsefinder'));
  const pages = collect(g).filter(p => typeof p.chunk === 'string').map(clone);
  const total = pages.reduce((a, p) => a + p.chunk.length, 0);
  check('checker A (precondition): the record is longer than 49,092 + 25 characters', total > DAMAGE_AT + 25, total);
  let start = 0, hit = null;
  for (const p of pages) { if (DAMAGE_AT >= start && DAMAGE_AT + 25 <= start + p.chunk.length) { hit = [p, DAMAGE_AT - start]; break; } start += p.chunk.length; }
  check('checker A (precondition): one page holds record characters 49,092 to 49,116', !!hit);
  const [p, at] = hit;
  p.chunk = p.chunk.slice(0, at) + '\u0000'.repeat(25) + p.chunk.slice(at + 25);
  const r = readerCase({ uses: [['pulsefinder', null, pages]] }, 'abil2t', ['--expect', 'pulsefinder']);
  check('checker A: the reader names record character 49092', new RegExp('record-damaged\\s+\\| page ' + p.page + ' DAMAGED: 25 NUL characters from page character ' + at + ' \\(record character 49092\\)').test(r.text), (r.text.match(/record-damaged.*$/m) || [''])[0]);
  check('checker A: the record is read, not MISSING', !/MISSING \| pulsefinder\s+\| record/.test(r.text) && line(r.text, 'ok', 'pulsefinder', 'kit'));
  // The same damage with an earlier page missing: the record character cannot be counted and must not be given.
  const lost = pages.filter(x => x.page !== 1);
  const r2 = readerCase({ uses: [['pulsefinder', null, lost]] }, 'abil2t', ['--expect', 'pulsefinder']);
  check('checker A2: with page 1 missing the damaged page gives no record character counted without it', /record-damaged\s+\| page 1 of \d+ is missing/.test(r2.text) && !new RegExp('page character ' + at + ' \\(record character ' + (DAMAGE_AT - pages[0].chunk.length) + '\\)').test(r2.text) && /record character not known: an earlier page is missing/.test(r2.text), (r2.text.match(/DAMAGED.*$/m) || [''])[0]);
});
guarded('checker: the dummy-died field itself lost to damage', () => {
  const rec = clone(recs.died);
  const pages = toPages(Object.assign(clone(rec), { use: 'hex-barrier', serial: 1 }), 1);
  const lines = pages[0].chunk.split('\n');
  const i = lines.findIndex(l => l.startsWith('["k","dummy-died"'));
  check('checker H (precondition): the dummy-died piece is a line of its own', i >= 0);
  lines[i] = '\u0000'.repeat(lines[i].length);
  pages[0].chunk = lines.join('\n');
  const r = readerCase({ uses: [['hex-barrier', null, pages]] }, 'abil2t', ['--expect', 'hex-barrier']);
  check('checker H: with dummy-died lost, a moment that read a dead dummy is not ok', !line(r.text, 'ok', 'hex-barrier', 'traces at 6000 ms') && !line(r.text, 'ok', 'hex-barrier', 'dummy at 6000 ms'), (r.text.match(/^.*traces at 6000 ms.*$/m) || [''])[0].slice(0, 200));
  check('checker H: the loss of the dummy-died field is named', /the field dummy-died is lost/.test(r.text));
});
guarded('checker: the section shot on the first round\'s Hex layout', () => {
  const g = makeGame({ kind: 'wall', hexRound1: true });
  g.run(RUN, 'use-hex-barrier'); g.advance(wait('hex-barrier'));
  const rec = assembleJS(collect(g));
  const tg = rec['section-shot'] && rec['section-shot'].target;
  check('checker S: the section shot was aimed', !!tg && rec['section-shot'].facing && rec['section-shot'].facing.valid === true, JSON.stringify(rec['section-shot']).slice(0, 400));
  check('checker S: it is aimed at a part that blocks shots (not the shared Sphere on the floor at the pivot)', !!tg && /StaticMesh/.test(tg.part) && tg['blocks-shot'] === true, JSON.stringify(tg));
  check('checker S: it is aimed at the section\'s own place (its bounds\' centre), not the pivot', !!tg && tg.at[0] === 300 && tg.at[1] === 30 && tg.at[2] === 100 && tg.point === 'bounds-origin', JSON.stringify(tg));
  const r = readerCase({ uses: [['hex-barrier', rec]] }, 'abil2t', ['--expect', 'hex-barrier']);
  check('checker S: the reader names the point and whether the part blocks shots', /section-shot\s+\| target BP_Medic_ShieldSection_TS_C#0 \[StaticMesh .* at \[300, 30, 100\] \(bounds-origin, blocks shots True; \d+ cm off the line\)/.test(r.text), (r.text.match(/section-shot.*$/m) || [''])[0]);
});
guarded('checker: tags, build argument, leftovers from two uses back', () => {
  const a81 = readerCase({}, 'abil2a-v81', []);
  check('checker E: tag abil2a-v81 expects the seven walls', ['prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'forcefield', 'hex-barrier'].every(k => new RegExp('!! MISSING \\| ' + k + '\\s+\\| scheduled').test(a81.text)) && /build v81/.test(a81.text), a81.text.slice(0, 600));
  for (const s of ['a', 'b']) {
    const one = fs.readFileSync(path.join(MEASURE, 'run-abil1' + s + '.cmd'), 'latin1').split('\r\n');
    const two = fs.readFileSync(path.join(MEASURE, 'run-abil2' + s + '.cmd'), 'latin1').split('\r\n');
    const guardLine = l => /a second start was refused|findstr\.exe" \/r \/x|belongs to a run with a build number|tasklist\.exe|ENDED BY ITSELF|:backup|:keep/.test(l);
    const g1 = one.filter(guardLine), g2 = two.filter(guardLine);
    check('checker D/E: run-abil2' + s + '.cmd keeps every guard line of run-abil1' + s + '.cmd, changed only by the session name', g1.length >= 7 && g1.length === g2.length && g1.every((l, k) => l.split('abil1' + s).join('abil2' + s) === g2[k]), g1.length + ' ' + g2.length);
  }
  // A leftover from two uses back (not the last use's) is still flagged on the line.
  const h = makeGame({ kind: 'wall' });
  h.run(RUN, 'use-hex-barrier'); h.advance(wait('hex-barrier')); collect(h);
  h.ctx.abilityMeasure2.lastUse = -1;
  h.run(RUN, 'use-hex-barrier'); h.advance(wait('hex-barrier'));
  const st = assembleJS(collect(h));
  check('checker F: a standing leftover of an earlier (not the last) use is flagged on the before line', st.baseline.traces['vis-forward'].leftover === true && st['left-wait']['still-standing'].length === 0, JSON.stringify(st['left-wait']));
});

console.log('ability measure, second round, offline test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
