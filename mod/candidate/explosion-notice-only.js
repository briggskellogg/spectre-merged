// CANDIDATE, NOTICE ONLY, for an unattended test session only, until the range setup takes it as a step
// (tools/pending/allnight/grenade/explosion-notice-only-setup.patch makes mod/restore-local-explosion-notice-only.js
// step 37 of v65). Offline test: tools/test-explosion-notice-only.cjs.
//
// It is part (a) of mod/candidate/explosion-notices.js, the same code, with part (b), the explosion cue, taken out:
// the cue cannot be delivered from script (run grenade3, tools/pending/allnight/grenade/note.md section 13; how it
// could be delivered at all is section 14). Part (a) alone was proven inside the two-notice step in runs grenade2 and
// grenade3 (note sections 11 and 13: all 24 sub-grenades got the notice once and were hidden at 250 ms; damage, kit
// lines and gate lines as in the control grenade2c).
//
// STAND-IN for one notice the dedicated server gave every client when an ability projectile exploded (decided by the
// lead, 2026-11-30; measured gap in run grenade1, note section 8): the client explosion notice. The projectile's own
// Client_OnExploded (shipping-bundle.js 67786-67791, splinter child 68490-68493) is called once per explosion.
// Measured in grenade1: the game never calls it here (0 of 24 children). The game's routine decides what it spawns
// (ExplosionSystem) and what it hides. Game's own: the projectile's explosion delegate that tells us when, and the
// routine that does everything. Stand-in: the call, i.e. the server's message, once per explosion, on the next tick.
// Nothing of ours is played: no effect, sound, timing or size. No cue is requested or delivered.
// Stand-down, per class: when the game is seen calling Client_OnExploded itself on a projectile of that class. Native
// calls into a Blueprint class's routine are not seen by a script wrapper (FIRST-PRINCIPLES.md 464).
// It refuses to install beside the two-notice candidate (global.localExplosionNotices), so that no projectile gets
// the notice from both.
// Words (global.scriptStageWord): install (default), report, remove. Every reply begins with "ran":true, so a failure
// never stops the range setup; the reason is in the reply.
// Nothing it does may throw into the game: every listener, timer and wrapper is guarded.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=v=>{try{return JSON.stringify(Object.assign({ran:true},v));}catch(e){return '{"ran":true,"error":"reply"}';}};
 const word=String(global.scriptStageWord||'install');
 try{
  const current=global.localExplosionNoticeOnly;
  if(word==='report')return say(current&&current.report?{installed:true,report:current.report()}:{installed:false,why:'not installed'});
  if(word==='remove'){if(current&&current.dispose)current.dispose();global.localExplosionNoticeOnly=null;return say({removed:!!current});}
  if(word!=='install')return say({installed:false,why:'unknown word'});
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)return say({installed:false,why:'original standalone range required'});
  if(typeof AAbilityProjectile==='undefined'||typeof JS_BaseProjectile==='undefined')return say({installed:false,why:'original classes unavailable'});
  if(typeof JS_BaseProjectile.prototype.Client_OnExploded!=='function')return say({installed:false,why:'original routine unavailable'});
  if(global.localExplosionNotices)return say({installed:false,why:'the two-notice candidate is installed'});
  if(current&&current.dispose)current.dispose();
  global.localExplosionNoticeOnly=build(pc);
  return say({installed:true});
 }catch(e){return say({installed:false,why:String(e).slice(0,160)});}

 function build(pc){
  const state={active:true,classes:{},errors:[],seen:0};
  const counts=cls=>state.classes[cls]||(state.classes[cls]={called:0,already:0,'stood-down':false,errors:0});
  const fail=(cls,e)=>{try{if(cls){counts(cls).errors++;}if(state.errors.length<20)state.errors.push(String(e).slice(0,160));}catch(x){}};
  const short=o=>{try{const m=/^\[([A-Za-z0-9_]+?)(_\d+)? -/.exec(String(o));return m?m[1]:'?';}catch(e){return '?';}};
  const bindings=new Map(),calledByGame=new WeakSet();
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
   calledByGame.add(self);const c=counts(short(self));c.already++;c['stood-down']=true;
  });
  // The client explosion notice, once per explosion.
  const notice=(p,cls)=>{
   const c=counts(cls);
   try{
    if(!c['stood-down']&&!calledByGame.has(p)&&!UJavascriptLibrary.IsPendingKill(p)){
     inOurs=true;try{p.Client_OnExploded();c.called++;}finally{inOurs=false;}
    }
   }catch(e){fail(cls,e);}
  };
  const bind=p=>{
   if(bindings.has(p))return;
   const cls=short(p);let done=false;
   // Nothing is read from the hit: the game's routine takes what it needs from the projectile.
   const exploded=()=>{try{
    if(done||!state.active)return;done=true;
    setTimeout(()=>{try{if(state.active)notice(p,cls);}catch(e){fail(cls,e);}},0);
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
  state.report=()=>({active:state.active,seen:state.seen,listening:bindings.size,classes:JSON.parse(JSON.stringify(state.classes)),errors:state.errors.slice()});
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
