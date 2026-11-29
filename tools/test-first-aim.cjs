'use strict';
// Offline check of mod/probe/first-aim.js against a small stand-in for the game:
// the three aims it sends and when, the stillness check, the stop when a hand
// moves the view, the per-aim table it makes from the rows, the paging of the
// rows, the give through the buy button's own request (offer and split index
// chosen with a copy of the game's GetShopWeapons, 43857), the swap when the
// other body holds the weapon, the counting of script loads and that dispose
// leaves nothing behind. It also runs tools/read-first-aim.py on saved replies
// when Python is there.
// It cannot say what the game's sight fraction does, whether the engine
// functions it reads exist in this build, or whether one script timer tick is
// one rendered frame.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/probe/first-aim.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
const FRAME=4; // one stand-in rendered frame, ms

function fixture(options={}){
 let clock=1000000,nextId=1;
 const timers=new Map(),inputs=[],marks=[],purchases=[],loads=[];
 const begun=clock;
 // The game's GetShopWeapons (shipping-bundle.js 43857-43866), copied for the stand-in economy.
 const GetShopWeapons=item=>{let w=item.Weapons.slice();if(w.length===1)w.push(w[0]);else if(item.SplitPairItemIndex>0)w=[w[item.SplitPairItemIndex],w[0]];return w;};
 function BP_AR_Heavy_C(){} function BP_Sniper_BoltAction_C(){} function BP_Pistol_SemiAuto_C(){}
 const ids=new Map([[BP_AR_Heavy_C,'weapon_ar_heavy'],[BP_Sniper_BoltAction_C,'weapon_sniper_boltaction'],[BP_Pistol_SemiAuto_C,'weapon_pistol_semiauto']]);
 for(const [cls,id] of ids)cls.GetDefaultObject=()=>({getWeaponId:()=>id});
 let serial=100;
 class Weapon{
  constructor(cls){this.cls=cls;this.id=serial++;this.progress=0;this.aims=0;this.state=4;this.WeaponConfig={FirstRaiseDuration:0.9,RaiseDuration:0.5,ADSInDuration:0.216,ADSFOV:95};}
  toString(){return `[${this.cls.name}_${2147470000+this.id} - <<ASpectreWeapon>>]`;}
  GetOwnerViewStateADSProgress(){return this.progress;} GetCurrentState(){return this.state;} HasItemBeenEquipped(){return true;} GetEquipTimeRemaining(){return 0;}
  GetItemMesh(){return {IsVisible:()=>true,GetAnimInstance:()=>({GetClass:()=>'function ABP_Item_C() {}',GetCurrentActiveMontage:()=>null,GetAllCurveNames:()=>options.curves?Array.from({length:40},(_,i)=>'Curve_'+'x'.repeat(60)+i):['ADS'],GetCurveValue:()=>this.progress})};}
  K2_GetComponentsByClass(){return [{toString:()=>'[Mesh1P_Weapon - <<x>>]',IsVisible:()=>true},{toString:()=>'[Optic - <<x>>]',IsVisible:()=>this.progress>0.5}];}
 }
 const sim={aiming:false,pressAt:0,last:clock};
 class Pawn{
  constructor(n,weapon){this.n=n;this.items=[weapon];this.hand=weapon;this.rot={Pitch:0,Yaw:10};this.sight=0;this.Mesh1P={IsVisible:()=>true,GetAnimInstance:()=>({GetClass:()=>'function ABP_Arms_C() {}',GetCurrentActiveMontage:()=>null})};}
  toString(){return `[BP_Spectre_Pawn_FT_C_214747900${this.n} - <<ASpectrePlayerPawn>>]`;}
  GetControlRotation(){return {Pitch:this.rot.Pitch,Yaw:this.rot.Yaw};}
  GetPrimaryEquippedItem(){return this.hand;}
  GetADSFrac(){return this.sight;} GetViewStateADSFrac(){return this.hand?this.hand.progress:0;}
  GetCurrentADSInDuration(){return 0.216;} IsFirstPerson(){return true;}
  GetScreenSpaceOpticOffsets(){return {X:0,Y:0.01*this.sight};}
  HasItem(cls){return this.items.some(i=>i.cls===cls);}
 }
 const bodies=[new Pawn(1,new Weapon(BP_Pistol_SemiAuto_C)),new Pawn(2,new Weapon(BP_Pistol_SemiAuto_C))];
 let control=options.control||0;
 // The sight fraction: on a weapon's first aim it stays at 0 until 375 ms and then jumps to 1
 // (as measured in logs/aim-watch-1.json); on the second it trails by 40 ms; then it follows.
 const step=now=>{
  const pawn=bodies[control],w=pawn.hand;
  for(let t=sim.last+1;t<=now;t++){
   if(sim.aiming)w.progress=Math.min(1,w.progress+1/216);else w.progress=Math.max(0,w.progress-1/150);
   const since=t-sim.pressAt;
   if(!sim.aiming)pawn.sight=w.progress;
   else if(w.aims===1)pawn.sight=since>=375?1:0;
   else if(w.aims===2)pawn.sight=Math.max(0,Math.min(1,(since-40)/216));
   else pawn.sight=w.progress;
  }
  sim.last=now;
 };
 const pc={toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]',
  K2_GetPawn:()=>bodies[control],
  IsInputKeyDown:k=>options.keyHeld?options.keyHeld(k.KeyName,clock-begun):(k.KeyName==='RightMouseButton'?(sim.aiming?true:false):false),
  PlayerCameraManager:{GetFOVAngle:()=>103-8*bodies[control].hand.progress},
  ServerRequestPurchaseShopItemForSelf:null};
 const avatars=bodies.map(b=>({getPawn:()=>b}));
 const ps={getValidAvatarStates:()=>avatars,GetSpendableAmountMoney:()=>9000};
 pc.PlayerState=ps;
 const offer=(tag,weapons)=>({ItemTag:{TagName:tag},StoreCategory:{TagName:'Store.Weapon.Primary.SplitPair'},SplitPairItemIndex:0,Weapons:weapons,
  clone(){return Object.assign({},this,{Weapons:this.Weapons.slice()});}});
 const offers=[offer('Store.Item.Weapon.Pistol',[BP_Pistol_SemiAuto_C]),offer('Store.Item.Weapon.Heavy',[BP_AR_Heavy_C,BP_Sniper_BoltAction_C])];
 const buying={controller:pc,requests:[],weapons:[],errors:[]};
 if(options.fullLists)for(let i=0;i<30;i++){buying.requests.push({old:i});buying.errors.push('old '+i);}
 const buy=(tag,category,split)=>{
  purchases.push({tag:tag.TagName,category:category.TagName,split});
  const item=offers.find(o=>o.ItemTag===tag).clone();item.SplitPairItemIndex=split;
  GetShopWeapons(item).forEach((cls,i)=>{const w=new Weapon(cls);bodies[i].items.push(w);bodies[i].hand=w;buying.weapons.push({id:ids.get(cls),pawn:String(bodies[i])});});
  buying.requests.push({result:true});if(buying.requests.length>30)buying.requests.shift();
  if(options.adapterError){buying.errors.push('Error: original inventory rejected weapon');if(buying.errors.length>30)buying.errors.shift();}
  return true;
 };
 if(!options.noAdapter)pc.ServerRequestPurchaseShopItemForSelf=buy;
 const LibJavascript={GetNetMode:()=>options.netMode||0,RequestAsyncLoad:function(manager,paths,done){loads.push(paths);return 'handle';}};
 const originalLoad=LibJavascript.RequestAsyncLoad;
 class FKey{}
 const input=(controller,action,event)=>{
  inputs.push({at:clock-begun,action,event});
  if(action==='AltFire'){
   if(options.toggle){if(event===0){sim.aiming=!sim.aiming;if(sim.aiming){sim.pressAt=clock;bodies[control].hand.aims++;}}}
   else if(event===0){sim.aiming=true;sim.pressAt=clock;bodies[control].hand.aims++;}else sim.aiming=false;
  }
  if(action==='UseDualitySwap'&&event===0)control=1-control;
 };
 const context={GWorld:{},LocalRangeController:pc,FKey,
  Date:{now:()=>clock},
  setTimeout:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(0,ms),every:0});return id;},
  clearTimeout:id=>{timers.delete(id);},
  setInterval:(f,ms)=>{const id=nextId++;const every=Math.max(ms,options.tick||FRAME);timers.set(id,{f,due:clock+every,every});return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript,
  LibGameplay:{GetPlayerController:()=>pc,GetGameState:()=>({GetShopItemsForPlayer:()=>offers})},
  LibSystem:{GetFrameCount:()=>Math.floor((clock-begun)/FRAME),GetConsoleVariableIntValue:()=>0},
  ASpectreWeapon:{Cast:o=>o instanceof Weapon?o:null},
  UMeshComponent:function UMeshComponent(){},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':input,'^AAcN8ZpFIEUU5jP4ytMSocxbD':()=>{}},
  localBuying:options.noAdapter?undefined:buying,
  debug:options.noEconomy?{}:{_ShopEconomy:{GetShopWeapons}}};
 if(options.merged)context.Merged={};
 if(options.capture)context.soundCapture={mark:text=>{marks.push(text);return true;}};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);};
 const elapse=ms=>{
  const end=clock+ms;
  for(;;){
   let pick=null;
   for(const [id,t] of timers)if(t.due<=end&&(!pick||t.due<pick.t.due||(t.due===pick.t.due&&id<pick.id)))pick={id,t};
   if(!pick)break;
   step(pick.t.due);clock=Math.max(clock,pick.t.due);
   if(pick.t.every)pick.t.due+=pick.t.every;else timers.delete(pick.id);
   if(options.onTick)options.onTick(clock-begun,bodies,control);
   pick.t.f();
  }
  step(end);clock=end;
 };
 return {context,send,elapse,inputs,marks,purchases,loads,timers,bodies,offers,LibJavascript,originalLoad,buying,
  control:()=>control,at:()=>clock-begun};
}

test('three aims at 1000, 2500 and 4000 ms, held 600 ms, and a per-aim table that shows the late first sight',()=>{
 const f=fixture({capture:true});
 const started=f.send('aim-pistol');
 assert.equal(started.take.started,true);
 assert.equal(started.take.facts['in-hand'],'BP_Pistol_SemiAuto_C');
 f.elapse(6000);
 const alt=f.inputs.filter(i=>i.action==='AltFire').map(i=>[i.at,i.event]);
 assert.deepEqual(alt,[[1000,0],[1600,1],[2500,0],[3100,1],[4000,0],[4600,1]]);
 const c=f.send('collect');
 assert.equal(c.why,'duration');
 assert.equal(c.summary['press-source'],'sent');
 const [a1,a2,a3]=c.summary.aims;
 assert.equal(c.summary.aims.length,3);
 assert.ok(Math.abs(a1['weapon-done']-216)<=FRAME+1,'weapon progress done at about 216 ms: '+a1['weapon-done']);
 assert.ok(a1['sight-half']>=375&&a1['sight-half']<=375+FRAME,'first sight half at about 375: '+a1['sight-half']);
 assert.equal(a1['sight-half'],a1['sight-full'],'first aim: half and full on the same frame');
 assert.ok(a1['gap-largest']>0.99,'first aim: the weapon done while the sight is still at 0');
 assert.ok(a2['sight-full']-a2['weapon-done']>=30&&a2['sight-full']-a2['weapon-done']<=50,'second aim about 40 ms late');
 assert.ok(Math.abs(a3['sight-full']-a3['weapon-done'])<=FRAME,'third aim normal');
 assert.ok(a3['gap-largest']<0.02);
 assert.equal(a1.weapon,'BP_Pistol_SemiAuto_C');
 assert.ok(a1.frames>=100&&a1['frame-longest']===FRAME);
 assert.ok(c.columns.includes('sight')&&c.rows.length>0&&c.page===1);
 // Five snapshots per press; the stand-in arms have no curve reader, the item has one.
 assert.equal(c.snaps.length,15);
 assert.equal(c.snaps[0]['arms-curves'],null);
 assert.deepEqual(c.snaps[0]['after-press'],0);
 assert.deepEqual(c.snaps[4]['item-curves'],[['ADS',1]]);
 assert.deepEqual(c.missing,['curve-reader']);
 assert.equal(f.marks.filter(m=>/press|release/.test(m)).length,6);
 assert.deepEqual(f.marks.slice(0,2),['first-aim-pistol-press-1','first-aim-pistol-release-1']);
});
test('nothing is sent when the view moves in the first 450 ms; a hand on the controls stops the take and releases the aim',()=>{
 const f=fixture({onTick:(at,bodies)=>{if(at===200)bodies[0].rot.Yaw=11;}});
 f.send('aim');f.elapse(6000);
 assert.equal(f.inputs.length,0);
 assert.equal(f.send('collect').why,'player-active-before-start');
 const g=fixture({onTick:(at,bodies)=>{if(at>=1200&&at<1204)bodies[0].rot.Yaw=12;}});
 g.send('aim');g.elapse(6000);
 assert.deepEqual(g.inputs.map(i=>[i.action,i.event]),[['AltFire',0],['AltFire',1]]);
 assert.ok(g.inputs[1].at<1300);
 assert.equal(g.send('collect').why,'player-input-detected');
 const h=fixture({keyHeld:(name,at)=>name==='W'&&at<500});
 h.send('aim');h.elapse(6000);
 assert.equal(h.inputs.length,0);
 assert.equal(h.send('collect').why,'player-active-before-start');
 const k=fixture({keyHeld:(name,at)=>name==='W'&&at>=2000});
 k.send('aim');k.elapse(6000);
 assert.deepEqual(k.inputs.map(i=>[i.at,i.event]),[[1000,0],[1600,1]]);
 assert.equal(k.send('collect').why,'player-input-detected');
});
test('rows come in pages that each fit a reply, and together are every row',()=>{
 const f=fixture();
 f.send('aim-long');f.elapse(6000);
 const first=f.send('collect');
 assert.ok(JSON.stringify(first).length<49000);
 let rows=first.rows.slice();
 for(let n=2;n<=first.pages;n++){const p=f.send('collect-'+n);assert.ok(JSON.stringify(p).length<49000);assert.equal(p.from,rows.length);rows=rows.concat(p.rows);}
 assert.equal(rows.length,first.total);
 assert.equal(f.send('collect-'+(first.pages+1)).error,'no such page');
});
test('give: the buy button\'s own request, with the offer and split index that hand the weapon to the body in control',()=>{
 const f=fixture({control:1});
 const g=f.send('give-ar-heavy').give;
 assert.equal(g['weapon-class'],'BP_AR_Heavy_C');
 assert.deepEqual(f.purchases,[{tag:'Store.Item.Weapon.Heavy',category:'Store.Weapon.Primary.SplitPair',split:1}]);
 assert.deepEqual(g['weapons-by-body'],['BP_Sniper_BoltAction_C','BP_AR_Heavy_C']);
 assert.equal(g.taken,true);assert.equal(g.returned,true);
 assert.deepEqual(g['in-hand'],['BP_Sniper_BoltAction_C','BP_AR_Heavy_C']);
 assert.match(f.send('give-ar-heavy').give.refused,/already holds/);
 // The sniper is on the other body now: nothing is bought, the bodies are swapped through the game's input.
 const s=f.send('give-sniper-boltaction').give;
 assert.equal(s['held-by-other-body'],0);assert.equal(s.swap,'scheduled');
 f.elapse(3000);
 assert.equal(f.purchases.length,1);
 assert.deepEqual(f.inputs.map(i=>[i.action,i.event]),[['UseDualitySwap',0],['UseDualitySwap',1]]);
 assert.equal(f.control(),0);
 assert.match(JSON.stringify(f.send('state').state.events),/swap/);
 const h=fixture();
 assert.equal(h.send('give-ar-heavy').give.split,0);
 assert.match(h.send('give-ar-standard').give.refused,/no weapon offer/);
 assert.match(fixture({noAdapter:true}).send('give-ar-heavy').give.refused,/buying adapter/);
 const list=fixture().send('list').list;
 assert.deepEqual(list.offers[1].weapons.map(w=>w['weapon-id']),['weapon_ar_heavy','weapon_sniper_boltaction']);
 assert.deepEqual(list.offers[0].weapons[0]['held-by'],[0,1]);
});
test('watch: presses nothing, takes the presses from the feel probe\'s own record, counts script loads for the take only',()=>{
 const f=fixture();
 const w=f.send('watch-rifle');
 assert.equal(w.take.facts['loads-watched'],true);
 assert.notEqual(f.LibJavascript.RequestAsyncLoad,f.originalLoad);
 // A stand-in for the aimtrace stage's own probe: it presses 2000 ms into the take.
 f.elapse(1800);
 const probe={started:f.context.Date.now(),inputs:[],running:true};
 f.context.feelProbe=probe;
 const ui=f.context.UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
 const press=(at,event)=>{f.elapse(at-(f.at()-1800));probe.inputs.push({at:f.at()-1800,action:'AltFire',event});ui(null,'AltFire',event);};
 press(700,0);
 f.LibJavascript.RequestAsyncLoad({},['/Game/Weapons/Thing'],()=>{});
 press(1250,1);press(1700,0);press(2250,1);
 f.elapse(16000);
 assert.equal(f.inputs.length,4,'the probe itself sent nothing');
 const c=f.send('collect');
 assert.equal(c.kind,'watch');assert.equal(c.why,'duration');
 assert.equal(c.summary['press-source'],'feel-probe');
 assert.deepEqual(c.summary.aims.map(a=>[a['press-ms'],a['release-ms']]),[[2500,3050],[3500,4050]]);
 assert.equal(c.summary.aims[0].loads,1);
 assert.equal(c.loads.length,1);
 assert.equal(f.LibJavascript.RequestAsyncLoad,f.originalLoad,'the load function is put back when the take ends');
 assert.equal(f.loads.length,1,'the load was passed through');
});
test('dispose leaves nothing behind; installing again is harmless; refusals',()=>{
 const f=fixture();
 f.send('state');f.send('state');
 f.send('aim');f.elapse(1200);
 assert.ok(f.timers.size>0);
 f.send('dispose');
 assert.equal(f.timers.size,0);
 assert.equal(f.context.firstAim,null);
 assert.equal(f.LibJavascript.RequestAsyncLoad,f.originalLoad);
 assert.deepEqual(f.inputs.map(i=>[i.action,i.event]),[['AltFire',0],['AltFire',1]],'the held aim was released');
 assert.equal(fixture({netMode:1}).send('aim').refused,'original standalone range required');
 assert.equal(fixture({noWorld:true}).send('aim'),'Aux');
 const g=fixture();g.send('aim');
 assert.equal(g.send('aim').take.error,'a take is already running');
});
test('the reader prints the per-aim table from saved replies',()=>{
 const python=['C:/Users/FLP02/AppData/Local/Programs/Python/Python312/python.exe','python3','python'].find(p=>{try{cp.execFileSync(p,['-c','1'],{stdio:'ignore'});return true;}catch(e){return false;}});
 if(!python)return;
 const f=fixture();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'first-aim-'));
 const save=(n,word,reply)=>fs.writeFileSync(path.join(dir,`feel-tst-script-${n}-first-aim-${word}.json`),JSON.stringify(reply));
 save(1,'aim-pistol',f.send('aim-pistol'));f.elapse(6000);
 const c=f.send('collect');save(2,'collect',c);
 for(let n=2;n<=c.pages;n++)save(1+n,'collect-'+n,f.send('collect-'+n));
 const text=cp.execFileSync(python,['-I',path.join(root,'tools/read-first-aim.py'),'tst',dir],{encoding:'utf8'});
 assert.match(text,/pistol/);
 assert.match(text,/aim\s+weapon-done/);
 assert.match(text,/rows agree/);
 const lines=text.split('\n').filter(l=>/^\s+1\s/.test(l));
 assert.ok(lines.length>=1);
 fs.rmSync(dir,{recursive:true,force:true});
});

test('aim set to toggle: the probe toggles back, and a stop inside that press releases it',()=>{
 const f=fixture({toggle:true});
 f.send('aim');f.elapse(6000);
 const alt=f.inputs.filter(i=>i.action==='AltFire').map(i=>[i.at,i.event]);
 // press, release, then 450 ms later a toggle back (press, release 90 ms later), three times
 assert.deepEqual(alt,[[1000,0],[1600,1],[2050,0],[2140,1],[2500,0],[3100,1],[3550,0],[3640,1],[4000,0],[4600,1],[5050,0],[5140,1]]);
 const c=f.send('collect');
 assert.equal(c.summary.aims.length,3,'the toggle-back presses are not counted as aims');
 const g=fixture({toggle:true});
 g.send('aim');g.elapse(2080);
 assert.deepEqual(g.inputs.map(i=>[i.at,i.event]).slice(-1),[[2050,0]]);
 g.send('dispose');
 assert.deepEqual(g.inputs.map(i=>[i.at,i.event]).slice(-1),[[2080,1]],'the toggle-back press is released on dispose');
 assert.equal(g.timers.size,0);
});
test('collect while a take runs stops it and releases the held aim; a later take can begin',()=>{
 const f=fixture();
 f.send('aim');f.elapse(1200);
 const c=f.send('collect');
 assert.equal(c.why,'collected');
 assert.deepEqual(f.inputs.map(i=>[i.at,i.event]),[[1000,0],[1200,1]]);
 f.elapse(6000);
 assert.equal(f.inputs.length,2,'no input after the stop');
 assert.equal(f.send('aim-again').take.started,true);
});
test('dispose inside a swap press releases it; refusals of the give',()=>{
 const f=fixture({control:1});
 f.send('give-ar-heavy');
 f.send('give-sniper-boltaction');
 f.elapse(480);
 assert.deepEqual(f.inputs.map(i=>[i.action,i.event]),[['UseDualitySwap',0]]);
 f.send('dispose');
 assert.deepEqual(f.inputs.map(i=>[i.action,i.event]),[['UseDualitySwap',0],['UseDualitySwap',1]]);
 assert.equal(f.timers.size,0);
 assert.match(fixture({noEconomy:true}).send('give-ar-heavy').give.refused,/ShopEconomy/);
 const n=fixture();
 assert.equal(n.send('give-ar heavy').give.refused,'bad name');
 assert.equal(n.purchases.length,0);
 assert.equal(fixture({merged:true}).send('give-ar-heavy').refused,'original standalone range required');
 assert.equal(fixture({controllerName:'[BP_SpectrePlayerController_C_1]'}).send('list').refused,'original standalone range required');
});
test('give: what the request added is reported even when the adapter\'s lists are full',()=>{
 const f=fixture({fullLists:true,adapterError:true});
 const g=f.send('give-ar-heavy').give;
 assert.deepEqual(g['adapter-requests'],[{result:true}]);
 assert.deepEqual(g['adapter-errors'],['Error: original inventory rejected weapon']);
 assert.equal(g['adapter-weapons'].length,2);
 f.elapse(2100);
 assert.match(JSON.stringify(f.send('state').state.events),/give ar-heavy \+2 s: in hand BP_AR_Heavy_C \/ BP_Sniper_BoltAction_C, control 0/);
});
test('a load function wrapped again by someone else is left alone; long curve lists keep every reply bounded',()=>{
 const f=fixture({curves:true});
 f.send('aim');
 const theirs=function(){return 'theirs';};
 f.LibJavascript.RequestAsyncLoad=theirs;
 f.elapse(6000);
 assert.equal(f.LibJavascript.RequestAsyncLoad,theirs);
 const c=f.send('collect');
 assert.ok(JSON.stringify(c).length<45000,'collect '+JSON.stringify(c).length);
 assert.equal(c['snaps-total'],15);
 let seen=0;
 for(let n=1;;n++){const p=f.send('snaps-'+n);assert.ok(JSON.stringify(p).length<49000,'snaps page '+JSON.stringify(p).length);if(p.error)break;seen+=p.snaps.length;}
 assert.equal(seen,15);
 for(let n=2;n<=c.pages;n++)assert.ok(JSON.stringify(f.send('collect-'+n)).length<49000);
});
test('a page asked for before collect still leaves room for collect\'s own fields',()=>{
 const f=fixture({curves:true});
 f.send('aim');f.elapse(6000);
 f.send('collect-2');
 assert.ok(JSON.stringify(f.send('collect')).length<49000);
});
test('frames are counted by the engine frame column when the timer ticks more than once a frame',()=>{
 const f=fixture({tick:1});
 f.send('aim');f.elapse(6000);
 const a=f.send('collect').summary.aims[0];
 assert.ok(a['rows-early']>=490,'rows '+a['rows-early']);
 assert.ok(a.frames>=124&&a.frames<=126,'frames '+a.frames);
 assert.equal(a['frame-step-largest'],1);
});
