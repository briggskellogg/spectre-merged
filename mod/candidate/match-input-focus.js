// CANDIDATE STEP for a match map, session matchmove1 (tools/pending/match/move1/terms.md). Not part of any setup.
// The input part of the range's step mod/configure-local-range.js (tools/range-setup-manifest.ps1 line 24, right after
// recoverylocal): the game-only input mode, the focus on the game's viewport, the pawn's EnableInput(controller) and the
// hidden mouse cursor, through the same engine routines. Every difference from the original:
//  1. the controller must be the match controller BP_SpectrePlayerController_C on a production match map (the original
//     has no check; it uses LocalRangeController and LocalRangePawn, which the bridge exposes for the world it found);
//  2. left out: the game mode's writes bAllowMatchHealthTracking=false, RoundTimers.RoundCombatTimeoutSeconds=-1 and the
//     match health tracker's DisableMatchHealthPenalties(): they belong to the range (an endless combat phase) and would
//     change the match's own round machine and tracking.
// What it changes in the game: the input mode, the viewport focus, the pawn's input and the cursor flag.
// Also changed: a check that throws answers {"configured":false,"error":...} (the range's lifecycle needs no reply text
// for a failure; a session's script stage keeps only a reply, so the reason is returned instead of thrown).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const spell=s=>s.split('|').join('');
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  const r={step:'match-input-focus',version:1};
  function q(k,f){try{const v=f();if(v!==undefined)r[k]=String(v);}catch(e){r[k]='error: '+String(e).slice(0,120);}}
  const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController,p=typeof LocalRangePawn==='undefined'?null:LocalRangePawn;
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))||!pc||!p||
     pc!==LibGameplay.GetPlayerController(GWorld,0)||p!==pc.K2_GetPawn()||!String(pc).includes(spell('BP_Spectre|Player|Controller_C'))||global.Merged)
   throw new Error('the original standalone match controller and its pawn are required');
  q('focus',()=>UWidgetBlueprintLibrary.SetInputMode_GameOnly(pc));
  q('viewport',()=>UWidgetBlueprintLibrary.SetFocusToGameViewport());
  q('enablePawn',()=>p.EnableInput(pc));
  pc.bShowMouseCursor=false;
  r.configured=!Object.keys(r).some(k=>String(r[k]).startsWith('error'));
  return JSON.stringify(r);
 }catch(e){return JSON.stringify({configured:false,error:String(e).slice(0,200)});}
})();
