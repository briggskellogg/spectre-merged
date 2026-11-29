// The one-shot and looping sounds of every actor's state machine in the standalone
// range. The range setup's step before this one answers the game's question "is this
// operation on the server?" with yes for the player's own two bodies; this step gives
// the same answer for every other owner, as the dedicated server did for every actor,
// and for looping sounds as well. The game's own operations do the rest. A step of the
// range setup from build v65 on (tools/range-setup-manifest.ps1), directly after the
// viewer-sounds step; taken out again by the range's leave handler
// (mod/restore-local-navigation.js). What has been measured with it is recorded in
// FIRST-PRINCIPLES.md (runs trap3, wide1, wide2), not here, so this file does not
// change while a build that loads it is in use. The code is the same as in
// mod/candidate/operation-sounds-wide.js from the first code line on, which
// tools/test-operation-sounds-wide.cjs checks.
//
// What is missing. A state machine's one-shot sound, InstantPlaySoundOperation
// (shipping-bundle.js 73630-73700), plays only where the operation is on the
// server:
//   if (LibJavascript.Object_IsServer(this) && this.SoundEmitter) { ... }  (73673)
// The range setup's step mod/restore-local-operation-sounds.js answers that
// question with yes for operations of the local player's own two bodies, and
// leaves every other owner's operation with the engine's answer. Measured since
// (FIRST-PRINCIPLES.md, run trap2 of November 29, 2026): the engine's answer has
// been "no" in every report so far (already-server 0 in 14 of 14), and when
// Morrgen's trap, an actor of its own, arms, its Active state's activation sound
// (11723, 11725) is asked for and refused: the step counted it as not-local and
// nothing sounded for it.
//
// The game's own, untouched: the operation and everything it does once the test
// passes (73674-73697). A sound for everyone goes to the vision manager's
// PlayInstantSound, which the range setup's world-sounds step plays with the
// client's own branch; a sound for one viewer goes to
// PlayInstantRemoteSound_ToViewer, which the viewer-sounds step plays only when
// that viewer is one of the local player's own bodies. So what one player alone
// may hear is still decided there, not here.
// The stand-in, and what it is based on: the answer to the one question, for
// every owner instead of the player's bodies only. In a standalone game this
// machine runs every actor's state machine, as the dedicated server did (the
// script's own IS_SERVER is true, 7981-7983). When the function below this one
// (the engine's, or the range setup's wrapper around it) answers no for an
// InstantPlaySoundOperation that has a state machine with an owner, the answer
// given is yes. Every other question keeps the answer from below.
// Looping sounds (not with the word 'install-oneshots'). PlayLoopSoundOperation
// (74655-74720) plays where shouldSimulate() says so: where the operation is on
// the server, or else where its emitter's remote role is 2 (74699-74707).
// Measured in run wide1 (November 29, 2026): in a walk of all nine kits three
// kinds of loop operation asked the question six times in all, got no, and
// never asked again, which they would have done on every fixed tick had they
// been playing (74693-74698). Run wide2: with the same yes given to a loop
// operation that has a state machine with an owner, the three start their
// loops and one more loop plays; the operation's own code starts, follows and
// stops its loop through LibAudio as it always did.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord, taken once):
// none or 'install' installs for one-shot and looping sounds,
// 'install-oneshots' for one-shot sounds only; 'report', 'pause', 'resume',
// 'remove'.
// report(): calls, yes-below (the function below already said yes), served
// (answered yes here; served-world and served-viewer split it by where the
// operation sends the sound next), other-object, no-owner, paused, recent (last
// eight: the sound's name, local-only or not, the owner as the engine prints
// it), sounds (up to 24 distinct names served), other-kinds (up to eight
// distinct other askers), served-loop (loop operations answered yes, each
// counted once), loop-questions (all such answers: a playing loop asks on every
// fixed tick), loops (up to 24 distinct loop names), errors. Hyphenated labels on
// purpose: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localOperationSoundsWide;
 if(word==='report')return JSON.stringify(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return JSON.stringify({installed:true,enabled:previous.enabled});}return JSON.stringify({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localOperationSoundsWide=null;return JSON.stringify({removed:!!previous});}
 if(word!=='install'&&word!=='install-oneshots')return JSON.stringify({installed:false,reason:'unknown word'});
 const loopsToo=word!=='install-oneshots';
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION&&previous['loops-too']===loopsToo)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localOperationSoundsWide=null;
 const holder=UJavascriptLibrary,NAME='Object_IsServer';
 // The function in place now: the engine's own, or the range setup's wrapper around it.
 const below=holder[NAME];
 if(typeof below!=='function')throw Error('Original server test unavailable');
 const state={version:VERSION,controller:pc,active:true,enabled:true,'loops-too':loopsToo,'served-loop':0,'loop-questions':0,loops:[],
  calls:0,'yes-below':0,served:0,'served-world':0,'served-viewer':0,'other-object':0,'no-owner':0,paused:0,recent:[],'other-kinds':[],sounds:[],errors:[]};
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 // An InstantPlaySoundOperation, told by what the class itself carries (73630-73697): its play function and its fields.
 const isInstantSound=o=>!!o&&typeof o==='object'&&typeof o.internal_playSound==='function'&&typeof o.playSound==='function'&&('bIsLocalOnly' in o)&&('PlayType' in o)&&('AkAudioEvent' in o);
 // A PlayLoopSoundOperation, told the same way (74655-74720).
 const isLoopSound=o=>!!o&&typeof o==='object'&&typeof o.internal_playSound==='function'&&typeof o.shouldSimulate==='function'&&('LoopSoundId' in o)&&('bShouldFollowEmitter' in o);
 // Loop operations already answered yes: a playing loop asks again on every fixed tick.
 const known=typeof WeakSet==='function'?new WeakSet():new Set();
 const ownerOf=o=>{const machine=o.StateMachine;if(!machine)return null;return machine.OwnerPawn||machine.OwnerActor||null;};
 const soundName=o=>{try{return String(LibJavascript.GetName(o.AkAudioEvent)).slice(0,60);}catch(e){return 'unnamed';}};
 // How the engine prints an object, without the instance number, so that kinds can be told apart.
 const kindOf=o=>{try{return String(o).replace(/_\d+(?=[ \]])/g,'').slice(0,90);}catch(e){return 'unprintable';}};
 const wrapper=function(object){
  const answer=below.apply(this,arguments);
  try{
   state.calls++;
   if(answer===true){state['yes-below']++;return answer;}
   if(!live())return answer;
   if(!isInstantSound(object)){
    if(loopsToo&&isLoopSound(object)){
     if(!state.enabled){state.paused++;return answer;}
     if(!ownerOf(object)){state['no-owner']++;return answer;}
     state['loop-questions']++;
     if(!known.has(object)){
      known.add(object);state['served-loop']++;
      const loopName=String(object.LoopSoundId).slice(0,60);
      if(state.loops.length<24&&state.loops.indexOf(loopName)<0)state.loops.push(loopName);
      if(global.soundCapture)try{global.soundCapture.mark('wide loop '+loopName);}catch(e){}
     }
     return true;
    }
    state['other-object']++;
    if(object&&state['other-kinds'].length<8){const kind=kindOf(object);if(state['other-kinds'].indexOf(kind)<0)state['other-kinds'].push(kind);}
    return answer;
   }
   if(!state.enabled){state.paused++;return answer;}
   const owner=ownerOf(object);
   if(!owner){state['no-owner']++;return answer;}
   state.served++;
   // A sound for one viewer goes on to the viewer-sounds step, any other to the world-sounds step (73692-73697).
   state[object.bIsLocalOnly?'served-viewer':'served-world']++;
   const name=soundName(object);
   if(state.sounds.length<24&&state.sounds.indexOf(name)<0)state.sounds.push(name);
   state.recent.push({sound:name,'local-only':!!object.bIsLocalOnly,owner:kindOf(owner)});
   if(state.recent.length>8)state.recent.shift();
   if(global.soundCapture)try{global.soundCapture.mark('wide sound '+name);}catch(e){}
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
  for(const k of ['active','enabled','loops-too','calls','yes-below','served','served-world','served-viewer','served-loop','loop-questions','other-object','no-owner','paused'])r[k]=state[k];
  r.recent=state.recent.slice();r.sounds=state.sounds.slice();r.loops=state.loops.slice();r['other-kinds']=state['other-kinds'].slice();r.errors=state.errors.slice(-6);
  return r;
 };
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 state.dispose=function(){
  state.active=false;
  // What was below comes back only if this wrapper is still the one in place.
  try{
   if(holder[NAME]===wrapper){
    if(own&&before)Object.defineProperty(holder,NAME,before);
    else delete holder[NAME];
   }
  }catch(e){fail(e);}
 };
 global.localOperationSoundsWide=state;
 return JSON.stringify({installed:true,candidate:true,version:VERSION,'own-function':own,'loops-too':loopsToo});
})();
