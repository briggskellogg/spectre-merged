// Offline test of mod/candidate/three-body-hud-cue.js and mod/probe/three-body-hud-facts.js against stand-ins for the
// player state, the three bodies and the HUD objects as READ in the bundle (JS_InventoryWidget.InventoryPlaceSpectre
// .DisplayImage, JS_PlayerStatusSpectreStatusWrapper.SpectreStatusWidget0/1.Portrait; see
// tools/pending/three-body/cue-and-choice.md). The stand-ins are ours: this shows the step's logic (what it writes,
// when, what it gives back), not the game's answers.
// usage: node tools/test-three-body-hud-cue.cjs
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-hud-cue.js'), 'utf8');
const PROBE = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-hud-facts.js'), 'utf8');
let passed = 0, failed = 0;
const check = (name, ok, detail) => { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (detail === undefined ? '' : ': ' + String(detail).slice(0, 600))); } };
const near = (a, b, t = 1e-6) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= t);
const val = c => [c.R, c.G, c.B, c.A];
const HUE = [[1, 0.9911, 0.0018], [0, 0.557, 1], [1, 0.0018, 0]];
const NAMES = ['alpha', 'beta', 'omega'];
const ORIG = { icon: [1, 1, 1, 0.9], shadow: [0, 1, 1, 1] };
const wantIcon = i => HUE[i].concat([ORIG.icon[3]]);
const wantShadow = i => HUE[i].concat([ORIG.shadow[3]]);

function FLinearColor() { this.R = 0; this.G = 0; this.B = 0; this.A = 0; }
const lc = a => { const c = new FLinearColor(); c.R = a[0]; c.G = a[1]; c.B = a[2]; c.A = a[3]; return c; };
const textObj = s => ({ raw: s, ToString() { return this.raw; } });

function makeGame(opt = {}) {
  const g = { writes: 0, calls: [], timers: [], cleared: 0, clock: 1000, frameNo: 500, widgets: [] };
  const INV = { cls: 'inventory' }, WRAP = { cls: 'wrapper' };
  g.INV = INV; g.WRAP = WRAP;
  const n = opt.bodies || 3;
  const bodies = [];
  for (let i = 0; i < n; i++) {
    const pawn = { dead: false, toString: () => '[BP_Spectre_Pawn_FT_C_' + i + ']' };
    const state = { getPawn: () => pawn, toString: () => '[AvatarState_' + i + ']' };
    bodies.push({ pawn, state });
  }
  g.bodies = bodies;
  let control = 0, next = n > 1 ? 1 : null;
  const ps = { dead: false, get AvatarStates() { return bodies.map(b => b.state); },
    GetNextUncontrolledAvatar: () => (next === null ? null : bodies[next].pawn), toString: () => '[PlayerState]' };
  const pc = { dead: false, PlayerState: ps, K2_GetPawn: () => bodies[control].pawn, toString: () => '[BP_SpectreShootingRangeController_C_1]' };
  g.ps = ps; g.pc = pc;
  // HUD stand-ins, with the fields and routines the bundle declares (see the file head).
  g.image = (o = {}) => {
    let col = lc(ORIG.icon);
    const img = { dead: false, writes: 0, Brush: { ResourceObject: { path: '/Game/UI/T_PuckIcon.T_PuckIcon' } }, RenderOpacity: 1,
      get ColorAndOpacity() { if (o.unreadable) throw Error('no colour'); return lc(val(col)); }, GetVisibility: () => 4, toString: () => '[Image_Puck]',
      overwrite(c) { col = lc(c); } };
    // throws: the setter throws (counted in g.throws); ignoresBack: writes of the original colour do not take.
    if (!o.noSetter) img.SetColorAndOpacity = function (c) {
      if (o.throws) { g.throws = (g.throws || 0) + 1; throw Error('setter threw'); }
      g.writes++; this.writes++; g.calls.push('icon');
      if (o.ignoresBack && near(val(c), ORIG.icon)) return;
      if (!o.ignores) col = lc(val(c)); };
    return img;
  };
  g.text = s => {
    let t = textObj(s);
    return { dead: false, writes: 0, GetText: () => textObj(t.raw), SetText(x) { g.writes++; this.writes++; g.calls.push('name'); t = textObj(x.ToString()); },
      GetVisibility: () => 4, ColorAndOpacity: { SpecifiedColor: lc([1, 1, 1, 1]) }, toString: () => '[TextBlock_DisplayName]' };
  };
  g.portrait = (k, o = {}) => {
    let sc = lc(ORIG.shadow);
    // MaterialDynamic: the portrait's dynamic material (bundle 191122); null as before update() made it.
    return { dead: false, writes: 0, AvatarIndex: k, ShadowOffset: { X: 0, Y: 0 }, PortraitTexture: { path: '/Game/UI/T_Portrait_' + k + '.T' },
      MaterialDynamic: o.noMaterial ? null : { dead: false, path: '/Engine/Transient.MID_Portrait_' + k },
      get ShadowColor() { return lc(val(sc)); }, SetShadowColor(c) { g.writes++; this.writes++; g.calls.push('shadow'); sc = lc(val(c)); },
      PortraitImage: g.image(), toString: () => '[JS_PortraitWidget_' + k + ']', overwrite(c) { sc = lc(c); } };
  };
  g.addInventory = (o = {}) => {
    const img = o.noImage ? null : g.image(o);
    const slot = { dead: false, DisplayImage: img, ActionKey: { KeyboardText: { GetText: () => textObj('F4') }, InputActionName: 'DualityEquipment' },
      PendingSwapPanel: { GetVisibility: () => 2 }, RecallProgressWidget: { GetVisibility: () => 1 }, GetVisibility: () => 4, toString: () => '[WBP_PuckSlot_C_0]' };
    if (o.name) slot.DisplayName = g.text(o.name);
    // State: JS_AnimatedShowHideWidget's show/hide state (bundle 186019; 0 Hidden, 1 Hiding, 2 Shown, 3 Showing).
    const w = { dead: false, cls: INV, owner: o.foreign ? {} : pc, InventoryPlaceSpectre: slot, State: 0, GetOwningPlayer() { return this.owner; }, GetVisibility: () => 4, toString: () => '[WBP_Inventory_C_0]' };
    g.widgets.push(w);
    return { w, slot, img, name: slot.DisplayName || null };
  };
  g.addWrapper = (o = {}) => {
    const p0 = g.portrait(0, o), p1 = g.portrait(1, o);
    const s0 = { dead: false, Portrait: p0, WidgetAvatarState: bodies[0].state, LowHealthBackground: { BrushColor: lc([1, 1, 1, 0]) }, GetVisibility: () => 4, toString: () => '[WBP_BottomBar_C_0]' };
    const s1 = { dead: false, Portrait: p1, WidgetAvatarState: bodies[1].state, LowHealthBackground: { BrushColor: lc([1, 1, 1, 0]) }, GetVisibility: () => 4, toString: () => '[WBP_BottomBar_C_1]' };
    const w = { dead: false, cls: WRAP, owner: pc, SpectreStatusWidget0: s0, SpectreStatusWidget1: s1,
      AvatarSwitcher: { GetActiveWidgetIndex: () => (control === 0 ? 1 : 0) }, CallToActionWidget: { GetVisibility: () => 1, toString: () => '[WBP_CTA_C_0]' },
      GetOwningPlayer() { return this.owner; }, GetVisibility: () => 4, toString: () => '[WBP_StatusWrapper_C_0]' };
    g.widgets.push(w);
    return { w, p0, p1 };
  };
  const classOf = c => { const f = function () {}; f.GetDefaultObject = () => ({ GetClass: () => c }); return f; };
  const world = { name: 'range' };
  g.world = world;
  const ctx = {
    GWorld: world, LocalRangeController: pc, FLinearColor,
    IsValidUObject: o => !!o && !o.dead,
    LibJavascript: { GetNetMode: () => 0 },
    LibGameplay: { GetCurrentLevelName: () => 'ShootingRange_P', GetPlayerController: () => ctx.LocalRangeController, GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => (opt.cap === undefined ? n : opt.cap) }) },
    LibSystem: { GetPathName: o => (o && o.path) || '', GetFrameCount: () => g.frameNo },
    LibText: { Conv_StringToText: s => textObj(String(s)) },
    UWidgetBlueprintLibrary: { GetAllWidgetsOfClass: (w, arr, cls, top) => { g.finds = (g.finds || 0) + 1; return { FoundWidgets: g.widgets.filter(x => x.cls === cls && !x.dead) }; } },
    JS_InventoryWidget: classOf(INV), JS_PlayerStatusSpectreStatusWrapper: classOf(WRAP),
    Date: { now: () => g.clock },
    setInterval: (fn, ms) => { const t = () => fn(); t.ms = ms; g.timers.push(t); return g.timers.length; },
    clearInterval: () => { g.cleared++; }
  };
  if (opt.noWrapperClass) delete ctx.JS_PlayerStatusSpectreStatusWrapper;
  if (opt.noInventoryClass) delete ctx.JS_InventoryWidget;
  if (opt.noFrame) delete ctx.LibSystem.GetFrameCount;
  if (opt.noLibrary) delete ctx.UWidgetBlueprintLibrary;
  ctx.global = ctx;
  vm.createContext(ctx);
  g.ctx = ctx;
  g.run = (src, word) => { ctx.scriptStageWord = word; const r = vm.runInContext(src, ctx); return r === 'Aux' ? r : JSON.parse(r); };
  g.step = word => g.run(STEP, word);
  g.probe = word => g.run(PROBE, word);
  // frame(): 7 ms later, the next engine frame, the newest timer runs (twice: the second run is the same frame).
  g.frame = (k = 1) => { for (let i = 0; i < k; i++) { g.clock += 7; g.frameNo++; const t = g.timers[g.timers.length - 1]; if (t) { t(); t(); } } };
  g.ms = total => g.frame(Math.ceil(total / 7));
  g.control = i => { control = i; next = (i + 1) % n; };
  g.setNext = i => { next = i; };
  return g;
}
const st = g => g.ctx.global.threeBodyHudCue.state();

// 1. install, three bodies: the next body's colour on the puck icon and both portraits; no text part, so no name
{
  const g = makeGame();
  const inv = g.addInventory(), wr = g.addWrapper();
  const r = g.step();
  check('1 installed', r.installed === true && r.bodies === 3, JSON.stringify(r));
  check('1 next is beta', r.next === 1 && r['in-control'] === 0);
  check('1 icon beta, alpha of the original kept', near(val(inv.img.ColorAndOpacity), wantIcon(1)), val(inv.img.ColorAndOpacity));
  check('1 portraits beta', near(val(wr.p0.ShadowColor), wantShadow(1)) && near(val(wr.p1.ShadowColor), wantShadow(1)));
  check('1 three writes', g.writes === 3, g.writes);
  const s = r.state;
  check('1 puck-name absent with its reason', s.parts['puck-name'].absent && /DisplayName/.test(s.parts['puck-name'].absent), JSON.stringify(s.parts['puck-name']));
  check('1 one timer', g.timers.length === 1);
  // 2. nothing written twice: many frames and periods with nothing changed
  g.ms(3000);
  check('2 no write while nothing changes', g.writes === 3, g.writes);
  check('2 one look per frame', st(g).looks.looks <= st(g).looks.runs / 2 + 1, JSON.stringify(st(g).looks));
  // 3. the puck key's choice: next becomes omega
  g.setNext(2); g.frame();
  check('3 icon omega in the frame of the change', near(val(inv.img.ColorAndOpacity), wantIcon(2)));
  check('3 portraits omega', near(val(wr.p0.ShadowColor), wantShadow(2)) && near(val(wr.p1.ShadowColor), wantShadow(2)));
  check('3 three more writes', g.writes === 6, g.writes);
  check('3 state names omega', st(g)['next-name'] === 'omega');
  // 4. the three bodies and both choices each
  let ok = true, detail = '';
  for (let c = 0; c < 3; c++) for (const k of [1, 2]) {
    const nx = (c + k) % 3; g.control(c); g.setNext(nx); g.frame();
    if (!near(val(inv.img.ColorAndOpacity), wantIcon(nx)) || !near(val(wr.p1.ShadowColor), wantShadow(nx))) { ok = false; detail += c + '>' + nx + ' '; }
    if (st(g)['in-control'] !== c || st(g).next !== nx) { ok = false; detail += 'idx ' + c + '>' + nx + ' '; }
  }
  check('4 every body in control, both choices', ok, detail);
  // 5. the game overwrites the icon colour: put back at the next period, counted
  const before = g.writes;
  inv.img.overwrite([0.3, 0.3, 0.3, 0.9]);
  g.ms(300);
  const pi = st(g).parts['puck-icon'];
  check('5 reapplied once', pi.reapplied === 1 && g.writes === before + 1, JSON.stringify({ re: pi.reapplied, w: g.writes - before }));
  check('5 overwritten value recorded', near(pi.entries[0]['overwritten-with'], [0.3, 0.3, 0.3, 0.9]));
  // 6. no next body (the next body is the body in control): originals back until there is one
  g.setNext(st(g)['in-control']); g.frame();
  check('6 no next body: icon original', near(val(inv.img.ColorAndOpacity), ORIG.icon));
  check('6 no next body: portrait original', near(val(wr.p0.ShadowColor), ORIG.shadow));
  g.setNext((st(g)['in-control'] + 1) % 3); g.frame();
  check('6 next again: coloured again', near(val(inv.img.ColorAndOpacity), wantIcon(st(g).next)));
  // 7. install again while active: nothing started twice
  const w0 = g.writes, r2 = g.step('install');
  check('7 already installed', r2['already-installed'] === true && g.timers.length === 1 && g.writes === w0, JSON.stringify(r2));
  // 8. restore: every original back, the record stays, writing stops
  const rr = g.step('restore');
  check('8 restored', rr.restored === true && rr.state.active === false, JSON.stringify(rr).slice(0, 300));
  check('8 icon original', near(val(inv.img.ColorAndOpacity), ORIG.icon));
  check('8 portraits original', near(val(wr.p0.ShadowColor), ORIG.shadow) && near(val(wr.p1.ShadowColor), ORIG.shadow));
  check('8 every entry restored true', rr.state.parts['puck-icon'].entries.every(e => e.restored === true) && rr.state.parts['portrait-shadow'].entries.every(e => e.restored === true),
    JSON.stringify(rr.state.parts['portrait-shadow'].entries.map(e => e.restored)));
  check('8 timer cleared', g.cleared === 1);
  const w1 = g.writes; g.setNext(0); g.ms(500);
  check('8 nothing written after restore', g.writes === w1);
  const rr2 = g.step('restore');
  check('8 restore twice writes nothing', g.writes === w1 && rr2.restored === true);
  check('8 state answers after restore', g.step('state').active === false);
  // 9. install anew after restore, then remove
  g.control(0);
  const r3 = g.step('install');
  check('9 install after restore', r3.installed === true && !r3['already-installed'] && g.timers.length === 2);
  check('9 coloured again', near(val(inv.img.ColorAndOpacity), wantIcon(1)));
  const rm = g.step('remove');
  check('9 removed', rm.removed === true && g.ctx.global.threeBodyHudCue === null);
  check('9 originals after remove', near(val(inv.img.ColorAndOpacity), ORIG.icon) && near(val(wr.p1.ShadowColor), ORIG.shadow));
  check('9 state after remove: absent', g.step('state').present === false);
  check('9 remove twice: says not installed', g.step('remove').removed === false);
}

// 10. widgets appearing late
{
  const g = makeGame();
  const r = g.step();
  check('10 installed with no widgets yet', r.installed === true && g.writes === 0, JSON.stringify(r).slice(0, 300));
  check('10 absent reasons', /no JS_InventoryWidget/.test(r.state.parts['puck-icon'].absent) && /no JS_PlayerStatusSpectreStatusWrapper/.test(r.state.parts['portrait-shadow'].absent),
    JSON.stringify(r.state.parts['puck-icon'].absent));
  g.ms(400);
  const inv = g.addInventory(), wr = g.addWrapper();
  g.ms(1100);
  check('10 found within a second', near(val(inv.img.ColorAndOpacity), wantIcon(1)) && near(val(wr.p0.ShadowColor), wantShadow(1)), JSON.stringify(st(g).parts['puck-icon']).slice(0, 300));
  check('10 absent cleared', st(g).parts['puck-icon'].absent === null && st(g).parts['portrait-shadow'].absent === null);
  // 11. the HUD rebuilt: the old widget gone, a new one found and coloured; the old record says gone
  inv.w.dead = true; inv.img.dead = true;
  const inv2 = g.addInventory();
  g.ms(1100);
  check('11 new widget coloured', near(val(inv2.img.ColorAndOpacity), wantIcon(1)));
  const ents = st(g).parts['puck-icon'].entries;
  check('11 old record gone, new live', ents.some(e => e.restored === 'gone' && !e.live) && ents.some(e => e.live && e.target === 1), JSON.stringify(ents.map(e => [e.live, e.restored, e.target])));
  // a foreign player's widget is never touched
  const other = g.addInventory({ foreign: true });
  g.ms(5100);
  check('11 foreign widget untouched', other.img.writes === 0);
  g.step('remove');
}

// 12. an element absent: no wrapper class; the icon still works, the portrait part refused with its reason
{
  const g = makeGame({ noWrapperClass: true });
  const inv = g.addInventory();
  const r = g.step();
  check('12 installed', r.installed === true);
  check('12 portrait refused', /not reachable/.test(r.state.parts['portrait-shadow'].refused), JSON.stringify(r.state.parts['portrait-shadow']));
  check('12 icon coloured', near(val(inv.img.ColorAndOpacity), wantIcon(1)));
  g.step('remove');
}
// 13. routines missing: the image without SetColorAndOpacity; the widget library absent
{
  const g = makeGame();
  const inv = g.addInventory({ noSetter: true }); g.addWrapper();
  const r = g.step();
  check('13 icon refused: routine missing', /routine missing: DisplayImage.SetColorAndOpacity/.test(r.state.parts['puck-icon'].absent), JSON.stringify(r.state.parts['puck-icon']));
  check('13 icon untouched', near(val(inv.img.ColorAndOpacity), ORIG.icon));
  g.step('remove');
  const g2 = makeGame({ noLibrary: true });
  const r2 = g2.step();
  check('13 no widget library: refused with reason', r2.installed === false && /GetAllWidgetsOfClass/.test(r2.error) && g2.timers.length === 0, JSON.stringify(r2));
  const g3 = makeGame();
  const inv3 = g3.addInventory({ ignores: true });
  const r3 = g3.step();
  check('13 a write not taken: counted, not repeated', r3.state.parts['puck-icon']['not-taken'] === 1, JSON.stringify(r3.state.parts['puck-icon']));
  const w = g3.writes; g3.ms(1000);
  check('13 not repeated', g3.writes === w);
}
// 14. the name, where the puck widget has a text part of its own
{
  const g = makeGame();
  const inv = g.addInventory({ name: 'Puck' });
  const r = g.step();
  check('14 name beta', inv.name.GetText().ToString() === 'beta' && r.state.parts['puck-name'].absent === null, JSON.stringify(r.state.parts['puck-name']));
  g.setNext(2); g.frame();
  check('14 name omega', inv.name.GetText().ToString() === 'omega');
  const w = g.writes; g.ms(2000);
  check('14 name not rewritten while unchanged', g.writes === w);
  g.step('restore');
  check('14 name original back', inv.name.GetText().ToString() === 'Puck');
}
// 15. range re-entry: the old range's step ends with its originals back; a new install works in the new range
{
  const g = makeGame();
  const inv = g.addInventory(), wr = g.addWrapper();
  g.step();
  check('15 coloured', near(val(inv.img.ColorAndOpacity), wantIcon(1)));
  g.ctx.GWorld = { name: 'range-2' };
  g.frame();
  const s = st(g);
  check('15 ended out of scope', s.active === false && s['ended-why'] === 'out-of-scope', JSON.stringify(s).slice(0, 200));
  check('15 originals back', near(val(inv.img.ColorAndOpacity), ORIG.icon) && near(val(wr.p0.ShadowColor), ORIG.shadow));
  const r = g.step('install');
  check('15 new install in the new range', r.installed === true && !r['already-installed'], JSON.stringify(r).slice(0, 200));
  check('15 coloured again', near(val(inv.img.ColorAndOpacity), wantIcon(1)));
  // the roster changes: ended, originals back
  g.bodies.pop(); g.ms(300);
  check('15 roster changed: ended', st(g)['ended-why'] === 'roster-changed' && near(val(inv.img.ColorAndOpacity), ORIG.icon));
}
// 16. two bodies: inert, nothing written
{
  const g = makeGame({ bodies: 2 });
  g.addInventory(); g.addWrapper();
  const r = g.step();
  check('16 two bodies inert', r.installed === false && r.inert === true && g.writes === 0 && g.timers.length === 0, JSON.stringify(r));
}
// 17. the probe: reads, writes nothing, names the paths and indices; the keys word calls nothing
{
  const g = makeGame();
  const inv = g.addInventory(), wr = g.addWrapper();
  g.step();
  const w = g.writes;
  const p = g.probe('read');
  check('17 probe writes nothing', g.writes === w);
  check('17 probe indices', p['in-control'] === 0 && p.next === 1 && p['next-name'] === 'beta', JSON.stringify(p).slice(0, 300));
  check('17 probe portrait colour and index', near(p.wrappers.items[0].status[0].portrait['shadow-colour'], wantShadow(1)) && p.wrappers.items[0].status[1]['avatar-index'] === 1,
    JSON.stringify(p.wrappers.items[0].status[0]).slice(0, 400));
  check('17 probe switcher index', p.wrappers.items[0]['switcher-active-index'] === 1);
  check('17 probe icon colour and path', near(p.inventories.items[0].puck.image['colour-and-opacity'], wantIcon(1)) && /InventoryPlaceSpectre\.DisplayImage$/.test(p.inventories.items[0].puck.image.path));
  check('17 probe brush and key text', /T_PuckIcon/.test(p.inventories.items[0].puck.image['brush-resource']) && p.inventories.items[0].puck['action-key'].text === 'F4');
  check('17 probe step state', p.step && p.step.step === 'three-body-hud-cue');
  check('17 probe reply bounded', JSON.stringify(p).length < 24000);
  let called = 0;
  const trap = () => { called++; throw Error('called'); };
  Object.assign(g.pc, { IsInputKeyDown: trap, WasInputKeyJustPressed: trap, WasInputKeyJustReleased: trap, GetInputKeyTimeDown: trap,
    PlayerInput: { GetActionMappingInfo: trap } });
  g.ctx.LibInput = { GetKey: trap, Key_IsGamepadKey: trap };
  const k = g.probe('keys');
  check('17 keys: typeof only, none called', called === 0 && k.kinds['controller-is-input-key-down'] === 'function' && k.kinds['f-key'] === 'undefined', JSON.stringify(k));
  check('17 page word', g.probe('page:0').page === 0 && g.probe('page:5').error);
  check('17 unknown word', /unknown word/.test(g.probe('bogus').error));
}
// 18. unknown word for the step
{
  const g = makeGame();
  check('18 step unknown word', /unknown word/.test(g.step('bogus').error));
  check('18 state when absent', g.step('state').present === false);
}

// ---- Fixtures added by the check (2026-12-10): paths the first 73 checks did not reach.
// 19. a setter that throws: counted once as an error, the part set aside with its reason, not retried every period
{
  const g = makeGame();
  const inv = g.addInventory({ throws: true }); g.addWrapper();
  const r = g.step();
  check('19 installed', r.installed === true, JSON.stringify(r).slice(0, 300));
  const t0 = g.throws;
  g.ms(2000);
  const pi = st(g).parts['puck-icon'];
  check('19 a throwing setter is not called again every period', g.throws === t0, 'calls ' + t0 + ' then ' + g.throws);
  check('19 not counted as a game overwrite', pi.reapplied === 0, JSON.stringify(pi).slice(0, 400));
  check('19 the part says why', pi.entries[0] && /threw/.test(String(pi.entries[0].skipped)), JSON.stringify(pi.entries[0]));
  check('19 the portraits still coloured', st(g).parts['portrait-shadow'].applied === 2);
  g.step('remove');
  check('19 icon untouched', near(val(inv.img.ColorAndOpacity), ORIG.icon));
}
// 20. the original colour not readable: nothing written to that part, its reason kept
{
  const g = makeGame();
  const inv = g.addInventory({ unreadable: true }); g.addWrapper();
  const r = g.step();
  check('20 icon skipped, not written', inv.img.writes === 0 && /not readable/.test(r.state.parts['puck-icon'].entries[0].skipped), JSON.stringify(r.state.parts['puck-icon']));
  g.step('remove');
}
// 21. the portrait's dynamic material: SetShadowColor writes only the field when there is none (bundle 191197-191202),
//     so the step says whether a material was there; the read-back of ShadowColor alone proves nothing on screen.
{
  const g = makeGame();
  g.addInventory(); const wr = g.addWrapper({ noMaterial: true });
  const r = g.step();
  const ps = r.state.parts['portrait-shadow'];
  check('21 written (field) but material absent reported', ps.applied === 2 && ps.entries.every(e => e['material-dynamic'] === false), JSON.stringify(ps.entries.map(e => e['material-dynamic'])));
  check('21 the field read back is named as the field only', /field/.test(String(r.state['portrait-read-back'])), r.state['portrait-read-back']);
  g.step('remove');
  const g2 = makeGame(); g2.addInventory(); g2.addWrapper();
  const r2 = g2.step();
  check('21 material present reported', r2.state.parts['portrait-shadow'].entries.every(e => e['material-dynamic'] === true));
  g2.step('remove');
  void wr;
}
// 22. a give-back that does not take: the restore reply does not claim every original is back
{
  const g = makeGame();
  g.addInventory({ ignoresBack: true }); g.addWrapper();
  g.step();
  const rr = g.step('restore');
  check('22 all-given-back false when one did not read back', rr['all-given-back'] === false && /ERROR/.test(String(rr.state.parts['puck-icon'].entries[0].restored)), JSON.stringify(rr).slice(0, 500));
  const g2 = makeGame(); g2.addInventory(); g2.addWrapper(); g2.step();
  check('22 all-given-back true otherwise', g2.step('remove')['all-given-back'] === true);
}
// 23. the next body is not one of the three (an unknown pawn): the game's own look
{
  const g = makeGame();
  const inv = g.addInventory(); g.addWrapper();
  g.step();
  g.ps.GetNextUncontrolledAvatar = () => ({ toString: () => '[Stranger]' }); g.frame();
  check('23 unknown next: originals back', near(val(inv.img.ColorAndOpacity), ORIG.icon) && st(g).next === null);
  g.step('remove');
}
// 24. refusals: the game's cap is not three; the inventory class unreachable (the portraits still coloured)
{
  const g = makeGame({ cap: 2 }); g.addInventory();
  const r = g.step();
  check('24 cap not three: refused', r.installed === false && /three bodies required/.test(r.error) && g.timers.length === 0 && g.writes === 0, JSON.stringify(r));
  const g2 = makeGame({ noInventoryClass: true }); g2.addInventory(); const wr = g2.addWrapper();
  const r2 = g2.step();
  check('24 inventory class missing: icon and name refused', /not reachable/.test(r2.state.parts['puck-icon'].refused) && /not reachable/.test(r2.state.parts['puck-name'].refused));
  check('24 portraits still coloured', near(val(wr.p0.ShadowColor), wantShadow(1)));
  g2.step('remove');
  const g3 = makeGame({ noInventoryClass: true, noWrapperClass: true });
  const r3 = g3.step();
  check('24 neither class: refused, no timer', r3.installed === false && /neither HUD class/.test(r3.error) && g3.timers.length === 0);
}
// 25. install while the old step is still marked active but out of scope: the old one ends (originals back), one new timer
{
  const g = makeGame();
  const inv = g.addInventory(); g.addWrapper();
  g.step();
  const old = g.ctx.global.threeBodyHudCue;
  g.ctx.GWorld = { name: 'range-2' };
  const r = g.step('install');
  check('25 the old one ended out of scope', old.isActive() === false && old.state()['ended-why'] === 'out-of-scope');
  check('25 a new one installed', r.installed === true && !r['already-installed'] && g.ctx.global.threeBodyHudCue !== old);
  check('25 coloured by the new one', near(val(inv.img.ColorAndOpacity), wantIcon(1)));
  g.step('remove');
  check('25 originals after remove', near(val(inv.img.ColorAndOpacity), ORIG.icon));
}
// 26. no frame number: every run is a look, counted; the colour still follows
{
  const g = makeGame({ noFrame: true });
  const inv = g.addInventory(); g.addWrapper();
  g.step(); g.setNext(2); g.frame();
  check('26 no frame number: counted, still follows', st(g).looks['without-frame-number'] > 0 && near(val(inv.img.ColorAndOpacity), wantIcon(2)));
  g.step('remove');
}
// 27. remove gives the name back
{
  const g = makeGame();
  const inv = g.addInventory({ name: 'Puck' }); g.addWrapper();
  g.step();
  g.step('remove');
  check('27 name back after remove', inv.name.GetText().ToString() === 'Puck');
}
// 28. the probe: the inventory's show/hide state and the portrait's dynamic material, read only; the step absent
{
  const g = makeGame();
  const inv = g.addInventory(); g.addWrapper({ noMaterial: true });
  inv.w.State = 1;
  const w = g.writes;
  const p = g.probe('read');
  check('28 probe show/hide state', p.inventories.items[0]['show-hide-state'] === 1, JSON.stringify(p.inventories.items[0]).slice(0, 300));
  check('28 probe material absent', p.wrappers.items[0].status[0].portrait['material-dynamic'] === null, JSON.stringify(p.wrappers.items[0].status[0].portrait).slice(0, 300));
  check('28 probe step absent, nothing written', p.step === 'absent' && g.writes === w);
  check('28 probe class text without brackets, marked as object text', p.inventories.items[0].class === 'object-text: WBP_Inventory_C_0', p.inventories.items[0].class);
  inv.w.GetClass = () => ({ path: '/Game/UI/WBP_Inventory.WBP_Inventory_C' });
  check('28 probe class path when GetClass answers', g.probe('read').inventories.items[0].class === '/Game/UI/WBP_Inventory.WBP_Inventory_C');
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
