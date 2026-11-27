'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {CloneCommandRouter}=require('../agent/clone-command-router.cjs');
const {createClientTools}=require('../agent/eleven-client-tools.cjs');
function fixture(execute=async()=>({ok:true,status:'completed'})) {
  const calls=[],releases=[],timers=new Map(); let tick=0,serial=0;
  const executor={capabilities:['reload','follow','move_to_marker','fire_burst'],execute:(e,l)=>{calls.push({e,l});return execute(e,l);},release:e=>{releases.push(e);return true;}};
  const r=new CloneCommandRouter(executor,{now:()=>tick,schedule:fn=>{timers.set(++serial,fn);return serial;},cancelTimer:id=>timers.delete(id)});
  r.beginSession('range-1'); r.setConnected(true);
  const update=(revision,humanAvatarId='a',extra={})=>r.update({sessionId:'range-1',revision,ready:true,handoffPending:false,humanAvatarId,bodies:[{id:'a',alive:true},{id:'b',alive:true}],...extra});
  update(1);
  const request=(extra={})=>({id:'cmd-1',sessionId:'range-1',epoch:r.epoch,action:'reload',...extra});
  return {r,calls,releases,timers,update,request,executor,advance:ms=>{tick+=ms;}};
}
test('only inactive original avatar gets execution and every completion releases input',async()=>{
  const f=fixture(); assert.equal((await f.r.command(f.request())).ok,true);
  assert.equal(f.calls[0].e.avatarId,'b'); assert.equal(f.releases.at(-1).avatarId,'b'); assert.equal(f.timers.size,0);
});
test('confirmed swap cancels old action; late completion cannot affect human body',async()=>{
  let finish; const f=fixture(()=>new Promise(resolve=>finish=resolve));
  const old=f.request(),pending=f.r.command(old); await Promise.resolve();
  f.update(2,'b'); assert.equal(f.r.status().agentAvatarId,'a'); assert.equal(f.calls[0].l.isCurrent(),false);
  assert.equal((await pending).ok,false); finish({ok:true});
  assert.equal((await f.r.command(old)).reason,'stale-command');
  assert.equal(f.releases.at(-1).avatarId,'b');
});
test('transition and death forbid execution; old snapshots cannot restore ownership',async()=>{
  const f=fixture(); f.update(2,'a',{handoffPending:true}); assert.equal(f.r.status().available,false);
  assert.equal((await f.r.command(f.request())).reason,'clone-unavailable');
  f.update(3,'b'); f.update(4,'b',{bodies:[{id:'a',alive:false},{id:'b',alive:true}]});
  assert.equal(f.r.status().available,false); assert.equal(f.update(3).reason,'stale-snapshot');
});
test('disconnect and world change invalidate pending commands',async()=>{
  const f=fixture(()=>new Promise(()=>{})),pending=f.r.command(f.request()); await Promise.resolve();
  f.r.setConnected(false); assert.equal((await pending).reason,'disconnected');
  f.r.beginSession('range-2'); assert.equal(f.update(9).reason,'stale-snapshot'); assert.equal(f.r.status().available,false);
});
test('deadline releases input even when executor never resolves',async()=>{
  const f=fixture(()=>new Promise(()=>{})),pending=f.r.command(f.request({durationMs:50})); await Promise.resolve();
  f.advance(50); for(const fn of [...f.timers.values()])fn();
  assert.equal((await pending).reason,'command-timeout'); assert.equal(f.releases.at(-1).reason,'command-timeout');
  assert.equal(f.r.status().available,false);
});
test('invalid payloads and unsupported actions cannot reach executor',async()=>{
  const f=fixture();
  for(const change of [{action:'eval'},{action:'reload',payload:{script:'x'}},{durationMs:6000},{action:'move_to_marker',payload:{marker:'../anything'}},{action:'hold'}])
    assert.equal((await f.r.command(f.request(change))).ok,false);
  assert.equal(f.calls.length,0);
});
test('release failure locks ownership instead of handing input to another body',async()=>{
  const f=fixture(); f.executor.release=()=>false; f.update(2,'b');
  assert.equal(f.r.status().available,false); assert.ok(f.r.status().fault);
  f.r.beginSession('range-2'); assert.ok(f.r.status().fault);
});
test('duplicate avatars and loading state revoke ownership',()=>{
  const f=fixture(); f.update(2,'a',{ready:false}); assert.equal(f.r.status().available,false);
  assert.equal(f.update(3,'a',{bodies:[{id:'a',alive:true},{id:'a',alive:true}]}).reason,'invalid-roster');
});
test('tool output reports unavailable/unsupported truthfully without SDK or network',async()=>{
  const f=fixture(),tools=createClientTools(f.r); assert.equal(JSON.parse(tools.get_clone_state()).agentAvatarId,'b');
  assert.equal(JSON.parse(await tools.command_clone(f.request({action:'hold'}))).reason,'not-implemented');
  tools.stop_clone(); assert.equal(f.r.status().available,true); assert.equal(f.r.status().busy,false);
});
test('duplicate accepted commands cannot fire or move twice',async()=>{
  const f=fixture(),request=f.request();assert.equal((await f.r.command(request)).ok,true);
  assert.equal((await f.r.command(request)).reason,'duplicate-command');assert.equal(f.calls.length,1);
});
test('voice stop cancels held action but retains the connection for a new command',async()=>{
  const f=fixture(()=>new Promise(()=>{})),pending=f.r.command(f.request());await Promise.resolve();
  f.r.cancelAction();assert.equal((await pending).reason,'voice-stop');assert.equal(f.r.status().available,true);
  assert.equal(f.releases.at(-1).avatarId,'b');
});
