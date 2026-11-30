'use strict';
// Offline check of mod/candidate/dummy-flinch.js against stand-ins for the game and a
// fake of the damage-feedback adapter's consumer hook (state.onAnnounce(entry, owned,
// victim, hit)), and once behind the real setup steps mod/restore-local-damage-feedback.js
// and mod/restore-local-kill-feed.js.
// The dummy pawn's OnTakePointDamage carries a restatement of what the Blueprint does
// with it, as decoded from logs/dummy-blueprint-v42d.txt (tools/pending/death/
// candidate-flinch.md, section 1): OnTakePointDamageEvent -> HitReaction(BoneName,
// ShotFromDirection, HitLocation) -> the hit bool, the 2D value (dot with the facing and
// with the facing turned 90 degrees about z), PlayFlinchMontage (return when not alive
// and the unnamed gate is false; X array when |x| >= 0.5, else Y array; Montage_Play
// rate 1, not stopping all montages) -> StartHitReactionTimeline (stamps the time).
// This proves what the candidate calls, with what, how often, and that it writes nothing
// and stops on its own errors. Whether the running game shows a flinch needs the run.
// DUMMY_FLINCH=<file> runs the tests against another copy (for deliberate breaks).
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const file=process.env.DUMMY_FLINCH?path.resolve(process.env.DUMMY_FLINCH):path.join(root,'mod/candidate/dummy-flinch.js');
const source=fs.readFileSync(file,'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));
const HITFLAG='^AAME0i5CBWOH4dCDU3L4uaMpd';

function delegate(){
 const bound=new Map();let next=1;
 return {bound,Add(f){const h=next++;bound.set(h,f);return h;},Remove(h){bound.delete(h);},IsBound(){return bound.size>0;},
  Broadcast(...args){for(const f of Array.from(bound.values()))f(...args);}};
}
class Vec{constructor(){this.X=0;this.Y=0;this.Z=0;}}
const vec=(x,y,z)=>{const v=new Vec();v.X=x;v.Y=y;v.Z=z;return v;};

// Every write the candidate makes on a game object is recorded; the restated Blueprint
// writes on the raw objects, so its own writes are not counted.
function watched(raw,name,writes){
 return new Proxy(raw,{set(t,k,v){writes.push([name,String(k)]);t[k]=v;return true;},
  defineProperty(t,k,d){writes.push([name,String(k)]);return Reflect.defineProperty(t,k,d);}});
}

function fixture(options={}){
 const writes=[],played=[],stamps=[],bp=[];
 const context={GWorld:{},JSON,Date,Object,Array,String,Error,Math,Number,Map,Set,RegExp,Proxy,
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController},
  FVector:Vec,UDamageType:{GetDefaultObject:()=>({toString:()=>'[Default__DamageType]'})}};
 context.global=context;vm.createContext(context);
 const montages={x0:{toString:()=>'[AM_Flinch_Front]'},x1:{toString:()=>'[AM_Flinch_Back]'},y0:{toString:()=>'[AM_Flinch_Left]'},y1:{toString:()=>'[AM_Flinch_Right]'}};
 const makeanim=()=>{
  const raw={active:null,at:0,Montage_Play(m,rate,kind,start,stopall){played.push({montage:String(m),rate,kind,start,stopall});this.active=m;this.at=0;return 1;},
   GetCurrentActiveMontage(){return this.active;},Montage_GetPosition(){return this.at;},IsAnyMontagePlaying(){return !!this.active;},toString:()=>'[ABP_SpectreCharacter_3P_C_1]'};
  return {raw,proxy:watched(raw,'anim',writes)};
 };
 const makepawn=(name,where)=>{
  const anim=makeanim();
  const meshraw={toString:()=>'[SpectreSkeletalMeshComponent_1]',GetAnimInstance:()=>anim.proxy};
  const mesh=watched(meshraw,'mesh',writes);
  const raw={name,bIsDead:false,dead:false,yaw:0,location:where,toString:()=>name,Mesh:mesh,
   OnTakePointDamage:delegate(),K2_GetActorLocation:()=>vec(where[0],where[1],where[2]),K2_GetActorRotation(){return {Yaw:this.yaw};},
   IsAlive(){return !this.dead;},IsFirstPerson:()=>false,IsLocallyControlled:()=>false,IsPlayerControlled:()=>false,IsBotControlled:()=>false,
   GetLocalRole:()=>3,lasthit:-1};
  raw[HITFLAG]=false;
  const proxy=watched(raw,'pawn',writes);
  // The Blueprint's own binding (BeginPlay, ubergraph 0x017e): OnTakePointDamageEvent.
  raw.OnTakePointDamage.Add(function(damaged,damage,by,hitlocation,component,bone,shotfrom,type,causer){
   bp.push({damaged,damage,by,hitlocation,component,bone,shotfrom,type,causer});
   // HitReaction (0x1a74): the bool, the 2D value from 0x36cce40, PlayFlinchMontage.
   raw[HITFLAG]=true;
   const y=raw.yaw*Math.PI/180,fwd=[Math.cos(y),Math.sin(y),0],right=[-Math.sin(y),Math.cos(y),0];
   const x2=shotfrom.X*fwd[0]+shotfrom.Y*fwd[1]+shotfrom.Z*fwd[2],y2=shotfrom.X*right[0]+shotfrom.Y*right[1]+shotfrom.Z*right[2];
   if(!(raw.IsAlive()||options.unnamedgate)){}else{
    const m=Math.abs(x2)>=0.5?(x2>=0?montages.x1:montages.x0):(y2>=0?montages.y1:montages.y0);
    anim.raw.Montage_Play(m,1,0,0,false);
   }
   // StartHitReactionTimeline (0x1c24): stamps the time only.
   stamps.push(Date.now());
  });
  return {raw,proxy,anim,mesh};
 };
 const dummy=makepawn('[BP_Spectre_Bot_ShootingRange_Dummy_C_1]',[1000,0,100]);
 const body=makepawn('[BP_Spectre_Pawn_FT_C_7]',[0,0,100]);
 const avatarof=p=>{const raw={hp:100,ar:50,getPawn:()=>p.proxy,getHealth(){return this.hp;},getArmor(){return this.ar;},toString:()=>'[BP_SpectreAvatarState_C_'+p.raw.name.length+']'};return {raw,proxy:watched(raw,'avatar',writes)};};
 const victim=avatarof(dummy),mine=avatarof(body);
 const camera={K2_GetActorLocation:()=>vec(...(options.camera||[0,0,160]))};
 const pcraw={toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]',PlayerCameraManager:camera,
  PlayerState:{getAvatarPawns:()=>[body.proxy]},K2_GetPawn:()=>body.proxy};
 const pc=watched(pcraw,'controller',writes);
 context.LocalRangeController=pc;context.currentController=pc;
 const feed={active:true,version:4,controller:pc,onAnnounce:null,errors:[],
  announce(entry,hit,who,whom){if(typeof this.onAnnounce==='function'){try{this.onAnnounce(entry,who===undefined?mine.proxy:who,whom===undefined?victim.proxy:whom,hit);}catch(e){this.errors.push(String(e));}}}};
 if(options.noHook){delete feed.onAnnounce;feed.version=3;}
 if(!options.noAdapter)context.localDamageFeedback=feed;
 const marks=[];
 if(options.capture)context.soundCapture={mark:t=>{marks.push(t);return true;}};
 const run=(word,text=source)=>{context.scriptStageWord=word;const r=vm.runInContext(text,context);return r==='Aux'?r:JSON.parse(r);};
 return {context,feed,dummy,body,victim,mine,pc,camera,writes,played,stamps,bp,montages,marks,run,makepawn,avatarof,state:()=>context.localDummyFlinch};
}
const bodyhit={health:-9,armor:-17,head:false,limb:false,kill:false};
const killhit={health:-20,armor:0,head:false,limb:false,kill:true};
const weapon={toString:()=>'[BP_Pistol_C_5]'};

test('contexts without a world answer Aux and touch nothing',()=>{
 const f=fixture();delete f.context.GWorld;
 assert.equal(vm.runInContext(source,f.context),'Aux');assert.equal(f.feed.onAnnounce,null);
});
test('refuses, saying why, outside the standalone range, without the adapter or its hook, and on unknown words',()=>{
 let f=fixture();f.context.netMode=3;assert.match(f.run('install').reason,/standalone range/);
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});assert.match(f.run('').reason,/standalone range/);
 f=fixture();f.context.Merged={};assert.match(f.run('install').reason,/standalone range/);
 f=fixture({noAdapter:true});assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture();f.feed.active=false;assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture({noHook:true});assert.match(f.run('install').reason,/version 3\) has no consumer hook/);
 assert.equal(f.context.localDummyFlinch,null);
 f=fixture();assert.match(f.run('dance').reason,/unknown word/);assert.equal(f.feed.onAnnounce,null);
});
test('a body hit on the dummy: one broadcast of its own point damage delegate, in the event\'s order, and the Blueprint plays',()=>{
 const f=fixture();
 assert.deepEqual(f.run('install'),{installed:true,version:1,attached:true,chained:false,'adapter-version':4});
 assert.equal(f.context.scriptStageWord,'','the word is used once');
 f.feed.announce(bodyhit,{tags:['Effect.Damage.Body'],weapon});
 assert.equal(f.bp.length,1);
 const a=f.bp[0];
 assert.equal(a.damaged,f.dummy.proxy);assert.equal(a.damage,26,'health and armour lost, positive');
 assert.equal(a.by,f.pc);assert.deepEqual([a.hitlocation.X,a.hitlocation.Y,a.hitlocation.Z],[1000,0,100]);
 assert.equal(a.component,f.dummy.mesh);assert.equal(a.bone,'');
 const len=Math.hypot(a.shotfrom.X,a.shotfrom.Y,a.shotfrom.Z);assert.ok(Math.abs(len-1)<1e-9,'a unit vector');
 assert.ok(a.shotfrom.X>0.99&&a.shotfrom.Z<0,'from the camera to the dummy');
 assert.equal(String(a.type),'[Default__DamageType]');assert.equal(a.causer,weapon);
 assert.deepEqual(plain(f.played),[{montage:'[AM_Flinch_Back]',rate:1,kind:0,start:0,stopall:false}]);
 const s=f.state().report();
 assert.deepEqual([s['hits-seen'],s.broadcasts,s.heard,s['heard-outside'],s.halted,s['listening-pawns']],[1,1,1,0,false,1]);
 const row=s.recent[0];
 assert.equal(row.called,'take-point-damage');assert.equal(row.heard,1);assert.equal(row['bound-before'],1);
 assert.deepEqual([row.before.montage,row.after.montage,row.before['hit-flag'],row.after['hit-flag'],row.after['any-montage']],['none','AM_Flinch_Back]',0,1,1]);
 assert.deepEqual(plain(row.gates),{'is-alive':1,'first-person':0,'locally-controlled':0,'player-controlled':0,'bot-controlled':0,'local-role':3});
 assert.equal(row.with.damage,26);assert.equal(row.with.causer,'BP_Pistol_C_5]');
 assert.deepEqual(plain(s.errors),[]);
});
test('the killing hit and a dummy whose own graph set bIsDead get nothing',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(killhit,{tags:[],weapon});
 assert.equal(f.bp.length,0);assert.equal(f.played.length,0);
 f.dummy.raw.bIsDead=true;f.feed.announce(bodyhit,{tags:[],weapon});
 assert.equal(f.bp.length,0);
 const s=f.state().report();assert.deepEqual([s['hits-seen'],s['skipped-kill'],s['skipped-dead-flag'],s.broadcasts],[2,1,1,0]);
 assert.equal(s.recent[0].why,'kill');assert.equal(s.recent[0].called,'nothing');
});
test('the player\'s own bodies and anything that is not a range dummy are never touched',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(bodyhit,{tags:[]},f.mine.proxy,f.mine.proxy);
 const other=f.makepawn('[BP_Spectre_Pawn_FT_C_9]',[500,0,100]),av=f.avatarof(other);
 f.feed.announce(bodyhit,{tags:[]},f.mine.proxy,av.proxy);
 // A dummy-named pawn that is one of the player's bodies is still refused.
 f.context.LocalRangeController.PlayerState.getAvatarPawns=()=>[f.body.proxy,f.dummy.proxy];
 f.feed.announce(bodyhit,{tags:[]});
 assert.equal(f.bp.length,0);assert.equal(other.raw.OnTakePointDamage.bound.size,1,'no own listener there');
 const s=f.state().report();assert.deepEqual([s['skipped-not-dummy'],s['skipped-own-body'],s.broadcasts],[2,1,0]);
});
test('a hit that took nothing, and a camera inside the dummy, give nothing',()=>{
 let f=fixture();f.run('install');f.feed.announce({health:0,armor:0,kill:false},{tags:[]});
 assert.equal(f.state().report()['skipped-no-damage'],1);assert.equal(f.bp.length,0);
 f=fixture({camera:[1000,0,100]});f.run('install');f.feed.announce(bodyhit,{tags:[]});
 assert.equal(f.state().report()['skipped-no-direction'],1);assert.equal(f.bp.length,0);
});
test('a broadcast that throws stops the candidate; the earlier consumer and the adapter are untouched',()=>{
 const f=fixture();const seen=[];f.feed.onAnnounce=e=>seen.push(e.kill);
 f.run('install');
 f.dummy.raw.OnTakePointDamage.Broadcast=()=>{throw Error('no broadcast here');};
 f.feed.announce(bodyhit,{tags:[]});f.feed.announce(bodyhit,{tags:[]});
 assert.deepEqual(f.feed.errors,[]);assert.deepEqual(seen,[false,false]);
 const s=f.state().report();
 assert.equal(s.halted,true);assert.match(s['halt-reason'],/broadcast: Error: no broadcast here/);
 assert.deepEqual([s.broadcasts,s['skipped-halted']],[0,1]);assert.equal(s.recent[0].called,'take-point-damage-failed');
});
test('a pawn without the delegate, or an unreadable camera, stops the candidate before any call',()=>{
 let f=fixture();f.run('install');delete f.dummy.raw.OnTakePointDamage;
 f.feed.announce(bodyhit,{tags:[]});
 let s=f.state().report();assert.equal(s.halted,true);assert.match(s['halt-reason'],/no point damage broadcast/);
 f=fixture();f.run('install');f.camera.K2_GetActorLocation=()=>{throw Error('camera gone');};
 f.feed.announce(bodyhit,{tags:[]});
 s=f.state().report();assert.equal(s.halted,true);assert.match(s['halt-reason'],/camera gone/);assert.equal(f.bp.length,0);
});
test('a report-only read that throws is a null cell, not a halt',()=>{
 const f=fixture();f.run('install');
 f.dummy.raw.IsBotControlled=()=>{throw Error('not here');};f.dummy.raw.IsFirstPerson=undefined;
 f.dummy.anim.raw.IsAnyMontagePlaying=()=>{throw {toString(){throw Error('no text');}};};
 f.feed.announce(bodyhit,{tags:[]});
 const s=f.state().report();assert.equal(s.halted,false);assert.equal(s.broadcasts,1);
 assert.equal(s.recent[0].gates['bot-controlled'],null);assert.equal(s.recent[0].gates['first-person'],null);
 assert.equal(s.recent[0].after['any-montage'],null);
});
test('it writes nothing into the game and applies no damage',()=>{
 const f=fixture();f.run('install');
 for(let i=0;i<5;i++)f.feed.announce(bodyhit,{tags:[],weapon});
 f.feed.announce(killhit,{tags:[],weapon});
 assert.deepEqual(f.writes,[],'no property write on pawn, mesh, anim instance, avatar or controller');
 assert.deepEqual([f.victim.raw.hp,f.victim.raw.ar],[100,50]);
 assert.equal(f.bp.length,5);assert.equal(f.stamps.length,5);
});
test('at most 60 broadcasts per install',()=>{
 const f=fixture();f.run('install');
 for(let i=0;i<64;i++)f.feed.announce(bodyhit,{tags:[]});
 const s=f.state().report();assert.deepEqual([s.broadcasts,s['skipped-cap']],[60,4]);assert.equal(f.bp.length,60);
});
test('a hit reported during its own broadcast is not acted on again',()=>{
 const f=fixture();f.run('install');
 f.dummy.raw.OnTakePointDamage.Add(()=>{if(f.bp.length<3)f.feed.announce(bodyhit,{tags:[]});});
 f.feed.announce(bodyhit,{tags:[]});
 const s=f.state().report();assert.deepEqual([s.broadcasts,s['skipped-busy']],[1,1]);
});
test('nothing is done once the session is no longer the standalone range',()=>{
 const f=fixture();f.run('install');
 f.context.currentController={};f.feed.announce(bodyhit,{tags:[]});
 f.context.currentController=f.pc;f.context.netMode=3;f.feed.announce(bodyhit,{tags:[]});
 assert.equal(f.bp.length,0);assert.equal(f.state().report()['hits-seen'],0);
});
test('a consumer already on the hook keeps every hit, first; remove puts it back and takes the own listener off',()=>{
 const f=fixture();const order=[];
 f.feed.onAnnounce=e=>order.push('earlier');
 f.dummy.raw.OnTakePointDamage.Add(()=>order.push('blueprint'));
 assert.equal(f.run('install').chained,true);
 f.feed.announce(bodyhit,{tags:[]});
 assert.deepEqual(order,['earlier','blueprint']);
 const earlier=f.feed.onAnnounce===f.state().consumer?null:'moved';assert.equal(earlier,null);
 assert.deepEqual(f.run('remove'),{disposed:true});
 assert.equal(typeof f.feed.onAnnounce,'function');f.feed.announce(bodyhit,{tags:[]});
 assert.deepEqual(order,['earlier','blueprint','earlier'],'the earlier consumer is back, nothing of the candidate');
 assert.equal(f.dummy.raw.OnTakePointDamage.bound.size,2,'the Blueprint\'s and the test\'s binding stay, the own one is gone');
});
test('report and remove words; installing twice keeps one consumer; dispose leaves a later consumer alone',()=>{
 const f=fixture();
 assert.deepEqual(f.run('report'),{installed:false});
 assert.deepEqual(f.run('remove'),{disposed:false});
 f.run('install');
 const consumer=f.feed.onAnnounce,state=f.state();
 assert.deepEqual(f.run('install'),{installed:true,'already-installed':true});assert.equal(f.feed.onAnnounce,consumer);
 f.feed.announce(bodyhit,{tags:[]});assert.equal(f.run('report').broadcasts,1);
 assert.deepEqual(f.run('remove'),{disposed:true});
 assert.equal(f.feed.onAnnounce,null);assert.equal(f.context.localDummyFlinch,null);assert.equal(state.active,false);
 f.feed.announce(bodyhit,{tags:[]});assert.equal(f.bp.length,1);
 const other=()=>{};f.feed.onAnnounce=other;state.dispose();assert.equal(f.feed.onAnnounce,other);
});
test('a reinstalled adapter leaves the candidate detached; sending the file again attaches to the new one',()=>{
 const f=fixture();f.run('install');
 f.context.localDamageFeedback={active:true,version:4,controller:f.pc,onAnnounce:null};
 assert.equal(f.state().report().attached,false);
 assert.equal(f.run('install').attached,true);assert.equal(f.feed.onAnnounce,null,'and lets go of the old one');
});
test('an open sound recording gets a marker per call',()=>{
 const f=fixture({capture:true});f.run('install');f.feed.announce(bodyhit,{tags:[]});
 assert.deepEqual(f.marks,['dummy-flinch take-point-damage montage AM_Flinch_Back]']);
});
test('names rule: labels and own local names are lower-case or hyphenated and never a forbidden word',()=>{
 const forbidden=['listeners','method','pos','property','size'];
 const code=source.split('\n').filter(l=>!l.startsWith('//')).join('\n');
 const labels=new Set();
 for(const m of code.matchAll(/'([A-Za-z-]+)':/g))labels.add(m[1]);
 for(const m of code.matchAll(/[{,]([A-Za-z]+):/g))labels.add(m[1]);
 for(const m of code.matchAll(/state\[(?:'|")([^'"]+)/g))labels.add(m[1]);
 for(const label of labels){assert.match(label,/^[a-z-]+$/,'label '+label);assert.ok(!forbidden.includes(label),'label '+label);}
 const locals=new Set();
 for(const m of code.matchAll(/\b(?:const|let|var)\s+(?:\[([^\]]+)\]|([A-Za-z_$][\w$]*))/g))for(const n of (m[1]||m[2]).split(','))locals.add(n.trim().split('=')[0]);
 for(const m of code.matchAll(/function\s*\(([^)]*)\)/g))for(const n of m[1].split(','))if(n.trim())locals.add(n.trim());
 for(const m of code.matchAll(/\(?([A-Za-z_$][\w$,]*)\)?=>/g))for(const n of m[1].split(','))if(n.trim())locals.add(n.trim());
 for(const name of locals){assert.match(name,/^[a-z]+$/,'local '+name);assert.ok(!forbidden.includes(name),'local '+name);}
 assert.ok(locals.has('direction')&&locals.has('earlier'),'the scan found the locals');
});

// Behind the real setup steps: the damage feedback adapter (v4) and the kill feed, driven by a
// restated order of the armour calculation's library calls (as tools/test-kill-feed.cjs does).
const adaptersource=fs.readFileSync(path.join(root,'mod/restore-local-damage-feedback.js'),'utf8');
const killfeedsource=fs.readFileSync(path.join(root,'mod/restore-local-kill-feed.js'),'utf8');
test('behind the real adapter and kill feed: five flinches for five body hits, none for the kill, the kill feed still once',()=>{
 const f=fixture();delete f.context.localDamageFeedback;
 const c=f.context;let timers=[],nextid=1;
 const localps={DidDamage:delegate(),told:0,ClientNotifyDidDamage(owned,victim,info){this.told++;this.DidDamage.Broadcast(owned,victim,info);},GetNumKillsThisRound:()=>0,
  GetShortPlayerName:()=>'Player',NumKillsThisRound:0,getAvatarPawns:()=>[f.body.proxy]};
 const dummyps={BP_InformAboutKill(){},GetShortPlayerName:()=>'Bot 1'};
 // The controller with the player state the adapter needs; the camera as before.
 const pcraw={toString:()=>'[BP_SpectreShootingRangeController_C_1]',PlayerState:localps,PlayerCameraManager:f.camera,K2_GetPawn:()=>f.body.proxy,
  shown:0,GetHUD(){return {ShowKillEvent:()=>{pcraw.shown++;},OnKillEvent:delegate()};}};
 c.LocalRangeController=pcraw;c.currentController=pcraw;
 Object.assign(f.mine.raw,{GetOwningPlayerState:()=>localps,GetOwner:()=>localps,getPlayerState:()=>localps});
 Object.assign(f.victim.raw,{GetOwningPlayerState:()=>dummyps,GetOwner:()=>dummyps,getPlayerState:()=>dummyps,IsLastLivingAvatar:()=>true});
 const Calc={GetAbilitySystemComponent:(params,index)=>params.asc[index],AddModValueToExecutionOutput:()=>undefined,
  GetExecutionTags:params=>({GameplayTags:params.tags.map(TagName=>({TagName}))}),GetExecutionSourceEquippableItem:()=>weapon};
 class Tag{constructor(){this.TagName='None';}}
 class TagContainer{constructor(){this.GameplayTags=[];}addTag(t){this.GameplayTags.push(t);}}
 Object.assign(c,{setTimeout:fn=>{const id=nextid++;timers.push({id,f:fn});return id;},clearTimeout:id=>{timers=timers.filter(t=>t.id!==id);},
  LibSpectreGameplay:{GetGameplayAttributeFromSet:(set,name)=>({AttributeName:name})},USpectreHealthSet:{},
  USpectreBaseGameplayEffectExecutionCalculation:Calc,FGameplayTag:Tag,FGameplayTagContainer:TagContainer,FGameplayEffectContextHandle:class{},
  ASpectreAvatarState:{Cast:o=>o===f.victim.proxy||o===f.mine.proxy?o:null},ASpectrePlayerState:{Cast:o=>o===localps||o===dummyps?o:null},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;}}});
 const shoot=(health,armor)=>{
  const params={asc:[{OwnerActor:f.mine.proxy},{OwnerActor:f.victim.proxy}],tags:['Effect.Damage.Body']};
  Calc.GetAbilitySystemComponent(params,0);Calc.GetAbilitySystemComponent(params,1);
  Calc.AddModValueToExecutionOutput({AttributeName:'Armor'},{},0,armor);
  Calc.AddModValueToExecutionOutput({AttributeName:'Health'},{},0,health);
  f.victim.raw.hp=Math.max(0,f.victim.raw.hp+health);f.victim.raw.ar=Math.max(0,f.victim.raw.ar+armor);
  const due=timers;timers=[];for(const t of due)t.f();
 };
 assert.equal(f.run('',adaptersource).hooked,true);
 assert.equal(f.run('',killfeedsource).installed,true);
 assert.deepEqual(f.run('install'),{installed:true,version:1,attached:true,chained:true,'adapter-version':4});
 // death65b's six shots (MEASURED: 100/50, 91/33, 82/16, 72/0, 46/0, 20/0, 0/0).
 for(const [h,a] of [[-9,-17],[-9,-17],[-10,-16],[-26,0],[-26,0],[-20,0]])shoot(h,a);
 assert.deepEqual([f.victim.raw.hp,f.victim.raw.ar],[0,0],'the candidate changed no health');
 assert.equal(localps.told,6);assert.equal(pcraw.shown,1,'the kill feed shows the kill once');
 assert.equal(f.bp.length,5,'five flinches');assert.deepEqual(f.bp.map(b=>b.damage),[26,26,26,26,26]);
 const s=f.state().report();assert.deepEqual([s['hits-seen'],s.broadcasts,s['skipped-kill'],s.halted],[6,5,1,false]);
 c.localDamageFeedback.dispose();assert.equal(f.state().report().attached,false);
 f.run('remove');assert.equal(f.dummy.raw.OnTakePointDamage.bound.size,1);
});

// Second reading: the kill feed attached AFTER the candidate (on top of it), then the candidate removed first.
test('second reading: kill feed attached after the candidate; removing the candidate first leaves the kill feed working',()=>{
 const f=fixture();delete f.context.localDamageFeedback;
 const c=f.context;let timers=[],nextid=1;
 const localps={DidDamage:delegate(),told:0,ClientNotifyDidDamage(owned,victim,info){this.told++;this.DidDamage.Broadcast(owned,victim,info);},GetNumKillsThisRound:()=>0,
  GetShortPlayerName:()=>'Player',NumKillsThisRound:0,getAvatarPawns:()=>[f.body.proxy]};
 const dummyps={BP_InformAboutKill(){},GetShortPlayerName:()=>'Bot 1'};
 // The controller with the player state the adapter needs; the camera as before.
 const pcraw={toString:()=>'[BP_SpectreShootingRangeController_C_1]',PlayerState:localps,PlayerCameraManager:f.camera,K2_GetPawn:()=>f.body.proxy,
  shown:0,GetHUD(){return {ShowKillEvent:()=>{pcraw.shown++;},OnKillEvent:delegate()};}};
 c.LocalRangeController=pcraw;c.currentController=pcraw;
 Object.assign(f.mine.raw,{GetOwningPlayerState:()=>localps,GetOwner:()=>localps,getPlayerState:()=>localps});
 Object.assign(f.victim.raw,{GetOwningPlayerState:()=>dummyps,GetOwner:()=>dummyps,getPlayerState:()=>dummyps,IsLastLivingAvatar:()=>true});
 const Calc={GetAbilitySystemComponent:(params,index)=>params.asc[index],AddModValueToExecutionOutput:()=>undefined,
  GetExecutionTags:params=>({GameplayTags:params.tags.map(TagName=>({TagName}))}),GetExecutionSourceEquippableItem:()=>weapon};
 class Tag{constructor(){this.TagName='None';}}
 class TagContainer{constructor(){this.GameplayTags=[];}addTag(t){this.GameplayTags.push(t);}}
 Object.assign(c,{setTimeout:fn=>{const id=nextid++;timers.push({id,f:fn});return id;},clearTimeout:id=>{timers=timers.filter(t=>t.id!==id);},
  LibSpectreGameplay:{GetGameplayAttributeFromSet:(set,name)=>({AttributeName:name})},USpectreHealthSet:{},
  USpectreBaseGameplayEffectExecutionCalculation:Calc,FGameplayTag:Tag,FGameplayTagContainer:TagContainer,FGameplayEffectContextHandle:class{},
  ASpectreAvatarState:{Cast:o=>o===f.victim.proxy||o===f.mine.proxy?o:null},ASpectrePlayerState:{Cast:o=>o===localps||o===dummyps?o:null},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;}}});
 const shoot=(health,armor)=>{
  const params={asc:[{OwnerActor:f.mine.proxy},{OwnerActor:f.victim.proxy}],tags:['Effect.Damage.Body']};
  Calc.GetAbilitySystemComponent(params,0);Calc.GetAbilitySystemComponent(params,1);
  Calc.AddModValueToExecutionOutput({AttributeName:'Armor'},{},0,armor);
  Calc.AddModValueToExecutionOutput({AttributeName:'Health'},{},0,health);
  f.victim.raw.hp=Math.max(0,f.victim.raw.hp+health);f.victim.raw.ar=Math.max(0,f.victim.raw.ar+armor);
  const due=timers;timers=[];for(const t of due)t.f();
 };
 assert.equal(f.run('',adaptersource).hooked,true);
 assert.deepEqual(f.run('install'),{installed:true,version:1,attached:true,chained:false,'adapter-version':4});
 const mine=c.localDamageFeedback.onAnnounce;
 assert.equal(f.run('',killfeedsource).installed,true);
 assert.equal(c.localKillFeed.report().chained,true,'the kill feed sits on the candidate');
 // death65b's six shots (MEASURED: 100/50, 91/33, 82/16, 72/0, 46/0, 20/0, 0/0).
 const six=[[-9,-17],[-9,-17],[-10,-16],[-26,0],[-26,0],[-20,0]];
 for(const [h,a] of six.slice(0,3))shoot(h,a);
 assert.equal(f.bp.length,3,'three flinches through the kill feed');
 // The candidate is removed while the kill feed is on top: the hook keeps the kill feed.
 const top=c.localDamageFeedback.onAnnounce;
 f.run('remove');
 assert.equal(c.localDamageFeedback.onAnnounce,top,'a consumer on top is not taken off');
 assert.equal(c.localDummyFlinch,null);
 for(const [h,a] of six.slice(3))shoot(h,a);
 assert.equal(f.bp.length,3,'no flinch after remove');
 assert.equal(pcraw.shown,1,'the kill feed still shows the kill once');
 assert.equal(localps.told,6);
 // The kill feed removed last puts back what it found: the candidate's consumer, now passing through.
 c.localKillFeed.dispose();
 assert.equal(c.localDamageFeedback.onAnnounce,mine);
 assert.doesNotThrow(()=>mine({kill:false,health:-1,armor:0},f.mine.proxy,f.victim.proxy,{}));
 assert.equal(f.bp.length,3);
});
