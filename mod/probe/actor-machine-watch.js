// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses nothing and changes nothing the game
// decides; it only reads. Unmeasured: it has never run in the game.
//
// What it is for. mod/candidate/actor-state-machines.js starts the state machines of
// the actors in its table. To judge it, a run needs, per actor of those classes, its
// machine over time and the few facts the kit notes name as the visible sign of each
// item working (tools/pending/kits/*.md, "test" lines): this records them, with or
// without the candidate. It generalises mod/probe/trap-watch.js.
// Notes: tools/pending/kits/actor-state-machines.md.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start            watch for up to 5 minutes, a look every 100 ms
//   collect          the next page (well under the ~49,000 characters a reply
//                    carries); 'collect-<n>' gives page n (from 0)
//   stop             end the watch (timer cleared); the record stays for collect
//   (anything else)  the overview
// The state is global.actorMachineWatch: report(), collect(n), dispose(why).
//
// Per actor (an instance of one of the table's script classes, listed by its native
// base class and told by instanceof, as trap-watch.js tells the trap; at most 6 per
// key), the game's own names read (shipping-bundle.js lines):
//  - every look: <machine>.IsActive() and GetCurrentStateName(), kept only when they
//    change, with the time: 'rows' [ms, running 0/1, state label] (labels are the
//    lower-case forms of the class's own state names, compared here, never written;
//    'none' when not running, 'other' for a name not in the table);
//  - every fifth look and at every state change, kept only when something changed
//    ('facts', at most 40 per actor): the 2D distance in cm (to 25 cm) to the range
//    dummy, to the possessed body and to the world origin; whether a life span is set
//    (GetLifeSpan() > 0: the drone's FlyingOff and ShuttingDown set one, 30324, 30333); and
//    per key:
//      nano-sphere      tracked (trackedPawn set, 25789), overlap-collision
//                       (OverlapCollisionComp.GetCollisionEnabled(), 25701)
//      wave-scan-device waves-fired (WavesFired, 36029)
//      arc-sentry       pivot-yaw (RotationPivot's world yaw, to 15 degrees: the sweep,
//                       36679), scan-collision (VisionOverlapBoxComponent, 36859), health
//      pathmaker-dome   shield-collision (ShieldStaticMesh, 23211), health
//  - once, at first sight ('once'): the actor's own timing values (TotalDuration, GrowLifetime,
//    ChargeUpTime, DeployDuration and the like: UPROPERTYs a Blueprint may set, so a run's
//    terms take these and not the script defaults), and the loop names the states configure from the actor
//    ('loop-name', for the drone also 'fly-loop-name'); and for arc-sentry what the detection
//    binding would need (summary, Lookout second reading): the kind of VisionOverlapTriggerComponent.
//    OnBeginOverlap, whether the sentry's source item is set (36703), whether
//    InstigatorAvatarState is set (36695), whether the dummy is a JS_SpectrePawnFT (36691).
// If a sound recording is open (mod/probe/sound-capture.js), state changes are
// marked in it as 'watch <key> <index> <state>'. Labels are lower-case and hyphenated
// on purpose: the engine rewrites reflected names in script text.
// What it cannot show: a state that lasts less than one look (100 ms).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.actorMachineWatch;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop')return say({word,stopped:old.dispose('stopped by the stage'),report:old.report()});
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-watching':true});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.actorMachineWatch=null;
  const VERSION=1,SCAN_MS=100,WATCH_MS=5*60*1000,FACTS_EVERY=5,MAX_PER_KEY=6,MAX_ROWS=60,MAX_FACTS=40,PAGE_CHARS=40000,MAX_ERRORS=20;
  const spelled=s=>s.split('|').join('');
  const read=(f,fallback)=>{try{const v=f();return v===undefined?'none':v;}catch(e){return fallback===undefined?'unreadable':fallback;}};
  const collision=c=>read(()=>c.GetCollisionEnabled());
  const kindOf=d=>{
   if(d===undefined)return 'none';
   if(d===null)return 'null';
   try{if(typeof TMulticastDelegate!=='undefined'&&d instanceof TMulticastDelegate)return 'multicast';}catch(e){}
   try{if(typeof TDelegate!=='undefined'&&d instanceof TDelegate)return 'single';}catch(e){}
   return 'other '+typeof d;
  };
  // The same classes, fields and states as mod/candidate/actor-state-machines.js (the tests check they agree).
  const table=[
   {key:'dead-zone',cls:'JS_Distor|tionField_Over|lapActor',base:'overlap',field:'DistortionFieldSM',states:[['Active','active'],['WindingDown','winding-down']],extra:null},
   {key:'nano-sphere',cls:'JS_Momen|tum_Seeker|Projectile',base:'projectile',field:'SeekerSM',states:[['StartingUp','starting-up'],['Seeking','seeking'],['Draining','draining'],['ShuttingDown','shutting-down']],
    extra:a=>({tracked:read(()=>a.trackedPawn!==null&&a.trackedPawn!==undefined),'overlap-collision':collision(a.OverlapCollisionComp)})},
   {key:'wave-scan-dagger',cls:'JS_Pulse|Scanner_Pro|jectile',base:'projectile',field:'ProjectileSM',states:[['Waiting','waiting'],['SpawnDevice','spawn-device']],extra:null},
   {key:'wave-scan-device',cls:'JS_Pulse|Scanner_Plan|tedActor',base:'stateful',field:'ActorSM',states:[['Deploying','deploying'],['ChargingUp','charging-up'],['FireWave','fire-wave'],['Deployed','deployed'],['ShuttingDown','shutting-down']],
    extra:a=>({'waves-fired':read(()=>a.WavesFired)})},
   {key:'arc-sentry',cls:'JS_Watcher|Sentry|Actor',base:'stateful',field:'ActorSM',states:[['Deploying','deploying'],['Searching','searching'],['ShuttingDown','shutting-down'],['Destroyed','destroyed']],
    extra:a=>({'pivot-yaw':read(()=>Math.round(a.RotationPivot.K2_GetComponentRotation().Yaw/15)*15),'scan-collision':collision(a.VisionOverlapBoxComponent),health:read(()=>a.HealthComponent.GetCurrentHealth())}),
    once:(a,dummy)=>{const ft=global[spelled('JS_Spec|trePawn|FT')];return {'trigger-begin':read(()=>kindOf(a.VisionOverlapTriggerComponent.OnBeginOverlap)),
     'source-item':read(()=>!!a.SpawnedActorDataComponent.GetSourceItem()),'instigator-avatar':read(()=>!!a.InstigatorAvatarState),
     'dummy-pawn-ft':dummy?read(()=>typeof ft==='function'&&dummy instanceof ft):'no dummy'};}},
   {key:'glare-burst',cls:'JS_Recon_|Charge|Flash',base:'stateful',field:'ActorSM',states:[['ChargingUp','charging-up'],['Flashing','flashing'],['FlyingOff','flying-off'],['ShuttingDown','shutting-down']],extra:null},
   {key:'pathmaker-dome',cls:'JS_Kit8_|Recall|Shield',base:'overlap',field:'ActorSM',states:[['ShieldGrow','shield-grow'],['ShieldActive','shield-active'],['ShieldShuttingDown','shield-shutting-down'],['ShieldDestroyed','shield-destroyed']],
    extra:a=>({'shield-collision':collision(a.ShieldStaticMesh),health:read(()=>a.HealthComponent.GetCurrentHealth())})},
   {key:'patches-robot',cls:'JS_Kit8_|Healing|Robot',base:'overlap',field:'ActorSM',states:[['BotWindUp','bot-wind-up'],['BotActive','bot-active'],['BotWindDown','bot-wind-down'],['BotShutDown','bot-shut-down']],extra:null}];
  // The actor's own timing values (UPROPERTYs a Blueprint may override), read once so that a run's terms can use
  // what this actor really has instead of the script defaults (bundle 10441-10442, 25986-25988, 36547, 36202-36208,
  // 36825-36829, 30371-30373, 23281-23283).
  // Second reader: also the loop names the states configure from the actor (10384 ActiveLoopingSoundName, 30258
  // ChargeUpLoopName, 30237 DroneFlyLoopName, 36674 ScanLoopEventName, 23116 ShieldLoopEventName), UPROPERTYs too,
  // so that a sound term names the loop this actor really asks for (the sphere's is a literal, 25633).
  const times={'dead-zone':[['total-duration','TotalDuration'],['wind-down-duration','WindDownDuration'],['loop-name','ActiveLoopingSoundName']],
   'nano-sphere':[['seek-duration','SeekDuration'],['drain-duration','DrainDuration'],['shutdown-duration','ShutdownDuration']],
   'wave-scan-dagger':[['shutdown-duration','ShutdownDuration']],
   'wave-scan-device':[['initial-wave-delay','InitialWaveDelay'],['pre-wave-charge-time','PreWaveChargeTime'],['delay-between-waves','DelayBetweenWaves'],['total-waves-to-fire','TotalWavesToFire'],['shutdown-time','ShutdownTime']],
   'arc-sentry':[['deploy-duration','DeployDuration'],['shutdown-duration','ShutdownDuration'],['loop-name','ScanLoopEventName']],
   'glare-burst':[['charge-up-time','ChargeUpTime'],['fly-off-time','FlyOffTime'],['shut-down-time','ShutDownTime'],['loop-name','ChargeUpLoopName'],['fly-loop-name','DroneFlyLoopName']],
   'pathmaker-dome':[['grow-lifetime','GrowLifetime'],['shield-active-lifetime','ShieldActiveLifetime'],['loop-name','ShieldLoopEventName']],
   'patches-robot':[]};
  const bases={overlap:typeof ASpectreOverlapActor!=='undefined'?ASpectreOverlapActor:null,
   projectile:typeof AAbilityProjectile!=='undefined'?AAbilityProjectile:null,
   stateful:typeof ASpectreStatefulActor!=='undefined'?ASpectreStatefulActor:null};
  const kinds=[];
  for(const t of table){let cls=null;try{cls=global[spelled(t.cls)];}catch(e){}kinds.push({spec:t,cls:typeof cls==='function'?cls:null,base:bases[t.base],count:0});}
  const began=Date.now(),at=()=>Date.now()-began;
  const counters={looks:0,'actors-seen':0,'state-changes':0,'facts-kept':0,'facts-dropped':0,'rows-dropped':0,marks:0};
  const classes={};for(const k of kinds)classes[k.spec.key]=k.cls?(k.base?'found':'no base'):'missing';
  const st={version:VERSION,controller:pc,active:true,watching:false,why:'',ended:null,counters,actors:[],errors:[],cursor:0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
  const mark=text=>{try{if(global.soundCapture&&global.soundCapture.mark('watch '+text))counters.marks++;}catch(e){}};
  const stateOf=(kind,machine)=>{
   let running=false,name='None';
   try{running=!!machine.IsActive();name=String(machine.GetCurrentStateName());}catch(e){return [0,'unreadable'];}
   if(!running)return [0,'none'];
   for(const [n,label] of kind.spec.states)if(n===name)return [1,label];
   return [1,'other'];
  };
  const flat=(p,q)=>{try{return Math.round(Math.hypot(p.X-q.X,p.Y-q.Y)/25)*25;}catch(e){return 'unreadable';}};
  const where=a=>{try{return a.K2_GetActorLocation();}catch(e){return null;}};
  const findDummy=()=>{
   try{const cls=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
    return Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;}catch(e){return null;}
  };
  const facts=(kind,actor)=>{
   const dummy=findDummy();let body=null;try{body=pc.K2_GetPawn();}catch(e){}
   const here=where(actor);
   const f={'dummy-cm':dummy&&here?flat(here,where(dummy)):'no dummy','body-cm':body&&here?flat(here,where(body)):'no body',
    'origin-cm':here?flat(here,{X:0,Y:0}):'unreadable','life-on':read(()=>actor.GetLifeSpan()>0)};
   if(kind.spec.extra)try{Object.assign(f,kind.spec.extra(actor));}catch(e){fail('facts '+kind.spec.key,e);}
   return f;
  };
  const records=new Map();
  const look=()=>{
   counters.looks++;
   const lists=new Map();
   for(const kind of kinds){
    if(!kind.cls||!kind.base)continue;
    let actors=lists.get(kind.spec.base);
    if(!actors){actors=[];try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,kind.base).OutActors);}catch(e){fail('list '+kind.spec.base,e);}lists.set(kind.spec.base,actors);}
    for(const actor of actors){
     let mine=false;try{mine=actor instanceof kind.cls;}catch(e){}
     if(!mine)continue;
     let rec=records.get(actor);
     if(rec&&rec.kind!==kind)continue;
     if(!rec){
      if(kind.count>=MAX_PER_KEY)continue;
      // 'actor-name': the engine's own name of the actor (its Blueprint class), so that a run can tell which Blueprint
      // the script class was found under (the Blueprint-to-script chains of these effect actors are not recorded).
      rec={kind,key:kind.spec.key,index:kind.count++,'seen-ms':at(),'actor-name':read(()=>String(actor).slice(0,90)),once:null,rows:[],facts:[],lastRow:'',lastFacts:'',lastFactsRow:'',ended:null};
      records.set(actor,rec);st.actors.push(rec);counters['actors-seen']++;
      rec.once={};
      for(const [label,field] of times[kind.spec.key]||[])rec.once[label]=read(()=>{const v=actor[field];return typeof v==='number'||typeof v==='boolean'||v===undefined||v===null?v:String(v).slice(0,60);});
      if(kind.spec.once)try{Object.assign(rec.once,kind.spec.once(actor,findDummy()));}catch(e){fail('once',e);}
      mark(rec.key+' '+rec.index+' seen');
     }
     let machine=null;try{machine=actor[kind.spec.field];}catch(e){}
     const [running,label]=machine?stateOf(kind,machine):[0,'no machine'];
     const now=running+label;
     if(now!==rec.lastRow){
      if(rec.lastRow!==''){counters['state-changes']++;mark(rec.key+' '+rec.index+' '+label);}
      if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),running,label]);else counters['rows-dropped']++;
      rec.lastRow=now;
     }
     if(counters.looks%FACTS_EVERY===1||now!==rec.lastFactsRow){
      rec.lastFactsRow=now;
      let f=null;try{f=facts(kind,actor);}catch(e){fail('facts',e);}
      const s=f?JSON.stringify(f):'';
      if(f&&s!==rec.lastFacts){rec.lastFacts=s;if(rec.facts.length<MAX_FACTS){rec.facts.push(Object.assign({ms:at()},f));counters['facts-kept']++;}else counters['facts-dropped']++;}
     }
    }
   }
   for(const [actor,rec] of Array.from(records.entries())){
    let isGone=false;try{isGone=UJavascriptLibrary.IsPendingKill(actor);}catch(e){}
    const listed=lists.get(rec.kind.spec.base);
    if(isGone||!listed||listed.indexOf(actor)<0){records.delete(actor);rec.ended=at();if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),0,'gone']);mark(rec.key+' '+rec.index+' gone');}
   }
  };
  let scanId=null;
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.watching=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(scanId!==null){clearInterval(scanId);scanId=null;}
   records.clear();
   return {why:st.why};
  };
  const brief=rec=>({key:rec.key,index:rec.index,'seen-ms':rec['seen-ms'],ended:rec.ended,rows:rec.rows.slice(0,20),'fact-count':rec.facts.length});
  st.report=function(){return {version:VERSION,active:st.active,watching:st.watching,why:st.why,at:at(),ended:st.ended,'watch-ms':WATCH_MS,classes,counters:Object.assign({},counters),actors:st.actors.map(brief),errors:st.errors.slice()};};
  const items=()=>{
   const out=[{kind:'overview',report:st.report()}];
   for(const rec of st.actors)out.push({kind:'actor',key:rec.key,index:rec.index,'actor-name':rec['actor-name'],'seen-ms':rec['seen-ms'],ended:rec.ended,once:rec.once,rows:rec.rows,facts:rec.facts});
   return out;
  };
  st.collect=function(n){
   const pages=[];let cur=[],used=0;
   for(let it of items()){
    let s=JSON.stringify(it);if(s===undefined)continue;
    if(s.length>PAGE_CHARS){it={kind:'cut',of:it.kind,text:s.slice(0,PAGE_CHARS-400)};s=JSON.stringify(it);}
    if(cur.length&&used+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];used=0;}
    cur.push(it);used+=s.length+1;
   }
   if(cur.length)pages.push(cur);
   const page=n===undefined?st.cursor:Math.max(0,Math.floor(n));
   st.cursor=page+1;
   return {page,pages:pages.length,done:page+1>=pages.length,active:st.active,items:pages[page]||[]};
  };
  global.actorMachineWatch=st;
  const live=()=>st.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
  const until=Date.now()+WATCH_MS;
  st.watching=true;
  look();
  scanId=setInterval(()=>{
   try{
    if(!live()){st.dispose('the range was left');return;}
    if(Date.now()>=until){st.dispose('five minutes over');return;}
    look();
   }catch(e){fail('look',e);}
  },SCAN_MS);
  mark('start');
  return say({word,started:true,version:VERSION,'watch-ms':WATCH_MS,classes,'actors-now':st.actors.length});
 }catch(e){
  try{if(word==='start'&&global.actorMachineWatch&&global.actorMachineWatch.active)global.actorMachineWatch.dispose('could not start');}catch(x){}
  return say({word,error:String(e).slice(0,200)});
 }
})();
