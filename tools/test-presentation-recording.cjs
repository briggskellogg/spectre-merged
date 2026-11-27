'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {summarize}=require('./summarize-presentation-recording.cjs');
const root=path.resolve(__dirname,'..');
const record=fs.readFileSync(path.join(root,'mod/candidate/record-original-presentation.js'),'utf8');
const collect=fs.readFileSync(path.join(root,'mod/candidate/collect-original-presentation.js'),'utf8');
const collectPage=fs.readFileSync(path.join(root,'mod/candidate/collect-original-presentation-page.js'),'utf8');
function fixture(){
 let now=1000,interval,timeout;const cleared=[],position={X:1,Y:2,Z:3},rotation={Pitch:0,Yaw:179,Roll:0};
 const weapon={toString:()=>'original-rifle',GetCurrentAmmoInClip:()=>30,GetNextFireTime:()=>1,GetCurrentState:()=>undefined};
 const pawn={toString:()=>'original-pawn',IsAlive:()=>true,IsFirstPerson:()=>true,K2_GetActorLocation:()=>position,
  SpectreMovement:{GetMovementStateLocation:()=>position},GetControlRotation:()=>rotation,GetWeaponAimRotation:()=>rotation,GetPrimaryEquippedItem:()=>weapon};
 const pc={K2_GetPawn:()=>pawn,IsMovementInputAllowed:()=>true,ShouldShowLoadingScreen:()=>false,
  PlayerCameraManager:{K2_GetActorLocation:()=>position,K2_GetActorRotation:()=>rotation,GetFOVAngle:()=>90,ViewTarget:{Target:pawn}}};
 const context={GWorld:{},LocalRangeController:pc,Date:{now:()=>now},LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetCurrentLevelName:()=>'ShootingRange_P',GetPlayerController:()=>pc,GetTimeSeconds:()=>now/1000},
  LibFixedTick:{GetCurrentFrame:()=>Math.floor(now/16)},ASpectreWeapon:{Cast:w=>w},
  setInterval:(fn,ms)=>{assert.equal(ms,50);interval=fn;return 1;},clearInterval:id=>cleared.push(id),
  setTimeout:(fn,ms)=>{assert.equal(ms,15000);timeout=fn;return 2;},clearTimeout:id=>cleared.push(id)};
 context.global=context;vm.createContext(context);
 return {context,position,rotation,weapon,cleared,start:()=>JSON.parse(vm.runInContext(record,context)),
  collect:()=>JSON.parse(vm.runInContext(collect,context)),tick:(ms=50)=>{now+=ms;interval();},timeout:()=>timeout()};
}
test('recording detaches borrowed structs and reports unavailable original fields',()=>{
 const f=fixture();f.start();f.position.X=99;f.rotation.Yaw=-179;f.tick();const t=f.collect();
 assert.equal(t.samples[0].actorPosition.X,1);assert.equal(t.samples[1].actorPosition.X,99);
 assert.match(t.samples[0].errors.weaponState,/undefined/);assert.equal(t.running,false);
 assert.deepEqual(f.cleared,[1,2]);const summary=summarize(t);
 assert.equal(summary.largestCameraAngleStepDegrees,2);assert.equal(summary.acceptance.recoil,false);
});
test('duplicate recording rejected; travel cancels before another read',()=>{
 const f=fixture();f.start();assert.throws(f.start,/already running/);f.context.GWorld={};f.tick();
 const t=f.collect();assert.equal(t.samples.length,1);assert.equal(t.stopReason,'world-or-controller-changed');
});
test('sample cap, timeout and nonfinite original values stay bounded',()=>{
 const f=fixture();f.start();for(let i=0;i<500;i++)f.tick(1);
 assert.equal(f.collect().samples.length,300);assert.deepEqual(f.cleared,[1,2]);
 const g=fixture();g.start();g.position.X=NaN;g.tick();g.timeout();
 const t=g.collect();assert.equal(t.stopReason,'duration');assert.match(t.samples[1].errors.actorPosition,/Non-finite/);
});
test('summary excludes body/weapon swaps from apparent firing and preserves unknown camera evidence',()=>{
 const t={schema:1,readOnly:true,samples:[
  {atMs:0,pawn:'a',weapon:'rifle',clip:30},{atMs:50,pawn:'a',weapon:'rifle',clip:28},
  {atMs:100,pawn:'b',weapon:'rifle',clip:10},{atMs:150,pawn:'b',weapon:'pistol',clip:5}]};
 const s=summarize(t);assert.equal(s.observedAmmoConsumed,2);assert.equal(s.pawnChanges,1);assert.equal(s.weaponChanges,1);
 assert.equal(s.largestCameraAngleStepDegrees,null);assert.equal(s.acceptance.blackouts,false);
});

test('paged collection retains every sample within the native result limit',()=>{
 const f=fixture();f.start();for(let i=0;i<299;i++)f.tick(49);
 const samples=[];
 for(let page=0;page<15;page++){
  const json=vm.runInContext(collectPage,f.context);assert.ok(Buffer.byteLength(json)<48000);
  const row=JSON.parse(json);assert.equal(row.pageOffset,samples.length);assert.equal(row.totalSamples,300);
  samples.push(...row.samples);assert.equal(row.nextOffset,page===14?null:samples.length);
 }
 assert.equal(samples.length,300);assert.equal(samples[299].atMs,14651);
 assert.equal(JSON.parse(vm.runInContext(collectPage,f.context)).pageOffset,0);
});
