// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
// Notes and evidence: tools/pending/death/candidate-shown.md.
//
// The reading it tests (held by two readers, not measured). The skeletal mesh's
// tick image+0x30d39f0 takes, for an owner whose Role (actor+0x114) is 3 in a game
// that is not a client (0x30d3a21..0x30d3a32), a branch that runs the parent tick
// only with the fixed-tick time step at mesh+0x1028 and nothing when it is 0
// (0x30d3a48..0x30d3a61, 0x30d3a90); any other mesh runs the parent tick with the
// frame's own time every frame (0x30d3a39..0x30d3a46, 0x30d3a95..0x30d3aa1). The
// client death routine image+0x32d0720 calls 0x32e2390(pawn, 0) at 0x32d0ec5,
// which writes mesh+0x100a always and pawn+0x4f0 and anim+0x600 only for Role 3
// (0x32e23b1, 0x32e23d3). On a real client a dying enemy was a copy with Role 1
// (ROLE_SimulatedProxy); in the standalone range the dummy pawn is Role 3.
//
// What it does: it gives a range dummy pawn the Role a real client's copy of an
// enemy has (1), by the same reflected property and the same plain write that
// mod/configure-native-local.js 16-19 uses for the player's two bodies (Role 2).
// Nothing else is written. The game's own code does the rest: the bridge's death
// call (tools/LocalDeathPresentation.h, at its next 50 ms timer delivery after the
// first OnDeathBP entry), the death routine, the mesh's tick, the range's respawn.
// STAND-IN (named): the Role value itself. RemoteRole (actor+0x70) is not changed:
// a real copy had RemoteRole 3; that difference is recorded, not served.
//
// Where it acts: on the dummy lifecycle adapter's own script-side call
// (global.localDummyLifecycle.onDamage, version 3, which the adapter's health
// callback looks up on each call, mod/restore-local-dummy-lifecycle.js 31, and
// which calls the dummy's OnDeathBP, line 20). The damage feedback's consumer hook
// is not used: it runs one script tick after the damage (setTimeout 0), with no
// order known against the bridge's timer.
//
// Order. The adapter's call is made first, under the Role the dummy has today (3);
// the write follows at once, before the bridge's timer can deliver. The dummy's
// OnDeathBP graph (logs/dummy-blueprint-v42d.txt: OnDeathBP jumps to entry 0x10c of
// its ubergraph -> FlushNetDormancy, the bool set, NetPushModelHelpers'
// MarkPropertyDirtyFromRepIndex(self, 22, name), a call by name (the OnRep, empty),
// the OnDeath0 broadcast) contains no role or authority test. With the bridge's
// death piece on, that graph runs inside the death routine, after this write (the
// record says so: 'graph-ran-in-call' 0); its listeners on OnDeath0 are not in any
// file, so the respawn under Role 1 is a term of the run, not a fact.
//
// Words (global.scriptStageWord, taken once; none means report):
//   install-at-death    from now on, the one dummy that the adapter has just sent
//                       into its death graph (health at or below 0) gets Role 1,
//                       once per pawn. A living dummy is never touched.
//   install-from-start  every range dummy gets Role 1 as soon as it is seen: now,
//                       every 200 ms, and at the adapter's call before it is made
//   report              the record
//   remove              dispose: the adapter's call is put back if it is still this
//                       file's; the Role goes back to what it was on every dummy this
//                       file changed that is still in the world (alive or dead) and
//                       still has Role 1 (second reading, candidate-shown.md)
// On any error it stops acting (no more writes, the scan ends) and says so in
// 'stopped'; the adapter's call keeps passing through unchanged.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'report');
 global.scriptStageWord='';
 const say=v=>{try{return JSON.stringify(v);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e).slice(0,160);}catch(x){return 'error without readable text';}};
 const version=1;
 const existing=global.dummyClientCopy;
 if(word==='report'){
  try{return say(existing&&typeof existing.report==='function'?existing.report():{installed:false});}
  catch(e){return say({installed:true,'report-error':text(e)});}
 }
 if(word==='remove'){
  let out={disposed:false};
  try{if(existing&&typeof existing.dispose==='function'){out=existing.dispose('remove')||{};out.disposed=true;}}
  catch(e){out={disposed:false,error:text(e)};}
  global.dummyClientCopy=null;
  return say(out);
 }
 const MODES={'install-at-death':'at-death','install-from-start':'from-start'};
 if(!Object.prototype.hasOwnProperty.call(MODES,word))return say({installed:false,reason:'unknown word '+word});
 const mode=MODES[word];
 const refuse=reason=>say({installed:false,mode,reason});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return refuse('original standalone range required');
 }catch(e){return refuse('range check failed: '+text(e));}
 const life=global.localDummyLifecycle;
 if(existing&&existing.active&&existing.mode===mode&&existing.controller===pc&&life&&life.onDamage===existing.wrapper)
  return say({installed:true,mode,'already-installed':true});
 let replaced=null;
 if(existing&&typeof existing.dispose==='function'){try{replaced=existing.dispose('replaced by '+word);}catch(e){replaced={error:text(e)};}}
 global.dummyClientCopy=null;
 if(!life||!life.active||life.controller!==pc||typeof life.onDamage!=='function')return refuse('no dummy lifecycle adapter is installed for this range');
 if(life.version!==3)return refuse('the installed lifecycle adapter is version '+life.version+', not 3');
 if(typeof BP_Spectre_Bot_ShootingRange_Dummy_C==='undefined')return refuse('the dummy class is not reachable');

 const CLIENT_COPY=1,TODAY=3,SCAN_MS=200;
 const started=Date.now();
 const ms=()=>Date.now()-started;
 const original=life.onDamage;
 const state={version,mode,controller:pc,active:true,acting:true,stopped:null,wrapper:null,
  'deaths-seen':0,writes:0,'already-changed':0,'not-role-3':0,'living-skipped':0,'gone-skipped':0,scans:0,
  deaths:[],errors:[],'put-back':null,replaced};
 const changed=new Map();   // pawn -> its entry in state.changed
 let timer=null;
 const read=fn=>{try{const v=fn();return v===undefined?null:v;}catch(e){return null;}};
 const nameOf=p=>read(()=>String(p).slice(1,52));
 const isDummy=p=>!!p&&read(()=>String(p).startsWith('[BP_Spectre_Bot_ShootingRange_Dummy_C_'))===true;
 const gone=p=>{
  if(!p)return true;
  try{return typeof UJavascriptLibrary!=='undefined'&&UJavascriptLibrary.IsPendingKill(p)===true;}catch(e){return true;}
 };
 const roleOf=p=>{const r=p.Role;return typeof r==='number'?r:null;};
 const remoteOf=p=>read(()=>p.GetRemoteRole());
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const stopActing=reason=>{
  if(state.acting){state.acting=false;state.stopped={at:ms(),reason:String(reason).slice(0,200)};}
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
 };
 const fail=(where,e)=>{
  state.errors.push(where+': '+text(e));if(state.errors.length>12)state.errors.shift();
  stopActing('error in '+where);
 };
 // The one write. Returns what happened, for the record.
 const give=(p,why)=>{
  if(!state.acting)return 'not acting';
  if(changed.has(p)){state['already-changed']++;return 'already changed';}
  if(gone(p)){state['gone-skipped']++;return 'gone';}
  const before=roleOf(p);
  if(before!==TODAY){state['not-role-3']++;return 'not written: role was '+before;}
  const entry={at:ms(),pawn:nameOf(p),why,'role-before':before,'role-after':null,'remote-role':remoteOf(p),'put-back':null};
  // Kept before the write, so that remove can still put back a write that threw half way.
  changed.set(p,entry);
  p.Role=CLIENT_COPY;
  state.writes++;
  entry['role-after']=roleOf(p);
  if(entry['role-after']!==CLIENT_COPY){stopActing('the write did not take: role reads '+entry['role-after']);return 'did not take';}
  return 'written';
 };
 const deadNow=p=>{const hp=read(()=>p.AvatarState.getHealth());return {hp,dead:typeof hp==='number'&&hp<=0};};

 const wrapper=function(dummy){
  let row=null;
  if(state.active){
   try{
    if(isDummy(dummy)){
     row={at:ms(),pawn:nameOf(dummy),'role-before':read(()=>roleOf(dummy)),called:'the adapter call (OnDeathBP when it dies)',write:null};
     if(mode==='from-start'&&state.acting&&!changed.has(dummy)&&!gone(dummy))row.write=give(dummy,'at the adapter call, before it');
    }
   }catch(e){fail('before the adapter call',e);if(row)row.error=text(e);}
  }
  let result;
  try{result=original.apply(this,arguments);}
  catch(e){result='Lifecycle error: '+text(e);if(state.active)fail('the adapter call',e);}
  if(row&&state.active){
   try{
    row.result=String(result).slice(0,80);
    if(result==='Original range death graph'){
     state['deaths-seen']++;
     row.called='OnDeathBP by the lifecycle adapter';
     const d=deadNow(dummy);row.hp=d.hp;
     // 1: the dummy's graph has already run inside this call (the bridge's piece passed it).
     row['graph-ran-in-call']=read(()=>dummy.bIsDead?1:0);
     if(mode==='at-death'){
      if(!d.dead){state['living-skipped']++;row.write='not written: health '+d.hp;}
      else if(state.acting&&!gone(dummy))row.write=give(dummy,'after its death call');
      else row.write=state.acting?'gone':'not acting';
     }
     row['role-after']=read(()=>roleOf(dummy));
     state.deaths.push(row);if(state.deaths.length>12)state.deaths.shift();
    }
   }catch(e){row.error=text(e);fail('after the adapter call',e);}
  }
  return result;
 };
 state.wrapper=wrapper;

 const scan=()=>{
  if(!state.active||!state.acting)return;
  try{
   if(!live()){stopActing('the range is no longer live');return;}
   state.scans++;
   for(const p of Array.from(LibGameplay.GetAllActorsOfClass(GWorld,BP_Spectre_Bot_ShootingRange_Dummy_C).OutActors)){
    if(!state.acting)break;
    if(isDummy(p)&&!changed.has(p))give(p,'seen by the scan');
   }
  }catch(e){fail('scan',e);}
 };

 state.report=function(){
  const r={};
  for(const k of ['version','mode','active','acting','stopped','deaths-seen','writes','already-changed','not-role-3','living-skipped','gone-skipped','scans','deaths','errors','put-back','replaced'])r[k]=state[k];
  r.changed=[];
  // 'lingering-dead': changed bodies that are dead and still in the world (the range's removal of
  // the old body did not happen, or not yet). A term of the runs, not a fault of this file.
  r['lingering-dead']=0;
  for(const [p,e] of changed){
   const g=gone(p);
   if(!g&&(read(()=>p.bIsDead)===true||deadNow(p).dead))r['lingering-dead']++;
   r.changed.push(Object.assign({},e,{'role-now':g?'gone':read(()=>roleOf(p))}));
  }
  if(r.changed.length>24)r.changed=r.changed.slice(-24);
  r.attached=!!(global.localDummyLifecycle&&global.localDummyLifecycle.onDamage===wrapper);
  r['scan-running']=timer!==null;
  return r;
 };
 state.dispose=function(why){
  const out={why:String(why||'dispose'),unwrapped:false,restored:0,'restored-dead':0,gone:0,'changed-since':0,'restore-errors':0};
  state.active=false;stopActing(out.why);
  try{if(life.onDamage===wrapper){life.onDamage=original;out.unwrapped=true;}}catch(e){out['unwrap-error']=text(e);}
  for(const [p,e] of changed){
   try{
    if(gone(p)){out.gone++;e['put-back']='gone';continue;}
    // Second reading: a dead body that is still in the world is put back too. Its removal by the
    // range may have been refused under Role 1 (the life-span setter image+0x55e1ce0 arms its timer
    // only for Role 3 or a torn-off actor, 0x55e1d05..0x55e1d20, READ; the engine's DestroyActor
    // refusal of a non-authority actor is INFERRED, not found in the image), and it must not stay a
    // client copy after this file is gone.
    const dead=read(()=>p.bIsDead)===true||deadNow(p).dead;
    if(roleOf(p)!==CLIENT_COPY){out['changed-since']++;e['put-back']='left: role is '+roleOf(p);continue;}
    p.Role=e['role-before'];
    e['put-back']=roleOf(p)===e['role-before']?(dead?'restored (dead, still in the world)':'restored'):'did not take';
    if(roleOf(p)===e['role-before']){out.restored++;if(dead)out['restored-dead']++;}else out['restore-errors']++;
   }catch(x){out['restore-errors']++;e['put-back']='error: '+text(x);}
  }
  state['put-back']=out;
  if(global.dummyClientCopy===state)global.dummyClientCopy=null;
  return out;
 };

 try{life.onDamage=wrapper;}catch(e){return refuse('the adapter call cannot be wrapped: '+text(e));}
 if(life.onDamage!==wrapper)return refuse('the adapter call did not take the wrapper');
 global.dummyClientCopy=state;
 if(mode==='from-start'){
  scan();
  if(state.acting){
   try{timer=setInterval(()=>{try{scan();}catch(e){}},SCAN_MS);}catch(e){fail('timer',e);}
  }
 }
 return say({installed:true,version,mode,attached:life.onDamage===wrapper,acting:state.acting,stopped:state.stopped,
  writes:state.writes,changed:Array.from(changed.values()),'adapter-version':life.version,errors:state.errors,replaced});
})();
