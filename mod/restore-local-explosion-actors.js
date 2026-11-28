// Explosion actors for every ability projectile (the smoke, the acid, a toxin
// cloud, a mine, a wall: whatever a projectile's Blueprint names as its
// ExplosionActorClass). A step of the range setup from build v60 on
// (tools/range-setup-manifest.ps1); taken out again by the range's leave handler
// (mod/restore-local-navigation.js).
// This is a STAND-IN for one lost server piece. What has been measured with it,
// and what has not, is recorded in FIRST-PRINCIPLES.md (seventh session), not
// here, so that this file does not change while a build that loads it is in use.
// The code is the same, from the first code line on, as
// mod/candidate/explosion-actors-2.js; tools/test-explosion-actors-2.cjs checks it.
// The polling described below is to be replaced by an event once a run in the
// game has shown which of the two event routes works.
//
// What is missing. When an ability projectile explodes and its class names an
// ExplosionActorClass, the dedicated server spawned that actor (the smoke, the
// acid, the toxin cloud, a mine, a wall). In this client the function is
// stripped to an assert (shipping-bundle.js 67805-67811) and nothing calls it
// any more (three mentions in the bundle, all its own definition), so both the
// caller that built the transform and the body are gone.
// mod/restore-local-grenades.js stands in for it for three classes
// (GAP_AreaControl_VisionBlocker_C, GAP_AreaControl_Secondary_C,
// GAP_Soldier_Splinter_C). This candidate is the same stand-in for every OTHER
// projectile class.
//
// The game's own, untouched: the projectile, its explosion event
// OnProjectileExploded with the hit, the class and the set-by-caller values its
// Blueprint names (ExplosionActorClass, ExplosionActorOverrideValues), the two
// authored rotation switches, the spawn function LibSpectre.SpectreSpawnActor,
// and everything the spawned actor then does.
// The stand-in: the one spawn call, where its transform comes from, and the way
// this script finds projectiles.
//
// What the spawn call is based on:
//  - Argument order and meaning: the measured call of mod/restore-local-grenades.js
//    line 32 (three classes; logs/acid-grenade-events-v42a.txt,
//    logs/pinnacle-splinter-v47a.txt), which agrees with the game's own intact
//    calls at 31561 and 68670: world context, class, transform, source ability
//    system, team number, set-by-caller values, an object, owner, instigator,
//    source item. The seventh argument differs between the game's own calls
//    (pawn 23755, projectile 31561, item 68670); the measured factory passes the
//    projectile and so does this.
//  - Team: for the local player's projectiles the local team number, as measured.
//    For any other source the game's own expression at 68670,
//    LibSpectre.GetTeamNumber(instigator).
//  - Place: the hit's Location, as measured for three classes. A hit that is all
//    zero (no place, no normal) is treated the way the game's own code treats it
//    at 68165-68167: the projectile's own location is used.
//  - Rotation, from the authors' comments at 67913: identity when
//    bSpawnExplosionActorWithoutRotation; "the projectile's mesh's rotation" when
//    bSpawnExplosionActorWithMeshRotation (read here as the rotation of the
//    component the script calls this.Mesh, 67949: that reading is an inference);
//    otherwise the projectile's rotation.
//  - Required before spawning, because the spawned actors assert them at their
//    own start (68665-68668, 35234): a source ability system and a source item
//    in the projectile's spawned-actor data.
// Not done, because nothing left in the client says how: ExplosionGameplayCueTag
// (67891, no reader left) is not executed; nothing is set on the actor after the
// spawn. Both are only counted.
//
// Different from version 1: a projectile owned by a device instead of a pawn is
// served (the owner is no longer asked for a player state); an all-zero hit no
// longer spawns at the world origin; mesh rotation is served; the watch has no
// 90 s limit (dispose() ends it).
//
// How it learns of a projectile: it looks for projectiles itself, every 50 ms,
// because the bridge hands over only the three class names
// (tools/LocalRangeBridge.cpp 343-347). That polling is for this test only.
//
// One experiment rides along and changes nothing: every script OnExplode calls
// super.OnExplode first (4750, 23746, 25537, 68160, 68357, 68495), so the place
// where the lost call most likely sat is JS_BaseProjectile.OnExplode. If the
// class object that holds the stripped SpawnExplosionActor can be found, its
// OnExplode is wrapped by a function that calls the original and only counts.
// If that counter follows the explosions, a later version can spawn from there
// and needs neither polling nor the bridge. report().override says what happened.
//
// report(): seen, bound, exploded, spawned, handled (left to the grenade
// factory), classless (no ExplosionActorClass), no-role (not role 3), late
// (already exploded when first seen), in-air (no impact normal), zero-hit,
// mesh-turn, no-data, noactor, cue-tag (projectiles that name an explosion cue),
// other-player, base-call {found, count, of-ours} (the experiment), recent (last
// six: thrown, effect, game-time, at-point, turn, made, life-span, why-not),
// errors. New labels are hyphenated on purpose: the engine rewrites reflected
// names in script text, string literals included, and a hyphenated word cannot
// be one.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=2;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localExplosionActors;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localExplosionActors=null;
 if(typeof AAbilityProjectile==='undefined'||typeof LibSpectre.SpectreSpawnActor!=='function')throw Error('Original projectile class or spawn function unavailable');
 const SCAN_MS=50,WATCH_LIMIT_MS=30*60*1000;
 // The three the grenade factory serves (same prefixes as mod/restore-local-grenades.js).
 const served=['[GAP_AreaControl_Secondary_C_','[GAP_AreaControl_VisionBlocker_C_','[GAP_Soldier_Splinter_C_'];
 const bindings=new Map();
 let seen=new Set(),timer=null,until=0;
 const state={version:VERSION,controller:pc,active:true,watching:false,
  seen:0,bound:0,exploded:0,spawned:0,handled:0,classless:0,norole:0,late:0,air:0,zerohit:0,meshrot:0,nodata:0,noactor:0,cuetag:0,otherplayer:0,
  override:{holder:'not looked for',calls:0,known:0},
  recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>20)state.errors.shift();};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const className=c=>{const m=/function\s+([A-Za-z0-9_]+)/.exec(String(c));return m?m[1]:String(c).slice(0,70);};
 const lengthOf=v=>{try{return v&&typeof v.length==='function'?v.length():null;}catch(e){return null;}};
 // While the grenade factory is installed it serves its three classes; this must not spawn a second actor for them.
 const leftToFactory=name=>!!(global.localGrenadeFactory&&global.localGrenadeFactory.active)&&served.some(prefix=>name.startsWith(prefix));

 // The experiment: count calls of the base class's OnExplode. Nothing else.
 let wrapped=null;
 const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const isHolder=o=>{try{return !!o&&hasOwn(o,'SpawnExplosionActor')&&hasOwn(o,'OnExplode')&&typeof o.OnExplode==='function'&&String(o.SpawnExplosionActor).includes('ExplosionActorClass');}catch(e){return false;}};
 const wrapHolder=(holder,label)=>{
  if(wrapped||!holder)return;
  const original=holder.OnExplode;
  const wrapper=function(){
   const result=original.apply(this,arguments);
   try{if(state.active){state.override.calls++;if(bindings.has(this)||seen.has(this))state.override.known++;}}catch(e){}
   return result;
  };
  try{
   Object.defineProperty(holder,'OnExplode',{value:wrapper,writable:true,configurable:true,enumerable:false});
   wrapped={holder,original,wrapper};state.override.holder=label;
  }catch(e){state.override.holder='could not wrap: '+String(e).slice(0,80);}
 };
 const findHolder=instance=>{
  if(wrapped)return;
  try{
   if(typeof JS_BaseProjectile!=='undefined'&&JS_BaseProjectile&&isHolder(JS_BaseProjectile.prototype)){wrapHolder(JS_BaseProjectile.prototype,'class by name');return;}
   let o=instance?Object.getPrototypeOf(instance):null;
   for(let level=1;o&&level<=12;level++,o=Object.getPrototypeOf(o))if(isHolder(o)){wrapHolder(o,'instance chain level '+level);return;}
   state.override.holder=instance?'not found by name or on an instance':'not found by name; waiting for a projectile';
  }catch(e){state.override.holder='search failed: '+String(e).slice(0,80);}
 };

 state.bind=function(p){try{
  if(!live())return 'Inactive';
  if(!p)return 'Unsupported';
  if(bindings.has(p))return 'Already bound';
  const first=!seen.has(p);
  if(first){seen.add(p);state.seen++;if(!wrapped)findHolder(p);}
  const name=String(p);
  if(leftToFactory(name)){if(first)state.handled++;return 'Left to the grenade factory';}
  if(p.Role!==3){if(first)state.norole++;return 'Unsupported';}
  if(!p.ExplosionActorClass){if(first)state.classless++;return 'No effect actor class';}
  if(p.bExploded){if(first)state.late++;return 'Already exploded';}
  let handled=false;
  const exploded=hit=>{if(handled||!state.active)return;handled=true;state.exploded++;try{
   const record={thrown:name.slice(1,60),effect:className(p.ExplosionActorClass),'game-time':LibGameplay.GetTimeSeconds(GWorld)};
   state.recent.push(record);if(state.recent.length>20)state.recent.shift();
   const data=p.GetSpawnedActorData();
   const asc=data?data.GetSourceAbilitySystem():null,item=data?data.GetSourceItem():null;
   if(!p.bExploded||!data||!asc||!item){state.nodata++;record['why-not']='no source data';throw new Error('No source data at the explosion of '+name.slice(0,60));}
   // Place. An all-zero hit is "no hit" (68165-68167): the projectile's own location.
   const normal=hit?lengthOf(hit.ImpactNormal):null,place=hit&&hit.Location?lengthOf(hit.Location):null;
   const zero=!hit||!hit.Location||(place===0&&!normal);
   if(zero){state.zerohit++;record['zero-hit']=true;}
   else if(!normal||normal<0.5){state.air++;record['in-air']=true;}
   const location=zero?p.K2_GetActorLocation():hit.Location;
   record['at-point']=JSON.parse(JSON.stringify(location));
   // Rotation, by the two authored switches.
   let rotation,kind;
   if(p.bSpawnExplosionActorWithoutRotation){rotation=FRotator.makeRotator(0,0,0);kind='identity';}
   else if(p.bSpawnExplosionActorWithMeshRotation){
    if(!p.Mesh||typeof p.Mesh.K2_GetComponentRotation!=='function'){record['why-not']='mesh rotation not readable';throw new Error('Mesh rotation asked for and not readable on '+name.slice(0,60));}
    rotation=p.Mesh.K2_GetComponentRotation();kind='mesh';state.meshrot++;
   }
   else{rotation=p.K2_GetActorRotation();kind='projectile';}
   record.turn=kind;
   // Team: measured expression for the local player's projectiles, the game's own (68670) otherwise.
   const instigator=p.GetInstigator();
   const local=data.GetSourcePlayerState()===ps;
   if(!local)state.otherplayer++;
   const team=local?ps.GetTeamNum():LibSpectre.GetTeamNumber(instigator);
   try{if(p.ExplosionGameplayCueTag&&/[A-Za-z0-9_]+\.[A-Za-z0-9_]+/.test(String(JSON.stringify(p.ExplosionGameplayCueTag)))){state.cuetag++;record['cue-tag']=true;}}catch(e){}
   try{record['script-body']=String(p.SpawnExplosionActor).includes('ExplosionActorClass');}catch(e){}
   const a=LibSpectre.SpectreSpawnActor(p,p.ExplosionActorClass,FTransform.makeTransform(location,rotation),asc,team,p.ExplosionActorOverrideValues,p,p.GetOwner(),instigator,item);
   if(!a){state.noactor++;record['why-not']='no actor returned';throw new Error('Original spawn function returned no actor for '+record.effect);}
   state.spawned++;
   record.made=String(a).slice(0,90);
   try{record['life-span']=a.GetLifeSpan();}catch(e){record['life-span']=null;}
  }catch(e){fail(e);}};
  const destroyed=()=>{bindings.delete(p);seen.delete(p);};
  const binding={exploded,destroyed,explodedHandle:null,destroyedHandle:null};
  bindings.set(p,binding);
  binding.explodedHandle=p.OnProjectileExploded.Add(exploded);
  binding.destroyedHandle=p.OnDestroyed.Add(destroyed);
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
 state.watch=function(){
  if(!state.active)return false;
  until=Date.now()+WATCH_LIMIT_MS;
  if(timer===null){
   state.watching=true;
   timer=setInterval(()=>{try{if(!live()||Date.now()>=until){halt();return;}state.scan();}catch(e){fail(e);halt();}},SCAN_MS);
  }
  return true;
 };
 state.report=function(){
  return {active:state.active,watching:state.watching,seen:state.seen,bound:state.bound,exploded:state.exploded,spawned:state.spawned,
   handled:state.handled,classless:state.classless,'no-role':state.norole,late:state.late,'in-air':state.air,'zero-hit':state.zerohit,'mesh-turn':state.meshrot,
   'no-data':state.nodata,noactor:state.noactor,'cue-tag':state.cuetag,'other-player':state.otherplayer,listening:bindings.size,
   'base-call':{found:state.override.holder,count:state.override.calls,'of-ours':state.override.known},
   recent:state.recent.slice(-6),errors:state.errors.slice(-6)};
 };
 state.dispose=function(){
  state.active=false;halt();
  // The counting wrapper comes off only if it is still the one in place.
  if(wrapped){try{if(wrapped.holder.OnExplode===wrapped.wrapper)Object.defineProperty(wrapped.holder,'OnExplode',{value:wrapped.original,writable:true,configurable:true,enumerable:false});}catch(e){fail(e);}wrapped=null;}
  for(const [p,b] of bindings){try{if(!UJavascriptLibrary.IsPendingKill(p)){
   p.OnProjectileExploded.Remove(b.explodedHandle!==null&&b.explodedHandle!==undefined?b.explodedHandle:b.exploded);
   p.OnDestroyed.Remove(b.destroyedHandle!==null&&b.destroyedHandle!==undefined?b.destroyedHandle:b.destroyed);
  }}catch(e){fail(e);}}
  bindings.clear();seen.clear();
 };
 global.localExplosionActors=state;
 findHolder(null);
 state.scan();state.watch();
 return JSON.stringify({installed:true,candidate:true,version:VERSION,'base-call':state.override.holder});
})();
