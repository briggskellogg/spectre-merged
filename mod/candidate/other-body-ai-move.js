// CANDIDATE, for an unattended test session only. Not part of any build and not a
// step of the range setup. Unmeasured: it has never run in the game.
// Notes: tools/pending/block-1130/rangefacts.md (section 3).
//
// What it tests: "E1" of agent/DRIVING-BODIES.md (section 2) with the limits of the
// second reading in agent/ROADMAP-FULL-MATCH.md (Stage 2): can the game's own AI
// controller move a fixed-tick player body that the player is not in? It records the
// engine's answer to the move request (a refused request is a finding by itself, and
// then it does not wait), the body's position every 100 ms for 3 s, and every error
// text its own calls meet; then it lets go and checks the body is as it was.
// Movement only: an AI-owned player body's weapon and ability states assert on their
// owner controller (READ bundle 76182-76184, 14199-14209, 196682-196686), so this file
// presses nothing and asks for no action.
//
// Preconditions, all read before anything is changed; if one fails the answer is
// 'skipped' with the reason and nothing is changed:
//   - the original standalone range (net mode 0, the range controller, no squad setup);
//   - not tried before in this range entry (one try per entry, also after release);
//   - the player's two bodies; exactly one is not the one the player is in; that one is
//     alive, has no controller (Controller and GetController() both none), holds no
//     fixed-tick input, is on the player's team, and is not a range dummy;
//   - the range dummy has a controller that is an AAIController (Cast): its class is the
//     AI controller class the game itself uses for a player-like pawn (the dummy is an
//     ASpectrePlayerPawn, MEASURED logs/feel-ver60-combat-collect.json);
//   - that controller has callable Possess, UnPossess, MoveToLocation, StopMovement,
//     GetMoveStatus and K2_DestroyActor, and LibSpectreGameplay.SpawnActorFromClass is
//     callable (the call mod/setup-squad.js 54 uses; the bundle uses it, e.g. 10606);
//   - the game's own navigation gives a path from the body toward the dummy
//     (UNavigationSystemV1.FindPathToLocationSynchronously, as mod/probe/walk-to-dummy.js
//     14 asks for it) with at least two points and at least 150 cm; the goal is the point
//     300 cm along it (or its end if shorter). A partial path is accepted and recorded.
// What it does then (each step recorded; any throw stops it and it lets go at once):
//   1. one controller of the dummy's controller class, spawned at the body's transform by
//      LibSpectreGameplay.SpawnActorFromClass (STAND-IN, named: the spawn is a project call;
//      the original made bot controllers through the game mode's own function, which also
//      spawns a body, and that is not wanted here); its logic stopped (StopLogic) if it has
//      any; no RestartPlayer;
//   2. Possess(the inactive body); its logic stopped again; if the player's own pawn
//      changed, or the body is not possessed by it, it lets go at once;
//   3. MoveToLocation(goal, 50, stop on overlap, use pathfinding, project the goal onto the
//      navigation, no strafe, no filter, partial path allowed); the return value is kept
//      (engine enum: 0 failed, 1 already at goal, 2 request successful; INFERRED from the
//      engine, not read in this image). 0 or anything not a number: let go at once;
//   4. position, speed, GetMoveStatus and whether it still possesses the body, every 100 ms
//      for 3 s; then it lets go by itself (hard cap 8 s; leaving the range also ends it).
// Letting go (also the word 'release' if not done): StopMovement, UnPossess, K2_DestroyActor
// on the controller it made; if that controller's player state is still in the world, its
// K2_DestroyActor too. Then the check: the body has no controller, is alive, the player is
// still in the same body. What the engine's possession changed on the body is put back
// only where it differs from before: the owner (SetOwner, the engine's own function) and
// the Pawn.PlayerState property (a plain property write of the earlier value, STAND-IN,
// named, the kind of write mod/configure-native-local.js makes). The team and the owning
// player state are compared and only recorded. The body's position is not put back: the
// session's own 'swap' stage after this file is the check that swapping into it still works.
// Words (global.scriptStageWord, cleared at once; none means report):
//   try      the preconditions, then the steps above; the answer comes after step 3.
//   report   everything recorded.
//   release  lets go if not done yet; then the check again, now. The global stays (data
//            only, no timer) so that a second 'try' in this entry is refused.
// One global: global.otherBodyAiMove. Labels are hyphenated on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=v=>{try{return JSON.stringify(v);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e).slice(0,160);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 const WORDS=['try','report','release'];
 if(WORDS.indexOf(word)<0)return say({word,error:'unknown word',words:WORDS});
 const existing=global.otherBodyAiMove;
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 if(word==='report'){
  try{return existing&&typeof existing.report==='function'?say(existing.report()):say({word,tried:false});}catch(e){return say({word,error:text(e)});}
 }
 if(word==='release'){
  try{
   if(!existing||typeof existing.release!=='function')return say({word,tried:false});
   const done=existing.release('release word');
   return say({word,release:done,'check-now':existing.check('release word')});
  }catch(e){return say({word,error:text(e)});}
 }
 // try
 const skip=why=>say({word,acted:false,skipped:true,why,changed:0});
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return skip('original standalone range required');
 }catch(e){return skip('range check failed: '+text(e));}
 if(existing&&existing.controller===pc)return skip('tried once in this range entry');
 if(existing&&typeof existing.release==='function'){try{existing.release('a new range entry');}catch(e){}}
 global.otherBodyAiMove=undefined;
 const VERSION=1,SAMPLE_MS=100,WATCH_MS=3000,HARD_MS=8000,MAX_ROWS=32,MAX_ERRORS=16,GOAL_CM=300,MIN_PATH_CM=150;
 const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
 const name=o=>o?read(()=>String(o).slice(0,90)):'none';
 const vec=v=>[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];
 const AI=typeof AAIController!=='undefined'?AAIController:null;
 const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
 let ps=null,human=null,bodies=[],dummy=null;
 try{ps=pc.PlayerState;human=pc.K2_GetPawn();bodies=Array.from(ps.getAvatarPawns());}catch(e){return skip('the player state cannot be read: '+text(e));}
 const others=bodies.filter(b=>b&&b!==human);
 if(!human)return skip('the player is in no body');
 if(others.length!==1)return skip('expected exactly one body the player is not in, found '+others.length);
 const body=others[0];
 try{dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/ShootingRange_Dummy/.test(String(a)))||null;}catch(e){return skip('pawn scan failed: '+text(e));}
 if(!dummy)return skip('no range dummy');
 if(body===dummy||/ShootingRange_Dummy/.test(name(body)))return skip('the chosen body is a range dummy');
 if(body===human)return skip('the chosen body is the one the player is in');
 if(read(()=>body.IsAlive())!==true)return skip('the inactive body is not alive');
 if(read(()=>body.Controller)||read(()=>body.GetController()))return skip('the inactive body has a controller');
 if(read(()=>body.FixedTickInputProxy.FixedTickInput))return skip('the inactive body holds an input');
 const humanTeam=read(()=>human.GetTeamNum()),bodyTeam=read(()=>body.GetTeamNum());
 if(humanTeam===null||humanTeam!==bodyTeam)return skip('the inactive body is not on the player team ('+bodyTeam+' against '+humanTeam+')');
 const dctrl=read(()=>dummy.Controller);
 if(!dctrl)return skip('the dummy has no controller');
 if(!AI)return skip('no AI controller class in script');
 if(!read(()=>AI.Cast(dctrl)))return skip('the dummy controller is not an AI controller ('+name(read(()=>dctrl.GetClass()))+')');
 const ctrlClass=read(()=>dctrl.GetClass());
 if(!ctrlClass)return skip('the dummy controller class cannot be read');
 const missing=['Possess','UnPossess','MoveToLocation','StopMovement','GetMoveStatus','K2_DestroyActor'].filter(n=>read(()=>typeof dctrl[n])!=='function');
 // The names come back as the engine spells them (rewritten where it rewrites them).
 if(missing.length)return skip('the controller class lacks callable functions: '+missing.join(', '));
 if(read(()=>typeof LibSpectreGameplay.SpawnActorFromClass)!=='function')return skip('the spawn function is not callable');
 // The goal: 300 cm along the game's own path from the body toward the dummy.
 let goal=null,pathFacts=null;
 try{
  const from=body.K2_GetActorLocation(),to=dummy.K2_GetActorLocation();
  const path=UNavigationSystemV1.FindPathToLocationSynchronously(GWorld,from,to,body,null);
  if(!path||!path.IsValid())return skip('no valid navigation path from the inactive body');
  const points=JSON.parse(JSON.stringify(path.PathPoints)).map(q=>({X:q.X,Y:q.Y,Z:q.Z}));
  let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].X-points[i-1].X,points[i].Y-points[i-1].Y);
  pathFacts={points:points.length,'length-cm':Math.round(length),partial:read(()=>path.IsPartial())?1:0};
  if(points.length<2||length<MIN_PATH_CM)return skip('the navigation path is too short ('+Math.round(length)+' cm, '+points.length+' points)');
  let left=Math.min(GOAL_CM,length);goal=null;
  for(let i=1;i<points.length&&!goal;i++){
   const a=points[i-1],b=points[i],seg=Math.hypot(b.X-a.X,b.Y-a.Y);
   if(seg>=left||i===points.length-1){const t=seg>0?Math.min(1,left/seg):1;goal={X:a.X+(b.X-a.X)*t,Y:a.Y+(b.Y-a.Y)*t,Z:a.Z+(b.Z-a.Z)*t};}
   else left-=seg;
  }
  pathFacts['goal-from-body-cm']=Math.round(Math.hypot(goal.X-from.X,goal.Y-from.Y));
 }catch(e){return skip('the navigation path cannot be asked for: '+text(e));}
 // Everything holds: act.
 const began=Date.now(),at=()=>Date.now()-began;
 const playerArray=()=>read(()=>Array.from((LibGameplay.GetGameMode(GWorld).GameState||LibGameplay.GetGameState(GWorld)).PlayerArray).length);
 const facts=()=>({at:read(()=>vec(body.K2_GetActorLocation())),yaw:read(()=>Math.round(body.K2_GetActorRotation().Yaw)),
  controller:name(read(()=>body.Controller)),'pawn-player-state':name(read(()=>body.PlayerState)),
  'owning-player-state':name(read(()=>body.GetOwningPlayerState())),owner:name(read(()=>body.GetOwner())),
  team:read(()=>body.GetTeamNum()),alive:read(()=>body.IsAlive()),role:read(()=>body.GetLocalRole()),
  input:name(read(()=>body.FixedTickInputProxy.FixedTickInput)),'next-uncontrolled':name(read(()=>ps.GetNextUncontrolledAvatar())),
  'player-pawn':name(read(()=>pc.K2_GetPawn())),'player-array':playerArray()});
 const beforeOwner=read(()=>body.GetOwner()),beforeState=read(()=>body.PlayerState);
 const st={version:VERSION,controller:pc,body,began,acted:true,phase:'acting',
  target:{body:name(body),human:name(human),dummy:name(dummy),'controller-class':name(ctrlClass),'body-ai-controller-class':name(read(()=>body.AIControllerClass)),
   path:pathFacts,goal:goal?vec(goal):null},
  before:facts(),spawned:null,'spawned-player-state':null,steps:[],during:null,'move-code':null,'move-code-kind':null,
  rows:[],released:null,checks:[],errors:[],counters:{ticks:0,'tick-errors':0,'status-errors':0}};
 const fail=(where,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+where+': '+text(e));};
 const step=(label,f)=>{const r={step:label,at:at()};try{const v=f();r.ok=1;if(v!==undefined)r.value=v;}catch(e){r.ok=0;r.error=text(e);fail(label,e);}st.steps.push(r);return r;};
 let ai=null,timer=null,statusBroken=false;
 const clear=()=>{if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}};
 const live=()=>read(()=>LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0)===true;
 const stopLogic=label=>{
  if(!ai)return;
  if(read(()=>typeof ai.StopLogic)==='function'){step(label+' (controller)',()=>{ai.StopLogic('rangefacts test');});return;}
  const brain=read(()=>ai.BrainComponent);
  if(brain)step(label+' (brain)',()=>{brain.StopLogic('rangefacts test');});
 };
 st.check=function(why){
  const f=facts();
  const c={why:String(why).slice(0,40),at:at(),facts:f,
   'no-controller':f.controller==='none'?1:0,alive:f.alive===true?1:0,
   'player-same-body':read(()=>pc.K2_GetPawn()===human)?1:0,
   'owner-as-before':read(()=>body.GetOwner()===beforeOwner)?1:0,
   'pawn-player-state-as-before':read(()=>body.PlayerState===beforeState)?1:0,
   'owning-player-state-as-before':f['owning-player-state']===st.before['owning-player-state']?1:0,
   'team-as-before':f.team===st.before.team?1:0,
   'player-array-as-before':f['player-array']===st.before['player-array']?1:0,
   'controller-gone':ai?(read(()=>UJavascriptLibrary.IsPendingKill(ai))===true?1:0):'none'};
  c['as-before']=c['no-controller']&&c.alive&&c['player-same-body']&&c['owner-as-before']&&c['pawn-player-state-as-before']&&c['owning-player-state-as-before']&&c['team-as-before']?1:0;
  if(st.checks.length<4)st.checks.push(c);
  return c;
 };
 st.release=function(why){
  if(st.released)return {already:true,why:st.released.why};
  clear();
  const r={why:String(why||'release').slice(0,60),at:at(),steps:[]};
  st.released=r;st.phase='released';
  if(!live()){r.note='the range was left: nothing to put back';return r;}
  const s=(label,f)=>{const x=step(label,f);r.steps.push(label+':'+x.ok);return x;};
  if(ai){
   if(read(()=>body.Controller===ai))s('stop-movement',()=>{ai.StopMovement();});
   if(read(()=>body.Controller===ai))s('unpossess',()=>{ai.UnPossess();});
   const aiState=read(()=>ai.PlayerState);
   s('destroy-controller',()=>{ai.K2_DestroyActor();});
   if(aiState&&read(()=>UJavascriptLibrary.IsPendingKill(aiState))!==true)s('destroy-left-player-state',()=>{aiState.K2_DestroyActor();});
  }
  // Put back what the possession changed on the body, only where it differs.
  if(read(()=>body.GetOwner()!==beforeOwner))s('owner-put-back',()=>{body.SetOwner(beforeOwner);return name(read(()=>body.GetOwner()));});
  if(read(()=>body.PlayerState!==beforeState))s('pawn-player-state-put-back',()=>{body.PlayerState=beforeState;return name(read(()=>body.PlayerState));});
  r.check=st.check(r.why);
  return r;
 };
 st.report=function(){
  const out={word:'report',version:VERSION,phase:st.phase,target:st.target,before:st.before,spawned:st.spawned,'spawned-player-state':st['spawned-player-state'],
   steps:st.steps.slice(),during:st.during,'move-code':st['move-code'],'move-code-kind':st['move-code-kind'],rows:st.rows.slice(),released:st.released,
   checks:st.checks.slice(),errors:st.errors.slice(),counters:Object.assign({},st.counters),'timer-running':timer!==null?1:0};
  if(st.rows.length){const f=st.rows[0],l=st.rows[st.rows.length-1];let max=0,ms=0;for(const r of st.rows){max=Math.max(max,Math.hypot(r[1]-f[1],r[2]-f[2]));if(typeof r[4]==='number')ms=Math.max(ms,r[4]);}
   out.summary={rows:st.rows.length,'max-from-first-cm':Math.round(max),'last-from-first-cm':Math.round(Math.hypot(l[1]-f[1],l[2]-f[2])),'max-speed':ms,
    'last-to-goal-cm':goal?Math.round(Math.hypot(l[1]-goal.X,l[2]-goal.Y)):null};}
  return out;
 };
 global.otherBodyAiMove=st;
 const answer=extra=>say(Object.assign({word,acted:true,version:VERSION,target:st.target,before:st.before,spawned:st.spawned,
  'spawned-player-state':st['spawned-player-state'],steps:st.steps.slice(),during:st.during,'move-code':st['move-code'],'move-code-kind':st['move-code-kind'],
  released:st.released,errors:st.errors.slice(),'timer-running':timer!==null?1:0},extra||{}));
 // 1. The controller.
 const spawn=step('spawn',()=>{const tr=body.GetTransform();ai=LibSpectreGameplay.SpawnActorFromClass(GWorld,ctrlClass,tr)||null;return name(ai);});
 st.spawned=name(ai);
 if(!ai){st.phase='spawn failed';st.released={why:'nothing was spawned',at:at(),steps:[]};return answer({ok:0,why:spawn.ok?'the spawn returned nothing':'the spawn threw'});}
 st['spawned-player-state']=name(read(()=>ai.PlayerState));
 stopLogic('stop-logic-before');
 // 2. Possession, then the checks that the player was not touched.
 const possess=step('possess',()=>{ai.Possess(body);});
 stopLogic('stop-logic-after');
 st.during=facts();
 st.during['possessed']=read(()=>body.Controller===ai)?1:0;
 st.during['move-input-ignored']=read(()=>ai.IsMoveInputIgnored());
 if(!possess.ok||!st.during.possessed){st.release('not possessed');return answer({ok:0,why:'the body was not possessed'});}
 if(read(()=>pc.K2_GetPawn())!==human){st.release('the player body changed');return answer({ok:0,why:'the player body changed at possession'});}
 // 3. The move request.
 const move=step('move',()=>ai.MoveToLocation(goal,50,true,true,true,false,null,true));
 st['move-code']=move.ok?(move.value===undefined?null:move.value):'error';st['move-code-kind']=typeof move.value;
 if(!move.ok||typeof move.value!=='number'||move.value===0){st.release('move refused');return answer({ok:0,why:'the move request was refused or failed'});}
 // 4. The record, then let go by itself.
 const sample=()=>{
  const v=body.K2_GetActorLocation();let speed=null;try{const u=body.GetVelocity();speed=Math.round(Math.hypot(u.X,u.Y));}catch(e){}
  let status=null;if(!statusBroken){try{status=ai.GetMoveStatus();}catch(e){statusBroken=true;st.counters['status-errors']++;fail('move status',e);status='error';}}
  return [at(),Math.round(v.X),Math.round(v.Y),Math.round(v.Z),speed,status,read(()=>body.Controller===ai)?1:0];
 };
 try{st.rows.push(sample());}catch(e){fail('first sample',e);}
 const from=at();
 const tick=()=>{
  try{
   st.counters.ticks++;
   if(!live()){st.release('the range was left');return;}
   if(at()-from>=WATCH_MS||at()>=HARD_MS){st.release('3 s recorded');return;}
   if(read(()=>pc.K2_GetPawn())!==human){st.release('the player body changed');return;}
   if(st.rows.length<MAX_ROWS)st.rows.push(sample());
  }catch(e){
   fail('tick',e);st.counters['tick-errors']++;
   try{st.release('the recorder failed');}catch(x){clear();}
  }
 };
 try{timer=setInterval(()=>{try{tick();}catch(e){clear();}},SAMPLE_MS);}catch(e){fail('timer',e);st.release('no timer');}
 st.phase='moving';
 return answer({ok:1});
})();
