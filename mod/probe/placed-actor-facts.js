// PROBE, for an unattended test session only. Not part of any build and not a step of
// the range setup. It only reads: it starts nothing, presses nothing, writes nothing to
// disk, settings or key bindings. Written 2026-12-10, offline; it has never run in the
// game. The reading behind it: tools/pending/abilities/placed-actors.md.
//
// One snapshot per send (any word; the word is taken so that no later step reads it):
// for each actor of the two placed classes whose machines never start in the owner's
// build, Glare Burst's drone (JS_Recon_ChargeFlash, 30365) and Arc Sentry's sentry
// (JS_WatcherSentryActor, 36801), listed by their native base ASpectreStatefulActor and
// told by instanceof (as mod/restore-local-actor-state-machines.js lists them), at most
// 6 per class:
//   name        the actor's own text (cut to 72 characters)
//   role        actor.Role (3 is the authority's copy), or null when it is not a number
//   begun       LibSpectre.HasActorBegunPlay(actor), or null when that test is absent
//   running     ActorSM.IsActive(); state: ActorSM.GetCurrentStateName()
//   life        GetLifeSpan() (the drone's FlyingOff and ShuttingDown set one, 30324, 30333)
//   at          K2_GetActorLocation(), whole cm
//   marked      whether global.localActorMachinesStarted holds it (a start was called by
//               mod/restore-local-actor-state-machines.js or mod/candidate/placed-actor-machines.js)
//   values      the actor's own timing UPROPERTYs (a Blueprint may set them): drone
//               ChargeUpTime, FlyOffTime, ShutDownTime, ForwardOffset (30371-30374);
//               sentry DeployDuration, ShutdownDuration (36825, 36829)
//   sentry only pivot-yaw (RotationPivot world yaw, 0.1 degree: the sweep turns it, 36679),
//               scan-collision (VisionOverlapBoxComponent, off in begin-play, 36859), health
// Also: net mode, the game's global._IS_CLIENT, and whether each class was found.
// The reply is kept under 8,191 bytes: actors are dropped from the end, and 'cut' says so.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 global.scriptStageWord=undefined;
 const MAX_PER=6,REPLY_BYTES=8000;
 const bytesOf=t=>{let n=0;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);if(c<128)n+=1;else if(c<2048)n+=2;else if(c>=0xD800&&c<0xDC00){n+=4;i++;}else n+=3;}return n;};
 const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return 'unreadable';}};
 const num=v=>typeof v==='number'&&isFinite(v)?Math.round(v*100)/100:null;
 const spelled=s=>s.split('|').join('');
 const kinds=[
  {key:'glare-burst',cls:'JS_Recon_|Charge|Flash',values:['ChargeUpTime','FlyOffTime','ShutDownTime','ForwardOffset']},
  {key:'arc-sentry',cls:'JS_Watcher|Sentry|Actor',values:['DeployDuration','ShutdownDuration']}];
 const out={probe:'placed-actor-facts',version:1,'net-mode':read(()=>LibJavascript.GetNetMode(GWorld)),
  'is-client':read(()=>typeof global._IS_CLIENT==='boolean'?global._IS_CLIENT:null),classes:{},actors:[],errors:[]};
 const base=typeof ASpectreStatefulActor!=='undefined'?ASpectreStatefulActor:null;
 let marked=null;try{marked=global.localActorMachinesStarted;}catch(e){}
 for(const k of kinds){let c=null;try{c=global[spelled(k.cls)];}catch(e){}k.found=typeof c==='function'?c:null;out.classes[k.key]=k.found?'found':'missing';}
 let actors=[];
 if(!base)out.errors.push('list base missing');
 else{try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,base).OutActors);}catch(e){out.errors.push('list: '+String(e).slice(0,120));}}
 for(const k of kinds){
  if(!k.found)continue;
  let n=0;
  for(const a of actors){
   let mine=false;try{mine=a instanceof k.found;}catch(e){}
   if(!mine)continue;
   if(++n>MAX_PER){out[k.key+'-more']=(out[k.key+'-more']||0)+1;continue;}
   const sm=read(()=>a.ActorSM);
   const machine=sm&&sm!=='unreadable'?sm:null;
   const role=read(()=>a.Role);
   const where=read(()=>a.K2_GetActorLocation());
   const fact={key:k.key,name:String(read(()=>String(a))).slice(0,72),role:typeof role==='number'?role:null,
    begun:read(()=>typeof LibSpectre!=='undefined'&&typeof LibSpectre.HasActorBegunPlay==='function'?!!LibSpectre.HasActorBegunPlay(a):null),
    machine:!!machine,running:machine?read(()=>!!machine.IsActive()):null,state:machine?read(()=>String(machine.GetCurrentStateName())):null,
    life:num(read(()=>a.GetLifeSpan())),
    at:where&&where!=='unreadable'?[Math.round(where.X),Math.round(where.Y),Math.round(where.Z)]:null,
    marked:read(()=>marked&&typeof marked.has==='function'?!!marked.has(a):null),values:{}};
   for(const v of k.values)fact.values[v]=num(read(()=>a[v]));
   if(k.key==='arc-sentry'){
    fact['pivot-yaw']=num(read(()=>Math.round(a.RotationPivot.K2_GetComponentRotation().Yaw*10)/10));
    const sc=read(()=>a.VisionOverlapBoxComponent.GetCollisionEnabled());fact['scan-collision']=typeof sc==='number'?sc:null;
    fact.health=num(read(()=>a.HealthComponent.GetCurrentHealth()));
   }
   out.actors.push(fact);
  }
 }
 let t=JSON.stringify(out);
 while(bytesOf(t)>REPLY_BYTES&&out.actors.length){out.actors.pop();out.cut=true;t=JSON.stringify(out);}
 return t;
})();
