'use strict';
// Offline check of mod/candidate/dummy-move-switch.js on stand-ins: the range dummy, its
// spawner with the move switch (SetShouldMove sets the flag; while it is set the stand-in
// dummy walks at 300 cm/s the way an AI move would), the dummy's controller, the clock and
// the timers. It shows the words, the one call and the one put-back, the 200 ms record
// for 10 s, the 3 s record after stop, and that each break below ends in a stated reason,
// with no timer left and nothing changed that is not put back.
// ENV DUMMY_MOVE_SWITCH=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.DUMMY_MOVE_SWITCH||path.join(root,'mod/candidate/dummy-move-switch.js'),'utf8');

function fixture(opt={}){
 const calls=[],writes=[];
 let clock=7000000;const timers=new Map();let nextId=1;
 const w={x:1600,y:40,moving:false,returns:false,status:0,leftRange:false,locThrows:false};
 const ctrl={toString:()=>'[BP_Spectre_AI_Controller_C_0 - <<ASpectreAIController>>]',GetClass:()=>({toString:()=>'[BP_Spectre_AI_Controller_C]'}),
  GetMoveStatus:()=>w.moving?3:0};
 const spawner=new Proxy({toString:()=>'[BP_ShootingRange_BotSpawn26_2 - <<ABP_ShootingRange_BotSpawn_C>>]',bMoveBots:false,bShouldStrafe:false,ButtonEnableMovement:null,
  PatrolPoints:[{toString:()=>'[TargetPoint_1]'},{toString:()=>'[TargetPoint_2]'}],
  SetShouldMove(v){calls.push('SetShouldMove '+v);if(opt.setThrows)throw new Error('set broke');this.bMoveBots=v;w.moving=!!v&&!opt.neverWalks;},
  SetShouldStrafe(v){calls.push('SetShouldStrafe '+v);}},{set(t,k,v){writes.push('spawner.'+String(k));t[k]=v;return true;}});
 const dummy={toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>]',Spawner:spawner,Controller:ctrl,
  K2_GetActorLocation:()=>{if(w.locThrows)throw new Error('location broke');return {X:w.x,Y:w.y,Z:90};},GetVelocity:()=>({X:w.moving?300:0,Y:0,Z:0})};
 const body={toString:()=>'[BP_Spectre_Pawn_FT_C_1 - <<ASpectrePlayerPawn>>]'};
 const pc={toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]'};
 const scene={pawns:[body,dummy]};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetAllActorsOfClass:()=>({OutActors:scene.pawns}),GetPlayerController:()=>w.leftRange?{}:pc},
  ASpectrePlayerPawn:function(){},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const advance=ms=>{const end=clock+ms;while(clock<end){clock+=10;
  if(w.moving){w.x-=3;} else if(w.returns&&w.x<1600){w.x=Math.min(1600,w.x+1);}
  for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due+=tm.ms;tm.f();}}};
 return {ctx,w,send,advance,timers,calls,writes,spawner,dummy,ctrl,scene,pc};
}

test('Aux without a world; the word is cleared; unknown words; collect and stop before start',()=>{
 const f=fixture();delete f.ctx.GWorld;f.ctx.scriptStageWord='start';
 assert.equal(vm.runInContext(source,f.ctx),'Aux');
 const g=fixture();assert.equal(g.send('collect').started,false);assert.equal(g.ctx.scriptStageWord,undefined);
 assert.equal(g.send('stop').started,false);assert.equal(g.send('walk').error,'unknown word');assert.deepEqual(g.calls,[]);
});

test('start: one call SetShouldMove(true), 51 rows at 200 ms over 10 s, then the recorder ends by itself',()=>{
 const f=fixture();const s=f.send('start');
 assert.equal(s.started,true);assert.equal(s.call,'made');assert.equal(s.changed,1);assert.equal(s['flag-before'],false);assert.equal(s['flag-after'],true);
 assert.equal(s['move-status-before'],0);assert.equal(s['move-status-after'],3);assert.equal(s['timer-running'],1);
 assert.ok(s.arrays.some(a=>a.length===2),'the patrol list is reported');assert.equal(s['strafe-switch-kind'],'function');
 assert.deepEqual(f.calls,['SetShouldMove true']);
 f.advance(12000);
 const c=f.send('collect');
 assert.equal(c.moving.rows,51);assert.equal(c.ended.moving.why,'10 s recorded');assert.equal(f.timers.size,0);assert.equal(c['timer-running'],0);
 assert.ok(c.moving['max-from-first-cm']>2500,'it walked');assert.equal(c.moving.statuses['3'],50);
 for(let i=2;i<c.rows.length;i++)assert.equal(c.rows[i][0]-c.rows[i-1][0],200);
 assert.equal(f.send('start')['already-started'],true,'one start per entry');assert.deepEqual(f.calls,['SetShouldMove true']);
});

test('stop: the flag is put back with the spawner\'s own call; 3 s after stop; a second stop removes the global',()=>{
 const f=fixture();f.send('start');f.advance(4000);
 const s=f.send('stop');
 assert.equal(s.restore.called,1);assert.equal(s.restore.to,false);assert.equal(s.restore['put-back'],1);assert.equal(s['timer-running'],1);
 assert.deepEqual(f.calls,['SetShouldMove true','SetShouldMove false']);
 f.advance(5000);
 const c=f.send('collect');
 assert.equal(c.ended.moving.why,'stopped');assert.equal(c.ended.after.why,'3 s recorded after stop');assert.equal(f.timers.size,0);
 assert.ok(c['after-rows'].length>=15&&c['after-rows'].length<=16);assert.equal(c['after-stop']['last-second-cm'],0,'it stopped');
 assert.ok(c['after-stop']['end-from-start-cm']>1000,'it did not walk back');assert.equal(c['flag-now'],false);
 const t=f.send('stop');assert.equal(t.second,true);assert.equal(t.removed,true);assert.equal(f.ctx.dummyMoveSwitch,undefined);
 assert.deepEqual(f.writes,['spawner.bMoveBots','spawner.bMoveBots'],'only the spawner\'s own function wrote');
});

test('the dummy walking back after stop is told apart from stopping',()=>{
 const f=fixture();f.send('start');f.advance(2000);f.w.returns=true;f.send('stop');f.advance(4000);
 const c=f.send('collect');assert.ok(c['after-stop']['last-second-cm']>50,'still walking back in the last second');assert.ok(c['after-stop']['end-from-start-cm']<c['after-stop']['at-stop-from-start-cm']);
});

test('break 1: no dummy; break 2: no move switch on the spawner; break 3: the flag is not a boolean',()=>{
 const f=fixture();f.scene.pawns=[];let s=f.send('start');assert.equal(s.skipped,true);assert.match(s.why,/no range dummy/);
 const g=fixture();delete g.spawner.SetShouldMove;s=g.send('start');assert.equal(s.skipped,true);assert.match(s.why,/no callable move switch/);
 const h=fixture();h.spawner.bMoveBots=1;h.writes.length=0;s=h.send('start');assert.equal(s.skipped,true);assert.match(s.why,/not a boolean/);
 for(const x of [f,g,h]){assert.deepEqual(x.calls,[]);assert.equal(x.timers.size,0);assert.equal(x.ctx.dummyMoveSwitch,undefined);}
});

test('break 4: the flag is already set: no call, and stop puts back nothing',()=>{
 const f=fixture();f.spawner.bMoveBots=true;f.writes.length=0;
 const s=f.send('start');assert.match(s.call,/already set/);assert.equal(s.changed,0);
 f.advance(1000);const t=f.send('stop');assert.match(String(t.restore),/did not change/);assert.deepEqual(f.calls,[]);
});

test('break 5: SetShouldMove throws without changing the flag: nothing to put back, the record still runs',()=>{
 const f=fixture({setThrows:true});const s=f.send('start');
 assert.match(s.call,/^threw/);assert.equal(s.changed,0);assert.equal(s['timer-running'],1);assert.equal(s.errors.length,1);
 f.advance(1000);const t=f.send('stop');assert.match(String(t.restore),/did not change/);
 assert.deepEqual(f.calls,['SetShouldMove true']);
});

test('break 6: GetMoveStatus throws: one error, the rows go on with status error',()=>{
 const f=fixture();f.send('start');f.ctrl.GetMoveStatus=()=>{throw new Error('status broke');};f.advance(2000);
 const c=f.send('collect');assert.equal(c.counters['status-errors'],1);assert.ok(c.rows.length>=10);assert.equal(c.rows[c.rows.length-1][5],null);
});

test('break 7: the position throws on every tick: the recorder ends after 10 in a row and keeps no timer',()=>{
 const f=fixture();f.send('start');f.w.locThrows=true;f.advance(3000);
 const c=f.send('collect');assert.equal(c.ended.moving.why,'the recorder failed');assert.equal(f.timers.size,0);assert.equal(c.counters['tick-errors'],10);
});

test('break 8: the range is left: the recorder ends; stop then calls nothing',()=>{
 const f=fixture();f.send('start');f.advance(1000);f.w.leftRange=true;f.advance(400);
 let c=f.send('collect');assert.equal(c.ended.moving.why,'the range was left');assert.equal(f.timers.size,0);
 const t=f.send('stop');assert.equal(t.restore.called,0);assert.deepEqual(f.calls,['SetShouldMove true']);assert.equal(f.timers.size,0);
});

test('break 9: a new range entry disposes the old record and its timer',()=>{
 const f=fixture();f.send('start');assert.equal(f.timers.size,1);
 const other={toString:()=>'[BP_ShootingRangeController_C_2 - <<APlayerController>>]'};
 f.ctx.LocalRangeController=other;f.ctx.LibGameplay.GetPlayerController=()=>other;
 const s=f.send('start');assert.equal(s.started,true);assert.equal(f.timers.size,1,'only the new recorder');
});

test('break 10: not the original range',()=>{
 const f=fixture();f.ctx.LibJavascript.GetNetMode=()=>1;const s=f.send('start');assert.equal(s.skipped,true);assert.deepEqual(f.calls,[]);
});

test('the hard cap: no timer runs past 30 s after start even if stop comes late',()=>{
 const f=fixture();f.send('start');f.advance(29000);f.send('stop');f.advance(5000);
 const c=f.send('collect');assert.equal(f.timers.size,0);assert.equal(c.ended.after.why,'hard time cap');
});
