// Offline test of the session storestart1 (three bodies, the store in a start of its own; terms:
// tools/pending/three-body/store/terms5.md). Nothing here launches anything: no game, no launcher, no runner.
// It runs the REAL store step (mod/candidate/three-body-store-2.js, version 2) and the REAL hold probe
// (mod/probe/store-close-hold.js) in a stand-in of the engine objects they touch, through the session's own plan (the
// PLAN of tools/read-storestart1.py, read through Python): the step installed by the setup at the range entry with no
// word, the hold tried alone, the game's own opening, three closes under the hold with the opening again, the buys, a
// leave to a second world where the setup installs the step again, and the removal. Then it writes result folders from
// those replies into a scratch folder of the system's temporary folder (one per variant, and wrong copies of the good
// one) and runs the reader on each: the good ones must pass, the wrong ones must not. Then it plants faults in copies of
// the probe and the step; each must make at least one check fail.
// The stand-in is a copy of the one in tools/test-three-body-store-2.cjs (its own copy, under this file's name; that
// test is unchanged), with: a save object of the player controller (SaveIfDirty counts the real saves; GetSaveGame
// gives the same object every time unless option freshSave), the menu's GetOwningPlayer, the toggle of the buy menu
// as the game's (READ: shipping-bundle.js 100967-100985: with the buy menu in the layer MainLayer.ClearScreens(), whose
// OnExit calls Cast(GetOwningPlayer()).GetSaveGame().SaveIfDirty(), 117136-117147, then the Destruct of the menu's
// children; else the opening), options for an OnExit that comes later or never, and a second world. The probes
// other than the step and the hold probe (the menu probe, the HUD pages, the pictures, the facts) are not run: their
// replies are written in the form their earlier sessions gave (store4, twopucks1), as the reader reads them.
// The stand-in is ours: it shows the logic of the step, the probe, the plan and the reader, not what the engine does.
// Run: node tools/test-three-body-store-start.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const STEP = fs.readFileSync(path.join(ROOT, 'mod/candidate/three-body-store-2.js'), 'utf8');
const HOLD = fs.readFileSync(path.join(ROOT, 'mod/probe/store-close-hold.js'), 'utf8');
const READER = path.join(ROOT, 'tools', 'read-storestart1.py');
const CHECK_TEXT = '"check":"three-body-store:2:installed"';
const TAG = 'storestart1';
const CLOSURE = "TMulticastDelegate.Add: Closures inherit 'this' and do not support binding; use the 1-param version of .Add";

// ---------- the stand-in (a copy of tools/test-three-body-store-2.cjs lines 40-321, with the changes marked [storestart1])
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
    constructErrors: [], destructErrors: [], twoArg: [], oneArgAdds: 0, twoArgRemoves: 0, pendingMoney: [],
    realSaves: 0, statsReads: 0, exits: 0, pendingExit: [] };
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
  // [storestart1] the save object of the player controller: SaveIfDirty counts the real saves; the same object at every
  // GetSaveGame unless option freshSave (then a new wrapper each time, own functions not seen through it)
  const saveProto = { SaveIfDirty() { L('save', 'SaveIfDirty', []); g.realSaves++; }, GetBuyMenuStatsView() { g.statsReads++; return true; } };
  const save = Object.create(saveProto);
  const saveView = () => (opt.freshSave ? strip(save) : save);
  const gameCast = { Cast: o => o };
  const pc = { __name: 'pc', PlayerState: ps, Role: 1, GetSaveGame: () => saveView(), K2_GetPawn: () => pawns[control], toString: () => '[object ' + (opt.controllerText || 'ShootingRangeController_C_0') + ']',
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
  const makeMenu = (p1, p2) => ({ __name: 'buy-menu', GetOwningPlayer: () => pc, isFreeformMenu: () => opt.freeform !== false, PlayerStatusBody1: p1, PlayerStatusBody2: p2, PrimaryWeaponGridWidget: cur.grid, SecondaryWeaponGridWidget: cur.side });
  let menu = makeMenu(b1, b2);
  const otherScreen = { __name: 'sponsor-menu' };
  const layer = { GetTopScreen: () => g.top, IsScreenLoading: () => !!opt.loading, IsScreenClassInLayer: () => g.top === menu };
  const hud = { Features: { bIsPractice: opt.practice !== false }, get BuyMenu() { return opt.noBuyMenu ? null : menu; }, getInGameMenuContainer: () => ({ MainLayer: layer }),
    TogglePurchaseMenu() { g.toggle(); } };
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
  // [storestart1] the game's toggle (100967-100985): with the buy menu in the layer, ClearScreens: its OnExit (117136-117147:
  // Cast(GetOwningPlayer()).GetSaveGame().SaveIfDirty()), then the Destruct of its children; else the opening. Options:
  // exitLater (OnExit after that many ticks), exitNever.
  g.onExit = () => { gameCast.Cast(menu.GetOwningPlayer()).GetSaveGame().SaveIfDirty(); g.exits++; };
  g.toggle = () => {
    if (g.top === menu) { if (opt.exitNever) { /* never */ } else if (opt.exitLater) g.pendingExit.push({ at: opt.exitLater, f: g.onExit }); else g.onExit(); g.closeMenu(); }
    else if (g.top === null) g.openMenu();
  };
  g.tabSidearm = p => { menu.PlayerStatusBody1.setIsPrimary(!p); menu.PlayerStatusBody2.setIsPrimary(!p); };
  g.tick = () => { for (const e of g.pendingExit.slice()) { if (--e.at <= 0) { g.pendingExit.splice(g.pendingExit.indexOf(e), 1); e.f(); } }
    for (const m of g.pendingMoney.splice(0)) g.money += m; for (const a of g.autoruns.slice()) { try { a.fn(); } catch (e) { L(a.w.__name, 'mobx-error', [String(e)]); } } };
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
    LibScript: { GetHUD: () => hud, GetLocalPlayerController: () => pc }, ASpectrePlayerControllerBase: gameCast, LibSystem: { GetPathName: o => (o && o.path) || null }, IsValidUObject: o => !!o,
    ASpectreWeapon: { Cast: o => (o && o.isWeapon ? o : null) }, UHorizontalBoxSlot: { Cast: s => (s && s.isHSlot ? s : null) },
    FLinearColor, FSlateColor, FEventReply, FSlateChildSize, FMargin, FText: { AsInvariant: s => text(s), AsNumber: n => text(String(n)) },
    LibWidget: { Handled: () => 'handled', Unhandled: () => 'unhandled' },
    LibTagData: { GetBuyMenuDisplayIcon: () => 'icon', GetDisplayTypeIcon: () => 'type-icon', GetDisplayName: t => text('tag:' + t.TagName), GetDisplayType: () => text('tag-type') },
    LibAudio: { playSoundToViewer: (s, p) => { L('audio', 'playSoundToViewer', [s]); g.sounds++; } },
    Date, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp, isFinite, SyntaxError, TypeError
  };
  if (!opt.noEventCtors) { ctx.FGeometry = FGeometry; ctx.FPointerEvent = FPointerEvent; }
  if (!opt.noJsClass) ctx.JS_SpectrePlayerController = gameCast;
  ctx.global = ctx;
  ctx.debug = { _ShopEconomy: econ, MobXStore: { local: { localPlayerStateStore: row0 } } };
  ctx.localBuying = g.buying;
  if (opt.merged) ctx.Merged = {};
  vm.createContext(ctx);
  if (opt.otherOnTop) g.top = otherScreen;
  Object.assign(g, { hud, save, ctx, pc, ps, states, pawns, b1, b2, row, cells: cur.cells, grid: cur.grid, side: cur.side, econ, menuOf: () => menu, NAMES, col, classMethod });
  return g;
}

function runSrc(g, src, word, filename) {
  g.ctx.scriptStageWord = word === undefined ? '' : word;
  let s;
  try { s = vm.runInContext(src, g.ctx, { filename: filename || 'script.js' }); } catch (e) { s = JSON.stringify({ error: 'THROWN: ' + String(e).slice(0, 160) }); }
  let o = null; try { o = JSON.parse(s); } catch (e) { o = { unparsed: String(s).slice(0, 200) }; }
  return { s: String(s), o, wordAfter: g.ctx.scriptStageWord };
}
const own = (o, k) => !!Object.getOwnPropertyDescriptor(o, k);
const twoArgClean = g => g.twoArg.every(x => x[2] === true);

// ---------- the plan and the reader's own constants, read through Python (the reader is the one source of the plan)
const PY = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python312', 'python.exe');
const PYENV = Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' });
function readerFacts() {
  const code = ['import importlib.util as u, json, sys', "s = u.spec_from_file_location('r', sys.argv[1]); r = u.module_from_spec(s); s.loader.exec_module(r)",
    "print(json.dumps({'plan': r.PLAN, 'at': dict((str(k), v) for k, v in r.AT.items()), 'sentence': r.SENTENCE, 'store_sentence': r.STORE_SENTENCE,",
    "  'made_for': r.MADE_FOR, 'good': [list(x) for x in r.GOOD_SERIES], 'key': r.KEY_CHECK_TEXT, 'steps': r.STEPS, 'trials': r.TRIALS}))"].join('\n');
  const out = cp.spawnSync(PY, ['-B', '-c', code, READER], { encoding: 'utf8', env: PYENV });
  if (out.status !== 0) throw Error('the reader could not be loaded through Python: ' + String(out.stderr || out.error).slice(0, 300));
  return JSON.parse(out.stdout);
}
const RF = readerFacts();

// ---------- the replies of the probes this test does not run, in the form their sessions gave
function fabricate(g, file, word, run) {
  const menu = g.menuOf();
  if (file === 'mod/probe/three-body-facts.js') return { probe: 'three-body-facts', version: 1, word: 'read', 'read-only': true, player: { 'avatar-states': g.states.length }, 'game-state': { 'max-avatars-per-player': g.states.length } };
  if (file === 'mod/probe/screen-shot.js') {
    const list = g.ctx.__shots || (g.ctx.__shots = []);
    if (word.indexOf('shot-') === 0) { list.push([run.clock, word.slice(5)]); return { word, taken: true, 'asked-count': list.length }; }
    return { word, 'asked-count': list.length, asked: list.slice() };
  }
  if (file === 'mod/probe/store-facts.js') {
    const n = Number(word.split('-')[1]);
    const ids = g.states[0].inv[1].concat(g.states[1].inv[1], g.states[2].inv[1]).map(x => x.getWeaponId());
    if (n === 1) return { word, topic: 'hud', page: 1, pages: 1, beyond: false, 'rows-on-page': 1, 'rows-total': 1, 'built-at': run.clock, rows: [{ section: 'buy-store', 'owned-primary-ids': ids }] };
    return { word, topic: 'hud', page: n, pages: 1, beyond: true, rows: [], 'built-at': run.clock, rebuilt: false };
  }
  // the menu probe, mod/probe/store-menu-2.js
  const base = { probe: 'store-menu-2', word };
  if (word === 'state') return Object.assign(base, { found: { 'no-screen': g.top === null, 'top-is-buy-menu': g.top === menu } });
  if (word === 'open-buy') {
    if (g.top !== null) return Object.assign(base, { refused: 'a screen is in the menu layer' });
    g.hud.TogglePurchaseMenu();
    return Object.assign(base, { called: 'hud.TogglePurchaseMenu()', after: { 'top-is-buy-menu': g.top === menu } });
  }
  if (g.top !== menu) return Object.assign(base, { refused: 'the buy menu is not the top screen' });
  if (word.indexOf('buy-brief-') === 0) {
    const n = Number(word.slice(10));
    if (n > 1) return Object.assign(base, { kind: 'buy-brief', page: n, pages: 1, beyond: true, rows: [], 'built-at': run.briefAt, rebuilt: false });
    run.briefAt = run.clock;
    const rows = [];
    for (let k = 1; k <= 16; k++) { const c = g.grid['WeaponButton' + k]; rows.push({ p: 'gun-' + k, id: c.WeaponId || null, g: { a: [100 + k * 50, 400], l: [48, 40] } }); }
    for (let k = 1; k <= 4; k++) { const c = g.side['Item' + k]; rows.push({ p: 'sidearm-' + k, id: c.WeaponId || null, g: { a: [100 + k * 50, 600], l: [48, 40] } }); }
    return Object.assign(base, { kind: 'buy-brief', page: 1, pages: 1, beyond: false, 'rows-on-page': rows.length, 'rows-total': rows.length, 'built-at': run.briefAt,
      head: { found: { 'top-is-buy-menu': true, freeform: true, 'is-practice': true, 'quick-buy-shown': false } }, rows });
  }
  if (word === 'place-read') {
    const row = g.row, kids = row.kids;
    const width = kids.length === 3 ? 865.3 : null;
    const rows = [{ p: 'parent', is: 'row', children: kids.length, g: { a: [100, 50], l: [2600, 300] } }];
    kids.forEach((w, i) => {
      const s = w.Slot;
      rows.push({ p: 'child-' + i, is: w === menu.PlayerStatusBody1 ? 'body-1' : (w === menu.PlayerStatusBody2 ? 'body-2' : 'other'),
        g: { a: [100 + i * 870, 50], l: [width || (s.Size.SizeRule === 0 ? 400 : 2200), 300] },
        slot: { padding: [s.Padding.Left, s.Padding.Top, s.Padding.Right, s.Padding.Bottom], size: [s.Size.SizeRule, s.Size.Value], 'h-align': s.HorizontalAlignment } });
    });
    return Object.assign(base, { rows });
  }
  return Object.assign(base, { refused: 'not modelled' });
}

// ---------- one session through the plan in the stand-in
function session(v, holdSrc, stepSrc) {
  v = v || {};
  holdSrc = holdSrc || HOLD; stepSrc = stepSrc || STEP;
  let g = world(Object.assign({}, v.opt1 || v.opt));
  const run = { replies: {}, roles: {}, setup: [], entry: 1, worlds: [g], clock: 1000, words: [], briefAt: 0 };
  const setup = () => { run.setup.push(runSrc(g, stepSrc, '', 'three-body-store-2.js').s); };
  setup();
  let n = 0;
  for (const [stage, role] of RF.plan) {
    run.clock += 1000;
    g.tick();
    if (!stage.startsWith('script:')) {
      if (stage === 'leave') {
        const save = g.save;
        run.world1 = { saves: g.realSaves, ownSave: own(save, 'SaveIfDirty'), ownGetter: own(save, 'GetBuyMenuStatsView'), top: g.top === g.menuOf(), exits: g.exits,
          constructErrors: g.constructErrors.slice(), destructErrors: g.destructErrors.slice(), twoArgClean: twoArgClean(g), pairFlow: g.pairFlow };
        // the owner's own close after the session, nothing held: open, then close by the same toggle
        if (g.top === null) { g.hud.TogglePurchaseMenu(); g.hud.TogglePurchaseMenu(); for (let k = 0; k < 8; k++) g.tick(); }
        run.world1.savesAfterOwnerClose = g.realSaves;
        const g2 = world(Object.assign({}, v.opt2 || v.opt));
        if (v.carry) {
          for (const k of ['threeBodyStore', 'storeCloseHold', '__shots']) if (g.ctx[k] !== undefined) g2.ctx[k] = g.ctx[k];
          if (v.deadOld) Object.assign(g.opt, { removeChildThrows: true, oneArgRemoveThrows: true });
        }
        g = g2; run.worlds.push(g); run.entry = 2;
      } else if (stage === 'reenter') setup();
      continue;
    }
    n++;
    const parts = stage.split(':'), file = parts[1], word = parts[2] || '';
    let text;
    if (file === 'mod/candidate/three-body-store-2.js') text = runSrc(g, stepSrc, word, 'three-body-store-2.js').s;
    else if (file === 'mod/probe/store-close-hold.js') { const r = runSrc(g, holdSrc, word, 'store-close-hold.js'); text = r.s; run.words.push([role, r.wordAfter]); }
    else text = JSON.stringify(fabricate(g, file, word, run));
    let o = null; try { o = JSON.parse(text); } catch (e) { o = null; }
    run.replies[n] = { file, word, role, text, o };
    run.roles[role] = o;
  }
  run.g = g;
  run.world2 = { saves: g.realSaves, constructErrors: g.constructErrors.slice(), twoArgClean: twoArgClean(g), pairFlow: g.pairFlow };
  return run;
}

// ---------- the checks on one session (node side)
const st = (run, role) => ((run.roles[role] || {}).state) || {};
const tr = (run, role) => ((run.roles[role] || {}).tried) || {};
function sessionChecks(run, label) {
  const res = [];
  const ok = (name, cond) => res.push([label + ': ' + name, !!cond]);
  ok('S the setup at entry 1 installs the step with its check text on the closed menu', run.setup[0].indexOf(CHECK_TEXT) >= 0 && JSON.parse(run.setup[0])['menu-open'] === false);
  ok('S the step\'s state after the setup: active, no opening, 20 own handlers, no swap, the hook, a row of three',
    st(run, 'state-setup').active === true && st(run, 'state-setup').openings === 0 && (st(run, 'state-setup').replaced || {})['own-handlers'] === 20 &&
    (st(run, 'state-setup').replaced || {})['swapped-now'] === 0 && (st(run, 'state-setup').replaced || {})['opening-hook'] === true && st(run, 'state-setup')['row-children'] === 3);
  ok('H the try: same object by three routes, ok, nothing left', JSON.stringify(tr(run, 'try-set').same) === '[true,true]' && tr(run, 'try-read').ok === true &&
    JSON.stringify((run.roles['try-read'] || {})['left-behind']) === '[]');
  ok('H the hold alone: on, seen, no call, off, read back', (run.roles['hold-on-alone'] || {}).on === true && ((run.roles['hold-state-alone'] || {}).hold || {}).calls === 0 &&
    tr(run, 'hold-off-alone').off === true && JSON.stringify(tr(run, 'hold-off-alone')['class-back']) === '[true,true,true]');
  ok('O the opening: one opening, all 20 swapped by it', st(run, 'state-opened').openings === 1 && (st(run, 'state-opened').replaced || {})['swapped-now'] === 20);
  for (let k = 1; k <= 3; k++) {
    ok('C close ' + k + ': called, no screen after it', (run.roles['close-' + k] || {}).called === 'hud.TogglePurchaseMenu()' && (run.roles['close-' + k] || {})['top-after'] === null);
    ok('C close ' + k + ': the held call reached exactly once', ((run.roles['hold-state-' + k] || {}).hold || {}).calls === 1);
    ok('C close ' + k + ': the step sees the close, still installed', st(run, 'state-closed-' + k).active === true && st(run, 'state-closed-' + k)['menu-open'] === false &&
      (st(run, 'state-closed-' + k).swap || {})['closed-after'] === true);
    ok('C close ' + k + ': the hold put back and read back', tr(run, 'hold-off-' + k).off === true && tr(run, 'hold-off-' + k)['own-after'] === false &&
      JSON.stringify(tr(run, 'hold-off-' + k)['class-back']) === '[true,true,true]');
  }
  ok('K the opening again: two openings, all 20 swapped again, not closed', st(run, 'state-reopened-1').openings === 2 && (st(run, 'state-reopened-1').replaced || {})['swapped-now'] === 20 &&
    (st(run, 'state-reopened-1').swap || {})['closed-after'] === false && st(run, 'state-reopened-1')['row-children'] === 3);
  ok('B beta by a press, omega and alpha by the word: bought', (((run.roles['press-beta'] || {}).result || {}).result || {}).outcome === 'bought' &&
    ((run.roles['buy-omega'] || {}).result || {}).outcome === 'bought' && ((run.roles['buy-alpha'] || {}).result || {}).outcome === 'bought');
  ok('C the opening again after the close with the guns: three openings, every gun and the money kept', st(run, 'state-reopened-2').openings === 3 &&
    JSON.stringify(st(run, 'state-reopened-2').bodies) === JSON.stringify(st(run, 'state-alpha').bodies) && st(run, 'state-reopened-2').money === st(run, 'state-alpha').money);
  ok('C one more gun: bought into slot 2', ((run.roles['buy-more'] || {}).result || {}).outcome === 'bought');
  ok('C before the leave: the hold off, three closes', ((run.roles['hold-state-leave'] || {}).hold || {}).on === false && ((run.roles['hold-state-leave'] || {}).closes || []).length === 3);
  ok('C no real save while the session held it; the owner\'s own close afterwards reaches the real save once', run.world1.saves === 0 && run.world1.savesAfterOwnerClose === 1);
  ok('C nothing of the hold left on the save object at the leave', run.world1.ownSave === false && run.world1.ownGetter === false);
  ok('C the game\'s Construct and Destruct refused nothing; every two-argument form a class method; the pair flow never ran',
    run.world1.constructErrors.length === 0 && run.world1.destructErrors.length === 0 && run.world1.twoArgClean && run.world1.pairFlow === 0);
  ok('E the setup at entry 2 installs the step with its check text', (run.setup[1] || '').indexOf(CHECK_TEXT) >= 0);
  ok('E the opening at entry 2: one opening, all 20 swapped', st(run, 'state-opened-e').openings === 1 && (st(run, 'state-opened-e').replaced || {})['swapped-now'] === 20);
  ok('Z removed with the menu open, the game\'s bindings back, nothing left', (run.roles.remove || {}).removed === true &&
    JSON.stringify(((run.roles.remove || {}).result || {})['left-behind']) === '[]' && ((run.roles.remove || {}).result || {})['game-bindings-back'] === true);
  ok('every hold stage cleared the word', run.words.length === 18 && run.words.every(w => w[1] === ''));
  const errs = Object.values(run.replies).filter(r => !r.o || r.o.error);
  ok('no reply with an error or unreadable', errs.length === 0);
  ok('every reply under 7,000 characters (the hold probe\'s under 6,000)', Object.values(run.replies).every(r => r.text.length < 7000 && (r.file !== 'mod/probe/store-close-hold.js' || r.text.length < 6000)));
  return res;
}

// ---------- small trials of the probe's refusals, each alone
function unitChecks(holdSrc, stepSrc) {
  holdSrc = holdSrc || HOLD; stepSrc = stepSrc || STEP;
  const res = [];
  const ok = (name, cond) => res.push(['U: ' + name, !!cond]);
  const fresh = opt => { const g = world(opt); runSrc(g, stepSrc, ''); return g; };
  let g = fresh();
  g.hud.TogglePurchaseMenu();
  let r = runSrc(g, holdSrc, 'close');
  ok('close without a hold: refused, the menu still on top, no save', r.o.refused === 'no hold stands in this world' && g.top === g.menuOf() && g.realSaves === 0);
  r = runSrc(g, holdSrc, 'hold-on');
  ok('hold-on without a passed try: refused', r.o.refused === 'no passed try of the hold in this world' && !own(g.save, 'SaveIfDirty'));
  runSrc(g, holdSrc, 'hold-try-set');
  r = runSrc(g, holdSrc, 'hold-try-set');
  ok('a second try while one stands: refused', r.o.refused === 'a try stands: send hold-try-read');
  runSrc(g, holdSrc, 'hold-try-read');
  r = runSrc(g, holdSrc, 'hold-on');
  ok('hold-on after the try: on', r.o.on === true && own(g.save, 'SaveIfDirty'));
  r = runSrc(g, holdSrc, 'hold-off');
  ok('hold-off while the buy menu is on top: refused, the hold stays', r.o.refused === 'the buy menu is still in the menu layer: the hold stays on' && own(g.save, 'SaveIfDirty'));
  g.otherOnTop = true; g.top = { __name: 'sponsor-menu' };
  r = runSrc(g, holdSrc, 'close');
  ok('close while another screen is on top: refused', r.o.refused === 'the buy menu is not the top screen');
  g.top = g.menuOf();
  r = runSrc(g, holdSrc, 'close');
  r = runSrc(g, holdSrc, 'hold-off');
  ok('close under the hold, then off: one held call, no save, the game\'s routine back', r.o.tried && r.o.tried.off === true && g.realSaves === 0 && !own(g.save, 'SaveIfDirty') && g.exits === 1);
  r = runSrc(g, holdSrc, 'nonsense');
  ok('an unknown word: refused', r.o.refused === 'unknown word');
  g = fresh({ level: 'MainMenu' });
  r = runSrc(g, holdSrc, 'hold-state');
  ok('outside the range: refused', r.o.refused === 'standalone practice range required');
  g = fresh({ exitLater: 3 });
  for (const w of ['hold-try-set', 'hold-try-read', 'hold-on']) runSrc(g, holdSrc, w);
  g.hud.TogglePurchaseMenu();
  r = runSrc(g, holdSrc, 'close');
  const early = runSrc(g, holdSrc, 'hold-off');
  const again = runSrc(g, holdSrc, 'close');
  for (let k = 0; k < 4; k++) g.tick();
  const late = runSrc(g, holdSrc, 'hold-off');
  ok('a close whose OnExit comes later: off refused until the call came, then off; no save', early.o.refused === 'a close under this hold has not reached it yet: the hold stays on' &&
    late.o.tried && late.o.tried.off === true && g.realSaves === 0 && g.exits === 1);
  ok('a second close before the first reached the hold: refused', again.o.refused === 'no hold stands in this world' || /has not reached|not the top screen/.test(String(again.o.refused)));
  return res;
}

// ---------- variants of the session
function variantChecks(holdSrc, stepSrc) {
  const res = [];
  const V = {};
  V.A = session({}, holdSrc, stepSrc);
  res.push(...sessionChecks(V.A, 'A'));
  V.B = session({ opt: { exitLater: 1 } }, holdSrc, stepSrc);
  res.push(...sessionChecks(V.B, 'B (OnExit at the next moment)'));
  V.L = session({ opt: { exitLater: 12 } }, holdSrc, stepSrc);
  res.push(['L (OnExit long after): no real save while the session ran', V.L.world1.saves === 0]);
  res.push(['L: the first hold-off refused, the hold stayed', /has not reached/.test(String((V.L.roles['hold-off-1'] || {}).refused))]);
  V.C = session({ opt: { exitNever: true } }, holdSrc, stepSrc);
  res.push(['C (OnExit never): no real save, the hold still on at the leave and holding the owner\'s close too', V.C.world1.saves === 0 && V.C.world1.ownSave === true && V.C.world1.savesAfterOwnerClose === 0]);
  res.push(['C: the later closes refused', /has not reached|no hold stands|stands already/.test(String((V.C.roles['close-2'] || {}).refused))]);
  V.D = session({ opt: { freshSave: true } }, holdSrc, stepSrc);
  res.push(['D (a new save wrapper at every call): the try not ok, the hold refused, every close refused, no save, the menu left open',
    tr(V.D, 'try-read').ok === false && /not the one the try held|no passed try/.test(String((V.D.roles['hold-on-alone'] || {}).refused)) &&
    [1, 2, 3].every(k => (V.D.roles['close-' + k] || {}).refused) && V.D.world1.saves === 0 && V.D.world1.top === true]);
  V.H = session({ opt: { noJsClass: true } }, holdSrc, stepSrc);
  res.push(...sessionChecks(V.H, 'H (no JS_SpectrePlayerController global)'));
  res.push(['H: the route named', (V.H.roles['try-set'] || {}).route === 'ASpectrePlayerControllerBase.Cast']);
  V.E = session({ carry: true }, holdSrc, stepSrc);
  res.push(['E (the first world\'s record carried): installed again, the old record removed with nothing left', V.E.setup[1].indexOf(CHECK_TEXT) >= 0 &&
    JSON.stringify((JSON.parse(V.E.setup[1])['removed-earlier'] || {})['left-behind']) === '[]']);
  V.F = session({ carry: true, deadOld: true }, holdSrc, stepSrc);
  res.push(['F (the first world\'s widgets refuse): the old record\'s removal says what it left', ((JSON.parse(V.F.setup[1])['removed-earlier'] || {})['left-behind'] || []).length > 0]);
  V.G = session({ opt: { noBuyMenu: true } }, holdSrc, stepSrc);
  res.push(['G (no buy menu on the HUD at the setup): inert, no check text', V.G.setup[0].indexOf(CHECK_TEXT) < 0 && /no buy menu on the HUD/.test(V.G.setup[0])]);
  return { res, V };
}

// ---------- result folders and the reader
function writeFolder(dir, run, mutate) {
  fs.mkdirSync(dir, { recursive: true });
  const files = {};
  const plan = RF.plan;
  for (const [n, r] of Object.entries(run.replies)) {
    const base = path.basename(r.file, '.js');
    files['feel-' + TAG + '-script-' + n + '-' + base + (r.word ? '-' + r.word : '') + '.json'] = r.text;
  }
  const stages = plan.map(p => p[0]);
  const tx = ['[09:59:59.000] session ' + TAG + ' starting: build v81, stages ' + stages.join(', ') + '; idle 5 s'];
  stages.forEach((s, k) => {
    tx.push('[10:00:' + String(k % 60).padStart(2, '0') + '.000] stage: ' + s);
    if (s === 'leave') tx.push('[10:01:00.000] leave: the menu came back (stand-in)');
    if (s === 'reenter') tx.push('[10:01:10.000] reenter: second range entry completed its in-game setup', '[10:01:14.000] reenter: no aim recording (-ReenterWithoutAim; it would press AltFire)');
  });
  tx.push('[10:03:00.000] saved settings unchanged');
  files['hands-off-' + TAG + '.txt'] = tx.join('\n') + '\n';
  files['launcher-' + TAG + '.txt'] = ['Three bodies through the in-game setup (build v81, travel word threebodies).', RF.store_sentence,
    'Three-body practice range loaded (NativeLocal, v81): ' + RF.steps + ' setup steps ran in-game in 400 ms. ' + RF.sentence,
    'Three-body practice range loaded (NativeLocal, v81): ' + RF.steps + ' setup steps ran in-game in 390 ms. ' + RF.sentence].join('\n') + '\n';
  run.setup.forEach((reply, k) => {
    const rows = [];
    for (let i = 0; i < RF.steps; i++) {
      const target = RF.at[String(i)] || ('mod/stand-in-step-' + i + '.js');
      let text = '{"installed":true}', status = 'ok';
      if (i === 39) text = '{"installed":true,"check":"' + RF.key + '"}';
      if (i === 43) { text = reply; status = reply.indexOf(CHECK_TEXT) >= 0 ? 'ok' : 'stopped'; }
      rows.push(i + '\tS\t' + target + '\t' + status + '\t' + text);
    }
    files['range-setup-result-' + TAG + '-entry-' + (k + 1) + '.txt'] = rows.join('\n') + '\n';
    files['range-setup-result-' + TAG + '.txt'] = rows.join('\n') + '\n';
  });
  // the series file's good lines, as the command itself words them (its echo lines that hold the reader's good text)
  const series = ['===== series started stand-in =====', '10:00:00.00 ' + RF.made_for];
  for (const [, pattern, good] of RF.good) if (good !== RF.made_for) series.push('10:00:01.00 ' + (goodEcho(pattern, good) || good));
  series.push('10:00:02.00 pictures folder before the run: 5 files', '10:04:00.00 pictures folder after the run: 5 files', '10:04:01.00 series finished');
  files['series-' + TAG + '.txt'] = series.join('\n') + '\n';
  files[TAG + '-puck-textures-before.txt'] = '  100  2026-12-12T00:00:00Z  \\alpha\\a.png\n';
  files[TAG + '-puck-textures-after.txt'] = '  100  2026-12-12T00:00:00Z  \\alpha\\a.png\n';
  for (let k = 1; k <= 12; k++) files['shot-' + TAG + '-' + String(k).padStart(2, '0') + '.png'] = 'stand-in';
  if (mutate) mutate(files);
  for (const [name, text] of Object.entries(files)) if (text !== null) fs.writeFileSync(path.join(dir, name), text);
}
function readerOn(dir) {
  const out = cp.spawnSync(PY, ['-B', READER, TAG, '--logs', dir], { encoding: 'utf8', env: PYENV });
  const text = String(out.stdout || '') + String(out.stderr || '');
  const answer = (text.match(/^ANSWER: (.*)$/m) || [])[1] || 'NO ANSWER LINE';
  return { status: out.status, answer, text };
}

// ---------- the command's own series lines (run-storestart1.cmd, read only)
const CMD = fs.readFileSync(path.join(ROOT, 'tools', 'pending', 'three-body', 'store', 'run-storestart1.cmd'), 'ascii');
const ECHOES = Array.from(CMD.matchAll(/echo %time% (.*?) >> %SERIES%/g)).map(m => m[1].replace(/\^\(/g, '(').replace(/\^\)/g, ')').replace(/%TAG%/g, TAG));
// the command's line the reader would take for a good line: it matches the reader's own pattern and holds its good text
const goodEcho = (pattern, good) => ECHOES.find(x => new RegExp(pattern).test('10:00:01.00 ' + x) && x.indexOf(good) >= 0 && x.indexOf('!!!!!') < 0);

// ---------- run
const results = [];
for (const [reading, pattern, good] of RF.good) {
  results.push(['G: the reader\'s good line "' + reading + '" is a line the command writes', !!goodEcho(pattern, good)]);
}
const runnerSrc = fs.readFileSync(path.join(ROOT, 'tools', 'pending', 'three-body', 'store', 'runner5.patch'), 'ascii');
results.push(['L: the reader\'s second-entry lines are lines the patched runner says', runnerSrc.indexOf("Say 'reenter: no aim recording (-ReenterWithoutAim; it would press AltFire)'") >= 0 &&
  fs.readFileSync(path.join(ROOT, 'tools', 'run-hands-off-session.ps1'), 'utf8').indexOf("'second range entry completed its in-game setup'") >= 0]);
const base = variantChecks();
results.push(...base.res);
results.push(...unitChecks());
const SCRATCH = fs.mkdtempSync(path.join(os.tmpdir(), 'storestart1-test-'));
const readerCases = [];
try {
  const want = (name, run, mutate, pass, needle) => {
    const dir = path.join(SCRATCH, name.replace(/[^a-z0-9]+/gi, '-'));
    writeFolder(dir, run, mutate);
    const r = readerOn(dir);
    const ok = pass ? r.status === 0 && r.answer === 'pass' : r.status === 1 && r.answer !== 'pass' && (!needle || r.text.indexOf(needle) >= 0);
    readerCases.push([name, ok, r.answer]);
    results.push(['R: ' + name + ' -> ' + (pass ? 'pass' : 'not a pass') + (needle ? ' (' + needle + ')' : ''), ok]);
    if (!ok && process.env.STORESTART_SHOW) console.log(r.text.split('\n').filter(l => /^!!|^ANSWER|^[A-Z]\d+: (?!as predicted)|Traceback|Error/.test(l)).slice(0, 30).join('\n'));
    return r;
  };
  want('A good', base.V.A, null, true);
  want('B OnExit at the next moment', base.V.B, null, true);
  want('H no JS class global', base.V.H, null, true);
  want('E first world record carried and removed', base.V.E, null, true);
  want('L OnExit long after', base.V.L, null, false, 'K1 ');
  want('C OnExit never', base.V.C, null, false, 'K1 ');
  want('D new save wrapper every call', base.V.D, null, false, 'H1 ');
  want('F first world widgets refuse', base.V.F, null, false, 'E1 ');
  want('G no buy menu at the setup', base.V.G, null, false, '[S]');
  const A = base.V.A;
  want('A, the settings differ', A, f => { f['series-' + TAG + '.txt'] = f['series-' + TAG + '.txt'].replace('saved settings files are byte for byte as before the run', 'SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN'); }, false, '[G]');
  want('A, the runner\'s settings line changed', A, f => { f['hands-off-' + TAG + '.txt'] = f['hands-off-' + TAG + '.txt'].replace('saved settings unchanged', 'saved settings changed'); }, false, '[G]');
  want('A, the patched launcher line missing', A, f => { f['series-' + TAG + '.txt'] = f['series-' + TAG + '.txt'].split('\n').filter(l => l.indexOf('the patched launcher names') < 0).join('\n'); }, false, '[G]');
  want('A, a reply missing', A, f => { const k = Object.keys(f).find(x => /-script-\d+-store-close-hold-close\.json$/.test(x)); f[k] = null; }, false, '[L]');
  want('A, 44 steps at the second entry', A, f => { f['launcher-' + TAG + '.txt'] = f['launcher-' + TAG + '.txt'].replace('45 setup steps ran in-game in 390', '44 setup steps ran in-game in 390'); }, false, '[S]');
  want('A, no aim line at the second entry', A, f => { f['hands-off-' + TAG + '.txt'] = f['hands-off-' + TAG + '.txt'].replace(/^.*no aim recording.*$/m, ''); }, false, '[L]');
  want('A, eleven pictures', A, f => { f['shot-' + TAG + '-12.png'] = null; }, false, '[I]');
  want('A, the store step without its check at entry 2', A, f => { const k = 'range-setup-result-' + TAG + '-entry-2.txt'; f[k] = f[k].replace(CHECK_TEXT, '"check":"three-body-store:1:installed"'); }, false, '[S]');
  want('A, the held call twice at close 2', A, f => { const k = Object.keys(f).find(x => /-script-\d+-store-close-hold-hold-state\.json$/.test(x) && JSON.parse(f[x]).closes && JSON.parse(f[x]).closes.length === 2);
    const o = JSON.parse(f[k]); o.hold.calls = 2; f[k] = JSON.stringify(o); }, false, 'C1 ');
  want('A, a gun lost at the reopening', A, f => { const n = Object.values(A.replies).findIndex(r => r.role === 'state-reopened-2') + 1; const k = Object.keys(f).find(x => x.indexOf('-script-' + n + '-') > 0);
    const o = JSON.parse(f[k]); o.state.bodies[1]['slot-1'] = []; f[k] = JSON.stringify(o); }, false, 'C2 ');
  // [checker] wrong copies added by the independent checker: each must not pass, and the trial named must not read
  // 'as predicted' (the reader prints every trial's line, so a trial's name alone is no proof)
  const roleFile = (f, role) => { const n = Object.values(A.replies).findIndex(r => r.role === role) + 1; return Object.keys(f).find(x => x.indexOf('-script-' + n + '-') > 0); };
  const edit = (role, fn) => f => { const k = roleFile(f, role); const o = JSON.parse(f[k]); fn(o); f[k] = JSON.stringify(o); };
  const wantTrial = (name, mutate, trial) => {
    const r = want(name, A, mutate, false);
    const row = r.text.split('\n').find(l => l.indexOf('   | ' + trial + ' ') === 0) || '';
    results.push(['R: ' + name + ' -> ' + trial + ' not as predicted', row !== '' && !/\| as predicted\s*$/.test(row)]);
  };
  wantTrial('A, a call reached the hold alone', edit('hold-state-alone', o => { o.hold.calls = 1; }), 'H2');
  wantTrial('A, the hold alone not put back', edit('hold-off-alone', o => { o.tried.off = false; }), 'H2');
  wantTrial('A, the try left its getter behind', edit('try-read', o => { o['left-behind'] = ['GetBuyMenuStatsView own property on the save object']; }), 'H1');
  wantTrial('A, the hold still on before the leave', edit('hold-state-leave', o => { o.hold.on = true; }), 'C4');
  wantTrial('A, two closes under the hold of close 2', edit('hold-off-2', o => { o.tried['closes-under-hold'] = 2; }), 'C1');
  wantTrial('A, a screen still in the layer after close 1', edit('close-1', o => { o['top-after'] = 'the buy menu'; }), 'K1');
  want('A, no line that the live launcher no longer names the store step', A, f => { f['series-' + TAG + '.txt'] = f['series-' + TAG + '.txt'].split('\n')
    .filter(l => l.indexOf('after the session the live launcher does not name the store step') < 0).join('\n'); }, false, '[G]');
} finally {
  // STORESTART_KEEP=1 keeps the folders for a person to read (they are in the system's temporary folder)
  if (process.env.STORESTART_KEEP) console.log('result folders kept: ' + SCRATCH); else fs.rmSync(SCRATCH, { recursive: true, force: true });
}

// ---------- [checker] checks added by the independent checker: the hold probe's refusals the session never meets in
// the stand-in's plain worlds, and the generator's own --check (its refusals over the size rule and a changed file)
function checkerProbeChecks(holdSrc) {
  const res = [];
  const ok = (n, c) => res.push(['K: ' + n, !!c]);
  const prep = opt => { const g = world(opt); runSrc(g, STEP, ''); return g; };
  // a stable view of the save object that never shows its own functions (as a route that gives another wrapper would)
  const hide = t => new Proxy(t, { get(o, k) { const d = Object.getOwnPropertyDescriptor(o, k); return d && typeof d.value === 'function' ? Object.getPrototypeOf(o)[k] : o[k]; } });
  const tryAll = (g, w) => { let r; for (const x of ['hold-try-set', 'hold-try-read']) r = runSrc(g, w || holdSrc, x); return r; };
  // K1: the menu's route sees own functions, the controller's does not: the try passes, hold-on refuses and puts back
  let g = prep();
  const hidden = hide(g.save), pc2 = { GetSaveGame: () => g.save };
  g.pc.GetSaveGame = () => hidden; g.menuOf().GetOwningPlayer = () => pc2;
  let t = tryAll(g), r = runSrc(g, holdSrc, 'hold-on');
  ok('hold-on not seen through the controller\'s route: refused, put back, nothing left', (t.o.tried || {}).ok === true && /not seen through/.test(String(r.o.refused)) &&
    !own(g.save, 'SaveIfDirty') && JSON.stringify(r.o['left-behind']) === '[]');
  // K2: the hold stands, then the menu's route no longer sees it: close refuses, the menu stays, no OnExit, no save
  g = prep(); tryAll(g); runSrc(g, holdSrc, 'hold-on'); g.hud.TogglePurchaseMenu();
  const hid2 = hide(g.save);
  g.menuOf().GetOwningPlayer = () => ({ GetSaveGame: () => hid2 });
  r = runSrc(g, holdSrc, 'close');
  ok('close while the menu\'s route does not see the hold: refused, the menu still open, no OnExit, no save', /not seen through the menu/.test(String(r.o.refused)) &&
    g.top === g.menuOf() && g.exits === 0 && g.realSaves === 0);
  // K3: a screen loading in the layer: close refuses
  g = prep(); tryAll(g); runSrc(g, holdSrc, 'hold-on'); g.hud.TogglePurchaseMenu(); g.opt.loading = true;
  r = runSrc(g, holdSrc, 'close');
  ok('close while a screen is loading: refused, no OnExit', /loading/.test(String(r.o.refused)) && g.top === g.menuOf() && g.exits === 0);
  // K4: the delete of the hold does not take: hold-off says what it left and the hold stays on
  g = prep(); tryAll(g); runSrc(g, holdSrc, 'hold-on');
  Object.defineProperty(g.save, 'SaveIfDirty', { value: g.save.SaveIfDirty, writable: true, enumerable: true, configurable: false });
  r = runSrc(g, holdSrc, 'hold-off');
  const s4 = runSrc(g, holdSrc, 'hold-state');
  ok('hold-off whose delete does not take: not off, the own property named as left, the hold still on', (r.o.tried || {}).off === false &&
    (r.o['left-behind'] || []).length === 1 && (s4.o.hold || {}).on === true);
  // K5: a route whose getter call never reaches the own getter (the own one not seen in the call): the try is not ok, no hold
  g = prep();
  const deaf = new Proxy(g.save, { get(o, k) { return k === 'GetBuyMenuStatsView' ? Object.getPrototypeOf(o)[k] : o[k]; } });
  g.pc.GetSaveGame = () => deaf;
  t = tryAll(g); r = runSrc(g, holdSrc, 'hold-on');
  ok('a getter call that never reaches the own getter: the try not ok, hold-on refused, nothing set', (t.o.tried || {}).ok === false && (t.o.tried || {})['held-reached'] === 0 &&
    /no passed try/.test(String(r.o.refused)) && !own(g.save, 'SaveIfDirty'));
  // K6, K7: an own property already there (not the probe's) is neither replaced nor deleted
  g = prep();
  const mine = function () { return 'not the probe\'s'; };
  g.save.GetBuyMenuStatsView = mine;
  r = runSrc(g, holdSrc, 'hold-try-set');
  ok('hold-try-set with an own getter already there: refused, that getter kept', /already has an own GetBuyMenuStatsView/.test(String(r.o.refused)) && g.save.GetBuyMenuStatsView === mine);
  g = prep(); tryAll(g);
  const theirs = function () { return 'not the probe\'s'; };
  g.save.SaveIfDirty = theirs;
  r = runSrc(g, holdSrc, 'hold-on');
  ok('hold-on with an own SaveIfDirty already there: refused, it kept', /already has an own SaveIfDirty/.test(String(r.o.refused)) && g.save.SaveIfDirty === theirs);
  // K8: the held routine reached twice (two closes, or another screen's save) still calls nothing
  g = prep(); tryAll(g); runSrc(g, holdSrc, 'hold-on');
  g.save.SaveIfDirty(); g.save.SaveIfDirty();
  ok('the held routine reached twice: no real save, two calls counted', g.realSaves === 0 && ((runSrc(g, holdSrc, 'hold-state').o.hold || {}).calls === 2));
  return res;
}
function checkerGeneratorChecks() {
  const res = [];
  const ok = (n, c) => res.push(['K: ' + n, !!c]);
  const HERE5 = ['tools', 'pending', 'three-body', 'store'];
  const GEN = path.join(ROOT, ...HERE5, 'make_storestart1_cmd.py');
  const HOLD_FILE = 'mod/probe/store-close-hold.js', STEP_FILE = 'mod/candidate/three-body-store-2.js';
  // --check only: the generator writes nothing then
  const gen = (project, extra) => { const o = cp.spawnSync(PY, ['-B', GEN, project, '--check'].concat(extra || []), { encoding: 'utf8', env: PYENV });
    return { status: o.status, text: String(o.stdout || '') + String(o.stderr || '') }; };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'storestart1-gen-'));
  try {
    let r = gen(ROOT);
    ok('generator --check on the project: exit 0, both files the same, the size rule holds', r.status === 0 && /session5\.patch the same, run-storestart1\.cmd the same, size rule holds/.test(r.text));
    // the size rule: every script the command names and the runner sends, at its own size in a scratch tree, one changed
    const names = new Set(Array.from(CMD.matchAll(/mod[\\/][A-Za-z0-9._\\/-]+?\.js/g)).map(m => m[0].replace(/\\/g, '/')));
    for (const n of ['frame-rate-start', 'frame-rate-collect', 'start-practice', 'shot-pipeline-info', 'feel-probe-start', 'feel-probe-collect']) names.add('mod/probe/' + n + '.js');
    const sized = (dir, grow, size) => { for (const n of names) { const p = path.join(ROOT, n); if (!fs.existsSync(p)) continue; const q = path.join(dir, n);
      fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, Buffer.alloc(n === grow ? size : fs.statSync(p).size, 32)); } };
    let k = 0;
    for (const [label, grow, size, refused] of [['the hold probe at 64,001 bytes', HOLD_FILE, 64001, true], ['the store step at 64,001 bytes', STEP_FILE, 64001, true],
      ['the hold probe at 64,000 bytes', HOLD_FILE, 64000, false]]) {
      const dir = path.join(tmp, 'sizes-' + (++k));
      sized(dir, grow, size);
      r = gen(ROOT, ['--sizes-root', dir]);
      ok('generator --check, ' + label + ': ' + (refused ? 'exit 1, the size rule refused naming it' : 'exit 0, the size rule holds'),
        refused ? r.status === 1 && /size rule REFUSED/.test(r.text) && r.text.indexOf(grow + ' is ' + size + ' bytes') >= 0 : r.status === 0 && /size rule holds/.test(r.text));
    }
    // a copy of the generator's inputs: the same, then the command or the session patch changed
    const tree = path.join(tmp, 'tree');
    const inputs = ['tools/start-merged.ps1', 'tools/run-hands-off-session.ps1', STEP_FILE, HOLD_FILE, 'tools/read-storestart1.py', 'tools/pending/three-body/stage3/session-runner.patch']
      .concat(['run-store4.cmd', 'runner5.patch', 'launcher.patch', 'session5.patch', 'run-storestart1.cmd'].map(n => HERE5.join('/') + '/' + n));
    for (const n of inputs) { const q = path.join(tree, n); fs.mkdirSync(path.dirname(q), { recursive: true }); fs.copyFileSync(path.join(ROOT, n), q); }
    r = gen(tree, ['--sizes-root', ROOT]);
    ok('generator --check on a copy of its inputs: exit 0', r.status === 0 && /run-storestart1\.cmd the same/.test(r.text));
    const cmdCopy = path.join(tree, ...HERE5, 'run-storestart1.cmd'), patchCopy = path.join(tree, ...HERE5, 'session5.patch');
    fs.appendFileSync(cmdCopy, 'rem one line more\r\n');
    r = gen(tree, ['--sizes-root', ROOT]);
    ok('generator --check, a line appended to the command: exit 1, the command DIFFERS', r.status === 1 && /run-storestart1\.cmd DIFFERS/.test(r.text));
    fs.copyFileSync(path.join(ROOT, ...HERE5, 'run-storestart1.cmd'), cmdCopy);
    fs.appendFileSync(patchCopy, '\n');
    r = gen(tree, ['--sizes-root', ROOT]);
    ok('generator --check, the session patch changed: exit 1, the patch DIFFERS', r.status === 1 && /session5\.patch DIFFERS/.test(r.text));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return res;
}
results.push(...checkerProbeChecks(HOLD));
results.push(...checkerGeneratorChecks());

// ---------- the planted faults: [what, file ('hold' or 'step'), the text, its replacement]
const FAULTS = [
  ['the held call runs the game\'s own routine', 'hold', 'h.held=function(){h.calls.push(Date.now());return undefined;};', 'h.held=function(){h.calls.push(Date.now());return h.fn0.apply(this,arguments);};'],
  ['hold-off does not wait for a close to reach the hold', 'hold', 'if(h.calls.length<closes.length){', 'if(false){'],
  ['hold-on without a passed try', 'hold', "if(!R.tryRec||!thisWorld(R.tryRec)||R.tryRec.ok!==true)return refuse('no passed try of the hold in this world');", ''],
  ['close without a standing hold', 'hold', "  if(!h||!h.on||!thisWorld(h))return refuse('no hold stands in this world');\n  if(h.calls.length<R.closes", "  if(h&&h.calls.length<R.closes"],
  ['the try does not delete its getter', 'hold', 'try{delete rec.save.GetBuyMenuStatsView;out.deleted=true;}', 'try{out.deleted=true;}'],
  ['the word is not cleared', 'hold', " global.scriptStageWord='';\n", '\n'],
  ['hold-off while the menu is on top', 'hold', "if(usable(topOf())&&topOf()===menu)return refuse('the buy menu is still in the menu layer: the hold stays on');", ''],
  ['hold-off does not delete', 'hold', 'try{delete h.save.SaveIfDirty;out.deleted=true;}', 'try{out.deleted=true;}'],
  ['the step\'s opening does not swap the bindings again', 'step', "try{bindThird();if(!swapAll('opening'))fail('opening',S.swapFailed);refresh();}", 'try{bindThird();refresh();}'],
  ['the step does not see a close', 'step', 'S.cells.some(c=>c.gameOff)&&!isOpen())S.closedAfterSwap=true;}', 'S.cells.some(c=>c.gameOff)&&!isOpen()){}}']
];
let caught = 0;
const missed = [];
for (const [what, which, from, to] of FAULTS) {
  const src = which === 'hold' ? HOLD : STEP;
  if (src.split(from).length !== 2) { missed.push(what + ' (the text to replace is not there exactly once)'); continue; }
  const bad = src.replace(from, to);
  let checks;
  try { checks = variantChecks(which === 'hold' ? bad : HOLD, which === 'step' ? bad : STEP).res.concat(unitChecks(which === 'hold' ? bad : HOLD, which === 'step' ? bad : STEP)); }
  catch (e) { checks = [['threw: ' + String(e).slice(0, 80), false]]; }
  if (checks.some(c => !c[1])) caught++; else missed.push(what);
}

let passed = 0, failed = 0;
for (const [name, good] of results) { if (good) passed++; else { failed++; console.log('FAILED: ' + name); } }
for (const m of missed) console.log('FAULT NOT CAUGHT: ' + m);
console.log(passed + ' passed, ' + failed + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught');
process.exitCode = failed === 0 && caught === FAULTS.length ? 0 : 1;
