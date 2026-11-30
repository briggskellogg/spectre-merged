// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
// Notes and evidence: tools/pending/death/candidate-flinch.md.
//
// What the original does (READ in logs/dummy-blueprint-v42d.txt, decoded by hand
// with the UE 4.27 opcode table; the notes give offsets):
//  - BP_Spectre_Pawn_FT_C, the parent of the range dummy, binds three of the
//    actor's damage delegates in its BeginPlay (ubergraph 0x13e3 -> 0x017e..0x01e9).
//    Its event with nine parameters, OnTakePointDamageEvent, is the one bound to
//    OnTakePointDamage (INFERRED from the parameter counts 9/7/5 of the three
//    events and the property order of Actor in logs/range-properties.tsv).
//  - That event (ubergraph 0x1a3c) calls HitReaction(BoneName, ShotFromDirection,
//    HitLocation) and then StartHitReactionTimeline(), with no condition.
//  - HitReaction (0x1a74) sets one pawn bool, gets a 2D value from the native
//    pawn function at image+0x36cce40 (dot products of the shot direction with
//    the pawn's facing and its facing turned 90 degrees about z; the location
//    argument is read and not used) and passes it to PlayFlinchMontage, which
//    returns when the pawn is not alive (thunk 0x36c6a40 = !avatar IsDead) and a
//    second, unnamed bool is false; otherwise it picks one montage at random from
//    one of four Blueprint arrays by the 2D value and calls the mesh's anim
//    instance's Montage_Play(montage, 1.0, MontageLength, 0, false).
//  - StartHitReactionTimeline (0x1c24) only stamps the time of the last hit when
//    the cooldown has passed. It plays nothing.
//  - The range dummy class overrides none of these.
//  - Nothing in the script sends OnTakePointDamage. The original client's sender
//    is not in the image (INFERRED: OnRep_LastTakeHitInfo, whose body sits behind
//    the run-time table, thunk 0x36c3990).
//
// What this does: for every hit on a range dummy that the damage feedback's
// consumer hook reports (mod/restore-local-damage-feedback.js v4, after any
// consumer already attached), it broadcasts that dummy pawn's own
// OnTakePointDamage delegate, so the Blueprint's own bound event runs the rest.
// The call shape is the script's own Broadcast of a native actor delegate
// (bundle 204613, OnTakeAnyDamage). It applies no damage and writes nothing.
//
// The arguments, and which of them are stand-ins:
//  - DamagedActor: the victim avatar state's pawn (real).
//  - Damage: the health and armour this hit really took, as a positive number
//    (real values; NOT SOURCED whether the server passed health only).
//  - InstigatedBy: LocalRangeController, the shooter's controller (real; the
//    adapter only reports hits of the local player).
//  - HitLocation: STAND-IN, the dummy actor's location. The Blueprint passes it
//    on as ImpactOrigin, which 0x36cce40 does not use (READ).
//  - FHitComponent: STAND-IN, the dummy's Mesh. Not used by the event (READ).
//  - BoneName: STAND-IN, the empty name, as the Blueprint's own HandleFlinchEvent
//    passes it. Not used by HitReaction's body (READ).
//  - ShotFromDirection: STAND-IN, the unit vector from the local player's camera
//    (pc.PlayerCameraManager.K2_GetActorLocation) to the dummy actor's location.
//    The real one is the shot's own direction, which the hook does not have. It
//    decides which of the four arrays the montage comes from.
//  - DamageType: STAND-IN, UDamageType.GetDefaultObject(), what the script itself
//    passes at 204613. Not used by the event (READ).
//  - DamageCauser: the item the execution names (hit.weapon), as the kill feed
//    candidate passes it (real for this hit; NOT SOURCED as the server's causer).
// Not done:
//  - the killing hit (entry.kill), and any hit on a dummy whose own graph has set
//    bIsDead. On a real client the dead pawn read IsDead true and
//    PlayFlinchMontage returned. Here the death state is never written, so the
//    Blueprint's own gate would let it through: this skip is a STAND-IN for that
//    death state (INFERRED that the original's flinch did not play on the kill).
//  - the player's own bodies, and anything that is not a range dummy pawn.
//  - radial damage, and HandleFlinchEvent.
//
// Words (global.scriptStageWord, taken once; none means install):
//   install   attach to the adapter's hook (after any consumer already there)
//   report    return report()
//   remove    dispose() and clear global.localDummyFlinch
// It refuses, saying why, outside the standalone range, without the adapter or
// when the installed adapter has no hook. On any error in its own work it stops
// acting ('halted' and 'halt-reason' in the report); hits still pass on to the
// consumer that was there before. At most 60 broadcasts per install.
//
// report(): hits-seen, broadcasts, heard (this file's own listener on the pawn's
// OnTakePointDamage was called during a broadcast), heard-outside, the skips by
// kind, listening-pawns, attached, chained, halted, halt-reason, recent (the
// last 24 hits: what was called, with what, and what was read before and after:
// the active montage, whether any montage plays, the Blueprint's hit bool, the
// alive gate and the four candidates for the unnamed gate), errors.
// The labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const version=1;
 const say=v=>{try{return JSON.stringify(v);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e).slice(0,160);}catch(x){return 'error without readable text';}};
 const existing=global.localDummyFlinch;
 if(word==='report'){
  try{return say(existing&&typeof existing.report==='function'?existing.report():{installed:false});}
  catch(e){return say({installed:true,'report-error':text(e)});}
 }
 if(word==='remove'){
  let had=false;
  try{if(existing&&typeof existing.dispose==='function'){had=true;existing.dispose();}}catch(e){}
  global.localDummyFlinch=null;
  return say({disposed:had});
 }
 if(word!=='install')return say({installed:false,reason:'unknown word '+word});
 const refuse=reason=>say({installed:false,reason});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return refuse('original standalone range required');
 const feed=global.localDamageFeedback;
 if(existing&&existing.active&&existing.controller===pc&&existing.version===version&&feed&&feed.onAnnounce===existing.consumer)return say({installed:true,'already-installed':true});
 if(existing&&typeof existing.dispose==='function'){try{existing.dispose();}catch(e){}}
 global.localDummyFlinch=null;
 if(!feed||!feed.active||feed.controller!==pc)return refuse('no damage feedback adapter is installed for this range');
 if(!('onAnnounce' in feed))return refuse('the installed damage feedback adapter (version '+feed.version+') has no consumer hook');
 // A consumer already on the hook (the kill feed step from v65) keeps getting every hit, first.
 const earlier=typeof feed.onAnnounce==='function'?feed.onAnnounce:null;
 // The pawn bool HitReaction sets (ubergraph 0x1a74). Its property object sits four
 // rows after Mesh in the dump's session; in logs/range-properties.tsv that row is
 // this name, offset 1096, one byte (INFERRED from the row order). Read only.
 const hitflag='^AAME0i5CBWOH4dCDU3L4uaMpd';
 const cap=60;
 const state={version,controller:pc,active:true,consumer:null,halted:false,'halt-reason':null,
  'hits-seen':0,broadcasts:0,heard:0,'heard-outside':0,'skipped-not-dummy':0,'skipped-own-body':0,'skipped-no-pawn':0,
  'skipped-kill':0,'skipped-dead-flag':0,'skipped-no-damage':0,'skipped-no-direction':0,'skipped-cap':0,'skipped-halted':0,
  'skipped-busy':0,'earlier-errors':0,recent:[],errors:[]};
 const fail=e=>{state.errors.push(text(e));if(state.errors.length>12)state.errors.shift();};
 const halt=e=>{fail(e);if(!state.halted){state.halted=true;state['halt-reason']=text(e);}};
 const read=fn=>{try{const value=fn();return value===undefined?null:value;}catch(e){return null;}};
 const flag=fn=>{const v=read(fn);return v===null?null:(v?1:0);};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const mark=note=>{try{if(global.soundCapture)global.soundCapture.mark(note);}catch(e){}};
 const round=v=>typeof v==='number'?Math.round(v*1000)/1000:null;
 const named=o=>o?String(o).slice(1).split(' ')[0].slice(0,60):'none';
 // Own listeners on dummy pawns' OnTakePointDamage: [pawn, handle]. Bounded; the
 // range replaces the dummy after every kill.
 const pawns=[];
 let calling=false,expecting=null;
 const listen=(pawn,channel)=>{
  if(pawns.some(p=>p[0]===pawn))return;
  try{
   const handle=channel.Add(function(){
    if(!state.active)return;
    if(calling&&expecting===pawn)state.heard++;else state['heard-outside']++;
   });
   pawns.push([pawn,channel,handle]);
   while(pawns.length>8){const old=pawns.shift();try{old[1].Remove(old[2]);}catch(e){}}
  }catch(e){fail('listen: '+e);}
 };
 const look=(pawn,mesh)=>{
  const anim=read(()=>mesh.GetAnimInstance());
  const montage=anim?read(()=>anim.GetCurrentActiveMontage()):null;
  return {montage:named(montage),'montage-at':montage?round(read(()=>anim.Montage_GetPosition(montage))):null,
   'any-montage':anim?flag(()=>anim.IsAnyMontagePlaying()):null,'hit-flag':flag(()=>pawn[hitflag])};
 };
 const ownbody=pawn=>{
  const mine=read(()=>Array.from(pc.PlayerState.getAvatarPawns()))||[];
  return mine.includes(pawn)||pawn===read(()=>pc.K2_GetPawn());
 };
 const skip=(row,kind)=>{state['skipped-'+kind]++;row.called='nothing';row.why=kind;};
 const own=function(entry,owned,victim,hit){
  if(!live())return;
  state['hits-seen']++;
  const row={at:Date.now(),kill:!!(entry&&entry.kill)};
  state.recent.push(row);
  if(state.recent.length>24)state.recent.shift();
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
  if(state.broadcasts>=cap){skip(row,'cap');return;}
  // From here on a failure stops the candidate.
  let channel,mesh,from,to;
  try{
   channel=pawn.OnTakePointDamage;
   if(!channel||typeof channel.Broadcast!=='function')throw Error('the pawn offers no point damage broadcast');
   mesh=pawn.Mesh;
   from=pc.PlayerCameraManager.K2_GetActorLocation();
   to=pawn.K2_GetActorLocation();
  }catch(e){halt('facts: '+e);row.called='nothing';row.why='halted';return;}
  const dx=to.X-from.X,dy=to.Y-from.Y,dz=to.Z-from.Z,span=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(!(span>1)){skip(row,'no-direction');return;}
  let direction,location,kind;
  try{
   direction=new FVector();direction.X=dx/span;direction.Y=dy/span;direction.Z=dz/span;
   location=new FVector();location.X=to.X;location.Y=to.Y;location.Z=to.Z;
   kind=read(()=>UDamageType.GetDefaultObject());
  }catch(e){halt('arguments: '+e);row.called='nothing';row.why='halted';return;}
  row.with={damage:round(amount),direction:[round(direction.X),round(direction.Y),round(direction.Z)],
   location:[round(to.X),round(to.Y),round(to.Z)],bone:'',component:named(mesh),'damage-type':named(kind),
   causer:named(hit&&hit.weapon?hit.weapon:null),instigator:named(pc),'pawn-yaw':round(read(()=>pawn.K2_GetActorRotation().Yaw))};
  row.gates={'is-alive':flag(()=>pawn.IsAlive()),'first-person':flag(()=>pawn.IsFirstPerson()),
   'locally-controlled':flag(()=>pawn.IsLocallyControlled()),'player-controlled':flag(()=>pawn.IsPlayerControlled()),
   'bot-controlled':flag(()=>pawn.IsBotControlled()),'local-role':read(()=>pawn.GetLocalRole())};
  row['bound-before']=flag(()=>channel.IsBound());
  row.before=look(pawn,mesh);
  listen(pawn,channel);
  const heard=state.heard;
  calling=true;expecting=pawn;
  try{
   channel.Broadcast(pawn,amount,pc,location,mesh,'',direction,kind,hit&&hit.weapon?hit.weapon:null);
   state.broadcasts++;row.called='take-point-damage';
  }catch(e){halt('broadcast: '+e);row.called='take-point-damage-failed';}
  finally{calling=false;expecting=null;}
  row.heard=state.heard-heard;
  row.after=look(pawn,mesh);
  mark('dummy-flinch '+row.called+' montage '+row.after.montage);
 };
 const consumer=function(entry,owned,victim,hit){
  if(earlier){try{earlier(entry,owned,victim,hit);}catch(e){state['earlier-errors']++;fail('earlier: '+e);}}
  try{own(entry,owned,victim,hit);}catch(e){calling=false;expecting=null;halt(e);}
 };
 state.consumer=consumer;
 state.report=function(){
  const r={};
  for(const k of ['version','active','halted','halt-reason','hits-seen','broadcasts','heard','heard-outside','skipped-not-dummy','skipped-own-body',
   'skipped-no-pawn','skipped-kill','skipped-dead-flag','skipped-no-damage','skipped-no-direction','skipped-cap','skipped-halted','skipped-busy',
   'earlier-errors','recent','errors'])r[k]=state[k];
  // False once the adapter was reinstalled or disposed: nothing arrives any more.
  r.attached=!!(global.localDamageFeedback&&global.localDamageFeedback.active&&global.localDamageFeedback.onAnnounce===consumer);
  r.chained=!!earlier;
  r['listening-pawns']=pawns.length;
  return r;
 };
 state.dispose=function(){
  state.active=false;calling=false;expecting=null;
  // Put back what the hook held before, only if it still holds this consumer.
  try{if(feed.onAnnounce===consumer)feed.onAnnounce=earlier;}catch(e){}
  try{const now=global.localDamageFeedback;if(now&&now!==feed&&now.onAnnounce===consumer)now.onAnnounce=null;}catch(e){}
  while(pawns.length){const p=pawns.shift();try{p[1].Remove(p[2]);}catch(e){}}
  if(global.localDummyFlinch===state)global.localDummyFlinch=null;
 };
 feed.onAnnounce=consumer;
 global.localDummyFlinch=state;
 return say({installed:true,version,attached:feed.onAnnounce===consumer,chained:!!earlier,'adapter-version':feed.version});
})();
