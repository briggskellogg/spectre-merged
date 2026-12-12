// CANDIDATE setup step, three bodies, the store (round 3, store track, S1): "pick a body, then any gun" in the game's
// own freeform buy menu. Not in any start; session store3 sends it as a script stage. Offline test:
// tools/test-three-body-store.cjs. Study: tools/pending/three-body/store/study-2026-12-11.md. Measurements it rests on:
// logs/store2-readings.txt (store2, 2026-12-12, ANSWER pass) and its replies. Line numbers below are lines of
// runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js unless a file is named.
//
// What it changes, while installed, and nothing else (every value it overwrites is read first; 'remove' puts it back):
//   panels   The row that holds the menu's two body panels (PlayerStatusBody1/2, a UMG HorizontalBox, MEASURED store2)
//            gets a third panel of their own class, made the game's way: new <class>(menu) (118325; MEASURED store2 place
//            trial) and parent.AddChildToHorizontalBox (118327). The third panel takes the second panel's display type
//            (1, MEASURED store2) and slot; the first panel's slot is set like the second's, so the three are sized alike
//            (store2: the first Auto, the second Fill 1). Panel n shows body n of ps.AvatarStates (alpha, beta, omega,
//            the order of mod/three-body-colours.js 105-112).
//            Each panel's ShowInventoryWeapons gets an own property on the instance (the class method 121554 shows only
//            the 'specialist' or 'generalist' body). The game calls this.ShowInventoryWeapons from the panel's own
//            autorun (121449, made by SetPlayerState 121411) and from setIsPrimary (121385, the tab handlers 116921,
//            116931); ours calls the game's own UpdateWeaponDisplay(<the body's avatar store>) (121459: name, type,
//            picture, primary or sidearm by the panel's bIsPrimary), then writes, by the widgets' own setters, the
//            body's name (ALPHA, BETA, OMEGA; the body in control adds YOU, where the game writes 'You', 121439), its
//            armor (as 121425-121428), the bar in the body's colour (the colours step's marker hue,
//            mod/three-body-colours.js 64: the borders the game paints in the player's colour, 121400-121403 and
//            121437) and the two place icons (colour and which shows, as 121435-121446). The selected panel's bar is at
//            full colour, the others at alpha DIM_ALPHA (the panel has no selected look of its own: none is in
//            121359-121571). The third panel is bound by the game's own SetPlayerState(ps) (121388); if its autorun
//            did not reach ShowInventoryWeapons (getOwningPlayerState asserts, 9691-9697), that autorun is disposed by
//            the game's CleanupDisposers (9584, 9601) and the panel gets an autorun of ours through the game's
//            UUserWidget.Autorun (9517-9524, 9599): the reply says which ('binding').
//   picking  The panels are HitTestInvisible (visibility 3, MEASURED store1 buy-parts). A panel at 3 is set to 4 (its
//            children can be hit, nothing changes in what is drawn); each of its drawn borders above (visibility 0, 3 or
//            4) is set to 0 and gets OnMouseButtonDownEvent.Bind(fn) (the game's way to take a click on a border:
//            85106, 115099, 159822, 190245; the reply LibWidget.Handled(), 190269). A click on a panel selects its body.
//            One body is always selected: at install the body in control.
//   buying   The twenty gun cells (WeaponButton1..16 of the primary grid, Item1..4 of the sidearm grid; all of class
//            JS_FreeformBuyMenuWeaponButton, 120427) get three own properties on the instance:
//            handlePurchasePressed (ours: buy for the selected body), handleRefundPressed (ours: nothing; the game's
//            right click and virtual-cursor click call this.handleRefundPressed at click time, 118064, 118024, and the
//            freeform one runs the pair flow, 122453-122458) and updateOtherVisualState (the game's, 122292, then our
//            per-body OWNED mark). The press reaches a cell through PurchaseButton.OnPressed, bound in the cell's
//            Construct as Add(this, this.handlePurchasePressed) (117979) and removed in Destruct as
//            Remove(this, this.handlePurchasePressed) (117991): the function is read at bind time. So: with the menu
//            open at install, the binding is swapped (Remove(cell, the class's handler), Add(cell, ours)); with no screen
//            in the layer and cells never constructed (cell.PlayerState null, set only in Construct 117978), the next
//            Construct binds ours by itself. A menu that was opened before and is closed now is refused (whether its
//            old binding is still there cannot be told). The game's pair flow (selectionManager.weaponItemClicked,
//            122463, 182228) is therefore not called by any press on a cell while installed.
//            A buy: the selected body must not hold the gun already (slot 1 or 2), the game's own gates must pass
//            (ShopEconomy.IsShopEnabledForPlayer 44520 and MeetsPurchaseRequirements 44088, as the game's purchase
//            43424-43429), the price is the game's own price of that single gun (ShopEconomy.GetPriceForShopItem on the
//            cell's ShopItem, which setWeaponButtonData marks single, 122121-122122, 43902-43905), and it must be at
//            most the spendable money (+ the refund below), as 43452. The gun class is the cell's
//            ShopItem.Weapons[SplitPairItemIndex] (122125). It is given to the selected body's pawn by our buying step's
//            factory (mod/restore-local-buying.js 16-39, reached as global.debug._ShopEconomy.GiveWeaponToPawn, under
//            Role 3 on the controller and every pawn for the synchronous call only, restored in finally: as that
//            step's dispatch 40-54 and store2's give trial, MEASURED), and the money changes by the game's own routine
//            ps.addMoney (8556; the purchase calls it as addMoney(itemCost * -1), 43464). The gun a body held in that
//            slot goes where the factory puts a replaced item: the game's cache (TryAddItemToTeamSharedInventory
//            returns false, 43742-43750; then LibSpectre.TryAddItemToGameCache, restore-local-buying.js 35), as the
//            game's refund puts a refunded gun (44400). No shop transaction is made; the game's purchase sound is
//            played as 80446-80449 do.
//   refund   REFUND_ON_REPLACE (one constant). The game's rule (43436-43448, 43565-43570, 44312-44439, 44465-44474): a
//            different purchase of the same type first refunds the earlier one while it is refundable, i.e. while its
//            guns are still held, giving back what was paid. Built here per body and slot: replacing a gun that THIS
//            step sold to THAT body, and that the body still holds (the same actor), gives back what was paid for it;
//            each sale is refunded at most once (its record is replaced at the next buy). A gun not sold by this step
//            (the starting pistol, a gun of the game's pair purchase) gives nothing back.
//   OWNED    The cell's OWNED mark follows the selected body (owned = that body holds the gun), by the game's own
//            setIsOwned (118135), setPrice (118115: the price shown is the price charged) and updateCanPurchaseState
//            (122440), and the overlay, border and highlight as 122310-122330 set them.
// The buy menu is never closed by this step and no save call is added: the menu's OnExit, which the owner's own close
// runs in every start, calls the save game's SaveIfDirty (117145); this step does not change that.
//
// Words (global.scriptStageWord; only its own words are taken and cleared, any other is left as it is and installs):
//   install (or none)  install on the HUD's buy menu instance; once per instance: again on the same instance only
//                      reports; on a new instance (the range left and entered again) the old record is removed first.
//                      The reply carries "check":"three-body-store:1:installed" when, and only when, it is installed.
//   state              what the panels show, the selected body, each body's guns, the money, what is replaced.
//   select-<body>      alpha, beta or omega: the same code as a click on that panel.
//   buy-<gun id>       the same code as a press on the cell that shows that gun.
//   press-<gun id>     a press sent the way the game's own script sends one to a button: the button's delegate
//                      broadcast (<button>.OnClicked.Broadcast(), 107921, 109232, 110507; here the cell's
//                      PurchaseButton.OnPressed.Broadcast()). It reaches whatever is bound to the cell's button: the
//                      reply says whether the step's handler was reached ('reached') and what it did ('result').
//   click-<body>       the panel's own click routine called by script: the delegate the step bound on the panel's
//                      first bound border, executed (<delegate>.Execute(...), as the game's script calls a bound
//                      delegate, 37925, 124168), with a geometry and a pointer event made by their constructors when
//                      the engine has them, else nothing. The reply says whether it was sent, whether the step's click
//                      function was reached and the selection before and after. No real mouse event is made.
//   remove            everything back: the third panel out, the handlers and bindings back, the slots, visibilities,
//                      colours and texts as read before. Sold guns stay with their bodies and the money stays.
// Inert, and says why: outside the standalone practice range, with two bodies (or not three), not the freeform menu,
// another screen on top of the menu layer, our buying step not active. Labels in replies are lower-case and
// hyphenated: the engine rewrites reflected names in script text; members are reached through code.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const STEP='three-body-store',VERSION=1,MAX_REPLY=6900;
 const CHECK=STEP+':'+VERSION+':installed';
 const NAMES=['alpha','beta','omega'];
 const LABELS=['ALPHA','BETA','OMEGA'],YOU_SUFFIX=' (YOU)';
 // The markers' hue of mod/three-body-colours.js 64 (alpha yellow, beta blue, omega red), alpha 1.
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const DIM_ALPHA=0.35;
 // The refund rule, one constant (see 'refund' above).
 const REFUND_ON_REPLACE=true;
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d)=>{try{const v=f();return v===undefined?(d===undefined?null:d):v;}catch(e){return d===undefined?null:d;}};
 const usable=v=>v!==null&&v!==undefined;
 const gunId=v=>typeof v==='string'&&v.length>0&&v.indexOf('ERROR')!==0;
 const list=v=>read(()=>Array.from(v),[]);
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const ftext=t=>read(()=>String(typeof t.ToString==='function'?t.ToString():t).slice(0,60));
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const finish=o=>{
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:STEP,version:VERSION,error:bad(e)});}
  if(s.length>MAX_REPLY&&o.state){delete o.state.panels;o.state['panels-cut']=true;s=ascii(JSON.stringify(o));}
  if(s.length>MAX_REPLY)s=JSON.stringify({step:STEP,version:VERSION,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 // An own property on an engine object's instance: its value differs from the one its prototype chain gives.
 const ownDiffers=(o,pick)=>read(()=>pick(o)!==pick(Object.getPrototypeOf(o)),true);

 // ---- the word
 const raw=String(global.scriptStageWord||'');
 let word='install';
 if(raw==='install'||raw==='state'||raw==='remove'||/^select-(alpha|beta|omega)$/.test(raw)||/^buy-[a-z0-9_]{1,60}$/.test(raw)||/^press-[a-z0-9_]{1,60}$/.test(raw)||/^click-(alpha|beta|omega)$/.test(raw)){word=raw;global.scriptStageWord='';}
 const reply={step:STEP,version:VERSION,word:word};
 const previous=global.threeBodyStore;

 // ---- where we are (as mod/three-body-colours.js 97-110)
 const world=GWorld;
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 const valid=o=>usable(o)&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 function scopeWhy(){
  const ok=read(()=>!global.Merged&&LibJavascript.GetNetMode(world)===0&&valid(pc)&&String(pc).includes('ShootingRangeController')&&
   LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&LibGameplay.GetPlayerController(world,0)===pc&&valid(ps),false)===true;
  return ok?null:'standalone practice range required';
 }
 const H=read(()=>LibScript.GetHUD());
 const layer=read(()=>H.getInGameMenuContainer().MainLayer);
 const menu=read(()=>H.BuyMenu);
 const topOf=()=>read(()=>layer.GetTopScreen());
 const isOpen=()=>usable(menu)&&topOf()===menu;

 if(word==='state'){
  reply.installed=!!(previous&&previous.active);
  reply.state=previous&&typeof previous.report==='function'?read(()=>previous.report(),{error:'ERROR: report failed'}):null;
  if(!previous)reply.why='not installed';
  return finish(reply);
 }
 if(word==='remove'){
  if(!previous||!previous.active){reply.removed=false;reply.why='not installed';return finish(reply);}
  reply.removed=true;
  reply.result=read(()=>previous.remove('word'),{error:'ERROR: remove failed'});
  reply.state=read(()=>previous.report(),null);
  return finish(reply);
 }
 if(word.indexOf('select-')===0||word.indexOf('buy-')===0||word.indexOf('press-')===0||word.indexOf('click-')===0){
  const why=!previous||!previous.active?'not installed':previous.currentWhy();
  if(why){reply.refused=why;return finish(reply);}
  if(word.indexOf('select-')===0)reply.result=previous.select(NAMES.indexOf(word.slice(7)),'word');
  else if(word.indexOf('press-')===0)reply.result=previous.pressById(word.slice(6));
  else if(word.indexOf('click-')===0)reply.result=previous.clickPanel(NAMES.indexOf(word.slice(6)));
  else reply.result=previous.buyById(word.slice(4));
  reply.state=read(()=>previous.report(),null);
  return finish(reply);
 }

 // ---- install
 const inert=why=>{reply.installed=false;reply.inert=true;reply.why=why;return finish(reply);};
 if(previous&&previous.active){
  if(previous.menu===menu&&previous.world===world&&previous.controller===pc&&!previous.currentWhy()){
   reply.installed=true;reply.check=CHECK;reply['already-installed']=true;reply.state=read(()=>previous.report(),null);
   return finish(reply);
  }
  reply['removed-earlier']=read(()=>previous.remove(previous.menu===menu?'installed again':'menu made anew'),{error:'ERROR: remove failed'});
 }
 const scope=scopeWhy();
 if(scope)return inert(scope);
 const gs=read(()=>LibGameplay.GetGameState(world));
 const states=list(read(()=>ps.AvatarStates));
 const cap=read(()=>gs.GetMaxAvatarsPerPlayer());
 reply.bodies=states.length;
 if(states.length===2)return inert('two bodies: the game\'s own two panels serve them; nothing is changed');
 if(states.length!==3||cap!==3||new Set(states).size!==3)return inert('three bodies required (list '+states.length+', game '+cap+')');
 if(!usable(H)||!usable(layer)||!usable(menu))return inert('no buy menu on the HUD');
 if(read(()=>H.Features.bIsPractice)!==true)return inert('the HUD does not say practice');
 if(read(()=>menu.isFreeformMenu())!==true)return inert('not the freeform buy menu');
 const top=topOf();
 if(usable(top)&&top!==menu)return inert('another screen is on top of the menu layer');
 const open=top===menu;
 if(!open&&read(()=>layer.IsScreenLoading())===true)return inert('a screen is loading in the menu layer');
 const econ=read(()=>global.debug._ShopEconomy);
 // Our buying step's record, read at every use (that step may be installed again).
 const buyingReady=()=>{const B=global.localBuying;return !!B&&B.active===true&&B.controller===pc&&usable(econ)&&typeof read(()=>econ.GiveWeaponToPawn)==='function'&&read(()=>econ.GiveWeaponToPawn)!==B.originalFactory;};
 if(!buyingReady())return inert('our buying step (mod/restore-local-buying.js) is not active with its factory for this controller');
 const b1=read(()=>menu.PlayerStatusBody1),b2=read(()=>menu.PlayerStatusBody2);
 const row=read(()=>b1.GetParent());
 if(!usable(b1)||!usable(b2)||!usable(row)||read(()=>b2.GetParent())!==row)return inert('the two body panels or their row could not be read');
 if(!/UMG\.HorizontalBox$/.test(String(read(()=>LibSystem.GetPathName(row.GetClass()),''))))return inert('the panels\' row is not a HorizontalBox');
 if(read(()=>row.GetChildrenCount())!==2||read(()=>row.GetChildAt(0))!==b1||read(()=>row.GetChildAt(1))!==b2)return inert('the row does not hold exactly the two panels');
 const pg=read(()=>menu.PrimaryWeaponGridWidget),sg=read(()=>menu.SecondaryWeaponGridWidget);
 const PRIMARY=[g=>g.WeaponButton1,g=>g.WeaponButton2,g=>g.WeaponButton3,g=>g.WeaponButton4,g=>g.WeaponButton5,g=>g.WeaponButton6,g=>g.WeaponButton7,g=>g.WeaponButton8,
  g=>g.WeaponButton9,g=>g.WeaponButton10,g=>g.WeaponButton11,g=>g.WeaponButton12,g=>g.WeaponButton13,g=>g.WeaponButton14,g=>g.WeaponButton15,g=>g.WeaponButton16];
 const SIDEARM=[g=>g.Item1,g=>g.Item2,g=>g.Item3,g=>g.Item4];
 const cells=[];
 PRIMARY.forEach((f,k)=>cells.push({label:'gun-'+(k+1),slot:1,w:read(()=>f(pg))}));
 SIDEARM.forEach((f,k)=>cells.push({label:'sidearm-'+(k+1),slot:2,w:read(()=>f(sg))}));
 if(cells.some(c=>!usable(c.w)||typeof read(()=>c.w.handlePurchasePressed)!=='function'||!usable(read(()=>c.w.PurchaseButton))))return inert('a gun cell or its button could not be read');
 if(cells.some(c=>ownDiffers(c.w,w=>w.handlePurchasePressed)||ownDiffers(c.w,w=>w.handleRefundPressed)||ownDiffers(c.w,w=>w.updateOtherVisualState)))
  return inert('a gun cell already has a handler of its own (another step?)');
 if([b1,b2].some(b=>ownDiffers(b,w=>w.ShowInventoryWeapons)))return inert('a body panel already has a display of its own (another step?)');
 if(!open&&cells.some(c=>usable(read(()=>c.w.PlayerState))))
  return inert('the buy menu was opened before and is closed now: its gun cells may still hold the game\'s binding; install while it is open');

 // ---- the record
 const S={version:VERSION,active:true,world:world,controller:pc,menu:menu,row:row,selected:0,open:open,
  panels:[],cells:cells,ledger:[{},{},{}],errors:[],
  counts:{presses:0,bought:0,refunds:0,'refund-clicks-ignored':0,'panel-clicks':0,selects:0,refused:{},spent:0,refunded:0},
  last:null,binding:null,'left-behind':null,removed:null};
 const fail=(where,e)=>{S.errors.push(where+': '+bad(e));if(S.errors.length>12)S.errors.shift();};
 const tryDo=(where,f)=>{try{return f();}catch(e){fail(where,e);return null;}};
 const controlIndex=()=>states.indexOf(read(()=>pc.K2_GetPawn().AvatarState));
 const idOfWeapon=it=>{const w=read(()=>ASpectreWeapon.Cast(it));return usable(w)?read(()=>w.getWeaponId()):null;};
 const itemsIn=(i,slot)=>list(read(()=>states[i].GetEquippableItemsBySlot(slot)));
 const held=i=>itemsIn(i,1).concat(itemsIn(i,2)).map(idOfWeapon).filter(gunId);
 const avatarStore=i=>read(()=>{const D=global.debug&&global.debug.MobXStore?global.debug.MobXStore:MobXStore;return D.local.localPlayerStateStore.avatarStates.get(states[i].getAvatarId());});
 const colour=(i,a)=>{const c=new FLinearColor();c.R=HUE[i][0];c.G=HUE[i][1];c.B=HUE[i][2];c.A=a;return c;};
 const copyColour=c=>{if(!usable(c))return null;const v=read(()=>[c.R,c.G,c.B,c.A]);if(!v||!v.every(Number.isFinite))return null;const n=new FLinearColor();n.R=v[0];n.G=v[1];n.B=v[2];n.A=v[3];return n;};
 const arr=c=>usable(c)?read(()=>[r3(c.R),r3(c.G),r3(c.B),r3(c.A)]):null;
 const BARS=[w=>w.PlayerColorGradient,w=>w.PlayerColorBand,w=>w.PlayerColorNotch,w=>w.PlayerColorNameBorder,w=>w.BodyNameTextBorder];
 const ICONS=[w=>w.PlacePrimaryActiveStatusIcon,w=>w.PlaceSecondaryActiveStatusIcon];
 const handled=()=>read(()=>LibWidget.Handled(),null)||read(()=>new FEventReply(),null);
 const unhandled=()=>read(()=>LibWidget.Unhandled(),null)||read(()=>new FEventReply(),null);

 // ---- the panels' display
 function paintWeapon(P,i){
  const w=P.w;
  const store=avatarStore(i);
  try{
   if(!usable(store))throw new Error('no avatar store for '+NAMES[i]);
   w.UpdateWeaponDisplay(store);
   P.via='game';P['display-error']=null;
  }catch(e){
   P.via='setters';P['display-error']=bad(e);
   // The same routines as 121480-121497 and 121549-121550, from the body's own item.
   tryDo('paint-'+NAMES[i],()=>{
    const primary=read(()=>w.bIsPrimary,true)!==false;
    const it=itemsIn(i,primary?1:2)[0];
    const weapon=read(()=>ASpectreWeapon.Cast(it));
    if(!usable(weapon)){w.WeaponPending.SetVisibility(1);w.WeaponOwnershipState.SetActiveWidgetIndex(1);return;}
    const tag=weapon.GetWeaponTag();
    w.WeaponIcon.SetBrushFromTexture(LibTagData.GetBuyMenuDisplayIcon(tag,false),true);
    w.AmmoIcon.SetBrushFromTexture(LibTagData.GetDisplayTypeIcon(tag,false),true);
    w.WeaponIcon.SetVisibility(0);
    w.WeaponNameText.SetText(LibTagData.GetDisplayName(tag,false));
    w.WeaponTypeText.SetText(LibTagData.GetDisplayType(tag,false));
    w.WeaponOwnershipState.SetActiveWidgetIndex(0);
   });
  }
 }
 function paint(i){
  const P=S.panels[i];
  if(!P||!usable(P.w))return;
  const w=P.w;
  P.paints++;
  if(i===2&&S.panels[0])tryDo('follow-tab',()=>{w.bIsPrimary=read(()=>S.panels[0].w.bIsPrimary,true)!==false;});
  paintWeapon(P,i);
  const ctl=controlIndex()===i,sel=S.selected===i;
  tryDo('name-'+NAMES[i],()=>w.BodyNameText.SetText(FText.AsInvariant(LABELS[i]+(ctl?YOU_SUFFIX:''))));
  tryDo('armor-'+NAMES[i],()=>{
   const st=avatarStore(i);const armor=usable(st)&&typeof st.armor==='number'?st.armor:read(()=>states[i].getArmor(),0);
   if(w.ArmorAmount)w.ArmorAmount.SetPercent(armor/50);
   if(w.ArmorTextLeft){w.ArmorTextLeft.SetText(FText.AsNumber(armor));const sc=new FSlateColor();sc.SpecifiedColor=armor===0?w.NoArmorBrushColor:w.DefaultArmorBrushColor;w.ArmorTextLeft.SetColorAndOpacity(sc);}
  });
  for(const f of BARS){const m=read(()=>f(w));if(usable(m))tryDo('bar-'+NAMES[i],()=>m.SetBrushColor(colour(i,sel?1:DIM_ALPHA)));}
  const icons=ICONS.map(f=>read(()=>f(w)));
  icons.forEach((m,k)=>{if(!usable(m))return;tryDo('icon-'+NAMES[i],()=>{m.SetColorAndOpacity(colour(i,1));m.SetVisibility(k===0?(ctl?0:2):(ctl?2:0));});});
 }
 let painting=false;
 function onShow(i,store){
  const P=S.panels[i];
  if(!S.active){if(P&&P.proto&&i<2)return P.proto.call(P.w,store);return;}
  P.shows++;
  if(painting){paint(i);return;}
  painting=true;
  try{paint(i);if(i===0&&S.panels[2])paint(2);}finally{painting=false;}
 }

 // ---- the cells: quote, mark, press
 function quote(c,i){
  const w=c.w,item=read(()=>w.ShopItem);
  const price=read(()=>econ.GetPriceForShopItem(item,undefined));
  const gates=read(()=>econ.IsShopEnabledForPlayer(ps))===true&&read(()=>econ.MeetsPurchaseRequirements(ps,item))===true;
  const replaced=itemsIn(i,c.slot)[0]||null;
  const L=S.ledger[i][c.slot];
  const refund=REFUND_ON_REPLACE&&L&&usable(replaced)&&L.item===replaced?L.paid:0;
  const money=read(()=>ps.GetSpendableAmountMoney());
  const priced=typeof price==='number'&&isFinite(price)&&price>=0;
  return {item,price,gates,replaced,refund,money,priced,afford:gates&&priced&&typeof money==='number'&&price<=money+refund};
 }
 function mark(c){
  const w=c.w,id=read(()=>w.WeaponId);
  if(!gunId(id))return;
  const i=S.selected,owned=held(i).indexOf(id)>=0,q=quote(c,i);
  tryDo('mark-'+c.label,()=>{
   if(q.priced)w.setPrice(q.price,q.price);
   w.bCanPurchase=!owned&&q.afford;
   w.setIsOwned(owned,true);
   if(w.OwnedOverlay)w.OwnedOverlay.SetVisibility(owned?4:1);
   if(w.OwnedBorders)w.OwnedBorders.SetVisibility(owned?4:1);
   const ok=w.OwnedBrushColor,def=w.DefaultBrushColor;
   if(w.WeaponNameTextHoveredBorder)w.WeaponNameTextHoveredBorder.SetBrushColor(owned?ok:def);
   if(w.BGHighlight){w.BGHighlight.SetBrushColor(owned?ok:def);w.BGHighlight.SetVisibility(owned?4:1);}
   w.updateCanPurchaseState();
  });
 }
 function refresh(){for(let i=0;i<S.panels.length;i++)paint(i);for(const c of S.cells)mark(c);}
 function done(r,outcome){
  r.outcome=outcome;
  if(outcome!=='bought')S.counts.refused[outcome]=(S.counts.refused[outcome]||0)+1;
  S.last=r;
  return r;
 }
 function press(c,via){
  S.counts.presses++;
  const i=S.selected,st=states[i],w=c.w,id=read(()=>w.WeaponId);
  const r={via:via,cell:c.label,body:NAMES[i],gun:gunId(id)?id:null};
  if(!gunId(id))return done(r,'empty-cell');
  if(held(i).indexOf(id)>=0)return done(r,'already-held');
  const item=read(()=>w.ShopItem),k=read(()=>item.Weapons[item.SplitPairItemIndex]);
  if(!usable(k)||read(()=>k.GetDefaultObject().getWeaponId())!==id)return done(r,'no-gun-class');
  const q=quote(c,i);
  r.price=q.price;r.refund=q.refund;r['money-before']=q.money;
  if(!q.gates)return done(r,'game-gates-refuse');
  if(!q.priced)return done(r,'no-price');
  if(!q.afford)return done(r,'cannot-afford');
  if(!buyingReady())return done(r,'buying-step-not-ready');
  const pawn=read(()=>st.getPawn()),pawns=list(read(()=>ps.getAvatarPawns()));
  if(!usable(pawn)||pawns.indexOf(pawn)<0)return done(r,'no-pawn');
  const actors=[pc].concat(pawns),roles=actors.map(a=>read(()=>a.Role));
  let given=null,phase='give',refunded=0,charged=0;
  try{
   for(const a of actors)a.Role=3;
   try{const res=econ.GiveWeaponToPawn(pawn,k,null,null);given=read(()=>res.WeaponReceived);}
   catch(e){r['give-error']=bad(e);}
   // The factory can throw after the gun is already in the body (its cosmetics or equip, restore-local-buying.js
   // 30-31): what the body holds decides, not the throw, so that a gun in a body is never free.
   if(!usable(given)||idOfWeapon(given)!==id)given=itemsIn(i,1).concat(itemsIn(i,2)).find(it=>idOfWeapon(it)===id)||null;
   if(usable(given)){
    phase='money';
    if(q.refund>0){ps.addMoney(q.refund);refunded=q.refund;}
    ps.addMoney(q.price*-1);charged=q.price;
    phase='done';
   }
  }catch(e){r.error=phase+': '+bad(e);}
  finally{actors.forEach((a,n)=>{try{a.Role=roles[n];}catch(x){}});}
  r['roles-restored']=actors.every((a,n)=>read(()=>a.Role)===roles[n]);
  r.charged=charged;r.refunded=refunded;
  r['money-after']=read(()=>ps.GetSpendableAmountMoney());
  r['money-as-expected']=typeof q.money==='number'&&r['money-after']===q.money-charged+refunded;
  if(phase==='give'){refresh();return done(r,'give-failed');}
  // The sale's record: replaced at every buy in this slot, so a sale is refunded at most once.
  S.ledger[i][c.slot]={item:given,id:id,paid:charged};
  S.counts.spent+=charged;S.counts.refunded+=refunded;if(refunded>0)S.counts.refunds++;
  if(phase==='done'){
   S.counts.bought++;
   tryDo('sound',()=>{const snd=econ.GetItemPurchaseSoundByShopItemType(item,true);const p=pc.K2_GetPawn();if(snd&&p)LibAudio.playSoundToViewer(snd,p);});
  }
  refresh();
  return done(r,phase==='done'?'bought':'money-failed');
 }
 function select(i,via){
  if(!(i>=0&&i<3))return {outcome:'unknown-body'};
  S.selected=i;S.counts.selects++;
  refresh();
  return {outcome:'selected',body:NAMES[i],via:via};
 }
 function onPanelClick(i){
  if(!S.active)return unhandled();
  S.counts['panel-clicks']++;
  tryDo('panel-click',()=>select(i,'click'));
  return handled();
 }
 function onPress(c){
  if(!S.active)return c.proto.press.call(c.w);
  try{return press(c,'click');}catch(e){fail('press',e);}
 }
 function onRefund(c){
  if(!S.active)return c.proto.refund.call(c.w);
  S.counts['refund-clicks-ignored']++;
 }
 function onVisual(c,args){
  const v=c.proto.visual.apply(c.w,args);
  if(S.active)mark(c);
  return v;
 }

 // ---- remove: everything back, step by step; what could not be put back is listed
 function remove(why){
  const left=[];
  const step=(what,f)=>{try{const ok=f();if(ok===false)left.push(what);}catch(e){left.push(what+': '+bad(e));}};
  S.active=false;
  const openNow=isOpen();
  for(const c of S.cells){
   if(!c.installed)continue;
   const w=c.w;
   // Ours is bound now if the menu is open and either this step swapped it (installed while open) or the cell's own
   // Construct bound it (installed before the first opening). With the menu closed nothing is swapped: a binding of
   // ours that a close left in place hands every press to the game's own handler from now on (onPress).
   if(openNow&&(c.swapped||!S.open))step(c.label+' binding',()=>{const d=w.PurchaseButton.OnPressed;d.Remove(w,c.ours.press);d.Add(w,c.proto.press);c.swapped=false;return true;});
   step(c.label+' handlers',()=>{
    if(w.handlePurchasePressed===c.ours.press)delete w.handlePurchasePressed;
    if(w.handleRefundPressed===c.ours.refund)delete w.handleRefundPressed;
    if(w.updateOtherVisualState===c.ours.visual)delete w.updateOtherVisualState;
    if(w.handlePurchasePressed===c.ours.press)w.handlePurchasePressed=c.proto.press;
    if(w.handleRefundPressed===c.ours.refund)w.handleRefundPressed=c.proto.refund;
    if(w.updateOtherVisualState===c.ours.visual)w.updateOtherVisualState=c.proto.visual;
    return w.handlePurchasePressed===c.proto.press&&w.handleRefundPressed===c.proto.refund&&w.updateOtherVisualState===c.proto.visual;
   });
   // The game's own price and look again (setButtonData 118035-118041, then its own updatePurchaseState).
   if(gunId(read(()=>w.WeaponId)))step(c.label+' look',()=>{const it=w.ShopItem;w.setPrice(econ.OnRequestShopPrice(ps,it),econ.GetPriceForShopItem(it,undefined));w.updatePurchaseState();return true;});
   c.installed=false;
  }
  for(let i=S.panels.length-1;i>=0;i--){
   const P=S.panels[i],w=P.w;
   for(const b of P.borders){
    if(b.bound)step(NAMES[i]+' click',()=>{b.m.OnMouseButtonDownEvent.Unbind();b.bound=false;return true;});
    if(b.visSet)step(NAMES[i]+' border visibility',()=>{b.m.SetVisibility(b.v0);return true;});
   }
   if(P.visSet)step(NAMES[i]+' panel visibility',()=>{w.SetVisibility(P.vis0);return true;});
   if(P.made){
    step('third panel autorun',()=>{w.CleanupDisposers();return true;});
    step('third panel out',()=>{if(P.inRow)S.row.RemoveChild(w);return read(()=>w.GetParent())!==S.row;});
    continue;
   }
   step(NAMES[i]+' display',()=>{
    if(w.ShowInventoryWeapons===P.ours)delete w.ShowInventoryWeapons;
    if(w.ShowInventoryWeapons===P.ours)w.ShowInventoryWeapons=P.proto;
    return w.ShowInventoryWeapons===P.proto;
   });
   for(const b of P.borders)if(b.col0)step(NAMES[i]+' bar colour',()=>{b.m.SetBrushColor(b.col0);return true;});
   for(const x of P.icons){if(x.col0)step(NAMES[i]+' icon colour',()=>{x.m.SetColorAndOpacity(x.col0);return true;});if(typeof x.v0==='number')step(NAMES[i]+' icon',()=>{x.m.SetVisibility(x.v0);return true;});}
   for(const t of P.texts)if(usable(t.t0))step(NAMES[i]+' text',()=>{t.m.SetText(t.t0);return true;});
   if(typeof P.armor0==='number')step(NAMES[i]+' armor bar',()=>{w.ArmorAmount.SetPercent(P.armor0);return true;});
   if(P.slot0)step(NAMES[i]+' slot',()=>{const s=UHorizontalBoxSlot.Cast(w.Slot);s.SetPadding(P.slot0.padding);s.SetSize(P.slot0.size);s.SetHorizontalAlignment(P.slot0.ha);return true;});
   // The game's own display of its weapon again (setIsPrimary calls the class's ShowInventoryWeapons, 121382-121386).
   step(NAMES[i]+' game display',()=>{w.setIsPrimary(read(()=>w.bIsPrimary,true)!==false);return true;});
  }
  step('row as before',()=>read(()=>S.row.GetChildrenCount())===2&&read(()=>S.row.GetChildAt(0))===S.panels[0].w&&read(()=>S.row.GetChildAt(1))===S.panels[1].w);
  S['left-behind']=left;S.removed={why:why,'menu-open':openNow,at:Date.now()};
  return {why:why,'menu-open':openNow,'left-behind':left};
 }

 // ---- the report
 function report(){
  const money=read(()=>ps.GetSpendableAmountMoney());
  const P=S.panels.map((p,i)=>({body:NAMES[i],made:!!p.made,index:read(()=>S.row.GetChildIndex(p.w)),
   name:ftext(read(()=>p.w.BodyNameText.GetText())),weapon:ftext(read(()=>p.w.WeaponNameText.GetText())),type:ftext(read(()=>p.w.WeaponTypeText.GetText())),
   bar:arr(read(()=>(p.borders[0]||{}).m.BrushColor)),'display-type':read(()=>p.w.BodyDisplayType),primary:read(()=>p.w.bIsPrimary),
   via:p.via,shows:p.shows,paints:p.paints,clickable:p.borders.filter(b=>b.bound).length,
   size:read(()=>{const s=UHorizontalBoxSlot.Cast(p.w.Slot).Size;return [s.SizeRule,r3(s.Value)];})}));
  return {active:S.active,'menu-open':isOpen(),selected:NAMES[S.selected],'in-control':NAMES[controlIndex()]||null,money:money,
   bodies:states.map((s,i)=>({body:NAMES[i],'slot-1':itemsIn(i,1).map(idOfWeapon),'slot-2':itemsIn(i,2).map(idOfWeapon)})),
   panels:P,'row-children':read(()=>S.row.GetChildrenCount()),
   sales:S.ledger.map((L,i)=>Object.keys(L).map(k=>[NAMES[i],Number(k),L[k].id,L[k].paid])).reduce((a,b)=>a.concat(b),[]),
   replaced:{cells:S.cells.filter(c=>c.installed).length,'bindings-swapped':S.cells.filter(c=>c.swapped).length,
    'panel-displays':S.panels.filter(p=>p.ours&&read(()=>p.w.ShowInventoryWeapons)===p.ours&&read(()=>p.w.GetParent())===S.row).length,
    'borders-bound':S.panels.reduce((n,p)=>n+p.borders.filter(b=>b.bound).length,0),'third-panel':S.panels[2]?read(()=>S.panels[2].w.GetParent())===S.row:false,
    'first-slot-set':!!(S.panels[0]&&S.panels[0].slot0)},
   binding:S.binding,counts:S.counts,last:S.last,
   rule:{price:'ShopEconomy.GetPriceForShopItem of the single gun','refund-on-replace':REFUND_ON_REPLACE},
   errors:S.errors.slice(-4),removed:S.removed,'left-behind':S['left-behind']};
 }
 function currentWhy(){
  if(!S.active)return 'not installed';
  if(GWorld!==S.world||read(()=>LocalRangeController)!==pc)return 'the range was left';
  if(read(()=>LibScript.GetHUD().BuyMenu)!==S.menu)return 'the buy menu was made anew: install again';
  const t=topOf();
  if(usable(t)&&t!==S.menu)return 'another screen is on top of the menu layer';
  return null;
 }
 function buyById(id){
  const c=S.cells.find(x=>read(()=>x.w.WeaponId)===id);
  if(!c)return {outcome:'no-cell-shows-that-gun',gun:id};
  return press(c,'word');
 }
 // A press through the cell's button as bound now (the step's handler, if the binding was swapped or the cell's own
 // Construct bound it): the delegate broadcast, as the game's script sends a press to a button (110507).
 function pressById(id){
  const c=S.cells.find(x=>read(()=>x.w.WeaponId)===id);
  if(!c)return {outcome:'no-cell-shows-that-gun',gun:id};
  const n0=S.counts.presses,last0=S.last,m0=read(()=>ps.GetSpendableAmountMoney());
  let sent;
  try{c.w.PurchaseButton.OnPressed.Broadcast();sent=true;}catch(e){sent=bad(e);}
  const reached=S.counts.presses>n0;
  return {via:'broadcast',cell:c.label,gun:id,sent:sent,reached:reached,presses:S.counts.presses-n0,
   result:reached&&S.last!==last0?S.last:null,'money-before':m0,'money-after':read(()=>ps.GetSpendableAmountMoney())};
 }
 // The panel's click routine as bound now: the delegate on its first bound border, executed.
 function clickPanel(i){
  const P=S.panels[i];
  if(!P)return {outcome:'unknown-body'};
  const b=P.borders.find(x=>x.bound);
  if(!b)return {outcome:'no-bound-border',body:NAMES[i]};
  const n0=S.counts['panel-clicks'],s0=S.selected;
  const geo=read(()=>new FGeometry(),null),ev=read(()=>new FPointerEvent(),null);
  let sent,answer=null;
  try{answer=b.m.OnMouseButtonDownEvent.Execute(geo,ev);sent=true;}catch(e){sent=bad(e);}
  return {via:'execute',body:NAMES[i],sent:sent,'event-made':[usable(geo),usable(ev)],reached:S.counts['panel-clicks']>n0,
   'selected-before':NAMES[s0],'selected-after':NAMES[S.selected],answer:usable(answer)?String(answer).slice(0,40):null};
 }
 Object.assign(S,{report,remove,select,buyById,pressById,clickPanel,currentWhy,press});

 // ---- install, in order; on any failure everything done so far is put back
 try{
  S.selected=Math.max(0,controlIndex());
  // panels 1 and 2: what we will write, read first
  const takePanel=(w,i,made)=>{
   const P={w:w,made:made,proto:made?null:read(()=>w.ShowInventoryWeapons),ours:null,shows:0,paints:0,via:null,borders:[],icons:[],texts:[],slot0:null,inRow:false};
   P.ours=function(store){return onShow(i,store);};
   if(!made){
    P.texts=[read(()=>w.BodyNameText),read(()=>w.ArmorTextLeft)].filter(usable).map(m=>({m:m,t0:read(()=>m.GetText())}));
    P.armor0=read(()=>w.ArmorAmount.Percent);
    P.icons=ICONS.map(f=>read(()=>f(w))).filter(usable).map(m=>({m:m,col0:copyColour(read(()=>m.ColorAndOpacity)),v0:read(()=>m.GetVisibility())}));
   }
   S.panels[i]=P;
   return P;
  };
  const P1=takePanel(b1,0,false),P2=takePanel(b2,1,false);
  b1.ShowInventoryWeapons=P1.ours;
  b2.ShowInventoryWeapons=P2.ours;
  // panel 3: made the game's way, the second panel's display type and slot
  const k=b1.GetClass();
  const w3=new k(menu);
  if(!usable(w3))throw new Error('the third panel was not made');
  const P3=takePanel(w3,2,true);
  w3.BodyDisplayType=b2.BodyDisplayType;
  w3.bIsPrimary=read(()=>b1.bIsPrimary,true)!==false;
  w3.ShowInventoryWeapons=P3.ours;
  const s2=UHorizontalBoxSlot.Cast(b2.Slot),s1=UHorizontalBoxSlot.Cast(b1.Slot);
  const slot3=row.AddChildToHorizontalBox(w3);
  P3.inRow=read(()=>w3.GetParent())===row;
  if(!P3.inRow)throw new Error('the third panel is not in the row');
  slot3.SetPadding(s2.Padding);slot3.SetSize(s2.Size);slot3.SetHorizontalAlignment(s2.HorizontalAlignment);
  P1.slot0={padding:s1.Padding,size:s1.Size,ha:s1.HorizontalAlignment};
  s1.SetPadding(s2.Padding);s1.SetSize(s2.Size);s1.SetHorizontalAlignment(s2.HorizontalAlignment);
  // the third panel bound by the game's own SetPlayerState; else an autorun of ours through the game's Autorun
  const before=P3.shows;
  tryDo('third-set-player-state',()=>w3.SetPlayerState(ps));
  if(P3.shows>before)S.binding='game';
  else{
   tryDo('third-cleanup',()=>w3.CleanupDisposers());
   tryDo('third-autorun',()=>w3.Autorun(()=>onShow(2,null)));
   S.binding=P3.shows>before?'own-autorun':'none';
  }
  // picking: the panels' drawn borders take a click
  S.panels.forEach((P,i)=>{
   const w=P.w;
   P.vis0=read(()=>w.GetVisibility());
   if(P.vis0===3){w.SetVisibility(4);P.visSet=true;}
   for(const f of BARS){
    const m=read(()=>f(w));
    if(!usable(m)||P.borders.some(b=>b.m===m))continue;
    const b={m:m,v0:read(()=>m.GetVisibility()),col0:P.made?null:copyColour(read(()=>m.BrushColor)),visSet:false,bound:false};
    P.borders.push(b);
    if(b.v0===0||b.v0===3||b.v0===4){
     if(b.v0!==0){m.SetVisibility(0);b.visSet=true;}
     m.OnMouseButtonDownEvent.Bind((geometry,event)=>onPanelClick(i));b.bound=true;
    }
   }
  });
  // the cells
  for(const c of cells){
   const w=c.w;
   c.proto={press:w.handlePurchasePressed,refund:w.handleRefundPressed,visual:w.updateOtherVisualState};
   c.ours={press:function(){return onPress(c);},refund:function(){return onRefund(c);},visual:function(){return onVisual(c,arguments);}};
   w.handlePurchasePressed=c.ours.press;
   w.handleRefundPressed=c.ours.refund;
   w.updateOtherVisualState=c.ours.visual;
   c.installed=true;
   if(open){const d=w.PurchaseButton.OnPressed;d.Remove(w,c.proto.press);d.Add(w,c.ours.press);c.swapped=true;}
  }
  global.threeBodyStore=S;
  refresh();
 }catch(e){
  const r=read(()=>remove('install failed'),null);
  global.threeBodyStore=S;
  reply.installed=false;reply.error='install failed: '+bad(e);reply['put-back']=r;
  return finish(reply);
 }
 reply.installed=true;reply.check=CHECK;reply['menu-open']=open;reply.binding=S.binding;
 reply.state=read(()=>report(),null);
 return finish(reply);
})();
