// Tells the shooter that a shot landed: the two notifications the dedicated
// server sent after it applied damage, which a standalone client never sends.
// Everything the player hears as a result is the game's own: its handlers, its
// sound events. This file only stands in for the missing sender.
//
// Read from the client (November 27, 2026):
//  - The receiving ends are still here. ASpectrePlayerState::ClientNotifyDidDamage
//    (entry image+0x36dc910, 0x44 bytes of parameters: the shooter's avatar, the
//    victim's avatar, FNotifyDidDamageInfo) raises the DidDamage delegate; the
//    script's hit-marker sounds listen to it (HandleDidDamageSounds). For a kill
//    the script's BP_InformAboutKill plays the kill sounds; it runs on the
//    victim's player state (it passes `this` as the victim) and expects to be on
//    the killer's client.
//  - Nothing in the client sends either: none of the image's 1,128 event-sending
//    stubs has the damage notification's parameter shape, the script never names
//    it, and BP_HandleKill (the server's kill handler) is stripped to an assert.
//  - The damage itself is computed by the game's own script (ArmorExecution):
//    it reads the hit's tags, splits the damage into armour and health and hands
//    both back through USpectreBaseGameplayEffectExecutionCalculation. The hit
//    location arrives there as a tag the weapon code adds (Effect.Damage.Head,
//    .Body, .Limb); the script's combat report reads the same tags.
//
// What this does. It watches the two library calls the armour calculation makes
// (it changes neither their arguments nor their results), so for every damage
// application it knows the source avatar, the victim avatar, the weapon and the
// location tag. On the next tick it reads what the game actually did to the
// victim's health and armour, and only if the game applied damage does it call
// the original ClientNotifyDidDamage on the local player's state (when the
// local player dealt it), and for a hit that really took the victim to zero the
// original BP_InformAboutKill on the victim's player state.
// It writes no health, plays no sound, draws nothing and guesses nothing: damage
// that does not pass through the script's calculation is not announced. The
// counters in report() say how far each application got, so a live run shows
// where the chain stops if it does.
//
// Known gaps, not papered over here:
//  - Fields of FNotifyDidDamageInfo that the script does not read keep their
//    defaults; whatever native or Blueprint code reads them is not served yet.
//  - The kill count that picks the escalating kill-confirmation sound is not
//    advanced (the native ClientInformAboutKill takes one unidentified 8-byte
//    parameter), so every kill plays the first confirmation.
//  - The kill feed, kill-streak announcements, the combat report and the
//    attacker/victim gameplay events are fed by other server messages.
//  - Damage dealt to oneself is not announced.
//
// Measured in the running game (unattended run 'hits1', build v59, November 27,
// 2026): the damage effect's calculation is BP_ArmorExecution_C, the two library
// calls can be watched, the dummy's avatar belongs to a player state of its own,
// and the game's hit-marker listener is registered on the local player state.
// Eight shots that landed gave eight notifications and the game's own sounds in
// the expected order (armour, armour break, no armour, headshot, the kill sounds);
// a shot into the dead dummy was not announced; no errors. What the test could
// not measure: whether the sounds are audible (the test runs silenced) and
// whether anything is drawn on screen.
// Meant as a step of the range setup for builds from v59, removed again by the
// range's leave handler. In the unattended run 'ver59' (same day) it was
// installed by that step and passed (six body shots, six notifications, eight
// sounds in order, counters exact) and the leave handler removed it. Whether
// the step is switched on, and what is still unproven, is in
// FIRST-PRINCIPLES.md, sixth session.
// Version 4 adds a consumer hook (state.onAnnounce(entry, owned, victim, hit),
// null unless a consumer sets it; hit.tags holds the names of the execution's
// source tags) and changes nothing announced; it is the code of
// mod/candidate/damage-feedback-v4.js, sent by a script stage in run 'hits1'. From
// v65 the kill-feed step (mod/restore-local-kill-feed.js) attaches to it.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState,VERSION=4;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localDamageFeedback;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true,hooked:previous.hooked,match:previous.match});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localDamageFeedback=null;
 if(typeof ps.ClientNotifyDidDamage!=='function')throw Error('Original damage notification is not callable');
 const fields=Object.keys(JSON.parse(JSON.stringify(new FNotifyDidDamageInfo())));
 for(const needed of ['bKillShot','bHeadShot','bDidBreakArmor','ArmorDamage'])if(!fields.includes(needed))throw Error('Unexpected damage notification layout: no '+needed);
 // components/adds: library calls seen. unmatched: values for an attribute other than
 // Health or Armor. executions: completed damage applications. notAvatar: the target
 // was not a body. notApplied: the game changed neither health nor armour.
 const state={version:VERSION,controller:pc,active:true,fields,hooked:false,match:'',onAnnounce:null,
  components:0,adds:0,unmatched:0,executions:0,notAvatar:0,notApplied:0,sent:0,kills:0,noKillHandler:0,
  otherShooters:0,selfDamage:0,noVictimPlayerState:0,leftToGame:0,unsolicited:0,recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>12)state.errors.shift();};
 const read=fn=>{try{const value=fn();return value===undefined?null:value;}catch(e){return null;}};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 let queue=[],timer=null,sending=false,order=0;
 const schedule=()=>{if(timer===null)timer=setTimeout(flush,0);};

 // A notification the game itself raised for a victim (none has been seen so
 // far). If one arrives for a hit after this adapter observed it, the hit is
 // left to the game. `order` counts observations and outside notifications, so
 // "after" does not depend on the clock.
 let ownListener=null;
 const announcedByGame=new Map();
 try{ownListener=ps.DidDamage.Add((owned,victim)=>{
  if(sending)return;
  state.unsolicited++;
  if(announcedByGame.size>32)announcedByGame.clear();
  if(victim)announcedByGame.set(victim,++order);
 });}catch(e){fail(e);}

 const announce=hit=>{
  const health=hit.healthAfter-hit.healthBefore,armor=hit.armorAfter-hit.armorBefore;
  // The calculation's result is a request. Only what the game applied is announced.
  if(!(health<0)&&!(armor<0)){state.notApplied++;return;}
  const victimState=hit.victim.GetOwningPlayerState();
  if(victimState===ps){state.selfDamage++;return;}
  if(!hit.owned||hit.owned.GetOwningPlayerState()!==ps){state.otherShooters++;return;}
  // The game's own listener requires the victim's avatar to belong to a player state.
  if(!victimState||!ASpectrePlayerState.Cast(hit.victim.GetOwner())){state.noVictimPlayerState++;return;}
  const kill=hit.healthBefore>0&&hit.healthAfter<=0,brokeArmor=hit.armorBefore>0&&hit.armorAfter<=0;
  const info=new FNotifyDidDamageInfo();
  // The four fields the game's script reads, in the sense it reads them:
  // ArmorDamage is the change in armour, negative when armour was lost.
  info.ArmorDamage=Math.min(armor,0);
  info.bDidBreakArmor=brokeArmor;
  info.bKillShot=kill;
  info.bHeadShot=hit.head;
  const entry={at:Date.now(),victim:String(hit.victim).slice(1,44),health,armor,asked:[hit.health,hit.armor],head:hit.head,limb:hit.limb,kill,brokeArmor};
  sending=true;
  try{ps.ClientNotifyDidDamage(hit.owned,hit.victim,info);state.sent++;}catch(e){fail('notify: '+e);}finally{sending=false;}
  if(kill){
   // Recorded for the live run: the kill sound's first-body/last-body choice reads the
   // victim one tick after death, and the confirmation sound reads the kill count.
   entry.lastLiving=[hit.lastLiving,read(()=>hit.victim.IsLastLivingAvatar())];
   entry.killsThisRound=[read(()=>ps.GetNumKillsThisRound())];
   if(typeof victimState.BP_InformAboutKill==='function'){
    try{victimState.BP_InformAboutKill(hit.owned,hit.victim,hit.weapon||null,hit.head);state.kills++;}catch(e){fail('kill: '+e);}
   }else state.noKillHandler++;
   entry.killsThisRound.push(read(()=>ps.GetNumKillsThisRound()));
  }
  state.recent.push(entry);
  if(state.recent.length>24)state.recent.shift();
  // A second consumer of the same facts (session-only candidates). It cannot disturb the announcement.
  if(typeof state.onAnnounce==='function'){try{state.onAnnounce(entry,hit.owned,hit.victim,hit);}catch(e){fail('consumer: '+e);}}
 };
 const flush=()=>{
  timer=null;
  const hits=queue;queue=[];
  const outside=new Map(announcedByGame);announcedByGame.clear();
  if(!live())return;
  // What the game did with each application: a later application on the same victim
  // in this tick saw the values after it; the last one is read now.
  const later=new Map();
  for(let i=hits.length-1;i>=0;i--){
   const hit=hits[i];
   try{
    const next=later.get(hit.victim);
    hit.healthAfter=next?next.healthBefore:hit.victim.getHealth();
    hit.armorAfter=next?next.armorBefore:hit.victim.getArmor();
    later.set(hit.victim,hit);
   }catch(e){fail(e);hit.unreadable=true;}
  }
  for(const hit of hits){
   if(hit.unreadable)continue;
   if(outside.has(hit.victim)&&outside.get(hit.victim)>hit.order){state.leftToGame++;continue;}
   try{announce(hit);}catch(e){fail(e);}
  }
 };

 // The game's armour calculation, observed. One damage application makes these
 // calls in order: GetAbilitySystemComponent(params,0), (params,1), then
 // AddModValueToExecutionOutput for Armor and for Health.
 const Calc=USpectreBaseGameplayEffectExecutionCalculation;
 const originals={component:Calc.GetAbilitySystemComponent,add:Calc.AddModValueToExecutionOutput};
 // Which attribute a value is for. The calculation passes its own stored copies of
 // the Health and Armor attributes; they are told apart by the attribute's name
 // field where it reads as text, otherwise by their whole printed form.
 let isHealth=null,isArmor=null,current=null;
 try{
  const health=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Health'),armor=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Armor');
  const healthText=JSON.stringify(health),armorText=JSON.stringify(armor);
  const nameKey=Object.keys(JSON.parse(healthText)).find(key=>health[key]==='Health'&&armor[key]==='Armor');
  if(nameKey){isHealth=a=>!!a&&a[nameKey]==='Health';isArmor=a=>!!a&&a[nameKey]==='Armor';state.match='name';}
  else if(healthText&&armorText&&healthText!==armorText){isHealth=a=>JSON.stringify(a)===healthText;isArmor=a=>JSON.stringify(a)===armorText;state.match='text';}
 }catch(e){fail(e);}
 const complete=record=>{
  state.executions++;
  const target=record.target||originals.component.call(Calc,record.params,1);
  const source=record.source||originals.component.call(Calc,record.params,0);
  const victim=target?ASpectreAvatarState.Cast(target.OwnerActor):null;
  // Walls, deployables and other objects with a health component report hits through their own delegates.
  if(!victim){state.notAvatar++;return;}
  const owned=source?ASpectreAvatarState.Cast(source.OwnerActor):null;
  let head=false,limb=false,weapon=null;const tags=[];
  try{
   for(const tag of Calc.GetExecutionTags(record.params,0).GameplayTags){
    tags.push(String(tag.TagName));
    if(tag.TagName==='Effect.Damage.Head')head=true;else if(tag.TagName==='Effect.Damage.Limb')limb=true;
   }
  }catch(e){fail(e);}
  try{weapon=Calc.GetExecutionSourceEquippableItem(record.params);}catch(e){fail(e);}
  // The amounts have been handed back but not applied yet: these are the values before the hit.
  queue.push({order:++order,victim,owned,weapon,head,limb,tags,health:record.health,armor:record.armor,
   healthBefore:victim.getHealth(),armorBefore:victim.getArmor(),lastLiving:read(()=>victim.IsLastLivingAvatar())});
  schedule();
 };
 const watchComponent=function(params,index){
  const result=originals.component.apply(this,arguments);
  try{
   if(state.active){
    state.components++;
    // A calculation that produced no damage leaves its record behind; a record is
    // only ever continued by the same call's own parameters.
    if(!current||current.params!==params)current={params,armor:0,health:0,source:null,target:null};
    if(index===0)current.source=result;else if(index===1)current.target=result;
   }
  }catch(e){fail(e);}
  return result;
 };
 const watchAdd=function(attribute,output,operation,value){
  const result=originals.add.apply(this,arguments);
  try{
   if(state.active&&current&&value<=0){
    state.adds++;
    if(isArmor(attribute))current.armor+=value;
    else if(isHealth(attribute)){current.health+=value;const record=current;current=null;if(live())complete(record);}
    else state.unmatched++;
   }
  }catch(e){fail(e);}
  return result;
 };
 state.report=function(){
  const r={};for(const k of ['version','active','hooked','match','components','adds','unmatched','executions','notAvatar','notApplied','sent','kills','noKillHandler','otherShooters','selfDamage','noVictimPlayerState','leftToGame','unsolicited','errors','recent'])r[k]=state[k];
  return r;
 };
 state.dispose=function(){
  state.active=false;state.hooked=false;state.onAnnounce=null;queue=[];current=null;announcedByGame.clear();
  if(timer!==null){clearTimeout(timer);timer=null;}
  // Put the two library functions back only if nothing else has replaced them since.
  try{if(Calc.GetAbilitySystemComponent===watchComponent)Calc.GetAbilitySystemComponent=originals.component;}catch(e){}
  try{if(Calc.AddModValueToExecutionOutput===watchAdd)Calc.AddModValueToExecutionOutput=originals.add;}catch(e){}
  try{if(ownListener!==null)ps.DidDamage.Remove(ownListener);}catch(e){}
  ownListener=null;
 };
 try{
  if(isHealth&&isArmor&&typeof originals.component==='function'&&typeof originals.add==='function'){
   Calc.GetAbilitySystemComponent=watchComponent;Calc.AddModValueToExecutionOutput=watchAdd;
   // True means the replacement is in place where this script can see it. That the
   // game's own calls arrive here is shown only by `components` and `executions` rising.
   state.hooked=Calc.GetAbilitySystemComponent===watchComponent&&Calc.AddModValueToExecutionOutput===watchAdd;
  }
 }catch(e){fail(e);}
 if(!state.hooked){
  // Nothing to observe means nothing to announce: leave no trace and say why.
  state.dispose();
  return JSON.stringify({installed:false,hooked:false,match:state.match,reason:'The damage calculation\'s library calls cannot be observed from script',fields,errors:state.errors});
 }
 global.localDamageFeedback=state;
 return JSON.stringify({installed:true,hooked:true,match:state.match,fields,errors:state.errors});
})();
