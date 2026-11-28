// World and ability sounds in the standalone range: the game's own sound calls are
// made the way a client makes them. A step of the range setup from build v60 on
// (tools/range-setup-manifest.ps1); taken out again by the range's leave handler
// (mod/restore-local-navigation.js). What has been measured with it is recorded in
// FIRST-PRINCIPLES.md, not here, so this file does not change while a build that
// loads it is in use. The code is the same, from the first code line on, as
// mod/candidate/world-sounds.js; tools/test-world-sounds.cjs checks it.
//
// What is missing. Almost every sound in the world (a grenade's bounce and
// explosion, an ability's deploy sound and loop, the puck's landing, the sounds
// of state machines and of gameplay cues) is played by the game's script through
// six functions of the vision manager, for example (shipping-bundle.js 70018):
//     visionManagerSubsystem.PlaySound(Entry_1.IS_SERVER, viewable, options, rpcComponent, force3P)
// Read in the image (tools/pending/presentation/sounds.md, section 1.2): each of
// the six plays the sound only on its client branch, when the first argument is
// false; with true they do nothing, because the branch that sent the sound to
// the players was the dedicated server's and is not in the client. In standalone
// the script's IS_SERVER is true (7981-7983), so every such call is silent. The
// player's report matches: interface sounds play, ability and world sounds do not.
//
// What this does. In the standalone range it passes false in that first
// argument, the value a client passes, so the client branch that is in the image
// runs: the game's own sound database, 1P or 3P choice, position and playing id.
// Where the caller handed over no RPC component (the native test wants one) it
// supplies the local controller's, the component the game's own playSound uses
// (70007). Nothing else is changed and no sound is chosen here.
// Stand-in parts: the decision that in standalone the local machine is the one
// client; and that the local player hears every such sound, where the server
// would have chosen the listeners by what each could perceive.
// Not covered (other missing pieces, see sounds.md section 4): sounds sent to one
// viewer or one team, team voice lines, and eight native sounds skipped on
// authority.
//
// The six functions and the position of the RPC component in their arguments
// (sounds.md, the table in 1.2; calls at 70018, 70023, 70133-70216, 70088-70112,
// 73693-73696, 74895-74904):
//   PlaySound, PlayInstantSound, StartLoopingSound, UpdateLoopingSound  (third)
//   StopLoopingSound, StopOneShotSound                                  (second)
// They are methods of USpectreVisionManagerWorldSubsystem; the wrappers go on its
// prototype, where the game's script itself adds functions to native classes
// (8380, 9599). A wrapper always calls the original; if anything in the wrapper
// fails the call goes through unchanged.
//
// pause() and resume() switch the change off and on without removing anything
// (for a test that wants to see the game as it is). report(): per function, how
// often it was called, how often the first argument was changed, how often an
// RPC component was supplied, and how often a playing id came back (played) or
// did not (silent). Labels are plain words on purpose: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localWorldSounds;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localWorldSounds=null;
 if(typeof USpectreVisionManagerWorldSubsystem==='undefined'||!USpectreVisionManagerWorldSubsystem.prototype)throw Error('Original vision manager class unavailable');
 const holder=USpectreVisionManagerWorldSubsystem.prototype;
 // [label for the report, the game's function, position of the RPC component]
 const plan=[['play','PlaySound',3],['instant','PlayInstantSound',3],['loop-start','StartLoopingSound',3],['loop-update','UpdateLoopingSound',3],['loop-stop','StopLoopingSound',2],['one-shot-stop','StopOneShotSound',2]];
 const state={version:VERSION,controller:pc,active:true,enabled:true,wrapped:[],missing:[],counts:{},errors:[]};
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const live=()=>state.active&&state.enabled&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const localRpc=()=>{
  let controller=null;
  try{controller=LibScript.GetLocalPlayerControllerIfExists();}catch(e){}
  if(!controller)controller=pc;
  return controller.VisionManagerRPCComponent||null;
 };
 const records=[];
 for(const [label,name,rpcAt] of plan){
  let original=null;
  try{original=holder[name];}catch(e){fail(e);}
  if(typeof original!=='function'){state.missing.push(label);continue;}
  const count=state.counts[label]={calls:0,changed:0,'rpc-supplied':0,played:0,silent:0};
  const wrapper=function(){
   let args=arguments;
   try{
    count.calls++;
    if(arguments[0]===true&&live()){
     const copy=Array.prototype.slice.call(arguments);
     copy[0]=false;
     if(copy.length>rpcAt&&(copy[rpcAt]===null||copy[rpcAt]===undefined)){
      const rpc=localRpc();
      if(rpc){copy[rpcAt]=rpc;count['rpc-supplied']++;}
     }
     args=copy;count.changed++;
    }
   }catch(e){fail(e);args=arguments;}
   const result=original.apply(this,args);
   try{
    const id=result&&typeof result==='object'?result.$:result;
    if(typeof id==='number'){if(id!==0)count.played++;else count.silent++;}
   }catch(e){}
   return result;
  };
  try{
   const own=Object.prototype.hasOwnProperty.call(holder,name);
   const before=own?Object.getOwnPropertyDescriptor(holder,name):null;
   Object.defineProperty(holder,name,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
   if(holder[name]!==wrapper)throw Error('the class did not take the wrapper for '+label);
   records.push({name,wrapper,own,before});state.wrapped.push(label);
  }catch(e){fail(e);state.missing.push(label);}
 }
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 state.report=function(){
  return {active:state.active,enabled:state.enabled,wrapped:state.wrapped.slice(),missing:state.missing.slice(),
   counts:JSON.parse(JSON.stringify(state.counts)),errors:state.errors.slice(-6)};
 };
 state.dispose=function(){
  state.active=false;
  // Each original comes back only where this wrapper is still the one in place.
  for(const r of records.splice(0)){
   try{
    if(holder[r.name]!==r.wrapper)continue;
    if(r.own&&r.before)Object.defineProperty(holder,r.name,r.before);
    else delete holder[r.name];
   }catch(e){fail(e);}
  }
 };
 global.localWorldSounds=state;
 return JSON.stringify({installed:state.wrapped.length>0,candidate:true,version:VERSION,wrapped:state.wrapped,missing:state.missing});
})();
