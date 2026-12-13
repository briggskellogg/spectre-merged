// Offline test of mod/candidate/three-body-hud-spectres.js (three bodies, stage 16: the two waiting spectres on the HUD),
// in the style of tools/test-three-body-store-2.cjs: the real step is run in a stand-in of the engine objects it touches.
// Line numbers are lines of runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js.
// The stand-in models the game's display from the bundle lines the step cites:
//   - the wrapper JS_PlayerStatusSpectreStatusWrapper (96588-96659): two body widgets of one class in a switcher; its
//     autoruns give widget 0 the player store's first body and widget 1 its second (96594-96596) and show page 1 when
//     widget 0's body is the one viewed, else page 0 (96602); the store's order is the bodies' order (183328-183334).
//     So without the step omega is never drawn (checked in section A);
//   - a body widget's SetWidgetAvatarState (184644, 89776-89781): nothing when the body is the same, else its autoruns
//     disposed and made again and its portrait's SetPlayerStateAndAvatarIndex (191131-191140), which binds the player
//     state's AvatarPortraitChanged by the game's two-argument Add with its class method (191217-191221); the portrait's
//     Construct binds and its Destruct unbinds (191109-191117, 191223-191227); SetShadowColor stores the colour (191197);
//   - adding a widget to a panel constructs it, RemoveChild destructs it (INFERRED for the engine: a panel in a live tree
//     builds the child's Slate widget at the add; option destructSilent models a removal that does not destruct).
// What the stand-in refuses as the engine does (MEASURED in the game):
//   - a two-argument delegate Add or Remove whose function is not one of the object's class methods throws the engine's
//     own message (store3, reply 11);
//   - GetControlRotation on the player controller throws (matchplay1);
//   - a struct read from a slot is the live struct (store3): the stand-in's slot getters hand out the live objects.
// What is drawn is computed from the stand-in's widgets: the game's page (the switcher's active widget) and every widget
// of the body class that is in the wrapper's parent and visible; their places on screen from the parent's own rule
// (canvas: the slot's position; overlay: padding plus render translation; horizontal box: the child's index).
// The stand-in is ours: it shows the step's own logic, not what the engine's native code or its layout does.
// After the checks, the same checks run against copies of the step with a fault put in on purpose; each must make at
// least one check fail. Run: node tools/test-three-body-hud-spectres.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-hud-spectres.js'), 'utf8');
const DRIVE = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-hud-drive.js'), 'utf8');
const FACTS = fs.readFileSync(path.join(ROOT, 'mod/probe/three-body-hud-facts-2.js'), 'utf8');
const CHECK_TEXT = '"check":"three-body-hud-spectres:1:installed"';
const MAX_REPLY = 6900, SIZE_LIMIT = 64000;
const CLOSURE = "TMulticastDelegate.Add: Closures inherit 'this' and do not support binding; use the 1-param version of .Add";
const NAMES = ['alpha', 'beta', 'omega'];
const HUE = [[1, 0.9911, 0.0018], [0, 0.557, 1], [1, 0.0018, 0]];

// ---------- the stand-in
function world(opt) {
  opt = opt || {};
  const g = { opt, t: 1000, frameNo: 100, intervals: [], log: [], twoArg: [], made: [], all: [], constructs: 0, destructs: 0, oneArgAdds: 0, renderWrites: [] };
  const kindPath = { hbox: '/Script/UMG.HorizontalBox', overlay: '/Script/UMG.Overlay', canvas: '/Script/UMG.CanvasPanel', vbox: '/Script/UMG.VerticalBox' };
  class FLinearColor { constructor() { this.R = 0; this.G = 0; this.B = 0; this.A = 1; } }
  class FMargin { constructor() { this.Left = 0; this.Top = 0; this.Right = 0; this.Bottom = 0; } }
  class FSlateChildSize { constructor() { this.SizeRule = 1; this.Value = 1; } }
  class FAnchors { constructor() { this.Minimum = { X: 0, Y: 0 }; this.Maximum = { X: 0, Y: 0 }; } }
  const FVector2D = { makeVector: (x, y) => ({ X: x, Y: y }), get zeroVector() { return { X: 0, Y: 0 }; } };
  class FKey { constructor() { this.KeyName = ''; } }
  const col = (r, gg, b, a) => { const c = new FLinearColor(); c.R = r; c.G = gg; c.B = b; c.A = a; return c; };
  const classMethod = (o, f) => { if (typeof f !== 'function') return false; for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) for (const k of Object.getOwnPropertyNames(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d && d.value === f) return true; } return false; };
  const multicast = name => ({ binds: [], name,
    Add(o, f) {
      if (arguments.length >= 2) { g.twoArg.push(['Add', name, classMethod(o, f)]); if (!classMethod(o, f)) throw new SyntaxError(CLOSURE); this.binds.push({ o, f }); return; }
      if (typeof o !== 'function') throw TypeError('TMulticastDelegate.Add: not a function');
      g.oneArgAdds++; this.binds.push({ o: null, f: o });
    },
    Remove(o, f) {
      if (arguments.length >= 2) { g.twoArg.push(['Remove', name, classMethod(o, f)]); if (!classMethod(o, f)) throw new SyntaxError(CLOSURE.replace('.Add', '.Remove')); const i = this.binds.findIndex(b => b.o === o && b.f === f); if (i >= 0) this.binds.splice(i, 1); return; }
      const i = this.binds.findIndex(b => b.o === null && b.f === o); if (i >= 0) this.binds.splice(i, 1);
    },
    IsBoundToObject(o) { if (opt.boundUnreadable) throw Error('stand-in: unreadable'); return this.binds.some(b => b.o === o); },
    Broadcast(...a) { for (const b of this.binds.slice()) b.f.apply(b.o, a); }
  });
  // ---- bodies
  const pawns = [], states = [];
  const n = opt.bodies === undefined ? 3 : opt.bodies;
  for (let i = 0; i < n; i++) { const st = { __name: NAMES[i], getAvatarId: () => 'id-' + i }; const p = { __name: NAMES[i] + '-pawn', AvatarState: st }; st.getPawn = () => p; states.push(st); pawns.push(p); }
  g.control = 0; g.sel = 1;
  const ps = { __name: 'player-state', AvatarStates: states.slice(), AvatarPortraitChanged: multicast('portrait-changed'),
    GetNextUncontrolledAvatar: () => pawns[g.sel] || null, GetAvatarStatePortraitFromIndex: i => 'portrait-' + i };
  const pc = { __name: 'ShootingRangeController_0', PlayerState: ps, K2_GetPawn: () => pawns[g.control] || null,
    toString() { return '[ShootingRangeController_0]'; }, GetControlRotation() { throw Error('function is not defined on type'); },
    IsInputKeyDown: () => false };
  g.swap = () => { const c = g.control; g.control = g.sel; g.sel = [0, 1, 2].find(i => i !== g.control && i === (g.control + 1) % 3); if (g.sel === undefined) g.sel = (c + 1) % 3; };
  g.select = i => { g.sel = i; };
  // ---- widgets
  let uid = 0;
  class UWidget {
    constructor(outer) { this.__id = ++uid; this.__outer = outer || null; this.__parent = null; this.Slot = null; this.RenderOpacity = 1; this.RenderTransform = { Translation: { X: 0, Y: 0 } };
      this.__vis = 4; this.__owner = null; this.__constructed = false; g.all.push(this); }
    GetParent() { return this.__parent; }
    GetRenderOpacity() { if (opt.noGetRenderOpacity) throw Error('function is not defined on type'); return this.RenderOpacity; }
    SetRenderOpacity(v) { if (opt.opacityThrows) throw Error('stand-in: opacity refused'); this.RenderOpacity = v; g.renderWrites.push([this.__name, v]); }
    SetRenderTranslation(v) { this.RenderTransform.Translation = { X: v.X, Y: v.Y }; }
    GetVisibility() { return this.__vis; }
    SetVisibility(v) { this.__vis = v; }
    GetDesiredSize() { return { X: this.__w || 220, Y: 90 }; }
    GetClass() { return this.constructor; }
    SetOwningPlayer(p) { this.__owner = p; }
    GetOwningPlayer() { return this.__owner; }
    CleanupDisposers() { this.__autoruns = []; }
    Construct() { this.__constructed = true; g.constructs++; }
    Destruct() { this.__constructed = false; g.destructs++; }
  }
  UWidget.path = '/Script/UMG.Widget';
  class Panel extends UWidget {
    constructor(kind) { super(null); this.__kind = kind; this.kids = []; this.__name = kind + '-panel'; }
    GetChildrenCount() { return this.kids.length; }
    GetChildAt(i) { return this.kids[i] || null; }
    GetChildIndex(w) { return this.kids.indexOf(w); }
    __add(w, slot) {
      if (opt.addThrows) throw Error('stand-in: add refused');
      w.__parent = this; w.Slot = slot; slot.Content = w; this.kids.push(w);
      if (this.__live) { w.Construct(); }
      return slot;
    }
    RemoveChild(w) {
      const i = this.kids.indexOf(w); if (i < 0) return false;
      if (opt.removeChildSilent) return true;
      this.kids.splice(i, 1); w.__parent = null; w.Slot = null;
      if (this.__live && !opt.destructSilent) w.Destruct();
      return true;
    }
  }
  const kinds = {};
  const hslot = () => ({ isH: true, GetClass: () => ({ path: '/Script/UMG.HorizontalBoxSlot' }), Padding: new FMargin(), Size: new FSlateChildSize(), HorizontalAlignment: 0, VerticalAlignment: 0,
    SetPadding(m) { this.Padding = Object.assign(new FMargin(), { Left: m.Left, Top: m.Top, Right: m.Right, Bottom: m.Bottom }); },
    SetSize(z) { if (opt.liveStructWrite) { this.Size.SizeRule = z.SizeRule; this.Size.Value = z.Value; } else this.Size = Object.assign(new FSlateChildSize(), { SizeRule: z.SizeRule, Value: z.Value }); },
    SetHorizontalAlignment(v) { this.HorizontalAlignment = v; }, SetVerticalAlignment(v) { this.VerticalAlignment = v; } });
  const oslot = () => ({ isO: true, GetClass: () => ({ path: '/Script/UMG.OverlaySlot' }), Padding: new FMargin(), HorizontalAlignment: 0, VerticalAlignment: 0,
    SetPadding(m) { this.Padding = Object.assign(new FMargin(), { Left: m.Left, Top: m.Top, Right: m.Right, Bottom: m.Bottom }); },
    SetHorizontalAlignment(v) { this.HorizontalAlignment = v; }, SetVerticalAlignment(v) { this.VerticalAlignment = v; } });
  const cslot = () => ({ isC: true, GetClass: () => ({ path: '/Script/UMG.CanvasPanelSlot' }), _a: new FAnchors(), _al: { X: 0, Y: 0 }, _p: { X: 0, Y: 0 }, _s: { X: 100, Y: 30 }, _auto: false, _z: 0,
    GetAnchors() { return this._a; }, GetAlignment() { return this._al; }, GetPosition() { return this._p; }, GetSize() { return this._s; }, GetAutoSize() { return this._auto; }, GetZOrder() { return this._z; },
    SetAnchors(a) { this._a = new FAnchors(); this._a.Minimum = { X: a.Minimum.X, Y: a.Minimum.Y }; this._a.Maximum = { X: a.Maximum.X, Y: a.Maximum.Y }; },
    SetAlignment(v) { this._al = { X: v.X, Y: v.Y }; }, SetPosition(v) { if (opt.positionStuck) return; this._p = { X: v.X, Y: v.Y }; }, SetSize(v) { this._s = { X: v.X, Y: v.Y }; },
    SetAutoSize(b) { this._auto = b; }, SetZOrder(z) { this._z = z; } });
  class HorizontalBox extends Panel { constructor() { super('hbox'); } AddChildToHorizontalBox(w) { return this.__add(w, hslot()); } }
  HorizontalBox.path = kindPath.hbox;
  class Overlay extends Panel { constructor() { super('overlay'); } AddChildToOverlay(w) { return this.__add(w, oslot()); } }
  Overlay.path = kindPath.overlay;
  class CanvasPanel extends Panel { constructor() { super('canvas'); } AddChildToCanvas(w) { return this.__add(w, cslot()); } }
  CanvasPanel.path = kindPath.canvas;
  class VerticalBox extends Panel { constructor() { super('vbox'); } AddChildToVerticalBox(w) { return this.__add(w, hslot()); } }
  VerticalBox.path = kindPath.vbox;
  Object.assign(kinds, { hbox: HorizontalBox, overlay: Overlay, canvas: CanvasPanel, vbox: VerticalBox });
  // the portrait (191091-191240)
  class Portrait extends UWidget {
    constructor(o) { super(o); this.__name = 'portrait'; this.PlayerState = null; this.AvatarIndex = -1; this.bPlayerStateEventAttached = false;
      this.ShadowColor = col(0, 1, 1, 1); this.PortraitImage = { ColorAndOpacity: col(1, 1, 1, 0.9), SetColorAndOpacity(c) { if (opt.imageThrows) throw Error('stand-in: image colour refused'); this.ColorAndOpacity = col(c.R, c.G, c.B, c.A); } }; }
    Construct() { super.Construct(); this.bindEvents(); }
    Destruct() { super.Destruct(); this.unbindEvents(); }
    SetPlayerStateAndAvatarIndex(p, i) { if (this.PlayerState !== p) { this.unbindEvents(); this.PlayerState = p; this.bindEvents(); } this.AvatarIndex = i; }
    SetShadowColor(c) { if (opt.shadowThrows) throw Error('stand-in: shadow refused'); this.ShadowColor = c; }
    handlePortraitChanged() {}
    bindEvents() { if (this.PlayerState && !this.bPlayerStateEventAttached) { this.PlayerState.AvatarPortraitChanged.Add(this, this.handlePortraitChanged); this.bPlayerStateEventAttached = true; } }
    unbindEvents() { if (this.PlayerState) { if (!opt.unbindSilent) this.PlayerState.AvatarPortraitChanged.Remove(this, this.handlePortraitChanged); this.bPlayerStateEventAttached = !!opt.unbindSilent && this.bPlayerStateEventAttached; } }
  }
  // the body widget (184623-184750 with the bottom bar's override 89769-89817)
  class BottomBar extends UWidget {
    constructor(o) { super(o); this.__name = 'bottom-bar-' + this.__id; this.WidgetAvatarState = null; this.Portrait = new Portrait(this); this.__autoruns = []; this.LowHealthBackground = { BrushColor: col(1, 1, 1, 0) }; g.made.push(this); }
    Construct() { super.Construct(); this.Portrait.Construct(); }
    Destruct() { super.Destruct(); this.Portrait.Destruct(); this.__autoruns = []; }
    SetWidgetAvatarState(p, st, i) {
      if (opt.setStateThrows && this.__outer instanceof Panel) throw Error('stand-in: SetWidgetAvatarState refused');
      if (this.WidgetAvatarState === st) return;
      this.CleanupDisposers(); this.WidgetAvatarState = st; this.__autoruns = ['health', 'armour', 'state'];
      if (!p) throw Error('assert playerState');
      this.Portrait.SetPlayerStateAndAvatarIndex(p, i);
    }
  }
  BottomBar.path = '/Game/UI/HUD/WBP_AvatarBottomBar.WBP_AvatarBottomBar_C';
  Portrait.path = '/Game/UI/WBP_Portrait.WBP_Portrait_C';
  class Switcher extends UWidget {
    constructor(a, b) { super(null); this.__name = 'switcher'; this.kids = [a, b]; this.idx = 0; a.__parent = this; b.__parent = this; }
    SetActiveWidgetIndex(i) { this.idx = i; } GetActiveWidgetIndex() { return this.idx; } GetActiveWidget() { return opt.activeUnreadable ? null : this.kids[this.idx]; }
    GetChildrenCount() { return 2; } GetChildAt(i) { return this.kids[i]; }
  }
  Switcher.path = '/Script/UMG.WidgetSwitcher';
  class Wrapper extends UWidget {
    constructor() { super(null); this.__name = 'wrapper'; this.SpectreStatusWidget0 = new BottomBar(this); this.SpectreStatusWidget1 = new BottomBar(this);
      this.AvatarSwitcher = new Switcher(this.SpectreStatusWidget0, this.SpectreStatusWidget1); this.CallToActionWidget = new UWidget(this); }
  }
  Wrapper.path = '/Game/UI/HUD/WBP_SpectreStatusWrapper.WBP_SpectreStatusWrapper_C';
  // the store's order (183328-183334): the bodies' order; option storeOrder makes another for the left side
  g.storeOrder = opt.storeOrder || [0, 1, 2];
  g.makeHud = () => {
    const kind = opt.kind || 'canvas';
    const parent = new kinds[kind]();
    parent.__live = true;
    const w = new Wrapper();
    w.SetOwningPlayer(pc); w.SpectreStatusWidget0.SetOwningPlayer(pc); w.SpectreStatusWidget1.SetOwningPlayer(pc);
    if (kind === 'hbox' && !opt.wrapperFirst) { const o = new UWidget(null); o.__name = 'other'; parent.AddChildToHorizontalBox(o); }
    const s = kind === 'hbox' ? parent.AddChildToHorizontalBox(w) : kind === 'overlay' ? parent.AddChildToOverlay(w) : kind === 'canvas' ? parent.AddChildToCanvas(w) : parent.AddChildToVerticalBox(w);
    if (kind === 'hbox' && opt.wrapperFirst) { const o = new UWidget(null); o.__name = 'other'; parent.AddChildToHorizontalBox(o); }
    if (kind === 'hbox') { s.Padding = Object.assign(new FMargin(), { Left: 8, Right: 8 }); s.Size = Object.assign(new FSlateChildSize(), { SizeRule: 0, Value: 1 }); s.VerticalAlignment = 2; }
    if (kind === 'overlay') { s.Padding = Object.assign(new FMargin(), { Left: 40, Bottom: 40 }); s.VerticalAlignment = 2; }
    if (kind === 'canvas') { s._a.Minimum = { X: 0.5, Y: 1 }; s._a.Maximum = { X: opt.stretched ? 0.9 : 0.5, Y: 1 }; s._al = { X: 0, Y: 1 }; s._p = { X: -300, Y: -40 }; s._s = { X: 220, Y: 90 }; s._auto = !!opt.autoSize; s._z = 2; }
    w.Construct(); w.SpectreStatusWidget0.Construct(); w.SpectreStatusWidget1.Construct();
    g.wrapper = w; g.parent = parent;
    g.hudFrame();
    return w;
  };
  // the wrapper's autoruns (96591-96604): widget 0 and 1 from the store, the page from the body viewed
  g.hudFrame = () => {
    const w = g.wrapper; if (!w) return;
    const viewed = opt.viewedLags && g.viewedLag !== undefined ? g.viewedLag : g.control;
    const so = g.storeOrder;
    w.SpectreStatusWidget0.SetWidgetAvatarState(ps, states[so[0]], so[0]);
    w.SpectreStatusWidget1.SetWidgetAvatarState(ps, states[so[1]], so[1]);
    w.AvatarSwitcher.SetActiveWidgetIndex(w.SpectreStatusWidget0.WidgetAvatarState === states[viewed] ? 1 : 0);
  };
  g.frame = (k) => { for (let i = 0; i < (k || 1); i++) { g.t += 16; g.frameNo++; g.hudFrame(); for (const it of g.intervals.slice()) if (!it.cleared) it.fn(); } };
  // what is drawn, by place on screen
  const xOf = w => {
    const p = w.__parent;
    if (!p) return null;
    if (p.__kind === 'canvas') return w.Slot._p.X;
    if (p.__kind === 'overlay') return w.Slot.Padding.Left + w.RenderTransform.Translation.X;
    return p.kids.indexOf(w) * 1000;
  };
  g.drawn = () => {
    const w = g.wrapper, out = [];
    if (!w || !w.__parent) return out;
    const page = w.AvatarSwitcher.kids[w.AvatarSwitcher.idx];
    out.push({ who: 'game', body: states.indexOf(page.WidgetAvatarState), x: xOf(w), w: page });
    for (const e of w.__parent.kids) if (e instanceof BottomBar && e.__vis !== 2 && e.__vis !== 1) out.push({ who: 'entry', body: states.indexOf(e.WidgetAvatarState), x: xOf(e), w: e });
    out.sort((a, b) => a.x - b.x);
    return out;
  };
  g.entries = () => g.parent ? g.parent.kids.filter(e => e instanceof BottomBar) : [];
  // ---- the context
  const UWidgetBlueprintLibrary = { GetAllWidgetsOfClass(world, a, k, top) { return { FoundWidgets: g.all.filter(x => x instanceof k) }; } };
  const mkDefault = k => ({ GetDefaultObject: () => ({ GetClass: () => k }) });
  const ctx = {
    GWorld: { world: 1 }, LocalRangeController: pc,
    LibJavascript: { GetNetMode: () => opt.netMode || 0, GetName: o => (o && o.__name) || 'x' },
    LibGameplay: { GetGameState: () => ({ GetMaxAvatarsPerPlayer: () => (opt.cap === undefined ? n : opt.cap) }), GetCurrentLevelName: () => opt.level || 'ShootingRange_P', GetPlayerController: () => pc },
    LibSystem: { GetPathName: o => (o && o.path) || (o && o.constructor && o.constructor.path) || null, GetFrameCount: () => g.frameNo },
    IsValidUObject: o => !!o && !o.__dead,
    UPanelWidget: { Cast: o => (o instanceof Panel || o instanceof Switcher ? o : null) },
    UHorizontalBoxSlot: { Cast: s => (s && s.isH ? s : null) }, UOverlaySlot: { Cast: s => (s && s.isO ? s : null) }, UCanvasPanelSlot: { Cast: s => (s && s.isC ? s : null) },
    UWidgetBlueprintLibrary, UUserWidget: mkDefault(UWidget),
    FLinearColor, FMargin, FSlateChildSize, FAnchors, FVector2D, FKey,
    setInterval: (fn, ms) => { const it = { fn, ms, cleared: false }; g.intervals.push(it); return it; },
    clearInterval: it => { if (it) it.cleared = true; },
    Date: { now: () => g.t }, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp, isFinite, SyntaxError, TypeError, Proxy
  };
  if (!opt.noWrapperGlobal) ctx.JS_PlayerStatusSpectreStatusWrapper = mkDefault(Wrapper);
  ctx.global = ctx;
  if (opt.merged) ctx.Merged = {};
  vm.createContext(ctx);
  Object.assign(g, { ctx, pc, ps, states, pawns, BottomBar, Wrapper, col, classMethod, kinds });
  if (opt.hud !== false) g.makeHud();
  return g;
}
function run(g, src, word) {
  g.ctx.scriptStageWord = word === undefined ? '' : word;
  const s = vm.runInContext(src, g.ctx, { filename: 'step.js' });
  let o = null; try { o = JSON.parse(s); } catch (e) { o = { unparsed: String(s).slice(0, 200) }; }
  return { s, o };
}
const near = (a, b) => Math.abs(a - b) < 1e-3;
const sameHue = (c, i) => !!c && near(c.R, HUE[i][0]) && near(c.G, HUE[i][1]) && near(c.B, HUE[i][2]);

// ---------- the suite: [name, ok] pairs
function suite(src) {
  const res = [], replies = [];
  const ok = (name, f) => { let v; try { v = f(); } catch (e) { v = false; } res.push([name, !!v]); };
  const R = (g, w) => { const r = run(g, src, w); replies.push(r.s); return r; };
  const waiting = g => [0, 1, 2].filter(i => i !== g.control);
  // drawn bodies are the two waiting ones, in the order alpha, beta, omega, none in control
  const rightPair = g => { const d = g.drawn(); const b = d.map(x => x.body); const w = waiting(g); return d.length === 2 && b[0] === w[0] && b[1] === w[1]; };

  // A. the game alone: omega never drawn (the two-body rule of the wrapper)
  let g = world();
  const seen = new Set();
  for (const c of [0, 1, 2]) { g.control = c; g.sel = (c + 1) % 3; g.frame(2); for (const d of g.drawn()) seen.add(d.body); }
  ok('A1 without the step the game draws one body at a time and never omega', () => !seen.has(2) && g.drawn().length === 1);

  // B. install with the HUD there (canvas, the game's HUD form 60603-60616)
  g = world(); g.control = 0; g.sel = 1; g.frame();
  let r = R(g, 'install');
  ok('B1 install: installed, the check text, attached', () => r.o.installed === true && r.s.indexOf(CHECK_TEXT) >= 0 && r.o.attached === true);
  ok('B2 one entry of the wrapper\'s own body class, in the wrapper\'s parent', () => g.entries().length === 1 && g.entries()[0].constructor === g.BottomBar && g.entries()[0].GetParent() === g.parent);
  ok('B3 the entry owned by the player (SetOwningPlayer, 60604)', () => g.entries()[0].GetOwningPlayer() === g.pc);
  ok('B4 alpha in control: beta and omega drawn, in that order', () => rightPair(g));
  ok('B5 the entry is not the body in control and not the game\'s page body', () => g.entries()[0].WidgetAvatarState === g.states[2]);
  ok('B6 the entry\'s slot: the wrapper\'s anchors, alignment, size and z order, moved by its width', () => (() => { const s = g.entries()[0].Slot, w = g.wrapper.Slot; return s._a.Minimum.X === 0.5 && s._a.Maximum.Y === 1 && s._al.Y === 1 && s._s.X === 220 && s._z === 2 && s._p.X === -80 && s._p.Y === -40; })());
  ok('B8 the wrapper\'s slot untouched', () => (() => { const s = g.wrapper.Slot; return s._p.X === -300 && s._s.X === 220 && s._z === 2; })());
  ok('B9 the portrait binding by the game\'s own form only (every two-argument Add a class method)', () => g.twoArg.every(x => x[2] === true) && g.oneArgAdds === 0);
  ok('B10 the reply under its bound', () => r.s.length <= MAX_REPLY);

  // C. the three bodies in turn (the swap key): alpha, beta, omega, alpha
  const order = [];
  let entryKept = g.entries()[0], pairs = true, oneEntry = true;
  for (let k = 0; k < 3; k++) { g.swap(); g.frame(3); order.push(g.control); pairs = pairs && rightPair(g); oneEntry = oneEntry && g.entries().length === 1 && g.entries()[0] === entryKept; }
  ok('C1 the stand-in\'s swap goes alpha, beta, omega, alpha', () => JSON.stringify(order) === '[1,2,0]');
  ok('C2 in each body the two waiting bodies drawn in order alpha, beta, omega', () => pairs);
  ok('C3 one entry all along (the same object, given its body again)', () => oneEntry);
  g.control = 1; g.sel = 2; g.frame(3);
  ok('C4 beta in control: alpha (the game\'s) then omega (the entry)', () => rightPair(g) && g.drawn()[1].who === 'entry' && g.drawn()[1].body === 2);
  g.control = 2; g.sel = 0; g.frame(3);
  ok('C5 omega in control: alpha (the game\'s) then beta (the entry)', () => rightPair(g) && g.drawn()[1].who === 'entry' && g.drawn()[1].body === 1);
  r = R(g, 'state');
  ok('C6 state: retargets counted, no error', () => r.o.state.counts.retargets >= 1 && r.o.state.errors.length === 0 && r.o.state.entry.body === 'beta' && r.o.state['in-control'] === 'omega');

  // D. the mark (H5)
  g = world(); g.control = 0; g.sel = 1; R(g, 'install'); g.frame(2);
  let e = g.entries()[0], w0 = g.wrapper.SpectreStatusWidget0, w1 = g.wrapper.SpectreStatusWidget1;
  ok('D1 beta selected (the game\'s page): the entry (omega) dimmed to 0.2, the game\'s full', () => near(e.RenderOpacity, 0.2) && near(w1.RenderOpacity, 1) && near(w0.RenderOpacity, 1));
  g.select(2); g.frame(2);
  ok('D2 omega selected (the entry): the entry full, the game\'s widgets 0.2', () => near(e.RenderOpacity, 1) && near(w0.RenderOpacity, 0.2) && near(w1.RenderOpacity, 0.2));
  r = R(g, 'mark-off');
  ok('D3 mark-off: every opacity back to its own', () => near(e.RenderOpacity, 1) && near(w0.RenderOpacity, 1) && near(w1.RenderOpacity, 1) && r.o.result.mark === false);
  g.select(1); g.frame(2);
  ok('D4 mark off: no dimming at a change of selection', () => near(e.RenderOpacity, 1) && near(w0.RenderOpacity, 1));
  R(g, 'mark-on'); g.frame(1);
  ok('D5 mark-on: dimming again', () => near(e.RenderOpacity, 0.2));
  const writes = g.renderWrites.length; g.frame(5);
  ok('D6 no write when nothing changed', () => g.renderWrites.length === writes);

  // E. colour carriers (H4)
  g = world(); g.control = 0; g.sel = 1; R(g, 'install');
  e = g.entries()[0]; w0 = g.wrapper.SpectreStatusWidget0; w1 = g.wrapper.SpectreStatusWidget1;
  ok('E1 no colour written by default (carrier none)', () => near(e.Portrait.ShadowColor.R, 0) && near(w0.Portrait.ShadowColor.G, 1) && g.ctx.threeBodyHudSpectres.carrier === 'none');
  r = R(g, 'colour-shadow');
  ok('E2 colour-shadow: the entry omega red, the game\'s alpha yellow and beta blue', () => sameHue(e.Portrait.ShadowColor, 2) && sameHue(w0.Portrait.ShadowColor, 0) && sameHue(w1.Portrait.ShadowColor, 1) && r.o.result.outcome === 'carrier');
  g.swap(); g.frame(3);
  ok('E3 after a swap the entry\'s colour follows its new body (omega stays omega red: beta in control)', () => sameHue(e.Portrait.ShadowColor, 2));
  g.swap(); g.frame(3);
  ok('E4 omega in control: the entry is beta and blue', () => e.WidgetAvatarState === g.states[1] && sameHue(e.Portrait.ShadowColor, 1));
  r = R(g, 'colour-image');
  ok('E5 colour-image: the shadow put back, the image tinted keeping its alpha', () => near(e.Portrait.ShadowColor.R, 0) && near(e.Portrait.ShadowColor.G, 1) && near(w0.Portrait.ShadowColor.G, 1) && sameHue(e.Portrait.PortraitImage.ColorAndOpacity, 1) && near(e.Portrait.PortraitImage.ColorAndOpacity.A, 0.9));
  r = R(g, 'colour-none');
  ok('E6 colour-none: the image put back', () => near(e.Portrait.PortraitImage.ColorAndOpacity.R, 1) && near(e.Portrait.PortraitImage.ColorAndOpacity.G, 1) && near(w1.Portrait.PortraitImage.ColorAndOpacity.B, 1));
  g = world({ shadowThrows: true }); R(g, 'install'); r = R(g, 'colour-shadow');
  ok('E7 a carrier the engine refuses: refused, carrier none, nothing left', () => r.o.result.outcome === 'refused' && g.ctx.threeBodyHudSpectres.carrier === 'none' && r.o.result['put-back'].length === 0);
  r = R(g, 'colour-glow');
  ok('E8 an unknown carrier word is not the step\'s: it is taken as install (already installed)', () => r.o['already-installed'] === true);

  // F. remove (H7)
  g = world(); g.control = 0; g.sel = 2; R(g, 'install'); R(g, 'colour-shadow'); g.frame(2);
  const ent = g.entries()[0];
  r = R(g, 'remove');
  ok('F1 remove: removed, nothing left behind', () => r.o.removed === true && r.o.result['left-behind'].length === 0);
  ok('F2 the entry out of the parent, the parent\'s children as before', () => g.entries().length === 0 && ent.GetParent() === null && g.parent.kids.length === 1 && g.parent.kids[0] === g.wrapper);
  ok('F3 the game\'s opacities and colours back', () => near(g.wrapper.SpectreStatusWidget0.RenderOpacity, 1) && near(g.wrapper.SpectreStatusWidget1.RenderOpacity, 1) && near(g.wrapper.SpectreStatusWidget0.Portrait.ShadowColor.G, 1) && near(g.wrapper.SpectreStatusWidget1.Portrait.ShadowColor.R, 0));
  ok('F4 the entry\'s portrait no longer bound to the player state', () => !g.ps.AvatarPortraitChanged.binds.some(b => b.o === ent.Portrait) && ent.Portrait.bPlayerStateEventAttached === false);
  ok('F5 the entry\'s autoruns disposed', () => ent.__autoruns.length === 0);
  ok('F6 the timer stopped', () => g.intervals.every(i => i.cleared));
  g.frame(3);
  ok('F7 after remove the game draws one body again', () => g.drawn().length === 1 && g.entries().length === 0);
  r = R(g, 'remove');
  ok('F8 a second remove: not installed', () => r.o.removed === false);
  g = world({ destructSilent: true }); R(g, 'install'); const ent2 = g.entries()[0]; r = R(g, 'remove');
  ok('F9 a removal that does not destruct: the step unbinds the portrait by the game\'s own routine', () => !g.ps.AvatarPortraitChanged.binds.some(b => b.o === ent2.Portrait) && r.o.result['left-behind'].length === 0 && ent2.__autoruns.length === 0);
  g = world({ removeChildSilent: true }); R(g, 'install'); r = R(g, 'remove');
  ok('F10 an entry still in the parent after RemoveChild is named in left-behind', () => r.o.result['left-behind'].some(x => /still in the parent/.test(x)));
  g = world({ unbindSilent: true, destructSilent: true }); R(g, 'install'); r = R(g, 'remove');
  ok('F11 a portrait still bound after unbind is named in left-behind, by its own flag and by IsBoundToObject', () => r.o.result['left-behind'].some(x => /portrait still bound to the player state/.test(x)) && r.o.result['left-behind'].some(x => /IsBoundToObject/.test(x)));
  g = world(); R(g, 'install'); g.wrapper.Slot._p = { X: -310, Y: -40 }; r = R(g, 'remove');
  ok('F12 a wrapper slot that differs is named, not written (the game\'s own)', () => r.o.result['left-behind'].some(x => /wrapper's slot differs/.test(x)) && g.wrapper.Slot._p.X === -310);

  // G. install rules
  g = world(); R(g, 'install'); r = R(g, 'install');
  ok('G1 a second install: already installed, still one entry, one timer', () => r.o['already-installed'] === true && g.entries().length === 1 && g.intervals.filter(i => !i.cleared).length === 1);
  g = world({ bodies: 2 }); r = R(g, 'install');
  ok('G2 two bodies: inert by its own reason, nothing made, no timer', () => r.o.installed === false && r.o.inert === true && /two bodies/.test(r.o.why) && g.made.length === 2 && g.intervals.length === 0);
  g = world({ level: 'Other_P' }); r = R(g, 'install');
  ok('G3 outside the practice range: inert', () => r.o.inert === true && g.made.length === 2);
  g = world({ merged: true }); r = R(g, 'install');
  ok('G4 with the merged client\'s global: inert', () => r.o.inert === true);
  g = world({ cap: 2 }); r = R(g, 'install');
  ok('G5 the game allows two bodies: inert', () => r.o.inert === true);
  g = world({ kind: 'vbox' }); r = R(g, 'install');
  ok('G6 a parent of another class: installed, not attached, said why, nothing made', () => r.o.installed === true && r.o.attached === false && /VerticalBox/.test(r.o.state['attach-why']) && g.made.length === 2 && g.parent.kids.length === 1);
  g.frame(60);
  ok('G7 a refused wrapper is not tried again every look', () => g.made.length === 2);
  g = world({ kind: 'canvas', stretched: true }); r = R(g, 'install');
  ok('G8 a stretched canvas slot: refused, nothing made', () => r.o.attached === false && /stretched/.test(r.o.state['attach-why']) && g.made.length === 2);
  g = world({ hud: false }); r = R(g, 'install');
  ok('G9 no HUD yet: installed (the check text), not attached', () => r.o.installed === true && r.s.indexOf(CHECK_TEXT) >= 0 && r.o.attached === false);
  g.makeHud(); g.frame(40);
  ok('G10 the HUD built later: the entry attached within 500 ms', () => g.entries().length === 1 && rightPair(g));
  g = world({ setStateThrows: true }); r = R(g, 'install');
  ok('G11 the body cannot be given: the attach put back (no entry in the parent), said why', () => r.o.attached === false && g.entries().length === 0 && /body|took|refused/.test(r.o.state['attach-why']));

  // H. the other parent classes
  g = world({ kind: 'overlay' }); g.control = 0; g.sel = 1; r = R(g, 'install'); g.frame(2);
  e = g.entries()[0];
  ok('H1 overlay: the wrapper\'s padding and alignments, beside it by a render translation', () => !!e && e.Slot.Padding.Left === 40 && e.Slot.VerticalAlignment === 2 && near(e.RenderTransform.Translation.X, 220) && rightPair(g));
  let okAll = true;
  for (const c of [1, 2, 0]) { g.control = c; g.sel = (c + 1) % 3; g.frame(3); okAll = okAll && rightPair(g); }
  ok('H2 overlay: each body in turn drawn in order', () => okAll);
  g = world({ kind: 'hbox' }); r = R(g, 'install');
  e = g.entries()[0];
  ok('H3 horizontal box, wrapper last: the entry after it with the wrapper\'s padding and size', () => !!e && g.parent.kids[2] === e && e.Slot.Padding.Left === 8 && e.Slot.Size.SizeRule === 0 && rightPair(g));
  g = world({ kind: 'hbox', wrapperFirst: true }); r = R(g, 'install');
  ok('H4 horizontal box, wrapper not last: refused (no reorder of the game\'s children)', () => r.o.attached === false && g.made.length === 2 && g.parent.kids.length === 2);
  g = world({ kind: 'canvas', storeOrder: [2, 1, 0] }); g.control = 0; g.sel = 2; R(g, 'install'); g.frame(2);
  ok('H5 a store that shows the later body: the entry goes left, order kept', () => rightPair(g) && g.drawn()[0].who === 'entry');
  okAll = true;
  for (const c of [1, 2, 0]) { g.control = c; g.sel = (c + 1) % 3; g.frame(3); okAll = okAll && rightPair(g); }
  ok('H6 that store, each body in turn: drawn in order', () => okAll);
  g = world({ kind: 'canvas', autoSize: true }); R(g, 'install');
  ok('H7 a self-sizing slot: moved by the desired width, the size not written', () => g.entries()[0].Slot._p.X === -80 && g.entries()[0].Slot._auto === true);
  g = world({ kind: 'canvas', positionStuck: true }); r = R(g, 'install');
  ok('H8 a slot that does not take its numbers: the attach put back, said why', () => r.o.attached === false && g.entries().length === 0 && /slot/.test(r.o.state['attach-why']));
  g.frame(60);
  ok('H8b a wrapper whose attach failed is not tried again every look (one entry made)', () => g.made.length === 3);
  g = world({ kind: 'hbox', storeOrder: [2, 1, 0] }); g.control = 0; g.sel = 2; r = R(g, 'install');
  ok('H9 a horizontal box whose entry would go left: refused, nothing left', () => r.o.attached === false && g.entries().length === 0);

  // I. the wrapper rebuilt, the range left, finding without the class global
  g = world(); R(g, 'install'); const old = g.wrapper; const oldEntry = g.entries()[0];
  g.parent.RemoveChild(old); g.makeHud(); g.frame(40);
  ok('I1 the HUD rebuilt: the old entry taken out, a new one beside the new wrapper', () => g.entries().length === 1 && g.entries()[0] !== oldEntry && oldEntry.GetParent() === null && rightPair(g));
  g = world(); R(g, 'install'); g.ctx.LibGameplay.GetCurrentLevelName = () => 'Menu'; g.frame(2);
  ok('I2 the range left: the step ends by itself, the entry out', () => g.ctx.threeBodyHudSpectres.active === false && g.entries().length === 0 && g.intervals.every(i => i.cleared));
  g = world({ noWrapperGlobal: true }); r = R(g, 'install');
  ok('I3 no class global: the wrapper found among user widgets by its members', () => r.o.attached === true && r.o.state.seen.via === 'walk' && rightPair(g));
  g = world(); g.ps.AvatarStates.pop(); r = R(g, 'install');
  ok('I4 a list of two at install: inert', () => r.o.inert === true);
  g = world(); R(g, 'install'); g.ps.AvatarStates.pop(); g.frame(2);
  ok('I5 a body gone after install: the entry taken out', () => g.entries().length === 0);
  g = world({ viewedLags: true }); g.control = 0; g.sel = 1; R(g, 'install'); g.viewedLag = 0; g.control = 1; g.sel = 2; g.frame(1);
  ok('I6 the game\'s page not yet updated after a swap (page is the body in control): the entry never shows the body in control', () => g.entries()[0].WidgetAvatarState !== g.states[1]);
  g.viewedLag = 1; g.frame(2);
  ok('I7 once the page follows, the pair is right', () => rightPair(g));
  g = world({ viewedLags: true }); g.viewedLag = 0; g.control = 1; g.sel = 2; g.frame(1); r = R(g, 'install');
  ok('I8 installed while the page lags (the page is the body in control): attached, the entry a waiting body', () => r.o.attached === true && g.entries()[0].WidgetAvatarState !== g.states[1]);
  g.viewedLag = 1; g.frame(2);
  ok('I9 then the page follows: the pair is right', () => rightPair(g));
  g = world(); g.control = 0; g.sel = 1; R(g, 'install'); g.frame(1); g.storeOrder = [2, 1, 0]; g.frame(2);
  ok('I10 the game\'s page changes to a later body: the entry moves to its left (placed by the order read at that moment)', () => rightPair(g) && g.drawn()[0].who === 'entry');
  g = world(); { const p2 = new g.kinds.canvas(); p2.__live = true; const w2 = new g.Wrapper(); p2.AddChildToCanvas(w2); } g.control = 0; g.sel = 1; r = R(g, 'install');
  ok('I11 a second wrapper owned by nobody: the player\'s own is chosen', () => r.o.attached === true && g.entries().length === 1 && rightPair(g));

  // J. words and replies
  g = world(); r = R(g, 'state');
  ok('J1 state before install: not installed', () => r.o.installed === false && r.o.why === 'not installed');
  r = R(g, 'mark-on');
  ok('J2 a mark word before install: refused', () => r.o.refused === 'not installed');
  g = world(); R(g, 'install'); g.ctx.scriptStageWord = 'something-else'; run(g, src, 'something-else');
  ok('J3 a word not the step\'s is left for its owner', () => g.ctx.scriptStageWord === 'something-else');
  run(g, src, 'state');
  ok('J4 the step\'s own word is cleared', () => g.ctx.scriptStageWord === '');
  ok('J5 GetControlRotation of the stand-in is refused as the engine refuses it', () => (() => { try { world().pc.GetControlRotation(); return false; } catch (x) { return /not defined/.test(String(x)); } })());
  ok('J6 a function the step made is refused by the two-argument Add (the stand-in\'s rule)', () => (() => { const h = world(); try { h.ps.AvatarPortraitChanged.Add({}, () => 1); return false; } catch (x) { return String(x).indexOf(CLOSURE) >= 0; } })());
  ok('J7 every reply under its bound', () => replies.every(s => typeof s === 'string' && s.length <= MAX_REPLY));
  ok('J8 no one-argument Add by the step after its words', () => g.oneArgAdds === 0 && g.twoArg.every(x => x[2] === true));
  g = world({ kind: 'vbox' }); g.kinds.vbox.path = '/Script/UMG.VerticalBox\u00e9'; r = R(g, 'install');
  ok('J10 replies are ASCII (a class name not ASCII is escaped)', () => /VerticalBox\\u00e9/.test(r.s) && !/[^\x00-\x7e]/.test(r.s));
  g = world({ noGetRenderOpacity: true }); g.control = 0; g.sel = 1; r = R(g, 'install');
  ok('J9 no GetRenderOpacity: the field read instead, attached, marks work', () => r.o.attached === true && near(g.entries()[0].RenderOpacity, 0.2));

  // K. the session's gate (written by the facts probe's word gate)
  g = world(); g.ctx.threeBodyHudGate = { ok: false, why: ['n-add: not as needed'], carriers: [] }; r = R(g, 'install');
  ok('K1 a closed gate: not installed, said why, nothing made, no timer', () => r.o.installed === false && r.o.gated === true && /n-add/.test(r.o.why) && g.made.length === 2 && g.intervals.length === 0 && r.s.indexOf(CHECK_TEXT) < 0);
  g = world(); g.ctx.threeBodyHudGate = { ok: true, why: [], carriers: ['image'] }; r = R(g, 'install');
  ok('K2 an open gate: installed and attached', () => r.o.installed === true && r.o.attached === true);
  r = R(g, 'colour-shadow');
  ok('K3 a carrier the gate does not list: refused, nothing written', () => /not accepted/.test(String(r.o.refused)) && near(g.entries()[0].Portrait.ShadowColor.G, 1) && g.ctx.threeBodyHudSpectres.carrier === 'none');
  r = R(g, 'colour-image');
  ok('K4 a carrier the gate lists: written', () => r.o.result.outcome === 'carrier' && sameHue(g.entries()[0].Portrait.PortraitImage.ColorAndOpacity, 2));
  g = world(); g.ctx.threeBodyHudGate = { why: ['written without ok'], carriers: [] }; r = R(g, 'install');
  ok('K5 a gate without ok true is closed', () => r.o.gated === true && g.made.length === 2);

  // L. the independent checker's additions (each closes a fault the checks above missed)
  g = world(); g.control = 0; g.sel = 1; R(g, 'install'); R(g, 'colour-shadow'); R(g, 'colour-none'); r = R(g, 'colour-shadow');
  e = g.entries()[0];
  ok('L1 the same carrier chosen again after colour-none: written again', () => r.o.result.outcome === 'carrier' && sameHue(e.Portrait.ShadowColor, 2) && sameHue(g.wrapper.SpectreStatusWidget1.Portrait.ShadowColor, 1));
  g = world({ hud: false }); R(g, 'install'); g.frame(100); r = R(g, 'state');
  ok('L2 no HUD: the wrapper sought at most every 500 ms, not every frame', () => r.o.state.counts.seeks <= 5 && r.o.state.counts.looks >= 90);
  g = world({ netMode: 1 }); r = R(g, 'install');
  ok('L3 another net mode: inert', () => r.o.inert === true && g.made.length === 2);
  g = world(); g.pc.toString = () => '[PlayerController_0]'; r = R(g, 'install');
  ok('L4 a controller that is not the range\'s: inert', () => r.o.inert === true && g.made.length === 2);
  g = world(); g.ps.AvatarStates = [g.states[0], g.states[1], g.states[1]]; r = R(g, 'install');
  ok('L5 three entries but two bodies: inert', () => r.o.inert === true && g.made.length === 2);
  g = world(); g.wrapper.SpectreStatusWidget0.GetRenderOpacity = () => { throw Error('stand-in: refused'); }; g.wrapper.SpectreStatusWidget0.RenderOpacity = undefined; r = R(g, 'install');
  ok('L6 the game widgets\' opacity unreadable: not attached, said why, nothing made', () => r.o.attached === false && /opacity/.test(r.o.state['attach-why']) && g.made.length === 2);
  g = world({ kind: 'overlay' }); g.wrapper.GetDesiredSize = () => ({ X: 0, Y: 0 }); r = R(g, 'install');
  ok('L7 an overlay with no width read: not attached, said why, nothing made', () => r.o.attached === false && /width/.test(r.o.state['attach-why']) && g.made.length === 2);
  g = world(); g.control = 0; g.sel = 1; R(g, 'install'); g.frame(2);
  { const c0 = JSON.parse(R(g, 'state').s).state.counts; g.frame(30); const c1 = JSON.parse(R(g, 'state').s).state.counts;
    ok('L8 nothing changed for 30 frames: the body not given again, no colour or opacity written', () => c1.retargets === c0.retargets && c1['colour-writes'] === c0['colour-writes'] && c1['opacity-writes'] === c0['opacity-writes'] && c1.looks > c0.looks); }
  R(g, 'colour-shadow'); g.frame(2);
  { const c0 = JSON.parse(R(g, 'state').s).state.counts; g.frame(30); const c1 = JSON.parse(R(g, 'state').s).state.counts;
    ok('L9 a carrier chosen and nothing changed for 30 frames: no colour written again', () => c1['colour-writes'] === c0['colour-writes']); }
  g = world(); { const p2 = new g.kinds.canvas(); p2.__live = true; const w2 = new g.Wrapper(); w2.SetOwningPlayer(g.pc); p2.AddChildToCanvas(w2); } r = R(g, 'install');
  ok('L10 two wrappers of the player: none chosen, nothing made, said why', () => r.o.attached === false && /more than one/.test(r.o.state['attach-why']) && g.made.length === 4);
  g = world(); g.control = 0; g.sel = 1; R(g, 'install'); g.frame(1); g.ps.AvatarStates = [g.states[2], g.states[0], g.states[1]]; g.control = 2; g.sel = 0; g.frame(3);
  ok('L11 the list reordered after the install: the entry\'s portrait index is the body\'s place in the list now', () => g.entries()[0].WidgetAvatarState === g.states[1] && g.entries()[0].Portrait.AvatarIndex === 2);
  return res;
}

// ---------- the driver and the facts probe, run in the same stand-in (they read only, except their stated words)
function probes(SRC) {
  // SRC: the sources to run (the planted faults of the facts probe and the driver replace one of them)
  const STEP = SRC.STEP, DRIVE = SRC.DRIVE, FACTS = SRC.FACTS;
  const res = [];
  const ok = (name, f) => { let v; try { v = f(); } catch (e) { v = false; } res.push([name, !!v]); };
  let g = world(); g.ctx.UMTInputBlueprintFunctionLibrary = { '^AAgNh6FqdtXuHkP3IqNE87lBE': (pc, a, s) => { g.log.push([a, s]); if (a === 'UseDualitySwap' && s === 0) g.swap(); } };
  g.ctx.USlateBlueprintLibrary = { LocalToAbsolute: () => ({ X: 1, Y: 2 }), GetLocalSize: () => ({ X: 3, Y: 4 }), LocalToViewport: () => ({ PixelPosition: { X: 5, Y: 6 } }) };
  run(g, STEP, 'install');
  let r = run(g, DRIVE, 'fields');
  ok('P1 driver fields: three bodies, the step installed', () => r.o.bodies === 3 && r.o['step-installed'] === true && r.o['in-control'] === 'alpha');
  r = run(g, DRIVE, 'read-alpha');
  ok('P2 driver read: the entry and the page read from the step', () => r.o.step && r.o.step.entry.body === 'omega' && r.o.step.page === 'beta');
  r = run(g, DRIVE, 'swap');
  g.frame(1);
  ok('P3 driver swap: begun, the swap action pressed', () => r.o.began === true && g.log.some(x => x[0] === 'UseDualitySwap' && x[1] === 0));
  for (let i = 0; i < 80; i++) g.frame(1);
  r = run(g, DRIVE, 'state');
  ok('P4 driver swap: done, from alpha to beta, released', () => r.o.sequences[0].done === true && r.o.sequences[0].findings.to === 'beta' && g.log.some(x => x[0] === 'UseDualitySwap' && x[1] === 1));
  ok('P5 the driver pressed nothing but the swap action', () => g.log.every(x => x[0] === 'UseDualitySwap'));
  r = run(g, DRIVE, 'tree');
  ok('P6 driver tree: the wrapper found, its parent read', () => r.o.wrappers.owned === 1 && r.o.parent && r.o.parent.children.length === 2);
  ok('P7 driver replies parse', () => !!r.o && !r.o.unparsed);
  // the facts probe
  g = world();
  for (const w of ['f-wrapper', 'f-parents', 'f-tree-1', 'f-widgets', 'f-bodies', 'n-owner', 'n-desired', 'n-portrait-index', 'n-bound', 'n-opacity']) {
    r = run(g, FACTS, w);
    ok('Q ' + w + ': a reply under its bound, no error', () => r.s.length <= MAX_REPLY && r.o && !r.o.unparsed && !r.o.error && !r.o.refused);
  }
  const before = g.parent.kids.length;
  r = run(g, FACTS, 'n-make');
  ok('Q n-make: made, never added', () => r.o.made === true && g.parent.kids.length === before && r.o['owning-player'] === true);
  r = run(g, FACTS, 'n-set');
  ok('Q n-set: took omega, portrait unbound after', () => r.o.took === 'omega' && r.o.after && r.o.after.attached === false && r.o['left-behind'].length === 0);
  r = run(g, FACTS, 'n-release');
  ok('Q n-release', () => r.o.kept === true);
  r = run(g, FACTS, 'n-shadow'); const s0 = g.wrapper.SpectreStatusWidget0.Portrait.ShadowColor;
  ok('Q n-shadow: written', () => r.o.portraits[0].written === true && sameHue(s0, 0));
  r = run(g, FACTS, 'n-shadow-back');
  ok('Q n-shadow-back: put back', () => r.o['left-behind'].length === 0 && near(g.wrapper.SpectreStatusWidget0.Portrait.ShadowColor.G, 1));
  r = run(g, FACTS, 'n-image'); r = run(g, FACTS, 'n-image-back');
  ok('Q n-image and back', () => r.o['left-behind'].length === 0 && near(g.wrapper.SpectreStatusWidget1.Portrait.PortraitImage.ColorAndOpacity.G, 1));
  r = run(g, FACTS, 'n-add');
  ok('Q n-add: added, given omega, removed in one call, children as before', () => r.o.took === 'omega' && r.o['in-parent'] === true && r.o['out-of-parent'] === true && r.o['children-as-before'] === true && r.o['left-behind'].length === 0 && g.parent.kids.length === before);
  r = run(g, FACTS, 'gate');
  ok('Q gate after every N word: open, both carriers', () => r.o.gate.ok === true && JSON.stringify(r.o.gate.carriers) === '["shadow","image"]' && g.ctx.threeBodyHudGate.ok === true);
  r = run(g, STEP, 'install');
  ok('Q the step installed through the open gate', () => r.o.attached === true);
  g = world({ kind: 'vbox' }); for (const w of ['n-owner', 'n-desired', 'n-make', 'n-release', 'n-opacity', 'n-shadow', 'n-shadow-back']) run(g, FACTS, w); r = run(g, FACTS, 'n-add');
  ok('Q n-add on another class: nothing tried', () => r.o.tried === false && g.parent.kids.length === 1);
  r = run(g, FACTS, 'gate');
  ok('Q gate with n-add not tried: closed, n-add named, shadow offered, image not run', () => r.o.gate.ok === false && r.o.gate.why.some(x => /^n-add/.test(x)) && JSON.stringify(r.o.gate.carriers) === '["shadow"]');
  r = run(g, STEP, 'install');
  ok('Q the step refused through the closed gate, nothing made', () => r.o.gated === true && g.entries().length === 0);
  for (const kind of ['overlay', 'hbox']) { g = world({ kind }); for (const w of ['n-owner', 'n-desired', 'n-make', 'n-release', 'n-opacity', 'n-add']) r = run(g, FACTS, w); const add = r.o; r = run(g, FACTS, 'gate');
    ok('Q ' + kind + ': n-add with its own setters, the gate open, nothing left', () => add['left-behind'].length === 0 && add['children-as-before'] === true && r.o.gate.ok === true && g.parent.kids.length === (kind === 'hbox' ? 2 : 1)); }
  g = world({ opacityThrows: true }); for (const w of ['n-owner', 'n-desired', 'n-make', 'n-opacity', 'n-add']) run(g, FACTS, w); r = run(g, FACTS, 'gate');
  ok('Q gate with the opacity refused: closed, n-opacity named', () => r.o.gate.ok === false && r.o.gate.why.some(x => /^n-opacity/.test(x)));
  // the independent checker's additions: the facts probe's gate and its own marks
  const allN = ['n-owner', 'n-desired', 'n-make', 'n-release', 'n-opacity', 'n-shadow', 'n-shadow-back'];
  g = world({ unbindSilent: true, destructSilent: true }); for (const w of allN) run(g, FACTS, w); const addU = run(g, FACTS, 'n-add').o; r = run(g, FACTS, 'gate');
  ok('Q n-add leaving its portrait bound: named, the gate closed naming n-add', () => addU['left-behind'].length > 0 && r.o.gate.ok === false && r.o.gate.why.some(x => /^n-add/.test(x)));
  g = world({ removeChildSilent: true }); for (const w of allN) run(g, FACTS, w); r = run(g, FACTS, 'n-add');
  ok('Q n-add whose trial entry stays in the parent: named in left-behind', () => r.o['out-of-parent'] === false && r.o['left-behind'].some(x => /trial entry in the parent/.test(x)));
  g = world(); for (const w of ['n-owner', 'n-desired', 'n-make', 'n-release', 'n-opacity', 'n-add', 'n-shadow']) run(g, FACTS, w);
  g.wrapper.SpectreStatusWidget0.Portrait.SetShadowColor = function () {}; r = run(g, FACTS, 'n-shadow-back'); const backBad = r.o; r = run(g, FACTS, 'gate');
  ok('Q a carrier not put back: named, not offered by the gate', () => backBad['left-behind'].length > 0 && r.o.gate.ok === true && r.o.gate.carriers.indexOf('shadow') < 0);
  g = world(); g.wrapper.SetOwningPlayer({ other: 1 }); for (const w of ['n-owner', 'n-desired', 'n-make', 'n-release', 'n-opacity', 'n-add']) run(g, FACTS, w); r = run(g, FACTS, 'gate');
  ok('Q gate with the wrapper not the player\'s: closed, n-owner named', () => r.o.gate.ok === false && r.o.gate.why.some(x => /^n-owner/.test(x)));
  g = world(); g.wrapper.SpectreStatusWidget0.GetClass = () => function () { throw Error('stand-in: construction refused'); };
  r = run(g, FACTS, 'n-make'); const mk = r.o; r = run(g, FACTS, 'n-set');
  ok('Q n-make refused by the engine: a reading (no error field), n-set then not tried and not refused', () => mk.made === false && /construction refused/.test(mk['make-error']) && !mk.error && !mk.refused && r.o['not-tried'] && !r.o.refused && r.o['left-behind'].length === 0);
  for (const w of ['n-owner', 'n-desired', 'n-opacity']) run(g, FACTS, w); g.wrapper.SpectreStatusWidget0.GetClass = () => g.BottomBar; run(g, FACTS, 'n-add'); r = run(g, FACTS, 'gate');
  ok('Q gate with n-make refused (every other form accepted): closed, n-make named', () => r.o.gate.ok === false && r.o.gate.why.length === 1 && /^n-make/.test(r.o.gate.why[0]));
  g.wrapper.SpectreStatusWidget0.GetClass = () => function () { throw Error('stand-in: construction refused'); }; const addR = run(g, FACTS, 'n-add').o; r = run(g, FACTS, 'gate');
  ok('Q n-add whose instance the engine refuses: a reading, the gate names n-add as tried (not "not run")', () => /construction refused/.test(String(addR.made)) && !addR.error && r.o.gate.why.some(x => /^n-add: /.test(x)) && !r.o.gate.why.some(x => /n-add not run/.test(x)));
  // the driver: a press refused while a key is down; the puck key twice and the cancel; a swap that takes time
  const puckWorld = (delay) => {
    const h = world(); h.puck = false; h.pending = null;
    h.ctx.USlateBlueprintLibrary = { LocalToAbsolute: () => ({ X: 1, Y: 2 }), GetLocalSize: () => ({ X: 3, Y: 4 }), LocalToViewport: () => ({ PixelPosition: { X: 5, Y: 6 } }) };
    const sm = { IsActive: () => h.puck, GetCurrentStateName: () => 'Targeting' };
    const item = { GetSlot: () => 32, GetPrimaryAbilityInstance: () => ({ ThrowSM: sm }) };
    for (const p of h.pawns) { p.GetPrimaryEquippedItem = () => (h.puck ? item : null); p.AvatarState.GetAllInventoryItems = () => ({ OutItems: [item] }); }
    h.ctx.UMTInputBlueprintFunctionLibrary = { '^AAgNh6FqdtXuHkP3IqNE87lBE': (pc, a, s) => {
      h.log.push([a, s]); if (s !== 0) return;
      if (a === 'UseDualitySwap') { if (delay) h.pending = h.frameNo + delay; else h.swap(); }
      else if (a === 'DualityEquipment') { if (!h.puck) h.puck = true; else h.sel = [0, 1, 2].find(i => i !== h.control && i !== h.sel); }
      else if (a === 'AbilityCancel') h.puck = false;
    } };
    const f0 = h.frame; h.frame = k => { for (let i = 0; i < (k || 1); i++) { if (h.pending !== null && h.frameNo >= h.pending) { h.pending = null; h.swap(); } f0(1); } };
    return h;
  };
  g = puckWorld(0); g.pc.IsInputKeyDown = k => k.KeyName === 'W'; run(g, STEP, 'install'); run(g, DRIVE, 'swap'); g.frame(20); r = run(g, DRIVE, 'state');
  ok('D1 a key down: the swap not pressed, the sequence ends refused', () => g.log.length === 0 && /refused at press/.test(r.o.sequences[0].why) && g.control === 0);
  g = puckWorld(0); g.control = 0; g.sel = 1; run(g, STEP, 'install'); run(g, DRIVE, 'select'); for (let i = 0; i < 200; i++) g.frame(1); r = run(g, DRIVE, 'state');
  { const fi = r.o.sequences[0].findings;
    ok('D2 select: the puck key twice, the puck in hand, the selection changed by the second press', () => r.o.sequences[0].why === 'done' && fi['selected-with-puck'] === 'beta' && fi['selected-after'] === 'omega' && fi['puck-in-hand'] === true &&
      JSON.stringify(g.log) === JSON.stringify([['DualityEquipment', 0], ['DualityEquipment', 1], ['DualityEquipment', 0], ['DualityEquipment', 1]])); }
  r = run(g, DRIVE, 'put-away'); for (let i = 0; i < 100; i++) g.frame(1); r = run(g, DRIVE, 'state');
  ok('D3 put-away: the cancel only, the puck away; the session pressed only the swap, the puck key and the cancel, never Fire', () => r.o.sequences[1].why === 'done' && r.o.sequences[1].findings['puck-in-hand'] === false &&
    JSON.stringify(g.log.slice(4)) === JSON.stringify([['AbilityCancel', 0], ['AbilityCancel', 1]]) && g.log.every(x => ['UseDualitySwap', 'DualityEquipment', 'AbilityCancel'].indexOf(x[0]) >= 0));
  g = puckWorld(70); g.control = 0; g.sel = 1; run(g, STEP, 'install'); run(g, DRIVE, 'swap'); for (let i = 0; i < 300; i++) g.frame(1); r = run(g, DRIVE, 'state');
  ok('D4 a swap that takes 70 frames: the driver waits for it, then records beta', () => r.o.sequences[0].why === 'done' && r.o.sequences[0].findings.from === 'alpha' && r.o.sequences[0].findings.to === 'beta');
  // sizes: every script the session sends from this build under the house limit
  for (const [n, s] of [['step', STEP], ['driver', DRIVE], ['facts', FACTS]]) ok('S ' + n + ' is ' + Buffer.byteLength(s) + ' bytes, under ' + SIZE_LIMIT, () => Buffer.byteLength(s) < SIZE_LIMIT);
  for (const [n, s] of [['step', STEP], ['driver', DRIVE], ['facts', FACTS]]) ok('S ' + n + ' is ASCII with LF line ends', () => !/[^\x00-\x7e]/.test(s) && s.indexOf('\r') < 0);
  return res;
}

// ---------- the planted faults: [what, the text in the step, its replacement]
const FAULTS = [
  ['the entry given the body in control', 'if(waiting.indexOf(G.page)>=0)m=waiting.find(i=>i!==G.page);', 'if(waiting.indexOf(G.page)>=0)m=c;'],
  ['the entry given the game\'s page body (both show one body)', 'if(waiting.indexOf(G.page)>=0)m=waiting.find(i=>i!==G.page);', 'if(waiting.indexOf(G.page)>=0)m=G.page;'],
  ['the entry never given its body again after a swap', 'if(m!==now){A.e.SetWidgetAvatarState(', 'if(now<0){A.e.SetWidgetAvatarState('],
  ['the page not followed when it lags (the body in control kept)', "else{S.counts['page-not-waiting']++;if(waiting.indexOf(m)<0)m=waiting[0];}", "else{S.counts['page-not-waiting']++;}"],
  ['the side from the wrong comparison', "const side=m<G.page?'left':'right';", "const side=m>G.page?'left':'right';"],
  ['the side never changed after the attach', "else if(side!==A.side){place(A,side);S.counts['side-changes']++;}", "else if(false){}"],
  ['the canvas moved the wrong way', "if(A.kind==='canvas')n.pos=[r3(n.pos[0]+(side==='left'?-A.width:A.width)),n.pos[1]];", "if(A.kind==='canvas')n.pos=[r3(n.pos[0]+(side==='left'?A.width:-A.width)),n.pos[1]];"],
  ['the canvas not moved at all (the entry over the wrapper)', "if(A.kind==='canvas')n.pos=[r3(n.pos[0]+(side==='left'?-A.width:A.width)),n.pos[1]];", ''],
  ['the overlay translation not set', "else A.e.SetRenderTranslation(v2(side==='left'?-A.width:A.width,0));", 'else{}'],
  ['the entry\'s numbers written into the wrapper\'s slot', "setSlot(A.kind,A.slot,A.kind==='canvas'?wanted(A,side):A.slot0);", "setSlot(A.kind,wr.Slot,A.kind==='canvas'?wanted(A,side):A.slot0);"],
  ['the entry\'s slot not set at all', "setSlot(A.kind,A.slot,A.kind==='canvas'?wanted(A,side):A.slot0);", ''],
  ['the wrapper\'s slot kept as the live object, not as numbers', 'A.slot0=slotNumbers(A.kind,read(()=>wr.Slot));', 'A.slot0=read(()=>wr.Slot);'],
  ['the entry not owned by the player', 'e.SetOwningPlayer(pc);', ''],
  ['a look-alike made (a plain widget, not the wrapper\'s body class)', 'const k=w0.GetClass();', 'const k=UUserWidget.GetDefaultObject().GetClass();'],
  ['the entry put in another panel than the wrapper\'s parent', 'A.slot=addTo(A.kind,parent,e);A.inParent=true;', 'A.slot=addTo(A.kind,new (parent.GetClass())(),e);A.inParent=true;'],
  ['a delegate bound with a function the step made', 'e.SetOwningPlayer(pc);', 'e.SetOwningPlayer(pc);ps.AvatarPortraitChanged.Add(e,()=>null);'],
  ['a one-argument binding left by the step', 'e.SetOwningPlayer(pc);', 'e.SetOwningPlayer(pc);ps.AvatarPortraitChanged.Add(()=>null);'],
  ['the entry not taken out at remove', "if(A.inParent&&valid(parent))step('the entry out',()=>{parent.RemoveChild(e);});", ''],
  ['the entry left in the parent not named', "if(valid(parent)&&read(()=>e.GetParent())===parent)left.push('the entry is still in the parent');", ''],
  ['the portrait\'s binding not undone when Destruct did not run', "step('the entry portrait\\'s binding',()=>{pt.unbindEvents();});", "step('the entry portrait\\'s binding',()=>{});"],
  ['a portrait still bound not named', "if(usable(pt)&&read(()=>pt.bPlayerStateEventAttached)===true)left.push(", "if(false)left.push("],
  ['the entry\'s autoruns not disposed', "step('the entry\\'s autoruns',()=>{e.CleanupDisposers();});", ''],
  ['the opacities not put back at remove', "try{w.SetRenderOpacity(rec.op0);}catch(e){if(left)left.push('opacity: '+bad(e));}", ''],
  ['the colours not put back at remove', 'try{if(v0)carrierWrite(c,w,v0);}', 'try{}'],
  ['the timer not stopped at remove', 'function remove(why){\n  stop();', 'function remove(why){\n'],
  ['a second install makes a second entry', "if(previous.world===world&&previous.controller===pc){", "if(false){"],
  ['an install with two bodies not inert', "if(states.length===2)return inert(", "if(false)return inert("],
  ['the body count not checked at all', "if(states.length!==3||cap!==3||new Set(states).size!==3)return inert(", "if(false)return inert("],
  ['the scope not checked (merged client or another level)', "const scoped=()=>read(()=>GWorld===world&&!global.Merged&&", "const scoped=()=>read(()=>GWorld===world&&"],
  ['another parent class accepted', "if(!A.kind)why('the parent is a '", "if(!A.kind)A.kind='canvas';if(false)why('the parent is a '"],
  ['a refused wrapper retried every look', 'if(w.wrapper===S.failedOn)return;', ''],
  ['the attach not put back on a failure', "const left=detachParts(A);\n   S.failedOn=wr;", "const left=[];\n   S.failedOn=wr;"],
  ['the slot not compared after the write', "if(!slotMatches(A.kind,slotNumbers(A.kind,A.slot),A.want))why(", "if(false)why("],
  ['the horizontal box takes a wrapper that is not last', "if(A.kind==='hbox'&&A.before[A.before.length-1]!==wr)why(", "if(false)why("],
  ['the dim value not the game\'s', 'LOOK_MS=1,SEEK_MS=500,DIM=0.2;', 'LOOK_MS=1,SEEK_MS=500,DIM=0.6;'],
  ['the mark on the wrong side', "const eWant=on&&sel===G.page&&sel!==A.shown?DIM:A.eRec.op0;", "const eWant=on&&sel===A.shown?DIM:A.eRec.op0;"],
  ['the game\'s widgets never dimmed', "const gWant=on&&sel===A.shown&&sel!==G.page;", 'const gWant=false;'],
  ['mark-off does not put the opacity back', "else{const left=[];unmark(A,left);return {outcome:'mark',mark:on,'left-behind':left};}", "else{return {outcome:'mark',mark:on,'left-behind':[]};}"],
  ['an opacity written every frame', 'if(typeof v!==\'number\'||rec.opWritten===v)continue;', "if(typeof v!=='number')continue;"],
  ['the colour of the wrong body', 'const h=HUE[i];', 'const h=HUE[(i+1)%3];'],
  ['a carrier written at install (none is the default)', "carrier:'none',mark:true,", "carrier:'shadow',mark:true,"],
  ['the image alpha not kept', "return [h[0],h[1],h[2],c==='image'?(orig?orig[3]:1):1];", 'return [h[0],h[1],h[2],1];'],
  ['the colour key without the body (a new body keeps the old colour)', "const key=S.carrier+':'+t.body;", 'const key=S.carrier;'],
  ['the old carrier not put back at a change', 'unpaint(A,old,left);\n  S.carrier=c;', 'S.carrier=c;'],
  ['a refused carrier kept', "const back=[];unpaint(A,c,back);S.carrier='none';", "const back=[];S.carrier=c;"],
  ['the range left not seen', "if(!scoped()){end('the range was left');return;}", ''],
  ['a rebuilt HUD not followed', "if(A&&(!valid(A.wrapper)||read(()=>A.wrapper.GetParent())!==A.parent||", "if(A&&(!valid(A.wrapper)||"],
  ['a body gone not seen', "if(list(read(()=>ps.AvatarStates)).length!==3){if(S.A)detach('not three bodies');", "if(list(read(()=>ps.AvatarStates)).length<2){if(S.A)detach('not three bodies');"],
  ['check text wrong', "const CHECK=STEP+':'+VERSION+':installed';", "const CHECK=STEP+':'+VERSION+':install';"],
  ['the step\'s word not cleared', "{word=raw;global.scriptStageWord='';}", '{word=raw;}'],
  ['another owner\'s word taken', "let word='install';\n if(", "let word='install';global.scriptStageWord='';\n if("],
  ['the wrapper search ignores the owner (a second wrapper picked)', "const pick=mine.length===1?mine[0]:(mine.length===0&&all.length===1?all[0]:null);", 'const pick=all[all.length-1]||null;'],
  ['the gate ignored at install', 'if(gate&&gate.ok!==true){', 'if(false){'],
  ['the gate\'s carriers ignored', "if(word.indexOf('colour-')===0&&c!=='none'&&gate&&", "if(false&&"],
  ['the reply not escaped to ASCII', "const ascii=t=>t.replace(/[^\\x00-\\x7e]/g,", "const ascii=t=>t||t.replace(/[^\\x00-\\x7e]/g,"],
  // the independent checker's faults (each missed by the checks before section L)
  ['the painted mark not cleared (the same carrier again never written)', "left.push('colour '+c+' of '+(rec===A.eRec?'the entry':'a game body widget'));\n   rec.painted=null;", "left.push('colour '+c+' of '+(rec===A.eRec?'the entry':'a game body widget'));"],
  ['the wrapper sought every frame', 'if(Date.now()-S.lastSeek<SEEK_MS)return;', ''],
  ['the net mode not checked', 'LibJavascript.GetNetMode(world)===0&&', ''],
  ['the controller\'s class not checked', "String(pc).includes('ShootingRangeController')&&", ''],
  ['three distinct bodies not checked', '||new Set(states).size!==3)return inert(', ')return inert('],
  ['a gate without ok true taken as open', 'if(gate&&gate.ok!==true){', 'if(gate&&gate.ok===false){'],
  ['the game widgets\' opacity unreadable accepted', "if(A.g.some(x=>typeof x.op0!=='number'))why(", 'if(false)why('],
  ['no width accepted', "if(A.kind!=='hbox'&&!(typeof A.width==='number'&&A.width>0))why(", 'if(false)why('],
  ['the body given again every frame', 'if(m!==now){A.e.SetWidgetAvatarState(', 'if(true){A.e.SetWidgetAvatarState('],
  ['the colour written every frame', 'if(t.rec.painted===key)continue;', ''],
  ['two wrappers of the player: the first taken', 'const pick=mine.length===1?mine[0]:(mine.length===0&&all.length===1?all[0]:null);', 'const pick=mine[0]||(all.length===1?all[0]:null);'],
  ['the portrait index from the install order', 'A.e.SetWidgetAvatarState(ps,states[m],listIndex(m));', 'A.e.SetWidgetAvatarState(ps,states[m],m);']
];
// the planted faults of the facts probe and the driver: [file, what, the text, its replacement], each run through probes()
const PROBE_FAULTS = [
  ['FACTS', 'the gate ignores what n-add left behind', "r.took==='omega'&&r.left===0&&", "r.took==='omega'&&"],
  ['FACTS', 'the gate offers a carrier not put back', 'a.written===true&&b.left===0;', 'a.written===true;'],
  ['FACTS', 'the gate ignores n-owner', "need('n-owner',r=>r.wrapper===true,", "need('n-owner',r=>true,"],
  ['FACTS', 'n-add does not name a trial entry left in the parent', "if(out['out-of-parent']!==true)left.push('the trial entry in the parent');", ''],
  ['FACTS', 'n-make\'s refusal under the field error', "out['make-error']=failed(e)?e:null;", 'out.error=failed(e)?e:null;'],
  ['FACTS', 'n-add refused at the instance: kept as not run', "if(!usable(e)){G.results[word]={tried:true,made:false,'parent-class':pk,left:0};return", 'if(!usable(e)){return'],
  ['FACTS', 'the gate ignores n-make', "need('n-make',r=>r.made===true&&", "need('n-make',r=>true||"],
  ['DRIVE', 'a press while a key is down', 'if(down.length){c.events.push', 'if(false){c.events.push'],
  ['DRIVE', 'select presses the puck key once only', "{name:'puck-2',do:c=>tap(c,PUCK,80,'puck-2')},", ''],
  ['DRIVE', 'put-away presses Fire', "{name:'cancel',do:c=>tap(c,CANCEL,70,'cancel')},", "{name:'cancel',do:c=>tap(c,'Fire',70,'cancel')},"],
  ['DRIVE', 'the swap not waited for', "{name:'switched',until:()=>control()!==from&&control()!==null&&!swapRunning(),cap:6000,fatal:true},", '']
];

// ---------- run (when required as a module, as tools/test-three-body-launcher-hud.ps1 does, only the stand-in is exported)
module.exports = { world, run, STEP, CHECK_TEXT };
if (require.main === module) {
  let passed = 0, failed = 0;
  const SRC = { STEP, DRIVE, FACTS };
  const base = suite(STEP).concat(probes(SRC));
  for (const [name, good] of base) { if (good) passed++; else { failed++; console.log('FAIL ' + name); } }
  let caught = 0;
  const missed = [];
  for (const [what, from, to] of FAULTS) {
    const at = STEP.split(from).length - 1;
    if (at !== 1) { console.log('FAULT TEXT NOT FOUND ONCE (' + at + '): ' + what); missed.push(what); continue; }
    const src = STEP.replace(from, to);
    let res;
    try { res = suite(src); } catch (e) { res = [['threw: ' + String(e).slice(0, 80), false]]; }
    if (res.some(x => !x[1])) caught++; else { missed.push(what); console.log('FAULT NOT CAUGHT: ' + what); }
  }
  for (const [which, what, from, to] of PROBE_FAULTS) {
    const at = SRC[which].split(from).length - 1;
    if (at !== 1) { console.log('FAULT TEXT NOT FOUND ONCE (' + at + '): ' + what); missed.push(what); continue; }
    let res;
    try { res = probes(Object.assign({}, SRC, { [which]: SRC[which].replace(from, to) })); } catch (e) { res = [['threw: ' + String(e).slice(0, 80), false]]; }
    if (res.some(x => !x[1])) caught++; else { missed.push(what); console.log('FAULT NOT CAUGHT: ' + what); }
  }
  const total = FAULTS.length + PROBE_FAULTS.length;
  console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + total + ' faults caught');
  process.exitCode = failed === 0 && caught === total ? 0 : 1;
}
