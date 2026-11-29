'use strict';
// Offline check of mod/candidate/victim-events.js against a stand-in for the
// game and a fake of the damage-feedback adapter's consumer hook
// (state.onAnnounce(entry, owned, victim, hit), with hit.tags), as
// mod/candidate/damage-feedback-v4.js calls it. The player-state listener used
// here is a restatement of bundle lines 204580-204616 (the part that runs for a
// victim who is not the local view player), not the game's code. This proves
// what the candidate broadcasts, on which delegate and with which payload, and
// that its own counting listener sees the game's next step; it cannot say
// whether anything in the running game (a Blueprint) reacts to it.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/candidate/victim-events.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));

// A multicast delegate as script sees it: Add gives a handle, Remove takes it, Broadcast calls every listener.
function delegate(){
 const bound=new Map();let next=1;
 return {bound,Add(f){const h=next++;bound.set(h,f);return h;},Remove(h){bound.delete(h);},IsBound(){return bound.size>0;},
  Broadcast(...args){for(const f of Array.from(bound.values()))f(...args);}};
}
function fixture(options={}){
 const local={toString:()=>'[BP_SpectrePlayerState_C_1]',EventReceived:delegate()};
 const dummystate={toString:()=>'[BP_SpectrePlayerState_C_2]',EventReceived:delegate()};
 const mine={toString:()=>'[BP_SpectreAvatarState_C_10]',getPlayerState:()=>local,GetOwner:()=>local};
 const pawnof=name=>({toString:()=>`[${name} - <<ASpectrePlayerPawn>>]`,OnTakeAnyDamage:delegate()});
 let pawn=pawnof('BP_Spectre_Bot_ShootingRange_Dummy_C_1');
 const victim={toString:()=>'[BP_SpectreAvatarState_C_20]',getPlayerState:()=>options.noPlayerState?null:dummystate,GetOwner:()=>options.noPlayerState?null:dummystate,getPawn:()=>pawn};
 const damagecalls=[],gamecalls=[];
 // Restated from bundle 204580-204616, the branch for a victim who is not the local view player.
 const gamelistener=(EventTag,Payload)=>{
  gamecalls.push({tag:EventTag.TagName,payload:Payload});
  if(EventTag.matches('GameplayEvent.PlayerDamaged')){
   const avatar=context.ASpectreAvatarState.Cast(Payload.Target);
   if(!avatar)throw Error('assert');
   const p=avatar.getPawn();
   if(p)p.OnTakeAnyDamage.Broadcast(p,Payload.EventMagnitude,'default-damage-type',undefined,Payload.Instigator);
  }
 };
 if(!options.noGameListener)dummystate.EventReceived.Add(gamelistener);
 const pc={PlayerState:local,toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]'};
 const feed={active:true,version:4,controller:pc,onAnnounce:null,errors:[],
  announce(entry,hit){if(typeof this.onAnnounce==='function'){try{this.onAnnounce(entry,mine,victim,hit);}catch(e){this.errors.push(String(e));}}}};
 if(options.noHook){delete feed.onAnnounce;feed.version=3;}
 const marks=[];
 const context={GWorld:{},LocalRangeController:pc,JSON,Date,Object,Array,String,Error,Math,Number,
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController},currentController:pc,
  ASpectreAvatarState:{Cast:o=>o===victim||o===mine?o:null},
  ASpectrePlayerState:{Cast:o=>o===local||o===dummystate?o:null},
  FGameplayTag:class{constructor(){this.TagName='None';}matches(name){return this.TagName===name||this.TagName.startsWith(name+'.');}},
  FGameplayEventData:class{constructor(){this.EventTag=null;this.Instigator=null;this.Target=null;this.OptionalObject=null;this.OptionalObject2=null;this.ContextHandle={};this.EventMagnitude=0;
   this.InstigatorTags={GameplayTags:[],addTag(t){this.GameplayTags.push(t);}};this.TargetTags={GameplayTags:[]};}}};
 if(!options.noAdapter)context.localDamageFeedback=feed;
 if(options.capture)context.soundCapture={mark:t=>{marks.push(t);return true;}};
 context.global=context;vm.createContext(context);
 const run=word=>{context.scriptStageWord=word;const r=vm.runInContext(source,context);return r==='Aux'?r:JSON.parse(r);};
 return {context,feed,local,dummystate,mine,victim,pc,gamecalls,marks,run,
  pawn:()=>pawn,replacepawn:()=>{pawn=pawnof('BP_Spectre_Bot_ShootingRange_Dummy_C_2');return pawn;},
  state:()=>context.localVictimEvents};
}
const bodyhit={health:0,armor:-24,head:false,limb:false,kill:false},bodytags=['Effect.Damage.Body','Item.Weapon.Pistol.SemiAuto','Effect.Asset.Weapon.Shot'];

test('contexts without a world answer Aux',()=>{
 const f=fixture();delete f.context.GWorld;
 assert.equal(vm.runInContext(source,f.context),'Aux');assert.equal(f.feed.onAnnounce,null);
});
test('refuses, saying why, outside the standalone range, without the adapter, without its hook and beside another consumer',()=>{
 let f=fixture();f.context.netMode=3;assert.match(f.run('install').reason,/standalone range/);
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});assert.match(f.run('').reason,/standalone range/);
 f=fixture();f.context.Merged={};assert.match(f.run('install').reason,/standalone range/);
 f=fixture({noAdapter:true});assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture();f.feed.active=false;assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture({noHook:true});const r=f.run('install');assert.equal(r.installed,false);assert.match(r.reason,/version 3\) has no consumer hook/);assert.equal('onAnnounce' in f.feed,false);
 f=fixture();const other=()=>{};f.feed.onAnnounce=other;assert.match(f.run('install').reason,/already taken/);assert.equal(f.feed.onAnnounce,other);
 assert.equal(f.context.localVictimEvents,null);
 assert.match(f.run('dance').reason,/unknown word/);
});
test('an applied hit becomes one EventReceived broadcast on the victim player state, with the fields the listeners read',()=>{
 const f=fixture();
 assert.deepEqual(f.run('install'),{installed:true,version:1,attached:true,'adapter-version':4,tag:'GameplayEvent.PlayerDamaged.Victim'});
 assert.equal(f.context.scriptStageWord,'','the word is used once');
 const seen=[];f.local.EventReceived.Add((tag)=>seen.push(tag.TagName));
 f.feed.announce(bodyhit,{tags:bodytags});
 assert.equal(f.gamecalls.length,1);assert.deepEqual(seen,[],'nothing is sent to the shooter player state');
 const {tag,payload}=f.gamecalls[0];
 assert.equal(tag,'GameplayEvent.PlayerDamaged.Victim');
 assert.equal(payload.EventTag.TagName,'GameplayEvent.PlayerDamaged.Victim');
 assert.equal(payload.Target,f.victim);assert.equal(payload.Instigator,f.mine);assert.equal(payload.EventMagnitude,-24);
 assert.deepEqual(plain(payload.InstigatorTags.GameplayTags.map(t=>t.TagName)),bodytags);
 assert.deepEqual(plain(payload.ContextHandle),{},'left as the game made it');assert.equal(payload.OptionalObject,null);assert.deepEqual(plain(payload.TargetTags.GameplayTags),[]);
 const s=f.state().report();
 assert.deepEqual([s['hits-seen'],s['events-broadcast'],s['damage-heard'],s['damage-heard-elsewhere'],s['tags-asked'],s['tags-placed'],s['unbound-victims'],s['listening-pawns']],[1,1,1,0,3,3,0,1]);
 assert.deepEqual(plain(s.recent.map(r=>[r.amount,r.sent,r.heard,r['damage-passed'],r.bound])),[[-24,true,1,-24,true]]);
 assert.equal(s.attached,true);assert.deepEqual(plain(s.errors),[]);
});
test('health and armour lost add up; armour gained is not damage; a hit that took nothing sends nothing',()=>{
 const f=fixture();f.run('install');
 f.feed.announce({health:-100,armor:-12,head:true,limb:false,kill:true},{tags:['Effect.Damage.Head']});
 f.feed.announce({health:-10,armor:5,head:false,limb:true,kill:false},{tags:['Effect.Damage.Limb']});
 f.feed.announce({health:0,armor:0,head:false,limb:false,kill:false},{tags:[]});
 assert.deepEqual(f.gamecalls.map(c=>c.payload.EventMagnitude),[-112,-10]);
 const s=f.state().report();assert.equal(s['no-amount'],1);assert.equal(s['events-broadcast'],2);assert.equal(s.recent[0].kill,true);
});
test('a replaced dummy pawn gets its own counting listener; old ones are kept until dispose',()=>{
 const f=fixture();f.run('install');
 const first=f.pawn();f.feed.announce(bodyhit,{tags:bodytags});
 const second=f.replacepawn();f.feed.announce(bodyhit,{tags:bodytags});
 assert.equal(first.OnTakeAnyDamage.bound.size,1);assert.equal(second.OnTakeAnyDamage.bound.size,1);
 const s=f.state().report();assert.equal(s['damage-heard'],2);assert.equal(s['listening-pawns'],2);
 // Somebody else broadcasting on that pawn is counted apart.
 second.OnTakeAnyDamage.Broadcast(second,-5);
 assert.equal(f.state().report()['damage-heard-elsewhere'],1);
 f.run('remove');
 assert.equal(first.OnTakeAnyDamage.bound.size,0);assert.equal(second.OnTakeAnyDamage.bound.size,0);
});
test('without the game listener the broadcast still happens and nothing is heard; an unbound victim is counted',()=>{
 const f=fixture({noGameListener:true});f.run('install');
 f.feed.announce(bodyhit,{tags:bodytags});
 const s=f.state().report();
 assert.deepEqual([s['events-broadcast'],s['damage-heard'],s['unbound-victims']],[1,0,1]);
});
test('a victim without a player state is counted and nothing is sent',()=>{
 const f=fixture({noPlayerState:true});f.run('install');
 f.feed.announce(bodyhit,{tags:bodytags});
 const s=f.state().report();assert.deepEqual([s['hits-seen'],s['no-player-state'],s['events-broadcast']],[1,1,0]);
});
test('a broadcast that throws is recorded here and never reaches the adapter',()=>{
 const f=fixture();f.run('install');
 f.dummystate.EventReceived.Add(()=>{throw Error('listener failed');});
 f.feed.announce(bodyhit,{tags:bodytags});
 assert.deepEqual(f.feed.errors,[]);
 const s=f.state().report();assert.equal(s['events-broadcast'],0);assert.match(s.errors[0],/broadcast: Error: listener failed/);
});
test('an adapter that passes no tag names gives only the recorded location, and says so',()=>{
 const f=fixture();f.run('install');
 f.feed.announce({health:-30,armor:0,head:true,limb:false,kill:false},undefined);
 assert.deepEqual(plain(f.gamecalls[0].payload.InstigatorTags.GameplayTags.map(t=>t.TagName)),['Effect.Damage.Head']);
 assert.equal(f.state().report()['tags-from-flags'],1);
});
test('nothing is sent once the session is no longer the standalone range',()=>{
 const f=fixture();f.run('install');
 f.context.currentController={};f.feed.announce(bodyhit,{tags:bodytags});
 f.context.currentController=f.pc;f.context.netMode=3;f.feed.announce(bodyhit,{tags:bodytags});
 assert.equal(f.gamecalls.length,0);assert.equal(f.state().report()['hits-seen'],0);
});
test('an open sound recording gets a marker per hit',()=>{
 const f=fixture({capture:true});f.run('install');f.feed.announce(bodyhit,{tags:bodytags});
 assert.deepEqual(f.marks,['victim-event sent heard 1']);
});
test('report and remove words; installing twice keeps one consumer; dispose removes only its own hook',()=>{
 const f=fixture();
 assert.deepEqual(f.run('report'),{installed:false});
 assert.deepEqual(f.run('remove'),{disposed:false});
 f.run('install');
 const consumer=f.feed.onAnnounce,state=f.state();
 assert.deepEqual(f.run('install'),{installed:true,'already-installed':true});assert.equal(f.feed.onAnnounce,consumer);assert.equal(f.state(),state);
 assert.equal(f.run('report')['events-broadcast'],0);
 assert.deepEqual(f.run('remove'),{disposed:true});
 assert.equal(f.feed.onAnnounce,null);assert.equal(f.context.localVictimEvents,null);assert.equal(state.active,false);
 f.feed.announce(bodyhit,{tags:bodytags});assert.equal(f.gamecalls.length,0);
 const other=()=>{};f.feed.onAnnounce=other;state.dispose();assert.equal(f.feed.onAnnounce,other);
});
test('a reinstalled adapter leaves the candidate detached; sending the file again attaches to the new one',()=>{
 const f=fixture();f.run('install');
 f.context.localDamageFeedback={active:true,version:4,controller:f.pc,onAnnounce:null};
 assert.equal(f.state().report().attached,false);
 assert.equal(f.run('install').attached,true);
 assert.equal(typeof f.context.localDamageFeedback.onAnnounce,'function');assert.equal(f.feed.onAnnounce,null,'and lets go of the old one');
});

// With the real candidate adapter (mod/candidate/damage-feedback-v4.js) in front, driven by a
// restated order of the armour calculation's library calls: proves that the hook passes what this
// file reads (entry.health, entry.armor, entry.kill, hit.tags) and that the victim event follows
// the shooter's notification and the kill handler for the same hit.
const adaptersource=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/candidate/damage-feedback-v4.js'),'utf8');
function chained(){
 const order=[];let timers=[],nextid=1;
 const local={toString:()=>'[BP_SpectrePlayerState_C_1 - <<ASpectrePlayerState>>]',DidDamage:delegate(),EventReceived:delegate(),
  ClientNotifyDidDamage(owned,victim,info){order.push('notify');this.DidDamage.Broadcast(owned,victim,info);},GetNumKillsThisRound:()=>0};
 const dummystate={toString:()=>'[BP_SpectrePlayerState_C_2 - <<ASpectrePlayerState>>]',EventReceived:delegate(),BP_InformAboutKill(){order.push('kill');}};
 const pawn={toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_1 - <<ASpectrePlayerPawn>>]',OnTakeAnyDamage:delegate()};
 const mine={toString:()=>'[BP_SpectreAvatarState_C_10]',GetOwningPlayerState:()=>local,GetOwner:()=>local,getPlayerState:()=>local};
 const victim={hp:100,ar:50,toString:()=>'[BP_SpectreAvatarState_C_20]',GetOwningPlayerState:()=>dummystate,GetOwner:()=>dummystate,getPlayerState:()=>dummystate,
  getPawn:()=>pawn,getHealth(){return this.hp;},getArmor(){return this.ar;},IsLastLivingAvatar:()=>true};
 const pc={PlayerState:local,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const Calc={GetAbilitySystemComponent:(params,index)=>params.asc[index],AddModValueToExecutionOutput:()=>undefined,
  GetExecutionTags:params=>({GameplayTags:params.tags.map(TagName=>({TagName}))}),GetExecutionSourceEquippableItem:()=>null};
 const context={GWorld:{},LocalRangeController:pc,JSON,Date,Object,Array,String,Error,Math,Number,Map,Set,
  setTimeout:f=>{const id=nextid++;timers.push({id,f});return id;},clearTimeout:id=>{timers=timers.filter(t=>t.id!==id);},
  LibJavascript:{GetNetMode:()=>0},LibGameplay:{GetPlayerController:()=>pc},
  LibSpectreGameplay:{GetGameplayAttributeFromSet:(set,name)=>({AttributeName:name})},USpectreHealthSet:{},
  USpectreBaseGameplayEffectExecutionCalculation:Calc,
  ASpectreAvatarState:{Cast:o=>o===victim||o===mine?o:null},ASpectrePlayerState:{Cast:o=>o===local||o===dummystate?o:null},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;}},
  FGameplayTag:class{constructor(){this.TagName='None';}matches(name){return this.TagName===name||this.TagName.startsWith(name+'.');}},
  FGameplayEventData:class{constructor(){this.EventTag=null;this.Instigator=null;this.Target=null;this.EventMagnitude=0;this.InstigatorTags={GameplayTags:[],addTag(t){this.GameplayTags.push(t);}};}}};
 context.global=context;vm.createContext(context);
 local.DidDamage.Add(()=>order.push('did-damage'));
 dummystate.EventReceived.Add((EventTag,Payload)=>{
  order.push('event '+EventTag.TagName);
  if(EventTag.matches('GameplayEvent.PlayerDamaged')){const a=context.ASpectreAvatarState.Cast(Payload.Target);const p=a.getPawn();if(p)p.OnTakeAnyDamage.Broadcast(p,Payload.EventMagnitude,null,undefined,Payload.Instigator);}
 });
 const send=(file,word)=>{context.scriptStageWord=word;return JSON.parse(vm.runInContext(file,context));};
 // One damage application as the armour calculation makes it, then what the game applied, then the next tick.
 const shoot=(armor,health,tags)=>{
  const params={asc:[{OwnerActor:mine},{OwnerActor:victim}],tags};
  Calc.GetAbilitySystemComponent(params,0);Calc.GetAbilitySystemComponent(params,1);
  Calc.AddModValueToExecutionOutput({AttributeName:'Armor'},{},0,armor);
  Calc.AddModValueToExecutionOutput({AttributeName:'Health'},{},0,health);
  victim.ar=Math.max(0,victim.ar+armor);victim.hp=Math.max(0,victim.hp+health);
  const due=timers;timers=[];for(const t of due)t.f();
 };
 return {context,order,pawn,local,dummystate,send,shoot};
}
test('behind the real v4 adapter: one victim event per announced hit, after the shooter is told, with the real amounts and tags',()=>{
 const f=chained();
 assert.equal(f.send(adaptersource,'').hooked,true);
 assert.equal(f.send(source,'install').attached,true);
 const tags=['Effect.Damage.Body','Item.Weapon.Pistol.SemiAuto'];
 f.shoot(-24,0,tags);
 f.shoot(-26,0,tags);
 f.shoot(0,-100,['Effect.Damage.Head','Item.Weapon.Pistol.SemiAuto']);
 assert.deepEqual(f.order,['notify','did-damage','event GameplayEvent.PlayerDamaged.Victim','notify','did-damage','event GameplayEvent.PlayerDamaged.Victim',
  'notify','did-damage','kill','event GameplayEvent.PlayerDamaged.Victim']);
 const adapter=f.context.localDamageFeedback.report(),mine=f.context.localVictimEvents.report();
 assert.equal(adapter.sent,3);assert.deepEqual(plain(adapter.errors),[]);
 assert.deepEqual([mine['hits-seen'],mine['events-broadcast'],mine['damage-heard'],mine['damage-heard-elsewhere'],mine['tags-from-flags'],mine['tags-placed']],[3,3,3,0,0,6]);
 assert.deepEqual(plain(mine.recent.map(r=>[r.amount,r.kill,r['damage-passed']])),[[-24,false,-24],[-26,false,-26],[-100,true,-100]]);
 // The range's leave handler disposes the adapter: the candidate is then detached and receives nothing.
 f.context.localDamageFeedback.dispose();
 assert.equal(f.context.localVictimEvents.report().attached,false);
 f.send(source,'remove');assert.equal(f.pawn.OnTakeAnyDamage.bound.size,0);
});
