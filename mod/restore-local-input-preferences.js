// Recover the missing local delivery of the original preference RPC. The
// shipped update method constructs the original FPlayerInputPreferences;
// retain authored weapon recoil/springs and the user's saved settings.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 const local=()=>LibJavascript.GetNetMode(GWorld)===0&&LibGameplay.GetCurrentLevelName(GWorld,true)==='ShootingRange_P'&&
  pc===LibGameplay.GetPlayerController(GWorld,0)&&!global.Merged;
 if(!pc||!local())throw Error('Original local Practice controller required');
 let state=global.localInputPreferences;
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
  global.localInputPreferences=state;
 }
 // The standalone authority path skipped the original local-player setup.
 // Reapply the shipped controller initializer now that it owns the local view:
 // saved input settings, keybindings, input scheme, preferences and glyphs.
 pc.UpdateControllerFromUserSettings();
 const settings=USpectreGameUserSettings.Cast(UGameUserSettings.GetGameUserSettings()),active=pc.GetInputPreferences();
 const matches=active.RecoilBehavior===settings.GetRecoilBehavior()&&
  active.bRecoilPitchCorrectionEnabled===settings.GetRecoilPitchCorrectionEnabled()&&
  active.EndWalkWhenFiringBehavior===settings.GetGamepadConfig().EndWalkWhenFiringBehavior;
 if(!matches||state.deliveries===0)throw Error('Original preferences did not reach the local controller');
 return JSON.stringify({installed:true,matchesSaved:true,deliveries:state.deliveries,recoilBehavior:active.RecoilBehavior,pitchCorrection:active.bRecoilPitchCorrectionEnabled});
})();
