'use strict';
// Offline check of mod/candidate/dummy-client-copy.js behind the real
// mod/restore-local-dummy-lifecycle.js (version 3), against stand-ins for the game:
// dummy pawns whose Role is a recorded property, an avatar state whose health
// callback is the adapter's own binding, an OnDeathBP that does what
// tools/LocalDeathPresentation.h describes (with the bridge's piece on: the first
// entry is remembered and the graph runs at the next bridge tick, inside the death
// routine; with it off: the graph runs inside the call), and fake timers. It proves
// what the candidate writes, when, to which pawn, and that it puts back what it
// changed; it cannot say what the running game does with Role 1 (that needs the
// proposed runs, tools/pending/death/candidate-shown.md).
// ENV DUMMY_CLIENT_COPY=<file> runs the same checks on another copy.
// The last test breaks the candidate on purpose in twelve ways; each break must be
// caught by at least one of the checks.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const candidatePath=process.env.DUMMY_CLIENT_COPY||path.join(root,'mod/candidate/dummy-client-copy.js');
const SOURCE=fs.readFileSync(candidatePath,'utf8');
const LIFECYCLE=fs.readFileSync(path.join(root,'mod/restore-local-dummy-lifecycle.js'),'utf8');

function world(options={}){
 const log=[];let now=1000000;let nextTimer=1;const timers=new Map();const escaped=[];
 const pc={toString:()=>'[BP_ShootingRangeController_C_1]'};
 const avatarCallbacks=[];
 let dummyCount=0;
 const dummies=[];
 const avatar={toString:()=>'[BP_SpectreAvatarState_C_20]',hp:100,pawn:null,
  getHealth(){return this.hp;},getPawn(){return this.pawn;},
  AddCallback_AttributeChanged(name,f){avatarCallbacks.push(f);return avatarCallbacks.length;},
  RemoveCallback_AttributeChanged(name,h){avatarCallbacks[h-1]=null;}};
 function graph(p){log.push(['graph',p.name,p.roleRaw]);p.bIsDead=true;}
 const bridge={on:options.bridgeOff?false:true,pending:[],done:new Set()};
 function makeDummy(extra={}){
  const n=++dummyCount;
  const p={name:'dummy-'+n,roleRaw:extra.role===undefined?3:extra.role,writes:[],bIsDead:false,pendingKill:false,
   Spawner:{bAllowBotDeath:true},AvatarState:avatar,
   toString(){return '[BP_Spectre_Bot_ShootingRange_Dummy_C_'+n+' - <<ASpectrePlayerPawn>>]';},
   GetRemoteRole(){return 1;},
   OnDeathBP(){
    log.push(['OnDeathBP',this.name,this.roleRaw]);
    if(bridge.on&&!bridge.done.has(this)){bridge.pending.push(this);return;}
    graph(this);
   }};
  Object.defineProperty(p,'Role',{enumerable:true,get(){if(extra.throwOnGet)throw new Error('Role cannot be read');return p.roleRaw;},
   set(v){if(extra.throwOnSet)throw new Error('Role cannot be written');p.writes.push([now,v]);if(!extra.ignoreSet)p.roleRaw=v;log.push(['write',p.name,v]);}});
  dummies.push(p);
  if(!extra.notCurrent)avatar.pawn=p;
  return p;
 }
 const ctx={JSON,Date:{now:()=>now},Object,Array,String,Error,Math,Number,Map,Set,
  GWorld:{},LocalRangeController:pc,netMode:0,
  LibJavascript:{GetNetMode:()=>ctx.netMode},
  LibGameplay:{GetPlayerController:()=>pc,GetAllActorsOfClass(w,cls){
   if(ctx.scanThrows)throw new Error('scan failed');
   return {OutActors:dummies.filter(d=>!d.removed)};}},
  BP_Spectre_Bot_ShootingRange_Dummy_C:{},
  UJavascriptLibrary:{IsPendingKill:o=>!!o.pendingKill},
  setInterval(f,ms){const id=nextTimer++;timers.set(id,{f,ms,at:now+ms});return id;},
  clearInterval(id){timers.delete(id);},
  setTimeout(f,ms){const id=nextTimer++;timers.set(id,{f,ms,at:now+ms,once:true});return id;},
  clearTimeout(id){timers.delete(id);},
  scriptStageWord:''};
 ctx.global=ctx;
 vm.createContext(ctx);
 const first=makeDummy(options.firstDummy||{});
 const api={ctx,log,dummies,avatar,bridge,escaped,first,makeDummy,timers,
  run(word,src){ctx.scriptStageWord=word;const out=vm.runInContext(src||SOURCE,ctx);return typeof out==='string'&&out.startsWith('{')?JSON.parse(out):out;},
  hit(hp){const prev=avatar.hp;avatar.hp=hp;for(const f of avatarCallbacks.slice())if(f)f(hp,prev);},
  advance(ms){
   const end=now+ms;
   for(;;){
    let next=null;for(const [id,t] of timers)if(t.at<=end&&(!next||t.at<next[1].at))next=[id,t];
    if(!next)break;
    now=next[1].at;
    if(next[1].once)timers.delete(next[0]);else next[1].at=now+next[1].ms;
    try{next[1].f();}catch(e){escaped.push(String(e));}
   }
   now=end;
  },
  // The bridge's 50 ms delivery: the death routine for each remembered pawn, with its own event call.
  bridgeTick(){
   const list=bridge.pending.splice(0);
   for(const p of list){log.push(['routine',p.name,p.roleRaw]);bridge.done.add(p);graph(p);}
  },
  // The range's own respawn 1.5 s later: a new pawn on the same avatar state, health back to 100.
  respawn(extra){const old=avatar.pawn;old.pendingKill=true;old.removed=true;avatar.hp=100;return makeDummy(extra);},
  now:()=>now};
 if(!options.noLifecycle){
  const r=vm.runInContext(LIFECYCLE,ctx);
  assert.equal(JSON.parse(r).installed,true);
 }
 return api;
}
// The six shots of the range's hitsetup, as in death65b (hp 100 -> 91 -> 82 -> 72 -> 46 -> 20 -> 0).
const SHOTS=[91,82,72,46,20,0];

const checks=[
 ['words: Aux without GWorld leaves the word; unknown and empty words',src=>{
  const w=world();
  delete w.ctx.GWorld;
  w.ctx.scriptStageWord='install-at-death';
  assert.equal(vm.runInContext(src,w.ctx),'Aux');
  assert.equal(w.ctx.scriptStageWord,'install-at-death','the word is for the other context');
  w.ctx.GWorld={};
  const r=w.run('bogus',src);
  assert.equal(r.installed,false);assert.match(r.reason,/unknown word/);
  assert.equal(w.ctx.scriptStageWord,'','the word is cleared');
  assert.deepEqual(w.run('',src),{installed:false});
  assert.deepEqual(w.run('report',src),{installed:false});
  assert.equal(w.ctx.dummyClientCopy,undefined);
 }],
 ['at-death, bridge on: no living dummy touched; the dying one gets Role 1 after the adapter call, before the routine',src=>{
  const w=world();
  const r=w.run('install-at-death',src);
  assert.equal(r.installed,true);assert.equal(r.mode,'at-death');assert.equal(r.writes,0);
  for(const hp of SHOTS.slice(0,5)){w.hit(hp);w.advance(100);w.bridgeTick();}
  assert.equal(w.first.roleRaw,3,'living dummy untouched');assert.equal(w.first.writes.length,0);
  w.hit(0);
  // OnDeathBP was called under Role 3; the write followed in the same call.
  const i=w.log.findIndex(e=>e[0]==='OnDeathBP');
  assert.deepEqual(w.log[i],['OnDeathBP','dummy-1',3]);
  assert.deepEqual(w.log[i+1],['write','dummy-1',1]);
  w.advance(50);w.bridgeTick();
  assert.deepEqual(w.log.find(e=>e[0]==='routine'),['routine','dummy-1',1]);
  assert.deepEqual(w.log.find(e=>e[0]==='graph'),['graph','dummy-1',1]);
  const rep=w.run('report',src);
  assert.equal(rep['deaths-seen'],1);assert.equal(rep.writes,1);assert.equal(rep.attached,true);assert.equal(rep.stopped,null);
  const d=rep.deaths[0];
  assert.equal(d['role-before'],3);assert.equal(d['role-after'],1);assert.equal(d['graph-ran-in-call'],0);
  assert.equal(d.write,'written');assert.equal(d.called,'OnDeathBP by the lifecycle adapter');assert.equal(d.hp,0);
  assert.equal(rep.changed.length,1);assert.equal(rep.changed[0]['role-before'],3);assert.equal(rep.changed[0]['role-now'],1);
  // The next dummy, alive, is never touched in this mode.
  const next=w.respawn();
  w.advance(5000);
  w.hit(91);w.hit(82);
  assert.equal(next.roleRaw,3);assert.equal(next.writes.length,0);
  assert.equal(w.run('report',src).writes,1);
  // The adapter's own result passes through unchanged.
  assert.equal(w.ctx.localDummyLifecycle.onDamage(next),'No death transition');
  assert.equal(w.escaped.length,0);
 }],
 ['at-death, bridge off: the graph runs in the call under Role 3, then the write',src=>{
  const w=world({bridgeOff:true});
  w.run('install-at-death',src);
  for(const hp of SHOTS)w.hit(hp);
  assert.deepEqual(w.log.filter(e=>e[0]!=='write'),[['OnDeathBP','dummy-1',3],['graph','dummy-1',3]]);
  assert.equal(w.first.roleRaw,1);
  const d=w.run('report',src).deaths[0];
  assert.equal(d['graph-ran-in-call'],1);assert.equal(d['role-after'],1);
 }],
 ['at-death: a second death call for the same pawn writes nothing more',src=>{
  const w=world({bridgeOff:true});
  w.run('install-at-death',src);
  w.hit(0);
  w.first.bIsDead=false;w.avatar.hp=5;w.hit(0);   // the adapter's call again for the same pawn
  const rep=w.run('report',src);
  assert.equal(rep.writes,1);assert.equal(rep['already-changed'],1);assert.equal(w.first.writes.length,1);
 }],
 ['from-start: the living dummy and each new one get Role 1; hits and the death still go through',src=>{
  const w=world();
  const r=w.run('install-from-start',src);
  assert.equal(r.installed,true);assert.equal(r.writes,1);assert.equal(w.first.roleRaw,1);
  assert.equal(r.changed[0]['role-before'],3);assert.equal(r.changed[0]['role-after'],1);assert.equal(r.changed[0].why,'seen by the scan');
  for(const hp of SHOTS){w.hit(hp);w.advance(100);}
  assert.equal(w.log.filter(e=>e[0]==='OnDeathBP').length,1,'the death call is still made');
  assert.deepEqual(w.log.find(e=>e[0]==='OnDeathBP'),['OnDeathBP','dummy-1',1]);
  w.bridgeTick();
  assert.deepEqual(w.log.find(e=>e[0]==='routine'),['routine','dummy-1',1]);
  const next=w.respawn();
  assert.equal(next.roleRaw,3);
  w.advance(200);
  assert.equal(next.roleRaw,1,'seen within one scan');
  const rep=w.run('report',src);
  assert.equal(rep.writes,2);assert.equal(rep['deaths-seen'],1);assert.equal(rep.deaths[0].write,null);
  assert.equal(rep['scan-running'],true);assert.ok(rep.scans>=2);
  assert.equal(w.escaped.length,0);
 }],
 ['from-start: a dummy not yet seen by the scan is written before the adapter call',src=>{
  const w=world();
  w.run('install-from-start',src);
  w.hit(0);w.bridgeTick();
  const next=w.respawn();
  w.hit(0);                       // dies before the next scan
  assert.deepEqual(w.log.filter(e=>e[1]===next.name).slice(0,2),[['write',next.name,1],['OnDeathBP',next.name,1]]);
 }],
 ['only a Role-3 dummy is written',src=>{
  const w=world({firstDummy:{role:2}});
  const r=w.run('install-from-start',src);
  assert.equal(r.writes,0);assert.equal(w.first.roleRaw,2);
  assert.equal(w.run('report',src)['not-role-3'],1);
 }],
 ['a dummy that is already gone is not written and not put back',src=>{
  const w=world();
  w.first.pendingKill=true;
  const r=w.run('install-from-start',src);
  assert.equal(r.writes,0);assert.equal(w.first.writes.length,0);
  w.ctx.dummyClientCopy.dispose('test');
  const w2=world();
  w2.run('install-from-start',src);
  assert.equal(w2.first.roleRaw,1);
  w2.first.pendingKill=true;
  const out=w2.run('remove',src);
  assert.equal(out.gone,1);assert.equal(out.restored,0);assert.equal(w2.first.writes.length,1);
 }],
 ['a throwing property: it stops acting, says so, and the adapter call still passes',src=>{
  const w=world({firstDummy:{throwOnSet:true}});
  const r=w.run('install-from-start',src);
  assert.equal(r.installed,true);assert.equal(r.acting,false);assert.match(r.stopped.reason,/error/);
  assert.match(r.errors[0],/Role cannot be written/);
  assert.equal(w.timers.size,0,'no scan timer after the error');
  for(const hp of SHOTS)w.hit(hp);
  assert.equal(w.log.filter(e=>e[0]==='OnDeathBP').length,1,'the adapter still makes its call');
  const next=w.respawn();
  w.advance(1000);w.hit(0);
  assert.equal(next.writes.length,0,'nothing written after the error');
  assert.equal(w.escaped.length,0);
  const w2=world({firstDummy:{throwOnGet:true}});
  w2.run('install-at-death',src);
  assert.doesNotThrow(()=>w2.hit(0));
  assert.equal(w2.log.filter(e=>e[0]==='OnDeathBP').length,1);
  const rep=w2.run('report',src);
  assert.equal(rep.acting,false);assert.ok(rep.errors.length>=1);
 }],
 ['a write that does not take stops it',src=>{
  const w=world({firstDummy:{ignoreSet:true}});
  const r=w.run('install-from-start',src);
  assert.equal(r.acting,false);assert.match(r.stopped.reason,/did not take/);
 }],
 ['a scan that throws ends the timer and nothing escapes it',src=>{
  const w=world();
  w.run('install-from-start',src);
  w.ctx.scanThrows=true;
  w.advance(1000);
  assert.equal(w.escaped.length,0);
  const rep=w.run('report',src);
  assert.equal(rep.acting,false);assert.equal(rep['scan-running'],false);assert.match(rep.errors[0],/scan/);
 }],
 ['remove: puts back every dummy it changed that is still in the world, dead ones too; unwraps, disposes',src=>{
  const w=world();
  const original=w.ctx.localDummyLifecycle.onDamage;
  w.run('install-at-death',src);
  assert.notEqual(w.ctx.localDummyLifecycle.onDamage,original);
  w.hit(0);w.bridgeTick();
  assert.equal(w.first.roleRaw,1);
  const out=w.run('remove',src);
  assert.equal(out.disposed,true);assert.equal(out.unwrapped,true);assert.equal(out['restored-dead'],1);assert.equal(out.restored,1);
  assert.equal(w.first.roleRaw,3,'a dead body still in the world does not stay a client copy (second reading)');
  assert.equal(w.ctx.localDummyLifecycle.onDamage,original,'exactly what was replaced is back');
  assert.equal(w.ctx.dummyClientCopy,null);
  assert.deepEqual(w.run('remove',src),{disposed:false});
  // from-start: the living one goes back to 3, the timer ends.
  const w2=world();
  w2.run('install-from-start',src);
  const o2=w2.run('remove',src);
  assert.equal(o2.restored,1);assert.equal(w2.first.roleRaw,3);assert.equal(w2.timers.size,0);
  // A Role changed by someone else since is left; a wrapper put over this one is left in place.
  const w3=world();
  w3.run('install-from-start',src);
  w3.first.roleRaw=2;
  const life=w3.ctx.localDummyLifecycle,mine=life.onDamage;
  const over=function(d){return mine.call(this,d);};
  life.onDamage=over;
  const o3=w3.run('remove',src);
  assert.equal(o3['changed-since'],1);assert.equal(o3.unwrapped,false);assert.equal(life.onDamage,over);
  assert.equal(w3.first.roleRaw,2);
  w3.hit(0);
  assert.equal(w3.log.filter(e=>e[0]==='OnDeathBP').length,1,'the left wrapper passes through');
 }],
 ['second reading: a dead body the range did not remove is counted as lingering and put back by remove',src=>{
  const w=world();
  w.run('install-at-death',src);
  for(const hp of SHOTS)w.hit(hp);
  w.advance(50);w.bridgeTick();
  assert.equal(w.first.roleRaw,1);
  // The range spawns the next pawn but the old body is not removed (a refused destroy).
  const old=w.avatar.pawn;w.avatar.hp=100;const next=w.makeDummy();
  assert.equal(old.pendingKill,false);
  const rep=w.run('report',src);
  assert.equal(rep['lingering-dead'],1);assert.equal(rep.changed[0]['role-now'],1);
  const out=w.run('remove',src);
  assert.equal(out['restored-dead'],1);assert.equal(old.roleRaw,3);assert.equal(next.roleRaw,3);assert.equal(next.writes.length,0);
  // With the old body removed, nothing lingers.
  const w2=world();
  w2.run('install-at-death',src);
  for(const hp of SHOTS)w2.hit(hp);
  w2.bridgeTick();w2.respawn();
  assert.equal(w2.run('report',src)['lingering-dead'],0);
 }],
 ['double install: the same word is one install; the other word replaces it cleanly',src=>{
  const w=world();
  const original=w.ctx.localDummyLifecycle.onDamage;
  w.run('install-from-start',src);
  const first=w.ctx.localDummyLifecycle.onDamage;
  const again=w.run('install-from-start',src);
  assert.equal(again['already-installed'],true);
  assert.equal(w.ctx.localDummyLifecycle.onDamage,first);
  assert.equal(w.first.writes.length,1);
  const other=w.run('install-at-death',src);
  assert.equal(other.installed,true);assert.equal(other.mode,'at-death');
  assert.equal(other.replaced.restored,1,'the earlier mode put its Role back');
  assert.equal(w.first.roleRaw,3);
  assert.equal(w.timers.size,0,'the earlier scan ended');
  // The new wrapper sits directly on the adapter's own function.
  w.ctx.dummyClientCopy.dispose('test');
  assert.equal(w.ctx.localDummyLifecycle.onDamage,original);
 }],
 ['refusals leave nothing behind',src=>{
  const w=world({noLifecycle:true});
  const r=w.run('install-at-death',src);
  assert.equal(r.installed,false);assert.match(r.reason,/lifecycle/);
  assert.equal(w.ctx.dummyClientCopy,null);assert.equal(w.timers.size,0);
  const w2=world();
  w2.ctx.netMode=1;
  assert.match(w2.run('install-from-start',src).reason,/standalone/);
  w2.ctx.netMode=0;
  w2.ctx.localDummyLifecycle.version=2;
  assert.match(w2.run('install-from-start',src).reason,/version 2/);
  assert.equal(w2.first.writes.length,0);
 }],
];

for(const [name,fn] of checks)test(name,()=>fn(SOURCE));

// Each break: [what, text in the candidate, replacement].
const BREAKS=[
 ['the word is not cleared',"global.scriptStageWord='';","void 0;"],
 ['no Aux answer',"if(typeof GWorld==='undefined')return 'Aux';",""],
 ['at-death writes at every adapter call, living dummies too',"if(mode==='from-start'&&state.acting&&!changed.has(dummy)&&!gone(dummy))","if(state.acting&&!changed.has(dummy)&&!gone(dummy))"],
 ['any Role is overwritten',"if(before!==TODAY){","if(false){"],
 ['remove does not put the Role back',"p.Role=e['role-before'];","void 0;"],
 ['remove leaves a dead body at Role 1 (second reading fault)',"if(roleOf(p)!==CLIENT_COPY){out['changed-since']++;","if(dead){continue;}if(roleOf(p)!==CLIENT_COPY){out['changed-since']++;"],
 ['the report does not count a lingering dead body',"r['lingering-dead']++;","void 0;"],
 ['remove unwraps even when another wrapper is on top',"if(life.onDamage===wrapper){life.onDamage=original;out.unwrapped=true;}","{life.onDamage=original;out.unwrapped=true;}"],
 ['an error does not stop it',"stopActing('error in '+where);","void 0;"],
 ['the scan is not guarded',"}catch(e){fail('scan',e);}","}finally{}"],
 ['the timer callback is not guarded either (with the scan unguarded)',"timer=setInterval(()=>{try{scan();}catch(e){}},SCAN_MS);","timer=setInterval(scan,SCAN_MS);"],
 ['no already-installed answer',"if(existing&&existing.active&&existing.mode===mode","if(false&&existing&&existing.active&&existing.mode===mode"],
 ['the adapter call is skipped once it stopped',"try{result=original.apply(this,arguments);}","try{if(state.acting)result=original.apply(this,arguments);}"],
 ['the adapter result is not passed through',"  return result;\n };","  return 'x';\n };"],
 ['the write is checked against nothing',"if(entry['role-after']!==CLIENT_COPY){","if(false){"],
];
test('every break is caught by at least one check',()=>{
 const missed=[];
 for(const [what,from,to] of BREAKS){
  assert.ok(SOURCE.includes(from),'break text not found: '+what);
  let broken=SOURCE.replace(from,to);
  if(what.startsWith('the timer callback'))broken=broken.replace("}catch(e){fail('scan',e);}","}finally{}");
  let caught=0;
  for(const [,fn] of checks){try{fn(broken);}catch(e){caught++;}}
  if(!caught)missed.push(what);
 }
 assert.deepEqual(missed,[]);
 assert.ok(BREAKS.length>=8);
});
