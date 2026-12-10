// PROBE, for an unattended test session only (three bodies, stage 4: the key;
// terms in tools/pending/three-body/stage4/terms.md). Not part of any build and
// not a step of the range setup. It drives and reads the step
// mod/three-body-puck-key.js (global.threeBodyPuckKey), which the session
// installs before it. It presses ORIGINAL ACTIONS BY NAME through the engine's
// test input, as mod/probe/three-body-keys.js 162 and 255 do
// (UMTInputBlueprintFunctionLibrary[...](controller, action, 0 press / 1 release)),
// names no key and binds none. It never presses the throw or the confirm action:
// the puck is put away with the original cancel (AbilityCancel) at the end of every
// sequence but 'arm', whose puck the gate stage running beside it throws. The
// session's own 'gate' stage throws the puck afterwards.
// It must only run with nobody at the controls: a sequence does not start while
// one of twelve keys is down (the check of mod/probe/three-body-keys.js 176-177);
// the runner's own guards are what keep the session unattended.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   state          (default) the step's report; for the body in control: puck
//                  in hand, the throw machine's state, the next body's index and
//                  the body-in-control index; and every sequence run so far with
//                  its records and findings.
//   walk           puck action (150 ms); wait until the puck is in hand and the
//                  throw is aiming, 600 ms more; record 'after-first' (choices
//                  must not have moved); puck action again (80 ms), 700 ms; record
//                  'after-second' (choices +1, next = the other teammate, puck
//                  still in hand and aiming); a third time; record 'after-third'
//                  (choices +2, next back); the cancel; record 'after-cancel'.
//   during-swap    the swap action (60 ms); once a swap machine runs its transfer
//                  group (SwapSM.IsGroupActive('TransferGroup'), the test the
//                  original's own puck-press handler makes, bundle 19254), the
//                  puck action (80 ms); record 'at-puck-press' just before it;
//                  wait for the swap to end in another body, 1200 ms more; record
//                  'after-swap' (the step counted it under swap, choices did not
//                  move; is the puck in hand in the new body, as the original's
//                  bDoesPlayerWantToEquipPuck says, bundle 19580-19582); the
//                  cancel if the puck is in hand; record 'after-cancel'.
//   choose-by-key  puck out (as walk), one more press (the other teammate chosen),
//                  the cancel; records 'aiming', 'after-choice', 'after-cancel'
//                  with the next body before and after and after the puck is away.
//                  The session's gate stage then throws the puck.
//   arm            (stage 4b; runs right before the runner's 'gate' stage, with no
//                  wait of its own, so that both run at once) record 'before'; wait,
//                  up to 12 s, until the puck is in hand, the throw is aiming and the
//                  puck action is not held (the gate's own tap, mod/probe/through-gate.js
//                  90, took it out); 150 ms more; if the puck is still in hand and
//                  aiming, record 'armed' and press the puck action once (80 ms),
//                  250 ms, record 'after-arm' (choices +1, next = the other teammate,
//                  still in hand and aiming, the gate still in its 'equip' phase);
//                  otherwise record 'aim-ended' and press nothing. Then wait, up to
//                  6 s, until the gate's throw and swap have put another body in
//                  control, 1200 ms more, record 'after-gate'. It never puts the puck
//                  away and never presses the throw: the gate throws (through-gate.js
//                  91, about 1.1 s after its tap) and swaps (92). Its records also hold
//                  the gate's progress (global.probeGate: phase, done), the witness that
//                  the armed press came before the gate's throw.
//   stop           ends a sequence now, releasing what it holds (puts nothing back).
// A sequence word returns at once ({started:true}); the sequence runs on a 1 ms
// timer, as mod/probe/three-body-keys.js 546 does, and is over in about 3 to 10 s
// (hard end at 20 s). Its records are read with the word 'state'.
// The puck's throw machine is read from the item in hand when the hand holds the
// puck (else from the body's inventory, cached): a puck item replaced by a throw is
// then still read as it is (stage 4b: the walk again after a throw and a swap).
// Every record holds the step's counters, their change since the sequence's first
// record, the two indices, puck in hand and the throw's state.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const MAX_REPLY=44000;
 const out={probe:'three-body-key-walk',version:2,word:word};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const finish=()=>{
  let s;
  try{s=JSON.stringify(out);}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  let W=global.threeBodyKeyWalk;
  if(!W||W.controller!==pc){if(W&&W.running)W.stop('another range');W=global.threeBodyKeyWalk=make(pc);}
  if(word==='state'){out.state=W.report();out.now=W.now();out.step=W.stepReport();out.sequences=W.sequences;}
  else if(word==='walk'||word==='during-swap'||word==='choose-by-key'||word==='arm'){out.run=W.begin(word);}
  else if(word==='stop'){W.stop('word');out.state=W.report();}
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 function make(pc){
  const PUCK='DualityEquipment',SWAP='UseDualitySwap',CANCEL='AbilityCancel',PUCK_SLOT=32,HARD_END=20000,ARM_CAP=12000,ARM_SETTLE=150;
  const SHORT={};SHORT[PUCK]='puck';SHORT[SWAP]='swap';SHORT[CANCEL]='cancel';
  const ps=pc.PlayerState;
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  const self={controller:pc,running:false,sequences:[],current:null,timer:null,held:new Map(),errors:[],program:[],at:0,waiting:null};
  const fail=e=>{if(self.errors.length<20)self.errors.push(String(e).slice(0,150));};
  const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
  const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
  const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,80);}catch(e){return '?';}};
  const moveKeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyDown=()=>moveKeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});

  // ---- reads (getters only)
  const pawnNow=()=>read(()=>pc.K2_GetPawn());
  const handOf=pawn=>read(()=>pawn.GetPrimaryEquippedItem());
  const isPuck=item=>!!item&&read(()=>item.GetSlot())===PUCK_SLOT;
  const puckInHand=()=>isPuck(handOf(pawnNow()));
  const puckCache=new Map();
  const puckOf=pawn=>{
   if(!pawn)return null;
   if(puckCache.has(pawn))return puckCache.get(pawn);
   let found=null;
   try{found=Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems).find(isPuck)||null;}catch(e){fail(e);}
   if(found)puckCache.set(pawn,found);
   return found;
  };
  const throwMachine=pawn=>{const hand=handOf(pawn);const item=isPuck(hand)?hand:puckOf(pawn);const ability=item?read(()=>item.GetPrimaryAbilityInstance()):null;return ability?read(()=>ability.ThrowSM):null;};
  const throwName=()=>{const m=throwMachine(pawnNow());return m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null;};
  const aiming=()=>throwName()==='Targeting';
  const bodies=()=>{try{return Array.from(ps.AvatarStates).map(s=>s?s.getPawn():null);}catch(e){return [];}};
  const swapMachines=()=>{
   const list=[];
   bodies().forEach((body,i)=>{
    try{
     for(const spec of body.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items)for(const ability of spec.ReplicatedInstances){
      if(!String(ability).startsWith('[GA_Swap_C_'))continue;
      const machine=ability.SwapSM;
      if(machine&&typeof machine.IsActive==='function')list.push({body:i,machine:machine});
     }
    }catch(e){fail(e);}
   });
   return list;
  };
  let swaps=null;
  const swapNow=()=>{
   if(!swaps)swaps=swapMachines();
   for(const s of swaps)if(read(()=>s.machine.IsActive())===true)
    return {running:true,name:String(read(()=>s.machine.GetCurrentStateName())),body:s.body,transfer:read(()=>s.machine.IsGroupActive('TransferGroup'))};
   return {running:swaps.length?false:null,name:null,body:null,transfer:null};
  };
  const swapIdle=()=>swapNow().running===false;
  const transferNow=()=>{const s=swapNow();return s.running===true&&s.transfer===true;};
  const stepOf=()=>global.threeBodyPuckKey;
  const stepReport=()=>{const k=stepOf();if(!k)return {present:false};try{return k.report();}catch(e){return {present:true,error:bad(e)};}};
  const counters=r=>({presses:r.presses,choices:r.choices,ignored:r.ignored,'unobserved-before':r['unobserved-before'],errors:r.errors});
  const indices=()=>{
   const list=bodies(),pawn=pawnNow(),next=read(()=>ps.GetNextUncontrolledAvatar());
   return {'in-control-index':list.findIndex(p=>!!p&&p===pawn),'next-index':list.findIndex(p=>!!p&&p===next)};
  };
  const now=()=>{
   const ix=indices(),sw=swapNow(),pawn=pawnNow(),hand=handOf(pawn);
   return {'in-control-index':ix['in-control-index'],'next-index':ix['next-index'],'puck-in-hand':isPuck(hand),hand:label(hand),
    'throw-state':throwName(),'swap-running':sw.running,'swap-state':sw.name,'swap-transfer':sw.transfer,
    'redeploy-actor':q(()=>label(ps.GetActiveRedeployActor())),'redeploy-in-progress':q(()=>ps.IsRedeployInProgress()),
    'puck-action-held':q(()=>LibSpectreGameplay.IsPlayerActionHeld(pawn,PUCK))};
  };
  self.now=now;self.stepReport=stepReport;
  const puckHeld=()=>read(()=>LibSpectreGameplay.IsPlayerActionHeld(pawnNow(),PUCK))===true;
  // The runner's gate stage keeps its progress in global.probeGate (mod/probe/through-gate.js 29 and 33): a script value.
  const gateNow=()=>{const g=global.probeGate;if(!g)return {'gate-phase':null,'gate-done':null};return {'gate-phase':read(()=>String(g.phase)),'gate-done':read(()=>!!g.done)};};

  // ---- inputs, released by the timer
  const press=(action,hold,name)=>{
   if(typeof input!=='function')throw Error('engine test input unavailable');
   const c=self.current;
   input(pc,action,0);
   self.held.set(action,{until:Date.now()+hold});
   if(c&&c.presses.length<12)c.presses.push({name:name,action:SHORT[action],'down-ms':Date.now()-c.began,'hold-ms':hold});
  };
  const release=action=>{try{input(pc,action,1);}catch(e){fail(e);if(self.current)self.current['release-failed']=SHORT[action];}self.held.delete(action);};
  const releaseAll=()=>{for(const a of Array.from(self.held.keys()))release(a);};

  // ---- records
  const record=name=>{
   const c=self.current;
   const r=stepReport(),n=now();
   const rec={name:name,ms:Date.now()-c.began,counters:r.error?r.error:counters(r)};
   Object.assign(rec,n);
   if(c.name==='arm')Object.assign(rec,gateNow());
   if(!c.base&&!r.error)c.base=counters(r);
   if(c.base&&!r.error){
    const d={presses:r.presses-c.base.presses,choices:r.choices-c.base.choices,ignored:{}};
    for(const k of Object.keys(r.ignored||{}))d.ignored[k]=r.ignored[k]-((c.base.ignored||{})[k]||0);
    rec.since=d;
   }
   if(c.records.length<12)c.records.push(rec);
   return rec;
  };

  // ---- the sequences: a step returns {wait} or {until, cap} or nothing
  const putAway=[
   c=>{if(puckInHand()){press(CANCEL,60,'cancel');return {until:()=>!puckInHand(),cap:1500};}c.findings['cancel-needed']=false;},
   (c,w)=>{if(c.findings['cancel-needed']!==false)c.findings['cancel-put-the-puck-away']=w.met;return {wait:400};},
   c=>{record('after-cancel');}
  ];
  const puckOut=[
   c=>{record('before');press(PUCK,150,'first');return {until:()=>puckInHand()&&aiming(),cap:2500};},
   (c,w)=>{c.findings['aiming-seen']=w.met;c.findings['ms-to-aim']=w.ms;if(!w.met){c.skip='the puck was not in hand and aiming within 2.5 s';return;}return {wait:600};}
  ];
  const SEQUENCES={
   'walk':puckOut.concat([
    c=>{if(c.skip)return;record('after-first');press(PUCK,80,'second');return {wait:700};},
    c=>{if(c.skip)return;record('after-second');press(PUCK,80,'third');return {wait:700};},
    c=>{if(c.skip)return;record('after-third');}
   ],putAway),
   'during-swap':[
    c=>{record('before');self.startBody=pawnNow();press(SWAP,60,'swap');return {until:transferNow,cap:3000};},
    (c,w)=>{
     c.findings['transfer-seen']=w.met;c.findings['ms-to-transfer']=w.ms;
     if(!w.met){c.skip='no swap machine ran its transfer group within 3 s: the puck action was not pressed';return {until:swapIdle,cap:6000};}
     record('at-puck-press');press(PUCK,80,'puck-during-swap');
     return {until:()=>swapIdle()&&pawnNow()!==self.startBody,cap:6000};
    },
    (c,w)=>{c.findings['swap-ended-in-another-body']=w.met&&pawnNow()!==self.startBody;return {wait:1200};},
    c=>{const r=record('after-swap');c.findings['puck-in-hand-in-new-body']=r['puck-in-hand'];c.findings['throw-state-in-new-body']=r['throw-state'];}
   ].concat(putAway),
   'choose-by-key':puckOut.concat([
    c=>{if(c.skip)return;record('aiming');press(PUCK,80,'choose');return {wait:700};},
    c=>{if(c.skip)return;record('after-choice');}
   ],putAway),
   // No cancel and no throw here: the gate's own stage does both of what follows the press.
   'arm':[
    c=>{record('before');self.startBody=pawnNow();return {until:()=>puckInHand()&&aiming()&&!puckHeld(),cap:ARM_CAP};},
    (c,w)=>{
     c.findings['aim-seen']=w.met;c.findings['ms-to-aim']=w.ms;c.findings['gate-at-aim']=gateNow();
     if(!w.met){c.findings.pressed=false;c.skip='the puck was not in hand and aiming within 12 s: nothing was pressed';return;}
     return {wait:ARM_SETTLE};
    },
    c=>{
     if(c.skip)return;
     if(!(puckInHand()&&aiming())){c.findings.pressed=false;c.skip='the aim ended before the armed press: nothing was pressed';record('aim-ended');return;}
     const r=record('armed');c.findings.pressed=true;c.findings['gate-at-press']={'gate-phase':r['gate-phase'],'gate-done':r['gate-done']};
     press(PUCK,80,'armed');return {wait:250};
    },
    c=>{if(c.findings.pressed===true)record('after-arm');return {until:()=>pawnNow()!==self.startBody&&swapIdle(),cap:6000};},
    (c,w)=>{c.findings['body-changed']=w.met;c.findings['ms-to-body-change']=w.ms;return {wait:1200};},
    c=>{record('after-gate');}
   ]
  };

  // ---- the timer
  const stop=why=>{
   if(!self.running)return;
   self.running=false;
   if(self.timer!==null){try{clearInterval(self.timer);}catch(e){}self.timer=null;}
   releaseAll();
   self.waiting=null;
   const c=self.current;
   if(c){c.ended=Date.now()-c.began;c.why=why;}
  };
  self.stop=stop;
  const tick=()=>{
   if(!self.running)return;
   const c=self.current,spent=Date.now()-c.began;
   if(spent>HARD_END){stop('time-cap');return;}
   if(LibGameplay.GetPlayerController(GWorld,0)!==pc){stop('controller-changed');return;}
   const wall=Date.now();
   for(const pair of Array.from(self.held.entries()))if(wall>=pair[1].until)release(pair[0]);
   for(let guard=0;guard<20&&self.running;guard++){
    let answer={met:true,ms:0};
    if(self.waiting){
     const w=self.waiting,ms=Date.now()-w.since;
     if(w.until){let met=false;try{met=!!w.until();}catch(e){fail(e);}if(!met&&ms<w.cap)return;answer={met:met,ms:ms};}
     else{if(ms<w.wait)return;answer={met:true,ms:ms};}
     self.waiting=null;
    }
    if(self.at>=self.program.length){stop('finished');return;}
    const fn=self.program[self.at++];
    let asked=null;
    try{asked=fn(c,answer);}catch(e){fail(e);c.error=bad(e);}
    if(asked&&self.running)self.waiting=Object.assign({since:Date.now()},asked);
   }
  };
  self.begin=name=>{
   if(self.running)return {started:false,error:'ERROR: a sequence is already under way ('+self.current.name+')'};
   if(typeof input!=='function')return {started:false,error:'ERROR: engine test input unavailable'};
   const k=stepOf();
   if(!k)return {started:false,error:'ERROR: the step global.threeBodyPuckKey is not installed'};
   const r=stepReport();
   if(r.active!==true)return {started:false,error:'ERROR: the step is not active',step:r};
   swaps=swapMachines();
   if(!swaps.length)return {started:false,error:'ERROR: no swap machine found on the bodies'};
   const why=[];
   if(puckInHand())why.push('the puck is in hand');
   if(!swapIdle())why.push('a swap machine is active');
   if(read(()=>ps.GetActiveRedeployActor()))why.push('a redeploy actor is registered');
   if(read(()=>ps.IsRedeployInProgress())===true)why.push('a redeploy is in progress');
   if(self.held.size)why.push('a test input is still held');
   if(keyDown())why.push('a key is down');
   if(why.length)return {started:false,error:'ERROR: not as a sequence must find it: '+why.join('; '),now:now()};
   const c={name:name,began:Date.now(),records:[],findings:{},presses:[],base:null,ended:null,why:null,skip:null,error:null};
   self.sequences.push(c);
   if(self.sequences.length>6)self.sequences.shift();
   self.current=c;self.program=SEQUENCES[name].slice();self.at=0;self.waiting=null;self.running=true;
   self.timer=setInterval(()=>{try{tick();}catch(e){fail(e);stop('tick-threw');}},1);
   return {started:true,sequence:name,'swap-machines':swaps.length};
  };
  self.report=()=>({running:self.running,sequence:self.current?self.current.name:null,step:self.at,steps:self.program.length,
   held:Array.from(self.held.keys()).map(a=>SHORT[a]),errors:self.errors});
  return self;
 }
})();
