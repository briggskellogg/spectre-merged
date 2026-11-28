'use strict';
// Offline check of mod/probe/kit-select.js and mod/probe/kit-abilities.js against
// a small stand-in for the game, in the style of tools/test-ability-check.cjs.
// The range setup's own sponsor stand-in, mod/restore-local-sponsors.js, runs
// inside the stand-in unchanged, so the selection is checked through the same
// path it takes in the game. What this proves is the probes' own bookkeeping:
// that a selection is reported complete only when the player state, the loading
// state, the stand-in and both bodies' items agree, that a selection that does
// not complete says what is missing, that the starting sponsor can be put back,
// the order of the presses (both actions of each mouse button), that an
// explosion is recorded from its event even when the projectile is gone before
// the next sample, that tags that come and go are recorded, and that every
// input, listener and counter is taken away at the end and on failure. It says
// nothing about what the game does with any of it.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const selectSource=read('mod/probe/kit-select.js'),abilitySource=read('mod/probe/kit-abilities.js'),standInSource=read('mod/restore-local-sponsors.js');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=0,nextId=1,nextObject=100;
 const timers=new Map(),inputs=[],scheduled={timeouts:0,intervals:0};
 class Delegate{
  constructor(){this.listeners=new Map();this.next=1;this.wrongRemoves=0;}
  Add(f){const h=this.next++;this.listeners.set(h,f);return h;}
  Remove(h){if(!this.listeners.has(h))this.wrongRemoves++;this.listeners.delete(h);}
  fire(...a){for(const f of [...this.listeners.values()])f(...a);}
 }
 class AActor{constructor(name,extra){this.name=name;this.OnDestroyed=new Delegate();Object.assign(this,extra||{});}toString(){return `[${this.name}]`;}}
 class ASpectrePlayerPawn extends AActor{}
 class AAbilityProjectile extends AActor{constructor(name,extra){super(name,extra);this.OnProjectileExploded=new Delegate();}}
 class JS_BaseProjectile extends AAbilityProjectile{}
 class GAP_Guardian_Bee_ToxinGrenade_C extends JS_BaseProjectile{}
 class ASpectreOverlapActor extends AActor{}
 class AMedicShieldActor extends AActor{}
 // A state machine as the ability's list holds it (IsActive, GetCurrentStateName).
 const machine=(name,state)=>({running:false,state,IsActive(){return this.running;},GetCurrentStateName(){return this.state;},name});
 class JS_SpectreAbility{
  constructor(name){this.name=name;this.bIsActive=false;this.commits=0;this.ItemStackCost=1;this.StateMachines=[machine('ThrowSM','None'),machine('Extra','Idle')];this.ThrowSM=this.StateMachines[0];}
  toString(){return `[${this.name} - ${this.constructor.name} <<USpectreAbility>>]`;}
  commitAbility(){this.commits++;return true;}
  K2_CommitAbility(){this.commits++;return true;}
  ShouldItemConsumeAmmoOnActivate(){return false;}
  K2_CanActivateAbility(){return true;}
  K2_ActivateAbility(){}
 }
 class JS_GrenadeAbility extends JS_SpectreAbility{}
 class GA_Item_C extends JS_GrenadeAbility{}
 // Sponsors with their granted item classes ("function BP_X_C() {...}" as the game prints a class).
 const makeClass=n=>vm.runInNewContext('(function '+n+'() { /* [native code] */ })');
 const sponsorDefs=[['Sponsor_Guardian','Bloom Technologies',['BP_Guardian_Bee_Barrier_Equipment_TS_C','BP_Guardian_Bee_Heal_Equipment_TS_C','BP_Guardian_Bee_Toxin_Equipment_C']],
  ['Sponsor_Soldier','Pinnacle International',['BP_Soldier_SplinterGrenade_Equipment_C','BP_Soldier_Stim_Equipment_Offhand_C','BP_Soldier_FlashGrenade_Equipment_C']],
  ['Sponsor_Recon','Umbra Reconnaissance',['BP_Recon_Enhanced_Secondary_Reveal_Equipment_C','BP_Primary_Recon_HeartbeatSensor_Equipment_C','BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C']]];
 const sponsors=sponsorDefs.map(([asset,display,classes])=>({asset,classes:classes.map(makeClass),GrantedItemClassesLoaded:[],SponsorUnlockItem:{DisplayName:{ToString:()=>display}},toString:()=>`[${asset} - <<USpectreSponsorData>>]`}));
 const abilities=[];
 // The throwing ability's projectile class and its default object (GetDefaultObject, as the game's class objects have).
 const projectileClass=vm.runInNewContext('(function GAP_Test_Thrown_C() { /* [native code] */ })');
 projectileClass.GetDefaultObject=()=>({ExplosionActorClass:makeClass('BP_Test_Cloud_C'),bSpawnExplosionActorWithoutRotation:true,bSpawnExplosionActorWithMeshRotation:false,FuzeTimer:1.5});
 const makeItem=cls=>{
  const id=nextObject++,name=cls.name+'_'+id,ability=new GA_Item_C(cls.name.replace(/^BP_/,'GA_')+'_'+id);
  if(/Toxin|Splinter|Flash/.test(cls.name))ability.ProjectileClassToUse=projectileClass;
  if(/Barrier/.test(cls.name)){ability.PlacedActor=makeClass('BP_Test_Barrier_C');ability.PlacementTargetActor=makeClass('BP_Test_Target_C');}
  abilities.push(ability);
  return {name,count:2,toString:()=>`[${name} - <<ASpectreEquipment>>]`,GetItemCount(){return this.count;},GetItemCountLimit:()=>2,GetPrimaryAbilityInstance:()=>ability,ability};
 };
 const asc=tags=>({GetOwnedGameplayTags:()=>({TagContainer:{GameplayTags:tags.map(TagName=>({TagName}))}}),GetGameplayEffectCount:()=>0});
 const makeAvatar=label=>{
  const avatar={label,items:[null,null,null],tags:['Cheat.UnlimitedHealth'],inits:0,
   toString:()=>`[BP_SpectreAvatarState_C_${label}]`,Role:2,
   getPrimaryEquipment(){if(options.readsThrow)throw Error('object is no longer valid');return this.items[0];},getSecondaryEquipment(){return this.items[1];},getTertiaryEquipment(){return this.items[2];},
   GetSpectreAbilitySystemComponent(){return asc(this.tags);},getHealth:()=>100,getArmor:()=>50,
   InitializeAvatarInventoryBySponsor(s){this.inits++;if(options.initThrows)throw Error('inventory refused');this.items=s.classes.map(makeItem);}};
  return avatar;
 };
 const avatars=[makeAvatar('A'),makeAvatar('B')];
 const weapon={toString:()=>'[BP_Pistol_SemiAuto_C_1]'};
 const makePawn=(name,avatar)=>new ASpectrePlayerPawn(name,{AvatarState:avatar,Role:3,
  HasFixedTickAuthority:()=>!options.noTickAuthority,GetPrimaryEquippedItem:()=>weapon,
  GetItemEquipInputName:item=>['PrimaryEquipment','SecondaryEquipment','TertiaryEquipment'][avatar.items.indexOf(item)],K2_GetActorLocation:()=>({X:0,Y:0,Z:0})});
 const pawn=makePawn('BP_Spectre_Pawn_FT_C_1',avatars[0]),pawnB=makePawn('BP_Spectre_Pawn_FT_C_2',avatars[1]);
 const stranger=new ASpectrePlayerPawn('BP_Drone_C_3',{});
 const dummyAvatar={tags:['Cheat.UnlimitedHealth'],getHealth:()=>100,getArmor:()=>50,GetSpectreAbilitySystemComponent(){return asc(this.tags);}};
 const dummy=new ASpectrePlayerPawn('BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>',{AvatarState:dummyAvatar,K2_GetActorLocation:()=>({X:350,Y:0,Z:0})});
 const actors=[pawn,pawnB,dummy];
 // The player state, with the game's own SetSponsor / startSponsorLoad order (80931-80999): loaded
 // sponsors are set at once, others go through PendingSponsor and an asynchronous load of 300 ms.
 const ps={PlayerSponsor:null,PendingSponsor:null,EventReceived:new Delegate(),OnPlayerSponsorChanged:new Delegate(),Role:1,
  getValidAvatarStates:()=>avatars,GetAvatarStates:()=>avatars,
  // With pawnCopies the list holds other script objects for the same two bodies (same printed names).
  getAvatarPawns:()=>options.pawnCopies?[Object.create(pawn),Object.create(pawnB)]:[pawn,pawnB],
  SetSponsor(s){
   if(s===this.PlayerSponsor)return;
   if(!s||s.GrantedItemClassesLoaded.length>0){this.PlayerSponsor=s;this.OnPlayerSponsorChanged.fire();return;}
   this.PendingSponsor=s;this.OnPlayerSponsorChanged.fire();
   if(options.loadNeverEnds)return;
   context.setTimeout(()=>{if(this.PendingSponsor!==s)return;this.PlayerSponsor=s;this.PendingSponsor=null;s.GrantedItemClassesLoaded.length=0;for(const c of s.classes)s.GrantedItemClassesLoaded.push(c);this.OnPlayerSponsorChanged.fire();},300);
  }};
 const startSponsor=sponsors[options.startIndex||0];
 startSponsor.GrantedItemClassesLoaded.push(...startSponsor.classes);
 ps.PlayerSponsor=startSponsor;
 for(const a of avatars)a.items=startSponsor.classes.map(makeItem);
 let body=pawn;
 const absorbed=[];
 const pc={PlayerState:ps,Role:4,GetLocalRole:()=>4,K2_GetPawn:()=>body,GetControlRotation:()=>({Yaw:0}),SetAbilityInputAllowed(){},ServerSetPlayerManufacture(s){absorbed.push(s);},toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const gameState={AbilitySponsors:sponsors,GetRoundState:()=>3,HasCombatStarted:()=>false,IsBuyPhaseActive:()=>true};
 const gameMode={bUseSponsors:true,RandomSelectionAbilitySponsors:[sponsors[0],sponsors[1]],toString:()=>'[BP_ShootingRangeGameMode_C_1]'};
 const context={GWorld:{},LocalRangeController:pc,
  Date:{now:()=>clock},
  setTimeout:(f,ms)=>{const id=nextId++;scheduled.timeouts++;timers.set(id,{f,due:clock+ms,every:0});return id;},
  clearTimeout:id=>{timers.delete(id);},
  setInterval:(f,ms)=>{const id=nextId++;scheduled.intervals++;timers.set(id,{f,due:clock+ms,every:ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':(controller,action,value)=>{
   assert.equal(controller,pc);
   if(options.inputThrows&&options.inputThrows(action,value,clock))throw Error('input refused');
   inputs.push([clock,action,value]);
   if(options.onInput)options.onInput(action,value,api);
  }},
  LibJavascript:{GetNetMode:()=>options.netMode||0,GetName:o=>{if(o&&o.asset)return o.asset;if(o&&o.name!==undefined&&typeof o!=='function')return String(o.name);throw Error('not an object');}},
  LibGameplay:{GetAllActorsOfClass:(world,cls)=>{if(options.readsThrow)throw Error('actor list unavailable');return {OutActors:actors.filter(a=>a instanceof cls)};},GetGameState:()=>gameState},
  LibScript:{GetGameState:()=>gameState,GetGameMode:()=>gameMode},
  UJavascriptLibrary:{IsPendingKill:o=>!!o.pendingKill},
  AActor,ASpectrePlayerPawn,AAbilityProjectile,ASpectreOverlapActor,AMedicShieldActor};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const api={context,inputs,actors,abilities,avatars,sponsors,ps,pc,pawn,pawnB,dummy,dummyAvatar,scheduled,timers,absorbed,gameMode,
  AActor,AAbilityProjectile,GAP_Guardian_Bee_ToxinGrenade_C,ASpectreOverlapActor,AMedicShieldActor,options,
  swapBody:to=>{body=to||stranger;},
  now:()=>clock,
  installStandIn:()=>JSON.parse(vm.runInContext(standInSource,context)),
  select:config=>{const text=vm.runInContext((config?'global.kitSelectConfig='+JSON.stringify(config)+';\n':'')+selectSource,context);return text==='Aux'?text:JSON.parse(text);},
  report:()=>plain(context.kitSelect.report()),
  start:()=>{const text=vm.runInContext(abilitySource,context);return text==='Aux'?text:JSON.parse(text);},
  elapse:ms=>{
   const end=clock+ms;
   for(;;){
    let pick=null;
    for(const [id,timer] of timers)if(timer.due<=end&&(!pick||timer.due<pick.timer.due||(timer.due===pick.timer.due&&id<pick.id)))pick={id,timer};
    if(!pick)break;
    clock=Math.max(clock,pick.timer.due);
    if(pick.timer.every)pick.timer.due+=pick.timer.every;else timers.delete(pick.id);
    pick.timer.f();
   }
   clock=end;
  },
  state:()=>context.probeKit};
 return api;
}
const heldAtEnd=inputs=>{const down=new Map();for(const [,action,value] of inputs)down.set(action,(down.get(action)||0)+(value===0?1:-1));return [...down].filter(([,n])=>n!==0).map(([a])=>a);};
const codes=s=>[...s].map(c=>c.charCodeAt(0));

// ---------------------------------------------------------------- kit-select
test('selection: the first call records the session once; a selection completes through the stand-in; the start is put back',()=>{
 const f=fixture();
 assert.equal(f.installStandIn().installed,true);
 const listed=f.select({list:true});
 assert.deepEqual(listed.first.sponsors.map(s=>s.asset),['Sponsor_Guardian','Sponsor_Soldier','Sponsor_Recon']);
 assert.equal(listed.first.sponsors[1].display,'Pinnacle International');
 assert.deepEqual(listed.first.random,['Sponsor_Guardian','Sponsor_Soldier']);
 assert.equal(listed.first.start,'Sponsor_Guardian');assert.equal(listed.first['start-index'],0);
 assert.equal(listed.first['uses-sponsors'],true);
 assert.equal(listed.complete,false);assert.deepEqual(listed.missing,['nothing requested']);
 const firstAt=listed.first.at;
 f.elapse(1000);
 const asked=f.select({index:2});
 assert.equal(asked.requested,'Sponsor_Recon');assert.match(asked.call,/^made/);
 assert.equal(asked.complete,false,'not complete while loading');
 assert.ok(asked.missing.includes('a sponsor is still loading'));
 assert.equal(asked.first.at,firstAt,'the first record is kept');
 f.elapse(400);
 let r=f.report();
 assert.equal(r.complete,true,JSON.stringify(r.missing));
 assert.equal(r['is-player-sponsor'],true);assert.equal(r['pending-cleared'],true);assert.equal(r['initialized-is-it'],true);
 assert.equal(r['classes-match'],true);
 assert.equal(r.bodies.length,2);
 assert.deepEqual(r.bodies[1].items.map(i=>i['item-class']),['BP_Recon_Enhanced_Secondary_Reveal_Equipment_C','BP_Primary_Recon_HeartbeatSensor_Equipment_C','BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C']);
 assert.deepEqual(r.bodies[0].items.map(i=>i.count),[2,2,2]);
 assert.deepEqual(r['stand-in-errors'],[]);
 assert.equal(f.absorbed.length,0,'the call went to the stand-in, not to the engine');
 // By name fragment, given as character codes.
 const bySoldier=f.select({match:codes('soldier')});
 assert.equal(bySoldier.requested,'Sponsor_Soldier');
 f.elapse(400);
 assert.equal(f.report().complete,true);
 // Back to the start: it is already loaded, so it is set at once.
 const back=f.select({restore:true});
 assert.equal(back.requested,'Sponsor_Guardian');assert.equal(back.complete,true);
 assert.equal(f.ps.PlayerSponsor,f.sponsors[0]);
 // Asking for the sponsor already in place makes no call, as the screen makes none.
 const same=f.select({index:0});
 assert.equal(same.call,'already the sponsor; no call made');assert.equal(same.complete,true);
 assert.equal(f.report().first.at,firstAt);
});
test('selection: one that does not complete says what is missing; without the stand-in no call is made',()=>{
 let f=fixture({noTickAuthority:true});
 f.installStandIn();
 f.select({index:1});f.elapse(15000);
 let r=f.report();
 assert.equal(r.complete,false);
 assert.deepEqual(r.missing,['the stand-in has not initialized it']);
 assert.equal(r['is-player-sponsor'],true);
 assert.equal(r['classes-match'],false,'the bodies still carry the old kit');
 f=fixture({loadNeverEnds:true});f.installStandIn();
 f.select({index:2});f.elapse(15000);
 r=f.report();
 assert.deepEqual(r.missing,['the player state does not name it yet','a sponsor is still loading','the stand-in has not initialized it']);
 f=fixture({initThrows:true});f.installStandIn();
 f.select({index:1});f.elapse(1000);
 r=f.report();
 assert.equal(r.complete,false);assert.match(r['stand-in-errors'][0],/inventory refused/);
 f=fixture();
 const refused=f.select({index:1});
 assert.equal(refused.complete,false);assert.match(refused.error,/stand-in .* is not installed/);
 assert.equal(f.absorbed.length,0);assert.equal(f.ps.PlayerSponsor,f.sponsors[0]);
 f.installStandIn();
 assert.match(f.select({index:7}).error,/No sponsor for index 7/);
 assert.match(f.select({match:codes('nothing')}).error,/No sponsor for match nothing/);
 assert.match(f.select({}).error,/No choice given/);
 assert.equal(fixture({noWorld:true}).select({list:true}),'Aux');
 assert.match(fixture({netMode:3}).select({list:true}).error,/Original standalone range required/);
});

// ---------------------------------------------------------------- kit-abilities
const sel=f=>{f.installStandIn();f.select({list:true});};
test('kit abilities: both actions of each mouse button, in order per slot, with the timing of the old probe',()=>{
 const f=fixture();sel(f);
 const begun=f.start();
 assert.equal(begun.scheduled,true);assert.equal(begun.slots,3);
 assert.equal(f.inputs.length,0);
 f.elapse(40000);
 const state=f.state();
 assert.equal(state.done,true);assert.equal(state.why,'finished');
 assert.equal(state.ms,21200);
 assert.equal(begun.timers,f.scheduled.timeouts+f.scheduled.intervals,'the probe announces the number of timers it uses: '+begun.timers);
 assert.equal(begun.timers,40);
 assert.equal(f.timers.size,0,'no timer is left behind');
 assert.deepEqual(f.inputs.map(([,a,v])=>[a,v]),[
  ['PrimaryEquipment',0],['PrimaryEquipment',1],['Fire',0],['AbilityConfirm',0],['Fire',1],['AbilityConfirm',1],
  ['SecondaryEquipment',0],['SecondaryEquipment',1],['Fire',0],['AbilityConfirm',0],['Fire',1],['AbilityConfirm',1],['AltFire',0],['AbilityCancel',0],['AltFire',1],['AbilityCancel',1],
  ['TertiaryEquipment',0],['TertiaryEquipment',1],['Fire',0],['AbilityConfirm',0],['Fire',1],['AbilityConfirm',1]]);
 assert.deepEqual(heldAtEnd(f.inputs),[]);assert.deepEqual(plain(state.held),[]);
 const slots=plain(state.slots);
 assert.deepEqual(slots.map(s=>s.heal),[false,true,false]);
 assert.deepEqual(slots[1].steps.map(s=>s[1]),['read','slot key pressed','slot key released','read','left pressed','left released','right pressed','right released','read']);
 for(const slot of slots){assert.equal(slot.samples.length,10);assert.ok(slot.end.at>slot.samples[9].at);}
 assert.equal(state.errors.length,0,JSON.stringify(state.errors));
});
test('kit abilities: what the ability is, charges, counts, new actor classes',()=>{
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&api.now()<7200){
   const item=api.avatars[0].items[0];item.count=1;
   for(let i=0;i<3;i++)api.actors.push(new api.AActor('BP_Barrier_Segment_C_'+(500+i)));
   api.actors.push(new api.AMedicShieldActor('BP_MedicShield_C_9'));
  }
 }});
 sel(f);f.start();f.elapse(40000);
 const slot=plain(f.state().slots[0]);
 assert.equal(slot.what['item-class'],'BP_Guardian_Bee_Barrier_Equipment_TS_C');
 assert.match(slot.what['ability-class'],/^GA_Guardian_Bee_Barrier_Equipment_TS_C$/);
 assert.deepEqual(slot.what['ability-chain'].slice(0,3),['GA_Item_C','JS_GrenadeAbility','JS_SpectreAbility']);
 assert.deepEqual(slot.charges,{before:2,'after-key':2,'after-taps':1,end:1,'stack-cost':1});
 assert.equal(slot['count-changes'].length,1);assert.equal(slot['count-changes'][0][1],1);
 assert.deepEqual(slot['new-classes'],{BP_Barrier_Segment_C:3,BP_MedicShield_C:1});
 assert.equal(slot['new-actors'],4);
 assert.deepEqual(slot.shields.map(s=>s.name),['[BP_MedicShield_C_9]']);
 assert.deepEqual(slot.others,['[BP_Barrier_Segment_C_500]','[BP_Barrier_Segment_C_501]','[BP_Barrier_Segment_C_502]'],'the old name list; the shield is recorded as a shield, not again under others');
 assert.equal(f.state().slots[1]['new-actors'],0,'actors of an earlier slot are not counted again');
});
test('kit abilities: a projectile that explodes and is destroyed between samples is still recorded as exploded, with where and when',()=>{
 let projectile=null,survivor=null,slotKey='';
 const f=fixture({onInput:(action,value,api)=>{
  if(value===0&&/Equipment$/.test(action))slotKey=action;
  if(action==='Fire'&&value===0&&slotKey==='TertiaryEquipment'){
   projectile=new api.GAP_Guardian_Bee_ToxinGrenade_C('GAP_Guardian_Bee_ToxinGrenade_C_5 - <<AAbilityProjectile>>',{Role:3,bExploded:false,ExplosionActorClass:function BP_Guardian_ToxinCloud_C(){},bSpawnExplosionActorWithoutRotation:true,bSpawnExplosionActorWithMeshRotation:false,GetOwner:()=>api.pawn});
   survivor=new api.GAP_Guardian_Bee_ToxinGrenade_C('GAP_Guardian_Bee_ToxinGrenade_C_6 - <<AAbilityProjectile>>',{Role:3,bExploded:false,GetOwner:()=>api.pawn});
   api.actors.push(projectile,survivor);
  }
 }});
 sel(f);f.start();
 // Slot 2 begins at 14200; left is pressed at 15450 and the samples run from 16000 every 500 ms.
 f.elapse(15450+150);
 assert.ok(projectile,'the projectile was made');
 assert.equal(projectile.OnProjectileExploded.listeners.size,1,'seen by the 100 ms look and listened to');
 assert.equal(projectile.OnDestroyed.listeners.size,1);
 // Explodes and is destroyed at once, well before the next sample.
 f.elapse(50);
 projectile.bExploded=true;
 projectile.OnProjectileExploded.fire({Location:{X:351.4,Y:-2.2,Z:10},ImpactNormal:{length:()=>1},Actor:f.dummy});
 projectile.OnDestroyed.fire(projectile);
 projectile.pendingKill=true;f.actors.splice(f.actors.indexOf(projectile),1);
 f.elapse(40000);
 const state=plain(f.state()),slot=state.slots[2];
 const p=slot.projectiles.find(x=>/C_5/.test(x.name)),q=slot.projectiles.find(x=>/C_6/.test(x.name));
 assert.equal(p.exploded,true);assert.equal(p['exploded-by'],'event');assert.equal(p['explode-events'],1);
 assert.equal(p['exploded-at'],15650);assert.equal(p['event-at'],15650);assert.equal(slot['left-at'],15450);assert.equal(p['destroyed-at'],15650);
 assert.deepEqual(p.where,{x:351,y:-2,z:10});
 assert.match(p['hit-actor'],/Dummy/);
 assert.equal(p['flag-at-event'],true);
 assert.deepEqual([p.role,p.effect,p['without-rotation'],p['mesh-rotation'],p['factory-class']],[3,'BP_Guardian_ToxinCloud_C',true,false,false]);
 assert.match(p.owner,/BP_Spectre_Pawn_FT_C_1/);
 assert.deepEqual(p.chain.slice(0,3),['GAP_Guardian_Bee_ToxinGrenade_C','JS_BaseProjectile','AAbilityProjectile']);
 assert.equal(q.exploded,undefined);assert.equal(q['flag-last-read'],false);assert.equal(q['destroyed-at'],undefined);
 assert.equal(slot.samples[9].exploded,1);
 // Listeners: the destroyed one is left alone, the live one is cleaned.
 assert.equal(survivor.OnProjectileExploded.listeners.size,0);assert.equal(survivor.OnDestroyed.listeners.size,0);
 assert.equal(survivor.OnProjectileExploded.wrongRemoves+survivor.OnDestroyed.wrongRemoves,0,'removed by the handle Add returned');
 assert.deepEqual(state.listeners,{added:4,removed:2,'left-on-destroyed':2,'left-on-pending-kill':0,'not-removed':[]});
 assert.equal(state.errors.length,0,JSON.stringify(state.errors));
});
test('kit abilities: a listener is never removed from a pending-kill object',()=>{
 let projectile=null;
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&!projectile){projectile=new api.AAbilityProjectile('GAP_Soldier_Flash_C_8',{Role:3,bExploded:false,GetOwner:()=>api.pawn});api.actors.push(projectile);}
 }});
 sel(f);f.start();f.elapse(1450+300);
 projectile.pendingKill=true;
 let removes=0;const real=projectile.OnProjectileExploded.Remove.bind(projectile.OnProjectileExploded);projectile.OnProjectileExploded.Remove=h=>{removes++;real(h);};
 f.elapse(40000);
 assert.equal(removes,0);
 assert.equal(plain(f.state()).listeners['left-on-pending-kill'],2);
});
test('kit abilities: tags that come and go on the body and on the dummy are recorded',()=>{
 const f=fixture();sel(f);f.start();
 f.elapse(200+1250+120);
 f.dummyAvatar.tags.push('Status.Debuff.Flashed');f.avatars[0].tags.push('Ability.Status.Throw');
 f.elapse(250);
 f.dummyAvatar.tags.pop();f.avatars[0].tags.pop();
 f.elapse(40000);
 const slot=plain(f.state().slots[0]);
 assert.deepEqual(slot['tags-at-start'],{self:['Cheat.UnlimitedHealth'],dummy:['Cheat.UnlimitedHealth']});
 const changes=slot['tag-changes'].map(c=>[c.side,c.added,c.removed]);
 assert.deepEqual(changes,[['self',['Ability.Status.Throw'],[]],['dummy',['Status.Debuff.Flashed'],[]],['self',[],['Ability.Status.Throw']],['dummy',[],['Status.Debuff.Flashed']]]);
 const [on,off]=slot['tag-changes'].filter(c=>c.side==='dummy').map(c=>c.at);
 assert.ok(off-on<=300,'gone again within 300 ms: '+(off-on));
 assert.ok(!slot.samples.some(s=>JSON.stringify(s).includes('Flashed')),'the 500 ms samples alone would not have shown it');
});
test('kit abilities: every input is released on failure, and everything is taken away',()=>{
 // The second action of the left button is refused: the run stops, the first is released too.
 let f=fixture({inputThrows:(action,value)=>action==='AbilityConfirm'&&value===0});
 sel(f);f.start();f.elapse(40000);
 let state=plain(f.state());
 assert.equal(state.why,'an input could not be pressed');
 assert.deepEqual(f.inputs.map(([,a,v])=>[a,v]),[['PrimaryEquipment',0],['PrimaryEquipment',1],['Fire',0],['Fire',1],['AbilityConfirm',1]],'the failed press is released too, in case the game took it');
 assert.deepEqual(state.held,[]);assert.equal(f.timers.size,0);
 assert.equal(f.ps.EventReceived.listeners.size,0);
 for(const a of [...f.abilities,...f.avatars.flatMap(v=>v.items.map(it=>it.ability))])for(const n of ['commitAbility','K2_CommitAbility','K2_CanActivateAbility','K2_ActivateAbility'])assert.equal(Object.prototype.hasOwnProperty.call(a,n),false);
 // The first action of the left button is refused: the second is never pressed.
 f=fixture({inputThrows:(action,value)=>action==='Fire'&&value===0});
 sel(f);f.start();f.elapse(40000);
 assert.deepEqual(f.inputs.map(([,a,v])=>[a,v]),[['PrimaryEquipment',0],['PrimaryEquipment',1],['Fire',1]],'AbilityConfirm is never pressed; the refused Fire is released');
 assert.deepEqual(plain(f.state().held),[]);
 // Reads and actor lists throw everywhere: the sequence still ends with nothing held.
 f=fixture({readsThrow:true});
 sel(f);assert.equal(f.start().scheduled,true);f.elapse(40000);
 state=plain(f.state());
 assert.equal(state.done,true);assert.equal(state.why,'finished');
 assert.deepEqual(heldAtEnd(f.inputs),[]);assert.equal(f.inputs.length,22);
 assert.ok(state.errors.some(e=>/actor list unavailable/.test(e)));
 // A release that keeps failing is named, and nothing more is pressed after that slot.
 f=fixture({inputThrows:(action,value)=>action==='AbilityConfirm'&&value===1});
 sel(f);f.start();f.elapse(40000);
 state=plain(f.state());
 assert.deepEqual(state.held,['AbilityConfirm']);assert.equal(state.why,'an input could not be released');
 assert.ok(!f.inputs.some(([,a])=>a==='SecondaryEquipment'),'the next slot is not started');
 // A release that fails once is sent again at the end of the slot.
 let refusals=0;
 f=fixture({inputThrows:(action,value)=>action==='Fire'&&value===1&&refusals++<1});
 sel(f);f.start();f.elapse(40000);
 state=plain(f.state());
 assert.equal(state.why,'finished');assert.deepEqual(heldAtEnd(f.inputs),[]);
 assert.ok(state.errors.some(e=>/left release Fire: Error: input refused/.test(e)));
});
test('kit abilities: the possessed body changes in the middle of a slot: stops, releases, listeners off',()=>{
 let projectile=null;
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&!projectile){projectile=new api.AAbilityProjectile('GAP_Recon_Wing_C_4',{Role:3,bExploded:false,GetOwner:()=>api.pawn});api.actors.push(projectile);}
 }});
 sel(f);f.start();
 f.elapse(200+1250+10);
 assert.deepEqual(heldAtEnd(f.inputs),['Fire','AbilityConfirm']);
 f.elapse(200);
 assert.equal(projectile.OnProjectileExploded.listeners.size,1);
 f.swapBody();
 f.elapse(40000);
 const state=plain(f.state());
 assert.equal(state.why,'the possessed body changed');
 assert.equal(state['body-now'],'[BP_Drone_C_3]');
 assert.deepEqual(heldAtEnd(f.inputs),[]);
 assert.equal(projectile.OnProjectileExploded.listeners.size,0);assert.equal(projectile.OnDestroyed.listeners.size,0);
 assert.equal(f.ps.EventReceived.listeners.size,0);assert.equal(f.timers.size,0);
 // The next start refuses while the body is not one of the player's two.
 assert.match(f.start().error,/not one of the player's two bodies/);
 f.swapBody(f.pawnB);
 assert.equal(f.start().scheduled,true,'the other body of the two is accepted');
});
test('kit abilities: refuses outside the standalone range and while a check runs',()=>{
 assert.equal(fixture({noWorld:true}).start(),'Aux');
 assert.match(fixture({netMode:3}).start().error,/Original standalone range required/);
 let f=fixture();sel(f);
 assert.equal(f.start().scheduled,true);
 assert.match(f.start().error,/already running/);
 f.elapse(40000);
 assert.equal(f.start().scheduled,true,'a finished check can be repeated');
 f=fixture();sel(f);f.context.probeAbility={done:false};
 assert.match(f.start().error,/An ability check is already running/);assert.equal(f.inputs.length,0);
});
test('kit abilities: a heavy slot stays well under the 49,000-character reply limit',()=>{
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&api.now()<7200){
   // With every extra read filled: fuse, life span, drift (a read failure text on half of them).
   for(let i=0;i<20;i++)api.actors.push(new api.AAbilityProjectile('GAP_Soldier_Splinter_SubProjectile_With_A_Long_Name_C_'+(9000+i),{Role:3,bExploded:false,ExplosionActorClass:function BP_Soldier_SplinterSpawner_With_A_Long_Name_C(){},GetOwner:()=>api.pawn,
    FuzeTimer:2.123456789,GetLifeSpan:()=>3.987654321,K2_GetActorLocation:()=>({X:1,Y:2,Z:3}),ProjectileMovementComp:i%2?{GetMovementStateLocation:()=>({X:123456.7,Y:-98765.4,Z:3})}:null}));
   for(let i=0;i<90;i++)api.actors.push(new api.AActor('BP_Some_Effect_Class_With_A_Long_Name_Number_'+i+'_C_'+(7000+i)));
  }
 }});
 sel(f);
 // Six machines with long state names (four are read), and an explosion candidate whose report is at its 1,500-character cut.
 const ability=f.avatars[0].items[0].ability;
 for(let i=0;i<4;i++)ability.StateMachines.push({IsActive:()=>true,GetCurrentStateName:()=>'A_Long_State_Name_For_Testing_The_Reply_Size_'+i});
 f.context.localExplosionActors={report:()=>({recent:'y'.repeat(4000)})};
 f.start();
 for(let i=0;i<70;i++){f.elapse(100);f.avatars[0].tags=i%2?['Cheat.UnlimitedHealth']:['Cheat.UnlimitedHealth','A.Long.Tag.Name.For.Testing'+i,'B.Another.Long.Tag.Name'+i];}
 f.elapse(40000);
 const state=plain(f.state()),slot=state.slots[0];
 assert.equal(slot.projectiles.length,12);assert.equal(slot['projectiles-dropped'],8);
 assert.equal(Object.keys(slot['new-classes']).length,60);assert.ok(slot['new-classes-dropped']>0);
 assert.equal(slot['tag-changes'].length,60);assert.ok(slot['tag-changes-dropped']>0);
 assert.equal(slot.samples[0].machines.each.length,4);assert.ok(slot.projectiles[1]['drift-max']>0);assert.ok(slot.projectiles[0]['drift-error']);
 const size=JSON.stringify(slot).length;
 assert.ok(size<40000,'one slot is '+size+' characters');
 // The runner fetches the whole record, or each member alone (the slots one by one) when it does not fit: each fits.
 for(const [key,value] of Object.entries(state))if(key!=='slots')assert.ok(JSON.stringify({v:value}).length<40000,key+' is '+JSON.stringify(value).length+' characters');
 for(const s of state.slots)assert.ok(JSON.stringify({v:s}).length<40000,'slot '+s.index+' is '+JSON.stringify(s).length+' characters');
});

// ---------------------------------------------------------------- review fixes and the extra reads (2026-11-27)
test('selection: the sponsor the session started with completes even when the stand-in had not built it at install',()=>{
 // At install a body lacked fixed-tick authority, so the stand-in built nothing; the walk then asks for the
 // starting sponsor first. Before the fix no call was made ("already the sponsor") and it could never complete.
 const f=fixture({noTickAuthority:true});
 f.installStandIn();
 assert.equal(f.context.localSponsors.initialized,null);
 f.options.noTickAuthority=false;
 const asked=f.select({index:0});
 assert.match(asked.call,/^made/);
 f.elapse(1000);
 const r=f.report();
 assert.equal(r.complete,true,JSON.stringify(r.missing));
 assert.equal(f.avatars[0].inits,1);
 // Once built, asking for it again makes no call, as the sponsor screen makes none.
 assert.equal(f.select({index:0}).call,'already the sponsor; no call made');
 assert.equal(f.avatars[0].inits,1);
});
test('selection: the same sponsor handed out as another script object still counts as the same (by asset name)',()=>{
 const f=fixture();f.installStandIn();
 f.select({index:2});f.elapse(400);
 assert.equal(f.report().complete,true);
 f.context.localSponsors.initialized=Object.create(f.sponsors[2]);
 f.ps.PlayerSponsor=Object.create(f.sponsors[2]);
 const r=f.report();
 assert.equal(r['initialized-is-it'],true);assert.equal(r['is-player-sponsor'],true);assert.equal(r.complete,true);
 // A different sponsor is still a different one.
 f.context.localSponsors.initialized=f.sponsors[1];
 assert.equal(f.report().complete,false);
 // The starting sponsor kept from the first call as another object: put back as the list's own object.
 f.context.kitSelect.held.start=Object.create(f.sponsors[0]);
 const back=f.select({restore:true});
 assert.equal(back.requested,'Sponsor_Guardian');assert.match(back.call,/^made/);
 assert.equal(f.ps.PlayerSponsor,f.sponsors[0],'the stand-in got the object from the game state list');
 assert.deepEqual(f.report()['stand-in-errors'],[]);
});
test('kit abilities: the possessed body is recognised by its printed name when the list holds other script objects',()=>{
 const f=fixture({pawnCopies:true});sel(f);
 assert.equal(f.start().scheduled,true);
 f.elapse(40000);assert.equal(f.state().why,'finished');
});
test('kit abilities: the runner can stop a run in the middle: nothing held, counted or listened to afterwards',()=>{
 let projectile=null;
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&!projectile){projectile=new api.AAbilityProjectile('GAP_Soldier_Flash_C_8',{Role:3,bExploded:false,GetOwner:()=>api.pawn});api.actors.push(projectile);}
 }});
 sel(f);f.start();
 f.elapse(200+1250+50);
 assert.deepEqual(heldAtEnd(f.inputs),['Fire','AbilityConfirm']);
 f.elapse(150);
 assert.equal(projectile.OnProjectileExploded.listeners.size,1);
 assert.equal(Object.prototype.hasOwnProperty.call(f.avatars[0].items[0].ability,'K2_CommitAbility'),true,'counted while running');
 assert.equal(vm.runInContext("global.probeKit.stop('stopped by the runner')",f.context),true);
 const state=plain(f.state());
 assert.equal(state.done,true);assert.equal(state.why,'stopped by the runner');
 assert.equal(JSON.stringify(f.state()).includes('"stop"'),false,'the handle is not part of the record');
 assert.deepEqual(heldAtEnd(f.inputs),[]);assert.deepEqual(state.held,[]);
 assert.equal(f.timers.size,0);assert.equal(f.ps.EventReceived.listeners.size,0);
 assert.equal(projectile.OnProjectileExploded.listeners.size,0);assert.equal(projectile.OnDestroyed.listeners.size,0);
 for(const a of f.abilities)for(const n of ['K2_CommitAbility','K2_CanActivateAbility','K2_ActivateAbility'])assert.equal(Object.prototype.hasOwnProperty.call(a,n),false);
 const presses=f.inputs.length;f.elapse(40000);assert.equal(f.inputs.length,presses,'nothing more is pressed');
});
test('kit abilities: K2_CommitAbility is counted on the ability object, as the script reaches it through the state',()=>{
 const f=fixture({onInput:(action,value,api)=>{
  // The thrown state's commitAbility(): this.StateMachine.OwnerAbility.K2_CommitAbility() (76305-76306).
  if(action==='Fire'&&value===0&&api.now()<7200){const ability=api.avatars[0].items[0].ability;assert.equal(ability.K2_CommitAbility(),true);}
 }});
 sel(f);f.start();f.elapse(40000);
 const slots=plain(f.state().slots);
 assert.deepEqual(slots.map(s=>s.calls.commit),[1,0,0]);
 assert.equal(f.abilities.filter(a=>a.commits>0).length,1,'the original was called');
 for(const a of f.abilities)assert.equal(Object.prototype.hasOwnProperty.call(a,'K2_CommitAbility'),false);
});
test('kit abilities: the extra reads: roles, set-up, fuse, life span, drift, machines, left press time',()=>{
 let thrown=null,far=null,bare=null;
 const f=fixture({onInput:(action,value,api)=>{
  if(action==='Fire'&&value===0&&api.now()>14000&&!thrown){
   let step=0;
   const movement=offset=>({GetMovementStateLocation:()=>({X:offset+step,Y:0,Z:0})});
   thrown=new api.AAbilityProjectile('GAP_Soldier_Flash_C_31',{Role:3,bExploded:false,FuzeTimer:1.5,GetLifeSpan:()=>4,GetOwner:()=>api.pawn,K2_GetActorLocation:()=>({X:step,Y:0,Z:0}),ProjectileMovementComp:movement(0)});
   far=new api.AAbilityProjectile('GAP_Recon_Wing_C_32',{Role:3,bExploded:false,GetOwner:()=>api.pawn,K2_GetActorLocation:()=>({X:0,Y:0,Z:0}),ProjectileMovementComp:{GetMovementStateLocation:()=>({X:0,Y:30000+(step++)*10,Z:0})}});
   bare=new api.AAbilityProjectile('GAP_Bare_C_33',{Role:3,bExploded:false,GetOwner:()=>api.pawn});
   api.actors.push(thrown,far,bare);
  }
 }});
 sel(f);
 f.avatars[0].items[2].ability.StateMachines.push({IsActive(){throw Error('gone');},GetCurrentStateName:()=>'X'},{IsActive:()=>true,GetCurrentStateName:()=>'Y'},{IsActive:()=>true,GetCurrentStateName:()=>'Z'});
 const begun=f.start();
 assert.deepEqual(begun.roles,{pawn:3,avatar:2,'player-state':1,controller:4,'avatar-states':2,'pawn-local':null,'avatar-local':null,'player-state-local':null,'controller-local':4});
 f.elapse(40000);
 const state=plain(f.state());
 assert.deepEqual(state.roles,begun.roles);
 const [s0,s1,s2]=state.slots;
 // Set-up before the key: the barrier places, the toxin throws a class whose default object names its effect.
 assert.deepEqual(s0.setup,{consumes:false,'projectile-class':null,placed:'BP_Test_Barrier_C','placement-target':'BP_Test_Target_C'});
 assert.deepEqual(s2.setup,{consumes:false,'projectile-class':'GAP_Test_Thrown_C','projectile-defaults':{effect:'BP_Test_Cloud_C','without-rotation':true,'mesh-rotation':false,fuse:1.5},placed:null,'placement-target':null});
 assert.equal(s0['left-at'],1450);assert.equal(s2['left-at'],15450);
 const [p,q,r]=s2.projectiles;
 assert.equal(p.fuse,1.5);assert.equal(p.life,4);assert.equal(p['drift-max'],0);assert.ok(p['drift-reads']>10);
 assert.ok(q['drift-max']>=30000,'a projectile drawn far from its actor shows up: '+q['drift-max']);assert.equal(q.fuse,null);
 assert.equal(r.life,'unreadable');assert.match(r['drift-error'],/TypeError/);assert.equal(r['drift-reads'],undefined);
 // The machines of the ability's list, at most four, each read on its own.
 const m=s2.samples[0].machines;
 assert.equal(m.total,5);assert.equal(m.each.length,4);
 assert.deepEqual(m.each[2],{running:'unreadable',name:'X'});
 assert.deepEqual(s1.samples[0].machines.each,[{running:false,name:'None'},{running:false,name:'Idle'}]);
 assert.equal(state.errors.length,0,JSON.stringify(state.errors));
});
test('kit abilities: a large explosion-candidate report is cut and copied, so the reply stays bounded',()=>{
 const f=fixture();sel(f);
 const live={big:'x'.repeat(5000),n:1};
 f.context.localExplosionActors={report:()=>live,dispose(){}};
 f.start();f.elapse(40000);
 const c=plain(f.state().slots[0].before.factories['explosion-candidate']);
 assert.equal(c.cut,true);assert.equal(c.text.length,1500);
 live.big='small';
 const g=fixture();sel(g);g.context.localExplosionActors={report:()=>live};g.start();g.elapse(1000);
 live.n=99;
 assert.equal(plain(g.state().slots[0].before.factories['explosion-candidate']).n,1,'a copy, not the candidate\'s live object');
});
test('both probes stay well under the bridge\'s 65,534-byte script limit (tools/run-local-script.ps1)',()=>{
 for(const source of [selectSource,abilitySource])assert.ok(Buffer.byteLength(source,'utf8')+200<60000,'source is '+Buffer.byteLength(source,'utf8')+' bytes');
});
test('kit abilities: the view direction falls back to the body when the controller has no control rotation',()=>{
 const f=fixture();sel(f);
 assert.equal(f.start().stand['yaw-from'],'controller');f.elapse(40000);
 const g=fixture();sel(g);
 g.pc.GetControlRotation=()=>{throw TypeError('function is not defined on type BP_SpectreShootingRangeController_C');};
 g.pawn.K2_GetActorRotation=()=>({Yaw:10,Pitch:0,Roll:0});
 const stand=g.start().stand;
 assert.equal(stand['yaw-from'],'body');assert.equal(stand['yaw-off'],10);assert.equal(stand.distance,350);
});
