'use strict';
// Offline check of mod/probe/trap-watch.js, on the same stand-in world as
// tools/test-trap-state-machine.cjs (the trap's own script run on restated state
// machine pieces). It shows that the watch records a trap's states with times, the
// component facts when they change, the delegate kinds once, pages its reply, and
// changes nothing. It cannot say what the real components report.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const watchSource=fs.readFileSync(path.join(root,'mod/probe/trap-watch.js'),'utf8');
const {fixture}=require('./test-trap-state-machine.cjs');
const watch=(f,word)=>f.send(word,watchSource);

test('start, a trap through its states with the candidate, collect, stop',()=>{
 const f=fixture();
 assert.deepEqual(watch(f,'start'),{word:'start',started:true,version:1,'watch-ms':300000,'traps-now':0});
 f.send('install-overlap');
 const t=f.placeTrap();
 f.tick(2);
 t.ActorSM.Inactive.ActivationTimer.fire();f.tick(2);
 t.DetonationOverlapComponent.OnBeginOverlap.Broadcast(f.dummy);f.tick(2);
 t.ActorSM.Triggered.DetonationTimer.fire();f.tick(2);
 const page=watch(f,'collect');
 assert.equal(page.pages,1);assert.equal(page.done,true);
 const trap=page.items.find(i=>i.kind==='trap');
 // The watch looks first (its timer was set first), so it sees the trap once before the candidate starts it.
 assert.deepEqual(trap.rows.map(r=>r.slice(1)),[[0,'none'],[1,'inactive'],[1,'active'],[1,'triggered'],[0,'gone']],'the running flag is part of pass term 4');
 assert.ok(trap.rows.every((r,i)=>i===0||r[0]>=trap.rows[i-1][0]),'times in order');
 assert.deepEqual(trap.once.delegates,{'out-of-health':'multicast','detonation-begin':'multicast','detonation-end':'multicast','ability-overlap-begin':'multicast','visibility-begin':'multicast'});
 assert.equal(trap.once['dummy-team'],1);assert.equal(trap.once['body-team'],0);assert.equal(trap.once['dummy-player-pawn'],true);
 assert.equal(trap.once['detonation-radius'],250);
 const lastFacts=trap.facts[trap.facts.length-1];
 assert.equal(lastFacts['slow-collision'],1,'the Triggered state turned the slow capsule on');
 assert.equal(lastFacts['sphere-collision'],1);
 assert.equal(lastFacts['dummy-cm'],100);
 assert.ok(trap.facts.length>=2&&trap.facts.length<=6,'facts only when they change');
 const overview=page.items[0].report;
 assert.equal(overview.counters['traps-seen'],1);assert.equal(overview.counters['state-changes'],3,'none to inactive, active, triggered; gone is a row, not a change');
 assert.ok(f.record.marks.includes('watch trap 0 triggered'));
 const stopped=watch(f,'stop');
 assert.equal(stopped.report.active,false);
 assert.deepEqual(watch(f,'start').started,true,'a new start after a stop');
});
test('without the candidate the watch shows the fault: the machine stays at none',()=>{
 const f=fixture();watch(f,'start');f.placeTrap();f.tick(10);
 const trap=watch(f,'collect').items.find(i=>i.kind==='trap');
 assert.deepEqual(trap.rows.map(r=>r.slice(1)),[[0,'none']]);
});
test('it changes nothing: no machine started, no function replaced, other actors ignored',()=>{
 const f=fixture();
 const before=f.activeProto.onConfigure;
 watch(f,'start');
 const other=Object.assign(new f.ASpectreOverlapActor(),{ActorSM:{IsActive:()=>{throw new Error('must not be read');}}});
 f.actors.push(other);
 const t=f.placeTrap();f.tick(5);
 assert.equal(t.ActorSM.IsActive(),false);assert.equal(f.activeProto.onConfigure,before);
 assert.deepEqual(watch(f,'report').report.errors,[]);
});
test('words: not started, collect-n, already watching; refuses outside the standalone range; Aux without a world',()=>{
 const f=fixture();
 assert.deepEqual(watch(f,'collect'),{word:'collect',error:'not started'});
 watch(f,'start');
 assert.equal(watch(f,'start')['already-watching'],true);
 assert.equal(watch(f,'collect-0').page,0);
 assert.match(watch(fixture({netMode:1}),'start').error,/standalone range/);
 assert.equal(watch(fixture({noWorld:true}),'start'),'Aux');
});
test('the probe text uses no forbidden local names',()=>{
 const code=watchSource.slice(watchSource.indexOf('(function(){'));
 for(const bad of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b(const|let|var)\\s+'+bad+'\\b|[,(]\\s*'+bad+'\\s*(=>|[,)])').test(code),bad);
 assert.ok(!/\.size\b|\.listeners\b/.test(code));
});
