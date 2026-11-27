// Keep the unfinished separate tutorial inaccessible from the training range.
// Close the authored door through its original state machine. Only its entrance
// triggers are disabled; range movement, collision geometry and physics stay native.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||global.Merged)throw Error('Original standalone range required');
 const all=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AActor).OutActors);
 const portals=all.filter(a=>String(a).startsWith('[BP_Tutorial_Waypoint_2 -'));
 const doors=all.filter(a=>String(a).startsWith('[BP_Tutorial_Door -'));
 if(portals.length!==1||doors.length!==1)throw Error('Original tutorial entrance identity mismatch');
 const portal=portals[0],door=doors[0];
 if(!door.BoxTrigger||!door.BoxTrigger_backside||typeof door.SetDoorClosed!=='function')throw Error('Original tutorial door contract unavailable');
 portal.SetActorEnableCollision(false);portal.SetActorHiddenInGame(true);
 door.BoxTrigger.SetGenerateOverlapEvents(false);door.BoxTrigger_backside.SetGenerateOverlapEvents(false);
 door.SetDoorClosed(true);
 if(portal.GetActorEnableCollision()||!door.IsDoorClosed())throw Error('Tutorial entrance did not close');
 return JSON.stringify({configured:true,tutorialEnabled:LibGameplay.GetGameState(GWorld).IsTutorialEnabled(),portalCollision:portal.GetActorEnableCollision(),doorClosed:door.IsDoorClosed()});
})();
