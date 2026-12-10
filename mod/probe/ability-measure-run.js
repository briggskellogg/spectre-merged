// PROBE, for an unattended test session only (the ability measuring sessions
// abil1a and abil1b; terms: tools/pending/abilities/measure/terms.md). Not part
// of any build and not a step of the range setup. It presses ORIGINAL ACTIONS BY
// NAME through the engine's test input and turns the view, so it must never run
// with a player at the controls.
//
// What it is for: the owner's order of 2026-12-09 ("go test all 27 abilities
// yourself in practice and fix what doesnt work. start with the see through walls
// and the throwables that do nothing"). It measures what really happens when one
// ability is used in the practice range on the build as it is, so that each later
// repair can be judged against it. It repairs nothing and installs nothing.
//
// What it does in the game, and nothing else:
//   - aims: pawn.ForceViewRotation(r) and controller.SetControlRotation(r) with
//     r = LibMath.FindLookAtRotation(eye, aim point), as
//     mod/probe/grenade-effects-1205.js 185-186 did;
//   - presses and releases original actions through the engine's test input
//     (the entry mod/probe/kit-abilities.js 97 uses): the slot action
//     (PrimaryEquipment / SecondaryEquipment / TertiaryEquipment), the left button
//     as the player's left button sends it (Fire and AbilityConfirm together,
//     kit-abilities.js 76-81), and for the shot test Fire alone and, only if the
//     item held at the start is not in hand, that item's own equip action
//     (GetItemEquipInputName, as mod/probe/three-body-keys.js 35-36);
//   - asks the picture probe for pictures (global.screenShots.take, only while
//     mod/probe/screen-shot.js 'follow-on' is set) and marks the sound capture
//     (global.soundCapture.mark, only while mod/probe/sound-capture.js has one open).
// Everything else is a read: no setter, no listener, no wrapper, no spawn. The
// game's own sight and shot tests are CALLED, and they only trace:
// LibScript.CheckPawnLineOfSightToActor (shipping-bundle.js 71203-71226, the
// Visibility channel 3 from the pawn's Head socket), LibTrace.LineTraceShot
// (71811-71815, the Shot channel) and LibTrace.LineTraceByCollisionChannel
// (71835-71839); LibTrace and LibScript are the game's globals (71857, 71398).
//
// Words (global.scriptStageWord, set by the runner's 'script:' stage):
//   use-<ability>   one use, scheduled in the game; the reply comes at once.
//                   <ability>: forcefield, prepared-wall, partition, vector-wall,
//                   smoke-shift, hyper-dome, hex-barrier, nano-sphere, patches,
//                   dazzler, recon-wing, glare-burst, splinter-grenade, meltdown,
//                   dead-zone, wave-scan, arc-sentry, pulsefinder.
//                   The stage's wait must outlast 'stage-wait-s' of the word
//                   'abilities'.
//   collect-<n>     page n (1 to 4) of the last use's record, as text: the
//                   pages joined in order are the record's JSON.
//   state           (default) whether a use is running; the uses so far.
//   stop            ends a running use at once: every held input released.
//   abilities       the table below with each use's length.
// One use, times from its start K (when the kit is ready, at most 4 s after the
// word): aim at the aim point; +300 ms facing read and the traces without the
// ability; for walls with a shot test a control shot at the dummy (+400 to
// +1300) and the aim again; a picture; the slot action pressed at T (+600, or
// +1900 with the control shot) and released 150 ms later; for abilities used
// with the left button the aim again at T+1000, the facing read at T+1050 and the
// left button at T+1100 (released +150; the item in hand is read just before the
// press). The use moment U is the left press
// (or T). At U plus each of the ability's moments: every actor the use brought,
// the traces, for walls each actor's components and wall fields and traces
// across it, the dummy, the thrower, a picture. For walls with a shot test: at
// U+shot the original weapon is fired once at the dummy through the wall
// (Fire, 60 ms), the dummy's and the ability actors' health read before and
// 650 ms after, and the aim put back on the aim point. The use ends at U+window.
// All the time (20 ms timer): every new ability projectile's actor place against
// its simulated place (GetMovementStateLocation), its collision component and
// velocity; the ability's state machines; every 100 ms the dummy's and the
// thrower's health, armour and tags and the item's count; every 250 ms a census
// of all actors (new ones tracked: class, place, distance from the aim point and
// from the thrower, state machines, gone).
// A use is VALID only if the kit holds the expected item in the slot with a charge
// of at least 1, the body stands 150 to 700 cm from the dummy, both facing reads
// have the dummy within 3 degrees of the view's yaw and the aim point within 3
// degrees of the view, and, for abilities used with the left button, the item in
// hand at the left press (the game's own reader, GetPrimaryEquippedItem) is the
// ability's item: otherwise Fire goes to the weapon and its hit would read as the
// ability's effect. The press is still made and recorded. Every trace hit says
// whether the actor met is one an earlier use left standing ('leftover'); the
// reader judges that.
// Every press is released on every way out: the end, 'stop', a step that throws,
// the body changing, the hard end (14 s + window after the word).
// Reply labels are lower-case and hyphenated: the engine rewrites reflected names
// in script text, string literals included. Item class names are therefore given
// as character codes (read from logs/feel-codexcoverage1205m-kit-current-*-select.json).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const VERSION=1,MAX_REPLY=44000,PAGE=30000,PAGE_ESCAPED=42000,MAX_PAGES=4;
 const TICK_MS=20,SLOW_EVERY=5,CENSUS_MS=250,TRACK_SAMPLE_MS=500,KIT_WAIT_MS=4000,KIT_POLL_MS=250;
 const FACING_LIMIT_DEG=3,STAND_MIN_CM=150,STAND_MAX_CM=700,HARD_EXTRA_MS=6000;
 const MAX_PROJECTILES=12,MAX_ROWS=220,MAX_TRACKED=30,MAX_EXAMINED=8,MAX_COMPONENTS=10,MAX_CHANGES=120,MAX_ERRORS=40;
 const VIS=3,LEFT=['Fire','AbilityConfirm'];
 const SLOT_ACTION={primary:'PrimaryEquipment',secondary:'SecondaryEquipment',tertiary:'TertiaryEquipment'};
 const MACHINES=['ThrowSM','ThrowProjectileSM','AbilitySM','AbilityStateMachine','StateMachine','ActivateableSM','ActorSM','WallSM','BarrierSM','IceBlockSM','PlaceSM','FindPingSM','PingLocationSM','SpawnReconAtLocationSM','SensorStateMachine','SeekerSM','ScoutSeekerSM','DistortionFieldSM','AuraSM','MineSM','ProjectileSM','SplinterSpawnerStateMachine','SmokerStateMachine','SheildRecallSM','ShieldRecallSM'];
 const A=(slot,item,aim,left,kind,moments,window,shot)=>({slot,item,aim,left,kind,moments,window,shot});
 const ABILITIES={
  'forcefield':A('primary',[66,80,95,70,111,114,99,101,102,105,101,108,100,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',false,'wall',[500,2000,4000],7000,0),
  'prepared-wall':A('secondary',[66,80,95,80,114,101,112,87,97,108,108,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'wall',[500,2000,6000],11000,2600),
  'partition':A('primary',[66,80,95,65,82,68,101,118,105,99,101,95,87,97,108,108,95,80,114,111,106,101,99,116,105,108,101,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'wall',[500,2000,4500],10000,2600),
  'vector-wall':A('secondary',[66,80,95,77,111,109,101,110,116,117,109,95,83,101,99,111,110,100,97,114,121,95,76,105,103,104,116,87,97,108,108,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',true,'wall',[300,600,2000,6000],9000,0),
  'smoke-shift':A('primary',[66,80,95,65,114,101,97,67,111,110,116,114,111,108,95,86,105,115,105,111,110,66,108,111,99,107,101,114,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'wall',[1500,3000,8000],15500,3600),
  'hyper-dome':A('tertiary',[66,80,95,86,97,110,103,117,97,114,100,95,84,101,114,116,105,97,114,121,95,80,97,116,104,109,97,107,101,114,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'wall',[2000,5000,12000],19000,5600),
  'hex-barrier':A('primary',[66,80,95,71,117,97,114,100,105,97,110,95,66,101,101,95,66,97,114,114,105,101,114,95,69,113,117,105,112,109,101,110,116,95,84,83,95,67],'floor-short-150',true,'wall',[500,2000,6000],10000,2600),
  'nano-sphere':A('tertiary',[66,80,95,77,111,109,101,110,116,117,109,95,84,101,114,116,105,97,114,121,95,76,105,103,104,116,110,105,110,103,66,97,108,108,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',true,'thrown',[500,2000,6000],9000,0),
  'patches':A('primary',[66,80,95,86,97,110,103,117,97,114,100,95,80,114,105,109,97,114,121,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'thrown',[500,2000,6000,11000],13000,0),
  'dazzler':A('secondary',[66,80,95,86,97,110,103,117,97,114,100,95,83,101,99,111,110,100,97,114,121,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',true,'thrown',[500,1200,3000],6000,0),
  'recon-wing':A('primary',[66,80,95,82,101,99,111,110,95,69,110,104,97,110,99,101,100,95,83,101,99,111,110,100,97,114,121,95,82,101,118,101,97,108,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'thrown',[500,2000,4500],8000,0),
  'glare-burst':A('tertiary',[66,80,95,82,101,99,111,110,95,84,101,114,116,105,97,114,121,95,67,104,97,114,103,101,70,108,97,115,104,95,69,113,117,105,112,109,101,110,116,95,116,115,95,67],'dummy',true,'thrown',[500,1500,3000,5000],8000,0),
  'splinter-grenade':A('primary',[66,80,95,83,111,108,100,105,101,114,95,83,112,108,105,110,116,101,114,71,114,101,110,97,100,101,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-120',true,'thrown',[1500,3000,5000],7000,0),
  'meltdown':A('secondary',[66,80,95,65,114,101,97,67,111,110,116,114,111,108,95,83,101,99,111,110,100,97,114,121,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-30',true,'thrown',[1500,4000,8000],10000,0),
  'dead-zone':A('tertiary',[66,80,95,65,82,68,101,118,105,99,101,95,68,105,115,116,111,114,116,105,111,110,70,105,101,108,100,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-60',true,'thrown',[1000,5000,10500],12500,0),
  'wave-scan':A('primary',[66,80,95,76,111,111,107,111,117,116,95,80,114,105,109,97,114,121,95,80,117,108,115,101,83,99,97,110,95,69,113,117,105,112,109,101,110,116,95,67],'floor-beyond-250',true,'thrown',[1000,3000,8000,13000],15000,0),
  'arc-sentry':A('tertiary',[66,80,95,76,111,111,107,111,117,116,95,84,101,114,116,105,97,114,121,95,87,97,116,99,104,101,114,83,101,110,116,114,121,95,69,113,117,105,112,109,101,110,116,95,67],'floor-short-150',true,'thrown',[1000,3000,6000],9000,0),
  // Pulsefinder (Umbra's reveal; the SecondaryEquipment slot holds it, tools/pending/kits/Recon.md 9-12). It is used
  // on the slot key alone (offhand, Recon.md 119, 135-136: a left press would fire the pistol), aimed at the dummy.
  // Its sensor runs 30 s (SensorDuration, Recon.md 118), a wave 0.4 s after the start and then every 2 s: the window
  // covers the whole sensor so that no wave of it is taken for the next use's own.
  'pulsefinder':A('secondary',[66,80,95,80,114,105,109,97,114,121,95,82,101,99,111,110,95,72,101,97,114,116,98,101,97,116,83,101,110,115,111,114,95,69,113,117,105,112,109,101,110,116,95,67],'dummy',false,'thrown',[600,2600,8000,16000,31000],32000,0)
 };
 const out={probe:'ability-measure-run',version:VERSION,word};
 const st=global.abilityMeasure||(global.abilityMeasure={serial:0,run:null,last:null,history:[],left:[]});
 try{
  let m;
  if(word==='state'){stateInto(out);}
  else if(word==='abilities'){out.abilities=tableOf();}
  else if(word==='stop'){
   const run=st.run;
   if(run&&!run.rec.done){run.finish('stopped-from-outside');out.stopped=true;}else out.stopped=false;
   out['still-held']=run?run.held.slice():[];
   stateInto(out);
  }
  else if((m=/^use-([a-z-]+)$/.exec(word))!==null){Object.assign(out,begin(m[1]));}
  else if((m=/^collect-([1-9])$/.exec(word))!==null){Object.assign(out,page(Number(m[1])));}
  else throw Error('unknown word');
 }catch(e){out.error='ERROR: '+String(e).slice(0,200);}
 let reply;
 try{reply=JSON.stringify(out);}catch(e){reply=JSON.stringify({probe:'ability-measure-run',word,error:'ERROR: reply not serialisable: '+String(e).slice(0,100)});}
 if(reply.length>MAX_REPLY)reply=JSON.stringify({probe:'ability-measure-run',word,error:'ERROR: reply exceeded bound','reply-characters':reply.length});
 return reply;

 // ---- the words ----
 function waitFor(c){
  const pre=c.shot?1900:600,leftDelay=c.left?1100:0;
  return {pre,'left-delay':leftDelay,'stage-wait-s':Math.ceil((KIT_WAIT_MS+pre+leftDelay+c.window+1500)/1000)};
 }
 function tableOf(){
  const t={};
  for(const k of Object.keys(ABILITIES)){const c=ABILITIES[k];t[k]=Object.assign({slot:c.slot,aim:c.aim,left:c.left,kind:c.kind,moments:c.moments.slice(),window:c.window,shot:c.shot},waitFor(c));}
  return t;
 }
 function stateInto(o){
  const run=st.run;
  o.running=!!(run&&!run.rec.done);
  o.current=run?{use:run.rec.use,serial:run.rec.serial,done:run.rec.done,ms:run.now(),steps:run.rec.steps.slice(-6)}:null;
  o.history=st.history.slice(-30);
 }
 function page(n){
  const run=st.run;
  if(!run)return {error:'ERROR: no use recorded in this script context'};
  const r={use:run.rec.use,serial:run.rec.serial,page:n,done:run.rec.done};
  if(!run.rec.done){r.error='ERROR: the use is still running';r.ms=run.now();r.steps=run.rec.steps.slice(-8);return r;}
  r.pages=run.pages.length;r['record-characters']=run.size;
  if(n>run.pages.length){r.beyond=true;r.chunk=null;return r;}
  r.chunk=run.pages[n-1];
  return r;
 }

 // ---- one use ----
 function begin(key){
  const cfg=ABILITIES[key];
  if(!cfg)throw Error('unknown ability');
  if(st.run&&!st.run.rec.done)throw Error('a use is still running');
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('original standalone range required');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('original engine input test methods unavailable');
  const body=pc.K2_GetPawn();
  if(!body)throw Error('no possessed body');
  const world=GWorld,t0=Date.now();
  const R={pc,input,body,world,cfg,key,held:[],timers:[],tick:null,before:null,projectiles:new Map(),tracked:new Map(),otherNew:new Map(),
   ticks:0,lastTick:null,maxGap:0,lastCensus:-1e9,lastAbility:{},lastDummy:null,lastThrower:null,lastTags:{dummy:[],thrower:[]},lastCount:null,
   aimPoint:null,dropped:{},startItem:null,startInput:null,startIsWeapon:false,leftSet:new Set(),pages:[],size:0};
  R.now=()=>Date.now()-t0;
  st.serial++;
  const rec=R.rec={probe:'ability-measure-run',version:VERSION,use:key,serial:st.serial,'started-at':t0,
   config:Object.assign({slot:cfg.slot,aim:cfg.aim,left:cfg.left,kind:cfg.kind,moments:cfg.moments.slice(),window:cfg.window,shot:cfg.shot},waitFor(cfg)),
   'item-expected':String.fromCharCode.apply(null,cfg.item),kit:null,times:{},steps:[],stand:null,aim:null,
   'facing-before':null,'facing-at-use':null,'in-hand-at-use':null,valid:false,'invalid-why':[],'start-item':null,'start-input':null,'start-is-weapon':null,
   baseline:null,leftovers:null,control:null,moments:[],shot:null,projectiles:[],'projectiles-dropped':[],tracked:[],'other-new':[],
   'ability-states':[],'actor-states':[],'dummy-changes':[],'thrower-changes':[],'tag-changes':[],'count-changes':[],
   'count-before':null,'count-end':null,ticks:null,pictures:[],end:null,errors:[],done:false,trimmed:0,'dummy-replaced':null};
  st.run=R;
  R.finish=finish;
  step('word');
  R.timers.push(setTimeout(()=>guard('kit-wait',kitWait),0));
  R.timers.push(setTimeout(()=>guard('hard-end',()=>finish('hard-end')),KIT_WAIT_MS+4000+cfg.window+HARD_EXTRA_MS));
  return {scheduled:true,use:key,serial:rec.serial,'stage-wait-s':rec.config['stage-wait-s']};

  // -- plumbing --
  function step(label){if(rec.steps.length<200)rec.steps.push([R.now(),label]);}
  function err(label,e){if(rec.errors.length<MAX_ERRORS)rec.errors.push(R.now()+' '+label+': '+String(e).slice(0,140));}
  function rd(label,fn){
   try{const v=fn();return v===undefined?'ERROR: '+label+': missing':v;}
   catch(e){err(label,e);return 'ERROR: '+label+': '+String(e).slice(0,100);}
  }
  function isErr(v){return typeof v==='string'&&v.indexOf('ERROR: ')===0;}
  function same(a,b){if(!a||!b)return false;if(a===b)return true;try{return String(a)===String(b);}catch(e){return false;}}
  function has(o,name){try{return !!o&&o[name]!==undefined;}catch(e){return false;}}
  function text(v){try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}}
  function short(v){const s=text(v);if(!s)return null;const m=/^\[([A-Za-z0-9_]+?)(_\d+)? -/.exec(s);return m?m[1]:s.slice(0,60);}
  function finite(v){return !!v&&Number.isFinite(v.X)&&Number.isFinite(v.Y)&&Number.isFinite(v.Z);}
  function vec(v){return finite(v)?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;}
  function dist(a,b){return a&&b?Math.round(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])):null;}
  function pendingKill(a){try{return UJavascriptLibrary.IsPendingKill(a);}catch(e){return true;}}
  function list(cls){return Array.from(LibGameplay.GetAllActorsOfClass(world,cls).OutActors);}
  function mk(x,y,z){return FVector.makeVector(x,y,z);}
  function n180(a){return ((a%360)+540)%360-180;}
  function r1(x){return Math.round(x*10)/10;}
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
   step('press '+action);mark('press '+action);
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
   try{end.dummy=dummyState();end.thrower=throwerState();rec['count-end']=itemCount();}catch(e){err('end reads',e);}
   try{
    const classes={},present=[];
    for(const [a,t] of R.tracked){classes[t.cls]=(classes[t.cls]||0)+1;if(t.gone===null&&!pendingKill(a))present.push(t.cls);}
    end['new-classes']=Object.keys(classes).map(c=>[c,classes[c]]);end['still-present']=present;
   }catch(e){err('end census',e);}
   rec.end=end;
   rec.ticks={count:R.ticks,'max-gap-ms':R.maxGap,'mean-gap-ms':R.ticks>1&&rec.times.k!==undefined?Math.round((R.lastTick-rec.times.k)/(R.ticks-1)):null};
   rec.projectiles=Array.from(R.projectiles.values()).map(p=>{const c=Object.assign({},p);delete c.lastRow;return c;});
   rec.tracked=Array.from(R.tracked.values()).map(t=>{const c=Object.assign({},t);delete c.lastSample;delete c.machines;return c;});
   rec['other-new']=Array.from(R.otherNew.entries());
   rec['projectiles-dropped']=Object.keys(R.dropped).map(c=>[c,R.dropped[c]]);
   // The actors of this use that may still stand when the next use starts (read there as 'leftovers').
   try{
    st.left=st.left.filter(x=>!pendingKill(x.actor)).slice(-40);
    for(const [a,t] of R.tracked)if(t.gone===null&&!pendingKill(a))st.left.push({actor:a,cls:t.cls,use:key});
   }catch(e){err('leftover list',e);}
   rec.done=true;
   serialise();
   st.history.push({use:key,serial:rec.serial,valid:rec.valid,why:end.why,pages:R.pages.length,errors:rec.errors.length});
   if(st.history.length>40)st.history.shift();
  }
  function serialise(){
   let s='';
   for(let level=0;level<8;level++){
    if(level>0)trim(level);
    try{s=JSON.stringify(rec);}catch(e){s=JSON.stringify({probe:'ability-measure-run',use:key,serial:rec.serial,done:true,error:'ERROR: record not serialisable: '+String(e).slice(0,100)});}
    R.pages=split(s);R.size=s.length;
    if(R.pages.length<=MAX_PAGES)return;
   }
   R.pages=split(JSON.stringify({probe:'ability-measure-run',use:key,serial:rec.serial,done:true,error:'ERROR: record too large after trimming','record-characters':s.length}));
  }
  function trim(level){
   const k=Math.pow(2,level);
   rec.trimmed=level;
   for(const p of rec.projectiles)p.rows=p.rows.filter((r,i)=>i<40||i%k===0);
   for(const t of rec.tracked)t.samples=t.samples.filter((r,i)=>i<4||i%k===0);
   rec['actor-states']=rec['actor-states'].slice(0,Math.max(20,Math.floor(MAX_CHANGES/k)));
   if(level>=4)for(const m of rec.moments){m.cross=m.cross?{trimmed:true}:m.cross;}
   if(level>=5)for(const m of rec.moments){m.components=m.components?{trimmed:true}:m.components;}
  }
  function split(s){
   const pages=[];let i=0;
   while(i<s.length){
    let n=Math.min(PAGE,s.length-i);
    while(n>1000&&JSON.stringify(s.slice(i,i+n)).length>PAGE_ESCAPED)n=Math.floor(n*0.8);
    pages.push(s.slice(i,i+n));i+=n;
   }
   if(!pages.length)pages.push('');
   return pages;
  }

  // -- game reads --
  function findDummy(){
   const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
   const all=list(pawnClass).filter(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
   if(all.length<2)return all[0]||null;
   // A killed dummy's body stays for a moment beside its replacement (run deathshow2): the dummy is the one with an avatar state and health.
   return all.find(a=>{try{return !!a.AvatarState&&a.AvatarState.getHealth()>0;}catch(e){return false;}})||all[0];
  }
  function tagNames(value){
   const found=[];
   const walk=v=>{if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&!found.includes(v))found.push(v);}else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);};
   walk(JSON.parse(JSON.stringify(value)));
   return found.slice(0,30);
  }
  function avatarTags(avatar){return tagNames(avatar.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags());}
  function dummyState(){
   const d=rd('dummy',()=>findDummy());
   if(isErr(d))return {error:d};
   if(!d)return {error:'ERROR: no dummy'};
   return {name:text(d),health:rd('dummy health',()=>d.AvatarState.getHealth()),armour:rd('dummy armour',()=>d.AvatarState.getArmor()),
    tags:rd('dummy tags',()=>avatarTags(d.AvatarState)),at:rd('dummy place',()=>vec(d.K2_GetActorLocation()))};
  }
  function throwerState(){
   const b=R.body;
   return {health:rd('thrower health',()=>b.AvatarState.getHealth()),armour:rd('thrower armour',()=>b.AvatarState.getArmor()),
    tags:rd('thrower tags',()=>avatarTags(b.AvatarState)),at:rd('thrower place',()=>vec(b.K2_GetActorLocation()))};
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
   const m=/^floor-(short|beyond)-([0-9]+)$/.exec(kind);
   if(!m)throw Error('unknown aim kind');
   const n=Number(m[2])*(m[1]==='short'?-1:1);
   return {X:D.X+ux*n,Y:D.Y+uy*n,Z:D.Z-half};
  }
  function aimAt(P,label){
   const v=eyeView(),E=v.OutLocation;
   const rot=LibMath.FindLookAtRotation(E,mk(P.X,P.Y,P.Z));
   R.body.ForceViewRotation(rot);R.pc.SetControlRotation(rot);
   step('aimed '+label);
  }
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
   f['yaw-off']=r1(n180(yaw-Math.atan2(D.Y-E.Y,D.X-E.X)*180/Math.PI));
   f['dummy-off']=angle(D);
   f['aim-off']=P?angle(P):null;
   f['dummy-cm']=Math.round(Math.hypot(D.X-E.X,D.Y-E.Y));
   const cam=rd('camera rotation',()=>R.pc.PlayerCameraManager.GetCameraRotation());
   f['camera-yaw-off']=isErr(cam)||!cam?cam:r1(n180(n180(cam.Yaw)-Math.atan2(D.Y-E.Y,D.X-E.X)*180/Math.PI));
   f.valid=Math.abs(f['yaw-off'])<=FACING_LIMIT_DEG&&(f['aim-off']===null||f['aim-off']<=FACING_LIMIT_DEG);
   return f;
  }
  function hitOf(h){
   if(!h)return null;
   return {blocking:rd('hit blocking',()=>!!h.bBlockingHit),actor:rd('hit actor',()=>short(h.Actor)),own:rd('hit own',()=>!!h.Actor&&R.tracked.has(h.Actor)),
    leftover:rd('hit leftover',()=>!!h.Actor&&R.leftSet.has(h.Actor)),
    component:rd('hit component',()=>text(h.Component)),distance:rd('hit distance',()=>Math.round(h.Distance)),at:rd('hit place',()=>vec(h.Location))};
  }
  function traces(){
   const d=findDummy(),b=R.body;
   if(!d)return {error:'ERROR: no dummy'};
   const E=eyeView().OutLocation,D=d.K2_GetActorLocation();
   const H=rd('dummy head',()=>d.Mesh.GetSocketLocation('Head'));
   const t={};
   t['sight-body-to-dummy']=rd('sight body to dummy',()=>{const r=LibScript.CheckPawnLineOfSightToActor(b,d,[],world);return {seen:!!r.$,first:hitOf(r.OutHit)};});
   t['sight-dummy-to-body']=rd('sight dummy to body',()=>{const r=LibScript.CheckPawnLineOfSightToActor(d,b,[],world);return {seen:!!r.$,first:hitOf(r.OutHit)};});
   t['vis-forward']=rd('vis forward',()=>hitOf(LibTrace.LineTraceByCollisionChannel(E,D,[b],VIS,world)));
   t['shot-forward']=rd('shot forward',()=>hitOf(LibTrace.LineTraceShot(E,D,[b],world)));
   t['vis-back']=isErr(H)?H:rd('vis back',()=>hitOf(LibTrace.LineTraceByCollisionChannel(H,E,[d],VIS,world)));
   t['shot-back']=isErr(H)?H:rd('shot back',()=>hitOf(LibTrace.LineTraceShot(H,E,[d],world)));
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
   for(const [a,t] of examined().slice(0,6)){
    const centres=[];
    const al=rd('actor place',()=>a.K2_GetActorLocation());
    if(!isErr(al)&&finite(al))centres.push(['actor',al]);
    if(has(a,'BlockingCollisionComponents')){
     const mid=rd('middle blocking box',()=>{const arr=Array.from(a.BlockingCollisionComponents);return arr.length?arr[Math.floor(arr.length/2)].K2_GetComponentLocation():null;});
     if(!isErr(mid)&&finite(mid))centres.push(['middle-box',mid]);
    }
    for(const [which,C] of centres)res.push({actor:t.cls,centre:which,at:vec(C),z:Math.round(E.Z),along:one(C,u),across:one(C,nrm)});
   }
   return res;
  }
  function componentsOf(a){
   const comps=rd('components',()=>Array.from(a.K2_GetComponentsByClass(UPrimitiveComponent)));
   if(isErr(comps))return {error:comps};
   const r={count:comps.length,list:[]};
   for(const c of comps.slice(0,MAX_COMPONENTS)){
    r.list.push({name:text(c),enabled:rd('collision enabled',()=>c.GetCollisionEnabled()),profile:rd('collision profile',()=>String(c.GetCollisionProfileName()).slice(0,40)),
     'vis-response':rd('response 3',()=>c.GetCollisionResponseToChannel(3)),'shot-response':rd('response 14',()=>c.GetCollisionResponseToChannel(14)),
     visible:rd('visible',()=>c.IsVisible()),at:rd('component place',()=>vec(c.K2_GetComponentLocation()))});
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
   if(has(a,'HealthComponent'))f.health=rd('actor health',()=>a.HealthComponent.GetCurrentHealth());
   if(has(a,'HitMesh'))f['hit-mesh']=rd('hit mesh',()=>a.HitMesh.GetCollisionEnabled());
   if(has(a,'ShieldStaticMesh'))f['shield-mesh']=rd('shield mesh',()=>a.ShieldStaticMesh.GetCollisionEnabled());
   f['life-span']=rd('life span',()=>Math.round(a.GetLifeSpan()*100)/100);
   return f;
  }
  function actorHealths(){
   const h=[];
   for(const [a,t] of examined())if(has(a,'HealthComponent'))h.push([t.cls,t.n,rd('actor health',()=>a.HealthComponent.GetCurrentHealth())]);
   return h;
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
    if(k.complete===true&&k.match&&k['charge-ok']){step('kit ready');main();return;}
    if(R.now()>=deadline){rec['invalid-why'].push('kit-not-ready');finish('kit-not-ready');return;}
    R.timers.push(setTimeout(poll,KIT_POLL_MS));
   });
   poll();
  }
  function main(){
   const K=R.now();rec.times.k=K;
   const d=findDummy();
   if(!d){rec['invalid-why'].push('no-dummy');finish('no-dummy');return;}
   const E=eyeView().OutLocation;
   R.aimPoint=aimPointOf(cfg.aim,d,E);
   rec.aim={kind:cfg.aim,point:vec(R.aimPoint),eye:vec(E),'dummy-at':vec(d.K2_GetActorLocation())};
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
   R.startIsWeapon=!!R.startItem&&!isErr(equipment)&&!equipment.some(x=>same(x,R.startItem));
   rec['start-is-weapon']=R.startIsWeapon;
   const inp=R.startItem?rd('equip input',()=>String(R.body.GetItemEquipInputName(R.startItem))):null;
   R.startInput=inp&&!isErr(inp)&&/^[A-Za-z]+$/.test(inp)?inp:null;rec['start-input']=inp;
   rec['count-before']=itemCount();R.lastCount=rec['count-before'];
   rec.leftovers=leftovers();
   aimAt(R.aimPoint,'aim-point');
   R.tick=setInterval(()=>{if(rec.done)return;try{tick();}catch(e){err('tick',e);finish('tick-threw');}},TICK_MS);
   at(K+300,'facing before',()=>{
    rec['facing-before']=facing('before',R.aimPoint);
    rec.baseline={traces:traces(),dummy:dummyState(),thrower:throwerState()};
   });
   let T;
   if(cfg.shot){
    rec.control={};
    shotSequence(rec.control,K+400,false);
    at(K+1350,'aim back',()=>aimAt(R.aimPoint,'aim-point'));
    at(K+1650,'facing before 2',()=>{rec['facing-before']=facing('before',R.aimPoint);});
    at(K+1700,'picture before',()=>picture('before'));
    T=K+1900;
   }else{
    at(K+400,'picture before',()=>picture('before'));
    T=K+600;
   }
   rec.times['t-slot']=T;
   const slotAction=SLOT_ACTION[cfg.slot];
   at(T,'slot press',()=>press(slotAction));
   at(T+150,'slot release',()=>release(slotAction));
   let U=T;
   if(cfg.left){
    U=T+1100;
    at(T+1000,'aim at use',()=>aimAt(R.aimPoint,'aim-point'));
    at(T+1050,'facing at use',()=>{rec['facing-at-use']=facing('at-use',R.aimPoint);});
    at(U,'left press',()=>{rec['in-hand-at-use']=inHandNow();for(const a of LEFT)press(a);});
    at(U+150,'left release',()=>{for(const a of LEFT)release(a);});
   }else{
    at(T-50,'facing at use',()=>{rec['facing-at-use']=facing('at-use',R.aimPoint);});
   }
   rec.times['t-use']=U;
   for(const m of cfg.moments)at(U+m,'moment '+m,()=>moment(m));
   if(cfg.shot){rec.shot={};shotSequence(rec.shot,U+cfg.shot,true);}
   at(U+cfg.window,'end',()=>finish('window-end'));
  }
  function judge(){
   const why=rec['invalid-why'];
   const fb=rec['facing-before'],fu=rec['facing-at-use'];
   if(!fb||fb.valid!==true)why.push('facing-before-'+(fb?fb['yaw-off']+'-'+fb['aim-off']:'missing'));
   if(!fu||fu.valid!==true)why.push('facing-at-use-'+(fu?fu['yaw-off']+'-'+fu['aim-off']:'missing'));
   if(!rec.kit||rec.kit.match!==true||rec.kit['charge-ok']!==true)why.push('kit');
   if(cfg.left&&rec.times['t-use']!==undefined){
    const h=rec['in-hand-at-use'];
    if(!h||h.match!==true)why.push('not-in-hand-at-use-'+(h?String(h.item).slice(0,60):'not-read'));
   }
   rec.valid=why.length===0;
  }
  // What is in hand at the left press, by the game's own reader of the equipped item.
  function inHandNow(){
   const r={ms:R.now(),item:null,'is-slot-item':null,match:false};
   const h=rd('item in hand',()=>R.body.GetPrimaryEquippedItem());
   if(isErr(h)){r.item=h;return r;}
   r.item=short(h);
   const s=rd('slot item',()=>slotItem());
   r['is-slot-item']=isErr(s)?s:same(h,s);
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
  function shotSequence(slot,S,putBack){
   slot['planned-ms']=S;
   at(S,'shot check',()=>{
    const inHand=rd('item in hand',()=>R.body.GetPrimaryEquippedItem());
    slot['in-hand']=isErr(inHand)?inHand:short(inHand);
    if(!R.startIsWeapon){slot.skipped='the item held at the start is not a weapon';return;}
    let delay=0;
    if(!same(inHand,R.startItem)){
     if(!R.startInput){slot.skipped='no equip input for the start item';return;}
     press(R.startInput);slot['equip-pressed']=R.startInput;
     at(S+80,'equip release',()=>release(R.startInput));
     delay=900;
    }
    at(S+delay,'shot aim',()=>{
     const now=rd('item in hand',()=>R.body.GetPrimaryEquippedItem());
     if(!same(now,R.startItem)){slot.skipped='the weapon is not in hand: '+(isErr(now)?now:short(now));return;}
     const d=findDummy();if(!d){slot.skipped='no dummy';return;}
     const D=dummyPoint(d);
     aimAt(D,'dummy');
     at(S+delay+250,'shot facing',()=>{
      slot.facing=facing('shot',D);
      slot.trace=rd('shot trace',()=>hitOf(LibTrace.LineTraceShot(eyeView().OutLocation,mk(D.X,D.Y,D.Z),[R.body],world)));
      slot['dummy-before']=dummyState();slot['actors-before']=actorHealths();
      picture(putBack?'shot':'control');
     });
     at(S+delay+300,'shot press',()=>{press('Fire');slot['fired-ms']=R.now();});
     at(S+delay+360,'shot release',()=>release('Fire'));
     at(S+delay+1010,'shot after',()=>{slot['dummy-after']=dummyState();slot['actors-after']=actorHealths();});
     if(putBack)at(S+delay+1100,'aim back',()=>aimAt(R.aimPoint,'aim-point'));
    });
   });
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
   r.dummy=dummyState();r.thrower=throwerState();r.count=itemCount();
   r.facing=facing('moment',R.aimPoint);
   rec.moments.push(r);
   picture('m'+m);
  }
  function tick(){
   const t=R.now();
   if(R.lastTick!==null)R.maxGap=Math.max(R.maxGap,t-R.lastTick);
   R.lastTick=t;R.ticks++;
   // Projectiles: the actor's place against its simulated place.
   const seen=new Set();
   for(const p of list(AAbilityProjectile)){
    if(R.before.has(p)||pendingKill(p))continue;
    seen.add(p);
    let pr=R.projectiles.get(p);
    if(!pr){
     if(R.projectiles.size>=MAX_PROJECTILES){const c=short(p)||'?';R.dropped[c]=(R.dropped[c]||0)+1;R.before.add(p);continue;}
     pr={cls:short(p),first:t,gone:null,'exploded-at':null,'exploded-place':null,'life-span':rd('life span',()=>Math.round(p.GetLifeSpan()*100)/100),
      'simulation-readable':rd('simulation reader',()=>!!p.ProjectileMovementComp&&typeof p.ProjectileMovementComp.GetMovementStateLocation==='function'),
      columns:['ms','actor','simulation','collision','velocity','exploded'],rows:[],lastRow:-1e9};
     R.projectiles.set(p,pr);
    }
    const age=t-pr.first,gap=age<=1000?0:age<=6000?100:500;
    const exploded=rd('exploded',()=>!!p.bExploded);
    if(exploded===true&&pr['exploded-at']===null){pr['exploded-at']=t;pr['exploded-place']=rd('actor place',()=>vec(p.K2_GetActorLocation()));}
    if(pr.rows.length<MAX_ROWS&&t-pr.lastRow>=gap){
     const mv=p.ProjectileMovementComp;
     pr.rows.push([t,rd('actor',()=>vec(p.K2_GetActorLocation())),
      pr['simulation-readable']===true?rd('simulation',()=>vec(mv.GetMovementStateLocation())):null,
      rd('collision',()=>{const c=p.CollisionComp||p.K2_GetRootComponent();return c?vec(c.K2_GetComponentLocation()):null;}),
      rd('velocity',()=>mv?vec(mv.Velocity):null),exploded===true?1:0]);
     pr.lastRow=t;
    }
   }
   for(const [p,pr] of R.projectiles)if(pr.gone===null&&!seen.has(p))pr.gone=t;
   // The ability's own machines.
   const ability=rd('ability instance',()=>slotItem().GetPrimaryAbilityInstance());
   if(ability&&!isErr(ability)){
    for(const [name,state,running] of machineStates(ability)){
     const v=state+'|'+running;
     if(R.lastAbility[name]!==v){R.lastAbility[name]=v;if(rec['ability-states'].length<MAX_CHANGES)rec['ability-states'].push([t,name,state,running]);}
    }
   }
   if(R.ticks%SLOW_EVERY===0)slow(t);
   if(t-R.lastCensus>=CENSUS_MS){R.lastCensus=t;census(t);}
  }
  function slow(t){
   const d=dummyState(),th=throwerState();
   const dv=d.health+'|'+d.armour,tv=th.health+'|'+th.armour;
   if(dv!==R.lastDummy){R.lastDummy=dv;if(rec['dummy-changes'].length<MAX_CHANGES)rec['dummy-changes'].push([t,d.health,d.armour,d.name||null]);}
   if(tv!==R.lastThrower){R.lastThrower=tv;if(rec['thrower-changes'].length<MAX_CHANGES)rec['thrower-changes'].push([t,th.health,th.armour]);}
   for(const [side,tags] of [['dummy',d.tags],['thrower',th.tags]]){
    if(!Array.isArray(tags))continue;
    const old=R.lastTags[side];
    for(const g of tags)if(!old.includes(g)&&rec['tag-changes'].length<MAX_CHANGES)rec['tag-changes'].push([t,side,'+',g]);
    for(const g of old)if(!tags.includes(g)&&rec['tag-changes'].length<MAX_CHANGES)rec['tag-changes'].push([t,side,'-',g]);
    R.lastTags[side]=tags.slice();
   }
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
    // A new dummy is the range's replacement for a killed one (about 1.5 s after the kill), not an actor of the ability.
    if(/^BP_Spectre_Bot_ShootingRange_Dummy_C/.test(cls)){if(rec['dummy-replaced']===null)rec['dummy-replaced']=t;R.before.add(a);continue;}
    if(R.tracked.size>=MAX_TRACKED){R.otherNew.set(cls,(R.otherNew.get(cls)||0)+1);R.before.add(a);continue;}
    let n=0;for(const x of R.tracked.values())if(x.cls===cls)n++;
    R.tracked.set(a,{cls,n,first:t,gone:null,'life-span':rd('life span',()=>Math.round(a.GetLifeSpan()*100)/100),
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
