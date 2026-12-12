// PROBE, for an unattended test session only: the class session abil3 (Pinnacle and Morrgen measured to the end,
// Monark's two open points); terms: tools/pending/abilities/abil3/terms.md. Not part of any build and not a step of
// the range setup. It presses ORIGINAL ACTIONS BY NAME through the engine's test input and turns the view, so it must
// never run with a player at the controls. A copy of mod/probe/ability-measure2-run.js (abil2a/abil2b, which ran
// complete on v68 on 2026-12-12), changed only where the abil3 trials need it:
//   1. per projectile the first 20 ms tick at rest (speed under 1 cm/s) and its place ('rest-at'), and on the first
//      Splinter child the script's own fields (ExplosionTimeAfterProjectileRest and the damage constants, read as
//      bExploded is read: a field of the live projectile, shipping-bundle.js 68474-68568);
//   2. pictures every 100 ms from the first Splinter child to 1 s after the last explosion ('burst'), and pictures at
//      100, 500 and 1500 ms after the first explosion of the use ('boom', Flash Grenade);
//   3. 'hold' uses: the slot key held (Adrena-Link, bundle 17677: its release exits the heal): held to the end, or
//      released 1 s after the heal state (ApplyAdrenaline) or the heal tag is first read; 'alt' uses: AltFire alone
//      (the underhand throw, bundle 10826-10840, 13001-13046);
//   4. the other body (the player state's getAvatarPawns, as mod/restore-local-siphon-wave.js reads it): place and
//      tags; the redeploy machine (ps.RedeploySM.GetCurrentStateName, IsRedeployInProgress, GetActiveRedeployActor,
//      as mod/probe/through-gate.js 61 reads them); our own steps' reports (Hidden Grasp, Siphon Wave, the general
//      explosion step, the grenade factory) before and after a use, as values only;
//   5. Hidden Grasp's trap: its machine state, radius decal, slow capsule, radii, mesh, health, at each moment
//      (bundle 11844-11882, 11950-11975); every new actor's full name, owner and hidden flag (the Proxy actors);
//   6. tags (and, for Meltdown, the dummy's health) every 20 ms where a duration is the reading; the press marks in
//      the sound recording carry the use's name; the Hex section shot of abil2 is left out (no abil3 use has one).
// Reads only, apart from the view, the presses and the pictures; it calls no setter but the aim, binds no listener,
// spawns nothing and writes no health. Words (global.scriptStageWord): use-<ability>, fresh-dummy-<ability>,
// collect-<n> (1 to 4), state, stop, abilities. Reply labels are lower-case and hyphenated: the engine rewrites
// reflected names in script text, string literals included; class names are therefore given as character codes.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const NAME='ability-measure3-run',VERSION=3,MAX_REPLY=44000,PAGE=24000,PAGE_ESCAPED=34000,GROUP=4000,PIECE_MAX=20000,MAX_PAGES=4;
 const TICK_MS=20,SLOW_EVERY=5,CENSUS_MS=250,TRACK_SAMPLE_MS=500,KIT_WAIT_MS=4000,KIT_POLL_MS=250,LEFT_WAIT_MS=4000,LEFT_POLL_MS=250;
 const FACING_LIMIT_DEG=3,STAND_MIN_CM=150,STAND_MAX_CM=700,HARD_EXTRA_MS=6000,PAST_CM=150;
 const SHOT_DAMAGE=26,FULL_DUMMY=150,FRESH_EVERY_MS=700,FRESH_MAX_SHOTS=8,FRESH_DEADLINE_MS=9000;
 const MAX_PROJECTILES=12,MAX_ROWS=220,MAX_TRACKED=30,MAX_EXAMINED=6,MAX_COMPONENTS=8,MAX_CHANGES=120,MAX_ERRORS=40;
 const REST_SPEED=1,BURST_GAP=100,BURST_TAIL=1000,BURST_MAX=45,HOLD_AFTER=1000,HOLD_FALLBACK=4000,HOLD_NONE_MS=300,MAX_TAG_CHANGES=200;
 const VIS=3,LEFT=['Fire','AbilityConfirm'];
 const C=a=>String.fromCharCode.apply(null,a);
 const SUB=C([83,117,98,80,114,111,106,101,99,116,105,108,101]),APPLY=C([65,112,112,108,121,65,100,114,101,110,97,108,105,110,101]),HEAL_TAG=C([65,100,114,101,110,97,108,105,110,101,46,72,101,97,108,105,110,103]);
 const SLOT_ACTION={primary:'PrimaryEquipment',secondary:'SecondaryEquipment',tertiary:'TertiaryEquipment'};
 const MACHINES=['ThrowSM','ThrowProjectileSM','AbilitySM','AbilityStateMachine','AdrenalineSM','SiphonWaveSM','StateMachine','ActivateableSM','ActorSM','WallSM','BarrierSM','IceBlockSM','PlaceSM','ProjectileSM','SplinterSpawnerStateMachine','SmokerStateMachine'];
 // left: true (slot key, then Fire and AbilityConfirm), false (slot key alone), 'alt' (slot key, then AltFire alone),
 // 'hold' (slot key held). x: fresh (a damage reading: full dummy), thin ([n, r]), burst, boom, hold ('full'|'early'),
 // other (the other body), every (tags every tick), hp (the dummy's health every tick), trap, step ('grasp'|'siphon'|
 // 'explosion'), redeploy, fields (the first Splinter child's script fields).
 const A=(slot,item,aim,left,kind,moments,window,shot,x)=>({slot,item,aim,left,kind,moments,window,shot,x:x||{}});
 const ABILITIES={
  'splinter-grenade':A('primary',[66,80,95,83,111,108,100,105,101,114,95,83,112,108,105,110,116,101,114,71,114,101,110,97,100,101,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'thrown',[1100,2400,5000],7000,0,{fresh:true,thin:[2,30],burst:true,fields:true}),
  'flash-front':A('tertiary',[66,80,95,83,111,108,100,105,101,114,95,70,108,97,115,104,71,114,101,110,97,100,101,95,69,113,117,105,112,109,101,110,116,95,67],'dummy-front-200',true,'thrown',[500,3000,6000],7000,0,{boom:[100,500,1500],every:true}),
  'flash-back':A('tertiary',[66,80,95,83,111,108,100,105,101,114,95,70,108,97,115,104,71,114,101,110,97,100,101,95,69,113,117,105,112,109,101,110,116,95,67],'dummy-back-200',true,'thrown',[500,3000,6000],7000,0,{boom:[100,500,1500],every:true}),
  'adrena-full':A('secondary',[66,80,95,83,111,108,100,105,101,114,95,83,116,105,109,95,69,113,117,105,112,109,101,110,116,95,79,102,102,104,97,110,100,95,67],'dummy','hold','held',[1000,3000,6000,10000,13500],15000,0,{hold:'full',other:true,every:true}),
  'adrena-early':A('secondary',[66,80,95,83,111,108,100,105,101,114,95,83,116,105,109,95,69,113,117,105,112,109,101,110,116,95,79,102,102,104,97,110,100,95,67],'dummy','hold','held',[1000,2500,4500],6000,0,{hold:'early',other:true,every:true}),
  'meltdown':A('secondary',[66,80,95,65,114,101,97,67,111,110,116,114,111,108,95,83,101,99,111,110,100,97,114,121,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-30',true,'thrown',[1500,4000],20000,0,{fresh:true,hp:true}),
  'hidden-grasp':A('tertiary',[66,80,95,65,114,101,97,67,111,110,116,114,111,108,95,84,101,114,116,105,97,114,121,95,68,117,97,108,105,116,121,95,83,108,111,119,84,114,97,112,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-150',true,'thrown',[500,3000,11000,13500],15000,0,{trap:true,step:'grasp'}),
  'siphon-wave':A('tertiary',[66,80,95,83,105,112,104,111,110,87,97,118,101,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',true,'thrown',[300,800,1600,3000],5000,0,{step:'siphon',other:true}),
  'forcefield':A('primary',[66,80,95,70,111,114,99,101,102,105,101,108,100,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',false,'wall',[500,2000,4000,6500,10000,20000],21000,0),
  'smoke-underhand':A('primary',[66,80,95,65,114,101,97,67,111,110,116,114,111,108,95,86,105,115,105,111,110,66,108,111,99,107,101,114,95,69,113,117,105,112,109,101,110,116,95,67],'floor-beyond-60','alt','thrown',[1500,4000,8000],16000,0,{step:'explosion',redeploy:true,other:true})
 };
 const out={probe:NAME,version:VERSION,word};
 const st=global.abilityMeasure3||(global.abilityMeasure3={serial:0,run:null,fresh:null,lastUse:null,history:[],left:[]});
 try{
  let m;
  if(word==='state'){stateInto(out);}
  else if(word==='abilities'){out.abilities=tableOf();}
  else if(word==='stop'){
   const run=st.run;
   if(run&&!run.rec.done){run.finish('stopped-from-outside');out.stopped=true;}else out.stopped=false;
   if(st.fresh&&!st.fresh.done){st.fresh.end('stopped-from-outside');out['fresh-stopped']=true;}
   out['still-held']=(run?run.held.slice():[]).concat(st.fresh?st.fresh.held.slice():[]);
   stateInto(out);
  }
  else if((m=/^use-([a-z-]+)$/.exec(word))!==null){Object.assign(out,begin(m[1]));}
  else if((m=/^fresh-dummy-([a-z-]+)$/.exec(word))!==null){Object.assign(out,fresh(m[1]));}
  else if((m=/^collect-([1-9])$/.exec(word))!==null){Object.assign(out,page(Number(m[1])));}
  else throw Error('unknown word');
 }catch(e){out.error='ERROR: '+String(e).slice(0,200);}
 let reply;
 try{reply=JSON.stringify(out);}catch(e){reply=JSON.stringify({probe:NAME,word,error:'ERROR: reply not serialisable: '+String(e).slice(0,100)});}
 if(reply.length>MAX_REPLY)reply=JSON.stringify({probe:NAME,word,error:'ERROR: reply exceeded bound','reply-characters':reply.length});
 return reply;

 // ---- shared ----
 function needOf(c){return (c.shot?2:0)*SHOT_DAMAGE;}
 function waitFor(c){
  const pre=c.shot?1900:600,leftDelay=c.left===true||c.left==='alt'?1100:0,need=needOf(c);
  return {pre,'left-delay':leftDelay,need,fresh:!!c.x.fresh,'stage-wait-s':Math.ceil((KIT_WAIT_MS+LEFT_WAIT_MS+pre+leftDelay+c.window+1500)/1000),
   'fresh-wait-s':need>0||c.x.fresh?Math.ceil((FRESH_DEADLINE_MS+1500)/1000):0};
 }
 function tableOf(){
  const t={};
  for(const k of Object.keys(ABILITIES))t[k]=configOf(ABILITIES[k]);
  return t;
 }
 function configOf(c){
  const x=c.x;
  return Object.assign({slot:c.slot,aim:c.aim,left:c.left,kind:c.kind,moments:c.moments.slice(),window:c.window,shot:c.shot,thin:x.thin||null,
   burst:!!x.burst,boom:x.boom||null,hold:x.hold||null,other:!!x.other,every:!!x.every,hp:!!x.hp,trap:!!x.trap,step:x.step||null,redeploy:!!x.redeploy,fields:!!x.fields},waitFor(c));
 }
 function stateInto(o){
  const run=st.run;
  o.running=!!(run&&!run.rec.done);
  o.current=run?{use:run.rec.use,serial:run.rec.serial,done:run.rec.done,ms:run.now(),steps:run.rec.steps.slice(-6)}:null;
  o.fresh=st.fresh?st.fresh.summary():null;
  o.history=st.history.slice(-30);
 }
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h;}
 function nuls(s){let n=0,first=-1;for(let i=0;i<s.length;i++)if(s.charCodeAt(i)===0){n++;if(first<0)first=i;}return [n,first];}
 function page(n){
  const run=st.run;
  if(!run)return {error:'ERROR: no use recorded in this script context'};
  const r={use:run.rec.use,serial:run.rec.serial,page:n,done:run.rec.done,format:'pieces-1'};
  if(!run.rec.done){r.error='ERROR: the use is still running';r.ms=run.now();r.steps=run.rec.steps.slice(-8);return r;}
  r.pages=run.pages.length;r['record-characters']=run.size;
  if(n>run.pages.length){r.beyond=true;r.chunk=null;return r;}
  const c=run.pages[n-1],z=nuls(c);
  r.chunk=c;r['page-characters']=run.lengths[n-1];r['page-hash']=run.hashes[n-1];
  r['hash-now']=hash(c);r['length-now']=c.length;r['nul-now']=z[0];r['nul-first']=z[1];
  return r;
 }
 function pendingKill(a){try{return UJavascriptLibrary.IsPendingKill(a);}catch(e){return true;}}
 function listOf(world,cls){return Array.from(LibGameplay.GetAllActorsOfClass(world,cls).OutActors);}
 function findDummyIn(world){
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const all=listOf(world,pawnClass).filter(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  if(all.length<2)return all[0]||null;
  // A killed dummy's body stays for a moment beside its replacement (run deathshow2): the dummy is the one with an avatar state and health.
  return all.find(a=>{try{return !!a.AvatarState&&a.AvatarState.getHealth()>0;}catch(e){return false;}})||all[0];
 }
 function hpOf(d){try{if(!d||!d.AvatarState)return null;const h=d.AvatarState.getHealth(),a=d.AvatarState.getArmor();return Number.isFinite(h)&&Number.isFinite(a)?h+a:null;}catch(e){return null;}}
 function sameObj(a,b){if(!a||!b)return false;if(a===b)return true;try{return String(a)===String(b);}catch(e){return false;}}
 function guardsOk(pc){
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('original standalone range required');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('original engine input test methods unavailable');
  return input;
 }
 function lookAt(body,pc,P){
  const E=body.GetActorEyesViewPoint().OutLocation;
  const rot=LibMath.FindLookAtRotation(E,FVector.makeVector(P.X,P.Y,P.Z));
  body.ForceViewRotation(rot);pc.SetControlRotation(rot);
 }

 // ---- a dummy that can take the next use's shots (the game's own routines only) ----
 function fresh(key){
  const cfg=ABILITIES[key];
  if(!cfg)throw Error('unknown ability');
  if(st.run&&!st.run.rec.done)throw Error('a use is still running');
  if(st.fresh&&!st.fresh.done)throw Error('a fresh-dummy step is still running');
  const pc=LocalRangeController,input=guardsOk(pc);
  const body=pc.K2_GetPawn();
  if(!body)throw Error('no possessed body');
  const world=GWorld,t0=Date.now(),need=needOf(cfg),full=!!cfg.x.fresh;
  const F={key,need,full,'started-at':t0,done:false,why:null,shots:0,'health-before':null,'health-after':null,'died-ms':null,'replaced-ms':null,steps:[],errors:[],held:[],timers:[]};
  const now=()=>Date.now()-t0;
  const step=l=>{if(F.steps.length<40)F.steps.push([now(),l]);};
  F.summary=()=>({key:F.key,need:F.need,full:F.full,done:F.done,why:F.why,shots:F.shots,'health-before':F['health-before'],'health-after':F['health-after'],'died-ms':F['died-ms'],'replaced-ms':F['replaced-ms'],steps:F.steps.slice(),errors:F.errors.slice(),'still-held':F.held.slice()});
  F.end=why=>{
   if(F.done)return;
   for(const id of F.timers)try{clearTimeout(id);}catch(e){}
   F.timers.length=0;
   for(const a of F.held.slice()){try{input(pc,a,1);F.held.splice(F.held.indexOf(a),1);step('release '+a);}catch(e){F.errors.push('release: '+String(e).slice(0,80));}}
   F.done=true;F.why=String(why).slice(0,80);
  };
  st.fresh=F;
  const d0=findDummyIn(world);
  const hp0=hpOf(d0);
  F['health-before']=hp0;
  if(typeof hp0==='number'&&(full?hp0>=FULL_DUMMY:hp0>need)){F.end('not-needed');return {fresh:F.summary()};}
  if(!d0){F.end('no-dummy');return {fresh:F.summary()};}
  if(typeof hp0!=='number'){F.end('health-unreadable');return {fresh:F.summary()};}
  const held=body.GetPrimaryEquippedItem();
  const av=body.AvatarState;
  const eq=[av.getPrimaryEquipment(),av.getSecondaryEquipment(),av.getTertiaryEquipment()];
  if(!held||eq.some(x=>sameObj(x,held))){F.end('no-weapon-in-hand');return {fresh:F.summary()};}
  const fguard=fn=>{
   if(F.done)return;
   try{
    if(pc.K2_GetPawn()!==body){F.end('body-changed');return;}
    if(GWorld!==world){F.end('world-changed');return;}
    fn();
   }catch(e){F.errors.push(now()+' '+String(e).slice(0,100));F.end('step-threw');}
  };
  const later=(ms,fn)=>F.timers.push(setTimeout(()=>fguard(fn),ms));
  const round=()=>fguard(()=>{
   const d=findDummyIn(world);
   if(d&&d!==d0){const hp=hpOf(d);if(typeof hp==='number'&&hp>=FULL_DUMMY){F['replaced-ms']=now();F['health-after']=hp;F.end('replaced');return;}}
   const hpNow=pendingKill(d0)?null:hpOf(d0);
   if(F['died-ms']===null&&!(typeof hpNow==='number'&&hpNow>0)){F['died-ms']=now();step('died');}
   if(now()>=FRESH_DEADLINE_MS){F.end('not-replaced');return;}
   if(F['died-ms']===null&&F.shots<FRESH_MAX_SHOTS){
    if(!sameObj(body.GetPrimaryEquippedItem(),held)){F.end('weapon-not-in-hand');return;}
    const l=d0.K2_GetActorLocation();
    lookAt(body,pc,{X:l.X,Y:l.Y,Z:l.Z});
    F.held.push('Fire');
    try{input(pc,'Fire',0);}catch(e){F.held.splice(F.held.indexOf('Fire'),1);throw e;}
    F.shots++;step('shot '+F.shots+' at '+hpNow);
    later(60,()=>{input(pc,'Fire',1);F.held.splice(F.held.indexOf('Fire'),1);});
   }
   later(FRESH_EVERY_MS,round);
  });
  later(0,round);
  F.timers.push(setTimeout(()=>{if(!F.done)F.end('hard-end');},FRESH_DEADLINE_MS+2000));
  return {scheduled:true,fresh:F.summary(),'fresh-wait-s':waitFor(cfg)['fresh-wait-s']};
 }

 // ---- one use ----
 function begin(key){
  const cfg=ABILITIES[key];
  if(!cfg)throw Error('unknown ability');
  if(st.run&&!st.run.rec.done)throw Error('a use is still running');
  if(st.fresh&&!st.fresh.done)throw Error('a fresh-dummy step is still running');
  const pc=LocalRangeController,input=guardsOk(pc);
  const body=pc.K2_GetPawn();
  if(!body)throw Error('no possessed body');
  const world=GWorld,t0=Date.now();
  const R={pc,input,body,world,cfg,key,held:[],timers:[],tick:null,before:null,projectiles:new Map(),tracked:new Map(),otherNew:new Map(),
   ticks:0,lastTick:null,maxGap:0,lastCensus:-1e9,lastAbility:{},lastDummy:null,lastThrower:null,lastTags:{dummy:[],thrower:[]},lastCount:null,
   aimPoint:null,dropped:{},startItem:null,startInput:null,startIsWeapon:false,leftSet:new Set(),pages:[],lengths:[],hashes:[],size:0,dummy:null,
   other:null,lastOther:[],lastRedeploy:null,lastHp:null,burst:null,boomAt:null,holdApply:null,holdNone:null,holdSeen:false,fieldsRead:false};
  R.now=()=>Date.now()-t0;
  st.serial++;
  const rec=R.rec={probe:NAME,version:VERSION,use:key,serial:st.serial,'started-at':t0,
   config:Object.assign(configOf(cfg),{'past-cm':PAST_CM}),
   'item-expected':String.fromCharCode.apply(null,cfg.item),kit:null,times:{},steps:[],stand:null,aim:null,
   'facing-before':null,'facing-at-use':null,'in-hand-at-use':null,valid:false,'invalid-why':[],'start-item':null,'start-input':null,'start-is-weapon':null,
   'fresh-dummy':st.fresh&&st.fresh.key===key?st.fresh.summary():null,'left-wait':null,'dummy-at-k':null,
   baseline:null,leftovers:null,control:null,moments:[],shot:null,projectiles:[],'projectiles-dropped':[],tracked:[],'other-new':[],
   'other-body':null,'step-before':null,'step-after':null,'redeploy-states':[],'dummy-hp':[],hold:null,burst:null,boom:null,'child-fields':null,
   'ability-states':[],'actor-states':[],'dummy-changes':[],'thrower-changes':[],'tag-changes':[],'count-changes':[],
   'count-before':null,'count-end':null,ticks:null,pictures:[],end:null,errors:[],done:false,trimmed:0,'dummy-replaced':null,'dummy-died':null};
  st.run=R;
  R.finish=finish;
  step('word');
  R.timers.push(setTimeout(()=>guard('kit-wait',kitWait),0));
  R.timers.push(setTimeout(()=>guard('hard-end',()=>finish('hard-end')),KIT_WAIT_MS+LEFT_WAIT_MS+4000+cfg.window+HARD_EXTRA_MS));
  return {scheduled:true,use:key,serial:rec.serial,'stage-wait-s':rec.config['stage-wait-s']};

  // -- plumbing --
  function step(label){if(rec.steps.length<200)rec.steps.push([R.now(),label]);}
  function err(label,e){if(rec.errors.length<MAX_ERRORS)rec.errors.push(R.now()+' '+label+': '+String(e).slice(0,140));}
  function rd(label,fn){
   try{const v=fn();return v===undefined?'ERROR: '+label+': missing':v;}
   catch(e){err(label,e);return 'ERROR: '+label+': '+String(e).slice(0,100);}
  }
  function isErr(v){return typeof v==='string'&&v.indexOf('ERROR: ')===0;}
  function has(o,name){try{return !!o&&o[name]!==undefined;}catch(e){return false;}}
  function text(v){try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}}
  function short(v){const s=text(v);if(!s)return null;const m=/^\[([A-Za-z0-9_]+?)(_\d+)? -/.exec(s);return m?m[1]:s.slice(0,60);}
  function finite(v){return !!v&&Number.isFinite(v.X)&&Number.isFinite(v.Y)&&Number.isFinite(v.Z);}
  function vec(v){return finite(v)?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;}
  function dist(a,b){return a&&b?Math.round(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])):null;}
  function d3(A,B){return Math.hypot(B.X-A.X,B.Y-A.Y,B.Z-A.Z);}
  function list(cls){return listOf(world,cls);}
  function findDummy(){return findDummyIn(world);}
  function mk(x,y,z){return FVector.makeVector(x,y,z);}
  function n180(a){return ((a%360)+540)%360-180;}
  function r1(x){return Math.round(x*10)/10;}
  // The point PAST_CM beyond B on the line from A through B.
  function past(A,B){const l=d3(A,B)||1;return mk(B.X+(B.X-A.X)/l*PAST_CM,B.Y+(B.Y-A.Y)/l*PAST_CM,B.Z+(B.Z-A.Z)/l*PAST_CM);}
  // Horizontal distance of point C from the segment E-D.
  function offLine(C,E,D){const ux=D.X-E.X,uy=D.Y-E.Y,l2=ux*ux+uy*uy||1;let s=((C.X-E.X)*ux+(C.Y-E.Y)*uy)/l2;s=Math.max(0,Math.min(1,s));return Math.round(Math.hypot(C.X-E.X-s*ux,C.Y-E.Y-s*uy));}
  function guard(label,fn){
   if(rec.done)return;
   try{
    if(R.pc.K2_GetPawn()!==R.body){finish('body-changed');return;}
    if(GWorld!==world){finish('world-changed');return;}
    fn();
   }catch(e){err(label,e);finish('step-threw: '+label);}
  }
  function at(ms,label,fn){R.timers.push(setTimeout(()=>guard(label,fn),Math.max(0,ms-R.now())));}
  function mark(t){try{if(global.soundCapture&&typeof global.soundCapture.mark==='function')global.soundCapture.mark(String(t).slice(0,60));}catch(e){}}
  function picture(label){
   let taken=false;
   try{if(global.screenShots&&typeof global.screenShots.take==='function')taken=global.screenShots.take(key+' '+label)===true;}catch(e){err('picture',e);}
   rec.pictures.push([R.now(),label,taken]);
  }
  function press(action){
   const inputFn=R.input;
   R.held.push(action);
   try{inputFn(R.pc,action,0);}catch(e){err('press '+action,e);throw e;}
   step('press '+action);mark('press '+action+' '+key);
  }
  function release(action){
   const i=R.held.indexOf(action);if(i<0)return;
   const inputFn=R.input;
   inputFn(R.pc,action,1);R.held.splice(i,1);step('release '+action);
  }
  function releaseAll(){for(const a of R.held.slice()){try{release(a);}catch(e){err('release '+a,e);}}}
  function finish(why){
   if(rec.done)return;
   for(const id of R.timers)try{clearTimeout(id);}catch(e){}
   R.timers.length=0;
   if(R.tick!==null){try{clearInterval(R.tick);}catch(e){}R.tick=null;}
   releaseAll();
   if(why!=='window-end')rec['invalid-why'].push('ended: '+String(why).slice(0,60));
   try{judge();}catch(e){err('judge',e);}
   const end={ms:R.now(),why:String(why).slice(0,120),'still-held':R.held.slice()};
   if(end['still-held'].length)rec['invalid-why'].push('inputs-still-held');
   rec.valid=rec['invalid-why'].length===0;
   try{end.dummy=dummyState(true);end.thrower=throwerState();rec['count-end']=itemCount();}catch(e){err('end reads',e);}
   try{if(cfg.x.other&&rec['other-body'])rec['other-body'].end=otherState();if(cfg.x.step)rec['step-after']=stepReport(cfg.x.step);if(cfg.x.redeploy)end.redeploy=redeployState();}catch(e){err('end extra reads',e);}
   if(R.burst&&R.burst.on){R.burst.on=false;R.burst.why=R.burst.why||'use-ended';}
   if(R.burst)rec.burst={started:R.burst.started,stopped:R.burst.stopped,why:R.burst.why,count:R.burst.count,'last-explosion':R.burst.lastBoom};
   try{
    const classes={},present=[];
    for(const [a,t] of R.tracked){classes[t.cls]=(classes[t.cls]||0)+1;if(t.gone===null&&!pendingKill(a))present.push(t.cls);}
    end['new-classes']=Object.keys(classes).map(c=>[c,classes[c]]);end['still-present']=present;
   }catch(e){err('end census',e);}
   rec.end=end;
   rec.ticks={count:R.ticks,'max-gap-ms':R.maxGap,'mean-gap-ms':R.ticks>1&&rec.times.k!==undefined?Math.round((R.lastTick-rec.times.k)/(R.ticks-1)):null};
   rec.projectiles=Array.from(R.projectiles.values()).map(p=>{const c=Object.assign({},p);delete c.lastRow;delete c.cap;return c;});
   rec.tracked=Array.from(R.tracked.values()).map(t=>{const c=Object.assign({},t);delete c.lastSample;delete c.machines;return c;});
   try{for(const [a,t] of R.tracked){const c=rec.tracked.find(x=>x.cls===t.cls&&x.n===t.n);if(c&&t.gone===null&&!pendingKill(a))c['hidden-end']=rd('hidden',()=>!!a.bHidden);}}catch(e){err('hidden at end',e);}
   rec['other-new']=Array.from(R.otherNew.entries());
   rec['projectiles-dropped']=Object.keys(R.dropped).map(c=>[c,R.dropped[c]]);
   // The actors of this use that may still stand when the next use starts (read there as 'leftovers').
   try{
    st.left=st.left.filter(x=>!pendingKill(x.actor)).slice(-40);
    for(const [a,t] of R.tracked)if(t.gone===null&&!pendingKill(a))st.left.push({actor:a,cls:t.cls,use:key,serial:rec.serial});
   }catch(e){err('leftover list',e);}
   st.lastUse=rec.serial;
   rec.done=true;
   serialise();
   st.history.push({use:key,serial:rec.serial,valid:rec.valid,why:end.why,pages:R.pages.length,errors:rec.errors.length,'dummy-died':rec['dummy-died']});
   if(st.history.length>40)st.history.shift();
  }
  // The record as pieces, one JSON text per line, never one text: scalar fields ['k', key, value], arrays as a
  // header ['n', key, length] and groups ['a', key, first index, [elements]], moments by field ['m', i, field, value].
  function pieces(){
   const P=[],big=[];
   const tooBig=s=>s.length>PIECE_MAX||escLen(s)>PAGE_ESCAPED-200;
   const put=s=>{if(tooBig(s))return false;P.push(s);return true;};
   for(const k of Object.keys(rec)){
    const v=rec[k];
    if(k==='moments'&&Array.isArray(v)){
     P.push(JSON.stringify(['n',k,v.length]));
     v.forEach((m,i)=>{for(const f of Object.keys(m)){const s=JSON.stringify(['m',i,f,m[f]]);if(!put(s)){big.push(k+'.'+i+'.'+f);P.push(JSON.stringify(['m',i,f,{trimmed:true,characters:s.length}]));}}});
    }else if(Array.isArray(v)&&v.length>8){
     P.push(JSON.stringify(['n',k,v.length]));
     let group=[],first=0,size=0;
     const flush=()=>{if(group.length)P.push('["a",'+JSON.stringify(k)+','+first+',['+group.join(',')+']]');group=[];size=0;};
     v.forEach((x,i)=>{let s=JSON.stringify(x);if(tooBig(s)){big.push(k+'.'+i);s=JSON.stringify({trimmed:true,characters:s.length});}if(size+s.length>GROUP)flush();if(!group.length)first=i;group.push(s);size+=s.length+1;});
     flush();
    }else{const s=JSON.stringify(['k',k,v]);if(!put(s)){big.push(k);P.push(JSON.stringify(['k',k,{trimmed:true,characters:s.length}]));}}
   }
   if(big.length)P.push(JSON.stringify(['k','too-large',big.slice(0,20)]));
   return P;
  }
  // A page: at most PAGE characters, and at most PAGE_ESCAPED once written inside the collect reply (a quote, a
  // backslash and the line break each take one character more there).
  function escLen(s){let n=s.length;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c===34||c===92)n++;}return n;}
  function pack(P){
   const pages=[];let cur=[],n=0,e=0;
   for(const s of P){const es=escLen(s);if(cur.length&&(n+1+s.length>PAGE||e+2+es>PAGE_ESCAPED)){pages.push(cur.join('\n'));cur=[];n=0;e=0;}cur.push(s);n+=(cur.length>1?1:0)+s.length;e+=(cur.length>1?2:0)+es;}
   if(cur.length)pages.push(cur.join('\n'));
   return pages;
  }
  function serialise(){
   let pages=[];
   for(let level=0;level<8;level++){
    if(level>0)trim(level);
    try{pages=pack(pieces());}catch(e){pages=[JSON.stringify(['k','error','ERROR: record not serialisable: '+String(e).slice(0,100)])];}
    if(pages.length<=MAX_PAGES)break;
   }
   if(pages.length>MAX_PAGES)pages=[JSON.stringify(['k','error','ERROR: record too large after trimming']),JSON.stringify(['k','use',key]),JSON.stringify(['k','serial',rec.serial])];
   R.pages=pages;R.lengths=pages.map(p=>p.length);R.hashes=pages.map(hash);R.size=R.lengths.reduce((a,b)=>a+b,0);
  }
  function trim(level){
   const k=Math.pow(2,level);
   rec.trimmed=level;
   for(const p of rec.projectiles)p.rows=p.rows.filter((r,i)=>i<40||i%k===0);
   rec['dummy-hp']=rec['dummy-hp'].filter((r,i)=>i<60||i%k===0);
   for(const t of rec.tracked)t.samples=t.samples.filter((r,i)=>i<4||i%k===0);
   rec['actor-states']=rec['actor-states'].slice(0,Math.max(20,Math.floor(MAX_CHANGES/k)));
   if(level>=4)for(const m of rec.moments){m.cross=m.cross?{trimmed:true}:m.cross;}
   if(level>=5)for(const m of rec.moments){m.components=m.components?{trimmed:true}:m.components;}
  }

  // -- game reads --
  function tagNames(value){
   const found=[];
   const walk=v=>{if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&!found.includes(v))found.push(v);}else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);};
   walk(JSON.parse(JSON.stringify(value)));
   return found.slice(0,30);
  }
  function avatarTags(avatar){return tagNames(avatar.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags());}
  // pose: also the head, the yaw and the collision of the dummy (judgement 1b section 14.7).
  function dummyState(pose){
   const d=rd('dummy',()=>findDummy());
   if(isErr(d))return {error:d};
   if(!d)return {error:'ERROR: no dummy'};
   const o={name:text(d),health:rd('dummy health',()=>d.AvatarState.getHealth()),armour:rd('dummy armour',()=>d.AvatarState.getArmor()),
    tags:rd('dummy tags',()=>avatarTags(d.AvatarState)),at:rd('dummy place',()=>vec(d.K2_GetActorLocation())),same:d===R.dummy};
   if(pose){
    o.head=rd('dummy head',()=>vec(d.Mesh.GetSocketLocation('Head')));
    o.yaw=rd('dummy yaw',()=>Math.round(d.K2_GetActorRotation().Yaw));
    o.capsule=rd('dummy capsule',()=>d.CapsuleComponent.GetCollisionEnabled());
    o.mesh=rd('dummy mesh',()=>d.Mesh.GetCollisionEnabled());
   }
   return o;
  }
  function throwerState(){
   const b=R.body;
   return {health:rd('thrower health',()=>b.AvatarState.getHealth()),armour:rd('thrower armour',()=>b.AvatarState.getArmor()),
    tags:rd('thrower tags',()=>avatarTags(b.AvatarState)),at:rd('thrower place',()=>vec(b.K2_GetActorLocation()))};
  }
  // The other body of the player (the player state's own list, as mod/restore-local-siphon-wave.js reads it).
  function otherBody(){
   if(R.other&&!pendingKill(R.other))return R.other;
   const all=Array.from(R.pc.PlayerState.getAvatarPawns()).filter(p=>!!p&&p!==R.body);
   R.other=all[0]||null;return R.other;
  }
  function otherState(){
   const o=rd('other body',()=>otherBody());
   if(isErr(o))return {error:o};
   if(!o)return {error:'ERROR: no other body'};
   return {name:text(o),health:rd('other health',()=>o.AvatarState.getHealth()),tags:rd('other tags',()=>avatarTags(o.AvatarState)),at:rd('other place',()=>vec(o.K2_GetActorLocation())),
    'from-body-cm':rd('other distance',()=>Math.round(d3(o.K2_GetActorLocation(),R.body.K2_GetActorLocation())))};
  }
  // A report of one of our own steps, as [name, value] pairs of its plain values (its own keys are not ours to name).
  function values(o,depth){
   const res=[];
   if(!o||typeof o!=='object')return res;
   for(const k of Object.keys(o)){
    const v=o[k];
    if(typeof v==='number'||typeof v==='boolean'||(typeof v==='string'&&v.length<=60))res.push([k,v]);
    else if(Array.isArray(v))res.push([k,'list of '+v.length]);
    else if(v&&typeof v==='object'&&depth<2)for(const p of values(v,depth+1))res.push([k+'.'+p[0],p[1]]);
    if(res.length>=60)break;
   }
   return res;
  }
  function stepReport(kind){
   const g=kind==='grasp'?global.localHiddenGraspLifecycle:kind==='siphon'?global.localSiphonWave:global.localExplosionActors;
   const r={installed:!!g&&typeof g.report==='function'};
   if(r.installed)r.values=rd('step report',()=>values(g.report(),0));
   if(kind==='explosion'){const f=global.localGrenadeFactory;r.factory=f?rd('factory attempts',()=>f.attempts.length):'not installed';}
   return r;
  }
  function redeployState(){
   const ps=R.pc.PlayerState;
   return [rd('redeploy state',()=>text(ps.RedeploySM.GetCurrentStateName())),rd('redeploy in progress',()=>ps.IsRedeployInProgress()?1:0),rd('redeploy actor',()=>short(ps.GetActiveRedeployActor()))];
  }
  // Hidden Grasp's trap (bundle 11844-11882, 11950-11975): its parts by their script names.
  function trapFields(a){
   const f={state:rd('trap state',()=>text(a.ActorSM.GetCurrentStateName()))};
   f['decal-hidden']=rd('decal hidden',()=>!!a.RadiusDecal.bHiddenInGame);
   f['decal-visible']=rd('decal visible',()=>!!a.RadiusDecal.IsVisible());
   f['slow-capsule']=rd('slow capsule',()=>a.TriggeredSlowCapsuleComponent.GetCollisionEnabled());
   f['slow-radius']=rd('slow radius',()=>Math.round(a.TriggeredSlowCapsuleComponent.GetScaledCapsuleRadius()));
   f['trigger-radius']=rd('trigger radius',()=>Math.round(a.DetonationOverlapCapsuleComponent.GetScaledCapsuleRadius()));
   f['mesh-visible']=rd('trap mesh',()=>!!a.MainSkeletalMesh.IsVisible());
   f.health=rd('trap health',()=>a.HealthComponent.GetCurrentHealth());
   f['life-span']=rd('life span',()=>Math.round(a.GetLifeSpan()*100)/100);
   f['dummy-cm']=rd('trap to dummy',()=>{const d=findDummy();return d?Math.round(Math.hypot(d.K2_GetActorLocation().X-a.K2_GetActorLocation().X,d.K2_GetActorLocation().Y-a.K2_GetActorLocation().Y)):null;});
   return f;
  }
  function slotItem(){
   const a=R.body.AvatarState;
   return cfg.slot==='primary'?a.getPrimaryEquipment():cfg.slot==='secondary'?a.getSecondaryEquipment():a.getTertiaryEquipment();
  }
  function itemCount(){return rd('item count',()=>slotItem().GetItemCount());}
  function eyeView(){return R.body.GetActorEyesViewPoint();}
  function dummyPoint(d){const l=d.K2_GetActorLocation();return {X:l.X,Y:l.Y,Z:l.Z};}
  function aimPointOf(kind,d,eye){
   const D=dummyPoint(d);
   if(kind==='dummy')return D;
   let half=88;try{const h=d.CapsuleComponent.GetScaledCapsuleHalfHeight();if(Number.isFinite(h))half=h;}catch(e){err('capsule',e);}
   const dx=D.X-eye.X,dy=D.Y-eye.Y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;
   let m=/^floor-(short|beyond)-([0-9]+)$/.exec(kind);
   if(m){const n=Number(m[2])*(m[1]==='short'?-1:1);return {X:D.X+ux*n,Y:D.Y+uy*n,Z:D.Z-half};}
   // A floor point N cm from the eye (horizontally) toward the dummy: the same place whatever the stand.
   m=/^floor-from-eye-([0-9]+)$/.exec(kind);
   if(m){const n=Number(m[1]);return {X:eye.X+ux*n,Y:eye.Y+uy*n,Z:D.Z-half};}
   // A floor point N cm in front of the dummy (along its own yaw) or behind it: the same distance both ways.
   m=/^dummy-(front|back)-([0-9]+)$/.exec(kind);
   if(m){const y=d.K2_GetActorRotation().Yaw*Math.PI/180,n=Number(m[2])*(m[1]==='front'?1:-1);return {X:D.X+Math.cos(y)*n,Y:D.Y+Math.sin(y)*n,Z:D.Z-half};}
   throw Error('unknown aim kind');
  }
  function aimAt(P,label){lookAt(R.body,R.pc,P);step('aimed '+label);}
  function facing(label,P){
   const f={label,ms:R.now()};
   const v=rd('eye view',()=>eyeView());
   if(isErr(v)||!v||!finite(v.OutLocation)||!v.OutRotation){f.error=isErr(v)?v:'ERROR: eye view unreadable';f.valid=false;return f;}
   const d=rd('dummy',()=>findDummy());
   if(isErr(d)||!d){f.error='ERROR: no dummy';f.valid=false;return f;}
   const E=v.OutLocation,pitch=n180(v.OutRotation.Pitch),yaw=n180(v.OutRotation.Yaw),D=dummyPoint(d);
   const fw=[Math.cos(pitch*Math.PI/180)*Math.cos(yaw*Math.PI/180),Math.cos(pitch*Math.PI/180)*Math.sin(yaw*Math.PI/180),Math.sin(pitch*Math.PI/180)];
   const angle=(Q)=>{const w=[Q.X-E.X,Q.Y-E.Y,Q.Z-E.Z],l=Math.hypot(w[0],w[1],w[2])||1;const c=(fw[0]*w[0]+fw[1]*w[1]+fw[2]*w[2])/l;return r1(Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI);};
   f.eye=vec(E);f.pitch=r1(pitch);f.yaw=r1(yaw);
   const toD=Math.atan2(D.Y-E.Y,D.X-E.X)*180/Math.PI;
   f['yaw-off']=r1(n180(yaw-toD));
   f['dummy-off']=angle(D);
   f['aim-off']=P?angle(P):null;
   f['dummy-cm']=Math.round(Math.hypot(D.X-E.X,D.Y-E.Y));
   // The second reading of the view: the pawn's control rotation (bundle 82344 calls GetControlRotation on a pawn).
   const cr=rd('control rotation',()=>R.body.GetControlRotation());
   f['control-yaw-off']=isErr(cr)||!cr?cr:r1(n180(n180(cr.Yaw)-toD));
   f.valid=Math.abs(f['yaw-off'])<=FACING_LIMIT_DEG&&(f['aim-off']===null||f['aim-off']<=FACING_LIMIT_DEG);
   return f;
  }
  function hitOf(h,target){
   if(!h)return null;
   return {blocking:rd('hit blocking',()=>!!h.bBlockingHit),actor:rd('hit actor',()=>short(h.Actor)),own:rd('hit own',()=>!!h.Actor&&R.tracked.has(h.Actor)),
    leftover:rd('hit leftover',()=>!!h.Actor&&R.leftSet.has(h.Actor)),target:rd('hit target',()=>!!h.Actor&&!!target&&h.Actor===target),
    component:rd('hit component',()=>text(h.Component)),distance:rd('hit distance',()=>Math.round(h.Distance)),at:rd('hit place',()=>vec(h.Location))};
  }
  // Forward: eye to PAST_CM beyond the dummy's centre; back: the dummy's head to PAST_CM beyond the eye (behind the
  // body). 'dummy-cm' and 'body-cm' are the lengths to the dummy's centre and to the eye, so that a first hit can be
  // placed before, at or beyond the target, and "no hit" means the whole line, target included, met nothing.
  function traces(){
   const d=findDummy(),b=R.body;
   if(!d)return {error:'ERROR: no dummy'};
   const E=eyeView().OutLocation,D=d.K2_GetActorLocation();
   const H=rd('dummy head',()=>d.Mesh.GetSocketLocation('Head'));
   const t={'dummy-cm':Math.round(d3(E,D))};
   t['sight-body-to-dummy']=rd('sight body to dummy',()=>{const r=LibScript.CheckPawnLineOfSightToActor(b,d,[],world);return {seen:!!r.$,first:hitOf(r.OutHit,d)};});
   t['sight-dummy-to-body']=rd('sight dummy to body',()=>{const r=LibScript.CheckPawnLineOfSightToActor(d,b,[],world);return {seen:!!r.$,first:hitOf(r.OutHit,b)};});
   const Df=past(E,D);
   t['vis-forward']=rd('vis forward',()=>hitOf(LibTrace.LineTraceByCollisionChannel(E,Df,[b],VIS,world),d));
   t['shot-forward']=rd('shot forward',()=>hitOf(LibTrace.LineTraceShot(E,Df,[b],world),d));
   if(isErr(H)){t['vis-back']=H;t['shot-back']=H;}
   else{
    const Ef=past(H,E);t['body-cm']=Math.round(d3(H,E));
    t['vis-back']=rd('vis back',()=>hitOf(LibTrace.LineTraceByCollisionChannel(H,Ef,[d],VIS,world),b));
    t['shot-back']=rd('shot back',()=>hitOf(LibTrace.LineTraceShot(H,Ef,[d],world),b));
   }
   return t;
  }
  function examined(){
   const outList=[];
   for(const [a,t] of R.tracked){
    if(outList.length>=MAX_EXAMINED)break;
    if(t.gone!==null||pendingKill(a))continue;
    if(/^(GC_|TA_)/.test(t.cls))continue;
    outList.push([a,t]);
   }
   return outList;
  }
  // Across: through the blocking box nearest the body-to-dummy line for actors that have blocking boxes (spline
  // walls: their actor place is the world origin, judgement 1a section 10.7), else through the actor's place.
  function crossTraces(){
   const d=findDummy(),b=R.body;
   if(!d)return {error:'ERROR: no dummy'};
   const E=eyeView().OutLocation,D=d.K2_GetActorLocation();
   const dx=D.X-E.X,dy=D.Y-E.Y,l=Math.hypot(dx,dy)||1,u=[dx/l,dy/l],nrm=[-u[1],u[0]];
   const one=(C,dir)=>{
    const P1=mk(C.X-dir[0]*250,C.Y-dir[1]*250,E.Z),P2=mk(C.X+dir[0]*250,C.Y+dir[1]*250,E.Z);
    const q=h=>{if(!h)return null;let own=null;try{own=!!h.Actor&&R.tracked.has(h.Actor)?1:0;}catch(e){own='ERROR';}return [h.bBlockingHit?1:0,short(h.Actor),own,Number.isFinite(h.Distance)?Math.round(h.Distance):null];};
    return {'vis-ab':rd('cross vis',()=>q(LibTrace.LineTraceByCollisionChannel(P1,P2,[b,d],VIS,world))),'vis-ba':rd('cross vis',()=>q(LibTrace.LineTraceByCollisionChannel(P2,P1,[b,d],VIS,world))),
     'shot-ab':rd('cross shot',()=>q(LibTrace.LineTraceShot(P1,P2,[b,d],world))),'shot-ba':rd('cross shot',()=>q(LibTrace.LineTraceShot(P2,P1,[b,d],world)))};
   };
   const res=[];
   for(const [a,t] of examined()){
    let which=null,C=null;
    const boxes=has(a,'BlockingCollisionComponents')?rd('blocking boxes',()=>Array.from(a.BlockingCollisionComponents)):null;
    if(Array.isArray(boxes)&&boxes.length){
     let best=null;
     boxes.forEach((bx,i)=>{const p=rd('box place',()=>bx.K2_GetComponentLocation());if(!isErr(p)&&finite(p)){const o=offLine(p,E,D);if(!best||o<best[0])best=[o,i,p];}});
     if(best){which='box-'+best[1]+'-of-'+boxes.length;C=best[2];}
    }else{
     const al=rd('actor place',()=>a.K2_GetActorLocation());
     if(!isErr(al)&&finite(al)){which='actor';C=al;}
    }
    if(C)res.push({actor:t.cls,n:t.n,centre:which,at:vec(C),'off-line-cm':offLine(C,E,D),z:Math.round(E.Z),along:one(C,u),across:one(C,nrm)});
   }
   return res;
  }
  function componentsOf(a){
   const comps=rd('components',()=>Array.from(a.K2_GetComponentsByClass(UPrimitiveComponent)));
   if(isErr(comps))return {error:comps};
   const r={count:comps.length,skipped:0,list:[]};
   for(const c of comps){
    if(r.list.length>=MAX_COMPONENTS)break;
    const name=text(c);
    // Effect, arrow, billboard and sound parts carry no collision worth reading (judgement 1a section 10.11).
    if(/<<U(Niagara|Arrow|Billboard|Audio)/.test(String(name))){r.skipped++;continue;}
    const e={name,enabled:rd('collision enabled',()=>c.GetCollisionEnabled()),profile:rd('collision profile',()=>String(c.GetCollisionProfileName()).slice(0,40)),
     'vis-response':rd('response 3',()=>c.GetCollisionResponseToChannel(3)),'shot-response':rd('response 14',()=>c.GetCollisionResponseToChannel(14)),
     visible:rd('visible',()=>c.IsVisible()),at:rd('component place',()=>vec(c.K2_GetComponentLocation())),
     bounds:rd('bounds',()=>{const b=LibSystem.GetComponentBounds(c);return [vec(b.Origin),vec(b.BoxExtent),Math.round(b.SphereRadius)];})};
    let sphere=false;try{sphere=typeof c.GetScaledSphereRadius==='function';}catch(x){sphere=false;}
    if(sphere)e.radius=rd('sphere radius',()=>Math.round(c.GetScaledSphereRadius()));
    r.list.push(e);
   }
   return r;
  }
  function wallFields(a){
   const f={};
   const boxes=(name)=>{const arr=Array.from(a[name]);return {count:arr.length,first:arr.length?arr[0].GetCollisionEnabled():null,last:arr.length?arr[arr.length-1].GetCollisionEnabled():null};};
   if(has(a,'WallSM')){
    f['wall-state']=rd('wall state',()=>text(a.WallSM.GetCurrentStateName()));
    f['interpolated-state']=rd('interpolated state',()=>{const s=a.WallSM.InterpolatedState;return s===undefined?undefined:s===null?'null':'present';});
    f['collision-index']=has(a.WallSM,'WallCollisionEnableIndex')?rd('collision index',()=>a.WallSM.WallCollisionEnableIndex):rd('collision index',()=>a.WallCollisionEnableIndex);
   }
   if(has(a,'BlockingCollisionComponents'))f.blocking=rd('blocking boxes',()=>boxes('BlockingCollisionComponents'));
   if(has(a,'DistortionCollisionComponents'))f.distortion=rd('distortion boxes',()=>boxes('DistortionCollisionComponents'));
   if(has(a,'bIsSplineWindingDown'))f['winding-down']=rd('winding down',()=>a.bIsSplineWindingDown);
   if(has(a,'HealthComponent')){
    f.health=rd('actor health',()=>a.HealthComponent.GetCurrentHealth());
    f['ignore-same-team']=rd('ignore same team',()=>a.HealthComponent.bIgnoreDamageFromSameTeam);
   }
   if(has(a,'HitMesh'))f['hit-mesh']=rd('hit mesh',()=>a.HitMesh.GetCollisionEnabled());
   if(has(a,'ShieldStaticMesh'))f['shield-mesh']=rd('shield mesh',()=>a.ShieldStaticMesh.GetCollisionEnabled());
   f['life-span']=rd('life span',()=>Math.round(a.GetLifeSpan()*100)/100);
   return f;
  }
  function machineStates(o){
   const found=[];
   for(const name of MACHINES){
    let m=null;try{m=o[name];}catch(e){m=null;}
    if(m&&typeof m.GetCurrentStateName==='function'){
     found.push([name,rd('machine state',()=>text(m.GetCurrentStateName())),rd('machine running',()=>typeof m.IsActive==='function'?!!m.IsActive():null)]);
     if(found.length>=4)break;
    }
   }
   return found;
  }
  function trackSnapshot(){
   const thrower=rd('thrower place',()=>vec(R.body.K2_GetActorLocation()));
   const aimP=R.aimPoint?[Math.round(R.aimPoint.X),Math.round(R.aimPoint.Y),Math.round(R.aimPoint.Z)]:null;
   const res=[];
   for(const [a,t] of R.tracked){
    const alive=t.gone===null&&!pendingKill(a);
    const p=alive?rd('actor place',()=>vec(a.K2_GetActorLocation())):null;
    const pv=isErr(p)?null:p;
    res.push([t.cls,t.n,alive?1:0,p,dist(pv,aimP),dist(pv,isErr(thrower)?null:thrower)]);
   }
   return res;
  }

  // -- the schedule --
  function kitWait(){
   const deadline=R.now()+KIT_WAIT_MS;
   const look=()=>{
    const k={complete:null,'slot-item':null,match:false,ms:R.now()};
    try{const r=global.kitSelect&&typeof global.kitSelect.report==='function'?global.kitSelect.report():null;k.complete=r?r.complete===true:'ERROR: kit-select has not run';k['player-sponsor']=r?r['player-sponsor']:null;}catch(e){k.complete='ERROR: '+String(e).slice(0,80);}
    k['slot-item']=rd('slot item',()=>short(slotItem()));
    k.match=!isErr(k['slot-item'])&&!!k['slot-item']&&String(k['slot-item']).indexOf(rec['item-expected'])===0;
    k.count=itemCount();
    k['charge-ok']=typeof k.count==='number'&&k.count>=1;
    return k;
   };
   const poll=()=>guard('kit-poll',()=>{
    const k=look();rec.kit=k;
    if(k.complete===true&&k.match&&k['charge-ok']){step('kit ready');leftWait();return;}
    if(R.now()>=deadline){rec['invalid-why'].push('kit-not-ready');finish('kit-not-ready');return;}
    R.timers.push(setTimeout(poll,KIT_POLL_MS));
   });
   poll();
  }
  // What the previous use left: wait up to LEFT_WAIT_MS for it to go (judgement 1a section 10.2, 1b section 14.2).
  function leftWait(){
   const t0w=R.now(),prev=st.left.filter(x=>x.serial===st.lastUse);
   const lw=rec['left-wait']={'previous-serial':st.lastUse,waited:0,gone:[],'still-standing':[]};
   const poll=()=>guard('left-wait',()=>{
    const alive=prev.filter(x=>!pendingKill(x.actor));
    if(!alive.length||R.now()-t0w>=LEFT_WAIT_MS){
     lw.waited=R.now()-t0w;
     lw.gone=prev.filter(x=>pendingKill(x.actor)).map(x=>x.cls);lw['still-standing']=alive.map(x=>x.cls);
     step('left wait '+lw.waited);main();return;
    }
    R.timers.push(setTimeout(poll,LEFT_POLL_MS));
   });
   poll();
  }
  function main(){
   const K=R.now();rec.times.k=K;
   const d=findDummy();
   if(!d){rec['invalid-why'].push('no-dummy');finish('no-dummy');return;}
   R.dummy=d;
   // The dummy must survive this use's own shots; a damage reading needs a dummy at full health (MEASURED 100/50).
   const hp=hpOf(d),need=needOf(cfg);
   rec['dummy-at-k']={'health-and-armour':hp,need,full:FULL_DUMMY,'needs-full':!!cfg.x.fresh};
   if(need>0&&!(typeof hp==='number'&&hp>need)){finish('dummy-could-die: '+hp+' of '+need);return;}
   if(cfg.x.fresh&&!(typeof hp==='number'&&hp>=FULL_DUMMY)){finish('dummy-not-fresh: '+hp);return;}
   const E=eyeView().OutLocation;
   R.aimPoint=aimPointOf(cfg.aim,d,E);
   rec.aim={kind:cfg.aim,point:vec(R.aimPoint),eye:vec(E),'dummy-at':vec(d.K2_GetActorLocation()),'point-from-eye-cm':Math.round(Math.hypot(R.aimPoint.X-E.X,R.aimPoint.Y-E.Y)),
    'dummy-yaw':rd('dummy yaw',()=>Math.round(d.K2_GetActorRotation().Yaw))};
   const dcm=Math.round(Math.hypot(rec.aim['dummy-at'][0]-E.X,rec.aim['dummy-at'][1]-E.Y));
   rec.stand={'dummy-cm':dcm,ok:dcm>=STAND_MIN_CM&&dcm<=STAND_MAX_CM};
   if(!rec.stand.ok)rec['invalid-why'].push('stand-'+dcm+'-cm');
   R.before=new Set(list(AActor));
   for(const p of list(AAbilityProjectile))R.before.add(p);
   for(const x of st.left)if(!pendingKill(x.actor))R.leftSet.add(x.actor);
   const si=rd('item in hand',()=>R.body.GetPrimaryEquippedItem());
   R.startItem=isErr(si)?null:si;
   rec['start-item']=isErr(si)?si:short(si);
   const equipment=rd('equipment items',()=>{const a=R.body.AvatarState;return [a.getPrimaryEquipment(),a.getSecondaryEquipment(),a.getTertiaryEquipment()];});
   R.startIsWeapon=!!R.startItem&&!isErr(equipment)&&!equipment.some(x=>sameObj(x,R.startItem));
   rec['start-is-weapon']=R.startIsWeapon;
   const inp=R.startItem?rd('equip input',()=>String(R.body.GetItemEquipInputName(R.startItem))):null;
   R.startInput=inp&&!isErr(inp)&&/^[A-Za-z]+$/.test(inp)?inp:null;rec['start-input']=inp;
   rec['count-before']=itemCount();R.lastCount=rec['count-before'];
   rec.leftovers=leftovers();
   aimAt(R.aimPoint,'aim-point');
   R.tick=setInterval(()=>{if(rec.done)return;try{tick();}catch(e){err('tick',e);finish('tick-threw');}},TICK_MS);
   at(K+300,'facing before',()=>{
    rec['facing-before']=facing('before',R.aimPoint);
    rec.baseline={traces:traces(),dummy:dummyState(true),thrower:throwerState()};
    if(cfg.x.other)rec['other-body']={before:otherState(),moments:[],end:null};
    if(cfg.x.step)rec['step-before']=stepReport(cfg.x.step);
    if(cfg.x.redeploy)rec.baseline.redeploy=redeployState();
   });
   // No abil3 use has a shot of its own (abil2's control and shot sequence are left out).
   at(K+400,'picture before',()=>picture('before'));
   const T=K+600;
   rec.times['t-slot']=T;
   const slotAction=SLOT_ACTION[cfg.slot];
   at(T,'slot press',()=>press(slotAction));
   let U=T;
   if(cfg.left==='hold'){
    // The slot key stays down: released by the tick (1 s after the heal began, or when the ability's machine has
    // returned to None) or, at the latest, here.
    rec.hold={mode:cfg.x.hold,'pressed-ms':T,'apply-ms':null,'apply-by':null,'released-ms':null,'released-by':null,'none-ms':null};
    at(T+(cfg.x.hold==='early'?HOLD_FALLBACK:cfg.window-1500),'hold limit',()=>holdRelease(cfg.x.hold==='early'?'fallback-no-heal-read':'limit'));
   }else at(T+150,'slot release',()=>release(slotAction));
   if(cfg.left===true||cfg.left==='alt'){
    U=T+1100;
    const acts=cfg.left==='alt'?['AltFire']:LEFT;
    at(T+1000,'aim at use',()=>aimAt(R.aimPoint,'aim-point'));
    at(T+1050,'facing at use',()=>{rec['facing-at-use']=facing('at-use',R.aimPoint);});
    at(U,'left press',()=>{rec['in-hand-at-use']=inHandNow();for(const a of acts)press(a);});
    at(U+150,'left release',()=>{for(const a of acts)release(a);});
   }else{
    at(T-50,'facing at use',()=>{rec['facing-at-use']=facing('at-use',R.aimPoint);});
   }
   rec.times['t-use']=U;
   for(const m of cfg.moments)at(U+m,'moment '+m,()=>moment(m));
   at(U+cfg.window,'end',()=>finish('window-end'));
  }
  function holdRelease(by){
   const h=rec.hold;
   if(!h||h['released-ms']!==null)return;
   release(SLOT_ACTION[cfg.slot]);h['released-ms']=R.now();h['released-by']=by;mark('release '+key+' '+by);
  }
  // Hold, per tick: the heal state (or its tag) and the machine's return to None.
  function holdTick(t,states,tags){
   const h=rec.hold;
   if(!h||h['released-ms']!==null)return;
   if(h['apply-ms']===null){
    if(states.some(s=>String(s[1]).indexOf(APPLY)>=0)){h['apply-ms']=t;h['apply-by']='state';}
    else if(Array.isArray(tags)&&tags.some(g=>String(g).indexOf(HEAL_TAG)>=0)){h['apply-ms']=t;h['apply-by']='tag';}
   }
   if(states.some(s=>s[1]!=='None'))R.holdSeen=true;
   if(h.mode==='early'&&h['apply-ms']!==null&&t-h['apply-ms']>=HOLD_AFTER){holdRelease('one-second-after-heal');return;}
   if(h.mode==='full'&&R.holdSeen){
    const none=states.length>0&&states.every(s=>s[1]==='None');
    if(!none)R.holdNone=null;else if(R.holdNone===null)R.holdNone=t;
    if(R.holdNone!==null&&t-R.holdNone>=HOLD_NONE_MS){h['none-ms']=R.holdNone;holdRelease('machine-ended');}
   }
  }
  function judge(){
   const why=rec['invalid-why'];
   const fb=rec['facing-before'],fu=rec['facing-at-use'];
   if(!fb||fb.valid!==true)why.push('facing-before-'+(fb?fb['yaw-off']+'-'+fb['aim-off']:'missing'));
   if(!fu||fu.valid!==true)why.push('facing-at-use-'+(fu?fu['yaw-off']+'-'+fu['aim-off']:'missing'));
   if(!rec.kit||rec.kit.match!==true||rec.kit['charge-ok']!==true)why.push('kit');
   if((cfg.left===true||cfg.left==='alt')&&rec.times['t-use']!==undefined){
    const h=rec['in-hand-at-use'];
    if(!h||h.match!==true)why.push('not-in-hand-at-use-'+(h?String(h.item).slice(0,60):'not-read'));
   }
   rec.valid=why.length===0;
  }
  function inHandNow(){
   const r={ms:R.now(),item:null,'is-slot-item':null,match:false};
   const h=rd('item in hand',()=>R.body.GetPrimaryEquippedItem());
   if(isErr(h)){r.item=h;return r;}
   r.item=short(h);
   const s=rd('slot item',()=>slotItem());
   r['is-slot-item']=isErr(s)?s:sameObj(h,s);
   r.match=r['is-slot-item']===true||(!!r.item&&String(r.item).indexOf(rec['item-expected'])===0);
   return r;
  }
  function leftovers(){
   const res=[];
   for(const x of st.left){
    if(res.length>=20)break;
    const alive=!pendingKill(x.actor);
    res.push({cls:x.cls,use:x.use,alive,at:alive?rd('leftover place',()=>vec(x.actor.K2_GetActorLocation())):null});
   }
   return res;
  }
  function moment(m){
   const r={at:m,ms:R.now()};
   r.actors=trackSnapshot();
   r.traces=traces();
   if(cfg.kind==='wall'){
    r.cross=crossTraces();
    r.components=[];
    for(const [a,t] of examined())r.components.push({actor:t.cls,n:t.n,parts:componentsOf(a),fields:wallFields(a),machines:machineStates(a)});
   }
   r.dummy=dummyState(true);r.thrower=throwerState();r.count=itemCount();
   r.facing=facing('moment',R.aimPoint);
   if(cfg.x.trap){r.trap=[];for(const [a,t] of R.tracked)if(t.gone===null&&!pendingKill(a)&&has(a,'RadiusDecal'))r.trap.push(Object.assign({actor:t.cls,n:t.n},trapFields(a)));}
   if(cfg.x.other&&rec['other-body'])rec['other-body'].moments.push([m,otherState()]);
   if(cfg.x.redeploy)r.redeploy=redeployState();
   rec.moments.push(r);
   picture('m'+m);
  }
  function tick(){
   const t=R.now();
   if(R.lastTick!==null)R.maxGap=Math.max(R.maxGap,t-R.lastTick);
   R.lastTick=t;R.ticks++;
   const seen=new Set();
   for(const p of list(AAbilityProjectile)){
    if(R.before.has(p)||pendingKill(p))continue;
    seen.add(p);
    let pr=R.projectiles.get(p);
    if(!pr){
     if(R.projectiles.size>=MAX_PROJECTILES){const c=short(p)||'?';R.dropped[c]=(R.dropped[c]||0)+1;R.before.add(p);continue;}
     const th=cfg.x.thin;
     pr={cls:short(p),first:t,gone:null,'exploded-at':null,'exploded-place':null,'life-span':rd('life span',()=>Math.round(p.GetLifeSpan()*100)/100),
      'simulation-readable':rd('simulation reader',()=>!!p.ProjectileMovementComp&&typeof p.ProjectileMovementComp.GetMovementStateLocation==='function'),
      columns:['ms','actor','simulation','collision','velocity','exploded'],rows:[],lastRow:-1e9,cap:th&&R.projectiles.size>=th[0]?th[1]:MAX_ROWS};
     if(pr.cap<MAX_ROWS)pr['rows-cap']=pr.cap;
     pr['rest-at']=null;pr['rest-place']=null;pr['moved-after-rest']=null;
     R.projectiles.set(p,pr);
     const sub=String(pr.cls).indexOf(SUB)>=0;
     // The first Splinter child: its script's own fields (bundle 68474-68480), read once.
     if(sub&&cfg.x.fields&&!R.fieldsRead){R.fieldsRead=true;rec['child-fields']={cls:pr.cls,ms:t,'rest-delay-s':rd('child field',()=>p.ExplosionTimeAfterProjectileRest),
      'max-damage':rd('child field',()=>p.MaxExplosionDamage),'min-damage':rd('child field',()=>p.MinimumExplosionDamage),'clamp-cm':rd('child field',()=>p.MaxExplosionClampDistance),
      'friendly-fire':rd('child field',()=>p.bAllowFriendlyFire)};}
     if(sub&&cfg.x.burst&&!R.burst){R.burst={on:true,started:t,stopped:null,why:null,count:0,lastBoom:null,next:t};}
    }
    const age=t-pr.first,gap=age<=1000?0:age<=6000?100:500;
    const exploded=rd('exploded',()=>!!p.bExploded);
    if(exploded===true&&pr['exploded-at']===null){
     pr['exploded-at']=t;pr['exploded-place']=rd('actor place',()=>vec(p.K2_GetActorLocation()));
     if(R.burst&&String(pr.cls).indexOf(SUB)>=0)R.burst.lastBoom=t;
     if(cfg.x.boom&&R.boomAt===null){R.boomAt=t;rec.boom={at:t,cls:pr.cls,place:pr['exploded-place'],pictures:cfg.x.boom.slice()};for(const b of cfg.x.boom)at(t+b,'boom picture',()=>picture('boom+'+b));}
    }
    // At rest: the first tick before its explosion whose speed is under REST_SPEED cm/s (the child's timer starts at rest,
    // bundle 68561-68563); and whether it moved again after that.
    const v=rd('velocity',()=>p.ProjectileMovementComp?vec(p.ProjectileMovementComp.Velocity):null);
    if(Array.isArray(v)){const sp=Math.hypot(v[0],v[1],v[2]);
     if(sp<REST_SPEED&&pr['rest-at']===null&&pr['exploded-at']===null){pr['rest-at']=t;pr['rest-place']=rd('actor place',()=>vec(p.K2_GetActorLocation()));}
     else if(sp>=REST_SPEED&&pr['rest-at']!==null&&pr['moved-after-rest']===null)pr['moved-after-rest']=t;}
    if(pr.rows.length<pr.cap&&t-pr.lastRow>=gap){
     const mv=p.ProjectileMovementComp;
     pr.rows.push([t,rd('actor',()=>vec(p.K2_GetActorLocation())),
      pr['simulation-readable']===true?rd('simulation',()=>vec(mv.GetMovementStateLocation())):null,
      rd('collision',()=>{const c=p.CollisionComp||p.K2_GetRootComponent();return c?vec(c.K2_GetComponentLocation()):null;}),
      rd('velocity',()=>mv?vec(mv.Velocity):null),exploded===true?1:0]);
     pr.lastRow=t;
    }
   }
   for(const [p,pr] of R.projectiles)if(pr.gone===null&&!seen.has(p))pr.gone=t;
   // The picture series: every BURST_GAP ms from the first child to BURST_TAIL ms after the last explosion, while no
   // child is still in the air or on its timer.
   if(R.burst&&R.burst.on){
    const b=R.burst,waiting=Array.from(R.projectiles.values()).some(x=>String(x.cls).indexOf(SUB)>=0&&x['exploded-at']===null&&x.gone===null);
    if(b.count>=BURST_MAX){b.on=false;b.stopped=t;b.why='at-most-'+BURST_MAX;}
    else if(!waiting&&b.lastBoom!==null&&t-b.lastBoom>=BURST_TAIL){b.on=false;b.stopped=t;b.why='one-second-after-the-last-explosion';}
    else if(t>=b.next){b.count++;b.next=b.next+BURST_GAP;picture('burst '+b.count);}
   }
   const ability=rd('ability instance',()=>slotItem().GetPrimaryAbilityInstance());
   const states=[];
   if(ability&&!isErr(ability)){
    for(const [name,state,running] of machineStates(ability)){
     states.push([name,state]);
     const v=state+'|'+running;
     if(R.lastAbility[name]!==v){R.lastAbility[name]=v;if(rec['ability-states'].length<MAX_CHANGES)rec['ability-states'].push([t,name,state,running]);}
    }
   }
   let thTags=null;
   if(cfg.x.every||R.ticks%SLOW_EVERY===0){thTags=tagsNow(t);}
   if(rec.hold)holdTick(t,states,thTags);
   if(cfg.x.hp){const d=findDummy(),h=hpOf(d),v=(d===R.dummy?'':'other ')+h;if(v!==R.lastHp){R.lastHp=v;if(rec['dummy-hp'].length<400)rec['dummy-hp'].push([t,h,d===R.dummy?1:0]);}}
   if(cfg.x.redeploy){const r=redeployState(),v=r.join('|');if(v!==R.lastRedeploy){R.lastRedeploy=v;if(rec['redeploy-states'].length<MAX_CHANGES)rec['redeploy-states'].push([t].concat(r));}}
   if(R.ticks%SLOW_EVERY===0)slow(t);
   if(t-R.lastCensus>=CENSUS_MS){R.lastCensus=t;census(t);}
  }
  // Tags of the dummy, the thrower and (where asked) the other body, as changes: every tick where a duration is the
  // reading, else every SLOW_EVERY ticks. Returns the thrower's tags.
  function tagsNow(t){
   const sides=[['dummy',rd('dummy tags',()=>{const d=findDummy();return d?avatarTags(d.AvatarState):[];})],['thrower',rd('thrower tags',()=>avatarTags(R.body.AvatarState))]];
   if(cfg.x.other)sides.push(['other',rd('other tags',()=>{const o=otherBody();return o?avatarTags(o.AvatarState):[];})]);
   for(const [side,tags] of sides){
    if(!Array.isArray(tags))continue;
    const old=R.lastTags[side]||[];
    for(const g of tags)if(!old.includes(g)&&rec['tag-changes'].length<MAX_TAG_CHANGES)rec['tag-changes'].push([t,side,'+',g]);
    for(const g of old)if(!tags.includes(g)&&rec['tag-changes'].length<MAX_TAG_CHANGES)rec['tag-changes'].push([t,side,'-',g]);
    R.lastTags[side]=tags.slice();
   }
   return sides[1][1];
  }
  function slow(t){
   const d=dummyState(false),th=throwerState();
   // The dummy of this use died: its health read 0 or less, or another dummy now answers.
   if(rec['dummy-died']===null&&((typeof d.health==='number'&&d.health<=0)||d.same===false||!!d.error||isErr(d.health)))rec['dummy-died']=t;
   const dv=d.health+'|'+d.armour,tv=th.health+'|'+th.armour;
   if(dv!==R.lastDummy){R.lastDummy=dv;if(rec['dummy-changes'].length<MAX_CHANGES)rec['dummy-changes'].push([t,d.health,d.armour,d.name||null]);}
   if(tv!==R.lastThrower){R.lastThrower=tv;if(rec['thrower-changes'].length<MAX_CHANGES)rec['thrower-changes'].push([t,th.health,th.armour]);}
   const c=itemCount();
   if(c!==R.lastCount){R.lastCount=c;if(rec['count-changes'].length<20)rec['count-changes'].push([t,c]);}
  }
  function census(t){
   const all=list(AActor);
   const now=new Set(all);
   const thrower=rd('thrower place',()=>vec(R.body.K2_GetActorLocation()));
   const aimP=R.aimPoint?[Math.round(R.aimPoint.X),Math.round(R.aimPoint.Y),Math.round(R.aimPoint.Z)]:null;
   for(const a of all){
    if(R.before.has(a)||R.tracked.has(a))continue;
    if(pendingKill(a))continue;
    const cls=short(a)||'?';
    if(/^BP_Spectre_Bot_ShootingRange_Dummy_C/.test(cls)){if(rec['dummy-replaced']===null)rec['dummy-replaced']=t;R.before.add(a);continue;}
    if(R.tracked.size>=MAX_TRACKED){R.otherNew.set(cls,(R.otherNew.get(cls)||0)+1);R.before.add(a);continue;}
    let n=0;for(const x of R.tracked.values())if(x.cls===cls)n++;
    R.tracked.set(a,{cls,n,first:t,gone:null,'life-span':rd('life span',()=>Math.round(a.GetLifeSpan()*100)/100),
     name:text(a),owner:rd('owner',()=>text(a.GetOwner())),hidden:rd('hidden',()=>!!a.bHidden),
     columns:['ms','place','from-aim-cm','from-thrower-cm'],samples:[],lastSample:-1e9,machines:{}});
   }
   for(const [a,tr] of R.tracked){
    if(tr.gone!==null)continue;
    if(!now.has(a)||pendingKill(a)){tr.gone=t;continue;}
    if(t-tr.lastSample>=TRACK_SAMPLE_MS&&tr.samples.length<40){
     const p=rd('actor place',()=>vec(a.K2_GetActorLocation()));const pv=isErr(p)?null:p;
     tr.samples.push([t,p,dist(pv,aimP),dist(pv,isErr(thrower)?null:thrower)]);tr.lastSample=t;
    }
    for(const [name,state,running] of machineStates(a)){
     const v=state+'|'+running;
     if(tr.machines[name]!==v){tr.machines[name]=v;if(rec['actor-states'].length<MAX_CHANGES)rec['actor-states'].push([t,tr.cls,tr.n,name,state,running]);}
    }
   }
  }
 }
})();
