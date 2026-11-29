'use strict';
// Offline check of mod/candidate/barrier-sections.js against a small stand-in
// for the game: which barriers it serves, where the sections go, the arguments
// of the spawn call, that each section is registered through its own function,
// that a barrier is served once, and what it reports when a piece is missing.
// It cannot say whether the barrier's Blueprint has spawner components, whether
// the sections work, or what the lost server loop did besides this.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/candidate/barrier-sections.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=0,nextId=1,netMode=options.netMode||0;
 const timers=new Map(),spawns=[],actors=[];
 const pc={toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const abilitySystem={toString:()=>'[AbilitySystem_1]'};
 function BP_Medic_Shield_TS_C(){} function BP_Other_C(){} function BP_Medic_Shield_Section_C(){}
 const barrierItem={toString:()=>'[BP_Guardian_Bee_Barrier_Equipment_TS_C_1]',GetPrimaryAbilityInstance:()=>({PlacedActor:BP_Medic_Shield_TS_C})};
 const healItem={GetPrimaryAbilityInstance:()=>({})},grenadeItem={GetPrimaryAbilityInstance:()=>null};
 const avatar={getPrimaryEquipment:()=>options.noItem?healItem:barrierItem,getSecondaryEquipment:()=>healItem,getTertiaryEquipment:()=>grenadeItem};
 const pawn={AvatarState:avatar,K2_GetAbilitySystemComponent:()=>abilitySystem,toString:()=>'[BP_Spectre_Pawn_FT_C_1]'};
 class AMedicShieldActor{
  constructor(name,extra){
   this.name=name;this.Role=3;this.RegisteredShieldParts=[];
   this.WallSectionClass=BP_Medic_Shield_Section_C;
   const children=[0,1,2,3,4].map(i=>({K2_GetComponentToWorld:()=>({spot:i})}));
   this.SectionSpawnersRoot={GetNumChildrenComponents:()=>children.length,GetChildComponent:i=>children[i]};
   this.instigator=pawn;
   Object.assign(this,extra||{});
  }
  toString(){return `[${this.name} - <<AMedicShieldActor>>]`;}
  GetInstigator(){return this.instigator;}
 }
 const context={GWorld:{},LocalRangeController:pc,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+ms,every:ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>netMode},
  LibGameplay:{GetPlayerController:()=>pc,GetAllActorsOfClass:(world,cls)=>({OutActors:actors.filter(a=>a instanceof cls)})},
  LibSpectre:{GetTeamNumber:()=>2,SpectreSpawnActor:(...args)=>{
   spawns.push(args);
   if(options.noActor)return null;
   const section={parent:null,SetReplicatedParentShield(shield){this.parent=shield;shield.RegisteredShieldParts.push(this);}};
   return section;
  }},
  AMedicShieldActor};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 return {context,spawns,actors,timers,pawn,barrierItem,abilitySystem,BP_Medic_Shield_Section_C,
  barrier:(name,extra)=>{const b=new AMedicShieldActor(name||'BP_Medic_Shield_TS_C_2147476185',extra);actors.push(b);return b;},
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
  state:()=>context.localBarrierSections,
  report:()=>plain(context.localBarrierSections.report())};
}

test('one section per spawner component, at its place, registered through the section\'s own function, once',()=>{
 const f=fixture();
 assert.deepEqual(f.install(),{installed:true,candidate:true,version:1});
 const b=f.barrier();
 f.elapse(150);f.elapse(500);
 assert.equal(f.spawns.length,5,'five spawners, five sections, and no second round on later looks');
 const [context,cls,transform,abilitySystem,team,values,seventh,owner,instigator,item]=f.spawns[2];
 assert.equal(f.spawns[2].length,10);
 assert.equal(context,b);assert.equal(cls,f.BP_Medic_Shield_Section_C);assert.deepEqual(transform,{spot:2});
 assert.equal(abilitySystem,f.abilitySystem);assert.equal(team,2);assert.deepEqual(plain(values),[]);
 assert.equal(seventh,b);assert.equal(owner,b);assert.equal(instigator,f.pawn);assert.equal(item,f.barrierItem);
 assert.equal(b.RegisteredShieldParts.length,5);
 assert.ok(b.RegisteredShieldParts.every(s=>s.parent===b));
 const report=f.report();
 assert.deepEqual([report.seen,report.served,report.sections,report.errors.length],[1,1,5,0]);
 assert.deepEqual([report.recent[0]['section-class'],report.recent[0]['spawner-count'],report.recent[0].made,report.recent[0]['registered-before'],report.recent[0]['registered-after']],['BP_Medic_Shield_Section_C',5,5,0,5]);
});
test('a missing piece is counted and said, and nothing is spawned',()=>{
 const f=fixture();f.install();
 f.barrier('BP_Medic_Shield_TS_C_1',{WallSectionClass:null});
 f.barrier('BP_Medic_Shield_TS_C_2',{SectionSpawnersRoot:{GetNumChildrenComponents:()=>0}});
 f.barrier('BP_Medic_Shield_TS_C_3',{instigator:null});
 f.barrier('BP_Medic_Shield_TS_C_4',{Role:1});
 f.barrier('BP_Medic_Shield_TS_C_5',{RegisteredShieldParts:[{}]});
 f.elapse(150);
 assert.equal(f.spawns.length,0);
 const report=f.report();
 assert.deepEqual([report.seen,report.served,report.noclass,report.nospawners,report.noinstigator],[5,0,1,1,1]);
 assert.equal(report.recent[3]['why-not'],'sections are already registered');
 const g=fixture({noItem:true});g.install();g.barrier();g.elapse(150);
 assert.deepEqual([g.spawns.length,g.report().noitem,g.report().recent[0]['why-not']],[0,1,'no item of the instigator places this barrier']);
 const h=fixture({noActor:true});h.install();h.barrier();h.elapse(150);
 assert.deepEqual([h.report().noactor,h.report().served,h.report().recent[0].made],[5,0,0]);
});
test('a barrier of another class than the item places gets nothing; dispose stops the looking',()=>{
 const f=fixture();f.install();
 f.barrier('BP_Other_Shield_C_7');
 f.elapse(150);
 assert.equal(f.spawns.length,0);assert.equal(f.report().noitem,1);
 f.state().dispose();
 assert.equal(f.timers.size,0);
 f.barrier();f.elapse(500);
 assert.equal(f.spawns.length,0);
});
test('refuses outside the standalone range and answers Aux without a world',()=>{
 assert.throws(()=>fixture({netMode:1}).install(),/standalone range/);
 assert.equal(fixture({noWorld:true}).install(),'Aux');
});
test('the script the range setup would load is the same code as the candidate, from the first code line on',()=>{
 const file=path.join(path.resolve(__dirname,'..'),'mod/restore-local-barrier-sections.js');
 if(!fs.existsSync(file))return;
 const adapter=fs.readFileSync(file,'utf8'),from=text=>text.slice(text.indexOf('(function(){'));
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter));
});
