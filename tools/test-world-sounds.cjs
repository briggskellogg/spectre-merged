'use strict';
// Offline check of mod/candidate/world-sounds.js against a small stand-in for
// the game's vision manager: the first argument is changed from true to false
// and nothing else, a missing RPC component is supplied, calls a client would
// make are left alone, pause and resume, the counters, and that dispose puts
// every function back. It cannot say whether the game's client branch then
// plays the sound: that is for a run in the game and for the player's ears.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/world-sounds.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let netMode=options.netMode||0;
 const calls=[];
 const rpc={toString:()=>'[VisionManagerRPCComponent_1]'};
 const pc={VisionManagerRPCComponent:options.noRpc?null:rpc,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 // Like the six natives: a playing id only on the client branch, with a viewable (where one is taken) and an RPC component.
 const native=(name,rpcAt,viewableAt)=>function(){
  const a=Array.prototype.slice.call(arguments);calls.push({name,self:this,args:a});
  const client=a[0]===false&&(viewableAt<0||!!a[viewableAt])&&!!a[rpcAt];
  return {$:client?4242:0};
 };
 function USpectreVisionManagerWorldSubsystem(){}
 const proto=USpectreVisionManagerWorldSubsystem.prototype;
 const defs=[['PlaySound',3,1],['PlayInstantSound',3,1],['StartLoopingSound',3,1],['UpdateLoopingSound',3,1],['StopLoopingSound',2,-1],['StopOneShotSound',2,-1]];
 const originals={};
 for(const [name,rpcAt,viewableAt] of defs){
  if(options.without===name)continue;
  originals[name]=native(name,rpcAt,viewableAt);
  Object.defineProperty(proto,name,{value:originals[name],writable:true,configurable:true,enumerable:true});
 }
 const subsystem=new USpectreVisionManagerWorldSubsystem();
 const context={GWorld:{},LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>netMode},LibGameplay:{GetPlayerController:()=>pc},
  LibScript:{GetLocalPlayerControllerIfExists:()=>options.noLocalController?null:pc},
  USpectreVisionManagerWorldSubsystem};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 return {context,calls,rpc,pc,proto,originals,subsystem,
  setNetMode:value=>{netMode=value;},
  install:()=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);},
  state:()=>context.localWorldSounds,report:()=>plain(context.localWorldSounds.report())};
}

test('a call the standalone game makes as "server" is made as a client; everything else is passed on as it was',()=>{
 const f=fixture();
 assert.deepEqual(f.install(),{installed:true,candidate:true,version:1,wrapped:['play','instant','loop-start','loop-update','loop-stop','one-shot-stop'],missing:[]});
 const viewable={},options={name:'explosion'};
 const result=f.subsystem.PlaySound(true,viewable,options,f.rpc,false);
 assert.equal(result.$,4242,'the client branch gives a playing id');
 const seen=f.calls[0];
 assert.equal(seen.self,f.subsystem);
 assert.deepEqual([seen.args[0],seen.args[1]===viewable,seen.args[2]===options,seen.args[3]===f.rpc,seen.args[4],seen.args.length],[false,true,true,true,false,5]);
 assert.equal(f.subsystem.StopLoopingSound(true,options,f.rpc).$,4242);
 assert.deepEqual(f.report().counts.play,{calls:1,changed:1,'rpc-supplied':0,played:1,silent:0});
});
test('a missing RPC component is supplied from the local controller, at the right place for each function',()=>{
 const f=fixture();f.install();
 const viewable={},options={};
 assert.equal(f.subsystem.PlayInstantSound(true,viewable,options,null).$,4242);
 assert.equal(f.calls[0].args[3],f.rpc);
 assert.equal(f.subsystem.StopOneShotSound(true,options,null).$,4242);
 assert.equal(f.calls[1].args[2],f.rpc);
 assert.equal(f.calls[1].args[1],options,'the options stay where they were');
 const counts=f.report().counts;
 assert.deepEqual([counts.instant['rpc-supplied'],counts['one-shot-stop']['rpc-supplied']],[1,1]);
 const g=fixture({noRpc:true});g.install();
 assert.equal(g.subsystem.PlaySound(true,{}, {},null,false).$,0,'no component anywhere: the native test still refuses, nothing is invented');
 assert.deepEqual([g.report().counts.play.changed,g.report().counts.play['rpc-supplied'],g.report().counts.play.silent],[1,0,1]);
});
test('a call made as a client already, and a call without a viewable, are not touched',()=>{
 const f=fixture();f.install();
 const args=[false,{}, {},f.rpc,true];
 f.subsystem.PlaySound(...args);
 assert.deepEqual(f.calls[0].args,args);
 assert.equal(f.report().counts.play.changed,0);
 assert.equal(f.subsystem.PlaySound(true,null,{},f.rpc,false).$,0,'the game\'s own test for a viewable still decides');
});
test('pause shows the game as it is, resume switches the change back on; another net mode leaves calls alone',()=>{
 const f=fixture();f.install();
 f.state().pause();
 assert.equal(f.subsystem.PlaySound(true,{}, {},f.rpc,false).$,0);
 assert.equal(f.calls[0].args[0],true);
 f.state().resume();
 assert.equal(f.subsystem.PlaySound(true,{}, {},f.rpc,false).$,4242);
 f.setNetMode(3);
 assert.equal(f.subsystem.PlaySound(true,{}, {},f.rpc,false).$,0);
 const counts=f.report().counts.play;
 assert.deepEqual([counts.calls,counts.changed,counts.played,counts.silent],[3,1,1,2]);
 assert.equal(f.report().enabled,true);
});
test('dispose puts every function back exactly; a second install replaces the first',()=>{
 const f=fixture();f.install();
 assert.deepEqual(f.install(),{installed:true,alreadyInstalled:true});
 f.state().dispose();
 for(const name of Object.keys(f.originals)){
  const d=Object.getOwnPropertyDescriptor(f.proto,name);
  assert.equal(d.value,f.originals[name],name+' is the original again');
  assert.equal(d.enumerable,true);
 }
 assert.equal(f.subsystem.PlaySound(true,{}, {},f.rpc,false).$,0);
 assert.equal(f.install().installed,true,'it can be installed again after a dispose');
});
test('a function the class does not have is reported and the rest still works; refusals',()=>{
 const f=fixture({without:'UpdateLoopingSound'});
 const reply=f.install();
 assert.deepEqual(reply.missing,['loop-update']);assert.equal(reply.wrapped.length,5);
 assert.throws(()=>fixture({netMode:1}).install(),/standalone range/);
 assert.equal(fixture({noWorld:true}).install(),'Aux');
});
test('the script the range setup would load is the same code as the candidate, from the first code line on',()=>{
 const file=path.join(root,'mod/restore-local-world-sounds.js');
 if(!fs.existsSync(file))return;
 const adapter=fs.readFileSync(file,'utf8'),from=text=>text.slice(text.indexOf('(function(){'));
 assert.equal(from(adapter),from(source));
 assert.ok(!/^\/\/ CANDIDATE/m.test(adapter));
});
