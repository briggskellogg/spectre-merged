// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses nothing, starts no sound and changes
// nothing the game decides. Unmeasured: it has never run in the game.
//
// What it is for. Run sounds1 (tools/pending/presentation/census-sounds1.md,
// section 5 items 1 to 4 and 8) found four sounds that the game's script never
// asked for while the action happened. This probe records, beside the kit walk
// (mod/probe/kit-abilities.js) or the 'presentation' stage, the facts that
// decide how each is to be repaired. Nothing here is a stand-in for anything;
// this is an instrument. What it reads is the game's own.
//
// Sent by the runner's 'script:' stage (tools/run-hands-off-session.ps1,
// Invoke-ScriptStage), which sets global.scriptStageWord first:
//   start            watch for up to 6 minutes (looks every 100 ms)
//   collect          the next page of everything recorded (each page well under
//                    the ~49,000 characters a reply carries); 'collect-<n>' gives
//                    page n (from 0). A page says how many pages there are.
//   stop             end the watch: timers cleared, the four counters taken out
//   forget           stop, then remove global.soundFacts itself
//   (anything else)  the overview, report()
// The state is global.soundFacts: report(), collect(n), dispose(why).
//
// What is recorded, and the game's own names it reads (shipping-bundle.js lines):
// (a) Morrgen's trap. Any new actor whose class name contains SlowTrap (listed
//     through ASpectreOverlapActor, as the actor prints: logs/feel-sounds1-kit-
//     census2-Sponsor_AreaControl.json) and that is an ASpectreOverlapActor (the
//     kit's equipment item and targeting actor also have SlowTrap in their class
//     names; they are only counted, under 'other-slowtrap-classes'), read at
//     first sight, 1 s and 5 s later:
//     the constructor names up its prototype chain (as kit-abilities.js prints
//     'item-chain'; the script class behind a Blueprint class shows there),
//     LibJavascript.IsScriptClass (9500-9505), Role and GetLocalRole() (23560),
//     whether JS_AreaControl_SlowTrap_Placeable is on the chain (the class is
//     module-private, 12294, so only the chain or a global of that name can
//     show it; which one answered is said), LifetimeLoop and LifetimeLoopID
//     (12006-12007, 12016-12018), TeamVODeployGameplayTag by tag name and
//     LibGameplayTag.IsGameplayTagValid (11699), ActivateAudioEvent by name and
//     ActivateLoopAudioEventId (11723-11728), ActivationDelay (11696),
//     StealthAudioEvent / UnstealthAudioEvent (11771, 11787), Instigator and
//     GetInstigator() (11697), the two dynamic materials that the script's own
//     ReceiveBeginPlay makes under IS_CLIENT (DMI_DecalRadius,
//     DMI_MainSkeletalMesh, 12002-12003: set means that begin-play ran), and the
//     state machine. Actor state machines are held in a UPROPERTY of the actor
//     (ActorSM, 12198-12201, of class AreaControlSlowTrapActorSM 11929) and are
//     started by the actor's own script with this.ActorSM.activateStateMachine
//     (for other actors at 3980, 4905, 5355; StateMachine 76896). The trap's
//     module has no such call and JS_SpectreOverlapActor is empty (60150-60155),
//     so who started it is not in the client. Read here: IsActive() and
//     GetCurrentStateName() (as kit-abilities.js reads ability machines; the
//     script itself 24741, 35128), or "not reachable". Also the existence of
//     the LifetimeLoop name in the loaded sound tables (below), and the place
//     voice tag of the instigator's ability that places this class
//     (TeamVOGameplayTag, 14945; PlacedActor, 15062).
// (b) The Hex Barrier. Any new AMedicShieldActor, the same class facts, its
//     GameSoundName and inWorldLoopSoundID (24083, 24091, 24103), and the answers
//     of LibAudio.Does3PLoopingSoundExist(SoundType, SoundName) and
//     Does1PLoopingSoundExist (70230-70249) for the barrier's loop as 24103
//     passes it (type 25, its GameSoundName), of Does3POneShotSoundExist /
//     Does1POneShotSoundExist (70113-70132) for the deploy one-shot
//     'MedicShieldActorDeploy' (24104), and for comparison for Adrena-Link's loop
//     as its cue passes it (53584-53591: type 25, the cue's LoopGameSoundName;
//     taken from a seen GC_Soldier_Adrenaline_Lifetime cue when there is one,
//     else 'Soldier_Adrenaline_Inject', the name run sounds1 measured,
//     logs/feel-sounds1-census2-kit-soldier.json). Plus the local player state's
//     sponsor: PlayerSponsor, its SponsorTag, GrantedItemClasses.length and
//     GrantedItemClassesLoaded.length (80989-81001), and PendingSponsor. The same
//     answers are also read at 'start' and 1 s and 3 s after every sponsor change
//     (the sponsor's sounds load asynchronously, 80980-80989).
//     The deploy one-shot is asked with type 8: LibAudio.playSound passes 8 when a
//     location is given (70014, 24104 gives one), not 25. Names the probe compares
//     or asks with ('MedicShieldActor', the script class names, the notify names)
//     are joined from parts at run time, because the engine rewrites reflected
//     names in the text of a script sent into the range (FIRST-PRINCIPLES 272),
//     while the game's own literal came through plain (run sounds1 census:
//     'MedicShieldActor' in logs/feel-sounds1-census2-kit-guardian.json).
//     Whether these particular names are in the rewritten set is not known.
// (c) Adrena-Link's heal montage. From the moment the possessed body's owned tags
//     gain a tag whose name contains Adrenaline (the kit walk's tag read:
//     GetSpectreAbilitySystemComponent().GetOwnedGameplayTags(); run sounds1 saw
//     GameplayCue.Ability.Soldier.Adrenaline.Lifetime at the slot key and
//     ...Adrenaline.Healing 1.1 s later), or the Adrena-Link ability's machine
//     starts running, whichever comes first, and for 8 s, on every rendered frame
//     (setInterval(…,1) read once per engine frame, LibSystem.GetFrameCount, as
//     mod/probe/feel-probe-start.js 17 and 115): for Mesh1P and Mesh (54133)
//     their anim instance's GetCurrentActiveMontage() by name and its
//     Montage_GetPosition, Montage_IsPlaying and Montage_GetPosition of the
//     ability's AdrenalineUseMontage1P / 3P (17572-17573), and the current state
//     of the ability's AdrenalineSM (17839; states WaitForInjectState,
//     ApplyAdrenaline, PullOutAdrenaline, 17641-17769). The ability is found as
//     kit-abilities.js finds it (avatar.get*Equipment().GetPrimaryAbilityInstance())
//     and is the one that has AdrenalineUseMontage1P. Once per window: both
//     montages' names, GetPlayLength(), and LibSpectre.GetNotifyTriggerTimeForMontage
//     for 'AnimNotify_StimInjected' and 'AnimNotify_InjectRemove' (17652, 17688).
//     Identical consecutive frames are one row with a repeat count. At most 3
//     windows, 6,000 rows.
// (d) Cue actors. Any new actor whose class name starts with GC_ (listed through
//     AGameplayCueNotify_Actor, 54565; and once a second through all actors),
//     read at first sight, 1 s and 5 s later: the class facts; whether
//     JSGC_Flashed, JSGC_HealOverTime, JSGC_PawnPostProcessCue or JSGC_PawnCue
//     are on the chain or are globals (no class JSGC_PawnCue exists in the
//     bundle: 0 matches; the code at 53480-53600 belongs to
//     JSGC_PawnPostProcessCue, 53369); and the fields those classes read:
//     InstantAKEvent1P / 3P, bUseSeamlessLoopGameSound, LoopGameSoundName,
//     LoopSound, LoopSound3P, bIsPlaying1PLoopSound (53369-53600);
//     AkHealLowHealthGameSoundName, AkHealFullHealthGameSoundName,
//     healOverTimeLowHealthSound, healOverTimeFullHealthSound (23915-23950);
//     EarRingActiveState, EarRingDefaultState, UseSceneSnapshot (53156-53165);
//     and what the script's own handlers leave behind: bActive, CachedTarget,
//     StartTime (set by OnActive, 54594-54600), TargetActor (set by
//     K2_HandleGameplayCue on event 0, 54576-54583), CameraModifier (52954-52974).
//     For a non-empty loop name, its Does3P/1PLoopingSoundExist answers (type 25,
//     as 53584 and 23934 pass it). At most 4 records per class, 40 in all.
// (e) Counting only: LibAudio.loadSounds (69970), LibAudio.unloadSounds (69985),
//     LibAkAudio.SetRTPCValue and LibAkAudio.SetState (LibAkAudio is
//     UAkGameplayStatics, 197094; the ear ring is set through it, 53164). Wrapped
//     as mod/probe/presentation-census.js wraps: the original is called with the
//     same this and arguments and its result returned as it is; the first 12
//     calls of each keep their time and their first three arguments as text.
//     Put back on stop (the same function under the same property attributes);
//     one that something else wrapped again is left as a plain pass-through and
//     named under 'left'. Start this before the presentation census and stop it
//     after: the census then wraps over these and puts them back itself.
// If a sound recording is open (mod/probe/sound-capture.js), the moments above
// are marked in it.
//
// What it cannot show: a cue actor that comes and goes between two looks; which
// native code handed a cue its events; whether a montage notify reached the
// native operation (only whether the montage played and how far).
//
// Labels in the reply are lower-case and hyphenated on purpose: the engine
// rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const word=String(global.scriptStageWord||'report');
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.soundFacts;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop')return say({word,stopped:old.dispose('stopped by the stage'),report:old.report()});
   if(word==='forget'){const r=old.dispose('forgotten');if(global.soundFacts===old)delete global.soundFacts;return say({word,stopped:r,forgotten:true});}
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-watching':true,report:old.report()});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.soundFacts=null;

  const VERSION=1,SCAN_MS=100,WATCH_MS=6*60*1000,FULL_EVERY=10,WINDOW_MS=8000,MAX_WINDOWS=3,MAX_ROWS=6000,
   MAX_TRAPS=8,MAX_BARRIERS=6,MAX_CUES=40,PER_CLASS=4,CHAIN=14,PAGE_CHARS=40000,ROWS_PER_ITEM=250,SAMPLES=12,MAX_ERRORS=30;
  const began=Date.now(),at=()=>Date.now()-began;
  // Names compared or asked with, joined at run time so that no reflected name stands in this text (header, b).
  const spelled=s=>s.split('|').join('');
  const trapClasses=[spelled('JS_Area|Control_Slow|Trap_Place|able'),spelled('JS_Spec|treOver|lapAc|tor')];
  const barrierClasses=[spelled('JS_Medi|cShi|eldAc|tor')];
  const cueClasses=['JSGC_Fla|shed','JSGC_Heal|Over|Time','JSGC_Pawn|PostPro|cessCue','JSGC_Pawn|Cue','JSGC_PostPro|cessNoti|fy_Ac|tor','JS_Spec|treGame|playCue|Notify_Ac|tor'].map(spelled);
  const stimNotify=spelled('AnimNo|tify_Stim|Injec|ted'),removeNotify=spelled('AnimNo|tify_Inject|Remo|ve');
  const counters={looks:0,'full-scans':0,'traps-seen':0,'other-slowtrap-actors':0,'trap-reads':0,'barriers-seen':0,'barrier-reads':0,
   'cues-seen':0,'cue-reads':0,'cues-not-kept':0,'found-by-full-scan':0,'windows-opened':0,'windows-closed':0,
   'window-ability-missing':0,'frame-rows':0,'frames-repeated':0,'rows-dropped':0,'sponsor-changes':0,'sponsor-reads':0,'marks':0,'later-reads-skipped':0};
  const st={version:VERSION,controller:pc,active:true,watching:false,why:'',began,ended:null,counters,
   traps:[],barriers:[],cues:[],'cue-classes':{},'other-slowtrap-classes':{},windows:[],sponsors:[],calls:{},left:[],errors:[],cursor:0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
  const mark=label=>{try{if(global.soundCapture&&global.soundCapture.mark('facts '+label))counters.marks++;}catch(e){}};
  // ---- reading helpers, every one guarded
  const clip=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n):s;};
  const objName=o=>{let s=String(o);if(s[0]==='[')s=s.slice(1);const i=s.indexOf(' - ');if(i>=0)s=s.slice(0,i);if(s[s.length-1]===']')s=s.slice(0,-1);return s;};
  const classOf=o=>{try{return objName(o).replace(/_\d+$/,'');}catch(e){return '?';}};
  const text=v=>{
   try{
    if(v===undefined)return 'none';
    if(v===null)return 'null';
    const t=typeof v;
    if(t==='string')return v===''?'empty text':clip(v,96);
    if(t==='number'||t==='boolean')return v;
    if(t==='function'){const m=/function\s+([A-Za-z0-9_]+)/.exec(String(v))||/class\s+([A-Za-z0-9_]+)/.exec(String(v));return 'class '+(m?m[1]:(v.name||'unnamed'));}
    try{const n=v.TagName;if(n!==undefined&&n!==null)return clip(String(n)===''?'empty tag':String(n),96);}catch(e){}
    return clip(objName(v),96);
   }catch(e){return 'unreadable';}
  };
  const tagText=tag=>{
   if(tag===undefined)return 'none';
   if(tag===null)return 'null';
   let n=null;try{n=tag.TagName;}catch(e){}
   const r={name:n===undefined||n===null?text(tag):String(n)===''||String(n)==='None'?'no tag':clip(String(n),96)};
   try{r.valid=LibGameplayTag.IsGameplayTagValid(tag);}catch(e){r.valid='unreadable';}
   return r;
  };
  const reader=r=>(key,f)=>{try{const v=f();r[key]=v===undefined?'none':v;}catch(e){r[key]='unreadable: '+clip(e,90);}};
  const chain=o=>{
   const out=[];
   try{let p=Object.getPrototypeOf(o);while(p&&out.length<CHAIN){let n=null;try{n=p.constructor&&p.constructor.name;}catch(e){}out.push(n?clip(n,60):'?');p=Object.getPrototypeOf(p);}}
   catch(e){out.push('unreadable: '+clip(e,60));}
   return out;
  };
  const scriptClassTest=(o,names,name)=>{
   const r={'by-chain':names.indexOf(name)>=0};
   let g;try{g=global[name];}catch(e){g=undefined;}
   if(typeof g==='function'){try{r['by-global']=o instanceof g;}catch(e){r['by-global']='unreadable';}}else r['by-global']='no global';
   return r;
  };
  const classFacts=(o,r,q,wanted)=>{
   const names=chain(o);
   r.name=text(o);r['class-chain']=names;
   q('script-class',()=>LibJavascript.IsScriptClass(o));
   q('role',()=>o.Role);
   q('local-role',()=>typeof o.GetLocalRole==='function'?o.GetLocalRole():'no getter');
   const tests={};for(const n of wanted)tests[n]=scriptClassTest(o,names,n);
   r['script-classes']=tests;
   return names;
  };
  const gone=o=>{try{return typeof UJavascriptLibrary!=='undefined'&&UJavascriptLibrary.IsPendingKill(o);}catch(e){return false;}};
  // The vision manager's own answer whether a sound name is in its tables. Read only.
  const exists=(lib,kind,name,type)=>{
   if(typeof name!=='string'||!name)return 'no name';
   if(typeof lib[kind]!=='function')return 'not a function';
   try{return lib[kind](type===undefined?25:type,name);}catch(e){return 'threw: '+clip(e,80);}
  };
  const loopAnswers=name=>({name:text(name),'third-person':exists(LibAudio,'Does3PLoopingSoundExist',name),'first-person':exists(LibAudio,'Does1PLoopingSoundExist',name)});
  const listOf=cls=>cls?Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors):[];
  const kinds={
   overlaps:typeof ASpectreOverlapActor!=='undefined'?ASpectreOverlapActor:null,
   shields:typeof AMedicShieldActor!=='undefined'?AMedicShieldActor:null,
   cues:typeof AGameplayCueNotify_Actor!=='undefined'?AGameplayCueNotify_Actor:null,
  };
  const timeouts=new Set();let scanId=null,frameId=null;
  const later=(ms,label,fn)=>{
   const id=setTimeout(()=>{timeouts.delete(id);if(!st.active){counters['later-reads-skipped']++;return;}try{fn();}catch(e){fail(label,e);}},ms);
   timeouts.add(id);
  };
  // ---- (e) the four counters
  const wrapped=[];
  const wrapOne=(label,holderGet,key)=>{
   const row={count:0,state:'',calls:[]};st.calls[label]=row;
   let holder=null;try{holder=holderGet();}catch(e){row.state='not reachable';return;}
   if(!holder||(typeof holder!=='object'&&typeof holder!=='function')){row.state='not reachable';return;}
   let original;try{original=holder[key];}catch(e){row.state='unreadable';return;}
   if(typeof original!=='function'){row.state='not a function ('+typeof original+')';return;}
   const own=Object.prototype.hasOwnProperty.call(holder,key);
   const descriptor=own?Object.getOwnPropertyDescriptor(holder,key):null;
   const w={label,holder,key,original,own,descriptor,counting:true,wrapper:null};
   w.wrapper=function(){
    if(w.counting&&st.active){
     try{
      row.count++;
      if(row.calls.length<SAMPLES){const args=[];for(let i=0;i<3&&i<arguments.length;i++)args.push(text(arguments[i]));row.calls.push({at:at(),args});}
      if(label==='load-sounds'||label==='unload-sounds')mark(label+' '+text(arguments[0]));
     }catch(e){}
    }
    return original.apply(this,arguments);
   };
   let placed=false;
   try{
    if(descriptor&&!descriptor.writable&&descriptor.configurable)Object.defineProperty(holder,key,Object.assign({},descriptor,{value:w.wrapper}));
    else holder[key]=w.wrapper;
    placed=holder[key]===w.wrapper;
   }catch(e){placed=false;}
   if(!placed){
    try{if(holder[key]!==original){if(own)Object.defineProperty(holder,key,descriptor);else delete holder[key];}}catch(e){}
    row.state='not replaceable';return;
   }
   wrapped.push(w);row.state='counting';
  };
  const unwrapAll=()=>{
   let restored=0;
   for(const w of wrapped.splice(0).reverse()){
    w.counting=false;
    try{
     if(w.holder[w.key]===w.wrapper){
      if(w.own)Object.defineProperty(w.holder,w.key,w.descriptor);else delete w.holder[w.key];
      if(w.holder[w.key]===w.original){restored++;st.calls[w.label].state='put back';}
      else{st.left.push(w.label+': not put back');st.calls[w.label].state='not put back';}
     }else{st.left.push(w.label+': wrapped again by something else; left in place, passing calls through');st.calls[w.label].state='left as a pass-through';}
    }catch(e){st.left.push(w.label+': '+clip(e,100));}
   }
   return restored;
  };
  // ---- (b) the sponsor and the loop names
  let adrenaName={name:'Soldier_Adrenaline_Inject',from:'the name run sounds1 measured'};
  const barrierLoop=spelled('Medi|cShi|eldAc|tor'),barrierDeploy=spelled('Medi|cShi|eldAc|torDe|ploy');
  const sponsorFacts=()=>{
   const r={},q=reader(r);let ps=null,sp=null;
   q('sponsor',()=>{ps=pc.PlayerState;sp=ps?ps.PlayerSponsor:null;return text(sp);});
   if(sp){
    q('sponsor-tag',()=>tagText(sp.SponsorTag).name);
    q('granted',()=>sp.GrantedItemClasses.length);
    q('granted-loaded',()=>sp.GrantedItemClassesLoaded.length);
   }
   if(ps)q('pending',()=>text(ps.PendingSponsor));
   return r;
  };
  const soundTables=barrierName=>({
   'barrier-loop':Object.assign(loopAnswers(barrierName||barrierLoop),{from:barrierName?'the barrier':'the barrier script literal at 24083'}),
   'barrier-deploy':{name:barrierDeploy,type:8,'third-person':exists(LibAudio,'Does3POneShotSoundExist',barrierDeploy,8),'first-person':exists(LibAudio,'Does1POneShotSoundExist',barrierDeploy,8)},
   'adrenaline-loop':Object.assign(loopAnswers(adrenaName.name),{from:adrenaName.from})
  });
  let lastSponsor;
  const sponsorStep=()=>{
   let now;try{const ps=pc.PlayerState;now=text(ps?ps.PlayerSponsor:null);}catch(e){now='unreadable';}
   if(lastSponsor===undefined){lastSponsor=now;return;}
   if(now===lastSponsor)return;
   const from=lastSponsor;lastSponsor=now;counters['sponsor-changes']++;
   if(st.sponsors.length>=24)return;
   const rec={at:at(),from,to:now,reads:[]};st.sponsors.push(rec);
   mark('sponsor '+now);
   const readNow=label=>{counters['sponsor-reads']++;rec.reads.push({label,at:at(),sponsor:sponsorFacts(),tables:soundTables(null)});};
   readNow('at-change');
   later(1000,'sponsor read',()=>readNow('one-second'));
   later(3000,'sponsor read',()=>readNow('three-seconds'));
  };
  // ---- (a) the trap
  const sourceAbility=(trap,instigator)=>{
   const avatar=instigator&&instigator.AvatarState;
   if(!avatar)return null;
   const wanted=classOf(trap);
   for(const get of [a=>a.getPrimaryEquipment(),a=>a.getSecondaryEquipment(),a=>a.getTertiaryEquipment()]){
    try{const item=get(avatar),ability=item?item.GetPrimaryAbilityInstance():null;if(ability&&ability.PlacedActor&&text(ability.PlacedActor)==='class '+wanted)return ability;}catch(e){}
   }
   return null;
  };
  const readTrap=(actor,label)=>{
   counters['trap-reads']++;
   const r={label,at:at()},q=reader(r);
   if(gone(actor)){r.gone=true;return r;}
   classFacts(actor,r,q,trapClasses);
   q('lifetime-loop',()=>text(actor.LifetimeLoop));
   q('lifetime-loop-id',()=>text(actor.LifetimeLoopID));
   q('deploy-voice-tag',()=>tagText(actor.TeamVODeployGameplayTag));
   q('activate-event',()=>text(actor.ActivateAudioEvent));
   q('activate-loop-name',()=>text(actor.ActivateLoopAudioEventId));
   q('activation-delay',()=>text(actor.ActivationDelay));
   q('stealth-event',()=>text(actor.StealthAudioEvent));
   q('unstealth-event',()=>text(actor.UnstealthAudioEvent));
   let instigator=null;
   q('instigator',()=>{instigator=actor.Instigator;return text(instigator);});
   q('instigator-call',()=>{const i=actor.GetInstigator();if(!instigator)instigator=i;return text(i);});
   q('begin-play-marks',()=>{const o={};const bq=reader(o);bq('decal-material',()=>text(actor.DMI_DecalRadius));bq('mesh-material',()=>text(actor.DMI_MainSkeletalMesh));return o;});
   q('machine',()=>{
    const m=actor.ActorSM;
    if(m===undefined)return 'not reachable: no such field on this object';
    if(m===null)return 'null';
    const o={present:text(m)},mq=reader(o);
    mq('running',()=>typeof m.IsActive==='function'?m.IsActive():'not reachable');
    mq('current',()=>typeof m.GetCurrentStateName==='function'?text(m.GetCurrentStateName()):'not reachable');
    return o;
   });
   q('lifetime-loop-tables',()=>typeof actor.LifetimeLoop==='string'&&actor.LifetimeLoop?loopAnswers(actor.LifetimeLoop):'no name');
   q('place-voice-tag',()=>{const a=sourceAbility(actor,instigator);return a?tagText(a.TeamVOGameplayTag):'no ability of the instigator places this class';});
   return r;
  };
  // ---- (b) the barrier
  const readBarrier=(actor,label)=>{
   counters['barrier-reads']++;
   const r={label,at:at()},q=reader(r);
   if(gone(actor)){r.gone=true;return r;}
   classFacts(actor,r,q,barrierClasses);
   let name=null;
   q('sound-name',()=>{const n=actor.GameSoundName;if(typeof n==='string'&&n)name=n;return text(n);});
   q('loop-id',()=>text(actor.inWorldLoopSoundID));
   q('tables',()=>soundTables(name));
   q('player',()=>sponsorFacts());
   return r;
  };
  // ---- (d) cue actors
  const CUE_FIELDS=[['instant-1p','InstantAKEvent1P'],['instant-3p','InstantAKEvent3P'],['seamless','bUseSeamlessLoopGameSound'],
   ['loop-name','LoopGameSoundName'],['loop-id','LoopSound'],['loop-id-3p','LoopSound3P'],['playing-1p-loop','bIsPlaying1PLoopSound'],
   ['heal-low-name','AkHealLowHealthGameSoundName'],['heal-full-name','AkHealFullHealthGameSoundName'],
   ['heal-low-id','healOverTimeLowHealthSound'],['heal-full-id','healOverTimeFullHealthSound'],
   ['ear-ring-on','EarRingActiveState'],['ear-ring-off','EarRingDefaultState'],['scene-snapshot','UseSceneSnapshot'],
   ['active-flag','bActive'],['cached-target','CachedTarget'],['start-time','StartTime'],['target-actor','TargetActor'],['camera-modifier','CameraModifier']];
  const readCue=(actor,label)=>{
   counters['cue-reads']++;
   const r={label,at:at()},q=reader(r);
   if(gone(actor)){r.gone=true;return r;}
   classFacts(actor,r,q,cueClasses);
   const f={};const fq=reader(f);
   for(const [mine,theirs] of CUE_FIELDS)fq(mine,()=>text(actor[theirs]));
   r.fields=f;
   q('tick-enabled',()=>actor.IsActorTickEnabled());
   const tables={};
   for(const [mine,get] of [['loop-name',()=>actor.LoopGameSoundName],['heal-low-name',()=>actor.AkHealLowHealthGameSoundName],['heal-full-name',()=>actor.AkHealFullHealthGameSoundName]]){
    let n=null;try{n=get();}catch(e){}
    if(typeof n==='string'&&n)tables[mine]=loopAnswers(n);
   }
   r.tables=tables;
   // Adrena-Link's own loop name for the barrier comparison, as its cue passes it.
   try{const n=actor.LoopGameSoundName;if(/Adrenaline_Lifetime/.test(classOf(actor))&&typeof n==='string'&&n)adrenaName={name:n,from:'a seen '+classOf(actor)};}catch(e){}
   return r;
  };
  // ---- the three looks per actor
  const seen=new Set();
  const isA=(actor,cls)=>{try{return !!cls&&actor instanceof cls;}catch(e){return false;}};
  // listed: the list the actor came from ('overlaps', 'shields', 'cues'), or '' from the all-actor scan.
  const take=(actor,how,listed)=>{
   if(seen.has(actor))return;
   const cls=classOf(actor);
   let list=null,reader1=null,cap=0,kind='';
   if(/SlowTrap/.test(cls)){
    // The kit's equipment item (BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C) and its targeting actor
    // (TA_AreaControl_Tertiary_Duality_SlowTrap_C) are actors with SlowTrap in the name too (run sounds1 kit logs);
    // only the placed overlap actor is the trap. The others are counted by class.
    if(kinds.overlaps&&listed!=='overlaps'&&!isA(actor,kinds.overlaps)){
     seen.add(actor);counters['other-slowtrap-actors']++;
     const o=st['other-slowtrap-classes'];if(o[cls]||Object.keys(o).length<12)o[cls]=(o[cls]||0)+1;
     return;
    }
    list=st.traps;reader1=readTrap;cap=MAX_TRAPS;kind='trap';counters['traps-seen']++;
   }
   else if(listed==='shields'||isA(actor,kinds.shields)){list=st.barriers;reader1=readBarrier;cap=MAX_BARRIERS;kind='barrier';counters['barriers-seen']++;}
   else if(/^GC_/.test(cls)){
    list=st.cues;reader1=readCue;cap=MAX_CUES;kind='cue';counters['cues-seen']++;
    st['cue-classes'][cls]=(st['cue-classes'][cls]||0)+1;
    if(st['cue-classes'][cls]>PER_CLASS)cap=-1;
   }else return;
   seen.add(actor);
   if(how==='full')counters['found-by-full-scan']++;
   if(cap<0||list.length>=cap){if(kind==='cue')counters['cues-not-kept']++;return;}
   const rec={kind,at:at(),'class-name':cls,'found-by':how,reads:[]};list.push(rec);
   mark(kind+' '+cls);
   try{rec.reads.push(reader1(actor,'first-sight'));}catch(e){fail(kind+' first read',e);}
   later(1000,kind+' read',()=>rec.reads.push(reader1(actor,'one-second')));
   later(5000,kind+' read',()=>rec.reads.push(reader1(actor,'five-seconds')));
  };
  // ---- (c) the Adrena-Link window
  const tagNames=value=>{
   const found=[];
   const walk=v=>{
    if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&found.indexOf(v)<0)found.push(v);}
    else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);
   };
   walk(JSON.parse(JSON.stringify(value)));
   return found;
  };
  const findAdrenaline=pawn=>{
   const avatar=pawn&&pawn.AvatarState;
   if(!avatar)return null;
   for(const get of [a=>a.getPrimaryEquipment(),a=>a.getSecondaryEquipment(),a=>a.getTertiaryEquipment()]){
    try{const item=get(avatar),ability=item?item.GetPrimaryAbilityInstance():null;if(ability&&ability.AdrenalineUseMontage1P)return ability;}catch(e){}
   }
   return null;
  };
  const machineOf=ability=>{
   let m=null;try{m=ability.AdrenalineSM;}catch(e){}
   if(m&&typeof m.GetCurrentStateName==='function')return m;
   try{const all=Array.from(ability.StateMachines||[]);if(all.length&&typeof all[0].GetCurrentStateName==='function')return all[0];}catch(e){}
   return null;
  };
  const machineRunning=m=>{try{return !!(m&&m.IsActive());}catch(e){return false;}};
  let win=null,tagWas=false,machineWas=false;
  const COLUMNS=['ms','frame','active-1p','active-1p-at','playing-1p','ability-1p-at','active-3p','active-3p-at','playing-3p','ability-3p-at','state','repeat'];
  const r3=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*1000)/1000:null;
  const frameNow=()=>{try{const f=Number(LibSystem.GetFrameCount());return Number.isFinite(f)?f:null;}catch(e){return null;}};
  const nameIndex=(w,v)=>{if(v===null||v===undefined)return -1;const n=text(v);let i=w.names.indexOf(n);if(i<0){if(w.names.length>=40)return -2;w.names.push(n);i=w.names.length-1;}return i;};
  const side=(w,mesh,montage,key)=>{
   let anim=null;
   try{anim=mesh?mesh.GetAnimInstance():null;}catch(e){if(!w.errors[key+'-anim'])w.errors[key+'-anim']=clip(e,80);}
   if(!anim)return [-3,null,null,null];
   let active=null,activeAt=null,playing=null,abilityAt=null;
   try{active=anim.GetCurrentActiveMontage();}catch(e){if(!w.errors[key+'-active'])w.errors[key+'-active']=clip(e,80);active=undefined;}
   if(active)try{activeAt=r3(anim.Montage_GetPosition(active));}catch(e){if(!w.errors[key+'-active-at'])w.errors[key+'-active-at']=clip(e,80);}
   if(montage){
    try{playing=anim.Montage_IsPlaying(montage)?1:0;}catch(e){if(!w.errors[key+'-playing'])w.errors[key+'-playing']=clip(e,80);}
    try{abilityAt=r3(anim.Montage_GetPosition(montage));}catch(e){if(!w.errors[key+'-ability-at'])w.errors[key+'-ability-at']=clip(e,80);}
   }
   return [active===undefined?-4:nameIndex(w,active),activeAt,playing,abilityAt];
  };
  const frameRead=()=>{
   const w=win;if(!w)return;
   if(!st.active){closeWindow('stopped');return;}
   const ms=at()-w.at;
   if(ms>=WINDOW_MS){closeWindow('eight seconds');return;}
   const f=frameNow();
   if(f!==null&&f===w.lastFrame)return;
   w.lastFrame=f;
   let mesh1=null,mesh3=null;try{mesh1=w.pawn.Mesh1P;}catch(e){}try{mesh3=w.pawn.Mesh;}catch(e){}
   const a=side(w,mesh1,w.m1,'first'),b=side(w,mesh3,w.m3,'third');
   let s=-1;if(w.machine){try{s=machineRunning(w.machine)?nameIndex(w,w.machine.GetCurrentStateName()):-1;}catch(e){s=-2;}}
   const body=[].concat(a,b,[s]);
   const key=body.join(',');
   if(key===w.lastKey&&w.rows.length){w.rows[w.rows.length-1][11]++;counters['frames-repeated']++;return;}
   w.lastKey=key;
   if(counters['frame-rows']>=MAX_ROWS){counters['rows-dropped']++;return;}
   w.rows.push([ms,f].concat(body,[0]));counters['frame-rows']++;
  };
  const openWindow=(by,detail)=>{
   if(win||st.windows.length>=MAX_WINDOWS)return;
   let pawn=null;try{pawn=pc.K2_GetPawn();}catch(e){}
   const ability=findAdrenaline(pawn);
   if(!ability)counters['window-ability-missing']++;
   const w={at:at(),by,detail:clip(detail,96),body:text(pawn),ability:text(ability),columns:COLUMNS,names:[],rows:[],errors:{},
    pawn,m1:null,m3:null,machine:null,lastFrame:undefined,lastKey:null,ended:null,why:''};
   const q=reader(w);
   if(ability){
    q('montage-1p',()=>{w.m1=ability.AdrenalineUseMontage1P||null;return text(w.m1);});
    q('montage-3p',()=>{w.m3=ability.AdrenalineUseMontage3P||null;return text(w.m3);});
    w.machine=machineOf(ability);
    w['machine-found']=!!w.machine;
    for(const [mine,m] of [['first',w.m1],['third',w.m3]]){
     if(!m)continue;
     q(mine+'-length',()=>typeof m.GetPlayLength==='function'?r3(m.GetPlayLength()):'no getter');
     q(mine+'-stim-injected-at',()=>r3(LibSpectre.GetNotifyTriggerTimeForMontage(m,stimNotify)));
     q(mine+'-inject-remove-at',()=>r3(LibSpectre.GetNotifyTriggerTimeForMontage(m,removeNotify)));
    }
   }
   w['frame-source']=frameNow()===null?'timer ticks (no frame count)':'engine frame count';
   win=w;st.windows.push(w);counters['windows-opened']++;
   mark('adrenaline window open');
   frameRead();
   frameId=setInterval(()=>{try{frameRead();}catch(e){fail('frame read',e);closeWindow('error');}},1);
  };
  const closeWindow=why=>{
   if(frameId!==null){clearInterval(frameId);frameId=null;}
   const w=win;if(!w)return;
   win=null;w.ended=at();w.why=why;counters['windows-closed']++;
   w.pawn=null;w.m1=null;w.m3=null;w.machine=null;
   mark('adrenaline window closed');
  };
  const adrenalineStep=()=>{
   let pawn=null;try{pawn=pc.K2_GetPawn();}catch(e){return;}
   let tag=null;
   try{const names=tagNames(pawn.AvatarState.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags());tag=names.find(n=>/Adrenaline/.test(n))||null;}catch(e){}
   let running=false;
   try{const ability=findAdrenaline(pawn);running=machineRunning(ability&&machineOf(ability));}catch(e){}
   if(tag&&!tagWas)openWindow('tag',tag);
   else if(running&&!machineWas)openWindow('machine','the ability machine began running');
   tagWas=!!tag;machineWas=running;
  };
  // ---- the 100 ms look
  const live=()=>st.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
  const look=()=>{
   counters.looks++;
   for(const kind of ['overlaps','shields','cues']){
    if(!kinds[kind])continue;
    let actors=[];try{actors=listOf(kinds[kind]);}catch(e){fail('list '+kind,e);continue;}
    for(const a of actors)try{take(a,'look',kind);}catch(e){fail('take',e);}
   }
   if(counters.looks%FULL_EVERY===1){
    counters['full-scans']++;
    try{for(const a of listOf(AActor)){const c=classOf(a);if(/SlowTrap|^GC_/.test(c))take(a,'full','');}}catch(e){fail('full scan',e);}
   }
   try{sponsorStep();}catch(e){fail('sponsor',e);}
   try{adrenalineStep();}catch(e){fail('adrenaline',e);}
  };
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.watching=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(scanId!==null){clearInterval(scanId);scanId=null;}
   closeWindow(st.why);
   for(const id of timeouts)try{clearTimeout(id);}catch(e){}
   timeouts.clear();
   const restored=unwrapAll();
   seen.clear();
   mark('stop');
   return {restored,left:st.left.slice()};
  };
  // ---- the reply's parts
  const short=list=>list.map(rec=>{
   const first=rec.reads[0]||{},lastRead=rec.reads[rec.reads.length-1]||{};
   const o={kind:rec.kind,at:rec.at,'class-name':rec['class-name'],reads:rec.reads.length,'script-classes':first['script-classes'],role:first.role};
   if(rec.kind==='trap'){o['lifetime-loop']=first['lifetime-loop'];o.machine=lastRead.machine;o['begin-play-marks']=lastRead['begin-play-marks'];}
   if(rec.kind==='barrier'){o['sound-name']=first['sound-name'];o['loop-id']=first['loop-id'];o.tables=first.tables;}
   if(rec.kind==='cue'&&lastRead.fields){o['active-flag']=lastRead.fields['active-flag'];o['start-time']=lastRead.fields['start-time'];o['loop-id']=lastRead.fields['loop-id'];}
   return o;
  });
  const windowHead=w=>{const o={};for(const k of Object.keys(w))if(['rows','pawn','m1','m3','machine','lastFrame','lastKey'].indexOf(k)<0)o[k]=w[k];o['row-count']=w.rows.length;return o;};
  st.report=function(){
   const calls={};for(const k of Object.keys(st.calls))calls[k]={count:st.calls[k].count,state:st.calls[k].state};
   return {version:VERSION,active:st.active,watching:st.watching,why:st.why,at:at(),ended:st.ended,'watch-ms':WATCH_MS,counters:Object.assign({},counters),
    calls,left:st.left.slice(),traps:short(st.traps),'other-slowtrap-classes':Object.assign({},st['other-slowtrap-classes']),barriers:short(st.barriers),'cue-classes':Object.assign({},st['cue-classes']),cues:short(st.cues).slice(0,12),
    windows:st.windows.map(w=>({at:w.at,by:w.by,detail:w.detail,ended:w.ended,why:w.why,rows:w.rows.length,'montage-1p':w['montage-1p'],'montage-3p':w['montage-3p'],
     'played-1p':w.rows.some(r=>r[4]===1),'played-3p':w.rows.some(r=>r[8]===1),'furthest-1p':w.rows.reduce((m,r)=>r[5]!==null&&r[5]>m?r[5]:m,-1),'furthest-3p':w.rows.reduce((m,r)=>r[9]!==null&&r[9]>m?r[9]:m,-1)})),
    sponsors:st.sponsors.length,'adrenaline-loop-name-from':adrenaName.from,errors:st.errors.slice()};
  };
  const items=()=>{
   const out=[{kind:'overview',report:st.report()}];
   for(const rec of st.traps.concat(st.barriers,st.cues))out.push(rec);
   for(const rec of st.sponsors)out.push(Object.assign({kind:'sponsor-change'},rec));
   out.push({kind:'calls',calls:st.calls});
   st.windows.forEach((w,i)=>{
    out.push(Object.assign({kind:'window',index:i},windowHead(w)));
    for(let from=0;from<w.rows.length;from+=ROWS_PER_ITEM)out.push({kind:'rows',window:i,from,rows:w.rows.slice(from,from+ROWS_PER_ITEM)});
   });
   return out;
  };
  const pack=list=>{
   const pages=[];let cur=[],n=0;
   for(let it of list){
    let s=JSON.stringify(it);if(s===undefined)continue;
    if(s.length>PAGE_CHARS){it={kind:'cut',of:it.kind,text:s.slice(0,PAGE_CHARS-400)};s=JSON.stringify(it);}
    if(cur.length&&n+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];n=0;}
    cur.push(it);n+=s.length+1;
   }
   if(cur.length)pages.push(cur);
   return pages;
  };
  st.collect=function(n){
   const pages=pack(items());
   const page=n===undefined?st.cursor:Math.max(0,Math.floor(n));
   st.cursor=page+1;
   return {page,pages:pages.length,done:page+1>=pages.length,active:st.active,items:pages[page]||[]};
  };
  // ---- install
  wrapOne('load-sounds',()=>LibAudio,'loadSounds');
  wrapOne('unload-sounds',()=>LibAudio,'unloadSounds');
  wrapOne('set-rtpc',()=>LibAkAudio,'SetRTPCValue');
  wrapOne('set-state',()=>LibAkAudio,'SetState');
  global.soundFacts=st;
  // What is already there is not new: only actors that appear from now on are taken.
  for(const kind of Object.keys(kinds))if(kinds[kind])try{for(const a of listOf(kinds[kind]))seen.add(a);}catch(e){fail('first list '+kind,e);}
  try{for(const a of listOf(AActor)){const c=classOf(a);if(/SlowTrap|^GC_/.test(c))seen.add(a);}}catch(e){fail('first full list',e);}
  const baseline={at:at(),player:sponsorFacts(),tables:soundTables(null),'already-there':seen.size,
   lists:{overlaps:!!kinds.overlaps,shields:!!kinds.shields,cues:!!kinds.cues}};
  st.baseline=baseline;
  try{const ps=pc.PlayerState;lastSponsor=text(ps?ps.PlayerSponsor:null);}catch(e){lastSponsor='unreadable';}
  try{const p=pc.K2_GetPawn();tagWas=tagNames(p.AvatarState.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags()).some(n=>/Adrenaline/.test(n));machineWas=machineRunning(machineOf(findAdrenaline(p)));}catch(e){}
  const until=Date.now()+WATCH_MS;
  st.watching=true;
  scanId=setInterval(()=>{
   try{
    if(!live()){st.dispose('the range was left');return;}
    if(Date.now()>=until){st.dispose('six minutes over');return;}
    look();
   }catch(e){fail('look',e);}
  },SCAN_MS);
  mark('start');
  return say({word,started:true,version:VERSION,'watch-ms':WATCH_MS,calls:Object.keys(st.calls).reduce((o,k)=>(o[k]=st.calls[k].state,o),{}),baseline});
 }catch(e){
  try{if(word==='start'&&global.soundFacts&&global.soundFacts.active)global.soundFacts.dispose('could not start');}catch(x){}
  return say({word,error:String(e).slice(0,200)});
 }
})();
