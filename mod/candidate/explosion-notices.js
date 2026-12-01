// CANDIDATE, for an unattended test session only, until the range setup takes it as a step
// (tools/pending/allnight/grenade/explosion-notices-setup.patch). Unmeasured in the game.
//
// STAND-INS for two notices the dedicated server gave every client when an ability
// projectile exploded (decided by the lead, 2026-11-30; measured gap in run grenade1,
// tools/pending/allnight/grenade/note.md section 8):
//  (a) the client explosion notice: the projectile's own Client_OnExploded
//      (shipping-bundle.js 67786-67791, splinter child 68490-68493) is called once per
//      explosion. Measured in grenade1: the game never calls it here (0 of 24 children).
//      The game's routine decides what it spawns (ExplosionSystem) and what it hides.
//  (b) the explosion cue: the projectile's OWN ExplosionGameplayCueTag (67891, no reader
//      left in the client) is executed once per explosion through the game's own script
//      parameters built in the pattern of the sibling projectile JS_Scout_Flash_Projectile
//      (5364-5365), at the place of the explosion, and DELIVERED as the server delivered a
//      cue to a client: the ability system's own reflected multicast
//      OnInvokeGameplayCueExecuted_WithParams(tag, prediction key, parameters) (NetMulticast,
//      logs/native-symbols.tsv; its thunk image+0x24fd2f0 calls the implementation through
//      the component's table slot 0x520 with (tag, key, parameters), READ), with an empty
//      prediction key. Not ExecuteGameplayCueUsingAbilitySystem: in standalone that ends at
//      the absent replication-proxy RPC (tools/LocalShotPresentation.h 52; run grenade2:
//      16 executed, nothing drawn). Field by field:
//        NormalizedMagnitude 0, RawMagnitude 0             sibling
//        EffectContext asc.MakeEffectContext()             sibling
//        MatchedTagName new FGameplayTag()                 sibling
//        OriginalTag = the projectile's tag                sibling (its own tag field)
//        AggregatedSource/TargetTags empty containers      sibling
//        Location, Normal = the hit's Location, Normal     sibling (HitResult.Location/.Normal)
//        Instigator, EffectCauser = asc.AvatarActor        sibling
//        SourceObject null, PhysicalMaterial null, 0, 0,
//        TargetAttachComponent null, false                 sibling
//        asc = the projectile's own ability system         sibling (this.AbilitySystem, which its
//              (K2_GetAbilitySystemComponent)              K2_GetAbilitySystemComponent returns, 5368)
//        delivery: multicast on that same asc, empty key   INFERRED (the stock multicast's place
//                                                          and argument order; the slot-0x520 call)
//      CHOSEN (INFERRED), because the routine cannot be called without them:
//        asc, when the projectile answers none: its spawned-actor data's source ability
//              system (the one the explosion actors and the splinter children are given,
//              68660-68670);
//        Location, when the hit is all zero (no place, no normal): the projectile's own
//              location, as the game's own code treats such a hit (68165-68167).
// Nothing of ours is played: no effect, sound, timing or size. The cue's notify and the
// projectile's routine do it all.
// Stand-down, per class and per notice: (a) when the game is seen calling Client_OnExploded
// itself on a projectile of that class; (b) when the game is seen delivering that class's
// explosion tag itself through the multicast from script. Native calls into a Blueprint class's
// routine are not seen by a script wrapper (FIRST-PRINCIPLES.md 464).
// Words (global.scriptStageWord): install (default), report, remove. Every reply begins
// with "ran":true, so a failure never stops the range setup; the reason is in the reply.
// Nothing it does may throw into the game: every listener, timer and wrapper is guarded.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=v=>{try{return JSON.stringify(Object.assign({ran:true},v));}catch(e){return '{"ran":true,"error":"reply"}';}};
 const word=String(global.scriptStageWord||'install');
 try{
  const current=global.localExplosionNotices;
  if(word==='report')return say(current&&current.report?{installed:true,report:current.report()}:{installed:false,why:'not installed'});
  if(word==='remove'){if(current&&current.dispose)current.dispose();global.localExplosionNotices=null;return say({removed:!!current});}
  if(word!=='install')return say({installed:false,why:'unknown word'});
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)return say({installed:false,why:'original standalone range required'});
  if(typeof AAbilityProjectile==='undefined'||typeof JS_BaseProjectile==='undefined'||typeof LibAbilitySystem==='undefined')return say({installed:false,why:'original classes unavailable'});
  if(typeof JS_BaseProjectile.prototype.Client_OnExploded!=='function'||typeof LibAbilitySystem.MakeGameplayCueParameters!=='function')return say({installed:false,why:'original routines unavailable'});
  if(current&&current.dispose)current.dispose();
  global.localExplosionNotices=build(pc);
  return say({installed:true});
 }catch(e){return say({installed:false,why:String(e).slice(0,160)});}

 function build(pc){
  const state={active:true,classes:{},errors:[],seen:0};
  const fail=(cls,e)=>{try{if(cls){counts(cls).errors++;}if(state.errors.length<20)state.errors.push(String(e).slice(0,160));}catch(x){}};
  const counts=cls=>state.classes[cls]||(state.classes[cls]={called:0,'cue-run':0,'cue-delivered':0,'no-tag':0,already:0,'stood-down':{notice:false,cue:false},errors:0});
  const short=o=>{try{const m=/^\[([A-Za-z0-9_]+?)(_\d+)? -/.exec(String(o));return m?m[1]:'?';}catch(e){return '?';}};
  const tagName=t=>{try{const s=JSON.stringify(t),m=/"([A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+)"/.exec(s||'');return m?m[1]:null;}catch(e){return null;}};
  const bindings=new Map(),calledByGame=new WeakSet(),recentTags=new Map();
  let inOurs=false;
  const wrapped=[];
  const wrap=(holder,key,onCall)=>{
   const original=holder[key],own=Object.prototype.hasOwnProperty.call(holder,key);
   const descriptor=own?Object.getOwnPropertyDescriptor(holder,key):null;
   const rec={holder,key,original,own,descriptor,on:true};
   rec.wrapper=function(){if(rec.on&&!inOurs){try{onCall(this,arguments);}catch(e){}}return original.apply(this,arguments);};
   Object.defineProperty(holder,key,{value:rec.wrapper,writable:true,configurable:true,enumerable:descriptor?descriptor.enumerable:false});
   wrapped.push(rec);
  };
  // The game calling the routine itself.
  wrap(JS_BaseProjectile.prototype,'Client_OnExploded',self=>{
   if(!bindings.has(self))return;
   calledByGame.add(self);const c=counts(short(self));c.already++;c['stood-down'].notice=true;
  });
  // The game executing an explosion tag itself (within a second of that class's explosion).
  let cueWatch='none';
  try{if(typeof UAbilitySystemComponent!=='undefined'&&UAbilitySystemComponent.prototype&&typeof UAbilitySystemComponent.prototype.OnInvokeGameplayCueExecuted_WithParams==='function'){cueWatch='multicast';
  wrap(UAbilitySystemComponent.prototype,'OnInvokeGameplayCueExecuted_WithParams',(self,args)=>{
   const name=tagName(args[0]);if(!name||!recentTags.has(name))return;
   const r=recentTags.get(name);if(Date.now()-r.at>1000)return;
   const c=counts(r.cls);c.already++;c['stood-down'].cue=true;
  });}}catch(e){cueWatch='could not wrap';}
  const vec=v=>FVector.makeVector(Number(v.X)||0,Number(v.Y)||0,Number(v.Z)||0);
  const notices=(p,cls,hit)=>{
   const c=counts(cls);
   // (a) the client explosion notice
   try{
    if(!c['stood-down'].notice&&!calledByGame.has(p)&&!UJavascriptLibrary.IsPendingKill(p)){
     inOurs=true;try{p.Client_OnExploded();c.called++;}finally{inOurs=false;}
    }
   }catch(e){fail(cls,e);}
   // (b) the explosion cue, the projectile's own tag
   try{
    if(!hit.tagName){c['no-tag']++;return;}
    if(c['stood-down'].cue)return;
    let asc=null;
    try{asc=p.K2_GetAbilitySystemComponent();}catch(e){}
    if(!asc){try{const d=p.GetSpawnedActorData();asc=d?d.GetSourceAbilitySystem():null;}catch(e){}}
    if(!asc)throw Error('no ability system for '+cls);
    const avatar=asc.AvatarActor;
    const params=LibAbilitySystem.MakeGameplayCueParameters(0,0,asc.MakeEffectContext(),new FGameplayTag(),hit.tag,new FGameplayTagContainer(),new FGameplayTagContainer(),hit.location,hit.normal,avatar,avatar,null,null,0,0,null,false);
    c['cue-run']++;
    if(typeof FPredictionKey!=='function')throw Error('prediction key struct unavailable');
    if(typeof asc.OnInvokeGameplayCueExecuted_WithParams!=='function')throw Error('cue multicast not reachable on '+short(asc));
    inOurs=true;try{asc.OnInvokeGameplayCueExecuted_WithParams(hit.tag,new FPredictionKey(),params);c['cue-delivered']++;}finally{inOurs=false;}
   }catch(e){fail(cls,e);}
  };
  const bind=p=>{
   if(bindings.has(p))return;
   const cls=short(p);let done=false;
   const exploded=h=>{try{
    if(done||!state.active)return;done=true;
    // Copied at once: the hit is the game's borrowed struct.
    const tag=p.ExplosionGameplayCueTag,name=tagName(tag);
    let location=null,normal=null;
    try{location=vec(h.Location);normal=vec(h.Normal);}catch(e){}
    const zero=!location||(!location.X&&!location.Y&&!location.Z&&(!normal||(!normal.X&&!normal.Y&&!normal.Z)));
    if(zero){try{location=p.K2_GetActorLocation();}catch(e){}normal=normal||FVector.makeVector(0,0,0);}
    if(name)recentTags.set(name,{cls,at:Date.now()});
    setTimeout(()=>{try{if(state.active)notices(p,cls,{tag,tagName:name,location,normal});}catch(e){fail(cls,e);}},0);
   }catch(e){fail(cls,e);}};
   const destroyed=()=>{try{bindings.delete(p);}catch(e){}};
   try{p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);bindings.set(p,{exploded,destroyed});state.seen++;}catch(e){fail(cls,e);}
  };
  const timer=setInterval(()=>{try{
   if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc)return;
   for(const p of Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AAbilityProjectile).OutActors)){
    if(bindings.has(p))continue;
    let exploded=true;try{exploded=!!p.bExploded;}catch(e){}
    if(!exploded)bind(p);
   }
  }catch(e){fail(null,e);}},50);
  state.report=()=>({active:state.active,'cue-watch':cueWatch,seen:state.seen,listening:bindings.size,classes:JSON.parse(JSON.stringify(state.classes)),errors:state.errors.slice()});
  state.dispose=()=>{
   state.active=false;try{clearInterval(timer);}catch(e){}
   for(const [p,b] of bindings){try{if(!UJavascriptLibrary.IsPendingKill(p)){p.OnProjectileExploded.Remove(b.exploded);p.OnDestroyed.Remove(b.destroyed);}}catch(e){}}
   bindings.clear();
   for(const r of wrapped.reverse()){
    r.on=false;
    try{if(r.holder[r.key]===r.wrapper){if(r.own)Object.defineProperty(r.holder,r.key,r.descriptor);else delete r.holder[r.key];}}catch(e){}
   }
  };
  return state;
 }
})();
