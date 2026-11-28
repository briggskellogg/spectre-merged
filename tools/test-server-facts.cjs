'use strict';
// Offline check of the server-facts probe pair (server-facts.js arms,
// server-facts-collect.js collects) against a small stand-in for the game.
// It proves the probe's bookkeeping: that a wrapped function is called with the
// same `this` and arguments and its result (or its error) comes back unchanged,
// that collect takes every wrapper and listener out, and that the probe refuses
// outside the standalone range. It cannot say whether the running game lets
// these functions be replaced, or whether native code would call a replacement.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const find=name=>[path.join(__dirname,name),path.join(__dirname,'..','mod','probe',name)].find(p=>fs.existsSync(p));
const armSource=fs.readFileSync(find('server-facts.js'),'utf8'),collectSource=fs.readFileSync(find('server-facts-collect.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));

function fixture(options={}){
 const log=[];
 class Delegate{constructor(){this.listeners=new Map();this.next=1;}Add(f){const h=this.next++;this.listeners.set(h,f);return h;}Remove(h){this.listeners.delete(h);}fire(...a){for(const f of [...this.listeners.values()])f(...a);}}
 class System{constructor(tags,items){this.tags=tags;this.ActivatableAbilities={Items:items||[]};}HasMatchingGameplayTag(tag){return this.tags.includes(tag.TagName);}}
 class PlayerState{
  constructor(name,team){this.name=name;this.team=team;this.EventReceived=new Delegate();this.avatars=[];this.kills=0;this.system=new System([]);}
  toString(){return `[${this.name} - <<ASpectrePlayerState>>]`;}
  BP_HandleKill(victim,avatar,points){log.push({f:'handle-kill',on:this,args:[victim,avatar,points]});if(options.assertingKillHandler)throw Error('Assertion failed');return 'handled';}
  OnPawnDeath(pawn){log.push({f:'pawn-death',on:this,args:[pawn]});return 7;}
  GetNumKillsThisRound(){return this.kills;}
  GetAvatarStates(){return this.avatars;} getValidAvatarStates(){return this.avatars;} getAvatarPawns(){return this.avatars.map(a=>a.pawn);}
  GetTeamNum(){return this.team;} HasAuthority(){return true;}
  GetSpectrePlayerStateAbilitySystemComponent(){return this.system;} K2_GetAbilitySystemComponent(){return this.system;}
 }
 Object.defineProperty(PlayerState.prototype,'NumKillsThisRound',{configurable:true,enumerable:true,
  get(){return this.kills;},set(v){if(!options.countReadOnly)this.kills=v;}});
 class Avatar{
  constructor(name,owner,tags){this.name=name;this.owner=owner;this.health=100;this.armor=50;this.system=new System(tags||[]);owner.avatars.push(this);
   this.pawn={AvatarState:this,bIsDead:false,GetTeamNum:()=>owner.team,GetSpectreAbilitySystemComponent:()=>this.system,toString:()=>`[${name}_Pawn]`};}
  toString(){return `[${this.name} - <<ASpectreAvatarState>>]`;}
  AddOutgoingDamage(to,amount){log.push({f:'outgoing',on:this,args:[to,amount]});return amount*2;}
  AddIncomingDamage(from,amount){log.push({f:'incoming',on:this,args:[from,amount]});}
  GetOwningPlayerState(){return this.owner;} getHealth(){return this.health;} getArmor(){return this.armor;} IsAlive(){return this.health>0;}
  GetSpectreAbilitySystemComponent(){return this.system;}
 }
 class GameMode{
  constructor(){this.bCanRecycleExistingAvatars=true;this.bShouldDestroyAndTearOffPawnsOnDeath=false;}
  toString(){return '[BP_ShootingRangeGameMode_C_0]';}
  ReceiveKilled(killer,victim,causer){log.push({f:'received-killed',on:this,args:[killer,victim,causer]});return 'mode result';}
  ProcessKillScore(...args){log.push({f:'kill-score',on:this,args});}
  GetMatchState(){return 'InProgress';}
 }
 const local=new PlayerState('BP_SpectrePlayerState_C_1',0),botState=new PlayerState('BP_SpectrePlayerState_C_2',1);
 const mine=new Avatar('BP_SpectreAvatarState_C_10',local,[]),theirs=new Avatar('BP_SpectreAvatarState_C_20',botState,options.demigod===false?[]:['Cheat.UnlimitedHealth']);
 const reportHolder={toString:()=>'[JSGA_EventListenerDelegate_C_3]',combatReportMap:new Map()};
 local.system.ActivatableAbilities.Items.push({'^AAhandle':5,'^AAinstances':[reportHolder],Ability:{toString:()=>'[Default__JSGA_EventListenerDelegate_C]',combatReportMap:new Map()}});
 const body=mine.pawn;body.K2_GetActorLocation=()=>({X:0,Y:0,Z:0});
 const dummy=theirs.pawn;dummy.toString=()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>]';
 const mode=new GameMode();
 const gameState={toString:()=>'[BP_ShootingRangeGameState_C_0]',RoundState:4,PlayerArray:options.unlistedDummy?[local]:[local,botState],
  GetRoundState(){return this.RoundState;},HasCombatStarted(){return this.RoundState===4||this.RoundState===5;},GetMaxAvatarsPerPlayer:()=>2,getPlayerStates(){return this.PlayerArray.slice();}};
 const pc={PlayerState:local,K2_GetPawn:()=>body,SetAbilityInputAllowed(){},toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]'};
 if(options.sealed){Object.freeze(PlayerState.prototype);Object.freeze(GameMode.prototype);Object.freeze(Avatar.prototype);}
 const context={GWorld:{},LocalRangeController:pc,JSON,Date,Object,Array,String,Error,Map,Math,
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetAllActorsOfClass:()=>({OutActors:options.noDummy?[body]:[body,dummy]}),GetGameMode:()=>mode,GetGameState:()=>gameState},
  ASpectrePlayerPawn:class{},AActor:class{},FGameplayTag:class{constructor(){this.TagName='None';}}};
 context.global=context;vm.createContext(context);
 const originals={handleKill:PlayerState.prototype.BP_HandleKill,pawnDeath:PlayerState.prototype.OnPawnDeath,outgoing:Avatar.prototype.AddOutgoingDamage,incoming:Avatar.prototype.AddIncomingDamage,
  receiveKilled:GameMode.prototype.ReceiveKilled,killScore:GameMode.prototype.ProcessKillScore};
 const untouched=()=>PlayerState.prototype.BP_HandleKill===originals.handleKill&&PlayerState.prototype.OnPawnDeath===originals.pawnDeath&&Avatar.prototype.AddOutgoingDamage===originals.outgoing&&
  Avatar.prototype.AddIncomingDamage===originals.incoming&&GameMode.prototype.ReceiveKilled===originals.receiveKilled&&GameMode.prototype.ProcessKillScore===originals.killScore&&
  [local,botState,mine,theirs,mode].every(o=>!['BP_HandleKill','OnPawnDeath','AddOutgoingDamage','AddIncomingDamage','ReceiveKilled','ProcessKillScore'].some(n=>Object.prototype.hasOwnProperty.call(o,n)));
 const run=source=>{const text=vm.runInContext(source,context);return text==='Aux'?text:JSON.parse(text);};
 return {context,log,local,botState,mine,theirs,mode,gameState,dummy,reportHolder,PlayerState,Avatar,GameMode,originals,untouched,
  arm:()=>run(armSource),collect:()=>run(collectSource)};
}

test('contexts without a world answer Aux and touch nothing',()=>{
 const f=fixture();delete f.context.GWorld;
 assert.equal(f.arm(),'Aux');assert.equal(f.collect(),'Aux');
 assert.equal(f.context.probeServer,undefined);assert.ok(f.untouched());
});
test('arm records the facts it was asked for',()=>{
 const f=fixture();const r=f.arm();
 assert.equal(r.armed,true);assert.deepEqual(r.errors,[]);
 const b=r.before;
 assert.match(b.mode.name,/ShootingRangeGameMode/);assert.equal(b.mode.matchState,'InProgress');
 assert.equal(b.mode.functions.ReceiveKilled,'function');
 assert.match(b.state.name,/GameState/);assert.equal(b.state.roundState,4);assert.equal(b.state.combatStarted,true);assert.equal(b.state.maxAvatarsPerPlayer,2);
 assert.equal(b.local.avatarStates,1);
 assert.equal(b.abilityInput.types.SetAbilityInputAllowed,'function');assert.equal(b.abilityInput.types.IsAbilityInputAllowed,'undefined');
 assert.equal(b.dummy.unlimitedHealth,true);assert.equal(b.dummy.unlimitedArmor,false);assert.equal(b.dummy.ownUnlimitedHealth,false);
 assert.equal(b.dummy.inPlayerArray,true);assert.equal(b.dummy.inListedPlayerStates,true);
 assert.deepEqual(b.kills,{getter:0,property:0});
 assert.deepEqual(b.killWrite,{tried:true,first:0,afterWrite:1,getterAfterWrite:1,afterRestore:0,sticks:true,getterFollows:true,restored:true});
 assert.equal(f.local.kills,0,'the count is back where it was');
 assert.equal(b.report.maps.length,2);
 assert.deepEqual(b.report.maps.map(m=>[m.where,m.size]),[['player-state system, a live instance',0],['player-state system, the granted class object',0]]);
 assert.equal(f.context.probeServer.done,false);
});
test('a count that script cannot write, a dummy outside the player list and no demigod tag are reported as such',()=>{
 const f=fixture({countReadOnly:true,unlistedDummy:true,demigod:false});const b=f.arm().before;
 assert.equal(b.killWrite.sticks,false);assert.equal(b.killWrite.restored,true);
 assert.equal(b.dummy.inPlayerArray,false);assert.equal(b.dummy.inListedPlayerStates,false);assert.equal(b.dummy.unlimitedHealth,false);
});
test('wrappers pass every call through unchanged and count it by caller',()=>{
 const f=fixture();const r=f.arm();
 assert.equal(r.calls['game-mode ReceiveKilled'].state,'wrapped');
 assert.equal(r.calls['local-state BP_HandleKill'].state,'wrapped');
 assert.match(r.calls['dummy-state BP_HandleKill'].state,/shares the wrapper of: local-state BP_HandleKill/);
 assert.match(r.calls['dummy-avatar AddIncomingDamage'].state,/shares the wrapper of: own-avatar AddIncomingDamage/);
 assert.notEqual(f.PlayerState.prototype.BP_HandleKill,f.originals.handleKill,'the wrapper is in place');
 const a={},b={},c={};
 assert.equal(f.mode.ReceiveKilled(a,b,c),'mode result');
 assert.equal(f.mode.ProcessKillScore(1,2,3,4,5),undefined);
 assert.equal(f.local.BP_HandleKill(a,b,100),'handled');
 assert.equal(f.botState.BP_HandleKill(c,b,50),'handled');
 assert.equal(f.botState.OnPawnDeath(f.dummy),7);
 assert.equal(f.mine.AddOutgoingDamage(f.theirs,25),50);
 assert.equal(f.theirs.AddIncomingDamage(f.mine,25),undefined);
 assert.deepEqual(f.log.map(l=>[l.f,l.on]),[['received-killed',f.mode],['kill-score',f.mode],['handle-kill',f.local],['handle-kill',f.botState],['pawn-death',f.botState],['outgoing',f.mine],['incoming',f.theirs]]);
 assert.deepEqual(f.log[0].args,[a,b,c]);for(let i=0;i<3;i++)assert.equal(f.log[0].args[i],[a,b,c][i]);
 assert.deepEqual(f.log[1].args,[1,2,3,4,5]);assert.deepEqual(f.log[3].args,[c,b,50]);assert.equal(f.log[5].args[0],f.theirs);
 const calls=plain(f.context.probeServer.during.calls);
 assert.equal(calls['game-mode ReceiveKilled'].count,1);assert.deepEqual(calls['game-mode ReceiveKilled'].by,{'game-mode':1});
 assert.equal(calls['local-state BP_HandleKill'].count,2);assert.deepEqual(calls['local-state BP_HandleKill'].by,{'local-state':1,'dummy-state':1});
 assert.deepEqual(calls['local-state OnPawnDeath'].by,{'dummy-state':1});
 assert.deepEqual(calls['own-avatar AddOutgoingDamage'].by,{'own-avatar':1});assert.deepEqual(calls['own-avatar AddIncomingDamage'].by,{'dummy-avatar':1});
});
test('an original that throws still throws through the wrapper, and is counted',()=>{
 const f=fixture({assertingKillHandler:true});f.arm();
 assert.throws(()=>f.botState.BP_HandleKill(1,2,3),/Assertion failed/);
 assert.equal(f.context.probeServer.during.calls['local-state BP_HandleKill'].count,1);
});
test('events on both player states are listed with their tag names',()=>{
 const f=fixture();const r=f.arm();
 assert.deepEqual(r.listeners,{'local-state':'bound','dummy-state':'bound'});
 f.local.EventReceived.fire({TagName:'GameplayEvent.PlayerDamaged.Attacker'},{EventMagnitude:-24,Target:f.theirs,Instigator:f.mine,InstigatorTags:{GameplayTags:[{TagName:'Effect.Damage.Body'}]}});
 f.botState.EventReceived.fire({TagName:'GameplayEvent.Died'},{});
 const events=plain(f.context.probeServer.during.events);
 assert.deepEqual(events.map(e=>[e.on,e.tag,e.amount]),[['local-state','GameplayEvent.PlayerDamaged.Attacker',-24],['dummy-state','GameplayEvent.Died',null]]);
 assert.deepEqual(events[0].tags,['Effect.Damage.Body']);assert.match(events[0].to,/AvatarState_C_20/);
});
test('collect returns the counts, reads again, and removes every wrapper and listener',()=>{
 const f=fixture();f.arm();
 f.mode.ReceiveKilled(1,2,3);f.local.kills=1;f.theirs.health=0;f.dummy.bIsDead=true;
 f.reportHolder.combatReportMap.set('guid-20',{damageDealt:[{value:-150,location:1,killShot:true}],damageTaken:[]});
 const polled=JSON.parse(JSON.stringify(f.context.probeServer));
 assert.equal(polled.done,false);assert.equal(polled.finish,undefined,'what the runner polls holds no functions or game objects');
 const r=f.collect();
 assert.equal(r.collected,true);assert.deepEqual(r.errors,[]);
 assert.equal(r.during.calls['game-mode ReceiveKilled'].count,1);
 assert.deepEqual(r.after.kills,{getter:1,property:1});
 assert.equal(r.after.dummy.alive,false);assert.equal(r.after.dummy.pawnDead,true);
 assert.deepEqual(r.after.report.maps[0].entries,[{guid:'guid-20',dealt:1,taken:0,dealtSum:-150,dealtKill:true,places:[1]}]);
 assert.deepEqual(r.after.removed,{wrappers:6,left:[],listeners:2});
 assert.ok(f.untouched(),'every function is the original again and nothing is left on the objects');
 assert.equal(f.local.EventReceived.listeners.size,0);assert.equal(f.botState.EventReceived.listeners.size,0);
 assert.equal(f.context.probeServer.done,true);
 f.mode.ReceiveKilled(1,2,3);
 assert.equal(f.context.probeServer.during.calls['game-mode ReceiveKilled'].count,1,'nothing is counted after collect');
 const again=f.collect();assert.equal(again.collected,false);assert.equal(again.again,true);assert.deepEqual(again.after.removed,r.after.removed);
 assert.equal(f.arm().armed,true,'a finished probe can be armed again');
});
test('collect leaves alone a function somebody else replaced in the meantime',()=>{
 const f=fixture();f.arm();
 const foreign=function(){};f.GameMode.prototype.ReceiveKilled=foreign;
 const r=f.collect();
 assert.equal(f.GameMode.prototype.ReceiveKilled,foreign);
 assert.equal(r.after.removed.wrappers,6);assert.deepEqual(r.after.removed.left,[]);
});
test('functions that cannot be replaced are reported and nothing is left behind',()=>{
 const f=fixture({sealed:true});const r=f.arm();
 for(const key of ['game-mode ReceiveKilled','game-mode ProcessKillScore','local-state BP_HandleKill','local-state OnPawnDeath','own-avatar AddOutgoingDamage','own-avatar AddIncomingDamage'])
  assert.equal(r.calls[key].state,'could not be replaced from script',key);
 assert.equal(f.mode.ReceiveKilled(1,2,3),'mode result');
 assert.deepEqual(f.collect().after.removed,{wrappers:0,left:[],listeners:2});assert.ok(f.untouched());
});
test('a range without a dummy still arms and says so',()=>{
 const f=fixture({noDummy:true});const r=f.arm();
 assert.equal(r.armed,true);assert.equal(r.before.dummy,null);
 assert.equal(r.calls['dummy-state BP_HandleKill'].state,'no object');assert.equal(r.calls['local-state BP_HandleKill'].state,'wrapped');
 assert.equal(f.collect().after.removed.left.length,0);assert.ok(f.untouched());
});
test('refuses outside the standalone range, in the merged prototype, and twice at once',()=>{
 let f=fixture();f.context.netMode=3;
 assert.match(f.arm().error,/Original standalone range required/);assert.ok(f.untouched());assert.equal(f.context.probeServer,undefined);
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});
 assert.match(f.arm().error,/Original standalone range required/);assert.ok(f.untouched());
 f=fixture();f.context.Merged={};
 assert.match(f.arm().error,/Original standalone range required/);assert.ok(f.untouched());assert.equal(f.local.EventReceived.listeners.size,0);
 f=fixture();assert.equal(f.arm().armed,true);
 assert.match(f.arm().error,/already armed/);
 assert.equal(f.collect().after.removed.wrappers,6);assert.ok(f.untouched());
 f=fixture();assert.match(f.collect().error,/No server-facts probe was armed/);
});
