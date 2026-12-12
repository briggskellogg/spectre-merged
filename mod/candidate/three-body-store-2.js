// CANDIDATE setup step, three bodies, the store, VERSION 2 (round 4, the store fix after session store3): "pick a body,
// then any gun" in the game's own freeform buy menu. Not in any start; session store4 sends it as script stages.
// Version 1 (mod/candidate/three-body-store.js, kept as it is) failed in store3 (logs/store3-readings.txt): the engine
// refused its two-argument delegate Add for the step's own function ("TMulticastDelegate.Add: Closures inherit 'this'
// and do not support binding; use the 1-param version of .Add"), and its put-back left the first panel's slot changed
// while it reported nothing left behind. Offline test: tools/test-three-body-store-2.cjs. Terms:
// tools/pending/three-body/store/terms4.md. Line numbers are lines of
// runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js unless a file is named.
//
// What changed from version 1, and why
//   bindings  The rule behind the refusal is native and not readable (the message is in no readable file). Read: the
//             game passes only its own class methods to the two-argument forms (Add(this, this.handlePurchasePressed)
//             117979, Remove(this, this.handlePurchasePressed) 117991; 750 Add(this, this.<method>) in the bundle and
//             none with a function made in place), and passes functions made in place, kept for their removal, to the
//             one-argument forms (OnPressed.Add(this.RequestsMiniViewPressed.bind(this)) 118762, OnPressed.Add(() => ...)
//             137158, a function expression added and removed by value: OnScreenCreateFinished.Add/Remove 167455-167467,
//             a bound handle Add/Remove 34669-34673, 74686-74689). So this step gives the two-argument forms only the
//             game's own class method of the cell, exactly as the game does, and gives its own functions only to the
//             one-argument forms, keeping each for its removal. Both readings of "closure" are safe that way.
//   no own handlePurchasePressed
//             Version 1 gave each cell an own handlePurchasePressed. The game's Construct binds that property with the
//             two-argument Add (117979), so on a menu never opened the game's own construction would have met the
//             step's function at every cell. Version 2 never sets that property. The press reaches the step by a
//             binding of its own (one-argument Add) made AFTER the game's Construct, while the game's binding of that
//             cell is taken off by the game's own Remove form and put back by the game's own Add form.
//   the opening hook
//             The menu's Construct (116990-117083) constructs its children first: it calls SetStoreData (117004), whose
//             setButtonData asserts the cell's PlayerState (118033), set only in the cell's Construct (117978); then it
//             calls this.PlayerStatusBody1.SetPlayerState(playerState) (117069) as a plain script call. The step gives
//             PlayerStatusBody1 an own SetPlayerState: it calls the class's own first, then binds the cells and the
//             third panel for this opening. Nothing binds SetPlayerState to a delegate (no Add(this, this.SetPlayerState)
//             in the bundle). An install before the first opening (the order of real use) therefore swaps nothing at
//             install: the first opening does it.
//   put-back  An install is all or nothing: every change is recorded when it is made and any failure puts back all of
//             them (version 1 did not put back the game's binding of the cell whose swap failed). The first panel's slot
//             is kept as numbers and set again from new structs (new FSlateChildSize 116374-116377, new FMargin 60298):
//             store3 measured that a slot's Size read earlier and written back did not restore it (logs
//             store3-readings.txt, child-0 size [0,1] before, [1,1] during and after); the game itself writes a slot's
//             Size fields in place (116368-116369), so a struct read from a slot is taken as live. 'left-behind' is read
//             from the widgets after each put-back (own properties, visibilities, colours, texts, slot numbers, the
//             third panel's parent, IsBound of a border's click, 37916), not from the step's flags. A delegate's list
//             cannot be read: the step's own bindings are judged by its calls and by the try-delegate measurement.
//   tries     try-wrapper, try-delegate, try-click, try-money, try-struct: each engine form this version uses that no
//             earlier session ran, tried alone before the install (words below).
//
// What it changes, while installed (as version 1 otherwise; every value it overwrites is read first; 'remove' puts it
// back):
//   panels   A third panel of the class of the two (new <class>(menu), MEASURED store2 and store3; row.AddChildTo-
//            HorizontalBox, 118327) in the row of PlayerStatusBody1/2; the first panel's slot set like the second's. Panel
//            n shows body n of ps.AvatarStates (alpha, beta, omega, mod/three-body-colours.js 105-112): own
//            ShowInventoryWeapons (the game calls this.ShowInventoryWeapons from the panel's autorun 121449 and from
//            setIsPrimary 121385) calls the game's UpdateWeaponDisplay(<the body's avatar store>) (121459), then the
//            name (ALPHA, BETA, OMEGA; YOU on the body in control as the game writes 'You', 121439), the armor, the bars
//            in the body's colour (mod/three-body-colours.js 64) and the two place icons. The game's look of each of
//            the two game panels is read at each opening just before the step first paints it (the game has just
//            written it: SetPlayerState 121398-121406, its autorun 121411-121448) and is put back at 'remove'. A game
//            panel not yet read in this opening is not painted. The third panel is bound by the game's own
//            SetPlayerState(ps) (121388) at each opening (its Destruct clears RequestedPlayerState, 121379); else an
//            autorun of the step through the game's UUserWidget.Autorun (9517-9524): the reply says which ('binding').
//   picking  As version 1: a panel at visibility 3 set to 4; each drawn border set to 0 and given
//            OnMouseButtonDownEvent.Bind(fn) (85106, 115099; MEASURED store3: Bind and Unbind ran without an error).
//   buying   The twenty gun cells (WeaponButton1..16, Item1..4; all JS_FreeformBuyMenuWeaponButton, 120427-120431)
//            get two own properties: handleRefundPressed (the game calls this.handleRefundPressed at click time,
//            118024, 118064) and updateOtherVisualState (called as this.updateOtherVisualState() by updatePurchaseState,
//            122290); neither is bound to a delegate anywhere. At each opening (or at an install with the menu open)
//            each cell's PurchaseButton.OnPressed gets the step's own function by Add(fn), then loses the game's binding
//            by Remove(cell, cell.handlePurchasePressed) (the game's form, 117991). A press on the cell buys for the
//            selected body (price, gates, factory, money and refund rule as version 1). The game's pair flow
//            (122459-122463) is not reached by a press while the swap of this opening stands.
//   close    When the owner closes the menu the game's Destruct of each cell runs Remove(this, this.handlePurchase-
//            Pressed) (117991) on a binding the step took off: that removal of an absent binding is tried alone by
//            try-delegate (its last part). The step's own binding stays on the button while the menu is closed and does
//            nothing then; the next opening's Construct adds the game's binding and the hook swaps again.
// The buy menu is never closed by this step and no save call is added: the menu's OnExit, which the owner's own close
// runs in every start, calls the save game's SaveIfDirty (117136-117147, line 117145); this step does not change that.
//
// Words (global.scriptStageWord; only its own words are taken and cleared, any other is left as it is and installs):
//   install (or none), state, select-<body>, buy-<gun id>, press-<gun id>, click-<body>, remove: as version 1, except:
//                      press-<gun id> refuses (no broadcast) unless the step's binding of that cell stands in this
//                      opening; the check text is "check":"three-body-store:2:installed".
//   try-wrapper        reads whether the same widget comes back as the same script object by three routes, and an own
//                      marker set on PlayerStatusBody1 is seen through LibScript.GetHUD().BuyMenu, then deleted.
//   try-delegate       on the first gun cell of a menu never constructed (PlayerState null, bCanPurchase false: the
//                      game's binding is not there and its handler would return at its first line, 122460):
//                      OnPressed.IsBound(); Add(fn); Broadcast() (179215); Remove(fn); Broadcast(); then the game's own
//                      Remove(cell, cell.handlePurchasePressed) on the absent binding; Broadcast(); then, only if
//                      IsBound() read false, the game's own forms from outside the cell: Add(cell, cell.handle-
//                      PurchasePressed) (117979), IsBound(), Broadcast() (the game's handler returns at its first line),
//                      Remove(cell, cell.handlePurchasePressed) (117991), IsBound(). Counts the calls of fn (1 expected).
//   try-click          on PlayerStatusBody1's first border: IsBound(), Bind(fn), new FGeometry(), new FPointerEvent(),
//                      Execute(geometry, event) (no game form for these three: the bundle never makes either struct
//                      and never executes this delegate), Unbind(), IsBound().
//   try-money          ps.addMoney(-1), then ps.addMoney(1) (the game's routine, 8556; its form 43464), the money read
//                      after each.
//   try-struct         new FSlateChildSize() and new FMargin() with their fields written and read back (116374, 60298),
//                      and PlayerStatusBody1's slot read, then set again to the numbers it has by SetPadding, SetSize
//                      and SetHorizontalAlignment with new structs (the form 'remove' uses) and read back.
//   Every try word refuses while the step is installed or while a screen is in the menu layer, puts back what it
//   changed, and says what it left ('left-behind').
// Inert, and says why: outside the standalone practice range, with two bodies (or not three), not the freeform menu,
// another screen on top of the menu layer, our buying step not active. Labels in replies are lower-case and
// hyphenated: the engine rewrites reflected names in script text; members are reached through code.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const STEP='three-body-store',VERSION=2,MAX_REPLY=6900;
 const CHECK=STEP+':'+VERSION+':installed';
 const NAMES=['alpha','beta','omega'];
 const LABELS=['ALPHA','BETA','OMEGA'],YOU_SUFFIX=' (YOU)';
 // The markers' hue of mod/three-body-colours.js 64 (alpha yellow, beta blue, omega red), alpha 1.
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const DIM_ALPHA=0.35;
 // The refund rule, one constant (as version 1: replacing a gun this installation sold to that body, still held, gives
 // back what was paid, once).
 const REFUND_ON_REPLACE=true;
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d)=>{try{const v=f();return v===undefined?(d===undefined?null:d):v;}catch(e){return d===undefined?null:d;}};
 const usable=v=>v!==null&&v!==undefined;
 const gunId=v=>typeof v==='string'&&v.length>0&&v.indexOf('ERROR')!==0;
 const list=v=>read(()=>Array.from(v),[]);
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const ftext=t=>read(()=>String(typeof t.ToString==='function'?t.ToString():t).slice(0,60));
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const hasOwn=(o,k)=>read(()=>Object.prototype.hasOwnProperty.call(o,k),false)===true;
 const isBound=d=>{try{return d.IsBound()===true;}catch(e){return bad(e);}};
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
 if(raw==='install'||raw==='state'||raw==='remove'||/^select-(alpha|beta|omega)$/.test(raw)||/^buy-[a-z0-9_]{1,60}$/.test(raw)||/^press-[a-z0-9_]{1,60}$/.test(raw)||/^click-(alpha|beta|omega)$/.test(raw)||
  /^try-(wrapper|delegate|click|money|struct)$/.test(raw)){word=raw;global.scriptStageWord='';}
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
 const BARS=[w=>w.PlayerColorGradient,w=>w.PlayerColorBand,w=>w.PlayerColorNotch,w=>w.PlayerColorNameBorder,w=>w.BodyNameTextBorder];
 const ICONS=[w=>w.PlacePrimaryActiveStatusIcon,w=>w.PlaceSecondaryActiveStatusIcon];
 const handled=()=>read(()=>LibWidget.Handled(),null)||read(()=>new FEventReply(),null);
 const unhandled=()=>read(()=>LibWidget.Unhandled(),null)||read(()=>new FEventReply(),null);
 // A slot as numbers (a struct read from a slot is taken as live: see 'put-back' above).
 const slotNumbers=s=>read(()=>{const z=s.Size,p=s.Padding;return {pad:[r3(p.Left),r3(p.Top),r3(p.Right),r3(p.Bottom)],rule:z.SizeRule,value:r3(z.Value),ha:s.HorizontalAlignment};});
 const sameSlot=(a,b)=>!!a&&!!b&&JSON.stringify(a)===JSON.stringify(b);
 function setSlot(s,n){
  const z=new FSlateChildSize();z.SizeRule=n.rule;z.Value=n.value;
  const m=new FMargin();m.Left=n.pad[0];m.Top=n.pad[1];m.Right=n.pad[2];m.Bottom=n.pad[3];
  s.SetPadding(m);s.SetSize(z);s.SetHorizontalAlignment(n.ha);
 }

 if(word==='state'){
  reply.installed=!!(previous&&previous.active);
  if(previous&&typeof previous.observe==='function')read(()=>previous.observe());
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
  read(()=>previous.observe());
  if(word.indexOf('select-')===0)reply.result=previous.select(NAMES.indexOf(word.slice(7)),'word');
  else if(word.indexOf('press-')===0)reply.result=previous.pressById(word.slice(6));
  else if(word.indexOf('click-')===0)reply.result=previous.clickPanel(NAMES.indexOf(word.slice(6)));
  else reply.result=previous.buyById(word.slice(4));
  reply.state=read(()=>previous.report(),null);
  return finish(reply);
 }

 // ---- the tries: each engine form of this version that no earlier session ran, alone, before the install
 if(word.indexOf('try-')===0){
  const scope=scopeWhy();
  const refuse=why=>{reply.refused=why;return finish(reply);};
  if(scope)return refuse(scope);
  if(previous&&previous.active)return refuse('the step is installed: the tries run before the install');
  if(!usable(menu)||!usable(layer))return refuse('no buy menu on the HUD');
  if(usable(topOf()))return refuse('a screen is in the menu layer: the tries run before the first opening');
  const out={},left=[];
  const T=(label,f)=>{try{const v=f();out[label]=v===undefined?true:v;return true;}catch(e){out[label]=bad(e);return false;}};
  const b1=read(()=>menu.PlayerStatusBody1);
  if(!usable(b1))return refuse('the first body panel could not be read');
  if(word==='try-wrapper'){
   const row=read(()=>b1.GetParent());
   out.same={'hud-menu':read(()=>LibScript.GetHUD().BuyMenu===menu,false),'panel-twice':read(()=>menu.PlayerStatusBody1===b1,false),
    'panel-by-row':read(()=>row.GetChildAt(0)===b1,false),'cell-twice':read(()=>menu.PrimaryWeaponGridWidget.WeaponButton1===menu.PrimaryWeaponGridWidget.WeaponButton1,false)};
   const set=T('mark-set',()=>{b1.threeBodyStoreMark=7;});
   out['mark-seen']=read(()=>LibScript.GetHUD().BuyMenu.PlayerStatusBody1.threeBodyStoreMark===7,false);
   if(set)T('mark-delete',()=>{delete b1.threeBodyStoreMark;});
   out['mark-gone']=!hasOwn(b1,'threeBodyStoreMark')&&read(()=>LibScript.GetHUD().BuyMenu.PlayerStatusBody1.threeBodyStoreMark===undefined,false);
   if(!out['mark-gone'])left.push('the marker on the first body panel');
   out.ok=Object.keys(out.same).every(k=>out.same[k]===true)&&out['mark-seen']===true&&out['mark-gone']===true;
  }else if(word==='try-delegate'){
   const cell=read(()=>menu.PrimaryWeaponGridWidget.WeaponButton1);
   if(!usable(cell))return refuse('the first gun cell could not be read');
   if(usable(read(()=>cell.PlayerState)))return refuse('the first gun cell was constructed before: its button may hold the game\'s binding');
   if(read(()=>cell.bCanPurchase)!==false||read(()=>cell.bIsSharedInventory)===true)return refuse('the first gun cell could be bought from: its handler would not return at once');
   const d=read(()=>cell.PurchaseButton.OnPressed);
   if(!usable(d))return refuse('the first gun cell\'s button could not be read');
   let n=0;
   const f=function(){n++;};
   out['bound-before']=isBound(d);
   const added=T('add',()=>{d.Add(f);});
   out['bound-after-add']=isBound(d);
   T('broadcast-1',()=>{d.Broadcast();return n;});
   let removed=false;
   if(added)removed=T('remove',()=>{d.Remove(f);});
   out['bound-after-remove']=isBound(d);
   T('broadcast-2',()=>{d.Broadcast();return n;});
   T('remove-absent-game-form',()=>{d.Remove(cell,cell.handlePurchasePressed);});
   T('broadcast-3',()=>{d.Broadcast();return n;});
   // the game's own two-argument forms from outside the cell (117979, 117991): its handler returns at its first line
   // here (bCanPurchase false, 122460)
   let gameRemoved=false;
   const gameAdded=out['bound-after-remove']===false&&T('add-game-form',()=>{d.Add(cell,cell.handlePurchasePressed);});
   out['bound-after-game-add']=isBound(d);
   if(gameAdded){T('broadcast-4',()=>{d.Broadcast();return n;});gameRemoved=T('remove-game-form',()=>{d.Remove(cell,cell.handlePurchasePressed);});}
   out['bound-after-game-remove']=isBound(d);
   out.calls=n;
   if(added&&!removed){left.push('a counting function on the first cell\'s button');global.threeBodyStoreTryLeft=f;}
   if(gameAdded&&out['bound-after-game-remove']!==false)left.push('the game\'s handler bound on the first cell\'s button before its Construct (IsBound '+out['bound-after-game-remove']+')');
   out.ok=added&&removed&&out['broadcast-1']===1&&out['broadcast-2']===1&&gameAdded&&gameRemoved&&out['bound-after-game-add']===true&&out['bound-after-game-remove']===false&&n===1;
  }else if(word==='try-click'){
   const m=BARS.map(f=>read(()=>f(b1))).find(usable);
   if(!usable(m))return refuse('no border of the first body panel could be read');
   const e=read(()=>m.OnMouseButtonDownEvent);
   if(!usable(e))return refuse('the border\'s click delegate could not be read');
   out['bound-before']=isBound(e);
   if(out['bound-before']===true)return refuse('the border\'s click is bound already');
   let n=0,geo=null,ev=null;
   const bound=T('bind',()=>{e.Bind((g,v)=>{n++;return handled();});});
   out['bound-after-bind']=isBound(e);
   T('geometry',()=>{geo=new FGeometry();return usable(geo);});
   T('pointer-event',()=>{ev=new FPointerEvent();return usable(ev);});
   if(usable(geo)&&usable(ev))T('execute',()=>{const a=e.Execute(geo,ev);return usable(a)?String(a).slice(0,40):null;});
   else out.execute='not sent: no geometry or event made';
   out.calls=n;
   if(bound)T('unbind',()=>{e.Unbind();});
   out['bound-after-unbind']=isBound(e);
   if(bound&&out['bound-after-unbind']!==false)left.push('a click function on the first panel\'s border (IsBound '+out['bound-after-unbind']+')');
   out.ok=bound&&out.unbind===true&&out['bound-after-unbind']===false;
  }else if(word==='try-money'){
   const money=()=>read(()=>ps.GetSpendableAmountMoney());
   const m0=money();
   const took=T('take-1',()=>{ps.addMoney(-1);});
   const m1=money();
   let gave=false;
   if(took)gave=T('give-1',()=>{ps.addMoney(1);});
   const m2=money();
   out.money=[m0,m1,m2];
   out.immediate=typeof m0==='number'&&m1===m0-1&&m2===m0;
   if(m2!==m0)left.push('money '+(typeof m2==='number'&&typeof m0==='number'?m2-m0:'unread'));
   out.ok=took&&gave&&out.immediate;
  }else{
   T('size',()=>{const z=new FSlateChildSize();z.SizeRule=1;z.Value=0.5;return [z.SizeRule,r3(z.Value)];});
   T('margin',()=>{const p=new FMargin();p.Left=1;p.Top=2;p.Right=3;p.Bottom=4;return [p.Left,p.Top,p.Right,p.Bottom];});
   let s=null,n0=null;
   T('slot-read',()=>{s=UHorizontalBoxSlot.Cast(b1.Slot);n0=slotNumbers(s);if(!n0)throw new Error('the slot could not be read');return Object.assign({'same-object':read(()=>s.Size===s.Size,false)},n0);});
   // the slot's setters with new structs, writing the numbers the slot has now (the form 'remove' uses), read back
   if(n0){T('slot-same-write',()=>{setSlot(s,n0);});out['slot-after']=slotNumbers(s);if(!sameSlot(out['slot-after'],n0))left.push('the first body panel\'s slot (now '+JSON.stringify(out['slot-after'])+')');}
   out.ok=JSON.stringify(out.size)==='[1,0.5]'&&JSON.stringify(out.margin)==='[1,2,3,4]'&&!!n0&&out['slot-same-write']===true&&sameSlot(out['slot-after'],n0);
  }
  reply.tried=out;reply['left-behind']=left;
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
 if(cells.some(c=>!usable(c.w)||typeof read(()=>c.w.handlePurchasePressed)!=='function'||!usable(read(()=>c.w.PurchaseButton.OnPressed))))return inert('a gun cell or its button could not be read');
 if(cells.some(c=>ownDiffers(c.w,w=>w.handlePurchasePressed)||ownDiffers(c.w,w=>w.handleRefundPressed)||ownDiffers(c.w,w=>w.updateOtherVisualState)))
  return inert('a gun cell already has a handler of its own (another step?)');
 if([b1,b2].some(b=>ownDiffers(b,w=>w.ShowInventoryWeapons))||ownDiffers(b1,w=>w.SetPlayerState))return inert('a body panel already has a routine of its own (another step?)');
 if(typeof read(()=>b1.SetPlayerState)!=='function')return inert('the first body panel has no SetPlayerState');

 // ---- the record
 const S={version:VERSION,active:true,world:world,controller:pc,menu:menu,row:row,selected:0,open:open,
  panels:[],cells:cells,ledger:[{},{},{}],errors:[],openings:0,hooks:0,closedAfterSwap:false,swapOpening:null,swapVia:null,swapFailed:null,
  counts:{presses:0,bought:0,refunds:0,'refund-clicks-ignored':0,'panel-clicks':0,selects:0,refused:{},spent:0,refunded:0,'presses-not-ours':0},
  last:null,binding:null,'slot-before':null,'left-behind':null,removed:null};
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
 const sameColour=(a,b)=>!!a&&!!b&&['R','G','B','A'].every(k=>Math.abs(read(()=>a[k],NaN)-read(()=>b[k],NaN))<=0.001);
 // A press may come from the step's binding only while the swap of this opening stands.
 const swapStands=c=>S.active&&c.oursOn===true&&c.gameOff===true&&c.swapOpening===S.openings&&!S.closedAfterSwap;
 function observe(){if(S.active&&S.swapOpening===S.openings&&S.cells.some(c=>c.gameOff)&&!isOpen())S.closedAfterSwap=true;}

 // ---- the game's look of a game panel: read from the widgets, kept as numbers and texts
 function capture(P){
  const w=P.w;
  P.look={texts:[read(()=>w.BodyNameText),read(()=>w.ArmorTextLeft)].filter(usable).map(m=>({m:m,t0:read(()=>m.GetText()),s0:ftext(read(()=>m.GetText()))})),
   armor:read(()=>w.ArmorAmount.Percent),
   icons:ICONS.map(f=>read(()=>f(w))).filter(usable).map(m=>({m:m,col0:copyColour(read(()=>m.ColorAndOpacity)),v0:read(()=>m.GetVisibility())})),
   bars:BARS.map(f=>read(()=>f(w))).filter(usable).map(m=>({m:m,col0:copyColour(read(()=>m.BrushColor))}))};
  P.capturedAt=S.openings;
 }
 const ready=P=>P.made||P.capturedAt===S.openings;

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
  if(!P||!usable(P.w)||!ready(P))return;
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
  if(!P)return;
  if(!S.active){if(P.proto&&!P.made)return P.proto.call(P.w,store);return;}
  P.shows++;
  // The game has just written its own look of this panel (121398-121448): read it before the step's first paint.
  if(!P.made&&P.capturedAt!==S.openings)capture(P);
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
   // The factory can throw after the gun is already in the body (restore-local-buying.js 30-31): what the body
   // holds decides, not the throw, so that a gun in a body is never free.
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
 // The step's own binding of a cell (one-argument Add). It acts only while the swap of this opening stands and the
 // menu is on top; otherwise the game's own binding is the one that acts (or nothing, while the menu is closed).
 function onPress(c){
  observe();
  if(!swapStands(c)||!isOpen()){S.counts['presses-not-ours']++;return;}
  try{press(c,'click');}catch(e){fail('press',e);}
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

 // ---- the bindings of one opening: the step's own added (one-argument), the game's taken off (its own form); all or
 // nothing: a failure puts every cell of this opening back to the game's binding alone.
 function unswap(c){
  const d=c.w.PurchaseButton.OnPressed;
  if(c.gameOff){d.Add(c.w,c.w.handlePurchasePressed);c.gameOff=false;}
  if(c.oursOn){d.Remove(c.ours.press);c.oursOn=false;}
 }
 function swapAll(via){
  const done1=[];
  try{
   for(const c of S.cells){
    const d=c.w.PurchaseButton.OnPressed;
    if(c.oursOn){d.Remove(c.ours.press);c.oursOn=false;}
    done1.push(c);
    d.Add(c.ours.press);c.oursOn=true;
    d.Remove(c.w,c.w.handlePurchasePressed);c.gameOff=true;
    c.swapOpening=S.openings;
   }
   S.swapOpening=S.openings;S.swapVia=via;S.closedAfterSwap=false;S.swapFailed=null;
   return true;
  }catch(e){
   S.swapFailed=via+': '+bad(e);
   for(const c of done1){try{unswap(c);}catch(x){fail('unswap '+c.label,x);}c.swapOpening=null;}
   S.swapOpening=null;
   return false;
  }
 }
 function bindThird(){
  const P3=S.panels[2];
  if(!P3)return;
  const before=P3.shows;
  tryDo('third-set-player-state',()=>P3.w.SetPlayerState(ps));
  if(P3.shows>before){S.binding='game';return;}
  tryDo('third-cleanup',()=>P3.w.CleanupDisposers());
  tryDo('third-autorun',()=>P3.w.Autorun(()=>onShow(2,null)));
  S.binding=P3.shows>before?'own-autorun':'none';
 }
 // The own SetPlayerState of PlayerStatusBody1: the game's menu Construct calls it (117069) after its children were
 // constructed. The class's own routine runs first and its throw stays the game's; the step's part never throws.
 function onOpening(playerState){
  const P=S.panels[0];
  if(!S.active)return P.protoSet.call(P.w,playerState);
  S.openings++;S.hooks++;
  const v=P.protoSet.call(P.w,playerState);
  try{bindThird();if(!swapAll('opening'))fail('opening',S.swapFailed);refresh();}catch(e){fail('opening',e);}
  return v;
 }

 // ---- remove: everything back; what is left is read from the widgets
 function remove(why){
  const left=[],unread=[];
  const step=(what,f)=>{try{f();}catch(e){left.push(what+': '+bad(e));}};
  const check=(what,ok)=>{if(ok!==true)left.push(what);};
  observe();
  S.active=false;
  const openNow=isOpen();
  // The game's binding is added back only where the step took it off in the opening that stands now; a close seen
  // since (or a menu closed now) means the game's Destruct and next Construct handle it (117991, 117979).
  const gameBack=openNow&&!S.closedAfterSwap;
  for(const c of S.cells){
   const w=c.w,d=read(()=>w.PurchaseButton.OnPressed);
   if(c.oursOn)step(c.label+' the step\'s binding',()=>{d.Remove(c.ours.press);c.oursOn=false;});
   if(c.gameOff){if(gameBack)step(c.label+' the game\'s binding',()=>{d.Add(w,w.handlePurchasePressed);c.gameOff=false;});else c.gameOff=false;}
   if(c.ownSet){
    step(c.label+' handlers',()=>{
     if(w.handleRefundPressed===c.ours.refund)delete w.handleRefundPressed;
     if(w.updateOtherVisualState===c.ours.visual)delete w.updateOtherVisualState;
     if(w.handleRefundPressed===c.ours.refund)w.handleRefundPressed=c.proto.refund;
     if(w.updateOtherVisualState===c.ours.visual)w.updateOtherVisualState=c.proto.visual;
    });
    check(c.label+' handlers',read(()=>w.handleRefundPressed===c.proto.refund&&w.updateOtherVisualState===c.proto.visual&&w.handlePurchasePressed===c.proto.press,false));
    c.ownSet=false;
   }
   // The game's own price and look again (setButtonData 118035-118041, then its own updatePurchaseState).
   if(openNow&&c.proto&&gunId(read(()=>w.WeaponId)))step(c.label+' look',()=>{const it=w.ShopItem;w.setPrice(econ.OnRequestShopPrice(ps,it),econ.GetPriceForShopItem(it,undefined));w.updatePurchaseState();});
  }
  for(let i=S.panels.length-1;i>=0;i--){
   const P=S.panels[i],w=P.w;
   for(const b of P.borders){
    if(b.bound){
     step(NAMES[i]+' click',()=>{b.m.OnMouseButtonDownEvent.Unbind();b.bound=false;});
     const ib=isBound(read(()=>b.m.OnMouseButtonDownEvent));
     if(ib===true)left.push(NAMES[i]+' click (IsBound true)');else if(ib!==false)unread.push(NAMES[i]+' click: '+String(ib).slice(0,60));
    }
    if(b.visSet){step(NAMES[i]+' border visibility',()=>{b.m.SetVisibility(b.v0);});check(NAMES[i]+' border visibility',read(()=>b.m.GetVisibility())===b.v0);b.visSet=false;}
   }
   if(P.visSet){step(NAMES[i]+' panel visibility',()=>{w.SetVisibility(P.vis0);});check(NAMES[i]+' panel visibility',read(()=>w.GetVisibility())===P.vis0);P.visSet=false;}
   if(P.made){
    step('third panel autorun',()=>{w.CleanupDisposers();});
    if(P.inRow)step('third panel out',()=>{S.row.RemoveChild(w);});
    check('third panel out',read(()=>w.GetParent()!==S.row,false));
    P.inRow=read(()=>w.GetParent()===S.row,true);
    continue;
   }
   if(P.ownShow){
    step(NAMES[i]+' display',()=>{if(w.ShowInventoryWeapons===P.ours)delete w.ShowInventoryWeapons;if(w.ShowInventoryWeapons===P.ours)w.ShowInventoryWeapons=P.proto;});
    check(NAMES[i]+' display',read(()=>w.ShowInventoryWeapons===P.proto,false));
    P.ownShow=false;
   }
   if(P.ownSet){
    step(NAMES[i]+' opening hook',()=>{if(w.SetPlayerState===P.hook)delete w.SetPlayerState;if(w.SetPlayerState===P.hook)w.SetPlayerState=P.protoSet;});
    check(NAMES[i]+' opening hook',read(()=>w.SetPlayerState===P.protoSet,false));
    P.ownSet=false;
   }
   if(P.look){
    const L=P.look;
    for(const b of L.bars)if(b.col0){step(NAMES[i]+' bar colour',()=>{b.m.SetBrushColor(b.col0);});check(NAMES[i]+' bar colour',sameColour(read(()=>b.m.BrushColor),b.col0));}
    for(const x of L.icons){
     if(x.col0){step(NAMES[i]+' icon colour',()=>{x.m.SetColorAndOpacity(x.col0);});check(NAMES[i]+' icon colour',sameColour(read(()=>x.m.ColorAndOpacity),x.col0));}
     if(typeof x.v0==='number'){step(NAMES[i]+' icon',()=>{x.m.SetVisibility(x.v0);});check(NAMES[i]+' icon',read(()=>x.m.GetVisibility())===x.v0);}
    }
    for(const t of L.texts)if(usable(t.t0)){step(NAMES[i]+' text',()=>{t.m.SetText(t.t0);});check(NAMES[i]+' text',ftext(read(()=>t.m.GetText()))===t.s0);}
    if(typeof L.armor==='number'){step(NAMES[i]+' armor bar',()=>{w.ArmorAmount.SetPercent(L.armor);});check(NAMES[i]+' armor bar',read(()=>w.ArmorAmount.Percent)===L.armor);}
   }
   if(P.slot0){
    step(NAMES[i]+' slot',()=>{setSlot(UHorizontalBoxSlot.Cast(w.Slot),P.slot0);});
    check(NAMES[i]+' slot',sameSlot(slotNumbers(read(()=>UHorizontalBoxSlot.Cast(w.Slot))),P.slot0));
   }
   // The game's own display of its weapon again (setIsPrimary calls the class's ShowInventoryWeapons, 121382-121386).
   if(openNow)step(NAMES[i]+' game display',()=>{w.setIsPrimary(read(()=>w.bIsPrimary,true)!==false);});
  }
  check('row as before',read(()=>S.row.GetChildrenCount())===2&&read(()=>S.row.GetChildAt(0))===S.panels[0].w&&read(()=>S.row.GetChildAt(1))===(S.panels[1]||{}).w);
  S['left-behind']=left;S.removed={why:why,'menu-open':openNow,'game-bindings-back':gameBack,at:Date.now()};
  return {why:why,'menu-open':openNow,'game-bindings-back':gameBack,'left-behind':left,'not-readable':unread};
 }

 // ---- the report: what stands is read from the widgets where the widgets can say it
 function report(){
  const money=read(()=>ps.GetSpendableAmountMoney());
  const P=S.panels.map((p,i)=>({body:NAMES[i],made:!!p.made,index:read(()=>S.row.GetChildIndex(p.w)),
   name:ftext(read(()=>p.w.BodyNameText.GetText())),weapon:ftext(read(()=>p.w.WeaponNameText.GetText())),
   bar:arr(read(()=>{const m=BARS.map(f=>read(()=>f(p.w))).find(usable);return m.BrushColor;})),'display-type':read(()=>p.w.BodyDisplayType),primary:read(()=>p.w.bIsPrimary),
   via:p.via,shows:p.shows,paints:p.paints,clickable:p.borders.filter(b=>b.bound).length,captured:p.made?null:p.capturedAt===S.openings,
   'look-name':p.look&&p.look.texts[0]?p.look.texts[0].s0:null,'look-bar':p.look&&p.look.bars[0]?arr(p.look.bars[0].col0):null,
   size:read(()=>{const s=UHorizontalBoxSlot.Cast(p.w.Slot).Size;return [s.SizeRule,r3(s.Value)];})}));
  const bordersBound=S.panels.reduce((n,p)=>n+p.borders.filter(b=>isBound(read(()=>b.m.OnMouseButtonDownEvent))===true).length,0);
  const firstSlot=S.panels[0]?slotNumbers(read(()=>UHorizontalBoxSlot.Cast(S.panels[0].w.Slot))):null;
  return {active:S.active,'menu-open':isOpen(),selected:NAMES[S.selected],'in-control':NAMES[controlIndex()]||null,money:money,
   bodies:states.map((s,i)=>({body:NAMES[i],'slot-1':itemsIn(i,1).map(idOfWeapon),'slot-2':itemsIn(i,2).map(idOfWeapon)})),
   panels:P,'row-children':read(()=>S.row.GetChildrenCount()),openings:S.openings,hooks:S.hooks,binding:S.binding,
   sales:S.ledger.map((L,i)=>Object.keys(L).map(k=>[NAMES[i],Number(k),L[k].id,L[k].paid])).reduce((a,b)=>a.concat(b),[]),
   replaced:{'own-handlers':S.cells.filter(c=>read(()=>c.w.handleRefundPressed!==c.proto.refund||c.w.updateOtherVisualState!==c.proto.visual,true)).length,
    'own-purchase-handlers':S.cells.filter(c=>ownDiffers(c.w,w=>w.handlePurchasePressed)).length,
    'swapped-now':S.cells.filter(swapStands).length,'bindings-ours-recorded':S.cells.filter(c=>c.oursOn).length,'game-bindings-off-recorded':S.cells.filter(c=>c.gameOff).length,
    'panel-displays':S.panels.filter(p=>p.ours&&read(()=>p.w.ShowInventoryWeapons)===p.ours&&read(()=>p.w.GetParent())===S.row).length,
    'opening-hook':S.panels[0]?read(()=>S.panels[0].w.SetPlayerState===S.panels[0].hook,false):false,
    'borders-bound':bordersBound,'third-panel':S.panels[2]?read(()=>S.panels[2].w.GetParent())===S.row:false,
    'first-slot':firstSlot,'first-slot-as-before':S['slot-before']?sameSlot(firstSlot,S['slot-before']):null},
   'slot-before':S['slot-before'],swap:{opening:S.swapOpening,via:S.swapVia,'closed-after':S.closedAfterSwap,failed:S.swapFailed},
   counts:S.counts,last:S.last,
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
 // A press through the cell's button as bound now: the delegate broadcast, as the game's script sends a press to a
 // button (179215). Sent only while the step's binding of that cell stands in this opening (else it would reach the
 // game's own handler and its pair flow).
 function pressById(id){
  const c=S.cells.find(x=>read(()=>x.w.WeaponId)===id);
  if(!c)return {outcome:'no-cell-shows-that-gun',gun:id};
  observe();
  if(!swapStands(c)||!isOpen())return {outcome:'binding-not-ours',via:'broadcast',cell:c.label,gun:id,sent:false,reached:false,'menu-open':isOpen()};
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
  if(!usable(geo)||!usable(ev))sent='not sent: no geometry or event made';
  else{try{answer=b.m.OnMouseButtonDownEvent.Execute(geo,ev);sent=true;}catch(e){sent=bad(e);}}
  return {via:'execute',body:NAMES[i],sent:sent,'event-made':[usable(geo),usable(ev)],reached:S.counts['panel-clicks']>n0,
   'selected-before':NAMES[s0],'selected-after':NAMES[S.selected],answer:usable(answer)?String(answer).slice(0,40):null};
 }
 Object.assign(S,{report,remove,select,buyById,pressById,clickPanel,currentWhy,press,observe});

 // ---- install, in order; every change recorded as it is made; on any failure everything is put back
 try{
  S.selected=Math.max(0,controlIndex());
  const takePanel=(w,i,made)=>{
   const P={w:w,made:made,proto:made?null:read(()=>w.ShowInventoryWeapons),ours:null,shows:0,paints:0,via:null,borders:[],look:null,capturedAt:null,
    slot0:null,inRow:false,ownShow:false,ownSet:false,visSet:false};
   P.ours=function(store){return onShow(i,store);};
   S.panels[i]=P;
   return P;
  };
  const P1=takePanel(b1,0,false),P2=takePanel(b2,1,false);
  // with the menu open the two game panels show the game's look now: read it before anything is painted
  if(open){capture(P1);capture(P2);}
  b1.ShowInventoryWeapons=P1.ours;P1.ownShow=true;
  b2.ShowInventoryWeapons=P2.ours;P2.ownShow=true;
  P1.protoSet=read(()=>b1.SetPlayerState);
  P1.hook=function(playerState){return onOpening(playerState);};
  b1.SetPlayerState=P1.hook;P1.ownSet=true;
  // panel 3: made the game's way, the second panel's display type and slot (as numbers)
  const k=b1.GetClass();
  const w3=new k(menu);
  if(!usable(w3))throw new Error('the third panel was not made');
  const P3=takePanel(w3,2,true);
  w3.BodyDisplayType=b2.BodyDisplayType;
  w3.bIsPrimary=read(()=>b1.bIsPrimary,true)!==false;
  w3.ShowInventoryWeapons=P3.ours;
  const s1=UHorizontalBoxSlot.Cast(b1.Slot),s2=UHorizontalBoxSlot.Cast(b2.Slot);
  const n1=slotNumbers(s1),n2=slotNumbers(s2);
  if(!n1||!n2)throw new Error('the panels\' slots could not be read');
  S['slot-before']=n1;
  const slot3=row.AddChildToHorizontalBox(w3);
  P3.inRow=read(()=>w3.GetParent())===row;
  if(!P3.inRow)throw new Error('the third panel is not in the row');
  setSlot(UHorizontalBoxSlot.Cast(slot3)||slot3,n2);
  P1.slot0=n1;
  setSlot(s1,n2);
  // picking: the panels' drawn borders take a click
  S.panels.forEach((P,i)=>{
   const w=P.w;
   P.vis0=read(()=>w.GetVisibility());
   if(P.vis0===3){P.visSet=true;w.SetVisibility(4);}
   for(const f of BARS){
    const m=read(()=>f(w));
    if(!usable(m)||P.borders.some(b=>b.m===m))continue;
    const b={m:m,v0:read(()=>m.GetVisibility()),visSet:false,bound:false};
    P.borders.push(b);
    if(b.v0===0||b.v0===3||b.v0===4){
     if(b.v0!==0){b.visSet=true;m.SetVisibility(0);}
     m.OnMouseButtonDownEvent.Bind((geometry,event)=>onPanelClick(i));b.bound=true;
    }
   }
  });
  // the cells: two own properties the game calls at click and update time (no delegate binds them)
  for(const c of cells){
   const w=c.w;
   c.proto={press:w.handlePurchasePressed,refund:w.handleRefundPressed,visual:w.updateOtherVisualState};
   c.ours={press:function(){return onPress(c);},refund:function(){return onRefund(c);},visual:function(){return onVisual(c,arguments);}};
   c.oursOn=false;c.gameOff=false;c.swapOpening=null;
   c.ownSet=true;
   w.handleRefundPressed=c.ours.refund;
   w.updateOtherVisualState=c.ours.visual;
  }
  // with the menu open: this opening's bindings and the third panel's binding now; else the next opening does it
  if(open){
   if(!swapAll('install'))throw new Error('the bindings could not be swapped: '+S.swapFailed);
   bindThird();
  }
  global.threeBodyStore=S;
  refresh();
 }catch(e){
  const r=read(()=>remove('install failed'),{error:'ERROR: the put-back threw'});
  global.threeBodyStore=S;
  reply.installed=false;reply.error='install failed: '+bad(e);reply['put-back']=r;
  reply.state=read(()=>report(),null);
  return finish(reply);
 }
 reply.installed=true;reply.check=CHECK;reply['menu-open']=open;reply.binding=S.binding;reply['slot-before']=S['slot-before'];
 reply.state=read(()=>report(),null);
 return finish(reply);
})();
