// PROBE, for an unattended test session only: mod/probe/match-load.js (sessions matchload1 and
// matchload2) copied for session 'matchfacts1' (tools/pending/match/facts1/terms.md) with ONE added
// word form, and its own global (global.matchLoad2, version 2) so that it never meets a copy of the
// old file. The old file stays byte for byte. Not part of any build and not a step of the range setup.
// The added form (never run in the game before matchfacts1):
//   travel-<route>-<form>-<Map>_P-rounds<N>   (N one digit, 1 to 9) the route word below with one more
//                    travel option: ?MaxRoundsPerRole=<N> after game=<the Defusal class path>. The
//                    option's key is written as the game's own script writes it where the game mode
//                    reads it from the travel options: K2_InitGame, LibGameplay.GetIntOption(Options,
//                    "MaxRoundsPerRole", ...) (shipping bundle line 49807); one plain literal, so that the
//                    engine treats it as it treats the bundle's. The reply records the options and the
//                    key as this realm holds them. Everything else of the route word is unchanged.
// The notes below are the old file's (MEASURED in matchload2: the route word travel-level-long-Greenbelt_P
// loaded Greenbelt_P with the Defusal mode from the main menu, ready 6 s after the call).
// Notes and terms: tools/pending/block-1130/matchload.md, tools/pending/block-1130c/match-travel.md.
//
// What it is for. agent/MATCH-WITHOUT-SERVER.md section 5 and agent/ROADMAP-FULL-MATCH.md
// (stage 1 and its second reading): load one match map from the main menu with the game's
// own Defusal mode and no server, add nothing, and watch what the game's own code does.
//
// Everything here only reads, except the word 'travel' (and its variants), which makes ONE
// call of the game's own travel function: the menu controller's ClientTravelInternal, the
// function the bridge itself calls for the range (tools/LocalRangeBridge.cpp 311 finds it by
// that name, 827-835 call it with TRAVEL_Absolute and non-seamless: params byte 16 = 0).
// It loads one class with UClass.Load (as mod/probe/hit-facts.js 72 does; MEASURED to work in
// logs/feel-ver59-hit-facts.json). It writes no property, wraps nothing, adds no listener,
// sends no input and stands in for nothing.
//
// A script context does not outlive a level change (runner header, measured in run listen1;
// tools/start-merged.ps1: "Travel creates a fresh JS realm"). So the menu words and the
// match words run in two different realms, each with its own global.matchLoad, and the
// runner sends 'watch' only after the new world answers 'state' with ready 1.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord; this file clears it):
//   facts            READ ONLY, meant for the main menu: (a) the asset registry's World
//                    assets (UAssetRegistryHelpers.GetAssetRegistry().GetAssetsByClass; if
//                    that gives nothing, GetAssetsByPath('/Game/Maps', recursive)); whether
//                    the JS layer binds these at all is unknown (second reading: the script
//                    never calls them), and an error here is itself the finding; (b) the
//                    defaults of BP_DefusalGameMode_C (DefaultEngine.ini 429, GlobalDefault-
//                    GameMode) read from its class default object, fields only: MinPlayers,
//                    MaxPlayers, WaitingToStartSeconds, bDelayedStart, RoundTimers, ...
//                    (the same reading as the range probe mod/probe/match-range-facts.js's
//                    'defusal' and 'registry' sections, written by a colleague tonight; this
//                    copy is its own so that the session depends on no other)
//   travel           refuses unless: the level is MainMenu, the controller is the menu
//                    controller (BP_SpectrePlayerControllerForMenu_C, the bridge's own test),
//                    ClientTravelInternal is a function, no travel was asked in this realm,
//                    and the asset registry (the facts, read now if not yet read) names a
//                    match map. Preference: Greenbelt_P (the backend's defaultMap, READ
//                    runtime/backend/staticws/MtnConfigServiceRpc.GetConfigForClientV1Request.json),
//                    then Junction_P, Metro_P, Commons_P, Canal_P. URL:
//                    <package path>?game=/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C
//                    (the full class path; the 'Defusal' alias lacks _C, DefaultEngine.ini 432).
//   travel-<Map>_P   the same, only that one of the five names, only from the registry.
//   travel-<route>-<form>-<Map>_P   (block-1130c, tools/pending/block-1130c/match-travel.md) ONE call of
//                    another of the game's own ways to change maps, refused unless in the main menu with
//                    the menu controller, no travel asked in this realm, <Map>_P one of the five and the
//                    route's function a function here. Routes: 'level' calls
//                    LibGameplay.OpenLevel(GWorld, <level>, true, <options>) (LibGameplay = UGameplayStatics,
//                    bundle 197091; OpenLevel is a reflected function of GameplayStatics, logs/native-objects.tsv
//                    20130; bAbsolute true is TRAVEL_Absolute, as the bridge's call); 'console' calls
//                    UKismetSystemLibrary.ExecuteConsoleCommand(GWorld, 'open <level>?<options>', <menu pc>)
//                    (the call mod/probe/screen-shot.js makes for 'shot', MEASURED by the pictures; the
//                    engine's OPEN command word is in the image, UTF-16 at 0x7b8bd38, used at 0x5d237eb and
//                    0x588ab4c). Forms: 'long' is the registry's path when the facts name one, otherwise the
//                    GUESSED /Game/Maps/Production/<Name>/<Name>_P, the file the pak listing
//                    logs/map-file-list.txt names (Greenbelt_P line 271; the range's file, whose path is
//                    MEASURED to load, is listed the same way, line 666); 'short' is the bare <Map>_P, which
//                    the engine is expected to look up itself (INFERRED, never seen in this game). <options>
//                    is game=<the Defusal class path>. The reply records the route, the exact call, the
//                    level, the options (or the command) and the source, 'read' or 'guessed'.
//   travel-guess     the registry's path when it names Greenbelt_P (or another of the five);
//                    otherwise a GUESSED path /Game/Maps/Production/Greenbelt/Greenbelt_P, the
//                    pattern of ShootingRange_P and Tutorial_P (READ DefaultEngine.ini 433-434).
//                    The reply says 'read' or 'guessed'.
//   state            (default) what the current world is: level, controller, pawn, game mode,
//                    match state; ready 1 when the level is not MainMenu and a game mode
//                    exists, else 'not-ready' with the reason. 'knows-travel' says whether this
//                    realm asked the travel (0 in a fresh realm).
//   watch            installed once in the new world: a timer every 1 s, at most 160 s and 170
//                    rows, that only reads (see 'row' below). In a world that is not ready it
//                    installs nothing and answers 'not-ready' with what it sees.
//   collect, collect-<n>   pages of about 30,000 characters: the overview (report and the
//                    once-values), then one item per row.
//   report           the overview without rows.
//   stop             ends the timer (always cleared) and removes global.matchLoad.
//
// One row (labels lower-case and hyphenated on purpose: the engine rewrites reflected names
// in script text, string literals included; FIRST-PRINCIPLES.md 272):
//   ms (since the watch began), frame (LibSystem.GetFrameCount), fixed-frame
//   (LibFixedTick.GetCurrentFrame on the game state, bundle 19095), level, match-state
//   (gm.GetMatchState(), bundle 50048), round-state (gs.GetRoundState(), 47072), remaining
//   (gs.GetRemainingTime(), a native of SpectreMatchGameState, logs/range-objects.tsv 17554),
//   round (gs.GetCurrentRound(), 18257), num-players / num-bots (the engine's AGameMode
//   fields NumPlayers / NumBots), min-players (gm.GetMinPlayers(), the gate's own call,
//   bundle 50054) and min-players-field (gm.MinPlayers), players-in-array, players (at most
//   12, columns in once.player-columns: name, team GetTeamNum(), bot bIsABot, avatars
//   GetAvatarStates().length, bodies getAvatarPawns().length, alive NumAvatarStatesAlive(),
//   carrier: indexes of avatar states with IsCarryingBomb()), pc (controller, its class,
//   pawn, pawn-role GetLocalRole(), fully-initialized IsPlayerClientFullyInitialized(),
//   bundle 50070), sites (bomb sites found, a class scan every 10 s), planted
//   (gm.hasBombBeenPlanted(), 49230), carrier (first avatar found carrying), cost-ms.
// A read that throws leaves 'error: <message>' in its cell; booleans are 1 / 0; a missing
// object is 'none'. Nothing throws out of the timer.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'state');global.scriptStageWord=undefined;
 try{
  if(global.Merged)throw Error('Original standalone game required');
  const VERSION=2,EVERY_MS=1000,WATCH_MS=160000,MAX_ROWS=170,MAX_PLAYERS=12,MAX_AVATARS=3,SITE_SCAN_MS=10000,
   MAX_ERRORS=24,ERROR_CHARS=60,MAX_TICK_ERRORS=10,PAGE_CHARS=30000,MAX_REPLY=38000,MAX_MAPS=120,MAX_SITES=6;
  // Paths and type names are spelled in pieces so that no rewrite can touch them.
  const spelled=s=>s.split('|').join('');
  const MODE_PATH=spelled('/Game/Gameplay/Game|Modes/BP_Defusal|Game|Mode.BP_Defusal|Game|Mode_C');
  const MAPS=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spelled);
  const GUESS_ROOT=spelled('/Game/Maps/Pro|duction/');
  const MENU_LEVEL=spelled('Main|Menu'),MENU_PC=spelled('PlayerController|ForMenu');
  let st=global.matchLoad2;
  if(st&&st.version!==VERSION){try{st.dispose('a new version');}catch(e){}st=undefined;global.matchLoad2=undefined;}
  if(!st){
   const began=Date.now();
   st={version:VERSION,began,facts:null,travel:null,watch:null,errors:[],counters:{'cell-errors':0,ticks:0,'tick-errors':0,'site-scans':0,'rows-refused':0}};
   global.matchLoad2=st;
  }
  const at=()=>Date.now()-st.began;
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
  const bit=v=>v===true?1:v===false?0:v;
  const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
  const cell=(label,f)=>{try{const v=f();return v===undefined||v===null?'none':r3(bit(v));}catch(e){st.counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const name=o=>o?text(o).slice(0,90):'none';
  const kind=(o,n)=>{try{return o?typeof o[n]:'no object';}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const levelNow=()=>{try{return String(LibGameplay.GetCurrentLevelName(GWorld,true));}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const pcNow=()=>{try{return LibGameplay.GetPlayerController(GWorld,0)||null;}catch(e){return null;}};
  const gmNow=()=>{try{return LibGameplay.GetGameMode(GWorld)||null;}catch(e){return null;}};
  const gsNow=()=>{try{return LibGameplay.GetGameState(GWorld)||null;}catch(e){return null;}};
  const sees=()=>{
   const pc=pcNow(),gm=gmNow(),gs=gsNow();
   let pawn=null;try{pawn=pc?pc.K2_GetPawn():null;}catch(e){}
   return {level:levelNow(),'net-mode':cell('net mode',()=>LibJavascript.GetNetMode(GWorld)),
    controller:name(pc),'controller-class':pc?cell('controller class',()=>name(pc.GetClass())):'none',
    pawn:name(pawn),mode:name(gm),'mode-class':gm?cell('mode class',()=>name(gm.GetClass())):'none',
    state:name(gs),'match-state':gm?cell('match state',()=>String(gm.GetMatchState())):'none',
    'knows-travel':st.travel?1:0};
  };
  const readiness=s=>{
   if(/^error: /.test(s.level))return 'the level name is unreadable';
   if(!s.level)return 'no level name yet';
   if(s.level===MENU_LEVEL)return 'still the main menu';
   if(s.mode==='none')return 'no game mode yet';
   return '';
  };
  // ---- facts (read only) ----
  const listOf=res=>{
   if(!res)return null;
   if(Array.isArray(res))return res;
   if(res.OutAssetData)return Array.from(res.OutAssetData);
   return null;
  };
  const readRegistry=()=>{
   const reg={};
   let helpers=null;
   try{if(typeof UAssetRegistryHelpers!=='undefined'&&UAssetRegistryHelpers){helpers=UAssetRegistryHelpers;reg.helpers='UAssetRegistryHelpers';}}catch(e){}
   try{if(!helpers&&typeof AssetRegistryHelpers!=='undefined'&&AssetRegistryHelpers){helpers=AssetRegistryHelpers;reg.helpers='AssetRegistryHelpers';}}catch(e){}
   if(!helpers){reg.helpers='none';reg.error='no asset registry binding in this script layer';return reg;}
   reg['get-registry-kind']=kind(helpers,'GetAssetRegistry');
   let r=null;
   try{r=helpers.GetAssetRegistry();}catch(e){fail('GetAssetRegistry',e);reg.error='GetAssetRegistry: '+text(e).slice(0,120);return reg;}
   if(!r){reg.error='GetAssetRegistry gave nothing';return reg;}
   reg.registry=name(r);
   reg['by-class-kind']=kind(r,'GetAssetsByClass');reg['by-path-kind']=kind(r,'GetAssetsByPath');
   let list=null;
   // Out parameters are left out of the call and come back as a field of the answer, as the
   // game's own GetAllActorsOfClass(this, cls).OutActors does (bundle 7568).
   try{list=listOf(r.GetAssetsByClass(spelled('Wor|ld'),false));reg['by-class']=list?list.length:'no list in the reply';}
   catch(e){fail('GetAssetsByClass',e);reg['by-class']='error: '+text(e).slice(0,120);}
   if(!list||!list.length){
    try{
     const all=listOf(r.GetAssetsByPath(spelled('/Game/Ma|ps'),true,false));
     reg['by-path']=all?all.length:'no list in the reply';
     if(all)list=all.filter(a=>{try{return /World/.test(String(a.AssetClass));}catch(e){return false;}});
    }catch(e){fail('GetAssetsByPath',e);reg['by-path']='error: '+text(e).slice(0,120);}
   }
   const packages=[];
   for(const a of list||[]){
    let p='';
    try{p=String(a.PackageName);}catch(e){}
    if(!p||p==='None'){try{p=String(a.ObjectPath).split('.')[0];}catch(e){}}
    if(p&&packages.indexOf(p)<0)packages.push(p);
   }
   packages.sort();
   reg.total=packages.length;
   reg.maps=packages.slice(0,MAX_MAPS);
   if(packages.length>MAX_MAPS)reg['maps-omitted']=packages.length-MAX_MAPS;
   reg['match-maps']={};
   for(const n of MAPS){const hit=packages.find(p=>p.endsWith('/'+n));reg['match-maps'][n]=hit||'none';}
   const range=packages.find(p=>p.endsWith('/'+spelled('Shooting|Range_P')));
   reg['range-listed']=range||'none';
   return reg;
  };
  const readMode=()=>{
   const m={path:MODE_PATH};
   let cls=null,cdo=null;
   try{cls=UClass.Load(MODE_PATH);}catch(e){fail('UClass.Load',e);m.error='UClass.Load: '+text(e).slice(0,120);return m;}
   if(!cls){m.error='UClass.Load gave nothing';return m;}
   m['class']=name(cls);
   try{cdo=cls.GetDefaultObject();}catch(e){fail('GetDefaultObject',e);m.error='GetDefaultObject: '+text(e).slice(0,120);return m;}
   m.cdo=name(cdo);
   if(!cdo)return m;
   const v=(label,f)=>{m[label]=cell('cdo '+label,f);};
   v('min-players',()=>cdo.MinPlayers);
   v('max-players',()=>cdo.MaxPlayers);
   // Only fields of the default object: no function is called on it (a native getter on a
   // default object has no world; the live GetMinPlayers() is read by the watch rows).
   v('min-players-pie',()=>cdo.MinPlayersForPIE);
   v('max-num-teams',()=>cdo.MaxNumTeams);
   v('max-players-per-team',()=>cdo.MaxPlayersPerTeam);
   v('waiting-to-start-seconds',()=>cdo.WaitingToStartSeconds);
   v('delayed-start',()=>cdo.bDelayedStart);
   v('round-timers',()=>JSON.stringify(cdo.RoundTimers).slice(0,300));
   v('max-rounds-per-role',()=>cdo.MaxRoundsPerRole);
   v('max-rounds-per-match',()=>cdo.MaxRoundsPerMatch);
   v('elimination-rules',()=>cdo.bEnableEliminationRules);
   v('max-bots',()=>cdo.MaxBots);
   v('controller-class',()=>name(cdo.PlayerControllerClass));
   v('pawn-class',()=>name(cdo.DefaultPawnClass));
   v('state-class',()=>name(cdo.GameStateClass));
   v('defuser-class',()=>name(cdo.BombDefusalDeviceEquippableClass));
   v('objective-manager-class',()=>name(cdo.ObjectiveManagerClass));
   m['min-players-kind']=kind(cdo,'GetMinPlayers');
   return m;
  };
  // The travel routes this realm offers, by kind only: nothing is called (block-1130c).
  const statics=()=>{try{return typeof LibGameplay!=='undefined'?LibGameplay:null;}catch(e){return null;}};
  const system=()=>{try{return typeof UKismetSystemLibrary!=='undefined'?UKismetSystemLibrary:null;}catch(e){return null;}};
  const readRoutes=()=>{
   const pc=pcNow();
   return {'open-level-kind':kind(statics(),'OpenLevel'),'console-command-kind':kind(system(),'ExecuteConsoleCommand'),
    'client-travel-internal-kind':kind(pc,'ClientTravelInternal'),'pc-console-command-kind':kind(pc,'ConsoleCommand'),
    'pc-client-travel-kind':kind(pc,'ClientTravel')};
  };
  const readFacts=()=>{
   const t0=Date.now();
   const f={at:at(),where:sees()};
   try{f.routes=readRoutes();}catch(e){fail('routes',e);f.routes={error:'error: '+text(e).slice(0,120)};}
   try{f.registry=readRegistry();}catch(e){fail('registry',e);f.registry={error:'error: '+text(e).slice(0,120)};}
   try{f.mode=readMode();}catch(e){fail('mode',e);f.mode={error:'error: '+text(e).slice(0,120)};}
   f['cost-ms']=Date.now()-t0;
   return f;
  };
  const choose=w=>{
   const named=(st.facts&&st.facts.registry&&st.facts.registry['match-maps'])||{};
   let want=MAPS;
   if(w!=='travel'&&w!=='travel-guess'){
    const n=w.slice(7);
    if(MAPS.indexOf(n)<0)return {path:null,why:'not one of the five match maps: '+n.slice(0,40)};
    want=[n];
   }
   for(const n of want){const p=named[n];if(typeof p==='string'&&p.indexOf('/')===0)return {path:p,map:n,source:'read: asset registry'};}
   if(w==='travel-guess'){const n=MAPS[0];return {path:GUESS_ROOT+n.replace(/_P$/,'')+'/'+n,map:n,source:'guessed: /Game/Maps/Production/<Name>/<Name>_P, the pattern of ShootingRange_P and Tutorial_P (DefaultEngine.ini)'};}
   return {path:null,why:'the asset registry names no match map'+(st.facts&&st.facts.registry&&st.facts.registry.error?' ('+String(st.facts.registry.error).slice(0,100)+')':'')};
  };
  // ---- the watcher (read only) ----
  const siteClass=()=>{try{const c=global[spelled('JS_Bomb|Target|Zone')];return typeof c==='function'?c:null;}catch(e){return null;}};
  const makeWatch=()=>{
   const pc0=pcNow(),gm0=gmNow(),gs0=gsNow();
   const w={active:false,why:'',started:Date.now(),ended:null,level:levelNow(),rows:[],once:null,sites:[],siteScanAt:-1e9,timer:null};
   const sinceStart=()=>Date.now()-w.started;
   const scanSites=()=>{
    const c=siteClass();
    if(!c){w.sites='no site class';return;}
    st.counters['site-scans']++;
    try{w.sites=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,c).OutActors).slice(0,MAX_SITES).map(s=>({name:name(s).slice(0,60),id:cell('site id',()=>s.BombsiteID)}));}
    catch(e){fail('site scan',e);w.sites='error: '+text(e).slice(0,ERROR_CHARS);}
   };
   const player=(ps)=>{
    let carrier=[];
    try{const list=Array.from(ps.GetAvatarStates()).slice(0,MAX_AVATARS);list.forEach((as,i)=>{try{if(as&&as.IsCarryingBomb())carrier.push(i);}catch(e){}});}catch(e){carrier='error: '+text(e).slice(0,ERROR_CHARS);}
    return [name(ps).slice(0,60),cell('ps team',()=>ps.GetTeamNum()),cell('ps bot',()=>ps.bIsABot),
     cell('ps avatars',()=>ps.GetAvatarStates().length),cell('ps bodies',()=>ps.getAvatarPawns().length),
     cell('ps alive',()=>ps.NumAvatarStatesAlive()),carrier];
   };
   w.once={level:w.level,mode:name(gm0),'mode-class':gm0?cell('once mode class',()=>name(gm0.GetClass())):'none',
    state:name(gs0),'state-class':gs0?cell('once state class',()=>name(gs0.GetClass())):'none',
    controller:name(pc0),'controller-class':pc0?cell('once controller class',()=>name(pc0.GetClass())):'none',
    'net-mode':cell('once net mode',()=>LibJavascript.GetNetMode(GWorld)),
    'waiting-to-start-seconds':gm0?cell('once waiting',()=>gm0.WaitingToStartSeconds):'none',
    'min-players-field':gm0?cell('once min field',()=>gm0.MinPlayers):'none',
    'max-players':gm0?cell('once max players',()=>gm0.MaxPlayers):'none',
    'delayed-start':gm0?cell('once delayed start',()=>gm0.bDelayedStart):'none',
    'round-timers':gm0?cell('once round timers',()=>JSON.stringify(gm0.RoundTimers).slice(0,300)):'none',
    'elimination-rules':gm0?cell('once elimination',()=>gm0.bEnableEliminationRules):'none',
    'objective-manager':gm0?cell('once manager',()=>name(gm0.DefusalObjectiveManager)):'none',
    'max-avatars-per-player':gs0?cell('once max avatars',()=>gs0.GetMaxAvatarsPerPlayer()):'none',
    'site-class':siteClass()?'found':'missing','began-epoch':w.started,
    'player-columns':['name','team','bot','avatars','bodies','alive','carrier'],
    'every-ms':EVERY_MS,'watch-ms':WATCH_MS,'max-rows':MAX_ROWS};
   w.row=function(){
    const t0=Date.now();
    const pc=pcNow(),gm=gmNow(),gs=gsNow();
    const r={ms:sinceStart(),frame:cell('frame',()=>Number(LibSystem.GetFrameCount())),
     'fixed-frame':gs?cell('fixed frame',()=>LibFixedTick.GetCurrentFrame(gs)):'none',level:levelNow()};
    r['match-state']=gm?cell('match state',()=>String(gm.GetMatchState())):'none';
    r['round-state']=gs?cell('round state',()=>gs.GetRoundState()):'none';
    r.remaining=gs?cell('remaining',()=>gs.GetRemainingTime()):'none';
    r.round=gs?cell('round',()=>gs.GetCurrentRound()):'none';
    r['num-players']=gm?cell('num players',()=>gm.NumPlayers):'none';
    r['num-bots']=gm?cell('num bots',()=>gm.NumBots):'none';
    r['min-players']=gm?cell('min players',()=>gm.GetMinPlayers()):'none';
    r['min-players-field']=gm?cell('min players field',()=>gm.MinPlayers):'none';
    r['team-roles']=gs?cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(',')):'none';
    let list=[];
    if(gs){try{list=Array.from(gs.PlayerArray);}catch(e){fail('player array',e);r['players-error']='error: '+text(e).slice(0,ERROR_CHARS);}}
    r['players-in-array']=list.length;
    r.players=list.slice(0,MAX_PLAYERS).map(ps=>{try{return player(ps);}catch(e){return ['error: '+text(e).slice(0,ERROR_CHARS)];}});
    let carrier='none';
    for(const p of r.players){if(Array.isArray(p[6])&&p[6].length){carrier=p[0]+' avatar '+p[6][0];break;}}
    r.carrier=carrier;
    let pawn=null;try{pawn=pc?pc.K2_GetPawn():null;}catch(e){}
    r.pc=pc?{name:name(pc).slice(0,70),pawn:name(pawn).slice(0,70),'pawn-role':pawn?cell('pawn role',()=>pawn.GetLocalRole()):'none',
     'fully-initialized':cell('fully initialized',()=>pc.IsPlayerClientFullyInitialized())}:'none';
    if(sinceStart()-w.siteScanAt>=SITE_SCAN_MS){w.siteScanAt=sinceStart();scanSites();}
    r.sites=Array.isArray(w.sites)?w.sites.length:w.sites;
    r.planted=gm?cell('planted',()=>typeof gm.hasBombBeenPlanted==='function'?gm.hasBombBeenPlanted():'absent'):'none';
    r['cost-ms']=Date.now()-t0;
    return r;
   };
   w.end=why=>{
    if(w.timer!==null){try{clearInterval(w.timer);}catch(e){}w.timer=null;}
    if(!w.active)return {already:true,why:w.why};
    w.active=false;w.why=String(why||'ended').slice(0,80);w.ended=sinceStart();
    return {why:w.why};
   };
   w.tick=()=>{
    if(!w.active)return;
    try{
     st.counters.ticks++;
     if(sinceStart()>=WATCH_MS){w.end('time cap');return;}
     if(w.rows.length>=MAX_ROWS){st.counters['rows-refused']++;w.end('row cap');return;}
     const lv=levelNow();
     if(lv!==w.level){w.end('the level changed to '+lv.slice(0,40));return;}
     w.rows.push(w.row());
    }catch(e){
     fail('tick',e);
     try{st.counters['tick-errors']++;if(st.counters['tick-errors']>=MAX_TICK_ERRORS)w.end('tick errors');}catch(x){if(w.timer!==null){try{clearInterval(w.timer);}catch(y){}w.timer=null;}}
    }
   };
   w.start=()=>{
    w.active=true;
    w.tick();
    if(w.active)w.timer=setInterval(()=>{try{w.tick();}catch(e){try{if(w.timer!==null){clearInterval(w.timer);w.timer=null;}w.active=false;w.why='tick threw';}catch(x){}}},EVERY_MS);
   };
   return w;
  };
  const report=()=>{
   const w=st.watch;
   return {version:VERSION,at:at(),level:levelNow(),
    watch:w?{active:w.active,why:w.why,ended:w.ended,rows:w.rows.length,sites:w.sites}:'none',
    travel:st.travel||'none',counters:Object.assign({},st.counters),errors:st.errors.slice()};
  };
  st.dispose=function(why){return st.watch?st.watch.end(why||'disposed'):{already:true,why:'no watch'};};
  const fit=out=>{
   let s=say(out);
   if(s.length>MAX_REPLY&&out.facts&&out.facts.registry&&Array.isArray(out.facts.registry.maps)){
    const reg=out.facts.registry;let omitted=0;
    while(reg.maps.length&&s.length>MAX_REPLY){reg.maps.pop();omitted++;reg['maps-trimmed']=omitted;s=say(out);}
   }
   if(s.length>MAX_REPLY)s=say({word,error:'reply too long',length:s.length});
   return s;
  };
  // ---- the words ----
  if(word==='facts'){
   st.facts=readFacts();
   return fit({word,facts:st.facts,report:report()});
  }
  const routeWord=/^travel-(level|console)-(long|short)-([A-Za-z]+_P)(?:-rounds([1-9]))?$/.exec(word);
  if(routeWord){
   const route=routeWord[1],form=routeWord[2],map=routeWord[3],rounds=routeWord[4]||'';
   // The key as the game's script writes it at bundle line 49807 (see the header).
   const ROUNDS_KEY='MaxRoundsPerRole';
   const where=sees();
   const refuse=why=>say({word,'travel-asked':false,refused:why,where,travel:st.travel||'none',report:report()});
   if(st.travel)return refuse('a travel was already asked in this world');
   if(where.level!==MENU_LEVEL)return refuse('not the main menu');
   const pc=pcNow();
   if(!pc||text(pc).indexOf(MENU_PC)<0)return refuse('not the menu controller');
   if(MAPS.indexOf(map)<0)return refuse('not one of the five match maps: '+map.slice(0,40));
   const lib=route==='level'?statics():system();
   const fk=route==='level'?kind(lib,'OpenLevel'):kind(lib,'ExecuteConsoleCommand');
   if(fk!=='function')return refuse('the '+route+' route function is not a function here: '+fk);
   if(!st.facts)st.facts=readFacts();
   let level=map,source='guessed: the short name '+map+'; the engine is expected to find the package itself (INFERRED, not seen in this game)';
   if(form==='long'){
    const named=(st.facts&&st.facts.registry&&st.facts.registry['match-maps'])||{};
    const p=named[map];
    if(typeof p==='string'&&p.indexOf('/')===0){level=p;source='read: asset registry';}
    else{level=GUESS_ROOT+map.replace(/_P$/,'')+'/'+map;source='guessed: '+level+', the file the pak listing logs/map-file-list.txt names, not confirmed by this game';}
   }
   const options=spelled('ga|me=')+MODE_PATH+(rounds?'?'+ROUNDS_KEY+'='+rounds:'');
   const url=level+'?'+options;
   if(url.length>=1000)return refuse('url too long');
   st.travel={route,form,map,level,options,url,source,word,at:at(),called:0,'travel-type':'absolute',seamless:0,'rounds-asked':rounds?Number(rounds):'none','rounds-key':rounds?ROUNDS_KEY:'none'};
   if(route==='level'){
    st.travel.call='LibGameplay.'+spelled('Open|Level')+'(GWorld, level, true, options)';
    try{const back=lib.OpenLevel(GWorld,level,true,options);st.travel.called=1;st.travel.returned=back===undefined?'none':typeof back;}
    catch(e){fail('travel call',e);st.travel.error=text(e).slice(0,160);}
   }else{
    const command=spelled('op|en ')+url;
    st.travel.command=command;
    st.travel.call='UKismetSystemLibrary.'+spelled('Execute|Console|Command')+'(GWorld, command, menu controller)';
    try{const back=lib.ExecuteConsoleCommand(GWorld,command,pc);st.travel.called=1;st.travel.returned=back===undefined?'none':typeof back;}
    catch(e){fail('travel call',e);st.travel.error=text(e).slice(0,160);}
   }
   return say({word,'travel-asked':st.travel.called===1,travel:st.travel,where,report:report()});
  }
  if(word==='travel'||word.indexOf('travel-')===0){
   const where=sees();
   const refuse=why=>say({word,'travel-asked':false,refused:why,where,travel:st.travel||'none',report:report()});
   if(st.travel)return refuse('a travel was already asked in this world');
   if(where.level!==MENU_LEVEL)return refuse('not the main menu');
   const pc=pcNow();
   if(!pc||text(pc).indexOf(MENU_PC)<0)return refuse('not the menu controller');
   if(kind(pc,'ClientTravelInternal')!=='function')return refuse('the travel function is not a function here: '+kind(pc,'ClientTravelInternal'));
   if(!st.facts)st.facts=readFacts();
   const choice=choose(word);
   if(!choice.path)return say({word,'travel-asked':false,refused:choice.why,where,'match-maps':(st.facts.registry&&st.facts.registry['match-maps'])||'none',report:report()});
   const url=choice.path+'?'+spelled('ga|me=')+MODE_PATH;
   if(url.length>=1000)return refuse('url too long');
   let guid=null;
   try{guid=typeof FGuid==='function'?new FGuid():null;}catch(e){guid=null;}
   if(!guid)guid={A:0,B:0,C:0,D:0};
   st.travel={url,map:choice.map,source:choice.source,word,at:at(),called:0,'travel-type':0,seamless:0};
   try{pc.ClientTravelInternal(url,0,false,guid);st.travel.called=1;}
   catch(e){fail('travel call',e);st.travel.error=text(e).slice(0,160);}
   return say({word,'travel-asked':st.travel.called===1,travel:st.travel,where,report:report()});
  }
  if(word==='state'){
   const s=sees();const why=readiness(s);
   const out={word,ready:why?0:1,sees:s};
   if(why)out['not-ready']=why;
   if(st.watch)out.watch={active:st.watch.active,why:st.watch.why,rows:st.watch.rows.length};
   return say(out);
  }
  if(word==='watch'){
   if(st.watch&&st.watch.active)return say({word,started:false,'already-watching':true,report:report()});
   if(st.watch)return say({word,started:false,'watched-before':true,why:st.watch.why,report:report()});
   const s=sees();const why=readiness(s);
   if(why)return say({word,started:false,'not-ready':why,sees:s});
   const w=makeWatch();st.watch=w;w.start();
   return say({word,started:w.active,why:w.why,once:w.once,'first-row':w.rows[0]||'none',report:report()});
  }
  if(word==='report')return say({word,report:report(),once:st.watch?st.watch.once:'none'});
  if(word==='collect'||/^collect-\d+$/.test(word)){
   const w=st.watch;
   if(!w)return say({word,error:'not watching in this world',sees:sees()});
   const items=[{kind:'overview',report:report(),once:w.once}].concat(w.rows.map(r=>Object.assign({kind:'row'},r)));
   const pages=[];let cur=[],used=0;
   for(let it of items){
    let s=JSON.stringify(it);if(s===undefined)continue;
    if(s.length>PAGE_CHARS){it={kind:'cut',of:it.kind,text:s.slice(0,PAGE_CHARS-400)};s=JSON.stringify(it);}
    if(cur.length&&used+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];used=0;}
    cur.push(it);used+=s.length+1;
   }
   if(cur.length)pages.push(cur);
   const m=/^collect-(\d+)$/.exec(word);
   const page=m?Number(m[1]):(w.cursor||0);
   w.cursor=page+1;
   return say({word,page,pages:pages.length,done:page+1>=pages.length,active:w.active,items:pages[page]||[]});
  }
  if(word==='stop'){
   const stopped=st.dispose('stopped by the stage');const rep=report();
   global.matchLoad2=undefined;
   return say({word,stopped,removed:global.matchLoad2===undefined,report:rep});
  }
  return say({word,error:'unknown word',words:['facts','travel','travel-guess','travel-<Map>_P','travel-<level|console>-<long|short>-<Map>_P','travel-<level|console>-<long|short>-<Map>_P-rounds<N>','state','watch','report','collect','collect-<n>','stop']});
 }catch(e){
  return say({word,error:text(e).slice(0,200)});
 }
})();
