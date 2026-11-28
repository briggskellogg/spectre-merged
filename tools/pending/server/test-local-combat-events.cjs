'use strict';
// Offline check of the candidate local-combat-events.js against a stand-in for
// the game and a fake of the damage-feedback adapter's proposed consumer hook
// (state.onAnnounce(entry, owned, victim, hit), with hit.tags). The combat
// report listener used here is a restatement of bundle lines 17222-17263, not
// the game's code. This proves what the candidate sends and in which order; it
// cannot say whether the running game's listeners receive it.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const find=name=>[path.join(__dirname,name),path.join(__dirname,'..','mod','candidate',name)].find(p=>fs.existsSync(p));
const source=fs.readFileSync(find('local-combat-events.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));

function fixture(options={}){
 const delivered=[],order=[];
 const report=new Map();
 const local={toString:()=>'[BP_SpectrePlayerState_C_1]'};
 // Any write to the kill count fails the test that causes it.
 Object.defineProperty(local,'NumKillsThisRound',{get:()=>0,set:()=>{throw Error('the kill count was written');}});
 const mine={toString:()=>'[BP_SpectreAvatarState_C_10]'},victim={health:100,toString:()=>'[BP_SpectreAvatarState_C_20]',IsAlive(){return this.health>0;}};
 // Restated from bundle 17222-17263.
 const dealtDamage=payload=>{
  if(!payload.Target||!payload.Instigator)return;
  const tags=payload.InstigatorTags.GameplayTags.map(t=>t.TagName);
  const entry=report.get(payload.Target)||{damageDealt:[]};
  const weapon=tags.find(t=>t.startsWith('Weapon.')||t.startsWith('Item.Weapon.'))||'None';
  let event=entry.damageDealt.find(d=>d.gameTime===context.time&&d.weapon===weapon);
  if(!event){event={gameTime:context.time,value:0,weapon,location:tags.includes('Effect.Damage.Head')?0:tags.includes('Effect.Damage.Limb')?2:1,killShot:!!(!payload.Target.IsAlive()&&payload.EventMagnitude)};entry.damageDealt.push(event);}
  event.value+=payload.EventMagnitude;
  event.killShot=!!(event.killShot||(!payload.Target.IsAlive()&&payload.EventMagnitude));
  report.set(payload.Target,entry);
 };
 const system={K2_HandleGameplayEvent(tag,payload){
  if(options.deliveryThrows)throw Error('delivery refused');
  delivered.push({tag,payload});order.push(tag.TagName);
  if(tag.TagName==='GameplayEvent.PlayerDamaged.Attacker')dealtDamage(payload);
  return 1;
 }};
 if(!options.noSystem)local.GetSpectrePlayerStateAbilitySystemComponent=()=>system;
 const pc={PlayerState:local,toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]'};
 // The adapter's side of the proposed hook, and nothing else of the adapter.
 const feed={active:true,controller:pc,onAnnounce:null,errors:[],
  announce(entry,hit){if(typeof this.onAnnounce==='function'){try{this.onAnnounce(entry,mine,victim,hit);}catch(e){this.errors.push(String(e));}}}};
 if(options.noHook)delete feed.onAnnounce;
 const context={GWorld:{},LocalRangeController:pc,JSON,Date,Object,Array,String,Error,Math,time:10,
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController},currentController:pc,
  FGameplayTag:class{constructor(){this.TagName='None';}},
  FGameplayEventData:class{constructor(){this.EventTag=null;this.Instigator=null;this.Target=null;this.OptionalObject=null;this.OptionalObject2=null;this.ContextHandle={};this.EventMagnitude=0;
   this.InstigatorTags={GameplayTags:[],addTag(t){this.GameplayTags.push(t);}};this.TargetTags={GameplayTags:[]};}}};
 if(!options.noAdapter)context.localDamageFeedback=feed;
 context.global=context;vm.createContext(context);
 return {context,feed,delivered,order,report,local,mine,victim,pc,system,
  install:()=>JSON.parse(vm.runInContext(source,context)),
  state:()=>context.localCombatEvents};
}
const bodyHit={health:0,armor:-24,head:false,limb:false,kill:false},bodyTags=['Effect.Damage.Body','Item.Weapon.Pistol.SemiAuto','Effect.Asset.Weapon.Shot'];

test('contexts without a world answer Aux',()=>{
 const f=fixture();delete f.context.GWorld;
 assert.equal(vm.runInContext(source,f.context),'Aux');assert.equal(f.feed.onAnnounce,null);
});
test('refuses outside the standalone range, without the adapter, without its hook, and beside another consumer',()=>{
 let f=fixture();f.context.netMode=3;assert.throws(()=>f.install(),/Original standalone range required/);
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});assert.throws(()=>f.install(),/Original standalone range required/);
 f=fixture();f.context.Merged={};assert.throws(()=>f.install(),/Original standalone range required/);
 f=fixture({noAdapter:true});assert.throws(()=>f.install(),/Install the damage feedback adapter first/);
 f=fixture();f.feed.active=false;assert.throws(()=>f.install(),/Install the damage feedback adapter first/);
 f=fixture({noHook:true});assert.throws(()=>f.install(),/no consumer hook/);assert.equal('onAnnounce' in f.feed,false);
 f=fixture();const other=()=>{};f.feed.onAnnounce=other;assert.throws(()=>f.install(),/another consumer/);assert.equal(f.feed.onAnnounce,other);
 f=fixture({noSystem:true});assert.throws(()=>f.install(),/no event delivery call/);assert.equal(f.feed.onAnnounce,null);
 for(const g of [f])assert.equal(g.context.localCombatEvents==null,true);
});
test('an applied hit becomes one attacker event with the fields the listeners read',()=>{
 const f=fixture();const r=f.install();
 assert.deepEqual(r,{installed:true,reached:'player-state system',attached:true,tags:['GameplayEvent.PlayerDamaged.Attacker','GameplayEvent.PlayerKilled.Killer']});
 f.feed.announce(bodyHit,{tags:bodyTags});
 assert.equal(f.delivered.length,1);
 const {tag,payload}=f.delivered[0];
 assert.equal(tag.TagName,'GameplayEvent.PlayerDamaged.Attacker');assert.equal(payload.EventTag,tag,'delivered as (payload.EventTag, payload)');
 assert.equal(payload.Target,f.victim);assert.equal(payload.Instigator,f.mine);assert.equal(payload.EventMagnitude,-24);
 assert.deepEqual(plain(payload.InstigatorTags.GameplayTags.map(t=>t.TagName)),bodyTags);
 assert.deepEqual(plain(payload.ContextHandle),{},'left as the game made it');assert.equal(payload.OptionalObject,null);assert.deepEqual(plain(payload.TargetTags.GameplayTags),[]);
 assert.deepEqual(plain(f.report.get(f.victim).damageDealt),[{gameTime:10,value:-24,weapon:'Item.Weapon.Pistol.SemiAuto',location:1,killShot:false}]);
 const s=f.state().report();
 assert.deepEqual([s.seen,s.damageSent,s.killSent,s.tagsAsked,s.tagsPlaced,s.noAmount,s.tagsFromFlags],[1,1,0,3,3,0,0]);
 assert.deepEqual(plain(s.answers),[1]);assert.equal(s.attached,true);assert.deepEqual(plain(s.errors),[]);
});
test('a kill sends the attacker event, then the killer event with only tag and target; the kill count is not touched',()=>{
 const f=fixture();f.install();
 f.victim.health=0;
 f.feed.announce({health:-100,armor:-12,head:true,limb:false,kill:true},{tags:['Effect.Damage.Head','Weapon.Pistol']});
 assert.deepEqual(f.order,['GameplayEvent.PlayerDamaged.Attacker','GameplayEvent.PlayerKilled.Killer']);
 assert.equal(f.delivered[0].payload.EventMagnitude,-112);
 const killed=f.delivered[1].payload;
 assert.equal(killed.EventTag.TagName,'GameplayEvent.PlayerKilled.Killer');assert.equal(killed.Target,f.victim);
 assert.equal(killed.Instigator,null);assert.equal(killed.EventMagnitude,0);assert.deepEqual(plain(killed.InstigatorTags.GameplayTags),[]);
 assert.deepEqual(plain(f.report.get(f.victim).damageDealt),[{gameTime:10,value:-112,weapon:'Weapon.Pistol',location:0,killShot:true}]);
 assert.deepEqual(f.feed.errors,[],'nothing threw, so nothing wrote the kill count');
 const s=f.state().report();assert.deepEqual([s.damageSent,s.killSent],[1,1]);assert.deepEqual(plain(s.recent.map(x=>[x.amount,x.kill,x.damage,x.killed])),[[-112,true,true,true]]);
});
test('armour gained is not counted as damage, and a hit that took nothing sends nothing',()=>{
 const f=fixture();f.install();
 f.feed.announce({health:-10,armor:5,head:false,limb:true,kill:false},{tags:['Effect.Damage.Limb']});
 assert.equal(f.delivered[0].payload.EventMagnitude,-10);
 f.feed.announce({health:0,armor:0,head:false,limb:false,kill:false},{tags:[]});
 assert.equal(f.delivered.length,1);assert.equal(f.state().report().noAmount,1);
});
test('an adapter that passes no tag names gives only the recorded location, and says so',()=>{
 const f=fixture();f.install();
 f.feed.announce({health:-30,armor:0,head:true,limb:false,kill:false},undefined);
 f.feed.announce({health:-30,armor:0,head:false,limb:false,kill:false},{});
 assert.deepEqual(plain(f.delivered.map(d=>d.payload.InstigatorTags.GameplayTags.map(t=>t.TagName))),[['Effect.Damage.Head'],[]]);
 assert.equal(f.state().report().tagsFromFlags,2);
});
test('a delivery that throws is recorded and never reaches the adapter',()=>{
 const f=fixture({deliveryThrows:true});f.install();
 f.feed.announce({health:-100,armor:0,head:false,limb:false,kill:true},{tags:bodyTags});
 assert.deepEqual(f.feed.errors,[]);
 const s=f.state().report();
 assert.deepEqual([s.seen,s.damageSent,s.killSent],[1,0,0]);assert.equal(s.errors.length,2);assert.match(s.errors[0],/damage event: Error: delivery refused/);assert.match(s.errors[1],/kill event/);
});
test('nothing is sent once the session is no longer the standalone range',()=>{
 const f=fixture();f.install();
 f.context.currentController={};f.feed.announce(bodyHit,{tags:bodyTags});
 f.context.currentController=f.pc;f.context.netMode=3;f.feed.announce(bodyHit,{tags:bodyTags});
 assert.equal(f.delivered.length,0);assert.equal(f.state().report().seen,0);
});
test('installing twice keeps one consumer; dispose removes everything and only its own hook',()=>{
 const f=fixture();f.install();
 const consumer=f.feed.onAnnounce,state=f.state();
 assert.deepEqual(f.install(),{installed:true,alreadyInstalled:true});assert.equal(f.feed.onAnnounce,consumer);assert.equal(f.state(),state);
 state.dispose();
 assert.equal(f.feed.onAnnounce,null);assert.equal(f.context.localCombatEvents,null);assert.equal(state.active,false);
 f.feed.announce(bodyHit,{tags:bodyTags});assert.equal(f.delivered.length,0);
 // A consumer that somebody else put there afterwards is not removed by a second dispose.
 const other=()=>{};f.feed.onAnnounce=other;state.dispose();assert.equal(f.feed.onAnnounce,other);
});
test('a reinstalled adapter leaves the candidate detached, and it reports that',()=>{
 const f=fixture();f.install();
 f.context.localDamageFeedback={active:true,controller:f.pc,onAnnounce:null};
 assert.equal(f.state().report().attached,false);
 assert.equal(f.install().attached,true,'sending the file again attaches to the new adapter');
 assert.equal(typeof f.context.localDamageFeedback.onAnnounce,'function');assert.equal(f.feed.onAnnounce,null,'and lets go of the old one');
});
