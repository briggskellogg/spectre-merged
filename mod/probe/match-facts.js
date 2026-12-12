// PROBE, for an unattended test session only (session 'matchfacts1', tools/pending/match/facts1/terms.md).
// Not part of any build and not a step of the range setup. Never run in the game before matchfacts1.
//
// What it is for: the owner asked (2026-12-11) to play on a match map with the three bodies, plant the bomb,
// static enemies, and switch sides easily. Before anything is built, this reads what the range and a match map
// hold for that, with the names the game's own script uses (shipping bundle line numbers below).
//
// It only reads. It spawns nothing, grants nothing, equips nothing, writes no property, adds no listener, wraps
// nothing, sends no input and keeps no timer. The one thing beyond plain getters: the word 'range' asks the
// engine's class loader for the bomb's class by its path (UClass.Load, the way mod/probe/match-load.js 195 loads
// the Defusal mode's class, MEASURED in matchload2); a class is resolved, no object of it is made.
// It keeps one global, global.matchFacts, holding only the pages of the last reading (see 'page-<n>').
//
// Words (the runner's 'script:' stage sets global.scriptStageWord; this file clears it at once):
//   range        in the practice range (level ShootingRange_P; otherwise it answers 'refused' with what it sees):
//                the controller, every body of the owner and its avatar state, the team roles, the bomb sites,
//                the team starts, the plant ability on each body, and whether the bomb's class resolves.
//   map, map-<n> (n 1 to 9; the number only names the reply file) on a match map (a level that is neither
//                MainMenu nor ShootingRange_P, with a game mode; otherwise 'refused' with what it sees): the game
//                mode and the game state (match state, MaxRoundsPerRole on both, players and bots, the gate), the
//                owner's team, its role and side, the owner's bodies and avatar states, every team start, the bomb
//                sites, the fixed-tick frames.
//   page-<n>     page n (from 0) of the last reading, when that reading was too long for one reply ("paged":1).
//                The session does not plan this word: a reading must fit one reply (the caps below are chosen for
//                that and tools/test-match-facts.cjs measures the largest reading the caps allow).
//
// The names read, as the game's script has them (shipping-bundle.js lines):
//   HasFixedTickAuthority()     40271, 45932 (the script's own test of fixed-tick authority)
//   IsLocalStateHolder()        456, 76091 (on state machines and states); asked of the avatar state only if the
//                               avatar state has it (otherwise 'not there'), and of each body's swap ability's
//                               state machine (SwapSM, the read mod/restore-local-swap-queue.js 31 makes)
//   HasAuthority(), GetLocalRole()   15437 (the plant finishes only with HasAuthority()), 46606
//   AvatarState                 pawn.AvatarState, 452; getPawn() on it, mod/candidate/finish-practice-readiness.js 17
//   getAvatarPawns(), GetAvatarStates()   on the player state (mod/probe/match-load.js 271, 269)
//   JS_BombTargetZone           40527 (BombsiteID 40530, BombsiteState 40531, BombPlantSeconds 40533)
//   ASpectreTeamStart           46643-46656 (StartingSpawnTeam, SpawnTeam), GetTeam() 71311
//   LibSystem.GetActorBounds(a) 24105 (.BoxExtent; .Origin is the other out value)
//   TeamRoles, GetOffenseTeam(), GetTeamIndexForTeamRole(role)   46605-46619, 46975; ETeamRole 69267-69270
//                               (0 NotSet, 1 None, 2 Attacker, 3 Defender)
//   MaxRoundsPerRole            game mode: K2_InitGame reads it from the travel options (49807) and hands it to
//                               the game state (49824); MaxRoundsPerRoleOvertime 49825; MaxRoundsPerMatch 49808
//   GetMinPlayers(), MinPlayers, NumPlayers, NumBots, WaitingToStartSeconds   50047-50083, 50106-50110
//   LibFixedTick.GetCurrentFrame / GetCurrentInterpolationFrame   40271; FixedTickManager 50116
//   JSGA_PlantBomb              15592 (the plant ability is the bomb's primary ability, 40275)
//   the bomb's class            /Game/Gameplay/GameModes/Objectives/Bomb/Base/Blueprints/BP_BombEquippable
//                               (runtime/inspected-assets/Spectre/Config/DefaultGame.ini 143), class name + '_C'
//   OptionsString               the engine's own game mode field (the travel options as the mode got them)
//
// A cell: a read that throws is 'error: <message>'; a function the object does not have, a class the script does
// not know, or a field that reads as undefined is 'not there' (never an empty list); a missing object is 'none';
// booleans are 1 / 0. Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names in
// script text, string literals included (FIRST-PRINCIPLES.md 272); paths are spelled in pieces for the same reason.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;
 try{
  const VERSION=1,PAGE_CHARS=30000,MAX_REPLY=38000,MAX_BODIES=4,MAX_STATES=4,MAX_ABILITIES=32,MAX_STARTS=40,MAX_SITES=8,
   MAX_PLAYERS=12,MAX_ERRORS=30,ERROR_CHARS=80,NAME_CHARS=90;
  const NT='not there';
  const spelled=s=>s.split('|').join('');
  const RANGE_LEVEL=spelled('Shooting|Range_P'),MENU_LEVEL=spelled('Main|Menu');
  const BOMB_PATH=spelled('/Game/Gameplay/Game|Modes/Objectives/Bomb/Base/Blueprints/BP_Bomb|Equippable.BP_Bomb|Equippable_C');
  const began=Date.now(),at=()=>Date.now()-began;
  const errors=[];const counters={'cell-errors':0,'not-there':0};
  const fail=(label,e)=>{if(errors.length<MAX_ERRORS)errors.push(label+': '+text(e).slice(0,140));};
  const name=o=>{if(o===undefined||o===null)return 'none';try{return text(o).slice(0,NAME_CHARS);}catch(e){return 'unprintable';}};
  const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
  // One read. A function returning the marker NT (or undefined) is 'not there'.
  const cell=(label,f)=>{
   try{
    const v=f();
    if(v===NT||v===undefined){counters['not-there']++;return NT;}
    if(v===null)return 'none';
    if(v===true)return 1;if(v===false)return 0;
    if(typeof v==='string')return v.slice(0,300);
    return r3(v);
   }catch(e){counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}
  };
  const isFn=v=>typeof v==='function';
  const vec=v=>[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];
  const where=()=>{
   let pc=null,gm=null,gs=null,pawn=null;
   try{pc=LibGameplay.GetPlayerController(GWorld,0)||null;}catch(e){fail('controller',e);}
   try{gm=LibGameplay.GetGameMode(GWorld)||null;}catch(e){fail('game mode',e);}
   try{gs=LibGameplay.GetGameState(GWorld)||null;}catch(e){fail('game state',e);}
   try{pawn=pc?(pc.K2_GetPawn()||null):null;}catch(e){fail('pawn',e);}
   const w={level:cell('level',()=>String(LibGameplay.GetCurrentLevelName(GWorld,true))),
    'net-mode':cell('net mode',()=>LibJavascript.GetNetMode(GWorld)),
    controller:name(pc),'controller-class':pc?cell('controller class',()=>name(pc.GetClass())):'none',
    'controller-role':pc?cell('controller role',()=>isFn(pc.GetLocalRole)?pc.GetLocalRole():NT):'none',
    'controller-has-authority':pc?cell('controller authority',()=>isFn(pc.HasAuthority)?pc.HasAuthority():NT):'none',
    pawn:name(pawn),mode:name(gm),'mode-class':gm?cell('mode class',()=>name(gm.GetClass())):'none',
    state:name(gs),'state-class':gs?cell('state class',()=>name(gs.GetClass())):'none'};
   return {w,pc,gm,gs,pawn};
  };
  const frames=gs=>({frame:cell('frame',()=>Number(LibSystem.GetFrameCount())),
   'fixed-frame':gs?cell('fixed frame',()=>LibFixedTick.GetCurrentFrame(gs)):'none',
   'interpolation-frame':gs?cell('interpolation frame',()=>LibFixedTick.GetCurrentInterpolationFrame(gs)):'none',
   'fixed-tick-manager':gs?cell('fixed tick manager',()=>{const m=gs.FixedTickManager;return m===undefined?NT:name(m);}):'none',
   'epoch-ms':Date.now()});
  // ---- the owner's bodies, their avatar states and abilities ----
  const abilityFacts=p=>{
   const names=[],plant=[];let total=0,swapHolder=NT;
   const asc=p.GetSpectreAbilitySystemComponent();
   for(const spec of asc.ActivatableAbilities.Items){
    total++;
    let inst=null;try{inst=spec.ReplicatedInstances&&spec.ReplicatedInstances[0];}catch(e){}
    let n='';try{n=name(inst||spec.Ability);}catch(e){n='unprintable';}
    if(names.length<MAX_ABILITIES)names.push(n.slice(0,60));
    if(/Plant_?Bomb/i.test(n)&&plant.length<4)plant.push(n.slice(0,60));
    if(inst&&swapHolder===NT&&n.indexOf('[GA_Swap_C_')===0){
     swapHolder=cell('swap machine local holder',()=>{const sm=inst.SwapSM;if(!sm)return NT;return isFn(sm.IsLocalStateHolder)?sm.IsLocalStateHolder():NT;});
    }
   }
   return {count:total,names,'names-omitted':Math.max(0,total-names.length),plant,'has-plant':plant.length?1:0,'swap-machine-local-holder':swapHolder};
  };
  const avatarStateFacts=(as,i)=>({index:i,name:name(as),
   'local-holder':cell('avatar state local holder',()=>isFn(as.IsLocalStateHolder)?as.IsLocalStateHolder():NT),
   'has-authority':cell('avatar state authority',()=>isFn(as.HasAuthority)?as.HasAuthority():NT),
   role:cell('avatar state role',()=>isFn(as.GetLocalRole)?as.GetLocalRole():NT),
   pawn:cell('avatar state pawn',()=>isFn(as.getPawn)?name(as.getPawn()):NT)});
  const bodyFacts=(p,i,controlled)=>{
   let as=null;try{as=p.AvatarState||null;}catch(e){fail('body '+i+' avatar state',e);}
   return {index:i,name:name(p),'class':cell('body class',()=>name(p.GetClass())),controlled:p===controlled?1:0,
    role:cell('body role',()=>isFn(p.GetLocalRole)?p.GetLocalRole():NT),
    'remote-role':cell('body remote role',()=>isFn(p.GetRemoteRole)?p.GetRemoteRole():NT),
    'has-authority':cell('body authority',()=>isFn(p.HasAuthority)?p.HasAuthority():NT),
    'fixed-tick-authority':cell('body fixed tick authority',()=>isFn(p.HasFixedTickAuthority)?p.HasFixedTickAuthority():NT),
    team:cell('body team',()=>isFn(p.GetTeamNum)?p.GetTeamNum():NT),
    alive:cell('body alive',()=>isFn(p.IsAlive)?p.IsAlive():NT),
    'avatar-state':as?avatarStateFacts(as,i):'none',
    at:cell('body at',()=>vec(p.K2_GetActorLocation())),
    yaw:cell('body yaw',()=>Math.round(p.K2_GetActorRotation().Yaw)),
    abilities:cell('body abilities',()=>abilityFacts(p))};
  };
  const ownerBodies=pc=>{
   const r={'player-state':'none',bodies:NT,'avatar-states':NT};
   if(!pc)return r;
   let ps=null;try{ps=pc.PlayerState||null;}catch(e){fail('player state',e);}
   r['player-state']=name(ps);
   if(!ps)return r;
   let controlled=null;try{controlled=pc.K2_GetPawn()||null;}catch(e){}
   try{
    if(!isFn(ps.getAvatarPawns))r.bodies=NT;
    else{const list=Array.from(ps.getAvatarPawns());r['body-count']=list.length;r.bodies=list.slice(0,MAX_BODIES).map((p,i)=>{try{return bodyFacts(p,i,controlled);}catch(e){fail('body '+i,e);return {index:i,error:'error: '+text(e).slice(0,ERROR_CHARS)};}});}
   }catch(e){fail('bodies',e);r.bodies='error: '+text(e).slice(0,ERROR_CHARS);}
   try{
    if(!isFn(ps.GetAvatarStates))r['avatar-states']=NT;
    else{const list=Array.from(ps.GetAvatarStates());r['avatar-state-count']=list.length;r['avatar-states']=list.slice(0,MAX_STATES).map((s,i)=>{try{return avatarStateFacts(s,i);}catch(e){fail('avatar state '+i,e);return {index:i,error:'error: '+text(e).slice(0,ERROR_CHARS)};}});}
   }catch(e){fail('avatar states',e);r['avatar-states']='error: '+text(e).slice(0,ERROR_CHARS);}
   return r;
  };
  // ---- teams and sides ----
  const ROLE_NAMES={0:'not set',1:'none',2:'attacker',3:'defender'};
  const teams=(gs,pc)=>{
   if(!gs)return {state:'none'};
   const r={'team-roles':cell('team roles',()=>{const t=gs.TeamRoles;if(t===undefined)return NT;return Array.from(t).slice(0,4).join(',');}),
    'offense-team':cell('offense team',()=>isFn(gs.GetOffenseTeam)?gs.GetOffenseTeam():NT),
    'attacker-team-index':cell('attacker team index',()=>isFn(gs.GetTeamIndexForTeamRole)?gs.GetTeamIndexForTeamRole(2):NT),
    'defender-team-index':cell('defender team index',()=>isFn(gs.GetTeamIndexForTeamRole)?gs.GetTeamIndexForTeamRole(3):NT),
    'buy-phase':cell('buy phase',()=>isFn(gs.IsBuyPhaseActive)?gs.IsBuyPhaseActive():NT)};
   let ps=null;try{ps=pc?pc.PlayerState||null:null;}catch(e){}
   r['owner-team']=ps?cell('owner team',()=>isFn(ps.GetTeamNum)?ps.GetTeamNum():NT):'none';
   r['owner-team-role']=typeof r['owner-team']==='number'?cell('owner team role',()=>{const t=gs.TeamRoles;if(t===undefined)return NT;const v=Array.from(t)[r['owner-team']];return v===undefined?NT:v;}):'none';
   r['owner-side']=typeof r['owner-team-role']==='number'?(ROLE_NAMES[r['owner-team-role']]||('role '+r['owner-team-role'])):'unknown';
   return r;
  };
  const players=gs=>{
   if(!gs)return 'none';
   return cell('player array',()=>{
    const t=gs.PlayerArray;if(t===undefined)return NT;
    const list=Array.from(t);
    return {count:list.length,columns:['name','team','bot','avatars','bodies'],list:list.slice(0,MAX_PLAYERS).map(ps=>[name(ps).slice(0,60),
     cell('ps team',()=>isFn(ps.GetTeamNum)?ps.GetTeamNum():NT),cell('ps bot',()=>ps.bIsABot),
     cell('ps avatars',()=>isFn(ps.GetAvatarStates)?ps.GetAvatarStates().length:NT),cell('ps bodies',()=>isFn(ps.getAvatarPawns)?ps.getAvatarPawns().length:NT)])};
   });
  };
  // ---- actors of a class: bomb sites and team starts ----
  const scan=(cls)=>Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors);
  const sites=()=>{
   let c=null;try{c=global[spelled('JS_Bomb|Target|Zone')];}catch(e){}
   if(!isFn(c))return {'class':NT,count:NT,list:NT};
   return cell('site scan',()=>{
    const all=scan(c);
    return {'class':'found',count:all.length,list:all.slice(0,MAX_SITES).map(s=>{
     const b=(()=>{try{return LibSystem.GetActorBounds(s);}catch(e){fail('site bounds',e);return null;}})();
     return {name:name(s).slice(0,60),id:cell('site id',()=>s.BombsiteID),state:cell('site state',()=>s.BombsiteState),
      'plant-seconds':cell('site plant seconds',()=>s.BombPlantSeconds),at:cell('site at',()=>vec(s.K2_GetActorLocation())),
      origin:b?cell('site origin',()=>b.Origin===undefined?NT:vec(b.Origin)):'none',
      extent:b?cell('site extent',()=>b.BoxExtent===undefined?NT:vec(b.BoxExtent)):'none'};
    })};
   });
  };
  const teamStarts=()=>{
   let c=null;try{c=typeof ASpectreTeamStart!=='undefined'?ASpectreTeamStart:null;}catch(e){}
   if(!c)return {'class':NT,count:NT,list:NT};
   return cell('team start scan',()=>{
    const all=scan(c.StaticClass);
    const per={};
    const list=all.slice(0,MAX_STARTS).map(t=>{
     const r={name:name(t).slice(0,60),'starting-spawn-team':cell('start starting team',()=>t.StartingSpawnTeam),
      'spawn-team':cell('start spawn team',()=>t.SpawnTeam),team:cell('start team',()=>isFn(t.GetTeam)?t.GetTeam():NT),
      at:cell('start at',()=>vec(t.K2_GetActorLocation())),yaw:cell('start yaw',()=>Math.round(t.K2_GetActorRotation().Yaw))};
     return r;
    });
    for(const t of all){let k='?';try{k=String(t.StartingSpawnTeam);}catch(e){k='error';}per[k]=(per[k]||0)+1;}
    return {'class':'found',count:all.length,'by-starting-spawn-team':per,list,'list-omitted':Math.max(0,all.length-list.length)};
   });
  };
  // ---- the bomb's class (range only): resolved by its path, nothing made of it ----
  const bombClass=()=>{
   const r={path:BOMB_PATH};
   const t0=Date.now();
   let k=null;
   try{k=UClass.Load(BOMB_PATH);}catch(e){fail('bomb class',e);r.loaded='error: '+text(e).slice(0,ERROR_CHARS);return r;}
   r['load-ms']=Date.now()-t0;
   r.loaded=k?name(k):'none';
   if(!k)return r;
   r['default-object']=cell('bomb default object',()=>name(k.GetDefaultObject()));
   return r;
  };
  const plantClass=()=>{let c=null;try{c=global[spelled('JSGA_Plant|Bomb')];}catch(e){}return isFn(c)?'found':NT;};
  // ---- the game mode and the game state on a match map ----
  const modeFacts=gm=>{
   if(!gm)return 'none';
   return {'match-state':cell('match state',()=>isFn(gm.GetMatchState)?String(gm.GetMatchState()):NT),
    'max-rounds-per-role':cell('mode rounds per role',()=>gm.MaxRoundsPerRole),
    'max-rounds-per-role-overtime':cell('mode rounds per role overtime',()=>gm.MaxRoundsPerRoleOvertime),
    'max-rounds-per-match':cell('mode rounds per match',()=>gm.MaxRoundsPerMatch),
    'min-players-field':cell('mode min players field',()=>gm.MinPlayers),
    'min-players-call':cell('mode min players call',()=>isFn(gm.GetMinPlayers)?gm.GetMinPlayers():NT),
    'max-players':cell('mode max players',()=>gm.MaxPlayers),
    'num-players':cell('mode num players',()=>gm.NumPlayers),'num-bots':cell('mode num bots',()=>gm.NumBots),
    'waiting-to-start-seconds':cell('mode waiting seconds',()=>gm.WaitingToStartSeconds),
    options:cell('mode options',()=>{const o=gm.OptionsString;return o===undefined?NT:String(o).slice(0,300);})};
  };
  const stateFacts=gs=>{
   if(!gs)return 'none';
   return {'max-rounds-per-role':cell('state rounds per role',()=>gs.MaxRoundsPerRole),
    'max-rounds-per-role-overtime':cell('state rounds per role overtime',()=>gs.MaxRoundsPerRoleOvertime),
    'max-rounds-per-match':cell('state rounds per match',()=>gs.MaxRoundsPerMatch),
    'current-round':cell('state current round',()=>isFn(gs.GetCurrentRound)?gs.GetCurrentRound():NT),
    'round-state':cell('state round state',()=>isFn(gs.GetRoundState)?gs.GetRoundState():NT),
    remaining:cell('state remaining',()=>isFn(gs.GetRemainingTime)?gs.GetRemainingTime():NT),
    'max-avatars-per-player':cell('state max avatars',()=>isFn(gs.GetMaxAvatarsPerPlayer)?gs.GetMaxAvatarsPerPlayer():NT)};
  };
  // ---- the reply, in pages only if it must be ----
  const finish=out=>{
   out.counters=counters;out.errors=errors;out['cost-ms']=at();out.pages=1;
   const s=say(out);
   if(s.length<=MAX_REPLY){global.matchFacts={word,pages:[s]};return s;}
   const pages=[];for(let i=0;i<s.length;i+=PAGE_CHARS)pages.push(s.slice(i,i+PAGE_CHARS));
   global.matchFacts={word,pages};
   return say({word,version:VERSION,paged:1,pages:pages.length,page:0,length:s.length,chunk:pages[0]});
  };
  const refuse=(why,w)=>say({word,version:VERSION,refused:why,where:w,errors});
  // ---- the words ----
  if(word==='range'){
   const {w,pc,gs}=where();
   if(w.level!==RANGE_LEVEL)return refuse('not the practice range',w);
   const out={word,version:VERSION,kind:'range',where:w,frames:frames(gs)};
   out.owner=ownerBodies(pc);
   out.teams=teams(gs,pc);
   out.sites=sites();
   out['team-starts']=teamStarts();
   out.plant={'ability-class':plantClass(),
    'bodies-with-plant':Array.isArray(out.owner.bodies)?out.owner.bodies.filter(b=>b&&b.abilities&&b.abilities['has-plant']===1).length:NT};
   out.bomb=bombClass();
   out['frames-after']=frames(gs);
   return finish(out);
  }
  if(word==='map'||/^map-[1-9]$/.test(word)){
   const {w,pc,gm,gs}=where();
   if(typeof w.level!=='string'||/^error: /.test(w.level)||w.level===NT)return refuse('the level name is unreadable',w);
   if(w.level===MENU_LEVEL)return refuse('still the main menu',w);
   if(w.level===RANGE_LEVEL)return refuse('the practice range, not a match map',w);
   if(!gm)return refuse('no game mode yet',w);
   const out={word,version:VERSION,kind:'map',where:w,frames:frames(gs)};
   out.mode=modeFacts(gm);
   out.state=stateFacts(gs);
   out.teams=teams(gs,pc);
   out.players=players(gs);
   out.owner=ownerBodies(pc);
   out['team-starts']=teamStarts();
   out.sites=sites();
   out['frames-after']=frames(gs);
   return finish(out);
  }
  const page=/^page-(\d+)$/.exec(word);
  if(page){
   const m=global.matchFacts;
   if(!m||!Array.isArray(m.pages))return say({word,error:'no reading in this world'});
   const n=Number(page[1]);
   return say({word,version:VERSION,of:m.word,page:n,pages:m.pages.length,done:n+1>=m.pages.length,chunk:m.pages[n]===undefined?'':m.pages[n]});
  }
  return say({word,error:'unknown word',words:['range','map','map-<n>','page-<n>']});
 }catch(e){
  return say({word,error:text(e).slice(0,200)});
 }
})();
