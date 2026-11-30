// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses nothing and changes nothing the game
// decides; it only reads. Unmeasured: it has never run in the game.
//
// What it is for. The player wrote after v65 that sprint seems not to work. The
// game's own chain (shipping-bundle.js) is: the action UseSprintHold activates
// JSGA_Sprint (19020), whose K2_ActivateAbility starts SprintSM in 'Idle' (19026);
// Idle goes to 'Sprinting' on a fixed tick when the forward input is >= 0.707 and
// canSprint() (18967-18986) holds; Sprinting applies JSGE_SprintSpeed (18883), which
// only grants the tag Ability.Status.Sprinting (45671-45680); the speed must then
// come from native movement code. This records each link over time, so that one run
// names the first link that does not happen.
// Notes: tools/pending/sprint/notes.md.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start            sample every 50 ms, at most 400 samples (20 s), then stop sampling
//   collect          the next page (pages stay well under the ~49,000 characters a
//                    reply carries); 'collect-<n>' gives page n (from 0). The first
//                    collect ends the sampling (why: 'collected'): pages taken later
//                    would otherwise be cut from a longer record and skip rows
//   stop             end the sampling and remove global.sprintFacts (collect first)
//   (anything else)  the overview
// The state is global.sprintFacts: report(), collect(n), dispose(why).
//
// Per sample, for the possessed body (LocalRangeController.K2_GetPawn()), the game's
// own names read (shipping-bundle.js lines); one row of the columns below:
//   ms               since start
//   fwd              SpectreMovement.GetInputVector2D().X                       18965
//   speed            planar speed of GetVelocity(), as mod/probe/feel-probe-start.js 107
//   max-speed        GetMovementComponent().GetMaxSpeed()                       82447
//   sprinting, walking, block-sprint
//                    pawn.hasTag(tag) with FGameplayTag{TagName} as
//                    mod/probe/server-facts.js 53 builds it; hasTag is the bundle's
//                    ASpectrePlayerPawn.prototype.hasTag (8380-8386); if that is not
//                    a function here, its body: LibGameplayTag.HasTag(GetAvatarState().
//                    SpectreAbilitySystem.GetOwnedGameplayTags().TagContainer, tag, true)
//   sprint-effects   avatar ASC GetGameplayEffectCount(JSGE_SprintSpeed,null,false) 1179
//   firing           IsFiring()                                                 18969
//   ads              GetViewStateADSFrac()                                      18972
//   vaulting, jumping, wants-crouch
//                    SpectreMovement.IsVaulting(), IsJumping(), WantsToCrouch() 18975, 18898
//   ability          'hold' (a JSGA_Sprint instance), 'toggle' (JSGA_SprintToggle,
//                    which extends it, 19044), 'none'; looked up in
//                    ActivatableAbilities.Items[].ReplicatedInstances (19840-19841) of
//                    the pawn's and the avatar state's ability system
//   ability-active   instance.bIsActive                                         81076
//   machine-active   instance.SprintSM.IsActive()                               19032, 16725
//   machine-state    GetCurrentStateName(), as 'idle', 'sprinting', 'other'; 'none'
//                    when the machine is not running                            24741
// A read that throws leaves 'error: <message>' in its cell and never stops the sample.
// Booleans are written 1 / 0. Labels are lower-case and hyphenated on purpose: the
// engine rewrites reflected names in script text, so class names are spelled in pieces.
// Once, at start ('once'): the abilities granted (class, InputID when the spec has one,
// active), how the tags are read, and the speed values the game's script reads:
// GetMaxMoveSpeed(), GetWalkSpeedModifier(), GetCrouchSpeedModifier(),
// GetCurrentMaxSpeedModifier() (38474-38483), SpectreMovement.GroundSpeed (38480),
// GetMovementComponent().GetMaxSpeed() (82447), the avatar state's attribute MaxMoveSpeed
// (getAttributeValue, 8318; attribute name 45630).
// What it cannot show: what the player's key does. A runner action is injected by
// action name; the key file is not on that path.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 // An error's text; an error whose own text throws must not carry a sample out of the timer.
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.sprintFacts;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop'){const stopped=old.dispose('stopped by the stage');const report=old.report();global.sprintFacts=undefined;return say({word,stopped,removed:global.sprintFacts===undefined,report});}
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-sampling':true});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.sprintFacts=undefined;
  const VERSION=1,SAMPLE_MS=50,MAX_SAMPLES=400,PAGE_CHARS=40000,MAX_ERRORS=20,ERROR_CHARS=60;
  const spelled=s=>s.split('|').join('');
  const pawn=pc.K2_GetPawn();
  if(!pawn)throw Error('No possessed body');
  const cls=name=>{try{const c=global[spelled(name)];return typeof c==='function'?c:null;}catch(e){return null;}};
  const SPRINT=cls('JSGA_|Sprint'),TOGGLE=cls('JSGA_|Sprint|Toggle'),EFFECT=cls('JSGE_|Sprint|Speed');
  const tagOf=name=>{const tag=new FGameplayTag();tag.TagName=name;return tag;};
  const TAGS={sprinting:tagOf('Ability.Status.Sprinting'),walking:tagOf('Ability.Status.Walking'),'block-sprint':tagOf('Ability.Status.BlockSprint')};
  const began=Date.now(),at=()=>Date.now()-began;
  const st={version:VERSION,controller:pc,active:true,sampling:false,why:'',ended:null,once:{},rows:[],errors:[],counters:{samples:0,'cell-errors':0,'sample-errors':0},cursor:0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
  const bit=v=>v===true?1:v===false?0:v;
  // One cell: the value, or 'error: ...' when the read throws.
  const cell=(label,f)=>{try{const v=f();return v===undefined?'none':bit(v);}catch(e){st.counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000;
  const avatarOf=p=>{if(typeof p.GetAvatarState==='function')return p.GetAvatarState();return p.AvatarState;};
  const hasTagPath=typeof pawn.hasTag==='function'?'pawn.hasTag (bundle 8380)':'the body of pawn.hasTag written out (bundle 8381-8386)';
  const hasTag=tag=>{
   if(typeof pawn.hasTag==='function')return !!pawn.hasTag(tag);
   const asc=avatarOf(pawn).SpectreAbilitySystem;
   if(!asc)return false;
   return !!LibGameplayTag.HasTag(asc.GetOwnedGameplayTags().TagContainer,tag,true);
  };
  const systems=()=>{
   const out=[];
   try{const a=pawn.GetSpectreAbilitySystemComponent();if(a)out.push(['pawn',a]);}catch(e){}
   try{const s=avatarOf(pawn);const a=s?s.GetSpectreAbilitySystemComponent():null;if(a&&!out.some(x=>x[1]===a))out.push(['avatar-state',a]);}catch(e){}
   return out;
  };
  const instancesOf=spec=>{
   const out=[];
   for(const field of ['ReplicatedInstances','NonReplicatedInstances']){
    let list=null;try{list=spec[field];}catch(e){}
    if(list)for(const i of Array.from(list))if(i)out.push(i);
   }
   return out;
  };
  const kindOf=a=>{
   try{if(TOGGLE&&a instanceof TOGGLE)return 'toggle';}catch(e){}
   try{if(SPRINT&&a instanceof SPRINT)return 'hold';}catch(e){}
   const name=String(a);
   if(name.includes(spelled('JSGA_|Sprint|Toggle')))return 'toggle';
   if(name.includes(spelled('JSGA_|Sprint')))return 'hold';
   return null;
  };
  const findSprint=()=>{
   for(const [,asc] of systems()){
    for(const spec of Array.from(asc.ActivatableAbilities.Items))for(const a of instancesOf(spec)){const k=kindOf(a);if(k)return [k,a];}
   }
   return ['none',null];
  };
  const stateLabel=machine=>{
   if(!machine.IsActive())return [0,'none'];
   const name=String(machine.GetCurrentStateName());
   return [1,name==='Idle'?'idle':name==='Sprinting'?'sprinting':'other'];
  };
  const COLUMNS=['ms','fwd','speed','max-speed','sprinting','walking','block-sprint','sprint-effects','firing','ads','vaulting','jumping','wants-crouch','ability','ability-active','machine-active','machine-state'];
  const sample=()=>{
   const mv=()=>pawn.SpectreMovement;
   let found=null;
   const ability=cell('ability',()=>{found=findSprint();return found[0];});
   const inst=found?found[1]:null;
   let machineCell=['none','none'];
   if(inst){
    try{const machine=inst.SprintSM;machineCell=machine?stateLabel(machine):['none','no machine'];}
    catch(e){st.counters['cell-errors']++;fail('machine',e);const t='error: '+text(e).slice(0,ERROR_CHARS);machineCell=[t,t];}
   }
   return [at(),
    cell('fwd',()=>r3(mv().GetInputVector2D().X)),
    cell('speed',()=>{const v=pawn.GetVelocity();return r1(Math.hypot(v.X,v.Y));}),
    cell('max-speed',()=>r1(pawn.GetMovementComponent().GetMaxSpeed())),
    cell('sprinting',()=>hasTag(TAGS.sprinting)),
    cell('walking',()=>hasTag(TAGS.walking)),
    cell('block-sprint',()=>hasTag(TAGS['block-sprint'])),
    cell('sprint-effects',()=>{if(!EFFECT)return 'no class';return avatarOf(pawn).GetSpectreAbilitySystemComponent().GetGameplayEffectCount(EFFECT,null,false);}),
    cell('firing',()=>pawn.IsFiring()),
    cell('ads',()=>r3(pawn.GetViewStateADSFrac())),
    cell('vaulting',()=>mv().IsVaulting()),
    cell('jumping',()=>mv().IsJumping()),
    cell('wants-crouch',()=>mv().WantsToCrouch()),
    ability,
    inst?cell('ability-active',()=>inst.bIsActive):'none',
    machineCell[0],machineCell[1]];
  };
  // Once: the granted abilities and the speed values the game's script reads.
  const once=st.once;
  once['has-tag']=hasTagPath;
  once.classes={sprint:SPRINT?'found':'missing',toggle:TOGGLE?'found':'missing','sprint-effect':EFFECT?'found':'missing'};
  once.body=cell('body',()=>String(pawn).slice(0,90));
  once.abilities=cell('abilities',()=>{
   const out=[];
   for(const [where,asc] of systems()){
    for(const spec of Array.from(asc.ActivatableAbilities.Items)){
     const list=instancesOf(spec);
     const row={where,'input-id':cell('input-id',()=>spec.InputID)};
     if(list.length)row.instances=list.slice(0,4).map(a=>({name:cell('name',()=>String(a).slice(0,90)),active:cell('active',()=>a.bIsActive),sprint:kindOf(a)||0}));
     else row['class']=cell('class',()=>String(spec.Ability).slice(0,90));
     if(out.length<60)out.push(row);
    }
   }
   return out;
  });
  once['input-binding']='no reader named in the bundle; SprintSM leaves on UseSprintHold released and UseSprintToggle pressed (18951-18956)';
  once.speed={
   'max-move-speed':cell('max-move-speed',()=>pawn.GetMaxMoveSpeed()),
   'walk-speed-modifier':cell('walk-speed-modifier',()=>pawn.GetWalkSpeedModifier()),
   'crouch-speed-modifier':cell('crouch-speed-modifier',()=>pawn.GetCrouchSpeedModifier()),
   'current-max-speed-modifier':cell('current-max-speed-modifier',()=>pawn.GetCurrentMaxSpeedModifier()),
   'ground-speed':cell('ground-speed',()=>pawn.SpectreMovement.GroundSpeed),
   'max-speed':cell('max-speed',()=>pawn.GetMovementComponent().GetMaxSpeed()),
   'attribute-max-move-speed':cell('attribute-max-move-speed',()=>avatarOf(pawn).getAttributeValue('MaxMoveSpeed'))};
  let timer=null;
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.sampling=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(timer!==null){clearInterval(timer);timer=null;}
   return {why:st.why};
  };
  st.report=function(){return {version:VERSION,active:st.active,sampling:st.sampling,why:st.why,at:at(),ended:st.ended,'sample-ms':SAMPLE_MS,'max-samples':MAX_SAMPLES,counters:Object.assign({},st.counters),errors:st.errors.slice()};};
  st.collect=function(n){
   // The first collect ends the sampling, so that every page is cut from one fixed record.
   if(st.active)st.dispose('collected');
   const pages=[];let cur=[],used=0;
   const head={kind:'overview',report:st.report(),once:st.once,columns:COLUMNS};
   const headText=JSON.stringify(head);used=headText.length;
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
  global.sprintFacts=st;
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
  return say({word,started:true,version:VERSION,'sample-ms':SAMPLE_MS,'max-samples':MAX_SAMPLES,classes:once.classes,'has-tag':hasTagPath,first:st.rows[0]||null,columns:COLUMNS});
 }catch(e){
  try{if(word==='start'&&global.sprintFacts&&global.sprintFacts.active)global.sprintFacts.dispose('could not start');}catch(x){}
  return say({word,error:text(e).slice(0,200)});
 }
})();
