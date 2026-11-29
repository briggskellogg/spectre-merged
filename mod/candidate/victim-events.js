// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
//
// What is missing. On the original client every applied hit made the VICTIM's
// player state broadcast its EventReceived delegate with the tag
// GameplayEvent.PlayerDamaged.Victim. That broadcast is the client half of
// NetMulticastHandleGameplayEvents (body image+0x31bf5e0); it returns at once
// unless the net mode is 3 (31bf5fa to 31bf602, tools/pending/presentation/
// enemy-hits.md, short version item 1 and C1). A standalone game is mode 0, so
// nothing ever sends it here. The server's side of it was
// JSGA_EventListenerDelegate.HandlePlayerTookDamage, which queued the payload
// on the victim's player state (shipping-bundle.js 17272-17278).
//
// The game's own, untouched:
//  - the facts of each hit: mod/candidate/damage-feedback-v4.js reads them from
//    the game's own damage calculation and from what the game did to health
//    and armour, and hands each applied hit of the local player to its consumer
//    hook (onAnnounce). This file observes no damage itself.
//  - the delegate and its listeners: the script's listener at 204579-204617
//    (registered for every player state through AddCallback_PlayerStateReady,
//    204477-204486 and 204556-204558) and the one at 81754-81767. For a victim
//    that is not the local view player the first one only does
//    204607-204614: Cast(Payload.Target), getPawn(), then
//    AvatarPawn.OnTakeAnyDamage.Broadcast(pawn, Payload.EventMagnitude, default
//    damage type, no controller, Payload.Instigator). The second returns unless
//    the player state lacks authority (81756); the dummy's player state carries
//    Role 3, so it does nothing here (INFERRED from the roles noted in the brief).
//  - the call shape: a script Broadcast of a native delegate, as at 204613.
// The stand-in: only the sender, and the choices below.
//  - EventTag: GameplayEvent.PlayerDamaged.Victim, the literal the script
//    compares against at 204583; it also matches the parent tag at 204607.
//  - Target = the victim's avatar state (204608; the server's reader 17273).
//  - Instigator = the shooter's avatar state (204613; the server's reader 17279).
//  - InstigatorTags = the tags the game's damage calculation saw for this hit,
//    passed on by name (the weapon's tag and Effect.Damage.Head/Limb/Body; read
//    by the server at 17289-17292 and by the hurt sounds at 81831-81843). Added
//    with the script's own addTag (8726), as mod/candidate/local-combat-events.js
//    does.
//  - EventMagnitude: the real change in health plus the real change in armour
//    of this hit, a negative number. 204585 treats >= 0 as "no damage", the
//    server's combat report adds it up (17309), and 204613 passes it on as the
//    damage of OnTakeAnyDamage. NOT SOURCED: whether the server's number was
//    health only or health plus armour; the client does not say. The same rule
//    as the attacker-side candidate, so the two sides agree.
//  - Order: after the adapter's ClientNotifyDidDamage (and BP_InformAboutKill on
//    a kill) for the same hit, one tick after the game applied the damage. The
//    server's order is not known.
//  - The victim's player state: victim.getPlayerState(), as the server took it
//    (17274); if that gives nothing, the avatar's owner cast to a player state.
// Left out because nothing in the client says what the server put there:
// ContextHandle (hit result, causer and context tags; read at 204587-204599 and
// 81847-81848, both only for the local view player, never for the dummy),
// TargetTags, OptionalObject, OptionalObject2, TargetData.
// Not sent at all: PlayerDamaged.Attacker, PlayerKilled.*, Died, and anything on
// an ability system.
//
// Words (global.scriptStageWord, set by the runner's 'script:' stage):
//   install (or none)  install, attached to the v4 adapter's hook
//   report             return report()
//   remove             dispose() and clear global.localVictimEvents
// It refuses, saying why, outside the standalone range, without the v4 adapter,
// when the installed adapter has no hook (v3 has none), or when the hook is
// already taken by another consumer (for example local-combat-events.js).
//
// report(): hits-seen (hits the adapter passed on), no-avatars, no-amount,
// no-player-state, no-pawn, unbound-victims (the victim's EventReceived said it
// had no listener at all; a listener of mod/probe/hit-reaction-watch.js counts as
// one, so with that probe running this stays 0 and says nothing about the game's
// listener: damage-heard does, since in the script only the game's listener
// (204613) broadcasts the pawn delegate during that event), tags-asked, tags-placed, tags-from-flags,
// events-broadcast (Broadcast returned), damage-heard (this file's own listener
// on the victim pawn's OnTakeAnyDamage was called during the broadcast: the
// game's listener reached it), damage-heard-elsewhere (called at any other
// time), listening-pawns, attached, recent (last twelve hits), errors.
// The labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const version=1;
 const existing=global.localVictimEvents;
 if(word==='report')return JSON.stringify(existing&&typeof existing.report==='function'?existing.report():{installed:false});
 if(word==='remove'){
  let had=false;
  try{if(existing&&typeof existing.dispose==='function'){had=true;existing.dispose();}}catch(e){}
  global.localVictimEvents=null;
  return JSON.stringify({disposed:had});
 }
 if(word!=='install')return JSON.stringify({installed:false,reason:'unknown word '+word});
 const refuse=reason=>JSON.stringify({installed:false,reason});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return refuse('original standalone range required');
 const feed=global.localDamageFeedback;
 if(existing&&existing.active&&existing.controller===pc&&existing.version===version&&feed&&feed.onAnnounce===existing.consumer)return JSON.stringify({installed:true,'already-installed':true});
 if(existing&&typeof existing.dispose==='function'){try{existing.dispose();}catch(e){}}
 global.localVictimEvents=null;
 if(!feed||!feed.active||feed.controller!==pc)return refuse('no damage feedback adapter is installed for this range');
 if(!('onAnnounce' in feed))return refuse('the installed damage feedback adapter (version '+feed.version+') has no consumer hook; send mod/candidate/damage-feedback-v4.js first');
 if(feed.onAnnounce)return refuse('the damage feedback adapter hook is already taken by another consumer');
 const tagof=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};
 const victimtag=tagof('GameplayEvent.PlayerDamaged.Victim');
 const state={version,controller:pc,active:true,consumer:null,
  'hits-seen':0,'no-avatars':0,'no-amount':0,'no-player-state':0,'no-pawn':0,'unbound-victims':0,
  'tags-asked':0,'tags-placed':0,'tags-from-flags':0,'events-broadcast':0,'damage-heard':0,'damage-heard-elsewhere':0,
  recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>12)state.errors.shift();};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const mark=text=>{try{if(global.soundCapture)global.soundCapture.mark(text);}catch(e){}};
 // Own listeners on victim pawns' OnTakeAnyDamage: [pawn, handle]. Bounded; the
 // dummy is replaced by a new pawn after every kill.
 const pawns=[];
 let expecting=null,lastdamage=null;
 const listen=pawn=>{
  if(pawns.some(p=>p[0]===pawn))return;
  try{
   const handle=pawn.OnTakeAnyDamage.Add(function(damaged,damage){
    if(!state.active)return;
    if(expecting===pawn){state['damage-heard']++;lastdamage=damage;}
    else state['damage-heard-elsewhere']++;
   });
   pawns.push([pawn,handle]);
   while(pawns.length>8){const old=pawns.shift();try{old[0].OnTakeAnyDamage.Remove(old[1]);}catch(e){}}
  }catch(e){fail('listen: '+e);}
 };
 const consumer=function(entry,owned,victim,hit){
  try{
   if(!live())return;
   state['hits-seen']++;
   if(!owned||!victim){state['no-avatars']++;return;}
   const amount=Math.min(Number(entry.health)||0,0)+Math.min(Number(entry.armor)||0,0);
   if(!(amount<0)){state['no-amount']++;return;}
   let target=null;
   try{target=victim.getPlayerState();}catch(e){}
   if(!target){try{target=ASpectrePlayerState.Cast(victim.GetOwner());}catch(e){}}
   if(!target||!target.EventReceived||typeof target.EventReceived.Broadcast!=='function'){state['no-player-state']++;return;}
   let pawn=null;
   try{pawn=victim.getPawn();}catch(e){}
   if(pawn)listen(pawn);else state['no-pawn']++;
   let bound=null;
   try{bound=!!target.EventReceived.IsBound();}catch(e){}
   if(bound===false)state['unbound-victims']++;
   let names;
   if(hit&&Array.isArray(hit.tags))names=hit.tags.slice(0,32);
   else{state['tags-from-flags']++;names=entry.head?['Effect.Damage.Head']:entry.limb?['Effect.Damage.Limb']:[];}
   const payload=new FGameplayEventData();
   payload.EventTag=victimtag;
   payload.Instigator=owned;
   payload.Target=victim;
   payload.EventMagnitude=amount;
   for(const name of names){
    state['tags-asked']++;
    try{payload.InstigatorTags.addTag(tagof(name));}catch(e){fail('tag '+name+': '+e);}
   }
   const row={at:Date.now(),amount,kill:!!entry.kill,tags:names.length,bound,pawn:!!pawn};
   try{const placed=payload.InstigatorTags.GameplayTags.length;row.placed=placed;state['tags-placed']+=placed;}catch(e){fail('tags: '+e);}
   const before=state['damage-heard'];
   lastdamage=null;
   expecting=pawn;
   try{target.EventReceived.Broadcast(payload.EventTag,payload);state['events-broadcast']++;row.sent=true;}
   catch(e){fail('broadcast: '+e);}
   finally{expecting=null;}
   row.heard=state['damage-heard']-before;
   if(row.heard)row['damage-passed']=typeof lastdamage==='number'?lastdamage:String(lastdamage).slice(0,24);
   mark('victim-event '+(row.sent?'sent':'failed')+' heard '+row.heard);
   state.recent.push(row);
   if(state.recent.length>12)state.recent.shift();
  }catch(e){fail(e);}
 };
 state.consumer=consumer;
 state.report=function(){
  const r={};
  for(const k of ['version','active','hits-seen','no-avatars','no-amount','no-player-state','no-pawn','unbound-victims','tags-asked','tags-placed','tags-from-flags','events-broadcast','damage-heard','damage-heard-elsewhere','recent','errors'])r[k]=state[k];
  r['listening-pawns']=pawns.length;
  // False once the adapter was reinstalled or disposed: nothing arrives any more.
  r.attached=!!(global.localDamageFeedback&&global.localDamageFeedback.active&&global.localDamageFeedback.onAnnounce===consumer);
  return r;
 };
 state.dispose=function(){
  state.active=false;expecting=null;
  // Take the consumer out only if it is still this one.
  try{if(feed.onAnnounce===consumer)feed.onAnnounce=null;}catch(e){}
  try{const now=global.localDamageFeedback;if(now&&now!==feed&&now.onAnnounce===consumer)now.onAnnounce=null;}catch(e){}
  while(pawns.length){const p=pawns.shift();try{p[0].OnTakeAnyDamage.Remove(p[1]);}catch(e){}}
  if(global.localVictimEvents===state)global.localVictimEvents=null;
 };
 feed.onAnnounce=consumer;
 global.localVictimEvents=state;
 return JSON.stringify({installed:true,version,attached:feed.onAnnounce===consumer,'adapter-version':feed.version,tag:String(victimtag.TagName)});
})();
