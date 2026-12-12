// Three bodies, the puck key, version 4 (a candidate; in no build; stage 13 puts it into the three-body setup list by
// a patch, tools/pending/three-body/stage13, in the place of version 3, mod/candidate/three-body-puck-key-2.js, which
// stays as it is). Version 4 is version 3 with a ninth mode cancel-early-ask as its default, its check text naming
// version 4 (see 'Version 4' at the end of these words). What follows is version 3's text:
// Three bodies, the puck key, version 3 (a candidate; in no build; stage 12 puts it into the three-body setup list
// by a patch, tools/pending/three-body/stage12): the key step of mod/three-body-puck-key.js (version 1, unchanged)
// plus a replay of the game's own pull-out of the puck at a counted choice. The owner's words (2026-12-11): "make sure
// there is the animation of pulling out the puck when you switch puck colors like you are pulling out a different
// puck". The lead's design D1-D4 (stage 11), D1 and D1b (stage 12). Version 3 is version 2 with the default mode
// cancel, the install reply's check field and the eighth mode cancel-early (see 'Version 3' below the words).
//
// Everything of version 1 holds here unchanged (its comments are not repeated; read mod/three-body-puck-key.js 1-49):
// the press is the edge of LibSpectreGameplay.IsPlayerActionHeld(pawn,'DualityEquipment') read on the OnFixedTickBP of
// each body's swap and puck throw machines, one reading per fixed frame; a press counts only when the tick before had
// the puck in hand, the throw in Targeting, no swap and no redeploy; chooseOther is version 1's, line for line. With
// mode none this step does exactly what version 1 does.
//
// What is added: at a counted press, a replay in one of eight modes (labels; the default is cancel):
//   none           choose, nothing else (version 1).
//   montage        choose; then start again, from their start, the montages Targeting plays (bundle 16267-16274:
//                  the ability's FirstPersonThrowMontage and ThirdPersonThrowMontage, and EquippedItemThrowMontages),
//                  by the calls the bundle makes for montages of an ability state (bundle 2507, 2515, 2510 and 2518):
//                    pawn.GetMesh1P().AnimScriptInstance.Montage_Play(m,1,1,0,false)   (bundle 2507)
//                    pawn.Mesh.AnimScriptInstance.Montage_Play(m,1,1,0,false)          (bundle 2515)
//                    item.PlayEquippableMontage(m,m.GetPlayLength(),1,0,false)         (bundle 2510, 2518; the item's
//                    first-person montage when pawn.IsFirstPerson(), else its third-person one, as bundle 2505-2519)
//                  The ability is the state's abilityProps (bundle 76332-76334: StateMachine.OwnerAbility). No state
//                  is changed. If one montage cannot be read, none is played and the reason is recorded. Targeting's
//                  own operation (Pawn1P3PMontageOperation) is native; that it plays both meshes is INFERRED.
//   equip          choose; then pawn.EquipItemBySlot(32) with the puck in hand (bundle 19581, the swap's own call; the
//                  game makes it only when the hand does NOT hold slot 32 (19580): with the puck in hand it has no
//                  precedent in the bundle).
//   holster        (1) the game's put-away: pawn.HolsterItem(item,false,false) (bundle 32832, the same form on an
//                  ability's own item; 72896 with the operation's flags); (2) wait until the hand no longer holds the
//                  puck item, at most 1000 ms; (3) choose, so the old colour goes away and the new one comes out;
//                  (4) pawn.EquipItemBySlot(32) (bundle 19581); (5) wait until the puck item is in hand and its throw
//                  machine is running in Targeting, at most 2000 ms.
//   cancel         the same with the ability's own ability.K2_CancelAbility() as step (1) (bundle 76353, the
//                  Targeting state's cancelAbility(), bound to AbilityCancel at 16264-16266).
//   holster-first, cancel-first   the same with item.SetHasBeenEquipped(false) right before step (4) (bundle 72895,
//                  the holster operation's switch for the first raise, set false when bForceFirstRaise, 19274).
//   cancel-early   (version 3, D1b; never the default) cancel's step (1); then, at the first look that sees the cancel
//                  taken effect (the puck's throw machine IsActive() false, or its ability's bIsActive false) while
//                  the puck is still the item in hand, pawn.EquipItemBySlot(32) at once (the early ask). The choice
//                  once, at the first look where the put-away is over: the hand no longer holds the puck ('hidden'),
//                  or, after the early ask, the puck's draw has begun ('drawn': the puck item's GetCurrentState() is
//                  3, or its GetItemEquipProgress() is lower than at the look before; 3 is the value the watcher read
//                  while the puck was drawn in threebody11, 2 while it was put away: the meaning is INFERRED), or at
//                  the end ('back'). When the hand holds another item than the puck (or none), the ask is made again
//                  once, as cancel makes it (the again ask). Done when the puck is in hand and its throw machine in
//                  Targeting after the cancel took effect (seen, or the hand having left the puck). The limits:
//                  1000 ms for the cancel to take effect (or the hand to leave the puck), then 2000 ms from the last
//                  ask; at a stall the choice is made if not yet made and nothing more is called. What the game does
//                  with the early ask is not known.
// The bundle has no declaration of these routines, only calls: the meaning of each argument is NOT READ. For
// Montage_Play the order (montage, rate, return-value type, start position, stop all) is UE 4.27's (INFERRED), and
// HolsterItem's (item, skip-animation, skip-first-raise) is read from the names the holster operation passes (72896).
// Which montage, sound or effect the native code plays on these calls is not established: a run must measure it.
// In montage and equip the choice is made at the press and the replay then waits, at most 2000 ms, for the puck in
// hand and Targeting. The two limits are chosen, not measured; they only bound a failure. Step (2) out of time:
// choose all the same (a counted press never loses its meaning), record stalled 'away', end. Step (5) out of time:
// record stalled 'draw', end, call nothing more: the player has what the game left and the puck key works as the
// original's. Every call is caught; an exception ends the replay the same way (the choice made if not yet made, at
// the press when it is step (1)'s) and is recorded. A swap or a redeploy seen during a replay, or the body in control
// changing, ends it at once ('interrupted'): the choice, if not yet made, is asked and is refused as version 1
// refuses it during a swap or redeploy; nothing more is called.
//
// Where the first call is made (the lead's W4, stage 11): never inside a machine's tick callback. The fixed tick that
// sees the press (an OnFixedTickBP callback of the body's throw machine or a swap machine) only starts the replay and
// its timer and, in montage and equip, makes the choice there exactly as version 1 makes it; nothing but what version 1
// calls is called in a tick callback. The timer's first look makes the replay's first game call (HolsterItem,
// K2_CancelAbility, EquipItemBySlot or the montages). A replay that ends inside the press tick (its timer could not
// be set, or the choice halted the step) looks nothing up again there (no rebind). The report's milliseconds are
// still counted from the press (the tick that saw it).
// The montage pick per mesh: the bundle plays the pawn's first-person OR third-person montage by IsFirstPerson()
// (2505-2519); here both pawn montages are started, as Targeting's operation is configured with both (16268-16270).
// When: during a replay only, one timer (setInterval 1 ms) with one look per engine frame (LibSystem.GetFrameCount),
// as mod/three-body-colours.js 30-38 and 369-391; started at the press, cleared at the end. No timer otherwise.
// Further presses during a replay (edges seen by the timer's looks) are counted under the ignored reason 'replay' and
// do nothing; the fixed ticks then count none. One counted press makes at most one choice. After a replay a key still
// held does not count as a new press: a press counts again only after a reading of the key released. At the end of
// every replay the body's throw machine is looked up again (its puck item from the inventory, as at install); if it
// is not the object bound, the binding moves to it ('rebound'). dispose() ends a replay (nothing more is called) and
// clears the timer and every binding.
//
// Words (global.scriptStageWord; the runner sets one before every script stage). Only its own words are taken and
// cleared; any other word (a stale one of another probe included) is left as it is and changes nothing here:
//   (none, or a word not its own)   install with the default mode (cancel; version 4: cancel-early-ask).
//   pullout-<mode>                  install with that mode.
//   key-state                       reply the report of the key step installed in this world (version 1 to 4)
//                                   without installing; with none installed in this world, install with the default.
// Installing again disposes the earlier one first (a replay of it ends). With other than three bodies the step is
// inert exactly as version 1. Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names in
// script text, string literals included. A reply stays under 6,900 bytes.
//
// Version 3 (stage 12). What session threebody11 (2026-12-11) measured, in the first body (logs/threebody11-readings.txt):
// holster, version 2's default, ended every replay 'stalled-away' after 1,000 ms (HolsterItem did not take the puck
// out of the hand; the colour changed a second late, no pull-out); cancel met every criterion c1 to c6 (trials caa,
// cab; the replay done 138 and 185 ms after the press; the arms played the baseline take-out montage from 0.011 s and
// the equip progress rose from 0.02 to 1); the one flaw seen in a film: for two pictures the pistol in hand (the item
// in hand from 112 to 160 ms in caa) between the put-away and the new pull-out. So the default is cancel; cancel-early
// is there to find out in one launch whether that short show of the pistol can be avoided. Not established for cancel:
// the second body, the second range entry, the throw after a cancel replay, close presses, the setup installing it.
// The install reply carries "check":"three-body-puck-key:3:<mode>:installed" when, and only when, it installed
// (installed true); the start's setup looks for the cancel one (D1, D3). No other behaviour of version 2 is changed.
//
// Version 4 (stage 13). What session threebody12 (2026-12-11) measured of cancel-early in its two trials x1 and x2
// (logs/threebody12-readings.txt, the timelines of x1 and x2): no other item than the puck came into the hand; the
// put-away showed at one look (the puck item's state 2, equip progress 0.033 in x1, the throw machine inactive); at
// the next look the take-out montage of the arms ran again from 0.028 s with the puck item's state 3; and at that look
// the next body was still the old one, so the paint step still gave the puck the old body's picture; the choice (at
// 'drawn', below) came at that look, after the watcher had read it, and the paint followed one look later. In x1 the
// old picture stood at the new take-out's first look (42 ms after the press, equip progress 0.04), the new one from
// 49 ms. Why one look late (READ in early() below): the choice waits for the first look where the put-away is over,
// and with an early ask that look is the one where the draw is seen ('drawn'), which is a look after the game began it.
// The ninth mode cancel-early-ask (the default from version 4) is cancel-early with one change: the choice is made at
// the look of the early ask itself, right after the ask, in the same look; that look is the first look that sees the
// cancel taken effect with the puck still in hand (in x1 and x2 the look of the put-away). So the next body changes
// before the frame in which the game takes the puck out again, and the paint step (one look per frame, on its own
// timer) can show the new picture from the new take-out's first frame. Whether it does in the game depends on the order
// of the timers within a frame (not known; INFERRED: in the order they were made, the paint step's first): stage 13
// measures it frame by frame.
// Why it is safe: the ask is made first, then the choice, both only inside the early-ask branch, which is reached only
// in a replay, and a replay is started only by a counted press (onPress, as version 3); the choice is guarded by
// R.where===null as every other choice point, so a replay still makes at most one choice; a choice refused (a swap,
// a redeploy, not three bodies) is refused as version 1 refuses it and the replay goes on with the puck asked back;
// a choice that leaves the list not put back halts the step as every other choice does, after the puck was asked
// back. Every other path of cancel-early is unchanged in this mode (the 'hidden' choice when the hand leaves the puck
// before an early ask, the again ask, the stalls, the interruptions). In this mode the report names the choice 'ask'.
// The check text is "check":"three-body-puck-key:4:<mode>:installed"; the words and the eight modes of version 3 are
// unchanged ('pullout-cancel-early' still chooses at 'drawn').
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const PUCK='DualityEquipment',PUCK_SLOT=32,AIM_STATE='Targeting',GAP_RESET=30;
 const MODES=['none','montage','equip','holster','cancel','holster-first','cancel-first','cancel-early','cancel-early-ask'],DEFAULT_MODE='cancel-early-ask';
 const VERSION=4,AWAY_MS=1000,DRAW_MS=2000,LOOK_MS=1,MAX_REPLY=6900;
 const REASONS=['not-in-hand','not-aiming','swap','redeploy','other','replay'];
 // The install reply's check text (D1): made only where the install succeeds, from the version and the installed mode.
 const checkOf=m=>'three-body-puck-key:'+VERSION+':'+m+':installed';
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,80);}catch(e){return '?';}};
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const finish=o=>{
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:'three-body-puck-key',version:VERSION,error:bad(e)});}
  if(s.length>MAX_REPLY&&o.report&&o.report['last-refusal']){o.report['last-refusal']=String(o.report['last-refusal']).slice(0,60);s=ascii(JSON.stringify(o));}
  if(s.length>MAX_REPLY)s=JSON.stringify({step:'three-body-puck-key',version:VERSION,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 // ---- the words: only its own are taken and cleared
 const word=String(global.scriptStageWord||'');
 let mode=DEFAULT_MODE,own=null;
 if(word==='key-state')own=word;
 else if(word.indexOf('pullout-')===0){
  own=word;global.scriptStageWord='';
  const m=word.slice(8);
  if(!MODES.includes(m))return finish({step:'three-body-puck-key',version:VERSION,word:word,installed:null,error:'ERROR: unknown mode ('+MODES.join(', ')+')'});
  mode=m;
 }
 if(own==='key-state'){
  global.scriptStageWord='';
  const existing=global.threeBodyPuckKey;
  let r=null;
  try{r=existing&&typeof existing.report==='function'?existing.report():null;}catch(e){r=null;}
  if(r&&r.installed===true&&r['world-current']===true)
   return finish({step:'three-body-puck-key',version:VERSION,word:'key-state','installed-version':existing.version||1,report:r});
 }
 const reply={step:'three-body-puck-key',version:VERSION,mode:mode,word:own};
 // The earlier one first, whatever this install then finds.
 try{
  const previous=global.threeBodyPuckKey;
  if(previous&&typeof previous.dispose==='function'){previous.dispose('installed again');reply['disposed-earlier']=true;}
 }catch(e){reply['disposed-earlier']=bad(e);}
 const ignored={};for(const r of REASONS)ignored[r]=0;
 const S={installed:false,active:false,why:'',bodies:null,attached:[],presses:0,choices:0,ignored:ignored,
  'unobserved-before':0,ticks:0,'frames-read':0,errors:0,'last-error':null,'last-choice':null,'last-refusal':null,
  'list-not-restored':0,halted:null,prev:null,lastFrame:null,mustRelease:false,'held-through':0};
 const P={replays:0,done:0,stalled:{away:0,draw:0},interrupted:0,errors:0,rebound:0,'last-error':null,last:null};
 const fail=(where,e)=>{try{S.errors++;S['last-error']=where+': '+bad(e);}catch(x){}};
 const pfail=(where,e)=>{try{P.errors++;P['last-error']=where+': '+bad(e);}catch(x){}};
 let pc=null,ps=null,pawns=[],puckOf=new Map(),bindings=[],R=null,timer=null;
 const inert=why=>{
  S.why=why;
  global.threeBodyPuckKey=api;
  return finish(Object.assign(reply,{installed:false,why:why,bodies:S.bodies,attached:[]}));
 };

 // ---- the choice: version 1's chooseOther, line for line (mod/three-body-puck-key.js 77-128)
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

 // ---- readings for the tick (getters only), as version 1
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
 // Version 1's lines 171-187 as a function: one call, one choice at most. Returns true when chosen.
 function choose(frame){
  let r;
  try{r=chooseOther(ps);}catch(e){fail('choose',e);S.ignored.other++;return false;}
  if(r.write&&r['order-as-before']===false){
   S['list-not-restored']++;S.ignored.other++;
   S['last-refusal']='the list is not as before after the choice: '+JSON.stringify(r.write).slice(0,200);
   halt('the list of bodies was not put back');
   return false;
  }
  if(r.chosen){
   S.choices++;
   S['last-choice']={press:S.presses,frame:frame,from:r.before['next-index'],to:r.after['next-index'],
    'in-control-index':r.before['in-control-index'],'list-written':r.write['list-written']};
   return true;
  }
  const k=REASONS.includes(r.reason)?r.reason:'other';
  S.ignored[k]++;
  S['last-refusal']=r.refused||('not chosen: '+JSON.stringify({after:r.after,write:r.write,took:r['list-took-the-write']}).slice(0,200));
  return false;
 }

 // ---- the replay
 const handOf=pawn=>read(()=>pawn.GetPrimaryEquippedItem());
 const isPuck=item=>!!item&&read(()=>item.GetSlot())===PUCK_SLOT;
 const machineOfItem=item=>{const a=item?read(()=>item.GetPrimaryAbilityInstance()):null;return a?read(()=>a.ThrowSM):null;};
 const aimingWith=item=>{const m=machineOfItem(item);return !!m&&read(()=>m.IsActive())===true&&String(read(()=>m.GetCurrentStateName()))===AIM_STATE;};
 const inventoryPuck=pawn=>{
  const items=read(()=>Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems));
  return items?items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null:null;
 };
 const engineFrame=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&Number.isFinite(f)?f:null;};
 // Montage mode: read every montage first; play none if one cannot be read.
 function playMontages(pawn,item,out){
  const ab=read(()=>item.GetPrimaryAbilityInstance());
  const fp=read(()=>pawn.IsFirstPerson());
  const set=ab?read(()=>ab.EquippedItemThrowMontages):null;
  const want=[
   ['arms-first',ab?read(()=>ab.FirstPersonThrowMontage):null,m=>pawn.GetMesh1P().AnimScriptInstance.Montage_Play(m,1,1,0,false)],
   ['body-third',ab?read(()=>ab.ThirdPersonThrowMontage):null,m=>pawn.Mesh.AnimScriptInstance.Montage_Play(m,1,1,0,false)],
   ['item',set&&typeof fp==='boolean'?read(()=>fp?set.FirstPersonMontage:set.ThirdPersonMontage):null,m=>item.PlayEquippableMontage(m,m.GetPlayLength(),1,0,false)]];
  const missing=want.filter(w=>!w[1]).map(w=>w[0]);
  if(!ab)missing.unshift('ability');
  if(typeof fp!=='boolean')missing.push('first-person-unknown');
  out.montages={};
  if(missing.length){out.montages['not-played']='not readable: '+missing.join(', ');return;}
  for(const w of want){
   try{const v=w[2](w[1]);out.montages[w[0]]={montage:label(w[1]),returned:typeof v==='number'?Math.round(v*1000)/1000:null};}
   catch(e){out.montages[w[0]]={montage:label(w[1]),error:bad(e)};pfail('montage-'+w[0],e);}
  }
 }
 function rebind(pawn){
  const b=pawns.indexOf(pawn);
  const binding=bindings.find(x=>x.kind==='throw'&&x.body===b);
  if(!binding)return 'no-binding';
  const item=inventoryPuck(pawn);
  const machine=machineOfItem(item);
  if(!item||!machine||typeof read(()=>machine.IsActive)!=='function')return 'no-machine';
  if(item!==puckOf.get(pawn))puckOf.set(pawn,item);
  if(machine===binding.machine)return 'same';
  try{
   try{if(!UJavascriptLibrary.IsPendingKill(binding.machine))binding.machine.OnFixedTickBP.Remove(binding.fn);}catch(e){pfail('unbind',e);}
   const fn=()=>tick();
   machine.OnFixedTickBP.Add(fn);
   binding.machine=machine;binding.fn=fn;
   const at=S.attached.findIndex(t=>t.indexOf('throw-'+b+':')===0);
   const text='throw-'+b+':'+label(machine);
   if(at>=0)S.attached[at]=text;else S.attached.push(text);
   P.rebound++;
   return 'rebound';
  }catch(e){pfail('rebind',e);return 'ERROR';}
 }
 function startReplay(pawn,now){
  P.replays++;
  const hand=handOf(pawn);
  R={mode:mode,press:S.presses,pawn:pawn,item:hand,at:Date.now(),frame:null,phase:'call',where:null,chosen:null,
   'away-ms':null,'equip-ms':null,'back-ms':null,held:true,first:null,result:{}};
  if(mode==='cancel-early'||mode==='cancel-early-ask')R.early={seen:null,early:[],again:[],prog:null};
  S.mustRelease=true;
  const now0=now.frame;
  const callFirst=()=>{
   if(mode==='holster-first'||mode==='cancel-first'){hand.SetHasBeenEquipped(false);R.first=true;}
  };
  // In the press tick: the choice of the modes that choose at the press (as version 1), then the timer; no game call.
  if(mode==='montage'||mode==='equip'){
   R.where='press';R.chosen=choose(now0);
   if(!S.active)return endReplay('halted',true);
  }
  R.callFirst=callFirst;
  try{timer=setInterval(()=>{try{look();}catch(e){pfail('look',e);}},LOOK_MS);}
  catch(e){pfail('timer',e);timer=null;if(R.where===null){R.where='press';R.chosen=choose(now0);}return endReplay('error',true);}
 }
 // The timer's first look: the replay's first game call, out of every tick callback.
 function firstCall(t){
  const pawn=R.pawn,hand=R.item;
  try{
   if(mode==='montage'||mode==='equip'){
    R['equip-ms']=t;R.phase='draw';
    if(mode==='montage')playMontages(pawn,hand,R.result);
    else pawn.EquipItemBySlot(PUCK_SLOT);
   }else if(mode==='holster'||mode==='holster-first'){
    R.phase='away';
    pawn.HolsterItem(hand,false,false);
   }else{
    R.phase='away';
    const ab=hand.GetPrimaryAbilityInstance();
    ab.K2_CancelAbility();
   }
  }catch(e){
   pfail('start-'+mode,e);
   if(R.where===null){R.where='press';R.chosen=choose(S['last-choice-frame']);}
   return endReplay('error');
  }
 }
 function look(){
  if(!R)return;
  const f=engineFrame();
  if(f!==null){if(f===R.frame)return;R.frame=f;}
  const t=Date.now()-R.at;
  const pressFrame=S['last-choice-frame'];
  try{
   if(!S.active)return endReplay('halted');
   if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc)return endReplay('gone');
   const held=read(()=>LibSpectreGameplay.IsPlayerActionHeld(R.pawn,PUCK))===true;
   if(held&&!R.held){S.presses++;S.ignored.replay++;S.mustRelease=true;}
   R.held=held;
   if(!held)S.mustRelease=false;
   const swapNow=swapRunning()||hudSwap();
   const redeployNow=read(()=>ps.GetActiveRedeployActor())!==null||read(()=>ps.IsRedeployInProgress())===true;
   if(swapNow||redeployNow||read(()=>pc.K2_GetPawn())!==R.pawn){
    P.interrupted++;R.interruption=swapNow?'swap':(redeployNow?'redeploy':'control');
    if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}
    return endReplay('interrupted');
   }
   if(R.phase==='call')return firstCall(t);
   const hand=handOf(R.pawn);
   if(R.early)return early(t,hand,pressFrame);
   if(R.phase==='away'){
    if(!isPuck(hand)){
     R['away-ms']=t;
     R.where='hidden';R.chosen=choose(pressFrame);
     if(!S.active)return endReplay('halted');
     R.callFirst();
     R.pawn.EquipItemBySlot(PUCK_SLOT);
     R['equip-ms']=t;R.phase='draw';
     return;
    }
    if(t>=AWAY_MS){P.stalled.away++;R.where='stall';R.chosen=choose(pressFrame);return endReplay('stalled-away');}
    return;
   }
   if(isPuck(hand)&&R['back-ms']===null)R['back-ms']=t;
   if(isPuck(hand)&&aimingWith(hand))return endReplay('done');
   if(t-R['equip-ms']>=DRAW_MS){P.stalled.draw++;return endReplay('stalled-draw');}
  }catch(e){
   pfail('replay-'+R.phase,e);
   if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}
   return endReplay('error');
  }
 }
 // cancel-early (D1b), one look after the cancel was asked; called from look() only (out of every tick callback),
 // so an exception here ends the replay as there (the choice made at 'stall' if not yet made).
 function early(t,hand,pressFrame){
  const E=R.early,puckIn=isPuck(hand);
  if(E.seen===null){
   const m=machineOfItem(R.item),ab=read(()=>R.item.GetPrimaryAbilityInstance());
   if((!!m&&read(()=>m.IsActive())===false)||(!!ab&&read(()=>ab.bIsActive)===false))E.seen=t;
  }
  // The early ask: the cancel seen to have taken effect, the puck still in hand, no ask made yet.
  if(E.seen!==null&&puckIn&&!E.early.length&&!E.again.length){
   R.pawn.EquipItemBySlot(PUCK_SLOT);
   E.early.push(t);R['equip-ms']=t;R.phase='draw';
   E.prog=read(()=>hand.GetItemEquipProgress());
   // (version 4, cancel-early-ask) the choice at the ask: after the ask, in the same look, once.
   if(mode==='cancel-early-ask'&&R.where===null){R.where='ask';R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}
   return;
  }
  if(!puckIn&&R['away-ms']===null)R['away-ms']=t;
  const prog=puckIn?read(()=>hand.GetItemEquipProgress()):null;
  const drawn=puckIn&&E.early.length>0&&(read(()=>hand.GetCurrentState())===3||(typeof prog==='number'&&typeof E.prog==='number'&&prog<E.prog));
  if(puckIn)E.prog=prog;
  // The choice, once, at the first look where the put-away is over.
  if(R.where===null&&(!puckIn||drawn)){
   R.where=puckIn?'drawn':'hidden';R.chosen=choose(pressFrame);
   if(!S.active)return endReplay('halted');
  }
  // Another item (or none) in hand: the ask again, once, as cancel makes it.
  if(!puckIn){
   if(!E.again.length){R.pawn.EquipItemBySlot(PUCK_SLOT);E.again.push(t);R['equip-ms']=t;R.phase='draw';return;}
  }else if(R['back-ms']===null&&(R['away-ms']!==null||R.where==='drawn'))R['back-ms']=t;
  // Done after the cancel took effect: seen by the getters, or shown by the hand having left the puck (as cancel ends).
  if((E.seen!==null||R['away-ms']!==null)&&puckIn&&aimingWith(hand)){
   if(R.where===null){R.where='back';R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}
   if(R['back-ms']===null)R['back-ms']=t;
   return endReplay('done');
  }
  if(R.phase==='away'){
   if(t>=AWAY_MS){P.stalled.away++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}return endReplay('stalled-away');}
   return;
  }
  if(t-R['equip-ms']>=DRAW_MS){P.stalled.draw++;if(R.where===null){R.where='stall';R.chosen=choose(pressFrame);}return endReplay('stalled-draw');}
 }
 function endReplay(how,inTick){
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  if(!R)return;
  const r=R;R=null;
  const t=Date.now()-r.at;
  if(how==='done')P.done++;
  const hand=how==='gone'||how==='disposed'?null:handOf(r.pawn);
  const m=hand?machineOfItem(hand):null;
  let bound=null;
  if(how!=='gone'&&how!=='disposed'&&how!=='halted'&&S.active&&!inTick){bound=rebind(r.pawn);}
  const binding=bindings.find(x=>x.kind==='throw'&&x.body===pawns.indexOf(r.pawn));
  if(!r.held)S.mustRelease=false;
  P.last={mode:r.mode,press:r.press,ended:how,interruption:r.interruption||null,
   ms:{away:r['away-ms'],hidden:r['away-ms']!==null&&r['back-ms']!==null?r['back-ms']-r['away-ms']:null,
    draw:r['back-ms']!==null?t-r['back-ms']:null,total:t},
   'equip-asked-ms':r['equip-ms'],choice:r.where,chosen:r.chosen,'first-raise-asked':r.first,
   'end-hand':hand?{item:label(hand),slot:read(()=>hand.GetSlot())}:null,
   'end-throw-state':m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null,
   'binding':bound,'bound-is-current':!!binding&&!!m&&binding.machine===m,
   'key-held-at-end':r.held,'press-wall-ms':r.at,'end-frame':r.frame};
  if(r.result.montages)P.last.montages=r.result.montages;
  if(r.early)P.last.asks={'cancel-seen-ms':r.early.seen,early:r.early.early.slice(),again:r.early.again.slice()};
 }

 function onPress(before,now){
  S.presses++;
  let reason;
  if(before===null){
   // No reading of the tick before: no machine of ours ran then, so the throw was not aiming.
   S['unobserved-before']++;
   reason=now.swap?'swap':(now.redeploy?'redeploy':(now['in-hand']&&now['throw-state']===AIM_STATE?'not-aiming':'not-in-hand'));
  }else reason=reasonOf(before);
  if(reason){S.ignored[reason]++;return;}
  S['last-choice-frame']=now.frame;
  if(mode==='none'){choose(now.frame);return;}
  startReplay(now.pawn,now);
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
   now.pawn=pawn;
   const prev=S.prev;
   const numbered=!!prev&&typeof frame==='number'&&typeof prev.frame==='number';
   const contiguous=numbered&&prev.frame===frame-1;
   const wasHeld=!!prev&&prev.held&&(!numbered||frame-prev.frame<=GAP_RESET);
   if(!held)S.mustRelease=false;
   // During a replay the timer's looks count the presses; after one, a key still held is no new press.
   if(held&&!wasHeld&&!R){if(S.mustRelease)S['held-through']++;else onPress(contiguous?prev:null,now);}
   delete now.pawn;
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
   'list-not-restored':S['list-not-restored'],halted:S.halted,version:VERSION};
  r.pullout={mode:mode,default:DEFAULT_MODE,running:!!R,'timer-set':timer!==null,replays:P.replays,done:P.done,
   stalled:{away:P.stalled.away,draw:P.stalled.draw},interrupted:P.interrupted,errors:P.errors,rebound:P.rebound,
   'last-error':P['last-error'],'held-through':S['held-through'],last:P.last,'limits-ms':{away:AWAY_MS,draw:DRAW_MS}};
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
  try{endReplay('disposed');}catch(e){}
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  detach();
  if(why&&!S.halted)S.halted=String(why).slice(0,120);
  if(global.threeBodyPuckKey===api)global.threeBodyPuckKey=null;
 }
 const api={version:VERSION,mode:mode,report:report,dispose:dispose,chooseOther:ps_=>chooseOther(ps_)};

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
  return finish(Object.assign(reply,{installed:true,check:checkOf(mode),bodies:3,
   'attached-to':'OnFixedTickBP of each body\'s swap machine and puck throw machine, one reading per fixed frame; during a replay a 1 ms timer, one look per engine frame',
   attached:S.attached.slice()}));
 }catch(e){S.active=false;detach();return inert('install failed: '+bad(e));}
})();
