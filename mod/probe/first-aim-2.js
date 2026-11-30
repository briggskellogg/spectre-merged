// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes no rule of the game.
//
// first-aim-2.js: a copy of mod/probe/first-aim.js (version 1, left as it is) with
// one fault mended, written 2026-11-30 for run firstaim1 (tools/pending/block-1130/
// extra-runs.md). Version 1's 'give' looks only for an offer and split index that
// hand the weapon to the body in control, and never asks the price. For the
// bolt-action sniper the only such split is 0 (GetShopWeapons, 43857: a split of
// 0 on an offer of nine weapons hands out all nine), which costs all nine weapons
// together (GetPriceForShopItem, 43897-43949; 15,700 by FREEFORM_WEAPON_PRICES,
// 43364-43384: INFERRED from those lines). In run aim1 that give was refused by the
// game: returned false, money 5,800 before and after, the sniper not taken
// (MEASURED, logs/feel-aim1-script-13-first-aim-give-sniper-boltaction.json). The
// owner's own sniper was in the OTHER body (logs/aim-watch-1.json, body column 1
// from 17254 ms), as a pair offer with a split above 0 gives it (43862-43863).
// Version 2's give: every offer and split that hands the weapon to either body,
// each priced with the game's own GetRelativePurchaseDataForStoreItem (44007) and
// GetPotentialRefundValue (44065) against GetSpendableAmountMoney; the first one
// the money covers that hands it to the body in control, else the cheapest one
// that hands it to the other body, after which the game's body-swap input is sent
// (the 'swap' below) so that the body holding it comes into control. A candidate
// whose price could not be read counts as within the money but comes after every
// priced one (second reading: else split 0 would be bought first again). The reply
// lists the candidates ('candidates', at most 12) and the body it went to
// ('to-body'). State lives in global.firstAim2, so that version 1 and version 2
// do not dispose each other in one range entry. Nothing else differs.
// Version 1's words 'list', 'give-ar-heavy', 'watch' and 'aimsoon' have run in
// the game (aim1, aim2: logs/feel-aim1-*, logs/feel-aim2-*); this file has not.
//
// What it is for. In the owner's session of November 28 (logs/aim-watch-1.json)
// the first aim of a weapon's life was drawn late: the weapon's own aim progress
// finished in its usual time while the fraction the sight is drawn from
// (pawn.GetADSFrac()) stayed behind (rifle: 0 until 375 ms, then 1 at once).
// The cause is not known. This probe gives the body in control a weapon it has
// not held, aims it three times through the engine's test input, and records on
// every rendered frame what script can read about the aim and the weapon's
// presentation, so that a run shows where the first aim differs from the third.
//
// Driven by the runner's 'script:' stage (global.scriptStageWord):
//   list             the range's catalogue: every weapon offer, its weapons
//                    (class name and weapon id) and which body holds each now.
//   give-<name>      give the body in control the weapon <name> and take it in
//                    hand. <name> is the class name without BP_ and _C, or the
//                    weapon id without weapon_, lower case, '-' for '_':
//                    give-ar-heavy is BP_AR_Heavy_C, give-sniper-boltaction is
//                    BP_Sniper_BoltAction_C / weapon_sniper_boltaction.
//   aim / aim-<x>    after a stillness check, three aims: press at 1000, 2500
//                    and 4000 ms, each held 600 ms (900 ms between), recorded
//                    every frame until 5600 ms. <x> names the take.
//   aimsoon-<x>      the same with the presses at 500, 2000 and 3500 ms: the
//                    first aim right after a 'give'.
//   watch / watch-<x> the same recording for 15 s, pressing nothing: for use
//                    right before the runner's 'aimtrace' stage, whose own
//                    probe then makes the presses. That stage starts the
//                    bridge's per-frame trace ('aimtrace 2000 calls') and then
//                    its own feel probe with adsToggles 3: AltFire pressed at
//                    700, 1700 and 2700 ms after that probe starts, each
//                    released 550 ms later. The watch take reads those times
//                    from global.feelProbe.inputs, so its table is from the
//                    presses as sent. 'aim' cannot be used under that trace
//                    without a runner change (a stage that starts the trace
//                    without pressing).
//   swap             after a stillness check, the game's own body-swap input.
//   collect          the last take: per-aim table, facts, first page of rows.
//   collect-<n>      page n of the last take's rows (a reply is cut near 49,000
//                    characters).
//   snaps-<n>        the last take's curve snapshots, ten a page (collect
//                    carries them too while its reply has room; snaps-total).
//   state / dispose
//
// THE GIVE, and what is the game's own. The range's buy menu, when a weapon is
// bought, calls playerController.ServerRequestPurchaseShopItemForSelf(ItemTag,
// StoreCategory, SplitPairItemIndex) (shipping-bundle.js 118059, the item
// button; 182321, the V3 menu's dispatchBuyCommand). That function is a server
// RPC with an empty script body (78833-78834) and is absorbed in standalone.
// The range setup's adapter mod/restore-local-buying.js (a stand-in; named in
// tools/range-setup-manifest.ps1) assigns it on the range's controller to the player state's
// own HandleServerRequestPurchaseShopItem (80410), which runs the game's own
// economy: GetShopItemForPlayer (47605), the price and the pair rules
// (GetRelativePurchaseDataForStoreItem 44007, HandleWeaponPurchase 43577). The
// one step the client lacks is the weapon factory ShopEconomy.GiveWeaponToPawn,
// whose shipped body only throws "Cannot access GiveWeaponToPawn on Client"
// (43725-43728); the adapter replaces it with the original actor spawn, the
// original inventory call TryReplaceItemAtSlotIndex and EquipItem(item,true,true)
// (restore-local-buying.js lines 14-37). So this probe uses exactly the call
// the buy button makes, and it refuses when that adapter is not installed
// (global.localBuying of this controller), because the call would then do
// nothing. Nothing in it is a stand-in of its own except the choice of
// arguments, which is made with the game's own functions:
//  - the offer: from the game state's GetShopItemsForPlayer (47564), the list
//    the buy menu shows; the first offer whose Weapons hold the named class.
//  - the split index: the one for which the game's own
//    ShopEconomy.GetShopWeapons (43857; reached as global.debug._ShopEconomy,
//    registered by _makeGlobal at 45219, 197080-197091) hands the named class
//    to the body in control. HandleWeaponPurchase gives shopWeapons[i] to the
//    i-th of playerState.getValidAvatarStates() (43590-43594, 43682-43690).
//    An offer of two weapons gives the OTHER body the other weapon.
//  - if the named weapon is already held by the other body (a pair bought
//    earlier), nothing is bought: the probe sends the game's own body-swap
//    input (UseDualitySwap, pressed and released 100 ms apart as the runner's
//    'swap' probe does) so that the body holding it comes into control.
// How the names were found: the class names BP_AR_Heavy_C and
// BP_Sniper_BoltAction_C are those the owner aimed in logs/aim-watch-1.json
// (MEASURED, its weapons list); the ids weapon_sniper_boltaction and
// weapon_ar_suppressed are in logs/buy-ui-prototype-blackout-v38a.txt
// (MEASURED). 'list' prints the live catalogue; the give matches only exactly.
// "Not held in this range entry" is checked as: the body in control does not
// HasItem() the class, and this probe has not given it before in this entry.
// Earlier hands in the same entry by the player cannot be seen from here.
//
// THE AIM. Input through the engine's test-input call that
// mod/probe/feel-probe-start.js uses (its lines 37-38 and 125):
// UMTInputBlueprintFunctionLibrary[...](controller, 'AltFire', 0 press / 1 release).
// Nothing is sent unless the view has been still and no movement key held for
// the first 450 ms (as that probe, its line 157); the take stops, releasing
// what it pressed, the moment the view is moved by hand or a movement key is
// held. One row is taken per tick of a 1 ms script timer, as that probe does
// with sampleMs 1; that this is one row per rendered frame is INFERRED, and
// the frame column (engine frame count) shows it per run. If the view is still
// zoomed 450 ms after a release (aim set to toggle), one press and release is
// sent to toggle back, as that probe does (its line 143), and noted.
// Each press and release is marked in a sound recording if one is open.
//
// ROWS, one per rendered frame while the button is down, within 500 ms of a
// release or while any aim value is between 0 and 1; otherwise only when a
// value other than time changes. Columns (see 'columns' in the reply):
//   ms, frame (engine frame count), dt (ms since the previous sample, kept or not)
//   button        aim mode: the aim input as sent; watch mode: the right mouse
//                 button as the controller reads it
//   weapon-aim    weapon.GetOwnerViewStateADSProgress() (set by the script's
//                 aim states, 20770-20772, 20828-20830)
//   sight         pawn.GetADSFrac(), what the sight is drawn from
//   view          pawn.GetViewStateADSFrac()
//   fov           the camera manager's GetFOVAngle()
//   weapon        index into name-lists.weapons; weapon-state GetCurrentState()
//                 (3 equipping, 6 reloading, per 20686-20706)
//   equipped-before  weapon.HasItemBeenEquipped() (read by CanADS, 20661)
//   equip-left    weapon.GetEquipTimeRemaining() (20710)
//   first-person  pawn.IsFirstPerson()
//   arms-visible, arms-anim, arms-montage   pawn.Mesh1P (11321, 54133): IsVisible,
//                 its anim instance's class, GetCurrentActiveMontage()
//   item-visible, item-anim, item-montage   weapon.GetItemMesh() (38416-38420): same
//   parts         index into name-lists.parts: the weapon actor's mesh components
//                 (K2_GetComponentsByClass(UMeshComponent), 37234), each with
//                 "(hidden)" when not IsVisible
//   optic-x, optic-y  pawn.GetScreenSpaceOpticOffsets() (21027)
//   loads         how many times the game's script asked LibJavascript.RequestAsyncLoad
//                 (79436, 80980) since the take began (wrapped for the take only,
//                 passed through unchanged). Native loads cannot be seen.
// Also, per press, the anim curves of both anim instances at +0, 100, 200,
// 300 and 450 ms (GetAllCurveNames / GetActiveCurveNames and GetCurveValue;
// engine functions not used by the game's script, so they may be absent: the
// reply then says so), and the weapon's configured FirstRaiseDuration,
// RaiseDuration and ADSInDuration (FirstRaiseDuration and RaiseDuration are set
// from the weapon data at 202863-202868; ADSFOV is read by CanADS at 20668) and the
// console variable Weapon.ForceFirstTimeEquipAnims (199668-199670).
// Not recorded, because script cannot reach it: the bridge's presentation copy
// and history (the 'aimtrace' bridge command has them), the HUD's optic overlay
// widgets (21002-21025 reach them through the in-game menu container).
//
// collect's per-aim table, from the press as sent (watch mode: from the
// feel probe's own input record, global.feelProbe.inputs, when it ran inside
// the take, else from the button column): weapon-done (weapon-aim >= 0.999),
// view-done, sight-half, sight-most, sight-full (0.5, 0.9, 0.999), gap-largest
// (weapon-aim minus sight, largest from press to release) and gap-at; in the
// first 500 ms: rows-early, frames (distinct engine frame numbers), frame-longest
// (largest dt) and frame-step-largest (largest step of the frame column between
// rows: above 1, frames went by without a row); the montages seen, how often parts or
// anim classes changed, script loads asked for between this press and the next
// (by the time of each request; the first 40 of a take are timed). All times in
// ms; null = not reached. Rows before a press are kept only when something
// changed, so the first row of an aim may be a frame after the press.
//
// Labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const out={word:word};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return JSON.stringify(out);
  }
  const version=2;
  let st=global.firstAim2;
  if(st&&(st.controller!==pc||st.version!==version||!st.active)){try{st.dispose();}catch(e){}st=null;}
  if(!st)st=global.firstAim2=(function(){
   const self={version:version,controller:pc,active:true,takes:[],given:[],events:[],errors:[],timers:new Set(),intervals:new Set()};
   const fail=e=>{self.errors.push(String(e).slice(0,160));if(self.errors.length>20)self.errors.shift();};
   const note=(text)=>{self.events.push([Date.now(),String(text).slice(0,160)]);if(self.events.length>40)self.events.shift();};
   const later=(fn,ms)=>{const id=setTimeout(()=>{self.timers.delete(id);if(!self.active)return;try{fn();}catch(e){fail(e);}},ms);self.timers.add(id);return id;};
   const every=(fn,ms)=>{const id=setInterval(fn,ms);self.intervals.add(id);return id;};
   const unevery=id=>{if(id!==null&&id!==undefined){clearInterval(id);self.intervals.delete(id);}};
   const r3=v=>Math.round(v*1000)/1000;
   const num=f=>{try{const v=f();return typeof v==='number'?r3(v):(typeof v==='boolean'?(v?1:0):null);}catch(e){return null;}};
   const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
   const label=o=>{try{return String(o).replace(/^\[/,'').split(' ')[0];}catch(e){return '?';}};
   const classname=c=>{const m=/function\s+([A-Za-z0-9_]+)/.exec(String(c));return m?m[1]:label(c).replace(/^Default__/,'');};
   const kindof=o=>o?label(o).replace(/_\d+$/,''):'none';
   const intern=(list,text)=>{let i=list.indexOf(text);if(i<0){if(list.length>=64)return -1;list.push(text);i=list.length-1;}return i;};
   const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
   const norm=a=>a>180?a-360:a;
   const ctrl=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
   const moved=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
   const makekey=n=>{const k=new FKey();k.KeyName=n;return k;};
   const movekeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(makekey);
   const rightkey=makekey('RightMouseButton');
   const keyheld=()=>movekeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
   const mark=text=>{if(global.soundCapture)global.soundCapture.mark(String(text).replace(/[^a-z0-9 ._-]/gi,'-'));};
   const send=(action,event,take)=>{
    if(typeof input!=='function')throw Error('engine test input unavailable');
    input(pc,action,event);
    if(take){take.inputs.push([Date.now()-take.begun,action,event]);if(take.inputs.length>40)take.inputs.shift();}
   };
   const columns=['ms','frame','dt','button','weapon-aim','sight','view','fov','weapon','weapon-state','equipped-before','equip-left','first-person',
    'arms-visible','arms-anim','arms-montage','item-visible','item-anim','item-montage','parts','optic-x','optic-y','loads'];
   self.columns=columns;
   const at=name=>columns.indexOf(name);
   const montage=(anim,take)=>{if(!anim)return -1;try{const m=anim.GetCurrentActiveMontage();return m?intern(take.lists.montages,label(m)):-1;}catch(e){take.missing['montage-reader']=1;return null;}};
   const animclass=(anim,take)=>{if(!anim)return -1;try{return intern(take.lists.anims,classname(anim.GetClass()));}catch(e){return null;}};
   const parts=(weapon,take)=>{
    if(!weapon)return -1;
    try{
     const list=Array.from(weapon.K2_GetComponentsByClass(UMeshComponent)).map(c=>{let seen=1;try{seen=c.IsVisible()?1:0;}catch(e){}return label(c)+(seen?'':'(hidden)');});
     return intern(take.lists.parts,list.join(','));
    }catch(e){take.missing['component-reader']=1;return null;}
   };
   const curves=(anim,take)=>{
    if(!anim)return null;
    let names=null;
    for(const reader of [a=>a.GetAllCurveNames(),a=>a.GetActiveCurveNames(0)]){
     try{const r=reader(anim);names=Array.isArray(r)?r:(r&&r.OutNames?r.OutNames:(r&&typeof r.length==='number'?r:null));if(names)break;}catch(e){}
    }
    if(!names){take.missing['curve-reader']=1;return null;}
    return Array.from(names).slice(0,24).map(n=>{let v=null;try{v=r3(anim.GetCurveValue(n));}catch(e){}return [String(n).slice(0,48),v];});
   };
   // Script's own asynchronous loads during a take: counted, passed through unchanged.
   const watchloads=take=>{
    try{
     const lib=LibJavascript,original=lib.RequestAsyncLoad;
     if(typeof original!=='function')return false;
     const wrapped=function(){
      try{take.loads++;if(take.loadlist.length<40)take.loadlist.push([Date.now()-take.begun,String(arguments[1]).slice(0,100)]);}catch(e){}
      return original.apply(this,arguments);
     };
     lib.RequestAsyncLoad=wrapped;
     if(lib.RequestAsyncLoad!==wrapped)return false;
     take.unwrap=()=>{if(lib.RequestAsyncLoad===wrapped)lib.RequestAsyncLoad=original;};
     return true;
    }catch(e){return false;}
   };
   const weaponfacts=(pawn)=>{
    const facts={};
    const w=read(()=>ASpectreWeapon.Cast(pawn.GetPrimaryEquippedItem()));
    facts['in-hand']=kindof(read(()=>pawn.GetPrimaryEquippedItem()));
    facts.body=kindof(pawn)+' '+label(pawn).slice(-10);
    if(w){
     const cfg=read(()=>w.WeaponConfig);
     facts['first-raise']=cfg?num(()=>cfg.FirstRaiseDuration):null;
     facts['raise']=cfg?num(()=>cfg.RaiseDuration):null;
     facts['ads-in']=cfg?num(()=>cfg.ADSInDuration):null;
     facts['ads-fov']=cfg?num(()=>cfg.ADSFOV):null;
     facts['equipped-before']=num(()=>w.HasItemBeenEquipped());
    }
    facts['pawn-ads-in']=num(()=>pawn.GetCurrentADSInDuration());
    facts['first-time-equip-anims']=num(()=>LibSystem.GetConsoleVariableIntValue('Weapon.ForceFirstTimeEquipAnims'));
    return facts;
   };
   const row=(take,pawn,now)=>{
    const w=read(()=>ASpectreWeapon.Cast(pawn.GetPrimaryEquippedItem()));
    const arms=read(()=>pawn.Mesh1P),armsanim=arms?read(()=>arms.GetAnimInstance()):null;
    const item=w?read(()=>w.GetItemMesh()):null,itemanim=item?read(()=>item.GetAnimInstance()):null;
    let optic=[null,null];
    try{const o=pawn.GetScreenSpaceOpticOffsets();optic=[Math.round(o.X*1e5)/1e5,Math.round(o.Y*1e5)/1e5];}catch(e){}
    const button=take.kind==='aim'?take.button:num(()=>pc.IsInputKeyDown(rightkey));
    return [now,num(()=>LibSystem.GetFrameCount()),Math.round((now-take.lastsample)*10)/10,button,
     w?num(()=>w.GetOwnerViewStateADSProgress()):null,num(()=>pawn.GetADSFrac()),num(()=>pawn.GetViewStateADSFrac()),
     (v=>v===null?null:Math.round(v*100)/100)(num(()=>pc.PlayerCameraManager.GetFOVAngle())),
     w?intern(take.lists.weapons,kindof(w)):-1,w?num(()=>w.GetCurrentState()):null,w?num(()=>w.HasItemBeenEquipped()):null,w?num(()=>w.GetEquipTimeRemaining()):null,
     num(()=>pawn.IsFirstPerson()),
     arms?num(()=>arms.IsVisible()):null,animclass(armsanim,take),montage(armsanim,take),
     item?num(()=>item.IsVisible()):null,animclass(itemanim,take),montage(itemanim,take),
     parts(w,take),optic[0],optic[1],take.loads];
   };
   const snapshot=(take,n,offset)=>{
    if(!take.running||take.snaps.length>=40)return;
    const pawn=pc.K2_GetPawn();
    const w=read(()=>ASpectreWeapon.Cast(pawn.GetPrimaryEquippedItem()));
    const arms=read(()=>pawn.Mesh1P),item=w?read(()=>w.GetItemMesh()):null;
    take.snaps.push({aim:n,'after-press':offset,ms:Date.now()-take.begun,
     'arms-curves':curves(arms?read(()=>arms.GetAnimInstance()):null,take),'item-curves':curves(item?read(()=>item.GetAnimInstance()):null,take)});
   };
   const pressed=(take,ms)=>{
    const n=++take.edges;
    if(take.kind==='aim'||!take.feeledges)for(const offset of [0,100,200,300,450])later(()=>snapshot(take,n,offset),offset);
    return n;
   };
   const sample=take=>{
    if(!take.running)return;
    try{
     if(LibGameplay.GetPlayerController(GWorld,0)!==pc){self.stop(take,'the controller changed');return;}
     const now=Date.now()-take.begun;
     if(now>=take.duration){self.stop(take,'duration');return;}
     const pawn=pc.K2_GetPawn();
     if(!pawn)return;
     if(take.kind==='aim'&&take.base&&(moved(ctrl(),take.base,0.08)||keyheld())){self.stop(take,'player-input-detected');return;}
     const r=row(take,pawn,now);
     take.lastsample=now;
     if(take.kind!=='aim'){
      const b=r[at('button')];
      if(b===1&&take.lastbutton!==1){take.lastpressat=now;mark('first-aim-'+take.name+'-down');pressed(take,now);}
      if(b===0&&take.lastbutton===1){take.lastrelease=now;mark('first-aim-'+take.name+'-up');}
      take.lastbutton=b;
     }
     const between=v=>typeof v==='number'&&v>0.001&&v<0.999;
     const busy=r[at('button')]===1||now-take.lastrelease<500||between(r[at('weapon-aim')])||between(r[at('sight')])||between(r[at('view')]);
     const key=r.slice(3).join(',');
     if(busy||key!==take.lastkey){
      take.lastkey=key;
      if(take.rows.length<6000)take.rows.push(r);else take.dropped++;
     }
    }catch(e){if(take.errors.length<12)take.errors.push(String(e).slice(0,140));}
   };
   self.stop=function(take,why){
    if(!take||!take.running)return;
    take.running=false;take.why=String(why);take.ended=Date.now()-take.begun;
    unevery(take.interval);take.interval=null;
    for(const id of take.timers){clearTimeout(id);self.timers.delete(id);}
    take.timers.clear();
    if(take.kind==='aim'&&take.button===1){try{send('AltFire',1,take);}catch(e){fail(e);}take.button=0;}
    if(take.unwrap){try{take.unwrap();}catch(e){}take.unwrap=null;}
   };
   // A timer owned by a take: cleared when the take stops.
   const takelater=(take,fn,ms)=>{
    const id=setTimeout(()=>{take.timers.delete(id);self.timers.delete(id);if(!take.running||!self.active)return;try{fn();}catch(e){if(take.errors.length<12)take.errors.push(String(e).slice(0,140));}},ms);
    take.timers.add(id);self.timers.add(id);
   };
   self.begin=function(kind,name){
    const last=self.takes[self.takes.length-1];
    if(last&&last.running)return {started:false,error:'a take is already running'};
    if(kind==='aim'&&typeof input!=='function')return {started:false,error:'engine test input unavailable'};
    if(global.feelProbe&&global.feelProbe.running&&kind==='aim')return {started:false,error:'a feel probe is running'};
    const pawn=pc.K2_GetPawn();
    if(!pawn)return {started:false,error:'no body in control'};
    const take={kind,name:name||kind,begun:Date.now(),duration:kind==='aim'?5600:15000,running:true,rows:[],inputs:[],presses:[],snaps:[],errors:[],missing:{},
     lists:{weapons:[],anims:[],montages:[],parts:[]},loads:0,loadlist:[],dropped:0,why:'',button:0,lastbutton:null,lastrelease:-1e9,lastpressat:null,lastsample:0,lastkey:'',
     edges:0,base:null,timers:new Set(),interval:null,unwrap:null,pages:null};
    // Taken now: the presses are scheduled only after the stillness check.
    take.presstimes=(self.presstimes||[1000,2500,4000]).slice();
    take.facts=weaponfacts(pawn);
    take.facts['loads-watched']=watchloads(take);
    self.takes.push(take);if(self.takes.length>8)self.takes.shift();
    const start=ctrl();
    takelater(take,()=>{
     if(moved(ctrl(),start,0.02)||keyheld()){self.stop(take,'player-active-before-start');return;}
     take.base=ctrl();
     if(kind!=='aim')return;
     const fov0=num(()=>pc.PlayerCameraManager.GetFOVAngle());
     take.presstimes.forEach((when,i)=>{
      takelater(take,()=>{
       take.button=1;send('AltFire',0,take);
       const p=pc.K2_GetPawn();
       take.presses.push({aim:i+1,ms:Date.now()-take.begun,'pawn-ads-in':num(()=>p.GetCurrentADSInDuration())});
       mark('first-aim-'+take.name+'-press-'+(i+1));pressed(take);
      },when-450);
      takelater(take,()=>{take.button=0;send('AltFire',1,take);const last=take.presses[take.presses.length-1];if(last)last['release-ms']=Date.now()-take.begun;take.lastrelease=Date.now()-take.begun;mark('first-aim-'+take.name+'-release-'+(i+1));},when+600-450);
      takelater(take,()=>{
       const fov=num(()=>pc.PlayerCameraManager.GetFOVAngle());
       if(fov0!==null&&fov!==null&&fov<fov0-1){
        // Aim set to toggle: the release left the sight up. Toggle back.
        // take.button marks the press as held, so that a stop inside the 90 ms releases it.
        take.button=1;send('AltFire',0,take);takelater(take,()=>{take.button=0;send('AltFire',1,take);},90);
        const last=take.presses[take.presses.length-1];if(last)last['toggled-back']=true;
       }
      },when+600+450-450);
     });
    },450);
    take.interval=every(()=>sample(take),1);
    sample(take);
    return {started:true,kind,name:take.name,facts:take.facts};
   };
   // Presses of a take: as sent (aim), else the feel probe's own record, else the button column.
   self.presses=function(take){
    if(take.kind==='aim')return {source:'sent',list:take.presses.map(p=>({aim:p.aim,ms:p.ms,'release-ms':p['release-ms']===undefined?null:p['release-ms']}))};
    const probe=global.feelProbe;
    if(probe&&Array.isArray(probe.inputs)&&typeof probe.started==='number'&&probe.started>=take.begun-50&&probe.started<=take.begun+take.duration){
     const shift=probe.started-take.begun,list=[];
     for(const i of probe.inputs){
      if(i.action!=='AltFire')continue;
      if(i.event===0)list.push({aim:list.length+1,ms:i.at+shift,'release-ms':null});
      else if(i.event===1&&list.length&&list[list.length-1]['release-ms']===null)list[list.length-1]['release-ms']=i.at+shift;
     }
     if(list.length)return {source:'feel-probe',list};
    }
    const b=at('button'),t=at('ms'),list=[];let prev=0;
    for(const r of take.rows){
     if(r[b]===1&&prev!==1)list.push({aim:list.length+1,ms:r[t],'release-ms':null});
     if(r[b]===0&&prev===1&&list.length)list[list.length-1]['release-ms']=r[t];
     if(r[b]!==null)prev=r[b];
    }
    return {source:'button-column',list};
   };
   self.summarize=function(take){
    const pr=self.presses(take),rows=take.rows,c=name=>at(name);
    const end=rows.length?rows[rows.length-1][c('ms')]:0;
    const aims=pr.list.map((p,i)=>{
     const until=i+1<pr.list.length?pr.list[i+1].ms:end+1;
     const release=p['release-ms']===null?until:p['release-ms'];
     const inside=rows.filter(r=>r[c('ms')]>=p.ms&&r[c('ms')]<until);
     const first=(col,limit)=>{const r=inside.find(x=>typeof x[c(col)]==='number'&&x[c(col)]>=limit);return r?r[c('ms')]-p.ms:null;};
     let gap=null,gapat=null;
     for(const r of inside){
      if(r[c('ms')]>release)break;
      const a=r[c('weapon-aim')],s=r[c('sight')];
      if(typeof a==='number'&&typeof s==='number'&&(gap===null||a-s>gap)){gap=r3(a-s);gapat=r[c('ms')]-p.ms;}
     }
     const early=inside.filter(r=>r[c('ms')]<p.ms+500);
     const atpress=inside[0]||null;
     const montages=new Set();let partchanges=0,animchanges=0,lastparts=null,lastanims=null;
     for(const r of inside){
      for(const k of ['arms-montage','item-montage'])if(typeof r[c(k)]==='number'&&r[c(k)]>=0)montages.add(take.lists.montages[r[c(k)]]);
      const pk=r[c('parts')],ak=r[c('arms-anim')]+'/'+r[c('item-anim')];
      if(lastparts!==null&&pk!==lastparts)partchanges++;
      if(lastanims!==null&&ak!==lastanims)animchanges++;
      lastparts=pk;lastanims=ak;
     }
     return {aim:p.aim,'press-ms':p.ms,'release-ms':p['release-ms'],
      weapon:atpress&&atpress[c('weapon')]>=0?take.lists.weapons[atpress[c('weapon')]]:null,
      'state-at-press':atpress?atpress[c('weapon-state')]:null,'equipped-before':atpress?atpress[c('equipped-before')]:null,
      'weapon-done':first('weapon-aim',0.999),'view-done':first('view',0.999),
      'sight-half':first('sight',0.5),'sight-most':first('sight',0.9),'sight-full':first('sight',0.999),
      'gap-largest':gap,'gap-at':gapat,'rows-early':early.length,
      // Rendered frames by the engine frame column (rows when it is unreadable): a timer
      // that ticks more than once a frame would otherwise count rows as frames.
      'frames':(fs=>fs.length?new Set(fs).size:early.length)(early.map(r=>r[c('frame')]).filter(v=>typeof v==='number')),
      'frame-longest':early.length?Math.max.apply(null,early.map(r=>r[c('dt')]||0)):null,
      'frame-step-largest':(fs=>{let m=null;for(let k=1;k<fs.length;k++)if(m===null||fs[k]-fs[k-1]>m)m=fs[k]-fs[k-1];return m;})(early.map(r=>r[c('frame')]).filter(v=>typeof v==='number')),
      'montages':Array.from(montages).slice(0,6),'parts-changes':partchanges,'anim-changes':animchanges,
      'loads':take.loadlist.filter(l=>l[0]>=p.ms&&l[0]<until).length};
    });
    return {'press-source':pr.source,aims};
   };
   self.page=function(take,n,firstroom){
    if(!take.pages){
     take.pages=[];let from=0;
     while(from<take.rows.length){
      const room=take.pages.length?44000:firstroom;let chars=0,to=from;
      while(to<take.rows.length){const len=JSON.stringify(take.rows[to]).length+1;if(chars+len>room&&to>from)break;chars+=len;to++;}
      take.pages.push([from,to]);from=to;
     }
     if(!take.pages.length)take.pages.push([0,0]);
    }
    const p=take.pages[n-1];
    return p?{page:n,pages:take.pages.length,from:p[0],to:p[1],total:take.rows.length,rows:take.rows.slice(p[0],p[1])}:{page:n,pages:take.pages.length,error:'no such page'};
   };
   self.swap=function(why){
    if(typeof input!=='function')return 'engine test input unavailable';
    const start=ctrl();
    later(()=>{
     if(moved(ctrl(),start,0.02)||keyheld()){note('swap not sent: player active');return;}
     const before=kindof(pc.K2_GetPawn())+' '+label(pc.K2_GetPawn()).slice(-10);
     input(pc,'UseDualitySwap',0);self.swapheld=true;mark('first-aim-swap');
     later(()=>{self.swapheld=false;input(pc,'UseDualitySwap',1);},100);
     later(()=>{const p=pc.K2_GetPawn();note('swap ('+why+'): '+before+' -> '+kindof(p)+' '+label(p).slice(-10)+', in hand '+kindof(read(()=>p.GetPrimaryEquippedItem())));},2000);
    },450);
    return 'scheduled';
   };
   const catalogue=()=>{
    const ps=pc.PlayerState;
    return Array.from(LibGameplay.GetGameState(GWorld).GetShopItemsForPlayer(ps)).filter(o=>{try{return o.Weapons&&o.Weapons.length>0;}catch(e){return false;}});
   };
   const weaponid=cls=>{try{return String(cls.GetDefaultObject().getWeaponId());}catch(e){return '';}};
   const bodies=()=>{
    const ps=pc.PlayerState;
    return Array.from(ps.getValidAvatarStates()).map(a=>read(()=>a.getPawn()));
   };
   self.list=function(){
    const all=bodies(),mine=all.indexOf(pc.K2_GetPawn());
    return {'body-in-control':mine,offers:catalogue().slice(0,40).map(o=>({
     'item-tag':String(read(()=>o.ItemTag.TagName)),'category':String(read(()=>o.StoreCategory.TagName)),'split':num(()=>o.SplitPairItemIndex),
     weapons:Array.from(o.Weapons).map(cls=>({'class-name':classname(cls),'weapon-id':weaponid(cls),'held-by':all.map((b,i)=>b&&read(()=>b.HasItem(cls))?i:-1).filter(i=>i>=0)}))}))};
   };
   self.give=function(name){
    const res={name};
    const want=name.toLowerCase().replace(/-/g,'_');
    if(!/^[a-z0-9_]+$/.test(want)){res.refused='bad name';return res;}
    const matches=cls=>{const n=classname(cls).toLowerCase(),id=weaponid(cls).toLowerCase();return n==='bp_'+want+'_c'||id==='weapon_'+want||id===want;};
    const offers=catalogue();
    let cls=null;
    for(const o of offers){for(const c of Array.from(o.Weapons))if(matches(c)){cls=c;break;}if(cls)break;}
    if(!cls){res.refused='no weapon offer in the catalogue has that weapon';res.known=offers.slice(0,40).map(o=>Array.from(o.Weapons).map(classname).join('+'));return res;}
    const wanted=classname(cls);res['weapon-class']=wanted;
    const pawn=pc.K2_GetPawn(),ps=pc.PlayerState,all=bodies(),mine=all.indexOf(pawn);
    res['body-in-control']=mine;
    if(mine<0){res.refused='the body in control is not one of the player state\'s avatars';return res;}
    if(read(()=>pawn.HasItem(cls))){res.refused='the body in control already holds this weapon';return res;}
    if(self.given.indexOf(wanted)>=0){res.refused='this probe gave that weapon before in this range entry';return res;}
    const other=all.findIndex((b,i)=>i!==mine&&b&&read(()=>b.HasItem(cls)));
    if(other>=0){
     res['held-by-other-body']=other;res.swap=self.swap('give-'+name);
     if(res.swap==='scheduled')self.given.push(wanted);
     return res;
    }
    const buying=global.localBuying;
    if(!buying||buying.controller!==pc){res.refused='the range setup\'s buying adapter is not installed for this controller: the purchase request would be absorbed';return res;}
    const economy=global.debug&&global.debug._ShopEconomy;
    if(!economy||typeof economy.GetShopWeapons!=='function'){res.refused='the game\'s ShopEconomy is not reachable';return res;}
    // Version 2: every offer and split that hands the weapon to either body, priced by the game.
    const money=num(()=>ps.GetSpendableAmountMoney());
    // A price that cannot be read is null and counts as within the money (version 1's choice); the game then decides.
    const price=copy=>{if(typeof economy.GetRelativePurchaseDataForStoreItem!=='function')return null;try{const d=economy.GetRelativePurchaseDataForStoreItem(ps,copy);return d&&typeof d.cost==='number'?d.cost:null;}catch(e){fail(e);return null;}};
    const refund=copy=>{if(typeof economy.GetPotentialRefundValue!=='function')return 0;try{const v=economy.GetPotentialRefundValue(ps,copy.ItemType);return typeof v==='number'?v:0;}catch(e){return 0;}};
    const cands=[];
    for(const o of offers){
     const list=Array.from(o.Weapons);
     if(!list.some(c=>classname(c)===wanted))continue;
     for(let s=0;s<Math.max(1,list.length);s++){
      let copy=null,ws=null;
      try{copy=o.clone();copy.SplitPairItemIndex=s;ws=Array.from(economy.GetShopWeapons(copy)).map(classname);}catch(e){fail(e);continue;}
      const to=ws[mine]===wanted?mine:all.findIndex((b,i)=>i!==mine&&b&&ws[i]===wanted);
      if(to<0)continue;
      const cost=price(copy),back=refund(copy);
      cands.push({o,s,ws,to,cost,refund:back,affordable:cost===null||money===null||cost<=money+back});
     }
    }
    res.candidates=cands.slice(0,12).map(c=>({'item-tag':String(read(()=>c.o.ItemTag.TagName)),split:c.s,body:c.to,cost:c.cost,refund:c.refund,affordable:c.affordable}));
    res['candidates-total']=cands.length;
    // A candidate whose price was read and is within the money comes before one whose price could not be read
    // (second reading, 2026-11-30): otherwise an unreadable price would pick split 0 of a nine-weapon offer first,
    // the very purchase the game refused in aim1.
    let pick=null;
    for(const priced of [true,false]){
     if(pick)break;
     const pool=cands.filter(c=>c.affordable&&(c.cost!==null)===priced);
     pick=pool.find(c=>c.to===mine)||null;
     if(!pick)for(const c of pool)if(c.to!==mine&&(!pick||(c.cost!==null&&c.cost<pick.cost)))pick=c;
    }
    if(!pick){res.refused=cands.length?'no offer and split index that hands this weapon to a body is within the money':'no offer and split index hands this weapon to a body';return res;}
    res['to-body']=pick.to;res.cost=pick.cost;
    res['item-tag']=String(read(()=>pick.o.ItemTag.TagName));res.category=String(read(()=>pick.o.StoreCategory.TagName));res.split=pick.s;res['weapons-by-body']=pick.ws;
    res['money-before']=num(()=>ps.GetSpendableAmountMoney());
    // The adapter's lists are capped at 30 (oldest dropped), so what this request added is
    // found by where the old list's tail now stands, not by the old length.
    const before={requests:buying.requests.slice(),errors:buying.errors.slice(),weapons:buying.weapons.slice()};
    const added=(old,now)=>{
     for(let k=0;k<=old.length;k++){const rest=old.slice(k);if(rest.length<=now.length&&rest.every((v,i)=>now[i]===v))return now.slice(rest.length);}
     return now.slice();
    };
    mark('first-aim-give-'+name);
    const value=pc.ServerRequestPurchaseShopItemForSelf(pick.o.ItemTag,pick.o.StoreCategory,pick.s);
    res.returned=typeof value==='boolean'||typeof value==='number'?value:String(value).slice(0,40);
    res['money-after']=num(()=>ps.GetSpendableAmountMoney());
    res['adapter-requests']=added(before.requests,buying.requests).slice(-3);
    res['adapter-errors']=added(before.errors,buying.errors).slice(-3).map(e=>String(e).slice(0,160));
    res['adapter-weapons']=added(before.weapons,buying.weapons).slice(-3).map(w=>({id:w.id,body:String(w.pawn).slice(-24)}));
    res['in-hand']=all.map(b=>b?kindof(read(()=>b.GetPrimaryEquippedItem())):'none');
    res.taken=res['in-hand'][pick.to]===wanted;
    if(pick.to===mine){if(read(()=>pawn.HasItem(cls)))self.given.push(wanted);}
    else{
     const holder=all[pick.to];
     res['held-by-other-body']=holder&&read(()=>holder.HasItem(cls))?pick.to:-1;
     if(res['held-by-other-body']>=0){res.swap=self.swap('give-'+name);if(res.swap==='scheduled')self.given.push(wanted);}
     else res.swap='not sent: the other body does not hold the weapon';
    }
    // The equip may finish after this reply: what is in hand 2 s later goes to the events.
    later(()=>{note('give '+name+' +2 s: in hand '+all.map(b=>b?kindof(read(()=>b.GetPrimaryEquippedItem())):'none').join(' / ')+', control '+all.indexOf(pc.K2_GetPawn()));},2000);
    return res;
   };
   self.report=function(){
    return {active:self.active,given:self.given.slice(),events:self.events.slice(-12).map(e=>[e[0]-self.events[0][0],e[1]]),errors:self.errors.slice(-6),
     takes:self.takes.map(t=>({name:t.name,kind:t.kind,running:t.running,rows:t.rows.length,why:t.why,errors:t.errors.length}))};
   };
   self.dispose=function(){
    self.active=false;
    for(const t of self.takes)self.stop(t,'disposed');
    for(const id of self.timers)clearTimeout(id);self.timers.clear();
    for(const id of self.intervals)clearInterval(id);self.intervals.clear();
    // A swap pressed less than 100 ms ago: release it, as its own timer would have.
    if(self.swapheld){self.swapheld=false;try{input(pc,'UseDualitySwap',1);}catch(e){}}
    if(global.firstAim2===self)global.firstAim2=null;
   };
   return self;
  })();
  const last=st.takes[st.takes.length-1]||null;
  const tail=w=>w.indexOf('-')>0?w.slice(w.indexOf('-')+1):'';
  if(word==='list')out.list=st.list();
  else if(word.indexOf('give-')===0)out.give=st.give(word.slice(5));
  else if(word.indexOf('aimsoon-')===0){
   // The same three aims, the first as soon as the stillness check allows (500 ms after the word arrives): for an
   // aim within about a second of 'give', as in the owner's recording, where the first press came 613 ms after
   // the new rifle was ready (logs/aim-watch-1.json). Run aim1 (November 28) pressed four seconds after the give
   // and found nothing late.
   st.presstimes=[500,2000,3500];
   try{out.take=st.begin('aim',word.slice(8)||'aimsoon');}finally{st.presstimes=null;}
  }
  else if(word==='aim'||word.indexOf('aim-')===0)out.take=st.begin('aim',tail(word)||'aim');
  else if(word==='watch'||word.indexOf('watch-')===0)out.take=st.begin('watch',tail(word)||'watch');
  else if(word==='swap')out.swap=st.swap('word');
  else if(word==='collect'||/^collect-\d+$/.test(word)){
   if(!last)out.error='no take in this range entry';
   else{
    if(last.running)st.stop(last,'collected');
    const n=word==='collect'?1:Number(word.slice(8));
    if(n===1){
     out.name=last.name;out.kind=last.kind;out.why=last.why;out.ended=last.ended;out.columns=st.columns;out.facts=last.facts;
     out.summary=st.summarize(last);out.inputs=last.inputs;out.snaps=last.snaps.slice(0,20);out.missing=Object.keys(last.missing);
     out['name-lists']=last.lists;out.loads=last.loadlist.slice(0,20);out.dropped=last.dropped;out.errors=last.errors;
     // Kept below the reply's cut: snaps, then the long name lists give way first;
     // all snaps are in 'snaps-<n>' pages.
     out['snaps-total']=last.snaps.length;
     if(JSON.stringify(out).length>24000)out.snaps=last.snaps.slice(0,6);
     if(JSON.stringify(out).length>24000)out.snaps=[];
     if(JSON.stringify(out).length>24000){out['name-lists']=Object.assign({},last.lists,{parts:last.lists.parts.map(p=>p.slice(0,120))});out['name-lists-cut']=true;}
     if(JSON.stringify(out).length>24000){out.inputs=last.inputs.slice(0,12);out.loads=last.loadlist.slice(0,6);}
     Object.assign(out,st.page(last,1,Math.max(4000,44000-JSON.stringify(out).length)));
    }else Object.assign(out,{name:last.name},st.page(last,n,20000));
   }
  }
  else if(/^snaps-\d+$/.test(word)){
   // Ten per page: each snap holds up to 24 curves of two anim instances.
   if(!last)out.error='no take in this range entry';
   else{const n=Number(word.slice(6));out.name=last.name;out['snaps-total']=last.snaps.length;out.page=n;out.snaps=last.snaps.slice((n-1)*10,n*10);if(!out.snaps.length)out.error='no such page';}
  }
  else if(word==='dispose'){st.dispose();out.disposed=true;return JSON.stringify(out);}
  else out.unknown=word!=='state';
  out.state=st.report();
 }catch(e){out.error=String(e).slice(0,200);}
 return JSON.stringify(out);
})();
