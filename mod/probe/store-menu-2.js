// PROBE, for an unattended test session only (three bodies, the store: session store2). Not part of any build and
// not a step of the range setup. Version 2 of mod/probe/store-menu.js (session store1; that file stays as it was). It
// opens and reads the game's own buy menu and practice sponsor menu by the game's own routines, and, last in a session
// only, makes its trials. It adds no listener and starts no timer; what it keeps is its own note global.storeMenu2
// (the rows of the last parts reading, as text, for its pages; the place trial's panel and its readings of before).
// Study: tools/pending/three-body/store/study-2026-12-11.md. Terms: tools/pending/three-body/store/terms2.md.
// Reader: tools/read-store2.py. Offline test: tools/test-store2-probes.cjs.
//
// What changed from version 1, and why (MEASURED in store1's replies, logs/feel-store1-script-*.json):
//   - The game's gun ids are text ('weapon_ar_burst'), not numbers. Version 1 took only a number for an id (heldIds,
//     the give choice, owned): the guns held read as none and no catalog gun was taken, so trial-give refused with "no
//     primary gun of the catalog that no body holds" although every body held only a pistol. An id is now a non-empty
//     text that is not an error text (or a number). trial-give says how it chose ('choice').
//   - A new trial, place (four words, LAST in a session): a third body panel made of the class of the two, added to the
//     row that holds them by the routine the game's script uses for that kind of row, read, then taken out again.
// Words (global.scriptStageWord):
//   state            (default) reads only: which menu is in the HUD's menu layer, the top screen, the guards below.
//   open-buy         the buy menu exactly as its key opens it: hud.TogglePurchaseMenu() (bundle 95235-95237, 100967-
//                    100985; it checks CanShowPurchaseMenu itself). Refused unless no screen is in the layer, the HUD
//                    says practice and the menu's shouldDisplayQuickBuyTab() answers false: the tab the menu selects
//                    as it opens runs setQuickBuyTabActive, whose saveRecommendedMode returns before writing anything
//                    to the save game only when shouldDisplayQuickBuyTab() is false (bundle 116859-116881).
//   close-buy        NOT BUILT, always refused: the buy menu's OnExit calls the save game's SaveIfDirty (bundle
//                    117145), a routine that can write the player's saved settings; this probe never calls it. A
//                    session that opens the buy menu leaves it open and ends without a leave.
//   tab-sidearm, tab-primary
//                    the menu's own tab selection: menu.Tabs.SelectTab(tab) (JS_TabBarWidget.SelectTab, 193779; the
//                    call the menu's Construct makes, 117005), whose OnTabSelected handler (116915-116934) switches the
//                    weapon grid and the two body panels. Refused unless the buy menu is in the layer, it is the
//                    freeform menu and shouldDisplayQuickBuyTab() answers false (the same guard as open-buy).
//   open-sponsor     the practice sponsor menu exactly as F2 opens it: hud.ToggleSponsorSelectionScreen() (95232-95234,
//                    101138-101150; setScreenAsync: the menu appears a moment later). Refused unless no screen is in
//                    the layer and the layer is not loading one.
//   close-sponsor    the same toggle (it clears the layer, 101143-101145). Refused unless the sponsor menu is in the
//                    layer and the buy menu is not.
//   buy-parts-N      page N of the open buy menu's parts: every bound member the study names (A F5), the sixteen gun
//                    buttons, the four sidearm buttons, the tabs, the money texts, the equipment and armor buttons,
//                    the two body panels with what they show, and the children (to depth 2) of the main area, of
//                    the panel that holds the body panels, of the purchasing and the equipment containers. Each row:
//                    path, class, the parent's class, the slot's class, visibility, and the geometry: 'a' the
//                    top-left in absolute (desktop) units by USlateBlueprintLibrary.LocalToAbsolute(geometry, 0)
//                    (bundle 178327), 's' the size by GetAbsoluteSize (not used in the bundle), 'l' the local size by
//                    GetLocalSize (192440), 'px' the top-left in viewport pixels by LocalToViewport (not used in the
//                    bundle); the geometry is the widget's GetCachedGeometry() (192440), the one of its last paint.
//                    The head gives the viewport's size and scale (UWidgetLayoutLibrary GetViewportSize and
//                    GetViewportScale, not used in the bundle) and the money; GetChildIndex is not used in the bundle
//                    either. A routine the bundle does not use is read in its guard: absent, its place says ERROR.
//                    Page 1 reads anew; later pages use page 1's note when at most 120 s old.
//   buy-brief-N      page N of a short reading of the open buy menu: the tabs, the active grid, the two body panels,
//                    the sixteen gun buttons, the four sidearm buttons, the money texts.
//   sponsor-parts-N  page N of the open sponsor menu's parts: its tiles (class, slot row and column, the sponsor they
//                    stand for, whether the selected icon shows), the name text and the three ability widgets.
//   trial-make       LAST IN A SESSION. One instance of the body panel's class and one of a gun button's class, made
//                    the game's own way, new <class>(<outer>) (the bundle's pattern, 118325, 178140): which bound
//                    members exist on each; never added to any panel or to the screen; then let go.
//   trial-give       LAST IN A SESSION. ONE gun no body holds (the first gun, in the catalog's order, of the first
//                    primary item whose weapon class's default object gives a text id that no body holds and is a
//                    weapon by ASpectreWeapon.Cast, the test our buying step's factory itself makes, restore-local-
//                    buying.js 20), given to a body that is not in control and not among
//                    the first two valid avatars (if there is one; else another body not in control), through the
//                    factory our buying step installs (mod/restore-local-buying.js 16-39, reached as
//                    global.debug._ShopEconomy.GiveWeaponToPawn, the only way: study, checker's objection to A R5)
//                    under the conditions that step gives a gun inside a purchase (its dispatch, 40-54: Role 3 on
//                    the controller and every pawn for the synchronous call only, restored in finally). No price, no
//                    transaction, no money.
//   trial-pair       LAST IN A SESSION. ONE purchase exactly as the freeform menu sends it (dispatchBuyCommand,
//                    bundle 182313-182322: ps.TransactionIndex=-1, then pc.ServerRequestPurchaseShopItemForSelf(the
//                    generalist's shop item tag and category, the specialist's split index), both read from the game's
//                    own weapon-data cache), which our buying step routes to ps.HandleServerRequestPurchaseShopItem;
//                    the cheapest pair by the game's own price reading (GetRelativePurchaseDataForStoreItem, 44007)
//                    whose two guns no body holds and that is not a valid transaction already.
//   place-add        LAST IN A SESSION (the place trial, 1 of 4). Refused unless the buy menu is the top screen of the
//                    layer, it is the freeform menu, the HUD says practice and shouldDisplayQuickBuyTab() is false (the
//                    guard of the tab words), no panel of an earlier place-add is still out, both body panels have the
//                    same parent, that parent's class is UMG's HorizontalBox and it holds exactly the two panels, at
//                    0 and 1. Then: the parent, the two panels and the primary gun grid read (their places, sizes and
//                    slots); new <the body panel's class>(menu) (as trial-make, 118325); parent.AddChildToHorizontalBox
//                    (panel) (the game's way to add to such a row, 118327 in the buy menu's own item list, 146109);
//                    on the slot it returns, the second panel's padding, size and horizontal alignment set by the slot's
//                    own setters as the game's script sets them (SetPadding 118328, SetSize 146116, SetHorizontal-
//                    Alignment 146112), read from the second panel's slot (UHorizontalBoxSlot.Cast, 93706). Nothing
//                    else of the panel is set: no player state (SetPlayerState would start a reaction, 121412), no
//                    display type. The panel is kept in the note until place-remove.
//   place-read       reads only: the parent, every child of it (at most four) with its place, size and slot, the
//                    primary gun grid, the main area; with a panel out, which child it is.
//   place-remove     parent.RemoveChild(panel) (the game's way, 60624, 91925, 124567); refused unless the panel of place-add is
//                    still a child of that parent. Then the note lets the panel go; what was read before stays.
//   place-check      reads only: the parent's children and the places and sizes of the two panels, the parent and the
//                    grid, compared with the reading of before place-add (each within 0.5 units).
// trial-make, trial-give and trial-pair report what they did and the bodies' guns, the money and our buying step's
// counts before and after; the place words report the parent's children, places and sizes.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names in script text, string
// literals included; members are reached through code (m=>m.Name), never through a name in a string.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const PROBE='store-menu-2',VERSION=2,MAX_REPLY=7000,ROWS_BUDGET=5400,ROW_MAX=5200,LIMIT_MS=2500,CACHE_MS=120000,MAX_ROWS=220,MAX_CHILDREN=24;
 const NAMES=['alpha','beta','omega'];
 const began=Date.now();
 const within=()=>Date.now()-began<=LIMIT_MS;
 const out={probe:PROBE,version:VERSION,word:word.slice(0,60)};
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const usable=v=>v!==null&&v!==undefined&&!failed(v);
 // A gun id: the game's ids are text ('weapon_ar_burst', MEASURED in store1); a number is taken too.
 const gunId=v=>(typeof v==='string'&&v.length>0&&!failed(v))||(typeof v==='number'&&isFinite(v));
 const ascii=t=>t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const short=(v,n)=>v===null||v===undefined?v:String(v).slice(0,n||120);
 const r1=v=>typeof v==='number'?Math.round(v*10)/10:v;
 const list=v=>Array.from(v);
 const path=o=>{if(!usable(o))return o===undefined?null:o;try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,140);}catch(e){}return short(o,140);};
 const cls=o=>{if(!usable(o))return o===undefined?null:o;const c=q(()=>LibSystem.GetPathName(o.GetClass()));if(typeof c==='string'&&!failed(c)&&c)return c.slice(0,140);return 'object-text: '+String(o).replace(/^\[/,'').replace(/\]$/,'').split(' ')[0].slice(0,90);};
 const tagName=t=>q(()=>usable(t)?String(t.TagName).slice(0,90):t);
 const ftext=t=>q(()=>{if(!usable(t))return t;return String(typeof t.ToString==='function'?t.ToString():t).slice(0,80);});
 const textOf=w=>usable(w)?ftext(q(()=>w.GetText())):w;
 const vis=w=>usable(w)?q(()=>w.GetVisibility()):w;
 const clean=(v,d)=>{
  if(v===null||typeof v!=='object')return v;
  let engine=false;
  try{engine=typeof v.toJSON==='function';}catch(e){engine=true;}
  if(engine||d>10)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,60);
  if(Array.isArray(v))return v.map(x=>clean(x,d+1));
  const o={};
  for(const k of Object.keys(v))o[k]=clean(v[k],d+1);
  return o;
 };
 const say=o=>{let s;try{s=ascii(JSON.stringify(clean(o,0)));}catch(e){s=ascii(JSON.stringify({probe:PROBE,word:out.word,error:bad(e)}));}return s;};
 const finish=()=>{
  out['elapsed-ms']=Date.now()-began;
  let s=say(out);
  if(s.length>=MAX_REPLY)s=JSON.stringify({probe:PROBE,word:out.word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 // ---- what is open now (reads only)
 function found(){
  const f={'buy-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_BuyMenu)):layer,
   'sponsor-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_PracticeSponsorSelectMenu)):layer,
   'top-screen':usable(layer)?cls(q(()=>layer.GetTopScreen())):layer,'top-is-buy-menu':usable(layer)&&usable(menu)?q(()=>layer.GetTopScreen()===menu):null,
   loading:usable(layer)?q(()=>layer.IsScreenLoading()):layer,'is-practice':usable(H)?q(()=>H.Features.bIsPractice):H,
   'buy-menu-class':cls(menu),'quick-buy-shown':usable(menu)?q(()=>menu.shouldDisplayQuickBuyTab()):menu,
   freeform:usable(menu)?q(()=>menu.isFreeformMenu()):menu,
   'active-grid':usable(menu)?q(()=>menu.WeaponTabsSwitcher.GetActiveWidgetIndex()):menu};
  f['no-screen']=f['top-screen']===null&&f['buy-menu-in-layer']===false&&f['sponsor-menu-in-layer']===false;
  return f;
 }
 function refuse(why,f){out.refused=why;out.found=f;out.called=null;}
 // The guard on the only path from these words to a write of the save game (116859-116881): see open-buy above.
 const safeTabs=f=>f['is-practice']===true&&f['quick-buy-shown']===false;
 function openBuy(){
  const f=found();
  if(!f['no-screen'])return refuse('a screen is in the menu layer, or it could not be read',f);
  if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);
  out['can-show']={'game-state':q(()=>gs.CanShowPurchaseMenu()),controller:q(()=>pc.CanShowPurchaseMenu())};
  out.called='hud.TogglePurchaseMenu()';
  const r=q(()=>{H.TogglePurchaseMenu();return true;});
  out.result=r;
  out.after=found();
 }
 function tab(sidearm){
  const f=found();
  if(f['buy-menu-in-layer']!==true||f['top-is-buy-menu']!==true)return refuse('the buy menu is not the screen in the layer',f);
  if(f.freeform!==true)return refuse('not the freeform menu',f);
  if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);
  out.before={'active-grid':f['active-grid']};
  out.called=sidearm?'menu.Tabs.SelectTab(menu.SidearmTab)':'menu.Tabs.SelectTab(menu.PrimaryTab)';
  out.result=q(()=>{const t=sidearm?menu.SidearmTab:menu.PrimaryTab;menu.Tabs.SelectTab(t);return true;});
  out.after=found();
 }
 function openSponsor(){
  const f=found();
  if(!f['no-screen']||f.loading!==false)return refuse('a screen is in the menu layer or loading, or it could not be read',f);
  out.called='hud.ToggleSponsorSelectionScreen()';
  out.result=q(()=>{H.ToggleSponsorSelectionScreen();return true;});
  out.after=found();
 }
 function closeSponsor(){
  const f=found();
  if(f['sponsor-menu-in-layer']!==true||f['buy-menu-in-layer']!==false)return refuse('the sponsor menu is not in the layer alone',f);
  out.called='hud.ToggleSponsorSelectionScreen()';
  out.result=q(()=>{H.ToggleSponsorSelectionScreen();return true;});
  out.after=found();
 }

 // ---- geometry and rows
 function geo(w){
  if(!usable(w))return w===undefined?null:w;
  const g=q(()=>w.GetCachedGeometry());
  if(!usable(g))return {error:failed(g)?g:'ERROR: no geometry'};
  const v2=v=>usable(v)?q(()=>[r1(v.X),r1(v.Y)]):v;
  return {a:v2(q(()=>USlateBlueprintLibrary.LocalToAbsolute(g,FVector2D.zeroVector))),s:v2(q(()=>USlateBlueprintLibrary.GetAbsoluteSize(g))),
   l:v2(q(()=>USlateBlueprintLibrary.GetLocalSize(g))),
   px:q(()=>{const r=USlateBlueprintLibrary.LocalToViewport(GWorld,g,FVector2D.zeroVector);return v2(r.PixelPosition);})};
 }
 function row(p,w,extra){
  const base={p:p};
  if(!usable(w)){base.missing=w===undefined?null:w;return Object.assign(base,extra||{});}
  const par=q(()=>w.GetParent());
  Object.assign(base,{c:cls(w),par:usable(par)?cls(par):par,sl:cls(q(()=>w.Slot)),v:vis(w),g:geo(w)});
  return Object.assign(base,extra||{});
 }
 function children(rows,p,w,depth){
  if(!usable(w)||depth<=0||!within())return;
  const panel=q(()=>UPanelWidget.Cast(w));
  if(!usable(panel))return;
  const n=q(()=>panel.GetChildrenCount());
  if(typeof n!=='number')return;
  for(let i=0;i<n&&i<MAX_CHILDREN;i++){
   if(rows.length>=MAX_ROWS||!within())return;
   const ch=q(()=>panel.GetChildAt(i));
   rows.push(row(p+'/'+i,ch,{n:usable(ch)?q(()=>{const x=UPanelWidget.Cast(ch);return x?x.GetChildrenCount():0;}):null}));
   children(rows,p+'/'+i,ch,depth-1);
  }
  if(n>MAX_CHILDREN)rows.push({p:p+'/more',count:n-MAX_CHILDREN});
 }
 const MEMBERS=[['main-area',m=>m.MainArea],['primary-weapon-grid',m=>m.PrimaryWeaponGridWidget],['secondary-weapon-grid',m=>m.SecondaryWeaponGridWidget],
  ['recommended-grid',m=>m.RecommendedGridWidget],['weapon-tabs-switcher',m=>m.WeaponTabsSwitcher],['team-stats-switcher',m=>m.TeamStatsSwitcher],
  ['equipments-container',m=>m.BuyMenuEquipmentsContainer],['armors-container',m=>m.BuyMenuArmorsContainer],['team-status',m=>m.BuyMenuTeamStatusWidget],
  ['expanded-stats-tab',m=>m.ExpandedStatsTab],['mini-stats-tab',m=>m.MiniStatsTab],['primary-tab',m=>m.PrimaryTab],['sidearm-tab',m=>m.SidearmTab],
  ['recommended-tab',m=>m.RecommendedTab],['tabs',m=>m.Tabs],['timer-size-box',m=>m.TimerSizeBox],['purchasing-container',m=>m.PurchasingContainer],
  ['equipment-container',m=>m.EquipmentContainer],['requests-overlay',m=>m.RequestsOverlay],['requests-blur-layer',m=>m.RequestsBlurLayer],
  ['requests-bg-blur',m=>m.RequestsBGBlur],['requests-teammate-view-button',m=>m.RequestsTeammateViewButton],['teammate-request-slot-1',m=>m.TeammateRequestSlot1],
  ['teammate-request-slot-2',m=>m.TeammateRequestSlot2],['player-request-slot',m=>m.PlayerRequestSlot],['stats-view-legend-button',m=>m.StatsViewLegendButton],
  ['swap-view-legend-button',m=>m.SwapViewLegendButton],['view-requests-legend-button',m=>m.ViewRequestsLegendButton],['round-number-text',m=>m.RoundNumberText],
  ['money-text',m=>m.MoneyText],['next-round-min-text',m=>m.NextRoundMinText],['primary-tab-shared-icon',m=>m.PrimaryTabSharedInventoryIcon],
  ['sidearm-tab-shared-icon',m=>m.SidearmTabSharedInventoryIcon],['recommended-tab-shared-icon',m=>m.RecommendedTabSharedInventoryIcon],
  ['body-1',m=>m.PlayerStatusBody1],['body-2',m=>m.PlayerStatusBody2]];
 const GUNS=[b=>b.WeaponButton1,b=>b.WeaponButton2,b=>b.WeaponButton3,b=>b.WeaponButton4,b=>b.WeaponButton5,b=>b.WeaponButton6,b=>b.WeaponButton7,b=>b.WeaponButton8,
  b=>b.WeaponButton9,b=>b.WeaponButton10,b=>b.WeaponButton11,b=>b.WeaponButton12,b=>b.WeaponButton13,b=>b.WeaponButton14,b=>b.WeaponButton15,b=>b.WeaponButton16];
 const SIDEARMS=[b=>b.Item1,b=>b.Item2,b=>b.Item3,b=>b.Item4];
 function owned(id){return gunId(id)?q(()=>global.debug.MobXStore.buyMenu.IsWeaponOwned(id)):null;}
 function gunRow(p,b,extra){
  return row(p,b,Object.assign({id:usable(b)?q(()=>b.WeaponId):null,tag:usable(b)?tagName(q(()=>b.ItemTag)):null,category:usable(b)?tagName(q(()=>b.StoreCategory)):null,
   index:usable(b)?q(()=>b.ShopItem.SplitPairItemIndex):null,name:usable(b)?textOf(q(()=>b.WeaponNameText)):null,
   'owned-in-store':usable(b)?owned(q(()=>b.WeaponId)):null,'owned-overlay-v':usable(b)?vis(q(()=>b.OwnedOverlay)):null,'can-purchase':usable(b)?q(()=>b.bCanPurchase):null},extra||{}));
 }
 function bodyRow(p,w){
  const chain=[];let cur=w;
  for(let k=0;k<4&&usable(cur);k++){cur=q(()=>cur.GetParent());chain.push(cls(cur));}
  const par=usable(w)?q(()=>UPanelWidget.Cast(w.GetParent())):null;
  return row(p,w,{'display-type':usable(w)?q(()=>w.BodyDisplayType):null,'is-primary':usable(w)?q(()=>w.bIsPrimary):null,'is-self':usable(w)?q(()=>w.bIsSelf):null,
   'body-name':usable(w)?textOf(q(()=>w.BodyNameText)):null,'weapon-name':usable(w)?textOf(q(()=>w.WeaponNameText)):null,
   'weapon-type':usable(w)?textOf(q(()=>w.WeaponTypeText)):null,armor:usable(w)?textOf(q(()=>w.ArmorTextLeft)):null,
   'weapon-icon-v':usable(w)?vis(q(()=>w.WeaponIcon)):null,'player-name':usable(w)?textOf(q(()=>w.PlayerName)):null,
   'for-this-player':usable(w)?q(()=>w.RequestedPlayerState===ps):null,'parent-chain':chain,
   'index-in-parent':usable(par)?q(()=>par.GetChildIndex(w)):par,'parent-children':usable(par)?q(()=>par.GetChildrenCount()):par});
 }
 function tabRow(p,t,M){
  return row(p,t,{selected:usable(t)?q(()=>M.Tabs.Selector.LastSelectedTab===t):null,locked:usable(t)?q(()=>t.bIsLocked):null});
 }
 function buyRows(brief){
  const M=menu,rows=[];
  rows.push(row('menu',M,{}));
  ['primary-tab','sidearm-tab','recommended-tab'].forEach((p,k)=>rows.push(tabRow(p,q(()=>[M.PrimaryTab,M.SidearmTab,M.RecommendedTab][k]),M)));
  rows.push(row('weapon-tabs-switcher',q(()=>M.WeaponTabsSwitcher),{active:q(()=>M.WeaponTabsSwitcher.GetActiveWidgetIndex())}));
  rows.push(bodyRow('body-1',q(()=>M.PlayerStatusBody1)));
  rows.push(bodyRow('body-2',q(()=>M.PlayerStatusBody2)));
  [['money-text',x=>x.MoneyText],['next-round-min-text',x=>x.NextRoundMinText],['round-number-text',x=>x.RoundNumberText]].forEach(e=>{const w=q(()=>e[1](M));rows.push(row(e[0],w,{text:textOf(w)}));});
  const grid=q(()=>M.PrimaryWeaponGridWidget);
  GUNS.forEach((f,k)=>{const b=usable(grid)?q(()=>f(grid)):grid;rows.push(gunRow('gun-'+(k+1),b,{column:Math.floor(k/4),'row-in-column':k%4}));});
  const side=q(()=>M.SecondaryWeaponGridWidget);
  SIDEARMS.forEach((f,k)=>{const b=usable(side)?q(()=>f(side)):side;rows.push(gunRow('sidearm-'+(k+1),b,{}));});
  if(brief)return rows;
  MEMBERS.forEach(e=>{if(['primary-tab','sidearm-tab','recommended-tab','weapon-tabs-switcher','body-1','body-2','money-text','next-round-min-text','round-number-text'].indexOf(e[0])<0)rows.push(row(e[0],q(()=>e[1](M)),{}));});
  const eq=q(()=>M.BuyMenuEquipmentsContainer),ar=q(()=>M.BuyMenuArmorsContainer);
  [['equipment-1',x=>x.PrimaryEquipment],['equipment-2',x=>x.SecondaryEquipment],['equipment-3',x=>x.TertiaryEquipment]].forEach(e=>{
   const b=usable(eq)?q(()=>e[1](eq)):eq;rows.push(row(e[0],b,{tag:usable(b)?tagName(q(()=>b.ItemTag)):null}));});
  [['armor-light',x=>x.LightArmor],['armor-heavy',x=>x.HeavyArmor]].forEach(e=>{const b=usable(ar)?q(()=>e[1](ar)):ar;rows.push(row(e[0],b,{tag:usable(b)?tagName(q(()=>b.ItemTag)):null}));});
  [['armor-text-primary',x=>x.PrimaryArmor],['armor-text-secondary',x=>x.SecondaryArmor]].forEach(e=>{const w=usable(ar)?q(()=>e[1](ar)):ar;rows.push(row(e[0],w,{text:textOf(w)}));});
  children(rows,'main-area',q(()=>M.MainArea),2);
  const b1=q(()=>M.PlayerStatusBody1);
  children(rows,'body-panels-parent',usable(b1)?q(()=>b1.GetParent()):b1,1);
  children(rows,'purchasing-container',q(()=>M.PurchasingContainer),1);
  children(rows,'equipment-container',q(()=>M.EquipmentContainer),1);
  return rows;
 }
 function sponsorMenu(){
  const top=usable(layer)?q(()=>layer.GetTopScreen()):layer;
  const s=usable(top)?q(()=>JS_PracticeSponsorSelectMenu.Cast(top)):top;
  return s;
 }
 function sponsorRows(S){
  const rows=[];
  rows.push(row('menu',S,{}));
  rows.push(row('sponsor-name',q(()=>S.SponsorName),{text:textOf(q(()=>S.SponsorName))}));
  [['ability-1',x=>x.PrimaryAbility],['ability-2',x=>x.SecondaryAbility],['ability-3',x=>x.TertiaryAbility]].forEach(e=>rows.push(row(e[0],q(()=>e[1](S)),{})));
  const list_=q(()=>S.SponsorsList);
  const n=usable(list_)?q(()=>list_.GetChildrenCount()):list_;
  rows.push(row('sponsors-list',list_,{tiles:n,'button-class':path(q(()=>S.SponsorButtonClass))}));
  if(typeof n==='number')for(let i=0;i<n&&i<40&&within();i++){
   const t=q(()=>list_.GetChildAt(i));
   const icon=usable(t)?q(()=>t.SelectedItemIcon):t;
   const item=usable(t)?q(()=>t.RepresentedItem):t;
   rows.push(row('tile-'+i,t,{row:usable(t)?q(()=>t.Slot.Row):null,column:usable(t)?q(()=>t.Slot.Column):null,
    sponsor:usable(item)?ftext(q(()=>item.GetDisplayName())):item,item:path(item),'selected-icon-v':vis(icon),highlighted:usable(icon)?q(()=>icon.GetVisibility()===4):icon}));
  }
  return rows;
 }
 function parts(kind,n){
  const f=found();
  const sponsorKind=kind==='sponsor-parts';
  if(sponsorKind?f['sponsor-menu-in-layer']!==true:(f['buy-menu-in-layer']!==true||f['top-is-buy-menu']!==true))return refuse(sponsorKind?'the sponsor menu is not in the layer':'the buy menu is not the screen in the layer',f);
  let note=global.storeMenu2;
  if(!note||note.controller!==pc)note=global.storeMenu2={controller:pc,kinds:{}};
  let t=note.kinds[kind];
  if(!(t&&n>1&&Date.now()-t.at<=CACHE_MS)){
   const S=sponsorKind?sponsorMenu():null;
   const built=sponsorKind?sponsorRows(S):buyRows(kind==='buy-brief');
   const WL=()=>typeof UWidgetLayoutLibrary!=='undefined'?UWidgetLayoutLibrary:LibWidgetLayout;
   const head={found:f,viewport:{size:q(()=>{const v=WL().GetViewportSize(GWorld);return [r1(v.X),r1(v.Y)];}),scale:q(()=>r1(WL().GetViewportScale(GWorld)))},
    money:q(()=>ps.GetSpendableAmountMoney()),'in-control':(()=>{const s=q(()=>pc.K2_GetPawn().AvatarState),all=q(()=>list(ps.AvatarStates));return usable(s)&&!failed(all)?(NAMES[all.indexOf(s)]||null):s;})(),
    'selection-state':q(()=>global.debug.MobXStore.buyMenu.buyMenuSelectionState)};
   const rows=built.slice(0,MAX_ROWS).map((r,i)=>{const s=say(r);return s.length>ROW_MAX?say({i:i,'row-characters':s.length,error:'ERROR: row exceeded bound'}):s;});
   const headText=say(head);
   const pages=[];let cur=[],size=headText.length;
   for(const s of rows){if(cur.length&&size+s.length+1>ROWS_BUDGET){pages.push(cur);cur=[];size=headText.length;}cur.push(s);size+=s.length+1;}
   if(cur.length||!pages.length)pages.push(cur);
   t=note.kinds[kind]={at:Date.now(),head:headText,pages:pages,rows:rows.length,'rows-cut':Math.max(0,built.length-MAX_ROWS),truncated:!within()};
   out.rebuilt=n>1;
  }else out.rebuilt=false;
  out.kind=kind;out.page=n;out.pages=t.pages.length;out['built-at']=t.at;out['rows-total']=t.rows;out['rows-cut']=t['rows-cut'];out.truncated=t.truncated;
  out.head=JSON.parse(t.head);
  const mine=n<=t.pages.length?t.pages[n-1]:[];
  out.beyond=n>t.pages.length;
  out['rows-on-page']=mine.length;
  out.rows=mine.map(s=>JSON.parse(s));
 }

 // ---- the trials
 function idOfWeapon(it){const w=q(()=>ASpectreWeapon.Cast(it));return usable(w)?q(()=>w.getWeaponId()):null;}
 function snapshot(){
  const states=q(()=>list(ps.AvatarStates));
  const ctl=q(()=>pc.K2_GetPawn());
  const b=global.localBuying;
  return {money:q(()=>ps.GetSpendableAmountMoney()),
   bodies:failed(states)?states:states.slice(0,4).map((s,i)=>({name:NAMES[i]||'body-'+i,
    'slot-1':q(()=>list(s.GetEquippableItemsBySlot(1)).map(idOfWeapon)),'slot-2':q(()=>list(s.GetEquippableItemsBySlot(2)).map(idOfWeapon)),
    'in-control':q(()=>s.getPawn()===ctl),hand:q(()=>{const h=s.getPawn().GetPrimaryEquippedItem();const w=ASpectreWeapon.Cast(h);return w?w.getWeaponId():cls(h);})})),
   'valid-transactions':q(()=>list(ps.ShopTransactions).filter(t=>t.bIsValid).length),
   'owned-primary-ids':q(()=>list(global.debug.MobXStore.buyMenu.ownedPrimaryWeaponIds)),
   'buying-requests':b?q(()=>b.requests.length):null,'buying-errors':b?q(()=>b.errors.length):null,'buying-weapons':b?q(()=>b.weapons.length):null};
 }
 function heldIds(){
  const ids=[];
  const states=q(()=>list(ps.AvatarStates));
  if(failed(states))return states;
  for(const s of states)for(const slot of [1,2]){const items=q(()=>list(s.GetEquippableItemsBySlot(slot)));if(failed(items))return items;for(const it of items){const id=idOfWeapon(it);if(gunId(id))ids.push(id);}}
  return ids;
 }
 function trialMake(){
  if(!usable(menu))return refuse('no buy menu instance on the HUD',found());
  const BODY=[['weapon-icon',w=>w.WeaponIcon],['weapon-name-text',w=>w.WeaponNameText],['weapon-type-text',w=>w.WeaponTypeText],['body-name-text',w=>w.BodyNameText],
   ['armor-amount',w=>w.ArmorAmount],['armor-text-left',w=>w.ArmorTextLeft],['choose-second-weapon-border',w=>w.ChooseSecondWeaponBorder],['weapon-information',w=>w.WeaponInformation],
   ['weapon-ownership-state',w=>w.WeaponOwnershipState],['place-primary-active-icon',w=>w.PlacePrimaryActiveStatusIcon],['place-secondary-active-icon',w=>w.PlaceSecondaryActiveStatusIcon],
   ['player-name',w=>w.PlayerName],['weapon-pending',w=>w.WeaponPending],['pending-text',w=>w.PendingText],['committed-check',w=>w.CommittedCheck],['button-bind-container',w=>w.ButtonBindContainer]];
  const GUN=[['main-item-icon',w=>w.MainItemIcon],['ammo-icon',w=>w.AmmoIcon],['weapon-name-text',w=>w.WeaponNameText],['hovered-weapon-name-text',w=>w.HoveredWeaponNameText],
   ['choose-second-weapon',w=>w.ChooseSecondWeapon],['selected-gradient',w=>w.SelectedGradient],['owned-overlay',w=>w.OwnedOverlay],['owned-borders',w=>w.OwnedBorders],
   ['weapon-button-state',w=>w.WeaponButtonState],['ownership-dot-1',w=>w.OwnershipDotSlot1],['ownership-dot-2',w=>w.OwnershipDotSlot2],['ownership-dot-3',w=>w.OwnershipDotSlot3]];
  const make=(label,model,outer,members)=>{
   const r={label:label};
   const k=usable(model)?q(()=>model.GetClass()):model;
   r['class']=path(k);
   if(!usable(k)||!usable(outer)){r.made=false;r.error=failed(k)?k:'ERROR: no class or outer';return r;}
   let w=q(()=>new k(outer));
   r.called='new <class>(<outer>)';
   r.made=usable(w);
   if(!r.made){r.error=failed(w)?w:'ERROR: nothing made';return r;}
   r['made-class']=cls(w);
   r['distinct-from-model']=q(()=>w!==model);
   r['in-viewport']=q(()=>w.IsInViewport());
   r.parent=cls(q(()=>w.GetParent()));
   r['display-type']=label==='body-panel'?q(()=>w.BodyDisplayType):undefined;
   // 1 there, 0 absent or failed (its error text is not kept: the reply stays short), null when the member holds null.
   const have=members.map(e=>{const x=q(()=>e[1](w));return [e[0],usable(x)?1:(x===null?null:0)];});
   r.members=have;
   r.present=have.filter(e=>e[1]===1).length;
   r.of=members.length;
   w=null;
   r['let-go']=true;
   return r;
  };
  const b1=q(()=>menu.PlayerStatusBody1);
  const grid=q(()=>menu.PrimaryWeaponGridWidget);
  const g1=usable(grid)?q(()=>grid.WeaponButton1):grid;
  out.before=snapshot();
  out.made=[make('body-panel',b1,menu,BODY),make('gun-button',g1,grid,GUN)];
  out.after=snapshot();
  out.changes='two new widget objects, never added to a panel or the screen, not kept by this probe (INFERRED: collected by the engine later); nothing of the menu, the bodies or the money';
 }
 function trialGive(){
  const b=global.localBuying;
  const econ=q(()=>global.debug._ShopEconomy);
  if(!b||b.active!==true||b.controller!==pc)return refuse('our buying step is not installed and active for this controller',found());
  if(!usable(econ)||econ.GiveWeaponToPawn===b.originalFactory||typeof econ.GiveWeaponToPawn!=='function')return refuse('the factory in place is not our buying step\'s',found());
  const states=q(()=>list(ps.AvatarStates)),valid=q(()=>list(ps.getValidAvatarStates())),ctl=q(()=>pc.K2_GetPawn());
  if(failed(states)||failed(valid)||!usable(ctl))return refuse('the bodies could not be read',found());
  const waiting=states.filter(s=>q(()=>s.getPawn())!==ctl&&usable(q(()=>s.getPawn())));
  const later=waiting.filter(s=>valid.indexOf(s)>=2);
  const target=later.length?later[0]:waiting[0];
  if(!target)return refuse('no body that is not in control',found());
  out.target={name:NAMES[states.indexOf(target)]||null,'valid-at':valid.indexOf(target),'beyond-first-two':later.length>0};
  const held=heldIds();
  if(failed(held))return refuse('the guns held could not be read',found());
  const items=q(()=>list(gs.GetShopItemsForPlayer(ps)));
  if(failed(items))return refuse('the catalog could not be read',found());
  let gun=null;
  // How the choice went, for the reply: the guns held, the items, the primary items, the classes looked at, and the
  // first few passed over with the reason.
  const choice={held:held.slice(0,12),items:items.length,'primary-items':0,classes:0,'passed-over':[]};
  const pass=(id,why)=>{if(choice['passed-over'].length<6)choice['passed-over'].push([short(id,40),why]);};
  for(const it of items){
   if(gun)break;
   const cat=tagName(q(()=>it.StoreCategory));
   if(typeof cat!=='string'||cat.indexOf('Primary')<0)continue;
   choice['primary-items']++;
   const ws=q(()=>list(it.Weapons));
   if(failed(ws)){pass(ws,'weapons not read');continue;}
   for(const k of ws){
    choice.classes++;
    const id=q(()=>k.GetDefaultObject().getWeaponId());
    if(!gunId(id)){pass(id,'no id');continue;}
    if(held.indexOf(id)>=0){pass(id,'held');continue;}
    if(q(()=>!!ASpectreWeapon.Cast(k.GetDefaultObject()))!==true){pass(id,'not a weapon by ASpectreWeapon.Cast');continue;}
    gun={k:k,id:id};break;
   }
  }
  out.choice=choice;
  if(!gun)return refuse('no primary gun of the catalog that no body holds',found());
  out.gun={id:gun.id,'class':path(gun.k)};
  const pawn=q(()=>target.getPawn());
  const pawns=q(()=>list(ps.getAvatarPawns()));
  if(failed(pawns))return refuse('the pawns could not be read',found());
  out.before=snapshot();
  const actors=[pc].concat(pawns);
  const roles=actors.map(a=>q(()=>a.Role));
  out.called='global.debug._ShopEconomy.GiveWeaponToPawn(pawn, class, null, null) with Role 3 on the controller and every pawn, restored in finally';
  let result=null,error=null;
  try{
   for(const a of actors)a.Role=3;
   result=econ.GiveWeaponToPawn(pawn,gun.k,null,null);
  }catch(e){error=bad(e);}
  finally{actors.forEach((a,i)=>{try{a.Role=roles[i];}catch(e){}});}
  out['give-error']=error;
  out.result=result?{received:idOfWeapon(q(()=>result.WeaponReceived)),'to-shared':cls(q(()=>result.ItemAddedToSharedInventory))}:null;
  out['roles-restored']=actors.every((a,i)=>q(()=>a.Role)===roles[i]);
  out.after=snapshot();
  out.changes='one weapon actor spawned and put into the target body\'s inventory (TryReplaceItemAtSlotIndex: the gun it replaces goes to the shared inventory or the game\'s cache), the target equips it; no money, no transaction';
 }
 function trialPair(){
  const b=global.localBuying;
  if(!b||b.active!==true||b.controller!==pc)return refuse('our buying step is not installed and active for this controller',found());
  const own=q(()=>Object.getOwnPropertyDescriptor(pc,'ServerRequestPurchaseShopItemForSelf'));
  if(!usable(own)||typeof own.value!=='function')return refuse('the controller\'s purchase request is not our buying step\'s own property',found());
  const econ=q(()=>global.debug._ShopEconomy);
  const cache=q(()=>list(global.debug.ShopWeaponDataCache.weaponIdToShopWeaponDataMap.values()));
  if(!usable(econ)||failed(cache))return refuse('the economy or the weapon-data cache could not be read',found());
  if(!cache.length)return refuse('the weapon-data cache is empty (the buy menu has not set its buttons)',found());
  const held=heldIds();
  if(failed(held))return refuse('the guns held could not be read',found());
  const tx=q(()=>list(ps.ShopTransactions).filter(t=>t.bIsValid).map(t=>[tagName(t.ShopItem.ItemTag),t.ShopItem.SplitPairItemIndex]));
  const prim=cache.filter(e=>q(()=>e.bIsPrimary)===true);
  const gens=prim.filter(e=>q(()=>e.splitPairItemIndex)===0),specs=prim.filter(e=>q(()=>e.splitPairItemIndex)>0);
  let best=null,tried=0,mismatch=0;
  for(const g of gens)for(const s of specs){
   if(!within())break;
   if(held.indexOf(g.weaponId)>=0||held.indexOf(s.weaponId)>=0)continue;
   const tg=tagName(q(()=>g.shopItemTag));
   if(!failed(tx)&&tx.some(t=>t[0]===tg&&t[1]===s.splitPairItemIndex))continue;
   const it=q(()=>gs.GetShopItemForPlayer(ps,g.shopItemTag,g.shopCategoryTag,s.splitPairItemIndex));
   if(!usable(it))continue;
   tried++;
   const w0=q(()=>it.Weapons[0].GetDefaultObject().getWeaponId()),wk=q(()=>it.Weapons[s.splitPairItemIndex].GetDefaultObject().getWeaponId());
   if(w0!==g.weaponId||wk!==s.weaponId){mismatch++;continue;}
   const d=q(()=>econ.GetRelativePurchaseDataForStoreItem(ps,it));
   if(!usable(d)||typeof d.cost!=='number')continue;
   if(!best||d.cost<best.cost)best={g:g,s:s,cost:d.cost,type:short(d.type,20)};
  }
  out.search={generalists:gens.length,specialists:specs.length,tried:tried,'cache-mismatch':mismatch};
  if(!best)return refuse('no pair whose two guns no body holds',found());
  out.pair={generalist:best.g.weaponId,specialist:best.s.weaponId,tag:tagName(q(()=>best.g.shopItemTag)),category:tagName(q(()=>best.g.shopCategoryTag)),
   index:best.s.splitPairItemIndex,cost:best.cost,type:best.type};
  out.before=snapshot();
  out.called='ps.TransactionIndex=-1; pc.ServerRequestPurchaseShopItemForSelf(tag, category, index) as dispatchBuyCommand (182313-182322)';
  let result=null,error=null;
  try{
   ps.TransactionIndex=-1;
   result=pc.ServerRequestPurchaseShopItemForSelf(best.g.shopItemTag,best.g.shopCategoryTag,best.s.splitPairItemIndex);
  }catch(e){error=bad(e);}
  out['purchase-error']=error;
  out.result=short(result,60);
  out.after=snapshot();
  out['new-buying-errors']=q(()=>b.errors.slice(Math.max(0,out.before['buying-errors'])).map(x=>short(x,140)));
  out['last-request']=q(()=>{const r=b.requests[b.requests.length-1];return r?{method:short(r.method,60),result:short(r.result,40),money:r.money}:null;});
  out.changes='a purchase by the game\'s own handler: money, the guns of the first two valid avatars (a gun replaced goes to the shared inventory or the game\'s cache), a shop transaction (an earlier different pair may be refunded and its guns taken back)';
 }

 // ---- the place trial (four words, LAST in a session): a third body panel in the row of the two, then out again
 const EPS=0.5;
 const pnote=()=>{let n=global.storeMenu2;if(!n||n.controller!==pc)n=global.storeMenu2={controller:pc,kinds:{}};return n;};
 function slotOf(w){
  const s=usable(w)?q(()=>UHorizontalBoxSlot.Cast(w.Slot)):w;
  if(!usable(s))return {error:failed(s)?s:'ERROR: no horizontal box slot'};
  const pad=q(()=>s.Padding),size=q(()=>s.Size);
  return {'class':cls(s),padding:usable(pad)?q(()=>[r1(pad.Left),r1(pad.Top),r1(pad.Right),r1(pad.Bottom)]):pad,
   size:usable(size)?q(()=>[size.SizeRule,r1(size.Value)]):size,'h-align':q(()=>s.HorizontalAlignment),'v-align':q(()=>s.VerticalAlignment)};
 }
 function panels(){
  const b1=q(()=>menu.PlayerStatusBody1),b2=q(()=>menu.PlayerStatusBody2);
  return {b1:b1,b2:b2,par:usable(b1)?q(()=>b1.GetParent()):b1};
 }
 // The row, each of its children (at most four) with its slot, the primary gun grid and the main area.
 function look(P,par,placed){
  const rows=[];
  const n=usable(par)?q(()=>par.GetChildrenCount()):par;
  rows.push(row('parent',par,{children:n}));
  if(typeof n==='number')for(let i=0;i<n&&i<4;i++){
   const ch=q(()=>par.GetChildAt(i));
   const r=row('child-'+i,ch,{is:!usable(ch)?null:ch===P.b1?'body-1':ch===P.b2?'body-2':(placed&&ch===placed)?'placed':'other',index:usable(ch)?q(()=>par.GetChildIndex(ch)):null});
   if(usable(ch))r.slot=slotOf(ch);
   rows.push(r);
  }
  rows.push(row('primary-grid',q(()=>menu.PrimaryWeaponGridWidget),{}));
  rows.push(row('main-area',q(()=>menu.MainArea),{}));
  return rows;
 }
 function onTop(f){return f['buy-menu-in-layer']===true&&f['top-is-buy-menu']===true;}
 function placeAdd(){
  const f=found();
  if(!onTop(f))return refuse('the buy menu is not the screen in the layer',f);
  if(f.freeform!==true)return refuse('not the freeform menu',f);
  if(!safeTabs(f))return refuse('the HUD does not say practice, or shouldDisplayQuickBuyTab() is not false',f);
  const note=pnote();
  if(note.place&&note.place.panel)return refuse('a panel of an earlier place-add is still out',f);
  const P=panels();
  if(!usable(P.b1)||!usable(P.b2)||!usable(P.par))return refuse('the two body panels or their parent could not be read',f);
  if(q(()=>P.b2.GetParent())!==P.par)return refuse('the two body panels have different parents',f);
  const kind=cls(P.par);
  if(typeof kind!=='string'||!/UMG\.HorizontalBox$/.test(kind))return refuse('the parent is not a HorizontalBox: '+short(kind,100),f);
  const n=q(()=>P.par.GetChildrenCount());
  if(n!==2||q(()=>P.par.GetChildAt(0))!==P.b1||q(()=>P.par.GetChildAt(1))!==P.b2)return refuse('the row does not hold exactly the two panels at 0 and 1 (children '+short(n,60)+')',f);
  const k=q(()=>P.b1.GetClass());
  if(!usable(k))return refuse('the body panel\'s class could not be read',f);
  const s2=q(()=>UHorizontalBoxSlot.Cast(P.b2.Slot));
  const before=look(P,P.par,null);
  out.before=before;
  out['class']=path(k);
  out.called=[];
  let w=null,slot=null,error=null;
  try{
   w=new k(menu);
   out.called.push('new <class>(menu)');
   if(!usable(w))throw new Error('nothing made');
   note.place={panel:w,parent:P.par,b1:P.b1,b2:P.b2,before:before,at:Date.now()};
   slot=P.par.AddChildToHorizontalBox(w);
   out.called.push('parent.AddChildToHorizontalBox(panel)');
  }catch(e){error=bad(e);}
  if(!note.place||note.place.panel!==w||!usable(w))note.place={panel:null,parent:P.par,b1:P.b1,b2:P.b2,before:before,at:Date.now()};
  // A panel that did not reach the row is not out: the note lets it go.
  else if(q(()=>w.GetParent())!==P.par)note.place.panel=null;
  out['add-error']=error;
  out['slot-class']=cls(slot);
  // The second panel's padding, size and horizontal alignment, by the slot's own setters.
  const layout={};
  if(usable(slot)&&usable(s2)){
   const pad=q(()=>s2.Padding),size=q(()=>s2.Size),ha=q(()=>s2.HorizontalAlignment);
   layout.padding=usable(pad)?q(()=>{slot.SetPadding(pad);return true;}):'not read';
   layout.size=usable(size)?q(()=>{slot.SetSize(size);return true;}):'not read';
   layout['h-align']=typeof ha==='number'?q(()=>{slot.SetHorizontalAlignment(ha);return true;}):'not read';
  }else layout.skipped=usable(slot)?'the second panel\'s slot could not be read':'no slot';
  out.layout=layout;
  out.after={children:q(()=>P.par.GetChildrenCount()),'panel-in-the-row':usable(w)?q(()=>w.GetParent()===P.par):null,'panel-index':usable(w)?q(()=>P.par.GetChildIndex(w)):null,
   'body-1-index':q(()=>P.par.GetChildIndex(P.b1)),'body-2-index':q(()=>P.par.GetChildIndex(P.b2)),'panel-class':cls(w),'panel-slot':usable(w)?slotOf(w):null};
  out['panel-out']=!!(note.place&&note.place.panel);
  out.changes='one new body panel in the row of the two (kept by this probe until place-remove); its slot set as the second panel\'s; nothing of the bodies, the guns or the money';
 }
 function placeRead(){
  const f=found();
  if(!onTop(f))return refuse('the buy menu is not the screen in the layer',f);
  const pl=pnote().place,P=panels();
  out['panel-out']=!!(pl&&pl.panel);
  out.rows=look(P,pl&&pl.parent?pl.parent:P.par,pl?pl.panel:null);
  out.viewport=q(()=>{const WL=typeof UWidgetLayoutLibrary!=='undefined'?UWidgetLayoutLibrary:LibWidgetLayout;const v=WL.GetViewportSize(GWorld);return [r1(v.X),r1(v.Y),r1(WL.GetViewportScale(GWorld))];});
 }
 function placeRemove(){
  const f=found();
  const pl=pnote().place;
  if(!pl||!pl.panel)return refuse('no panel of place-add is out',f);
  if(q(()=>pl.panel.GetParent())!==pl.parent)return refuse('the panel of place-add is not a child of the row',f);
  out.before={children:q(()=>pl.parent.GetChildrenCount())};
  out.called='parent.RemoveChild(panel)';
  out.result=q(()=>{const r=pl.parent.RemoveChild(pl.panel);return r===undefined?null:r;});
  out.after={children:q(()=>pl.parent.GetChildrenCount()),'panel-parent':cls(q(()=>pl.panel.GetParent())),
   'body-1-is-child-0':q(()=>pl.parent.GetChildAt(0)===pl.b1),'body-2-is-child-1':q(()=>pl.parent.GetChildAt(1)===pl.b2)};
  // Let go only when the panel is out of the row; otherwise it stays in the note (place-check then refuses).
  out['let-go']=q(()=>pl.panel.GetParent())!==pl.parent;
  if(out['let-go'])pl.panel=null;
 }
 function placeCheck(){
  const f=found();
  if(!onTop(f))return refuse('the buy menu is not the screen in the layer',f);
  const pl=pnote().place;
  if(!pl||!pl.before)return refuse('no reading of before place-add',f);
  if(pl.panel)return refuse('the panel of place-add is still out',f);
  const now=look({b1:pl.b1,b2:pl.b2},pl.parent,null);
  const pair=(x,y)=>Array.isArray(x)&&Array.isArray(y)&&x.length===2&&y.length===2&&x.concat(y).every(v=>typeof v==='number')&&Math.abs(x[0]-y[0])<=EPS&&Math.abs(x[1]-y[1])<=EPS;
  const compared=pl.before.map(b=>{
   const n=now.find(x=>x.p===b.p);
   const same=!!n&&!!b.g&&!!n.g&&pair(b.g.a,n.g.a)&&pair(b.g.l,n.g.l)&&b.is===n.is&&JSON.stringify(b.slot)===JSON.stringify(n.slot)&&b.children===n.children;
   return [b.p,same];
  });
  out.rows=now;
  out.compared=compared;
  out.children=q(()=>pl.parent.GetChildrenCount());
  out['as-before']=now.length===pl.before.length&&out.children===2&&compared.every(c=>c[1]===true);
 }

 // ---- the word (here, after every definition above: a constant is not reachable before its line)
 let pc,ps,gs,H,layer,menu;
 try{
  pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  ps=pc.PlayerState;
  gs=q(()=>LibGameplay.GetGameState(GWorld));
  H=q(()=>LibScript.GetHUD());
  layer=usable(H)?q(()=>H.getInGameMenuContainer().MainLayer):H;
  menu=usable(H)?q(()=>H.BuyMenu):H;
  const m=/^(buy-parts|buy-brief|sponsor-parts)-(\d{1,2})$/.exec(word);
  if(word==='state')out.found=found();
  else if(word==='open-buy')openBuy();
  else if(word==='close-buy'){out.refused='close-buy is not built: the buy menu\'s OnExit calls SaveIfDirty (bundle 117145), which can write the saved settings';out.found=found();}
  else if(word==='tab-sidearm'||word==='tab-primary')tab(word==='tab-sidearm');
  else if(word==='open-sponsor')openSponsor();
  else if(word==='close-sponsor')closeSponsor();
  else if(m&&Number(m[2])>=1)parts(m[1],Number(m[2]));
  else if(word==='trial-make')trialMake();
  else if(word==='trial-give')trialGive();
  else if(word==='trial-pair')trialPair();
  else if(word==='place-add')placeAdd();
  else if(word==='place-read')placeRead();
  else if(word==='place-remove')placeRemove();
  else if(word==='place-check')placeCheck();
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();
})();
