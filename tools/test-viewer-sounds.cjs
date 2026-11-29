'use strict';
// Offline check of mod/candidate/viewer-sounds.js against a small stand-in for
// the game: which calls it serves (server call, a viewer of the local player's
// own bodies), that it plays them with the game's local function and the same
// options, that every other call reaches the original untouched, the words, and
// that dispose puts the original back. It cannot say whether the local function
// makes a sound in the game, or whether the server chose its viewer this way.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/viewer-sounds.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let netMode=options.netMode||0;
 const calls={original:[],local:[]},marks=[];
 const viewerOf=name=>({name,toString:()=>'['+name+']'});
 const firstViewer=viewerOf('viewer-first-body'),secondViewer=viewerOf('viewer-second-body'),dummyViewer=viewerOf('viewer-dummy');
 const firstPawn={GetVisionManagerViewerComponent:()=>firstViewer},secondPawn={GetVisionManagerViewerComponent:()=>secondViewer};
 const ps={AvatarStates:[{getPawn:()=>firstPawn},{getPawn:()=>secondPawn}],getAvatarPawn:()=>firstPawn};
 const pc={PlayerState:ps,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 class USpectreVisionManagerWorldSubsystem{}
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantRemoteSound_ToViewer=function(){calls.original.push(Array.from(arguments));return undefined;};
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantLocalSound=function(o){calls.local.push(o);if(options.throwLocal)throw Error('no sound engine');return {$:options.id===undefined?77:options.id};};
 const untouched=USpectreVisionManagerWorldSubsystem.prototype.PlayInstantRemoteSound_ToViewer;
 const context={GWorld:{},LocalRangeController:pc,JSON,String,Array,Object,Error,
  LibJavascript:{GetNetMode:()=>netMode},LibGameplay:{GetPlayerController:()=>options.otherController?{}:pc},
  USpectreVisionManagerWorldSubsystem,soundCapture:{mark:t=>{marks.push(t);return true;}}};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);};
 const manager=new USpectreVisionManagerWorldSubsystem();
 const options1={AkEvent_Path:'/Game/Audio/Events/S_Swap_Transfer.S_Swap_Transfer',SoundOptions:{SoundType:9}};
 return {context,calls,marks,send,manager,firstViewer,secondViewer,dummyViewer,options1,untouched,proto:USpectreVisionManagerWorldSubsystem.prototype,
  state:()=>context.localViewerSounds,setNetMode:v=>{netMode=v;}};
}

test('a server call for a viewer of the local player is played here with the game\'s local function and the same options',()=>{
 const f=fixture();
 assert.deepEqual(f.send(''),{installed:true,candidate:true,version:1});
 const vision={};
 const result=f.manager.PlayInstantRemoteSound_ToViewer(true,vision,f.secondViewer,f.options1);
 assert.deepEqual(plain(result),{$:77});
 assert.equal(f.calls.local.length,1);assert.equal(f.calls.local[0],f.options1);
 assert.equal(f.calls.original.length,0,'the empty original is not called for a served sound');
 f.manager.PlayInstantRemoteSound_ToViewer(true,vision,f.firstViewer,f.options1);
 const report=f.send('report');
 assert.deepEqual([report.calls,report.served,report.played,report.silent,report.errors.length],[2,2,2,0,0]);
 assert.deepEqual(report.recent[0],{event:'S_Swap_Transfer',id:77});
 assert.deepEqual(f.marks,['viewer sound S_Swap_Transfer','viewer sound S_Swap_Transfer']);
});
test('every other call reaches the original with its own arguments, and is counted by reason',()=>{
 const f=fixture();f.send('install');
 const vision={};
 f.manager.PlayInstantRemoteSound_ToViewer(false,vision,f.firstViewer,f.options1);
 f.manager.PlayInstantRemoteSound_ToViewer(true,vision,null,f.options1);
 f.manager.PlayInstantRemoteSound_ToViewer(true,vision,f.dummyViewer,f.options1);
 assert.equal(f.calls.local.length,0);
 assert.equal(f.calls.original.length,3);
 assert.deepEqual(f.calls.original[2],[true,vision,f.dummyViewer,f.options1]);
 const report=f.send('report');
 assert.deepEqual([report.calls,report.served,report['not-server'],report['no-viewer'],report['not-local']],[3,0,1,1,1]);
});
test('an id of 0 is counted as silent; a local function that throws falls back to the original and is recorded',()=>{
 const f=fixture({id:0});f.send('install');
 f.manager.PlayInstantRemoteSound_ToViewer(true,{},f.firstViewer,f.options1);
 assert.deepEqual([f.send('report').served,f.send('report').played,f.send('report').silent],[1,0,1]);
 const g=fixture({throwLocal:true});g.send('install');
 g.manager.PlayInstantRemoteSound_ToViewer(true,{},g.firstViewer,g.options1);
 assert.equal(g.calls.original.length,1);
 assert.equal(g.send('report').errors.length,1);
 assert.equal(g.send('report').served,0);
});
test('pause, resume and remove; installing twice is harmless; the original comes back',()=>{
 const f=fixture();f.send('install');
 const wrapper=f.proto.PlayInstantRemoteSound_ToViewer;
 assert.notEqual(wrapper,f.untouched);
 assert.deepEqual(f.send('install'),{installed:true,alreadyInstalled:true});
 assert.equal(f.proto.PlayInstantRemoteSound_ToViewer,wrapper);
 assert.deepEqual(f.send('pause'),{installed:true,enabled:false});
 f.manager.PlayInstantRemoteSound_ToViewer(true,{},f.firstViewer,f.options1);
 assert.deepEqual([f.calls.local.length,f.calls.original.length,f.send('report').paused],[0,1,1]);
 assert.deepEqual(f.send('resume'),{installed:true,enabled:true});
 f.manager.PlayInstantRemoteSound_ToViewer(true,{},f.firstViewer,f.options1);
 assert.equal(f.calls.local.length,1);
 assert.deepEqual(f.send('remove'),{removed:true});
 assert.equal(f.proto.PlayInstantRemoteSound_ToViewer,f.untouched);
 assert.equal(f.context.localViewerSounds,null);
 assert.deepEqual(f.send('report'),{installed:false});
 assert.deepEqual(f.send('remove'),{removed:false});
});
test('outside its range entry it serves nothing: another controller in front, or a net mode other than standalone',()=>{
 const f=fixture({otherController:true});f.send('install');
 f.manager.PlayInstantRemoteSound_ToViewer(true,{},f.firstViewer,f.options1);
 assert.deepEqual([f.calls.local.length,f.calls.original.length],[0,1]);
 const g=fixture();g.send('install');g.setNetMode(1);
 g.manager.PlayInstantRemoteSound_ToViewer(true,{},g.firstViewer,g.options1);
 assert.deepEqual([g.calls.local.length,g.calls.original.length],[0,1]);
});
test('refuses outside the standalone range and answers Aux without a world',()=>{
 assert.throws(()=>fixture({netMode:1}).send('install'),/standalone range/);
 assert.equal(fixture({noWorld:true}).send('install'),'Aux');
});
test('the script the range setup would load is the same code as the candidate, from the first code line on',()=>{
 const file=path.join(root,'mod/restore-local-viewer-sounds.js');
 if(!fs.existsSync(file))return;
 const adapter=fs.readFileSync(file,'utf8'),from=text=>text.slice(text.indexOf('(function(){'));
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter));
});
