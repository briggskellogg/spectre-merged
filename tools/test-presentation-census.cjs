'use strict';
// Offline check of mod/probe/presentation-census.js against a small stand-in for the
// game, in the style of tools/test-kit-probes.cjs. What it proves is the census's own
// bookkeeping: that every wrapped call reaches the original with the same this and the
// same arguments and hands back the same value (or the same thrown error); that calls are
// recorded with their entry point, event, owner and result, identical consecutive ones
// grouped, nested ones named; that a reader that throws never reaches the caller; that the
// record limit (600) and the tally limit hold and are counted; that phases separate the
// records and can be fetched in parts; that what cannot be reached or replaced is said;
// and that dispose puts every function back exactly (the same object under the same
// property attributes, no own property where there was none), and leaves a wrapper that
// something else wrapped again as a plain pass-through. It says nothing about which of
// these functions the game really calls.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/probe/presentation-census.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=1000;
 const calls=[];
 const log=(name,self,args)=>calls.push({name,self,args:Array.from(args)});
 class AActor{constructor(name){this.name=name;}toString(){return `[${this.name} - <<AActor>>]`;}static Cast(o){if(options.castThrows)throw Error('cast refused');return o instanceof AActor?o:null;}}
 class ASpectrePlayerPawn extends AActor{}
 class JS_SpectrePawnFT extends ASpectrePlayerPawn{HitReaction(bone,direction,origin){log('HitReaction',this,arguments);}}
 class BP_Spectre_Bot_ShootingRange_Dummy_C extends JS_SpectrePawnFT{}
 class Component{constructor(name,owner){this.name=name;this.owner=owner;}toString(){return `[${this.name} - <<UActorComponent>>]`;}GetOwner(){if(options.ownerThrows)throw Error('owner gone');return this.owner;}}
 const pawn=new JS_SpectrePawnFT('BP_Spectre_Pawn_FT_C_2147480001');
 const dummy=new BP_Spectre_Bot_ShootingRange_Dummy_C('BP_Spectre_Bot_ShootingRange_Dummy_C_2147479990');
 const viewable=new Component('VisionManagerViewableComponent_3',pawn);
 const akComponent=new Component('AkComponent_7',pawn);
 class _LibAudio{
  static playSound(component,sound,location,rotation,force3P){log('playSound',this,arguments);if(options.playThrows)throw options.playThrows;return 77;}
  static playSoundToViewer(){log('playSoundToViewer',this,arguments);return 0;}
  static PlayUISound(event,component){log('PlayUISound',this,arguments);return options.uiResult||akComponent;}
  static updateLoopingSound(id){log('updateLoopingSound',this,arguments);}
  static stopLoopingSound(id){log('stopLoopingSound',this,arguments);return 0;}
 }
 const LibAkAudio={PostEvent(event,actor){log('PostEvent',this,arguments);return 4242;},PostEventAtLocation(){log('PostEventAtLocation',this,arguments);return 1;}};
 // A property that cannot be replaced: the census must say so and leave it as it is.
 Object.defineProperty(LibAkAudio,'StopActor',{value:function StopActor(){log('StopActor',this,arguments);},writable:false,enumerable:true,configurable:false});
 const LibScript={PlayAkEvent(event,actor){log('PlayAkEvent',this,arguments);return LibAkAudio.PostEvent(event,actor,0,()=>{},false,'');}};
 class USpectreVisionManagerWorldSubsystem{
  PlaySound(server,component,opts,rpc,force3P){log('PlaySound',this,arguments);return {$:0};}
  PlayInstantSound(server,component,opts,rpc){log('PlayInstantSound',this,arguments);return {$:12};}
 }
 class UAkAudioEvent{constructor(name){this.name=name;}toString(){return `[${this.name} - <<UAkAudioEvent>>]`;}PostOnComponent(component){log('PostOnComponent',this,arguments);return 5;}}
 class UAnimInstance{toString(){return '[ABP_Pawn_C_4 - <<UAnimInstance>>]';}Montage_Play(montage,rate){log('Montage_Play',this,arguments);return 1.25;}GetOwningActor(){return pawn;}}
 class ABP_Pawn_C extends UAnimInstance{}
 // The montage function lives on a base class: wrapped on the subclass's prototype, it must leave no own property behind.
 class EquippableBase{PlayEquippableMontage(montage){log('PlayEquippableMontage',this,arguments);return true;}}
 class ASpectreEquippableItem extends EquippableBase{toString(){return '[BP_Pistol_C_9 - <<ASpectreEquippableItem>>]';}}
 class UUserWidget{toString(){return '[WBP_HitMarker_C_12 - <<UUserWidget>>]';}PlayAnimation(animation){log('PlayAnimation',this,arguments);return {toString:()=>'[UMGSequencePlayer_1 - <<UUMGSequencePlayer>>]'};}}
 // A class method that is not enumerable, as class statics are: the attributes must survive.
 const LibFX={SpawnSystemAtLocation(world,system){log('SpawnSystemAtLocation',this,arguments);return null;}};
 const LibAbilitySystem={ExecuteGameplayCueUsingAbilitySystem(asc,tag,params){log('ExecuteGameplayCueUsingAbilitySystem',this,arguments);}};
 const LibGameplay={GetAllActorsOfClass:()=>({OutActors:options.noDummy?[pawn]:[pawn,dummy]}),SpawnEmitterAtLocation(){log('SpawnEmitterAtLocation',this,arguments);return null;}};
 const context={GWorld:{},Date:{now:()=>clock},
  LibJavascript:{GetNetMode:()=>{if(options.netModeThrows)throw Error('no world');return options.netMode||0;}},
  LibAudio:_LibAudio,LibAkAudio,LibScript,LibFX,LibAbilitySystem,LibGameplay,
  USpectreVisionManagerWorldSubsystem,UAkAudioEvent,UAnimInstance,ASpectreEquippableItem,UUserWidget,AActor,ASpectrePlayerPawn};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 // Every holder and key the census may touch, with its state before the install.
 const holders={LibAudio:_LibAudio,LibAkAudio,LibScript,LibFX,LibAbilitySystem,LibGameplay,
  vision:USpectreVisionManagerWorldSubsystem.prototype,akEvent:UAkAudioEvent.prototype,anim:UAnimInstance.prototype,item:ASpectreEquippableItem.prototype,widget:UUserWidget.prototype,hit:JS_SpectrePawnFT.prototype};
 const snapshot=()=>{const out=[];for(const [name,h] of Object.entries(holders))for(const key of new Set([...Object.getOwnPropertyNames(h),'PlayEquippableMontage','HitReaction'])){out.push({name,key,own:Object.prototype.hasOwnProperty.call(h,key),value:h[key],descriptor:Object.getOwnPropertyDescriptor(h,key)});}return out;};
 const api={context,calls,pawn,dummy,viewable,akComponent,holders,snapshot,options,_LibAudio,LibAkAudio,LibScript,
  UAkAudioEvent,ABP_Pawn_C,ASpectreEquippableItem,UUserWidget,USpectreVisionManagerWorldSubsystem,Component,
  tick:ms=>{clock+=ms;},
  install:()=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);},
  census:()=>context.presentationCensus,
  report:()=>plain(context.presentationCensus.report()),
  page:(kind,label,from,max)=>plain(context.presentationCensus.page(kind,label,from,max)),
  records:label=>{const all=[];let from=0;for(let i=0;i<20;i++){const p=plain(context.presentationCensus.page('records',label,from,150));if(p.error)throw Error(p.error);all.push(...p.items);from=p.next;if(from>=p.total)break;}return all;}};
 return api;
}
const keysOf=(value,out=[])=>{if(Array.isArray(value))value.forEach(v=>keysOf(v,out));else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value)){out.push(k);keysOf(v,out);}return out;};

test('without a world it answers Aux and touches nothing',()=>{
 const f=fixture({noWorld:true});
 const before=f.snapshot();
 assert.equal(f.install(),'Aux');
 assert.deepEqual(f.snapshot().map(s=>s.value),before.map(s=>s.value));
 assert.equal(f.context.presentationCensus,undefined);
});

test('outside standalone, or when the net mode cannot be read, it refuses and wraps nothing',()=>{
 for(const options of [{netMode:1},{netModeThrows:true}]){
  const f=fixture(options);
  const before=f.snapshot();
  const reply=f.install();
  assert.equal(reply.installed,false);
  assert.match(reply.error,options.netMode?/standalone required/:/no world/);
  assert.deepEqual(f.snapshot().map(s=>s.value),before.map(s=>s.value));
  assert.equal(f.context.presentationCensus,undefined);
 }
});

test('install says what is wrapped, what is tallied only, and what cannot be reached or replaced',()=>{
 const f=fixture();
 const reply=f.install();
 assert.equal(reply.installed,true);
 assert.equal(reply.phase,'start');
 assert.equal(reply.entries['audio-play-sound'],'wrapped');
 assert.equal(reply.entries['audio-update-looping-sound'],'wrapped, tallied only');
 assert.equal(reply.entries['vision-play-sound'],'wrapped');
 assert.equal(reply.entries['pawn-hit-reaction'],'wrapped');
 assert.equal(reply.entries['ak-stop-actor'],'not replaceable');
 assert.match(reply.entries['spectre-audio-state'],/^not reachable: /);
 assert.match(reply.entries['audio-play-local-sound'],/^not a function/);
 const unreachable=reply['not-reachable'].map(r=>r.label);
 for(const label of ['state-animation-operations','state-cue-operation','cue-notify-handlers','state-sound-operations','ak-stop-actor','spectre-audio-state','ak-component-post-event'])assert.ok(unreachable.includes(label),label);
 assert.equal(reply.watched,Object.values(reply.entries).filter(s=>/^wrapped/.test(s)).length);
 // The read-only property is exactly as it was.
 assert.equal(f.LibAkAudio.StopActor.name,'StopActor');
 // Every key of the reply is a lower-case word or hyphenated (the engine rewrites reflected names).
 for(const key of keysOf(reply))assert.match(key,/^[a-z0-9-]+$/,key);
});

test('a wrapped call reaches the original with the same this and arguments and returns the same value',()=>{
 const f=fixture();
 f.install();
 const where={X:1,Y:2,Z:3};
 const result=f.context.LibAudio.playSound(f.viewable,'Play_Footstep_Concrete',where,undefined,true);
 assert.equal(result,77);
 const call=f.calls.at(-1);
 assert.equal(call.name,'playSound');
 assert.equal(call.self,f._LibAudio);
 assert.equal(call.args.length,5);
 assert.equal(call.args[0],f.viewable);assert.equal(call.args[2],where);assert.equal(call.args[4],true);
 // An object that comes back is the same object.
 const ui=new f.UAkAudioEvent('S_HitMarker_Armor');
 assert.equal(f.context.LibAudio.PlayUISound(ui),f.akComponent);
 // A prototype method: this is the instance.
 const anim=new f.ABP_Pawn_C();
 assert.equal(anim.Montage_Play({toString:()=>'[AM_Reload_1P - <<UAnimMontage>>]'},1.5),1.25);
 assert.equal(f.calls.at(-1).self,anim);
 // What the original throws reaches the caller unchanged.
 const boom=Error('original failed');
 f.options.playThrows=boom;
 assert.throws(()=>f.context.LibAudio.playSound(f.viewable,'Play_X'),e=>e===boom);
 const records=f.records('start');
 assert.deepEqual(records.map(r=>[r.entry,r.event,r.owner,r.returned,r.count]),[
  ['audio-play-sound','Play_Footstep_Concrete','VisionManagerViewableComponent on BP_Spectre_Pawn_FT_C','77',1],
  ['audio-ui-sound','S_HitMarker_Armor','none','object AkComponent',1],
  ['anim-montage-play','AM_Reload_1P','BP_Spectre_Pawn_FT_C','1.25',1],
  ['audio-play-sound','Play_X','VisionManagerViewableComponent on BP_Spectre_Pawn_FT_C','threw: Error: original failed',1]]);
});

test('vision manager calls keep the server flag, the sound name from the options and the value that came back',()=>{
 const f=fixture();
 f.install();
 const vm1=new f.USpectreVisionManagerWorldSubsystem();
 assert.deepEqual(vm1.PlaySound(true,f.viewable,{SoundName:'Footstep_Run',SoundOptions:{}},null,true),{$:0});
 assert.deepEqual(vm1.PlayInstantSound(true,f.viewable,{AkEvent_Path:'/Game/Audio/Events/Abilities/Play_Flash_Explode.Play_Flash_Explode'},null),{$:12});
 assert.deepEqual(vm1.PlayInstantSound(false,f.viewable,{AkEvent_Path:{AssetPathName:'/Game/Audio/Play_Stim.Play_Stim'}},null),{$:12});
 const r=f.records('start');
 assert.deepEqual(r.map(x=>[x.entry,x.event,x['as-server'],x.returned]),[
  ['vision-play-sound','Footstep_Run',true,'value 0'],
  ['vision-play-instant-sound','Play_Flash_Explode',true,'value 12'],
  ['vision-play-instant-sound','Play_Stim',false,'value 12']]);
 assert.equal(r[0].owner,'VisionManagerViewableComponent on BP_Spectre_Pawn_FT_C');
});

test('identical consecutive calls are one record with a count; the tally counts every call',()=>{
 const f=fixture();
 f.install();
 const ev=new f.UAkAudioEvent('S_HitMarker_Body');
 for(let i=0;i<3;i++){f.tick(5);f.context.LibAudio.PlayUISound(ev);}
 f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_HitMarker_Head'));
 f.context.LibAudio.PlayUISound(ev);
 const r=f.records('start');
 assert.deepEqual(r.map(x=>[x.event,x.count]),[['S_HitMarker_Body',3],['S_HitMarker_Head',1],['S_HitMarker_Body',1]]);
 assert.equal(r[0].last-r[0].at,10);
 const tally=f.page('tally','start',0,100);
 assert.deepEqual(tally.items.map(t=>[t.entry,t.event,t.count,t.returned]),[['audio-ui-sound','S_HitMarker_Body',4,['object AkComponent']],['audio-ui-sound','S_HitMarker_Head',1,['object AkComponent']]]);
 assert.equal(tally.phase.calls,5);assert.equal(tally.phase.records,3);
});

test('a call made from inside another wrapped call names it; tallied-only calls make no record',()=>{
 const f=fixture();
 f.install();
 const ev=new f.UAkAudioEvent('Play_Barrier_Hit');
 assert.equal(f.context.LibScript.PlayAkEvent(ev,f.pawn),4242);
 for(let i=0;i<50;i++)f.context.LibAudio.updateLoopingSound(31,f.viewable,{},{});
 const r=f.records('start');
 assert.deepEqual(r.map(x=>[x.entry,x.event,x.owner,x.inside]),[['script-play-ak-event','Play_Barrier_Hit','BP_Spectre_Pawn_FT_C',undefined],['ak-post-event','Play_Barrier_Hit','BP_Spectre_Pawn_FT_C','script-play-ak-event']]);
 const loop=f.page('tally','start',0,100).items.find(t=>t.entry==='audio-update-looping-sound');
 assert.equal(loop.count,50);assert.equal(loop.event,'id 31');
 assert.equal(f.calls.filter(c=>c.name==='updateLoopingSound').length,50);
});

test('a reader that throws never reaches the caller; the call still passes through',()=>{
 const f=fixture({ownerThrows:true,castThrows:true});
 f.install();
 const nasty={toString(){throw Error('no name');}};
 const options={get SoundName(){throw Error('struct gone');},get AkEvent_Path(){throw Error('struct gone');},get PlayingID(){throw Error('struct gone');}};
 const tagLike={get TagName(){throw Error('tag gone');},toString(){throw Error('no name');}};
 // A reader that itself calls a wrapped function: no record from it, no endless loop.
 const reentrant={toString:()=>{f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Inner'));return '[S_Outer - <<UAkAudioEvent>>]';}};
 assert.equal(f.context.LibAudio.playSound(nasty,nasty),77);
 assert.deepEqual(new f.USpectreVisionManagerWorldSubsystem().PlaySound(true,nasty,options,null,false),{$:0});
 assert.equal(f.context.LibAbilitySystem.ExecuteGameplayCueUsingAbilitySystem(f.viewable,tagLike,{}),undefined);
 assert.equal(f.context.LibAudio.PlayUISound(reentrant),f.akComponent);
 const weird={toString(){throw Error('no name');},get $(){throw Error('gone');}};
 f.options.uiResult=weird;
 assert.equal(f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Weird')),weird);
 const r=f.records('start');
 assert.equal(r.length,5);
 assert.deepEqual(r.map(x=>x.event),['unreadable','unnamed options','unreadable','S_Outer','S_Weird']);
 assert.equal(r[0].owner,'unreadable');
 assert.equal(r[2].owner,'VisionManagerViewableComponent');
 assert.equal(r[4].returned,'unreadable');
 assert.equal(f.calls.filter(c=>c.name==='PlayUISound').length,3);
 // The inner call from the reader reached the original but was not recorded.
 assert.ok(!r.some(x=>x.event==='S_Inner'));
});

test('the record limit is 600, the dropped calls are counted, and the tally goes on (up to 400 rows a phase)',()=>{
 const f=fixture();
 f.install();
 for(let i=0;i<700;i++)f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Test_'+i));
 const report=f.report();
 assert.equal(report.kept,600);assert.equal(report.dropped,100);
 const start=report.phases.find(p=>p.label==='start');
 assert.equal(start.calls,700);assert.equal(start.records,600);assert.equal(start.dropped,100);
 assert.equal(start.distinct,400);assert.equal(start['tally-dropped'],300);
 assert.equal(f.calls.length,700);
 // Identical calls after the limit are dropped too, but each one still reaches the game.
 for(let i=0;i<10;i++)f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Test_0'));
 assert.equal(f.report().dropped,110);
 assert.equal(f.calls.length,710);
 assert.equal(f.page('tally','start',0,1).items[0].count,11);
});

test('a long run of identical calls stays one record',()=>{
 const f=fixture();
 f.install();
 const ev=new f.UAkAudioEvent('S_Loop');
 for(let i=0;i<1000;i++)f.context.LibAudio.PlayUISound(ev);
 assert.equal(f.report().kept,1);
 assert.equal(f.records('start')[0].count,1000);
});

test('phases separate the records, labels are cleaned and kept unique, parts follow on',()=>{
 const f=fixture();
 f.install();
 const ev=new f.UAkAudioEvent('S_Before');
 f.context.LibAudio.PlayUISound(ev);
 assert.deepEqual(plain(f.census().mark('stand')),{marked:true,phase:'stand',at:0});
 for(let i=0;i<250;i++)f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Stand_'+i));
 assert.equal(f.census().mark('Stand!').phase,'stand-2');
 assert.equal(f.census().mark('').phase,'phase');
 assert.equal(f.census().mark('Kit Soldier').phase,'kitsoldier');
 f.context.LibAudio.PlayUISound(ev);
 const first=f.page('records','stand',0,500);
 assert.equal(first.items.length,150);assert.equal(first.total,250);assert.equal(first.next,150);
 const second=f.page('records','stand',first.next,150);
 assert.equal(second.items.length,100);assert.equal(second.next,250);
 assert.ok(first.items.concat(second.items).every(r=>r.phase==='stand'));
 assert.deepEqual(f.records('start').map(r=>r.event),['S_Before']);
 assert.deepEqual(f.records('kitsoldier').map(r=>r.event),['S_Before']);
 assert.equal(f.records('stand-2').length,0);
 assert.equal(f.page('records','nothing',0,10).error,'no such phase');
 assert.equal(f.page('everything','stand',0,10).error,'unknown kind');
 const report=f.report();
 assert.deepEqual(report.phases.map(p=>p.label),['start','stand','stand-2','phase','kitsoldier']);
 assert.equal(report.open,'kitsoldier');
 assert.ok(report['never-called'].includes('vision-play-sound'));
 assert.ok(!report['never-called'].includes('audio-ui-sound'));
 for(const key of keysOf([report,first,f.page('tally','stand',0,5)]))assert.match(key,/^[a-z0-9-]+$/,key);
});

test('dispose puts every function back exactly, and nothing is recorded afterwards',()=>{
 const f=fixture();
 const before=f.snapshot();
 f.install();
 assert.notEqual(f._LibAudio.playSound,before.find(s=>s.name==='LibAudio'&&s.key==='playSound').value);
 assert.ok(Object.prototype.hasOwnProperty.call(f.ASpectreEquippableItem.prototype,'PlayEquippableMontage'));
 // The inherited montage function is reached through the subclass while installed.
 assert.equal(new f.ASpectreEquippableItem().PlayEquippableMontage('AM_Equip'),true);
 f.dummy.HitReaction('head',{},{});
 assert.equal(f.records('start').find(r=>r.entry==='pawn-hit-reaction').owner,'BP_Spectre_Bot_ShootingRange_Dummy_C');
 const result=plain(f.census().dispose());
 assert.equal(result.disposed,true);assert.deepEqual(result.left,[]);
 assert.equal(result.restored,Object.values(f.report().entries).filter(s=>/^wrapped/.test(s)).length);
 const after=f.snapshot();
 assert.equal(after.length,before.length);
 for(let i=0;i<before.length;i++){
  assert.equal(after[i].value,before[i].value,before[i].name+'.'+before[i].key);
  assert.equal(after[i].own,before[i].own,before[i].name+'.'+before[i].key);
  assert.deepEqual(after[i].descriptor,before[i].descriptor,before[i].name+'.'+before[i].key);
 }
 assert.ok(!Object.prototype.hasOwnProperty.call(f.ASpectreEquippableItem.prototype,'PlayEquippableMontage'));
 const kept=f.report().kept;
 f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_After'));
 assert.equal(f.report().kept,kept);
 assert.equal(f.report().active,false);
 // A new census may be installed after the old one is disposed.
 assert.equal(f.install().installed,true);
});

test('a wrapper that something else wrapped again is left in place as a pass-through',()=>{
 const f=fixture();
 f.install();
 const censusWrapper=f._LibAudio.PlayUISound;
 let outerCalls=0;
 const outer=function(){outerCalls++;return censusWrapper.apply(this,arguments);};
 f._LibAudio.PlayUISound=outer;
 const result=plain(f.census().dispose());
 assert.equal(result.left.length,1);
 assert.match(result.left[0],/^audio-ui-sound: wrapped again by something else/);
 assert.equal(f._LibAudio.PlayUISound,outer);
 const kept=f.report().kept;
 assert.equal(f.context.LibAudio.PlayUISound(new f.UAkAudioEvent('S_Pass')),f.akComponent);
 assert.equal(outerCalls,1);
 assert.equal(f.calls.at(-1).name,'PlayUISound');
 assert.equal(f.report().kept,kept);
});

test('a second install while one is active is refused and changes nothing',()=>{
 const f=fixture();
 f.install();
 const wrappedNow=f._LibAudio.playSound;
 const again=f.install();
 assert.equal(again.installed,false);
 assert.match(again.error,/already installed/);
 assert.equal(again.report.active,true);
 assert.equal(f._LibAudio.playSound,wrappedNow);
});

test('without a dummy the hit reaction is named as not reachable and the rest is installed',()=>{
 const f=fixture({noDummy:true});
 const reply=f.install();
 assert.equal(reply.installed,true);
 assert.match(reply.entries['pawn-hit-reaction'],/^not reachable: Error: no range dummy/);
 assert.ok(reply['not-reachable'].some(r=>r.label==='pawn-hit-reaction'));
 assert.equal(reply.entries['audio-play-sound'],'wrapped');
});

test('when nothing can be wrapped the install fails loudly and leaves nothing behind',()=>{
 const f=fixture();
 const before=f.snapshot();
 for(const name of ['LibAudio','LibAkAudio','LibScript','LibFX','LibAbilitySystem','LibGameplay','USpectreVisionManagerWorldSubsystem','UAkAudioEvent','UAnimInstance','ASpectreEquippableItem','UUserWidget'])delete f.context[name];
 const reply=f.install();
 assert.equal(reply.installed,false);
 assert.match(reply.error,/no entry point could be wrapped/);
 assert.equal(reply['taken-out'],0);
 assert.equal(f.context.presentationCensus,undefined);
 assert.deepEqual(f.snapshot().map(s=>s.value),before.map(s=>s.value));
});
