// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
//
// What it stands in for. JS_BaseProjectile.Client_OnExploded (shipping-bundle.js
// 67786-67791) is the client's half of a projectile's explosion: it spawns the
// projectile's ExplosionSystem (the visible burst), and the splinter child's
// override (68490-68493) also hides the child's mesh. On a client of the
// dedicated server it was started by the server's notice that the projectile
// had exploded (INFERRED from its name and from the script never calling it).
// In this standalone range the census of run sounds1 saw no effect spawned for
// any of five exploding grenades (tools/pending/presentation/census-sounds1.md
// 294-298), and the pictures of run nbase1 show exploded splinters still drawn
// (tools/pending/allnight/grenade/note.md). Whether the routine is never
// called, or is called with an empty ExplosionSystem, is measured by
// mod/probe/grenade-effects.js; this candidate is for the case "never called".
//
// What it does. Every 50 ms it looks for new ability projectiles (as
// mod/restore-local-explosion-actors.js does; the bridge hands over only three
// classes) and listens to each one's OnProjectileExploded. When that event comes
// and the game has not itself called Client_OnExploded for that projectile, it
// calls the projectile's own Client_OnExploded once, on the next tick. The
// game's own routine does all the rest (which system, where, the mesh).
// It stands down for the rest of the session, calling nothing more, the first
// time the game calls Client_OnExploded itself on a projectile it watches
// (then the routine is not lost and this candidate would double it).
// Counted: seen, exploded, called, already (the game called it), errors.
// dispose() takes the counter and the listeners away.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw new Error('Original standalone range required');
 const previous=global.localExplosionNotify;
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 if(typeof AAbilityProjectile==='undefined'||typeof JS_BaseProjectile==='undefined')throw Error('Original projectile classes unavailable');
 const holder=JS_BaseProjectile.prototype,original=holder.Client_OnExploded;
 if(typeof original!=='function')throw Error('Client explosion routine unavailable');
 const state=global.localExplosionNotify={active:true,'stood-down':false,seen:0,exploded:0,called:0,already:0,errors:[]};
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const calledByGame=new WeakSet(),ours=new WeakSet(),bindings=new Map();
 let inOurs=false;
 const wrapper=function(){
  try{if(state.active&&!inOurs&&bindings.has(this)){calledByGame.add(this);if(!ours.has(this)){state.already++;state['stood-down']=true;}}}catch(e){}
  return original.apply(this,arguments);
 };
 const own=Object.prototype.hasOwnProperty.call(holder,'Client_OnExploded');
 const descriptor=own?Object.getOwnPropertyDescriptor(holder,'Client_OnExploded'):null;
 Object.defineProperty(holder,'Client_OnExploded',{value:wrapper,writable:true,configurable:true,enumerable:descriptor?descriptor.enumerable:false});
 const bind=p=>{
  if(bindings.has(p))return;
  let done=false;
  const exploded=()=>{if(done||!state.active)return;done=true;state.exploded++;
   setTimeout(()=>{try{
    if(!state.active||state['stood-down']||calledByGame.has(p)||UJavascriptLibrary.IsPendingKill(p))return;
    ours.add(p);inOurs=true;
    try{p.Client_OnExploded();state.called++;}finally{inOurs=false;}
   }catch(e){fail(e);}},0);
  };
  const destroyed=()=>{bindings.delete(p);};
  try{p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);bindings.set(p,{exploded,destroyed});state.seen++;}catch(e){fail(e);}
 };
 const timer=setInterval(()=>{try{
  if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc)return;
  for(const p of Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AAbilityProjectile).OutActors)){
   let exploded=false;try{exploded=!!p.bExploded;}catch(e){}
   if(!exploded)bind(p);
  }
 }catch(e){fail(e);}},50);
 state.report=()=>JSON.stringify({active:state.active,'stood-down':state['stood-down'],seen:state.seen,exploded:state.exploded,called:state.called,already:state.already,listening:bindings.size,errors:state.errors.slice()});
 state.dispose=()=>{
  state.active=false;clearInterval(timer);
  for(const [p,b] of bindings){try{if(!UJavascriptLibrary.IsPendingKill(p)){p.OnProjectileExploded.Remove(b.exploded);p.OnDestroyed.Remove(b.destroyed);}}catch(e){}}
  bindings.clear();
  try{if(holder.Client_OnExploded===wrapper){if(own)Object.defineProperty(holder,'Client_OnExploded',descriptor);else delete holder.Client_OnExploded;}}catch(e){fail(e);}
 };
 return JSON.stringify({installed:true});
})();
