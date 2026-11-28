// CANDIDATE, for one unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
//
// What is missing. When an ability projectile explodes, the game calls
// JS_BaseProjectile.SpawnExplosionActor(SpawnTransform). In this client the body
// of that function is stripped to an assert (shipping-bundle.js 67805-67811):
//     SpawnExplosionActor(SpawnTransform) { if (this.ExplosionActorClass) { { assert(false); } } }
// It was the dedicated server's piece for every projectile whose class names an
// ExplosionActorClass. mod/restore-local-grenades.js stands in for it for three
// classes (GAP_AreaControl_VisionBlocker_C, GAP_AreaControl_Secondary_C,
// GAP_Soldier_Splinter_C), each checked against its own effect class. This
// candidate is the same stand-in for every OTHER projectile class.
//
// The game's own, untouched: the projectile (the ability spawns it, native code
// flies it), its explosion event OnProjectileExploded with the hit, the effect
// actor class the projectile's Blueprint names (ExplosionActorClass), the
// set-by-caller values it names (ExplosionActorOverrideValues), the original
// spawn function LibSpectre.SpectreSpawnActor, and everything the spawned actor
// then does (overlap, damage, healing, lifetime, visuals).
// The stand-in: the one spawn call the server made, and (see "How it learns of
// a projectile") the way this script finds projectiles.
//
// What the bundle shows about the stripped function, and what it does not:
//  - Its only parameter is an FTransform and it returns nothing (67842-67847 and
//    the class description at 67913). No script calls it (one definition, no call
//    site in the bundle), so the caller is native and computes the transform. The
//    native caller was not examined.
//  - Two authored switches sit next to it, with the authors' comments (67913):
//    bSpawnExplosionActorWithoutRotation "By default, the projectile's rotation
//    will be used for spawning the explosion actor." and
//    bSpawnExplosionActorWithMeshRotation "If true, the projectile's mesh's
//    rotation will be used for spawning the explosion actor."
//  - Whether the stripped body did anything besides the spawn (set a field on the
//    actor, set its team, call something on it afterwards) CANNOT be told from the
//    bundle: the body is gone. Other, intact spawn sites do such things for their
//    own actor classes (31561-31565 sets TeamComponent.TeamNum and calls
//    NetMulticast_OnSetTeam on one class), so it is possible. Nothing of the kind
//    is done here.
//
// Taken from mod/restore-local-grenades.js without change (measured there for
// three classes; logs/acid-grenade-events-v42a.txt, logs/pinnacle-splinter-v47a.txt):
//  - the explosion is learned from the projectile's own OnProjectileExploded;
//  - location = the hit's Location; rotation = identity when
//    bSpawnExplosionActorWithoutRotation is set, otherwise the projectile's
//    rotation;
//  - the ten arguments of the spawn call: the projectile, its ExplosionActorClass,
//    the transform, the source ability system, the local team number, the
//    projectile's ExplosionActorOverrideValues, the projectile, its owner, its
//    instigator, the source item. What the seventh argument means is not known
//    (the three intact calls in the bundle pass different things there: 23755,
//    31561, 68670); the grenade factory passes the projectile and so does this;
//  - the checks at the explosion (the projectile says it exploded; its source
//    data names the local player state, an item and an ability system) and the
//    one-spawn-per-projectile guard.
// Different from the grenade factory, on purpose:
//  - no per-class check of the effect class: that is the point of the candidate;
//  - a projectile with bSpawnExplosionActorWithMeshRotation is NOT served (which
//    component "the projectile's mesh" is has not been read anywhere); counted;
//  - a hit without an impact normal is accepted (a timed explosion in the air:
//    logs/pinnacle-flash-v47a.txt shows the event then carries a location and a
//    zero normal) and counted as airburst; the grenade factory refuses those;
//  - a projectile that had already exploded when first seen is not served (there
//    is no hit to take the place from); counted.
//
// How it learns of a projectile. The bridge tells the grenade factory about a
// new projectile from native BeginPlay, but only for the three class names
// (tools/LocalRangeBridge.cpp line 338). For this session-only candidate the
// script looks for projectiles itself, every 50 ms for at most 90 s after
// install (watch(seconds) starts another bounded period). bind(projectile) has
// the grenade factory's signature, so a bridge that passes other classes could
// call it instead and the timer would not be needed.
//
// Counters (report()): seen, bound, exploded, spawned, handled (left to the
// grenade factory), classless (no ExplosionActorClass), foreign (not the local
// player's, or not role 3), late, meshrotation, airburst, mismatch, noactor,
// errors. dispose() removes every listener and the timer.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localExplosionActors;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localExplosionActors=null;
 if(typeof AAbilityProjectile==='undefined'||typeof LibSpectre.SpectreSpawnActor!=='function')throw Error('Original projectile class or spawn function unavailable');
 const SCAN_MS=50,WATCH_SECONDS=90;
 // The three the grenade factory serves (same prefixes as mod/restore-local-grenades.js).
 const served=['[GAP_AreaControl_Secondary_C_','[GAP_AreaControl_VisionBlocker_C_','[GAP_Soldier_Splinter_C_'];
 const bindings=new Map();
 let seen=new Set(),timer=null,until=0;
 const state={version:VERSION,controller:pc,active:true,watching:false,
  seen:0,bound:0,exploded:0,spawned:0,handled:0,classless:0,foreign:0,late:0,meshrotation:0,airburst:0,mismatch:0,noactor:0,
  recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>20)state.errors.shift();};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const className=c=>{const m=/function\s+([A-Za-z0-9_]+)/.exec(String(c));return m?m[1]:String(c).slice(0,70);};
 state.bind=function(p){try{
  if(!live())return 'Inactive';
  if(!p)return 'Unsupported';
  if(bindings.has(p))return 'Already bound';
  const first=!seen.has(p);
  if(first){seen.add(p);state.seen++;}
  const name=String(p);
  if(served.some(prefix=>name.startsWith(prefix))){if(first)state.handled++;return 'Left to the grenade factory';}
  if(p.Role!==3){if(first)state.foreign++;return 'Unsupported';}
  if(!p.ExplosionActorClass){if(first)state.classless++;return 'No effect actor class';}
  // Original deferred spawning fills source data after BeginPlay; the owner is
  // already assigned (same order as the grenade factory relies on).
  if(!p.GetOwner()||p.GetOwner().GetOwningPlayerState()!==ps){if(first)state.foreign++;return 'Unsupported';}
  if(p.bSpawnExplosionActorWithMeshRotation&&!p.bSpawnExplosionActorWithoutRotation){if(first)state.meshrotation++;return 'Mesh rotation is not served';}
  if(p.bExploded){if(first)state.late++;return 'Already exploded';}
  let handled=false;
  const exploded=hit=>{if(handled||!state.active)return;handled=true;state.exploded++;try{
   const data=p.GetSpawnedActorData();
   if(!p.bExploded||!data||data.GetSourcePlayerState()!==ps||!data.GetSourceItem()||!data.GetSourceAbilitySystem()||!hit||!hit.Location){state.mismatch++;throw new Error('Explosion contract mismatch for '+name.slice(0,60));}
   const air=!hit.ImpactNormal||hit.ImpactNormal.length()<0.5;
   if(air)state.airburst++;
   const withoutRotation=!!p.bSpawnExplosionActorWithoutRotation;
   const record={projectile:name.slice(1,60),effect:className(p.ExplosionActorClass),time:LibGameplay.GetTimeSeconds(GWorld),location:JSON.parse(JSON.stringify(hit.Location)),air,identity:withoutRotation};
   state.recent.push(record);if(state.recent.length>20)state.recent.shift();
   // The authored switch selects identity orientation; otherwise the projectile's rotation.
   const rotation=withoutRotation?FRotator.makeRotator(0,0,0):p.K2_GetActorRotation();
   const a=LibSpectre.SpectreSpawnActor(p,p.ExplosionActorClass,FTransform.makeTransform(hit.Location,rotation),data.GetSourceAbilitySystem(),ps.GetTeamNum(),p.ExplosionActorOverrideValues,p,p.GetOwner(),p.GetInstigator(),data.GetSourceItem());
   if(!a){state.noactor++;throw new Error('Original spawn function returned no actor for '+record.effect);}
   state.spawned++;
   record.actor=String(a).slice(0,90);
   try{record.life=a.GetLifeSpan();}catch(e){record.life=null;}
  }catch(e){fail(e);}};
  const destroyed=()=>{bindings.delete(p);seen.delete(p);};
  bindings.set(p,{exploded,destroyed});p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);
  state.bound++;
  return 'Bound';
 }catch(e){fail(e);return String(e);}};
 // One look at the projectiles that exist now. Returns how many were new.
 state.scan=function(){
  if(!live())return 0;
  let fresh=0;
  try{
   const now=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AAbilityProjectile).OutActors);
   for(const p of now)if(!seen.has(p)&&!bindings.has(p)){fresh++;state.bind(p);}
   // Forget the ones that are gone.
   const still=new Set();for(const p of now)if(seen.has(p))still.add(p);seen=still;
  }catch(e){fail(e);}
  return fresh;
 };
 const halt=()=>{if(timer!==null){clearInterval(timer);timer=null;}state.watching=false;};
 state.watch=function(seconds){
  if(!state.active)return false;
  until=Date.now()+Math.min(Math.max(Number(seconds)||WATCH_SECONDS,1),600)*1000;
  if(timer===null){
   state.watching=true;
   timer=setInterval(()=>{try{if(!live()||Date.now()>=until){halt();return;}state.scan();}catch(e){fail(e);halt();}},SCAN_MS);
  }
  return true;
 };
 state.report=function(){
  return {active:state.active,watching:state.watching,seen:state.seen,bound:state.bound,exploded:state.exploded,spawned:state.spawned,
   handled:state.handled,classless:state.classless,foreign:state.foreign,late:state.late,meshrotation:state.meshrotation,
   airburst:state.airburst,mismatch:state.mismatch,noactor:state.noactor,listening:bindings.size,
   recent:state.recent.slice(-6),errors:state.errors.slice(-6)};
 };
 state.dispose=function(){
  state.active=false;halt();
  for(const [p,b] of bindings){try{if(!UJavascriptLibrary.IsPendingKill(p)){p.OnProjectileExploded.Remove(b.exploded);p.OnDestroyed.Remove(b.destroyed);}}catch(e){fail(e);}}
  bindings.clear();seen.clear();
 };
 global.localExplosionActors=state;
 state.scan();state.watch(WATCH_SECONDS);
 return JSON.stringify({installed:true,candidate:true,everyProjectileClassExceptTheGrenadeFactorysThree:true,watchSeconds:WATCH_SECONDS});
})();
