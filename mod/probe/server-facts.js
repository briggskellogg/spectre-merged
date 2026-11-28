// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch. First half of a two-file measurement (the second half is
// server-facts-collect.js): what the standalone client still does of the work
// the dedicated server did around a kill. It presses nothing. The runner sends
// this file, fires at the dummy until it dies, then sends the collect file.
//
// Arm (this file) reads once, into global.probeServer.before:
//  - the game mode and game state objects. The script's own LibScript.GetGameMode
//    is stripped to a throw (bundle 71072-71076), so the mode is read the way
//    mod/configure-original-shop.js line 8 does, LibGameplay.GetGameMode(GWorld);
//    the state the way LibScript does (bundle 71052), LibGameplay.GetGameState(GWorld).
//  - round state (GetRoundState, bundle 47072), match state (GetMatchState, 50008),
//    combat started (HasCombatStarted, 47276), max avatars per player (80596),
//    the local player's avatar states (51864, 80597).
//  - whether the dummy's avatar carries Cheat.UnlimitedHealth (the range mode's
//    EnableDemigod adds it to every avatar of every listed player state, 51860-51870)
//    and whether the game state's player list holds the dummy's player state (46984-46990).
//  - NumKillsThisRound, and whether a script write to it is kept (written +1,
//    read back, written back to the first value, read again).
//  - every script-side "combatReportMap" (bundle 17185) that can be reached
//    through the abilities granted to the player state and to its bodies.
//  - ability input allowed: the script only ever calls the setter (50270, 50499,
//    50603); no script-readable getter was found, so only the types of the likely
//    names are listed.
// Then it wraps, for counting only, where the function can be replaced from
// script: the game mode's ReceiveKilled and ProcessKillScore, BP_HandleKill and
// OnPawnDeath of the local and the dummy's player state, AddOutgoingDamage and
// AddIncomingDamage of both avatar states; and it listens on EventReceived of
// both player states and lists every event tag that arrives.
// Every wrapper calls the original with the same `this` and arguments and
// returns its result. A wrapper is placed on the object that owns the function
// (usually a shared prototype), so one wrapper can serve both player states;
// its count is split by whose call it was.
//
// What a zero means: a count of 0 says the call did not pass through the place
// this script could reach. It does not prove native code never ran the
// function: native code may call a script class's function without looking the
// property up again. Only a count above 0, and the event list, are positive facts.
// Reflected names the game's script does not use come back as "^A..." keys.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController,ps=pc.PlayerState,pawn=pc.K2_GetPawn();
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(global.probeServer&&!global.probeServer.done)throw Error('A server-facts probe is already armed; send the collect file first');
  const started=Date.now();
  const t=global.probeServer={started,done:false,before:{},during:{calls:{},listeners:{},events:[],dropped:0},after:null,errors:[]};
  const fail=(where,e)=>{if(t.errors.length<24)t.errors.push(where+': '+String(e).slice(0,150));};
  const q=(key,f,into)=>{try{(into||t.before)[key]=f();}catch(e){fail(key,e);}};
  const text=v=>{try{return String(v).slice(0,90);}catch(e){return '?';}};
  const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return 'error: '+String(e).slice(0,70);}};
  const has=(o,names)=>{const r={};for(const n of names){let k;try{k=typeof o[n];}catch(e){k='error';}r[n]=k;}return r;};
  const tagOf=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};

  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  let dummy=null,victim=null,dummyState=null,own=null,mode=null,gameState=null;
  try{dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;}catch(e){fail('dummy',e);}
  try{victim=dummy?dummy.AvatarState:null;dummyState=victim?victim.GetOwningPlayerState():null;}catch(e){fail('dummy avatar',e);}
  try{own=pawn.AvatarState;}catch(e){fail('own avatar',e);}
  try{mode=LibGameplay.GetGameMode(GWorld);}catch(e){fail('game mode',e);}
  try{gameState=LibGameplay.GetGameState(GWorld);}catch(e){fail('game state',e);}

  // Every script-side combat report map reachable through granted abilities. The
  // field that holds an ability's live instances has an encrypted name, so every
  // field of each granted-ability record is looked at.
  const reports=()=>{
   const found=[],seen=[];
   const look=(candidate,where)=>{
    if(!candidate||typeof candidate!=='object'||seen.includes(candidate))return;
    let map;try{map=candidate.combatReportMap;}catch(e){return;}
    if(!map||typeof map.size!=='number'||typeof map.forEach!=='function')return;
    seen.push(candidate);
    const row={where,holder:text(candidate).slice(0,70),size:map.size,entries:[]};
    try{map.forEach((entry,guid)=>{if(row.entries.length<8)row.entries.push({guid:text(guid).slice(0,40),dealt:entry.damageDealt.length,taken:entry.damageTaken.length,
     dealtSum:entry.damageDealt.reduce((s,d)=>s+d.value,0),dealtKill:entry.damageDealt.some(d=>d.killShot),places:entry.damageDealt.map(d=>d.location)});});}catch(e){row.entriesError=String(e).slice(0,80);}
    if(found.length<8)found.push(row);
   };
   const systems=[];
   const add=(where,f)=>{try{const s=f();if(s&&!systems.some(x=>x.s===s))systems.push({where,s});}catch(e){}};
   add('player-state system',()=>ps.GetSpectrePlayerStateAbilitySystemComponent());
   add('player-state system',()=>ps.K2_GetAbilitySystemComponent());
   try{for(const body of ps.getAvatarPawns())add('body system',()=>body.GetSpectreAbilitySystemComponent());}catch(e){}
   let specs=0;
   for(const {where,s} of systems){
    let items=[];try{items=Array.from(s.ActivatableAbilities.Items);}catch(e){continue;}
    for(const spec of items){
     specs++;
     let keys=[];try{keys=Object.keys(spec);}catch(e){continue;}
     for(const key of keys){
      let value;try{value=spec[key];}catch(e){continue;}
      if(!value||typeof value!=='object')continue;
      let list=null;try{if(typeof value.length==='number')list=Array.from(value).slice(0,4);}catch(e){}
      if(list)list.forEach(item=>look(item,where+', a live instance'));else look(value,where+', the granted class object');
     }
    }
   }
   return {systems:systems.length,granted:specs,maps:found};
  };
  const kills=()=>({getter:read(()=>ps.GetNumKillsThisRound()),property:read(()=>ps.NumKillsThisRound)});

  q('mode',()=>({name:text(mode),functions:has(mode,['ReceiveKilled','ProcessKillScore','IsAllowedToKill','SpawnAvatarsForPlayer','EnableDemigod']),matchState:read(()=>mode.GetMatchState()),
   recycleAvatars:read(()=>mode.bCanRecycleExistingAvatars),tearOffOnDeath:read(()=>mode.bShouldDestroyAndTearOffPawnsOnDeath)}));
  q('state',()=>({name:text(gameState),roundState:read(()=>gameState.GetRoundState()),roundStateProperty:read(()=>gameState.RoundState),combatStarted:read(()=>gameState.HasCombatStarted()),
   maxAvatarsPerPlayer:read(()=>gameState.GetMaxAvatarsPerPlayer()),playerArray:read(()=>gameState.PlayerArray.length),
   listedPlayerStates:read(()=>gameState.getPlayerStates().map(p=>text(p).slice(0,50)))}));
  q('local',()=>({name:text(ps),avatarStates:read(()=>ps.GetAvatarStates().length),validAvatarStates:read(()=>ps.getValidAvatarStates().length),bodies:read(()=>ps.getAvatarPawns().length),
   team:read(()=>ps.GetTeamNum()),authority:read(()=>ps.HasAuthority()),
   functions:has(ps,['BP_HandleKill','OnPawnDeath','BP_InformAboutKill','ResetRoundStats','AnnounceKillstreaks','EventReceived'])}));
  q('abilityInput',()=>{const names=['IsAbilityInputAllowed','GetAbilityInputAllowed','bAbilityInputAllowed','SetAbilityInputAllowed'],r={types:has(pc,names)};
   for(const n of names.slice(0,2))if(r.types[n]==='function')r[n]=read(()=>pc[n]());
   if(r.types[names[2]]!=='undefined')r[names[2]]=read(()=>pc[names[2]]);
   return r;});
  q('dummy',()=>{
   if(!dummy)return null;
   const unlimited=tagOf('Cheat.UnlimitedHealth'),armor=tagOf('Cheat.UnlimitedArmor');
   return {name:text(dummy),avatar:text(victim),playerState:text(dummyState),health:read(()=>victim.getHealth()),armor:read(()=>victim.getArmor()),alive:read(()=>victim.IsAlive()),
    team:read(()=>dummy.GetTeamNum()),
    unlimitedHealth:read(()=>victim.GetSpectreAbilitySystemComponent().HasMatchingGameplayTag(unlimited)),
    unlimitedArmor:read(()=>victim.GetSpectreAbilitySystemComponent().HasMatchingGameplayTag(armor)),
    ownUnlimitedHealth:read(()=>own.GetSpectreAbilitySystemComponent().HasMatchingGameplayTag(unlimited)),
    inPlayerArray:read(()=>Array.from(gameState.PlayerArray).includes(dummyState)),
    inListedPlayerStates:read(()=>gameState.getPlayerStates().includes(dummyState)),
    avatarStates:read(()=>dummyState.GetAvatarStates().length)};
  });
  q('kills',kills);
  // Does a script write to the count hold? Written +1, read back, restored, read again.
  q('killWrite',()=>{
   const first=ps.NumKillsThisRound;
   if(typeof first!=='number')return {tried:false,type:typeof first};
   const r={tried:true,first};
   try{
    ps.NumKillsThisRound=first+1;
    r.afterWrite=read(()=>ps.NumKillsThisRound);r.getterAfterWrite=read(()=>ps.GetNumKillsThisRound());
   }finally{
    try{ps.NumKillsThisRound=first;}catch(e){r.restoreError=String(e).slice(0,80);}
   }
   r.afterRestore=read(()=>ps.NumKillsThisRound);
   r.sticks=r.afterWrite===first+1;r.getterFollows=r.getterAfterWrite===first+1;r.restored=r.afterRestore===first;
   return r;
  });
  q('report',reports);
  q('adapter',()=>{const a=global.localDamageFeedback;return a&&a.active?{active:true,sent:a.sent,kills:a.kills,executions:a.executions}:null;});
  q('events',()=>{const c=global.localCombatEvents;return c&&c.active?c.report():null;});

  // Counting wrappers. Kept out of the JSON the runner polls.
  const undo=[],listeners=[];
  const who=[['local-state',ps],['dummy-state',dummyState],['own-avatar',own],['dummy-avatar',victim],['game-mode',mode]];
  const whose=o=>{for(const [label,x] of who)if(x&&o===x)return label;return 'other';};
  const watch=(target,label,name)=>{
   const key=label+' '+name,row=t.during.calls[key]={state:'',count:0,by:{}};
   try{
    if(!target){row.state='no object';return;}
    if(typeof target[name]!=='function'){row.state='not a function here ('+typeof target[name]+')';return;}
    let holder=target,depth=0,isOwn=true;
    while(holder&&!Object.prototype.hasOwnProperty.call(holder,name)){holder=Object.getPrototypeOf(holder);depth++;}
    if(!holder){holder=target;depth=-1;isOwn=false;}
    row.depth=depth;
    const shared=undo.find(u=>u.holder===holder&&u.name===name);
    if(shared){row.state='shares the wrapper of: '+shared.key;return;}
    const original=holder[name];
    const wrapper=function(){
     try{const r=t.during.calls[key];r.count++;const l=whose(this);r.by[l]=(r.by[l]||0)+1;if(r.first===undefined)r.first=Date.now()-started;}catch(e){}
     return original.apply(this,arguments);
    };
    holder[name]=wrapper;
    if(holder[name]!==wrapper){row.state='could not be replaced from script';try{if(!isOwn)delete holder[name];}catch(e){}return;}
    undo.push({key,holder,name,original,wrapper,own:isOwn});
    row.state='wrapped';
   }catch(e){row.state='error';fail(key,e);}
  };
  watch(mode,'game-mode','ReceiveKilled');
  watch(mode,'game-mode','ProcessKillScore');
  for(const [label,state] of [['local-state',ps],['dummy-state',dummyState]]){watch(state,label,'BP_HandleKill');watch(state,label,'OnPawnDeath');}
  for(const [label,avatar] of [['own-avatar',own],['dummy-avatar',victim]]){watch(avatar,label,'AddOutgoingDamage');watch(avatar,label,'AddIncomingDamage');}
  const listen=(state,label)=>{
   try{
    if(!state||!state.EventReceived||typeof state.EventReceived.Add!=='function'){t.during.listeners[label]='no delegate';return;}
    const handle=state.EventReceived.Add((tag,payload)=>{
     try{
      if(t.during.events.length>=80){t.during.dropped++;return;}
      t.during.events.push({at:Date.now()-started,on:label,tag:read(()=>String(tag.TagName)),amount:read(()=>payload.EventMagnitude),
       to:read(()=>text(payload.Target).slice(0,50)),from:read(()=>text(payload.Instigator).slice(0,50)),tags:read(()=>Array.from(payload.InstigatorTags.GameplayTags).slice(0,8).map(x=>String(x.TagName)))});
     }catch(e){fail('event',e);}
    });
    listeners.push({delegate:state.EventReceived,handle,label});
    t.during.listeners[label]='bound';
   }catch(e){t.during.listeners[label]='error';fail('listen '+label,e);}
  };
  listen(ps,'local-state');
  if(dummyState&&dummyState!==ps)listen(dummyState,'dummy-state');

  // The collect file's work, kept here so it reads the same objects this file found.
  const finish=()=>{
   const after={at:Date.now()-started};
   q('kills',kills,after);
   q('dummy',()=>dummy?{health:read(()=>victim.getHealth()),alive:read(()=>victim.IsAlive()),pawnDead:read(()=>dummy.bIsDead),playerState:read(()=>text(victim.GetOwningPlayerState()))}:null,after);
   q('roundState',()=>read(()=>gameState.GetRoundState()),after);
   q('report',reports,after);
   q('adapter',()=>{const a=global.localDamageFeedback;return a&&a.active?{active:true,sent:a.sent,kills:a.kills,executions:a.executions}:null;},after);
   q('events',()=>{const c=global.localCombatEvents;return c&&c.active?c.report():null;},after);
   const removed={wrappers:0,left:[],listeners:0};
   for(const u of undo.splice(0).reverse()){
    try{
     // Put the function back only if nothing else replaced it since.
     if(u.holder[u.name]===u.wrapper){
      if(u.own)u.holder[u.name]=u.original;
      else{delete u.holder[u.name];if(u.holder[u.name]===u.wrapper)u.holder[u.name]=u.original;}
     }
     if(u.holder[u.name]===u.wrapper)removed.left.push(u.key);else removed.wrappers++;
    }catch(e){removed.left.push(u.key);fail('restore '+u.key,e);}
   }
   for(const l of listeners.splice(0)){try{l.delegate.Remove(l.handle);removed.listeners++;}catch(e){fail('unlisten '+l.label,e);}}
   after.removed=removed;
   t.after=after;t.done=true;
   return t;
  };
  Object.defineProperty(t,'finish',{value:finish,enumerable:false,configurable:true});
  return JSON.stringify({armed:true,before:t.before,calls:t.during.calls,listeners:t.during.listeners,errors:t.errors});
 }catch(e){return JSON.stringify({armed:false,error:String(e).slice(0,200)});}
})();
