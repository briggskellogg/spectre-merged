// Unattended sessions only. Starts Practice from the main menu through the same
// lobby calls the menu's own Practice selection and START button make
// (LobbySwitcher.switchToLobbyMode for Practice, then, as the play button does
// for the Practice and Custom modes, StartCustomGame), so an unattended run
// follows the path the player takes. The first version called StartMatchmaking,
// which the menu only uses for the queued modes: the range still loaded, but the
// lobby was left with a request in flight and the return to the menu never
// completed (measured November 27, 2026).
// the local backend queues the request and the launcher performs the travel.
// Progress is kept in global.autoPractice and read with read-practice-start.js.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const status=global.autoPractice={step:'begin',started:Date.now(),log:[]};
 const say=(step,detail)=>{status.step=step;status.log.push([Date.now()-status.started,step,detail===undefined?'':String(detail).slice(0,160)]);};
 const fail=(why)=>{status.error=String(why).slice(0,200);say('error',why);return JSON.stringify(status);};
 try{
  const pc=LibGameplay.GetPlayerController(GWorld,0);
  if(!pc||String(pc).includes('ShootingRangeController')||LibJavascript.GetNetMode(GWorld)!==0)return fail('Main menu required');
  const lobby=USubsystemBlueprintLibrary.GetLocalPlayerSubsystem(pc,USpectrePragmaLobbySubsystem.StaticClass);
  if(!lobby||!lobby.IsLoggedIn())return fail('Not logged in');
  if(lobby.IsPredictiveServiceRequestInFlight())return fail('A lobby request is already in flight');
  const describe=()=>{const s=lobby.LobbyState;return {mode:s.LobbyMode,map:s.Map,profile:s.Profile,config:s.MatchConfigName,inLobby:s.bInLobby,canStart:s.bCanStartGame,matchmaking:s.LobbyMatchmakingState,players:s.LobbyPlayers.length};};
  status.before=describe();
  const error=e=>{try{return e&&(e.Message&&e.Message.ToString?e.Message.ToString():JSON.stringify(e));}catch(x){return String(e);}};
  const start=()=>{
   status.ready=describe();say('starting');
   lobby.StartCustomGame(()=>say('start-predicted'),(ok,e)=>{status.startResult=!!ok;say(ok?'started':'start-failed',ok?'':error(e));if(!ok)status.error='StartCustomGame failed: '+error(e);},()=>{status.error='StartCustomGame aborted';say('start-aborted');});
  };
  const s=lobby.LobbyState;
  if(s.LobbyMode==='tutorial'&&s.Map==='ShootingRange_P'&&s.Profile==='ShootingRange_P'){start();return JSON.stringify(status);}
  // The lobby is not on Practice yet: select it the way the menu does.
  const config=lobby.GetModeConfig('ShootingRange');
  if(!config||!config.MapList||!config.MapList.length)return fail('No ShootingRange mode config');
  const map=config.MapList[0];
  say('selecting-practice',map);
  lobby.SetLobbyData(map,'ShootingRange',lobby.DefaultOvertimeType,lobby.BestPingRegion,'tutorial',map,lobby.DefaultUseTeamMmr,
   ()=>say('select-predicted'),
   (ok,e)=>{
    if(!ok){status.error='SetLobbyData failed: '+error(e);say('select-failed',error(e));return;}
    say('selected');
    // Attackers: team index 0, sent as index + 1, as the menu does.
    lobby.SetLobbyPlayerData(1,()=>{},(teamOk,te)=>{if(!teamOk){status.error='SetLobbyPlayerData failed: '+error(te);say('team-failed',error(te));return;}say('team-set');start();},()=>{status.error='team change aborted';say('team-aborted');});
   },
   ()=>{status.error='SetLobbyData aborted';say('select-aborted');});
  return JSON.stringify(status);
 }catch(e){return fail(e);}
})();
