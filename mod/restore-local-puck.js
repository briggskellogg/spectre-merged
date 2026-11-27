// Reconstructs the missing standard-puck actor factory. The original projectile,
// navigation validation, timers, cancellation and redeploy state machine remain.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(LocalRangeController).includes('ShootingRangeController'))
     throw new Error('Original standalone range required');
 if(global.localPuckFactory)return JSON.stringify({installed:true,alreadyInstalled:true});
 const original=LibDuality.SpawnRedeployDiscForPlayer;
 const state=global.localPuckFactory={original,attempts:[],errors:[]};
 LibDuality.SpawnRedeployDiscForPlayer=function(ps,sourceItem,discClass,location,speed,behavior){
     if(LibJavascript.GetNetMode(GWorld)!==0)return original.apply(this,arguments);
     const record={time:LibGameplay.GetTimeSeconds(GWorld),stage:'validate'};
     state.attempts.push(record);if(state.attempts.length>20)state.attempts.shift();
     let disc=null;
     try{
         const owner=LocalRangeController.K2_GetPawn();
         if(ps!==owner.GetOwningPlayerState()||!sourceItem||!discClass||!location||!location.IsValid())return null;
         const selected=behavior===undefined?discClass.GetDefaultObject().RedeployBehavior:behavior;
         // Only the standard Spectre puck is admitted until alternate behaviors
         // have their own original-path validation.
         if(selected!==0)throw new Error('Unverified alternate redeploy behavior: '+selected);
         const target=ps.GetNextUncontrolledAvatar();
         if(!target||!target.IsAlive()||!LibDuality.CanPawnTeleportToLocation(target,location.Location))return null;
         record.target=String(target);record.before=target.K2_GetActorLocation();record.landing=location.Location;
         record.stage='spawn';
         disc=LibSpectre.SpectreSpawnActor(ps,discClass,FTransform.makeTransform(location.Location,location.Rotation),
             owner.K2_GetAbilitySystemComponent(),ps.GetTeamNum(),[],sourceItem,owner,owner,sourceItem);
         if(!disc)throw new Error('Original SpectreSpawnActor returned no disc');
         record.disc=String(disc);
         const data=disc.SpawnedActorDataComponent;
         if(!data||data.GetSourcePlayerState()!==ps||disc.GetInstigator()!==owner)
             throw new Error('Original disc source/instigator initialization failed');
         disc.PawnDeployLocation=location;
         ps.SetActiveRedeployActor(disc);
         disc.OnRedeployFinished.Add(success=>{record.success=success;record.after=target.K2_GetActorLocation();record.finished=LibGameplay.GetTimeSeconds(GWorld);});
         record.stage='start';
         disc.StartPawnRedeploy(target,speed===undefined?1:speed);
         record.stage='running';
         return disc;
     }catch(e){
         record.stage='failed';record.error=String(e);state.errors.push(String(e));if(state.errors.length>10)state.errors.shift();
         if(disc){if(ps.GetActiveRedeployActor()===disc)ps.SetActiveRedeployActor(null);disc.K2_DestroyActor();}
         return null;
     }
 };
 return JSON.stringify({installed:true,standardPuckOnly:true});
})();
