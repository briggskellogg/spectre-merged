// CANDIDATE, for an unattended test session only. Not part of any build and not
// a step of the range setup. Unmeasured: it has never run in the game.
// The research behind every line is tools/pending/presentation3/kill-feed.md.
//
// What is missing. On the original, a kill reached every client through the
// victim player state's NetMulticastBroadcastDeath (body image+0x31bec60), sent
// by the server's kill handler (image+0x314a130). On each machine the body walks
// the local Spectre player controllers and for each one calls image+0x32a2030,
// which calls the controller's HUD's ShowKillEvent(killer avatar state, victim
// avatar state, damage causer, a handle to a copy of the effect context, source
// tags) (READ 0x31becc9 to 0x31bed25 and 0x32a2076 to 0x32a210f); it then
// broadcasts a delegate of the controller with the victim (0x31bed2a, not
// identified) and, on the killer's own controller only, calls
// BP_InformAboutKill on the victim's player state (0x31bed3e to 0x31bee68).
// A standalone game never calls the pawn's Die, so none of it runs.
// mod/restore-local-damage-feedback.js already makes the BP_InformAboutKill
// call (the kill sounds). This file stands in for the HUD call only.
//
// The game's own, untouched: the HUD's ShowKillEvent (ScriptHUD, bundle
// 101237-101270: the feed message, the kill ceremony, OnKillEvent, which the
// event feed widget's obituary listens to, 91540-91600); the facts of the kill,
// which the damage-feedback adapter reads from the game's own damage
// calculation and passes to its consumer hook (onAnnounce, version 4 and later).
// The stand-in: only the call and its trigger.
//  - Trigger: an announced hit of the local player with entry.kill (health went
//    from above zero to zero in the game). Once per death: a second kill
//    announced for the same victim avatar state and the same pawn, with no
//    damaging hit in between, is a repeat and is not sent.
//  - Killer: the shooter's avatar state (owned); victim: the victim's avatar
//    state, both as the adapter took them from the execution's ability systems.
//  - Causer: the item the execution names (GetExecutionSourceEquippableItem),
//    the object the adapter passes to BP_InformAboutKill. NOT SOURCED: what the
//    server passed to Die as the causer.
//  - Effect context: an empty FGameplayEffectContextHandle. NOT RECOVERED: the
//    killing effect's context is not reachable from script (the execution
//    library has five functions and none returns it).
//  - Source tags: a container of the tags the execution reported for this hit
//    (GetExecutionTags(params, 0)), copied by name with the script's own addTag
//    (bundle 8726), as the adapter passes them in hit.tags. NOT SOURCED: whether
//    these are the tags the server passed to Die (the handler only forwards
//    Die's argument, 0x314a5a8).
//  - Only when the victim avatar state has a player state: the original sent
//    the multicast on the victim's player state.
// Not done: the controller delegate at +0x720, kill score (ProcessKillScore,
// IsAllowedToKill, ReceiveKilled), kills by anyone other than the local player.
//
// Words (global.scriptStageWord, taken once; none means install):
//   install   attach to the adapter's hook (after any consumer already there)
//   report    return report()
//   remove    dispose() and clear global.localKillFeed
// It refuses, saying why, outside the standalone range, without the adapter or
// when the installed adapter has no hook (version 3 has none).
//
// report(): hits-seen, kills-seen, feed-calls, heard (OnKillEvent broadcasts the
// HUD made during those calls; heard through this file's own listener, added in
// the one-argument form measured for native delegates, unmeasured for this
// script-declared one), heard-outside (broadcasts heard at any other moment: a
// delivery after the call returned, or a kill event this file did not cause),
// listening-huds, skipped-no-hud, skipped-no-avatar-state,
// skipped-no-victim-player-state, skipped-repeat, tags-unavailable, recent (the
// last twelve calls: killer and victim names as the HUD reads them, the tags
// passed, the killer's round kills), attached, chained, errors.
// The labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const version=1;
 const existing=global.localKillFeed;
 if(word==='report')return JSON.stringify(existing&&typeof existing.report==='function'?existing.report():{installed:false});
 if(word==='remove'){
  let had=false;
  try{if(existing&&typeof existing.dispose==='function'){had=true;existing.dispose();}}catch(e){}
  global.localKillFeed=null;
  return JSON.stringify({disposed:had});
 }
 if(word!=='install')return JSON.stringify({installed:false,reason:'unknown word '+word});
 const refuse=reason=>JSON.stringify({installed:false,reason});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return refuse('original standalone range required');
 const feed=global.localDamageFeedback;
 if(existing&&existing.active&&existing.controller===pc&&existing.version===version&&feed&&feed.onAnnounce===existing.consumer)return JSON.stringify({installed:true,'already-installed':true});
 if(existing&&typeof existing.dispose==='function'){try{existing.dispose();}catch(e){}}
 global.localKillFeed=null;
 if(!feed||!feed.active||feed.controller!==pc)return refuse('no damage feedback adapter is installed for this range');
 if(!('onAnnounce' in feed))return refuse('the installed damage feedback adapter (version '+feed.version+') has no consumer hook');
 // A consumer already on the hook keeps getting every hit, first.
 const earlier=typeof feed.onAnnounce==='function'?feed.onAnnounce:null;
 const state={version,controller:pc,active:true,consumer:null,
  'hits-seen':0,'kills-seen':0,'feed-calls':0,heard:0,'heard-outside':0,'skipped-no-hud':0,'skipped-no-avatar-state':0,
  'skipped-no-victim-player-state':0,'skipped-repeat':0,'tags-unavailable':0,recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>12)state.errors.shift();};
 const read=fn=>{try{const value=fn();return value===undefined?null:value;}catch(e){return null;}};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const mark=text=>{try{if(global.soundCapture)global.soundCapture.mark(text);}catch(e){}};
 const tagof=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};
 // The last death sent per victim avatar state: the pawn it had. Avatar states are
 // reused for the next dummy (bCanRecycleExistingAvatars, bundle 51804).
 const deaths=new Map();
 // Own listeners on the HUD's OnKillEvent: [hud, handle]. Counted only during a call.
 const huds=[];
 let calling=false;
 const listen=hud=>{
  if(huds.some(h=>h[0]===hud))return;
  try{
   const handle=hud.OnKillEvent.Add(function(){if(!state.active)return;if(calling)state.heard++;else state['heard-outside']++;});
   huds.push([hud,handle]);
   while(huds.length>4){const old=huds.shift();try{old[0].OnKillEvent.Remove(old[1]);}catch(e){}}
  }catch(e){fail('listen: '+e);}
 };
 const own=function(entry,owned,victim,hit){
  if(!live())return;
  state['hits-seen']++;
  if(!entry||!entry.kill){if(victim)deaths.delete(victim);return;}
  state['kills-seen']++;
  if(!owned||!victim){state['skipped-no-avatar-state']++;return;}
  const pawn=read(()=>victim.getPawn());
  if(deaths.has(victim)&&deaths.get(victim)===pawn){state['skipped-repeat']++;return;}
  const victimstate=read(()=>victim.getPlayerState());
  if(!victimstate){state['skipped-no-victim-player-state']++;return;}
  let hud=read(()=>pc.GetHUD());
  if(hud&&typeof ASpectreHUD!=='undefined')hud=read(()=>ASpectreHUD.Cast(hud));
  if(!hud||typeof hud.ShowKillEvent!=='function'){state['skipped-no-hud']++;return;}
  const names=hit&&Array.isArray(hit.tags)?hit.tags.slice(0,32).map(String):null;
  if(!names)state['tags-unavailable']++;
  const tags=new FGameplayTagContainer();
  for(const name of names||[]){try{tags.addTag(tagof(name));}catch(e){fail('tag '+name+': '+e);}}
  const context=new FGameplayEffectContextHandle();
  const killerstate=read(()=>owned.getPlayerState());
  const row={at:Date.now(),killer:String(read(()=>killerstate.GetShortPlayerName()))
   ,victim:String(read(()=>victimstate.GetShortPlayerName())),tags:names||[],
   'killer-round-kills':read(()=>killerstate.NumKillsThisRound),causer:String(hit&&hit.weapon?hit.weapon:null).slice(0,60)};
  listen(hud);
  deaths.set(victim,pawn);
  while(deaths.size>8)deaths.delete(deaths.keys().next().value);
  const before=state.heard;
  calling=true;
  try{hud.ShowKillEvent(owned,victim,hit&&hit.weapon?hit.weapon:null,context,tags);state['feed-calls']++;row.sent=true;}
  catch(e){fail('show: '+e);row.sent=false;}
  finally{calling=false;}
  row.heard=state.heard-before;
  try{row.placed=tags.GameplayTags.length;}catch(e){}
  mark('kill-feed '+(row.sent?'sent':'failed')+' heard '+row.heard);
  state.recent.push(row);
  if(state.recent.length>12)state.recent.shift();
 };
 const consumer=function(entry,owned,victim,hit){
  if(earlier){try{earlier(entry,owned,victim,hit);}catch(e){fail('earlier: '+e);}}
  try{own(entry,owned,victim,hit);}catch(e){fail(e);}
 };
 state.consumer=consumer;
 state.report=function(){
  const r={};
  for(const k of ['version','active','hits-seen','kills-seen','feed-calls','heard','heard-outside','skipped-no-hud','skipped-no-avatar-state','skipped-no-victim-player-state','skipped-repeat','tags-unavailable','recent','errors'])r[k]=state[k];
  // False once the adapter was reinstalled or disposed: nothing arrives any more.
  r.attached=!!(global.localDamageFeedback&&global.localDamageFeedback.active&&global.localDamageFeedback.onAnnounce===consumer);
  r.chained=!!earlier;
  r['listening-huds']=huds.length;
  return r;
 };
 state.dispose=function(){
  state.active=false;calling=false;deaths.clear();
  // Put back what the hook held before, only if it still holds this consumer.
  try{if(feed.onAnnounce===consumer)feed.onAnnounce=earlier;}catch(e){}
  try{const now=global.localDamageFeedback;if(now&&now!==feed&&now.onAnnounce===consumer)now.onAnnounce=null;}catch(e){}
  while(huds.length){const h=huds.shift();try{h[0].OnKillEvent.Remove(h[1]);}catch(e){}}
  if(global.localKillFeed===state)global.localKillFeed=null;
 };
 feed.onAnnounce=consumer;
 global.localKillFeed=state;
 return JSON.stringify({installed:true,version,attached:feed.onAnnounce===consumer,chained:!!earlier,'adapter-version':feed.version});
})();
