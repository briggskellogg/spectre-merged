'use strict';
// Offline check of mod/probe/sprint-facts.js on stand-ins for the game objects it reads
// (the possessed body, its movement component, its ability system with a JSGA_Sprint
// instance and its SprintSM, the tag reader, the effect count). It shows the words,
// the 50 ms sampling, the 400-sample cap, that a throwing read leaves an error string
// in its cell and the sample goes on, that collect pages stay under the reply limit,
// that stop ends the sampling and removes the global, and that nothing is written to
// a game object. It cannot say what the real objects answer.
// ENV SPRINT_FACTS=<file> runs the same checks on another copy (used to break it on purpose).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.SPRINT_FACTS||path.join(root,'mod/probe/sprint-facts.js'),'utf8');

function fixture(opt={}){
 const writes=[];
 // Every game object is behind a proxy that records any property write: the probe must only read.
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;},defineProperty(t,k,d){writes.push(label+'.'+String(k));return Reflect.defineProperty(t,k,d);}});
 let clock=1000000;const timers=new Map();let nextId=1;
 const world={fwd:0,speed:0,maxSpeed:503.3,tags:new Set(),effects:0,firing:false,ads:0,vaulting:false,jumping:false,crouch:false,active:false,machine:{active:false,state:'Idle'},throwAds:false,throwMachine:false,throwAll:false};
 class JSGA_Sprint{}class JSGA_SprintToggle extends JSGA_Sprint{}class JSGE_SprintSpeed{}class FGameplayTag{constructor(){this.TagName='';}}
 const boom=what=>{throw new Error(what+' failed with a long message '+'x'.repeat(200));};
 const t=f=>(...a)=>{if(world.throwAll)boom('read');return f(...a);};
 const machine=guard('machine',{IsActive:t(()=>{if(world.throwMachine)boom('IsActive');return world.machine.active;}),GetCurrentStateName:t(()=>world.machine.state)});
 const rawInst=Object.assign(opt.toggle?new JSGA_SprintToggle():new JSGA_Sprint(),{SprintSM:machine});
 Object.defineProperty(rawInst,'bIsActive',{get:()=>{if(world.throwAll)boom('bIsActive');return world.active;},configurable:true});
 const inst=guard('ability',rawInst);
 const other=guard('other-ability',{toString:()=>'[GA_Swap_C_7 - <<UGameplayAbility>>]',bIsActive:false});
 const items=opt.noSprint?[{ReplicatedInstances:[other],InputID:1}]:[{ReplicatedInstances:[other],InputID:1},{ReplicatedInstances:[inst],InputID:4}];
 const asc=guard('asc',{ActivatableAbilities:{Items:items},GetGameplayEffectCount:t((cls,src,b)=>cls===JSGE_SprintSpeed?world.effects:0),
  GetOwnedGameplayTags:t(()=>({TagContainer:world.tags}))});
 const avatar=guard('avatar',{GetSpectreAbilitySystemComponent:()=>asc,SpectreAbilitySystem:asc,getAttributeValue:t(name=>name==='MaxMoveSpeed'?600:null)});
 const movement=guard('movement',{GetInputVector2D:t(()=>({X:world.fwd,Y:0})),IsVaulting:t(()=>world.vaulting),IsJumping:t(()=>world.jumping),WantsToCrouch:t(()=>world.crouch),GroundSpeed:600});
 const pawnBody={SpectreMovement:movement,GetVelocity:t(()=>({X:world.speed,Y:0,Z:0})),GetMovementComponent:()=>({GetMaxSpeed:t(()=>world.maxSpeed)}),
  IsFiring:t(()=>world.firing),GetViewStateADSFrac:t(()=>{if(world.throwAds)boom('GetViewStateADSFrac');if(world.throwOdd)throw {toString(){throw new Error('no text');}};return world.ads;}),
  GetSpectreAbilitySystemComponent:()=>asc,GetAvatarState:()=>avatar,
  GetMaxMoveSpeed:t(()=>600),GetWalkSpeedModifier:t(()=>0.52),GetCrouchSpeedModifier:t(()=>0.4),GetCurrentMaxSpeedModifier:t(()=>1),
  toString:()=>'[BP_SpectrePlayerPawn_C_1 - <<ASpectrePlayerPawn>>]'};
 if(!opt.noHasTag)pawnBody.hasTag=t(tag=>world.tags.has(tag.TagName));
 const pawn=guard('pawn',pawnBody);
 const pc={K2_GetPawn:()=>pawn,toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]'};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>opt.netMode||0},
  LibGameplay:{GetPlayerController:()=>opt.otherController?{}:pc},
  LibGameplayTag:{HasTag:(container,tag,exact)=>container.has(tag.TagName)},
  FGameplayTag,JSGA_Sprint,JSGA_SprintToggle,JSGE_SprintSpeed,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 if(!opt.noWorld)ctx.GWorld={};
 ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const text=vm.runInContext(source,ctx);try{return JSON.parse(text);}catch(e){return text;}};
 // Advance the clock in steps of 10 ms, firing due timers.
 const advance=ms=>{const end=clock+ms;while(clock<end){clock+=10;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due+=tm.ms;tm.f();}}};
 return {ctx,world,send,advance,timers,writes,inst,pawn};
}
const rowsOf=(f,reply)=>{const c=reply.columns;return reply.rows.map(r=>Object.fromEntries(c.map((k,i)=>[k,r[i]])));};
const allRows=f=>{const first=f.send('collect-0');let rows=[...first.rows];for(let p=1;p<first.pages;p++)rows=rows.concat(f.send('collect-'+p).rows);return {first,rows};};

test('words: not started, start, a second start, the overview, the word is cleared; Aux without a world; standalone only',()=>{
 const f=fixture();
 assert.deepEqual(f.send('collect'),{word:'collect',error:'not started'});
 const s=f.send('start');
 assert.equal(s.started,true);assert.equal(s['sample-ms'],50);assert.equal(s['max-samples'],400);
 assert.deepEqual(s.classes,{sprint:'found',toggle:'found','sprint-effect':'found'});
 assert.equal(s.columns.length,17);assert.equal(s.first.length,17);
 assert.equal(f.ctx.scriptStageWord,undefined,'the word is taken and cleared');
 assert.deepEqual(f.send('start'),{word:'start',started:false,'already-sampling':true});
 const o=f.send('report');assert.equal(o.report.active,true);assert.equal(o.report.counters.samples,1);
 assert.equal(fixture({noWorld:true}).send('start'),'Aux');
 assert.match(fixture({netMode:1}).send('start').error,/standalone range/);
});

test('sampling: every 50 ms, each link of the chain in its own column, times in order',()=>{
 const f=fixture();const w=f.world;
 f.send('start');
 f.advance(700);w.fwd=1;w.speed=503.3;
 f.advance(1000);w.active=true;w.machine={active:true,state:'Idle'};
 f.advance(100);w.machine.state='Sprinting';w.tags.add('Ability.Status.Sprinting');w.effects=1;w.speed=650;w.maxSpeed=650;
 f.advance(1100);w.active=false;w.machine={active:false,state:'Idle'};w.tags.clear();w.effects=0;w.speed=503.3;w.maxSpeed=503.3;
 f.advance(400);w.fwd=0;w.speed=0;
 f.advance(500);
 const {first,rows:raw}=allRows(f);
 const rows=rowsOf(f,{columns:first.columns,rows:raw});
 assert.equal(rows.length,77,'one at start and one per 50 ms for 3800 ms');
 assert.ok(rows.every((r,i)=>i===0||r.ms-rows[i-1].ms===50),'50 ms apart');
 const at=ms=>rows.find(r=>r.ms>=ms);
 assert.deepEqual([at(500).fwd,at(500).speed,at(500).ability,at(500)['ability-active'],at(500)['machine-state']],[0,0,'hold',0,'none']);
 assert.deepEqual([at(1750)['ability-active'],at(1750)['machine-active'],at(1750)['machine-state'],at(1750).sprinting],[1,1,'idle',0]);
 const s=at(2000);
 assert.deepEqual([s.fwd,s.speed,s['max-speed'],s.sprinting,s['sprint-effects'],s['machine-state'],s.walking,s['block-sprint'],s.ads,s.firing,s.vaulting,s.jumping,s['wants-crouch']],[1,650,650,1,1,'sprinting',0,0,0,0,0,0,0]);
 assert.deepEqual([at(3100)['machine-state'],at(3100).sprinting,at(3100).speed],['none',0,503.3]);
 assert.equal(first.overview.once['has-tag'],'pawn.hasTag (bundle 8380)');
 assert.deepEqual(first.overview.once.speed,{'max-move-speed':600,'walk-speed-modifier':0.52,'crouch-speed-modifier':0.4,'current-max-speed-modifier':1,'ground-speed':600,'max-speed':503.3,'attribute-max-move-speed':600});
 const ab=first.overview.once.abilities;
 assert.equal(ab.length,2,'the pawn and the avatar state share one system here: listed once');
 assert.deepEqual([ab[1]['input-id'],ab[1].instances[0].sprint],[4,'hold']);
 assert.deepEqual(f.writes,[],'nothing written to a game object');
});

test('the tag read without pawn.hasTag uses the bundle body; a toggle instance; no sprint ability',()=>{
 const f=fixture({noHasTag:true});f.world.tags.add('Ability.Status.Walking');
 const s=f.send('start');
 assert.match(s['has-tag'],/written out/);
 const r=rowsOf(f,{columns:s.columns,rows:[s.first]})[0];
 assert.equal(r.walking,1);assert.equal(r.sprinting,0);
 assert.equal(rowsOf(f,{columns:s.columns,rows:[fixture({toggle:true}).send('start').first]})[0].ability,'toggle');
 const n=fixture({noSprint:true}).send('start');
 const nr=rowsOf(f,{columns:n.columns,rows:[n.first]})[0];
 assert.deepEqual([nr.ability,nr['ability-active'],nr['machine-state']],['none','none','none']);
});

test('the cap: sampling stops at 400 samples and its timer is cleared',()=>{
 const f=fixture();f.send('start');
 f.advance(30000);
 const o=f.send('report').report;
 assert.equal(o.counters.samples,400);assert.equal(o.active,false);assert.equal(o.why,'sample cap');
 assert.equal(f.timers.size,0,'timer cleared');
 assert.equal(allRows(f).rows.length,400);
});

test('a throwing read leaves an error string in its cell, the other cells and the sampling go on',()=>{
 const f=fixture();f.world.fwd=1;f.world.throwAds=true;
 f.send('start');f.advance(200);f.world.throwMachine=true;f.world.active=true;f.advance(100);
 const {first,rows:raw}=allRows(f);const rows=rowsOf(f,{columns:first.columns,rows:raw});
 assert.equal(rows.length,7);
 assert.ok(rows.every(r=>/^error: Error: GetViewStateADSFrac failed/.test(r.ads)&&r.ads.length<=67),'error string, cut short');
 assert.ok(rows.every(r=>r.fwd===1&&r.ability==='hold'),'other reads still answer');
 const last=rows[rows.length-1];
 assert.match(last['machine-active'],/^error: /);assert.match(last['machine-state'],/^error: /);
 assert.equal(first.overview.report.counters['sample-errors'],0);
 assert.ok(first.overview.report.counters['cell-errors']>=7);
 assert.ok(first.overview.report.errors.length>0&&first.overview.report.errors.length<=20);
});

test('an error whose own text throws stays in its cell and never leaves the timer',()=>{
 const f=fixture();f.world.fwd=1;f.world.throwOdd=true;
 f.send('start');
 assert.doesNotThrow(()=>f.advance(300),'no throw out of the timer');
 const {first,rows:raw}=allRows(f);const rows=rowsOf(f,{columns:first.columns,rows:raw});
 assert.equal(rows.length,7);
 assert.ok(rows.every(r=>r.ads==='error: error without readable text'&&r.fwd===1));
 assert.equal(first.overview.report.counters['sample-errors'],0);
});

test('the first collect ends the sampling: later pages come from the same record',()=>{
 const f=fixture();f.send('start');f.advance(1000);
 const a=f.send('collect-0');
 assert.equal(a.active,false);assert.equal(a.overview.report.why,'collected');assert.equal(f.timers.size,0,'timer cleared');
 f.advance(1000);
 const b=f.send('collect-0');
 assert.deepEqual(b.rows,a.rows);assert.equal(b.total,21);
 assert.equal(f.send('stop').report.why,'collected');
});

test('collect pages stay under the reply limit; the cursor; collect-<n>; the overview on page 0 only',()=>{
 const f=fixture();f.world.throwAll=true;
 f.send('start');f.advance(30000);
 const p0=f.send('collect');
 assert.ok(p0.pages>1,'long rows need several pages: '+p0.pages);
 assert.ok(p0.overview&&p0.overview.columns.length===17);
 let total=p0.rows.length;
 for(let p=1;p<p0.pages;p++){const r=f.send('collect');assert.equal(r.page,p);assert.equal(r.overview,undefined);assert.ok(JSON.stringify(r).length<49000,'page '+p);total+=r.rows.length;}
 assert.ok(JSON.stringify(p0).length<49000);
 assert.equal(total,400);
 assert.equal(f.send('collect').rows.length,0,'past the end: empty');
 assert.deepEqual(f.send('collect-1').rows,f.send('collect-1').rows);
 assert.equal(f.send('collect-0').page,0);
});

test('stop: the timer goes, the global is removed, the record is answered once; collect after stop is not started',()=>{
 const f=fixture();f.send('start');f.advance(500);
 const s=f.send('stop');
 assert.deepEqual(s.stopped,{why:'stopped by the stage'});assert.equal(s.removed,true);
 assert.equal(s.report.active,false);assert.equal(s.report.counters.samples,11);
 assert.equal(f.ctx.sprintFacts,undefined);assert.equal(f.timers.size,0);
 assert.deepEqual(f.send('collect'),{word:'collect',error:'not started'});
 assert.deepEqual(f.send('stop'),{word:'stop',error:'not started'});
 assert.equal(f.send('start').started,true,'a new start after stop');
});

test('the range left: sampling ends by itself',()=>{
 const f=fixture({otherController:true});f.send('start');f.advance(100);
 const o=f.send('report').report;
 assert.equal(o.active,false);assert.match(o.why,/range was left/);assert.equal(f.timers.size,0);
});

module.exports={fixture};
