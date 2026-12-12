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
// Version 3 (stage 12, D2): up to three presses in one recording; section 13 checks the word's rules and refusals, the
// presses in order with their holds, a refusal at a press's own moment, the 'presses' array (with two or three presses
// only), the single-press and no-press replies in version 2's shape (keys and order) but for the version number.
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
  const UNiagaraComponent = { kind: 'niagara' }, UMeshComponent = { kind: 'mesh' };
  // (F1) the puck's mesh: one component with two slots (the top half, the other half). Slot 0 holds the game's constant
  // instance (g.v.paint.slot 'const') or a dynamic instance whose entries follow g.v.paint: tex 'g' (the game's BCL), a body
  // 0 to 2 (that body's transient picture), 'x' (a transient texture nobody named), 'o2' (the other half's game texture),
  // 'none' (no entry); light 'none' (no own entry), a body 0 to 2 (its hue at 10), 'parent' (the parents' value), 'odd'.
  // Every property read of a material, a component or a texture is logged (g.matReads, unless g.quiet), every property
  // set too (g.matSets); every Set*, Create* or other changing routine is logged in g.mutations.
  g.matReads = []; g.matSets = []; g.paintReports = 0; g.paintActiveCalls = 0;
  g.v.paint = { slot: 'const', tex: 'g', light: 'none' };
  const watched = (label, o) => new Proxy(o, {
    get(t, k) { if (typeof k === 'string' && k !== 'toString' && !g.quiet) g.matReads.push(label + '.' + k); return t[k]; },
    set(t, k, v) { g.matSets.push(label + '.' + String(k)); t[k] = v; return true; } });
  const fname = n => ({ toString: () => n });
  const entry = (n, v) => ({ ParameterInfo: { Name: fname(n) }, ParameterValue: v });
  const TEX = { bcl: watched('tex', { path: '/Game/Gameplay/Duality/Base/Textures/T_DualityPuck_BCL.T_DualityPuck_BCL' }),
    bcl02: watched('tex', { path: '/Game/Gameplay/Duality/Base/Textures/T_DualityPuck_BCL_02.T_DualityPuck_BCL_02' }),
    pics: [0, 1, 2].map(k => watched('tex', { path: '/Engine/Transient.Texture2D_' + (40 + k) })), x: watched('tex', { path: '/Engine/Transient.Texture2D_49' }) };
  const HUE10 = [[10, 9.911, 0.018], [0, 5.57, 10], [10, 0.018, 0]], GAME_LIGHT = { R: 0.5, G: 3.313, B: 10, A: 1 };
  const changers = { SetTextureParameterValue: mutate('SetTextureParameterValue'), SetVectorParameterValue: mutate('SetVectorParameterValue'),
    SetScalarParameterValue: mutate('SetScalarParameterValue'), K2_CopyMaterialInstanceParameters: mutate('K2_CopyMaterialInstanceParameters'),
    ClearParameterValues: mutate('ClearParameterValues') };
  const master = watched('master', { Parent: null, TextureParameterValues: [], VectorParameterValues: [] });
  const weapon = watched('weapon', { Parent: master, TextureParameterValues: [], VectorParameterValues: [] });
  const constant = (label, tex) => watched(label, Object.assign({ Parent: weapon,
    get TextureParameterValues() { return rd('texParams', () => [entry('Base Color + Linework', tex)]); },
    get VectorParameterValues() { return rd('vecParams', () => []); },
    K2_GetVectorParameterValue: n => rd('parentLight', () => (String(n) === 'Emissive Color' ? GAME_LIGHT : null)) }, changers));
  const constTop = constant('const-top', TEX.bcl), constOther = constant('const-other', TEX.bcl02);
  const dynTop = watched('dyn-top', Object.assign({ Parent: constTop,
    get TextureParameterValues() { return rd('texParams', () => { const p = g.v.paint.tex; const t = p === 'none' ? null : p === 'g' ? TEX.bcl : p === 'x' ? TEX.x : p === 'o2' ? TEX.bcl02 : TEX.pics[p]; return t ? [entry('Base Color + Linework', t)] : []; }); },
    get VectorParameterValues() { return rd('vecParams', () => { const l = g.v.paint.light; if (l === 'none') return []; const v = l === 'parent' ? Object.assign({}, GAME_LIGHT) : l === 'odd' ? { R: 7, G: 7, B: 7, A: 1 } : { R: HUE10[l][0], G: HUE10[l][1], B: HUE10[l][2], A: 1 }; return [entry('Emissive Color', v)]; }); },
    K2_GetVectorParameterValue: mutate('K2_GetVectorParameterValue on the instance') }, changers));
  // (checker g) g.v.threeSlots: a third slot holding another constant instance of the top half (the game's picture).
  const constTop2 = constant('const-top2', TEX.bcl);
  const meshOf = (label, top, other) => watched(label, { GetNumMaterials: () => rd('numMats', () => (g.v.threeSlots ? 3 : 2)),
    GetMaterial: k => rd('getMaterial', () => (k === 0 ? top() : k === 1 ? other : k === 2 && g.v.threeSlots ? constTop2 : null)),
    SetMaterial: mutate('SetMaterial'), CreateDynamicMaterialInstance: mutate('CreateDynamicMaterialInstance'), CreateAndSetMaterialInstanceDynamic: mutate('CreateAndSetMaterialInstanceDynamic'),
    SetTextureForceResidentFlag: mutate('SetTextureForceResidentFlag'), toString: () => '[ItemMesh - <<USkeletalMeshComponent>>]' });
  g.meshLists = 0;
  const mkBody = i => {
    const machine = { IsActive: () => rd('throwActive', () => g.v.throwActive), GetCurrentStateName: () => rd('throwState', () => ({ toString: () => g.v.throwState })),
      TransitionTo: mutate('TransitionTo'), ActivateStateMachine: mutate('ActivateStateMachine') };
    const ability = { get bIsActive() { return rd('abilityActive', () => g.v.abilityActive); }, ThrowSM: machine, K2_CancelAbility: mutate('K2_CancelAbility') };
    const itemAnim = anim('item');
    const comps = [niagara('NS_Duality_Recall_Puck', 0), niagara('NS_Duality_Recall_Path', 0), niagara('NS_Duality_Recall_Puck', 1)];
    const puck = { body: i, GetSlot: () => rd('slot', () => 32), GetCurrentState: () => rd('puckState', () => g.v.puckState),
      GetItemEquipProgress: () => rd('equipProg', () => g.v.equipProg), HasItemBeenEquipped: () => rd('been', () => g.v.been),
      GetPrimaryAbilityInstance: () => rd('ability', () => ability), GetItemMesh: () => rd('itemMesh', () => ({ GetAnimInstance: () => (g.v.itemMeshAnim ? itemAnim : null) })),
      K2_GetComponentsByClass: cls => (cls === UMeshComponent ? rd('meshComps', () => { g.meshLists++; return [puckMesh]; })
        : rd('comps', () => { g.compLists = (g.compLists || 0) + 1; return cls === UNiagaraComponent ? comps.slice() : []; })),
      SetHasBeenEquipped: mutate('SetHasBeenEquipped'), toString: () => '[BP_RedeployThrow_Equipment_C_21474' + i + ' x]' };
    const puckMesh = meshOf('puck-mesh', () => (g.v.paint.slot === 'const' ? constTop : dynTop), constOther);
    const gunMesh = meshOf('gun-mesh', () => constTop, constOther);
    const gun = { GetSlot: () => rd('slot', () => 2), toString: () => '[BP_Pistol_SemiAuto_C_21474' + i + ' x]', K2_GetComponentsByClass: cls => (cls === UMeshComponent ? [gunMesh] : []) };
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
    UNiagaraComponent, UMeshComponent,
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
  // (F1) the paint step's stand-in: absent unless set. g.v.paintActive, g.v.loaded (per body), g.v.lightTop, g.v.readsBack,
  // g.v.reportShows (what its slot row says it shows; default: the body of g.v.paint.tex) are read at each call.
  const BODY = ['alpha', 'beta', 'omega'];
  g.v.paintActive = true; g.v.loaded = [true, true, true]; g.v.lightTop = 'emissive'; g.v.readsBack = true; g.v.reportShows = undefined;
  g.setPaint = on => { ctx.threeBodyPuckPaint = on ? { version: 4,
    isActive: () => { g.paintActiveCalls++; return rd('paintActive', () => g.v.paintActive); },
    report: () => { g.paintReports++; return rd('paintReport', () => {
      const p = g.v.paint, shows = g.v.reportShows !== undefined ? g.v.reportShows : (typeof p.tex === 'number' ? BODY[p.tex] : 'game');
      return { step: 'three-body-puck-paint', version: 4, active: g.v.paintActive, light: { mode: 'emissive-top', top: g.v.lightTop, other: '' },
        bodies: { alpha: { pictures: [{ texture: 'T_DualityPuck_BCL', loaded: g.v.loaded[0], held: true }] }, beta: { pictures: [{ texture: 'T_DualityPuck_BCL', loaded: g.v.loaded[1], held: true }] },
          omega: { pictures: [{ texture: 'T_DualityPuck_BCL', loaded: g.v.loaded[2], held: true }] } },
        slots: [{ part: 'hand', slot: 0, component: '[ItemMesh - <<USkeletalMeshComponent>>]', texture: 'T_DualityPuck_BCL', shows, paint: shows !== 'game', 'reads-back': g.v.readsBack, 'in-slot': true, 'not-taken': false },
          { part: 'hand', slot: 1, component: '[ItemMesh - <<USkeletalMeshComponent>>]', texture: 'T_DualityPuck_BCL_02', shows: 'game', paint: false, 'reads-back': true, 'in-slot': true, 'not-taken': false }]
          .concat(g.v.extraSlots || []) };
    }); },
    setLight: mutate('paint setLight'), dispose: mutate('paint dispose') } : undefined; };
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

// ---- (stage 12, F1) the stand-in runs whose replies must be version 3's of before: see section 14
const crypto = require('crypto');
const GOLDEN = { plain: '6a119da86cebf6bd', painted: '98d4d9ad6d24470f' };
function goldenRuns(src) {
  const sha = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
  const step = (v, k) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(Math.round(v * 1000) / k) : v);
  // A reply without what F1 added: the two columns, their errors-by-column entries, 'pic-reads', their column errors;
  // with 'loose' (the paint changing) also the row counts, which grow by the rows kept for the paint columns.
  const strip = (r, loose) => {
    const o = JSON.parse(JSON.stringify(r));
    const walk = x => {
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x.columns)) x.columns = x.columns.filter(c => c !== 'paint-pic' && c !== 'paint-want');
      if (Array.isArray(x['errors-by-column'])) x['errors-by-column'] = x['errors-by-column'].slice(0, 26);
      if (x['column-errors'] && typeof x['column-errors'] === 'object') { delete x['column-errors']['paint-pic']; delete x['column-errors']['paint-want']; }
      delete x['pic-reads'];
      if (loose) { delete x['rows-kept']; delete x['rows-total']; }
      for (const k of Object.keys(x)) walk(x[k]);
    };
    walk(o);
    return o;
  };
  // A recording's rows of all its pages joined (the pages differ in length with the two columns), cut to 26 columns;
  // with 'drop', the rows kept only because the paint columns changed taken out (their 26 columns as the row before).
  const recording = (g, lab, drop) => {
    const pages = g.allPages(lab), last = pages[pages.length - 1];
    let rows = [].concat.apply([], pages.map(x => x.rows)).map(r => r.slice(0, 26));
    let extra = 0;
    if (drop) {
      const key = r => JSON.stringify(r.slice(2).map((v, i) => (i + 2 === 16 ? step(v, 50) : i + 2 === 9 ? step(v, 100) : v)));
      const out = [];
      rows.forEach((r, i) => { if (i > 0 && i < rows.length - 1 && key(r) === key(out[out.length - 1])) { extra++; return; } out.push(r); });
      rows = out;
    }
    return { rows, names: last.names, state: strip(last['recording-state'], drop), columns: strip({ columns: last.columns }).columns, extra };
  };
  const scene = (paint) => {
    const g = makeGame(src);
    if (paint) g.setPaint(true);
    let ch = 0;
    g.setKey({ report: () => ({ choices: ch, pullout: { replays: ch, done: ch } }) });
    g.v.hand = 'puck'; g.v.armsAt = 0; g.v.equipProg = 1;
    if (paint) g.v.paint = { slot: 'const', tex: 'g', light: 'none' };
    const out = [strip(g.word('start-gp-1500-press-300'), paint)];
    g.everyMs = () => {
      if (g.v.hand === 'puck' && g.v.equipProg < 1) g.v.equipProg = Math.min(1, Math.round((g.v.equipProg + 0.004) * 1000) / 1000);
      g.v.armsAt = Math.round((g.v.armsAt + 0.001) * 1000) / 1000;
    };
    if (paint) {
      g.at(100, () => { g.v.paint = { slot: 'dyn', tex: 1, light: 1 }; });
      g.at(200, () => { g.v.paint = { slot: 'dyn', tex: 1, light: 'parent' }; });
      g.at(600, () => { g.v.paint = { slot: 'dyn', tex: 2, light: 2 }; });
      g.at(1100, () => { g.v.paint = { slot: 'const', tex: 'g', light: 'none' }; });
    }
    g.at(330, () => { g.v.hand = 'gun'; g.v.armsMontage = 'AN_DualityPuck_WeaponPutAway_1P_Montage'; g.v.armsAt = 0; });
    g.at(420, () => { g.v.next = 2; ch = 1; });
    g.at(460, () => { g.v.hand = 'puck'; g.v.equipProg = 0.02; g.v.armsMontage = 'AN_DualityPuck_ThrowRelease_1P_Montage'; g.v.armsAt = 0; });
    g.run(1520);
    const a = recording(g, 'gp', paint);
    out.push(a);
    out.push(strip(g.word('state'), paint));
    out.push(strip(g.word('start-gn-400'), paint));
    g.run(150);
    out.push(strip(g.word('halt'), paint));
    const b = recording(g, 'gn', paint);
    out.push(b);
    return { hash: sha(out.map(x => (x && x.extra !== undefined ? Object.assign({}, x, { extra: undefined }) : x))), extra: a.extra + b.extra };
  };
  const p = scene(false), q = scene(true);
  return { plain: p.hash, painted: q.hash, extra: q.extra };
}
if (process.env.PULLOUT_GOLDEN_SRC) {
  console.log(JSON.stringify(goldenRuns(fs.readFileSync(process.env.PULLOUT_GOLDEN_SRC, 'utf8'))));
  process.exit(0);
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
    ['hand-item', v => { v.hand = 'puck'; }, ['hand-item', 'hand-slot', 'paint-pic', 'paint-want']],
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
    // (F1) paint-pic and paint-want are not read with the hand failing ('??', no error): section 14 checks their errors
    const failedCols = pages[0].columns.filter(c => c !== 'ms' && c !== 'test-press' && !/^key-/.test(c) && !/^paint-/.test(c));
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

  // 13. (D2, version 3) up to three presses
  const PRESS_KEYS = ['at', 'state', 'down-ms', 'down-frame', 'up-ms', 'up-frame', 'refused'];
  const V2_START = ['started', 'recording-label', 'asked-ms', 'press-at', 'hold-ms', 'change-steps', 'columns'];
  const V2_SUMMARY = ['recording-label', 'running', 'why', 'asked-ms', 'began-wall-ms', 'change-steps', 'ms-run', 'look-count', 'no-frame', 'first-frame', 'last-frame',
    'rows-kept', 'rows-dropped', 'press-at', 'press-state', 'press-down-ms', 'press-down-frame', 'press-up-ms', 'press-up-frame', 'press-held-ms', 'press-refused',
    'release-failed', 'errors-by-column', 'names-overflow', 'key-step-present', 'key-step-reads', 'loop-errors', 'last-error'];
  const V2_BRIEF = ['recording-label', 'running', 'why', 'rows-kept', 'rows-dropped', 'press-state', 'press-down-ms', 'press-up-ms', 'press-refused', 'column-errors', 'loop-errors'];
  const spans = (p, C) => { const out = []; let cur = null; for (const x of p.rows) { if (x[C] === 1 && cur === null) cur = x[0]; if (x[C] === 0 && cur !== null) { out.push([cur, x[0]]); cur = null; } } return out; };
  guard('presses: two', () => {
    const g = makeGame(src);
    const r = g.word('start-mp-1500-press-300-700');
    check('two presses: started, the single-press fields of the first, the presses in order, waiting, their keys', r.started === true && r.version === 3 && r['press-at'] === 300 && r['hold-ms'] === 80 &&
      Array.isArray(r.presses) && r.presses.length === 2 && r.presses[0].at === 300 && r.presses[1].at === 700 && r.presses.every(x => x.state === 'waiting' && J(Object.keys(x)) === J(PRESS_KEYS)) &&
      J(Object.keys(r)) === J(['probe', 'version', 'word'].concat(V2_START, ['presses'])), J(r));
    const w0 = g.wall;
    g.run(1520);
    const ins = g.inputs.map(x => [x.ev, x.wall - w0]);
    check('two presses: down, up, down, up at 300, 380, 700, 780', J(ins) === J([[0, 300], [1, 380], [0, 700], [1, 780]]), J(ins));
    const p = g.word('rows-mp-1'), st = p['recording-state'], ps = st.presses;
    check('two presses: the recording state: the single-press fields describe the first press', st['press-at'] === 300 && st['press-state'] === 'up' && st['press-down-ms'] === 300 && st['press-up-ms'] === 380 && st['press-held-ms'] === 80, J(st));
    check('two presses: the recording state: the presses in order, each up with its ms and frames', Array.isArray(ps) && ps.length === 2 && J(ps.map(x => [x.at, x.state, x['down-ms'], x['up-ms'], x['down-frame'], x['up-frame'], x.refused])) ===
      J([[300, 'up', 300, 380, g.inputs[0].frame, g.inputs[1].frame, null], [700, 'up', 700, 780, g.inputs[2].frame, g.inputs[3].frame, null]]) && J(Object.keys(st)) === J(V2_SUMMARY.concat(['presses'])), J(ps));
    const sp = spans(p, col(p, 'test-press'));
    check('two presses: test-press 1 during each press and 0 between', sp.length === 2 && sp[0][0] >= 300 && sp[0][0] < 308 && sp[0][1] >= 380 && sp[0][1] < 388 && sp[1][0] >= 700 && sp[1][0] < 708 && sp[1][1] >= 780 && sp[1][1] < 788, J(sp));
    const brief = g.word('state')['recording-list'][0];
    check('two presses: the state word\'s list as version 2 (the first press)', J(Object.keys(brief)) === J(V2_BRIEF) && brief['press-state'] === 'up' && brief['press-down-ms'] === 300, J(brief));
    check('two presses: the game left unchanged', g.mutations.length === 0, J(g.mutations));
  });
  guard('presses: three', () => {
    const g = makeGame(src);
    const r = g.word('start-tp-2000-press-300-500-700');
    const w0 = g.wall;
    g.run(2020);
    const st = g.word('rows-tp-1')['recording-state'];
    check('three presses: started, three downs and ups in order at their times', r.started === true && r.presses.length === 3 && J(g.inputs.map(x => [x.ev, x.wall - w0])) === J([[0, 300], [1, 380], [0, 500], [1, 580], [0, 700], [1, 780]]), J(g.inputs.map(x => [x.ev, x.wall - w0])));
    check('three presses: the recording state lists the three, in order, up', st.presses.length === 3 && J(st.presses.map(x => [x.at, x.state, x['down-ms']])) === J([[300, 'up', 300], [500, 'up', 500], [700, 'up', 700]]), J(st.presses));
  });
  guard('presses: close', () => {
    // the shortest gap (81 ms): the next press never goes down in the engine frame of the release before it
    const g = makeGame(src);
    g.word('start-cl-1000-press-300-381');
    g.run(1020);
    const st = g.word('rows-cl-1')['recording-state'], ps = st.presses;
    check('close presses: never two downs in a row, the second down in a later engine frame than the first release', J(g.inputs.map(x => x.ev)) === J([0, 1, 0, 1]) && ps[1]['down-frame'] > ps[0]['up-frame'] && ps[1]['down-ms'] >= 381 && ps[1]['down-ms'] < 381 + 8, J(ps));
  });
  guard('presses: refusals', () => {
    const cases = [
      ['the hold of one press past the next press', 'start-a-1000-press-300-360', /before the next press/],
      ['the hold ends just at the next press', 'start-a-1000-press-300-380', /before the next press/],
      ['the times out of order', 'start-a-1000-press-500-300', /must rise/],
      ['two presses at one time', 'start-a-1000-press-300-300', /must rise/],
      ['the third out of order', 'start-a-2000-press-300-700-500', /must rise/],
      ['the last press past the recording', 'start-a-1000-press-300-500-950', /before the recording/],
      ['the last hold past the recording', 'start-a-1000-press-300-500-920', /before the recording/]
    ];
    for (const [name, w, why] of cases) {
      const g = makeGame(src);
      const r = g.word(w);
      check('refused: ' + name, r.started === false && why.test(r.refused || '') && g.timers.size === 0 && g.inputs.length === 0 && !g.rec('a') && !r.presses, J(r));
    }
    const g = makeGame(src);
    check('three presses, the last just fitting, allowed', g.word('start-b-1000-press-300-500-919').started === true);
    const four = g.word('start-c-3000-press-100-300-500-700');
    check('four presses: not a start word', four.error === 'ERROR: unknown word' && !g.rec('c'), J(four));
    const n = makeGame(src, { noInput: true });
    check('two presses without the test input: refused at the start', /test input/.test(n.word('start-a-1000-press-100-300').refused || '') && n.timers.size === 0);
  });
  guard('presses: a key down at the second press only', () => {
    const g = makeGame(src);
    g.word('start-kd-1500-press-300-700-900');
    g.at(650, () => g.keysDown.add('W'));
    g.at(720, () => g.keysDown.delete('W'));
    g.run(1520);
    const st = g.word('rows-kd-1')['recording-state'];
    check('a key down at the second press: it refused and said, the first and the third sent', J(st.presses.map(x => x.state)) === J(['up', 'refused', 'up']) && /key is down/.test(st.presses[1].refused) &&
      st.presses[1]['down-ms'] === null && J(g.inputs.map(x => x.ev)) === J([0, 1, 0, 1]) && st.presses[2]['down-ms'] === 900, J(st.presses));
  });
  guard('presses: halt', () => {
    const g = makeGame(src);
    g.word('start-hb-2000-press-100-900');
    g.run(500);
    const h = g.word('halt');
    check('halt between two presses: the second not reached, never sent, said in the halt reply', h.halted === true && J(h['recording-state'].presses.map(x => x.state)) === J(['up', 'not-reached']) && g.inputs.length === 2, J(h));
    const k = makeGame(src);
    k.word('start-hd-2000-press-100-900');
    k.run(950);
    k.word('halt');
    check('halt with the second press down: released, no timer', k.inputHeld === false && J(k.inputs.map(x => x.ev)) === J([0, 1, 0, 1]) && k.rec('hd').presses[1].state === 'up' && k.timers.size === 0, J(k.inputs));
    const e = makeGame(src);
    e.word('start-he-1000-press-100-800');
    e.run(1020);
    check('the end with the presses done: nothing held, no timer', e.inputHeld === false && e.inputs.length === 4 && e.timers.size === 0);
  });
  guard('presses: a later release that fails', () => {
    const g = makeGame(src, { releaseThrows: true });
    g.word('start-rf-1500-press-300-700');
    g.run(1520);
    const st = g.word('rows-rf-1')['recording-state'];
    check('a failed release: the first in release-failed, a later one in last-error, both said up', /release refused/.test(st['release-failed']) && /^press 2 release: ERROR/.test(st['last-error']) && st.presses.every(x => x.state === 'up'), J(st));
  });
  guard('presses: one press or none, as version 2', () => {
    const g = makeGame(src);
    const r1 = g.word('start-sa-1000-press-300'), raw1 = g.lastRaw;
    g.run(1020);
    const p1 = g.word('rows-sa-1'), raw2 = g.lastRaw;
    const r0 = g.word('start-sb-300'), raw3 = g.lastRaw;
    g.run(150);
    const s = g.word('state'), raw4 = g.lastRaw;
    const h = g.word('halt'), raw5 = g.lastRaw;
    check('one press: the start reply has version 2\'s keys in order, version 3, no presses', J(Object.keys(r1)) === J(['probe', 'version', 'word'].concat(V2_START)) && r1.version === 3 && !raw1.includes('presses'), raw1);
    check('one press: the recording state has version 2\'s keys in order, no presses', J(Object.keys(p1['recording-state'])) === J(V2_SUMMARY) && !raw2.includes('presses'), J(Object.keys(p1['recording-state'])));
    check('no press: the start reply and the halt reply as version 2, no presses', J(Object.keys(r0)) === J(['probe', 'version', 'word'].concat(V2_START)) && r0['press-at'] === null && r0['hold-ms'] === null &&
      !raw3.includes('presses') && !raw5.includes('presses') && J(Object.keys(h['recording-state'])) === J(V2_SUMMARY) && h['recording-state']['press-state'] === 'none', raw5);
    check('the state word as version 2 (keys of the list), no presses', s['recording-list'].every(x => J(Object.keys(x)) === J(V2_BRIEF)) && !raw4.includes('presses'), raw4.slice(0, 300));
  });
  // 12. every label of every reply
  guard('labels', () => {
    // 'presses', 'at' and 'state': the keys the lead's D2 (stage 12) names for the presses array
    const ALLOWED = ['word', 'probe', 'version', 'error', 'refused', 'started', 'rows', 'page', 'pages', 'columns', 'names', 'running', 'why', 'halted', 'presses', 'at', 'state'];
    const g = makeGame(src);
    g.setKey({ report: () => ({ choices: 1, pullout: { replays: 1, done: 1 } }) });
    g.word('start-l-300-press-100'); g.run(150); g.word('state'); g.word('rows-l-1'); g.word('halt'); g.word('halt'); g.word('start-l-100'); g.word('rows-q-1');
    g.word('start-lm-900-press-100-300'); g.run(200); g.word('rows-lm-1'); g.word('halt'); g.word('nonsense');
    const labels = new Set();
    const walk = o => { if (Array.isArray(o)) { o.forEach(walk); return; } if (o && typeof o === 'object') for (const k of Object.keys(o)) { labels.add(k); walk(o[k]); } };
    for (const r of g.replies.concat(allReplies)) walk(r);
    const badLabels = Array.from(labels).filter(k => !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(k) && ALLOWED.indexOf(k) < 0);
    check('labels: every reply label hyphenated or a word earlier replies used in the game', badLabels.length === 0 && labels.size > 30, J(badLabels));
    check('labels: an unknown word is an error', g.replies[g.replies.length - 1].error === 'ERROR: unknown word');
  });

  // 14. (stage 12, F1) paint-pic and paint-want
  const rowsAll = (g, lab) => [].concat.apply([], g.allPages(lab).map(x => x.rows));
  const PIC = 26, WANT = 27;
  guard('paint: the columns', () => {
    const g = makeGame(src);
    const r = g.word('start-pc-100');
    check('paint: two columns at the end, the 26 before in their order', J(r.columns.slice(0, 26)) === J(['ms', 'frame', 'body-index', 'next-index', 'hand-item', 'hand-slot', 'pending-item', 'pending-primary',
      'puck-state', 'equip-prog', 'been-equipped', 'ability-active', 'throw-active', 'throw-state', 'redeploy-state', 'arms-montage', 'arms-at', 'arms-section',
      'body-montage', 'item-montage', 'arcs-active', 'puck-held', 'key-choices', 'key-replays', 'key-done', 'test-press']) && J(r.columns.slice(26)) === J(['paint-pic', 'paint-want']), J(r.columns));
  });
  // Each letter case: the paint step present, the puck in hand, the next body beta (1), what the slot carries set.
  const letterCases = [
    ['alpha painted', { slot: 'dyn', tex: 0, light: 0 }, 'aa'],
    ['beta painted', { slot: 'dyn', tex: 1, light: 1 }, 'bb'],
    ['omega painted', { slot: 'dyn', tex: 2, light: 2 }, 'oo'],
    ['the picture beta, the light alpha (the order: picture, then light)', { slot: 'dyn', tex: 1, light: 0 }, 'ba'],
    ['the game\'s constant instance', { slot: 'const', tex: 'g', light: 'none' }, 'gg'],
    ['the game\'s texture in an instance, the light the parents\' value', { slot: 'dyn', tex: 'g', light: 'parent' }, 'gg'],
    ['a transient texture nobody named, a light of no body', { slot: 'dyn', tex: 'x', light: 'odd' }, '??'],
    ['the other half\'s game texture in the first slot: no top half found, ??', { slot: 'dyn', tex: 'o2', light: 'none' }, '??'],
    ['no colour entry anywhere on the slot\'s instance: up the chain the game\'s', { slot: 'dyn', tex: 'none', light: 'none' }, 'gg']
  ];
  for (const [name, paint, want] of letterCases) guard('paint letters ' + name, () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = paint; g.v.next = 1;
    if (paint.tex === 'x') g.v.reportShows = 'game';
    g.word('start-lc-200'); g.run(210);
    const rows = rowsAll(g, 'lc');
    check('paint letters: ' + name + ': ' + want, rows.every(x => x[PIC] === want), J(rows.map(x => x[PIC])));
    check('paint letters: ' + name + ': want bb (the next body beta)', rows.every(x => x[WANT] === 'bb'), J(rows.map(x => x[WANT])));
  });
  guard('paint: a texture learned from the paint step\'s report once, at most every 50 ms', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
    g.word('start-ln-1000'); g.run(1010);
    const st = g.word('rows-ln-1')['recording-state'];
    check('paint: learned with one report call in 1,000 ms (the texture and want\'s facts from the same call), said in pic-reads', g.paintReports === 1 && st['pic-reads'] && st['pic-reads']['report-calls'] === 1 &&
      st['pic-reads']['textures-learned'] === 1 && st['pic-reads']['first-error'] === null, J([g.paintReports, st['pic-reads']]));
    const h = makeGame(src);
    h.setPaint(true);
    h.v.hand = 'puck'; h.v.paint = { slot: 'dyn', tex: 'x', light: 'none' }; h.v.reportShows = 'game';
    h.word('start-lx-1000'); h.run(1010);
    const rows = rowsAll(h, 'lx');
    check('paint: an unknown texture asked at most every 50 ms (and at most 40 a recording), ? meanwhile', h.paintReports >= 15 && h.paintReports <= 22 && rows.every(x => x[PIC] === '?g'), J([h.paintReports, rows.map(x => x[PIC])]));
    const k = makeGame(src);
    k.setPaint(true);
    k.v.hand = 'puck'; k.v.paint = { slot: 'dyn', tex: 2, light: 2 }; k.v.readsBack = false;
    k.word('start-lr-300'); k.run(310);
    check('paint: a report row that does not read back teaches nothing (?)', rowsAll(k, 'lr').every(x => x[PIC] === '?o'), J(rowsAll(k, 'lr').map(x => x[PIC])));
    const m = makeGame(src);
    m.setPaint(true);
    m.v.hand = 'puck'; m.v.paint = { slot: 'dyn', tex: 2, light: 2 }; m.v.reportShows = 'alpha';
    m.v.loaded = [true, true, true];
    m.word('start-lw-300'); m.run(310);
    check('paint: the body the report names for the slot is the letter (a texture the step says it wrote for alpha reads a)', rowsAll(m, 'lw').every(x => x[PIC] === 'ao'), J(rowsAll(m, 'lw').map(x => x[PIC])));
  });
  guard('paint: want', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 }; g.v.next = 1;
    g.word('start-wn-400');
    let changed = null;
    g.at(150, () => { g.v.next = 2; changed = g.frame; });
    g.at(250, () => { g.v.paint = { slot: 'dyn', tex: 2, light: 2 }; });
    g.run(410);
    const rows = rowsAll(g, 'wn');
    const at = rows.findIndex(x => x[3] === 2);
    check('want: follows the choice at the very look it changes (the row where next-index changes)', at > 0 && rows[at][WANT] === 'oo' && rows[at - 1][WANT] === 'bb' && (rows[at][1] === changed || rows[at][1] === changed + 1), J(rows.map(x => [x[1], x[3], x[PIC], x[WANT]])));
    check('want and pic: a row while they differ, and a row when the paint follows', J(rows.map(x => x[PIC] + '/' + x[WANT])) === J(['bb/bb', 'bb/oo', 'oo/oo', 'oo/oo']), J(rows.map(x => [x[0], x[PIC], x[WANT]])));
    const cases = [['the paint step absent', h => { h.setPaint(false); }, '??'], ['the paint step not active', h => { h.v.paintActive = false; }, '??'],
      ['the next body is the body in control', h => { h.v.next = 0; }, '??'], ['no next body', h => { h.v.next = -1; }, '??'],
      ['the next body\'s picture not loaded', h => { h.v.loaded = [true, false, true]; }, 'gb'], ['the light mode writes no emissive on the top half', h => { h.v.lightTop = 'point'; }, 'bg'],
      ['the next body\'s read failing', h => { h.fail.add('next'); }, '??']];
    for (const [name, prep, w] of cases) {
      const h = makeGame(src);
      h.setPaint(true);
      h.v.hand = 'puck'; h.v.paint = { slot: 'dyn', tex: 1, light: 1 }; h.v.next = 1;
      prep(h);
      h.word('start-wc-100'); h.run(110);
      check('want: ' + name + ': ' + w, rowsAll(h, 'wc').every(x => x[WANT] === w), J(rowsAll(h, 'wc').map(x => x[WANT])));
    }
  });
  guard('paint: nothing read without the puck in hand', () => {
    for (const hand of ['gun', null]) {
      const g = makeGame(src);
      g.setPaint(true);
      g.v.hand = hand; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
      g.word('start-np-500-press-100'); g.run(520);
      const rows = rowsAll(g, 'np');
      check('no puck in hand (' + hand + '): - and -, no material or component read, the paint step not asked', rows.every(x => x[PIC] === '-' && x[WANT] === '-') && g.matReads.length === 0 &&
        g.meshLists === 0 && g.paintReports === 0 && g.paintActiveCalls === 0, J([rows.map(x => x[PIC]), g.matReads.slice(0, 5), g.paintReports, g.paintActiveCalls]));
    }
    const g = makeGame(src);
    g.fail.add('hand');
    g.setPaint(true);
    g.word('start-nh-100'); g.run(110);
    check('the hand not readable: ?? and ??, nothing read', rowsAll(g, 'nh').every(x => x[PIC] === '??' && x[WANT] === '??') && g.matReads.length === 0 && g.paintReports === 0, J(rowsAll(g, 'nh')[0]));
    const k = makeGame(src);
    k.fail.add('slot');
    k.v.hand = 'puck';
    k.setPaint(true);
    k.word('start-ns-100'); k.run(110);
    check('the hand\'s slot not readable: ?? and ??, nothing read', rowsAll(k, 'ns').every(x => x[PIC] === '??' && x[WANT] === '??') && k.matReads.length === 0 && k.paintReports === 0, J(rowsAll(k, 'ns')[0]));
  });
  guard('paint: reads only over a whole recording with presses', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.setKey({ report: () => ({ choices: 1, pullout: { replays: 1, done: 1 } }) });
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
    g.word('start-ro-2500-press-300-700-1200');
    g.at(320, () => { g.v.hand = 'gun'; });
    g.at(400, () => { g.v.next = 2; g.v.hand = 'puck'; g.v.equipProg = 0.02; g.v.paint = { slot: 'dyn', tex: 2, light: 2 }; });
    g.at(800, () => { g.v.paint = { slot: 'const', tex: 'g', light: 'none' }; });
    g.at(900, () => { g.v.paint = { slot: 'dyn', tex: 'x', light: 'odd' }; });
    g.run(2520);
    const ins = g.inputs.length;
    check('reads only: no setter, no creating call, no property set, the paint step never changed (presses made)', g.mutations.length === 0 && g.matSets.length === 0 && ins === 6 && g.matReads.length > 100,
      J([g.mutations.slice(0, 5), g.matSets.slice(0, 5), ins, g.matReads.length]));
    check('reads only: the paint step\'s report at most every 50 ms', g.paintReports <= Math.ceil(2500 / 50) + 2, g.paintReports);
    check('reads only: the mesh components listed once per item in hand', g.meshLists === 1, g.meshLists);
    const st = g.word('rows-ro-1')['recording-state'];
    check('reads only: no read error, no loop error', st['loop-errors'] === 0 && st['errors-by-column'].every(x => x === 0), J(st));
  });
  guard('paint: a read that throws', () => {
    for (const [what, fail, pic] of [['the texture entries', 'texParams', '!b'], ['the light entries', 'vecParams', 'b!'], ['the slot\'s material', 'getMaterial', '!!'], ['the slot count', 'numMats', '!!']]) {
      const g = makeGame(src);
      g.setPaint(true);
      g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
      g.word('start-th-500');
      g.at(100, () => { g.fail.add(fail); });
      g.at(300, () => { g.fail.delete(fail); });
      g.run(520);
      const rows = rowsAll(g, 'th'), st = g.word('rows-th-1')['recording-state'];
      const during = rows.filter(x => x[0] >= 101 && x[0] < 300), after = rows[rows.length - 1];
      check('a throwing read of ' + what + ': ' + pic + ' while it throws, the recording goes on, bb again after', during.length > 0 && during.every(x => x[PIC] === pic) && after[PIC] === 'bb' && st.why === 'finished' && st['loop-errors'] === 0,
        J([rows.map(x => [x[0], x[PIC]]), st.why, st['loop-errors']]));
      const E = st['errors-by-column'][PIC];
      check('a throwing read of ' + what + ': counted once per look while it throws, the first error kept', E > 20 && E < 35 && st['pic-reads'] && /^ERROR: .*refused/.test(st['pic-reads']['first-error'] || '') &&
        st['errors-by-column'].every((x, i) => i === PIC || x === 0), J([E, st['pic-reads']]));
    }
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 'x', light: 1 }; g.v.next = 1;
    g.fail.add('paintReport');
    g.word('start-tr-300'); g.run(310);
    const rows = rowsAll(g, 'tr'), st = g.word('rows-tr-1')['recording-state'];
    check('the paint step\'s report throwing: ! for the picture while learning, ?? for want, the recording goes on', rows.some(x => x[PIC] === '!b') && rows.every(x => x[WANT] === '??') && st.why === 'finished' && st['loop-errors'] === 0,
      J([rows.map(x => [x[0], x[PIC], x[WANT]]), st.why]));
  });
  guard('paint: the mesh components failing from the first look', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
    g.fail.add('meshComps');
    g.word('start-mc-300');
    g.at(150, () => { g.fail.delete('meshComps'); });
    g.run(310);
    const rows = rowsAll(g, 'mc'), st = g.word('rows-mc-1')['recording-state'];
    check('the mesh components failing: !! until they read, then bb; listed again only until they read', rows[0][PIC] === '!!' && rows[rows.length - 1][PIC] === 'bb' && st['loop-errors'] === 0 && g.meshLists === 1, J([rows.map(x => [x[0], x[PIC]]), g.meshLists]));
  });
  // (checker g) four cases the first planted faults did not reach.
  guard('paint: checker cases', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 'odd' };
    g.undef.add('parentLight');
    g.word('start-cg-300'); g.run(310);
    check('checker: a light of no body with no value from the parents reads ? and nothing is set or made', rowsAll(g, 'cg').every(x => x[PIC] === 'b?') && g.mutations.length === 0 && g.matSets.length === 0,
      J([rowsAll(g, 'cg').map(x => x[PIC]), g.mutations.slice(0, 3), g.matSets.slice(0, 3)]));
    const h = makeGame(src);
    h.setPaint(true);
    h.v.hand = 'puck'; h.v.paint = { slot: 'dyn', tex: 'x', light: 1 }; h.v.reportShows = 'game';
    h.v.extraSlots = [{ part: 'hand', slot: 1, component: '[ItemMesh - <<USkeletalMeshComponent>>]', texture: 'T_DualityPuck_BCL', shows: 'alpha', paint: true, 'reads-back': true, 'in-slot': true, 'not-taken': false }];
    h.word('start-ch-300'); h.run(310);
    check('checker: a report row of another slot teaches nothing (?)', rowsAll(h, 'ch').every(x => x[PIC] === '?b'), J(rowsAll(h, 'ch').map(x => x[PIC])));
    const k = makeGame(src);
    k.setPaint(true);
    k.v.hand = 'puck'; k.v.paint = { slot: 'dyn', tex: 'x', light: 1 }; k.v.reportShows = 'game'; k.v.loaded = [true, false, true];
    k.at(200, () => { k.v.loaded = [true, true, true]; });
    k.word('start-ck-500'); k.run(510);
    const kr = rowsAll(k, 'ck');
    check('checker: want follows the paint step\'s pictures as its report says them at each learning call (gb, then bb)', kr[0][WANT] === 'gb' && kr[kr.length - 1][WANT] === 'bb', J(kr.map(x => [x[0], x[WANT]])));
    const m = makeGame(src);
    m.setPaint(true);
    m.v.hand = 'puck'; m.v.paint = { slot: 'dyn', tex: 1, light: 1 }; m.v.threeSlots = true;
    m.word('start-cm-300'); m.run(310);
    check('checker: two top-half slots that disagree read ?? (beta painted in one, the game\'s in the other)', rowsAll(m, 'cm').every(x => x[PIC] === '??'), J(rowsAll(m, 'cm').map(x => x[PIC])));
  });
  guard('paint: nothing kept after the end', () => {
    const g = makeGame(src);
    g.setPaint(true);
    g.v.hand = 'puck'; g.v.paint = { slot: 'dyn', tex: 1, light: 1 };
    g.word('start-ke-200'); g.run(210);
    const P = g.rec('ke').pic;
    check('paint: no engine object kept once ended (item, components, materials, textures)', P.item === null && P.comps.length === 0 && Array.from(P.halves.keys()).length === 0 && Array.from(P.tex.keys()).length === 0, J(Object.keys(P)));
  });
  // The 26 columns of before, and version 3's replies: the same stand-in run hashed against what version 3 of the watcher
  // (sha256 53472aefe567, before stage 12's F1) gave on it; replies with the two columns, their two errors-by-column
  // entries and 'pic-reads' taken out, rows of all pages joined (pages differ in length), and rows kept only because the
  // paint columns changed taken out (section 14's goldens; regenerate with PULLOUT_GOLDEN_SRC=<file> node <this test>).
  guard('paint: version 3 of before, byte for byte', () => {
    const got = goldenRuns(src);
    check('one press and none, no paint step: the replies are version 3\'s but for the two columns (hash)', got.plain === GOLDEN.plain, got.plain);
    check('the 26 columns with the paint step and the paint changing: version 3\'s rows (hash)', got.painted === GOLDEN.painted, got.painted);
    check('the paint changing alone keeps rows of its own (more rows than version 3 kept)', got.extra > 0, got.extra);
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
  ['the press made at 205 ms instead of at its time', "if(t<p.at)return;", "if(t<p.at+5)return;"],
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
  ['halt leaves the press down', "for(const p of rec.presses){if(p.state==='down')release(rec,p,t);", "for(const p of rec.presses){"],
  ['a label recorded twice', "if(self.list.some(r=>r.name===name))return", "if(false)return"],
  ['two recordings at once', "if(self.current&&self.current.running)return", "if(false)return"],
  ['no bound on the length', "MAX_MS=8000", "MAX_MS=80000"],
  ['the press may outlast the recording', "lastAt+HOLD_MS<ms", "lastAt<ms"],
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
  // (D2) up to three presses
  ['(D2) a second press never released', "for(const p of rec.presses)if(p.state==='down'&&Date.now()-p.downWall>=HOLD_MS)release(rec,p,t);", "for(const p of rec.presses.slice(0,1))if(p.state==='down'&&Date.now()-p.downWall>=HOLD_MS)release(rec,p,t);"],
  ['(D2) presses out of order accepted', "for(let k=1;k<ats.length;k++)if(!(ats[k]>ats[k-1]))return {started:false,refused:'the press times must rise'};", ""],
  ['(D2) a press after the recording\'s end accepted', "const lastAt=ats===null?null:ats[ats.length-1];", "const lastAt=ats===null?null:ats[0];"],
  ['(D2) the single-press start reply changed (presses with one press)', "if(rec.presses.length>1)reply.presses", "if(rec.presses.length>0)reply.presses"],
  ['(D2) the single-press recording state changed (presses with one press)', "if(rec.presses.length>1)s.presses", "if(rec.presses.length>0)s.presses"],
  ['(D2) the presses array in the wrong order', "s.presses=rec.presses.map(pressView)", "s.presses=rec.presses.slice().reverse().map(pressView)"],
  ['(D2) test-press only for the first press', "row[COL['test-press']]=rec.presses.some(p=>p.state==='down')?1:0;", "row[COL['test-press']]=rec.press.state==='down'?1:0;"],
  ['(D2) a refused press stops the later ones', "if(why){p.state='refused';p.refused=why;continue;}", "if(why){p.state='refused';p.refused=why;for(const q of rec.presses)if(q.state==='waiting')q.state='not-reached';continue;}"],
  ['(D2) the hold before the next press not required', "for(let k=1;k<ats.length;k++)if(!(ats[k-1]+HOLD_MS<ats[k]))return {started:false,refused:'each press and its hold must end before the next press'};", ""],
  ['(D2) a press down in the engine frame of the release before', "if(rec.upFrame!==null&&frameNow()===rec.upFrame)return;", ""],
  ['(D2) a later press left down at the end', "for(const p of rec.presses){if(p.state==='down')release(rec,p,t);", "for(const p of rec.presses.slice(0,1)){if(p.state==='down')release(rec,p,t);"],
  ['(D2) the single-press fields describe the last press', "const at=ats===null?null:ats[0];", "const at=ats===null?null:ats[ats.length-1];"],
  ['(D2) a press key of the array renamed', "'up-frame':p.upFrame,refused:p.refused}", "'up-frame':p.upFrame,'press-refused':p.refused}"],
  ['a member with no value taken as none', "const v=some(need(pawn).PendingPrimaryItem);", "const v=need(pawn).PendingPrimaryItem||null;"],
  // (stage 12, F1) paint-pic and paint-want
  ['(F1) the materials read with the pistol in hand', "else if(!hand||slot!==PUCK_SLOT){row[COL['paint-pic']]='-';row[COL['paint-want']]='-';}", "else if(!hand){row[COL['paint-pic']]='-';row[COL['paint-want']]='-';}"],
  ['(F1) a throwing read escapes the look', "try{l=f(s);}catch(e){picError(rec,e);l='!';}", "l=f(s);"],
  ['(F1) a throwing read not counted', "if(row[COL['paint-pic']].indexOf('!')>=0)rec.colErrors[COL['paint-pic']]++;", ""],
  ['(F1) the first error\'s text not kept', "function picError(rec,e){if(rec.pic.firstError===null)rec.pic.firstError=bad(e);}", "function picError(rec,e){}"],
  ['(F1) want one look late (the next body of the row kept before)', "const nx=row[COL['next-index']],me=row[COL['body-index']];", "const nx=rec.rows.length?rec.rows[rec.rows.length-1][COL['next-index']]:null,me=row[COL['body-index']];"],
  ['(F1) a setter called on the slot\'s instance', "   const v=e.ParameterValue;\n   if(!finiteC(v))return '?';", "   const v=e.ParameterValue;\n   if(typeof s.mat.SetVectorParameterValue==='function')s.mat.SetVectorParameterValue(PIC_LIGHT,v);\n   if(!finiteC(v))return '?';"],
  ['(F1) an instance made in the slot', "for(let i=0;i<n;i++){const m=c.GetMaterial(i);", "for(let i=0;i<n;i++){if(typeof c.CreateDynamicMaterialInstance==='function')c.CreateDynamicMaterialInstance(i,c.GetMaterial(i));const m=c.GetMaterial(i);"],
  ['(F1) the paint step\'s full report at every look for want', "if(!P.info&&!P.infoAsked&&typeof api.report==='function')", "if(typeof api.report==='function')"],
  ['(F1) an unknown texture asked at every look', "if(t-P.learnAt<LEARN_MS||P.calls>=LEARN_MAX)return null;", "if(P.calls>=4000)return null;"],
  ['(F1) a report row that does not read back taught', "q.paint===true&&q['reads-back']===true&&", "q.paint===true&&"],
  ['(F1) the light compared at strength 30', "PIC_STRENGTH=10,", "PIC_STRENGTH=30,"],
  ['(F1) the picture and the light in the other order', "return one(s=>texLetter(P,s,t))+one(lightLetter);", "return one(lightLetter)+one(s=>texLetter(P,s,t));"],
  ['(F1) not the puck in hand written as two dashes', "else if(!hand||slot!==PUCK_SLOT){row[COL['paint-pic']]='-';row[COL['paint-want']]='-';}", "else if(!hand||slot!==PUCK_SLOT){row[COL['paint-pic']]='--';row[COL['paint-want']]='--';}"],
  ['(F1) want without the paint step active', "   if(!active)return '??';\n", "   if(!api)return '??';\n"],
  ['(F1) want ignores whether the picture loaded', "return (I.loaded[nx]===true?L:I.loaded[nx]===false?'g':'?')+", "return L+"],
  ['(F1) the hand\'s slot unreadable taken as not the puck', "if(!handOk||(hand&&typeof slot!=='number'))", "if(!handOk)"],
  ['(F1) objects kept after the end', "   rec.pic.item=null;rec.pic.comps=[];rec.pic.halves=new Map();rec.pic.tex=new Map();\n", "\n"],
  ['(F1) pic-reads on every summary', "if(P.calls>0||P.firstError!==null)s['pic-reads']", "if(true)s['pic-reads']"],
  ['(F1) no row of its own when only the paint columns change', "const key=JSON.stringify(cmp.slice(2));", "const key=JSON.stringify(cmp.slice(2,COL['paint-pic']));"],
  ['(F1) a light the parents give not told from another', "return finiteC(g)&&nearV(v.R,g.R)&&nearV(v.G,g.G)&&nearV(v.B,g.B)?'g':'?';", "return 'g';"],
  // (checker g) faults the first set did not reach
  ['(F1, checker) a setter behind a rare branch (no light from the parents)', "return finiteC(g)&&nearV(v.R,g.R)&&nearV(v.G,g.G)&&nearV(v.B,g.B)?'g':'?';",
   "if(!finiteC(g)&&typeof s.mat.SetVectorParameterValue==='function')s.mat.SetVectorParameterValue(PIC_LIGHT,v);return finiteC(g)&&nearV(v.R,g.R)&&nearV(v.G,g.G)&&nearV(v.B,g.B)?'g':'?';"],
  ['(F1, checker) a report row of another slot taught', "q.slot===s.slot&&q.component===label&&", "q.component===label&&"],
  ['(F1, checker) the paint step\'s pictures taken once a recording, never again at a learning call', "   P.learnAt=t;P.calls++;\n   const r=api.report();\n   takeInfo(P,r);", "   P.learnAt=t;P.calls++;\n   const r=api.report();\n   if(!P.info)takeInfo(P,r);"],
  ['(F1, checker) several top-half slots: the first letter wins', "return seen.length===1?seen[0]:'?';};", "return seen.length?seen[0]:'?';};"]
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
