// The one-shot sounds of state-machine operations on the player's own bodies in the
// standalone range: the body swap's transfer sound and others like it. The dedicated
// server ran these operations for every body; here the question "is this the server?"
// is answered true for them, and the game's own operation does the rest. A step of the
// range setup from build v60 on (tools/range-setup-manifest.ps1); taken out again by
// the range's leave handler (mod/restore-local-navigation.js). What has been measured
// with it is recorded in FIRST-PRINCIPLES.md, not here, so this file does not change
// while a build that loads it is in use. The full reasoning, with line references, is
// in mod/candidate/operation-sounds.js; the code is the same as there from the first
// code line on, which tools/test-operation-sounds.cjs checks.
//
// What is missing. A state machine's one-shot sound, InstantPlaySoundOperation
// (shipping-bundle.js 73630-73700), plays only where the operation is on the
// server:
//   if (LibJavascript.Object_IsServer(this) && this.SoundEmitter) { ... }  (73673)
// On the original game the server ran the state machines of every body, so it
// made that call for the player's own abilities too and the sound came back to
// the player's client. Here the player's two bodies carry Role 2
// (mod/configure-native-local.js), there is one copy of each state machine, and
// for it the test is false: nobody plays the sound. Measured in runs listen1
// and swap1 (November 28, 2026): the body swap, whose transfer sound is such an
// operation (19454, local only, 2D), is silent, and during two swaps the vision
// manager's to-viewer function was not called once
// (logs/feel-swap1-script-4-viewer-sounds-report.json, calls 0). Which of the
// two halves of the test fails was not measured; the counters here show it.
//
// The game's own, untouched: the operation and everything it does once the
// test passes (it builds the options and calls the vision manager, 73674-73697).
// From there the two hops that are already stood in for take over: a sound for
// one viewer is played by mod/candidate/viewer-sounds.js with the client's own
// PlayInstantLocalSound, and a world sound by the world-sounds step of the
// range setup with the client branch of PlayInstantSound.
// The stand-in, and what it is based on: the answer to that one question. When
// LibJavascript.Object_IsServer is asked about an InstantPlaySoundOperation
// whose state machine belongs to one of the local player's own bodies, and the
// original answers false, the answer given is true: in a standalone game this
// machine is the server for the player's bodies as it is for everything else
// (the script's own IS_SERVER is true, 7981-7983). Every other question gets
// the original's answer: other objects (the two other callers, 34648 and 74703,
// ask about other kinds of object) and operations of other owners.
// Not done here: PlayLoopSoundOperation (74699-74707), which has the same test
// and a second way in; nothing has measured a missing loop from it yet.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord): none or
// 'install' installs; 'report', 'pause', 'resume', 'remove'.
// report(): calls, already-server (the original said true), served (answered
// true here), other-object, not-local, paused, recent (last eight: the sound's
// name, local-only or not), errors. Hyphenated labels on purpose: the engine
// rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 // The word is taken once: one left behind by an earlier script stage must not turn a later plain run of this
 // file (the range setup's) into anything but an install.
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localOperationSounds;
 if(word==='report')return JSON.stringify(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return JSON.stringify({installed:true,enabled:previous.enabled});}return JSON.stringify({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localOperationSounds=null;return JSON.stringify({removed:!!previous});}
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localOperationSounds=null;
 const holder=UJavascriptLibrary,NAME='Object_IsServer';
 const original=holder[NAME];
 if(typeof original!=='function')throw Error('Original server test unavailable');
 const state={version:VERSION,controller:pc,active:true,enabled:true,
  calls:0,'already-server':0,served:0,'other-object':0,'not-local':0,paused:0,recent:[],errors:[]};
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 // The local player's own bodies: each avatar state's pawn (AvatarStates 8506, getPawn 8254) and the player state's
 // avatar pawn (getAvatarPawn 8527).
 const localPawns=()=>{
  const pawns=[];
  try{for(const avatar of Array.from(ps.AvatarStates||[])){try{const p=avatar&&avatar.getPawn();if(p&&pawns.indexOf(p)<0)pawns.push(p);}catch(e){}}}catch(e){}
  try{const p=ps.getAvatarPawn();if(p&&pawns.indexOf(p)<0)pawns.push(p);}catch(e){}
  return pawns;
 };
 // An InstantPlaySoundOperation, told by what the class itself carries (73630-73697): its play function and its fields.
 const isInstantSound=o=>!!o&&typeof o==='object'&&typeof o.internal_playSound==='function'&&typeof o.playSound==='function'&&('bIsLocalOnly' in o)&&('PlayType' in o)&&('AkAudioEvent' in o);
 const ownerOf=o=>{const machine=o.StateMachine;if(!machine)return null;return machine.OwnerPawn||machine.OwnerActor||null;};
 const soundName=o=>{try{return String(LibJavascript.GetName(o.AkAudioEvent)).slice(0,60);}catch(e){return 'unnamed';}};
 const wrapper=function(object){
  const answer=original.apply(this,arguments);
  try{
   state.calls++;
   if(answer===true){state['already-server']++;return answer;}
   if(!live())return answer;
   if(!isInstantSound(object)){state['other-object']++;return answer;}
   if(!state.enabled){state.paused++;return answer;}
   const owner=ownerOf(object);
   if(!owner||localPawns().indexOf(owner)<0){state['not-local']++;return answer;}
   state.served++;
   state.recent.push({sound:soundName(object),'local-only':!!object.bIsLocalOnly,emitter:!!object.SoundEmitter});
   if(state.recent.length>8)state.recent.shift();
   return true;
  }catch(e){fail(e);return answer;}
 };
 let own=false,before=null;
 try{
  own=Object.prototype.hasOwnProperty.call(holder,NAME);
  before=own?Object.getOwnPropertyDescriptor(holder,NAME):null;
  Object.defineProperty(holder,NAME,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
  if(holder[NAME]!==wrapper)throw Error('the library did not take the wrapper');
 }catch(e){
  return JSON.stringify({installed:false,reason:String(e).slice(0,160)});
 }
 state.report=function(){
  const r={installed:true};
  for(const k of ['active','enabled','calls','already-server','served','other-object','not-local','paused'])r[k]=state[k];
  r.recent=state.recent.slice();r.errors=state.errors.slice(-6);
  return r;
 };
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 state.dispose=function(){
  state.active=false;
  // The original comes back only if this wrapper is still the one in place.
  try{
   if(holder[NAME]===wrapper){
    if(own&&before)Object.defineProperty(holder,NAME,before);
    else delete holder[NAME];
   }
  }catch(e){fail(e);}
 };
 global.localOperationSounds=state;
 return JSON.stringify({installed:true,candidate:true,version:VERSION,'own-function':own});
})();
