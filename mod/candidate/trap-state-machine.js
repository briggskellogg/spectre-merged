// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
// Notes with the evidence for every line: tools/pending/presentation3/trap.md.
//
// What is missing. Morrgen's trap (BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C,
// script class JS_AreaControl_SlowTrap_Placeable, runtime/JS_AreaControl_SlowTrap_
// Placeable.original.js, the same text at shipping-bundle.js 11666-12295; lines
// below are the bundle's) has a state machine, ActorSM (12198-12201, class
// AreaControlSlowTrapActorSM 11929-11949, states Inactive, Active, Triggered,
// Destroyed), that nothing in this client starts, and four handlers of its Active
// state (CheckOverlap 11745, HandleOutOfHealth 11756, CheckVisibility 11759,
// EndVisibilityCheck 11775) that nothing binds. Measured in run hits1 (November
// 28, logs/feel-hits1-script-9-sound-facts-collect.json): ActorSM present, not
// running, current state None at 0, 1 and 5 s after placing; role 3; the trap's own
// begin-play ran (its two dynamic materials are set).
//
// The game's own, untouched, and called here: the machine's own start
// (activateStateMachine, StateMachine.ts 76896-76898), the state's own listener
// function and its own removal of every listener when the state is cleaned up
// (addListener 76093-76097, ReceiveOnCleanUpState 76156-76157, StateTypes 77440-
// 77470), the four handlers and everything the four states do.
// The stand-ins, and what each is based on (full table in the notes):
//  1 (word 'install') The machine is started, once per trap, in Inactive. The call
//    is the one siblings make in their own ReceiveBeginPlay, this.ActorSM.
//    activateStateMachine('<first state>') (3980, 4905, 5355, 30703). Inactive is
//    the trap's own first state: the only one no transition leads into (Activate
//    11704-11706 leads to Active, CheckOverlap 11753 to Triggered,
//    HandleOutOfHealth 11757 to Destroyed), and the one that starts the activation
//    timer and posts the deploy line (11694-11703). Where the original sat (in
//    ReceiveBeginPlay) is not reachable from here, so the trap is looked for every
//    50 ms and started once its own begin-play has run (DMI_DecalRadius set, 12002:
//    measured set at first sight in hits1). The start is therefore up to about one
//    look later than the original's.
//  2 (word 'install') In the Active state's own onConfigure, after the original
//    has run: this.addListener(this, ownerActor.HealthComponent.OnHandleOutOfHealth,
//    HandleOutOfHealth). Idiom: IceBlock_Barrier_Active.onConfigure 33433-33434 (the
//    same delegate, in onConfigure, in a machine that uses onConfigure). Why
//    onConfigure: a machine whose states define onConfigure must add listeners
//    there, or State.addListener throws (76094-76095, Assert 'throw new Error').
//  3 (word 'install-overlap', INFERRED) In the same place: CheckOverlap bound to
//    ownerActor.DetonationOverlapComponent.OnBeginOverlap, only when that is a
//    multicast delegate. What is inferred: which delegate. CheckOverlap takes one
//    actor, as ProxMine_ArmedState.onOverlapBegin(OtherActor) 35200 does, whose
//    binding to AbilityOverlap.OnBeginOverlap is gone from this client but whose
//    removal is still there (35206). That is a USpectreAbilityOverlapComponent; the
//    trap's is a USpectreOverlapComponent, whose delegates the script never names.
//  4 (word 'install-visibility', binding DIRECT by signature, collision INFERRED)
//    In the same place: CheckVisibility and EndVisibilityCheck bound to
//    ownerActor.VisibilityCollision.OnComponentBeginOverlap / OnComponentEndOverlap
//    (their first parameter is named VisibilityCollision and their parameters are
//    those two delegates', as RevealBlade_Revealing.OnComponentBeginOverlap
//    (RevealCollision, ...) 30969 is bound to RevealCollision.OnComponentBeginOverlap
//    30963), and VisibilityCollision.SetCollisionEnabled(1), because the trap's own
//    begin-play turns it off (11996) and nothing in this client turns it on; the
//    idiom is ProxMine_ArmedState.onConfigure 35193 (and 30964, 25701). Not turned
//    off again: the Active state has no onCleanUpState to do it in.
// Words may be combined: 'install-overlap-visibility'.
// Not done, because nothing left in the client says how: the trap's notifications
// (TRAP TRIGGERED / TRAP DESTROYED texts 11974-11975, the imports 11685-11686 that
// nothing uses), the voice tags TeamVODestroy/Detect/Disarm and the 1P sounds
// Triggered1pAudioEvent / Destroyed1pAudioEvent (declared, never read), and what
// Active.onEnterState did with DetonationOverlapComponent (11732, read and unused).
//
// Overlap updates: steps 1 and 2 switch nothing on. Step 3 switches nothing on
// itself, but a true CheckOverlap enters Triggered, whose own code turns on
// TriggeredSlowCapsuleComponent (11858, attached to the ability overlap component
// 11980) and SphereOverlap (11859, 12049). Step 4 turns on VisibilityCollision.
// The bridge's guard against the overlap sort with two or more actors does not
// cover this actor (it is placed by the native spawn operation): see the notes.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord, taken once):
// none or 'install[-overlap][-visibility]' installs; 'report', 'pause', 'resume',
// 'remove'. report(): traps-seen, machines-started, already-running, not-begun,
// start-failed, entered-inactive / -active / -triggered / -destroyed / -other,
// transitions, machine-ended, gone, configure-active, configure-other, paused,
// bound-health, bound-overlap, no-overlap-delegate, bound-visibility,
// visibility-collision-on, call-out-of-health, call-check-overlap,
// check-overlap-true, call-check-visibility, call-end-visibility, the Active
// prototype found or not, per trap its state changes in ms, recent, errors.
// Hyphenated labels on purpose: the engine rewrites reflected names in script text.
// An open sound recording (mod/probe/sound-capture.js) is marked at every start,
// state change, handler call and end.
// Second reader's changes (notes, "## Review"): a trap counts as started here from just before the start call
// (so a configure inside that call is not missed); the Active prototype is looked for again while a trap started
// here is Inactive; the prototype test needs onConfigure as its own and the handlers only reachable.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1,SCAN_MS=50,MAX_TRAPS=6,MAX_ROWS=12;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localTrapMachine;
 if(word==='report')return JSON.stringify(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return JSON.stringify({installed:true,enabled:previous.enabled});}return JSON.stringify({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localTrapMachine=null;return JSON.stringify({removed:!!previous});}
 const chosen=/^install(-overlap)?(-visibility)?$/.exec(word);
 if(!chosen)return JSON.stringify({installed:false,reason:'unknown word'});
 const steps={start:true,health:true,overlap:!!chosen[1],visibility:!!chosen[2]};
 const stepsKey=(steps.overlap?'o':'')+(steps.visibility?'v':'');
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION&&previous.stepsKey===stepsKey)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localTrapMachine=null;
 // The trap's script class, reached as mod/probe/sound-facts.js reached it (measured 'by-global' true in hits1);
 // its name is joined at run time as that probe joins it.
 const spelled=s=>s.split('|').join('');
 const trapClass=global[spelled('JS_Area|Control_Slow|Trap_Place|able')];
 if(typeof trapClass!=='function'||typeof ASpectreOverlapActor==='undefined')throw Error('Original trap class unavailable');
 const began=Date.now(),at=()=>Date.now()-began;
 const state={version:VERSION,controller:pc,active:true,enabled:true,stepsKey,steps,watching:false,
  'traps-seen':0,'machines-started':0,'already-running':0,'not-begun':0,'start-failed':0,
  'entered-inactive':0,'entered-active':0,'entered-triggered':0,'entered-destroyed':0,'entered-other':0,
  transitions:0,'machine-ended':0,gone:0,'configure-active':0,'configure-other':0,paused:0,
  'bound-health':0,'bound-overlap':0,'no-overlap-delegate':0,'bound-visibility':0,'visibility-collision-on':0,
  'call-out-of-health':0,'call-check-overlap':0,'check-overlap-true':0,'call-check-visibility':0,'call-end-visibility':0,
  'active-prototype':'not looked for',recent:[],errors:[]};
 const fail=(label,e)=>{if(state.errors.length<20)state.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
 const note=(what,index)=>{state.recent.push([at(),index,what]);if(state.recent.length>8)state.recent.shift();
  if(global.soundCapture)try{global.soundCapture.mark('trap '+index+' '+what);}catch(e){}};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 const gone=o=>{try{return UJavascriptLibrary.IsPendingKill(o);}catch(e){return false;}};
 const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 // Trap records, by actor. 'started': 'not-yet', 'here' (this script started it), 'before' (it was already
 // running when first seen: something else started it, so nothing is bound for it here), 'failed'.
 const traps=new Map(),kept=[];
 let count=0;
 // The four state names, the trap's own (11929-11949). Compared, never written into a result.
 const named=[['Inactive','entered-inactive','inactive'],['Active','entered-active','active'],['Triggered','entered-triggered','triggered'],['Destroyed','entered-destroyed','destroyed']];

 // ---- the Active state's prototype, told by what it carries (11721-11799)
 let wrapped=null;
 // The nearest prototype that owns onConfigure (the one this.onConfigure resolves to) and on which the four
 // handlers resolve: only the Active state class has them. Whether the class generator puts its reflected
 // functions on the same prototype as onConfigure is not known (bundle 212746-212755), so they need not be own.
 const isActiveHolder=p=>{try{return !!p&&hasOwn(p,'onConfigure')&&typeof p.onConfigure==='function'&&['onEnterState','CheckOverlap','HandleOutOfHealth','CheckVisibility','EndVisibilityCheck'].every(k=>typeof p[k]==='function');}catch(e){return false;}};
 const findActiveHolder=machine=>{
  const candidates=[];
  try{if(machine.Active)candidates.push(machine.Active);}catch(e){}
  try{if(machine.Graph)for(const entry of machine.Graph)candidates.push(Array.isArray(entry)?entry[1]:entry);}catch(e){}
  for(const s of candidates){let p=s?Object.getPrototypeOf(s):null;for(let level=0;p&&level<4;level++,p=Object.getPrototypeOf(p)){if(isActiveHolder(p))return p;if(hasOwn(p,'onConfigure'))break;}}
  return null;
 };
 // A listener that counts and then calls the state's own handler with the same this and arguments.
 const counted=(holder,fnName,label,after)=>function(){
  state[label]++;
  let result;
  try{result=holder[fnName].apply(this,arguments);}catch(e){fail(label,e);return undefined;}
  try{if(after)after(result);}catch(e){}
  return result;
 };
 const wrapActive=holder=>{
  const original=holder.onConfigure;
  const wrapper=function(){
   const result=original.apply(this,arguments);
   try{
    if(!state.active)return result;
    const owner=this.ownerActor,rec=owner?traps.get(owner):undefined;
    // 'starting' too: if the native machine configures its states inside the start call, the trap is ours already.
    if(!rec||(rec.started!=='here'&&rec.started!=='starting')){state['configure-other']++;return result;}
    if(!state.enabled){state.paused++;return result;}
    state['configure-active']++;rec.configured++;
    // Stand-in 2.
    try{this.addListener(this,owner.HealthComponent.OnHandleOutOfHealth,counted(holder,'HandleOutOfHealth','call-out-of-health',()=>note('out-of-health',rec.index)));state['bound-health']++;}catch(e){fail('bind health',e);}
    // Stand-in 3 (inferred delegate): only a multicast delegate, which the state's own cleanup knows how to remove (77457-77462).
    if(steps.overlap)try{
     const comp=owner.DetonationOverlapComponent,d=comp?comp.OnBeginOverlap:undefined;
     if(d&&typeof TMulticastDelegate!=='undefined'&&d instanceof TMulticastDelegate){
      this.addListener(this,d,counted(holder,'CheckOverlap','call-check-overlap',r=>{if(r===true){state['check-overlap-true']++;note('check-overlap-true',rec.index);}}));
      state['bound-overlap']++;
     }else state['no-overlap-delegate']++;
    }catch(e){fail('bind overlap',e);}
    // Stand-in 4.
    if(steps.visibility)try{
     const vis=owner.VisibilityCollision;
     this.addListener(this,vis.OnComponentBeginOverlap,counted(holder,'CheckVisibility','call-check-visibility'));
     this.addListener(this,vis.OnComponentEndOverlap,counted(holder,'EndVisibilityCheck','call-end-visibility'));
     state['bound-visibility']++;
     vis.SetCollisionEnabled(1);state['visibility-collision-on']++;
    }catch(e){fail('bind visibility',e);}
   }catch(e){fail('configure',e);}
   return result;
  };
  let own=false,before=null;
  try{
   own=hasOwn(holder,'onConfigure');before=own?Object.getOwnPropertyDescriptor(holder,'onConfigure'):null;
   Object.defineProperty(holder,'onConfigure',{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
   if(holder.onConfigure!==wrapper)throw Error('the state class did not take the wrapper');
   wrapped={holder,original,wrapper,own,before};state['active-prototype']='found and wrapped';
  }catch(e){state['active-prototype']='could not wrap: '+String(e).slice(0,80);}
 };
 // Looked for before each start, and again while a trap started here is still Inactive (its Active state is
 // configured only when it is entered, INFERRED in the notes 1b), so a state object read too early is not final.
 const lookForActive=machine=>{if(wrapped)return;const holder=findActiveHolder(machine);if(holder)wrapActive(holder);else state['active-prototype']='not found';};

 // ---- one trap
 const stateLabel=name=>{for(const [n,counter,label] of named)if(name===n)return [counter,label];return null;};
 const consider=actor=>{
  let rec=traps.get(actor);
  if(!rec){
   if(count>=40)return;
   rec={index:count++,'seen-ms':at(),started:'not-yet',last:'none',running:false,configured:0,rows:[],notBegunCounted:false};
   traps.set(actor,rec);state['traps-seen']++;
   if(kept.length<MAX_TRAPS)kept.push(rec);
   note('seen',rec.index);
  }
  let machine=null;
  try{machine=actor.ActorSM;}catch(e){}
  if(!machine)return;
  if(rec.started==='not-yet'){
   let running=false;try{running=!!machine.IsActive();}catch(e){fail('running',e);return;}
   if(running){rec.started='before';state['already-running']++;}
   else{
    let begun=false;try{begun=!!actor.DMI_DecalRadius;}catch(e){}
    if(!begun){if(!rec.notBegunCounted){rec.notBegunCounted=true;state['not-begun']++;}return;}
    if(!state.enabled)return;
    lookForActive(machine);
    rec.started='starting';
    try{machine.activateStateMachine('Inactive');rec.started='here';state['machines-started']++;note('machine-started',rec.index);}
    catch(e){rec.started='failed';state['start-failed']++;fail('start',e);}
   }
  }else if(rec.started==='here'&&rec.last==='inactive')lookForActive(machine);
  // Its state now: changes are counted and marked.
  let running=false,name='None';
  try{running=!!machine.IsActive();name=String(machine.GetCurrentStateName());}catch(e){fail('read',e);return;}
  const label=running?stateLabel(name):null;
  const current=running?(label?label[1]:'other'):'none';
  if(current!==rec.last){
   if(running){
    state[label?label[0]:'entered-other']++;
    if(rec.last!=='none')state.transitions++;
    note('entered-'+current,rec.index);
   }else if(rec.running){state['machine-ended']++;note('machine-ended',rec.index);}
   if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),current]);
   rec.last=current;
  }
  rec.running=running;
 };
 state.scan=function(){
  if(!live())return 0;
  let actors=[];
  try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectreOverlapActor).OutActors);}catch(e){fail('list',e);return 0;}
  let found=0;
  for(const a of actors){
   let isTrap=false;try{isTrap=a instanceof trapClass;}catch(e){}
   if(!isTrap)continue;
   found++;
   try{consider(a);}catch(e){fail('consider',e);}
  }
  // Traps that are gone (the Triggered state destroys its actor, 11880).
  for(const [a,rec] of Array.from(traps.entries()))if(gone(a)||actors.indexOf(a)<0){traps.delete(a);state.gone++;note('gone',rec.index);if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),'gone']);}
  return found;
 };
 let timer=null;
 const halt=()=>{if(timer!==null){clearInterval(timer);timer=null;}state.watching=false;};
 state.report=function(){
  const r={installed:true,version:VERSION,steps:Object.assign({},steps)};
  for(const k of ['active','enabled','watching','traps-seen','machines-started','already-running','not-begun','start-failed',
   'entered-inactive','entered-active','entered-triggered','entered-destroyed','entered-other','transitions','machine-ended','gone',
   'configure-active','configure-other','paused','bound-health','bound-overlap','no-overlap-delegate','bound-visibility','visibility-collision-on',
   'call-out-of-health','call-check-overlap','check-overlap-true','call-check-visibility','call-end-visibility','active-prototype'])r[k]=state[k];
  r.traps=kept.map(rec=>({index:rec.index,'seen-ms':rec['seen-ms'],started:rec.started,configured:rec.configured,rows:rec.rows.slice()}));
  r.recent=state.recent.slice();r.errors=state.errors.slice(-6);
  return r;
 };
 state.pause=function(){state.enabled=false;return true;};
 state.resume=function(){state.enabled=true;return true;};
 state.dispose=function(){
  state.active=false;halt();
  // The original comes back only if this wrapper is still the one in place. Listeners already added belong to
  // their state and go with its own cleanup (76156-76157); machines started here keep running.
  if(wrapped){try{if(wrapped.holder.onConfigure===wrapped.wrapper){if(wrapped.own&&wrapped.before)Object.defineProperty(wrapped.holder,'onConfigure',wrapped.before);else delete wrapped.holder.onConfigure;}}catch(e){fail('dispose',e);}wrapped=null;}
  traps.clear();
 };
 global.localTrapMachine=state;
 state.scan();
 timer=setInterval(()=>{try{if(!live()){halt();return;}state.scan();}catch(e){fail('look',e);}},SCAN_MS);
 state.watching=true;
 return JSON.stringify({installed:true,candidate:true,version:VERSION,steps});
})();
