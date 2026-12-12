// Offline test of mod/probe/store-menu-2.js (session store2) against a stand-in engine of ours, in the style of
// tools/test-store-probes.cjs (session store1, which stays as it is): a player with three bodies, their guns, a catalog
// of twelve items (eight primary items of nine guns each, four sidearms), the game's price reading, the weapon-data
// cache, the HUD with its menu layer, the buy menu with its parts and geometry, our buying step's record, its factory
// and its purchase request, and (new) the row that holds the two body panels, which children can be added to and
// taken out of. Unlike store1's stand-in, the gun ids are TEXT ('weapon_10'), as the game's are (MEASURED in store1:
// 'weapon_ar_burst'), and the primary grid has ONE empty cell (no gun id, its name "Weapon Name"), as the game's had
// (MEASURED in store1: gun-9). Every engine object of the stand-in is a proxy that writes down every routine called on
// it, every value set on it and every object made of its class; any member can be made to throw when read. The
// stand-in is ours: this shows the probe's own logic (pages, bounds, refusals, which routines each word calls), nothing
// about what the game's native code answers.
// mod/probe/store-facts.js is not changed for store2; only its hud pages are used, and they are checked here to read
// only under text ids. Its own checks stay in tools/test-store-probes.cjs.
// After the checks against the probe itself, the same checks run against copies with a fault put in on purpose; each
// must make at least one check fail. Run: node tools/test-store2-probes.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FACTS = fs.readFileSync(path.join(ROOT, 'mod/probe/store-facts.js'), 'utf8');
const MENU = fs.readFileSync(path.join(ROOT, 'mod/probe/store-menu-2.js'), 'utf8');
const J = x => JSON.stringify(x);
const MAX_REPLY = 7000;
const ID = n => 'weapon_' + n;

// The routines the stand-in counts as changing something (a call of one of them is a "change"); a value set on an
// engine object and an object made of an engine class are changes too.
const MUTATORS = new Set(['TogglePurchaseMenu', 'ToggleSponsorSelectionScreen', 'SelectTab', 'ServerRequestPurchaseShopItemForSelf',
  'GiveWeaponToPawn', 'SaveIfDirty', 'SetBuyMenuRecommendedMode', 'ClearScreens', 'setScreenWithObject', 'setScreenAsync', 'AddChild',
  'AddToViewport', 'RemoveFromParent', 'SetVisibility', 'SetText', 'SetActiveWidgetIndex', 'EquipItem', 'TryReplaceItemAtSlotIndex',
  'ServerRequestRefundForItemType', 'ServerSetSponsor', 'SetSponsor', 'OnRep_ShopTransactions', 'Broadcast', 'AddChildToHorizontalBox',
  'RemoveChild', 'SetPadding', 'SetSize', 'SetHorizontalAlignment', 'SetVerticalAlignment', 'SetPlayerState', 'setIsPrimary', 'ClearChildren',
  'InsertChildAt', 'ReplaceChildAt', 'Destruct', 'SetRenderTranslation']);

// ---------- the stand-in
function world(opt) {
  opt = opt || {};
  const g = { log: [], opt };
  const THROW = new Set(opt.throwOn || []);
  const E = (name, props) => {
    const t = props;
    t.path = t.path || '/Stand/In/' + name;
    t.__name = name;
    t.toJSON = function () { return { engine: name }; };
    return new Proxy(t, {
      get(o, k, r) {
        if (typeof k === 'symbol' || k === 'toString' || k === 'valueOf' || k === 'toJSON' || k === '__name' || k === 'then') return o[k];
        if (THROW.has(name + '.' + k) || THROW.has('*.' + k)) throw Error('stand-in: ' + name + '.' + k + ' refused');
        const v = o[k];
        if (typeof v === 'function' && !v.__class) return function (...a) { g.log.push({ kind: 'call', on: name, m: k, a }); return v.apply(r, a); };
        return v;
      },
      set(o, k, v) { g.log.push({ kind: 'set', on: name, m: k, v }); if (opt.stickyRole === name && k === 'Role' && v !== 3) return true; o[k] = v; return true; }
    });
  };
  const K = (name, make, extra) => {
    const f = function () {};
    f.__class = true;
    const p = new Proxy(f, {
      construct(t, a) { g.log.push({ kind: 'make', on: name, a }); return make(a[0]); },
      get(t, k) { if (extra && k in extra) return extra[k]; if (k === 'path') return '/Stand/In/' + name + '.' + name + '_C'; if (k === '__name') return name; if (k === 'GetDefaultObject') return () => { g.log.push({ kind: 'call', on: name, m: 'GetDefaultObject', a: [] }); return extra && extra.cdo; }; return t[k]; }
    });
    return p;
  };
  const text = s => E('text', { ToString: () => s });
  const tag = s => ({ TagName: s });
  // guns: generalists 10..17, specialists 21..28, sidearms 31..34; the id each gives is text, as the game's
  const gunClass = {}, gunName = n => (n === 21 ? 'Bolté ' : 'Gun ') + n;
  const makeGunClass = n => {
    const cdo = E('gun-cdo-' + n, { isWeapon: opt.cdoNotWeapon ? false : true, getWeaponId: () => (opt.cdoIdOf && n in opt.cdoIdOf ? opt.cdoIdOf[n] : opt.numberIds ? n : ID(n)), GetWeaponTag: () => tag('Weapon.' + n), GetSlot: () => (n >= 31 ? 2 : 1), num: n });
    const k = K('Gun' + n, () => makeGun(n), { cdo });
    gunClass[n] = k;
    return k;
  };
  const makeGun = n => E('gun-' + n, { isWeapon: true, num: n, getWeaponId: () => (opt.numberIds ? n : ID(n)), GetWeaponTag: () => tag('Weapon.' + n), GetClass: () => gunClass[n] });
  for (const n of [10, 11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34]) makeGunClass(n);
  const item = (i, cat, weapons, cost, idx) => E('item-' + i, { ItemTag: tag('Store.Item.' + i), StoreCategory: tag(cat), ItemType: tag('Store.Type.Weapon'),
    Cost: { getValue: () => cost }, SplitPairItemIndex: idx || 0, bIsSingleWeapon: weapons.length === 1, bIsMixedWeaponPairItem: (idx || 0) > 0, MinimumPurchaseRoundInHalf: 0,
    Equipment: null, Weapons: weapons.map(n => gunClass[n]), index: i });
  const items = [];
  // A first item with no guns at all (the game's item 0 reads None), then the primaries and the sidearms.
  items.push(E('item-none', { ItemTag: tag('None'), StoreCategory: tag('None'), ItemType: tag('None'), Cost: { getValue: () => 0 }, SplitPairItemIndex: 0, Weapons: [], index: -1 }));
  for (let i = 0; i < 8; i++) items.push(item(i, 'Store.Weapon.Primary.Freeform', [10 + i, 21, 22, 23, 24, 25, 26, 27, 28], 500 + i * 100));
  for (let i = 0; i < 4; i++) items.push(item(8 + i, 'Store.Weapon.Secondary.Freeform', [31 + i], 100 + i * 50));
  const prim = i => items[i + 1];
  const costOf = it => 500 + it.index * 100 + it.SplitPairItemIndex * 10;
  const clone = (it, idx) => it.index < 0 ? it : item(it.index, it.StoreCategory.TagName, it.Weapons.map(k => k.cdo.num), it.Cost.getValue(), idx);
  // bodies
  const NAMES = ['alpha', 'beta', 'omega'];
  const holds = opt.holds || [[10, 31], [21, 32], [11, 33]];
  const states = [], pawns = [];
  const inv = holds.map(h => h.map(makeGun));
  for (let b = 0; b < 3; b++) {
    const st = E('state-' + NAMES[b], {
      getAvatarId: () => 101 + b, getPawn: () => pawns[b],
      GetEquippableItemsBySlot: s => inv[b].filter(w => (w.num >= 31 ? 2 : 1) === s),
      getPrimaryWeaponClass: () => { const w = inv[b].find(w => w.num < 31); return w ? w.GetClass() : null; },
      getSecondaryWeaponClass: () => { const w = inv[b].find(w => w.num >= 31); return w ? w.GetClass() : null; },
      getArmor: () => 0, getArmorMax: () => 50, Role: 3, GetClass: () => K('AvatarState', () => null)
    });
    states.push(st);
  }
  for (let b = 0; b < 3; b++) pawns.push(E('pawn-' + NAMES[b], { AvatarState: states[b], Role: 2, GetClass: () => K('Pawn' + NAMES[b], () => null), IsAlive: () => true, HasFixedTickAuthority: () => true, GetPrimaryEquippedItem: () => inv[b][0] }));
  const control = opt.control === undefined ? 0 : opt.control;
  const tx = opt.transactions || [];
  g.money = 9000;
  const ps = E('ps', {
    AvatarStates: states, TransactionIndex: 0, ShopTransactions: tx, PendingSponsor: null, PlayerId: 7,
    getValidAvatarStates: () => (opt.validOrder || [0, 1, 2]).map(i => states[i]), GetAvatarStates: () => states.slice(), getAvatarPawns: () => pawns.slice(),
    getAvatarPawnByIndex: i => pawns[i] || null, GetActiveAvatar: () => states[control],
    GetSpendableAmountMoney: () => g.money, GetLocalRole: () => 3, HasAuthority: () => true, Role: 3, GetMoney: () => g.money
  });
  const gs = E('gs', {
    GetShopItemsForPlayer: () => items.map(it => clone(it, 0)), GetShopItemForPlayer: (p, t, c, idx) => { const it = items.find(x => x.ItemTag.TagName === t.TagName); return it ? clone(it, idx) : null; },
    CanShowPurchaseMenu: () => true, GetMaxAvatarsPerPlayer: () => 3, ShopData: { bIsFreeform: true }
  });
  // the HUD, the layer, the menus
  let geoN = 0;
  const widget = (name, extra) => { const n = geoN++; return E(name, Object.assign({ GetVisibility: () => 4, GetParent: () => null, Slot: E('slot-' + name, { GetClass: () => K('CanvasPanelSlot', () => null) }), GetClass: () => K('W_' + name, () => null),
    GetCachedGeometry: () => ({ x: 10 * n, y: 5 * n, w: 100, h: 40 }), IsInViewport: () => false }, extra || {})); };
  const panel = (name, kids, extra) => widget(name, Object.assign({ isPanel: true, GetChildrenCount: () => kids.length, GetChildAt: i => kids[i], GetChildIndex: c => kids.indexOf(c) }, extra || {}));
  // The row of the body panels: a HorizontalBox whose children can be added and taken out; each child's place follows
  // its index (460 units apart, 420 wide; with three children each is 300 wide), as a horizontal box would lay them.
  const rowKids = [];
  const parentOf = new Map();
  // A slot's setters change the slot itself (not through the proxy: the stand-in's own state is not a change of the probe).
  const hslot = (name, pad, size, ha) => { const t = { GetClass: () => K('HorizontalBoxSlot', () => null), isHSlot: true, Padding: pad, Size: size, HorizontalAlignment: ha, VerticalAlignment: 0 };
    t.SetPadding = p => { t.Padding = p; }; t.SetSize = z => { t.Size = z; }; t.SetHorizontalAlignment = h => { t.HorizontalAlignment = h; }; slotRaw.set(name, t); return E(name, t); };
  const slotRaw = new Map();
  const madeSlot = new Map();
  const childGeo = w => { const i = rowKids.indexOf(w); const n = rowKids.length; const shift = (opt.shiftAfter && g.removed && i === 1) ? 10 : 0; return { x: 50 + i * 460 + shift, y: 112, w: n > 2 ? 300 : 420, h: 140 }; };
  const bodyPanelClass = K('BuyMenuBodyStatus', outer => { if (opt.makeFails) return null; const w = widget('made-body-panel', { BodyDisplayType: 0, WeaponIcon: widget('wi'), WeaponNameText: widget('wn'), BodyNameText: widget('bn'), PlayerName: null,
    GetParent: () => parentOf.get(w) || null, GetCachedGeometry: () => (parentOf.get(w) ? childGeo(w) : { x: 0, y: 0, w: 0, h: 0 }), IsInViewport: () => false, SetPlayerState() {} });
    Object.defineProperty(w, 'Slot', { get: () => madeSlot.get(w) || null, configurable: true });
    g.made = w; return w; });
  const gunButtonClass = K('FreeformWeaponButton', outer => widget('made-gun-button', { MainItemIcon: widget('icon'), WeaponNameText: widget('t'), OwnedOverlay: widget('o'), OwnershipDotSlot1: widget('d1') }));
  const gun = (k, n, it, idx) => widget('gun-' + k, { GetClass: () => gunButtonClass, WeaponId: opt.numberIds ? n : ID(n), ItemTag: it.ItemTag, StoreCategory: it.StoreCategory, ShopItem: { SplitPairItemIndex: idx }, bCanPurchase: true,
    WeaponNameText: widget('name-' + k, { GetText: () => text(gunName(n)) }), OwnedOverlay: widget('owned-' + k) });
  // The empty cell: no WeaponId member at all, its name "Weapon Name" (as gun-9 in store1).
  const emptyCell = k => widget('gun-' + k, { GetClass: () => gunButtonClass, ItemTag: tag('None'), StoreCategory: tag('None'), ShopItem: { SplitPairItemIndex: 0 }, bCanPurchase: false,
    WeaponNameText: widget('name-' + k, { GetText: () => text('Weapon Name') }), OwnedOverlay: widget('owned-' + k) });
  const grid = {};
  for (let k = 1; k <= 16; k++) {
    const col = Math.floor((k - 1) / 4);
    grid['WeaponButton' + k] = col < 2 ? gun(k, 21 + (k - 1), prim(1), k) : (k === 9 && !opt.noEmpty) ? emptyCell(k) : gun(k, 10 + (k - 10 + (opt.noEmpty ? 1 : 0)), prim(Math.max(0, k - 10 + (opt.noEmpty ? 1 : 0))), 0);
  }
  if (opt.twoEmpty) grid.WeaponButton10 = emptyCell(10);
  const primaryGrid = widget('primary-grid', grid);
  const sideGrid = widget('sidearm-grid', { Item1: gun('s1', 31, items[9], 0), Item2: gun('s2', 32, items[10], 0), Item3: gun('s3', 33, items[11], 0), Item4: gun('s4', 34, items[12], 0) });
  const bodyPanel = n => widget('body-panel-' + n, { GetClass: () => bodyPanelClass, BodyDisplayType: n === 1 ? -1 : 1, bIsPrimary: true, bIsSelf: true, BodyNameText: widget('bn' + n, { GetText: () => text(n === 1 ? 'Spectre' : 'You') }),
    WeaponNameText: widget('wn' + n, { GetText: () => text('Weapon Name') }), WeaponTypeText: widget('wt' + n, { GetText: () => text('WEAPON TYPE') }), ArmorTextLeft: widget('al' + n, { GetText: () => text('0') }),
    WeaponIcon: widget('wi' + n), PlayerName: null, RequestedPlayerState: ps });
  const b1 = bodyPanel(1), b2 = bodyPanel(2);
  const bodies = widget('body-panels', {
    isPanel: true, GetClass: () => K(opt.rowKind || 'HorizontalBox', () => null, { path: '/Script/UMG.' + (opt.rowKind || 'HorizontalBox') }),
    GetChildrenCount: () => rowKids.length, GetChildAt: i => rowKids[i] || null, GetChildIndex: c => rowKids.indexOf(c), GetCachedGeometry: () => ({ x: 50, y: 112, w: 2596, h: 420 }),
    AddChildToHorizontalBox(w) { if (THROW.has('body-panels.add')) throw Error('stand-in: add refused'); rowKids.push(w); parentOf.set(w, bodies); const s = hslot('slot-new', { Left: 0, Top: 0, Right: 0, Bottom: 0 }, { SizeRule: 1, Value: 1 }, 0); madeSlot.set(w, s); return s; },
    RemoveChild(w) { if (THROW.has('body-panels.remove')) throw Error('stand-in: remove refused'); const i = rowKids.indexOf(w); if (i < 0) return false; rowKids.splice(i, 1); parentOf.delete(w); g.removed = true; if (opt.slotAfter) slot2Raw.Padding = { Left: 5, Top: 0, Right: 0, Bottom: 0 }; return true; }
  });
  rowKids.push(b1, b2);
  if (opt.threeKids) rowKids.push(widget('stray-third'));
  parentOf.set(b1, bodies); parentOf.set(b2, bodies);
  const slot1 = hslot('slot-body-1', { Left: 0, Top: 0, Right: 40, Bottom: 0 }, { SizeRule: 0, Value: 1 }, 0), slot2 = hslot('slot-body-2', { Left: 0, Top: 0, Right: 0, Bottom: 0 }, { SizeRule: 0, Value: 1 }, 0);
  const slot2Raw = slotRaw.get('slot-body-2');
  const primaryTab = widget('primary-tab', { bIsLocked: false }), sidearmTab = widget('sidearm-tab', { bIsLocked: false }), recTab = widget('recommended-tab', { bIsLocked: false });
  const switcher = widget('switcher', { GetActiveWidgetIndex() { return g.active; } });
  g.active = 0;
  const tabBar = widget('tab-bar', { Selector: { LastSelectedTab: primaryTab }, SelectTab: t => { g.active = t === sidearmTab ? 1 : 0; } });
  const mainArea = panel('main-area', [panel('inner', [widget('leaf-1'), widget('leaf-2')])]);
  const menu = widget('buy-menu', {
    isBuyMenu: true, isFreeformMenu: () => opt.freeform !== false, shouldDisplayQuickBuyTab: () => !!opt.quickBuy,
    MainArea: mainArea, PrimaryWeaponGridWidget: primaryGrid, SecondaryWeaponGridWidget: sideGrid, WeaponTabsSwitcher: switcher, Tabs: tabBar,
    PrimaryTab: primaryTab, SidearmTab: sidearmTab, RecommendedTab: recTab, PlayerStatusBody1: b1, PlayerStatusBody2: b2,
    MoneyText: widget('money', { GetText: () => text('$9,000') }), NextRoundMinText: widget('next-min', { GetText: () => text('$6,000') }), RoundNumberText: widget('round', { GetText: () => text('Round 1') }),
    BuyMenuEquipmentsContainer: widget('equip', { PrimaryEquipment: widget('e1'), SecondaryEquipment: widget('e2'), TertiaryEquipment: widget('e3') }),
    BuyMenuArmorsContainer: widget('armors', { LightArmor: widget('la'), HeavyArmor: widget('ha'), PrimaryArmor: widget('pa', { GetText: () => text('0') }), SecondaryArmor: widget('sa', { GetText: () => text('0') }) }),
    PurchasingContainer: panel('purchasing', [bodies]), EquipmentContainer: panel('equipment', [widget('q1')]), OnExit() { g.log.push({ kind: 'call', on: 'buy-menu', m: 'SaveIfDirty', a: [] }); }
  });
  const sponsorMenu = widget('sponsor-menu', { isSponsorMenu: true, SponsorName: widget('sponsor-name', { GetText: () => text('Sponsor 3') }), PrimaryAbility: widget('a1'), SecondaryAbility: widget('a2'), TertiaryAbility: widget('a3'),
    SponsorsList: panel('sponsors-list', []), SponsorButtonClass: K('SponsorButton', () => null) });
  g.screens = (opt.screens || []).map(s => s === 'buy' ? menu : sponsorMenu);
  const layer = E('layer', {
    IsScreenClassInLayer: c => false, GetTopScreen: () => g.screens.length ? g.screens[g.screens.length - 1] : null,
    IsScreenLoading: () => !!opt.loading, ClearScreens: () => { for (const s of g.screens) if (s.isBuyMenu) s.OnExit(); g.screens = []; }
  });
  const hud = E('hud', {
    Features: { bIsPractice: opt.practice !== false }, BuyMenu: menu, getInGameMenuContainer: () => ({ MainLayer: layer }),
    TogglePurchaseMenu() { if (layer.IsScreenClassInLayer('JS_BuyMenu')) layer.ClearScreens(); else if (gs.CanShowPurchaseMenu() && pc.CanShowPurchaseMenu()) g.screens.push(menu); },
    ToggleSponsorSelectionScreen() { if (layer.IsScreenClassInLayer('JS_PracticeSponsorSelectMenu')) layer.ClearScreens(); else g.screens.push(sponsorMenu); }
  });
  // our buying step's record, its factory and its purchase request
  const originalFactory = function () { return null; };
  const ourFactory = function (pawn, k) { const b = pawns.indexOf(pawn); const w = k.cdo ? makeGun(k.cdo.num) : null; g.given = { body: b, id: w.getWeaponId(), roles: [pc.Role].concat(pawns.map(p => p.Role)) }; inv[b].unshift(w); return { WeaponReceived: w, ItemAddedToSharedInventory: null }; };
  const logged = (m, f) => function (...a) { g.log.push({ kind: 'call', on: 'econ', m, a }); return f.apply(this, a); };
  const econ = ({
    GiveWeaponToPawn: opt.factory === 'original' ? originalFactory : logged('GiveWeaponToPawn', (p, k) => { if (THROW.has('econ.GiveWeaponToPawn')) throw Error('stand-in: the factory failed'); return ourFactory(p, k); }),
    GetRelativePurchaseDataForStoreItem: logged('GetRelativePurchaseDataForStoreItem', (p, it) => ({ type: 'Full', cost: costOf(it), itemCosts: [costOf(it)] }))
  });
  const pcProps = {
    PlayerState: ps, Role: 1, K2_GetPawn: () => pawns[control], CanShowPurchaseMenu: () => true, ServerRequestRefundForItemType: () => null,
    toString: () => '[object ' + (opt.controllerText || 'ShootingRangeController_C_0') + ']'
  };
  const purchase = function (t, c, idx) {
    const it = items.find(x => x.ItemTag.TagName === t.TagName);
    const cl = clone(it, idx); g.money -= costOf(cl);
    inv[0].unshift(makeGun(cl.Weapons[0].cdo.num)); inv[1].unshift(makeGun(cl.Weapons[idx].cdo.num));
    tx.push({ ShopItem: { ItemType: tag('Store.Type.Weapon'), ItemTag: t, StoreCategory: c, SplitPairItemIndex: idx }, bIsValid: true, bCanRefund: true, NewItemsReceived: [] });
    g.buying.requests.push({ method: 'purchase', result: 'ok', money: g.money });
    return true;
  };
  if (opt.purchaseOwn !== false) pcProps.ServerRequestPurchaseShopItemForSelf = purchase;
  const pcTarget = opt.purchaseOwn === false ? Object.create({ ServerRequestPurchaseShopItemForSelf: purchase }) : {};
  Object.assign(pcTarget, pcProps);
  const pc = E('pc', pcTarget);
  g.buying = opt.noBuying ? undefined : { controller: opt.buyingOther ? {} : pc, active: opt.buyingInactive ? false : true, requests: [], weapons: [], errors: [], originalFactory };
  const cache = new Map();
  const cid = n => opt.numberIds ? n : ID(n);
  if (!opt.emptyCache) {
    for (let i = 0; i < 8; i++) cache.set(cid(10 + i), { weaponId: cid(10 + i), weaponTag: tag('W'), bodyType: 1, shopItemTag: prim(i).ItemTag, shopCategoryTag: prim(i).StoreCategory, splitPairItemIndex: 0, bIsPrimary: true });
    for (let k = 1; k <= 8; k++) cache.set(cid(20 + k), { weaponId: cid(20 + k), weaponTag: tag('W'), bodyType: -1, shopItemTag: prim(1).ItemTag, shopCategoryTag: prim(1).StoreCategory, splitPairItemIndex: k, bIsPrimary: true });
    for (let i = 0; i < 4; i++) cache.set(cid(31 + i), { weaponId: cid(31 + i), weaponTag: tag('W'), bodyType: 0, shopItemTag: items[9 + i].ItemTag, shopCategoryTag: items[9 + i].StoreCategory, splitPairItemIndex: 0, bIsPrimary: false });
  }
  const mobx = {
    local: { localPlayerStateStore: { owner: ps, avatarStates: new Map(states.map((s, b) => [101 + b, { avatarId: 101 + b, primaryWeapon: { weaponId: cid(holds[b][0]) }, secondaryWeapon: { weaponId: cid(holds[b][1]) }, armor: 0 }])),
      primaryAvatar: { avatarId: 101 }, secondaryAvatar: { avatarId: 102 }, activeAvatar: { avatarId: 101 + control }, spendableMoney: 9000 } },
    buyMenu: { bStoreDataReady: true, bIsPrimary: true, ownedPrimaryWeaponIds: [], ownedSecondaryWeaponIds: [], buyMenuSelectionState: 0, IsWeaponOwned: id => [cid(21)].indexOf(id) >= 0 }
  };
  const wrapCls = (name, test) => ({ Cast: o => (o && test(o) ? o : null), toString: () => name });
  const JS_BuyMenu = wrapCls('JS_BuyMenu', o => o.isBuyMenu), JS_Sponsor = wrapCls('JS_PracticeSponsorSelectMenu', o => o.isSponsorMenu);
  // The body panels' slots, by UHorizontalBoxSlot.Cast(panel.Slot): the made panel's slot is the one its add returned.
  const slotFor = w => (w === b1 ? slot1 : w === b2 ? slot2 : madeSlot.get(w) || null);
  b1.Slot = slot1; b2.Slot = slot2;
  b1.GetParent = () => parentOf.get(b1) || null; b2.GetParent = () => parentOf.get(b2) || null;
  b1.GetCachedGeometry = () => childGeo(b1); b2.GetCachedGeometry = () => childGeo(b2);
  const ctx = {
    GWorld: opt.noWorld ? undefined : { world: true }, LocalRangeController: pc,
    LibJavascript: { GetNetMode: () => opt.netMode || 0 },
    LibGameplay: { GetGameState: () => gs },
    LibSystem: { GetPathName: o => { if (o && o.__name !== undefined && !o.path) return '/Stand/In/' + o.__name; return o.path; } },
    LibScript: { GetHUD: () => hud, GET_FEATURE_FLAG: (n, d) => n === 'BuyMenuV3' ? false : d, GetGameState: () => gs },
    LibTagData: { GetDisplayName: t => text(String(t.TagName)) },
    ASpectreWeapon: { Cast: o => (o && o.isWeapon ? o : null) },
    UPanelWidget: { Cast: o => (o && o.isPanel ? o : null) },
    UHorizontalBoxSlot: { Cast: s => { const v = s && s.isHSlot ? s : null; return v; } },
    USlateBlueprintLibrary: { LocalToAbsolute: (geo) => ({ X: geo.x, Y: geo.y }), GetAbsoluteSize: geo => ({ X: geo.w / 3, Y: geo.h / 3 }), GetLocalSize: geo => ({ X: geo.w, Y: geo.h }),
      LocalToViewport: (w, geo) => ({ PixelPosition: { X: geo.x * 1.5, Y: geo.y * 1.5 }, ViewportPosition: { X: geo.x, Y: geo.y } }) },
    UWidgetLayoutLibrary: { GetViewportSize: () => ({ X: 1280, Y: 720 }), GetViewportScale: () => 0.7 },
    FVector2D: { zeroVector: { X: 0, Y: 0 } },
    JS_BuyMenu, JS_PracticeSponsorSelectMenu: JS_Sponsor,
    Date, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp, isFinite
  };
  g.screensHave = c => g.screens.some(s => (c === JS_BuyMenu ? s.isBuyMenu : c === JS_Sponsor ? s.isSponsorMenu : false));
  layer.IsScreenClassInLayer = c => g.screensHave(c === 'JS_BuyMenu' ? JS_BuyMenu : c === 'JS_PracticeSponsorSelectMenu' ? JS_Sponsor : c);
  g.log.length = 0;
  ctx.global = ctx;
  ctx.debug = { _ShopEconomy: econ, MobXStore: mobx, ShopWeaponDataCache: { weaponIdToShopWeaponDataMap: cache } };
  if (opt.merged) ctx.Merged = {};
  if (g.buying) ctx.localBuying = g.buying;
  ctx.localSponsors = { active: true, initialized: null, errors: [], requests: [] };
  vm.createContext(ctx);
  Object.assign(g, { ctx, pc, ps, gs, hud, menu, layer, states, pawns, inv, primaryTab, sidearmTab, tabBar, econ, items, bodyPanelClass, gunButtonClass, primaryGrid, ourFactory, bodies, rowKids, b1, b2, slot1, slot2, slotFor });
  g.run = (src, w) => { g.log.length = 0; ctx.scriptStageWord = w; const raw = vm.runInContext(src, ctx); g.raw = raw; if (raw === 'Aux') return raw; return JSON.parse(raw); };
  g.changes = () => g.log.filter(e => e.kind !== 'call' || MUTATORS.has(e.m)).map(e => e.kind === 'call' ? e.on + '.' + e.m : e.kind === 'set' ? e.on + '.' + e.m + '=' + J(e.v) : 'make ' + e.on);
  g.calls = () => g.log.filter(e => e.kind === 'call').map(e => e.m);
  return g;
}

// ---------- the checks
function checks(M, F) {
  let passed = 0; const failed = [];
  const ok = (c, what) => { if (c) passed++; else failed.push(what); };
  const tryit = (what, f) => { try { f(); } catch (e) { failed.push(what + ': threw ' + String(e).slice(0, 160)); } };
  const ascii = s => /^[\x00-\x7e]*$/.test(s);
  const small = (g, what) => ok(Buffer.byteLength(g.raw) < MAX_REPLY && ascii(g.raw) && g.raw.indexOf('"engine"') < 0, what + ': under the bound, ASCII, no engine object (' + g.raw.length + ')');

  // 1. nothing at install: no world, nothing called
  tryit('install', () => {
    const g = world({ noWorld: true });
    ok(g.run(M, 'place-add') === 'Aux' && g.log.length === 0, 'no world gives Aux, nothing called');
  });
  // 2. refusals away from the range
  tryit('away', () => {
    for (const w of ['open-buy', 'trial-give', 'trial-pair', 'place-add', 'place-remove']) {
      for (const o of [{ netMode: 1 }, { merged: true }, { controllerText: 'MatchController_C_0' }]) {
        const g = world(Object.assign({ screens: ['buy'] }, o));
        const r = g.run(M, w);
        ok(r.refused === 'original standalone range required' && g.changes().length === 0, 'refused away from the range: ' + J(o) + ' ' + w + ' ' + J(g.changes()));
      }
    }
  });
  // 3. the menu words kept from version 1
  tryit('menu words', () => {
    let g = world();
    let r = g.run(M, 'state');
    ok(r.probe === 'store-menu-2' && r.version === 2 && r.found['no-screen'] === true && g.changes().length === 0, 'state: version 2, reads only');
    r = g.run(M, 'open-buy');
    ok(J(g.changes()) === J(['hud.TogglePurchaseMenu']) && r.after['top-is-buy-menu'] === true, 'open-buy: the toggle only: ' + J(g.changes()));
    r = g.run(M, 'close-buy');
    ok(r.refused && r.refused.indexOf('SaveIfDirty') >= 0 && g.changes().length === 0 && g.screens.length === 1, 'close-buy refused, nothing called, the menu still open');
    r = g.run(M, 'open-buy');
    ok(r.refused && g.changes().length === 0, 'open-buy refused while it is open');
    r = g.run(M, 'tab-sidearm');
    ok(J(g.changes()) === J(['tab-bar.SelectTab']) && r.after['active-grid'] === 1, 'tab-sidearm');
    r = g.run(M, 'tab-primary');
    ok(J(g.changes()) === J(['tab-bar.SelectTab']) && r.after['active-grid'] === 0, 'tab-primary');
    for (const o of [{ quickBuy: true }, { practice: false }]) {
      const h = world(o); r = h.run(M, 'open-buy');
      ok(r.refused && h.changes().length === 0, 'open-buy refused: ' + J(o));
    }
    g = world({ screens: ['buy', 'sponsor'] }); r = g.run(M, 'buy-brief-1');
    ok(r.refused && g.changes().length === 0, 'brief refused with another screen over the buy menu');
    r = world().run(M, 'nonsense');
    ok(r.error && r.error.indexOf('unknown word') > 0, 'an unknown word');
    ok(!g.log.some(e => e.m === 'SaveIfDirty'), 'no save at any word');
  });
  // 4. the brief reading: 16 cells with a place, 15 with a text id, one empty; the two body panels
  tryit('brief', () => {
    const g = world({ screens: ['buy'] });
    const first = g.run(M, 'buy-brief-1');
    ok(!first.error && !first.refused && first.pages >= 1, 'brief: pages (' + first.pages + ')');
    const rows = [];
    for (let n = 1; n <= first.pages + 1; n++) {
      const r = n === 1 ? first : g.run(M, 'buy-brief-' + n);
      small(g, 'buy-brief-' + n);
      ok(g.changes().length === 0, 'buy-brief-' + n + ': nothing changed ' + J(g.changes()));
      if (n <= first.pages) { rows.push(...r.rows); ok(r['rows-on-page'] === r.rows.length && r.page === n && r.kind === 'buy-brief' && r.word === 'buy-brief-' + n, 'buy-brief-' + n + ': labelled'); if (n > 1) ok(r['built-at'] === first['built-at'] && r.rebuilt === false, 'buy-brief-' + n + ': from page 1'); }
      else ok(r.beyond === true && r.rows.length === 0, 'brief: a page past the last is empty');
    }
    ok(rows.length === first['rows-total'], 'brief: every row once');
    const p = n => rows.find(r => r.p === n);
    const cells = [];
    for (let k = 1; k <= 16; k++) cells.push(p('gun-' + k));
    ok(cells.every(c => c && Array.isArray(c.g.a) && Array.isArray(c.g.l)), 'brief: 16 cells, each with a place and a size');
    const ids = cells.filter(c => typeof c.id === 'string' && /^weapon_/.test(c.id));
    ok(ids.length === 15 && new Set(ids.map(c => c.id)).size === 15, 'brief: 15 cells with a text id, all different (' + ids.length + ')');
    const empty = cells.filter(c => !(typeof c.id === 'string' && /^weapon_/.test(c.id)));
    ok(empty.length === 1 && empty[0].p === 'gun-9' && empty[0].name === 'Weapon Name' && String(empty[0].id).indexOf('ERROR: ') === 0, 'brief: exactly one empty cell, gun-9, named Weapon Name: ' + J(empty.map(c => [c.p, c.id, c.name])));
    ok(p('gun-1')['owned-in-store'] === true && p('gun-2')['owned-in-store'] === false, 'brief: owned-in-store read with a text id (version 1 gave null)');
    ok(p('body-1') && p('body-2') && Array.isArray(p('body-1').g.a) && p('body-1')['index-in-parent'] === 0 && p('body-2')['index-in-parent'] === 1 && p('body-1')['parent-children'] === 2 && p('body-1').par === '/Script/UMG.HorizontalBox', 'brief: the two body panels, their row: ' + J([p('body-1').par, p('body-1')['index-in-parent']]));
    ok(first.head['in-control'] === 'alpha' && first.head.money === 9000, 'brief head');
  });
  // 5. trial-give: the choice with text ids, and with only pistols held (store1's case)
  tryit('trial-give', () => {
    let g = world({ screens: ['buy'] });
    let r = g.run(M, 'trial-give');
    small(g, 'trial-give');
    const want = ['pc.Role=3', 'pawn-alpha.Role=3', 'pawn-beta.Role=3', 'pawn-omega.Role=3', 'econ.GiveWeaponToPawn', 'pc.Role=1', 'pawn-alpha.Role=2', 'pawn-beta.Role=2', 'pawn-omega.Role=2'];
    ok(J(g.changes()) === J(want), 'trial-give: the calls ' + J(g.changes()));
    ok(g.given && g.given.body === 2 && g.given.id === ID(22) && J(g.given.roles) === J([3, 3, 3, 3]), 'trial-give: gun 22 (item 0\'s first gun no body holds) to omega under Role 3: ' + J(g.given));
    ok(r.target.name === 'omega' && r['roles-restored'] === true && r.after.bodies[2]['slot-1'][0] === ID(22) && r.before.bodies[2]['slot-1'][0] === ID(11) && r.result.received === ID(22) && r.gun.id === ID(22), 'trial-give: reported');
    ok(r.after.money === r.before.money, 'trial-give: no money');
    ok(r.choice && J(r.choice.held) === J([ID(10), ID(31), ID(21), ID(32), ID(11), ID(33)]) && r.choice['primary-items'] === 1 && r.choice.classes === 3 && J(r.choice['passed-over']) === J([[ID(10), 'held'], [ID(21), 'held']]), 'trial-give: the choice said: ' + J(r.choice));
    const gv = g.log.filter(e => e.m === 'GiveWeaponToPawn');
    ok(gv.length === 1 && gv[0].a.length === 4 && gv[0].a[0] === g.pawns[2] && gv[0].a[1].cdo.num === 22 && gv[0].a[2] === null && gv[0].a[3] === null, 'trial-give: GiveWeaponToPawn(omega\'s pawn, the class of gun 22, null, null) once');
    // store1's case: every body holds only a pistol (slot 1 empty)
    g = world({ screens: ['buy'], holds: [[31], [31], [31]] }); r = g.run(M, 'trial-give');
    ok(!r.refused && g.given && g.given.body === 2 && g.given.id === ID(10) && r.gun.id === ID(10) && J(r.choice.held) === J([ID(31), ID(31), ID(31)]), 'trial-give: with only pistols held, the first primary gun is given (store1 refused here): ' + J([r.refused, r.choice]));
    g = world({ control: 2 }); r = g.run(M, 'trial-give');
    ok(g.given && g.given.body === 0 && r.target['beyond-first-two'] === false, 'trial-give: omega in control: another body');
    for (const o of [{ noBuying: true }, { buyingInactive: true }, { buyingOther: true }, { factory: 'original' }]) {
      g = world(o); r = g.run(M, 'trial-give');
      ok(r.refused && g.changes().length === 0, 'trial-give refused: ' + J(o));
    }
    g = world({ holds: [[10, 11, 12, 13, 14, 15, 16, 17], [21, 22, 23, 24], [25, 26, 27, 28]] }); r = g.run(M, 'trial-give');
    ok(r.refused && g.changes().length === 0 && r.choice && r.choice['primary-items'] === 8, 'trial-give refused when every primary gun is held, and says how it looked');
    g = world({ cdoNotWeapon: true }); r = g.run(M, 'trial-give');
    ok(r.refused && g.changes().length === 0 && r.choice['passed-over'].some(x => x[1].indexOf('ASpectreWeapon') >= 0), 'trial-give: a class that is not a weapon is passed over');
    g = world({ numberIds: true }); r = g.run(M, 'trial-give');
    ok(!r.refused && g.given && g.given.id === 22, 'trial-give: a number id is taken too');
    g = world({ throwOn: ['econ.GiveWeaponToPawn'] }); r = g.run(M, 'trial-give');
    ok(r['give-error'] && r['roles-restored'] === true && g.pawns.every(p => p.Role === 2) && g.pc.Role === 1, 'trial-give: roles restored after a failure');
  });
  // 6. trial-pair, with text ids: the held guns now count (version 1 read none)
  tryit('trial-pair', () => {
    let g = world({ screens: ['buy'] });
    let r = g.run(M, 'trial-pair');
    small(g, 'trial-pair');
    ok(J(g.changes()) === J(['ps.TransactionIndex=-1', 'pc.ServerRequestPurchaseShopItemForSelf']), 'trial-pair: the calls ' + J(g.changes()));
    const call = g.log.find(e => e.m === 'ServerRequestPurchaseShopItemForSelf');
    ok(call && call.a[0].TagName === 'Store.Item.2' && call.a[2] === 2 && r.pair.generalist === ID(12) && r.pair.specialist === ID(22) && r.pair.cost === 720, 'trial-pair: the cheapest pair not held: ' + J(r.pair));
    ok(r.before.money === 9000 && r.after.money === 8280 && r.after['valid-transactions'] === 1, 'trial-pair: before and after');
    // after a give to omega of gun 10: the pair search leaves gun 10 out
    g = world({ screens: ['buy'], holds: [[31], [31], [31]] });
    g.run(M, 'trial-give');
    r = g.run(M, 'trial-pair');
    ok(r.pair && r.pair.generalist === ID(11) && r.pair.specialist === ID(21) && r.after.bodies[2]['slot-1'][0] === ID(10) && r.before.bodies[2]['slot-1'][0] === ID(10), 'trial-pair after the give: the given gun not bought again, omega keeps it: ' + J(r.pair));
    for (const o of [{ noBuying: true }, { buyingInactive: true }, { buyingOther: true }, { purchaseOwn: false }, { emptyCache: true }]) {
      g = world(o); r = g.run(M, 'trial-pair');
      ok(r.refused && g.changes().length === 0, 'trial-pair refused: ' + J(o));
    }
    g = world({ holds: [[10, 11, 12, 13, 14, 15, 16, 17], [21, 22, 23, 24], [25, 26, 27, 28]] }); r = g.run(M, 'trial-pair');
    ok(r.refused && g.changes().length === 0, 'trial-pair refused when no pair is free');
  });
  // 7. the place trial: add, read, remove, check
  tryit('place', () => {
    const g = world({ screens: ['buy'] });
    let r = g.run(M, 'place-add');
    small(g, 'place-add');
    ok(!r.refused && !r.error && !r['add-error'], 'place-add: not refused: ' + J([r.refused, r.error, r['add-error']]));
    ok(J(g.changes()) === J(['make BuyMenuBodyStatus', 'body-panels.AddChildToHorizontalBox', 'slot-new.SetPadding', 'slot-new.SetSize', 'slot-new.SetHorizontalAlignment']), 'place-add: made, added, the slot set, nothing else: ' + J(g.changes()));
    const mk = g.log.find(e => e.kind === 'make');
    ok(mk.a[0] === g.menu, 'place-add: the menu as the outer');
    const added = g.log.find(e => e.m === 'AddChildToHorizontalBox');
    ok(added && added.a[0] === g.made && g.rowKids.length === 3 && g.rowKids[2] === g.made && g.rowKids[0] === g.b1 && g.rowKids[1] === g.b2, 'place-add: the made panel third in the row');
    const ns = g.slotFor(g.made);
    ok(J(ns.Padding) === J(g.slot2.Padding) && J(ns.Size) === J(g.slot2.Size) && ns.HorizontalAlignment === g.slot2.HorizontalAlignment, 'place-add: the slot as the second panel\'s');
    ok(r.after.children === 3 && r.after['panel-in-the-row'] === true && r.after['panel-index'] === 2 && r.after['body-1-index'] === 0 && r.after['body-2-index'] === 1 && r['panel-out'] === true, 'place-add: reported after: ' + J(r.after));
    ok(r.before.length === 5 && r.before[0].p === 'parent' && r.before[0].children === 2 && r.before[1].is === 'body-1' && r.before[2].is === 'body-2' && J(r.before[1].g.a) === J([50, 112]) && J(r.before[2].slot.size) === J([0, 1]), 'place-add: the reading of before: ' + J(r.before.map(x => [x.p, x.is, x.g && x.g.a])));
    ok(!g.log.some(e => e.m === 'SetPlayerState' || e.m === 'TogglePurchaseMenu' || e.m === 'SaveIfDirty' || e.m === 'ClearScreens') && !g.log.some(e => e.kind === 'set'), 'place-add: no player state, no menu toggle, no save, no value set');
    r = g.run(M, 'place-add');
    ok(r.refused && r.refused.indexOf('still out') >= 0 && g.changes().length === 0, 'place-add refused while its panel is out');
    r = g.run(M, 'place-check');
    ok(r.refused && g.changes().length === 0, 'place-check refused while the panel is out');
    r = g.run(M, 'place-read');
    small(g, 'place-read');
    ok(g.changes().length === 0 && r['panel-out'] === true, 'place-read: reads only');
    const kids = r.rows.filter(x => /^child-/.test(x.p));
    ok(kids.length === 3 && J(kids.map(k => k.is)) === J(['body-1', 'body-2', 'placed']) && kids.every(k => Array.isArray(k.g.a) && Array.isArray(k.g.l)) && J(kids[2].g.a) === J([970, 112]) && kids[2].g.l[0] === 300, 'place-read: three panels with places and sizes: ' + J(kids.map(k => [k.is, k.g.a, k.g.l])));
    ok(r.rows[0].p === 'parent' && r.rows[0].children === 3 && r.rows.some(x => x.p === 'primary-grid') && r.rows.some(x => x.p === 'main-area') && J(r.viewport) === J([1280, 720, 0.7]), 'place-read: the row, the grid, the main area, the viewport');
    ok(kids[2].slot && kids[2].slot['class'] === '/Stand/In/HorizontalBoxSlot.HorizontalBoxSlot_C', 'place-read: the third panel\'s slot');
    r = g.run(M, 'place-remove');
    small(g, 'place-remove');
    ok(J(g.changes()) === J(['body-panels.RemoveChild']) && g.log.find(e => e.m === 'RemoveChild').a[0] === g.made, 'place-remove: RemoveChild(the made panel) only: ' + J(g.changes()));
    ok(r.before.children === 3 && r.after.children === 2 && r.after['panel-parent'] === null && r.after['body-1-is-child-0'] === true && r.after['body-2-is-child-1'] === true && r['let-go'] === true && r.result === true, 'place-remove: reported: ' + J(r));
    ok(g.rowKids.length === 2 && g.rowKids[0] === g.b1 && g.rowKids[1] === g.b2, 'place-remove: the row as before');
    r = g.run(M, 'place-remove');
    ok(r.refused && g.changes().length === 0, 'place-remove refused when no panel is out');
    r = g.run(M, 'place-check');
    small(g, 'place-check');
    ok(g.changes().length === 0 && r['as-before'] === true && r.children === 2 && r.compared.length === 5 && r.compared.every(c => c[1] === true), 'place-check: as before: ' + J(r.compared));
    r = g.run(M, 'place-add');
    ok(!r.refused && g.rowKids.length === 3, 'place-add: allowed again after the panel was taken out');
  });
  tryit('place refusals and failures', () => {
    let g, r;
    for (const [o, w] of [[{}, 'no menu'], [{ screens: ['buy', 'sponsor'] }, 'another screen'], [{ screens: ['buy'], freeform: false }, 'not freeform'], [{ screens: ['buy'], quickBuy: true }, 'quick buy'],
      [{ screens: ['buy'], practice: false }, 'not practice'], [{ screens: ['buy'], rowKind: 'VerticalBox' }, 'not a horizontal box'], [{ screens: ['buy'], threeKids: true }, 'three children already']]) {
      g = world(o); r = g.run(M, 'place-add');
      ok(r.refused && g.changes().length === 0 && g.rowKids.length === (o.threeKids ? 3 : 2), 'place-add refused: ' + w + ' ' + J(g.changes()));
    }
    g = world({ screens: ['buy'] }); r = g.run(M, 'place-remove');
    ok(r.refused && g.changes().length === 0, 'place-remove refused before any place-add');
    r = g.run(M, 'place-check');
    ok(r.refused && g.changes().length === 0, 'place-check refused before any place-add');
    g = world({ screens: ['buy'], throwOn: ['body-panels.add'] }); r = g.run(M, 'place-add');
    ok(r['add-error'] && r['panel-out'] === false && g.rowKids.length === 2 && !g.log.some(e => e.m === 'SetPadding'), 'place-add: a failed add said, nothing set, nothing out');
    g = world({ screens: ['buy'], makeFails: true }); r = g.run(M, 'place-add');
    ok(r['add-error'] && r['panel-out'] === false && !g.log.some(e => e.m === 'AddChildToHorizontalBox'), 'place-add: nothing made, nothing added');
    const g2 = world({ screens: ['buy'], throwOn: ['body-panels.remove'] }); g2.run(M, 'place-add'); r = g2.run(M, 'place-remove');
    ok(r['let-go'] === false && g2.rowKids.length === 3, 'place-remove: a failed remove keeps the panel in the note: ' + J([r['let-go'], r.result]));
    r = g2.run(M, 'place-check');
    ok(r.refused && r.refused.indexOf('still out') >= 0, 'place-check refused after a failed remove');
    // a change that stays after the panel is out: the check says not as before
    const g3 = world({ screens: ['buy'], shiftAfter: true }); g3.run(M, 'place-add'); g3.run(M, 'place-remove'); r = g3.run(M, 'place-check');
    ok(r['as-before'] === false && r.compared.find(c => c[0] === 'child-1')[1] === false && r.compared.find(c => c[0] === 'child-0')[1] === true, 'place-check: a panel moved after the trial is found: ' + J(r.compared));
    // a slot changed after the panel is out: the check says not as before
    const g5 = world({ screens: ['buy'], slotAfter: true }); g5.run(M, 'place-add'); g5.run(M, 'place-remove'); r = g5.run(M, 'place-check');
    ok(r['as-before'] === false && r.compared.find(c => c[0] === 'child-1')[1] === false, 'place-check: a slot changed after the trial is found: ' + J(r.compared));
    // the panel taken out of the row by something else: place-remove refuses and calls nothing
    const g6 = world({ screens: ['buy'] }); g6.run(M, 'place-add'); g6.bodies.RemoveChild(g6.made);
    r = g6.run(M, 'place-remove');
    ok(r.refused && g6.changes().length === 0, 'place-remove refused when its panel is no longer in the row');
    // a class whose id cannot be read is passed over, not taken for an id
    const g7 = world({ screens: ['buy'], holds: [[31], [31], [31]], throwOn: ['gun-cdo-10.getWeaponId'] }); r = g7.run(M, 'trial-give');
    ok(g7.given && g7.given.id === ID(21) && r.choice['passed-over'][0][1] === 'no id' && String(r.choice['passed-over'][0][0]).indexOf('ERROR: ') === 0, 'trial-give: an id that cannot be read is passed over: ' + J(r.choice));
    // the menu closed between the words: refused
    const g4 = world({ screens: ['buy'] }); g4.run(M, 'place-add'); g4.screens = [];
    r = g4.run(M, 'place-read');
    ok(r.refused && g4.changes().length === 0, 'place-read refused without the menu on top');
  });
  // 7b. the checker's additions (each closes a fault of the checker's own that the checks above let through)
  tryit('checker additions', () => {
    let g, r;
    // an empty text and a number that is not finite are not gun ids: the class is passed over as 'no id'
    for (const bad of ['', NaN]) {
      g = world({ screens: ['buy'], holds: [[31], [31], [31]], cdoIdOf: { 10: bad } }); r = g.run(M, 'trial-give');
      ok(!r.refused && g.given && g.given.id === ID(21) && r.choice['passed-over'][0][1] === 'no id', 'trial-give: an id ' + J(String(bad)) + ' is not taken: ' + J([g.given && g.given.id, r.choice]));
    }
    // the bodies in control as read: alpha in control, the target omega not
    g = world({ screens: ['buy'] }); r = g.run(M, 'trial-give');
    ok(J(r.before.bodies.map(b => b['in-control'])) === J([true, false, false]) && J(r.after.bodies.map(b => b['in-control'])) === J([true, false, false]), 'trial-give: in-control read per body: ' + J(r.before.bodies.map(b => b['in-control'])));
    // a role that does not go back is reported as not restored
    g = world({ screens: ['buy'], stickyRole: 'pawn-omega' }); r = g.run(M, 'trial-give');
    ok(r['roles-restored'] === false, 'trial-give: a role left at 3 is reported: ' + J(r['roles-restored']));
    // the two panels with different parents: refused, nothing changed
    g = world({ screens: ['buy'] }); g.b2.GetParent = () => g.primaryGrid; r = g.run(M, 'place-add');
    ok(r.refused && r.refused.indexOf('different parents') >= 0 && g.changes().length === 0 && g.rowKids.length === 2, 'place-add refused: the panels under different parents: ' + J([r.refused, g.changes()]));
    // after the trial the two panels swapped (slots alike): the check says not as before
    g = world({ screens: ['buy'] }); g.slot1.Padding = g.slot2.Padding; g.run(M, 'place-add'); g.run(M, 'place-remove');
    const k0 = g.rowKids[0]; g.rowKids[0] = g.rowKids[1]; g.rowKids[1] = k0; r = g.run(M, 'place-check');
    ok(r['as-before'] === false && r.compared.find(c => c[0] === 'child-0')[1] === false, 'place-check: the two panels swapped is found: ' + J(r.compared));
    // after the trial a third child still in the row: not as before
    g = world({ screens: ['buy'] }); g.run(M, 'place-add'); g.run(M, 'place-remove'); g.rowKids.push(g.primaryGrid); r = g.run(M, 'place-check');
    ok(r['as-before'] === false && r.children === 3, 'place-check: a child left over is found: ' + J([r['as-before'], r.children]));
    // a geometry that cannot be read before and after is not taken as the same
    g = world({ screens: ['buy'], throwOn: ['primary-grid.GetCachedGeometry'] }); g.run(M, 'place-add'); g.run(M, 'place-remove'); r = g.run(M, 'place-check');
    ok(r['as-before'] === false && r.compared.find(c => c[0] === 'primary-grid')[1] === false, 'place-check: an unread geometry is not as before: ' + J(r.compared));
  });
  // 8. store-facts' hud pages under text ids: read only
  tryit('facts hud', () => {
    const g = world({ screens: ['buy'] });
    for (const w of ['hud-1', 'hud-2']) {
      const r = g.run(F, w);
      ok(!r.error && r.word === w && g.changes().length === 0 && Buffer.byteLength(g.raw) < MAX_REPLY, 'facts ' + w + ': no error, nothing changed: ' + J([r.error, g.changes()]));
    }
  });
  return { passed, failed };
}

// ---------- planted faults: [name, from, to] in mod/probe/store-menu-2.js
const FAULTS = [
  ['no Aux without a world', "if(typeof GWorld==='undefined')return 'Aux';", ""],
  ['no refusal away from the range', "if(LibJavascript.GetNetMode(GWorld)!==0||", "if(false&&LibJavascript.GetNetMode(GWorld)!==0||"],
  ['the word not cleared and an old probe name', "const PROBE='store-menu-2',VERSION=2,", "const PROBE='store-menu',VERSION=1,"],
  ['store1\'s id rule back (a number only) in the held guns', "for(const it of items){const id=idOfWeapon(it);if(gunId(id))ids.push(id);}", "for(const it of items){const id=idOfWeapon(it);if(typeof id==='number')ids.push(id);}"],
  ['store1\'s id rule back in the give choice', "if(!gunId(id)){pass(id,'no id');continue;}", "if(typeof id!=='number'){pass(id,'no id');continue;}"],
  ['store1\'s id rule back in owned', "function owned(id){return gunId(id)?", "function owned(id){return typeof id==='number'?"],
  ['an error text taken for an id', "const gunId=v=>(typeof v==='string'&&v.length>0&&!failed(v))||", "const gunId=v=>(typeof v==='string'&&v.length>0)||"],
  ['give: a held gun', "if(held.indexOf(id)>=0){pass(id,'held');continue;}", ""],
  ['give: no weapon test', "if(q(()=>!!ASpectreWeapon.Cast(k.GetDefaultObject()))!==true){pass(id,'not a weapon by ASpectreWeapon.Cast');continue;}", ""],
  ['give: a sidearm', "if(typeof cat!=='string'||cat.indexOf('Primary')<0)continue;", "if(typeof cat!=='string'||cat.indexOf('Primary')>=0)continue;"],
  ['give: the choice not said', "  out.choice=choice;\n", ""],
  ['give: to the body in control', "const waiting=states.filter(s=>q(()=>s.getPawn())!==ctl&&usable(q(()=>s.getPawn())));", "const waiting=states.filter(s=>usable(q(()=>s.getPawn())));"],
  ['give: not past the first two', "const target=later.length?later[0]:waiting[0];", "const target=waiting[0];"],
  ['give: without the role lift', "   for(const a of actors)a.Role=3;\n", ""],
  ['give: roles not restored', "finally{actors.forEach((a,i)=>{try{a.Role=roles[i];}catch(e){}});}", "finally{}"],
  ['give: by the original factory', "if(!usable(econ)||econ.GiveWeaponToPawn===b.originalFactory||", "if(!usable(econ)||"],
  ['give: with a modifier argument', "result=econ.GiveWeaponToPawn(pawn,gun.k,null,null);", "result=econ.GiveWeaponToPawn(pawn,gun.k,{GameplayTags:[]},null);"],
  ['pair: a held gun', "if(held.indexOf(g.weaponId)>=0||held.indexOf(s.weaponId)>=0)continue;", "if(held.indexOf(s.weaponId)>=0)continue;"],
  ['pair: the dearest pair', "if(!best||d.cost<best.cost)", "if(!best||d.cost>best.cost)"],
  ['pair: without the transaction index', "   ps.TransactionIndex=-1;\n", ""],
  ['open-buy without the practice guard', "if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);\n  out['can-show']", "out['can-show']"],
  ['close-buy built (the toggle)', "else if(word==='close-buy'){out.refused=", "else if(word==='close-buy'){H.TogglePurchaseMenu();out.refused="],
  ['place-add without the menu on top', "  if(!onTop(f))return refuse('the buy menu is not the screen in the layer',f);\n  if(f.freeform!==true)return refuse('not the freeform menu',f);\n  if(!safeTabs(f))", "  if(f.freeform!==true)return refuse('not the freeform menu',f);\n  if(!safeTabs(f))"],
  ['place-add without the practice guard', "  if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);\n  const note=pnote();", "  const note=pnote();"],
  ['place-add twice', "if(note.place&&note.place.panel)return refuse('a panel of an earlier place-add is still out',f);", ""],
  ['place-add into any kind of row', "if(typeof kind!=='string'||!/UMG\\.HorizontalBox$/.test(kind))return refuse(", "if(false)return refuse("],
  ['place-add with three children already', "if(n!==2||q(()=>P.par.GetChildAt(0))!==P.b1||q(()=>P.par.GetChildAt(1))!==P.b2)return refuse(", "if(false)return refuse("],
  ['place-add by AddChild', "slot=P.par.AddChildToHorizontalBox(w);", "slot=P.par.AddChild(w);"],
  ['place-add into the main area', "slot=P.par.AddChildToHorizontalBox(w);", "slot=menu.MainArea.AddChildToHorizontalBox?menu.MainArea.AddChildToHorizontalBox(w):null;"],
  ['place-add with the grid as outer', "w=new k(menu);", "w=new k(menu.PrimaryWeaponGridWidget);"],
  ['place-add with a player state', "   out.called.push('parent.AddChildToHorizontalBox(panel)');\n", "   out.called.push('parent.AddChildToHorizontalBox(panel)');\n   w.SetPlayerState(ps);\n"],
  ['place-add the first panel\'s slot', "const s2=q(()=>UHorizontalBoxSlot.Cast(P.b2.Slot));", "const s2=q(()=>UHorizontalBoxSlot.Cast(P.b1.Slot));"],
  ['place-add no size', "layout.size=usable(size)?q(()=>{slot.SetSize(size);return true;}):'not read';", "layout.size='skipped';"],
  ['place-add the reading of before not kept', "note.place={panel:w,parent:P.par,b1:P.b1,b2:P.b2,before:before,at:Date.now()};\n   slot=", "note.place={panel:w,parent:P.par,b1:P.b1,b2:P.b2,before:null,at:Date.now()};\n   slot="],
  ['place-add the panel not kept', "note.place={panel:w,parent:P.par,b1:P.b1,b2:P.b2,before:before,at:Date.now()};\n   slot=", "note.place={panel:null,parent:P.par,b1:P.b1,b2:P.b2,before:before,at:Date.now()};\n   slot="],
  ['place-read the children not read', "if(typeof n==='number')for(let i=0;i<n&&i<4;i++){", "if(typeof n==='number')for(let i=0;i<n&&i<2;i++){"],
  ['place-read the third not named', "(placed&&ch===placed)?'placed':'other'", "'other'"],
  ['place-remove by RemoveFromParent', "const r=pl.parent.RemoveChild(pl.panel);", "const r=pl.panel.RemoveFromParent();"],
  ['place-remove without the row test', "if(q(()=>pl.panel.GetParent())!==pl.parent)return refuse('the panel of place-add is not a child of the row',f);", ""],
  ['place-remove lets go always', "  out['let-go']=q(()=>pl.panel.GetParent())!==pl.parent;\n  if(out['let-go'])pl.panel=null;", "  out['let-go']=true;\n  pl.panel=null;"],
  ['place-check without the comparison of places', "&&pair(b.g.a,n.g.a)&&pair(b.g.l,n.g.l)", ""],
  ['place-check a loose tolerance', "const EPS=0.5;", "const EPS=50;"],
  ['place-check with the panel out', "if(pl.panel)return refuse('the panel of place-add is still out',f);", ""],
  ['place-check without the slot comparison', "&&JSON.stringify(b.slot)===JSON.stringify(n.slot)", ""],
  ['the place words not reachable', "  else if(word==='place-check')placeCheck();\n", ""],
  // the checker's own faults (T4g); each was let through by the checks before section 7b, or is kept here as a guard
  ['checker: an empty text taken for an id', "typeof v==='string'&&v.length>0&&!failed(v)", "typeof v==='string'&&!failed(v)"],
  ['checker: NaN taken for an id', "(typeof v==='number'&&isFinite(v))", "(typeof v==='number')"],
  ['checker: held guns of slot 1 only', "for(const slot of [1,2]){", "for(const slot of [1]){"],
  ['checker: give past the first one, not the first two', "const later=waiting.filter(s=>valid.indexOf(s)>=2);", "const later=waiting.filter(s=>valid.indexOf(s)>=1);"],
  ['checker: give, the outer loop not stopped', "   if(gun)break;\n", ""],
  ['checker: roles-restored always true', "out['roles-restored']=actors.every((a,i)=>q(()=>a.Role)===roles[i]);", "out['roles-restored']=true;"],
  ['checker: in-control inverted', "'in-control':q(()=>s.getPawn()===ctl)", "'in-control':q(()=>s.getPawn()!==ctl)"],
  ['checker: place-add, different parents allowed', "if(q(()=>P.b2.GetParent())!==P.par)return refuse('the two body panels have different parents',f);", ""],
  ['checker: place-add, a panel that missed the row kept as out', "  else if(q(()=>w.GetParent())!==P.par)note.place.panel=null;\n", ""],
  ['checker: place-add, no h-align', "layout['h-align']=typeof ha==='number'?q(()=>{slot.SetHorizontalAlignment(ha);return true;}):'not read';", "layout['h-align']='not read';"],
  ['checker: place-check, which panel not compared', "&&b.is===n.is", ""],
  ['checker: place-check, an unread geometry passes', "&&pair(b.g.a,n.g.a)&&pair(b.g.l,n.g.l)", "&&(!b.g.a||pair(b.g.a,n.g.a))&&(!b.g.l||pair(b.g.l,n.g.l))"],
  ['checker: top-is-buy-menu always true', "'top-is-buy-menu':usable(layer)&&usable(menu)?q(()=>layer.GetTopScreen()===menu):null", "'top-is-buy-menu':true"],
  ['checker: place-remove always lets go', "  if(out['let-go'])pl.panel=null;", "  pl.panel=null;"],
  ['checker: give to the last body waiting', "const target=later.length?later[0]:waiting[0];", "const target=waiting[waiting.length-1];"],
  ['checker: pair, after not read', "  out.result=short(result,60);\n  out.after=snapshot();", "  out.result=short(result,60);\n  out.after=out.before;"],
  ['checker: place-read without the menu guard', "function placeRead(){\n  const f=found();\n  if(!onTop(f))return refuse('the buy menu is not the screen in the layer',f);", "function placeRead(){\n  const f=found();"],
  ['checker: open-buy without the no-screen guard', "if(!f['no-screen'])return refuse('a screen is in the menu layer, or it could not be read',f);\n  if(!safeTabs(f))", "if(!safeTabs(f))"]
];

const main = checks(MENU, FACTS);
for (const f of main.failed) console.log('FAIL ' + f);
let caught = 0, placedN = 0, notPlaced = 0;
for (const [name, from, to] of FAULTS) {
  if (MENU.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); notPlaced++; continue; }
  placedN++;
  const bad = MENU.replace(from, () => to);
  const r = checks(bad, FACTS);
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 120)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const total = FAULTS.length;
const clean = !main.failed.length && caught === total && placedN === total && !notPlaced;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + total + ' faults caught' + (clean ? '' : ' -- NOT CLEAN'));
process.exit(clean ? 0 : 1);
