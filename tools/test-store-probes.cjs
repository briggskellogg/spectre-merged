// Offline test of mod/probe/store-facts.js and mod/probe/store-menu.js (session store1) against a stand-in engine of
// ours: a player with three bodies, their guns and items, a catalog of twelve items (eight primary pairs of nine guns,
// four sidearms), the game's price reading, the weapon-data cache, sponsors, the HUD with its menu layer, the buy menu
// with its parts and geometry, the sponsor menu with its tiles, our buying step's record, its factory and its purchase
// request. Every engine object of the stand-in is a proxy that writes down every routine called on it, every value set
// on it and every object made of its class; any member can be made to throw when read. The stand-in is ours: this
// shows the probes' own logic (pages, bounds, refusals, which routines each word calls), nothing about what the game's
// native code answers.
// After the checks against the probes themselves, the same checks run against copies with a fault put in on purpose;
// each must make at least one check fail. Run: node tools/test-store-probes.cjs
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const FACTS = fs.readFileSync(path.join(ROOT, 'mod/probe/store-facts.js'), 'utf8');
const MENU = fs.readFileSync(path.join(ROOT, 'mod/probe/store-menu.js'), 'utf8');
const J = x => JSON.stringify(x);
const MAX_REPLY = 7000;

// The routines the stand-in counts as changing something (a call of one of them is a "change"); a value set on an
// engine object and an object made of an engine class are changes too.
const MUTATORS = new Set(['TogglePurchaseMenu', 'ToggleSponsorSelectionScreen', 'SelectTab', 'ServerRequestPurchaseShopItemForSelf',
  'GiveWeaponToPawn', 'SaveIfDirty', 'SetBuyMenuRecommendedMode', 'ClearScreens', 'setScreenWithObject', 'setScreenAsync', 'AddChild',
  'AddToViewport', 'RemoveFromParent', 'SetVisibility', 'SetText', 'SetActiveWidgetIndex', 'EquipItem', 'TryReplaceItemAtSlotIndex',
  'ServerRequestRefundForItemType', 'ServerSetSponsor', 'SetSponsor', 'OnRep_ShopTransactions', 'Broadcast']);
// The routines store-facts says it calls (its header), as the stand-in names them.
const FACTS_READS = new Set(['getValidAvatarStates', 'GetAvatarStates', 'getAvatarPawns', 'getAvatarPawnByIndex', 'GetPrimaryAvatarStateHandle',
  'GetActiveAvatar', 'GetNextUncontrolledAvatarState', 'GetNextUncontrolledAvatar', 'GetSpendableAmountMoney', 'GetMoney', 'getPlayerLoadoutState',
  'GetSponsor', 'getPrimaryWeaponClass', 'getSecondaryWeaponClass', 'getArmor', 'getArmorMax', 'getPrimaryEquipment', 'getSecondaryEquipment',
  'getTertiaryEquipment', 'GetEquippableItemsBySlot', 'GetItemId', 'GetItemCount', 'GetItemCountLimit', 'GetPreferredItemSlotIndexFromTags',
  'GetPrimaryEquippedItem', 'IsAlive', 'HasFixedTickAuthority', 'K2_GetPawn', 'GetShopItemsForPlayer', 'GetShopItemForPlayer', 'CanShowPurchaseMenu',
  'isShopEnabledForPlayer', 'CanSetPlayerSponsor', 'GetMaxRounds', 'GetCurrentRound', 'IsInOverTime', 'GetMaxAvatarsPerPlayer',
  'GetRelativePurchaseDataForStoreItem', 'IsGeneralistWeapon', 'MeetsPurchaseRequirements', 'GetDisplayName', 'GET_FEATURE_FLAG',
  'IsScreenClassInLayer', 'GetTopScreen', 'GetGameState', 'GetHUD', 'GetNetMode', 'GetPathName', 'GetClass', 'getAvatarId', 'getPawn',
  'GetWeaponTag', 'getWeaponId', 'GetDefaultObject', 'GetSlot', 'getValue', 'IsValid', 'Cast', 'isFreeformMenu', 'getInGameMenuContainer',
  'IsWeaponOwned', 'ToString', 'GetPrimaryAbilityInstance', 'GetSelectorRechargeAbilityInstance', 'GetOwningActorFromActorInfo', 'GetAvatarActorFromActorInfo',
  'FindItemInInventory', 'GetLocalRole', 'HasAuthority', 'IsRoundValidForPurchasingShopItem', 'GetShopWeapons', 'get']);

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
      set(o, k, v) { g.log.push({ kind: 'set', on: name, m: k, v }); o[k] = v; return true; }
    });
  };
  const K = (name, make, extra) => {
    const f = function () {};
    f.__class = true;
    const p = new Proxy(f, {
      construct(t, a) { g.log.push({ kind: 'make', on: name, a }); return make(a[0]); },
      get(t, k) { if (k === 'path') return '/Stand/In/' + name + '.' + name + '_C'; if (k === '__name') return name; if (extra && k in extra) return extra[k]; if (k === 'GetDefaultObject') return () => { g.log.push({ kind: 'call', on: name, m: 'GetDefaultObject', a: [] }); return extra && extra.cdo; }; return t[k]; }
    });
    return p;
  };
  const text = s => E('text', { ToString: () => s });
  const tag = s => ({ TagName: s });
  // guns: generalists 10..17, specialists 21..28, sidearms 31..34
  const gunClass = {}, gunName = id => (id === 21 ? 'Bolt\u00e9 ' : 'Gun ') + id;
  const makeGunClass = id => {
    const cdo = E('gun-cdo-' + id, { isWeapon: true, getWeaponId: () => id, GetWeaponTag: () => tag('Weapon.' + id), GetSlot: () => (id >= 31 ? 2 : 1) });
    const k = K('Gun' + id, () => makeGun(id), { cdo });
    gunClass[id] = k;
    return k;
  };
  const makeGun = id => E('gun-' + id, { isWeapon: true, getWeaponId: () => id, GetWeaponTag: () => tag('Weapon.' + id), GetClass: () => gunClass[id] });
  for (const id of [10, 11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34]) makeGunClass(id);
  const item = (i, cat, weapons, cost, idx) => E('item-' + i, { ItemTag: tag('Store.Item.' + i), StoreCategory: tag(cat), ItemType: tag('Store.Type.Weapon'),
    Cost: { getValue: () => cost }, SplitPairItemIndex: idx || 0, bIsSingleWeapon: weapons.length === 1, bIsMixedWeaponPairItem: (idx || 0) > 0, MinimumPurchaseRoundInHalf: 0,
    Equipment: null, Weapons: weapons.map(id => gunClass[id]), index: i });
  const items = [];
  for (let i = 0; i < 8; i++) items.push(item(i, 'Store.Category.Primary', [10 + i, 21, 22, 23, 24, 25, 26, 27, 28], 500 + i * 100));
  for (let i = 0; i < 4; i++) items.push(item(8 + i, 'Store.Category.Sidearm', [31 + i], 100 + i * 50));
  const costOf = it => 500 + it.index * 100 + it.SplitPairItemIndex * 10;
  const clone = (it, idx) => item(it.index, it.StoreCategory.TagName, it.Weapons.map(k => k.cdo.getWeaponId()), it.Cost.getValue(), idx);
  // bodies
  const NAMES = ['alpha', 'beta', 'omega'];
  const holds = opt.holds || [[10, 31], [21, 32], [11, 33]];
  const states = [], pawns = [];
  const inv = holds.map(h => h.map(makeGun));
  const ability = (b, k) => E('ability-' + b + '-' + k, { GetItemId: () => 900 + k, GetItemCount: () => 1, GetItemCountLimit: () => 2, GetPreferredItemSlotIndexFromTags: () => k, GetClass: () => K('Ability' + k, () => null),
    GetPrimaryAbilityInstance: () => E('instance-' + b + '-' + k, { GetOwningActorFromActorInfo: () => states[b], GetAvatarActorFromActorInfo: () => pawns[b] }) });
  for (let b = 0; b < 3; b++) {
    const st = E('state-' + NAMES[b], {
      getAvatarId: () => 101 + b, getPawn: () => pawns[b],
      GetEquippableItemsBySlot: s => s === 16 ? [ability(b, 0), ability(b, 1)] : inv[b].filter(w => (w.getWeaponId() >= 31 ? 2 : 1) === s),
      getPrimaryWeaponClass: () => { const w = inv[b].find(w => w.getWeaponId() < 31); return w ? w.GetClass() : null; },
      getSecondaryWeaponClass: () => { const w = inv[b].find(w => w.getWeaponId() >= 31); return w ? w.GetClass() : null; },
      getArmor: () => 25 * b, getArmorMax: () => 50, getPrimaryEquipment: () => ability(b, 0), getSecondaryEquipment: () => ability(b, 1), getTertiaryEquipment: () => null,
      OnAvatarInventoryChangedCosmetic: { Add() {} }, FindItemInInventory: k => (b === 2 ? null : ability(b, 0)), Role: 3, GetClass: () => K('AvatarState', () => null),
      InitializeAvatarInventoryBySponsor: () => null
    });
    states.push(st);
  }
  for (let b = 0; b < 3; b++) pawns.push(E('pawn-' + NAMES[b], { AvatarState: states[b], Role: 2, GetClass: () => K('Pawn' + NAMES[b], () => null), IsAlive: () => true, HasFixedTickAuthority: () => true, GetPrimaryEquippedItem: () => inv[b][0] }));
  const control = opt.control === undefined ? 0 : opt.control;
  const tx = opt.transactions || [];
  const loadout = E('loadout', { IsValid: () => true, AvatarPrimaryWeapons: [gunClass[10], gunClass[21], gunClass[11]], AvatarSecondaryWeapons: [gunClass[31]], AvatarArmor: [0, 25, 50], AvatarArmorMax: [50, 50, 50], PrimaryEquipmentCharges: 1, SecondaryEquipmentCharges: 1, TertiaryEquipmentCharges: 0 });
  const sponsors = [];
  for (let i = 0; i < 13; i++) sponsors.push(E('sponsor-' + i, { SponsorUnlockItem: { GetDisplayName: () => text('Sponsor ' + i), AbilityDescriptions: [1, 2, 3] }, SponsorTag: tag('Sponsor.' + i),
    GrantedItemClasses: [{ ToString: () => '/Game/Abilities/A' + i }], GrantedItemClassesLoaded: [K('Granted' + i, () => null, { cdo: E('granted-cdo-' + i, { GetSlot: () => 16, GetPreferredItemSlotIndexFromTags: () => 0, GetItemCountLimit: () => 2, GetItemId: () => 700 + i }) })] }));
  g.money = 9000;
  const ps = E('ps', {
    AvatarStates: states, TransactionIndex: 0, ShopTransactions: tx, InitialLoadoutState: loadout, PendingSponsor: null,
    getValidAvatarStates: () => (opt.validOrder || [0, 1, 2]).map(i => states[i]), GetAvatarStates: () => states.slice(), getAvatarPawns: () => pawns.slice(),
    getAvatarPawnByIndex: i => pawns[i] || null, GetPrimaryAvatarStateHandle: () => ({ AvatarHandle: 101 }), GetActiveAvatar: () => states[control],
    GetNextUncontrolledAvatarState: () => states[(control + 1) % 3], GetNextUncontrolledAvatar: () => pawns[(control + 1) % 3],
    GetSpendableAmountMoney: () => (opt.moneyObject ? gs : g.money), GetLocalRole: () => 3, HasAuthority: () => true, Role: 3, GetMoney: () => g.money, getPlayerLoadoutState: () => loadout, GetSponsor: () => sponsors[3],
    // The five routines store-facts reads by kind only (typeof): a call of one is logged and is not one of its reads.
    OnActiveAvatarChanged: E('active-avatar-changed', { Add: () => null }), GetSpawnInventory: () => null
  });
  const gs = E('gs', {
    GetShopItemsForPlayer: () => items.map(it => clone(it, 0)), GetShopItemForPlayer: (p, t, c, idx) => { const it = items.find(x => x.ItemTag.TagName === t.TagName); return it ? clone(it, idx) : null; },
    CanShowPurchaseMenu: () => true, isShopEnabledForPlayer: () => true, CanSetPlayerSponsor: () => true, GetMaxRounds: () => 1, GetCurrentRound: () => 0, IsInOverTime: () => false,
    GetMaxAvatarsPerPlayer: () => 3, AbilitySponsors: sponsors, BP_GetPlayerSpawnInventory: () => null
  });
  // the HUD, the layer, the menus
  let geoN = 0;
  const widget = (name, extra) => { const n = geoN++; return E(name, Object.assign({ GetVisibility: () => 4, GetParent: () => null, Slot: E('slot-' + name, { GetClass: () => K('CanvasPanelSlot', () => null) }), GetClass: () => K('W_' + name, () => null),
    GetCachedGeometry: () => ({ x: 10 * n, y: 5 * n, w: 100, h: 40 }), IsInViewport: () => false, AddChild: () => null }, extra || {})); };
  const panel = (name, kids, extra) => { const w = widget(name, Object.assign({ isPanel: true, GetChildrenCount: () => kids.length, GetChildAt: i => kids[i], GetChildIndex: c => kids.indexOf(c) }, extra || {})); return w; };
  const store = { owned: new Set(), mobx: null };
  const gunButtonClass = K('FreeformWeaponButton', outer => widget('made-gun-button', { MainItemIcon: widget('icon'), WeaponNameText: widget('t'), OwnedOverlay: widget('o'), OwnershipDotSlot1: widget('d1') }));
  const bodyPanelClass = K('BuyMenuBodyStatus', outer => widget('made-body-panel', { BodyDisplayType: 0, WeaponIcon: widget('wi'), WeaponNameText: widget('wn'), BodyNameText: widget('bn'), PlayerName: widget('pn') }));
  const gun = (k, id, it, idx) => widget('gun-' + k, { GetClass: () => gunButtonClass, WeaponId: id, ItemTag: it.ItemTag, StoreCategory: it.StoreCategory, ShopItem: { SplitPairItemIndex: idx }, bCanPurchase: true,
    WeaponNameText: widget('name-' + k, { GetText: () => text(gunName(id)) }), OwnedOverlay: widget('owned-' + k) });
  const grid = { };
  for (let k = 1; k <= 16; k++) {
    const col = Math.floor((k - 1) / 4);
    grid['WeaponButton' + k] = col >= 2 ? gun(k, 10 + (k - 9), items[k - 9], 0) : gun(k, 21 + (k - 1), items[1], k);
  }
  const primaryGrid = widget('primary-grid', grid);
  const sideGrid = widget('sidearm-grid', { Item1: gun('s1', 31, items[8], 0), Item2: gun('s2', 32, items[9], 0), Item3: gun('s3', 33, items[10], 0), Item4: gun('s4', 34, items[11], 0) });
  const bodyPanel = n => widget('body-panel-' + n, { GetClass: () => bodyPanelClass, BodyDisplayType: n === 1 ? -1 : 1, bIsPrimary: n === 1, bIsSelf: true, BodyNameText: widget('bn' + n, { GetText: () => text('You') }),
    WeaponNameText: widget('wn' + n, { GetText: () => text('Gun') }), WeaponTypeText: widget('wt' + n, { GetText: () => text('Rifle') }), ArmorTextLeft: widget('al' + n, { GetText: () => text('25') }),
    WeaponIcon: widget('wi' + n), PlayerName: widget('pn' + n, { GetText: () => text('P') }), RequestedPlayerState: ps });
  const b1 = bodyPanel(1), b2 = bodyPanel(2);
  const bodies = panel('body-panels', [b1, b2]);
  b1.parentIs = bodies;
  const tabs = {};
  const primaryTab = widget('primary-tab', { bIsLocked: false }), sidearmTab = widget('sidearm-tab', { bIsLocked: false }), recTab = widget('recommended-tab', { bIsLocked: false });
  const switcher = widget('switcher', { active: 0, GetActiveWidgetIndex() { return g.active; } });
  g.active = 0;
  const tabBar = widget('tab-bar', { Selector: { LastSelectedTab: primaryTab }, SelectTab: t => { g.active = t === sidearmTab ? 1 : 0; } });
  const mainArea = panel('main-area', [bodies, panel('inner', [widget('leaf-1'), widget('leaf-2')])]);
  const menu = widget('buy-menu', {
    isBuyMenu: true, isFreeformMenu: () => opt.freeform !== false, shouldDisplayQuickBuyTab: () => !!opt.quickBuy,
    MainArea: mainArea, PrimaryWeaponGridWidget: primaryGrid, SecondaryWeaponGridWidget: sideGrid, WeaponTabsSwitcher: switcher, Tabs: tabBar,
    PrimaryTab: primaryTab, SidearmTab: sidearmTab, RecommendedTab: recTab, PlayerStatusBody1: b1, PlayerStatusBody2: b2,
    MoneyText: widget('money', { GetText: () => text('9000') }), BuyMenuEquipmentsContainer: widget('equip', { PrimaryEquipment: widget('e1'), SecondaryEquipment: widget('e2'), TertiaryEquipment: widget('e3') }),
    BuyMenuArmorsContainer: widget('armors', { LightArmor: widget('la'), HeavyArmor: widget('ha'), PrimaryArmor: widget('pa', { GetText: () => text('25') }), SecondaryArmor: widget('sa', { GetText: () => text('50') }) }),
    PurchasingContainer: panel('purchasing', [widget('p1')]), EquipmentContainer: panel('equipment', [widget('q1')]), OnExit() { g.log.push({ kind: 'call', on: 'buy-menu', m: 'SaveIfDirty', a: [] }); }
  });
  // GetParent of the body panels is the panel that holds them
  b1.GetParent = () => bodies; b2.GetParent = () => bodies;
  const tiles = [];
  for (let i = 0; i < 13; i++) tiles.push(widget('tile-' + i, { Slot: { Row: 0, Column: i }, RepresentedItem: E('sponsor-item-' + i, { GetDisplayName: () => text('Sponsor ' + i) }), SelectedItemIcon: widget('sel-' + i, { GetVisibility: () => (i === 3 ? 4 : 1) }) }));
  const sponsorMenu = widget('sponsor-menu', { isSponsorMenu: true, SponsorName: widget('sponsor-name', { GetText: () => text('Sponsor 3') }), PrimaryAbility: widget('a1'), SecondaryAbility: widget('a2'), TertiaryAbility: widget('a3'),
    SponsorsList: panel('sponsors-list', tiles), SponsorButtonClass: K('SponsorButton', () => null) });
  g.screens = (opt.screens || []).map(s => s === 'buy' ? menu : sponsorMenu);
  const layer = E('layer', {
    IsScreenClassInLayer: c => g.screens.some(s => (c === 'JS_BuyMenu' ? s.isBuyMenu : s.isSponsorMenu)) , GetTopScreen: () => g.screens.length ? g.screens[g.screens.length - 1] : null,
    IsScreenLoading: () => !!opt.loading, ClearScreens: () => { for (const s of g.screens) if (s.isBuyMenu) s.OnExit(); g.screens = []; }
  });
  const hud = E('hud', {
    Features: { bIsPractice: opt.practice !== false }, BuyMenu: menu, getInGameMenuContainer: () => ({ MainLayer: layer }),
    TogglePurchaseMenu() { if (layer.IsScreenClassInLayer('JS_BuyMenu')) layer.ClearScreens(); else if (gs.CanShowPurchaseMenu() && pc.CanShowPurchaseMenu()) g.screens.push(menu); },
    ToggleSponsorSelectionScreen() { if (layer.IsScreenClassInLayer('JS_PracticeSponsorSelectMenu')) layer.ClearScreens(); else g.screens.push(sponsorMenu); }
  });
  // our buying step's record, its factory and its purchase request
  const originalFactory = function () { return null; };
  const ourFactory = function (pawn, k) { const b = pawns.indexOf(pawn); const w = k.cdo ? makeGun(k.cdo.getWeaponId()) : null; g.given = { body: b, id: w.getWeaponId(), roles: [pc.Role].concat(pawns.map(p => p.Role)) }; inv[b].unshift(w); return { WeaponReceived: w, ItemAddedToSharedInventory: null }; };
  const logged = (m, f) => function (...a) { g.log.push({ kind: 'call', on: 'econ', m, a }); return f.apply(this, a); };
  const econ = ({
    GiveWeaponToPawn: opt.factory === 'original' ? originalFactory : logged('GiveWeaponToPawn', (p, k) => { if (THROW.has('econ.GiveWeaponToPawn')) throw Error('stand-in: the factory failed'); return ourFactory(p, k); }),
    GetRelativePurchaseDataForStoreItem: logged('GetRelativePurchaseDataForStoreItem', (p, it) => ({ type: 'Full', cost: costOf(it), itemCosts: [costOf(it)] })),
    IsGeneralistWeapon: logged('IsGeneralistWeapon', it => it.SplitPairItemIndex === 0), IsRoundValidForPurchasingShopItem: logged('IsRoundValidForPurchasingShopItem', () => true),
    GetShopWeapons: logged('GetShopWeapons', it => [it.Weapons[0], it.Weapons[it.SplitPairItemIndex]]), MeetsPurchaseRequirements: logged('MeetsPurchaseRequirements', () => true)
  });
  const pcProps = {
    PlayerState: ps, Role: 1, K2_GetPawn: () => pawns[control], CanShowPurchaseMenu: () => true, ServerRequestRefundForItemType: () => null, Client_PrecacheSponsor: () => null,
    toString: () => '[object ' + (opt.controllerText || 'ShootingRangeController_C_0') + ']'
  };
  const purchase = function (t, c, idx) {
    const it = items.find(x => x.ItemTag.TagName === t.TagName);
    const cl = clone(it, idx); g.money -= costOf(cl);
    inv[0].unshift(makeGun(cl.Weapons[0].cdo.getWeaponId())); inv[1].unshift(makeGun(cl.Weapons[idx].cdo.getWeaponId()));
    tx.push({ ShopItem: { ItemType: tag('Store.Type.Weapon'), ItemTag: t, StoreCategory: c, SplitPairItemIndex: idx }, bIsValid: true, bCanRefund: true, NewItemsReceived: [] });
    g.buying.requests.push({ method: 'purchase', result: 'ok', money: g.money });
    return undefined;
  };
  if (opt.purchaseOwn !== false) pcProps.ServerRequestPurchaseShopItemForSelf = purchase;
  const pcTarget = opt.purchaseOwn === false ? Object.create({ ServerRequestPurchaseShopItemForSelf: purchase }) : {};
  Object.assign(pcTarget, pcProps);
  const pc = E('pc', pcTarget);
  g.buying = opt.noBuying ? undefined : { controller: opt.buyingOther ? {} : pc, active: opt.buyingInactive ? false : true, requests: [], weapons: [], errors: [], originalFactory };
  const cache = new Map();
  if (!opt.emptyCache) {
    for (let i = 0; i < 8; i++) cache.set(10 + i, { weaponId: 10 + i, weaponTag: tag('W'), bodyType: 1, shopItemTag: items[i].ItemTag, shopCategoryTag: items[i].StoreCategory, splitPairItemIndex: 0, bIsPrimary: true });
    for (let k = 1; k <= 8; k++) cache.set(20 + k, { weaponId: 20 + k, weaponTag: tag('W'), bodyType: -1, shopItemTag: items[1].ItemTag, shopCategoryTag: items[1].StoreCategory, splitPairItemIndex: k, bIsPrimary: true });
    for (let i = 0; i < 4; i++) cache.set(31 + i, { weaponId: 31 + i, weaponTag: tag('W'), bodyType: 0, shopItemTag: items[8 + i].ItemTag, shopCategoryTag: items[8 + i].StoreCategory, splitPairItemIndex: 0, bIsPrimary: false });
  }
  const mobx = {
    local: { localPlayerStateStore: { owner: ps, avatarStates: new Map(states.map((s, b) => [101 + b, { avatarId: 101 + b, primaryWeapon: { weaponId: holds[b][0] }, secondaryWeapon: { weaponId: holds[b][1] }, armor: 0 }])),
      primaryAvatar: { avatarId: 101 }, secondaryAvatar: { avatarId: 102 }, activeAvatar: { avatarId: 101 + control }, specialistAvatar: { avatarId: 102 }, generalistAvatar: { avatarId: 101 }, spendableMoney: 9000 } },
    buyMenu: { bStoreDataReady: true, bIsPrimary: true, desiredGeneralistWeaponId: 10, desiredSpecialistWeaponId: 21, ownedPrimaryWeaponIds: [10, 21], ownedSecondaryWeaponIds: [31], ownedGeneralistWeaponId: 10, ownedSpecialistWeaponId: 21,
      actionableGeneralistWeaponId: null, actionableSpecialistWeaponId: null, buyMenuSelectionState: 0, IsWeaponOwned: id => [10, 21].indexOf(id) >= 0 }
  };
  const wrapCls = (name, test) => ({ Cast: o => (o && test(o) ? o : null), Instance: name === 'JS_BuyMenu' ? menu : null, toString: () => name });
  const JS_BuyMenu = wrapCls('JS_BuyMenu', o => o.isBuyMenu), JS_Sponsor = wrapCls('JS_PracticeSponsorSelectMenu', o => o.isSponsorMenu);
  const ctx = {
    GWorld: opt.noWorld ? undefined : { world: true }, LocalRangeController: pc,
    LibJavascript: { GetNetMode: () => opt.netMode || 0 },
    LibGameplay: { GetGameState: () => gs },
    LibSystem: { GetPathName: o => { if (o && o.__name !== undefined && !o.path) return '/Stand/In/' + o.__name; return o.path; } },
    LibScript: { GetHUD: () => hud, GET_FEATURE_FLAG: (n, d) => n === 'BuyMenuV3' ? false : d },
    LibTagData: { GetDisplayName: t => text(gunName(Number(String(t.TagName).split('.')[1]))) },
    ASpectreWeapon: { Cast: o => (o && o.isWeapon ? o : null) },
    UPanelWidget: { Cast: o => (o && o.isPanel ? o : null) },
    USlateBlueprintLibrary: { LocalToAbsolute: (geo) => ({ X: geo.x, Y: geo.y }), GetAbsoluteSize: geo => ({ X: geo.w, Y: geo.h }), GetLocalSize: geo => ({ X: geo.w, Y: geo.h }),
      LocalToViewport: (w, geo) => ({ PixelPosition: { X: geo.x * 1.5, Y: geo.y * 1.5 }, ViewportPosition: { X: geo.x, Y: geo.y } }) },
    UWidgetLayoutLibrary: { GetViewportSize: () => ({ X: 1280, Y: 720 }), GetViewportScale: () => 0.667 },
    FVector2D: { zeroVector: { X: 0, Y: 0 } },
    JS_BuyMenu, JS_PracticeSponsorSelectMenu: JS_Sponsor,
    Date, JSON, Math, Object, Array, String, Number, Map, Set, Error, RegExp
  };
  // The layer's class test, by the stand-in's own class objects.
  g.screensHave = c => g.screens.some(s => (c === JS_BuyMenu ? s.isBuyMenu : c === JS_Sponsor ? s.isSponsorMenu : false));
  layer.IsScreenClassInLayer = c => g.screensHave(c === 'JS_BuyMenu' ? JS_BuyMenu : c === 'JS_PracticeSponsorSelectMenu' ? JS_Sponsor : c);
  g.log.length = 0;
  ctx.global = ctx;
  ctx.debug = { _ShopEconomy: econ, MobXStore: mobx, ShopWeaponDataCache: { weaponIdToShopWeaponDataMap: cache } };
  if (opt.merged) ctx.Merged = {};
  if (g.buying) ctx.localBuying = g.buying;
  ctx.localSponsors = { active: true, initialized: null, errors: [], requests: [] };
  vm.createContext(ctx);
  Object.assign(g, { ctx, pc, ps, gs, hud, menu, sponsorMenu, layer, states, pawns, inv, primaryTab, sidearmTab, tabBar, econ, items, bodyPanelClass, gunButtonClass, primaryGrid, ourFactory });
  g.run = (src, w) => { g.log.length = 0; ctx.scriptStageWord = w; const raw = vm.runInContext(src, ctx); g.raw = raw; if (raw === 'Aux') return raw; return JSON.parse(raw); };
  g.changes = () => g.log.filter(e => e.kind !== 'call' || MUTATORS.has(e.m)).map(e => e.kind === 'call' ? e.on + '.' + e.m : e.kind === 'set' ? e.on + '.' + e.m + '=' + J(e.v) : 'make ' + e.on);
  g.calls = () => g.log.filter(e => e.kind === 'call').map(e => e.m);
  return g;
}

// ---------- the checks
function checks(F, M) {
  let passed = 0; const failed = [];
  const ok = (c, what) => { if (c) passed++; else failed.push(what); };
  const tryit = (what, f) => { try { f(); } catch (e) { failed.push(what + ': threw ' + String(e).slice(0, 160)); } };
  const ascii = s => /^[\x00-\x7e]*$/.test(s);

  // 1. nothing at install: no world, nothing called
  tryit('install', () => {
    for (const src of [F, M]) {
      const g = world({ noWorld: true });
      const r = g.run(src, 'bodies-1');
      ok(r === 'Aux', 'no world gives Aux');
      ok(g.log.length === 0, 'no world: nothing called (' + g.log.length + ')');
    }
  });
  // 2. refusals of the place
  tryit('place', () => {
    for (const [src, w] of [[F, 'bodies-1'], [M, 'open-buy'], [M, 'trial-pair']]) {
      for (const o of [{ netMode: 1 }, { merged: true }, { controllerText: 'MatchController_C_0' }]) {
        const g = world(o);
        const r = g.run(src, w);
        ok(r.refused === 'original standalone range required', 'refused away from the range: ' + J(o) + ' ' + w);
        ok(g.changes().length === 0, 'nothing changed away from the range: ' + J(o) + ' ' + w + ' ' + J(g.changes()));
      }
    }
  });
  // 3. store-facts: every topic, every page; read only; the reads named in its header only
  const TOP = ['bodies', 'inventory', 'state', 'catalog', 'sponsor', 'hud'];
  const pagesOf = {};
  tryit('facts pages', () => {
    const g = world();
    for (const t of TOP) {
      const first = g.run(F, t + '-1');
      ok(!first.error, t + ': no error (' + first.error + ')');
      ok(first.topic === t && first.page === 1 && first.rebuilt === false, t + ': page 1 labelled');
      ok(typeof first.pages === 'number' && first.pages >= 1, t + ': pages given');
      const rows = [];
      for (let n = 1; n <= first.pages + 1; n++) {
        const r = n === 1 ? first : g.run(F, t + '-' + n);
        ok(Buffer.byteLength(g.raw) < MAX_REPLY, t + '-' + n + ': reply under the bound (' + g.raw.length + ')');
        ok(ascii(g.raw), t + '-' + n + ': ASCII');
        ok(g.raw.indexOf('engine object') < 0, t + '-' + n + ': no engine object in the reply');
        ok(r.word === t + '-' + n, t + '-' + n + ': word echoed');
        ok(r['read-only'] === true, t + '-' + n + ': says read-only');
        ok(g.changes().length === 0, t + '-' + n + ': nothing changed ' + J(g.changes()));
        const stray = g.calls().filter(m => !FACTS_READS.has(m));
        ok(stray.length === 0, t + '-' + n + ': only the routines of its header (' + J([...new Set(stray)]) + ')');
        if (n > 1) ok(r['built-at'] === first['built-at'] && r.rebuilt === false, t + '-' + n + ': from page 1\'s reading');
        if (n <= first.pages) { ok(r.beyond === false && r['rows-on-page'] === r.rows.length && r.rows.length > 0, t + '-' + n + ': rows on the page'); rows.push(...r.rows); }
        else ok(r.beyond === true && r.rows.length === 0, t + ': a page past the last is empty');
      }
      ok(rows.length === first['rows-total'], t + ': every row once (' + rows.length + ' of ' + first['rows-total'] + ')');
      ok(J(rows.map(J)) === J([...new Set(rows.map(J))]) || t === 'catalog', t + ': no row twice');
      pagesOf[t] = { first, rows };
    }
    ok(g.ctx.scriptStageWord === '', 'the word cleared');
  });
  tryit('facts content', () => {
    const b = pagesOf.bodies.first.head;
    ok(J(b['valid-order']) === J(['alpha', 'beta', 'omega']) && J(b['valid-ids']) === J([101, 102, 103]), 'bodies: valid order and ids');
    ok(b['in-control'] === 'alpha' && b['next-pawn'] === 'beta' && b['next-state'] === 'beta' && b.active === 'alpha', 'bodies: control, next, active');
    ok(J(b['pawn-by-index']) === J(['alpha', 'beta', 'omega', null]), 'bodies: pawn by index');
    ok(b['max-avatars'] === 3 && b['primary-id'] === 101, 'bodies: max and primary');
    const inv = pagesOf.inventory.rows;
    ok(inv.length === 3 && inv[2].name === 'omega' && inv[2]['slot-1'][0].id === 11 && inv[2]['slot-2'][0].id === 33, 'inventory: omega\'s guns');
    ok(inv[1]['slot-1'][0].name === 'Bolt\u00e9 21', 'inventory: a name outside ASCII arrives escaped and whole');
    ok(inv[0].abilities.length === 2 && inv[0].abilities[1]['preferred-index'] === 1 && inv[0].abilities[1]['item-id'] === 901, 'inventory: abilities by index');
    ok(inv[0].equipment[0]['ability-owner'] === '/Stand/In/AvatarState.AvatarState_C' && inv[2].equipment[0]['ability-avatar'] === '/Stand/In/Pawnomega.Pawnomega_C' && inv[0]['sponsor-items'].length === 1 && inv[2]['sponsor-items'][0] === null && inv[1].role === 3, 'inventory: ability owners, sponsor items, roles: ' + J([inv[0].equipment[0], inv[2]['sponsor-items']]));
    ok(inv[2].armor === 50 && inv[0]['primary-class-id'] === 10 && inv[0]['secondary-class-id'] === 31, 'inventory: armor and classes');
    const s = pagesOf.state.rows;
    const sec = n => s.find(r => r.section === n);
    ok(sec('money').spendable === 9000, 'state: money');
    ok(sec('loadout-initial').valid === true && J(sec('loadout-initial')['primary-weapons']) === J([10, 21, 11]), 'state: initial loadout');
    ok(sec('answers')['game-state-can-show-purchase-menu'] === true && sec('answers')['can-set-player-sponsor'] === true && sec('answers')['is-practice'] === true, 'state: answers');
    ok(sec('roles')['player-state-local'] === 3 && sec('roles')['player-state-authority'] === true && J(sec('roles').bodies) === J([3, 3, 3]) && sec('kinds')['round-valid-kind'] === 'function', 'state: roles and kinds');
    ok(sec('local-buying').active === true && sec('local-buying')['factory-ours'] === true && sec('local-buying')['this-controller'] === true, 'state: our buying step');
    const c = pagesOf.catalog.rows;
    ok(pagesOf.catalog.first.head.items === 12, 'catalog: twelve items');
    const items = c.filter(r => r.kind === 'item');
    ok(items.length === 12 && items[0].weapons.length === 9 && items[0].weapons[3].id === 23 && items[8].weapons[0].slot === 2, 'catalog: items and weapons');
    ok(items[2].price.cost === 700 && items[2].generalist === true && items[2]['specialists-as-item-1'] === true, 'catalog: price, generalist, specialists');
    const spec = c.filter(r => r.kind === 'specialist');
    ok(spec.length === 8 && spec[0].id === 21 && spec[7].id === 28 && spec[4].price.cost === 650 && spec[4]['split-index'] === 5 && J(spec[4]['shop-weapons']) === J([11, 25]) && items[0]['round-valid'] === true, 'catalog: the eight specialists by index');
    ok(c.filter(r => r.kind === 'cached').length === 20 && c.find(r => r.kind === 'cache').size === 20, 'catalog: the cache');
    ok(pagesOf.catalog.first.pages >= 3, 'catalog: spread over pages (' + pagesOf.catalog.first.pages + ')');
    const sp = pagesOf.sponsor;
    ok(sp.first.head.sponsors === 13 && sp.first.head['player-sponsor-name'] === 'Sponsor 3' && sp.rows.length === 13, 'sponsor: thirteen and the player\'s');
    ok(sp.rows[3]['is-player-sponsor'] === true && sp.rows[0].loaded[0]['item-id'] === 700 && sp.rows[0].loaded[0].slot === 16, 'sponsor: loaded classes');
    const h = pagesOf.hud.rows;
    const hs = n => h.find(r => r.section === n);
    ok(hs('player-row')['avatar-rows'] === 3 && J(hs('player-row')['row-names']) === J(['alpha', 'beta', 'omega']) && hs('player-row')['secondary-id'] === 102, 'hud: the player row');
    ok(h.filter(r => r.section === 'avatar-row').length === 3 && h.find(r => r.section === 'avatar-row' && r.name === 'omega')['primary-weapon'] === 11, 'hud: avatar rows');
    ok(J(hs('buy-store')['owned-primary-ids']) === J([10, 21]), 'hud: buy store');
    ok(hs('menu')['buy-menu-v3-flag'] === false && hs('menu')['buy-menu-in-layer'] === false && hs('menu').freeform === true && hs('menu')['buy-menu-is-instance'] === true, 'hud: menu row');
    // (checker) the five kind-only routines: each a function by its kind, none of them called (the stray check above)
    const kinds = sec('kinds');
    ok(['precache-sponsor', 'inventory-by-sponsor', 'active-avatar-changed-add', 'spawn-inventory', 'game-state-spawn-inventory'].every(k => kinds[k] === 'function'), 'state: the five kinds read as functions: ' + J(kinds));
  });
  // (checker) the HUD's menu row tells the two menus apart
  tryit('facts menu row with a menu open', () => {
    for (const [screens, buy, sponsor] of [[['buy'], true, false], [['sponsor'], false, true]]) {
      const g = world({ screens });
      const r = g.run(F, 'hud-1');
      const m = r.rows.find(x => x.section === 'menu');
      ok(m && m['buy-menu-in-layer'] === buy && m['sponsor-menu-in-layer'] === sponsor && g.changes().length === 0, 'hud: menu row with ' + screens[0] + ' open: ' + J(m && [m['buy-menu-in-layer'], m['sponsor-menu-in-layer']]));
    }
  });
  // a failed read in its place
  tryit('facts failed reads', () => {
    let g = world({ throwOn: ['state-alpha.getArmor'] });
    let r = g.run(F, 'inventory-1');
    ok(typeof r.rows[0].armor === 'string' && r.rows[0].armor.indexOf('ERROR: ') === 0 && r.rows[1].armor === 25 && r.rows[0]['slot-1'][0].id === 10, 'a failed read in its place, the rest read');
    g = world({ throwOn: ['gs.GetShopItemsForPlayer'] });
    r = g.run(F, 'catalog-1');
    ok(typeof r.head.items === 'string' && r.head.items.indexOf('ERROR: ') === 0 && !r.error, 'a failed catalog read in its place');
    r = g.run(F, 'bodies-1');
    ok(r.head['in-control'] === 'alpha', 'other topics read on');
    g = world({ throwOn: ['ps.ShopTransactions'] });
    r = g.run(F, 'state-1');
    ok(r.rows.find(x => x.section === 'transactions').error.indexOf('ERROR: ') === 0 && r.rows.find(x => x.section === 'money').spendable === 9000, 'transactions failed, money read');
    g = world({ throwOn: ['*.GetCachedGeometry'], screens: ['buy'] });
    r = g.run(M, 'buy-parts-1');
    ok(!r.error && r.rows.length > 0 && r.rows.some(x => x.g && x.g.error && x.g.error.indexOf('ERROR: ') === 0), 'parts: a failed geometry in its place');
  });
  tryit('facts engine objects and transactions', () => {
    let g = world({ moneyObject: true });
    let r = g.run(F, 'state-1');
    const m = r.rows.find(x => x.section === 'money');
    ok(typeof m.spendable === 'string' && m.spendable.indexOf('engine object') > 0 && g.raw.indexOf('"engine"') < 0, 'an engine object is never written out: ' + J(m));
    g = world({ transactions: [{ ShopItem: { ItemType: { TagName: 'Store.Type.Weapon' }, ItemTag: { TagName: 'Store.Item.2' }, StoreCategory: { TagName: 'Store.Category.Primary' }, SplitPairItemIndex: 3 }, bIsValid: true, bCanRefund: false, NewItemsReceived: [] }] });
    r = g.run(F, 'state-1');
    const t = r.rows.find(x => x.section === 'transaction');
    ok(r.rows.find(x => x.section === 'transactions').count === 1 && t && t.tag === 'Store.Item.2' && t.index === 3 && t.refundable === false && t.valid === true, 'state: a transaction read: ' + J(t));
  });
  // the word
  tryit('facts words', () => {
    const g = world();
    for (const w of ['bodies', 'bodies-0', 'shop-1', 'catalog-x', 'catalog-123']) { const r = g.run(F, w); ok(r.error && r.error.indexOf('unknown word') > 0 && g.changes().length === 0, 'facts: unknown word ' + w); }
    const r = g.run(F, 'catalog-2');
    ok(r.rebuilt === true && r.page === 2, 'facts: a later page without page 1 reads anew and says so');
  });
  // 4. store-menu: the menu words
  tryit('menu words', () => {
    let g = world();
    let r = g.run(M, 'open-buy');
    ok(J(g.changes()) === J(['hud.TogglePurchaseMenu']), 'open-buy calls the toggle only: ' + J(g.changes()));
    ok(r.called === 'hud.TogglePurchaseMenu()' && r.after['buy-menu-in-layer'] === true && r.after['top-is-buy-menu'] === true, 'open-buy: the menu open after');
    r = g.run(M, 'tab-sidearm');
    ok(J(g.changes()) === J(['tab-bar.SelectTab']) && g.log.find(e => e.m === 'SelectTab').a[0] === g.sidearmTab, 'tab-sidearm: the tab bar\'s SelectTab with the sidearm tab: ' + J(g.changes()));
    ok(r.after['active-grid'] === 1 && r.before['active-grid'] === 0, 'tab-sidearm: the grid switched');
    r = g.run(M, 'tab-primary');
    ok(J(g.changes()) === J(['tab-bar.SelectTab']) && g.log.find(e => e.m === 'SelectTab').a[0] === g.primaryTab && r.after['active-grid'] === 0, 'tab-primary: the primary tab');
    r = g.run(M, 'close-buy');
    ok(r.refused && r.refused.indexOf('SaveIfDirty') >= 0 && g.changes().length === 0, 'close-buy refused, nothing called');
    ok(g.screens.length === 1, 'close-buy: the menu still open');
    r = g.run(M, 'open-sponsor');
    ok(r.refused && g.changes().length === 0, 'open-sponsor refused while the buy menu is open');
    r = g.run(M, 'open-buy');
    ok(r.refused && g.changes().length === 0, 'open-buy refused while it is open');
    r = g.run(M, 'close-sponsor');
    ok(r.refused && g.changes().length === 0, 'close-sponsor refused while the buy menu is open');
    ok(!g.log.some(e => e.m === 'SaveIfDirty'), 'no save at any word');
    g = world();
    r = g.run(M, 'open-sponsor');
    ok(J(g.changes()) === J(['hud.ToggleSponsorSelectionScreen']) && r.after['sponsor-menu-in-layer'] === true, 'open-sponsor: the toggle only');
    r = g.run(M, 'open-buy');
    ok(r.refused && g.changes().length === 0, 'open-buy refused while the sponsor menu is open');
    r = g.run(M, 'tab-sidearm');
    ok(r.refused && g.changes().length === 0, 'a tab refused without the buy menu');
    r = g.run(M, 'buy-parts-1');
    ok(r.refused && g.changes().length === 0, 'buy parts refused without the buy menu');
    r = g.run(M, 'open-sponsor');
    ok(r.refused && g.changes().length === 0, 'open-sponsor refused while it is open');
    r = g.run(M, 'close-sponsor');
    ok(J(g.changes()) === J(['hud.ToggleSponsorSelectionScreen', 'layer.ClearScreens']) && r.after['no-screen'] === true, 'close-sponsor: the toggle only (which clears the layer itself), nothing open after: ' + J(g.changes()));
    r = g.run(M, 'close-sponsor');
    ok(r.refused && g.changes().length === 0, 'close-sponsor refused when nothing is open');
    r = g.run(M, 'sponsor-parts-1');
    ok(r.refused && g.changes().length === 0, 'sponsor parts refused without the sponsor menu');
    for (const o of [{ quickBuy: true }, { practice: false }]) {
      g = world(o); r = g.run(M, 'open-buy');
      ok(r.refused && g.changes().length === 0, 'open-buy refused: ' + J(o));
      g = world(Object.assign({ screens: ['buy'] }, o)); r = g.run(M, 'tab-sidearm');
      ok(r.refused && g.changes().length === 0, 'tab refused: ' + J(o));
    }
    g = world({ screens: ['buy'], freeform: false }); r = g.run(M, 'tab-sidearm');
    ok(r.refused && g.changes().length === 0, 'tab refused when not the freeform menu');
    g = world({ screens: ['buy', 'sponsor'] }); r = g.run(M, 'close-sponsor');
    ok(r.refused && g.changes().length === 0, 'close-sponsor refused with the buy menu under it');
    // (checker) the buy menu in the layer but another screen on top of it: no tab, no parts
    for (const w of ['tab-sidearm', 'tab-primary', 'buy-parts-1', 'buy-brief-1']) {
      g = world({ screens: ['buy', 'sponsor'] }); r = g.run(M, w);
      ok(r.refused && g.changes().length === 0, w + ' refused with another screen over the buy menu');
    }
    g = world({ loading: true }); r = g.run(M, 'open-sponsor');
    ok(r.refused && g.changes().length === 0, 'open-sponsor refused while a screen loads');
    g = world({ throwOn: ['layer.GetTopScreen'] }); r = g.run(M, 'open-buy');
    ok(r.refused && g.changes().length === 0, 'open-buy refused when the layer cannot be read');
    g = world(); r = g.run(M, 'state');
    ok(r.found && r.found['no-screen'] === true && g.changes().length === 0, 'state reads only');
    r = g.run(M, 'nonsense');
    ok(r.error && g.changes().length === 0, 'an unknown word');
    ok(g.ctx.scriptStageWord === '', 'the menu word cleared');
  });
  // the parts
  tryit('menu parts', () => {
    const g = world({ screens: ['buy'] });
    const first = g.run(M, 'buy-parts-1');
    ok(!first.error && !first.refused && first.pages >= 2, 'buy parts: pages (' + first.pages + ')');
    const rows = [];
    for (let n = 1; n <= first.pages + 1; n++) {
      const r = n === 1 ? first : g.run(M, 'buy-parts-' + n);
      ok(Buffer.byteLength(g.raw) < MAX_REPLY && ascii(g.raw), 'buy-parts-' + n + ': under the bound, ASCII (' + g.raw.length + ')');
      ok(g.changes().length === 0, 'buy-parts-' + n + ': nothing changed ' + J(g.changes()));
      if (n <= first.pages) { rows.push(...r.rows); ok(r['rows-on-page'] === r.rows.length && r.page === n && r.kind === 'buy-parts', 'buy-parts-' + n + ': labelled'); if (n > 1) ok(r['built-at'] === first['built-at'], 'buy-parts-' + n + ': from page 1'); }
      else ok(r.beyond === true && r.rows.length === 0, 'buy parts: past the last page');
    }
    ok(rows.length === first['rows-total'], 'buy parts: every row once');
    const p = n => rows.find(r => r.p === n);
    for (let k = 1; k <= 16; k++) ok(p('gun-' + k) && typeof p('gun-' + k).id === 'number' && J(p('gun-' + k).g.a) !== undefined && p('gun-' + k).column === Math.floor((k - 1) / 4), 'gun-' + k + ': row with id, place, column');
    ok(p('gun-1').id === 21 && p('gun-1').index === 1 && p('gun-9').id === 10 && p('gun-9').index === 0 && p('gun-1')['owned-in-store'] === true && p('gun-2')['owned-in-store'] === false, 'guns: ids, indexes, owned');
    ok(p('gun-1').name === 'Bolt\u00e9 21', 'guns: names');
    ok(Array.isArray(p('gun-2').g.a) && Array.isArray(p('gun-2').g.s) && Array.isArray(p('gun-2').g.l) && Array.isArray(p('gun-2').g.px) && p('gun-2').g.px[0] === p('gun-2').g.a[0] * 1.5, 'geometry: four readings');
    for (let k = 1; k <= 4; k++) ok(p('sidearm-' + k) && p('sidearm-' + k).id === 30 + k, 'sidearm-' + k);
    ok(p('body-1')['display-type'] === -1 && p('body-2')['display-type'] === 1 && p('body-1')['body-name'] === 'You' && p('body-1')['index-in-parent'] === 0 && p('body-2')['index-in-parent'] === 1 && p('body-1')['parent-children'] === 2, 'body panels');
    ok(p('primary-tab').selected === true && p('sidearm-tab').selected === false && p('money-text').text === '9000', 'tabs and money');
    ok(p('equipment-1') && p('armor-light') && p('armor-text-secondary').text === '50', 'equipment and armor');
    ok(rows.some(r => r.p === 'main-area/1/0') && rows.some(r => r.p === 'body-panels-parent/0'), 'children to depth');
    ok(p('requests-overlay') && p('requests-overlay').missing === 'ERROR: undefined (no such member, or no value)', 'an absent member said in its place');
    ok(first.head.viewport.size[0] === 1280 && first.head['in-control'] === 'alpha' && first.head.money === 9000, 'parts head');
    const b = g.run(M, 'buy-brief-1');
    const brows = b.rows.slice();
    for (let n = 2; n <= b.pages; n++) { brows.push(...g.run(M, 'buy-brief-' + n).rows); ok(g.changes().length === 0 && Buffer.byteLength(g.raw) < MAX_REPLY, 'brief-' + n + ': nothing changed, under the bound'); }
    ok(!b.refused && brows.length === b['rows-total'] && brows.some(r => r.p === 'gun-16') && brows.some(r => r.p === 'sidearm-4') && !brows.some(r => r.p === 'equipment-1'), 'brief: the short reading (' + brows.length + ' rows, ' + b.pages + ' pages)');
    const s = world({ screens: ['sponsor'] });
    const sr = s.run(M, 'sponsor-parts-1');
    const srows = [];
    for (let n = 1; n <= sr.pages; n++) srows.push(...(n === 1 ? sr : s.run(M, 'sponsor-parts-' + n)).rows);
    ok(!sr.refused && srows.filter(r => /^tile-/.test(r.p)).length === 13 && s.changes().length === 0, 'sponsor parts: thirteen tiles, nothing changed');
    const t3 = srows.find(r => r.p === 'tile-3');
    ok(t3.highlighted === true && t3.sponsor === 'Sponsor 3' && t3.column === 3 && srows.find(r => r.p === 'tile-4').highlighted === false, 'sponsor parts: tile content');
    ok(srows.find(r => r.p === 'sponsor-name').text === 'Sponsor 3', 'sponsor parts: the name');
  });
  // 5. the trials
  tryit('trial-make', () => {
    const g = world({ screens: ['buy'] });
    const r = g.run(M, 'trial-make');
    ok(J(g.changes()) === J(['make BuyMenuBodyStatus', 'make FreeformWeaponButton']), 'trial-make: two objects made, nothing else: ' + J(g.changes()));
    const mk = g.log.filter(e => e.kind === 'make');
    ok(mk[0].a[0] === g.menu && mk[1].a[0] === g.primaryGrid, 'trial-make: the outers');
    ok(r.made[0].made === true && r.made[0].present === 4 && r.made[0].of === 16 && r.made[1].present === 4 && r.made[1]['let-go'] === true && r.made[0]['display-type'] === 0, 'trial-make: members reported');
    ok(J(r.before) === J(r.after), 'trial-make: nothing of the bodies or money changed');
  });
  tryit('trial-give', () => {
    let g = world({ screens: ['buy'] });
    let r = g.run(M, 'trial-give');
    const ch = g.changes();
    const want = ['pc.Role=3', 'pawn-alpha.Role=3', 'pawn-beta.Role=3', 'pawn-omega.Role=3', 'econ.GiveWeaponToPawn', 'pc.Role=1', 'pawn-alpha.Role=2', 'pawn-beta.Role=2', 'pawn-omega.Role=2'];
    ok(J(ch) === J(want), 'trial-give: the calls ' + J(ch));
    ok(g.given && g.given.body === 2 && g.given.id === 22 && J(g.given.roles) === J([3, 3, 3, 3]), 'trial-give: gun 22 (item 0\'s first gun no body holds) to omega under Role 3: ' + J(g.given));
    ok(r.target.name === 'omega' && r['roles-restored'] === true && r.after.bodies[2]['slot-1'][0] === 22 && r.before.bodies[2]['slot-1'][0] === 11 && r.result.received === 22, 'trial-give: reported');
    ok(r.after.money === r.before.money, 'trial-give: no money');
    // (checker) the factory called as our buying step's purchase calls it: the pawn, the gun's class, no modifiers
    const gv = g.log.filter(e => e.m === 'GiveWeaponToPawn');
    ok(gv.length === 1 && gv[0].a.length === 4 && gv[0].a[0] === g.pawns[2] && gv[0].a[1] && gv[0].a[1].cdo && gv[0].a[1].cdo.getWeaponId() === 22 && gv[0].a[2] === null && gv[0].a[3] === null,
      'trial-give: GiveWeaponToPawn(omega\'s pawn, the class of gun 22, null, null) once');
    g = world({ control: 2 }); r = g.run(M, 'trial-give');
    ok(g.given && g.given.body === 0 && r.target['beyond-first-two'] === false, 'trial-give: omega in control: another body');
    for (const o of [{ noBuying: true }, { buyingInactive: true }, { buyingOther: true }, { factory: 'original' }]) {
      g = world(o); r = g.run(M, 'trial-give');
      ok(r.refused && g.changes().length === 0, 'trial-give refused: ' + J(o));
    }
    g = world({ holds: [[10, 11, 12, 13, 14, 15, 16, 17], [21, 22, 23, 24], [25, 26, 27, 28]] }); r = g.run(M, 'trial-give');
    ok(r.refused && g.changes().length === 0, 'trial-give refused when every primary gun is held');
    g = world({ throwOn: ['econ.GiveWeaponToPawn'] }); r = g.run(M, 'trial-give');
    ok(r.refused || (r['give-error'] && r['roles-restored'] === true), 'trial-give: roles restored after a failure');
  });
  tryit('trial-pair', () => {
    let g = world({ screens: ['buy'] });
    let r = g.run(M, 'trial-pair');
    const ch = g.changes();
    ok(J(ch) === J(['ps.TransactionIndex=-1', 'pc.ServerRequestPurchaseShopItemForSelf']), 'trial-pair: the calls ' + J(ch));
    const call = g.log.find(e => e.m === 'ServerRequestPurchaseShopItemForSelf');
    ok(call && call.a[0].TagName === 'Store.Item.2' && call.a[1].TagName === 'Store.Category.Primary' && call.a[2] === 2, 'trial-pair: the cheapest pair not held (item 2, index 2): ' + J(call && call.a));
    ok(r.pair.generalist === 12 && r.pair.specialist === 22 && r.pair.cost === 720, 'trial-pair: reported pair');
    ok(r.before.money === 9000 && r.after.money === 8280 && r.after['valid-transactions'] === 1 && r.after['buying-requests'] === 1, 'trial-pair: before and after');
    g = world({ transactions: [{ ShopItem: { ItemType: { TagName: 'T' }, ItemTag: { TagName: 'Store.Item.2' }, StoreCategory: { TagName: 'Store.Category.Primary' }, SplitPairItemIndex: 2 }, bIsValid: true, bCanRefund: true, NewItemsReceived: [] }] });
    r = g.run(M, 'trial-pair');
    ok(r.pair && !(r.pair.generalist === 12 && r.pair.specialist === 22) && r.pair.cost === 730, 'trial-pair: a pair already bought is not bought again: ' + J(r.pair));
    g = world({ emptyCache: true }); r = g.run(M, 'trial-pair');
    ok(r.refused && r.refused.indexOf('empty') >= 0, 'trial-pair: an empty cache said as such');
    for (const o of [{ noBuying: true }, { buyingInactive: true }, { buyingOther: true }, { purchaseOwn: false }, { emptyCache: true }]) {
      g = world(o); r = g.run(M, 'trial-pair');
      ok(r.refused && g.changes().length === 0, 'trial-pair refused: ' + J(o));
    }
    g = world({ holds: [[10, 11, 12, 13, 14, 15, 16, 17], [21, 22, 23, 24], [25, 26, 27, 28]] }); r = g.run(M, 'trial-pair');
    ok(r.refused && g.changes().length === 0, 'trial-pair refused when no pair is free');
  });
  return { passed, failed };
}

// ---------- planted faults: [name, file ('F' or 'M'), from, to]
const FAULTS = [
  ['F: no refusal away from the range', 'F', "if(LibJavascript.GetNetMode(GWorld)!==0||", "if(false&&LibJavascript.GetNetMode(GWorld)!==0||"],
  ['F: no Aux without a world', 'F', "if(typeof GWorld==='undefined')return 'Aux';", ""],
  ['F: the word not cleared', 'F', "global.scriptStageWord='';", ""],
  ['F: a page budget past the bound', 'F', "ROWS_BUDGET=5400", "ROWS_BUDGET=9000"],
  ['F: a row lost at a page boundary', 'F', "if(cur.length&&size+s.length+1>ROWS_BUDGET){pages.push(cur);cur=[];size=headText.length;}cur.push(s);", "if(cur.length&&size+s.length+1>ROWS_BUDGET){pages.push(cur);cur=[];size=headText.length;continue;}cur.push(s);"],
  ['F: later pages read anew', 'F', "const fresh=t&&n>1&&Date.now()-t.at<=CACHE_MS;", "const fresh=false;"],
  ['F: no escape outside ASCII', 'F', "const ascii=t=>t.replace(/[\\u007f-\\uffff]/g,c=>'\\\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));", "const ascii=t=>t;"],
  ['F: a failed read stops the topic', 'F', "const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};", "const q=f=>{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;};"],
  ['F: a page past the last not empty', 'F', "const mine=n<=t.pages.length?t.pages[n-1]:[];", "const mine=t.pages[Math.min(n,t.pages.length)-1];"],
  ['F: bodies named by the valid order', 'F', "c.nameOf=s=>{const i=c.states.indexOf(s);", "c.nameOf=s=>{const i=c.states.slice().reverse().indexOf(s);"],
  ['F: a setter called (the money)', 'F', "rows.push({section:'money',spendable:q(()=>ps.GetSpendableAmountMoney())", "rows.push({section:'money',set:q(()=>{ps.TransactionIndex=-1;return 1;}),spendable:q(()=>ps.GetSpendableAmountMoney())"],
  ['F: a menu opened while reading the HUD', 'F', "const menu=usable(H)?q(()=>H.BuyMenu):H;", "const menu=usable(H)?q(()=>{H.TogglePurchaseMenu();return H.BuyMenu;}):H;"],
  ['F: the specialists from index 0', 'F', "for(let k=1;k<=8;k++){", "for(let k=0;k<8;k++){"],
  ['F: the specialists priced by item 0', 'F', "gs.GetShopItemForPlayer(ps,items[1].ItemTag,items[1].StoreCategory,k)", "gs.GetShopItemForPlayer(ps,items[0].ItemTag,items[0].StoreCategory,k)"],
  ['F: the in-control body not read', 'F', "'in-control':c.pawnName(control),", "'in-control':c.pawnName(nextPawn),"],
  ['F: a reply label not hyphenated', 'F', "out['rows-on-page']=mine.length;", "out.rowsOnPage=mine.length;"],
  ['F: an engine object written out', 'F', "if(engine||d>10)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,60);", "if(d>10)return 'ERROR: deep';if(engine)return v.toJSON();"],
  ['F: the transactions not read', 'F', "const tx=q(()=>list(ps.ShopTransactions));", "const tx=q(()=>list(ps.ShopTransactionz));"],
  ['M: open-buy without the screen guard', 'M', "if(!f['no-screen'])return refuse('a screen is in the menu layer, or it could not be read',f);", ""],
  ['M: open-buy without the practice guard', 'M', "if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);\n  out['can-show']", "out['can-show']"],
  ['M: the guard reads the quick buy tab as shown', 'M', "const safeTabs=f=>f['is-practice']===true&&f['quick-buy-shown']===false;", "const safeTabs=f=>f['is-practice']===true;"],
  ['M: close-buy built (the toggle)', 'M', "else if(word==='close-buy'){out.refused=", "else if(word==='close-buy'){H.TogglePurchaseMenu();out.refused="],
  ['M: the tab by the wrong routine', 'M', "menu.Tabs.SelectTab(t);return true;", "t.OnTabSelected&&t.OnTabSelected.Broadcast(t);menu.WeaponTabsSwitcher.SetActiveWidgetIndex(sidearm?1:0);return true;"],
  ['M: the tabs swapped', 'M', "const t=sidearm?menu.SidearmTab:menu.PrimaryTab;", "const t=sidearm?menu.PrimaryTab:menu.SidearmTab;"],
  ['M: a tab without the menu open', 'M', "if(f['buy-menu-in-layer']!==true||f['top-is-buy-menu']!==true)return refuse('the buy menu is not the screen in the layer',f);\n  if(f.freeform", "if(f.freeform"],
  ['M: a tab in the old menu', 'M', "if(f.freeform!==true)return refuse('not the freeform menu',f);", ""],
  ['M: open-sponsor while loading', 'M', "if(!f['no-screen']||f.loading!==false)", "if(!f['no-screen'])"],
  ['M: close-sponsor over the buy menu', 'M', "if(f['sponsor-menu-in-layer']!==true||f['buy-menu-in-layer']!==false)", "if(f['sponsor-menu-in-layer']!==true)"],
  ['M: close-sponsor by clearing the layer', 'M', "out.called='hud.ToggleSponsorSelectionScreen()';\n  out.result=q(()=>{H.ToggleSponsorSelectionScreen();return true;});\n  out.after=found();\n }\n\n", "out.called='hud.ToggleSponsorSelectionScreen()';\n  out.result=q(()=>{layer.ClearScreens();return true;});\n  out.after=found();\n }\n\n"],
  ['M: parts without the menu open', 'M', "if(sponsorKind?f['sponsor-menu-in-layer']!==true:(f['buy-menu-in-layer']!==true||f['top-is-buy-menu']!==true))return refuse(", "if(false)return refuse("],
  ['M: parts page budget past the bound', 'M', "ROWS_BUDGET=5400", "ROWS_BUDGET=12000"],
  ['M: parts later pages read anew', 'M', "if(!(t&&n>1&&Date.now()-t.at<=CACHE_MS)){", "if(true){"],
  ['M: the gun buttons in the wrong column', 'M', "rows.push(gunRow('gun-'+(k+1),b,{column:Math.floor(k/4),'row-in-column':k%4}));", "rows.push(gunRow('gun-'+(k+1),b,{column:k%4,'row-in-column':Math.floor(k/4)}));"],
  ['M: no viewport pixel place', 'M', "px:q(()=>{const r=USlateBlueprintLibrary.LocalToViewport(GWorld,g,FVector2D.zeroVector);return v2(r.PixelPosition);})", "px:null"],
  ['M: no children of the main area', 'M', "children(rows,'main-area',q(()=>M.MainArea),2);", ""],
  ['M: the sponsor tiles not read', 'M', "if(typeof n==='number')for(let i=0;i<n&&i<40&&within();i++){", "if(typeof n==='number')for(let i=0;i<0;i++){"],
  ['M: the highlighted tile by the wrong state', 'M', "highlighted:usable(icon)?q(()=>icon.GetVisibility()===4):icon", "highlighted:usable(icon)?q(()=>icon.GetVisibility()===1):icon"],
  ['M: trial-make adds the panel to the screen', 'M', "r.parent=cls(q(()=>w.GetParent()));", "q(()=>outer.AddChild(w));r.parent=cls(q(()=>w.GetParent()));"],
  ['M: trial-make with the menu as the gun button\'s outer', 'M', "make('gun-button',g1,grid,GUN)", "make('gun-button',g1,menu,GUN)"],
  ['M: trial-give to the body in control', 'M', "const waiting=states.filter(s=>q(()=>s.getPawn())!==ctl&&usable(q(()=>s.getPawn())));", "const waiting=states.filter(s=>usable(q(()=>s.getPawn())));"],
  ['M: trial-give not past the first two', 'M', "const target=later.length?later[0]:waiting[0];", "const target=waiting[0];"],
  ['M: trial-give a gun already held', 'M', "if(typeof id==='number'&&held.indexOf(id)<0&&", "if(typeof id==='number'&&"],
  ['M: trial-give without the role lift', 'M', "   for(const a of actors)a.Role=3;\n", ""],
  ['M: trial-give roles not restored', 'M', "finally{actors.forEach((a,i)=>{try{a.Role=roles[i];}catch(e){}});}", "finally{}"],
  ['M: trial-give by the original factory', 'M', "if(!usable(econ)||econ.GiveWeaponToPawn===b.originalFactory||", "if(!usable(econ)||"],
  ['M: trial-give without our buying step', 'M', "const econ=q(()=>global.debug._ShopEconomy);\n  if(!b||b.active!==true||b.controller!==pc)return refuse('our buying step is not installed and active for this controller',found());", "const econ=q(()=>global.debug._ShopEconomy);"],
  ['M: trial-pair without the transaction index', 'M', "   ps.TransactionIndex=-1;\n", ""],
  ['M: trial-pair the dearest pair', 'M', "if(!best||d.cost<best.cost)", "if(!best||d.cost>best.cost)"],
  ['M: trial-pair a held gun', 'M', "if(held.indexOf(g.weaponId)>=0||held.indexOf(s.weaponId)>=0)continue;", "if(held.indexOf(g.weaponId)>=0)continue;"],
  ['M: trial-pair a pair already bought', 'M', "if(!failed(tx)&&tx.some(t=>t[0]===tg&&t[1]===s.splitPairItemIndex))continue;", ""],
  ['M: trial-pair the generalist\'s index', 'M', "result=pc.ServerRequestPurchaseShopItemForSelf(best.g.shopItemTag,best.g.shopCategoryTag,best.s.splitPairItemIndex);", "result=pc.ServerRequestPurchaseShopItemForSelf(best.g.shopItemTag,best.g.shopCategoryTag,best.g.splitPairItemIndex);"],
  ['M: trial-pair the specialist\'s tag', 'M', "result=pc.ServerRequestPurchaseShopItemForSelf(best.g.shopItemTag,best.g.shopCategoryTag,best.s.splitPairItemIndex);", "result=pc.ServerRequestPurchaseShopItemForSelf(best.s.shopItemTag,best.g.shopCategoryTag,best.s.splitPairItemIndex);"],
  ['M: trial-pair twice', 'M', "  out['purchase-error']=error;", "  try{pc.ServerRequestPurchaseShopItemForSelf(best.g.shopItemTag,best.g.shopCategoryTag,best.s.splitPairItemIndex);}catch(e){}\n  out['purchase-error']=error;"],
  ['M: trial-pair with an empty cache', 'M', "if(!cache.length)return refuse(", "if(false)return refuse("],
  ['M: trial-pair not our purchase request', 'M', "if(!usable(own)||typeof own.value!=='function')return refuse(", "if(false)return refuse("],
  ['M: trial-pair with the refund routine', 'M', "result=pc.ServerRequestPurchaseShopItemForSelf(", "q(()=>pc.ServerRequestRefundForItemType(1));result=pc.ServerRequestPurchaseShopItemForSelf("],
  ['M: a reply label not hyphenated', 'M', "out['rows-on-page']=mine.length;", "out.rowsOnPage=mine.length;"],
  ['M: the word not cleared', 'M', "global.scriptStageWord='';", ""],
  // (checker) faults of the independent check
  ['M: trial-give with a modifier argument', 'M', "result=econ.GiveWeaponToPawn(pawn,gun.k,null,null);", "result=econ.GiveWeaponToPawn(pawn,gun.k,{GameplayTags:[]},null);"],
  ['M: trial-give past the first valid avatar only', 'M', "const later=waiting.filter(s=>valid.indexOf(s)>=2);", "const later=waiting.filter(s=>valid.indexOf(s)>=1);"],
  ['M: trial-give a sidearm', 'M', "if(typeof cat!=='string'||cat.indexOf('Primary')<0)continue;", "if(typeof cat!=='string'||cat.indexOf('Primary')>=0)continue;"],
  ['M: trial-pair generalists as specialists', 'M', "specs=prim.filter(e=>q(()=>e.splitPairItemIndex)>0);", "specs=prim.filter(e=>q(()=>e.splitPairItemIndex)>=0);"],
  ['M: open-sponsor by the buy menu\'s toggle', 'M', "out.result=q(()=>{H.ToggleSponsorSelectionScreen();return true;});\n  out.after=found();\n }\n function closeSponsor(){", "out.result=q(()=>{H.TogglePurchaseMenu();return true;});\n  out.after=found();\n }\n function closeSponsor(){"],
  ['M: a tab with another screen over the buy menu', 'M', "if(f['buy-menu-in-layer']!==true||f['top-is-buy-menu']!==true)return refuse('the buy menu is not the screen in the layer',f);\n  if(f.freeform", "if(f['buy-menu-in-layer']!==true)return refuse('the buy menu is not the screen in the layer',f);\n  if(f.freeform"],
  ['F: the HUD row\'s buy menu read by the sponsor class', 'F', "'buy-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_BuyMenu)):layer,", "'buy-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_PracticeSponsorSelectMenu)):layer,"],
  ['F: a kind-only routine called (precache)', 'F', "'precache-sponsor':q(()=>typeof pc.Client_PrecacheSponsor)", "'precache-sponsor':q(()=>typeof pc.Client_PrecacheSponsor())"],
  ['F: the active-avatar event subscribed', 'F', "'active-avatar-changed-add':q(()=>typeof ps.OnActiveAvatarChanged.Add)", "'active-avatar-changed-add':q(()=>typeof ps.OnActiveAvatarChanged.Add(()=>0))"]
];

const main = checks(FACTS, MENU);
for (const f of main.failed) console.log('FAIL ' + f);
let caught = 0, placed = 0;
for (const [name, which, from, to] of FAULTS) {
  const src = which === 'F' ? FACTS : MENU;
  if (src.split(from).length !== 2) { console.log('FAULT NOT PLACED (the text is not found once): ' + name); continue; }
  placed++;
  const bad = src.replace(from, () => to);
  const r = which === 'F' ? checks(bad, MENU) : checks(FACTS, bad);
  if (r.failed.length) { caught++; console.log('fault caught: ' + name + ' -> ' + r.failed.length + ' check(s) fail, first: ' + r.failed[0].slice(0, 120)); }
  else console.log('FAULT NOT CAUGHT: ' + name);
}
const ok = !main.failed.length && caught === FAULTS.length && placed === FAULTS.length;
console.log(main.passed + ' passed, ' + main.failed.length + ' failed; ' + caught + ' of ' + FAULTS.length + ' faults caught' + (ok ? '' : ' -- NOT CLEAN'));
process.exit(ok ? 0 : 1);
