// Three bodies, stage 15, second issue: the second puck while the first body travels, version 2 of the step (a
// candidate; in no build and no setup list; the session twopucks2, tools/pending/three-body/stage15b, puts it into the
// three-body setup list by a patch). Version 1 (mod/candidate/three-body-two-pucks.js, unchanged on disk) with two
// changes, A1 and A4 of the second brief; everything else as version 1 (its rules R1 to R8, the words with 'pucks-',
// the order-insensitive roster check and its counters, the slot pointer, the hold, the removal).
// The owner's words (2026-12-12): "If I throw one puck I shouldnt be blocked from pulling out the other puck. It blocks
// me from pulling out my second puck until the other guy gets to the new location".
//
// A1, the arrival (what session twopucks1 showed): version 1 read a body's place at the first look where its disc was no
// longer running (GetRedeployTimeRemaining() not above 0). That look can come before the game moves the body: the move
// is made in OnRedeploySuccess -> TryDeployPawnToLocation (READ, runtime/inspected-assets/Spectre/Content/ScriptBundles/
// shipping-bundle.js, "bundle N" below: 42358, 70707-70714), and in three trials of twopucks1 the history read a body at
// its start although other readings of the same run had it at its landing (MEASURED, the lead's check of the diagnosis).
// Version 2 takes the arrival from the local factory's own record of that disc instead: mod/restore-local-puck.js keeps a
// record per call in global.localPuckFactory.attempts (its line 9 and 12-13), writes record.disc=String(disc) at its line
// 29, and at line 35 adds to the disc's OnRedeployFinished a function that writes record.success, record.after (the
// body's place) and record.finished (the game's time). The game broadcasts OnRedeployFinished after the move on success
// (bundle 42358 then 42374) and with false on a failure (42381). How this step reaches the record without changing the
// factory: its wrapper of LibDuality.SpawnRedeployDiscForPlayer runs over the factory (the factory is the function it
// calls, or is under it); right after that call returns a disc, the step takes from global.localPuckFactory.attempts the
// newest record whose 'disc' is String(disc) and keeps that record object itself. The factory writes success and after
// into the same object later, so the step reads them even after the factory's list (20 records, line 13) has let the
// record go. Nothing of the factory is written or wrapped differently.
//   At the end look (the disc no longer running) the disc leaves the list as in version 1 (the pointer, the key step and
//   the paint and colours steps see the same list as before), and its body's place there is kept as the 'first-read'
//   (with its time and frame). The history entry is written at the first later look where the record holds 'success'
//   (arrival-source 'factory-record': 'arrived' is record.after, 'success' is record.success, 'finished-s' the game's
//   time of the broadcast), and it also keeps the body's place read at that look ('read-at-entry'). Where no record was
//   found (another factory, or the record list without the disc), the entry is written LATER_LOOKS looks after the end
//   look with the place read then (arrival-source 'later-read'); where a record was found but holds no 'success' after
//   RECORD_LOOKS looks, the entry is written with the place read then (arrival-source 'record-not-finished'). The
//   distance in 'distance-cm' is the arrival's (2-D, to the landing); the first read's own distance is kept with it.
//
// A4, the countdown (what version 1's header said of it under rule R1 was not true; what is true): the HUD's travel
// countdown and progress ring show only while the store's redeploy state is Travelling and its redeploy duration is above 0 (bundle 93408-93432,
// 92609-92613). The duration and finish time are set only by the travelling state's set-up (77658-77667), which takes the
// active disc only when its time left is above 0 (GetActiveRedeployActor, 77739-77746). The local factory registers the
// disc before it starts it (mod/restore-local-puck.js 34, then 37), so the set-up sees no running disc and the duration
// and finish time stay -1 for the whole travel: under the factory as it is, no countdown shows for any travel (MEASURED in
// twopucks1 p1, clock-before -1 and -1 in Traveling with 0.394 s left). When this step registers a running disc again
// from an empty slot (its 'selected-travels' write), the set-up runs with time left and the numbers are right (MEASURED
// p1 clock-register: 19.294 = 19.053 + 0.241); a countdown then shows for that disc (seen in the film of t2, the lead's
// note; not measured by a reading). With mod/candidate/restore-local-puck-order-2.js installed (a separate, optional
// step; in no start) the factory's disc is registered again once it runs, so every travel would have its numbers
// (INFERRED; session twopucks2 measures it last). So R1 holds for the slot and the swap: after a throw nothing here
// writes the slot while the body selected is the one travelling; the countdown it can show is whatever the set-up made.
// What the owner loses: while the selected body is free and another travels, the slot is empty, so nothing of the
// travelling body's countdown can show (the check's correction 2: onExitStateMachine, bundle 77843-77847).
//
// What blocks the second puck today (READ): the player has ONE redeploy slot (the player state's RedeploySM, bundle
// 81196-81199). The puck's can-activate refuses while that slot holds a disc (bundle 16725) or while
// IsRedeployInProgress() (16734; the machine Traveling counts, 77787-77790); and per body while the next body carries
// Ethereal (16680, 16730), which a travelling body carries for its whole travel (42086, 42125).
//
// What this step does (no method of a game class replaced, no tag of the game's removed, nothing native), as version 1:
//   the disc list (R7's source)  LibDuality.SpawnRedeployDiscForPlayer wrapped once more, over the local factory: the
//               previous function is called as it is; the disc it returns is listed with its body (disc.PawnToRedeploy,
//               bundle 42287-42288), its landing (disc.PawnDeployLocation) and its factory record (A1). A disc leaves the
//               list when it is no longer valid or disc.GetRedeployTimeRemaining() is not above 0 (the game's own test,
//               bundle 77742-77743). The projectiles seen in the slot are kept as 'flights' while they are valid.
//   the slot pointer (R6)  one look per engine frame (a 1 ms timer, LibSystem.GetFrameCount). When the player's machine
//               is not Targeting, Throwing or Deploying, the slot holds no projectile, no swap machine runs, the HUD
//               store's swap flags read false and no replay of the key step runs: the slot is made the running disc of
//               the selected body (ps.GetNextUncontrolledAvatar()) or nothing, by the game's own setter
//               ps.SetActiveRedeployActor (bundle 80315-80317). Nothing is written when it already is. From one disc to
//               another: nothing first, the disc in a later look (bundle 77729, 77658-77667).
//   the hold (R5)  a setting the key step reads: a press made while a puck is in the air is held until its disc has
//               started; words turn it on and off; on by default.
//   the key step's look  the key step (version 6, mod/candidate/three-body-puck-key-6.js, or version 5) does its travel
//               work in this step's look, first in every look, through its api.travelLook.
// Other writers of the slot: a change no known cause explains is counted as 'foreign'; the pointer then writes nothing
// until the slot, the selected body or the number of running discs changes (never fights a writer for more than a look).
//
// Words (global.scriptStageWord; only its own are taken and cleared; any other word, a stale one included, installs):
//   (none, or a word not its own), pucks-install   install (an earlier install, of version 1 or 2, is removed first).
//   pucks-state      the report of the install in this world; with none, present false (nothing is installed).
//   pucks-hold-on, pucks-hold-off   the hold of R5 (with none in this world: present false, nothing installed).
//   pucks-remove     R8's removal: the timer off, the factory function put back (only where it is still ours), the
//                    slot by the game's own rule (the newest running listed disc, else nothing), the list emptied; a disc
//                    whose arrival was not yet read is written into the history with what is known ('at-removal').
// Labels are lower-case and hyphenated on purpose. A reply stays under 6,900 bytes.
// R8: inert (nothing wrapped, no timer) unless the player has three bodies in the original standalone range.
// The bodies: named by their place in ps.AvatarStates at install (0 alpha, 1 beta, 2 omega). The step ends
// ('roster-changed') only when the SET of bodies changes; a new ORDER is adopted and counted ('order-changes').
// The install reply carries "check":"three-body-two-pucks:2:installed" when, and only when, it installed.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const STEP='three-body-two-pucks',VERSION=2,LOOK_MS=1,KEEP=8,MAX_REPLY=6900,FINISH_LOOKS=20,LATER_LOOKS=5,RECORD_LOOKS=120;
 const WORDS=['pucks-install','pucks-state','pucks-hold-on','pucks-hold-off','pucks-remove'];
 const checkOf=()=>STEP+':'+VERSION+':installed';
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,60);}catch(e){return '?';}};
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const r2=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*100)/100:null;
 const r3=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*1000)/1000:null;
 const finish=o=>{
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:STEP,version:VERSION,error:bad(e)});}
  const box=o.report||o;
  for(const k of ['history','writes-last','refusals-last','flights']){
   if(s.length<=MAX_REPLY)break;
   const list=k==='writes-last'?(box.writes&&box.writes.last):(k==='refusals-last'?(box.refusals&&box.refusals.last):box[k]);
   while(Array.isArray(list)&&list.length&&s.length>MAX_REPLY){list.shift();box.trimmed=true;s=ascii(JSON.stringify(o));}
  }
  if(s.length>MAX_REPLY)s=JSON.stringify({step:STEP,version:VERSION,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 const word=String(global.scriptStageWord||'');
 const own=WORDS.includes(word)?word:null;
 if(own)global.scriptStageWord='';
 const existing=global.threeBodyTwoPucks;
 const current=read(()=>!!existing&&existing.isCurrent()===true,false)===true;
 const reportOf=api=>{try{return api.report();}catch(e){return {error:'ERROR: report threw: '+String(e).slice(0,120)};}};
 if(own==='pucks-state'){
  if(current)return finish({step:STEP,version:VERSION,word:own,present:true,report:reportOf(existing)});
  return finish({step:STEP,version:VERSION,word:own,present:false,report:existing?reportOf(existing):null});
 }
 if(own==='pucks-hold-on'||own==='pucks-hold-off'){
  if(!current)return finish({step:STEP,version:VERSION,word:own,present:false,hold:null});
  let took=null;try{took=existing.setHold(own==='pucks-hold-on');}catch(e){took=bad(e);}
  return finish({step:STEP,version:VERSION,word:own,present:true,hold:took,report:reportOf(existing)});
 }
 if(own==='pucks-remove'){
  if(!existing)return finish({step:STEP,version:VERSION,word:own,present:false,removed:false});
  let took=null;try{took=existing.remove('word');}catch(e){took=bad(e);}
  return finish({step:STEP,version:VERSION,word:own,present:true,removed:took,report:reportOf(existing)});
 }
 const reply={step:STEP,version:VERSION,word:own};
 try{if(existing&&typeof existing.remove==='function'){existing.remove('installed again');reply['removed-earlier']=true;}}catch(e){reply['removed-earlier']=bad(e);}

 const began=Date.now(),now=()=>Date.now()-began;
 const S={installed:false,active:false,removed:false,why:'',hold:true,looks:0,runs:0,frame:null,list:[],ending:[],history:[],flights:[],
  after:null,nulledFrame:null,yieldSig:null,yielded:0,foreign:{count:0,last:null},busy:{},writes:{count:0,errors:0,last:[]},
  refusals:{counts:{},last:[]},held:null,factory:null,errors:{count:0,last:null},finishing:null,'removal':null,orders:{count:0,last:null},
  arrivals:{'factory-record':0,'later-read':0,'record-not-finished':0,'at-removal':0},records:{found:0,missing:0}};
 let world=GWorld,pc=null,ps=null,pawns=[],order=[],swaps=[],prev=null,mine=null,timer=null;
 const fail=(where,e)=>{S.errors.count++;S.errors.last=where+': '+bad(e);};
 const keep=(list,item)=>{list.push(item);while(list.length>KEEP)list.shift();};
 const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&Number.isFinite(f)?f:null;};
 const remaining=d=>{const v=read(()=>d.GetRedeployTimeRemaining());return typeof v==='number'&&Number.isFinite(v)?v:null;};
 const running=x=>valid(x.disc)&&(remaining(x.disc)||0)>0;
 const where=v=>v&&typeof v.X==='number'?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;
 const flat=(a,b)=>a&&b?Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])):null;
 function scoped(){
  return read(()=>GWorld===world&&!global.Merged&&LibJavascript.GetNetMode(world)===0&&valid(pc)&&
   LibGameplay.GetPlayerController(world,0)===pc&&valid(ps)&&pc.PlayerState===ps,false)===true;
 }
 // The SET of bodies must be the install's three; their ORDER may change (adopted and counted, never a reason to end).
 function intact(){
  const list=read(()=>Array.from(ps.AvatarStates),[]);
  const now_=list.map(st=>st?read(()=>st.getPawn()):null);
  if(now_.length!==3||new Set(now_).size!==3||!now_.every(p=>!!p&&pawns.includes(p)))return false;
  if(!now_.every((p,i)=>p===order[i])){
   S.orders.count++;S.orders.last={ms:now(),frame:S.frame,from:order.map(p=>pawns.indexOf(p)),to:now_.map(p=>pawns.indexOf(p))};
   order=now_;
  }
  return true;
 }
 const swapRunning=()=>swaps.some(m=>read(()=>m.IsActive())===true);
 const hudSwap=()=>{
  try{
   const row=Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps);
   if(!row)return true;
   return row.isSwapInProgress!==false||row.isSwapPending!==false;
  }catch(e){return true;}
 };
 const keyBusy=()=>{
  const k=global.threeBodyPuckKey;
  if(!k)return false;
  if(typeof k.busy==='function')return read(()=>k.busy(),true)===true;
  const r=read(()=>k.report());
  return !!(r&&r.pullout&&r.pullout.running);
 };
 const note=(kind,reason,extra)=>{
  if(kind==='refused'){S.refusals.counts[reason]=(S.refusals.counts[reason]||0)+1;}
  keep(S.refusals.last,Object.assign({kind:kind,reason:reason,frame:S.frame,ms:now()},extra||{}));
 };
 function write(actor,why){
  const before=read(()=>ps.GetActiveRedeployActor());
  try{ps.SetActiveRedeployActor(actor);}
  catch(e){S.writes.errors++;fail('write',e);keep(S.writes.last,{frame:S.frame,why:why,to:label(actor),error:bad(e)});return false;}
  const after=read(()=>ps.GetActiveRedeployActor());
  S.writes.count++;
  keep(S.writes.last,{frame:S.frame,ms:now(),why:why,from:label(before),to:label(actor),took:after===actor,
   state:read(()=>String(ps.RedeploySM.GetCurrentStateName()))});
  if(actor===null)S.nulledFrame=S.frame;
  S.after=after;
  return after===actor;
 }
 // ---- A1: the factory's own record of a disc (mod/restore-local-puck.js 9, 12-13, 29, 35), found once at the disc's start
 function recordOf(disc){
  const fac=read(()=>global.localPuckFactory);
  const list=fac&&Array.isArray(fac.attempts)?fac.attempts:null;
  if(!list)return null;
  const name=read(()=>String(disc));
  if(typeof name!=='string')return null;
  for(let i=list.length-1;i>=0;i--){const r=list[i];if(r&&typeof r==='object'&&r.disc===name)return r;}
  return null;
 }
 // ---- the list
 function addDisc(disc){
  const body=read(()=>disc.PawnToRedeploy);
  const loc=read(()=>disc.PawnDeployLocation.Location);
  const rec=recordOf(disc);
  if(rec)S.records.found++;else S.records.missing++;
  const x={disc:disc,pawn:body,body:pawns.indexOf(body),label:label(disc),frame:S.frame,'started-ms':now(),landing:where(loc),'started-in-look':S.looks+1,
   record:rec};
  S.list.push(x);
 }
 function placeOf(x){return where(read(()=>x.pawn.K2_GetActorLocation()));}
 function entryOf(x,source){
  const r=x.record,E=x.ending;
  const at=placeOf(x);
  const fromRecord=source==='factory-record';
  const arrived=fromRecord?where(read(()=>r.after)):at;
  const e={body:x.body,disc:x.label,'started-ms':x['started-ms'],'ended-ms':E.ms,'ended-frame':E.frame,landing:x.landing,
   'first-read':{at:E.at,ms:E.ms,frame:E.frame,'distance-cm':flat(E.at,x.landing)},
   'arrival-source':source,arrived:arrived,'distance-cm':flat(arrived,x.landing),success:r?(r.success===undefined?null:r.success):null,
   'finished-s':r?r3(read(()=>r.finished)):null,'record':!!r,'read-at-entry':{at:at,ms:now(),frame:S.frame,looks:S.looks-E.look}};
  S.arrivals[source]=(S.arrivals[source]||0)+1;
  return e;
 }
 function prune(){
  let ended=0;
  for(const x of S.list.slice()){
   if(running(x))continue;
   S.list.splice(S.list.indexOf(x),1);ended++;
   // The first read (version 1's 'arrived'), kept as such: it can come before the game moved the body (A1).
   x.ending={at:placeOf(x),ms:now(),frame:S.frame,look:S.looks};
   S.ending.push(x);
  }
  let flown=0;
  for(const f of S.flights.slice())if(!valid(f.actor)){S.flights.splice(S.flights.indexOf(f),1);flown++;}
  return {ended:ended,flown:flown};
 }
 // A1: the history entry, at the first look where the factory's record says the disc finished (or after a bound).
 function arrivals(){
  for(const x of S.ending.slice()){
   const r=x.record,waited=S.looks-x.ending.look;
   let source=null;
   if(r&&r.success!==undefined&&r.success!==null)source='factory-record';
   else if(!r&&waited>=LATER_LOOKS)source='later-read';
   else if(r&&waited>=RECORD_LOOKS)source='record-not-finished';
   if(!source)continue;
   S.ending.splice(S.ending.indexOf(x),1);
   keep(S.history,entryOf(x,source));
  }
 }
 // ---- the look
 function look(){
  if(!S.active&&!S.finishing)return;
  S.runs++;
  const f=frameNow();
  if(f!==null){if(f===S.frame)return;S.frame=f;}
  S.looks++;
  if(S.finishing){finishLook();return;}
  if(!scoped()){quit('out-of-scope');return;}
  if(!intact()){remove('roster-changed');return;}
  const gone=prune();
  try{arrivals();}catch(e){fail('arrivals',e);}
  const cur0=read(()=>ps.GetActiveRedeployActor());
  const disc0=cur0?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  if(cur0&&!disc0&&valid(cur0)&&!S.flights.some(x=>x.actor===cur0))S.flights.push({actor:cur0,label:label(cur0),frame:S.frame});
  // Known causes of a change of the slot since the look before.
  const started=S.list.some(x=>x['started-in-look']===S.looks);
  const known=cur0===S.after||(cur0&&!disc0)||(started&&!!disc0&&S.list.some(x=>x.disc===disc0&&x['started-in-look']===S.looks))||
   (cur0===null&&(gone.ended>0||gone.flown>0||!S.after||!valid(S.after)||!S.list.some(x=>x.disc===S.after)));
  if(!known){
   S.foreign.count++;
   S.foreign.last={frame:S.frame,ms:now(),saw:label(cur0),had:label(S.after),next:pawns.indexOf(read(()=>ps.GetNextUncontrolledAvatar()))};
   S.yieldSig=sigOf(cur0);
  }
  S.after=cur0;
  // The key step's travel work first (R2, R3, R5): it may write nothing to the slot through ctx.write.
  const key=global.threeBodyPuckKey;
  if(key&&typeof key.travelLook==='function'){
   try{key.travelLook(context());}catch(e){fail('key-look',e);}
   if(!S.active)return;
  }
  pointer();
 }
 function sigOf(cur){return [cur,read(()=>ps.GetNextUncontrolledAvatar()),S.list.filter(running).length];}
 function context(){
  const flight=S.flights.length>0;
  return {frame:S.frame,hold:S.hold,flight:flight,travelling:S.list.filter(running).map(x=>x.pawn),
   write:(actor,why)=>write(actor,why),note:note,setHeld:h=>{S.held=h?Object.assign({frame:S.frame,ms:now()},h):null;}};
 }
 function pointer(){
  const cur=read(()=>ps.GetActiveRedeployActor());
  const disc=cur?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  const st=read(()=>String(ps.RedeploySM.GetCurrentStateName()));
  const why=(st==='Targeting'||st==='Throwing'||st==='Deploying')?'machine-'+st.toLowerCase():
   (cur&&!disc?'projectile':(swapRunning()?'swap':(hudSwap()?'swap-flags':(keyBusy()?'replay':null))));
  if(why){S.busy[why]=(S.busy[why]||0)+1;S.after=cur;return;}
  if(S.yieldSig){
   const s=sigOf(cur);
   if(s.every((v,i)=>v===S.yieldSig[i])){S.yielded++;S.after=cur;return;}
   S.yieldSig=null;
  }
  const next=read(()=>ps.GetNextUncontrolledAvatar());
  const mineNow=S.list.filter(x=>running(x)&&x.pawn===next);
  const want=mineNow.length?mineNow[mineNow.length-1].disc:null;
  if(cur===want){S.after=cur;return;}
  if(cur!==null)write(null,want?'nothing-before-disc':'selected-free');
  else if(S.nulledFrame!==S.frame)write(want,'selected-travels');
  S.after=read(()=>ps.GetActiveRedeployActor());
 }
 // ---- removal (R8)
 function putBackFactory(){
  try{
   if(mine&&LibDuality.SpawnRedeployDiscForPlayer===mine){LibDuality.SpawnRedeployDiscForPlayer=prev;S.factory='put-back';}
   else if(mine)S.factory='not-ours-at-removal: left as found';
  }catch(e){S.factory=bad(e);}
 }
 // A disc whose arrival was not read yet goes into the history with what is known (no engine call when the range is gone).
 function flushEnding(inScope){
  for(const x of S.ending.splice(0)){
   const r=x.record,done=r&&r.success!==undefined&&r.success!==null;
   if(inScope)keep(S.history,entryOf(x,done?'factory-record':'at-removal'));
   else{S.arrivals['at-removal']++;keep(S.history,{body:x.body,disc:x.label,landing:x.landing,'first-read':{at:x.ending.at,ms:x.ending.ms,frame:x.ending.frame},'arrival-source':'at-removal',
    arrived:done?where(read(()=>r.after)):null,success:done?r.success:null});}
  }
 }
 function quit(why){
  // The range is gone: no engine call on its objects; the factory function (a global) is put back.
  S.active=false;S.removed=true;S.why=why;
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  putBackFactory();
  try{flushEnding(false);}catch(e){fail('flush',e);}
  S.list=[];S.flights=[];
  S.removal={why:why,slot:'not touched (range gone)'};
 }
 function remove(why){
  if(S.removed)return {already:true,why:S.why};
  S.active=false;S.removed=true;S.why=why;
  putBackFactory();
  const out={why:why,factory:S.factory};
  if(scoped()){
   prune();
   try{flushEnding(true);}catch(e){fail('flush',e);}
   const live=S.list.filter(running);
   const newest=live.length?live[live.length-1].disc:null;
   const cur=read(()=>ps.GetActiveRedeployActor());
   out['slot-before']=label(cur);out.newest=label(newest);
   // A flying puck in the slot is the game's own registration (bundle 68122): left to the game.
   if(cur&&!read(()=>LibDuality.GetRedeployDisc(ps)))out.flight='a flying puck is registered: the slot is left to the game';
   else if(cur!==newest){
    if(cur!==null&&newest!==null){write(null,'removal');S.finishing={want:newest,looks:0};out.finishing=true;}
    else write(newest,'removal');
   }
   out['slot-after']=label(read(()=>ps.GetActiveRedeployActor()));
  }else{out.slot='not touched (range gone)';try{flushEnding(false);}catch(e){fail('flush',e);}}
  out['list-at-removal']=S.list.length;
  S.list=[];S.flights=[];S.held=null;
  if(!S.finishing&&timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  S.removal=out;
  return out;
 }
 function finishLook(){
  const F=S.finishing;
  F.looks++;
  let done=false;
  if(!scoped()||!valid(F.want)||(remaining(F.want)||0)<=0){done=true;F.result='nothing left to register';}
  else if(S.nulledFrame!==S.frame){write(F.want,'removal');F.result='registered at look '+F.looks;done=true;}
  if(F.looks>=FINISH_LOOKS){done=true;F.result=F.result||'gave up';}
  if(done){
   S.removal.finished=F.result;S.removal['slot-after']=label(read(()=>ps.GetActiveRedeployActor()));
   S.finishing=null;
   if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  }
 }
 // ---- report
 function report(){
  const cur=S.active?read(()=>ps.GetActiveRedeployActor()):null;
  const out={step:STEP,version:VERSION,installed:S.installed,active:S.active,removed:S.removed,why:S.why,hold:S.hold,
   looks:S.looks,runs:S.runs,'timer-set':timer!==null,
   list:S.list.map(x=>({body:x.body,disc:x.label,remaining:r2(remaining(x.disc)),landing:x.landing,'started-ms':x['started-ms'],record:!!x.record})),
   ending:S.ending.map(x=>({body:x.body,disc:x.label,'first-read':x.ending.at,looks:S.looks-x.ending.look,record:!!x.record})),
   history:S.history.slice(),arrivals:Object.assign({},S.arrivals),records:Object.assign({},S.records),flights:S.flights.map(x=>x.label),
   writes:{count:S.writes.count,errors:S.writes.errors,last:S.writes.last.slice()},busy:Object.assign({},S.busy),
   foreign:{count:S.foreign.count,last:S.foreign.last},yielded:S.yielded,held:S.held,
   'order-changes':S.orders.count,'order-last':S.orders.last,order:order.map(p=>pawns.indexOf(p)),
   refusals:{counts:Object.assign({},S.refusals.counts),last:S.refusals.last.slice()},
   factory:S.factory,removal:S.removal,errors:{count:S.errors.count,last:S.errors.last}};
  if(S.active){
   out.slot=label(cur);
   out.machine=read(()=>String(ps.RedeploySM.GetCurrentStateName()));
   out['in-progress']=read(()=>ps.IsRedeployInProgress());
   out.selected=pawns.indexOf(read(()=>ps.GetNextUncontrolledAvatar()));
   out['in-control']=pawns.indexOf(read(()=>pc.K2_GetPawn()));
  }
  let current=false;
  try{current=!!pc&&LibGameplay.GetPlayerController(GWorld,0)===pc;}catch(e){current=false;}
  out['world-current']=current;
  return out;
 }
 const api={version:VERSION,report:report,
  isCurrent:()=>S.active&&!S.removed&&read(()=>LibGameplay.GetPlayerController(GWorld,0)===pc,false)===true,
  isActive:()=>S.active,
  setHold:on=>{S.hold=!!on;return S.hold;},hold:()=>S.hold,
  remove:why=>remove(why),
  discs:()=>S.active?S.list.filter(x=>valid(x.disc)).map(x=>x.disc):[],
  flights:()=>S.active?S.flights.filter(x=>valid(x.actor)).map(x=>x.actor):[],
  travellingPawns:()=>S.active?S.list.filter(running).map(x=>x.pawn):[],
  bodies:()=>S.active?pawns.slice():null,
  history:()=>S.history.slice(),
  note:note};
 const inert=why=>{
  S.why=why;
  global.threeBodyTwoPucks=api;
  return finish(Object.assign(reply,{installed:false,why:why}));
 };
 try{
  pc=read(()=>LocalRangeController);
  if(read(()=>LibJavascript.GetNetMode(GWorld))!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
   return inert('original standalone range required');
  ps=pc.PlayerState;
  const states=Array.from(ps.AvatarStates);
  const expected=read(()=>LibGameplay.GetGameState(GWorld).GetMaxAvatarsPerPlayer());
  if(states.length!==3||expected!==3)return inert('not three bodies (list '+states.length+', game '+expected+'): nothing wrapped, no timer');
  pawns=states.map(st=>st?st.getPawn():null);
  if(pawns.some(p=>!p)||new Set(pawns).size!==3||!pawns.includes(pc.K2_GetPawn()))return inert('the three bodies are not complete');
  order=pawns.slice();
  for(const pawn of pawns){
   const found=[];
   for(const spec of pawn.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items)
    for(const instance of spec.ReplicatedInstances)if(String(instance).startsWith('[GA_Swap_C_'))found.push(instance);
   if(found.length!==1)return inert('expected one original swap ability per body');
   swaps.push(found[0].SwapSM);
  }
  prev=read(()=>LibDuality.SpawnRedeployDiscForPlayer);
  if(typeof prev!=='function'||!global.localPuckFactory)return inert('the local puck factory (mod/restore-local-puck.js) is not installed');
  mine=function(){
   const disc=prev.apply(this,arguments);
   try{if(S.active&&disc)addDisc(disc);}catch(e){fail('list',e);}
   return disc;
  };
  LibDuality.SpawnRedeployDiscForPlayer=mine;
  S.factory='ours';
  S.active=true;S.installed=true;
  global.threeBodyTwoPucks=api;
  S.after=read(()=>ps.GetActiveRedeployActor());
  try{timer=setInterval(()=>{try{look();}catch(e){fail('look',e);}},LOOK_MS);}
  catch(e){remove('timer-failed');return finish(Object.assign(reply,{installed:false,why:'timer failed: '+bad(e)}));}
  return finish(Object.assign(reply,{installed:true,check:checkOf(),bodies:3,hold:S.hold,
   'arrival':'the factory record of each disc (global.localPuckFactory.attempts), else a read '+LATER_LOOKS+' looks after the end',
   'attached-to':'LibDuality.SpawnRedeployDiscForPlayer wrapped over the local factory; a 1 ms timer, one look per engine frame'}));
 }catch(e){S.active=false;try{if(mine)putBackFactory();}catch(x){}if(timer!==null){try{clearInterval(timer);}catch(x){}timer=null;}
  return inert('install failed: '+bad(e));}
})();
