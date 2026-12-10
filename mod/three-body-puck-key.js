// Three bodies, stage 4: the puck key chooses between the two teammates
// (tools/pending/three-body/design.md section 6 and "Stage 4: the key"; terms in
// tools/pending/three-body/stage4/terms.md). An optional step for a test session;
// in no build and no setup list yet.
//
// The owner's words (2026-12-09): "i think you can use the same key to pull out
// your puck to cycle through the different 2 colors of pucks." So: the first
// press of the puck action (DualityEquipment) takes the puck in hand, as the
// original does; each further press while the puck is in hand and the throw is
// aiming makes the OTHER teammate the stored next body; the throw is the
// original's. MEASURED in stage 0 (stage0/results.md, the rows about a second
// press): in the original a second press with the puck out does nothing, and the
// cancel action puts the puck away. So this step takes no original use away.
//
// How a press is seen: each fixed tick, the game's own
// LibSpectreGameplay.IsPlayerActionHeld(pawn, 'DualityEquipment') for the body in
// control (bundle 10751, 10935 for 'Fire'; mod/probe/three-body-keys.js 216), and
// the step acts on the press edge. It binds no key, consumes no input, writes no
// setting and nothing of the player's saved files.
//
// The per-tick mechanism: the OnFixedTickBP delegate of the game's own state
// machines, the one the kept step mod/restore-local-swap-queue.js binds (line 59,
// removed at 62) on the same objects (each body's swap ability's SwapSM, found as
// there at 26-27). Here it is also bound on each body's puck throw machine (the
// puck ability's ThrowSM, found as mod/probe/three-body-keys.js 189 and 193 find
// it). No other per-fixed-tick delegate is used by any step of ours (grep), and
// no timer is used. One reading per fixed frame: LibFixedTick.GetCurrentFrame
// (mod/probe/frame-rate-start.js 23) keeps a second machine's call in the same
// frame from reading twice. NOT ESTABLISHED: whether a machine's OnFixedTickBP is
// called while that machine is not running. Every tick at which a choice can be
// counted has the throw machine running (in Targeting), and every tick during a
// swap has a swap machine running, so those are seen either way. A press made
// while neither runs is seen at the first tick a machine runs again (the puck
// taken out starts the throw machine), with no reading of the tick before it
// ('unobserved-before'); a tap that ends before that tick is not seen at all.
//
// A press counts as a choice only if at the tick before it the puck was in hand
// and the throw machine was in Targeting, no swap machine was running, the HUD
// store's two swap flags read false, and no redeploy was registered or in
// progress; then chooseOther(ps), whose refusals are those of the checked
// operation 'choose' of mod/probe/three-body-choice.js. Otherwise it is counted
// under 'ignored' by reason (not-in-hand, not-aiming, swap, redeploy, other) and
// nothing is done.
//
// With other than three bodies the step attaches nothing and replies installed
// false with the reason: the puck key and the swap key then behave exactly as
// today. global.threeBodyPuckKey holds report() and dispose(); installing again
// disposes the earlier one first. Labels are lower-case and hyphenated on purpose:
// the engine rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const PUCK='DualityEquipment',PUCK_SLOT=32,AIM_STATE='Targeting',GAP_RESET=30;
 const REASONS=['not-in-hand','not-aiming','swap','redeploy','other'];
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,80);}catch(e){return '?';}};
 const reply={step:'three-body-puck-key',version:1};
 // The earlier one first, whatever this install then finds.
 try{
  const previous=global.threeBodyPuckKey;
  if(previous&&typeof previous.dispose==='function'){previous.dispose('installed again');reply['disposed-earlier']=true;}
 }catch(e){reply['disposed-earlier']=bad(e);}
 const ignored={};for(const r of REASONS)ignored[r]=0;
 const S={installed:false,active:false,why:'',bodies:null,attached:[],presses:0,choices:0,ignored:ignored,
  'unobserved-before':0,ticks:0,'frames-read':0,errors:0,'last-error':null,'last-choice':null,'last-refusal':null,
  'list-not-restored':0,halted:null,prev:null,lastFrame:null};
 const fail=(where,e)=>{try{S.errors++;S['last-error']=where+': '+bad(e);}catch(x){}};
 let pc=null,ps=null,pawns=[],puckOf=new Map(),bindings=[];
 const inert=why=>{
  S.why=why;
  global.threeBodyPuckKey=api;
  return JSON.stringify(Object.assign(reply,{installed:false,why:why,bodies:S.bodies,attached:[]}));
 };

 // ---- the choice: the checked operation 'choose' of mod/probe/three-body-choice.js (lines 61-130), the same
 // refusals and the same care to put the list back. If stage 3 answers otherwise, only this function changes.
 function chooseOther(ps){
  const idsOf=states=>states.map(st=>st?st.getAvatarId():null);
  const swapState=()=>{
   const row=Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps);
   if(!row)return {inProgress:'ERROR: no player store whose owner is the local player state',pending:null};
   return {inProgress:read(()=>row.isSwapInProgress),pending:read(()=>row.isSwapPending)};
  };
  const look=()=>{
   const states=Array.from(ps.AvatarStates);
   const pawn=pc.K2_GetPawn(),next=ps.GetNextUncontrolledAvatar();
   const ps_=states.map(st=>st?st.getPawn():null);
   let sw;try{sw=swapState();}catch(e){sw={inProgress:bad(e),pending:null};}
   return {states:states,count:states.length,ids:idsOf(states),alive:ps_.map(p=>p?!!p.IsAlive():null),
    control:ps_.findIndex(p=>!!p&&p===pawn),next:ps_.findIndex(p=>!!p&&p===next),
    redeployActor:ps.GetActiveRedeployActor()!==null,redeploying:!!ps.IsRedeployInProgress(),
    swapInProgress:sw.inProgress,swapPending:sw.pending};
  };
  const B=look(),out={chosen:false,reason:null,refused:null,before:{'in-control-index':B.control,'next-index':B.next}};
  const why=[];let reason=null;
  if(B.redeployActor){why.push('a redeploy actor is registered');reason=reason||'redeploy';}
  if(B.redeploying){why.push('a redeploy is in progress');reason=reason||'redeploy';}
  if(B.swapInProgress!==false){why.push('a swap is in progress or its state is not readable');reason='swap';}
  if(B.swapPending!==false){why.push('a swap is pending or its state is not readable');reason='swap';}
  if(B.count!==3)why.push('not three bodies');
  if(B.control<0)why.push('the body in control is not in the list');
  if(B.next<0)why.push('the next body is not in the list');
  if(B.next>=0&&B.next===B.control)why.push('the next body is the body in control');
  if(why.length){out.refused=why.join('; ');out.reason=reason||'other';return out;}
  const c=B.control,n=B.next,o=[0,1,2].find(i=>i!==c&&i!==n),S0=B.states;
  out.asked={'other-index':o,'other-alive':B.alive[o]};
  const p1=(c+1)%3,p2=(c+2)%3;
  const changed=S0.slice();changed[p1]=S0[o];changed[p2]=S0[n];
  const differs=o!==p1;
  const w={'list-written':differs,'order-written':null,called:false,threw:null,'order-restored':null};
  try{
   if(differs){ps.AvatarStates=changed;w['order-written']=idsOf(Array.from(ps.AvatarStates));}
   ps.UpdateNextAvatarState();
   w.called=true;
  }catch(e){w.threw=bad(e);}
  finally{
   if(differs){try{ps.AvatarStates=S0;w['order-restored']=idsOf(Array.from(ps.AvatarStates));}catch(e){w['order-restored']=bad(e);}}
  }
  out.write=w;
  const A=look();
  out.after={'in-control-index':A.control,'next-index':A.next};
  out['list-took-the-write']=differs?JSON.stringify(w['order-written'])===JSON.stringify(idsOf(changed)):null;
  out['order-as-before']=JSON.stringify(A.ids)===JSON.stringify(B.ids);
  out['in-control-unchanged']=A.control===c;
  out.chosen=A.next===o&&out['order-as-before']&&out['in-control-unchanged'];
  if(!out.chosen)out.reason='other';
  return out;
 }

 // ---- readings for the tick (getters only)
 const swapRunning=()=>bindings.some(b=>b.kind==='swap'&&read(()=>b.machine.IsActive())===true);
 const hudSwap=()=>{
  try{
   const row=Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps);
   if(!row)return true;
   return row.isSwapInProgress!==false||row.isSwapPending!==false;
  }catch(e){return true;}
 };
 const throwMachineOf=pawn=>{
  const item=puckOf.get(pawn);
  if(!item)return null;
  const ability=read(()=>item.GetPrimaryAbilityInstance());
  return ability?read(()=>ability.ThrowSM):null;
 };
 const reading=(frame,pawn,held)=>{
  const hand=read(()=>pawn.GetPrimaryEquippedItem());
  const machine=throwMachineOf(pawn);
  const running=!!machine&&read(()=>machine.IsActive())===true;
  return {frame:frame,held:held,'in-hand':!!hand&&read(()=>hand.GetSlot())===PUCK_SLOT,
   'throw-state':running?String(read(()=>machine.GetCurrentStateName())):null,
   swap:swapRunning()||hudSwap(),
   redeploy:read(()=>ps.GetActiveRedeployActor())!==null||read(()=>ps.IsRedeployInProgress())===true};
 };
 const reasonOf=before=>{
  if(before.swap)return 'swap';
  if(before.redeploy)return 'redeploy';
  if(!before['in-hand'])return 'not-in-hand';
  if(before['throw-state']!==AIM_STATE)return 'not-aiming';
  return null;
 };
 const halt=why=>{S.halted=why;detach();S.active=false;};
 function onPress(before,now){
  S.presses++;
  let reason;
  if(before===null){
   // No reading of the tick before: no machine of ours ran then, so the throw was not aiming.
   S['unobserved-before']++;
   reason=now.swap?'swap':(now.redeploy?'redeploy':(now['in-hand']&&now['throw-state']===AIM_STATE?'not-aiming':'not-in-hand'));
  }else reason=reasonOf(before);
  if(reason){S.ignored[reason]++;return;}
  let r;
  try{r=chooseOther(ps);}catch(e){fail('choose',e);S.ignored.other++;return;}
  if(r.write&&r['order-as-before']===false){
   S['list-not-restored']++;S.ignored.other++;
   S['last-refusal']='the list is not as before after the choice: '+JSON.stringify(r.write).slice(0,200);
   halt('the list of bodies was not put back');
   return;
  }
  if(r.chosen){
   S.choices++;
   S['last-choice']={press:S.presses,frame:now.frame,from:r.before['next-index'],to:r.after['next-index'],
    'in-control-index':r.before['in-control-index'],'list-written':r.write['list-written']};
   return;
  }
  const k=REASONS.includes(r.reason)?r.reason:'other';
  S.ignored[k]++;
  S['last-refusal']=r.refused||('not chosen: '+JSON.stringify({after:r.after,write:r.write,took:r['list-took-the-write']}).slice(0,200));
 }
 const tick=()=>{
  try{
   if(!S.active)return;
   const frame=read(()=>LibFixedTick.GetCurrentFrame(GWorld));
   if(typeof frame==='number'){S['frames-read']++;if(frame===S.lastFrame)return;S.lastFrame=frame;}
   if(LibGameplay.GetPlayerController(GWorld,0)!==pc)return;
   S.ticks++;
   const pawn=pc.K2_GetPawn();
   const held=LibSpectreGameplay.IsPlayerActionHeld(pawn,PUCK)===true;
   const now=reading(frame,pawn,held);
   const prev=S.prev;
   const numbered=!!prev&&typeof frame==='number'&&typeof prev.frame==='number';
   // The reading before counts as "the tick before" only when it is of the frame before. With no frame number to go
   // by it never does: the last reading may be from before a gap in which no machine ran (the puck put away while
   // aiming, then taken out again), and taking it as the tick before would turn that take-out press into a choice.
   const contiguous=numbered&&prev.frame===frame-1;
   // The latch holds across a short gap (one press seen on both sides of it is one press); after a long one it is reset.
   const wasHeld=!!prev&&prev.held&&(!numbered||frame-prev.frame<=GAP_RESET);
   if(held&&!wasHeld)onPress(contiguous?prev:null,now);
   S.prev=now;
  }catch(e){fail('tick',e);}
 };

 // ---- attach, detach, report
 function detach(){
  for(const b of bindings){
   try{if(!UJavascriptLibrary.IsPendingKill(b.machine))b.machine.OnFixedTickBP.Remove(b.fn);}catch(e){fail('detach',e);}
  }
  bindings=[];S.attached=[];
 }
 function report(){
  const r={installed:S.installed,active:S.active,why:S.why,bodies:S.bodies,attached:S.attached.slice(),presses:S.presses,choices:S.choices,
   ignored:Object.assign({},S.ignored),'unobserved-before':S['unobserved-before'],ticks:S.ticks,'frames-read':S['frames-read'],
   errors:S.errors,'last-error':S['last-error'],'last-choice':S['last-choice'],'last-refusal':S['last-refusal'],
   'list-not-restored':S['list-not-restored'],halted:S.halted};
  // After a new range entry the old world's objects are dead: say so, read nothing of them.
  let current=false;
  try{current=!!pc&&LibGameplay.GetPlayerController(GWorld,0)===pc;}catch(e){current=false;}
  r['world-current']=current;
  try{r['machines-alive']=bindings.filter(b=>!UJavascriptLibrary.IsPendingKill(b.machine)).length;}catch(e){r['machines-alive']=bad(e);}
  if(!current&&S.installed)r.note='the range this step was installed in is gone (a new range entry or none): it reads nothing';
  return r;
 }
 function dispose(why){
  S.active=false;
  detach();
  if(why&&!S.halted)S.halted=String(why).slice(0,120);
  if(global.threeBodyPuckKey===api)global.threeBodyPuckKey=null;
 }
 const api={report:report,dispose:dispose,chooseOther:ps_=>chooseOther(ps_)};

 try{
  pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
   return inert('original standalone range required');
  ps=pc.PlayerState;
  const states=Array.from(ps.AvatarStates);
  const expected=read(()=>LibGameplay.GetGameState(GWorld).GetMaxAvatarsPerPlayer());
  S.bodies=states.length;
  if(states.length!==3||expected!==3)return inert('not three bodies (list '+states.length+', game '+expected+'): nothing attached');
  pawns=states.map(st=>st?st.getPawn():null);
  if(pawns.some(p=>!p)||new Set(pawns).size!==3||!pawns.includes(pc.K2_GetPawn()))return inert('the three bodies are not complete');
  const found=[];
  for(const pawn of pawns){
   const swaps=[];
   for(const spec of pawn.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items)
    for(const instance of spec.ReplicatedInstances)if(String(instance).startsWith('[GA_Swap_C_'))swaps.push(instance);
   if(swaps.length!==1)return inert('expected one original swap ability per body');
   const item=Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems).find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null;
   if(!item)return inert('a body has no item in the puck slot');
   puckOf.set(pawn,item);
   const throwMachine=throwMachineOf(pawn);
   if(!throwMachine)return inert('a body has no puck throw machine');
   found.push({kind:'swap',machine:swaps[0].SwapSM,body:pawns.indexOf(pawn)},{kind:'throw',machine:throwMachine,body:pawns.indexOf(pawn)});
  }
  if(found.some(f=>!f.machine||typeof f.machine.IsActive!=='function'))return inert('a state machine is missing');
  S.active=true;
  try{
   for(const f of found){
    const fn=()=>tick();
    f.machine.OnFixedTickBP.Add(fn);
    bindings.push({kind:f.kind,machine:f.machine,fn:fn,body:f.body});
    S.attached.push(f.kind+'-'+f.body+':'+label(f.machine));
   }
  }catch(e){S.active=false;detach();return inert('attach failed: '+bad(e));}
  S.installed=true;
  global.threeBodyPuckKey=api;
  return JSON.stringify(Object.assign(reply,{installed:true,bodies:3,
   'attached-to':'OnFixedTickBP of each body\'s swap machine and puck throw machine, one reading per fixed frame',
   attached:S.attached.slice()}));
 }catch(e){S.active=false;detach();return inert('install failed: '+bad(e));}
})();
