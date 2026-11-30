'use strict';
// Offline check of mod/probe/death-pictures.js on stand-ins: the range dummies' health,
// the console command, the clock. It shows the words, that nothing is asked before the
// kill, that seven pictures are asked at 100 to 1300 ms after the kill sample (each on the
// first frame at or past its time), the facts noted per picture, a failing command, the
// 60 s limit, stop, and that nothing is written to a game object.
// ENV DEATH_PICTURES=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.DEATH_PICTURES||path.join(root,'mod/probe/death-pictures.js'),'utf8');

function fixture(opt={}){
 const writes=[],commands=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;}});
 let clock=7000000;const timers=new Map();let nextId=1;
 const w={hp:100,physics:false,montage:'',pos:0,failCommand:false};
 const montage={toString:()=>'['+w.montage+' - <<UAnimMontage>>]'};
 const anim=guard('anim',{GetCurrentActiveMontage:()=>w.montage?montage:null,Montage_GetPosition:()=>w.pos});
 const mesh=guard('mesh',{GetAnimInstance:()=>anim,IsAnySimulatingPhysics:()=>w.physics});
 const dummy=guard('dummy',{toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]',Mesh:mesh,AvatarState:guard('avatar',{getHealth:()=>w.hp})});
 const pc={toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]'};
 const scene={other:false,throws:false};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetPlayerController:()=>{if(scene.throws)throw new Error('no controller');return scene.other?{}:pc;},GetAllActorsOfClass:()=>({OutActors:[dummy]})},
  LibSystem:{GetFrameCount:()=>Math.floor(clock/4)},
  UKismetSystemLibrary:{ExecuteConsoleCommand:(world,command,who)=>{if(w.failCommand)throw new Error('no viewport');commands.push([clock,command,who===pc]);}},
  ASpectrePlayerPawn:function(){},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 // Frames of opt.frameMs (default 4 ms); a timer fires at most once per frame, as in the game.
 const advance=ms=>{const step=opt.frameMs||4;const end=clock+ms;while(clock<end){clock+=step;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due=Math.max(tm.due+tm.ms,clock+1);tm.f();}}};
 return {ctx,w,send,advance,timers,writes,commands,scene};
}

test('words: not started, start, a second start, the record, Aux without a world',()=>{
 const f=fixture();
 assert.deepEqual(f.send('state'),{word:'state',error:'not started'});
 const s=f.send('start');
 assert.equal(s.started,true);assert.deepEqual(s.offsets,[100,300,500,650,800,1000,1300]);assert.equal(s['dummies-seen'],1);
 assert.deepEqual(f.send('start'),{word:'start',started:false,'already-armed':true});
 assert.equal(f.send('state').record.active,true);
 const g=fixture();delete g.ctx.GWorld;assert.equal(g.send('start'),'Aux');
});

test('seven pictures after the kill, none before; each at the first frame at or past its time; the facts beside each',()=>{
 const f=fixture();f.send('start');
 f.advance(5000);
 assert.equal(f.commands.length,0,'nothing before the kill');
 f.w.hp=0;f.advance(40);f.w.montage='AN_Shared_Stand_Death_Forward01_3P_Montage';
 f.advance(500);f.w.pos=0.5;f.advance(80);f.w.montage='';f.w.physics=true;
 f.advance(2000);
 const r=f.send('state').record;
 assert.equal(r.why,'pictures taken');assert.equal(r.active,false);assert.equal(f.timers.size,0);
 assert.equal(f.commands.length,7);assert.ok(f.commands.every(c=>c[1]==='shot showui'&&c[2]));
 assert.equal(r.pictures.length,7);
 assert.deepEqual(r.pictures.map(p=>p['planned-ms']),[100,300,500,650,800,1000,1300]);
 assert.ok(r.pictures.every(p=>p['taken-ms']>=p['planned-ms']&&p['taken-ms']<p['planned-ms']+5),'within one 4 ms frame: '+r.pictures.map(p=>p['taken-ms']));
 assert.ok(r['kill-ms']>=5000&&r['kill-ms']<5000+20,'kill seen within one poll: '+r['kill-ms']);
 assert.deepEqual(r.pictures.map(p=>p.physics),[0,0,0,1,1,1,1]);
 assert.equal(r.pictures[1].montage,'AN_Shared_Stand_Death_Forward01_3P_Montage');assert.equal(r.pictures[3].montage,'none');
 assert.ok(r.pictures.every(p=>p.asked===1&&typeof p.frame==='number'));
 assert.deepEqual(f.writes,[],'nothing written to a game object');
});

test('a long frame: pictures that fall due together are all taken on that frame, the actual times say so',()=>{
 // Frames of 250 ms throughout: 500 and 650 fall due on one frame.
 const h=fixture({frameMs:250});h.send('start');h.advance(1000);h.w.hp=0;h.advance(3000);
 const p=h.send('state').record.pictures;
 assert.equal(p.length,7);
 assert.ok(p.some((x,i)=>i>0&&x['taken-ms']===p[i-1]['taken-ms']),'two on one frame are recorded as such');
});

test('a failing command is counted, the rest go on',()=>{
 const f=fixture();f.send('start');f.advance(500);f.w.failCommand=true;f.w.hp=0;f.advance(2000);
 const r=f.send('state').record;
 assert.equal(r.failed,7);assert.ok(r.pictures.every(p=>p.asked===0));assert.equal(r.why,'pictures taken');
});

test('no kill: the probe ends at 60 s without a picture; the range left ends it; stop removes it',()=>{
 const f=fixture();f.send('start');f.advance(61000);
 const r=f.send('state').record;
 assert.equal(r.why,'no kill in the time');assert.equal(f.commands.length,0);assert.equal(f.timers.size,0);
 const g=fixture();g.send('start');g.scene.other=true;g.advance(100);
 assert.match(g.send('state').record.why,/range was left/);
 const h=fixture();h.send('start');h.advance(100);
 const s=h.send('stop');assert.equal(s.removed,true);assert.equal(h.ctx.deathPictures,undefined);assert.equal(h.timers.size,0);
 assert.equal(h.send('start').started,true,'a new start after stop');
});

test('fault (facts-probe.md, second reading): a range check that throws on every tick ends the probe after 10 failed ticks, before and after the kill',()=>{
 // Before the fix the throw skipped the 60 s limit, so the 16 ms timer ran for ever.
 const f=fixture();f.send('start');f.scene.throws=true;f.advance(70000);
 const r=f.send('state').record;
 assert.equal(r.why,'the range check failed');assert.equal(r.active,false);assert.equal(f.timers.size,0,'no timer left');
 assert.equal(r['tick-errors'],10);assert.equal(f.commands.length,0);
 // After the kill (the 1 ms timer): the same end, with the pictures taken so far kept.
 const g=fixture();g.send('start');g.advance(500);g.w.hp=0;g.advance(350);g.scene.throws=true;g.advance(5000);
 const s=g.send('state').record;
 assert.equal(s.why,'the range check failed');assert.equal(g.timers.size,0);assert.equal(s.pictures.length,2,'100 and 300 ms taken before the throws');
});

test('fault, the limit: failed ticks below 10 do not keep the probe past 60 s',()=>{
 const f=fixture();f.send('start');
 for(let i=0;i<9;i++){f.scene.throws=true;f.advance(16);f.scene.throws=false;f.advance(6000);}
 f.advance(10000);
 const r=f.send('state').record;
 assert.equal(f.timers.size,0);assert.equal(r.active,false);assert.match(r.why,/no kill in the time|time cap/);assert.equal(r['tick-errors'],9);
});
