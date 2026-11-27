// Hide unavailable online chat in the local menu/range. Preserve the original
// widget and settings; don't pretend that an online voice session is connecting.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const local=()=>LibJavascript.GetNetMode(GWorld)===0&&['MainMenu','ShootingRange_P'].includes(LibGameplay.GetCurrentLevelName(GWorld,true));
 if(!local())throw Error('Local menu or practice required');
 const state=global.localOfflineUI||{hidden:0};
 if(!state.progressionPanels)state.progressionPanels=new Set();
 if(!global.localOfflineUI){
 const proto=ChatWidget.prototype,original={Construct:proto.Construct,UpdateConnectionStatus:proto.UpdateConnectionStatus,focus:proto.focus};
 if(Object.values(original).some(fn=>typeof fn!=='function'))throw Error('Original chat widget contract unavailable');
 const hide=w=>{w.ReconnectBorder.SetVisibility(1);w.Entry.SetVisibility(1);w.Log.SetVisibility(1);w.SetVisibility(1);state.hidden++;};
 proto.Construct=function(){const result=original.Construct.apply(this,arguments);if(local())hide(this);return result;};
 proto.UpdateConnectionStatus=function(){if(local()){hide(this);return;}return original.UpdateConnectionStatus.apply(this,arguments);};
 proto.focus=function(){if(local())return;return original.focus.apply(this,arguments);};
 for(const widget of UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],ChatWidget.GetDefaultObject().GetClass(),false).FoundWidgets)hide(widget);
 global.localOfflineUI=state;
 }
 if(!state.pauseInstalled){
  const pause=JS_InGamePauseMenu.prototype,construct=pause.Construct,populate=pause.populateMatchType;
  if(typeof construct!=='function'||typeof populate!=='function')throw Error('Original pause menu contract unavailable');
  const practice=()=>local()&&LibGameplay.GetCurrentLevelName(GWorld,true)==='ShootingRange_P';
  const adapt=w=>{if(!practice())return;w.CopyMatchIdOverlay.SetVisibility(1);w.MatchTypeText.SetText(NONLOCTEXT('LOCAL'));};
  pause.Construct=function(){const result=construct.apply(this,arguments);adapt(this);return result;};
  pause.populateMatchType=function(){const result=populate.apply(this,arguments);adapt(this);return result;};
  for(const widget of UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],JS_InGamePauseMenu.GetDefaultObject().GetClass(),false).FoundWidgets)adapt(widget);
  state.pauseInstalled=true;
 }
 if(state.progressionVersion!==3){
  // Practice has no online contracts, match XP or endorsement rewards. The
  // stock lobby updater makes these panels visible for Practice even when the
  // progression tabs are disabled, exposing default design-time text on return.
  const adapt=w=>{if(!local())return;for(const key of ['LobbyContractsUpNextWidget','EndorsementLevelProgression','BattlepassBox']){
   const panel=w[key];if(!panel)continue;
   state.progressionPanels.add(panel); // Retain the JS wrapper and its scoped method.
   // The screen's native delegates already captured its original handlers before
   // installation. Restrict only these panel instances so later original lobby
   // callbacks cannot reveal unavailable progression or default template text.
   if(!panel.localProgressionRestriction){
    const visibility=panel.SetVisibility;
    panel.SetVisibility=function(value){return visibility.call(this,local()?1:value);};
    panel.localProgressionRestriction=true;
   }
   panel.SetIsEnabled(false);panel.SetVisibility(1);
  }};
  const contracts=JS_LobbyContractsUpNextWidget.prototype,open=contracts.handleOpenContracts;
  if(typeof open!=='function')throw Error('Original contracts action unavailable');
  contracts.handleOpenContracts=function(){if(local())return;return open.apply(this,arguments);};
  state.restrictProgression=adapt;
  state.progressionInstalled=true;state.progressionVersion=3;
 }
 // The menu container exists before its asynchronous Play screen finishes
 // constructing. The launcher retries this initialization until the real
 // player-owned screen exists; never treat an empty widget list as ready.
 const owner=LibGameplay.GetPlayerController(GWorld,0);
 const screens=Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],JS_MainMenuPlayScreen.GetDefaultObject().GetClass(),false).FoundWidgets).filter(w=>w&&w.GetOwningPlayer()===owner&&w.LobbyContractsUpNextWidget);
 for(const widget of screens)state.restrictProgression(widget);
 // Standalone startup can leave the audio engine's current configuration unset
 // even though the original saved preference is valid. Apply that exact saved
 // value through the original setter; never overwrite an active choice.
 const audio=USpectreAudioSettings.GetDefaultObject();
 if(!audio.CurrentAudioOutputConfigurationTag.isValid()){
  const settings=USpectreGameUserSettings.Cast(UGameUserSettings.GetGameUserSettings()),saved=settings.GetAudioOutputConfigurationTag();
  if(saved.isValid()){
   audio.SetAudioOutputConfiguration(saved);
   state.audioApplied=audio.CurrentAudioOutputConfigurationTag.isValid();
   if(state.audioApplied)for(const widget of UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],SettingsWidgetBase.GetDefaultObject().GetClass(),false).FoundWidgets){
    if(widget.SettingEntry&&widget.SettingEntry.Id==='Audio Output Configuration')widget.refreshDisplay(widget.SettingEntry);
   }
  }
 }
 return JSON.stringify({installed:true,menuReady:LibGameplay.GetCurrentLevelName(GWorld,true)!=='MainMenu'||screens.length>0,restrictedScreens:screens.length,hidden:state.hidden,pauseInstalled:state.pauseInstalled,progressionInstalled:state.progressionInstalled,audioApplied:!!state.audioApplied});
})();
