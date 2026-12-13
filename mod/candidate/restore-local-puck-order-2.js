// The local puck factory's second order (A3 of stage 15's second brief): a disc registered in the redeploy slot after it
// has started, so that the travelling state's set-up sees it running. A candidate, optional, in no start and in no setup
// list; nothing else depends on it. Session twopucks2 (tools/pending/three-body/stage15b) tries it last, in a range entry
// of its own. It changes nothing of mod/restore-local-puck.js (the factory) and nothing of any other step.
//
// Why (READ, runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js, "bundle N"): the redeploy
// machine's RedeployDuration and RedeployFinishTime are written only by setRedeployDurationAndFinishTime (77694-77697),
// called by the travelling state's set-up (RedeployTravelingState.onConfigure, 77658-77667) once when the state is
// entered, and by a listener on the disc's OnRedeployTimerChanged that the same set-up adds. The set-up takes the disc
// from GetActiveRedeployActor(), which returns null for a disc that has begun play with no time left (77739-77746). The
// local factory registers the disc BEFORE it starts it (mod/restore-local-puck.js line 34 SetActiveRedeployActor, line 37
// StartPawnRedeploy): the set-up sees no running disc, neither sets the numbers nor adds the listener, and both stay -1
// for the whole travel (MEASURED, twopucks1 p1 'clock-before': -1 and -1 in Traveling with 0.394 s left). The HUD's
// travel countdown and its progress ring show only with the store's duration above 0 (93408-93432, 92609-92613), so no
// travel of the local range shows one today. A registration from an empty slot with the disc running sets them right
// (MEASURED, p1 'clock-register': finish 19.294 = 19.053 + 0.241, duration 0.397).
// The original order cannot be recovered: the shipped factory is assert(false) (bundle 70483-70488); this is a stand-in.
//
// What it does, on its word only: it wraps LibDuality.SpawnRedeployDiscForPlayer once more, over whatever is there (the
// factory, or the two-pucks step's wrapper over it). The previous function is called as it is. When it returns a disc,
// in the same call (no engine frame and so no fixed tick in between; INFERRED from the script running to its end
// within one call), if the slot holds that disc, the machine is Traveling, its RedeployDuration is not above 0 and the
// disc has time left: ps.SetActiveRedeployActor(null), then ps.SetActiveRedeployActor(disc) (the game's own setter,
// bundle 80315-80317; the forms the game uses at a disc's end, 42377, and the factory's, line 34). The machine leaves
// Traveling (BeginIdle, 77777-77782; onExitStateMachine puts -1, 77843-77847) and enters it again with the running disc:
// the set-up writes the numbers and adds its listener. If the disc has no time left at that moment, the same is done at
// the first look (a 1 ms timer, one look per engine frame) where it has, for at most 30 looks. "Start, then register" in
// the factory itself would need the factory's lines 34 and 37 changed (or a method of the player state replaced): not
// done; registering again once the disc runs is the brief's second form.
//   What else reads the registration's moment, and what could change (READ; the effects INFERRED until measured):
//   - the puck's can-activate (bundle 16725-16734: GetRedeployDisc(ps) and IsRedeployInProgress()): both read the slot and
//     the machine; between the two writes they would read idle, but no tick runs between them in one call; after them
//     both read as before (the disc in the slot, Traveling).
//   - the swap: a swap queued while a redeploy is in progress (Swap_RecallQueuedState, IsRecalling() =
//     IsRedeployInProgress(), bundle 19181-19184; the local queue mod/restore-local-swap-queue.js resumes on a fixed tick
//     where IsRecalling() turns false after true): with no tick between the writes it never sees the idle machine.
//     bSwapPending of the machine is not touched by the exit (77843-77847). If a frame did fall between the writes, a
//     queued swap could resume into the travelling body before its arrival: the report counts the writes made with a
//     swap queued ('with-swap-queued').
//   - the HUD store: updateDataStore (77815-77825) runs at both transitions (77728-77737, 77777-77782, 77843-77847): the store reads idle and
//     -1, then Travelling with the numbers, in the same call; the countdown and the ring can then show (93408, 92609).
//   - the disc's OnDestroyed gets the machine's own handler a second time (77712-77714, the game's own two-argument Add):
//     at the disc's end the second call finds another actor in the slot and does nothing (77722-77727).
//   - a minimap icon that follows the active redeploy actor (bundle 66648-66655: it binds the disc's OnRedeployFinished
//     when told of a new active disc); whether the engine tells it twice is not known.
//   - the two-pucks step (mod/candidate/three-body-two-pucks-2.js): the slot it sees after the call is the disc the
//     factory registered, so its look counts no foreign change; its own re-registrations are unchanged.
//
// Words (global.scriptStageWord; only its own are taken and cleared):
//   order-on     install (an earlier install is removed first).
//   order-off    the old order back: the wrapper taken away where it is still the function in LibDuality (else left as
//                found and said), the timer off.
//   order-state  the report.
//   any other word, or none: nothing is installed or changed; the reply says so.
// The reply carries "check":"restore-local-puck-order:2:installed" when, and only when, it installed.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const STEP='restore-local-puck-order',VERSION=2,LOOK_MS=1,MAX_LOOKS=30,KEEP=6,MAX_REPLY=6900;
 const WORDS=['order-on','order-off','order-state'];
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,60);}catch(e){return '?';}};
 const r3=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*1000)/1000:(v===null||v===undefined?null:'not a number');
 const finish=o=>{let s;try{s=JSON.stringify(o);}catch(e){return JSON.stringify({step:STEP,version:VERSION,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({step:STEP,version:VERSION,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const word=String(global.scriptStageWord||'');
 const own=WORDS.includes(word)?word:null;
 if(own)global.scriptStageWord='';
 const existing=global.localPuckOrder;
 const reportOf=a=>{try{return a.report();}catch(e){return {error:'ERROR: report threw: '+String(e).slice(0,120)};}};
 if(own==='order-state')return finish({step:STEP,version:VERSION,word:own,present:!!existing,report:existing?reportOf(existing):null});
 if(own==='order-off'){
  if(!existing)return finish({step:STEP,version:VERSION,word:own,present:false,off:false});
  let took=null;try{took=existing.off('word');}catch(e){took=bad(e);}
  return finish({step:STEP,version:VERSION,word:own,present:true,off:took,report:reportOf(existing)});
 }
 if(own!=='order-on')return finish({step:STEP,version:VERSION,word:word||null,installed:false,why:'not its word (order-on): nothing installed or changed',present:!!existing});
 const reply={step:STEP,version:VERSION,word:own};
 try{if(existing&&typeof existing.off==='function'){existing.off('installed again');reply['removed-earlier']=true;}}catch(e){reply['removed-earlier']=bad(e);}

 const began=Date.now(),now=()=>Date.now()-began;
 const S={installed:false,active:false,why:'',discs:0,'registered-again':0,'already-set':0,'not-in-slot':0,'not-traveling':0,'no-time-left':0,
  'not-taken':0,'with-swap-queued':0,pending:[],last:[],errors:{count:0,last:null},factory:null,looks:0,frame:null};
 let pc=null,ps=null,prev=null,mine=null,timer=null,swaps=[];
 const fail=(where,e)=>{S.errors.count++;S.errors.last=where+': '+bad(e);};
 const keep=item=>{S.last.push(item);while(S.last.length>KEEP)S.last.shift();};
 const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&Number.isFinite(f)?f:null;};
 const remaining=d=>{const v=read(()=>d.GetRedeployTimeRemaining());return typeof v==='number'&&Number.isFinite(v)?v:null;};
 const clock=d=>({state:read(()=>String(ps.RedeploySM.GetCurrentStateName())),duration:r3(read(()=>ps.RedeploySM.RedeployDuration)),
  finish:r3(read(()=>ps.RedeploySM.RedeployFinishTime)),now:r3(read(()=>LibFixedTick.GetCurrentTime(GWorld))),left:r3(remaining(d)),slot:label(read(()=>ps.GetActiveRedeployActor()))});
 const swapQueued=()=>{
  if(swaps.some(m=>read(()=>m.IsActive())===true))return true;
  try{const row=Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps);return !!row&&(row.isSwapInProgress===true||row.isSwapPending===true);}catch(e){return false;}
 };
 // The second registration; true when nothing more is to be done for this disc.
 function again(rec,disc){
  if(!valid(disc)){rec.result='disc-gone';return true;}
  const slot=read(()=>ps.GetActiveRedeployActor());
  const st=read(()=>String(ps.RedeploySM.GetCurrentStateName()));
  const dur=read(()=>ps.RedeploySM.RedeployDuration);
  const left=remaining(disc)||0;
  if(left<=0)return false;
  if(slot!==disc){S['not-in-slot']++;rec.result='not-in-slot: '+label(slot);return true;}
  if(st!=='Traveling'){S['not-traveling']++;rec.result='not-traveling: '+st;return true;}
  if(typeof dur==='number'&&dur>0){S['already-set']++;rec.result='already-set';return true;}
  rec.before=clock(disc);
  if(swapQueued()){S['with-swap-queued']++;rec['swap-queued']=true;}
  try{ps.SetActiveRedeployActor(null);ps.SetActiveRedeployActor(disc);}catch(e){fail('register',e);rec.result=bad(e);}
  rec.after=clock(disc);
  if(read(()=>ps.GetActiveRedeployActor())!==disc){
   // Never leave the slot empty by this step's doing: the disc back at once.
   try{ps.SetActiveRedeployActor(disc);}catch(e){fail('register-back',e);}
   rec.back=clock(disc);
  }
  const d=read(()=>ps.RedeploySM.RedeployDuration);
  if(!rec.result){
   if(typeof d==='number'&&d>0&&read(()=>ps.GetActiveRedeployActor())===disc){S['registered-again']++;rec.result='registered-again';}
   else{S['not-taken']++;rec.result='not-taken';}
  }
  rec['ms-done']=now();
  return true;
 }
 function afterFactory(disc){
  S.discs++;
  const rec={disc:label(disc),ms:now(),frame:frameNow(),'in-call':true};
  keep(rec);
  if(again(rec,disc))return;
  rec['in-call']=false;S['no-time-left']++;
  S.pending.push({disc:disc,rec:rec,looks:0});
  if(timer===null){try{timer=setInterval(()=>{try{look();}catch(e){fail('look',e);}},LOOK_MS);}catch(e){fail('timer',e);}}
 }
 function look(){
  const f=frameNow();
  if(f!==null){if(f===S.frame)return;S.frame=f;}
  S.looks++;
  if(!S.active||read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc){S.pending=[];}
  for(const p of S.pending.slice()){
   p.looks++;
   let done=false;
   try{done=again(p.rec,p.disc);}catch(e){fail('again',e);done=true;}
   if(!done&&p.looks>=MAX_LOOKS){p.rec.result='no-time-left-after-'+MAX_LOOKS+'-looks';done=true;}
   if(done)S.pending.splice(S.pending.indexOf(p),1);
  }
  if(!S.pending.length&&timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
 }
 function off(why){
  if(!S.active)return {already:true,why:S.why};
  S.active=false;S.why=why;
  try{
   if(mine&&LibDuality.SpawnRedeployDiscForPlayer===mine){LibDuality.SpawnRedeployDiscForPlayer=prev;S.factory='put-back';}
   else if(mine)S.factory='not-ours-at-removal: left as found';
  }catch(e){S.factory=bad(e);}
  S.pending=[];
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  return {why:why,factory:S.factory};
 }
 function report(){
  return {step:STEP,version:VERSION,installed:S.installed,active:S.active,why:S.why,factory:S.factory,discs:S.discs,
   'registered-again':S['registered-again'],'already-set':S['already-set'],'not-in-slot':S['not-in-slot'],'not-traveling':S['not-traveling'],
   'no-time-left':S['no-time-left'],'not-taken':S['not-taken'],'with-swap-queued':S['with-swap-queued'],pending:S.pending.length,
   'timer-set':timer!==null,looks:S.looks,last:S.last.slice(),errors:{count:S.errors.count,last:S.errors.last}};
 }
 const api={version:VERSION,report:report,off:why=>off(why),isActive:()=>S.active};
 try{
  pc=read(()=>LocalRangeController);
  if(read(()=>LibJavascript.GetNetMode(GWorld))!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   S.why='original standalone range required';global.localPuckOrder=api;return finish(Object.assign(reply,{installed:false,why:S.why}));
  }
  ps=pc.PlayerState;
  prev=read(()=>LibDuality.SpawnRedeployDiscForPlayer);
  if(typeof prev!=='function'||!global.localPuckFactory){
   S.why='the local puck factory (mod/restore-local-puck.js) is not installed';global.localPuckOrder=api;return finish(Object.assign(reply,{installed:false,why:S.why}));
  }
  for(const st of read(()=>Array.from(ps.AvatarStates),[])){
   const pawn=read(()=>st.getPawn());
   for(const spec of read(()=>Array.from(pawn.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items),[]))
    for(const inst of read(()=>Array.from(spec.ReplicatedInstances),[]))if(String(inst).startsWith('[GA_Swap_C_')){const m=read(()=>inst.SwapSM);if(m)swaps.push(m);}
  }
  mine=function(){
   const disc=prev.apply(this,arguments);
   try{if(S.active&&disc)afterFactory(disc);}catch(e){fail('after',e);}
   return disc;
  };
  LibDuality.SpawnRedeployDiscForPlayer=mine;
  S.factory='ours';S.active=true;S.installed=true;
  global.localPuckOrder=api;
  return finish(Object.assign(reply,{installed:true,check:STEP+':'+VERSION+':installed',swaps:swaps.length,
   'attached-to':'LibDuality.SpawnRedeployDiscForPlayer wrapped over what was there; a 1 ms timer only while a disc waits for time left'}));
 }catch(e){S.active=false;try{if(mine&&LibDuality.SpawnRedeployDiscForPlayer===mine)LibDuality.SpawnRedeployDiscForPlayer=prev;}catch(x){}
  S.why='install failed: '+bad(e);global.localPuckOrder=api;return finish(Object.assign(reply,{installed:false,why:S.why}));}
})();
