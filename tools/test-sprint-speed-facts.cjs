'use strict';
// Offline check of mod/probe/sprint-speed-facts.js on stand-ins: the body, its ability
// systems (one object or several), the tags, the console command, the clock. It shows the
// words, the identity letters, the tag on each system per sample, the pictures planned
// from the tag's edges (+300/+900 on, +900 off, at most 12), collect and pages, a failing
// read and a failing picture, a change of the lookup's system, the body changing, the
// sample cap, and that nothing is written to a game object.
// ENV SPRINT_SPEED_FACTS=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.SPRINT_SPEED_FACTS||path.join(root,'mod/probe/sprint-speed-facts.js'),'utf8');

function fixture(opt={}){
 const writes=[],commands=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;}});
 let clock=5000000;const timers=new Map();let nextId=1;
 const w={fwd:0,speed:0,modifier:0.84,crouch:false,crouched:false,failCommand:false,throwModifier:false,netMode:0};
 const ascOf=label=>{const tags=new Set();return guard(label,{tags,toString:()=>'['+label+' - <<USpectreAbilitySystemComponent>>]',GetOwnedGameplayTags:()=>({TagContainer:tags}),HasMatchingGameplayTag:t=>tags.has(t.TagName)});};
 const avatarAsc=ascOf('asc-avatar');
 const lookupAsc=opt.split?ascOf('asc-lookup'):avatarAsc;
 const sys={avatar:avatarAsc,lookup:lookupAsc,current:lookupAsc};
 const avatar=guard('avatar',{SpectreAbilitySystem:avatarAsc,GetSpectreAbilitySystemComponent:()=>avatarAsc});
 let pawn;
 const comp=guard('comp',{GetMaxSpeed:()=>600*w.modifier,GetOwner:()=>pawn});
 const mv=guard('movement',{GetInputVector2D:()=>({X:w.fwd,Y:0}),WantsToCrouch:()=>w.crouch});
 pawn=guard('pawn',{toString:()=>'[BP_Spectre_Player_C_1 - <<ASpectrePlayerPawn>>]',GetSpectreAbilitySystemComponent:()=>avatarAsc,GetAvatarState:()=>avatar,
  GetMovementComponent:()=>comp,SpectreMovement:mv,GetVelocity:()=>({X:w.speed,Y:0,Z:0}),
  GetCurrentMaxSpeedModifier:()=>{if(w.throwModifier)throw new Error('modifier unreadable');return w.modifier;},GetMaxMoveSpeed:()=>600,GetWalkSpeedModifier:()=>0.518,IsCrouching:()=>w.crouched});
 const scene={pawn};
 const pc={toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]',K2_GetPawn:()=>scene.pawn};
 function FGameplayTag(){}
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>w.netMode},
  LibGameplay:{GetPlayerController:()=>pc},
  LibAbilitySystem:{GetAbilitySystemComponent:a=>a===pawn?sys.current:null},
  LibGameplayTag:{HasTag:(container,tag,exact)=>exact===true&&container.has(tag.TagName)},
  UKismetSystemLibrary:{ExecuteConsoleCommand:(world,command,who)=>{if(w.failCommand)throw new Error('no viewport');commands.push([clock,command,who===pc]);}},
  FGameplayTag,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,Set,
 };
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const advance=ms=>{const step=opt.frameMs||10;const end=clock+ms;while(clock<end){clock+=step;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due=Math.max(tm.due+tm.ms,clock+1);tm.f();}}};
 const sprint=(on,where='avatar')=>{for(const s of where==='both'?[avatarAsc,lookupAsc]:[sys[where]])on?s.tags.add('Ability.Status.Sprinting'):s.tags.delete('Ability.Status.Sprinting');};
 return {ctx,w,send,advance,timers,writes,commands,sys,sprint,scene,pawn,ascOf};
}
const rowsOf=f=>{const out=[];for(let n=0;n<10;n++){const p=f.send('collect-'+n);out.push(...p.rows);if(p.done)return [out,p];}throw Error('no end');};
const col=(cols,name)=>{const i=cols.indexOf(name);assert.ok(i>=0,'column '+name);return i;};

test('words: not started, start, a second start, report, stop removes, Aux, wrong net mode',()=>{
 const f=fixture();
 assert.deepEqual(f.send('report'),{word:'report',error:'not started'});
 const s=f.send('start');
 assert.equal(s.started,true);assert.equal(s['sample-ms'],50);assert.equal(s['max-samples'],400);
 assert.equal(f.ctx.scriptStageWord,undefined,'the word is cleared');
 assert.deepEqual(f.send('start'),{word:'start',started:false,'already-sampling':true});
 assert.equal(f.send('report').report.active,true);
 const stop=f.send('stop');assert.equal(stop.removed,true);assert.equal(stop.report.why,'stopped by the stage');
 assert.equal(f.ctx.sprintSpeedFacts,undefined);assert.equal(f.timers.size,0);
 const g=fixture();delete g.ctx.GWorld;assert.equal(g.send('start'),'Aux');
 const h=fixture();h.w.netMode=1;assert.match(h.send('start').error,/standalone/);assert.equal(h.ctx.sprintSpeedFacts,undefined);
});

test('one ability system: every source gets letter a, one tag column',()=>{
 const f=fixture();const s=f.send('start');
 assert.deepEqual(s.systems,{pawn:'a','avatar-field':'a',avatar:'a',lookup:'a','lookup-owner':'a'});
 assert.equal(s.letters.length,1);assert.equal(s['match-function'],'function');
 assert.deepEqual(s.columns,['ms','fwd','speed','max-speed','modifier','tag-a','match-lookup','walking-lookup','crouch','is-crouching','lookup-letter','shot']);
});

test('two systems: the lookup is b, and a tag on the avatar system only shows as tag-a 1, tag-b 0, match-lookup 0',()=>{
 const f=fixture({split:true});const s=f.send('start');
 assert.equal(s.systems['avatar-field'],'a');assert.equal(s.systems.lookup,'b');assert.equal(s.systems['lookup-owner'],'b');
 f.w.fwd=1;f.w.speed=503.3;f.advance(500);f.sprint(true);f.advance(500);
 const [rows,p]=rowsOf(f);const c=p.columns;
 const last=rows[rows.length-1];
 assert.equal(last[col(c,'tag-a')],1);assert.equal(last[col(c,'tag-b')],0);assert.equal(last[col(c,'match-lookup')],0);
 assert.equal(last[col(c,'lookup-letter')],'b');assert.equal(last[col(c,'fwd')],1);assert.equal(last[col(c,'speed')],503.3);
 assert.equal(last[col(c,'modifier')],0.84);assert.equal(last[col(c,'max-speed')],504);
 assert.deepEqual(f.writes,[],'nothing written to a game object');
});

test('pictures: +300 and +900 after the tag goes on, +900 after it goes off, the command and order',()=>{
 const f=fixture();f.send('start');
 f.advance(1000);assert.equal(f.commands.length,0,'nothing before the tag');
 f.sprint(true);f.advance(1200);f.sprint(false);f.advance(1500);
 const r=f.send('report').report;
 assert.deepEqual(r.pictures.map(p=>p.label),['on-300-1','on-900-1','off-900-1']);
 assert.equal(f.commands.length,3);assert.ok(f.commands.every(c=>c[1]==='shot showui'&&c[2]));
 const on=r.pictures[0].ms;assert.ok(on>=1300&&on<1400,'on-300 within a sample: '+on);
 assert.ok(r.pictures[1].ms-r.pictures[0].ms>=550&&r.pictures[1].ms-r.pictures[0].ms<=650);
 const [rows,p]=rowsOf(f);const shots=rows.map(x=>x[col(p.columns,'shot')]).filter(Boolean);
 assert.deepEqual(shots,['on-300-1','on-900-1','off-900-1'],'each picture is on its row');
});

test('at most 12 pictures over many sprints; the ones past the cap are counted',()=>{
 const f=fixture();f.send('start');
 for(let i=0;i<6;i++){f.sprint(true);f.advance(1000);f.sprint(false);f.advance(1000);}
 const r=f.send('report').report;
 assert.equal(r.pictures.length,12);assert.equal(f.commands.length,12);
 assert.equal(r.counters['shots-over-cap'],6);assert.equal(r.pictures[11].label,'off-900-4');
 assert.deepEqual(r.pictures.slice(0,3).map(p=>p.label),['on-300-1','on-900-1','off-900-1']);
 assert.equal(r.pictures[9].label,'on-300-4');
});

test('collect ends the sampling, pages are cut from one fixed record',()=>{
 const f=fixture();f.send('start');f.advance(1000);
 const p0=f.send('collect');
 assert.equal(p0.page,0);assert.equal(p0.overview.kind,'overview');assert.equal(p0.active,false);
 assert.equal(p0.overview.report.why,'collected');assert.equal(f.timers.size,0);
 const n=p0.total;f.advance(1000);assert.equal(f.send('collect-0').total,n,'no rows after collect');
 assert.ok(n>=19&&n<=22,'about 20 samples in 1 s: '+n);
});

test('a failing read and a failing picture leave notes and the sampling goes on',()=>{
 const f=fixture();f.send('start');f.w.throwModifier=true;f.w.failCommand=true;
 f.sprint(true);f.advance(1000);
 const r=f.send('report').report;
 assert.equal(r.active,true);assert.ok(r.counters['cell-errors']>0);assert.ok(r.counters['shot-failures']>=1);
 assert.equal(r.pictures.length,0);
 const [rows,p]=rowsOf(f);assert.match(String(rows[rows.length-1][col(p.columns,'modifier')]),/^error: /);
});

test('the lookup changing to another system is noted and its letter recorded',()=>{
 const f=fixture({split:true});f.send('start');f.advance(200);
 f.sys.current=f.sys.avatar;f.advance(200);
 const r=f.send('report').report;
 assert.ok(r.notes.some(n=>/lookup letter b -> a/.test(n)),'note: '+r.notes);
 const [rows,p]=rowsOf(f);assert.equal(rows[rows.length-1][col(p.columns,'lookup-letter')],'a');
});

test('the body changing ends the sampling; the cap ends it at 400',()=>{
 const f=fixture();f.send('start');f.advance(200);f.scene.pawn={};f.advance(200);
 assert.equal(f.send('report').report.why,'the range was left or the body changed');assert.equal(f.timers.size,0);
 const g=fixture();g.send('start');g.advance(30000);
 const r=g.send('report').report;assert.equal(r.why,'sample cap');assert.equal(r.counters.samples,400);assert.equal(g.timers.size,0);
});

// Second reading (2026-11-30): faults found and their tests.
test('a lookup that turns into a system first met after start keeps every row at the length of the columns',()=>{
 const f=fixture({split:true});f.send('start');f.advance(200);
 f.sys.current=f.ascOf('asc-third');f.advance(300);
 const r=f.send('report').report;
 assert.ok(r.notes.some(n=>/lookup letter b -> c/.test(n)),'note: '+r.notes);
 const [rows,p]=rowsOf(f);
 for(const row of rows)assert.equal(row.length,p.columns.length,'row '+row[0]);
 assert.equal(rows[rows.length-1][col(p.columns,'lookup-letter')],'c');
 assert.equal(rows[rows.length-1][col(p.columns,'shot')],'');
});
test('is-crouching reads pawn.IsCrouching() apart from the wish to crouch',()=>{
 const f=fixture();f.send('start');f.w.crouched=true;f.advance(200);
 const [rows,p]=rowsOf(f);const last=rows[rows.length-1];
 assert.equal(last[col(p.columns,'is-crouching')],1);assert.equal(last[col(p.columns,'crouch')],0);
 assert.deepEqual(f.writes,[]);
});
test('a lookup whose function read throws still starts; match-lookup says no function',()=>{
 const f=fixture({split:true});
 Object.defineProperty(f.sys.lookup,'HasMatchingGameplayTag',{get(){throw new Error('unreadable');}});
 const s=f.send('start');assert.equal(s.started,true,JSON.stringify(s));assert.match(String(s['match-function']),/^error: /);
 f.advance(200);const [rows,p]=rowsOf(f);assert.equal(rows[rows.length-1][col(p.columns,'match-lookup')],'no function');
});
