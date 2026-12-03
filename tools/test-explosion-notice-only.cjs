// Offline tests for mod/candidate/explosion-notice-only.js and its setup-step copy
// mod/restore-local-explosion-notice-only.js (when present). Run: node --test tools/test-explosion-notice-only.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const candidatePath=path.join(root,'mod/candidate/explosion-notice-only.js');
const source=fs.readFileSync(candidatePath,'utf8');

function delegate(opts={}){const fns=[];return {Add(f){if(opts.addThrows)throw Error('delegate refused');fns.push(f);},Remove(f){const i=fns.indexOf(f);if(i>=0)fns.splice(i,1);},fire(...a){for(const f of fns.slice())f(...a);},get count(){return fns.length;}};}
const vec=(X,Y,Z)=>({X,Y,Z});
function world(opts={}){
 const timers=[];let clock=0;
 const st=(f,ms)=>{const t={at:clock+(ms||0),f,every:0};timers.push(t);return t;};
 const si=(f,ms)=>{const t={at:clock+ms,f,every:ms};timers.push(t);return t;};
 const clear=t=>{const i=timers.indexOf(t);if(i>=0)timers.splice(i,1);};
 const advance=ms=>{const end=clock+ms;for(;;){timers.sort((a,b)=>a.at-b.at);const t=timers[0];if(!t||t.at>end)break;clock=t.at;if(t.every)t.at+=t.every;else timers.shift();t.f();}clock=end;};
 const fx=[],cueCalls=[];
 const player={toString(){return '[BP_Spectre_Pawn_FT_C_1 - <<X>>]';}};
 // The cue routes exist in the fixture only to show that the candidate never uses them.
 class UAbilitySystemComponent{constructor(n){this.n=n;this.AvatarActor=player;}toString(){return '['+this.n+' - <<X>>]';}MakeEffectContext(){cueCalls.push('context');return {};}
  OnInvokeGameplayCueExecuted_WithParams(){cueCalls.push('multicast');}}
 const sourceAsc=new UAbilitySystemComponent('BP_SpectreAbilitySystem_C_1');
 class AActor{constructor(n){this.n=n;this.OnDestroyed=delegate();this.pending=false;}toString(){return '['+this.n+' - <<X>>]';}K2_GetActorLocation(){return vec(5,6,7);}}
 class AAbilityProjectile extends AActor{constructor(n){super(n);this.OnProjectileExploded=delegate({addThrows:opts.addThrows});this.Mesh={hidden:false};this.ExplosionSystem=null;this.ExplosionGameplayCueTag={TagName:'None'};this.bExploded=false;}
  K2_GetAbilitySystemComponent(){return null;}GetSpawnedActorData(){return {GetSourceAbilitySystem(){return sourceAsc;}};}}
 class JS_BaseProjectile extends AAbilityProjectile{Client_OnExploded(){if(opts.notifyThrows)throw Error('native refused');if(this.ExplosionSystem)fx.push(this.ExplosionSystem);}}
 class Sub extends JS_BaseProjectile{Client_OnExploded(){super.Client_OnExploded();this.Mesh.hidden=true;}}
 const actors=[];
 const pc={toString(){return '[ShootingRangeController_C_0]';}};
 let playerController=pc;
 const LibAbilitySystem={
  MakeGameplayCueParameters(){cueCalls.push('params');return {};},
  ExecuteGameplayCueUsingAbilitySystem(){cueCalls.push('execute');}
 };
 // The fixture's own clock answers Date.now(), as in tools/test-grenade-effects.cjs, should the candidate stamp times.
 const ctx={GWorld:{},LocalRangeController:pc,console,Math,JSON,Array,Object,String,Number,Map,WeakSet,Set,Error,Date:{now:()=>clock},
  setTimeout:st,setInterval:si,clearInterval:clear,
  LibJavascript:{GetNetMode(){return opts.netMode||0;}},
  LibGameplay:{GetAllActorsOfClass(w,cls){if(opts.listThrows)throw Error('list refused');return {OutActors:actors.filter(a=>a instanceof cls&&!a.pending)};},GetPlayerController(){return playerController;}},
  LibAbilitySystem,FVector:{makeVector:vec},FGameplayTag:function(){this.TagName='None';},FGameplayTagContainer:function(){this.GameplayTags=[];},
  FPredictionKey:function(){this.Current=0;},
  UJavascriptLibrary:{IsPendingKill(o){return !!o.pending;}},AAbilityProjectile,JS_BaseProjectile,UAbilitySystemComponent};
 if(opts.noRoutine)delete JS_BaseProjectile.prototype.Client_OnExploded;
 ctx.global=ctx;vm.createContext(ctx);
 const run=(src,word)=>{ctx.scriptStageWord=word;return JSON.parse(vm.runInContext(src,ctx));};
 const splinterChild=n=>{const p=new Sub('GAP_Soldier_Splinter_SubProjectile_C_'+n);p.ExplosionGameplayCueTag={TagName:'GameplayCue.Ability.Soldier.Splinter.Explosion'};actors.push(p);return p;};
 const mainGrenade=()=>{const p=new JS_BaseProjectile('GAP_Soldier_Splinter_C_100');actors.push(p);return p;};
 const toxin=()=>{const p=new JS_BaseProjectile('GAP_ToxinGrenade_C_7');p.ExplosionSystem='NS_ToxinGrenade_Explosion';actors.push(p);return p;};
 const explode=(p,hit)=>{p.bExploded=true;p.OnProjectileExploded.fire(hit||{Location:vec(10,20,12),Normal:vec(0,0,1)});};
 return {ctx,run,advance,actors,fx,cueCalls,explode,splinterChild,mainGrenade,toxin,classes:{JS_BaseProjectile,Sub,UAbilitySystemComponent},
  setPlayerController(v){playerController=v;},get clock(){return clock;}};
}
const report=w=>w.ctx.localExplosionNoticeOnly.report();
const classOf=(w,c)=>report(w).classes[c];
const child='GAP_Soldier_Splinter_SubProjectile_C';

test('every reply begins with ran:true; install, report and remove; the original restored and the listeners removed',()=>{
 const w=world();
 const notice=w.classes.JS_BaseProjectile.prototype.Client_OnExploded;
 const r=w.run(source,undefined);
 assert.equal(Object.keys(r)[0],'ran');assert.equal(r.installed,true);
 assert.notEqual(w.classes.JS_BaseProjectile.prototype.Client_OnExploded,notice,'the stand-down watch is in place');
 const k=w.splinterChild(1);w.advance(60);assert.equal(k.OnProjectileExploded.count,1);assert.equal(k.OnDestroyed.count,1);
 const rep=w.run(source,'report');assert.equal(Object.keys(rep)[0],'ran');assert.equal(rep.report.active,true);
 assert.equal(rep.report.seen,1);assert.equal(rep.report.listening,1);assert.equal('cue-watch' in rep.report,false);
 const rem=w.run(source,'remove');assert.equal(Object.keys(rem)[0],'ran');assert.equal(rem.removed,true);
 assert.equal(w.classes.JS_BaseProjectile.prototype.Client_OnExploded,notice);
 assert.equal(Object.prototype.hasOwnProperty.call(w.classes.JS_BaseProjectile.prototype,'Client_OnExploded'),true);
 assert.equal(k.OnProjectileExploded.count,0);assert.equal(k.OnDestroyed.count,0);
 w.explode(k);w.advance(100);assert.equal(k.Mesh.hidden,false,'nothing runs after remove');
 for(const word of ['report','nonsense']){const x=w.run(source,word);assert.equal(Object.keys(x)[0],'ran');assert.equal(x.installed,false);}
 assert.equal(w.run(source,'remove').removed,false);
});

test('refuses outside the standalone range, without the routine, and beside the two-notice candidate, never throwing',()=>{
 const a=world({netMode:1}).run(source,'install');
 assert.equal(Object.keys(a)[0],'ran');assert.equal(a.installed,false);assert.match(a.why,/standalone/);
 const b=world({noRoutine:true}).run(source,'install');
 assert.equal(b.installed,false);assert.match(b.why,/routine/);
 const w=world();w.ctx.localExplosionNotices={dispose(){},report(){return {};}};
 const c=w.run(source,'install');
 assert.equal(Object.keys(c)[0],'ran');assert.equal(c.installed,false);assert.match(c.why,/two-notice/);
 assert.equal(w.ctx.localExplosionNoticeOnly,undefined);
});

test('a second install replaces the first: one wrapper, one notice per explosion',()=>{
 const w=world();const notice=w.classes.JS_BaseProjectile.prototype.Client_OnExploded;
 w.run(source,'install');w.run(source,'install');
 const k=w.splinterChild(1);w.advance(60);assert.equal(k.OnProjectileExploded.count,1);
 w.explode(k);w.advance(5);
 assert.equal(classOf(w,child).called,1);assert.equal(classOf(w,child).already,0);
 w.run(source,'remove');assert.equal(w.classes.JS_BaseProjectile.prototype.Client_OnExploded,notice);
});

test('a Splinter throw: the notice once for each of the nine, every child hidden, no cue route touched',()=>{
 const w=world();w.run(source,'install');
 const main=w.mainGrenade();w.advance(60);
 w.explode(main,{Location:vec(1,2,3),Normal:vec(0,0,1)});w.advance(5);
 const kids=[];for(let i=0;i<8;i++)kids.push(w.splinterChild(i));
 w.advance(60);
 assert.ok(kids.every(k=>!k.Mesh.hidden),'nothing before the explosion');
 for(const k of kids){w.explode(k);w.explode(k);}
 assert.ok(kids.every(k=>!k.Mesh.hidden),'the notice comes on the next tick, not inside the game\'s delegate');
 w.advance(5);
 const c=classOf(w,child),m=classOf(w,'GAP_Soldier_Splinter_C');
 assert.deepEqual(c,{called:8,already:0,'stood-down':false,errors:0});
 assert.deepEqual(m,{called:1,already:0,'stood-down':false,errors:0});
 assert.ok(kids.every(k=>k.Mesh.hidden),'the game\'s routine hid every child');
 assert.deepEqual(w.cueCalls,[],'no cue is built, requested or delivered');
 assert.equal(report(w).seen,9);assert.equal(report(w).errors.length,0);
});

test('the game\'s routine decides what it spawns: the Swarm\'s own system, once',()=>{
 const w=world();w.run(source,'install');
 const t=w.toxin();w.advance(60);w.explode(t);w.advance(5);
 assert.deepEqual(w.fx,['NS_ToxinGrenade_Explosion']);
 assert.equal(classOf(w,'GAP_ToxinGrenade_C').called,1);
});

test('only projectiles that have not exploded are bound; a pending one gets nothing',()=>{
 const w=world();w.run(source,'install');
 const old=w.splinterChild(1);old.bExploded=true;
 const dying=w.splinterChild(2);
 w.advance(60);
 assert.equal(old.OnProjectileExploded.count,0,'already exploded when first seen');
 w.explode(dying);dying.pending=true;w.advance(5);
 assert.equal(dying.Mesh.hidden,false);assert.equal(classOf(w,child).called,0);assert.equal(classOf(w,child).errors,0);
});

test('nothing is bound while another controller is the player\'s',()=>{
 const w=world();w.run(source,'install');
 w.setPlayerController({toString(){return '[Other]';}});
 const k=w.splinterChild(1);w.advance(200);
 assert.equal(k.OnProjectileExploded.count,0);assert.equal(report(w).seen,0);
});

test('a destroyed projectile is let go',()=>{
 const w=world();w.run(source,'install');
 const k=w.splinterChild(1);w.advance(60);assert.equal(report(w).listening,1);
 k.OnDestroyed.fire();assert.equal(report(w).listening,0);
});

test('stands down per class when the game calls the notice itself, before or after ours',()=>{
 const w=world();w.run(source,'install');
 const a=w.splinterChild(1),b=w.splinterChild(2),m=w.mainGrenade();w.advance(60);
 w.explode(a);a.Client_OnExploded();w.advance(5);
 w.explode(b);w.advance(5);w.explode(m);w.advance(5);
 const c=classOf(w,child);
 assert.equal(c['stood-down'],true);assert.equal(c.already,1);assert.equal(c.called,0);
 assert.equal(b.Mesh.hidden,false,'the class stays stood down');
 assert.equal(classOf(w,'GAP_Soldier_Splinter_C').called,1,'other classes go on');
 // The game calling after ours is counted, and stands the class down for the next ones.
 const w2=world();w2.run(source,'install');
 const x=w2.mainGrenade(),y=w2.mainGrenade();w2.advance(60);
 w2.explode(x);w2.advance(5);x.Client_OnExploded();w2.explode(y);w2.advance(5);
 const d=classOf(w2,'GAP_Soldier_Splinter_C');
 assert.deepEqual(d,{called:1,already:1,'stood-down':true,errors:0});
 // Calls on projectiles it never bound are not the game's notice for its explosion.
 const w3=world();w3.run(source,'install');
 const free=w3.mainGrenade();free.Client_OnExploded();
 assert.equal(report(w3).classes['GAP_Soldier_Splinter_C'],undefined);
});

test('deliberate breaks are counted and never thrown into the game',()=>{
 // The game's routine throws.
 {const w=world({notifyThrows:true});w.run(source,'install');
  const a=w.splinterChild(1),b=w.splinterChild(2);w.advance(60);
  assert.doesNotThrow(()=>{w.explode(a);w.explode(b);w.advance(5);});
  const c=classOf(w,child);assert.equal(c.errors,2);assert.equal(c.called,0);assert.equal(c['stood-down'],false,'our own call is not the game\'s');
  assert.match(report(w).errors[0],/native refused/);}
 // The delegate refuses the listener.
 {const w=world({addThrows:true});w.run(source,'install');
  w.splinterChild(1);assert.doesNotThrow(()=>w.advance(60));
  assert.equal(classOf(w,child).errors>=1,true);assert.equal(report(w).seen,0);}
 // The actor list throws.
 {const w=world({listThrows:true});w.run(source,'install');
  assert.doesNotThrow(()=>w.advance(120));
  assert.equal(report(w).errors.length,2);assert.deepEqual(report(w).classes,{});}
 // Reads of a projectile throw.
 {const w=world();w.run(source,'install');
  const bad=w.splinterChild(9);Object.defineProperty(bad,'bExploded',{get(){throw Error('pending kill');},set(){}});
  assert.doesNotThrow(()=>w.advance(60));
  assert.equal(bad.OnProjectileExploded.count,0,'an unreadable projectile is taken as exploded and left alone');
  const odd=w.splinterChild(10);w.advance(60);
  Object.defineProperty(odd,'ExplosionGameplayCueTag',{get(){throw Error('pending kill');}});
  assert.doesNotThrow(()=>{w.explode(odd,null);w.advance(5);});
  assert.equal(classOf(w,child).called,1,'the hit and the tag are not read');}
 // A projectile whose name cannot be read.
 {const w=world();w.run(source,'install');
  const k=w.splinterChild(3);k.toString=()=>{throw Error('no name');};w.advance(60);
  assert.doesNotThrow(()=>{w.explode(k);w.advance(5);});
  assert.equal(classOf(w,'?').called,1);}
 // Remove while a notice is waiting for its tick.
 {const w=world();w.run(source,'install');
  const k=w.splinterChild(4);w.advance(60);w.explode(k);w.run(source,'remove');
  assert.doesNotThrow(()=>w.advance(5));assert.equal(k.Mesh.hidden,false);}
});

test('it stamps no time of its own (the fixture\'s clock answers if it ever does)',()=>{
 assert.equal(/Date\.now/.test(source),false);
 const w=world();w.run(source,'install');w.advance(1234);assert.equal(w.clock,1234);
});

test('the notice part is the two-notice candidate\'s notice part',()=>{
 const two=fs.readFileSync(path.join(root,'mod/candidate/explosion-notices.js'),'utf8');
 for(const line of ["inOurs=true;try{p.Client_OnExploded();c.called++;}finally{inOurs=false;}",
  "if(!c['stood-down']",
  "if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc)return;",
  "let exploded=true;try{exploded=!!p.bExploded;}catch(e){}",
  "try{p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);bindings.set(p,{exploded,destroyed});state.seen++;}catch(e){fail(cls,e);}"]){
  assert.ok(source.includes(line),line);assert.ok(two.includes(line),line);
 }
 for(const gone of ['MakeGameplayCueParameters(','OnInvokeGameplayCueExecuted_WithParams(','ExecuteGameplayCue','FPredictionKey('])
  assert.equal(source.slice(source.indexOf('(function(){')).includes(gone),false,gone);
});

test('the setup step, when present, is the candidate\'s code from the first code line on',()=>{
 const step=path.join(root,'mod/restore-local-explosion-notice-only.js');
 if(!fs.existsSync(step))return;
 const s=fs.readFileSync(step,'utf8');
 assert.equal(s.slice(s.indexOf('(function(){')),source.slice(source.indexOf('(function(){')));
 assert.ok(s.includes("const word=String(global.scriptStageWord||'install');"));
});
