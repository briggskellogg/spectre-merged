// Offline test of the ability measuring probes, their session commands and their reader. File-only: it starts no
// game and no runner. It runs mod/probe/ability-measure-run.js and ability-measure-kit.js in a Node vm against a
// stand-in of the game objects they touch (with a fake clock), reads tools/pending/abilities/measure/run-abil1a.cmd
// and run-abil1b.cmd, and runs tools/read-ability-measure.py on records the stand-in produced (in a temporary folder).
// usage: node tools/test-ability-measure.cjs      exit code 0 when every check passes
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), cp = require('child_process');
const root = path.join(__dirname, '..');
const RUN = fs.readFileSync(path.join(root, 'mod/probe/ability-measure-run.js'), 'utf8');
const KIT = fs.readFileSync(path.join(root, 'mod/probe/ability-measure-kit.js'), 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail !== undefined ? ': ' + String(detail).slice(0, 300) : '')); } };

// ---------- the stand-in game ----------
function makeGame(opt = {}) {
  const clock = { t: 5000000, seq: 0 };
  const timers = new Map();
  const g = { clock, timers, inputs: [], held: new Set(), log: [] };
  const cls = n => ({ name: n, toString: () => 'function ' + n + '() { [native code] }' });
  const AActor = cls('AActor'), AAbilityProjectile = cls('AAbilityProjectile'), ASpectrePlayerPawn = cls('ASpectrePlayerPawn'), UPrimitiveComponent = cls('UPrimitiveComponent');
  const actors = [];
  const add = (a, kinds) => { a.kinds = ['AActor'].concat(kinds || []); a.dead = false; actors.push(a); return a; };
  let serial = 100;
  const named = (name, kind) => '[' + name + '_' + (serial++) + ' - <<' + (kind || 'AActor') + '>>]';
  const V = (X, Y, Z) => ({ X, Y, Z });
  const rot = { Pitch: 0, Yaw: opt.startYaw === undefined ? 109 : opt.startYaw, Roll: 0 };
  const dummyAt = V(395, 0, 100);
  const dummyState = { health: 100, armour: 50 };
  const tagsOf = list => () => ({ GameplayTags: list.map(t => ({ TagName: t })) });
  const dummy = add({
    s: named('BP_Spectre_Bot_ShootingRange_Dummy_C', 'ASpectrePlayerPawn'), K2_GetActorLocation: () => ({ ...dummyAt }),
    CapsuleComponent: { GetScaledCapsuleHalfHeight: () => 88 }, Mesh: { GetSocketLocation: () => V(395, 0, 160) },
    AvatarState: { getHealth: () => dummyState.health, getArmor: opt.noArmourReader ? undefined : () => dummyState.armour,
      GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf(dummyState.health < 100 ? ['Ability.Status.Hit'] : []) }) }
  }, ['ASpectrePlayerPawn']);
  dummy.toString = () => dummy.s;
  const ability = { state: 'None', ThrowSM: null };
  ability.ThrowSM = { GetCurrentStateName: () => ability.state, IsActive: () => ability.state !== 'None' };
  const item = (name) => { const o = { s: named(name, 'ASpectreInventoryItemBase'), GetItemCount: () => 2, GetPrimaryAbilityInstance: () => ability }; o.toString = () => o.s; return o; };
  const slots = opt.slots || { primary: 'BP_Guardian_Bee_Barrier_Equipment_TS_C', secondary: 'BP_Guardian_Bee_Heal_Equipment_TS_C', tertiary: 'BP_Guardian_Bee_Toxin_Equipment_C' };
  const items = { primary: item(slots.primary), secondary: item(slots.secondary), tertiary: item(slots.tertiary) };
  const weapon = item('BP_Pistol_Weapon_C');
  let inHand = weapon;
  const world = { toString: () => 'World' };
  let wall = null;
  const body = add({
    s: named('BP_Spectre_Pawn_FT_C', 'ASpectrePlayerPawn'), K2_GetActorLocation: () => V(0, 0, 100),
    GetActorEyesViewPoint: () => { if (opt.eyeThrowsAfter && clock.t - g.start > opt.eyeThrowsAfter) throw Error('eye view gone'); return { OutLocation: V(0, 0, 164), OutRotation: { ...rot } }; },
    ForceViewRotation: r => { g.log.push(['force-view', clock.t]); if (opt.follow !== false) { rot.Pitch = r.Pitch; rot.Yaw = r.Yaw; } },
    GetPrimaryEquippedItem: () => inHand, GetItemEquipInputName: () => 'SecondaryWeapon',
    AvatarState: { getHealth: () => 100, getArmor: () => 50, GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf(['Cheat.UnlimitedHealth']) }),
      getPrimaryEquipment: () => items.primary, getSecondaryEquipment: () => items.secondary, getTertiaryEquipment: () => items.tertiary }
  }, ['ASpectrePlayerPawn']);
  body.toString = () => body.s;
  let possessed = body;
  const pc = { toString: () => '[BP_SpectreShootingRangeController_C_1 - <<APlayerController>>]', K2_GetPawn: () => possessed,
    SetControlRotation: () => g.log.push(['control-rotation', clock.t]), PlayerCameraManager: { GetCameraRotation: () => ({ ...rot }) } };
  g.changeBody = () => { possessed = add({ toString: () => '[Other_1 - <<x>>]' }); };
  const component = (at, enabled, profile) => ({ toString: () => '[Box - <<UBoxComponent>>]', GetCollisionEnabled: () => enabled, GetCollisionProfileName: () => profile,
    GetCollisionResponseToChannel: c => (c === 3 ? 2 : 1), IsVisible: () => true, K2_GetComponentLocation: () => ({ ...at }) });
  const spawnWall = () => {
    const boxes = [component(V(250, -50, 150), 1, 'Custom'), component(V(250, 0, 150), 1, 'Custom'), component(V(250, 50, 150), 1, 'Custom')];
    wall = add({ s: named('BP_Medic_ShieldSection_TS_C'), K2_GetActorLocation: () => V(250, 0, 150), GetLifeSpan: () => 0,
      K2_GetComponentsByClass: () => boxes, BlockingCollisionComponents: boxes, WallSM: { GetCurrentStateName: () => 'WallActive', InterpolatedState: null, WallCollisionEnableIndex: 3 },
      HealthComponent: { hp: 150, GetCurrentHealth() { return this.hp; } } });
    wall.toString = () => wall.s;
  };
  const spawnProjectile = () => {
    const born = clock.t;
    const sim = () => { const s = (clock.t - born) / 1000; return V(30 + 700 * s, 0, 150 - 200 * s * s); };
    const p = add({ s: named('GAP_Momentum_LightningBall_C', 'AAbilityProjectile'),
      K2_GetActorLocation: () => (clock.t - born < 30 ? sim() : V(21112, -41136, -27395)), GetLifeSpan: () => 0,
      get bExploded() { return clock.t - born > 1000; },
      ProjectileMovementComp: { GetMovementStateLocation: () => sim(), get Velocity() { return V(700, 0, 0); } },
      CollisionComp: { K2_GetComponentLocation: () => p.K2_GetActorLocation() } }, ['AAbilityProjectile']);
    p.toString = () => p.s;
    return p;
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
    if (slotOf[action]) { pressedSlot = slotOf[action]; inHand = items[pressedSlot]; ability.state = 'Equipping'; if (opt.useOnSlot) { spawnWall(); ability.state = 'Active'; } }
    if (action === 'SecondaryWeapon') inHand = weapon;
    if (action === 'Fire' && inHand === weapon) { if (!wall) dummyState.health -= 9; else wall.HealthComponent.hp -= 20; }
    if ((action === 'Fire' || action === 'AbilityConfirm') && pressedSlot && inHand === items[pressedSlot]) {
      ability.state = 'Throwing';
      if (opt.kind === 'thrown') spawnProjectile(); else if (!wall) spawnWall();
      pressedSlot = null;
      later(400, () => { inHand = opt.keepAbilityInHand ? inHand : weapon; ability.state = 'None'; });
    }
  };
  function later(ms, fn) { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: 0 }); return id; }
  const hit = (actor, d) => ({ bBlockingHit: true, Actor: actor, Distance: d, Location: V(d, 0, 150), Component: '[Box - <<x>>]' });
  const wallUp = () => wall && !wall.dead;
  const ctx = {
    GWorld: world, LocalRangeController: pc, Date: { now: () => clock.t }, JSON, Math, Number, String, Array, Object, Set, Map, Error, RegExp,
    setTimeout: (fn, ms) => later(Math.max(0, ms || 0), fn), clearTimeout: id => timers.delete(id),
    setInterval: (fn, ms) => { const id = ++clock.seq; timers.set(id, { at: clock.t + ms, fn, every: ms }); return id; }, clearInterval: id => timers.delete(id),
    LibJavascript: { GetNetMode: () => 0 }, AActor, AAbilityProjectile, ASpectrePlayerPawn, UPrimitiveComponent,
    LibGameplay: { GetAllActorsOfClass: (w, c) => ({ OutActors: actors.filter(a => !a.dead && a.kinds.includes(c.name)) }) },
    UJavascriptLibrary: { IsPendingKill: a => !!a.dead },
    UMTInputBlueprintFunctionLibrary: { '^AAgNh6FqdtXuHkP3IqNE87lBE': input },
    FVector: { makeVector: (x, y, z) => V(x, y, z) },
    LibMath: { FindLookAtRotation: (E, P) => ({ Pitch: Math.atan2(P.Z - E.Z, Math.hypot(P.X - E.X, P.Y - E.Y)) * 180 / Math.PI, Yaw: Math.atan2(P.Y - E.Y, P.X - E.X) * 180 / Math.PI, Roll: 0 }) },
    LibScript: { CheckPawnLineOfSightToActor: (a, b) => ({ $: !wallUp(), OutHit: hit(wallUp() ? wall : b, wallUp() ? 250 : 395) }) },
    LibTrace: {
      LineTraceShot: (s, e, ign) => hit(wallUp() ? wall : dummy, wallUp() ? 250 : 395),
      LineTraceByCollisionChannel: (s, e, ign, ch) => (ch === 3 && wallUp() ? hit(wall, 250) : hit(dummy, 395))
    }
  };
  ctx.global = ctx;
  if (!opt.noKitSelect) ctx.kitSelect = { report: () => ({ complete: true, 'player-sponsor': 'Sponsor_Guardian' }) };
  vm.createContext(ctx);
  g.ctx = ctx; g.dummyState = dummyState; g.items = items; g.weapon = weapon; g.wall = () => wall; g.actors = actors;
  g.run = (src, word) => { ctx.scriptStageWord = word; const r = vm.runInContext(src, ctx); return JSON.parse(r); };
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
const join = pages => JSON.parse(pages.filter(p => typeof p.chunk === 'string').map(p => p.chunk).join(''));

// ---------- 1. the texts ----------
for (const [name, src] of [['run', RUN], ['kit', KIT]]) {
  check(name + ' under the bridge limit with the runner prefix', Buffer.byteLength(src) + 600 < 65534, Buffer.byteLength(src));
  check(name + ' asks for no console command', !/ExecuteConsoleCommand/.test(src));
  check(name + ' binds no listener', !/\.(Add|AddDynamic|Remove)\(/.test(src));
  check(name + ' defines no property on game objects', !/defineProperty/.test(src));
  check(name + ' spawns nothing', !/Spawn[A-Za-z]*\(/.test(src));
  const setters = (src.match(/\.Set[A-Za-z]+\(/g) || []).filter(s => s !== '.SetControlRotation(');
  check(name + ' calls no setter but the aim', setters.length === 0, setters);
  check(name + ' names no sponsor asset in plain text', !/Remnant|AugmentedReality|AreaControl|Lookout|Guardian/.test(src.replace(/^\s*\/\/.*$/gm, '')));
  check(name + ' writes no item class in plain text', !/BP_[A-Za-z_]*Equipment/.test(src.replace(/^\s*\/\/.*$/gm, '')));
}

// ---------- 2. the kit probe ----------
{
  const g = makeGame({ noKitSelect: true });
  const r = g.run(KIT, 'kit-monark');
  check('kit word answers next kit-select', r.next === 'kit-select' && r.kit === 'monark', JSON.stringify(r));
  check('kit word writes the fragment as codes', String.fromCharCode.apply(null, g.ctx.kitSelectConfig.match) === 'Remnant');
  const all = { monark: 'Remnant', ghostlink: 'AugmentedReality', vector: 'Momentum', morrgen: 'AreaControl', muu: 'Kit8', bloom: 'Guardian', umbra: 'Recon', ryker: 'Lookout', pinnacle: 'Soldier' };
  for (const [k, v] of Object.entries(all)) { g.run(KIT, 'kit-' + k); check('kit ' + k, String.fromCharCode.apply(null, g.ctx.kitSelectConfig.match) === v); }
  check('restore word', g.run(KIT, 'restore').restore === true && g.ctx.kitSelectConfig.restore === true);
  check('report without kit-select is an error text', /^ERROR: /.test(g.run(KIT, 'report').error || ''));
  check('unknown kit is an error text', /^ERROR: /.test(g.run(KIT, 'kit-nobody').error || ''));
  check('kit probe clears the word', g.ctx.scriptStageWord === '');
}

// ---------- 3. the table and the commands ----------
const table = makeGame().run(RUN, 'abilities').abilities;
const ALL = ['forcefield', 'prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'hex-barrier', 'nano-sphere', 'patches', 'dazzler', 'recon-wing', 'glare-burst', 'splinter-grenade', 'meltdown', 'dead-zone', 'wave-scan', 'arc-sentry'];
check('table holds the seventeen abilities', ALL.every(k => table[k]) && Object.keys(table).length === 17, Object.keys(table));
const KIT_OF = { forcefield: 'monark', 'prepared-wall': 'monark', partition: 'ghostlink', 'vector-wall': 'vector', 'smoke-shift': 'morrgen', 'hyper-dome': 'muu', 'hex-barrier': 'bloom',
  'nano-sphere': 'vector', patches: 'muu', dazzler: 'muu', 'recon-wing': 'umbra', 'glare-burst': 'umbra', 'splinter-grenade': 'pinnacle', meltdown: 'morrgen', 'dead-zone': 'ghostlink', 'wave-scan': 'ryker', 'arc-sentry': 'ryker' };
const seen = new Set();
for (const tag of ['abil1a', 'abil1b']) {
  const file = path.join(root, 'tools/pending/abilities/measure/run-' + tag + '.cmd');
  const text = fs.readFileSync(file, 'utf8');
  const line = text.split(/\r?\n/).find(l => /run-hands-off-session\.ps1 -Tag/.test(l)) || '';
  check(tag + ' runner line under the cmd limit', line.length < 8000, line.length);
  check(tag + ' no force, no build number, no visible', !/-Force|-BuildVersion|-Visible|-Overwrite/.test(line));
  check(tag + ' tag in the runner line', line.includes('-Tag ' + tag + ' '));
  check(tag + ' refuses an existing transcript', text.includes('if exist logs\\hands-off-' + tag + '.txt'));
  check(tag + ' makes the fresh copy and both lists', /call :backup/.test(text) && text.includes(tag + '-settings-before.txt') && text.includes(tag + '-settings-after.txt') && /fc\.exe/.test(text));
  const stages = (/-Stages (\S+)/.exec(line) || [])[1].split(',');
  check(tag + ' starts with gate and ends with leave', stages[0] === 'gate' && stages[stages.length - 1] === 'leave');
  check(tag + ' picture follow on and off, sound start and stop', stages.includes('script:mod/probe/screen-shot.js:follow-on') && stages.includes('script:mod/probe/screen-shot.js:follow-off') && stages.some(s => /sound-capture\.js:start-/.test(s)) && stages.includes('script:mod/probe/sound-capture.js:stop'));
  for (const s of stages) if (s.startsWith('script:')) { const f = s.split(':')[1]; check(tag + ' file exists ' + f, fs.existsSync(path.join(root, f))); check(tag + ' word allowed ' + s, /^[A-Za-z0-9._-]*$/.test(s.split(':')[2] || '')); }
  let kit = null;
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i];
    let m = /ability-measure-kit\.js:kit-([a-z]+)$/.exec(s);
    if (m) { kit = m[1]; check(tag + ' kit-select follows kit-' + kit, stages[i + 1] === 'script:mod/probe/kit-select.js::3'); continue; }
    m = /ability-measure-run\.js:use-([a-z-]+):(\d+)$/.exec(s);
    if (m) {
      seen.add(m[1]);
      check(tag + ' ' + m[1] + ' under its own kit', KIT_OF[m[1]] === kit, kit);
      check(tag + ' ' + m[1] + ' wait covers the use', Number(m[2]) >= table[m[1]]['stage-wait-s'], m[2]);
      for (let p = 1; p <= 4; p++) check(tag + ' ' + m[1] + ' collect-' + p, stages[i + p] === 'script:mod/probe/ability-measure-run.js:collect-' + p);
    }
  }
  check(tag + ' restores the starting sponsor', stages.includes('script:mod/probe/ability-measure-kit.js:restore'));
  const waits = stages.map(s => /use-[a-z-]+:(\d+)$/.exec(s)).filter(Boolean).reduce((a, m) => a + Number(m[1]), 0);
  check(tag + ' fixed waits leave room in twelve minutes', waits < 300, waits);
}
check('every ability is used once across the two sessions', ALL.every(k => seen.has(k)) && seen.size === 17, [...seen]);

// ---------- 4. a wall use, facing followed ----------
const records = {};
{
  const g = makeGame({ kind: 'wall' });
  const r = g.run(RUN, 'use-hex-barrier');
  check('wall use scheduled', r.scheduled === true, JSON.stringify(r));
  check('second use refused while running', /^ERROR: .*a use is still running/.test(g.run(RUN, 'use-hex-barrier').error || ''));
  check('collect while running is an error text', /^ERROR: /.test(g.run(RUN, 'collect-1').error || ''));
  g.advance((table['hex-barrier']['stage-wait-s']) * 1000);
  const pages = collect(g);
  check('pages in bound', pages.every(p => JSON.stringify(p).length < 44000));
  const rec = join(pages);
  records['hex-barrier'] = { rec, pages };
  check('wall use ended at its window', rec.end && rec.end.why === 'window-end', rec.end && rec.end.why);
  check('wall use valid', rec.valid === true, JSON.stringify(rec['invalid-why']));
  check('wall facing before within limit', rec['facing-before'] && Math.abs(rec['facing-before']['yaw-off']) <= 3 && rec['facing-before']['aim-off'] <= 3, JSON.stringify(rec['facing-before']));
  check('wall presses balanced', balanced(g), JSON.stringify(g.inputs));
  check('wall pressed the slot and the left button', ['PrimaryEquipment', 'Fire', 'AbilityConfirm'].every(a => g.inputs.some(x => x[1] === a && x[2] === 0)));
  check('wall moments recorded', rec.moments.length === 3, rec.moments.length);
  check('wall traces see the wall', rec.moments[0].traces['sight-body-to-dummy'].seen === false && rec.moments[0].traces['vis-forward'].own === true, JSON.stringify(rec.moments[0].traces));
  check('wall baseline traces see the dummy', rec.baseline.traces['sight-body-to-dummy'].seen === true);
  check('wall cross traces made', Array.isArray(rec.moments[0].cross) && rec.moments[0].cross.length >= 1, JSON.stringify(rec.moments[0].cross));
  check('wall fields read', rec.moments[0].components[0].fields['interpolated-state'] === 'null' && rec.moments[0].components[0].fields.health !== undefined, JSON.stringify(rec.moments[0].components[0]));
  check('control shot hit the dummy', rec.control && rec.control['dummy-before'].health - rec.control['dummy-after'].health === 9, JSON.stringify(rec.control));
  check('wall shot read the wall health', rec.shot && rec.shot['actors-after'] && JSON.stringify(rec.shot['actors-after']) !== JSON.stringify(rec.shot['actors-before']), JSON.stringify(rec.shot));
  check('pictures asked at fixed moments', rec.pictures.map(p => p[1]).join(',') === 'control,before,m500,m2000,shot,m6000', rec.pictures.map(p => p[1]).join(','));
  check('record labels lower-case and hyphenated', keysOk(rec).length === 0, keysOk(rec).slice(0, 10));
  check('reply labels lower-case', keysOk(pages).length === 0);
  check('collect beyond the pages', pages.slice(rec ? 1 : 0).some(p => p.beyond === true));
  check('state lists the use', g.run(RUN, 'state').history.some(h => h.use === 'hex-barrier'));
  check('word cleared', g.ctx.scriptStageWord === '');
}
// ---------- 5. a thrown use ----------
{
  const g = makeGame({ kind: 'thrown', slots: { primary: 'BP_Momentum_Reflection_Equipment_C', secondary: 'BP_Momentum_Secondary_LightWall_Equipment_C', tertiary: 'BP_Momentum_Tertiary_LightningBall_Equipment_C' } });
  g.run(RUN, 'use-nano-sphere');
  g.advance(table['nano-sphere']['stage-wait-s'] * 1000);
  const pages = collect(g), rec = join(pages);
  records['nano-sphere'] = { rec, pages };
  check('thrown use valid', rec.valid === true, JSON.stringify(rec['invalid-why']));
  const p = rec.projectiles[0];
  check('projectile recorded', p && p.cls === 'GAP_Momentum_LightningBall_C', JSON.stringify(rec.projectiles).slice(0, 200));
  check('rows at every tick in the first second', p && p.rows.filter(r => r[0] - p.first <= 1000).length >= 45, p && p.rows.length);
  check('actor and simulation both read', p && p.rows.some(r => r[1] && r[2] && Math.abs(r[1][0] - r[2][0]) > 10000));
  check('explosion time read', p && p['exploded-at'] !== null);
  check('thrown presses balanced', balanced(g));
  check('no shot pressed for a thrown use', !g.inputs.some(x => x[1] === 'Fire' && x[0] > g.start && !g.inputs.some(y => y[1] === 'AbilityConfirm' && y[0] === x[0])));
}
// ---------- 6. facing not followed: invalid ----------
{
  const g = makeGame({ kind: 'wall', follow: false });
  g.run(RUN, 'use-hex-barrier'); g.advance(25000);
  const rec = join(collect(g));
  records['partition'] = null;
  check('facing off makes the use invalid', rec.valid === false && rec['invalid-why'].some(w => /^facing-before/.test(w)), JSON.stringify(rec['invalid-why']));
  check('control shot facing marked invalid', rec.control && rec.control.facing && rec.control.facing.valid === false);
  records['facing-off'] = { rec };
}
// ---------- 7. stop while the left button is held ----------
{
  const g = makeGame({ kind: 'thrown', slots: { primary: 'BP_Vanguard_Primary_Equipment_C', secondary: 'BP_Vanguard_Secondary_Equipment_C', tertiary: 'BP_Vanguard_Tertiary_Pathmaker_Equipment_C' } });
  g.run(RUN, 'use-patches');
  g.advance(1700 + 50);
  check('left held before stop', g.held.has('Fire') && g.held.has('AbilityConfirm'), [...g.held]);
  const r = g.run(RUN, 'stop');
  check('stop answers stopped and nothing held', r.stopped === true && r['still-held'].length === 0, JSON.stringify(r));
  check('stop released every press', balanced(g), JSON.stringify(g.inputs));
  const rec = join(collect(g));
  check('stopped use says so', /stopped-from-outside/.test(rec.end.why) && rec.valid === false);
  const before = g.inputs.length; g.advance(30000);
  check('nothing pressed after stop', g.inputs.length === before);
}
// ---------- 8. a step that throws, the body changing, an input refused ----------
{
  const g = makeGame({ kind: 'wall', eyeThrowsAfter: 2500 });
  g.run(RUN, 'use-partition'.replace('partition', 'hex-barrier'));
  g.advance(40000);
  const rec = join(collect(g));
  check('a throwing step ends the use', /step-threw|tick-threw/.test(rec.end.why), rec.end.why);
  check('throwing step leaves nothing held', balanced(g));
}
{
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-hex-barrier'); g.advance(3100); g.changeBody(); g.advance(30000);
  const rec = join(collect(g));
  check('body change ends the use', rec.end.why === 'body-changed', rec.end.why);
  check('body change leaves nothing held', balanced(g));
}
{
  const g = makeGame({ kind: 'wall', inputThrowsOn: 'AbilityConfirm' });
  g.run(RUN, 'use-hex-barrier'); g.advance(30000);
  const rec = join(collect(g));
  check('refused input ends the use and releases', /step-threw/.test(rec.end.why) && balanced(g), rec.end.why + ' ' + JSON.stringify(g.inputs));
}
// ---------- 9. kit not ready: nothing pressed ----------
{
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-forcefield'); g.advance(20000);
  const rec = join(collect(g));
  check('wrong item: kit not ready', rec.end.why === 'kit-not-ready' && rec.valid === false, rec.end.why);
  check('wrong item: nothing pressed', g.inputs.length === 0);
  check('wrong item: kit reading says which item', rec.kit && rec.kit['slot-item'] === 'BP_Guardian_Bee_Barrier_Equipment_TS_C');
}
// ---------- 10. a missing member is an error text ----------
{
  const g = makeGame({ kind: 'wall', noArmourReader: true });
  g.run(RUN, 'use-hex-barrier'); g.advance(25000);
  const rec = join(collect(g));
  check('missing member gives an error text', /^ERROR: dummy armour/.test(String(rec.baseline.dummy.armour)), rec.baseline.dummy.armour);
  check('missing member does not stop the use', rec.end.why === 'window-end');
  check('errors listed', rec.errors.length > 0);
}
// ---------- 11. a large record is thinned to four pages ----------
{
  const g = makeGame({ kind: 'thrown', slots: { primary: 'BP_Momentum_Reflection_Equipment_C', secondary: 'BP_Momentum_Secondary_LightWall_Equipment_C', tertiary: 'BP_Momentum_Tertiary_LightningBall_Equipment_C' } });
  g.run(RUN, 'use-nano-sphere'); g.advance(1000); g.spawnMany(14); g.advance(30000);
  const pages = collect(g), rec = join(pages);
  check('large record within four pages', pages[0].pages <= 4 && rec.done === true, pages[0].pages);
  check('large record parses', Array.isArray(rec.projectiles) && rec.projectiles.length === 12, rec.projectiles && rec.projectiles.length);
  check('pages fit the reply bound', pages.every(p => JSON.stringify(p).length < 44000));
}
// ---------- 12. unknown words ----------
{
  const g = makeGame();
  check('unknown ability is an error text', /^ERROR: /.test(g.run(RUN, 'use-nothing').error || ''));
  check('unknown word is an error text', /^ERROR: /.test(g.run(RUN, 'jump').error || ''));
  check('collect without a use is an error text', /^ERROR: /.test(g.run(RUN, 'collect-1').error || ''));
  check('stop without a use', g.run(RUN, 'stop').stopped === false);
}

// ---------- 13. the reader ----------
{
  const py = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs/Python/Python312/python.exe'), 'python'].filter(Boolean).find(p => { try { cp.execFileSync(p, ['--version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } });
  if (!py) check('python found for the reader test', false);
  else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abilmeasure-'));
    try {
      let n = 1;
      const write = (word, data) => fs.writeFileSync(path.join(dir, 'feel-abil1t-script-' + (n++) + '-ability-measure-' + word + '.json'), JSON.stringify(data));
      write('kit-report', { probe: 'ability-measure-kit', word: 'report', complete: true, 'player-sponsor': 'Sponsor_Guardian', bodies: [{ items: [{ slot: 'primary', 'item-class': 'BP_X' }] }] });
      write('run-use-hex-barrier', { scheduled: true, use: 'hex-barrier', serial: 1, 'stage-wait-s': 19 });
      for (const [i, p] of records['hex-barrier'].pages.entries()) write('run-collect-' + (i + 1), p);
      write('run-use-nano-sphere', { scheduled: true, use: 'nano-sphere', serial: 2, 'stage-wait-s': 17 });
      for (const [i, p] of records['nano-sphere'].pages.entries()) write('run-collect-' + (i + 1), Object.assign({}, p, { serial: 2 }));
      fs.writeFileSync(path.join(dir, 'hands-off-abil1t.txt'), '[1] gate result: arrived\n[2] session abil1t completed with the game still running\n[3] saved settings unchanged\n[4] sound recording: logs/x.wav\n[5] game exit code 0x0\n');
      fs.writeFileSync(path.join(dir, 'series-abil1t.txt'), '==== attempt started\n10:00 saved settings files are byte for byte as before the run\n');
      const run = (args) => { try { return { code: 0, text: cp.execFileSync(py, [path.join(root, 'tools/read-ability-measure.py'), 'abil1t', '--logs', dir].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) }) }; } catch (e) { return { code: e.status, text: String(e.stdout) + String(e.stderr) }; } };
      const a = run(['--expect', 'hex-barrier,nano-sphere']);
      check('reader runs', /lines marked !!/.test(a.text), a.text.slice(-500));
      check('reader valid line for the wall', /ok\s+\| hex-barrier\s+\| valid\s+\| valid/.test(a.text), a.text.slice(0, 1500));
      check('reader projectile line with the gap', /nano-sphere\s+\| projectile\s+\| GAP_Momentum_LightningBall_C .*actor-to-simulation max \d{4,} cm in 0-500 ms/.test(a.text));
      check('reader cross trace line', /hex-barrier\s+\| across at 500 ms\s+\| .*vis blocked by own [1-4]\/4/.test(a.text));
      check('reader shot lines', /hex-barrier\s+\| control-shot\s+\| dummy 100\/50 -> 91\/50/.test(a.text) && /hex-barrier\s+\| shot-shot/.test(a.text));
      const b = run(['--expect', 'hex-barrier,nano-sphere,dazzler']);
      check('reader marks a missing ability and exits 1', b.code === 1 && /!! MISSING \| dazzler\s+\| scheduled/.test(b.text), b.text.slice(-800));
      // An invalid use is marked.
      write('run-use-partition', { scheduled: true, use: 'partition', serial: 3 });
      const inv = records['facing-off'].rec; inv.use = 'partition'; inv.serial = 3;
      const s = JSON.stringify(inv);
      write('run-collect-1', { use: 'partition', serial: 3, page: 1, pages: 1, done: true, chunk: s });
      const c = run(['--expect', 'partition']);
      check('reader marks an invalid use', c.code === 1 && /!! INVALID \| partition\s+\| valid/.test(c.text) && /!! INVALID \| partition\s+\| facing-before/.test(c.text), c.text.slice(0, 1200));
      // A page missing is an error.
      write('run-use-dazzler', { scheduled: true, use: 'dazzler', serial: 4 });
      write('run-collect-2', { use: 'dazzler', serial: 4, page: 2, pages: 2, done: true, chunk: '}' });
      const d = run(['--expect', 'dazzler']);
      check('reader marks a missing page', d.code === 1 && /!! ERROR\s+\| dazzler\s+\| record\s+\| serial 4: pages missing/.test(d.text), d.text.slice(0, 800));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
}

console.log('ability measure offline test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
