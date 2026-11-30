// CANDIDATE, for an unattended test session only. Not part of any build and not a
// step of the range setup. Unmeasured: it has never run in the game.
// Notes: tools/pending/block-1130/rangefacts.md (section 2).
//
// What it tests: whether the range dummy's own spawner still makes the dummy walk in
// this standalone client when its own move switch is turned on (agent/SECOND-TEAM.md
// "First measurement", second step; agent/ROADMAP-FULL-MATCH.md experiment 3).
//
// What the spawner's bytecode says (READ, logs/dummy-death-blueprint-v43a.txt; the
// disassembly of ExecuteUbergraph_BP_ShootingRange_BotSpawn, 8355 bytes, is in the
// notes):
//   SetShouldMove (36 bytes) takes ONE parameter, copies it to the event graph's frame
//   and enters the graph at 0x206c, which jumps to 0xa2c: FlushNetDormancy; the move
//   flag (its OnRep is OnRep_bMoveBots, so the flag is INFERRED to be bMoveBots) := the
//   parameter; MarkPropertyDirtyFromRepIndex(self, 15, name); a call by name with no
//   argument at 0x936 (INFERRED: OnRep_bMoveBots, which sets the waypoint material);
//   then, if the flag is set: the length of one array member of the spawner (its name is
//   not in the dump), nothing more when it is 0, otherwise at 0x329 the element at the
//   spawner's index is handed to a static function with the arguments (self, the dummy,
//   vector 0, that element, 5.0, false). That is the argument list of the engine's
//   "AI Move To" proxy (CreateMoveToProxyObject: world context, pawn, destination, target
//   actor, acceptance radius, stop on overlap): INFERRED from the shape; the function's
//   name is rewritten (^AAuIZvstPfBJ5xGz1DGmy7CxR, the first function listed under
//   AIBlueprintHelperLibrary in logs/native-objects.tsv row 3444). OnSuccess and OnFail
//   are bound to it. OnSuccess calls a function by name (INFERRED ReachedTarget), which
//   moves the index on modulo the array's length and asks for the next move (0x1f74 ->
//   0x32e). OnFail only stores its result: a failed move ends the walk.
//   With the flag cleared, the graph calls a function by name with no argument on the
//   dummy's controller (INFERRED: StopMovement). Nothing in it walks the dummy back.
//   SetShouldStrafe is a SEPARATE function (same 36-byte shape, enters at 0x209b ->
//   0xb7f): its own flag, then a setting on an object the controller returns. This file
//   never calls it.
// The caller in the original: the spawner's component event
// BndEvt__..._ButtonEnableMovement_..._OnActivate enters the graph at 0x2091 -> 0xba1:
// if a guard function (^AAYNyxJi0oiPATHJ7-JpS4XnT, the same guard SpawnBot uses) is true,
// it calls a function by name with NOT(the move flag): a toggle button in the range
// (INFERRED to be SetShouldMove from the argument; the called name is not in the dump).
// The game's script never calls SetShouldMove (shipping-bundle.js: 0 matches).
// STAND-IN (named): the caller. This file calls the spawner's own SetShouldMove from a
// test script instead of the range's button. Nothing else is stood in for.
//
// Words (global.scriptStageWord, cleared at once; none means collect):
//   start    once per range entry. Reads the spawner (move and strafe flags, its array
//            members, the dummy's controller and its move status), then calls
//            SetShouldMove(true) unless the flag is already set, and records the dummy's
//            position, speed and its controller's GetMoveStatus every 200 ms for 10 s.
//   collect  everything recorded so far, with a summary per phase.
//   stop     calls SetShouldMove(<the value the flag had before start>) if this file
//            changed it, clears the 10 s recorder and starts a 3 s recorder ('after-stop',
//            200 ms, ends by itself), so a later collect says whether the dummy stops,
//            keeps moving or returns. A second stop clears that recorder too and removes
//            global.dummyMoveSwitch.
// One global: global.dummyMoveSwitch. Every read is guarded; nothing throws out of a timer;
// rows are capped (51 + 16), time is capped (each recorder ends by itself, and no timer
// runs past 30 s after start); leaving the range ends any recorder.
// Labels are hyphenated on purpose: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=v=>{try{return JSON.stringify(v);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e).slice(0,160);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'collect');global.scriptStageWord=undefined;
 const WORDS=['start','collect','stop'];
 if(WORDS.indexOf(word)<0)return say({word,error:'unknown word',words:WORDS});
 const existing=global.dummyMoveSwitch;
 if(word==='collect'){
  try{return existing&&typeof existing.collect==='function'?existing.collect():say({word,started:false,why:'not started'});}
  catch(e){return say({word,error:text(e)});}
 }
 if(word==='stop'){
  try{return existing&&typeof existing.stop==='function'?say(existing.stop()):say({word,started:false,why:'not started'});}
  catch(e){try{if(existing&&existing.dispose)existing.dispose('stop failed');}catch(x){}global.dummyMoveSwitch=undefined;return say({word,error:text(e)});}
 }
 // start
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 const skip=why=>say({word,started:false,skipped:true,why,changed:0});
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return skip('original standalone range required');
 }catch(e){return skip('range check failed: '+text(e));}
 if(existing&&existing.controller===pc)return say({word,started:false,'already-started':true,why:'one start per range entry'});
 if(existing&&typeof existing.dispose==='function'){try{existing.dispose('a new range entry');}catch(e){}}
 global.dummyMoveSwitch=undefined;
 const VERSION=1,SAMPLE_MS=200,MOVE_MS=10000,AFTER_MS=3000,HARD_MS=30000,MAX_ROWS=51,MAX_AFTER=16,MAX_TICK_ERRORS=10,MAX_ERRORS=16;
 const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
 const name=o=>o?read(()=>String(o).slice(0,90)):'none';
 const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
 let dummy=null;
 try{dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/ShootingRange_Dummy/.test(String(a)))||null;}catch(e){return skip('pawn scan failed: '+text(e));}
 if(!dummy)return skip('no range dummy');
 let spawner=null;try{spawner=dummy.Spawner||null;}catch(e){return skip('the spawner cannot be read: '+text(e));}
 if(!spawner)return skip('the dummy has no spawner');
 let setKind='undefined';try{setKind=typeof spawner.SetShouldMove;}catch(e){setKind='error';}
 if(setKind!=='function')return skip('the spawner has no callable move switch ('+setKind+')');
 let before=null;try{before=spawner.bMoveBots;}catch(e){return skip('the move flag cannot be read: '+text(e));}
 if(typeof before!=='boolean')return skip('the move flag is not a boolean ('+typeof before+')');
 const began=Date.now(),at=()=>Date.now()-began;
 const controllerOf=()=>read(()=>dummy.Controller);
 const arrays=()=>{
  const out=[];const seen={};let p=spawner,depth=0;
  while(p&&depth<8&&out.length<12){
   let names=[];try{names=Object.getOwnPropertyNames(p);}catch(e){break;}
   for(const n of names){
    if(out.length>=12)break;if(seen[n]||n==='constructor')continue;seen[n]=1;
    let v;try{v=spawner[n];}catch(e){continue;}
    if(!v||typeof v!=='object'||typeof v.length!=='number')continue;
    out.push({key:String(n).slice(0,40),length:v.length,first:read(()=>Array.from(v).slice(0,4).map(x=>name(x)))||[]});
   }
   p=Object.getPrototypeOf(p);depth++;
  }
  return out;
 };
 const st={version:VERSION,controller:pc,dummy,spawner,began,phase:'starting',
  'flag-before':before,'strafe-before':read(()=>spawner.bShouldStrafe),changed:0,'flag-after-start':null,call:null,
  restore:null,rows:[],after:[],errors:[],counters:{ticks:0,'tick-errors':0,'tick-errors-in-a-row':0,'status-errors':0,'rows-dropped':0},
  ended:{moving:null,after:null},'stop-ms':null};
 const fail=(where,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+where+': '+text(e));};
 let statusBroken=false;
 const sample=()=>{
  const v=dummy.K2_GetActorLocation();let speed=null;
  try{const u=dummy.GetVelocity();speed=Math.round(Math.hypot(u.X,u.Y));}catch(e){}
  let status=null;
  if(!statusBroken){try{const c=controllerOf();status=c?c.GetMoveStatus():'no controller';}catch(e){statusBroken=true;st.counters['status-errors']++;fail('move status',e);status='error';}}
  return [at(),Math.round(v.X),Math.round(v.Y),Math.round(v.Z),speed,status];
 };
 const live=()=>read(()=>LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0)===true;
 let timer=null;
 const clear=()=>{if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}};
 const endPhase=why=>{const p=st.phase;clear();if(p==='moving'&&!st.ended.moving)st.ended.moving={at:at(),why};if(p==='after-stop'&&!st.ended.after)st.ended.after={at:at(),why};st.phase=p==='after-stop'?'done':(p==='moving'?'idle':p);};
 const tick=()=>{
  try{
   st.counters.ticks++;
   if(at()>=HARD_MS){endPhase('hard time cap');return;}
   if(!live()){endPhase('the range was left');return;}
   if(st.phase==='moving'){
    if(at()-st.movingFrom>MOVE_MS){endPhase('10 s recorded');return;}
    if(st.rows.length<MAX_ROWS)st.rows.push(sample());else{st.counters['rows-dropped']++;endPhase('row cap');}
   }else if(st.phase==='after-stop'){
    if(at()-st['stop-ms']>AFTER_MS){endPhase('3 s recorded after stop');return;}
    if(st.after.length<MAX_AFTER)st.after.push(sample());else{st.counters['rows-dropped']++;endPhase('row cap');}
   }else clear();
   st.counters['tick-errors-in-a-row']=0;
  }catch(e){
   fail('tick',e);
   try{st.counters['tick-errors']++;st.counters['tick-errors-in-a-row']++;if(st.counters['tick-errors-in-a-row']>=MAX_TICK_ERRORS)endPhase('the recorder failed');}catch(x){clear();}
  }
 };
 const startTimer=()=>{clear();try{timer=setInterval(()=>{try{tick();}catch(e){clear();}},SAMPLE_MS);}catch(e){fail('timer',e);}};
 const summary=rows=>{
  if(!rows.length)return {rows:0};
  const f=rows[0],l=rows[rows.length-1];let pathLen=0,maxFrom=0,maxSpeed=0;
  for(let i=0;i<rows.length;i++){
   const r=rows[i];
   if(i)pathLen+=Math.hypot(r[1]-rows[i-1][1],r[2]-rows[i-1][2]);
   maxFrom=Math.max(maxFrom,Math.hypot(r[1]-f[1],r[2]-f[2]));
   if(typeof r[4]==='number')maxSpeed=Math.max(maxSpeed,r[4]);
  }
  const statuses={};for(const r of rows){const k=String(r[5]);statuses[k]=(statuses[k]||0)+1;}
  return {rows:rows.length,'first-ms':f[0],'last-ms':l[0],'path-cm':Math.round(pathLen),'max-from-first-cm':Math.round(maxFrom),
   'last-from-first-cm':Math.round(Math.hypot(l[1]-f[1],l[2]-f[2])),'max-speed':maxSpeed,statuses};
 };
 st.collect=function(){
  const s0=summary(st.rows),s1=summary(st.after);
  const out={word:'collect',version:VERSION,phase:st.phase,'flag-before':st['flag-before'],'strafe-before':st['strafe-before'],
   changed:st.changed,call:st.call,'flag-after-start':st['flag-after-start'],restore:st.restore,'flag-now':read(()=>spawner.bMoveBots),
   'controller-now':name(controllerOf()),ended:st.ended,counters:Object.assign({},st.counters),errors:st.errors.slice(),
   moving:s0,'after-stop':s1,rows:st.rows.slice(),'after-rows':st.after.slice(),'timer-running':timer!==null?1:0};
  // After stop: where the dummy ends against where it started (row 0 of the 10 s) and against where it was at stop.
  if(st.rows.length&&st.after.length){
   const o=st.rows[0],a0=st.after[0],z=st.after[st.after.length-1];
   out['after-stop']['end-from-start-cm']=Math.round(Math.hypot(z[1]-o[1],z[2]-o[2]));
   out['after-stop']['at-stop-from-start-cm']=Math.round(Math.hypot(a0[1]-o[1],a0[2]-o[2]));
   const lastSecond=st.after.filter(r=>r[0]>=z[0]-1000);
   const moved=lastSecond.length>1?Math.hypot(z[1]-lastSecond[0][1],z[2]-lastSecond[0][2]):null;
   out['after-stop']['last-second-cm']=moved===null?null:Math.round(moved);
  }
  return say(out);
 };
 st.dispose=function(why){clear();st.phase='disposed';st.disposed=String(why||'dispose');if(global.dummyMoveSwitch===st)global.dummyMoveSwitch=undefined;return {why:st.disposed};};
 st.stop=function(){
  if(st.phase==='after-stop'||st.phase==='done'||st['stop-ms']!==null){
   const d=st.dispose('second stop');return {word:'stop',second:true,disposed:d,removed:global.dummyMoveSwitch===undefined,'timer-running':timer!==null?1:0};
  }
  clear();
  if(st.phase==='moving'&&!st.ended.moving)st.ended.moving={at:at(),why:'stopped'};
  const out={word:'stop',restore:null};
  if(st.changed&&!live()){st.restore={called:0,why:'the range was left: nothing to put back'};out.restore=st.restore;}
  else if(st.changed){
   const r={to:st['flag-before'],called:0,'flag-after':null,error:null};
   try{spawner.SetShouldMove(st['flag-before']);r.called=1;}catch(e){r.error=text(e);fail('restore',e);}
   r['flag-after']=read(()=>spawner.bMoveBots);
   r['put-back']=r['flag-after']===st['flag-before']?1:0;
   st.restore=r;out.restore=r;
  }else out.restore='nothing to put back: this file did not change the flag';
  st['stop-ms']=at();st.phase='after-stop';
  if(live()){try{st.after.push(sample());}catch(e){fail('after sample',e);}startTimer();}
  else{st.phase='done';st.ended.after={at:at(),why:'the range was left'};}
  out['timer-running']=timer!==null?1:0;out['after-rows']=st.after.length;
  return out;
 };
 global.dummyMoveSwitch=st;
 const reply={word,version:VERSION,started:true,dummy:name(dummy),spawner:name(spawner),'flag-before':before,'strafe-before':st['strafe-before'],
  'strafe-switch-kind':read(()=>typeof spawner.SetShouldStrafe),'move-button':name(read(()=>spawner.ButtonEnableMovement)),
  controller:name(controllerOf()),'controller-class':name(read(()=>controllerOf().GetClass())),
  'move-status-before':read(()=>controllerOf().GetMoveStatus()),arrays:read(arrays)};
 try{st.rows.push(sample());}catch(e){fail('first sample',e);}
 if(before===true){
  st.call='not made: the flag was already set';
 }else{
  try{spawner.SetShouldMove(true);st.changed=1;st.call='made';}
  catch(e){st.call='threw: '+text(e);fail('call',e);
   // A throw may have set the flag half way: put back what is there now, if it changed.
   const now=read(()=>spawner.bMoveBots);if(now!==before){st.changed=1;}
  }
 }
 st['flag-after-start']=read(()=>spawner.bMoveBots);
 st.movingFrom=at();st.phase='moving';
 startTimer();
 reply.call=st.call;reply.changed=st.changed;reply['flag-after']=st['flag-after-start'];
 reply['move-status-after']=read(()=>controllerOf().GetMoveStatus());
 reply['timer-running']=timer!==null?1:0;reply.errors=st.errors.slice();
 return say(reply);
})();
