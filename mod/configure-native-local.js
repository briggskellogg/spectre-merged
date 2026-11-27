// One-time configuration of the original client + authoritative range state.
// No input timer, actor-position writes, synthetic damage or custom camera loop.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
     throw new Error('Native local configuration requires the original standalone range');
 const pawns=Array.from(pc.PlayerState.getAvatarPawns());
 if(pawns.length!==2)throw new Error('Exactly two original avatars required');
 // The original range entrance can travel straight to Tutorial_P, whose local
 // player setup is not restored. Use the game's existing tutorial-disable flag.
 const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld);
 gm.bIsTutorialEnabled=false;
 gm.setTutorialEnabledState();
 if(gs.IsTutorialEnabled())throw new Error('Original tutorial restriction did not apply');
 pc.Role=2;
 for(const p of pawns){
     if(!p.HasFixedTickAuthority())throw new Error('Original avatar simulation authority missing');
     p.Role=2;
     // Native movement-state +0x108: uses the simulated body for local rendering.
     // Exact source name is unavailable; it is not a movement/physics replacement.
     p.SpectreMovement.SpectreMovementState['^ABCEV9TQHm60E+JETnxhPlGLe']=true;
 }
 if(global.nativeLocalController!==pc){
     pc.AddClientIgnoresServerViewTargetReason('Spectre Merged local practice');
     global.nativeLocalController=pc;
 }
 pc.SpectreSetViewTargetWithBlend(0,'Local practice initialization',pc.K2_GetPawn(),0,0,1,false);
 return JSON.stringify({configured:true,avatars:pawns.length,firstPerson:pc.K2_GetPawn().IsFirstPerson(),gameplayVerified:false});
})();
