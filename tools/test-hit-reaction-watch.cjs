'use strict';
// Offline check of mod/probe/hit-reaction-watch.js against a stand-in for the
// game: a dummy pawn whose mesh bones, montage and position the test moves by
// hand, the local player state's DidDamage and EventReceived, the dummy's
// OnTakeAnyDamage, a clock and a frame timer the test advances. This proves what
// the probe records, how it computes the per-hit figures, that it follows a
// replaced pawn, pages its rows and leaves no listener or timer behind. It
// cannot say what the running game's dummy does.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/probe/hit-reaction-watch.js'),'utf8');

function delegate(){
 const bound=new Map();let next=1;
 return {bound,Add(f){const h=next++;bound.set(h,f);return h;},Remove(h){bound.delete(h);},IsBound(){return bound.size>0;},
  Broadcast(...args){for(const f of Array.from(bound.values()))f(...args);}};
}
const bonenames=['root','pelvis','spine_01','spine_02','spine_03','neck_01','head','hand_l','hand_r','foot_l','foot_r','weapon_socket'];
function fixture(options={}){
 let clock=1000,frames=0,nextid=1;
 const timers=new Map();
 const ps={toString:()=>'[BP_SpectrePlayerState_C_1]',EventReceived:delegate(),DidDamage:delegate()};
 // The game's own listeners, so that IsBound reads true before the probe adds its own.
 ps.DidDamage.Add(()=>{});ps.EventReceived.Add(()=>{});
 const dummystate={toString:()=>'[BP_SpectrePlayerState_C_2]',EventReceived:delegate()};
 if(!options.dummyUnbound)dummystate.EventReceived.Add(()=>{});
 const makepawn=n=>{
  const bones={};for(const b of bonenames)bones[b]={X:0,Y:0,Z:b==='head'?160:100};
  const anim={montage:null,at:0,toString:()=>'[ABP_Dummy_C_1]',
   GetCurrentActiveMontage(){return this.montage;},Montage_GetPosition(){return this.at;},IsAnyMontagePlaying(){return !!this.montage;}};
  const mesh={bones,anim,physics:false,visible:true,origin:{X:0,Y:0,Z:-90},
   GetAllSocketNames:()=>options.noSockets?[]:bonenames.slice(),GetNumBones:()=>bonenames.length-1,GetBoneName:i=>bonenames[i],
   DoesSocketExist:name=>name in bones,
   GetSocketLocation(name){const b=bones[name]||{X:0,Y:0,Z:0};return {X:pawn.loc.X+b.X,Y:pawn.loc.Y+b.Y,Z:pawn.loc.Z+b.Z};},
   K2_GetComponentLocation(){return {X:pawn.loc.X+this.origin.X,Y:pawn.loc.Y+this.origin.Y,Z:pawn.loc.Z+this.origin.Z};},
   GetAnimInstance:()=>anim,IsAnySimulatingPhysics(){return this.physics;},IsVisible(){return this.visible;}};
  const avatar={hp:100,armor:50,toString:()=>`[BP_SpectreAvatarState_C_${n}]`,getHealth(){return this.hp;},getArmor(){return this.armor;},GetOwningPlayerState:()=>dummystate};
  const pawn={loc:{X:-800,Y:-8870,Z:90},Mesh:mesh,AvatarState:avatar,bHidden:false,OnTakeAnyDamage:delegate(),destroyed:false,
   toString:()=>`[BP_Spectre_Bot_ShootingRange_Dummy_C_${n} - <<ASpectrePlayerPawn>>]`,
   GetTransform(){if(this.destroyed)throw Error('destroyed');return {loc:this.loc};},K2_GetActorLocation(){return this.loc;}};
  return pawn;
 };
 const player={toString:()=>'[BP_Spectre_Pawn_FT_C_1 - <<ASpectrePlayerPawn>>]'};
 const world={actors:[player]};
 let pawn=makepawn(1);if(!options.noDummy)world.actors.push(pawn);
 const pc={PlayerState:ps,toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]'};
 const marks=[];
 const context={GWorld:{},LocalRangeController:pc,JSON,Object,Array,String,Error,Math,Number,Set,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextid++;timers.set(id,f);return id;},
  clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController,GetAllActorsOfClass:()=>({OutActors:world.actors.slice()})},currentController:pc,
  LibSystem:{GetFrameCount:()=>frames},
  LibMath:{InverseTransformLocation:(xf,v)=>({X:v.X-xf.loc.X,Y:v.Y-xf.loc.Y,Z:v.Z-xf.loc.Z})},
  ASpectrePlayerPawn:function(){},
  ASpectrePlayerState:{Cast:o=>o}};
 if(options.capture)context.soundCapture={mark:t=>{marks.push(t);return true;}};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const run=word=>{context.scriptStageWord=word;const r=vm.runInContext(source,context);return r==='Aux'?r:JSON.parse(r);};
 // One rendered frame: the clock moves, then every interval runs once.
 const tick=(ms=4)=>{clock+=ms;frames++;for(const f of Array.from(timers.values()))f();};
 const ticks=(count,ms=4)=>{for(let i=0;i<count;i++)tick(ms);};
 const hit=(kill=false)=>ps.DidDamage.Broadcast({},pawn.AvatarState,{bKillShot:kill});
 return {context,ps,dummystate,world,timers,marks,run,tick,ticks,hit,player,
  pawn:()=>pawn,
  replace:()=>{world.actors=world.actors.filter(a=>a!==pawn);pawn.destroyed=true;pawn=makepawn(2);world.actors.push(pawn);return pawn;},
  watch:()=>context.hitReactionWatch};
}

test('contexts without a world answer Aux',()=>{
 const f=fixture({noWorld:true});assert.equal(vm.runInContext(source,f.context),'Aux');
});
test('refuses outside the standalone range and unknown words; says when there is nothing to collect or stop',()=>{
 let f=fixture();f.context.netMode=3;assert.deepEqual(f.run('start'),{started:false,reason:'original standalone range required'});
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});assert.equal(f.run('start').started,false);
 f=fixture();f.context.Merged={};assert.equal(f.run('start').started,false);
 f=fixture();
 assert.deepEqual(f.run(''),{watching:false});
 assert.equal(f.run('collect').collected,false);assert.equal(f.run('stop').stopped,false);
 assert.match(f.run('jump').reason,/unknown word/);
 assert.equal(f.timers.size,0);
});
test('start picks the mesh points by name and reads the bindings before adding its own listeners',()=>{
 const f=fixture({dummyUnbound:true});
 const r=f.run('start');
 assert.equal(r.started,true);assert.equal(r['limit-ms'],60000);
 assert.match(r.dummy,/BP_Spectre_Bot_ShootingRange_Dummy_C_1/);
 assert.deepEqual(r.points,['head','spine_03','pelvis','hand_r','foot_l']);
 assert.equal(r.found['bone-count'],11);
 const by=Object.fromEntries(r.delegates.map(d=>[d.label,d]));
 assert.equal(by['local-player-state did-damage'].bound,true);
 assert.equal(by['local-player-state event-received'].bound,true);
 assert.equal(by['dummy-pawn take-any-damage 0'].bound,false);
 assert.equal(by['dummy-player-state event-received'].bound,false);
 for(const d of r.delegates)assert.equal(d.count,'not readable');
 assert.equal(f.run('start').reason,'a watch is already running');
 assert.equal(f.timers.size,1);
});
test('falls back to the bone list when the mesh lists no sockets',()=>{
 const f=fixture({noSockets:true});
 assert.deepEqual(f.run('start').points,['head','spine_03','pelvis','hand_r','foot_l']);
});
test('rows are kept only when something changed beyond the thresholds',()=>{
 const f=fixture();f.run('start');
 f.ticks(20);
 assert.equal(f.watch().rows.length,1,'a still dummy gives one row');
 f.pawn().Mesh.bones.head.X+=0.3;f.ticks(2);
 assert.equal(f.watch().rows.length,1,'0.3 cm is below the threshold');
 f.pawn().Mesh.bones.head.X+=0.4;f.tick();
 assert.equal(f.watch().rows.length,2);
 f.pawn().AvatarState.hp=74;f.tick();
 f.pawn().Mesh.physics=true;f.tick();
 f.pawn().bHidden=true;f.tick();
 assert.equal(f.watch().rows.length,5);
 const anim=f.pawn().Mesh.anim;
 anim.montage={toString:()=>'[AM_Dummy_HitReact_Front - <<UAnimMontage>>]'};anim.at=0;f.tick();
 anim.at=0.02;f.tick();
 anim.at=0.08;f.tick();
 assert.equal(f.watch().rows.length,7,'montage start, then position past 0.05 s');
 const s=f.run('collect');
 const columns=s.columns,last=s.rows[s.rows.length-1];
 const col=name=>last[columns.indexOf(name)];
 assert.equal(col('montage'),0);assert.equal(s.montages[0],'AM_Dummy_HitReact_Front');assert.equal(col('montage-at'),0.08);
 assert.equal(col('any-montage'),1);assert.equal(col('physics'),1);assert.equal(col('actor-hidden'),1);assert.equal(col('hp'),74);assert.equal(col('armour'),50);
 assert.equal(col('head-z'),160);assert.equal(col('mesh-origin-z'),-90);assert.equal(col('actor-x'),0);
});
test('a hit: the largest displacement before and after it, montages that start, and the damage broadcasts heard',()=>{
 const f=fixture({capture:true});f.run('start');
 // Idle sway of 1 cm on the head before the hit.
 for(let i=0;i<100;i++){f.pawn().Mesh.bones.head.Y=(i%50<25)?0:1;f.tick(4);}
 f.pawn().Mesh.bones.head.Y=0;f.tick(4);
 f.hit();
 f.pawn().OnTakeAnyDamage.Broadcast(f.pawn(),-26);
 f.ticks(25,4);
 f.pawn().Mesh.bones.head.X=-6;f.pawn().Mesh.bones.spine_03.X=-3;
 f.pawn().Mesh.anim.montage={toString:()=>'[AM_Dummy_Flinch - <<UAnimMontage>>]'};
 f.ticks(25,4);
 f.pawn().Mesh.bones.head.X=0;f.pawn().Mesh.bones.spine_03.X=0;f.pawn().Mesh.anim.montage=null;
 f.ticks(600,4);
 const s=f.run('collect');
 assert.equal(s['hits-count'],1);assert.equal(s['dummy-hits'],1);
 const h=s.hits[0];
 assert.equal(h['victim-is-dummy'],true);assert.equal(h.kill,false);assert.equal(h['post-complete'],true);
 const p=name=>s.points.indexOf(name);
 assert.equal(h['pre-300'][p('head')],1);
 assert.equal(h['post-600'][p('head')],6);assert.equal(h['post-600'][p('spine_03')],3);assert.equal(h['post-600'][p('pelvis')],0);
 assert.equal(h['post-frames']>=140&&h['post-frames']<=151,true);
 assert.equal(h['montage-at-hit'],null);
 assert.deepEqual(h['montages-started'].map(m=>m.name),['AM_Dummy_Flinch']);assert.equal(h['montages-started'][0]['after-ms'],104,'first frame that shows it');
 assert.equal(h['take-any-damage-heard'],1);assert.equal(s['take-any-damage-count'],1);
 const e=s.events.find(x=>x.type==='take-any-damage');assert.equal(e.damage,-26);
 // Per point: the hit is compared with the quiet windows (none within 1 s of a hit).
 const head=s['per-point'][p('head')];
 assert.equal(head['post-600-median'],6);
 assert.equal(s['quiet-windows']>=1,true);assert.equal(head['idle-600-max'],0,'the quiet windows lie more than 1 s after the hit, where the head is still');
 assert.deepEqual(f.marks.filter(m=>m!=='hit-watch pawn 0'),['hit-watch start','hit-watch hit','hit-watch take-any-damage','hit-watch end']);
});
test('a hit on something else and a kill shot are kept apart from the comparison',()=>{
 const f=fixture();f.run('start');f.ticks(10);
 f.ps.DidDamage.Broadcast({},{toString:()=>'[Other]'},{bKillShot:false});
 f.ticks(10);f.hit(true);f.ticks(200);
 const s=f.run('collect');
 assert.deepEqual(s.hits.map(h=>[h['victim-is-dummy'],h.kill]),[[false,false],[true,true]]);
 assert.equal(s['hits-compared'],0);assert.equal(s['per-point'][0]['post-600-median'],null);
});
test('a replaced dummy is attached afresh; a hit across the change is marked and listeners on the old pawn go',()=>{
 const f=fixture();f.run('start');f.ticks(10);
 const old=f.pawn();
 f.hit(true);f.ticks(20);
 assert.equal(old.OnTakeAnyDamage.bound.size,1);
 const fresh=f.replace();
 f.ticks(60);
 assert.equal(old.OnTakeAnyDamage.bound.size,0);assert.equal(fresh.OnTakeAnyDamage.bound.size,1);
 const s=f.run('collect');
 assert.equal(s.pawns.length,2);assert.match(s.pawns[1].name,/Dummy_C_2/);
 assert.equal(s.hits[0]['pawn-changed'],true);assert.equal(s.hits[0]['post-complete'],false);
 assert.equal(s.delegates.filter(d=>/dummy-pawn take-any-damage/.test(d.label)).length,2);
 assert.equal(s.delegates.filter(d=>/dummy-player-state/.test(d.label)).length,1,'the same player state is not listened to twice');
 assert.equal(fresh.OnTakeAnyDamage.bound.size,0,'collect stops the watch');
});
test('heard EventReceived broadcasts on both player states are noted',()=>{
 const f=fixture();f.run('start');f.tick();
 f.dummystate.EventReceived.Broadcast({TagName:'GameplayEvent.PlayerDamaged.Victim'},{});
 f.ps.EventReceived.Broadcast({TagName:'GameplayEvent.Something'},{});
 const s=f.run('collect');
 assert.deepEqual(s['event-heard-count'],{local:1,dummy:1});
 assert.equal(s.events.find(e=>e.who==='dummy').tag,'GameplayEvent.PlayerDamaged.Victim');
});
test('collect pages its rows; each collect continues; collect.0 starts again; only the first page carries the summary',()=>{
 const f=fixture();f.run('start');
 for(let i=0;i<1500;i++){f.pawn().Mesh.bones.head.X=i%2?0:1;f.tick(4);}
 const first=f.run('collect');
 assert.equal(first.collected,true);assert.equal(first.from,0);assert.equal(first.total,1501,'the start frame and 1500 changes');
 assert.equal(first.next<first.total,true);assert.equal(JSON.stringify(first).length<49000,true);assert.ok(first['per-point']);
 const second=f.run('collect');
 assert.equal(second.from,first.next);assert.equal(second['per-point'],undefined);
 assert.deepEqual(second.rows[0],JSON.parse(JSON.stringify(f.watch().rows[first.next])));
 let page=second,count=first.rows.length+second.rows.length;
 while(page.next<page.total){page=f.run('collect');count+=page.rows.length;}
 assert.equal(count,1501);
 const again=f.run('collect.0');assert.equal(again.from,0);assert.ok(again.hits);
 assert.equal(f.run('collect.20').from,20);
});
test('stop removes every own listener and the timer and keeps the data; the watch ends itself at 60 s',()=>{
 const f=fixture();f.run('start');f.ticks(5);
 assert.equal(f.ps.DidDamage.bound.size,2);assert.equal(f.ps.EventReceived.bound.size,2);assert.equal(f.dummystate.EventReceived.bound.size,2);
 const st=f.run('stop');
 assert.equal(st.stopped,true);assert.equal(st.watching,false);assert.equal(st.why,'stopped');
 assert.equal(f.timers.size,0);
 assert.equal(f.ps.DidDamage.bound.size,1);assert.equal(f.ps.EventReceived.bound.size,1);assert.equal(f.dummystate.EventReceived.bound.size,1);assert.equal(f.pawn().OnTakeAnyDamage.bound.size,0);
 assert.equal(f.run('collect').total,1);
 const g=fixture();g.run('start');g.tick(59990);g.tick(20);
 assert.equal(g.watch().running,false);assert.equal(g.watch().why,'time');assert.equal(g.timers.size,0);
 // A new start after a stopped watch replaces it.
 assert.equal(g.run('start').started,true);assert.equal(g.timers.size,1);
});
test('without a dummy the watch waits for one; a controller change stops it',()=>{
 const f=fixture({noDummy:true});
 assert.equal(f.run('start').dummy,null);
 f.ticks(10);assert.equal(f.watch()['no-dummy-frames']>=10,true);
 f.world.actors.push(f.pawn());f.ticks(60);
 assert.equal(f.watch().pawns.length,1);assert.equal(f.watch().rows.length>=1,true);
 f.context.currentController={};f.tick();
 assert.equal(f.watch().why,'the controller changed');assert.equal(f.timers.size,0);
});
test('a pawn that cannot be read is let go and not attached again',()=>{
 const f=fixture();f.run('start');f.ticks(3);
 f.pawn().destroyed=true;
 f.ticks(300);
 const w=f.watch();
 assert.equal(w['read-failures'],1);assert.equal(w.pawns.length,1);assert.equal(f.pawn().OnTakeAnyDamage.bound.size,0);
});
test('the first page stays below the reply limit even with many hits and heard broadcasts',()=>{
 const f=fixture();f.run('start');f.ticks(5);
 for(let i=0;i<40;i++){
  f.hit();
  for(let k=0;k<8;k++){f.pawn().OnTakeAnyDamage.Broadcast(f.pawn(),-26);f.dummystate.EventReceived.Broadcast({TagName:'GameplayEvent.PlayerDamaged.Victim.Something.Long.Enough'},{});}
  // Six montages, with long names, start inside every hit's 600 ms.
  for(let m=0;m<6;m++){f.pawn().Mesh.anim.montage={toString:()=>`[AM_Dummy_HitReaction_Variant_With_A_Long_Asset_Name_Number_${m} - <<UAnimMontage>>]`};f.ticks(20,4);}
  f.pawn().Mesh.anim.montage=null;f.ticks(40,4);
 }
 const page=f.run('collect');
 const text=JSON.stringify(page);
 assert.equal(text.length<49000,true,'reply length '+text.length);
 assert.equal(Array.isArray(page.trimmed)&&page.trimmed.length>0,true,'the summary was shortened');
 assert.equal(page['hits-count'],40,'counts are taken before shortening');
 assert.equal(page.rows.length>0,true);
});
