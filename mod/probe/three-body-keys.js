// PROBE, for an unattended test session only (three bodies, stage 0: the reading
// run on today's two-body build). Not part of any build and not a step of the
// range setup. It presses ORIGINAL ACTIONS BY NAME through the engine's test
// input (the entry mod/probe/feel-probe-start.js 37 and mod/probe/item-switch.js
// 168 press with: UMTInputBlueprintFunctionLibrary[...](controller, action,
// 0 press / 1 release)) and records what the original game then does. This
// probe names no key to press and binds none, so no binding changes. Whether
// the owner's bindings MATTER is not established: the runner's gate stage
// injects 'Fire' and the puck is thrown (logs/feel-swap5-gate.json: Throwing,
// then Deploying), yet the throw's aiming state listens only for
// 'AbilityConfirm' (bundle 16257); both are on the left mouse button in
// DefaultInput.ini 130, 151. So the test input may act through the key an
// action is bound to, and then whatever else the owner has on that key is
// pressed with it (INFERRED, not measured).
// It installs nothing, calls no setter and no function of the game other than
// getters, and it never presses Fire or the confirm action: every case ends by
// putting the puck away with the original cancel and, if a swap happened, by
// swapping back with the original swap, then taking the start item again with
// its own equip action and lowering a raised sight with AltFire if needed, and
// says whether that succeeded.
// It must only run with nobody at the controls. Its own check is small:
// nothing is sent unless the view has been still for the first 450 ms and none
// of twelve keys is down then or between cases (the default movement keys, the
// two mouse buttons, and LeftAlt, F1, F3, which the owner uses for sprint,
// crouch and swap). The session's window is parked and without focus, so this
// check may never see a person at all; the runner's own guards are what keep
// the session unattended.
// Design: tools/pending/three-body/design.md section 6 and "Second reading"
// points 6 and 7. Terms: tools/pending/three-body/stage0/terms.md.
//
// Actions (runtime/inspected-assets/Spectre/Config/DefaultInput.ini 152, 180,
// 181): DualityEquipment (the puck), UseDualitySwap (the swap), AbilityCancel
// (the throw's own cancel, bundle 16264-16266). AltFire only to lower a sight
// that the cancel's key raised, as mod/probe/feel-probe-start.js 141-143 does.
// The equip action of the item held at the start (GetItemEquipInputName, for
// example SecondaryWeapon) only if another item is in hand after a case.
//
// The three cases, each from the same base ("as before"): the starting body in
// control, the item in hand the one held at the start (so not the puck), no swap
// machine active (running or queued), no redeploy registered, the sight down
// (the aim fraction at most 0.05, or at most the value read at the start), no
// test input held and no release of one that failed.
//   second-press   the puck action (held 150 ms); once the throw is aiming and
//                  600 ms more, the puck action again (a 40 ms tap). What is in
//                  hand and the throw's state before, 300 ms after and 1500 ms
//                  after the second press: does the original put the puck away?
//   swap-in-hand   the puck action; at the first tick the throw's machine is
//                  running in 'Equipping' (the puck still on its way to the
//                  hand: the original goes from Equipping to Targeting at the
//                  very moment the item is equipped, bundle 16086-16116, so the
//                  puck may never be in hand without the aim) the swap action.
//                  Which moment was caught is said in 'moment-at-swap-press':
//                  equipping-puck-pending, equipping-puck-in-hand,
//                  puck-in-hand-throw-not-running, aiming (too late: the answer
//                  does not count) or none (nothing is pressed then). Watched
//                  for 3 s: does a swap start?
//   swap-in-aim    the puck action; once the throw is aiming and 300 ms more,
//                  the swap action; 1 s later the cancel; watched for 3 s more:
//                  does a swap start during the aim, and is the swap press
//                  replayed after the cancel? If the aim is never seen, no swap
//                  is pressed and the case has no answer.
// After each case the puck is put away with the cancel and the 1.2 s after it
// are watched as well ('swap-after-put-away-...' under 'restore'): a swap press
// that the puck had blocked may be replayed at that moment. Then the body is
// swapped back if needed, the item held at the start is taken again with its own
// equip action if another is in hand, and a sight left up is lowered with one
// AltFire press (not while it is already falling); the aim fraction is read again
// after that press and 'restore.aim-dropped' says whether it came down.
// For every press: at how many timer ticks the game's own
// LibSpectreGameplay.IsPlayerActionHeld(pawn, action) (bundle 10751, 10935)
// said yes while the test input held it, and in the 200 ms after the release.
// "A swap started" = the body in control changed, or a swap ability's SwapSM
// (found the way mod/restore-local-swap-queue.js 16-18 finds it) ran a state that
// is not a queued one. A machine that is active only in a queued state (bundle
// 19876-19893: a swap pressed during a redeploy, during the cooldown, or at death)
// is '-machine-active' but not '-started'; the states are listed in '-states'.
// A swap still queued when the run ends is said in 'state.swap-queued-at-end'.
// A release of a test input that throws is kept in 'state.releases-failed' and
// makes "as before" fail.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   run        start the three cases; returns at once. About 20 to 30 s. After
//              38 s no further case is started and a case under way is cut
//              short and PUT BACK (the same steps as after every case); after
//              80 s the probe ends whatever it is doing. The caps of the putting
//              back add up to 39.2 s; with 2 s for the timer's own steps the
//              worst-case putting back after the soft end ends by 79.2 s, inside
//              the hard end ('setup.caps' gives the numbers). The stage list
//              waits longer than 80 s before it asks for the result.
//              It refuses to start without a swap machine to watch, without a
//              readable aim fraction, or outside "as before".
//   state      (default) progress
//   collect    the setup, each case with its marks, presses, findings and how
//              it was put back
//   rows-<n>   page n of the per-tick rows (kept when a value other than time
//              changes; columns in the reply)
//   stop       end now, releasing what the probe holds. It puts nothing back
//              (the next stage would start in the middle of it); the reply's
//              'base-now' says whether the range is as the run found it, and
//              'swap-queued-now' whether a swap machine is in a queued state.
// A reading that fails becomes the text 'ERROR: ...' or, in a row, null. Labels
// are lower-case and hyphenated on purpose: the engine rewrites reflected names
// in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const MAX_REPLY=44000;
 const out={probe:'three-body-keys',version:1,word:word};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 // Nothing of the engine's goes into a reply as an object: its own serialiser could write the whole thing out.
 const clean=(v,d)=>{
  if(v===null||typeof v!=='object')return v;
  let engine=false;
  try{engine=typeof v.toJSON==='function';}catch(e){engine=true;}
  if(engine||d>12)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,80);
  if(Array.isArray(v))return v.map(x=>clean(x,d+1));
  const o={};
  for(const k of Object.keys(v))o[k]=clean(v[k],d+1);
  return o;
 };
 const finish=()=>{
  let s;
  try{s=JSON.stringify(clean(out,0));}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  let st=global.threeBodyKeys;
  if(word==='run'){
   if(st&&st.running){out.error='ERROR: a run is already under way';out.state=st.report();}
   else{st=global.threeBodyKeys=make(pc);out.run=st.begin();}
  }
  else if(!st)out.state={made:false};
  else if(word==='state')out.state=st.report();
  else if(word==='collect')Object.assign(out,st.collect());
  else if(/^rows-\d+$/.test(word))Object.assign(out,st.rowPage(Number(word.slice(5))));
  else if(word==='stop'){st.stop('word');out.state=st.report();}
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 function make(pc){
  const PUCK='DualityEquipment',SWAP='UseDualitySwap',CANCEL='AbilityCancel',AIM='AltFire',PUCK_SLOT=32;
  const SHORT={};SHORT[PUCK]='puck';SHORT[SWAP]='swap';SHORT[CANCEL]='cancel';SHORT[AIM]='aim';
  const RUN_CAP=80000,SOFT_CAP=38000,ROW_CAP=1500,ROWS_PER_PAGE=450,AFTER_UP=200,ADS_DOWN=0.05,TICK_SLACK=2000;
  // The caps of the putting back, in the order of its steps (ms). SOFT_CAP + their sum + TICK_SLACK <= RUN_CAP:
  // a case cut at the soft end is put back in full before the hard end, if a timer step takes at most 140 ms.
  const PUT={swapEnd:6000,putAway:1500,replayWatch:1200,swapEnd2:6000,swapBack:7000,swapSettle:5000,swapBackAgain:7000,
   putAwayAgain:1500,baseItem:2000,settle:500,aimLook:400,aimBack:700,last:400};
  const RESTORE_WORST=Object.keys(PUT).reduce((sum,k)=>sum+PUT[k],0);
  const COLUMNS=['case','ms','hand','puck-in-hand','ability-active','throw-running','throw-state','swap-running','swap-state',
   'control','puck-held','swap-held','down','redeploy'];
  const self={version:1,controller:pc,running:false,why:'',began:0,ended:0,ticks:0,errors:[],cases:[],rows:[],dropped:0,names:[],
   held:new Map(),presses:[],program:[],at:0,waiting:null,answer:null,current:null,watch:null,timer:null,setup:null,lastKey:'',winding:'',
   unreleased:[],queuedAtEnd:null};
  const ps=pc.PlayerState;
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  const fail=e=>{if(self.errors.length<24)self.errors.push(String(e).slice(0,150));};
  const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
  const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
  const flag=f=>{const v=read(f);return v===true?1:(v===false?0:null);};
  const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,80);}catch(e){return '?';}};
  const kindof=o=>o?String(label(o)).replace(/_\d+$/,''):'none';
  const intern=text=>{let i=self.names.indexOf(text);if(i<0){if(self.names.length>=80)return -1;self.names.push(text);i=self.names.length-1;}return i;};
  const now=()=>Date.now()-self.began;
  const norm=a=>a>180?a-360:(a<-180?a+360:a);
  const view=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
  const turned=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
  // Seen only, never pressed: a hand on one of these means a person is at the controls. The default movement
  // keys, the mouse buttons, and the owner's own sprint, crouch and swap keys (LeftAlt, F1, F3).
  const moveKeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyDown=()=>moveKeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});

  // ---- reads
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
  const throwOf=pawn=>{const item=puckOf(pawn);const ability=item?read(()=>item.GetPrimaryAbilityInstance()):null;return {ability:ability,machine:ability?read(()=>ability.ThrowSM):null};};
  const throwName=()=>{const t=throwOf(pawnNow());return t.machine&&read(()=>t.machine.IsActive())===true?String(read(()=>t.machine.GetCurrentStateName())):null;};
  const aiming=()=>throwName()==='Targeting';
  // The moment the swap-in-hand case waits for; null while there is none yet.
  const moment=()=>{
   const name=throwName(),hand=puckInHand();
   if(name==='Equipping')return hand?'equipping-puck-in-hand':'equipping-puck-pending';
   if(name==='Targeting')return 'aiming';
   return hand?'puck-in-hand-throw-not-running':null;
  };
  const bodies=()=>{try{return Array.from(ps.AvatarStates).map(s=>s.getPawn());}catch(e){return [];}};
  const bodyIndex=pawn=>self.setup?self.setup.pawns.indexOf(pawn):-1;
  const adsNow=()=>read(()=>Math.round(pawnNow().GetADSFrac()*1000)/1000);
  // Down: at most 0.05, or at most what it was at the start.
  const sightDown=ads=>typeof ads==='number'&&(ads<=ADS_DOWN||(!!self.setup&&typeof self.setup.ads==='number'&&ads<=self.setup.ads+0.001));
  const queuedName=name=>String(name).toLowerCase().indexOf('queued')>=0;
  const swapNow=()=>{
   if(!self.setup||!self.setup.swaps.length)return {running:null,name:null,body:null};
   for(const entry of self.setup.swaps){
    if(read(()=>entry.machine.IsActive())===true)return {running:true,name:String(read(()=>entry.machine.GetCurrentStateName())),body:entry.body};
   }
   return {running:false,name:null,body:null};
  };
  const heldNow=(pawn,action)=>flag(()=>LibSpectreGameplay.IsPlayerActionHeld(pawn,action));
  const snap=()=>{
   const pawn=pawnNow(),hand=handOf(pawn),t=throwOf(pawn),sw=swapNow();
   return {ms:now(),'in-control':label(pawn),'control-index':bodyIndex(pawn),hand:kindof(hand),'hand-slot':hand?q(()=>hand.GetSlot()):null,
    'puck-in-hand':isPuck(hand),'puck-ability-active':t.ability?q(()=>t.ability.bIsActive):null,
    'throw-running':t.machine?q(()=>t.machine.IsActive()):null,'throw-state':t.machine?q(()=>String(t.machine.GetCurrentStateName())):null,
    'swap-running':sw.running,'swap-state':sw.name,'swap-body':sw.body,
    next:q(()=>label(ps.GetNextUncontrolledAvatar())),'redeploy-actor':q(()=>label(ps.GetActiveRedeployActor())),
    'redeploy-in-progress':q(()=>ps.IsRedeployInProgress()),
    'puck-action-held':q(()=>LibSpectreGameplay.IsPlayerActionHeld(pawn,PUCK)),
    'swap-action-held':q(()=>LibSpectreGameplay.IsPlayerActionHeld(pawn,SWAP)),
    'ads-frac':read(()=>Math.round(pawn.GetADSFrac()*1000)/1000)};
  };
  // A swap machine active in a queued state: its name; false if none is; null without a machine to read.
  const queuedNow=()=>{const sw=swapNow();if(sw.running===null)return null;return sw.running===true&&queuedName(sw.name)?sw.name:false;};
  // True, or the text of what is not as a case must find it ("as before").
  const base=()=>{
   const pawn=pawnNow();
   if(!pawn||pawn!==self.setup.pawn)return 'another body is in control';
   const hand=handOf(pawn);
   if(isPuck(hand))return 'the puck is in hand';
   if(hand!==self.setup.base)return 'another item is in hand ('+kindof(hand)+'; at the start '+kindof(self.setup.base)+')';
   const sw=swapNow();
   if(sw.running===true)return 'a swap machine is active ('+sw.name+')';
   if(read(()=>ps.GetActiveRedeployActor()))return 'a redeploy actor is registered';
   if(read(()=>ps.IsRedeployInProgress())===true)return 'a redeploy is in progress';
   const ads=adsNow();
   if(typeof ads!=='number')return 'the aim fraction cannot be read';
   if(!sightDown(ads))return 'the sight is up (aim fraction '+ads+'; at the start '+self.setup.ads+')';
   if(self.held.size)return 'a test input is still held';
   if(self.unreleased.length)return 'a release of the test input failed ('+self.unreleased.map(u=>u.action).join(', ')+')';
   return true;
  };

  // ---- inputs: by action name, released by the tick
  const press=(action,hold,c,name)=>{
   if(typeof input!=='function')throw Error('engine test input unavailable');
   const record={name:name,action:SHORT[action]||'base-item',case:c?c.name:null,'down-ms':now(),'hold-ms':hold,'up-ms':null,ticks:0,
    'held-yes':0,'held-unreadable':0,'first-yes-ms':null,'yes-after-release':0,pawn:pawnNow(),code:action,done:false};
   input(pc,action,0);
   self.held.set(action,{until:Date.now()+hold,record:record});
   self.presses.push(record);
   if(c)c.presses.push(record);
   return record;
  };
  // A release that throws is kept: the engine may still hold the press, so "as before" fails on it.
  const release=action=>{
   const entry=self.held.get(action);
   try{input(pc,action,1);}catch(e){fail(e);if(self.unreleased.length<12)self.unreleased.push({action:SHORT[action]||'base-item',ms:now(),error:bad(e)});}
   if(entry&&entry.record['up-ms']===null)entry.record['up-ms']=now();
   self.held.delete(action);
  };
  const releaseAll=()=>{for(const action of Array.from(self.held.keys()))release(action);};
  const sampleHeld=()=>{
   const t=now();
   for(const record of self.presses){
    if(record.done)continue;
    if(record['up-ms']!==null&&t-record['up-ms']>AFTER_UP){record.done=true;continue;}
    const v=heldNow(record.pawn,record.code);
    if(record['up-ms']===null){
     record.ticks++;
     if(v===1){record['held-yes']++;if(record['first-yes-ms']===null)record['first-yes-ms']=t-record['down-ms'];}
     else if(v===null)record['held-unreadable']++;
    }else if(v===1)record['yes-after-release']++;
   }
  };
  const pressView=record=>({name:record.name,action:record.action,'down-ms':record['down-ms'],'hold-ms':record['hold-ms'],'up-ms':record['up-ms'],
   ticks:record.ticks,'held-yes':record['held-yes'],'held-unreadable':record['held-unreadable'],'first-yes-ms':record['first-yes-ms'],
   'yes-after-release':record['yes-after-release']});

  // ---- the watch for a swap, from a press on
  // Started: the body changed, or the machine ran a state that is not a queued one. Active: any state at all.
  const startWatch=()=>{self.watch={since:now(),started:false,active:false,'first-ms':null,states:[],'body-changed':false};return self.watch;};
  const feedWatch=()=>{
   const w=self.watch;
   if(!w)return;
   const sw=swapNow(),other=pawnNow()!==self.setup.pawn;
   if(sw.running===true){
    w.active=true;
    if(w.states[w.states.length-1]!==sw.name&&w.states.length<12)w.states.push(sw.name);
   }
   if(other||(sw.running===true&&!queuedName(sw.name))){
    if(!w.started){w.started=true;w['first-ms']=now()-w.since;}
   }
   if(other)w['body-changed']=true;
  };
  const endWatch=(target,prefix)=>{
   const w=self.watch;self.watch=null;
   if(!w)return;
   target[prefix+'-started']=w.started;target[prefix+'-machine-active']=w.active;target[prefix+'-first-ms']=w['first-ms'];
   target[prefix+'-states']=w.states;target[prefix+'-body-changed']=w['body-changed'];
  };

  // ---- the cases: lists of steps; a step returns what to wait for ({wait} or {until, cap}) or nothing
  const CASES=[
   ['second-press',[
    c=>{press(PUCK,150,c,'first');return {until:puckInHand,cap:1500};},
    (c,w)=>{c.findings['puck-in-hand-after-first-press']=w.met;c.findings['ms-to-hand']=w.ms;return {until:aiming,cap:2500};},
    (c,w)=>{c.findings['aiming-seen']=w.met;return {wait:600};},
    c=>{c.marks['before-second-press']=snap();press(PUCK,40,c,'second');return {wait:300};},
    c=>{c.marks['soon-after-second-press']=snap();return {wait:1200};},
    c=>{
     const a=c.marks['before-second-press'],b=c.marks['after-second-press']=snap();
     c.findings['puck-in-hand-before-second-press']=a['puck-in-hand'];
     c.findings['puck-in-hand-after-second-press']=b['puck-in-hand'];
     c.findings['second-press-put-the-puck-away']=a['puck-in-hand']===true?b['puck-in-hand']===false:'ERROR: the puck was not in hand before the second press';
     c.findings['hand-before-second-press']=a.hand;
     c.findings['hand-after-second-press']=b.hand;
     c.findings['puck-ability-active-before-second-press']=a['puck-ability-active'];
     c.findings['throw-running-before-second-press']=a['throw-running'];
     c.findings['throw-state-before-second-press']=a['throw-state'];
     c.findings['throw-running-after-second-press']=b['throw-running'];
     c.findings['throw-state-after-second-press']=b['throw-state'];
     c.findings['puck-ability-active-after-second-press']=b['puck-ability-active'];
    }]],
   ['swap-in-hand',[
    c=>{press(PUCK,60,c,'puck');return {until:()=>moment()!==null,cap:1500};},
    (c,w)=>{
     const caught=moment(),at=c.marks['at-swap-press']=snap(),pawn=pawnNow();
     c.findings['moment-at-swap-press']=caught||'none';c.findings['ms-to-moment']=w.ms;
     c.findings['puck-in-hand-at-swap-press']=at['puck-in-hand'];
     c.findings['puck-pending-at-swap-press']=q(()=>{const v=pawn.PendingPrimaryItem;if(v===undefined)throw Error('the pawn has no such member');return v===puckOf(pawn);});
     c.findings['throw-running-at-swap-press']=at['throw-running'];
     c.findings['throw-state-at-swap-press']=at['throw-state'];
     c.findings['puck-ability-active-at-swap-press']=at['puck-ability-active'];
     c.findings['pressed-before-aiming']=caught!==null&&caught!=='aiming';
     c.findings['swap-pressed']=caught!==null;
     // No moment at all (the puck never came): nothing is pressed, there is nothing to learn from a bare swap.
     if(caught===null)return;
     startWatch();press(SWAP,60,c,'swap');
     return {wait:3000};
    },
    c=>{endWatch(c.findings,'swap');c.marks['3s-after-swap-press']=snap();}]],
   ['swap-in-aim',[
    c=>{press(PUCK,60,c,'puck');return {until:aiming,cap:2500};},
    // No aim (the puck never came, or the throw never reached Targeting): no swap is pressed, the case has no answer.
    (c,w)=>{c.findings['aiming-seen']=w.met;c.findings['swap-pressed']=w.met;if(!w.met){c.skip=true;return;}return {wait:300};},
    c=>{if(c.skip)return;c.marks['aiming']=snap();startWatch();press(SWAP,60,c,'swap');return {wait:1000};},
    c=>{
     if(c.skip)return;
     endWatch(c.findings,'swap-during-aim');
     c.marks['1s-after-swap-press']=snap();
     c.findings['puck-in-hand-before-cancel']=puckInHand();
     startWatch();press(CANCEL,60,c,'cancel');
     return {until:()=>!puckInHand(),cap:1500};
    },
    (c,w)=>{if(c.skip)return;c.findings['cancel-put-the-puck-away']=w.met;return {wait:3000};},
    c=>{if(c.skip)return;endWatch(c.findings,'swap-after-cancel');c.marks['3s-after-cancel']=snap();}]]
  ];
  // Putting back: only original actions, each only if needed. The puck goes away first, and the
  // 1.2 s after that are watched too: a swap press the puck had blocked may be replayed just then.
  const swapIdle=()=>swapNow().running!==true;
  const home=()=>pawnNow()===self.setup.pawn&&swapIdle();
  const away=()=>!puckInHand();
  const RESTORE=[
   c=>{c.restore={steps:[]};return {until:swapIdle,cap:PUT.swapEnd};},
   (c,w)=>{
    c.restore['swap-ended']=w.met;
    if(puckInHand()){c.restore.steps.push('cancel');startWatch();press(CANCEL,60,c,'put-away');return {until:away,cap:PUT.putAway};}
    c.restore['swap-after-put-away-started']='not applicable: the puck was already out of the hand';
   },
   c=>{if(self.watch)return {wait:PUT.replayWatch};},
   c=>{endWatch(c.restore,'swap-after-put-away');return {until:swapIdle,cap:PUT.swapEnd2};},
   c=>{if(pawnNow()!==self.setup.pawn){c.restore.steps.push('swap-back');press(SWAP,60,c,'swap-back');return {until:home,cap:PUT.swapBack};}},
   c=>{if(pawnNow()!==self.setup.pawn)return {until:swapIdle,cap:PUT.swapSettle};},
   c=>{if(pawnNow()!==self.setup.pawn){c.restore.steps.push('swap-back-again');press(SWAP,60,c,'swap-back-again');return {until:home,cap:PUT.swapBackAgain};}},
   c=>{c.restore['body-restored']=pawnNow()===self.setup.pawn;if(puckInHand()){c.restore.steps.push('cancel-again');press(CANCEL,60,c,'put-away-again');return {until:away,cap:PUT.putAwayAgain};}},
   // The item held at the start, taken again with its own equip action if another one is in hand.
   c=>{if(pawnNow()===self.setup.pawn&&handOf(pawnNow())!==self.setup.base&&self.setup.baseAction){c.restore.steps.push('base-item');press(self.setup.baseAction,60,c,'base-item');return {until:()=>handOf(pawnNow())===self.setup.base,cap:PUT.baseItem};}},
   c=>{c.restore['puck-away']=!puckInHand();c.restore['item-as-at-start']=handOf(pawnNow())===self.setup.base;return {wait:PUT.settle};},
   // The sight: read, read again a moment later, and only if it is up and not already falling, one AltFire press.
   c=>{const ads=adsNow();c.restore['ads-frac']=ads;c.restore['ads-at-start']=self.setup.ads;c.restore['aim-back-pressed']=false;c.restore['aim-dropped']=null;
    if(typeof ads==='number'&&!sightDown(ads)){c.sightSeen=ads;return {wait:PUT.aimLook};}},
   c=>{
    if(c.sightSeen===undefined)return;
    const ads=adsNow();c.restore['ads-frac-before-aim-back']=ads;
    if(typeof ads==='number'&&!sightDown(ads)&&ads>=c.sightSeen-0.01){c.restore.steps.push('aim-toggle-back');c.restore['aim-back-pressed']=true;press(AIM,90,c,'aim-back');}
    return {wait:PUT.aimBack};
   },
   c=>{
    if(c.sightSeen===undefined)return;
    const ads=adsNow();c.restore['ads-frac-after-aim-back']=ads;
    c.restore['aim-dropped']=c.restore['aim-back-pressed']?sightDown(ads):null;
   },
   c=>{c.marks['after-restore']=snap();const b=base();c.restore.base=b===true?'as before':b;if(b!==true){c['left-behind']=b;stop('could-not-restore');}return {wait:PUT.last};}
  ];
  const program=()=>{
   const list=[];
   let start=null;
   // The still-view check: a view that cannot be read stops the run; nothing is pressed without the check.
   list.push({fn:()=>{try{start=view();}catch(e){fail(e);stop('view-unreadable');return;}return {wait:450};}});
   list.push({fn:()=>{let moved=true;try{moved=turned(view(),start,0.02)||keyDown();}catch(e){fail(e);stop('still-check-failed');return;}if(moved)stop('player-active-before-start');}});
   for(const pair of CASES){
    const c={name:pair[0],ran:false,why:'',marks:{},presses:[],findings:{},restore:null};
    self.cases.push(c);
    list.push({c:c,fn:()=>{
     const b=base();
     if(b!==true){c.why='base not met: '+b;stop('could-not-start-case');return;}
     if(keyDown()){c.why='a movement key is down';stop('player-input-detected');return;}
     c.ran=true;c.began=now();c.marks.before=snap();
    }});
    for(const fn of pair[1])list.push({c:c,fn:fn});
    for(const fn of RESTORE)list.push({c:c,fn:fn});
    list.push({c:c,fn:()=>{c.ended=now();}});
   }
   return list;
  };

  // ---- rows
  const row=()=>{
   const pawn=pawnNow(),hand=handOf(pawn),t=throwOf(pawn),sw=swapNow();
   let down=0;
   if(self.held.has(PUCK))down|=1;if(self.held.has(SWAP))down|=2;if(self.held.has(CANCEL))down|=4;if(self.held.has(AIM))down|=8;
   return [self.current?self.cases.indexOf(self.current):-1,0,intern(kindof(hand)),isPuck(hand)?1:0,
    t.ability?flag(()=>t.ability.bIsActive):null,t.machine?flag(()=>t.machine.IsActive()):null,
    t.machine?intern(String(read(()=>t.machine.GetCurrentStateName()))):null,
    sw.running===null?null:(sw.running?1:0),sw.name===null?null:intern(sw.name),bodyIndex(pawn),
    heldNow(pawn,PUCK),heldNow(pawn,SWAP),down,read(()=>ps.GetActiveRedeployActor())?1:0];
  };

  // ---- the tick
  const letGo=()=>{releaseAll();for(const record of self.presses)if(record['up-ms']===null)record['up-ms']=now();};
  const underWay=c=>!!c&&c.ran===true&&c.ended===undefined;
  const stop=why=>{
   if(!self.running)return;
   self.running=false;self.why=why;self.ended=Date.now();
   if(self.timer!==null){try{clearInterval(self.timer);}catch(e){}self.timer=null;}
   letGo();
   self.watch=null;self.waiting=null;
   try{self.queuedAtEnd=queuedNow();}catch(e){self.queuedAtEnd=bad(e);}
   // An end inside a case: nothing was put back. Said on the case, with what the base reads now.
   const c=self.current;
   if(why!=='finished'&&underWay(c)&&!c['left-behind']){
    let b;
    try{b=base();}catch(e){b=bad(e);}
    c['left-behind']='the run ended ('+why+') inside this case and nothing more was put back; the base now: '+(b===true?'as before':b);
   }
  };
  self.stop=stop;
  // The soft end: no further case; a case under way goes straight to its putting back, then the run ends.
  const windDown=why=>{
   if(self.winding||!self.running)return;
   self.winding=why;
   const c=self.current;
   if(!underWay(c)){stop(why);return;}
   c.cut=why;
   let rest=[];
   if(c.restore){for(let i=self.at;i<self.program.length&&self.program[i].c===c;i++)rest.push(self.program[i]);}
   else{
    letGo();self.watch=null;self.waiting=null;self.answer=null;
    rest=RESTORE.map(fn=>({c:c,fn:fn}));
    rest.push({c:c,fn:()=>{c.ended=now();}});
   }
   rest.push({fn:()=>stop(why)});
   self.program=rest;self.at=0;
  };
  const tick=()=>{
   if(!self.running)return;
   self.ticks++;
   const spent=Date.now()-self.began;
   if(spent>RUN_CAP){stop(self.winding?'time-cap-while-putting-back':'time-cap');return;}
   if(spent>SOFT_CAP&&!self.winding){windDown('time-cap');if(!self.running)return;}
   if(LibGameplay.GetPlayerController(GWorld,0)!==pc){stop('controller-changed');return;}
   const wall=Date.now();
   for(const pair of Array.from(self.held.entries())){
    if(wall>=pair[1].until)release(pair[0]);
   }
   sampleHeld();
   feedWatch();
   if(self.rows.length<ROW_CAP){
    const r=row(),key=r.join(',');
    if(key!==self.lastKey){self.lastKey=key;r[1]=now();self.rows.push(r);}
   }else self.dropped++;
   // The program: run steps until one asks to wait.
   for(let guard=0;guard<40&&self.running;guard++){
    if(self.waiting){
     const w=self.waiting,spent=Date.now()-w.since;
     if(w.until){
      let met=false;
      try{met=!!w.until();}catch(e){fail(e);}
      if(!met&&spent<w.cap)return;
      self.answer={met:met,ms:spent};
     }else{
      if(spent<w.wait)return;
      self.answer={met:true,ms:spent};
     }
     self.waiting=null;
    }
    if(self.at>=self.program.length){stop('finished');return;}
    const step=self.program[self.at++];
    self.current=step.c||null;
    let asked=null;
    // A step outside a case (the still-view check, the end) that throws stops the run; inside a case it is said on the case.
    try{asked=step.fn(step.c,self.answer||{met:true,ms:0});}catch(e){fail(e);if(step.c)step.c.error=bad(e);else{stop('step-threw');return;}}
    self.answer=null;
    if(asked&&self.running)self.waiting=Object.assign({since:Date.now()},asked);
   }
  };

  self.begin=()=>{
   const pawn=pawnNow();
   if(!pawn)return {started:false,error:'ERROR: no body in control'};
   if(typeof input!=='function')return {started:false,error:'ERROR: engine test input unavailable'};
   const pawns=bodies(),hand=handOf(pawn),puck=puckOf(pawn);
   const swaps=[];
   pawns.forEach((body,i)=>{
    try{
     for(const spec of body.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items)for(const ability of spec.ReplicatedInstances){
      if(!String(ability).startsWith('[GA_Swap_C_'))continue;
      const machine=ability.SwapSM;
      if(machine&&typeof machine.IsActive==='function')swaps.push({body:i,machine:machine});
     }
    }catch(e){fail(e);}
   });
   let baseAction='';
   if(hand){const v=read(()=>pawn.GetItemEquipInputName(hand));baseAction=v&&String(v)!=='None'?String(v):'';}
   self.setup={pawn:pawn,pawns:pawns,swaps:swaps,baseAction:baseAction,base:hand,ads:null};
   self.setup.ads=adsNow();
   self.view={'in-control':label(pawn),bodies:pawns.map(label),'control-index':pawns.indexOf(pawn),hand:kindof(hand),
    'hand-equip-action-found':!!baseAction,'puck-item':label(puck),'puck-ability':label(throwOf(pawn).ability),
    'swap-machines':swaps.length,'held-getter-kind':q(()=>typeof LibSpectreGameplay.IsPlayerActionHeld),
    'ads-at-start':self.setup.ads,
    caps:{'soft-ms':SOFT_CAP,'hard-ms':RUN_CAP,'restore-worst-ms':RESTORE_WORST,'tick-slack-ms':TICK_SLACK,'fits':SOFT_CAP+RESTORE_WORST+TICK_SLACK<=RUN_CAP},
    next:q(()=>label(ps.GetNextUncontrolledAvatar()))};
   if(!puck)return {started:false,error:'ERROR: the body in control has no item in the puck slot',setup:self.view};
   // Without a swap machine a swap under way or queued could not be seen, and the putting back could not wait for one.
   if(!swaps.length)return {started:false,error:'ERROR: no swap machine found on the bodies',setup:self.view};
   const b=base();
   if(b!==true)return {started:false,error:'ERROR: base not met: '+b,setup:self.view};
   self.program=program();self.at=0;self.began=Date.now();self.running=true;
   self.timer=setInterval(()=>{try{tick();}catch(e){fail(e);}},1);
   return {started:true,cases:CASES.map(p=>p[0]),setup:self.view};
  };
  self.report=()=>{
   const ms=self.began?(self.running?Date.now():self.ended)-self.began:0;
   let b=null;
   if(self.setup){try{b=base();b=b===true?'as before':b;}catch(e){b=bad(e);}}
   return {running:self.running,why:self.why,winding:self.winding||null,'ms-running':ms,ticks:self.ticks,
    'ms-per-tick':self.ticks?Math.round(ms/self.ticks*100)/100:null,
    step:self.at,steps:self.program.length,'case':self.current?self.current.name:null,rows:self.rows.length,dropped:self.dropped,
    'row-pages':Math.ceil(self.rows.length/ROWS_PER_PAGE),
    held:Array.from(self.held.keys()).map(a=>SHORT[a]||'base-item'),'base-now':b,'releases-failed':self.unreleased,
    'swap-queued-now':self.setup?q(()=>queuedNow()):null,'swap-queued-at-end':self.running?null:self.queuedAtEnd,errors:self.errors};
  };
  self.collect=()=>({state:self.report(),setup:self.view||null,
   cases:self.cases.map(c=>({name:c.name,ran:c.ran,why:c.why,began:c.began===undefined?null:c.began,ended:c.ended===undefined?null:c.ended,
    findings:c.findings,presses:c.presses.map(pressView),restore:c.restore,cut:c.cut||null,'left-behind':c['left-behind']||null,error:c.error||null,marks:c.marks})),
   now:self.setup?snap():null,'row-pages':Math.ceil(self.rows.length/ROWS_PER_PAGE)});
  self.rowPage=n=>{
   const pages=Math.ceil(self.rows.length/ROWS_PER_PAGE);
   if(!(n>=1&&n<=pages))return {page:n,pages:pages,rows:[],'beyond-last-page':true};
   return {page:n,pages:pages,columns:COLUMNS,names:self.names,cases:self.cases.map(c=>c.name),rows:self.rows.slice((n-1)*ROWS_PER_PAGE,n*ROWS_PER_PAGE)};
  };
  return self;
 }
})();
