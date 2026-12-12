// CANDIDATE STEP for a match map, sessions matchplay1 and matchside1 (tools/pending/match/play1/terms.md). A labelled
// stand-in for "static enemies" (the owner's words, 2026-12-11: "The enemies can be static for now"). Not part of any
// setup. It uses only the game's own calls on the bots' controllers:
//   USpectreFunctionLibrary.GetAllControllers(world) and ASpectreAIController.Cast   bundle 51138-51140 (how the game
//                       finds its bots at the start of the preparation state)
//   aic.StopLogic(reason)        bundle 50510: the game stops every bot's logic itself at the round start ("GameState")
//   aic.StopMovement()           the engine's AController.StopMovement (in logs/native-objects.tsv, line 7608; also called
//                                by mod/probe/body-control.js in the range, session bodyctl1)
//   gm.StartBotAI(aic)           bundle 51142: the game restarts every bot's logic at each preparation state
// The game itself calls StartBotAI at the start of every preparation state (51136-51146) and SetIgnoreMoveInput(false)
// at the combat start (50607-50612): a stop does not outlive the next state change by itself (studies a-check). So a
// session sends 'stop' after StartBotAI (in round state 3) and again just after round state 4 begins.
// Words (global.scriptStageWord):
//   read[-<label>]   every AI controller: its player state's team and bot flag, its pawn and the pawn's place and speed,
//                    its brain (BrainComponent) and whether it runs, its move status, whether move input is ignored.
//                    Reads only.
//   stop[-<label>]   CHANGES THE GAME: StopLogic('match-bots') and StopMovement() on EVERY AI controller (enemies and team
//                    mates alike), with the brain's IsRunning() before and after. Only in a match in progress, round
//                    state 3 or 4. It remembers what it stopped (global.matchBots) and does NOT undo it: the session
//                    leaves the bots stopped and the runner closes the test game.
//   undo             CHANGES THE GAME: gm.StartBotAI(aic) on every controller this file stopped, read back. No session
//                    plans it (the offline test runs it).
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 const out={step:'match-bots',version:1,word,changed:false,errors:[]};
 const spell=s=>s.split('|').join('');
 const r1=v=>Math.round(v*10)/10;
 const name=o=>o?String(o).slice(0,90):'none';
 const cell=(label,f)=>{try{const v=f();return typeof v==='boolean'||typeof v==='number'?v:(v==null?null:String(v).slice(0,90));}catch(e){out.errors.push(label+': '+String(e).slice(0,100));return 'error';}};
 try{
  const kind=/^(read|stop)(-[a-z0-9-]+)?$/.exec(word);
  if(!kind&&word!=='undo')throw Error('unknown word');
  const level=String(LibGameplay.GetCurrentLevelName(GWorld,true));
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(level)||global.Merged)throw Error('standalone production match map required');
  const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld);
  if(!gm||!gs)throw Error('match objects are not ready');
  if(!name(gm.GetClass()).includes(spell('BP_Defusal|Game|Mode_C')))throw Error('the original Defusal mode is required');
  out.level=level;
  out.round={match:cell('match state',()=>String(gm.GetMatchState())),state:cell('round state',()=>gs.GetRoundState()),
   round:cell('round',()=>gs.GetCurrentRound()),remaining:cell('remaining',()=>r1(gs.GetRemainingTime())),at:Date.now()};
  const controllers=()=>Array.from(USpectreFunctionLibrary.GetAllControllers(GWorld)).map(c=>ASpectreAIController.Cast(c)).filter(c=>!!c).slice(0,12);
  const brainRuns=aic=>cell('brain running',()=>{const b=aic.BrainComponent;return b?b.IsRunning():null;});
  const row=aic=>{
   const p=(()=>{try{return aic.K2_GetPawn();}catch(e){return null;}})();
   return {controller:name(aic),team:cell('team',()=>aic.PlayerState.GetTeamNum()),bot:cell('bot',()=>!!aic.PlayerState.bIsABot),
    pawn:name(p),place:p?cell('place',()=>JSON.stringify([r1(p.K2_GetActorLocation().X),r1(p.K2_GetActorLocation().Y),r1(p.K2_GetActorLocation().Z)])):null,
    speed:p?cell('speed',()=>r1(Math.hypot(p.GetVelocity().X,p.GetVelocity().Y))):null,
    brain:cell('brain',()=>name(aic.BrainComponent)),running:brainRuns(aic),
    moveStatus:cell('move status',()=>aic.GetMoveStatus()),moveIgnored:cell('move ignored',()=>aic.IsMoveInputIgnored())};
  };
  let st=global.matchBots;
  if(st&&st.world!==GWorld)st=null;
  if(!st)st=global.matchBots={version:1,world:GWorld,stopped:[],stops:0,undone:0};
  if(kind&&kind[1]==='read'){out.bots=controllers().map(row);out.stoppedByThisFile=st.stopped.length;return JSON.stringify(out);}
  if(word==='undo'){
   if(!st.stopped.length)throw Error('nothing stopped by this file to undo');
   out.undone=[];
   for(const aic of st.stopped){
    const r={controller:name(aic),before:brainRuns(aic)};
    try{gm.StartBotAI(aic);r.called=true;}catch(e){r.called=false;out.errors.push('StartBotAI: '+String(e).slice(0,100));}
    r.after=brainRuns(aic);out.undone.push(r);
   }
   st.stopped=[];st.undone++;out.changed=true;out.bots=controllers().map(row);
   return JSON.stringify(out);
  }
  // stop
  if(out.round.match!=='InProgress'||(out.round.state!==3&&out.round.state!==4))throw Error('a match in progress in round state 3 or 4 is required');
  out.stopped=[];
  for(const aic of controllers()){
   const r={controller:name(aic),team:cell('team',()=>aic.PlayerState.GetTeamNum()),before:brainRuns(aic)};
   try{aic.StopLogic('match-bots');r.stopLogic=true;}catch(e){r.stopLogic=false;out.errors.push('StopLogic: '+String(e).slice(0,100));}
   try{aic.StopMovement();r.stopMovement=true;}catch(e){r.stopMovement=false;out.errors.push('StopMovement: '+String(e).slice(0,100));}
   r.after=brainRuns(aic);
   if(r.stopLogic||r.stopMovement){out.changed=true;if(!st.stopped.includes(aic))st.stopped.push(aic);}
   out.stopped.push(r);
  }
  st.stops++;out.stops=st.stops;out.count=out.stopped.length;
  out.leftAsIs='the bots stay stopped; nothing here starts them again (the word undo would, by the game\'s StartBotAI)';
 }catch(e){out.errors.push(String(e).slice(0,200));out.failed=true;}
 return JSON.stringify(out);
})();
