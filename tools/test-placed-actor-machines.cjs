'use strict';
// Offline check of mod/candidate/placed-actor-machines.js and mod/probe/placed-actor-facts.js.
// Run: node --test tools/test-placed-actor-machines.cjs
//
// The world is the fixture of tools/test-actor-state-machines.cjs (required, not run): the
// drone's and the sentry's classes are the game's own script, cut out of
// runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js and run unchanged,
// on stand-ins for the native machine, operations, delegates and engine libraries. How the
// native machine behaves is INFERRED there (see that file's header); only a run in the game
// can say whether the real one behaves like the stand-in. This file reads that file and the
// setup's machine step and changes neither.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const {fixture}=require('./test-actor-state-machines.cjs');
const candidatePath=process.env.PLACED_MACHINES_CANDIDATE||path.join(root,'mod/candidate/placed-actor-machines.js');
const mine=fs.readFileSync(candidatePath,'utf8');
const probe=fs.readFileSync(path.join(root,'mod/probe/placed-actor-facts.js'),'utf8');
const setupStep=fs.readFileSync(path.join(root,'mod/restore-local-actor-state-machines.js'),'utf8');
const bundlePath=path.join(root,'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js');
const bytes=t=>Buffer.byteLength(t,'utf8');

// Send this candidate (or the probe) with a word; the fixture's own send runs the setup's candidate.
const send=(f,word)=>f.send(word,mine);
const look=(f,word)=>f.send(word,probe);
const drone=(f,extra={})=>f.place('glare-burst',{fields:Object.assign({Role:3},extra.fields||{}),begin:extra.begin});
const rowsOf=f=>send(f,'report').entries['glare-burst'].actors.map(a=>a.rows.map(x=>x[1]));

test('without the candidate the drone never starts (the fault as abil1b measured it)',()=>{
 const f=fixture();const a=drone(f);f.tick(5);
 assert.equal(a.ActorSM.IsActive(),false);assert.equal(a.ActorSM.GetCurrentStateName(),'None');
 assert.deepEqual(f.record.loops,[]);
});

test('install: the drone\'s machine is started once, in ChargingUp, on the authority\'s copy after its begin-play',()=>{
 const f=fixture();const reply=send(f,'install');
 assert.equal(reply.installed,true);assert.equal(reply.candidate,true);assert.equal(reply.version,1);
 assert.deepEqual(reply.entries,{'glare-burst':{grade:'DIRECT','class':'found',first:'ChargingUp'}});
 assert.deepEqual(Object.keys(reply['not-taken']),['arc-sentry']);
 const a=drone(f);f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'ChargingUp');
 f.tick(8);
 assert.deepEqual(a.ActorSM.entered,['ChargingUp'],'started once only');
 const r=send(f,'report');const e=r.entries['glare-burst'];
 assert.deepEqual([e.seen,e.started,e['already-running'],e['earlier-install'],e['start-failed'],e['entered-charging-up'],e.transitions],[1,1,0,0,0,1,0]);
 assert.deepEqual(e.actors[0],{index:0,'seen-ms':e.actors[0]['seen-ms'],started:'here',role:3,rows:[[e.actors[0].rows[0][0],'charging-up']]});
 assert.deepEqual(r.errors,[]);
 assert.ok(f.record.marks.includes('placed glare-burst 0 machine-started'));
 assert.deepEqual(f.record.engineCaught,[]);
 assert.equal(f.context.scriptStageWord,undefined,'the word is taken');
});

test('after the start everything is the drone\'s own: charge 1.25 s with its loop, the flash wave, fly-off, its life span',()=>{
 const f=fixture();send(f,'install');const a=drone(f);f.tick();
 const sm=a.ActorSM;
 assert.equal(sm.ChargingUp.StateTimer.seconds,1.25,'ChargeUpTime (30371, 30261)');
 assert.deepEqual(f.record.loops,['Recon_ChargeFlash'],'ChargeUpLoopName (30380, 30258)');
 sm.ChargingUp.StateTimer.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'Flashing');
 assert.equal(f.record.spawns.length,1,'Flashing\'s own SpawnProjectile (30287-30295)');
 assert.equal(sm.Flashing.StateTimer.armed,true,'its fly-off timer is set (30290; LibMath.Max is a stand-in here, so its value is not checked)');
 sm.Flashing.StateTimer.fire();f.tick();
 assert.equal(sm.GetCurrentStateName(),'FlyingOff');
 assert.equal(a.GetLifeSpan(),1.75,'ShutDownTime (30373, 30324)');
 a.pendingKill=true;f.tick();
 assert.deepEqual(rowsOf(f),[['charging-up','flashing','flying-off','gone']]);
 const e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e['entered-flashing'],e['entered-flying-off'],e.transitions,e.gone],[1,1,2,1]);
 assert.deepEqual(f.record.engineCaught,[]);
});

test('the call is the original\'s own line: ActorSM.activateStateMachine(\'ChargingUp\') in the else of IS_CLIENT in the drone\'s begin-play',()=>{
 const all=fs.readFileSync(bundlePath,'utf8').split(/\r?\n/);
 const at=all.findIndex(l=>l.includes("this.ActorSM.activateStateMachine('ChargingUp');"));
 const starts=all.map((l,i)=>l.includes("activateStateMachine('ChargingUp')")?i+1:0).filter(Boolean);
 assert.deepEqual(starts,[30426,31097],'two such lines: the drone (30426) and the Recon Wing device (31097)');
 assert.equal(at+1,30426);
 assert.match(all[30404],/^\s+ReceiveBeginPlay\(\) \{$/,'30405 is the drone\'s begin-play');
 assert.match(all[30406],/if \(Entry_1\.IS_CLIENT\) \{/,'30407');
 assert.match(all[30424],/^\s+else \{$/,'30425');
 assert.match(all[30364],/^let JS_Recon_ChargeFlash = class JS_Recon_ChargeFlash extends/,'30365, the class it is in');
 assert.match(all[7981],/IS_CLIENT = \(netMode === 0 \|\| netMode === 2 \|\| netMode === 3\)/,'7982: true in net mode 0');
 const m=/const entry=\{key:'glare-burst',grade:'DIRECT',cls:'([^']+)',field:'([A-Za-z]+)',first:'([A-Za-z]+)'/.exec(mine);
 assert.ok(m,'the entry line');
 assert.deepEqual([m[1].split('|').join(''),m[2],m[3]],['JS_Recon_ChargeFlash','ActorSM','ChargingUp']);
 assert.match(mine,/machine\.activateStateMachine\(entry\.first\)/);
 assert.equal((mine.match(/activateStateMachine\(/g)||[]).length,2,'one call (and its mention in the header)');
});

test('Arc Sentry is not taken: a placed sentry stays as it is, and the reply names it',()=>{
 const f=fixture();const reply=send(f,'install');
 assert.equal(typeof reply['not-taken']['arc-sentry'],'string');
 const s=f.place('arc-sentry',{fields:{Role:3}});f.tick(5);
 assert.equal(s.ActorSM.IsActive(),false);
 const r=send(f,'report');
 assert.deepEqual(Object.keys(r.entries),['glare-burst']);
 assert.equal(r.entries['glare-burst'].seen,0,'a sentry is not a drone');
});

test('refusals per actor: role unread, not the authority\'s copy, not begun, no begun test, already running; each counted once',()=>{
 let f=fixture();send(f,'install');
 const noRole=f.place('glare-burst');const remote=drone(f,{fields:{Role:1}});f.tick(4);
 assert.equal(noRole.ActorSM.IsActive(),false);assert.equal(remote.ActorSM.IsActive(),false);
 let e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e['role-unread'],e['not-authority'],e.started],[1,1,0]);
 assert.deepEqual(e.actors.map(a=>[a.started,a.role]),[['role-unread',null],['not-authority',1]]);
 const early=drone(f,{begin:false});f.tick(3);
 assert.equal(early.ActorSM.IsActive(),false);
 assert.equal(send(f,'report').entries['glare-burst']['not-begun'],1);
 f.begin(early);f.tick();
 assert.equal(early.ActorSM.GetCurrentStateName(),'ChargingUp','started once its begin-play has run');
 const running=drone(f);running.ActorSM.activateStateMachine('ChargingUp');f.tick(3);
 assert.deepEqual(running.ActorSM.entered,['ChargingUp']);
 e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e['already-running'],e.started,e['not-begun']],[1,1,1]);
 f=fixture({noBegunTest:true});send(f,'install');const d=drone(f);f.tick(3);
 assert.equal(d.ActorSM.IsActive(),false,'no begun test, no start');
 assert.equal(send(f,'report').entries['glare-burst']['no-begun-test'],1);
});

test('nothing started twice with the setup\'s machine step: both keep the one record of started actors',()=>{
 // The setup's step first (its single-entry word takes the drone), then this candidate.
 let f=fixture();f.send('install-glare-burst');let a=drone(f);f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'ChargingUp');
 send(f,'install');f.tick(3);
 assert.deepEqual(a.ActorSM.entered,['ChargingUp']);
 assert.equal(send(f,'report').entries['glare-burst']['already-running'],1);
 // This candidate first, then the setup's step under that word.
 f=fixture();send(f,'install');a=drone(f);f.tick();
 f.send('install-glare-burst');f.tick(3);
 assert.deepEqual(a.ActorSM.entered,['ChargingUp']);
 assert.equal(f.send('report').entries['glare-burst']['already-running'],1);
 // A machine started here that has ended is not started again, by a new install of either.
 a.ActorSM.ExitStateMachine();
 send(f,'remove');f.send('remove');
 send(f,'install');f.send('install-glare-burst');f.tick(3);
 assert.equal(a.ActorSM.IsActive(),false);
 assert.equal(send(f,'report').entries['glare-burst']['earlier-install'],1);
 assert.equal(f.send('report').entries['glare-burst']['earlier-install'],1);
 const b=drone(f);f.tick(2);
 assert.deepEqual(b.ActorSM.entered,['ChargingUp'],'a new drone is started once, by one of the two');
});

test('the setup\'s machine step stays installed and untouched beside it',()=>{
 const f=fixture();
 const setup=f.send(undefined,setupStep);
 assert.equal(setup.word,'proven::');
 const theirs=f.context.localActorMachines;
 send(f,'install');
 assert.equal(f.context.localActorMachines,theirs);assert.equal(theirs.active,true);
 assert.notEqual(f.context.localPlacedActorMachines,theirs);
 const dz=f.place('dead-zone');const a=drone(f);f.tick(2);
 assert.equal(dz.DistortionFieldSM.GetCurrentStateName(),'Active','the setup\'s step still starts its own entries');
 assert.equal(a.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.deepEqual(send(f,'remove'),{removed:true});
 assert.equal(theirs.active,true);assert.equal(f.context.localActorMachines,theirs);
 assert.equal(f.send('report').entries['glare-burst'],undefined,'the proven set still has no drone entry');
});

test('nothing done when the class or the base is not there, or when the game\'s IS_CLIENT is false',()=>{
 let f=fixture({missing:'glare-burst'});
 assert.deepEqual(send(f,'install'),{installed:false,reason:'class missing','not-taken':{'arc-sentry':'original start not read in the script'}});
 assert.equal(f.ticking(),false);assert.equal(f.context.localPlacedActorMachines,null);
 f=fixture();delete f.context.ASpectreStatefulActor;
 assert.equal(send(f,'install').reason,'list base missing');assert.equal(f.ticking(),false);
 f=fixture();f.context._IS_CLIENT=false;
 const r=send(f,'install');assert.equal(r.installed,false);assert.match(r.reason,/IS_CLIENT is false/);assert.equal(f.ticking(),false);
 f=fixture();f.context._IS_CLIENT=true;assert.equal(send(f,'install')['is-client'],true);
 f=fixture();assert.equal(send(f,'install')['is-client'],null,'not readable: written down as null');
});

test('words: none and \'\' are install, a repeat is already-installed, report, pause, resume, remove, unknown words',()=>{
 let f=fixture();
 assert.deepEqual(send(f,'report'),{installed:false});
 assert.deepEqual(send(f,'remove'),{removed:false});
 assert.deepEqual(send(f,'pause'),{installed:false});
 assert.equal(send(f,undefined).installed,true);
 assert.deepEqual(send(f,''),{installed:true,'already-installed':true});
 assert.deepEqual(send(f,'install'),{installed:true,'already-installed':true});
 assert.deepEqual(send(f,'pause'),{installed:true,enabled:false});
 const a=drone(f);f.tick(3);assert.equal(a.ActorSM.IsActive(),false,'paused: not started');
 assert.deepEqual(send(f,'resume'),{installed:true,enabled:true});f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.deepEqual(send(f,'remove'),{removed:true});
 assert.equal(f.ticking(),false);assert.equal(f.context.localPlacedActorMachines,null);
 assert.equal(a.ActorSM.IsActive(),true,'a machine started keeps running');
 const b=drone(f);f.tick(2);assert.equal(b.ActorSM.IsActive(),false,'after removal a new drone is left alone');
 for(const bad of ['install-all','install-glare-burst','start','collect','stop','Install','arm'])
  assert.deepEqual(fixture().send(bad,mine),{installed:false,reason:'unknown word'},bad);
});

test('outside its range entry nothing is started; refuses outside the standalone range; Aux without a world',()=>{
 const f=fixture({otherController:true});send(f,'install');const a=drone(f);f.tick();
 assert.equal(a.ActorSM.IsActive(),false);assert.equal(f.ticking(),false,'the look stops itself');
 assert.throws(()=>fixture({netMode:1}).send('install',mine),/standalone range/);
 assert.equal(fixture({noWorld:true}).send('install',mine),'Aux');
 const g=fixture();g.context.Merged={};assert.throws(()=>send(g,'install'),/standalone range/);
});

test('errors are caught and counted: a start that throws is not tried again; a list that fails calls nothing gone',()=>{
 let f=fixture();send(f,'install');const a=drone(f);let calls=0;
 a.ActorSM.activateStateMachine=()=>{calls++;throw new Error('refused');};
 assert.doesNotThrow(()=>f.tick(5));
 assert.equal(calls,1);
 let r=send(f,'report');
 assert.equal(r.entries['glare-burst']['start-failed'],1);assert.match(r.errors[0],/start: Error: refused/);
 const o={};f=fixture(o);send(f,'install');const b=drone(f);f.tick();
 o.listThrows=true;f.tick(3);o.listThrows=false;f.tick(2);
 r=send(f,'report');
 assert.deepEqual([r.entries['glare-burst'].seen,r.entries['glare-burst'].started,r.entries['glare-burst'].gone],[1,1,0]);
 assert.deepEqual(b.ActorSM.entered,['ChargingUp']);
 assert.match(r.errors.join(' '),/list: Error: list failed/);
});

test('every reply stays under 8,191 bytes: 45 drones in one visit, the cap of 40 held at once',()=>{
 const f=fixture();const reply=f.send('install',mine);
 assert.ok(bytes(JSON.stringify(reply))<8191);
 const many=[];for(let i=0;i<45;i++)many.push(drone(f));f.tick(2);
 for(let i=0;i<40;i++)assert.equal(many[i].ActorSM.GetCurrentStateName(),'ChargingUp',String(i));
 assert.equal(many[44].ActorSM.IsActive(),false,'over the cap of 40 held at once');
 for(let i=0;i<40;i++)many[i].pendingKill=true;f.tick(2);
 assert.equal(many[44].ActorSM.GetCurrentStateName(),'ChargingUp','started once the others are gone');
 let text=(f.context.scriptStageWord='report',require('node:vm').runInContext(mine,f.context));
 assert.ok(bytes(text)<8191,String(bytes(text)));
 let r=JSON.parse(text);const e=r.entries['glare-burst'];
 assert.deepEqual([e.seen,e.started],[45,45]);assert.ok(e['over-cap']>0);
 assert.equal(e.actors.length,4,'the report keeps the first four actors');
 assert.equal(r.cut,undefined,'an ordinary report needs no cut');
 // Error texts far longer than the step ever keeps (it cuts each to 140 characters): the reply is cut, and says so.
 for(let i=0;i<8;i++)f.context.localPlacedActorMachines.errors.push('é'.repeat(1500));
 text=(f.context.scriptStageWord='report',require('node:vm').runInContext(mine,f.context));
 assert.ok(bytes(text)<8191,String(bytes(text)));
 r=JSON.parse(text);
 assert.deepEqual([r.cut,r['errors-dropped'],r.errors.length,r.entries['glare-burst'].actors.length],[true,8,0,4]);
});

test('it is a candidate: no step list or launcher names it; both scripts fit the script stage',()=>{
 for(const p of ['tools/range-setup-manifest.ps1','tools/start-merged.ps1','mod/restore-local-navigation.js']){
  const t=fs.readFileSync(path.join(root,p),'utf8');
  assert.ok(!t.includes('placed-actor-machines')&&!t.includes('localPlacedActorMachines'),p);
 }
 assert.ok(bytes(mine)<=65535,String(bytes(mine)));assert.ok(bytes(probe)<=65535,String(bytes(probe)));
});

test('the text uses no forbidden local names, and every result label is lower-case or hyphenated',()=>{
 for(const src of [mine,probe]){
  const code=src.slice(src.indexOf('(function(){'));
  for(const bad of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b(const|let|var)\\s+'+bad+'\\b|[,(]\\s*'+bad+'\\s*(=>|[,)])').test(code),bad);
  assert.ok(!/\.size\b|\.listeners\b/.test(code));
 }
 const f=fixture();send(f,'install');drone(f);drone(f,{fields:{Role:1}});f.tick(2);
 const labels=[];const walk=(o,inEntries)=>{if(Array.isArray(o)){o.forEach(x=>walk(x,false));return;}if(o&&typeof o==='object')for(const k of Object.keys(o)){if(!inEntries)labels.push(k);walk(o[k],k==='entries'||k==='not-taken');}};
 walk(send(f,'report'),false);
 for(const k of labels)assert.match(k,/^[a-z0-9-]+$/,k);
});

test('the probe reads, never starts: the drone before and after the candidate, the sentry, missing classes, the reply size',()=>{
 let f=fixture();const a=drone(f);const s=f.place('arc-sentry',{fields:{Role:3}});
 let r=look(f,'anything');
 assert.equal(f.context.scriptStageWord,undefined,'the word is taken');
 assert.equal(r.probe,'placed-actor-facts');assert.equal(r['net-mode'],0);
 assert.deepEqual(r.classes,{'glare-burst':'found','arc-sentry':'found'});
 const d=r.actors.find(x=>x.key==='glare-burst');
 assert.deepEqual([d.role,d.begun,d.machine,d.running,d.state,d.marked],[3,true,true,false,'None',null],'no record of started actors exists before an install: null');
 assert.deepEqual(d.values,{ChargeUpTime:1.25,FlyOffTime:2.5,ShutDownTime:1.75,ForwardOffset:7.5});
 assert.deepEqual(d.at,[300,0,0]);
 const t=r.actors.find(x=>x.key==='arc-sentry');
 assert.deepEqual(t.values,{DeployDuration:2,ShutdownDuration:1});
 assert.equal(t.running,false);assert.ok('pivot-yaw' in t&&'scan-collision' in t&&'health' in t);
 assert.equal(a.ActorSM.IsActive(),false);assert.equal(s.ActorSM.IsActive(),false,'the probe started nothing');
 send(f,'install');f.tick();
 r=look(f,'');
 const d2=r.actors.find(x=>x.key==='glare-burst');
 assert.deepEqual([d2.running,d2.state,d2.marked],[true,'ChargingUp',true]);
 assert.deepEqual(a.ActorSM.entered,['ChargingUp']);
 f=fixture();for(let i=0;i<20;i++){drone(f);f.place('arc-sentry');}
 const text=(f.context.scriptStageWord='',require('node:vm').runInContext(probe,f.context));
 assert.ok(bytes(text)<8191,String(bytes(text)));
 r=JSON.parse(text);
 assert.equal(r.actors.length,12);assert.deepEqual([r['glare-burst-more'],r['arc-sentry-more']],[14,14]);
 f=fixture({missing:'glare-burst'});r=look(f,'');
 assert.deepEqual(r.classes,{'glare-burst':'missing','arc-sentry':'found'});
 assert.equal(fixture({noWorld:true}).send('',probe),'Aux');
});

// ---- Added by the checker (2026-12-10): cases the first sixteen tests did not reach.

test('checker: a drone whose machine another hand already started is counted, never started again, and its rows still kept',()=>{
 const f=fixture();const a=drone(f);a.ActorSM.activateStateMachine('ChargingUp');a.ActorSM.ChargingUp.StateTimer.fire();
 send(f,'install');f.tick(3);
 assert.deepEqual(a.ActorSM.entered,['ChargingUp','Flashing'],'no second start (the stand-in throws on one)');
 const e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.seen,e.started,e['already-running'],e['start-failed']],[1,0,1,0]);
 assert.deepEqual(e.actors[0].started,'before');
 assert.deepEqual(e.actors[0].rows.map(x=>x[1]),['flashing'],'first seen already in Flashing');
 assert.deepEqual(send(f,'report').errors,[]);
});

test('checker: a drone destroyed between the look and the call is not started; destroyed by the start itself, counted once and not retried',()=>{
 // (1) Seen while its begin-play has not run, then destroyed while the engine still lists it.
 const o={};let f=fixture(o);send(f,'install');
 const a=drone(f,{begin:false});f.tick();
 o.listPendingKill=true;a.pendingKill=true;f.begin(a);f.tick(3);
 assert.equal(a.ActorSM.IsActive(),false);
 let e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.seen,e.started,e['not-begun'],e.gone],[1,0,1,1]);
 assert.deepEqual(e.actors[0].rows.map(x=>x[1]),['gone']);
 // (2) Two drones on one look: the start of the first destroys the second before its turn.
 f=fixture();const first=drone(f),second=drone(f);
 const own=first.ActorSM.activateStateMachine.bind(first.ActorSM);
 first.ActorSM.activateStateMachine=n=>{second.pendingKill=true;return own(n);};
 send(f,'install');f.tick(2);
 assert.equal(first.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.equal(second.ActorSM.IsActive(),false,'checked for destruction just before its own turn');
 e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.seen,e.started,e['start-failed']],[1,1,0]);
 // (3) The call itself finds the actor going away and throws: one failure, one error, no retry, then gone.
 f=fixture();const b=drone(f);let calls=0;
 b.ActorSM.activateStateMachine=()=>{calls++;b.pendingKill=true;throw new Error('pending kill');};
 send(f,'install');f.tick(4);
 assert.equal(calls,1);
 const r=send(f,'report');e=r.entries['glare-burst'];
 assert.deepEqual([e['start-failed'],e.started,e.gone],[1,0,1]);
 assert.equal(r.errors.length,1);assert.match(r.errors[0],/start: Error: pending kill/);
 assert.equal(f.context.localActorMachinesStarted.has(b),true,'marked before the call, so the setup step will not try it either');
 // (4) A machine field that reads empty once the actor is torn down: no-machine, counted once.
 f=fixture();const c=drone(f,{begin:false});send(f,'install');f.tick();c.ActorSM=null;f.tick(3);
 e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e['no-machine'],e.started],[1,0]);
});

test('checker: two drones of one class are started once each and recorded apart',()=>{
 const f=fixture();send(f,'install');
 const a=drone(f);f.tick();const b=drone(f);f.tick();
 assert.deepEqual(a.ActorSM.entered,['ChargingUp']);assert.deepEqual(b.ActorSM.entered,['ChargingUp']);
 a.ActorSM.ChargingUp.StateTimer.fire();f.tick();
 a.pendingKill=true;f.tick();
 b.ActorSM.ChargingUp.StateTimer.fire();f.tick(2);
 const e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.seen,e.started,e.gone,e['entered-charging-up'],e['entered-flashing']],[2,2,1,2,2]);
 assert.deepEqual(e.actors.map(x=>[x.index,x.started,x.rows.map(r=>r[1])]),
  [[0,'here',['charging-up','flashing','gone']],[1,'here',['charging-up','flashing']]]);
 assert.deepEqual(f.record.spawns.length,2,'one flash wave each');
});

test('checker: remove (the dispose word) stops everything; a later install starts only what no install started',()=>{
 const f=fixture();send(f,'install');
 const waiting=drone(f,{begin:false});const started=drone(f);f.tick();
 assert.equal(started.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.deepEqual(send(f,'remove'),{removed:true});
 assert.equal(f.ticking(),false,'the look is cleared');assert.equal(f.context.localPlacedActorMachines,null);
 f.begin(waiting);f.tick(3);
 assert.equal(waiting.ActorSM.IsActive(),false,'after remove nothing is started');
 assert.deepEqual(send(f,'report'),{installed:false});
 assert.deepEqual(send(f,'remove'),{removed:false},'a second remove finds nothing');
 assert.deepEqual(send(f,'pause'),{installed:false});
 send(f,'install');f.tick(2);
 assert.deepEqual(waiting.ActorSM.entered,['ChargingUp'],'the drone no install had started is started once');
 assert.deepEqual(started.ActorSM.entered,['ChargingUp'],'the one started before is not started again');
 const e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.started,e['already-running']],[1,1]);
 send(f,'remove');assert.equal(f.ticking(),false);
});

test('checker: a look that stopped itself is not reported as installed; a new install replaces it',()=>{
 const o={};const f=fixture(o);send(f,'install');
 o.otherController=true;f.tick();assert.equal(f.ticking(),false,'the look stopped itself');
 o.otherController=false;
 const reply=send(f,'install');
 assert.equal(reply['already-installed'],undefined,'not "already installed" while nothing looks');
 assert.equal(reply.installed,true);assert.equal(f.ticking(),true);
 const a=drone(f);f.tick();
 assert.equal(a.ActorSM.GetCurrentStateName(),'ChargingUp');
 assert.equal(send(f,'report').watching,true);
});

test('checker: over-cap counts drones, each once, not looks',()=>{
 const f=fixture();send(f,'install');
 for(let i=0;i<43;i++)drone(f);f.tick(5);
 const e=send(f,'report').entries['glare-burst'];
 assert.deepEqual([e.seen,e['over-cap']],[40,3]);
});
