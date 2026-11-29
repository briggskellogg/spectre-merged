// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch. It presses nothing and changes nothing the game decides.
// A census of what the game's own script ASKS to play: every call of the script-level
// entry points for sounds, animations, effects and gameplay cues listed below is
// recorded and then passed on unchanged (the original is called with the same this
// and the same arguments, its return value is returned as it is, and anything it
// throws goes on to the caller as it would have). The census's own reads are each
// guarded: nothing it does can throw into the game.
// Sent once; it stays in global.presentationCensus until dispose():
//   mark(label)                    starts a named phase (lower-case words and hyphens; a label
//                                  used before gets -2, -3 ... added); returns {marked, phase, at}
//   page(kind, label, from, max)   one part of a phase: kind 'records' (the calls in order) or
//                                  'tally' (one row per distinct entry point, event and owner,
//                                  with a count); at most 150 rows a part, so that a reply stays
//                                  far below the ~49,000 characters a script reply can carry
//                                  (mod/probe/feel-probe-collect.js)
//   report()                       the overview: phases, each entry point's state, which were
//                                  never called, which could not be reached, errors
//   dispose()                      puts every wrapped function back exactly as it was (the same
//                                  function object under the same property attributes, or no own
//                                  property where there was none). A wrapper that something else
//                                  has wrapped again in the meantime is not torn out from under it:
//                                  it is left in place as a plain pass-through and named in 'left'.
// Kept per call: time (ms since the install), phase, entry point (a label of our own), the
// event or asset name as text, the emitter or owner (class name without the instance number),
// the wrapped entry point it was called from inside ('inside'), for the vision manager's calls
// the server flag the caller passed ('as-server'), and a short note of what came back. At
// most 600 records; a call beyond that is counted as dropped, per phase and in all. Identical
// consecutive calls (same phase, entry point, event, owner, caller and result) are one record
// with a count. The tally keeps counting after the record limit (at most 400 distinct rows a
// phase; calls beyond that are counted under 'tally-dropped').
// All result labels and keys are lower-case words or hyphenated: the game's script engine
// rewrites reflected names wherever they appear in script text sent into it, string literals
// included (FIRST-PRINCIPLES.md; mod/probe/feel-probe-start.js 61-63). The property names of
// the wrapped functions below are such names; they are rewritten here exactly as in the
// game's own script, which is what makes them find the same functions.
//
// What a census can and cannot show. It sees calls made from script through the holders
// below. It does not see: calls made by native code or by Blueprint graphs; a function some
// script stored in a variable before the census was installed; and a call on an object
// whose class carries its own copy of the method under the wrapped prototype. So a count
// above zero is a fact; a zero is only "not asked through this entry point from script".
//
// Entry points (shipping-bundle.js lines of the definition, then of the game's own calls):
//   LibAudio (global.LibAudio = _LibAudio 70414; class 69955-70413)
//     playSound 69997 (calls 67783, 24103-24104, 33588)  playSoundWithLocalPawn 70027
//     playSoundToViewer 70054 (empty body: returns AK_INVALID_PLAYING_ID without playing)
//     playSoundToTeam 70058  playLocalSound 70067  PostGlobalSound 70086 (empty body)
//     StopOneShotSound 70088  playLoopingSound 70133  playLocalLoopingSound 70152
//     updateLoopingSound 70168, updateLocalLoopingSound 70186 (tallied only: they run every
//       fixed tick while a loop follows its emitter, 74690-74694, and would fill the records)
//     stopLoopingSound 70200  stopLocalLoopingSound 70217  PlayUISound 70250
//     SetAudioGameplayState 70276  SetAudioMatchState 70311  PostPlayerVOEvent 70355
//     PostGenericVOEvent 70361  PostGenericVOEventByTag 70373  PostVOEventLocally 70383
//     PostVOEventToTeam 70396 (empty body)  PostVOEventGlobally 70398 (empty body)
//   LibScript.PlayAkEvent 71157, PlayDelayedAkEvent 71161 (global.LibScript 71398)
//   LibAkAudio = UAkGameplayStatics (197094): PostEvent 71158, PostEventAtLocation 13981,
//     13994, 63330, SpawnAkComponentAtLocation 70257, StopActor 39348, 39374, SetState
//     53164, 53180, 116675
//   UAkAudioEvent instances: PostOnComponent 70252 (on the class's prototype)
//   UAkComponent instances: PostAkEvent 116693, 116699, 157780 (on the class's prototype)
//   USpectreVisionManagerWorldSubsystem instances (LibSubsystem.GetWorldSubsystem 70000):
//     PlaySound 70018, 70045, 38500, 38616, 74895; PlayInstantSound 70023, 70050, 38651,
//     38677, 74904; PlayInstantRemoteSound_ToViewer 73693; PlayLocalSound_1P / _3P 70077;
//     PlayInstantLocalSound 70082; StartLoopingSound 70150; StartLocalLoopingSound_1P / _3P
//     70164; StopLoopingSound 70213; StopOneShotSound 70108. The first argument of the
//     non-local ones is the caller's IS_SERVER (70018, 74895) or a literal true (38500,
//     73693); in standalone IS_SERVER is true (7981-7983). It is kept as 'as-server'.
//   LibSpectreAudio = USpectreAudioStatics (197095): PostPlayerVOWithParams 70358,
//     PostGenericVOEventWithParams 70366, 70369, 70388, PostGenericVOEventByTag 70379,
//     PostGenericVOEventWithParamsByTag 70376, SetAudioStateActive 70304, 70345, 106717
//   UAnimInstance instances: Montage_Play 2507, 2515, 54141, 78629 (on the prototype)
//   ASpectreEquippableItem instances: PlayEquippableMontage 2510, 2518
//   UUserWidget instances: PlayAnimation (e.g. 6389), PlayAnimationForward 98530,
//     PlayAnimationReverse 136995 (the game's script writes to this prototype itself, 9599)
//   the player pawn script class (JS_SpectrePawnFT 78182, module-private): HitReaction
//     78355, reached through the prototype chain of the range dummy found by its name.
//     Its script body is empty and no script line calls it; a call can only come from
//     native code or a Blueprint, and only one that goes through the script function is seen.
//   LibFX = UNiagaraFunctionLibrary (197112): SpawnSystemAtLocation 5553, 7738, 33600, 36875,
//     53509, 63328, 67789; SpawnSystemAttached 53506, 53664, 54757
//   LibGameplay = UGameplayStatics (197091): SpawnEmitterAtLocation 53508, 54008, 54758
//   LibAbilitySystem = UAbilitySystemBlueprintLibrary (197097):
//     ExecuteGameplayCueUsingAbilitySystem 3752, 3767, 5365, 24228, 24243, 25305, 45955
//   LibSpectreGameplay = USpectreGameplayStatics (197102): AddGameplayCueLocal 13955,
//     RemoveGameplayCueLocal 13967
// Not reachable from a script sent into the range (module-private, or no script body), so
// reported under 'not-reachable' and not guessed at:
//   the state machines' animation operations (AnimOperation, EquippedItemAnimOperation,
//     MeshAnimOperation, HoldPoseAnimOperation 72453-72530): script classes with no script
//     body; the animation is started by their native base classes.
//   the state machines' cue operation (GameplayCueOperation 72501): the same.
//   the gameplay cue notify classes' handlers (K2_HandleGameplayCue / OnActive / OnExecute
//     in the JS_*Cue classes, 52948-54810): module-private and called by native code; what
//     they play from script (Montage_Play 54141, SpawnSystemAttached 53506, 54757,
//     SpawnEmitterAtLocation 53508, 54758) is seen through the wrappers above, and the
//     bridge's cuecensus logs the cues the native manager hands out.
//   the state machines' script sound operations (InstantPlaySoundOperation 73630,
//     PlayLoopSoundOperation 74671, PlaySound1P3POperation 74782): module-private; what
//     they ask for goes through the vision manager's functions above, so it is seen there
//     ('inside' empty), but which operation asked is not known.
// Other names used, and where the game's own script uses them:
//   LibJavascript.GetNetMode(GWorld)                    7980
//   LibGameplay.GetAllActorsOfClass(...).OutActors      7568, 7570
//   String(object) "[Name - ScriptClass <<Native>>]"    9500-9505
//   AActor.Cast(object)                                 15499, 27235
//   component.GetOwner()                                3976, 4901
//   tag.TagName                                         8667, 8682
//   options.SoundName / AkEvent_Path / PlayingID        69957, 69965, 70099, 70172
//   soft path .AssetPathName                            69916, 93980
//   anim instance GetOwningActor(): an engine function the game's script does not call;
//     read in a guard, and the anim instance's own class is kept when it fails.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"installed":false,"error":"reply not serializable"}';}};
 const wrapped=[];
 let census=null;
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0)throw Error('standalone required');
  const old=global.presentationCensus;
  if(old&&old.active){let before=null;try{before=old.report();}catch(e){before={error:String(e).slice(0,120)};}return say({installed:false,error:'a census is already installed; dispose it first',report:before});}
  const LIMIT=600,TEXT=96,OWNER=80,KEYS=400,PART=150;
  const started=Date.now();
  const at=()=>Date.now()-started;
  const c={active:true,version:1,limit:LIMIT,records:[],dropped:0,phases:[],errors:[],states:{},stack:[],busy:false};
  census=c;
  const error=text=>{try{if(c.errors.length<20)c.errors.push(String(text).slice(0,200));}catch(e){}};
  const newPhase=label=>({label,at:at(),calls:0,records:0,dropped:0,tally:new Map(),'tally-dropped':0});
  let phase=newPhase('start');c.phases.push(phase);
  // ---- readable text, every read guarded
  const clip=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n):s;};
  const objName=o=>{let s=String(o);if(s[0]==='[')s=s.slice(1);const i=s.indexOf(' - ');if(i>=0)s=s.slice(0,i);if(s[s.length-1]===']')s=s.slice(0,-1);return s;};
  const className=o=>objName(o).replace(/_\d+$/,'');
  const text=v=>{
   try{
    if(v===undefined)return 'none';
    if(v===null)return 'null';
    const t=typeof v;
    if(t==='string')return v===''?'empty text':clip(v,TEXT);
    if(t==='number'||t==='boolean')return String(v);
    if(t==='function')return clip('class '+(v.name||'unnamed'),TEXT);
    try{const n=v.TagName;if(n!==undefined&&n!==null)return clip(String(n),TEXT);}catch(e){}
    return clip(objName(v),TEXT);
   }catch(e){return 'unreadable';}
  };
  const pathName=p=>{
   try{
    if(p===undefined||p===null)return null;
    let s=p;
    if(typeof p!=='string'){try{s=p.AssetPathName;}catch(e){s=null;}if(s===undefined||s===null)s=String(p);}
    s=String(s);if(!s)return null;
    return s.replace(/^.*[\/.]/,'')||s;
   }catch(e){return null;}
  };
  const optionsName=o=>{
   try{
    if(o===undefined||o===null)return 'no options';
    try{const n=o.SoundName;if(n!==undefined&&n!==null&&String(n)!==''&&String(n)!=='None')return clip(String(n),TEXT);}catch(e){}
    try{const p=pathName(o.AkEvent_Path);if(p)return clip(p,TEXT);}catch(e){}
    try{const id=o.PlayingID;if(id!==undefined&&id!==null)return 'id '+id;}catch(e){}
    return 'unnamed options';
   }catch(e){return 'unreadable';}
  };
  const ownerOf=v=>{
   try{
    if(v===undefined||v===null)return 'none';
    if(typeof v!=='object')return clip(text(v),OWNER);
    let actor=null;try{actor=typeof AActor!=='undefined'?AActor.Cast(v):null;}catch(e){actor=null;}
    if(actor)return clip(className(v),OWNER);
    try{if(typeof v.GetOwner==='function'){const o=v.GetOwner();if(o)return clip(className(v)+' on '+className(o),OWNER);}}catch(e){}
    try{if(typeof v.GetOwningActor==='function'){const o=v.GetOwningActor();if(o)return clip(className(o),OWNER);}}catch(e){}
    return clip(className(v),OWNER);
   }catch(e){return 'unreadable';}
  };
  const returned=r=>{
   try{
    if(r===undefined)return 'nothing';
    if(r===null)return 'null';
    const t=typeof r;
    if(t==='number'||t==='boolean')return String(r);
    if(t==='string')return 'text '+clip(r,40);
    try{if(Object.prototype.hasOwnProperty.call(r,'$')){const v=r.$;return 'value '+(typeof v==='object'&&v!==null?clip(className(v),40):String(v));}}catch(e){}
    return 'object '+clip(className(r),40);
   }catch(e){return 'unreadable';}
  };
  // ---- one call: begun before the original runs, finished after it
  const pick=(how,self,args)=>{
   const r={};
   try{
    if(how.opt!==undefined)r.event=optionsName(args[how.opt]);
    else if(how.join)r.event=how.join.map(i=>text(args[i])).join(' / ');
    else if(how.id!==undefined)r.event='id '+text(args[how.id]);
    else if(how.ev==='this')r.event=text(self);
    else if(how.ev!==undefined)r.event=text(args[how.ev]);
    else r.event='none';
   }catch(e){r.event='unreadable';}
   try{r.owner=how.ow==='this'?ownerOf(self):(how.ow!==undefined?ownerOf(args[how.ow]):'none');}catch(e){r.owner='unreadable';}
   if(how.server!==undefined){try{r.server=!!args[how.server];}catch(e){}}
   return r;
  };
  const begin=(entry,self,args)=>{
   const seen=pick(entry.how,self,args);
   const r={at:at(),phase:phase.label,entry:entry.label,event:seen.event,owner:seen.owner};
   if(c.stack.length)r.inside=c.stack[c.stack.length-1];
   if(seen.server!==undefined)r['as-server']=seen.server;
   // A marker in the sound recording, when one is open (mod/probe/sound-capture.js): top-level sound requests
   // only, not the tallied loop updates and not the same request one level down.
   if(!entry.tallyOnly&&!r.inside&&global.soundCapture&&/^(audio|vision|ak|script-play|spectre-audio)/.test(r.entry))try{global.soundCapture.mark('ask '+r.entry+' '+String(r.event).replace(/^\[/,'').split(' ')[0]);}catch(e){}
   phase.calls++;
   const key=r.entry+'|'+r.event+'|'+r.owner;
   let row=phase.tally.get(key);
   if(!row){if(phase.tally.size<KEYS){row={entry:r.entry,event:r.event,owner:r.owner,count:0,first:r.at,returned:[]};phase.tally.set(key,row);}else phase['tally-dropped']++;}
   if(row)row.count++;
   const live={record:null,row,phase};
   if(entry.tallyOnly)return live;
   if(c.records.length>=LIMIT){c.dropped++;phase.dropped++;return live;}
   r.count=1;c.records.push(r);phase.records++;live.record=r;
   return live;
  };
  const finish=(live,note)=>{
   if(live.row&&live.row.returned.length<3&&live.row.returned.indexOf(note)<0)live.row.returned.push(note);
   const r=live.record;if(!r)return;
   r.returned=note;
   const n=c.records.length;
   if(n>=2&&c.records[n-1]===r){
    const p=c.records[n-2];
    if(p.phase===r.phase&&p.entry===r.entry&&p.event===r.event&&p.owner===r.owner&&p.inside===r.inside&&p['as-server']===r['as-server']&&p.returned===r.returned){
     p.count++;p.last=r.at;c.records.pop();live.phase.records--;
    }
   }
  };
  const wrappers=new Set();
  const makeWrapper=(entry,original)=>{
   const wrapper=function(){
    let live=null;
    if(c.active&&!c.busy){c.busy=true;try{live=begin(entry,this,arguments);}catch(e){error(entry.label+' record: '+e);}finally{c.busy=false;}}
    c.stack.push(entry.label);
    let result;
    try{result=original.apply(this,arguments);}
    catch(thrown){if(live){c.busy=true;try{finish(live,'threw: '+clip(thrown,60));}catch(e){}finally{c.busy=false;}}throw thrown;}
    finally{c.stack.pop();}
    if(live){c.busy=true;try{finish(live,returned(result));}catch(e){error(entry.label+' result: '+e);}finally{c.busy=false;}}
    return result;
   };
   wrappers.add(wrapper);
   return wrapper;
  };
  // ---- the entry points
  const protoOwning=(object,key)=>{let p=object;for(let i=0;p&&i<16;i++){if(Object.prototype.hasOwnProperty.call(p,key))return p;p=Object.getPrototypeOf(p);}return null;};
  const rangeDummy=()=>{
   const list=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor).OutActors);
   const dummy=list.find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
   if(!dummy)throw Error('no range dummy to reach its class through');
   const p=protoOwning(Object.getPrototypeOf(dummy),'HitReaction');
   if(!p)throw Error('no class in the dummy prototype chain carries it');
   return p;
  };
  const vision=()=>USpectreVisionManagerWorldSubsystem.prototype;
  const E=(label,holder,key,how,extra)=>Object.assign({label,holder,key,how},extra||{});
  const entries=[
   E('audio-play-sound',()=>LibAudio,'playSound',{ev:1,ow:0}),
   E('audio-play-sound-local-pawn',()=>LibAudio,'playSoundWithLocalPawn',{ev:2,ow:1}),
   E('audio-play-sound-to-viewer',()=>LibAudio,'playSoundToViewer',{ev:0,ow:1}),
   E('audio-play-sound-to-team',()=>LibAudio,'playSoundToTeam',{ev:0}),
   E('audio-play-local-sound',()=>LibAudio,'playLocalSound',{ev:0}),
   E('audio-post-global-sound',()=>LibAudio,'PostGlobalSound',{ev:0}),
   E('audio-stop-one-shot',()=>LibAudio,'StopOneShotSound',{ev:1}),
   E('audio-play-looping-sound',()=>LibAudio,'playLoopingSound',{ev:0,ow:2}),
   E('audio-play-local-looping-sound',()=>LibAudio,'playLocalLoopingSound',{ev:0}),
   E('audio-update-looping-sound',()=>LibAudio,'updateLoopingSound',{id:0,ow:1},{tallyOnly:true}),
   E('audio-update-local-looping-sound',()=>LibAudio,'updateLocalLoopingSound',{id:0},{tallyOnly:true}),
   E('audio-stop-looping-sound',()=>LibAudio,'stopLoopingSound',{id:0}),
   E('audio-stop-local-looping-sound',()=>LibAudio,'stopLocalLoopingSound',{id:0}),
   E('audio-ui-sound',()=>LibAudio,'PlayUISound',{ev:0,ow:1}),
   E('audio-set-gameplay-state',()=>LibAudio,'SetAudioGameplayState',{ev:0}),
   E('audio-set-match-state',()=>LibAudio,'SetAudioMatchState',{ev:0}),
   E('audio-player-voice',()=>LibAudio,'PostPlayerVOEvent',{ev:0,ow:1}),
   E('audio-generic-voice',()=>LibAudio,'PostGenericVOEvent',{ev:0,ow:1}),
   E('audio-generic-voice-by-tag',()=>LibAudio,'PostGenericVOEventByTag',{ev:0,ow:1}),
   E('audio-voice-locally',()=>LibAudio,'PostVOEventLocally',{ev:0,ow:1}),
   E('audio-voice-to-team',()=>LibAudio,'PostVOEventToTeam',{ev:0,ow:1}),
   E('audio-voice-globally',()=>LibAudio,'PostVOEventGlobally',{ev:0}),
   E('script-play-ak-event',()=>LibScript,'PlayAkEvent',{ev:0,ow:1}),
   E('script-play-delayed-ak-event',()=>LibScript,'PlayDelayedAkEvent',{ev:1,ow:2}),
   E('ak-post-event',()=>LibAkAudio,'PostEvent',{ev:0,ow:1}),
   E('ak-post-event-at-location',()=>LibAkAudio,'PostEventAtLocation',{ev:0,ow:4}),
   E('ak-spawn-component-at-location',()=>LibAkAudio,'SpawnAkComponentAtLocation',{ev:1,ow:0}),
   E('ak-stop-actor',()=>LibAkAudio,'StopActor',{ow:0}),
   E('ak-set-state',()=>LibAkAudio,'SetState',{join:[0,1,2]}),
   E('ak-event-post-on-component',()=>UAkAudioEvent.prototype,'PostOnComponent',{ev:'this',ow:0}),
   E('ak-component-post-event',()=>UAkComponent.prototype,'PostAkEvent',{ev:0,ow:'this'}),
   E('vision-play-sound',vision,'PlaySound',{opt:2,ow:1,server:0}),
   E('vision-play-instant-sound',vision,'PlayInstantSound',{opt:2,ow:1,server:0}),
   E('vision-play-instant-to-viewer',vision,'PlayInstantRemoteSound_ToViewer',{opt:3,ow:1,server:0}),
   E('vision-play-local-sound-first-person',vision,'PlayLocalSound_1P',{opt:0}),
   E('vision-play-local-sound-third-person',vision,'PlayLocalSound_3P',{opt:0}),
   E('vision-play-instant-local-sound',vision,'PlayInstantLocalSound',{opt:0}),
   E('vision-start-looping-sound',vision,'StartLoopingSound',{opt:2,ow:1,server:0}),
   E('vision-start-local-looping-first-person',vision,'StartLocalLoopingSound_1P',{opt:0}),
   E('vision-start-local-looping-third-person',vision,'StartLocalLoopingSound_3P',{opt:0}),
   E('vision-stop-looping-sound',vision,'StopLoopingSound',{opt:1,server:0}),
   E('vision-stop-one-shot',vision,'StopOneShotSound',{opt:1,server:0}),
   E('spectre-audio-player-voice',()=>LibSpectreAudio,'PostPlayerVOWithParams',{ev:0,ow:1}),
   E('spectre-audio-generic-voice',()=>LibSpectreAudio,'PostGenericVOEventWithParams',{ev:0,ow:1}),
   E('spectre-audio-generic-voice-by-tag',()=>LibSpectreAudio,'PostGenericVOEventByTag',{ev:0,ow:1}),
   E('spectre-audio-generic-voice-params-by-tag',()=>LibSpectreAudio,'PostGenericVOEventWithParamsByTag',{ev:0,ow:1}),
   E('spectre-audio-state',()=>LibSpectreAudio,'SetAudioStateActive',{ev:0}),
   E('anim-montage-play',()=>UAnimInstance.prototype,'Montage_Play',{ev:0,ow:'this'}),
   E('item-montage-play',()=>ASpectreEquippableItem.prototype,'PlayEquippableMontage',{ev:0,ow:'this'}),
   E('widget-play-animation',()=>UUserWidget.prototype,'PlayAnimation',{ev:0,ow:'this'}),
   E('widget-play-animation-forward',()=>UUserWidget.prototype,'PlayAnimationForward',{ev:0,ow:'this'}),
   E('widget-play-animation-reverse',()=>UUserWidget.prototype,'PlayAnimationReverse',{ev:0,ow:'this'}),
   E('pawn-hit-reaction',rangeDummy,'HitReaction',{ev:0,ow:'this'}),
   E('fx-spawn-system-at-location',()=>LibFX,'SpawnSystemAtLocation',{ev:1,ow:0}),
   E('fx-spawn-system-attached',()=>LibFX,'SpawnSystemAttached',{ev:0,ow:1}),
   E('fx-spawn-emitter-at-location',()=>LibGameplay,'SpawnEmitterAtLocation',{ev:1,ow:0}),
   E('cue-execute',()=>LibAbilitySystem,'ExecuteGameplayCueUsingAbilitySystem',{ev:1,ow:0}),
   E('cue-add-local',()=>LibSpectreGameplay,'AddGameplayCueLocal',{ev:1,ow:0}),
   E('cue-remove-local',()=>LibSpectreGameplay,'RemoveGameplayCueLocal',{ev:1,ow:0})
  ];
  const notReachable=[
   {label:'state-animation-operations',note:'script classes with no script body (bundle 72453-72530); the animation is started by their native base classes, which no script wrapper sees'},
   {label:'state-cue-operation',note:'script class with no script body (bundle 72501); the cue is started by its native base class'},
   {label:'cue-notify-handlers',note:'module-private script classes called by native code (bundle 52948-54810); what they play from script is seen through the montage, effect and emitter entries, and the bridge cue census logs the native side'},
   {label:'state-sound-operations',note:'module-private script classes (bundle 73630, 74671, 74782); their requests go through the vision manager entries and are seen there, but which operation asked is not known'}
  ];
  // ---- install: each entry on its own; a failure of one is reported and the rest go on
  for(const entry of entries){
   let holder=null;
   try{holder=entry.holder();}catch(e){c.states[entry.label]='not reachable: '+clip(String(e),100);notReachable.push({label:entry.label,note:'holder not reachable: '+clip(String(e),100)});continue;}
   if(holder===undefined||holder===null||(typeof holder!=='object'&&typeof holder!=='function')){c.states[entry.label]='not reachable: no holder';notReachable.push({label:entry.label,note:'holder not reachable: none'});continue;}
   let original;
   try{original=holder[entry.key];}catch(e){c.states[entry.label]='unreadable: '+clip(String(e),100);continue;}
   if(typeof original!=='function'){c.states[entry.label]='not a function ('+typeof original+')';notReachable.push({label:entry.label,note:'not a function here ('+typeof original+')'});continue;}
   if(wrappers.has(original)){const other=wrapped.find(w=>w.wrapper===original);c.states[entry.label]='shares the wrapper of '+(other?other.entry.label:'another entry');continue;}
   const own=Object.prototype.hasOwnProperty.call(holder,entry.key);
   const descriptor=own?Object.getOwnPropertyDescriptor(holder,entry.key):null;
   const wrapper=makeWrapper(entry,original);
   let placed=false;
   try{
    if(descriptor&&!descriptor.writable&&descriptor.configurable)Object.defineProperty(holder,entry.key,Object.assign({},descriptor,{value:wrapper}));
    else holder[entry.key]=wrapper;
    placed=holder[entry.key]===wrapper;
   }catch(e){placed=false;}
   if(!placed){
    // Put back whatever a half-done assignment left.
    try{if(holder[entry.key]!==original){if(own)Object.defineProperty(holder,entry.key,descriptor);else delete holder[entry.key];}}catch(e){}
    c.states[entry.label]='not replaceable';notReachable.push({label:entry.label,note:'the property could not be replaced'});continue;
   }
   wrapped.push({entry,holder,key:entry.key,original,wrapper,own,descriptor});
   c.states[entry.label]=entry.tallyOnly?'wrapped, tallied only':'wrapped';
  }
  if(!wrapped.length)throw Error('no entry point could be wrapped');
  // ---- the census's own handles
  const sanitize=label=>{let s=String(label===undefined||label===null?'':label).toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,40);return s||'phase';};
  const findPhase=label=>{for(let i=c.phases.length-1;i>=0;i--)if(c.phases[i].label===label)return c.phases[i];return null;};
  const phaseInfo=p=>({label:p.label,at:p.at,calls:p.calls,records:p.records,dropped:p.dropped,distinct:p.tally.size,'tally-dropped':p['tally-dropped']});
  c.mark=function(label){
   try{
    let name=sanitize(label);
    if(findPhase(name)){let n=2;while(findPhase(name+'-'+n))n++;name=name+'-'+n;}
    phase=newPhase(name);c.phases.push(phase);
    return {marked:true,phase:name,at:phase.at};
   }catch(e){return {marked:false,error:clip(String(e),160)};}
  };
  c.page=function(kind,label,from,max){
   try{
    const p=findPhase(String(label));
    if(!p)return {error:'no such phase',phases:c.phases.map(x=>x.label)};
    const start=Math.max(0,Math.floor(Number(from)||0)),size=Math.min(PART,Math.max(1,Math.floor(Number(max)||100)));
    let all;
    if(kind==='records')all=c.records.filter(r=>r.phase===p.label);
    else if(kind==='tally')all=Array.from(p.tally.values());
    else return {error:'unknown kind'};
    const items=all.slice(start,start+size).map(x=>Object.assign({},x,x.returned&&Array.isArray(x.returned)?{returned:x.returned.slice()}:{}));
    return Object.assign({kind:kind==='records'?'records':'tally',total:all.length,from:start,next:start+items.length,items},{phase:phaseInfo(p)});
   }catch(e){return {error:clip(String(e),160)};}
  };
  c.report=function(){
   const called=new Set();
   for(const p of c.phases)for(const row of p.tally.values())called.add(row.entry);
   const never=wrapped.map(w=>w.entry.label).filter(l=>!called.has(l));
   return {active:c.active,version:c.version,at:at(),limit:LIMIT,kept:c.records.length,dropped:c.dropped,open:phase.label,
    phases:c.phases.map(phaseInfo),entries:Object.assign({},c.states),'never-called':never,'not-reachable':notReachable.slice(),errors:c.errors.slice()};
  };
  c.dispose=function(){
   const left=[];let restored=0;
   c.active=false;
   for(const w of wrapped.slice().reverse()){
    try{
     if(w.holder[w.key]===w.wrapper){
      if(w.own)Object.defineProperty(w.holder,w.key,w.descriptor);else delete w.holder[w.key];
      if(w.holder[w.key]===w.original)restored++;else left.push(w.entry.label+': not put back');
     }else left.push(w.entry.label+': wrapped again by something else; left in place as a pass-through');
    }catch(e){left.push(w.entry.label+': '+clip(String(e),100));}
   }
   wrapped.length=0;
   return {disposed:true,restored,left};
  };
  global.presentationCensus=c;
  return say({installed:true,version:1,watched:Object.keys(c.states).filter(k=>/^wrapped/.test(c.states[k])).length,entries:c.states,'not-reachable':notReachable,phase:phase.label});
 }catch(e){
  // Nothing half-installed stays behind: every wrapper placed so far is taken out again, and
  // one that cannot be taken out records nothing from here on (a plain pass-through).
  if(census)census.active=false;
  const left=[];
  for(const w of wrapped.slice().reverse()){try{if(w.holder[w.key]===w.wrapper){if(w.own)Object.defineProperty(w.holder,w.key,w.descriptor);else delete w.holder[w.key];}else left.push(w.entry.label);}catch(x){left.push(w.entry.label);}}
  return say({installed:false,error:String(e).slice(0,200),'taken-out':wrapped.length-left.length,left});
 }
})();
