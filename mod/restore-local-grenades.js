// Reconnects the client-stripped Morrgen smoke/acid and Pinnacle splinter factories.
// Original throw, collision, effect actors, overlap and lifetimes are used.
// Native BeginPlay supplies an event once; there is no gameplay polling loop.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController'))throw new Error('Original standalone range required');
 if(global.localGrenadeFactory)return JSON.stringify({installed:true,alreadyInstalled:true});
 const bindings=new Map(),state=global.localGrenadeFactory={active:true,attempts:[],errors:[]};
 const error=e=>{state.errors.push(String(e));if(state.errors.length>20)state.errors.shift();};
 state.bind=function(p){try{
  if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc||LibJavascript.GetNetMode(GWorld)!==0)return 'Inactive';
  if(!p||p.Role!==3)return 'Unsupported';
  const name=String(p),acid=name.startsWith('[GAP_AreaControl_Secondary_C_'),smoke=name.startsWith('[GAP_AreaControl_VisionBlocker_C_'),splinter=name.startsWith('[GAP_Soldier_Splinter_C_');
  if(!acid&&!smoke&&!splinter)return 'Unsupported';
  if(bindings.has(p))return 'Already bound';
  // Original deferred spawning fills source data after BeginPlay. Bind using
  // the already assigned owner; validate completed source data at explosion.
  if(!p.GetOwner()||p.GetOwner().GetOwningPlayerState()!==ps)throw new Error('Grenade owner identity unavailable');
  const expected=acid?'BP_AreaControl_Secondary_AcidPuddle_C':splinter?'BP_Soldier_SplinterSpawner_C':'BP_AreaControl_VisionBlockerOverlap_C';
  const expectedBase=splinter?JS_Soldier_SplinterSpawner:ASpectreOverlapActor;
  if(!p.ExplosionActorClass||!ObjectIsA(p.ExplosionActorClass.GetDefaultObject(),expectedBase)||!String(p.ExplosionActorClass).includes(expected))throw new Error('Unexpected original grenade effect class');
  if(p.bSpawnExplosionActorWithoutRotation!==acid||p.bSpawnExplosionActorWithMeshRotation)throw new Error('Unverified grenade rotation settings');
  let handled=false;
  const exploded=hit=>{if(handled||!state.active)return;handled=true;try{
   const data=p.GetSpawnedActorData();
   if(!p.bExploded||data.GetSourcePlayerState()!==ps||!data.GetSourceItem()||!data.GetSourceAbilitySystem()||!hit.Location||hit.ImpactNormal.length()<0.5)throw new Error('Grenade explosion contract mismatch');
   const record={kind:acid?'acid':splinter?'splinter':'smoke',time:LibGameplay.GetTimeSeconds(GWorld),location:JSON.parse(JSON.stringify(hit.Location))};state.attempts.push(record);if(state.attempts.length>20)state.attempts.shift();
   // Original authored bSpawnExplosionActorWithoutRotation selects identity
   // orientation for the acid puddle; normal smoke retains projectile rotation.
   const rotation=acid?FRotator.makeRotator(0,0,0):p.K2_GetActorRotation();
   const a=LibSpectre.SpectreSpawnActor(p,p.ExplosionActorClass,FTransform.makeTransform(hit.Location,rotation),data.GetSourceAbilitySystem(),ps.GetTeamNum(),p.ExplosionActorOverrideValues,p,p.GetOwner(),p.GetInstigator(),data.GetSourceItem());
   if(!a)throw new Error('Original grenade effect factory returned no actor');
   record.actor=String(a);record.active=a.Active;record.life=a.GetLifeSpan();
  }catch(e){error(e);}};
  const destroyed=()=>{bindings.delete(p);};
  bindings.set(p,{exploded,destroyed});p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);
  return 'Bound';
 }catch(e){error(e);return String(e);}};
 state.dispose=function(){state.active=false;for(const [p,b] of bindings){if(!UJavascriptLibrary.IsPendingKill(p)){p.OnProjectileExploded.Remove(b.exploded);p.OnDestroyed.Remove(b.destroyed);}}bindings.clear();};
 return JSON.stringify({installed:true,normalMorrgenSmokeAcidAndPinnacleSplinterOnly:true});
})();
