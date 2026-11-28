// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch (it presses the equipment keys, Fire and AltFire).
// For each of the three equipment slots it shows where the ability stops:
//   read the state -> press and release the slot action -> read again 800 ms
//   later -> press and release Fire (for the heal also AltFire one second
//   later) -> sample every 500 ms for 5 s -> read the state once more.
// It expects the possessed body about 4 m from the range dummy and facing it
// (the 'gate' stage leaves it there); it does not move or turn anything, it
// only records the distance and how far the view is off the dummy.
// It changes nothing in the game. The only things it adds are: a listener on the
// local player state's event delegate, and call counters around three functions
// of each slot's ability object (the original is always called with the same
// this and arguments and its result returned). Both are taken away at the end.
// Progress is kept in global.probeAbility = {done, slots:[...], events, errors}.
// 34 timers (31 single ones and one sampling timer per slot), 21.2 s.
//
// Names used, and where the game's own script uses them (shipping-bundle.js):
//   ps.PlayerSponsor                                   27586
//   avatar.getPrimaryEquipment / getSecondaryEquipment / getTertiaryEquipment
//                                                      8224-8239, 8283
//   item.GetItemCount(), item.GetItemCountLimit()      8785
//   item.GetPrimaryAbilityInstance()                   8238
//   ability.bIsActive                                  81076
//   ability.ThrowSM (thrown abilities)                 20068 (activateStateMachine('Equipping'))
//   ability.StateMachine (the heal)                    13862
//   machine.IsActive()                                 16725
//   machine.GetCurrentStateName()                      24741
//   ability.bBlockThrowInputBeforeCombatPhase          10761, 10813
//   ability.bSuppressInputsBeforeCombat                14839, 14866
//   ability.SelfHealGameplayEffect                     13862
//   asc.GetGameplayEffectCount(effect,null,false)      1179
//   ability.commitAbility()                            405, 17701
//   K2_CanActivateAbility / K2_ActivateAbility         20060 / 20066
//   pawn.GetPrimaryEquippedItem()                      18969
//   pawn.GetItemEquipInputName(item)                   801, 17677
//   avatar.GetSpectreAbilitySystemComponent()          8241
//   asc.GetOwnedGameplayTags()                         used by runtime/test-original-pinnacle-grenade.js
//                                                      (result in logs/pinnacle-flash-v47a.txt)
//   LibScript.GetGameState()                           10930
//   gameState.GetRoundState()                          47072 (3 is the buy phase, 47483)
//   gameState.HasCombatStarted()                       10761
//   gameState.IsBuyPhaseActive()                       47483
//   playerState.EventReceived.Add / Remove             81754 / 81769
//   payload.Instigator, payload.Target                 17272-17279
//   projectile.Role, bExploded, ExplosionActorClass    67806, mod/restore-local-grenades.js
//   AMedicShieldActor                                  24080
//   ASpectreOverlapActor                               60150
//   pc.SetAbilityInputAllowed(flag, reason)            50270 (the only place the bundle touches it)
// Not readable by a name the bundle uses, and therefore not guessed:
//   - whether ability input is currently allowed (only the setter is named);
//   - the number of active effects on the avatar (the bundle only counts one
//     effect class at a time). For the heal the probe counts the heal's own
//     effect; otherwise it lists the owned tags, which is where an effect shows.
// What the call counters can and cannot say: commitAbility is called by the
// game's script through the ability object, so a count of 0 means the script
// did not reach it. The two K2 functions are called by native code; whether a
// counter placed on the object sees those calls is not known, so 0 there proves
// nothing. bIsActive and the state name are the evidence for activation.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 let abort=null;
 try{
  const pc=LocalRangeController,ps=pc.PlayerState,pawn=pc.K2_GetPawn();
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(global.probeAbility&&!global.probeAbility.done)throw Error('An ability check is already running');
  if(!ps||!pawn)throw Error('No local player state or possessed body');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('Original engine input test methods unavailable');
  const SLOT_MS=7000,SAMPLE_MS=500,SAMPLES=10;
  const plan=[['PrimaryEquipment',a=>a.getPrimaryEquipment()],['SecondaryEquipment',a=>a.getSecondaryEquipment()],['TertiaryEquipment',a=>a.getTertiaryEquipment()]];
  const started=Date.now(),now=()=>Date.now()-started;
  const t=global.probeAbility={done:false,why:'',slots:[],events:[],errors:[],held:[],timers:0,stand:null};
  const text=v=>{try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}};
  const fail=(label,e)=>{if(t.errors.length<40)t.errors.push(now()+' '+label+': '+String(e).slice(0,140));};
  const timers=[],watched=[],held=[];
  let interval=null,listener=null,current=null;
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
  // A class prints as "function BP_Name_C() { [native code] }".
  const className=c=>{if(!c)return null;const m=/function\s+([A-Za-z0-9_]+)/.exec(String(c));return m?m[1]:String(c).slice(0,70);};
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
   held.push(action);
   try{input(pc,action,0);}catch(e){fail('press '+action,e);stop('an input could not be pressed');}
  };
  const release=action=>{const i=held.indexOf(action);if(i<0)return false;input(pc,action,1);held.splice(i,1);return true;};
  const releaseAll=()=>{for(const action of held.slice())try{release(action);}catch(e){fail('release '+action,e);}};
  const unwatch=()=>{
   for(const w of watched.splice(0))try{
    if(w.target[w.name]===w.wrapper){if(w.own)w.target[w.name]=w.original;else delete w.target[w.name];}
   }catch(e){fail('counter removal',e);}
  };
  const stop=why=>{
   if(t.done)return;
   if(interval!==null){try{clearInterval(interval);}catch(e){}interval=null;}
   for(const id of timers)try{clearTimeout(id);}catch(e){}
   releaseAll();unwatch();
   try{if(listener!==null)ps.EventReceived.Remove(listener);}catch(e){fail('event listener removal',e);}
   listener=null;current=null;
   t.held=held.slice();t.why=why;t.ms=now();t.done=true;
  };
  abort=stop;
  const later=(ms,label,fn)=>{
   t.timers++;
   timers.push(setTimeout(()=>{
    if(t.done)return;
    try{
     if(pc.K2_GetPawn()!==pawn){fail(label,'the possessed body changed');stop('the possessed body changed');return;}
     fn();
    }catch(e){fail(label,e);}
   },ms));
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
    for(const name of ['ThrowSM','StateMachine']){
     const machine=refs.ability[name];
     if(machine&&typeof machine.GetCurrentStateName==='function')return {running:typeof machine.IsActive==='function'?machine.IsActive():null,name:text(machine.GetCurrentStateName())};
    }
    return 'no state machine under the two names the script uses';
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
   r['explosion-candidate']=g&&typeof g.report==='function'?g.report():null;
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
   for(const [name,key] of [['commitAbility','commit'],['K2_CanActivateAbility','can-activate'],['K2_ActivateAbility','activate']]){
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
  // New actors of the three kinds since the slot began.
  const look=(slot,state)=>{
   for(const kind of Object.keys(kinds)){
    if(!kinds[kind])continue;
    let actors;
    try{actors=list(kinds[kind]);}catch(e){if(!state.listFailed[kind]){state.listFailed[kind]=true;fail('list '+kind,e);}continue;}
    for(const actor of actors){
     if(state.known[kind].has(actor))continue;
     let record=state.found.get(actor);
     if(!record){
      if(slot[kind].length>=12)continue;
      record={at:now(),name:text(actor)};
      if(kind==='projectiles'){
       try{record.role=actor.Role;}catch(e){record.role='unreadable';}
       try{record.effect=className(actor.ExplosionActorClass)||'none';}catch(e){record.effect='unreadable';}
       try{record.owner=text(actor.GetOwner());}catch(e){record.owner='unreadable';}
       record['factory-class']=handledByFactory.test(String(record.name));
      }
      state.found.set(actor,record);slot[kind].push(record);
     }
     if(kind==='projectiles')try{const exploded=actor.bExploded;if(exploded&&!record.exploded)record['exploded-at']=now();record.exploded=exploded;}catch(e){}
    }
   }
  };
  const sample=(slot,state,i)=>{
   const r={at:now()},q=reader(r);
   core(i,r,q);
   delete r.avatar;delete r.item;delete r.ability;
   look(slot,state);
   r.projectiles=slot.projectiles.length;
   r.exploded=slot.projectiles.filter(p=>p.exploded===true).length;
   r.overlaps=slot.overlaps.length;r.shields=slot.shields.length;
   slot.samples.push(r);
  };

  try{
   listener=ps.EventReceived.Add((tag,payload)=>{
    try{
     if(t.events.length>=60){t['events-dropped']=(t['events-dropped']||0)+1;return;}
     let name=null;try{name=tagNames(tag)[0]||null;}catch(e){}
     t.events.push({at:now(),slot:current?current.index:-1,tag:name||text(tag),from:text(payload&&payload.Instigator),to:text(payload&&payload.Target)});
    }catch(e){fail('event',e);}
   });
  }catch(e){fail('event listener',e);}
  try{
   const a=pawn.K2_GetActorLocation();
   t.stand={dummy:text(dummy),distance:null,'yaw-off':null};
   if(dummy){
    const b=dummy.K2_GetActorLocation();
    t.stand.distance=Math.round(Math.hypot(b.X-a.X,b.Y-a.Y));
    try{
     const yaw=pc.GetControlRotation().Yaw,to=Math.atan2(b.Y-a.Y,b.X-a.X)*180/Math.PI;
     t.stand['yaw-off']=Math.round(((yaw-to)%360+540)%360-180);
    }catch(e){t.stand['yaw-off']='unreadable: '+String(e).slice(0,60);}
   }
  }catch(e){fail('stand',e);}

  plan.forEach((entry,i)=>{
   const base=200+i*SLOT_MS,action=entry[0];
   const slot={index:i,action,heal:false,steps:[],before:null,selected:null,samples:[],end:null,projectiles:[],overlaps:[],shields:[],others:[],calls:{}};
   const state={known:{projectiles:new Set(),overlaps:new Set(),shields:new Set()},found:new Map(),listFailed:{}};
   t.slots.push(slot);
   const did=what=>slot.steps.push([now(),what]);
   later(base,'slot '+i+' first read',()=>{
    current=slot;
    const s=snap(i);slot.before=s.values;did('read');
    slot.heal=/Heal/.test(String(s.values.item)+' '+String(s.values.ability));
    watch(slot,s.refs.ability);
    for(const kind of Object.keys(kinds))if(kinds[kind])for(const a of list(kinds[kind]))state.known[kind].add(a);
   });
   later(base+150,'slot '+i+' press',()=>{press(action);did('slot key pressed');});
   later(base+300,'slot '+i+' release',()=>{if(release(action))did('slot key released');});
   later(base+1100,'slot '+i+' second read',()=>{slot.selected=snap(i).values;did('read');});
   later(base+1250,'slot '+i+' fire',()=>{press('Fire');did('fire pressed');});
   later(base+1400,'slot '+i+' fire release',()=>{if(release('Fire'))did('fire released');});
   later(base+1500,'slot '+i+' sampling',()=>{
    let n=0;
    t.timers++;
    interval=setInterval(()=>{
     if(t.done)return;
     try{
      if(++n>SAMPLES){clearInterval(interval);interval=null;return;}
      sample(slot,state,i);
     }catch(e){fail('slot '+i+' sample',e);}
    },SAMPLE_MS);
   });
   // The heal's second way in (heal oneself) is AltFire: one second after Fire.
   later(base+2250,'slot '+i+' alt fire',()=>{if(slot.heal){press('AltFire');did('alt fire pressed');}});
   later(base+2400,'slot '+i+' alt fire release',()=>{if(release('AltFire'))did('alt fire released');});
   later(base+6700,'slot '+i+' last read',()=>{
    if(interval!==null){clearInterval(interval);interval=null;}
    try{slot.end=snap(i).values;did('read');}catch(e){fail('slot '+i+' end',e);}
    try{look(slot,state);}catch(e){fail('slot '+i+' actors',e);}
    try{
     // Anything else that appeared and is named like part of an ability.
     let fresh=0;
     for(const a of list(AActor)){
      if(everything.has(a))continue;
      everything.add(a);fresh++;
      if(state.found.has(a)||slot.others.length>=30)continue;
      const name=text(a);
      if(looks.test(String(name)))slot.others.push(name);
     }
     slot['new-actors']=fresh;
    }catch(e){fail('slot '+i+' actor list',e);}
    releaseAll();unwatch();
   });
  });
  later(200+plan.length*SLOT_MS,'finish',()=>stop('finished'));
  return JSON.stringify({scheduled:true,slots:plan.length,timers:t.timers+plan.length,'expected-ms':200+plan.length*SLOT_MS,stand:t.stand});
 }catch(e){
  // Nothing stays pressed, counted or listened to when the start itself fails.
  if(abort)try{abort('could not start');}catch(x){}
  return JSON.stringify({scheduled:false,error:String(e).slice(0,200)});
 }
})();
