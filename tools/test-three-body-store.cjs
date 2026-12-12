// Offline test of mod/candidate/three-body-store.js (round 3, store track, S1), in the style of
// tools/test-store2-probes.cjs: the real step is run in a stand-in of the engine objects it touches. The stand-in's
// defaults are store2's measurements (logs/store2-readings.txt and its replies, 2026-12-12): three bodies, alpha in
// control, each holding weapon_pistol_semiauto in slot 2 and no primary gun; money 9,000; the freeform menu with two
// body panels of one class (display types -1 and 1, visibility 3) in a HorizontalBox, the first panel's slot Auto and
// the second's Fill 1; sixteen primary cells with the gun ids store2 read (cell 9 empty; cell 16's id was cut in the
// reading, a stand-in id is used) and four sidearm cells (Item1 weapon_pistol_semiauto, Item3 weapon_pistol_suppressed
// as read; Item2 and Item4 stand-in ids). The game's parts are modelled from the bundle lines the step cites: a cell's
// Construct binds PurchaseButton.OnPressed with Add(this, this.handlePurchasePressed) and its Destruct removes it the
// same way (117979, 117991); its handlePurchasePressed runs the pair flow (122459-122463, counted here as 'pair-flow');
// its autorun calls updatePurchaseState, which calls updateOtherVisualState with the pooled ownership (122268-122330);
// a body panel's SetPlayerState makes an autorun that writes 'You'/'Spectre' and calls this.ShowInventoryWeapons
// (121388-121450); its setIsPrimary calls this.ShowInventoryWeapons (121382-121386); UpdateWeaponDisplay shows the
// given avatar store's gun (121459). Autoruns are re-run by tick(), as MobX re-runs them on a change. The stand-in is
// ours: it shows the step's own logic, nothing of what the game's native code or its layout does (whether a click on a
// border reaches the bound function, how the panels look).
// After the checks against the step itself, the same checks run against copies with a fault put in on purpose; each
// must make at least one check fail. Run: node tools/test-three-body-store.cjs
// Section L and the last four faults were added with session store3 (S2): the words press-<gun id> (the cell's button
// delegate broadcast) and click-<body> (the panel's bound border delegate executed).
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-store.js'), 'utf8');
const CHECK_TEXT = '"check":"three-body-store:1:installed"';
const MAX_REPLY = 6900;

const PRIMARY_IDS = ['weapon_shotgun_heavy', 'weapon_smg_rapidfire', 'weapon_ar_semiauto', 'weapon_ar_suppressed', 'weapon_smg_tactical', 'weapon_mg_highcal',
  'weapon_mg_rapidfire', 'weapon_ar_heavy', null, 'weapon_ar_burst', 'weapon_shotgun_auto', 'weapon_ar_tactical', 'weapon_sniper_semiauto', 'weapon_smg_suppressed',
  'weapon_ar_standard', 'weapon_sniper_boltaction'];
const SIDEARM_IDS = ['weapon_pistol_semiauto', 'weapon_pistol_auto', 'weapon_pistol_suppressed', 'weapon_pistol_highcal'];
// Stand-in prices (the game's come from getWeaponPrice, not readable here).
const PRICE = {};
PRIMARY_IDS.forEach((id, k) => { if (id) PRICE[id] = 1000 + k * 100; });
SIDEARM_IDS.forEach((id, k) => { PRICE[id] = 200 + k * 100; });

// ---------- the stand-in
function world(opt) {
  opt = opt || {};
  const g = { log: [], opt, money: opt.money === undefined ? 9000 : opt.money, autoruns: [], pairFlow: 0, pairRefund: 0, cache: [], sounds: 0, top: null };
  const L = (on, m, a) => g.log.push({ on, m, a: a || [] });
  class FLinearColor { constructor() { this.R = 0; this.G = 0; this.B = 0; this.A = 1; } }
  class FSlateColor { constructor() { this.SpecifiedColor = null; } }
  class FEventReply {}
  const text = s => ({ s: String(s), ToString() { return this.s; } });
  const col = (r, gg, b, a) => { const c = new FLinearColor(); c.R = r; c.G = gg; c.B = b; c.A = a; return c; };
  // widgets
  const textW = (name, s) => ({ __name: name, t: text(s), SetText(t) { L(name, 'SetText', [t]); this.t = t; }, GetText() { return this.t; }, SetColorAndOpacity(c) { this.colour = c; } });
  const border = (name, vis) => ({ __name: name, BrushColor: col(0.2, 0.2, 0.2, 1), vis: vis === undefined ? 4 : vis,
    SetBrushColor(c) { L(name, 'SetBrushColor', [c]); this.BrushColor = c; }, GetVisibility() { return this.vis; }, SetVisibility(v) { L(name, 'SetVisibility', [v]); this.vis = v; },
    OnMouseButtonDownEvent: { fn: null, Bind(f) { L(name, 'Bind', []); this.fn = f; }, Unbind() { L(name, 'Unbind', []); this.fn = null; },
      Execute(a, b) { L(name, 'Execute', []); if (opt.executeThrows) throw Error('stand-in: Execute not callable'); return this.fn ? this.fn(a, b) : undefined; } } });
  const image = (name, vis) => ({ __name: name, ColorAndOpacity: col(1, 1, 1, 1), vis, SetColorAndOpacity(c) { this.ColorAndOpacity = c; }, GetVisibility() { return this.vis; }, SetVisibility(v) { this.vis = v; },
    SetBrushFromTexture() {} });
  // guns
  const gunClass = {};
  const classOf = id => {
    if (gunClass[id]) return gunClass[id];
    const cdo = { isWeapon: true, getWeaponId: () => id, GetWeaponTag: () => ({ TagName: 'Weapon.' + id }) };
    const K = function () {};
    K.cdo = cdo; K.id = id; K.slot = SIDEARM_IDS.includes(id) ? 2 : 1; K.GetDefaultObject = () => cdo;
    gunClass[id] = K;
    return K;
  };
  let actorN = 0;
  const actor = id => ({ isWeapon: true, n: actorN++, getWeaponId: () => id, GetWeaponTag: () => ({ TagName: 'Weapon.' + id }) });
  // bodies (ids 1, 2, 3 as threebody1 measured)
  const NAMES = ['alpha', 'beta', 'omega'];
  const nBodies = opt.bodies || 3;
  const states = [], pawns = [];
  for (let b = 0; b < nBodies; b++) {
    const st = { __name: 'state-' + NAMES[b], inv: { 1: [], 2: [actor('weapon_pistol_semiauto')] }, getAvatarId: () => b + 1, getPawn: () => pawns[b], getArmor: () => 0,
      GetEquippableItemsBySlot(s) { return (this.inv[s] || []).slice(); } };
    states.push(st);
  }
  for (let b = 0; b < nBodies; b++) pawns.push({ __name: 'pawn-' + NAMES[b], AvatarState: states[b], Role: 2 });
  const control = opt.control === undefined ? 0 : opt.control;
  const ps = { __name: 'ps', AvatarStates: states, PlayerId: 7, getAvatarPawns: () => pawns.slice(), GetSpendableAmountMoney: () => g.money,
    addMoney(m) { L('ps', 'addMoney', [m]); if (opt.addMoneyThrows) throw Error('stand-in: addMoney refused'); g.money += m; } };
  const pc = { __name: 'pc', PlayerState: ps, Role: 1, K2_GetPawn: () => pawns[control], toString: () => '[object ' + (opt.controllerText || 'ShootingRangeController_C_0') + ']' };
  const gs = { GetMaxAvatarsPerPlayer: () => nBodies };
  // the HUD store: one avatar store per body
  const avatarStores = new Map(states.map((s, b) => [b + 1, { avatarId: b + 1, armor: 0, owner: s }]));
  const row0 = { avatarStates: avatarStores, primaryAvatar: avatarStores.get(1), get secondaryAvatar() { return avatarStores.get(2); }, get activeAvatar() { return avatarStores.get(control + 1); } };
  // the body panel class
  const panelProto = {
    UpdateWeaponDisplay(store) {
      L(this.__name, 'UpdateWeaponDisplay', [store.avatarId]);
      if (opt.updThrows) throw Error('stand-in: UpdateWeaponDisplay failed');
      const it = store.owner.inv[this.bIsPrimary ? 1 : 2][0];
      if (it) { this.WeaponNameText.SetText(text('name:' + it.getWeaponId())); this.WeaponTypeText.SetText(text('type')); this.shown = it.getWeaponId(); return true; }
      this.WeaponNameText.SetText(text('Weapon Name')); this.shown = null; return false;
    },
    ShowInventoryWeapons(playerStore) {
      if (this.BodyDisplayType === 0) throw Error('assert: BodyDisplayType 0');
      const a = this.BodyDisplayType === -1 ? playerStore.primaryAvatar : playerStore.secondaryAvatar;
      if (a) this.UpdateWeaponDisplay(a);
    },
    setIsPrimary(p) { this.bIsPrimary = p; this.ShowInventoryWeapons(row0); },
    SetPlayerState(p) {
      if (p === this.RequestedPlayerState) return;
      this.RequestedPlayerState = p;
      for (const m of [this.PlayerColorBand, this.BodyNameTextBorder]) if (m) m.SetBrushColor(col(0, 1, 0, 1));
      this.Autorun(() => {
        if (opt.ownerAsserts && this.made) throw Error('assert: no owning player');
        const disp = this.BodyDisplayType === 1 ? row0.secondaryAvatar : row0.primaryAvatar;
        this.BodyNameText.SetText(text(disp === row0.activeAvatar ? 'You' : 'Spectre'));
        this.ShowInventoryWeapons(row0);
      });
    },
    Autorun(fn) { const a = { w: this, fn }; g.autoruns.push(a); try { fn(); } catch (e) { L(this.__name, 'mobx-error', [String(e)]); } return () => { g.autoruns = g.autoruns.filter(x => x !== a); }; },
    CleanupDisposers() { L(this.__name, 'CleanupDisposers', []); g.autoruns = g.autoruns.filter(x => x.w !== this); },
    GetVisibility() { return this.vis; }, SetVisibility(v) { L(this.__name, 'SetVisibility', [v]); this.vis = v; },
    GetParent() { return g.parentOf.get(this) || null; }, GetClass() { return PanelClass; }
  };
  g.parentOf = new Map();
  let panelN = 0;
  const makePanel = (name, type, made) => {
    const w = Object.create(panelProto);
    Object.assign(w, { __name: name, made, BodyDisplayType: type, bIsPrimary: true, vis: 3, RequestedPlayerState: null,
      BodyNameText: textW(name + '-name', made ? 'WEAPON NAME' : 'You'), WeaponNameText: textW(name + '-weapon', 'Weapon Name'), WeaponTypeText: textW(name + '-type', 'WEAPON TYPE'),
      ArmorTextLeft: textW(name + '-armor', '0'), ArmorAmount: { Percent: 0, SetPercent(p) { this.Percent = p; } }, WeaponIcon: image(name + '-wi', 0), AmmoIcon: image(name + '-ai', 0),
      WeaponPending: image(name + '-wp', 1), WeaponOwnershipState: { SetActiveWidgetIndex(i) { this.i = i; } },
      PlayerColorBand: border(name + '-band', 4), BodyNameTextBorder: border(name + '-name-border', 4), PlayerColorGradient: border(name + '-gradient', 1), PlayerColorNotch: null,
      PlacePrimaryActiveStatusIcon: image(name + '-p1', 0), PlaceSecondaryActiveStatusIcon: image(name + '-p2', 2), NoArmorBrushColor: col(1, 0, 0, 1), DefaultArmorBrushColor: col(1, 1, 1, 1) });
    panelN++;
    return w;
  };
  const PanelClass = function (outer) { L('panel-class', 'new', [outer && outer.__name]); return makePanel('made-panel', 0, true); };
  const b1 = makePanel('body-1', -1, false), b2 = makePanel('body-2', 1, false);
  // the row and its slots
  const hslot = (size, pad) => ({ isHSlot: true, Padding: Object.assign({}, pad || { Left: 0, Top: 0, Right: 0, Bottom: 0 }), Size: Object.assign({}, size), HorizontalAlignment: 0,
    SetPadding(p) { this.Padding = Object.assign({}, p); }, SetSize(s) { this.Size = Object.assign({}, s); }, SetHorizontalAlignment(h) { this.HorizontalAlignment = h; } });
  b1.Slot = hslot({ SizeRule: 0, Value: 1 }); b2.Slot = hslot({ SizeRule: 1, Value: 1 });
  const row = { __name: 'row', path: '/Script/UMG.HorizontalBox', kids: [b1, b2], GetClass() { return { path: this.path }; },
    GetChildrenCount() { return this.kids.length; }, GetChildAt(i) { return this.kids[i] || null; }, GetChildIndex(w) { return this.kids.indexOf(w); },
    AddChildToHorizontalBox(w) { L('row', 'AddChildToHorizontalBox', []); if (opt.addThrows) throw Error('stand-in: add refused'); this.kids.push(w); g.parentOf.set(w, this); w.Slot = hslot({ SizeRule: 1, Value: 1 }, { Left: 9, Top: 0, Right: 0, Bottom: 0 }); return w.Slot; },
    RemoveChild(w) { L('row', 'RemoveChild', []); const i = this.kids.indexOf(w); if (i < 0) return false; this.kids.splice(i, 1); g.parentOf.delete(w); return true; } };
  g.parentOf.set(b1, row); g.parentOf.set(b2, row);
  // the gun cells
  const delegate = name => ({ binds: [], Add(o, f) { L(name, 'Add', []); this.binds.push([o, f]); }, Remove(o, f) { L(name, 'Remove', []); const i = this.binds.findIndex(b => b[0] === o && b[1] === f); if (i >= 0) this.binds.splice(i, 1); },
    Broadcast() { for (const [o, f] of this.binds.slice()) f.call(o); } });
  const pooled = id => states.some(s => [1, 2].some(k => s.inv[k].some(it => it.getWeaponId() === id)));
  const cellProto = {
    handlePurchasePressed() { L(this.__name, 'pair-flow', []); g.pairFlow++; },
    handleRefundPressed() { L(this.__name, 'pair-refund', []); g.pairRefund++; },
    updatePurchaseState() { if (!this.WeaponId) throw Error('assert: no weapon state'); this.setIsOwned(pooled(this.WeaponId), true); this.bCanPurchase = g.money >= this.ItemActualCost; this.updateCanPurchaseState(); this.updateOtherVisualState(); },
    updateOtherVisualState() { const o = pooled(this.WeaponId); this.OwnedOverlay.SetVisibility(o ? 4 : 1); this.gameVisual = (this.gameVisual || 0) + 1; },
    setIsOwned(o) { this.bIsOwned = o; this.updatePriceDisplay(); this.updateCanPurchaseState(); },
    setPrice(p, o) { this.ItemActualCost = p; this.ItemOriginalCost = o; this.updatePriceDisplay(); },
    updatePriceDisplay() { this.PriceText.SetText(text(this.bIsOwned ? 'Owned' : '$' + this.ItemActualCost)); },
    updateCanPurchaseState() { this.opacity = (this.bCanPurchase || this.bIsOwned) ? 1 : 0.2; },
    Construct() { this.PlayerState = ps; this.PurchaseButton.OnPressed.Add(this, this.handlePurchasePressed); if (this.WeaponId) this.Autorun(() => this.updatePurchaseState()); },
    Destruct() { this.PurchaseButton.OnPressed.Remove(this, this.handlePurchasePressed); g.autoruns = g.autoruns.filter(x => x.w !== this); },
    Autorun: panelProto.Autorun
  };
  const vis = (name, v) => ({ __name: name, vis: v, SetVisibility(x) { this.vis = x; }, GetVisibility() { return this.vis; } });
  const makeCell = (label, id, item) => {
    const w = Object.create(cellProto);
    Object.assign(w, { __name: label, PlayerState: null, WeaponId: id || undefined, ShopItem: item, ItemActualCost: id ? (opt.relativeFree ? 0 : PRICE[id]) : 0, ItemOriginalCost: id ? PRICE[id] : 0,
      bIsOwned: false, bCanPurchase: !!id, PurchaseButton: { OnPressed: delegate(label + '-pressed') }, OwnedOverlay: vis(label + '-owned', 1), OwnedBorders: vis(label + '-owned-borders', 1),
      WeaponNameTextHoveredBorder: border(label + '-hb', 1), BGHighlight: border(label + '-bg', 1), PriceText: textW(label + '-price', id ? '$' + PRICE[id] : ''), OwnedBrushColor: col(0, 1, 0, 1), DefaultBrushColor: col(1, 1, 1, 1) });
    return w;
  };
  const specialists = PRIMARY_IDS.slice(0, 8);
  const buildCells = () => {
  const grid = {}, cellsAll = [];
  PRIMARY_IDS.forEach((id, k) => {
    let item;
    if (!id) item = { Weapons: [], SplitPairItemIndex: 0, bIsSingleWeapon: true };
    else if (k < 8) item = { Weapons: [classOf('weapon_ar_burst')].concat(specialists.map(classOf)), SplitPairItemIndex: k + 1, bIsSingleWeapon: true };
    else item = { Weapons: [classOf(id)], SplitPairItemIndex: 0, bIsSingleWeapon: true };
    const c = makeCell('gun-' + (k + 1), id, item); grid['WeaponButton' + (k + 1)] = c; cellsAll.push(c);
  });
  const side = {};
  SIDEARM_IDS.forEach((id, k) => { const c = makeCell('sidearm-' + (k + 1), id, { Weapons: [classOf(id)], SplitPairItemIndex: 0, bIsSingleWeapon: true }); side['Item' + (k + 1)] = c; cellsAll.push(c); });
  return { grid, side, cells: cellsAll };
  };
  let cur = buildCells();
  const makeMenu = (b1x, b2x) => ({ __name: 'buy-menu', isFreeformMenu: () => opt.freeform !== false, PlayerStatusBody1: b1x, PlayerStatusBody2: b2x, PrimaryWeaponGridWidget: cur.grid, SecondaryWeaponGridWidget: cur.side });
  let menu = makeMenu(b1, b2);
  const otherScreen = { __name: 'sponsor-menu' };
  const layer = { GetTopScreen: () => g.top, IsScreenLoading: () => !!opt.loading };
  const hud = { Features: { bIsPractice: opt.practice !== false }, get BuyMenu() { return menu; }, getInGameMenuContainer: () => ({ MainLayer: layer }) };
  // the game's open and close of the menu (the screen's Construct and Destruct of its children)
  g.openMenu = () => { g.top = menu; for (const c of cur.cells) c.Construct(); menu.PlayerStatusBody1.SetPlayerState(ps); menu.PlayerStatusBody2.SetPlayerState(ps); };
  g.closeMenu = () => { g.top = null; if (opt.keepOnClose) return; for (const c of cur.cells) c.Destruct(); };
  g.tabSidearm = p => { menu.PlayerStatusBody1.setIsPrimary(!p); menu.PlayerStatusBody2.setIsPrimary(!p); };
  g.tick = () => { for (const a of g.autoruns.slice()) { try { a.fn(); } catch (e) { L(a.w.__name, 'mobx-error', [String(e)]); } } };
  g.click = c => c.PurchaseButton.OnPressed.Broadcast();
  g.rightClick = c => c.handleRefundPressed();
  g.panelClick = (w, which) => { const m = which === 'name' ? w.BodyNameTextBorder : w.PlayerColorBand; return m.OnMouseButtonDownEvent.fn ? m.OnMouseButtonDownEvent.fn({}, {}) : 'not-bound'; };
  g.newMenu = () => { const n1 = makePanel('body-1b', -1, false), n2 = makePanel('body-2b', 1, false); n1.Slot = hslot({ SizeRule: 0, Value: 1 }); n2.Slot = hslot({ SizeRule: 1, Value: 1 });
    const r2 = Object.assign(Object.create(Object.getPrototypeOf(row)), row, { kids: [n1, n2] }); g.parentOf.set(n1, r2); g.parentOf.set(n2, r2); g.row2 = r2; cur = buildCells(); menu = makeMenu(n1, n2); Object.assign(g, { cells: cur.cells, grid: cur.grid, side: cur.side }); return menu; };
  // the economy and our buying step's record
  const originalFactory = function () { throw Error('Cannot access GiveWeaponToPawn on Client'); };
  const factory = function (pawn, k) {
    L('econ', 'GiveWeaponToPawn', [pawn.__name, k.id]);
    g.rolesAtGive = [pc.Role].concat(pawns.map(p => p.Role));
    if (g.rolesAtGive.some(r => r !== 3)) throw Error('stand-in: no authority');
    if (opt.factoryThrows) throw Error('stand-in: inventory rejected');
    const b = pawns.indexOf(pawn);
    const it = actor(k.id);
    const old = states[b].inv[k.slot][0];
    if (old) g.cache.push(old);
    states[b].inv[k.slot] = [it];
    if (opt.factoryThrowsAfter) throw Error('stand-in: equip failed');
    return { WeaponReceived: it, ItemAddedToSharedInventory: null };
  };
  const econ = {
    GiveWeaponToPawn: opt.factory === 'original' ? originalFactory : factory,
    GetPriceForShopItem(item) { L('econ', 'GetPriceForShopItem', []); const k = item.Weapons[item.SplitPairItemIndex]; return k ? PRICE[k.id] : 9000; },
    OnRequestShopPrice(p, item) { return opt.relativeFree ? 0 : this.GetPriceForShopItem(item); },
    IsShopEnabledForPlayer: () => !opt.shopOff, MeetsPurchaseRequirements: () => !opt.gatesOff,
    GetItemPurchaseSoundByShopItemType: (it, ok) => (ok ? 'buy-sound' : 'fail-sound')
  };
  g.buying = { active: !opt.buyingInactive, controller: pc, originalFactory, requests: [], weapons: [], errors: [] };
  const ctx = {
    GWorld: { world: 1 }, LocalRangeController: pc,
    LibJavascript: { GetNetMode: () => opt.netMode || 0 },
    LibGameplay: { GetGameState: () => gs, GetCurrentLevelName: () => opt.level || 'ShootingRange_P', GetPlayerController: () => pc },
    LibScript: { GetHUD: () => hud }, LibSystem: { GetPathName: o => (o && o.path) || null }, IsValidUObject: o => !!o,
    ASpectreWeapon: { Cast: o => (o && o.isWeapon ? o : null) }, UHorizontalBoxSlot: { Cast: s => (s && s.isHSlot ? s : null) },
    FLinearColor, FSlateColor, FEventReply, FText: { AsInvariant: s => text(s), AsNumber: n => text(String(n)) },
    LibWidget: { Handled: () => 'handled', Unhandled: () => 'unhandled' },
    LibTagData: { GetBuyMenuDisplayIcon: () => 'icon', GetDisplayTypeIcon: () => 'type-icon', GetDisplayName: t => text('tag:' + t.TagName), GetDisplayType: () => text('tag-type') },
    LibAudio: { playSoundToViewer: (s, p) => { L('audio', 'playSoundToViewer', [s]); g.sounds++; } },
    Date, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp, isFinite
  };
  ctx.global = ctx;
  ctx.debug = { _ShopEconomy: econ, MobXStore: { local: { localPlayerStateStore: row0 } } };
  ctx.localBuying = g.buying;
  if (opt.merged) ctx.Merged = {};
  vm.createContext(ctx);
  if (opt.otherOnTop) g.top = otherScreen;
  Object.assign(g, { ctx, pc, ps, states, pawns, b1, b2, row, cells: cur.cells, grid: cur.grid, side: cur.side, econ, menuOf: () => menu, NAMES, col });
  return g;
}
function run(g, src, word) {
  g.ctx.scriptStageWord = word === undefined ? '' : word;
  const s = vm.runInContext(src, g.ctx, { filename: 'three-body-store.js' });
  let o = null; try { o = JSON.parse(s); } catch (e) { o = { unparsed: String(s).slice(0, 200) }; }
  return { s, o };
}
const cellById = (g, id) => g.cells.find(c => c.WeaponId === id);
const own = (o, k) => !!Object.getOwnPropertyDescriptor(o, k);
const near = (a, b) => Math.abs(a - b) < 1e-6;

// ---------- the checks
function suite(src) {
  const res = [];
  const ok = (name, cond) => res.push([name, !!cond]);
  const replies = [];
  const R = (g, w) => { const r = run(g, src, w); replies.push(r.s); return r; };

  // A. install with the menu open (store2's way)
  let g = world();
  g.openMenu();
  const protoPress = g.cells[0].handlePurchasePressed;
  let r = R(g, 'install');
  ok('A1 install: installed with the check text', r.o.installed === true && r.s.indexOf(CHECK_TEXT) >= 0);
  ok('A2 install: the word is taken and cleared', g.ctx.scriptStageWord === '');
  ok('A3 row: three panels, the two first as before', g.row.kids.length === 3 && g.row.kids[0] === g.b1 && g.row.kids[1] === g.b2);
  const p3 = g.row.kids[2];
  ok('A4 third panel: made of the panels\' class with the menu as outer', !!p3 && p3.made === true && g.log.some(e => e.on === 'panel-class' && e.m === 'new' && e.a[0] === 'buy-menu'));
  ok('A5 third panel: the second panel\'s display type', p3 && p3.BodyDisplayType === 1);
  ok('A6 slots: the three sized alike (Fill 1)', [g.b1, g.b2, p3].every(w => w.Slot.Size.SizeRule === 1 && w.Slot.Size.Value === 1));
  ok('A7 slots: the third\'s padding as the second\'s', p3 && JSON.stringify(p3.Slot.Padding) === JSON.stringify(g.b2.Slot.Padding));
  ok('A8 names: ALPHA (YOU), BETA, OMEGA', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA' && p3.BodyNameText.t.s === 'OMEGA');
  ok('A9 bars: alpha selected at full yellow', near(g.b1.PlayerColorBand.BrushColor.R, 1) && near(g.b1.PlayerColorBand.BrushColor.G, 0.9911) && g.b1.PlayerColorBand.BrushColor.A === 1);
  ok('A10 bars: beta blue and omega red, dimmed', near(g.b2.PlayerColorBand.BrushColor.B, 1) && near(g.b2.PlayerColorBand.BrushColor.A, 0.35) && near(p3.PlayerColorBand.BrushColor.R, 1) && near(p3.PlayerColorBand.BrushColor.G, 0.0018) && near(p3.PlayerColorBand.BrushColor.A, 0.35));
  ok('A11 third panel bound by the game\'s SetPlayerState', r.o.binding === 'game' && p3.RequestedPlayerState === g.ps);
  ok('A12 cells: each bound once to the step\'s handler, the game\'s not bound', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === c.handlePurchasePressed && c.PurchaseButton.OnPressed.binds[0][1] !== protoPress));
  ok('A13 picking: drawn borders bound and visible, panels 4', [g.b1, g.b2, p3].every(w => w.PlayerColorBand.OnMouseButtonDownEvent.fn && w.PlayerColorBand.vis === 0 && w.BodyNameTextBorder.vis === 0 && w.vis === 4));
  ok('A14 picking: a collapsed border stays collapsed and unbound', [g.b1, g.b2, p3].every(w => w.PlayerColorGradient.vis === 1 && !w.PlayerColorGradient.OnMouseButtonDownEvent.fn));
  ok('A15 place icons: alpha shows the primary one', g.b1.PlacePrimaryActiveStatusIcon.vis === 0 && g.b1.PlaceSecondaryActiveStatusIcon.vis === 2 && p3.PlacePrimaryActiveStatusIcon.vis === 2);
  ok('A16 panel weapons by the game\'s UpdateWeaponDisplay with each body\'s store', [1, 2, 3].every(id => g.log.some(e => e.m === 'UpdateWeaponDisplay' && e.a[0] === id)));
  ok('A17 state in the reply: three panels, alpha selected', r.o.state && r.o.state.selected === 'alpha' && r.o.state.panels && r.o.state.panels.length === 3);

  // B. picking and buying
  g.pairFlow = 0;
  ok('B1 click on omega\'s panel: handled', g.panelClick(p3) === 'handled');
  ok('B2 omega selected: its bar full, alpha\'s dimmed', near(p3.PlayerColorBand.BrushColor.A, 1) && near(g.b1.PlayerColorBand.BrushColor.A, 0.35));
  const burst = cellById(g, 'weapon_ar_burst');
  g.click(burst);
  ok('B3 a press buys for the selected body (omega)', g.states[2].inv[1][0] && g.states[2].inv[1][0].getWeaponId() === 'weapon_ar_burst');
  ok('B4 the other bodies unchanged', g.states[0].inv[1].length === 0 && g.states[1].inv[1].length === 0);
  ok('B5 money fell by the gun\'s price', g.money === 9000 - PRICE.weapon_ar_burst);
  ok('B6 the game\'s pair flow never ran', g.pairFlow === 0);
  ok('B7 Role 3 during the give, roles restored after', g.rolesAtGive && g.rolesAtGive.every(x => x === 3) && g.pc.Role === 1 && g.pawns.every(p => p.Role === 2));
  ok('B8 the money by ps.addMoney', g.log.some(e => e.on === 'ps' && e.m === 'addMoney' && e.a[0] === -PRICE.weapon_ar_burst));
  ok('B9 the game\'s purchase sound', g.sounds === 1);
  const m1 = g.money;
  g.click(burst);
  ok('B10 the same gun again for omega: nothing', g.money === m1 && g.ctx.threeBodyStore.last.outcome === 'already-held');
  ok('B11 OWNED follows omega: the cell shows owned', burst.bIsOwned === true && burst.OwnedOverlay.vis === 4 && burst.PriceText.t.s === 'Owned');
  r = R(g, 'select-alpha');
  ok('B12 select-alpha by word', r.o.result && r.o.result.outcome === 'selected' && g.ctx.threeBodyStore.selected === 0);
  ok('B13 OWNED follows alpha: the same cell not owned, its price shown', burst.bIsOwned === false && burst.OwnedOverlay.vis === 1 && burst.PriceText.t.s === '$' + PRICE.weapon_ar_burst);
  g.click(burst);
  ok('B14 any gun per body: alpha gets the gun omega holds', g.states[0].inv[1][0] && g.states[0].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.states[2].inv[1][0].getWeaponId() === 'weapon_ar_burst');
  ok('B15 money fell again by the price', g.money === m1 - PRICE.weapon_ar_burst);
  // replace with refund (omega): ar_burst -> smg_rapidfire -> sniper_semiauto
  R(g, 'select-omega');
  const m2 = g.money;
  r = R(g, 'buy-weapon_smg_rapidfire');
  ok('B16 replace: omega now holds the new gun', g.states[2].inv[1][0].getWeaponId() === 'weapon_smg_rapidfire');
  ok('B17 replace: the old gun\'s price given back', g.money === m2 - PRICE.weapon_smg_rapidfire + PRICE.weapon_ar_burst && r.o.result.refunded === PRICE.weapon_ar_burst);
  ok('B18 replace: money as expected in the reply', r.o.result['money-as-expected'] === true);
  const m3 = g.money;
  r = R(g, 'buy-weapon_sniper_semiauto');
  ok('B19 replace again: only the last sale is given back', g.money === m3 - PRICE.weapon_sniper_semiauto + PRICE.weapon_smg_rapidfire);
  // a gun not sold by the step: the starting pistol gives nothing back
  R(g, 'select-beta');
  const m4 = g.money;
  r = R(g, 'buy-weapon_pistol_suppressed');
  ok('B20 a sidearm for beta replaces its pistol, no refund', g.states[1].inv[2][0].getWeaponId() === 'weapon_pistol_suppressed' && g.money === m4 - PRICE.weapon_pistol_suppressed && r.o.result.refunded === 0);
  // a sale no longer held (the body's gun changed by other means) gives nothing back
  R(g, 'select-alpha');
  g.states[0].inv[1] = [{ isWeapon: true, getWeaponId: () => 'weapon_ar_burst', GetWeaponTag: () => ({}) }];
  const m5 = g.money;
  R(g, 'buy-weapon_ar_heavy');
  ok('B21 refund only for the very gun sold (same actor)', g.money === m5 - PRICE.weapon_ar_heavy);
  // the empty cell and the right click
  g.click(g.grid.WeaponButton9);
  ok('B22 the empty cell does nothing', g.ctx.threeBodyStore.last.outcome === 'empty-cell' && g.pairFlow === 0);
  g.rightClick(burst);
  ok('B23 a right click does not reach the game\'s pair refund', g.pairRefund === 0 && g.ctx.threeBodyStore.counts['refund-clicks-ignored'] === 1);
  // the game's autoruns run again (a change): the panels stay per body
  g.tick();
  ok('B24 after the game\'s autoruns: names stay ours', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA' && p3.BodyNameText.t.s === 'OMEGA');
  ok('B25 after the game\'s autoruns: omega\'s panel shows omega\'s gun', p3.shown === 'weapon_sniper_semiauto' && g.b2.shown === null);
  ok('B26 after the game\'s autoruns: the OWNED mark still per body', cellById(g, 'weapon_sniper_semiauto').bIsOwned === false && cellById(g, 'weapon_ar_heavy').bIsOwned === true);
  // the sidearm tab (the menu's tab handler calls setIsPrimary on the two bound panels only)
  g.tabSidearm(true);
  ok('B27 sidearm tab: all three panels show sidearms', p3.bIsPrimary === false && g.b2.shown === 'weapon_pistol_suppressed' && p3.shown === 'weapon_pistol_semiauto');
  g.tabSidearm(false);
  // state
  r = R(g, 'state');
  ok('B28 state: bodies, money, sales, replaced', r.o.state && r.o.state.money === g.money && r.o.state.bodies.length === 3 && r.o.state.sales.length >= 3 && r.o.state.replaced.cells === 20 && r.o.state.replaced['third-panel'] === true);
  ok('B29 nothing closed the menu, no save call', g.top === g.menuOf() && !g.log.some(e => /Save/.test(e.m)));

  // C. remove with the menu open
  const before3 = g.money;
  r = R(g, 'remove');
  ok('C0 remove: the state says no cell, display, border or binding of the step is left (store3 reads it)', r.o.state && r.o.state.active === false && r.o.state.replaced.cells === 0 &&
    r.o.state.replaced['panel-displays'] === 0 && r.o.state.replaced['borders-bound'] === 0 && r.o.state.replaced['bindings-swapped'] === 0 && r.o.state.replaced['third-panel'] === false && r.o.state['row-children'] === 2);
  ok('C1 remove: nothing left behind', r.o.removed === true && r.o.result && Array.isArray(r.o.result['left-behind']) && r.o.result['left-behind'].length === 0);
  ok('C2 row: the two panels only', g.row.kids.length === 2 && g.row.kids[0] === g.b1 && g.row.kids[1] === g.b2 && !g.parentOf.has(p3));
  ok('C3 the first slot as before (Auto)', g.b1.Slot.Size.SizeRule === 0 && g.b1.Slot.Size.Value === 1);
  ok('C4 no own handler left on any cell or panel', g.cells.every(c => !own(c, 'handlePurchasePressed') && !own(c, 'handleRefundPressed') && !own(c, 'updateOtherVisualState')) && !own(g.b1, 'ShowInventoryWeapons') && !own(g.b2, 'ShowInventoryWeapons'));
  ok('C5 each cell bound once to the game\'s handler again', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === Object.getPrototypeOf(c).handlePurchasePressed));
  ok('C6 borders unbound, visibilities as before', [g.b1, g.b2].every(w => !w.PlayerColorBand.OnMouseButtonDownEvent.fn && w.PlayerColorBand.vis === 4 && w.BodyNameTextBorder.vis === 4 && w.vis === 3));
  ok('C7 bar colours as before', [g.b1, g.b2].every(w => near(w.PlayerColorBand.BrushColor.G, 1) && near(w.PlayerColorBand.BrushColor.R, 0)));
  ok('C8 names as before', g.b1.BodyNameText.t.s === 'You' && g.b2.BodyNameText.t.s === 'Spectre');
  ok('C9 the third panel\'s autorun disposed', !g.autoruns.some(a => a.w === p3));
  ok('C10 money not changed by remove; guns stay', g.money === before3 && g.states[2].inv[1][0].getWeaponId() === 'weapon_sniper_semiauto');
  g.click(burst);
  ok('C11 after remove a press runs the game\'s pair flow once', g.pairFlow === 1);
  const sniper = cellById(g, 'weapon_sniper_semiauto');
  ok('C12 after remove the cells show the game\'s pooled ownership again', sniper.gameVisual > 0 && sniper.OwnedOverlay.vis === 4 && burst.OwnedOverlay.vis === 1);
  r = R(g, 'buy-weapon_ar_standard');
  ok('C13 buy after remove: refused', r.o.refused === 'not installed');

  // D. install at range entry (menu never opened), then the game's own opening binds ours
  g = world();
  r = R(g, '');
  ok('D1 range entry: installed with no swap', r.o.installed === true && r.s.indexOf(CHECK_TEXT) >= 0 && g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 0));
  g.openMenu();
  ok('D2 the first opening binds the step\'s handler once', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === c.handlePurchasePressed));
  ok('D3 the bound panels\' own autoruns show the bodies', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA');
  g.click(cellById(g, 'weapon_ar_burst'));
  ok('D4 a press buys for alpha', g.states[0].inv[1][0] && g.states[0].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.pairFlow === 0);
  R(g, 'remove');
  ok('D5 remove while open: the game\'s handler bound once', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === Object.getPrototypeOf(c).handlePurchasePressed));

  // E. installed while open, closed, removed while closed, opened again: the game's handler once
  g = world(); g.openMenu(); R(g, 'install'); g.closeMenu();
  r = R(g, 'remove');
  g.openMenu();
  ok('E1 remove while closed, then opened: bound once to the game\'s handler', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === Object.getPrototypeOf(c).handlePurchasePressed));
  g.click(g.cells[0]);
  ok('E2 a press then runs the game\'s pair flow once', g.pairFlow === 1);
  // a close that leaves the binding in place: the stale binding hands the press to the game
  g = world({ keepOnClose: true }); g.openMenu(); R(g, 'install'); g.closeMenu(); R(g, 'remove'); g.top = g.menuOf();
  g.click(g.cells[0]);
  ok('E3 stale binding after remove: the game\'s pair flow once, nothing bought', g.pairFlow === 1 && g.states[0].inv[1].length === 0 && g.money === 9000);

  // F. refusals and inert cases
  g = world(); g.openMenu(); g.closeMenu();
  r = R(g, 'install');
  ok('F1 opened before and closed now: inert', r.o.installed === false && /opened before/.test(r.o.why || '') && g.row.kids.length === 2);
  g = world({ bodies: 2 });
  r = R(g, 'install');
  ok('F2 two bodies: inert and says why', r.o.installed === false && /two bodies/.test(r.o.why || '') && g.row.kids.length === 2 && r.s.indexOf(CHECK_TEXT) < 0);
  g = world({ otherOnTop: true });
  r = R(g, 'install');
  ok('F3 another screen on top: inert', r.o.installed === false && /another screen/.test(r.o.why || '') && g.row.kids.length === 2);
  for (const [k, o] of [['level', { level: 'Greenbelt_P' }], ['net mode', { netMode: 1 }], ['merged', { merged: true }], ['controller', { controllerText: 'SpectrePlayerController_C_0' }]]) {
    g = world(o); g.openMenu(); r = R(g, 'install');
    ok('F4 outside the standalone range (' + k + '): inert', r.o.installed === false && /practice range/.test(r.o.why || '') && g.row.kids.length === 2);
  }
  g = world({ buyingInactive: true }); g.openMenu(); r = R(g, 'install');
  ok('F5 buying step not active: inert', r.o.installed === false && /buying step/.test(r.o.why || ''));
  g = world({ factory: 'original' }); g.openMenu(); r = R(g, 'install');
  ok('F6 the game\'s client factory in place: inert', r.o.installed === false && /buying step/.test(r.o.why || ''));
  g = world({ freeform: false }); g.openMenu(); r = R(g, 'install');
  ok('F7 not the freeform menu: inert', r.o.installed === false && /freeform/.test(r.o.why || ''));
  g = world({ practice: false }); g.openMenu(); r = R(g, 'install');
  ok('F8 the HUD does not say practice: inert', r.o.installed === false && /practice/.test(r.o.why || ''));
  g = world(); r = R(g, 'select-beta');
  ok('F9 select before install: refused', r.o.refused === 'not installed');
  g = world(); r = R(g, 'state');
  ok('F10 state before install: not installed', r.o.installed === false && r.o.why === 'not installed');
  g = world(); g.ctx.scriptStageWord = 'trial-give'; run(g, src, 'trial-give');
  ok('F11 a word not its own is left as it is', g.ctx.scriptStageWord === 'trial-give');

  // G. installing again: once per menu instance; a new instance replaces the old record
  g = world(); g.openMenu(); R(g, 'install');
  r = R(g, 'install');
  ok('G1 same menu: already installed, the check text, no fourth panel', r.o['already-installed'] === true && r.s.indexOf(CHECK_TEXT) >= 0 && g.row.kids.length === 3);
  const oldRow = g.row;
  g.newMenu(); g.top = g.menuOf();
  for (const c of g.cells) c.Construct();
  r = R(g, 'install');
  ok('G2 new menu: the old row back to two, the new row three', oldRow.kids.length === 2 && g.row2.kids.length === 3 && r.o.installed === true && !!r.o['removed-earlier']);

  // H. money edges
  g = world({ money: PRICE.weapon_ar_burst }); g.openMenu(); R(g, 'install');
  r = R(g, 'buy-weapon_ar_burst');
  ok('H1 money exactly the price: bought, money 0', r.o.result.outcome === 'bought' && g.money === 0);
  r = R(g, 'buy-weapon_pistol_auto');
  ok('H2 then no money: refused, nothing given', r.o.result.outcome === 'cannot-afford' && g.money === 0 && g.states[0].inv[2][0].getWeaponId() === 'weapon_pistol_semiauto');
  ok('H3 the cell shows it cannot be bought; one with a refund to count can', cellById(g, 'weapon_pistol_auto').bCanPurchase === false && cellById(g, 'weapon_pistol_auto').opacity === 0.2 && cellById(g, 'weapon_ar_heavy').bCanPurchase === true);
  g = world({ money: 500 }); g.openMenu(); R(g, 'install'); g.money = PRICE.weapon_ar_burst; R(g, 'buy-weapon_ar_burst');
  g.money = PRICE.weapon_ar_heavy - PRICE.weapon_ar_burst;
  r = R(g, 'buy-weapon_ar_heavy');
  ok('H4 the refund counts toward the price (as the game, 43447 before 43452)', r.o.result.outcome === 'bought' && g.money === 0);
  g = world({ gatesOff: true }); g.openMenu(); R(g, 'install');
  r = R(g, 'buy-weapon_ar_burst');
  ok('H5 the game\'s gates refuse: nothing', r.o.result.outcome === 'game-gates-refuse' && g.money === 9000 && g.states[0].inv[1].length === 0);
  g = world({ factoryThrows: true }); g.openMenu(); R(g, 'install');
  r = R(g, 'buy-weapon_ar_burst');
  ok('H6 the factory refuses: no money taken', r.o.result.outcome === 'give-failed' && g.money === 9000);
  ok('H7 roles restored after a failed give', g.pc.Role === 1 && g.pawns.every(p => p.Role === 2));
  g = world({ factoryThrowsAfter: true }); g.openMenu(); R(g, 'install');
  r = R(g, 'buy-weapon_ar_burst');
  ok('H8 the factory throws after the gun is in: the gun is paid', r.o.result.outcome === 'bought' && g.money === 9000 - PRICE.weapon_ar_burst);
  g = world({ relativeFree: true }); g.openMenu(); R(g, 'install');
  R(g, 'buy-weapon_ar_burst');
  ok('H9 the price charged is the gun\'s own price, not the relative one', g.money === 9000 - PRICE.weapon_ar_burst);
  ok('H10 the price shown is the price charged', cellById(g, 'weapon_ar_heavy').PriceText.t.s === '$' + PRICE.weapon_ar_heavy);

  // I. the third panel's binding fails: an autorun of ours; the weapon display fails: the setters
  g = world({ ownerAsserts: true }); g.openMenu(); r = R(g, 'install');
  const p3b = g.row.kids[2];
  ok('I1 the game\'s binding did not reach the display: own autorun', r.o.binding === 'own-autorun' && p3b.BodyNameText.t.s === 'OMEGA');
  ok('I2 the failing game autorun of the third panel disposed', g.autoruns.filter(a => a.w === p3b).length === 1);
  g = world({ updThrows: true }); g.openMenu(); R(g, 'install'); R(g, 'select-omega'); R(g, 'buy-weapon_ar_burst');
  ok('I3 the game\'s display fails: the widgets\' own setters show the gun', g.row.kids[2].WeaponNameText.t.s === 'tag:Weapon.weapon_ar_burst' && g.ctx.threeBodyStore.panels[2].via === 'setters');

  // J. an install that fails half way puts everything back
  g = world({ addThrows: true }); g.openMenu();
  r = R(g, 'install');
  ok('J1 failed install: not installed, nothing left', r.o.installed === false && /install failed/.test(r.o.error || '') && g.row.kids.length === 2 && !own(g.b1, 'ShowInventoryWeapons') && !own(g.b2, 'ShowInventoryWeapons'));
  ok('J2 failed install: first slot and cells untouched', g.b1.Slot.Size.SizeRule === 0 && g.cells.every(c => !own(c, 'handlePurchasePressed') && c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0][1] === Object.getPrototypeOf(c).handlePurchasePressed));

  // L. the press and click words (S2, session store3): a press broadcast through the cell's button, a click executed
  // through the panel's bound border
  g = world(); g.openMenu(); R(g, 'install');
  r = R(g, 'click-beta');
  ok('L1 click-beta: sent, the step\'s click reached, beta selected', r.o.result && r.o.result.sent === true && r.o.result.reached === true && r.o.result['selected-before'] === 'alpha' && r.o.result['selected-after'] === 'beta' && g.ctx.threeBodyStore.selected === 1);
  ok('L2 click-beta: by the border\'s delegate', g.log.some(e => e.m === 'Execute') && g.ctx.threeBodyStore.counts['panel-clicks'] === 1);
  r = R(g, 'press-weapon_smg_tactical');
  ok('L3 press-<id>: broadcast, the step\'s handler reached, bought for beta', r.o.result && r.o.result.sent === true && r.o.result.reached === true && r.o.result.result && r.o.result.result.outcome === 'bought' && r.o.result.result.via === 'click' && g.states[1].inv[1][0].getWeaponId() === 'weapon_smg_tactical');
  ok('L4 press-<id>: money by the price, others unchanged, no pair flow', g.money === 9000 - PRICE.weapon_smg_tactical && g.states[0].inv[1].length === 0 && g.states[2].inv[1].length === 0 && g.pairFlow === 0);
  r = R(g, 'buy-weapon_smg_tactical');
  ok('L5 the same gun by word after the press: already held, no money', r.o.result.outcome === 'already-held' && g.money === 9000 - PRICE.weapon_smg_tactical);
  r = R(g, 'press-weapon_nothing');
  ok('L6 press of a gun no cell shows: nothing', r.o.result.outcome === 'no-cell-shows-that-gun' && g.money === 9000 - PRICE.weapon_smg_tactical);
  R(g, 'remove');
  r = R(g, 'press-weapon_ar_burst');
  ok('L7 press after remove: refused, nothing broadcast', r.o.refused === 'not installed' && g.pairFlow === 0);
  g = world({ executeThrows: true }); g.openMenu(); R(g, 'install');
  r = R(g, 'click-omega');
  ok('L8 a click that cannot be sent says so and selects nothing', typeof r.o.result.sent === 'string' && /^ERROR/.test(r.o.result.sent) && r.o.result.reached === false && g.ctx.threeBodyStore.selected === 0);
  g = world(); g.openMenu(); R(g, 'install'); g.ctx.threeBodyStore.cells.forEach(c => { const d = c.w.PurchaseButton.OnPressed; d.Remove(c.w, c.ours.press); d.Add(c.w, c.proto.press); });
  r = R(g, 'press-weapon_ar_burst');
  ok('L9 a press that reaches only the game\'s handler: not reached, said so', r.o.result.reached === false && r.o.result.result === null && g.pairFlow === 1);

  ok('K1 every reply under its bound', replies.every(s => typeof s === 'string' && s.length <= MAX_REPLY));
  return res;
}

// ---------- the planted faults: [what, the text in the step, its replacement]
const FAULTS = [
  ['no refund ever', 'L.item===replaced?L.paid:0;', 'L.item===replaced?0:0;'],
  ['refund whatever the body holds', '&&usable(replaced)&&L.item===replaced?L.paid:0', '?L.paid:0'],
  ['the sale record kept (the first sale refunded later again)', 'S.ledger[i][c.slot]={item:given,id:id,paid:charged};', 'if(!S.ledger[i][c.slot])S.ledger[i][c.slot]={item:given,id:id,paid:charged};'],
  ['refund paid twice', 'if(q.refund>0){ps.addMoney(q.refund);', 'if(q.refund>0){ps.addMoney(q.refund*2);'],
  ['no check for a gun already held', "if(held(i).indexOf(id)>=0)return done(r,'already-held');", ''],
  ['binding not swapped while open', 'if(open){const d=w.PurchaseButton.OnPressed;', 'if(false){const d=w.PurchaseButton.OnPressed;'],
  ['check text wrong', "const CHECK=STEP+':'+VERSION+':installed';", "const CHECK=STEP+':'+VERSION+':install';"],
  ['money exactly the price refused', 'price<=money+refund}', 'price<money+refund}'],
  ['refund not counted toward the price', 'price<=money+refund}', 'price<=money}'],
  ['first selection not the body in control', 'S.selected=Math.max(0,controlIndex());', 'S.selected=2;'],
  ['OWNED pooled over all bodies', 'owned=held(i).indexOf(id)>=0,q=quote(c,i);', 'owned=[0,1,2].some(b=>held(b).indexOf(id)>=0),q=quote(c,i);'],
  ['third panel not taken out', 'if(P.inRow)S.row.RemoveChild(w);', 'if(false)S.row.RemoveChild(w);'],
  ['cell handler not deleted at remove', 'if(w.handlePurchasePressed===c.ours.press)delete w.handlePurchasePressed;', ''],
  ['two bodies not inert by its own reason', 'if(states.length===2)return inert(', 'if(false)return inert('],
  ['another screen on top not refused', 'if(usable(top)&&top!==menu)return inert(', 'if(false)return inert('],
  ['roles not restored', 'finally{actors.forEach((a,n)=>{try{a.Role=roles[n];}catch(x){}});}', 'finally{}'],
  ['gun given to the wrong body', 'const pawn=read(()=>st.getPawn()),pawns=', 'const pawn=read(()=>states[(i+1)%3].getPawn()),pawns='],
  ['first slot not put back', "if(P.slot0)step(NAMES[i]+' slot'", "if(false)step(NAMES[i]+' slot'"],
  ['unselected bars not dimmed', 'const DIM_ALPHA=0.35;', 'const DIM_ALPHA=1;'],
  ['binding put back while the menu is closed', 'if(openNow&&(c.swapped||!S.open))', 'if(c.swapped||!S.open)'],
  ['the relative price charged', 'const price=read(()=>econ.GetPriceForShopItem(item,undefined));', 'const price=read(()=>econ.OnRequestShopPrice(ps,item));'],
  ['installed again on the same menu', 'if(previous.menu===menu&&previous.world===world', 'if(false&&previous.menu===menu&&previous.world===world'],
  ['a gun given by a throwing factory is free', "if(!usable(given)||idOfWeapon(given)!==id)given=itemsIn(i,1).concat(itemsIn(i,2)).find(it=>idOfWeapon(it)===id)||null;", ''],
  ['a collapsed border made visible', 'if(b.v0===0||b.v0===3||b.v0===4){', 'if(true){'],
  ['buying step not checked at install', "if(!buyingReady())return inert('our buying step", "if(false)return inert('our buying step"],
  ['the game\'s gates not asked', '&&read(()=>econ.MeetsPurchaseRequirements(ps,item))===true;', ';'],
  ['opened-and-closed menu not refused', "if(!open&&cells.some(c=>usable(read(()=>c.w.PlayerState))))", 'if(false)'],
  ['right click left to the game', 'w.handleRefundPressed=c.ours.refund;', ''],
  ['third panel does not follow the tab', 'try{paint(i);if(i===0&&S.panels[2])paint(2);}', 'try{paint(i);}'],
  ['name without YOU', 'LABELS[i]+(ctl?YOU_SUFFIX:\'\')', 'LABELS[i]'],
  ['stale binding not handed to the game', 'if(!S.active)return c.proto.press.call(c.w);', 'if(!S.active)return;'],
  ['third panel autorun not disposed at remove', "step('third panel autorun',()=>{w.CleanupDisposers();return true;});", ''],
  ['press word buys without the button', 'try{c.w.PurchaseButton.OnPressed.Broadcast();sent=true;}', 'try{press(c,\'word\');sent=true;}'],
  ['press word says reached without counting', 'const reached=S.counts.presses>n0;', 'const reached=true;'],
  ['click word selects without the delegate', 'try{answer=b.m.OnMouseButtonDownEvent.Execute(geo,ev);sent=true;}', 'try{answer=select(i,\'click\');sent=true;}'],
  ['click word not taken', "||/^click-(alpha|beta|omega)$/.test(raw)", ''],
  ['a border reported bound after remove', 'b.m.OnMouseButtonDownEvent.Unbind();b.bound=false;return true;', 'b.m.OnMouseButtonDownEvent.Unbind();return true;']
];

// ---------- run
let passed = 0, failed = 0;
const base = suite(STEP);
for (const [name, good] of base) { if (good) passed++; else { failed++; console.log('FAIL ' + name); } }
let caught = 0;
for (const [what, from, to] of FAULTS) {
  const at = STEP.split(from).length - 1;
  if (at !== 1) { console.log('FAULT TEXT NOT FOUND ONCE (' + at + '): ' + what); continue; }
  const src = STEP.replace(from, to);
  let res;
  try { res = suite(src); } catch (e) { res = [['threw: ' + String(e).slice(0, 80), false]]; }
  const bad = res.filter(x => !x[1]).map(x => x[0]);
  if (bad.length) caught++; else console.log('FAULT NOT CAUGHT: ' + what);
}
console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exitCode = failed === 0 && caught === FAULTS.length ? 0 : 1;
