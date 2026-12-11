// Offline test of mod/candidate/three-body-puck-paint.js against stand-ins for the range, three bodies, their puck
// items, the thrown puck, the landed disc, and the engine's ImportFileAsTexture2D and CreateDynamicMaterialInstance.
// The stand-ins are ours (modelled on tools/test-three-body-puck-textures.cjs and on what threebody7c MEASURED: the
// puck in hand holds the constant instances MI_DualityPuck_Body and _Body_2 in that order, the thrown puck the same
// two in the other order, the landed disc a dynamic instance over each, again in the other order). This shows the
// step's logic (what it calls, with what, what it keeps, what it puts back, what it replies), not the engine's answers.
// No picture is read: the stand-in "files" are entries in a table, and nothing is written anywhere.
//
// After the checks against the step itself, the same checks run against copies of the step with a fault put in on
// purpose (in memory only); each copy must fail at least one check.
// usage: node tools/test-three-body-puck-paint.cjs [step file]
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT_DIR = path.join(__dirname, '..');
const FILE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT_DIR, 'mod/candidate/three-body-puck-paint.js');
const SRC = fs.readFileSync(FILE, 'utf8');

const PROJECT = 'C:/Fake/Repo';
const LOGS = PROJECT + '/logs';
const READY = PROJECT + '/runtime/puck-textures/ready';
const NAMES = ['alpha', 'beta', 'omega'];
const BCL = 'T_DualityPuck_BCL', BCL2 = 'T_DualityPuck_BCL_02';
const COLOUR = 'Base Color + Linework';

function makeGame(opt = {}) {
  const g = { clock: 100000, frame: 1000, timers: [], nextTimer: 1, calls: [], files: {}, made: 0, imported: 0, netMode: 0,
    control: 0, next: 1, actor: null, disc: null, bodies: opt.bodies || 3, reads: 0 };
  const obj = (p, cls, extra) => Object.assign({ path: p, cls, dead: false, toString() { return '[' + p.split('.').pop() + ' - <<' + cls + '>>]'; } }, extra || {});
  const tex = name => obj('/Game/Gameplay/Duality/Base/Textures/' + name + '.' + name, 'UTexture2D', { name, Blueprint_GetSizeX: () => 2048, Blueprint_GetSizeY: () => 2048 });
  const T = { BCL: tex(BCL), BCL2: tex(BCL2), LM: tex('T_DualityPuck_LightMasks'), FX: tex('T_DualityPuck_FXMasks') };
  g.T = T;
  const tp = (name, t) => ({ ParameterInfo: { Name: name }, ParameterValue: t });
  const setTex = function (name, t) {
    if (g.setThrows) throw new Error('stand-in: SetTextureParameterValue refused, a long engine message to fill the record of errors to its bound of characters ' + 'x'.repeat(60));
    g.calls.push(['set-texture', this.path, name, t && t.path]);
    const p = this.TextureParameterValues.find(v => v.ParameterInfo.Name === name);
    if (p) p.ParameterValue = t; else this.TextureParameterValues.push(tp(name, t));
  };
  const master = obj('/Game/Weapons/M_Spectre_Weapon_Master.M_Spectre_Weapon_Master', 'UMaterial', { TextureParameterValues: [] });
  const weaponMI = obj('/Game/Weapons/MI_Spectre_Weapon_Master.MI_Spectre_Weapon_Master', 'UMaterialInstanceConstant', { Parent: master, TextureParameterValues: [] });
  const body = obj('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body.MI_DualityPuck_Body', 'UMaterialInstanceConstant',
    { Parent: weaponMI, TextureParameterValues: [tp(COLOUR, T.BCL), tp('Light Masks', T.LM), tp('FX Masks', T.FX)] });
  const body2 = obj('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body_2.MI_DualityPuck_Body_2', 'UMaterialInstanceConstant',
    { Parent: weaponMI, TextureParameterValues: [tp(COLOUR, T.BCL2), tp('Light Masks', T.LM), tp('FX Masks', T.FX)] });
  const plainMat = obj('/Game/Other/MI_Plain.MI_Plain', 'UMaterialInstanceConstant', { Parent: master, TextureParameterValues: [tp('Light Masks', T.LM)] });
  // A material whose colour parameter holds a texture that is not one of the puck's two (added by the checker).
  const otherMat = obj('/Game/Other/MI_Other.MI_Other', 'UMaterialInstanceConstant', { Parent: master, TextureParameterValues: [tp(COLOUR, tex('T_Other_Diffuse'))] });
  g.body = body; g.body2 = body2; g.plainMat = plainMat; g.otherMat = otherMat;
  const gameMid = (where, parent) => {
    const m = obj('/Game/Maps/ShootingRange_P.ShootingRange_P:PersistentLevel.' + where + '.MaterialInstanceDynamic_' + (++g.made + 2147476700),
      'UMaterialInstanceDynamic', { Parent: parent, TextureParameterValues: [], VectorParameterValues: [] });
    m.SetTextureParameterValue = setTex;
    m.SetVectorParameterValue = function () {};
    return m;
  };
  const meshComp = (name, mats) => obj(name, 'UMeshComponent', { mats: mats.slice(), sets: 0,
    GetNumMaterials() { g.reads++; return this.mats.length; }, GetMaterial(i) { return this.mats[i] || null; },
    SetMaterial(i, m) { if (this.dead) throw new Error('stand-in: SetMaterial on a dead component'); g.calls.push(['set-material', name, i, m && m.path]); this.sets++; this.mats[i] = m; } });
  g.meshComp = meshComp; g.gameMid = gameMid;

  function makeWorld(tag) {
    const w = { tag, pawns: [], pucks: [], meshes: [], guns: [] };
    for (let i = 0; i < 3; i++) {
      const handMats = opt.handReversed ? [body2, body] : [body, body2];
      if (opt.handExtraPlain) handMats.push(plainMat);
      if (opt.handOther) handMats.push(otherMat);
      if (opt.handMany) handMats.push(body, body2, body, body2, body, body2);
      const mesh = meshComp('ItemMesh_' + tag + i, handMats);
      const puck = obj('/Game/Maps/ShootingRange_P:PersistentLevel.BP_RedeployThrow_Equipment_C_' + tag + i, 'ABP_RedeployThrow_Equipment_C', {
        GetSlot: () => 32, K2_GetComponentsByClass: () => [mesh] });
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
  g.flightActor = () => obj('/Game/Maps/ShootingRange_P:PersistentLevel.GAP_RedeployThrowProjectile_C_' + (++g.made), 'AAbilityProjectile', {
    K2_GetComponentsByClass() { return [this.mesh]; }, mesh: meshComp('ProjectileMesh', [body2, body]) });
  g.discActor = to => {
    const d = obj('/Game/Maps/ShootingRange_P:PersistentLevel.AC_DualityRedeployDisc_C_' + (++g.made), 'ASpectreStatefulActor', {
      K2_GetComponentsByClass() { return [this.mesh]; }, PawnToRedeploy: g.w.pawns[to] });
    d.mesh = meshComp('PuckStaticMesh', [gameMid('Disc.PuckStaticMesh', body2), gameMid('Disc.PuckStaticMesh', body)]);
    return d;
  };
  for (const b of NAMES) for (const n of [BCL, BCL2]) g.files[READY + '/' + b + '/' + n + '.png'] = { w: 2048, h: 2048 };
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
      const m = obj('/Engine/Transient.MaterialInstanceDynamic_ours_' + (++g.made), 'UMaterialInstanceDynamic', { Parent: parent, TextureParameterValues: [], ours: true });
      m.SetTextureParameterValue = setTex;
      return m;
    }
  };
  const ctx = {
    GWorld: g.w.world, LocalRangeController: g.w.pc, UMeshComponent: {}, UKismetRenderingLibrary: R, UKismetMaterialLibrary: M,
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
function effective(m) {
  for (let x = m, d = 0; x && d < 10; x = x.Parent, d++) {
    const p = (x.TextureParameterValues || []).find(v => v.ParameterInfo.Name === COLOUR);
    if (p) return p.ParameterValue;
  }
  return null;
}
// What a slot shows: '<body>/<texture>' for a picture of ours, else the game's texture name.
function shown(comp, i) {
  const t = effective(comp.GetMaterial(i));
  if (!t) return null;
  if (t.from) return t.from.slice(READY.length + 1).replace(/\.png$/, '');
  return t.name;
}
const ourMaterial = m => !!m && !!m.ours;
function keysOk(o, bad) {
  if (Array.isArray(o)) { o.forEach(x => keysOk(x, bad)); return bad; }
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (!/^[a-z0-9-]+$/.test(k)) bad.push(k); keysOk(o[k], bad); }
  return bad;
}

// ---- the checks; returns the names of the failed ones
function checks(src) {
  const failed = [];
  let passed = 0;
  const check = (name, ok, detail) => { if (ok) passed++; else failed.push(name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 300))); };
  const guard = (name, f) => { try { f(); } catch (e) { failed.push(name + ': threw ' + String(e && e.stack || e).slice(0, 300)); } };

  guard('source', () => {
    check('the step is under 65,535 bytes', Buffer.byteLength(src) < 65535, Buffer.byteLength(src));
    check('the step is plain ASCII with LF line ends', /^[\x09\x0a\x20-\x7e]*$/.test(src));
    const literals = (src.match(/'(?:[^'\\\n]|\\.)*'/g) || []).join(' ');
    check('no folder or file-name part in a plain string literal (spelled in character codes)',
      !/puck-textures|runtime|ready|\.png|alpha|beta|omega|BCL/.test(literals), literals.match(/puck-textures|runtime|ready|\.png|alpha|beta|omega|BCL/));
    check('no routine that writes a file, a setting or a key binding is named',
      !/ExportRenderTarget|ExecuteConsoleCommand|SaveGame|SaveConfig|InputSettings|require\(|writeFile/.test(src.replace(/^\s*\/\/.*$/gm, '')));
  });

  guard('install and the hand', () => {
    const g = makeGame();
    const r = parse(run(g, src, ''));
    check('on (no word): installed', r.installed === true, JSON.stringify(r).slice(0, 300));
    check('on: one timer', g.timers.length === 1, g.timers.length);
    check('on: the folder from the logs folder', r['folder-source'] === 'logs-folder');
    const imports = g.calls.filter(c => c[0] === 'import').map(c => c[1]);
    const want = [];
    for (const b of NAMES) for (const n of [BCL, BCL2]) want.push(READY + '/' + b + '/' + n + '.png');
    check('on: each body\'s two pictures loaded once, from ready/<body>/<texture name>.png', JSON.stringify(imports.slice().sort()) === JSON.stringify(want.slice().sort()), imports);
    check('on: loaded with the current world', g.calls.filter(c => c[0] === 'import').every(c => c[2] === true));
    const m = g.w.meshes[0];
    check('hand (alpha in control, beta next): slot 0 shows beta\'s BCL, slot 1 beta\'s BCL_02', shown(m, 0) === 'beta/' + BCL && shown(m, 1) === 'beta/' + BCL2, [shown(m, 0), shown(m, 1)]);
    check('hand: each slot holds an instance of ours over the game\'s own material', ourMaterial(m.mats[0]) && m.mats[0].Parent === g.body && ourMaterial(m.mats[1]) && m.mats[1].Parent === g.body2);
    check('hand: the waiting bodies\' items are not touched', g.w.meshes[1].sets === 0 && g.w.meshes[2].sets === 0);
    // the choice followed within one look
    g.next = 2; step(g, 1);
    check('a new choice (omega) shows at the next look', shown(m, 0) === 'omega/' + BCL && shown(m, 1) === 'omega/' + BCL2, [shown(m, 0), shown(m, 1)]);
    g.next = 1; step(g, 1);
    check('and back (beta) at the next look', shown(m, 0) === 'beta/' + BCL && shown(m, 1) === 'beta/' + BCL2);
    check('the instances are reused, not made anew per change', g.calls.filter(c => c[0] === 'create-mid').length === 2);
    check('no picture loaded twice (kept)', g.calls.filter(c => c[0] === 'import').length === 6);
    const st = parse(run(g, src, 'state'));
    check('state: every picture loaded and held', NAMES.every(b => st.bodies && st.bodies[b].pictures.length === 2 && st.bodies[b].pictures.every(p => p.loaded && p.held)));
    check('state: the slots say what they show now', st.slots && st.slots.length === 2 && st.slots.every(s => s.shows === 'beta' && s['holds-ours'] === true && s['reads-back'] === true), JSON.stringify(st.slots));
    check('state: every change is listed', st.changes && st.changes.total === 6 && st.changes.last.length === 6, st.changes && st.changes.total);
    check('state: no error', st.errors && st.errors.count === 0, JSON.stringify(st.errors));
    // one look per engine frame
    const before = g.reads;
    for (const t of g.timers.slice()) t.fn();
    check('a second run of the timer in the same engine frame reads nothing', g.reads === before, g.reads - before);
    // no target during a swap: left as it is
    g.next = null; step(g, 1);
    check('no next body (a swap under way): the slots stay as they are', shown(m, 0) === 'beta/' + BCL);
    g.next = 1; step(g, 1);
    // the game puts its own material back: written again at the next check
    m.mats[0] = g.body; step(g, 10);
    check('a slot the game set back is painted again at the next check', shown(m, 0) === 'beta/' + BCL && ourMaterial(m.mats[0]));
    // the reply of every word in bounds and labelled
    const off = parse(run(g, src, 'off'));
    check('off: the hand\'s slots hold the game\'s own materials again', m.mats[0] === g.body && m.mats[1] === g.body2, [m.mats[0].path, m.mats[1].path]);
    check('off: no timer', g.timers.length === 0);
    check('off: inactive, and the pictures let go', off.report && off.report.active === false && NAMES.every(b => off.report.bodies[b].pictures.every(p => !p.held)));
    check('every reply is under 7,000 bytes and ASCII', g.replies.every(s => s.length < 7000 && /^[\x20-\x7e]*$/.test(s)), g.replies.map(s => s.length));
    const badKeys = [];
    for (const s of g.replies) keysOk(parse(s), badKeys);
    check('every reply label is lower-case and hyphenated', badKeys.length === 0, badKeys.slice(0, 5));
    const sAfter = parse(run(g, src, 'state'));
    check('state after off: says ended, no slot listed', sAfter.active === false && sAfter['ended-why'] === 'off' && sAfter.slots.length === 0);
  });

  guard('the hand reversed and a slot without a colour texture', () => {
    const g = makeGame({ handReversed: true, handExtraPlain: true });
    run(g, src, 'on');
    const m = g.w.meshes[0];
    check('a hand whose slots are in the other order: each slot by its own texture\'s name', shown(m, 0) === 'beta/' + BCL2 && shown(m, 1) === 'beta/' + BCL, [shown(m, 0), shown(m, 1)]);
    check('a slot whose material has no colour texture is left', m.mats[2] === g.plainMat);
  });

  guard('the thrown puck and the disc', () => {
    const g = makeGame();
    run(g, src, 'on');
    const pawn = g.w.pawns[0];
    pawn.hand = g.w.pucks[0]; step(g, 1);                // the puck in hand, beta next
    g.actor = g.flightActor(); pawn.hand = g.w.guns[0];  // thrown
    g.next = 2;                                          // the choice changes after the throw
    step(g, 1);
    const fm = g.actor.mesh;
    check('thrown puck: slot 0 (MI_DualityPuck_Body_2) shows BCL_02, slot 1 shows BCL, of the body chosen when it left the hand',
      shown(fm, 0) === 'beta/' + BCL2 && shown(fm, 1) === 'beta/' + BCL, [shown(fm, 0), shown(fm, 1)]);
    check('thrown puck: instances of ours over its own materials', fm.mats[0].Parent === g.body2 && fm.mats[1].Parent === g.body);
    g.disc = g.discActor(1);
    const dm = g.disc.mesh, mids = dm.mats.slice();
    step(g, 1);
    check('disc: slot 0 shows BCL_02, slot 1 BCL, of the disc\'s body (beta)', shown(dm, 0) === 'beta/' + BCL2 && shown(dm, 1) === 'beta/' + BCL, [shown(dm, 0), shown(dm, 1)]);
    check('disc: the game\'s own instances stay in the slots (the colour step writes into them)', dm.mats[0] === mids[0] && dm.mats[1] === mids[1] && dm.sets === 0);
    check('the thrown puck is given its own materials back once it is no longer the subject', fm.mats[0] === g.body2 && fm.mats[1] === g.body);
    g.disc.PawnToRedeploy = g.w.pawns[2]; step(g, 10);
    check('disc: its body changing (omega) shows', shown(dm, 0) === 'omega/' + BCL2);
    const off = parse(run(g, src, 'off'));
    check('off: the disc\'s instances show the game\'s own textures again', effective(dm.mats[0]) === g.T.BCL2 && effective(dm.mats[1]) === g.T.BCL);
    check('off: the hand too', g.w.meshes[0].mats[0] === g.body && g.w.meshes[0].mats[1] === g.body2);
    check('off: the reply lists what was put back', off.report && Array.isArray(off.report.restored) && off.report.restored.length >= 2 && off.report.restored.every(x => x.restored === true || x.restored === 'not ours'), JSON.stringify(off.report && off.report.restored));
    check('the disc slots were written with the texture parameter, never with SetMaterial', !g.calls.some(c => c[0] === 'set-material' && c[1] === 'PuckStaticMesh'));
  });

  guard('a body with no file, a file the engine cannot load', () => {
    const g = makeGame();
    delete g.files[READY + '/beta/' + BCL + '.png'];
    delete g.files[READY + '/beta/' + BCL2 + '.png'];
    g.files[READY + '/omega/' + BCL2 + '.png'] = { notPicture: true };
    g.next = 2;
    run(g, src, 'on');
    const m = g.w.meshes[0];
    check('omega with one picture the engine cannot load: that slot keeps the game\'s look, the other shows omega\'s',
      shown(m, 0) === 'omega/' + BCL && m.mats[1] === g.body2, [shown(m, 0), m.mats[1].path]);
    g.next = 1; step(g, 1);
    check('beta with no files: both slots back to the game\'s own materials', m.mats[0] === g.body && m.mats[1] === g.body2, [m.mats[0].path, m.mats[1].path]);
    const st = parse(run(g, src, 'state'));
    const beta = st.bodies.beta.pictures, omega = st.bodies.omega.pictures;
    check('state: beta\'s two pictures not loaded, each with the reason', beta.length === 2 && beta.every(p => !p.loaded && /not loaded/.test(p.error)));
    check('state: omega\'s BCL_02 not loaded, its BCL loaded', omega.some(p => p.texture === BCL2 && !p.loaded && p.error) && omega.some(p => p.texture === BCL && p.loaded));
    check('state: the pictures not loaded are not tried again', g.calls.filter(c => c[0] === 'import').length === 6);
    check('state: the slots say they show the game\'s look', st.slots.every(s => s.shows === 'game'));
  });

  guard('a new world', () => {
    const g = makeGame();
    run(g, src, 'on');
    const old = g.w;
    g.newWorld(false); step(g, 1);
    check('a new world: the step ends at its next look, the timer with it', g.timers.length === 0 && parse(run(g, src, 'state'))['ended-why'] === 'out-of-scope');
    check('a new world: what of the old one is still reachable is put back', old.meshes[0].mats[0] === g.body && old.meshes[0].mats[1] === g.body2);
    const r = parse(run(g, src, 'on'));
    check('on in the new world: installed, one timer', r.installed === true && g.timers.length === 1);
    check('on in the new world: its hand painted', shown(g.w.meshes[0], 0) === 'beta/' + BCL);
    // the old world's objects gone before the look
    const g2 = makeGame();
    run(g2, src, 'on');
    g2.newWorld(true); step(g2, 1);
    const st = parse(run(g2, src, 'state'));
    check('a new world whose objects are gone: no error, counted as gone, no timer', g2.timers.length === 0 && st.errors.count === 0 && st.counts.gone === 2, JSON.stringify(st.counts) + JSON.stringify(st.errors));
  });

  guard('a second on', () => {
    const g = makeGame();
    run(g, src, 'on');
    const firstMids = g.w.meshes[0].mats.slice();
    const r = parse(run(g, src, 'on'));
    check('a second on: the earlier one put back and ended, one timer', r['disposed-earlier'] === true && g.timers.length === 1);
    const m = g.w.meshes[0];
    check('a second on: no slot holds an instance of the first', !m.mats.some(x => firstMids.includes(x)) && shown(m, 0) === 'beta/' + BCL);
    for (let k = 0; k < 3; k++) run(g, src, 'on');
    check('five ons: one timer', g.timers.length === 1);
  });

  guard('an item that goes away, a change of control', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.control = 1; g.next = 2; step(g, 1);
    check('control to beta: alpha\'s item given its own materials back', g.w.meshes[0].mats[0] === g.body && g.w.meshes[0].mats[1] === g.body2);
    check('control to beta: beta\'s item shows omega', shown(g.w.meshes[1], 0) === 'omega/' + BCL);
    g.w.pucks[1].dead = true; g.w.meshes[1].dead = true; step(g, 10);   // noticed at the next 50 ms check
    const st = parse(run(g, src, 'state'));
    check('an item that went away: forgotten without an error', st.errors.count === 0 && st.slots.length === 0 && st.counts.gone >= 2, JSON.stringify(st.counts) + JSON.stringify(st.errors));
    const off = parse(run(g, src, 'off'));
    check('off after that: no error, no timer', off.report.errors.count === 0 && g.timers.length === 0);
  });

  guard('the folder', () => {
    const g = makeGame();
    run(g, src, 'on', { root: 'D:/Owner/Project' });
    const imports = g.calls.filter(c => c[0] === 'import').map(c => c[1]);
    check('global.threeBodyPaintRoot is taken before the logs folder', imports.length === 6 && imports.every(p => p.startsWith('D:/Owner/Project/runtime/puck-textures/ready/')), imports[0]);
    const g2 = makeGame();
    const r = parse(run(g2, src, 'on', { noLogs: true }));
    check('no folder known: not installed, nothing loaded, no timer', r.installed === false && !g2.calls.some(c => c[0] === 'import') && g2.timers.length === 0);
    const g3 = makeGame();
    const r3 = parse(run(g3, src, 'on', { root: 'C:/Fake/../Elsewhere' }));
    check('a folder with .. is refused', r3.installed === false && !g3.calls.some(c => c[0] === 'import'));
  });

  guard('nothing read or written outside runtime/puck-textures', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.w.pawns[0].hand = g.w.pucks[0]; step(g, 2);
    g.actor = g.flightActor(); g.w.pawns[0].hand = g.w.guns[0]; step(g, 2);
    g.disc = g.discActor(2); step(g, 20);
    g.next = 2; step(g, 2);
    run(g, src, 'state'); run(g, src, 'off');
    const files = g.calls.filter(c => c[0] === 'import' || c[0] === 'export');
    check('every file the step names is under <project>/runtime/puck-textures/ready/, and it only reads',
      files.length > 0 && files.every(c => c[0] === 'import' && c[1].startsWith(READY + '/')), JSON.stringify(files.slice(0, 3)));
  });

  guard('two bodies, an unknown word', () => {
    const g = makeGame({ bodies: 2 });
    const r = parse(run(g, src, 'on'));
    check('two bodies: nothing installed, nothing loaded, no timer', r.installed === false && r.inert === true && g.timers.length === 0 && !g.calls.length);
    const g2 = makeGame();
    const r2 = parse(run(g2, src, 'paint'));
    check('an unknown word: an error, nothing done', /ERROR/.test(r2.error || '') && g2.timers.length === 0 && !g2.calls.length);
  });

  guard('reply bounds under load', () => {
    const g = makeGame({ handMany: true });               // eight colour slots in the hand
    run(g, src, 'on');
    g.actor = g.flightActor(); step(g, 1);
    g.disc = g.discActor(2); g.actor = g.flightActor(); step(g, 1);
    for (let k = 0; k < 150; k++) { g.next = k % 2 ? 1 : 2; step(g, 1); }
    g.setThrows = true;
    for (let k = 0; k < 30; k++) { g.next = k % 2 ? 1 : 2; step(g, 1); }
    g.setThrows = false;
    const s = run(g, src, 'state'), st = parse(s);
    check('300 changes and 30 errors: the state reply stays under 7,000 bytes, with the totals', s.length < 7000 && st.changes && st.changes.total >= 300 && st.errors.count >= 30, s.length);
    check('and says it was shortened', st.trimmed === true, s.length + ' ' + (st.slots && st.slots.length) + ' ' + JSON.stringify(st.errors).length);
    const s2 = run(g, src, 'on');
    check('the on reply too', s2.length < 7000, s2.length);
  });

  // ---- added by the independent checker: faults it planted that no check above caught
  guard('checker: the thrown puck keeps its body for the whole flight', () => {
    const g = makeGame();
    run(g, src, 'on');
    const pawn = g.w.pawns[0];
    pawn.hand = g.w.pucks[0]; step(g, 1);                // beta next
    g.actor = g.flightActor(); pawn.hand = g.w.guns[0]; step(g, 1);
    step(g, 200);                                        // 1.4 s of flight, past the 1000 ms memory of the hand
    g.next = 2; step(g, 10);                             // the choice changes during the flight
    check('checker: a long flight keeps the body chosen when it left the hand', shown(g.actor.mesh, 0) === 'beta/' + BCL2, shown(g.actor.mesh, 0));
  });
  guard('checker: a slot the game keeps setting back is left after its bound', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    for (let k = 0; k < 25; k++) { m.mats[0] = g.body; step(g, 8); }
    step(g, 8);
    const st = parse(run(g, src, 'state'));
    check('checker: after more than 20 write-backs the slot is left with the game\'s material', m.mats[0] === g.body && st.counts && st.counts['not-taken'] === 1, [m.mats[0].path, JSON.stringify(st.counts)]);
  });
  guard('checker: a roster that is no longer the three', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.w.ps.AvatarStates = g.w.states.slice(0, 2); step(g, 10);
    const st = parse(run(g, src, 'state'));
    check('checker: a changed roster ends the step and puts the hand back', st['ended-why'] === 'roster-changed' && g.timers.length === 0 && g.w.meshes[0].mats[0] === g.body, st['ended-why']);
  });
  guard('checker: not a standalone game', () => {
    const g = makeGame();
    g.netMode = 1;
    const r = parse(run(g, src, 'on'));
    check('checker: a net mode other than standalone: not installed, nothing loaded', r.installed === false && !g.calls.length && g.timers.length === 0);
    const g2 = makeGame();
    run(g2, src, 'on');
    g2.netMode = 1; step(g2, 10);                      // not part of the look's signature: noticed at the next 50 ms check
    check('checker: the net mode changing ends the step', g2.timers.length === 0);
  });
  guard('checker: a game state that allows other than three bodies', () => {
    const g = makeGame();
    g.ctx.LibGameplay = Object.assign({}, g.ctx.LibGameplay, { GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => 4 }) });
    const r = parse(run(g, src, 'on'));
    check('checker: GetMaxAvatarsPerPlayer() 4 with three bodies: not installed', r.installed === false && g.timers.length === 0 && !g.calls.length);
  });
  guard('checker: the game puts a new instance into a disc slot', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.actor = g.flightActor(); g.disc = g.discActor(1); step(g, 1);
    const dm = g.disc.mesh, oldMid = dm.mats[0];
    check('checker: disc painted first', shown(dm, 0) === 'beta/' + BCL2);
    dm.mats[0] = g.gameMid('Disc.PuckStaticMesh', g.body2); step(g, 10);
    check('checker: the instance the game took out shows the game\'s texture again', effective(oldMid) === g.T.BCL2, oldMid.TextureParameterValues.map(v => v.ParameterValue && v.ParameterValue.path));
    check('checker: the new instance is painted', shown(dm, 0) === 'beta/' + BCL2, shown(dm, 0));
  });
  guard('checker: the game names the body in control as the next one', () => {
    const g = makeGame();
    run(g, src, 'on');
    g.next = 0; step(g, 1);
    check('checker: next = the body in control: the slots stay as they are', shown(g.w.meshes[0], 0) === 'beta/' + BCL, shown(g.w.meshes[0], 0));
  });
  guard('checker: a colour texture that is not the puck\'s', () => {
    const g = makeGame({ handOther: true });
    run(g, src, 'on');
    const m = g.w.meshes[0];
    check('checker: a slot whose colour texture is another one is left, and no file is named after it',
      m.mats[2] === g.otherMat && !g.calls.some(c => c[0] === 'import' && /T_Other/.test(c[1])));
  });

  // ---- version 2 of the step: the bound on writing a slot again counts within 5 s, and a picture is asked whether it
  // is still alive before every use
  guard('v2: a slot the game sets back now and then stays painted', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    let painted = 0;
    for (let k = 0; k < 30; k++) { m.mats[0] = g.body; step(g, 286); if (shown(m, 0) === 'beta/' + BCL) painted++; }   // 286 looks of 7 ms: 2 s apart
    const st = parse(run(g, src, 'state'));
    check('v2: set back 30 times, 2 s apart: painted again every time and not left', painted === 30 && st.counts['not-taken'] === 0 && st.counts.reapplied === 30,
      [painted, JSON.stringify(st.counts)]);
    const row = (st.slots || []).find(x => x.part === 'hand' && x.slot === 0) || {};
    check('v2: the slot\'s row counts every one of them', row.reapplied === 30 && row['not-taken'] === false && row.shows === 'beta', JSON.stringify(row));
  });
  guard('v2: 20 set-backs in a row are still painted, the 21st leaves the slot', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    for (let k = 0; k < 20; k++) { m.mats[0] = g.body; step(g, 8); }
    let st = parse(run(g, src, 'state'));
    check('v2: after 20 set-backs within 5 s the slot still shows the picture', shown(m, 0) === 'beta/' + BCL && st.counts['not-taken'] === 0 && st.counts.reapplied === 20,
      [shown(m, 0), JSON.stringify(st.counts)]);
    m.mats[0] = g.body; step(g, 8);
    st = parse(run(g, src, 'state'));
    check('v2: the 21st within 5 s: given back and left', m.mats[0] === g.body && st.counts['not-taken'] === 1, [m.mats[0].path, JSON.stringify(st.counts)]);
    step(g, 900);                                      // more than 5 s later the slot is still left (until its record goes)
    check('v2: a slot that was left stays left', m.mats[0] === g.body && m.sets === 21 + 1, m.sets);
  });
  guard('v2: the window slides (second checker)', () => {
    // One set-back, then 19 more about 3.8 s later (20 within 5 s: still painted); once the first is more than 5 s
    // old, two more: the second of them is the 21st within 5 s and the slot is left. A window that is emptied when
    // its oldest entry runs out (instead of letting each entry go on its own) would let these through.
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    m.mats[0] = g.body; step(g, 8);
    step(g, 543);
    for (let k = 0; k < 19; k++) { m.mats[0] = g.body; step(g, 8); }
    let st = parse(run(g, src, 'state'));
    check('v2: 20 set-backs within 5 s: still painted', shown(m, 0) === 'beta/' + BCL && st.counts['not-taken'] === 0 && st.counts.reapplied === 20,
      [shown(m, 0), JSON.stringify(st.counts)]);
    step(g, 30);
    m.mats[0] = g.body; step(g, 8);
    st = parse(run(g, src, 'state'));
    check('v2: the first fell out of the window: one more is still painted', shown(m, 0) === 'beta/' + BCL && st.counts['not-taken'] === 0, [shown(m, 0), JSON.stringify(st.counts)]);
    m.mats[0] = g.body; step(g, 8);
    st = parse(run(g, src, 'state'));
    check('v2: the 21st within the last 5 s leaves the slot', m.mats[0] === g.body && st.counts['not-taken'] === 1 && st.counts.reapplied === 22,
      [m.mats[0].path, JSON.stringify(st.counts)]);
  });
  guard('v2: a picture that is no longer alive', () => {
    const g = makeGame();
    run(g, src, 'on');
    const m = g.w.meshes[0];
    const of = (b, n) => g.loaded.filter(t => t.from === READY + '/' + b + '/' + n + '.png');
    // omega's two pictures are not shown (beta is next): the engine lets them go
    for (const t of g.loaded) if (/\/omega\//.test(t.from)) t.dead = true;
    let st = parse(run(g, src, 'state'));
    const om = ((st.bodies || {}).omega || {}).pictures || [];
    check('v2: state says a picture that is gone is not held', om.length === 2 && om.every(x => x.loaded === true && x.held === false && x.lost === 0), JSON.stringify(om));
    const be = ((st.bodies || {}).beta || {}).pictures || [];
    check('v2: and the others are held', be.length === 2 && be.every(x => x.held === true && x.lost === 0), JSON.stringify(be));
    g.next = 2; step(g, 1);
    const t0 = effective(m.mats[0]), t1 = effective(m.mats[1]);
    check('v2: needed again: loaded again, and the slots show the new ones', shown(m, 0) === 'omega/' + BCL && shown(m, 1) === 'omega/' + BCL2 && t0.dead === false && t1.dead === false,
      [shown(m, 0), t0 && t0.dead, shown(m, 1), t1 && t1.dead]);
    st = parse(run(g, src, 'state'));
    const om2 = ((st.bodies || {}).omega || {}).pictures || [];
    check('v2: counted as lost once each, held again, no error', st.counts.lost === 2 && st.counts.loads === 8 && om2.every(x => x.lost === 1 && x.held === true && x.loaded === true && x.error === null),
      [JSON.stringify(st.counts), JSON.stringify(om2)]);
    check('v2: a picture loaded again carries its size again (second checker)', om2.length === 2 && om2.every(x => x.width === 2048 && x.height === 2048), JSON.stringify(om2));
    check('v2: each file read exactly once more', of('omega', BCL).length === 2 && of('omega', BCL2).length === 2 && of('beta', BCL).length === 1 && of('alpha', BCL).length === 1);
    // a picture that goes again and again: loaded again 3 times at most, then the game's look stays in its slot
    for (let k = 0; k < 6; k++) { for (const t of of('omega', BCL)) t.dead = true; step(g, 8); }
    st = parse(run(g, src, 'state'));
    const lostPic = (((st.bodies || {}).omega || {}).pictures || []).find(x => x.texture === BCL) || {};
    check('v2: lost more than 3 times: not loaded again', of('omega', BCL).length === 4 && lostPic.lost === 4 && lostPic.held === false && /lost 4 times/.test(String(lostPic.error)),
      [of('omega', BCL).length, JSON.stringify(lostPic)]);
    check('v2: its slot is back to the game\'s material, the other slot keeps its picture', m.mats[0] === g.body && shown(m, 1) === 'omega/' + BCL2, [m.mats[0].path, shown(m, 1)]);
    check('v2: the reply stays under its bound', run(g, src, 'state').length < 7000);
  });
  guard('v2: the version', () => {
    const g = makeGame();
    run(g, src, 'on');
    check('v2: state names version 2', parse(run(g, src, 'state')).version === 2);
  });

  return { passed, failed };
}

// ---- faults put in on purpose (in memory); each must fail at least one check
const FAULTS = [
  ['slots chosen by index, not by texture name', "const pic=picture(target,r.texName);", "const pic=picture(target,Array.from(pictures[target].keys())[r.slot]||r.texName);"],
  ['a new choice not seen until the 50 ms check', "return [p,read(()=>ps.GetNextUncontrolledAvatar()),", "return [p,null,"],
  ['off does not put the slots back', "row.restored=r.shows===null?'not ours':giveBack(r);", "row.restored='skipped';"],
  ['off leaves the timer running', "if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}", ""],
  ['a second on keeps the first', "if(existing){try{existing.dispose('replaced');earlier=true;}catch(e){earlier=bad(e);}}", ""],
  ['a body without a picture keeps the previous body\'s look', "if(r.shows!==null){giveBack(r);counts['no-picture']++;}", ""],
  ['pictures not kept (loaded at every look)', "  let m=map.get(name);\n  if(m){", "  let m=null;\n  if(m){"],
  ['a new world not noticed', "if(!scoped()){dispose('out-of-scope');return;}", ""],
  ['the disc painted with an instance of ours', "mode:disc&&dynamic?'parameter':'instance'", "mode:'instance'"],
  ['the folder taken as the logs folder itself', "root=logs.slice(0,logs.lastIndexOf('/'));", "root=logs;"],
  ['the hand shows the body in control', "subjects.push(['hand',item,next]);", "subjects.push(['hand',item,active]);"],
  ['no bound on the reply', "MAX_REPLY=6900", "MAX_REPLY=69000"],
  ['an item that went away is written to', "if(!valid(r.owner)||!valid(r.comp)){forget(r,'gone');continue;}", "if(!valid(r.owner)){r.comp.SetMaterial(r.slot,r.original);forget(r,'gone');continue;}"],
  // added by the independent checker (each was missed by every check before the checker's sections)
  ['the thrown puck\'s body taken anew at every tick', "if(!flight||flight.actor!==actor){", "if(true){"],
  ['a slot the game keeps setting back is written forever', "if(r.recent.length>MAX_REAPPLY){", "if(false){"],
  ['a changed roster not noticed', "if(!intact()){dispose('roster-changed');return;}", ""],
  ['the net mode not checked', "LibJavascript.GetNetMode(world)===0&&", ""],
  ['the body in control taken as the next one', "const next=n!==null&&n!==active?n:null;", "const next=n;"],
  ['the game state\'s body count not checked', "if(states.length!==3||cap!==3||", "if(states.length!==3||"],
  ['any colour texture taken for the puck\'s', "if(s.endsWith(BCL))return 'bcl';return null;", "return 'bcl';"],
  ['a disc instance the game took out keeps our picture', "else if(r.mode==='parameter'&&mat!==r.obj){giveBack(r);", "else if(r.mode==='parameter'&&mat!==r.obj){"],
  // version 2 of the step
  ['the bound on writing again counts over the record\'s whole life (version 1)', "r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);r.recent.push(t);", "r.recent.push(t);"],
  ['the slot is left one set-back early', "if(r.recent.length>MAX_REAPPLY){", "if(r.recent.length>=MAX_REAPPLY){"],
  ['a picture that is no longer alive is used as it is', "if(m.tex&&!valid(m.tex)){", "if(false){"],
  ['a lost picture is loaded again without bound', "if(m.lost<=MAX_RELOAD)load(m,b);", "if(true)load(m,b);"],
  ['state says held for a picture that is gone', "held:!!m.tex&&valid(m.tex),", "held:!!m.tex,"],
  ['a picture lost is not counted', "m.tex=null;m.loaded=false;m.lost++;counts.lost++;", "m.tex=null;m.loaded=false;"],
  // added by the second checker of version 2 (each passed every check before)
  ['the window emptied when its oldest runs out, not sliding', "r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);", "if(r.recent.length&&t-r.recent[0]>=REAPPLY_WINDOW_MS)r.recent=[];"],
  ['a picture loaded again without its size', "m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}", "if(m.lost){m.width=null;m.height=null;}else{m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}}"]
];

const main = checks(SRC);
for (const f of main.failed) console.log('FAIL ' + f);
let caught = 0;
for (const [name, from, to] of FAULTS) {
  if (SRC.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  const r = checks(SRC.replace(from, to));
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 140)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const ok = !main.failed.length && caught === FAULTS.length;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught' + (ok ? '' : ' -- NOT CLEAN'));
process.exit(ok ? 0 : 1);
