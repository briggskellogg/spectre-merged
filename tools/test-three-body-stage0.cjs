'use strict';
// Offline check of the three stage 0 probes (three bodies, the reading run) against a small
// stand-in for the game: mod/probe/three-body-facts.js, three-body-look.js, three-body-keys.js.
// It shows that each file parses, fits the bridge's script size, answers 'Aux' outside the game
// realm, returns its named fields, keeps its replies bounded, turns a missing member into an
// 'ERROR: ...' text instead of a throw, calls no mutator of the stand-in (every Set..., Create...,
// Update..., TryPossess... function and every property setter of the stand-in is counted), and,
// for the keys probe, that the cases press what they say, tell the outcomes apart and put the
// stand-in back.
// The last two tests take the stage list out of tools/pending/three-body/stage0/run-stage0.cmd, play it
// against the stand-in (the picture probe mod/probe/screen-shot.js runs as it is, its console command
// counted), write the replies as the runner would, and run tools/read-three-body-stage0.py over them:
// a clean session must read without one ERROR, and each condition of the terms must turn into one.
// It cannot say whether the members the probes read exist in the running game, what the game
// answers, or how the original reacts to the presses: that is what the session is for.
// Run: node --test tools/test-three-body-stage0.cjs
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const FILES=['three-body-facts','three-body-look','three-body-keys'];
const source={};
for(const name of FILES)source[name]=fs.readFileSync(path.join(root,'mod/probe',name+'.js'),'utf8');
source['screen-shot']=fs.readFileSync(path.join(root,'mod/probe/screen-shot.js'),'utf8');
// What the runner's script stage puts in front of a file (tools/run-hands-off-session.ps1 345).
const prefix=word=>"if(typeof GWorld!=='undefined'){global.scriptStageWord='"+word+"';global.scriptStageTag='threebody0';global.scriptStageLogs=String.fromCharCode(67,58,47,108,111,103,115);}\n";

function fixture(options={}){
 let clock=7000000,nextTimer=1,serial=2147480000;
 const timers=new Map(),calls={mutations:[],inputs:[],pictures:[]};
 const mutate=name=>function(){calls.mutations.push(name);return null;};
 // A reflected member: its getter prints as '[native code]', as the engine's own getters do (a Proxy of a
 // function prints that way in Node and keeps the caller's 'this').
 const accessor=(proto,key,get)=>Object.defineProperty(proto,key,{get:new Proxy(get,{}),set(){calls.mutations.push('set '+key);},enumerable:true,configurable:true});
 // A getter written in the game's script: 'members' and 'slots' must count it and never run it.
 const scriptGetter=(proto,key,get)=>Object.defineProperty(proto,key,{get(){calls.mutations.push('script getter ran: '+key);return get.call(this);},enumerable:true,configurable:true});
 class Thing{
  constructor(kind){this.kind=kind;this.id=serial--;}
  toString(){return '['+this.kind+'_'+this.id+' - <<x>>]';}
  GetClass(){return {toString:()=>'['+this.kind+' - <<class>>]'};}
 }
 const colour=(r,g,b)=>({R:r,G:g,B:b,A:1});
 const parameter=(name,value)=>({ParameterInfo:{Name:name},ParameterValue:value});
 // Materials: a base, an instance over it, and a run-time instance over that.
 class Material extends Thing{
  constructor(kind,parent,values){super(kind);this.assetPath='/Game/Puck/'+kind;
   if(parent!==undefined){this.Parent=parent;this.ScalarParameterValues=(values&&values.scalars)||[];
    this.VectorParameterValues=(values&&values.vectors)||[];this.TextureParameterValues=(values&&values.textures)||[];}}
  GetBaseMaterial(){let m=this;while(m.Parent)m=m.Parent;return m;}
  SetVectorParameterValue(){calls.mutations.push('SetVectorParameterValue');}
 }
 const baseMaterial=new Material('M_Puck_Base',undefined);
 const bodyOne=new Material('MI_DualityPuck_Body',baseMaterial,{scalars:[parameter('Glow',2.5)],vectors:[parameter('PaintColor',colour(0.1,0.4,1))],
  textures:[parameter('Masks',{toString:()=>'[T_DualityPuck_FXMasks]'})]});
 const bodyTwo=new Material('MI_DualityPuck_Body_2',baseMaterial,{vectors:[parameter('TrimColor',colour(0,0,0))]});
 const runtime=new Material('MaterialInstanceDynamic',bodyOne,{vectors:[parameter('TeamColor',colour(0,0.7,1))]});
 const puckMesh={toString:()=>'[SK_DualityPuck]',assetPath:'/Game/Puck/SK_DualityPuck'};
 class MeshPart extends Thing{
  constructor(kind,asset,materials,stat){super(kind);if(stat)this.StaticMesh=asset;else this.SkeletalMesh=asset;this.materials=materials;}
  GetNumMaterials(){return this.materials.length;} GetMaterial(i){return this.materials[i];}
  GetMaterialSlotNames(){return this.materials.map((m,i)=>'Slot'+i);} IsVisible(){return true;}
  SetMaterial(){calls.mutations.push('SetMaterial');} CreateDynamicMaterialInstance(){calls.mutations.push('CreateDynamicMaterialInstance');}
 }
 class Effect extends Thing{
  constructor(kind,asset,tint){super(kind);this.asset={toString:()=>'['+asset+']',assetPath:'/Game/Puck/'+asset,
   ExposedParameters:options.listParameters?{SortedParameterOffsets:[{Name:'Color'},{Name:'DepthTestWeight'}]}:undefined};this.tint=tint;}
  GetAsset(){return this.asset;} IsActive(){return true;} IsVisible(){return true;}
  GetVariableLinearColor(name){if(name!=='Color')throw Error('unknown parameter');return this.tint;}
  SetColorParameter(){calls.mutations.push('SetColorParameter');} SetFloatParameter(){calls.mutations.push('SetFloatParameter');}
 }
 const MESH={},EFFECT={};
 class Actor extends Thing{
  constructor(kind,meshes,effects){super(kind);this.meshes=meshes||[];this.effects=effects||[];this.team=1;}
  K2_GetComponentsByClass(c){return c===MESH?this.meshes:(c===EFFECT?this.effects:[]);}
  getTeam(){return this.team;} GetInstigator(){return {getTeam:()=>1};}
 }
 class Machine{constructor(read){this.read=read;} IsActive(){return this.read().active;} GetCurrentStateName(){return this.read().name;}}
 class Item extends Actor{
  constructor(kind,slot,action,meshes,effects){super(kind,meshes,effects);this.slot=slot;this.action=action;this.ability=null;}
  GetSlot(){return this.slot;} GetPrimaryAbilityInstance(){return this.ability;}
 }
 class AvatarState extends Thing{
  constructor(n){super('BP_SpectreAvatarState_C');this.n=n;this.pawn=null;this.items=[];}
  getPawn(){return this.pawn;} getAvatarId(){return 10+this.n;} IsAvatarStateActive(){return sim.control===this.n&&this.owner===player;}
  getHealth(){return 100;} GetAllInventoryItems(){return {OutItems:this.items};}
 }
 class Pawn extends Actor{
  constructor(kind,state,owner){super(kind,[new MeshPart('Mesh1P',{toString:()=>'[SK_Arms]',assetPath:'/Game/Arms'},[baseMaterial])],[]);
   this.AvatarState=state;state.pawn=this;this.owner=owner;this.bHidden=false;this.hand=null;this.swap=null;}
  GetPrimaryEquippedItem(){return this.hand;} IsAlive(){return true;} GetOwningPlayerState(){return this.owner;}
  K2_GetActorLocation(){return {X:100.4,Y:-20.2,Z:90};} GetControlRotation(){if(options.viewThrows)throw Error('no view');return {Pitch:0,Yaw:sim.yaw};}
  GetADSFrac(){return sim.ads;} GetItemEquipInputName(item){return item.action;}
  GetController(){return this.owner===player?(bodies[sim.control]===this?pc:null):(this.AvatarState.n===0?botController:null);}
  GetSpectreAbilitySystemComponent(){return {ActivatableAbilities:{Items:[{ReplicatedInstances:this.swap?[this.swap]:[]}]}};}
  SetActorLocation(){calls.mutations.push('SetActorLocation');}
 }
 class PlayerState extends Thing{
  constructor(kind,bot){super(kind);this.states=[];this.bIsABot=bot;this.redeploy=null;}
  GetAvatarStates(){return this.states;} getValidAvatarStates(){return this.states;} NumAvatarStatesAlive(){return this.states.length;}
  GetPrimaryAvatarStateHandle(){return {AvatarHandle:10};} GetPrimaryAvatarState(){return this.states[0];}
  GetActiveAvatar(){return this.states[this===player?sim.control:0];}
  GetNextUncontrolledAvatar(){const other=this.states[this===player?1-sim.control:1];return other?other.pawn:null;}
  GetTeamNum(){return 1;} GetActiveRedeployActor(){return this.redeploy;} IsRedeployInProgress(){return false;}
  getPlayerLoadoutState(){return {AvatarPrimaryWeapons:this.states.map(()=>1),AvatarSecondaryWeapons:this.states.map(()=>1),AvatarArmor:this.states.map(()=>50)};}
  UpdateNextAvatarState(){calls.mutations.push('UpdateNextAvatarState');} TryPossessOtherPawn(){calls.mutations.push('TryPossessOtherPawn');}
  SetActiveRedeployActor(){calls.mutations.push('SetActiveRedeployActor');}
 }
 accessor(PlayerState.prototype,'AvatarStates',function(){return this.states;});
 accessor(PlayerState.prototype,'InitialLoadoutState',function(){return {AvatarPrimaryWeapons:[1,1],AvatarSecondaryWeapons:[1,1],AvatarArmor:[50,50]};});
 // Planted, to be found: a plain-named member holding the next body's avatar state, a rewritten-looking
 // one holding it inside a struct, and one that throws when read.
 accessor(PlayerState.prototype,'NextAvatarStateCache',function(){return this.states&&this.states[1-sim.control];});
 scriptGetter(PlayerState.prototype,'scriptGetterForTheTest',function(){return this.states&&this.states[1-sim.control];});
 scriptGetter(PlayerState.prototype,'NextAvatarScriptGetterForTheTest',function(){return this.states&&this.states[1-sim.control];});
 class Holder{}
 accessor(Holder.prototype,'Inner',function(){return player.states[1-sim.control];});
 const holder=new Holder();
 accessor(PlayerState.prototype,'^AAheldStructForTheTest00',function(){return holder;});
 accessor(PlayerState.prototype,'BrokenMember',function(){throw Error('cannot read');});
 // Planted for the id search: the next body's avatar id as a number, and inside a struct with plain data fields.
 accessor(PlayerState.prototype,'NextAvatarIdForTheTest',function(){return this===player?10+(1-sim.control):-1;});
 accessor(PlayerState.prototype,'NextHandleForTheTest',function(){return {AvatarHandle:this===player?10+(1-sim.control):-1};});
 // The item on its way to the hand, as the original's Equipping state reads it (bundle 16102).
 accessor(Pawn.prototype,'PendingPrimaryItem',function(){return bodies[sim.control]===this?sim.pending:null;});
 const botController={toString:()=>'[BP_ShootingRangeBotController_C_1 - <<x>>]'};

 const sim={control:0,yaw:90,ads:0,pending:null,handAt:0,aimAt:0,active:false,state:'',swap:{active:false,from:0,flipAt:0,endAt:0,flipped:true},down:new Set(),buffered:false};
 const player=new PlayerState('BP_SpectrePlayerState_C',false),dummyState=new PlayerState('BP_SpectrePlayerState_C',true);
 const bodies=[],bases=[],pucks=[],others=[];
 for(let i=0;i<2;i++){
  const state=new AvatarState(i);state.owner=player;player.states.push(state);
  const pawn=new Pawn('BP_Spectre_Pawn_FT_C',state,player);
  const base=new Item('BP_Pistol_SemiAuto_C',2,'SecondaryWeapon',[],[]);
  const puck=new Item('BP_RedeployThrow_Equipment_C',32,'DualityEquipment',
   [new MeshPart('ItemMesh',puckMesh,[runtime,bodyTwo])],[new Effect('NiagaraSystem','NS_Puck_Idle',colour(0,0.7,1))]);
  puck.ability={toString:()=>'[GA_RedeployThrow_C_1]',ProjectileMesh:puckMesh,
   ThrowSM:new Machine(()=>({active:sim.active&&sim.control===i,name:sim.active&&sim.control===i?sim.state:''}))};
  Object.defineProperty(puck.ability,'bIsActive',{get:()=>sim.active&&sim.control===i});
  pawn.swap={toString:()=>'[GA_Swap_C_'+i+']',SwapSM:new Machine(()=>({active:sim.swap.active&&sim.swap.from===i,name:sim.swap.active?(sim.swap.name||'StartTransfer'):''}))};
  pawn.hand=base;state.items=[base,puck];
  bodies.push(pawn);bases.push(base);pucks.push(puck);others.push(new Item('BP_Rifle_Auto_C',1,'PrimaryWeapon',[],[]));
 }
 for(let i=0;i<2;i++){const state=new AvatarState(i);state.owner=dummyState;dummyState.states.push(state);const p=new Pawn('BP_Spectre_Bot_ShootingRange_Dummy_C',state,dummyState);if(i===1)p.bHidden=true;}
 const projectile=new Actor('GAP_RedeployThrowProjectile_C',[new MeshPart('Mesh',puckMesh,[bodyOne,bodyTwo])],[new Effect('Projectile Trail','NS_Puck_Trail',colour(0.2,0.6,1))]);
 projectile.NiagaraTrail=projectile.effects[0];projectile.bShowProjectileTrail=true;
 const disc=new Actor('AC_DualityRedeployDisc_C',[new MeshPart('PuckStaticMesh',{toString:()=>'[SM_Puck]',assetPath:'/Game/Puck/SM_Puck'},[bodyOne],true)],
  [new Effect('DiscParticleSystem','NS_Disc',colour(0,0.7,1)),new Effect('ColumnParticleSystem','NS_Column',colour(0,0.7,1))]);
 disc.isDisc=true;disc.PawnToRedeploy=bodies[1];disc.RedeployDiscStateMachine=new Machine(()=>({active:true,name:'Deploy'}));

 // cancelOther: the cancel leaves another item in hand than the one held before (the base item's own action brings it back).
 const putAway=()=>{bodies[sim.control].hand=options.cancelOther?others[sim.control]:bases[sim.control];sim.active=false;sim.state='';sim.pending=null;};
 const startSwap=()=>{if(sim.swap.active)return;putAway();sim.swap={active:true,from:sim.control,flipAt:clock+500,endAt:clock+900,flipped:false};};
 const allow=()=>options.swapWhilePuck==='always'||(options.swapWhilePuck==='before-aim'&&sim.state==='Equipping');
 const input=(controller,action,event)=>{
  calls.inputs.push([clock,action,event]);
  if(event===1&&options.releaseThrows===action)throw Error('release refused');
  if(event===1){sim.down.delete(action);return;}
  sim.down.add(action);
  const pawn=bodies[sim.control],inHand=pawn.hand===pucks[sim.control];
  if(action==='DualityEquipment'){
   if(options.noPuck)return;
   if(!inHand&&!sim.pending){sim.pending=pucks[sim.control];sim.handAt=clock+100;if(!options.lateMachine&&!options.noEquipTick){sim.active=true;sim.state='Equipping';}}
   else if(inHand&&options.secondPressPutsAway)putAway();
  }else if(action==='UseDualitySwap'){
   // queueWhilePuck: the swap goes into a queued state for 600 ms and moves no body (the original's cooldown queue).
   if(sim.active&&!allow()){if(options.bufferReplay)sim.buffered=true;if(options.queueWhilePuck&&!sim.swap.active)sim.swap={active:true,from:sim.control,flipAt:0,endAt:clock+600,flipped:true,name:'SwapCooldownQueued'};}else startSwap();
  }else if(action==='AbilityCancel'){
   if(inHand&&!options.stuck){putAway();if(sim.buffered){sim.buffered=false;startSwap();}}
   // cancelAims: the cancel's key (the right mouse button) raises the sight as well.
   if(options.cancelAims)sim.ads=1;
  }else if(action==='AltFire'){
   if(!options.aimStuck)sim.ads=sim.ads>0.5?0:1;
  }else if(action==='SecondaryWeapon'){
   if(pawn.hand!==pucks[sim.control])pawn.hand=bases[sim.control];
  }
 };
 const advance=()=>{
  // lateMachine: the old guess (the machine starts with the puck in hand and aims 300 ms later). noEquipTick: no tick shows Equipping.
  if(sim.pending&&clock>=sim.handAt){bodies[sim.control].hand=sim.pending;sim.pending=null;sim.active=true;sim.state=options.lateMachine?'Equipping':'Targeting';sim.aimAt=clock+300;}
  if(sim.active&&sim.state==='Equipping'&&!sim.pending&&options.lateMachine&&clock>=sim.aimAt)sim.state='Targeting';
  if(sim.swap.active&&!sim.swap.hold){
   if(!sim.swap.flipped&&clock>=sim.swap.flipAt){sim.control=1-sim.control;sim.swap.flipped=true;}
   if(clock>=sim.swap.endAt)sim.swap.active=false;
  }
 };
 const pc={toString:()=>'[BP_SpectreShootingRangeController_C_1 - <<x>>]',PlayerState:player,K2_GetPawn:()=>bodies[sim.control],IsInputKeyDown:()=>!!options.keyDown};
 const mode={toString:()=>'[BP_ShootingRangeGameMode_C_1 - <<x>>]',GetClass:()=>({toString:()=>'[BP_ShootingRangeGameMode_C]'}),
  MaxAvatarsPerPlayer:2,InitialAvatarsPerPlayer:2,bCanRecycleExistingAvatars:false,OptionsString:'?listen',MaxPlayersPerTeam:3};
 const state={toString:()=>'[BP_ShootingRangeGameState_C_1 - <<x>>]',GetMaxAvatarsPerPlayer:()=>2,PlayerArray:[player,dummyState]};
 const playerStore={owner:player,avatarStates:new Map([[10,{}],[11,{}]]),activeAvatar:{avatarId:10},primaryAvatar:{avatarId:10}};
 const sandbox={GWorld:{},LocalRangeController:pc,Object,Array,Map,Set,JSON,Math,String,Number,Error,
  Date:{now:()=>clock},
  setInterval:(fn,ms)=>{const id=nextTimer++;timers.set(id,fn);return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetGameMode:()=>mode,GetGameState:()=>state,GetCurrentLevelName:()=>'ShootingRange_P',GetPlayerController:()=>pc,
   GetAllActorsOfClass:()=>({OutActors:bodies.concat(dummyState.states.map(s=>s.pawn))})},
  LibScript:{GetGameStateIfExists:()=>state,GetAbilityTeamColor:()=>colour(0,0.7,1)},
  LibSystem:{GetPathName:o=>o.assetPath||''},
  LibDuality:{GetRedeployDisc:ps=>ps.redeploy&&ps.redeploy.isDisc?ps.redeploy:null},
  LibSpectreGameplay:{IsPlayerActionHeld:(pawn,action)=>options.heldBlind?false:sim.down.has(action)},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':input},
  FKey:class{},ASpectrePlayerPawn:{},UMeshComponent:MESH,UNiagaraComponent:EFFECT,
  debug:{MobXStore:{players:new Map([[1,playerStore],[2,{owner:dummyState,avatarStates:new Map([[20,{}],[21,{}]]),activeAvatar:null,primaryAvatar:null}]]),avatars:new Map([[10,{}],[11,{}],[20,{}],[21,{}]])}},
  _IS_CLIENT:true,
  screenShots:{follow:true,take:label=>{calls.pictures.push(label);return true;}}};
 // The picture probe itself instead of its stand-in: its console command is counted, nothing else.
 if(options.realShots){delete sandbox.screenShots;sandbox.UKismetSystemLibrary={ExecuteConsoleCommand:(world,command)=>{calls.pictures.push(command);}};}
 sandbox.global=sandbox;
 if(options.strip)options.strip({sandbox,pc,player,bodies,mode,state});
 const context=vm.createContext(sandbox);
 const send=(name,word)=>{
  const reply=vm.runInContext(prefix(word)+source[name],context,{filename:name+'.js'});
  assert.equal(typeof reply,'string',name+' '+word+' must answer with text');
  assert.ok(reply.length<=44000,name+' '+word+' reply is '+reply.length+' characters');
  return JSON.parse(reply);
 };
 const run=(ms,step=4)=>{for(let t=0;t<ms;t+=step){clock+=step;advance();for(const fn of Array.from(timers.values()))fn();}};
 const tap=action=>{input(pc,action,0);input(pc,action,1);};
 return {send,run,sim,calls,player,dummyState,bodies,pucks,bases,projectile,disc,timers,sandbox,tap,clock:()=>clock};
}
const errorsIn=value=>{const found=[];(function walk(v,where){if(typeof v==='string'){if(v.indexOf('ERROR: ')===0)found.push(where+' = '+v);}
 else if(Array.isArray(v))v.forEach((x,i)=>walk(x,where+'['+i+']'));else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k],where+'.'+k);})(value,'');return found;};

test('each probe parses, fits the bridge, and stays out of a realm without the game',()=>{
 for(const name of FILES){
  new vm.Script(source[name],{filename:name+'.js'});
  const bytes=Buffer.byteLength(prefix('materials-12')+source[name],'utf8');
  assert.ok(bytes<65534,name+' is '+bytes+' bytes with the runner prefix');
  assert.equal(vm.runInNewContext(source[name],{}),'Aux');
 }
});

test('no probe holds a call that changes the game',()=>{
 for(const name of FILES){
  const code=source[name].split('\n').filter(line=>!/^\s*\/\//.test(line)).join('\n');
  for(const pattern of [/\.Set[A-Z]\w*\s*\(/,/CreateDynamicMaterialInstance/,/UpdateNextAvatarState\s*\(/,/TryPossessOtherPawn\s*\(/,/\.Add\s*\(/,/\.Broadcast\s*\(/,
   /\.Possess\s*\(/,/\.(Remove|Bind|Unbind|Activate|Deactivate|Execute|Try|Clear|Reset|Apply|Give|Grant|Cancel|End)[A-Z]\w*\s*\(/,/ForceViewRotation/,/ExecuteConsoleCommand/,/LOCALAPPDATA/,/Input\.ini/,/Server[A-Z]\w*\s*\(/,/Spawn\w*\s*\(/,/Destroy\w*\s*\(/])
   assert.equal(pattern.test(code),false,name+' holds '+pattern);
 }
 // The two reading probes send no input at all; only the keys probe knows the engine's test input.
 assert.equal(/UMTInputBlueprintFunctionLibrary/.test(source['three-body-facts']+source['three-body-look']),false);
 // The keys probe names actions, never keys to press: the only key names are the twelve it looks at for a hand on the controls.
 assert.deepEqual(source['three-body-keys'].match(/input\(pc,[^)]*\)/g).sort(),['input(pc,action,0)','input(pc,action,1)']);
});

test('facts: the named fields of a two-body range, twice, with nothing changed',()=>{
 const f=fixture();
 const a=f.send('three-body-facts','read');
 assert.deepEqual(errorsIn(a),[]);
 assert.equal(a.mode['max-avatars-per-player'],2);assert.equal(a.mode['initial-avatars-per-player'],2);
 assert.equal(a.mode['options-string'],'?listen');assert.match(a.mode['class-name'],/ShootingRangeGameMode/);
 assert.equal(a['game-state']['max-avatars-per-player'],2);assert.equal(a['game-state']['max-avatars-by-script-reader'],2);
 assert.equal(a.player['avatar-states'],2);assert.equal(a.player.bodies.length,2);
 assert.deepEqual(a.player.bodies.map(b=>[b.index,b['avatar-id'],b.primary,b['in-control'],b['is-next']]),[[0,10,true,true,false],[1,11,false,false,true]]);
 assert.equal(a.player['in-control-index'],0);
 assert.equal(a.player.next.same,true);assert.equal(a.player.next['body-index'],1);assert.equal(a.player.next.earlier,null);
 assert.equal(a.player.next['update-kind'],'function');
 assert.equal(a['others-count'],1);
 assert.deepEqual([a.others[0].bot,a.others[0]['avatar-states'],a.others[0].pawns,a.others[0]['live-pawns'],a.others[0]['hidden-pawns'],a.others[0]['world-pawns-owned']],[true,2,2,2,1,2]);
 // The same for the dummy as for the player: which body is primary, which is the active one, who controls it, the loadout arrays.
 assert.deepEqual([a.others[0]['primary-avatar-id'],a.others[0]['primary-index'],a.others[0]['active-index']],[10,0,0]);
 assert.deepEqual(a.others[0].bodies.map(b=>[b['avatar-id'],b.primary,b['is-active-state'],b.controller===null]),[[10,true,true,false],[11,false,false,true]]);
 assert.deepEqual(a.others[0].loadout.stored,{'primary-weapons':2,'secondary-weapons':2,armor:2});
 assert.deepEqual(a.others[0].loadout.built,{'primary-weapons':2,'secondary-weapons':2,armor:2});
 assert.deepEqual(a.player.bodies.map(b=>[b['is-active-state'],b['state-active'],b.controller===null]),[[true,true,false],[false,false,true]]);
 assert.equal(a.hud['store-kind'],'object');assert.equal(a.hud['local-active-avatar-id'],10);assert.equal(a.hud['local-primary-avatar-id'],10);
 assert.equal(a['world-pawns'].count,4);
 assert.deepEqual(a.loadout.stored,{'primary-weapons':2,'secondary-weapons':2,armor:2});
 assert.deepEqual(a.loadout.built,{'primary-weapons':2,'secondary-weapons':2,armor:2});
 assert.equal(a.hud['local-avatar-stores'],2);assert.equal(a.hud.players,2);assert.equal(a.hud['all-avatar-stores'],4);
 assert.deepEqual(a.colour['ability-team-colour'],{r:0,g:0.7,b:1,a:1});
 f.run(2000);
 const b=f.send('three-body-facts','read');
 assert.equal(b.player.next.earlier.same,true);assert.equal(b.player.next.earlier['ms-ago'],2000);assert.equal(b.player.next.earlier['in-control-same'],true);
 assert.deepEqual(f.calls.mutations,[]);assert.deepEqual(f.calls.inputs,[]);assert.equal(f.timers.size,0);
});

test('facts: members and slots find what is planted and call nothing',()=>{
 const f=fixture();
 const m=f.send('three-body-facts','members').members;
 assert.ok(m.names>20);assert.equal(m.rewritten,1);
 assert.deepEqual(m.needles,[{characters:10,'rewritten-by-the-engine':false},{characters:12,'rewritten-by-the-engine':false}]);
 // The two search words stand in the file whole: nothing is done to get around the engine's rewriting of names.
 assert.ok(source['three-body-facts'].includes("const needles=['NextAvatar','Uncontrolled'];"));
 assert.equal(/\]\.join\(''\)/.test(source['three-body-facts']),false);
 const keys=m.matches.map(x=>x.key+':'+x.kind).sort();
 assert.deepEqual(keys,['GetNextUncontrolledAvatar:function','NextAvatarIdForTheTest:accessor','NextAvatarScriptGetterForTheTest:accessor','NextAvatarStateCache:accessor','UpdateNextAvatarState:function']);
 // A getter written in script is named and counted, and not run; an engine getter is read once.
 const scripted=m.matches.find(x=>x.key==='NextAvatarScriptGetterForTheTest');
 assert.equal(scripted['engine-getter'],false);assert.equal(scripted.holds,'a getter written in script: not read');
 assert.equal(m.matches.find(x=>x.key==='NextAvatarStateCache')['engine-getter'],true);
 assert.equal(m['script-getters'],2);assert.ok(m['engine-getters']>5);
 assert.match(m.matches.find(x=>x.key==='NextAvatarStateCache').holds,/^object \[BP_SpectreAvatarState_C/);
 assert.equal(m.matches.find(x=>x.key==='NextAvatarStateCache')['has-setter'],true);
 const look=Object.fromEntries(m.lookups.map(x=>[x.label,x.kind]));
 assert.equal(look['update-next'],'function');assert.equal(look['next-state-field'],'absent');assert.equal(look['states-field'],'accessor');
 const s=f.send('three-body-facts','slots').slots;
 const found=s.matches.map(x=>x.path+'='+x.equals+(x.plain?' plain':' rewritten')+(x['has-setter']?' settable':''));
 assert.ok(found.includes('NextAvatarStateCache=next-avatar-state plain settable'),found.join(' | '));
 assert.ok(found.includes('^AAheldStructForTheTest00.Inner=next-avatar-state rewritten settable'),found.join(' | '));
 assert.ok(found.includes('AvatarStates[1]=next-avatar-state plain settable'),found.join(' | '));
 assert.equal(s['read-errors'],1);
 // The two getters written in script hold the next body too, yet are not run and so not found.
 assert.equal(s['script-getters-left-alone'],2);
 assert.equal(s.matches.some(x=>/criptGetterForTheTest/.test(x.path)),false);
 // The next body's avatar id as a number: on the player state and inside a struct it holds. Hints, listed apart.
 assert.equal(s['next-avatar-id'],11);
 const hints=s['id-matches'].map(x=>x.path+' '+x.inside);
 assert.ok(hints.includes('NextAvatarIdForTheTest player-state'),hints.join(' | '));
 assert.ok(hints.includes('NextHandleForTheTest.AvatarHandle held-object'),hints.join(' | '));
 assert.equal(s['id-matches-total'],s['id-matches'].length);
 assert.equal(s.matches.some(x=>/ForTheTest$/.test(x.path)&&x.equals==='next-avatar-id'),false);
 assert.deepEqual(f.calls.mutations,[]);
});

test('facts: with members missing every field is an error text and nothing throws',()=>{
 const f=fixture({strip:({sandbox,pc})=>{pc.PlayerState={toString:()=>'[BP_SpectrePlayerState_C_9 - <<x>>]'};sandbox.LibGameplay={GetPlayerController:()=>pc};sandbox.LibScript={};delete sandbox.debug;delete sandbox.ASpectrePlayerPawn;}});
 for(const word of ['read','members','slots','nonsense']){
  const r=f.send('three-body-facts',word);
  assert.equal(r.probe,'three-body-facts');
  if(word==='read'){
   assert.match(r.mode['max-avatars-per-player'],/^ERROR: /);assert.match(r['game-state']['max-avatars-per-player'],/^ERROR: /);
   assert.match(r.player['avatar-states'],/^ERROR: /);assert.match(r.player.next.first,/^ERROR: /);
   assert.match(r.loadout.stored.armor,/^ERROR: /);assert.match(r.hud['local-avatar-stores'],/^ERROR: /);assert.match(r['world-pawns'],/^ERROR: /);
   assert.ok(errorsIn(r).length>15);
  }
  if(word==='slots')assert.match(r.slots.error,/^ERROR: /);
  if(word==='nonsense')assert.match(r.error,/^ERROR: unknown word/);
 }
 // An engine object where a number was expected is named, not written out by its own serialiser.
 const odd=fixture({strip:({mode})=>{mode.MaxAvatarsPerPlayer={toString:()=>'[Odd_1 - <<x>>]',toJSON:()=>({huge:'x'.repeat(90000)})};}});
 assert.match(odd.send('three-body-facts','read').mode['max-avatars-per-player'],/^ERROR: an engine object where a value was expected: \[Odd_1/);
 const outside=fixture({strip:({sandbox})=>{sandbox.LibJavascript={GetNetMode:()=>1};}});
 assert.equal(outside.send('three-body-facts','read').refused,'original standalone range required');
});

test('look: the puck in hand, in flight and landed, each read once settled, with its materials',()=>{
 const f=fixture({listParameters:true});
 assert.match(f.send('three-body-look','collect').error,/not started/);
 const started=f.send('three-body-look','start');
 assert.equal(started.started,true);assert.equal(started.state.running,true);
 f.run(300);
 f.bodies[0].hand=f.pucks[0];f.run(900);
 f.bodies[0].hand=f.bases[0];f.player.redeploy=f.projectile;f.run(400);
 f.player.redeploy=f.disc;f.run(2000);
 f.player.redeploy=null;f.run(200);
 const c=f.send('three-body-look','collect').state;
 assert.equal(c.running,false);assert.equal(c.why,'all-read');
 for(const kind of ['hand','flight','disc']){assert.equal(c.subjects[kind].seen,true,kind);assert.equal(c.subjects[kind].settled,true,kind);}
 assert.deepEqual(c.pictures.map(p=>p[1]),['hand first','hand settled','flight first','flight settled','disc first','disc settled','disc late']);
 assert.deepEqual(f.calls.pictures,c.pictures.map(p=>'puck '+p[1]));
 assert.equal(c['trail-samples'].length,1);assert.deepEqual(c['trail-samples'][0].slice(1),[[0.2,0.6,1,1],1]);
 const hand=f.send('three-body-look','hand').subject;
 assert.deepEqual(errorsIn(hand),[]);
 assert.match(hand['class-name'],/RedeployThrow_Equipment/);assert.equal(hand.slot,32);
 assert.equal(hand.meshes.length,1);assert.equal(hand.meshes[0]['mesh-asset'],'/Game/Puck/SK_DualityPuck');assert.equal(hand.meshes[0]['slot-count'],2);
 assert.deepEqual(hand.meshes[0].slots,['/Game/Puck/MaterialInstanceDynamic','/Game/Puck/MI_DualityPuck_Body_2']);
 assert.equal(hand['slots-changed-since-first-sight'],false);
 assert.equal(hand.niagara[0].asset,'/Game/Puck/NS_Puck_Idle');assert.deepEqual(hand.niagara[0]['colour-parameter'],{r:0,g:0.7,b:1,a:1});
 assert.deepEqual(hand.niagara[0]['user-parameters'],{route:'asset-exposed-parameters',names:['Color','DepthTestWeight']});
 assert.equal(hand['ability-projectile-mesh'],'/Game/Puck/SK_DualityPuck');assert.equal(hand['pawn-meshes'].length,1);
 const flight=f.send('three-body-look','flight').subject;
 assert.deepEqual(errorsIn(flight),[]);
 assert.equal(flight['show-trail'],true);assert.equal(flight['is-client'],true);assert.deepEqual(flight['trail-colour'],{r:0.2,g:0.6,b:1,a:1});
 assert.deepEqual(flight['ability-team-colour'],{r:0,g:0.7,b:1,a:1});
 const disc=f.send('three-body-look','disc').subject;
 assert.deepEqual(errorsIn(disc),[]);
 assert.equal(disc.meshes[0]['mesh-kind'],'static');assert.equal(disc.niagara.length,2);assert.equal(disc['machine-state'],'Deploy');
 const page=f.send('three-body-look','materials-1');
 assert.equal(page.pages,1);
 const byPath=Object.fromEntries(page.materials.map(m=>[m.path,m]));
 assert.deepEqual(Object.keys(byPath).sort(),['/Game/Puck/MI_DualityPuck_Body','/Game/Puck/MI_DualityPuck_Body_2','/Game/Puck/M_Puck_Base','/Game/Puck/MaterialInstanceDynamic']);
 const top=byPath['/Game/Puck/MaterialInstanceDynamic'];
 assert.equal(top.parent,'/Game/Puck/MI_DualityPuck_Body');assert.equal(top['base-material'],'/Game/Puck/M_Puck_Base');
 assert.deepEqual(top.vectors,[['TeamColor',0,0.7,1,1]]);
 assert.deepEqual(byPath['/Game/Puck/MI_DualityPuck_Body'].scalars,[['Glow',2.5]]);
 assert.deepEqual(byPath['/Game/Puck/MI_DualityPuck_Body'].textures,[['Masks','[T_DualityPuck_FXMasks]']]);
 assert.equal(byPath['/Game/Puck/M_Puck_Base']['is-instance'],false);
 assert.equal(f.send('three-body-look','materials-2')['beyond-last-page'],true);
 assert.deepEqual(f.calls.mutations,[]);assert.deepEqual(f.calls.inputs,[]);assert.equal(f.timers.size,0);
});

test('look: a disc that stays 1.2 s still gets its settled reading and its late picture',()=>{
 const f=fixture();
 f.send('three-body-look','start');
 f.bodies[0].hand=f.pucks[0];f.run(700);
 f.bodies[0].hand=f.bases[0];f.player.redeploy=f.projectile;f.run(300);
 f.player.redeploy=f.disc;f.run(1200);
 f.player.redeploy=null;f.run(100);
 const c=f.send('three-body-look','collect').state;
 assert.equal(c.why,'all-read');assert.equal(c.subjects.disc.settled,true);
 assert.deepEqual(c.pictures.map(p=>p[1]).slice(-3),['disc first','disc settled','disc late']);
 assert.equal(f.timers.size,0);
});

test('look: bare actors give error texts, the watch ends by itself, stop leaves no timer',()=>{
 const f=fixture({strip:({sandbox})=>{delete sandbox.screenShots;}});
 f.send('three-body-look','start');
 const bare={toString:()=>'[Bare_1 - <<x>>]',GetSlot:()=>32};
 f.bodies[0].hand=bare;f.run(800);
 f.player.redeploy={toString:()=>'[BareProjectile_1 - <<x>>]'};f.run(300);
 const c=f.send('three-body-look','collect').state;
 assert.equal(c.subjects.hand.settled,true);assert.equal(c.subjects.flight.settled,true);assert.equal(c.subjects.disc.seen,false);
 assert.deepEqual(c.errors,[]);assert.deepEqual(c.pictures,[]);
 const hand=f.send('three-body-look','hand').subject;
 assert.match(hand.meshes,/^ERROR: /);assert.match(hand.niagara,/^ERROR: /);assert.match(hand['class-name'],/^ERROR: /);
 const flight=f.send('three-body-look','flight').subject;
 assert.match(flight['trail-colour'],/^ERROR: /);assert.match(flight['show-trail'],/^ERROR: /);
 assert.equal(f.send('three-body-look','disc').subject.seen,false);
 assert.equal(f.send('three-body-look','stop').state.running,false);assert.equal(f.timers.size,0);
 const capped=fixture();
 capped.send('three-body-look','start');capped.run(121000,100);
 assert.equal(capped.send('three-body-look','collect').state.why,'time-cap');assert.equal(capped.timers.size,0);
});

const keysRun=options=>{
 const f=fixture(options);
 const begun=f.send('three-body-keys','run');
 return {f,begun,done:()=>{f.run(70000);return f.send('three-body-keys','collect');}};
};
const byName=c=>Object.fromEntries(c.cases.map(x=>[x.name,x]));

test('keys: a second press that does nothing, a swap the puck blocks, no replay',()=>{
 const k=keysRun({});
 assert.equal(k.begun.run.started,true);assert.equal(k.begun.run.setup['swap-machines'],2);assert.equal(k.begun.run.setup['held-getter-kind'],'function');
 const c=k.done(),cases=byName(c);
 assert.equal(c.state.running,false);assert.equal(c.state.why,'finished');assert.deepEqual(c.state.errors,[]);assert.deepEqual(c.state.held,[]);
 assert.equal(c.state['base-now'],'as before');assert.equal(c.state.winding,null);assert.ok(c.state['ms-per-tick']>0);
 assert.equal(c.state['row-pages'],c['row-pages']);assert.ok(c.state['ms-running']<38000,'ms-running '+c.state['ms-running']);
 // The new fields: no failed release, no swap queued at the end or now, the item and the sight as at the start.
 assert.deepEqual(c.state['releases-failed'],[]);assert.equal(c.state['swap-queued-at-end'],false);assert.equal(c.state['swap-queued-now'],false);
 assert.deepEqual(c.setup.caps,{'soft-ms':38000,'hard-ms':80000,'restore-worst-ms':39200,'tick-slack-ms':2000,fits:true});assert.equal(c.setup['ads-at-start'],0);
 const a=cases['second-press'].findings;
 assert.equal(a['puck-in-hand-after-first-press'],true);assert.equal(a['aiming-seen'],true);
 assert.equal(a['second-press-put-the-puck-away'],false);assert.equal(a['throw-state-after-second-press'],'Targeting');
 // The state before the second press as well as after it (the design asks for both).
 assert.deepEqual([a['puck-ability-active-before-second-press'],a['throw-running-before-second-press'],a['throw-state-before-second-press']],[true,true,'Targeting']);
 assert.match(a['hand-before-second-press'],/RedeployThrow_Equipment/);assert.equal(a['puck-ability-active-after-second-press'],true);
 const first=cases['second-press'].presses.find(p=>p.name==='first'),second=cases['second-press'].presses.find(p=>p.name==='second');
 assert.equal(first.action,'puck');assert.ok(first['held-yes']>10&&first['held-yes']===first.ticks);assert.equal(first['yes-after-release'],0);
 assert.ok(second['hold-ms']===40&&second['held-yes']>3);
 const b=cases['swap-in-hand'].findings;
 assert.equal(b['pressed-before-aiming'],true);assert.equal(b['throw-state-at-swap-press'],'Equipping');assert.equal(b['swap-started'],false);assert.equal(b['swap-machine-active'],false);
 // The swap is pressed while the throw is in Equipping and the puck still on its way: in hand it would already be aiming.
 assert.equal(b['moment-at-swap-press'],'equipping-puck-pending');assert.equal(b['puck-in-hand-at-swap-press'],false);
 assert.equal(b['puck-pending-at-swap-press'],true);assert.equal(b['puck-ability-active-at-swap-press'],true);assert.equal(b['swap-pressed'],true);
 const d=cases['swap-in-aim'].findings;
 assert.equal(d['swap-during-aim-started'],false);assert.equal(d['cancel-put-the-puck-away'],true);assert.equal(d['swap-after-cancel-started'],false);
 for(const x of c.cases){assert.equal(x.ran,true);assert.equal(x.restore.base,'as before');assert.equal(x.restore['body-restored'],true);assert.equal(x.restore['puck-away'],true);
  assert.equal(x.restore['item-as-at-start'],true);assert.equal(x.restore['aim-back-pressed'],false);assert.equal(x.restore['aim-dropped'],null);assert.equal(x.error,null);}
 assert.deepEqual(cases['second-press'].restore.steps,['cancel']);assert.equal(cases['second-press'].restore['swap-after-put-away-started'],false);
 assert.deepEqual(cases['swap-in-aim'].restore.steps,[]);assert.match(cases['swap-in-aim'].restore['swap-after-put-away-started'],/^not applicable/);
 // Only the three original actions were pressed, every press was released, and the throw was never confirmed.
 const actions=new Set(k.f.calls.inputs.map(i=>i[1]));
 assert.deepEqual(Array.from(actions).sort(),['AbilityCancel','DualityEquipment','UseDualitySwap']);
 assert.equal(k.f.calls.inputs.filter(i=>i[2]===0).length,k.f.calls.inputs.filter(i=>i[2]===1).length);
 assert.equal(k.f.sim.down.size,0);assert.equal(k.f.sim.control,0);assert.equal(k.f.bodies[0].hand,k.f.bases[0]);
 assert.deepEqual(k.f.calls.mutations,[]);assert.equal(k.f.timers.size,0);
 const rows=k.f.send('three-body-keys','rows-1');
 assert.equal(rows.columns.length,rows.rows[0].length);assert.ok(rows.rows.length>10);assert.ok(rows.names.includes('Targeting'));
 assert.equal(k.f.send('three-body-keys','rows-9')['beyond-last-page'],true);
});

test('keys: the other outcomes are told apart, and the body is brought back',()=>{
 let c=keysRun({secondPressPutsAway:true}).done();
 assert.equal(byName(c)['second-press'].findings['second-press-put-the-puck-away'],true);
 assert.equal(byName(c)['second-press'].findings['throw-running-after-second-press'],false);
 let k=keysRun({swapWhilePuck:'before-aim'});c=k.done();
 assert.equal(byName(c)['swap-in-hand'].findings['swap-started'],true);assert.equal(byName(c)['swap-in-hand'].findings['swap-body-changed'],true);
 assert.deepEqual(byName(c)['swap-in-hand'].restore.steps,['swap-back']);assert.equal(byName(c)['swap-in-hand'].restore['body-restored'],true);
 assert.equal(byName(c)['swap-in-aim'].findings['swap-during-aim-started'],false);
 assert.equal(c.state.why,'finished');assert.equal(k.f.sim.control,0);
 k=keysRun({bufferReplay:true});c=k.done();
 assert.equal(byName(c)['swap-in-hand'].findings['swap-started'],false);
 assert.equal(byName(c)['swap-in-hand'].restore['swap-after-put-away-started'],true);
 assert.deepEqual(byName(c)['swap-in-hand'].restore.steps,['cancel','swap-back']);assert.equal(byName(c)['swap-in-hand'].restore.base,'as before');
 assert.equal(byName(c)['swap-in-aim'].findings['swap-during-aim-started'],false);
 assert.equal(byName(c)['swap-in-aim'].findings['swap-after-cancel-started'],true);
 assert.equal(byName(c)['swap-in-aim'].restore['body-restored'],true);assert.equal(k.f.sim.control,0);assert.equal(c.state.why,'finished');
 k=keysRun({heldBlind:true});c=k.done();
 assert.equal(byName(c)['second-press'].presses[0]['held-yes'],0);assert.ok(byName(c)['second-press'].presses[0].ticks>10);
});

test('keys: which moment the swap press caught is said, and a missed moment is not passed off as an answer',()=>{
 // The machine starts only with the puck in hand and aims later: the press comes in Equipping with the puck in hand.
 let c=keysRun({lateMachine:true}).done();
 let b=byName(c)['swap-in-hand'].findings;
 assert.equal(b['moment-at-swap-press'],'equipping-puck-in-hand');assert.equal(b['pressed-before-aiming'],true);assert.equal(c.state.why,'finished');
 // No tick ever shows Equipping: the press comes while aiming, and the finding says the moment was missed.
 c=keysRun({noEquipTick:true}).done();
 b=byName(c)['swap-in-hand'].findings;
 assert.equal(b['moment-at-swap-press'],'aiming');assert.equal(b['pressed-before-aiming'],false);assert.equal(b['swap-pressed'],true);
 assert.equal(byName(c)['swap-in-hand'].restore.base,'as before');
 // The puck never comes: no swap is pressed at all.
 const k=keysRun({noPuck:true});c=k.done();
 b=byName(c)['swap-in-hand'].findings;
 assert.equal(b['moment-at-swap-press'],'none');assert.equal(b['pressed-before-aiming'],false);assert.equal(b['swap-pressed'],false);
 assert.equal(k.f.calls.inputs.some(i=>i[1]==='UseDualitySwap'),false);assert.equal(k.f.sim.control,0);
 assert.equal(byName(c)['swap-in-aim'].findings['aiming-seen'],false);assert.equal(byName(c)['swap-in-aim'].findings['swap-pressed'],false);
 assert.equal(byName(c)['swap-in-aim'].findings['swap-during-aim-started'],undefined);
 for(const x of c.cases)assert.equal(x.restore.base,'as before');
});

test('keys: past the soft end (38 s) a case under way is cut short and put back; a puck that cannot be put away is reported',()=>{
 let k=keysRun({});
 k.f.run(1300);
 assert.equal(k.f.bodies[0].hand,k.f.pucks[0]);
 // The clock jumps: the first case is in its aim, 57 s after the start.
 k.f.run(56000,56000);
 let s=k.f.send('three-body-keys','state').state;
 assert.equal(s.running,true);assert.equal(s.winding,'time-cap');
 k.f.run(9000);
 let c=k.f.send('three-body-keys','collect'),cases=byName(c);
 assert.equal(c.state.running,false);assert.equal(c.state.why,'time-cap');assert.equal(c.state['base-now'],'as before');
 assert.equal(cases['second-press'].cut,'time-cap');assert.equal(cases['second-press'].restore.base,'as before');assert.deepEqual(cases['second-press'].restore.steps,['cancel']);
 assert.equal(cases['second-press']['left-behind'],null);
 assert.equal(cases['swap-in-hand'].ran,false);assert.equal(cases['swap-in-aim'].ran,false);
 assert.equal(k.f.bodies[0].hand,k.f.bases[0]);assert.equal(k.f.sim.control,0);assert.equal(k.f.sim.down.size,0);assert.equal(k.f.timers.size,0);
 assert.equal(k.f.calls.inputs.some(i=>i[1]==='UseDualitySwap'),false);
 // Between cases the soft end starts nothing new.
 k=keysRun({});k.f.run(400);k.f.run(56000,56000);
 c=k.f.send('three-body-keys','collect');
 assert.equal(c.state.why,'time-cap');assert.deepEqual(k.f.calls.inputs,[]);assert.equal(c.cases.every(x=>x.ran===false),true);
 // The cancel does not put the puck away: the run stops, says what is left, and starts no further case.
 k=keysRun({stuck:true});c=k.done();cases=byName(c);
 assert.equal(c.state.why,'could-not-restore');assert.equal(cases['second-press'].restore.base,'the puck is in hand');
 assert.equal(cases['second-press']['left-behind'],'the puck is in hand');assert.equal(c.state['base-now'],'the puck is in hand');
 assert.equal(cases['swap-in-hand'].ran,false);assert.equal(k.f.sim.down.size,0);assert.equal(k.f.timers.size,0);
});

test('keys: nothing is pressed with a hand on the controls or without the pieces',()=>{
 let k=keysRun({keyDown:true});
 let c=k.done();
 assert.equal(c.state.why,'player-active-before-start');assert.deepEqual(k.f.calls.inputs,[]);assert.equal(c.cases.every(x=>x.ran===false),true);
 k=keysRun({strip:({bodies})=>{bodies[0].AvatarState.items=[];}});
 assert.equal(k.begun.run.started,false);assert.match(k.begun.run.error,/^ERROR: the body in control has no item in the puck slot/);
 assert.deepEqual(k.f.calls.inputs,[]);assert.equal(k.f.timers.size,0);
 k=keysRun({strip:({sandbox})=>{sandbox.UMTInputBlueprintFunctionLibrary={};}});
 assert.match(k.begun.run.error,/^ERROR: engine test input unavailable/);
 k=keysRun({strip:({pc})=>{pc.K2_GetPawn=()=>({toString:()=>'[Bare_1 - <<x>>]'});}});
 assert.equal(k.begun.run.started,false);assert.match(k.begun.run.error,/^ERROR: /);
 const idle=fixture();
 assert.deepEqual(idle.send('three-body-keys','state').state,{made:false});
 // A stop in the middle releases what is held.
 k=keysRun({});k.f.run(520);
 assert.equal(k.f.sim.down.size,1);
 const stopped=k.f.send('three-body-keys','stop').state;
 assert.equal(stopped.why,'word');assert.equal(k.f.sim.down.size,0);assert.equal(k.f.timers.size,0);
 // The stop word puts nothing back, and says so: on the case, and in what the base reads now.
 assert.match(byName(k.f.send('three-body-keys','collect'))['second-press']['left-behind'],/^the run ended \(word\) inside this case/);
 assert.equal(typeof stopped['base-now'],'string');
});

test('keys: "as before" holds the sight and the item in hand; failed releases, queued swaps and an unreadable view are said',()=>{
 // The cancel's key raises the sight: one AltFire press lowers it, and the aim fraction is read again after it.
 let k=keysRun({cancelAims:true}),c=k.done(),cases=byName(c);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));
 assert.deepEqual(cases['second-press'].restore.steps,['cancel','aim-toggle-back']);
 assert.deepEqual([cases['second-press'].restore['aim-back-pressed'],cases['second-press'].restore['aim-dropped'],cases['second-press'].restore['ads-frac-after-aim-back']],[true,true,0]);
 assert.equal(cases['second-press'].restore.base,'as before');assert.equal(k.f.sim.ads,0);
 // A sight that stays up is not "as before": the run stops there.
 k=keysRun({cancelAims:true,aimStuck:true});c=k.done();cases=byName(c);
 assert.equal(c.state.why,'could-not-restore');assert.equal(cases['second-press'].restore['aim-dropped'],false);
 assert.match(cases['second-press'].restore.base,/^the sight is up/);assert.equal(cases['swap-in-hand'].ran,false);
 // Another item in hand after the cancel: the start item's own equip action takes it back.
 k=keysRun({cancelOther:true});c=k.done();cases=byName(c);
 assert.equal(c.state.why,'finished',JSON.stringify(c.state));assert.deepEqual(cases['second-press'].restore.steps,['cancel','base-item']);
 assert.equal(cases['second-press'].restore['item-as-at-start'],true);assert.equal(k.f.bodies[0].hand,k.f.bases[0]);
 // Without that action the other item stays, and "as before" says so.
 k=keysRun({cancelOther:true,strip:({bodies})=>{bodies.forEach(b=>{b.GetItemEquipInputName=()=>'None';});}});c=k.done();
 assert.equal(c.state.why,'could-not-restore');assert.match(byName(c)['second-press'].restore.base,/^another item is in hand/);
 // A release that throws is kept, and "as before" fails on it.
 k=keysRun({releaseThrows:'DualityEquipment'});c=k.done();
 assert.equal(c.state.why,'could-not-restore');assert.equal(c.state['releases-failed'][0].action,'puck');
 assert.match(byName(c)['second-press'].restore.base,/^a release of the test input failed \(puck/);
 // A swap press that only queues: the machine was active, the swap did not start.
 k=keysRun({queueWhilePuck:true});c=k.done();
 const b=byName(c)['swap-in-hand'].findings;
 assert.deepEqual([b['swap-machine-active'],b['swap-started'],b['swap-body-changed'],b['swap-states']],[true,false,false,['SwapCooldownQueued']]);
 assert.equal(c.state.why,'finished');assert.equal(c.state['swap-queued-at-end'],false);
 // A swap machine still queued when the run ends: a field of its own, at the end and now.
 k=keysRun({});k.f.run(520);
 Object.assign(k.f.sim.swap,{active:true,from:0,hold:true,name:'SwapCooldownQueued'});
 const s=k.f.send('three-body-keys','stop').state;
 assert.equal(s['swap-queued-at-end'],'SwapCooldownQueued');assert.equal(s['swap-queued-now'],'SwapCooldownQueued');assert.match(s['base-now'],/^a swap machine is active/);
 // A view that cannot be read stops the run before anything is pressed.
 k=keysRun({viewThrows:true});c=k.done();
 assert.equal(c.state.why,'view-unreadable');assert.deepEqual(k.f.calls.inputs,[]);assert.equal(c.cases.every(x=>x.ran===false),true);
 // No swap machine to watch: nothing is started.
 k=keysRun({strip:({bodies})=>{bodies.forEach(x=>{x.swap=null;});}});
 assert.equal(k.begun.run.started,false);assert.match(k.begun.run.error,/no swap machine/);assert.deepEqual(k.f.calls.inputs,[]);assert.equal(k.f.timers.size,0);
 // An aim fraction that cannot be read: not started either.
 k=keysRun({strip:({bodies})=>{bodies.forEach(x=>{x.GetADSFrac=()=>{throw Error('no sight');};});}});
 assert.equal(k.begun.run.started,false);assert.match(k.begun.run.error,/aim fraction cannot be read/);
});

test('keys: the soft end, the caps of the putting back and the hard end add up',()=>{
 const src=source['three-body-keys'];
 const put=JSON.parse('{'+src.match(/const PUT=\{([^}]*)\}/)[1].replace(/(\w+):/g,'"$1":')+'}');
 const sum=Object.values(put).reduce((a,b)=>a+b,0);
 const soft=Number(src.match(/SOFT_CAP=(\d+)/)[1]),hard=Number(src.match(/RUN_CAP=(\d+)/)[1]),slack=Number(src.match(/TICK_SLACK=(\d+)/)[1]);
 assert.equal(sum,39200);assert.ok(soft+sum+slack<=hard,soft+' + '+sum+' + '+slack+' > '+hard);
 // Every wait of the putting back takes its cap from that table, and every entry of the table is used.
 const block=src.slice(src.indexOf('const RESTORE=['),src.indexOf('const program='));
 assert.equal(/(cap|wait):\s*\d/.test(block),false);
 assert.deepEqual(Array.from(new Set(block.match(/PUT\.(\w+)/g).map(x=>x.slice(4)))).sort(),Object.keys(put).sort());
 // Near the worst case on the stand-in: cut at the soft end inside a case, the other body in control with its swap
 // never ending, the puck stuck, the sight stuck up. The putting back runs to its end before the hard end.
 const k=keysRun({stuck:true,cancelAims:true,aimStuck:true});
 k.f.run(1300);
 k.f.sim.ads=1;k.f.sim.control=1;Object.assign(k.f.sim.swap,{active:true,from:1,hold:true,name:'StartTransfer'});
 k.f.run(37000,37000);
 k.f.run(45000);
 const c=k.f.send('three-body-keys','collect');
 assert.equal(c.state.running,false);assert.equal(c.state.why,'could-not-restore',JSON.stringify(c.state));
 assert.equal(byName(c)['second-press'].cut,'time-cap');assert.ok(c.state['ms-running']<hard,'ms-running '+c.state['ms-running']);
 assert.equal(k.f.sim.down.size,0);assert.equal(k.f.timers.size,0);
});

test('facts: the engine-getter test reads the function text itself, slots enters only what engine getters hand out, and the walk keeps its time',()=>{
 const ran=[];
 const f=fixture({strip:({player})=>{
  // A getter written in script with its own toString claiming native code: still a script getter, never run.
  const get=function(){ran.push('disguised getter');return null;};get.toString=()=>'function get() { [native code] }';
  Object.defineProperty(Object.getPrototypeOf(player),'NextAvatarDisguisedForTheTest',{get:get,configurable:true});
  // A plain field holding a script object with traps: slots must not list or read its members.
  player.plainProxyForTheTest=new Proxy({},{ownKeys(){ran.push('trap ownKeys');return [];},get(){ran.push('trap get');return undefined;},
   getOwnPropertyDescriptor(){ran.push('trap descriptor');return undefined;},has(){ran.push('trap has');return false;}});
 }});
 const m=f.send('three-body-facts','members').members;
 const row=m.matches.find(x=>x.key==='NextAvatarDisguisedForTheTest');
 assert.equal(row['engine-getter'],false);assert.equal(row.holds,'a getter written in script: not read');
 const s=f.send('three-body-facts','slots').slots;
 assert.ok(s['plain-objects-not-entered']>=1);assert.equal(s['script-getters-left-alone'],3);
 assert.deepEqual(ran,[]);assert.deepEqual(f.calls.mutations,[]);
 // What an engine getter hands out is still entered (the planted struct is found one level down).
 assert.ok(s.matches.some(x=>x.path==='^AAheldStructForTheTest00.Inner'));
 assert.ok(source['three-body-facts'].includes("Function.prototype.toString.call(d.get).indexOf('[native code]')"));
 // A clock that runs 200 ms at every look: the walk over names stops itself at 2.5 s and says so.
 const slow=fixture({strip:({sandbox})=>{let t=0;sandbox.Date={now:()=>(t+=200)};}});
 const late=slow.send('three-body-facts','slots').slots;
 // Cut while walking the names, before the first read (the first version checked the time only between reads).
 assert.equal(late.truncated,true);assert.equal(late.evaluated,0);assert.deepEqual(slow.calls.mutations,[]);
});

// ---- the stage list of the command, played against the stand-in, and the reader over what it wrote
const command=fs.readFileSync(path.join(root,'tools/pending/three-body/stage0/run-stage0.cmd'),'utf8');
const runnerLine=command.split(/\r?\n/).find(l=>/run-hands-off-session\.ps1 /.test(l)&&/-Stages /.test(l));
const stages=runnerLine.match(/-Stages (\S+)/)[1].split(',');

test('the command: one session of the runner as it is, the keys part waited out, the gate first after a fresh range entry',()=>{
 assert.match(runnerLine,/-File tools\\run-hands-off-session\.ps1 -Tag threebody0 -IdleSeconds 5 -Stages /);
 for(const flag of ['-Force','-Visible','-BuildVersion','-Overwrite','-KeepOpen','-LoadStages','-MenuStages','-DirectRange'])assert.equal(runnerLine.includes(flag),false,flag);
 assert.equal(command.split(/\r?\n/).filter(l=>/run-hands-off-session\.ps1 /.test(l)).length,1);
 assert.ok(runnerLine.length<8000,'the line is '+runnerLine.length+' characters');
 assert.equal(command.includes('\r\n'),true);assert.equal(/[^\r]\n/.test(command),false);
 const scripts=stages.filter(x=>x.startsWith('script:')),others=stages.filter(x=>!x.startsWith('script:'));
 assert.deepEqual(others,['puck','idle','leave','reenter','gate','idle','leave']);
 assert.equal(scripts.length,43);assert.equal(stages.length,50);assert.equal(stages[stages.length-1],'leave');
 for(const x of scripts){
  const parts=x.split(':');
  assert.match(parts[1],/^mod\/probe\/(three-body-(facts|look|keys)|screen-shot)\.js$/);assert.match(parts[2],/^[A-Za-z0-9._-]+$/);
  assert.ok(fs.existsSync(path.join(root,parts[1])),parts[1]);
  if(parts.length>3)assert.match(parts[3],/^\d+$/);
 }
 // From 'run' to 'collect' the list waits longer than the keys probe can run at all.
 const cap=Number(source['three-body-keys'].match(/RUN_CAP=(\d+)/)[1]),soft=Number(source['three-body-keys'].match(/SOFT_CAP=(\d+)/)[1]);
 const from=stages.findIndex(x=>/three-body-keys\.js:run/.test(x)),to=stages.findIndex(x=>/three-body-keys\.js:collect/.test(x));
 const waited=stages.slice(from,to).reduce((sum,x)=>sum+Number(x.split(':')[3]||0),0);
 assert.ok(waited*1000>cap&&cap>soft,'waited '+waited+' s, cap '+cap+' ms');
 // Every page of rows the probe can hold is asked for.
 const pages=Math.ceil(Number(source['three-body-keys'].match(/ROW_CAP=(\d+)/)[1])/Number(source['three-body-keys'].match(/ROWS_PER_PAGE=(\d+)/)[1]));
 for(let n=1;n<=pages;n++)assert.ok(stages.some(x=>x.endsWith('three-body-keys.js:rows-'+n)),'rows-'+n);
 // The gate comes after a leave and a new range entry, with only script stages before it; the wide look is the last script.
 const gate=stages.indexOf('gate'),reenter=stages.indexOf('reenter');
 assert.equal(stages[reenter-1],'leave');assert.ok(gate>reenter&&stages.slice(reenter+1,gate).every(x=>x.startsWith('script:')));
 assert.ok(stages.indexOf('puck')<stages.indexOf('leave'));
 assert.match(stages[stages.length-2],/three-body-facts\.js:slots$/);
 // The list of pictures is asked for in each script context, before the context ends.
 assert.match(stages[stages.indexOf('leave')-2],/screen-shot\.js:state$/);assert.match(stages[stages.length-4],/screen-shot\.js:state$/);
 // The shared setup result is copied only if written during the run, and the saved settings are copied out first.
 assert.match(command,/LastWriteTimeUtc -gt/);assert.equal(/copy \/y logs\\range-setup-result\.txt/.test(command),false);
 assert.ok(command.indexOf('call :backup')<command.indexOf('run-hands-off-session.ps1 -Tag')&&command.indexOf('call :backup')>0);
 // Every writer in the command, and where it writes: logs, or the fresh copy under runtime\player-settings. Never the saved-game folder.
 const writers=command.match(/(Copy-Item|New-Item|Add-Content|Remove-Item|Move-Item|Set-Content|Out-File|Rename-Item)[^;|}]*/g);
 assert.equal(writers.length,7,writers.join(' | '));
 for(const w of writers){
  if(w.startsWith('Copy-Item'))assert.match(w,/-Destination (\$c$|'logs\\range-setup-result-threebody0\.txt')/);
  else if(w.startsWith('New-Item'))assert.match(w,/-Force -Path \$o /);
  else if(w.startsWith('Add-Content'))assert.match(w,/-LiteralPath 'logs\\series-threebody0\.txt'/);
  else assert.fail(w);
 }
 assert.ok(command.includes("$t=Join-Path 'runtime\\player-settings' ")&&command.includes('$o=Join-Path $t $d;')&&command.includes('$c=Join-Path $o $f.Name;'));
 // Nothing is deleted: a file of an earlier attempt is moved to a free name (only files this command writes), and
 // the series log is appended to, one '====' line for each attempt.
 assert.equal(command.split(/\r?\n/).some(l=>/(^|[\s&(])(del|erase|rd|rmdir)\s/i.test(l)),false);
 const moves=command.split(/\r?\n/).filter(l=>/^move /i.test(l));
 assert.deepEqual(moves,['move /y "%~1" "%~1.earlier-%KEEP_N%" > nul']);
 const kept=command.split(/\r?\n/).filter(l=>/^call :keep /.test(l)).map(l=>l.slice(11));
 assert.deepEqual(kept,['logs\\runner-threebody0.out','logs\\runner-threebody0.err','logs\\threebody0-settings-before.txt','logs\\threebody0-settings-after.txt','logs\\range-setup-result-threebody0.txt','logs\\threebody0-readings.txt']);
 assert.equal(/> *logs\\series-threebody0\.txt/.test(command.replace(/>>/g,'')),false,'the series log is never overwritten');
 assert.ok(command.includes('echo ==== attempt started'));
 // setlocal; started detached it waits for nothing; Windows' own tools by full path; the runner's outcome, a refusal's error
 // output, a missing Python and the reader's exit code all go into the series log.
 assert.match(command,/^@echo off\r\nsetlocal\r\n/);
 assert.equal(/\bpause\b|\btimeout\b|choice\.exe|Read-Host/i.test(command),false);
 assert.equal(command.split(/\r?\n/).some(l=>/^powershell /i.test(l)),false);
 assert.ok(command.includes('set "PS=%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"'));
 assert.match(command,/session threebody0 \(completed\|stopped\)/);assert.match(command,/runner-threebody0\.err'; \$l=@\(\); if\(Test-Path/);
 assert.match(command,/PYTHON NOT FOUND/);assert.match(command,/set READER_EXIT=%errorlevel%/);assert.match(command,/set RUNNER_EXIT=%errorlevel%/);
});

const python=path.join(process.env.LOCALAPPDATA||'','Programs/Python/Python312/python.exe');
test('the reader: a clean session reads without an error, and every condition of the terms becomes one',{skip:!fs.existsSync(python)&&'python not found'},()=>{
 const os=require('node:os'),child=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'threebody0-'));
 try{
  const put=(name,text)=>fs.writeFileSync(path.join(dir,name),text);
  // The runner's own throw, as its puck and gate stages make it: the puck action, then Fire (which the stand-in
  // does not know; what follows is put in by hand), with the two pictures feel-probe-start.js 127 asks for.
  const throwPuck=(f,discMs,swap)=>{
   const c=f.sim.control;
   f.tap('DualityEquipment');f.run(1500);
   const shots=f.sandbox.screenShots;
   if(shots&&shots.follow){shots.take('fire +60');shots.take('fire +200');}
   f.bodies[c].hand=f.bases[c];f.sim.active=false;f.sim.state='';
   f.player.redeploy=f.projectile;f.run(300);
   f.player.redeploy=f.disc;f.run(discMs);
   f.player.redeploy=null;if(swap)f.sim.control=1-c;f.run(500);
  };
  let f=fixture({realShots:true,listParameters:true}),n=0,pictures=0;
  for(const stage of stages){
   if(stage==='puck')throwPuck(f,2500,false);
   else if(stage==='gate')throwPuck(f,1300,true);
   else if(stage==='idle')f.run(5000);
   else if(stage==='leave')pictures+=f.calls.pictures.length;
   else if(stage==='reenter')f=fixture({realShots:true,listParameters:true});
   else{
    const parts=stage.split(':'),name=path.basename(parts[1],'.js');
    put('feel-threebody0-script-'+(++n)+'-'+name+'-'+parts[2]+'.json',JSON.stringify(f.send(name,parts[2])));
    if(parts[3])f.run(Number(parts[3])*1000,20);
   }
  }
  assert.equal(n,43);assert.ok(pictures>30,'pictures '+pictures);
  for(let i=1;i<=pictures;i++)put('shot-threebody0-'+String(i).padStart(3,'0')+'.png','');
  const transcript=['[18:00:00.000] session threebody0 starting: build latest',
   '[18:01:30.000] Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game in 900 ms. Recovery is incomplete',
   '[18:06:00.000] reenter: second range entry completed its in-game setup',
   '[18:09:00.000] pictures: '+pictures+' moved to logs as shot-threebody0-001 to shot-threebody0-0'+pictures,
   '[18:09:01.000] session threebody0 completed with the game still running',
   '[18:09:02.000] game exit code 0xFFFFFFFF at 18:09:01 (closed by this runner)',
   '[18:09:03.000] saved settings changed by this run and restored: GameUserSettings.ini, Engine.ini'];
  put('hands-off-threebody0.txt',transcript.join('\r\n'));
  const setup=[];
  for(let i=0;i<40;i++)setup.push([i,'S','mod/step-'+i+'.js','ok',i===1?'{"cleanBaseline":true,"avatars":[{},{}],"worldTime":0.0167}':'{"installed":true}'].join('\t'));
  put('range-setup-result-threebody0.txt',setup.join('\r\n'));
  const settings=['AA  15714  C:\\x\\Spectre\\Saved\\Config\\WindowsClient\\Input.ini','BB  824  C:\\x\\Spectre\\Saved\\SaveGames\\SpectreSettings.sav'].join('\r\n');
  put('threebody0-settings-before.txt',settings);put('threebody0-settings-after.txt',settings);
  const series=['==== attempt started','fresh copy of the saved settings: 5 files copied to runtime\\player-settings\\2026-12-09-1800-before-threebody0',
   'pictures folder before the run: 3 files','18:00 starting threebody0','pictures folder after the run: 3 files'];
  put('series-threebody0.txt',series.join('\r\n'));
  const read=()=>{const r=child.spawnSync(python,[path.join(root,'tools/read-three-body-stage0.py'),'threebody0','--logs',dir],{encoding:'utf8',env:Object.assign({},process.env,{PYTHONIOENCODING:'utf-8',PYTHONDONTWRITEBYTECODE:'1'})});
   return {code:r.status,out:String(r.stdout)+String(r.stderr),flagged:String(r.stdout).split(/\r?\n/).filter(l=>l.startsWith('!!'))};};
  const clean=read();
  assert.deepEqual(clean.flagged,[]);assert.equal(clean.code,0,clean.out);
  assert.match(clean.out,/readings of the terms: \d+ ok, \d+ null, 0 ERROR, 0 MISSING/);
  // What the terms name is in the table: both passes, the dummy, the HUD's active body, the state before the second press.
  for(const needle of ['-- pass 2','other 0: index of its primary body','other 0: loadout stored: armor length',"HUD: active body of the local player's store",
   'HUD store reached by that route','second-press: puck-ability-active-before-second-press','swap-in-hand: moment-at-swap-press','equipping-puck-pending',
   'per-tick rows, all pages fetched','picture files = pictures asked','the range after the keys part','setup step 2 (last entry): world time and bodies','fresh copy of the saved settings',
   // Fields the terms name that the first reader never printed, and the readings it read by position.
   "script 1: body 0","\"is-active-state\":true","\"controller\":","other 0: primary avatar id","other 0: loadout built now","flight: the thrower's team",
   'swap-in-hand: throw-running-at-swap-press','second-press: aiming-seen','swap-in-aim: swap-during-aim-body-changed','swap-in-aim: swap-during-aim-states',
   "a moment apart: the earlier reading is script 1's",'script 29: game mode MaxAvatarsPerPlayer','script 13: body 1','script 28: next body','script 42: body in control',
   'engine getters','getters written in script, counted and not read','swap-in-hand: swap started (body and states)','releases of the test input that failed',
   'a swap queued when the run ended','soft end + worst putting back fits the hard end','0 lines marked !!'])
   assert.ok(clean.out.includes(needle),needle);
  // A picture after the throw press is not a picture of the flying puck.
  const flight=clean.out.split(/\r?\n/).find(l=>l.includes('picture of the puck in flight'));
  assert.ok(flight.includes('puck flight first')&&!flight.includes('fire +'),flight);
  // Each condition, broken one at a time, becomes exactly one more flagged line and exit code 1.
  const collect=fs.readdirSync(dir).find(x=>/three-body-keys-collect\.json$/.test(x));
  const original=fs.readFileSync(path.join(dir,collect),'utf8');
  const broken=(label,change,pattern)=>{
   const data=JSON.parse(original);change(data);put(collect,JSON.stringify(data));
   const r=read();
   assert.equal(r.code,1,label);assert.equal(r.flagged.length,1,label+': '+r.flagged.join(' | '));assert.match(r.flagged[0],pattern,label);
   put(collect,original);
  };
  broken('the run did not finish',d=>{d.state.why='time-cap';},/ERROR +\| how the run ended/);
  broken('a case was not put back',d=>{d.cases[2].restore.base='another body is in control';},/ERROR +\| swap-in-aim: put back, result/);
  broken('the moment before aiming was missed',d=>{d.cases[1].findings['pressed-before-aiming']=false;},/ERROR +\| swap-in-hand: pressed-before-aiming/);
  broken('something was left behind',d=>{d.cases[0]['left-behind']='the puck is in hand';},/ERROR +\| second-press: LEFT BEHIND/);
  broken('a page of rows was not fetched',d=>{d['row-pages']=5;},/ERROR +\| per-tick rows, all pages fetched/);
  let r;
  // The reader on replies and files of other shapes: it never stops, says what is wrong, and ends with exit code 1.
  const snapshot=()=>new Map(fs.readdirSync(dir).map(x=>[x,fs.readFileSync(path.join(dir,x))]));
  const back=saved=>{for(const x of fs.readdirSync(dir))if(!saved.has(x))fs.unlinkSync(path.join(dir,x));for(const [x,b] of saved)fs.writeFileSync(path.join(dir,x),b);};
  const file=n=>fs.readdirSync(dir).find(x=>x.startsWith('feel-threebody0-script-'+n+'-'));
  const edit=(n,change)=>{const x=file(n),d=JSON.parse(fs.readFileSync(path.join(dir,x),'utf8')),r=change(d);put(x,JSON.stringify(r===undefined?d:r));};
  const drop=n=>fs.unlinkSync(path.join(dir,file(n)));
  const whole=snapshot();
  const variant=(label,change,...patterns)=>{
   change();const r=read();back(whole);
   assert.equal(/Traceback|could not read this section/.test(r.out),false,label+': '+r.out.slice(-800));
   assert.match(r.out,/readings of the terms: \d+ ok/,label);assert.match(r.out,/== 7\. The keys/,label);assert.match(r.out,/== 2, the wide look/,label);
   assert.equal(r.code,1,label);
   for(const p of patterns)assert.ok(r.flagged.some(l=>p.test(l)),label+': '+p+' not among: '+r.flagged.join(' | '));
   return r;
  };
  variant('the members reply is an error text',()=>edit(3,()=>({probe:'three-body-facts',word:'members',error:'ERROR: boom'})),/MISSING +\| member names read/,/NOTE +\| .*members\.json answered: ERROR: boom/);
  variant('the first facts reply is an error text',()=>edit(1,()=>({probe:'three-body-facts',word:'read',error:'ERROR: boom'})),/MISSING +\| game mode MaxAvatarsPerPlayer/,/ERROR +\| a moment apart: the earlier reading is script 1/);
  variant('the game ended by itself',()=>put('hands-off-threebody0.txt',transcript.map(l=>l.replace('completed with the game still running','completed; the game had already ended').replace('closed by this runner','ENDED BY ITSELF')).join('\r\n')),/ERROR +\| how the session ended/,/ERROR +\| how the game ended/);
  variant('the runner could not put a settings file back',()=>put('hands-off-threebody0.txt',transcript.concat(['[18:09:04.000] could not restore Input.ini: denied']).join('\r\n')),/ERROR +\| a saved settings file NOT put back/);
  variant('script 1 is missing',()=>drop(1),/ERROR +\| a moment apart: the earlier reading is script 1/,/MISSING +\| game mode object/);
  variant('script 2 is missing',()=>drop(2),/MISSING +\| a moment apart: milliseconds between/);
  variant('script 2 is not a moment after script 1',()=>edit(2,d=>{d.player.next.earlier['ms-ago']=82000;}),/ERROR +\| a moment apart: milliseconds between/);
  variant('the slots file is absent',()=>drop(43),/MISSING +\| accessors and plain fields read/);
  variant('the slots reply stopped on an error',()=>edit(43,d=>{d.slots.error='ERROR: no next body to look for';}),/ERROR +\| slots: stopped on an error/);
  variant('the re-entry failed',()=>{
   put('hands-off-threebody0.txt',transcript.map(l=>l.replace('second range entry completed its in-game setup','second range entry did NOT complete')).join('\r\n'));
   for(let n=29;n<=43;n++)put(file(n),JSON.stringify({probe:'x',word:'y',refused:'original standalone range required'}));
  },/ERROR +\| second range entry/,/MISSING +\| script 29: game mode MaxAvatarsPerPlayer/,/MISSING +\| look probe started/,/MISSING +\| accessors and plain fields read/);
  variant('the keys part was not put back',()=>edit(12,d=>{d.state['base-now']='the puck is in hand';}),/ERROR +\| the range after the keys part/);
  variant('the stop reply was lost',()=>drop(12),/MISSING +\| the range after the keys part/);
  variant('a release failed and a swap stayed queued',()=>edit(12,d=>{d.state['releases-failed']=[{action:'puck',ms:900,error:'ERROR: x'}];d.state['swap-queued-at-end']='SwapCooldownQueued';}),
   /ERROR +\| releases of the test input that failed/,/ERROR +\| a swap queued when the run ended/);
  variant('a step of a case threw',()=>edit(7,d=>{d.cases[0].error='ERROR: TypeError: x';}),/ERROR +\| second-press: a step threw/);
  variant('the sight did not drop after AltFire',()=>edit(7,d=>{d.cases[0].restore['aim-back-pressed']=true;d.cases[0].restore['aim-dropped']=false;}),/ERROR +\| second-press: put back, the sight dropped/);
  variant('the look probe of pass 2 never started',()=>drop(31),/MISSING +\| look probe started/);
  variant('the collect reply is an error text',()=>edit(7,()=>({probe:'three-body-keys',word:'collect',error:'ERROR: reply exceeded bound','reply-characters':50000})),/MISSING +\| how the run ended/);
  variant('lists of odd shapes',()=>{edit(7,d=>{d.cases[2]='ERROR: odd';});edit(3,d=>{d.members.matches.push('odd');d.members.lookups='ERROR: odd';});edit(1,d=>{d.player.bodies[1]='ERROR: odd';d.others[0].bodies=[7];});},
   /MISSING +\| swap-in-aim: case/,/ERROR +\| script 1: body 1/);
  variant('a probe error and a cut member list',()=>{edit(7,d=>{d.state.errors=['TypeError: x'];});edit(3,d=>{d.members.truncated=true;});},/NOTE +\| probe errors/,/NOTE +\| the member list was cut/);
  variant('an earlier attempt in the series log and nothing of this one',()=>put('series-threebody0.txt',series.concat(['==== attempt started','18:20 starting threebody0']).join('\r\n')),/MISSING +\| fresh copy of the saved settings/);
  // A swap machine that only queued is not a started swap, whatever the machine did; alone it is no error.
  edit(7,d=>{const x=d.cases[1].findings;x['swap-started']=true;x['swap-machine-active']=true;x['swap-states']=['SwapCooldownQueued'];x['swap-body-changed']=false;});
  r=read();back(whole);
  assert.equal(r.code,0,r.flagged.join(' | '));assert.match(r.out,/swap-in-hand: swap started \(body and states\) +\| no: queued only \(SwapCooldownQueued\)/);
  const last=path.join(dir,'shot-threebody0-'+String(pictures).padStart(3,'0')+'.png');
  fs.unlinkSync(last);
  r=read();
  assert.equal(r.code,1);assert.equal(r.flagged.length,1,r.flagged.join(' | '));assert.match(r.flagged[0],/ERROR +\| picture files = pictures asked/);
  fs.writeFileSync(last,'');
  // Without the line that says this session loaded the range, the setup result is not taken as this session's.
  put('hands-off-threebody0.txt',transcript.filter(l=>!/practice range loaded/.test(l)).join('\r\n'));
  r=read();
  assert.equal(r.code,1);assert.ok(r.flagged.some(l=>/MISSING +\| range loaded/.test(l)));assert.ok(r.flagged.some(l=>/ERROR +\| setup steps, each ok +\| ERROR: not taken/.test(l)),r.flagged.join(' | '));
  // The key file named as changed and restored is an error, not a remark.
  put('hands-off-threebody0.txt',transcript.map(l=>l.replace('GameUserSettings.ini, Engine.ini','GameUserSettings.ini, Input.ini')).join('\r\n'));
  r=read();
  assert.equal(r.code,1);assert.equal(r.flagged.length,1);assert.match(r.flagged[0],/ERROR +\| runner's copy-and-restore/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
