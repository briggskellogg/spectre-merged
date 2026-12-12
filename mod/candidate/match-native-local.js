// CANDIDATE STEP for a match map, session matchmove1 (tools/pending/match/move1/terms.md). Not part of any setup.
// A copy of the range's step mod/configure-native-local.js (sent after the bridge's recoverylocal in the range's step
// list, tools/range-setup-manifest.ps1 line 26) for the match controller, WITHOUT the role change: that is its own step,
// mod/candidate/match-role.js, so that a session can measure first without it. Every difference from the original:
//  1. the check: the match controller BP_SpectrePlayerController_C on one of the five production match maps, in place of
//     ShootingRangeController (original lines 5-7); LocalRangeController is the controller the bridge exposes for the
//     world it found (v82 finds a match world; tools/pending/match/move1/bridge-match-world.patch), and must be the
//     first player controller;
//  2. left out: the tutorial switch (original lines 15-20: the range entrance can travel to Tutorial_P; a Defusal match
//     is not a tutorial, and the write would change the match's game mode);
//  3. left out: pc.Role=2 and p.Role=2 (original lines 21 and 23): in match-role.js;
//  4. the marker global is localMatchViewController, not nativeLocalController (other range steps read that one as
//     "the range is set up"; none of them is sent on a match map).
// Kept as in the original: the roster check with the game state's own GetMaxAvatarsPerPlayer(), the fixed-tick authority
// check, the movement state's flag +0x108 on each body (original lines 24-26: "uses the simulated body for local
// rendering"), the controller's own AddClientIgnoresServerViewTargetReason and SpectreSetViewTargetWithBlend to the pawn.
// What it changes in the game: those two writes per body and the controller's view-target reason and view target.
// Also changed: a check that throws answers {"configured":false,"error":...} (the range's lifecycle needs no reply text
// for a failure; a session's script stage keeps only a reply, so the reason is returned instead of thrown).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const spell=s=>s.split('|').join('');
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))||!pc||
     pc!==LibGameplay.GetPlayerController(GWorld,0)||!String(pc).includes(spell('BP_Spectre|Player|Controller_C'))||global.Merged)
      throw new Error('Native local configuration requires the original standalone match controller');
  const ps=pc.PlayerState,pawns=Array.from(ps.getAvatarPawns());
  const gs=LibGameplay.GetGameState(GWorld),expected=gs.GetMaxAvatarsPerPlayer();
  if((expected!==2&&expected!==3)||pawns.length!==expected||Array.from(new Set(pawns)).length!==expected||
     !pawns.includes(pc.K2_GetPawn())||pawns.some(p=>!p||p.GetOwningPlayerState()!==ps||!p.AvatarState||
         p.AvatarState.getPlayerState()!==ps||p.AvatarState.getPawn()!==p))
      throw new Error('Original avatar roster incomplete');
  if(pawns.some(p=>!p.HasFixedTickAuthority()))throw new Error('Original avatar simulation authority missing');
  for(const p of pawns){
      // Native movement-state +0x108: uses the simulated body for local rendering (as the range step).
      p.SpectreMovement.SpectreMovementState['^ABCEV9TQHm60E+JETnxhPlGLe']=true;
  }
  if(global.localMatchViewController!==pc){
      pc.AddClientIgnoresServerViewTargetReason('Spectre Merged local practice');
      global.localMatchViewController=pc;
  }
  pc.SpectreSetViewTargetWithBlend(0,'Local practice initialization',pc.K2_GetPawn(),0,0,1,false);
  return JSON.stringify({configured:true,avatars:pawns.length,firstPerson:pc.K2_GetPawn().IsFirstPerson(),roles:pawns.map(p=>p.Role),gameplayVerified:false});
 }catch(e){return JSON.stringify({configured:false,error:String(e).slice(0,200)});}
})();
