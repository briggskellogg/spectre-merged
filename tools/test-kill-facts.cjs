'use strict';
// Offline check of mod/probe/kill-facts.js on stand-ins: the game mode and state, the
// teams' alive counts, the dummy's and the local player's player states with two avatar
// states each, the dummy pawn and its kill function, the clock and the timers. It shows
// the words, a full reading, that nothing is written and the kill function is never
// called, the arm's kill readings, and that each break below leaves 'error: ...' (or
// 'none') in its own cell only and never stops the probe.
// ENV KILL_FACTS=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.KILL_FACTS||path.join(root,'mod/probe/kill-facts.js'),'utf8');
const KILL='^AAQF9Ig5ryf5ZfIXkbdqW+80-',SUICIDE='^AAOFpLcISCdxuaDTGpciviJM6';

function fixture(opt={}){
 const writes=[],calls=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;}});
 let clock=9000000;const timers=new Map();let nextId=1;
 const w={dummyHp:100,secondHp:100,rangeThrows:false,scanThrows:false};
 const avatar=(label,team,hp,pawnRef)=>guard(label,{toString:()=>'['+label+' - <<ASpectreAvatarState>>]',
  getPawn:()=>pawnRef.p,PawnPrivate:null,IsDead:()=>false,IsAlive:()=>hp()>0,GetCurrentHealth:()=>hp(),getHealth:()=>hp(),
  IsAvatarStateActive:()=>pawnRef.active,IsLastLivingAvatar:()=>false,GetTeamNum:()=>team,GetOwningPlayerState:()=>pawnRef.ps});
 const dRef={p:null,active:true,ps:null},d2Ref={p:null,active:false,ps:null};
 const dAvatar=avatar('dummy-avatar-0',1,()=>w.dummyHp,dRef),dAvatar2=avatar('dummy-avatar-1',1,()=>w.secondHp,d2Ref);
 const dummy=guard('dummy',{toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]',AvatarState:dAvatar,
  GetLocalRole:()=>3,GetRemoteRole:()=>1,IsDead:()=>false,bIsDead:false,getHealth:()=>w.dummyHp,GetTeamNum:()=>1,
  [KILL]:function(){calls.push('kill');},[SUICIDE]:function(){calls.push('suicide');}});
 dRef.p=dummy;
 const dps=guard('dummy-ps',{toString:()=>'[BP_Dummy_PlayerState_C_1 - <<ASpectrePlayerState>>]',GetTeamNum:()=>1,
  NumAvatarStatesAlive(){return [dAvatar,dAvatar2].filter(a=>a.GetCurrentHealth()>0&&a.getPawn()).length;},
  GetActiveAvatar:()=>dAvatar,GetAvatarStates:()=>[dAvatar,dAvatar2],AvatarStates:[dAvatar,dAvatar2]});
 dRef.ps=dps;d2Ref.ps=dps;
 const oRef={p:null,active:true,ps:null},o2Ref={p:null,active:false,ps:null};
 const own=avatar('own-avatar-0',0,()=>100,oRef),own2=avatar('own-avatar-1',0,()=>100,o2Ref);
 const body=guard('body',{toString:()=>'[BP_Pawn_C_1 - <<ASpectrePlayerPawn>>]',IsDead:()=>false,GetTeamNum:()=>0,GetLocalRole:()=>2});
 oRef.p=body;o2Ref.p=guard('body2',{toString:()=>'[BP_Pawn_C_2]',IsDead:()=>false});
 const ps=guard('local-ps',{toString:()=>'[BP_ShootingRangePlayerState_C_1 - <<ASpectrePlayerState>>]',GetTeamNum:()=>0,
  NumAvatarStatesAlive:()=>2,GetActiveAvatar:()=>own,GetAvatarStates:()=>[own,own2],AvatarStates:[own,own2]});
 oRef.ps=ps;o2Ref.ps=ps;
 const gs=guard('gs',{toString:()=>'[JS_ShootingRangeGameState_C_0 - <<ASpectreMatchGameState>>]',RoundState:4,GetRoundState:()=>4,MatchState:'InProgress',
  GetNumTeams:()=>2,GetTeamAliveCount:t=>t===0?1:(w.dummyHp>0||w.secondHp>0?1:0),PlayerArray:[ps,dps]});
 const gm=guard('gm',{toString:()=>'[JS_ShootingRangeGameMode_C_0 - <<ASpectreMatchGameMode>>]',GetClass:()=>({toString:()=>'[JS_ShootingRangeGameMode_C]'}),
  bEnableEliminationRules:true,GetRoundState:()=>4,isInRoundCombat:()=>true,GetMatchState:()=>'InProgress',bPostCombatHasPutDownWeapons:false,
  bShouldDestroyAndTearOffPawnsOnDeath:false,ReceiveKilled(){calls.push('ReceiveKilled');},ShouldPlayerDropInventoryOnDeath:()=>false,GameState:gs});
 const pc=guard('pc',{toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]',PlayerState:ps,K2_GetPawn:()=>body});
 const scene={other:false};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetPlayerController:()=>{if(w.rangeThrows)throw new Error('no controller');return scene.other?{}:pc;},
   GetAllActorsOfClass:()=>{if(w.scanThrows)throw new Error('scan broke');return {OutActors:[body,dummy]};},GetGameMode:()=>gm,GetGameState:()=>gs},
  LibSystem:{GetFrameCount:()=>Math.floor(clock/4)},
  UJavascriptLibrary:{IsPendingKill:()=>false},
  ASpectrePlayerPawn:function(){},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const advance=ms=>{const step=opt.frameMs||4;const end=clock+ms;while(clock<end){clock+=step;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due=Math.max(tm.due+tm.ms,clock+1);tm.f();}}};
 return {ctx,w,send,advance,timers,writes,calls,scene,gm,gs,dps,ps,dummy,dAvatar,dAvatar2,pc};
}
const isError=v=>typeof v==='string'&&v.startsWith('error: ');

test('Aux without a world; the word is cleared; an unknown word',()=>{
 const f=fixture();delete f.ctx.GWorld;f.ctx.scriptStageWord='read';
 assert.equal(vm.runInContext(source,f.ctx),'Aux');
 const g=fixture();g.send('read');assert.equal(g.ctx.scriptStageWord,undefined);
 assert.equal(g.send('jump').error,'unknown word');
 const h=fixture();h.ctx.scriptStageWord=undefined;assert.equal(JSON.parse(vm.runInContext(source,h.ctx)).word,'read','no word is read');
});

test('a full reading: every question of the second reading has its cell, nothing written, the kill function never called',()=>{
 const f=fixture();const r=f.send('read').reading;
 assert.equal(r.mode['elimination-rules'],1);assert.equal(r.mode['elimination-rules-kind'],'boolean');
 assert.equal(r.mode['round-state'],4);assert.equal(r.mode['in-round-combat'],1);assert.equal(r.mode['match-state'],'InProgress');
 assert.match(r.mode.class,/JS_ShootingRangeGameMode_C/);assert.equal(r.mode['receive-killed-kind'],'function');
 assert.equal(r.state['same-as-world'],1);assert.equal(r.state['round-state-property'],4);assert.equal(r.state['match-state-property'],'InProgress');
 assert.deepEqual(r.teams,[{team:0,'alive-count':1},{team:1,'alive-count':1}]);
 assert.equal(r['dummy-pawns'].length,1);const p=r['dummy-pawns'][0];
 assert.equal(p['local-role'],3);assert.equal(p['is-dead'],0);assert.equal(p.health,100);
 assert.equal(p['kill-function'],'function');assert.equal(p['kill-function-in'],1);assert.equal(p['suicide-function'],'function');
 const d=r['dummy-player-state'];assert.equal(d['num-alive'],1,'the second avatar has no pawn');assert.equal(d['num-alive-kind'],'function');assert.equal(d['avatar-count'],2);
 assert.equal(d.avatars.length,2);assert.equal(d.avatars[0]['is-active'],1);assert.equal(d.avatars[1]['is-active'],0);
 assert.equal(d.avatars[0]['is-dead'],0);assert.equal(d.avatars[0]['is-alive'],1);assert.match(d.avatars[0].pawn,/ShootingRange_Dummy/);assert.equal(d.avatars[1].pawn,'none');
 const l=r['local-player-state'];assert.equal(l['num-alive'],2);assert.equal(l.avatars.length,2);assert.equal(l['in-player-array'],1);
 assert.deepEqual(f.writes,[],'nothing written');assert.deepEqual(f.calls,[],'no kill, suicide or ReceiveKilled call');
 assert.equal(f.timers.size,0,'a read leaves no timer');
});

test('break 1: the game mode cannot be read; the rest of the reading stands',()=>{
 const f=fixture();f.ctx.LibGameplay.GetGameMode=()=>{throw new Error('no mode');};
 const r=f.send('read').reading;
 assert.equal(r.mode,'none');assert.ok(isError(r['mode-error']));
 assert.equal(r.state['round-state'],4,'the world game state is used');assert.equal(r.teams[1]['alive-count'],1);
});

test('break 2: GetTeamAliveCount throws; break 3: GetNumTeams throws (teams 0 and 1 are still asked)',()=>{
 const f=fixture();f.gs.GetTeamAliveCount=()=>{throw new Error('count broke');};
 let r=f.send('read').reading;assert.ok(r.teams.every(t=>isError(t['alive-count'])));assert.equal(r.mode['elimination-rules'],1);
 const g=fixture();g.gs.GetNumTeams=()=>{throw new Error('teams broke');};
 r=g.send('read').reading;assert.ok(isError(r.state['num-teams']));assert.equal(r.teams.length,2);assert.equal(r.teams[0]['alive-count'],1);
});

test('break 4: NumAvatarStatesAlive absent; break 5: GetAvatarStates throws; break 6: one avatar IsDead throws',()=>{
 const f=fixture();delete f.dps.NumAvatarStatesAlive;
 let r=f.send('read').reading;assert.equal(r['dummy-player-state']['num-alive'],'absent');assert.equal(r['dummy-player-state']['num-alive-kind'],'undefined');
 const g=fixture();g.dps.GetAvatarStates=()=>{throw new Error('list broke');};
 r=g.send('read').reading;assert.ok(isError(r['dummy-player-state'].avatars));assert.equal(r['dummy-player-state']['avatar-count-property'],2);
 const h=fixture();h.dAvatar2.IsDead=()=>{throw new Error('dead broke');};
 r=h.send('read').reading;const a=r['dummy-player-state'].avatars;assert.ok(isError(a[1]['is-dead']));assert.equal(a[0]['is-dead'],0);assert.equal(a[1]['is-alive'],1);
});

test('break 7: a throwing getter for the elimination flag; break 8: the actor scan throws',()=>{
 const f=fixture();Object.defineProperty(f.gm,'bEnableEliminationRules',{get(){throw new Error('flag broke');},configurable:true});
 let r=f.send('read').reading;assert.ok(isError(r.mode['elimination-rules']));assert.equal(r.mode['round-state'],4);
 const g=fixture();g.w.scanThrows=true;
 r=g.send('read').reading;assert.ok(isError(r['dummies-error']));assert.deepEqual(r['dummy-pawns'],[]);assert.equal(r['dummy-player-state'],'none');
 assert.equal(r['local-player-state']['num-alive'],2);
 const rep=g.send('report').report;assert.ok(rep.counters['cell-errors']>=0&&rep.counters['scan-errors']===1);
});

test('break 9: the dummy pawn without a kill function, and a pawn whose every read throws',()=>{
 const f=fixture();delete f.dummy[KILL];
 let r=f.send('read').reading;assert.equal(r['dummy-pawns'][0]['kill-function'],'undefined');assert.equal(r['dummy-pawns'][0]['kill-function-in'],0);
 const g=fixture();
 for(const k of ['GetLocalRole','GetRemoteRole','IsDead','getHealth','GetTeamNum'])g.dummy[k]=()=>{throw new Error(k+' broke');};
 r=g.send('read').reading;const p=r['dummy-pawns'][0];
 for(const k of ['local-role','remote-role','is-dead','health','team'])assert.ok(isError(p[k]),k);
 assert.equal(p['avatar-health'],100);assert.deepEqual(g.calls,[]);
});

test('arm: the kill reading on the poll that sees the kill, one 1,000 ms later, then it ends; nothing is called',()=>{
 const f=fixture();const a=f.send('arm');assert.equal(a.armed,true);assert.equal(f.timers.size,1);
 assert.equal(f.send('arm')['already-armed'],true);
 f.advance(3000);f.w.dummyHp=0;f.w.secondHp=0;f.advance(1500);
 const s=f.send('read');
 assert.equal(s.arm.why,'kill readings taken');assert.equal(s.arm.active,false);assert.equal(f.timers.size,0);
 assert.equal(s['kill-readings'].length,2);
 const [k0,k1]=s['kill-readings'];
 assert.equal(k0.label,'kill+0');assert.equal(k0['after-kill-ms'],0);assert.equal(k1.label,'kill+1000');assert.ok(k1['after-kill-ms']>=1000&&k1['after-kill-ms']<1020);
 assert.ok(s.arm['kill-ms']>=3000&&s.arm['kill-ms']<3020);
 assert.equal(k0.teams[1]['alive-count'],0);assert.equal(k0['dummy-player-state']['num-alive'],0);
 assert.deepEqual(f.calls,[]);assert.deepEqual(f.writes,[]);
 assert.equal(f.send('arm')['armed-before'],true,'one arm per entry');
});

test('arm: no kill ends at 60 s; the range left ends it; stop clears the timer and removes the global',()=>{
 const f=fixture();f.send('arm');f.advance(61000);
 assert.equal(f.send('report').report.arm.why,'no kill in the time');assert.equal(f.timers.size,0);
 const g=fixture();g.send('arm');g.scene.other=true;g.advance(100);assert.equal(g.send('report').report.arm.why,'the range was left');
 const h=fixture();h.send('arm');h.advance(100);const s=h.send('stop');
 assert.equal(s.removed,true);assert.equal(h.ctx.killFacts,undefined);assert.equal(h.timers.size,0);
});

test('break 10: the range check throws on every tick; the arm ends after 10 failures and keeps no timer',()=>{
 const f=fixture();f.send('arm');f.w.rangeThrows=true;f.advance(1000);
 const r=f.send('report').report;
 assert.equal(r.arm.why,'the range check failed');assert.equal(r.counters['tick-errors'],10);assert.equal(f.timers.size,0);
});

test('break 11: the range check throws only now and then; the time cap still ends the arm',()=>{
 const f=fixture();f.send('arm');
 // One failure every 2 s: never 10 in a row matters not, the count is total; keep it under 10.
 for(let i=0;i<9;i++){f.w.rangeThrows=true;f.advance(16);f.w.rangeThrows=false;f.advance(5000);}
 f.advance(20000);
 const r=f.send('report').report;assert.equal(f.timers.size,0);assert.equal(r.arm.why,'no kill in the time');assert.ok(r.counters['tick-errors']>=9);
});

test('a new range entry (another controller) disposes the old state and its timer',()=>{
 const f=fixture();f.send('arm');assert.equal(f.timers.size,1);
 const other={toString:()=>'[BP_ShootingRangeController_C_2 - <<APlayerController>>]',PlayerState:f.ps,K2_GetPawn:()=>null};
 f.ctx.LocalRangeController=other;f.ctx.LibGameplay.GetPlayerController=()=>other;
 const r=f.send('read');assert.equal(f.timers.size,0);assert.equal(r.arm.active,false);assert.equal(r.arm.started,null);
});

test('replies stay under 38,000 characters: report drops the oldest readings and says how many',()=>{
 const f=fixture();for(let i=0;i<24;i++)f.send('read');
 const t=vm.runInContext((f.ctx.scriptStageWord='report',source),f.ctx);
 assert.ok(t.length<=38000,'length '+t.length);
 const r=JSON.parse(t);assert.equal(r.report.counters.readings,24);
 if(r['readings-omitted'])assert.equal(r.readings.length+r['readings-omitted'],24);
 f.send('read');assert.equal(f.send('report').report.counters['readings-dropped'],1,'at most 24 kept');
});
