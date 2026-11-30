'use strict';
// Offline check of mod/probe/death-facts.js on stand-ins for the game objects it reads
// (range dummies with a mesh, an anim instance and a montage, an avatar state, the
// actor scan). It shows the words, the 16 ms sampling, that a row is kept on a change or
// after 100 ms, that a second dummy is followed under its own index beside the first,
// that a pawn leaving the scan gets one row and is not read again, that a throwing read
// leaves an error string in its cell and never leaves the timer, the 30 s cap, the stop
// 2.5 s after the kill, that collect pages stay under 40,000 characters, that stop ends
// the sampling and removes the global, and that nothing is written to a game object.
// It cannot say what the real objects answer.
// ENV DEATH_FACTS=<file> runs the same checks on another copy (used to break it on purpose).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.DEATH_FACTS||path.join(root,'mod/probe/death-facts.js'),'utf8');

function fixture(opt={}){
 const writes=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;},defineProperty(t,k,d){writes.push(label+'.'+String(k));return Reflect.defineProperty(t,k,d);}});
 let clock=5000000;const timers=new Map();let nextId=1;
 const boom=what=>{throw new Error(what+' failed with a long message '+'x'.repeat(200));};
 const makeDummy=(n,w)=>{
  // w: the dummy's world, changed by the tests.
  const montage={toString:()=>'['+w.montage+' - <<UAnimMontage>>]'};
  const anim=guard('anim'+n,{toString:()=>'[ABP_SpectreCharacter_3P_C_'+n+' - <<UABP_SpectreCharacter_3P_C>>]',
   GetCurrentActiveMontage:()=>w.montage?montage:null,IsAnyMontagePlaying:()=>!!w.montage,Montage_IsPlaying:m=>m===montage,
   Montage_GetPosition:m=>{if(w.throwPos)boom('Montage_GetPosition');return w.pos;},Montage_GetPlayRate:()=>1,Montage_GetBlendingWeight:()=>w.weight,
   ClearInactivityTimer:()=>{writes.push('anim'+n+'.ClearInactivityTimer called');}});
  if(w.animByte!==undefined)anim.AnimSwitchByte=w.animByte;
  const rawMesh={
   GetAllSocketNames:()=>['weapon_r'],GetNumBones:()=>4,GetBoneName:i=>['root','pelvis','spine_03','head'][i],
   GetSocketLocation:b=>{if(w.throwAll)boom('GetSocketLocation');const z=b==='head'?w.headZ:w.pelvisZ;return {X:1,Y:2,Z:z};},
   GetAnimInstance:()=>anim,IsAnySimulatingPhysics:()=>{if(w.throwOdd)throw {toString(){throw new Error('no text');}};return w.physics;},
   GetCollisionProfileName:()=>w.profile,RelativeRotation:{Pitch:0,Yaw:-90,Roll:0},IsVisible:()=>true,
   VisibilityBasedAnimTickOption:0,bPauseAnims:false,bNoSkeletonUpdate:false,bEnableUpdateRateOptimizations:true,WasRecentlyRendered:()=>true,bRecentlyRendered:true,
   IsComponentTickEnabled:()=>true,GlobalAnimRateScale:1};
  Object.defineProperty(rawMesh,'RelativeRotation',{get:()=>({Pitch:0,Yaw:w.yaw,Roll:0}),configurable:true});
  const mesh=guard('mesh'+n,rawMesh);
  const avatar=guard('avatar'+n,{IsDead:()=>false,getHealth:()=>{if(w.throwHp)boom('getHealth');return w.hp;}});
  const pawn=guard('pawn'+n,{toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_'+n+' - <<ASpectrePlayerPawn>>]',Mesh:mesh,AvatarState:avatar,
   IsDead:()=>false,bIsDead:false,GetLocalRole:()=>3,GetRemoteRole:()=>0,bHidden:false,
   GetTransform:()=>{if(w.throwAll)boom('GetTransform');return {t:1};},
   SwitchByte:7,HasFixedTickAuthority:()=>true,'^AAoEXWwBcueLVmGTOzcmaBHTm':true,'^AAsCwiDbloVleHLrJWqIfjq9H':false});
  if(w.noFixedTick)delete pawn.HasFixedTickAuthority;
  return pawn;
 };
 const W=()=>({noFixedTick:false,hp:100,montage:'',pos:0,weight:1,physics:false,profile:'Pawn',yaw:-90,headZ:68.1,pelvisZ:5.5,throwPos:false,throwAll:false,throwHp:false,throwOdd:false});
 const worlds=[W(),W()];
 const pawns=[makeDummy(0,worlds[0]),makeDummy(1,worlds[1])];
 const other=guard('player',{toString:()=>'[BP_SpectrePlayerPawn_C_9 - <<ASpectrePlayerPawn>>]'});
 const scene={list:[other,pawns[0]]};
 const pc={toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]'};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>opt.netMode||0},
  LibGameplay:{GetPlayerController:()=>{if(scene.throwController)boom('GetPlayerController');return scene.otherController?{}:pc;},GetAllActorsOfClass:()=>{if(scene.throwScan)boom('scan');return {OutActors:scene.list.slice()};}},
  LibSystem:{GetFrameCount:()=>Math.floor(clock/4)},
  LibMath:{InverseTransformLocation:(xf,v)=>({X:v.X,Y:v.Y,Z:v.Z})},
  ASpectrePlayerPawn:function(){},AActor:function(){},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 if(!opt.noWorld)ctx.GWorld={};
 ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const text=vm.runInContext(opt.source||source,ctx);try{return JSON.parse(text);}catch(e){return text;}};
 // Advance the clock 1 ms at a time, firing due timers.
 const advance=ms=>{const end=clock+ms;while(clock<end){clock+=1;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due+=tm.ms;tm.f();}}};
 return {ctx,worlds,pawns,scene,send,advance,timers,writes};
}
const allPages=f=>{const first=f.send('collect-0');let rows=[...first.rows];const replies=[first];for(let p=1;p<first.pages;p++){const r=f.send('collect-'+p);replies.push(r);rows=rows.concat(r.rows);}return {first,rows,replies};};
const asObjects=(columns,rows)=>rows.map(r=>Object.fromEntries(columns.map((k,i)=>[k,r[i]])));
// The death as death65b measured it, in time after the kill: montage 39 to 554 ms, then physics and a falling head.
function dieAndRespawn(f){
 const w=f.worlds[0];
 // A hit that does not kill, then the kill.
 f.advance(1000);w.hp=20;f.advance(1000);
 w.hp=0;f.advance(39);
 w.montage='AN_Shared_Stand_Death_Forward01_3P_Montage';w.pos=0;
 for(let t=0;t<520;t+=16){f.advance(16);w.pos=Math.round((w.pos+0.016)*1000)/1000;}
 w.montage='';w.physics=true;w.profile='Ragdoll';
 for(let t=0;t<600;t+=16){f.advance(16);w.headZ=Math.round((w.headZ-1.5)*10)/10;}
 f.advance(1497-39-528-600);
 f.scene.list=[f.scene.list[0],f.pawns[1]];w.hp=100;
 f.worlds[1].montage='AN_AR_Standard_WeaponDraw_3P_Montage';
 f.advance(400);f.worlds[1].montage='';
 f.advance(2000);
}

test('words: not started, start, a second start, the overview, the word is cleared; Aux without a world; standalone only',()=>{
 const f=fixture();
 assert.deepEqual(f.send('collect'),{word:'collect',error:'not started'});
 const s=f.send('start');
 assert.equal(s.started,true);assert.equal(s['sample-ms'],16);assert.equal(s['limit-ms'],30000);assert.equal(s['after-kill-ms'],2500);
 assert.equal(s['dummies-seen'].length,1,'the player body is not a dummy');
 assert.deepEqual(s['bones-chosen'],{'head-bone':'head','pelvis-bone':'pelvis','name-count':5});
 assert.deepEqual(s['names-not-found'],[]);
 assert.deepEqual(s['extra-names'].map(x=>x['is-named']),[0,1,0,1],'pawn+0x4f0 and the actor bit named by the second reader; the mesh and anim bytes not');
 assert.equal(f.ctx.scriptStageWord,undefined,'the word is taken and cleared');
 assert.deepEqual(f.send('start'),{word:'start',started:false,'already-sampling':true});
 const o=f.send('report');assert.equal(o.report.active,true);assert.equal(o.report.counters.samples,1);
 assert.equal(fixture({noWorld:true}).send('start'),'Aux');
 assert.match(fixture({netMode:1}).send('start').error,/standalone range/);
});

test('sampling: every 16 ms; a row per dummy on a change or after 100 ms; the death in its columns; a second dummy followed; the first leaves the scan',()=>{
 const f=fixture();f.send('start');
 const t0=f.send('report').report.at;
 dieAndRespawn(f);
 const {first,rows:raw}=allPages(f);
 const rep=first.overview.report;
 assert.equal(rep.why,'after the kill','sampling ended 2.5 s after the kill');
 assert.equal(rep['kill-ms'],2016,'the first 16 ms sample after the health went to 0');assert.equal(rep['kill-dummy'],0);
 assert.equal(rep.ended,4528,'the first sample at or past kill + 2500 ms (16 ms steps)');
 assert.equal(rep.counters.samples,Math.floor(4528/16)+1);
 const rows=asObjects(first.columns,raw);
 const d0=rows.filter(r=>r.dummy===0),d1=rows.filter(r=>r.dummy===1);
 // Before the kill nothing changes: one row per 100 ms (the first sample at or past it).
 const before=d0.filter(r=>r.ms<2000);
 assert.ok(before.every((r,i)=>i===0||r.ms-before[i-1].ms===112||(before[i-1].hp!==r.hp&&r.ms-before[i-1].ms<112)),'kept every 112 ms (the 16 ms sample at or past 100 ms), and at once on the hit');
 assert.ok(before.some(r=>r.hp===20)&&before.some(r=>r.hp===100));
 assert.ok(before.every(r=>(r.hp===100||r.hp===20)&&r['pawn-dead']===0&&r['avatar-dead']===0&&r['local-role']===3&&r['remote-role']===0&&r['mesh-yaw']===-90&&r['tick-option']===0&&r['update-rate-opt']===1&&r['recently-rendered']===1));
 const kill=d0.find(r=>r.hp===0);assert.equal(kill.ms,2016,'the kill sample is kept at once');
 // During the montage a row on every sample (its position changes).
 const mont=d0.filter(r=>r.montage===0);
 assert.ok(mont.length>=30,'montage rows: '+mont.length);
 assert.ok(mont.every((r,i)=>i===0||r.ms-mont[i-1].ms===16),'montage rows 16 ms apart');
 assert.ok(mont.every(r=>r['montage-playing']===1&&r['montage-rate']===1&&r['montage-weight']===1&&typeof r['montage-at']==='number'));
 assert.equal(first.overview.montages[0],'AN_Shared_Stand_Death_Forward01_3P_Montage');
 const rag=d0.filter(r=>r.physics===1);
 assert.ok(rag.length>=30&&rag.every(r=>r['collision-profile']==='Ragdoll'));
 assert.ok(rag.slice(0,30).every((r,i)=>i===0||r['head-z']<rag[i-1]['head-z']),'the head falls sample by sample');
 // The second dummy, under index 1, from its first scan; the first leaves the scan with one row.
 assert.equal(first.overview['dummies-seen'].length,2);
 assert.equal(first.overview['dummies-seen'][1].dummy,1);
 assert.ok(d1.length>0&&d1[0].ms>=3497&&d1[0].ms<3497+216,'second dummy seen at its scan: '+d1[0].ms);
 assert.ok(d1.some(r=>r.montage===1),'its weapon-draw montage is followed');
 const gone=d0.filter(r=>r['in-scan']===0);
 assert.equal(gone.length,1,'one row when the first dummy leaves the scan');
 assert.ok(d0.every(r=>r.ms<=gone[0].ms),'not read again');
 assert.ok(typeof first.overview['dummies-seen'][0]['gone-ms']==='number');
 assert.ok(rows.every((r,i)=>i===0||r.ms>=rows[i-1].ms),'times in order');
 assert.ok(rows.every((r,i)=>typeof r.frame==='number'&&(i===0||r.frame>=rows[i-1].frame)),'frame numbers beside the times');
 assert.equal(first.overview['anim-classes'].length,2);
 assert.deepEqual(f.writes,[],'nothing written to a game object');
});

test('a throwing read leaves an error string in its cell; the other cells and the sampling go on; an error without text',()=>{
 const f=fixture();const w=f.worlds[0];
 f.send('start');w.montage='AN_X';w.throwPos=true;w.throwHp=true;f.advance(200);
 w.throwOdd=true;f.advance(200);
 w.throwAll=true;f.advance(200);
 assert.doesNotThrow(()=>f.advance(300),'no throw out of the timer');
 const {first,rows:raw}=allPages(f);const rows=asObjects(first.columns,raw);
 assert.ok(rows.length>=9,'rows: '+rows.length);
 const later=rows.filter(r=>r.ms>=16);
 assert.ok(later.every(r=>/^error: Error: Montage_GetPosition failed/.test(r['montage-at'])&&r['montage-at'].length<=67),'montage error, cut short');
 assert.ok(later.every(r=>/^error: Error: getHealth failed/.test(r.hp)),'hp error string');
 assert.ok(later.every(r=>r['montage-rate']===1&&r['local-role']===3),'other reads still answer');
 assert.ok(rows.filter(r=>r.ms>=200).every(r=>r.physics==='error: error without readable text'));
 assert.ok(rows.filter(r=>r.ms>=400).every(r=>/^error: /.test(r['head-z'])&&/^error: /.test(r['pelvis-x'])));
 const rep=first.overview.report;
 assert.equal(rep.counters['sample-errors'],0);assert.ok(rep.counters['cell-errors']>=40);
 assert.ok(rep.errors.length>0&&rep.errors.length<=24);
 assert.equal(rep.active,false);assert.equal(rep.why,'collected');
});

test('a scan that throws is counted and the sampling goes on',()=>{
 const f=fixture();f.send('start');f.scene.throwScan=true;f.advance(1000);
 const r=f.send('report').report;
 assert.ok(r.counters['scan-errors']>=4);assert.equal(r.active,true);
 assert.ok(r.counters.samples>=60);
});

test('the cap: sampling stops at 30 s without a kill and its timer is cleared',()=>{
 const f=fixture();f.send('start');
 f.advance(40000);
 const o=f.send('report').report;
 assert.equal(o.why,'time cap');assert.equal(o.active,false);assert.equal(o.ended,30000);
 assert.equal(o['kill-ms'],null);
 assert.equal(f.timers.size,0,'timer cleared');
 assert.equal(o.counters.samples,Math.floor(30000/16)+1);
});

test('pages: every reply under 40,000 characters; the overview on page 0 only; the cursor; collect-<n>; the first collect ends the sampling',()=>{
 const f=fixture();const w=f.worlds[0];
 f.send('start');w.montage='AN_Y';
 // A position change on every sample, with long error cells: many wide rows.
 for(let t=0;t<20000;t+=16){w.pos+=0.016;w.headZ+=0.3;f.advance(16);if(t===8000)w.throwHp=true;}
 const p0=f.send('collect');
 assert.equal(p0.active,false);assert.equal(p0.overview.report.why,'collected');assert.equal(f.timers.size,0);
 assert.ok(p0.pages>2,'several pages: '+p0.pages);
 assert.ok(JSON.stringify(p0).length<40000,'page 0: '+JSON.stringify(p0).length);
 let total=p0.rows.length;
 for(let p=1;p<p0.pages;p++){const r=f.send('collect');assert.equal(r.page,p);assert.equal(r.overview,undefined);assert.ok(JSON.stringify(r).length<40000,'page '+p);total+=r.rows.length;}
 assert.equal(total,p0.total);
 assert.equal(f.send('collect').rows.length,0,'past the end: empty');
 assert.deepEqual(f.send('collect-1').rows,f.send('collect-1').rows);
 f.advance(1000);
 assert.equal(f.send('collect-0').total,p0.total,'no rows after the first collect');
});

test('stop: the timer goes, the global is removed, the record is answered once; a new start after it',()=>{
 const f=fixture();f.send('start');f.advance(500);
 const s=f.send('stop');
 assert.deepEqual(s.stopped,{why:'stopped by the stage'});assert.equal(s.removed,true);
 assert.equal(s.report.active,false);assert.equal(s.report.counters.samples,Math.floor(500/16)+1);
 assert.equal(f.ctx.deathFacts,undefined);assert.equal(f.timers.size,0);
 assert.deepEqual(f.send('collect'),{word:'collect',error:'not started'});
 assert.deepEqual(f.send('stop'),{word:'stop',error:'not started'});
 assert.equal(f.send('start').started,true,'a new start after stop');
});

test('the range left: sampling ends by itself',()=>{
 const f=fixture();f.send('start');f.scene.otherController=true;f.advance(100);
 const o=f.send('report').report;
 assert.equal(o.active,false);assert.match(o.why,/range was left/);assert.equal(f.timers.size,0);
});

test('extra names: the two named entries are columns read from the pawn; a named mesh entry is read from the mesh',()=>{
 const f=fixture();const s=f.send('start');
 assert.ok(s.columns.includes('extra-0')&&s.columns.includes('extra-1')&&!s.columns.includes('extra-2'));
 assert.deepEqual(s['extra-names'][1],{'byte-at':'pawn+0x4f0','object-of':'pawn','is-named':1,'value-kind':'boolean'});
 assert.deepEqual(s['extra-names'][3],{'byte-at':'actor+0x6c-bit-0x20','object-of':'pawn','is-named':1,'value-kind':'boolean'});
 const row=asObjects(allPages(f).first.columns,allPages(f).rows)[0];
 assert.equal(row['extra-0'],1);assert.equal(row['extra-1'],0);
 const src=source.replace("{offset:'mesh+0x100a',on:'mesh',name:''}","{offset:'mesh+0x100a',on:'mesh',name:'bPauseAnims'}");
 assert.notEqual(src,source,'the list is where the notes say');
 const g=fixture({source:src});const t=g.send('start');
 assert.deepEqual(t['extra-names'][0],{'byte-at':'mesh+0x100a','object-of':'mesh','is-named':1,'value-kind':'boolean'});
 assert.equal(asObjects(t.columns,allPages(g).rows)[0]['extra-0'],0);
});

test('fault 1 (second reading): the once-reading is taken from the first dummy only, not again for the next',()=>{
 const f=fixture();f.worlds[1].noFixedTick=true;
 const pawn1=f.pawns[1];delete pawn1.HasFixedTickAuthority;
 f.send('start');dieAndRespawn(f);
 const o=allPages(f).first.overview;
 assert.equal(o['dummies-seen'].length,2);
 assert.equal(o.once['name-kinds']['on-pawn']['fixed-tick-auth'],'function','the first dummy, not the second');
 assert.deepEqual(o.once['names-not-found'],[]);
});

test('fault 2 (second reading): a range check that throws ends the sampling and clears the timer',()=>{
 const f=fixture();f.send('start');f.scene.throwController=true;
 assert.doesNotThrow(()=>f.advance(400),'no throw out of the timer');
 const o=f.send('report').report;
 assert.equal(o.active,false);assert.equal(o.why,'the range check failed');
 assert.equal(o.counters['tick-errors'],10);assert.equal(f.timers.size,0,'timer cleared');
 assert.ok(o.ended<=16*11,'ended after ten failed checks: '+o.ended);
});

test('fault 2b: a range check that throws near the cap ends at the cap',()=>{
 const f=fixture();f.send('start');f.advance(29950);f.scene.throwController=true;f.advance(1000);
 const o=f.send('report').report;
 assert.equal(o.why,'time cap');assert.equal(f.timers.size,0);
});

test('the new columns: fixed tick authority, the mesh tick and the anim rate scale',()=>{
 const f=fixture();f.send('start');f.advance(50);
 const row=asObjects(allPages(f).first.columns,allPages(f).rows)[0];
 assert.equal(row['fixed-tick-auth'],1);assert.equal(row['mesh-tick-on'],1);assert.equal(row['anim-rate-scale'],1);
});

module.exports={fixture};
