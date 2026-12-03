'use strict';
// Offline check of mod/probe/item-switch.js against a small stand-in for the game:
// the roles it finds, the warm-up (and its second try for the ability item), the
// patterns and their send times at every interval, the settling, the shot with
// rounds before and after (and a reload of an empty clip), the restore of the base
// weapon, the comparison with the slowest interval, the stop when a key is held or
// the base cannot be restored, the paging of the rows, and that stop and dispose
// leave nothing held and no timer running.
// The stand-in's test axis presses the key bound to it, as the engine's does (see the fixture).
// It cannot say how the game's equip really behaves, whether the engine functions
// it reads exist in this build, or whether one script timer tick is one frame.
// Run: node --test tools/test-item-switch.cjs
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/probe/item-switch.js'),'utf8');
const FRAME=4;

function fixture(options={}){
 let clock=5000000,nextId=1;
 const timers=new Map(),inputs=[],held=new Set(),axes=[],notches=[],axisNow={},overlaps=[];
 // The engine's test axis call presses the key bound to the axis (MEASURED: mod/probe/feel-probe-start.js 52-54,
 // every movement probe stopped itself 17 ms after its first input; run switch2, November 30: the move family
 // stopped at its first case, 'player-input-detected (movement key)'). The stand-in: MoveForward above 0 holds W,
 // below 0 holds S, and the key reads down for options.axisKeyLag ms after the axis is set back to 0.
 const axisKey={W:-1e9,S:-1e9};let axisKeyNow=null;
 const begun=clock;
 let serial=100;
 class Item{
  constructor(kind,input,slot,extra={}){Object.assign(this,{kind,input,slot,id:serial++,state:1,clip:extra.clip===undefined?null:extra.clip,max:extra.clip||0,weapon:!!extra.weapon,melee:!!extra.melee,inHand:extra.inHand!==false,equipped:false,ability:{bIsActive:false}});}
  toString(){return `[${this.kind}_${2147470000+this.id} - <<x>>]`;}
  GetSlot(){return this.slot;} GetCurrentState(){return this.state;} GetCurrentAmmoInClip(){return this.clip;}
  GetEquipTimeRemaining(){return sim.hand===this?Math.max(0,(sim.readyAt-clock)/1000):0;}
  GetItemEquipProgress(){return sim.hand===this?(sim.readyAt<=clock?1:0.5):0;}
  HasItemBeenEquipped(){return this.equipped;}
  GetPrimaryAbilityInstance(){return this.ability;}
  K2_GetComponentsByClass(){return [{IsVisible:()=>sim.hand===this&&!sim.hiddenHand}];}
  GetAttachParentActor(){return pawn;} GetAttachParentSocketName(){return 'hand_r';}
 }
 const P=new Item('BP_AR_Heavy_C','PrimaryWeapon',1,{weapon:true,clip:options.rifleClip===undefined?25:options.rifleClip});
 const S=new Item('BP_Pistol_SemiAuto_C','SecondaryWeapon',2,{weapon:true,clip:12});
 const M=new Item('BP_Melee_Knife_C','MeleeWeapon',4,{weapon:true,melee:true});
 const Q=new Item('BP_AreaControl_VisionBlocker_Equipment_C','PrimaryEquipment',16,{inHand:!options.firstEquipmentNotInHand});
 const E=new Item('BP_AreaControl_Secondary_Equipment_C','SecondaryEquipment',16);
 const C=new Item('BP_AreaControl_Tertiary_Equipment_C','TertiaryEquipment',16);
 const Dk=new Item('BP_RedeployThrow_Equipment_C','DualityEquipment',32);
 const all=[S,M,Q,E,C,Dk,P];
 const byInput=new Map(all.map(i=>[i.input,i]));
 const sim={hand:P,pending:null,swapAt:0,readyAt:0,ads:0,lastPress:-1e9,lastNotch:-1e9,broken:false,hiddenHand:false,reloadAt:0};
 P.equipped=true;P.state=4;
 const HOLSTER=60,RAISE=300;
 const advance=()=>{
  if(sim.pending&&clock>=sim.swapAt){
   const old=sim.hand;if(old&&old.weapon)old.state=1;if(old)old.ability.bIsActive=false;
   sim.hand=sim.pending;sim.pending=null;sim.readyAt=clock+RAISE;
   if(sim.hand.weapon)sim.hand.state=3;else sim.hand.ability.bIsActive=true;
  }
  if(sim.hand&&sim.hand.weapon&&sim.hand.state===3&&clock>=sim.readyAt){sim.hand.state=4;sim.hand.equipped=true;}
  if(sim.hand&&!sim.hand.weapon&&clock>=sim.readyAt)sim.hand.equipped=true;
  if(sim.reloadAt&&clock>=sim.reloadAt&&sim.hand&&sim.hand.weapon){sim.hand.clip=sim.hand.max;sim.hand.state=4;sim.reloadAt=0;}
 };
 const press=(action)=>{
  if(sim.broken)return;
  if(action==='NextWeapon'){
   // The stand-in's wheel: the next weapon after the pending (or held) one, P S M in turn.
   const gap=clock-sim.lastNotch;sim.lastNotch=clock;notches.push(clock-begun);
   if(options.notchDropBelow&&gap<options.notchDropBelow)return;
   const order=[P,S,M],base=sim.pending||sim.hand,i=order.indexOf(base);
   sim.pending=order[(i+1)%3];sim.swapAt=clock+HOLSTER;return;
  }
  const item=byInput.get(action);
  if(item){
   const gap=clock-sim.lastPress;sim.lastPress=clock;
   if(options.hardBreakBelow&&gap<options.hardBreakBelow){sim.broken=true;sim.hand=null;sim.pending=null;return;}
   if(options.softBreakBelow){sim.hiddenHand=gap<options.softBreakBelow;}
   if(!item.inHand)return;
   if(sim.hand===item&&!sim.pending)return;
   sim.pending=item;sim.swapAt=clock+HOLSTER;
   return;
  }
  if(action==='Fire'&&sim.hand&&sim.hand.weapon&&!sim.hand.melee&&sim.hand.state===4&&sim.hand.clip>0){sim.hand.clip--;}
  if(action==='AltFire')sim.ads=1;
  if(action==='Reload'&&sim.hand&&sim.hand.weapon&&!sim.hand.melee){sim.hand.state=6;sim.reloadAt=clock+300;}
 };
 const input=(controller,action,event)=>{
  inputs.push({at:clock-begun,action,event});
  if(event===0&&held.has(action))overlaps.push({at:clock-begun,action});
  if(event===0){held.add(action);press(action);}else{held.delete(action);if(action==='AltFire'&&!options.toggleAim)sim.ads=0;}
 };
 let keyDown=null,keyUp=null;
 // The stand-in body walks 0.5 cm a millisecond along X while MoveForward is pushed.
 const loc={x:0,t:clock};const walk=()=>{loc.x+=0.5*(axisNow.MoveForward||0)*(clock-loc.t);loc.t=clock;};
 const pawn={toString:()=>'[BP_Spectre_Pawn_FT_C_2147479001 - <<ASpectrePlayerPawn>>]',
  AvatarState:{GetAllInventoryItems:()=>({OutItems:all})},
  GetPrimaryEquippedItem:()=>sim.hand,GetItemPendingEquip:()=>sim.pending,get LastItemEquipped(){return P;},
  GetItemEquipInputName:i=>options.noNames?'':i.input,
  GetControlRotation:()=>({Pitch:0,Yaw:options.turnAt&&clock-begun>options.turnAt?30:10}),
  GetADSFrac:()=>sim.ads,IsFirstPerson:()=>true,
  K2_GetActorLocation:()=>{walk();return {X:loc.x,Y:0,Z:0};},
  Mesh1P:{IsVisible:()=>true,GetAnimInstance:()=>({GetCurrentActiveMontage:()=>null})}};
 const sponsors=[{n:'Sponsor_Lookout'},{n:'Sponsor_AreaControl'}];
 const ps={PlayerSponsor:sponsors[0]};
 const asks=[];
 const pc={toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]',K2_GetPawn:()=>pawn,PlayerState:ps,
  IsInputKeyDown:k=>(keyDown!==null&&clock-begun>=keyDown&&(keyUp===null||clock-begun<keyUp)&&k.KeyName==='W')||
   (!options.axisPressesNoKey&&(axisKeyNow===k.KeyName||clock<=axisKey[k.KeyName]+(options.axisKeyLag||0))),
  IsItemEquippingAllowed:()=>true,
  ServerSetPlayerManufacture:s=>{asks.push(s.n);ps.PlayerSponsor=s;}};
 class FKey{}
 const context={GWorld:{},LocalRangeController:pc,FKey,
  Date:{now:()=>clock},
  setTimeout:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(0,ms),every:0});return id;},
  clearTimeout:id=>{timers.delete(id);},
  setInterval:(f,ms)=>{const id=nextId++;const every=Math.max(ms,FRAME);timers.set(id,{f,due:clock+every,every});return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>options.netMode||0,GetName:o=>o.n},
  LibGameplay:{GetPlayerController:()=>pc,GetGameState:()=>({AbilitySponsors:sponsors})},
  LibSystem:{GetFrameCount:()=>Math.floor((clock-begun)/FRAME)},
  ASpectreWeapon:{Cast:o=>o instanceof Item&&o.weapon?o:null},
  ASpectreMeleeEquippable:function ASpectreMeleeEquippable(){},
  ObjectIsA:(o,c)=>c&&c.name==='ASpectreMeleeEquippable'&&o instanceof Item&&o.melee,
  UMeshComponent:function UMeshComponent(){},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':input,'^AAcN8ZpFIEUU5jP4ytMSocxbD':(c,name,value)=>{axes.push({at:clock-begun,name,value});walk();axisNow[name]=value;
   if(name==='MoveForward'){if(axisKeyNow)axisKey[axisKeyNow]=clock;axisKeyNow=value>0?'W':value<0?'S':null;}}}};
 if(options.merged)context.Merged={};
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);};
 const elapse=ms=>{
  const end=clock+ms;
  for(;;){
   let pick=null;
   for(const [id,t] of timers)if(t.due<=end&&(!pick||t.due<pick.t.due||(t.due===pick.t.due&&id<pick.id)))pick={id,t};
   if(!pick)break;
   clock=pick.t.due;advance();
   if(pick.t.every)pick.t.due+=pick.t.every;else timers.delete(pick.id);
   pick.t.f();
  }
  clock=end;advance();
 };
 const runToEnd=(cap=900000)=>{for(let t=0;t<cap;t+=5000){elapse(5000);if(!context.itemSwitch||!context.itemSwitch.running)return t+5000;}return cap;};
 return {send,elapse,runToEnd,inputs,held,axes,notches,axisNow,overlaps,timers,context,sim,asks,items:{P,S,M,Q,E,C,Dk},setKeyDown:(ms,up)=>{keyDown=ms;keyUp=up===undefined?null:up;},now:()=>clock-begun};
}

const full=f=>{const out=[];for(let n=1;;n++){const p=f.send('cases-'+n);out.push(...p.cases);assert.ok(JSON.stringify(p).length<49000,'case page '+n);if(n>=p.pages)break;}return out;};

test('refuses outside the standalone range, and without GWorld answers Aux',()=>{
 assert.equal(fixture({netMode:1}).send('setup').refused,'original standalone range required');
 assert.equal(fixture({merged:true}).send('setup').refused,'original standalone range required');
 assert.equal(fixture({controllerName:'[BP_MenuController_C_1]'}).send('setup').refused,'original standalone range required');
 const f=fixture();delete f.context.GWorld;assert.equal(f.send('setup'),'Aux');
});

test('kit word asks once, by name, with the sponsor screen\'s call',()=>{
 const f=fixture();
 const a=f.send('kit-areacontrol');assert.equal(a.kit.call,'made');assert.equal(a.kit.sponsor,'Sponsor_AreaControl');
 assert.deepEqual(f.asks,['Sponsor_AreaControl']);
 assert.equal(f.send('kit-areacontrol').kit.call,'already the sponsor');assert.equal(f.asks.length,1);
 assert.equal(f.send('kit-nothere').kit.refused,'no sponsor of that name');
 assert.equal(f.send('kit-Bad!').kit.refused,'bad letters');
});

test('setup finds the five roles with the game\'s own action names',()=>{
 const f=fixture();
 const s=f.send('setup').setup;
 assert.deepEqual(s.missing,[]);
 assert.equal(s.items.length,7);
 const kind=r=>s.items[s.roles[r].index].kind;
 assert.equal(kind('P'),'BP_AR_Heavy_C');assert.equal(kind('S'),'BP_Pistol_SemiAuto_C');assert.equal(kind('M'),'BP_Melee_Knife_C');
 assert.equal(kind('A'),'BP_AreaControl_VisionBlocker_Equipment_C');assert.equal(kind('D'),'BP_RedeployThrow_Equipment_C');
 assert.equal(s.roles.P['input-from'],'game');assert.equal(s.roles.A.candidates.length,3);
});

test('without the game\'s names it falls back to kinds, slots and default actions',()=>{
 const f=fixture({noNames:true});
 const s=f.send('setup').setup;
 assert.equal(s.items[s.roles.P.index].kind,'BP_AR_Heavy_C');assert.equal(s.roles.P['input-from'],'default');
 assert.equal(s.items[s.roles.M.index].kind,'BP_Melee_Knife_C');assert.equal(s.items[s.roles.D.index].kind,'BP_RedeployThrow_Equipment_C');
 assert.equal(s.roles.A.candidates.length,3);
});

test('a full run with no fault: every case settles on the expected item, fires, restores; nothing differs from the control',()=>{
 const f=fixture();
 f.send('setup');
 const r=f.send('run').run;
 assert.equal(r.cases,56);assert.deepEqual(r.intervals,[400,200,120,80,50,30,16]);assert.ok(r['estimate-s']>150&&r['estimate-s']<400,String(r['estimate-s']));
 const took=f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));
 assert.equal(c.cases.length,56);
 assert.ok(took<400000,'run length '+took);
 for(const k of c.cases){
  assert.ok(k.settled,'settled '+k.n);
  assert.equal(k.settled['hand-ok'],1,k.pattern+' '+k.iv);
  assert.deepEqual(k.breaks,[],k.pattern+' '+k.iv+' '+JSON.stringify(k.breaks));
  assert.deepEqual(k.differs,[],k.pattern+' '+k.iv+' '+JSON.stringify(k.differs));
  assert.equal(k.restore.ok,1);assert.equal(k.control,400);
  if(k.pattern==='abc')assert.equal(k.shot.tested,0);else{assert.equal(k.shot.tested,1);assert.ok(k.shot.rounds>=1);}
 }
 assert.deepEqual(c['slowest-break-by-pattern'],{});
 assert.equal(c.warm.done,true);assert.ok(c.warm.steps.every(s=>s.reached===1),JSON.stringify(c.warm.steps));
 assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
 // The mash pattern at 16 ms: presses at 0, 16, 32, 48 and 64 ms of the case, each released 8 ms later.
 const mash=c.cases.find(k=>k.pattern==='mash'&&k.iv===16);
 const downs=mash.sent.filter(s=>s[2]===0),ups=mash.sent.filter(s=>s[2]===1);
 assert.deepEqual(downs.map(s=>s[1]),['S','P','S','P','S']);
 downs.forEach((s,i)=>{assert.ok(Math.abs(s[0]-i*16)<=FRAME,'press '+i+' at '+s[0]);});
 ups.forEach((s,i)=>{assert.ok(Math.abs(s[0]-(i*16+8))<=FRAME,'release '+i+' at '+s[0]);});
 assert.equal(mash.hold,8);
 assert.equal(c.cases.find(k=>k.pattern==='ab'&&k.iv===400).hold,40);
 // The shot pattern sends Fire one interval after the switch; the aim pattern AltFire held 300 ms.
 const shot=c.cases.find(k=>k.pattern==='shot'&&k.iv===120);
 assert.deepEqual(shot.sent.map(s=>[s[1],s[2]]),[['S',0],['S',1],['fire',0],['fire',1]]);
 const aim=c.cases.find(k=>k.pattern==='aim'&&k.iv===80);
 const aimDown=aim.sent.find(s=>s[1]==='aim'&&s[2]===0),aimUp=aim.sent.find(s=>s[1]==='aim'&&s[2]===1);
 assert.ok(Math.abs(aimUp[0]-aimDown[0]-300)<=FRAME);assert.equal(aim['ads-max'],1);
 // The actions went through the engine's test input with the game's own names.
 const names=new Set(f.inputs.map(i=>i.action));
 for(const n of ['PrimaryWeapon','SecondaryWeapon','MeleeWeapon','PrimaryEquipment','DualityEquipment','Fire','AltFire'])assert.ok(names.has(n),n);
 // Rows exist and page.
 const p1=f.send('rows-1');assert.ok(p1.rows.length>0);assert.ok(p1.pages>=1);
 assert.ok(JSON.stringify(p1).length<49000);
 assert.equal(f.send('rows-999').rows.length,0);
 const brief=f.send('collect');assert.ok(JSON.stringify(brief).length<20000,'collect size '+JSON.stringify(brief).length);
 assert.equal(brief.cases.length,56);assert.ok(brief.cases.every(k=>k.ok===1&&k.breaks.length===0&&k.differs.length===0));
});

test('run-400 runs the control interval only',()=>{
 const f=fixture();f.send('setup');
 assert.equal(f.send('run-400').run.cases,8);
 assert.equal(f.send('run-401').run.refused,'interval not in the list');
 f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);assert.equal(c.cases.length,8);assert.equal(c.state.why,'finished');
});

test('the warm-up tries the next equipment item when the first is not taken in hand',()=>{
 const f=fixture({firstEquipmentNotInHand:true});f.send('setup');f.send('run-400');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.items[c.roles.A.index].kind,'BP_AreaControl_Secondary_Equipment_C');
 assert.deepEqual(c.warm.steps.filter(s=>s.role==='A').map(s=>s.reached),[0,1]);
 const ab=c.cases.find(k=>k.pattern==='ability');assert.equal(ab.settled['hand-ok'],1);
});

test('a soft fault below 60 ms (the held item not shown) is found at 50 ms and faster, measured against 400',()=>{
 const f=fixture({softBreakBelow:60});f.send('setup');f.send('run');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished');
 for(const k of c.cases){
  const fastMulti=k.iv<60&&k.sent.filter(s=>s[2]===0&&s[1]!=='fire'&&s[1]!=='aim').length>1;
  if(fastMulti)assert.ok(k.differs.includes('hand-meshes')&&k.differs.includes('visible-items'),k.pattern+' '+k.iv+' '+JSON.stringify(k.differs));
  else assert.deepEqual(k.differs,[],k.pattern+' '+k.iv+' '+JSON.stringify(k.differs));
 }
 assert.equal(c['slowest-break-by-pattern'].aba.iv,50);
 assert.equal(c['slowest-break-by-pattern'].ab,undefined);
});

test('a hard fault (nothing in hand, input ignored) stops the run as could-not-restore with nothing held',()=>{
 const f=fixture({hardBreakBelow:100});f.send('setup');f.send('run');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.match(c.state.why,/^could-not-restore after case \d+ \(aba 80 ms\)$/);
 const last=c.cases[c.cases.length-1];
 assert.equal(last.restore.ok,0);assert.equal(last.restore.tries,2);assert.ok(last.breaks.includes('empty-hand'));assert.ok(last.breaks.includes('restore-failed'));
 assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
});

test('an empty clip is reloaded before the shot',()=>{
 const f=fixture();f.send('setup');f.items.S.clip=0;f.send('run-400');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 const ab=c.cases.find(k=>k.pattern==='ab');
 assert.equal(ab.shot.reloaded,1);assert.ok(ab.shot.rounds>=1,JSON.stringify(ab.shot));
});

test('a held movement key or a turned view stops the run and releases what it pressed',()=>{
 const f=fixture();f.send('setup');f.send('run');f.setKeyDown(9000);f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);assert.equal(c.state.why,'player-input-detected (movement key)');
 assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
 // The turn comes in the warm-up, where no shot is fired: a turn within 1.2 s of a shot is taken for recoil by
 // design, and at 20000 ms the stand-in run's shots move by a few ms with every change of the input schedule.
 const g=fixture({turnAt:1000});g.send('setup');g.send('run');g.runToEnd();
 assert.equal(g.send('state').state.why,'player-input-detected (view turned)');
 assert.equal(g.held.size,0);
 const h=fixture();h.setKeyDown(0);h.send('setup');assert.equal(h.send('run').run.refused,'a movement key is held');
});

test('stop and dispose leave nothing behind; a second run is refused while one goes',()=>{
 const f=fixture();f.send('setup');f.send('run');f.elapse(3000);
 assert.equal(f.send('run').run.refused,'a run is going');
 assert.equal(f.send('stop').state.running,false);
 assert.equal(f.timers.size,0);assert.equal(f.held.size,0);
 // Stopped while the aim pattern holds AltFire: the release is sent.
 f.send('run-400');
 for(let i=0;i<20000&&!f.held.has('AltFire');i++)f.elapse(4);
 assert.ok(f.held.has('AltFire'),'the aim pattern pressed AltFire');
 f.send('stop');assert.equal(f.held.size,0);
 f.send('run-400');f.elapse(1000);
 assert.equal(f.send('dispose').disposed,true);
 assert.equal(f.timers.size,0);assert.equal(f.held.size,0);assert.equal(f.context.itemSwitch,null);
 assert.equal(f.send('nonsense').error,'unknown word');
});

test('without a primary weapon the run is refused',()=>{
 const f=fixture();
 const all=f.context.LocalRangeController.K2_GetPawn().AvatarState.GetAllInventoryItems().OutItems;
 all.splice(all.indexOf(f.items.P),1);
 const s=f.send('setup').setup;assert.ok(s.missing.includes('P'));assert.ok(s.refusal);
 assert.equal(f.send('run').run.refused,'setup has no primary weapon');
});

test('run2: wheel notches, the kit equipment and the three conditions; nothing differs from the 400 ms control',()=>{
 const f=fixture();f.send('setup');
 const r=f.send('run2').run;
 assert.equal(r.cases,72+30+18);assert.ok(r['estimate-s']>200&&r['estimate-s']<420,'estimate '+r['estimate-s']);
 const took=f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));
 assert.ok(took<420000,'run2 length '+took);
 assert.equal(c.cases.length,120);
 for(const k of c.cases){
  assert.ok(k.settled,'settled '+k.n+' '+k.pattern+' '+JSON.stringify(k.skipped||''));
  assert.deepEqual(k.breaks,[],k.pattern+' '+k.iv+' '+JSON.stringify(k.breaks));
  assert.deepEqual(k.differs,[],k.pattern+' '+k.iv+' '+JSON.stringify(k.differs));
  assert.equal(k.restore.ok,1);
 }
 // The wheel: 3 notches from S end on S (S->M->P->S); a notch is down and up in the same tick; in the
 // one-frame cases the notches go out in consecutive ticks, one per tick.
 const w=c.cases.find(k=>k.pattern==='wheel-3-s'&&k.iv===1);
 assert.equal(w.settled.hand,c.roles.S.index);assert.equal(w.settled['hand-ok'],null);assert.equal(w.start,'S');
 const downs=w.sent.filter(s=>s[1]==='notch'&&s[2]===0),ups=w.sent.filter(s=>s[1]==='notch'&&s[2]===1);
 assert.equal(downs.length,3);downs.forEach((d,i)=>assert.equal(ups[i][0],d[0]));
 assert.equal(downs[1][0]-downs[0][0],FRAME);assert.equal(downs[2][0]-downs[1][0],FRAME);
 const w16=c.cases.find(k=>k.pattern==='wheel-8-m'&&k.iv===16).sent.filter(s=>s[1]==='notch'&&s[2]===0);
 assert.equal(w16.length,8);w16.slice(1).forEach((d,i)=>assert.ok(Math.abs(d[0]-w16[i][0]-16)<=FRAME));
 // The kit family: E then C ends on C; alt ends on E1.
 assert.equal(c.cases.find(k=>k.pattern==='kit-e-c'&&k.iv===30).settled.hand,c.roles.E3.index);
 assert.equal(c.cases.find(k=>k.pattern==='kit-alt'&&k.iv===1).settled['hand-ok'],1);
 // Conditions: the axis pushed and released, Fire held across the switch, Reload before the switch.
 const mv=c.cases.find(k=>k.pattern==='move-mash'&&k.iv===50);
 assert.deepEqual(mv.sent.filter(s=>s[1]==='axis').map(s=>s[2]),[mv.direction,0]);
 const fh=c.cases.find(k=>k.pattern==='firehold-ab'&&k.iv===16).sent;
 const fdown=fh.find(s=>s[1]==='fire'&&s[2]===0)[0],fup=fh.find(s=>s[1]==='fire'&&s[2]===1)[0],sdown=fh.find(s=>s[1]==='S'&&s[2]===0)[0];
 assert.ok(fdown<sdown&&fup>sdown+250,'fire held across the switch');
 const rl=c.cases.find(k=>k.pattern==='reload-ab'&&k.iv===400).sent;
 const rdown=rl.find(s=>s[1]==='reload'&&s[2]===0)[0],sd=rl.find(s=>s[1]==='S'&&s[2]===0)[0];
 assert.ok(sd-rdown>=140&&sd-rdown<=160+FRAME,'reload '+(sd-rdown)+' ms before the switch');
 assert.ok(Object.values(f.axisNow).every(v=>v===0));assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
 assert.ok(JSON.stringify(f.send('collect')).length<49000);
});

test('run2: a wheel that drops notches closer than 20 ms differs from its control only at 16 ms and one frame',()=>{
 const f=fixture({notchDropBelow:20});f.send('setup');f.send('run2-wheel');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished');
 for(const k of c.cases){
  if(k.iv>=20)assert.deepEqual(k.differs,[],k.pattern+' '+k.iv);
  else if(/^wheel-(2|5|8)-/.test(k.pattern))assert.ok(k.differs.includes('hand'),k.pattern+' '+k.iv+' '+JSON.stringify(k.differs));
 }
});

test('run2: stopped while moving, the axis is set back to 0',()=>{
 const f=fixture();f.send('setup');f.send('run2-cond');
 for(let i=0;i<40000&&!(f.axisNow.MoveForward);i++)f.elapse(4);
 assert.ok(f.axisNow.MoveForward,'the move condition pushed the axis');
 f.send('stop');assert.equal(f.axisNow.MoveForward,0);assert.equal(f.held.size,0);
});

// Run switch2 (November 30, logs/hands-off-switch2.txt 31): 102 of 120 cases, then 'player-input-detected (movement
// key)' at the first moving case, because the engine's test axis call presses the bound key and the guard took the
// probe's own MoveForward for a player's. With the stand-in's axis holding W or S (and the key reading down 12 ms
// after the axis is back at 0) the conditions must now finish.
test("switch2 fault: the probe's own movement through the test axis is not taken for a player's key",()=>{
 const f=fixture({axisKeyLag:12});f.send('setup');
 assert.equal(f.send('run2-cond').run.cases,18);
 f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));
 assert.equal(c.cases.length,18);
 const moving=c.cases.filter(k=>/^move-/.test(k.pattern));
 assert.equal(moving.length,6);
 for(const k of moving){
  assert.deepEqual(k.sent.filter(s=>s[1]==='axis').map(s=>s[2]),[k.direction,0],k.pattern+' '+k.iv);
  assert.equal(k.settled['hand-ok'],1);assert.deepEqual(k.differs,[],k.pattern+' '+k.iv);assert.equal(k.restore.ok,1);
  assert.ok(k['moved-cm']>=250,k.pattern+' '+k.iv+' moved '+k['moved-cm']);
 }
 for(const k of c.cases.filter(k=>!/^move-/.test(k.pattern)))assert.equal(k['moved-cm'],0,k.pattern);
 assert.ok(new Set(moving.map(k=>k.direction)).size===2,'both directions');
 assert.ok(Object.values(f.axisNow).every(v=>v===0));assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
});

test("a player's movement key still down after the probe's own movement stops the run",()=>{
 const f=fixture();f.send('setup');f.send('run2-cond');
 for(let i=0;i<40000&&!f.axisNow.MoveForward;i++)f.elapse(4);
 assert.ok(f.axisNow.MoveForward,'the move condition pushed the axis');
 const pushed=f.now();f.setKeyDown(pushed+20);
 for(let i=0;i<40000&&f.axisNow.MoveForward;i++)f.elapse(4);
 const released=f.now();
 assert.ok(f.context.itemSwitch.running,'not stopped while its own axis is pushed');
 f.runToEnd();
 const st=f.send('state').state;
 assert.equal(st.why,'player-input-detected (movement key)');
 const ended=st.events.find(e=>/run ended/.test(e[1]));
 assert.ok(ended,'stop noted');
 assert.ok(Object.values(f.axisNow).every(v=>v===0));assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
 // stopped within the grace (250 ms) and a few ticks after the axis came back to 0
 assert.ok(f.axes[f.axes.length-1].at-released<=270,'stopped '+(f.axes[f.axes.length-1].at-released)+' ms after the release');
});

test('one switch press per tick: no action is pressed while it is still held; kit-alt at one frame ends on E1',()=>{
 const f=fixture();f.send('setup');f.send('run2-kit');f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished');
 assert.deepEqual(f.overlaps,[],JSON.stringify(f.overlaps.slice(0,4)));
 const k=c.cases.find(x=>x.pattern==='kit-alt'&&x.iv===1);
 const downs=k.sent.filter(s=>s[2]===0);
 assert.equal(downs.length,4);
 downs.slice(1).forEach((d,i)=>assert.equal(d[0]-downs[i][0],FRAME,'press '+(i+1)+' one tick after the one before: '+JSON.stringify(k.sent)));
 // every press is released before the same action is pressed again
 const firstUp=k.sent.find(s=>s[1]===downs[0][1]&&s[2]===1);assert.ok(firstUp[0]<downs[3][0],JSON.stringify(k.sent));
 assert.equal(k.settled['hand-ok'],1);assert.deepEqual(k.differs,[]);
 for(const x of c.cases)assert.deepEqual(x.differs,[],x.pattern+' '+x.iv);
});

test("run3: the conditions, kit-alt and the knife's wheel cases; finished with the axis pressing its key",()=>{
 const f=fixture({axisKeyLag:12});f.send('setup');
 const r=f.send('run3').run;
 assert.equal(r.cases,18+6+12);assert.equal(r.family,'run3');
 assert.ok(r['estimate-s']>80&&r['estimate-s']<200,'estimate '+r['estimate-s']);
 const took=f.runToEnd();
 const c=f.send('collect');c.brief=c.cases;c.cases=full(f);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));
 assert.equal(c.cases.length,36);assert.ok(took<200000,'run3 length '+took);
 assert.deepEqual(Array.from(new Set(c.cases.map(k=>k.pattern))),['move-ab','move-mash','firehold-ab','firehold-mash','reload-ab','reload-mash','kit-alt','wheel-2-m','wheel-5-m']);
 for(const k of c.cases){assert.deepEqual(k.breaks,[],k.pattern+' '+k.iv);assert.deepEqual(k.differs,[],k.pattern+' '+k.iv);assert.equal(k.restore.ok,1);}
 assert.ok(c.state.rows<12000,'rows '+c.state.rows+' stay under the cap');
 // the knife's cases say how long the knife was held before their first input (switch2's ability-active reading)
 for(const k of c.cases.filter(k=>/^wheel-/.test(k.pattern)))assert.ok(k['start-held-ms']>=300&&k['start-held-ms']<1000,k.pattern+' '+k['start-held-ms']);
 assert.equal(f.send('rows-17').rows.length,0,'16 row pages are enough');
 assert.deepEqual(f.overlaps,[]);assert.equal(f.held.size,0);assert.equal(f.timers.size,0);
 console.log('# run3 stand-in: estimate '+r['estimate-s']+' s, took '+Math.round(took/1000)+' s or less, rows '+c.state.rows+', row pages '+f.send('rows-1').pages+', case pages '+f.send('cases-1').pages);
});
