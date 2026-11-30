// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It only reads: it adds no listener, wraps nothing,
// spawns nothing, possesses nothing, sends no input and writes no property. It
// calls only getters, the class loader and two engine queries (the asset
// registry's class query and the script library's object list). Unmeasured: it
// has never run in the game. Notes: tools/pending/block-1130/rangefacts.md.
//
// What it is for: "P0 widened" of agent/ROADMAP-FULL-MATCH.md ("## Second reading",
// corrected short list, experiment 1), with matchfacts A folded in, and the reads
// that agent/SECOND-TEAM.md ("First measurement") and agent/DRIVING-BODIES.md (P0)
// ask for. A draft by a colleague (scratch match-research/other-body-facts.js) was
// read and not trusted: its reads are redone here, each in its own guarded cell.
//
// Word (the runner's 'script:' stage sets global.scriptStageWord, cleared at once):
//   read (or none)   one reading now. Any other word: an error reply, nothing read.
// No global is kept: each stage gets its own complete reading.
//
// One reading (labels hyphenated on purpose: the engine rewrites reflected names in
// script text, string literals included; strings that must reach the engine as they
// are (a class name, an asset path) are therefore spelled in character codes, as the
// runner spells the logs folder):
//   pawns          every APawn in the range world (at most 12): name, class, role
//                  (GetLocalRole), has-authority (HasAuthority), team, alive, fixed-tick
//                  authority, Controller and GetController(), the controller's class,
//                  whether it is an AAIController / ASpectreAIController (Cast), the
//                  pawn's AIControllerClass, its PlayerState and owning player state and
//                  that state's bIsABot, the fixed-tick input proxy and its input (holds-input
//                  1/0), position and speed, the movement component's class. For a pawn
//                  with a controller: the controller's BrainComponent (name, class, whether
//                  it is a UBehaviorTreeComponent, IsRunning), its Blackboard, GetMoveStatus
//                  (engine enum: 0 idle, 1 waiting, 2 paused, 3 moving; INFERRED from the
//                  engine), GetPathFollowingComponent, and its object-valued members (key and
//                  value name as the engine gives them; a behaviour tree or blackboard asset
//                  held by the controller shows up here). Abilities: the number granted and the
//                  names matching 'swap'.
//   dummy          the range dummy's Spawner (BP_ShootingRange_BotSpawn_C): its move and
//                  strafe flags (bMoveBots, bShouldStrafe; the names of its OnRep functions in
//                  logs/dummy-death-blueprint-v43a.txt), bHasSpawned, bAllowBotDeath, the two
//                  button components the bytecode binds (ButtonEnableMovement, ButtonEnableStrafe),
//                  whether SetShouldMove and SetShouldStrafe are callable, and its array-valued
//                  members with length and first names (the patrol list the move switch walks is
//                  one of them; its name is unknown).
//   local          the local controller's FixedTickInputComponent, its player state's
//                  GetNextUncontrolledAvatar, the human body.
//   mode           LibGameplay.GetGameMode: class, GetMinPlayers() and the MinPlayers field
//                  (the second reading asks for both), MaxPlayers, MinPlayersForPIE, NumPlayers
//                  and GetNumPlayers(), NumBots, MaxBots, match and round state, the classes it
//                  names; the game state's player array (name, team, bIsABot).
//   ai-controllers every AAIController actor: class, pawn, brain.
//   movement-chain the movement component's class, tested with Cast against the engine's
//                  movement classes (which of them it is a child of), and the script library's
//                  GetSuperClasses if it exists (recorded as its kind first).
//   census         loaded UBehaviorTree and UBlackboardData objects (UJavascriptLibrary
//                  GetObjectsOfClass, if callable): count and the first 20 names.
//   defusal        matchfacts A: UClass.Load of BP_DefusalGameMode_C (the class
//                  GlobalDefaultGameMode names, runtime/inspected-assets DefaultEngine.ini
//                  429), the way mod/probe/hit-facts.js 72 loads a class, and its default
//                  object's fields (only fields; no function is called on a default object).
//   registry       UAssetRegistryHelpers.GetAssetRegistry() and its GetAssetsByClass for
//                  the class World: count and package names (at most 60). Class and
//                  functions: logs/native-objects.tsv rows 2295 (AssetRegistryHelpers, 13
//                  functions) and 2296 (AssetRegistry, 20); their names are rewritten ones
//                  there; the plain names are used here and rewritten by the engine (FIRST-
//                  PRINCIPLES.md 272). If it is not reachable the reply says why.
// A read that throws leaves 'error: <message>' in its cell; booleans are 1 / 0; a missing
// object is 'none'. Sections after 4 s are 'skipped: time cap'. Each section has its cost.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 if(word!=='read')return say({word,error:'unknown word',words:['read']});
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const VERSION=1,LIMIT_MS=4000,MAX_PAWNS=12,MAX_MEMBERS=30,MAX_ARRAYS=12,MAX_LIST=20,MAX_ASSETS=60,MAX_ERRORS=40,ERROR_CHARS=80,MAX_REPLY=38000;
  const codes=a=>String.fromCharCode.apply(null,a);
  // '/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C'
  const DEFUSAL=codes([47,71,97,109,101,47,71,97,109,101,112,108,97,121,47,71,97,109,101,77,111,100,101,115,47,66,80,95,68,101,102,117,115,97,108,71,97,109,101,77,111,100,101,46,66,80,95,68,101,102,117,115,97,108,71,97,109,101,77,111,100,101,95,67]);
  // 'World'
  const WORLD_CLASS=codes([87,111,114,108,100]);
  const began=Date.now(),at=()=>Date.now()-began;
  const errors=[];const counters={'cell-errors':0,'sections-skipped':0};
  const fail=(label,e)=>{if(errors.length<MAX_ERRORS)errors.push(label+': '+text(e).slice(0,140));};
  const bit=v=>v===true?1:v===false?0:v;
  const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
  const name=o=>{if(o===undefined||o===null)return 'none';try{return text(o).slice(0,90);}catch(e){return 'unprintable';}};
  const cell=(label,f)=>{try{const v=f();return v===undefined||v===null?'none':r3(bit(v));}catch(e){counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const kind=(o,n)=>{try{return o?typeof o[n]:'no object';}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  // The classes this file asks for, looked up by bare name as the other probes do.
  const K={APawn:typeof APawn!=='undefined'?APawn:null,ASpectrePlayerPawn:typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:null,
   AAIController:typeof AAIController!=='undefined'?AAIController:null,ASpectreAIController:typeof ASpectreAIController!=='undefined'?ASpectreAIController:null,
   APlayerController:typeof APlayerController!=='undefined'?APlayerController:null,
   UBehaviorTreeComponent:typeof UBehaviorTreeComponent!=='undefined'?UBehaviorTreeComponent:null,
   UBehaviorTree:typeof UBehaviorTree!=='undefined'?UBehaviorTree:null,UBlackboardData:typeof UBlackboardData!=='undefined'?UBlackboardData:null,
   UCharacterMovementComponent:typeof UCharacterMovementComponent!=='undefined'?UCharacterMovementComponent:null,
   UPawnMovementComponent:typeof UPawnMovementComponent!=='undefined'?UPawnMovementComponent:null,
   UNavMovementComponent:typeof UNavMovementComponent!=='undefined'?UNavMovementComponent:null,
   UMovementComponent:typeof UMovementComponent!=='undefined'?UMovementComponent:null,
   UActorComponent:typeof UActorComponent!=='undefined'?UActorComponent:null,
   UFloatingPawnMovement:typeof UFloatingPawnMovement!=='undefined'?UFloatingPawnMovement:null,
   UProjectileMovementComponent:typeof UProjectileMovementComponent!=='undefined'?UProjectileMovementComponent:null,
   UJavascriptLibrary:typeof UJavascriptLibrary!=='undefined'?UJavascriptLibrary:null,
   UAssetRegistryHelpers:typeof UAssetRegistryHelpers!=='undefined'?UAssetRegistryHelpers:null};
  const cls=n=>Object.prototype.hasOwnProperty.call(K,n)?K[n]:null;
  const section=(label,f)=>{
   if(at()>LIMIT_MS){counters['sections-skipped']++;return 'skipped: time cap';}
   const t0=Date.now();const v=cell(label,f);
   if(v&&typeof v==='object'&&!Array.isArray(v))v['cost-ms']=Date.now()-t0;
   return v;
  };
  const isA=(o,n)=>{const k=cls(n);if(!k)return 'no class '+n;if(!o)return 'none';return k.Cast(o)?1:0;};
  const vec=v=>[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];
  const listOf=res=>{
   if(!res)return null;
   if(Array.isArray(res))return res;
   if(typeof res==='object'){for(const k of Object.keys(res)){const v=res[k];if(v&&typeof v==='object'&&typeof v.length==='number')return Array.from(v);}}
   return null;
  };
  // Object-valued members (UObjects print as '[Name - <<Class>>]'), up the prototype chain.
  const objectMembers=(o,limit)=>{
   const out=[];const seen={};let p=o,depth=0;
   while(p&&depth<8&&out.length<limit){
    let names=[];try{names=Object.getOwnPropertyNames(p);}catch(e){break;}
    for(const n of names){
     if(out.length>=limit)break;
     if(seen[n]||n==='constructor')continue;seen[n]=1;
     let v;try{v=o[n];}catch(e){continue;}
     if(!v||typeof v!=='object')continue;
     let s='';try{s=String(v);}catch(e){continue;}
     if(s.charAt(0)==='['&&s.indexOf('<<')>0)out.push([String(n).slice(0,40),s.slice(0,90)]);
    }
    p=Object.getPrototypeOf(p);depth++;
   }
   return out;
  };
  const arrayMembers=(o,limit)=>{
   const out=[];const seen={};let p=o,depth=0;
   while(p&&depth<8&&out.length<limit){
    let names=[];try{names=Object.getOwnPropertyNames(p);}catch(e){break;}
    for(const n of names){
     if(out.length>=limit)break;
     if(seen[n]||n==='constructor')continue;seen[n]=1;
     let v;try{v=o[n];}catch(e){continue;}
     if(!v||typeof v!=='object'||typeof v.length!=='number')continue;
     let first=[];try{first=Array.from(v).slice(0,4).map(name);}catch(e){first=['error: '+text(e).slice(0,40)];}
     out.push({key:String(n).slice(0,40),length:v.length,first});
    }
    p=Object.getPrototypeOf(p);depth++;
   }
   return out;
  };
  const abilityFacts=p=>{
   const names=[];let total=0;
   for(const spec of p.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items){
    total++;
    let inst=null;try{inst=spec.ReplicatedInstances&&spec.ReplicatedInstances[0];}catch(e){}
    let n='';try{n=name(inst||spec.Ability);}catch(e){n='unprintable';}
    if(/swap/i.test(n)&&names.length<6)names.push(n.slice(0,70));
   }
   return {count:total,'swap-names':names,'has-swap':names.length?1:0};
  };
  const controllerFacts=c=>{
   if(!c)return 'none';
   const brain=(()=>{try{return c.BrainComponent||null;}catch(e){return null;}})();
   return {name:name(c),'class':cell('controller class',()=>name(c.GetClass())),
    'is-ai':cell('controller is-ai',()=>isA(c,'AAIController')),'is-spectre-ai':cell('controller is-spectre-ai',()=>isA(c,'ASpectreAIController')),
    'is-player-controller':cell('controller is-player-controller',()=>isA(c,'APlayerController')),
    'player-state':cell('controller player-state',()=>name(c.PlayerState)),
    'controlled-pawn':cell('controller pawn',()=>name(c.K2_GetPawn())),
    brain:cell('brain',()=>name(c.BrainComponent)),
    'brain-class':brain?cell('brain class',()=>name(brain.GetClass())):'none',
    'brain-is-tree':brain?cell('brain is-tree',()=>isA(brain,'UBehaviorTreeComponent')):'none',
    'brain-running':brain?cell('brain running',()=>brain.IsRunning()):'none',
    'brain-members':brain?cell('brain members',()=>objectMembers(brain,12)):'none',
    blackboard:cell('blackboard',()=>name(c.Blackboard)),
    'move-status-kind':kind(c,'GetMoveStatus'),
    'move-status':kind(c,'GetMoveStatus')==='function'?cell('move-status',()=>c.GetMoveStatus()):'not callable on this controller',
    'path-following':kind(c,'GetPathFollowingComponent')==='function'?cell('path-following',()=>name(c.GetPathFollowingComponent())):'not callable on this controller',
    members:cell('controller members',()=>objectMembers(c,MAX_MEMBERS))};
  };
  const pc0=pc;let human=null;try{human=pc0.K2_GetPawn();}catch(e){fail('human',e);}
  const pawnFacts=(p,index)=>{
   let c=null;try{c=p.Controller||null;}catch(e){}
   const r={index,name:name(p),'class':cell('pawn class',()=>name(p.GetClass())),
    'is-human':p===human?1:0,'is-dummy':/ShootingRange_Dummy/.test(name(p))?1:0,
    role:cell('pawn role',()=>p.GetLocalRole()),'has-authority':cell('pawn has-authority',()=>p.HasAuthority()),
    team:cell('pawn team',()=>p.GetTeamNum()),alive:cell('pawn alive',()=>p.IsAlive()),
    'fixed-authority':cell('pawn fixed-authority',()=>p.HasFixedTickAuthority()),
    'controller-property':cell('pawn controller',()=>name(p.Controller)),
    'controller-call':cell('pawn get-controller',()=>name(p.GetController())),
    'ai-controller-class':cell('pawn ai-controller-class',()=>name(p.AIControllerClass)),
    'pawn-player-state':cell('pawn player-state',()=>name(p.PlayerState)),
    'owning-player-state':cell('pawn owning-player-state',()=>name(p.GetOwningPlayerState())),
    'owner-is-bot':cell('pawn owner-is-bot',()=>{const s=p.GetOwningPlayerState();return s?s.bIsABot:'none';}),
    'input-proxy':cell('pawn input-proxy',()=>name(p.FixedTickInputProxy)),
    input:cell('pawn input',()=>{const x=p.FixedTickInputProxy;return x?name(x.FixedTickInput):'no proxy';}),
    'holds-input':cell('pawn holds-input',()=>{const x=p.FixedTickInputProxy;return x?(x.FixedTickInput?1:0):'no proxy';}),
    at:cell('pawn at',()=>vec(p.K2_GetActorLocation())),
    speed:cell('pawn speed',()=>{const v=p.GetVelocity();return Math.round(Math.hypot(v.X,v.Y));}),
    'movement-class':cell('pawn movement-class',()=>name(p.SpectreMovement.GetClass())),
    controller:cell('pawn controller facts',()=>controllerFacts(c)),
    abilities:cell('pawn abilities',()=>abilityFacts(p))};
   return r;
  };
  const out={word,version:VERSION,frame:cell('frame',()=>Number(LibSystem.GetFrameCount()))};
  let pawns=[];
  out['pawn-scan']=section('pawn scan',()=>{
   const k=cls('APawn')||cls('ASpectrePlayerPawn');
   pawns=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,k).OutActors);
   return {count:pawns.length,'scan-class':k===cls('APawn')?'pawn':'spectre-player-pawn'};
  });
  out.pawns=pawns.slice(0,MAX_PAWNS).map((p,i)=>{try{return pawnFacts(p,i);}catch(e){fail('pawn '+i,e);return {index:i,error:'error: '+text(e).slice(0,ERROR_CHARS)};}});
  const dummy=pawns.find(p=>/ShootingRange_Dummy/.test(name(p)))||null;
  out.dummy=section('dummy',()=>{
   if(!dummy)return {found:0};
   const s=dummy.Spawner;
   const r={found:1,pawn:name(dummy),spawner:name(s)};
   if(!s)return r;
   r['move-flag']=cell('move-flag',()=>s.bMoveBots);r['move-flag-kind']=kind(s,'bMoveBots');
   r['strafe-flag']=cell('strafe-flag',()=>s.bShouldStrafe);r['strafe-flag-kind']=kind(s,'bShouldStrafe');
   r['has-spawned']=cell('has-spawned',()=>s.bHasSpawned);r['allow-death']=cell('allow-death',()=>s.bAllowBotDeath);
   r['move-button']=cell('move-button',()=>name(s.ButtonEnableMovement));r['strafe-button']=cell('strafe-button',()=>name(s.ButtonEnableStrafe));
   r['set-move-kind']=kind(s,'SetShouldMove');r['set-strafe-kind']=kind(s,'SetShouldStrafe');
   r.arrays=cell('spawner arrays',()=>arrayMembers(s,MAX_ARRAYS));
   r['object-members']=cell('spawner members',()=>objectMembers(s,MAX_MEMBERS));
   return r;
  });
  out.local=section('local',()=>({controller:name(pc),
   'input-component':cell('input-component',()=>name(pc.FixedTickInputComponent)),
   'next-uncontrolled':cell('next-uncontrolled',()=>name(pc.PlayerState.GetNextUncontrolledAvatar())),
   human:name(human),
   bodies:cell('bodies',()=>Array.from(pc.PlayerState.getAvatarPawns()).map(name))}));
  out.mode=section('mode',()=>{
   const gm=LibGameplay.GetGameMode(GWorld);
   if(!gm)return {found:0};
   const r={found:1,name:name(gm),'class':cell('mode class',()=>name(gm.GetClass())),
    'min-players-call':cell('min-players-call',()=>gm.GetMinPlayers()),'min-players-call-kind':kind(gm,'GetMinPlayers'),
    'min-players-field':cell('min-players-field',()=>gm.MinPlayers),'max-players-field':cell('max-players-field',()=>gm.MaxPlayers),
    'min-players-pie':cell('min-players-pie',()=>gm.MinPlayersForPIE),
    'num-players-field':cell('num-players-field',()=>gm.NumPlayers),'num-players-call':cell('num-players-call',()=>gm.GetNumPlayers()),
    'num-bots-field':cell('num-bots-field',()=>gm.NumBots),'num-bots-kind':kind(gm,'NumBots'),
    'max-bots-field':cell('max-bots-field',()=>gm.MaxBots),'max-bots-kind':kind(gm,'MaxBots'),
    'match-state':cell('mode match-state',()=>String(gm.GetMatchState())),'round-state':cell('mode round-state',()=>gm.GetRoundState()),
    'player-controller-class':cell('player-controller-class',()=>name(gm.PlayerControllerClass)),
    'game-state-class':cell('game-state-class',()=>name(gm.GameStateClass)),
    'player-state-class':cell('player-state-class',()=>name(gm.PlayerStateClass)),
    'default-pawn-class':cell('default-pawn-class',()=>name(gm.DefaultPawnClass))};
   r.players=cell('player array',()=>{
    const gs=gm.GameState||LibGameplay.GetGameState(GWorld);
    return Array.from(gs.PlayerArray).slice(0,8).map(s=>({name:name(s),team:cell('ps team',()=>s.GetTeamNum()),bot:cell('ps bot',()=>s.bIsABot),
     'player-name':cell('ps player-name',()=>String(s.GetPlayerName()).slice(0,30))}));
   });
   return r;
  });
  out['ai-controllers']=section('ai controllers',()=>{
   const k=cls('AAIController');
   if(!k)return {class:'absent'};
   const list=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,k).OutActors);
   return {count:list.length,list:list.slice(0,8).map(c=>({name:name(c),'class':cell('ai class',()=>name(c.GetClass())),
    pawn:cell('ai pawn',()=>name(c.K2_GetPawn())),brain:cell('ai brain',()=>name(c.BrainComponent)),'player-state':cell('ai player-state',()=>name(c.PlayerState))}))};
  });
  out['movement-chain']=section('movement chain',()=>{
   const p=pawns.find(x=>{try{return !!x.SpectreMovement;}catch(e){return false;}});
   if(!p)return {found:0};
   const m=p.SpectreMovement;
   const r={found:1,from:name(p),component:name(m),'class':cell('movement class',()=>name(m.GetClass()))};
   r['is-a']={};
   for(const [label,n] of [['character-movement','UCharacterMovementComponent'],['pawn-movement','UPawnMovementComponent'],['nav-movement','UNavMovementComponent'],
    ['movement','UMovementComponent'],['actor-component','UActorComponent'],['floating-pawn-movement','UFloatingPawnMovement'],['projectile-movement','UProjectileMovementComponent']])
    r['is-a'][label]=cell('is-a '+label,()=>isA(m,n));
   r['super-classes-kind']=kind(cls('UJavascriptLibrary'),'GetSuperClasses');
   if(r['super-classes-kind']==='function')r['super-classes']=cell('super classes',()=>{const l=listOf(cls('UJavascriptLibrary').GetSuperClasses(m.GetClass()));return l?l.slice(0,12).map(name):'no list';});
   return r;
  });
  out.census=section('census',()=>{
   const lib=cls('UJavascriptLibrary');
   if(!lib)return {reachable:0,why:'no script library class'};
   const r={'objects-of-class-kind':kind(lib,'GetObjectsOfClass')};
   if(r['objects-of-class-kind']!=='function')return Object.assign(r,{reachable:0,why:'the script library has no object list by class'});
   r.reachable=1;
   for(const [label,n] of [['behavior-trees','UBehaviorTree'],['blackboards','UBlackboardData']]){
    r[label]=cell('census '+label,()=>{
     const k=cls(n);if(!k)return 'no class';
     const l=listOf(lib.GetObjectsOfClass(k,true,0,0));
     if(!l)return 'no list';
     return {count:l.length,first:l.slice(0,MAX_LIST).map(name)};
    });
   }
   return r;
  });
  out.defusal=section('defusal',()=>{
   const t0=Date.now();
   const k=UClass.Load(DEFUSAL);
   const r={loaded:name(k),'load-ms':Date.now()-t0};
   if(!k)return r;
   const d=k.GetDefaultObject();
   r['default-object']=name(d);
   if(!d)return r;
   const f=(label,get)=>{r[label]=cell('defusal '+label,get);};
   f('min-players',()=>d.MinPlayers);f('max-players',()=>d.MaxPlayers);f('min-players-pie',()=>d.MinPlayersForPIE);
   f('waiting-to-start-seconds',()=>d.WaitingToStartSeconds);f('delayed-start',()=>d.bDelayedStart);
   f('round-timers',()=>JSON.stringify(d.RoundTimers).slice(0,300));
   f('max-rounds-per-role',()=>d.MaxRoundsPerRole);f('max-rounds-per-match',()=>d.MaxRoundsPerMatch);
   f('max-overtime-cycles',()=>d.MaxOvertimeCycles);f('max-num-teams',()=>d.MaxNumTeams);f('max-players-per-team',()=>d.MaxPlayersPerTeam);
   f('elimination-rules',()=>d.bEnableEliminationRules);f('max-bots',()=>d.MaxBots);
   f('player-controller-class',()=>name(d.PlayerControllerClass));f('game-state-class',()=>name(d.GameStateClass));
   f('player-state-class',()=>name(d.PlayerStateClass));f('default-pawn-class',()=>name(d.DefaultPawnClass));
   return r;
  });
  out.registry=section('registry',()=>{
   const h=cls('UAssetRegistryHelpers');
   const r={'helpers-kind':typeof h};
   if(!h)return Object.assign(r,{reachable:0,why:'no asset registry helper class in script'});
   r['get-kind']=kind(h,'GetAssetRegistry');
   if(r['get-kind']!=='function')return Object.assign(r,{reachable:0,why:'the helper class has no registry getter'});
   const reg=h.GetAssetRegistry();
   r.registry=name(reg);
   if(!reg)return Object.assign(r,{reachable:0,why:'no registry object'});
   r['by-class-kind']=kind(reg,'GetAssetsByClass');
   if(r['by-class-kind']!=='function')return Object.assign(r,{reachable:0,why:'no class query on the registry object'});
   const t0=Date.now();
   const res=reg.GetAssetsByClass(WORLD_CLASS,false);
   r['query-ms']=Date.now()-t0;
   const l=listOf(res);
   if(!l){r['answer-kind']=typeof res;r['answer-keys']=res&&typeof res==='object'?Object.keys(res).slice(0,8):'none';return Object.assign(r,{reachable:0,why:'no asset list in the answer'});}
   r.reachable=1;r.count=l.length;
   const asText=a=>{try{const p=a.PackageName;if(p!==undefined&&p!==null)return String(p).slice(0,120);}catch(e){}try{return JSON.stringify(a).slice(0,160);}catch(e){return name(a);}};
   r.packages=l.slice(0,MAX_ASSETS).map(asText);
   return r;
  });
  out.counters=counters;out.errors=errors;out['cost-ms']=at();
  let s=say(out);
  if(s.length>MAX_REPLY){out['trimmed']='member lists dropped';for(const p of out.pawns)if(p&&p.controller&&typeof p.controller==='object'){p.controller.members='trimmed';p.controller['brain-members']='trimmed';}
   if(out.dummy&&typeof out.dummy==='object')out.dummy['object-members']='trimmed';s=say(out);}
  if(s.length>MAX_REPLY&&out.registry&&typeof out.registry==='object'){out.registry.packages=(out.registry.packages||[]).slice(0,10);s=say(out);}
  if(s.length>MAX_REPLY)s=say({word,error:'reply too long',length:s.length});
  return s;
 }catch(e){
  return say({word,error:text(e).slice(0,200)});
 }
})();
