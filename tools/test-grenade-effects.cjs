// Offline tests for mod/probe/grenade-effects.js and mod/candidate/explosion-client-notify.js
// against stand-ins of the game's objects. Run: node --test tools/test-grenade-effects.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const probeSource=fs.readFileSync(path.join(root,'mod/probe/grenade-effects.js'),'utf8');
const candidateSource=fs.readFileSync(path.join(root,'mod/candidate/explosion-client-notify.js'),'utf8');

function delegate(){const fns=[];return {Add(f){fns.push(f);},Remove(f){const i=fns.indexOf(f);if(i>=0)fns.splice(i,1);},fire(...a){for(const f of fns.slice())f(...a);},get count(){return fns.length;}};}
const vec=(X,Y,Z)=>({X,Y,Z});
function world(opts={}){
 const timers=[];let clock=0;
 const setTimeout_=(f,ms)=>{timers.push({at:clock+(ms||0),f,every:0});return timers[timers.length-1];};
 const setInterval_=(f,ms)=>{timers.push({at:clock+ms,f,every:ms});return timers[timers.length-1];};
 const clear=t=>{const i=timers.indexOf(t);if(i>=0)timers.splice(i,1);};
 const advance=ms=>{const end=clock+ms;for(;;){timers.sort((a,b)=>a.at-b.at);const t=timers[0];if(!t||t.at>end)break;clock=t.at;if(t.every)t.at+=t.every;else timers.shift();t.f();}clock=end;};
 const fxCalls=[],inputs=[];
 class AActor{constructor(n){this.n=n;this.OnDestroyed=delegate();this.pending=false;}toString(){return '['+this.n+' - <<X>>]';}K2_GetActorLocation(){return vec(0,0,88);}GetComponentsByClass(){return [];}}
 class AAbilityProjectile extends AActor{constructor(n){super(n);this.OnProjectileExploded=delegate();this.Role=3;this.Mesh={bHiddenInGame:false,SetHiddenInGame(h){this.bHiddenInGame=h;}};this.ExplosionSystem=null;this.AkExplodeEvent=null;this.ExplosionActorClass=null;this.ExplosionGameplayCueTag={TagName:'None'};this.bExploded=false;}}
 class JS_BaseProjectile extends AAbilityProjectile{Client_OnExploded(){if(this.ExplosionSystem)LibFX.SpawnSystemAtLocation(this,this.ExplosionSystem);}HandleBounce(){}}
 class JS_Soldier_SplinterSubProjectile extends JS_BaseProjectile{Client_OnExploded(){super.Client_OnExploded();this.Mesh.SetHiddenInGame(true,false);}}
 const LibFX={SpawnSystemAtLocation(ctx,sys){fxCalls.push(sys);return {};},SpawnSystemAttached(){}};
 const actors=[];
 const pawn=new AActor('BP_Spectre_Pawn_FT_C_1');pawn.GetPawnViewLocation=()=>vec(400,0,150);pawn.ForceViewRotation=r=>{pawn.view=r;};
 const dummy=new AActor('BP_Spectre_Bot_ShootingRange_Dummy_C_2');dummy.AvatarState={h:100,a:50,getHealth(){return this.h;},getArmor(){return this.a;},GetSpectreAbilitySystemComponent(){return {GetOwnedGameplayTags(){return {GameplayTags:[{TagName:'Ability.Status.Burning'}]};}};}};
 dummy.CapsuleComponent={GetScaledCapsuleHalfHeight(){return 88;}};
 actors.push(pawn,dummy);
 const pc={toString(){return '[ShootingRangeController_C_0]';},K2_GetPawn(){return pawn;},SetControlRotation(r){pc.rot=r;}};
 const ctx={
  GWorld:{},LocalRangeController:pc,console,Math,JSON,Array,Object,String,Set,Map,WeakSet,Error,RegExp,
  // The probe stamps its rows with Date.now(). The fixture's own clock answers, so that the times follow the
  // timers this fixture advances (with the machine's clock the whole test falls inside one millisecond and the
  // order of the stamps cannot be told: 7 failures in 8 runs on December 2).
  Date:{now:()=>clock},
  setTimeout:setTimeout_,setInterval:setInterval_,clearInterval:clear,clearTimeout:clear,
  LibJavascript:{GetNetMode(){return opts.netMode||0;}},
  LibGameplay:{GetAllActorsOfClass(w,cls){return {OutActors:actors.filter(a=>a instanceof cls&&!a.pending)};},GetPlayerController(){return pc;},SpawnEmitterAtLocation(){} ,SpawnDecalAtLocation(){}},
  LibFX,LibMath:{FindLookAtRotation(a,b){return {Pitch:Math.atan2(b.Z-a.Z,Math.hypot(b.X-a.X,b.Y-a.Y))*180/Math.PI,Yaw:Math.atan2(b.Y-a.Y,b.X-a.X)*180/Math.PI,Roll:0};}},
  FVector:{makeVector:vec},UJavascriptLibrary:{IsPendingKill(o){return !!o.pending;}},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':(c,a,e)=>inputs.push([a,e])},
  AActor,AAbilityProjectile,JS_BaseProjectile,JS_Soldier_SplinterSubProjectile,ASpectrePlayerPawn:AActor,
  UNiagaraComponent:function(){},UParticleSystemComponent:function(){},UDecalComponent:function(){}
 };
 ctx.global=ctx;
 vm.createContext(ctx);
 const run=(src,word)=>{ctx.scriptStageWord=word;return vm.runInContext(src,ctx);};
 const explode=p=>{p.bExploded=true;p.OnProjectileExploded.fire({Location:vec(10,0,2),Actor:null});};
 return {ctx,run,advance,actors,fxCalls,inputs,pawn,dummy,pc,explode,classes:{JS_BaseProjectile,JS_Soldier_SplinterSubProjectile}};
}

test('probe: install, throw, explosion recorded, client calls counted, collect and dispose restore everything',()=>{
 const w=world();
 const before=w.classes.JS_BaseProjectile.prototype.Client_OnExploded,fxBefore=w.ctx.LibFX.SpawnSystemAtLocation;
 const inst=JSON.parse(w.run(probeSource,'install'));
 assert.equal(inst.installed,true);
 assert.equal(inst.wrapped['base-client-exploded'],'wrapped');
 const th=JSON.parse(w.run(probeSource,'throw-floor-primary'));
 assert.equal(th.window.opens,true,JSON.stringify(th));
 w.advance(1200);
 assert.deepEqual(w.inputs.map(x=>x.join(':')),['PrimaryEquipment:0','PrimaryEquipment:1','Fire:0','AbilityConfirm:0','Fire:1','AbilityConfirm:1']);
 assert.ok(w.pc.rot&&w.pc.rot.Pitch<0,'aimed down at the floor');
 const sub=new w.classes.JS_Soldier_SplinterSubProjectile('GAP_Soldier_Splinter_SubProjectile_C_9');sub.ExplosionSystem='NS_Test_Burst';
 w.actors.push(sub);w.advance(100);
 w.explode(sub);sub.Client_OnExploded();
 w.advance(1100);
 sub.pending=true;sub.OnDestroyed.fire();
 w.dummy.AvatarState.h=70;
 w.advance(7000);
 const col=JSON.parse(w.run(probeSource,'collect'));
 const win=col.window;
 assert.equal(win.closed,true);
 assert.equal(win.projectiles.length,1);
 const r=win.projectiles[0];
 assert.equal(r.cls,'GAP_Soldier_Splinter_SubProjectile_C');
 assert.equal(r.system,'NS_Test_Burst');
 assert.equal(r['client-calls'],1);
 assert.equal(r['hidden-250'],true);
 assert.ok(r['exploded-at']>0&&r['destroyed-at']>r['exploded-at']);
 assert.equal(win.fx.length,1);
 assert.equal(win['dummy-before'].health,100);assert.equal(win['dummy-after'].health,70);
 assert.deepEqual(win['dummy-after'].tags,['Ability.Status.Burning']);
 assert.equal(Object.keys(win['client-calls']).length,2,'base and child counted');
 assert.ok(JSON.stringify(col).length<40000);
 const disp=JSON.parse(w.run(probeSource,'dispose'));
 assert.deepEqual(disp.left,[]);
 assert.equal(w.classes.JS_BaseProjectile.prototype.Client_OnExploded,before);
 assert.equal(w.ctx.LibFX.SpawnSystemAtLocation,fxBefore);
 assert.equal(Object.prototype.hasOwnProperty.call(w.ctx.LibGameplay,'SpawnEmitterAtLocation'),true);
});

test('probe: kit words write the configuration kit-select.js reads; refuses outside the range',()=>{
 const w=world();
 JSON.parse(w.run(probeSource,'kit-soldier'));
 assert.equal(String.fromCharCode(...w.ctx.kitSelectConfig.match),'Soldier');
 JSON.parse(w.run(probeSource,'kit-restore'));
 assert.equal(w.ctx.kitSelectConfig.restore,true);
 const w2=world({netMode:1});
 assert.match(JSON.parse(w2.run(probeSource,'install')).error,/standalone/);
});

test('probe: a second throw while a window is open is refused, nothing pressed',()=>{
 const w=world();w.run(probeSource,'install');w.run(probeSource,'throw-dummy-tertiary');
 const n=w.inputs.length;
 const r=JSON.parse(w.run(probeSource,'throw-dummy-tertiary'));
 assert.match(r.error,/still open/);w.advance(200);
 assert.equal(w.inputs.filter(x=>x[0]==='TertiaryEquipment').length,1);
 assert.equal(n,0);
});

test('candidate: calls the game\'s own routine once when the game does not',()=>{
 const w=world();
 assert.equal(JSON.parse(w.run(candidateSource,'')).installed,true);
 const sub=new w.classes.JS_Soldier_SplinterSubProjectile('GAP_Soldier_Splinter_SubProjectile_C_9');sub.ExplosionSystem='NS_Test_Burst';
 w.actors.push(sub);w.advance(60);
 w.explode(sub);w.explode(sub);w.advance(10);
 const rep=JSON.parse(w.ctx.localExplosionNotify.report());
 assert.equal(rep.called,1);assert.equal(rep.already,0);
 assert.equal(sub.Mesh.bHiddenInGame,true);assert.deepEqual(w.fxCalls,['NS_Test_Burst']);
 const before=w.ctx.localExplosionNotify;before.dispose();
 assert.equal(Object.prototype.hasOwnProperty.call(w.classes.JS_BaseProjectile.prototype,'Client_OnExploded'),true);
 assert.equal(w.classes.JS_BaseProjectile.prototype.Client_OnExploded.toString().includes('ExplosionSystem'),true,'original back');
});

test('candidate: stands down when the game calls the routine itself',()=>{
 const w=world();w.run(candidateSource,'');
 const a=new w.classes.JS_Soldier_SplinterSubProjectile('GAP_Soldier_Splinter_SubProjectile_C_1');a.ExplosionSystem='S';
 const b=new w.classes.JS_Soldier_SplinterSubProjectile('GAP_Soldier_Splinter_SubProjectile_C_2');b.ExplosionSystem='S';
 w.actors.push(a,b);w.advance(60);
 w.explode(a);a.Client_OnExploded();w.advance(10);
 w.explode(b);w.advance(10);
 const rep=JSON.parse(w.ctx.localExplosionNotify.report());
 assert.equal(rep['stood-down'],true);assert.equal(rep.called,0);assert.equal(rep.already,1);
 assert.equal(w.fxCalls.length,1,'only the game\'s own call');
});
