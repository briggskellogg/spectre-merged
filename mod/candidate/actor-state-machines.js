// CANDIDATE, for an unattended test session only. Not part of any build. Its copy as a
// step of the range setup is mod/restore-local-actor-state-machines.js, the same code
// from the first code line on (tools/test-actor-state-machines.cjs checks it), named by
// no step list until tools/pending/v65-actor-state-machines-setup.patch is applied.
// Notes with the evidence for every entry: tools/pending/kits/actor-state-machines.md.
//
// Proven in the game (FIRST-PRINCIPLES.md, "The five kit runs"; the judges' notes
// tools/pending/kits/run-<tag>.md): three entries passed every deciding term of their run
// with this candidate's former plain word, and only these are taken by the plain word now:
//  dead-zone       run asmar1   (active, winding-down 9,101 ms later, gone 1,000 ms after that)
//  nano-sphere     run asmmom1  (starting-up, seeking 500 ms later, shutting-down 6,000 ms, gone 1,500 ms)
//  pathmaker-dome  run asmkit81 (shield-grow, shield-active 1,001 ms later, shield-shutting-down 13,998 ms)
// Not proven: glare-burst (run asmrecon1 missed one band by 1 ms: a band written from the
// script, not from a run; a repeat is due), wave-scan-dagger (asmlook1: it plants a device
// that then sits idle), arc-sentry (asmlook1: no sweep seen, its search never ends),
// patches-robot (never spawned), wave-scan-device (INFERRED, never run).
//
// What is missing. Several items of the six kits place or spawn an actor whose
// own state machine nothing in this client starts: the dedicated server's start
// line was stripped from the client bundle (tools/pending/kits/summary.md and the
// six notes beside it). The same fault, its repair and a run that showed it
// working are Morrgen's trap (mod/candidate/trap-state-machine.js,
// tools/pending/presentation3/trap.md, FIRST-PRINCIPLES.md runs trap2 and trap3).
// This candidate is that engine, generalised to a table. The trap keeps its own
// candidate and is not in the table.
//
// The game's own, untouched, and called here: each machine's own start
// (activateStateMachine, shipping-bundle.js 76896-76898), each state's own
// listener function and its own removal of every listener when the state is
// cleaned up (addListener 76093-76097, ReceiveOnCleanUpState 76156-76157,
// StateTypes 77440-77476), and everything the states then do.
// The stand-ins: the moment of each start (a look every 50 ms after the actor's
// own begin-play has run, where the original sat inside begin-play or inside the
// spawner's callback), and, behind the word 'inferred' only, one listener line.
//
// The table (bundle lines; full evidence in the notes):
//  dead-zone        SIBLING-IDIOM  JS_DistortionField_OverlapActor.DistortionFieldSM in 'Active'
//                   (10381-10452; begin-play only calls super 10443-10445; nothing leads into
//                   Active; siblings 31097, 3980, 4905, 22224)
//  nano-sphere      SIBLING-IDIOM  JS_Momentum_SeekerProjectile.SeekerSM in 'StartingUp'
//                   (25664-26067; begin-play 26002-26005 has no start; sibling 6172, the Scout
//                   seeker with the same base and the same bDelayedRegister 6162/25997)
//  wave-scan-dagger SIBLING-IDIOM  JS_PulseScanner_Projectile.ProjectileSM in 'Waiting'
//                   (36473-36507; begin-play 36549-36557 has no start; sibling 22224, a
//                   projectile starting its ProjectileSM after super)
//  wave-scan-device INFERRED       JS_PulseScanner_PlantedActor.ActorSM in 'Deploying'
//                   (35928-36117; begin-play 36223-36245 has no start; siblings 4905, 30703).
//                   The start alone is carried by siblings; the entry is INFERRED because the
//                   machine reaches FireWave, whose waves need steps nothing in the client
//                   keeps (onActorSpawned has no binding 36048, storedDirection and
//                   storedLifetime are never written 36054-36055, the wave's own Active state
//                   is emptied 35608-35612): started alone it leaves three waves that are
//                   never shot and never end, each with its own looping sound (35680-35686).
//  arc-sentry       SIBLING-IDIOM  JS_WatcherSentryActor.ActorSM in 'Deploying' (bIsInitialState
//                   36636; begin-play 36857-36867 has no start; siblings 3980, 4905, 30703, and
//                   the no-argument spawner start 1063/12842)
//    binding 'detection' INFERRED: in Searching's own onEnterState (the machine has no
//                   onConfigure, so its states add listeners on entry, as Searching itself does
//                   for OnHandleOutOfHealth), Searching.handleOverlap (36689, one actor, no
//                   binding anywhere) added to VisionOverlapTriggerComponent.OnBeginOverlap
//                   (a USpectreOverlapComponent, 36807; such a component has a multicast
//                   OnBeginOverlap, MEASURED trap2 once.delegates), and VisionOverlapBoxComponent
//                   collision turned on (begin-play turns it off 36859, nothing turns it on).
//                   Which delegate, and the collision, are INFERRED (trap.md 1b, step 3).
//  glare-burst      DIRECT         JS_Recon_ChargeFlash.ActorSM in 'ChargingUp': the class's own
//                   line 30426, in the else branch of IS_CLIENT, which is true in standalone
//                   (7979-7983), so the line never runs here.
//  pathmaker-dome   SIBLING-IDIOM  JS_Kit8_RecallShield.ActorSM in 'ShieldGrow' (bIsInitialState
//                   23130; begin-play 23303-23308 has no start; siblings 3980, 4905, 31097)
//  patches-robot    SIBLING-IDIOM  JS_Kit8_HealingRobot.ActorSM in 'BotWindUp' (no state is flagged;
//                   nothing leads into BotWindUp; begin-play 22787-22799 has no start). Inert here:
//                   nothing in this client spawns the robot (23557-23568), and that spawn is not
//                   recovered.
// Left out (notes, "Left out"): Siphon Wave (its onExitState dereferences an owner that only the
// device sibling's spawn callback writes, 31536-31546, 33809), Hull Mine (its machine is started by
// the game, 35373; what is missing is a binding with an Add/RemoveAll pair on a running machine,
// another mechanism), Morrgen's trap (its own candidate).
//
// Words (the runner's 'script:' stage sets global.scriptStageWord, taken once):
//  none or 'install'            the entries proven in the game only (above), no inferred binding;
//                               what the range-setup step installs (word key 'proven::')
//  'install-all'                the DIRECT and SIBLING-IDIOM entries, no inferred binding: the plain
//                               word's meaning in the five kit runs (word key 'plain::')
//  'install-inferred'           every entry and every binding
//  'install-<key>'              that entry alone, no inferred binding
//  'install-inferred-<key>'     that entry alone with its inferred bindings
//  'report', 'pause', 'resume', 'remove'
// A second install replaces the first (its look stops, its wrapped steps go back, the machines it started keep
// running); two installs never run side by side. 'already-installed' answers a repeat of the same word.
// report(): per key, its grade and 'proven' (the run's tag, or null), the class found or not, seen, started, already-running, earlier-install, not-begun,
// start-failed, no-machine, entered-<state>, entered-other, transitions, machine-ended, gone,
// per binding its holder and counts, per actor its state changes in ms; recent; errors.
// Hyphenated labels on purpose: the engine rewrites reflected names in script text.
// An open sound recording (mod/probe/sound-capture.js) is marked at every start, state change,
// handler call and end, as 'machine <key> <index> <what>'.
// Second reader's changes (notes, "## Review"): the reply to a repeated install is labelled 'already-installed'
// (hyphenated, as every other label); a list that cannot be read no longer marks every actor of that base 'gone'; an
// actor whose start this candidate has called once in this range entry is never started again, also not by a later
// install after 'remove' or under another word, when its machine has ended in the meantime ('earlier-install').
// Second reader of the setup step (notes, "## Review of the setup step"): the cap of 40 actors per entry counts the
// actors held now, not every actor seen in the range entry, so that the 41st Dead Zone of a long range visit is
// still started (the step runs for the whole visit); actors that are gone leave the count.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=2,SCAN_MS=50,MAX_KEPT=6,MAX_ROWS=12,MAX_ACTORS=40;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localActorMachines;
 if(word==='report')return JSON.stringify(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return JSON.stringify({installed:true,enabled:previous.enabled});}return JSON.stringify({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localActorMachines=null;return JSON.stringify({removed:!!previous});}
 const spelled=s=>s.split('|').join('');
 // ---- the table. Class names are joined at run time as mod/probe/sound-facts.js joins them; field and state
 // names are the game's own, used as names. 'base' says which native class the actor is listed by. 'proven' is the
 // tag of the run in which the entry passed every deciding term (FIRST-PRINCIPLES.md, "The five kit runs"), or ''.
 const table=[
  {key:'dead-zone',grade:'SIBLING-IDIOM',cls:'JS_Distor|tionField_Over|lapActor',base:'overlap',field:'DistortionFieldSM',first:'Active',begun:'',proven:'asmar1',
   states:[['Active','active'],['WindingDown','winding-down']],bindings:[]},
  {key:'nano-sphere',grade:'SIBLING-IDIOM',cls:'JS_Momen|tum_Seeker|Projectile',base:'projectile',field:'SeekerSM',first:'StartingUp',begun:'',proven:'asmmom1',
   states:[['StartingUp','starting-up'],['Seeking','seeking'],['Draining','draining'],['ShuttingDown','shutting-down']],bindings:[]},
  {key:'wave-scan-dagger',grade:'SIBLING-IDIOM',cls:'JS_Pulse|Scanner_Pro|jectile',base:'projectile',field:'ProjectileSM',first:'Waiting',begun:'',proven:'',
   states:[['Waiting','waiting'],['SpawnDevice','spawn-device']],bindings:[]},
  {key:'wave-scan-device',grade:'INFERRED',cls:'JS_Pulse|Scanner_Plan|tedActor',base:'stateful',field:'ActorSM',first:'Deploying',begun:'OwningPlayerState',proven:'',
   states:[['Deploying','deploying'],['ChargingUp','charging-up'],['FireWave','fire-wave'],['Deployed','deployed'],['ShuttingDown','shutting-down']],bindings:[]},
  {key:'arc-sentry',grade:'SIBLING-IDIOM',cls:'JS_Watcher|Sentry|Actor',base:'stateful',field:'ActorSM',first:'Deploying',begun:'',proven:'',
   states:[['Deploying','deploying'],['Searching','searching'],['ShuttingDown','shutting-down'],['Destroyed','destroyed']],
   bindings:[{label:'detection',grade:'INFERRED',state:'Searching',step:'onEnterState',handler:'handleOverlap',component:'VisionOverlapTriggerComponent',delegate:'OnBeginOverlap',collision:'VisionOverlapBoxComponent'}]},
  {key:'glare-burst',grade:'DIRECT',cls:'JS_Recon_|Charge|Flash',base:'stateful',field:'ActorSM',first:'ChargingUp',begun:'',proven:'',
   states:[['ChargingUp','charging-up'],['Flashing','flashing'],['FlyingOff','flying-off'],['ShuttingDown','shutting-down']],bindings:[]},
  {key:'pathmaker-dome',grade:'SIBLING-IDIOM',cls:'JS_Kit8_|Recall|Shield',base:'overlap',field:'ActorSM',first:'ShieldGrow',begun:'',proven:'asmkit81',
   states:[['ShieldGrow','shield-grow'],['ShieldActive','shield-active'],['ShieldShuttingDown','shield-shutting-down'],['ShieldDestroyed','shield-destroyed']],bindings:[]},
  {key:'patches-robot',grade:'SIBLING-IDIOM',cls:'JS_Kit8_|Healing|Robot',base:'overlap',field:'ActorSM',first:'BotWindUp',begun:'DecalDMI',proven:'',
   states:[['BotWindUp','bot-wind-up'],['BotActive','bot-active'],['BotWindDown','bot-wind-down'],['BotShutDown','bot-shut-down']],bindings:[]}];
 // ---- the word
 let chosen=null,inferred=false,only='';
 if(word==='install'){chosen='proven';}
 else if(word==='install-all'){chosen='plain';}
 else if(word==='install-inferred'){chosen='all';inferred=true;}
 else{
  const m=/^install-(inferred-)?([a-z0-9-]+)$/.exec(word);
  if(m&&table.some(e=>e.key===m[2])){chosen='one';inferred=!!m[1];only=m[2];}
 }
 if(!chosen)return JSON.stringify({installed:false,reason:'unknown word'});
 const takes=e=>chosen==='one'?e.key===only:chosen==='proven'?!!e.proven:(chosen==='all'||e.grade!=='INFERRED');
 const wordKey=chosen+':'+only+':'+(inferred?'i':'');
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION&&previous.wordKey===wordKey)return JSON.stringify({installed:true,'already-installed':true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localActorMachines=null;
 const bases={overlap:typeof ASpectreOverlapActor!=='undefined'?ASpectreOverlapActor:null,
  projectile:typeof AAbilityProjectile!=='undefined'?AAbilityProjectile:null,
  stateful:typeof ASpectreStatefulActor!=='undefined'?ASpectreStatefulActor:null};
 const began=Date.now(),at=()=>Date.now()-began;
 // Every actor this candidate has ever called the start for, in this range entry (a script context does not
 // survive a level change). It outlives 'remove' and a new install, so that a machine started here that has since
 // ended (the sentry's Destroyed state exits its machine, 36770) is not started a second time by a later install.
 let earlier=null;
 try{earlier=global.localActorMachinesStarted;}catch(e){}
 if(!earlier||typeof earlier.has!=='function'||typeof earlier.add!=='function'){earlier=typeof WeakSet==='function'?new WeakSet():new Set();global.localActorMachinesStarted=earlier;}
 const state={version:VERSION,controller:pc,active:true,enabled:true,wordKey,watching:false,recent:[],errors:[],looks:0};
 const fail=(label,e)=>{if(state.errors.length<20)state.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
 const note=(entry,index,what)=>{state.recent.push([at(),entry.spec.key,index,what]);if(state.recent.length>10)state.recent.shift();
  if(global.soundCapture)try{global.soundCapture.mark('machine '+entry.spec.key+' '+index+' '+what);}catch(e){}};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 const gone=o=>{try{return UJavascriptLibrary.IsPendingKill(o);}catch(e){return false;}};
 const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const multicast=d=>{try{return !!d&&typeof TMulticastDelegate!=='undefined'&&d instanceof TMulticastDelegate;}catch(e){return false;}};
 // ---- the entries this word takes, each with its own counters and records
 const entries=[];
 for(const e of table){
  if(!takes(e))continue;
  let cls=null;try{cls=global[spelled(e.cls)];}catch(x){}
  const c={'class':typeof cls==='function'?'found':'missing',base:bases[e.base]?'found':'missing',seen:0,started:0,'already-running':0,'earlier-install':0,'not-begun':0,'no-begun-test':0,
   'start-failed':0,'no-machine':0,'entered-other':0,transitions:0,'machine-ended':0,gone:0};
  for(const [,label] of e.states)c['entered-'+label]=0;
  const binds=[];
  for(const b of e.bindings){if(b.grade==='INFERRED'&&!inferred)continue;
   binds.push({spec:b,holder:'not looked for',wrapped:null,counts:{configured:0,'configure-other':0,paused:0,bound:0,'no-delegate':0,'collision-on':0,calls:0}});}
  entries.push({spec:e,cls:typeof cls==='function'?cls:null,base:bases[e.base],counters:c,binds,records:new Map(),held:0,kept:[],count:0});
 }
 if(!entries.length)return JSON.stringify({installed:false,reason:'no entry'});
 // ---- bindings: the state's prototype, told by what it carries, and a wrapper of its own step
 const isHolder=(p,b)=>{try{return !!p&&hasOwn(p,b.step)&&typeof p[b.step]==='function'&&typeof p[b.handler]==='function';}catch(e){return false;}};
 const findHolder=(machine,b)=>{
  const candidates=[];
  try{if(machine[b.state])candidates.push(machine[b.state]);}catch(e){}
  try{if(machine.Graph)for(const item of machine.Graph)candidates.push(Array.isArray(item)?item[1]:item);}catch(e){}
  for(const s of candidates){let p=s?Object.getPrototypeOf(s):null;for(let level=0;p&&level<4;level++,p=Object.getPrototypeOf(p)){if(isHolder(p,b))return p;if(hasOwn(p,b.step))break;}}
  return null;
 };
 const counted=(holder,fnName,bind,entry,index)=>function(){
  bind.counts.calls++;
  note(entry,index,'call-'+bind.spec.label);
  try{return holder[fnName].apply(this,arguments);}catch(e){fail(entry.spec.key+' '+bind.spec.label,e);return undefined;}
 };
 const wrap=(entry,bind,holder)=>{
  const b=bind.spec,original=holder[b.step];
  const wrapper=function(){
   const result=original.apply(this,arguments);
   try{
    if(!state.active)return result;
    const owner=this.ownerActor,rec=owner?entry.records.get(owner):undefined;
    if(!rec||(rec.started!=='here'&&rec.started!=='starting')){bind.counts['configure-other']++;return result;}
    if(!state.enabled){bind.counts.paused++;return result;}
    bind.counts.configured++;
    const comp=owner[b.component],d=comp?comp[b.delegate]:undefined;
    if(multicast(d)){
     this.addListener(this,d,counted(holder,b.handler,bind,entry,rec.index));bind.counts.bound++;
     if(b.collision)try{owner[b.collision].SetCollisionEnabled(1);bind.counts['collision-on']++;}catch(e){fail(entry.spec.key+' collision',e);}
    }else bind.counts['no-delegate']++;
   }catch(e){fail(entry.spec.key+' bind',e);}
   return result;
  };
  let own=false,before=null;
  try{
   own=hasOwn(holder,b.step);before=own?Object.getOwnPropertyDescriptor(holder,b.step):null;
   Object.defineProperty(holder,b.step,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
   if(holder[b.step]!==wrapper)throw Error('the state class did not take the wrapper');
   bind.wrapped={holder,wrapper,own,before};bind.holder='found and wrapped';
  }catch(e){bind.holder='could not wrap: '+String(e).slice(0,80);}
 };
 const lookForHolders=(entry,machine)=>{for(const bind of entry.binds){if(bind.wrapped)continue;const h=findHolder(machine,bind.spec);if(h)wrap(entry,bind,h);else bind.holder='not found';}};
 const unwrap=bind=>{const w=bind.wrapped;if(!w)return;
  try{if(w.holder[bind.spec.step]===w.wrapper){if(w.own&&w.before)Object.defineProperty(w.holder,bind.spec.step,w.before);else delete w.holder[bind.spec.step];}}catch(e){fail('dispose',e);}
  bind.wrapped=null;};
 // ---- one actor
 const labelOf=(entry,name)=>{for(const [n,label] of entry.spec.states)if(name===n)return label;return null;};
 const begunOf=(entry,actor)=>{
  const field=entry.spec.begun;
  if(field){try{return !!actor[field];}catch(e){return false;}}
  if(typeof LibSpectre==='undefined'||typeof LibSpectre.HasActorBegunPlay!=='function')return null;
  return !!LibSpectre.HasActorBegunPlay(actor);
 };
 const consider=(entry,actor)=>{
  const c=entry.counters;
  let rec=entry.records.get(actor);
  if(!rec){
   if(entry.held>=MAX_ACTORS)return;
   rec={index:entry.count++,'seen-ms':at(),started:'not-yet',last:'none',running:false,rows:[],notBegunCounted:false,noMachineCounted:false};
   entry.records.set(actor,rec);entry.held++;c.seen++;
   if(entry.kept.length<MAX_KEPT)entry.kept.push(rec);
   note(entry,rec.index,'seen');
  }
  let machine=null;
  try{machine=actor[entry.spec.field];}catch(e){}
  if(!machine){if(!rec.noMachineCounted){rec.noMachineCounted=true;c['no-machine']++;}return;}
  if(rec.started==='not-yet'){
   let running=false;try{running=!!machine.IsActive();}catch(e){fail(entry.spec.key+' running',e);return;}
   if(running){rec.started='before';c['already-running']++;}
   else if(earlier.has(actor)){rec.started='earlier';c['earlier-install']++;}
   else{
    let begun=false;try{begun=begunOf(entry,actor);}catch(e){fail(entry.spec.key+' begun',e);return;}
    if(begun===null){if(!rec.notBegunCounted){rec.notBegunCounted=true;c['no-begun-test']++;}return;}
    if(!begun){if(!rec.notBegunCounted){rec.notBegunCounted=true;c['not-begun']++;}return;}
    if(!state.enabled)return;
    lookForHolders(entry,machine);
    rec.started='starting';
    try{earlier.add(actor);}catch(e){fail(entry.spec.key+' mark',e);}
    try{machine.activateStateMachine(entry.spec.first);rec.started='here';c.started++;note(entry,rec.index,'machine-started');}
    catch(e){rec.started='failed';c['start-failed']++;fail(entry.spec.key+' start',e);}
   }
  }else if(rec.started==='here'&&entry.binds.some(b=>!b.wrapped))lookForHolders(entry,machine);
  let running=false,name='None';
  try{running=!!machine.IsActive();name=String(machine.GetCurrentStateName());}catch(e){fail(entry.spec.key+' read',e);return;}
  const label=running?labelOf(entry,name):null;
  const current=running?(label||'other'):'none';
  if(current!==rec.last){
   if(running){
    c[label?'entered-'+label:'entered-other']++;
    if(rec.last!=='none')c.transitions++;
    note(entry,rec.index,'entered-'+current);
   }else if(rec.running){c['machine-ended']++;note(entry,rec.index,'machine-ended');}
   if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),current]);
   rec.last=current;
  }
  rec.running=running;
 };
 state.scan=function(){
  if(!live())return 0;
  state.looks++;
  let found=0;
  const lists=new Map();
  for(const entry of entries){
   if(!entry.cls||!entry.base)continue;
   let actors=lists.get(entry.spec.base);
   if(!actors){
    // A list that could not be read is null: nothing is considered and nothing is called gone on this look.
    actors=null;
    try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,entry.base).OutActors);}catch(e){fail('list '+entry.spec.base,e);}
    lists.set(entry.spec.base,actors||'failed');
   }
   if(actors==='failed'||!actors)continue;
   for(const a of actors){
    let mine=false;try{mine=a instanceof entry.cls;}catch(e){}
    if(!mine)continue;
    // An actor of an earlier entry's class is that entry's alone.
    let taken=false;for(const other of entries){if(other===entry)break;try{if(other.cls&&a instanceof other.cls){taken=true;break;}}catch(e){}}
    if(taken||gone(a))continue;
    found++;
    try{consider(entry,a);}catch(e){fail(entry.spec.key+' consider',e);}
   }
   for(const [a,rec] of Array.from(entry.records.entries()))if(gone(a)||actors.indexOf(a)<0){
    entry.records.delete(a);entry.held--;entry.counters.gone++;note(entry,rec.index,'gone');if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),'gone']);}
  }
  return found;
 };
 let timer=null;
 const halt=()=>{if(timer!==null){clearInterval(timer);timer=null;}state.watching=false;};
 state.report=function(){
  const r={installed:true,version:VERSION,word:wordKey,active:state.active,enabled:state.enabled,watching:state.watching,looks:state.looks,entries:{}};
  for(const entry of entries){
   const out=Object.assign({grade:entry.spec.grade,proven:entry.spec.proven||null,first:entry.spec.first},entry.counters);
   out.bindings={};
   for(const bind of entry.binds)out.bindings[bind.spec.label]=Object.assign({grade:bind.spec.grade,holder:bind.holder},bind.counts);
   out.actors=entry.kept.map(rec=>({index:rec.index,'seen-ms':rec['seen-ms'],started:rec.started,rows:rec.rows.slice()}));
   r.entries[entry.spec.key]=out;
  }
  r.recent=state.recent.slice();r.errors=state.errors.slice(-8);
  return r;
 };
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 state.dispose=function(){
  state.active=false;halt();
  // An original comes back only if this wrapper is still the one in place. Listeners already added belong to their
  // state and go with its own cleanup (76156-76157); machines started here keep running.
  for(const entry of entries){for(const bind of entry.binds)unwrap(bind);entry.records.clear();entry.held=0;}
 };
 global.localActorMachines=state;
 state.scan();
 timer=setInterval(()=>{try{if(!live()){halt();return;}state.scan();}catch(e){fail('look',e);}},SCAN_MS);
 state.watching=true;
 const taken={};for(const entry of entries)taken[entry.spec.key]={grade:entry.spec.grade,proven:entry.spec.proven||null,'class':entry.counters['class'],bindings:entry.binds.map(b=>b.spec.label)};
 return JSON.stringify({installed:true,candidate:true,version:VERSION,word:wordKey,entries:taken});
})();
