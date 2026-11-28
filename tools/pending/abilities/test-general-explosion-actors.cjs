'use strict';
// Offline check of the draft candidate general-explosion-actors.js against a
// small stand-in for the game. It proves the candidate's bookkeeping: which
// projectiles it serves, the arguments it hands the original spawn function,
// that one projectile gives at most one spawn, its counters, and that dispose()
// removes everything. It cannot say whether the game's explosion event fires for
// a given projectile class, whether the spawned actor works, or whether the
// stripped original did more than spawn: those are for a live run.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const beside=path.join(__dirname,'general-explosion-actors.js');
const source=fs.readFileSync(fs.existsSync(beside)?beside:path.join(path.resolve(__dirname,'..'),'mod/candidate/general-explosion-actors.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=0,nextId=1,netMode=options.netMode||0;
 const timers=new Map(),spawns=[],actors=[];
 class Delegate{constructor(){this.listeners=[];}Add(f){this.listeners.push(f);}Remove(f){const i=this.listeners.indexOf(f);if(i>=0)this.listeners.splice(i,1);}fire(...a){for(const f of this.listeners.slice())f(...a);}}
 const ps={GetTeamNum:()=>2,toString:()=>'[BP_SpectrePlayerState_C_1]'},rival={toString:()=>'[BP_SpectrePlayerState_C_3]'};
 const pawn={GetOwningPlayerState:()=>ps,toString:()=>'[BP_Spectre_Pawn_FT_C_1]'},rivalPawn={GetOwningPlayerState:()=>rival};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const item={toString:()=>'[BP_Toxin_Equipment_C_1]'},abilitySystem={toString:()=>'[AbilitySystem_1]'};
 class AAbilityProjectile{
  constructor(name,extra){
   this.name=name;this.Role=3;this.bExploded=false;this.dead=false;
   this.ExplosionActorClass=function BP_Guardian_ToxinCloud_C(){};
   this.ExplosionActorOverrideValues=[{tag:'Damage',value:1}];
   this.bSpawnExplosionActorWithoutRotation=false;this.bSpawnExplosionActorWithMeshRotation=false;
   this.OnProjectileExploded=new Delegate();this.OnDestroyed=new Delegate();
   this.owner=pawn;this.instigator=pawn;this.rotation={Pitch:-30,Yaw:45,Roll:0};
   this.data={GetSourcePlayerState:()=>ps,GetSourceItem:()=>item,GetSourceAbilitySystem:()=>abilitySystem};
   Object.assign(this,extra||{});
  }
  toString(){return `[${this.name} - <<AAbilityProjectile>>]`;}
  GetOwner(){return this.owner;} GetInstigator(){return this.instigator;}
  GetSpawnedActorData(){return this.data;} K2_GetActorRotation(){return this.rotation;}
  explode(hit){this.bExploded=true;this.OnProjectileExploded.fire(hit||{Location:{X:100,Y:200,Z:3},ImpactNormal:{length:()=>1}});}
  destroy(){this.dead=true;const i=actors.indexOf(this);if(i>=0)actors.splice(i,1);this.OnDestroyed.fire(this);}
 }
 const context={GWorld:{},LocalRangeController:pc,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+ms,every:ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>netMode},
  LibGameplay:{GetPlayerController:()=>pc,GetTimeSeconds:()=>clock/1000,GetAllActorsOfClass:(world,cls)=>({OutActors:actors.filter(a=>a instanceof cls)})},
  LibSpectre:{SpectreSpawnActor:(...args)=>{spawns.push(args);return options.noActor?null:{toString:()=>'[BP_Guardian_ToxinCloud_C_9]',GetLifeSpan:()=>8};}},
  FTransform:{makeTransform:(location,rotation)=>({location,rotation})},
  FRotator:{makeRotator:(Pitch,Yaw,Roll)=>({Pitch,Yaw,Roll})},
  UJavascriptLibrary:{IsPendingKill:p=>p.dead},
  AAbilityProjectile};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 return {context,spawns,actors,timers,ps,pc,pawn,rival,rivalPawn,item,abilitySystem,
  setNetMode:value=>{netMode=value;},
  projectile:(name,extra)=>{const p=new AAbilityProjectile(name,extra);actors.push(p);return p;},
  install:()=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);},
  elapse:ms=>{
   const end=clock+ms;
   for(;;){
    let pick=null;
    for(const [id,timer] of timers)if(timer.due<=end&&(!pick||timer.due<pick.timer.due))pick={id,timer};
    if(!pick)break;
    clock=Math.max(clock,pick.timer.due);pick.timer.due+=pick.timer.every;pick.timer.f();
   }
   clock=end;
  },
  state:()=>context.localExplosionActors,
  report:()=>plain(context.localExplosionActors.report())};
}

test('spawns the projectile\'s own effect actor once, with the grenade factory\'s arguments',()=>{
 const f=fixture();
 assert.deepEqual(f.install(),{installed:true,candidate:true,everyProjectileClassExceptTheGrenadeFactorysThree:true,watchSeconds:90});
 const p=f.projectile('GAP_Guardian_Bee_ToxinGrenade_C_5');
 f.elapse(60);
 assert.equal(f.report().bound,1);assert.equal(f.spawns.length,0,'nothing is spawned before the game says it exploded');
 const hit={Location:{X:100,Y:200,Z:3},ImpactNormal:{length:()=>1}};
 p.explode(hit);p.OnProjectileExploded.fire(hit);
 assert.equal(f.spawns.length,1,'a second explosion event does not spawn again');
 const [context,cls,transform,abilitySystem,team,overrides,seventh,owner,instigator,sourceItem]=f.spawns[0];
 assert.equal(f.spawns[0].length,10);
 assert.equal(context,p);assert.equal(cls,p.ExplosionActorClass);
 assert.equal(transform.location,hit.Location);assert.equal(transform.rotation,p.rotation,'the projectile\'s rotation by default');
 assert.equal(abilitySystem,f.abilitySystem);assert.equal(team,2);assert.equal(overrides,p.ExplosionActorOverrideValues);
 assert.equal(seventh,p);assert.equal(owner,f.pawn);assert.equal(instigator,f.pawn);assert.equal(sourceItem,f.item);
 const report=f.report();
 assert.deepEqual([report.seen,report.bound,report.exploded,report.spawned,report.errors.length],[1,1,1,1,0]);
 assert.deepEqual([report.recent[0].effect,report.recent[0].actor,report.recent[0].life,report.recent[0].air,report.recent[0].identity],['BP_Guardian_ToxinCloud_C','[BP_Guardian_ToxinCloud_C_9]',8,false,false]);
 assert.deepEqual(report.recent[0].location,{X:100,Y:200,Z:3});
});
test('the authored no-rotation switch gives identity orientation; mesh rotation is not served',()=>{
 const f=fixture();f.install();
 const flat=f.projectile('GAP_Other_Puddle_C_1',{bSpawnExplosionActorWithoutRotation:true});
 const mesh=f.projectile('GAP_Other_Mesh_C_2',{bSpawnExplosionActorWithMeshRotation:true});
 f.elapse(60);
 flat.explode();mesh.explode();
 assert.equal(f.spawns.length,1);
 assert.deepEqual(plain(f.spawns[0][2].rotation),{Pitch:0,Yaw:0,Roll:0});
 assert.equal(mesh.OnProjectileExploded.listeners.length,0);
 const report=f.report();
 assert.deepEqual([report.seen,report.bound,report.meshrotation,report.spawned],[2,1,1,1]);
});
test('leaves the grenade factory\'s three classes, classless, foreign and already exploded projectiles alone, and counts each once',()=>{
 const f=fixture();f.install();
 const left=[f.projectile('GAP_AreaControl_Secondary_C_1'),f.projectile('GAP_AreaControl_VisionBlocker_C_2'),f.projectile('GAP_Soldier_Splinter_C_3'),
  f.projectile('GAP_Soldier_Flash_C_4',{ExplosionActorClass:null}),
  f.projectile('GAP_Other_C_5',{Role:1}),f.projectile('GAP_Other_C_6',{owner:f.rivalPawn}),f.projectile('GAP_Other_C_7',{owner:null}),
  f.projectile('GAP_Other_C_8',{bExploded:true})];
 f.elapse(500);
 for(const p of left){assert.equal(p.OnProjectileExploded.listeners.length,0,p.name);p.explode();}
 assert.equal(f.spawns.length,0);
 const report=f.report();
 assert.deepEqual([report.seen,report.handled,report.classless,report.foreign,report.late,report.bound,report.exploded,report.spawned,report.errors.length],[8,3,1,3,1,0,0,0,0]);
 assert.equal(f.state().bind(left[0]),'Left to the grenade factory');
 assert.equal(f.state().bind(left[3]),'No effect actor class');
 assert.equal(f.report().handled,3,'asking again does not count again');
});
test('an explosion that does not match the contract spawns nothing and is reported',()=>{
 const f=fixture();f.install();
 const stranger=f.projectile('GAP_Other_C_1');stranger.data={GetSourcePlayerState:()=>f.rival,GetSourceItem:()=>f.item,GetSourceAbilitySystem:()=>f.abilitySystem};
 const itemless=f.projectile('GAP_Other_C_2');itemless.data={GetSourcePlayerState:()=>f.ps,GetSourceItem:()=>null,GetSourceAbilitySystem:()=>f.abilitySystem};
 const early=f.projectile('GAP_Other_C_3');
 f.elapse(60);
 stranger.explode();itemless.explode();
 early.OnProjectileExploded.fire({Location:{X:1,Y:2,Z:3},ImpactNormal:{length:()=>1}});
 assert.equal(f.spawns.length,0);
 const report=f.report();
 assert.deepEqual([report.exploded,report.mismatch,report.spawned,report.errors.length],[3,3,0,3]);
 assert.match(report.errors[0],/Explosion contract mismatch for \[GAP_Other_C_1/);
});
test('an explosion in the air is served at the event\'s location and counted; no actor back is reported',()=>{
 let f=fixture();f.install();
 const p=f.projectile('GAP_Other_Timed_C_1');f.elapse(60);
 p.explode({Location:{X:5,Y:6,Z:300},ImpactNormal:{length:()=>0}});
 assert.equal(f.spawns.length,1);assert.deepEqual(plain(f.spawns[0][2].location),{X:5,Y:6,Z:300});
 assert.deepEqual([f.report().airburst,f.report().spawned],[1,1]);
 f=fixture({noActor:true});f.install();
 const q=f.projectile('GAP_Other_C_2');f.elapse(60);q.explode();
 const report=f.report();
 assert.deepEqual([report.exploded,report.spawned,report.noactor],[1,0,1]);
 assert.match(report.errors[0],/returned no actor for BP_Guardian_ToxinCloud_C/);
});
test('finds projectiles by looking every 50 ms for a bounded time, each one once; bind() can be called from outside',()=>{
 const f=fixture();f.install();
 assert.equal(f.report().watching,true);
 const a=f.projectile('GAP_Other_C_1');
 f.elapse(49);assert.equal(f.report().bound,0);
 f.elapse(2);assert.equal(f.report().bound,1);
 f.elapse(5000);
 assert.equal(a.OnProjectileExploded.listeners.length,1,'bound once however often it is seen');assert.equal(f.report().seen,1);
 const b=f.projectile('GAP_Other_C_2');
 assert.equal(f.state().bind(b),'Bound');assert.equal(f.state().bind(b),'Already bound');
 f.elapse(100);assert.equal(b.OnProjectileExploded.listeners.length,1);
 a.destroy();assert.equal(f.report().listening,1);
 f.elapse(90000);
 assert.equal(f.report().watching,false,'the look-out ends by itself');assert.equal(f.timers.size,0);
 const c=f.projectile('GAP_Other_C_3');f.elapse(1000);
 assert.equal(c.OnProjectileExploded.listeners.length,0);
 assert.equal(f.state().watch(5),true);f.elapse(60);
 assert.equal(c.OnProjectileExploded.listeners.length,1,'watch() starts another bounded period');
 f.elapse(6000);assert.equal(f.timers.size,0);
});
test('dispose removes every listener and the timer, and nothing is spawned afterwards',()=>{
 const f=fixture();f.install();
 const a=f.projectile('GAP_Other_C_1'),b=f.projectile('GAP_Other_C_2');
 f.elapse(60);
 const kept=a.OnProjectileExploded.listeners[0];
 b.dead=true;
 f.state().dispose();
 assert.equal(a.OnProjectileExploded.listeners.length,0);assert.equal(a.OnDestroyed.listeners.length,0);
 assert.equal(b.OnProjectileExploded.listeners.length,1,'an actor being destroyed is not touched');
 assert.equal(f.timers.size,0);
 a.explode();kept({Location:{X:1,Y:1,Z:1},ImpactNormal:{length:()=>1}});b.explode();
 assert.equal(f.spawns.length,0);
 const report=f.report();
 assert.deepEqual([report.active,report.watching,report.listening,report.spawned],[false,false,0,0]);
 assert.equal(f.state().bind(f.projectile('GAP_Other_C_3')),'Inactive');
 assert.equal(f.state().watch(5),false);
});
test('refuses outside the standalone range; installing twice keeps the first; goes quiet when the world changes',()=>{
 assert.equal(fixture({noWorld:true}).install(),'Aux');
 let f=fixture({netMode:3});
 assert.throws(()=>f.install(),/Original standalone range required/);assert.equal(f.state(),undefined);
 f=fixture();f.context.Merged={};
 assert.throws(()=>f.install(),/Original standalone range required/);
 f=fixture();f.pc.toString=()=>'[BP_SpectrePlayerController_C_1]';
 assert.throws(()=>f.install(),/Original standalone range required/);
 f=fixture();f.install();
 const first=f.state();
 assert.deepEqual(f.install(),{installed:true,alreadyInstalled:true});assert.equal(f.state(),first);assert.equal(f.timers.size,1);
 const p=f.projectile('GAP_Other_C_1');f.elapse(60);
 f.setNetMode(3);
 const late=f.projectile('GAP_Other_C_2');f.elapse(60);
 assert.equal(late.OnProjectileExploded.listeners.length,0);assert.equal(f.timers.size,0,'the look-out stops');
 assert.equal(f.state().bind(late),'Inactive');
 assert.equal(p.OnProjectileExploded.listeners.length,1);
});
