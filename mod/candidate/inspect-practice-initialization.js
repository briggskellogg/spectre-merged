// Read-only: identify real runtime bindings before changing initialization.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const r={readOnly:true,errors:{}};
 const read=(n,f)=>{try{r[n]=f();}catch(e){r.errors[n]=String(e);}};
 read('level',()=>LibGameplay.GetCurrentLevelName(GWorld,true));
 read('audioType',()=>typeof LibAudio);
 read('audioUnderscoreType',()=>typeof _LibAudio);
 read('controllerType',()=>typeof JS_SpectrePlayerController);
 read('modeType',()=>typeof JS_ShootingRangeGameMode);
 read('readiness',()=>global.practiceReadinessCandidate?{pending:global.practiceReadinessCandidate.pending,events:global.practiceReadinessCandidate.events}:null);
 const pc=LibGameplay.GetPlayerController(GWorld,0),gs=LibGameplay.GetGameState(GWorld);
 read('phase',()=>({round:gs.RoundState,match:String(gs.MatchState)}));
 read('loadingSubsystemMethods',()=>Object.getOwnPropertyNames(USpectreLoadingScreenSubSystem.prototype));
 read('controller',()=>String(pc));
 read('loading',()=>({required:pc.ShouldShowLoadingScreen(),initialized:pc.bIsPlayerClientFullyInitialized}));
 return JSON.stringify(r);
})();
