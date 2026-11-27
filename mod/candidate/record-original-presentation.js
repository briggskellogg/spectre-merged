// Prepared for a later authorized test, never invoked by a launcher. Observe
// original values for <=15 seconds, at <=20 samples/sec. No simulated input,
// fire/sound events, camera setters, loading toggles or native memory writes.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const world=GWorld,pc=LocalRangeController;
 const eligible=()=>GWorld===world&&LibJavascript.GetNetMode(world)===0&&
  LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&!global.Merged&&
  pc===LibGameplay.GetPlayerController(world,0);
 if(!pc||!eligible())throw Error('Original standalone Practice required');
 if(global.originalPresentationRecording&&global.originalPresentationRecording.running)
  throw Error('A presentation recording is already running');
 const trace={schema:1,readOnly:true,running:true,stopReason:null,startedMs:Date.now(),samples:[],
  limits:{durationMs:15000,maxSamples:300,intervalMs:50},
  acceptance:{recoil:false,audio:false,effects:false,blackouts:false},
  note:'Observations only; manual aim, swapping and puck teleports can change these values. No audio or video is recorded.'};
 let interval,deadline;
 trace.stop=function(reason){
  if(!trace.running)return;
  trace.running=false;trace.stopReason=reason;trace.endedMs=Date.now();
  if(interval!==undefined)clearInterval(interval);
  if(deadline!==undefined)clearTimeout(deadline);
 };
 const copy=value=>JSON.parse(JSON.stringify(value,(_key,v)=>{
  if(typeof v==='number'&&!Number.isFinite(v))throw Error('Non-finite original value');return v;
 }));
 const sample=()=>{
  if(!trace.running)return;
  try{
   if(!eligible()){trace.stop('world-or-controller-changed');return;}
   if(Date.now()-trace.startedMs>=trace.limits.durationMs){trace.stop('duration');return;}
   const pawn=pc.K2_GetPawn();
   if(!pawn){trace.stop('pawn-unavailable');return;}
   const row={atMs:Date.now()-trace.startedMs,errors:{}};
   const read=(name,fn)=>{try{const value=fn();if(value===undefined)throw Error('Original getter returned undefined');row[name]=copy(value);}catch(e){row.errors[name]=String(e);}};
   read('worldTime',()=>LibGameplay.GetTimeSeconds(world));
   read('fixedFrame',()=>LibFixedTick.GetCurrentFrame(world));
   read('pawn',()=>String(pawn));
   read('alive',()=>pawn.IsAlive());
   read('firstPerson',()=>pawn.IsFirstPerson());
   read('actorPosition',()=>pawn.K2_GetActorLocation());
   read('simulationPosition',()=>pawn.SpectreMovement.GetMovementStateLocation());
   read('controlRotation',()=>pawn.GetControlRotation());
   read('weaponAimRotation',()=>pawn.GetWeaponAimRotation(0));
   read('cameraPosition',()=>pc.PlayerCameraManager.K2_GetActorLocation());
   read('cameraRotation',()=>pc.PlayerCameraManager.K2_GetActorRotation());
   read('cameraFov',()=>pc.PlayerCameraManager.GetFOVAngle());
   read('viewTarget',()=>String(pc.PlayerCameraManager.ViewTarget.Target));
   read('movementAllowed',()=>pc.IsMovementInputAllowed());
   // Call the original readiness predicate; do not change screen visibility.
   read('loadingRequired',()=>pc.ShouldShowLoadingScreen());
   const weapon=ASpectreWeapon.Cast(pawn.GetPrimaryEquippedItem());
   if(weapon){
    read('weapon',()=>String(weapon));
    read('clip',()=>weapon.GetCurrentAmmoInClip());
    read('nextFire',()=>weapon.GetNextFireTime());
    read('weaponState',()=>weapon.GetCurrentState());
   }
   trace.samples.push(row);
   if(trace.samples.length>=trace.limits.maxSamples)trace.stop('sample-limit');
  }catch(error){trace.error=String(error);trace.stop('observation-error');}
 };
 global.originalPresentationRecording=trace;
 // Schedule cleanup before the first read, so an unavailable getter cannot
 // leave a repeating callback behind. Every callback rechecks world ownership.
 deadline=setTimeout(()=>trace.stop('duration'),trace.limits.durationMs);
 interval=setInterval(sample,trace.limits.intervalMs);
 sample();
 return JSON.stringify({recording:trace.running,readOnly:true,durationMs:trace.limits.durationMs,
  collect:'candidate/collect-original-presentation.js',gameplayVerified:false});
})();
