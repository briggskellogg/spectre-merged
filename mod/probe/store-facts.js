// PROBE, for an unattended test session only (three bodies, the store: session store1). Not part of any build and
// not a step of the range setup. It READS ONLY: it calls getters and the game's own query routines (listed below), never
// a setter, never a purchase, never a menu; it adds no listener and starts no timer. What it keeps is its own note
// global.storeFacts (the rows of the last topic it built, as text, so that the pages of one topic come from one reading).
// Study: tools/pending/three-body/store/study-2026-12-11.md. Terms: tools/pending/three-body/store/terms.md.
// Reader: tools/read-store1.py. Offline test: tools/test-store-probes.cjs.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage): <topic>-<page>, the page counted from 1.
// Page 1 reads the topic anew; a later page uses the note of page 1 when it is of this controller and at most 120 s
// old, else it reads anew ('rebuilt' says so). A page past the last is an empty page ('beyond'), not an error.
//   bodies     the player's bodies: the order of getValidAvatarStates(), AvatarStates, GetAvatarStates(),
//              getAvatarPawns(), getAvatarPawnByIndex(0..3); which is in control, primary, active, next. Bodies are
//              named by their index in ps.AvatarStates (0 alpha, 1 beta, 2 omega), as mod/three-body-colours.js 112.
//   inventory  each body's inventory: slot 1 and slot 2 weapons (id, name, class), the primary and secondary weapon
//              classes, armor, the three equipment items with charges, the items at slot 16 (the abilities) by index.
//   state      the money; InitialLoadoutState (valid or not; weapons, armor, charges per body) and the record the
//              game's own builder makes now (getPlayerLoadoutState, bundle 80564: it stores nothing); every shop
//              transaction (type, tag, index, valid, refundable, items received); the answers CanShowPurchaseMenu (game
//              state and controller), isShopEnabledForPlayer, CanSetPlayerSponsor; the rounds; our buying and sponsor
//              steps' own records (global.localBuying, global.localSponsors: read, never called).
//   catalog    gs.GetShopItemsForPlayer(ps) (bundle 47564: clones of the catalog): per item its tag, category, type,
//              cost, split index, flags, every weapon (id, name, class, slot) or its equipment, and the game's own
//              price reading GetRelativePurchaseDataForStoreItem (bundle 44007); the specialist guns as the freeform
//              menu shows them (item 1 at indexes 1..8, bundle 123506-123515) through GetShopItemForPlayer (47605) and
//              the same price reading; whether each primary item carries item 1's specialists (study A F15); the
//              game's own weapon-data cache (ShopWeaponDataCache, 182731) as it is.
//   sponsor    the player's sponsor (and pending one); every sponsor of gs.AbilitySponsors: name, tag, granted classes
//              (paths), loaded classes with their slot, index, count limit and item id.
//   hud        the HUD store's row of the local player (avatar rows in map order, primary, secondary, active, each
//              row's weapons and armor), the buy menu store (bundle 182439), the BuyMenuV3 flag, the HUD's buy menu
//              instance and class, the menu layer (which menu is in it), and the kind of each body's inventory event
//              (the selection manager that subscribes to it is not reachable: study A F34).
//
// The game's own routines called here (bundle = runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js):
//   ps.getValidAvatarStates, GetAvatarStates, getAvatarPawns, getAvatarPawnByIndex, GetPrimaryAvatarStateHandle,
//   GetActiveAvatar, GetNextUncontrolledAvatarState, GetNextUncontrolledAvatar, GetSpendableAmountMoney, GetMoney,
//   getPlayerLoadoutState (80564), GetSponsor (80924); avatar state getPrimaryWeaponClass, getSecondaryWeaponClass,
//   getArmor, getArmorMax, getPrimaryEquipment/Secondary/Tertiary (8279-8290), GetEquippableItemsBySlot (8280),
//   the items' GetItemId, GetItemCount, GetItemCountLimit, GetPreferredItemSlotIndexFromTags (78052), the pawn's
//   GetPrimaryEquippedItem, IsAlive, HasFixedTickAuthority, K2_GetPawn; gs.GetShopItemsForPlayer (47564), GetShopItemForPlayer (47605),
//   CanShowPurchaseMenu, isShopEnabledForPlayer, CanSetPlayerSponsor (48545-48553), GetMaxRounds, GetCurrentRound,
//   IsInOverTime, GetMaxAvatarsPerPlayer; pc.CanShowPurchaseMenu (79408); global.debug._ShopEconomy
//   GetRelativePurchaseDataForStoreItem (44007), IsGeneralistWeapon (44300), MeetsPurchaseRequirements (44088);
//   LibTagData.GetDisplayName (122125); LibScript.GET_FEATURE_FLAG (100824); the MobX stores' getters
//   (global.debug.MobXStore, 183706); the menu layer's IsScreenClassInLayer and GetTopScreen (100971).
//   Added for the study's lists of what to measure: the equipment items' GetPrimaryAbilityInstance and
//   GetSelectorRechargeAbilityInstance with the instance's GetOwningActorFromActorInfo and GetAvatarActorFromActorInfo;
//   the avatar state's FindItemInInventory for each loaded class of the player's sponsor; ps.GetLocalRole, HasAuthority;
//   _ShopEconomy.IsRoundValidForPurchasingShopItem (44126) and GetShopWeapons; the fields Role, PlayerSponsor,
//   LegacyPlayerSponsor, gs.ShopData.bIsFreeform, the HUD stores' ownedWeaponIds, requestedItemToBuy, viewTargetAvatar,
//   players.get(PlayerId).sponsor and each avatar row's inventoryStore.inventoryItems.get(16). Only the kind (typeof),
//   never a call: pc.Client_PrecacheSponsor, InitializeAvatarInventoryBySponsor, ps.OnActiveAvatarChanged.Add,
//   ps.GetSpawnInventory, gs.BP_GetPlayerSpawnInventory.
// A read that fails becomes the text 'ERROR: ...' in its own place and never stops the others. Labels are lower-case
// and hyphenated on purpose: the engine rewrites reflected names in script text, string literals included; members
// are reached through code (m=>m.Name), never through a name in a string.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'bodies-1');
 global.scriptStageWord='';
 const PROBE='store-facts',VERSION=1,MAX_REPLY=7000,ROWS_BUDGET=5400,ROW_MAX=5200,LIMIT_MS=2500,CACHE_MS=120000,MAX_ROWS=200;
 const TOPICS=['bodies','inventory','state','catalog','sponsor','hud'];
 const NAMES=['alpha','beta','omega'];
 const began=Date.now();
 const within=()=>Date.now()-began<=LIMIT_MS;
 const out={probe:PROBE,version:VERSION,word:word.slice(0,60),'read-only':true};
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const usable=v=>v!==null&&v!==undefined&&!failed(v);
 // The bound is in bytes; the bridge sends UTF-8: every character outside ASCII is written as a JSON escape.
 const ascii=t=>t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const short=(v,n)=>v===null||v===undefined?v:String(v).slice(0,n||120);
 const r2=v=>typeof v==='number'?Math.round(v*100)/100:v;
 const list=v=>Array.from(v);
 const path=o=>{if(!usable(o))return o===undefined?null:o;try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,140);}catch(e){}return short(o,140);};
 const cls=o=>{if(!usable(o))return o===undefined?null:o;const c=q(()=>LibSystem.GetPathName(o.GetClass()));if(typeof c==='string'&&!failed(c)&&c)return c.slice(0,140);return 'object-text: '+String(o).replace(/^\[/,'').replace(/\]$/,'').split(' ')[0].slice(0,90);};
 const tagName=t=>q(()=>usable(t)?String(t.TagName).slice(0,90):t);
 const ftext=t=>q(()=>{if(!usable(t))return t;return String(typeof t.ToString==='function'?t.ToString():t).slice(0,80);});
 const weaponName=w=>ftext(q(()=>LibTagData.GetDisplayName(w.GetWeaponTag(),false)));
 // Nothing of the engine's goes into a reply as an object: its own serialiser could write the whole thing out.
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
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  const m=/^([a-z]+)-(\d{1,2})$/.exec(word);
  if(!m||TOPICS.indexOf(m[1])<0||Number(m[2])<1){out.error='ERROR: unknown word (bodies-N, inventory-N, state-N, catalog-N, sponsor-N, hud-N)';return finish();}
  page(pc,m[1],Number(m[2]));
 }catch(e){out.error=bad(e);}
 return finish();

 // ---- paging: the rows of a topic packed in order against a fixed budget; the head goes on every page
 function page(pc,topic,n){
  let note=global.storeFacts;
  if(!note||note.controller!==pc)note=global.storeFacts={controller:pc,topics:{}};
  let t=note.topics[topic];
  const fresh=t&&n>1&&Date.now()-t.at<=CACHE_MS;
  if(!fresh){
   const built=build(pc,topic);
   const rows=built.rows.slice(0,MAX_ROWS).map((r,i)=>{const s=say(r);return s.length>ROW_MAX?say({i:i,'row-characters':s.length,error:'ERROR: row exceeded bound'}):s;});
   const headText=say(built.head);
   const pages=[];let cur=[],size=headText.length;
   for(const s of rows){if(cur.length&&size+s.length+1>ROWS_BUDGET){pages.push(cur);cur=[];size=headText.length;}cur.push(s);size+=s.length+1;}
   if(cur.length||!pages.length)pages.push(cur);
   t=note.topics[topic]={at:Date.now(),head:headText,pages:pages,rows:rows.length,'rows-cut':Math.max(0,built.rows.length-MAX_ROWS),truncated:!!built.truncated};
   out.rebuilt=n>1;
  }else out.rebuilt=false;
  out.topic=topic;out.page=n;out.pages=t.pages.length;out['built-at']=t.at;out['rows-total']=t.rows;out['rows-cut']=t['rows-cut'];out.truncated=t.truncated;
  out.head=JSON.parse(t.head);
  const mine=n<=t.pages.length?t.pages[n-1]:[];
  out.beyond=n>t.pages.length;
  out['rows-on-page']=mine.length;
  out.rows=mine.map(s=>JSON.parse(s));
 }
 function build(pc,topic){
  const ps=pc.PlayerState;
  const gs=q(()=>LibGameplay.GetGameState(GWorld));
  const c={pc:pc,ps:ps,gs:failed(gs)?null:gs,states:[],truncated:false};
  const st=q(()=>list(ps.AvatarStates));
  c.states=failed(st)?[]:st;
  c.statesRead=st;
  c.nameOf=s=>{const i=c.states.indexOf(s);return i>=0?(NAMES[i]||'body-'+i):null;};
  c.pawnName=p=>{if(!usable(p))return failed(p)?p:null;const s=q(()=>p.AvatarState);return failed(s)?s:c.nameOf(s);};
  const r=topic==='bodies'?bodies(c):topic==='inventory'?inventory(c):topic==='state'?state(c):topic==='catalog'?catalog(c):topic==='sponsor'?sponsor(c):hud(c);
  r.truncated=r.truncated||c.truncated;
  return r;
 }

 // ---- bodies
 function bodies(c){
  const ps=c.ps,pc=c.pc;
  const ids=a=>failed(a)?a:a.map(s=>q(()=>s.getAvatarId()));
  const names=a=>failed(a)?a:a.map(s=>c.nameOf(s));
  const valid=q(()=>list(ps.getValidAvatarStates()));
  const byGetter=q(()=>list(ps.GetAvatarStates()));
  const pawns=q(()=>list(ps.getAvatarPawns()));
  const control=q(()=>pc.K2_GetPawn());
  const primaryId=q(()=>ps.GetPrimaryAvatarStateHandle().AvatarHandle);
  const active=q(()=>ps.GetActiveAvatar());
  const nextState=q(()=>ps.GetNextUncontrolledAvatarState());
  const nextPawn=q(()=>ps.GetNextUncontrolledAvatar());
  const byIndex=[0,1,2,3].map(i=>{const p=q(()=>ps.getAvatarPawnByIndex(i));return usable(p)?c.pawnName(p):(p===null?null:p);});
  const head={'avatar-states-read':failed(c.statesRead)?c.statesRead:c.states.length,
   'max-avatars':q(()=>c.gs.GetMaxAvatarsPerPlayer()),
   'valid-order':names(valid),'valid-ids':ids(valid),
   'avatar-states-order':names(c.states),'avatar-states-ids':ids(c.states),
   'by-getter-order':names(byGetter),
   'pawns-order':failed(pawns)?pawns:pawns.map(p=>c.pawnName(p)),
   'pawn-by-index':byIndex,
   'in-control':c.pawnName(control),
   'primary-id':primaryId,
   'active':usable(active)?c.nameOf(active):active,
   'next-state':usable(nextState)?c.nameOf(nextState):nextState,
   'next-pawn':c.pawnName(nextPawn)};
  const rows=c.states.slice(0,4).map((s,i)=>{
   const pawn=q(()=>s.getPawn()),P=usable(pawn)?pawn:null;
   return {i:i,name:NAMES[i]||'body-'+i,id:q(()=>s.getAvatarId()),pawn:usable(pawn)?short(pawn,90):pawn,
    alive:P?q(()=>P.IsAlive()):null,authority:P?q(()=>P.HasFixedTickAuthority()):null,role:P?q(()=>P.Role):null,
    'valid-at':failed(valid)?valid:valid.indexOf(s),'pawns-at':failed(pawns)||!P?null:pawns.indexOf(P),
    'in-control':!!P&&P===control,primary:failed(primaryId)?primaryId:q(()=>s.getAvatarId()===primaryId),
    active:failed(active)?active:s===active,next:failed(nextState)?nextState:s===nextState};
  });
  return {head:head,rows:rows};
 }

 // ---- inventory
 function weaponRow(w){
  return {id:q(()=>w.getWeaponId()),name:weaponName(w),'class':cls(w)};
 }
 function itemsAt(s,slot){
  const items=q(()=>list(s.GetEquippableItemsBySlot(slot)));
  if(failed(items))return items;
  return items.slice(0,8).map(it=>{
   const w=q(()=>ASpectreWeapon.Cast(it));
   if(usable(w))return weaponRow(w);
   return {'class':cls(it),'item-id':q(()=>it.GetItemId()),count:q(()=>it.GetItemCount())};
  });
 }
 function classId(k){if(!usable(k))return k===undefined?null:k;return q(()=>k.GetDefaultObject().getWeaponId());}
 function inventory(c){
  const rows=c.states.slice(0,4).map((s,i)=>{
   const pawn=q(()=>s.getPawn()),P=usable(pawn)?pawn:null;
   const equip=[['primary',x=>x.getPrimaryEquipment()],['secondary',x=>x.getSecondaryEquipment()],['tertiary',x=>x.getTertiaryEquipment()]].map(e=>{
    const it=q(()=>e[1](s));
    if(!usable(it))return {which:e[0],item:it===null?null:it};
    const inst=q(()=>it.GetPrimaryAbilityInstance());
    return {which:e[0],'class':cls(it),count:q(()=>it.GetItemCount()),limit:q(()=>it.GetItemCountLimit()),
     'ability-owner':usable(inst)?cls(q(()=>inst.GetOwningActorFromActorInfo())):inst,'ability-avatar':usable(inst)?cls(q(()=>inst.GetAvatarActorFromActorInfo())):inst,
     'recharge-owner':cls(q(()=>it.GetSelectorRechargeAbilityInstance().GetOwningActorFromActorInfo()))};
   });
   // The items at slot 16 in the inventory's order: the order the game's getPrimaryEquipment/Secondary/Tertiary take
   // them in (bundle 8279-8290), with each item's preferred index from its tags (78052).
   const at16=q(()=>list(s.GetEquippableItemsBySlot(16)));
   const abilities=failed(at16)?at16:at16.slice(0,6).map((it,k)=>({index:k,'class':cls(it),'item-id':q(()=>it.GetItemId()),
    'preferred-index':q(()=>it.GetPreferredItemSlotIndexFromTags()),count:q(()=>it.GetItemCount()),limit:q(()=>it.GetItemCountLimit())}));
   // Whether the body holds each item of the player's sponsor (FindItemInInventory, study B).
   const granted=q(()=>list(c.ps.GetSponsor().GrantedItemClassesLoaded));
   const sponsorItems=failed(granted)?granted:granted.slice(0,4).map(k=>q(()=>{const x=s.FindItemInInventory(k);return x?cls(x):null;}));
   const hand=P?q(()=>P.GetPrimaryEquippedItem()):null;
   const handWeapon=usable(hand)?q(()=>ASpectreWeapon.Cast(hand)):null;
   return {i:i,name:NAMES[i]||'body-'+i,id:q(()=>s.getAvatarId()),
    'slot-1':itemsAt(s,1),'slot-2':itemsAt(s,2),
    'primary-class-id':classId(q(()=>s.getPrimaryWeaponClass())),'secondary-class-id':classId(q(()=>s.getSecondaryWeaponClass())),
    armor:q(()=>s.getArmor()),'armor-max':q(()=>s.getArmorMax()),
    equipment:equip,abilities:abilities,'sponsor-items':sponsorItems,role:q(()=>s.Role),
    hand:usable(handWeapon)?{weapon:q(()=>handWeapon.getWeaponId())}:{'class':cls(hand)}};
  });
  return {head:{bodies:c.states.length,'in-control':c.pawnName(q(()=>c.pc.K2_GetPawn()))},rows:rows};
 }

 // ---- state
 function loadoutRow(section,L){
  if(!usable(L))return {section:section,error:failed(L)?L:'ERROR: none'};
  const arr=f=>{const a=q(()=>list(f(L)));return failed(a)?a:a.map(k=>classId(k));};
  return {section:section,valid:q(()=>typeof L.IsValid==='function'?L.IsValid():'ERROR: no IsValid'),
   'primary-weapons':arr(x=>x.AvatarPrimaryWeapons),'secondary-weapons':arr(x=>x.AvatarSecondaryWeapons),
   armor:q(()=>list(L.AvatarArmor)),'armor-max':q(()=>list(L.AvatarArmorMax)),
   charges:[q(()=>L.PrimaryEquipmentCharges),q(()=>L.SecondaryEquipmentCharges),q(()=>L.TertiaryEquipmentCharges)]};
 }
 function state(c){
  const ps=c.ps,pc=c.pc,gs=c.gs;
  const rows=[];
  rows.push({section:'money',spendable:q(()=>ps.GetSpendableAmountMoney()),money:q(()=>ps.GetMoney())});
  rows.push(loadoutRow('loadout-initial',q(()=>ps.InitialLoadoutState)));
  rows.push(loadoutRow('loadout-built',q(()=>ps.getPlayerLoadoutState())));
  const tx=q(()=>list(ps.ShopTransactions));
  if(failed(tx))rows.push({section:'transactions',error:tx});
  else{
   rows.push({section:'transactions',count:tx.length,valid:tx.filter(t=>q(()=>t.bIsValid)===true).length});
   tx.slice(-16).forEach((t,k)=>{
    const got=q(()=>list(t.NewItemsReceived));
    rows.push({section:'transaction',i:Math.max(0,tx.length-16)+k,type:tagName(q(()=>t.ShopItem.ItemType)),tag:tagName(q(()=>t.ShopItem.ItemTag)),
     category:tagName(q(()=>t.ShopItem.StoreCategory)),index:q(()=>t.ShopItem.SplitPairItemIndex),valid:q(()=>t.bIsValid),refundable:q(()=>t.bCanRefund),
     received:failed(got)?got:got.slice(0,4).map(k=>classId(k))});
   });
  }
  const hudObj=q(()=>LibScript.GetHUD());
  rows.push({section:'answers','game-state-can-show-purchase-menu':q(()=>gs.CanShowPurchaseMenu()),
   'controller-can-show-purchase-menu':q(()=>pc.CanShowPurchaseMenu()),'shop-enabled-for-player':q(()=>gs.isShopEnabledForPlayer(ps)),
   'can-set-player-sponsor':q(()=>gs.CanSetPlayerSponsor()),'max-rounds':q(()=>gs.GetMaxRounds()),'current-round':q(()=>gs.GetCurrentRound()),
   'in-overtime':q(()=>gs.IsInOverTime()),'is-practice':q(()=>hudObj.Features.bIsPractice),'transaction-index':q(()=>ps.TransactionIndex)});
  rows.push({section:'roles','player-state':q(()=>ps.Role),'player-state-local':q(()=>ps.GetLocalRole()),'player-state-authority':q(()=>ps.HasAuthority()),controller:q(()=>pc.Role),
   bodies:c.states.slice(0,4).map(s=>q(()=>s.Role)),pawns:c.states.slice(0,4).map(s=>q(()=>s.getPawn().Role))});
  // Whether these routines are there (typeof only, never called: study B).
  rows.push({section:'kinds','precache-sponsor':q(()=>typeof pc.Client_PrecacheSponsor),'inventory-by-sponsor':q(()=>typeof c.states[0].InitializeAvatarInventoryBySponsor),
   'active-avatar-changed-add':q(()=>typeof ps.OnActiveAvatarChanged.Add),'spawn-inventory':q(()=>typeof ps.GetSpawnInventory),'game-state-spawn-inventory':q(()=>typeof gs.BP_GetPlayerSpawnInventory),
   'round-valid-kind':q(()=>typeof global.debug._ShopEconomy.IsRoundValidForPurchasingShopItem)});
  const b=global.localBuying;
  const econ=q(()=>global.debug._ShopEconomy);
  rows.push(b?{section:'local-buying',active:q(()=>b.active),'this-controller':q(()=>b.controller===pc),
   'factory-ours':usable(econ)?q(()=>econ.GiveWeaponToPawn!==b.originalFactory&&typeof econ.GiveWeaponToPawn==='function'):econ,
   requests:q(()=>b.requests.length),'last-requests':q(()=>b.requests.slice(-3).map(x=>({method:short(x.method,60),result:short(x.result,40),money:x.money}))),
   errors:q(()=>b.errors.length),'last-errors':q(()=>b.errors.slice(-3).map(x=>short(x,140))),
   weapons:q(()=>b.weapons.length),'last-weapons':q(()=>b.weapons.slice(-3).map(x=>({id:x.id,pawn:short(x.pawn,80),authority:x.authority})))}:{section:'local-buying',installed:false});
  const sp=global.localSponsors;
  rows.push(sp?{section:'local-sponsors',active:q(()=>sp.active),initialized:q(()=>path(sp.initialized)),errors:q(()=>sp.errors.slice(-3).map(x=>short(x,140))),
   requests:q(()=>sp.requests.slice(-3).map(x=>short(x,100)))}:{section:'local-sponsors',installed:false});
  return {head:{'in-control':c.pawnName(q(()=>pc.K2_GetPawn()))},rows:rows};
 }

 // ---- catalog
 function catalog(c){
  const ps=c.ps,gs=c.gs;
  const econ=q(()=>global.debug._ShopEconomy);
  const E=usable(econ)?econ:null;
  const items=q(()=>list(gs.GetShopItemsForPlayer(ps)));
  const head={items:failed(items)?items:items.length};
  const rows=[];
  if(failed(items))return {head:head,rows:rows};
  const weaponIds=it=>{const ws=q(()=>list(it.Weapons));return failed(ws)?ws:ws.map(k=>classId(k));};
  const spec1=items.length>1?weaponIds(items[1]):null;
  const relative=it=>{if(!E)return econ;const d=q(()=>E.GetRelativePurchaseDataForStoreItem(ps,it));
   return usable(d)?{type:short(d.type,20),cost:d.cost,'item-costs':q(()=>list(d.itemCosts))}:d;};
  items.forEach((it,i)=>{
   if(!within()){c.truncated=true;return;}
   const ws=q(()=>list(it.Weapons));
   const row={kind:'item',i:i,tag:tagName(q(()=>it.ItemTag)),category:tagName(q(()=>it.StoreCategory)),type:tagName(q(()=>it.ItemType)),
    cost:q(()=>it.Cost.getValue()),'split-index':q(()=>it.SplitPairItemIndex),single:q(()=>it.bIsSingleWeapon),mixed:q(()=>it.bIsMixedWeaponPairItem),
    'min-round':q(()=>it.MinimumPurchaseRoundInHalf),equipment:q(()=>{const e=it.Equipment;return e?path(e):null;})};
   if(failed(ws))row.weapons=ws;
   else{
    row.weapons=ws.slice(0,12).map((k,j)=>{const d=q(()=>k.GetDefaultObject());
     return usable(d)?{k:j,id:q(()=>d.getWeaponId()),name:weaponName(d),'class':path(k),slot:q(()=>d.GetSlot(ps))}:{k:j,error:failed(d)?d:'ERROR: no default object'};});
    if(ws.length){
     row.generalist=E?q(()=>E.IsGeneralistWeapon(it)):econ;
     row['round-valid']=E?q(()=>E.IsRoundValidForPurchasingShopItem(it)):econ;
     row.price=relative(it);
     if(spec1&&!failed(spec1)&&i!==1&&ws.length>1){const mine=weaponIds(it);row['specialists-as-item-1']=failed(mine)?mine:JSON.stringify(mine.slice(1))===JSON.stringify(spec1.slice(1));}
    }
   }
   rows.push(row);
  });
  // The specialist guns as the freeform menu shows them: item 1 at the indexes 1..8 (123506-123515).
  if(items.length>1){
   for(let k=1;k<=8;k++){
    if(!within()){c.truncated=true;break;}
    const it=q(()=>gs.GetShopItemForPlayer(ps,items[1].ItemTag,items[1].StoreCategory,k));
    if(!usable(it)){rows.push({kind:'specialist',k:k,error:failed(it)?it:'ERROR: none'});continue;}
    const w=q(()=>it.Weapons[k].GetDefaultObject());
    rows.push({kind:'specialist',k:k,'split-index':q(()=>it.SplitPairItemIndex),id:usable(w)?q(()=>w.getWeaponId()):w,name:usable(w)?weaponName(w):w,
     'pair-mixed':q(()=>it.bIsMixedWeaponPairItem),price:relative(it),'meets-requirements':E?q(()=>E.MeetsPurchaseRequirements(ps,it)):econ,
     'shop-weapons':E?q(()=>list(E.GetShopWeapons(it)).map(k=>classId(k))):econ});
   }
  }
  const cache=q(()=>global.debug.ShopWeaponDataCache.weaponIdToShopWeaponDataMap);
  if(!usable(cache))rows.push({kind:'cache',error:cache===null?'ERROR: null':cache});
  else{
   const entries=q(()=>list(cache.values()));
   if(failed(entries))rows.push({kind:'cache',error:entries});
   else{
    rows.push({kind:'cache',size:entries.length});
    entries.slice(0,40).forEach(e=>rows.push({kind:'cached',id:q(()=>e.weaponId),tag:tagName(q(()=>e.shopItemTag)),category:tagName(q(()=>e.shopCategoryTag)),
     index:q(()=>e.splitPairItemIndex),body:q(()=>e.bodyType),primary:q(()=>e.bIsPrimary)}));
   }
  }
  return {head:head,rows:rows};
 }

 // ---- sponsor
 function sponsor(c){
  const ps=c.ps,gs=c.gs;
  const mine=q(()=>ps.GetSponsor());
  const head={'player-sponsor':path(mine),'pending':path(q(()=>ps.PendingSponsor)),'player-sponsor-field':path(q(()=>ps.PlayerSponsor)),'legacy':path(q(()=>ps.LegacyPlayerSponsor)),
   'player-sponsor-name':usable(mine)?ftext(q(()=>mine.SponsorUnlockItem.GetDisplayName())):mine};
  const all=q(()=>list(gs.AbilitySponsors));
  head.sponsors=failed(all)?all:all.length;
  const rows=[];
  if(failed(all))return {head:head,rows:rows};
  all.slice(0,24).forEach((s,i)=>{
   if(!within()){c.truncated=true;return;}
   const granted=q(()=>list(s.GrantedItemClasses));
   const loaded=q(()=>list(s.GrantedItemClassesLoaded));
   rows.push({i:i,path:path(s),name:ftext(q(()=>s.SponsorUnlockItem.GetDisplayName())),tag:tagName(q(()=>s.SponsorTag)),
    'is-player-sponsor':usable(mine)?s===mine:mine,
    descriptions:q(()=>s.SponsorUnlockItem.AbilityDescriptions.length),
    granted:failed(granted)?granted:granted.slice(0,6).map(g=>short(q(()=>typeof g.ToString==='function'?g.ToString():String(g)),120)),
    loaded:failed(loaded)?loaded:loaded.slice(0,6).map(k=>{const d=q(()=>k.GetDefaultObject());
     return {'class':path(k),slot:usable(d)?q(()=>d.GetSlot()):d,index:usable(d)?q(()=>d.GetPreferredItemSlotIndexFromTags()):d,
      limit:usable(d)?q(()=>d.GetItemCountLimit()):d,'item-id':usable(d)?q(()=>d.GetItemId()):d};})});
  });
  return {head:head,rows:rows};
 }

 // ---- hud
 function hud(c){
  const ps=c.ps,pc=c.pc;
  const store=q(()=>global.debug.MobXStore);
  const S=usable(store)?store:null;
  const local=S?q(()=>S.local.localPlayerStateStore):store;
  const L=usable(local)?local:null;
  const idOf=a=>q(()=>a?a.avatarId:null);
  const nameOfId=id=>{if(typeof id!=='number')return null;const i=c.states.findIndex(s=>q(()=>s.getAvatarId())===id);return i>=0?NAMES[i]:null;};
  const rows=[];
  const keys=L?q(()=>list(L.avatarStates.keys())):local;
  rows.push({section:'player-row','is-local-player':L?q(()=>L.owner===ps):local,'avatar-rows':L?q(()=>L.avatarStates.size):local,
   'row-ids':keys,'row-names':failed(keys)?keys:keys.map(nameOfId),
   'primary-id':L?idOf(q(()=>L.primaryAvatar)):local,'secondary-id':L?idOf(q(()=>L.secondaryAvatar)):local,
   'active-id':L?idOf(q(()=>L.activeAvatar)):local,'specialist-id':L?idOf(q(()=>L.specialistAvatar)):local,'generalist-id':L?idOf(q(()=>L.generalistAvatar)):local,
   'spendable-money':L?q(()=>L.spendableMoney):local,'owned-weapon-ids':L?q(()=>list(L.ownedWeaponIds)):local,'requested-item':L?q(()=>short(L.requestedItemToBuy,80)):local,
   'view-target-id':S?q(()=>S.local.viewTargetAvatar?S.local.viewTargetAvatar.avatarId:null):store,'players-sponsor':S?q(()=>path(S.players.get(ps.PlayerId).sponsor)):store});
  const vals=L?q(()=>list(L.avatarStates.values())):local;
  if(!failed(vals)&&vals)vals.slice(0,4).forEach(a=>rows.push({section:'avatar-row',id:idOf(a),name:nameOfId(q(()=>a.avatarId)),
   'primary-weapon':q(()=>a.primaryWeapon?a.primaryWeapon.weaponId:null),'secondary-weapon':q(()=>a.secondaryWeapon?a.secondaryWeapon.weaponId:null),armor:q(()=>a.armor),'slot-16-items':q(()=>{const x=a.inventoryStore.inventoryItems.get(16);return x?list(x).length:0;})}));
  const B=S?q(()=>S.buyMenu):store;
  const U=usable(B)?B:null;
  const g=f=>U?q(()=>f(U)):B;
  rows.push({section:'buy-store','store-data-ready':g(b=>b.bStoreDataReady),'is-primary':g(b=>b.bIsPrimary),
   'desired-generalist':g(b=>b.desiredGeneralistWeaponId),'desired-specialist':g(b=>b.desiredSpecialistWeaponId),
   'owned-primary-ids':g(b=>list(b.ownedPrimaryWeaponIds)),'owned-secondary-ids':g(b=>list(b.ownedSecondaryWeaponIds)),
   'owned-generalist':g(b=>b.ownedGeneralistWeaponId),'owned-specialist':g(b=>b.ownedSpecialistWeaponId),
   'actionable-generalist':g(b=>b.actionableGeneralistWeaponId),'actionable-specialist':g(b=>b.actionableSpecialistWeaponId),
   'selection-state':g(b=>b.buyMenuSelectionState)});
  const H=q(()=>LibScript.GetHUD());
  const menu=usable(H)?q(()=>H.BuyMenu):H;
  const layer=usable(H)?q(()=>H.getInGameMenuContainer().MainLayer):H;
  rows.push({section:'menu','buy-menu-v3-flag':q(()=>LibScript.GET_FEATURE_FLAG('BuyMenuV3',true)),'shop-data-freeform':q(()=>c.gs.ShopData.bIsFreeform),'hud-class':cls(H),
   'buy-menu-class':cls(menu),'buy-menu-is-instance':usable(menu)?q(()=>JS_BuyMenu.Instance===menu):menu,
   'instance-set':q(()=>JS_BuyMenu.Instance!==null&&JS_BuyMenu.Instance!==undefined),
   freeform:usable(menu)?q(()=>menu.isFreeformMenu()):menu,'is-practice':usable(H)?q(()=>H.Features.bIsPractice):H,
   'buy-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_BuyMenu)):layer,
   'sponsor-menu-in-layer':usable(layer)?q(()=>layer.IsScreenClassInLayer(JS_PracticeSponsorSelectMenu)):layer,
   'top-screen':usable(layer)?cls(q(()=>layer.GetTopScreen())):layer});
  rows.push({section:'subscriptions',note:'the selection manager is a module export, not global (study A F34): its subscriptions are not readable; the kind of each body\'s event is',
   events:c.states.slice(0,4).map((s,i)=>({name:NAMES[i],kind:q(()=>typeof s.OnAvatarInventoryChangedCosmetic)}))});
  return {head:{'in-control':c.pawnName(q(()=>pc.K2_GetPawn()))},rows:rows};
 }
})();
