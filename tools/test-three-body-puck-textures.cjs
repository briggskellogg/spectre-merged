// Offline test of mod/probe/three-body-puck-textures.js (three bodies, stage 7) against stand-ins for the range, the
// body in control, the puck item with its two material slots (the game's dynamic instances over MI_DualityPuck_Body and
// _Body_2, as MEASURED in logs/feel-threebody1-script-26-three-body-look-materials-1.json), the thrown puck, the landed
// disc, the engine's rendering and material libraries and the test input. The stand-ins are ours: this shows the
// probe's logic (what it calls, with what, what it keeps, what it puts back, what it replies), not the engine's answers.
// No picture is made: the stand-in "files" are entries in a table.
// usage: node tools/test-three-body-puck-textures.cjs
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'mod/probe/three-body-puck-textures.js');
const SRC = fs.readFileSync(FILE, 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 600))); } };

const LOGS = 'C:/Fake/Repo/logs';
const ORIGINAL_DIR = 'C:/Fake/Repo/runtime/puck-textures/original';
const OBFUSCATED_INPUT = '^AAgNh6FqdtXuHkP3IqNE87lBE';

function makeGame(opt = {}) {
  const g = { clock: 100000, timers: [], nextTimer: 1, calls: [], refused: [], files: {}, inputs: [], made: 0, imported: 0, netMode: 0 };
  function FLinearColor() { this.R = 0; this.G = 0; this.B = 0; this.A = 0; }
  function FKey() { this.KeyName = ''; }
  const obj = (pathName, cls, extra) => Object.assign({ path: pathName, cls, dead: false, toString() { return '[' + pathName.split('.').pop() + ' - <<' + cls + '>>]'; } }, extra || {});
  const tex = (name, srgb, w, h) => obj('/Game/Gameplay/Duality/Base/Textures/' + name + '.' + name, 'UTexture2D', {
    name, SRGB: srgb, Blueprint_GetSizeX: () => w, Blueprint_GetSizeY: () => h });
  const T = { BCL: tex('T_DualityPuck_BCL', true, 1024, 1024), BCL2: tex('T_DualityPuck_BCL_02', true, 1024, 512),
    LM: tex('T_DualityPuck_LightMasks', false, 512, 512), FX: tex('T_DualityPuck_FXMasks', false, 512, 512) };
  g.T = T;
  const tp = (name, t) => ({ ParameterInfo: { Name: name }, ParameterValue: t });
  const sp = (name, v) => ({ ParameterInfo: { Name: name }, ParameterValue: v });
  const lc = (r, gg, b, a) => { const c = new FLinearColor(); c.R = r; c.G = gg; c.B = b; c.A = a; return c; };
  const vp = (name, c) => ({ ParameterInfo: { Name: name }, ParameterValue: c });
  const master = obj('/Game/Weapons/Shared/Materials/MasterMaterials/M_Spectre_Weapon_Master.M_Spectre_Weapon_Master', 'UMaterial');
  master.GetBaseMaterial = () => master;
  const instance = (pathName, cls, parent, extra) => {
    const m = obj(pathName, cls, Object.assign({ Parent: parent, ScalarParameterValues: [], VectorParameterValues: [], TextureParameterValues: [] }, extra || {}));
    m.GetBaseMaterial = () => master;
    return m;
  };
  const weaponMI = instance('/Game/Weapons/Shared/Materials/MasterMaterials/MI_Spectre_Weapon_Master.MI_Spectre_Weapon_Master', 'UMaterialInstanceConstant', master,
    { ScalarParameterValues: [sp('Light_Intensity', 1)], VectorParameterValues: [vp('FlashMaskColor', lc(1, 0.556, 0.42, 1))] });
  const extraScalars = [];
  for (let i = 0; i < (opt.manyScalars || 0); i++) extraScalars.push(sp('A long scalar parameter name number ' + i, i / 7));
  const body = instance('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body.MI_DualityPuck_Body', 'UMaterialInstanceConstant', weaponMI,
    { ScalarParameterValues: [sp('Emiss Max', 1)].concat(extraScalars), VectorParameterValues: [vp('Highlight', lc(0.156, 0.153, 0.125, 1))],
      TextureParameterValues: [tp('Base Color + Linework', T.BCL), tp('Light Masks', T.LM), tp('FX Masks', T.FX)] });
  const body2 = instance('/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body_2.MI_DualityPuck_Body_2', 'UMaterialInstanceConstant', weaponMI,
    { ScalarParameterValues: [sp('Point Light Radius', 7)].concat(extraScalars),
      TextureParameterValues: [tp('Base Color + Linework', T.BCL2), tp('Light Masks', T.LM), tp('FX Masks', T.FX)] });
  g.body = body; g.body2 = body2;
  const setTex = function (name, t) {
    g.calls.push(['set-texture', this.path, name, t && t.path]);
    const p = this.TextureParameterValues.find(v => v.ParameterInfo.Name === name);
    if (p) p.ParameterValue = t; else this.TextureParameterValues.push(tp(name, t));
  };
  const gameMid = (where, parent) => {
    const m = instance('/Game/Maps/Production/ShootingRange/ShootingRange_P.ShootingRange_P:PersistentLevel.' + where + '.MaterialInstanceDynamic_' + (++g.made + 2147476700),
      'UMaterialInstanceDynamic', parent, { ScalarParameterValues: [sp('Clone Filter Weight', 0)], VectorParameterValues: [vp('ClippingNormal', lc(0, 0, 1, 1))] });
    m.SetTextureParameterValue = setTex;
    return m;
  };
  const meshComp = (name, cls, assetPath, mats, field) => {
    const c = obj(name, cls, { mats: mats.slice(), sets: 0,
      GetNumMaterials() { return this.mats.length; }, GetMaterial(i) { return this.mats[i] || null; },
      SetMaterial(i, m) { g.calls.push(['set-material', name, i, m && m.path]); this.sets++; this.mats[i] = m; },
      GetMaterialSlotNames: () => ['MI_DualityPuck_Body', 'MI_DualityPuck_Body_2'], IsVisible: () => true });
    c[field] = obj(assetPath, field === 'SkeletalMesh' ? 'USkeletalMesh' : 'UStaticMesh');
    c.toString = () => '[' + name + ' - <<' + cls + '>>]';
    return c;
  };
  const handMids = [gameMid('BP_RedeployThrow_Equipment_C_1.ItemMesh', body), gameMid('BP_RedeployThrow_Equipment_C_1.ItemMesh', body2)];
  g.handMids = handMids;
  const itemMesh = meshComp('ItemMesh', 'USkeletalMeshComponent', '/Game/Gameplay/Duality/Base/Meshes/SK_DualityPuck.SK_DualityPuck', handMids, 'SkeletalMesh');
  g.itemMesh = itemMesh;
  const throwSM = { active: true, state: 'Targeting', IsActive() { return this.active; }, GetCurrentStateName() { return this.state; } };
  const puck = obj('/Game/Maps/Production/ShootingRange/ShootingRange_P.ShootingRange_P:PersistentLevel.BP_RedeployThrow_Equipment_C_1', 'ABP_RedeployThrow_Equipment_C', {
    GetSlot: () => 32, K2_GetComponentsByClass: () => [itemMesh], GetPrimaryAbilityInstance: () => ({ ThrowSM: throwSM }) });
  g.puck = puck;
  const gun = obj('/Game/Gun_1', 'AGun', { GetSlot: () => 1, K2_GetComponentsByClass: () => [] });
  const pawn = obj('/Game/Pawn_0', 'ABP_Spectre_Pawn_FT_C', { hand: gun, GetPrimaryEquippedItem() { return this.hand; } });
  pawn.AvatarState = { GetAllInventoryItems: () => ({ OutItems: [gun, puck] }) };
  g.pawn = pawn;
  const states = [0, 1, 2].map(i => ({ getPawn: () => i === 0 ? pawn : null }));
  const ps = { AvatarStates: states, GetActiveRedeployActor: () => g.actor || null };
  g.actor = null; g.disc = null;
  const pc = { PlayerState: ps, K2_GetPawn: () => pawn, IsInputKeyDown: k => !!(opt.keyDown && k.KeyName === opt.keyDown), toString: () => '[ShootingRangeController_C_0]' };
  g.pc = pc;
  g.flightActor = () => obj('/Game/Maps/Production/ShootingRange/ShootingRange_P.ShootingRange_P:PersistentLevel.GAP_RedeployThrowProjectile_C_1', 'AAbilityProjectile', {
    K2_GetComponentsByClass: function () { return [this.mesh]; },
    mesh: meshComp('Mesh', 'UStaticMeshComponent', '/Game/Gameplay/Duality/Base/Meshes/SM_DualityPuck.SM_DualityPuck', [body2, body], 'StaticMesh') });
  g.discActor = () => obj('/Game/Maps/Production/ShootingRange/ShootingRange_P.ShootingRange_P:PersistentLevel.AC_DualityRedeployDisc_C_1', 'ASpectreStatefulActor', {
    K2_GetComponentsByClass: function () { return [this.mesh]; },
    mesh: meshComp('PuckStaticMesh', 'UStaticMeshComponent', '/Game/Gameplay/Duality/Base/Meshes/SM_DualityPuck.SM_DualityPuck',
      [gameMid('AC_DualityRedeployDisc_C_1.PuckStaticMesh', body2), gameMid('AC_DualityRedeployDisc_C_1.PuckStaticMesh', body)], 'StaticMesh') });

  // ---- the engine's libraries (stand-ins): every call is logged
  const R = {
    ImportFileAsTexture2D(world, file) {
      g.calls.push(['import', file]);
      const f = g.files[file];
      if (!f || f.notPicture) return null;
      g.imported++;
      return obj('/Engine/Transient.Texture2D_' + g.imported, 'UTexture2D', { SRGB: true, Blueprint_GetSizeX: () => f.w, Blueprint_GetSizeY: () => f.h, from: file });
    },
    CreateRenderTarget2D(world, w, h, fmt, clear, mips) {
      // MEASURED in threebody7 (reply 9): the game refuses a Format that is not a number, with these very words.
      if (typeof fmt !== 'number') { g.refused.push(['create-rt', typeof fmt]); throw new TypeError('Unable to assign value to property Format: Not a number'); }
      g.calls.push(['create-rt', w, h, fmt, [clear.R, clear.G, clear.B, clear.A], mips]);
      return obj('/Engine/Transient.TextureRenderTarget2D_' + g.calls.length, 'UTextureRenderTarget2D', { w, h, fmt, drawn: null, ended: false });
    },
    BeginDrawCanvasToRenderTarget(world, rt) {
      g.calls.push(['begin', rt.path]);
      if (opt.beginWithoutCanvas) return { Size: { X: rt.w, Y: rt.h } };
      const canvas = obj('/Engine/Transient.Canvas_1', 'UCanvas', {
        K2_DrawTexture(t, pos, size, cpos, csize, colour, blend, rot, pivot) {
          // The same refusal for the blend mode (INFERRED from the Format's: an enum argument wants a number).
          if (typeof blend !== 'number') { g.refused.push(['draw', typeof blend]); throw new TypeError('Unable to assign value to property BlendMode: Not a number'); }
          g.calls.push(['draw', t.path, [pos.X, pos.Y], [size.X, size.Y], [cpos.X, cpos.Y], [csize.X, csize.Y], [colour.R, colour.G, colour.B, colour.A], blend, rot, [pivot.X, pivot.Y]]);
          rt.drawn = t;
        } });
      if (opt.beginOtherNames) return { OutCanvas: canvas, ScreenSize: { X: rt.w, Y: rt.h }, OutContext: { RenderTarget: rt, rt } };
      return { Canvas: canvas, Size: { X: rt.w, Y: rt.h }, Context: { rt } };
    },
    EndDrawCanvasToRenderTarget(world, ctx) { g.calls.push(['end', ctx && ctx.rt ? ctx.rt.path : null]); if (ctx && ctx.rt) ctx.rt.ended = true; },
    ExportRenderTarget(world, rt, folder, file) {
      g.calls.push(['export', folder, file, rt.fmt]);
      if (opt.exportWritesNothing) return;
      g.files[folder + '/' + file] = { w: rt.w, h: rt.h, from: rt.drawn && rt.drawn.path, fmt: rt.fmt, ended: rt.ended };
    }
  };
  if (opt.noExport) delete R.ExportRenderTarget;
  if (opt.noImport) delete R.ImportFileAsTexture2D;
  const M = {
    CreateDynamicMaterialInstance(world, parent) {
      g.calls.push(['create-mid', parent && parent.path]);
      const m = instance('/Engine/Transient.MaterialInstanceDynamic_ours_' + g.calls.length, 'UMaterialInstanceDynamic', parent);
      m.ScalarParameterValues = []; m.VectorParameterValues = [];
      m.SetTextureParameterValue = setTex;
      return m;
    }
  };
  if (opt.noMid) delete M.CreateDynamicMaterialInstance;
  function UCanvas() {} UCanvas.prototype.K2_DrawTexture = function () {};
  function UMaterialInstanceDynamic() {} UMaterialInstanceDynamic.prototype.SetTextureParameterValue = function () {};
  const ctx = {
    GWorld: { world: 1 }, LocalRangeController: pc, FLinearColor, FKey, UMeshComponent: {}, UCanvas, UMaterialInstanceDynamic,
    FVector2D: { makeVector: (x, y) => ({ X: x, Y: y }) },
    UKismetRenderingLibrary: R, UKismetMaterialLibrary: M,
    UMTInputBlueprintFunctionLibrary: { [OBFUSCATED_INPUT]: (c, action, st) => { g.inputs.push([action, st, g.clock]); if (action === 'DualityEquipment' && st === 0) pawn.hand = puck; if (action === 'AbilityCancel' && st === 0) pawn.hand = gun; } },
    LibJavascript: { GetNetMode: () => g.netMode },
    LibSystem: { GetPathName: o => o.path },
    LibGameplay: { GetPlayerController: () => pc },
    LibDuality: { GetRedeployDisc: () => g.disc || null },
    IsValidUObject: o => !o.dead,
    Date: { now: () => g.clock },
    setInterval: (fn, ms) => { const id = g.nextTimer++; g.timers.push({ id, fn, ms, next: g.clock + ms }); return id; },
    clearInterval: id => { g.timers = g.timers.filter(t => t.id !== id); },
    JSON, Math, Object, Array, String, Number, Set, Map, Error, RegExp
  };
  // The script's enum objects. Their KEYS are MEASURED (threebody7 reply 4: "0".."11" then the names; "0".."7" then the
  // names); that a member is not a number is MEASURED too (the refusal in reply 9). What a member IS was not read, so
  // the stand-ins cover the forms: index -> name with name -> name (enums), the same with the names in another order
  // (enumsShifted: shows the index is read from the object, not assumed), names only (enumsNamesOnly), and members that
  // are numbers (enumsAsNumbers).
  const tableOf = names => { const e = {}; names.forEach((n, i) => { e[i] = n; }); names.forEach(n => { e[n] = n; }); return e; };
  const FORMATS = ['RTF_R8', 'RTF_RG8', 'RTF_RGBA8', 'RTF_RGBA8_SRGB', 'RTF_R16f', 'RTF_RG16f', 'RTF_RGBA16f', 'RTF_R32f', 'RTF_RG32f', 'RTF_RGBA32f', 'RTF_RGB10A2', 'RTF_MAX'];
  const BLENDS = ['BLEND_Opaque', 'BLEND_Masked', 'BLEND_Translucent', 'BLEND_Additive', 'BLEND_Modulate', 'BLEND_AlphaComposite', 'BLEND_AlphaHoldout', 'BLEND_MAX'];
  if (opt.enums) { ctx.ETextureRenderTargetFormat = tableOf(FORMATS); ctx.EBlendMode = tableOf(BLENDS); }
  if (opt.enumsShifted) {
    ctx.ETextureRenderTargetFormat = tableOf(['RTF_R8', 'RTF_RG8', 'RTF_R16f', 'RTF_RG16f', 'RTF_RGBA8', 'RTF_RGBA8_SRGB']);
    ctx.EBlendMode = tableOf(['BLEND_Masked', 'BLEND_Opaque']);
  }
  if (opt.enumsNamesOnly) {
    ctx.ETextureRenderTargetFormat = { RTF_R8: 'RTF_R8', RTF_RGBA8: 'RTF_RGBA8', RTF_RGBA8_SRGB: 'RTF_RGBA8_SRGB' };
    ctx.EBlendMode = { BLEND_Opaque: 'BLEND_Opaque', BLEND_Translucent: 'BLEND_Translucent' };
  }
  if (opt.enumsAsNumbers) { ctx.ETextureRenderTargetFormat = { RTF_RGBA8: 2, RTF_RGBA8_SRGB: 3 }; ctx.EBlendMode = { BLEND_Opaque: 0 }; }
  ctx.global = ctx;
  ctx.global.scriptStageLogs = opt.noLogs ? undefined : LOGS;
  g.ctx = vm.createContext(ctx);
  g.advance = ms => {
    const end = g.clock + ms;
    while (true) {
      const due = g.timers.filter(t => t.next <= end).sort((a, b) => a.next - b.next)[0];
      if (!due) break;
      g.clock = Math.max(g.clock, due.next);
      due.next += due.ms;
      due.fn();
    }
    g.clock = end;
  };
  g.replies = [];
  g.run = word => {
    g.ctx.scriptStageWord = word;
    const s = vm.runInContext(SRC, g.ctx);
    g.replies.push(s);
    return JSON.parse(s);
  };
  return g;
}
const rendering = g => g.calls.filter(c => ['import', 'create-rt', 'begin', 'draw', 'end', 'export', 'create-mid', 'set-texture', 'set-material'].includes(c[0]));

// 1. the source fits the bridge's script buffer (wchar_t script[65536], tools/LocalRangeBridge.cpp 643) with the runner's prefix
check('1 source under 60000 characters', SRC.length < 60000, SRC.length);
check('1 source is ASCII', /^[\x00-\x7f]*$/.test(SRC));

// 2. the folder names spelled in character codes decode to what the owner is told
{
  const codes = [...SRC.matchAll(/C\(\[([0-9,]+)\]\)/g)].map(h => String.fromCharCode(...h[1].split(',').map(Number)));
  check('2 folder names', JSON.stringify(codes) === JSON.stringify(['runtime', 'puck-textures', 'original', '.png', 'alpha', 'beta', 'omega']), JSON.stringify(codes));
}

// 3. outside the original standalone range: refused, nothing called
{
  const g = makeGame(); g.netMode = 1;
  const r = g.run('read');
  check('3 refused', r.refused === 'original standalone range required' && rendering(g).length === 0, JSON.stringify(r));
}

// 4. routines: kinds and arities only, nothing called
{
  const g = makeGame();
  const r = g.run('routines');
  check('4 routines are functions', Object.values(r.routines).every(x => x.kind === 'function'), JSON.stringify(r.routines));
  check('4 arity of CreateRenderTarget2D read', r.routines['create-render-target'].arity === 6, JSON.stringify(r.routines['create-render-target']));
  check('4 enums absent in this stand-in', r.enums['render-target-format'] === 'absent' && r.enums['blend-mode'] === 'absent', JSON.stringify(r.enums));
  check('4 nothing called', rendering(g).length === 0 && g.inputs.length === 0);
  check('4 folder known, not shown', r['folder-known'] === true && !JSON.stringify(r).includes('Fake'));
}

// 5. the full sequence of the session
{
  const g = makeGame();
  let r = g.run('read');
  check('5a read before take-out: the pocket item', r.subjects.hand.kind === 'pocket' && r.subjects.hand['in-hand'] === false, JSON.stringify(r.subjects.hand).slice(0, 300));
  r = g.run('take-out');
  check('5b take-out pressed', r.pressed === true && g.inputs.length === 1 && g.inputs[0][0] === 'DualityEquipment' && g.inputs[0][1] === 0, JSON.stringify(r));
  g.advance(149);
  check('5b still held at 149 ms', g.inputs.length === 1);
  g.advance(20);
  check('5b released after 150 ms', g.inputs.length === 2 && g.inputs[1][1] === 1 && g.timers.length === 0, JSON.stringify(g.inputs));
  r = g.run('take-out');
  check('5c take-out again: not pressed (in hand)', r.pressed === false && /in hand already/.test(r.why) && g.inputs.length === 2, JSON.stringify(r));
  r = g.run('read');
  const hand = r.subjects.hand;
  check('5d read: in hand, Targeting', hand.kind === 'hand' && hand['in-hand'] === true && hand['throw-state'] === 'Targeting', JSON.stringify(hand).slice(0, 300));
  check('5d read: one skeletal mesh, two slots', hand.meshes.length === 1 && hand.meshes[0]['mesh-kind'] === 'skeletal' && hand.meshes[0].slots.length === 2, JSON.stringify(hand.meshes));
  const mats = r.materials;
  const bodyDesc = mats['/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body.MI_DualityPuck_Body'];
  check('5d read: the chain to the master', !!bodyDesc && bodyDesc.parent === '/Game/Weapons/Shared/Materials/MasterMaterials/MI_Spectre_Weapon_Master.MI_Spectre_Weapon_Master'
    && mats[bodyDesc.parent].parent === '/Game/Weapons/Shared/Materials/MasterMaterials/M_Spectre_Weapon_Master.M_Spectre_Weapon_Master', JSON.stringify(Object.keys(mats)));
  check('5d read: class from the object text', bodyDesc.class === 'UMaterialInstanceConstant' && mats[hand.meshes[0].slots[0]].class === 'UMaterialInstanceDynamic');
  check('5d read: texture entries with size and sRGB', JSON.stringify(bodyDesc.textures[0]) === JSON.stringify(['Base Color + Linework', '/Game/Gameplay/Duality/Base/Textures/T_DualityPuck_BCL.T_DualityPuck_BCL', 1024, 1024, true]), JSON.stringify(bodyDesc.textures));
  check('5d read: four textures known', r.textures.length === 4 && r.textures.map(t => t.name).sort().join() === 'T_DualityPuck_BCL,T_DualityPuck_BCL_02,T_DualityPuck_FXMasks,T_DualityPuck_LightMasks', JSON.stringify(r.textures));
  check('5d read: nothing called', rendering(g).length === 0);

  r = g.run('export');
  const files = Object.keys(g.files).sort();
  check('5e export: four files in original/', r.written === 4 && files.join() === ['T_DualityPuck_BCL.png', 'T_DualityPuck_BCL_02.png', 'T_DualityPuck_FXMasks.png', 'T_DualityPuck_LightMasks.png'].map(f => ORIGINAL_DIR + '/' + f).join(), JSON.stringify(files));
  check('5e export: each file holds its own texture at its own size', Object.entries(g.files).every(([k, f]) => f.from.endsWith('.' + k.split('/').pop().replace('.png', '')) && f.ended === true), JSON.stringify(g.files));
  check('5e export: BCL_02 at 1024x512', g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL_02.png'].w === 1024 && g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL_02.png'].h === 512);
  check('5e export: sRGB target for colour (3), linear for masks (2)', g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL.png'].fmt === 3 && g.files[ORIGINAL_DIR + '/T_DualityPuck_LightMasks.png'].fmt === 2);
  const draws = g.calls.filter(c => c[0] === 'draw');
  check('5e export: drawn whole, opaque, white, unrotated', draws.length === 4 && draws.every(d => d[2].join() === '0,0' && d[4].join() === '0,0' && d[5].join() === '1,1' && d[6].join() === '1,1,1,1' && d[7] === 0 && d[8] === 0), JSON.stringify(draws[0]));
  check('5e export: draw size = texture size', draws.every(d => { const t = Object.values(g.T).find(x => x.path === d[1]); return d[3][0] === t.Blueprint_GetSizeX() && d[3][1] === t.Blueprint_GetSizeY(); }));
  check('5e export: render target cleared to 0 alpha, no mips', g.calls.filter(c => c[0] === 'create-rt').every(c => c[4].join() === '0,0,0,0' && c[5] === false));
  check('5e export: begin, draw, end, export in that order per file', (() => { const k = g.calls.filter(c => ['create-rt', 'begin', 'draw', 'end', 'export'].includes(c[0])).map(c => c[0]).join(); return k === Array(4).fill('create-rt,begin,draw,end,export').join(); })());
  check('5e export: the routine\'s return value given', r.files.every(f => f['export-return'] === 'undefined' && f.steps.export === true), JSON.stringify(r.files));
  check('5e export: no absolute path in the reply', !JSON.stringify(r).includes('Fake') && r.folder === 'runtime/puck-textures/original');
  check('5e export: format source said', r['format-source'].format === '4.27 number (INFERRED)' && r['format-source'].blend === '4.27 number (INFERRED)' && r['format-source'].members['rgba8'] === 'not there', JSON.stringify(r['format-source']));
  const before = g.calls.length;
  r = g.run('export');
  check('5f export again in the same world: skipped', r.written === 0 && r.files.every(f => f.skipped) && g.calls.length === before, JSON.stringify(r.files));

  // apply-swap: the exported pictures loaded and shown crosswise
  r = g.run('apply-swap');
  check('5g swap: two slots changed', r.changed === 2 && r.what === 'swap', JSON.stringify(r));
  const s0 = g.itemMesh.mats[0], s1 = g.itemMesh.mats[1];
  check('5g swap: our instances over the game\'s', s0 !== g.handMids[0] && s0.Parent === g.handMids[0] && s1.Parent === g.handMids[1]);
  const shown = m => m.TextureParameterValues.find(p => p.ParameterInfo.Name === 'Base Color + Linework').ParameterValue;
  check('5g swap: slot 0 shows BCL_02\'s picture, slot 1 BCL\'s', shown(s0).from === ORIGINAL_DIR + '/T_DualityPuck_BCL_02.png' && shown(s1).from === ORIGINAL_DIR + '/T_DualityPuck_BCL.png');
  check('5g swap: the game\'s instances untouched', g.handMids.every(m => m.TextureParameterValues.length === 0));
  check('5g swap: read back in the reply', r.slots.every(s => s['slot-holds-ours'] === true && s['parameter-reads-the-loaded-picture'] === true && s['instance-made'] === true), JSON.stringify(r.slots));
  check('5g swap: only the colour parameter set', g.calls.filter(c => c[0] === 'set-texture').every(c => c[2] === 'Base Color + Linework'));
  check('5g swap: pictures named relative', r.slots[0].picture === 'runtime/puck-textures/original/T_DualityPuck_BCL_02.png' && !JSON.stringify(r).includes('Fake'));
  r = g.run('state');
  check('5h state after swap: ours, the loaded textures', r.hand.slots.every(s => s.ours === true && /^Texture2D_/.test(s['colour-texture'])), JSON.stringify(r.hand));
  r = g.run('apply:swap');
  check('5i swap again (colon form): no new instance', r.changed === 2 && r.slots.every(s => s['instance-made'] === false) && g.calls.filter(c => c[0] === 'create-mid').length === 2, JSON.stringify(r.slots));
  r = g.run('restore');
  check('5j restore: both back', r.restored.length === 2 && r.restored.every(x => x.restored === true && x['colour-texture-as-before'] === true), JSON.stringify(r.restored));
  check('5j restore: the game\'s instances in the slots', g.itemMesh.mats[0] === g.handMids[0] && g.itemMesh.mats[1] === g.handMids[1]);
  r = g.run('state');
  check('5k state after restore: not ours, the game\'s textures', r.hand.slots.map(s => [s.ours, s['colour-texture']].join()).join(';') === 'false,T_DualityPuck_BCL;false,T_DualityPuck_BCL_02', JSON.stringify(r.hand.slots));
  check('5k history kept', r.summary.history.length === 2 && r.summary.applied.length === 0, JSON.stringify(r.summary));

  // the owner's own picture for one slot only
  g.files['C:/Fake/Repo/runtime/puck-textures/alpha/T_DualityPuck_BCL.png'] = { w: 1024, h: 1024 };
  r = g.run('apply-alpha');
  check('5l alpha: slot 0 from alpha/, slot 1 left', r.changed === 1 && r.slots[0].set === true && /not loaded/.test(r.slots[1].left) && g.itemMesh.mats[1] === g.handMids[1], JSON.stringify(r.slots));
  check('5l alpha: the file looked for', g.calls.some(c => c[0] === 'import' && c[1] === 'C:/Fake/Repo/runtime/puck-textures/alpha/T_DualityPuck_BCL_02.png'));
  // the game puts its own material into slot 0: restore leaves it
  const gameNew = g.handMids[1];
  g.itemMesh.mats[0] = gameNew;
  r = g.run('restore');
  check('5m restore leaves a slot the game changed', r.restored.length === 1 && /^left/.test(r.restored[0].restored) && g.itemMesh.mats[0] === gameNew, JSON.stringify(r.restored));
  g.itemMesh.mats[0] = g.handMids[0];
  r = g.run('apply-gamma');
  check('5n unknown body', /unknown word/.test(r.error || ''), JSON.stringify(r));

  // put away, then apply refuses
  r = g.run('put-away');
  g.advance(100);
  check('5o put-away: the cancel pressed and released', r.pressed === true && g.inputs.slice(-2).map(x => x[0] + x[1]).join() === 'AbilityCancel0,AbilityCancel1', JSON.stringify(g.inputs));
  const n = g.calls.length;
  r = g.run('apply-swap');
  check('5p apply with the puck not in hand: nothing changed', r.changed === 0 && r.missing.some(x => /in hand/.test(x)) && g.calls.length === n, JSON.stringify(r));

  // the watch: the thrown puck, then the disc
  r = g.run('watch');
  check('5q watch started', r.started === true && g.timers.length === 1);
  g.advance(50);
  g.actor = g.flightActor();
  g.advance(400);
  const disc = g.discActor();
  g.disc = disc;
  g.advance(400);
  g.disc = null; g.actor = null;
  g.advance(2100);
  check('5q watch ended by itself after the disc', g.timers.length === 0);
  r = g.run('watched');
  check('5r watched: why disc-gone', r.watch.why === 'disc-gone', JSON.stringify(r.watch));
  check('5r watched: flight first and settled', r.subjects.flight && r.subjects.flight.first.meshes[0]['mesh-asset'].endsWith('SM_DualityPuck') && r.subjects.flight.settled !== null, JSON.stringify(r.subjects.flight).slice(0, 300));
  check('5r watched: disc read', r.subjects.disc && r.subjects.disc.first.meshes[0].component.startsWith('[PuckStaticMesh'), JSON.stringify(r.subjects.disc).slice(0, 300));
  let all = Object.assign({}, r.materials);
  for (let p = 2; p <= (r.pages || 1); p++) Object.assign(all, g.run('page-' + p).materials);
  check('5r watched: disc instances described with their parents', Object.keys(all).filter(k => k.includes('AC_DualityRedeployDisc_C_1')).length === 2, JSON.stringify(Object.keys(all)));
  check('5r watched: no engine object in the record', !g.replies[g.replies.length - 1].includes('an engine object'));

  r = g.run('dispose');
  check('5s dispose', r.present === true && g.ctx.puckTextures === undefined && g.timers.length === 0, JSON.stringify(r).slice(0, 300));
  r = g.run('dispose');
  check('5s dispose twice', r.present === false);
  check('5t every reply at most 8191 characters, none with an absolute path', g.replies.every(s => s.length <= 8191 && !s.includes('Fake')), g.replies.map(s => s.length).join());
}

// 6. a routine missing: reported, nothing changed
{
  const g = makeGame({ noExport: true });
  g.run('take-out'); g.advance(200); g.run('read');
  const n = g.calls.length;
  const r = g.run('export');
  check('6 export without ExportRenderTarget: missing, nothing called', r.written === 0 && r.missing.includes('export-render-target') && g.calls.length === n, JSON.stringify(r));
}
{
  const g = makeGame({ noImport: true });
  g.run('take-out'); g.advance(200);
  const r = g.run('apply-swap');
  check('6 apply without ImportFileAsTexture2D: missing, nothing called', r.changed === 0 && r.missing.includes('import-file-as-texture') && rendering(g).length === 0, JSON.stringify(r));
}
{
  const g = makeGame({ noLogs: true });
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('export');
  check('6 no logs folder: export refused', r.written === 0 && r.missing.some(x => /logs folder/.test(x)) && rendering(g).length === 0, JSON.stringify(r));
}
{
  const g = makeGame();
  const r = g.run('export');
  check('6 export before read: refused', r.written === 0 && r.missing.some(x => /read comes first/.test(x)) && rendering(g).length === 0, JSON.stringify(r));
}
// 7. swap before export: no picture found, the slots stay as they are
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('apply-swap');
  check('7 swap without exported pictures: left as they are', r.changed === 0 && r.slots.every(s => /not loaded/.test(s.left)) && g.itemMesh.mats[0] === g.handMids[0] && !g.calls.some(c => c[0] === 'create-mid'), JSON.stringify(r));
}
// 8. a key down: nothing pressed
{
  const g = makeGame({ keyDown: 'W' });
  const r = g.run('take-out');
  check('8 key down: not pressed', r.pressed === false && /key is down/.test(r.why) && g.inputs.length === 0, JSON.stringify(r));
}
// 9. the begin reply without a canvas: end still called, nothing exported
{
  const g = makeGame({ beginWithoutCanvas: true });
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('export');
  check('9 no canvas: end called, not exported', r.written === 0 && g.calls.filter(c => c[0] === 'end').length === 4 && !g.calls.some(c => c[0] === 'export' || c[0] === 'draw'), JSON.stringify(r.files[0]));
}
// 10. the script's own enums used when present
{
  const g = makeGame({ enums: true });
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('export');
  // The enum objects as the game shows them (threebody7): a member is not a number, and the game refuses it. The
  // probe hands over the index under which the object itself lists the name.
  check('10 enums as in the game: the index of the name is handed over, nothing refused', r.written === 4 && g.refused.length === 0 && r['format-source'].format === 'script enum index of the name' && r['format-source'].blend === 'script enum index of the name'
    && g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL.png'].fmt === 3 && g.files[ORIGINAL_DIR + '/T_DualityPuck_LightMasks.png'].fmt === 2 && g.calls.find(c => c[0] === 'draw')[7] === 0
    && r['format-source'].members['rgba8-srgb'] === 'string' && r['format-source'].numbers['rgba8-srgb'] === 3, JSON.stringify([r['format-source'], g.refused, r.files[0]]));
}
// 22. (after threebody7) the enum forms, and a begin reply whose fields carry other names
{
  let g = makeGame({ enumsShifted: true });
  g.run('take-out'); g.advance(200); g.run('read');
  let r = g.run('export');
  check('22 names in another order: the index is read from the object, not assumed', r.written === 4 && g.refused.length === 0 && g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL.png'].fmt === 5
    && g.files[ORIGINAL_DIR + '/T_DualityPuck_LightMasks.png'].fmt === 4 && g.calls.find(c => c[0] === 'draw')[7] === 1, JSON.stringify([r['format-source'], g.refused]));
  g = makeGame({ enumsNamesOnly: true });
  g.run('take-out'); g.advance(200); g.run('read');
  r = g.run('export');
  check('22 names only (no index): the 4.27 numbers, said as INFERRED, nothing refused', r.written === 4 && g.refused.length === 0 && r['format-source'].format === '4.27 number (INFERRED)'
    && g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL.png'].fmt === 3 && g.calls.find(c => c[0] === 'draw')[7] === 0 && r['format-source'].members['blend-opaque'] === 'string', JSON.stringify([r['format-source'], g.refused]));
  g = makeGame({ enumsAsNumbers: true });
  g.run('take-out'); g.advance(200); g.run('read');
  r = g.run('export');
  check('22 members that are numbers: the member itself', r.written === 4 && r['format-source'].format === 'script enum member' && g.files[ORIGINAL_DIR + '/T_DualityPuck_BCL.png'].fmt === 3 && g.calls.find(c => c[0] === 'draw')[7] === 0, JSON.stringify(r['format-source']));
  g = makeGame({ enums: true, beginOtherNames: true });
  g.run('take-out'); g.advance(200); g.run('read');
  r = g.run('export');
  check('22 a begin reply with other field names: canvas found by its draw routine, context by its RenderTarget', r.written === 4 && r.files.every(f => f['canvas-from'] === 'OutCanvas' && f['context-from'] === 'OutContext' && f.steps.end === true)
    && g.calls.filter(c => c[0] === 'end').every(c => c[1] !== null), JSON.stringify(r.files[0]));
  check('22 the begin reply\'s field names are given', r.files.every(f => Array.isArray(f['begin-keys']) && f['begin-keys'].join() === 'OutCanvas,ScreenSize,OutContext'), JSON.stringify(r.files[0]['begin-keys']));
  g = makeGame({ enums: true });
  g.run('take-out'); g.advance(200); g.run('read');
  r = g.run('export');
  check('22 the usual begin reply: its field names given, no other source named', r.files.every(f => Array.isArray(f['begin-keys']) && f['begin-keys'].join() === 'Canvas,Size,Context' && f['canvas-from'] === undefined && f['context-from'] === undefined), JSON.stringify(r.files[0]));
}
// 11. paging: a material with many parameters
{
  const g = makeGame({ manyScalars: 40 });
  g.run('take-out'); g.advance(200);
  const r = g.run('read');
  check('11 paged', r.pages >= 2 && r.page === 1, JSON.stringify({ pages: r.pages, error: r.error }));
  let all = Object.assign({}, r.materials);
  for (let p = 2; p <= r.pages; p++) { const x = g.run('page-' + p); check('11 page ' + p, x.page === p && x.of === 'read', JSON.stringify(x).slice(0, 200)); Object.assign(all, x.materials); }
  check('11 every material across the pages', Object.keys(all).length === 6, JSON.stringify(Object.keys(all)));
  const beyond = g.run('page-' + (r.pages + 1));
  check('11 beyond the last page', beyond['beyond-last-page'] === true);
  check('11 replies bounded', g.replies.every(s => s.length <= 8191), g.replies.map(s => s.length).join());
}
// 12. another world: the earlier record is ended, not touched
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read'); g.run('export'); g.run('apply-swap');
  const n = g.calls.length;
  g.ctx.GWorld = { world: 2 };
  const r = g.run('state');
  check('12 another world: earlier record reported, nothing called', r['earlier-record'] && r['earlier-record'].applied === 2 && g.calls.length === n, JSON.stringify(r).slice(0, 300));
}

// ---- added by the checker (2026-12-10): what the first version did not reach
// 13. the session asks page-2 after every read and after watched (stages 7, 20, 30). A reply that fits one page must
// not turn page-2 into an 'error' field (the reader marks every reply with an error field, letter X), and page-2 must
// never answer with the pages of an EARLIER paged reply.
{
  const g = makeGame();
  g.run('take-out'); g.advance(200);
  const r = g.run('read');
  check('13 the read of the measured layout fits one page', r.pages === undefined, JSON.stringify({ pages: r.pages, chars: g.replies[g.replies.length - 1].length }));
  const p = g.run('page-2');
  check('13 page-2 of an unpaged reply: no error field, beyond the last page', p.error === undefined && p['beyond-last-page'] === true && p.pages === 1, JSON.stringify(p));
}
{
  const g = makeGame({ manyScalars: 40 });
  g.run('take-out'); g.advance(200);
  const r = g.run('read');
  check('13 paged read first', r.pages >= 2, JSON.stringify({ pages: r.pages }));
  g.run('state');
  const p = g.run('page-2');
  check('13 page-2 after an unpaged word: not the pages of the earlier read', p.error === undefined && p['beyond-last-page'] === true && !p.materials, JSON.stringify(p).slice(0, 300));
}
// 14. the bound is in bytes (the bridge turns the reply into UTF-8, tools/LocalRangeBridge.cpp 654-655): a reply with
// characters outside ASCII must be ASCII on the wire, and so at most 8191 bytes.
{
  const g = makeGame();
  g.run('take-out'); g.advance(200);
  g.itemMesh.toString = () => '[ItemMesh ' + '\u00e9'.repeat(40) + ' - <<USkeletalMeshComponent>>]';
  g.run('read');
  const s = g.replies[g.replies.length - 1];
  check('14 reply ASCII on the wire', /^[\x00-\x7f]*$/.test(s), s.slice(0, 120));
  check('14 reply still JSON, the text kept', JSON.parse(s).subjects.hand.meshes[0].component.includes('\u00e9'));
  check('14 reply at most 8191 bytes', Buffer.byteLength(s, 'utf8') <= 8191, Buffer.byteLength(s, 'utf8'));
}
// 15. an export that returns nothing and writes nothing: the probe cannot tell (the reader checks the file); the way
// back then finds no picture and changes nothing.
{
  const g = makeGame({ exportWritesNothing: true });
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('export');
  check('15 export with no file written: the call reported, no file', r.written === 4 && Object.keys(g.files).length === 0 && r.files.every(f => f['export-return'] === 'undefined'), JSON.stringify(r.files[0]));
  const s = g.run('apply-swap');
  check('15 then the swap: nothing loaded, nothing changed', s.changed === 0 && s.slots.every(x => /not loaded/.test(x.left)) && g.itemMesh.mats[0] === g.handMids[0] && g.itemMesh.mats[1] === g.handMids[1] && !g.calls.some(c => c[0] === 'create-mid'), JSON.stringify(s.slots));
}
// 16. a file that is not a picture (the engine's import returns nothing for it): that slot is left, the other set
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read');
  g.files['C:/Fake/Repo/runtime/puck-textures/omega/T_DualityPuck_BCL.png'] = { notPicture: true };
  g.files['C:/Fake/Repo/runtime/puck-textures/omega/T_DualityPuck_BCL_02.png'] = { w: 1024, h: 512 };
  const r = g.run('apply-omega');
  check('16 not a picture: slot 0 left, slot 1 set', r.changed === 1 && /not loaded/.test(r.slots[0].left) && r.slots[1].set === true && g.itemMesh.mats[0] === g.handMids[0] && g.itemMesh.mats[1] !== g.handMids[1], JSON.stringify(r.slots));
  const back = g.run('restore');
  check('16 restore: the one changed slot back', back.restored.length === 1 && back.restored[0].restored === true && g.itemMesh.mats[1] === g.handMids[1], JSON.stringify(back.restored));
}
// 17. a body folder that is empty: nothing loaded, no instance made, nothing changed
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read');
  const r = g.run('apply-beta');
  check('17 empty folder: nothing changed', r.changed === 0 && r.what === 'beta' && r.slots.length === 2 && r.slots.every(x => /not loaded/.test(x.left)) && !g.calls.some(c => c[0] === 'create-mid' || c[0] === 'set-material'), JSON.stringify(r));
  check('17 empty folder: the files looked for under beta/', g.calls.filter(c => c[0] === 'import').map(c => c[1]).join() === ['T_DualityPuck_BCL', 'T_DualityPuck_BCL_02'].map(n => 'C:/Fake/Repo/runtime/puck-textures/beta/' + n + '.png').join());
}
// 18. a routine missing on the way back: CreateDynamicMaterialInstance absent, nothing loaded or changed
{
  const g = makeGame({ noMid: true });
  g.run('take-out'); g.advance(200);
  const r = g.run('apply-swap');
  check('18 no CreateDynamicMaterialInstance: missing, nothing called', r.changed === 0 && r.missing.includes('create-dynamic-instance') && rendering(g).length === 0, JSON.stringify(r));
}
// 19. restore after a range change (a new world): the earlier record is reported and dropped; nothing of the old
// world is touched, the new world's restore has nothing to do and calls nothing
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read'); g.run('export'); g.run('apply-swap');
  const n = g.calls.length;
  g.ctx.GWorld = { world: 2 };
  const r = g.run('restore');
  check('19 restore in a new world: earlier record reported, nothing restored, nothing called', r['earlier-record'] && r['earlier-record'].applied === 2 && Array.isArray(r.restored) && r.restored.length === 0 && g.calls.length === n, JSON.stringify(r).slice(0, 300));
  const d = g.run('dispose');
  check('19 dispose in the new world', d.present === true && g.ctx.puckTextures === undefined && g.calls.length === n, JSON.stringify(d).slice(0, 200));
}
// 20. the words are runner-safe: every word the session sends is in [A-Za-z0-9._-] (tools/run-hands-off-session.ps1 338)
{
  const words = ['routines', 'take-out', 'read', 'page-2', 'export', 'apply-swap', 'state', 'restore', 'put-away', 'watch', 'watched', 'dispose'];
  check('20 session words runner-safe', words.every(w => /^[A-Za-z0-9._-]*$/.test(w)));
}
// 21. no path outside runtime/puck-textures: every export and import path the probe built in this file's runs
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read'); g.run('export'); g.run('apply-swap'); g.run('restore');
  for (const b of ['alpha', 'beta', 'omega']) g.run('apply-' + b);
  const paths = g.calls.filter(c => c[0] === 'export').map(c => c[1] + '/' + c[2]).concat(g.calls.filter(c => c[0] === 'import').map(c => c[1]));
  check('21 every file path under runtime/puck-textures/<original|alpha|beta|omega>/<plain name>.png', paths.length === 12 && paths.every(p => /^C:\/Fake\/Repo\/runtime\/puck-textures\/(original|alpha|beta|omega)\/[A-Za-z0-9_]+\.png$/.test(p)), JSON.stringify(paths));
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
