'use strict';
// Offline check of mod/probe/sound-names.js against a stand-in for the vision manager: every call goes through
// unchanged, the tables name what was asked and what came back, and stop puts back what was in place.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'..','mod/probe/sound-names.js'),'utf8');

function fixture(){
 const seen=[];
 class USpectreVisionManagerWorldSubsystem{}
 // What is in place before the probe: the range setup's wrappers in the game, plain functions here.
 USpectreVisionManagerWorldSubsystem.prototype.PlayInstantSound=function(server,component,options){seen.push(['instant',options.AkEvent_Path]);return {$:options.id};};
 USpectreVisionManagerWorldSubsystem.prototype.StartLoopingSound=function(server,component,options){seen.push(['loop',options.SoundName]);return options.plain?options.id:{$:options.id};};
 const inPlace={instant:USpectreVisionManagerWorldSubsystem.prototype.PlayInstantSound,loop:USpectreVisionManagerWorldSubsystem.prototype.StartLoopingSound};
 const context={GWorld:{},JSON,String,Array,Object,Error,USpectreVisionManagerWorldSubsystem};
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const reply=vm.runInContext(source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 return {send,seen,manager:new USpectreVisionManagerWorldSubsystem(),holder:USpectreVisionManagerWorldSubsystem.prototype,inPlace,context};
}

test('calls go through unchanged and are named with what came back',()=>{
 const f=fixture();
 assert.deepEqual(f.send(''),{started:true,wrapped:['PlayInstantSound','StartLoopingSound'],errors:[]});
 assert.deepEqual(f.manager.PlayInstantSound(true,{},{AkEvent_Path:'/Game/A/S_One.S_One',id:7},null),{$:7});
 assert.deepEqual(f.manager.PlayInstantSound(true,{},{AkEvent_Path:'/Game/A/S_One.S_One',id:0},null),{$:0});
 assert.deepEqual(f.manager.PlayInstantSound(true,{},{AkEvent_Path:'/Game/B/S_Two.S_Two',id:9},null),{$:9});
 assert.deepEqual(f.manager.StartLoopingSound(true,{},{SoundName:'Recon_Reveal',id:0},null,false),{$:0});
 assert.equal(f.manager.StartLoopingSound(true,{},{SoundName:'Remnant_Forcefield',id:5,plain:true},null,false),5);
 assert.deepEqual(f.manager.StartLoopingSound(true,{},{SoundName:'',id:0},null,false),{$:0});
 assert.equal(f.seen.length,6);
 const report=f.send('collect');
 assert.deepEqual(report.instant,[['S_One',2,1,1,0],['S_Two',1,1,0,0]]);
 assert.deepEqual(report.loops,[['(empty)',1,0,1,0],['Recon_Reveal',1,0,1,0],['Remnant_Forcefield',1,1,0,0]]);
 assert.deepEqual([report['instant-kinds'],report['loop-kinds'],report['instant-silent'],report['loop-silent'],report.errors],[2,3,['S_One'],['(empty)','Recon_Reveal'],[]]);
});
test('a second start changes nothing; stop reports and puts back what was in place',()=>{
 const f=fixture();f.send('start');
 const wrapped=f.holder.PlayInstantSound;
 assert.notEqual(wrapped,f.inPlace.instant);
 assert.deepEqual(f.send('start'),{started:true,already:true});
 assert.equal(f.holder.PlayInstantSound,wrapped);
 f.manager.PlayInstantSound(true,{},{AkEvent_Path:'X.S_Three',id:1},null);
 const report=f.send('stop');
 assert.deepEqual(report.instant,[['S_Three',1,1,0,0]]);
 assert.equal(f.holder.PlayInstantSound,f.inPlace.instant);assert.equal(f.holder.StartLoopingSound,f.inPlace.loop);
 assert.deepEqual(f.send('collect'),{started:false});
 assert.deepEqual(f.send('bogus'),{started:false,reason:'unknown word'});
});
test('an odd argument is counted as unnamed and never stops the call; the text keeps to the rules for names',()=>{
 const f=fixture();f.send('start');
 f.holder.PlayInstantSound; // the wrapper
 assert.throws(()=>f.manager.PlayInstantSound(true,{},null,null),TypeError,'the function below throws as it would without the probe');
 const code=source.slice(source.indexOf('(function(){'));
 for(const banned of ['listeners','method','pos','property','size'])assert.ok(!new RegExp('\\b'+banned+'\\b').test(code),banned);
 const g=fixture();delete g.context.GWorld;assert.equal(g.send('start'),'Aux');
});
