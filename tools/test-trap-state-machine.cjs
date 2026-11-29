'use strict';
// Offline check of mod/candidate/trap-state-machine.js. The trap's own script
// (runtime/JS_AreaControl_SlowTrap_Placeable.original.js, the game's code, run
// unchanged) is loaded on top of small stand-ins for what it imports:
//  - State, ActorState, the listener collection: restated from shipping-bundle.js
//    76064-76161, 76363-76367 and 77440-77470 (addListener throws outside
//    onConfigure when the machine uses onConfigure; cleanup removes every listener);
//  - the native machine (USpectreStateMachine): on entering a state it runs the
//    state's onConfigure, then onEnterState, then starts the state's operations;
//    on leaving it stops them and cleans the state up. That configure happens per
//    entry is INFERRED (notes, section 1b); the operations' start and stop follow
//    the comment at 77392;
//  - operations: a timer the test fires by hand, a one-shot sound that "plays"
//    when started with AutoPlay_Start.
// What this cannot say: whether the real machine, the real delegates or the real
// overlap components behave like these stand-ins. Only a run in the game can.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/trap-state-machine.js'),'utf8');
const trapModuleText=fs.readFileSync(path.join(root,'runtime/JS_AreaControl_SlowTrap_Placeable.original.js'),'utf8');
const TRAP_NAME='JS_AreaControl_SlowTrap_Placeable';

function fixture(options={}){
 let netMode=options.netMode||0;
 const record={vo:[],played:[],local:[],marks:[],engineCaught:[]};
 const context={JSON,String,Array,Object,Error,Math,Date,Map,Set,Number,Boolean,Reflect,Symbol,Function,RegExp,Promise};
 // ---- delegates and the listener collection (77440-77470)
 class TMulticastDelegate{constructor(){this.fns=[];}Add(fn){this.fns.push(fn);}Remove(fn){const i=this.fns.indexOf(fn);if(i>=0)this.fns.splice(i,1);}
  Broadcast(...a){for(const f of this.fns.slice()){try{f(...a);}catch(e){record.engineCaught.push(String(e));}}}}
 class TDelegate{Bind(fn){this.fn=fn;}Unbind(){this.fn=null;}}
 class ListenerCollection{constructor(){this.list=[];}
  addListener(owner,d,fn){this.list.push({owner,d,fn});d.Add(fn);}
  removeAll(){for(const l of this.list){if(l.owner){if(l.d instanceof TMulticastDelegate)l.d.Remove(l.fn);else if(l.d instanceof TDelegate)l.d.Unbind();else throw new Error('Assertion failed');}}this.list=[];}}
 // ---- operations
 class TimerOperation{configureTimer(owner,fn){this.owner=owner;this.fn=fn;}startTimer(t){this.seconds=t;this.armed=true;}start(){}stop(){this.armed=false;}
  fire(){if(!this.armed)throw new Error('timer not armed');this.armed=false;this.fn.call(this.owner);}}
 class InstantPlaySoundOperation{configure(ev,opts){this.event=ev;this.opts=opts||{};}start(){if(this.event&&this.opts.playType===1)record.played.push(this.event.name);}stop(){}}
 class PlayLoopSoundOperation{configure(id){this.id=id;}start(){}stop(){}}
 const opClasses=[TimerOperation,InstantPlaySoundOperation,PlayLoopSoundOperation];
 // ---- states (76064-76161, 76363-76367)
 class USpectreState{TransitionTo(n){this.StateMachine.TransitionTo(n);}AddToGroup(){}IsLocalStateHolder(){return true;}}
 class State extends USpectreState{
  constructor(){super();this.Listeners=new ListenerCollection();this.partOfGroups=[];}
  transitionTo(s){this.TransitionTo(s);}exitStateMachine(){this.StateMachine.ExitStateMachine();}
  get sm(){return this.StateMachine;}get smProps(){return this.StateMachine;}
  addListener(owner,d,fnc){if(!(!this.StateMachine.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure))throw new Error('Assertion failed: Trying to add a listener outside of the onConfigure function.');this.Listeners.addListener(owner,d,fnc.bind(this));}
  ReceiveOnConfigure(){if(this.onConfigure)this.onConfigure();}
  ReceiveOnEnterState(){this.onEnterState();}
  ReceiveOnExitState(n){this.onExitState(n);}
  ReceiveOnCleanUpState(){this.Listeners.removeAll();if(this.onCleanUpState)this.onCleanUpState();}
  onEnterState(){}onExitState(){}}
 class ActorState extends State{get ownerActor(){return this.StateMachine.OwnerActor;}}
 // ---- the native machine (INFERRED behaviour, see the header)
 const opsOf=s=>Object.keys(s).map(k=>s[k]).filter(v=>opClasses.some(c=>v instanceof c));
 class USpectreStateMachine{
  constructor(){this.running=false;this.current='None';this.entered=[];}
  // options.configureAtStart: the other reading of the native side (every state configured once, inside the start call).
  // options.statesLate: the state objects are not readable on the machine until it is started.
  ActivateStateMachine(n){
   if(options.statesLate&&this.late){Object.assign(this,this.late);this.late=null;}
   this.running=true;
   if(options.configureAtStart)for(const k of stateNames){const s=this[k];s.bIsInsideOnConfigure=true;try{s.ReceiveOnConfigure();}finally{s.bIsInsideOnConfigure=false;}}
   this.enterState(n);}
  TransitionTo(n){if(!this.running)return;this.leaveState();this.enterState(n);}
  ExitStateMachine(){if(!this.running)return;this.leaveState();this.running=false;this.current='None';}
  IsActive(){return this.running;}
  GetCurrentStateName(){return this.running?this.current:'None';}
  enterState(n){const s=this[n];if(!options.configureAtStart){s.bIsInsideOnConfigure=true;try{s.ReceiveOnConfigure();}finally{s.bIsInsideOnConfigure=false;}}this.current=n;this.entered.push(n);s.ReceiveOnEnterState();for(const op of opsOf(s))op.start();}
  leaveState(){const s=this[this.current];s.ReceiveOnExitState();for(const op of opsOf(s))op.stop();s.ReceiveOnCleanUpState();}}
 class StateMachine extends USpectreStateMachine{activateStateMachine(n){this.ActivateStateMachine(n);}exitStateMachine(){this.ExitStateMachine();}transitionTo(s){this.TransitionTo(s,true);}}
 class ActorStateMachine extends StateMachine{get ownerActor(){return this.OwnerActor;}}
 // ---- actors
 class AActor{isA(c){return this instanceof c;}}
 class ASpectreOverlapActor extends AActor{}
 class JS_SpectreOverlapActor extends ASpectreOverlapActor{}
 class ASpectrePlayerPawn extends AActor{static Cast(o){return o instanceof ASpectrePlayerPawn?o:null;}}
 const captured={};
 const capture=()=>meta=>{captured[meta.name]=meta;return cls=>cls;};
 const modules={
  'JS_SpectreOverlapActor.ts':{JS_SpectreOverlapActor},
  'StateMachine/index.ts':{ActorState,ActorStateMachine,STATEOP:()=>()=>{},STATE:()=>()=>{},USTATECLASS:capture,USTATEMACHINECLASS:capture,Ops:{TimerOperation,InstantPlaySoundOperation,PlayLoopSoundOperation}},
  'StateMachine/Operations/index.ts':{InstantPlaySoundOperationType:{Manual:0,AutoPlay_Start:1},PlayLoopSoundOperation},
  'JS_SpectrePlayerController.ts':{},'GameplayNotifications.ts':{},
  'UPropertyExtend.ts':{UFUNCTION:()=>(t,k,d)=>d,UPROPERTY:()=>()=>{},UCLASS:capture,Meta:o=>o},
  'Entry.ts':{IS_CLIENT:true,IS_SERVER:true}};
 const req=name=>{for(const k of Object.keys(modules))if(name.endsWith(k))return modules[k];throw new Error('unexpected module '+name);};
 Object.assign(context,{TMulticastDelegate,TDelegate,TimerOperation,InstantPlaySoundOperation,PlayLoopSoundOperation,AActor,ASpectreOverlapActor,ASpectrePlayerPawn,
  TArray:Array,IsValidUObject:o=>!!o,
  LibGameplayTag:{IsGameplayTagValid:t=>!!(t&&t.valid)},
  LibAudio:{PostVOEventToTeam:(tag)=>record.vo.push(tag.TagName),playLocalSound:(ev)=>{if(options.localSoundThrows)throw new Error('no event');record.local.push(ev?ev.name:null);}},
  LibSpectreGameplay:{GetViewTargetPlayerState:()=>({GetTeamNum:()=>0})}});
 // Every other capitalised name the module mentions (types in its reflection data, mostly) is an empty function.
 for(const m of trapModuleText.match(/\b[A-Z][A-Za-z0-9_]*\b/g))if(!(m in context))context[m]=function(){};
 vm.createContext(context);
 const start=trapModuleText.indexOf('(function(module'),end=trapModuleText.lastIndexOf('})');
 const moduleFn=vm.runInContext(trapModuleText.slice(start,end+2),context);
 const exportsObj={};moduleFn.call(undefined,{exports:exportsObj},exportsObj,req);
 const TrapClass=exportsObj[TRAP_NAME];
 const SMClass=captured[TRAP_NAME].properties.ActorSM.type;
 const stateNames=['Inactive','Active','Triggered','Destroyed'];
 const stateClass=n=>captured[SMClass.name].properties[n].type;
 // ---- the world
 const actors=[];
 const ps={},pc={PlayerState:ps,K2_GetPawn:()=>body,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const pawn=(team,extra)=>Object.assign(new ASpectrePlayerPawn(),{GetTeamNum:()=>team,IsDead:()=>false,K2_GetActorLocation:()=>({X:0,Y:0,Z:0})},extra||{});
 const body=pawn(0,{name:'body'}),dummy=pawn(1,{name:'dummy',toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_1]'});
 actors.push(body,dummy);
 const component=name=>({name,collision:null,hidden:null,calls:[],
  SetCollisionEnabled(v){this.collision=v;this.calls.push(['collision',v]);},GetCollisionEnabled(){return this.collision;},
  SetHiddenInGame(v){this.hidden=v;this.bHiddenInGame=v;this.calls.push(['hidden',v]);},IsVisible(){return this.visible!==false;},
  SetCollisionProfileName(p){this.profile=p;},SetVisibility(v){this.visible=v;},SetFloatParameter(){},Activate(){this.activated=true;},
  GetScaledSphereRadius(){return 900;},GetScaledCapsuleRadius(){return 300;},CapsuleRadius:250,
  OnComponentBeginOverlap:new TMulticastDelegate(),OnComponentEndOverlap:new TMulticastDelegate()});
 let trapCount=0;
 const machineFor=owner=>{
  const sm=new SMClass();sm.OwnerActor=owner;
  for(const n of stateNames){
   const C=stateClass(n),s=new C();s.StateMachine=sm;
   for(const [k,v] of Object.entries(captured[C.name].properties)){if(opClasses.indexOf(v.type)>=0)s[k]=new v.type();else if(v.type===Array)s[k]=[];}
   sm[n]=s;
  }
  // ReceiveOnStateMachineConstructedAnalyze (76114-76121): a state with onConfigure switches the machine to the new setup.
  sm.bUseNewOnConfigureSetup=stateNames.some(n=>typeof sm[n].onConfigure==='function');
  if(options.statesLate&&owner&&owner.name){sm.late={};for(const n of stateNames){sm.late[n]=sm[n];delete sm[n];}}
  return sm;
 };
 const placeTrap=(extra={})=>{
  const t=Object.create(TrapClass.prototype);
  Object.assign(t,{name:'trap'+(trapCount++),ActivationDelay:0.2,Instigator:body,TeamVODeployGameplayTag:{TagName:'VO.UTL.Kit6.Tertiary',valid:true},
   ActivateAudioEvent:{name:'S_Trap_PlaceonGround'},ActivateLoopAudioEventId:'',TriggeredAudioEvent:{name:'S_Trap_Triggered'},TriggeredLoopAudioEventId:'',
   DestroyedAudioEvent:{name:'S_Trap_Destroyed'},StealthAudioEvent:null,UnstealthAudioEvent:null,
   SpectreTeamAlignment:{GetTeamNum:()=>0},DeployedCircleIconRadarTag:{isValid:()=>false},TriggeredCircleIconRadarTag:{isValid:()=>false},
   TeamVOReactGameplayTag:undefined,DetonationDuration:10,DestructionDuration:2,
   DetonationOverlapComponent:{OnBeginOverlap:new TMulticastDelegate(),OnEndOverlap:new TMulticastDelegate(),SpectreOverlapState:{OverlappingActorsReplicated:[]}},
   DetonationOverlapCapsuleComponent:component('detonation'),HealthComponent:{OnHandleOutOfHealth:new TMulticastDelegate(),GetCurrentHealth:()=>100},
   VisibilityCollision:component('visibility'),MainSkeletalMesh:component('mesh'),RadiusDecal:component('decal'),TriggeredSlowCapsuleComponent:component('slow'),
   SphereOverlap:component('sphere'),VFXTriggered:component('vfx-triggered'),VFXDestroyed:component('vfx-destroyed'),SpectreAbilityOverlap:{OnBeginOverlap:new TMulticastDelegate()},
   SpawnedActorComp:{GetSourcePlayerState:()=>({PawnPrivate:body})},DMI_DecalRadius:{name:'dmi'},destroyed:false,
   K2_DestroyActor(){this.destroyed=true;this.pendingKill=true;},getLocation:()=>({X:1,Y:2,Z:3}),K2_GetActorLocation:()=>({X:100,Y:0,Z:0})},extra);
  if(!('ActorSM' in extra))t.ActorSM=machineFor(t);
  actors.push(t);return t;
 };
 const timers=new Map();let nextTimer=1,cleared=0;
 Object.assign(context,{GWorld:{},LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>netMode},
  LibGameplay:{GetPlayerController:()=>options.otherController?{}:pc,GetAllActorsOfClass:(w,cls)=>{if(options.listThrows)throw new Error('list failed');return {OutActors:actors.filter(a=>a instanceof cls&&!a.pendingKill)};}},
  UJavascriptLibrary:{IsPendingKill:o=>!!(o&&o.pendingKill)},
  setInterval:(fn)=>{const id=nextTimer++;timers.set(id,fn);return id;},clearInterval:id=>{if(timers.delete(id))cleared++;},
  soundCapture:{mark:t=>{record.marks.push(t);return true;}}});
 context[TRAP_NAME]=TrapClass;
 if(options.noWorld)delete context.GWorld;
 context.global=context;
 const send=(word,text)=>{context.scriptStageWord=word;const reply=vm.runInContext(text||source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 const tick=(n=1)=>{for(let i=0;i<n;i++)for(const fn of Array.from(timers.values()))fn();};
 const activeProto=Object.getPrototypeOf(machineFor({}).Active);
 return {context,send,tick,record,placeTrap,actors,body,dummy,pawn,TrapClass,activeProto,stateClass,
  originalConfigure:activeProto.onConfigure,setNetMode:v=>{netMode=v;},ticking:()=>timers.size>0,cleared:()=>cleared,ASpectreOverlapActor,TMulticastDelegate};
}

if(require.main===module){
test('without the candidate the placed trap\'s machine never runs (the fault as measured in hits1)',()=>{
 const f=fixture();const t=f.placeTrap();
 assert.equal(t.ActorSM.IsActive(),false);assert.equal(t.ActorSM.GetCurrentStateName(),'None');
 assert.deepEqual(f.record.vo,[]);assert.deepEqual(f.record.played,[]);
});
test('install: the machine starts once, in Inactive; the trap\'s own code posts the deploy line and arms after its delay',()=>{
 const f=fixture();
 assert.deepEqual(f.send(''),{installed:true,candidate:true,version:1,steps:{start:true,health:true,overlap:false,visibility:false}});
 const t=f.placeTrap();
 f.tick();
 assert.equal(t.ActorSM.IsActive(),true);assert.equal(t.ActorSM.GetCurrentStateName(),'Inactive');
 assert.deepEqual(f.record.vo,['VO.UTL.Kit6.Tertiary']);
 assert.equal(t.ActorSM.Inactive.ActivationTimer.seconds,0.2);
 f.tick(5);
 assert.deepEqual(t.ActorSM.entered,['Inactive'],'started once only');
 t.ActorSM.Inactive.ActivationTimer.fire();
 assert.equal(t.ActorSM.GetCurrentStateName(),'Active');
 assert.deepEqual(f.record.played,['S_Trap_PlaceonGround'],'the activation sound operation started once');
 f.tick();
 const r=f.send('report');
 assert.deepEqual([r['traps-seen'],r['machines-started'],r['entered-inactive'],r['entered-active'],r.transitions,r['configure-active'],r['bound-health'],r['bound-overlap'],r['bound-visibility']],[1,1,1,1,1,1,1,0,0]);
 assert.equal(r['active-prototype'],'found and wrapped');
 assert.deepEqual(r.errors,[]);
 assert.equal(t.HealthComponent.OnHandleOutOfHealth.fns.length,1);
 assert.equal(t.DetonationOverlapComponent.OnBeginOverlap.fns.length,0,'no overlap binding without its word');
 assert.equal(t.VisibilityCollision.collision,null,'visibility collision untouched without its word');
 assert.ok(f.record.marks.includes('trap 0 machine-started')&&f.record.marks.includes('trap 0 entered-active'));
});
test('out of health in Active: the trap\'s own handler goes to Destroyed; its listener goes with the state\'s own cleanup',()=>{
 const f=fixture();f.send('install');const t=f.placeTrap();f.tick();t.ActorSM.Inactive.ActivationTimer.fire();f.tick();
 t.HealthComponent.OnHandleOutOfHealth.Broadcast();
 assert.equal(t.ActorSM.GetCurrentStateName(),'Destroyed');
 assert.equal(t.HealthComponent.OnHandleOutOfHealth.fns.length,0,'removed by ReceiveOnCleanUpState');
 assert.equal(t.VFXDestroyed.activated,true);assert.deepEqual(f.record.played,['S_Trap_PlaceonGround','S_Trap_Destroyed']);
 f.tick();
 t.ActorSM.Destroyed.DestructionTimer.fire();
 assert.equal(t.ActorSM.IsActive(),false);
 f.tick();
 const r=f.send('report');
 assert.deepEqual([r['call-out-of-health'],r['entered-destroyed'],r.transitions,r['machine-ended']],[1,1,2,1]);
 assert.deepEqual(r.traps[0].rows.map(x=>x[1]),['inactive','active','destroyed','none']);
 assert.deepEqual(f.record.engineCaught,[]);
});
test('install-overlap: an enemy pawn on the detonation component triggers through the trap\'s own CheckOverlap; friends and others do not',()=>{
 const f=fixture();assert.equal(f.send('install-overlap').steps.overlap,true);
 const t=f.placeTrap();f.tick();t.ActorSM.Inactive.ActivationTimer.fire();f.tick();
 const d=t.DetonationOverlapComponent.OnBeginOverlap;
 assert.equal(d.fns.length,1);
 d.Broadcast(f.body);d.Broadcast({not:'a pawn'});
 assert.equal(t.ActorSM.GetCurrentStateName(),'Active');
 d.Broadcast(f.dummy);
 assert.equal(t.ActorSM.GetCurrentStateName(),'Triggered');
 assert.equal(d.fns.length,0,'removed with the Active state');
 assert.deepEqual(t.TriggeredSlowCapsuleComponent.calls,[['collision',1]],'the Triggered state\'s own code turns the slow capsule on');
 assert.deepEqual(t.SphereOverlap.calls,[['collision',1]]);
 assert.deepEqual(f.record.played,['S_Trap_PlaceonGround','S_Trap_Triggered']);
 f.tick();
 t.ActorSM.Triggered.DetonationTimer.fire();
 assert.equal(t.destroyed,true,'the trap\'s own cleanup destroys it');
 f.tick();
 const r=f.send('report');
 assert.deepEqual([r['call-check-overlap'],r['check-overlap-true'],r['entered-triggered'],r.gone,r['machine-ended']],[3,1,1,1,0]);
 assert.equal(r.traps[0].rows[r.traps[0].rows.length-1][1],'gone');
});
test('install-overlap without a multicast delegate on the component binds nothing and says so',()=>{
 const f=fixture();f.send('install-overlap');
 const t=f.placeTrap();t.DetonationOverlapComponent.OnBeginOverlap=undefined;
 f.tick();t.ActorSM.Inactive.ActivationTimer.fire();
 const r=f.send('report');
 assert.deepEqual([r['bound-overlap'],r['no-overlap-delegate'],r['bound-health']],[0,1,1]);
 assert.deepEqual(r.errors,[]);
});
test('install-visibility: the two visibility handlers on the sphere, its collision turned on once; the handlers are the trap\'s own',()=>{
 const f=fixture();assert.deepEqual(f.send('install-visibility').steps,{start:true,health:true,overlap:false,visibility:true});
 const t=f.placeTrap();f.tick();t.ActorSM.Inactive.ActivationTimer.fire();
 const v=t.VisibilityCollision;
 assert.deepEqual(v.calls,[['collision',1]]);
 assert.equal(v.OnComponentBeginOverlap.fns.length,1);assert.equal(v.OnComponentEndOverlap.fns.length,1);
 v.OnComponentBeginOverlap.Broadcast(v,f.dummy,{},0,false,{});
 assert.deepEqual(f.record.local,[null],'StealthAudioEvent is null in this build (hits1); the trap\'s own code passes it on');
 assert.deepEqual(t.MainSkeletalMesh.calls.map(c=>c[1]),[false,true],'SetHiddenInGame(false) then the class\'s own PlayUnstealthVFX');
 v.OnComponentEndOverlap.Broadcast(v,f.dummy,{},0);
 const r=f.send('report');
 assert.deepEqual([r['bound-visibility'],r['visibility-collision-on'],r['call-check-visibility'],r['call-end-visibility']],[1,1,1,1]);
 assert.ok(f.send('install-overlap-visibility').installed,'the two words combine');
 assert.deepEqual(f.send('install-visibility-overlap'),{installed:false,reason:'unknown word'});
});
test('review: if the native machine configures every state inside the start call, the trap counts as ours there',()=>{
 const f=fixture({configureAtStart:true});f.send('install');const t=f.placeTrap();f.tick();
 assert.equal(t.HealthComponent.OnHandleOutOfHealth.fns.length,1,'bound during activateStateMachine');
 t.ActorSM.Inactive.ActivationTimer.fire();f.tick();
 const r=f.send('report');
 assert.deepEqual([r['configure-active'],r['configure-other'],r['bound-health'],r['machines-started']],[1,0,1,1]);
 t.HealthComponent.OnHandleOutOfHealth.Broadcast();
 assert.equal(t.ActorSM.GetCurrentStateName(),'Destroyed');
});
test('review: state objects not readable before the start: Active is found on a later look while the trap is Inactive',()=>{
 const f=fixture({statesLate:true});f.send('install');const t=f.placeTrap();
 f.tick();
 assert.equal(f.send('report')['active-prototype'],'not found');
 f.tick();
 assert.equal(f.send('report')['active-prototype'],'found and wrapped');
 t.ActorSM.Inactive.ActivationTimer.fire();f.tick();
 const r=f.send('report');
 assert.deepEqual([r['configure-active'],r['bound-health'],r['machines-started']],[1,1,1]);
});
test('the steps happen once per trap: two traps, many looks',()=>{
 const f=fixture();f.send('install');
 const a=f.placeTrap(),b=f.placeTrap();
 f.tick(10);a.ActorSM.Inactive.ActivationTimer.fire();b.ActorSM.Inactive.ActivationTimer.fire();f.tick(10);
 assert.deepEqual(a.ActorSM.entered,['Inactive','Active']);assert.deepEqual(b.ActorSM.entered,['Inactive','Active']);
 assert.equal(a.HealthComponent.OnHandleOutOfHealth.fns.length,1);assert.equal(b.HealthComponent.OnHandleOutOfHealth.fns.length,1);
 const r=f.send('report');
 assert.deepEqual([r['traps-seen'],r['machines-started'],r['configure-active'],r['bound-health']],[2,2,2,2]);
});
test('nothing happens for other classes, for a trap already running, or before the trap\'s own begin-play',()=>{
 const f=fixture();f.send('install');
 const otherMachine={IsActive:()=>false,activateStateMachine:()=>{throw new Error('must not be started');},GetCurrentStateName:()=>'None'};
 const other=Object.assign(new f.ASpectreOverlapActor(),{ActorSM:otherMachine,DMI_DecalRadius:{}});
 f.actors.push(other);
 const early=f.placeTrap({DMI_DecalRadius:null});
 const running=f.placeTrap();running.ActorSM.activateStateMachine('Inactive');
 f.tick(3);
 assert.equal(early.ActorSM.IsActive(),false,'not before begin-play');
 running.ActorSM.Inactive.ActivationTimer.fire();
 assert.equal(running.HealthComponent.OnHandleOutOfHealth.fns.length,0,'a machine started elsewhere gets no binding here');
 let r=f.send('report');
 // Nothing started here yet, so the Active state's prototype is not even wrapped.
 assert.deepEqual([r['traps-seen'],r['machines-started'],r['already-running'],r['not-begun'],r['configure-other'],r['active-prototype'],r.errors.length],[2,0,1,1,0,'not looked for',0]);
 early.DMI_DecalRadius={name:'dmi'};f.tick();
 assert.equal(early.ActorSM.GetCurrentStateName(),'Inactive');
 r=f.send('report');assert.equal(r['machines-started'],1);
 // Now wrapped: a second machine started elsewhere reaches the wrapper and is left as it is.
 const second=f.placeTrap();second.ActorSM.activateStateMachine('Inactive');f.tick();
 second.ActorSM.Inactive.ActivationTimer.fire();
 assert.equal(second.HealthComponent.OnHandleOutOfHealth.fns.length,0);
 r=f.send('report');assert.deepEqual([r['configure-other'],r['already-running'],r['machines-started']],[1,2,1]);
 // The other three states' functions are untouched.
 for(const n of ['Inactive','Triggered','Destroyed']){const p=f.stateClass(n).prototype;assert.ok(!String(p.onConfigure).includes('configure-active'));}
});
test('remove puts the Active state\'s onConfigure back; installing twice is harmless; a new word replaces the old install',()=>{
 const f=fixture();f.send('install');const t=f.placeTrap();f.tick();
 assert.notEqual(f.activeProto.onConfigure,f.originalConfigure);
 assert.deepEqual(f.send('install'),{installed:true,alreadyInstalled:true});
 f.send('install-overlap');
 assert.equal(f.cleared(),1,'the first install\'s timer was cleared');
 const u=f.placeTrap();f.tick();u.ActorSM.Inactive.ActivationTimer.fire();
 assert.equal(u.DetonationOverlapComponent.OnBeginOverlap.fns.length,1,'one wrapper, not two');
 assert.equal(u.HealthComponent.OnHandleOutOfHealth.fns.length,1);
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(f.activeProto.onConfigure,f.originalConfigure);
 assert.equal(Object.prototype.hasOwnProperty.call(f.activeProto,'onConfigure'),true);
 assert.equal(f.ticking(),false);
 assert.equal(f.context.localTrapMachine,null);
 assert.deepEqual(f.send('report'),{installed:false});
 // After removal a new trap is left alone, as without the candidate.
 const w=f.placeTrap();f.tick();assert.equal(w.ActorSM.IsActive(),false);
 assert.equal(t.ActorSM.IsActive(),true,'a machine started earlier keeps running');
});
test('pause and resume',()=>{
 const f=fixture();f.send('install');
 assert.deepEqual(f.send('pause'),{installed:true,enabled:false});
 const t=f.placeTrap();f.tick(3);
 assert.equal(t.ActorSM.IsActive(),false);
 assert.deepEqual(f.send('resume'),{installed:true,enabled:true});
 f.tick();assert.equal(t.ActorSM.GetCurrentStateName(),'Inactive');
 f.send('pause');t.ActorSM.Inactive.ActivationTimer.fire();
 assert.equal(t.HealthComponent.OnHandleOutOfHealth.fns.length,0,'no binding while paused');
 assert.equal(f.send('report').paused,1);
});
test('errors are caught and counted: a start that throws, a handler that throws, a list that fails',()=>{
 const f=fixture({localSoundThrows:true});f.send('install-visibility');
 const t=f.placeTrap();t.ActorSM.activateStateMachine=()=>{throw new Error('refused');};
 const u=f.placeTrap();
 assert.doesNotThrow(()=>f.tick(3));
 u.ActorSM.Inactive.ActivationTimer.fire();
 assert.doesNotThrow(()=>u.VisibilityCollision.OnComponentBeginOverlap.Broadcast(u.VisibilityCollision,f.dummy,{},0,false,{}));
 assert.deepEqual(f.record.engineCaught,[],'nothing reached the delegate');
 const r=f.send('report');
 assert.deepEqual([r['start-failed'],r['machines-started'],r['call-check-visibility']],[1,1,1]);
 assert.equal(r.errors.length,2);assert.match(r.errors[0],/start: Error: refused/);assert.match(r.errors[1],/call-check-visibility: Error: no event/);
 const g=fixture({listThrows:true});g.send('install');assert.doesNotThrow(()=>g.tick());
 assert.match(g.send('report').errors[0],/list: Error: list failed/);
});
test('outside its range entry nothing is started; refuses to install outside the standalone range; Aux without a world; unknown words',()=>{
 const f=fixture({otherController:true});f.send('install');const t=f.placeTrap();f.tick();
 assert.equal(t.ActorSM.IsActive(),false);
 assert.equal(f.ticking(),false,'the look stops itself');
 assert.throws(()=>fixture({netMode:1}).send('install'),/standalone range/);
 assert.equal(fixture({noWorld:true}).send('install'),'Aux');
 assert.deepEqual(fixture().send('arm'),{installed:false,reason:'unknown word'});
 assert.deepEqual(fixture().send('report'),{installed:false});
});
test('the adapter text uses no forbidden local names and no capitalised result labels',()=>{
 const code=source.slice(source.indexOf('(function(){'));
 for(const bad of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b(const|let|var)\\s+'+bad+'\\b|[,(]\\s*'+bad+'\\s*(=>|[,)])').test(code),bad);
 assert.ok(!/\.size\b|\.listeners\b/.test(code));
});
}
module.exports={fixture};
