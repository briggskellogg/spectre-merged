'use strict';
// Offline check of mod/candidate/enemy-presentation.js behind the real
// mod/restore-local-dummy-lifecycle.js (version 3) and, where named, the real
// mod/restore-local-kill-feed.js, against a restated range:
//  - dummy pawns whose Role is a recorded property; one avatar state shared by the
//    dummy and its successors (the lifecycle adapter's comment, MEASURED in deathshow2:
//    the avatar's health turns 100 at the respawn);
//  - OnDeathBP as tools/LocalDeathPresentation.h describes it (bridge piece on: the
//    first entry is remembered and the death routine runs it 47 ms later, deathshow1);
//  - the death routine starting the death montage, the ragdoll start (physics on,
//    montage over) 753 ms after the death call (deathshow1, deathshow2), the spawner's
//    OnDeath -> Delay -> the old body's removal at +1,480 ms (READ in the spawner's
//    bytecode; the time from deathfacts1, pending kill at +1,488) which the restated
//    engine refuses while the body is not Role 3 (MEASURED under Role 1: lingering-dead
//    1 in deathshow1 and deathshow2; the cause INFERRED), and a new dummy at +1,500;
//  - the dummy's own point-damage binding playing a flinch montage when alive
//    (tools/pending/death/candidate-flinch.md), a fresh dummy's weapon draw;
//  - a frame every 16 ms counting, per montage, the frames in which it is active and
//    the pawn's Role is not 3 ('shown': the mesh's client branch, statue-and-flinch.md).
// It proves what the candidate writes, when and to which pawn, what it calls, that it
// chains and unchains correctly and puts back what it changed. Whether the running game
// shows anything needs the runs (tools/pending/block-1130c/enemy-runs.json).
// ENEMY_PRESENTATION=<file> runs the checks on another copy. The last test breaks the
// candidate on purpose; each break must be caught by at least one check.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const candidatePath=process.env.ENEMY_PRESENTATION||path.join(root,'mod/candidate/enemy-presentation.js');
const SOURCE=fs.readFileSync(candidatePath,'utf8');
const LIFECYCLE=fs.readFileSync(path.join(root,'mod/restore-local-dummy-lifecycle.js'),'utf8');
const KILLFEED=fs.readFileSync(path.join(root,'mod/restore-local-kill-feed.js'),'utf8');
const STEP=path.join(root,'mod/restore-local-enemy-presentation.js');
const DEATH='[AN_Shared_Stand_Death_Forward05_3P_Montage]',FLINCH='[AN_Shared_Flinch_Backward_3P_Montage]',DRAW='[AN_AR_Standard_WeaponDraw_3P_Montage]';

function delegate(){
 const bound=new Map();let next=1;
 return {bound,Add(f){const h=next++;bound.set(h,f);return h;},Remove(h){bound.delete(h);},IsBound(){return bound.size>0;},
  Broadcast(...args){for(const f of Array.from(bound.values()))f(...args);}};
}
class Vec{constructor(){this.X=0;this.Y=0;this.Z=0;}}
const vec=(x,y,z)=>{const v=new Vec();v.X=x;v.Y=y;v.Z=z;return v;};

function world(options={}){
 const log=[];let now=1000000;let nextTimer=1;const timers=new Map();const escaped=[];const events=[];
 const avatarCallbacks=[];
 const dummies=[];let dummyCount=0;
 const body={name:'body',toString:()=>options.bodyName||'[BP_Spectre_Pawn_FT_C_7]',roleRaw:2,writes:[],
  get Role(){return this.roleRaw;},set Role(v){this.writes.push(v);this.roleRaw=v;}};
 const localps={GetShortPlayerName:()=>'Player',NumKillsThisRound:0,getAvatarPawns:()=>[body].concat(options.extraOwn||[])};
 const dummyps={GetShortPlayerName:()=>'Bot 1'};
 const hud={shown:0,ShowKillEvent(){this.shown++;this.OnKillEvent.Broadcast();},OnKillEvent:delegate()};
 const pc={toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]',PlayerState:localps,K2_GetPawn:()=>body,
  PlayerCameraManager:{K2_GetActorLocation:()=>{if(options.cameraThrows)throw new Error('no camera');return vec(0,0,160);}},GetHUD:()=>hud};
 const avatar={toString:()=>'[BP_SpectreAvatarState_C_20]',hp:100,ar:50,pawn:null,
  getHealth(){return this.hp;},getPawn(){return this.pawn;},getPlayerState:()=>dummyps,
  AddCallback_AttributeChanged(name,f){avatarCallbacks.push(f);return avatarCallbacks.length;},
  RemoveCallback_AttributeChanged(name,h){avatarCallbacks[h-1]=null;}};
 const mine={toString:()=>'[BP_SpectreAvatarState_C_7]',getPawn:()=>body,getPlayerState:()=>localps};
 const at=(ms,f)=>events.push({at:now+ms,f});
 function play(p,name,length){const m={name,at:now,until:now+length,frames:0,shown:0,role:p.roleRaw};p.montages.push(m);p.active=m;return m;}
 function makeDummy(extra={}){
  const n=++dummyCount;
  const p={name:'dummy-'+n,roleRaw:extra.role===undefined?3:extra.role,writes:[],bIsDead:false,pendingKill:false,removed:false,
   Spawner:{bAllowBotDeath:true},AvatarState:avatar,montages:[],active:null,physics:false,refused:0,OnTakePointDamage:delegate(),broadcasts:[],
   toString(){return '[BP_Spectre_Bot_ShootingRange_Dummy_C_'+n+' - <<ASpectrePlayerPawn>>]';},
   GetRemoteRole(){return 1;},GetLocalRole(){return this.roleRaw;},IsAlive(){return !this.bIsDead&&avatar.pawn===this&&avatar.hp>0;},
   IsFirstPerson:()=>false,IsLocallyControlled:()=>false,IsPlayerControlled:()=>false,IsBotControlled:()=>true,
   K2_GetActorLocation:()=>vec(1000,0,100),K2_GetActorRotation:()=>({Yaw:180}),
   OnDeathBP(){
    log.push(['OnDeathBP',this.name,this.roleRaw]);
    if(options.bridgeOff||this.routineDone){graph(this);return;}
    if(this.routinePending)return;
    this.routinePending=true;
    at(47,()=>{log.push(['routine',p.name,p.roleRaw]);p.routineDone=true;graph(p);});
   }};
  const anim={GetCurrentActiveMontage:()=>p.active?{toString:()=>p.active.name}:null,Montage_GetPosition:()=>p.active?(now-p.active.at)/1000:0,
   IsAnyMontagePlaying:()=>!!p.active,toString:()=>'[ABP_SpectreCharacter_3P_C_'+n+']'};
  p.Mesh={toString:()=>'[SpectreSkeletalMeshComponent_'+n+']',GetAnimInstance:()=>anim,
   IsAnySimulatingPhysics(){if(options.physicsUnreadable)throw new Error('no physics');return p.physics;}};
  Object.defineProperty(p,'Role',{enumerable:true,get(){if(extra.throwOnGet)throw new Error('Role cannot be read');return p.roleRaw;},
   set(v){if(extra.throwOnSet||options.throwOnSet)throw new Error('Role cannot be written');p.writes.push([now,v]);if(!extra.ignoreSet)p.roleRaw=v;log.push(['write',p.name,v,now]);}});
  // The Blueprint's own binding (candidate-flinch.md): a flinch when alive.
  p.OnTakePointDamage.Add(function(...args){p.broadcasts.push(args);if(options.broadcastThrows)throw new Error('broadcast failed');if(p.IsAlive())play(p,FLINCH,600);});
  dummies.push(p);
  if(!extra.notCurrent)avatar.pawn=p;
  if(extra.draw)play(p,DRAW,1000);
  return p;
 }
 // The dummy's graph (bIsDead, OnDeath0) and, through the spawner's OnDeath, its Delay, the removal and the new dummy.
 function graph(p){
  log.push(['graph',p.name,p.roleRaw]);p.bIsDead=true;
  if(p.graphRan)return;p.graphRan=true;
  play(p,DEATH,706);
  if(!options.noRagdoll)at(706,()=>{p.active=null;p.physics=true;log.push(['physics',p.name,p.roleRaw,now]);});
  at(1433,()=>{
   if(p.roleRaw===3){p.pendingKill=true;p.removed=true;log.push(['removed',p.name,now]);}
   else{p.refused++;log.push(['removal refused',p.name,p.roleRaw,now]);}
  });
  at(1453,()=>{avatar.hp=100;avatar.ar=50;const q=makeDummy({draw:!!options.drawOnRespawn});log.push(['respawn',q.name,now]);});
 }
 const ctx={JSON,Date:{now:()=>now},Object,Array,String,Error,Math,Number,Map,Set,RegExp,Proxy,
  GWorld:{},LocalRangeController:pc,netMode:0,
  LibJavascript:{GetNetMode:()=>ctx.netMode},
  LibGameplay:{GetPlayerController:()=>ctx.currentController,GetAllActorsOfClass(w,cls){
   if(ctx.scanThrows)throw new Error('scan failed');
   return {OutActors:dummies.filter(d=>!d.removed).concat(ctx.strangers||[])};}},
  BP_Spectre_Bot_ShootingRange_Dummy_C:{},
  UJavascriptLibrary:{IsPendingKill:o=>!!o.pendingKill},
  FVector:Vec,UDamageType:{GetDefaultObject:()=>({toString:()=>'[Default__DamageType]'})},
  FGameplayTag:class{constructor(){this.TagName='None';}},FGameplayTagContainer:class{constructor(){this.GameplayTags=[];}addTag(t){this.GameplayTags.push(t);}},
  FGameplayEffectContextHandle:class{},
  setInterval(f,ms){const id=nextTimer++;timers.set(id,{f,ms,at:now+ms});return id;},
  clearInterval(id){timers.delete(id);},
  setTimeout(f,ms){const id=nextTimer++;timers.set(id,{f,ms:ms||0,at:now+(ms||0),once:true});return id;},
  clearTimeout(id){timers.delete(id);},
  scriptStageWord:''};
 ctx.global=ctx;ctx.currentController=pc;
 vm.createContext(ctx);
 const first=makeDummy(options.firstDummy||{});
 const feed={active:true,version:4,controller:pc,onAnnounce:null,errors:[],
  announce(entry,hit){if(typeof this.onAnnounce==='function'){try{this.onAnnounce(entry,mine,avatar,hit);}catch(e){this.errors.push(String(e));}}}};
 if(!options.noFeed)ctx.localDamageFeedback=feed;
 let frameAt=now;
 const api={ctx,log,dummies,avatar,first,body,feed,hud,pc,escaped,timers,makeDummy,
  run(word,src){ctx.scriptStageWord=word;const out=vm.runInContext(src||SOURCE,ctx);return typeof out==='string'&&out.startsWith('{')?JSON.parse(out):out;},
  state:()=>ctx.localEnemyPresentation,
  // A hit as the range delivers it: the health set at once (the lifecycle's callback), the shooter told one script tick later.
  shoot(health,armor,kill,weapon){
   const prev=avatar.hp;avatar.hp=Math.max(0,avatar.hp+health);avatar.ar=Math.max(0,avatar.ar+armor);
   for(const f of avatarCallbacks.slice())if(f)f(avatar.hp,prev);
   feed.announce({health,armor,head:false,limb:false,kill:!!kill},{tags:['Effect.Damage.Body'],weapon:weapon||{toString:()=>'[BP_Pistol_C_5]'}});
  },
  advance(ms){
   const end=now+ms;
   for(;;){
    let best=null,kind=null;
    for(const [id,t] of timers)if(t.at<=end&&(!best||t.at<best.at)){best=t;kind=['timer',id];}
    for(const e of events)if(e.at<=end&&(!best||e.at<best.at)){best=e;kind=['event',e];}
    const nextFrame=frameAt+16;
    if(nextFrame<=end&&(!best||nextFrame<best.at)){now=nextFrame;frameAt=nextFrame;api.frame();continue;}
    if(!best)break;
    now=best.at;
    if(kind[0]==='timer'){const t=best;if(t.once)timers.delete(kind[1]);else t.at=now+t.ms;try{t.f();}catch(e){escaped.push(String(e));}}
    else{events.splice(events.indexOf(best),1);best.f();}
   }
   now=end;
  },
  frame(){
   for(const p of dummies){
    if(p.removed)continue;
    if(p.active&&now>=p.active.until)p.active=null;
    if(p.active){p.active.frames++;if(p.roleRaw!==3)p.active.shown++;}
   }
  },
  now:()=>now};
 if(!options.noLifecycle){const r=vm.runInContext(LIFECYCLE,ctx);assert.equal(JSON.parse(r).installed,true);}
 return api;
}
// The six pistol shots of the runner's hitsetup (death65b: 100/50 -> 91/33, 82/16, 72/0, 46/0, 20/0, 0/0).
const SIX=[[-9,-17],[-9,-17],[-10,-16],[-26,0],[-26,0],[-20,0]];
function sixShots(w,gap=900){
 for(let i=0;i<6;i++){w.shoot(SIX[i][0],SIX[i][1],i===5);if(i<5)w.advance(gap);}
}
const plain=v=>JSON.parse(JSON.stringify(v));
const flinches=p=>p.montages.filter(m=>m.name===FLINCH);
const deaths=p=>p.montages.filter(m=>m.name===DEATH);

const checks=[
 ['words: Aux leaves the word; unknown words, report and remove when nothing is installed; refusals say why',src=>{
  let w=world();
  delete w.ctx.GWorld;w.ctx.scriptStageWord='install';
  assert.equal(vm.runInContext(src,w.ctx),'Aux');assert.equal(w.ctx.scriptStageWord,'install','the word is for the other context');
  w.ctx.GWorld={};
  const r=w.run('bogus',src);assert.equal(r.installed,false);assert.match(r.reason,/unknown word/);assert.equal(r.ran,true);
  assert.equal(w.ctx.scriptStageWord,'','the word is used once');
  assert.deepEqual(w.run('report',src),{ran:true,installed:false});
  assert.deepEqual(w.run('remove',src),{ran:true,disposed:false});
  assert.equal(w.first.writes.length,0);
  w=world({noLifecycle:true});w.ctx.netMode=3;assert.match(w.run('install',src).reason,/standalone range/);
  w=world({noLifecycle:true,controllerName:'[BP_SpectrePlayerController_C_1]'});assert.match(w.run('install',src).reason,/standalone range/);
  w=world({noLifecycle:true});w.ctx.Merged={};assert.match(w.run('install',src).reason,/standalone range/);
  w=world({noLifecycle:true});assert.match(w.run('install',src).reason,/no dummy lifecycle adapter/);
  w=world();w.ctx.localDummyLifecycle.version=2;assert.match(w.run('install',src).reason,/version 2, not 3/);
  w=world({noFeed:true});assert.match(w.run('install',src).reason,/no damage feedback adapter/);
  w=world();delete w.feed.onAnnounce;w.feed.version=3;assert.match(w.run('install',src).reason,/no consumer hook/);
  w=world();delete w.ctx.BP_Spectre_Bot_ShootingRange_Dummy_C;assert.match(w.run('install',src).reason,/dummy class/);
  assert.equal(w.first.writes.length,0,'no refusal writes');assert.equal(w.ctx.localEnemyPresentation,null);
 }],
 // The range setup judges this step by the text "ran":true in its reply (tools/range-setup-manifest.ps1 once the patch
 // is applied; tools/LocalRangeBridge.cpp lifeRunStep: strstr, and only a prefix is kept of a reply over 8 KB). With no
 // word, as the setup sends it, every missing dependency and every error of the file's own must still give that text,
 // first in the reply, with installed false and a reason; nothing may be left attached and nothing may throw.
 ['the setup never fails on it: every reply begins with "ran":true; a missing dependency or an error gives installed false and a reason',src=>{
  const cases=[
   ['the lifecycle adapter missing',{noLifecycle:true},()=>{},/no dummy lifecycle adapter/],
   ['the lifecycle adapter of another version',{},w=>{w.ctx.localDummyLifecycle.version=2;},/version 2, not 3/],
   ['the lifecycle adapter inactive',{},w=>{w.ctx.localDummyLifecycle.active=false;},/no dummy lifecycle adapter/],
   ['the lifecycle adapter unreadable',{},w=>{w.ctx.localDummyLifecycle=new Proxy({},{get(){throw new Error('adapter unreadable');}});},/the step threw: Error: adapter unreadable/],
   ['the damage feedback adapter missing',{noFeed:true},()=>{},/no damage feedback adapter/],
   ['the damage feedback adapter without its consumer hook',{},w=>{delete w.feed.onAnnounce;w.feed.version=3;},/no consumer hook/],
   ['the consumer hook refusing the consumer',{},w=>{Object.defineProperty(w.feed,'onAnnounce',{get(){return null;},set(){throw new Error('hook refused');}});},/consumer hook cannot be set/],
   ['the death call refusing the wrapper',{},w=>{const life=w.ctx.localDummyLifecycle,own=life.onDamage;Object.defineProperty(life,'onDamage',{get(){return own;},set(){}});},/did not take the wrapper/],
   ['the dummy class missing',{},w=>{delete w.ctx.BP_Spectre_Bot_ShootingRange_Dummy_C;},/dummy class/],
   ['the netmode unreadable',{},w=>{w.ctx.LibJavascript.GetNetMode=()=>{throw new Error('no netmode');};},/range check failed/],
   ['the word unreadable',{},w=>{w.ctx.scriptStageWord={toString(){throw new Error('word unreadable');}};},/the step threw/],
   ['the reply unreadable after the install',{},w=>{w.feed.version={toJSON(){throw new Error('no json');}};},null],
   ['the final reply throwing after everything was attached',{},w=>{let n=0;Object.defineProperty(w.ctx.localDummyLifecycle,'version',{get(){if(++n>1)throw new Error('late failure');return 3;}});},/the step threw: Error: late failure/]
  ];
  for(const [name,options,arrange,reason] of cases){
   const w=world(options);
   w.run('',KILLFEED);
   const kill=w.feed.onAnnounce;
   arrange(w);
   if(name!=='the word unreadable')w.ctx.scriptStageWord='';
   let reply;
   assert.doesNotThrow(()=>{reply=vm.runInContext(src,w.ctx);},name);
   assert.equal(typeof reply,'string',name);
   assert.equal(w.ctx.scriptStageWord,'',name+': the word is used once');
   assert.ok(reply.startsWith('{"ran":true'),name+': '+reply.slice(0,80));
   const r=JSON.parse(reply);
   if(reason){assert.equal(r.installed,false,name);assert.match(r.reason,reason,name);
    assert.equal(w.ctx.localEnemyPresentation==null,true,name+': nothing left installed');
    if(!options.noFeed&&!/consumer hook/.test(name))assert.equal(w.feed.onAnnounce,kill,name+': the kill feed keeps the hook');
    assert.equal(w.first.writes.length,0,name+': no Role written');
    w.advance(500);assert.equal(w.first.writes.length,0,name+': no Role written later');assert.deepEqual(w.escaped,[],name);
   }else{assert.equal(r.error,'reply not serializable',name);assert.equal(r.installed,true,name+': still says it was installed');}
  }
  // An error after the hooks were set takes them off again: the lifecycle's own death call is back.
  const w=world();w.run('',KILLFEED);const kill=w.feed.onAnnounce,own=w.ctx.localDummyLifecycle.onDamage;
  let n=0;Object.defineProperty(w.ctx.localDummyLifecycle,'version',{get(){if(++n>1)throw new Error('late failure');return 3;}});
  const r=w.run('',src);
  assert.equal(r.installed,false);assert.equal(r.undone.unwrapped,true);assert.equal(r.undone.unhooked,true);
  assert.equal(w.ctx.localDummyLifecycle.onDamage,own);assert.equal(w.feed.onAnnounce,kill);assert.equal(w.timers.size,0);
  // Every word's reply begins with the field, the report and remove ones included.
  const v=world();
  for(const word of ['','install','install-at-hit','install-from-spawn','report','remove','bogus'])assert.ok(vm.runInContext((v.ctx.scriptStageWord=word,src),v.ctx).startsWith('{"ran":true'),word);
 }],
 ['the default: no word and install both mean at-hit; install-at-hit is a name for it; install-from-spawn is the other arrangement',src=>{
  for(const word of ['','install','install-at-hit']){
   const w=world({firstDummy:{draw:true}});
   const r=w.run(word,src);
   assert.equal(r.installed,true,word);assert.equal(r.mode,'at-hit',word);assert.equal(r.version,2,word);assert.equal(r.writes,0,word);
   assert.deepEqual(r.changed,[],word);
   w.advance(1000);assert.equal(w.first.roleRaw,3,word+': no Role 1 before a hit');assert.equal(w.first.writes.length,0,word);
   assert.equal(plain(w.state().report()).mode,'at-hit',word);
  }
  const w=world();
  const r=w.run('install-from-spawn',src);
  assert.equal(r.mode,'from-start');assert.equal(r.writes,1);assert.equal(w.first.roleRaw,1);
  assert.equal(r.changed[0].why,'seen by the look');
 }],
 ['the default: a dummy the range spawns after the install keeps Role 3 through its draw until its first hit; then the flinch and the death are shown and it is removed',src=>{
  const w=world({firstDummy:{draw:true},drawOnRespawn:true});
  w.run('',src);
  w.advance(1100);
  sixShots(w);
  w.advance(1600);
  assert.equal(w.first.removed,true,'the first body removed');
  const second=w.dummies.find(p=>!p.removed);
  assert.ok(second&&second!==w.first);
  assert.equal(second.montages[0].name,DRAW);
  w.advance(1100);
  assert.equal(second.roleRaw,3,'Role 3 through its draw');assert.equal(second.writes.length,0,'no write before its first hit');
  assert.equal(second.montages[0].role,3);
  sixShots(w);
  assert.deepEqual(second.writes.map(x=>x[1]).slice(0,1),[1],'Role 1 at its first hit');
  assert.equal(flinches(second).length,5);for(const m of flinches(second)){assert.equal(m.role,1);assert.ok(m.shown>=3);}
  w.advance(900);
  assert.ok(deaths(second)[0].shown>=5,'its death shown');
  w.advance(1000);
  assert.equal(second.removed,true,'the second body removed');assert.equal(second.refused,0);
  const third=w.dummies.find(p=>!p.removed);assert.ok(third&&third!==second);assert.equal(third.writes.length,0,'the third keeps Role 3');
  const s=plain(w.state().report());
  assert.deepEqual([s.writes,s['put-back'],s['restored-physics'],s['restored-late'],s['lingering-dead'],s.halted,s.flinch.broadcasts,s.flinch['skipped-kill']],[2,2,2,0,0,false,10,2]);
  assert.deepEqual(s.bodies.map(b=>b.why),['at a hit, before its flinch','at a hit, before its flinch']);
  assert.deepEqual(w.escaped,[]);
 }],
 ['install-from-spawn (the start): the flinch shown on five hits and the death shown; Role 3 back at the ragdoll; the range removes the body and its new dummy gets Role 1',src=>{
  const w=world();
  const r=w.run('install-from-spawn',src);
  assert.equal(r.installed,true);assert.equal(r.mode,'from-start');assert.equal(r['death-call-attached'],true);assert.equal(r.attached,true);
  assert.equal(r.writes,1);assert.equal(w.first.roleRaw,1,'the dummy seen at install gets Role 1');
  w.advance(500);
  sixShots(w);
  const old=w.first;
  assert.equal(flinches(old).length,5,'five flinch montages');
  for(const m of flinches(old)){assert.equal(m.role,1);assert.ok(m.shown>=3,'each flinch shown in 3 or more frames: '+m.shown);}
  assert.equal(old.broadcasts.length,5,'no broadcast for the kill');
  w.advance(760);
  const d=deaths(old);assert.equal(d.length,1);assert.ok(d[0].shown>=5,'the death montage shown: '+d[0].shown);
  assert.equal(old.physics,true);
  w.advance(60);
  assert.equal(old.roleRaw,3,'Role 3 back within one look of the ragdoll start');
  const put=old.writes.find(x=>x[1]===3);const phys=w.log.find(e=>e[0]==='physics');
  assert.ok(put[0]-phys[3]>=0&&put[0]-phys[3]<=50,'put back 0 to 50 ms after physics on');
  w.advance(1200);
  assert.equal(old.removed,true,'the range removed the old body');assert.equal(old.refused,0);
  const alive=w.dummies.filter(p=>!p.removed);
  assert.equal(alive.length,1,'exactly one dummy');assert.notEqual(alive[0],old);
  assert.equal(alive[0].roleRaw,1,'the new dummy gets Role 1 from the look');
  const s=plain(w.state().report());
  assert.deepEqual([s['deaths-seen'],s['restored-physics'],s['restored-late'],s['lingering-dead'],s['dying-now'],s.halted,s.writes],[1,1,0,0,0,false,2]);
  assert.equal(s.dummies.length,2);assert.equal(typeof s.dummies[0]['gone-at'],'number');assert.equal(s.dummies[1]['gone-at'],null);
  const b=s.bodies[0];assert.equal(b.phase,'restored');assert.equal(b['restored-why'],'physics on');assert.equal(b['role-now'],'gone');
  assert.ok(b['restored-after-death-ms']>=753&&b['restored-after-death-ms']<=803,String(b['restored-after-death-ms']));
  assert.equal(s.flinch.broadcasts,5);assert.equal(s.flinch['skipped-kill'],1);assert.equal(s.flinch.heard,5);
  assert.deepEqual([w.avatar.hp,w.avatar.ar],[100,50],'health is the range\'s own (respawned)');
  assert.deepEqual(w.escaped,[]);
 }],
 ['install-at-hit: no write before a hit; Role 1 just before the first flinch; the fresh dummy\'s draw keeps Role 3',src=>{
  const w=world({firstDummy:{draw:true},drawOnRespawn:true});
  const r=w.run('install-at-hit',src);
  assert.equal(r.mode,'at-hit');assert.equal(r.writes,0);
  w.advance(1100);
  assert.equal(w.first.roleRaw,3);assert.equal(w.first.montages[0].shown,0,'the draw under Role 3 (as today)');
  sixShots(w);
  assert.equal(flinches(w.first)[0].role,1,'Role 1 before the first flinch');
  for(const m of flinches(w.first))assert.ok(m.shown>=3);
  w.advance(3000);
  assert.equal(w.first.removed,true);
  const next=w.dummies.find(p=>!p.removed);
  assert.equal(next.roleRaw,3,'the new dummy keeps Role 3 until it is hit');assert.equal(next.writes.length,0);
  assert.equal(plain(w.state().report())['restored-physics'],1);
 }],
 ['install-at-hit: a kill without an earlier flinch gets Role 1 right after the death call, before the routine',src=>{
  const w=world();
  w.run('install-at-hit',src);
  w.shoot(-100,-50,true);w.advance(100);
  const i=w.log.findIndex(e=>e[0]==='OnDeathBP'),j=w.log.findIndex(e=>e[0]==='write'),k=w.log.findIndex(e=>e[0]==='routine');
  assert.ok(i>=0&&j>i&&k>j,'the call under Role 3, the write, then the routine');
  assert.equal(w.log[i][2],3);
  w.advance(3000);
  assert.equal(w.first.removed,true);assert.ok(deaths(w.first)[0].shown>=5);
 }],
 ['a second dummy appearing: each body is handled on its own; killing one restores only it',src=>{
  const w=world();
  w.run('install-from-spawn',src);
  const second=w.makeDummy({notCurrent:true});
  w.advance(250);
  assert.equal(second.roleRaw,1,'a second dummy is given Role 1 by the look');
  sixShots(w);w.advance(900);
  assert.equal(w.first.roleRaw,3);assert.equal(second.roleRaw,1,'the living second dummy keeps Role 1');
  w.advance(1000);
  assert.equal(w.first.removed,true);
  const s=plain(w.state().report());assert.equal(s.dummies.length,3);assert.equal(s['restored-physics'],1);assert.equal(s['restored-late'],0,'a newer dummy is no reason when the body was already put back');
 }],
 ['a dummy gone (removed by the range while alive): nothing written to it, nothing fails',src=>{
  const w=world();
  w.run('install-from-spawn',src);
  w.first.pendingKill=true;w.first.removed=true;
  w.advance(300);
  const s=plain(w.state().report());
  assert.equal(s.halted,false);assert.deepEqual(s.errors,[]);
  assert.equal(s.bodies[0].phase,'gone');assert.equal(s.bodies[0]['role-now'],'gone');
  assert.equal(typeof s.dummies[0]['gone-at'],'number');
  const out=w.run('remove',src);assert.equal(out.gone+out.restored,0,'a gone body is not counted again');assert.equal(w.first.writes.length,1);
  // A body gone before the install is never written.
  const v=world();v.first.pendingKill=true;v.run('install-from-spawn',src);assert.equal(v.first.writes.length,0);
 }],
 ['remove while a body is dying: Role 3 back at once, the range removes it, nothing more is written',src=>{
  const w=world();
  w.run('install',src);
  sixShots(w);
  w.advance(300);
  assert.equal(w.first.roleRaw,1);
  const out=w.run('remove',src);
  assert.equal(out.disposed,true);assert.equal(out.unwrapped,true);assert.equal(out.unhooked,true);
  assert.equal(out.restored,1);assert.equal(out['restored-dying'],1);assert.equal(out['restore-errors'],0);
  assert.equal(w.first.roleRaw,3);
  assert.equal(w.ctx.localDummyLifecycle.onDamage.toString().includes('Original range death graph'),true,'the adapter\'s own call is back');
  assert.equal(w.feed.onAnnounce,null,'the hook holds what it held before');
  assert.equal(w.ctx.localEnemyPresentation,null);
  w.advance(3000);
  assert.equal(w.first.removed,true);
  const next=w.dummies.find(p=>!p.removed);assert.equal(next.writes.length,0,'no write after remove');
  assert.equal(w.timers.size,0,'the look is stopped');
  assert.equal(w.first.OnTakePointDamage.bound.size,1,'its own binding is off');
 }],
 ['the kill-feed step attached before (the setup\'s order): chained, the kill shown once, five flinches; remove puts the kill feed back',src=>{
  const w=world();
  assert.equal(w.run('',KILLFEED).installed,true);
  const kill=w.feed.onAnnounce;
  const r=w.run('install',src);assert.equal(r.chained,true);assert.equal(r.attached,true);
  sixShots(w);
  assert.equal(w.hud.shown,1,'the kill feed shows the kill once');assert.equal(w.first.broadcasts.length,5);
  w.run('remove',src);
  assert.equal(w.feed.onAnnounce,kill,'the kill feed is back on the hook');
  w.advance(3000);sixShots(w);
  assert.equal(w.hud.shown,2,'the kill feed still works');assert.equal(w.dummies[1].broadcasts.length,0);
 }],
 ['the kill-feed step attached after: the kill feed on top keeps it; removing the candidate first leaves the kill feed working',src=>{
  const w=world();
  const r=w.run('install',src);assert.equal(r.chained,false);
  const mine=w.feed.onAnnounce;
  assert.equal(w.run('',KILLFEED).installed,true);
  assert.equal(w.ctx.localKillFeed.report().chained,true);
  for(let i=0;i<3;i++){w.shoot(SIX[i][0],SIX[i][1],false);w.advance(900);}
  assert.equal(w.first.broadcasts.length,3,'flinches through the kill feed');
  const top=w.feed.onAnnounce;
  w.run('remove',src);
  assert.equal(w.feed.onAnnounce,top,'a consumer on top is not taken off');
  for(let i=3;i<6;i++){w.shoot(SIX[i][0],SIX[i][1],i===5);w.advance(10);}
  assert.equal(w.first.broadcasts.length,3,'no flinch after remove');assert.equal(w.hud.shown,1);
  w.ctx.localKillFeed.dispose();
  assert.equal(w.feed.onAnnounce,mine);
  assert.doesNotThrow(()=>mine({kill:false,health:-1,armor:0},null,w.avatar,{}));
 }],
 ['its own error halts it and says so: Roles back, the death call and the hits still pass on',src=>{
  const w=world();
  w.run('install-from-spawn',src);
  w.first.writes.length=0;
  // The write of a later dummy does not take: halt, the first dummy put back.
  const odd=w.makeDummy({notCurrent:true,ignoreSet:true});
  w.advance(250);
  let s=plain(w.state().report());
  assert.equal(s.halted,true);assert.match(s['halt-reason'],/did not take/);assert.equal(s.acting,false);
  assert.equal(w.first.roleRaw,3,'the first dummy put back');assert.equal(odd.roleRaw,3);
  assert.equal(w.timers.size,0);
  assert.equal(w.ctx.localDummyLifecycle.onDamage,w.state().wrapper,'still wrapped, passing through');
  sixShots(w);
  assert.equal(w.first.broadcasts.length,0,'no flinch once halted');
  assert.equal(plain(w.state().report()).flinch['skipped-halted'],6);
  w.advance(3000);
  assert.equal(w.first.removed,true,'the death call passed on: the range ran its graph and removed the body');
 }],
 ['a broadcast that throws halts it; the earlier consumer keeps every hit; the Role is put back',src=>{
  const w=world({broadcastThrows:true});
  let earlier=0;w.feed.onAnnounce=()=>{earlier++;};
  w.run('install',src);
  sixShots(w);
  const s=plain(w.state().report());
  assert.equal(s.halted,true);assert.match(s['halt-reason'],/broadcast/);
  assert.equal(earlier,6);assert.equal(w.first.roleRaw,3);
 }],
 ['nothing escapes a timer: a failing look halts; an error of the adapter\'s own is answered and counted, not a halt',src=>{
  const w=world();
  w.run('install',src);
  w.ctx.scanThrows=true;w.advance(400);
  assert.deepEqual(w.escaped,[]);
  assert.equal(plain(w.state().report()).halted,true);assert.match(plain(w.state().report())['halt-reason'],/look/);
  const v=world();v.run('install',src);
  const wrapper=v.ctx.localDummyLifecycle.onDamage;
  v.ctx.LibGameplay.GetPlayerController=()=>{throw new Error('controller unreadable');};
  let out;assert.doesNotThrow(()=>{out=wrapper(v.first);});
  assert.match(out,/^Lifecycle error/);
  v.ctx.LibGameplay.GetPlayerController=()=>v.pc;
  const s=plain(v.state().report());assert.equal(s['adapter-errors'],1);assert.equal(s.halted,false);
 }],
 ['never the player\'s bodies, never anything else; no flinch for the kill or a dead body',src=>{
  const w=world();
  const own=w.makeDummy({notCurrent:true});
  w.ctx.localDamageFeedback=w.feed;
  w.ctx.strangers=[{toString:()=>'[BP_Spectre_Pawn_FT_C_9]',roleRaw:3,get Role(){return 3;},set Role(v){throw new Error('written');}}];
  w.pc.PlayerState.getAvatarPawns=()=>[w.body,own];
  w.run('install-from-spawn',src);
  w.advance(1000);
  assert.equal(own.writes.length,0,'a body of the player\'s, even with a dummy\'s name');assert.deepEqual(w.body.writes,[]);
  assert.equal(plain(w.state().report()).halted,false);
  w.first.bIsDead=true;w.shoot(-1,0,false);
  assert.equal(w.first.broadcasts.length,0,'a dead body gets no flinch');
  w.first.bIsDead=false;w.shoot(-1,0,true);
  assert.equal(w.first.broadcasts.length,0,'the killing hit gets no flinch');
  const s=plain(w.state().report());assert.equal(s.flinch['skipped-dead-flag'],1);assert.equal(s.flinch['skipped-kill'],1);
 }],
 ['installing twice answers already-installed; a switch of words replaces it cleanly; Roles another changed are left',src=>{
  const w=world();
  w.run('install-from-spawn',src);
  assert.deepEqual(w.run('install-from-spawn',src),{ran:true,installed:true,mode:'from-start','already-installed':true});
  const r=w.run('install-at-hit',src);
  assert.equal(r.installed,true);assert.equal(r.replaced.restored,1);assert.equal(w.first.roleRaw,3);
  assert.equal(w.ctx.localDummyLifecycle.onDamage,w.state().wrapper,'one wrapper, not two');
  assert.equal(w.feed.onAnnounce,w.state().consumer);
  w.run('install-from-spawn',src);
  assert.equal(w.first.roleRaw,1);
  w.first.roleRaw=2;
  // A wrapper and a consumer put on top later are left in place by remove.
  const top=function(){return 'on top';},hook=function(){};
  w.ctx.localDummyLifecycle.onDamage=top;w.feed.onAnnounce=hook;
  const out=w.run('remove',src);
  assert.equal(w.ctx.localDummyLifecycle.onDamage,top);assert.equal(w.feed.onAnnounce,hook);assert.equal(out.unwrapped,false);
  assert.equal(out['changed-since'],1);assert.equal(w.first.roleRaw,2,'a Role someone else wrote is left');
  // A body already dead at the install is never given Role 1; one that is not Role 3 is not written.
  const v=world();v.first.bIsDead=true;v.run('install-from-spawn',src);assert.equal(v.first.writes.length,0);assert.equal(plain(v.state().report())['dead-skipped'],1);
  const u=world({firstDummy:{role:2}});u.run('install-from-spawn',src);assert.equal(u.first.writes.length,0);assert.equal(plain(u.state().report())['not-role-3'],1);
 }],
 ['backstop: when the ragdoll never starts, a newer dummy puts the old body back (its removal missed, as measured under Role 1)',src=>{
  const w=world({noRagdoll:true});
  w.run('install',src);
  sixShots(w);
  w.advance(3000);
  assert.equal(w.first.refused,1,'the removal was refused at Role 1');assert.equal(w.first.removed,false);
  assert.equal(w.first.roleRaw,3,'put back late');
  const s=plain(w.state().report());assert.equal(s['restored-late'],1);assert.equal(s['lingering-dead'],1);
  assert.equal(s.bodies[0]['restored-why'],'a newer dummy appeared');
 }],
 ['the range no longer live: the look stops and nothing more is written',src=>{
  const w=world();
  w.run('install-from-spawn',src);
  w.ctx.currentController={};
  w.advance(400);
  const s=plain(w.state().report());assert.equal(s.acting,false);assert.match(s.stopped.reason,/no longer live/);assert.equal(s.halted,false);
  w.makeDummy({notCurrent:true});w.advance(400);
  assert.equal(w.dummies[1].writes.length,0);
 }],
 ['names: labels lower-case or hyphenated, locals lower-case, no forbidden word; replies are JSON',src=>{
  const forbidden=['listeners','method','pos','property','size'];
  const code=src.slice(src.indexOf('(function(){')).split('\n').filter(l=>!l.trim().startsWith('//')).join('\n');
  const labels=new Set();
  for(const m of code.matchAll(/'([A-Za-z-]+)':/g))labels.add(m[1]);
  for(const m of code.matchAll(/[{,]([A-Za-z]+):/g))labels.add(m[1]);
  for(const m of code.matchAll(/state\[(?:'|")([^'"]+)/g))labels.add(m[1]);
  for(const label of labels){assert.match(label,/^[a-z0-9-]+$/,'label '+label);assert.ok(!forbidden.includes(label),'label '+label);}
  const locals=new Set();
  for(const m of code.matchAll(/\b(?:const|let|var)\s+(?:\[([^\]]+)\]|([A-Za-z_$][\w$]*))/g))for(const n of (m[1]||m[2]).split(','))locals.add(n.trim().split('=')[0]);
  for(const m of code.matchAll(/function\s*\(([^)]*)\)/g))for(const n of m[1].split(','))if(n.trim())locals.add(n.trim());
  for(const name of locals){assert.match(name,/^[a-z]+$/,'local '+name);assert.ok(!forbidden.includes(name),'local '+name);}
  assert.ok(!/\.size\b|\.listeners\b/.test(code));
  const w=world();w.run('install',src);sixShots(w);w.advance(3000);
  const walk=o=>{if(Array.isArray(o)){o.forEach(walk);return;}if(o&&typeof o==='object')for(const k of Object.keys(o)){assert.match(k,/^[a-z0-9-]+$/,k);walk(o[k]);}};
  walk(w.run('report',src));
 }]
];
for(const [name,check] of checks)test(name,()=>check(SOURCE));

test('the setup step is the candidate from its first code line on, and with no word it installs the default (Role 1 from the first hit)',{skip:!fs.existsSync(STEP)&&'no step file'},()=>{
 const step=fs.readFileSync(STEP,'utf8');
 const real=fs.readFileSync(path.join(root,'mod/candidate/enemy-presentation.js'),'utf8');
 const code=t=>t.slice(t.indexOf('(function(){'));
 assert.ok(step.indexOf('(function(){')>0,'the step has a header of its own');
 assert.equal(code(step),code(real));
 // The bridge reads at most 65,535 bytes of a step file (tools/LocalRangeBridge.cpp, lifeRunStep).
 assert.ok(Buffer.byteLength(step)<65535);
 const w=world({firstDummy:{draw:true}});
 assert.equal(w.run('',KILLFEED).installed,true);
 const reply=vm.runInContext(step,w.ctx);
 assert.ok(reply.startsWith('{"ran":true,'),'the setup list\'s success condition, first in the reply');
 const r=JSON.parse(reply);
 assert.deepEqual([r.installed,r.mode,r.version,r.chained,r.attached,r['death-call-attached'],r.writes],[true,'at-hit',2,true,true,true,0]);
 w.advance(1100);assert.equal(w.first.roleRaw,3,'no Role 1 before a hit');
 for(let i=0;i<3;i++){w.shoot(SIX[i][0],SIX[i][1],false);w.advance(900);}
 assert.equal(w.first.roleRaw,1);assert.equal(flinches(w.first).length,3);
 // What the leave handler does with it (mod/restore-local-navigation.js once the patch is applied): dispose and clear.
 w.ctx.localEnemyPresentation.dispose();w.ctx.localEnemyPresentation=null;
 assert.equal(w.first.roleRaw,3);assert.equal(w.timers.size,0);
 assert.deepEqual(w.run('report'),{ran:true,installed:false});
 // A second range entry runs the step again on a fresh range: installed anew, nothing replaced.
 const v=world();v.run('',KILLFEED);
 const again=JSON.parse(vm.runInContext(step,v.ctx));assert.equal(again.installed,true);assert.equal(again.replaced,null);assert.equal(again['already-installed'],undefined);
});

// Each break must be caught by at least one check.
const breaks=[
 // The adoption (the default arrangement, the success field, never failing the setup).
 ['the default word gives Role 1 from the spawn',"const modes={'install':'at-hit',","const modes={'install':'from-start',"],
 ['install-at-hit no longer a word',"'install-at-hit':'at-hit',",''],
 ['install-from-spawn gives the default',"'install-from-spawn':'from-start'","'install-from-spawn':'at-hit'"],
 ['no ran field','JSON.stringify(Object.assign({ran:true},v))','JSON.stringify(Object.assign({},v))'],
 ['the ran field last','JSON.stringify(Object.assign({ran:true},v))','JSON.stringify(Object.assign({},v,{ran:true}))'],
 ['the fallback reply without installed',"try{return JSON.stringify({ran:true,installed:!!v&&v.installed===true,error:'reply not serializable'});}catch(x){","try{throw e;}catch(x){"],
 ['an error of its own thrown out of the step',"return say({installed:false,reason:'the step threw: '+text(e),undone});",'throw e;'],
 ['an error after the hooks leaves them attached',"undone=partial.dispose('the step threw');",'undone=null;'],
 ['partial never set',' partial=state;\n',''],
 ['the word left after a throw',"try{global.scriptStageWord='';}catch(x){}",''],
 ['the version not changed','const version=2;','const version=1;'],
 ['a refused wrapper reported as installed',"if(life.onDamage!==wrapper)return refuse('the death call did not take the wrapper');",''],
 ['no Role 1 at the hit',"if(state.acting&&!bodies.has(pawn))row.role=give(pawn,'at a hit, before its flinch');",''],
 ['a refused hook answered by a throw',"try{feed.onAnnounce=consumer;}catch(e){try{life.onDamage=original;}catch(x){}return refuse('the consumer hook cannot be set: '+text(e));}",'feed.onAnnounce=consumer;'],
 ['the word not cleared',"global.scriptStageWord='';\n const version",'\n const version'],
 ['no Aux',"if(typeof GWorld==='undefined')return 'Aux';",''],
 ['no put-back at the ragdoll','if(physics===true){','if(physics===false){'],
 ['the put-back writes nothing',"p.Role=entry['role-before'];",''],
 ['the look gives dead bodies Role 1','if(deadnow(p)){if(!deadseen.has(p))','if(false){if(!deadseen.has(p))'],
 ['the player\'s bodies not excluded',"if(ownbody(p)){state['own-body-skipped']++;return 'own body';}",''],
 ['remove leaves the Roles','Object.assign(out,putbackall(reason));',''],
 ['unconditional unwrap','if(life.onDamage===wrapper){life.onDamage=original;','{life.onDamage=original;'],
 ['unconditional unhook','if(feed.onAnnounce===consumer){feed.onAnnounce=earlier;','{feed.onAnnounce=earlier;'],
 ['the earlier consumer not called','if(earlier){try{earlier(','if(false){try{earlier('],
 ['a halt leaves the Roles',"putbackall('halted');",''],
 ['the look throws out of the timer',"}catch(e){halt('look',e);}","}catch(e){throw e;}"],
 ['the timer unguarded and the look throwing',[['try{timer=setInterval(()=>{try{tick();}catch(e){}},tickms);}','try{timer=setInterval(()=>{tick();},tickms);}'],["}catch(e){halt('look',e);}",'}catch(e){throw e;}']]],
 ['a flinch for the kill',"if(row.kill){skip(row,'kill');return;}",''],
 ['no look after the install','if(state.ticks%scanevery===0)scan(false);',''],
 ['at-hit writes at the install',"if(mode!=='from-start')return;",''],
 ['the death call skipped once halted','try{result=original.apply(this,arguments);}',"try{result=state.halted?'Inactive':original.apply(this,arguments);}"],
 ['any Role overwritten','if(before!==today){','if(false){'],
 ['the adapter\'s error thrown on',"catch(e){state['adapter-errors']++;fail('the adapter',e);result='Lifecycle error: '+text(e);}","catch(e){state['adapter-errors']++;throw e;}"],
 ['no already-installed answer',"return say({installed:true,mode,'already-installed':true});",'{}'],
 ['the dying body never marked','const dying=(p,at)=>{const e=bodies.get(p);if(e&&e.phase===\'living\')','const dying=(p,at)=>{const e=bodies.get(p);if(false)'],
 ['the late backstop missing',"if(e.phase==='dying'&&putback(q,e,'a newer dummy appeared')==='restored')","if(false)"]
];
test('every break is caught by at least one check',()=>{
 assert.ok(breaks.length>=24);
 const missed=[];
 for(const [name,from,to] of breaks){
  let broken=SOURCE;
  for(const [a,b] of Array.isArray(from)?from:[[from,to]]){assert.ok(broken.includes(a),'the break applies: '+name);broken=broken.replace(a,b);}
  let caught=0;
  for(const [,check] of checks){try{check(broken);}catch(e){caught++;}}
  if(!caught)missed.push(name);
 }
 assert.deepEqual(missed,[]);
});
