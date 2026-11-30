'use strict';
// Offline check of mod/probe/machine-scan-cost.js against a stand-in for the installed adapter: it calls the
// adapter's own look and nothing else, stops at its cap or its time limit, and answers with hyphenated labels.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'..','mod/probe/machine-scan-cost.js'),'utf8');

// times: what the clock answers, call after call (the last value repeats). found: what each look returns.
function fixture(options={}){
 const o=Object.assign({times:null,step:0.25,found:[0],fine:true,adapter:true,active:true,throwAt:-1},options);
 let tick=0,calls=0;
 const clock=()=>{const n=tick++;return o.times?o.times[Math.min(n,o.times.length-1)]:n*o.step;};
 const adapter={active:o.active,looks:7,wordKey:'proven::',version:2,touched:[],
  scan(){calls++;if(calls-1===o.throwAt)throw Error('list failed');this.looks++;return o.found[Math.min(calls-1,o.found.length-1)];}};
 const context={GWorld:{},JSON,String,Math,Error};
 if(o.fine)context.performance={now:clock};else context.Date={now:clock};
 if(o.adapter)context.localActorMachines=adapter;
 context.global=context;vm.createContext(context);
 const send=word=>{context.scriptStageWord=word;const reply=vm.runInContext(source,context);return reply==='Aux'?reply:JSON.parse(reply);};
 return {send,adapter,context,calls:()=>calls};
}

test('the auxiliary context answers Aux and touches nothing',()=>{
 const context={JSON,String,Math,Error};context.global=context;vm.createContext(context);
 context.scriptStageWord='measure';
 assert.equal(vm.runInContext(source,context),'Aux');
 assert.equal(context.scriptStageWord,'measure');
});

test('400 looks at a quarter millisecond each: the count, the total and the mean',()=>{
 const f=fixture({step:0.25,found:[0,2,1]});
 const r=f.send('measure');
 assert.equal(f.calls(),400);
 assert.deepEqual(r,{'was-measured':true,'look-count':400,'total-ms':100,'mean-ms':0.25,'worst-ms':0.25,'over-2-ms':0,'found-most':2,
  'time-source':'fine','looks-before':7,'looks-after':407,'adapter-word':'proven::','adapter-version':2,problems:[]});
});

test('no word means measure, and the word is cleared',()=>{
 const f=fixture();
 const r=f.send('');
 assert.equal(r['was-measured'],true);
 assert.equal(f.context.scriptStageWord,undefined);
});

test('another word measures nothing and makes no look',()=>{
 const f=fixture();
 assert.deepEqual(f.send('start'),{'was-measured':false,reason:'unknown word'});
 assert.equal(f.calls(),0);
 assert.equal(f.context.scriptStageWord,undefined);
});

test('no adapter, or one that is no longer active: nothing is measured and no look is made',()=>{
 const none=fixture({adapter:false});
 assert.deepEqual(none.send('measure'),{'was-measured':false,reason:'no active adapter'});
 const off=fixture({active:false});
 assert.deepEqual(off.send('measure'),{'was-measured':false,reason:'no active adapter'});
 assert.equal(off.calls(),0);
});

test('the time limit ends a slow run early',()=>{
 // Each look takes 100 ms: the 15th look ends at 1500 ms.
 const f=fixture({step:100});
 const r=f.send('measure');
 assert.equal(r['look-count'],15);
 assert.equal(f.calls(),15);
 assert.equal(r['total-ms'],1500);
 assert.equal(r['mean-ms'],100);
 assert.equal(r['over-2-ms'],15);
});

test('the worst look and the looks over 2 ms are counted',()=>{
 // Clock: began 0, then looks ending at 0.5, 3.5 (3 ms), 4, 6 (exactly 2 ms: not over), 6.1 ...
 const times=[0,0.5,3.5,4,6];for(let n=0;n<400;n++)times.push(6.1+n*0.1);
 const r=fixture({times}).send('measure');
 assert.equal(r['look-count'],400);
 assert.equal(r['worst-ms'],3);
 assert.equal(r['over-2-ms'],1);
});

test('a whole-millisecond clock is named as such',()=>{
 const f=fixture({fine:false,step:1});
 const r=f.send('measure');
 assert.equal(r['time-source'],'whole-ms');
 assert.equal(r['look-count'],400);
 assert.equal(r['mean-ms'],1);
});

test('a look that throws ends the measurement and is reported; looks before it count',()=>{
 const f=fixture({throwAt:3});
 const r=f.send('measure');
 assert.equal(r['look-count'],3);
 assert.equal(r['was-measured'],true);
 assert.equal(r.problems.length,1);
 assert.match(r.problems[0],/list failed/);
 const first=fixture({throwAt:0}).send('measure');
 assert.equal(first['was-measured'],false);
 assert.equal(first['look-count'],0);
 assert.equal(first['mean-ms'],null);
});

test('the probe leaves the adapter as it found it, except its count of looks',()=>{
 const f=fixture();
 const keys=Object.keys(f.adapter).sort();
 f.send('measure');
 assert.deepEqual(Object.keys(f.adapter).sort(),keys);
 assert.equal(f.adapter.active,true);
 assert.equal(f.context.localActorMachines,f.adapter);
});

test('labels are hyphenated or plain words that are no reflected names',()=>{
 const r=fixture().send('measure');
 for(const key of Object.keys(r))assert.ok(key.includes('-')||key==='problems'||key==='reason',key);
});
