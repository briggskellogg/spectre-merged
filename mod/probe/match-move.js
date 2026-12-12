// PROBE, for the unattended session matchmove1 only (tools/pending/match/move1/terms.md). Not part of any build and not a
// step of any setup. On a match map (Greenbelt_P with the Defusal mode, net mode 0) it reads the owner's pawn, the round
// and the bots, and, on the words press-* and fire-*, presses the owner's controls through the engine's own test-input
// routine, the same one the runner's 'move' stage uses (mod/probe/feel-probe-start.js: the two UMTInputBlueprintFunctionLibrary
// methods, an action by name and an axis by name; nothing reaches the operating system).
//
// What it changes in the game: on press-<label> the forward axis is held for one second (MoveForward 1 at 700 ms, 0 at 1700
// ms); on fire-<label> the action Fire is pressed at 700 ms and let go at 780 ms (one shot of the weapon in hand). Each press
// is released by the probe itself when it ends, also when it stops early. Nothing else is written: every other word reads.
// It does not start if the view moved or a movement key was held during its first 450 ms (a person at the controls).
//
// Words (global.scriptStageWord, set by the runner's 'script:' and 'until:' stages):
//   round4           the round machine: "done":true once round 0 is in its combat state (round state 4); also notes when
//                    state 3 and 4 were first seen (bundle: round states, JS_DefusalGameMode; ETeamRole at 69269)
//   read-<label>     the owner's pawn and controller: Role, GetLocalRole(), HasAuthority(), HasFixedTickAuthority(), the
//                    fixed frame (LibFixedTick.GetCurrentFrame), the engine frame, the first-person arms' visibility
//                    (pawn.Mesh1P.IsVisible(); Mesh1P is the pawn's first-person mesh, bundle 11321), IsFirstPerson(), the
//                    view target, the place, the simulation's place, the weapon in hand, its rounds in the clip and state;
//                    the round; both bodies' roles
//   side-<label>     who carries the bomb (each avatar state's IsCarryingBomb(), as mod/probe/match-load.js reads it), every
//                    bot's bodies and their places, the owner's team, the team roles
//   press-<label>    starts the forward press and a recording of the place every 16 ms; collect with result-press-<label>
//   fire-<label>     starts the one shot and a recording of the clip every 16 ms; collect with result-fire-<label>
//   result-<kind>-<label>   the recording of an earlier press-/fire- word
// Every reply but round4's and result-'s carries "late":true when the round is no longer round 0's combat or less than
// 15 s of it are left: the runner then runs nothing more (the session ends before the round does).
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read-x');global.scriptStageWord=undefined;
 const out={probe:'match-move',version:1,word,errors:[]};
 const spell=s=>s.split('|').join('');
 const r1=v=>Math.round(v*10)/10;
 const vec=v=>[r1(v.X),r1(v.Y),r1(v.Z)];
 const cell=(name,f)=>{try{const v=f();return typeof v==='boolean'?v:(typeof v==='number'?v:(v==null?null:String(v).slice(0,120)));}catch(e){out.errors.push(name+': '+String(e).slice(0,120));return 'error';}};
 const LATE_S=15;
 try{
  const level=String(LibGameplay.GetCurrentLevelName(GWorld,true));
  const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(level)||global.Merged)throw Error('standalone production match map required');
  const pc=LibGameplay.GetPlayerController(GWorld,0),gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld);
  if(!pc||!gm||!gs)throw Error('match objects are not ready');
  if(!String(pc.GetClass()).includes(spell('BP_Spectre|Player|Controller_C')))throw Error('the match controller is required');
  out.level=level;
  out.exposed=typeof LocalRangeController!=='undefined'&&LocalRangeController===pc;
  const st=global.matchMove||(global.matchMove={version:1,world:GWorld,seen3:null,seen4:null,records:{},started:Date.now()});
  if(st.world!==GWorld)throw Error('the probe state belongs to another world');
  const round=()=>({match:cell('match state',()=>String(gm.GetMatchState())),state:cell('round state',()=>gs.GetRoundState()),
   round:cell('round',()=>gs.GetCurrentRound()),remaining:cell('remaining',()=>Math.round(gs.GetRemainingTime()*10)/10),
   fixedFrame:cell('fixed frame',()=>Number(LibFixedTick.GetCurrentFrame(GWorld))),engineFrame:cell('engine frame',()=>Number(LibSystem.GetFrameCount())),
   at:Date.now()-st.started});
  const now=round();out.round=now;
  if(now.state===3&&st.seen3===null)st.seen3=now.at;
  if(now.state===4&&st.seen4===null)st.seen4=now.at;
  out.seen3=st.seen3;out.seen4=st.seen4;
  const late=!(now.state===4&&now.round===0&&typeof now.remaining==='number'&&now.remaining>=LATE_S);
  const pawnNow=()=>pc.K2_GetPawn();
  const weaponOf=p=>{try{return ASpectreWeapon.Cast(p.GetPrimaryEquippedItem());}catch(e){return null;}};
  if(word==='round4'){out.done=now.match==='InProgress'&&now.state===4&&now.round===0;return JSON.stringify(out);}
  if(word.startsWith('read-')){
   out.late=late;
   const p=pawnNow();
   out.controller={name:cell('pc',()=>String(pc)),role:cell('pc role',()=>pc.Role),localRole:cell('pc local role',()=>pc.GetLocalRole()),
    authority:cell('pc authority',()=>pc.HasAuthority()),movementAllowed:cell('movement allowed',()=>pc.IsMovementInputAllowed()),
    moveIgnored:cell('move ignored',()=>pc.IsMoveInputIgnored()),fullyInitialized:cell('fully initialized',()=>pc.IsPlayerClientFullyInitialized()),
    viewTargetIsPawn:cell('view target',()=>pc.PlayerCameraManager.ViewTarget.Target===p)};
   if(!p){out.pawn=null;return JSON.stringify(out);}
   const w=weaponOf(p);
   out.pawn={name:cell('pawn',()=>String(p)),role:cell('pawn role',()=>p.Role),localRole:cell('pawn local role',()=>p.GetLocalRole()),
    authority:cell('pawn authority',()=>p.HasAuthority()),fixedAuthority:cell('fixed authority',()=>p.HasFixedTickAuthority()),
    alive:cell('alive',()=>p.IsAlive()),firstPerson:cell('first person',()=>p.IsFirstPerson()),
    armsVisible:cell('arms visible',()=>p.Mesh1P.IsVisible()),armsHiddenInGame:cell('arms hidden in game',()=>p.Mesh1P.bHiddenInGame),
    place:cell('place',()=>JSON.stringify(vec(p.K2_GetActorLocation()))),simPlace:cell('sim place',()=>JSON.stringify(vec(p.SpectreMovement.GetMovementStateLocation()))),
    weapon:w?cell('weapon',()=>String(w)):null,clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null,weaponState:w?cell('weapon state',()=>w.GetCurrentState()):null};
   out.bodies=[];
   try{for(const b of Array.from(pc.PlayerState.getAvatarPawns()))out.bodies.push({name:cell('body',()=>String(b)),role:cell('body role',()=>b.Role),
    authority:cell('body authority',()=>b.HasAuthority()),possessed:b===p});}catch(e){out.errors.push('bodies: '+String(e).slice(0,120));}
   return JSON.stringify(out);
  }
  if(word.startsWith('side-')){
   out.late=late;
   out.team=cell('team',()=>pc.PlayerState.GetTeamNum());
   out.teamRoles=cell('team roles',()=>Array.from(gs.TeamRoles).slice(0,4).join(','));
   out.carrier='none';out.players=[];
   const list=Array.from(gs.PlayerArray).slice(0,8);
   for(const ps of list){
    const row={name:cell('ps',()=>String(ps).slice(0,70)),team:cell('ps team',()=>ps.GetTeamNum()),bot:cell('ps bot',()=>!!ps.bIsABot),bodies:[],carrying:[]};
    try{Array.from(ps.GetAvatarStates()).slice(0,4).forEach((as,i)=>{try{if(as&&as.IsCarryingBomb())row.carrying.push(i);}catch(e){}});}catch(e){out.errors.push('carrier: '+String(e).slice(0,100));}
    try{for(const b of Array.from(ps.getAvatarPawns()).slice(0,4))row.bodies.push(cell('bot place',()=>JSON.stringify(vec(b.K2_GetActorLocation()))));}catch(e){out.errors.push('bodies: '+String(e).slice(0,100));}
    if(row.carrying.length&&out.carrier==='none')out.carrier=row.name+' avatar '+row.carrying[0];
    out.players.push(row);
   }
   return JSON.stringify(out);
  }
  if(word.startsWith('result-')){
   const rec=st.records[word.slice(7)];
   out.found=!!rec;
   if(rec){out.record=rec;out.done=!rec.running;}
   return JSON.stringify(out);
  }
  const isPress=word.startsWith('press-'),isFire=word.startsWith('fire-');
  if(!isPress&&!isFire)throw Error('unknown word');
  out.late=late;
  if(late){out.started=false;out.why='late';return JSON.stringify(out);}
  if(st.records[word])throw Error('this label was used already');
  for(const k in st.records)if(st.records[k].running)throw Error('another press is still running');
  const p=pawnNow();if(!p)throw Error('no pawn');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'],axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'];
  if(typeof input!=='function'||typeof axis!=='function')throw Error('Original engine input test methods unavailable');
  const t0=Date.now(),at=()=>Date.now()-t0;
  const rec={kind:isPress?'press':'fire',running:true,rows:[],inputs:[],errors:[],stopReason:null,
   before:{place:cell('place',()=>JSON.stringify(vec(p.K2_GetActorLocation()))),simPlace:cell('sim place',()=>JSON.stringify(vec(p.SpectreMovement.GetMovementStateLocation()))),
    clip:(()=>{const w=weaponOf(p);return w?cell('clip',()=>w.GetCurrentAmmoInClip()):null;})(),fixedFrame:now.fixedFrame,pawn:String(p)}};
  st.records[word]=rec;
  const ctrl=()=>{const r=p.GetControlRotation();return [r.Pitch,r.Yaw];};
  const moved=(a,b)=>Math.abs(a[0]-b[0])>0.08||Math.abs(((a[1]-b[1]+540)%360)-180)>0.08;
  const keys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyHeld=()=>keys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  let base=null;const timers=[];
  const sample=()=>{try{
   if(base&&moved(ctrl(),base)){rec.stop('player-input-detected');return;}
   const w=weaponOf(p);
   if(rec.rows.length<400)rec.rows.push([at(),Number(LibFixedTick.GetCurrentFrame(GWorld))].concat(vec(p.K2_GetActorLocation()),vec(p.SpectreMovement.GetMovementStateLocation()),
    [r1(Math.hypot(p.GetVelocity().X,p.GetVelocity().Y)),w?w.GetCurrentAmmoInClip():null]));
  }catch(e){if(rec.errors.length<8)rec.errors.push('sample: '+String(e).slice(0,100));}};
  const schedule=(when,fn)=>timers.push(setTimeout(()=>{if(!rec.running)return;try{fn();}catch(e){if(rec.errors.length<8)rec.errors.push(String(e).slice(0,100));}},when));
  rec.stop=function(reason){
   if(!rec.running)return;rec.running=false;rec.stopReason=reason;rec.ended=at();
   clearInterval(interval);timers.forEach(clearTimeout);
   // Only what this probe pressed is let go (as feel-probe-start.js): nothing is sent when it stopped before its press.
   if(isPress&&rec.inputs.length)try{axis(pc,'MoveForward',0);}catch(e){}
   if(isFire&&rec.inputs.length)try{input(pc,'Fire',1);}catch(e){}
   const w=weaponOf(p);
   rec.after={place:cell('place',()=>JSON.stringify(vec(p.K2_GetActorLocation()))),simPlace:cell('sim place',()=>JSON.stringify(vec(p.SpectreMovement.GetMovementStateLocation()))),
    clip:w?cell('clip',()=>w.GetCurrentAmmoInClip()):null,fixedFrame:cell('fixed frame',()=>Number(LibFixedTick.GetCurrentFrame(GWorld)))};
  };
  const start=ctrl();
  timers.push(setTimeout(()=>{if(moved(ctrl(),start)||keyHeld()){rec.stop('player-active-before-start');return;}base=ctrl();},450));
  if(isPress){
   schedule(700,()=>{axis(pc,'MoveForward',1);rec.inputs.push([at(),'MoveForward',1]);});
   schedule(1700,()=>{axis(pc,'MoveForward',0);rec.inputs.push([at(),'MoveForward',0]);});
  }else{
   schedule(700,()=>{input(pc,'Fire',0);rec.inputs.push([at(),'Fire',0]);});
   schedule(780,()=>{input(pc,'Fire',1);rec.inputs.push([at(),'Fire',1]);});
  }
  const interval=setInterval(sample,16);
  timers.push(setTimeout(()=>rec.stop('duration'),isPress?2600:2000));
  sample();
  out.started=true;out.before=rec.before;
  return JSON.stringify(out);
 }catch(e){out.errors.push(String(e).slice(0,200));out.failed=true;return JSON.stringify(out);}
})();
