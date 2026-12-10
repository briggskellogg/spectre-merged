// PROBE, for an unattended test session only (three bodies, stage 0: the reading
// run on today's two-body build). Not part of any build and not a step of the
// range setup. It reads; it presses nothing, calls no setter, adds no listener,
// starts no timer and changes no rule, binding or saved setting. "Reads" means
// it calls the game's getters. For the getters the game's own script calls
// (listed below) that is what the game does all the time. The word 'slots' is
// different: it reads members nobody has read from script before. It reads them
// only through the engine's own getters (reflected members) and as plain fields;
// a getter written in the game's script is counted and never run. That an engine
// getter only hands out the stored value is INFERRED from how reflected members
// behave, not shown for every member, so 'slots' stays last in a session.
// An engine getter is told by Function.prototype.toString.call(getter) holding
// '[native code]' (the getter's own toString is never asked: a script getter could
// bring one). A bound function or a Proxy of a function would pass that test too;
// the bundle defines no property with a bound getter and its only two 'new Proxy'
// are MobX's (READ), so that case is not expected, not excluded.
// One level down, 'slots' goes only into values handed out by an engine getter,
// never into a plain field of the player state: a plain field can hold a script
// object (a MobX Proxy, for example), and listing or reading its members would run
// that object's own traps. So no script of the game's runs in 'slots'.
// Design: tools/pending/three-body/design.md, "Stage 0" and "Second reading".
// Terms: tools/pending/three-body/stage0/terms.md. Reader: tools/read-three-body-stage0.py.
//
// The only thing it keeps is its own note global.threeBodyFacts (the previous
// reading of the next body, with its time), so that a second 'read' a moment
// later can say whether the game's answer stayed the same.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   read      (default) the numbers, the player's bodies, the next body read at
//             the start and the end of this call and compared with the previous
//             call, every other player state with its bodies, every player pawn
//             in the world, the loadout arrays, the HUD's stores, the team colour
//   members   the player state's member names along its prototype chain: counts,
//             every name that contains NextAvatar or Uncontrolled with its kind,
//             and look-ups of a few full names. A function is never called here.
//             An accessor that matches is read once to say what kind of value it
//             holds. The two search words are written plainly, like every other
//             name in this file: if the engine rewrites one of them, the search
//             is for what it became ('needles' in the reply says so). Nothing
//             is done to get around the engine's rewriting of names.
//   slots     LAST IN A SESSION. Reads every accessor of the player state once
//             (and, one level down, of the structs and objects its ENGINE GETTERS
//             hand out: not actors, not components, not plain fields' values;
//             2.5 s in all, checked at every name and every read; one read has no
//             bound of its own) and names those whose value is the
//             next body's avatar state, the next body, the active avatar state
//             or the body in control, with whether the descriptor has a setter;
//             and, apart ('id-matches'), number members equal to the next
//             body's avatar id (the id is an integer inside a struct, bundle
//             8246-8248; a small number can be equal by chance, so these are
//             hints only). Nothing is set. Only the engine's own getters are
//             read; getters written in script are counted ('script-getters-
//             left-alone') and not run. It reads members nobody has read
//             before, so it goes last: if the engine objects to one, the
//             session has its other readings already.
//
// What the game itself offers and this probe uses (bundle = runtime/inspected-
// assets/Spectre/Content/ScriptBundles/shipping-bundle.js):
//   game mode fields MaxAvatarsPerPlayer, InitialAvatarsPerPlayer     52007-52009
//   LibScript.GetGameStateIfExists().GetMaxAvatarsPerPlayer()          80591-80596
//   playerState.AvatarStates, avatarState.getPawn(), getAvatarId()     8246-8256, 8504-8512
//   playerState.GetPrimaryAvatarStateHandle().AvatarHandle             183323
//   playerState.GetNextUncontrolledAvatar()                            16729, 19709
//   playerState.getPlayerLoadoutState(): builds a new record from      80564-80585
//     getters, stores nothing (the stored one is InitialLoadoutState, 80610)
//   the HUD's stores: the game makes them reachable itself as
//     global.debug.MobXStore (183706, _makeGlobal 197080-197090);
//     .players is the map of player stores (183681-183683), each with
//     owner, avatarStates (a map), activeAvatar, primaryAvatar (183287-183334)
//   LibScript.GetAbilityTeamColor(team, null)                          71361-71368
//
// A reading that fails becomes the text 'ERROR: ...' in its own field and never
// a throw. Labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');
 global.scriptStageWord='';
 const began=Date.now(),MAX_REPLY=44000,LIMIT_MS=2500;
 const out={probe:'three-body-facts',version:1,word:word,'read-only':true};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const text=(o,n)=>o===undefined?undefined:(o===null?null:String(o).slice(0,n||110));
 const shown=v=>failed(v)?v:text(v);
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const list=v=>Array.from(v);
 const within=()=>Date.now()-began<=LIMIT_MS;
 const col=c=>{if(c===null||c===undefined)return c;if(typeof c.R!=='number')throw Error('not a colour: '+String(c).slice(0,60));return {r:r3(c.R),g:r3(c.G),b:r3(c.B),a:r3(c.A)};};
 // Nothing of the engine's goes into a reply as an object: its own serialiser could write the whole thing out.
 const clean=(v,d)=>{
  if(v===null||typeof v!=='object')return v;
  let engine=false;
  try{engine=typeof v.toJSON==='function';}catch(e){engine=true;}
  if(engine||d>12)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,80);
  if(Array.isArray(v))return v.map(x=>clean(x,d+1));
  const o={};
  for(const k of Object.keys(v))o[k]=clean(v[k],d+1);
  return o;
 };
 const finish=()=>{
  out['elapsed-ms']=Date.now()-began;
  let s;
  try{s=JSON.stringify(clean(out,0));}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  if(word==='read')readAll(pc);
  else if(word==='members')out.members=members(pc);
  else if(word==='slots')out.slots=slots(pc);
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 // ---- read
 function readAll(pc){
  const ps=pc.PlayerState;
  const gm=q(()=>LibGameplay.GetGameMode(GWorld)),gs=q(()=>LibGameplay.GetGameState(GWorld));
  const M=failed(gm)?null:gm,S=failed(gs)?null:gs;
  out.at=Date.now();
  out.level=q(()=>text(LibGameplay.GetCurrentLevelName(GWorld,true)));
  out.mode={object:shown(gm),'class-name':q(()=>text(M.GetClass())),
   'max-avatars-per-player':q(()=>M.MaxAvatarsPerPlayer),
   'initial-avatars-per-player':q(()=>M.InitialAvatarsPerPlayer),
   'can-recycle-existing-avatars':q(()=>M.bCanRecycleExistingAvatars),
   'options-string':q(()=>text(M.OptionsString,300)),
   'max-players-per-team':q(()=>M.MaxPlayersPerTeam)};
  out['game-state']={object:shown(gs),
   'max-avatars-per-player':q(()=>S.GetMaxAvatarsPerPlayer()),
   'max-avatars-by-script-reader':q(()=>LibScript.GetGameStateIfExists().GetMaxAvatarsPerPlayer()),
   'player-array':q(()=>S.PlayerArray.length)};

  // The next body, first reading: before anything else is asked of the player state.
  const next1=q(()=>ps.GetNextUncontrolledAvatar());
  const control=q(()=>pc.K2_GetPawn()),CP=failed(control)?null:control;
  const primaryId=q(()=>ps.GetPrimaryAvatarStateHandle().AvatarHandle);
  const primaryState=q(()=>ps.GetPrimaryAvatarState()),activeState=q(()=>ps.GetActiveAvatar());
  const states=q(()=>list(ps.AvatarStates));
  // who: the owner's primary avatar id, active avatar state and next body, each a value or an error text.
  const body=(st,i,who,full)=>{
   const pawn=q(()=>st.getPawn()),P=failed(pawn)?null:pawn;
   const b={index:i,'avatar-state':q(()=>text(st)),'avatar-id':q(()=>st.getAvatarId()),pawn:shown(pawn),
    alive:P?q(()=>P.IsAlive()):null,hidden:P?q(()=>P.bHidden):null,
    primary:failed(who.primaryId)?who.primaryId:q(()=>st.getAvatarId()===who.primaryId),
    'is-active-state':failed(who.active)?who.active:st===who.active,
    'state-active':q(()=>st.IsAvatarStateActive()),
    'is-next':failed(who.next)?who.next:(!!P&&P===who.next),
    controller:P?q(()=>text(P.GetController())):null};
   if(full){
    b['is-primary-state']=failed(primaryState)?primaryState:st===primaryState;
    b['in-control']=!!P&&P===CP;
    b.health=q(()=>r3(st.getHealth()));
    b.position=P?q(()=>{const v=P.K2_GetActorLocation();return [Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];}):null;
    b.hand=P?q(()=>text(P.GetPrimaryEquippedItem())):null;
   }
   return b;
  };
  const player={object:q(()=>text(ps)),team:q(()=>ps.GetTeamNum()),
   'avatar-states':failed(states)?states:states.length,
   'avatar-states-by-getter':q(()=>ps.GetAvatarStates().length),
   'valid-avatar-states':q(()=>ps.getValidAvatarStates().length),
   'alive-count':q(()=>ps.NumAvatarStatesAlive()),
   'primary-avatar-id':primaryId,'primary-avatar-state':shown(primaryState),
   'active-avatar-state':shown(activeState),'in-control':shown(control),
   bodies:failed(states)?states:states.slice(0,8).map((st,i)=>body(st,i,{primaryId:primaryId,active:activeState,next:next1},true)),
   'redeploy-actor':q(()=>text(ps.GetActiveRedeployActor())),
   'redeploy-in-progress':q(()=>ps.IsRedeployInProgress())};
  const indexOf=flag=>Array.isArray(player.bodies)?player.bodies.findIndex(b=>b[flag]===true):null;
  player['in-control-index']=indexOf('in-control');
  out.player=player;

  // Every other player state: those the game state lists, and the owner of every player pawn in the world.
  const others=[];
  const add=s=>{if(s&&s!==ps&&others.indexOf(s)<0&&others.length<8)others.push(s);};
  const arr=q(()=>list(S.PlayerArray));
  if(!failed(arr))arr.forEach(add);
  const pawns=q(()=>list(LibGameplay.GetAllActorsOfClass(GWorld,ASpectrePlayerPawn).OutActors));
  const owners=[];
  if(!failed(pawns))for(const p of pawns.slice(0,16)){let o=null;try{o=p.GetOwningPlayerState();}catch(e){o=null;}owners.push(o||null);add(o);}
  out['world-pawns']=failed(pawns)?pawns:{count:pawns.length,rows:pawns.slice(0,16).map((p,i)=>({pawn:q(()=>text(p)),owner:text(owners[i]),
   'local-player':owners[i]===ps,alive:q(()=>p.IsAlive()),hidden:q(()=>p.bHidden)}))};
  // The loadout arrays: the stored record, and the one the game's own builder makes now (it stores nothing).
  const lengths=get=>({'primary-weapons':q(()=>get().AvatarPrimaryWeapons.length),
   'secondary-weapons':q(()=>get().AvatarSecondaryWeapons.length),armor:q(()=>get().AvatarArmor.length)});
  const loadoutOf=state=>{const built=q(()=>state.getPlayerLoadoutState());
   return {stored:lengths(()=>state.InitialLoadoutState),built:failed(built)?built:lengths(()=>built)};};
  out.others=others.map(s=>{
   const sts=q(()=>list(s.AvatarStates));
   const who={primaryId:q(()=>s.GetPrimaryAvatarStateHandle().AvatarHandle),active:q(()=>s.GetActiveAvatar()),next:q(()=>s.GetNextUncontrolledAvatar())};
   const bodies=failed(sts)?sts:sts.slice(0,8).map((st,i)=>body(st,i,who,false));
   const count=test=>Array.isArray(bodies)?bodies.filter(test).length:null;
   const at=flag=>Array.isArray(bodies)?bodies.findIndex(b=>b[flag]===true):null;
   return {object:q(()=>text(s)),bot:q(()=>s.bIsABot),team:q(()=>s.GetTeamNum()),
    'primary-avatar-id':who.primaryId,'primary-index':at('primary'),
    'active-avatar-state':shown(who.active),'active-index':at('is-active-state'),
    loadout:loadoutOf(s),
    'in-player-array':failed(arr)?arr:arr.indexOf(s)>=0,
    'avatar-states':failed(sts)?sts:sts.length,
    'avatar-states-by-getter':q(()=>s.GetAvatarStates().length),
    'alive-count':q(()=>s.NumAvatarStatesAlive()),
    pawns:count(b=>typeof b.pawn==='string'&&!failed(b.pawn)),
    'live-pawns':count(b=>b.alive===true),'hidden-pawns':count(b=>b.hidden===true),
    'world-pawns-owned':owners.filter(o=>o===s).length,
    next:q(()=>text(s.GetNextUncontrolledAvatar())),
    bodies:bodies};
  });
  out['others-count']=others.length;

  // The built record has one entry per valid avatar state by construction (bundle 80564-80572): only the
  // stored one can disagree with the number of bodies.
  out.loadout=loadoutOf(ps);

  // The HUD's stores, through the global the game itself makes.
  out.hud=(()=>{
   const h={route:'global.debug.MobXStore.players','debug-kind':typeof global.debug};
   const store=q(()=>global.debug.MobXStore);
   h['store-kind']=failed(store)?store:typeof store;
   const rows=q(()=>list(store.players.values()));
   if(failed(rows)){h.players=rows;h['local-avatar-stores']=rows;return h;}
   h.players=rows.length;
   h.rows=rows.slice(0,8).map(row=>({owner:q(()=>text(row.owner)),'is-local-player':q(()=>row.owner===ps),
    'avatar-stores':q(()=>row.avatarStates.size),
    'active-avatar-id':q(()=>row.activeAvatar?row.activeAvatar.avatarId:null),
    'primary-avatar-id':q(()=>row.primaryAvatar?row.primaryAvatar.avatarId:null)}));
   const mine=h.rows.find(r=>r['is-local-player']===true);
   const none='ERROR: no player store whose owner is the local player state';
   h['local-avatar-stores']=mine?mine['avatar-stores']:none;
   h['local-active-avatar-id']=mine?mine['active-avatar-id']:none;
   h['local-primary-avatar-id']=mine?mine['primary-avatar-id']:none;
   h['all-avatar-stores']=q(()=>store.avatars.size);
   return h;
  })();

  out.colour={team:q(()=>ps.GetTeamNum()),
   'ability-team-colour':q(()=>col(LibScript.GetAbilityTeamColor(ps.GetTeamNum(),null))),
   'is-client':q(()=>global._IS_CLIENT)};

  // The next body, second reading, at the end of this call; and the previous call's answer.
  const next2=q(()=>ps.GetNextUncontrolledAvatar());
  const n1=shown(next1),n2=shown(next2);
  const memo=global.threeBodyFacts||(global.threeBodyFacts={});
  player.next={first:n1,second:n2,same:n1===n2,'body-index':indexOf('is-next'),
   earlier:memo.next?{value:memo.next.value,'ms-ago':Date.now()-memo.next.at,same:memo.next.value===n1,
    'in-control-then':memo.next.control,'in-control-same':memo.next.control===shown(control)}:null,
   'update-kind':q(()=>typeof ps.UpdateNextAvatarState),
   'possess-kind':q(()=>typeof ps.TryPossessOtherPawn)};
  memo.next={value:n1,at:Date.now(),control:shown(control)};
 }

 // ---- members: names and kinds; a function is never called
 function chain(object,key){
  let current=object,depth=0;
  while(current&&current!==Object.prototype&&depth<14){
   let d=null;
   try{d=Object.getOwnPropertyDescriptor(current,key);}catch(e){d=null;}
   if(d)return {d:d,level:depth};
   try{current=Object.getPrototypeOf(current);}catch(e){break;}
   depth++;
  }
  return null;
 }
 function kindOf(d){return !d?'unreadable':((d.get||d.set)?'accessor':(typeof d.value==='function'?'function':'value'));}
 // Is the getter the engine's own (a reflected member: reading it hands out the stored value and runs no
 // script)? Seen from its text alone; the getter is not called for this. A getter written in the game's
 // script is never read by 'members' or 'slots': what it does besides answering is not known.
 function engineGetter(d){try{return !!d&&typeof d.get==='function'&&Function.prototype.toString.call(d.get).indexOf('[native code]')>=0;}catch(e){return false;}}
 function notRead(){return 'a getter written in script: not read';}
 function valueKind(object,key){
  return q(()=>{const v=object[key];if(v===undefined)return 'undefined';if(v===null)return 'null';
   if(Array.isArray(v))return 'array of '+v.length;if(typeof v==='object')return 'object '+String(v).slice(0,90);
   if(typeof v==='function')return 'function';return typeof v+' '+String(v).slice(0,40);});
 }
 function members(pc){
  const ps=pc.PlayerState;
  // Written plainly, as every name here is. Should the engine rewrite one, the search is for what it became.
  const needles=['NextAvatar','Uncontrolled'];
  const res={object:q(()=>text(ps)),levels:0,names:0,functions:0,accessors:0,'engine-getters':0,'script-getters':0,values:0,plain:0,rewritten:0,matches:[],truncated:false,
   needles:needles.map(n=>({characters:n.length,'rewritten-by-the-engine':String(n).charAt(0)==='^'})),
   note:'a name the engine rewrites (it begins with ^) cannot be found by a part of its plain name; the look-ups below ask for full names'};
  const seen=new Set();
  let current=ps,depth=0;
  while(current&&current!==Object.prototype&&depth<14){
   let names=[];
   try{names=Object.getOwnPropertyNames(current);}catch(e){res.error=bad(e);break;}
   for(const key of names){
    if(seen.has(key)||key==='constructor')continue;
    if(seen.size>=6000||!within()){res.truncated=true;break;}
    seen.add(key);
    let d=null;
    try{d=Object.getOwnPropertyDescriptor(current,key);}catch(e){d=null;}
    const kind=kindOf(d);
    res.names++;
    if(kind==='function')res.functions++;else if(kind==='accessor')res.accessors++;else res.values++;
    if(kind==='accessor'&&d&&typeof d.get==='function'){if(engineGetter(d))res['engine-getters']++;else res['script-getters']++;}
    if(String(key).charAt(0)==='^')res.rewritten++;else res.plain++;
    if(needles.some(n=>String(key).indexOf(n)>=0)&&res.matches.length<40){
     const row={key:String(key).slice(0,90),kind:kind,level:depth,'has-setter':!!(d&&typeof d.set==='function')};
     if(kind==='accessor'){row['engine-getter']=engineGetter(d);row.holds=row['engine-getter']?valueKind(ps,key):notRead();}
     res.matches.push(row);
    }
   }
   if(res.truncated)break;
   try{current=Object.getPrototypeOf(current);}catch(e){break;}
   depth++;
  }
  res.levels=depth;
  // Full names asked for directly. They are look-up guesses, not claimed members: the engine
  // rewrites a name it knows, so 'spelled' shows what the name became in this text.
  const asked=[['update-next','UpdateNextAvatarState'],['get-next-uncontrolled','GetNextUncontrolledAvatar'],
   ['possess-other','TryPossessOtherPawn'],['next-state-field','NextAvatarState'],['next-uncontrolled-field','NextUncontrolledAvatar'],
   ['next-field','NextAvatar'],['next-uncontrolled-state-field','NextUncontrolledAvatarState'],
   ['active-field','ActiveAvatar'],['states-field','AvatarStates'],['redeploy-actor-setter','SetActiveRedeployActor']];
  res.lookups=asked.map(pair=>{
   const found=chain(ps,pair[1]);
   const row={label:pair[0],spelled:String(pair[1]).slice(0,60),kind:found?kindOf(found.d):'absent',level:found?found.level:null,
    'has-setter':!!(found&&typeof found.d.set==='function')};
   if(found&&row.kind==='accessor'){row['engine-getter']=engineGetter(found.d);row.holds=row['engine-getter']?valueKind(ps,pair[1]):notRead();}
   return row;
  });
  return res;
 }

 // ---- slots: which members hold the next body (read once each, nothing set)
 function accessors(object,cap){
  const found=[],seen=new Set();
  let current=object,depth=0,cut=false,left=0;
  while(current&&current!==Object.prototype&&depth<14&&!cut){
   let names=[];
   try{names=Object.getOwnPropertyNames(current);}catch(e){break;}
   for(const key of names){
    if(seen.has(key)||key==='constructor')continue;
    if(!within()){cut=true;break;}
    seen.add(key);
    let d=null;
    try{d=Object.getOwnPropertyDescriptor(current,key);}catch(e){d=null;}
    if(!d)continue;
    const accessor=!!(d.get||d.set);
    // Only the engine's own getters are read; a getter written in script is counted and left alone.
    if(accessor&&!engineGetter(d)){left++;continue;}
    // Plain data members count too (a script-side field, or a struct's own fields); functions never.
    if(!accessor&&(typeof d.value==='function'||d.value===undefined))continue;
    if(found.length>=cap){cut=true;break;}
    found.push([key,accessor?typeof d.set==='function':d.writable===true,depth,accessor]);
   }
   if(cut)break;
   try{current=Object.getPrototypeOf(current);}catch(e){break;}
   depth++;
  }
  return {found:found,cut:cut,left:left};
 }
 function slots(pc){
  const ps=pc.PlayerState;
  const nextPawn=q(()=>ps.GetNextUncontrolledAvatar()),NP=failed(nextPawn)?null:nextPawn;
  const nextState=NP?q(()=>NP.AvatarState):null,NS=failed(nextState)?null:nextState;
  const control=q(()=>pc.K2_GetPawn()),CP=failed(control)?null:control;
  const active=q(()=>ps.GetActiveAvatar()),AS=failed(active)?null:active;
  const targets=[['next-avatar-state',NS],['next-pawn',NP],['active-avatar-state',AS],['pawn-in-control',CP]].filter(t=>t[1]!==null&&t[1]!==undefined);
  const which=v=>{for(const t of targets)if(v===t[1])return t[0];return null;};
  const nextId=NS?q(()=>NS.getAvatarId()):null,NID=typeof nextId==='number'?nextId:null;
  const res={'next-pawn':shown(nextPawn),'next-avatar-state':shown(nextState),'next-avatar-id':nextId,'pawn-in-control':shown(control),'active-avatar-state':shown(active),
   evaluated:0,'read-errors':0,'script-getters-left-alone':0,'plain-objects-not-entered':0,matches:[],'id-matches':[],'id-matches-total':0,holders:0,'holders-not-read':[],truncated:false,
   'id-note':'id-matches are number members equal to the next body\'s avatar id; a number can be equal by chance'};
  if(!NP){res.error='ERROR: no next body to look for';return res;}
  const match=(path,key,setter,equals,level,inner)=>{if(res.matches.length<60)res.matches.push({path:String(path).slice(0,160),
   plain:String(path).indexOf('^')<0,'has-setter':setter,equals:equals,level:level,inside:inner});};
  const scan=(object,prefix,cap,deeper)=>{
   const got=accessors(object,cap);
   if(got.cut)res.truncated=true;
   res['script-getters-left-alone']+=got.left;
   const later=[];
   for(const entry of got.found){
    if(!within()){res.truncated=true;break;}
    const key=entry[0];
    let v;
    try{v=object[key];}catch(e){res['read-errors']++;continue;}
    res.evaluated++;
    if(typeof v==='number'&&NID!==null&&v===NID){
     res['id-matches-total']++;
     if(res['id-matches'].length<40)res['id-matches'].push({path:String(prefix+key).slice(0,160),plain:String(prefix+key).indexOf('^')<0,
      'has-setter':entry[1],inside:deeper?'player-state':'held-object'});
     continue;
    }
    if(v===null||v===undefined||typeof v!=='object')continue;
    const w=which(v);
    if(w){match(prefix+key,key,entry[1],w,entry[2],deeper?'player-state':'held-object');continue;}
    if(Array.isArray(v)){for(let i=0;i<v.length&&i<16;i++){const e=which(v[i]);if(e)match(prefix+key+'['+i+']',key,entry[1],e,entry[2],'array');}continue;}
    if(!deeper)continue;
    // One level down: only what an engine getter handed out (entry[3]), never a plain field's value, which may be
    // a script object with traps of its own. Actors and components are left alone.
    if(entry[3]!==true){res['plain-objects-not-entered']++;continue;}
    let actor=true;
    try{actor=typeof v.K2_GetActorLocation==='function'||typeof v.GetOwner==='function'||typeof v.K2_GetComponentLocation==='function';}catch(e){actor=true;}
    if(!actor)later.push([key,v]);
   }
   return later;
  };
  const later=scan(ps,'',700,true);
  for(const pair of later){
   if(res.holders>=40||!within()){res.truncated=true;if(res['holders-not-read'].length<30)res['holders-not-read'].push(String(pair[0]).slice(0,60));continue;}
   res.holders++;
   scan(pair[1],pair[0]+'.',120,false);
  }
  return res;
 }
})();
