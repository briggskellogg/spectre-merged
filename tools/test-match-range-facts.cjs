'use strict';
// Offline check of mod/probe/match-range-facts.js on stand-ins: the player's two bodies
// and controller, the range dummy with an AI controller, its brain and its spawner, the
// game mode and state, the class loader, the script library's object list and the asset
// registry. It shows the word handling, a full reading, that nothing is written and no
// function that changes anything is called, and that each break below leaves
// 'error: ...' (or a stated reason) in its own cell only and never stops the probe.
// ENV MATCH_RANGE_FACTS=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.MATCH_RANGE_FACTS||path.join(root,'mod/probe/match-range-facts.js'),'utf8');

function klass(label,parents){
 const k=function(){};k.label=label;k.toString=()=>'['+label+']';
 k.Cast=o=>o&&Array.isArray(o.__is)&&o.__is.includes(label)?o:null;
 return k;
}
function fixture(opt={}){
 const writes=[],calls=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;}});
 let clock=5000000;
 const forbidden=label=>function(){calls.push(label);};
 const cls={};
 for(const n of ['APawn','ASpectrePlayerPawn','AAIController','ASpectreAIController','APlayerController','UBehaviorTreeComponent','UBehaviorTree','UBlackboardData',
  'UCharacterMovementComponent','UPawnMovementComponent','UNavMovementComponent','UMovementComponent','UActorComponent','UFloatingPawnMovement','UProjectileMovementComponent'])cls[n]=klass(n);
 const obj=(label,is,extra)=>guard(label,Object.assign({toString:()=>'['+label+' - <<'+(is[0]||'UObject')+'>>]',__is:is,GetClass:()=>({toString:()=>'['+label.replace(/_\d+$/,'')+']'})},extra||{}));
 const movement=obj('SpectreMovementComponent_0',['UPawnMovementComponent','UNavMovementComponent','UMovementComponent','UActorComponent']);
 const tree=obj('BT_Bot_0',['UBehaviorTree']),board=obj('BB_Bot_0',['UBlackboardData']);
 const brain=obj('BehaviorTreeComponent_0',['UBehaviorTreeComponent','UActorComponent'],{IsRunning:()=>false,StopLogic:forbidden('StopLogic'),TreeAsset:tree});
 const dummyPs=obj('BP_SpectrePlayerState_C_2',['APlayerState'],{GetTeamNum:()=>1,bIsABot:true,GetPlayerName:()=>'Bot 1'});
 const localPs=obj('BP_ShootingRangePlayerState_C_1',['APlayerState'],{GetTeamNum:()=>0,bIsABot:false,GetPlayerName:()=>'Player'});
 const ability=n=>({ReplicatedInstances:[{toString:()=>'['+n+'_0 - <<UGameplayAbility>>]'}],Ability:null});
 const asc=list=>({ActivatableAbilities:{Items:list.map(ability)}});
 const aiCtrl=obj('BP_Spectre_AI_Controller_C_0',['AAIController','ASpectreAIController'],{BrainComponent:brain,Blackboard:obj('BlackboardComponent_0',['UActorComponent']),
  GetMoveStatus:()=>0,GetPathFollowingComponent:()=>obj('PathFollowingComponent_0',['UActorComponent']),PlayerState:dummyPs,
  DefaultTree:tree,MoveToLocation:forbidden('MoveToLocation'),StopMovement:forbidden('StopMovement'),Possess:forbidden('Possess')});
 const proxy=(input)=>({toString:()=>'[FixedTickInputProxy]',FixedTickInput:input});
 const input=obj('FixedTickInputComponent_0',['UActorComponent']);
 const pc=obj('BP_ShootingRangeController_C_1',['APlayerController'],{FixedTickInputComponent:input,PlayerState:localPs,Possess:forbidden('pc Possess')});
 const at=(x,y,z)=>()=>({X:x,Y:y,Z:z});
 const pawn=(label,extra)=>obj(label,['APawn','ASpectrePlayerPawn'],Object.assign({GetLocalRole:()=>2,HasAuthority:()=>false,GetTeamNum:()=>0,IsAlive:()=>true,
  HasFixedTickAuthority:()=>true,Controller:null,GetController:()=>null,AIControllerClass:{toString:()=>'[AIController]'},PlayerState:null,
  GetOwningPlayerState:()=>localPs,FixedTickInputProxy:proxy(null),K2_GetActorLocation:at(0,0,90),GetVelocity:at(0,0,0),SpectreMovement:movement,
  GetSpectreAbilitySystemComponent:()=>asc(['GA_Swap_C','GA_Jump_C'])},extra));
 const human=pawn('BP_Spectre_Pawn_FT_C_1',{Controller:pc,GetController:()=>pc,PlayerState:localPs,FixedTickInputProxy:proxy(input),K2_GetActorLocation:at(1200,40,90)});
 const other=pawn('BP_Spectre_Pawn_FT_C_2',{K2_GetActorLocation:at(-300,0,90)});
 const spawner=obj('BP_ShootingRange_BotSpawn26_2',['AActor'],{bMoveBots:false,bShouldStrafe:false,bHasSpawned:true,bAllowBotDeath:true,
  ButtonEnableMovement:null,ButtonEnableStrafe:null,SetShouldMove:forbidden('SetShouldMove'),SetShouldStrafe:forbidden('SetShouldStrafe'),
  PatrolPoints:[{toString:()=>'[TargetPoint_1 - <<ATargetPoint>>]'},{toString:()=>'[TargetPoint_2 - <<ATargetPoint>>]'}]});
 const dummy=pawn('BP_Spectre_Bot_ShootingRange_Dummy_C_7',{GetLocalRole:()=>3,HasAuthority:()=>true,GetTeamNum:()=>1,Controller:aiCtrl,GetController:()=>aiCtrl,
  PlayerState:dummyPs,GetOwningPlayerState:()=>dummyPs,K2_GetActorLocation:at(1600,40,90),Spawner:spawner,GetSpectreAbilitySystemComponent:()=>asc(['GA_Jump_C'])});
 localPs.GetNextUncontrolledAvatar=()=>({toString:()=>'[BP_SpectreAvatarState_C_2 - <<ASpectreAvatarState>>]'});
 localPs.getAvatarPawns=()=>[human,other];
 pc.K2_GetPawn=()=>human;
 aiCtrl.K2_GetPawn=()=>dummy;
 const gs=obj('BP_ShootingRangeGameState_C_0',['AGameStateBase'],{PlayerArray:[localPs,dummyPs]});
 const gm=obj('BP_ShootingRangeGameMode_C_0',['AGameModeBase'],{GetMinPlayers:()=>1,MinPlayers:6,MaxPlayers:6,MinPlayersForPIE:1,NumPlayers:1,GetNumPlayers:()=>1,NumBots:1,MaxBots:1,
  GetMatchState:()=>'InProgress',GetRoundState:()=>4,PlayerControllerClass:{toString:()=>'[BP_ShootingRangeController_C]'},GameStateClass:{toString:()=>'[BP_ShootingRangeGameState_C]'},
  PlayerStateClass:{toString:()=>'[BP_SpectrePlayerState_C]'},DefaultPawnClass:{toString:()=>'[BP_Spectre_Pawn_FT_C]'},GameState:gs,
  StartMatch:forbidden('StartMatch'),RestartPlayer:forbidden('RestartPlayer')});
 const cdo=obj('Default__BP_DefusalGameMode_C',['AGameModeBase'],{MinPlayers:6,MaxPlayers:6,MinPlayersForPIE:1,WaitingToStartSeconds:120,bDelayedStart:false,
  RoundTimers:{prep:40,combat:120,post:7},MaxRoundsPerRole:7,MaxRoundsPerMatch:14,bEnableEliminationRules:true,MaxBots:0,
  PlayerControllerClass:{toString:()=>'[BP_SpectrePlayerController_C]'},GameStateClass:{toString:()=>'[BP_DefusalGameState_C]'},GetMinPlayers:forbidden('cdo GetMinPlayers')});
 const loaded=[];
 const defusal={toString:()=>'[BP_DefusalGameMode_C]',GetDefaultObject:()=>cdo};
 const registry={toString:()=>'[AssetRegistryImpl_0]',GetAssetsByClass:(n,sub)=>{calls.push('query '+n+' '+sub);return {Out:[{PackageName:'/Game/Maps/Production/Greenbelt/Greenbelt_P'},{PackageName:'/Game/Maps/FrontEnd/MainMenu'}],$:true};}};
 const lib={IsPendingKill:()=>false,GetObjectsOfClass:(k,derived,a,b)=>({Results:k===cls.UBehaviorTree?[tree]:[board,board]})};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetAllActorsOfClass:(w,k)=>({OutActors:k===cls.AAIController?[aiCtrl]:[human,other,dummy]}),GetGameMode:()=>gm,GetGameState:()=>gs,GetPlayerController:()=>pc},
  LibSystem:{GetFrameCount:()=>1234},
  UClass:{Load:p=>{loaded.push(p);return defusal;}},
  UJavascriptLibrary:lib,UAssetRegistryHelpers:{GetAssetRegistry:()=>registry},
  Date:{now:()=>{clock+=opt.msPerRead||1;return clock;}},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 Object.assign(ctx,cls);
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const raw=word=>{ctx.scriptStageWord=word;return vm.runInContext(source,ctx);};
 writes.length=0;
 return {ctx,send,raw,writes,calls,loaded,gm,gs,pc,human,other,dummy,aiCtrl,brain,spawner,cdo,registry,lib,cls,setClock:v=>{clock=v;},getClock:()=>clock};
}
const isError=v=>typeof v==='string'&&v.startsWith('error: ');
const noChange=f=>{assert.deepEqual(f.writes,[],'nothing written');assert.deepEqual(f.calls.filter(c=>!c.startsWith('query ')),[],'nothing that changes anything was called');};

test('Aux without a world; the word is cleared; an unknown word reads nothing',()=>{
 const f=fixture();delete f.ctx.GWorld;f.ctx.scriptStageWord='read';
 assert.equal(vm.runInContext(source,f.ctx),'Aux');
 const g=fixture();const r=g.send('read');assert.equal(g.ctx.scriptStageWord,undefined);assert.equal(r.word,'read');
 const h=fixture();const u=h.send('collect');assert.equal(u.error,'unknown word');assert.deepEqual(h.loaded,[],'nothing loaded for an unknown word');
 const k=fixture();k.ctx.scriptStageWord=undefined;assert.equal(JSON.parse(vm.runInContext(source,k.ctx)).word,'read','no word is read');
});

test('a full reading answers every question of P0 widened and matchfacts A; nothing is written or called',()=>{
 const f=fixture();const r=f.send('read');
 assert.equal(r.pawns.length,3);
 const [h,o,d]=r.pawns;
 assert.equal(h['is-human'],1);assert.equal(h['holds-input'],1);assert.match(h['controller-property'],/ShootingRangeController/);
 assert.equal(o['is-human'],0);assert.equal(o['holds-input'],0);assert.equal(o['controller-property'],'none');assert.equal(o.controller,'none');
 assert.equal(o.role,2);assert.equal(o['has-authority'],0);assert.equal(o.abilities['has-swap'],1);
 assert.equal(d['is-dummy'],1);assert.equal(d.role,3);assert.equal(d['has-authority'],1);assert.equal(d['owner-is-bot'],1);
 assert.equal(d.controller['is-ai'],1);assert.equal(d.controller['is-spectre-ai'],1);assert.equal(d.controller['is-player-controller'],0);
 assert.match(d.controller.brain,/BehaviorTreeComponent/);assert.equal(d.controller['brain-is-tree'],1);assert.equal(d.controller['brain-running'],0);
 assert.equal(d.controller['move-status'],0);assert.match(d.controller['path-following'],/PathFollowing/);
 assert.ok(d.controller.members.some(m=>/BT_Bot/.test(m[1])),'a tree held by the controller shows in its members');
 assert.ok(d.controller['brain-members'].some(m=>/BT_Bot/.test(m[1])));
 assert.equal(d.abilities['has-swap'],0);assert.equal(d.abilities.count,1);
 assert.match(d['movement-class'],/SpectreMovementComponent/);
 assert.equal(r.dummy.found,1);assert.equal(r.dummy['move-flag'],0);assert.equal(r.dummy['strafe-flag'],0);assert.equal(r.dummy['set-move-kind'],'function');
 assert.equal(r.dummy['move-button'],'none');assert.ok(r.dummy.arrays.some(a=>a.length===2&&/TargetPoint_1/.test(a.first[0])),'the patrol list with its length');
 assert.match(r.local['input-component'],/FixedTickInputComponent/);assert.match(r.local['next-uncontrolled'],/AvatarState_C_2/);
 assert.equal(r.mode['min-players-call'],1);assert.equal(r.mode['min-players-field'],6);assert.equal(r.mode['num-bots-field'],1);assert.equal(r.mode['max-bots-field'],1);
 assert.equal(r.mode.players.length,2);assert.equal(r.mode.players[1].bot,1);
 assert.equal(r['ai-controllers'].count,1);
 assert.equal(r['movement-chain']['is-a']['pawn-movement'],1);assert.equal(r['movement-chain']['is-a']['character-movement'],0);
 assert.equal(r['movement-chain']['super-classes-kind'],'undefined');
 assert.equal(r.census.reachable,1);assert.equal(r.census['behavior-trees'].count,1);assert.equal(r.census.blackboards.count,2);
 assert.equal(f.loaded.length,1);assert.equal(f.loaded[0],'/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C','the class path, spelled in codes');
 assert.equal(r.defusal['min-players'],6);assert.equal(r.defusal['waiting-to-start-seconds'],120);assert.equal(r.defusal['delayed-start'],0);
 assert.match(r.defusal['round-timers'],/combat/);assert.match(r.defusal['game-state-class'],/DefusalGameState/);
 assert.equal(r.registry.reachable,1);assert.equal(r.registry.count,2);assert.match(r.registry.packages[0],/Greenbelt_P/);
 assert.ok(f.calls.includes('query World false'),'the class name reaches the registry as written in codes');
 assert.deepEqual(r.errors,[]);noChange(f);
});

test('break 1: the game mode cannot be read; break 2: GetMinPlayers throws while the field reads',()=>{
 const f=fixture();f.ctx.LibGameplay.GetGameMode=()=>{throw new Error('no mode');};
 let r=f.send('read');assert.ok(isError(r.mode));assert.equal(r.pawns.length,3);assert.equal(r.defusal['min-players'],6);
 const g=fixture();g.gm.GetMinPlayers=()=>{throw new Error('min broke');};
 r=g.send('read');assert.ok(isError(r.mode['min-players-call']));assert.equal(r.mode['min-players-field'],6);assert.equal(r.mode['num-players-call'],1);
});

test('break 3: the dummy controller\'s brain getter throws; the rest of that controller is still read',()=>{
 const f=fixture();Object.defineProperty(f.aiCtrl,'BrainComponent',{get(){throw new Error('brain broke');},configurable:true});
 const d=f.send('read').pawns[2];
 assert.ok(isError(d.controller.brain));assert.equal(d.controller['brain-class'],'none');assert.equal(d.controller['is-ai'],1);assert.equal(d.controller['move-status'],0);
});

test('break 4: a pawn whose every read throws; the other pawns stand',()=>{
 const f=fixture();
 for(const k of ['GetLocalRole','HasAuthority','GetTeamNum','IsAlive','HasFixedTickAuthority','GetController','GetOwningPlayerState','K2_GetActorLocation','GetVelocity','GetSpectreAbilitySystemComponent','GetClass'])f.other[k]=()=>{throw new Error(k+' broke');};
 const r=f.send('read');const o=r.pawns[1];
 for(const k of ['role','has-authority','team','alive','fixed-authority','controller-call','owning-player-state','at','speed','abilities','class'])assert.ok(isError(o[k]),k);
 assert.equal(r.pawns[0]['holds-input'],1);assert.equal(r.pawns[2].controller['is-ai'],1);assert.ok(r.counters['cell-errors']>=11);
});

test('break 5: no spawner on the dummy; break 6: the spawner\'s flag getter throws',()=>{
 const f=fixture();f.dummy.Spawner=null;
 let r=f.send('read');assert.equal(r.dummy.found,1);assert.equal(r.dummy.spawner,'none');assert.equal(r.dummy['move-flag'],undefined);
 const g=fixture();Object.defineProperty(g.spawner,'bMoveBots',{get(){throw new Error('flag broke');},configurable:true});
 r=g.send('read');assert.ok(isError(r.dummy['move-flag']));assert.equal(r.dummy['strafe-flag'],0);
});

test('break 7: the class loader throws; break 8: it returns nothing',()=>{
 const f=fixture();f.ctx.UClass.Load=()=>{throw new Error('not found');};
 let r=f.send('read');assert.ok(isError(r.defusal));assert.equal(r.registry.reachable,1,'the registry is still asked');
 const g=fixture();g.ctx.UClass.Load=()=>null;
 r=g.send('read');assert.equal(r.defusal.loaded,'none');assert.equal(r.defusal['min-players'],undefined);noChange(g);
});

test('break 9: no registry helper class; break 10: the registry has no class query; break 11: the answer holds no list',()=>{
 const f=fixture();f.ctx.UAssetRegistryHelpers=undefined;
 let r=f.send('read');assert.equal(r.registry.reachable,0);assert.match(r.registry.why,/no asset registry helper class/);
 const g=fixture();delete g.registry.GetAssetsByClass;
 r=g.send('read');assert.equal(r.registry.reachable,0);assert.equal(r.registry['by-class-kind'],'undefined');
 const h=fixture();h.registry.GetAssetsByClass=()=>({$:false});
 r=h.send('read');assert.equal(r.registry.reachable,0);assert.match(r.registry.why,/no asset list/);assert.deepEqual(r.registry['answer-keys'],['$']);
});

test('break 12: the script library has no object list; break 13: the movement component cannot be cast',()=>{
 const f=fixture();delete f.lib.GetObjectsOfClass;
 let r=f.send('read');assert.equal(r.census.reachable,0);assert.equal(r.census['objects-of-class-kind'],'undefined');
 const g=fixture();g.cls.UPawnMovementComponent.Cast=()=>{throw new Error('cast broke');};
 r=g.send('read');assert.ok(isError(r['movement-chain']['is-a']['pawn-movement']));assert.equal(r['movement-chain']['is-a']['movement'],1);
});

test('break 14: the time cap: sections after 4 s say so and are counted',()=>{
 const f=fixture({msPerRead:200});
 const r=f.send('read');
 assert.equal(r.registry,'skipped: time cap');assert.ok(r.counters['sections-skipped']>=1);assert.equal(r.pawns.length,3);noChange(f);
});

test('break 15: not the original range; break 16: the whole pawn scan throws',()=>{
 const f=fixture();f.ctx.LibJavascript.GetNetMode=()=>1;
 assert.match(f.send('read').error,/Original standalone range required/);
 const g=fixture();g.ctx.LibGameplay.GetAllActorsOfClass=()=>{throw new Error('scan broke');};
 const r=g.send('read');assert.ok(isError(r['pawn-scan']));assert.deepEqual(r.pawns,[]);assert.equal(r.dummy.found,0);assert.equal(r.mode.found,1);
});

test('replies stay under 38,000 characters',()=>{
 const f=fixture();
 const many=[];for(let i=0;i<5000;i++)many.push({PackageName:'/Game/Maps/Production/Map'+i+'/'+'x'.repeat(90)});
 f.registry.GetAssetsByClass=()=>({Out:many});
 const t=f.raw('read');assert.ok(t.length<=38000,'length '+t.length);
 const r=JSON.parse(t);assert.equal(r.registry.count,5000);assert.equal(r.registry.packages.length,60,'at most 60 listed, and 60 fit without trimming');
 assert.equal(r.trimmed,undefined);
});
