// CANDIDATE STEP for a match map, session matchmove1 (tools/pending/match/move1/terms.md). A labelled stand-in.
// The original admission came from the dedicated server (six humans). Here one write admits the one local human:
// the Defusal game mode's MinPlayers 6 -> 1. After it the game's own ReadyToStartMatch poll, sponsor selection,
// FillBots (5 bots), spawning and round machine start the match (measured in the other agent's runs
// codexmatch1203k on v68 and combat1205roster on v68: InProgress, 5 bots, round states 1, 3, 4).
// Copied from the other agent's mod/candidate/match-start-gate.js (branch codex/control-foundation, commit 51373f9,
// its line 45 is the write; its tools/run-match-candidate-session.ps1 line 62 sent it with the word 'start'), with
// the same guards. Changed: the words ('read', 'admit'), the reply's label, the global's name.
// The write cannot be undone in any useful way (the match starts); the reply says requiresProcessExit, and the
// session ends by the runner's close of the test game.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 const reply={step:'match-admission',version:1,word,changed:false,requiresProcessExit:false,errors:[]};
 const spell=s=>s.split('|').join('');
 const name=o=>o?String(o).slice(0,150):'none';
 const snapshot=(gm,gs,pc)=>({
  level:String(LibGameplay.GetCurrentLevelName(GWorld,true)),netMode:LibJavascript.GetNetMode(GWorld),
  mode:name(gm),state:name(gs),controller:name(pc),match:String(gm.GetMatchState()),
  round:gs.GetRoundState(),currentRound:gs.GetCurrentRound(),minField:gm.MinPlayers,minCall:gm.GetMinPlayers(),
  maxPlayers:gm.MaxPlayers,numPlayers:gm.NumPlayers,numBots:gm.NumBots,
  initialized:pc.IsPlayerClientFullyInitialized(),pawn:name(pc.K2_GetPawn()),
  fixedFrame:Number(LibFixedTick.GetCurrentFrame(GWorld)),
  players:Array.from(gs.PlayerArray).slice(0,8).map(p=>({name:name(p),team:p.GetTeamNum(),bot:!!p.bIsABot,
   avatars:Array.from(p.GetAvatarStates()).length,bodies:Array.from(p.getAvatarPawns()).map(name),alive:p.NumAvatarStatesAlive()}))
 });
 try{
  if(!['read','admit'].includes(word))throw Error('unknown word');
  const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld),pc=LibGameplay.GetPlayerController(GWorld,0);
  if(!gm||!gs||!pc)throw Error('match objects are not ready');
  const before=snapshot(gm,gs,pc);reply.before=before;
  let st=global.localMatchAdmission;
  if(st&&(st.version!==1||st.world!==GWorld||st.gm!==gm||st.gs!==gs||st.pc!==pc))throw Error('admission identity changed; close process');
  if(st){reply.consumed=st.consumed;reply.changed=st.changed;reply.requiresProcessExit=st.consumed;}
  if(word!=='admit')return JSON.stringify(reply);
  if(st&&st.consumed)throw Error('the admission was already attempted; close process');
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  if(before.netMode!==0||!maps.includes(before.level))throw Error('standalone production match required');
  if(!name(gm.GetClass()).includes(spell('BP_Defusal|Game|Mode_C'))||!name(gs.GetClass()).includes(spell('BP_Defusal|Game|State_C'))||
   !name(pc.GetClass()).includes(spell('BP_Spectre|Player|Controller_C')))throw Error('original Defusal classes required');
  if(global.Merged)throw Error('prototype squad is active');
  if(before.match!=='WaitingToStart'||before.round!==0||before.currentRound!==0)throw Error('fresh waiting match required');
  if(before.numPlayers!==1||before.numBots!==0||before.maxPlayers!==6||before.minField!==6||before.minCall!==6)throw Error('original one-human six-player gate required');
  const players=Array.from(gs.PlayerArray);
  if(players.length!==1||players[0]!==pc.PlayerState||players[0].bIsABot||before.initialized!==true)throw Error('one initialized local human required');
  if(pc.K2_GetPawn()||before.players[0].bodies.length!==0||before.players[0].alive!==0||before.players[0].avatars!==2)throw Error('unspawned original two-avatar roster required');
  st={version:1,world:GWorld,gm,gs,pc,consumed:true,changed:false,at:Date.now()};
  global.localMatchAdmission=st;reply.consumed=true;reply.requiresProcessExit=true;
  gm.MinPlayers=1;
  if(gm.MinPlayers!==1||gm.GetMinPlayers()!==1)throw Error('admission readback did not accept one player; close process');
  st.changed=true;reply.changed=true;reply.admitted=true;reply.after=snapshot(gm,gs,pc);
 }catch(e){reply.errors.push(String(e).slice(0,200));}
 return JSON.stringify(reply);
})();
