// CANDIDATE, for an unattended test session only. Not part of any build. Unmeasured as a
// whole: it has never run in the game. Notes and evidence: tools/pending/death/enemy-presentation.md.
// It joins mod/candidate/dummy-client-copy.js (the Role) and mod/candidate/dummy-flinch.js (the
// flinch sender) in one file, since a setup step is one file, and adds the one thing the two
// lacked: the range's own removal of the dead body.
//
// What was MEASURED in block 1129 (tools/pending/block-1129/judgment.md):
//  - a range dummy pawn at Role 3 (as the standalone game has it) shows no flinch and a death
//    montage whose pose does not move (flinch1, deathfacts1, deathpics1);
//  - at Role 1, the Role a client's copy of an enemy had, the death montage moves the pose
//    (deathshow1 and deathshow2: 43 moving samples in a row, physics on at +753 ms, the row after
//    the montage's last) and the Blueprint's own flinch shows on each of five hits (flinch2);
//  - but a body still at Role 1 when the range removes it is not removed (lingering-dead 1 in
//    deathshow1, deathshow2 and flinch2), while the range's new dummy does appear (death facts'
//    dummies-seen, +1,604 and +1,599 ms). In the control the old body is pending kill at +1,488 ms
//    and gone by +1,584 (deathfacts1).
// READ (logs/dummy-death-blueprint-v43a.txt, ExecuteUbergraph_BP_ShootingRange_BotSpawn, disassembled):
// the spawner's OnDeath (entry 0x1ce8) tests the guard ^AAYNyxJi0oiPATHJ7-JpS4XnT on the spawner itself,
// waits its own Delay (a member, 0x1d06) and then, at 0x000f, calls by name with the old pawn (INFERRED
// KickBot: one parameter, the spawner's only one-parameter function taking a pawn) when it is valid.
// KickBot unpossesses the pawn's controller and, when a game-mode flag allows, has the game mode drop
// the controller and calls a function by name on the pawn (0x01ae..0x01d7). Which engine call
// removes the body is not read; that it is refused for a Role-1 actor is MEASURED (above), the cause
// INFERRED (the engine's DestroyActor refuses a non-authority actor; the life-span setter
// image+0x55e1ce0 arms only for Role 3, READ 0x55e1d05..0x55e1d20).
//
// So this file gives a range dummy Role 1 while its animation is to be shown and gives it its Role
// back once its death animation is over, before the spawner's Delay ends:
//  - Role 1 (STAND-IN, named: the value a client's copy had; RemoteRole is not changed):
//      'install', 'install-at-hit' (the default; no word means 'install')
//                        only a dummy that is hit: just before its flinch is sent, or right after
//                        the lifecycle adapter's death call (deathshow1's order); a fresh dummy keeps
//                        Role 3 through its weapon draw. MEASURED in run enemy3 (block 1130c,
//                        tools/pending/block-1130c/run-enemy3.md): flinch on every non-killing hit
//                        and the death animation on the first dummy and on the one the range spawned
//                        after it, whose weapon draw moved for 54 samples; each body removed and the
//                        next dummy about 1.5 s after each kill.
//      'install-from-spawn'  for tests only: every range dummy as soon as it is seen (a look every
//                        200 ms, and at the death call or a hit if the look has not seen it yet): the
//                        arrangement the runs flinch2, deathshow2, enemy1 and enemy2 measured. MEASURED
//                        cost: a dummy given Role 1 about 140 ms after its own spawn froze (its draw
//                        stopped after 10 samples, its flinch montages started and no bone moved:
//                        enemy2; deathshow2, observation 3).
//  - Role 3 back (the value read before the write, not a number of this file's own): when the dead
//    body's mesh simulates physics, the game's own ragdoll start at the death montage's end
//    (MEASURED one 16 ms row after the montage's last in deathfacts1, deathshow1, deathshow2; a
//    Role-3 ragdoll falls, deathpics1). Seen by a look every 50 ms (STAND-IN for a notification:
//    the look's period). Backstop: if a newer dummy appears while a dead body is still at Role 1,
//    it is put back then ('restored-late'; the removal has then most likely been missed).
// The flinch sender is mod/candidate/dummy-flinch.js's, unchanged in what it calls and with what
// (its header gives the stand-ins: hit location, component, bone, shot direction, damage type),
// chained after any consumer already on the damage feedback's consumer hook (the kill feed's step).
//
// Words (global.scriptStageWord, taken once; none means install, as in the range setup):
//   install, install-at-hit, install-from-spawn   as above
//   report                    the record
//   remove                    dispose: the death call and the hook are put back when they still hold
//                             this file's; Role 3 goes back on every body it changed that is still in
//                             the world and still reads 1 (alive, dying or dead); its own delegate bindings off
// It never acts on the player's bodies or on anything that is not a range dummy. On any error of
// its own it halts ('halted', 'halt-reason'), puts the Roles back and passes every call and hit on
// unchanged. Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names
// in script text.
// Every reply, whatever the word and whatever happened, begins with "ran":true: the range setup
// judges a step by a text its reply must contain (tools/LocalRangeBridge.cpp, lifeRunStep: strstr;
// a reply longer than its 8 KB buffer keeps only a prefix) and stops with the player's input held
// when that text is missing, so the setup's success text for this optional step is that field and
// nothing else. Whether the arrangement was installed is in 'installed', and why not in 'reason'.
// No error of this file leaves it: one that is not answered on its own is answered as installed
// false, after anything already attached is taken off again.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=v=>{
  try{return JSON.stringify(Object.assign({ran:true},v));}
  catch(e){try{return JSON.stringify({ran:true,installed:!!v&&v.installed===true,error:'reply not serializable'});}catch(x){return '{"ran":true,"error":"reply not serializable"}';}}
 };
 const text=e=>{try{return String(e).slice(0,160);}catch(x){return 'error without readable text';}};
 let partial=null;
 try{
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const version=2;
 const existing=global.localEnemyPresentation;
 if(word==='report'){
  try{return say(existing&&typeof existing.report==='function'?existing.report():{installed:false});}
  catch(e){return say({installed:true,'report-error':text(e)});}
 }
 if(word==='remove'){
  let out={disposed:false};
  try{if(existing&&typeof existing.dispose==='function'){out=existing.dispose('remove')||{};out.disposed=true;}}
  catch(e){out={disposed:false,error:text(e)};}
  global.localEnemyPresentation=null;
  return say(out);
 }
 const modes={'install':'at-hit','install-at-hit':'at-hit','install-from-spawn':'from-start'};
 if(!Object.prototype.hasOwnProperty.call(modes,word))return say({installed:false,reason:'unknown word '+word});
 const mode=modes[word];
 const refuse=reason=>say({installed:false,mode,reason});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return refuse('original standalone range required');
 }catch(e){return refuse('range check failed: '+text(e));}
 const life=global.localDummyLifecycle;
 const feed=global.localDamageFeedback;
 if(existing&&existing.active&&existing.mode===mode&&existing.controller===pc&&life&&life.onDamage===existing.wrapper&&feed&&feed.onAnnounce===existing.consumer)
  return say({installed:true,mode,'already-installed':true});
 let replaced=null;
 if(existing&&typeof existing.dispose==='function'){try{replaced=existing.dispose('replaced by '+word);}catch(e){replaced={error:text(e)};}}
 global.localEnemyPresentation=null;
 if(!life||!life.active||life.controller!==pc||typeof life.onDamage!=='function')return refuse('no dummy lifecycle adapter is installed for this range');
 if(life.version!==3)return refuse('the installed lifecycle adapter is version '+life.version+', not 3');
 if(!feed||!feed.active||feed.controller!==pc)return refuse('no damage feedback adapter is installed for this range');
 if(!('onAnnounce' in feed))return refuse('the installed damage feedback adapter (version '+feed.version+') has no consumer hook');
 if(typeof BP_Spectre_Bot_ShootingRange_Dummy_C==='undefined')return refuse('the dummy class is not reachable');

 const clientcopy=1,today=3,tickms=50,scanevery=4,cap=60;
 // The pawn bool HitReaction sets (dummy-flinch.js: INFERRED from the row order). Read only.
 const hitflag='^AAME0i5CBWOH4dCDU3L4uaMpd';
 const started=Date.now();
 const ms=()=>Date.now()-started;
 const original=life.onDamage;
 // A consumer already on the hook (the kill feed step from v65) keeps getting every hit, first.
 const earlier=typeof feed.onAnnounce==='function'?feed.onAnnounce:null;
 const flinch={'hits-seen':0,broadcasts:0,heard:0,'heard-outside':0,'skipped-not-dummy':0,'skipped-own-body':0,'skipped-no-pawn':0,
  'skipped-kill':0,'skipped-dead-flag':0,'skipped-no-damage':0,'skipped-no-direction':0,'skipped-cap':0,'skipped-halted':0,
  'skipped-busy':0,'earlier-errors':0,recent:[]};
 const state={version,mode,controller:pc,active:true,acting:true,halted:false,'halt-reason':null,stopped:null,wrapper:null,consumer:null,
  writes:0,'put-back':0,'deaths-seen':0,'restored-physics':0,'restored-late':0,'already-changed':0,'not-role-3':0,'dead-skipped':0,
  'gone-skipped':0,'own-body-skipped':0,'adapter-errors':0,ticks:0,scans:0,deaths:[],errors:[],'last-put-back':null,replaced,flinch};
 const bodies=new Map();   // pawn -> its record: every dummy this file gave Role 1
 const seen=new Map();     // pawn -> {dummy, name, seen-at, gone-at}: every range dummy seen
 const deadseen=new Set();
 const pawns=[];           // own bindings on dummy pawns' OnTakePointDamage: [pawn, channel, handle]
 let timer=null,calling=false,expecting=null,count=0;
 const read=fn=>{try{const v=fn();return v===undefined?null:v;}catch(e){return null;}};
 const flag=fn=>{const v=read(fn);return v===null?null:(v?1:0);};
 const round=v=>typeof v==='number'?Math.round(v*1000)/1000:null;
 const named=o=>o?String(o).slice(1).split(' ')[0].slice(0,60):'none';
 const nameof=p=>read(()=>String(p).slice(1,52));
 const isdummy=p=>!!p&&read(()=>String(p).startsWith('[BP_Spectre_Bot_ShootingRange_Dummy_C_'))===true;
 const gone=p=>{
  if(!p)return true;
  try{return typeof UJavascriptLibrary!=='undefined'&&UJavascriptLibrary.IsPendingKill(p)===true;}catch(e){return true;}
 };
 const roleof=p=>{const r=p.Role;return typeof r==='number'?r:null;};
 // Dead: the dummy's own graph set its flag (the body keeps it); or the health of an avatar state
 // that is still this pawn's is 0 (the avatar state moves to the new dummy at the respawn,
 // MEASURED in deathshow2, so a body's health is read only while the avatar names it).
 const deadnow=p=>{
  if(read(()=>p.bIsDead)===true)return true;
  const avatar=read(()=>p.AvatarState);
  if(!avatar||read(()=>avatar.getPawn())!==p)return false;
  const hp=read(()=>avatar.getHealth());
  return typeof hp==='number'&&hp<=0;
 };
 const ownbody=p=>{
  const mine=read(()=>Array.from(pc.PlayerState.getAvatarPawns()))||[];
  return mine.includes(p)||p===read(()=>pc.K2_GetPawn());
 };
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const mark=note=>{try{if(global.soundCapture)global.soundCapture.mark(note);}catch(e){}};
 const fail=(where,e)=>{state.errors.push(where+': '+text(e));if(state.errors.length>12)state.errors.shift();};
 const stopacting=reason=>{
  if(state.acting){state.acting=false;state.stopped={at:ms(),reason:String(reason).slice(0,200)};}
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
 };
 // Role back on one body: only when it still reads the value this file wrote.
 const putback=(p,entry,why)=>{
  if(gone(p)){entry.phase='gone';entry['put-back']='gone';return 'gone';}
  const now=roleof(p);
  if(now!==clientcopy){entry.phase='left';entry['put-back']='left: role is '+now;return 'left';}
  p.Role=entry['role-before'];
  const after=roleof(p);
  if(after!==entry['role-before']){entry['put-back']='did not take: role reads '+after;throw Error('the put-back did not take: role reads '+after);}
  entry.phase='restored';entry['put-back']='restored';entry['restored-at']=ms();entry['restored-why']=why;
  if(typeof entry['death-at']==='number')entry['restored-after-death-ms']=entry['restored-at']-entry['death-at'];
  state['put-back']++;
  return 'restored';
 };
 // Every body still given Role 1, each on its own (used by halt and dispose; never throws).
 const putbackall=why=>{
  const out={why:String(why),restored:0,'restored-dying':0,gone:0,'changed-since':0,'restore-errors':0};
  for(const [p,e] of bodies){
   if(e.phase!=='living'&&e.phase!=='dying')continue;
   const dying=e.phase==='dying';
   try{
    const r=putback(p,e,why);
    if(r==='restored'){out.restored++;if(dying||read(()=>deadnow(p))===true)out['restored-dying']++;}
    else if(r==='gone')out.gone++;else out['changed-since']++;
   }catch(x){out['restore-errors']++;if(!String(e['put-back']).startsWith('did not take'))e['put-back']='error: '+text(x);}
  }
  state['last-put-back']=out;
  return out;
 };
 const halt=(where,e)=>{
  fail(where,e);
  if(!state.halted){state.halted=true;state['halt-reason']=where+': '+text(e);}
  stopacting('halted: '+where);
  calling=false;expecting=null;
  putbackall('halted');
 };
 // The one write. Returns what happened, for the record; throws when the write does not take.
 const give=(p,why)=>{
  if(!state.acting)return 'not acting';
  if(bodies.has(p)){state['already-changed']++;return 'already changed';}
  if(!isdummy(p))return 'not a dummy';
  if(gone(p)){state['gone-skipped']++;return 'gone';}
  if(ownbody(p)){state['own-body-skipped']++;return 'own body';}
  const before=roleof(p);
  if(before!==today){state['not-role-3']++;return 'not written: role was '+before;}
  const entry={at:ms(),pawn:nameof(p),why,'role-before':before,'role-after':null,'remote-role':read(()=>p.GetRemoteRole()),
   phase:'living','death-at':null,'physics-at':null,'restored-at':null,'restored-why':null,'restored-after-death-ms':null,'put-back':null};
  // Kept before the write, so that a put-back can still reach a write that threw half way.
  bodies.set(p,entry);
  p.Role=clientcopy;
  state.writes++;
  entry['role-after']=roleof(p);
  if(entry['role-after']!==clientcopy)throw Error('the write did not take: role reads '+entry['role-after']);
  return 'written';
 };
 const dying=(p,at)=>{const e=bodies.get(p);if(e&&e.phase==='living'){e.phase='dying';e['death-at']=at;}};

 // The lifecycle adapter's death call (it calls the dummy's OnDeathBP; mod/restore-local-dummy-lifecycle.js 19).
 const wrapper=function(dummy){
  let row=null;
  if(state.active&&!state.halted){
   try{
    if(isdummy(dummy)){
     row={at:ms(),pawn:nameof(dummy),'role-before':read(()=>roleof(dummy)),write:null};
     if(mode==='from-start'&&state.acting&&!bodies.has(dummy)&&!gone(dummy))row.write=give(dummy,'at the death call, before it');
    }
   }catch(e){if(row)row.error=text(e);halt('before the death call',e);}
  }
  let result;
  try{result=original.apply(this,arguments);}
  // Nothing throws out of the wrapper: an error of the adapter's own is answered as the adapter
  // answers its own (restore-local-dummy-lifecycle.js 20) and counted; it is not this file's error.
  catch(e){state['adapter-errors']++;fail('the adapter',e);result='Lifecycle error: '+text(e);}
  if(row&&state.active&&!state.halted){
   try{
    row.result=String(result).slice(0,80);
    if(result==='Original range death graph'){
     state['deaths-seen']++;
     if(mode==='at-hit'&&state.acting&&!bodies.has(dummy)&&!gone(dummy))row.write=give(dummy,'after its death call');
     dying(dummy,row.at);
     row['role-after']=read(()=>roleof(dummy));
     state.deaths.push(row);if(state.deaths.length>12)state.deaths.shift();
    }
   }catch(e){row.error=text(e);halt('after the death call',e);}
  }
  return result;
 };
 state.wrapper=wrapper;

 // The look: dead bodies' Role back at their ragdoll start; the dummies seen; Role 1 for new ones.
 const scan=install=>{
  state.scans++;
  const now=ms();
  const list=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,BP_Spectre_Bot_ShootingRange_Dummy_C).OutActors);
  for(const [p,s] of seen)if(s['gone-at']===null&&(gone(p)||!list.includes(p)))s['gone-at']=now;
  for(const p of Array.from(deadseen))if(gone(p))deadseen.delete(p);
  for(const p of list){
   if(!isdummy(p)||seen.has(p))continue;
   seen.set(p,{dummy:count++,name:nameof(p),'seen-at':now,'gone-at':null,'role-seen':read(()=>roleof(p))});
   if(Array.from(seen.keys()).length>24){const first=seen.keys().next().value;seen.delete(first);}
   if(!install){
    // A newer dummy while a dead body still has Role 1: its removal is most likely missed already.
    for(const [q,e] of bodies)if(e.phase==='dying'&&putback(q,e,'a newer dummy appeared')==='restored')state['restored-late']++;
   }
  }
  if(mode!=='from-start')return;
  for(const p of list){
   if(!state.acting)break;
   if(!isdummy(p)||bodies.has(p))continue;
   if(deadnow(p)){if(!deadseen.has(p)){deadseen.add(p);state['dead-skipped']++;}continue;}
   give(p,'seen by the look');
  }
 };
 const tick=()=>{
  if(!state.active||!state.acting)return;
  try{
   if(!live()){stopacting('the range is no longer live');return;}
   state.ticks++;
   for(const [p,e] of bodies){
    if(e.phase!=='living'&&e.phase!=='dying')continue;
    if(gone(p)){e.phase='gone';e['put-back']='gone';continue;}
    if(e.phase==='living'){if(deadnow(p))dying(p,ms());else continue;}
    const mesh=p.Mesh;
    let physics=read(()=>mesh.IsAnySimulatingPhysics());
    if(physics===null)physics=read(()=>mesh.IsSimulatingPhysics());
    if(physics===true){e['physics-at']=ms();if(putback(p,e,'physics on')==='restored')state['restored-physics']++;}
   }
   if(state.ticks%scanevery===0)scan(false);
  }catch(e){halt('look',e);}
 };

 // The flinch sender (mod/candidate/dummy-flinch.js, the same calls with the same arguments).
 const listen=(pawn,channel)=>{
  if(pawns.some(p=>p[0]===pawn))return;
  try{
   const handle=channel.Add(function(){
    if(!state.active)return;
    if(calling&&expecting===pawn)flinch.heard++;else flinch['heard-outside']++;
   });
   pawns.push([pawn,channel,handle]);
   while(pawns.length>8){const old=pawns.shift();try{old[1].Remove(old[2]);}catch(e){}}
  }catch(e){fail('listen',e);}
 };
 const look=(pawn,mesh)=>{
  const anim=read(()=>mesh.GetAnimInstance());
  const montage=anim?read(()=>anim.GetCurrentActiveMontage()):null;
  return {montage:named(montage),'montage-at':montage?round(read(()=>anim.Montage_GetPosition(montage))):null,
   'any-montage':anim?flag(()=>anim.IsAnyMontagePlaying()):null,'hit-flag':flag(()=>pawn[hitflag])};
 };
 const skip=(row,kind)=>{flinch['skipped-'+kind]++;row.called='nothing';row.why=kind;};
 const own=function(entry,owned,victim,hit){
  if(!live())return;
  flinch['hits-seen']++;
  const row={at:ms(),kill:!!(entry&&entry.kill)};
  flinch.recent.push(row);
  if(flinch.recent.length>24)flinch.recent.shift();
  if(state.halted){skip(row,'halted');return;}
  if(calling){skip(row,'busy');return;}
  const pawn=read(()=>victim.getPawn());
  if(!pawn){skip(row,'no-pawn');return;}
  row.pawn=named(pawn);
  if(!/^\[BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(pawn))){skip(row,'not-dummy');return;}
  if(ownbody(pawn)){skip(row,'own-body');return;}
  if(row.kill){skip(row,'kill');return;}
  if(read(()=>pawn.bIsDead)===true){skip(row,'dead-flag');return;}
  const amount=-(Math.min(Number(entry.health)||0,0)+Math.min(Number(entry.armor)||0,0));
  if(!(amount>0)){skip(row,'no-damage');return;}
  if(flinch.broadcasts>=cap){skip(row,'cap');return;}
  // From here on a failure halts the candidate.
  let channel,mesh,from,to;
  try{
   if(state.acting&&!bodies.has(pawn))row.role=give(pawn,'at a hit, before its flinch');
   channel=pawn.OnTakePointDamage;
   if(!channel||typeof channel.Broadcast!=='function')throw Error('the pawn offers no point damage broadcast');
   mesh=pawn.Mesh;
   from=pc.PlayerCameraManager.K2_GetActorLocation();
   to=pawn.K2_GetActorLocation();
  }catch(e){halt('facts',e);row.called='nothing';row.why='halted';return;}
  const dx=to.X-from.X,dy=to.Y-from.Y,dz=to.Z-from.Z,span=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(!(span>1)){skip(row,'no-direction');return;}
  let direction,location,kind;
  try{
   direction=new FVector();direction.X=dx/span;direction.Y=dy/span;direction.Z=dz/span;
   location=new FVector();location.X=to.X;location.Y=to.Y;location.Z=to.Z;
   kind=read(()=>UDamageType.GetDefaultObject());
  }catch(e){halt('arguments',e);row.called='nothing';row.why='halted';return;}
  row.with={damage:round(amount),direction:[round(direction.X),round(direction.Y),round(direction.Z)],
   location:[round(to.X),round(to.Y),round(to.Z)],bone:'',component:named(mesh),'damage-type':named(kind),
   causer:named(hit&&hit.weapon?hit.weapon:null),instigator:named(pc),'pawn-yaw':round(read(()=>pawn.K2_GetActorRotation().Yaw))};
  row.gates={'is-alive':flag(()=>pawn.IsAlive()),'first-person':flag(()=>pawn.IsFirstPerson()),
   'locally-controlled':flag(()=>pawn.IsLocallyControlled()),'player-controlled':flag(()=>pawn.IsPlayerControlled()),
   'bot-controlled':flag(()=>pawn.IsBotControlled()),'local-role':read(()=>pawn.GetLocalRole())};
  row['bound-before']=flag(()=>channel.IsBound());
  row.before=look(pawn,mesh);
  listen(pawn,channel);
  const heard=flinch.heard;
  calling=true;expecting=pawn;
  try{
   channel.Broadcast(pawn,amount,pc,location,mesh,'',direction,kind,hit&&hit.weapon?hit.weapon:null);
   flinch.broadcasts++;row.called='take-point-damage';
  }catch(e){halt('broadcast',e);row.called='take-point-damage-failed';}
  finally{calling=false;expecting=null;}
  row.heard=flinch.heard-heard;
  row.after=look(pawn,mesh);
  mark('enemy-presentation '+row.called+' montage '+row.after.montage);
 };
 const consumer=function(entry,owned,victim,hit){
  if(earlier){try{earlier(entry,owned,victim,hit);}catch(e){flinch['earlier-errors']++;fail('earlier',e);}}
  try{own(entry,owned,victim,hit);}catch(e){calling=false;expecting=null;if(state.active)halt('hit',e);}
 };
 state.consumer=consumer;

 state.report=function(){
  const r={};
  for(const k of ['version','mode','active','acting','halted','halt-reason','stopped','writes','put-back','deaths-seen','restored-physics','restored-late',
   'already-changed','not-role-3','dead-skipped','gone-skipped','own-body-skipped','adapter-errors','ticks','scans','deaths','errors','last-put-back','replaced'])r[k]=state[k];
  r.bodies=[];
  // 'lingering-dead': changed bodies that are dead and still in the world. Between the put-back and
  // the range's removal (about 0.7 s) that is 1 by design; seconds after a kill it means the removal
  // was missed.
  r['lingering-dead']=0;r['dying-now']=0;
  for(const [p,e] of bodies){
   const g=gone(p);
   if(!g&&read(()=>deadnow(p))===true)r['lingering-dead']++;
   if(e.phase==='dying')r['dying-now']++;
   r.bodies.push(Object.assign({},e,{'role-now':g?'gone':read(()=>roleof(p))}));
  }
  if(r.bodies.length>24)r.bodies=r.bodies.slice(-24);
  r.dummies=Array.from(seen.values()).map(s=>Object.assign({},s));
  r['death-call-attached']=!!(global.localDummyLifecycle&&global.localDummyLifecycle.onDamage===wrapper);
  // False once the feedback adapter was reinstalled or disposed, or a later consumer sits on top.
  r.attached=!!(global.localDamageFeedback&&global.localDamageFeedback.active&&global.localDamageFeedback.onAnnounce===consumer);
  r.chained=!!earlier;
  r['listening-pawns']=pawns.length;
  r['look-running']=timer!==null;
  const f={};
  for(const k of Object.keys(flinch))f[k]=k==='recent'?flinch.recent.slice():flinch[k];
  r.flinch=f;
  return r;
 };
 state.dispose=function(why){
  const reason=String(why||'dispose');
  state.active=false;stopacting(reason);calling=false;expecting=null;
  const out={why:reason,unwrapped:false,unhooked:false};
  try{if(life.onDamage===wrapper){life.onDamage=original;out.unwrapped=true;}}catch(e){out['unwrap-error']=text(e);}
  // Put back what the hook held before, only if it still holds this consumer.
  try{if(feed.onAnnounce===consumer){feed.onAnnounce=earlier;out.unhooked=true;}}catch(e){out['unhook-error']=text(e);}
  try{const now=global.localDamageFeedback;if(now&&now!==feed&&now.onAnnounce===consumer){now.onAnnounce=null;out.unhooked=true;}}catch(e){}
  while(pawns.length){const p=pawns.shift();try{p[1].Remove(p[2]);}catch(e){}}
  Object.assign(out,putbackall(reason));
  if(global.localEnemyPresentation===state)global.localEnemyPresentation=null;
  return out;
 };
 partial=state;

 try{life.onDamage=wrapper;}catch(e){return refuse('the death call cannot be wrapped: '+text(e));}
 if(life.onDamage!==wrapper)return refuse('the death call did not take the wrapper');
 try{feed.onAnnounce=consumer;}catch(e){try{life.onDamage=original;}catch(x){}return refuse('the consumer hook cannot be set: '+text(e));}
 global.localEnemyPresentation=state;
 try{scan(true);}catch(e){halt('first look',e);}
 if(state.acting){
  try{timer=setInterval(()=>{try{tick();}catch(e){}},tickms);}catch(e){halt('timer',e);}
 }
 const changed=Array.from(bodies.values()).map(e=>({pawn:e.pawn,why:e.why,'role-before':e['role-before'],'role-after':e['role-after']}));
 return say({installed:true,version,mode,'death-call-attached':life.onDamage===wrapper,attached:feed.onAnnounce===consumer,chained:!!earlier,
  acting:state.acting,halted:state.halted,'halt-reason':state['halt-reason'],writes:state.writes,changed,dummies:Array.from(seen.keys()).length,
  'adapter-version':life.version,'feedback-version':feed.version,errors:state.errors,replaced});
 }catch(e){
  // Anything attached before the error is taken off again; the setup goes on without the arrangement.
  let undone=null;
  try{global.scriptStageWord='';}catch(x){}
  try{if(partial&&typeof partial.dispose==='function')undone=partial.dispose('the step threw');}catch(x){undone={error:text(x)};}
  try{if(partial&&global.localEnemyPresentation===partial)global.localEnemyPresentation=null;}catch(x){}
  return say({installed:false,reason:'the step threw: '+text(e),undone});
 }
})();
