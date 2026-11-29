'use strict';
// Offline check of mod/candidate/operation-sounds.js against a small stand-in
// for the game: for which question it answers true (an instant-sound operation
// of one of the local player's own bodies that the original calls "not
// server"), that every other question keeps the original's answer, the words,
// and that dispose puts the original back. It also runs the game's own
// internal_playSound logic (restated from shipping-bundle.js 73671-73699) on top
// of this candidate and mod/candidate/viewer-sounds.js together, to show the
// chain end to end. It cannot say what the real test answers in the game.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/operation-sounds.js'),'utf8');
const viewerSource=fs.readFileSync(path.join(root,'mod/candidate/viewer-sounds.js'),'utf8');

function fixture(options={}){
 let netMode=options.netMode||0;
 const played={local:[],remote:[],world:[]};
 const viewer={name:'viewer-first-body'},otherViewer={name:'viewer-dummy'};
 const firstPawn={name:'first',GetVisionManagerViewerComponent:()=>viewer,GetComponentByClass:()=>({name:'viewable'}),K2_GetActorLocation:()=>({X:1}),K2_GetActorRotation:()=>({Yaw:2})};
 const dummyPawn={name:'dummy',GetVisionManagerViewerComponent:()=>otherViewer,GetComponentByClass:()=>({name:'viewable'}),K2_GetActorLocation:()=>({X:9}),K2_GetActorRotation:()=>({Yaw:0})};
 const ps={AvatarStates:[{getPawn:()=>firstPawn}],getAvatarPawn:()=>firstPawn};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 class USpectreVisionManagerWorldSubsystem{}
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantRemoteSound_ToViewer=function(){played.remote.push(Array.from(arguments));};
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantLocalSound=function(o){played.local.push(o);return {$:5};};
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantSound=function(){played.world.push(Array.from(arguments));return {$:6};};
 const manager=new USpectreVisionManagerWorldSubsystem();
 // What the engine's own test answers: true only for objects marked as the server's.
 const UJavascriptLibrary={Object_IsServer:o=>!!(o&&o.serverSide),GetNetMode:()=>netMode,GetName:e=>e&&e.name};
 const untouched=UJavascriptLibrary.Object_IsServer;
 const context={GWorld:{},LocalRangeController:pc,JSON,String,Array,Object,Error,
  UJavascriptLibrary,LibJavascript:UJavascriptLibrary,LibGameplay:{GetPlayerController:()=>options.otherController?{}:pc},
  USpectreVisionManagerWorldSubsystem};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const send=(word,text)=>{context.scriptStageWord=word;const reply=vm.runInContext(text||source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 // An InstantPlaySoundOperation as the bundle defines it; internal_playSound restated from 73671-73699.
 const operation=(owner,extra)=>Object.assign({
  bIs2D:true,bIsTeamOnly:false,bIsLocalOnly:true,PlayType:1,AkAudioEvent:{name:'S_Swap_Transfer',path:'/Game/S_Swap_Transfer.S_Swap_Transfer'},SoundEmitter:owner,
  StateMachine:{OwnerPawn:owner,OwnerActor:owner},
  playSound(){this.internal_playSound();},
  internal_playSound(){
   if(context.LibJavascript.Object_IsServer(this)&&this.SoundEmitter){
    const visionComponent=this.SoundEmitter.GetComponentByClass();
    const instantPlayOptions={AkEvent_Path:this.AkAudioEvent.path,SoundOptions:{SoundType:this.bIs2D?(this.bIsTeamOnly?10:9):8}};
    if(this.bIsLocalOnly){
     const viewerComponent=this.StateMachine.OwnerActor?this.StateMachine.OwnerActor.GetVisionManagerViewerComponent():null;
     manager.PlayInstantRemoteSound_ToViewer(true,visionComponent,viewerComponent,instantPlayOptions);
    }else manager.PlayInstantSound(true,visionComponent,instantPlayOptions,null);
   }
  }},extra||{});
 return {context,send,played,manager,firstPawn,dummyPawn,operation,untouched,library:UJavascriptLibrary,setNetMode:v=>{netMode=v;}};
}

test('an instant-sound operation of the player\'s own body is answered true, and counted with its sound',()=>{
 const f=fixture();
 assert.deepEqual(f.send(''),{installed:true,candidate:true,version:1,'own-function':true});
 const op=f.operation(f.firstPawn);
 assert.equal(f.library.Object_IsServer(op),true);
 const report=f.send('report');
 assert.deepEqual([report.calls,report.served,report['already-server'],report['other-object'],report['not-local'],report.errors.length],[1,1,0,0,0,0]);
 assert.deepEqual(report.recent[0],{sound:'S_Swap_Transfer','local-only':true,emitter:true});
});
test('every other question keeps the original\'s answer',()=>{
 const f=fixture();f.send('install');
 assert.equal(f.library.Object_IsServer(f.operation(f.dummyPawn)),false,'an operation of another owner');
 assert.equal(f.library.Object_IsServer({StateMachine:{OwnerPawn:f.firstPawn}}),false,'another kind of object of the same owner');
 assert.equal(f.library.Object_IsServer(null),false);
 assert.equal(f.library.Object_IsServer(f.operation(f.dummyPawn,{serverSide:true})),true,'what the original calls server stays server');
 assert.equal(f.library.Object_IsServer(f.operation(null,{StateMachine:null})),false,'an operation without a state machine');
 const report=f.send('report');
 assert.deepEqual([report.calls,report.served,report['already-server'],report['other-object'],report['not-local']],[5,0,1,2,2]);
});
test('with the viewer-sounds candidate, the game\'s own operation plays the swap sound through the client\'s local function',()=>{
 const f=fixture();
 f.send('install');f.send('install',viewerSource);
 const op=f.operation(f.firstPawn);
 op.playSound();
 assert.equal(f.played.local.length,1,'played once, locally');
 assert.equal(f.played.local[0].AkEvent_Path,'/Game/S_Swap_Transfer.S_Swap_Transfer');
 assert.equal(f.played.local[0].SoundOptions.SoundType,9);
 assert.equal(f.played.remote.length,0);
 // A world sound of the same owner goes to the vision manager as the server call the world-sounds step expects.
 f.operation(f.firstPawn,{bIsLocalOnly:false,bIs2D:false}).playSound();
 assert.equal(f.played.world.length,1);assert.equal(f.played.world[0][0],true);
 // The dummy's operation still does nothing.
 f.operation(f.dummyPawn).playSound();
 assert.deepEqual([f.played.local.length,f.played.remote.length,f.played.world.length],[1,0,1]);
});
test('without this candidate the same operation is silent (the fault as measured)',()=>{
 const f=fixture();
 f.send('install',viewerSource);
 f.operation(f.firstPawn).playSound();
 assert.deepEqual([f.played.local.length,f.played.remote.length],[0,0]);
});
test('pause, resume and remove; installing twice is harmless; the original comes back',()=>{
 const f=fixture();f.send('install');
 const wrapper=f.library.Object_IsServer;
 assert.notEqual(wrapper,f.untouched);
 assert.deepEqual(f.send('install'),{installed:true,alreadyInstalled:true});
 assert.deepEqual(f.send('pause'),{installed:true,enabled:false});
 assert.equal(f.library.Object_IsServer(f.operation(f.firstPawn)),false);
 assert.equal(f.send('report').paused,1);
 assert.deepEqual(f.send('resume'),{installed:true,enabled:true});
 assert.equal(f.library.Object_IsServer(f.operation(f.firstPawn)),true);
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(f.library.Object_IsServer,f.untouched);
 assert.equal(f.context.localOperationSounds,null);
 assert.deepEqual(f.send('report'),{installed:false});
});
test('outside its range entry it answers as the original does; refuses to install outside the standalone range; Aux without a world',()=>{
 const f=fixture({otherController:true});f.send('install');
 assert.equal(f.library.Object_IsServer(f.operation(f.firstPawn)),false);
 const g=fixture();g.send('install');g.setNetMode(1);
 assert.equal(g.library.Object_IsServer(g.operation(g.firstPawn)),false);
 assert.throws(()=>fixture({netMode:1}).send('install'),/standalone range/);
 assert.equal(fixture({noWorld:true}).send('install'),'Aux');
});
test('the script the range setup would load is the same code as the candidate, from the first code line on',()=>{
 const file=path.join(root,'mod/restore-local-operation-sounds.js');
 if(!fs.existsSync(file))return;
 const adapter=fs.readFileSync(file,'utf8'),from=text=>text.slice(text.indexOf('(function(){'));
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter));
});
