// Restore the absent authority-side completion of SwapRecallQueued.
// The shipped state already owns queue/cancel sounds, RecallPending, input
// cancellation and cleanup. Resume its original StartTransfer sequence only
// after the original redeploy state reports completion. No camera, position,
// velocity, montage or cooldown replacement is introduced.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
     throw Error('Original standalone range required');
 if(global.localSwapQueue)return JSON.stringify({installed:true,alreadyInstalled:true});
 const state={active:true,bindings:[],resumed:0,cancelled:0,errors:[]};
 try{
  const pawns=Array.from(ps.getAvatarPawns());
  if(pawns.length!==2)throw Error('Two original bodies required');
  for(const pawn of pawns)for(const spec of pawn.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items)for(const ability of spec.ReplicatedInstances){
   if(!String(ability).startsWith('[GA_Swap_C_'))continue;
   const sm=ability.SwapSM,queued=sm.SwapRecallQueued;
   if(!sm.IsLocalStateHolder()||typeof queued.IsRecalling!=='function'||typeof queued.onFixedTick==='function')
       throw Error('Unexpected original swap queue contract');
   let observedRecall=false;
   const entered=()=>{observedRecall=queued.IsRecalling();};
   const exited=()=>{observedRecall=false;};
   const tick=()=>{try{
    if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc||!sm.IsActive()||sm.GetCurrentStateName()!=='SwapRecallQueued')return;
    if(queued.IsRecalling()){observedRecall=true;return;}
    if(!observedRecall)return;
    observedRecall=false;
    const target=ps.GetNextUncontrolledAvatar();
    // Keep the intended body: a death/replacement must not redirect a queued
    // request into another pawn. The normal state cleanup clears pending tags.
    if(!target||target!==sm.TargetNextPawn||!target.IsAlive()){sm.exitStateMachine();state.cancelled++;return;}
    // USwapSM captured these at activation, before the puck landed. Refresh
    // with the same original accessors before TransferGroup builds its path.
    sm.TargetLocation=target.GetFootLocation();
    sm.TargetRotation=target.getRotation();
    sm.transitionTo('StartTransfer');
    state.resumed++;
   }catch(e){if(state.errors.length<20)state.errors.push(String(e));}};
   queued.OnStateEntered.Add(entered);queued.OnStateExited.Add(exited);sm.OnFixedTickBP.Add(tick);
   state.bindings.push({sm,queued,entered,exited,tick});
  }
  if(state.bindings.length!==2)throw Error('Expected one original swap ability per body');
 }catch(e){for(const b of state.bindings){b.queued.OnStateEntered.Remove(b.entered);b.queued.OnStateExited.Remove(b.exited);b.sm.OnFixedTickBP.Remove(b.tick);}throw e;}
 state.dispose=()=>{state.active=false;for(const b of state.bindings){if(!UJavascriptLibrary.IsPendingKill(b.sm)){b.queued.OnStateEntered.Remove(b.entered);b.queued.OnStateExited.Remove(b.exited);b.sm.OnFixedTickBP.Remove(b.tick);}}state.bindings=[];};
 global.localSwapQueue=state;
 return JSON.stringify({installed:true,bodies:state.bindings.length});
})();
