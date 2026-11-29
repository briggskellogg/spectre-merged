'use strict';
// Offline check of mod/candidate/operation-sounds-wide.js against a small stand-in for the game, with the range
// setup's own step (mod/candidate/operation-sounds.js, the same code) installed below it as in the range: which
// questions it answers yes, that every other question keeps the answer from below, what the game's own operation
// then does (internal_playSound restated from shipping-bundle.js 73671-73699), the words, and both orders of
// removal. It cannot say what the real test answers in the game.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const wide=fs.readFileSync(path.join(root,'mod/candidate/operation-sounds-wide.js'),'utf8');
const narrow=fs.readFileSync(path.join(root,'mod/candidate/operation-sounds.js'),'utf8');
const viewerSource=fs.readFileSync(path.join(root,'mod/candidate/viewer-sounds.js'),'utf8');

function fixture(options={}){
 let netMode=options.netMode||0,controllerIsOurs=true;
 const played={local:[],remote:[],world:[]},marks=[];
 const viewer={name:'viewer-first-body'},otherViewer={name:'viewer-dummy'};
 const named=(text,more)=>Object.assign({toString:()=>text,GetComponentByClass:()=>({name:'viewable'}),K2_GetActorLocation:()=>({X:1}),K2_GetActorRotation:()=>({Yaw:2})},more||{});
 const firstPawn=named('[BP_Spectre_Pawn_FT_C_2147479144 - <<ASpectrePlayerPawn>>]',{GetVisionManagerViewerComponent:()=>viewer});
 const dummyPawn=named('[BP_Spectre_Bot_ShootingRange_Dummy_C_2147478737 - <<ASpectrePlayerPawn>>]',{GetVisionManagerViewerComponent:()=>otherViewer});
 const trap=named('[BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C_2147470001 - <<ASpectreOverlapActor>>]');
 const ps={AvatarStates:[{getPawn:()=>firstPawn}],getAvatarPawn:()=>firstPawn};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 class USpectreVisionManagerWorldSubsystem{}
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantRemoteSound_ToViewer=function(){played.remote.push(Array.from(arguments));};
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantLocalSound=function(o){played.local.push(o);return {$:5};};
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantSound=function(){played.world.push(Array.from(arguments));return {$:6};};
 const manager=new USpectreVisionManagerWorldSubsystem();
 // What the engine's own test answers: yes only for objects marked as the server's.
 const UJavascriptLibrary={Object_IsServer:o=>!!(o&&o.serverSide),GetNetMode:()=>netMode,GetName:e=>e&&e.name};
 const engine=UJavascriptLibrary.Object_IsServer;
 const context={GWorld:{},LocalRangeController:pc,JSON,String,Array,Object,Error,RegExp,
  UJavascriptLibrary,LibJavascript:UJavascriptLibrary,LibGameplay:{GetPlayerController:()=>controllerIsOurs?pc:{}},
  USpectreVisionManagerWorldSubsystem};
 if(options.capture)context.soundCapture={mark:t=>marks.push(t)};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const send=(word,text)=>{context.scriptStageWord=word;const reply=vm.runInContext(text||wide,context);return reply==='Aux'?reply:JSON.parse(reply);};
 // An InstantPlaySoundOperation as the bundle defines it; internal_playSound restated from 73671-73699.
 const operation=(owner,extra)=>Object.assign({
  bIs2D:false,bIsTeamOnly:false,bIsLocalOnly:false,PlayType:1,AkAudioEvent:{name:'S_Trap_PlaceonGround',path:'/Game/S_Trap_PlaceonGround.S_Trap_PlaceonGround'},SoundEmitter:owner,
  StateMachine:{OwnerPawn:null,OwnerActor:owner},
  toString:()=>'[InstantPlaySoundOperation_77 - <<InstantPlaySoundOperation>>]',
  playSound(){this.internal_playSound();},
  internal_playSound(){
   if(context.LibJavascript.Object_IsServer(this)&&this.SoundEmitter){
    const visionComponent=this.SoundEmitter.GetComponentByClass();
    const instantPlayOptions={AkEvent_Path:this.AkAudioEvent.path,SoundOptions:{SoundType:this.bIs2D?(this.bIsTeamOnly?10:9):8}};
    if(this.bIsLocalOnly){
     const viewerComponent=this.StateMachine.OwnerActor&&this.StateMachine.OwnerActor.GetVisionManagerViewerComponent?this.StateMachine.OwnerActor.GetVisionManagerViewerComponent():null;
     manager.PlayInstantRemoteSound_ToViewer(true,visionComponent,viewerComponent,instantPlayOptions);
    }else manager.PlayInstantSound(true,visionComponent,instantPlayOptions,null);
   }
  }},extra||{});
 return {context,send,played,marks,manager,firstPawn,dummyPawn,trap,operation,engine,library:UJavascriptLibrary,
  setNetMode:v=>{netMode=v;},loseController:()=>{controllerIsOurs=false;}};
}
// The range as it is: the setup's step first, then this candidate on top.
function ranged(options){const f=fixture(options);assert.equal(f.send('',narrow).installed,true);assert.deepEqual(f.send('install-oneshots'),{installed:true,candidate:true,version:1,'own-function':true,'loops-too':false});return f;}
// A PlayLoopSoundOperation as the bundle defines it (74655-74720): shouldSimulate and the start of the loop restated.
function loopOperation(f,owner,name,extra){const started=[];return Object.assign({LoopSoundId:name,bShouldFollowEmitter:true,SoundEmitter:owner,CurrentPlayingId:0,started,
  StateMachine:{OwnerPawn:null,OwnerActor:owner},toString:()=>'['+name+' - PlayLoopSoundOperation <<USpectreStateOperation>>]',
  shouldSimulate(){if(!this.SoundEmitter)return false;if(f.context.LibJavascript.Object_IsServer(this))return true;return this.SoundEmitter.GetRemoteRole()===2;},
  internal_playSound(){if(this.SoundEmitter&&this.shouldSimulate()){this.CurrentPlayingId=7;started.push(this.LoopSoundId);}},
  onFixedTick(){return !!(this.bShouldFollowEmitter&&this.CurrentPlayingId&&this.shouldSimulate());}},extra||{});}

test('an operation of an actor that is not one of the player\'s bodies is answered yes here, and counted with its sound and owner',()=>{
 const f=ranged({capture:true});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),true);
 const report=f.send('report');
 assert.deepEqual([report.calls,report['yes-below'],report.served,report['other-object'],report['no-owner'],report.errors.length],[1,0,1,0,0,0]);
 assert.deepEqual(report.recent[0],{sound:'S_Trap_PlaceonGround','local-only':false,owner:'[BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C - <<ASpectreOverlapActor>>]'});
 assert.deepEqual(f.marks,['wide sound S_Trap_PlaceonGround']);
 assert.deepEqual([report['served-world'],report['served-viewer'],report.sounds],[1,0,['S_Trap_PlaceonGround']]);
 // The step below saw the same question and refused it, as it did in run trap2.
 const below=f.send('report',narrow);
 assert.deepEqual([below.calls,below.served,below['not-local']],[1,0,1]);
});
test('an operation of the player\'s own body is answered by the step below, not here',()=>{
 const f=ranged();
 assert.equal(f.library.Object_IsServer(f.operation(f.firstPawn,{StateMachine:{OwnerPawn:f.firstPawn,OwnerActor:f.firstPawn}})),true);
 const report=f.send('report');
 assert.deepEqual([report.calls,report['yes-below'],report.served],[1,1,0]);
});
test('every other question keeps the answer from below, and who asked is listed once per kind',()=>{
 const f=ranged();
 const loop=n=>({StateMachine:{OwnerActor:f.trap},toString:()=>'[PlayLoopSoundOperation_'+n+' - <<PlayLoopSoundOperation>>]'});
 assert.equal(f.library.Object_IsServer(loop(4)),false,'another kind of operation');
 assert.equal(f.library.Object_IsServer(loop(5)),false);
 assert.equal(f.library.Object_IsServer(null),false);
 assert.equal(f.library.Object_IsServer(f.operation(f.trap,{serverSide:true})),true,'what the engine calls server stays server');
 assert.equal(f.library.Object_IsServer(f.operation(null,{StateMachine:null})),false,'an operation without a state machine');
 assert.equal(f.library.Object_IsServer(f.operation(null,{StateMachine:{OwnerPawn:null,OwnerActor:null}})),false,'an operation whose machine has no owner');
 const report=f.send('report');
 assert.deepEqual([report.calls,report['yes-below'],report.served,report['other-object'],report['no-owner']],[6,1,0,3,2]);
 assert.deepEqual(report['other-kinds'],['[PlayLoopSoundOperation - <<PlayLoopSoundOperation>>]']);
});
test('the game\'s own operation then asks the vision manager: a sound for everyone once, a private one for its own viewer only',()=>{
 const f=ranged();
 assert.equal(f.send('',viewerSource).installed,true);
 f.operation(f.trap).internal_playSound();
 assert.equal(f.played.world.length,1);assert.equal(f.played.world[0][2].AkEvent_Path,'/Game/S_Trap_PlaceonGround.S_Trap_PlaceonGround');
 // A private sound of the dummy: asked for, and not played here, because its viewer is not one of the player's bodies.
 f.operation(f.dummyPawn,{bIsLocalOnly:true,bIs2D:true}).internal_playSound();
 assert.equal(f.played.local.length,0);assert.equal(f.played.remote.length,1);
 const wideReport=f.send('report');
 assert.deepEqual([wideReport.served,wideReport['served-world'],wideReport['served-viewer'],wideReport.sounds.length],[2,1,1,1]);
 const viewerReport=f.send('report',viewerSource);
 assert.deepEqual([viewerReport.calls,viewerReport.served,viewerReport['not-local']],[1,0,1]);
});
test('without this candidate the trap\'s operation plays nothing (the fault as measured)',()=>{
 const f=fixture();f.send('',narrow);
 f.operation(f.trap).internal_playSound();
 assert.equal(f.played.world.length,0);
});
test('pause, resume, a second install and an unknown word',()=>{
 const f=ranged();
 assert.deepEqual(f.send('install-oneshots'),{installed:true,alreadyInstalled:true});
 assert.deepEqual(f.send('pause'),{installed:true,enabled:false});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),false);
 assert.deepEqual(f.send('resume'),{installed:true,enabled:true});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),true);
 const report=f.send('report');assert.deepEqual([report.paused,report.served],[1,1]);
 assert.deepEqual(f.send('bogus'),{installed:false,reason:'unknown word'});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),true,'an unknown word changes nothing');
});
test('removal puts back what was below, in either order with the step below',()=>{
 let f=ranged();const stepWrapper=f.context.localOperationSounds;
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),false,'the step below alone refuses again');
 assert.equal(f.send('report').installed,false);
 f.send('remove',narrow);
 assert.equal(f.library.Object_IsServer,f.engine,'the engine\'s own function is back');
 assert.ok(stepWrapper);
 // The other order, as the range's leave handler does it: the step below first, while this one is still on top.
 f=ranged();
 f.context.localOperationSounds.dispose();f.context.localOperationSounds=null;
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),true,'still served while installed');
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),false,'only the engine\'s answer is left');
 assert.equal(f.library.Object_IsServer(f.operation(f.trap,{serverSide:true})),true);
});
test('outside the standalone range it answers nothing itself',()=>{
 const f=ranged();
 f.setNetMode(1);assert.equal(f.library.Object_IsServer(f.operation(f.trap)),false);
 f.setNetMode(0);f.loseController();assert.equal(f.library.Object_IsServer(f.operation(f.trap)),false);
 assert.equal(fixture({noWorld:true}).send(''),'Aux');
 const g=fixture({netMode:1});assert.throws(()=>g.send(''),/Original standalone range required/);
});
test('the text keeps to the rules for names in script sent to the engine',()=>{
 const code=wide.slice(wide.indexOf('(function(){'));
 for(const banned of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b'+banned+'\\b').test(code),banned);
 // Result labels are lower-case or hyphenated, except the key the precedents share.
 const labels=Array.from(code.matchAll(/'([A-Za-z][A-Za-z-]*)'\s*[:\]]|\b([A-Za-z]+):/g)).map(m=>m[1]||m[2]).filter(k=>/[A-Z]/.test(k));
 assert.deepEqual(Array.from(new Set(labels)).sort(),['alreadyInstalled']);
});
test('looping sounds are answered by a plain install and not by the one-shot word, once counted per operation however often it asks',()=>{
 const body=f=>Object.assign(f.trap,{GetRemoteRole:()=>1});
 // With the one-shot word: the loop asks, gets no, does not start (the fault as measured in run wide1).
 let f=ranged();let loop=loopOperation(f,body(f),'RevealingLoop');
 loop.internal_playSound();
 assert.deepEqual([loop.started.length,loop.CurrentPlayingId],[0,0]);
 let report=f.send('report');
 assert.deepEqual([report['served-loop'],report['loop-questions'],report['other-object'],report['loops-too']],[0,0,1,false]);
 // With it: the same operation starts its loop, and its questions on later fixed ticks do not count it again.
 f=fixture({capture:true});f.send('',narrow);
 assert.deepEqual(f.send(''),{installed:true,candidate:true,version:1,'own-function':true,'loops-too':true});
 assert.deepEqual(f.send('install'),{installed:true,alreadyInstalled:true});
 loop=loopOperation(f,body(f),'RevealingLoop');
 loop.internal_playSound();
 assert.deepEqual(loop.started,['RevealingLoop']);
 for(let i=0;i<50;i++)assert.equal(loop.onFixedTick(),true);
 const second=loopOperation(f,body(f),'ChargingUpAudio');second.internal_playSound();
 report=f.send('report');
 assert.deepEqual([report['served-loop'],report['loop-questions'],report.loops,report['other-object'],report.served],[2,52,['RevealingLoop','ChargingUpAudio'],0,0]);
 assert.deepEqual(f.marks,['wide loop RevealingLoop','wide loop ChargingUpAudio']);
 // One-shot sounds are still served with this word, a loop without an owner is not, and pause holds for loops too.
 assert.equal(f.library.Object_IsServer(f.operation(f.trap)),true);
 const orphan=loopOperation(f,body(f),'LoopingAudio',{StateMachine:{OwnerPawn:null,OwnerActor:null}});
 assert.equal(f.library.Object_IsServer(orphan),false);
 f.send('pause');assert.equal(f.library.Object_IsServer(loopOperation(f,body(f),'LoopingAudio')),false);f.send('resume');
 report=f.send('report');
 assert.deepEqual([report.served,report['no-owner'],report.paused,report['served-loop']],[1,1,1,2]);
 // The one-shot word after a plain install is a new install without loops.
 assert.deepEqual(f.send('install-oneshots'),{installed:true,candidate:true,version:1,'own-function':true,'loops-too':false});
 assert.equal(f.library.Object_IsServer(loopOperation(f,body(f),'LoopingAudio')),false);
});
test('the range setup\'s file is this candidate\'s code from the first code line on',()=>{
 const setupFile=path.join(root,'mod/restore-local-all-operation-sounds.js');
 assert.ok(fs.existsSync(setupFile),'mod/restore-local-all-operation-sounds.js');
 const step=fs.readFileSync(setupFile,'utf8');
 assert.equal(step.slice(step.indexOf('(function(){')),wide.slice(wide.indexOf('(function(){')));
 assert.ok(!/^\/\/ CANDIDATE/m.test(step));
});
