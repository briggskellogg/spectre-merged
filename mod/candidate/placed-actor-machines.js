// CANDIDATE, for a later test session only. Not a step of the range setup: no step
// list names this file (tools/range-setup-manifest.ps1 does not), and nothing loads
// it but a runner 'script:' stage that names it. Written 2026-12-10, offline; it has
// never run in the game. The reading behind it: tools/pending/abilities/placed-actors.md.
//
// What it does. Glare Burst's drone (Blueprint BP_Recon_Tertiary_ChargeFlash_C, script
// class JS_Recon_ChargeFlash) is placed and never charges in the owner's build. The
// original starts the drone's machine in the drone's own begin-play with the line
//     this.ActorSM.activateStateMachine('ChargingUp');      (shipping-bundle.js 30426)
// but that line is the else of `if (Entry_1.IS_CLIENT)` (30407, 30425), and IS_CLIENT
// is true in net mode 0 (7982), so in this standalone range it never runs: it ran on a
// dedicated server only (net mode 1). This candidate makes that one call, the
// original's own, once per drone, after the drone's own begin-play has run, and only
// on the authority's copy (Role 3), the side the original's line ran on. Everything
// after the call is the drone's own states (30251-30338): charge, the flash wave
// fired by Flashing's own spawn operation, fly-off and the drone's own life span.
// Arc Sentry's sentry (JS_WatcherSentryActor) is NOT taken: its original start could
// not be read in the script; the reply names it under 'not-taken'.
//
// Words (global.scriptStageWord; none or '' is 'install'):
//   install         look every 50 ms for drones; start each one's machine once
//   report          the install's counters, the first actors kept, errors
//   pause, resume   stop / resume starting (the look still records states)
//   remove          end the look; a machine started keeps running, as its states decide
// Any other word: {"installed":false,"reason":"unknown word"}.
// Refusals, each reported with its reason: not the standalone range (thrown, as the
// setup's machine step does); the game's own IS_CLIENT read false (the original line
// would run itself); the class or the list base not there (nothing done, no look);
// per actor (counters): no-machine, already-running, earlier-install (started before,
// by this or by mod/restore-local-actor-state-machines.js: both keep the one record
// global.localActorMachinesStarted), not-begun, no-begun-test, not-authority,
// role-unread, start-failed, over-cap.
// Its own global is global.localPlacedActorMachines; it never reads or changes the
// setup's global.localActorMachines. Every reply is kept under 8,191 bytes.
// It writes nothing to disk, settings or key bindings.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1,SCAN_MS=50,MAX_KEPT=4,MAX_ROWS=8,MAX_ACTORS=40,MAX_ERRORS=8,MAX_RECENT=8,REPLY_BYTES=8000;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const word=String(global.scriptStageWord||'install');global.scriptStageWord=undefined;
 const previous=global.localPlacedActorMachines;
 const bytesOf=t=>{let n=0;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);if(c<128)n+=1;else if(c<2048)n+=2;else if(c>=0xD800&&c<0xDC00){n+=4;i++;}else n+=3;}return n;};
 // A reply over the limit loses its recent list, then its error texts (their count stays), then kept actors
 // from the end, and says so ('cut').
 const say=o=>{
  let t=JSON.stringify(o);
  if(bytesOf(t)<=REPLY_BYTES)return t;
  o.cut=true;if(Array.isArray(o.recent))o.recent=[];t=JSON.stringify(o);
  if(bytesOf(t)>REPLY_BYTES&&Array.isArray(o.errors)){o['errors-dropped']=o.errors.length;o.errors=[];t=JSON.stringify(o);}
  const e=o.entries&&o.entries['glare-burst'];
  while(bytesOf(t)>REPLY_BYTES&&e&&Array.isArray(e.actors)&&e.actors.length){e.actors.pop();t=JSON.stringify(o);}
  return bytesOf(t)<=REPLY_BYTES?t:JSON.stringify({cut:true,reason:'reply too long'});
 };
 // Who is not taken, and why (placed-actors.md).
 const notTaken={'arc-sentry':'original start not read in the script'};
 if(word==='report')return say(previous&&previous.report?previous.report():{installed:false});
 if(word==='pause'||word==='resume'){if(previous&&previous.active){previous.enabled=word==='resume';return say({installed:true,enabled:previous.enabled});}return say({installed:false});}
 if(word==='remove'){if(previous&&typeof previous.dispose==='function')previous.dispose();global.localPlacedActorMachines=null;return say({removed:!!previous});}
 if(word!=='install')return say({installed:false,reason:'unknown word'});
 // Already installed only while its look still runs: a look that stopped itself (the range entry was not live on
 // one look) is replaced by a new install, not reported as installed (checker, 2026-12-10).
 if(previous&&previous.active&&previous.watching&&previous.controller===pc&&previous.version===VERSION)return say({installed:true,'already-installed':true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localPlacedActorMachines=null;
 let isClient=null;try{isClient=typeof global._IS_CLIENT==='boolean'?global._IS_CLIENT:null;}catch(e){}
 if(isClient===false)return say({installed:false,reason:'IS_CLIENT is false: the original line runs itself','is-client':false});
 // ---- the one entry. The class name is joined at run time, as the setup's machine step joins it; field, first
 // state and state names are the game's own (30339-30364, 30426).
 const spelled=s=>s.split('|').join('');
 const entry={key:'glare-burst',grade:'DIRECT',cls:'JS_Recon_|Charge|Flash',field:'ActorSM',first:'ChargingUp',
  states:[['ChargingUp','charging-up'],['Flashing','flashing'],['FlyingOff','flying-off'],['ShuttingDown','shutting-down']]};
 let cls=null;try{cls=global[spelled(entry.cls)];}catch(e){}
 const base=typeof ASpectreStatefulActor!=='undefined'?ASpectreStatefulActor:null;
 if(typeof cls!=='function')return say({installed:false,reason:'class missing','not-taken':notTaken});
 if(!base)return say({installed:false,reason:'list base missing','not-taken':notTaken});
 const began=Date.now(),at=()=>Date.now()-began;
 // The record of actors whose start was called, shared with the setup's machine step (same global, same use).
 let earlier=null;
 try{earlier=global.localActorMachinesStarted;}catch(e){}
 if(!earlier||typeof earlier.has!=='function'||typeof earlier.add!=='function'){earlier=typeof WeakSet==='function'?new WeakSet():new Set();global.localActorMachinesStarted=earlier;}
 const c={'class':'found',base:'found',seen:0,started:0,'already-running':0,'earlier-install':0,'not-begun':0,'no-begun-test':0,'not-authority':0,'role-unread':0,
  'start-failed':0,'no-machine':0,'over-cap':0,'entered-other':0,transitions:0,'machine-ended':0,gone:0};
 for(const [,label] of entry.states)c['entered-'+label]=0;
 const records=new Map(),kept=[],overCapped=typeof WeakSet==='function'?new WeakSet():new Set();let held=0,count=0;
 const state={version:VERSION,controller:pc,active:true,enabled:true,watching:false,recent:[],errors:[],looks:0};
 const fail=(label,e)=>{if(state.errors.length<20)state.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
 const note=(rec,what)=>{state.recent.push([at(),rec.index,what]);if(state.recent.length>MAX_RECENT)state.recent.shift();
  if(global.soundCapture)try{global.soundCapture.mark('placed '+entry.key+' '+rec.index+' '+what);}catch(e){}};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.PlayerState===ps;
 const gone=o=>{try{return UJavascriptLibrary.IsPendingKill(o);}catch(e){return false;}};
 const begunOf=actor=>{
  if(typeof LibSpectre==='undefined'||typeof LibSpectre.HasActorBegunPlay!=='function')return null;
  return !!LibSpectre.HasActorBegunPlay(actor);
 };
 const labelOf=name=>{for(const [n,label] of entry.states)if(name===n)return label;return null;};
 const once=(rec,what)=>{if(!rec.counted[what]){rec.counted[what]=true;c[what]++;note(rec,what);}};
 const consider=actor=>{
  let rec=records.get(actor);
  if(!rec){
   // 'over-cap' counts drones, each once, not looks (checker, 2026-12-10).
   if(held>=MAX_ACTORS){if(!overCapped.has(actor)){overCapped.add(actor);c['over-cap']++;}return;}
   rec={index:count++,'seen-ms':at(),started:'not-yet',role:null,last:'none',running:false,rows:[],counted:{}};
   records.set(actor,rec);held++;c.seen++;
   if(kept.length<MAX_KEPT)kept.push(rec);
   note(rec,'seen');
  }
  let machine=null;
  try{machine=actor[entry.field];}catch(e){}
  if(!machine){once(rec,'no-machine');return;}
  if(rec.started==='not-yet'){
   let running=false;try{running=!!machine.IsActive();}catch(e){fail('running',e);return;}
   if(running){rec.started='before';c['already-running']++;}
   else if(earlier.has(actor)){rec.started='earlier';c['earlier-install']++;}
   else{
    let begun=false;try{begun=begunOf(actor);}catch(e){fail('begun',e);return;}
    if(begun===null){once(rec,'no-begun-test');return;}
    if(!begun){once(rec,'not-begun');return;}
    // The original's line ran on the dedicated server, where the drone is the authority's copy.
    let role;try{role=actor.Role;}catch(e){role=undefined;}
    rec.role=typeof role==='number'?role:null;
    if(role!==3){rec.started=typeof role==='number'?'not-authority':'role-unread';c[rec.started]++;note(rec,rec.started);}
    else{
     if(!state.enabled)return;
     rec.started='starting';
     try{earlier.add(actor);}catch(e){fail('mark',e);}
     try{machine.activateStateMachine(entry.first);rec.started='here';c.started++;note(rec,'machine-started');}
     catch(e){rec.started='failed';c['start-failed']++;fail('start',e);}
    }
   }
  }
  let running=false,name='None';
  try{running=!!machine.IsActive();name=String(machine.GetCurrentStateName());}catch(e){fail('read',e);return;}
  const label=running?labelOf(name):null;
  const current=running?(label||'other'):'none';
  if(current!==rec.last){
   if(running){
    c[label?'entered-'+label:'entered-other']++;
    if(rec.last!=='none')c.transitions++;
    note(rec,'entered-'+current);
   }else if(rec.running){c['machine-ended']++;note(rec,'machine-ended');}
   if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),current]);
   rec.last=current;
  }
  rec.running=running;
 };
 state.scan=function(){
  if(!live())return 0;
  state.looks++;
  // A list that could not be read: nothing is considered and nothing is called gone on this look.
  let actors=null;
  try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,base).OutActors);}catch(e){fail('list',e);return 0;}
  let found=0;
  for(const a of actors){
   let mine=false;try{mine=a instanceof cls;}catch(e){}
   if(!mine||gone(a))continue;
   found++;
   try{consider(a);}catch(e){fail('consider',e);}
  }
  for(const [a,rec] of Array.from(records.entries()))if(gone(a)||actors.indexOf(a)<0){
   records.delete(a);held--;c.gone++;note(rec,'gone');if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),'gone']);}
  return found;
 };
 let timer=null;
 const halt=()=>{if(timer!==null){clearInterval(timer);timer=null;}state.watching=false;};
 state.report=function(){
  const out=Object.assign({grade:entry.grade,first:entry.first},c);
  out.actors=kept.map(rec=>({index:rec.index,'seen-ms':rec['seen-ms'],started:rec.started,role:rec.role,rows:rec.rows.slice()}));
  return {installed:true,version:VERSION,active:state.active,enabled:state.enabled,watching:state.watching,looks:state.looks,'is-client':isClient,
   entries:{'glare-burst':out},'not-taken':notTaken,recent:state.recent.slice(),errors:state.errors.slice(-MAX_ERRORS)};
 };
 state.dispose=function(){state.active=false;halt();records.clear();held=0;};
 global.localPlacedActorMachines=state;
 state.scan();
 timer=setInterval(()=>{try{if(!live()){halt();return;}state.scan();}catch(e){fail('look',e);}},SCAN_MS);
 state.watching=true;
 return say({installed:true,candidate:true,version:VERSION,'is-client':isClient,entries:{'glare-burst':{grade:entry.grade,'class':'found',first:entry.first}},'not-taken':notTaken});
})();
