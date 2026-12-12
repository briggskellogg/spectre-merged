// PROBE, for the unattended session matchplay2 only (tools/pending/match/play2/terms.md). Not part of any build and not a
// step of any setup. Never run in the game before that session. A new file: mod/probe/match-play.js (matchplay1) stays
// as it is.
// It reads, and it runs bounded trials. A word that changes the game says so below, records what it changed and puts
// back what it can; a word that uses a TEST AID (a call no player could make: the body moved by K2_TeleportTo, the view
// written by SetControlRotation) names it in its reply under "testAids". Test aids are for this session only and are in
// no start file.
//
// What is new against matchplay1 (each new call form is tried alone in the words forms-wait, goal-99 and forms-pawn
// before any trial depends on it; terms.md lists them with the bundle line where the game's own script uses the form):
//  - the travel also asks for many rounds: ?MaxRoundsPerRole=99?MaxRoundsPerMatch=99 (the keys as the game mode reads
//    them, K2_InitGame, bundle 49807-49808; the values of the original's long-running Defusal, 49372-49373);
//  - the stand-in for the score goal (no option exists for it, studies d-check): TeamScoreGoal 99 written on the game
//    mode and on the game state while the match waits to start (the field form of bundle 49375, then, only if that does
//    not hold, the whole-struct form of bundle 49823), read back;
//  - the view read from the PAWN: pawn.GetControlRotation() (bundle 82344). The player controller's GetControlRotation is
//    refused by the script layer (MEASURED matchplay1) and so is the camera manager's GetCameraRotation (MEASURED abil1a:
//    "function is not defined on type 'BP_SpectreCameraManager_C'"): the camera is read by its actor place and rotation
//    (K2_GetActorLocation/K2_GetActorRotation, MEASURED matchplay1) and, as a tried form, ViewTarget.POV;
//  - the pistol cure: Role 2 on the controller and the three bodies, LEFT STANDING 250 ms or 1,000 ms (or 1,000 ms after a
//    re-equip made while Role 2 stands), then the recorded roles back; judged by the numbers HOLD_CM and DIFF_CM below;
//  - the shot: the aim written (test aid) and read back from the pawn, the angle to the enemy's chest, three shots;
//  - walking onto the bomb and into site A after a placement (test aids), with the old placement as a fallback;
//  - after the plant: the bots watched; the round allowed to end by the fuse ONLY when the many-round options and the
//    score-goal stand-in read back as honoured (rounds-check); then round 1's preparation read.
//
// The game's own names it uses (shipping bundle line numbers):
//   LibGameplay.OpenLevel(GWorld, level, true, options)   as mod/probe/match-play.js (MEASURED matchplay1)
//   gm/gs MaxRoundsPerRole, MaxRoundsPerMatch 49807-49808, 49823-49825; gm/gs MatchScoreGoal.TeamScoreGoal 49059, 49375,
//                       49822, 50194; gs.GetTeamScore(team) 47459; gm.GetMatchWinnerTeam() 50186 (the game calls it at
//                       50093); gm.canStartNewRound() 50320 (50097); gs.GetRoundResultReason() 49123, 50328
//   pawn.GetControlRotation() 82344, 82355, 82629; pawn.GetActorEyesViewPoint() 82326 (and many more)
//   pc.SetControlRotation(rotation) 82330, 82631 (MEASURED to answer in matchplay1)                     TEST AID
//   pawn.K2_TeleportTo(place, rotation) 62669 (MEASURED matchplay1)                                     TEST AID
//   LibSystem.GetActorBounds(actor) 24105 (MEASURED matchfacts1); ps.GetMoney() 44739
//   JS_ActivatedBomb GetExplodeTimeRemaining 39737, HasBombExploded 39746; the rest as mod/probe/match-play.js
//   the engine's test input (an action by name, an axis by name: UMTInputBlueprintFunctionLibrary, as match-play.js)
//   global.screenShots.take(label) (mod/probe/screen-shot.js: a picture now, only after its word follow-on)
//
// Words (global.scriptStageWord). At the main menu (the runner's match route sends these through -MatchProbe):
//   facts, state                as mod/probe/match-play.js
//   travel-rounds99-<Map>_P     CHANGES THE GAME: ONE call LibGameplay.OpenLevel(GWorld, /Game/Maps/Production/<Map>/<Map>_P,
//                               true, game=<Defusal>?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3?MaxRoundsPerRole=99
//                               ?MaxRoundsPerMatch=99); refused as match-play.js refuses its travel
// On the match map (refused elsewhere):
//   wait-read                   T: the avatar number, the travel options, the rounds fields, the owner's avatar states
//   forms-wait                  K: each new read form alone (MatchScoreGoal on mode and state, GetTeamScore, the winner,
//                               canStartNewRound, GetRoundResultReason, GetMoney); reads only
//   goal-99                     K, CHANGES THE GAME (in memory): TeamScoreGoal 99 on the mode, then on the state, each form
//                               alone and read back; only while the match waits to start, once per world
//   round3, round4              for the runner's 'until': round 0's state 3 (or 4) / state 4 (as match-play.js)
//   round5, round1              for 'until': round 0's state 5 (or round 1) / round 1's state 3 or 4; "done" also when late
//   facts-<label>               F: every player, the bots, the bomb, the sites, the roles (as match-play.js)
//   rounds-check                O: the options and the stand-in read back; decides ONCE whether round 0 may end (honoured)
//   bodies-<label>              S: the owner's bodies, the team start nearest the held body (as match-play.js)
//   forms-pawn                  K: each new pawn or camera read form alone; reads only
//   view-<label>                V: the view read (control rotation from the pawn, camera actor, item in camera space)
//   turn-<label>                V, CHANGES THE VIEW: as match-play.js, the view read from the pawn
//   cure-250, cure-1000         C, CHANGES ROLES: Role 2 on the controller and every body, standing 250 / 1,000 ms, then the
//   cure-1000-equip             recorded roles back; -equip: MeleeWeapon, then SecondaryWeapon, pressed while Role 2 stands,
//                               Role 2 kept until the pistol is back in hand and then 1,000 ms more (at most 4,000 ms);
//                               then reads 300 ms after, a turn, a one-second walk, and 10 s; pictures taken by
//                               global.screenShots.take; at the end TEST AID: the view written back. Collect with
//                               result-<word> ("skip-to":"cure-end" when it holds)
//   shoot-3                     E, TEST AIDS and THREE SHOTS: the body moved 400 cm from a stopped enemy, the view written
//                               at its chest and read back from the pawn, Fire tapped three times 400 ms apart
//   gate-bomb                   as match-play.js
//   bomb-walk                   P, TEST AIDS: placed 300 cm from the bomb, the view written at it, MoveForward held until it
//                               is carried (at most 1,500 ms); else the old placement onto it, reads, one Use tap
//   site-walk                   L, TEST AIDS: placed outside site A, the view written at its middle, MoveForward held until
//                               the body is 600 ms inside (at most 3,000 ms); else the old placement into it
//   equip-bomb, plant, plant-fire   as match-play.js
//   bots-watch                  Q: every bot's brain and place every 500 ms for 10 s (a watch: no input; may run beside a
//                               trial); result answers "skip-to":"restop-end" when no brain read running
//   bots-travel                 Q: every bot's place every 500 ms for 5 s (a watch)
//   swaps                       W: as match-play.js
//   gate-rounds                 R: "skip-to":"r-end" unless the options were honoured, a plant was seen and it is round 0
//   after5                      R: at round 0's state 5: the scores, the reason, the winner, the bomb, the bodies
//   r1-read-<label>             R: round 1: the bodies (new or not), roles, authority, the view against the cure's
//                               reference, the bots, the money, the scores
//   facts-r1                    R: the bomb, the sites, the money, the scores, the options and the stand-in in round 1
//   end                         Z: what the session changed and what it left
// Every reply on the map from facts-<label> on carries "late":true when (the late rule, terms.md):
//   the match state is not InProgress; the round is not 0 or 1; a team has 2 points or more; the game names a match
//   winner; in round 0: state 5 without the options honoured, a state other than 3, 4 (or 5 when honoured), fewer than
//   15 s of combat without a planted bomb, or, after a plant without the options honoured, 28 s after the plant was first
//   seen or under 20 s of fuse; in round 1: the options not honoured, or a state after 4, or state 4 with fewer than
//   100 s left. The runner then runs nothing more.
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text, string literals included;
// paths are spelled in pieces for the same reason.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;
 const out={probe:'match-play-2',version:1,word,errors:[]};
 const spell=s=>s.split('|').join('');
 const r1=v=>Math.round(v*10)/10;
 const vec=v=>[r1(v.X),r1(v.Y),r1(v.Z)];
 const norm=a=>((a%360)+540)%360-180;
 const name=o=>o?String(o).slice(0,90):'none';
 const say=v=>{try{const s=JSON.stringify(v);return s.length>30000?JSON.stringify({probe:'match-play-2',word,error:'reply too long',length:s.length,failed:true}):s;}catch(e){return '{"error":"reply not serializable","failed":true}';}};
 const cell=(label,f)=>{try{const v=f();return typeof v==='boolean'||typeof v==='number'?v:(v==null?null:String(v).slice(0,160));}catch(e){if(out.errors.length<20)out.errors.push(label+': '+String(e).slice(0,100));return 'error';}};
 // A form tried alone: its own try, its value or its error, nothing else in the same try.
 const form=(label,f)=>{try{const v=f();return {ok:true,value:v==null?null:(typeof v==='object'?JSON.parse(JSON.stringify(v)):v)};}catch(e){return {ok:false,error:String(e).slice(0,160)};}};
 const MAPS=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
 const MENU_LEVEL=spell('Main|Menu'),MENU_PC=spell('PlayerController|ForMenu');
 const MODE_PATH=spell('/Game/Gameplay/Game|Modes/BP_Defusal|Game|Mode.BP_Defusal|Game|Mode_C');
 const BODIES3='MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3';
 // The two keys as the game mode reads them from the travel options (K2_InitGame, bundle 49807-49808): plain literals.
 const ROUNDS99='MaxRoundsPerRole=99?MaxRoundsPerMatch=99';
 const BOMB_PATH=spell('/Game/Gameplay/Game|Modes/Objectives/Bomb/Base/Blueprints/BP_Bomb|Equippable.BP_Bomb|Equippable_C');
 // The numbers the terms fix before the session.
 const GOAL=99,ROUNDS=99,LATE_S=15,PLANT_LEAVE_MS=28000,FUSE_LEAVE_S=20,R1_COMBAT_MIN_S=100,SCORE_LEAVE=2;
 const HOLD_CM=4,DIFF_CM=4,AIM_DEG=1,CHEST_CM=35;
 const INPUT='^AAgNh6FqdtXuHkP3IqNE87lBE',AXIS='^AAcN8ZpFIEUU5jP4ytMSocxbD';
 const levelNow=()=>{try{return String(LibGameplay.GetCurrentLevelName(GWorld,true));}catch(e){return 'error: '+String(e).slice(0,60);}};
 try{
  const level=levelNow();
  // ---- the main menu: facts, the travel, the ready poll ----
  if(word==='facts'||word==='state'||word.indexOf('travel-')===0){
   const menu=global.matchPlay2Menu||(global.matchPlay2Menu={version:1,world:GWorld,travel:null});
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
   const m=/^travel-rounds99-([A-Za-z]+_P)$/.exec(word);
   const refuse=why=>say({word,'travel-asked':false,refused:why,sees});
   if(!m)return refuse('unknown travel word');
   if(menu.travel)return refuse('a travel was already asked in this world');
   if(level!==MENU_LEVEL)return refuse('not the main menu');
   if(!pc||String(pc).indexOf(MENU_PC)<0)return refuse('not the menu controller');
   if(global.Merged||LibJavascript.GetNetMode(GWorld)!==0)return refuse('not the standalone game');
   if(MAPS.indexOf(m[1])<0)return refuse('not one of the five match maps');
   if(typeof LibGameplay.OpenLevel!=='function')return refuse('OpenLevel is not a function here');
   const map=m[1],path=spell('/Game/Maps/Pro|duction/')+map.replace(/_P$/,'')+'/'+map;
   const options=spell('ga|me=')+MODE_PATH+'?'+BODIES3+'?'+ROUNDS99;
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
  let st=global.matchPlay2;
  if(st&&st.world!==GWorld)throw Error('the probe state belongs to another world');
  if(!st)st=global.matchPlay2={version:1,world:GWorld,started:Date.now(),seen3:null,seen4:null,seen5:null,plantSeenAt:null,
   records:{},aids:[],changes:[],forms:{},roundsHonoured:null,goal:null,cureRef:null,round0Bodies:null,startPlace:null,plantedBomb:null};
  const now=()=>Date.now()-st.started;
  const ps=pc.PlayerState;
  const pawn=()=>{try{return pc.K2_GetPawn();}catch(e){return null;}};
  const bodies=()=>{try{return Array.from(ps.getAvatarPawns()).slice(0,4);}catch(e){return [];}};
  const weaponOf=p=>{try{return ASpectreWeapon.Cast(p.GetPrimaryEquippedItem());}catch(e){return null;}};
  const cam=()=>pc.PlayerCameraManager;
  // The view's rotation from the PAWN (bundle 82344); null when the form fails.
  const ctrlOf=p=>{try{const r=p.GetControlRotation();return {Pitch:r.Pitch,Yaw:r.Yaw};}catch(e){return null;}};
  const camRot=()=>{try{const r=cam().K2_GetActorRotation();return {Pitch:r.Pitch,Yaw:r.Yaw};}catch(e){return null;}};
  const camLoc=()=>{try{return cam().K2_GetActorLocation();}catch(e){return null;}};
  const scores=()=>{const a=cell('score 0',()=>gs.GetTeamScore(0)),b=cell('score 1',()=>gs.GetTeamScore(1));
   return {t0:a,t1:b,max:typeof a==='number'&&typeof b==='number'?Math.max(a,b):null};};
  const winner=()=>cell('match winner',()=>gm.GetMatchWinnerTeam());
  const goalOf=o=>cell('score goal',()=>o.MatchScoreGoal.TeamScoreGoal);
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
   if(p&&st.plantSeenAt===null){st.plantSeenAt=r.at;try{st.plantedBomb=p.PlantedBomb||null;}catch(e){}}
   return p;
  };
  const r0=round();const planted0=note(r0);out.round=r0;out.seen3=st.seen3;out.seen4=st.seen4;out.seen5=st.seen5;
  const honoured=()=>st.roundsHonoured===true;
  // The late rule (terms.md, "The late rule").
  const lateNow=()=>{
   const r=round();const p=note(r);
   if(r.match!=='InProgress')return 'the match state is not InProgress';
   if(r.round!==0&&r.round!==1)return 'the round is not round 0 or round 1';
   const sc=scores();if(typeof sc.max==='number'&&sc.max>=SCORE_LEAVE)return 'a team has '+SCORE_LEAVE+' points or more';
   const w=winner();if(typeof w==='number'&&w!==-1)return 'the game mode names a match winner';
   if(r.round===0){
    if(r.state===5)return honoured()?'':'round state 5 while the many-round options were not honoured';
    if(st.seen5!==null&&!honoured())return 'round state 5 was seen while the options were not honoured';
    if(r.state!==3&&r.state!==4)return 'round 0 is not in state 3 or 4';
    if(p){
     if(honoured())return '';
     if(now()-st.plantSeenAt>PLANT_LEAVE_MS)return 'more than '+PLANT_LEAVE_MS/1000+' s after the plant was first seen (options not honoured)';
     const left=cell('fuse',()=>p.PlantedBomb.GetExplodeTimeRemaining());
     if(typeof left==='number'&&left<FUSE_LEAVE_S)return 'the planted bomb has less than '+FUSE_LEAVE_S+' s left (options not honoured)';
     return '';
    }
    if(r.state===4&&typeof r.remaining==='number'&&r.remaining<LATE_S)return 'less than '+LATE_S+' s of combat left without a plant';
    return '';
   }
   if(!honoured())return 'round 1 reached while the options were not honoured';
   // Round 1's states before its preparation (0 to 2) and its preparation (3) are allowed.
   if(typeof r.state==='number'&&r.state>=0&&r.state<=3)return '';
   if(r.state===4&&typeof r.remaining==='number'&&r.remaining>=R1_COMBAT_MIN_S)return '';
   return 'round 1 is past its preparation and early combat';
  };
  const setLate=()=>{const why=lateNow();out.late=!!why;if(why)out.lateWhy=why;return out.late;};
  const aid=(rec,text)=>{text='test-aid '+text;st.aids.push([now(),text]);(rec.testAids||(rec.testAids=[])).push(text);};
  const picture=(rec,label)=>{let ok=false;try{const s=global.screenShots;ok=!!(s&&typeof s.take==='function'&&s.take(label));}catch(e){ok=false;}
   (rec.pictures||(rec.pictures=[])).push([label,ok]);return ok;};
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
  const dist=(a,b)=>Array.isArray(a)&&Array.isArray(b)?r1(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])):null;
  const placeOf=p=>p?cell('place',()=>JSON.stringify(vec(p.K2_GetActorLocation()))):null;
  const simOf=p=>p?cell('sim place',()=>JSON.stringify(vec(p.SpectreMovement.GetMovementStateLocation()))):null;
  const roleRow=()=>{const p=pawn();return {pcRole:cell('pc role',()=>pc.Role),pcAuthority:cell('pc authority',()=>pc.HasAuthority()),
   pawn:name(p),role:p?cell('pawn role',()=>p.Role):null,authority:p?cell('pawn authority',()=>p.HasAuthority()):null,
   bodies:bodies().map(b=>[cell('body role',()=>b.Role),cell('body authority',()=>b.HasAuthority())])};};
  const roles3=row=>row.pcRole===3&&row.role===3&&row.authority===true&&row.bodies.length>0&&row.bodies.every(b=>b[0]===3);
  // One read of the view: control rotation from the pawn, camera actor, item in camera space (the camera actor's frame,
  // as matchplay1 computed it), the weapon and the roles.
  const viewRead=()=>{
   const p=pawn();if(!p)return {pawn:'none'};
   const c=ctrlOf(p),cr=camRot(),cl=camLoc(),w=weaponOf(p);
   const v={at:now(),control:c?[r1(norm(c.Pitch)),r1(norm(c.Yaw))]:'error',camera:cr?[r1(norm(cr.Pitch)),r1(norm(cr.Yaw))]:'error',
    cameraPlace:cl?vec(cl):null,actorYaw:cell('actor yaw',()=>r1(norm(p.K2_GetActorRotation().Yaw))),
    cameraMinusControl:c&&cr?r1(norm(cr.Yaw-c.Yaw)):null,weapon:name(w),weaponState:w?cell('weapon state',()=>w.GetCurrentState()):null,
    item:null,roles:roleRow()};
   if(w&&cl&&cr){try{v.item=camSpace(w.GetItemMesh().K2_GetComponentLocation(),cl,cr);}catch(e){v.item=null;v.itemError=String(e).slice(0,80);}}
   return v;
  };
  const aiControllers=()=>{try{return Array.from(USpectreFunctionLibrary.GetAllControllers(GWorld)).map(c=>ASpectreAIController.Cast(c)).filter(c=>!!c).slice(0,12);}catch(e){out.errors.push('controllers: '+String(e).slice(0,80));return [];}};
  const ownerTeam=()=>cell('owner team',()=>ps.GetTeamNum());
  const health=p=>({health:cell('health',()=>r1(p.AvatarState.getHealth())),armor:cell('armor',()=>r1(p.AvatarState.getArmor())),alive:cell('alive',()=>p.IsAlive())});
  const write=(yaw,pitch)=>{const f=new FRotator();f.Pitch=pitch||0;f.Yaw=yaw;f.Roll=0;pc.SetControlRotation(f);};
  const botRow=c=>{const q=(()=>{try{return c.K2_GetPawn();}catch(e){return null;}})();
   return {controller:name(c).slice(0,60),team:cell('team',()=>c.PlayerState.GetTeamNum()),running:cell('running',()=>c.BrainComponent?c.BrainComponent.IsRunning():null),
    place:q?cell('place',()=>JSON.stringify(vec(q.K2_GetActorLocation()))):null};};
  // An asynchronous trial: its record lives in st.records under the word; result-<word> collects it. A watch presses
  // nothing: it may run beside a trial, never beside another watch.
  const startRecord=(key,kind,stopAt,extra,watch)=>{
   if(st.records[key])throw Error('this word was used already');
   for(const k in st.records){const o=st.records[k];if(o.running&&!!o.watch===!!watch)throw Error('another '+(watch?'watch':'trial')+' is still running: '+k);}
   if(!watch&&(typeof input!=='function'||typeof axis!=='function'))throw Error('Original engine input test methods unavailable');
   const t0=Date.now();
   const rec=Object.assign({kind,running:true,watch:!!watch,rows:[],inputs:[],reads:{},errors:[],stopReason:null,held:{}},extra||{});
   rec.at=()=>Date.now()-t0;
   const timers=[];
   rec.later=(when,fn)=>timers.push(setTimeout(()=>{if(!rec.running)return;try{fn();}catch(e){if(rec.errors.length<10)rec.errors.push(String(e).slice(0,120));}},when));
   rec.press=(action,event)=>{input(pc,action,event);rec.inputs.push([rec.at(),action,event]);if(event===0)rec.held[action]=true;else delete rec.held[action];};
   rec.tap=(action,at)=>{rec.later(at,()=>rec.press(action,0));rec.later(at+80,()=>rec.press(action,1));};
   rec.axis=(n,v)=>{axis(pc,n,v);rec.inputs.push([rec.at(),n,v]);if(v)rec.held['axis:'+n]=true;else delete rec.held['axis:'+n];};
   rec.stop=reason=>{
    if(!rec.running)return;rec.running=false;rec.stopReason=reason;rec.ended=rec.at();
    timers.forEach(clearTimeout);if(rec.interval)clearInterval(rec.interval);
    // Only what this trial pressed and still holds is let go.
    for(const h of Object.keys(rec.held)){try{if(h.indexOf('axis:')===0)axis(pc,h.slice(5),0);else input(pc,h,1);rec.inputs.push([rec.at(),h,'released']);}catch(e){}}
    rec.held={};
    try{if(rec.onStop)rec.onStop();}catch(e){if(rec.errors.length<10)rec.errors.push('on stop: '+String(e).slice(0,120));}
   };
   if(!watch){
    const p0=pawn(),start=p0?ctrlOf(p0):null,startCam=camRot();
    rec.later(450,()=>{
     const p1=pawn(),c=p1?ctrlOf(p1):null,m=camRot();
     const turned=(a,b)=>!!a&&!!b&&(Math.abs(a.Pitch-b.Pitch)>0.08||Math.abs(norm(a.Yaw-b.Yaw))>0.08);
     rec.stillnessBy=start&&c?'control rotation (pawn)':'camera rotation';
     if((start&&c?turned(start,c):turned(startCam,m))||keyHeld())rec.stop('player-active-before-start');
    });
   }
   rec.later(stopAt,()=>rec.stop('duration'));
   st.records[key]=rec;
   return rec;
  };
  const shown=rec=>{const r={};for(const k in rec)if(typeof rec[k]!=='function'&&k!=='held'&&k!=='refs')r[k]=rec[k];return r;};
  // ---- the words ----
  if(word==='wait-read'){
   out.late=false;
   out.maxAvatars=cell('max avatars',()=>gs.GetMaxAvatarsPerPlayer());
   out.modeMaxAvatars=cell('mode max avatars',()=>gm.MaxAvatarsPerPlayer);
   out.modeInitialAvatars=cell('mode initial avatars',()=>gm.InitialAvatarsPerPlayer);
   out.options=cell('options',()=>gm.OptionsString);
   out.rounds={modePerRole:cell('mode rounds per role',()=>gm.MaxRoundsPerRole),statePerRole:cell('state rounds per role',()=>gs.MaxRoundsPerRole),
    modePerMatch:cell('mode rounds per match',()=>gm.MaxRoundsPerMatch),statePerMatch:cell('state rounds per match',()=>gs.MaxRoundsPerMatch),
    overtime:cell('overtime rules',()=>gm.bEnableOvertimeRules)};
   out.avatarStates=cell('avatar states',()=>Array.from(ps.GetAvatarStates()).length);
   out.validAvatarStates=cell('valid avatar states',()=>Array.from(ps.getValidAvatarStates()).length);
   out.pawns=cell('pawns',()=>Array.from(ps.getAvatarPawns()).length);
   out.maxBots=cell('max bots',()=>gm.MaxBots);out.numBots=cell('num bots',()=>gm.NumBots);
   out.minPlayers=cell('min players',()=>gm.MinPlayers);out.players=cell('players',()=>Array.from(gs.PlayerArray).length);
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   return say(out);
  }
  if(word==='forms-wait'){
   out.late=false;
   if(r0.match!=='WaitingToStart')throw Error('only while the match waits to start');
   // Each new read form alone, in its own try (terms.md, "The new call forms").
   const f={
    'mode-score-goal':form('mode score goal',()=>{const g=gm.MatchScoreGoal;return {goal:g.TeamScoreGoal,minDelta:g.TeamScoreGoalMinDelta};}),
    'state-score-goal':form('state score goal',()=>{const g=gs.MatchScoreGoal;return {goal:g.TeamScoreGoal,minDelta:g.TeamScoreGoalMinDelta};}),
    'team-score-0':form('team score 0',()=>gs.GetTeamScore(0)),
    'team-score-1':form('team score 1',()=>gs.GetTeamScore(1)),
    'match-winner':form('match winner',()=>gm.GetMatchWinnerTeam()),
    'can-start-new-round':form('can start new round',()=>gm.canStartNewRound()),
    'round-result-reason':form('round result reason',()=>gs.GetRoundResultReason()),
    'money':form('money',()=>ps.GetMoney())};
   st.forms.wait=f;out.forms=f;
   out.formsOk=Object.keys(f).filter(k=>f[k].ok);out.formsRefused=Object.keys(f).filter(k=>!f[k].ok);
   return say(out);
  }
  if(word==='goal-99'){
   out.late=false;
   if(st.goal)throw Error('the score-goal stand-in was written already in this world');
   if(r0.match!=='WaitingToStart'||r0.state!==0||r0.round!==0)throw Error('only while the match waits to start, round 0');
   st.goal={at:now(),objects:{}};
   // On the mode first (GetMatchWinnerTeam reads the mode's copy, bundle 50194), then on the state. For each: the field
   // form of bundle 49375 alone, read back; only if it does not hold, the whole-struct form of bundle 49823, read back.
   for(const [label,o] of [['mode',gm],['state',gs]]){
    const r={before:goalOf(o)};
    r.field=form(label+' field write',()=>{o.MatchScoreGoal.TeamScoreGoal=GOAL;return o.MatchScoreGoal.TeamScoreGoal;});
    r.held=r.field.ok&&r.field.value===GOAL;
    if(!r.held){
     r.struct=form(label+' struct write',()=>{const g=o.MatchScoreGoal;g.TeamScoreGoal=GOAL;o.MatchScoreGoal=g;return o.MatchScoreGoal.TeamScoreGoal;});
     r.held=r.struct.ok&&r.struct.value===GOAL;
    }
    r.after=goalOf(o);r.minDeltaAfter=cell('min delta',()=>o.MatchScoreGoal.TeamScoreGoalMinDelta);
    st.goal.objects[label]=r;
    st.changes.push([now(),'goal-99: the '+label+'\'s MatchScoreGoal.TeamScoreGoal '+r.before+' -> '+r.after+' (in memory; not undone, the runner closes the test game)']);
   }
   out.goal=st.goal;out.changed='TeamScoreGoal written on the game mode and the game state (in memory)';
   out.held=st.goal.objects.mode.held&&st.goal.objects.state.held;
   return say(out);
  }
  if(word==='round3'){out.done=r0.match==='InProgress'&&r0.round===0&&(r0.state===3||r0.state===4);out.missed3=out.done&&r0.state===4;return say(out);}
  if(word==='round4'){out.done=r0.match==='InProgress'&&r0.round===0&&r0.state===4;return say(out);}
  if(word==='round5'){setLate();out.done=out.late||(r0.round===0&&r0.state===5)||(typeof r0.round==='number'&&r0.round>=1);out.scores=scores();return say(out);}
  if(word==='round1'){setLate();out.done=out.late||(r0.round===1&&(r0.state===3||r0.state===4));return say(out);}
  if(word.indexOf('result-')===0){
   const key=word.slice(7),rec=st.records[key];
   out.found=!!rec;setLate();
   // No record (the trial did not start): nothing to wait for.
   out.done=rec?!rec.running:true;
   if(rec){
    out.record=shown(rec);
    if(out.done&&key.indexOf('cure-')===0&&rec.judge&&rec.judge.holds===true)out['skip-to']='cure-end';
    if(out.done&&(key==='plant'||key==='plant-fire')&&rec.planted)out['skip-to']='plant-end';
    if(out.done&&key==='bomb-walk'&&!rec.carried){out['skip-to']='bomb-end';out.skipWhy='the owner\'s body does not carry the bomb';}
    if(out.done&&key==='bots-watch'&&rec.anyRunning!==true){out['skip-to']='restop-end';out.skipWhy='no bot\'s brain read running in the watch';}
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
   out.scores=scores();out.money=cell('money',()=>ps.GetMoney());
   out.goal={mode:goalOf(gm),state:goalOf(gs)};
   out.rounds={modePerRole:cell('mode rounds per role',()=>gm.MaxRoundsPerRole),statePerRole:cell('state rounds per role',()=>gs.MaxRoundsPerRole),
    modePerMatch:cell('mode rounds per match',()=>gm.MaxRoundsPerMatch),statePerMatch:cell('state rounds per match',()=>gs.MaxRoundsPerMatch)};
   out.players=Array.from(gs.PlayerArray).slice(0,8).map(p=>{
    const aic=ctl.find(c=>{try{return c.PlayerState===p;}catch(e){return false;}})||null;
    const row={name:name(p),team:cell('team',()=>p.GetTeamNum()),bot:cell('bot',()=>!!p.bIsABot),owner:p===ps,
     avatarStates:cell('avatar states',()=>Array.from(p.GetAvatarStates()).length),aliveStates:cell('alive states',()=>p.NumAvatarStatesAlive()),
     carrying:cell('carrying',()=>Array.from(p.GetAvatarStates()).map((a,i)=>a&&a.IsCarryingBomb()?i:-1).filter(i=>i>=0).join(',')),pawns:[]};
    try{for(const b of Array.from(p.getAvatarPawns()).slice(0,4))row.pawns.push(Object.assign({name:name(b),place:placeOf(b)},health(b)));}catch(e){out.errors.push('pawns: '+String(e).slice(0,80));}
    if(aic)row.ai={controller:name(aic),running:cell('running',()=>aic.BrainComponent?aic.BrainComponent.IsRunning():null),
     tree:cell('tree',()=>name(aic['^AAWNCYpcJuNgLNNY17VbwPmZN']))};
    return row;
   });
   out.bombs=bombs().map(b=>({name:name(b),place:placeOf(b),pawnOwner:cell('bomb owner',()=>name(b.GetPawnOwner()))}));
   out.carrier=(out.players.find(r=>r.carrying&&r.carrying!=='error')||{}).name||'none';
   out.sites=sites().map(s=>({name:name(s),id:cell('site id',()=>s.BombsiteID),state:cell('site state',()=>s.BombsiteState),
    plantSeconds:cell('plant seconds',()=>s.GetBombPlantSeconds()),place:placeOf(s)}));
   return say(out);
  }
  if(word==='rounds-check'){
   // O: read back once, in round 0 before the combat; the decision is kept for the whole world.
   if(st.roundsHonoured!==null)throw Error('rounds-check was made already in this world');
   if(r0.match!=='InProgress'||r0.round!==0||(r0.state!==3&&r0.state!==4))throw Error('only in round 0, state 3 (or 4, then not honoured)');
   const v={modePerRole:cell('mode rounds per role',()=>gm.MaxRoundsPerRole),statePerRole:cell('state rounds per role',()=>gs.MaxRoundsPerRole),
    modePerMatch:cell('mode rounds per match',()=>gm.MaxRoundsPerMatch),statePerMatch:cell('state rounds per match',()=>gs.MaxRoundsPerMatch),
    modeGoal:goalOf(gm),stateGoal:goalOf(gs),scores:scores(),winner:winner(),canStartNewRound:cell('can start new round',()=>gm.canStartNewRound())};
   const why=[];
   if(v.modePerRole!==ROUNDS||v.statePerRole!==ROUNDS)why.push('MaxRoundsPerRole reads '+v.modePerRole+'/'+v.statePerRole);
   if(v.modePerMatch!==ROUNDS||v.statePerMatch!==ROUNDS)why.push('MaxRoundsPerMatch reads '+v.modePerMatch+'/'+v.statePerMatch);
   if(v.modeGoal!==GOAL||v.stateGoal!==GOAL)why.push('TeamScoreGoal reads '+v.modeGoal+'/'+v.stateGoal);
   if(v.scores.t0!==0||v.scores.t1!==0)why.push('the scores do not read 0 and 0 (the score guard needs them): '+v.scores.t0+'/'+v.scores.t1);
   if(v.winner!==-1)why.push('the match winner does not read -1: '+v.winner);
   if(r0.state!==3)why.push('read after the combat began (round state '+r0.state+'), not before it');
   st.roundsHonoured=why.length===0;st.roundsWhy=why;
   out.values=v;out.honoured=st.roundsHonoured;out.why=why;
   out.meaning=st.roundsHonoured?'round 0 may end by the fuse; part R runs':'round 0 must not end: part R is skipped by its rule and the late rule stops the list before a round can end';
   return say(out);
  }
  if(word.indexOf('bodies-')===0){
   const p=pawn();
   out.controller=roleRow();
   out.bodies=bodies().map((b,i)=>({index:i,name:name(b),role:cell('role',()=>b.Role),authority:cell('authority',()=>b.HasAuthority()),
    place:placeOf(b),held:b===p,alive:cell('alive',()=>b.IsAlive())}));
   out.heldIndex=bodies().indexOf(p);
   if(st.round0Bodies===null&&r0.round===0){st.round0Bodies=bodies().map(name);try{const l=p.K2_GetActorLocation();st.startPlace=[l.X,l.Y,l.Z];}catch(e){}}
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
  if(word==='forms-pawn'){
   const p=pawn();if(!p)throw Error('no pawn');
   // Each new pawn or camera read form alone, in its own try (terms.md, "The new call forms").
   const f={
    'pawn-control-rotation':form('pawn control rotation',()=>{const r=p.GetControlRotation();return [r1(r.Pitch),r1(r.Yaw),r1(r.Roll)];}),
    'pawn-eyes':form('pawn eyes',()=>{const e=p.GetActorEyesViewPoint();return {place:vec(e.OutLocation),rotation:[r1(e.OutRotation.Pitch),r1(e.OutRotation.Yaw)]};}),
    'camera-view-target-pov':form('camera pov',()=>{const v=cam().ViewTarget.POV;return {place:vec(v.Location),rotation:[r1(v.Rotation.Pitch),r1(v.Rotation.Yaw)],fov:r1(v.FOV)};}),
    'camera-actor':form('camera actor',()=>{const l=cam().K2_GetActorLocation(),r=cam().K2_GetActorRotation();return {place:vec(l),rotation:[r1(r.Pitch),r1(r.Yaw)]};}),
    'money':form('money',()=>ps.GetMoney()),
    'team-score-0':form('team score 0',()=>gs.GetTeamScore(0))};
   st.forms.pawn=f;out.forms=f;
   out.formsOk=Object.keys(f).filter(k=>f[k].ok);out.formsRefused=Object.keys(f).filter(k=>!f[k].ok);
   out.viewFrom=f['pawn-control-rotation'].ok?'the pawn\'s control rotation':'the camera actor only (the pawn form was refused)';
   return say(out);
  }
  if(word.indexOf('view-')===0){
   const p=pawn();if(!p)throw Error('no pawn');
   out.view=viewRead();
   out.fov=cell('fov',()=>r1(cam().GetFOVAngle()));
   out.viewTargetIsPawn=cell('view target',()=>cam().ViewTarget.Target===p);
   out.firstPerson=cell('first person',()=>p.IsFirstPerson());
   const w=weaponOf(p);
   out.weapon=w?{name:name(w),role:cell('weapon role',()=>w.Role),owner:cell('weapon owner',()=>name(w.GetOwner())),clip:cell('clip',()=>w.GetCurrentAmmoInClip()),
    itemVisible:cell('item visible',()=>w.GetItemMesh().IsVisible())}:null;
   if(st.cureRef)out.fromCureReference=dist(out.view.item,st.cureRef.item);
   return say(out);
  }
  if(word.indexOf('turn-')===0){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const rec=startRecord(word,'turn',3300);
   const yawNow=()=>{const c=ctrlOf(p);if(c)return c.Yaw;const m=camRot();return m?m.Yaw:null;};
   const start0=ctrlOf(p)||camRot()||{Pitch:0,Yaw:0};rec.startYaw=r1(norm(start0.Yaw));rec.yawFrom=ctrlOf(p)?'pawn control rotation':'camera actor';
   const place=()=>{const v=p.K2_GetActorLocation();return [v.X,v.Y];};
   rec.interval=setInterval(()=>{try{if(rec.rows.length<80){const v=viewRead();rec.rows.push([rec.at(),v.control,v.camera,v.actorYaw].concat(place().map(r1)));}}catch(e){}},50);
   rec.later(700,()=>{rec.reads.before=viewRead();rec.yawBefore=yawNow();rec.axis('Turn',0.5);});
   rec.later(1000,()=>rec.axis('Turn',0));
   rec.later(1300,()=>{
    rec.reads.turned=viewRead();const y=yawNow();
    const d=typeof y==='number'&&typeof rec.yawBefore==='number'?Math.abs(norm(y-rec.yawBefore)):null;
    rec.turnedBy=d===null?null:r1(d);
    if(d!==null&&d<1){write(y+10,start0.Pitch);rec.fallback='control rotation written 10 degrees on';aid(rec,'SetControlRotation: the view turned 10 degrees (the test input did not turn it)');}
   });
   rec.later(1700,()=>{rec.reads.settled=viewRead();rec.from=place();});
   rec.later(1800,()=>rec.axis('MoveForward',1));
   rec.later(2800,()=>rec.axis('MoveForward',0));
   rec.later(3000,()=>{
    rec.to=place();rec.reads.walked=viewRead();
    const dx=rec.to[0]-rec.from[0],dy=rec.to[1]-rec.from[1];rec.walked=r1(Math.hypot(dx,dy));
    rec.heading=rec.walked>1?r1(Math.atan2(dy,dx)*180/Math.PI):null;
    const s=rec.reads.settled||{};const sc=Array.isArray(s.camera)?s.camera[1]:null;
    rec.headingMinusCamera=rec.heading!==null&&typeof sc==='number'?r1(norm(rec.heading-sc)):null;
    rec.judge={cameraMinusControl:s.cameraMinusControl,headingMinusCamera:rec.headingMinusCamera,walked:rec.walked,
     holds:typeof s.cameraMinusControl==='number'&&Math.abs(s.cameraMinusControl)<=2&&rec.headingMinusCamera!==null&&Math.abs(rec.headingMinusCamera)<=10&&rec.walked>=50};
    if(st.cureRef)rec.fromCureReference=dist(rec.reads.walked.item,st.cureRef.item);
   });
   rec.later(3100,()=>{write(start0.Yaw,start0.Pitch);rec.putBack=viewRead();aid(rec,'SetControlRotation: the view put back to where the turn began');});
   rec.onStop=()=>{rec.from=rec.from?rec.from.map(r1):rec.from;rec.to=rec.to?rec.to.map(r1):rec.to;};
   out.started=true;return say(out);
  }
  if(word==='cure-250'||word==='cure-1000'||word==='cure-1000-equip'){
   // C (terms.md, "The cure and what holds means"): CHANGES ROLES while it stands, puts the recorded roles back.
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const equip=word==='cure-1000-equip',standMs=word==='cure-250'?250:1000;
   const list=[pc].concat(bodies());
   const pistol=weaponOf(p);
   const rec=startRecord(word,'cure',700+(equip?4000:standMs)+10600,{standMs,equip,holdCm:HOLD_CM,diffCm:DIFF_CM,checks:{},roleWrites:[]});
   let back=false,r2=false,beforeRoles=null,start0=null;
   const putBack=why=>{
    if(back||!r2)return;back=true;
    list.forEach((o,i)=>{try{o.Role=beforeRoles[i];}catch(e){}});
    rec.backAt=rec.at();rec.backWhy=why;rec.restored=list.every((o,i)=>{try{return o.Role===beforeRoles[i];}catch(e){return false;}});
    rec.roleWrites.push([rec.at(),'the recorded roles back: '+beforeRoles.join(',')]);
    st.changes.push([now(),word+': the recorded roles back on the controller and '+(list.length-1)+' bodies ('+why+')']);
    // Delays below are counted from this moment (the roles back).
    rec.later(300,()=>{rec.checks.a=viewRead();picture(rec,word+'-back');});
    rec.later(400,()=>{rec.yawBeforeTurn=(ctrlOf(p)||camRot()||{}).Yaw;rec.axis('Turn',0.5);});
    rec.later(700,()=>rec.axis('Turn',0));
    rec.later(800,()=>{
     const y=(ctrlOf(p)||camRot()||{}).Yaw;
     const d=typeof y==='number'&&typeof rec.yawBeforeTurn==='number'?Math.abs(norm(y-rec.yawBeforeTurn)):null;rec.turnedBy=d===null?null:r1(d);
     if(d!==null&&d<1){write(y+10,start0?start0.Pitch:0);rec.fallback='control rotation written 10 degrees on';aid(rec,'SetControlRotation: the view turned 10 degrees (the test input did not turn it)');}
    });
    rec.later(1100,()=>{rec.checks.b=viewRead();});
    rec.later(1200,()=>{rec.from=vec(p.K2_GetActorLocation());rec.axis('MoveForward',1);});
    rec.later(2200,()=>rec.axis('MoveForward',0));
    rec.later(2700,()=>{rec.checks.c=viewRead();rec.walked=r1(Math.hypot(p.K2_GetActorLocation().X-rec.from[0],p.K2_GetActorLocation().Y-rec.from[1]));});
    rec.later(10000,()=>{rec.checks.d=viewRead();picture(rec,word+'-held');judge();
     if(start0){write(start0.Yaw,start0.Pitch);aid(rec,'SetControlRotation: the view put back to where the cure began');}
     rec.stop('ten seconds after the roles were put back');});
   };
   const judge=()=>{
    const ref=rec.reference&&rec.reference.item,bf=rec.before&&rec.before.item;
    const j={reference:ref||null,before:bf||null,referenceFromBefore:dist(ref,bf),checks:{}};
    for(const k of ['a','b','c','d']){const c=rec.checks[k];j.checks[k]=c?{fromReference:dist(c.item,ref),roles3:roles3(c.roles)}:null;}
    j.decided=typeof j.referenceFromBefore==='number'&&j.referenceFromBefore>DIFF_CM;
    j.within=['a','b','c','d'].every(k=>j.checks[k]&&typeof j.checks[k].fromReference==='number'&&j.checks[k].fromReference<=HOLD_CM);
    j.rolesBack=!!(j.checks.a&&j.checks.a.roles3&&j.checks.d&&j.checks.d.roles3);
    j.holds=j.decided&&j.within&&j.rolesBack&&rec.restored===true;
    j.verdict=!ref?'no reference (no pistol in hand while Role 2 stood)':!j.decided?'not decided: Role 2 did not move the item more than '+DIFF_CM+' cm':
     j.holds?'holds':'does not hold';
    rec.judge=j;
    if(j.holds&&!st.cureRef)st.cureRef={word,item:ref};
    if(!st.lastRef&&ref)st.lastRef={word,item:ref};
   };
   rec.later(700,()=>{
    start0=ctrlOf(p)||camRot();
    rec.before=viewRead();beforeRoles=list.map(o=>o.Role);rec.beforeRoles=beforeRoles.slice();
    list.forEach(o=>{o.Role=2;});r2=true;rec.r2At=rec.at();
    rec.roleWrites.push([rec.at(),'Role 2 on the controller and '+(list.length-1)+' bodies']);
    st.changes.push([now(),word+': Role 2 on the controller and '+(list.length-1)+' bodies, standing']);
    if(!equip){
     // Delays counted from the Role 2 write.
     rec.later(standMs-50,()=>{rec.reference=viewRead();picture(rec,word+'-during');});
     rec.later(standMs,()=>putBack('after '+standMs+' ms'));
    }else{
     rec.tap('MeleeWeapon',20);
     let phase='melee';
     rec.interval=setInterval(()=>{try{
      if(!rec.running||back)return;
      const it=p.GetPrimaryEquippedItem();
      if(rec.rows.length<90)rec.rows.push([rec.at(),name(it).slice(0,40),cell('state',()=>it.GetCurrentState())]);
      if(phase==='melee'&&it&&it!==pistol){phase='pistol';rec.meleeItem=name(it);rec.tap('SecondaryWeapon',10);}
      else if(phase==='pistol'&&it===pistol&&cell('state',()=>it.GetCurrentState())===4){phase='done';rec.pistolBackAt=rec.at();
       // The reference is read only while Role 2 still stands (the 4,000 ms cap may have put the roles back already).
       rec.later(950,()=>{if(back)return;rec.reference=viewRead();picture(rec,word+'-during');});
       rec.later(1000,()=>putBack('1000 ms after the pistol was back in hand'));}
     }catch(e){}},50);
     rec.later(4000,()=>{if(!back){rec.equipPhase=phase;
      // Pistol back but its 1,000 ms not over at the cap: the reference is read now, while Role 2 still stands.
      if(phase==='done'&&!rec.reference){rec.reference=viewRead();picture(rec,word+'-during');}
      putBack(phase==='done'?'4000 ms cap: under 1000 ms after the pistol was back in hand':'4000 ms cap: the re-equip did not end');}});
    }
   });
   rec.onStop=()=>{if(r2&&!back)putBack('the trial stopped');if(!rec.judge)judge();rec.pistolInHand=p.GetPrimaryEquippedItem()===pistol;};
   out.started=true;out.standMs=standMs;out.equip=equip;return say(out);
  }
  if(word==='gate-bomb'){
   const p=pawn();
   out.roles=roleRow();
   out.pass=!!p&&p.Role===3&&p.HasAuthority()===true;
   if(!out.pass){out['skip-to']='bomb-end';out.skipWhy='the held body does not read Role 3 with HasAuthority(): the bomb parts are skipped';}
   return say(out);
  }
  if(word==='shoot-3'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const team=ownerTeam();
   const aic=aiControllers().find(c=>{try{const t=c.PlayerState.GetTeamNum();const q=c.K2_GetPawn();return t!==team&&!!q&&q.IsAlive();}catch(e){return false;}});
   if(!aic){out.started=false;out.why='no living enemy bot with a body';return say(out);}
   const tp=aic.K2_GetPawn(),w=weaponOf(p);
   const damage=()=>cell('damage done',()=>ps.GetTotalDamageDone());
   const rec=startRecord(word,'shoot',3300,{target:name(tp),chestCm:CHEST_CM,aimDeg:AIM_DEG,shots:[],
    before:Object.assign({ownerPlace:placeOf(p),enemyPlace:placeOf(tp),damageDone:damage(),clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null},health(tp))});
   const chest=()=>{const e=tp.K2_GetActorLocation();return {X:e.X,Y:e.Y,Z:e.Z+CHEST_CM};};
   rec.later(500,()=>{
    const e=tp.K2_GetActorLocation(),o=p.K2_GetActorLocation();
    const dx=o.X-e.X,dy=o.Y-e.Y,len=Math.hypot(dx,dy)||1;
    const dest=new FVector();dest.X=e.X+dx/len*400;dest.Y=e.Y+dy/len*400;dest.Z=e.Z+10;
    rec.teleported=p.K2_TeleportTo(dest,p.K2_GetActorRotation());rec.dest=vec(dest);
    aid(rec,'K2_TeleportTo: the held body moved 400 cm from the enemy '+name(tp).slice(0,40));
   });
   rec.later(1000,()=>{
    rec.placeAfterMove=placeOf(p);
    const look=LibMath.FindLookAtRotation(cam().K2_GetActorLocation(),chest());
    write(look.Yaw,look.Pitch);rec.aim=[r1(norm(look.Pitch)),r1(norm(look.Yaw))];
    aid(rec,'SetControlRotation: the view written to look at the enemy\'s chest');
   });
   rec.later(1350,()=>{
    // The aim read back (terms: the angle between the view and the direction from the camera to the chest).
    const c=ctrlOf(p),m=camRot(),cl=camLoc(),t=chest();
    const dir=r=>{const a=r.Pitch*Math.PI/180,b=r.Yaw*Math.PI/180;return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)];};
    const ang=r=>{if(!r||!cl)return null;const d=[t.X-cl.X,t.Y-cl.Y,t.Z-cl.Z],n=Math.hypot(d[0],d[1],d[2])||1,v=dir(r);
     return r1(Math.acos(Math.max(-1,Math.min(1,(v[0]*d[0]+v[1]*d[1]+v[2]*d[2])/n)))*180/Math.PI);};
    rec.aimRead={control:c?[r1(norm(c.Pitch)),r1(norm(c.Yaw))]:'error',camera:m?[r1(norm(m.Pitch)),r1(norm(m.Yaw))]:'error',
     angleControl:ang(c),angleCamera:ang(m),distance:cl?r1(Math.hypot(t.X-cl.X,t.Y-cl.Y)):null};
   });
   const shot=(n,at)=>{rec.tap('Fire',at);rec.later(at+350,()=>{rec.shots[n]=Object.assign({at:rec.at(),damageDone:damage(),clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null},health(tp));});};
   shot(0,1500);shot(1,1900);shot(2,2300);
   rec.onStop=()=>{
    rec.after=Object.assign({ownerPlace:placeOf(p),damageDone:damage(),clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null,enemyPlace:placeOf(tp)},health(tp));
    rec.hit=rec.after.damageDone!==rec.before.damageDone||rec.after.health!==rec.before.health||rec.after.armor!==rec.before.armor;
    const a=rec.aimRead||{};const angle=typeof a.angleControl==='number'?a.angleControl:a.angleCamera;
    rec.aimWithin=typeof angle==='number'&&angle<=AIM_DEG;rec.aimAngle=angle===undefined?null:angle;
    rec.reading=rec.hit?'a hit registered':(rec.aimWithin?'hits do not register on a map':'no hit, and the aim was not within '+AIM_DEG+' degree: nothing is concluded about hits');
   };
   out.started=true;out.target=name(tp);return say(out);
  }
  if(word==='bomb-walk'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const all=bombs();out.bombs=all.map(b=>({name:name(b),place:placeOf(b),pawnOwner:cell('owner',()=>name(b.GetPawnOwner()))}));
   if(carrying()===true){out.started=false;out.why='the owner carries the bomb already';const rec=startRecord(word,'bomb-walk',0,{carried:true,already:true});rec.stop('carried already');return say(out);}
   const b=all.find(x=>{try{return !x.GetPawnOwner();}catch(e){return false;}});
   if(!b){out.started=false;out['skip-to']='bomb-end';out.skipWhy=all.length?'every bomb has a pawn owner (a bot carries it)':'no bomb found';return say(out);}
   const read=label=>{rec.reads[label]={at:rec.at(),place:placeOf(p),onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround()),
    carrying:carrying(),bombOwner:cell('bomb owner',()=>name(b.GetPawnOwner())),bombPlace:placeOf(b)};};
   const rec=startRecord(word,'bomb-walk',5300,{bomb:name(b),carried:false,startPlace:placeOf(p)});
   const stopWalk=()=>{if(rec.held['axis:MoveForward']){rec.axis('MoveForward',0);rec.walkEnded=rec.at();}};
   rec.later(500,()=>{
    const l=b.K2_GetActorLocation(),s=st.startPlace||[l.X-300,l.Y,l.Z];
    let dx=s[0]-l.X,dy=s[1]-l.Y;const len=Math.hypot(dx,dy);if(len<1){dx=-1;dy=0;}else{dx/=len;dy/=len;}
    const d=new FVector();d.X=l.X+dx*300;d.Y=l.Y+dy*300;d.Z=l.Z+90;
    rec.teleported=p.K2_TeleportTo(d,p.K2_GetActorRotation());rec.dest=vec(d);
    aid(rec,'K2_TeleportTo: the held body placed 300 cm from the bomb');
   });
   rec.later(900,()=>{read('placed');const l=b.K2_GetActorLocation(),o=p.K2_GetActorLocation();
    write(Math.atan2(l.Y-o.Y,l.X-o.X)*180/Math.PI,0);aid(rec,'SetControlRotation: the view written to face the bomb');});
   rec.later(1200,()=>{rec.walkFrom=vec(p.K2_GetActorLocation());rec.axis('MoveForward',1);
    rec.interval=setInterval(()=>{try{if(rec.held['axis:MoveForward']&&carrying()===true){stopWalk();rec.carried=true;rec.how='by walking onto it';read('walked');rec.stop('carried by walking');}}catch(e){}},50);});
   rec.later(2700,()=>{stopWalk();read('walked');rec.walkTo=vec(p.K2_GetActorLocation());
    if(carrying()===true){rec.carried=true;rec.how='by walking onto it';rec.stop('carried by walking');}});
   rec.later(2900,()=>{const l=b.K2_GetActorLocation(),d=new FVector();d.X=l.X;d.Y=l.Y;d.Z=l.Z+90;rec.fallback=true;
    rec.teleportedOnto=p.K2_TeleportTo(d,p.K2_GetActorRotation());aid(rec,'K2_TeleportTo: the held body moved onto the bomb (the walk did not pick it up)');});
   rec.later(3150,()=>read('t025'));rec.later(3400,()=>read('t050'));
   rec.later(3900,()=>{read('t100');if(carrying()===true){rec.carried=true;rec.how='by standing on it after the placement';rec.stop('carried');}});
   rec.later(3950,()=>{rec.usedUse=true;rec.press('Use',0);});
   rec.later(4030,()=>rec.press('Use',1));
   rec.later(4450,()=>read('use050'));
   rec.later(4950,()=>{read('use100');if(carrying()===true){rec.carried=true;rec.how='after Use';}});
   rec.onStop=()=>{if(!rec.carried&&carrying()===true){rec.carried=true;rec.how=rec.usedUse?'after Use':(rec.fallback?'by standing on it after the placement':'by walking onto it');}
    if(rec.walkFrom&&!rec.walkTo)rec.walkTo=vec(p.K2_GetActorLocation());};
   out.started=true;return say(out);
  }
  if(word==='site-walk'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const p=pawn();if(!p)throw Error('no pawn');
   const list=sites();const site=list.find(s=>String(s).indexOf(spell('Bombsite|_A'))>=0)||list[0];
   if(!site){out.started=false;out.why='no bomb site found';return say(out);}
   const zoneNow=()=>{try{return p.GetCurrentObjectiveZone()||null;}catch(e){return null;}};
   const rec=startRecord(word,'site-walk',5200,{site:name(site),startPlace:placeOf(p),entered:false});
   const stopWalk=()=>{if(rec.held['axis:MoveForward']){rec.axis('MoveForward',0);rec.walkEnded=rec.at();}};
   rec.later(500,()=>{
    const l=site.K2_GetActorLocation();let ex=550,ey=490;
    try{const bd=LibSystem.GetActorBounds(site);if(bd&&bd.BoxExtent){ex=bd.BoxExtent.X;ey=bd.BoxExtent.Y;rec.extent=[r1(ex),r1(ey)];}}catch(e){rec.extent='error: '+String(e).slice(0,60);}
    const s=st.startPlace||[l.X-1000,l.Y,l.Z];let dx=s[0]-l.X,dy=s[1]-l.Y;const len=Math.hypot(dx,dy);if(len<1){dx=-1;dy=0;}else{dx/=len;dy/=len;}
    const edge=Math.min(Math.abs(dx)>1e-6?ex/Math.abs(dx):1e9,Math.abs(dy)>1e-6?ey/Math.abs(dy):1e9);
    const d=new FVector();d.X=l.X+dx*(edge+200);d.Y=l.Y+dy*(edge+200);d.Z=l.Z+100;
    rec.teleported=p.K2_TeleportTo(d,p.K2_GetActorRotation());rec.dest=vec(d);
    aid(rec,'K2_TeleportTo: the held body placed outside site '+name(site).slice(0,40));
   });
   rec.later(900,()=>{rec.reads.placed={place:placeOf(p),zone:name(zoneNow()),onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround())};
    const l=site.K2_GetActorLocation(),o=p.K2_GetActorLocation();write(Math.atan2(l.Y-o.Y,l.X-o.X)*180/Math.PI,0);aid(rec,'SetControlRotation: the view written to face the middle of the site');});
   rec.later(1200,()=>{rec.walkFrom=vec(p.K2_GetActorLocation());rec.axis('MoveForward',1);
    rec.interval=setInterval(()=>{try{if(!rec.held['axis:MoveForward'])return;const z=zoneNow();
     if(z&&rec.enteredAt===undefined){rec.enteredAt=rec.at();rec.entered=true;rec.later(600,()=>{stopWalk();rec.walkTo=vec(p.K2_GetActorLocation());});}}catch(e){}},50);});
   rec.later(4200,()=>{stopWalk();if(!rec.walkTo)rec.walkTo=vec(p.K2_GetActorLocation());});
   rec.later(4500,()=>{if(!zoneNow()){const l=site.K2_GetActorLocation(),d=new FVector();d.X=l.X;d.Y=l.Y;d.Z=l.Z+100;rec.fallback=true;
    rec.teleportedInto=p.K2_TeleportTo(d,p.K2_GetActorRotation());aid(rec,'K2_TeleportTo: the held body moved into site '+name(site).slice(0,40)+' (the walk did not enter it)');}});
   rec.onStop=()=>{
    const b=bombs().find(x=>{try{return x.GetPawnOwner()===p;}catch(e){return false;}})||null;
    rec.how=rec.entered?'by walking in':(rec.fallback?'placed inside after the walk did not enter':'not inside');
    rec.after={place:placeOf(p),onGround:cell('on ground',()=>p.SpectreMovement.IsMovingOnGround()),zone:cell('zone',()=>name(p.GetCurrentObjectiveZone())),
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
   rec.tap('AuxiliaryWeapon',700);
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
    if(s){rec.planted=true;rec.plantedAt=rec.at();if(st.plantSeenAt===null){st.plantSeenAt=now();try{st.plantedBomb=s.PlantedBomb||null;}catch(e){}}rec.site=name(s);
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
  if(word==='bots-watch'||word==='bots-travel'){
   if(out.late){out.started=false;out.why='late';return say(out);}
   const ms=word==='bots-watch'?10000:5000;
   const rec=startRecord(word,word,ms+100,{anyRunning:false,firstRunningAt:null},true);
   const sample=()=>{try{const rows=aiControllers().map(botRow);if(rec.rows.length<30)rec.rows.push([rec.at(),rows]);
    if(rows.some(x=>x.running===true)){rec.anyRunning=true;if(rec.firstRunningAt===null)rec.firstRunningAt=rec.at();}}catch(e){if(rec.errors.length<10)rec.errors.push('sample: '+String(e).slice(0,100));}};
   sample();
   rec.interval=setInterval(sample,500);
   rec.onStop=()=>{
    const first=rec.rows[0],last=rec.rows[rec.rows.length-1];
    rec.travel=first&&last?first[1].map(a=>{const b=last[1].find(x=>x.controller===a.controller);try{const p=JSON.parse(a.place),q=JSON.parse(b.place);return [a.controller,r1(Math.hypot(q[0]-p[0],q[1]-p[1]))];}catch(e){return [a.controller,null];}}):[];
    rec.plantSeenAgo=st.plantSeenAt===null?null:now()-st.plantSeenAt;
   };
   out.started=true;out.ms=ms;return say(out);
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
  if(word==='gate-rounds'){
   out.honoured=st.roundsHonoured;out.plantSeen=st.plantSeenAt!==null;out.roundsWhy=st.roundsWhy||null;
   const why=st.roundsHonoured!==true?'the many-round options or the score-goal stand-in did not read back as honoured ('+((st.roundsWhy||['rounds-check did not run']).join('; '))+')':
    st.plantSeenAt===null?'no plant was seen: the round would end by time, not by the fuse':(r0.round!==0?'not round 0':'');
   out.pass=!why;
   if(why){out['skip-to']='r-end';out.skipWhy=why;}
   return say(out);
  }
  if(word==='after5'){
   out.scores=scores();out.winner=winner();
   out.reason=cell('round result reason',()=>gs.GetRoundResultReason());
   out.canStartNewRound=cell('can start new round',()=>gm.canStartNewRound());
   out.exploded=st.plantedBomb?cell('exploded',()=>st.plantedBomb.HasBombExploded()):'no planted bomb kept';
   out.bodies=bodies().map((b,i)=>Object.assign({index:i,name:name(b),place:placeOf(b)},health(b)));
   out.held=bodies().indexOf(pawn());
   out.bots=aiControllers().map(botRow);
   out.goal={mode:goalOf(gm),state:goalOf(gs)};
   return say(out);
  }
  if(word.indexOf('r1-read-')===0){
   const p=pawn();
   out.roles=roleRow();out.rolesAll3=roles3(out.roles);
   out.bodies=bodies().map((b,i)=>Object.assign({index:i,name:name(b),role:cell('role',()=>b.Role),authority:cell('authority',()=>b.HasAuthority()),
    place:placeOf(b),fixedTickAuthority:cell('fixed tick authority',()=>b.HasFixedTickAuthority())},health(b)));
   out.count=out.bodies.length;out.held=bodies().indexOf(p);
   out.newBodies=st.round0Bodies?out.bodies.filter(b=>st.round0Bodies.indexOf(b.name)<0).length:null;
   out.firstPerson=p?cell('first person',()=>p.IsFirstPerson()):null;
   out.viewTargetIsPawn=cell('view target',()=>cam().ViewTarget.Target===p);
   out.localRangePawnIsHeld=cell('bridge pawn',()=>typeof LocalRangePawn==='undefined'?'not exposed':LocalRangePawn===p);
   out.view=viewRead();
   out.fromCureReference=st.cureRef?dist(out.view.item,st.cureRef.item):null;
   out.fromLastReference=st.lastRef?dist(out.view.item,st.lastRef.item):null;
   out.cureReference=st.cureRef||st.lastRef||null;
   out.bots=aiControllers().map(botRow);
   out.money=cell('money',()=>ps.GetMoney());out.scores=scores();
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   return say(out);
  }
  if(word==='end'){
   const mb=global.matchBots;
   out.bots=aiControllers().map(c=>({controller:name(c),team:cell('team',()=>c.PlayerState.GetTeamNum()),running:cell('running',()=>c.BrainComponent?c.BrainComponent.IsRunning():null),
    stoppedByMatchBots:!!(mb&&mb.world===GWorld&&mb.stopped.includes(c))}));
   out.botsLeft='stopped by match-bots.js and left stopped; the runner closes the test game';
   out.testAidsUsed=st.aids.slice(0,40);
   out.changes=st.changes.slice(0,30);
   out.roles=roleRow();
   out.held=bodies().indexOf(pawn());
   out.planted=!!plantedSite();
   out.plantSeen=st.plantSeenAt!==null;
   out.honoured=st.roundsHonoured;
   out.scores=scores();out.money=cell('money',()=>ps.GetMoney());out.goal={mode:goalOf(gm),state:goalOf(gs)};
   out.cureReference=st.cureRef;
   out.records=Object.keys(st.records).map(k=>[k,st.records[k].stopReason]);
   return say(out);
  }
  throw Error('unknown word');
 }catch(e){out.errors.push(String(e).slice(0,200));out.failed=true;return say(out);}
})();
