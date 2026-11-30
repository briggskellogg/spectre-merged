// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It only reads: it adds no listener, wraps nothing,
// calls no function that changes anything, sends no input and stands in for
// nothing. It never calls the pawn's kill function; it only says whether the name
// is there. Unmeasured: it has never run in the game.
//
// What it is for. Candidate A of tools/pending/death/kill-server-half.md (section 4
// and "## Second reading") would give the range dummy the game's own kill: the
// pawn's 8-character BlueprintCallable kill function (thunk image+0x36c4040; its
// reflected name ^AAQF9Ig5ryf5ZfIXkbdqW+80- is logs/native-symbols.tsv 3203 and
// logs/native-objects.tsv 7972) calls Die, Die calls the game mode's kill handler,
// and the handler calls the script's ReceiveKilled (bundle 50954-50972), which can
// end the round. This file reads, before anything like that is built, what that
// path would meet. Notes: tools/pending/death/kill-facts.md.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   read (or none)  one reading now; the reply also carries the readings the arm took
//   arm             poll the range dummies' health every 16 ms (read only) for at most
//                   60 s; at the first kill seen (health from above 0 to 0 or below)
//                   take one reading on that same poll ('kill+0') and one 1,000 ms
//                   later ('kill+1000', before the range's respawn at 1,497 ms,
//                   MEASURED death65b), then end by itself (why 'kill readings taken')
//   report          every reading kept (at most 24), and the counters
//   stop            end the arm and remove global.killFacts (the reply is the report)
// Why 'arm': the kill handler runs synchronously inside the killing damage. A 'read'
// stage after 'hitsetup' comes seconds after the kill (the stage ends about 2 s after
// its last shot, INFERRED from logs/hands-off-death65b.txt 30-37), after the respawn.
// The arm's kill+0 reading is the nearest a script can come (within one 16 ms poll).
//
// One reading (labels hyphenated on purpose: the engine rewrites reflected names in
// script text). Where each read is taken from:
//   game mode    LibGameplay.GetGameMode(GWorld) (as mod/probe/server-facts.js 60)
//     elimination-rules   gm.bEnableEliminationRules        bundle 49711 (set true), 50881
//     round-state         gm.GetRoundState()                bundle 50710 (isInRoundCombat)
//     in-round-combat     gm.isInRoundCombat()              bundle 50707-50709, 50901
//     match-state         gm.GetMatchState()                bundle 50008
//     put-down-weapons    gm.bPostCombatHasPutDownWeapons   bundle 50949 (IsAllowedToKill)
//     tear-off-on-death   gm.bShouldDestroyAndTearOffPawnsOnDeath  server-facts.js 102
//   game state   gm.GameState, as getGameState() takes it (bundle 49788-49791, a cast of
//                this.GameState), and LibGameplay.GetGameState(GWorld) compared with it
//     round-state-property gs.RoundState                    bundle 50948
//     round-state         gs.GetRoundState()                server-facts.js 103
//     match-state-property gs.MatchState                    bundle 78861
//     num-teams           gs.GetNumTeams()                  bundle 50905
//     teams[n].alive-count gs.GetTeamAliveCount(n)          bundle 50888 and 50969: the
//                         receiver is the game state (SpectreGS = this.getGameState());
//                         50969 asks for Victim.GetTeamNum() with the victim avatar state
//   dummy pawns  every pawn named ShootingRange_Dummy among GetAllActorsOfClass(ASpectrePlayerPawn)
//     local-role / remote-role  GetLocalRole() / GetRemoteRole()   bundle 23560 / 74706
//     is-dead     pawn.IsDead()          native-symbols.tsv 3343
//     dead-flag   pawn.bIsDead           mod/restore-local-dummy-lifecycle.js 17
//     health      pawn.getHealth()       bundle 8468; avatar-health AvatarState.getHealth()
//     team        pawn.GetTeamNum()      server-facts.js 117
//     pending-kill UJavascriptLibrary.IsPendingKill(pawn)  actor-machine-watch.js 183
//     kill-function   typeof pawn['^AAQF9Ig5ryf5ZfIXkbdqW+80-'] (and whether 'in' finds it)
//     suicide-function typeof pawn['^AAOFpLcISCdxuaDTGpciviJM6'] (kill-server-half.md 1)
//   player states, the dummy's (its avatar's GetOwningPlayerState(), server-facts.js 58)
//   and the local player's (LocalRangeController.PlayerState):
//     team GetTeamNum(); num-alive NumAvatarStatesAlive() (bundle 80715-80722, a script
//     count: GetCurrentHealth() > 0 and a pawn) and its kind; active-avatar
//     GetActiveAvatar() (bundle 13130); avatar-count GetAvatarStates().length (50563) and
//     AvatarStates.length (80536); in-player-array (server-facts.js 121)
//     per avatar state (at most 4): pawn getPawn() (bundle 8254), is-dead IsDead()
//     (native-symbols.tsv 1812), is-alive IsAlive() (server-facts.js 116), current-health
//     GetCurrentHealth() (80718), health getHealth(), is-active (=== GetActiveAvatar()),
//     active-flag IsAvatarStateActive() (bundle 1067), last-living IsLastLivingAvatar()
//     (bundle 2850), team GetTeamNum(), pawn-is-dead the pawn's IsDead()
// A read that throws leaves 'error: <message>' in its cell; booleans are 1 / 0; a
// missing object is 'none'. The cost of each reading is 'cost-ms'.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'read');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const VERSION=1,POLL_MS=16,LIMIT_MS=60000,SCAN_MS=200,KILL_OFFSETS=[0,1000],MAX_READINGS=24,MAX_ERRORS=24,ERROR_CHARS=60,MAX_TICK_ERRORS=10,MAX_REPLY=38000,MAX_AVATARS=4,MAX_DUMMIES=4,MAX_TEAMS=8;
  const KILL_NAME='^AAQF9Ig5ryf5ZfIXkbdqW+80-',SUICIDE_NAME='^AAOFpLcISCdxuaDTGpciviJM6';
  let st=global.killFacts;
  if(st&&(st.controller!==pc||st.version!==VERSION)){try{st.dispose('a new range entry or version');}catch(e){}st=undefined;global.killFacts=undefined;}
  if(!st){
   const began=Date.now(),at=()=>Date.now()-began;
   st={version:VERSION,controller:pc,began,readings:[],'kill-readings':[],errors:[],
    counters:{readings:0,'cell-errors':0,'readings-dropped':0,polls:0,'poll-errors':0,'tick-errors':0,'scan-errors':0},
    arm:{active:false,why:'',started:null,ended:null,'kill-ms':null,'kill-dummy':null,next:0}};
   const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
   const bit=v=>v===true?1:v===false?0:v;
   const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
   const cell=(label,f)=>{try{const v=f();return v===undefined||v===null?'none':r3(bit(v));}catch(e){st.counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
   const name=o=>o?text(o).slice(0,90):'none';
   const kind=(o,n)=>{try{return o?typeof o[n]:'no object';}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
   const has=(o,n)=>{try{return o?(n in o?1:0):'no object';}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
   const pawnclass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
   const dummies=()=>Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnclass).OutActors).filter(a=>/ShootingRange_Dummy/.test(String(a))).slice(0,MAX_DUMMIES);
   const frame=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return 'none';}};
   const avatarFacts=(ps,as,index)=>{
    let pawn=null;try{pawn=as.getPawn();}catch(e){}
    let active=null;try{active=ps.GetActiveAvatar();}catch(e){}
    return {index,name:name(as),pawn:cell('pawn',()=>as.getPawn()?name(as.getPawn()):'none'),
     'is-dead':cell('avatar is-dead',()=>as.IsDead()),'is-alive':cell('avatar is-alive',()=>as.IsAlive()),
     'current-health':cell('avatar current-health',()=>as.GetCurrentHealth()),health:cell('avatar health',()=>as.getHealth()),
     'is-active':cell('avatar is-active',()=>{const a=ps.GetActiveAvatar();return a===as;}),
     'active-flag':cell('avatar active-flag',()=>as.IsAvatarStateActive()),
     'last-living':cell('avatar last-living',()=>as.IsLastLivingAvatar()),
     team:cell('avatar team',()=>as.GetTeamNum()),
     'pawn-is-dead':pawn?cell('avatar pawn-is-dead',()=>pawn.IsDead()):'none',
     'active-is-known':active?1:0};
   };
   const stateFacts=(ps,gs)=>{
    if(!ps)return 'none';
    const out={name:name(ps),team:cell('ps team',()=>ps.GetTeamNum()),
     'num-alive-kind':kind(ps,'NumAvatarStatesAlive'),
     'num-alive':cell('ps num-alive',()=>typeof ps.NumAvatarStatesAlive==='function'?ps.NumAvatarStatesAlive():'absent'),
     'active-avatar':cell('ps active-avatar',()=>name(ps.GetActiveAvatar())),
     'avatar-count':cell('ps avatar-count',()=>ps.GetAvatarStates().length),
     'avatar-count-property':cell('ps avatar-count-property',()=>ps.AvatarStates.length),
     'in-player-array':cell('ps in-player-array',()=>Array.from(gs.PlayerArray).includes(ps))};
    out.avatars=cell('ps avatars',()=>Array.from(ps.GetAvatarStates()).slice(0,MAX_AVATARS).map((as,i)=>as?avatarFacts(ps,as,i):{index:i,name:'none'}));
    return out;
   };
   const pawnFacts=(p,index)=>({index,name:name(p),
    'local-role':cell('pawn local-role',()=>p.GetLocalRole()),'remote-role':cell('pawn remote-role',()=>p.GetRemoteRole()),
    'is-dead':cell('pawn is-dead',()=>p.IsDead()),'dead-flag':cell('pawn dead-flag',()=>p.bIsDead),
    health:cell('pawn health',()=>p.getHealth()),'avatar-health':cell('pawn avatar-health',()=>p.AvatarState.getHealth()),
    team:cell('pawn team',()=>p.GetTeamNum()),'pending-kill':cell('pawn pending-kill',()=>UJavascriptLibrary.IsPendingKill(p)),
    avatar:cell('pawn avatar',()=>name(p.AvatarState)),
    'kill-function':kind(p,KILL_NAME),'kill-function-in':has(p,KILL_NAME),'suicide-function':kind(p,SUICIDE_NAME)});
   st.take=function(label){
    const t0=Date.now();
    const r={label:String(label).slice(0,24),ms:at(),frame:frame()};
    let gm=null,gs=null,worldGs=null;
    try{gm=LibGameplay.GetGameMode(GWorld);}catch(e){fail('game mode',e);r['mode-error']='error: '+text(e).slice(0,ERROR_CHARS);}
    try{gs=gm?gm.GameState:null;}catch(e){fail('game state of the mode',e);}
    try{worldGs=LibGameplay.GetGameState(GWorld);}catch(e){fail('world game state',e);}
    if(!gs)gs=worldGs;
    r.mode=gm?{name:name(gm),'class':cell('mode class',()=>name(gm.GetClass())),
     'elimination-rules':cell('elimination-rules',()=>gm.bEnableEliminationRules),'elimination-rules-kind':kind(gm,'bEnableEliminationRules'),
     'round-state':cell('mode round-state',()=>gm.GetRoundState()),'in-round-combat':cell('in-round-combat',()=>gm.isInRoundCombat()),
     'match-state':cell('mode match-state',()=>String(gm.GetMatchState())),
     'put-down-weapons':cell('put-down-weapons',()=>gm.bPostCombatHasPutDownWeapons),
     'tear-off-on-death':cell('tear-off-on-death',()=>gm.bShouldDestroyAndTearOffPawnsOnDeath),
     'receive-killed-kind':kind(gm,'ReceiveKilled'),'drop-inventory-kind':kind(gm,'ShouldPlayerDropInventoryOnDeath')}:'none';
    r.state=gs?{name:name(gs),'same-as-world':cell('same-as-world',()=>gs===worldGs),
     'round-state-property':cell('round-state-property',()=>gs.RoundState),'round-state':cell('state round-state',()=>gs.GetRoundState()),
     'match-state-property':cell('match-state-property',()=>String(gs.MatchState)),
     'num-teams':cell('num-teams',()=>gs.GetNumTeams()),'alive-count-kind':kind(gs,'GetTeamAliveCount')}:'none';
    if(gs){
     let n=0;try{n=Number(gs.GetNumTeams());}catch(e){}
     if(!(n>=0))n=0;
     // Teams 0 and 1 are always asked (the range has the player's and the dummy's), more
     // when the game state says so, at most 8.
     const count=Math.min(Math.max(n,2),MAX_TEAMS);
     r.teams=[];for(let t=0;t<count;t++)r.teams.push({team:t,'alive-count':cell('alive-count '+t,()=>gs.GetTeamAliveCount(t))});
    }else r.teams='none';
    let list=[];
    try{list=dummies();}catch(e){st.counters['scan-errors']++;fail('dummies',e);r['dummies-error']='error: '+text(e).slice(0,ERROR_CHARS);}
    r['dummy-pawns']=list.map((p,i)=>pawnFacts(p,i));
    let dps=null,differ=0;
    for(const p of list){let s=null;try{s=p.AvatarState.GetOwningPlayerState();}catch(e){}if(s&&!dps)dps=s;else if(s&&dps&&s!==dps)differ=1;}
    r['dummy-states-differ']=differ;
    r['dummy-player-state']=cell('dummy player state',()=>stateFacts(dps,gs));
    let own=null;try{own=pc.PlayerState;}catch(e){fail('own player state',e);}
    r['local-player-state']=cell('local player state',()=>stateFacts(own,gs));
    r['local-pawn']=cell('local pawn',()=>{const p=pc.K2_GetPawn();return p?{name:name(p),'is-dead':cell('local is-dead',()=>p.IsDead()),team:cell('local team',()=>p.GetTeamNum()),'local-role':cell('local local-role',()=>p.GetLocalRole())}:'none';});
    r['cost-ms']=Date.now()-t0;
    st.counters.readings++;
    return r;
   };
   st.keep=function(r,into){
    if(st.readings.length+st['kill-readings'].length<MAX_READINGS)(into||st.readings).push(r);else st.counters['readings-dropped']++;
   };
   // The arm: a read-only health poll. The time cap is tested first in every tick, before
   // anything that can throw; a run of failed ticks ends it; dispose always clears the timer.
   let timer=null;const known=[];let lastScan=-1e9;
   const live=()=>LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
   const end=why=>{const a=st.arm;if(!a.active)return {already:true,why:a.why};a.active=false;a.why=String(why||'ended').slice(0,80);a.ended=at();if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}return {why:a.why};};
   const tick=()=>{
    const a=st.arm;
    if(!a.active)return;
    try{
     if(at()-a.started>=LIMIT_MS&&a['kill-ms']===null){end('no kill in the time');return;}
     if(at()-a.started>=LIMIT_MS+2000){end('time cap');return;}
     if(!live()){end('the range was left');return;}
     const now=at();
     if(a['kill-ms']===null){
      st.counters.polls++;
      if(now-lastScan>=SCAN_MS){lastScan=now;try{for(const p of dummies())if(!known.some(d=>d.pawn===p)&&known.length<8)known.push({pawn:p,index:known.length,hp:null});}catch(e){st.counters['scan-errors']++;fail('scan',e);}}
      for(const d of known){
       let hp=null;try{hp=d.pawn.AvatarState.getHealth();}catch(e){st.counters['poll-errors']++;continue;}
       if(typeof hp!=='number')continue;
       if(typeof d.hp==='number'&&d.hp>0&&hp<=0){a['kill-ms']=now;a['kill-dummy']=d.index;break;}
       d.hp=hp;
      }
      if(a['kill-ms']===null)return;
     }
     while(a.next<KILL_OFFSETS.length&&now-a['kill-ms']>=KILL_OFFSETS[a.next]){
      const off=KILL_OFFSETS[a.next];a.next++;
      const r=st.take('kill+'+off);r['after-kill-ms']=now-a['kill-ms'];st.keep(r,st['kill-readings']);
     }
     if(a.next>=KILL_OFFSETS.length)end('kill readings taken');
    }catch(e){
     fail('tick',e);
     try{st.counters['tick-errors']++;if(st.counters['tick-errors']>=MAX_TICK_ERRORS)end('the range check failed');}catch(x){if(timer!==null){try{clearInterval(timer);}catch(y){}timer=null;}}
    }
   };
   st.startArm=function(){
    const a=st.arm;
    if(a.active)return {armed:false,'already-armed':true};
    if(a.started!==null)return {armed:false,'armed-before':true,why:a.why};
    a.active=true;a.started=at();
    lastScan=-1e9;
    tick();
    if(a.active)timer=setInterval(()=>{try{tick();}catch(e){try{if(timer!==null){clearInterval(timer);timer=null;}st.arm.active=false;st.arm.why='tick threw';}catch(x){}}},POLL_MS);
    return {armed:a.active,why:a.why,'dummies-seen':known.length,'poll-ms':POLL_MS,'limit-ms':LIMIT_MS,'kill-offsets':KILL_OFFSETS.slice()};
   };
   st.dispose=function(why){return end(why||'disposed');};
   st.armState=function(){const a=st.arm;return {active:a.active,why:a.why,started:a.started,ended:a.ended,'kill-ms':a['kill-ms'],'kill-dummy':a['kill-dummy'],'kill-readings':st['kill-readings'].length};};
   st.report=function(){return {version:VERSION,at:at(),arm:st.armState(),counters:Object.assign({},st.counters),errors:st.errors.slice()};};
   global.killFacts=st;
  }
  // Under MAX_REPLY characters: the oldest kept readings go first (counted), then the kill readings.
  const fit=out=>{
   let s=say(out);
   if(s.length>MAX_REPLY&&Array.isArray(out.readings)){let omitted=0;while(out.readings.length&&s.length>MAX_REPLY){out.readings.shift();omitted++;out['readings-omitted']=omitted;s=say(out);}}
   if(s.length>MAX_REPLY&&out['kill-readings']){out['kill-readings']='trimmed: send report';s=say(out);}
   if(s.length>MAX_REPLY)s=say({word,error:'reply too long',length:s.length});
   return s;
  };
  if(word==='read'){const r=st.take('read');st.keep(r);return fit({word,reading:r,arm:st.armState(),'kill-readings':st['kill-readings'].slice(),report:st.report()});}
  if(word==='arm'){const a=st.startArm();return say(Object.assign({word},a,{report:st.report()}));}
  if(word==='report')return fit({word,report:st.report(),readings:st.readings.slice(),'kill-readings':st['kill-readings'].slice()});
  if(word==='stop'){const stopped=st.dispose('stopped by the stage');const report=st.report();global.killFacts=undefined;return say({word,stopped,removed:global.killFacts===undefined,report});}
  return say({word,error:'unknown word',words:['read','arm','report','stop']});
 }catch(e){
  return say({word,error:text(e).slice(0,200)});
 }
})();
