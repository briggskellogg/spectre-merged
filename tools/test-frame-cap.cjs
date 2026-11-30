'use strict';
// Offline check of mod/probe/frame-cap.js: one console command with the cap asked for, nothing else, and nothing
// at all for a word it does not know.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'..','mod/probe/frame-cap.js'),'utf8');

function fixture(options={}){
 const o=Object.assign({library:true,throws:false},options);
 const sent=[];
 const controller={name:'controller'};
 const context={GWorld:{name:'world'},JSON,String,Number,Error,
  LibGameplay:{GetPlayerController:(world,index)=>{sent.push(['controller',world.name,index]);return controller;}}};
 if(o.library)context.UKismetSystemLibrary={ExecuteConsoleCommand:(world,command,who)=>{if(o.throws)throw Error('refused');sent.push(['command',world.name,command,who===controller]);}};
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const reply=vm.runInContext(source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 return {send,sent,context};
}

test('the auxiliary context answers Aux and keeps its word',()=>{
 const context={JSON,String,Number,Error};context.global=context;vm.createContext(context);
 context.scriptStageWord='cap-120';
 assert.equal(vm.runInContext(source,context),'Aux');
 assert.equal(context.scriptStageWord,'cap-120');
});

test('cap-120 sends exactly one command, t.MaxFPS 120, to the first player controller',()=>{
 const f=fixture();
 assert.deepEqual(f.send('cap-120'),{'was-set':true,'asked-cap':120,command:'t.MaxFPS 120','command-kind':'function',problems:[]});
 assert.deepEqual(f.sent,[['controller','world',0],['command','world','t.MaxFPS 120',true]]);
 assert.equal(f.context.scriptStageWord,undefined);
});

test('the bounds: 30 and 1000 are taken, 29 and 1001 are not',()=>{
 assert.equal(fixture().send('cap-30')['was-set'],true);
 assert.equal(fixture().send('cap-1000')['was-set'],true);
 const low=fixture();assert.deepEqual(low.send('cap-29'),{'was-set':false,reason:'cap out of range','asked-cap':29});assert.equal(low.sent.length,0);
 const high=fixture();assert.deepEqual(high.send('cap-1001'),{'was-set':false,reason:'cap out of range','asked-cap':1001});assert.equal(high.sent.length,0);
});

test('other words send nothing',()=>{
 for(const word of ['','cap','cap-','cap-0','cap-9','cap-12345','cap-12x','start','cap-120 ','t.MaxFPS 5']){
  const f=fixture();
  assert.deepEqual(f.send(word),{'was-set':false,reason:'unknown word'},word);
  assert.equal(f.sent.length,0,word);
  assert.equal(f.context.scriptStageWord,undefined);
 }
});

test('a missing library or a refused command is reported and nothing throws',()=>{
 const none=fixture({library:false});
 const a=none.send('cap-60');
 assert.equal(a['was-set'],false);assert.equal(a['command-kind'],'undefined');assert.equal(a.problems.length,1);
 const refused=fixture({throws:true});
 const b=refused.send('cap-60');
 assert.equal(b['was-set'],false);assert.equal(b['command-kind'],'function');assert.match(b.problems[0],/refused/);
});
