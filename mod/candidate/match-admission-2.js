// CANDIDATE STEP for a match map, sessions matchplay1 and matchside1 (tools/pending/match/play1/terms.md). A labelled
// stand-in. A copy of mod/candidate/match-admission.js (session matchmove1, MEASURED there: MinPlayers 6 -> 1 started the
// match with 5 bots) under a new name and its own global, so that it never meets the old file's record. The old file
// stays byte for byte. Its two changes, and nothing else:
//  1. the roster rule: the owner's player must hold as many avatar states as the game's own number,
//     gs.GetMaxAvatarsPerPlayer() (bundle 80596; 2 or 3), in place of exactly 2 (old line 46). With the travel options
//     ?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3 that number is 3 (MEASURED in the range: threebody1; on a map
//     not yet measured);
//  2. one added word form, admit-bots<N> (N one digit, 0 to 5): before the admission write it writes the game mode's
//     MaxBots = N and reads it back (the field the game's own tutorial mode writes, bundle 52504: this.MaxBots = 0).
//     FillBots runs only from startRound (bundle 50367, its body native), so the write lands before any bot exists
//     (INFERRED, studies a-check). If the read-back differs, the old value is written back and NOTHING is admitted.
//     Whether FillBots honours MaxBots is not known (native): the session reads the players that came.
// Kept as in the old file: the words 'read' and 'admit' (admit writes no MaxBots), every guard, the one write
// gm.MinPlayers = 1 that cannot be undone usefully (the match starts; the reply says requiresProcessExit; the session
// ends by the runner's close of the test game).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 const reply={step:'match-admission',version:2,word,changed:false,requiresProcessExit:false,errors:[]};
 const spell=s=>s.split('|').join('');
 const name=o=>o?String(o).slice(0,150):'none';
 const snapshot=(gm,gs,pc)=>({
  level:String(LibGameplay.GetCurrentLevelName(GWorld,true)),netMode:LibJavascript.GetNetMode(GWorld),
  mode:name(gm),state:name(gs),controller:name(pc),match:String(gm.GetMatchState()),
  round:gs.GetRoundState(),currentRound:gs.GetCurrentRound(),minField:gm.MinPlayers,minCall:gm.GetMinPlayers(),
  maxPlayers:gm.MaxPlayers,numPlayers:gm.NumPlayers,numBots:gm.NumBots,maxBots:gm.MaxBots,
  maxAvatars:gs.GetMaxAvatarsPerPlayer(),
  initialized:pc.IsPlayerClientFullyInitialized(),pawn:name(pc.K2_GetPawn()),
  fixedFrame:Number(LibFixedTick.GetCurrentFrame(GWorld)),
  players:Array.from(gs.PlayerArray).slice(0,8).map(p=>({name:name(p),team:p.GetTeamNum(),bot:!!p.bIsABot,
   avatars:Array.from(p.GetAvatarStates()).length,bodies:Array.from(p.getAvatarPawns()).map(name),alive:p.NumAvatarStatesAlive()}))
 });
 try{
  const botsWord=/^admit-bots([0-5])$/.exec(word);
  if(!['read','admit'].includes(word)&&!botsWord)throw Error('unknown word');
  const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld),pc=LibGameplay.GetPlayerController(GWorld,0);
  if(!gm||!gs||!pc)throw Error('match objects are not ready');
  const before=snapshot(gm,gs,pc);reply.before=before;
  let st=global.localMatchAdmission2;
  if(st&&(st.version!==2||st.world!==GWorld||st.gm!==gm||st.gs!==gs||st.pc!==pc))throw Error('admission identity changed; close process');
  if(st){reply.consumed=st.consumed;reply.changed=st.changed;reply.requiresProcessExit=st.consumed;}
  if(word==='read')return JSON.stringify(reply);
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
  const expected=before.maxAvatars;
  if((expected!==2&&expected!==3)||pc.K2_GetPawn()||before.players[0].bodies.length!==0||before.players[0].alive!==0||before.players[0].avatars!==expected)
   throw Error('unspawned original roster of the game\'s own avatar number required');
  if(botsWord){
   const want=Number(botsWord[1]),old=gm.MaxBots;
   reply.maxBotsBefore=old;reply.maxBotsAsked=want;
   gm.MaxBots=want;
   reply.maxBotsRead=gm.MaxBots;
   if(gm.MaxBots!==want){gm.MaxBots=old;reply.maxBotsPutBack=gm.MaxBots;throw Error('MaxBots read back '+reply.maxBotsRead+', not '+want+'; written back; nothing admitted');}
   reply.maxBotsWritten=true;
  }
  st={version:2,world:GWorld,gm,gs,pc,consumed:true,changed:false,at:Date.now()};
  global.localMatchAdmission2=st;reply.consumed=true;reply.requiresProcessExit=true;
  gm.MinPlayers=1;
  if(gm.MinPlayers!==1||gm.GetMinPlayers()!==1)throw Error('admission readback did not accept one player; close process');
  st.changed=true;reply.changed=true;reply.admitted=true;reply.after=snapshot(gm,gs,pc);
 }catch(e){reply.errors.push(String(e).slice(0,200));}
 return JSON.stringify(reply);
})();
