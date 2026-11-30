'use strict';
// Offline check of mod/probe/actor-machine-watch.js, on the same stand-in world as
// tools/test-actor-state-machines.cjs (each class's own module from the bundle, run on
// restated state machine pieces). It shows that the watch records, per actor of the
// table's classes, the machine's running flag and state with times, the facts when
// they change, the sentry's once-facts, pages its reply, agrees with the candidate's
// table, and changes nothing. It cannot say what the real components report.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const watchSource=fs.readFileSync(process.env.ACTOR_MACHINE_WATCH||path.join(root,'mod/probe/actor-machine-watch.js'),'utf8');
const candidateSource=fs.readFileSync(path.join(root,'mod/candidate/actor-state-machines.js'),'utf8');
const {fixture,KEYS}=require('./test-actor-state-machines.cjs');
const watch=(f,word)=>f.send(word,watchSource);
const actorItem=(page,key,index=0)=>page.items.find(i=>i.kind==='actor'&&i.key===key&&i.index===index);

test('without the candidate: each actor is seen, its machine is not running, and the watch starts nothing',()=>{
 const f=fixture();
 const reply=watch(f,'start');
 assert.equal(reply.started,true);assert.equal(reply['watch-ms'],300000);
 for(const key of Object.keys(KEYS))assert.equal(reply.classes[key],'found',key);
 const placed={};for(const key of Object.keys(KEYS))placed[key]=f.place(key);
 f.tick(12);
 const page=watch(f,'collect');
 for(const key of Object.keys(KEYS)){
  const item=actorItem(page,key);assert.ok(item,key);
  assert.deepEqual(item.rows.map(r=>r.slice(1)),[[0,'none']],key);
  assert.equal(placed[key][KEYS[key].field].IsActive(),false,key+' untouched');
 }
 assert.equal(actorItem(page,'dead-zone').facts.length,1,'three samples alike are kept once');
 const sentry=actorItem(page,'arc-sentry');
 assert.deepEqual(Object.keys(sentry.once).sort(),['deploy-duration','dummy-pawn-ft','instigator-avatar','loop-name','shutdown-duration','source-item','trigger-begin']);
 assert.deepEqual([sentry.once['deploy-duration'],sentry.once['shutdown-duration'],sentry.once['loop-name']],[2,1,'Sentry'],'the class\'s own defaults (36824, 36825, 36829)');
 assert.deepEqual(actorItem(page,'dead-zone').once,{'total-duration':10,'wind-down-duration':1,'loop-name':'AR_DistortionField'});
 assert.deepEqual(actorItem(page,'pathmaker-dome').once,{'grow-lifetime':1,'shield-active-lifetime':20,'loop-name':'Vanguard_Tertiary_ShieldRecall'});
 assert.deepEqual(actorItem(page,'glare-burst').once,{'charge-up-time':1.25,'fly-off-time':2.5,'shut-down-time':1.75,'loop-name':'Recon_ChargeFlash','fly-loop-name':'Recon_ChargeFlash_Fly'});
 assert.equal(sentry.once['trigger-begin'],'multicast');assert.equal(sentry.once['instigator-avatar'],true);
 const f0=sentry.facts[0];
 assert.deepEqual([f0['dummy-cm'],f0['body-cm'],f0['origin-cm'],f0['life-on'],f0['scan-collision']],[50,300,300,false,0]);
 assert.equal(page.items[0].report.counters['actors-seen'],Object.keys(KEYS).length);
 assert.equal(page.items[0].report.counters['state-changes'],0);
});
test('with the candidate: states with times, changes marked, gone at the end',()=>{
 const f=fixture();
 watch(f,'start');f.send('install-all');
 const d=f.place('dead-zone'),g=f.place('glare-burst');
 f.tick(2);
 d.DistortionFieldSM.Active.StateTimer.fire();g.ActorSM.ChargingUp.StateTimer.fire();f.tick(2);
 d.DistortionFieldSM.WindingDown.StateTimer.fire();f.tick(2);
 const page=watch(f,'collect');
 const field=actorItem(page,'dead-zone'),drone=actorItem(page,'glare-burst');
 // The watch looks first (its timer was set first), so it sees each actor once before the candidate starts it.
 assert.deepEqual(field.rows.map(r=>r.slice(1)),[[0,'none'],[1,'active'],[1,'winding-down'],[0,'gone']]);
 assert.deepEqual(drone.rows.map(r=>r.slice(1)),[[0,'none'],[1,'charging-up'],[1,'flashing']]);
 assert.ok(field.rows.every((r,i)=>i===0||r[0]>=field.rows[i-1][0]),'times in order');
 assert.ok(field.ended!==null);
 assert.ok(f.record.marks.includes('watch dead-zone 0 winding-down'));
 assert.ok(f.record.marks.includes('watch dead-zone 0 gone'));
 assert.equal(page.items[0].report.counters['state-changes'],4,'none to active, winding-down; none to charging-up, flashing');
});
test('facts: the sentry\'s sweep and its box collision with the inferred binding, the sphere\'s tracking, the device\'s waves, the dome\'s collision',()=>{
 const f=fixture();
 watch(f,'start');f.send('install-inferred');
 const s=f.place('arc-sentry');let yaw=10;s.RotationPivot={K2_GetComponentRotation:()=>({Yaw:yaw})};
 const n=f.place('nano-sphere'),v=f.place('wave-scan-device'),m=f.place('pathmaker-dome');
 f.tick(6);
 s.ActorSM.Deploying.DeployTimerOp.fire();yaw=100;
 v.ActorSM.Deploying.TimerOp.fire();v.ActorSM.ChargingUp.TimerOp.fire();
 n.OnProjectileInitialInterpolationCompleted.Broadcast();
 m.ActorSM.ShieldGrow.GrowTimer.fire();m.ActorSM.ShieldActive.ShieldActiveTimer.fire();
 f.tick(6);
 const page=watch(f,'collect');
 const last=item=>item.facts[item.facts.length-1];
 const sf=last(actorItem(page,'arc-sentry'));assert.deepEqual([sf['pivot-yaw'],sf['scan-collision']],[105,1]);
 assert.equal(actorItem(page,'arc-sentry').facts[0]['pivot-yaw'],15);
 const nf=last(actorItem(page,'nano-sphere'));assert.deepEqual([nf.tracked,nf['overlap-collision']],[false,1]);
 assert.equal(last(actorItem(page,'wave-scan-device'))['waves-fired'],1);
 assert.equal(last(actorItem(page,'pathmaker-dome'))['shield-collision'],0);
 assert.ok(actorItem(page,'arc-sentry').facts.length<=6,'facts only when they change');
});
// ---- second reader's checks
test('facts are also sampled between state changes: the sentry\'s sweep shows while it stays in Searching',()=>{
 const f=fixture();watch(f,'start');f.send('install-all');
 const s=f.place('arc-sentry');let yaw=0;s.RotationPivot={K2_GetComponentRotation:()=>({Yaw:yaw})};
 f.tick(2);s.ActorSM.Deploying.DeployTimerOp.fire();f.tick(2);
 for(const y of [30,60,90]){yaw=y;f.tick(5);}
 const item=actorItem(watch(f,'collect'),'arc-sentry');
 assert.equal(s.ActorSM.GetCurrentStateName(),'Searching');
 assert.deepEqual(item.rows.map(r=>r[2]),['none','deploying','searching']);
 assert.equal(typeof item['actor-name'],'string','the actor\'s own name is kept with its item');
 const yaws=item.facts.map(x=>x['pivot-yaw']);
 assert.ok(new Set(yaws.filter(y=>y>0)).size>=3,'three different yaws after the last state change: '+yaws.join(','));
});
test('pages stay under the reply limit; collect-<n>; stop keeps the record; a second start while watching is refused',()=>{
 const f=fixture();watch(f,'start');f.send('install-all');
 for(let i=0;i<8;i++)for(const key of Object.keys(KEYS))f.place(key);
 f.tick(80);
 const first=watch(f,'collect-0');
 assert.ok(JSON.stringify(first).length<49000);
 for(let p=0;p<first.pages;p++)assert.ok(JSON.stringify(watch(f,'collect-'+p)).length<49000);
 const overview=first.items[0].report;
 assert.equal(overview.actors.length,6*Object.keys(KEYS).length,'at most 6 per key');
 assert.deepEqual(watch(f,'start'),{word:'start',started:false,'already-watching':true});
 const stopped=watch(f,'stop');
 assert.equal(stopped.report.active,false);assert.equal(f.ticking(),true,'the candidate\'s own timer is not the watch\'s');
 assert.equal(watch(f,'collect-0').items.length>0,true);
 assert.deepEqual(watch(f,'stop').stopped,{already:true,why:'stopped by the stage'});
});
test('errors and refusals: a failing list is counted; not standalone; Aux without a world; not started',()=>{
 const f=fixture({listThrows:true});watch(f,'start');f.tick(2);
 assert.match(watch(f,'report').report.errors[0],/list (overlap|projectile|stateful): Error: list failed/);
 assert.match(fixture({netMode:1}).send('start',watchSource).error,/standalone range/);
 assert.equal(fixture({noWorld:true}).send('start',watchSource),'Aux');
 assert.deepEqual(fixture().send('collect',watchSource),{word:'collect',error:'not started'});
 const g=fixture({otherController:true});watch(g,'start');g.tick();
 assert.equal(watch(g,'report').report.why,'the range was left');
});
test('the watch\'s table names the same classes, bases, fields and states as the candidate\'s',()=>{
 const rows=text=>[...text.matchAll(/\{key:'([a-z-]+)',(?:grade:'[A-Z-]+',)?cls:'([^']+)',base:'([a-z]+)',field:'([A-Za-z]+)',(?:first:'[A-Za-z]+',begun:'[A-Za-z]*',(?:proven:'[a-z0-9]*',)?\s*)?states:(\[[^\]]*\](?:,\[[^\]]*\])*\])/g)].map(m=>m.slice(1).join(' '));
 const a=rows(candidateSource),b=rows(watchSource);
 assert.equal(a.length,Object.keys(KEYS).length);
 assert.deepEqual(b,a);
});
test('the probe text uses no forbidden local names, and every result label is lower-case or hyphenated',()=>{
 const code=watchSource.slice(watchSource.indexOf('(function(){'));
 for(const bad of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b(const|let|var)\\s+'+bad+'\\b|[,(]\\s*'+bad+'\\s*(=>|[,)])').test(code),bad);
 assert.ok(!/\.size\b|\.listeners\b/.test(code));
 const f=fixture();watch(f,'start');f.send('install-inferred');for(const key of Object.keys(KEYS))f.place(key);f.tick(6);
 const labels=[];const walk=(o,free)=>{if(Array.isArray(o)){o.forEach(x=>walk(x,false));return;}if(o&&typeof o==='object')for(const k of Object.keys(o)){if(!free)labels.push(k);walk(o[k],k==='classes');}};
 walk(watch(f,'collect'),false);
 for(const k of labels)assert.match(k,/^[a-z0-9-]+$/,k);
});
