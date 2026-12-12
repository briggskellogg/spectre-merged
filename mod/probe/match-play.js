// PROBE, for the unattended sessions matchplay1 (attack) and matchside1 (defend) only (tools/pending/match/play1/terms.md).
// Not part of any build and not a step of any setup. Never run in the game before these sessions.
// It reads, and it runs bounded trials. A word that changes the game says so below, records what it changed and puts
// back what it can; a word that uses a TEST AID (a call no player could make: the body moved by K2_TeleportTo, the view
// written by SetControlRotation) names it in its reply under "testAids". Test aids are for these sessions only and are in
// no start file.
//
// The game's own names it uses (shipping bundle line numbers):
//   LibGameplay.OpenLevel(GWorld, level, true, options)   mod/start-three-body-practice.js 15-16 (the three-body options as
//                       one plain literal, MEASURED in threebody1), mod/probe/match-load-2.js 401-407 (game=<Defusal>,
//                       MEASURED in matchfacts1)
//   gs.GetMaxAvatarsPerPlayer() 80596; ps.getValidAvatarStates() 80597; GetAvatarStates(), getAvatarPawns() (match-move.js)
//   gm.MaxBots 52504; gm.NumBots; gs.TeamRoles, GetOffenseTeam() 46605-46619; ASpectreTeamStart StartingSpawnTeam/SpawnTeam
//                       46642-46656; GetTeamAliveCount(team) 49101
//   USpectreFunctionLibrary.GetAllControllers(world), ASpectreAIController.Cast 51138-51140; aic.BrainComponent.IsRunning()
//   JS_BombEquippable 40124 (CanUse 40278, GetPawnOwner, EquipTimeInSeconds, GetItemEquipProgress 15243,
//                       GetPrimaryAbilityInstance 40275, IsPlantingBomb 40274); its blueprint class by path (match-facts.js 64)
//   JS_BombTargetZone 40527 (BombsiteID, BombsiteState, GetBombPlantSeconds 40552, PlantingBombEquippable 40841,
//                       PlantedBomb, TryActivateObjective 40837); JS_ActivatedBomb GetExplodeTimeRemaining 39737
//                       (BombExplodeSeconds 50 by default, 39527)
//   JSGA_PlantBomb.CanPlantBomb() 15607-15620 (on the ground, not the buy phase, the offense team, an objective zone);
//                       the plant input: Fire or AuxiliaryWeapon held (15516-15521); the plant ends with HasAuthority()
//                       (15437); gm.DefusalObjectiveManager.IsBombBeingPlanted() 49234, 41531
//   avatar state IsCarryingBomb() 49099; AvatarState.getHealth()/getArmor() 8332, 8345 (read by feel-probe-start.js 113)
//   ps.GetTotalDamageDone() 67432 (the game's damage count), GetTotalShotMismatchCount() 67500
//   pawn.K2_TeleportTo(place, rotation) 62669 (the vent moves a player this way; 8152)          TEST AID
//   pc.SetControlRotation(rotation) 82630-82631; LibMath.FindLookAtRotation(from, to) 83101      TEST AID
//   PlayerCameraManager K2_GetActorLocation/K2_GetActorRotation/GetFOVAngle (feel-probe-start.js 108, 115)
//   weapon GetItemMesh() 38416; component K2_GetComponentLocation(); ps.TeamAlignmentComp.SetTeamNum(n) 7563, 50508;
//   LibSpectre.GetTeamNumber(actor) 15611
//   the engine's test input (an action by name, an axis by name: the two UMTInputBlueprintFunctionLibrary methods,
//                       mod/probe/match-move.js 108; nothing reaches the operating system); action names from
//                       runtime/inspected-assets/Spectre/Config/DefaultInput.ini (Fire, AuxiliaryWeapon, Use, MeleeWeapon,
//                       SecondaryWeapon, UseDualitySwap; axes MoveForward, Turn)
//
// Words (global.scriptStageWord). At the main menu (the runner's match route sends these through -MatchProbe):
//   facts                       reads the menu: level, controller, whether OpenLevel is a function
//   travel-bodies3-<Map>_P      CHANGES THE GAME: ONE call LibGameplay.OpenLevel(GWorld, /Game/Maps/Production/<Map>/<Map>_P,
//                               true, game=<Defusal>?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3). Refused unless the
//                               level is MainMenu with the menu controller and no travel was asked in this realm
//   state                       the runner's ready poll, the same rule and keys as mod/probe/match-load.js 128-143
// On the match map (refused elsewhere):
//   wait-read                   T: the game's avatar number, the travel options, the owner's avatar states and pawns
//   round3, round4              for the runner's 'until' stage: "done":true at round 0's state 3 (or 4) / state 4
//   facts-<label>               F: every player (team, bot, avatar states, pawns, health, carrying), the bots' controllers,
//                               brains and trees, the bomb and the sites, the team roles
//   bodies-<label>              S: the owner's bodies (Role, authority, place, which one is held), the team roles, the
//                               team start nearest the held body
//   view-<label>                V: control, actor and camera rotation, the field of view, the weapon's item mesh and the
//                               first-person mesh in camera space, the weapon's own Role and owner
//   turn-<label>                V, CHANGES THE VIEW: the axis Turn 0.5 from 700 to 1000 ms (if the control yaw moved less
//                               than 1 degree, TEST AID: the control rotation written 10 degrees on), then MoveForward 1
//                               from 1800 to 2800 ms; at 3100 ms TEST AID: the control rotation written back. Collect
//                               with result-turn-<label>; for the labels v1, v2, v3 (after a cure) a result that holds
//                               answers "skip-to":"view-end"
//   cure-equip                  V cure 1, CHANGES THE ITEM IN HAND: MeleeWeapon tapped, then SecondaryWeapon (the pistol)
//                               once another item is in hand; collect with result-cure-equip
//   cure-pulse                  V cure 3, CHANGES ROLES FOR ONE CALL: Role 2 on the controller and every body, then the
//                               recorded roles back, in this one script call (as mod/candidate/match-role.js writes them)
//   gate-bomb                   after V: the held body must read Role 3 with HasAuthority(), else "skip-to":"bomb-end"
//   shoot-enemy                 E, TEST AIDS and ONE SHOT: the body moved 400 cm from a stopped enemy, the view written to
//                               look at it, Fire pressed 80 ms; collect with result-shoot-enemy
//   bomb-go                     P, TEST AID: the body moved onto the bomb; reads at 0.25, 0.5, 1 s; if it is not carried,
//                               Use tapped and read again; collect with result-bomb-go ("skip-to":"bomb-end" without it)
//   site-go                     L, TEST AID: the body moved into site A; collect with result-site-go
//   equip-bomb                  L, the bomb taken in hand by AuxiliaryWeapon tapped; collect with result-equip-bomb
//   plant, plant-fire           L, the plant input held (AuxiliaryWeapon, or Fire for the fallback) for the plant seconds
//                               plus the remaining equip time plus 1 s, read every 250 ms, let go at once when a plant is
//                               seen; collect with result-plant / result-plant-fire ("skip-to":"plant-end" once planted)
//   swaps                       W, the swap action tapped at 500 and 3500 ms, each watched 3 s; collect with result-swaps
//   mate-move                   M (matchside1), CHANGES A TEAM: the first bot on the owner's team gets the other team by
//                               the game's own TeamAlignmentComp.SetTeamNum (bundle 7563); not undone
//   teams-<label>               every player's team, its pawns' teams, the alive counts
//   end                         Z: what the session changed and what it left
// Every reply on the map carries "late":true when the round is no longer round 0's states 3 or 4, when round state 5
// was ever seen, when fewer than 15 s of combat are left without a planted bomb, or 11 s after a plant was first seen:
// the runner then runs nothing more. Labels are lower-case and hyphenated: the engine rewrites reflected names in script
// text, string literals included; paths are spelled in pieces for the same reason.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;
 const out={probe:'match-play',version:1,word,errors:[]};
 const spell=s=>s.split('|').join('');
 const r1=v=>Math.round(v*10)/10;
 const vec=v=>[r1(v.X),r1(v.Y),r1(v.Z)];
 const norm=a=>((a%360)+540)%360-180;
 const name=o=>o?String(o).slice(0,90):'none';
 const say=v=>{try{const s=JSON.stringify(v);return s.length>30000?JSON.stringify({probe:'match-play',word,error:'reply too long',length:s.length}):s;}catch(e){return '{"error":"reply not serializable"}';}};
 const cell=(label,f)=>{try{const v=f();return typeof v==='boolean'||typeof v==='number'?v:(v==null?null:String(v).slice(0,160));}catch(e){if(out.errors.length<20)out.errors.push(label+': '+String(e).slice(0,100));return 'error';}};
 const isFn=(o,n)=>{try{return !!o&&typeof o[n]==='function';}catch(e){return false;}};
 const MAPS=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
 const MENU_LEVEL=spell('Main|Menu'),MENU_PC=spell('PlayerController|ForMenu');
 const MODE_PATH=spell('/Game/Gameplay/Game|Modes/BP_Defusal|Game|Mode.BP_Defusal|Game|Mode_C');
 const BODIES3='MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3';
 const BOMB_PATH=spell('/Game/Gameplay/Game|Modes/Objectives/Bomb/Base/Blueprints/BP_Bomb|Equippable.BP_Bomb|Equippable_C');
 const LATE_S=15,PLANT_LEAVE_MS=11000,FUSE_LEAVE_S=20,CURES=['v1','v2','v3'];
 const INPUT='^AAgNh6FqdtXuHkP3IqNE87lBE',AXIS='^AAcN8ZpFIEUU5jP4ytMSocxbD';
 const levelNow=()=>{try{return String(LibGameplay.GetCurrentLevelName(GWorld,true));}catch(e){return 'error: '+String(e).slice(0,60);}};
 try{
  const level=levelNow();
  // ---- the main menu: facts, the travel, the ready poll ----
  if(word==='facts'||word==='state'||word.indexOf('travel-')===0){
   const menu=global.matchPlayMenu||(global.matchPlayMenu={version:1,world:GWorld,travel:null});
   const pc=(()=>{try{return LibGameplay.GetPlayerController(GWorld,0)||null;}catch(e){return null;}})();
   const gm=(()=>{try{return LibGameplay.GetGameMode(GWorld)||null;}catch(e){return null;}})();
   const sees={level,'net-mode':cell('net mode',()=>LibJavascript.GetNetMode(GWorld)),controller:name(pc),mode:name(gm),
    'match-state':gm?cell('match state',()=>String(gm.GetMatchState())):'none','knows-travel':menu.travel?1:0};
   if(word==='state'){
    const why=/^error: /.test(level)?'the level name is unreadable':!level?'no level name yet':level===MENU_LEVEL?'still the main menu':!gm?'no game mode yet':'';
    const r={word,ready:why?0:1,sees,level};
    if(why)r['not-ready']=why;
    r['knows-travel']=sees['knows-travel'];
    return say(r);
   }
   if(word==='facts')return say({word,sees,'open-level-kind':cell('open level',()=>typeof LibGameplay.OpenLevel)});
   const m=/^travel-bodies3-([A-Za-z]+_P)$/.exec(word);
   const refuse=why=>say({word,'travel-asked':false,refused:why,sees});
   if(!m)return refuse('unknown travel word');
   if(menu.travel)return refuse('a travel was already asked in this world');
   if(level!==MENU_LEVEL)return refuse('not the main menu');
   if(!pc||String(pc).indexOf(MENU_PC)<0)return refuse('not the menu controller');
   if(global.Merged||LibJavascript.GetNetMode(GWorld)!==0)return refuse('not the standalone game');
   if(MAPS.indexOf(m[1])<0)return refuse('not one of the five match maps');
   if(typeof LibGameplay.OpenLevel!=='function')return refuse('OpenLevel is not a function here');
   const map=m[1],path=spell('/Game/Maps/Pro|duction/')+map.replace(/_P$/,'')+'/'+map;
   const options=spell('ga|me=')+MODE_PATH+'?'+BODIES3;
   menu.travel={map,level:path,options,at:Date.now(),called:0};
   try{LibGameplay.OpenLevel(GWorld,path,true,options);menu.travel.called=1;}catch(e){menu.travel.error=String(e).slice(0,160);}
   return say({word,'travel-asked':menu.travel.called===1,travel:menu.travel,sees});
  }
  // ---- the match map ----
  if(LibJavascript.GetNetMode(GWorld)!==0||!MAPS.includes(level)||global.Merged)throw Error('standalone production match map required');
  const pc=LibGameplay.GetPlayerController(GWorld,0),gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld);
  if(!pc||!gm||!gs)throw Error('match objects are not ready');
  if(!String(pc.GetClass()).includes(spell('BP_Spectre|Player|Controller_C')))throw Error('the match controller is required');
  if(!String(gm.GetClass()).includes(spell('BP_Defusal|Game|Mode_C')))throw Error('the original Defusal mode is required');
  out.level=level;
  let st=global.matchPlay;
  if(st&&st.world!==GWorld)throw Error('the probe state belongs to another world');
  if(!st)st=global.matchPlay={version:1,world:GWorld,started:Date.now(),seen3:null,seen4:null,seen5:null,plantSeenAt:null,records:{},aids:[],changes:[]};
  const now=()=>Date.now()-st.started;
  const ps=pc.PlayerState;
  const pawn=()=>{try{return pc.K2_GetPawn();}catch(e){return null;}};
  const bodies=()=>{try{return Array.from(ps.getAvatarPawns()).slice(0,4);}catch(e){return [];}};
  const weaponOf=p=>{try{return ASpectreWeapon.Cast(p.GetPrimaryEquippedItem());}catch(e){return null;}};
  const ctrlRot=()=>{const r=pc.GetControlRotation();return {Pitch:r.Pitch,Yaw:r.Yaw,Roll:0};};
  const cam=()=>pc.PlayerCameraManager;
  const sites=()=>{try{const c=global[spell('JS_Bomb|Target|Zone')];return typeof c==='function'?Array.from(LibGameplay.GetAllActorsOfClass(GWorld,c).OutActors).slice(0,4):[];}catch(e){return [];}};
  const bombs=()=>{
   let c=null;try{c=global[spell('JS_Bomb|Equippable')];}catch(e){}
   try{if(typeof c!=='function')c=UClass.Load(BOMB_PATH);}catch(e){c=null;}
   try{return c?Array.from(LibGameplay.GetAllActorsOfClass(GWorld,c).OutActors).slice(0,4):[];}catch(e){return [];}
  };
  const plantedSite=()=>sites().find(s=>{try{return s.BombsiteState===3||!!s.PlantedBomb;}catch(e){return false;}})||null;
  const carrying=()=>{try{return Array.from(ps.GetAvatarStates()).some(a=>a&&a.IsCarryingBomb());}catch(e){return null;}};
  const round=()=>({match:cell('match state',()=>String(gm.GetMatchState())),state:cell('round state',()=>gs.GetRoundState()),
   round:cell('round',()=>gs.GetCurrentRound()),remaining:cell('remaining',()=>r1(gs.GetRemainingTime())),
   fixedFrame:cell('fixed frame',()=>Number(LibFixedTick.GetCurrentFrame(GWorld))),at:now()});
  const note=r=>{
   if(r.state===3&&st.seen3===null)st.seen3=r.at;
   if(r.state===4&&st.seen4===null)st.seen4=r.at;
   if(r.state===5&&st.seen5===null)st.seen5=r.at;
   const p=plantedSite();
   if(p&&st.plantSeenAt===null)st.plantSeenAt=r.at;
   return p;
  };
  const r0=round();const planted0=note(r0);out.round=r0;out.seen3=st.seen3;out.seen4=st.seen4;out.seen5=st.seen5;
  const lateNow=()=>{
   const r=round();const p=note(r);
   if(st.seen5!==null)return 'round state 5 was seen';
   if(r.match!=='InProgress'||r.round!==0)return 'not round 0 of a match in progress';
   if(r.state!==3&&r.state!==4)return 'not round state 3 or 4';
   if(p){
    if(now()-st.plantSeenAt>PLANT_LEAVE_MS)return 'more than '+PLANT_LEAVE_MS/1000+' s after the plant was first seen';
    const left=cell('fuse',()=>p.PlantedBomb.GetExplodeTimeRemaining());
    if(typeof left==='number'&&left<FUSE_LEAVE_S)return 'the planted bomb has less than '+FUSE_LEAVE_S+' s left';
    return '';
   }
   if(r.state===4&&typeof r.remaining==='number'&&r.remaining<LATE_S)return 'less than '+LATE_S+' s of combat left';
   return '';
  };
  const setLate=()=>{const why=lateNow();out.late=!!why;if(why)out.lateWhy=why;};
  const aid=(rec,text)=>{text='test-aid '+text;st.aids.push([now(),text]);(rec.testAids||(rec.testAids=[])).push(text);};
  const input=(()=>{try{return UMTInputBlueprintFunctionLibrary[INPUT];}catch(e){return null;}})();
  const axis=(()=>{try{return UMTInputBlueprintFunctionLibrary[AXIS];}catch(e){return null;}})();
  const keys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyHeld=()=>keys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  const camSpace=(loc,cl,cr)=>{
   const p=cr.Pitch*Math.PI/180,y=cr.Yaw*Math.PI/180;
   const f=[Math.cos(p)*Math.cos(y),Math.cos(p)*Math.sin(y),Math.sin(p)],r=[-Math.sin(y),Math.cos(y),0],u=[-Math.sin(p)*Math.cos(y),-Math.sin(p)*Math.sin(y),Math.cos(p)];
   const d=[loc.X-cl.X,loc.Y-cl.Y,loc.Z-cl.Z],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
   return [r1(dot(d,f)),r1(dot(d,r)),r1(dot(d,u))];
  };
  const yaws=()=>{const c=cell('control yaw',()=>r1(norm(pc.GetControlRotation().Yaw))),m=cell('camera yaw',()=>r1(norm(cam().K2_GetActorRotation().Yaw)));
   const p=pawn();return {control:c,camera:m,actor:p?cell('actor yaw',()=>r1(norm(p.K2_GetActorRotation().Yaw))):null,
    cameraMinusControl:typeof c==='number'&&typeof m==='number'?r1(norm(m-c)):null};};
  const placeOf=p=>p?cell('place',()=>JSON.stringify(vec(p.K2_GetActorLocation()))):null;
  const simOf=p=>p?cell('sim place',()=>JSON.stringify(vec(p.SpectreMovement.GetMovementStateLocation()))):null;
  const roleRow=()=>{const p=pawn();return {pcRole:cell('pc role',()=>pc.Role),pcAuthority:cell('pc authority',()=>pc.HasAuthority()),
   pawn:name(p),role:p?cell('pawn role',()=>p.Role):null,authority:p?cell('pawn authority',()=>p.HasAuthority()):null,
   bodies:bodies().map(b=>[cell('body role',()=>b.Role),cell('body authority',()=>b.HasAuthority())])};};
  const aiControllers=()=>{try{return Array.from(USpectreFunctionLibrary.GetAllControllers(GWorld)).map(c=>ASpectreAIController.Cast(c)).filter(c=>!!c).slice(0,12);}catch(e){out.errors.push('controllers: '+String(e).slice(0,80));return [];}};
  const ownerTeam=()=>cell('owner team',()=>ps.GetTeamNum());
  const health=p=>({health:cell('health',()=>r1(p.AvatarState.getHealth())),armor:cell('armor',()=>r1(p.AvatarState.getArmor())),alive:cell('alive',()=>p.IsAlive())});
  // An asynchronous trial: its record lives in st.records under the word; result-<word> collects it.
  const startRecord=(key,kind,stopAt,extra)=>{
   if(st.records[key])throw Error('this word was used already');
   for(const k in st.records)if(st.records[k].running)throw Error('another trial is still running: '+k);
   if(typeof input!=='function'||typeof axis!=='function')throw Error('Original engine input test methods unavailable');
   const t0=Date.now();
   const rec=Object.assign({kind,running:true,rows:[],inputs:[],reads:{},errors:[],stopReason:null,held:{}},extra||{});
   rec.at=()=>Date.now()-t0;
   const timers=[];
   rec.later=(when,fn)=>timers.push(setTimeout(()=>{if(!rec.running)return;try{fn();}catch(e){if(rec.errors.length<10)rec.errors.push(String(e).slice(0,120));}},when));
   rec.press=(action,event)=>{input(pc,action,event);rec.inputs.push([rec.at(),action,event]);if(event===0)rec.held[action]=true;else delete rec.held[action];};
   rec.axis=(n,v)=>{axis(pc,n,v);rec.inputs.push([rec.at(),n,v]);if(v)rec.held['axis:'+n]=true;else delete rec.held['axis:'+n];};
   rec.stop=reason=>{
    if(!rec.running)return;rec.running=false;rec.stopReason=reason;rec.ended=rec.at();
    timers.forEach(clearTimeout);if(rec.interval)clearInterval(rec.interval);
    // Only what this trial pressed and still holds is let go.
    for(const h of Object.keys(rec.held)){try{if(h.indexOf('axis:')===0)axis(pc,h.slice(5),0);else input(pc,h,1);rec.inputs.push([rec.at(),h,'released']);}catch(e){}}
    rec.held={};
    try{if(rec.onStop)rec.onStop();}catch(e){if(rec.errors.length<10)rec.errors.push('on stop: '+String(e).slice(0,120));}
   };
   const start=(()=>{try{return ctrlRot();}catch(e){return null;}})();
   rec.later(450,()=>{
    let c=null;try{c=ctrlRot();}catch(e){}
    const moved=start&&c&&(Math.abs(c.Pitch-start.Pitch)>0.08||Math.abs(norm(c.Yaw-start.Yaw))>0.08);
    if(moved||keyHeld())rec.stop('player-active-before-start');
   });
   rec.later(stopAt,()=>rec.stop('duration'));
   st.records[key]=rec;
   return rec;
  };
  const shown=rec=>{const r={};for(const k in rec)if(typeof rec[k]!=='function'&&k!=='held')r[k]=rec[k];return r;};
  // ---- the words ----
  if(word==='wait-read'){
   out.late=false;
   out.maxAvatars=cell('max avatars',()=>gs.GetMaxAvatarsPerPlayer());
   out.modeMaxAvatars=cell('mode max avatars',()=>gm.MaxAvatarsPerPlayer);
   out.modeInitialAvatars=cell('mode initial avatars',()=>gm.InitialAvatarsPerPlayer);
   out.options=cell('options',()=>gm.OptionsString);
   out.avatarStates=cell('avatar states',()=>Array.from(ps.GetAvatarStates()).length);
   out.validAvatarStates=cell('valid avatar states',()=>Array.from(ps.getValidAvatarStates()).length);
   out.pawns=cell('pawns',()=>Array.from(ps.getAvatarPawns()).length);
   out.maxBots=cell('max bots',()=>gm.MaxBots);out.numBots=cell('num bots',()=>gm.NumBots);
   out.minPlayers=cell('min players',()=>gm.MinPlayers);out.players=cell('players',()=>Array.from(gs.PlayerArray).length);
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   return say(out);
  }
  if(word==='round3'){out.done=r0.match==='InProgress'&&r0.round===0&&(r0.state===3||r0.state===4);out.missed3=out.done&&r0.state===4;return say(out);}
  if(word==='round4'){out.done=r0.match==='InProgress'&&r0.round===0&&r0.state===4;return say(out);}
  if(word.indexOf('result-')===0){
   const key=word.slice(7),rec=st.records[key];
   out.found=!!rec;setLate();
   // No record (the trial did not start): nothing to wait for.
   out.done=rec?!rec.running:true;
   if(rec){
    out.record=shown(rec);
    if(out.done&&key.indexOf('turn-')===0){
     const j=rec.judge||{};out.holds=j.holds===true;
     if(out.holds&&CURES.includes(key.slice(5)))out['skip-to']='view-end';
    }
    if(out.done&&(key==='plant'||key==='plant-fire')&&rec.planted)out['skip-to']='plant-end';
    if(out.done&&key==='bomb-go'&&!rec.carried){out['skip-to']='bomb-end';out.skipWhy='the owner\'s body does not carry the bomb';}
   }
   return say(out);
  }
  setLate();
  if(word.indexOf('facts-')===0){
   const ctl=aiControllers();
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   out.offense=cell('offense',()=>gs.GetOffenseTeam());
   out.maxAvatars=cell('max avatars',()=>gs.GetMaxAvatarsPerPlayer());
   out.maxBots=cell('max bots',()=>gm.MaxBots);out.numBots=cell('num bots',()=>gm.NumBots);
   out.alive=[cell('alive 0',()=>gs.GetTeamAliveCount(0)),cell('alive 1',()=>gs.GetTeamAliveCount(1))];
   out.players=Array.from(gs.PlayerArray).slice(0,8).map(p=>{
    const aic=ctl.find(c=>{try{return c.PlayerState===p;}catch(e){return false;}})||null;
    const row={name:name(p),team:cell('team',()=>p.GetTeamNum()),bot:cell('bot',()=>!!p.bIsABot),owner:p===ps,
     avatarStates:cell('avatar states',()=>Array.from(p.GetAvatarStates()).length),aliveStates:cell('alive states',()=>p.NumAvatarStatesAlive()),
     carrying:cell('carrying',()=>Array.from(p.GetAvatarStates()).map((a,i)=>a&&a.IsCarryingBomb()?i:-1).filter(i=>i>=0).join(',')),pawns:[]};
    try{for(const b of Array.from(p.getAvatarPawns()).slice(0,4))row.pawns.push(Object.assign({name:name(b),place:placeOf(b),held:aic?(()=>{try{return aic.K2_GetPawn()===b;}catch(e){return null;}})():(p===ps?b===pawn():null)},health(b)));}catch(e){out.errors.push('pawns: '+String(e).slice(0,80));}
    if(aic)row.ai={controller:name(aic),brain:cell('brain',()=>name(aic.BrainComponent)),running:cell('running',()=>aic.BrainComponent?aic.BrainComponent.IsRunning():null),
     tree:cell('tree',()=>name(aic['^AAWNCYpcJuNgLNNY17VbwPmZN'])),moveStatus:cell('move status',()=>aic.GetMoveStatus())};
    return row;
   });
   out.bombs=bombs().map(b=>({name:name(b),place:placeOf(b),pawnOwner:cell('bomb owner',()=>name(b.GetPawnOwner()))}));
   out.carrier=(out.players.find(r=>r.carrying&&r.carrying!=='error')||{}).name||'none';
   out.sites=sites().map(s=>({name:name(s),id:cell('site id',()=>s.BombsiteID),state:cell('site state',()=>s.BombsiteState),
    plantSeconds:cell('plant seconds',()=>s.GetBombPlantSeconds()),place:placeOf(s)}));
   return say(out);
  }
  if(word.indexOf('bodies-')===0){
   const p=pawn();
   out.controller=roleRow();
   out.bodies=bodies().map((b,i)=>({index:i,name:name(b),role:cell('role',()=>b.Role),authority:cell('authority',()=>b.HasAuthority()),
    place:placeOf(b),held:b===p,alive:cell('alive',()=>b.IsAlive())}));
   out.heldIndex=bodies().indexOf(p);
   out.team=ownerTeam();
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   out.offense=cell('offense',()=>gs.GetOffenseTeam());
   out.firstPerson=p?cell('first person',()=>p.IsFirstPerson()):null;
   out.viewTargetIsPawn=cell('view target',()=>cam().ViewTarget.Target===p);
   out.start=cell('nearest start',()=>{
    const at=p.K2_GetActorLocation();let best=null;
    for(const t of Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectreTeamStart.StaticClass).OutActors)){
     const l=t.K2_GetActorLocation(),d=Math.hypot(l.X-at.X,l.Y-at.Y);
     if(!best||d<best.d)best={d,starting:t.StartingSpawnTeam,spawn:t.SpawnTeam,x:r1(l.X)};
    }
    return best?JSON.stringify({distance:r1(best.d),startingSpawnTeam:best.starting,spawnTeam:best.spawn,x:best.x}):null;
   });
   return say(out);
  }
  if(word.indexOf('view-')===0){
   const p=pawn();if(!p)throw Error('no pawn');
   const w=weaponOf(p),cm=cam();
   out.yaws=yaws();
   out.controlPitch=cell('control pitch',()=>r1(norm(pc.GetControlRotation().Pitch)));
   out.cameraPitch=cell('camera pitch',()=>r1(norm(cm.K2_GetActorRotation().Pitch)));
   out.fov=cell('fov',()=>r1(cm.GetFOVAngle()));
   out.viewTargetIsPawn=cell('view target',()=>cm.ViewTarget.Target===p);
   out.firstPerson=cell('first person',()=>p.IsFirstPerson());
   out.roles=roleRow();
   const cl=(()=>{try{return cm.K2_GetActorLocation();}catch(e){return null;}})(),cr=(()=>{try{return cm.K2_GetActorRotation();}catch(e){return null;}})();
   out.cameraPlace=cl?JSON.stringify(vec(cl)):null;
   out.weapon=w?{name:name(w),role:cell('weapon role',()=>w.Role),localRole:cell('weapon local role',()=>w.GetLocalRole()),
    owner:cell('weapon owner',()=>name(w.GetOwner())),state:cell('weapon state',()=>w.GetCurrentState()),clip:cell('clip',()=>w.GetCurrentAmmoInClip()),
    itemVisible:cell('item visible',()=>w.GetItemMesh().IsVisible()),itemOwner:cell('item owner',()=>name(w.GetItemMesh().GetOwner())),
    itemInCamera:cl&&cr?cell('item in camera',()=>JSON.stringify(camSpace(w.GetItemMesh().K2_GetComponentLocation(),cl,cr))):null}:null;
   out.arms={visible:cell('arms visible',()=>p.Mesh1P.IsVisible()),inCamera:cl&&cr?cell('arms in camera',()=>JSON.stringify(camSpace(p.Mesh1P.K2_GetComponentLocation(),cl,cr))):null};
   return say(out);
  }
  if(word.indexOf('turn-')===0){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const rec=startRecord(word,'turn',3300);
   const startRot=ctrlRot();rec.startYaw=r1(norm(startRot.Yaw));
   const place=()=>{const v=p.K2_GetActorLocation();return [v.X,v.Y];};
   rec.interval=setInterval(()=>{try{if(rec.rows.length<80){const y=yaws();rec.rows.push([rec.at(),y.control,y.camera,y.actor].concat(place().map(r1)));}}catch(e){}},50);
   rec.later(700,()=>{rec.reads.before=yaws();rec.axis('Turn',0.5);});
   rec.later(1000,()=>rec.axis('Turn',0));
   rec.later(1300,()=>{
    const y=yaws();rec.reads.turned=y;
    const d=typeof y.control==='number'&&typeof rec.reads.before.control==='number'?Math.abs(norm(y.control-rec.reads.before.control)):null;
    rec.turnedBy=d===null?null:r1(d);
    if(d!==null&&d<1){const r=ctrlRot();r.Yaw+=10;const f=new FRotator();f.Pitch=r.Pitch;f.Yaw=r.Yaw;f.Roll=0;pc.SetControlRotation(f);rec.fallback='control rotation written 10 degrees on';aid(rec,'SetControlRotation: the view turned 10 degrees (the test input did not turn it)');}
   });
   rec.later(1700,()=>{rec.reads.settled=yaws();rec.from=place();rec.fromSim=vec(p.SpectreMovement.GetMovementStateLocation());});
   rec.later(1800,()=>rec.axis('MoveForward',1));
   rec.later(2800,()=>rec.axis('MoveForward',0));
   rec.later(3000,()=>{
    rec.to=place();rec.toSim=vec(p.SpectreMovement.GetMovementStateLocation());rec.reads.walked=yaws();
    const dx=rec.to[0]-rec.from[0],dy=rec.to[1]-rec.from[1];rec.walked=r1(Math.hypot(dx,dy));
    rec.heading=rec.walked>1?r1(Math.atan2(dy,dx)*180/Math.PI):null;
    const s=rec.reads.settled||{};
    rec.headingMinusCamera=rec.heading!==null&&typeof s.camera==='number'?r1(norm(rec.heading-s.camera)):null;
    rec.judge={cameraMinusControl:s.cameraMinusControl,headingMinusCamera:rec.headingMinusCamera,walked:rec.walked,
     holds:typeof s.cameraMinusControl==='number'&&Math.abs(s.cameraMinusControl)<=2&&rec.headingMinusCamera!==null&&Math.abs(rec.headingMinusCamera)<=10&&rec.walked>=50};
   });
   rec.later(3100,()=>{const f=new FRotator();f.Pitch=startRot.Pitch;f.Yaw=startRot.Yaw;f.Roll=0;pc.SetControlRotation(f);rec.putBack=yaws();aid(rec,'SetControlRotation: the view put back to where the turn began');});
   rec.onStop=()=>{rec.from=rec.from?rec.from.map(r1):rec.from;rec.to=rec.to?rec.to.map(r1):rec.to;};
   out.started=true;return say(out);
  }
  if(word==='cure-equip'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const first=p.GetPrimaryEquippedItem();
   const rec=startRecord(word,'cure-equip',4500,{itemBefore:name(first),clipBefore:(()=>{const w=weaponOf(p);return w?cell('clip',()=>w.GetCurrentAmmoInClip()):null;})()});
   let phase='melee';
   rec.later(700,()=>rec.press('MeleeWeapon',0));
   rec.later(780,()=>rec.press('MeleeWeapon',1));
   rec.interval=setInterval(()=>{try{
    if(!rec.running||rec.at()<800)return;
    const it=p.GetPrimaryEquippedItem();
    if(rec.rows.length<90)rec.rows.push([rec.at(),name(it).slice(0,40),cell('state',()=>it.GetCurrentState())]);
    if(phase==='melee'&&it&&it!==first){phase='pistol';rec.meleeItem=name(it);rec.press('SecondaryWeapon',0);rec.later(80,()=>rec.press('SecondaryWeapon',1));}
    else if(phase==='pistol'&&it===first&&cell('state',()=>it.GetCurrentState())===4){phase='done';rec.stop('pistol back in hand');}
   }catch(e){}},50);
   rec.onStop=()=>{const w=weaponOf(p);rec.itemAfter=name(p.GetPrimaryEquippedItem());rec.clipAfter=w?cell('clip',()=>w.GetCurrentAmmoInClip()):null;rec.phase=phase;
    rec.pistolBack=p.GetPrimaryEquippedItem()===first;rec.clipAsBefore=rec.clipAfter===rec.clipBefore;};
   out.started=true;return say(out);
  }
  if(word==='cure-pulse'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const list=[pc].concat(bodies());
   const before=list.map(o=>o.Role);
   out.before=roleRow();
   for(const o of list)o.Role=2;
   out.during=roleRow();
   list.forEach((o,i)=>{o.Role=before[i];});
   out.after=roleRow();
   out.restored=list.every((o,i)=>o.Role===before[i]);
   st.changes.push([now(),'cure-pulse: Role 2 on the controller and '+(list.length-1)+' bodies, then the recorded roles back in the same call']);
   out.changed='Role 2 and back within this call';
   return say(out);
  }
  if(word==='gate-bomb'){
   const p=pawn();
   out.roles=roleRow();
   out.pass=!!p&&p.Role===3&&p.HasAuthority()===true;
   if(!out.pass){out['skip-to']='bomb-end';out.skipWhy='the held body does not read Role 3 with HasAuthority(): the bomb parts are skipped';}
   return say(out);
  }
  if(word==='shoot-enemy'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const team=ownerTeam();
   const aic=aiControllers().find(c=>{try{const t=c.PlayerState.GetTeamNum();const q=c.K2_GetPawn();return t!==team&&!!q&&q.IsAlive();}catch(e){return false;}});
   if(!aic){out.started=false;out.why='no living enemy bot with a body';return say(out);}
   const tp=aic.K2_GetPawn(),w=weaponOf(p);
   const damage=()=>cell('damage done',()=>ps.GetTotalDamageDone()),mismatch=()=>cell('shot mismatches',()=>ps.GetTotalShotMismatchCount());
   const enemyTeam=cell('enemy team',()=>aic.PlayerState.GetTeamNum());
   const rec=startRecord(word,'shoot-enemy',2600,{target:name(tp),enemyTeam,
    before:Object.assign({ownerPlace:placeOf(p),enemyPlace:placeOf(tp),damageDone:damage(),mismatches:mismatch(),clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null,
     enemyTeamAlive:cell('alive',()=>gs.GetTeamAliveCount(enemyTeam))},health(tp))});
   rec.later(500,()=>{
    const e=tp.K2_GetActorLocation(),o=p.K2_GetActorLocation();
    const dx=o.X-e.X,dy=o.Y-e.Y,len=Math.hypot(dx,dy)||1;
    const dest=new FVector();dest.X=e.X+dx/len*400;dest.Y=e.Y+dy/len*400;dest.Z=e.Z+10;
    rec.teleported=p.K2_TeleportTo(dest,p.K2_GetActorRotation());rec.dest=vec(dest);
    aid(rec,'K2_TeleportTo: the held body moved 400 cm from the enemy '+name(tp).slice(0,40));
   });
   rec.later(1100,()=>{
    rec.placeAfterMove=placeOf(p);rec.simAfterMove=simOf(p);
    const look=LibMath.FindLookAtRotation(cam().K2_GetActorLocation(),tp.K2_GetActorLocation());
    const f=new FRotator();f.Pitch=look.Pitch;f.Yaw=look.Yaw;f.Roll=0;pc.SetControlRotation(f);
    rec.aim=[r1(norm(look.Pitch)),r1(norm(look.Yaw))];rec.aimRead=yaws();
    aid(rec,'SetControlRotation: the view written to look at the enemy');
   });
   rec.later(1400,()=>rec.press('Fire',0));
   rec.later(1480,()=>rec.press('Fire',1));
   rec.onStop=()=>{
    rec.after=Object.assign({ownerPlace:placeOf(p),damageDone:damage(),mismatches:mismatch(),clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null,
     enemyTeamAlive:cell('alive',()=>gs.GetTeamAliveCount(enemyTeam)),enemyPlace:placeOf(tp)},health(tp));
    rec.hit=rec.after.damageDone!==rec.before.damageDone||rec.after.health!==rec.before.health||rec.after.armor!==rec.before.armor;
   };
   out.started=true;out.target=name(tp);return say(out);
  }
  if(word==='bomb-go'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const all=bombs();out.bombs=all.map(b=>({name:name(b),place:placeOf(b),pawnOwner:cell('owner',()=>name(b.GetPawnOwner()))}));
   if(carrying()===true){out.started=false;out.why='the owner carries the bomb already';const rec=startRecord(word,'bomb-go',0,{carried:true,already:true});rec.stop('carried already');return say(out);}
   const b=all.find(x=>{try{return !x.GetPawnOwner();}catch(e){return false;}});
   if(!b){out.started=false;out['skip-to']='bomb-end';out.skipWhy=all.length?'every bomb has a pawn owner (a bot carries it)':'no bomb found';return say(out);}
   const read=label=>{rec.reads[label]={at:rec.at(),place:placeOf(p),sim:simOf(p),onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround()),
    carrying:carrying(),bombOwner:cell('bomb owner',()=>name(b.GetPawnOwner())),bombPlace:placeOf(b),canUse:cell('can use',()=>b.CanUse(p))};};
   const rec=startRecord(word,'bomb-go',2700,{bomb:name(b),carried:false,startPlace:placeOf(p)});
   rec.later(500,()=>{const l=b.K2_GetActorLocation(),d=new FVector();d.X=l.X;d.Y=l.Y;d.Z=l.Z+90;rec.teleported=p.K2_TeleportTo(d,p.K2_GetActorRotation());rec.dest=vec(d);
    aid(rec,'K2_TeleportTo: the held body moved onto the bomb');});
   rec.later(750,()=>read('t025'));rec.later(1000,()=>read('t050'));
   rec.later(1500,()=>{read('t100');if(carrying()===true){rec.carried=true;rec.how='by standing on it';rec.stop('carried');}});
   rec.later(1550,()=>{rec.usedUse=true;rec.press('Use',0);});
   rec.later(1630,()=>rec.press('Use',1));
   rec.later(2050,()=>read('use050'));
   rec.later(2550,()=>{read('use100');if(carrying()===true){rec.carried=true;rec.how='after Use';}});
   rec.onStop=()=>{if(!rec.carried&&carrying()===true){rec.carried=true;rec.how=rec.usedUse?'after Use':'by standing on it';}};
   out.started=true;return say(out);
  }
  if(word==='site-go'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const list=sites();const site=list.find(s=>String(s).indexOf(spell('Bombsite|_A'))>=0)||list[0];
   if(!site){out.started=false;out.why='no bomb site found';return say(out);}
   const rec=startRecord(word,'site-go',1700,{site:name(site),startPlace:placeOf(p)});
   rec.later(500,()=>{const l=site.K2_GetActorLocation(),d=new FVector();d.X=l.X;d.Y=l.Y;d.Z=l.Z+100;rec.teleported=p.K2_TeleportTo(d,p.K2_GetActorRotation());rec.dest=vec(d);
    aid(rec,'K2_TeleportTo: the held body moved into site '+name(site).slice(0,40));});
   rec.onStop=()=>{
    const b=bombs().find(x=>{try{return x.GetPawnOwner()===p;}catch(e){return false;}})||null;
    rec.after={place:placeOf(p),sim:simOf(p),onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround()),zone:cell('zone',()=>name(p.GetCurrentObjectiveZone())),
     siteState:cell('site state',()=>site.BombsiteState),buyPhase:cell('buy phase',()=>gs.IsBuyPhaseActive()),offense:cell('offense',()=>gs.GetOffenseTeam()),team:ownerTeam(),
     bomb:name(b),canPlant:b?cell('can plant',()=>b.GetPrimaryAbilityInstance().CanPlantBomb()):null};
   };
   out.started=true;out.site=name(site);return say(out);
  }
  if(word==='equip-bomb'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const b=bombs().find(x=>{try{return x.GetPawnOwner()===p;}catch(e){return false;}})||null;
   if(!b){out.started=false;out.why='the held body has no bomb';return say(out);}
   const rec=startRecord(word,'equip-bomb',2600,{bomb:name(b),itemBefore:name(p.GetPrimaryEquippedItem())});
   rec.later(700,()=>rec.press('AuxiliaryWeapon',0));
   rec.later(780,()=>rec.press('AuxiliaryWeapon',1));
   rec.interval=setInterval(()=>{try{if(rec.rows.length<60)rec.rows.push([rec.at(),p.GetPrimaryEquippedItem()===b?1:0,cell('bomb state',()=>b.GetCurrentState()),cell('progress',()=>r1(b.GetItemEquipProgress()*100))]);}catch(e){}},50);
   rec.onStop=()=>{rec.inHand=p.GetPrimaryEquippedItem()===b;rec.itemAfter=name(p.GetPrimaryEquippedItem());};
   out.started=true;return say(out);
  }
  if(word==='plant'||word==='plant-fire'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   if(plantedSite()){out.started=false;out.why='a bomb is planted already';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const b=bombs().find(x=>{try{return x.GetPawnOwner()===p;}catch(e){return false;}})||null;
   if(!b){out.started=false;out.why='the held body has no bomb';return say(out);}
   const zone=(()=>{try{return p.GetCurrentObjectiveZone();}catch(e){return null;}})();
   const seconds=cell('plant seconds',()=>zone?zone.GetBombPlantSeconds():4);
   const equipLeft=cell('equip left',()=>p.GetPrimaryEquippedItem()===b?(1-b.GetItemEquipProgress())*b.EquipTimeInSeconds:b.EquipTimeInSeconds);
   const holdMs=Math.min(9000,Math.round(((typeof seconds==='number'?seconds:4)+(typeof equipLeft==='number'?equipLeft:1)+1)*1000));
   const action=word==='plant'?'AuxiliaryWeapon':'Fire';
   const rec=startRecord(word,word,700+holdMs+400,{action,bomb:name(b),zone:name(zone),plantSeconds:seconds,equipLeft:typeof equipLeft==='number'?r1(equipLeft):equipLeft,holdMs,planted:false});
   const mgr=(()=>{try{return gm.DefusalObjectiveManager;}catch(e){return null;}})();
   const sample=()=>{try{
    const s=plantedSite(),z=(()=>{try{return p.GetCurrentObjectiveZone();}catch(e){return null;}})();
    const row={at:rec.at(),held:!!rec.held[action],planting:cell('planting',()=>b.IsPlantingBomb()),zone:name(z).slice(0,40),
     siteState:z?cell('site state',()=>z.BombsiteState):null,plantingEquippable:z?cell('planting equippable',()=>name(z.PlantingBombEquippable)):null,
     inHand:cell('in hand',()=>p.GetPrimaryEquippedItem()===b),beingPlanted:mgr?cell('being planted',()=>mgr.IsBombBeingPlanted()):null,
     authority:cell('authority',()=>p.HasAuthority()),canPlant:cell('can plant',()=>b.GetPrimaryAbilityInstance().CanPlantBomb()),
     onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround()),remaining:cell('remaining',()=>r1(gs.GetRemainingTime())),state:cell('round state',()=>gs.GetRoundState())};
    if(rec.rows.length<60)rec.rows.push(row);
    if(s){rec.planted=true;rec.plantedAt=rec.at();if(st.plantSeenAt===null)st.plantSeenAt=now();rec.site=name(s);
     rec.fuse=cell('fuse',()=>r1(s.PlantedBomb.GetExplodeTimeRemaining()));rec.stop('planted');}
   }catch(e){if(rec.errors.length<10)rec.errors.push('sample: '+String(e).slice(0,100));}};
   rec.later(700,()=>rec.press(action,0));
   rec.later(700+holdMs,()=>rec.press(action,1));
   rec.interval=setInterval(sample,250);
   rec.onStop=()=>{
    const last=rec.rows[rec.rows.length-1]||{};
    if(!rec.planted){
     rec.why=last.onGround===false?'not on the ground':(last.zone==='none'?'no objective zone':(last.inHand===false?'the bomb was not in hand':
      (last.authority===false?'no authority (bundle 15437)':(last.plantingEquippable==='none'?'the site holds no PlantingBombEquippable (bundle 40841)':
      (last.canPlant===false?'CanPlantBomb() false':'not established from the reads')))));
    }
    rec.carrying=carrying();
   };
   out.started=true;out.holdMs=holdMs;return say(out);
  }
  if(word==='swaps'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const rec=startRecord(word,'swaps',6600,{swaps:[]});
   const who=()=>{const p=pawn(),list=bodies();return {held:list.indexOf(p),pawn:name(p),role:p?cell('role',()=>p.Role):null,authority:p?cell('authority',()=>p.HasAuthority()):null};};
   const tap=(n,at)=>{rec.later(at,()=>{rec.swaps[n]={before:who()};rec.press('UseDualitySwap',0);});rec.later(at+60,()=>rec.press('UseDualitySwap',1));
    rec.later(at+3000,()=>{const a=who();rec.swaps[n].after=a;rec.swaps[n].moved=a.held!==rec.swaps[n].before.held;});};
   tap(0,500);tap(1,3550);
   rec.interval=setInterval(()=>{try{if(rec.rows.length<70){const w=who();rec.rows.push([rec.at(),w.held,w.role,w.authority]);}}catch(e){}},100);
   out.started=true;return say(out);
  }
  if(word==='mate-move'){
   const team=ownerTeam(),other=team===0?1:0;
   const teams=()=>Array.from(gs.PlayerArray).slice(0,8).map(p=>[name(p).slice(0,50),cell('team',()=>p.GetTeamNum()),cell('bot',()=>!!p.bIsABot)]);
   out.before={teams:teams(),alive:[cell('alive 0',()=>gs.GetTeamAliveCount(0)),cell('alive 1',()=>gs.GetTeamAliveCount(1))]};
   const mate=Array.from(gs.PlayerArray).find(p=>{try{return p!==ps&&!!p.bIsABot&&p.GetTeamNum()===team;}catch(e){return false;}});
   if(!mate){out.moved=false;out.why='no bot on the owner\'s team';return say(out);}
   if(st.mateMoved)throw Error('a team mate was moved already');
   st.mateMoved=true;
   mate.TeamAlignmentComp.SetTeamNum(other);
   st.changes.push([now(),'mate-move: '+name(mate).slice(0,50)+' TeamAlignmentComp.SetTeamNum('+other+')']);
   out.moved=true;out.mate=name(mate);out.to=other;
   out.after={teams:teams(),alive:[cell('alive 0',()=>gs.GetTeamAliveCount(0)),cell('alive 1',()=>gs.GetTeamAliveCount(1))],
    mateTeam:cell('mate team',()=>mate.GetTeamNum()),matePawnTeams:cell('mate pawn teams',()=>Array.from(mate.getAvatarPawns()).map(b=>LibSpectre.GetTeamNumber(b)).join(','))};
   return say(out);
  }
  if(word.indexOf('teams-')===0){
   out.players=Array.from(gs.PlayerArray).slice(0,8).map(p=>({name:name(p).slice(0,60),team:cell('team',()=>p.GetTeamNum()),bot:cell('bot',()=>!!p.bIsABot),
    pawnTeams:cell('pawn teams',()=>Array.from(p.getAvatarPawns()).map(b=>LibSpectre.GetTeamNumber(b)).join(','))}));
   out.alive=[cell('alive 0',()=>gs.GetTeamAliveCount(0)),cell('alive 1',()=>gs.GetTeamAliveCount(1))];
   out.hudCount='not read: no HUD field for the count of team mates was named by the studies';
   return say(out);
  }
  if(word==='end'){
   const mb=global.matchBots;
   out.bots=aiControllers().map(c=>({controller:name(c),team:cell('team',()=>c.PlayerState.GetTeamNum()),running:cell('running',()=>c.BrainComponent?c.BrainComponent.IsRunning():null),
    stoppedByMatchBots:!!(mb&&mb.world===GWorld&&mb.stopped.includes(c))}));
   out.botsLeft='stopped by match-bots.js and left stopped; the runner closes the test game';
   out.testAidsUsed=st.aids.slice(0,40);
   out.changes=st.changes.slice(0,20);
   out.roles=roleRow();
   out.held=bodies().indexOf(pawn());
   out.planted=!!plantedSite();
   out.carrying=carrying();
   out.records=Object.keys(st.records).map(k=>[k,st.records[k].stopReason]);
   return say(out);
  }
  throw Error('unknown word');
 }catch(e){out.errors.push(String(e).slice(0,200));out.failed=true;return say(out);}
})();
