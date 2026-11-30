// The kill feed entry for a kill of a body by the local player in the standalone
// range: the call of the HUD's own ShowKillEvent that every client's copy of the
// victim player state's NetMulticastBroadcastDeath made (image+0x31bec60 through
// image+0x32a2030), which a standalone game never reaches. The HUD's own function
// builds the entry, the kill ceremony and the OnKillEvent broadcast the event feed
// listens to. Prepared as a step of the range setup from build v65 on
// (tools/range-setup-manifest.ps1), directly after the damage-feedback step whose
// consumer hook it attaches to; taken out again by the range's leave handler
// (mod/restore-local-navigation.js). NOT APPLIED: the step list does not name this
// file until tools/pending/v65-kill-feed-setup.patch is applied, which also gives
// the damage-feedback adapter its consumer hook. What has been measured with it
// belongs in FIRST-PRINCIPLES.md, not here, so this file does not change while a
// build that loads it is in use. The code is the same as in
// mod/candidate/kill-feed.js from the first code line on, which
// tools/test-kill-feed.cjs checks; that file's header and
// tools/pending/presentation3/kill-feed.md give the evidence for every argument,
// what is a stand-in (the trigger, an empty effect context handle, the source tags
// copied by name) and what is not recovered.
//
// Words (global.scriptStageWord, taken once; none means install, as in the setup):
// install, report, remove. In the setup it returns {"installed":true,...} when the
// adapter with the hook is installed for this range, otherwise installed false and
// the reason.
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
