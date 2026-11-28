// Candidate, session-only: installed by an unattended test, never part of a
// build. Delivers to the LOCAL player state two of the gameplay events the
// dedicated server sent and a standalone client never sends: PlayerDamaged.Attacker
// for each hit of the local player that the game applied, and PlayerKilled.Killer
// for a hit that killed.
//
// The game's own (nothing here replaces or imitates it):
//  - the listeners: the combat report's HandlePlayerDealtDamage (bundle 17222-17263),
//    the kill-bonus listener HandleKill (18426-18439), the siphon ability's
//    onDidDamage (32703-32712), the timed-kill chord (46306-46312), and the
//    player state's EventReceived listeners (81754, 204580-204616);
//  - the delivery call, exactly as the script makes it (80757-80761, 51843-51845):
//    AbilitySystem.K2_HandleGameplayEvent(EventPayload.EventTag, EventPayload);
//  - the facts of each hit: they come from mod/restore-local-damage-feedback.js,
//    which reads them from the game's own damage calculation and from what the
//    game did to health and armour. This file observes no damage itself.
// The stand-in: only the sender, and the choices marked "not sourced" below.
//
// Payload of PlayerDamaged.Attacker, each field as a listener reads it:
//  - EventTag: 80760 (the delivery pattern); the tag's name is the literal the
//    script compares against at 204581.
//  - Target = the victim's avatar state: 17223, 32704.
//  - Instigator = the shooter's avatar state: 17224, 32706.
//  - InstigatorTags: 17233-17235. The combat report looks there for
//    Effect.Damage.Limb, Effect.Damage.Head and the weapon's tag. They are the
//    tags the game's damage calculation saw for this hit, passed on by name.
//    Added with the script's own addTag (8726; used on a payload at 25275).
//  - EventMagnitude: 17254 adds it up; 32710 negates it to get the damage and
//    204585 treats >= 0 as "no damage", so damage is a negative number.
//    NOT SOURCED: whether the server's number was health only or health plus
//    armour. Sent here: the real change in health plus the real change in armour.
// Payload of PlayerKilled.Killer:
//  - EventTag: 80760 pattern. NOT SOURCED as text: the name is taken from the tag
//    tree (55577-55580, Killer under PlayerKilled under GameplayEvent), by the
//    same rule that gives the Attacker name confirmed at 204581.
//  - Target = the victim's avatar state: 18428, 46309.
// Left out because nothing in the client says what the server put there:
//  - ContextHandle (read at 18436 to pick a per-weapon kill bonus, and by the
//    victim-side listener at 204590). With it empty the game's own GetKillBonus
//    (18169-18176) returns its default bonus.
//  - TargetTags, OptionalObject, OptionalObject2, TargetData on both events;
//    Instigator, InstigatorTags and EventMagnitude on the kill event (no kill
//    listener in the script reads them; the timed-kill chord's native tag
//    requirements at 46307-46308 may, and are then not met).
// Not sent at all: PlayerDamaged.Victim, PlayerKilled.Assister, Died.
//
// The kill count (NumKillsThisRound) is NOT advanced here. The kill sound picks
// confirmation number count % 6 (81809-81811) and the first local kill played
// the first confirmation with the count at 0, but that was measured in this
// standalone client where nothing advances the count, so it says nothing about
// whether the server advanced it before or after telling the killer. No script
// writes the count (0 writers), and whether a script write is kept at all is
// what mod/probe server-facts measures. Until both are known the count is left alone.
//
// Order: the adapter calls this after its own ClientNotifyDidDamage and
// BP_InformAboutKill for the same hit, one tick after the game applied the
// damage; the damage event goes first, then the kill event. The server's order
// is not known. One consequence that is the game's own logic: the combat report
// marks a hit as the kill shot when the target is no longer alive at delivery (17250).
//
// The counters in report() say how far each hit got. dispose() takes the
// consumer out of the adapter and leaves nothing behind.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const feed=global.localDamageFeedback;
 if(!feed||!feed.active||feed.controller!==pc)throw Error('Install the damage feedback adapter first');
 if(!('onAnnounce' in feed))throw Error('The damage feedback adapter has no consumer hook');
 const previous=global.localCombatEvents;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION&&feed.onAnnounce===previous.consumer)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localCombatEvents=null;
 if(feed.onAnnounce)throw Error('The adapter already has another consumer');
 let system=null,reached='';
 try{system=ps.GetSpectrePlayerStateAbilitySystemComponent();reached='player-state system';}catch(e){}
 if(!system){try{system=ps.K2_GetAbilitySystemComponent();reached='general system';}catch(e){}}
 if(!system||typeof system.K2_HandleGameplayEvent!=='function')throw Error('The local player state has no event delivery call');
 const tagOf=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};
 const damagedTag=tagOf('GameplayEvent.PlayerDamaged.Attacker'),killedTag=tagOf('GameplayEvent.PlayerKilled.Killer');
 // seen: hits the adapter passed on. noAmount: no health or armour was lost.
 // noAvatars: a hit without both avatar states. damageSent/killSent: the delivery
 // call returned. tagsAsked/tagsPlaced: tag names handed over and tags read back
 // from the payload. answers: what the delivery call returned, most recent last.
 const state={version:VERSION,controller:pc,active:true,reached,seen:0,noAmount:0,noAvatars:0,tagsFromFlags:0,
  damageSent:0,killSent:0,tagsAsked:0,tagsPlaced:0,answers:[],recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>12)state.errors.shift();};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const note=answer=>{state.answers.push(answer===undefined?null:answer);if(state.answers.length>24)state.answers.shift();};
 const consumer=function(entry,owned,victim,hit){
  try{
   if(!live())return;
   state.seen++;
   if(!owned||!victim){state.noAvatars++;return;}
   const amount=Math.min(entry.health,0)+Math.min(entry.armor,0);
   if(!(amount<0)){state.noAmount++;return;}
   let names;
   if(hit&&Array.isArray(hit.tags))names=hit.tags.slice(0,32);
   else{
    // An adapter that passes no tag names: only the two locations it does record.
    // The weapon's tag is then missing and the combat report shows no weapon.
    state.tagsFromFlags++;
    names=entry.head?['Effect.Damage.Head']:entry.limb?['Effect.Damage.Limb']:[];
   }
   const row={at:Date.now(),amount,kill:!!entry.kill,tags:names.length};
   const payload=new FGameplayEventData();
   payload.EventTag=damagedTag;
   payload.Instigator=owned;
   payload.Target=victim;
   payload.EventMagnitude=amount;
   for(const name of names){
    state.tagsAsked++;
    try{payload.InstigatorTags.addTag(tagOf(name));}catch(e){fail('tag '+name+': '+e);}
   }
   try{const placed=payload.InstigatorTags.GameplayTags.length;row.placed=placed;state.tagsPlaced+=placed;}catch(e){fail('tags: '+e);}
   try{note(system.K2_HandleGameplayEvent(payload.EventTag,payload));state.damageSent++;row.damage=true;}catch(e){fail('damage event: '+e);}
   if(entry.kill){
    const killed=new FGameplayEventData();
    killed.EventTag=killedTag;
    killed.Target=victim;
    try{note(system.K2_HandleGameplayEvent(killed.EventTag,killed));state.killSent++;row.killed=true;}catch(e){fail('kill event: '+e);}
   }
   state.recent.push(row);
   if(state.recent.length>24)state.recent.shift();
  }catch(e){fail(e);}
 };
 state.consumer=consumer;
 state.report=function(){
  const r={};for(const k of ['version','active','reached','seen','noAmount','noAvatars','tagsFromFlags','damageSent','killSent','tagsAsked','tagsPlaced','answers','recent','errors'])r[k]=state[k];
  // False once the adapter was reinstalled or disposed: nothing arrives any more.
  r.attached=!!(global.localDamageFeedback&&global.localDamageFeedback.active&&global.localDamageFeedback.onAnnounce===consumer);
  return r;
 };
 state.dispose=function(){
  state.active=false;
  // Take the consumer out only if it is still this one.
  try{if(feed.onAnnounce===consumer)feed.onAnnounce=null;}catch(e){}
  try{const now=global.localDamageFeedback;if(now&&now!==feed&&now.onAnnounce===consumer)now.onAnnounce=null;}catch(e){}
  if(global.localCombatEvents===state)global.localCombatEvents=null;
 };
 feed.onAnnounce=consumer;
 global.localCombatEvents=state;
 return JSON.stringify({installed:true,reached,attached:feed.onAnnounce===consumer,tags:[String(damagedTag.TagName),String(killedTag.TagName)]});
})();
