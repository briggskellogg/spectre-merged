'use strict';
// Offline check of mod/restore-local-damage-feedback.js against a stand-in for
// the game. The damage calculation it runs is the game's own script module,
// extracted from the bundle (runtime/ArmorExecution.original.js) when that file
// is present, so the adapter is exercised by the real order of library calls;
// otherwise a restatement of that order is used and the test says so.
// This proves the adapter's bookkeeping, not the game's behaviour. It cannot say
// whether the two library functions can be observed in the running client,
// whether the game's listeners are registered there, or whether a sound plays:
// those are read from the adapter's counters in a live run.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
// DAMAGE_FEEDBACK_SOURCE (a path from the project root) lets tools/test-damage-feedback-v4.cjs run these checks on the candidate copy.
const adapter=fs.readFileSync(path.join(root,process.env.DAMAGE_FEEDBACK_SOURCE||'mod/restore-local-damage-feedback.js'),'utf8');
const modulePath=path.join(root,'runtime/ArmorExecution.original.js');
const originalModule=fs.existsSync(modulePath)?fs.readFileSync(modulePath,'utf8'):null;
// Values made inside the stand-in's script context carry that context's prototypes.
const plain=value=>JSON.parse(JSON.stringify(value));

function fixture(options={}){
 const timers=[];let nextTimer=1;
 const calls={didDamage:[],kills:[]};
 class Delegate{constructor(){this.listeners=new Map();this.next=1;}Add(f){const h=this.next++;this.listeners.set(h,f);return h;}Remove(h){this.listeners.delete(h);}fire(...a){for(const f of [...this.listeners.values()])f(...a);}}
 class PlayerState{
  constructor(name){this.name=name;this.DidDamage=new Delegate();this.roundKills=0;this.notifyThrows=false;}
  toString(){return `[${this.name} - <<ASpectrePlayerState>>]`;}
  ClientNotifyDidDamage(owned,victim,info){if(this.notifyThrows)throw Error('listener assertion');this.DidDamage.fire(owned,victim,Object.assign({},info));}
  BP_InformAboutKill(killer,victim,causer,head){calls.kills.push({on:this,killer,victim,causer,head});}
  GetNumKillsThisRound(){return this.roundKills;}
  GetDamageReductionPercentage(){return 0;}
 }
 class Avatar{
  constructor(name,owner,health,armor){this.name=name;this.owner=owner;this.health=health;this.armor=armor;this.overheal=0;this.pawn={getHealth:()=>this.health,getArmor:()=>this.armor};this.gone=false;}
  toString(){return `[${this.name} - <<ASpectreAvatarState>>]`;}
  GetOwningPlayerState(){return this.owner instanceof PlayerState?this.owner:null;} GetOwner(){return this.owner;}
  getHealth(){if(this.gone)throw Error('object is no longer valid');return this.health;} getArmor(){if(this.gone)throw Error('object is no longer valid');return this.armor;} getPawn(){return this.pawn;}
  IsLastLivingAvatar(){return true;}
  GetComponentByClass(){return null;}
 }
 const local=new PlayerState('BP_SpectrePlayerState_C_1'),botState=new PlayerState('BP_SpectrePlayerState_C_2'),rival=new PlayerState('BP_SpectrePlayerState_C_3');
 const mine=new Avatar('BP_SpectreAvatarState_C_10',local,100,50),spare=new Avatar('BP_SpectreAvatarState_C_11',local,100,50);
 const dummy=new Avatar('BP_SpectreAvatarState_C_20',botState,options.health===undefined?100:options.health,options.armor===undefined?50:options.armor);
 const rivalAvatar=new Avatar('BP_SpectreAvatarState_C_30',rival,100,50);
 const orphan=new Avatar('BP_SpectreAvatarState_C_40',{toString:()=>'[BotController]'},100,0);
 const weapon={toString:()=>'[BP_Pistol_SemiAuto_C_1]',WeaponConfig:{}};
 const body={AvatarState:mine,GetPrimaryEquippedItem:()=>weapon};
 const pc={PlayerState:local,K2_GetPawn:()=>body,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 local.DidDamage.Add((owned,victim,info)=>calls.didDamage.push({owned,victim,info}));
 // How the stand-in reads an attribute's name. 'named' attributes carry it as text
 // under an obscured key, as the game's do; 'opaque' ones do not show it at all.
 const codes={Health:1,Armor:2,Overheal:3,DamageReduction:4,DamageBooster:5,Damage:6};
 const nameOf=attribute=>options.opaque?Object.keys(codes).find(k=>codes[k]===attribute['^AAcode']):attribute['^AAname'];
 const attribute=name=>options.opaque?{'^AAcode':codes[name],'^AAowner':'/Script/Spectre.SpectreHealthSet'}:{'^AAname':name,'^AAowner':'/Script/Spectre.SpectreHealthSet'};
 class Calculation{
  constructor(){this.RelevantAttributesToCapture=[];this.AttributesModifiedByExecution=[];}
  static GetAttributeCapturedValue(params,defs,attribute,side){return params.values[side][nameOf(attribute)]||0;}
  static GetAbilitySystemComponent(params,index){return params.asc[index];}
  static GetExecutionTags(params,index){const tags=index===0?params.tags:[];return {GameplayTags:tags.map(TagName=>({TagName})),hasTag:t=>tags.includes(t.TagName)};}
  static GetExecutionSourceEquippableItem(params){return params.weapon;}
  static AddModValueToExecutionOutput(attribute,output,operation,value){output.mods.push({name:nameOf(attribute),value});}
 }
 if(options.sealed)Object.freeze(Calculation);
 const context={
  GWorld:{},LocalRangeController:pc,console,JSON,Math:Object.assign(Object.create(Math),{clamp:(v,lo,hi)=>Math.min(Math.max(v,lo),hi)}),Date,Object,Set,Map,String,Error,Reflect,
  setTimeout:f=>{const id=nextTimer++;timers.push({id,f});return id;},clearTimeout:id=>{const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1);},
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController},currentController:pc,
  LibSpectreGameplay:{GetGameplayAttributeFromSet:(set,name)=>attribute(name)},LibMath:{Min:Math.min},
  USpectreHealthSet:class{},USpectreHealthComponent:class{},USpectreBaseGameplayEffectExecutionCalculation:Calculation,
  ASpectreWeapon:class{},
  ASpectreAvatarState:{Cast:o=>o instanceof Avatar?o:null},ASpectrePlayerState:{Cast:o=>o instanceof PlayerState?o:null},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;this['^AAhidden']=0;}},
  FGameplayEffectCustomExecutionOutput:class{constructor(){this.mods=[];}},FGameplayEffectAttributeCaptureDefinition:class{},FModifyTakeDamageInfo:class{},FGameplayAttribute:class{},
 };
 context.global=context;
 vm.createContext(context);
 // The game's damage calculation: the original module when available.
 let execute,usedOriginal=false;
 if(originalModule&&!options.restated){
  const decorators=()=>()=>undefined;
  const requireStub=name=>/UPropertyExtend/.test(name)?{UCLASS:()=>()=>target=>target,UPROPERTY:decorators,UFUNCTION:decorators,UPARAM:decorators}:{assert:(c,m)=>{if(!c)throw Error('Assertion failed'+(m?': '+m:''));}};
  const source=originalModule.trim().replace(/,\s*$/,'').replace(/^\/\*+\/\s*/,'').replace(/\/\*+\/\s*\}\)$/,'})');
  for(const name of new Set(source.match(/\b(?:U|F|A|E|T)[A-Z][A-Za-z0-9_]+\b/g)||[]))if(!(name in context))context[name]=class{};
  const exported={};
  vm.runInContext('('+source.replace(/^\(/,'').replace(/\)$/,'')+')',context)({},exported,requireStub);
  const instance=new exported.ArmorExecution();
  instance.OverhealGameplayEffect=null;
  execute=params=>instance.Execute(params,null).OutExecutionOutput;usedOriginal=true;
 }else{
  execute=params=>vm.runInContext(`(function(params){
   const C=USpectreBaseGameplayEffectExecutionCalculation,output=new FGameplayEffectCustomExecutionOutput();
   const health=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Health'),armor=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Armor'),dealt=LibSpectreGameplay.GetGameplayAttributeFromSet(USpectreHealthSet,'Damage');
   const targetArmor=C.GetAttributeCapturedValue(params,[],armor,1),damage=C.GetAttributeCapturedValue(params,[],dealt,0);
   C.GetAbilitySystemComponent(params,0);C.GetAbilitySystemComponent(params,1);
   if(damage>0){const a=Math.clamp(Math.trunc(damage*0.66),0,Math.trunc(targetArmor));C.AddModValueToExecutionOutput(armor,output,0,a*-1.0);C.AddModValueToExecutionOutput(health,output,0,(damage-a)*-1.0);}
   return output;})`,context)(params);
 }
 const targetASC=avatar=>({OwnerActor:avatar,GetGameplayEffectCount:()=>0,RemoveActiveGameplayEffectBySourceEffect:()=>{}});
 // One damage application the way the engine does it: run the calculation, then apply
 // its output. `how.before` runs between the two; `how.rejected` drops the output (a
 // target the game will not damage); `how.healthFloor` clamps the result as the game may.
 const hit=(source,target,damage,tags=['Effect.Damage.Body','Weapon.Pistol'],how={})=>{
  const params={values:{0:{Damage:damage,DamageBooster:0},1:{Health:target.health,Armor:target.armor,Overheal:0,DamageReduction:0}},asc:{0:{OwnerActor:source},1:targetASC(target)},tags,weapon};
  const output=execute(params);
  if(how.before)how.before();
  if(how.rejected)return;
  for(const mod of output.mods){
   if(mod.name==='Armor')target.armor+=mod.value;
   else target.health=how.healthFloor===undefined?target.health+mod.value:Math.max(how.healthFloor,target.health+mod.value);
  }
 };
 return {context,calls,pc,local,botState,rival,mine,spare,dummy,rivalAvatar,orphan,weapon,hit,usedOriginal,Calculation,attribute,
  install:()=>JSON.parse(vm.runInContext(adapter,context)),state:()=>context.localDamageFeedback,
  tick:()=>{const due=timers.splice(0);for(const t of due)t.f();return due.length;}};
}

test('uses the game\'s own armour calculation module when it is available',()=>{
 const f=fixture();
 if(!originalModule){console.log('note: runtime/ArmorExecution.original.js is absent; the restated call order was used');return;}
 assert.equal(f.usedOriginal,true);
});
for(const restated of [false,true]){
 const label=restated?' (restated calculation)':'';
 test('a body shot is announced once, after the damage is applied'+label,()=>{
  const f=fixture({restated});const result=f.install();
  assert.equal(result.installed,true);assert.equal(result.hooked,true);assert.equal(result.match,'name');
  f.hit(f.mine,f.dummy,26);
  assert.equal(f.calls.didDamage.length,0,'nothing is sent inside the damage application');
  assert.deepEqual([f.dummy.health,f.dummy.armor],[91,33]);
  f.tick();
  assert.equal(f.calls.didDamage.length,1);
  const sent=f.calls.didDamage[0];
  assert.equal(sent.owned,f.mine);assert.equal(sent.victim,f.dummy);
  assert.deepEqual({a:sent.info.ArmorDamage,k:sent.info.bKillShot,h:sent.info.bHeadShot,b:sent.info.bDidBreakArmor},{a:-17,k:false,h:false,b:false});
  assert.equal(sent.info['^AAhidden'],0,'fields the script does not read keep their defaults');
  assert.equal(f.calls.kills.length,0);
  const report=plain(f.state().report());
  assert.deepEqual([report.adds,report.unmatched,report.executions,report.notApplied,report.sent],[2,0,1,0,1]);
  assert.ok(report.components>=2,'both sides of the application were seen');
  assert.deepEqual(report.errors,[]);
  assert.deepEqual([report.recent[0].health,report.recent[0].armor,report.recent[0].asked],[-9,-17,[-9,-17]]);
 });
}
test('a head hit is reported as a headshot, a limb hit is not',()=>{
 const f=fixture();f.install();
 f.hit(f.mine,f.dummy,40,['Effect.Damage.Head','Weapon.Pistol']);f.tick();
 f.hit(f.mine,f.dummy,10,['Effect.Damage.Limb','Weapon.Pistol']);f.tick();
 assert.deepEqual(f.calls.didDamage.map(c=>c.info.bHeadShot),[true,false]);
 assert.deepEqual(plain(f.state().recent).map(r=>[r.head,r.limb]),[[true,false],[false,true]]);
});
test('breaking the armour is reported on the hit that takes it to zero',()=>{
 const f=fixture({armor:10});f.install();
 f.hit(f.mine,f.dummy,26);f.tick();
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.deepEqual(f.calls.didDamage.map(c=>[c.info.bDidBreakArmor,c.info.ArmorDamage]),[[true,-10],[false,0]]);
 assert.equal(f.calls.didDamage[1].info.ArmorDamage<0,false,'no armour left: the script must not hear an armour hit');
});
test('a killing hit raises the kill handler on the victim\'s player state',()=>{
 const f=fixture({health:20,armor:0});f.install();
 f.hit(f.mine,f.dummy,74,['Effect.Damage.Head']);
 assert.equal(f.dummy.health,-54);
 f.tick();
 assert.equal(f.calls.didDamage.length,1);assert.equal(f.calls.didDamage[0].info.bKillShot,true);
 assert.equal(f.calls.kills.length,1);
 const kill=f.calls.kills[0];
 assert.equal(kill.on,f.botState);assert.equal(kill.killer,f.mine);assert.equal(kill.victim,f.dummy);assert.equal(kill.causer,f.weapon);assert.equal(kill.head,true);
 assert.equal(f.state().kills,1);
 const entry=plain(f.state().recent)[0];
 assert.deepEqual([entry.lastLiving,entry.killsThisRound],[[true,true],[0,0]],'what the kill sound will read is recorded, and the kill count is not touched');
});
test('every pellet of one shot is its own application and its own notification',()=>{
 const f=fixture();f.install();
 for(let i=0;i<3;i++)f.hit(f.mine,f.dummy,9);
 assert.equal(f.tick(),1,'one timer for the tick');
 assert.equal(f.calls.didDamage.length,3);
 assert.deepEqual(f.calls.didDamage.map(c=>c.info.ArmorDamage),[-5,-5,-5]);
});
test('pellets that finish the armour and then the body are told apart',()=>{
 const f=fixture({health:8,armor:5});f.install();
 for(let i=0;i<3;i++)f.hit(f.mine,f.dummy,9,undefined,{healthFloor:0});
 f.tick();
 // 9 -> armour 5, health 4 (8 -> 4); 9 -> health 4 -> 0 (kill); the third changes nothing.
 assert.deepEqual(f.calls.didDamage.map(c=>[c.info.bDidBreakArmor,c.info.bKillShot,c.info.ArmorDamage]),[[true,false,-5],[false,true,0]]);
 assert.equal(f.calls.kills.length,1);
 assert.equal(f.state().notApplied,1);
});
test('damage dealt by someone else, to oneself, or to an avatar without a player state is not announced to the player',()=>{
 const f=fixture();f.install();
 f.hit(f.rivalAvatar,f.dummy,26);f.tick();
 f.hit(f.mine,f.spare,26);f.tick();
 f.hit(f.mine,f.orphan,26);f.tick();
 assert.equal(f.calls.didDamage.length,0);
 const report=f.state().report();
 assert.deepEqual([report.otherShooters,report.selfDamage,report.noVictimPlayerState,report.sent],[1,1,1,0]);
});
test('a loss of health that did not come through the calculation is not announced: nothing is guessed',()=>{
 const f=fixture();f.install();
 f.dummy.health=88;f.dummy.armor=0;
 assert.equal(f.tick(),0,'nothing was even scheduled');
 assert.equal(f.calls.didDamage.length,0);
 assert.equal(f.state().sent,0);
});
test('a result the game does not apply is not announced',()=>{
 const f=fixture({health:20,armor:0});f.install();
 f.hit(f.mine,f.dummy,74,['Effect.Damage.Head'],{rejected:true});
 f.tick();
 assert.equal(f.dummy.health,20);
 assert.equal(f.calls.didDamage.length,0);assert.equal(f.calls.kills.length,0);
 assert.deepEqual([f.state().executions,f.state().notApplied,f.state().sent],[1,1,0]);
});
test('a kill the calculation predicts but the game clamps is announced as a hit, not a kill',()=>{
 const f=fixture({health:20,armor:0});f.install();
 f.hit(f.mine,f.dummy,74,undefined,{healthFloor:1});
 f.tick();
 assert.equal(f.dummy.health,1);
 assert.deepEqual(f.calls.didDamage.map(c=>c.info.bKillShot),[false]);
 assert.equal(f.calls.kills.length,0);
});
test('a shot into a body already at zero that changes nothing is not announced',()=>{
 const f=fixture({health:0,armor:0});f.install();
 f.hit(f.mine,f.dummy,26,undefined,{healthFloor:0});
 f.tick();
 assert.equal(f.calls.didDamage.length,0);
 assert.equal(f.state().notApplied,1);
});
test('when the two library functions cannot be replaced the adapter installs nothing and says why',()=>{
 const f=fixture({sealed:true});const result=f.install();
 assert.equal(result.installed,false);assert.equal(result.hooked,false);assert.match(result.reason,/cannot be observed/);
 assert.equal(f.state(),null);
 assert.equal(f.local.DidDamage.listeners.size,1,'only the test\'s own listener remains');
 f.hit(f.mine,f.dummy,26);
 assert.equal(f.tick(),0);
 assert.equal(f.calls.didDamage.length,0);
});
test('attributes that do not show their name are told apart by their printed form',()=>{
 const f=fixture({opaque:true});const result=f.install();
 assert.equal(result.installed,true);assert.equal(result.match,'text');
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.deepEqual(f.calls.didDamage.map(c=>c.info.ArmorDamage),[-17]);
 assert.equal(f.state().unmatched,0);
});
test('a value for another attribute is counted and changes nothing',()=>{
 const f=fixture();f.install();
 const params={asc:{0:{OwnerActor:f.mine},1:{OwnerActor:f.dummy}},tags:[],weapon:f.weapon};
 f.Calculation.GetAbilitySystemComponent(params,0);f.Calculation.GetAbilitySystemComponent(params,1);
 const output={mods:[]};
 f.Calculation.AddModValueToExecutionOutput(f.attribute('Overheal'),output,0,-3);
 assert.deepEqual(output.mods,[{name:'Overheal',value:-3}]);
 assert.equal(f.tick(),0);
 assert.deepEqual([f.state().adds,f.state().unmatched,f.state().executions],[1,1,0]);
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.equal(f.calls.didDamage.length,1,'the next real application is still announced once');
});
test('healing through the same library call is ignored',()=>{
 const f=fixture();f.install();
 const output={mods:[]};
 f.Calculation.AddModValueToExecutionOutput(f.attribute('Health'),output,0,1);
 assert.equal(f.tick(),0);
 assert.deepEqual([f.state().adds,f.state().executions],[0,0]);
});
test('if the game announces a hit itself the adapter leaves that hit to it, and only that hit',()=>{
 const f=fixture();f.install();
 // An outside notification before a hit, and one for another body, silence nothing.
 f.local.ClientNotifyDidDamage(f.mine,f.dummy,{bKillShot:false});
 f.local.ClientNotifyDidDamage(f.mine,f.rivalAvatar,{bKillShot:false});
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.equal(f.calls.didDamage.length,3,'two outside notifications and the adapter\'s own');
 assert.equal(f.state().sent,1);
 // One that arrives for the same body after the adapter observed the hit does.
 f.hit(f.mine,f.dummy,26,undefined,{before:()=>f.local.ClientNotifyDidDamage(f.mine,f.dummy,{bKillShot:false})});
 f.tick();
 assert.equal(f.calls.didDamage.length,4,'only the game\'s own notification was added');
 const report=f.state().report();
 assert.deepEqual([report.unsolicited,report.leftToGame,report.sent],[3,1,1]);
 // And the hit after that is announced again.
 f.hit(f.mine,f.dummy,10);f.tick();
 assert.equal(f.state().sent,2);
});
test('an error out of the game\'s notification is recorded and does not stop the kill handler',()=>{
 const f=fixture({health:20,armor:0});f.install();
 f.local.notifyThrows=true;
 f.hit(f.mine,f.dummy,74);f.tick();
 assert.equal(f.calls.kills.length,1);
 const report=plain(f.state().report());
 assert.deepEqual([report.sent,report.kills],[0,1]);
 assert.match(report.errors[0],/^notify: /);
});
test('a victim that is gone by the next tick is skipped without disturbing the others',()=>{
 const f=fixture();f.install();
 f.hit(f.mine,f.dummy,26);f.hit(f.mine,f.rivalAvatar,26);
 f.dummy.gone=true;
 f.tick();
 assert.deepEqual(f.calls.didDamage.map(c=>c.victim),[f.rivalAvatar]);
 assert.equal(plain(f.state().errors).length,1);
});
test('observing changes neither the arguments nor the results of the library calls',()=>{
 const untouched=fixture(),watched=fixture();watched.install();
 untouched.hit(untouched.mine,untouched.dummy,26);watched.hit(watched.mine,watched.dummy,26);
 assert.deepEqual([watched.dummy.health,watched.dummy.armor],[untouched.dummy.health,untouched.dummy.armor]);
});
test('dispose puts the library functions back and stops everything; installing again works',()=>{
 const f=fixture();const before=[f.Calculation.GetAbilitySystemComponent,f.Calculation.AddModValueToExecutionOutput];
 f.install();
 assert.notEqual(f.Calculation.GetAbilitySystemComponent,before[0]);
 f.hit(f.mine,f.dummy,26);
 const first=f.state();
 first.dispose();
 assert.deepEqual([f.Calculation.GetAbilitySystemComponent,f.Calculation.AddModValueToExecutionOutput],before);
 assert.equal(f.tick(),0,'the pending timer is cancelled');
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.equal(f.calls.didDamage.length,0);
 assert.equal(f.local.DidDamage.listeners.size,1,'only the test\'s own listener remains');
 const again=f.install();
 assert.equal(again.installed,true);assert.equal(again.alreadyInstalled,undefined,'a disposed installation is not mistaken for a live one');
 assert.notEqual(f.state(),first);
 f.hit(f.mine,f.dummy,10);f.tick();
 assert.equal(f.calls.didDamage.length,1);
});
test('installing twice is a no-op; a new controller replaces the old installation; a changed controller silences it',()=>{
 const f=fixture();f.install();
 assert.equal(f.install().alreadyInstalled,true);
 f.context.currentController={toString:()=>'[MenuController]'};
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.equal(f.calls.didDamage.length,0,'not the range controller any more');
 const first=f.state();
 const next={PlayerState:f.local,K2_GetPawn:f.pc.K2_GetPawn,toString:()=>'[BP_SpectreShootingRangeController_C_2]'};
 f.context.LocalRangeController=next;f.context.currentController=next;
 assert.equal(f.install().installed,true);
 assert.equal(first.active,false);assert.notEqual(f.state(),first);
 f.hit(f.mine,f.dummy,26);f.tick();
 assert.equal(f.calls.didDamage.length,1);
 assert.equal(f.local.DidDamage.listeners.size,2,'the test\'s listener and the one live installation');
});
