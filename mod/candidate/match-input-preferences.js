// CANDIDATE STEP for a match map, session matchmove1 (tools/pending/match/move1/terms.md). Not part of any setup.
// A copy of the range's step mod/restore-local-input-preferences.js (tools/range-setup-manifest.ps1 line 27) for the
// match controller. Every difference from the original:
//  1. local(): one of the five production match maps and the match controller BP_SpectrePlayerController_C, in place of
//     ShootingRange_P (original line 7);
//  2. the state's global is localMatchInputPreferences, not localInputPreferences.
// Kept as in the original: the local delivery of the controller's own ServerSetInputPreferences (stored on the controller,
// as the server's handler would), and the controller's own UpdateControllerFromUserSettings, which READS the saved
// settings (input settings, key bindings, input scheme, preferences) into the controller. Nothing is saved.
// What it changes in the game: the controller's ServerSetInputPreferences in this script realm, and its input state.
// Also changed: a check that throws answers {"configured":false,"error":...} (the range's lifecycle needs no reply text
// for a failure; a session's script stage keeps only a reply, so the reason is returned instead of thrown).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const spell=s=>s.split('|').join('');
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
  const local=()=>LibJavascript.GetNetMode(GWorld)===0&&maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))&&
   pc===LibGameplay.GetPlayerController(GWorld,0)&&String(pc).includes(spell('BP_Spectre|Player|Controller_C'))&&!global.Merged;
  if(!pc||!local())throw Error('Original local match controller required');
  let state=global.localMatchInputPreferences;
  if(!state||state.controller!==pc){
   const original=pc.ServerSetInputPreferences,update=pc.updateInputPreferencesFromGameUserSettings;
   if(typeof original!=='function'||typeof update!=='function')throw Error('Original preference handoff unavailable');
   state={controller:pc,original,deliveries:0};
   pc.ServerSetInputPreferences=function(value){
    if(this!==pc||!local())return original.apply(this,arguments);
    if(!value||![0,1,2].includes(value.RecoilBehavior)||typeof value.bRecoilPitchCorrectionEnabled!=='boolean'||
       !Number.isInteger(value.EndWalkWhenFiringBehavior))throw Error('Invalid original input preferences');
    pc.InputPreferences=value;
    state.deliveries++;
   };
   state.dispose=()=>{pc.ServerSetInputPreferences=original;};
   global.localMatchInputPreferences=state;
  }
  pc.UpdateControllerFromUserSettings();
  const settings=USpectreGameUserSettings.Cast(UGameUserSettings.GetGameUserSettings()),active=pc.GetInputPreferences();
  const matches=active.RecoilBehavior===settings.GetRecoilBehavior()&&
   active.bRecoilPitchCorrectionEnabled===settings.GetRecoilPitchCorrectionEnabled()&&
   active.EndWalkWhenFiringBehavior===settings.GetGamepadConfig().EndWalkWhenFiringBehavior;
  if(!matches||state.deliveries===0)throw Error('Original preferences did not reach the local controller');
  return JSON.stringify({installed:true,matchesSaved:true,deliveries:state.deliveries,recoilBehavior:active.RecoilBehavior,pitchCorrection:active.bRecoilPitchCorrectionEnabled});
 }catch(e){return JSON.stringify({installed:false,error:String(e).slice(0,200)});}
})();
