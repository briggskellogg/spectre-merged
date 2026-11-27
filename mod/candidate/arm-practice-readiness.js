// Arm in the real Practice realm: map travel discards menu-realm JS hooks.
// The desktop launcher uses this while completing recovery initialization.
// Preserve other original input-disable reasons and release only our own reason.
// Hooks are synchronous original lifecycle boundaries, not a polling/input loop.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const level=()=>LibGameplay.GetCurrentLevelName(GWorld,true);
 if(LibJavascript.GetNetMode(GWorld)!==0||!['MainMenu','ShootingRange_P'].includes(level()))throw Error('Standalone menu or Practice required');
 const reason='SpectreMerged.PracticeInitialization';
 let state=global.practiceReadinessCandidate;
 if(!state){
  state={controller:null,pending:false,blocked:false,loadingQueries:0,events:[],errors:[]};
  const append=(list,value)=>{list.push(value);if(list.length>12)list.shift();};
  const local=pc=>state.pending&&LibJavascript.GetNetMode(GWorld)===0&&level()==='ShootingRange_P'&&
   pc===LibGameplay.GetPlayerController(GWorld,0)&&String(pc).includes('ShootingRangeController')&&!global.Merged;
  state.hold=function(pc){
   if(!local(pc))return false;
   for(const method of ['SetMovementInputAllowed','SetWeaponInputAllowed','SetAbilityInputAllowed'])
    if(typeof pc[method]!=='function')throw Error('Original input contract unavailable: '+method);
   state.controller=pc;
   pc.SetMovementInputAllowed(false,reason);pc.SetWeaponInputAllowed(false,reason);pc.SetAbilityInputAllowed(false,reason);
   state.blocked=true;append(state.events,'held');return true;
  };
  const hooks=[
   [JS_SpectrePlayerController.prototype,'ReceiveBeginPlay',function(){return this;}],
   [JS_SpectrePlayerController.prototype,'ReceivePossess',function(){return this;}],
   [JS_ShootingRangeGameMode.prototype,'K2_OnHandleMatchHasStarted',()=>LibGameplay.GetPlayerController(GWorld,0)]
  ];
  // Check all methods before changing any prototypes.
  for(const [proto,name] of hooks)if(typeof proto[name]!=='function')throw Error('Original lifecycle contract unavailable: '+name);
  const controllerProto=JS_SpectrePlayerController.prototype,originalLoading=controllerProto.ShouldShowLoadingScreen;
  if(typeof originalLoading!=='function')throw Error('Original loading-screen readiness contract unavailable');
 // The shipped controller already participates in the original loading screen
  // (shipping-bundle.js 79458..79463). Extend its readiness predicate only;
  // never create an overlay, force-hide the screen or change initialization flags.
  controllerProto.ShouldShowLoadingScreen=function(){
   const original=originalLoading.apply(this,arguments);
   if(local(this)){state.loadingQueries++;return true;}
   return original;
  };
  for(const [proto,name,getController] of hooks){
   const original=proto[name];
   proto[name]=function(){
    const result=original.apply(this,arguments);
    try{state.hold(getController.call(this));}catch(error){append(state.errors,String(error));throw error;}
    return result;
   };
  }
  state.release=function(pc){
   if(!state.pending||!state.blocked||state.controller!==pc||!local(pc)||state.errors.length)throw Error('Readiness ownership or initialization failed');
   pc.SetAbilityInputAllowed(true,reason);pc.SetWeaponInputAllowed(true,reason);pc.SetMovementInputAllowed(true,reason);
   state.pending=false;state.blocked=false;append(state.events,'released');
  };
  global.practiceReadinessCandidate=state;
 }
 if(state.pending)throw Error('Practice initialization already pending');
 state.pending=true;state.blocked=false;state.controller=null;state.loadingQueries=0;state.errors=[];state.events=[];
 if(level()==='ShootingRange_P')state.hold(LibGameplay.GetPlayerController(GWorld,0));
 return JSON.stringify({installed:true,pending:state.pending,blocked:state.blocked,preTravelGuard:false,liveVerified:false});
})();
