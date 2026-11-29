'use strict';
// Offline check of mod/probe/sound-facts.js against a small stand-in for the game:
// which actors it takes and when it reads them, what it reads, that the montage
// window records once per frame and ends after 8 s, that the four counters pass
// calls through unchanged and are put back, that nothing that starts a sound is
// called, that the reply comes in pages under the reply limit, and that it ends
// itself after six minutes or when the range is left. It cannot say what the real
// objects hold, whether the real anim instance answers these calls, or whether
// the engine's timer fires once per rendered frame.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/probe/sound-facts.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=0,nextId=1,netMode=options.netMode||0,serial=2147460000;
 const timers=new Map(),actors=[],calls=[],forbidden=[];
 class UObject{constructor(name,native){this.name=name;this.native=native;}toString(){return `[${this.name} - <<${this.native}>>]`;}}
 class AActor extends UObject{constructor(name,native){super(name,native||'AActor');this.Role=3;}GetLocalRole(){return this.Role;}}
 class ASpectreOverlapActor extends AActor{}
 class JS_SpectreOverlapActor extends ASpectreOverlapActor{}
 class JS_AreaControl_SlowTrap_Placeable extends JS_SpectreOverlapActor{}
 class BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C extends JS_AreaControl_SlowTrap_Placeable{}
 class BP_Plain_SlowTrap_C extends ASpectreOverlapActor{}
 class BP_Smoke_C extends ASpectreOverlapActor{}
 class AMedicShieldActor extends AActor{}
 class JS_MedicShieldActor extends AMedicShieldActor{}
 class BP_Medic_Shield_TS_C extends JS_MedicShieldActor{}
 class AGameplayCueNotify_Actor extends AActor{}
 class JS_SpectreGameplayCueNotify_Actor extends AGameplayCueNotify_Actor{}
 class JSGC_PostProcessNotify_Actor extends JS_SpectreGameplayCueNotify_Actor{}
 class JSGC_PawnPostProcessCue extends JSGC_PostProcessNotify_Actor{}
 class JSGC_Flashed extends JSGC_PawnPostProcessCue{}
 class JSGC_HealOverTime extends JSGC_PawnPostProcessCue{}
 class GC_FlashBlend_C extends JSGC_Flashed{}
 class GC_Soldier_Adrenaline_HealOverTime_C extends JSGC_HealOverTime{}
 class GC_Soldier_Adrenaline_Lifetime_C extends JSGC_PawnPostProcessCue{}
 const spawn=(Cls,base,native,extra)=>{const a=new Cls(base+'_'+(serial++),native);Object.assign(a,extra||{});actors.push(a);return a;};
 const event=name=>({toString:()=>`[${name} - <<AkAudioEvent>>]`});
 const tag=name=>({TagName:name});
 // The body, its tags, its three items and Adrena-Link.
 const montage1={toString:()=>'[AM_Stim_Inject_1P - <<AnimMontage>>]',GetPlayLength:()=>2.5};
 const montage3={toString:()=>'[AM_Stim_Inject_3P - <<AnimMontage>>]',GetPlayLength:()=>2.5};
 const heal={startedAt:null,playing3P:true};
 const posOf=()=>heal.startedAt===null?null:Math.min(2.5,(clock-heal.startedAt)/1000);
 const playingAt=()=>heal.startedAt!==null&&clock-heal.startedAt<2500;
 const anim=third=>({
  GetCurrentActiveMontage:()=>playingAt()&&(!third||heal.playing3P)?(third?montage3:montage1):null,
  Montage_GetPosition:m=>{calls.push(['position',m===montage1?'1p':m===montage3?'3p':'?']);return playingAt()&&(!third||heal.playing3P)?posOf():0;},
  Montage_IsPlaying:m=>{calls.push(['is-playing',m===montage1?'1p':'3p']);return playingAt()&&(!third||heal.playing3P);},
 });
 const machine={running:false,current:'None',IsActive(){return this.running;},GetCurrentStateName(){return this.current;}};
 const adrenaline={toString:()=>'[GA_Soldier_AdrenalineAbility_Offhand_C_1 - <<USpectreEquippableItemAbility>>]',AdrenalineUseMontage1P:montage1,AdrenalineUseMontage3P:montage3,AdrenalineSM:machine,StateMachines:[machine]};
 const trapAbility={PlacedActor:BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C,TeamVOGameplayTag:tag('VO.UTL.Kit6.Tertiary')};
 const items=[{GetPrimaryAbilityInstance:()=>trapAbility},{GetPrimaryAbilityInstance:()=>adrenaline},{GetPrimaryAbilityInstance:()=>null}];
 const owned=new Set(['Ability.Status']);
 const asc={GetOwnedGameplayTags:()=>({GameplayTags:Array.from(owned).map(tag)})};
 const avatar={GetSpectreAbilitySystemComponent:()=>asc,getPrimaryEquipment:()=>items[0],getSecondaryEquipment:()=>items[1],getTertiaryEquipment:()=>items[2]};
 const pawn={toString:()=>'[BP_Spectre_Pawn_FT_C_1 - <<ASpectrePlayerPawn>>]',AvatarState:avatar,Role:2,
  Mesh1P:{GetAnimInstance:()=>anim(false)},Mesh:{GetAnimInstance:()=>anim(true)}};
 const sponsorOf=(name,loaded)=>({toString:()=>`[Sponsor_${name} - <<USpectreSponsorData>>]`,SponsorTag:tag('Sponsor.'+name),GrantedItemClasses:[1,2,3],GrantedItemClassesLoaded:new Array(loaded).fill(1)});
 const ps={PlayerSponsor:sponsorOf('Guardian',3),PendingSponsor:null,Role:3};
 const pc={toString:()=>'[BP_SpectreShootingRangeController_C_1]',PlayerState:ps,K2_GetPawn:()=>pawn};
 let controllerNow=pc;
 // Sound tables of the vision manager: which loop names it knows.
 const knownLoops=new Set(options.knownLoops||['Soldier_Adrenaline_Inject','Soldier_Adrenaline_Inject_live','SlowTrap_Lifetime']);
 const asked=[];
 const deny=name=>function(){forbidden.push(name);throw Error(name+' must not be called');};
 const loadSounds=function(tagValue,callback){calls.push(['load',tagValue&&tagValue.TagName,callback]);return 'load result';};
 const unloadSounds=function(tagValue){calls.push(['unload',tagValue&&tagValue.TagName]);};
 const LibAudio={loadSounds,unloadSounds,
  Does3PLoopingSoundExist:(type,name)=>{asked.push(['loop-3p',type,name]);return knownLoops.has(name);},
  Does1PLoopingSoundExist:(type,name)=>{asked.push(['loop-1p',type,name]);return knownLoops.has(name);},
  Does3POneShotSoundExist:(type,name)=>{asked.push(['shot-3p',type,name]);return type===8;},
  Does1POneShotSoundExist:(type,name)=>{asked.push(['shot-1p',type,name]);return false;},
  playSound:deny('playSound'),playLoopingSound:deny('playLoopingSound'),stopLoopingSound:deny('stopLoopingSound'),playLocalSound:deny('playLocalSound'),PlayUISound:deny('PlayUISound')};
 const setStateOnProto=function(group,value){calls.push(['state',group,value]);return 'state set';};
 const LibAkAudio=Object.create({SetState:setStateOnProto,PostEvent:deny('PostEvent')});
 const setRtpc=function(rtpc,value){calls.push(['rtpc',rtpc,value,this===LibAkAudio]);return value*2;};
 LibAkAudio.SetRTPCValue=setRtpc;
 const marks=[];
 const context={GWorld:{},LocalRangeController:pc,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(1,ms),every:Math.max(1,ms)});return id;},
  clearInterval:id=>{timers.delete(id);},
  setTimeout:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(1,ms),every:0});return id;},
  clearTimeout:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>netMode,IsScriptClass:()=>false},
  UJavascriptLibrary:{IsPendingKill:o=>!!o.dead},
  LibGameplay:{GetPlayerController:()=>controllerNow,GetAllActorsOfClass:(world,cls)=>({OutActors:actors.filter(a=>a instanceof cls)})},
  LibSystem:{GetFrameCount:()=>Math.floor(clock/4)},
  LibSpectre:{GetNotifyTriggerTimeForMontage:(m,name)=>name==='AnimNotify_InjectRemove'?1.8:0.4},
  LibGameplayTag:{IsGameplayTagValid:t=>!!(t&&t.TagName)},
  LibAudio,LibAkAudio,
  AActor,ASpectreOverlapActor,AMedicShieldActor,AGameplayCueNotify_Actor,
  soundCapture:{mark:t=>{marks.push(t);return true;}}};
 if(options.noWorld)delete context.GWorld;
 if(options.foreignController)context.LocalRangeController={toString:()=>'[BP_SpectrePlayerController_C_1]',PlayerState:ps,K2_GetPawn:()=>pawn};
 if(options.merged)context.Merged=true;
 context.global=context;vm.createContext(context);
 const send=w=>{context.scriptStageWord=w;const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);};
 const elapse=ms=>{
  const end=clock+ms;
  for(;;){
   let pick=null;
   for(const [id,timer] of timers)if(timer.due<=end&&(!pick||timer.due<pick.timer.due))pick={id,timer};
   if(!pick)break;
   clock=Math.max(clock,pick.timer.due);
   if(pick.timer.every)pick.timer.due+=pick.timer.every;else timers.delete(pick.id);
   pick.timer.f();
  }
  clock=end;
 };
 return {context,actors,calls,asked,forbidden,marks,timers,pawn,ps,pc,owned,heal,machine,montage1,montage3,LibAudio,LibAkAudio,loadSounds,unloadSounds,setRtpc,setStateOnProto,sponsorOf,
  classes:{BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C,BP_Plain_SlowTrap_C,BP_Smoke_C,BP_Medic_Shield_TS_C,GC_FlashBlend_C,GC_Soldier_Adrenaline_HealOverTime_C,GC_Soldier_Adrenaline_Lifetime_C},
  spawn,event,tag,send,elapse,now:()=>clock,
  leaveRange:()=>{controllerNow={};},
  state:()=>context.soundFacts,
  trap:(Cls,extra)=>spawn(Cls||BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C,(Cls||BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C).name,'ASpectreOverlapActor',Object.assign({
   LifetimeLoop:'SlowTrap_Lifetime',LifetimeLoopID:0,TeamVODeployGameplayTag:tag('VO.UTL.Kit6.Deploy'),ActivateAudioEvent:event('S_Trap_Activate'),
   ActivateLoopAudioEventId:'',ActivationDelay:0.2,StealthAudioEvent:event('S_Trap_Stealth'),UnstealthAudioEvent:null,Instigator:pawn,GetInstigator:()=>pawn,
   DMI_DecalRadius:null,DMI_MainSkeletalMesh:null,ActorSM:{IsActive:()=>false,GetCurrentStateName:()=>'None'}},extra||{})),
  barrier:extra=>spawn(BP_Medic_Shield_TS_C,'BP_Medic_Shield_TS_C','AMedicShieldActor',Object.assign({GameSoundName:'MedicShieldActor',inWorldLoopSoundID:0},extra||{})),
  cue:(Cls,extra)=>spawn(Cls,Cls.name,'AGameplayCueNotify_Actor',extra||{})};
}
const pageAll=f=>{
 const items=[];let n=0,last;
 do{last=f.send('collect');assert.ok(JSON.stringify(last).length<49000,'a page stays under the reply limit');items.push(...last.items);n++;}while(!last.done&&n<40);
 return {items,pages:last.pages,last};
};
const keysOf=(v,out=new Set())=>{if(Array.isArray(v))v.forEach(x=>keysOf(x,out));else if(v&&typeof v==='object')for(const k of Object.keys(v)){out.add(k);keysOf(v[k],out);}return out;};

test('refuses outside the standalone range, answers Aux without a world, and says when nothing was started',()=>{
 for(const options of [{netMode:1},{foreignController:true},{merged:true}]){
  const f=fixture(options);
  assert.match(f.send('start').error,/standalone range/,JSON.stringify(options));
  assert.equal(f.state(),undefined,'nothing installed');assert.equal(f.timers.size,0);assert.equal(f.LibAudio.loadSounds,f.loadSounds);
 }
 assert.equal(fixture({noWorld:true}).send('start'),'Aux');
 assert.deepEqual(fixture().send('collect'),{word:'collect',error:'not started'});
});

test('the four counters pass every call through unchanged, count it, and are put back exactly on stop',()=>{
 const f=fixture();
 const start=f.send('start');
 assert.equal(start.started,true);
 assert.deepEqual(start.calls,{'load-sounds':'counting','unload-sounds':'counting','set-rtpc':'counting','set-state':'counting'});
 const tagValue=f.tag('Sponsor.Guardian'),cb=()=>{};
 assert.equal(f.LibAudio.loadSounds(tagValue,cb),'load result');
 assert.equal(f.calls.at(-1)[1],'Sponsor.Guardian');assert.equal(f.calls.at(-1)[2],cb,'the same arguments reach the original');
 assert.equal(f.LibAkAudio.SetRTPCValue(7,21),42);assert.equal(f.calls.at(-1)[3],true,'the same this');
 assert.equal(f.LibAkAudio.SetState('g','EarRing'),'state set');
 f.LibAudio.unloadSounds(tagValue);
 const report=f.send('report').report;
 assert.deepEqual([report.calls['load-sounds'].count,report.calls['set-rtpc'].count,report.calls['set-state'].count,report.calls['unload-sounds'].count],[1,1,1,1]);
 assert.ok(f.marks.some(m=>/load-sounds Sponsor.Guardian/.test(m)));
 const stop=f.send('stop');
 assert.equal(stop.stopped.restored,4);assert.deepEqual(stop.stopped.left,[]);
 assert.equal(f.LibAudio.loadSounds,f.loadSounds);assert.equal(f.LibAkAudio.SetRTPCValue,f.setRtpc);
 assert.equal(Object.prototype.hasOwnProperty.call(f.LibAkAudio,'SetState'),false,'no own property where there was none');
 assert.equal(f.LibAkAudio.SetState,f.setStateOnProto);
 assert.equal(f.timers.size,0);
});

test('a counter wrapped again by the census: put back when the census leaves first, left as a pass-through when it does not',()=>{
 const f=fixture();f.send('start');
 const ours=f.LibAudio.loadSounds;
 const census=function(){return ours.apply(this,arguments);};
 f.LibAudio.loadSounds=census;f.LibAudio.loadSounds(f.tag('A'));
 f.LibAudio.loadSounds=ours; // the census disposes first and puts ours back
 f.send('stop');
 assert.equal(f.LibAudio.loadSounds,f.loadSounds);
 const g=fixture();g.send('start');
 const ours2=g.LibAudio.loadSounds,census2=function(){return ours2.apply(this,arguments);};
 g.LibAudio.loadSounds=census2;
 const stop=g.send('stop');
 assert.equal(stop.stopped.restored,3);assert.match(stop.stopped.left[0],/^load-sounds: wrapped again/);
 assert.equal(g.LibAudio.loadSounds,census2);
 assert.equal(g.LibAudio.loadSounds(g.tag('B')),'load result','still passes through');
 assert.equal(g.state().calls['load-sounds'].count,0,'and no longer counts');
});

test('a new trap is read at first sight, 1 s and 5 s later; one already there and other overlap actors are not taken',()=>{
 const f=fixture();
 const before=f.trap();
 f.send('start');
 f.trap(f.classes.BP_Smoke_C);
 const trap=f.trap(undefined,{DMI_DecalRadius:{toString:()=>'[MID_Decal_1 - <<MaterialInstanceDynamic>>]'}});
 const plainTrap=f.trap(f.classes.BP_Plain_SlowTrap_C,{LifetimeLoop:undefined,ActorSM:undefined,TeamVODeployGameplayTag:undefined});
 f.elapse(150);
 trap.ActorSM={IsActive:()=>true,GetCurrentStateName:()=>'Inactive'};
 f.elapse(6000);
 const st=f.state();
 assert.equal(st.traps.length,2,'the trap that was there at the start is not new');
 assert.ok(!st.traps.some(r=>r.reads[0].name===before.toString().slice(1,-1).split(' - ')[0]));
 const rec=st.traps[0];
 assert.deepEqual(plain(rec.reads.map(r=>r.label)),['first-sight','one-second','five-seconds']);
 const first=plain(rec.reads[0]);
 assert.equal(first['class-chain'][0],'BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C');
 assert.deepEqual(first['script-classes'].JS_AreaControl_SlowTrap_Placeable,{'by-chain':true,'by-global':'no global'});
 assert.deepEqual([first.role,first['local-role'],first['lifetime-loop'],first['lifetime-loop-id'],first['activate-event'],first['activate-loop-name'],first['activation-delay'],first['stealth-event'],first['unstealth-event'],first.instigator],
  [3,3,'SlowTrap_Lifetime',0,'S_Trap_Activate','empty text',0.2,'S_Trap_Stealth','null','BP_Spectre_Pawn_FT_C_1']);
 assert.deepEqual(first['deploy-voice-tag'],{name:'VO.UTL.Kit6.Deploy',valid:true});
 assert.deepEqual(first['begin-play-marks'],{'decal-material':'MID_Decal_1','mesh-material':'null'});
 assert.deepEqual(first.machine,{present:'object Object',running:false,current:'None'});
 assert.deepEqual(first['lifetime-loop-tables'],{name:'SlowTrap_Lifetime','third-person':true,'first-person':true});
 assert.deepEqual(first['place-voice-tag'],{name:'VO.UTL.Kit6.Tertiary',valid:true});
 assert.deepEqual(plain(rec.reads[2].machine),{present:'object Object',running:true,current:'Inactive'});
 assert.ok(f.asked.some(a=>a[0]==='loop-3p'&&a[1]===25&&a[2]==='SlowTrap_Lifetime'));
 const other=plain(st.traps[1].reads[0]);
 assert.equal(other['script-classes'].JS_AreaControl_SlowTrap_Placeable['by-chain'],false);
 assert.deepEqual([other['lifetime-loop'],other['deploy-voice-tag'],other['lifetime-loop-tables']],['none','none','no name']);
 assert.equal(other.machine,'not reachable: no such field on this object');
 assert.equal(other['place-voice-tag'],'no ability of the instigator places this class');
 assert.ok(f.marks.some(m=>/trap BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C/.test(m)));
 f.send('stop');
});

test('the barrier: its own loop name asked of the sound tables with type 25, the deploy one-shot, Adrena-Link\'s loop and the sponsor',()=>{
 const f=fixture({knownLoops:['Soldier_Adrenaline_Inject_live']});
 const start=f.send('start');
 assert.deepEqual(plain(start.baseline.tables['adrenaline-loop']),{name:'Soldier_Adrenaline_Inject','third-person':false,'first-person':false,from:'the name run sounds1 measured'});
 f.cue(f.classes.GC_Soldier_Adrenaline_Lifetime_C,{LoopGameSoundName:'Soldier_Adrenaline_Inject_live',bUseSeamlessLoopGameSound:true});
 f.elapse(150);
 f.barrier({GameSoundName:'MedicShieldActor',inWorldLoopSoundID:0});
 f.elapse(150);
 const read=plain(f.state().barriers[0].reads[0]);
 assert.equal(read['sound-name'],'MedicShieldActor');assert.equal(read['loop-id'],0);
 assert.deepEqual(read.tables['barrier-loop'],{name:'MedicShieldActor','third-person':false,'first-person':false,from:'the barrier'});
 assert.deepEqual(read.tables['barrier-deploy'],{name:'MedicShieldActorDeploy',type:8,'third-person':true,'first-person':false},'asked with type 8, as playSound passes it with a location (70014)');
 assert.ok(!f.asked.some(a=>a[0].startsWith('shot')&&a[1]!==8),'no one-shot asked with another type');
 assert.deepEqual(read.tables['adrenaline-loop'],{name:'Soldier_Adrenaline_Inject_live','third-person':true,'first-person':true,from:'a seen GC_Soldier_Adrenaline_Lifetime_C'});
 assert.deepEqual(read.player,{sponsor:'Sponsor_Guardian','sponsor-tag':'Sponsor.Guardian',granted:3,'granted-loaded':3,pending:'null'});
 assert.ok(f.asked.some(a=>a[0]==='loop-3p'&&a[1]===25&&a[2]==='MedicShieldActor'));
 // A sponsor change: read at once, 1 s and 3 s later.
 f.ps.PlayerSponsor=f.sponsorOf('AreaControl',0);
 f.elapse(150);
 f.ps.PlayerSponsor.GrantedItemClassesLoaded.push(1,1,1);
 f.elapse(3200);
 const change=plain(f.state().sponsors[0]);
 assert.equal(change.from,'Sponsor_Guardian');assert.equal(change.to,'Sponsor_AreaControl');
 assert.deepEqual(change.reads.map(r=>[r.label,r.sponsor['granted-loaded']]),[['at-change',0],['one-second',3],['three-seconds',3]]);
 f.send('stop');
});

test('Adrena-Link: from the tag, every rendered frame once for 8 s, the montages and the machine state',()=>{
 const f=fixture();f.send('start');
 f.elapse(500);
 assert.equal(f.state().windows.length,0);
 f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.machine.running=true;f.machine.current='WaitForInjectState';
 f.elapse(100);
 const w=f.state().windows[0];
 assert.ok(w,'the window opened');assert.equal(w.by,'tag');assert.equal(w.detail,'GameplayCue.Ability.Soldier.Adrenaline.Lifetime');
 assert.deepEqual([w['montage-1p'],w['montage-3p'],w['first-length'],w['first-inject-remove-at'],w['first-stim-injected-at'],w['machine-found']],['AM_Stim_Inject_1P','AM_Stim_Inject_3P',2.5,1.8,0.4,true]);
 f.elapse(300);
 f.heal.startedAt=f.now();f.machine.current='ApplyAdrenaline';
 f.elapse(1000);
 const mid=w.rows.length;
 f.elapse(9000);
 assert.equal(w.why,'eight seconds');assert.ok(w.ended-w.at>=8000&&w.ended-w.at<8100);
 assert.equal(f.state().counters['windows-closed'],1);
 // One row per frame while something changes; the 4 ms frames give ~250 rows per playing second.
 const frames=w.rows.map(r=>r[1]);
 assert.equal(new Set(frames).size,frames.length,'no frame twice');
 assert.ok(mid>200,'a row for every frame while the montage plays');
 const repeated=w.rows.reduce((n,r)=>n+r[11],0);
 assert.ok(repeated>500,'unchanged frames become repeat counts');
 assert.ok(w.rows.some(r=>r[4]===1&&r[8]===1),'both montages seen playing');
 const furthest=Math.max(...w.rows.map(r=>r[5]===null?-1:r[5]));
 assert.ok(furthest>2.49&&furthest<=2.5);
 assert.ok(w.names.includes('ApplyAdrenaline')&&w.names.includes('WaitForInjectState'));
 assert.ok(f.calls.some(c=>c[0]==='is-playing'&&c[1]==='1p')&&f.calls.some(c=>c[0]==='is-playing'&&c[1]==='3p'));
 // The tag stays on: no second window. Off and on again: a second one. At most three.
 for(let i=0;i<4;i++){f.owned.delete('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.machine.running=false;f.elapse(200);f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.elapse(9000);}
 assert.equal(f.state().windows.length,3);
 const report=f.send('report').report;
 assert.equal(report.windows[0]['played-1p'],true);assert.ok(report.windows[0]["furthest-1p"]>2.49);
 f.send('stop');assert.equal(f.timers.size,0);
});

test('a heal montage that never plays shows as never playing, in one row with its repeat count',()=>{
 const f=fixture();f.send('start');f.heal.playing3P=true;
 f.owned.add('Ability.Status.Effect.Positive.Healing.Adrenaline');
 f.elapse(9000);
 const w=f.state().windows[0];
 assert.ok(w.rows.every(r=>r[4]===0&&r[8]===0));
 assert.equal(w.rows.length,1,'nothing changes, one row with its repeat count');
 f.send('stop');
});

test('cue actors: class chain, which script cue classes they are, the sound fields and what the handlers leave behind',()=>{
 const f=fixture();f.send('start');
 f.cue(f.classes.GC_FlashBlend_C,{EarRingActiveState:{toString:()=>'[EarRing_On - <<AkStateValue>>]'},EarRingDefaultState:null,UseSceneSnapshot:true,bActive:false,CachedTarget:null,LoopGameSoundName:'',LoopSound:0,IsActorTickEnabled:()=>false});
 f.cue(f.classes.GC_Soldier_Adrenaline_HealOverTime_C,{AkHealLowHealthGameSoundName:'Heal_Low',AkHealFullHealthGameSoundName:'Heal_Full',healOverTimeLowHealthSound:0,healOverTimeFullHealthSound:0,bActive:true,CachedTarget:f.pawn,StartTime:12.5});
 for(let i=0;i<6;i++)f.cue(f.classes.GC_FlashBlend_C);
 f.elapse(5200);
 const st=f.state();
 assert.equal(st['cue-classes'].GC_FlashBlend_C,7);assert.equal(st.counters['cues-not-kept'],3);
 const flash=plain(st.cues.find(r=>r['class-name']==='GC_FlashBlend_C').reads[0]);
 assert.deepEqual(flash['script-classes'].JSGC_Flashed,{'by-chain':true,'by-global':'no global'});
 assert.equal(flash['script-classes'].JSGC_HealOverTime['by-chain'],false);
 assert.equal(flash['script-classes'].JSGC_PawnPostProcessCue['by-chain'],true);
 assert.equal(flash['script-classes'].JSGC_PawnCue['by-chain'],false);
 assert.deepEqual([flash.fields['ear-ring-on'],flash.fields['ear-ring-off'],flash.fields['scene-snapshot'],flash.fields['active-flag'],flash.fields['cached-target'],flash.fields['loop-name'],flash.fields['heal-low-name'],flash['tick-enabled']],
  ['EarRing_On','null',true,false,'null','empty text','none',false]);
 assert.deepEqual(flash.tables,{});
 const hot=plain(st.cues.find(r=>r['class-name']==='GC_Soldier_Adrenaline_HealOverTime_C').reads[2]);
 assert.equal(hot.label,'five-seconds');
 assert.deepEqual([hot.fields['heal-low-name'],hot.fields['heal-full-name'],hot.fields['heal-low-id'],hot.fields['active-flag'],hot.fields['cached-target'],hot.fields['start-time']],['Heal_Low','Heal_Full',0,true,'BP_Spectre_Pawn_FT_C_1',12.5]);
 assert.deepEqual(hot.tables['heal-low-name'],{name:'Heal_Low','third-person':false,'first-person':false});
 assert.ok(f.asked.some(a=>a[0]==='loop-3p'&&a[1]===25&&a[2]==='Heal_Full'));
 f.send('stop');
});

test('the reply comes in pages under the limit, every record once; collect works after stop and from page 0 again',()=>{
 const f=fixture();f.send('start');
 f.trap();f.barrier();f.cue(f.classes.GC_FlashBlend_C);
 f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.elapse(100);
 f.heal.startedAt=f.now();
 // Every frame different for 8 s: 2,000 rows.
 const anim={GetCurrentActiveMontage:()=>f.montage1,Montage_GetPosition:()=>f.now()/1000,Montage_IsPlaying:()=>true};
 f.pawn.Mesh1P={GetAnimInstance:()=>anim};
 f.elapse(9000);
 f.send('stop');
 const all=pageAll(f);
 assert.ok(all.pages>=2,'more than one page');
 assert.equal(all.items[0].kind,'overview');
 const rows=all.items.filter(i=>i.kind==='rows').reduce((n,i)=>n+i.rows.length,0);
 assert.equal(rows,f.state().windows[0].rows.length);
 assert.ok(rows>1900);
 assert.equal(all.items.filter(i=>i.kind==='trap').length,1);
 assert.equal(all.items.filter(i=>i.kind==='window').length,1);
 const again=f.send('collect-0');assert.equal(again.page,0);assert.equal(again.items[0].kind,'overview');
 // Labels the reply carries: lower-case words or hyphenated, none of the names the engine would rewrite.
 const keys=keysOf(all.items);
 for(const k of keys)if(!/^\d+$/.test(k)&&!/^(JS|JSGC)_[A-Za-z_]+$/.test(k)&&!/^GC_[A-Za-z_]+$/.test(k))assert.match(k,/^[a-z0-9]+(-[a-z0-9]+)*$/,'label '+k);
 for(const bad of ['listeners','method','pos','property','size'])assert.ok(!keys.has(bad),bad);
});

test('it ends itself after six minutes and when the range is left; starting twice is harmless; nothing that plays is called',()=>{
 const f=fixture();f.send('start');
 assert.equal(f.send('start')['already-watching'],true);
 f.elapse(6*60*1000+200);
 assert.equal(f.state().active,false);assert.equal(f.state().why,'six minutes over');
 assert.equal(f.timers.size,0);assert.equal(f.LibAudio.loadSounds,f.loadSounds);
 const g=fixture();g.send('start');g.trap();g.elapse(150);
 g.leaveRange();g.elapse(200);
 assert.equal(g.state().why,'the range was left');assert.equal(g.timers.size,0);
 assert.equal(g.state().traps[0].reads.length,1,'later reads are not made once stopped');
 assert.deepEqual(f.forbidden.concat(g.forbidden),[]);
 const h=fixture();h.send('start');h.elapse(500);
 assert.equal(h.send('forget').forgotten,true);assert.equal(h.state(),undefined);assert.equal(h.timers.size,0);
});

test('only the placed overlap actor is a trap: the kit item and the targeting actor with SlowTrap in their names are only counted',()=>{
 const f=fixture();f.send('start');
 class BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C extends f.context.AActor{}
 class TA_AreaControl_Tertiary_Duality_SlowTrap_C extends f.context.AActor{}
 f.spawn(BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C,'BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C','ASpectreEquippableItem');
 f.spawn(BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C,'BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C','ASpectreEquippableItem');
 f.spawn(TA_AreaControl_Tertiary_Duality_SlowTrap_C,'TA_AreaControl_Tertiary_Duality_SlowTrap_C','AGameplayAbilityTargetActor');
 f.elapse(1100);
 const trap=f.trap();
 f.elapse(300);
 const st=f.state();
 assert.equal(st.traps.length,1);assert.equal(st.traps[0]['class-name'],'BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C');
 assert.deepEqual(plain(st['other-slowtrap-classes']),{BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C:2,TA_AreaControl_Tertiary_Duality_SlowTrap_C:1});
 assert.equal(st.counters['other-slowtrap-actors'],3);
 assert.deepEqual(plain(f.send('report').report['other-slowtrap-classes']),{BP_AreaControl_Tertiary_Duality_SlowTrap_Equipment_C:2,TA_AreaControl_Tertiary_Duality_SlowTrap_C:1});
 assert.ok(trap);f.send('stop');
});

test('no reflected name the probe compares or asks with stands in its text as a literal',()=>{
 const code=source.replace(/^\s*\/\/.*$/gm,'');
 for(const name of ['MedicShieldActor','JS_AreaControl_SlowTrap_Placeable','JS_SpectreOverlapActor','JS_MedicShieldActor','JSGC_Flashed','JSGC_HealOverTime','JSGC_PawnPostProcessCue','JSGC_PostProcessNotify_Actor','JS_SpectreGameplayCueNotify_Actor','AnimNotify_StimInjected','AnimNotify_InjectRemove'])
  assert.ok(!new RegExp("['\"`]"+name).test(code),name+' written as a literal');
 // ... and the names it builds are the right ones (the notify names as 17652 and 17688 pass them).
 const f=fixture();const asked=[];f.context.LibSpectre.GetNotifyTriggerTimeForMontage=(m,n)=>{asked.push(n);return 1;};
 f.send('start');f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.elapse(150);
 assert.deepEqual([...new Set(asked)],['AnimNotify_StimInjected','AnimNotify_InjectRemove']);
 f.send('stop');
});

test('stop in the middle of a montage window and of the 1 s / 5 s reads leaves no timer, no wrapper and no later read',()=>{
 const f=fixture();f.send('start');
 f.trap();f.cue(f.classes.GC_FlashBlend_C);f.barrier();
 f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');
 f.elapse(500);
 const st=f.state(),w=st.windows[0];
 assert.ok(w&&w.ended===null,'the window is open');
 assert.ok(f.timers.size>=5,'scan, frame and later reads pending');
 const stop=f.send('stop');
 assert.equal(stop.stopped.restored,4);
 assert.equal(f.timers.size,0);
 assert.equal(w.why,'stopped by the stage');
 const rows=w.rows.length,reads=st.traps[0].reads.length;
 f.trap();f.elapse(6000);
 assert.equal(w.rows.length,rows);assert.equal(st.traps[0].reads.length,reads);assert.equal(st.traps.length,1);
 assert.equal(f.LibAudio.loadSounds,f.loadSounds);assert.equal(f.LibAkAudio.SetRTPCValue,f.setRtpc);assert.equal(f.LibAkAudio.SetState,f.setStateOnProto);
 assert.equal(f.send('stop').stopped.already,true,'a second stop is harmless');
 // A new start after a stop installs again from zero.
 const again=f.send('start');assert.equal(again.started,true);assert.notEqual(f.state(),st);
 f.send('forget');assert.equal(f.timers.size,0);assert.equal(f.LibAudio.loadSounds,f.loadSounds);
});

test('a full watch at its limits (8 traps, 6 barriers, 40 cues, 3 windows changing every frame, 12 sponsor changes) fits in twelve pages',()=>{
 const f=fixture();f.send('start');
 for(let i=0;i<8;i++)f.trap();
 for(let i=0;i<6;i++)f.barrier();
 const names=['GC_FlashBlend_C','GC_Soldier_Adrenaline_HealOverTime_C','GC_Soldier_Adrenaline_Lifetime_C'];
 for(let i=0;i<40;i++)f.cue(f.classes[names[i%3]]);
 f.elapse(6000);
 const anim={GetCurrentActiveMontage:()=>f.montage1,Montage_GetPosition:()=>f.now()/1000,Montage_IsPlaying:()=>true};
 f.pawn.Mesh1P={GetAnimInstance:()=>anim};f.pawn.Mesh={GetAnimInstance:()=>anim};
 for(let i=0;i<3;i++){f.owned.add('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.elapse(8500);f.owned.delete('GameplayCue.Ability.Soldier.Adrenaline.Lifetime');f.machine.running=false;f.elapse(300);}
 for(let i=0;i<12;i++){f.ps.PlayerSponsor=f.sponsorOf('S'+i,1);f.elapse(3500);}
 f.send('stop');
 const all=pageAll(f);
 assert.equal(all.last.done,true);
 assert.ok(all.pages<=12,'pages: '+all.pages);
});
