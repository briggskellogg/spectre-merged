// Offline test of mod/probe/three-body-pullout.js (the stage 11 watcher) against a stand-in engine of ours: three
// bodies, each with a gun and a puck item, the puck's ability and throw machine, the arms', body's and item's anim
// instances, the puck's Niagara components, the player state's redeploy machine, the held action, the engine's test
// input, a frame counter and a 1 ms timer clock. Every value the probe reads can be changed at any moment and every
// read can be made to throw or to give no value. The stand-in is ours: this shows the probe's own logic (the row
// rule, the press, the end, the pages, the labels), nothing about what the game's native code answers.
// After the checks against the probe itself, the same checks run against copies with a fault put in on purpose;
// each must make at least one check fail. Run: node tools/test-three-body-pullout.cjs
// Version 2 (stage 11, W1): the montage position and the equip progress count as changed only when their step changes
// (0.05 s, 0.1); section 2b checks that rule and that a kept row holds the exact values.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-pullout.js'), 'utf8');
const J = x => JSON.stringify(x);
const INPUT = '^AAgNh6FqdtXuHkP3IqNE87lBE';

// ---- the stand-in engine
function makeGame(src, opt = {}) {
  const g = { wall: 1000000, frame: opt.frame0 || 500, period: opt.period || 7, sinceFrame: 0, timers: new Map(), inputs: [], mutations: [],
    fail: new Set(), undef: new Set(), hits: {}, pawnReads: 0, replies: [], raws: [], keysDown: new Set(), inputHeld: false,
    reportCalls: 0 };
  // The truth of the moment; the test changes it at will.
  g.v = { body: 0, next: 1, hand: 'gun', pending: null, pendingPrimary: null, puckState: 4, equipProg: 1, been: true,
    abilityActive: true, throwActive: true, throwState: 'Targeting', redeployState: 'Targeting', armsMontage: 'AN_DualityPuck_ThrowRelease_1P_Montage',
    armsAt: 0.25, armsSection: 'Default', bodyMontage: 'AN_DualityPuck_ThrowRelease_3P_Montage', itemMontage: null, arcs: [true, false], pathArc: true,
    held: false, itemMeshAnim: true };
  const rd = (name, f) => { if (g.fail.has(name)) { g.hits[name] = (g.hits[name] || 0) + 1; throw Error('stand-in: ' + name + ' refused'); }
    if (g.undef.has(name)) return undefined; return f(); };
  const mutate = name => function () { g.mutations.push(name); };
  const montage = n => n === null ? null : { toString: () => '[' + n + ' AnimMontage]' };
  const montageCache = new Map();
  const mont = n => { if (n === null) return null; if (!montageCache.has(n)) montageCache.set(n, montage(n)); return montageCache.get(n); };
  const anim = which => ({
    GetCurrentActiveMontage: () => rd(which, () => mont(g.v[which === 'arms' ? 'armsMontage' : which === 'body' ? 'bodyMontage' : 'itemMontage'])),
    Montage_GetPosition: m => rd('armsAt', () => g.v.armsAt), Montage_GetCurrentSection: m => rd('armsSection', () => ({ toString: () => g.v.armsSection })),
    Montage_Play: mutate('Montage_Play'), Montage_Stop: mutate('Montage_Stop')
  });
  const niagara = (asset, i) => ({ GetAsset: () => ({ path: '/Game/VFX/' + asset + '.' + asset }),
    IsActive: () => rd('arcs', () => (asset === 'NS_Duality_Recall_Puck' ? !!g.v.arcs[i] : g.v.pathArc)),
    SetColorParameter: mutate('SetColorParameter'), Activate: mutate('Activate'), Deactivate: mutate('Deactivate') });
  const UNiagaraComponent = { kind: 'niagara' };
  const mkBody = i => {
    const machine = { IsActive: () => rd('throwActive', () => g.v.throwActive), GetCurrentStateName: () => rd('throwState', () => ({ toString: () => g.v.throwState })),
      TransitionTo: mutate('TransitionTo'), ActivateStateMachine: mutate('ActivateStateMachine') };
    const ability = { get bIsActive() { return rd('abilityActive', () => g.v.abilityActive); }, ThrowSM: machine, K2_CancelAbility: mutate('K2_CancelAbility') };
    const itemAnim = anim('item');
    const comps = [niagara('NS_Duality_Recall_Puck', 0), niagara('NS_Duality_Recall_Path', 0), niagara('NS_Duality_Recall_Puck', 1)];
    const puck = { body: i, GetSlot: () => rd('slot', () => 32), GetCurrentState: () => rd('puckState', () => g.v.puckState),
      GetItemEquipProgress: () => rd('equipProg', () => g.v.equipProg), HasItemBeenEquipped: () => rd('been', () => g.v.been),
      GetPrimaryAbilityInstance: () => rd('ability', () => ability), GetItemMesh: () => rd('itemMesh', () => ({ GetAnimInstance: () => (g.v.itemMeshAnim ? itemAnim : null) })),
      K2_GetComponentsByClass: cls => rd('comps', () => { g.compLists = (g.compLists || 0) + 1; return cls === UNiagaraComponent ? comps.slice() : []; }),
      SetHasBeenEquipped: mutate('SetHasBeenEquipped'), toString: () => '[BP_RedeployThrow_Equipment_C_21474' + i + ' x]' };
    const gun = { GetSlot: () => rd('slot', () => 2), toString: () => '[BP_Pistol_SemiAuto_C_21474' + i + ' x]', K2_GetComponentsByClass: () => [] };
    const armsAnim = anim('arms'), bodyAnim = anim('body');
    const pawn = { i, puck, gun,
      GetPrimaryEquippedItem: () => rd('hand', () => (g.v.hand === 'puck' ? puck : g.v.hand === 'gun' ? gun : null)),
      GetItemPendingEquip: () => rd('pending', () => (g.v.pending === 'puck' ? puck : g.v.pending === 'gun' ? gun : null)),
      get PendingPrimaryItem() { return rd('pendingPrimary', () => (g.v.pendingPrimary === 'puck' ? puck : g.v.pendingPrimary === 'gun' ? gun : null)); },
      get Mesh1P() { return rd('arms', () => ({ GetAnimInstance: () => armsAnim })); },
      get Mesh() { return rd('body', () => ({ GetAnimInstance: () => bodyAnim })); },
      AvatarState: { GetAllInventoryItems: () => rd('inventory', () => ({ OutItems: [gun, puck] })) },
      EquipItem: mutate('EquipItem'), EquipItemBySlot: mutate('EquipItemBySlot'), HolsterItem: mutate('HolsterItem'),
      toString: () => '[Pawn_' + i + ' x]' };
    return { getPawn: () => pawn, toString: () => '[State_' + i + ' x]' };
  };
  g.states = [0, 1, 2].map(mkBody);
  g.pawns = g.states.map(s => s.getPawn());
  const ps = { get AvatarStates() { return rd('states', () => g.states.slice()); },
    GetNextUncontrolledAvatar: () => rd('next', () => (g.v.next < 0 ? null : g.pawns[g.v.next])),
    RedeploySM: { GetCurrentStateName: () => rd('redeployState', () => ({ toString: () => g.v.redeployState })), BeginIdle: mutate('BeginIdle') },
    UpdateNextAvatarState: mutate('UpdateNextAvatarState') };
  const pc = { PlayerState: ps, K2_GetPawn: () => { g.pawnReads++; return g.pawns[g.v.body]; },
    IsInputKeyDown: k => g.keysDown.has(k.KeyName), toString: () => '[BP_SpectreShootingRangeController_C_1 x]' };
  g.pc = pc; g.ps = ps; g.currentPc = pc;
  const ctx = { GWorld: {}, LocalRangeController: pc, JSON, String, Array, Error, Object, Map, Set, Math, Number, RegExp,
    LibJavascript: { GetNetMode: () => opt.netMode || 0 },
    LibGameplay: { GetPlayerController: () => g.currentPc },
    LibSystem: { GetFrameCount: () => rd('frame', () => g.frame), GetPathName: a => a.path },
    LibSpectreGameplay: { IsPlayerActionHeld: (pawn, action) => rd('held', () => action === 'DualityEquipment' && (g.v.held || g.inputHeld)) },
    FKey: function () { this.KeyName = ''; },
    UNiagaraComponent,
    IsValidUObject: o => !o.dead,
    UMTInputBlueprintFunctionLibrary: opt.noInput ? {} : { [INPUT]: (c, action, ev) => { if (opt.releaseThrows && ev === 1) throw Error('stand-in: the release refused, with a long message to fill the summary up to its own bound of one hundred and twenty characters'); g.inputs.push({ wall: g.wall, frame: g.frame, action, ev }); if (action === 'DualityEquipment') g.inputHeld = ev === 0; } },
    setInterval: (fn, ms) => { const id = ++g.lastId; g.timers.set(id, fn); return id; },
    clearInterval: id => { g.timers.delete(id); },
    Date: { now: () => g.wall }
  };
  g.lastId = 0;
  ctx.global = ctx;
  vm.createContext(ctx);
  g.ctx = ctx;
  g.word = w => { ctx.scriptStageWord = w; const raw = vm.runInContext(src, ctx); g.raws.push(raw); const r = JSON.parse(raw); g.replies.push(r); g.lastRaw = raw; return r; };
  // The key step's stand-in (absent unless set).
  g.setKey = k => { ctx.threeBodyPuckKey = k; };
  // The clock: one timer run per ms; the engine frame advances every 'period' ms.
  g.hooks = [];
  g.at = (ms, f) => g.hooks.push({ wall: g.wall + ms, f });
  g.run = ms => {
    for (let i = 0; i < ms; i++) {
      g.wall++;
      if (++g.sinceFrame >= g.period) { g.sinceFrame = 0; g.frame++; }
      for (const h of g.hooks.filter(h => h.wall === g.wall)) h.f();
      if (g.everyMs) g.everyMs();
      for (const fn of Array.from(g.timers.values())) fn();
    }
  };
  g.rec = name => (ctx.threeBodyPullout ? ctx.threeBodyPullout.list.find(r => r.name === name) : null);
  g.allPages = name => { const first = g.word('rows-' + name + '-1'); const out = [first]; for (let p = 2; p <= first.pages; p++) out.push(g.word('rows-' + name + '-' + p)); return out; };
  return g;
}

// ---- the checks; returns the names of the failed ones
function checks(src) {
  const failed = [];
  let passed = 0;
  const check = (name, ok, detail) => { if (ok) passed++; else failed.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 300))); };
  const guard = (name, f) => { try { f(); } catch (e) { failed.push(name + ': threw ' + String(e).slice(0, 300)); } };
  const allReplies = [];
  const col = (r, name) => r.columns.indexOf(name);

  guard('source', () => {
    check('source: under 65,535 bytes', Buffer.byteLength(src) < 65535, Buffer.byteLength(src));
    check('source: plain ASCII with LF line ends', /^[\x09\x0a\x20-\x7e]*$/.test(src));
    const code = src.replace(/^\s*\/\/.*$/gm, '');
    // Names the engine is known to rewrite in script text (tools/test-actor-state-machines.cjs 776-783).
    for (const w of ['listeners', 'method', 'pos', 'property', 'size'])
      check('source: no local or parameter named ' + w, !new RegExp('\\b(const|let|var)\\s+' + w + '\\b|[,(]\\s*' + w + '\\s*(=>|[,)])').test(code));
    check('source: no .size or .listeners', !/\.size\b|\.listeners\b/.test(code));
    check('source: no routine that changes the game, a file, a setting or a binding is named',
      !/ExecuteConsoleCommand|SaveGame|SaveConfig|InputSettings|require\(|writeFile|EquipItem|HolsterItem|SetHasBeenEquipped|K2_CancelAbility|Montage_Play|Montage_Stop|SetColorParameter|TransitionTo|ActivateStateMachine|UpdateNextAvatarState|AvatarStates\s*=[^=]/.test(code));
    check('source: the press goes through the test input entry of three-body-key-walk.js', code.includes("UMTInputBlueprintFunctionLibrary['" + INPUT + "']"));
  });

  // 1. the reply at once, the first row, the row rule for every column
  guard('row rule', () => {
    const g = makeGame(src);
    const r = g.word('start-base-300');
    check('start: replies at once, started, the label and the length', r.started === true && r['recording-label'] === 'base' && r['asked-ms'] === 300 && r['press-at'] === null, J(r));
    check('start: the global word is cleared', g.ctx.scriptStageWord === '');
    check('start: one timer set, no timer run yet, one row (the first look) already', g.timers.size === 1 && g.rec('base') && g.rec('base').rows.length === 1, g.timers.size);
    check('start: columns are lower-case and hyphenated (or ms, frame)', Array.isArray(r.columns) && r.columns.every(c => /^[a-z0-9]+(-[a-z0-9]+)+$/.test(c) || c === 'ms' || c === 'frame'), J(r.columns));
    g.run(320);
    const p = g.word('rows-base-1');
    check('no change: two rows (the first and the last look)', p.rows.length === 2 && p.rows[0][0] === 0 && p.rows[1][0] >= 300, J(p.rows));
    check('no change: the first and last rows equal but for ms and frame', J(p.rows[0].slice(2)) === J(p.rows[1].slice(2)));
    check('no change: ended by itself, finished, no timer left', p['recording-state'].running === false && p['recording-state'].why === 'finished' && g.timers.size === 0, J(p['recording-state']));
    const R = p.rows[0], C = n => col(p, n), N = i => p.names[i];
    check('first row: what the stand-in shows', R[C('body-index')] === 0 && R[C('next-index')] === 1 && N(R[C('hand-item')]) === 'BP_Pistol_SemiAuto_C' &&
      R[C('hand-slot')] === 2 && R[C('pending-item')] === -1 && R[C('pending-primary')] === -1 && R[C('puck-state')] === 4 && R[C('equip-prog')] === 1 &&
      R[C('been-equipped')] === 1 && R[C('ability-active')] === 1 && R[C('throw-active')] === 1 && N(R[C('throw-state')]) === 'Targeting' &&
      N(R[C('redeploy-state')]) === 'Targeting' && N(R[C('arms-montage')]) === 'AN_DualityPuck_ThrowRelease_1P_Montage' && R[C('arms-at')] === 0.25 &&
      N(R[C('arms-section')]) === 'Default' && N(R[C('body-montage')]) === 'AN_DualityPuck_ThrowRelease_3P_Montage' && R[C('item-montage')] === -1 &&
      R[C('arcs-active')] === 1 && R[C('puck-held')] === 0 && R[C('key-choices')] === null && R[C('test-press')] === 0, J([R, p.names]));
    check('first row: the frame is the engine frame', R[1] === g.rec('base').firstFrame && typeof R[1] === 'number');
  });

  // Each column on its own: changed at 100 ms, one more row exactly at the first look after it, only that column moves.
  const single = [
    ['body-index', v => { v.body = 2; }, ['body-index']],
    ['body-index and next-index', v => { v.body = 1; v.next = 2; }, ['body-index', 'next-index']],
    ['next-index', v => { v.next = 2; }, ['next-index']],
    ['hand-item', v => { v.hand = 'puck'; }, ['hand-item', 'hand-slot']],
    ['pending-item', v => { v.pending = 'puck'; }, ['pending-item']],
    ['pending-primary', v => { v.pendingPrimary = 'puck'; }, ['pending-primary']],
    ['puck-state', v => { v.puckState = 3; }, ['puck-state']],
    ['equip-prog', v => { v.equipProg = 0.012; }, ['equip-prog']],
    ['been-equipped', v => { v.been = false; }, ['been-equipped']],
    ['ability-active', v => { v.abilityActive = false; }, ['ability-active']],
    ['throw-active', v => { v.throwActive = false; }, ['throw-active']],
    ['throw-state', v => { v.throwState = 'Equipping'; }, ['throw-state']],
    ['redeploy-state', v => { v.redeployState = 'Idle'; }, ['redeploy-state']],
    ['arms-montage', v => { v.armsMontage = 'AN_DualityPuck_WeaponPutAway_1P_Montage'; }, ['arms-montage']],
    ['arms-at', v => { v.armsAt = 0.01; }, ['arms-at']],
    ['arms-section', v => { v.armsSection = 'Release'; }, ['arms-section']],
    ['body-montage', v => { v.bodyMontage = null; }, ['body-montage']],
    ['item-montage', v => { v.itemMontage = 'AN_DualityPuck_Item_Montage'; }, ['item-montage']],
    ['arcs-active', v => { v.arcs = [true, true]; }, ['arcs-active']],
    ['arcs-active (another asset is not counted)', v => { v.pathArc = false; }, []],
    ['puck-held', v => { v.held = true; }, ['puck-held']]
  ];
  for (const [name, change, cols] of single) guard('column ' + name, () => {
    const g = makeGame(src);
    g.word('start-one-300');
    let changedAt = null;
    g.at(100, () => { change(g.v); changedAt = g.frame; });
    g.run(320);
    const p = g.word('rows-one-1');
    const expect = cols.length ? 3 : 2;
    check('column ' + name + ': ' + expect + ' rows (first, ' + (cols.length ? 'the change, ' : '') + 'last)', p.rows.length === expect, J(p.rows));
    if (!cols.length) return;
    const row = p.rows[1], before = p.rows[0];
    // The change is made in the timer run of frame 'changedAt' or before the first look of the next frame.
    check('column ' + name + ': the row is at the first look after the change', row[1] === changedAt || row[1] === changedAt + 1, J([row[1], changedAt]));
    const moved = p.columns.filter((c, i) => i > 1 && J(row[i]) !== J(before[i]));
    check('column ' + name + ': only ' + J(cols) + ' moved', J(moved) === J(cols), J(moved));
    check('column ' + name + ': no read error', p['recording-state']['errors-by-column'].every(x => x === 0), J(p['recording-state']['errors-by-column']));
  });

  // 2. one look per engine frame, one row per frame while a column changes at every ms
  guard('one look per frame', () => {
    const g = makeGame(src);
    g.word('start-frames-500');
    // A column without a step (version 2: arms-at and equip-prog count only by their steps; see 2b).
    g.everyMs = () => { g.v.puckState += 1; };
    g.run(520);
    // every page (a row of puck-state values is longer than one of version 1's arms-at values: two pages)
    const all = g.allPages('frames');
    const p = Object.assign({}, all[all.length - 1], { rows: [].concat.apply([], all.map(x => x.rows)) });
    const mid = p.rows.slice(1, -1).map(r => r[1]);
    check('frames: one row per engine frame, frames consecutive', mid.length > 50 && mid.every((f, i) => i === 0 || f === mid[i - 1] + 1) && mid[0] === p.rows[0][1] + 1, J(mid.slice(0, 8)));
    const st = p['recording-state'];
    check('frames: looks = frames seen + the last look', st['look-count'] === (st['last-frame'] - st['first-frame'] + 1) + 1 || st['look-count'] === (st['last-frame'] - st['first-frame']) + 1, J(st));
    check('frames: no row of a frame twice (but the last look)', new Set(p.rows.slice(0, -1).map(r => r[1])).size === p.rows.length - 1);
  });

  // 2b. (W1) the two stepped columns: a row only when the step changes, the exact values kept, every other column as before
  guard('steps', () => {
    const g = makeGame(src);
    const wall0 = g.wall;
    g.v.armsAt = 0; g.v.equipProg = 0;
    const r = g.word('start-steps-700');
    check('steps: the start reply names the steps', J(r['change-steps']) === J({ 'arms-at': 0.05, 'equip-prog': 0.1 }), J(r['change-steps']));
    // arms-at rises 0.001 a ms (0.007 a frame), equip-prog 0.002 a ms, from 0
    g.everyMs = () => { g.v.armsAt = Math.round((g.v.armsAt + 0.001) * 1000) / 1000; g.v.equipProg = Math.min(1, Math.round((g.v.equipProg + 0.002) * 1000) / 1000); };
    g.at(333, () => { g.v.throwState = 'Equipping'; });
    g.run(720);
    const p = g.word('rows-steps-1'), A = col(p, 'arms-at'), E = col(p, 'equip-prog'), T = col(p, 'throw-state');
    check('steps: the summary names the steps', J(p['recording-state']['change-steps']) === J({ 'arms-at': 0.05, 'equip-prog': 0.1 }), J(p['recording-state']));
    check('steps: the summary says the wall time of the start (for the reader: the replay end on the recording clock)', p['recording-state']['began-wall-ms'] === wall0, J(p['recording-state']['began-wall-ms']));
    const st = (v, k) => Math.floor(Math.round(v * 1000) / k);
    const mid = p.rows.slice(1, -1);
    const ch = mid.filter(x => x[T] === p.rows[0][T]);
    // every middle row but the throw-state row is a step change of arms-at or of equip-prog against the row before it
    const bad = [];
    for (let i = 1; i < p.rows.length - 1; i++) {
      const a = p.rows[i - 1], b = p.rows[i];
      const stepped = st(a[A], 50) !== st(b[A], 50) || st(a[E], 100) !== st(b[E], 100);
      if (!stepped && b[T] === a[T]) bad.push(b);
    }
    check('steps: a row only where a step changed (or another column)', bad.length === 0 && mid.length > 10 && mid.length < 40, J([bad.slice(0, 3), mid.length]));
    // arms-at: one row per step of 0.05 s (it moves 0.007 a frame, so no step is skipped), each at the first look in its step
    const armSteps = p.rows.map(x => st(x[A], 50));
    const seen = Array.from(new Set(armSteps));
    check('steps: arms-at, every step from the first to the last seen, in order', J(seen) === J(Array.from({ length: seen.length }, (_, i) => seen[0] + i)) && seen.length >= 13, J(seen));
    const firstIn = seen.slice(1).map(s => p.rows.find(x => st(x[A], 50) === s));
    check('steps: arms-at, the row of each step is its first look (within one frame of the edge)', firstIn.every((x, i) => x[A] - (seen[i + 1] * 0.05) < 0.0075 && x[A] - (seen[i + 1] * 0.05) >= -1e-9), J(firstIn.map(x => x[A])));
    const progSteps = Array.from(new Set(p.rows.map(x => st(x[E], 100))));
    check('steps: equip-prog, a row in every step of 0.1 up to 1', J(progSteps) === J([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), J(progSteps));
    check('steps: the exact values kept in the rows (not the steps)', p.rows.some(x => x[A] % 0.05 > 0.001 && x[A] % 0.05 < 0.049) && p.rows.some(x => x[E] > 0 && x[E] < 1 && Math.abs(x[E] * 10 - Math.round(x[E] * 10)) > 0.001),
      J(p.rows.map(x => [x[A], x[E]]).slice(0, 12)));
    const eq = p.rows.filter(x => x[T] !== p.rows[0][T]);
    check('steps: another column still gives a row at the first look after its change', eq.length > 0 && eq[0][0] >= 333 && eq[0][0] < 341, J(eq[0] && eq[0][0]));
  });
  guard('steps edges', () => {
    // values on a step's edge: 0.149 -> 0.15 is a new step of arms-at (whole thousandths, not a float division)
    const g = makeGame(src);
    g.v.armsAt = 0.149; g.v.equipProg = 0.299;
    g.word('start-edge-300');
    g.at(100, () => { g.v.armsAt = 0.15; });
    g.at(200, () => { g.v.equipProg = 0.3; });
    g.run(320);
    const p = g.word('rows-edge-1'), A = col(p, 'arms-at'), E = col(p, 'equip-prog');
    check('steps: 0.149 to 0.15 (arms-at) and 0.299 to 0.3 (equip-prog) are each a new step: four rows', p.rows.length === 4 && p.rows[1][A] === 0.15 && p.rows[2][E] === 0.3, J(p.rows.map(x => [x[0], x[A], x[E]])));
    // within a step: no row
    const h = makeGame(src);
    h.v.armsAt = 0.101; h.v.equipProg = 0.51;
    h.word('start-in-300');
    h.at(100, () => { h.v.armsAt = 0.149; h.v.equipProg = 0.599; });
    h.run(320);
    const q = h.word('rows-in-1');
    check('steps: a move within a step gives no row (first and last only), the last row exact', q.rows.length === 2 && q.rows[1][A] === 0.149 && q.rows[1][E] === 0.599, J(q.rows.map(x => [x[0], x[A], x[E]])));
    // a new montage name within the same position step: a row (the name is not stepped)
    const k = makeGame(src);
    k.v.armsAt = 0.01;
    k.word('start-name-300');
    k.at(100, () => { k.v.armsMontage = 'AN_DualityPuck_Equip_1P_Montage'; k.v.armsAt = 0.02; });
    k.run(320);
    const n = k.word('rows-name-1');
    check('steps: a new montage at a position in the same step gives a row', n.rows.length === 3 && n.names[n.rows[1][col(n, 'arms-montage')]] === 'AN_DualityPuck_Equip_1P_Montage' && n.rows[1][A] === 0.02, J(n.rows.map(x => [x[0], x[A]])));
    // -1 (no montage) and a position: a row; a montage that ends (position to -1): a row
    const m = makeGame(src);
    m.v.armsMontage = null;
    m.word('start-none-300');
    m.at(100, () => { m.v.armsMontage = 'AN_DualityPuck_Equip_1P_Montage'; m.v.armsAt = 0; });
    m.at(200, () => { m.v.armsMontage = null; });
    m.run(320);
    const o = m.word('rows-none-1');
    check('steps: no montage (-1) to a montage at 0, and back: a row each', o.rows.length === 4 && o.rows[0][A] === -1 && o.rows[1][A] === 0 && o.rows[2][A] === -1, J(o.rows.map(x => [x[0], x[A]])));
    // a failed read (null) of a stepped column is a change of its own
    const f = makeGame(src);
    f.word('start-nul-300');
    f.at(100, () => { f.fail.add('equipProg'); });
    f.at(200, () => { f.fail.delete('equipProg'); });
    f.run(320);
    const fr = f.word('rows-nul-1');
    check('steps: a failed read of equip-prog (null) gives a row, and its return another', fr.rows.length === 4 && fr.rows[1][E] === null && fr.rows[2][E] === 1, J(fr.rows.map(x => [x[0], x[E]])));
    // (checker) the same from step 0 (0.05, null, 0.05): null is a step of its own, not step 0
    const z = makeGame(src);
    z.v.equipProg = 0.05;
    z.word('start-nulz-300');
    z.at(100, () => { z.fail.add('equipProg'); });
    z.at(200, () => { z.fail.delete('equipProg'); });
    z.run(320);
    const zr = z.word('rows-nulz-1');
    check('(checker) steps: from step 0 a failed read (null) gives a row, and its return another', zr.rows.length === 4 && zr.rows[1][E] === null && zr.rows[2][E] === 0.05, J(zr.rows.map(x => [x[0], x[E]])));
  });
  guard('(checker) key counters', () => {
    // a column not stepped that the criteria read (key-choices): its change alone gives a row at its next read
    const g = makeGame(src);
    let choices = 0;
    g.setKey({ report: () => ({ choices, pullout: { replays: 0, done: 0 } }) });
    g.word('start-kc-400');
    g.at(150, () => { choices = 1; });
    g.run(420);
    const p = g.word('rows-kc-1'), KC = col(p, 'key-choices');
    check('(checker) key-choices changing alone gives a row', p.rows.length === 3 && p.rows[0][KC] === 0 && p.rows[1][KC] === 1 && p.rows[1][0] >= 150 && p.rows[1][0] < 210, J(p.rows.map(x => [x[0], x[KC]])));
  });
  guard('steps count', () => {
    // a take-out as the stand-in plays it at 144 frames a second: the rows of 2,500 ms fit few pages
    const g = makeGame(src);
    g.v.armsAt = 0; g.v.equipProg = 0.012;
    g.word('start-cnt-2500');
    let k = 0;
    g.everyMs = () => { k++; g.v.armsAt = Math.round(((k % 1200) / 1000) * 1000) / 1000; if (k < 250) g.v.equipProg = Math.round(Math.min(1, 0.012 + k * 0.004) * 1000) / 1000; };
    g.run(2520);
    const pages = g.allPages('cnt');
    const rows = [].concat.apply([], pages.map(x => x.rows));
    check('steps: a montage playing for 2,500 ms gives a row about every 50 ms (not every frame)', rows.length >= 50 && rows.length <= 80 && pages.length <= 2, J([rows.length, pages.length]));
  });

  // 3. the press
  guard('press', () => {
    const g = makeGame(src);
    const r = g.word('start-press-1000-press-200');
    check('press: started, press-at 200, hold 80', r.started === true && r['press-at'] === 200 && r['hold-ms'] === 80, J(r));
    check('press: nothing sent at the start', g.inputs.length === 0);
    const startWall = g.wall;
    g.run(1050);
    const ins = g.inputs.map(x => [x.action, x.ev, x.wall - startWall]);
    check('press: exactly one down and one up of the puck action', J(ins.map(x => x.slice(0, 2))) === J([['DualityEquipment', 0], ['DualityEquipment', 1]]), J(ins));
    check('press: down at 200 ms, up 80 ms later', ins.length === 2 && ins[0][2] === 200 && ins[1][2] === 280, J(ins));
    const p = g.word('rows-press-1'), st = p['recording-state'];
    check('press: the summary has down and up with ms and frames', st['press-state'] === 'up' && st['press-down-ms'] === 200 && st['press-up-ms'] === 280 &&
      st['press-held-ms'] === 80 && st['press-down-frame'] === g.inputs[0].frame && st['press-up-frame'] === g.inputs[1].frame && st['press-refused'] === null, J(st));
    const C = col(p, 'test-press'), H = col(p, 'puck-held');
    const on = p.rows.filter(x => x[C] === 1);
    check('press: test-press 1 from the first look at or after the down to the up', on.length === 1 && on[0][0] >= 200 && on[0][0] < 208, J(on));
    const off = p.rows.find(x => x[0] > on[0][0] && x[C] === 0);
    check('press: test-press back to 0 at the first look after the up', !!off && off[0] >= 280 && off[0] < 288, J(off));
    check('press: puck-held follows the press', p.rows.some(x => x[H] === 1) && p.rows[p.rows.length - 1][H] === 0);
    check('press: the game left unchanged (no call but the press)', g.mutations.length === 0, J(g.mutations));
  });

  // 4. refusals
  guard('refusals', () => {
    const cases = [
      ['no test input', { noInput: true }, 'start-a-1000-press-100', g => {}, /test input/],
      ['a key down at the start', {}, 'start-a-1000-press-100', g => { g.keysDown.add('W'); }, /key is down/],
      ['a mouse button down at the start', {}, 'start-a-1000-press-100', g => { g.keysDown.add('RightMouseButton'); }, /key is down/],
      ['more than 8000 ms', {}, 'start-a-8001', g => {}, /length/],
      ['0 ms', {}, 'start-a-0', g => {}, /length/],
      ['the press ends after the recording', {}, 'start-a-1000-press-920', g => {}, /press and its hold/]
    ];
    for (const [name, opt, w, prep, why] of cases) {
      const g = makeGame(src, opt); prep(g);
      const r = g.word(w);
      check('refused: ' + name, r.started === false && why.test(r.refused || '') && g.timers.size === 0 && g.inputs.length === 0 && !g.rec('a'), J(r));
    }
    {
      const g = makeGame(src);
      const r = g.word('start-a-8000');
      check('8000 ms is allowed', r.started === true, J(r));
      const r2 = g.word('start-b-100');
      check('refused: a second recording while one runs', r2.started === false && /running/.test(r2.refused) && g.timers.size === 1 && !g.rec('b'), J(r2));
      g.run(8010);
      const r3 = g.word('start-a-100');
      check('refused: a label already recorded', r3.started === false && /already/.test(r3.refused) && g.timers.size === 0, J(r3));
      const r4 = g.word('start-Bad-100');
      check('a label with capitals is not a start word', r4.error === 'ERROR: unknown word' && g.timers.size === 0, J(r4));
      check('the press just fits (at + 80 < ms)', g.word('start-c-1000-press-919').started === true);
    }
    {
      // A key down at the press itself: nothing sent, the refusal recorded, the recording goes on.
      const g = makeGame(src);
      g.word('start-k-600-press-100');
      g.at(50, () => g.keysDown.add('LeftShift'));
      g.run(620);
      const st = g.word('rows-k-1')['recording-state'];
      check('a key down at the press: nothing sent, refused recorded, the recording ends by itself', g.inputs.length === 0 && st['press-state'] === 'refused' &&
        /key is down/.test(st['press-refused']) && st.why === 'finished', J(st));
    }
    {
      const g = makeGame(src, { netMode: 1 });
      const r = g.word('start-a-100');
      check('refused: not the standalone range', /standalone/.test(r.refused || '') && g.timers.size === 0, J(r));
    }
  });

  // 5. ends by itself; nothing after
  guard('end', () => {
    const g = makeGame(src);
    g.word('start-e-250');
    g.run(249);
    check('end: still running at 249 ms', g.rec('e').running === true && g.timers.size === 1);
    g.run(1);
    const rows = g.rec('e').rows.length;
    check('end: ended at 250 ms, finished, no timer', g.rec('e').running === false && g.rec('e').why === 'finished' && g.timers.size === 0, J([g.rec('e').why, g.timers.size]));
    g.v.next = 2; g.run(300);
    check('end: no row after the end', g.rec('e').rows.length === rows);
    check('end: the last row is the last look, at 250 ms', g.rec('e').rows[rows - 1][0] === 250);
    check('end: no engine object kept once ended', g.rec('e').puck === null && g.rec('e').arcs === null);
  });

  // 6. pages: worst case (one frame per ms, 8000 ms, names past the table, every read failing for 4000 ms, the row bound)
  guard('pages', () => {
    // Engine frame numbers of seven digits, and a release that fails (its message is kept in the summary).
    const g = makeGame(src, { period: 1, frame0: 9000000, releaseThrows: true });
    const L = 'longlabelabcdefghijklmn';
    g.word('start-' + L + '-8000-press-7500');
    const FAIL = ['frame', 'states', 'next', 'hand', 'pending', 'pendingPrimary', 'arms', 'body', 'held', 'redeployState', 'puckState', 'equipProg', 'been',
      'abilityActive', 'throwActive', 'throwState', 'itemMesh', 'arcs'];
    let k = 0;
    g.everyMs = () => {
      k++;
      g.v.armsAt = (k % 997) / 1000 + 1000;
      g.v.puckState = 1000000 + k;
      if (k % 100 === 0) g.v.throwState = 'State_with_a_very_long_name_that_goes_past_the_table_' + k;
      if (k === 3001) for (const n of FAIL) g.fail.add(n);
      if (k === 7001) g.fail.clear();
    };
    g.setKey({ report: () => { g.reportCalls++; if (k > 3000 && k <= 7000) throw Error('report refused'); return { choices: 123456, pullout: { replays: 99999, done: 99999 } }; } });
    g.run(2000);
    const early = g.allPages(L);
    g.run(6100);
    const pages = g.allPages(L);
    const rec = g.rec(L);
    const raws = g.raws.slice(-pages.length);
    const biggest = Math.max.apply(null, raws.map(s => Buffer.byteLength(s)));
    check('pages: every page reply under 7,000 bytes (worst case)', raws.every(s => Buffer.byteLength(s) < 7000), biggest);
    const T = pages[0].columns.indexOf('throw-state');
    check('pages: the names table is full (32), the overflow counted and shown as -2', pages[0].names.length === 32 && pages[0]['recording-state']['names-overflow'] > 0 &&
      rec.rows.some(r => r[T] === -2), pages[0].names.length);
    check('pages: long names kept apart (head and tail)', new Set(pages[0].names).size === 32 && pages[0].names.every(n => n.length <= 48), J(pages[0].names.slice(-3)));
    const joined = [].concat.apply([], pages.map(p => p.rows));
    check('pages: together every row once, in order, as kept', J(joined) === J(rec.rows) && joined.length === pages[0]['rows-total'] && pages.length > 3, J([joined.length, rec.rows.length, pages.length]));
    check('pages: each page says its number and the count', pages.every((p, i) => p.page === i + 1 && p.pages === pages.length));
    check('pages: the pages already full while running are the same after the end', early.length > 3 && early.slice(0, -1).every((p, i) => J(p.rows) === J(pages[i].rows)), early.length);
    check('pages: at the row bound the last look still ends the list', rec.rows.length === 4000 && rec.rows[3999][0] === 8000 && pages[0]['recording-state']['rows-dropped'] > 0, J([rec.rows.length, rec.rows[3999][0]]));
    const beyond = g.word('rows-' + L + '-' + (pages.length + 1));
    check('pages: a page past the last has no rows and the count', Array.isArray(beyond.rows) && beyond.rows.length === 0 && beyond.pages === pages.length, J(beyond).slice(0, 200));
    check('pages: no page reply is the bound error', pages.every(p => !p.error));
    console.log('  (largest page reply in the worst case: ' + biggest + ' bytes; rows ' + rec.rows.length + ', pages ' + pages.length + ')');
    const st = pages[pages.length - 1]['recording-state'], E = st['errors-by-column'], C = n => pages[0].columns.indexOf(n);
    const failedCols = pages[0].columns.filter(c => c !== 'ms' && c !== 'test-press' && !/^key-/.test(c));
    check('errors: every column counted at each of the 4000 looks while it failed', failedCols.every(c => E[C(c)] === 4000), J(E));
    check('errors: the key step counted only when its report was read (every 50 ms)', ['key-choices', 'key-replays', 'key-done'].every(c => E[C(c)] >= 79 && E[C(c)] <= 81), J(E.slice(-4)));
    check('errors: ms and test-press never fail', E[0] === 0 && E[C('test-press')] === 0);
    check('pages: the press made at 7500 ms in the worst case, its failed release kept', st['press-down-ms'] === 7500 && st['press-up-ms'] === 7580 && /ERROR: .*release refused/.test(st['release-failed']), J(st));
    check('pages: the key step report read at most every 50 ms', g.reportCalls <= Math.ceil(8000 / 50) + 2, g.reportCalls);
  });

  // 7. errors per column, one at a time, with null in the rows
  const failing = [['hand', ['hand-item', 'hand-slot']], ['pending', ['pending-item']], ['pendingPrimary', ['pending-primary']], ['puckState', ['puck-state']],
    ['equipProg', ['equip-prog']], ['been', ['been-equipped']], ['abilityActive', ['ability-active']], ['throwActive', ['throw-active']], ['throwState', ['throw-state']],
    ['redeployState', ['redeploy-state']], ['arms', ['arms-montage', 'arms-at', 'arms-section']], ['armsAt', ['arms-at']], ['armsSection', ['arms-section']],
    ['body', ['body-montage']], ['itemMesh', ['item-montage']], ['arcs', ['arcs-active']], ['held', ['puck-held']], ['next', ['next-index']]];
  for (const [read, cols] of failing) guard('errors ' + read, () => {
    const g = makeGame(src);
    g.word('start-x-400');
    let reads0 = 0, reads1 = 0;
    g.at(100, () => { g.fail.add(read); reads0 = g.pawnReads; });
    g.at(200, () => { g.fail.delete(read); reads1 = g.pawnReads; });
    g.run(420);
    const p = g.word('rows-x-1'), E = p['recording-state']['errors-by-column'];
    const looks = reads1 - reads0;
    const bad = p.columns.filter((c, i) => E[i] !== 0);
    check('errors ' + read + ': counted on ' + J(cols) + ' only, once per look while failing', J(bad) === J(cols) && cols.every(c => E[col(p, c)] === looks) && looks > 10, J([bad, cols.map(c => E[col(p, c)]), looks]));
    const nullRow = p.rows.find(r => r[0] >= 100 && r[0] < 200);
    check('errors ' + read + ': null in the rows while failing, values again after', !!nullRow && cols.every(c => nullRow[col(p, c)] === null) &&
      cols.every(c => p.rows[p.rows.length - 1][col(p, c)] !== null), J(nullRow));
  });
  guard('errors: a member that gives no value', () => {
    const g = makeGame(src);
    g.undef.add('pendingPrimary');
    g.word('start-u-100'); g.run(110);
    const p = g.word('rows-u-1'), i = col(p, 'pending-primary');
    check('no value: null and counted', p.rows[0][i] === null && p['recording-state']['errors-by-column'][i] === p['recording-state']['look-count'], J(p['recording-state']));
  });

  // 8. the key step's counters
  guard('key step', () => {
    let g = makeGame(src);
    g.word('start-n-200'); g.run(210);
    let p = g.word('rows-n-1'), st = p['recording-state'];
    check('key step absent: null, no error, said', p.rows[0][col(p, 'key-choices')] === null && st['errors-by-column'][col(p, 'key-choices')] === 0 && st['key-step-present'] === false, J(st));
    g = makeGame(src);
    g.setKey({ report: () => { g.reportCalls++; return { choices: 2 }; } });
    g.word('start-v-300'); g.run(310);
    p = g.word('rows-v-1'); st = p['recording-state'];
    check('version 1 (no pullout): choices read, replays and done null, no error', p.rows[0][col(p, 'key-choices')] === 2 && p.rows[0][col(p, 'key-replays')] === null &&
      p.rows[0][col(p, 'key-done')] === null && st['errors-by-column'].every(x => x === 0), J(p.rows[0]));
    g = makeGame(src);
    let rep = { choices: 3, pullout: { mode: 'holster', counts: { replays: 1, done: 0 } } };
    g.setKey({ report: () => { g.reportCalls++; return rep; } });
    g.word('start-w-400');
    let changedWall = null;
    g.at(100, () => { rep = { choices: 4, pullout: { counts: { replays: 2, done: 1 } } }; changedWall = g.wall; });
    g.at(250, () => { rep = { choices: 4, pullout: { replays: 2, done: 2 } }; });
    g.run(410);
    p = g.word('rows-w-1');
    const C = col(p, 'key-choices');
    check('counts under pullout.counts or pullout itself', p.rows[0][C] === 3 && p.rows[0][C + 1] === 1 && p.rows[0][C + 2] === 0 &&
      p.rows.some(r => r[C] === 4 && r[C + 1] === 2 && r[C + 2] === 1) && p.rows[p.rows.length - 1][C + 2] === 2, J(p.rows.map(r => r.slice(C, C + 3))));
    const seen = p.rows.find(r => r[C] === 4);
    check('a counter change appears within 50 ms and a frame', !!seen && seen[0] - 100 <= 57 && seen[0] >= 100, J(seen && seen[0]));
    check('report() read at most every 50 ms', g.reportCalls <= Math.ceil(400 / 50) + 2, g.reportCalls);
  });

  // 9. several recordings by label, state, halt
  guard('recordings', () => {
    const g = makeGame(src);
    g.word('start-a-200'); g.run(210);
    g.v.hand = 'puck'; g.v.throwState = 'Equipping';
    g.word('start-b-200'); g.at(100, () => { g.v.throwState = 'Targeting'; }); g.run(210);
    const a = g.word('rows-a-1'), b = g.word('rows-b-1');
    check('two recordings: each its own rows and names', a['recording-label'] === 'a' && b['recording-label'] === 'b' && a.rows.length === 2 && b.rows.length === 3 &&
      a.names.indexOf('Equipping') < 0 && b.names.indexOf('Equipping') >= 0, J([a.names, b.names]));
    const s = g.word('state');
    check('state: both listed with rows, ended and why', s['recording-list'].length === 2 && s['recording-list'][0]['recording-label'] === 'a' &&
      s['recording-list'][1]['rows-kept'] === 3 && s['recording-list'].every(x => x.running === false && x.why === 'finished') && s.running === null, J(s));
    check('state: is the default word', g.word('').running === null && Array.isArray(g.replies[g.replies.length - 1]['recording-list']));
    const z = g.word('rows-zzz-1');
    check('rows of an unknown label: an error and the labels', /no recording/.test(z.error || '') && J(z['recording-labels']) === J(['a', 'b']), J(z));
    // halt with the press down
    g.word('start-h-2000-press-100');
    g.run(150);
    check('halt: the press is down before', g.inputHeld === true);
    const h = g.word('halt');
    check('halt: ended now, the press released, no timer', h.halted === true && h['recording-state'].why === 'halted' && h['recording-state'].running === false &&
      g.inputHeld === false && g.inputs.length === 2 && g.inputs[1].ev === 1 && g.timers.size === 0, J(h));
    check('halt: the last look kept', g.rec('h').rows[g.rec('h').rows.length - 1][0] === 150, J(g.rec('h').rows.map(r => r[0])));
    check('halt with nothing running: halted false', g.word('halt').halted === false);
    check('halt before a press: the press never sent', (() => { g.word('start-hh-2000-press-500'); g.run(100); g.word('halt'); return g.inputs.length === 2 && g.rec('hh').press.state === 'not-reached'; })());
    // controller change: ends without a last look on the gone world
    g.word('start-c-1000'); g.at(100, () => { g.currentPc = {}; }); g.run(200);
    const c = g.rec('c');
    check('controller changed: ended, no timer, no row after it', c.running === false && c.why === 'controller-changed' && g.timers.size === 0 && c.rows[c.rows.length - 1][0] < 100, J([c.why, c.rows.map(r => r[0])]));
    g.currentPc = g.pc;
    // a new world: an earlier probe object of another controller is replaced
    const pc2 = Object.assign({}, g.pc, { toString: () => '[BP_SpectreShootingRangeController_C_2 x]' });
    g.ctx.LocalRangeController = pc2; g.currentPc = pc2;
    const st2 = g.word('state');
    check('a new range: the probe starts afresh', st2['recordings-kept'] === 0, J(st2));
    check('recordings: the game left unchanged', g.mutations.length === 0, J(g.mutations));
  });

  // 10. the store: 50 recordings keep the newest 48; state stays under the bound
  guard('store', () => {
    const g = makeGame(src);
    for (let i = 0; i < 50; i++) { g.fail.add('pendingPrimary'); g.word('start-r' + i + '-20'); g.run(25); }
    const s = g.word('state'), raw = g.lastRaw;
    check('store: 48 kept, 2 dropped, the oldest', s['recordings-kept'] === 48 && s['recordings-dropped'] === 2 && !g.rec('r0') && !g.rec('r1') && !!g.rec('r2') && !!g.rec('r49'), J([s['recordings-kept'], s['recordings-dropped']]));
    check('store: the state reply under 7,000 bytes, the oldest omitted and counted', Buffer.byteLength(raw) < 7000 && s['recording-list'].length + s['recordings-omitted'] === 48 &&
      s['recording-list'][s['recording-list'].length - 1]['recording-label'] === 'r49' && s['recording-list'][0]['column-errors']['pending-primary'] > 0, J([Buffer.byteLength(raw), s['recordings-omitted']]));
  });

  // 11. the arcs: only the puck's own effect, relisted when the item comes into the hand
  guard('arcs', () => {
    const g = makeGame(src);
    g.v.arcs = [false, false]; g.v.pathArc = true;
    g.word('start-arc-300');
    g.at(100, () => { g.v.hand = 'puck'; g.v.arcs = [true, false]; });
    g.run(310);
    const p = g.word('rows-arc-1'), A = col(p, 'arcs-active');
    check('arcs: 0 with only another asset active, then 1', p.rows[0][A] === 0 && p.rows.some(r => r[A] === 1), J(p.rows.map(r => r[A])));
    check('arcs: the components listed again when the puck came into the hand, not every look', g.compLists === 2, g.compLists);
  });

  // 12. every label of every reply
  guard('labels', () => {
    const ALLOWED = ['word', 'probe', 'version', 'error', 'refused', 'started', 'rows', 'page', 'pages', 'columns', 'names', 'running', 'why', 'halted'];
    const g = makeGame(src);
    g.setKey({ report: () => ({ choices: 1, pullout: { replays: 1, done: 1 } }) });
    g.word('start-l-300-press-100'); g.run(150); g.word('state'); g.word('rows-l-1'); g.word('halt'); g.word('halt'); g.word('start-l-100'); g.word('rows-q-1'); g.word('nonsense');
    const labels = new Set();
    const walk = o => { if (Array.isArray(o)) { o.forEach(walk); return; } if (o && typeof o === 'object') for (const k of Object.keys(o)) { labels.add(k); walk(o[k]); } };
    for (const r of g.replies.concat(allReplies)) walk(r);
    const badLabels = Array.from(labels).filter(k => !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(k) && ALLOWED.indexOf(k) < 0);
    check('labels: every reply label hyphenated or a word earlier replies used in the game', badLabels.length === 0 && labels.size > 30, J(badLabels));
    check('labels: an unknown word is an error', g.replies[g.replies.length - 1].error === 'ERROR: unknown word');
  });
  return { passed, failed };
}

const FAULTS = [
  ['a row at every look', "if(kind==='first'||kind==='last'||key!==rec.lastKey)keep(rec,row,kind);", "keep(rec,row,kind);"],
  ['no first look at the start', "look(rec,'first',0,frameNow());", ""],
  ['no row at the last look', "if(kind==='first'||kind==='last'||key", "if(kind==='first'||key"],
  ['a change of body-index not seen', "JSON.stringify(cmp.slice(2))", "JSON.stringify(cmp.slice(3))"],
  // (W1) the steps
  ['(W1) no steps: a row at every frame while a montage plays', "for(const [i,k] of STEPPED)cmp[i]=stepOf(cmp[i],k);", ""],
  ['(W1) the position in steps of 0.5 s', "const STEP_OF={'arms-at':50,'equip-prog':100};", "const STEP_OF={'arms-at':500,'equip-prog':100};"],
  ['(W1) the progress not stepped', "const STEP_OF={'arms-at':50,'equip-prog':100};", "const STEP_OF={'arms-at':50};"],
  ['(W1) the rows hold the steps, not the exact values', "for(const [i,k] of STEPPED)cmp[i]=stepOf(cmp[i],k);", "for(const [i,k] of STEPPED){cmp[i]=stepOf(cmp[i],k);if(typeof row[i]==='number'&&row[i]>=0)row[i]=cmp[i]*k/1000;}"],
  ['(W1) the step by a float division (0.15 / 0.05 is below 3)', "Math.floor(Math.round(v*1000)/k)", "Math.floor(v/(k/1000))"],
  ['(W1) the montage name stepped away with the position', "const STEPPED=Object.keys(STEP_OF).map(c=>[COL[c],STEP_OF[c]]);", "const STEPPED=Object.keys(STEP_OF).map(c=>[COL[c],STEP_OF[c]]).concat([[COL['arms-montage'],1e9]]);"],
  ['(W1) another column stepped too (throw-state)', "const STEPPED=Object.keys(STEP_OF).map(c=>[COL[c],STEP_OF[c]]);", "const STEPPED=Object.keys(STEP_OF).map(c=>[COL[c],STEP_OF[c]]).concat([[COL['throw-state'],1e9]]);"],
  ['(W1) the steps not said', "'asked-ms':ms,'press-at':at,'hold-ms':at===null?null:HOLD_MS,'change-steps':STEPS_SAID,", "'asked-ms':ms,'press-at':at,'hold-ms':at===null?null:HOLD_MS,"],
  ['(W1) the start wall time not said', "'began-wall-ms':rec.began,", ""],
  ['the press held 40 ms', "HOLD_MS=80", "HOLD_MS=40"],
  ['the press made at 205 ms instead of at its time', "if(p.state==='waiting'&&t>=p.at){", "if(p.state==='waiting'&&t>=p.at+5){"],
  ['no refusal for a key down at the press', "else if(keyDown())why='a key is down';", ""],
  ['no refusal for a key down at the start', "if(keyDown())return {started:false,refused:'a key is down'};", ""],
  ['no refusal without the test input', "if(typeof input!=='function')return {started:false,refused:'engine test input unavailable'};", ""],
  ['the timer kept after the end', "if(self.current===rec)self.current=null;\n   if(self.timer!==null){try{clearInterval(self.timer);}catch(e){}self.timer=null;}", "if(self.current===rec)self.current=null;"],
  ['never ends by itself', "if(t>=rec.asked){end(rec,'finished',true);return;}", ""],
  ['a page budget past the bound', "ROWS_BUDGET=3900", "ROWS_BUDGET=9000"],
  ['a row lost at a page boundary', "if(used+b>ROWS_BUDGET&&cur.length){list.push(cur);cur=[];used=0;}", "if(used+b>ROWS_BUDGET&&cur.length){list.push(cur);cur=[];used=0;continue;}"],
  ['more than one look per frame', "if(f!==null&&f===rec.lastFrame)return;", ""],
  ['read errors not counted', "catch(e){rec.colErrors[i]++;row[i]=null;}", "catch(e){row[i]=null;}"],
  ['the key step read at every look', "COUNTER_MS=50", "COUNTER_MS=0"],
  ['halt leaves the press down', "if(rec.press.state==='down')release(rec,t);", ""],
  ['a label recorded twice', "if(self.list.some(r=>r.name===name))return", "if(false)return"],
  ['two recordings at once', "if(self.current&&self.current.running)return", "if(false)return"],
  ['no bound on the length', "MAX_MS=8000", "MAX_MS=80000"],
  ['the press may outlast the recording', "at+HOLD_MS<ms", "at<ms"],
  ['arcs of any asset counted', "filter(c=>!!c&&assetOf(c)===ARCS_ASSET)", "filter(c=>!!c)"],
  ['the arcs listed at every look', "if(!A||A.item!==item||cameIntoHand||", "if(true||"],
  ['a reply label not hyphenated', "'rows-total':rec.rows.length", "rowsTotal:rec.rows.length"],
  ['the next body read as the body in control', "const nx=need(ps).GetNextUncontrolledAvatar();", "const nx=need(pawn);"],
  ['the word not cleared', "global.scriptStageWord='';", ""],
  ['the counts under pullout.counts not read', "return a!==null?a:(cs?n(cs[k]):null);", "return a;"],
  ['no room made: the store grows', "while(self.list.length>=MAX_RECORDINGS||", "while(false&&"],
  ['state not kept under the bound', "STATE_BOUND=6900", "STATE_BOUND=69000"],
  ['a controller change not noticed', "if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc){end(rec,'controller-changed',false);return;}", ""],
  ['a missing key step counted as an error', "if(!step||typeof step.report!=='function'){K.values=[null,null,null];K.present=false;return K.values;}", "if(!step||typeof step.report!=='function'){K.values=[null,null,null];K.present=false;K.failed=true;return K.values;}"],
  ['a member with no value taken as none', "const v=some(need(pawn).PendingPrimaryItem);", "const v=need(pawn).PendingPrimaryItem||null;"]
];

const main = checks(SRC);
for (const f of main.failed) console.log('FAIL ' + f);
let caught = 0, placed = 0;
for (const [name, from, to] of FAULTS) {
  if (SRC.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  placed++;
  const r = checks(SRC.replace(from, () => to));
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 120)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const ok = !main.failed.length && caught === FAULTS.length && placed === FAULTS.length;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught' + (ok ? '' : ' -- NOT CLEAN'));
process.exit(ok ? 0 : 1);
