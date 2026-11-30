'use strict';
// Offline check of mod/candidate/fixed-tick-movement.js on stand-ins: the controller, its two
// avatar bodies, their movement components and movement states, the net mode, the fixed-tick
// library. It shows the three words, the guards (net mode, controller, merged mode, avatar count),
// a word that is refused, a state that does not take the write, a body whose reads throw, that
// 'report' writes nothing, that 'on'/'off' write nothing but the one property, and that every
// reply parses. Every game object is a Proxy that records each property set.
// ENV FIXED_TICK_MOVEMENT=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.FIXED_TICK_MOVEMENT||path.join(root,'mod/candidate/fixed-tick-movement.js'),'utf8');
const KEY='^ABCEV9TQHm60E+JETnxhPlGLe';

function fixture(opt={}){
 const writes=[];
 const guard=(label,o,extra={})=>new Proxy(o,{
  set(t,k,v){writes.push([label,String(k),v]);if(extra.refuse&&k===KEY)return true;t[k]=v;return true;},
  get(t,k,r){if(extra.throwOn&&extra.throwOn.includes(k))throw new Error(label+' '+String(k)+' unreadable');return Reflect.get(t,k,r);},
 });
 const body=(i)=>{
  const name='[BP_Spectre_Player_C_'+i+' - <<ASpectrePlayerPawn>>]';
  const throwing=opt.throwBody===i;
  const state=guard('state-'+i,{[KEY]:opt.start===undefined?true:opt.start,OtherFlag:7},{refuse:opt.refuse===i||opt.refuse==='all',throwOn:throwing?[KEY]:[]});
  const movement=guard('movement-'+i,{SpectreMovementState:state,GetMovementStateLocation:()=>({X:10*i+0.123,Y:-5,Z:90})});
  const pawn=guard('pawn-'+i,{Role:3,SpectreMovement:movement,toString:()=>name,HasFixedTickAuthority:()=>true,
   K2_GetActorLocation:()=>{if(throwing)throw new Error('location unreadable');return {X:10*i,Y:-5,Z:90};}});
  return {pawn,state};
 };
 const count=opt.avatars===undefined?2:opt.avatars;
 const bodies=[];for(let i=0;i<count;i++)bodies.push(body(i));
 const pawns=bodies.map(b=>b.pawn);
 const ps=guard('player-state',{getAvatarPawns:()=>pawns.slice()});
 const pc=guard('controller',{Role:3,PlayerState:ps,toString:()=>opt.controllerName||'[BP_ShootingRangeController_C_1 - <<APlayerController>>]',K2_GetPawn:()=>pawns[opt.possessed===undefined?0:opt.possessed]});
 const timers=[];
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>{if(opt.netModeThrows)throw new Error('no world');return opt.netMode===undefined?0:opt.netMode;}},
  LibFixedTick:{GetCurrentFrame:who=>{if(opt.frameThrows)throw new Error('frame unreadable');return who===pawns[0]?4321:-1;}},
  setInterval:()=>{timers.push('interval');return 1;},setTimeout:()=>{timers.push('timeout');return 1;},
  JSON,Math,String,Number,Array,Object,Error,
 };
 if(!opt.noWorld)ctx.GWorld={};
 ctx.global=ctx;
 if(opt.merged)ctx.Merged=true;
 vm.createContext(ctx);
 const raw=word=>{ctx.scriptStageWord=word;return vm.runInContext(source,ctx);};
 const send=word=>{const t=raw(word);assert.equal(typeof t,'string','the reply is a string');return JSON.parse(t);};
 return {ctx,writes,send,raw,bodies,pawns,timers};
}
const gameWrites=f=>f.writes;

test('report: both bodies read, the possessed one marked, the frame read, nothing written',()=>{
 const f=fixture();
 const r=f.send('report');
 assert.equal(r.word,'report');assert.equal(r.refused,undefined);
 assert.equal(r['net-mode'],0);
 assert.equal(r.controller.role,3);assert.match(r.controller.name,/ShootingRangeController/);
 assert.equal(r.bodies.length,2);
 assert.deepEqual(r.bodies.map(b=>b.possessed),[true,false]);
 assert.deepEqual(r.bodies.map(b=>b.value),[true,true]);
 assert.deepEqual(r.bodies.map(b=>b['value-type']),['boolean','boolean']);
 assert.deepEqual(r.bodies.map(b=>b['fixed-tick-authority']),[true,true]);
 assert.deepEqual(r.bodies[1]['actor-location'],[10,-5,90]);
 assert.deepEqual(r.bodies[1]['state-location'],[10.12,-5,90]);
 assert.equal(r.bodies[0].role,3);assert.match(r.bodies[0].name,/BP_Spectre_Player_C_0/);
 assert.equal(r['fixed-frame'],4321);
 assert.deepEqual(r.problems,[]);
 assert.deepEqual(gameWrites(f),[],'report writes nothing');
 assert.deepEqual(f.timers,[],'no timer');
 assert.equal(f.ctx.scriptStageWord,undefined,'the word is taken once');
});

test('no word is the report, and writes nothing',()=>{
 const f=fixture({start:false});
 const r=f.send('');
 assert.equal(r.word,'report');assert.deepEqual(r.bodies.map(b=>b.value),[false,false]);
 assert.deepEqual(gameWrites(f),[]);
});

test('off: false on every body, before and after per body, only the one property written',()=>{
 const f=fixture({possessed:1});
 const r=f.send('off');
 assert.equal(r.word,'off');assert.equal(r.written,false);assert.equal(r['all-took'],true);
 assert.equal(r.bodies.length,2);
 for(const b of r.bodies){assert.equal(b.before,true);assert.equal(b.after,false);assert.equal(b.took,true);assert.equal(b.wrote,true);assert.equal(b['after-type'],'boolean');}
 assert.deepEqual(r.bodies.map(b=>b.possessed),[false,true]);
 assert.deepEqual(f.bodies.map(b=>b.state[KEY]),[false,false]);
 assert.deepEqual(gameWrites(f),[['state-0',KEY,false],['state-1',KEY,false]]);
 assert.equal(f.bodies[0].state.OtherFlag,7);
 assert.deepEqual(f.timers,[]);
});

test('on: true on every body, the same way (the control)',()=>{
 const f=fixture({start:false});
 const r=f.send('on');
 assert.equal(r.word,'on');assert.equal(r.written,true);assert.equal(r['all-took'],true);
 for(const b of r.bodies){assert.equal(b.before,false);assert.equal(b.after,true);assert.equal(b.took,true);}
 assert.deepEqual(f.bodies.map(b=>b.state[KEY]),[true,true]);
 assert.deepEqual(gameWrites(f),[['state-0',KEY,true],['state-1',KEY,true]]);
});

test('off then on then report: the values follow',()=>{
 const f=fixture();
 f.send('off');assert.deepEqual(f.send('report').bodies.map(b=>b.value),[false,false]);
 f.send('on');assert.deepEqual(f.send('report').bodies.map(b=>b.value),[true,true]);
});

test('guard: a net mode other than standalone is refused, nothing written',()=>{
 for(const netMode of [1,2,3]){
  const f=fixture({netMode});
  for(const w of ['off','on','report']){const r=f.send(w);assert.equal(r.refused,'not standalone');assert.equal(r['net-mode'],netMode);}
  assert.deepEqual(gameWrites(f),[]);
 }
 const g=fixture({netModeThrows:true});
 const r=g.send('off');assert.equal(r.refused,'net mode unreadable');assert.equal(r.problems.length,1);
 assert.deepEqual(gameWrites(g),[]);
});

test('guard: a controller that is not the shooting range\'s is refused, nothing written',()=>{
 const f=fixture({controllerName:'[BP_MatchController_C_1 - <<APlayerController>>]'});
 const r=f.send('off');
 assert.equal(r.refused,'not the shooting range controller');
 assert.deepEqual(gameWrites(f),[]);
});

test('guard: the merged mode is refused, nothing written',()=>{
 const f=fixture({merged:true});
 assert.equal(f.send('on').refused,'merged mode');
 assert.deepEqual(gameWrites(f),[]);
});

test('guard: not exactly two avatars is refused, nothing written',()=>{
 for(const avatars of [0,1,3]){
  const f=fixture({avatars,possessed:0});
  const r=f.send('off');
  assert.equal(r.refused,'exactly two avatars required');assert.equal(r.avatars,avatars);
  assert.deepEqual(gameWrites(f),[]);
 }
});

test('an unknown word is refused and writes nothing; no world gives Aux',()=>{
 const f=fixture();
 const r=f.send('Off');assert.equal(r.refused,'unknown word');assert.equal(r.word,'Off');
 assert.equal(f.send('install').refused,'unknown word');
 assert.deepEqual(gameWrites(f),[]);
 assert.equal(fixture({noWorld:true}).raw('off'),'Aux');
});

test('a state that does not take the write is took:false, the other body still written',()=>{
 const f=fixture({refuse:1});
 const r=f.send('off');
 assert.equal(r.bodies[0].took,true);
 assert.equal(r.bodies[1].wrote,true);assert.equal(r.bodies[1].after,true);assert.equal(r.bodies[1].took,false);
 assert.equal(r['all-took'],false);
 const all=fixture({refuse:'all',start:false}).send('on');
 assert.deepEqual(all.bodies.map(b=>b.took),[false,false]);assert.equal(all['all-took'],false);
});

test('a body whose reads throw: errors collected, nothing thrown, the other body handled',()=>{
 const f=fixture({throwBody:0,frameThrows:true});
 let t;assert.doesNotThrow(()=>{t=f.raw('report');});
 const r=JSON.parse(t);
 assert.equal(r.bodies[0].value,'error');assert.equal(r.bodies[0]['value-type'],'error');
 assert.equal(r.bodies[0]['actor-location'],'error');
 assert.equal(r.bodies[1].value,true);
 assert.equal(r['fixed-frame'],'error');
 assert.ok(r.problems.some(p=>/body-0 value/.test(p)));assert.ok(r.problems.some(p=>/fixed-frame/.test(p)));
 assert.deepEqual(gameWrites(f),[]);
 const g=fixture({throwBody:1});
 let u;assert.doesNotThrow(()=>{u=g.raw('off');});
 const o=JSON.parse(u);
 assert.equal(o.bodies[0].took,true);
 assert.equal(o.bodies[1].before,'error');assert.equal(o.bodies[1].after,'error');assert.equal(o.bodies[1].took,false);
 assert.equal(o['all-took'],false);
 assert.ok(o.problems.some(p=>/body-1 after/.test(p)));
 assert.deepEqual(gameWrites(g),[['state-0',KEY,false],['state-1',KEY,false]],'only the one property, even on the failing body');
});

test('every reply of every word and refusal is one JSON string that parses',()=>{
 const cases=[[{},'report'],[{},'off'],[{},'on'],[{},''],[{},'x'],[{netMode:1},'off'],[{merged:true},'off'],[{avatars:1},'on'],
  [{controllerName:'x'},'report'],[{throwBody:0},'off'],[{refuse:0},'on'],[{netModeThrows:true},'report']];
 for(const [opt,word] of cases){
  const t=fixture(opt).raw(word);
  assert.equal(typeof t,'string');
  const r=JSON.parse(t);
  assert.ok(Array.isArray(r.problems),'problems in every reply: '+word);
  assert.equal(typeof r.word,'string');
 }
});

test('the property written is the one the setup step writes',()=>{
 const setup=fs.readFileSync(path.join(root,'mod/configure-native-local.js'),'utf8');
 const own=fs.readFileSync(process.env.FIXED_TICK_MOVEMENT||path.join(root,'mod/candidate/fixed-tick-movement.js'),'utf8');
 assert.ok(own.includes("const KEY='"+KEY+"';"));
 // The setup writes it today, or (after tools/pending/v65-fixed-tick-movement-setup.patch) names it in a comment.
 assert.ok(setup.includes(KEY));
});
