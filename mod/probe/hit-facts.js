// Unattended diagnostic only, read-only. What this client offers for telling a
// shooter that a shot landed, read from the running game instead of guessed:
// the fields of the damage notification, the hit-location enumeration, which of
// the notification and death functions can be called from script, who owns the
// dummy's avatar (the game's own damage-sound handler requires a player state),
// the hit and kill sound events of the current mode, and whether the functions
// the game's script calls during its armour calculation can be observed.
// Reflected names the game's script does not use are encrypted in this build
// and show up as "^A..." keys; their values and types are still listed.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const out={errors:{}};
 const q=(key,f)=>{try{out[key]=f();}catch(e){out.errors[key]=String(e).slice(0,160);}};
 const pc=LocalRangeController,ps=pc.PlayerState,pawn=pc.K2_GetPawn();
 const text=v=>{try{return String(v).slice(0,90);}catch(e){return '?';}};
 const shape=o=>{const r={};for(const k of Object.keys(o)){const v=o[k];r[k]=(v!==null&&typeof v==='object')?JSON.stringify(v).slice(0,90):v;}return r;};
 const has=(o,names)=>{const r={};for(const n of names){let t;try{t=typeof o[n];}catch(e){t='error';}r[n]=t;}return r;};
 q('damageInfo',()=>shape(JSON.parse(JSON.stringify(new FNotifyDidDamageInfo()))));
 q('locationEnum',()=>{const r={type:typeof ELocationDamage,keys:{}};for(const k of Object.getOwnPropertyNames(ELocationDamage).slice(0,24)){let v;try{v=ELocationDamage[k];}catch(e){v='?';}if(typeof v!=='function')r.keys[k]=v;}return r;});
 q('playerState',()=>Object.assign({name:text(ps)},has(ps,['ClientNotifyDidDamage','ClientInformAboutKill','BP_InformAboutKill','BP_HandleKill','NetMulticastBroadcastDeath','QueueGameplayEventForMulticast','GetNumKillsThisRound','OnPawnDeath','DidDamage','EventReceived','GetActiveAvatar','getAvatarPawns'])));
 q('kills',()=>ps.GetNumKillsThisRound());
 // The same count as a property: the script's kill feed reads it that way (bundle line 101250).
 q('killCountProperty',()=>({type:typeof ps.NumKillsThisRound,value:ps.NumKillsThisRound}));
 // Is anything listening for "you did damage" on the local player state? The game's
 // script registers its hit-marker sounds there when a player state becomes ready.
 q('didDamageBound',()=>ps.DidDamage.IsBound());
 q('ownAvatar',()=>{const a=pawn.AvatarState;return Object.assign({name:text(a),owner:text(a.GetOwner()),sameAsPlayerState:a.GetOwningPlayerState()===ps,alive:a.IsAlive(),lastLiving:a.IsLastLivingAvatar()},has(a,['NetMulticastBroadcastAvatarDeath','AddOutgoingDamage','AddIncomingDamage','ClientShowRoundDamageStats','AddCallback_AttributeChanged','RemoveCallback_AttributeChanged','getPlayerState','getPawn','GetSpectreAbilitySystemComponent']));});
 q('weapon',()=>{const w=pawn.GetPrimaryEquippedItem();return Object.assign({name:text(w)},has(w,['BP_RecordDamageDealtEvent','GetOverrideKillSound','WeaponConfig']));});
 q('dummies',()=>{
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  return Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).filter(a=>a!==pawn).slice(0,6).map(d=>{
   const r={name:text(d)};
   const add=(k,f)=>{try{r[k]=f();}catch(e){r[k]='error: '+String(e).slice(0,70);}};
   const a=d.AvatarState;
   add('avatar',()=>text(a));
   add('avatarOwner',()=>text(a.GetOwner()));
   add('ownerIsPlayerState',()=>!!ASpectrePlayerState.Cast(a.GetOwner()));
   add('owningPlayerState',()=>text(a.GetOwningPlayerState()));
   add('ownedByLocalPlayer',()=>a.GetOwningPlayerState()===ps);
   add('team',()=>d.GetTeamNum());
   add('health',()=>a.getHealth());add('armor',()=>a.getArmor());
   add('alive',()=>a.IsAlive());add('lastLiving',()=>a.IsLastLivingAvatar());add('pawnAlive',()=>d.IsAlive());add('isDead',()=>d.bIsDead);
   add('functions',()=>has(d,['HitReaction','StartHitReactionTimeline','OnDeathBP','OnTakePointDamageEvent','HealthComponent','Mesh']));
   add('headSocket',()=>{const v=d.Mesh.GetSocketLocation('head');return [Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];});
   add('at',()=>{const v=d.K2_GetActorLocation();return [Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];});
   return r;
  });
 });
 q('sounds',()=>{
  const s=LibScript.GetGameplaySounds(ps),r={name:text(s)};
  for(const n of ['HitMarkerNoArmorEvent','HitMarkerArmorEvent','HitMarkerArmorBreakEvent','HitMarkerHeadshotNoHelmetEvent','HitMarkerHeadshotHelmetEvent','FirstBodyKillEvent','SecondBodyKillEvent','FirstBodyHeadshotKillEvent','SecondBodyHeadshotKillEvent'])r[n]=text(s[n]);
  r.killConfirmations=s.KillConfirmationEvents.length;
  return r;
 });
 // Can the functions the armour calculation calls be observed from script?
 q('calculation',()=>{
  const c=USpectreBaseGameplayEffectExecutionCalculation,r={};
  for(const n of ['GetAbilitySystemComponent','AddModValueToExecutionOutput','GetExecutionTags','GetExecutionSourceEquippableItem','GetAttributeCapturedValue']){
   const d=Object.getOwnPropertyDescriptor(c,n);
   r[n]=d?{own:true,type:typeof d.value,writable:!!d.writable,configurable:!!d.configurable}:{own:false,type:typeof c[n]};
  }
  return r;
 });
 q('attributes',()=>{
  const health=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Health'),armor=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Armor');
  const healthText=JSON.stringify(health),armorText=JSON.stringify(armor);
  // The field that carries the attribute's name as text, if there is one (its own name is encrypted).
  return {health:healthText.slice(0,200),armor:armorText.slice(0,200),differ:healthText!==armorText,
   nameField:Object.keys(JSON.parse(healthText)).filter(k=>health[k]==='Health'&&armor[k]==='Armor')};
 });
 q('directDamage',()=>{
  const e=UClass.Load('/Game/Gameplay/Abilities/Shared/Blueprints/GameplayEffects/GE_DirectDamage.GE_DirectDamage_C').GetDefaultObject();
  const r={effect:text(e),calculations:Array.from(e.Executions).map(x=>text(x.CalculationClass))};
  // The cues the damage effect itself asks for, if any (what would show a hit on the victim).
  try{r.cues=Array.from(e.GameplayCues).map(c=>JSON.stringify(c).slice(0,240));}catch(x){r.cues='error: '+String(x).slice(0,80);}
  return r;
 });
 q('abilities',()=>{
  const list=[];
  for(const body of ps.getAvatarPawns())for(const spec of body.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items){
   // The granted ability's own field name may be encrypted; a live instance names its class either way.
   const instance=spec.ReplicatedInstances&&spec.ReplicatedInstances[0];
   if(list.length<70)list.push(text(instance||spec.Ability).slice(0,60));
  }
  return list;
 });
 q('adapter',()=>global.localDamageFeedback?global.localDamageFeedback.report():null);
 return JSON.stringify(out);
})();
