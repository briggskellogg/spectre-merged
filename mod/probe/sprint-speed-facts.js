// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses nothing and writes nothing the game
// decides; it reads, and asks the engine for pictures. Unmeasured: it has never
// run in the game.
//
// What it is for. Run sprint1 (logs/feel-sprint1-script-2/-7-...json) measured the
// script half of sprint working (ability active, state 'sprinting', the tag
// Ability.Status.Sprinting on the avatar state's ability system, one JSGE_SprintSpeed)
// and the speed unchanged (max-speed 504 = 600 x 0.84). In the original the speed
// comes from native code only (tools/pending/sprint/speed.md, speed-candidate.md):
// the movement step (image 0x3271040) eases a value L (movement holder +0x9b8) to 1
// while the ability system it finds from its owner (0x2505dd0, the interface lookup)
// has the Sprinting tag; L blends the held weapon's speed factor and lowers the
// weapon (0x3435a27) and sets the gait (0x32dd750). Three explanations remain:
//   C1  the step's gate fails (or it writes L into the holder's copy): L stays 0
//   C2  the lookup's ability system is another object, without the tag: L stays 0
//   C3  L rises, but the pistol's authored sprint factor (item+0x1330) is 1
// This probe reads what tells them apart from script:
//   - which ability systems the body has, whether they are one object, and the
//     Sprinting tag on each, per sample (C2);
//   - pictures while the tag is on and after it is off: the pistol lowered while
//     the tag is on means L > 0 at the holder the speed getter reads (C3);
//     not lowered and no C2 means C1;
//   - the speed modifier the game's script reads, per sample (L > 0 with a factor
//     other than 1 would move it off 0.84).
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start            sample every 50 ms, at most 400 samples (20 s); pictures as below
//   collect          the next page; 'collect-<n>' gives page n (from 0); the first
//                    collect ends the sampling (why: 'collected')
//   stop             end the sampling and remove global.sprintSpeedFacts
//   (anything else)  the overview
// The state is global.sprintSpeedFacts: report(), collect(n), dispose(why).
//
// Ability systems (game names; shipping-bundle.js lines), each given a letter by
// identity (the same object gets the same letter):
//   pawn             pawn.GetSpectreAbilitySystemComponent()                     8403
//   avatar-field     pawn.GetAvatarState().SpectreAbilitySystem (pawn.hasTag)    8380
//   avatar           pawn.GetAvatarState().GetSpectreAbilitySystemComponent()
//   lookup           LibAbilitySystem.GetAbilitySystemComponent(pawn)           8416
//                    (the script's interface lookup; that it returns what 0x2505dd0
//                    returns to the step is INFERRED: both go through the
//                    ability-system interface of the same actor)
//   lookup-owner     the same for GetMovementComponent().GetOwner()  (the step's
//                    owner is the component's +0xa8, READ 0x327113b; that it is the
//                    pawn is READ from its +0x5c8 weapon read at 0x32713a8)
// Columns per sample:
//   ms, fwd, speed, max-speed, modifier (GetCurrentMaxSpeedModifier, 38483),
//   tag-<letter> for every letter: Ability.Status.Sprinting in that system's owned
//     tags (LibGameplayTag.HasTag, as pawn.hasTag does),
//   match-lookup: lookup.HasMatchingGameplayTag(Sprinting) when it is a function
//     (the game's script calls it on an ability system, bundle 8241; that it is the
//     interface call the step makes through +0x128 is INFERRED), else 'no function',
//   walking-lookup: Ability.Status.Walking on the lookup system (blocks L, READ 0x3271422),
//   crouch: SpectreMovement.WantsToCrouch(); is-crouching: pawn.IsCrouching() (the step's
//     block is the movement's vfunc 0x598, READ 0x327145f; which of the two it equals is INFERRED),
//   lookup-letter: the lookup's letter at this sample (a change is noted),
//   shot: the picture label asked at this sample, or ''.
// Pictures: when the avatar-field tag goes on, at +300 and +900 ms; when it goes off,
// at +900 ms ('on-300-<n>', 'on-900-<n>', 'off-900-<n>'; n counts tag-on edges from 1).
// At most 12 per start. The command and its call are mod/probe/screen-shot.js 60; the
// runner moves the files to logs/shot-<Tag>-<nnn>.png in the order written, so the
// list 'pictures' (in order) names each file. A picture asked while the tag has gone
// off (on-900 after release) is still taken and its row says so.
// A read that throws leaves 'error: <message>' in its cell. Booleans are 1 / 0.
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.sprintSpeedFacts;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop'){const stopped=old.dispose('stopped by the stage');const report=old.report();global.sprintSpeedFacts=undefined;return say({word,stopped,removed:global.sprintSpeedFacts===undefined,report});}
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-sampling':true});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.sprintSpeedFacts=undefined;
  const VERSION=1,SAMPLE_MS=50,MAX_SAMPLES=400,PAGE_CHARS=40000,MAX_ERRORS=20,ERROR_CHARS=60,MAX_SHOTS=12;
  const SHOT_ON=[300,900],SHOT_OFF=900;
  const pawn=pc.K2_GetPawn();
  if(!pawn)throw Error('No possessed body');
  const tagOf=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};
  const SPRINTING=tagOf('Ability.Status.Sprinting'),WALKING=tagOf('Ability.Status.Walking');
  const began=Date.now(),at=()=>Date.now()-began;
  const st={version:VERSION,controller:pc,active:true,sampling:false,why:'',ended:null,once:{},rows:[],errors:[],pictures:[],notes:[],counters:{samples:0,'cell-errors':0,'sample-errors':0,'shot-failures':0,'shots-over-cap':0},cursor:0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
  const note=s=>{if(st.notes.length<40)st.notes.push(at()+' '+s);};
  const bit=v=>v===true?1:v===false?0:v;
  const cell=(label,f)=>{try{const v=f();return v===undefined?'none':bit(v);}catch(e){st.counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const r1=v=>Math.round(v*10)/10,r4=v=>Math.round(v*10000)/10000;
  const avatarOf=p=>{if(typeof p.GetAvatarState==='function')return p.GetAvatarState();return p.AvatarState;};
  // The ability systems, by identity. known: [object, letter]; a new object gets the next letter.
  const known=[];const LETTERS='abcdefgh';
  const letterOf=o=>{if(!o)return 'none';for(const k of known)if(k[0]===o)return k[1];if(known.length>=LETTERS.length)return 'too-many';const l=LETTERS[known.length];known.push([o,l]);return l;};
  const SOURCES={
   pawn:()=>pawn.GetSpectreAbilitySystemComponent(),
   'avatar-field':()=>avatarOf(pawn).SpectreAbilitySystem,
   avatar:()=>avatarOf(pawn).GetSpectreAbilitySystemComponent(),
   lookup:()=>LibAbilitySystem.GetAbilitySystemComponent(pawn),
   'lookup-owner':()=>LibAbilitySystem.GetAbilitySystemComponent(pawn.GetMovementComponent().GetOwner())};
  const sys={};
  const once=st.once;
  once.systems={};
  for(const name of Object.keys(SOURCES)){
   let o=null;
   once.systems[name]=cell('system-'+name,()=>{o=SOURCES[name]();return o?letterOf(o):'none';});
   if(o)sys[name]=o;
  }
  once.letters=known.map(k=>({letter:k[1],name:cell('name',()=>String(k[0]).slice(0,90))}));
  once['movement-owner-is-pawn']=cell('movement-owner',()=>pawn.GetMovementComponent().GetOwner()===pawn);
  once.body=cell('body',()=>String(pawn).slice(0,90));
  once['match-function']=sys.lookup?cell('match-function',()=>typeof sys.lookup.HasMatchingGameplayTag):'no lookup';
  const hasMatch=once['match-function']==='function';
  once.speed={
   'max-move-speed':cell('max-move-speed',()=>pawn.GetMaxMoveSpeed()),
   'walk-speed-modifier':cell('walk-speed-modifier',()=>pawn.GetWalkSpeedModifier()),
   'current-max-speed-modifier':cell('current-max-speed-modifier',()=>pawn.GetCurrentMaxSpeedModifier()),
   'max-speed':cell('max-speed',()=>pawn.GetMovementComponent().GetMaxSpeed())};
  // The tag columns are the systems known at start; a system first met later (a lookup
  // change) gets a letter in lookup-letter and a note, never a column, so rows keep the
  // columns' length (second reading, 2026-11-30).
  const tagSystems=known.slice();
  const letters=tagSystems.map(k=>k[1]);
  const ownedHas=(asc,tag)=>!!LibGameplayTag.HasTag(asc.GetOwnedGameplayTags().TagContainer,tag,true);
  // crouch: SpectreMovement.WantsToCrouch() (the wish); is-crouching: pawn.IsCrouching()
  // (bundle 18898, 19284), closer to the movement's own crouching test the step makes.
  const COLUMNS=['ms','fwd','speed','max-speed','modifier'].concat(letters.map(l=>'tag-'+l),['match-lookup','walking-lookup','crouch','is-crouching','lookup-letter','shot']);
  // Pictures: planned [due ms, label]; taken in order on the first sample at or past due.
  const planned=[];let edges=0,lastTag=0,lastLookup=once.systems.lookup;
  const shoot=label=>{
   if(st.pictures.length>=MAX_SHOTS){st.counters['shots-over-cap']++;return '';}
   try{
    UKismetSystemLibrary.ExecuteConsoleCommand(GWorld,'shot showui',LibGameplay.GetPlayerController(GWorld,0));
    st.pictures.push({label,ms:at()});
    return label;
   }catch(e){st.counters['shot-failures']++;fail('shot '+label,e);return '';}
  };
  const sample=()=>{
   const row=[at(),
    cell('fwd',()=>Math.round(pawn.SpectreMovement.GetInputVector2D().X*1000)/1000),
    cell('speed',()=>{const v=pawn.GetVelocity();return r1(Math.hypot(v.X,v.Y));}),
    cell('max-speed',()=>r1(pawn.GetMovementComponent().GetMaxSpeed())),
    cell('modifier',()=>r4(pawn.GetCurrentMaxSpeedModifier()))];
   for(const k of tagSystems)row.push(cell('tag-'+k[1],()=>ownedHas(k[0],SPRINTING)));
   row.push(hasMatch?cell('match-lookup',()=>sys.lookup.HasMatchingGameplayTag(SPRINTING)):'no function');
   row.push(sys.lookup?cell('walking-lookup',()=>ownedHas(sys.lookup,WALKING)):'no lookup');
   row.push(cell('crouch',()=>pawn.SpectreMovement.WantsToCrouch()));
   row.push(cell('is-crouching',()=>pawn.IsCrouching()));
   const lk=cell('lookup-letter',()=>{const o=SOURCES.lookup();return o?letterOf(o):'none';});
   if(lk!==lastLookup){note('lookup letter '+lastLookup+' -> '+lk);lastLookup=lk;}
   row.push(lk);
   // The edge that plans pictures: the tag pawn.hasTag reads (avatar-field).
   const af=sys['avatar-field'];
   const on=af?cell('edge',()=>ownedHas(af,SPRINTING)):0;
   const now=row[0];
   if(on===1&&lastTag!==1){edges++;for(const d of SHOT_ON)planned.push([now+d,'on-'+d+'-'+edges]);}
   if(on===0&&lastTag===1)planned.push([now+SHOT_OFF,'off-'+SHOT_OFF+'-'+edges]);
   if(on===0||on===1)lastTag=on;
   let shot='';
   if(planned.length&&planned[0][0]<=now){const p=planned.shift();shot=shoot(p[1]);}
   row.push(shot);
   return row;
  };
  let timer=null;
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.sampling=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(timer!==null){clearInterval(timer);timer=null;}
   return {why:st.why};
  };
  st.report=function(){return {version:VERSION,active:st.active,sampling:st.sampling,why:st.why,at:at(),ended:st.ended,'sample-ms':SAMPLE_MS,'max-samples':MAX_SAMPLES,counters:Object.assign({},st.counters),errors:st.errors.slice(),notes:st.notes.slice(),pictures:st.pictures.slice(),'pictures-unasked':planned.map(p=>p[1])};};
  st.collect=function(n){
   if(st.active)st.dispose('collected');
   const pages=[];let cur=[],used=0;
   const head={kind:'overview',report:st.report(),once:st.once,columns:COLUMNS};
   used=JSON.stringify(head).length;
   for(const row of st.rows){
    const s=JSON.stringify(row);
    if(cur.length&&used+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];used=0;}
    cur.push(row);used+=s.length+1;
   }
   pages.push(cur);
   const page=n===undefined?st.cursor:Math.max(0,Math.floor(n));
   st.cursor=page+1;
   const out={page,pages:pages.length,done:page+1>=pages.length,active:st.active,total:st.rows.length};
   if(page===0)out.overview=head;
   out.columns=COLUMNS;out.rows=pages[page]||[];
   return out;
  };
  global.sprintSpeedFacts=st;
  const live=()=>st.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&pc.K2_GetPawn()===pawn;
  const take=()=>{
   try{st.rows.push(sample());st.counters.samples++;}catch(e){st.counters['sample-errors']++;fail('sample',e);}
   if(st.rows.length>=MAX_SAMPLES)st.dispose('sample cap');
  };
  st.sampling=true;
  take();
  if(st.active)timer=setInterval(()=>{
   try{
    if(!st.active)return;
    if(!live()){st.dispose('the range was left or the body changed');return;}
    take();
   }catch(e){fail('tick',e);}
  },SAMPLE_MS);
  return say({word,started:true,version:VERSION,'sample-ms':SAMPLE_MS,'max-samples':MAX_SAMPLES,systems:once.systems,letters:once.letters,'match-function':once['match-function'],first:st.rows[0]||null,columns:COLUMNS});
 }catch(e){
  try{if(word==='start'&&global.sprintSpeedFacts&&global.sprintSpeedFacts.active)global.sprintSpeedFacts.dispose('could not start');}catch(x){}
  return say({word,error:text(e).slice(0,200)});
 }
})();
