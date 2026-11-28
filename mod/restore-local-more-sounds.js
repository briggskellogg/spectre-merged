// More sounds in the standalone range. It stands in for three script functions
// that are empty in the client: sounds for one viewer or team, team voice lines,
// and loading the kit's sound set. A step of the range setup from build v60 on
// (tools/range-setup-manifest.ps1); taken out again by the range's leave handler
// (mod/restore-local-navigation.js). What has been measured with it is recorded in
// FIRST-PRINCIPLES.md, not here, so this file does not change while a build that
// loads it is in use. The full reasoning, with line references, is in
// mod/candidate/more-sounds.js; the code is the same as there from the first code
// line on, which tools/test-more-sounds.cjs checks.
//
// What is missing. Three kinds of sound reach nobody in the standalone range,
// because the game's script functions that sent them are empty in the client's
// script (shipping-bundle.js; tools/pending/presentation/sounds.md, section 4):
//   viewer    LibAudio.playSoundToViewer (70054-70057: the body only returns
//             AK_INVALID_PLAYING_ID, which is 0, 70415), playSoundToTeam
//             (70058-70066: calls playSoundToViewer for each team member's
//             avatar pawn) and PostGlobalSound (70086-70087: empty).
//             Purchase confirm, refund and fail (80391, 80448, 80459), the puck's
//             recall result and interrupt (68191-68206, 42193), scan results and
//             others.
//   voice     LibAudio.PostVOEventToTeam and PostVOEventGlobally (70396-70399:
//             empty). Every ability's team voice line (measured: called once per
//             ability use in run sounds1, logs/feel-sounds1-census2-kit-*.json).
//   database  the sponsor's named-sound database: LibAudio.loadSounds (69970) is
//             called only when a sponsor's asset load completes (80989); SetSponsor
//             skips that load when the sponsor's item list is already filled
//             (80931-80936).
//
// Nothing of the server's halves is left, so each part is a stand-in, and each
// uses only the client's own receiving end:
//   viewer    when the viewer is one of the local player's pawns (for a team: the
//             local player is on that team and has an avatar pawn, as the stripped
//             loop asks at 70061-70062; for a global sound: always) the sound is
//             played here through the game's own LibAudio.playLocalSound (70067)
//             with the caller's sound, location and rotation. playLocalSound picks
//             PlayInstantLocalSound for an event (70082) and PlayLocalSound_1P for
//             a named sound (70077, force3P left false), the functions the client's
//             receiving ends ClientCallPlayInstantSound and ClientCallPlaySound_1P
//             run (read in the image, sounds.md 1.2). Based on: those receiving ends.
//             Not known: which viewers the server chose, and whether it used the
//             1P or the 3P receiving end for a named sound.
//   voice     the local player state's own ClientPostVOEvent, the client function
//             the script itself calls at 80627 as
//                 this.ClientPostVOEvent(tag, this.getAvatarPawn(), -1, null, Voice.Announcer)
//             so: line, speaker pawn, -1, voice data, voice tag. The team argument
//             is -1 because that call is the only one in the script; what another
//             value would mean is not known. Speaker (from the callers):
//               a pawn (11487, 13976, 14947, 74990, 78291, 47273): that pawn;
//               a player state (78391-78412, 47740, 80532): its avatar pawn
//                 (getAvatarPawn, 8527, as 80627 does);
//               a team number (50648, 50649, 80706, always with the announcer's
//                 voice tag): the listener's own avatar pawn, as at 80627, where
//                 the announcer speaks to that player with their pawn as context.
//             PostVOEventToTeam(tag, who, voiceTag, voiceData) (70396) passes the
//             voice tag third and the data fourth; ClientPostVOEvent takes the data
//             fourth and the tag fifth (80627: null, then Voice.Announcer).
//             Who heard a team line in the original is not known. The narrowest
//             reading is used: the local player hears lines of their own team,
//             their own lines included (counted apart as own-line). A global line
//             (PostVOEventGlobally, 70398) is always heard, in the exact form of 80627.
//   database  the game's own LibAudio.loadSounds with the player's current
//             sponsor's SponsorTag (as 80989), once at install and again when the
//             player state's OnPlayerSponsorChanged is broadcast (80935, 80979,
//             81002; the delegate mod/restore-local-sponsors.js listens to). It is
//             not called while the game's own load is pending (PendingSponsor set:
//             80978, the game then loads at 80989), nor for a sponsor whose sounds
//             the script has loaded and not unloaded since this was installed (the
//             game's own loadSounds and unloadSounds calls are watched for that,
//             passed through unchanged). Only the moment of the call is the
//             stand-in's; loadSounds returns nothing (69970-69984), which is recorded.
//
// Every wrapper calls the game's (stripped) function first and returns exactly
// what it returned. Everything the stand-in adds is inside try and is counted; it
// never throws into the game. enable(part) / disable(part) switch one part,
// pause() / resume() all of them, without removing anything. report(): per part,
// per function, calls, served, refused, and why refused. dispose() puts every
// function back where this wrapper is still the one in place and removes the
// delegate listener. Labels are plain words on purpose: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localMoreSounds;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localMoreSounds=null;
 // LibAudio is the game's _LibAudio class itself (70414); its statics are replaced
 // on it, as mod/probe/feel-probe-start.js and the census do. playSoundToTeam calls
 // _LibAudio.playSoundToViewer (70063), the same object, so it reaches the wrapper.
 if(typeof LibAudio==='undefined'||!LibAudio)throw Error('Original audio library unavailable');
 const audio=LibAudio,ps=pc.PlayerState,started=Date.now();
 if(!ps)throw Error('Original player state required');
 const part=()=>({enabled:true,wrapped:[],missing:[],unreplaceable:[],counts:{}});
 const state={version:VERSION,controller:pc,active:true,enabled:true,parts:{viewer:part(),voice:part(),database:part()},errors:[],recent:[]};
 const viewer=state.parts.viewer,voice=state.parts.voice,database=state.parts.database;
 const fail=e=>{if(state.errors.length<20)state.errors.push(String(e).slice(0,160));};
 const tally=(extra)=>Object.assign({calls:0,served:0,refused:0,why:{}},extra||{});
 const refuse=(count,why)=>{count.refused++;count.why[why]=(count.why[why]||0)+1;};
 const now=()=>{try{return Date.now()-started;}catch(e){return -1;}};
 const note=(entry)=>{entry.at=now();state.recent.push(entry);if(state.recent.length>12)state.recent.shift();};
 // A sound's name (70009 names an event with LibJavascript.GetName) and a tag's name (80996).
 const soundName=s=>{try{return typeof s==='string'?s.slice(0,64):String(LibJavascript.GetName(s)).slice(0,64);}catch(e){return 'unnamed';}};
 const tagName=t=>{try{return String(t&&t.TagName!==undefined?t.TagName:t).slice(0,80);}catch(e){return 'unnamed';}};
 const inRange=()=>LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 const gate=p=>!state.enabled?'paused':!p.enabled?'off':!inRange()?'not-range':'';
 // The local player's pawns: each avatar state's pawn (AvatarStates 8506, getPawn
 // 8254) and the player state's avatar pawn (getAvatarPawn 8527).
 const localPawns=()=>{
  const found=[];
  try{for(const avatar of Array.from(ps.AvatarStates||[])){try{const p=avatar&&avatar.getPawn();if(p)found.push(p);}catch(e){}}}catch(e){}
  try{const p=ps.getAvatarPawn();if(p&&found.indexOf(p)<0)found.push(p);}catch(e){}
  return found;
 };
 // The local player's team: the player state's GetTeamNum (80631, 80706).
 const localTeam=()=>{try{const t=ps.GetTeamNum();return typeof t==='number'?t:null;}catch(e){return null;}};
 const records=[];
 const replace=(p,label,name,make)=>{
  let original=null;
  try{original=audio[name];}catch(e){fail(e);}
  if(typeof original!=='function'){p.missing.push(label);return;}
  const wrapper=make(original);
  try{
   const own=Object.prototype.hasOwnProperty.call(audio,name);
   const before=own?Object.getOwnPropertyDescriptor(audio,name):null;
   Object.defineProperty(audio,name,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
   if(audio[name]!==wrapper)throw Error('the audio library did not take the wrapper for '+label);
   records.push({name,wrapper,own,before});p.wrapped.push(label);
  }catch(e){fail(e);p.unreplaceable.push(label);}
 };

 // ---- viewer (R2) ----
 const toViewer=viewer.counts['to-viewer']=tally({played:0,silent:0});
 const toTeam=viewer.counts['to-team']=tally({played:0,silent:0,members:0});
 const globalSound=viewer.counts['global-sound']=tally({played:0,silent:0});
 let insideTeam=0;
 const playHere=(count,label,sound,location,rotation)=>{
  try{
   const result=audio.playLocalSound(sound,location,rotation);
   count.served++;
   const id=result&&typeof result==='object'?result.$:result;
   if(typeof id==='number'){if(id!==0)count.played++;else count.silent++;}
   note({part:'viewer',label,what:soundName(sound),result:typeof id==='number'?id:String(typeof result)});
  }catch(e){refuse(count,'failed');fail(e);}
 };
 replace(viewer,'to-viewer','playSoundToViewer',original=>function(sound,playerObject,location,rotation){
  const result=original.apply(this,arguments);
  if(!state.active)return result;
  // Called by the game's own team loop (70063): that call is counted under to-team.
  if(insideTeam>0){toTeam.members++;return result;}
  try{
   toViewer.calls++;
   const why=gate(viewer)||(!sound?'no-sound':!playerObject?'no-viewer':localPawns().indexOf(playerObject)<0?'not-local':'');
   if(why)refuse(toViewer,why);else playHere(toViewer,'to-viewer',sound,location,rotation);
  }catch(e){fail(e);}
  return result;
 });
 replace(viewer,'to-team','playSoundToTeam',original=>function(sound,teamNum,location){
  if(!state.active)return original.apply(this,arguments);
  let result;
  insideTeam++;
  try{result=original.apply(this,arguments);}finally{insideTeam--;}
  try{
   toTeam.calls++;
   let why=gate(viewer)||(!sound?'no-sound':'');
   if(!why){const mine=localTeam();why=mine===null?'no-team':mine!==teamNum?'other-team':'';}
   if(!why){let pawn=null;try{pawn=ps.getAvatarPawn();}catch(e){}if(!pawn)why='no-viewer';}
   if(why)refuse(toTeam,why);else playHere(toTeam,'to-team',sound,location,undefined);
  }catch(e){fail(e);}
  return result;
 });
 replace(viewer,'global-sound','PostGlobalSound',original=>function(audioEvent,location){
  const result=original.apply(this,arguments);
  if(!state.active)return result;
  try{
   globalSound.calls++;
   const why=gate(viewer)||(!audioEvent?'no-sound':'');
   if(why)refuse(globalSound,why);else playHere(globalSound,'global-sound',audioEvent,location,undefined);
  }catch(e){fail(e);}
  return result;
 });

 // ---- voice (R3) ----
 const teamVoice=voice.counts['team-voice']=tally({'own-line':0,'teammate-line':0,'by-team-number':0});
 const globalVoice=voice.counts['global-voice']=tally();
 // Who speaks and for which team, from what the caller passed (see the header).
 const speakerOf=who=>{
  if(typeof who==='number'){let p=null;try{p=ps.getAvatarPawn();}catch(e){}return {team:who,speaker:p,kind:'by-team-number',why:p?'':'no-speaker'};}
  if(!who)return {why:'no-speaker'};
  let asState=null,asPawn=null;
  try{asState=typeof ASpectrePlayerState!=='undefined'?ASpectrePlayerState.Cast(who):null;}catch(e){}
  if(asState){
   let p=null,t=null;try{p=asState.getAvatarPawn();}catch(e){}try{t=asState.GetTeamNum();}catch(e){}
   return {team:t,speaker:p,why:!p?'no-speaker':typeof t!=='number'?'no-team':''};
  }
  try{asPawn=ASpectrePlayerPawn.Cast(who);}catch(e){}
  if(asPawn){let t=null;try{t=asPawn.getTeam();}catch(e){}return {team:t,speaker:asPawn,why:typeof t==='number'?'':'no-team'};}
  return {why:'no-speaker'};
 };
 const speakHere=(count,label,args)=>{
  try{
   const listener=pc.PlayerState;
   if(!listener||typeof listener.ClientPostVOEvent!=='function'){refuse(count,'no-listener');return false;}
   const result=listener.ClientPostVOEvent(...args);
   count.served++;
   note({part:'voice',label,what:tagName(args[0]),result:result===undefined?'nothing':String(typeof result)});
   return true;
  }catch(e){refuse(count,'failed');fail(e);return false;}
 };
 const hasValue=v=>v!==undefined&&v!==null;
 replace(voice,'team-voice','PostVOEventToTeam',original=>function(gameplayTag,teamObject,overrideVoiceTag,overrideVoiceData){
  const result=original.apply(this,arguments);
  if(!state.active)return result;
  try{
   teamVoice.calls++;
   let why=gate(voice)||(!gameplayTag?'no-line':''),who=null;
   if(!why){who=speakerOf(teamObject);why=who.why;}
   if(!why){const mine=localTeam();why=mine===null?'no-team':mine!==who.team?'other-team':'';}
   if(why)refuse(teamVoice,why);
   else{
    const args=[gameplayTag,who.speaker,-1,hasValue(overrideVoiceData)?overrideVoiceData:null];
    if(hasValue(overrideVoiceTag))args.push(overrideVoiceTag);
    if(speakHere(teamVoice,'team-voice',args))teamVoice[who.kind||(localPawns().indexOf(who.speaker)>=0?'own-line':'teammate-line')]++;
   }
  }catch(e){fail(e);}
  return result;
 });
 replace(voice,'global-voice','PostVOEventGlobally',original=>function(gameplayTag,overrideVoiceTag){
  const result=original.apply(this,arguments);
  if(!state.active)return result;
  try{
   globalVoice.calls++;
   let why=gate(voice)||(!gameplayTag?'no-line':''),p=null;
   if(!why){try{p=ps.getAvatarPawn();}catch(e){}if(!p)why='no-speaker';}
   if(why)refuse(globalVoice,why);
   else{
    const args=[gameplayTag,p,-1,null];
    if(hasValue(overrideVoiceTag))args.push(overrideVoiceTag);
    speakHere(globalVoice,'global-voice',args);
   }
  }catch(e){fail(e);}
  return result;
 });

 // ---- database (R5) ----
 const sponsorLoad=database.counts['sponsor-load']=tally({'game-loads':0,'game-unloads':0});
 const held={};          // sponsor tag name -> 'loaded' or 'unloaded', from every call seen since install
 const loads=[];         // what each call made here returned
 let ownCall=false;
 replace(database,'load-watch','loadSounds',original=>function(soundAssociationTag){
  const result=original.apply(this,arguments);
  if(state.active&&!ownCall){try{held[tagName(soundAssociationTag)]='loaded';sponsorLoad['game-loads']++;}catch(e){}}
  return result;
 });
 replace(database,'unload-watch','unloadSounds',original=>function(soundAssociationTag){
  const result=original.apply(this,arguments);
  if(state.active){try{held[tagName(soundAssociationTag)]='unloaded';sponsorLoad['game-unloads']++;}catch(e){}}
  return result;
 });
 const loadNow=(when,always)=>{
  try{
   sponsorLoad.calls++;
   let why=gate(database),sponsor=null,name='';
   if(!why){if(ps.PendingSponsor)why='load-pending';else{sponsor=ps.PlayerSponsor;if(!sponsor)why='no-sponsor';}}
   if(!why){name=tagName(sponsor.SponsorTag);if(!always&&held[name]==='loaded')why='already-loaded';}
   if(why){refuse(sponsorLoad,why);return;}
   let result;
   ownCall=true;
   try{result=audio.loadSounds(sponsor.SponsorTag);}finally{ownCall=false;}
   held[name]='loaded';sponsorLoad.served++;
   const entry={when,sponsor:name,returned:result===undefined?'nothing':String(result).slice(0,40)};
   loads.push(entry);if(loads.length>12)loads.shift();
   note({part:'database',label:'sponsor-load',what:name,result:entry.returned});
  }catch(e){refuse(sponsorLoad,'failed');fail(e);}
 };
 const onSponsorChanged=function(){if(state.active)loadNow('change',false);};
 let delegate=null,handle=null;
 database.listening=false;
 try{delegate=ps.OnPlayerSponsorChanged;handle=delegate.Add(onSponsorChanged);database.listening=true;}catch(e){fail(e);}
 // Without loadSounds there is nothing to call; without the watch on it (not
 // replaceable) the calls are still made, but a load the game has just made itself
 // is not seen and may be made a second time (shown in the reply).
 if(typeof audio.loadSounds==='function')loadNow('install',true);
 else database.enabled=false;

 state.enable=function(name){
  const p=state.parts[name];if(!p)return false;
  const was=p.enabled;p.enabled=true;
  if(!was&&p===database&&state.active)loadNow('enable',false);
  return true;
 };
 state.disable=function(name){const p=state.parts[name];if(!p)return false;p.enabled=false;return true;};
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 const partReport=p=>({enabled:p.enabled,wrapped:p.wrapped.slice(),missing:p.missing.slice(),unreplaceable:p.unreplaceable.slice(),counts:JSON.parse(JSON.stringify(p.counts))});
 state.report=function(){
  const db=partReport(database);
  db.listening=database.listening;db.loads=loads.slice();
  db.sponsors=Object.keys(held).map(k=>({sponsor:k,now:held[k]}));
  return {active:state.active,enabled:state.enabled,version:VERSION,
   parts:{viewer:partReport(viewer),voice:partReport(voice),database:db},
   recent:JSON.parse(JSON.stringify(state.recent)),errors:state.errors.slice(-6)};
 };
 state.dispose=function(){
  state.active=false;
  // Each original comes back only where this wrapper is still the one in place.
  for(const r of records.splice(0)){
   try{
    if(audio[r.name]!==r.wrapper)continue;
    if(r.own&&r.before)Object.defineProperty(audio,r.name,r.before);
    else delete audio[r.name];
   }catch(e){fail(e);}
  }
  if(delegate&&database.listening){
   try{delegate.Remove(onSponsorChanged);}catch(e){fail(e);}
   if(handle&&handle!==onSponsorChanged){try{delegate.Remove(handle);}catch(e){}}
   database.listening=false;
  }
 };
 global.localMoreSounds=state;
 const wrapped=[].concat(viewer.wrapped,voice.wrapped,database.wrapped);
 return JSON.stringify({installed:wrapped.length>0,candidate:true,version:VERSION,
  parts:{viewer:{wrapped:viewer.wrapped,missing:viewer.missing,unreplaceable:viewer.unreplaceable},
   voice:{wrapped:voice.wrapped,missing:voice.missing,unreplaceable:voice.unreplaceable},
   database:{wrapped:database.wrapped,missing:database.missing,unreplaceable:database.unreplaceable,listening:database.listening,enabled:database.enabled,loads:loads.slice()}},
  errors:state.errors.slice()});
})();
