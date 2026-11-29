// Sounds meant for one player only, in the standalone range: when the game asks the
// vision manager to send a sound to a viewer who is one of the local player's own
// bodies, it is played here with the function a client played it with when the
// server's message arrived. A step of the range setup from build v60 on
// (tools/range-setup-manifest.ps1); taken out again by the range's leave handler
// (mod/restore-local-navigation.js). What has been measured with it is recorded in
// FIRST-PRINCIPLES.md, not here, so this file does not change while a build that
// loads it is in use. The full reasoning, with line references, is in
// mod/candidate/viewer-sounds.js; the code is the same as there from the first code
// line on, which tools/test-viewer-sounds.cjs checks.
//
// What is missing. Some sounds are meant for one player only: the body swap's
// transfer sound (shipping-bundle.js 19454), and in other kits the Seeker, the
// RC car and others. Their state operation, InstantPlaySoundOperation
// (73630-73700), runs on the server and, when it is "local only", asks the
// vision manager to send the sound to that one viewer's client:
//   visionManagerSubsystem.PlayInstantRemoteSound_ToViewer(true, visionComponent,
//       viewerComponent, instantPlayOptions)                           (73693)
// where viewerComponent is the owning pawn's GetVisionManagerViewerComponent()
// (73692). In the client that function's native body is empty (read in the
// image, tools/pending/presentation/sounds.md 1.3 and R2), so in a standalone
// game, where the script is server and client at once, nothing plays. Measured
// in run listen1 (November 28, 2026): the swap happened twice (the camera
// travelled to the other body and back) and the engine's own recording holds
// no sound after either.
//
// The game's own, untouched: the operation, its options (event path, place,
// sound type 8, 9 or 10), and the function a client played such a sound with
// when the server's message arrived: PlayInstantLocalSound(options) on the same
// subsystem (the receiving end ClientCallPlayInstantSound calls it, image
// +0x341e1a0 to +0x341e1c6, sounds.md R2; the script itself uses it for local
// sounds at 70082).
// The stand-in, and what it is based on: only the hop between the two. When
// the function is called as the server (first argument true) for a viewer
// component that belongs to one of the local player's own bodies, the sound is
// played here with PlayInstantLocalSound and the same options. For any other
// viewer, or with no viewer, the call goes to the original untouched (which
// does nothing): another player's private sound is not played here.
// Not known: whether the server chose the viewer differently in some case.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord): none or
// 'install' installs; 'report', 'pause', 'resume', 'remove'.
// report(): calls, served, played (a playing id came back), silent (id 0),
// not-server, no-viewer, not-local, paused, recent (last eight: event, id),
// errors. Hyphenated labels on purpose: the engine rewrites reflected names in
// script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 // The word is taken once: one left behind by an earlier script stage must not turn a later plain run of this
 // file (the range setup's) into anything but an install.
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localViewerSounds;
 if(word==='report')return JSON.stringify(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return JSON.stringify({installed:true,enabled:previous.enabled});}return JSON.stringify({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localViewerSounds=null;return JSON.stringify({removed:!!previous});}
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localViewerSounds=null;
 if(typeof USpectreVisionManagerWorldSubsystem==='undefined'||!USpectreVisionManagerWorldSubsystem.prototype)throw Error('Original vision manager class unavailable');
 const holder=USpectreVisionManagerWorldSubsystem.prototype,NAME='PlayInstantRemoteSound_ToViewer';
 const original=holder[NAME];
 if(typeof original!=='function'||typeof holder.PlayInstantLocalSound!=='function')throw Error('Original to-viewer or local sound function unavailable');
 const state={version:VERSION,controller:pc,active:true,enabled:true,
  calls:0,served:0,played:0,silent:0,'not-server':0,'no-viewer':0,'not-local':0,paused:0,recent:[],errors:[]};
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 // The viewer components of the local player's own bodies: each avatar state's pawn (AvatarStates 8506, getPawn 8254)
 // and the player state's avatar pawn (getAvatarPawn 8527), through the accessor the operation itself uses (73692).
 const localViewers=()=>{
  const pawns=[],found=[];
  try{for(const avatar of Array.from(ps.AvatarStates||[])){try{const p=avatar&&avatar.getPawn();if(p&&pawns.indexOf(p)<0)pawns.push(p);}catch(e){}}}catch(e){}
  try{const p=ps.getAvatarPawn();if(p&&pawns.indexOf(p)<0)pawns.push(p);}catch(e){}
  for(const p of pawns){try{const v=p.GetVisionManagerViewerComponent();if(v)found.push(v);}catch(e){}}
  return found;
 };
 const eventName=options=>{try{const path=String(options.AkEvent_Path);return path.slice(path.lastIndexOf('.')+1).slice(0,60);}catch(e){return 'unnamed';}};
 const wrapper=function(isServer,visionComponent,viewerComponent,options){
  let serve=false;
  try{
   state.calls++;
   if(!live())serve=false;
   else if(!state.enabled)state.paused++;
   else if(isServer!==true)state['not-server']++;
   else if(!viewerComponent)state['no-viewer']++;
   else if(localViewers().indexOf(viewerComponent)<0)state['not-local']++;
   else serve=true;
  }catch(e){fail(e);serve=false;}
  if(!serve)return original.apply(this,arguments);
  try{
   const result=this.PlayInstantLocalSound(options);
   state.served++;
   const id=result&&typeof result==='object'?result.$:result;
   if(typeof id==='number'){if(id!==0)state.played++;else state.silent++;}
   state.recent.push({event:eventName(options),id:typeof id==='number'?id:String(typeof result)});
   if(state.recent.length>8)state.recent.shift();
   if(global.soundCapture)try{global.soundCapture.mark('viewer sound '+eventName(options));}catch(e){}
   return result;
  }catch(e){fail(e);return original.apply(this,arguments);}
 };
 let own=false,before=null;
 try{
  own=Object.prototype.hasOwnProperty.call(holder,NAME);
  before=own?Object.getOwnPropertyDescriptor(holder,NAME):null;
  Object.defineProperty(holder,NAME,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
  if(holder[NAME]!==wrapper)throw Error('the class did not take the wrapper');
 }catch(e){
  return JSON.stringify({installed:false,reason:String(e).slice(0,160)});
 }
 state.report=function(){
  const r={installed:true};
  for(const k of ['active','enabled','calls','served','played','silent','not-server','no-viewer','not-local','paused'])r[k]=state[k];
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
 global.localViewerSounds=state;
 return JSON.stringify({installed:true,candidate:true,version:VERSION});
})();
