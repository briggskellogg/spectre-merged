'use strict';
// Offline check of mod/candidate/actor-state-machines.js. Each actor class of the
// table is the game's own script, run unchanged: its module is cut out of
// runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js by its
// webpack header and loaded on top of small stand-ins for what it imports:
//  - State, ActorState, ActorStateGroup, StateMachine and the listener collection:
//    restated from shipping-bundle.js 76064-76161, 76363-76367, 76405-76440,
//    76767-76773, 76790-76850 and 77436-77476 (addListener throws outside onConfigure
//    when the machine uses onConfigure; cleanup removes every listener; a machine
//    whose state or itself defines onConfigure uses the new setup);
//  - the native machine (USpectreStateMachine): on activation, for a machine on the
//    old setup it calls every state's and group's onNewOwner once, for one on the new
//    setup the machine's own onConfigure; then the script's onActivateStateMachine;
//    then it enters the state. Entering a state runs its onConfigure (new setup), then
//    onEnterState, then starts its operations; leaving runs onExitState, stops them and
//    cleans the state up. Groups are constructed but not entered. All of that is
//    INFERRED (the native side is not readable), as in tools/test-trap-state-machine.cjs;
//  - operations: a timer the test fires by hand, sounds and loops that are recorded
//    when they start, a spawn operation that records what it would spawn;
//  - every other name a module reads (components, libraries, other modules) is a
//    stand-in that answers anything with another stand-in; names starting with 'On'
//    are multicast delegates.
// What this cannot say: whether the real machine, the real delegates or the real
// components behave like these stand-ins. Only a run in the game can.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const candidatePath=process.env.ACTOR_MACHINES_CANDIDATE||path.join(root,'mod/candidate/actor-state-machines.js');
const source=fs.readFileSync(candidatePath,'utf8');
const bundlePath=path.join(root,'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js');
let bundleLines=null;
const lines=()=>bundleLines||(bundleLines=fs.readFileSync(bundlePath,'utf8').split(/\r?\n/));
const moduleCache=new Map();
// The webpack module whose path ends with the suffix, as the text of its function.
function moduleText(suffix){
 if(moduleCache.has(suffix))return moduleCache.get(suffix);
 const all=lines();
 const head=all.findIndex(l=>l.startsWith('/***/ "')&&l.endsWith('/'+suffix+'":'));
 if(head<0)throw new Error('module not in the bundle: '+suffix);
 let end=head+1;while(end<all.length&&!all[end].startsWith('/***/ })'))end++;
 const text=all.slice(head+1,end).join('\n').replace(/^\/\*\*\*\/ /,'')+'\n})';
 moduleCache.set(suffix,text);return text;
}
// key -> the class's own module and names (the same as the candidate's table; checked below).
const KEYS={
 'dead-zone':{module:'AR/JS_DistortionField_OverlapActor.ts',cls:'JS_DistortionField_OverlapActor',field:'DistortionFieldSM',first:'Active',grade:'SIBLING-IDIOM',proven:'asmar1'},
 'nano-sphere':{module:'Momentum/Momentum_Seeker_Projectile.ts',cls:'JS_Momentum_SeekerProjectile',field:'SeekerSM',first:'StartingUp',grade:'SIBLING-IDIOM',proven:'asmmom1'},
 'wave-scan-dagger':{module:'Trapper/JS_PulseScanner_Projectile.ts',cls:'JS_PulseScanner_Projectile',field:'ProjectileSM',first:'Waiting',grade:'SIBLING-IDIOM'},
 'wave-scan-device':{module:'Trapper/JS_PulseScanner_Planted.ts',cls:'JS_PulseScanner_PlantedActor',field:'ActorSM',first:'Deploying',grade:'INFERRED'},
 'arc-sentry':{module:'Trapper/JS_WatcherSentry.ts',cls:'JS_WatcherSentryActor',field:'ActorSM',first:'Deploying',grade:'SIBLING-IDIOM'},
 'glare-burst':{module:'Recon/JS_Recon_ChargeFlash.ts',cls:'JS_Recon_ChargeFlash',field:'ActorSM',first:'ChargingUp',grade:'DIRECT'},
 'pathmaker-dome':{module:'Kit8/Kit8_Tertiary_RecallShield.ts',cls:'JS_Kit8_RecallShield',field:'ActorSM',first:'ShieldGrow',grade:'SIBLING-IDIOM',proven:'asmkit81'},
 'patches-robot':{module:'Kit8/Kit8_HealingBot.ts',cls:'JS_Kit8_HealingRobot',field:'ActorSM',first:'BotWindUp',grade:'SIBLING-IDIOM'}};
// Modules loaded for real when one of the above requires them.
const REAL=['Trapper/JS_PulseScanWave_Projectile.ts','Trapper/JS_PulseScanner_Planted.ts'];
// Fields the stand-in actor must not invent: each is undefined until the class's own code writes it.
const ABSENT=new Set(['DecalDMI','OwningPlayerState','InstigatorAvatarState','trackedPawn','ImpactedActor','MinimapIcon','MinimapRadarIcon','baseLifespan','BottomMaterialDMI','PrimaryMaterialDMI','GlassMaterialDMI','toJSON','then','constructor']);

function fixture(options={}){
 let netMode=options.netMode||0;
 const record={played:[],loops:[],loopsStopped:[],spawns:[],marks:[],engineCaught:[]};
 const context={JSON,String,Array,Object,Error,TypeError,Math,Date,Map,Set,WeakMap,Number,Boolean,Reflect,Symbol,Function,RegExp,Promise,console:{log(){},warn(){},error(){}}};
 // ---- delegates (one-argument Add as the listener collection calls it, 77447; two-argument Add as 6178, 23305)
 class TMulticastDelegate{constructor(){this.fns=[];}
  Add(a,b){const fn=typeof a==='function'?a:b;this.fns.push({owner:typeof a==='function'?null:a,fn});}
  Bind(fn){this.fns.push({owner:null,fn});}Unbind(){}
  Remove(a,b){const fn=typeof a==='function'?a:b;const i=this.fns.findIndex(x=>x.fn===fn);if(i>=0)this.fns.splice(i,1);}
  RemoveAll(owner){this.fns=this.fns.filter(x=>x.owner!==owner);}
  get count(){return this.fns.length;}
  Broadcast(...a){for(const x of this.fns.slice()){try{x.fn(...a);}catch(e){record.engineCaught.push(String(e));}}}}
 class TDelegate{Bind(fn){this.fn=fn;}Unbind(){this.fn=null;}}
 // ---- an answer-anything stand-in
 const stub=name=>{
  const kids=new Map();
  const target=function(){};
  return new Proxy(target,{
   get(t,k){
    if(k===Symbol.toPrimitive)return hint=>hint==='string'?'[stub '+name+']':0;
    if(k==='valueOf')return ()=>0;
    if(k==='toString')return ()=>'[stub '+name+']';
    if(k===Symbol.iterator)return function*(){};
    if(k==='then'||k==='toJSON')return undefined;
    if(k==='SetCollisionEnabled')return v=>{kids.set('collision-now',v);};
    if(k==='GetCollisionEnabled')return ()=>kids.has('collision-now')?kids.get('collision-now'):null;
    if(kids.has(k))return kids.get(k);
    if(typeof k!=='string')return undefined;
    const v=/^On[A-Z]/.test(k)?new TMulticastDelegate():stub(name+'.'+k);
    kids.set(k,v);return v;
   },
   set(t,k,v){kids.set(k,v);return true;},
   has(t,k){return kids.has(k);},
   apply(){return stub(name+'()');},
   construct(){return stub('new '+name);}
  });
 };
 const withFallback=(obj,absent)=>new Proxy(obj,{get(t,k,r){
  if(k in t)return Reflect.get(t,k,r);
  if(typeof k!=='string'||absent.has(k))return undefined;
  const v=/^On[A-Z]/.test(k)?new TMulticastDelegate():stub(k);
  t[k]=v;return v;}});
 const vec=(X,Y,Z)=>({X,Y,Z,add(o){return o&&typeof o.X==='number'?vec(X+o.X,Y+o.Y,Z+o.Z):vec(X,Y,Z);},vectorScale(){return vec(X,Y,Z);}});
 // ---- operations
 const soundName=ev=>ev&&typeof ev.name==='string'?ev.name:String(ev);
 class OpBase{constructor(){return withFallback(this,new Set(['toJSON','then','constructor']));}start(){}stop(){}}
 class TimerOperation extends OpBase{configureTimer(owner,fn){this.owner=owner;this.fn=fn;}startTimer(t){this.seconds=t;this.armed=true;}
  setTimer(t,owner,fn){this.seconds=t;this.owner=owner;this.fn=fn;this.armed=true;}stop(){this.armed=false;}GetTimerCompletionPercent(){return 0;}
  fire(){if(!this.armed)throw new Error('timer not armed');this.armed=false;this.fn.call(this.owner);}}
 class InstantPlaySoundOperation extends OpBase{configure(ev,opts){this.event=ev;this.opts=opts||{};}
  start(){if(this.event&&this.opts.playType!==0)record.played.push(soundName(this.event));}
  playSound(){record.played.push(soundName(this.event));}}
 class PlayLoopSoundOperation extends OpBase{configure(id){this.id=id;}start(){if(this.id)record.loops.push(String(this.id));}stop(){if(this.id)record.loopsStopped.push(String(this.id));}}
 class SpawnActorOperation extends OpBase{constructor(){super();this.OnActorSpawned=new TMulticastDelegate();this.callback=null;this.spawned=null;}onActorSpawned(fn){this.callback=fn;}
  start(){record.spawns.push(String(this.ActorClass));}GetSpawnedActor(){return this.spawned||null;}getSpawnedActor(){return this.spawned||null;}}
 class TransformOperation extends OpBase{}
 const opClasses={TimerOperation,InstantPlaySoundOperation,PlayLoopSoundOperation,SpawnActorOperation,TransformOperation};
 const genericOps=new Map();
 const opNamed=n=>{if(opClasses[n])return opClasses[n];if(!genericOps.has(n)){const C=class extends OpBase{};Object.defineProperty(C,'name',{value:n});genericOps.set(n,C);}return genericOps.get(n);};
 const isOp=T=>typeof T==='function'&&T.prototype instanceof OpBase;
 const opsModule=new Proxy({InstantPlaySoundOperationType:{Manual:0,AutoPlay_Start:1}},{get(t,k){if(k in t)return t[k];if(typeof k!=='string')return undefined;return opNamed(k);}});
 // ---- the listener collection (77436-77476) and the state classes (76064-76161, 76363-76367, 76405-76440)
 const assertThat=(c,m)=>{if(!c)throw new Error('Assertion failed: '+(m||''));};
 class ScriptListenerCollection{constructor(){this.list=[];}
  addListener(owner,d,fn){this.list.push({owner,d,fn});d.Add(fn);}
  bindListener(owner,d,fn){this.list.push({owner,d,fn});d.Bind(fn);}
  removeAll(){for(const l of this.list){if(l.owner){if(l.d instanceof TMulticastDelegate)l.d.Remove(l.fn);else if(l.d instanceof TDelegate)l.d.Unbind();else assertThat(false);}}this.list=[];}}
 class USpectreState{TransitionTo(n){this.StateMachine.TransitionTo(n);}AddToGroup(g){(this.groupsJoined||(this.groupsJoined=[])).push(g);}IsLocalStateHolder(){return true;}}
 class State extends USpectreState{
  constructor(){super();this.Listeners=new ScriptListenerCollection();this.partOfGroups=[];}
  addToGroup(g){this.AddToGroup(g);}transitionTo(s){this.TransitionTo(s);}exitStateMachine(){this.StateMachine.ExitStateMachine();}
  get sm(){return this.StateMachine;}get smProps(){return this.StateMachine;}SM(){return this.StateMachine;}
  getOwnerPawn(){return this.StateMachine.OwnerPawn||null;}
  addListener(owner,d,fnc){assertThat(!this.StateMachine.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure,'Trying to add a listener outside of the onConfigure function.');this.Listeners.addListener(owner,d,fnc.bind(this));}
  bindListener(owner,d,fnc){assertThat(!this.StateMachine.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure,'Trying to bind a listener outside of the onConfigure function.');this.Listeners.bindListener(owner,d,fnc.bind(this));}
  ReceiveOnNewOwner(){assertThat(!this.StateMachine.bUseNewOnConfigureSetup);if(this.onNewOwner)this.onNewOwner();}
  ReceiveOnConfigure(){assertThat(this.StateMachine.bUseNewOnConfigureSetup);if(this.onConfigure)this.onConfigure();}
  ReceiveOnEnterState(p){this.onEnterState(p);}
  ReceiveOnExitState(n){this.onExitState(n);}
  ReceiveOnCleanUpState(){this.Listeners.removeAll();if(this.onCleanUpState)this.onCleanUpState();}
  onEnterState(){}onExitState(){}onPostEnterState(){}}
 class ActorState extends State{get ownerActor(){return this.StateMachine.OwnerActor;}}
 class USpectreStateGroup{AddToGroup(){}IsLocalStateHolder(){return true;}}
 class ActorStateGroup extends USpectreStateGroup{
  constructor(){super();this.Listeners=new ScriptListenerCollection();}
  get sm(){return this.StateMachine;}get smProps(){return this.StateMachine;}get ownerActor(){return this.StateMachine.OwnerActor;}
  addListener(owner,d,fnc){assertThat(!this.StateMachine.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure);this.Listeners.addListener(owner,d,fnc.bind(this));}
  bindListener(owner,d,fnc){assertThat(!this.StateMachine.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure);this.Listeners.bindListener(owner,d,fnc.bind(this));}
  ReceiveOnNewOwner(){assertThat(!this.StateMachine.bUseNewOnConfigureSetup);if(this.onNewOwner)this.onNewOwner();}
  transitionTo(s){this.StateMachine.TransitionTo(s);}onEnterGroup(){}onExitGroup(){}}
 // ---- the native machine (INFERRED behaviour, see the header) and the script's StateMachine (76790-76850)
 const opsOf=s=>Object.keys(s).map(k=>{try{return s[k];}catch(e){return null;}}).filter(v=>v instanceof OpBase);
 class USpectreStateMachine{
  constructor(){this.running=false;this.current='None';this.entered=[];this.newOwnerDone=false;}
  ActivateStateMachine(n){
   if(this.running)throw new Error('the stand-in machine was started twice');
   if(n===undefined||n===null){const f=this.Graph.find(([,s])=>s.bIsInitialState);n=f?f[0]:'';}
   this.running=true;
   if(!this.bUseNewOnConfigureSetup){if(!this.newOwnerDone){this.newOwnerDone=true;for(const [,s] of this.Graph.concat(this.Groups))s.ReceiveOnNewOwner();}}
   else if(this.onConfigure){this.bIsInsideOnConfigure=true;try{this.onConfigure();}finally{this.bIsInsideOnConfigure=false;}}
   this.onActivateStateMachine();
   if(this.running)this.enterState(n);}
  TransitionTo(n){if(!this.running)return;this.leaveState();this.enterState(n);}
  ExitStateMachine(){if(!this.running)return;this.leaveState();this.running=false;this.current='None';this.Listeners.removeAll();}
  IsActive(){return this.running;}
  GetCurrentStateName(){return this.running?this.current:'None';}
  IsLocalStateHolder(){return true;}
  TerminateStateMachineWhenDestroying(){}
  enterState(n){
   const s=this[n];if(!s)throw new Error('no state '+n);
   if(this.bUseNewOnConfigureSetup){s.bIsInsideOnConfigure=true;try{s.ReceiveOnConfigure();}finally{s.bIsInsideOnConfigure=false;}}
   this.current=n;this.entered.push(n);s.ReceiveOnEnterState();
   if(this.running&&this.current===n)for(const op of opsOf(s))op.start();}
  leaveState(){const s=this[this.current];s.ReceiveOnExitState();for(const op of opsOf(s))op.stop();s.ReceiveOnCleanUpState();}}
 class StateMachine extends USpectreStateMachine{
  constructor(){super();this.Listeners=new ScriptListenerCollection();}
  activateStateMachine(n){this.ActivateStateMachine(n);}exitStateMachine(){this.ExitStateMachine();}transitionTo(s){this.TransitionTo(s);}
  onActivateStateMachine(){}onExitStateMachine(){}
  addListener(owner,d,fnc){assertThat(!this.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure);this.Listeners.addListener(owner,d,fnc.bind(this));}
  bindListener(owner,d,fnc){assertThat(!this.bUseNewOnConfigureSetup||this.bIsInsideOnConfigure);this.Listeners.bindListener(owner,d,fnc.bind(this));}
  getOwnerPawn(){return this.OwnerPawn;}}
 class ActorStateMachine extends StateMachine{get ownerActor(){return this.OwnerActor;}}
 // ---- actors (the native bases the candidate lists by, and the script bases the modules extend)
 class AActor{
  constructor(){Object.assign(this,{pendingKill:false,begunPlay:false,lifeSpan:0,where:null,owner:null,team:0,Instigator:null});return withFallback(this,ABSENT);}
  ReceiveBeginPlay(){}ReceiveTick(){}ReceiveEndPlay(){}
  K2_DestroyActor(){this.pendingKill=true;}destroy(){this.pendingKill=true;}
  SetLifeSpan(v){this.lifeSpan=v;}GetLifeSpan(){return this.lifeSpan||0;}
  K2_GetActorLocation(){return this.where||vec(0,0,0);}getLocation(){return this.K2_GetActorLocation();}
  K2_GetActorRotation(){return {Yaw:0,Pitch:0,Roll:0};}
  isA(c){return this instanceof c;}getTeam(){return this.team||0;}GetTeamNum(){return this.team||0;}
  GetOwner(){return this.owner||null;}GetInstigator(){return this.Instigator||null;}}
 class ASpectreOverlapActor extends AActor{}
 class AAbilityProjectile extends AActor{}
 class ASpectreStatefulActor extends AActor{}
 class ASpectrePlayerPawn extends AActor{static Cast(o){return o instanceof ASpectrePlayerPawn?o:null;}}
 class ASpectrePlayerState{}
 const capture=new Map();
 // The engine gives every reflected class a static Cast (used by the classes' own code, 23138, 30391).
 const decorate=()=>meta=>cls=>{capture.set(cls,meta);if(typeof cls==='function'&&!Object.prototype.hasOwnProperty.call(cls,'Cast'))cls.Cast=o=>o instanceof cls?o:null;return cls;};
 const noop=()=>()=>undefined;
 const stateMachineModule=new Proxy({ActorState,ActorStateGroup,ActorStateMachine,State,StateMachine,GenericAbilityState:ActorState,
  STATEOP:noop,STATE:noop,GROUP:noop,USTATECLASS:decorate,USTATEGROUPCLASS:decorate,USTATEMACHINECLASS:decorate,Ops:opsModule},
  {get(t,k){if(k in t)return t[k];return typeof k==='string'?stub('StateMachine.'+k):undefined;}});
 class JS_SpectreOverlapActor extends ASpectreOverlapActor{}
 class JS_BaseProjectile extends AAbilityProjectile{}
 class JS_DaggerProjectile extends JS_BaseProjectile{}
 class JS_StatefulAbilitySystemActor extends ASpectreStatefulActor{}
 const fixed={
  'StateMachine/index.ts':stateMachineModule,
  'StateMachine/State.ts':{ActorState,State,USTATECLASS:decorate,STATE:noop},
  'StateMachine/StateMachine.ts':{ActorStateMachine,StateMachine,USTATEMACHINECLASS:decorate},
  'StateMachine/StateOperation.ts':{STATEOP:noop},
  'StateMachine/Operations/index.ts':opsModule,
  'Unreal/UPropertyExtend.ts':{UPROPERTY:noop,UFUNCTION:()=>(t,k,d)=>d,UCLASS:decorate,USTRUCT:decorate,UENUM:()=>c=>c,Meta:o=>o},
  'ScriptSource/Entry.ts':{IS_CLIENT:true,IS_SERVER:true},
  'Utility/Assert.tsx':{assert:assertThat},
  'Gameplay/JS_SpectreOverlapActor.ts':{JS_SpectreOverlapActor},
  'Projectiles/BaseProjectile.ts':{JS_BaseProjectile},
  'Projectiles/CoreProjectiles.ts':{JS_DaggerProjectile},
  'MapToys/JS_StatefulAbilitySystemActor.ts':{JS_StatefulAbilitySystemActor}};
 const stubModules=new Map();
 const loaded=new Map();
 const req=name=>{
  for(const k of Object.keys(fixed))if(name.endsWith(k))return fixed[k];
  for(const k of REAL)if(name.endsWith(k))return load(k);
  if(!stubModules.has(name))stubModules.set(name,new Proxy({},{get(t,k){if(typeof k!=='string')return undefined;if(!(k in t))t[k]=stub(k);return t[k];}}));
  return stubModules.get(name);
 };
 Object.assign(context,{TMulticastDelegate,TDelegate,AActor,ASpectreOverlapActor,AAbilityProjectile,ASpectreStatefulActor,ASpectrePlayerPawn,ASpectrePlayerState,
  TArray:Array,TMap:Map,AK_INVALID_PLAYING_ID:0,IsValidUObject:o=>!!o},opClasses);
 const known=new Set(Object.keys(context));
 vm.createContext(context);
 function load(suffix){
  if(loaded.has(suffix))return loaded.get(suffix);
  const text=moduleText(suffix);
  for(const m of new Set(text.match(/\b[A-Z][A-Za-z0-9_]*\b/g)))if(!known.has(m)&&!(m in context))context[m]=/Operation$/.test(m)?opNamed(m):stub(m);
  const fn=vm.runInContext(text,context);
  const exp={};loaded.set(suffix,exp);
  fn.call(undefined,{exports:exp},exp,req);
  return exp;
 }
 // ---- the world
 const actors=[];
 const avatarsDeath=new TMulticastDelegate(),avatarChanged=new TMulticastDelegate();
 const ps={OnAllAvatarsDeath:avatarsDeath,OnActiveAvatarChanged:avatarChanged,getPawn:()=>body,GetNextUncontrolledAvatar:()=>null,IsAlive:()=>true,getTeam:()=>0,PawnPrivate:null};
 const pc={PlayerState:ps,K2_GetPawn:()=>body,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const pawn=(team,name,where)=>{const p=new ASpectrePlayerPawn();Object.assign(p,{team,name,where,GetOwningPlayerState:()=>ps,IsDead:()=>false,toString:()=>'['+name+']'});return p;};
 const body=pawn(0,'BP_Spectre_Pawn_FT_C_1',vec(0,0,0)),dummy=pawn(1,'BP_Spectre_Bot_ShootingRange_Dummy_C_1',vec(350,0,0));
 ps.PawnPrivate=body;
 actors.push(body,dummy);
 const classes={},smClasses={};
 for(const [key,k] of Object.entries(KEYS)){const exp=load(k.module);classes[key]=exp[k.cls];context[k.cls]=exp[k.cls];
  const meta=capture.get(exp[k.cls]);smClasses[key]=meta.properties[k.field].type;}
 const isStateClass=T=>typeof T==='function'&&(T.prototype instanceof State||T.prototype instanceof ActorStateGroup);
 const machineFor=(owner,SM)=>{
  const sm=new SM();sm.OwnerActor=owner;sm.OwnerPawn=body;sm.OwnerPlayerState=ps;sm.Graph=[];sm.Groups=[];
  for(const [k,v] of Object.entries(capture.get(SM).properties)){
   if(!isStateClass(v.type))continue;
   const s=new v.type();s.StateMachine=sm;
   const meta=capture.get(v.type);
   if(meta)for(const [pk,pv] of Object.entries(meta.properties||{}))if(isOp(pv.type))s[pk]=new pv.type();
   sm[k]=s;(v.type.prototype instanceof ActorStateGroup?sm.Groups:sm.Graph).push([k,s]);
  }
  // ReceiveOnStateMachineConstructed (76767-76773) with ReceiveOnStateMachineConstructedAnalyze (76114-76121).
  sm.bUseNewOnConfigureSetup=typeof sm.onConfigure==='function'||sm.Graph.concat(sm.Groups).some(([,s])=>typeof s.onConfigure==='function');
  return sm;
 };
 const place=(key,extra={})=>{
  const k=KEYS[key];
  const a=new classes[key]();
  Object.assign(a,{Instigator:body,owner:body,where:vec(300,0,0),team:0},extra.fields||{});
  a[k.field]=machineFor(a,smClasses[key]);
  actors.push(a);
  if(extra.begin!==false)begin(a);
  return a;
 };
 // The engine's begin-play: the class's own ReceiveBeginPlay, then the engine's own flag (HasActorBegunPlay).
 const begin=a=>{a.ReceiveBeginPlay();a.begunPlay=true;};
 const timers=new Map();let nextTimer=1,cleared=0;
 Object.assign(context,{GWorld:{},LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>netMode},
  LibSpectre:withFallback(options.noBegunTest?{}:{HasActorBegunPlay:a=>{if(options.begunThrows)throw new Error('begun failed');return !!a.begunPlay;}},new Set(['toJSON','then','HasActorBegunPlay'])),
  LibGameplay:withFallback({GetPlayerController:()=>options.otherController?{}:pc,GetTimeSeconds:()=>0,
   GetAllActorsOfClass:(w,cls)=>{if(options.listThrows)throw new Error('list failed');return {OutActors:actors.filter(a=>a instanceof cls&&(options.listPendingKill||!a.pendingKill))};}},new Set(['toJSON','then'])),
  UJavascriptLibrary:{IsPendingKill:o=>!!(o&&o.pendingKill)},
  setInterval:(fn)=>{const id=nextTimer++;timers.set(id,fn);return id;},clearInterval:id=>{if(timers.delete(id))cleared++;},
  soundCapture:{mark:t=>{record.marks.push(t);return true;}}});
 if(options.noWorld)delete context.GWorld;
 if(options.missing)delete context[KEYS[options.missing].cls];
 // options.alias: the candidate finds one key's class under another key's name (two entries then match the same actors).
 if(options.alias)context[KEYS[options.alias[0]].cls]=classes[options.alias[1]];
 context.global=context;
 const send=(word,text)=>{context.scriptStageWord=word;const reply=vm.runInContext(text||source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 const tick=(n=1)=>{for(let i=0;i<n;i++)for(const fn of Array.from(timers.values()))fn();};
 const stateProto=(key,name)=>Object.getPrototypeOf(machineFor(null,smClasses[key])[name]);
 return {context,send,tick,record,place,begin,actors,body,dummy,ps,classes,smClasses,machineFor,stateProto,vec,
  setNetMode:v=>{netMode=v;},ticking:()=>timers.size>0,cleared:()=>cleared,ASpectreOverlapActor,AAbilityProjectile,ASpectreStatefulActor,TMulticastDelegate,stub};
}

// The plain word takes the entries proven in the game only; 'install-all' the former plain set; 'install-inferred' all.
const wordFor=key=>KEYS[key].grade==='INFERRED'?'install-inferred':KEYS[key].proven?'install':'install-all';
const PROVEN=Object.keys(KEYS).filter(k=>KEYS[k].proven);
const firstLabel=key=>KEYS[key].first.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();

if(require.main===module){
test('without the candidate no machine of the table runs once its actor has begun play (the fault as the notes measured it)',()=>{
 const f=fixture();
 for(const key of Object.keys(KEYS)){
  const a=f.place(key);
  assert.equal(a[KEYS[key].field].IsActive(),false,key);
  assert.equal(a[KEYS[key].field].GetCurrentStateName(),'None',key);
 }
 assert.deepEqual(f.record.loops,[]);
});
for(const key of Object.keys(KEYS)){
 test('entry '+key+': the machine starts once, in '+KEYS[key].first+', with the class\'s own code',()=>{
  const f=fixture();const word=wordFor(key);
  const reply=f.send(word);
  assert.equal(reply.installed,true);assert.equal(reply.entries[key].grade,KEYS[key].grade);assert.equal(reply.entries[key].proven,KEYS[key].proven||null);assert.equal(reply.entries[key]['class'],'found');
  const a=f.place(key);const sm=a[KEYS[key].field];
  f.tick();
  assert.equal(sm.IsActive(),true);assert.equal(sm.GetCurrentStateName(),KEYS[key].first);
  f.tick(6);
  assert.deepEqual(sm.entered,[KEYS[key].first],'started once only');
  const r=f.send('report').entries[key];
  assert.deepEqual([r.seen,r.started,r['already-running'],r['start-failed'],r['entered-'+firstLabel(key)],r.transitions],[1,1,0,0,1,0]);
  assert.equal(r.actors[0].started,'here');assert.deepEqual(r.actors[0].rows.map(x=>x[1]),[firstLabel(key)]);
  assert.deepEqual(f.send('report').errors,[]);
  assert.ok(f.record.marks.includes('machine '+key+' 0 machine-started'));
  assert.deepEqual(f.record.engineCaught,[]);
 });
}
test('dead-zone: the field\'s own Active runs its 9 s timer and its loop, winds down and destroys itself',()=>{
 const f=fixture();f.send('install');const a=f.place('dead-zone');f.tick();
 const sm=a.DistortionFieldSM;
 assert.equal(sm.Active.StateTimer.seconds,9,'TotalDuration 10 minus WindDownDuration 1 (10425-10427)');
 assert.deepEqual(f.record.loops,['AR_DistortionField']);
 sm.Active.StateTimer.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'WindingDown');assert.deepEqual(f.record.loopsStopped,['AR_DistortionField']);
 assert.equal(sm.WindingDown.StateTimer.seconds,1);
 sm.WindingDown.StateTimer.fire();f.tick();
 assert.equal(a.pendingKill,true);
 const r=f.send('report').entries['dead-zone'];
 assert.deepEqual(r.actors[0].rows.map(x=>x[1]),['active','winding-down','gone']);
 assert.deepEqual([r['entered-active'],r['entered-winding-down'],r.transitions,r.gone],[1,1,1,1]);
});
test('glare-burst: the drone charges for 1.25 s with its loop, then its own Flashing spawns the flash wave',()=>{
 const f=fixture();f.send('install-all');const a=f.place('glare-burst');f.tick();
 const sm=a.ActorSM;
 assert.equal(sm.ChargingUp.StateTimer.seconds,1.25);
 assert.deepEqual(f.record.loops,['Recon_ChargeFlash']);
 sm.ChargingUp.StateTimer.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'Flashing');
 assert.equal(f.record.spawns.length,1,'the Flashing state\'s own SpawnProjectile operation');
});
test('pathmaker-dome: ShieldGrow 1 s, ShieldActive 20 s, then the dome\'s own shutdown turns its collision off',()=>{
 const f=fixture();f.send('install');const a=f.place('pathmaker-dome');f.tick();
 const sm=a.ActorSM;
 assert.equal(sm.ShieldGrow.GrowTimer.seconds,1);
 sm.ShieldGrow.GrowTimer.fire();f.tick();
 assert.equal(sm.ShieldActive.ShieldActiveTimer.seconds,20);
 sm.ShieldActive.ShieldActiveTimer.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'ShieldShuttingDown');
 assert.equal(a.ShieldStaticMesh.GetCollisionEnabled(),0);
 assert.deepEqual(f.send('report').entries['pathmaker-dome'].actors[0].rows.map(x=>x[1]),['shield-grow','shield-active','shield-shutting-down']);
});
test('nano-sphere: StartingUp waits for the interpolation event, then Seeking opens its sphere for 6 s and shuts down',()=>{
 const f=fixture();f.send('install');const a=f.place('nano-sphere');f.tick();
 const sm=a.SeekerSM;
 a.OnProjectileInitialInterpolationCompleted.Broadcast();f.tick();
 assert.equal(sm.GetCurrentStateName(),'Seeking');
 assert.equal(a.OverlapCollisionComp.GetCollisionEnabled(),1);
 assert.equal(sm.Seeking.TimerOp.seconds,6);
 sm.Seeking.TimerOp.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'ShuttingDown');
 sm.ShuttingDown.ShutdownTimer.fire();f.tick();
 assert.equal(a.pendingKill,true);
 assert.deepEqual(f.record.engineCaught,[]);
});
test('wave-scan-dagger: Waiting hears the explosion, SpawnDevice asks the game\'s own spawn for the device and ends the dagger',()=>{
 const f=fixture();f.send('install-all');const a=f.place('wave-scan-dagger');f.tick();
 const sm=a.ProjectileSM;
 a.OnProjectileExploded.Broadcast({ImpactPoint:f.vec(1,2,3),ImpactNormal:f.vec(0,0,1),Actor:null});
 assert.equal(sm.GetCurrentStateName(),'SpawnDevice');
 assert.equal(sm.SpawnDevice.SpawnDevice.bServerOnly,true);
 assert.equal(f.record.spawns.length,1);
 assert.equal(sm.SpawnDevice.StateTimer.seconds,0.2);
 sm.SpawnDevice.StateTimer.fire();f.tick();
 assert.equal(a.pendingKill,true);
 assert.deepEqual(f.record.engineCaught,[]);
});
test('wave-scan-device (INFERRED): untouched by install and install-all; started by install-inferred and by its own word; charges, fires and spawns a wave',()=>{
 let f;let a;
 for(const plain of ['install','install-all']){f=fixture();f.send(plain);a=f.place('wave-scan-device');f.tick(3);
  assert.equal(a.ActorSM.IsActive(),false,plain);assert.equal(f.send('report').entries['wave-scan-device'],undefined,plain);}
 f=fixture();assert.ok(f.send('install-wave-scan-device').entries['wave-scan-device']);a=f.place('wave-scan-device');f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'Deploying');
 assert.equal(a.ActorSM.Deploying.TimerOp.seconds,0.25,'InitialWaveDelay 1.25 minus PreWaveChargeTime 1 (35941)');
 a.ActorSM.Deploying.TimerOp.fire();a.ActorSM.ChargingUp.TimerOp.fire();
 assert.equal(a.ActorSM.GetCurrentStateName(),'FireWave');assert.equal(a.WavesFired,1);assert.equal(f.record.spawns.length,1);
 assert.equal(a.ActorSM.FireWave.SpawnActorOp.callback,null,'onActorSpawned stays unbound: not recovered');
 f.tick();
 assert.deepEqual(f.send('report').entries['wave-scan-device'].actors[0].rows.map(x=>x[1]),['deploying','fire-wave']);
});
test('arc-sentry: install-all starts it and binds nothing; install-inferred adds the detection binding on Searching and the box collision',()=>{
 let f=fixture();f.send('install-all');let a=f.place('arc-sentry');f.tick();
 a.ActorSM.Deploying.DeployTimerOp.fire();f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'Searching');
 assert.deepEqual(f.record.loops,['Sentry']);
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,0);
 assert.equal(a.VisionOverlapBoxComponent.GetCollisionEnabled(),0,'its own begin-play turned it off');
 assert.deepEqual(f.send('report').entries['arc-sentry'].bindings,{});
 f=fixture();const reply=f.send('install-inferred');assert.deepEqual(reply.entries['arc-sentry'].bindings,['detection']);
 a=f.place('arc-sentry');f.tick();
 assert.equal(f.send('report').entries['arc-sentry'].bindings.detection.holder,'found and wrapped');
 a.ActorSM.Deploying.DeployTimerOp.fire();f.tick();
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,1);
 assert.equal(a.VisionOverlapBoxComponent.GetCollisionEnabled(),1);
 a.VisionOverlapTriggerComponent.OnBeginOverlap.Broadcast(f.dummy);
 assert.ok(f.record.played.some(x=>/DartFireAudioEvent/.test(x)),'the sentry\'s own handler played its dart sound');
 const b=f.send('report').entries['arc-sentry'].bindings.detection;
 assert.deepEqual([b.configured,b.bound,b['collision-on'],b.calls,b['no-delegate']],[1,1,1,1,0]);
 a.HealthComponent.OnHandleOutOfHealth.Broadcast();
 assert.equal(a.ActorSM.GetCurrentStateName(),'ShuttingDown');
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,0,'removed with the Searching state\'s own cleanup');
 assert.deepEqual(f.record.engineCaught,[]);
 f=fixture();f.send('install-inferred-arc-sentry');a=f.place('arc-sentry');f.tick();a.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,1,'the single-entry inferred word');
 f=fixture();f.send('install-arc-sentry');a=f.place('arc-sentry');f.tick();a.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,0,'the single-entry plain word');
});
test('patches-robot: its begin-play sign is its own DecalDMI; it starts in BotWindUp',()=>{
 const f=fixture();f.send('install-all');const a=f.place('patches-robot',{begin:false});f.tick(2);
 assert.equal(a.ActorSM.IsActive(),false);
 assert.equal(f.send('report').entries['patches-robot']['not-begun'],1);
 f.begin(a);f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'BotWindUp');
});
test('the single-entry word takes that entry alone',()=>{
 const f=fixture();const reply=f.send('install-dead-zone');
 assert.deepEqual(Object.keys(reply.entries),['dead-zone']);
 const d=f.place('dead-zone'),n=f.place('nano-sphere'),g=f.place('glare-burst');f.tick(3);
 assert.equal(d.DistortionFieldSM.IsActive(),true);assert.equal(n.SeekerSM.IsActive(),false);assert.equal(g.ActorSM.IsActive(),false);
 assert.deepEqual(fixture().send('install-no-such-item'),{installed:false,reason:'unknown word'});
});
test('install-all takes every DIRECT and SIBLING-IDIOM entry and no INFERRED one',()=>{
 const reply=fixture().send('install-all');
 assert.deepEqual(Object.keys(reply.entries).sort(),Object.keys(KEYS).filter(k=>KEYS[k].grade!=='INFERRED').sort());
 assert.equal(reply.word,'plain::','the former plain word\'s key, as the five kit runs reported it');
 const all=fixture().send('install-inferred');
 assert.deepEqual(Object.keys(all.entries).sort(),Object.keys(KEYS).sort());
});
test('install, and no word at all, take the entries proven in the game only, each with its run',()=>{
 assert.deepEqual(PROVEN,['dead-zone','nano-sphere','pathmaker-dome']);
 for(const word of ['install','',undefined]){
  const f=fixture();const reply=f.send(word);
  assert.equal(reply.installed,true,String(word));assert.equal(reply.word,'proven::',String(word));
  assert.deepEqual(Object.keys(reply.entries),PROVEN,String(word));
  assert.deepEqual(PROVEN.map(k=>reply.entries[k].proven),['asmar1','asmmom1','asmkit81']);
  for(const k of PROVEN)assert.deepEqual(reply.entries[k].bindings,[],k);
  const placed={};for(const key of Object.keys(KEYS))placed[key]=f.place(key);
  f.tick(3);
  for(const key of Object.keys(KEYS))assert.equal(placed[key][KEYS[key].field].IsActive(),PROVEN.includes(key),key+' under '+String(word));
  const r=f.send('report');
  assert.deepEqual(Object.keys(r.entries),PROVEN);
  assert.deepEqual(PROVEN.map(k=>[r.entries[k].proven,r.entries[k].started]),[['asmar1',1],['asmmom1',1],['asmkit81',1]]);
  assert.equal(f.context.scriptStageWord,undefined,'the word is taken once');
 }
 const g=fixture();g.send('install-all');
 assert.equal(g.send('report').entries['glare-burst'].proven,null,'an entry not proven says so');
});
test('the words stay apart: install-all is no entry key, a repeat is answered already-installed, another word replaces the install',()=>{
 const f=fixture();
 assert.equal(f.send('install').word,'proven::');
 assert.deepEqual(f.send('install'),{installed:true,'already-installed':true});
 assert.deepEqual(f.send(''),{installed:true,'already-installed':true},'no word is the plain word');
 assert.equal(f.send('install-all').word,'plain::');
 assert.equal(f.cleared(),1,'the proven install\'s look was stopped');
 assert.deepEqual(f.send('install-all'),{installed:true,'already-installed':true});
 const one=f.send('install-glare-burst');
 assert.equal(one.word,'one:glare-burst:');assert.deepEqual(Object.keys(one.entries),['glare-burst']);
 assert.equal(f.cleared(),2);
 const d=f.place('dead-zone'),g=f.place('glare-burst');f.tick(2);
 assert.equal(d.DistortionFieldSM.IsActive(),false,'the single-entry word replaced the install: no second install runs beside it');
 assert.equal(g.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.equal(f.send('install').word,'proven::');f.tick(2);
 assert.equal(d.DistortionFieldSM.GetCurrentStateName(),'Active');
 assert.deepEqual(g.ActorSM.entered,['ChargingUp'],'the drone started under the earlier word is not started again');
 for(const bad of ['install-proven','install-all-dead-zone','install-inferred-all','Install','install-'])assert.deepEqual(fixture().send(bad),{installed:false,reason:'unknown word'},bad);
});
// Second reader of the setup step: what the checks above missed.
test('two single-entry words, and a single-entry word with and without its inferred bindings, are different installs',()=>{
 const f=fixture();
 f.send('install-dead-zone');
 const g=f.send('install-glare-burst');
 assert.equal(g.installed,true);assert.equal(g['already-installed'],undefined,'another key is another install');
 const drone=f.place('glare-burst');f.tick(2);
 assert.equal(drone.ActorSM.GetCurrentStateName(),'ChargingUp');
 const plain=f.send('install-arc-sentry');
 assert.deepEqual(plain.entries['arc-sentry'].bindings,[]);
 const withBinding=f.send('install-inferred-arc-sentry');
 assert.equal(withBinding['already-installed'],undefined,'the inferred flag makes another install');
 assert.equal(withBinding.word,'one:arc-sentry:i');
 assert.deepEqual(withBinding.entries['arc-sentry'].bindings,['detection']);
});
test('in the setup, an install by the plain word does not block a later single-entry install, and a word another script left behind installs nothing',()=>{
 const f=fixture();
 assert.equal(f.send(undefined).word,'proven::');
 const one=f.send('install-glare-burst');
 assert.equal(one.word,'one:glare-burst:');assert.equal(one.entries['glare-burst'].proven,null);
 assert.equal(f.context.localActorMachines.wordKey,'one:glare-burst:','the single-entry install holds the global; the setup\'s is disposed');
 for(const left of ['start','start-a','load-a','state','collect','stop'])
  assert.deepEqual(fixture().send(left),{installed:false,reason:'unknown word'},left+' (a word left set by a probe that does not take it) is refused, not read as the plain word');
});
test('the cap of 40 counts the actors held now: the 41st field of a long range visit is still started',()=>{
 const f=fixture();f.send('install');
 for(let i=0;i<45;i++){
  const d=f.place('dead-zone');f.tick();
  assert.equal(d.DistortionFieldSM.GetCurrentStateName(),'Active','field '+(i+1));
  d.pendingKill=true;f.tick();
 }
 const r=f.send('report').entries['dead-zone'];
 assert.deepEqual([r.seen,r.started,r.gone],[45,45,45]);
 assert.equal(r.actors.length,6,'the report keeps the first six actors only');
});
test('nothing happens for other classes, for a machine already running, or before begin-play',()=>{
 const f=fixture();f.send('install-inferred');
 const refusing={IsActive:()=>false,activateStateMachine:()=>{throw new Error('must not be started');},GetCurrentStateName:()=>'None'};
 for(const B of [f.ASpectreOverlapActor,f.AAbilityProjectile,f.ASpectreStatefulActor]){const o=new B();Object.assign(o,{ActorSM:refusing,DistortionFieldSM:refusing,SeekerSM:refusing,ProjectileSM:refusing,begunPlay:true,OwningPlayerState:{},DecalDMI:{}});f.actors.push(o);}
 const early=f.place('dead-zone',{begin:false});
 const running=f.place('glare-burst');running.ActorSM.activateStateMachine('ChargingUp');
 const sentry=f.place('arc-sentry');sentry.ActorSM.activateStateMachine('Deploying');
 f.tick(3);
 assert.equal(early.DistortionFieldSM.IsActive(),false);
 assert.deepEqual(running.ActorSM.entered,['ChargingUp'],'not started again');
 sentry.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(sentry.VisionOverlapTriggerComponent.OnBeginOverlap.count,0,'a machine started elsewhere gets no binding here');
 const r=f.send('report');
 assert.deepEqual(r.errors,[]);
 assert.deepEqual([r.entries['glare-burst']['already-running'],r.entries['glare-burst'].started,r.entries['arc-sentry']['already-running']],[1,0,1]);
 assert.equal(r.entries['dead-zone']['not-begun'],1);
 for(const key of Object.keys(KEYS))assert.ok(r.entries[key].seen<=1,key+' saw only its own class');
 f.begin(early);f.tick();
 assert.equal(early.DistortionFieldSM.GetCurrentStateName(),'Active');
 // Now a sentry started here has the Searching step wrapped: one started elsewhere reaches the wrapper and is left as it is.
 const ours=f.place('arc-sentry');f.tick();
 const theirs=f.place('arc-sentry');theirs.ActorSM.activateStateMachine('Deploying');f.tick();
 ours.ActorSM.Deploying.DeployTimerOp.fire();theirs.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(ours.VisionOverlapTriggerComponent.OnBeginOverlap.count,1);
 assert.equal(theirs.VisionOverlapTriggerComponent.OnBeginOverlap.count,0);
 const b=f.send('report').entries['arc-sentry'].bindings.detection;
 assert.deepEqual([b.configured,b['configure-other'],b.bound],[1,1,1]);
});
test('an actor already pending kill is not started; an actor two entries match is the earlier entry\'s alone',()=>{
 const f=fixture({listPendingKill:true});f.send('install');
 const a=f.place('dead-zone',{begin:false});a.pendingKill=true;f.begin(a);f.tick(2);
 assert.equal(a.DistortionFieldSM.IsActive(),false);
 assert.equal(f.send('report').entries['dead-zone'].seen,0);
 const g=fixture({alias:['pathmaker-dome','dead-zone']});g.send('install');
 const d=g.place('dead-zone');g.tick(2);
 assert.deepEqual(d.DistortionFieldSM.entered,['Active']);
 const r=g.send('report');
 assert.deepEqual([r.entries['dead-zone'].seen,r.entries['pathmaker-dome'].seen,r.errors.length],[1,0,0]);
});
test('remove puts the wrapped step back; installing twice is harmless; a new word replaces the old install',()=>{
 const f=fixture();const proto=f.stateProto('arc-sentry','Searching');const original=proto.onEnterState;
 f.send('install-inferred');const a=f.place('arc-sentry');f.tick();
 assert.notEqual(proto.onEnterState,original);
 assert.deepEqual(f.send('install-inferred'),{installed:true,'already-installed':true});
 f.send('install');
 assert.equal(f.cleared(),1,'the first install\'s timer was cleared');
 assert.equal(proto.onEnterState,original,'the plain word has no binding, so nothing is wrapped');
 a.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,0);
 f.send('install-inferred');const b=f.place('arc-sentry');f.tick();
 b.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(b.VisionOverlapTriggerComponent.OnBeginOverlap.count,1,'one wrapper, not two');
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(proto.onEnterState,original);
 assert.equal(Object.prototype.hasOwnProperty.call(proto,'onEnterState'),true);
 assert.equal(f.ticking(),false);
 assert.equal(f.context.localActorMachines,null);
 assert.deepEqual(f.send('report'),{installed:false});
 const c=f.place('dead-zone');f.tick();assert.equal(c.DistortionFieldSM.IsActive(),false,'after removal a new actor is left alone');
 assert.equal(a.ActorSM.IsActive(),true,'a machine started earlier keeps running');
});
test('pause and resume',()=>{
 const f=fixture();f.send('install-inferred');
 assert.deepEqual(f.send('pause'),{installed:true,enabled:false});
 const a=f.place('arc-sentry');f.tick(3);
 assert.equal(a.ActorSM.IsActive(),false);
 assert.deepEqual(f.send('resume'),{installed:true,enabled:true});
 f.tick();assert.equal(a.ActorSM.GetCurrentStateName(),'Deploying');
 f.send('pause');a.ActorSM.Deploying.DeployTimerOp.fire();
 assert.equal(a.VisionOverlapTriggerComponent.OnBeginOverlap.count,0,'no binding while paused');
 assert.equal(f.send('report').entries['arc-sentry'].bindings.detection.paused,1);
});
test('errors are caught and counted: a start that throws, a handler that throws, a list that fails, a begun test that fails',()=>{
 const f=fixture();f.send('install-inferred');
 const t=f.place('dead-zone');t.DistortionFieldSM.activateStateMachine=()=>{throw new Error('refused');};
 const s=f.place('arc-sentry');
 assert.doesNotThrow(()=>f.tick(3));
 s.ActorSM.Deploying.DeployTimerOp.fire();
 s.SpawnedActorDataComponent.GetSourceItem=()=>null;
 assert.doesNotThrow(()=>s.VisionOverlapTriggerComponent.OnBeginOverlap.Broadcast(f.dummy));
 assert.deepEqual(f.record.engineCaught,[],'nothing reached the delegate');
 const r=f.send('report');
 assert.deepEqual([r.entries['dead-zone']['start-failed'],r.entries['arc-sentry'].started,r.entries['arc-sentry'].bindings.detection.calls],[1,1,1]);
 assert.equal(r.errors.length,2);assert.match(r.errors[0],/dead-zone start: Error: refused/);assert.match(r.errors[1],/arc-sentry detection: Error: Assertion failed/);
 const g=fixture({listThrows:true});g.send('install');assert.doesNotThrow(()=>g.tick());
 assert.match(g.send('report').errors[0],/list (overlap|projectile|stateful): Error: list failed/);
 const h=fixture({begunThrows:true});h.send('install');const d=h.place('dead-zone');assert.doesNotThrow(()=>h.tick());
 assert.equal(d.DistortionFieldSM.IsActive(),false);assert.match(h.send('report').errors[0],/dead-zone begun: Error: begun failed/);
 const n=fixture({noBegunTest:true});n.send('install');const e=n.place('dead-zone');n.tick(2);
 assert.equal(e.DistortionFieldSM.IsActive(),false,'no begun test, no start');assert.equal(n.send('report').entries['dead-zone']['no-begun-test'],1);
});
test('a class that is not there is reported missing and nothing else happens',()=>{
 const f=fixture({missing:'glare-burst'});const reply=f.send('install-all');
 assert.equal(reply.entries['glare-burst']['class'],'missing');
 f.tick(2);assert.deepEqual(f.send('report').errors,[]);
});
test('outside its range entry nothing is started; refuses outside the standalone range; Aux without a world; unknown words',()=>{
 const f=fixture({otherController:true});f.send('install');const a=f.place('dead-zone');f.tick();
 assert.equal(a.DistortionFieldSM.IsActive(),false);
 assert.equal(f.ticking(),false,'the look stops itself');
 assert.throws(()=>fixture({netMode:1}).send('install'),/standalone range/);
 assert.equal(fixture({noWorld:true}).send('install'),'Aux');
 assert.deepEqual(fixture().send('arm'),{installed:false,reason:'unknown word'});
 assert.deepEqual(fixture().send('report'),{installed:false});
 assert.deepEqual(fixture().send('remove'),{removed:false});
});
// ---- second reader's checks
test('a list that cannot be read on one look calls nothing gone and starts nothing twice',()=>{
 const o={};const f=fixture(o);f.send('install');const a=f.place('dead-zone');f.tick();
 o.listThrows=true;f.tick(3);o.listThrows=false;f.tick(2);
 const r=f.send('report').entries['dead-zone'];
 assert.deepEqual([r.seen,r.started,r.gone,r['already-running']],[1,1,0,0]);
 assert.deepEqual(r.actors[0].rows.map(x=>x[1]),['active'],'no false gone row');
 assert.deepEqual(a.DistortionFieldSM.entered,['Active']);
 assert.match(f.send('report').errors.join(' '),/list (overlap|projectile|stateful): Error: list failed/);
});
test('a machine started here that has ended is not started again by a later install, after remove or under another word',()=>{
 const f=fixture();f.send('install-all');const s=f.place('arc-sentry');f.tick();
 s.ActorSM.Deploying.DeployTimerOp.fire();s.HealthComponent.OnHandleOutOfHealth.Broadcast();
 s.ActorSM.ShuttingDown.ShuttingDownTimer.fire();
 assert.equal(s.ActorSM.IsActive(),false,'the sentry\'s own Destroyed state exits its machine (36770)');
 f.tick();
 assert.equal(f.send('report').entries['arc-sentry']['machine-ended'],1);
 f.send('remove');f.send('install-all');f.tick(3);
 assert.equal(s.ActorSM.IsActive(),false,'not started a second time after remove');
 let r=f.send('report').entries['arc-sentry'];
 assert.deepEqual([r.seen,r.started,r['earlier-install']],[1,0,1]);
 f.send('install-arc-sentry');f.tick(2);
 assert.equal(s.ActorSM.IsActive(),false,'nor under another word');
 assert.deepEqual(s.ActorSM.entered,['Deploying','Searching','ShuttingDown','Destroyed']);
 const t=f.place('arc-sentry');f.tick();
 assert.equal(t.ActorSM.GetCurrentStateName(),'Deploying','a new sentry is still started');
});
test('the stated begin-play sign is the one used: the robot\'s own DecalDMI, not only the engine flag',()=>{
 const f=fixture();f.send('install-all');const a=f.place('patches-robot',{begin:false});
 a.begunPlay=true;f.tick(2);
 assert.equal(a.ActorSM.IsActive(),false,'engine flag set but DecalDMI not yet written');
 a.ReceiveBeginPlay();f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'BotWindUp');
 const g=fixture();g.send('install-inferred');const v=g.place('wave-scan-device',{begin:false});v.begunPlay=true;g.tick(2);
 assert.equal(v.ActorSM.IsActive(),false,'the device waits for its own OwningPlayerState (36235)');
});
test('the inferred binding: a delegate that is not multicast is not bound and the box stays off; a failing bind never reaches the game\'s own step',()=>{
 let f=fixture();f.send('install-inferred');let s=f.place('arc-sentry');f.tick();
 s.VisionOverlapTriggerComponent.OnBeginOverlap={Add(){throw new Error('must not be bound');}};
 s.ActorSM.Deploying.DeployTimerOp.fire();
 let b=f.send('report').entries['arc-sentry'].bindings.detection;
 assert.deepEqual([b.configured,b.bound,b['no-delegate'],b['collision-on']],[1,0,1,0]);
 assert.equal(s.VisionOverlapBoxComponent.GetCollisionEnabled(),0);
 f=fixture();f.send('install-inferred');s=f.place('arc-sentry');f.tick();
 const d=new f.TMulticastDelegate();d.Add=()=>{throw new Error('add refused');};
 s.VisionOverlapTriggerComponent.OnBeginOverlap=d;
 assert.doesNotThrow(()=>s.ActorSM.Deploying.DeployTimerOp.fire());
 assert.equal(s.ActorSM.GetCurrentStateName(),'Searching');
 assert.deepEqual(f.record.loops,['Sentry'],'the state\'s own operations still started');
 assert.match(f.send('report').errors.join(' '),/arc-sentry bind: Error: add refused/);
 b=f.send('report').entries['arc-sentry'].bindings.detection;
 assert.deepEqual([b.bound,b['collision-on']],[0,0]);
});
test('the look made at install time also keeps to the range entry it was installed in',()=>{
 const f=fixture({otherController:true});const a=f.place('dead-zone');
 assert.equal(f.send('install').installed,true);
 assert.equal(a.DistortionFieldSM.IsActive(),false,'an actor already there is not started when another controller is in play');
 assert.equal(f.send('report').looks,0);
});
test('a start that fails is not tried again on later looks',()=>{
 const f=fixture();f.send('install');const t=f.place('dead-zone');let calls=0;
 t.DistortionFieldSM.activateStateMachine=()=>{calls++;throw new Error('refused');};
 f.tick(5);
 assert.equal(calls,1);
 assert.equal(f.send('report').entries['dead-zone']['start-failed'],1);
});
test('the candidate\'s table agrees with the classes, fields and first states tested here',()=>{
 const rows=[...source.matchAll(/\{key:'([a-z-]+)',grade:'([A-Z-]+)',cls:'([^']+)',base:'[a-z]+',field:'([A-Za-z]+)',first:'([A-Za-z]+)',begun:'[A-Za-z]*',proven:'([a-z0-9]*)'/g)];
 assert.equal(rows.length,Object.keys(KEYS).length);
 for(const [,key,grade,cls,field,first,proven] of rows){
  const k=KEYS[key];assert.ok(k,key);
  assert.deepEqual([grade,cls.split('|').join(''),field,first,proven],[k.grade,k.cls,k.field,k.first,k.proven||''],key);
 }
});
test('the setup step is the candidate from its first code line on, and with no word it installs the proven entries',()=>{
 // Compared with the candidate file itself (not a scratch copy named by ACTOR_MACHINES_CANDIDATE), so that a break
 // made in a copy is judged by the other tests only.
 const step=fs.readFileSync(process.env.ACTOR_MACHINES_STEP||path.join(root,'mod/restore-local-actor-state-machines.js'),'utf8');
 const real=fs.readFileSync(path.join(root,'mod/candidate/actor-state-machines.js'),'utf8');
 const code=t=>t.slice(t.indexOf('(function(){'));
 assert.ok(step.indexOf('(function(){')>0,'the step has a header of its own');
 assert.equal(code(step),code(real));
 const f=fixture();
 const reply=f.send(undefined,step);
 assert.equal(reply.installed,true);assert.equal(reply.word,'proven::');
 assert.deepEqual(Object.keys(reply.entries),PROVEN);
 assert.ok(JSON.stringify(reply).includes('"installed":true'),'the setup list\'s success condition');
 // What the leave handler does with it (mod/restore-local-navigation.js once the patch is applied): dispose and clear.
 const d=f.place('dead-zone');f.tick();
 f.context.localActorMachines.dispose();f.context.localActorMachines=null;
 assert.equal(f.ticking(),false,'the look is stopped');
 assert.equal(d.DistortionFieldSM.IsActive(),true,'a machine started keeps running, as its own states decide');
 assert.deepEqual(f.send('report'),{installed:false});
});
test('the adapter text uses no forbidden local names, and every result label is lower-case or hyphenated',()=>{
 const code=source.slice(source.indexOf('(function(){'));
 for(const bad of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b(const|let|var)\\s+'+bad+'\\b|[,(]\\s*'+bad+'\\s*(=>|[,)])').test(code),bad);
 assert.ok(!/\.size\b|\.listeners\b/.test(code));
 const f=fixture();f.send('install-inferred');for(const key of Object.keys(KEYS))f.place(key);f.tick(2);
 const labels=[];const walk=(o,inEntries)=>{if(Array.isArray(o)){o.forEach(x=>walk(x,false));return;}if(o&&typeof o==='object')for(const k of Object.keys(o)){if(!inEntries)labels.push(k);walk(o[k],k==='entries'||k==='bindings');}};
 walk(f.send('report'),false);
 for(const k of labels)assert.match(k,/^[a-z0-9-]+$/,k);
});
}
module.exports={fixture,KEYS};
