// CANDIDATE STEP for a match map, session matchside1 (tools/pending/match/play1/terms.md). The owner's words
// (2026-12-11): "I need to be able to easily switch sides of the map". A first measured step towards it, not a start.
// It uses one routine of the game's own: the Defusal game state's cycleTeamRoles() (shipping bundle 46605-46621): under
// GetLocalRole() === 3 it swaps TeamRoles[0] and [1], calls setPlayerStartTeams(attacker, defender) (46642-46656: every
// team start with StartingSpawnTeam 0 gets the attacker team's index as its SpawnTeam, StartingSpawnTeam 1 the defender
// team's), the base routine (47335-47337: broadcasts OnTeamsSwitchedRoles) and empties the item cache. The game calls it
// itself between rounds (updateTeamRoles, 47293-47308). Calling it before the match starts is the stand-in here
// (studies d-check: "defend" = the same travel plus one call while the match still waits to start).
// Known limits (d-check): GetTeamRoleForRound for the current round still follows the default schedule (47393-47401,
// 46627-46641); the native OnTeamsInitialized (46953) may set the default roles again later: the session reads the
// team roles again after the admission and at the first preparation state.
// Words (global.scriptStageWord):
//   read[-<label>]   the team roles, the offense team, the owner's team, the team starts counted by SpawnTeam, the game's role
//            prediction for round 0 of team 0. Reads only.
//   defend   CHANGES THE GAME (in memory): ONE call of gs.cycleTeamRoles(), only while the match is WaitingToStart in
//            round 0 with the default roles (2,3: team 0 attacks), only once in this world. Read before and after.
//            Not undone (the session ends by the runner's close of the test game); any other state is refused.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 const out={step:'match-sides',version:1,word,changed:false,errors:[]};
 const spell=s=>s.split('|').join('');
 const name=o=>o?String(o).slice(0,90):'none';
 const cell=(label,f)=>{try{const v=f();return typeof v==='boolean'||typeof v==='number'?v:(v==null?null:String(v).slice(0,120));}catch(e){out.errors.push(label+': '+String(e).slice(0,100));return 'error';}};
 try{
  const reading=/^read(-[a-z0-9-]+)?$/.test(word);
  if(!reading&&word!=='defend')throw Error('unknown word');
  const level=String(LibGameplay.GetCurrentLevelName(GWorld,true));
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(level)||global.Merged)throw Error('standalone production match map required');
  const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld),pc=LibGameplay.GetPlayerController(GWorld,0);
  if(!gm||!gs||!pc)throw Error('match objects are not ready');
  if(!name(gs.GetClass()).includes(spell('BP_Defusal|Game|State_C')))throw Error('the original Defusal game state is required');
  out.level=level;
  const sides=()=>{
   const r={match:cell('match state',()=>String(gm.GetMatchState())),state:cell('round state',()=>gs.GetRoundState()),
    round:cell('round',()=>gs.GetCurrentRound()),localRole:cell('local role',()=>gs.GetLocalRole()),
    teamRoles:cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(',')),offense:cell('offense team',()=>gs.GetOffenseTeam()),
    ownerTeam:cell('owner team',()=>pc.PlayerState.GetTeamNum()),predicted0:cell('predicted role',()=>gs.GetTeamRoleForRound(0,0))};
   r.starts=cell('team starts',()=>{
    const all=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectreTeamStart.StaticClass).OutActors);
    const by={};for(const t of all){const k=String(t.StartingSpawnTeam)+'>'+String(t.SpawnTeam);by[k]=(by[k]||0)+1;}
    return JSON.stringify(by);
   });
   return r;
  };
  out.before=sides();
  if(reading)return JSON.stringify(out);
  const st=global.matchSides;
  if(st&&st.world===GWorld&&st.called)throw Error('the side call was made already in this world');
  if(out.before.match!=='WaitingToStart'||out.before.state!==0||out.before.round!==0)throw Error('only while the match waits to start, round 0');
  if(out.before.teamRoles!=='2,3'||out.before.offense!==0)throw Error('the default roles (team 0 attacks) are required');
  if(out.before.localRole!==3)throw Error('the game state must have role 3 (the game\'s own condition, bundle 46606)');
  global.matchSides={version:1,world:GWorld,called:true,at:Date.now()};
  gs.cycleTeamRoles();
  out.changed=true;out.called='gs.cycleTeamRoles()';
  out.after=sides();
  out.defend=out.after.teamRoles==='3,2'&&out.after.offense===1;
 }catch(e){out.errors.push(String(e).slice(0,200));out.failed=true;}
 return JSON.stringify(out);
})();
