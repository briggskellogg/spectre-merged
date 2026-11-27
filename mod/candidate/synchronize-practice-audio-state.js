// Candidate only: repeat the original controller's audio-state initialization
// after local range setup. Use the actual original phase; never force a combat
// mix, volume, output device, replacement shot sound or synthetic audio event.
// Source: JS_SpectrePlayerController.ReceiveBeginPlay (78860..78861),
// _LibAudio.SetAudioGameplayState/SetAudioMatchState (70276..70351).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||
    pc!==LibGameplay.GetPlayerController(GWorld,0)||!String(pc).includes('ShootingRangeController')||global.Merged)
  throw Error('Original standalone Practice required');
 const gs=LibGameplay.GetGameState(GWorld);
 // The shipped controller reads native properties, not GetRoundState methods.
 if(!gs)throw Error('Original game-state contract unavailable');
 const round=gs.RoundState,match=String(gs.MatchState);
 if(![0,1,3,4,5,6].includes(round)||!['EnteringMap','WaitingToStart','InProgress','WaitingPostMatch','VictoryScreen','LeavingMap','Aborted','None'].includes(match))
  throw Error('Unrecognized original phase; audio state left unchanged');
 LibAudio.SetAudioGameplayState(round);
 LibAudio.SetAudioMatchState(match);
 return JSON.stringify({synchronized:true,round,match,audibilityVerified:false,firingAudioVerified:false});
})();
