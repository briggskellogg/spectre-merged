// Offline tests for mod/candidate/explosion-notices.js and its setup-step copy
// mod/restore-local-explosion-notices.js (when present). Run: node --test tools/test-explosion-notices.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const candidatePath=path.join(root,'mod/candidate/explosion-notices.js');
const source=fs.readFileSync(candidatePath,'utf8');

function delegate(){const fns=[];return {Add(f){fns.push(f);},Remove(f){const i=fns.indexOf(f);if(i>=0)fns.splice(i,1);},fire(...a){for(const f of fns.slice())f(...a);},get count(){return fns.length;}};}
const vec=(X,Y,Z)=>({X,Y,Z});
function world(opts={}){
 const timers=[];let clock=0;
 const st=(f,ms)=>{const t={at:clock+(ms||0),f,every:0};timers.push(t);return t;};
 const si=(f,ms)=>{const t={at:clock+ms,f,every:ms};timers.push(t);return t;};
 const clear=t=>{const i=timers.indexOf(t);if(i>=0)timers.splice(i,1);};
 const advance=ms=>{const end=clock+ms;for(;;){timers.sort((a,b)=>a.at-b.at);const t=timers[0];if(!t||t.at>end)break;clock=t.at;if(t.every)t.at+=t.every;else timers.shift();t.f();}clock=end;};
 const fx=[],cues=[],executed=[];
 const player={toString(){return '[BP_Spectre_Pawn_FT_C_1 - <<X>>]';}};
 class UAbilitySystemComponent{constructor(n,ctxName){this.n=n;this.AvatarActor=player;this.ctxName=ctxName;}toString(){return '['+this.n+' - <<X>>]';}MakeEffectContext(){return {ctx:this.ctxName};}
  OnInvokeGameplayCueExecuted_WithParams(tag,key,params){if(opts.multicastThrows)throw Error('multicast refused');cues.push({asc:this,tag,key,params});}}
 const sourceAsc=new UAbilitySystemComponent('BP_SpectreAbilitySystem_C_1','source');
 class AActor{constructor(n){this.n=n;this.OnDestroyed=delegate();this.pending=false;}toString(){return '['+this.n+' - <<X>>]';}K2_GetActorLocation(){return vec(5,6,7);}}
 class AAbilityProjectile extends AActor{constructor(n){super(n);this.OnProjectileExploded=delegate();this.Mesh={hidden:false};this.ExplosionSystem=null;this.ExplosionGameplayCueTag={TagName:'None'};this.bExploded=false;}
  K2_GetAbilitySystemComponent(){return null;}GetSpawnedActorData(){return opts.noData?null:{GetSourceAbilitySystem(){return sourceAsc;}};}}
 class JS_BaseProjectile extends AAbilityProjectile{Client_OnExploded(){if(opts.notifyThrows)throw Error('native refused');if(this.ExplosionSystem)fx.push(this.ExplosionSystem);}}
 class Sub extends JS_BaseProjectile{Client_OnExploded(){super.Client_OnExploded();this.Mesh.hidden=true;}}
 const actors=[];
 const pc={toString(){return '[ShootingRangeController_C_0]';}};
 const LibAbilitySystem={
  MakeGameplayCueParameters(...a){if(opts.paramsThrow)throw Error('bad params');return {args:a};},
  ExecuteGameplayCueUsingAbilitySystem(asc,tag,params){executed.push({asc,tag,params});}
 };
 const ctx={GWorld:{},LocalRangeController:pc,console,Math,JSON,Array,Object,String,Number,Map,WeakSet,Set,Error,Date:{now:()=>clock},
  setTimeout:st,setInterval:si,clearInterval:clear,
  LibJavascript:{GetNetMode(){return opts.netMode||0;}},
  LibGameplay:{GetAllActorsOfClass(w,cls){return {OutActors:actors.filter(a=>a instanceof cls&&!a.pending)};},GetPlayerController(){return pc;}},
  LibAbilitySystem,FVector:{makeVector:vec},FGameplayTag:function(){this.TagName='None';},FGameplayTagContainer:function(){this.GameplayTags=[];},
  UJavascriptLibrary:{IsPendingKill(o){return !!o.pending;}},AAbilityProjectile,JS_BaseProjectile,UAbilitySystemComponent};
 if(!opts.noKey)ctx.FPredictionKey=function(){this.Current=0;};
 ctx.global=ctx;vm.createContext(ctx);
 const run=(src,word)=>{ctx.scriptStageWord=word;return JSON.parse(vm.runInContext(src,ctx));};
 const splinterChild=n=>{const p=new Sub('GAP_Soldier_Splinter_SubProjectile_C_'+n);p.ExplosionSystem=null;p.ExplosionGameplayCueTag={TagName:'GameplayCue.Ability.Soldier.Splinter.Explosion'};actors.push(p);return p;};
 const mainGrenade=()=>{const p=new JS_BaseProjectile('GAP_Soldier_Splinter_C_100');actors.push(p);return p;};
 const explode=(p,hit)=>{p.bExploded=true;p.OnProjectileExploded.fire(hit||{Location:vec(10,20,12),Normal:vec(0,0,1)});};
 return {ctx,run,advance,actors,fx,cues,executed,explode,UAbilitySystemComponent,splinterChild,mainGrenade,sourceAsc,classes:{JS_BaseProjectile,Sub},LibAbilitySystem};
}
const classOf=(w,c)=>w.ctx.localExplosionNotices.report().classes[c];

test('every reply begins with ran:true; install, report and remove; originals restored',()=>{
 const w=world();
 const notice=w.classes.JS_BaseProjectile.prototype.Client_OnExploded,cue=w.UAbilitySystemComponent.prototype.OnInvokeGameplayCueExecuted_WithParams;
 const r=w.run(source,undefined);
 assert.equal(Object.keys(r)[0],'ran');assert.equal(r.installed,true);
 const rep=w.run(source,'report');assert.equal(rep.ran,true);assert.equal(rep.report.active,true);
 const rem=w.run(source,'remove');assert.equal(rem.removed,true);
 assert.equal(w.classes.JS_BaseProjectile.prototype.Client_OnExploded,notice);
 assert.equal(w.UAbilitySystemComponent.prototype.OnInvokeGameplayCueExecuted_WithParams,cue);
 assert.equal(Object.prototype.hasOwnProperty.call(w.UAbilitySystemComponent.prototype,'OnInvokeGameplayCueExecuted_WithParams'),true);
 assert.equal(w.run(source,'report').installed,false);
 assert.equal(w.run(source,'nonsense').installed,false);
});

test('refuses outside the standalone range without throwing',()=>{
 const w=world({netMode:1});const r=w.run(source,'install');
 assert.equal(r.ran,true);assert.equal(r.installed,false);assert.match(r.why,/standalone/);
});

test('a Splinter throw: notice 9, cue 8 with the child\'s own tag in the sibling\'s parameter order, main has no tag',()=>{
 const w=world();w.run(source,'install');
 const main=w.mainGrenade();w.advance(60);
 w.explode(main,{Location:vec(1,2,3),Normal:vec(0,0,1)});w.advance(5);
 const kids=[];for(let i=0;i<8;i++)kids.push(w.splinterChild(i));
 w.advance(60);
 for(const k of kids){w.explode(k);w.explode(k);}
 w.advance(5);
 const c=classOf(w,'GAP_Soldier_Splinter_SubProjectile_C'),m=classOf(w,'GAP_Soldier_Splinter_C');
 assert.equal(c.called,8);assert.equal(c['cue-run'],8);assert.equal(c['cue-delivered'],8);
 assert.equal(w.executed.length,0,'the queue route that ends at the absent proxy is not used');
 assert.equal(w.cues[0].key.Current,0,'an empty prediction key');assert.equal(c['no-tag'],0);assert.equal(c.errors,0);
 assert.equal(m.called,1);assert.equal(m['cue-run'],0);assert.equal(m['no-tag'],1);
 assert.ok(kids.every(k=>k.Mesh.hidden),'the game\'s routine hid every child');
 const call=w.cues[0];
 assert.equal(call.asc,w.sourceAsc,'no own ability system: the source one');
 assert.equal(call.tag,kids[0].ExplosionGameplayCueTag,'the projectile\'s own tag object');
 const a=call.params.args;
 assert.equal(a.length,17);
 assert.deepEqual([a[0],a[1]],[0,0]);assert.deepEqual(a[2],{ctx:'source'});assert.equal(a[4],kids[0].ExplosionGameplayCueTag);
 assert.deepEqual(a[7],vec(10,20,12));assert.deepEqual(a[8],vec(0,0,1));
 assert.equal(a[9],w.sourceAsc.AvatarActor);assert.equal(a[10],w.sourceAsc.AvatarActor);
 assert.deepEqual(a.slice(11),[null,null,0,0,null,false]);
 assert.equal(w.ctx.localExplosionNotices.report().errors.length,0);
});

test('the projectile\'s own ability system is taken first, as the sibling does',()=>{
 const w=world();w.run(source,'install');
 const own=new w.UAbilitySystemComponent('Own_C_1','own');
 const k=w.splinterChild(1);k.K2_GetAbilitySystemComponent=()=>own;w.advance(60);w.explode(k);w.advance(5);
 assert.equal(w.cues[0].asc,own);assert.deepEqual(w.cues[0].params.args[2],{ctx:'own'});
});

test('an all-zero hit takes the projectile\'s own location',()=>{
 const w=world();w.run(source,'install');
 const k=w.splinterChild(1);w.advance(60);w.explode(k,{Location:vec(0,0,0),Normal:vec(0,0,0)});w.advance(5);
 assert.deepEqual(w.cues[0].params.args[7],vec(5,6,7));
});

test('stands down per class when the game calls the notice itself',()=>{
 const w=world();w.run(source,'install');
 const a=w.splinterChild(1),b=w.splinterChild(2),m=w.mainGrenade();w.advance(60);
 w.explode(a);a.Client_OnExploded();w.advance(5);
 w.explode(b);w.advance(5);w.explode(m);w.advance(5);
 const c=classOf(w,'GAP_Soldier_Splinter_SubProjectile_C');
 assert.equal(c['stood-down'].notice,true);assert.equal(c.already,1);assert.equal(c.called,0);
 assert.equal(c['cue-run'],2,'the cue is a separate notice');
 assert.equal(classOf(w,'GAP_Soldier_Splinter_C').called,1,'other classes go on');
});

test('stands down the cue for a class when the game delivers that tag itself',()=>{
 const w=world();w.run(source,'install');
 const a=w.splinterChild(1),b=w.splinterChild(2);w.advance(60);
 w.explode(a);w.sourceAsc.OnInvokeGameplayCueExecuted_WithParams(a.ExplosionGameplayCueTag,{},{});
 w.advance(5);w.explode(b);w.advance(5);
 const c=classOf(w,'GAP_Soldier_Splinter_SubProjectile_C');
 assert.equal(c['stood-down'].cue,true);assert.equal(c['cue-delivered'],0);assert.equal(c.called,2);
 assert.equal(w.ctx.localExplosionNotices.report()['cue-watch'],'multicast');
});

test('deliberate breaks are counted and never thrown into the game',()=>{
 for(const opts of [{paramsThrow:true},{notifyThrows:true},{noData:true},{noKey:true},{multicastThrows:true}]){
  const w=world(opts);w.run(source,'install');
  const k=w.splinterChild(1);w.advance(60);
  assert.doesNotThrow(()=>{w.explode(k);w.advance(5);});
  const c=classOf(w,'GAP_Soldier_Splinter_SubProjectile_C');
  assert.equal(c.errors,1,JSON.stringify(opts));
  if(opts.notifyThrows)assert.equal(c['cue-delivered'],1,'the cue is still delivered when the notice fails');
  else assert.equal(c.called,1,'the notice still runs when the cue fails');
 }
 // A projectile whose reads throw.
 const w=world();w.run(source,'install');
 const bad=w.splinterChild(9);Object.defineProperty(bad,'ExplosionGameplayCueTag',{get(){throw Error('pending kill');}});
 w.advance(60);assert.doesNotThrow(()=>{w.explode(bad);w.advance(5);});
 assert.equal(classOf(w,'GAP_Soldier_Splinter_SubProjectile_C').errors,1);
});

test('the setup step, when present, is the candidate\'s code from the first code line on',()=>{
 const step=path.join(root,'mod/restore-local-explosion-notices.js');
 if(!fs.existsSync(step))return;
 const s=fs.readFileSync(step,'utf8');
 assert.equal(s.slice(s.indexOf('(function(){')),source.slice(source.indexOf('(function(){')));
});
