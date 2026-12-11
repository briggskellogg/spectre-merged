// Offline test of mod/probe/three-body-puck-textures.js (three bodies, stage 7) against stand-ins for the range, the
// body in control, the puck item with its two material slots (the game's dynamic instances over MI_DualityPuck_Body and
// _Body_2, as MEASURED in logs/feel-threebody1-script-26-three-body-look-materials-1.json), the thrown puck, the landed
// disc, the engine's rendering and material libraries and the test input. The stand-ins are ours: this shows the
// probe's logic (what it calls, with what, what it keeps, what it puts back, what it replies), not the engine's answers.
// No picture is made: the stand-in "files" are entries in a table.
// Version 2 (full-size, full-size-off, export-early, apply-same; sections 23 to 34) adds stand-ins for the texture
// fields, the mesh component's SetTextureForceResidentFlag and PrestreamTextures, the console variables (a table) and
// UKismetSystemLibrary.ExecuteConsoleCommand, made to behave as UE 4.27 does as far as known (INFERRED, not shown for
// this build). Against the probe as committed in 1f8509f (version 1) 26 checks fail.
// Version 3 (sections 36 to 38, and the second pass of 34) adds to the stand-in textures the cached size bias and three
// fields that are only read (INFERRED from UE 4.27), and makes the component's two routines write the time until which
// a texture is held and whether its cinematic levels are in use, as the engine's own routines do.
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
  // Version 2 (full-size): the three texture fields (INFERRED from UE 4.27) live in a state of the texture's own; where
  // the script exposes them (not opt.noTexFields) they read and write that state, every write logged. The component's
  // SetTextureForceResidentFlag writes the first of them whether the script exposes it or not, as the engine does.
  g.seq = [];
  g.lockFields = false;
  const FIELDS = { bForceMiplevelsToBeResident: 'force', bIgnoreStreamingMipBias: 'ignore', bGlobalForceMipLevelsToBeResident: 'global' };
  const tex = (name, srgb, w, h) => {
    const t = obj('/Game/Gameplay/Duality/Base/Textures/' + name + '.' + name, 'UTexture2D', {
      name, SRGB: srgb, Blueprint_GetSizeX: () => w, Blueprint_GetSizeY: () => h,
      LODBias: 0, LODGroup: 0, NeverStream: false, NumCinematicMipLevels: (opt.cinematic && opt.cinematic[name]) || 0, CompressionSettings: 0 });
    if (opt.noCinematicFact) delete t.NumCinematicMipLevels;
    Object.defineProperty(t, '_res', { value: { force: opt.forceBefore === name, ignore: false, global: false,
      bias: (opt.cachedBias && opt.cachedBias[name]) || 0, pending: false, cine: false, until: 0 }, enumerable: false });
    if (!opt.noTexFields) for (const [field, key] of Object.entries(FIELDS)) {
      Object.defineProperty(t, field, { enumerable: true, get() { return this._res[key]; }, set(v) {
        if (g.lockFields && opt.fieldPutBackFails) throw new Error('field write refused (stand-in)');
        g.seq.push(['field', name, field, v]); this._res[key] = v; } });
    }
    // Version 3: the cached size bias (read and written), and three fields the probe may only read: a write to one of
    // those is logged as 'bad-write'. opt.biasWriteFails: every write of the bias throws; opt.biasPutBackFails with
    // g.lockBias: a write throws from then on; opt.biasReadOnly: a write is taken without an error and changes nothing.
    if (!opt.noTexFields) {
      Object.defineProperty(t, 'CachedCombinedLODBias', { enumerable: true, get() { return this._res.bias; }, set(v) {
        if (opt.biasWriteFails || (g.lockBias && opt.biasPutBackFails)) throw new Error('bias write refused (stand-in)');
        g.seq.push(['field', name, 'CachedCombinedLODBias', v]);
        if (!opt.biasReadOnly) this._res.bias = v; } });
      for (const [field, key] of [['bHasStreamingUpdatePending', 'pending'], ['bUseCinematicMipLevels', 'cine'], ['ForceMipLevelsToBeResidentTimestamp', 'until']])
        Object.defineProperty(t, field, { enumerable: true, get() { return this._res[key]; }, set(v) { g.seq.push(['bad-write', name, field, v]); } });
    }
    return t;
  };
  const T = { BCL: tex('T_DualityPuck_BCL', true, 1024, 1024), BCL2: tex('T_DualityPuck_BCL_02', true, 1024, 512),
    LM: tex('T_DualityPuck_LightMasks', false, 512, 512), FX: tex('T_DualityPuck_FXMasks', false, 512, 512) };
  g.T = T;
  const tp = (name, t) => ({ ParameterInfo: { Name: name }, ParameterValue: t });
  function texturesOf(comp) {
    const found = new Set();
    for (const m0 of comp.mats) for (let m = m0, d = 0; m && d < 10; m = m.Parent, d++)
      for (const p of m.TextureParameterValues || []) if (p.ParameterValue && p.ParameterValue._res) found.add(p.ParameterValue);
    return found;
  }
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
    if (!opt.noCompRoutines) {
      // UE 4.27 (INFERRED): SetTextureForceResidentFlag(b) writes bForceMiplevelsToBeResident = b on every texture the
      // component's materials use; PrestreamTextures only records a time stamp. A non-number seconds is refused by the
      // script layer in the game's words (MEASURED for Format in threebody7; the same form assumed here).
      c.SetTextureForceResidentFlag = function (b) {
        if (opt.compThrows) throw new Error('stand-in: the routine threw');
        g.seq.push(['force-flag', name, b]);
        // UE 4.27 (INFERRED): the routine first calls SetForceMipLevelsToBeResident(-1, 0) on each texture (the hold
        // by time ends, the cinematic levels are no longer in use), then writes the field.
        for (const t of texturesOf(this)) { t._res.until = g.clock / 1000 - 1; t._res.cine = false; t._res.force = b; }
      };
      c.PrestreamTextures = function (seconds, chars, groups) {
        if (typeof seconds !== 'number') { g.refused.push(['prestream', typeof seconds]); throw new TypeError('Unable to assign value to property Seconds: Not a number'); }
        g.seq.push(['prestream', name, seconds, chars, groups]);
        // UE 4.27 (INFERRED): SetForceMipLevelsToBeResident(seconds, groups) on each texture: held until now + seconds;
        // the cinematic levels in use where the groups name the texture's own group.
        for (const t of texturesOf(this)) { t._res.until = g.clock / 1000 + seconds; t._res.cine = ((groups >>> 0) & (1 << t.LODGroup)) !== 0; }
      };
    }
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
  // The console variables (names INFERRED from UE 4.27) in a table: a name not in it reads 0 and a command for it does
  // nothing, as the engine does with an unknown variable.
  g.cvars = { 'sg.TextureQuality': 3, 'r.TextureStreaming': 1, 'r.Streaming.MipBias': 0, 'r.Streaming.PoolSize': 1000,
    'r.Streaming.LimitPoolSizeToVRAM': 0, 'r.Streaming.FullyLoadUsedTextures': 0, 'r.Streaming.UseAllMips': 0,
    'r.Streaming.UsePerTextureBias': 1, 'r.Streaming.Boost': 1, 'r.Streaming.DropMips': 0, 'r.Streaming.MaxEffectiveScreenSize': 0,
    'r.MipMapLODBias': 0, 'r.MaxAnisotropy': 8 };
  if (opt.mipBias) { g.cvars['r.Streaming.MipBias'] = opt.mipBias === true ? 1.5 : opt.mipBias; g.cvars['r.MipMapLODBias'] = 1; }
  for (const n of opt.cvarsAbsent || []) delete g.cvars[n];
  g.commandThrows = false;
  const cvarValue = n => Object.prototype.hasOwnProperty.call(g.cvars, n) ? g.cvars[n] : 0;
  const LibSystem = { GetPathName: o => o.path,
    GetConsoleVariableIntValue: n => { g.seq.push(['cvar-read', n]); return Math.trunc(cvarValue(n)); },
    GetConsoleVariableFloatValue: n => { g.seq.push(['cvar-read', n]); return cvarValue(n); } };
  if (opt.noCvarRead) { delete LibSystem.GetConsoleVariableIntValue; delete LibSystem.GetConsoleVariableFloatValue; }
  const SystemLib = {
    ExecuteConsoleCommand(world, command, controller) {
      if (g.commandThrows) throw new Error('stand-in: the command routine threw');
      g.seq.push(['command', command, world === g.ctx.GWorld, controller === g.pc]);
      const parts = String(command).split(' ');
      if (parts.length === 2 && Object.prototype.hasOwnProperty.call(g.cvars, parts[0])) g.cvars[parts[0]] = Number(parts[1]);
    } };
  if (opt.noCommand) delete SystemLib.ExecuteConsoleCommand;
  function UCanvas() {} UCanvas.prototype.K2_DrawTexture = function () {};
  function UMaterialInstanceDynamic() {} UMaterialInstanceDynamic.prototype.SetTextureParameterValue = function () {};
  const ctx = {
    GWorld: { world: 1 }, LocalRangeController: pc, FLinearColor, FKey, UMeshComponent: {}, UCanvas, UMaterialInstanceDynamic,
    FVector2D: { makeVector: (x, y) => ({ X: x, Y: y }) },
    UKismetRenderingLibrary: R, UKismetMaterialLibrary: M, UKismetSystemLibrary: SystemLib,
    UMTInputBlueprintFunctionLibrary: { [OBFUSCATED_INPUT]: (c, action, st) => { g.inputs.push([action, st, g.clock]); if (action === 'DualityEquipment' && st === 0) pawn.hand = puck; if (action === 'AbilityCancel' && st === 0) pawn.hand = gun; } },
    LibJavascript: { GetNetMode: () => g.netMode },
    LibSystem,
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

// 2. the names spelled in character codes decode to what the owner is told: the folder names, the file ending, and
// (version 2) the console variable names, in the order the probe's header comment lists them
{
  const codes = [...SRC.matchAll(/C\(\[([0-9,]+)\]\)/g)].map(h => String.fromCharCode(...h[1].split(',').map(Number)));
  const CVAR_NAMES = ['sg.TextureQuality', 'r.TextureStreaming', 'r.Streaming.MipBias', 'r.Streaming.PoolSize', 'r.Streaming.LimitPoolSizeToVRAM',
    'r.Streaming.FullyLoadUsedTextures', 'r.Streaming.UseAllMips', 'r.Streaming.UsePerTextureBias', 'r.Streaming.Boost', 'r.Streaming.DropMips',
    'r.Streaming.MaxEffectiveScreenSize', 'r.MipMapLODBias', 'r.MaxAnisotropy'];
  check('2 names in character codes', JSON.stringify(codes) === JSON.stringify(['runtime', 'puck-textures', 'original', '.png', 'original-early'].concat(CVAR_NAMES, ['alpha', 'beta', 'omega'])), JSON.stringify(codes));
  check('2 every decoded name in [A-Za-z0-9._-]', codes.every(s => /^[A-Za-z0-9._-]+$/.test(s)), JSON.stringify(codes));
  // the stand-in table holds exactly the names the probe reads (so a name spelled wrong in the probe reads 0 here and shows)
  check('2 the stand-in console variables are the probe\'s', JSON.stringify(Object.keys(makeGame().cvars)) === JSON.stringify(CVAR_NAMES));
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
  const words = ['routines', 'take-out', 'read', 'page-2', 'export', 'apply-swap', 'state', 'restore', 'put-away', 'watch', 'watched', 'dispose',
    'full-size', 'full-size-off', 'export-early', 'apply-same', 'export-again'];
  check('20 session words runner-safe', words.every(w => /^[A-Za-z0-9._-]*$/.test(w)));
  // every new word is one the probe knows (not 'unknown word')
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read');
  for (const w of ['full-size', 'full-size-off', 'export-early', 'apply-same']) {
    const r = g.run(w);
    check('20 the probe knows the word ' + w, !/unknown word/.test(r.error || '') && r.error === undefined, JSON.stringify(r).slice(0, 300));
  }
}
// 21. no path outside runtime/puck-textures: every export and import path the probe built in this file's runs
{
  const g = makeGame();
  g.run('take-out'); g.advance(200); g.run('read'); g.run('full-size'); g.run('export-early'); g.run('export'); g.run('full-size-off');
  g.run('apply-same'); g.run('apply-swap'); g.run('restore');
  for (const b of ['alpha', 'beta', 'omega']) g.run('apply-' + b);
  const paths = g.calls.filter(c => c[0] === 'export').map(c => c[1] + '/' + c[2]).concat(g.calls.filter(c => c[0] === 'import').map(c => c[1]));
  check('21 every file path under runtime/puck-textures/<original|original-early|alpha|beta|omega>/<plain name>.png', paths.length === 18 && paths.every(p => /^C:\/Fake\/Repo\/runtime\/puck-textures\/(original|original-early|alpha|beta|omega)\/[A-Za-z0-9_]+\.png$/.test(p)), JSON.stringify(paths));
  check('21 the early files went into original-early, the export into original', paths.filter(p => p.includes('/original-early/')).length === 4 && paths.filter(p => /\/original\/[^/]+$/.test(p)).length === 8, JSON.stringify(paths));
}

// ---- version 2 (after threebody7b, 2026-12-10): full-size, full-size-off, export-early, apply-same. Every engine name
// these words use is INFERRED from UE 4.27; the stand-ins behave as that engine does as far as it is known (above).
const kinds = g => g.seq.map(x => x[0]);
const ready = opt => { const g = makeGame(opt); g.run('take-out'); g.advance(200); g.run('read'); g.seq.length = 0; return g; };
const fields = t => [t._res.force, t._res.ignore, t._res.global].join();
const lastReply = g => g.replies[g.replies.length - 1];
// A section that throws (a probe without these words gives replies without these fields) counts as one failed check
// and the next section still runs.
const guard = (name, fn) => { try { fn(); } catch (e) { check(name + ' ran to its end', false, String(e && e.stack || e).split('\n').slice(0, 2).join(' ')); } };
// 23. full-size with everything present
guard('23', () => {
  const g = ready();
  const r = g.run('full-size'), f = r['full-size'];
  const k = kinds(g);
  check('23 full-size: on, prestream seconds, kinds of the three routines', f.on === true && f['prestream-seconds'] === 120
    && f.kinds['read-int'] === 'function' && f.kinds['read-float'] === 'function' && f.kinds.command === 'function', JSON.stringify(f).slice(0, 400));
  check('23 full-size: the thirteen variables read before (int and float)', Object.keys(f['variables-before']).length === 13
    && JSON.stringify(f['variables-before']['streaming-pool-size']) === '[1000,1000]' && JSON.stringify(f['variables-before']['max-anisotropy']) === '[8,8]', JSON.stringify(f['variables-before']));
  check('23 full-size: order: variables read, component flag, prestream, fields, command',
    k.join() === Array(26).fill('cvar-read').concat(['force-flag', 'prestream'], Array(12).fill('field'), ['command', 'cvar-read', 'cvar-read']).join(), k.join());
  check('23 full-size: the component routines called as asked (true; 120, false, 0), nothing refused',
    JSON.stringify(g.seq.filter(x => x[0] === 'force-flag' || x[0] === 'prestream').map(x => x.slice(2))) === '[[true],[120,false,0]]' && g.refused.length === 0,
    JSON.stringify(g.seq.filter(x => x[0] === 'force-flag' || x[0] === 'prestream')));
  check('23 full-size: component row', f.components.length === 1 && f.components[0].flag === true && f.components[0].prestream === true
    && f.components[0]['flag-kind'] === 'function' && f.components[0]['prestream-kind'] === 'function', JSON.stringify(f.components));
  check('23 full-size: every texture all three fields true', Object.values(g.T).every(t => fields(t) === 'true,true,true'), Object.values(g.T).map(fields).join(';'));
  check('23 full-size: per texture before, after and facts', f.textures.length === 4 && f.textures.every(x => JSON.stringify(x.before) === '{"force-resident":false,"ignore-mip-bias":false,"global-force-resident":false}'
    && JSON.stringify(x.after) === '{"force-resident":true,"ignore-mip-bias":true,"global-force-resident":true}' && x.facts['lod-bias'] === 0 && x.facts['never-stream'] === false), JSON.stringify(f.textures[0]));
  check('23 full-size: told to stay 4, the fully-load fallback not asked', f['textures-told-to-stay'] === 4 && f['fully-load-used-asked'] === false
    && !g.seq.some(x => x[0] === 'command' && /FullyLoad/.test(x[1])), JSON.stringify([f['textures-told-to-stay'], f['fully-load-used-asked']]));
  check('23 full-size: only UseAllMips asked (the biases read 0), and it took', f.asked.length === 1 && f.asked[0].variable === 'streaming-use-all-mips' && f.asked[0].value === '1'
    && JSON.stringify(f.asked[0].before) === '[0,0]' && f.asked[0].set === true && JSON.stringify(f.asked[0].after) === '[1,1]' && g.cvars['r.Streaming.UseAllMips'] === 1, JSON.stringify(f.asked));
  check('23 full-size: the command through the world and the player controller', JSON.stringify(g.seq.filter(x => x[0] === 'command')) === '[["command","r.Streaming.UseAllMips 1",true,true]]', JSON.stringify(g.seq.filter(x => x[0] === 'command')));
  const rec = g.ctx.puckTextures.full;
  check('23 full-size: what it keeps (one variable to put back, one component, four textures with what they read before)', rec.on === true && rec.cvars.length === 1 && rec.cvars[0].back === '0'
    && rec.comps.length === 1 && rec.comps[0].flag === true && rec.textures.length === 4 && rec.textures.every(x => x.wrote.length === 3 && x.wrote.every(w => w[1] === false)), JSON.stringify(rec.cvars));
  check('23 full-size: reply under 7000 bytes, ASCII, no absolute path', Buffer.byteLength(lastReply(g), 'utf8') < 7000 && /^[\x00-\x7f]*$/.test(lastReply(g)) && !lastReply(g).includes('Fake'), lastReply(g).length);
  check('23 full-size: nothing rendered, nothing set on a material', rendering(g).length === 0);
  const s = g.run('state');
  check('23 state says full-size on', s.summary['full-size-on'] === true, JSON.stringify(s.summary));
  // full-size twice: already, nothing called
  g.seq.length = 0;
  const again = g.run('full-size');
  check('23 full-size twice: already, nothing called or written', again['full-size'].already === true && again['full-size'].on === true
    && g.seq.every(x => x[0] === 'cvar-read') && Array.isArray(again['full-size'].now.variables), JSON.stringify(again).slice(0, 300) + ' ' + kinds(g).join());
  // with biases that read other than zero: both asked as 0, and put back to what they were
  const h = ready({ mipBias: true });
  const fb = h.run('full-size')['full-size'];
  check('23 biases other than zero: asked 0 and took', fb.asked.map(a => a.variable + '=' + a.value + ':' + a.set + ':' + JSON.stringify(a.after)).join() === 'streaming-use-all-mips=1:true:[1,1],streaming-mip-bias=0:true:[0,0],mip-map-lod-bias=0:true:[0,0]', JSON.stringify(fb.asked));
  const ob = h.run('full-size-off')['full-size'];
  check('23 biases put back to 1.5 and 1', ob.undone['all-back'] === true && h.cvars['r.Streaming.MipBias'] === 1.5 && h.cvars['r.MipMapLODBias'] === 1 && h.cvars['r.Streaming.UseAllMips'] === 0, JSON.stringify(ob.undone.variables));
});
// 24. a field absent on the textures (the script does not expose them): reported 'not there', none written; the
// component still holds them by its own call, so no fallback
guard('24', () => {
  const g = ready({ noTexFields: true });
  const f = g.run('full-size')['full-size'];
  check('24 fields absent: not there, none written', f.textures.every(x => Object.values(x.before).every(v => v === 'not there') && Object.values(x.after).every(v => v === 'not there'))
    && !g.seq.some(x => x[0] === 'field'), JSON.stringify(f.textures[0]));
  check('24 fields absent: told to stay 0, the component took, so no fallback', f['textures-told-to-stay'] === 0 && f.components[0].flag === true && f['fully-load-used-asked'] === false
    && !f.asked.some(a => a.variable === 'streaming-fully-load-used') && !g.seq.some(x => x[0] === 'command' && /FullyLoad/.test(x[1])), JSON.stringify([f['textures-told-to-stay'], f.components, f.asked]));
  check('24 fields absent: the textures held by the component call', Object.values(g.T).every(t => t._res.force === true));
  const o = g.run('full-size-off')['full-size'];
  check('24 fields absent: off puts the component flag back, all back', o.undone['all-back'] === true && o.undone.components.length === 1 && o.undone.components[0].off === true
    && Object.values(g.T).every(t => t._res.force === false) && o.undone.textures.every(x => Object.keys(x.back).length === 0), JSON.stringify(o.undone));
});
// 25. the two component routines absent: reported, (b) and (c) still done, no fallback (the fields took)
guard('25', () => {
  const g = ready({ noCompRoutines: true });
  const f = g.run('full-size')['full-size'];
  check('25 component routines absent: kinds said, nothing called on it', f.components.length === 1 && f.components[0]['flag-kind'] === 'undefined' && f.components[0]['prestream-kind'] === 'undefined'
    && f.components[0].flag === undefined && !g.seq.some(x => x[0] === 'force-flag' || x[0] === 'prestream'), JSON.stringify(f.components));
  check('25 component routines absent: the fields took, no fallback', f['textures-told-to-stay'] === 4 && f['fully-load-used-asked'] === false
    && !g.seq.some(x => x[0] === 'command' && /FullyLoad/.test(x[1])), JSON.stringify(f).slice(0, 200));
  const o = g.run('full-size-off')['full-size'];
  check('25 off: no component to put back, all back', o.undone['all-back'] === true && o.undone.components.length === 0 && Object.values(g.T).every(t => fields(t) === 'false,false,false'), JSON.stringify(o.undone));
});
// 26. the fully-load fallback only when neither the fields nor the component took
guard('26', () => {
  let g = ready({ noCompRoutines: true, noTexFields: true });
  let f = g.run('full-size')['full-size'];
  check('26 neither took: the fallback asked and took', f['fully-load-used-asked'] === true && f.asked.some(a => a.variable === 'streaming-fully-load-used' && a.set === true && JSON.stringify(a.after) === '[1,1]')
    && g.cvars['r.Streaming.FullyLoadUsedTextures'] === 1, JSON.stringify(f.asked));
  let o = g.run('full-size-off')['full-size'];
  check('26 neither took: the fallback put back', o.undone['all-back'] === true && g.cvars['r.Streaming.FullyLoadUsedTextures'] === 0, JSON.stringify(o.undone.variables));
});
// 27. a routine that throws: its error said; with no fields either, the fallback is asked
guard('27', () => {
  let g = ready({ compThrows: true, noTexFields: true }), f, o;
  f = g.run('full-size')['full-size'];
  check('27 the component flag throws: the error said, prestream still called, fallback asked', /^ERROR: Error: stand-in: the routine threw/.test(String(f.components[0].flag))
    && f.components[0].prestream === true && f['fully-load-used-asked'] === true, JSON.stringify(f.components));
  o = g.run('full-size-off')['full-size'];
  check('27 off after a throw: the component not called again, all back', o.undone.components.length === 0 && o.undone['all-back'] === true, JSON.stringify(o.undone));
  g = ready({ compThrows: true });
  f = g.run('full-size')['full-size'];
  check('27 the component throws but the fields took: no fallback', f['fully-load-used-asked'] === false && f['textures-told-to-stay'] === 4, JSON.stringify(f).slice(0, 200));
});
// 28. a console variable that is not there: reads 0, is asked, does not take, and is still put back
guard('28', () => {
  const g = ready({ cvarsAbsent: ['r.Streaming.UseAllMips'] });
  const f = g.run('full-size')['full-size'];
  const a = f.asked.find(x => x.variable === 'streaming-use-all-mips');
  check('28 absent variable: read 0, asked, not taken', JSON.stringify(f['variables-before']['streaming-use-all-mips']) === '[0,0]' && a.set === true && JSON.stringify(a.after) === '[0,0]'
    && g.seq.some(x => x[0] === 'command' && x[1] === 'r.Streaming.UseAllMips 1') && !('r.Streaming.UseAllMips' in g.cvars), JSON.stringify(a));
  g.seq.length = 0;
  const o = g.run('full-size-off')['full-size'];
  check('28 absent variable: still put back (the command sent) and reads as before', g.seq.some(x => x[0] === 'command' && x[1] === 'r.Streaming.UseAllMips 0')
    && o.undone.variables[0]['as-before'] === true && o.undone['all-back'] === true, JSON.stringify(o.undone.variables));
});
// 29. a variable that cannot be read at all (the read routines absent): left alone, no command sent
guard('29', () => {
  const g = ready({ noCvarRead: true });
  const f = g.run('full-size')['full-size'];
  check('29 not readable: kinds said, every reading null, left alone, no command', f.kinds['read-int'] === 'undefined' && f.kinds['read-float'] === 'undefined'
    && Object.values(f['variables-before']).every(v => JSON.stringify(v) === '[null,null]') && f.asked.every(x => x.set === false && /left alone/.test(x.why))
    && !g.seq.some(x => x[0] === 'command'), JSON.stringify(f.asked));
  const o = g.run('full-size-off')['full-size'];
  check('29 not readable: nothing to put back among the variables, all back', o.undone.variables.length === 0 && o.undone['all-back'] === true, JSON.stringify(o.undone));
});
// 30. full-size-off: everything back, a texture whose field was TRUE before included (the component call leaves it
// false, so the field must come last); held-until-now said; all-back false when a put-back fails
guard('30', () => {
  const g = ready({ forceBefore: 'T_DualityPuck_LightMasks' });
  const before = g.run('full-size')['full-size'];
  check('30 the field TRUE before is read as true', before.textures.find(x => x.texture === 'T_DualityPuck_LightMasks').before['force-resident'] === true, JSON.stringify(before.textures));
  g.seq.length = 0;
  const o = g.run('full-size-off')['full-size'];
  const k = kinds(g);
  check('30 off: held-until-now said (variables, textures, components)', o.on === false && Array.isArray(o['held-until-now'].variables) && o['held-until-now'].variables[0][0] === 'streaming-use-all-mips'
    && JSON.stringify(o['held-until-now'].variables[0][2]) === '[1,1]' && o['held-until-now'].textures.length === 4 && o['held-until-now'].components === 1, JSON.stringify(o['held-until-now']).slice(0, 300));
  check('30 off: the order variables, component off, fields', k.indexOf('command') < k.indexOf('force-flag') && k.indexOf('force-flag') < k.indexOf('field'), k.join());
  check('30 off: the field that was TRUE is true again, the rest false', g.T.LM._res.force === true && g.T.BCL._res.force === false && g.T.BCL2._res.force === false && g.T.FX._res.force === false
    && Object.values(g.T).every(t => t._res.ignore === false && t._res.global === false), Object.values(g.T).map(fields).join(';'));
  check('30 off: all-back true, the variable as before', o.undone['all-back'] === true && g.cvars['r.Streaming.UseAllMips'] === 0 && o['variables-after']['streaming-use-all-mips'][1] === 0, JSON.stringify(o.undone).slice(0, 300));
  check('30 off: state says full-size off', g.run('state').summary['full-size-on'] === false);
  const twice = g.run('full-size-off')['full-size'];
  check('30 off twice: nothing to put back', twice.on === false && /nothing to put back/.test(twice.note) && twice.undone === undefined, JSON.stringify(twice));
  // a put-back that fails: the command routine throws
  let h = ready();
  h.run('full-size');
  h.commandThrows = true;
  let x = h.run('full-size-off')['full-size'];
  check('30 a variable put-back that fails: all-back false, the error said', x.undone['all-back'] === false && /^ERROR: /.test(String(x.undone.variables[0].done)), JSON.stringify(x.undone.variables));
  // a put-back that fails: a field write refused
  h = ready({ fieldPutBackFails: true });
  h.run('full-size');
  h.lockFields = true;
  x = h.run('full-size-off')['full-size'];
  check('30 a field put-back that fails: all-back false, the error said', x.undone['all-back'] === false && x.undone.textures.some(t => Object.values(t.back).some(v => /^ERROR: /.test(String(v)))), JSON.stringify(x.undone.textures[0]));
  check('30 a failed put-back still leaves the record off (not undone twice)', h.ctx.puckTextures.full.on === false);
});
// 31. export-early: all textures into original-early, nothing marked written; the export after it writes all into original
guard('31', () => {
  const g = ready();
  g.run('full-size');
  const e = g.run('export-early');
  const early = Object.keys(g.files).filter(k => k.includes('/original-early/'));
  check('31 export-early: four files in original-early, none in original', e.written === 4 && e.folder === 'runtime/puck-textures/original-early' && early.length === 4
    && !Object.keys(g.files).some(k => /\/original\//.test(k)), JSON.stringify(Object.keys(g.files)));
  check('31 export-early: says full-size on', e['full-size-on'] === true, JSON.stringify(e).slice(0, 200));
  const st = g.run('state');
  check('31 export-early: nothing marked written, the entries marked early', st.summary.exports.length === 4 && st.summary.exports.every(x => x.early === true), JSON.stringify(st.summary.exports));
  const x = g.run('export');
  check('31 the export after it: all four written into original', x.written === 4 && x.folder === 'runtime/puck-textures/original' && Object.keys(g.files).filter(k => /\/original\/[^/]+$/.test(k)).length === 4, JSON.stringify(x.files.map(f => f.skipped || f.steps)));
  check('31 the export after it: those marked written (a second export skips them)', g.run('export').written === 0);
  const y = g.run('export-early');
  check('31 export-early again: writes all again', y.written === 4);
  check('31 no reply with an absolute path', g.replies.every(s => !s.includes('Fake')));
});
// 32. apply-same: each slot its own exported picture; apply-swap after it reuses the instances
guard('32', () => {
  const g = ready();
  g.run('export');
  const r = g.run('apply-same');
  const shown = m => m.TextureParameterValues.find(p => p.ParameterInfo.Name === 'Base Color + Linework').ParameterValue;
  check('32 same: two slots, each its own picture from original', r.changed === 2 && r.what === 'same'
    && r.slots[0].picture === 'runtime/puck-textures/original/T_DualityPuck_BCL.png' && r.slots[1].picture === 'runtime/puck-textures/original/T_DualityPuck_BCL_02.png'
    && shown(g.itemMesh.mats[0]).from === ORIGINAL_DIR + '/T_DualityPuck_BCL.png' && shown(g.itemMesh.mats[1]).from === ORIGINAL_DIR + '/T_DualityPuck_BCL_02.png', JSON.stringify(r.slots));
  check('32 same: loaded at the texture\'s size, set, ours, parameter reads the picture, instance made', r.slots.every(s => s.set === true && s['slot-holds-ours'] === true
    && s['parameter-reads-the-loaded-picture'] === true && s['instance-made'] === true) && r.slots[1].loaded.width === 1024 && r.slots[1].loaded.height === 512, JSON.stringify(r.slots));
  const ours = [g.itemMesh.mats[0], g.itemMesh.mats[1]];
  const s = g.run('apply-swap');
  check('32 swap after same: the same instances, none made, crosswise', s.changed === 2 && s.slots.every(x => x['instance-made'] === false) && g.calls.filter(c => c[0] === 'create-mid').length === 2
    && g.itemMesh.mats[0] === ours[0] && g.itemMesh.mats[1] === ours[1] && shown(ours[0]).from === ORIGINAL_DIR + '/T_DualityPuck_BCL_02.png', JSON.stringify(s.slots));
  const b = g.run('restore');
  check('32 restore after same and swap: both back to the game\'s', b.restored.length === 2 && b.restored.every(x => x.restored === true && x['colour-texture-as-before'] === true)
    && g.itemMesh.mats[0] === g.handMids[0] && g.itemMesh.mats[1] === g.handMids[1], JSON.stringify(b.restored));
  const h = ready();
  const n = h.run('apply-same');
  check('32 same before any export: nothing loaded, nothing changed', n.changed === 0 && n.slots.every(x => /not loaded/.test(x.left)) && !h.calls.some(c => c[0] === 'create-mid'), JSON.stringify(n.slots));
});
// 33. dispose with full-size on undoes it; the another-world branch undoes it
guard('33', () => {
  const g = ready();
  g.run('full-size');
  const d = g.run('dispose');
  check('33 dispose with full-size on: undone, all back', d.present === true && d['full-size-undone'] && d['full-size-undone']['all-back'] === true
    && g.cvars['r.Streaming.UseAllMips'] === 0 && Object.values(g.T).every(t => fields(t) === 'false,false,false') && g.ctx.puckTextures === undefined, JSON.stringify(d).slice(0, 400));
  const h = ready();
  h.run('full-size');
  h.ctx.GWorld = { world: 2 };
  const r = h.run('state');
  check('33 another world with full-size on: undone, all back, the old record dropped', r['earlier-record'] && r['earlier-record']['full-size-undone'] && r['earlier-record']['full-size-undone']['all-back'] === true
    && h.cvars['r.Streaming.UseAllMips'] === 0 && Object.values(h.T).every(t => fields(t) === 'false,false,false') && r.summary['full-size-on'] === false, JSON.stringify(r).slice(0, 400));
  const k = ready();
  const d2 = k.run('dispose');
  check('33 dispose without full-size: no undo field', d2['full-size-undone'] === undefined, JSON.stringify(d2).slice(0, 200));
  const m = makeGame();
  const nf = m.run('full-size');
  check('33 full-size before the read: refused, nothing called', nf.missing && nf.missing.some(x => /read comes first/.test(x)) && nf['full-size'].on === false
    && !m.seq.some(x => x[0] !== 'cvar-read'), JSON.stringify(nf));
});
// 34. the whole third-try sequence (PLAN2's probe words, in order): every reply bounded, no error field, no absolute path
// (version 3: a second pass with a cached size bias of 3 on every texture and cinematic levels on one)
const ALL3 = { T_DualityPuck_BCL: 3, T_DualityPuck_BCL_02: 3, T_DualityPuck_LightMasks: 3, T_DualityPuck_FXMasks: 3 };
for (const [pass, extra] of [['', {}], [' (bias 3, cinematic levels)', { cachedBias: ALL3, cinematic: { T_DualityPuck_BCL: 3 } }]]) guard('34' + pass, () => {
  const g = makeGame(Object.assign({ enums: true }, extra));
  for (const w of ['routines', 'take-out']) g.run(w);
  g.advance(3000);
  for (const w of ['read', 'page-2', 'full-size']) g.run(w);
  const during = Object.values(g.T).map(t => [t._res.bias, t._res.cine, t._res.force].join()).join(';');
  g.advance(8000);
  for (const w of ['export-early']) g.run(w);
  g.advance(6000);
  for (const w of ['export', 'full-size-off', 'apply-same', 'apply-swap', 'state', 'restore', 'state', 'put-away']) g.run(w);
  g.advance(2000);
  g.run('watch'); g.advance(61000);
  for (const w of ['watched', 'page-2', 'state', 'dispose']) g.run(w);
  const parsed = g.replies.map(s => JSON.parse(s));
  check('34 PLAN2 words' + pass + ': no reply with an error field', parsed.every(p => p.error === undefined), JSON.stringify(parsed.filter(p => p.error).map(p => [p.word, p.error])));
  check('34 PLAN2 words' + pass + ': every reply ASCII, at most 8191 bytes, no absolute path', g.replies.every(s => /^[\x00-\x7f]*$/.test(s) && s.length <= 8191 && !s.includes('Fake')), g.replies.map(s => s.length).join());
  check('34 PLAN2 words' + pass + ': every reply but read, watched and their pages fits one page (7000 bytes)',
    parsed.every((p, i) => ['read', 'watched', 'page-2'].includes(p.word) || Buffer.byteLength(g.replies[i], 'utf8') < 7000), parsed.map((p, i) => p.word + ':' + g.replies[i].length).join());
  check('34 PLAN2 words' + pass + ': while full-size held, every texture had bias 0' + (extra.cinematic ? ', its cinematic levels in use' : '') + ' and was told to stay',
    during === Array(4).fill('0,' + (extra.cinematic ? 'true' : 'false') + ',true').join(';'), during);
  check('34 PLAN2 words' + pass + ': everything back at the end', g.cvars['r.Streaming.UseAllMips'] === 0 && Object.values(g.T).every(t => fields(t) === 'false,false,false')
    && Object.values(g.T).every(t => t._res.bias === (extra.cachedBias ? 3 : 0) && t._res.cine === false)
    && g.itemMesh.mats[0] === g.handMids[0] && g.itemMesh.mats[1] === g.handMids[1] && g.timers.length === 0);
  check('34 PLAN2 words' + pass + ': no field that is only read was ever written', !g.seq.some(x => x[0] === 'bad-write'), JSON.stringify(g.seq.filter(x => x[0] === 'bad-write')));
});
// 35. (checker, 2026-12-10) a float variable is put back to what it read, not to its 4-place rounding: a mip bias of
// one third is asked 0 and must read one third again afterwards; the full-size and full-size-off replies stay under
// 7000 characters
guard('35', () => {
  const g = ready({ mipBias: 1 / 3 });
  const f = g.run('full-size');
  check('35 full-size reply under 7000 characters', lastReply(g).length < 7000, lastReply(g).length);
  check('35 a third: asked 0 and took', f['full-size'].asked.some(a => a.variable === 'streaming-mip-bias' && a.set === true) && g.cvars['r.Streaming.MipBias'] === 0, JSON.stringify(f['full-size'].asked));
  const o = g.run('full-size-off')['full-size'];
  check('35 full-size-off reply under 7000 characters', lastReply(g).length < 7000, lastReply(g).length);
  check('35 a third put back exactly, all back', g.cvars['r.Streaming.MipBias'] === 1 / 3 && o.undone['all-back'] === true, JSON.stringify([g.cvars['r.Streaming.MipBias'], o.undone.variables]));
});
// 36. (version 3) the cached size bias: where it reads as a number above 0 it is set to 0 after that texture's three
// fields, what it read is kept, and full-size-off puts it back; where it reads 0, is not there or is not a number it is
// left alone; a write that throws, a write that does not take and a put-back that fails are each said
guard('36', () => {
  const g = ready({ cachedBias: { T_DualityPuck_BCL: 3, T_DualityPuck_BCL_02: 3, T_DualityPuck_LightMasks: 1 } });
  const f = g.run('full-size')['full-size'];
  const row = (ff, n) => ff.textures.find(x => x.texture === n);
  check('36 bias above 0: what it read before, 0 after, on the three textures', row(f, 'T_DualityPuck_BCL').seen.before['cached-lod-bias'] === 3 && row(f, 'T_DualityPuck_BCL').seen.after['cached-lod-bias'] === 0
    && row(f, 'T_DualityPuck_LightMasks').seen.before['cached-lod-bias'] === 1 && row(f, 'T_DualityPuck_LightMasks').seen.after['cached-lod-bias'] === 0
    && g.T.BCL._res.bias === 0 && g.T.BCL2._res.bias === 0 && g.T.LM._res.bias === 0, JSON.stringify(f.textures.map(x => x.seen)));
  const biasWrites = g.seq.filter(x => x[0] === 'field' && x[2] === 'CachedCombinedLODBias');
  check('36 bias 0: read as 0 and not written', row(f, 'T_DualityPuck_FXMasks').seen.before['cached-lod-bias'] === 0 && biasWrites.length === 3
    && biasWrites.every(x => x[3] === 0 && x[1] !== 'T_DualityPuck_FXMasks'), JSON.stringify(biasWrites));
  const perTex = n => g.seq.filter(x => x[0] === 'field' && x[1] === n).map(x => x[2]).join();
  check('36 the bias is written after that texture\'s three fields', perTex('T_DualityPuck_BCL') === 'bForceMiplevelsToBeResident,bIgnoreStreamingMipBias,bGlobalForceMipLevelsToBeResident,CachedCombinedLODBias'
    && perTex('T_DualityPuck_FXMasks') === 'bForceMiplevelsToBeResident,bIgnoreStreamingMipBias,bGlobalForceMipLevelsToBeResident', perTex('T_DualityPuck_BCL') + ' | ' + perTex('T_DualityPuck_FXMasks'));
  const rec = g.ctx.puckTextures.full;
  const kept = n => rec.textures.find(x => x.name === n).wrote.filter(w => w[0] === 'cached-lod-bias');
  check('36 what it keeps: the bias as it read, only where it wrote', JSON.stringify(kept('T_DualityPuck_BCL')) === '[["cached-lod-bias",3]]' && JSON.stringify(kept('T_DualityPuck_LightMasks')) === '[["cached-lod-bias",1]]'
    && kept('T_DualityPuck_FXMasks').length === 0, JSON.stringify(rec.textures.map(x => x.wrote)));
  check('36 full-size reply under 7000 bytes, ASCII', Buffer.byteLength(lastReply(g), 'utf8') < 7000 && /^[\x00-\x7f]*$/.test(lastReply(g)), lastReply(g).length);
  const again = g.run('full-size')['full-size'];
  check('36 full-size twice: what holds now carries the seen fields per texture', again.already === true && again.now.textures.length === 4
    && again.now.textures.every(x => x.length === 3 && x[2]['cached-lod-bias'] === 0), JSON.stringify(again.now.textures));
  g.seq.length = 0;
  const o = g.run('full-size-off')['full-size'];
  const back = (oo, n) => oo.undone.textures.find(x => x.texture === n);
  check('36 off: held until now says bias 0', o['held-until-now'].textures.every(x => x.length === 3 && x[2]['cached-lod-bias'] === 0), JSON.stringify(o['held-until-now'].textures));
  check('36 off: every bias back to what it read, all back', g.T.BCL._res.bias === 3 && g.T.BCL2._res.bias === 3 && g.T.LM._res.bias === 1 && g.T.FX._res.bias === 0 && o.undone['all-back'] === true
    && back(o, 'T_DualityPuck_BCL').back['cached-lod-bias'] === true && back(o, 'T_DualityPuck_BCL')['seen-now']['cached-lod-bias'] === 3
    && back(o, 'T_DualityPuck_FXMasks').back['cached-lod-bias'] === undefined, JSON.stringify(o.undone.textures));
  check('36 off: the three fields back too', Object.values(g.T).every(t => fields(t) === 'false,false,false'), Object.values(g.T).map(fields).join(';'));
  check('36 off reply under 7000 bytes', Buffer.byteLength(lastReply(g), 'utf8') < 7000, lastReply(g).length);
  check('36 no field that is only read was written', !g.seq.some(x => x[0] === 'bad-write'));
  // a put-back that fails
  const h = ready({ cachedBias: { T_DualityPuck_BCL: 2 }, biasPutBackFails: true });
  h.run('full-size');
  h.lockBias = true;
  const x = h.run('full-size-off')['full-size'];
  check('36 a bias put-back that fails: all-back false, the error said, the three fields still back', x.undone['all-back'] === false && /^ERROR: /.test(String(back(x, 'T_DualityPuck_BCL').back['cached-lod-bias']))
    && h.T.BCL._res.bias === 0 && Object.values(h.T).every(t => fields(t) === 'false,false,false'), JSON.stringify(back(x, 'T_DualityPuck_BCL')));
  // a write that throws at full-size: said, nothing kept for it, nothing to put back
  const k = ready({ cachedBias: { T_DualityPuck_BCL: 2 }, biasWriteFails: true });
  const fk = k.run('full-size')['full-size'];
  check('36 a bias write that throws: the error said, the bias as it was, nothing kept', /^ERROR: /.test(String(row(fk, 'T_DualityPuck_BCL')['write-error-cached-lod-bias'])) && k.T.BCL._res.bias === 2
    && row(fk, 'T_DualityPuck_BCL').seen.after['cached-lod-bias'] === 2 && k.ctx.puckTextures.full.textures.every(t => t.wrote.every(w => w[0] !== 'cached-lod-bias')), JSON.stringify(row(fk, 'T_DualityPuck_BCL')));
  check('36 a bias write that throws: off is all back', k.run('full-size-off')['full-size'].undone['all-back'] === true && k.T.BCL._res.bias === 2);
  // a write that is taken without an error and changes nothing: the reply shows that it did not take
  const s = ready({ cachedBias: { T_DualityPuck_BCL: 2 }, biasReadOnly: true });
  const fs2 = s.run('full-size')['full-size'];
  check('36 a bias write that does not take: after still reads 2', row(fs2, 'T_DualityPuck_BCL').seen.before['cached-lod-bias'] === 2 && row(fs2, 'T_DualityPuck_BCL').seen.after['cached-lod-bias'] === 2, JSON.stringify(row(fs2, 'T_DualityPuck_BCL').seen));
  check('36 a bias write that does not take: off is all back (it reads what it read)', s.run('full-size-off')['full-size'].undone['all-back'] === true && s.T.BCL._res.bias === 2);
  // not there, or not a number, or below 0: left alone
  const n = ready({ noTexFields: true, cachedBias: { T_DualityPuck_BCL: 3 } });
  const fn = n.run('full-size')['full-size'];
  check('36 fields absent: the seen fields say not there, the bias is not written', fn.textures.every(t => Object.values(t.seen.before).every(v => v === 'not there') && Object.values(t.seen.after).every(v => v === 'not there'))
    && n.T.BCL._res.bias === 3 && !n.seq.some(q => q[0] === 'field'), JSON.stringify(fn.textures[0].seen));
  const m = ready({ cachedBias: { T_DualityPuck_BCL: 'three', T_DualityPuck_BCL_02: -1 } });
  const fm = m.run('full-size')['full-size'];
  check('36 a bias that is not a number, or is below 0: said, not written', row(fm, 'T_DualityPuck_BCL').seen.before['cached-lod-bias'] === 'string' && row(fm, 'T_DualityPuck_BCL_02').seen.before['cached-lod-bias'] === -1
    && m.T.BCL._res.bias === 'three' && m.T.BCL2._res.bias === -1 && !m.seq.some(q => q[0] === 'field' && q[2] === 'CachedCombinedLODBias'), JSON.stringify([row(fm, 'T_DualityPuck_BCL').seen, row(fm, 'T_DualityPuck_BCL_02').seen]));
});
// 37. (version 3) the cinematic groups handed to the prestream: 0 where every texture's count of cinematic levels
// reads 0 (section 23 checks the call); -1, every group, where one reads other than 0 or cannot be read. The
// component's off call ends the use of the cinematic levels and the hold by time.
guard('37', () => {
  const g = ready({ cinematic: { T_DualityPuck_BCL: 3 } });
  const t0 = g.clock / 1000;
  const f = g.run('full-size')['full-size'];
  check('37 a texture with cinematic levels: every group named', f['cinematic-groups'] === -1
    && JSON.stringify(g.seq.filter(x => x[0] === 'force-flag' || x[0] === 'prestream').map(x => x.slice(2))) === '[[true],[120,false,-1]]', JSON.stringify(g.seq.filter(x => x[0] === 'prestream')));
  check('37 the facts say the count', f.textures.find(x => x.texture === 'T_DualityPuck_BCL').facts['cinematic-mips'] === 3 && f.textures.find(x => x.texture === 'T_DualityPuck_FXMasks').facts['cinematic-mips'] === 0, JSON.stringify(f.textures.map(x => x.facts)));
  check('37 seen: the cinematic levels in use after, held for 120 seconds from now', Object.values(g.T).every(t => t._res.cine === true)
    && f.textures.every(x => x.seen.before['cinematic-in-use'] === false && x.seen.after['cinematic-in-use'] === true && x.seen.before['held-until'] === 0 && Math.abs(x.seen.after['held-until'] - (t0 + 120)) < 0.001), JSON.stringify(f.textures.map(x => x.seen)));
  const o = g.run('full-size-off')['full-size'];
  check('37 off: the cinematic levels no longer in use, the hold by time ended, all back', Object.values(g.T).every(t => t._res.cine === false && t._res.until < g.clock / 1000) && o.undone['all-back'] === true
    && o.undone.textures.every(x => x['seen-now']['cinematic-in-use'] === false), JSON.stringify(o.undone.textures.map(x => x['seen-now'])));
  const h = ready({ noCinematicFact: true });
  const fh = h.run('full-size')['full-size'];
  check('37 the count cannot be read: every group named', fh['cinematic-groups'] === -1 && h.seq.filter(x => x[0] === 'prestream')[0][4] === -1 && fh.textures.every(x => x.facts['cinematic-mips'] === null), JSON.stringify([fh['cinematic-groups'], fh.textures[0].facts]));
  const z = ready();
  const fz = z.run('full-size')['full-size'];
  check('37 every count 0: no group named, the levels not in use, the hold by time set', fz['cinematic-groups'] === 0 && z.seq.filter(x => x[0] === 'prestream')[0][4] === 0 && Object.values(z.T).every(t => t._res.cine === false)
    && fz.textures.every(x => x.seen.after['cinematic-in-use'] === false && x.seen.after['held-until'] > x.seen.before['held-until']), JSON.stringify(fz.textures[0].seen));
  const c = ready({ noCompRoutines: true, cinematic: { T_DualityPuck_BCL: 3 } });
  const fc = c.run('full-size')['full-size'];
  check('37 no component routines: the groups still said, nothing prestreamed, the hold by time as it was', fc['cinematic-groups'] === -1 && !c.seq.some(x => x[0] === 'prestream')
    && fc.textures.every(x => x.seen.after['held-until'] === x.seen.before['held-until']), JSON.stringify(fc.textures[0].seen));
});
// 38. (version 3) every export row says what the texture's read-only fields read at the moment of the draw
guard('38', () => {
  const g = ready({ cachedBias: { T_DualityPuck_BCL: 3 } });
  g.T.BCL._res.pending = true;
  const e = g.run('export-early');
  const early = lastReply(g);
  const file = (r, n) => r.files.find(x => x.texture === n);
  check('38 export rows carry the seen fields', e.files.length === 4 && e.files.every(r => r.seen && Object.keys(r.seen).join() === 'cached-lod-bias,streaming-pending,cinematic-in-use,held-until')
    && file(e, 'T_DualityPuck_BCL').seen['streaming-pending'] === true && file(e, 'T_DualityPuck_BCL').seen['cached-lod-bias'] === 3
    && file(e, 'T_DualityPuck_FXMasks').seen['streaming-pending'] === false && file(e, 'T_DualityPuck_FXMasks').seen['cached-lod-bias'] === 0, JSON.stringify(e.files.map(r => r.seen)));
  g.run('full-size');
  g.T.BCL._res.pending = false;
  const x = g.run('export');
  check('38 after full-size the rows read bias 0, loading settled, held ahead of now', x.written === 4 && file(x, 'T_DualityPuck_BCL').seen['cached-lod-bias'] === 0 && file(x, 'T_DualityPuck_BCL').seen['streaming-pending'] === false
    && x.files.every(r => r.seen['held-until'] > g.clock / 1000), JSON.stringify(x.files.map(r => r.seen)));
  check('38 both export replies under 7000 bytes', Buffer.byteLength(early, 'utf8') < 7000 && Buffer.byteLength(lastReply(g), 'utf8') < 7000, early.length + ',' + lastReply(g).length);
  check('38 the fields that are only read were never written', !g.seq.some(q => q[0] === 'bad-write'), JSON.stringify(g.seq.filter(q => q[0] === 'bad-write')));
  const n = ready({ noTexFields: true });
  const xn = n.run('export');
  check('38 fields absent: every row says not there, the export unaffected', xn.written === 4 && xn.files.every(r => Object.values(r.seen).every(v => v === 'not there')), JSON.stringify(xn.files.map(r => r.seen)));
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
