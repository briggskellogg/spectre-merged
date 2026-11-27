// Complete only the single-player Practice menu state after confirmed local
// return travel. The offline range has no game-instance completion service.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LibGameplay.GetPlayerController(GWorld,0);
 if(!pc||LibJavascript.GetNetMode(GWorld)!==0||String(pc).includes('ShootingRangeController'))throw new Error('Standalone menu required');
 const lobby=USubsystemBlueprintLibrary.GetLocalPlayerSubsystem(pc,USpectrePragmaLobbySubsystem.StaticClass);
 if(!lobby||!lobby.IsLoggedIn())throw new Error('Logged-in original menu required');
 const current=lobby.LobbyState;
 if(current.LobbyMode!=='tutorial'||current.Map!=='ShootingRange_P'||current.Profile!=='ShootingRange_P'||
    !current.bIsLobbyOwner||current.LobbyPlayers.length!==1||lobby.CanRejoinMatch())
  throw new Error('Single-player local Practice lobby required');
 if(lobby.IsPredictiveServiceRequestInFlight())return JSON.stringify({ready:false,pending:true});
 if(current.LobbyMatchmakingState!==0&&current.LobbyMatchmakingState!==1)
  throw new Error('Unexpected Practice queue state');
 current.LobbyMatchmakingState=0;
 current.bCanStartGame=true;
 lobby.LobbyState=current;
 lobby.BroadcastOnLobbyUpdated();
 return JSON.stringify({ready:lobby.LobbyState.bCanStartGame&&lobby.LobbyState.LobbyMatchmakingState===0});
})();
