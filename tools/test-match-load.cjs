'use strict';
// Offline check of mod/probe/match-load.js on stand-ins: a main menu world with its menu
// controller, the asset registry and the Defusal class default object, and a match world
// with its game mode, game state, player states, a bomb site, and the clock and timers.
// Nothing here is the game: what the game really answers is not known from here. It shows
// the words, that the travel is refused without a path, that 'travel-guess' says 'guessed',
// that a world still loading gets 'not-ready', the caps on time and rows, paging, that
// stop clears the timer, and that each break leaves 'error: ...' in its own cell only.
// ENV MATCH_LOAD=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.MATCH_LOAD||path.join(root,'mod/probe/match-load.js'),'utf8');
const MODE='/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C';
const GREEN='/Game/Maps/Production/Greenbelt/Greenbelt_P';

function fixture(opt={},src=source){
 const writes=[],calls=[];
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;}});
 let clock=5000000;const timers=new Map();let nextId=1;
 const w={world:opt.world||'menu',registry:opt.registry!==undefined?opt.registry:'full',byClassThrows:false,minThrows:false,levelThrows:false,noMode:false};
 const asset=p=>({PackageName:p,ObjectPath:p+'.'+p.split('/').pop(),AssetClass:'World'});
 const registry=guard('registry',{toString:()=>'[AssetRegistryImpl_0]',
  GetAssetsByClass:(n,arr,sub)=>{calls.push('GetAssetsByClass:'+n);if(w.byClassThrows)throw new Error('binding refused');
   if(w.registry==='empty')return {OutAssetData:[]};
   return {OutAssetData:[asset('/Game/Maps/FrontEnd/MainMenu'),asset('/Game/Maps/Production/ShootingRange/ShootingRange_P'),asset(GREEN),asset('/Game/Maps/Production/Junction/Junction_P')]};},
  GetAssetsByPath:(p,arr,rec,disk)=>{calls.push('GetAssetsByPath:'+p);if(w.registry==='empty')return {OutAssetData:[]};
   return {OutAssetData:[asset('/Game/Maps/Production/Metro/Metro_P'),{PackageName:'/Game/Maps/Production/Metro/M_Thing',AssetClass:'Material'}]};}});
 const cdo=guard('cdo',{toString:()=>'[Default__BP_DefusalGameMode_C]',MinPlayers:6,MaxPlayers:6,GetMinPlayers:()=>6,MinPlayersForPIE:1,MaxNumTeams:2,MaxPlayersPerTeam:3,
  WaitingToStartSeconds:120,bDelayedStart:false,RoundTimers:{PreparationSeconds:40,CombatSeconds:120},MaxRoundsPerRole:7,MaxRoundsPerMatch:14,bEnableEliminationRules:true,
  PlayerControllerClass:{toString:()=>'[BP_SpectrePlayerController_C]'},DefaultPawnClass:null,GameStateClass:{toString:()=>'[BP_DefusalGameState_C]'}});
 const menuPc=guard('menu-pc',{toString:()=>'[BP_SpectrePlayerControllerForMenu_C_0 - <<APlayerController>>]',GetClass:()=>({toString:()=>'[BP_SpectrePlayerControllerForMenu_C]'}),
  K2_GetPawn:()=>null,ClientTravelInternal:(url,type,seamless,guid)=>{calls.push(['travel',url,type,seamless,typeof guid]);}});
 const menuGm=guard('menu-gm',{toString:()=>'[BP_MenuGameMode_C_0]',GetClass:()=>({toString:()=>'[BP_MenuGameMode_C]'}),GetMatchState:()=>'InProgress'});
 const avatar=(label,carry)=>guard(label,{toString:()=>'['+label+']',IsCarryingBomb:()=>carry});
 const ps=(label,team,bot,carry)=>guard(label,{toString:()=>'['+label+' - <<ASpectrePlayerState>>]',GetTeamNum:()=>team,bIsABot:bot,
  GetAvatarStates:()=>[avatar(label+'-a0',carry),avatar(label+'-a1',false)],getAvatarPawns:()=>[{},{}],NumAvatarStatesAlive:()=>2});
 const players=[ps('player',0,false,false),ps('bot-1',1,true,true)];
 const pawn=guard('pawn',{toString:()=>'[BP_SpectrePlayerPawn_C_0]',GetLocalRole:()=>3});
 const matchPc=guard('match-pc',{toString:()=>'[BP_SpectrePlayerController_C_0 - <<APlayerController>>]',GetClass:()=>({toString:()=>'[BP_SpectrePlayerController_C]'}),
  K2_GetPawn:()=>pawn,IsPlayerClientFullyInitialized:()=>true,ClientTravelInternal:()=>{calls.push('travel from the match');}});
 const gs=guard('gs',{toString:()=>'[BP_DefusalGameState_C_0]',GetClass:()=>({toString:()=>'[BP_DefusalGameState_C]'}),GetRoundState:()=>0,GetRemainingTime:()=>0,GetCurrentRound:()=>0,
  TeamRoles:[1,2],PlayerArray:players,GetMaxAvatarsPerPlayer:()=>2});
 const gm=guard('gm',{toString:()=>'[BP_DefusalGameMode_C_0]',GetClass:()=>({toString:()=>'[BP_DefusalGameMode_C]'}),GetMatchState:()=>'WaitingToStart',
  NumPlayers:1,NumBots:0,MinPlayers:6,GetMinPlayers:()=>{if(w.minThrows)throw new Error('min broke');return 6;},WaitingToStartSeconds:120,MaxPlayers:6,bDelayedStart:false,
  RoundTimers:{},bEnableEliminationRules:true,DefusalObjectiveManager:{toString:()=>'[JS_DefusalObjectiveManager_0]'},hasBombBeenPlanted:()=>false});
 const site=guard('site',{toString:()=>'[BP_BombTargetZone_C_A]',BombsiteID:0});
 function JS_BombTargetZone(){}
 const level=()=>{if(w.levelThrows)throw new Error('level broke');return w.world==='menu'?'MainMenu':'Greenbelt_P';};
 const ctx={
  LibJavascript:{GetNetMode:()=>0},
  UKismetSystemLibrary:{ExecuteConsoleCommand:(world,command,player)=>{calls.push(['console',command,player===menuPc?'menu-pc':String(player),world===ctx.GWorld]);if(w.routeThrows)throw new Error('console refused');}},
  LibGameplay:{GetCurrentLevelName:()=>level(),
   OpenLevel:(world,levelName,absolute,options)=>{calls.push(['open-level',levelName,absolute,options,world===ctx.GWorld]);if(w.routeThrows)throw new Error('open refused');},
   GetPlayerController:()=>w.world==='menu'?menuPc:matchPc,
   GetGameMode:()=>w.world==='menu'?menuGm:(w.world==='loading'||w.noMode?null:gm),
   GetGameState:()=>w.world==='match'?gs:null,
   GetAllActorsOfClass:(world,c)=>{calls.push('scan');return {OutActors:c===JS_BombTargetZone?[site]:[]};}},
  LibSystem:{GetFrameCount:()=>Math.floor(clock/8)},
  LibFixedTick:{GetCurrentFrame:()=>Math.floor(clock/16)},
  UClass:{Load:p=>{calls.push('load:'+p);if(p!==MODE)throw new Error('bad path '+p);return {toString:()=>'[BP_DefusalGameMode_C]',GetDefaultObject:()=>cdo};}},
  JS_BombTargetZone,
  FGuid:function(){this.A=0;},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 if(w.registry!=='none')ctx.UAssetRegistryHelpers={GetAssetRegistry:()=>registry};
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(src,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const advance=ms=>{const end=clock+ms;while(clock<end){clock+=50;for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due+=tm.ms;tm.f();}}};
 // A level change makes a fresh realm: the game's globals stay, the probe's global goes.
 const travelTo=world=>{w.world=world;vm.runInContext('global.matchLoad=undefined;',ctx);};
 return {ctx,w,send,advance,timers,writes,calls,travelTo,gm,gs};
}
const travels=f=>f.calls.filter(c=>Array.isArray(c)&&c[0]==='travel');
const isError=v=>typeof v==='string'&&v.startsWith('error: ');

test('1 Aux without a world; the word is cleared; the default word is state; an unknown word',()=>{
 const f=fixture();delete f.ctx.GWorld;f.ctx.scriptStageWord='travel';
 assert.equal(vm.runInContext(source,f.ctx),'Aux');assert.equal(travels(f).length,0);
 const g=fixture();g.send('facts');assert.equal(g.ctx.scriptStageWord,undefined);
 g.ctx.scriptStageWord=undefined;assert.equal(JSON.parse(vm.runInContext(source,g.ctx)).word,'state');
 assert.equal(g.send('jump').error,'unknown word');
});

test('2 facts in the menu: the registry names the maps, the class defaults are read, nothing written',()=>{
 const f=fixture();const r=f.send('facts').facts;
 assert.equal(r.registry.helpers,'UAssetRegistryHelpers');assert.equal(r.registry['by-class'],4);
 assert.equal(r.registry['match-maps'].Greenbelt_P,GREEN);assert.equal(r.registry['match-maps'].Metro_P,'none');
 assert.match(r.registry['range-listed'],/ShootingRange_P$/);
 assert.equal(r.mode['min-players'],6);assert.equal(r.mode['min-players-call'],undefined);assert.equal(r.mode['waiting-to-start-seconds'],120);
 assert.equal(r.mode['elimination-rules'],1);assert.equal(r.mode['pawn-class'],'none');assert.equal(r.mode['max-bots'],'none');
 assert.ok(f.calls.includes('load:'+MODE));assert.equal(travels(f).length,0);assert.deepEqual(f.writes,[]);
});

test('3 break: no registry binding -> the error is the finding; the class part still read',()=>{
 const f=fixture({registry:'none'});const r=f.send('facts').facts;
 assert.equal(r.registry.helpers,'none');assert.match(r.registry.error,/no asset registry binding/);
 assert.equal(r.mode['min-players'],6);
});

test('4 break: GetAssetsByClass throws -> its cell says so, the path query is tried, World assets kept',()=>{
 const f=fixture();f.w.byClassThrows=true;const r=f.send('facts').facts;
 assert.ok(isError(r.registry['by-class']));assert.equal(r.registry['by-path'],2);
 assert.equal(r.registry['match-maps'].Metro_P,'/Game/Maps/Production/Metro/Metro_P');assert.equal(r.registry.total,1);
});

test('5 break: a field of the default object throws -> only that cell; no function is called on the default object',()=>{
 const g=fixture();let called=0;
 const d={MaxPlayers:6,GetMinPlayers:()=>{called++;return 6;}};Object.defineProperty(d,'MinPlayers',{get(){throw new Error('field refused');}});
 Object.defineProperty(g.ctx.UClass,'Load',{value:p=>({GetDefaultObject:()=>d})});
 const r=g.send('facts').facts.mode;assert.ok(isError(r['min-players']));assert.equal(r['max-players'],6);assert.equal(called,0);
 assert.equal(r['min-players-call'],undefined);assert.equal(r['min-players-kind'],'function');
 const h=fixture();Object.defineProperty(h.ctx.UClass,'Load',{value:()=>{throw new Error('no such class');}});
 const s=h.send('facts').facts;assert.match(s.mode.error,/UClass.Load: /);assert.equal(s.registry['by-class'],4);
});

test('6 travel refuses when nothing names a path, and calls nothing',()=>{
 const f=fixture({registry:'empty'});const r=f.send('travel');
 assert.equal(r['travel-asked'],false);assert.match(r.refused,/names no match map/);assert.equal(travels(f).length,0);
 const g=fixture({registry:'none'});const s=g.send('travel');assert.equal(s['travel-asked'],false);assert.match(s.refused,/no asset registry binding/);assert.equal(travels(g).length,0);
 const h=fixture();assert.match(h.send('travel-Atlantis_P').refused,/not one of the five/);assert.equal(travels(h).length,0);
});

test('7 travel with a read path: one call, TRAVEL_Absolute, non-seamless, the full Defusal class; a second travel refused',()=>{
 const f=fixture();const r=f.send('travel');
 assert.equal(r['travel-asked'],true);assert.equal(r.travel.source,'read: asset registry');assert.equal(r.travel.map,'Greenbelt_P');
 const t=travels(f);assert.equal(t.length,1);assert.equal(t[0][1],GREEN+'?game='+MODE);assert.equal(t[0][2],0);assert.equal(t[0][3],false);assert.equal(t[0][4],'object');
 assert.match(f.send('travel').refused,/already asked/);assert.equal(travels(f).length,1);
 const g=fixture();assert.equal(g.send('travel-Junction_P').travel.url,'/Game/Maps/Production/Junction/Junction_P?game='+MODE);
});

test('8 travel-guess: read when the registry names it, guessed (and said so) when not',()=>{
 const f=fixture({registry:'empty'});const r=f.send('travel-guess');
 assert.equal(r['travel-asked'],true);assert.match(r.travel.source,/^guessed: /);assert.equal(travels(f)[0][1],GREEN+'?game='+MODE);
 const g=fixture();assert.equal(g.send('travel-guess').travel.source,'read: asset registry');
});

test('9 break: travel refused outside the menu, with another controller, or when the function is missing',()=>{
 const f=fixture({world:'match'});assert.match(f.send('travel').refused,/not the main menu/);assert.equal(f.calls.includes('travel from the match'),false);
 const g=fixture();g.ctx.LibGameplay.GetPlayerController=()=>({toString:()=>'[BP_ShootingRangeController_C_0]'});assert.match(g.send('travel').refused,/not the menu controller/);
 const h=fixture();h.ctx.LibGameplay.GetPlayerController=()=>({toString:()=>'[BP_SpectrePlayerControllerForMenu_C_0]'});assert.match(h.send('travel').refused,/not a function/);
});

test('10 state: not-ready in the menu, while loading, with an unreadable level; ready in the match; knows-travel per realm',()=>{
 const f=fixture();f.send('travel');let s=f.send('state');assert.equal(s.ready,0);assert.equal(s['not-ready'],'still the main menu');assert.equal(s.sees['knows-travel'],1);
 f.travelTo('loading');s=f.send('state');assert.equal(s.ready,0);assert.equal(s['not-ready'],'no game mode yet');assert.equal(s.sees['knows-travel'],0);
 f.w.levelThrows=true;s=f.send('state');assert.equal(s['not-ready'],'the level name is unreadable');f.w.levelThrows=false;
 f.travelTo('match');s=f.send('state');assert.equal(s.ready,1);assert.equal(s.sees.level,'Greenbelt_P');assert.equal(s.sees['match-state'],'WaitingToStart');
});

test('11 watch in a world still loading answers not-ready and installs nothing; in the menu too',()=>{
 const f=fixture({world:'loading'});const r=f.send('watch');assert.equal(r.started,false);assert.equal(r['not-ready'],'no game mode yet');assert.equal(f.timers.size,0);
 const g=fixture();assert.equal(g.send('watch')['not-ready'],'still the main menu');assert.equal(g.timers.size,0);
 f.travelTo('match');assert.equal(f.send('watch').started,true);assert.equal(f.timers.size,1);
});

test('12 the watch: one row a second, the columns read, nothing written; time cap at 160 s clears the timer',()=>{
 const f=fixture({world:'match'});const r=f.send('watch');
 assert.equal(r.once['site-class'],'found');assert.equal(r.once['waiting-to-start-seconds'],120);assert.equal(r.once['max-avatars-per-player'],2);
 const row=r['first-row'];assert.equal(row['match-state'],'WaitingToStart');assert.equal(row['num-players'],1);assert.equal(row['num-bots'],0);
 assert.equal(row['min-players'],6);assert.equal(row.sites,1);assert.equal(row.planted,0);assert.equal(row.carrier,'[bot-1 - <<ASpectrePlayerState>>] avatar 0');
 assert.deepEqual(row.players[1].slice(1,6),[1,1,2,2,2]);assert.equal(row.pc['pawn-role'],3);assert.equal(row.pc['fully-initialized'],1);assert.equal(row['team-roles'],'1,2');
 assert.equal(typeof row['fixed-frame'],'number');
 f.advance(10000);assert.equal(f.send('report').report.watch.rows,11);
 f.advance(200000);const rep=f.send('report').report;
 assert.equal(rep.watch.active,false);assert.equal(rep.watch.why,'time cap');assert.ok(rep.watch.rows<=161&&rep.watch.rows>=159);assert.equal(f.timers.size,0);
 assert.deepEqual(f.writes,[]);assert.equal(f.calls.includes('travel from the match'),false);
 assert.ok(f.calls.filter(c=>c==='scan').length<=17,'site scans every 10 s, not every row');
});

test('13 the row cap holds when the time cap is longer',()=>{
 const f=fixture({world:'match'},source.replace('WATCH_MS=160000','WATCH_MS=400000'));f.send('watch');f.advance(300000);
 const rep=f.send('report').report;assert.equal(rep.watch.why,'row cap');assert.equal(rep.watch.rows,170);assert.equal(f.timers.size,0);
});

test('14 break: GetMinPlayers throws in the match -> that cell only, the rows go on',()=>{
 const f=fixture({world:'match'});f.w.minThrows=true;f.send('watch');f.advance(5000);
 const c=f.send('collect-0');const rows=c.items.filter(i=>i.kind==='row');
 assert.ok(rows.length>=5);assert.ok(rows.every(x=>isError(x['min-players'])&&x['min-players-field']===6&&x['match-state']==='WaitingToStart'));
 assert.equal(f.send('report').report.watch.active,true);
});

test('15 break: a throwing tick is counted, never escapes, and ends the watch after ten',()=>{
 const f=fixture({world:'match'});f.send('watch');
 f.ctx.matchLoad.watch.rows.push=()=>{throw new Error('push broke');};
 assert.doesNotThrow(()=>f.advance(15000));
 const rep=f.send('report').report;assert.equal(rep.watch.why,'tick errors');assert.equal(rep.counters['tick-errors'],10);assert.equal(f.timers.size,0);
});

test('16 the level changes under the watch -> it ends by itself',()=>{
 const f=fixture({world:'match'});f.send('watch');f.advance(3000);f.w.world='menu';f.advance(2000);
 const rep=f.send('report').report;assert.match(rep.watch.why,/^the level changed to MainMenu/);assert.equal(f.timers.size,0);
});

test('17 paging: every row exactly once over collect-0..n, done on the last page; collect walks a cursor',()=>{
 const f=fixture({world:'match'});
 // Twelve player states make rows long enough for several pages.
 for(let i=0;i<10;i++)f.gs.PlayerArray.push(f.gs.PlayerArray[1]);
 f.send('watch');f.advance(200000);
 const first=f.send('collect-0');assert.ok(first.pages>=3,'pages '+first.pages);assert.equal(first.items[0].kind,'overview');
 let seen=[];for(let p=0;p<first.pages;p++){const c=f.send('collect-'+p);assert.equal(c.done,p===first.pages-1);assert.ok(JSON.stringify(c).length<38000);seen=seen.concat(c.items.filter(i=>i.kind==='row').map(i=>i.ms));}
 const total=f.send('report').report.watch.rows;assert.equal(seen.length,total);assert.equal(new Set(seen).size,total);
 assert.equal(f.send('collect').page,first.pages);
 assert.equal(f.send('collect-99').items.length,0);
});

test('18 stop clears the timer and removes the global; collect afterwards says not watching; stop twice is harmless',()=>{
 const f=fixture({world:'match'});f.send('watch');f.advance(3000);assert.equal(f.timers.size,1);
 const s=f.send('stop');assert.equal(s.removed,true);assert.equal(s.stopped.why,'stopped by the stage');assert.equal(f.timers.size,0);assert.equal(f.ctx.matchLoad,undefined);
 assert.match(f.send('collect').error,/not watching/);
 const again=f.send('stop');assert.equal(again.removed,true);assert.equal(again.stopped.already,true);
 const g=fixture();g.send('facts');assert.equal(g.send('stop').removed,true);
});

test('19 a second watch in the same world is refused',()=>{
 const f=fixture({world:'match'});f.send('watch');assert.equal(f.send('watch')['already-watching'],true);assert.equal(f.timers.size,1);
 f.advance(200000);assert.equal(f.send('watch')['watched-before'],true);assert.equal(f.timers.size,0);
});

// block-1130c: the routes 'level' (OpenLevel) and 'console' (ExecuteConsoleCommand 'open ...').
const routeCalls=f=>f.calls.filter(c=>Array.isArray(c)&&(c[0]==='open-level'||c[0]==='console'));
const LISTED='/Game/Maps/Production/Greenbelt/Greenbelt_P';

test('20 facts name the route kinds and call none of them',()=>{
 const f=fixture();const r=f.send('facts').facts.routes;
 assert.equal(r['open-level-kind'],'function');assert.equal(r['console-command-kind'],'function');assert.equal(r['client-travel-internal-kind'],'function');
 assert.equal(r['pc-console-command-kind'],'undefined');assert.equal(routeCalls(f).length,0);assert.equal(travels(f).length,0);
 const g=fixture();delete g.ctx.LibGameplay.OpenLevel;delete g.ctx.UKismetSystemLibrary;const s=g.send('facts').facts.routes;
 assert.equal(s['open-level-kind'],'undefined');assert.equal(s['console-command-kind'],'no object');
});

test('21 travel-level-long: one OpenLevel call, absolute, game= the Defusal class; guessed without the registry, read with it',()=>{
 const f=fixture({registry:'none'});const r=f.send('travel-level-long-Greenbelt_P');
 assert.equal(r['travel-asked'],true);assert.equal(r.travel.route,'level');assert.equal(r.travel.level,LISTED);
 assert.match(r.travel.source,/^guessed: .*map-file-list/);assert.equal(r.travel.options,'game='+MODE);assert.equal(r.travel.url,LISTED+'?game='+MODE);
 assert.match(r.travel.call,/^LibGameplay\.OpenLevel\(GWorld, level, true, options\)$/);assert.equal(r.travel.returned,'none');
 assert.deepEqual(routeCalls(f),[['open-level',LISTED,true,'game='+MODE,true]]);assert.equal(travels(f).length,0);
 assert.match(f.send('travel-console-long-Greenbelt_P').refused,/already asked/);assert.match(f.send('travel').refused,/already asked/);assert.equal(routeCalls(f).length,1);
 const g=fixture();assert.equal(g.send('travel-level-long-Junction_P').travel.source,'read: asset registry');
 assert.deepEqual(f.writes,[]);
});

test('22 travel-console-long: one console call with the menu controller, the command recorded',()=>{
 const f=fixture({registry:'none'});const r=f.send('travel-console-long-Greenbelt_P');
 assert.equal(r['travel-asked'],true);assert.equal(r.travel.command,'open '+LISTED+'?game='+MODE);
 assert.match(r.travel.call,/^UKismetSystemLibrary\.ExecuteConsoleCommand\(GWorld, command, menu controller\)$/);
 assert.deepEqual(routeCalls(f),[['console','open '+LISTED+'?game='+MODE,'menu-pc',true]]);assert.equal(travels(f).length,0);
});

test('23 short forms take the bare map name and say guessed',()=>{
 const f=fixture();const r=f.send('travel-level-short-Greenbelt_P');
 assert.equal(r.travel.level,'Greenbelt_P');assert.match(r.travel.source,/^guessed: the short name/);assert.deepEqual(routeCalls(f)[0].slice(0,4),['open-level','Greenbelt_P',true,'game='+MODE]);
 const g=fixture();assert.equal(g.send('travel-console-short-Metro_P').travel.command,'open Metro_P?game='+MODE);
});

test('24 break: refusals call nothing; a throwing call is recorded, not thrown, and blocks a second travel',()=>{
 const a=fixture({world:'match'});assert.match(a.send('travel-level-long-Greenbelt_P').refused,/not the main menu/);
 const b=fixture();b.ctx.LibGameplay.GetPlayerController=()=>({toString:()=>'[BP_ShootingRangeController_C_0]'});assert.match(b.send('travel-level-long-Greenbelt_P').refused,/not the menu controller/);
 const c=fixture();delete c.ctx.LibGameplay.OpenLevel;assert.equal(c.send('travel-level-long-Greenbelt_P').refused,'the level route function is not a function here: undefined');
 const d=fixture();delete d.ctx.UKismetSystemLibrary;assert.equal(d.send('travel-console-long-Greenbelt_P').refused,'the console route function is not a function here: no object');
 const e=fixture();assert.match(e.send('travel-level-long-Atlantis_P').refused,/not one of the five/);
 for(const x of [a,b,c,d,e]){assert.equal(routeCalls(x).length,0);assert.equal(travels(x).length,0);}
 const f=fixture();f.w.routeThrows=true;const r=f.send('travel-level-short-Canal_P');
 assert.equal(r['travel-asked'],false);assert.equal(r.travel.called,0);assert.match(r.travel.error,/open refused/);assert.equal(r.report.errors.length,1);
 assert.match(f.send('travel-console-short-Canal_P').refused,/already asked/);
 const s=f.send('state');assert.equal(s.sees['knows-travel'],1);
});
