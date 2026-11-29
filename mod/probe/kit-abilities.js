// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch (it presses the equipment keys and both mouse buttons).
// A copy of mod/probe/ability-check.js for walking every sponsor kit in one range
// session (the 'kits' stage of tools/run-hands-off-session.ps1). For each of the
// three equipment slots it shows where the ability stops:
//   read the state -> press and release the slot action -> read again 800 ms
//   later -> left mouse (Fire and AbilityConfirm together, as the player's left
//   button sends both) -> for the heal also right mouse one second later (AltFire
//   and AbilityCancel together) -> sample every 500 ms for 5 s -> read once more.
// What is added to ability-check.js:
//   - every 100 ms from the slot's first read: a look for new projectiles; each
//     new one gets a listener on its OnProjectileExploded and OnDestroyed (so an
//     explosion is recorded by its event, also when the projectile is gone
//     before the next sample), the item's count (changes only), and the owned tag
//     names of the possessed body and of the dummy, as changes (added, removed)
//     against the previous look;
//   - every 500 ms and at the end: every actor that appeared since the slot began,
//     by class with a count (at most 60 classes);
//   - what the ability is: item class, ability class, and the constructor names up
//     the prototype chain of the item, the ability and each projectile (8 levels);
//   - charges: the count before, after the slot key, after the taps (1.5 s after
//     the last tap) and at the end; the ability's ItemStackCost;
//   - the state machine is looked for under every machine name the script itself
//     activates (list below), not only ThrowSM and StateMachine.
// It expects the possessed body about 3.5 to 4 m from the range dummy and facing
// it ('gate' leaves it there); it does not move or turn anything.
// It changes nothing in the game. What it adds is taken away at the end of each
// slot and again at the end or on any failure: a listener on the local player
// state's event delegate; call counters around three functions of each slot's
// ability object (the original is always called with the same this and
// arguments and its result returned); two listeners per projectile. A listener
// is never removed from a pending-kill object (as mod/restore-local-grenades.js).
// An input that cannot be released by the end of its slot stops the run (the
// old probe would have pressed it again in the next slot).
// Progress is kept in global.probeKit = {done, slots:[...], events, errors, ...}.
// 40 timers (11 single ones and two repeating ones per slot, one to finish), 21.2 s.
//
// Names used, and where the game's own script uses them (shipping-bundle.js):
//   everything listed in mod/probe/ability-check.js, and:
//   ps.getAvatarPawns()                                2480, 19839
//   projectile.OnProjectileExploded.Add(hit => ...)    36478 (hit.ImpactPoint, ImpactNormal, Actor)
//   hit.Location                                       mod/restore-local-grenades.js 27-32
//   actor.OnDestroyed.Add / Remove(handle)             181848 / 181973
//   delegate.Add returns the handle Remove takes       81754 / 81769
//   UJavascriptLibrary.IsPendingKill(object)           25544, 40279
//   projectile.bSpawnExplosionActorWithoutRotation,
//   projectile.bSpawnExplosionActorWithMeshRotation    67903-67913 (JS_BaseProjectile)
//   ability.ItemStackCost                              12574, 20056, 32906
//   ability.K2_CommitAbility (counted)                 76305-76306, 76335-76336 (OwnerAbility.K2_CommitAbility())
//   ability.ShouldItemConsumeAmmoOnActivate()          22059-22065 (JS_EquippableItemAbility)
//   ability.ProjectileClassToUse                       20112 (JSGA_ThrowProjectile)
//   class.GetDefaultObject()                           11055, 11440, mod/restore-local-grenades.js 22
//   projectile.FuzeTimer (instance and default)        11055, 22144
//   actor.GetLifeSpan()                                28475, 35680
//   projectile.ProjectileMovementComp
//     .GetMovementStateLocation()                      23582 (component: 5307, 67729)
//   ability.PlacedActor, ability.PlacementTargetActor  15062-15066 (JSGA_PlaceObject), 2697, 28828
//   ability.StateMachines                              77263, 77296 (forEach over the machines)
//   ps.GetAvatarStates()                               7746, 7762
//   actor.Role (pawn, avatar state, player state,
//     controller)                                      mod/restore-local-sponsors.js 18-25
// Extra reads (all guarded, each a few hundred characters at most): once per kit the four owners' roles and
// the number of avatar states ("roles"); per slot before the key what the ability is set up with ("setup");
// per projectile at first sight its fuse and life span, and at every look the largest distance between its
// location and its movement component's position ("drift-max"); per 500 ms sample every machine in the
// ability's list, at most four ("machines"); the time of the left press ("left-at").
// The runner can end a run early with global.probeKit.stop(why), the same full stop as above.
//   String(object) "[Name - ScriptClass <<Native>>]"   9500-9505
//   machine names (this.<name>.activateStateMachine):  ThrowSM 16684, StateMachine 34331,
//     AbilityStateMachine 2178, AimingStateMachine 21145, BarrierSM 33575, IceBlockSM 32425,
//     MineSM 35373, ReflectionSM 25252, SiphonSM 32886, SiphonWaveSM 33320,
//     ThrowProjectileSM 29392, WallSM 1265, ScoutSeekerSM 6172, OverclockStateMachine 604,
//     RewindStateMachine 17124, SpawnBotSM 18046. Which one was found is recorded as
//     its place in this list ("machine-at"), because a name written into the result
//     would come back rewritten.
// Left mouse is the actions Fire and AbilityConfirm, right mouse AltFire and
// AbilityCancel (the player's key bindings, as recorded in FIRST-PRINCIPLES.md).
// The abilities' own scripts wait for these action names: onInputPressed
// ('AbilityConfirm') 13641, 16094, 16257; ('AbilityCancel') 13634, 16264, 21307,
// 34274; ('AltFire') 12711, 24362; ('Fire') 1586, 10737. ability-check.js pressed
// Fire alone, so an ability that waits for AbilityConfirm never got its confirm.
// What the listeners can and cannot say: a projectile that is born and destroyed
// between two 100 ms looks is never seen (the bridge's BeginPlay hand-off covers
// only three classes, tools/LocalRangeBridge.cpp 343-347). The tag names are read
// every 100 ms: a tag that is on for less than that can be missed.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 let abort=null;
 try{
  const pc=LocalRangeController,ps=pc.PlayerState,pawn=pc.K2_GetPawn();
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(global.probeKit&&!global.probeKit.done)throw Error('A kit ability check is already running');
  if(global.probeAbility&&!global.probeAbility.done)throw Error('An ability check is already running');
  if(!ps||!pawn)throw Error('No local player state or possessed body');
  // By object or, failing that, by its unique printed name (8504-8512 builds the list through avatarState.getPawn()).
  if(!Array.from(ps.getAvatarPawns()).some(p=>p===pawn||String(p)===String(pawn)))throw Error('The possessed body is not one of the player\'s two bodies');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('Original engine input test methods unavailable');
  const SLOT_MS=7000,SAMPLE_MS=500,SAMPLES=10,SCAN_MS=100,MAX_PROJECTILES=12,MAX_CLASSES=60,MAX_TAG_CHANGES=60,MAX_COUNT_CHANGES=20,CHAIN=8;
  const LEFT=['Fire','AbilityConfirm'],RIGHT=['AltFire','AbilityCancel'];
  const MACHINES=['ThrowSM','StateMachine','AbilityStateMachine','AimingStateMachine','BarrierSM','IceBlockSM','MineSM','ReflectionSM','SiphonSM','SiphonWaveSM','ThrowProjectileSM','WallSM','ScoutSeekerSM','OverclockStateMachine','RewindStateMachine','SpawnBotSM'];
  const plan=[['PrimaryEquipment',a=>a.getPrimaryEquipment()],['SecondaryEquipment',a=>a.getSecondaryEquipment()],['TertiaryEquipment',a=>a.getTertiaryEquipment()]];
  const started=Date.now(),now=()=>Date.now()-started;
  const t=global.probeKit={done:false,why:'',slots:[],events:[],errors:[],held:[],timers:0,stand:null,roles:null,
   listeners:{added:0,removed:0,'left-on-destroyed':0,'left-on-pending-kill':0,'not-removed':[]},'body-now':null};
  // Until the full stop below exists nothing has been added, but the record must still end as done.
  abort=why=>{t.why=why;t.done=true;};
  const text=v=>{try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}};
  const fail=(label,e)=>{if(t.errors.length<40)t.errors.push(now()+' '+label+': '+String(e).slice(0,140));};
  const timers=[],intervals=[],watched=[],held=[],bindings=[];
  let listener=null,listenerFn=null,current=null;
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const list=cls=>cls?Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors):[];
  let dummy=null;
  try{dummy=list(pawnClass).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;}catch(e){fail('dummy',e);}
  // Tag names anywhere in a value the game hands back, without naming its fields.
  const tagNames=value=>{
   const found=[];
   const walk=v=>{
    if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&!found.includes(v))found.push(v);}
    else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);
   };
   walk(JSON.parse(JSON.stringify(value)));
   return found;
  };
  const matters=/Block|Stun|^Cheat\.|Ability\.Status|Throw|Target|Dead|Down|Silence|Disable/;
  // A class prints as "function BP_Name_C() { [native code] }"; a script class as "class JS_Name ...".
  const className=c=>{
   if(!c)return null;
   const s=String(c),m=/function\s+([A-Za-z0-9_]+)/.exec(s)||/class\s+([A-Za-z0-9_]+)/.exec(s);
   if(m)return m[1];
   try{if(typeof c==='function'&&c.name)return String(c.name).slice(0,70);}catch(e){}
   return s.slice(0,70);
  };
  // "[BP_Thing_C_2147479403 - <<X>>]" -> "BP_Thing_C"
  const objectClass=o=>{const n=text(o);return n?n.replace(/^\[/,'').replace(/ - .*$/,'').replace(/_\d+\]?$/,''):null;};
  // Constructor names up the prototype chain: the script class behind a Blueprint class.
  const chain=o=>{
   const out=[];
   try{let p=Object.getPrototypeOf(o);while(p&&out.length<CHAIN){let n=null;try{n=p.constructor&&p.constructor.name;}catch(e){}out.push(n?String(n).slice(0,60):'?');p=Object.getPrototypeOf(p);}}
   catch(e){out.push('unreadable: '+String(e).slice(0,60));}
   return out;
  };
  const pendingKill=o=>{try{return UJavascriptLibrary.IsPendingKill(o);}catch(e){return true;}};
  const kinds={
   projectiles:typeof AAbilityProjectile!=='undefined'?AAbilityProjectile:null,
   overlaps:typeof ASpectreOverlapActor!=='undefined'?ASpectreOverlapActor:null,
   shields:typeof AMedicShieldActor!=='undefined'?AMedicShieldActor:null,
  };
  const handledByFactory=/^\[GAP_(AreaControl_Secondary|AreaControl_VisionBlocker|Soldier_Splinter)_C_/;
  const looks=/GAP_|Projectile|Shield|Overlap|Toxin|Bee|Medic|Heal|Grenade|Puddle|Cloud|Swarm|Barrier/i;
  const everything=new Set();
  try{for(const a of list(AActor))everything.add(a);}catch(e){fail('first actor list',e);}

  const press=action=>{
   if(t.done)return false;
   held.push(action);
   try{input(pc,action,0);return true;}catch(e){fail('press '+action,e);stop('an input could not be pressed');return false;}
  };
  const release=action=>{const i=held.indexOf(action);if(i<0)return false;input(pc,action,1);held.splice(i,1);return true;};
  // Two actions as one button: both pressed (the second only if the first went in), both released.
  const pressAll=actions=>{for(const a of actions)if(!press(a))return false;return true;};
  const releaseEach=(actions,label)=>{let any=false;for(const a of actions)try{if(release(a))any=true;}catch(e){fail(label+' '+a,e);}return any;};
  const releaseAll=()=>{for(const action of held.slice())try{release(action);}catch(e){fail('release '+action,e);}};
  const unwatch=()=>{
   for(const w of watched.splice(0))try{
    if(w.target[w.name]===w.wrapper){if(w.own)w.target[w.name]=w.original;else delete w.target[w.name];}
   }catch(e){fail('counter removal',e);}
  };
  // Takes the two listeners off every projectile seen so far.
  const unbind=()=>{
   for(const b of bindings.splice(0)){
    if(b.gone){t.listeners['left-on-destroyed']+=b.count;continue;}
    if(pendingKill(b.actor)){t.listeners['left-on-pending-kill']+=b.count;continue;}
    for(const [key,handle,fn] of [['OnProjectileExploded',b.eh,b.exploded],['OnDestroyed',b.dh,b.destroyed]]){
     if(!b.added[key])continue;
     try{
      const d=key==='OnProjectileExploded'?b.actor.OnProjectileExploded:b.actor.OnDestroyed;
      d.Remove(handle!==undefined&&handle!==null?handle:fn);t.listeners.removed++;
     }catch(e){if(t.listeners['not-removed'].length<10)t.listeners['not-removed'].push(text(b.record.name)+' '+(key==='OnDestroyed'?'destroyed':'exploded')+': '+String(e).slice(0,70));}
    }
   }
  };
  const stopRepeating=()=>{for(const id of intervals.splice(0))try{clearInterval(id);}catch(e){}};
  const stop=why=>{
   if(t.done)return;
   t.done=true;
   stopRepeating();
   for(const id of timers)try{clearTimeout(id);}catch(e){}
   releaseAll();unwatch();
   try{unbind();}catch(e){fail('projectile listener removal',e);}
   try{if(listener!==null)ps.EventReceived.Remove(listener!==undefined?listener:listenerFn);}catch(e){fail('event listener removal',e);}
   listener=null;current=null;
   t.held=held.slice();t.why=why;t.ms=now();
  };
  abort=stop;
  // The runner's way out when the run is not done in time: the same full stop, reached from a script call. Not
  // enumerable, so the record still turns into plain JSON.
  Object.defineProperty(t,'stop',{value:why=>{stop(String(why||'stopped from outside').slice(0,80));return t.done;},enumerable:false});
  const bodyChanged=label=>{
   if(pc.K2_GetPawn()===pawn)return false;
   try{t['body-now']=text(pc.K2_GetPawn());}catch(e){}
   fail(label,'the possessed body changed');stop('the possessed body changed');return true;
  };
  const later=(ms,label,fn)=>{
   t.timers++;
   timers.push(setTimeout(()=>{
    if(t.done)return;
    try{if(bodyChanged(label))return;fn();}catch(e){fail(label,e);}
   },ms));
  };
  const repeat=(ms,label,limit,fn)=>{
   let n=0,id=null;
   id=setInterval(()=>{
    if(t.done)return;
    try{
     if(++n>limit){clearInterval(id);const i=intervals.indexOf(id);if(i>=0)intervals.splice(i,1);return;}
     if(bodyChanged(label))return;
     fn();
    }catch(e){fail(label,e);}
   },ms);
   intervals.push(id);
   return id;
  };
  const endRepeat=id=>{if(id===null||id===undefined)return;try{clearInterval(id);}catch(e){}const i=intervals.indexOf(id);if(i>=0)intervals.splice(i,1);};

  // The state machine under the first name the script uses that this ability has.
  const machineOf=ability=>{
   for(let i=0;i<MACHINES.length;i++){
    let m=null;try{m=ability[MACHINES[i]];}catch(e){m=null;}
    if(m&&typeof m.GetCurrentStateName==='function')return {m,i};
   }
   return null;
  };
  // The short reads, repeated in every sample.
  const core=(i,r,q)=>{
   const refs={avatar:null,item:null,ability:null,asc:null};
   q('avatar',()=>{refs.avatar=pawn.AvatarState;return text(refs.avatar);});
   q('item',()=>{refs.item=plan[i][1](refs.avatar);return text(refs.item);});
   q('count',()=>refs.item?refs.item.GetItemCount():null);
   q('ability',()=>{refs.ability=refs.item?refs.item.GetPrimaryAbilityInstance():null;return text(refs.ability);});
   q('active',()=>refs.ability?refs.ability.bIsActive:null);
   q('state',()=>{
    if(!refs.ability)return null;
    const found=machineOf(refs.ability);
    if(!found)return 'no state machine under the names the script uses';
    return {running:typeof found.m.IsActive==='function'?found.m.IsActive():null,name:text(found.m.GetCurrentStateName()),'machine-at':found.i};
   });
   q('equipped',()=>text(pawn.GetPrimaryEquippedItem()));
   q('health',()=>refs.avatar.getHealth());
   q('armor',()=>refs.avatar.getArmor());
   if(dummy){q('dummy-health',()=>dummy.AvatarState.getHealth());q('dummy-armor',()=>dummy.AvatarState.getArmor());}
   return refs;
  };
  const reader=r=>(key,f)=>{try{const v=f();r[key]=v===undefined?null:v;}catch(e){r[key]='unreadable: '+String(e).slice(0,90);}};
  const factories=()=>{
   const r={};
   const f=global.localGrenadeFactory;
   r['grenade-factory']=f?{attempts:f.attempts.length,last:f.attempts.length?text(f.attempts[f.attempts.length-1].kind):null,errors:f.errors.slice(-4).map(e=>String(e).slice(0,100))}:null;
   const g=global.localExplosionActors;
   // A copy, not the candidate's own object (which may grow after this read), cut to 1,500 characters: it is
   // read three times per slot and the reply must stay under the limit whatever the candidate reports.
   if(g&&typeof g.report==='function'){
    const s=JSON.stringify(g.report());
    r['explosion-candidate']=s===undefined?null:s.length>1500?{cut:true,text:s.slice(0,1500)}:JSON.parse(s);
   }else r['explosion-candidate']=null;
   return r;
  };
  // The full read: before the slot key, 800 ms after it, and at the end.
  const snap=i=>{
   const r={at:now()},q=reader(r);
   q('sponsor',()=>text(ps.PlayerSponsor));
   const refs=core(i,r,q);
   q('limit',()=>refs.item?refs.item.GetItemCountLimit():null);
   q('equip-input',()=>refs.item?text(pawn.GetItemEquipInputName(refs.item)):null);
   q('waits-for-combat',()=>{
    if(!refs.ability)return null;
    const a=refs.ability.bBlockThrowInputBeforeCombatPhase,b=refs.ability.bSuppressInputsBeforeCombat;
    return {'throw-input':a===undefined?null:a,'other-input':b===undefined?null:b};
   });
   q('tags',()=>{
    refs.asc=refs.avatar.GetSpectreAbilitySystemComponent();
    const all=tagNames(refs.asc.GetOwnedGameplayTags());
    return {total:all.length,matter:all.filter(n=>matters.test(n)).slice(0,20),all:all.slice(0,40)};
   });
   q('heal-effects',()=>{
    const effect=refs.ability&&refs.ability.SelfHealGameplayEffect;
    return effect&&refs.asc?refs.asc.GetGameplayEffectCount(effect,null,false):null;
   });
   q('ability-input',()=>({setter:typeof pc.SetAbilityInputAllowed,allowed:'no reader named in the bundle'}));
   q('round-state',()=>LibScript.GetGameState().GetRoundState());
   q('combat-started',()=>LibScript.GetGameState().HasCombatStarted());
   q('buy-phase',()=>LibScript.GetGameState().IsBuyPhaseActive());
   q('factories',factories);
   return {values:r,refs};
  };
  const watch=(slot,ability)=>{
   if(!ability)return;
   // The script pays through the state: OwnerAbility.K2_CommitAbility() (76305-76306, 76335-76336), so the
   // counter sits on that function of the ability object; ability-check.js counted commitAbility, which lives on
   // the state and was "not a function" on every ability (logs/feel-ver60-abilities-as-is.json).
   for(const [name,key] of [['K2_CommitAbility','commit'],['K2_CanActivateAbility','can-activate'],['K2_ActivateAbility','activate']]){
    try{
     const original=ability[name];
     if(typeof original!=='function'){slot.calls[key]='not a function';continue;}
     const own=Object.prototype.hasOwnProperty.call(ability,name);
     slot.calls[key]=0;
     const wrapper=function(){slot.calls[key]++;return original.apply(this,arguments);};
     Object.defineProperty(ability,name,{value:wrapper,writable:true,configurable:true,enumerable:false});
     watched.push({target:ability,name,wrapper,own,original});
    }catch(e){slot.calls[key]='cannot count: '+String(e).slice(0,70);}
   }
  };
  // What the ability is set up with, read once before the slot key: whether native code would take a charge
  // (22059-22065), the projectile class it throws (20112) and that class's default object (the way 11055 and
  // mod/restore-local-grenades.js 22 reach a default object), the placed and placement-target classes (15062-15066).
  const setup=ability=>{
   if(!ability)return null;
   const r={},q=reader(r);
   q('consumes',()=>typeof ability.ShouldItemConsumeAmmoOnActivate==='function'?ability.ShouldItemConsumeAmmoOnActivate():'not a function');
   let cls=null;
   q('projectile-class',()=>{cls=ability.ProjectileClassToUse||null;return cls?className(cls):null;});
   if(cls)q('projectile-defaults',()=>{
    const d=cls.GetDefaultObject();
    if(!d)return null;
    const o={},dq=reader(o);
    dq('effect',()=>className(d.ExplosionActorClass)||'none');
    dq('without-rotation',()=>d.bSpawnExplosionActorWithoutRotation);
    dq('mesh-rotation',()=>d.bSpawnExplosionActorWithMeshRotation);
    dq('fuse',()=>d.FuzeTimer);
    return o;
   });
   q('placed',()=>{const c=ability.PlacedActor;return c?className(c):null;});
   q('placement-target',()=>{const c=ability.PlacementTargetActor;return c?className(c):null;});
   return r;
  };
  const point=v=>{if(!v)return null;const p=JSON.parse(JSON.stringify(v));return {x:Math.round(p.X),y:Math.round(p.Y),z:Math.round(p.Z)};};
  // The two listeners on one projectile. Each event is written into the projectile's record.
  const bind=(actor,record)=>{
   const b={actor,record,eh:undefined,dh:undefined,gone:false,count:0,added:{}};
   b.exploded=hit=>{
    try{
     record['explode-events']=(record['explode-events']||0)+1;
     if(record['exploded-at']===undefined)record['exploded-at']=now();
     // The event's own time: exploded-at stays the first sign of any kind (a flag read can come first).
     if(record['event-at']===undefined)record['event-at']=now();
     record.exploded=true;record['exploded-by']='event';
     try{record.where=point(hit&&hit.Location);}catch(e){record.where='unreadable';}
     try{record['hit-actor']=text(hit&&hit.Actor);}catch(e){record['hit-actor']='unreadable';}
     try{record['flag-at-event']=actor.bExploded;}catch(e){}
    }catch(e){fail('explode event',e);}
   };
   b.destroyed=()=>{try{b.gone=true;record['destroyed-at']=now();}catch(e){}};
   try{b.eh=actor.OnProjectileExploded.Add(b.exploded);b.added.OnProjectileExploded=true;b.count++;t.listeners.added++;}catch(e){record['explode-listener']='not added: '+String(e).slice(0,70);}
   try{b.dh=actor.OnDestroyed.Add(b.destroyed);b.added.OnDestroyed=true;b.count++;t.listeners.added++;}catch(e){record['destroy-listener']='not added: '+String(e).slice(0,70);}
   bindings.push(b);
  };
  // How far the actor's location is from its movement component's own position (23582 draws a mesh at the
  // latter), the largest seen; a projectile drawn at a garbage position shows up as a large distance. The first
  // failure is kept and the read is not tried again for that projectile.
  const drift=(actor,record)=>{
   if(record['drift-error']!==undefined)return;
   try{
    const a=actor.K2_GetActorLocation(),m=actor.ProjectileMovementComp.GetMovementStateLocation();
    const d=Math.round(Math.hypot(m.X-a.X,m.Y-a.Y,m.Z-a.Z));
    if(!Number.isFinite(d))throw Error('not a number');
    record['drift-reads']=(record['drift-reads']||0)+1;
    if(record['drift-max']===undefined||d>record['drift-max']){record['drift-max']=d;record['drift-at']=now();}
   }catch(e){record['drift-error']=String(e).slice(0,70);}
  };
  // New actors of the three kinds since the slot began; the projectiles get their listeners.
  const look=(slot,state)=>{
   for(const kind of Object.keys(kinds)){
    if(!kinds[kind])continue;
    let actors;
    try{actors=list(kinds[kind]);}catch(e){if(!state.listFailed[kind]){state.listFailed[kind]=true;fail('list '+kind,e);}continue;}
    for(const actor of actors){
     if(state.known[kind].has(actor))continue;
     let record=state.found.get(actor);
     if(!record){
      if(slot[kind].length>=MAX_PROJECTILES){slot[kind+'-dropped']=(slot[kind+'-dropped']||0)+1;state.known[kind].add(actor);continue;}
      record={at:now(),name:text(actor)};
      if(kind==='projectiles'){
       try{record.role=actor.Role;}catch(e){record.role='unreadable';}
       try{record.effect=className(actor.ExplosionActorClass)||'none';}catch(e){record.effect='unreadable';}
       try{record['without-rotation']=actor.bSpawnExplosionActorWithoutRotation;}catch(e){record['without-rotation']='unreadable';}
       try{record['mesh-rotation']=actor.bSpawnExplosionActorWithMeshRotation;}catch(e){record['mesh-rotation']='unreadable';}
       try{record.owner=text(actor.GetOwner());}catch(e){record.owner='unreadable';}
       try{const f=actor.FuzeTimer;record.fuse=f===undefined?null:f;}catch(e){record.fuse='unreadable';}
       try{record.life=actor.GetLifeSpan();}catch(e){record.life='unreadable';}
       record['factory-class']=handledByFactory.test(String(record.name));
       record.chain=chain(actor);
       try{const f=actor.bExploded;record['flag-first-read']=f;if(f){record.exploded=true;record['exploded-at']=now();record['exploded-by']='already when first seen';}}catch(e){}
       bind(actor,record);
      }
      state.found.set(actor,record);slot[kind].push(record);
     }
     // The barrier: what it would need to make its sections, and whether any registered
     // (bundle 24087-24088 WallSectionClass and SectionSpawnersRoot, 24129 RegisteredShieldParts).
     // Read at every look and kept as last read, because sections may come a moment after the barrier.
     if(kind==='shields'){
      try{record['section-class']=className(actor.WallSectionClass)||'none';}catch(e){record['section-class']='unreadable';}
      try{const root=actor.SectionSpawnersRoot;record['spawner-count']=root&&typeof root.GetNumChildrenComponents==='function'?root.GetNumChildrenComponents():(root?'no counter':'no root');}catch(e){record['spawner-count']='unreadable';}
      try{const parts=actor.RegisteredShieldParts;record['parts-registered']=parts?parts.length:'none';}catch(e){record['parts-registered']='unreadable';}
      try{record['life-left']=actor.GetLifeSpan();}catch(e){record['life-left']='unreadable';}
     }
     if(kind==='projectiles'){
      try{const f=actor.bExploded;record['flag-last-read']=f;if(f&&!record.exploded){record.exploded=true;record['exploded-at']=now();record['exploded-by']='flag';}}catch(e){}
      drift(actor,record);
     }
    }
   }
  };
  // Tag names of one body as changes against the previous look.
  const tagsOf=avatar=>tagNames(avatar.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags());
  const tagStep=(slot,state,side,read)=>{
   let names;
   try{names=read();}catch(e){if(!state.tagFailed[side]){state.tagFailed[side]=true;fail(side+' tags',e);}return;}
   const before=state.tags[side];state.tags[side]=names;
   if(before===null){slot['tags-at-start'][side]=names.slice(0,40);return;}
   const added=names.filter(n=>!before.includes(n)),removed=before.filter(n=>!names.includes(n));
   if(!added.length&&!removed.length)return;
   if(slot['tag-changes'].length>=MAX_TAG_CHANGES){slot['tag-changes-dropped']++;return;}
   slot['tag-changes'].push({at:now(),side,added:added.slice(0,12),removed:removed.slice(0,12)});
  };
  // The 100 ms look: projectiles, the item's count, the tags.
  const scan=(slot,state)=>{
   look(slot,state);
   if(state.item){
    try{const c=state.item.GetItemCount();if(c!==state.count){state.count=c;if(slot['count-changes'].length<MAX_COUNT_CHANGES)slot['count-changes'].push([now(),c]);}}catch(e){}
   }
   tagStep(slot,state,'self',()=>tagsOf(pawn.AvatarState));
   if(dummy)tagStep(slot,state,'dummy',()=>tagsOf(dummy.AvatarState));
  };
  // Every actor that appeared since the slot began, by class.
  const census=(slot,state)=>{
   let fresh=0;
   for(const a of list(AActor)){
    if(everything.has(a))continue;
    everything.add(a);fresh++;
    const cls=objectClass(a)||'?';
    if(slot['new-classes'][cls]!==undefined)slot['new-classes'][cls]++;
    else if(Object.keys(slot['new-classes']).length<MAX_CLASSES)slot['new-classes'][cls]=1;
    else slot['new-classes-dropped']++;
    if(state.found.has(a)||slot.others.length>=30)continue;
    const name=text(a);
    if(looks.test(String(name)))slot.others.push(name);
   }
   slot['new-actors']+=fresh;
  };
  const sample=(slot,state,i)=>{
   const r={at:now()},q=reader(r);
   const refs=core(i,r,q);
   delete r.avatar;delete r.item;delete r.ability;
   // Every machine in the ability's own list (77263: StateMachineAbility activates each), not only the one
   // found by name: running and state name, at most four.
   q('machines',()=>{
    const list=refs.ability?refs.ability.StateMachines:null;
    if(list===undefined||list===null)return null;
    const all=Array.from(list);
    return {total:all.length,each:all.slice(0,4).map(m=>{
     const x={running:null,name:null};
     try{x.running=m.IsActive();}catch(e){x.running='unreadable';}
     try{x.name=text(m.GetCurrentStateName());}catch(e){x.name='unreadable';}
     return x;
    })};
   });
   look(slot,state);
   try{census(slot,state);}catch(e){if(!state.censusFailed){state.censusFailed=true;fail('slot '+i+' actor census',e);}}
   r.projectiles=slot.projectiles.length;
   r.exploded=slot.projectiles.filter(p=>p.exploded===true).length;
   r.overlaps=slot.overlaps.length;r.shields=slot.shields.length;
   slot.samples.push(r);
  };

  try{
   listenerFn=(tag,payload)=>{
    try{
     if(t.events.length>=60){t['events-dropped']=(t['events-dropped']||0)+1;return;}
     let name=null;try{name=tagNames(tag)[0]||null;}catch(e){}
     t.events.push({at:now(),slot:current?current.index:-1,tag:name||text(tag),from:text(payload&&payload.Instigator),to:text(payload&&payload.Target)});
    }catch(e){fail('event',e);}
   };
   listener=ps.EventReceived.Add(listenerFn);
  }catch(e){listener=null;fail('event listener',e);}
  try{
   const a=pawn.K2_GetActorLocation();
   t.stand={dummy:text(dummy),distance:null,'yaw-off':null,body:text(pawn)};
   if(dummy){
    const b=dummy.K2_GetActorLocation();
    t.stand.distance=Math.round(Math.hypot(b.X-a.X,b.Y-a.Y));
    try{
     // pc.GetControlRotation() threw on this controller in the last run (logs/feel-ver60-abilities-as-is.json:
     // "function is not defined on type"); the body's own rotation is the fallback (pawn.K2_GetActorRotation(),
     // 942, 1650), and which one was used is named in "yaw-from".
     let rotation=null;
     try{rotation=pc.GetControlRotation();t.stand['yaw-from']='controller';}catch(e){rotation=pawn.K2_GetActorRotation();t.stand['yaw-from']='body';}
     const yaw=rotation.Yaw,to=Math.atan2(b.Y-a.Y,b.X-a.X)*180/Math.PI;
     t.stand['yaw-off']=Math.round(((yaw-to)%360+540)%360-180);
    }catch(e){t.stand['yaw-off']='unreadable: '+String(e).slice(0,60);}
   }
  }catch(e){fail('stand',e);}
  // Once per kit: the network role of the four owners (it decides whether the engine's own ability calls are
  // sent as server calls; restore-local-sponsors.js reads and sets Role on the controller and bodies), and how
  // many avatar states the player state has (7746, 7762).
  t.roles={pawn:null,avatar:null,'player-state':null,controller:null,'avatar-states':null};
  for(const [key,get] of [['pawn',()=>pawn],['avatar',()=>pawn.AvatarState],['player-state',()=>ps],['controller',()=>pc]]){
   try{const o=get();t.roles[key]=o?o.Role:'none';if(t.roles[key]===undefined)t.roles[key]=null;}catch(e){t.roles[key]='unreadable: '+String(e).slice(0,60);}
   // The same through the getter the script itself uses (this.GetLocalRole() === 3, 23560, 46606).
   try{const o=get();t.roles[key+'-local']=o&&typeof o.GetLocalRole==='function'?o.GetLocalRole():null;}catch(e){t.roles[key+'-local']='unreadable: '+String(e).slice(0,60);}
  }
  try{t.roles['avatar-states']=Array.from(ps.GetAvatarStates()).length;}catch(e){t.roles['avatar-states']='unreadable: '+String(e).slice(0,60);}

  if(global.soundCapture)try{global.soundCapture.mark('kit walk '+String(ps.PlayerSponsor).replace(/^\[/,'').split(' ')[0]);}catch(e){}
  plan.forEach((entry,i)=>{
   const base=200+i*SLOT_MS,action=entry[0];
   const slot={index:i,action,heal:false,steps:[],before:null,selected:null,samples:[],end:null,projectiles:[],overlaps:[],shields:[],others:[],calls:{},setup:null,'left-at':null,
    what:null,charges:{before:null,'after-key':null,'after-taps':null,end:null,'stack-cost':null},'count-changes':[],
    'tags-at-start':{},'tag-changes':[],'tag-changes-dropped':0,'new-classes':{},'new-classes-dropped':0,'new-actors':0};
   const state={known:{projectiles:new Set(),overlaps:new Set(),shields:new Set()},found:new Map(),listFailed:{},tagFailed:{},tags:{self:null,dummy:null},item:null,count:undefined,scanId:null,sampleId:null,censusFailed:false};
   t.slots.push(slot);
   // Each step is also a marker in the sound recording, when one is open (mod/probe/sound-capture.js).
   const did=what=>{slot.steps.push([now(),what]);if(global.soundCapture)try{global.soundCapture.mark('kit slot '+i+' '+what);}catch(e){}};
   later(base,'slot '+i+' first read',()=>{
    current=slot;
    const s=snap(i);slot.before=s.values;did('read');
    slot.charges.before=s.values.count;
    slot.heal=/Heal/.test(String(s.values.item)+' '+String(s.values.ability));
    const ability=s.refs.ability,item=s.refs.item;
    slot.what={'item-class':objectClass(item),'ability-class':objectClass(ability),'item-chain':item?chain(item):null,'ability-chain':ability?chain(ability):null};
    try{const c=ability?ability.ItemStackCost:undefined;slot.charges['stack-cost']=c===undefined?null:c;}catch(e){slot.charges['stack-cost']='unreadable: '+String(e).slice(0,60);}
    try{slot.setup=setup(ability);}catch(e){slot.setup='unreadable: '+String(e).slice(0,80);}
    watch(slot,ability);
    state.item=item;try{state.count=item?item.GetItemCount():undefined;}catch(e){}
    for(const kind of Object.keys(kinds))if(kinds[kind])try{for(const a of list(kinds[kind]))state.known[kind].add(a);}catch(e){fail('slot '+i+' known '+kind,e);}
    try{for(const a of list(AActor))everything.add(a);}catch(e){fail('slot '+i+' actor list',e);}
    // The first look sets the tag baselines.
    try{scan(slot,state);}catch(e){fail('slot '+i+' first look',e);}
    t.timers++;
    state.scanId=repeat(SCAN_MS,'slot '+i+' look',Math.floor((6700-0)/SCAN_MS)+1,()=>scan(slot,state));
   });
   // Four pictures per slot, when mod/probe/screen-shot.js is following: the item in hand, half a second after the
   // left button, about two seconds after it, and late in the slot.
   // Scheduled only then, so that a walk without pictures has the timers it always had.
   if(global.screenShots&&global.screenShots.follow)for(const [wait,what] of [[1000,'in hand'],[1900,'after left'],[3300,'two seconds on'],[5400,'late']])later(base+wait,'slot '+i+' picture',()=>{try{global.screenShots.take('kit slot '+i+' '+what);}catch(e){}});
   later(base+150,'slot '+i+' press',()=>{if(press(action))did('slot key pressed');});
   later(base+300,'slot '+i+' release',()=>{if(release(action))did('slot key released');});
   later(base+1100,'slot '+i+' second read',()=>{slot.selected=snap(i).values;did('read');slot.charges['after-key']=slot.selected.count;});
   later(base+1250,'slot '+i+' left press',()=>{if(pressAll(LEFT)){slot['left-at']=now();did('left pressed');}});
   later(base+1400,'slot '+i+' left release',()=>{if(releaseEach(LEFT,'slot '+i+' left release'))did('left released');});
   later(base+1500,'slot '+i+' sampling',()=>{
    t.timers++;
    state.sampleId=repeat(SAMPLE_MS,'slot '+i+' sample',SAMPLES,()=>sample(slot,state,i));
   });
   // The heal's second way in (heal oneself) is the right button: one second after the left.
   later(base+2250,'slot '+i+' right press',()=>{if(slot.heal&&pressAll(RIGHT))did('right pressed');});
   later(base+2400,'slot '+i+' right release',()=>{if(releaseEach(RIGHT,'slot '+i+' right release'))did('right released');});
   later(base+3900,'slot '+i+' count after the taps',()=>{
    const r={},q=reader(r);core(i,r,q);slot.charges['after-taps']=r.count;
   });
   later(base+6700,'slot '+i+' last read',()=>{
    endRepeat(state.sampleId);endRepeat(state.scanId);state.sampleId=state.scanId=null;
    try{scan(slot,state);}catch(e){fail('slot '+i+' last look',e);}
    try{slot.end=snap(i).values;did('read');slot.charges.end=slot.end.count;}catch(e){fail('slot '+i+' end',e);}
    try{census(slot,state);}catch(e){fail('slot '+i+' actor list',e);}
    releaseAll();unwatch();
    try{unbind();}catch(e){fail('slot '+i+' projectile listener removal',e);}
    current=null;
    // Nothing more is pressed while an input of this slot is still down.
    if(held.length)stop('an input could not be released');
   });
  });
  later(200+plan.length*SLOT_MS,'finish',()=>stop('finished'));
  return JSON.stringify({scheduled:true,slots:plan.length,timers:t.timers+2*plan.length,'expected-ms':200+plan.length*SLOT_MS,stand:t.stand,roles:t.roles});
 }catch(e){
  // Nothing stays pressed, counted or listened to when the start itself fails.
  if(abort)try{abort('could not start');}catch(x){}
  return JSON.stringify({scheduled:false,error:String(e).slice(0,200)});
 }
})();
