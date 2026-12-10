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
  const dummyState = { health: 100, armour: 50, detected: false };
  const tagsOf = list => () => ({ GameplayTags: list.map(t => ({ TagName: t })) });
  const dummy = add({
    s: named('BP_Spectre_Bot_ShootingRange_Dummy_C', 'ASpectrePlayerPawn'), K2_GetActorLocation: () => ({ ...dummyAt }),
    CapsuleComponent: { GetScaledCapsuleHalfHeight: () => 88 }, Mesh: { GetSocketLocation: () => V(395, 0, 160) },
    AvatarState: { getHealth: () => dummyState.health, getArmor: opt.noArmourReader ? undefined : () => dummyState.armour,
      GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf((dummyState.health < 100 ? ['Ability.Status.Hit'] : []).concat(dummyState.detected ? ['Ability.Status.Effect.Negative.Detected'] : [])) }) }
  }, ['ASpectrePlayerPawn']);
  dummy.toString = () => dummy.s;
  const ability = { state: 'None', ThrowSM: null };
  ability.ThrowSM = { GetCurrentStateName: () => ability.state, IsActive: () => ability.state !== 'None' };
  const item = (name) => { const o = { s: named(name, 'ASpectreInventoryItemBase'), GetItemCount: () => (opt.count === undefined ? 2 : opt.count), GetPrimaryAbilityInstance: () => ability }; o.toString = () => o.s; return o; };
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
  // Pulsefinder in the stand-in: on the slot key alone, a wave 400 ms later and then every 2 s for 30 s; the dummy
  // is Detected from 200 ms after the first wave.
  const pulse = () => {
    let k = 0;
    const wave = () => { spawnProjectile('GAP_Primary_Recon_Sensor_Projectile_C', 1000); if (k === 0) later(200, () => { dummyState.detected = true; }); if (++k < 15) later(2000, wave); };
    later(400, wave);
  };
  g.spawnMany = n => { for (let i = 0; i < n; i++) spawnProjectile(); };
  // A killed dummy as the range leaves it (runs deathshow2, enemy1): the old body stays for a moment without its avatar
  // state, and a new dummy stands in its place.
  g.replaceDummy = () => {
    const fresh = { health: 100, armour: 50 };
    dummy.AvatarState = null;
    const d2 = add({ s: named('BP_Spectre_Bot_ShootingRange_Dummy_C', 'ASpectrePlayerPawn'), K2_GetActorLocation: () => ({ ...dummyAt }),
      CapsuleComponent: { GetScaledCapsuleHalfHeight: () => 88 }, Mesh: { GetSocketLocation: () => V(395, 0, 160) },
      AvatarState: { getHealth: () => fresh.health, getArmor: () => fresh.armour, GetSpectreAbilitySystemComponent: () => ({ GetOwnedGameplayTags: tagsOf([]) }) } }, ['ASpectrePlayerPawn']);
    d2.toString = () => d2.s;
    return d2;
  };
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
const ALL = ['forcefield', 'prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'hex-barrier', 'nano-sphere', 'patches', 'dazzler', 'recon-wing', 'glare-burst', 'splinter-grenade', 'meltdown', 'dead-zone', 'wave-scan', 'arc-sentry', 'pulsefinder'];
check('table holds the eighteen abilities', ALL.every(k => table[k]) && Object.keys(table).length === 18, Object.keys(table));
{
  // Blocker 3: Pulsefinder, Umbra's reveal, on the slot key alone, aimed at the dummy, its whole 30 s sensor in the window.
  const p = table.pulsefinder || {};
  check('pulsefinder in the table: secondary slot, aimed at the dummy, no left press, a thrown kind', p.slot === 'secondary' && p.aim === 'dummy' && p.left === false && p.kind === 'thrown', JSON.stringify(p));
  check('pulsefinder window covers the 30 s sensor', p.window >= 31000 && Math.max(...(p.moments || [0])) < p.window, JSON.stringify(p));
  const codes = /'pulsefinder':A\('secondary',\[([0-9,]+)\]/.exec(RUN);
  check('pulsefinder item codes are the Pulsefinder slot class', codes && String.fromCharCode.apply(null, codes[1].split(',').map(Number)) === 'BP_Primary_Recon_HeartbeatSensor_Equipment_C');
}
const KIT_OF = { forcefield: 'monark', 'prepared-wall': 'monark', partition: 'ghostlink', 'vector-wall': 'vector', 'smoke-shift': 'morrgen', 'hyper-dome': 'muu', 'hex-barrier': 'bloom',
  'nano-sphere': 'vector', patches: 'muu', dazzler: 'muu', 'recon-wing': 'umbra', 'glare-burst': 'umbra', pulsefinder: 'umbra', 'splinter-grenade': 'pinnacle', meltdown: 'morrgen', 'dead-zone': 'ghostlink', 'wave-scan': 'ryker', 'arc-sentry': 'ryker' };
const seen = new Set();
const ORDER = {};
const CMD = {};
for (const tag of ['abil1a', 'abil1b']) {
  const file = path.join(root, 'tools/pending/abilities/measure/run-' + tag + '.cmd');
  const text = fs.readFileSync(file, 'utf8');
  CMD[tag] = text;
  const line = text.split(/\r?\n/).find(l => /run-hands-off-session\.ps1 -Tag/.test(l)) || '';
  check(tag + ' runner line under the cmd limit with the build number and the longest tag', line.length + 40 < 8000, line.length);
  check(tag + ' no force, no visible, no overwrite in the runner line', !/-Force|-Visible|-Overwrite/.test(line));
  // Two builds: the tag and the build switch come from the optional first argument.
  check(tag + ' tag and build switch in the runner line', line.includes('-Tag %TAG% %BUILDARG% '), line.slice(0, 160));
  check(tag + ' session name set', text.includes('set "SESSION=' + tag + '"'));
  check(tag + ' first argument read as the build number', text.includes('set "BUILD=%~1"') && /findstr\.exe" \/r \/x "\[1-9\]\[0-9\]\*"/.test(text));
  check(tag + ' without an argument the tag is the session and no build switch', /set "TAG=%SESSION%"\r?\nset "BUILDARG="/.test(text) && /if "%BUILD%"=="" goto tagset/.test(text));
  check(tag + ' with a build number the tag is session-vN and the runner gets -BuildVersion N', text.includes('set "TAG=%SESSION%-v%BUILD%"') && text.includes('set "BUILDARG=-BuildVersion %BUILD%"'));
  check(tag + ' build record checked for a numbered build', text.includes('if defined BUILDARG if not exist runtime\\native\\build-v%BUILD%.json'));
  check(tag + ' refuses an existing transcript of the tag', /if exist logs\\hands-off-%TAG%\.txt \(.*exit \/b 1\)/.test(text));
  check(tag + ' refuses while a game process runs', /tasklist\.exe" \| "%SystemRoot%\\System32\\find\.exe" \/i "Spectre" > nul && \(.*goto done\)/.test(text));
  check(tag + ' fresh copy with a hash comparison, both settings lists and their comparison', /call :backup\r?\nif errorlevel 1/.test(text) && /Get-FileHash -LiteralPath \$f\.FullName -Algorithm SHA256\)\.Hash -ne \(Get-FileHash -LiteralPath \$c/.test(text) && text.includes('call :settings logs\\%TAG%-settings-before.txt') && text.includes('call :settings logs\\%TAG%-settings-after.txt') && /fc\.exe" logs\\%TAG%-settings-before\.txt logs\\%TAG%-settings-after\.txt/.test(text));
  check(tag + ' pictures folder counted before and after', text.includes('call :shots before') && text.includes('call :shots after'));
  check(tag + ' series log appended to, never overwritten', text.includes('set "SERIES=logs\\series-%TAG%.txt"') && !/[^>]> %SERIES%/.test(text) && />> %SERIES%/.test(text));
  check(tag + ' every file it writes is named by the tag', !new RegExp('logs\\\\[a-z-]*' + tag + '[^-]', 'i').test(text.replace(/^rem .*$/gm, '')), (text.match(new RegExp('logs\\\\[a-z-]*' + tag + '[^-]', 'gi')) || []).slice(0, 4));
  check(tag + ' bridge log offset taken before the run', text.indexOf('> logs\\%TAG%-bridge-offset.txt') > 0 && text.indexOf('> logs\\%TAG%-bridge-offset.txt') < text.indexOf('run-hands-off-session.ps1 -Tag'));
  check(tag + ' bridge log slice written after the run', text.indexOf("'logs\\range-bridge-%TAG%.txt'") > text.indexOf('run-hands-off-session.ps1 -Tag') && /\$null=\$s\.Seek\(\$o,\[IO\.SeekOrigin\]::Begin\)/.test(text));
  check(tag + ' crash dump line when the game ended by itself', text.includes("-Pattern 'ENDED BY ITSELF','the game had already ended'") && text.includes('python tools\\read-crash-dump.py latest before any cause is named'));
  check(tag + ' the base run refuses while a numbered run has files the runner would delete', /if defined BUILDARG goto noclash\r?\nfor %%F in \(logs\\feel-%SESSION%-v\*-\*\.json logs\\shot-%SESSION%-v\*-\*\.png logs\\blackbox-%SESSION%-v\*\.bin\) do \(.*goto done\)/.test(text));
  check(tag + ' reader run on the tag', text.includes('tools\\read-ability-measure.py %TAG% > logs\\%TAG%-readings.txt'));
  check(tag + ' no patch of the runner or the launcher', !/git(\.exe)?"? .*apply|\.patch/.test(text.replace(/^rem .*$/gm, '')));
  const stages = (/-Stages (\S+)/.exec(line) || [])[1].split(',');
  check(tag + ' starts with gate and ends with leave', stages[0] === 'gate' && stages[stages.length - 1] === 'leave');
  check(tag + ' picture follow on and off, sound start and stop', stages.includes('script:mod/probe/screen-shot.js:follow-on') && stages.includes('script:mod/probe/screen-shot.js:follow-off') && stages.some(s => /sound-capture\.js:start-/.test(s)) && stages.includes('script:mod/probe/sound-capture.js:stop'));
  for (const s of stages) if (s.startsWith('script:')) { const f = s.split(':')[1]; check(tag + ' file exists ' + f, fs.existsSync(path.join(root, f))); check(tag + ' word allowed ' + s, /^[A-Za-z0-9._-]*$/.test(s.split(':')[2] || '')); }
  let kit = null;
  ORDER[tag] = [];
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i];
    let m = /ability-measure-kit\.js:kit-([a-z]+)$/.exec(s);
    if (m) { kit = m[1]; check(tag + ' kit-select follows kit-' + kit, stages[i + 1] === 'script:mod/probe/kit-select.js::3'); check(tag + ' report follows kit-select', stages[i + 2] === 'script:mod/probe/ability-measure-kit.js:report'); continue; }
    m = /ability-measure-run\.js:use-([a-z-]+):(\d+)$/.exec(s);
    if (m) {
      seen.add(m[1]); ORDER[tag].push(m[1]);
      check(tag + ' ' + m[1] + ' under its own kit', KIT_OF[m[1]] === kit, kit);
      check(tag + ' ' + m[1] + ' wait covers the use', Number(m[2]) >= table[m[1]]['stage-wait-s'], m[2]);
      for (let p = 1; p <= 4; p++) check(tag + ' ' + m[1] + ' collect-' + p, stages[i + p] === 'script:mod/probe/ability-measure-run.js:collect-' + p);
    }
  }
  check(tag + ' restores the starting sponsor', stages.includes('script:mod/probe/ability-measure-kit.js:restore'));
  const waits = stages.map(s => /use-[a-z-]+:(\d+)$/.exec(s)).filter(Boolean).reduce((a, m) => a + Number(m[1]), 0);
  check(tag + ' fixed waits leave room in fifteen minutes', waits < 300, waits);
}
check('every ability is used once across the two sessions', ALL.every(k => seen.has(k)) && seen.size === 18 && ORDER.abil1a.length + ORDER.abil1b.length === 18, [...seen]);
// Blocker 1: Forcefield last in abil1a, after Hex Barrier.
check('abil1a: forcefield is the last use, after hex-barrier', ORDER.abil1a[ORDER.abil1a.length - 1] === 'forcefield' && ORDER.abil1a.indexOf('hex-barrier') === ORDER.abil1a.length - 2, ORDER.abil1a);
// Blocker 3 and the lesser finding on leftovers: Pulsefinder in abil1b, before the uses that leave something for good, which come last.
check('abil1b: pulsefinder is used', ORDER.abil1b.includes('pulsefinder'), ORDER.abil1b);
check('abil1b: nano-sphere, meltdown and dead-zone are the last three uses, dead-zone last', ORDER.abil1b.slice(-3).join(',') === 'nano-sphere,meltdown,dead-zone', ORDER.abil1b);
check('abil1b: pulsefinder before the uses that leave something for good', ORDER.abil1b.indexOf('pulsefinder') >= 0 && ORDER.abil1b.indexOf('pulsefinder') < ORDER.abil1b.indexOf('nano-sphere'), ORDER.abil1b);
check('abil1b: pulsefinder after recon-wing and glare-burst (its pings and waves must not reach them)', ORDER.abil1b.indexOf('pulsefinder') > ORDER.abil1b.indexOf('recon-wing') && ORDER.abil1b.indexOf('pulsefinder') > ORDER.abil1b.indexOf('glare-burst'), ORDER.abil1b);
// The reader's default lists follow the commands' order.
{
  const reader = fs.readFileSync(path.join(root, 'tools/read-ability-measure.py'), 'utf8');
  const list = name => (new RegExp('^' + name + " = \\[([^\\]]*)\\]", 'm').exec(reader) || [])[1];
  const words = x => (x || '').split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean).join(',');
  check('reader lists the walls in the order of abil1a', words(list('WALLS')) === ORDER.abil1a.join(','), words(list('WALLS')));
  check('reader lists the thrown objects in the order of abil1b', words(list('THROWN')) === ORDER.abil1b.join(','), words(list('THROWN')));
}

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

const guarded = (label, fn) => { try { fn(); } catch (e) { check(label + ' (the group ran without throwing)', false, e && e.stack ? e.stack.split(String.fromCharCode(10)).slice(0, 2).join(' ') : e); } };
// ---------- 14. Pulsefinder in the stand-in (blocker 3) ----------
guarded('pulsefinder in the stand-in', () => {
  const g = makeGame({ kind: 'pulse', slots: { primary: 'BP_Recon_Enhanced_Secondary_Reveal_Equipment_C', secondary: 'BP_Primary_Recon_HeartbeatSensor_Equipment_C', tertiary: 'BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C' } });
  const r = g.run(RUN, 'use-pulsefinder');
  check('pulsefinder use scheduled', r.scheduled === true, JSON.stringify(r));
  g.advance(table.pulsefinder['stage-wait-s'] * 1000);
  const pages = collect(g), rec = join(pages);
  records.pulsefinder = { rec, pages };
  check('pulsefinder use ended at its window and is valid', rec.end.why === 'window-end' && rec.valid === true, rec.end.why + ' ' + JSON.stringify(rec['invalid-why']));
  check('pulsefinder pressed its slot key and no left button', g.inputs.some(x => x[1] === 'SecondaryEquipment' && x[2] === 0) && !g.inputs.some(x => x[1] === 'Fire' || x[1] === 'AbilityConfirm'), JSON.stringify(g.inputs));
  check('pulsefinder presses balanced', balanced(g));
  const waves = rec.projectiles.filter(p => p.cls === 'GAP_Primary_Recon_Sensor_Projectile_C');
  check('pulsefinder waves rowed with actor and simulated place', waves.length === 12 && waves.every(p => p.rows.some(x => x[1] && x[2])), waves.length);
  check('pulsefinder waves beyond twelve counted', JSON.stringify(rec['projectiles-dropped']) === JSON.stringify([['GAP_Primary_Recon_Sensor_Projectile_C', 3]]), JSON.stringify(rec['projectiles-dropped']));
  check('pulsefinder: the Detected tag on the dummy recorded over time', rec['tag-changes'].some(c => c[1] === 'dummy' && c[2] === '+' && c[3] === 'Ability.Status.Effect.Negative.Detected'), JSON.stringify(rec['tag-changes']));
  check('pulsefinder: every wave gone before the window ends', waves.every(p => p.gone !== null));
  check('pulsefinder record within four pages', pages[0].pages <= 4 && pages.every(p => JSON.stringify(p).length < 44000), pages[0].pages);
});
// ---------- 15. the item in hand at the left press (lesser finding) ----------
guarded('in hand on a valid use', () => check('a valid use records the ability item in hand at the left press', records['hex-barrier'].rec['in-hand-at-use'] && records['hex-barrier'].rec['in-hand-at-use'].match === true && records['hex-barrier'].rec['in-hand-at-use'].item === 'BP_Guardian_Bee_Barrier_Equipment_TS_C', JSON.stringify(records['hex-barrier'].rec['in-hand-at-use'])));
guarded('in hand at the left press', () => {
  const g = makeGame({ kind: 'wall', noEquip: true });
  g.run(RUN, 'use-hex-barrier'); g.advance(25000);
  const rec = join(collect(g));
  records.inhand = rec;
  check('the pistol in hand at the left press makes the use invalid', rec.valid === false && rec['invalid-why'].some(w => /^not-in-hand-at-use-BP_Pistol_Weapon_C/.test(w)), JSON.stringify(rec['invalid-why']));
  check('the item in hand at the left press is recorded', rec['in-hand-at-use'] && rec['in-hand-at-use'].item === 'BP_Pistol_Weapon_C' && rec['in-hand-at-use'].match === false, JSON.stringify(rec['in-hand-at-use']));
});
// ---------- 16. a charge of at least 1 (lesser finding) ----------
guarded('a charge of at least 1', () => {
  const g = makeGame({ kind: 'wall', count: 0 });
  g.run(RUN, 'use-hex-barrier'); g.advance(25000);
  const rec = join(collect(g));
  check('no charge: kit not ready, nothing pressed', rec.end.why === 'kit-not-ready' && rec.valid === false && g.inputs.length === 0, rec.end.why + ' ' + g.inputs.length);
  check('no charge: the kit reading says so', rec.kit && rec.kit.count === 0 && rec.kit['charge-ok'] === false, JSON.stringify(rec.kit));
});
// ---------- 17. an actor an earlier use left standing (blocker 1) ----------
guarded('leftover in the stand-in', () => {
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-hex-barrier'); g.advance(table['hex-barrier']['stage-wait-s'] * 1000);
  const first = join(collect(g));
  check('first use valid', first.valid === true, JSON.stringify(first['invalid-why']));
  check('first use: no trace hit is marked as left by an earlier use', first.baseline.traces['vis-forward'].leftover === false, JSON.stringify(first.baseline.traces['vis-forward']));
  g.run(RUN, 'use-hex-barrier'); g.advance(table['hex-barrier']['stage-wait-s'] * 1000);
  const rec = join(collect(g));
  records.leftover = rec;
  check('second use lists the wall as a leftover', (rec.leftovers || []).some(x => x.cls === 'BP_Medic_ShieldSection_TS_C' && x.alive === true), JSON.stringify(rec.leftovers));
  check('second use: the before traces say their first hit is a leftover', rec.baseline.traces['sight-body-to-dummy'].first.leftover === true && rec.baseline.traces['vis-forward'].leftover === true, JSON.stringify(rec.baseline.traces));
});

// ---------- 19. a dummy killed during a use and replaced (the recheck's finding) ----------
guarded('dummy replaced in the stand-in', () => {
  const g = makeGame({ kind: 'wall' });
  g.run(RUN, 'use-hex-barrier'); g.advance(3000);
  g.replaceDummy();
  g.advance(table['hex-barrier']['stage-wait-s'] * 1000);
  const rec = join(collect(g));
  check('a new dummy during a use is recorded with its time', typeof rec['dummy-replaced'] === 'number' && rec['dummy-replaced'] >= 3000 && rec['dummy-replaced'] < 3600, JSON.stringify(rec['dummy-replaced']));
  check('the new dummy is not tracked as an actor of the ability', !/ShootingRange_Dummy/.test(JSON.stringify([rec.tracked, rec['other-new']])), JSON.stringify((rec.tracked || []).map(x => x.cls)));
  g.run(RUN, 'use-hex-barrier'); g.advance(table['hex-barrier']['stage-wait-s'] * 1000);
  const next = join(collect(g));
  check('the next use does not list the new dummy as a leftover', !/ShootingRange_Dummy/.test(JSON.stringify(next.leftovers)), JSON.stringify(next.leftovers));
  check('the next use reads the living dummy, not the body left behind', !!next.baseline && !!next.baseline.dummy && next.baseline.dummy.health === 100 && next['dummy-replaced'] === null, JSON.stringify(next.baseline && next.baseline.dummy));
  check('a use without a new dummy records none', records['hex-barrier'].rec['dummy-replaced'] === null, JSON.stringify(records['hex-barrier'].rec['dummy-replaced']));
});

// ---------- 18. the reader: session failures, kit, leftovers, walls, trimming, Pulsefinder, the bridge, two builds ----------
{
  const py = [process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs/Python/Python312/python.exe'), 'python'].filter(Boolean).find(p => { try { cp.execFileSync(p, ['--version'], { stdio: 'ignore' }); return true; } catch (e) { return false; } });
  if (!py) check('python found for the reader tests', false);
  else {
    const clone = x => JSON.parse(JSON.stringify(x));
    const GOOD = tag => ['[10:00:00.000] session ' + tag + ' starting: build ' + (/-v(\d+)$/.test(tag) ? 'v' + /-v(\d+)$/.exec(tag)[1] : 'latest') + ', stages gate, idle',
      '[10:01:00.000] gate result: arrived; body swapped: True; 395 cm from the dummy; a shot at its chest first meets: nothing',
      '[10:05:00.000] session ' + tag + ' completed with the game still running',
      '[10:05:03.000] game exit code 0x00000000 at 10:05:03 (closed by this runner)',
      '[10:05:04.000] sound recording: logs/smcapture-' + tag.replace(/[^a-z0-9]/g, '') + '-walls.wav (1.2 MB)',
      '[10:05:05.000] saved settings unchanged'].join('\n') + '\n';
    const writeTag = (dir, tag, o = {}) => {
      let n = 1, serial = 100;
      const w = (word, data) => fs.writeFileSync(path.join(dir, 'feel-' + tag + '-script-' + (n++) + '-ability-measure-' + word + '.json'), JSON.stringify(data));
      for (const [word, data] of o.kits || []) w('kit-' + word, data);
      for (const [key, rec0] of o.uses || []) {
        const rec = clone(rec0); rec.use = key; rec.serial = ++serial;
        w('run-use-' + key, { scheduled: true, use: key, serial, 'stage-wait-s': 1 });
        w('run-collect-1', { use: key, serial, page: 1, pages: 1, done: true, chunk: JSON.stringify(rec) });
      }
      fs.writeFileSync(path.join(dir, 'hands-off-' + tag + '.txt'), o.transcript === undefined ? GOOD(tag) : o.transcript);
      if (o.launcher !== null) fs.writeFileSync(path.join(dir, 'launcher-' + tag + '.txt'), o.launcher !== undefined ? o.launcher : 'Spectre Merged: ' + (/-v(\d+)$/.test(tag) ? 'selected build v' + /-v(\d+)$/.exec(tag)[1] : 'newest completed build v68') + '.\n');
      fs.writeFileSync(path.join(dir, 'series-' + tag + '.txt'), '==== attempt started\n10:00 saved settings files are byte for byte as before the run\n');
      if (o.bridge !== undefined) fs.writeFileSync(path.join(dir, 'range-bridge-' + tag + '.txt'), o.bridge);
    };
    const runReader = args => { try { return { code: 0, text: cp.execFileSync(py, [path.join(root, 'tools/read-ability-measure.py')].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }) }) }; } catch (e) { return { code: e.status, text: String(e.stdout) + String(e.stderr) }; } };
    const readerCase = (o, tag = 'abil1t', extra = []) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abilmeasure-'));
      try { writeTag(dir, tag, o); return runReader([tag, '--logs', dir].concat(extra)); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    };
    const line = (text, mark, who, reading) => new RegExp('^(!! |   )' + mark + '\\s*\\| ' + who + '\\s*\\| ' + reading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\|', 'm').test(text);
    const hex = records['hex-barrier'].rec;
    let clean = { text: '' }, V81 = '', V68 = '';
    // A clean session: no session line is marked.
    guarded('reader: clean session', () => {
    clean = readerCase({ uses: [['hex-barrier', hex]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a clean session marks no session line', !/^!! .*\| session /m.test(clean.text), clean.text.slice(0, 1200));
    check('reader: the build line names the newest completed build', line(clean.text, 'ok', 'session', 'build'), clean.text.slice(0, 600));
    });
    // Blocker 2: session failures.
    guarded('reader: session failures', () => {
    const ended = readerCase({ transcript: GOOD('abil1t').replace('(closed by this runner)', '(ENDED BY ITSELF)') }, 'abil1t', ['--expect', '']);
    check('reader: a game that ended by itself is an ERROR', ended.code === 1 && line(ended.text, 'ERROR', 'session', 'game exit'), ended.text.slice(0, 1200));
    check('reader: a game that ended by itself prints the crash-dump line', /!! ERROR\s+\| session\s+\| crash dump\s+\| .*python tools\/read-crash-dump\.py latest before any cause is named/.test(ended.text), ended.text.slice(0, 1200));
    const already = readerCase({ transcript: GOOD('abil1t').replace('completed with the game still running', 'completed; the game had already ended') }, 'abil1t', ['--expect', '']);
    check('reader: "the game had already ended" is an ERROR', line(already.text, 'ERROR', 'session', 'runner end'), already.text.slice(0, 1200));
    check('reader: "the game had already ended" prints the crash-dump line', /read-crash-dump\.py latest/.test(already.text));
    check('reader: a clean session prints no crash-dump line', !/read-crash-dump/.test(clean.text));
    const nosound = readerCase({ transcript: GOOD('abil1t').replace(/sound recording: .*/, 'sound recording: the run asked for one and no file was found') }, 'abil1t', ['--expect', '']);
    check('reader: a sound recording with no file is an ERROR', line(nosound.text, 'ERROR', 'session', 'sound'), nosound.text.slice(0, 1200));
    const nogate = readerCase({ transcript: GOOD('abil1t').replace(/gate result: .*/, 'gate result: no result; body swapped: False; ? cm from the dummy; a shot at its chest first meets: ?') }, 'abil1t', ['--expect', '']);
    check('reader: a gate with no result is an ERROR', line(nogate.text, 'ERROR', 'session', 'gate'), nogate.text.slice(0, 1200));
    const far = readerCase({ transcript: GOOD('abil1t').replace('395 cm from the dummy', '900 cm from the dummy') }, 'abil1t', ['--expect', '']);
    check('reader: a gate 900 cm from the dummy is INVALID', line(far.text, 'INVALID', 'session', 'gate'), far.text.slice(0, 1200));
    const near = readerCase({ transcript: GOOD('abil1t').replace('395 cm from the dummy', '120 cm from the dummy') }, 'abil1t', ['--expect', '']);
    check('reader: a gate 120 cm from the dummy is INVALID', line(near.text, 'INVALID', 'session', 'gate'), near.text.slice(0, 1200));
    check('reader: a gate 395 cm from the dummy is ok', line(clean.text, 'ok', 'session', 'gate'));
    });
    // Two builds: the transcript must name the build of the tag.
    guarded('reader: builds and bridge', () => {
    const wrongBuild = readerCase({ transcript: GOOD('abil1t-v81').replace('build v81', 'build latest'), bridge: '' }, 'abil1t-v81', ['--expect', '']);
    check('reader: tag -v81 with another build in the transcript is an ERROR', line(wrongBuild.text, 'ERROR', 'session', 'build'), wrongBuild.text.slice(0, 1200));
    check('reader: tag -v81 without the install line of every class is an ERROR', line(wrongBuild.text, 'ERROR', 'bridge', 'display install'), wrongBuild.text.slice(0, 1600));
    V81 = ['[1/1] Original projectile display initialization installed on 19 of 19 projectile classes',
      '[1/2] Original projectile display selected simulated state actor=1d72343e680 movement=1d40a642800 class=JS_Momentum_SeekerProjectile',
      '[1/3] Original projectile display selected simulated state actor=1d72343e690 movement=1d40a642810 class=JS_Momentum_SeekerProjectile',
      '[1/4] Original projectile display selected simulated state actor=1d72343e6a0 movement=1d40a642820 class=JS_Recon_Sensor_Projectile',
      '[1/5] Original projectile display declined class=JS_Recon_Sensor_Projectile actor=25b3bbcf9a0: the owner is not the local pawn'].join('\n') + '\n';
    const b81 = readerCase({ bridge: V81 }, 'abil1t-v81', ['--expect', '']);
    check('reader: v81 install line printed', line(b81.text, 'ok', 'bridge', 'display install') && /installed on 19 of 19 projectile classes/.test(b81.text), b81.text.slice(0, 1600));
    check('reader: v81 selected lines counted per class', /selected per class\s+\| JS_Momentum_SeekerProjectile x2, JS_Recon_Sensor_Projectile x1/.test(b81.text), b81.text.slice(0, 1600));
    check('reader: v81 declined lines printed with class and reason', /declined\s+\| class=JS_Recon_Sensor_Projectile x1: the owner is not the local pawn/.test(b81.text), b81.text.slice(0, 1600));
    check('reader: the right build in the transcript is ok', line(b81.text, 'ok', 'session', 'build'));
    V68 = ['JS_RedeployThrow_Projectile', 'JS_GrenadeProjectile', 'JS_Soldier_FlashProjectile', 'JS_Soldier_SplinterSubProjectile'].map(c => '[1/1] Original projectile display initialization installed class=' + c)
      .concat(['[1/2] Original projectile display selected simulated state actor=1d72343e680 movement=1d40a642800', '[1/3] Original projectile display selected simulated state actor=1d72343e690 movement=1d40a642810']).join('\n') + '\n';
    const b68 = readerCase({ bridge: V68 }, 'abil1t', ['--expect', '']);
    check('reader: v68 installed class lines counted', /installed by name\s+\| 4 "installed class=" lines: JS_RedeployThrow_Projectile/.test(b68.text), b68.text.slice(0, 1600));
    check('reader: v68 selected lines without class counted', /selected, no class\s+\| 2 "selected simulated state" lines without a class/.test(b68.text), b68.text.slice(0, 1600));
    check('reader: v68 without the install-all line is not marked', !/!! .*\| bridge/.test(b68.text), b68.text.slice(0, 1600));
    check('reader: a missing bridge slice is MISSING', line(clean.text, 'MISSING', 'bridge', 'log of the run'), clean.text.slice(0, 1600));
    });
    // Kit reports against the sponsor asked for.
    guarded('reader: kit', () => {
    const kitBad = readerCase({ kits: [['kit-bloom', { probe: 'ability-measure-kit', word: 'kit-bloom', next: 'kit-select', kit: 'bloom' }], ['report', { probe: 'ability-measure-kit', word: 'report', complete: true, 'player-sponsor': 'Sponsor_Remnant', requested: 'Sponsor_Remnant', bodies: [] }]] }, 'abil1t', ['--expect', '']);
    check('reader: a kit report naming another sponsor than asked is INVALID', line(kitBad.text, 'INVALID', 'kit', 'report script 2'), kitBad.text.slice(0, 1600));
    const kitGood = readerCase({ kits: [['kit-bloom', { probe: 'ability-measure-kit', word: 'kit-bloom', next: 'kit-select', kit: 'bloom' }], ['report', { probe: 'ability-measure-kit', word: 'report', complete: true, 'player-sponsor': 'Sponsor_Guardian', requested: 'Sponsor_Guardian', bodies: [] }]] }, 'abil1t', ['--expect', '']);
    check('reader: a kit report naming the sponsor asked is ok', line(kitGood.text, 'ok', 'kit', 'report script 2'), kitGood.text.slice(0, 1600));
    const otherSponsor = clone(hex); otherSponsor.kit['player-sponsor'] = 'Sponsor_Remnant';
    const ks = readerCase({ uses: [['hex-barrier', otherSponsor]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a use whose kit names another sponsor is INVALID', line(ks.text, 'INVALID', 'hex-barrier', 'kit'), ks.text.slice(0, 2000));
    check('reader: a use under the right sponsor with a charge is ok on the kit line', line(clean.text, 'ok', 'hex-barrier', 'kit'), clean.text.slice(0, 2000));
    const noCharge = clone(hex); noCharge.kit.count = 0;
    const kc = readerCase({ uses: [['hex-barrier', noCharge]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a use with no charge is INVALID on the kit line', line(kc.text, 'INVALID', 'hex-barrier', 'kit'), kc.text.slice(0, 2000));
    });
    // Blocker 1: a before trace meeting a leftover.
    guarded('reader: leftover', () => {
    const lo = readerCase({ uses: [['hex-barrier', records.leftover]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a before trace first meeting a leftover is INVALID', lo.code === 1 && line(lo.text, 'INVALID', 'hex-barrier', 'leftover-in-the-way'), lo.text.slice(0, 2500));
    const loOld = clone(records.leftover); for (const k of Object.keys(loOld.baseline.traces)) { const v = loOld.baseline.traces[k]; const h = k.startsWith('sight') ? v.first : v; if (h) delete h.leftover; }
    const lo2 = readerCase({ uses: [['hex-barrier', loOld]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: without the probe flag a leftover is found by its class', line(lo2.text, 'INVALID', 'hex-barrier', 'leftover-in-the-way'), lo2.text.slice(0, 2500));
    });
    // The before sight not seeing the dummy voids a wall comparison.
    guarded('reader: wall comparison', () => {
    check('reader: a wall whose before sight sees the dummy is ok', line(clean.text, 'ok', 'hex-barrier', 'wall-comparison'), clean.text.slice(0, 3000));
    const blind = clone(hex); blind.baseline.traces['sight-body-to-dummy'].seen = false;
    const bl = readerCase({ uses: [['hex-barrier', blind]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a wall whose before sight does not see the dummy is INVALID', line(bl.text, 'INVALID', 'hex-barrier', 'wall-comparison'), bl.text.slice(0, 3000));
    });
    // The item in hand at the left press.
    guarded('reader: in hand', () => {
    const ih = readerCase({ uses: [['hex-barrier', records.inhand]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: the pistol in hand at the left press is INVALID', /!! INVALID\s+\| hex-barrier\s+\| in-hand-at-use\s+\| BP_Pistol_Weapon_C/.test(ih.text), ih.text.slice(0, 2500));
    check('reader: the ability item in hand at the left press is ok', line(clean.text, 'ok', 'hex-barrier', 'in-hand-at-use'));
    });
    // Trimmed readings are not ok.
    guarded('reader: trimmed', () => {
    const trimmed = clone(hex); trimmed.trimmed = 5; for (const m of trimmed.moments) { m.cross = { trimmed: true }; m.components = { trimmed: true }; }
    const tr = readerCase({ uses: [['hex-barrier', trimmed]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a trimmed across reading is MISSING, not ok', line(tr.text, 'MISSING', 'hex-barrier', 'across at 500 ms') && !line(tr.text, 'ok', 'hex-barrier', 'across at 500 ms'), tr.text.slice(0, 3500));
    check('reader: a trimmed parts reading is MISSING', line(tr.text, 'MISSING', 'hex-barrier', 'parts at 500 ms'), tr.text.slice(0, 3500));
    });
    // Pulsefinder readings.
    guarded('reader: pulsefinder readings', () => {
    const pf = readerCase({ uses: [['pulsefinder', records.pulsefinder.rec]] }, 'abil1t', ['--expect', 'pulsefinder']);
    check('reader: Pulsefinder Detected tag on the dummy over time', /ok\s+\| pulsefinder\s+\| detected-on-dummy\s+\| \+Ability\.Status\.Effect\.Negative\.Detected at \d+ ms/.test(pf.text), pf.text.slice(0, 3000));
    check('reader: Pulsefinder waves counted with their distances', /ok\s+\| pulsefinder\s+\| waves\s+\| 12 waves rowed, 3 more not rowed; .*: max \d+ cm/.test(pf.text), pf.text.slice(0, 3000));
    check('reader: Pulsefinder waves have a flight summary', /pulsefinder\s+\| flight-summary\s+\| GAP_Primary_Recon_Sensor_Projectile_C x12: actor-to-simulation max \d+ cm in 0-1000 ms/.test(pf.text), pf.text.slice(0, 3000));
    check('reader: Pulsefinder has no in-hand judgement (slot key alone)', line(pf.text, '..', 'pulsefinder', 'in-hand-at-use'));
    const carried = clone(records['nano-sphere'].rec); carried.projectiles.push(clone(records.pulsefinder.rec.projectiles[0]));
    const co = readerCase({ uses: [['nano-sphere', carried]] }, 'abil1t', ['--expect', 'nano-sphere']);
    check('reader: a Pulsefinder wave in another use is INVALID', line(co.text, 'INVALID', 'nano-sphere', 'pulsefinder-carry-over'), co.text.slice(0, 3000));
    });
    // The comparable flight summary and the comparison of two builds.
    guarded('reader: flight and compare', () => {
    const nano = records['nano-sphere'].rec;
    const fixed = clone(nano); for (const p of fixed.projectiles) for (const r of p.rows) r[1] = r[2].slice();
    const fs68 = readerCase({ uses: [['nano-sphere', nano]] }, 'abil1t', ['--expect', 'nano-sphere']);
    check('reader: flight summary of the drifting object (v68-like)', /nano-sphere\s+\| flight-summary\s+\| GAP_Momentum_LightningBall_C x1: actor-to-simulation max \d{4,} cm in 0-1000 ms, \d+ cm after 1000 ms; within 1 unit in \d+ of \d+ rows of 0-500 ms \(NOT all\)/.test(fs68.text), fs68.text.slice(0, 3000));
    const fs81 = readerCase({ uses: [['nano-sphere', fixed]] }, 'abil1t-v81', ['--expect', 'nano-sphere']);
    check('reader: flight summary of an object on its path (the v81 pass)', /nano-sphere\s+\| flight-summary\s+\| GAP_Momentum_LightningBall_C x1: actor-to-simulation max 0 cm in 0-1000 ms, 0 cm after 1000 ms; within 1 unit in (\d+) of \1 rows of 0-500 ms \(all\)/.test(fs81.text), fs81.text.slice(0, 3000));
    {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abilmeasure-'));
      try {
        writeTag(dir, 'abil1b', { uses: [['nano-sphere', nano], ['pulsefinder', records.pulsefinder.rec]], bridge: V68 });
        writeTag(dir, 'abil1b-v81', { uses: [['nano-sphere', fixed]], bridge: V81 });
        const cmp = runReader(['--compare', 'abil1b', 'abil1b-v81', '--logs', dir]);
        check('compare: exit 0 with records for both tags', cmp.code === 0, cmp.text.slice(0, 1500));
        check('compare: one line per use and class with both builds side by side', /^nano-sphere\s+\| GAP_Momentum_LightningBall_C\s+\| x1 0-1000 max \d{4,}, after \d+, 0-500 within 1 \d+\/\d+ no\s+\| x1 0-1000 max 0, after 0, 0-500 within 1 (\d+)\/\1 PASS$/m.test(cmp.text), cmp.text.slice(0, 2000));
        check('compare: a class seen in one build only says so for the other', /^pulsefinder\s+\| GAP_Primary_Recon_Sensor_Projectile_C\s+\| x12 .*\| not seen$/m.test(cmp.text), cmp.text.slice(0, 2000));
        check('compare: the bridge lines of both builds', /bridge abil1b: installs none; "installed class=" 4; .*selected without class 2/.test(cmp.text) && /bridge abil1b-v81: installs \['19 of 19'\]; .*JS_Momentum_SeekerProjectile': 2/.test(cmp.text), cmp.text.slice(-800));
        const one = runReader(['--compare', 'abil1b', 'abil1b-v99', '--logs', dir]);
        check('compare: exit 1 when a tag has no records', one.code === 1, one.text.slice(0, 600));
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    }
    });
    // A dummy killed during a use and replaced; the gate; the build the launcher loaded (the recheck's findings).
    guarded('reader: dummy replaced, gate, build', () => {
    const w = clone(hex); w['dummy-replaced'] = 4321;
    const wallCase = readerCase({ uses: [['hex-barrier', w]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a wall use in which a new dummy appeared is INVALID', wallCase.code === 1 && line(wallCase.text, 'INVALID', 'hex-barrier', 'dummy-replaced'), wallCase.text.slice(0, 2500));
    check('reader: a wall use without a new dummy has no such line', !/dummy-replaced/.test(clean.text), clean.text.slice(0, 600));
    const th = clone(records['nano-sphere'].rec); th['dummy-replaced'] = 4321;
    const thrownCase = readerCase({ uses: [['nano-sphere', th]] }, 'abil1t', ['--expect', 'nano-sphere']);
    check('reader: a thrown use in which a new dummy appeared says so without a mark', /^   \.\.\s+\| nano-sphere\s+\| dummy-replaced\s+\| a new dummy appeared at 4321 ms/m.test(thrownCase.text) && !/^!! .*dummy-replaced/m.test(thrownCase.text), thrownCase.text.slice(0, 2500));
    const lo = clone(records.leftover); for (const k of Object.keys(lo.baseline.traces)) { const h = lo.baseline.traces[k].first || lo.baseline.traces[k]; if (h && typeof h === 'object') h.actor = 'BP_Spectre_Bot_ShootingRange_Dummy_C'; }
    const loCase = readerCase({ uses: [['hex-barrier', lo]] }, 'abil1t', ['--expect', 'hex-barrier']);
    check('reader: a dummy in a before trace is never a leftover in the way', !line(loCase.text, 'INVALID', 'hex-barrier', 'leftover-in-the-way'), loCase.text.slice(0, 2500));
    const noswap = readerCase({ transcript: GOOD('abil1t').replace('body swapped: True', 'body swapped: False') }, 'abil1t', ['--expect', '']);
    check('reader: a gate that did not swap the body is an ERROR', noswap.code === 1 && line(noswap.text, 'ERROR', 'session', 'gate'), noswap.text.slice(0, 1200));
    const notArrived = readerCase({ transcript: GOOD('abil1t').replace('gate result: arrived', 'gate result: timeout') }, 'abil1t', ['--expect', '']);
    check('reader: a gate that did not arrive is an ERROR', notArrived.code === 1 && line(notArrived.text, 'ERROR', 'session', 'gate'), notArrived.text.slice(0, 1200));
    check('reader: the clean session names the build the launcher loaded', line(clean.text, 'ok', 'session', 'built from'), clean.text.slice(0, 900));
    const other = readerCase({ launcher: 'Spectre Merged: newest completed build v69.\n' }, 'abil1t', ['--expect', '']);
    check('reader: a baseline loaded from another build is INVALID', other.code === 1 && line(other.text, 'INVALID', 'session', 'built from'), other.text.slice(0, 1200));
    const none = readerCase({ launcher: null }, 'abil1t', ['--expect', '']);
    check('reader: no launcher log is MISSING', none.code === 1 && line(none.text, 'MISSING', 'session', 'built from'), none.text.slice(0, 1200));
    const numbered = readerCase({ launcher: 'Spectre Merged: selected build v81.\n' }, 'abil1t-v81', ['--expect', '']);
    check('reader: a numbered run loaded from its build is ok', line(numbered.text, 'ok', 'session', 'built from'), numbered.text.slice(0, 1200));
    const wrong = readerCase({ launcher: 'Spectre Merged: newest completed build v68.\n' }, 'abil1t-v81', ['--expect', '']);
    check('reader: a numbered run loaded from another build is INVALID', line(wrong.text, 'INVALID', 'session', 'built from'), wrong.text.slice(0, 1200));
    });
    // The default lists by session, also for a tag with a build number.
    guarded('reader: default lists', () => {
    const dflt = readerCase({}, 'abil1b-v81', []);
    check('reader: tag abil1b-v81 expects the abil1b uses', /!! MISSING \| pulsefinder\s+\| scheduled/.test(dflt.text) && /!! MISSING \| dead-zone\s+\| scheduled/.test(dflt.text), dflt.text.slice(0, 2500));
    });
  }
}

console.log('ability measure offline test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
