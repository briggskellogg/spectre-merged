'use strict';
// Offline check of mod/candidate/explosion-actors-2.js against a small stand-in
// for the game. It proves the candidate's bookkeeping: which projectiles it
// serves, the arguments it hands the game's spawn function, where the place and
// the rotation come from, that one projectile gives at most one spawn, the
// counting experiment on the base class, and that dispose() takes everything
// away. It cannot say whether the game's explosion event fires for a given
// class, whether the spawned actor works, or whether the lost original did more
// than spawn: those are for a run in the game.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/candidate/explosion-actors-2.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
const vector=(X,Y,Z)=>({X,Y,Z,length:()=>Math.hypot(X,Y,Z)});

function fixture(options={}){
 let clock=0,nextId=1,netMode=options.netMode||0;
 const timers=new Map(),spawns=[],actors=[],removed=[];
 // Like the game's delegates: Add returns a handle and Remove takes it (bundle 81754/81769).
 class Delegate{
  constructor(){this.listeners=new Map();this.next=1;}
  Add(f){const handle=options.noHandles?undefined:{id:this.next++};this.listeners.set(handle||f,f);return handle;}
  Remove(key){removed.push(key);this.listeners.delete(key);}
  fire(...a){for(const f of Array.from(this.listeners.values()))f(...a);}
 }
 const ps={GetTeamNum:()=>2,toString:()=>'[BP_SpectrePlayerState_C_1]'},rival={toString:()=>'[BP_SpectrePlayerState_C_3]'};
 const pawn={toString:()=>'[BP_Spectre_Pawn_FT_C_1]'},rivalPawn={toString:()=>'[BP_Spectre_Pawn_FT_C_7]'},device={toString:()=>'[BP_Device_C_4]'};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const item={toString:()=>'[BP_Toxin_Equipment_C_1]'},abilitySystem={toString:()=>'[AbilitySystem_1]'};
 const baseCalls=[];
 class AAbilityProjectile{
  constructor(name,extra){
   this.name=name;this.Role=3;this.bExploded=false;this.dead=false;
   this.ExplosionActorClass=function BP_Guardian_ToxinCloud_C(){};
   this.ExplosionActorOverrideValues=[{tag:'Damage',value:1}];
   this.bSpawnExplosionActorWithoutRotation=false;this.bSpawnExplosionActorWithMeshRotation=false;
   this.OnProjectileExploded=new Delegate();this.OnDestroyed=new Delegate();
   this.owner=pawn;this.instigator=pawn;this.rotation={Pitch:-30,Yaw:45,Roll:0};this.place=vector(7,8,9);
   this.Mesh={K2_GetComponentRotation:()=>({Pitch:1,Yaw:2,Roll:3})};
   this.data={GetSourcePlayerState:()=>ps,GetSourceItem:()=>item,GetSourceAbilitySystem:()=>abilitySystem};
   Object.assign(this,extra||{});
  }
  toString(){return `[${this.name} - <<AAbilityProjectile>>]`;}
  GetOwner(){return this.owner;} GetInstigator(){return this.instigator;}
  GetSpawnedActorData(){return this.data;} K2_GetActorRotation(){return this.rotation;} K2_GetActorLocation(){return this.place;}
  explode(hit){this.bExploded=true;const h=hit||{Location:vector(100,200,3),ImpactNormal:vector(0,0,1)};this.OnExplode(h);this.OnProjectileExploded.fire(h);}
  destroy(){this.dead=true;const i=actors.indexOf(this);if(i>=0)actors.splice(i,1);this.OnDestroyed.fire(this);}
 }
 // The script's base class: owns OnExplode and the stripped SpawnExplosionActor (bundle 67781, 67805).
 class JS_BaseProjectile extends AAbilityProjectile{
  OnExplode(Impact){baseCalls.push(this);return 'base result';}
  SpawnExplosionActor(SpawnTransform){if(this.ExplosionActorClass){{throw new Error('Assertion failed');}}}
 }
 class JS_GrenadeProjectile extends JS_BaseProjectile{OnExplode(Impact){return super.OnExplode(Impact);}}
 const context={GWorld:{},LocalRangeController:pc,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+ms,every:ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>netMode},
  LibGameplay:{GetPlayerController:()=>pc,GetTimeSeconds:()=>clock/1000,GetAllActorsOfClass:(world,cls)=>({OutActors:actors.filter(a=>a instanceof cls)})},
  LibSpectre:{GetTeamNumber:actor=>actor===rivalPawn?5:2,SpectreSpawnActor:(...args)=>{spawns.push(args);return options.noActor?null:{toString:()=>'[BP_Guardian_ToxinCloud_C_9]',GetLifeSpan:()=>8};}},
  FTransform:{makeTransform:(location,rotation)=>({location,rotation})},
  FRotator:{makeRotator:(Pitch,Yaw,Roll)=>({Pitch,Yaw,Roll})},
  UJavascriptLibrary:{IsPendingKill:p=>p.dead},
  AAbilityProjectile};
 if(!options.noClassByName)context.JS_BaseProjectile=JS_BaseProjectile;
 if(options.noWorld)delete context.GWorld;
 if(options.factory)context.localGrenadeFactory={active:true};
 context.global=context;vm.createContext(context);
 return {context,spawns,actors,timers,removed,baseCalls,ps,pc,pawn,rival,rivalPawn,device,item,abilitySystem,JS_BaseProjectile,
  setNetMode:value=>{netMode=value;},
  projectile:(name,extra)=>{const p=new JS_GrenadeProjectile(name,extra);actors.push(p);return p;},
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

test('spawns the projectile\'s own effect actor once, with the measured ten arguments',()=>{
 const f=fixture();
 assert.deepEqual(f.install(),{installed:true,candidate:true,version:2,'base-call':'class by name'});
 const p=f.projectile('GAP_Guardian_Bee_ToxinGrenade_C_5');
 f.elapse(60);
 assert.equal(f.report().bound,1);assert.equal(f.spawns.length,0,'nothing is spawned before the game says it exploded');
 const hit={Location:vector(100,200,3),ImpactNormal:vector(0,0,1)};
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
 const last=report.recent[0];
 assert.deepEqual([last.effect,last.made,last['life-span'],last.turn,last['script-body']],['BP_Guardian_ToxinCloud_C','[BP_Guardian_ToxinCloud_C_9]',8,'projectile',true]);
 assert.deepEqual([last['at-point'].X,last['at-point'].Y,last['at-point'].Z],[100,200,3]);
 assert.equal(last['zero-hit'],undefined);assert.equal(last['in-air'],undefined);
});
test('rotation follows the two authored switches',()=>{
 const f=fixture();f.install();
 const flat=f.projectile('GAP_Other_Puddle_C_1',{bSpawnExplosionActorWithoutRotation:true});
 const mesh=f.projectile('GAP_Other_Mesh_C_2',{bSpawnExplosionActorWithMeshRotation:true});
 const both=f.projectile('GAP_Other_Both_C_3',{bSpawnExplosionActorWithoutRotation:true,bSpawnExplosionActorWithMeshRotation:true});
 const blind=f.projectile('GAP_Other_NoMesh_C_4',{bSpawnExplosionActorWithMeshRotation:true,Mesh:null});
 f.elapse(60);
 flat.explode();mesh.explode();both.explode();blind.explode();
 assert.equal(f.spawns.length,3,'the one whose mesh cannot be read gets nothing');
 assert.deepEqual(f.spawns[0][2].rotation,{Pitch:0,Yaw:0,Roll:0});
 assert.deepEqual(f.spawns[1][2].rotation,{Pitch:1,Yaw:2,Roll:3},'the mesh component\'s rotation');
 assert.deepEqual(f.spawns[2][2].rotation,{Pitch:0,Yaw:0,Roll:0},'no rotation wins over mesh rotation, as the editor rule at 67905 says');
 const report=f.report();
 assert.equal(report['mesh-turn'],1);assert.equal(report.spawned,3);
 assert.equal(report.recent[3]['why-not'],'mesh rotation not readable');assert.equal(report.errors.length,1);
});
test('an all-zero hit uses the projectile\'s own location; a hit in the air is counted',()=>{
 const f=fixture();f.install();
 const zero=f.projectile('GAP_Timed_C_1'),air=f.projectile('GAP_Air_C_2'),none=f.projectile('GAP_NoHit_C_3');
 f.elapse(60);
 zero.explode({Location:vector(0,0,0),ImpactNormal:vector(0,0,0)});
 air.explode({Location:vector(5,6,7),ImpactNormal:vector(0,0,0)});
 none.bExploded=true;none.OnProjectileExploded.fire(undefined);
 assert.equal(f.spawns.length,3);
 assert.equal(f.spawns[0][2].location,zero.place,'not the world origin');
 assert.deepEqual([f.spawns[1][2].location.X,f.spawns[1][2].location.Z],[5,7]);
 assert.equal(f.spawns[2][2].location,none.place);
 const report=f.report();
 assert.deepEqual([report['zero-hit'],report['in-air']],[2,1]);
});
test('a projectile owned by a device is served; another player\'s takes its team from the instigator',()=>{
 const f=fixture();f.install();
 const wave=f.projectile('GAP_Device_Wave_C_1',{owner:f.device});
 const theirs=f.projectile('GAP_Rival_Grenade_C_2',{owner:f.rivalPawn,instigator:f.rivalPawn,data:{GetSourcePlayerState:()=>f.rival,GetSourceItem:()=>f.item,GetSourceAbilitySystem:()=>f.abilitySystem}});
 f.elapse(60);
 wave.explode();theirs.explode();
 assert.equal(f.spawns.length,2);
 assert.equal(f.spawns[0][7],f.device);assert.equal(f.spawns[0][4],2,'the local team for the local player\'s projectile');
 assert.equal(f.spawns[1][4],5,'the game\'s own expression at 68670 for any other source');
 assert.equal(f.report()['other-player'],1);
});
test('the grenade factory\'s three classes are left to it while it is installed',()=>{
 const withFactory=fixture({factory:true});withFactory.install();
 const names=['GAP_AreaControl_Secondary_C_1','GAP_AreaControl_VisionBlocker_C_2','GAP_Soldier_Splinter_C_3'];
 const a=names.map(n=>withFactory.projectile(n)),sub=withFactory.projectile('GAP_Soldier_Splinter_SubProjectile_C_4',{ExplosionActorClass:null});
 withFactory.elapse(60);a.forEach(p=>p.explode());sub.explode();
 assert.equal(withFactory.spawns.length,0);
 assert.deepEqual([withFactory.report().handled,withFactory.report().classless,withFactory.report().bound],[3,1,0]);
 const alone=fixture();alone.install();
 const b=names.map(n=>alone.projectile(n));alone.elapse(60);b.forEach(p=>p.explode());
 assert.equal(alone.spawns.length,3,'without the factory nothing else would serve them');
});
test('no source data, no role, already exploded, no actor returned: nothing is spawned and each is counted',()=>{
 const f=fixture();f.install();
 const bare=f.projectile('GAP_NoData_C_1',{data:{GetSourcePlayerState:()=>f.ps,GetSourceItem:()=>null,GetSourceAbilitySystem:()=>f.abilitySystem}});
 const proxy=f.projectile('GAP_Proxy_C_2',{Role:1});
 const late=f.projectile('GAP_Late_C_3',{bExploded:true});
 f.elapse(60);
 bare.explode();proxy.explode();late.explode();
 assert.equal(f.spawns.length,0);
 const report=f.report();
 assert.deepEqual([report['no-data'],report['no-role'],report.late,report.bound],[1,1,1,1]);
 const g=fixture({noActor:true});g.install();const p=g.projectile('GAP_Any_C_1');g.elapse(60);p.explode();
 assert.deepEqual([g.report().noactor,g.report().spawned,g.report().recent[0]['why-not']],[1,0,'no actor returned']);
});
test('the experiment only counts: the base OnExplode still runs, returns its result, and is put back',()=>{
 const f=fixture();f.install();
 const original=Object.getOwnPropertyDescriptor(f.JS_BaseProjectile.prototype,'OnExplode');
 assert.equal(original.enumerable,false);
 const p=f.projectile('GAP_Guardian_Bee_ToxinGrenade_C_5');
 f.elapse(60);
 assert.equal(p.OnExplode({}),'base result','the wrapper hands back what the original returned');
 p.explode();
 assert.equal(f.baseCalls.length,2);
 assert.deepEqual(f.report()['base-call'],{found:'class by name',count:2,'of-ours':2});
 assert.equal(f.spawns.length,1,'the wrapper itself spawns nothing');
 f.state().dispose();
 p.OnExplode({});
 assert.equal(f.report()['base-call'].count,2,'no counting after dispose');
 const g=fixture({noClassByName:true});
 assert.equal(g.install()['base-call'],'not found by name; waiting for a projectile');
 const q=g.projectile('GAP_Any_C_1');g.elapse(60);
 assert.equal(g.report()['base-call'].found,'instance chain level 2');
 q.explode();assert.equal(g.report()['base-call'].count,1);
});
test('dispose removes every listener by its handle, leaves destroyed projectiles alone, and stops looking',()=>{
 const f=fixture();f.install();
 const alive=f.projectile('GAP_A_C_1'),gone=f.projectile('GAP_B_C_2');
 f.elapse(60);
 assert.equal(f.report().listening,2);
 gone.dead=true;
 f.state().dispose();
 assert.equal(alive.OnProjectileExploded.listeners.size,0);assert.equal(alive.OnDestroyed.listeners.size,0);
 assert.equal(f.removed.length,2,'two removals, both on the live projectile');
 assert.ok(f.removed.every(key=>key&&typeof key==='object'&&'id' in key),'removed by the handles Add returned');
 assert.equal(f.timers.size,0);
 const late=f.projectile('GAP_C_C_3');f.elapse(500);late.explode();
 assert.equal(f.spawns.length,0);
 const g=fixture({noHandles:true});g.install();const p=g.projectile('GAP_D_C_1');g.elapse(60);g.state().dispose();
 assert.equal(typeof g.removed[0],'function','without a handle the function itself is used');
 assert.equal(p.OnProjectileExploded.listeners.size,0);
});
test('a projectile that is destroyed is forgotten; a second install replaces the first',()=>{
 const f=fixture();f.install();
 const p=f.projectile('GAP_A_C_1');f.elapse(60);p.destroy();f.elapse(60);
 assert.equal(f.report().listening,0);
 assert.deepEqual(f.install(),{installed:true,alreadyInstalled:true});
 assert.equal(f.timers.size,1);
});
test('refuses outside the standalone range and answers Aux without a world',()=>{
 assert.throws(()=>fixture({netMode:1}).install(),/standalone range/);
 assert.equal(fixture({noWorld:true}).install(),'Aux');
});
test('the adapter the range setup loads is the same code as the candidate, from the first code line on',()=>{
 const adapter=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/restore-local-explosion-actors.js'),'utf8');
 const from=text=>text.slice(text.indexOf('(function(){'));
 assert.ok(adapter.indexOf('(function(){')>0);
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter),'the adapter does not call itself a candidate');
});
