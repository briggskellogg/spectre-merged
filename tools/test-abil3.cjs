// Offline test of the class session abil3: mod/probe/ability-measure3-run.js, mod/probe/abil3-forms.js, the reader
// tools/read-abil3.py and the generator tools/pending/abilities/abil3/make_abil3_cmd.py with its run-abil3.cmd.
// File-only: it starts no game and no runner, and writes no file in the repository (the reader is given its files on
// standard input; mutated copies of the reader and the generator go to a fresh folder of the system's temporary
// folder and are removed). The probes run in a Node vm against a stand-in of the game objects they touch, with a fake
// clock; the whole stage list of run-abil3.cmd is walked in it. The stand-in is mine: it shows the probes' and the
// reader's own logic, not that the game answers so. It refuses what the engine is known to refuse:
//   - a two-argument delegate Add with a function made by a script ("Closures inherit 'this' and do not support
//     binding; use the 1-param version of .Add": MEASURED, the store's first session);
//   - GetControlRotation on the player controller ("function is not defined on type": MEASURED, matchplay1).
// usage: node tools/test-abil3.cjs                      exit code 0 when every check passes and every fault is caught
//        node tools/test-abil3.cjs --rehearse DIR       also writes reader rehearsal folders under DIR (outside the
//                                                       repository) and runs the reader on each from the files
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const root = path.join(__dirname, '..');
const RUN = fs.readFileSync(path.join(root, 'mod/probe/ability-measure3-run.js'), 'utf8');
const FORMS = fs.readFileSync(path.join(root, 'mod/probe/abil3-forms.js'), 'utf8');
const READER = path.join(root, 'tools/read-abil3.py');
const GEN = path.join(root, 'tools/pending/abilities/abil3/make_abil3_cmd.py');
const CMD = path.join(root, 'tools/pending/abilities/abil3/run-abil3.cmd');
const TERMS = path.join(root, 'tools/pending/abilities/abil3/terms.md');
const REHEARSE = process.argv.indexOf('--rehearse') >= 0 ? process.argv[process.argv.indexOf('--rehearse') + 1] : null;
let passed = 0, failed = 0;
const fails = [];
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; fails.push(name); console.log('FAIL ' + name + (detail !== undefined ? ': ' + String(detail).slice(0, 400) : '')); } };
const guarded = (label, fn) => { try { fn(); } catch (e) { check(label + ' (ran without throwing)', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : e); } };
const py = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs/Python/Python312/python.exe'), 'python'].filter(Boolean)
  .find(p => { try { cp.execFileSync(p, ['--version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } });
const PYENV = Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1' });
const CLOSURE = "Closures inherit 'this' and do not support binding; use the 1-param version of .Add";
const NOT_DEFINED = "function is not defined on type 'BP_SpectreShootingRangeController_C'";

// ---------- the stand-in game ----------
const KITS = {
  start: { sponsor: 'Sponsor_Guardian', items: ['BP_Guardian_Bee_Barrier_Equipment_TS_C', 'BP_Guardian_Bee_Heal_Equipment_TS_C', 'BP_Guardian_Bee_Toxin_Equipment_C'] },
  pinnacle: { sponsor: 'Sponsor_Soldier', items: ['BP_Soldier_SplinterGrenade_Equipment_C', 'BP_Soldier_Stim_Equipment_Offhand_C', 'BP_Soldier_FlashGrenade_Equipment_C'] },
  morrgen: { sponsor: 'Sponsor_AreaControl', items: ['BP_AreaControl_VisionBlocker_Equipment_C', 'BP_AreaControl_Secondary_Equipment_C', 'BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C'] },
  monark: { sponsor: 'Sponsor_Remnant', items: ['BP_Forcefield_Equipment_C', 'BP_PrepWall_Equipment_C', 'BP_SiphonWave_Equipment_C'] }
};
function makeGame(opt = {}) {
  const clock = { t: 7000000, seq: 0 };
  const timers = new Map();
  const g = { clock, timers, inputs: [], held: new Set(), pictures: [], marks: [], adds: 0, refused: [], controllerReads: 0, kit: 'start' };
  const later = (ms, fn) => { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: 0 }); return id; };
  const cls = n => ({ name: n });
  const AActor = cls('AActor'), AAbilityProjectile = cls('AAbilityProjectile'), ASpectrePlayerPawn = cls('ASpectrePlayerPawn'), UPrimitiveComponent = cls('UPrimitiveComponent');
  const actors = [];
  let serial = 100;
  // The engine's delegate: a two-argument Add takes only an object's own class method (MEASURED, store1).
  const classMethods = new Set();
  const delegate = () => ({ Add(fn, name) { if (arguments.length >= 2 && !classMethods.has(fn)) { g.refused.push('add'); throw Error(CLOSURE); } g.adds++; }, Remove() {} });
  const add = (a, kinds) => {
    a.kinds = ['AActor'].concat(kinds || []); a.dead = false; actors.push(a);
    a.s = '[' + a.cn + '_' + (serial++) + ' - <<' + ((kinds || [])[0] || 'AActor') + '>>]'; a.toString = () => a.s;
    if (!a.GetLifeSpan) a.GetLifeSpan = () => 0;
    if (!a.GetOwner) a.GetOwner = () => null;
    if (!a.K2_GetActorLocation) a.K2_GetActorLocation = () => V(0, 0, 0);
    a.OnActorBeginOverlap = delegate();
    return a;
  };
  const V = (X, Y, Z) => ({ X, Y, Z });
  const asc = set => ({ GetOwnedGameplayTags: () => ({ GameplayTags: [...set].map(t => ({ TagName: t })) }) });
  const tagFor = (set, tag, ms) => { set.add(tag); later(ms, () => set.delete(tag)); };
  const DUMMY_AT = V(-800, -8870, 90), FLOOR = 2;
  let cur = null;
  const makeDummy = () => {
    const st = { health: 100, armour: 50, tags: new Set() };
    const d = add({ cn: 'BP_Spectre_Bot_ShootingRange_Dummy_C', st, K2_GetActorLocation: () => ({ ...DUMMY_AT }), K2_GetActorRotation: () => ({ Pitch: 0, Yaw: -90, Roll: 0 }),
      CapsuleComponent: { GetScaledCapsuleHalfHeight: () => 88, GetCollisionEnabled: () => 1, GetScaledCapsuleRadius: () => 34 },
      Mesh: { GetSocketLocation: () => V(-800, -8870, 160), GetCollisionEnabled: () => 1, bHiddenInGame: false }, bHidden: false }, ['ASpectrePlayerPawn']);
    d.AvatarState = { getHealth: () => st.health, getArmor: () => st.armour, GetSpectreAbilitySystemComponent: () => asc(st.tags) };
    return d;
  };
  cur = makeDummy();
  const damage = n => {
    const s = cur.st; if (cur.dying) return;
    const a = Math.min(s.armour, n); s.armour -= a; s.health = Math.max(0, s.health - (n - a));
    if (s.health <= 0) { cur.dying = true; const old = cur; later(1500, () => { old.dead = true; cur = makeDummy(); }); }
  };
  const rot = { Pitch: 0, Yaw: 0, Roll: 0 };
  const EYE = V(-800, -9220, 164); // the dummy faces the body (yaw -90; MEASURED abil2: eye at Y -9201, dummy at -8870)
  const bodyTags = new Set(['Cheat.UnlimitedHealth', 'Cheat.UnlimitedArmor']);
  const otherTags = new Set();
  let otherAt = V(-1200, -9220, 100);
  let items = {}, inHand = null, pressed = null;
  const weapon = { s: '[BP_Pistol_Weapon_C_9 - <<ASpectreInventoryItemBase>>]', GetItemCount: () => 12, GetPrimaryAbilityInstance: () => null };
  weapon.toString = () => weapon.s;
  inHand = weapon;
  const body = add({ cn: 'BP_Spectre_Pawn_FT_C', K2_GetActorLocation: () => V(-800, -9220, 100),
    GetActorEyesViewPoint: () => ({ OutLocation: { ...EYE }, OutRotation: { ...rot } }),
    ForceViewRotation: r => { rot.Pitch = r.Pitch; rot.Yaw = r.Yaw; }, GetControlRotation: () => ({ ...rot }),
    GetPrimaryEquippedItem: () => inHand, GetItemEquipInputName: () => 'SecondaryWeapon' }, ['ASpectrePlayerPawn']);
  body.AvatarState = { getHealth: () => 100, getArmor: () => 0, GetSpectreAbilitySystemComponent: () => asc(bodyTags),
    getPrimaryEquipment: () => items.primary, getSecondaryEquipment: () => items.secondary, getTertiaryEquipment: () => items.tertiary };
  const other = add({ cn: 'BP_Spectre_Pawn_FT_C', K2_GetActorLocation: () => ({ ...otherAt }) }, ['ASpectrePlayerPawn']);
  other.AvatarState = { getHealth: () => 100, getArmor: () => 0, GetSpectreAbilitySystemComponent: () => asc(otherTags) };
  const redeploy = { state: 'None', busy: false, actor: null };
  const ps = { getAvatarPawns: () => [body, other], IsRedeployInProgress: () => redeploy.busy, GetActiveRedeployActor: () => redeploy.actor };
  if (!opt.noRedeploy) ps.RedeploySM = { GetCurrentStateName: () => redeploy.state };
  const pc = { toString: () => '[BP_SpectreShootingRangeController_C_1 - <<APlayerController>>]', K2_GetPawn: () => body, SetControlRotation: () => {}, PlayerState: ps,
    GetControlRotation: () => { g.controllerReads++; throw TypeError(NOT_DEFINED); } };
  // Where the view meets the floor: the stand-in's thrown objects land where the body looks.
  const landing = () => { const p = rot.Pitch * Math.PI / 180, y = rot.Yaw * Math.PI / 180; const dz = Math.sin(p); if (dz >= -0.01) return V(EYE.X, EYE.Y + 600, FLOOR); const k = (FLOOR - EYE.Z) / dz; return V(Math.round(EYE.X + Math.cos(p) * Math.cos(y) * k), Math.round(EYE.Y + Math.cos(p) * Math.sin(y) * k), FLOOR); };
  const dist2 = (A, B) => Math.hypot(A.X - B.X, A.Y - B.Y);
  // A projectile: flies from 'from' to 'to' in 'fly' ms, then rests; explodes at 'boom' ms (or never).
  const proj = (cn, from, to, fly, boom, extra) => {
    const born = clock.t;
    const at = () => { const k = Math.min(1, (clock.t - born) / fly); return V(from.X + (to.X - from.X) * k, from.Y + (to.Y - from.Y) * k, from.Z + (to.Z - from.Z) * k); };
    const p = add(Object.assign({ cn, K2_GetActorLocation: at, get bExploded() { return boom !== null && clock.t - born >= boom; },
      ProjectileMovementComp: { GetMovementStateLocation: at, get Velocity() { return clock.t - born < fly ? V(300, 0, 0) : V(0, 0, 0); } },
      CollisionComp: { K2_GetComponentLocation: () => at() } }, extra || {}), ['AAbilityProjectile']);
    return p;
  };
  const kill = (a, ms) => later(ms, () => { a.dead = true; });
  const steps = {
    grasp: { 'entry-checks': 0, 'entry-triggered': 0, 'check-overlap-true': 0, 'call-check-overlap': 0, traps: [] },
    siphon: { mode: 'installed', totals: { inventoryEvents: 1, installedCores: 1, accepted: 0, overlapCalls: 0 } },
    explosion: { seen: 0, bound: 0, exploded: 0, spawned: 0, handled: 0 }
  };
  const behaviours = {
    BP_Soldier_SplinterGrenade_Equipment_C: { ability: 'ThrowSM', use() {
      const to = landing(), main = proj('GAP_Soldier_Splinter_C', EYE, to, 600, 800); kill(main, 900);
      later(800, () => {
        const sp = add({ cn: 'BP_Soldier_SplinterSpawner_C', K2_GetActorLocation: () => ({ ...to }) }); kill(sp, 1000);
        for (let i = 0; i < 5; i++) later(150 * i, () => {
          const end = V(to.X + 60 * (i - 2), to.Y + 40, FLOOR);
          // Child 4 explodes in the air before it comes to rest; the others 500 ms after rest (the stand-in's own times).
          const boom = i === 4 ? 200 : 300 + (opt.childRestDelay || 500);
          const c = proj('GAP_Soldier_Splinter_SubProjectile_C', to, end, 300, boom,
            Object.assign({ MaxExplosionDamage: 30, MinimumExplosionDamage: 20, MaxExplosionClampDistance: 220, bAllowFriendlyFire: false }, opt.noChildField ? {} : { ExplosionTimeAfterProjectileRest: 2.5 }));
          // Checker: a child stays about 2 s after its explosion (SetLifeSpan(2), bundle 68494; MEASURED abil2b, e.g. exploded 7339, gone 9339).
          later(boom, () => damage(20)); kill(c, boom + 2000);
        });
        later(1500, () => { for (let k = 0; k < 2; k++) add({ cn: 'Proxy', K2_GetActorLocation: () => V(to.X + k, to.Y, 50), bHidden: true, GetOwner: () => body }); });
      });
    } },
    BP_Soldier_FlashGrenade_Equipment_C: { ability: 'ThrowSM', use() {
      const to = landing(), f = proj('GAP_Soldier_FlashGrenade_C', EYE, to, 700, 700); kill(f, 800);
      later(700, () => {
        const front = (to.Y - DUMMY_AT.Y) < 0; // the dummy faces yaw -90, that is toward -Y
        tagFor(cur.st.tags, 'Ability.Status.Effect.Flashed', front ? 1500 : 300);
        tagFor(bodyTags, 'Ability.Status.Effect.Flashed', 600);
      });
    } },
    BP_Soldier_Stim_Equipment_Offhand_C: { ability: 'AdrenalineSM', extraMachine: 'StateMachine', slot(it) {
      const m = it.machine; m.state = 'AdrenalineWaitForInjectState';
      later(600, () => {
        if (m.state !== 'AdrenalineWaitForInjectState' || opt.stimNoApply) return;
        m.state = 'ApplyAdrenaline'; bodyTags.add('Adrenaline.Healing'); otherTags.add('Effect.Adrenaline.SpeedBoost');
        m.walk = setIntervalLike(200, () => { otherAt = V(otherAt.X + 20, otherAt.Y, otherAt.Z); });
        m.end = later(opt.applyMs || 2000, () => endStim(m));
      });
    }, release(it) { const m = it.machine; if (m.state === 'ApplyAdrenaline') { timers.delete(m.end); endStim(m); } } },
    BP_AreaControl_Secondary_Equipment_C: { ability: 'ThrowSM', use() {
      const to = landing(), p = proj('GAP_AreaControl_Secondary_C', EYE, to, 300, 300); kill(p, 400);
      later(300, () => {
        const puddle = add({ cn: 'BP_AreaControl_Secondary_AcidPuddle_C', K2_GetActorLocation: () => ({ ...to }) });
        const cue = add({ cn: 'GC_Burning_C', K2_GetActorLocation: () => ({ ...DUMMY_AT }) });
        const burn = setIntervalLike(250, () => { if (!puddle.dead && dist2(to, DUMMY_AT) < 300) { cur.st.tags.add('Ability.Status.Burning'); damage(6); } });
        later(7000, () => { puddle.dead = true; timers.delete(burn); later(1000, () => cur.st.tags.delete('Ability.Status.Burning')); kill(cue, 1200); });
      });
    } },
    BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C: { ability: 'ThrowSM', use() {
      const to = landing(), p = proj('GAP_AreaControl_Tertiary_SlowTrap_C', EYE, to, 500, 500); kill(p, 600);
      later(500, () => {
        const decal = { bHiddenInGame: false, IsVisible() { return !this.bHiddenInGame; } };
        const slow = { on: 0, GetCollisionEnabled() { return this.on; }, GetScaledCapsuleRadius: () => 589.07 };
        const sm = { state: 'Arming', GetCurrentStateName() { return this.state; }, IsActive: () => true };
        const trap = add({ cn: 'BP_AreaControl_Tertiary_Duality_SlowTrap_C', K2_GetActorLocation: () => ({ ...to }), RadiusDecal: opt.trapNoDecal ? undefined : decal, TriggeredSlowCapsuleComponent: slow,
          DetonationOverlapCapsuleComponent: { GetScaledCapsuleRadius: () => 600 }, MainSkeletalMesh: { IsVisible: () => true }, HealthComponent: { GetCurrentHealth: () => 1 }, ActorSM: sm });
        later(200, () => {
          steps.grasp['entry-checks']++;
          if (dist2(to, DUMMY_AT) <= 600) {
            if (opt.graspPath === 'overlap') steps.grasp['check-overlap-true']++; else { steps.grasp['entry-triggered']++; steps.grasp['check-overlap-true']++; }
            sm.state = 'Triggered'; decal.bHiddenInGame = true; slow.on = 1; tagFor(cur.st.tags, 'Ability.Status.Effect.Slow', 10000);
            later(10000, () => { trap.dead = true; });
          }
        });
      });
    } },
    BP_SiphonWave_Equipment_C: { ability: 'SiphonWaveSM', use(it) {
      const m = it.machine; m.state = 'Fire'; later(100, () => { m.state = 'WaitingToSpawn'; }); later(400, () => { m.state = 'None'; steps.siphon.totals.accepted++; steps.siphon.totals.overlapCalls += 3; damage(Math.min(20, cur.st.health - 1)); });
    } },
    BP_Forcefield_Equipment_C: { ability: 'IceBlockSM', slot() {
      const parts = [{ toString: () => '[Sphere - <<USphereComponent>>]', on: 1, GetCollisionEnabled() { return this.on; }, GetCollisionProfileName: () => 'Custom', GetCollisionResponseToChannel: () => 2, IsVisible: () => true, K2_GetComponentLocation: () => V(-800, -9220, 100), GetScaledSphereRadius: () => 120 }];
      const bar = add({ cn: 'BP_Forcefield_Barrier_C', K2_GetActorLocation: () => V(-800, -9220, 90), K2_GetComponentsByClass: () => parts, HitMesh: { GetCollisionEnabled: () => parts[0].on } });
      add({ cn: 'GC_Invulnerable_C', K2_GetActorLocation: () => V(-800, -9220, 127) });
      later(5200, () => { parts[0].on = 0; });
      if (opt.barrierLife) kill(bar, opt.barrierLife);
      later(300, () => { inHand = weapon; });
    } },
    BP_AreaControl_VisionBlocker_Equipment_C: { ability: 'ThrowSM', use(it, action) {
      if (action !== 'AltFire') { g.overhand = true; return; }
      const to = landing(), p = proj('GAP_AreaControl_VisionBlocker_C', EYE, to, 900, 900); kill(p, 1000);
      later(900, () => {
        const smoke = add({ cn: 'BP_AreaControl_VisionBlocker_Smoke_C', K2_GetActorLocation: () => ({ ...to }) }); kill(smoke, 14000);
        steps.explosion.seen++; steps.explosion.exploded++; steps.explosion.spawned++; ctx.localGrenadeFactory.attempts.push(1);
        redeploy.state = 'Targeting';
        later(600, () => { redeploy.state = 'Redeploying'; redeploy.busy = true; redeploy.actor = smoke; });
        later(1600, () => { redeploy.state = 'None'; redeploy.busy = false; redeploy.actor = null; otherAt = V(to.X, to.Y, 100); });
      });
    } }
  };
  function setIntervalLike(ms, fn) { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: ms }); return id; }
  function endStim(m) { m.state = 'None'; bodyTags.delete('Adrenaline.Healing'); otherTags.delete('Effect.Adrenaline.SpeedBoost'); if (m.walk) timers.delete(m.walk); inHand = weapon; }
  const makeItem = name => {
    const b = behaviours[name] || {};
    const machine = { state: 'None', GetCurrentStateName() { return this.state; }, IsActive() { return this.state !== 'None'; } };
    const ability = {}; ability[b.ability || 'ThrowSM'] = machine;
    // Checker: a second machine of the ability that stays None (the full hold must wait for EVERY machine, not any).
    if (b.extraMachine) ability[b.extraMachine] = { state: 'None', GetCurrentStateName() { return this.state; }, IsActive: () => false };
    const it = { s: '[' + name + '_' + (serial++) + ' - <<ASpectreInventoryItemBase>>]', name, b, machine, GetItemCount: () => 2, GetPrimaryAbilityInstance: () => ability };
    it.toString = () => it.s;
    return it;
  };
  g.setKit = k => { g.kit = k; const n = KITS[k].items; items = { primary: makeItem(n[0]), secondary: makeItem(n[1]), tertiary: makeItem(n[2]) }; inHand = weapon; };
  g.setKit('start');
  const SLOT = { PrimaryEquipment: 'primary', SecondaryEquipment: 'secondary', TertiaryEquipment: 'tertiary' };
  const input = (who, action, ev) => {
    if (who !== pc) throw Error('wrong controller');
    g.inputs.push([clock.t, action, ev]);
    if (ev === 0) g.held.add(action); else g.held.delete(action);
    const slot = SLOT[action];
    if (slot) {
      const it = items[slot];
      if (ev === 0) { inHand = opt.notInHand === it.name ? weapon : it; pressed = slot; if (it.b.slot) it.b.slot(it); }
      else if (it.b.release) it.b.release(it);
      return;
    }
    if (ev !== 0) return;
    if (action === 'Fire' && inHand === weapon) { damage(26); return; }
    if ((action === 'Fire' || action === 'AbilityConfirm' || action === 'AltFire') && pressed && inHand === items[pressed]) {
      const it = items[pressed]; pressed = null;
      if (it.machine && it.b.ability === 'ThrowSM') { it.machine.state = 'Throwing'; later(400, () => { it.machine.state = 'None'; }); }
      if (it.b.use) it.b.use(it, action);
      later(400, () => { if (inHand === it) inHand = weapon; });
    }
  };
  const hit = (a, d) => ({ bBlockingHit: true, Actor: a, Distance: d, Location: V(-800, -8870, 150), Component: '[CollisionCylinder - <<x>>]' });
  const ctx = {
    GWorld: { toString: () => 'World' }, LocalRangeController: pc, Date: { now: () => clock.t }, JSON, Math, Number, String, Array, Object, Set, Map, Error, RegExp, TypeError,
    setTimeout: (fn, ms) => later(Math.max(0, ms || 0), fn), clearTimeout: id => timers.delete(id),
    setInterval: (fn, ms) => setIntervalLike(ms, fn), clearInterval: id => timers.delete(id),
    LibJavascript: { GetNetMode: () => 0 }, AActor, AAbilityProjectile, ASpectrePlayerPawn, UPrimitiveComponent,
    LibGameplay: { GetAllActorsOfClass: (w, c) => ({ OutActors: actors.filter(a => !a.dead && a.kinds.includes(c.name)) }) },
    UJavascriptLibrary: { IsPendingKill: a => !!a.dead },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': input },
    FVector: { makeVector: (x, y, z) => V(x, y, z) },
    LibMath: { FindLookAtRotation: (E, P) => ({ Pitch: Math.atan2(P.Z - E.Z, Math.hypot(P.X - E.X, P.Y - E.Y)) * 180 / Math.PI, Yaw: Math.atan2(P.Y - E.Y, P.X - E.X) * 180 / Math.PI, Roll: 0 }) },
    LibSystem: { GetComponentBounds: c => ({ Origin: c.K2_GetComponentLocation(), BoxExtent: V(50, 50, 50), SphereRadius: 120 }) },
    LibScript: { CheckPawnLineOfSightToActor: (a, b) => ({ $: a === body, OutHit: hit(b, 350) }) },
    LibTrace: { LineTraceShot: () => hit(cur, 350), LineTraceByCollisionChannel: () => hit(cur, 350) }
  };
  ctx.global = ctx;
  ctx.kitSelect = { report: () => ({ complete: true, 'player-sponsor': KITS[g.kit].sponsor }) };
  ctx.screenShots = { take: label => { g.pictures.push([clock.t, label]); return !(opt.pictureFails && opt.pictureFails(label)); } };
  ctx.soundCapture = { mark: text => { g.marks.push([clock.t, String(text)]); return true; } };
  if (!opt.noSteps) {
    if (!opt.noGrasp) ctx.localHiddenGraspLifecycle = { report: () => JSON.parse(JSON.stringify(steps.grasp)) };
    ctx.localSiphonWave = { report: () => JSON.parse(JSON.stringify(steps.siphon)) };
    ctx.localExplosionActors = { report: () => JSON.parse(JSON.stringify(steps.explosion)) };
    ctx.localGrenadeFactory = { attempts: [] };
  }
  vm.createContext(ctx);
  Object.assign(g, { ctx, pc, body, other, dummy: () => cur, delegate, classMethods, steps, redeploy, otherAt: () => otherAt, bodyTags, items: () => items, weapon });
  g.run = (src, word) => { ctx.scriptStageWord = word; const r = vm.runInContext(src, ctx); g.lastReply = r; return JSON.parse(r); };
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
  return g;
}

// ---------- helpers ----------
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
const balanced = g => { const held = new Set(); for (const [, a, e] of g.inputs) { if (e === 0) held.add(a); else held.delete(a); } return held.size === 0 && g.held.size === 0; };
const keysOk = (v, bad = []) => { if (Array.isArray(v)) { v.forEach(x => keysOk(x, bad)); return bad; } if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (!/^[a-z0-9-]+$/.test(k)) bad.push(k); keysOk(v[k], bad); } return bad; };
const pyRun = (args, input, file) => {
  try { return { code: 0, text: cp.execFileSync(py, ['-B'].concat(file ? [file] : [], args), { input, encoding: 'utf8', env: PYENV, maxBuffer: 64 << 20 }) }; }
  catch (e) { return { code: e.status, text: String(e.stdout) + String(e.stderr) }; }
};
// A source run as if it were the file at 'as' (so that its own folder is the real one): for the mutated reader and generator.
const RUN_AS = 'import sys\nas_, src = sys.argv[1], sys.argv[2]\nsys.argv = [as_] + sys.argv[3:]\ncode = open(src, encoding="utf-8").read()\nexec(compile(code, as_, "exec"), {"__name__": "__main__", "__file__": as_})\n';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'abil3-test-'));
const runMutated = (asFile, text, args, input) => {
  const f = path.join(TMP, 'm-' + Math.random().toString(36).slice(2) + '.py');
  fs.writeFileSync(f, text);
  try { return pyRun(['-c', RUN_AS, asFile, f].concat(args), input); } finally { fs.unlinkSync(f); }
};

// ---------- the stage list (the generator's own) ----------
const STAGES = py ? cp.execFileSync(py, ['-B', GEN, '--stages'], { encoding: 'utf8', env: PYENV }).trim().split(/\r?\n/) : [];

// A small WAVE file with the capture's cue points and labels: a tone 100 ms after each press mark.
function wavOf(marks, dropUse) {
  const rate = 2000, total = Math.ceil(((marks.length ? marks[marks.length - 1][0] : 0) + 2000) / 1000 * rate);
  const pcm = Buffer.alloc(total * 2);
  let seed = 7; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x7fffffff - 0.5) * 0.002; };
  for (let i = 0; i < total; i++) pcm.writeInt16LE(Math.round(noise() * 32767), i * 2);
  const keep = marks.filter(m => !(dropUse && m[1].endsWith(' ' + dropUse)));
  for (const [t, x] of keep) if (x.startsWith('press ')) { const s = Math.floor((t + 100) / 1000 * rate); for (let i = 0; i < rate / 5 && s + i < total; i++) pcm.writeInt16LE(Math.round(Math.sin(i / 2) * 0.3 * 32767), (s + i) * 2); }
  const fmt = Buffer.alloc(16); fmt.writeUInt16LE(1, 0); fmt.writeUInt16LE(1, 2); fmt.writeUInt32LE(rate, 4); fmt.writeUInt32LE(rate * 2, 8); fmt.writeUInt16LE(2, 12); fmt.writeUInt16LE(16, 14);
  const cue = Buffer.alloc(4 + 24 * keep.length); cue.writeUInt32LE(keep.length, 0);
  const labls = [];
  keep.forEach(([t, x], i) => { const b = 4 + 24 * i; cue.writeUInt32LE(i + 1, b); cue.writeUInt32LE(Math.floor(t / 1000 * rate), b + 4); cue.write('data', b + 8); cue.writeUInt32LE(0, b + 12); cue.writeUInt32LE(0, b + 16); cue.writeUInt32LE(Math.floor(t / 1000 * rate), b + 20);
    const txt = Buffer.from(x + ';\0'); const body = Buffer.concat([Buffer.alloc(4), txt]); body.writeUInt32LE(i + 1, 0); const h = Buffer.alloc(8); h.write('labl', 0); h.writeUInt32LE(body.length, 4); labls.push(Buffer.concat([h, body, body.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)])); });
  const adtl = Buffer.concat([Buffer.from('adtl')].concat(labls));
  const chunk = (id, b) => { const h = Buffer.alloc(8); h.write(id, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b, b.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const inner = Buffer.concat([Buffer.from('WAVE'), chunk('fmt ', fmt), chunk('data', pcm), chunk('cue ', cue), chunk('LIST', adtl)]);
  const riff = Buffer.alloc(8); riff.write('RIFF', 0); riff.writeUInt32LE(inner.length, 4);
  return Buffer.concat([riff, inner]);
}

// The whole session in the stand-in: every stage of the command, the runner's file names and transcript lines.
function session(src, opt = {}, forms = FORMS) {
  const g = makeGame(opt);
  const files = {}, lines = [], replies = {};
  const two = n => String(n).padStart(2, '0');
  const stamp = () => { const s = Math.floor((g.clock.t - 7000000) / 1000) + 36000; return '[' + two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60) + '.' + String((g.clock.t % 1000)).padStart(3, '0') + ']'; };
  let n = 0, captureStart = null;
  lines.push(stamp() + ' session abil3 starting: build latest, stages ' + STAGES.join(', '));
  for (const st of STAGES) {
    lines.push(stamp() + ' stage: ' + st);
    if (st === 'gate') { g.advance(12000); lines.push(stamp() + ' gate result: arrived; body swapped: True; 350 cm from the dummy; a shot at its chest first meets: nothing'); continue; }
    if (st === 'idle') { g.advance(3000); continue; }
    if (st === 'leave') { g.advance(1000); continue; }
    const [, file, word, secs] = st.split(':');
    n++;
    const base = path.basename(file, '.js');
    let reply;
    if (file.endsWith('screen-shot.js')) reply = word === 'state' ? { word, 'command-kind': 'function', following: false, running: false, left: 0, failed: 0, errors: [], 'asked-count': g.pictures.length, asked: g.pictures.slice(-400) } : { word, following: word === 'follow-on', failed: 0, errors: [] };
    else if (file.endsWith('sound-capture.js')) { if (word.startsWith('start-')) captureStart = g.clock.t; reply = word === 'stop' ? { word, 'mark-count': g.marks.length, marks: g.marks.map(m => [m[0] - captureStart, m[1]]).slice(0, 400) } : { word, 'start-kind': 'function' }; }
    else if (file.endsWith('ability-measure3-run.js')) reply = g.run(src, word);
    else if (file.endsWith('abil3-forms.js')) reply = g.run(forms, word);
    else if (file.endsWith('ability-measure-kit.js')) {
      if (word.startsWith('kit-')) { g.setKit(word.slice(4)); reply = { word, requested: KITS[g.kit].sponsor }; }
      else if (word === 'restore') { g.setKit('start'); reply = { word, requested: KITS.start.sponsor }; }
      else reply = { word, 'player-sponsor': KITS[g.kit].sponsor, complete: true, requested: KITS[g.kit].sponsor, bodies: [{ items: KITS[g.kit].items.map(c => ({ 'item-class': c })) }] };
    } else if (file.endsWith('kit-select.js')) reply = { complete: true, 'player-sponsor': KITS[g.kit].sponsor };
    if (opt.stageHook) reply = opt.stageHook(n, base, word, reply);
    const name = 'feel-abil3-script-' + n + '-' + base + (word ? '-' + word : '') + '.json';
    if (reply !== null && reply !== undefined) { files[name] = JSON.stringify(reply); replies[name] = reply; lines.push(stamp() + ' script ' + file + ' ' + (word ? '(' + word + ') ' : '') + 'answered: ' + JSON.stringify(reply).slice(0, 300)); }
    else lines.push(stamp() + ' script ' + file + ' ' + (word ? '(' + word + ') ' : '') + 'gave no reply');
    g.advance(800 + (secs ? Number(secs) * 1000 : 0));
  }
  lines.push(stamp() + ' session abil3 completed with the game still running');
  lines.push(stamp() + ' game exit code 0xFFFFFFFF at 10:10:00 (closed by this runner)');
  lines.push(stamp() + ' sound recording: logs/smcapture-abil3-classes.wav (1.2 MB)');
  lines.push(stamp() + ' saved settings unchanged');
  files['hands-off-abil3.txt'] = lines.join('\n') + '\n';
  files['launcher-abil3.txt'] = 'Spectre Merged: newest completed build v68.\n';
  files['series-abil3.txt'] = '==== attempt started, tag abil3\nbefore: the 19 files this session depends on are as when the command was made\n 9:50 saved settings files are byte for byte as before the run\nafter: the 19 files this session depends on are as when the command was made\n';
  files['range-bridge-abil3.txt'] = 'Original projectile display initialization installed class=GAP_Soldier_Splinter_C\n';
  const marks = g.marks.map(m => [m[0] - captureStart, m[1]]);
  files['smcapture-abil3-classes.wav'] = 'base64:' + wavOf(marks, opt.dropSoundUse).toString('base64');
  // The records, assembled from the collect replies.
  const recs = {};
  let lastUse = null, pages = [];
  for (const nm of Object.keys(replies).sort((a, b) => Number(/script-(\d+)-/.exec(a)[1]) - Number(/script-(\d+)-/.exec(b)[1]))) {
    const m = /ability-measure3-run-(use-([a-z-]+)|collect-\d)\.json$/.exec(nm);
    if (!m) continue;
    if (m[2]) { if (lastUse) recs[lastUse] = assembleJS(pages); lastUse = m[2]; pages = []; }
    else pages.push(replies[nm]);
  }
  if (lastUse) recs[lastUse] = assembleJS(pages);
  return { g, files, replies, recs, marks };
}
const readerOn = (files, extra = []) => pyRun(['abil3', '--stdin-files'].concat(extra), JSON.stringify(files), READER);
const lastLine = t => String(t).trim().split(/\r?\n/).pop();
const markedLine = (text, mark, who, reading) => new RegExp('^!! ' + mark + '\\s*\\| ' + who + '\\s*\\| ' + reading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'm').test(text);

// ---------- 1. texts ----------
const BRIDGE_LIMIT = 65534, PREFIX = 700;
guarded('texts', () => {
  for (const [name, code] of [['probe', RUN], ['forms', FORMS]]) {
    check(name + ': fits the bridge with the runner\'s prefix', Buffer.byteLength(code) + PREFIX < BRIDGE_LIMIT, Buffer.byteLength(code));
    check(name + ': ASCII only', /^[\x00-\x7f]*$/.test(code));
    check(name + ': binds no listener (no .Add( or .Remove()', !/\.(Add|Remove)\(/.test(code));
    check(name + ': no defineProperty, no Spawn, no destroy, no health write', !/defineProperty|SpawnActor|\.Spawn\(|DeferredActorSpawn|K2_DestroyActor|SetLifeSpan|\.(set|Set)(Health|Armor|Armour)\b/.test(code));
    check(name + ': never reads the controller\'s control rotation', !/(pc|R\.pc|LocalRangeController)\.GetControlRotation/.test(code));
    check(name + ': writes no item class in plain text', !/BP_[A-Za-z_]*Equipment/.test(code));
  }
  const setters = (RUN.match(/\.(Set[A-Za-z]+|K2_Set[A-Za-z]+|ForceViewRotation)\(/g) || []).filter(s => s !== '.SetControlRotation(' && s !== '.ForceViewRotation(');
  check('probe: the only setters are the view\'s', setters.length === 0, setters);
  check('forms: no setter and no input', !/\.(Set[A-Za-z]+|ForceViewRotation)\(|AAgNh6Fq/.test(FORMS));
  check('probe: the press mark names the use', /mark\('press '\+action\+' '\+key\)/.test(RUN));
});

// ---------- 2. the table ----------
const table = makeGame().run(RUN, 'abilities').abilities;
guarded('table', () => {
  const want = ['splinter-grenade', 'flash-front', 'flash-back', 'adrena-full', 'adrena-early', 'meltdown', 'hidden-grasp', 'siphon-wave', 'forcefield', 'smoke-underhand'];
  check('table: the ten trials of the terms', want.every(k => table[k]) && Object.keys(table).length === 10, Object.keys(table));
  for (const k of want) {
    const c = table[k];
    check(k + ': moments inside the window', Math.max(...c.moments) < c.window, JSON.stringify(c.moments));
    check(k + ': the stage wait covers kit wait, leftovers, lead-in, the left delay and the window', c['stage-wait-s'] * 1000 >= 4000 + 4000 + c.pre + c['left-delay'] + c.window, c['stage-wait-s']);
    check(k + ': no shot of its own', c.shot === 0 && c.need === 0);
  }
  check('splinter: fresh dummy, burst series, child fields', table['splinter-grenade'].fresh && table['splinter-grenade'].burst && table['splinter-grenade'].fields);
  check('flash: pictures 100, 500, 1500 ms after the explosion, front and back at the same distance', JSON.stringify(table['flash-front'].boom) === '[100,500,1500]' && /^dummy-front-(\d+)$/.exec(table['flash-front'].aim)[1] === /^dummy-back-(\d+)$/.exec(table['flash-back'].aim)[1]);
  check('adrena: held, full and early, a picture at 1 s', table['adrena-full'].left === 'hold' && table['adrena-full'].hold === 'full' && table['adrena-early'].hold === 'early' && table['adrena-full'].moments.includes(1000) && table['adrena-early'].moments.includes(1000));
  check('meltdown: health every tick on a fresh dummy, moments before the dummy\'s death (abil2b: about 6.4 s after the use)', table.meltdown.hp && table.meltdown.fresh && Math.max(...table.meltdown.moments) < 6000);
  check('hidden-grasp: moments at 0.5, 3 and 11 s, and after its 10 s', [500, 3000, 11000].every(m => table['hidden-grasp'].moments.includes(m)) && table['hidden-grasp'].moments.some(m => m > 11000));
  check('forcefield: moments at 6.5, 10 and 20 s', [6500, 10000, 20000].every(m => table.forcefield.moments.includes(m)));
  check('smoke-underhand: AltFire, redeploy and the general step', table['smoke-underhand'].left === 'alt' && table['smoke-underhand'].redeploy && table['smoke-underhand'].step === 'explosion');
});

// ---------- 3. the stand-in's refusals ----------
guarded('refusals', () => {
  const g = makeGame();
  let m1 = null; try { g.pc.GetControlRotation(); } catch (e) { m1 = String(e.message); }
  check('stand-in: the controller\'s GetControlRotation is refused as the engine refuses it', m1 === NOT_DEFINED, m1);
  const d = g.delegate();
  let m2 = null; try { d.Add(() => 1, 'x'); } catch (e) { m2 = String(e.message); }
  let m3 = null; try { d.Add(function () { return 1; }, 'x'); } catch (e) { m3 = String(e.message); }
  let m4 = 'none'; try { d.Add(() => 1); } catch (e) { m4 = String(e.message); }
  const own = function method() {}; g.classMethods.add(own); let m5 = 'none'; try { d.Add(own, 'x'); } catch (e) { m5 = String(e.message); }
  check('stand-in: a two-argument Add with an arrow function is refused', m2 === CLOSURE, m2);
  check('stand-in: a two-argument Add with a plain function is refused', m3 === CLOSURE, m3);
  check('stand-in: the one-argument Add and a class method\'s two-argument Add are taken', m4 === 'none' && m5 === 'none', m4 + ' / ' + m5);
});

// ---------- 4. the first stage ----------
guarded('forms', () => {
  const g = makeGame();
  const r = g.run(FORMS, 'try');
  const names = (r.forms || []).map(f => f[0]);
  check('forms: ten reads, each alone, all ok in the stand-in', names.length === 10 && r.forms.every(f => f[1] === 'ok'), JSON.stringify(r.forms));
  check('forms: no controller rotation read', g.controllerReads === 0);
  const ob = (r.forms || []).find(f => f[0] === 'other-body');
  check('forms: the other body is not the possessed one (checker)', ob && ob[2] && ob[2].other && ob[2].other !== r.possessed && ob[2]['possessed-in-list'] === true, JSON.stringify(ob));
  check('forms: reply keys lower-case', keysOk(r).length === 0, keysOk(r));
  const g2 = makeGame({ noRedeploy: true });
  const r2 = g2.run(FORMS, 'try');
  check('forms: a refused read is named alone, the others still answer', r2.forms.filter(f => f[1] === 'threw').map(f => f[0]).join() === 'redeploy', JSON.stringify(r2.forms.filter(f => f[1] === 'threw')));
  const g3 = makeGame({ noSteps: true });
  const r3 = g3.run(FORMS, 'try');
  check('forms: a step not installed is said so, not thrown', r3.forms.filter(f => /^report-|grenade/.test(f[0])).every(f => f[1] === 'ok' && f[2] === 'not installed'));
  check('forms: unknown word refused', /^ERROR/.test(makeGame().run(FORMS, 'jump').error || ''));
});

// ---------- 5. the whole session in the stand-in ----------
// Checks on one session's records; returns the failures (used for the good session and for the planted faults).
function sessionChecks(S) {
  const out = [];
  const c = (name, ok, d) => { if (!ok) out.push(name + (d !== undefined ? ': ' + String(d).slice(0, 200) : '')); };
  const { g, recs, replies } = S;
  const want = ['splinter-grenade', 'flash-front', 'flash-back', 'adrena-full', 'adrena-early', 'meltdown', 'hidden-grasp', 'siphon-wave', 'forcefield', 'smoke-underhand'];
  for (const k of want) {
    const r = recs[k] || {};
    c(k + ': ended at the window\'s end', r.end && r.end.why === 'window-end', JSON.stringify(r.end && r.end.why));
    c(k + ': valid', r.valid === true, JSON.stringify(r['invalid-why']));
    c(k + ': no error in the record', Array.isArray(r.errors) && r.errors.length === 0, JSON.stringify(r.errors));
    c(k + ': every moment', Array.isArray(r.moments) && r.moments.length === table[k].moments.length);
    c(k + ': every picture taken', Array.isArray(r.pictures) && r.pictures.length > 0 && r.pictures.every(p => p[2] === true));
  }
  c('every press released', balanced(g));
  c('no controller rotation read', g.controllerReads === 0, g.controllerReads);
  c('no delegate refused, none bound', g.refused.length === 0 && g.adds === 0, g.refused.join());
  c('reply keys lower-case', Object.values(replies).every(r => keysOk(r).length === 0));
  c('every reply under the bound', Object.values(replies).every(r => JSON.stringify(r).length <= 44000));
  // Splinter
  const sp = recs['splinter-grenade'] || {};
  const kids = (sp.projectiles || []).filter(p => /SubProjectile/.test(p.cls));
  c('splinter: five children', kids.length === 5, kids.length);
  c('splinter: four at rest before they explode, 500 ms before it', kids.filter(p => p['rest-at'] !== null && p['exploded-at'] - p['rest-at'] >= 480 && p['exploded-at'] - p['rest-at'] <= 540).length === 4, JSON.stringify(kids.map(p => [p['rest-at'], p['exploded-at']])));
  c('splinter: one exploded in the air, never at rest', kids.filter(p => p['rest-at'] === null && p['exploded-at'] !== null).length === 1);
  c('splinter: the child\'s fields read', sp['child-fields'] && sp['child-fields']['rest-delay-s'] === 2.5 && sp['child-fields']['clamp-cm'] === 220 && sp['child-fields']['friendly-fire'] === false, JSON.stringify(sp['child-fields']));
  const b = sp.burst || {};
  const lastBoom = Math.max(...kids.map(p => p['exploded-at'] || 0));
  c('splinter: the series runs from the first child to one second after the last explosion', b.why === 'one-second-after-the-last-explosion' && b.stopped - lastBoom >= 1000 && b.stopped - lastBoom <= 1060 && Math.abs(b.started - Math.min(...kids.map(p => p.first))) <= 20, JSON.stringify(b));
  const bt = g.pictures.filter(p => / burst /.test(p[1])).map(p => p[0]);
  const gaps = bt.slice(1).map((t, i) => t - bt[i]);
  c('splinter: a picture every 100 ms', bt.length >= 20 && gaps.every(x => x >= 100 && x <= 120), JSON.stringify(gaps.slice(0, 8)));
  const prox = (sp.tracked || []).filter(t => t.cls === 'Proxy');
  c('splinter: the two Proxy actors, their owner and drawing', prox.length === 2 && prox.every(t => t.hidden === true && /BP_Spectre_Pawn_FT_C/.test(String(t.owner)) && t['hidden-end'] === true), JSON.stringify(prox.map(t => [t.owner, t.hidden, t['hidden-end']])));
  // Flash
  for (const [k, ms] of [['flash-front', 1500], ['flash-back', 300]]) {
    const r = recs[k] || {}, bm = r.boom || {};
    c(k + ': the explosion read near the aim point', bm.place && r.aim && Math.hypot(bm.place[0] - r.aim.point[0], bm.place[1] - r.aim.point[1]) < 15, JSON.stringify([bm.place, r.aim && r.aim.point]));
    const on = (r['tag-changes'] || []).find(x => x[1] === 'dummy' && x[2] === '+' && /Flashed/.test(x[3])), off = (r['tag-changes'] || []).find(x => x[1] === 'dummy' && x[2] === '-' && /Flashed/.test(x[3]));
    c(k + ': the dummy\'s Flashed tag read on the tick of the explosion', on && bm.at !== undefined && on[0] - bm.at <= 20, JSON.stringify([on, bm.at]));
    c(k + ': the dummy\'s Flashed window read to 20 ms', on && off && Math.abs(off[0] - on[0] - ms) <= 25, JSON.stringify([on, off]));
    const pt = g.pictures.filter(p => p[1].startsWith(k + ' boom+')).map(p => p[0]);
    const boomAbs = pt.length ? pt[0] - 100 : null;
    c(k + ': pictures 100, 500, 1500 ms after the explosion', pt.length === 3 && pt[1] - boomAbs >= 500 && pt[1] - boomAbs <= 520 && pt[2] - boomAbs >= 1500 && pt[2] - boomAbs <= 1520, JSON.stringify(pt.map(t => t - boomAbs)));
  }
  // Adrena-Link
  const af = recs['adrena-full'] || {}, ae = recs['adrena-early'] || {};
  c('adrena-full: released when the machine ended', af.hold && af.hold['released-by'] === 'machine-ended' && af.hold['released-ms'] - af.hold['none-ms'] >= 300 && af.hold['released-ms'] - af.hold['none-ms'] <= 340, JSON.stringify(af.hold));
  c('adrena-early: released 1 s after the heal began', ae.hold && ae.hold['released-by'] === 'one-second-after-heal' && ae.hold['released-ms'] - ae.hold['apply-ms'] >= 1000 && ae.hold['released-ms'] - ae.hold['apply-ms'] <= 1040, JSON.stringify(ae.hold));
  // Checker: the heal is first taken from the machine's own state (the stand-in shows state and tag on one tick), and
  // the full hold ends only after the ability's own machine read None (a second machine stays None all along).
  c('adrena-early: the heal read from the machine state', ae.hold && ae.hold['apply-by'] === 'state' && af.hold && af.hold['apply-by'] === 'state', JSON.stringify([ae.hold && ae.hold['apply-by'], af.hold && af.hold['apply-by']]));
  const afNone = (af['ability-states'] || []).find(s => s[1] === 'AdrenalineSM' && s[2] === 'None' && af.hold && s[0] > af.hold['apply-ms']);
  c('adrena-full: released 300 ms after the ability\'s own machine read None, not before', afNone && af.hold['released-ms'] - afNone[0] >= 280 && af.hold['released-ms'] - afNone[0] <= 340, JSON.stringify([afNone, af.hold && af.hold['released-ms']]));
  c('adrena-early: the machine left the heal at the release',(ae['ability-states'] || []).some(s => s[2] === 'None' && s[0] >= ae.hold['released-ms'] && s[0] <= ae.hold['released-ms'] + 40));
  for (const [k, r] of [['adrena-full', af], ['adrena-early', ae]]) {
    const ob = r['other-body'] || {};
    c(k + ': the other body before, at the moments and at the end', ob.before && ob.end && !ob.before.error && !ob.end.error && Array.isArray(ob.moments) && ob.moments.length === table[k].moments.length, JSON.stringify(ob).slice(0, 200));
    c(k + ': the other body moved during the heal and carried the speed tag', ob.before && ob.end && ob.end.at[0] > ob.before.at[0] && (r['tag-changes'] || []).some(x => x[1] === 'other' && x[2] === '+' && /SpeedBoost/.test(x[3])), JSON.stringify([ob.before && ob.before.at, ob.end && ob.end.at]));
    c(k + ': the slot key held, not tapped', (r.steps || []).filter(s => /^release SecondaryEquipment/.test(s[1])).length === 1 && !(r.steps || []).some(s => /^press (Fire|AbilityConfirm)/.test(s[1])));
  }
  // Meltdown
  const md = recs.meltdown || {};
  c('meltdown: health at every change', (md['dummy-hp'] || []).length >= 15, (md['dummy-hp'] || []).length);
  c('meltdown: the burning cue actor and the puddle', (md.tracked || []).some(t => t.cls === 'GC_Burning_C') && (md.tracked || []).some(t => /AcidPuddle/.test(t.cls)));
  // Hidden Grasp
  const hg = recs['hidden-grasp'] || {};
  const delta = (r, key) => { const v = x => (((r[x] || {}).values) || []).find(p => p[0] === key); const a = v('step-before'), z = v('step-after'); return a && z ? z[1] - a[1] : null; };
  c('hidden-grasp: the step counts read before and after', delta(hg, 'entry-triggered') === 1, delta(hg, 'entry-triggered'));
  const tr = (hg.moments || []).map(m => m.trap || []);
  c('hidden-grasp: the trap read at 3 s: triggered, decal hidden, slow capsule on, both radii', tr[1] && tr[1][0] && tr[1][0].state === 'Triggered' && tr[1][0]['decal-hidden'] === true && tr[1][0]['decal-visible'] === false && tr[1][0]['slow-capsule'] === 1 && tr[1][0]['trigger-radius'] === 600 && tr[1][0]['slow-radius'] === 589, JSON.stringify(tr[1]));
  c('hidden-grasp: gone at 11 s', tr[2] && tr[2].length === 0);
  // Siphon
  c('siphon-wave: the step\'s accepted count rose by one', delta(recs['siphon-wave'] || {}, 'totals.accepted') === 1, delta(recs['siphon-wave'] || {}, 'totals.accepted'));
  // Forcefield
  const ff = recs.forcefield || {};
  c('forcefield: the barrier\'s parts at 6.5, 10 and 20 s', [6500, 10000, 20000].every(at => ((ff.moments || []).find(m => m.at === at) || {}).components && ((ff.moments || []).find(m => m.at === at).components || []).some(x => /Barrier/.test(x.actor))));
  // Smoke underhand
  const sm = recs['smoke-underhand'] || {};
  c('smoke-underhand: AltFire alone, no Fire', (sm.steps || []).some(s => s[1] === 'press AltFire') && !(sm.steps || []).some(s => /^press (Fire|AbilityConfirm)$/.test(s[1])) && !g.overhand);
  c('smoke-underhand: the item in hand at the AltFire press', sm['in-hand-at-use'] && sm['in-hand-at-use'].match === true);
  c('smoke-underhand: the redeploy machine read through its states', ['Targeting', 'Redeploying', 'None'].every(s => (sm['redeploy-states'] || []).some(r => r[1] === s)), JSON.stringify(sm['redeploy-states']));
  c('smoke-underhand: the general step and the factory counted', delta(sm, 'exploded') === 1 && sm['step-after'] && sm['step-before'] && sm['step-after'].factory - sm['step-before'].factory === 1);
  c('smoke-underhand: the other body\'s end place at the smoke', sm['other-body'] && sm['other-body'].end && sm['other-body'].end.at && Math.abs(sm['other-body'].end.at[1] - (sm.aim || { point: [0, 0] }).point[1]) < 15, JSON.stringify(sm['other-body'] && sm['other-body'].end));
  return out;
}
let GOOD = null;
guarded('session', () => {
  const t0 = Date.now();
  GOOD = session(RUN);
  const errs = sessionChecks(GOOD);
  for (const e of errs) check('session: ' + e, false);
  check('session: every record check holds (' + Object.keys(GOOD.recs).length + ' records)', errs.length === 0 && Object.keys(GOOD.recs).length === 10, errs.length);
  check('session: the 75 script stages each wrote a reply', Object.keys(GOOD.replies).length === STAGES.filter(s => s.startsWith('script:')).length, Object.keys(GOOD.replies).length);
  check('session: the stand-in session ran in under 60 s of machine time', Date.now() - t0 < 60000, Date.now() - t0);
  const sim = (GOOD.g.clock.t - 7000000) / 1000;
  check('session: about seven minutes of game time with the launch (under ten)', sim + 60 < 600, sim);
  console.log('  (stand-in session: ' + Math.round(sim) + ' s of game time, ' + (Date.now() - t0) + ' ms of machine time)');
});

// Checker: two sessions that must come out differently. The underhand smoke with another item in hand at the AltFire
// press is invalid; Splinter children that explode late stop the picture series at its bound of 45.
if (GOOD) guarded('checker sessions', () => {
  const s1 = session(RUN, { notInHand: 'BP_AreaControl_VisionBlocker_Equipment_C' }).recs['smoke-underhand'] || {};
  check('session: the underhand smoke with another item in hand at the AltFire press is invalid (checker)', s1.valid === false && (s1['invalid-why'] || []).some(w => /^not-in-hand-at-use/.test(w)), JSON.stringify(s1['invalid-why']));
  const s2 = session(RUN, { childRestDelay: 5000 }).recs['splinter-grenade'] || {};
  const n2 = (s2.pictures || []).filter(p => /^burst /.test(p[1])).length;
  check('session: late children stop the picture series at 45 pictures (checker)', s2.burst && s2.burst.why === 'at-most-45' && s2.burst.count === 45 && n2 === 45, JSON.stringify([s2.burst, n2]));
});

// ---------- 6. the reader ----------
const variants = {};
// What each wrong folder must mark: [mark, who, reading].
const EXPECT = {
  'reply-missing': [['MISSING', 'stages', 'gave no reply']],
  'stage-not-run': [['MISSING', 'stages', 'not run'], ['MISSING', 'smoke-underhand', 'scheduled']],
  'stage-threw': [['ERROR', 'stages', 'threw (script'], ['ERROR', 'forms', 'other-body'], ['MISSING', 'forms', 'capsule-radius']],
  'line-marked': [['ERROR', 'splinter-grenade', 'pictures'], ['ERROR', 'splinter-grenade', 'picture-series'], ['MISSING', 'sound', 'flash-back'],
    ['ERROR', 'flash-front', 'explosion-pictures'], ['ERROR', 'splinter-grenade', 'child-fields']],
  // Checker's wrong folders: the series file without its 'before' hash line; an early hold the probe's rule never
  // released (the end of the use let it go); the Hidden Grasp step not installed and the trap's parts not readable.
  'series-hashes': [['MISSING', 'session', 'files before']],
  'hold-at-end': [['ERROR', 'adrena-early', 'hold']],
  'grasp-unread': [['ERROR', 'hidden-grasp', 'step-counts'], ['MISSING', 'hidden-grasp', 'trap']],
  // a stage the transcript calls answered whose reply file is not there: what it said (an error?) is not read.
  'reply-file-lost': [['MISSING', 'stages', 'answered, but its reply file']]
};
if (!py) check('python found for the reader tests', false);
else if (GOOD) guarded('reader', () => {
  const r = readerOn(GOOD.files);
  if (process.argv.includes('--show-good')) console.log(r.text);
  check('reader: the good session reads COMPLETE, exit 0', r.code === 0 && /^ANSWER: COMPLETE/.test(lastLine(r.text)), r.text.split('\n').filter(l => l.startsWith('!!')).slice(0, 6).join(' / ') + ' || ' + lastLine(r.text));
  check('reader: every stage of the command counted', /ok\s*\| stages\s*\| ledger\s*\| 78 of 78 stages/.test(r.text));
  check('reader: heal reported not measurable with the reason', /\| adrena-full\s*\| heal\s*\| not measurable: the holder reads 100\/0 at the start and carries Cheat.UnlimitedHealth/.test(r.text));
  check('reader: the dummy cannot be made to enter, said with the numbers', /\| hidden-grasp\s*\| dummy-entering\s*\| the dummy is static: it stood \d+ cm from the trap with a trigger radius of 600 cm, so it was inside/.test(r.text));
  check('reader: the trigger path named', /\| hidden-grasp\s*\| trigger-path\s*\| our step's occupants check at the arming \(entry-triggered \+1\)/.test(r.text));
  check('reader: flash front and back with distance and angle', /\| flash-front\s*\| explosion\s*\| \S+ at \d+ ms at \[.*]: (19|20)\d cm from the dummy \(horizontally\), [0-9.]+ degrees/.test(r.text) && /\| flash\s*\| front against back/.test(r.text));
  check('reader: the sound at each press mark', /ok\s*\| sound\s*\| smoke-underhand\s*\| press AltFire smoke-underhand at \d+ ms: .*sound begins \+\d+ ms/.test(r.text), (r.text.match(/^.*\| sound .*$/m) || [''])[0]);
  check('reader: the Splinter child rest and explosion side by side', /\| splinter-grenade\s*\| child 4\s*\| .*not at rest before it exploded/.test(r.text) && /\| splinter-grenade\s*\| child 0\s*\| .*explosion 5\d\d ms after rest/.test(r.text));
  check('reader: the trap\'s life and the smoke are the placed actors\', not their projectiles\'', /\| hidden-grasp\s*\| trap-life\s*\| BP_AreaControl_Tertiary_Duality_SlowTrap_C first \d+, gone \d+ .*gone 9\d{3} ms after Triggered/.test(r.text) && !/trap-life\s*\| GAP_|smoke-actor\s*\| GAP_/.test(r.text));
  // Checker: front and back are not swapped (the dummy faces the body; 0 degrees is in front).
  const ang = k => { const m = new RegExp('\\| ' + k + '\\s*\\| explosion\\s*\\| .* cm from the dummy \\(horizontally\\), ([0-9.]+) degrees').exec(r.text); return m ? Number(m[1]) : null; };
  check('reader: flash-front lands in front of the dummy and flash-back behind it (checker)', ang('flash-front') !== null && ang('flash-front') < 10 && ang('flash-back') !== null && ang('flash-back') > 170, [ang('flash-front'), ang('flash-back')]);
  check('reader: the redeploy states named',/\| smoke-underhand\s*\| redeploy-machine\s*\| .*Targeting.*Redeploying.*None/.test(r.text));
  // Wrong folders. Each must read NOT COMPLETE, exit 1, with the marked line named.
  const F = GOOD.files;
  const clone = o => JSON.parse(JSON.stringify(o));
  const replyName = re => Object.keys(F).find(n => re.test(n));
  // (a) a reply missing: collect-1 of flash-back gave no reply (its file is not there, the transcript says so).
  const flashUse = Number(/script-(\d+)-/.exec(replyName(/ability-measure3-run-use-flash-back\.json$/))[1]);
  const a = clone(F); delete a['feel-abil3-script-' + (flashUse + 1) + '-ability-measure3-run-collect-1.json'];
  const tl = a['hands-off-abil3.txt'].split('\n'); const ui = tl.findIndex(l => /stage: script:mod\/probe\/ability-measure3-run\.js:use-flash-back/.test(l));
  const ci = tl.findIndex((l, i) => i > ui && /\] script mod\/probe\/ability-measure3-run\.js \(collect-1\) answered/.test(l));
  tl[ci] = tl[ci].replace(/answered: .*$/, 'gave no reply'); a['hands-off-abil3.txt'] = tl.join('\n');
  variants['reply-missing'] = a;
  // (a2) a stage that never ran: the last collect of the forcefield and everything after it are not in the transcript.
  const a2 = clone(F); const cut = a2['hands-off-abil3.txt'].split('\n'); const at = cut.findIndex(l => /stage: script:mod\/probe\/ability-measure3-run\.js:use-smoke-underhand/.test(l));
  a2['hands-off-abil3.txt'] = cut.slice(0, at).concat(cut.filter(l => /session abil3 (completed|stopped)|game exit code|sound recording|saved settings/.test(l))).join('\n') + '\n';
  for (const n of Object.keys(a2)) { const k = /^feel-abil3-script-(\d+)-/.exec(n); if (k && Number(k[1]) > Number(/script-(\d+)-/.exec(replyName(/ability-measure3-run-use-smoke-underhand\.json$/))[1]) - 1) delete a2[n]; }
  variants['stage-not-run'] = a2;
  // (b) a stage that threw: the picture probe's follow-on and the first stage's tries.
  const b = clone(F); const fo = replyName(/screen-shot-follow-on\.json$/); b[fo] = JSON.stringify({ word: 'follow-on', error: 'ERROR: TypeError: x is not a function' });
  const fm = replyName(/abil3-forms-try\.json$/); const fr = JSON.parse(b[fm]); fr.forms[0] = ['other-body', 'threw', 'ERROR: other-body: function is not defined on type'];
  fr.forms = fr.forms.filter(f => f[0] !== 'capsule-radius'); b[fm] = JSON.stringify(fr);
  variants['stage-threw'] = b;
  // Checker's wrong folders.
  const sh = clone(F); sh['series-abil3.txt'] = sh['series-abil3.txt'].split('\n').filter(l => !/^before: /.test(l)).join('\n'); variants['series-hashes'] = sh;
  const limitText = "at(T+(cfg.x.hold==='early'?HOLD_FALLBACK:cfg.window-1500),'hold limit'";
  if (!RUN.includes(limitText)) throw Error('hold limit text not found');
  variants['hold-at-end'] = session(RUN.split(limitText).join("at(T+(cfg.x.hold==='early'?999999:cfg.window-1500),'hold limit'"), { stimNoApply: true }).files;
  variants['grasp-unread'] = session(RUN, { noGrasp: true, trapNoDecal: true }).files;
  const rf = clone(F); delete rf[Object.keys(rf).filter(n => /-kit-select\.json$/.test(n)).sort((x, y) => Number(/script-(\d+)-/.exec(x)[1]) - Number(/script-(\d+)-/.exec(y)[1]))[0]]; variants['reply-file-lost'] = rf;
});
// (c) a line that must be marked: a session run with a burst picture not taken and no press mark of flash-back in the
// recording; and two outcomes that are shown, not marked: the trap triggered by the game's own overlap path, and an
// Adrena-Link machine that never reaches the heal.
let MARKED = null;
if (py && GOOD) guarded('reader: a session with lines to mark', () => {
  MARKED = session(RUN, { pictureFails: l => l === 'splinter-grenade burst 7' || l === 'flash-front boom+500', dropSoundUse: 'flash-back', graspPath: 'overlap', stimNoApply: true, noChildField: true });
  variants['line-marked'] = MARKED.files;
});
if (py && GOOD) guarded('reader: wrong folders', () => {
  const expect = EXPECT;
  for (const [name, files] of Object.entries(variants)) {
    const r = readerOn(files);
    check('reader, ' + name + ': NOT COMPLETE with exit 1', r.code === 1 && /^ANSWER: NOT COMPLETE/.test(lastLine(r.text)), lastLine(r.text));
    check('reader, ' + name + ': never prints complete or a pass', !/ANSWER: COMPLETE|\bPASS\b/.test(r.text));
    for (const [mark, who, reading] of expect[name]) check('reader, ' + name + ': marks ' + mark + ' ' + who + ' ' + reading, markedLine(r.text, mark, who, reading), r.text.split('\n').filter(l => l.startsWith('!!')).slice(0, 8).join(' / '));
  }
  const lm = readerOn(variants['line-marked']).text;
  check('reader, line-marked: the trap\'s path is the game\'s overlap when our step did not trigger it (an outcome, shown, not marked)', /   ok\s*\| hidden-grasp\s*\| trigger-path\s*\| the overlap event into the game's CheckOverlap \(\+1\)/.test(lm));
  check('reader, line-marked: a hold with no heal read is released by its fallback and shown, not marked', /   \.\.\s*\| adrena-early\s*\| hold\s*\| .*by fallback-no-heal-read/.test(lm) && /   \.\.\s*\| adrena-full\s*\| hold\s*\| .*by limit/.test(lm));
});

// ---------- 7. the generator and the command ----------
// Checker: the files the command must hash: every probe it sends, the runner and launcher, the range list and steps the
// trials read, the readers and the generator itself.
const REQUIRED_DEPS = ['mod/probe/ability-measure3-run.js', 'mod/probe/abil3-forms.js', 'mod/probe/ability-measure-kit.js', 'mod/probe/kit-select.js',
  'mod/probe/screen-shot.js', 'mod/probe/sound-capture.js', 'tools/run-hands-off-session.ps1', 'tools/start-merged.ps1', 'tools/range-setup-manifest.ps1',
  'mod/restore-local-hidden-grasp.js', 'mod/restore-local-siphon-wave.js', 'mod/restore-local-explosion-actors.js', 'tools/read-abil3.py',
  'tools/read-ability-measure2.py', 'tools/read-sound-capture.py', 'tools/pending/abilities/abil3/make_abil3_cmd.py'];
const depsMissing = deps => REQUIRED_DEPS.filter(d => !deps.includes(d));
const depsOf = src => JSON.parse(/DEPENDS = (\[[^\]]+\])/.exec(src)[1].replace(/'/g, '"'));
if (py) guarded('generator', () => {
  const r = pyRun(['--check'], undefined, GEN);
  check('generator --check: run-abil3.cmd is what it makes', r.code === 0 && /as made/.test(r.text), r.text);
  const cmd = fs.readFileSync(CMD, 'latin1');
  check('command: CRLF line ends only', !/[^\r]\n/.test(cmd) && /\r\n/.test(cmd));
  check('command: the longest line under 8,000 characters', Math.max(...cmd.split('\r\n').map(l => l.length)) < 8000);
  const runner = cmd.split('\r\n').find(l => /run-hands-off-session\.ps1 -Tag/.test(l));
  check('command: the runner is given no -Force, -Visible or -Overwrite (the copied settings backup keeps its own New-Item -Force)', !/ -(Force|Visible|Overwrite)\b/.test(runner));
  // Every guard of abil2b's command is kept: each line taken out is a comment or names abil2b's session, probe or reader.
  const diff = pyRun(['--diff'], undefined, GEN).text.split(/\r?\n/).filter(l => /^[-+](?![-+]{2} )/.test(l));
  const removed = diff.filter(l => l.startsWith('-')), added = diff.filter(l => l.startsWith('+') && !/^\+rem /.test(l) && l !== '+');
  check('command: every line taken from abil2b\'s is a comment or names its session, probe or reader', removed.length > 0 && removed.every(l => /^-rem |SESSION=abil2b|ability-measure2-run|read-ability-measure2\.py|every reading is there and valid/.test(l)), removed.filter(l => !/^-rem |SESSION=abil2b|ability-measure2-run|read-ability-measure2\.py|every reading is there and valid/.test(l)).join(' / ').slice(0, 300));
  check('command: the added lines are the session\'s names, the hash guard and the reader', added.length === removed.filter(l => !/^-rem /.test(l)).length + 7, added.length + ' added, ' + removed.length + ' removed');
  const list = /-Stages (\S+)/.exec(runner)[1].split(',');
  check('command: the runner is given exactly the generator\'s stage list', JSON.stringify(list) === JSON.stringify(STAGES), list.length + ' / ' + STAGES.length);
  check('command: every word passes the runner\'s word rule', list.filter(s => s.startsWith('script:')).every(s => /^[A-Za-z0-9._-]*$/.test(s.split(':')[2] || '')));
  check('command: hashes checked before the start and after the run', /call :hashes before\r\nif errorlevel 1 \(echo [^\r]*the series stops/.test(cmd) && /call :hashes after/.test(cmd));
  const gen = fs.readFileSync(GEN, 'utf8');
  const deps = JSON.parse(/DEPENDS = (\[[^\]]+\])/.exec(gen)[1].replace(/'/g, '"'));
  check('command: every dependency hashed by its present SHA-256', deps.every(d => { const h = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, d))).digest('hex').toUpperCase(); return cmd.includes(d.replace(/\//g, '\\') + '=' + h); }));
  check('generator: DEPENDS names every file the session runs or reads (checker; --check alone cannot see a file left out)', depsMissing(deps).length === 0, depsMissing(deps));
  check('command: the reader named is read-abil3.py and the terms are abil3\'s',/tools\\read-abil3\.py %TAG%/.test(cmd) && /abilities\\abil3\\terms\.md/.test(cmd) && !/ability-measure2-run|read-ability-measure2\.py %TAG%/.test(cmd));
  // Checker: the user's folder name is taken from the machine at run time, never written into this public file.
  const who = String(os.userInfo().username || '').toLowerCase();
  check('command: no absolute machine path', !/[A-Za-z]:\\Users/i.test(cmd) && !(who && cmd.toLowerCase().includes(who)));
  const terms = fs.readFileSync(TERMS, 'utf8');
  check('terms: every action the session presses is named', ['PrimaryEquipment', 'SecondaryEquipment', 'TertiaryEquipment', 'Fire', 'AbilityConfirm', 'AltFire', 'ForceViewRotation', 'SetControlRotation'].every(w => terms.includes('`' + w + '`')));
  check('terms: the stage count is the command\'s', terms.includes(STAGES.length + ' stages'));
  check('terms: no session.patch, said', /No session\.patch/.test(terms));
});

// ---------- 8. planted faults ----------
let planted = 0, caught = 0;
const missed = [];
const fault = (name, detect) => { planted++; let hit = false; try { hit = detect(); } catch (e) { hit = true; } if (hit) caught++; else missed.push(name); };
const sub = (src, a, b) => { if (!src.includes(a)) throw Error('fault text not found: ' + a.slice(0, 60)); return src.split(a).join(b); };
const probeFault = (name, a, b, opt) => fault('probe: ' + name, () => { const S = session(sub(RUN, a, b), opt); return sessionChecks(S).length > 0; });
if (GOOD) {
  probeFault('early release at once', 'HOLD_AFTER=1000', 'HOLD_AFTER=0');
  probeFault('full hold never ends by the machine', 'HOLD_NONE_MS=300', 'HOLD_NONE_MS=30000');
  probeFault('series every 200 ms', 'BURST_GAP=100', 'BURST_GAP=200');
  probeFault('series stops at the last explosion', 'BURST_TAIL=1000', 'BURST_TAIL=0');
  probeFault('rest never seen', 'if(sp<REST_SPEED&&', 'if(sp<0&&');
  probeFault('explosion pictures at once', "at(t+b,'boom picture'", "at(t,'boom picture'");
  probeFault('decal read from the wrong field', 'a.RadiusDecal.bHiddenInGame', 'a.RadiusDecal.bHidden');
  probeFault('other body is the possessed one', 'filter(p=>!!p&&p!==R.body)', 'filter(p=>!!p&&p===R.body)');
  probeFault('underhand also fires', "cfg.left==='alt'?['AltFire']:LEFT", 'LEFT');
  probeFault('step not read after', "if(cfg.x.step)rec['step-after']=stepReport(cfg.x.step);", '');
  probeFault('control rotation from the controller', 'R.body.GetControlRotation()', 'R.pc.GetControlRotation()');
  probeFault('tags every fifth tick for the flash', 'if(cfg.x.every||R.ticks%SLOW_EVERY===0)', 'if(R.ticks%SLOW_EVERY===0)');
  probeFault('health series not read', 'if(cfg.x.hp){', 'if(false){');
  probeFault('redeploy machine not read per tick', "if(cfg.x.redeploy){const r=redeployState()", "if(false){const r=redeployState()");
  probeFault('a two-argument Add with a closure', "R.before=new Set(list(AActor));", "R.body.OnActorBeginOverlap.Add(()=>{},'x');R.before=new Set(list(AActor));");
  probeFault('trap moments not read', "if(cfg.x.trap){r.trap=[]", "if(false){r.trap=[]");
  // Checker's planted faults.
  probeFault('series waits for the children to be gone (checker)', "x['exploded-at']===null&&x.gone===null);", 'x.gone===null);');
  probeFault('heal taken from the tag only (checker)', "if(states.some(s=>String(s[1]).indexOf(APPLY)>=0)){h['apply-ms']=t;h['apply-by']='state';}", 'if(false){}');
  probeFault('full hold ends when any machine reads None (checker)', "states.every(s=>s[1]==='None')", "states.some(s=>s[1]==='None')");
  probeFault('front and back swapped (checker)', "(m[1]==='front'?1:-1)", "(m[1]==='front'?-1:1)");
  fault('probe: the underhand item in hand not judged (checker)', () => { const r = session(sub(RUN, "if((cfg.left===true||cfg.left==='alt')&&rec.times['t-use']!==undefined){", "if(cfg.left===true&&rec.times['t-use']!==undefined){"), { notInHand: 'BP_AreaControl_VisionBlocker_Equipment_C' }).recs['smoke-underhand'] || {}; return r.valid !== false; });
  fault('probe: the picture series without its bound (checker)', () => { const r = session(sub(RUN, 'if(b.count>=BURST_MAX)', 'if(false)'), { childRestDelay: 5000 }).recs['splinter-grenade'] || {}; return !(r.burst && r.burst.why === 'at-most-45'); });
  fault('forms: the other body is the possessed one (checker)', () => { const r = makeGame().run(sub(FORMS, 'all.find(p=>!!p&&p!==body)', 'all.find(p=>!!p&&p===body)'), 'try'); const ob = r.forms.find(f => f[0] === 'other-body'); return !(ob && ob[2].other && ob[2].other !== r.possessed); });
  fault('forms: control view from the controller',() => { const g = makeGame(); const r = g.run(sub(FORMS, 'body.GetControlRotation()', 'pc.GetControlRotation()'), 'try'); return !r.forms.every(f => f[1] === 'ok'); });
  fault('forms: one try for all (a refusal hides the rest)', () => { const g = makeGame({ noRedeploy: true }); const r = g.run(sub(FORMS, "form('redeploy',()=>[", "out.x=(()=>[").replace("ps.GetActiveRedeployActor())]);", "ps.GetActiveRedeployActor())])();"), 'try'); return !(r.forms && r.forms.length === 10 && r.forms.filter(f => f[1] === 'threw').length === 1); });
}
const READ_SRC = fs.readFileSync(READER, 'utf8');
const readerFault = (name, a, b, variant, wantCode = 1) => fault('reader: ' + name, () => {
  const r = runMutated(READER, sub(READ_SRC, a, b), ['abil3', '--stdin-files'], JSON.stringify(variants[variant]));
  const answerRight = r.code === wantCode && (wantCode === 0 ? /^ANSWER: COMPLETE/ : /^ANSWER: NOT COMPLETE/).test(lastLine(r.text));
  return !answerRight || !EXPECT[variant].every(([m, w, x]) => markedLine(r.text, m, w, x));
});
if (py && GOOD && variants['line-marked']) {
  readerFault('no reply counted as answered', "elif found not in ('answered', 'runner stage'):", 'elif False:', 'reply-missing');
  readerFault('a reply that threw not marked', "        if d.get('error'):\n            out('ERROR', 'stages', 'threw (script %d)'", "        if False:\n            out('ERROR', 'stages', 'threw (script %d)'", 'stage-threw');
  readerFault('a stage not run not marked', "            out('MISSING', 'stages', 'not run', name)", "            pass", 'stage-not-run');
  readerFault('complete whatever the count', 'if bad == 0:', 'if bad >= 0:', 'line-marked');
  readerFault('a form that threw read as ok', "            out('ERROR', 'forms', f[0],", "            out('ok', 'forms', f[0],", 'stage-threw');
  readerFault('a use without a press mark not marked', "            out('MISSING', 'sound', use, 'no press mark of this use in the recording')", "            pass", 'line-marked');
  readerFault('a burst picture not taken read as ok', "'ok' if good else ('ERROR' if taken != len(pics) or not pics else '..')", "'ok'", 'line-marked');
  readerFault('the ledger searches every stage from the start', "        found = None\n", "        found = None\n        k = 0\n", 'reply-missing', 1);
  // Checker's planted reader faults, each against the wrong folder that must show it.
  readerFault('a hold released by the end of the use read as shown (checker)', "if h.get('released-ms') is None or by not in want:", "if False:", 'hold-at-end');
  readerFault('a missing hash line not marked (checker)', "            out('MISSING', 'session', 'files ' + when, 'no line on the files %s the run' % when)", "            out('..', 'session', 'files ' + when, 'no line on the files %s the run' % when)", 'series-hashes');
  readerFault('explosion pictures not judged (checker)', "out('ok' if len(pics) == 3 and all(p[2] is True for p in pics) else 'ERROR', A, 'explosion-pictures',", "out('ok', A, 'explosion-pictures',", 'line-marked');
  readerFault('a child field that is missing read as ok (checker)', "out('ERROR' if bad else 'ok', A, 'child-fields',", "out('ok', A, 'child-fields',", 'line-marked');
  readerFault('a step not installed not marked (checker)', "        out('ERROR', A, label, 'the step is not installed (before %s, after %s)' % (sb.get('installed'), sa.get('installed')))\n        return None", "        pass", 'grasp-unread');
  readerFault('a trap never read not marked (checker)', "        out('MISSING', A, 'trap', 'no trap read at any moment')", "        pass", 'grasp-unread');
  readerFault('an answered stage without its reply file counted (checker)', "                if status == 'answered' and (sent, want_word) not in files:", "                if False:", 'reply-file-lost');
  readerFault('a form not tried not marked (checker)',"            out('MISSING', 'forms', k, 'not tried')", "            pass", 'stage-threw');
}
if (py && GOOD) fault('reader: the angle turned by 180 degrees (checker)', () => {
  const r = runMutated(READER, sub(READ_SRC, 'ang = round(abs(((to - yaw) + 540) % 360 - 180), 1)', 'ang = round(abs(((to - yaw) + 360) % 360 - 180), 1)'), ['abil3', '--stdin-files'], JSON.stringify(GOOD.files));
  const m = /\| flash-front\s*\| explosion\s*\| .* cm from the dummy \(horizontally\), ([0-9.]+) degrees/.exec(r.text);
  return !(m && Number(m[1]) < 10);
});
// The early hold that finds no heal: shown as an outcome, but if the probe's rule is broken the reader marks it.
if (py && GOOD) fault('reader+probe: an early hold released only at the end', () => {
  const S = session(sub(RUN, "at(T+(cfg.x.hold==='early'?HOLD_FALLBACK:cfg.window-1500),'hold limit'", "at(T+(cfg.x.hold==='early'?999999:cfg.window-1500),'hold limit'"), { stimNoApply: true });
  const r = readerOn(S.files);
  return r.code === 1 || sessionChecks(S).length > 0;
});
const GEN_SRC = fs.readFileSync(GEN, 'utf8');
const genFault = (name, a, b) => fault('generator: ' + name, () => { const r = runMutated(GEN, sub(GEN_SRC, a, b), ['--check']); return r.code !== 0; });
if (py) {
  genFault('a collect page dropped', "for n in range(1, 5)]", "for n in range(1, 4)]");
  genFault('the reader not hashed', "'tools/read-abil3.py', ", '');
  genFault('meltdown without its fresh dummy', "FRESH = ('splinter-grenade', 'meltdown')", "FRESH = ('splinter-grenade',)");
  fault('generator: the reader left out of DEPENDS, judged by the DEPENDS rule and not by --check (checker)', () => depsMissing(depsOf(sub(GEN_SRC, "'tools/read-abil3.py', ", ''))).length > 0);
  fault('generator: the forms probe left out of DEPENDS (checker)', () => depsMissing(depsOf(sub(GEN_SRC, "DEPENDS = ['mod/probe/ability-measure3-run.js', 'mod/probe/abil3-forms.js', ", "DEPENDS = ['mod/probe/ability-measure3-run.js', "))).length > 0);
  genFault('the settings comparison dropped',"        outl.append(line)\n", "        if 'fc.exe' not in line:\n            outl.append(line)\n");
}

// ---------- 9. rehearsals written out (only with --rehearse DIR) ----------
if (REHEARSE && py && GOOD) guarded('rehearsals', () => {
  if (path.resolve(REHEARSE).toLowerCase().startsWith(path.resolve(root).toLowerCase())) throw Error('the rehearsal folder must be outside the repository');
  const sets = Object.assign({ good: GOOD.files }, variants);
  for (const [name, files] of Object.entries(sets)) {
    const dir = path.join(REHEARSE, name);
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text.startsWith('base64:') ? Buffer.from(text.slice(7), 'base64') : text);
    const r = pyRun(['abil3', '--logs', dir], undefined, READER);
    fs.writeFileSync(path.join(REHEARSE, name + '-readings.txt'), r.text);
    console.log('  rehearsal ' + name + ': exit ' + r.code + ': ' + lastLine(r.text));
    if (name === 'good') check('rehearsal good (from files): COMPLETE, exit 0', r.code === 0 && /^ANSWER: COMPLETE/.test(lastLine(r.text)), lastLine(r.text));
    else check('rehearsal ' + name + ' (from files): NOT COMPLETE, exit 1', r.code === 1 && /^ANSWER: NOT COMPLETE/.test(lastLine(r.text)), lastLine(r.text));
  }
});

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
if (missed.length) console.log('faults not caught: ' + missed.join('; '));
console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + planted + ' faults caught');
process.exit(failed === 0 && caught === planted ? 0 : 1);
