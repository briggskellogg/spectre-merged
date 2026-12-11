// Offline test of mod/candidate/three-body-puck-paint.js (version 3) against stand-ins for the range, three bodies, their
// puck items, the thrown puck, the landed disc, and an engine material model.
//
// The stand-in engine (ours; modelled on what threebody7c and threebody8 MEASURED and on the engine's rules as INFERRED,
// see the head of the step):
//   a base material with defaults that are in no entry list (only K2_GetVectorParameterValue reveals them); constant
//   instances (a parent and their own entry lists); dynamic instances (the same plus SetTexture/Vector/Scalar-
//   ParameterValue and K2_GetVectorParameterValue). A dynamic instance asked to take a dynamic instance as its parent
//   gets NO parent (threebody8: that is what drew the second body's puck as a grey chequered block).
//   comp.CreateDynamicMaterialInstance(slot, source): the dynamic instance in the slot (or the source) is returned as it
//   is; else one is made of the source, put into the slot and returned. UKismetMaterialLibrary.CreateDynamicMaterial-
//   Instance(world, parent): makes one and puts it nowhere.
//   the game's own writers (g.gameWriteScalar): a value goes into whatever dynamic instance each slot holds, one made of
//   a constant first.
// Every check of what a slot shows is made on the LOOK the stand-in derives from the chain itself (lookOf): no chain down
// to the base material is 'default-material'; else the first texture up the chain under 'Base Color + Linework', the
// first 'Emissive Color' and 'Point Light Color' (the base material's hidden defaults last), 'Erosion Progress' and
// 'Clone Filter Weight'. The step's own report is checked as well, never instead.
// This shows the step's logic, not the engine's answers. No picture is read: the stand-in "files" are entries in a
// table, and nothing is written anywhere.
//
// Version 2 of the step is read from the commit that holds it (git show, read only) or from --v2 <file>, and run in the
// second body's scenario: the test shows that the stand-in draws it as the default material, and version 3 not.
// After the checks against the step itself, the same checks run against copies of the step with a fault put in on
// purpose (in memory only); each copy must fail at least one check.
// usage: node tools/test-three-body-puck-paint.cjs [step file] [--v2 <version 2 file>]
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT_DIR = path.join(__dirname, '..');
const ARGS = process.argv.slice(2), REST = [];
let V2_FILE = null;
for (let i = 0; i < ARGS.length; i++) { if (ARGS[i] === '--v2') V2_FILE = ARGS[++i]; else REST.push(ARGS[i]); }
const FILE = REST[0] ? path.resolve(REST[0]) : path.join(ROOT_DIR, 'mod/candidate/three-body-puck-paint.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const V2_COMMIT = '4462843';   // the commit of version 2 of the step (the one threebody8 ran)
function v2Source() {
  if (V2_FILE) return fs.readFileSync(V2_FILE, 'utf8');
  try {
    return cp.execFileSync('git', ['-c', 'core.autocrlf=false', 'show', V2_COMMIT + ':mod/candidate/three-body-puck-paint.js'],
      { cwd: ROOT_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) { return null; }
}
const hueOf = s => { const m = String(s).match(/const HUE=(\[\[[^;]*\]\]);/); try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; } };
// The hue table of mod/three-body-colours.js: the values the LOOK is checked against.
const HUE = hueOf(fs.readFileSync(path.join(ROOT_DIR, 'mod/three-body-colours.js'), 'utf8'));

const PROJECT = 'C:/Fake/Repo';
const LOGS = PROJECT + '/logs';
const READY = PROJECT + '/runtime/puck-textures/ready';
const NAMES = ['alpha', 'beta', 'omega'];
const BCL = 'T_DualityPuck_BCL', BCL2 = 'T_DualityPuck_BCL_02';
const COLOUR = 'Base Color + Linework', EMI = 'Emissive Color', PLC = 'Point Light Color';
const EROSION = 'Erosion Progress', CLONE = 'Clone Filter Weight';
// The base material's hidden defaults (the fourth numbers on purpose not 1: the step must keep them).
const DEF_EMISSIVE = [0.08, 0.02, 0, 0.75], DEF_POINT = [30, 10, 0.1, 0];
const DISC_EMISSIVE = [0.5, 3.313, 10, 1];   // the game's own light on the landed puck (MEASURED threebody2b)
const STRENGTH = { emissive: 10, point: 30 };
const want = (kind, b, a) => [HUE[b][0] * STRENGTH[kind], HUE[b][1] * STRENGTH[kind], HUE[b][2] * STRENGTH[kind], a];
const near4 = (x, y) => Array.isArray(x) && Array.isArray(y) && x.length === 4 && x.every((v, i) => Math.abs(v - y[i]) <= 1e-4 + 1e-5 * Math.abs(y[i]));
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

function makeGame(opt = {}) {
  const g = { clock: 100000, frame: 1000, timers: [], nextTimer: 1, calls: [], files: {}, made: 0, imported: 0, netMode: 0,
    control: 0, next: 1, actor: null, disc: null, bodies: opt.bodies || 3, reads: 0, mids: [] };
  const obj = (p, cls, extra) => Object.assign({ path: p, cls, dead: false, toString() { return '[' + p.split('.').pop() + ' - <<' + cls + '>>]'; } }, extra || {});
  const tex = name => obj('/Game/Gameplay/Duality/Base/Textures/' + name + '.' + name, 'UTexture2D', { name, Blueprint_GetSizeX: () => 2048, Blueprint_GetSizeY: () => 2048 });
  const T = { BCL: tex(BCL), BCL2: tex(BCL2), LM: tex('T_DualityPuck_LightMasks'), FX: tex('T_DualityPuck_FXMasks'), DEF: tex('T_Master_Default'), GRID: tex('T_Engine_Grid') };
  g.T = T;
  const entry = (n, v) => ({ ParameterInfo: { Name: n }, ParameterValue: v });
  const lc = a => ({ R: a[0], G: a[1], B: a[2], A: a[3] });
  const put = (list, n, v) => { const e = list.find(x => x.ParameterInfo.Name === n); if (e) e.ParameterValue = v; else list.push(entry(n, v)); };
  g.entry = entry; g.lc = lc; g.put = put;
  const base = (p, hidden) => obj(p, 'UMaterial', { kind: 'material', hidden, ScalarParameterValues: [], VectorParameterValues: [], TextureParameterValues: [] });
  const constant = (p, parent, s, v, t) => obj(p, 'UMaterialInstanceConstant', { kind: 'constant', Parent: parent,
    ScalarParameterValues: s || [], VectorParameterValues: v || [], TextureParameterValues: t || [] });
  const master = base('/Game/Weapons/M_Spectre_Weapon_Master.M_Spectre_Weapon_Master', {
    texture: { [COLOUR]: T.DEF }, vector: { [EMI]: lc(DEF_EMISSIVE), [PLC]: lc(DEF_POINT) }, scalar: { [EROSION]: 0, [CLONE]: 1, 'Erosion Min': 0 } });
  const engineDefault = base('/Engine/EngineMaterials/WorldGridMaterial.WorldGridMaterial', { texture: { [COLOUR]: T.GRID }, vector: {}, scalar: {} });
  const weaponMI = constant('/Game/Weapons/MI_Spectre_Weapon_Master.MI_Spectre_Weapon_Master', master);
  const body = constant('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body.MI_DualityPuck_Body', weaponMI, [], [],
    [entry(COLOUR, T.BCL), entry('Light Masks', T.LM), entry('FX Masks', T.FX)]);
  const body2 = constant('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body_2.MI_DualityPuck_Body_2', weaponMI,
    [entry('Point Light Radius', 7), entry('Point Light Weight', 0.3)], [entry('Point Light Position', lc([0, 0, 1, 0]))],
    [entry(COLOUR, T.BCL2), entry('Light Masks', T.LM), entry('FX Masks', T.FX)]);
  const plainMat = constant('/Game/Other/MI_Plain.MI_Plain', master, [], [], [entry('Light Masks', T.LM)]);
  const otherMat = constant('/Game/Other/MI_Other.MI_Other', master, [], [], [entry(COLOUR, tex('T_Other_Diffuse'))]);
  Object.assign(g, { master, engineDefault, weaponMI, body, body2, plainMat, otherMat });

  // ---- the chain and the LOOK
  function chainOf(m) {
    const chain = [];
    for (let x = m, d = 0; x && d < 12; x = x.Parent, d++) { chain.push(x); if (x.kind === 'material') break; }
    return { chain, grounded: chain.length > 0 && chain[chain.length - 1].kind === 'material' };
  }
  // The value of a parameter as the engine finds it: own entries up the chain, then the base material's hidden default.
  function valueOf(m, list, n, hidden) {
    const { chain, grounded } = chainOf(m);
    for (const c of chain) { const e = (c[list] || []).find(x => x.ParameterInfo.Name === n); if (e) return e.ParameterValue; }
    if (grounded) { const h = chain[chain.length - 1].hidden[hidden]; if (h && h[n] !== undefined) return h[n]; }
    return undefined;
  }
  const texId = t => !t ? null : t.dead ? 'gone-texture' : t.from ? t.from.slice(READY.length + 1).replace(/\.png$/, '') : t.name;
  const v4 = c => c ? [c.R, c.G, c.B, c.A] : null;
  g.lookOf = m => {
    if (!m) return { material: 'none' };
    if (!chainOf(m).grounded) return { material: 'default-material' };
    return { material: 'ok', texture: texId(valueOf(m, 'TextureParameterValues', COLOUR, 'texture')),
      emissive: v4(valueOf(m, 'VectorParameterValues', EMI, 'vector')), point: v4(valueOf(m, 'VectorParameterValues', PLC, 'vector')),
      erosion: valueOf(m, 'ScalarParameterValues', EROSION, 'scalar'), clone: valueOf(m, 'ScalarParameterValues', CLONE, 'scalar') };
  };
  g.look = (comp, i) => g.lookOf(comp.GetMaterial(i));
  g.lookAll = comp => comp.mats.map(m => g.lookOf(m));

  function dynamic(p, parent, by) {
    const m = obj(p + '.MaterialInstanceDynamic_' + (++g.made + 2147476700), 'UMaterialInstanceDynamic', { kind: 'dynamic', by,
      Parent: parent && parent.kind !== 'dynamic' ? parent : null, asked: parent,
      ScalarParameterValues: [], VectorParameterValues: [], TextureParameterValues: [] });
    m.SetTextureParameterValue = function (n, t) {
      if (g.setThrows) throw new Error('stand-in: SetTextureParameterValue refused, a long engine message to fill the record of errors to its bound of characters ' + 'x'.repeat(60));
      g.calls.push(['set-texture', this.path, n, t && t.path]); put(this.TextureParameterValues, n, t);
    };
    m.SetVectorParameterValue = function (n, c) { g.calls.push(['set-vector', this.path, n, v4(c)]); put(this.VectorParameterValues, n, lc(v4(c))); };
    m.SetScalarParameterValue = function (n, v) { g.calls.push(['set-scalar', this.path, n, v]); put(this.ScalarParameterValues, n, v); };
    if (!opt.noK2Get) m.K2_GetVectorParameterValue = function (n) {
      // The engine's reader: own entries up the chain, then the base material's default; not found: (0, 0, 0, 1).
      const v = valueOf(this, 'VectorParameterValues', n, 'vector');
      return v ? lc(v4(v)) : lc([0, 0, 0, 1]);
    };
    g.mids.push(m);
    return m;
  }
  g.dynamic = dynamic;
  const meshComp = (name, mats, ownerPath) => {
    const c = obj(name, 'UMeshComponent', { mats: mats.slice(), sets: 0, ownerPath: ownerPath || '/Game/Maps/ShootingRange_P:PersistentLevel.' + name,
      GetNumMaterials() { g.reads++; return this.mats.length; }, GetMaterial(i) { return this.mats[i] || null; },
      SetMaterial(i, m) {
        if (this.dead) throw new Error('stand-in: SetMaterial on a dead component');
        g.calls.push(['set-material', name, i, m && m.path]); this.sets++;
        if (!opt.refuseSet) this.mats[i] = m;
      } });
    if (!opt.noCompRoutine) c.CreateDynamicMaterialInstance = function (i, src) {
      g.calls.push(['comp-mid', name, i]);
      const cur = this.mats[i] || null;
      if (cur && cur.kind === 'dynamic') return cur;
      const s = src || cur;
      if (!s) return null;
      if (s.kind === 'dynamic') return s;
      const mid = dynamic(this.ownerPath, opt.routineOtherParent ? engineDefault : s, 'component');
      this.mats[i] = mid;
      return mid;
    };
    return c;
  };
  // The game's own writer: a scalar written on all materials of a component, the way the engine does it.
  g.gameWriteScalar = (comp, n, v) => {
    for (let i = 0; i < comp.mats.length; i++) {
      let m = comp.mats[i];
      if (!m) continue;
      if (m.kind !== 'dynamic') { m = dynamic(comp.ownerPath, m, 'game'); comp.mats[i] = m; }
      m.SetScalarParameterValue(n, v);
    }
  };
  g.meshComp = meshComp;

  function makeWorld(tag) {
    const w = { tag, pawns: [], pucks: [], meshes: [], guns: [] };
    for (let i = 0; i < 3; i++) {
      const handMats = opt.handReversed ? [body2, body] : [body, body2];
      if (opt.handExtraPlain) handMats.push(plainMat);
      if (opt.handOther) handMats.push(otherMat);
      if (opt.handMany) handMats.push(body, body2, body, body2, body, body2);
      const pp = '/Game/Maps/ShootingRange_P:PersistentLevel.BP_RedeployThrow_Equipment_C_' + tag + i;
      const mesh = meshComp('ItemMesh_' + tag + i, handMats, pp + '.ItemMesh');
      // The second body's puck as threebody8 found it: the game's own dynamic instances in the slots.
      if ((opt.gameMids || []).includes(i)) { g.gameWriteScalar(mesh, 'Erosion Min', 0); g.gameWriteScalar(mesh, EROSION, 1); g.gameWriteScalar(mesh, CLONE, 0); }
      const puck = obj(pp, 'ABP_RedeployThrow_Equipment_C', { GetSlot: () => 32, K2_GetComponentsByClass: () => [mesh] });
      const gun = obj('/Game/Gun_' + tag + i, 'AGun', { GetSlot: () => 1, K2_GetComponentsByClass: () => [] });
      const pawn = obj('/Game/Pawn_' + tag + i, 'ABP_Spectre_Pawn_FT_C', { hand: gun, GetPrimaryEquippedItem() { return this.hand; } });
      pawn.AvatarState = { GetAllInventoryItems: () => ({ OutItems: [gun, puck] }) };
      w.pawns.push(pawn); w.pucks.push(puck); w.meshes.push(mesh); w.guns.push(gun);
    }
    w.states = [0, 1, 2].slice(0, g.bodies).map(i => ({ getPawn: () => w.pawns[i], getAvatarId: () => 'id' + i }));
    w.ps = { AvatarStates: w.states, GetNextUncontrolledAvatar: () => { g.reads++; return g.next === null ? null : w.pawns[g.next]; },
      GetActiveRedeployActor: () => g.actor };
    w.pc = { PlayerState: w.ps, K2_GetPawn: () => w.pawns[g.control], toString: () => '[ShootingRangeController_C_0]' };
    w.world = { world: tag };
    return w;
  }
  g.w = makeWorld('a');
  g.flightActor = () => {
    const p = '/Game/Maps/ShootingRange_P:PersistentLevel.GAP_RedeployThrowProjectile_C_' + (++g.made);
    return obj(p, 'AAbilityProjectile', { K2_GetComponentsByClass() { return [this.mesh]; }, mesh: meshComp('ProjectileMesh', [body2, body], p + '.ProjectileMesh') });
  };
  g.discActor = to => {
    const p = '/Game/Maps/ShootingRange_P:PersistentLevel.AC_DualityRedeployDisc_C_' + (++g.made);
    const d = obj(p, 'ASpectreStatefulActor', { K2_GetComponentsByClass() { return [this.mesh]; }, PawnToRedeploy: g.w.pawns[to] });
    const a = dynamic(p + '.PuckStaticMesh', body2, 'game'), b = dynamic(p + '.PuckStaticMesh', body, 'game');
    for (const m of [a, b]) put(m.VectorParameterValues, EMI, lc(DISC_EMISSIVE));
    d.mesh = meshComp('PuckStaticMesh', [a, b], p + '.PuckStaticMesh');
    return d;
  };
  // The ready pictures: the top half (BCL) for each body; the other half (BCL_02) only where a test puts one.
  for (const b of NAMES) g.files[READY + '/' + b + '/' + BCL + '.png'] = { w: 2048, h: 2048 };
  g.loaded = [];
  const R = {
    ImportFileAsTexture2D(world, file) {
      g.calls.push(['import', file, world === ctx.GWorld]);
      const f = g.files[file];
      if (!f || f.notPicture) return null;
      g.imported++;
      const t = obj('/Engine/Transient.Texture2D_' + (2147476800 + g.imported), 'UTexture2D', { Blueprint_GetSizeX: () => f.w, Blueprint_GetSizeY: () => f.h, from: file });
      g.loaded.push(t);
      return t;
    },
    ExportRenderTarget() { g.calls.push(['export']); }
  };
  const M = {
    CreateDynamicMaterialInstance(world, parent) {
      g.calls.push(['create-mid', parent && parent.path]);
      return dynamic('/Engine/Transient', parent, 'library');
    }
  };
  class FLinearColor { constructor() { this.R = 0; this.G = 0; this.B = 0; this.A = 0; } }
  const ctx = {
    GWorld: g.w.world, LocalRangeController: g.w.pc, UMeshComponent: {}, UKismetRenderingLibrary: R, UKismetMaterialLibrary: M, FLinearColor,
    LibJavascript: { GetNetMode: () => g.netMode },
    LibSystem: { GetPathName: o => o.path, GetFrameCount: () => g.frame },
    LibGameplay: { GetPlayerController: () => ctx.LocalRangeController, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => g.bodies }) },
    LibDuality: { GetRedeployDisc: () => g.disc },
    IsValidUObject: o => !o.dead,
    Date: { now: () => g.clock },
    setInterval: (fn, ms) => { const id = g.nextTimer++; g.timers.push({ id, fn, ms }); return id; },
    clearInterval: id => { g.timers = g.timers.filter(t => t.id !== id); },
    JSON, Math, Object, Array, String, Number, Set, Map, Error, RegExp, Symbol
  };
  ctx.global = ctx;
  vm.createContext(ctx);
  g.ctx = ctx;
  g.newWorld = (killOld) => {
    if (killOld) { for (const o of [].concat(g.w.pawns, g.w.pucks, g.w.meshes)) o.dead = true; }
    g.w = makeWorld('b' + (++g.made));
    ctx.GWorld = g.w.world; ctx.LocalRangeController = g.w.pc;
  };
  g.calls = [];
  return g;
}

// ---- helpers
function run(g, src, word, extra) {
  g.ctx.scriptStageWord = word;
  if (!extra || !extra.noLogs) g.ctx.scriptStageLogs = LOGS; else delete g.ctx.scriptStageLogs;
  if (extra && extra.root !== undefined) g.ctx.threeBodyPaintRoot = extra.root; else delete g.ctx.threeBodyPaintRoot;
  const s = vm.runInContext(src, g.ctx);
  g.replies = (g.replies || []).concat([s]);
  return s;
}
function parse(s) { try { return JSON.parse(s); } catch (e) { return { unparsed: String(s).slice(0, 200) }; } }
function step(g, n = 1, ms = 7) { for (let k = 0; k < n; k++) { g.frame++; g.clock += ms; for (const t of g.timers.slice()) t.fn(); } }
function keysOk(o, bad) {
  if (Array.isArray(o)) { o.forEach(x => keysOk(x, bad)); return bad; }
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (!/^[a-z0-9-]+$/.test(k)) bad.push(k); keysOk(o[k], bad); }
  return bad;
}
const J = x => JSON.stringify(x);
const rowOf = (st, part, slot) => ((st && st.slots) || []).find(x => x.part === part && x.slot === slot) || {};
const vectorWrites = (g, name, pathPart) => g.calls.filter(c => c[0] === 'set-vector' && c[2] === name && (!pathPart || c[1].includes(pathPart)));

// ---- the checks; returns the names of the failed ones
function checks(src) {
  const failed = [];
  let passed = 0;
  const check = (name, ok, detail) => { if (ok) passed++; else failed.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 300))); };
  const guard = (name, f) => { try { f(); } catch (e) { failed.push(name + ': threw ' + String(e && e.stack || e).slice(0, 300)); } };

  guard('source', () => {
    check('the step is under 65,535 bytes', Buffer.byteLength(src) < 65535, Buffer.byteLength(src));
    check('the step is plain ASCII with LF line ends', /^[\x09\x0a\x20-\x7e]*$/.test(src));
    const literals = (src.replace(/^\s*\/\/.*$/gm, '').match(/'(?:[^'\\\n]|\\.)*'/g) || []).join(' ');
    check('no folder or file-name part in a plain string literal (spelled in character codes)',
      !/puck-textures|runtime|ready|\.png|alpha|beta|omega|BCL|Point Light/.test(literals), literals.match(/puck-textures|runtime|ready|\.png|alpha|beta|omega|BCL|Point Light/));
    check('no routine that writes a file, a setting or a key binding is named',
      !/ExportRenderTarget|ExecuteConsoleCommand|SaveGame|SaveConfig|InputSettings|require\(|writeFile/.test(src.replace(/^\s*\/\/.*$/gm, '')));
    check('d: the step\'s HUE is mod/three-body-colours.js\'s HUE, number for number', HUE && same(hueOf(src), HUE), J([hueOf(src), HUE]));
  });

  guard('the stand-in itself', () => {
    const g = makeGame({ gameMids: [1] });
    const gm = g.w.meshes[1].mats[0];
    const lib = g.ctx.UKismetMaterialLibrary.CreateDynamicMaterialInstance(g.ctx.GWorld, gm);
    check('stand-in: an instance made of a dynamic instance has no parent and draws the default material', lib.Parent === null && g.lookOf(lib).material === 'default-material');
    check('stand-in: the game\'s instance on the second body draws its texture, Erosion Progress 1', same(g.lookOf(gm).texture, BCL) && g.lookOf(gm).erosion === 1, J(g.lookOf(gm)));
    check('stand-in: the base material\'s light is in no entry list', g.master.VectorParameterValues.length === 0 && near4(g.lookOf(g.body).emissive, DEF_EMISSIVE));
  });

  // ---- a. the first body: constants in both hand slots
  guard('a: the first body', () => {
    const g = makeGame();
    const m = g.w.meshes[0];
    const before = g.lookAll(m);
    const r = parse(run(g, src, ''));
    check('a: on (no word): installed, one timer, the folder from the logs folder', r.installed === true && g.timers.length === 1 && r['folder-source'] === 'logs-folder', J(r).slice(0, 300));
    const imports = g.calls.filter(c => c[0] === 'import');
    const wantFiles = [];
    for (const b of NAMES) for (const n of [BCL, BCL2]) wantFiles.push(READY + '/' + b + '/' + n + '.png');
    check('a: on: each body\'s two pictures asked for once, from ready/<body>/<texture name>.png, with the current world',
      same(imports.map(c => c[1]).sort(), wantFiles.slice().sort()) && imports.every(c => c[2] === true), J(imports.map(c => c[1])));
    const st0 = parse(run(g, src, 'state'));
    check('e: BCL loaded for each body; BCL_02 absent: not loaded and no error',
      NAMES.every(b => { const p = st0.bodies[b].pictures; const a = p.find(x => x.texture === BCL), c = p.find(x => x.texture === BCL2);
        return a && a.loaded && a.held && a.error === null && c && !c.loaded && c.error === null && c.optional === true; }), J(st0.bodies));
    let L = g.lookAll(m);
    check('a: LOOK top half (BCL): beta\'s picture on a grounded chain', L[0].material === 'ok' && L[0].texture === 'beta/' + BCL, J(L[0]));
    check('a: LOOK other half (BCL_02): the game\'s texture', L[1].material === 'ok' && L[1].texture === BCL2, J(L[1]));
    check('d: LOOK light (default emissive) on both shell slots: HUE[beta] x 10, the fourth number kept',
      near4(L[0].emissive, want('emissive', 1, DEF_EMISSIVE[3])) && near4(L[1].emissive, want('emissive', 1, DEF_EMISSIVE[3])), J([L[0].emissive, L[1].emissive]));
    check('d: LOOK point light untouched in mode emissive', same(L[0].point, before[0].point) && same(L[1].point, before[1].point));
    check('a: LOOK nothing else changed (erosion, clone filter)', L.every((x, i) => x.erosion === before[i].erosion && x.clone === before[i].clone));
    check('a: each slot holds an instance made by the component\'s routine, its parent the slot\'s constant, no library instance',
      m.mats[0].kind === 'dynamic' && m.mats[0].by === 'component' && m.mats[0].Parent === g.body &&
      m.mats[1].kind === 'dynamic' && m.mats[1].by === 'component' && m.mats[1].Parent === g.body2 && !g.calls.some(c => c[0] === 'create-mid'));
    let st = parse(run(g, src, 'state'));
    const r0 = rowOf(st, 'hand', 0), r1 = rowOf(st, 'hand', 1);
    check('a: state rows: route, paint (top half only), light, in the slot, reads back',
      r0.route === 'made-by-component' && r1.route === 'made-by-component' && r0.paint === true && r1.paint === false && r0.light === 'emissive' && r1.light === 'emissive' &&
      r0['in-slot'] === true && r1['in-slot'] === true && r0['reads-back'] === true && r1['reads-back'] === true && r0.shows === 'beta' && r1.shows === 'beta', J([r0, r1]));
    check('a: the waiting bodies\' items are not touched',
      [1, 2].every(i => g.w.meshes[i].sets === 0 && g.w.meshes[i].mats[0] === g.body && g.w.meshes[i].mats[1] === g.body2) && !g.calls.some(c => c[0] === 'comp-mid' && c[1] !== m.path));
    g.next = 2; step(g, 1);
    L = g.lookAll(m);
    check('a: a new choice (omega) shows at the next look, picture and light', L[0].texture === 'omega/' + BCL && L[1].texture === BCL2 &&
      near4(L[0].emissive, want('emissive', 2, DEF_EMISSIVE[3])) && near4(L[1].emissive, want('emissive', 2, DEF_EMISSIVE[3])), J(L));
    g.next = 1; step(g, 1);
    L = g.lookAll(m);
    check('a: and back (beta) at the next look', L[0].texture === 'beta/' + BCL && near4(L[1].emissive, want('emissive', 1, DEF_EMISSIVE[3])), J(L));
    check('a: the instances are made once, not per change', g.mids.filter(x => x.by === 'component').length === 2);
    check('a: no picture loaded twice (kept)', g.calls.filter(c => c[0] === 'import').length === 6);
    st = parse(run(g, src, 'state'));
    check('a: state: no error', st.errors && st.errors.count === 0, J(st.errors));
    check('a: state: every change is listed', st.changes && st.changes.total === 6 && st.changes.last.length === 6, st.changes && st.changes.total);
    const before2 = g.reads;
    for (const t of g.timers.slice()) t.fn();
    check('a: a second run of the timer in the same engine frame reads nothing', g.reads === before2, g.reads - before2);
    g.next = null; step(g, 1);
    check('a: no next body (a swap under way): the slots stay as they are', g.look(m, 0).texture === 'beta/' + BCL);
    g.next = 0; step(g, 1);
    check('a: the game names the body in control as next: the slots stay as they are', g.look(m, 0).texture === 'beta/' + BCL);
    g.next = 1; step(g, 1);
    const off = parse(run(g, src, 'off'));
    check('a: off: the constants are back in the slots exactly', m.mats[0] === g.body && m.mats[1] === g.body2 && m.mats.length === 2, J(m.mats.map(x => x.path)));
    check('a: off: the LOOK is the game\'s look before on', same(g.lookAll(m), before), J(g.lookAll(m)));
    check('a: off: no timer, inactive, the pictures let go', g.timers.length === 0 && off.report && off.report.active === false &&
      NAMES.every(b => off.report.bodies[b].pictures.every(p => !p.held)));
    check('a: off: the reply says how each slot went back', off.report && Array.isArray(off.report.restored) && off.report.restored.length === 2 &&
      off.report.restored.every(x => x.restored === true && x.how === 'slot-material-back'), J(off.report && off.report.restored));
    check('g: every reply is at most 6,900 bytes and ASCII', g.replies.every(s => s.length <= 6900 && /^[\x20-\x7e]*$/.test(s)), g.replies.map(s => s.length));
    const badKeys = [];
    for (const s of g.replies) keysOk(parse(s), badKeys);
    check('every reply label is lower-case and hyphenated', badKeys.length === 0, badKeys.slice(0, 5));
    const n = g.calls.length;
    step(g, 20);
    const sAfter = parse(run(g, src, 'state'));
    check('g: nothing held after off: state says ended, no slot, no picture held, nothing called', sAfter.active === false && sAfter['ended-why'] === 'off' &&
      sAfter.slots.length === 0 && NAMES.every(b => sAfter.bodies[b].pictures.every(p => !p.held)) && g.calls.length === n);
  });

  // ---- b. the second body: the game's own dynamic instances in the hand slots
  guard('b: the second body', () => {
    const g = makeGame({ gameMids: [1] });
    g.control = 1; g.next = 2;
    const m = g.w.meshes[1], mids = m.mats.slice();
    const before = g.lookAll(m);
    check('b: the stand-in: the game\'s instances carry Erosion Min 0, Erosion Progress 1, Clone Filter Weight 0',
      mids.every(x => x.kind === 'dynamic' && x.by === 'game' && x.ScalarParameterValues.length === 3) && before.every(x => x.erosion === 1 && x.clone === 0));
    run(g, src, 'on');
    let L = g.lookAll(m);
    check('b: LOOK: the picture ON the game\'s instance, never the default material', L[0].material === 'ok' && L[0].texture === 'omega/' + BCL, J(L[0]));
    check('b: LOOK: the other half keeps the game\'s texture, both take the light', L[1].material === 'ok' && L[1].texture === BCL2 &&
      near4(L[0].emissive, want('emissive', 2, DEF_EMISSIVE[3])) && near4(L[1].emissive, want('emissive', 2, DEF_EMISSIVE[3])), J(L));
    check('b: the instances in the slots are still the game\'s, nothing made, nothing set', m.mats[0] === mids[0] && m.mats[1] === mids[1] && m.sets === 0 &&
      !g.calls.some(c => c[0] === 'create-mid') && g.mids.filter(x => x.by !== 'game').length === 0);
    const st = parse(run(g, src, 'state'));
    check('b: state rows: route game-instance, reads back', ['0', '1'].every(i => rowOf(st, 'hand', +i).route === 'game-instance' && rowOf(st, 'hand', +i)['reads-back'] === true), J(st.slots));
    g.gameWriteScalar(m, EROSION, 0);
    check('b: the game\'s write of Erosion Progress 0 lands on its own instance in the slot', m.mats[0] === mids[0] && m.mats[1] === mids[1] && g.lookAll(m).every(x => x.erosion === 0));
    step(g, 10);
    check('b: still painted after the game\'s write', g.look(m, 0).texture === 'omega/' + BCL);
    const off = parse(run(g, src, 'off'));
    L = g.lookAll(m);
    check('b: off: the game\'s instances stay in the slots', m.mats[0] === mids[0] && m.mats[1] === mids[1] && m.sets === 0);
    check('b: off: LOOK texture the game\'s, Erosion Progress 0, Clone Filter Weight 0', L[0].texture === BCL && L[1].texture === BCL2 && L.every(x => x.erosion === 0 && x.clone === 0), J(L));
    check('b: off: LOOK lights the values before', L.every((x, i) => same(x.emissive, before[i].emissive) && same(x.point, before[i].point)), J(L));
    check('b: off: the reply says values back', off.report && off.report.restored.length === 2 && off.report.restored.every(x => x.restored === true && x.how === 'values-back'), J(off.report && off.report.restored));
  });

  // ---- c. the game writes into the instance the step made
  guard('c: the game writes into ours', () => {
    const g = makeGame();
    const m = g.w.meshes[0];
    const before = g.lookAll(m);
    run(g, src, 'on');
    const made = m.mats.slice();
    g.gameWriteScalar(m, CLONE, 0.5);
    check('c: the game\'s write lands in the instance the step made', m.mats[0] === made[0] && m.mats[1] === made[1] && g.lookAll(m).every(x => x.clone === 0.5));
    step(g, 10);
    const off = parse(run(g, src, 'off'));
    const L = g.lookAll(m);
    check('c: off: that instance stays in the slot with the game\'s value', m.mats[0] === made[0] && m.mats[1] === made[1] && L.every(x => x.clone === 0.5), J(m.mats.map(x => x.path)));
    check('c: off: LOOK the game\'s texture and the lights before', L[0].texture === BCL && L[1].texture === BCL2 &&
      L.every((x, i) => same(x.emissive, before[i].emissive) && same(x.point, before[i].point)), J(L));
    check('c: off: the reply says values back', off.report.restored.every(x => x.restored === true && x.how === 'values-back'), J(off.report.restored));
  });

  // ---- d. the light
  const MODES = { none: [], emissive: ['emissive'], point: ['point'], both: ['emissive', 'point'] };
  for (const mode of Object.keys(MODES)) guard('d: the light, mode ' + mode, () => {
    const has = k => MODES[mode].includes(k);
    const g = makeGame();
    g.ctx.threeBodyPaintLight = mode;
    const m = g.w.meshes[0];
    const before = g.lookAll(m);
    const r = parse(run(g, src, 'on'));
    check('d ' + mode + ': global.threeBodyPaintLight taken', r.light === mode && r.report && r.report.light.mode === mode && r.report.light.source === 'three-body-paint-light', J(r.report && r.report.light));
    let L = g.lookAll(m);
    check('d ' + mode + ': hand, both shell slots: the levers of the mode, the rest as before',
      L.every((x, i) => near4(x.emissive, has('emissive') ? want('emissive', 1, DEF_EMISSIVE[3]) : before[i].emissive) &&
        near4(x.point, has('point') ? want('point', 1, DEF_POINT[3]) : before[i].point)), J(L));
    check('d ' + mode + ': hand: the top half painted in every mode', L[0].texture === 'beta/' + BCL && L[1].texture === BCL2);
    const pawn = g.w.pawns[0];
    pawn.hand = g.w.pucks[0]; step(g, 1);
    g.actor = g.flightActor(); pawn.hand = g.w.guns[0]; step(g, 1);
    const fm = g.actor.mesh;
    L = g.lookAll(fm);
    check('d ' + mode + ': flight, both shell slots: the levers of the mode',
      L.every(x => near4(x.emissive, has('emissive') ? want('emissive', 1, DEF_EMISSIVE[3]) : DEF_EMISSIVE) && near4(x.point, has('point') ? want('point', 1, DEF_POINT[3]) : DEF_POINT)), J(L));
    g.disc = g.discActor(2);
    const dm = g.disc.mesh, dBefore = g.lookAll(dm);
    step(g, 1);
    L = g.lookAll(dm);
    check('d ' + mode + ': disc: Emissive Color is never written by this step, the game\'s stays', L.every(x => near4(x.emissive, DISC_EMISSIVE)) &&
      vectorWrites(g, EMI, 'AC_DualityRedeployDisc').length === 0, J(L));
    check('d ' + mode + ': disc: Point Light Color per the mode', L.every((x, i) => near4(x.point, has('point') ? want('point', 2, DEF_POINT[3]) : dBefore[i].point)), J(L));
    check('d ' + mode + ': disc: the top half (slot 1) painted, the other the game\'s', L[1].texture === 'omega/' + BCL && L[0].texture === BCL2, J(L));
    run(g, src, 'off');
    check('d ' + mode + ': off: hand, flight and disc LOOK as before', same(g.lookAll(m), before) && same(g.lookAll(dm), dBefore) &&
      fm.mats[0] === g.body2 && fm.mats[1] === g.body, J([g.lookAll(m), g.lookAll(dm)]));
  });
  guard('d: the light, default and words', () => {
    const g = makeGame();
    const m = g.w.meshes[0];
    const before = g.lookAll(m);
    let r = parse(run(g, src, 'on'));
    check('d: no global: emissive, from the default', r.light === 'emissive' && r.report.light.source === 'default');
    const g2 = makeGame();
    g2.ctx.threeBodyPaintLight = 'purple';
    r = parse(run(g2, src, 'on'));
    check('d: an unknown global: emissive, from the default', r.light === 'emissive' && r.report.light.source === 'default');
    r = parse(run(g, src, 'light-point'));
    let L = g.lookAll(m);
    check('d: light-point: taken', r.light === 'point' && r.took === true && r.report.light.mode === 'point', J(r).slice(0, 200));
    check('d: light-point: emissive back to before, point on both slots', L.every((x, i) => same(x.emissive, before[i].emissive) && near4(x.point, want('point', 1, DEF_POINT[3]))), J(L));
    run(g, src, 'light-both');
    L = g.lookAll(m);
    check('d: light-both: both levers on both slots', L.every(x => near4(x.emissive, want('emissive', 1, DEF_EMISSIVE[3])) && near4(x.point, want('point', 1, DEF_POINT[3]))), J(L));
    run(g, src, 'light-none');
    L = g.lookAll(m);
    check('d: light-none: both lights back to before, the picture stays', L.every((x, i) => same(x.emissive, before[i].emissive) && same(x.point, before[i].point)) &&
      L[0].texture === 'beta/' + BCL, J(L));
    const n = g.calls.length;
    r = parse(run(g, src, 'light-purple'));
    check('d: an unknown light word: an error, nothing done', /ERROR/.test(r.error || '') && g.calls.length === n);
    run(g, src, 'light-emissive');
    check('d: light-emissive: emissive on both slots again', g.lookAll(m).every(x => near4(x.emissive, want('emissive', 1, DEF_EMISSIVE[3]))));
    run(g, src, 'off');
    check('d: off after the words: LOOK as before, the constants back', same(g.lookAll(m), before) && m.mats[0] === g.body && m.mats[1] === g.body2, J(g.lookAll(m)));
    r = parse(run(g, src, 'light-both'));
    check('d: a light word after off: not active, nothing done', r.active === false && r.light === null);
  });

  // ---- e. the pictures
  guard('e: the other half painted where its picture lies', () => {
    const g = makeGame();
    g.files[READY + '/beta/' + BCL2 + '.png'] = { w: 2048, h: 2048 };
    const m = g.w.meshes[0];
    run(g, src, 'on');
    check('e: BCL_02 present (beta): the other half shows it', g.look(m, 1).texture === 'beta/' + BCL2 && g.look(m, 0).texture === 'beta/' + BCL, J(g.lookAll(m)));
    g.next = 2; step(g, 1);
    check('e: omega has no BCL_02: the other half back to the game\'s texture, omega\'s light on it', g.look(m, 1).texture === BCL2 &&
      near4(g.look(m, 1).emissive, want('emissive', 2, DEF_EMISSIVE[3])) && g.look(m, 0).texture === 'omega/' + BCL, J(g.lookAll(m)));
    const st = parse(run(g, src, 'state'));
    check('e: no error for the absent optional picture', st.errors.count === 0 && st.bodies.omega.pictures.find(p => p.texture === BCL2).error === null, J(st.errors));
  });
  guard('e: a body without its picture', () => {
    const g = makeGame();
    delete g.files[READY + '/beta/' + BCL + '.png'];
    g.files[READY + '/omega/' + BCL2 + '.png'] = { notPicture: true };
    g.next = 2;
    const m = g.w.meshes[0];
    run(g, src, 'on');
    check('e: omega: the top half painted', g.look(m, 0).texture === 'omega/' + BCL, J(g.lookAll(m)));
    g.next = 1; step(g, 1);
    const L = g.lookAll(m);
    check('e: beta has no BCL: the top half back to the game\'s texture, beta\'s light', L[0].texture === BCL && L[1].texture === BCL2 &&
      near4(L[0].emissive, want('emissive', 1, DEF_EMISSIVE[3])), J(L));
    const st = parse(run(g, src, 'state'));
    const bp = st.bodies.beta.pictures.find(p => p.texture === BCL);
    check('e: state: beta\'s BCL not loaded, with the reason', bp && !bp.loaded && /not loaded/.test(bp.error), J(bp));
    check('e: the pictures not loaded are not tried again', g.calls.filter(c => c[0] === 'import').length === 6);
    check('e: the row says no paint, the light still on', rowOf(st, 'hand', 0).paint === false && rowOf(st, 'hand', 0).light === 'emissive', J(rowOf(st, 'hand', 0)));
  });
  guard('e: a picture that is no longer alive', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    const of = (b, n) => g.loaded.filter(t => t.from === READY + '/' + b + '/' + n + '.png');
    for (const t of g.loaded) if (/\/omega\//.test(t.from)) t.dead = true;
    let st = parse(run(g, src, 'state'));
    const om = st.bodies.omega.pictures.find(x => x.texture === BCL) || {};
    check('e: state says a picture that is gone is not held', om.loaded === true && om.held === false && om.lost === 0, J(om));
    const be = st.bodies.beta.pictures.find(x => x.texture === BCL) || {};
    check('e: and the others are held', be.held === true && be.lost === 0, J(be));
    g.next = 2; step(g, 1);
    const t0 = g.lookOf(m.mats[0]);
    check('e: needed again: loaded again, the slot shows the new one', t0.texture === 'omega/' + BCL, J(t0));
    st = parse(run(g, src, 'state'));
    const om2 = st.bodies.omega.pictures.find(x => x.texture === BCL) || {};
    check('e: counted as lost once, held again, its size, no error', st.counts.lost === 1 && st.counts.loads === 7 && om2.lost === 1 && om2.held === true &&
      om2.error === null && om2.width === 2048 && om2.height === 2048 && st.errors.count === 0, [J(st.counts), J(om2)]);
    check('e: the file read exactly once more', of('omega', BCL).length === 2 && of('beta', BCL).length === 1 && of('alpha', BCL).length === 1);
    for (let k = 0; k < 6; k++) { for (const t of of('omega', BCL)) t.dead = true; step(g, 8); }
    st = parse(run(g, src, 'state'));
    const lostPic = st.bodies.omega.pictures.find(x => x.texture === BCL) || {};
    check('e: lost more than 3 times: not loaded again', of('omega', BCL).length === 4 && lostPic.lost === 4 && lostPic.held === false && /lost 4 times/.test(String(lostPic.error)),
      [of('omega', BCL).length, J(lostPic)]);
    check('e: its slot shows the game\'s texture again (not a gone one), the light stays', g.look(m, 0).texture === BCL && near4(g.look(m, 0).emissive, want('emissive', 2, DEF_EMISSIVE[3])), J(g.look(m, 0)));
    check('e: the reply stays under its bound', run(g, src, 'state').length <= 6900);
  });

  // ---- f. the slots in the other order, the thrown puck, the disc
  guard('f: the hand reversed and a slot without a colour texture', () => {
    const g = makeGame({ handReversed: true, handExtraPlain: true });
    run(g, src, 'on');
    const m = g.w.meshes[0], L = g.lookAll(m);
    check('f: slots in the other order: each by its own texture\'s name', L[0].texture === BCL2 && L[1].texture === 'beta/' + BCL &&
      near4(L[0].emissive, want('emissive', 1, DEF_EMISSIVE[3])), J(L));
    check('f: a slot whose material has no colour texture is left', m.mats[2] === g.plainMat);
  });
  guard('f: the thrown puck and the disc', () => {
    const g = makeGame();
    run(g, src, 'on');
    const pawn = g.w.pawns[0];
    pawn.hand = g.w.pucks[0]; step(g, 1);
    g.actor = g.flightActor(); pawn.hand = g.w.guns[0];
    g.next = 2;
    step(g, 1);
    const fm = g.actor.mesh;
    let L = g.lookAll(fm);
    check('f: thrown puck: slot 0 (Body_2) keeps the game\'s BCL_02, slot 1 shows BCL of the body chosen when it left the hand',
      L[0].texture === BCL2 && L[1].texture === 'beta/' + BCL && near4(L[0].emissive, want('emissive', 1, DEF_EMISSIVE[3])), J(L));
    check('f: thrown puck: instances made by the component\'s routine over its own constants', fm.mats[0].by === 'component' && fm.mats[0].Parent === g.body2 && fm.mats[1].Parent === g.body);
    g.disc = g.discActor(1);
    const dm = g.disc.mesh, mids = dm.mats.slice();
    step(g, 1);
    L = g.lookAll(dm);
    check('f: disc: slot 1 shows beta\'s BCL, slot 0 the game\'s BCL_02', L[1].texture === 'beta/' + BCL && L[0].texture === BCL2, J(L));
    check('f: disc: the game\'s own instances stay in the slots', dm.mats[0] === mids[0] && dm.mats[1] === mids[1] && dm.sets === 0);
    check('f: the thrown puck is given its constants back once it is no longer the subject', fm.mats[0] === g.body2 && fm.mats[1] === g.body && fm.mats.length === 2);
    g.disc.PawnToRedeploy = g.w.pawns[2]; step(g, 10);
    check('f: disc: its body changing (omega) shows', g.look(dm, 1).texture === 'omega/' + BCL);
    const off = parse(run(g, src, 'off'));
    L = g.lookAll(dm);
    check('f: off: the disc shows the game\'s textures and its own light', L[0].texture === BCL2 && L[1].texture === BCL && L.every(x => near4(x.emissive, DISC_EMISSIVE)), J(L));
    check('f: off: the hand too', g.w.meshes[0].mats[0] === g.body && g.w.meshes[0].mats[1] === g.body2);
    check('f: off: the reply lists what was put back', off.report && off.report.restored.length >= 2 && off.report.restored.every(x => x.restored === true || x.restored === 'not ours'), J(off.report && off.report.restored));
    check('f: the disc slots were never given a material', !g.calls.some(c => c[0] === 'set-material' && c[1] === 'PuckStaticMesh'));
  });
  guard('f: the thrown puck keeps its body for the whole flight', () => {
    const g = makeGame();
    run(g, src, 'on');
    const pawn = g.w.pawns[0];
    pawn.hand = g.w.pucks[0]; step(g, 1);
    g.actor = g.flightActor(); pawn.hand = g.w.guns[0]; step(g, 1);
    step(g, 200);
    g.next = 2; step(g, 10);
    check('f: a long flight keeps the body chosen when it left the hand', g.look(g.actor.mesh, 1).texture === 'beta/' + BCL, J(g.look(g.actor.mesh, 1)));
  });
  guard('f: thrown without the puck in hand just before', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.next = 2; step(g, 1);
    g.actor = g.flightActor(); step(g, 1);
    g.next = 1; step(g, 10);
    check('f: a flight met without the hand: the next body at first sight, fixed', g.look(g.actor.mesh, 1).texture === 'omega/' + BCL, J(g.look(g.actor.mesh, 1)));
  });
  guard('f: the game puts a new instance into a disc slot', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.actor = g.flightActor(); g.disc = g.discActor(1); step(g, 1);
    const dm = g.disc.mesh, oldMid = dm.mats[1];
    check('f: disc painted first', g.look(dm, 1).texture === 'beta/' + BCL);
    dm.mats[1] = g.dynamic(g.disc.path + '.PuckStaticMesh', g.body, 'game'); step(g, 10);
    check('f: the instance the game took out shows the game\'s texture again', g.lookOf(oldMid).texture === BCL, J(g.lookOf(oldMid)));
    check('f: the new instance is painted', g.look(dm, 1).texture === 'beta/' + BCL, J(g.look(dm, 1)));
  });

  // ---- variants of the engine
  guard('variant: the component routine missing', () => {
    const g = makeGame({ noCompRoutine: true });
    const m = g.w.meshes[0], before = g.lookAll(m);
    run(g, src, 'on');
    const st = parse(run(g, src, 'state'));
    check('variant no routine: the library route for a constant: made, put in the slot, parent the constant',
      m.mats[0].by === 'library' && m.mats[0].Parent === g.body && m.mats[1].Parent === g.body2 && rowOf(st, 'hand', 0).route === 'made-by-library', J(st.slots));
    check('variant no routine: LOOK painted', g.look(m, 0).material === 'ok' && g.look(m, 0).texture === 'beta/' + BCL);
    run(g, src, 'off');
    check('variant no routine: off: the constants back, LOOK as before', m.mats[0] === g.body && m.mats[1] === g.body2 && same(g.lookAll(m), before));
    const g2 = makeGame({ noCompRoutine: true, gameMids: [1] });
    g2.control = 1; g2.next = 2;
    const m2 = g2.w.meshes[1], mids = m2.mats.slice();
    run(g2, src, 'on');
    check('variant no routine, second body: never the library for a dynamic slot; LOOK the picture on the game\'s instance',
      !g2.calls.some(c => c[0] === 'create-mid') && m2.mats[0] === mids[0] && g2.look(m2, 0).material === 'ok' && g2.look(m2, 0).texture === 'omega/' + BCL, J(g2.look(m2, 0)));
  });
  guard('variant: the engine\'s vector reader missing', () => {
    const g = makeGame({ noK2Get: true });
    g.ctx.threeBodyPaintLight = 'both';
    const m = g.w.meshes[0], before = g.lookAll(m);
    run(g, src, 'on');
    g.actor = g.flightActor(); g.disc = g.discActor(2); step(g, 1);
    const st = parse(run(g, src, 'state'));
    check('variant no reader: no light written whose value before cannot be read', g.calls.filter(c => c[0] === 'set-vector').length === 0, J(g.calls.filter(c => c[0] === 'set-vector').slice(0, 2)));
    check('variant no reader: still painted', g.look(m, 0).texture === 'beta/' + BCL && g.look(g.disc.mesh, 1).texture === 'omega/' + BCL);
    check('variant no reader: LOOK lights as before', g.lookAll(m).every((x, i) => same(x.emissive, before[i].emissive) && same(x.point, before[i].point)));
    check('variant no reader: counted and listed, no error', st.counts['light-skipped'] >= 4 && rowOf(st, 'hand', 0)['light-skipped'] === 'emissive+point' && st.errors.count === 0, [J(st.counts), J(st.errors)]);
    run(g, src, 'off');
    check('variant no reader: off: constants back', m.mats[0] === g.body && m.mats[1] === g.body2);
  });
  guard('variant: the routine makes its instance of another material', () => {
    const g = makeGame({ routineOtherParent: true });
    const m = g.w.meshes[0], before = g.lookAll(m);
    run(g, src, 'on');
    const st = parse(run(g, src, 'state'));
    check('variant other parent: the slot gets its constant back and is left', m.mats[0] === g.body && m.mats[1] === g.body2 && same(g.lookAll(m), before) &&
      st.counts['not-taken'] === 2 && rowOf(st, 'hand', 0)['not-taken'] === true, [J(st.counts), J(g.lookAll(m))]);
  });
  guard('variant: a component that does not take SetMaterial (no routine)', () => {
    const g = makeGame({ noCompRoutine: true, refuseSet: true });
    const m = g.w.meshes[0], before = g.lookAll(m);
    run(g, src, 'on');
    const st = parse(run(g, src, 'state'));
    check('variant refused: an instance not in the slot is not written, the slot left', m.mats[0] === g.body && same(g.lookAll(m), before) &&
      st.counts['not-taken'] === 2 && !g.calls.some(c => c[0] === 'set-texture' || c[0] === 'set-vector'), J(st.counts));
  });

  // ---- g. bounds and endings
  // The game writes its texture back into the dynamic instance in the slot (nothing when the slot holds a constant).
  const resetTex = g => { const x = g.w.meshes[0].mats[0]; if (x.kind === 'dynamic') x.SetTextureParameterValue(COLOUR, g.T.BCL); };
  guard('g: written again now and then', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    let painted = 0;
    for (let k = 0; k < 30; k++) { resetTex(g); step(g, 286); if (g.look(m, 0).texture === 'beta/' + BCL) painted++; }
    const st = parse(run(g, src, 'state'));
    check('g: reset 30 times, 2 s apart: written again every time and not left', painted === 30 && st.counts['not-taken'] === 0 && st.counts.reapplied === 30, [painted, J(st.counts)]);
    const row = rowOf(st, 'hand', 0);
    check('g: the slot\'s row counts every one', row.reapplied === 30 && row['not-taken'] === false && row.shows === 'beta', J(row));
  });
  guard('g: 20 write-backs are written again, the 21st within 5 s leaves the slot', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    for (let k = 0; k < 20; k++) { resetTex(g); step(g, 8); }
    let st = parse(run(g, src, 'state'));
    check('g: after 20 within 5 s the slot still shows the picture', g.look(m, 0).texture === 'beta/' + BCL && st.counts['not-taken'] === 0 && st.counts.reapplied === 20, [J(g.look(m, 0)), J(st.counts)]);
    resetTex(g); step(g, 8);
    st = parse(run(g, src, 'state'));
    check('g: the 21st: given back (the constant in the slot) and left', m.mats[0] === g.body && g.look(m, 0).texture === BCL && st.counts['not-taken'] === 1, [m.mats[0].path, J(st.counts)]);
    const made = g.mids.length;
    step(g, 900);
    check('g: a slot that was left stays left', m.mats[0] === g.body && g.mids.length === made);
  });
  guard('g: the window slides', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    resetTex(g); step(g, 8);
    step(g, 543);
    for (let k = 0; k < 19; k++) { resetTex(g); step(g, 8); }
    let st = parse(run(g, src, 'state'));
    check('g: 20 within 5 s: still painted', g.look(m, 0).texture === 'beta/' + BCL && st.counts['not-taken'] === 0 && st.counts.reapplied === 20, J(st.counts));
    step(g, 30);
    resetTex(g); step(g, 8);
    st = parse(run(g, src, 'state'));
    check('g: the first fell out of the window: one more is still painted', g.look(m, 0).texture === 'beta/' + BCL && st.counts['not-taken'] === 0, J(st.counts));
    resetTex(g); step(g, 8);
    st = parse(run(g, src, 'state'));
    check('g: the 21st within the last 5 s leaves the slot', m.mats[0] === g.body && st.counts['not-taken'] === 1 && st.counts.reapplied === 22, [m.mats[0].path, J(st.counts)]);
  });
  guard('g: a slot whose material the game replaces', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    m.mats[0] = g.body; step(g, 10);
    check('g: the game put its constant back once: painted again in a new instance', g.look(m, 0).texture === 'beta/' + BCL && m.mats[0].Parent === g.body);
    for (let k = 0; k < 19; k++) { m.mats[0] = g.body; step(g, 8); }
    let st = parse(run(g, src, 'state'));
    check('g: replaced 20 times within 5 s: still painted', g.look(m, 0).texture === 'beta/' + BCL && st.counts['not-taken'] === 0 && st.counts['replaced-by-game'] === 20, J(st.counts));
    m.mats[0] = g.body; step(g, 8);
    st = parse(run(g, src, 'state'));
    check('g: the 21st within 5 s: the slot is left with the game\'s material', m.mats[0] === g.body && st.counts['not-taken'] === 1, [m.mats[0].path, J(st.counts)]);
    const made = g.mids.length;
    step(g, 900);
    check('g: and stays left', m.mats[0] === g.body && g.mids.length === made);
  });
  guard('g: a slot replaced now and then stays painted', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    let painted = 0;
    for (let k = 0; k < 30; k++) { m.mats[0] = g.body; step(g, 286); if (g.look(m, 0).texture === 'beta/' + BCL) painted++; }
    const st = parse(run(g, src, 'state'));
    check('g: replaced 30 times, 2 s apart: painted every time', painted === 30 && st.counts['not-taken'] === 0, [painted, J(st.counts)]);
  });
  guard('g: a new world', () => {
    const g = makeGame();
    run(g, src, 'on');
    const old = g.w;
    g.newWorld(false); step(g, 1);
    check('g: a new world: the step ends at its next look, the timer with it', g.timers.length === 0 && parse(run(g, src, 'state'))['ended-why'] === 'out-of-scope');
    check('g: a new world: what of the old one is still reachable is put back', old.meshes[0].mats[0] === g.body && old.meshes[0].mats[1] === g.body2);
    const r = parse(run(g, src, 'on'));
    check('g: on in the new world: installed, one timer, its hand painted', r.installed === true && g.timers.length === 1 && g.look(g.w.meshes[0], 0).texture === 'beta/' + BCL);
    const g2 = makeGame();
    run(g2, src, 'on');
    g2.newWorld(true); step(g2, 1);
    const st = parse(run(g2, src, 'state'));
    check('g: a new world whose objects are gone: no error, counted as gone, no timer', g2.timers.length === 0 && st.errors.count === 0 && st.counts.gone === 2, J(st.counts) + J(st.errors));
  });
  guard('g: a second on', () => {
    const g = makeGame();
    run(g, src, 'on');
    const first = g.w.meshes[0].mats.slice();
    const r = parse(run(g, src, 'on'));
    check('g: a second on: the earlier one put back and ended, one timer', r['disposed-earlier'] === true && g.timers.length === 1);
    const m = g.w.meshes[0];
    check('g: a second on: no slot holds an instance of the first, painted again', !m.mats.some(x => first.includes(x)) && g.look(m, 0).texture === 'beta/' + BCL);
    for (let k = 0; k < 3; k++) run(g, src, 'on');
    check('g: five ons: one timer', g.timers.length === 1);
  });
  guard('g: an item that goes away, a change of control', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.control = 1; g.next = 2; step(g, 1);
    check('g: control to beta: alpha\'s item given its constants back', g.w.meshes[0].mats[0] === g.body && g.w.meshes[0].mats[1] === g.body2);
    check('g: control to beta: beta\'s item shows omega', g.look(g.w.meshes[1], 0).texture === 'omega/' + BCL);
    g.w.pucks[1].dead = true; g.w.meshes[1].dead = true; step(g, 10);
    const st = parse(run(g, src, 'state'));
    check('g: an item that went away: forgotten without an error', st.errors.count === 0 && st.slots.length === 0 && st.counts.gone >= 2, J(st.counts) + J(st.errors));
    const off = parse(run(g, src, 'off'));
    check('g: off after that: no error, no timer', off.report.errors.count === 0 && g.timers.length === 0);
  });
  guard('g: a roster that is no longer the three', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.w.ps.AvatarStates = g.w.states.slice(0, 2); step(g, 10);
    const st = parse(run(g, src, 'state'));
    check('g: a changed roster ends the step and puts the hand back', st['ended-why'] === 'roster-changed' && g.timers.length === 0 && g.w.meshes[0].mats[0] === g.body, st['ended-why']);
  });
  guard('g: not a standalone game, another body count', () => {
    const g = makeGame();
    g.netMode = 1;
    const r = parse(run(g, src, 'on'));
    check('g: a net mode other than standalone: not installed, nothing loaded', r.installed === false && !g.calls.length && g.timers.length === 0);
    const g2 = makeGame();
    run(g2, src, 'on');
    g2.netMode = 1; step(g2, 10);
    check('g: the net mode changing ends the step', g2.timers.length === 0);
    const g3 = makeGame();
    g3.ctx.LibGameplay = Object.assign({}, g3.ctx.LibGameplay, { GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => 4 }) });
    const r3 = parse(run(g3, src, 'on'));
    check('g: GetMaxAvatarsPerPlayer() 4 with three bodies: not installed', r3.installed === false && g3.timers.length === 0 && !g3.calls.length);
    const g4 = makeGame({ bodies: 2 });
    const r4 = parse(run(g4, src, 'on'));
    check('g: two bodies: nothing installed, nothing loaded, no timer', r4.installed === false && r4.inert === true && g4.timers.length === 0 && !g4.calls.length);
    const g5 = makeGame();
    const r5 = parse(run(g5, src, 'paint'));
    check('g: an unknown word: an error, nothing done', /ERROR/.test(r5.error || '') && g5.timers.length === 0 && !g5.calls.length);
  });
  guard('g: the folder and the files', () => {
    const g = makeGame();
    run(g, src, 'on', { root: 'D:/Owner/Project' });
    const imports = g.calls.filter(c => c[0] === 'import').map(c => c[1]);
    check('g: global.threeBodyPaintRoot is taken before the logs folder', imports.length === 6 && imports.every(p => p.startsWith('D:/Owner/Project/runtime/puck-textures/ready/')), imports[0]);
    const g2 = makeGame();
    const r = parse(run(g2, src, 'on', { noLogs: true }));
    check('g: no folder known: not installed, nothing loaded, no timer', r.installed === false && !g2.calls.some(c => c[0] === 'import') && g2.timers.length === 0);
    const g3 = makeGame();
    const r3 = parse(run(g3, src, 'on', { root: 'C:/Fake/../Elsewhere' }));
    check('g: a folder with .. is refused', r3.installed === false && !g3.calls.some(c => c[0] === 'import'));
    const g4 = makeGame();
    run(g4, src, 'on');
    g4.w.pawns[0].hand = g4.w.pucks[0]; step(g4, 2);
    g4.actor = g4.flightActor(); g4.w.pawns[0].hand = g4.w.guns[0]; step(g4, 2);
    g4.disc = g4.discActor(2); step(g4, 20);
    g4.next = 2; step(g4, 2);
    run(g4, src, 'state'); run(g4, src, 'off');
    const files = g4.calls.filter(c => c[0] === 'import' || c[0] === 'export');
    check('g: every file the step names is under <project>/runtime/puck-textures/ready/, and it only reads',
      files.length > 0 && files.every(c => c[0] === 'import' && c[1].startsWith(READY + '/')), J(files.slice(0, 3)));
    const g5 = makeGame({ handOther: true });
    run(g5, src, 'on');
    check('g: a slot whose colour texture is another one is left, and no file is named after it',
      g5.w.meshes[0].mats[2] === g5.otherMat && !g5.calls.some(c => c[0] === 'import' && /T_Other/.test(c[1])));
  });
  guard('g: reply bounds under load', () => {
    const g = makeGame({ handMany: true });
    run(g, src, 'on');
    g.actor = g.flightActor(); step(g, 1);
    g.disc = g.discActor(2); g.actor = g.flightActor(); step(g, 1);
    for (let k = 0; k < 150; k++) { g.next = k % 2 ? 1 : 2; step(g, 1); }
    g.setThrows = true;
    for (let k = 0; k < 30; k++) { g.next = k % 2 ? 1 : 2; step(g, 1); }
    g.setThrows = false;
    const s = run(g, src, 'state'), st = parse(s);
    check('g: 300 changes and 30 errors: the state reply at most 6,900 bytes, with the totals', s.length <= 6900 && st.changes && st.changes.total >= 300 && st.errors.count >= 30, s.length);
    check('g: and says it was shortened', st.trimmed === true, s.length);
    check('g: the on reply too', run(g, src, 'on').length <= 6900);
  });
  // Added by the independent checker: four faults of its own that no check above caught.
  guard('g: the game\'s bare instances, a refused write, the world alone, the merged game', () => {
    const g = makeGame();
    const m = g.w.meshes[0];
    const bare = [g.dynamic(m.ownerPath, g.body, 'game'), g.dynamic(m.ownerPath, g.body2, 'game')];
    m.mats = bare.slice();
    run(g, src, 'on'); step(g, 10); run(g, src, 'off');
    check('g: the game\'s instances with no entries of their own: still in the slots after off, never a constant or nothing',
      m.mats[0] === bare[0] && m.mats[1] === bare[1] && m.sets === 0, J(m.mats.map(x => x && x.path)));
    const g2 = makeGame();
    g2.setThrows = true;
    run(g2, src, 'on');
    const st2 = parse(run(g2, src, 'state'));
    check('g: a texture write that throws: the record says the slot shows the game\'s look',
      st2.errors.count > 0 && rowOf(st2, 'hand', 0).shows === 'game' && rowOf(st2, 'hand', 0).paint === false, J(rowOf(st2, 'hand', 0)));
    const g3 = makeGame();
    run(g3, src, 'on');
    g3.ctx.GWorld = { world: 'other' }; step(g3, 1);
    check('g: a new world with the same controller: the step ends', g3.timers.length === 0);
    const g4 = makeGame();
    g4.ctx.Merged = true;
    const r4 = parse(run(g4, src, 'on'));
    check('g: in the merged game: not installed, nothing loaded', r4.installed === false && !g4.calls.length && g4.timers.length === 0);
    const g5 = makeGame();
    run(g5, src, 'on');
    g5.ctx.Merged = true; step(g5, 10);
    check('g: the merged game starting: the step ends and the hand is put back', g5.timers.length === 0 && g5.w.meshes[0].mats[0] === g5.body);
  });
  guard('the version', () => {
    const g = makeGame();
    run(g, src, 'on');
    check('state names version 3', parse(run(g, src, 'state')).version === 3);
  });

  return { passed, failed };
}

// ---- h. the old fault, seen by this stand-in: version 2 and version 3 in the second body's scenario
function secondBody(src) {
  const g = makeGame({ gameMids: [1] });
  g.control = 1; g.next = 2;
  const m = g.w.meshes[1];
  run(g, src, 'on');
  step(g, 10);
  const st = parse(run(g, src, 'state'));
  const row = rowOf(st, 'hand', 0);
  return { look: g.look(m, 0), readsBack: row['reads-back'], shows: row.shows };
}

// ---- faults put in on purpose (in memory); each must fail at least one check
const FAULTS = [
  // the instance (version 3)
  ['instanceOf: the parent check dropped', "&&read(()=>mid.Parent)===mat&&", "&&"],
  ['instanceOf: the check that the slot holds the instance dropped', "&&read(()=>r.comp.GetMaterial(r.slot))===mid))", "))"],
  ['the library route taken for a dynamic slot material (version 2\'s fault)', "if(isDynamic(mat)){r.obj=mat;r.made=false;r.route='game-instance';return mat;}",
    "if(isDynamic(mat)){const x=M.CreateDynamicMaterialInstance(GWorld,mat);r.comp.SetMaterial(r.slot,x);r.obj=x;r.made=true;r.constant=mat;r.route='made-by-library';counts.made++;return x;}"],
  ['the component routine never used', "if(typeof read(()=>r.comp.CreateDynamicMaterialInstance)==='function'){", "if(false){"],
  ['no library route when the routine is missing', "if(!isDynamic(mid)&&typeof read(()=>M.CreateDynamicMaterialInstance)==='function'){", "if(false){"],
  // the halves and the light
  ['the other half painted without a picture (the top half\'s picture on it)', "const pic=picture(target,r.texName,r.kind);",
    "const pic=picture(target,r.kind===OPTIONAL?r.texName.slice(0,-3):r.texName,r.kind);"],
  ['slots chosen by index, not by texture name', "const pic=picture(target,r.texName,r.kind);", "const pic=picture(target,Array.from(pictures[target].keys())[r.slot]||r.texName,r.kind);"],
  ['the light only on the painted slot', "const obj=hasPaint||levers.length?instanceOf(r):null;", "const obj=hasPaint?instanceOf(r):null;"],
  ['Emissive Color written on the disc', "part==='disc'?MODES[light].filter(k=>k!=='emissive'):MODES[light]", "MODES[light]"],
  ['the fourth number not kept', "Number.isFinite(alpha)?alpha:1", "1"],
  ['the point light at the emissive strength', "strength:30}", "strength:10}"],
  ['a HUE number off', "const HUE=[[1,0.9911,0.0018],[0,0.557,1]", "const HUE=[[1,0.9911,0.0018],[0,0.6,1]"],
  ['a light written although its value before could not be read', "const before=readLight(obj,k);", "const before=readLight(obj,k)||colour(0,0,0,1);"],
  ['the light word not applied', "  light=mode;\n  tick(true);", "  tick(true);"],
  ['global.threeBodyPaintLight ignored', "let light=typeof asked==='string'&&MODE_NAMES.includes(asked)?asked:DEFAULT_LIGHT;", "let light=DEFAULT_LIGHT;"],
  ['the default light is both', "DEFAULT_LIGHT='emissive'", "DEFAULT_LIGHT='both'"],
  ['a light dropped by a word not written back', "    if(r.obj&&valid(r.obj))r.obj.SetVectorParameterValue(LEVERS[k].name,r.lights[k].before);\n", ""],
  // give-back
  ['give-back does not write the texture back', "    if(r.paint!==null){\n     obj.SetTextureParameterValue(COLOUR,r.origTex);", "    if(r.paint!==null){\n"],
  ['give-back does not write a light back', "\n     obj.SetVectorParameterValue(LEVERS[k].name,r.lights[k].before);", ""],
  ['the constant put back although the game wrote an entry', "===obj&&onlyOurs(r)){", "===obj){"],
  ['the constant not put back when nothing else is in the instance', "if(ok===true&&r.made&&", "if(false&&"],
  ['a body without a picture keeps the previous body\'s picture', "    if(r.obj&&valid(r.obj))r.obj.SetTextureParameterValue(COLOUR,r.origTex);\n", ""],
  ['off does not put the slots back', "const had=ours(r),went=giveBack(r);", "const had=ours(r),went='skipped';"],
  ['a disc instance the game took out keeps our picture', "giveBack(r);forget(r,'replaced-by-game');", "forget(r,'replaced-by-game');"],
  // bounds
  ['the turned-too-often bound removed', "return list.length>MAX_REAPPLY;", "return false;"],
  ['a slot the game keeps writing back is written forever', "if(r.recent.length>MAX_REAPPLY){", "if(false){"],
  ['the bound on writing again counts over the record\'s whole life', "r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);r.recent.push(t);", "r.recent.push(t);"],
  ['the slot is left one write-back early', "if(r.recent.length>MAX_REAPPLY){", "if(r.recent.length>=MAX_REAPPLY){"],
  ['the window emptied when its oldest runs out, not sliding', "r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);", "if(r.recent.length&&t-r.recent[0]>=REAPPLY_WINDOW_MS)r.recent=[];"],
  ['no bound on the reply', "MAX_REPLY=6900", "MAX_REPLY=69000"],
  // the pictures
  ['pictures not kept (loaded at every look)', "  let m=map.get(name);\n  if(m){", "  let m=null;\n  if(m){"],
  ['a picture that is no longer alive is used as it is', "if(m.tex&&!valid(m.tex)){", "if(false){"],
  ['a lost picture is loaded again without bound', "if(m.lost<=MAX_RELOAD)load(m,b);", "if(true)load(m,b);"],
  ['state says held for a picture that is gone', "held:!!m.tex&&valid(m.tex),", "held:!!m.tex,"],
  ['a picture lost is not counted', "m.tex=null;m.loaded=false;m.lost++;counts.lost++;", "m.tex=null;m.loaded=false;"],
  ['a picture loaded again without its size', "m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}",
    "if(m.lost){m.width=null;m.height=null;}else{m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}}"],
  ['a missing optional picture reported as an error', "else m.error=m.optional?null:", "else m.error=m.optional?'ERROR: missing':"],
  // which body, when, scope
  ['a new choice not seen until the 50 ms check', "return [p,read(()=>ps.GetNextUncontrolledAvatar()),", "return [p,null,"],
  ['the hand shows the body in control', "subjects.push(['hand',item,next]);", "subjects.push(['hand',item,active]);"],
  ['the body in control taken as the next one', "const next=n!==null&&n!==active?n:null;", "const next=n;"],
  ['the thrown puck\'s body taken anew at every tick', "if(!flight||flight.actor!==actor){", "if(true){"],
  ['off leaves the timer running', "if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}", ""],
  ['a second on keeps the first', "if(existing){try{existing.dispose('replaced');earlier=true;}catch(e){earlier=bad(e);}}", ""],
  ['a new world not noticed', "if(!scoped()){dispose('out-of-scope');return;}", ""],
  ['a changed roster not noticed', "if(!intact()){dispose('roster-changed');return;}", ""],
  ['the net mode not checked', "LibJavascript.GetNetMode(world)===0&&", ""],
  ['the game state\'s body count not checked', "if(states.length!==3||cap!==3||", "if(states.length!==3||"],
  ['the folder taken as the logs folder itself', "root=logs.slice(0,logs.lastIndexOf('/'));", "root=logs;"],
  ['any colour texture taken for the puck\'s', "if(s.endsWith(BCL))return 'bcl';return null;", "return 'bcl';"],
  ['an item that went away is written to', "if(!valid(r.owner)||!valid(r.comp)){forget(r,'gone');continue;}", "if(!valid(r.owner)||!valid(r.comp)){r.comp.SetMaterial(r.slot,r.first);forget(r,'gone');continue;}"],
  ['pictures held after off', "for(const map of pictures)for(const m of map.values())m.tex=null;", ""]
];

const main = checks(SRC);
for (const f of main.failed) console.log('FAIL ' + f);
// h: the proof that the stand-in sees version 2's fault
let proofOk = false;
const V2 = v2Source();
if (!V2) console.log('PROOF h NOT RUN: version 2 could not be read (git show ' + V2_COMMIT + ' or --v2 <file>)');
else {
  const a = secondBody(V2), b = secondBody(SRC);
  console.log('PROOF h (second body, the game\'s instances in the hand slots): version 2 -> look ' + J(a.look) + ', its own read-back ' + J([a.shows, a.readsBack]));
  console.log('PROOF h: version 3 -> look ' + J(b.look) + ', its own read-back ' + J([b.shows, b.readsBack]));
  proofOk = a.look.material === 'default-material' && a.readsBack === true && b.look.material === 'ok' && b.look.texture === 'omega/' + BCL;
  console.log('PROOF h: ' + (proofOk ? 'the stand-in draws version 2 as the default material while version 2 says it reads back; version 3 shows the picture' : 'NOT SHOWN'));
}
let caught = 0;
for (const [name, from, to] of FAULTS) {
  if (SRC.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  const r = checks(SRC.replace(from, () => to));
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 140)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const ok = !main.failed.length && caught === FAULTS.length && proofOk;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught; proof h ' + (proofOk ? 'shown' : 'NOT shown') + (ok ? '' : ' -- NOT CLEAN'));
process.exit(ok ? 0 : 1);
