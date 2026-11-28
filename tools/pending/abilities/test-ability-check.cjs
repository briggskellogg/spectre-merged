'use strict';
// Offline check of the draft probe ability-check.js against a small stand-in for
// the game. It proves the probe's own bookkeeping: the order and timing of the
// presses and releases per slot, that every press is released when reads or
// inputs throw, that it refuses outside the standalone range or while already
// running, that done is set, and that its listener and call counters are taken
// away again. It says nothing about what the game does with the inputs.
// The probe is read from the folder this test is in, or from mod/probe when the
// test has been moved to tools/.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const beside=path.join(__dirname,'ability-check.js');
const source=fs.readFileSync(fs.existsSync(beside)?beside:path.join(path.resolve(__dirname,'..'),'mod/probe/ability-check.js'),'utf8');
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 let clock=0,nextId=1;
 const timers=new Map(),inputs=[],scheduled={timeouts:0,intervals:0};
 class Delegate{constructor(){this.listeners=new Map();this.next=1;}Add(f){const h=this.next++;this.listeners.set(h,f);return h;}Remove(h){this.listeners.delete(h);}fire(...a){for(const f of [...this.listeners.values()])f(...a);}}
 class AActor{constructor(name,extra){this.name=name;Object.assign(this,extra||{});}toString(){return `[${this.name}]`;}}
 class ASpectrePlayerPawn extends AActor{}
 class AAbilityProjectile extends AActor{}
 class ASpectreOverlapActor extends AActor{}
 class AMedicShieldActor extends AActor{}
 class Ability{
  constructor(name){this.name=name;this.bIsActive=false;this.commits=0;}
  toString(){return `[${this.name} - <<USpectreAbility>>]`;}
  commitAbility(){this.commits++;return true;}
  K2_CanActivateAbility(){return true;}
  K2_ActivateAbility(){}
 }
 const machine={state:'Inactive',IsActive(){return this.state!=='Inactive';},GetCurrentStateName(){return this.state;}};
 const abilities=[new Ability('GA_Guardian_Bee_Medic_Shield_TS_C_1'),new Ability('GA_Guardian_Bee_Medic_Heal_C_1'),new Ability('GA_Guardian_Bee_ToxinGrenade_Instant_C_1')];
 abilities[1].StateMachine=machine;abilities[1].SelfHealGameplayEffect={toString:()=>'GE_Heal'};
 abilities[2].ThrowSM={state:'Inactive',IsActive(){return false;},GetCurrentStateName(){return this.state;}};abilities[2].bBlockThrowInputBeforeCombatPhase=true;
 const items=['BP_Shield_Equipment_C_1','BP_Bee_Heal_Equipment_C_1','BP_Toxin_Equipment_C_1'].map((name,i)=>({count:2,toString:()=>`[${name}]`,GetItemCount(){return this.count;},GetItemCountLimit:()=>2,GetPrimaryAbilityInstance:()=>abilities[i]}));
 const asc={GetOwnedGameplayTags:()=>({TagContainer:{GameplayTags:[{TagName:'Cheat.UnlimitedHealth'},{TagName:'Cheat.UnlimitedArmor'},{TagName:'Weapon.Equipped'}],'^AAparents':[{TagName:'Cheat'}]}}),GetGameplayEffectCount:()=>0};
 const avatar={toString:()=>'[BP_SpectreAvatarState_C_10]',
  getPrimaryEquipment:()=>{if(options.readsThrow)throw Error('object is no longer valid');return items[0];},
  getSecondaryEquipment:()=>items[1],getTertiaryEquipment:()=>items[2],
  GetSpectreAbilitySystemComponent:()=>asc,getHealth:()=>100,getArmor:()=>50};
 const weapon={toString:()=>'[BP_Pistol_SemiAuto_C_1]'};
 const pawn=new ASpectrePlayerPawn('BP_Spectre_Pawn_FT_C_1',{AvatarState:avatar,GetPrimaryEquippedItem:()=>weapon,GetItemEquipInputName:item=>['PrimaryEquipment','SecondaryEquipment','TertiaryEquipment'][items.indexOf(item)],K2_GetActorLocation:()=>({X:0,Y:0,Z:0})});
 const other=new ASpectrePlayerPawn('BP_Spectre_Pawn_FT_C_2',{});
 const dummy=new ASpectrePlayerPawn('BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>',{AvatarState:{getHealth:()=>100,getArmor:()=>50},K2_GetActorLocation:()=>({X:400,Y:0,Z:0})});
 const actors=[pawn,dummy];
 const ps={PlayerSponsor:{toString:()=>'[Sponsor_Guardian - <<USpectreSponsorData>>]'},EventReceived:new Delegate()};
 let body=pawn;
 const pc={PlayerState:ps,K2_GetPawn:()=>body,GetControlRotation:()=>({Yaw:10}),SetAbilityInputAllowed(){},toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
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
  LibJavascript:{GetNetMode:()=>options.netMode||0},
  LibGameplay:{GetAllActorsOfClass:(world,cls)=>{if(options.readsThrow)throw Error('actor list unavailable');return {OutActors:actors.filter(a=>a instanceof cls)};}},
  LibScript:{GetGameState:()=>({GetRoundState:()=>3,HasCombatStarted:()=>false,IsBuyPhaseActive:()=>true})},
  AActor,ASpectrePlayerPawn,AAbilityProjectile,ASpectreOverlapActor,AMedicShieldActor};
 if(options.noWorld)delete context.GWorld;
 context.global=context;vm.createContext(context);
 const api={context,inputs,actors,abilities,items,ps,pc,pawn,machine,scheduled,timers,
  AAbilityProjectile,ASpectreOverlapActor,AMedicShieldActor,AActor,
  swapBody:()=>{body=other;},
  now:()=>clock,
  start:()=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);},
  // Runs the timers in time order up to `ms` from now; an interval is re-armed.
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
  state:()=>context.probeAbility};
 return api;
}
const heldAtEnd=inputs=>{const down=new Map();for(const [,action,value] of inputs)down.set(action,(down.get(action)||0)+(value===0?1:-1));return [...down].filter(([,n])=>n!==0).map(([a])=>a);};

test('presses and releases in order per slot, with the timing the measurement needs',()=>{
 const f=fixture();const begun=f.start();
 assert.equal(begun.scheduled,true);assert.equal(begun.slots,3);
 assert.equal(f.inputs.length,0,'nothing is pressed before the timers run');
 f.elapse(40000);
 const state=f.state();
 assert.equal(state.done,true);assert.equal(state.why,'finished');
 assert.ok(state.ms<40000,'under 40 s: '+state.ms);
 assert.ok(f.scheduled.timeouts+f.scheduled.intervals<=40,'at most about 40 timers: '+(f.scheduled.timeouts+f.scheduled.intervals));
 assert.equal(begun.timers,f.scheduled.timeouts+f.scheduled.intervals,'the probe announces the number of timers it uses');
 assert.equal(f.timers.size,0,'no timer is left behind');
 assert.deepEqual(f.inputs.map(([,action,value])=>[action,value]),[
  ['PrimaryEquipment',0],['PrimaryEquipment',1],['Fire',0],['Fire',1],
  ['SecondaryEquipment',0],['SecondaryEquipment',1],['Fire',0],['Fire',1],['AltFire',0],['AltFire',1],
  ['TertiaryEquipment',0],['TertiaryEquipment',1],['Fire',0],['Fire',1]]);
 assert.deepEqual(heldAtEnd(f.inputs),[]);assert.deepEqual(plain(state.held),[]);
 for(const slot of state.slots){
  const times=f.inputs.filter(([at])=>at>=200+slot.index*7000&&at<200+(slot.index+1)*7000);
  const [slotDown,slotUp,fireDown,fireUp,altDown]=times.map(([at])=>at);
  assert.ok(slot.before.at<slotDown,'state is read before the slot key');
  assert.ok(slot.selected.at-slotUp>=800&&slot.selected.at<fireDown,'state is read again about 800 ms after the slot key and before Fire');
  assert.ok(fireUp>fireDown);
  assert.equal(slot.samples.length,10);
  assert.ok(slot.samples[0].at>fireUp&&slot.samples[9].at-fireDown<=5300,'samples cover about 5 s after Fire');
  assert.ok(slot.end.at>slot.samples[9].at);
  if(slot.index===1)assert.equal(altDown-fireDown,1000,'AltFire one second after Fire, for the heal only');else assert.equal(altDown,undefined);
 }
 assert.deepEqual(plain(state.slots.map(s=>s.heal)),[false,true,false]);
 assert.deepEqual(plain(state.slots[0].steps.map(s=>s[1])),['read','slot key pressed','slot key released','read','fire pressed','fire released','read']);
 assert.deepEqual(plain(state.slots[1].steps.map(s=>s[1])),['read','slot key pressed','slot key released','read','fire pressed','fire released','alt fire pressed','alt fire released','read']);
 assert.equal(state.errors.length,0,JSON.stringify(state.errors));
});
test('reads what the task asks for, per slot',()=>{
 const f=fixture();f.start();f.elapse(40000);
 const before=plain(f.state().slots[2].before);
 assert.match(before.sponsor,/Sponsor_Guardian/);
 assert.match(before.item,/BP_Toxin_Equipment/);assert.equal(before.count,2);assert.equal(before.limit,2);
 assert.match(before.ability,/ToxinGrenade_Instant/);assert.equal(before.active,false);
 assert.deepEqual(before.state,{running:false,name:'Inactive'});
 assert.equal(before['equip-input'],'TertiaryEquipment');
 assert.match(before.equipped,/BP_Pistol/);
 assert.deepEqual(before.tags.matter,['Cheat.UnlimitedHealth','Cheat.UnlimitedArmor']);assert.equal(before.tags.total,3);
 assert.deepEqual(before['waits-for-combat'],{'throw-input':true,'other-input':null});
 assert.deepEqual([before['round-state'],before['combat-started'],before['buy-phase']],[3,false,true]);
 assert.deepEqual([before.health,before.armor,before['dummy-health'],before['dummy-armor']],[100,50,100,50]);
 assert.equal(before.factories['grenade-factory'],null);
 assert.equal(plain(f.state().slots[0].before).state,'no state machine under the two names the script uses');
 assert.equal(plain(f.state().slots[1].before)['heal-effects'],0);
 assert.deepEqual(plain(f.state().stand),{dummy:'[BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>]',distance:400,'yaw-off':10});
});
test('records a projectile, an effect actor, a shield, events and script calls that follow Fire, and puts everything back',()=>{
 let slotKey='';
 const f=fixture({onInput:(action,value,api)=>{
  if(value===0&&action!=='Fire'&&action!=='AltFire')slotKey=action;
  if(action==='Fire'&&value===0&&slotKey==='TertiaryEquipment'){
   const projectile=new api.AAbilityProjectile('GAP_Guardian_Bee_ToxinGrenade_C_5 - <<AAbilityProjectile>>',{Role:3,bExploded:false,ExplosionActorClass:function BP_Guardian_ToxinCloud_C(){},GetOwner:()=>api.pawn});
   api.actors.push(projectile);api.projectile=projectile;
   api.abilities[2].commitAbility();api.items[2].count=1;
   api.ps.EventReceived.fire({TagName:'GameplayEvent.Ability.Thrown'},{Instigator:api.pawn,Target:null});
  }
  if(action==='Fire'&&value===0&&slotKey==='PrimaryEquipment')api.actors.push(new api.AMedicShieldActor('BP_MedicShield_C_3'));
 }});
 f.start();
 f.elapse(200+2*7000+2600);
 f.projectile.bExploded=true;
 f.actors.push(new f.ASpectreOverlapActor('BP_Guardian_ToxinCloud_C_9'),new f.AActor('BP_SwarmVisual_C_2'),new f.AActor('SomethingUnrelated_4'));
 assert.equal(Object.prototype.hasOwnProperty.call(f.abilities[2],'commitAbility'),true,'counting while the slot runs');
 f.elapse(40000);
 const state=plain(f.state()),slot=state.slots[2];
 assert.equal(slot.projectiles.length,1);
 const p=slot.projectiles[0];
 assert.match(p.name,/GAP_Guardian_Bee_ToxinGrenade_C_5/);
 assert.deepEqual([p.role,p.effect,p.exploded,p['factory-class']],[3,'BP_Guardian_ToxinCloud_C',true,false]);
 assert.ok(p['exploded-at']>p.at);
 assert.deepEqual(slot.overlaps.map(o=>o.name),['[BP_Guardian_ToxinCloud_C_9]']);
 assert.deepEqual(slot.others,['[BP_SwarmVisual_C_2]']);assert.equal(slot['new-actors'],4);
 assert.deepEqual(state.slots[0].shields.map(o=>o.name),['[BP_MedicShield_C_3]']);
 assert.equal(state.slots[0].projectiles.length,0);
 assert.deepEqual(slot.calls,{commit:1,'can-activate':0,activate:0});
 assert.equal(slot.samples[0].count,1);assert.equal(slot.samples[9].exploded,1);
 assert.deepEqual(state.events.map(e=>[e.slot,e.tag]),[[2,'GameplayEvent.Ability.Thrown']]);
 assert.match(state.events[0].from,/BP_Spectre_Pawn_FT_C_1/);
 assert.equal(f.ps.EventReceived.listeners.size,0,'the event listener is removed');
 for(const ability of f.abilities)for(const name of ['commitAbility','K2_CanActivateAbility','K2_ActivateAbility'])assert.equal(Object.prototype.hasOwnProperty.call(ability,name),false,name+' is put back');
 assert.equal(f.abilities[2].commits,1,'the original was called exactly once');
 assert.equal(state.errors.length,0,JSON.stringify(state.errors));
});
test('every press is released when reads throw',()=>{
 const f=fixture({readsThrow:true});
 const begun=f.start();assert.equal(begun.scheduled,true);
 f.elapse(40000);
 const state=plain(f.state());
 assert.equal(state.done,true);assert.equal(state.why,'finished');
 assert.deepEqual(f.inputs.filter(([,,value])=>value===0).map(([,action])=>action),['PrimaryEquipment','Fire','SecondaryEquipment','Fire','AltFire','TertiaryEquipment','Fire'],'the sequence goes on; only the first slot item and the actor lists are unreadable here');
 assert.deepEqual(heldAtEnd(f.inputs),[]);assert.deepEqual(state.held,[]);
 assert.equal(f.inputs.length,14);
 assert.match(state.slots[0].before.item,/^unreadable: /);
 assert.ok(state.errors.some(e=>/actor list unavailable/.test(e)),'the failed reads are listed');
 assert.equal(f.ps.EventReceived.listeners.size,0);
});
test('a press that fails stops the run with nothing held; a release that fails is retried and reported',()=>{
 let f=fixture({inputThrows:(action,value)=>action==='Fire'&&value===0});
 f.start();f.elapse(40000);
 let state=plain(f.state());
 assert.equal(state.done,true);assert.equal(state.why,'an input could not be pressed');
 assert.deepEqual(f.inputs.map(([,action,value])=>[action,value]),[['PrimaryEquipment',0],['PrimaryEquipment',1],['Fire',1]],'the failed press is released too, in case the game took it');
 assert.deepEqual(state.held,[]);assert.equal(f.timers.size,0);
 let refusals=0;
 f=fixture({inputThrows:(action,value)=>action==='PrimaryEquipment'&&value===1&&refusals++<1});
 f.start();f.elapse(40000);
 state=plain(f.state());
 assert.equal(state.done,true);
 assert.deepEqual(heldAtEnd(f.inputs),[],'the release is sent again at the end of the slot');
 assert.ok(state.errors.some(e=>/slot 0 release: Error: input refused/.test(e)));
 f=fixture({inputThrows:(action,value)=>action==='PrimaryEquipment'&&value===1});
 f.start();f.elapse(40000);
 assert.deepEqual(plain(f.state().held),['PrimaryEquipment'],'a key that could never be released is named');
});
test('stops and releases when the possessed body changes',()=>{
 const f=fixture();f.start();
 f.elapse(200+150+10);
 assert.deepEqual(f.inputs.map(([,action,value])=>[action,value]),[['PrimaryEquipment',0]]);
 f.swapBody();f.elapse(40000);
 const state=plain(f.state());
 assert.equal(state.done,true);assert.equal(state.why,'the possessed body changed');
 assert.deepEqual(f.inputs.map(([,action,value])=>[action,value]),[['PrimaryEquipment',0],['PrimaryEquipment',1]]);
 assert.equal(f.ps.EventReceived.listeners.size,0);assert.equal(f.timers.size,0);
});
test('refuses outside the standalone range, and while already running',()=>{
 assert.equal(fixture({noWorld:true}).start(),'Aux');
 let f=fixture({netMode:3});
 assert.match(f.start().error,/Original standalone range required/);assert.equal(f.state(),undefined);assert.equal(f.scheduled.timeouts,0);
 f=fixture();f.context.Merged={};
 assert.match(f.start().error,/Original standalone range required/);
 f=fixture();f.pc.toString=()=>'[BP_SpectrePlayerController_C_1]';
 assert.match(f.start().error,/Original standalone range required/);
 f=fixture();
 assert.equal(f.start().scheduled,true);
 const first=f.state(),timers=f.scheduled.timeouts;
 assert.match(f.start().error,/already running/);
 assert.equal(f.state(),first,'the running check keeps its record');assert.equal(f.scheduled.timeouts,timers,'and nothing more is scheduled');
 assert.equal(f.inputs.length,0);
 f.elapse(40000);
 assert.equal(f.state().done,true);
 assert.equal(f.start().scheduled,true,'a finished check can be repeated');
});
