// Run only after the launcher has successfully checked every recovery stage.
// This checks initialization consistency, not audiovisual/gameplay fidelity.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const state=global.practiceReadinessCandidate,pc=LocalRangeController;
 if(!state||!state.pending)throw Error('Practice readiness candidate was not armed');
 if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||global.Merged)
  throw Error('Original standalone Practice required');
 if(!state.blocked||state.controller!==pc)throw Error('Practice input restriction was not installed on this controller');
 const pawns=Array.from(pc.PlayerState.getAvatarPawns()),active=pc.K2_GetPawn();
 if(pawns.length!==2||!pawns.includes(active)||!active.IsFirstPerson())throw Error('Original avatar/view initialization incomplete');
 for(const pawn of pawns){
  if(!pawn||!pawn.IsAlive()||!pawn.HasFixedTickAuthority()||!pawn.GetPrimaryEquippedItem())throw Error('Original avatar/inventory initialization incomplete');
  const p=JSON.parse(JSON.stringify(pawn.K2_GetActorLocation()));
  if(!['X','Y','Z'].every(k=>Number.isFinite(p[k])))throw Error('Non-finite original spawn position');
 }
 const camera=pc.PlayerCameraManager;
 if(!camera||camera.ViewTarget.Target!==active)throw Error('Original camera target is not the active body');
 const location=JSON.parse(JSON.stringify(camera.K2_GetActorLocation())),rotation=JSON.parse(JSON.stringify(camera.K2_GetActorRotation()));
 if(!['X','Y','Z'].every(k=>Number.isFinite(location[k]))||!['Pitch','Yaw','Roll'].every(k=>Number.isFinite(rotation[k]))||
    !Number.isFinite(camera.GetFOVAngle())||camera.GetFOVAngle()<=0)throw Error('Original camera has invalid values');
 if(!global.localBuying||!global.localSponsors||!global.localPuckFactory||!global.localDummyLifecycle||!global.localRangeNavigation)
  throw Error('A required local recovery stage is absent');
 state.release(pc);
 return JSON.stringify({ready:true,avatars:pawns.length,cameraTargetVerified:true,events:state.events,originalLoadingQueries:state.loadingQueries,preTravelGuard:false,liveVerified:false});
})();
