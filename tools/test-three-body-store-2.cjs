// Offline test of mod/candidate/three-body-store-2.js (the store step, version 2, round 4: the fix after session
// store3), in the style of tools/test-three-body-store.cjs: the real step is run in a stand-in of the engine objects it
// touches. Defaults are store2's and store3's measurements (logs/store2-readings.txt, logs/store3-readings.txt): three
// bodies, alpha in control, each with weapon_pistol_semiauto in slot 2 and no primary gun; money 9,000; the freeform
// menu with two body panels of one class (display types -1 and 1, visibility 3) in a HorizontalBox, the first slot Auto
// (size [0,1], h-align 0) and the second Fill 1 (h-align 3); sixteen primary cells with the ids store2 read (cell 9
// empty) and four sidearm cells (Item3 weapon_pistol_suppressed as store1 read it; the others stand-in ids); prices of
// the game's freeform table (shipping-bundle.js 43364-43385).
// What the stand-in refuses as the engine does (MEASURED in the game):
//   - a two-argument delegate Add whose function is not one of the object's class methods throws the engine's own
//     message (store3, reply 11: "TMulticastDelegate.Add: Closures inherit 'this' and do not support binding; use the
//     1-param version of .Add"). The rule is native; the stand-in takes the strictest reading (only a function found
//     on the object's prototype chain is accepted, an own property never), and the same for a two-argument Remove;
//   - GetControlRotation on the player controller throws "function is not defined on type" (matchplay1);
//   - a struct read from a slot (Size, Padding) is the live struct: a later SetSize writes into the object read before
//     (store3: the first slot read, then set, then written back stayed [1,1]; the game writes slot.Size fields in place,
//     116368-116369).
// The game's parts are modelled from the bundle lines the step cites: a cell's Construct sets PlayerState and binds
// PurchaseButton.OnPressed by Add(this, this.handlePurchasePressed), its Destruct removes it by the same form (117978-
// 117991); its handlePurchasePressed runs the pair flow (122459-122463, counted as 'pair-flow'); the menu opens by
// constructing its children, then setting the cells' data, then PlayerStatusBody1.SetPlayerState and
// PlayerStatusBody2.SetPlayerState (116990-117070); a panel's SetPlayerState writes the teammate colour and starts an
// autorun that writes the name ('You'/'Spectre'), the icons, the armor and calls this.ShowInventoryWeapons (121388-
// 121450); its Destruct clears RequestedPlayerState (121377-121380) and the autoruns are disposed (9517-9521). Option
// freshWrapper makes the game's code see the widgets through other script objects (own functions not seen), to show
// the step failing safe if the engine's wrappers were not the same objects. The stand-in is ours: it shows the step's
// own logic, not what the engine's native code or its layout does.
// Section V runs VERSION 1 (mod/candidate/three-body-store.js) in this stand-in: it must fail where the game failed.
// After the checks against version 2, the same checks run against copies with a fault put in on purpose; each must make
// at least one check fail. Run: node tools/test-three-body-store-2.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-store-2.js'), 'utf8');
const STEP1 = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-store.js'), 'utf8');
const CHECK_TEXT = '"check":"three-body-store:2:installed"';
const MAX_REPLY = 6900;
const CLOSURE = "TMulticastDelegate.Add: Closures inherit 'this' and do not support binding; use the 1-param version of .Add";

const PRIMARY_IDS = ['weapon_shotgun_heavy', 'weapon_smg_rapidfire', 'weapon_ar_semiauto', 'weapon_ar_suppressed', 'weapon_smg_tactical', 'weapon_mg_highcal',
  'weapon_mg_rapidfire', 'weapon_ar_heavy', null, 'weapon_ar_burst', 'weapon_shotgun_auto', 'weapon_ar_tactical', 'weapon_sniper_semiauto', 'weapon_smg_suppressed',
  'weapon_ar_standard', 'weapon_sniper_boltaction'];
const SIDEARM_IDS = ['weapon_pistol_semiauto', 'weapon_pistol_auto', 'weapon_pistol_suppressed', 'weapon_pistol_highcal'];
const PRICE = { weapon_pistol_semiauto: 0, weapon_pistol_auto: 200, weapon_pistol_highcal: 500, weapon_pistol_suppressed: 200, weapon_shotgun_auto: 1100,
  weapon_shotgun_heavy: 500, weapon_smg_tactical: 500, weapon_smg_suppressed: 900, weapon_smg_rapidfire: 800, weapon_ar_standard: 1200, weapon_ar_semiauto: 1300,
  weapon_ar_burst: 800, weapon_ar_suppressed: 2400, weapon_ar_tactical: 2200, weapon_ar_heavy: 2400, weapon_mg_highcal: 1100, weapon_mg_rapidfire: 1700,
  weapon_sniper_semiauto: 700, weapon_sniper_boltaction: 5000 };

// ---------- the stand-in
function world(opt) {
  opt = opt || {};
  const g = { log: [], opt, money: opt.money === undefined ? 9000 : opt.money, autoruns: [], pairFlow: 0, pairRefund: 0, cache: [], sounds: 0, top: null,
    constructErrors: [], destructErrors: [], twoArg: [], oneArgAdds: 0, twoArgRemoves: 0, pendingMoney: [] };
  const L = (on, m, a) => g.log.push({ on, m, a: a || [] });
  class FLinearColor { constructor() { this.R = 0; this.G = 0; this.B = 0; this.A = 1; } }
  class FSlateColor { constructor() { this.SpecifiedColor = null; } }
  class FEventReply {}
  class FSlateChildSize { constructor() { this.SizeRule = 1; this.Value = 1; } }
  class FMargin { constructor() { this.Left = 0; this.Top = 0; this.Right = 0; this.Bottom = 0; } }
  class FGeometry {}
  class FPointerEvent {}
  const text = s => ({ s: String(s), ToString() { return this.s; } });
  const col = (r, gg, b, a) => { const c = new FLinearColor(); c.R = r; c.G = gg; c.B = b; c.A = a; return c; };
  // the engine object behind a script object (a fresh wrapper of option freshWrapper answers its target)
  const uobj = o => (o && o.__target) || o;
  // own functions are not seen through a fresh wrapper; everything else passes through
  const strip = w => new Proxy(w, { get(t, k) { if (k === '__target') return t; const d = Object.getOwnPropertyDescriptor(t, k); if (d && typeof d.value === 'function') return Object.getPrototypeOf(t)[k]; return t[k]; },
    set(t, k, v) { t[k] = v; return true; } });
  const view = w => (opt.freshWrapper ? strip(w) : w);
  const classMethod = (o, f) => { if (typeof f !== 'function') return false; for (let p = Object.getPrototypeOf(o); p; p = Object.getPrototypeOf(p)) { for (const k of Object.getOwnPropertyNames(p)) { const d = Object.getOwnPropertyDescriptor(p, k); if (d && d.value === f) return true; } } return false; };
  // the multicast delegate (TMulticastDelegate): two-argument forms only with a class method of the object
  const multicast = name => ({ binds: [], name,
    Add(o, f) {
      if (arguments.length >= 2) {
        g.twoArg.push(['Add', name, classMethod(o, f)]);
        if (!classMethod(o, f)) throw new SyntaxError(CLOSURE);
        if (opt.twoArgAddThrows) throw Error('stand-in: two-argument Add refused');
        this.binds.push({ o: uobj(o), f }); return;
      }
      if (typeof o !== 'function') throw TypeError('TMulticastDelegate.Add: not a function');
      g.oneArgAdds++;
      if (opt.oneArgAddThrowsAt && g.oneArgAdds === opt.oneArgAddThrowsAt) throw Error('stand-in: one-argument Add refused');
      if (opt.oneArgAddUnknown) throw Error('stand-in: Add with one argument is not known');
      this.binds.push({ o: null, f: o });
    },
    Remove(o, f) {
      if (arguments.length >= 2) {
        g.twoArg.push(['Remove', name, classMethod(o, f)]);
        if (!classMethod(o, f)) throw new SyntaxError(CLOSURE.replace('.Add:', '.Remove:'));
        g.twoArgRemoves++;
        if (opt.twoArgRemoveThrowsAt && g.twoArgRemoves === opt.twoArgRemoveThrowsAt) throw Error('stand-in: two-argument Remove refused');
        const i = this.binds.findIndex(b => b.o === uobj(o) && b.f === f);
        if (i < 0) { if (opt.absentRemoveThrows) throw Error('stand-in: nothing bound to remove'); return; }
        this.binds.splice(i, 1); return;
      }
      if (opt.oneArgRemoveThrows) throw Error('stand-in: one-argument Remove refused');
      const i = this.binds.findIndex(b => b.o === null && b.f === o);
      if (i < 0) { if (opt.absentRemoveThrows) throw Error('stand-in: nothing bound to remove'); return; }
      this.binds.splice(i, 1);
    },
    Broadcast(...a) { for (const b of this.binds.slice()) { if (b.o) b.f.apply(b.o, a); else b.f(...a); } },
    IsBound() { return this.binds.length > 0; } });
  const textW = (name, s) => ({ __name: name, t: text(s), SetText(t) { L(name, 'SetText', [t]); this.t = t; }, GetText() { return this.t; }, SetColorAndOpacity(c) { this.colour = c; } });
  const single = name => { const d = { fn: null, Bind(f) { L(name, 'Bind', []); if (opt.bindThrows) throw Error('stand-in: Bind refused'); this.fn = f; }, Unbind() { L(name, 'Unbind', []); if (opt.unbindThrows) throw Error('stand-in: Unbind refused'); if (!opt.unbindSilent) this.fn = null; },
    Execute(a, b) { L(name, 'Execute', []); if (opt.executeThrows) throw Error('stand-in: Execute not callable'); if (!this.fn) throw Error('stand-in: unbound delegate executed'); return this.fn(a, b); } };
    if (!opt.noIsBound) d.IsBound = function () { return !!this.fn; }; return d; };
  const border = (name, vis) => ({ __name: name, BrushColor: col(0.2, 0.2, 0.2, 1), vis: vis === undefined ? 4 : vis,
    SetBrushColor(c) { L(name, 'SetBrushColor', [c]); this.BrushColor = c; }, GetVisibility() { return this.vis; }, SetVisibility(v) { L(name, 'SetVisibility', [v]); this.vis = v; },
    OnMouseButtonDownEvent: single(name) });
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
  const money = () => g.money;
  const ps = { __name: 'ps', AvatarStates: states, PlayerId: 7, getAvatarPawns: () => pawns.slice(), GetSpendableAmountMoney: money,
    addMoney(m) { L('ps', 'addMoney', [m]); if (opt.addMoneyThrows) throw Error('stand-in: addMoney refused'); if (opt.moneyDelayed) g.pendingMoney.push(m); else g.money += m; } };
  const pc = { __name: 'pc', PlayerState: ps, Role: 1, K2_GetPawn: () => pawns[control], toString: () => '[object ' + (opt.controllerText || 'ShootingRangeController_C_0') + ']',
    GetControlRotation() { throw new TypeError('function is not defined on type'); } };
  const gs = { GetMaxAvatarsPerPlayer: () => nBodies };
  const avatarStores = new Map(states.map((s, b) => [b + 1, { avatarId: b + 1, armor: 0, owner: s }]));
  const row0 = { avatarStates: avatarStores, primaryAvatar: avatarStores.get(1), get secondaryAvatar() { return avatarStores.get(2); }, get activeAvatar() { return avatarStores.get(control + 1); } };
  const TEAM = () => col(0, 1, 0, 1);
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
      if (!p) return;
      if (opt.setPlayerStateThrows && /^body-1/.test(this.__name)) throw Error('assert: the game\'s SetPlayerState');
      if (p === this.RequestedPlayerState) return;
      this.RequestedPlayerState = p;
      for (const m of [this.PlayerColorGradient, this.PlayerColorBand, this.PlayerColorNotch, this.PlayerColorNameBorder]) if (m) m.SetBrushColor(TEAM());
      this.Autorun(() => {
        if (opt.ownerAsserts && this.made) throw Error('assert: no owning player');
        const disp = this.BodyDisplayType === 1 ? row0.secondaryAvatar : row0.primaryAvatar;
        this.ArmorAmount.SetPercent(0); this.ArmorTextLeft.SetText(text('0'));
        this.PlacePrimaryActiveStatusIcon.SetColorAndOpacity(TEAM()); this.PlaceSecondaryActiveStatusIcon.SetColorAndOpacity(TEAM());
        this.BodyNameTextBorder.SetBrushColor(TEAM());
        const active = disp === row0.activeAvatar;
        this.BodyNameText.SetText(text(active ? 'You' : 'Spectre'));
        this.PlacePrimaryActiveStatusIcon.SetVisibility(active ? 0 : 2); this.PlaceSecondaryActiveStatusIcon.SetVisibility(active ? 2 : 0);
        this.ShowInventoryWeapons(row0);
      });
    },
    Destruct() { this.RequestedPlayerState = null; g.autoruns = g.autoruns.filter(x => uobj(x.w) !== uobj(this)); },
    Autorun(fn) { const a = { w: this, fn }; g.autoruns.push(a); try { fn(); } catch (e) { L(this.__name, 'mobx-error', [String(e)]); } return () => { g.autoruns = g.autoruns.filter(x => x !== a); }; },
    CleanupDisposers() { L(this.__name, 'CleanupDisposers', []); g.autoruns = g.autoruns.filter(x => uobj(x.w) !== uobj(this)); },
    GetVisibility() { return this.vis; }, SetVisibility(v) { L(this.__name, 'SetVisibility', [v]); this.vis = v; },
    GetParent() { return g.parentOf.get(uobj(this)) || null; }, GetClass() { return PanelClass; }
  };
  g.parentOf = new Map();
  const makePanel = (name, type, made) => {
    const w = Object.create(panelProto);
    Object.assign(w, { __name: name, made, BodyDisplayType: type, bIsPrimary: true, vis: 3, RequestedPlayerState: null,
      BodyNameText: textW(name + '-name', made ? 'WEAPON NAME' : 'Name'), WeaponNameText: textW(name + '-weapon', 'Weapon Name'), WeaponTypeText: textW(name + '-type', 'WEAPON TYPE'),
      ArmorTextLeft: textW(name + '-armor', '50'), ArmorAmount: { Percent: 1, SetPercent(p) { this.Percent = p; } }, WeaponIcon: image(name + '-wi', 0), AmmoIcon: image(name + '-ai', 0),
      WeaponPending: image(name + '-wp', 1), WeaponOwnershipState: { SetActiveWidgetIndex(i) { this.i = i; } },
      PlayerColorBand: border(name + '-band', 4), BodyNameTextBorder: border(name + '-name-border', 4), PlayerColorGradient: border(name + '-gradient', 1), PlayerColorNotch: null,
      PlayerColorNameBorder: null,
      PlacePrimaryActiveStatusIcon: image(name + '-p1', 0), PlaceSecondaryActiveStatusIcon: image(name + '-p2', 0), NoArmorBrushColor: col(1, 0, 0, 1), DefaultArmorBrushColor: col(1, 1, 1, 1) });
    return w;
  };
  const PanelClass = function (outer) { L('panel-class', 'new', [outer && outer.__name]); return makePanel('made-panel', 0, true); };
  // the row and its slots: Size and Padding read are the live structs
  const hslot = (size, ha, pad) => {
    const s = { isHSlot: true, _size: { SizeRule: size.SizeRule, Value: size.Value }, _pad: Object.assign({ Left: 0, Top: 0, Right: 0, Bottom: 0 }, pad || {}), HorizontalAlignment: ha || 0,
      get Size() { return this._size; }, get Padding() { return this._pad; },
      SetPadding(p) { this._pad.Left = p.Left; this._pad.Top = p.Top; this._pad.Right = p.Right; this._pad.Bottom = p.Bottom; },
      SetSize(z) { if (opt.setSizeThrows && this === g.firstSlot && !g.sizeRefused) { g.sizeRefused = true; throw Error('stand-in: SetSize refused once'); } if (opt.sizeStuck && this === g.firstSlot && g.sizeSet) return; if (this === g.firstSlot) g.sizeSet = true; this._size.SizeRule = z.SizeRule; this._size.Value = z.Value; },
      SetHorizontalAlignment(h) { this.HorizontalAlignment = h; } };
    return s;
  };
  const rowProto = { GetClass() { return { path: '/Script/UMG.HorizontalBox' }; },
    GetChildrenCount() { return this.kids.length; }, GetChildAt(i) { return this.kids[i] || null; }, GetChildIndex(w) { return this.kids.indexOf(w); },
    AddChildToHorizontalBox(w) { L('row', 'AddChildToHorizontalBox', []); if (opt.addThrows) throw Error('stand-in: add refused'); this.kids.push(w); g.parentOf.set(w, this); w.Slot = hslot({ SizeRule: 0, Value: 1 }, 0, { Left: 9 }); return w.Slot; },
    RemoveChild(w) { L('row', 'RemoveChild', []); if (opt.removeChildThrows) throw Error('stand-in: RemoveChild refused'); if (opt.removeChildSilent) return false; const i = this.kids.indexOf(w); if (i < 0) return false; this.kids.splice(i, 1); g.parentOf.delete(w); return true; } };
  const makeRow = (p1, p2) => { const r = Object.create(rowProto); r.__name = 'row'; r.kids = [p1, p2]; g.parentOf.set(p1, r); g.parentOf.set(p2, r); return r; };
  // the gun cells
  const pooled = id => states.some(s => [1, 2].some(k => s.inv[k].some(it => it.getWeaponId() === id)));
  const cellProto = {
    handlePurchasePressed() { if (!this.bCanPurchase && !this.bIsSharedInventory) return; L(this.__name, 'pair-flow', []); g.pairFlow++; },
    handleRefundPressed() { L(this.__name, 'pair-refund', []); g.pairRefund++; },
    updatePurchaseState() { if (!this.WeaponId) throw Error('assert: no weapon state'); this.setIsOwned(pooled(this.WeaponId), true); this.bCanPurchase = g.money >= this.ItemActualCost; this.updateCanPurchaseState(); this.updateOtherVisualState(); },
    updateOtherVisualState() { const o = pooled(this.WeaponId); this.OwnedOverlay.SetVisibility(o ? 4 : 1); this.gameVisual = (this.gameVisual || 0) + 1; },
    setIsOwned(o) { this.bIsOwned = o; this.updatePriceDisplay(); this.updateCanPurchaseState(); },
    setPrice(p, o) { this.ItemActualCost = p; this.ItemOriginalCost = o; this.updatePriceDisplay(); },
    updatePriceDisplay() { this.PriceText.SetText(text(this.bIsOwned ? 'Owned' : '$' + this.ItemActualCost)); },
    updateCanPurchaseState() { this.opacity = (this.bCanPurchase || this.bIsOwned) ? 1 : 0.2; },
    Construct() { this.PlayerState = ps; this.PurchaseButton.OnPressed.Add(this, this.handlePurchasePressed); },
    setButtonData() { if (!this.PlayerState) throw Error('assert: PlayerState'); if (this._id) { this.WeaponId = this._id; this.ShopItem = this._item; this.setPrice(opt.relativeFree ? 0 : PRICE[this._id], PRICE[this._id]); }
      this.Autorun(() => { if (this.WeaponId) this.updatePurchaseState(); }); },
    Destruct() { this.PurchaseButton.OnPressed.Remove(this, this.handlePurchasePressed); g.autoruns = g.autoruns.filter(x => uobj(x.w) !== uobj(this)); },
    Autorun: panelProto.Autorun
  };
  const vis = (name, v) => ({ __name: name, vis: v, SetVisibility(x) { this.vis = x; }, GetVisibility() { return this.vis; } });
  const makeCell = (label, id, item) => {
    const w = Object.create(cellProto);
    Object.assign(w, { __name: label, PlayerState: null, _id: id || undefined, _item: item, WeaponId: undefined, ShopItem: undefined, ItemActualCost: 0, ItemOriginalCost: 0,
      bIsOwned: false, bCanPurchase: false, bIsSharedInventory: false, PurchaseButton: { OnPressed: multicast(label + '-pressed') }, OwnedOverlay: vis(label + '-owned', 1), OwnedBorders: vis(label + '-owned-borders', 1),
      WeaponNameTextHoveredBorder: border(label + '-hb', 1), BGHighlight: border(label + '-bg', 1), PriceText: textW(label + '-price', ''), OwnedBrushColor: col(0, 1, 0, 1), DefaultBrushColor: col(1, 1, 1, 1) });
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
  const newPanels = suffix => { const p1 = makePanel('body-1' + suffix, -1, false), p2 = makePanel('body-2' + suffix, 1, false); p1.Slot = hslot({ SizeRule: 0, Value: 1 }, 0); p2.Slot = hslot({ SizeRule: 1, Value: 1 }, 3); return [p1, p2]; };
  let [b1, b2] = newPanels('');
  let row = makeRow(b1, b2);
  g.firstSlot = b1.Slot;
  let cur = buildCells();
  const makeMenu = (p1, p2) => ({ __name: 'buy-menu', isFreeformMenu: () => opt.freeform !== false, PlayerStatusBody1: p1, PlayerStatusBody2: p2, PrimaryWeaponGridWidget: cur.grid, SecondaryWeaponGridWidget: cur.side });
  let menu = makeMenu(b1, b2);
  const otherScreen = { __name: 'sponsor-menu' };
  const layer = { GetTopScreen: () => g.top, IsScreenLoading: () => !!opt.loading };
  const hud = { Features: { bIsPractice: opt.practice !== false }, get BuyMenu() { return menu; }, getInGameMenuContainer: () => ({ MainLayer: layer }) };
  // the game's opening of the menu: the children constructed, the cells' data set, then the two panels' SetPlayerState
  // called by the menu's Construct as plain script calls (116990-117070); a throw of a child's Construct is recorded.
  g.openMenu = () => {
    g.top = menu;
    for (const c of cur.cells) { try { view(c).Construct(); } catch (e) { g.constructErrors.push(c.__name + ': ' + String(e)); } }
    for (const c of cur.cells) { try { view(c).setButtonData(); } catch (e) { g.constructErrors.push(c.__name + ' data: ' + String(e)); } }
    try { view(menu.PlayerStatusBody1).SetPlayerState(ps); view(menu.PlayerStatusBody2).SetPlayerState(ps); } catch (e) { g.constructErrors.push('menu: ' + String(e)); }
  };
  g.closeMenu = () => {
    g.top = null;
    for (const c of cur.cells) { try { view(c).Destruct(); } catch (e) { g.destructErrors.push(c.__name + ': ' + String(e)); } }
    for (const w of row.kids) { try { (w.Destruct || panelProto.Destruct).call(w); } catch (e) { g.destructErrors.push(w.__name + ': ' + String(e)); } }
  };
  g.tabSidearm = p => { menu.PlayerStatusBody1.setIsPrimary(!p); menu.PlayerStatusBody2.setIsPrimary(!p); };
  g.tick = () => { for (const m of g.pendingMoney.splice(0)) g.money += m; for (const a of g.autoruns.slice()) { try { a.fn(); } catch (e) { L(a.w.__name, 'mobx-error', [String(e)]); } } };
  g.click = c => c.PurchaseButton.OnPressed.Broadcast();
  g.rightClick = c => c.handleRefundPressed();
  g.panelClick = (w, which) => { const m = which === 'name' ? w.BodyNameTextBorder : w.PlayerColorBand; return m.OnMouseButtonDownEvent.fn ? m.OnMouseButtonDownEvent.fn({}, {}) : 'not-bound'; };
  g.newMenu = () => { [b1, b2] = newPanels('b'); const r2 = makeRow(b1, b2); g.row2 = r2; row = r2; cur = buildCells(); menu = makeMenu(b1, b2); Object.assign(g, { b1, b2, row: r2, cells: cur.cells, grid: cur.grid, side: cur.side }); return menu; };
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
    GetPriceForShopItem(item) { const k = item.Weapons[item.SplitPairItemIndex]; return k ? PRICE[k.id] : 9000; },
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
    FLinearColor, FSlateColor, FEventReply, FSlateChildSize, FMargin, FText: { AsInvariant: s => text(s), AsNumber: n => text(String(n)) },
    LibWidget: { Handled: () => 'handled', Unhandled: () => 'unhandled' },
    LibTagData: { GetBuyMenuDisplayIcon: () => 'icon', GetDisplayTypeIcon: () => 'type-icon', GetDisplayName: t => text('tag:' + t.TagName), GetDisplayType: () => text('tag-type') },
    LibAudio: { playSoundToViewer: (s, p) => { L('audio', 'playSoundToViewer', [s]); g.sounds++; } },
    Date, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp, isFinite, SyntaxError, TypeError
  };
  if (!opt.noEventCtors) { ctx.FGeometry = FGeometry; ctx.FPointerEvent = FPointerEvent; }
  ctx.global = ctx;
  ctx.debug = { _ShopEconomy: econ, MobXStore: { local: { localPlayerStateStore: row0 } } };
  ctx.localBuying = g.buying;
  if (opt.merged) ctx.Merged = {};
  vm.createContext(ctx);
  if (opt.otherOnTop) g.top = otherScreen;
  Object.assign(g, { ctx, pc, ps, states, pawns, b1, b2, row, cells: cur.cells, grid: cur.grid, side: cur.side, econ, menuOf: () => menu, NAMES, col, classMethod });
  return g;
}
function run(g, src, word) {
  g.ctx.scriptStageWord = word === undefined ? '' : word;
  const s = vm.runInContext(src, g.ctx, { filename: 'three-body-store-2.js' });
  let o = null; try { o = JSON.parse(s); } catch (e) { o = { unparsed: String(s).slice(0, 200) }; }
  return { s, o };
}
const cellById = (g, id) => g.cells.find(c => c._id === id);
const own = (o, k) => !!Object.getOwnPropertyDescriptor(o, k);
const near = (a, b) => Math.abs(a - b) < 1e-6;
const gameOnly = c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0].o === c && c.PurchaseButton.OnPressed.binds[0].f === Object.getPrototypeOf(c).handlePurchasePressed;
const oursOnly = c => c.PurchaseButton.OnPressed.binds.length === 1 && c.PurchaseButton.OnPressed.binds[0].o === null;
const slotOf = w => [w.Slot.Size.SizeRule, w.Slot.Size.Value, w.Slot.HorizontalAlignment, w.Slot.Padding.Left];
const twoArgClean = g => g.twoArg.every(x => x[2] === true);

// ---------- the checks
function suite(src) {
  const res = [];
  const ok = (name, cond) => res.push([name, !!cond]);
  const replies = [];
  const R = (g, w) => { const r = run(g, src, w); replies.push(r.s); return r; };

  // A. the order of real use: the tries, the install before the first opening, then the game's own opening
  let g = world();
  let r = R(g, 'try-wrapper');
  ok('A1 try-wrapper: the same objects, the marker seen and gone', r.o.tried && r.o.tried.ok === true && r.o['left-behind'].length === 0 && !own(g.b1, 'threeBodyStoreMark'));
  r = R(g, 'try-delegate');
  const t = r.o.tried || {};
  ok('A2 try-delegate: Add, broadcast 1, Remove, broadcast still 1, IsBound read', t.ok === true && t['broadcast-1'] === 1 && t['broadcast-2'] === 1 && t['bound-before'] === false &&
    t['bound-after-add'] === true && t['bound-after-remove'] === false && t['remove-absent-game-form'] === true && t['broadcast-3'] === 1 && r.o['left-behind'].length === 0 &&
    t['add-game-form'] === true && t['bound-after-game-add'] === true && t['broadcast-4'] === 1 && t['remove-game-form'] === true && t['bound-after-game-remove'] === false && t.calls === 1);
  ok('A3 try-delegate: the first cell\'s button empty afterwards, its game binding never added', g.cells[0].PurchaseButton.OnPressed.binds.length === 0 && g.pairFlow === 0);
  r = R(g, 'try-click');
  ok('A4 try-click: bound, executed (1 call), unbound, nothing left', r.o.tried && r.o.tried.ok === true && r.o.tried.calls === 1 && r.o.tried['bound-after-unbind'] === false && !g.b1.PlayerColorGradient.OnMouseButtonDownEvent.fn);
  r = R(g, 'try-money');
  ok('A5 try-money: 9000, 8999, 9000, nothing left', r.o.tried && JSON.stringify(r.o.tried.money) === '[9000,8999,9000]' && r.o.tried.ok === true && g.money === 9000);
  r = R(g, 'try-struct');
  ok('A6 try-struct: both structs made and read back; the slot set to its own numbers and read back the same', r.o.tried && r.o.tried.ok === true && r.o.tried['slot-same-write'] === true && JSON.stringify(slotOf(g.b1)) === '[0,1,0,0]' && r.o['left-behind'].length === 0);
  ok('A7 the tries left no word and no record', g.ctx.scriptStageWord === '' && g.ctx.threeBodyStore === undefined);
  r = R(g, 'install');
  ok('A8 install before the first opening: installed, the check text, menu not open', r.o.installed === true && r.s.indexOf(CHECK_TEXT) >= 0 && r.o['menu-open'] === false);
  ok('A9 nothing bound on any cell at install (no swap while closed)', g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 0) && g.oneArgAdds === 1);
  ok('A10 no own handlePurchasePressed on any cell (the game\'s Construct binds that property)', g.cells.every(c => !own(c, 'handlePurchasePressed')));
  ok('A11 the opening hook in place, the third panel in the row, the first slot set (Fill 1, h-align 3)', own(g.b1, 'SetPlayerState') && g.row.kids.length === 3 && JSON.stringify(slotOf(g.b1)) === '[1,1,3,0]');
  ok('A12 the slot before kept as numbers in the reply', r.o['slot-before'] && r.o['slot-before'].rule === 0 && r.o['slot-before'].ha === 0);
  g.openMenu();
  ok('A13 the game\'s own Construct of every cell ran without a refusal', g.constructErrors.length === 0);
  ok('A14 after the opening: each cell bound once, to the step\'s function, by one argument', g.cells.every(oursOnly));
  ok('A15 every two-argument Add or Remove got the cell\'s class method', g.twoArg.length > 0 && twoArgClean(g));
  r = R(g, 'state');
  const st = r.o.state || {};
  ok('A16 state: one opening, one hook, 20 swapped now, the third panel bound by the game', st.openings === 1 && st.hooks === 1 && st.replaced['swapped-now'] === 20 && st.binding === 'game');
  ok('A17 names: ALPHA (YOU), BETA, OMEGA', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA' && g.row.kids[2].BodyNameText.t.s === 'OMEGA');
  ok('A18 bars: alpha full yellow, beta and omega dimmed in their colours', near(g.b1.PlayerColorBand.BrushColor.G, 0.9911) && g.b1.PlayerColorBand.BrushColor.A === 1 && near(g.b2.PlayerColorBand.BrushColor.B, 1) && near(g.b2.PlayerColorBand.BrushColor.A, 0.35) && near(g.row.kids[2].PlayerColorBand.BrushColor.R, 1) && near(g.row.kids[2].PlayerColorBand.BrushColor.A, 0.35));
  ok('A19 the game\'s look of both game panels read at the opening (You / Spectre, the team colour)', st.panels && st.panels[0]['look-name'] === 'You' && st.panels[1]['look-name'] === 'Spectre' && JSON.stringify(st.panels[0]['look-bar']) === '[0,1,0,1]' && st.panels[0].captured === true && st.panels[1].captured === true);
  ok('A20 picking: drawn borders bound, panels 4, a collapsed border left alone', [g.b1, g.b2, g.row.kids[2]].every(w => w.PlayerColorBand.OnMouseButtonDownEvent.fn && w.PlayerColorBand.vis === 0 && w.vis === 4 && w.PlayerColorGradient.vis === 1 && !w.PlayerColorGradient.OnMouseButtonDownEvent.fn));

  // B. picking and buying (as version 1)
  const p3 = g.row.kids[2];
  ok('B1 click on omega\'s panel: handled', g.panelClick(p3) === 'handled');
  const burst = cellById(g, 'weapon_ar_burst');
  g.click(burst);
  ok('B2 a press buys for the selected body (omega), nobody else changed, the pair flow never ran', g.states[2].inv[1][0] && g.states[2].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.states[0].inv[1].length === 0 && g.states[1].inv[1].length === 0 && g.pairFlow === 0);
  ok('B3 money fell by the price, by ps.addMoney; roles restored; the sound', g.money === 9000 - PRICE.weapon_ar_burst && g.log.some(e => e.on === 'ps' && e.m === 'addMoney' && e.a[0] === -PRICE.weapon_ar_burst) && g.pc.Role === 1 && g.pawns.every(p => p.Role === 2) && g.sounds === 1);
  const m1 = g.money;
  g.click(burst);
  ok('B4 the same gun again for omega: nothing', g.money === m1 && g.ctx.threeBodyStore.last.outcome === 'already-held');
  ok('B5 OWNED follows omega', burst.bIsOwned === true && burst.OwnedOverlay.vis === 4);
  r = R(g, 'select-alpha');
  ok('B6 select-alpha: the same cell not owned for alpha', r.o.result.outcome === 'selected' && burst.bIsOwned === false && burst.OwnedOverlay.vis === 1);
  g.click(burst);
  ok('B7 any gun per body: alpha gets the gun omega holds', g.states[0].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.states[2].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.money === m1 - PRICE.weapon_ar_burst);
  R(g, 'select-omega');
  const m2 = g.money;
  r = R(g, 'buy-weapon_smg_rapidfire');
  ok('B8 replace: the old gun\'s price given back once', g.money === m2 - PRICE.weapon_smg_rapidfire + PRICE.weapon_ar_burst && r.o.result.refunded === PRICE.weapon_ar_burst && r.o.result['money-as-expected'] === true);
  const m3 = g.money;
  R(g, 'buy-weapon_sniper_semiauto');
  ok('B9 replace again: only the last sale given back', g.money === m3 - PRICE.weapon_sniper_semiauto + PRICE.weapon_smg_rapidfire);
  R(g, 'select-beta');
  const m4 = g.money;
  r = R(g, 'buy-weapon_pistol_suppressed');
  ok('B10 a sidearm for beta: its pistol replaced, no refund, price 200', g.states[1].inv[2][0].getWeaponId() === 'weapon_pistol_suppressed' && g.money === m4 - 200 && r.o.result.refunded === 0);
  g.click(g.grid.WeaponButton9);
  ok('B11 the empty cell does nothing', g.ctx.threeBodyStore.last.outcome === 'empty-cell' && g.pairFlow === 0);
  g.rightClick(burst);
  ok('B12 a right click does not reach the game\'s pair refund', g.pairRefund === 0 && g.ctx.threeBodyStore.counts['refund-clicks-ignored'] === 1);
  g.tick();
  ok('B13 after the game\'s autoruns: names and per-body OWNED stay', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA' && p3.BodyNameText.t.s === 'OMEGA' && cellById(g, 'weapon_sniper_semiauto').bIsOwned === false);
  g.tabSidearm(true);
  ok('B14 sidearm tab: all three panels show sidearms', p3.bIsPrimary === false && g.b2.shown === 'weapon_pistol_suppressed' && p3.shown === 'weapon_pistol_semiauto');
  g.tabSidearm(false);
  ok('B15 nothing closed the menu, no save call', g.top === g.menuOf() && !g.log.some(e => /Save/.test(e.m)));

  // C. remove with the menu open: everything back, read from the widgets
  const before3 = g.money;
  r = R(g, 'remove');
  ok('C1 remove: removed with the menu open, nothing left behind, the game\'s bindings back', r.o.removed === true && r.o.result['left-behind'].length === 0 && r.o.result['menu-open'] === true && r.o.result['game-bindings-back'] === true);
  ok('C2 every cell bound once to the game\'s handler, the step\'s function gone', g.cells.every(gameOnly));
  ok('C3 the first slot as before, from numbers (Auto, h-align 0)', JSON.stringify(slotOf(g.b1)) === '[0,1,0,0]' && r.o.state.replaced['first-slot-as-before'] === true);
  ok('C4 the row of the two panels only; no own routine left on a cell or a panel', g.row.kids.length === 2 && g.row.kids[0] === g.b1 && g.row.kids[1] === g.b2 && !g.parentOf.has(p3) &&
    g.cells.every(c => !own(c, 'handlePurchasePressed') && !own(c, 'handleRefundPressed') && !own(c, 'updateOtherVisualState')) && !own(g.b1, 'ShowInventoryWeapons') && !own(g.b2, 'ShowInventoryWeapons') && !own(g.b1, 'SetPlayerState'));
  ok('C5 the game\'s look back: You / Spectre, the team colour, icons as the game set them', g.b1.BodyNameText.t.s === 'You' && g.b2.BodyNameText.t.s === 'Spectre' && near(g.b1.PlayerColorBand.BrushColor.G, 1) && near(g.b1.PlayerColorBand.BrushColor.R, 0) &&
    g.b1.PlacePrimaryActiveStatusIcon.vis === 0 && g.b1.PlaceSecondaryActiveStatusIcon.vis === 2 && near(g.b1.PlacePrimaryActiveStatusIcon.ColorAndOpacity.G, 1));
  ok('C6 borders unbound (IsBound false), visibilities as before', [g.b1, g.b2].every(w => !w.PlayerColorBand.OnMouseButtonDownEvent.fn && w.PlayerColorBand.vis === 4 && w.BodyNameTextBorder.vis === 4 && w.vis === 3));
  ok('C7 the state after: nothing of the step stands', r.o.state.active === false && r.o.state.replaced['own-handlers'] === 0 && r.o.state.replaced['swapped-now'] === 0 && r.o.state.replaced['panel-displays'] === 0 &&
    r.o.state.replaced['borders-bound'] === 0 && r.o.state.replaced['third-panel'] === false && r.o.state.replaced['opening-hook'] === false && r.o.state['row-children'] === 2);
  ok('C8 money and guns kept by remove', g.money === before3 && g.states[2].inv[1][0].getWeaponId() === 'weapon_sniper_semiauto');
  g.click(burst);
  ok('C9 after remove a press runs the game\'s pair flow once', g.pairFlow === 1);
  ok('C10 every two-argument call of the session got a class method', twoArgClean(g));

  // D. the second part: installed again with the menu open, one buy by a press, removed
  r = R(g, 'install');
  ok('D1 install with the menu open: installed, swapped now (20), the game\'s look read first', r.o.installed === true && r.o['menu-open'] === true && r.o.state.replaced['swapped-now'] === 20 && r.o.state.panels[1]['look-name'] === 'Spectre');
  ok('D2 each cell bound once to the step\'s function', g.cells.every(oursOnly));
  R(g, 'select-beta');
  r = R(g, 'press-weapon_pistol_auto');
  ok('D3 press-<id>: broadcast, reached, bought for beta', r.o.result.sent === true && r.o.result.reached === true && r.o.result.result.outcome === 'bought' && g.states[1].inv[2][0].getWeaponId() === 'weapon_pistol_auto');
  r = R(g, 'remove');
  ok('D4 remove again: nothing left, the game\'s binding once on every cell', r.o.result['left-behind'].length === 0 && g.cells.every(gameOnly) && JSON.stringify(slotOf(g.b1)) === '[0,1,0,0]' && g.b2.BodyNameText.t.s === 'Spectre');

  // E. closed and opened again while installed; then removed while closed
  g = world(); R(g, 'install'); g.openMenu(); g.closeMenu();
  ok('E1 the owner\'s close: the game\'s Destruct of each cell ran (its Remove found nothing: the default stand-in)', g.destructErrors.length === 0 && g.cells.every(oursOnly));
  g.click(g.cells[0]);
  ok('E2 a press while closed (the step\'s binding still on the button) does nothing', g.pairFlow === 0 && g.money === 9000);
  g.openMenu();
  r = R(g, 'state');
  ok('E3 the second opening: the hook again, each cell bound once to the step\'s function', r.o.state.openings === 2 && g.cells.every(oursOnly) && g.constructErrors.length === 0);
  g.click(cellById(g, 'weapon_ar_burst'));
  ok('E4 a press after reopening buys once for alpha, no pair flow', g.states[0].inv[1][0].getWeaponId() === 'weapon_ar_burst' && g.pairFlow === 0 && g.money === 9000 - PRICE.weapon_ar_burst);
  ok('E5 the reopened panels show the bodies again', g.b1.BodyNameText.t.s === 'ALPHA (YOU)' && g.b2.BodyNameText.t.s === 'BETA' && g.row.kids[2].BodyNameText.t.s === 'OMEGA');
  g.closeMenu();
  r = R(g, 'remove');
  ok('E6 remove while closed: the step\'s binding removed, the game\'s not added (its next Construct does)', r.o.result['game-bindings-back'] === false && g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 0) && r.o.result['left-behind'].length === 0);
  g.openMenu();
  ok('E7 opened after the remove: the game\'s binding once on every cell; a press runs the pair flow once', g.cells.every(gameOnly) && (g.click(g.cells[0]), g.pairFlow === 1));
  // a close the step saw, then an opening without the hook (wrappers not the same): the game's binding is not doubled
  g = world(); g.openMenu(); R(g, 'install'); g.closeMenu(); R(g, 'state'); g.opt.freshWrapper = true; g.openMenu();
  g.click(cellById(g, 'weapon_ar_burst'));
  ok('E8 a reopening the hook missed: the step\'s stale binding does nothing, the game\'s acts once', g.pairFlow === 1 && g.states[0].inv[1].length === 0 && g.money === 9000);
  r = R(g, 'remove');
  ok('E9 remove then: the game\'s binding not added a second time', r.o.result['game-bindings-back'] === false && g.cells.every(gameOnly));

  // F. refusals and inert cases (as version 1; a menu opened before and closed now is no longer refused)
  g = world(); g.openMenu(); g.closeMenu();
  r = R(g, 'install');
  ok('F1 opened before and closed now: installed; the next opening swaps', r.o.installed === true && g.cells.every(c => c.PurchaseButton.OnPressed.binds.length === 0) && (g.openMenu(), g.cells.every(oursOnly)));
  g = world({ bodies: 2 }); r = R(g, 'install');
  ok('F2 two bodies: inert and says why', r.o.installed === false && /two bodies/.test(r.o.why || '') && g.row.kids.length === 2 && r.s.indexOf(CHECK_TEXT) < 0);
  g = world({ otherOnTop: true }); r = R(g, 'install');
  ok('F3 another screen on top: inert', r.o.installed === false && /another screen/.test(r.o.why || ''));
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
  g = world(); g.ctx.scriptStageWord = 'trial-give'; run(g, src, 'trial-give');
  ok('F10 a word not its own is left as it is', g.ctx.scriptStageWord === 'trial-give');
  g = world(); R(g, 'install'); r = R(g, 'try-money');
  ok('F11 a try while installed: refused, nothing done', r.o.refused && /installed/.test(r.o.refused) && !g.log.some(e => e.m === 'addMoney'));
  g = world(); g.openMenu(); r = R(g, 'try-delegate');
  ok('F12 a try with the menu open: refused', r.o.refused && /screen is in the menu layer/.test(r.o.refused) && g.cells.every(gameOnly));
  g = world(); g.openMenu(); g.closeMenu(); r = R(g, 'try-delegate');
  ok('F13 try-delegate on a cell constructed before: refused, nothing bound', r.o.refused && /constructed before/.test(r.o.refused) && g.cells[0].PurchaseButton.OnPressed.binds.length === 0);

  // G. installing again: once per menu instance; a new instance replaces the old record
  g = world(); g.openMenu(); R(g, 'install');
  r = R(g, 'install');
  ok('G1 same menu: already installed, no fourth panel', r.o['already-installed'] === true && r.s.indexOf(CHECK_TEXT) >= 0 && g.row.kids.length === 3);
  const oldRow = g.row, oldCells = g.cells;
  g.newMenu(); g.openMenu();
  r = R(g, 'install');
  ok('G2 new menu: the old row back to two, the new row three, the new cells swapped', oldRow.kids.length === 2 && g.row2.kids.length === 3 && r.o.installed === true && !!r.o['removed-earlier'] && g.cells.every(oursOnly) && oldCells.every(c => c.PurchaseButton.OnPressed.binds.every(b => b.o !== null)));

  // H. money edges (as version 1)
  g = world({ money: PRICE.weapon_ar_burst }); g.openMenu(); R(g, 'install');
  r = R(g, 'buy-weapon_ar_burst');
  ok('H1 money exactly the price: bought, money 0', r.o.result.outcome === 'bought' && g.money === 0);
  r = R(g, 'buy-weapon_pistol_auto');
  ok('H2 then no money: refused, nothing given', r.o.result.outcome === 'cannot-afford' && g.money === 0 && g.states[0].inv[2][0].getWeaponId() === 'weapon_pistol_semiauto');
  g = world({ money: 500 }); g.openMenu(); R(g, 'install'); g.money = PRICE.weapon_ar_burst; R(g, 'buy-weapon_ar_burst');
  g.money = PRICE.weapon_ar_heavy - PRICE.weapon_ar_burst;
  r = R(g, 'buy-weapon_ar_heavy');
  ok('H3 the refund counts toward the price (as the game, 43447 before 43452)', r.o.result.outcome === 'bought' && g.money === 0);
  g = world({ gatesOff: true }); g.openMenu(); R(g, 'install'); r = R(g, 'buy-weapon_ar_burst');
  ok('H4 the game\'s gates refuse: nothing', r.o.result.outcome === 'game-gates-refuse' && g.money === 9000);
  g = world({ factoryThrows: true }); g.openMenu(); R(g, 'install'); r = R(g, 'buy-weapon_ar_burst');
  ok('H5 the factory refuses: no money taken, roles restored', r.o.result.outcome === 'give-failed' && g.money === 9000 && g.pc.Role === 1 && g.pawns.every(p => p.Role === 2));
  g = world({ factoryThrowsAfter: true }); g.openMenu(); R(g, 'install'); r = R(g, 'buy-weapon_ar_burst');
  ok('H6 the factory throws after the gun is in: the gun is paid', r.o.result.outcome === 'bought' && g.money === 9000 - PRICE.weapon_ar_burst);
  g = world({ relativeFree: true }); g.openMenu(); R(g, 'install'); R(g, 'buy-weapon_ar_burst');
  ok('H7 the price charged is the gun\'s own price, and shown', g.money === 9000 - PRICE.weapon_ar_burst && cellById(g, 'weapon_ar_heavy').PriceText.t.s === '$' + PRICE.weapon_ar_heavy);

  // I. the third panel's binding fails: an autorun of ours; the weapon display fails: the setters
  g = world({ ownerAsserts: true }); g.openMenu(); r = R(g, 'install');
  ok('I1 the game\'s binding did not reach the display: own autorun', r.o.binding === 'own-autorun' && g.row.kids[2].BodyNameText.t.s === 'OMEGA');
  g = world({ updThrows: true }); g.openMenu(); R(g, 'install'); R(g, 'select-omega'); R(g, 'buy-weapon_ar_burst');
  ok('I2 the game\'s display fails: the widgets\' own setters show the gun', g.row.kids[2].WeaponNameText.t.s === 'tag:Weapon.weapon_ar_burst' && g.ctx.threeBodyStore.panels[2].via === 'setters');

  // J. an install that fails half way puts everything back (all or nothing), read from the widgets
  const clean = (g, r) => r.o.installed === false && /install failed/.test(r.o.error || '') && r.o['put-back'] && r.o['put-back']['left-behind'].length === 0 &&
    g.row.kids.length === 2 && JSON.stringify(slotOf(g.b1)) === '[0,1,0,0]' && !own(g.b1, 'ShowInventoryWeapons') && !own(g.b2, 'ShowInventoryWeapons') && !own(g.b1, 'SetPlayerState') &&
    g.cells.every(c => !own(c, 'handleRefundPressed') && !own(c, 'updateOtherVisualState') && !own(c, 'handlePurchasePressed')) &&
    [g.b1, g.b2].every(w => w.vis === 3 && w.PlayerColorBand.vis === 4 && !w.PlayerColorBand.OnMouseButtonDownEvent.fn) && r.o.state && r.o.state.replaced['third-panel'] === false;
  g = world({ addThrows: true }); g.openMenu(); r = R(g, 'install');
  ok('J1 the third panel refused: nothing left; every cell bound to the game\'s handler once', clean(g, r) && g.cells.every(gameOnly));
  g = world({ oneArgAddThrowsAt: 5 }); g.openMenu(); r = R(g, 'install');
  ok('J2 the step\'s Add refused at the fifth cell (menu open): all back, every cell the game\'s binding once', clean(g, r) && g.cells.every(gameOnly) && g.b2.BodyNameText.t.s === 'Spectre');
  g = world({ twoArgRemoveThrowsAt: 3 }); g.openMenu(); r = R(g, 'install');
  ok('J3 the game\'s Remove refused at the third cell: all back, every cell the game\'s binding once', clean(g, r) && g.cells.every(gameOnly));
  g = world({ setSizeThrows: true }); g.openMenu(); r = R(g, 'install');
  ok('J4 the first slot refused: the slot as before from numbers', clean(g, r) && g.cells.every(gameOnly));
  g = world({ bindThrows: true }); g.openMenu(); r = R(g, 'install');
  ok('J5 a border\'s Bind refused: all back', clean(g, r) && g.cells.every(gameOnly));
  g = world({ oneArgAddUnknown: true }); r = R(g, 'install');
  ok('J6 install before the opening needs no delegate call', r.o.installed === true);
  g.openMenu(); r = R(g, 'state');
  ok('J7 the opening\'s swap refused: every cell the game\'s binding alone, said so', g.cells.every(gameOnly) && r.o.state.replaced['swapped-now'] === 0 && /opening/.test(r.o.state.swap.failed || '') && g.constructErrors.length === 0);
  g.click(cellById(g, 'weapon_ar_burst'));
  ok('J8 then a press runs the game\'s pair flow once and buys nothing', g.pairFlow === 1 && g.money === 9000);
  r = R(g, 'press-weapon_ar_burst');
  ok('J9 press-<id> while the binding is not the step\'s: refused, nothing broadcast', r.o.result.outcome === 'binding-not-ours' && g.pairFlow === 1);
  g = world({ removeChildThrows: true }); g.openMenu(); R(g, 'install'); r = R(g, 'remove');
  ok('J10 a put-back that fails is named in left-behind (read from the widget)', r.o.result['left-behind'].some(x => /third panel out/.test(x)));
  g = world({ noIsBound: true }); g.openMenu(); R(g, 'install'); r = R(g, 'remove');
  ok('J11 IsBound not readable: said as not readable, not as left behind', r.o.result['left-behind'].length === 0 && r.o.result['not-readable'].length > 0);

  g = world({ oneArgAddThrowsAt: 5 }); R(g, 'install'); g.openMenu(); r = R(g, 'state');
  ok('J12 the opening\'s swap refused at the fifth cell: the four before rolled back, every cell the game\'s binding alone', g.cells.every(gameOnly) && r.o.state.replaced['swapped-now'] === 0 && r.o.state.replaced['bindings-ours-recorded'] === 0);
  g = world({ sizeStuck: true }); g.openMenu(); R(g, 'install'); r = R(g, 'remove');
  ok('J13 a slot put-back that does not take (as in store3) is named in left-behind', r.o.result['left-behind'].some(x => /alpha slot/.test(x)) && r.o.state.replaced['first-slot-as-before'] === false);
  g = world({ removeChildSilent: true }); g.openMenu(); R(g, 'install'); r = R(g, 'remove');
  ok('J14 a third panel still in the row after RemoveChild is named in left-behind', r.o.result['left-behind'].some(x => /third panel out/.test(x)));
  g = world({ unbindSilent: true }); g.openMenu(); R(g, 'install'); r = R(g, 'remove');
  ok('J15 a border still bound after Unbind is named in left-behind (IsBound read)', r.o.result['left-behind'].some(x => /click \(IsBound true\)/.test(x)));
  g = world({ setPlayerStateThrows: true }); R(g, 'install'); g.openMenu(); r = R(g, 'state');
  ok('J16 the game\'s own SetPlayerState throws at the opening: its throw reaches the game\'s caller, no swap', g.constructErrors.some(e => /^menu: .*the game's SetPlayerState/.test(e)) && g.cells.every(gameOnly));
  g = world(); R(g, 'install'); R(g, 'select-beta'); r = R(g, 'remove');
  ok('J17 installed and removed before any opening: the game panels never painted, nothing left', g.b1.BodyNameText.t.s === 'Name' && g.b2.BodyNameText.t.s === 'Name' && near(g.b1.PlayerColorBand.BrushColor.R, 0.2) && r.o.result['left-behind'].length === 0 && g.row.kids.length === 2 && JSON.stringify(slotOf(g.b1)) === '[0,1,0,0]');

  // L. the press and click words (C1, C2)
  g = world(); g.openMenu(); R(g, 'install');
  r = R(g, 'click-beta');
  ok('L1 click-beta: sent, reached, beta selected', r.o.result.sent === true && r.o.result.reached === true && r.o.result['selected-after'] === 'beta');
  r = R(g, 'press-weapon_smg_tactical');
  ok('L2 press-<id>: reached, bought for beta at 500, no pair flow', r.o.result.reached === true && r.o.result.result.outcome === 'bought' && g.money === 9000 - 500 && g.pairFlow === 0);
  r = R(g, 'buy-weapon_smg_tactical');
  ok('L3 the same gun by word after the press: already held', r.o.result.outcome === 'already-held' && g.money === 9000 - 500);
  g = world({ noEventCtors: true }); g.openMenu(); R(g, 'install');
  r = R(g, 'click-omega');
  ok('L4 no geometry or event can be made: not sent, nothing selected', /not sent/.test(String(r.o.result.sent)) && r.o.result.reached === false && g.ctx.threeBodyStore.selected === 0);
  g = world({ noEventCtors: true }); r = R(g, 'try-click');
  ok('L5 try-click without the constructors: bound and unbound, execute not sent', r.o.tried && r.o.tried.execute === 'not sent: no geometry or event made' && r.o.tried['bound-after-unbind'] === false && r.o['left-behind'].length === 0);
  g = world({ moneyDelayed: true }); r = R(g, 'try-money');
  ok('L6 money that shows later: not immediate, said so', r.o.tried.immediate === false && r.o.tried.ok === false);
  g = world({ absentRemoveThrows: true }); r = R(g, 'try-delegate');
  ok('L7 a removal of an absent binding refused: reported in try-delegate, the rest measured', /^ERROR/.test(String(r.o.tried['remove-absent-game-form'])) && r.o.tried.ok === true);

  g = world({ twoArgRemoveThrowsAt: 2 }); r = R(g, 'try-delegate');
  ok('L8 the game\'s Remove refused after its Add: said left behind, not ok', r.o.tried.ok === false && r.o['left-behind'].some(x => /game's handler bound/.test(x)));
  g = world({ sizeStuck: true }); g.sizeSet = true; g.b1.Slot._size.SizeRule = 0; r = R(g, 'try-struct');
  ok('L9 try-struct: a slot write that does not take is not ok only if the numbers differ (no change here)', r.o.tried.ok === true);
  g = world({ setSizeThrows: true }); r = R(g, 'try-struct');
  ok('L10 try-struct: SetSize refused: not ok, reported', r.o.tried.ok === false && /^ERROR/.test(String(r.o.tried['slot-same-write'])));

  // N. the hook not seen by the game (wrappers not the same objects): the step fails safe
  g = world({ freshWrapper: true }); R(g, 'install'); g.openMenu(); r = R(g, 'state');
  ok('N1 no opening seen: no swap, every cell the game\'s binding alone', r.o.state.openings === 0 && g.cells.every(gameOnly) && g.constructErrors.length === 0);
  g.click(cellById(g, 'weapon_ar_burst'));
  ok('N2 a press then is the game\'s own (pair flow once), the step buys nothing', g.pairFlow === 1 && g.money === 9000);
  r = R(g, 'remove');
  ok('N3 remove: nothing left, the game\'s binding once', r.o.result['left-behind'].length === 0 && g.cells.every(gameOnly));

  // P. checks added by the independent checker (faults it planted that the suite above did not catch)
  g = world(); g.openMenu(); R(g, 'install');
  const w3p = g.row.kids[2], hookP = g.ctx.threeBodyStore.panels[0].hook;
  r = R(g, 'remove');
  ok('P1 remove: no autorun of the third panel left running', r.o.result['left-behind'].length === 0 && !g.autoruns.some(x => x.w === w3p || (x.w && x.w.__target === w3p)));
  g.b1.RequestedPlayerState = null; hookP.call(g.b1, g.ps);
  ok('P2 a hook reached after remove hands the call to the game\'s own SetPlayerState', g.b1.RequestedPlayerState === g.ps);
  g = world(); g.cells[0].bCanPurchase = true; r = R(g, 'try-delegate');
  ok('P3 try-delegate on a cell that could be bought from: refused, its button untouched', typeof r.o.refused === 'string' && !r.o.tried && g.cells[0].PurchaseButton.OnPressed.binds.length === 0 && g.oneArgAdds === 0);
  g = world(); const preP = () => 'pre'; g.b1.PlayerColorGradient.OnMouseButtonDownEvent.fn = preP; r = R(g, 'try-click');
  ok('P4 try-click on a border bound already: refused, the binding there kept', typeof r.o.refused === 'string' && g.b1.PlayerColorGradient.OnMouseButtonDownEvent.fn === preP);

  ok('K1 every reply under its bound', replies.every(s => typeof s === 'string' && s.length <= MAX_REPLY));
  ok('K2 GetControlRotation of the stand-in is refused as the engine refuses it', (() => { try { world().pc.GetControlRotation(); return false; } catch (e) { return /function is not defined on type/.test(String(e)); } })());
  return res;
}

// ---------- V. version 1 in this stand-in: it must fail where the game failed (store3)
function versionOne() {
  const res = [];
  const ok = (name, cond) => res.push([name, !!cond]);
  let g = world(); g.openMenu();
  let r = run(g, STEP1, 'install');
  ok('V1 version 1, install with the menu open: refused with the engine\'s own message (store3 reply 11)', r.o.installed === false && String(r.o.error || '').indexOf('SyntaxError: ' + CLOSURE.slice(0, 60)) >= 0);
  ok('V2 version 1: the put-back says nothing left behind while the first slot stays Fill (store3: child-0 [1,1], left-behind [])', r.o['put-back'] && r.o['put-back']['left-behind'].length === 0 && g.b1.Slot.Size.SizeRule === 1);
  ok('V3 version 1: the first cell has lost the game\'s binding (its Remove ran, its Add threw)', g.cells[0].PurchaseButton.OnPressed.binds.length === 0 && g.cells.slice(1).every(gameOnly));
  g = world(); r = run(g, STEP1, 'install'); g.openMenu();
  ok('V4 version 1 installed before the first opening: the game\'s own Construct meets the refused function at every cell', r.o.installed === true && g.constructErrors.length === 20 && g.constructErrors.every(e => e.indexOf(CLOSURE) >= 0));
  return res;
}

// ---------- the planted faults: [what, the text in the step, its replacement]
const FAULTS = [
  ['the step\'s function given to the two-argument Add (version 1\'s form)', 'd.Add(c.ours.press);c.oursOn=true;', 'd.Add(c.w,c.ours.press);c.oursOn=true;'],
  ['an own handlePurchasePressed set (the game\'s Construct binds it)', 'w.handleRefundPressed=c.ours.refund;\n', 'w.handleRefundPressed=c.ours.refund;w.handlePurchasePressed=c.ours.press;\n'],
  ['the game\'s binding not put back when a swap fails', 'if(c.gameOff){d.Add(c.w,c.w.handlePurchasePressed);c.gameOff=false;}', 'if(c.gameOff){c.gameOff=false;}'],
  ['the step\'s binding not taken off when a swap fails', 'if(c.oursOn){d.Remove(c.ours.press);c.oursOn=false;}\n }', 'if(c.oursOn){c.oursOn=false;}\n }'],
  ['the cell being swapped not rolled back', 'done1.push(c);\n', ''],
  ['the game\'s binding not taken off at the swap', 'd.Remove(c.w,c.w.handlePurchasePressed);c.gameOff=true;', 'c.gameOff=true;'],
  ['the step\'s old binding not removed before a new one (doubled at reopening)', '    if(c.oursOn){d.Remove(c.ours.press);c.oursOn=false;}\n    done1.push(c);', '    done1.push(c);'],
  ['the first slot kept as a live view (version 1\'s fault)', 'P1.slot0=n1;\n', 'P1.slot0={get pad(){return slotNumbers(s1).pad;},get rule(){return slotNumbers(s1).rule;},get value(){return slotNumbers(s1).value;},get ha(){return slotNumbers(s1).ha;}};\n'],
  ['the slot set back from what it is now', "step(NAMES[i]+' slot',()=>{setSlot(UHorizontalBoxSlot.Cast(w.Slot),P.slot0);});", "step(NAMES[i]+' slot',()=>{setSlot(UHorizontalBoxSlot.Cast(w.Slot),slotNumbers(UHorizontalBoxSlot.Cast(w.Slot)));});"],
  ['left-behind from the step\'s flags (a slot never checked)', "check(NAMES[i]+' slot',sameSlot(slotNumbers(read(()=>UHorizontalBoxSlot.Cast(w.Slot))),P.slot0));", ''],
  ['the step\'s binding not removed at remove', "if(c.oursOn)step(c.label+' the step\\'s binding',()=>{d.Remove(c.ours.press);c.oursOn=false;});", ''],
  ['the game\'s binding not added back at remove', "if(gameBack)step(c.label+' the game\\'s binding',()=>{d.Add(w,w.handlePurchasePressed);c.gameOff=false;});else c.gameOff=false;", 'c.gameOff=false;'],
  ['the game\'s binding added back with the menu closed', 'const gameBack=openNow&&!S.closedAfterSwap;', 'const gameBack=true;'],
  ['the opening hook left at remove', "if(w.SetPlayerState===P.hook)delete w.SetPlayerState;", ''],
  ['the hook does not count the opening', 'S.openings++;S.hooks++;', 'S.hooks++;'],
  ['the hook calls the game\'s routine after the step\'s part', "const v=P.protoSet.call(P.w,playerState);\n  try{bindThird();", "let v;\n  try{bindThird();v=P.protoSet.call(P.w,playerState);"],
  ['the hook not installed', 'b1.SetPlayerState=P1.hook;P1.ownSet=true;', 'P1.ownSet=false;'],
  ['the game\'s look not read before painting', 'if(!P.made&&P.capturedAt!==S.openings)capture(P);', ''],
  ['a game panel painted before its look is read', 'if(!P||!usable(P.w)||!ready(P))return;', 'if(!P||!usable(P.w))return;'],
  ['the look not restored at remove', "for(const t of L.texts)if(usable(t.t0)){step(NAMES[i]+' text',()=>{t.m.SetText(t.t0);});", "for(const t of L.texts)if(false){step(NAMES[i]+' text',()=>{t.m.SetText(t.t0);});"],
  ['the step\'s handler acts when the swap does not stand', "if(!swapStands(c)||!isOpen()){S.counts['presses-not-ours']++;return;}", ''],
  ['a stale press hands over to the game\'s handler (doubles it)', "if(!swapStands(c)||!isOpen()){S.counts['presses-not-ours']++;return;}", "if(!swapStands(c)||!isOpen()){S.counts['presses-not-ours']++;return c.proto.press.call(c.w);}"],
  ['press word broadcasts when the binding is not the step\'s', "if(!swapStands(c)||!isOpen())return {outcome:'binding-not-ours'", "if(false)return {outcome:'binding-not-ours'"],
  ['a close not seen (closed-after-swap never set)', 'S.closedAfterSwap=true;}', '}'],
  ['third panel not taken out', "if(P.inRow)step('third panel out',()=>{S.row.RemoveChild(w);});", ''],
  ['third panel left-behind not read from the widget', "check('third panel out',read(()=>w.GetParent()!==S.row,false));", ''],
  ['border click left-behind not read (IsBound)', "if(ib===true)left.push(NAMES[i]+' click (IsBound true)');else if(ib!==false)", 'if(false){}else if(ib!==false&&ib!==true)'],
  ['install does not put back on a failure', "const r=read(()=>remove('install failed'),{error:'ERROR: the put-back threw'});", "const r={'left-behind':[]};"],
  ['own handlers set before their record (a failure leaves them)', 'c.ownSet=true;\n', ''],
  ['try-delegate leaves its function bound', "if(added)removed=T('remove',()=>{d.Remove(f);});", ''],
  ['try-delegate does not remove the game\'s form it added', "gameRemoved=T('remove-game-form',()=>{d.Remove(cell,cell.handlePurchasePressed);});", 'gameRemoved=true;'],
  ['try-delegate leaves the game\'s handler unreported', "if(gameAdded&&out['bound-after-game-remove']!==false)left.push(", 'if(false)left.push('],
  ['try-struct writes other numbers', 'T(\'slot-same-write\',()=>{setSlot(s,n0);});', 'T(\'slot-same-write\',()=>{setSlot(s,Object.assign({},n0,{rule:1}));});'],
  ['try-money does not give the money back', "if(took)gave=T('give-1',()=>{ps.addMoney(1);});", ''],
  ['try-click leaves its function bound', "if(bound)T('unbind',()=>{e.Unbind();});", ''],
  ['tries run while installed', "if(previous&&previous.active)return refuse('the step is installed: the tries run before the install');", ''],
  ['try-delegate on a constructed cell', "if(usable(read(()=>cell.PlayerState)))return refuse(", "if(false)return refuse("],
  ['check text wrong', "const CHECK=STEP+':'+VERSION+':installed';", "const CHECK=STEP+':'+VERSION+':install';"],
  ['no refund ever', 'L.item===replaced?L.paid:0;', 'L.item===replaced?0:0;'],
  ['refund paid twice', 'if(q.refund>0){ps.addMoney(q.refund);', 'if(q.refund>0){ps.addMoney(q.refund*2);'],
  ['no check for a gun already held', "if(held(i).indexOf(id)>=0)return done(r,'already-held');", ''],
  ['OWNED pooled over all bodies', 'owned=held(i).indexOf(id)>=0,q=quote(c,i);', 'owned=[0,1,2].some(b=>held(b).indexOf(id)>=0),q=quote(c,i);'],
  ['roles not restored', 'finally{actors.forEach((a,n)=>{try{a.Role=roles[n];}catch(x){}});}', 'finally{}'],
  ['gun given to the wrong body', 'const pawn=read(()=>st.getPawn()),pawns=', 'const pawn=read(()=>states[(i+1)%3].getPawn()),pawns='],
  ['unselected bars not dimmed', 'const DIM_ALPHA=0.35;', 'const DIM_ALPHA=1;'],
  ['the relative price charged', 'const price=read(()=>econ.GetPriceForShopItem(item,undefined));', 'const price=read(()=>econ.OnRequestShopPrice(ps,item));'],
  ['two bodies not inert by its own reason', 'if(states.length===2)return inert(', 'if(false)return inert('],
  ['right click left to the game', 'w.handleRefundPressed=c.ours.refund;\n', '\n'],
  ['name without YOU', "LABELS[i]+(ctl?YOU_SUFFIX:'')", 'LABELS[i]']
];

// ---------- run
let passed = 0, failed = 0;
for (const [name, good] of suite(STEP).concat(versionOne())) { if (good) passed++; else { failed++; console.log('FAIL ' + name); } }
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
