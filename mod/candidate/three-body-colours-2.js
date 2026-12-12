// Three bodies, stage 5: the puck's glow in the colour of the body it will move, and the waiting bodies' own
// markers named alpha, beta and omega. Standalone Practice with three bodies only; with two it does nothing.
// Version 3 (stage 15, file mod/candidate/three-body-colours-2.js; version 2 is mod/three-body-colours.js, unchanged on
// disk): the rule R7 of stage 15, every disc keeps its body's colour for its whole life. The trail, path, ring and
// disc-emissive parts are written on every disc and every flying puck the two-pucks step lists
// (mod/candidate/three-body-two-pucks.js: api.discs(), api.flights()) besides the one actor in the slot; a disc
// keeps its record while it is listed. Without the two-pucks step (or with it removed) version 3 does what version 2
// does. The signature of a look also holds the number of listed discs and flights. Nothing else is changed.
// Terms: tools/pending/three-body/stage5/terms.md. Reading: tools/pending/three-body/colours-and-labels.md.
//
// What it writes, and nothing else (every value it overwrites is read first and put back by dispose()):
//   hand-arcs      the puck item (slot 32) of the BODY IN CONTROL, in the hand or not: found in its inventory as
//                  mod/three-body-puck-key.js 257 and mod/probe/three-body-colour-read.js 119 find it
//                  (pawn.AvatarState.GetAllInventoryItems().OutItems), or the item in hand (GetPrimaryEquippedItem());
//                  its Niagara component whose asset is NS_Duality_Recall_Puck, parameter Color (target: the next
//                  body, followed while it changes, in the hand or not). So the puck comes out of the pocket already
//                  in the next body's colour. The two WAITING bodies' puck items are not written: neither is in a
//                  hand (MEASURED threebody5 replies 3, 40, 43: in-hand false for all three before a throw) and a
//                  waiting body cannot take its puck out before it is in control, when its item is coloured at the
//                  step's first look of that frame. A body that leaves control gets its arcs original back
//                  ('given-back'), as its marker does; dispose puts back whatever is still ours.
//   trail          the flying projectile (playerState.GetActiveRedeployActor() while LibDuality.GetRedeployDisc
//                  is null): NiagaraTrail, parameter Color                        (target: fixed at first sight)
//   path, ring     the landed disc (LibDuality.GetRedeployDisc): its Niagara components NS_Duality_Recall_Path
//                  and NS_Duality_Recall_Spawn, parameter Color                   (target: disc.PawnToRedeploy)
//   disc-emissive  the landed disc's PuckStaticMesh slots, only where the slot already holds a dynamic instance
//                  (one with SetVectorParameterValue) that overrides Emissive Color; written into that very
//                  instance, no new instance is made                                (target: disc.PawnToRedeploy)
//   markers        each WAITING body's own PlayerIndicator: Label and IndicatorIcon.Color, the two fields the
//                  game itself writes (bundle 78312-78313). The body in control keeps (or gets back) the game's.
//                  Nothing else of the marker is written (tools/pending/three-body/labels-reading.md: the label
//                  is drawn near the crosshair, MEASURED shot-threebody5-014 and -023; no field is shown to change
//                  that rule, so none is written).
// The shell's paint is in textures and stays the game's green.
//
// When: one timer (setInterval) with a period of 1 ms, as mod/probe/frame-rate-start.js 25-29 runs one; MEASURED
// with that probe in the range (logs/feel-codexfollowup1205n-frames-range.json): 249.6 timer runs and 144.1 engine
// frames a second, no gap between runs above 6 ms, so the timer runs at least once in every engine frame. The kept
// steps mod/restore-local-hull-mine.js (228) and mod/restore-local-actor-state-machines.js (271) use the same
// mechanism at 50 ms. Each run first reads the engine frame number (LibSystem.GetFrameCount(), as
// mod/probe/frame-rate-start.js 22) and does nothing more if this frame was already looked at: ONE LOOK PER ENGINE
// FRAME. A look reads six things only (the body in control, the next body, the item in hand, the redeploy actor,
// the disc, the projectile's trail) and compares them by identity with the look before; when one differs (a part appeared, the target
// changed, a swap) the full tick runs at once, in that frame; otherwise the full tick runs every 50 ms as before.
// Not used, and why: the OnFixedTickBP of the game's state machines (mod/restore-local-swap-queue.js 59,
// mod/three-body-puck-key.js 269) ticks once per fixed frame (62.6 a second in the same measurement, fewer than the
// engine frames) and only machines a step has found before (the swap and throw machines; the disc's machine exists
// only once the disc does), and whether it ticks while its machine is not running is not established.
// The bundle has no event for the moments needed here (the puck taken in hand, the next body changing, the
// projectile registering, the disc appearing).
// A part is written when it first appears or its target changes; afterwards each tick only reads it back, and
// writes again only when the read differs (counted as a re-apply, with the value found). A write that does not read
// back as written is counted as not taken and not repeated on that object.
// First moments: each part's record keeps, from the look that first saw it, 'first-look': the engine frame of that
// look, the frame of the last look that saw it absent ('bound': the look before, when the part's carrier is in the
// signature and new in this look; else the full tick before, up to 50 ms back), their difference ('unseen-frames':
// the most engine frames the part can have existed unseen), the ms between the two, what started the full tick
// ('change' or 'period'), and for the trail the projectile's age (actor.GetGameTimeSinceCreation(), as the bundle
// reads it on projectiles, 22163 and 26235; not read on the disc, a class on which no kept file calls it).
//
// Words (global.scriptStageWord; none = install): install, report, dispose.
// Labels in replies are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const VERSION=3,TICK_MS=50,LOOK_MS=1,PUCK_SLOT=32,KEEP=6,HAND_MEMORY_MS=1000;
 const NAMES=['alpha','beta','omega'];
 // Hue: the glowing core of the owner's pictures, sRGB median turned linear, largest channel 1 (terms).
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 // Strength: the largest channel of the game's own value of each parameter (measured, terms).
 const STRENGTH={'hand-arcs':1,trail:10,path:1,ring:1,'disc-emissive':10};
 const KINDS=['hand-arcs','trail','path','ring','disc-emissive'];
 const ASSET={'hand-arcs':'ns_duality_recall_puck',path:'ns_duality_recall_path',ring:'ns_duality_recall_spawn'};
 const EMISSIVE='Emissive Color';
 const ATTACHED='timer: setInterval '+LOOK_MS+' ms, one look per engine frame (LibSystem.GetFrameCount, as mod/probe/frame-rate-start.js), '+
  'the full tick at once on a change and every '+TICK_MS+' ms (as mod/restore-local-hull-mine.js and mod/restore-local-actor-state-machines.js)';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const arr=c=>c?[r4(c.R),r4(c.G),r4(c.B),r4(c.A)]:null;
 function colour(r,g,b,a){const c=new FLinearColor();c.R=r;c.G=g;c.B=b;c.A=a;return c;}
 const copy=c=>c&&[c.R,c.G,c.B,c.A].every(Number.isFinite)?colour(c.R,c.G,c.B,c.A):null;
 const near=(x,y)=>Math.abs(x-y)<=1e-4+1e-5*Math.abs(y);
 const same=(a,b)=>!!a&&!!b&&near(a.R,b.R)&&near(a.G,b.G)&&near(a.B,b.B)&&near(a.A,b.A);
 const finish=o=>{try{return JSON.stringify(o);}catch(e){return JSON.stringify({step:'three-body-colours',error:'ERROR: '+String(e).slice(0,150)});}};
 const reportOf=api=>{try{return api.report();}catch(e){return {step:'three-body-colours',error:'ERROR: report threw: '+String(e).slice(0,150)};}};

 const existing=global.localThreeBodyColours;
 if(word==='report')return finish(existing?reportOf(existing):{step:'three-body-colours',present:false});
 if(word==='dispose'){
  if(!existing)return finish({step:'three-body-colours',present:false,disposed:false});
  try{existing.dispose('word');}catch(e){}
  return finish({step:'three-body-colours',present:true,disposed:true,report:reportOf(existing)});
 }
 if(word!=='install')return finish({step:'three-body-colours',error:'ERROR: unknown word'});
 // An earlier install whose range is gone (its timer has not ticked since) is ended here, not taken as installed.
 if(existing&&typeof existing.stale==='function')read(()=>existing.stale());
 if(existing&&read(()=>existing.isActive(),false)===true)
  return finish({step:'three-body-colours',installed:true,'already-installed':true,bodies:3,'attached-to':ATTACHED});
 if(existing)try{existing.dispose('replaced');}catch(e){}

 let world=GWorld,pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 function scoped(){
  return read(()=>GWorld===world&&!global.Merged&&LibJavascript.GetNetMode(world)===0&&
   LocalRangeController===pc&&valid(pc)&&String(pc).includes('ShootingRangeController')&&
   LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&
   LibGameplay.GetPlayerController(world,0)===pc&&valid(ps)&&pc.PlayerState===ps,false)===true;
 }
 if(!scoped())return finish({step:'three-body-colours',installed:false,error:'ERROR: standalone practice range required'});
 const states=read(()=>Array.from(ps.AvatarStates),[]);
 const cap=read(()=>LibGameplay.GetGameState(world).GetMaxAvatarsPerPlayer());
 if(states.length===2)return finish({step:'three-body-colours',installed:false,inert:true,bodies:2,'max-avatars':cap,
  why:'two bodies: nothing is coloured or labelled'});
 if(states.length!==3||cap!==3||new Set(states).size!==3)
  return finish({step:'three-body-colours',installed:false,bodies:states.length,'max-avatars':cap,error:'ERROR: three bodies required'});

 const bodies=states.map((state,i)=>({index:i,name:NAMES[i],state,id:read(()=>state.getAvatarId())}));
 const pawnOf=b=>read(()=>b.state.getPawn());
 const bodyOf=p=>p?bodies.find(b=>pawnOf(b)===p)||null:null;
 const idx=b=>b?b.index:null;
 const want=(kind,body,alpha)=>{const s=STRENGTH[kind],h=HUE[body.index];return colour(h[0]*s,h[1]*s,h[2]*s,Number.isFinite(alpha)?alpha:1);};
 const markerColour=(body,alpha)=>{const h=HUE[body.index];return colour(h[0],h[1],h[2],Number.isFinite(alpha)?alpha:1);};

 const began=Date.now(),now=()=>Date.now()-began;
 const entries=[],markers=[],counts={},errors={count:0,last:null};
 for(const k of KINDS)counts[k]={applied:0,reapplied:0,'found-changed-on-appearance':0,skipped:0,'not-taken':0,errors:0};
 Object.assign(counts['hand-arcs'],{'given-back':0,'came-into-hand-ours':0,'came-into-hand-not-ours':0});
 let timer=null,disposed=false,endedWhy=null,ticks=0,active=null,next=null,activeIndex=null,nextIndex=null;
 const inControl=()=>disposed?activeIndex:idx(active),nextNow=()=>disposed?nextIndex:idx(next);
 let lastHandItem=null,lastHandTarget=null,lastHandAt=-1e9,flight=null,disc=null;
 const flightOf=new Map(),discOf=new Map();
 const arcsOf=new Map();
 // The looks: one per engine frame. 'look' is the one under way, 'prior' the one before it.
 let looks=0,runs=0,fullTicks=0,changeTicks=0,lastFullAt=-1e9,lastSig=null,noFrame=0;
 let look={frame:null,at:0,cause:'install'},prior={frame:null,at:null},fullPrior={frame:null,at:null};
 function fail(where,e){errors.count++;errors.last=where+': '+String(e).slice(0,150);}
 // The age of the projectile only (AAbilityProjectile, MEASURED in threebody5's replies; the bundle calls
 // GetGameTimeSinceCreation on JS_BaseProjectile, which extends AAbilityProjectile: 22163, 26235, 67774). The disc is an
 // ASpectreStatefulActor (42687), on which no kept file calls it: its age is not read (null).
 const ageMs=actor=>{const s=read(()=>actor.GetGameTimeSinceCreation());return typeof s==='number'&&Number.isFinite(s)?Math.round(s*1000):null;};
 // 'fresh': the part's carrier is in the look's signature and was not in the look before (the projectile's trail, the
 // disc and what the disc holds when it first appears); then the look before is the last moment the part was seen
 // absent. Otherwise (a part found on a carrier already known: a component or instance made later) the last moment it
 // was seen absent is the full tick before, which may lie up to 50 ms back: 'bound' says which.
 function firstLook(projectile,fresh){
  const base=fresh?prior:fullPrior;
  const n=typeof look.frame==='number'&&typeof base.frame==='number';
  return {frame:look.frame,'previous-look-frame':base.frame,'unseen-frames':n?look.frame-base.frame:null,
   'ms-since-previous-look':base.at===null?null:look.at-base.at,bound:fresh?'previous-look':'previous-full-tick',cause:look.cause,
   'actor-age-ms':projectile?ageMs(projectile):null};
 }

 // ---- one colour parameter of one object
 function niagaraIo(c){
  return {get:()=>{
    const v=c.GetVariableLinearColor('Color');
    const x=v&&typeof v==='object'&&v.$!==undefined?v.$:v;
    if(v&&v.bIsValid===false)return null;
    return copy(x);
   },put:col=>c.SetColorParameter('Color',col)};
 }
 function materialIo(mi){
  return {get:()=>{
    for(const p of Array.from(mi.VectorParameterValues||[]))
     if(String(p.ParameterInfo.Name)===EMISSIVE)return copy(p.ParameterValue);
    return null;
   },put:col=>mi.SetVectorParameterValue(EMISSIVE,col)};
 }
 function find(kind,obj,slot){return entries.find(e=>e.kind===kind&&e.obj===obj&&e.slot===slot)||null;}
 function prune(kind){
  const mine=entries.filter(e=>e.kind===kind);
  // An entry dropped from the records is given its original back first: dispose could not reach it afterwards.
  while(mine.length>KEEP*2){const old=mine.shift();if(!old.live||!valid(old.obj)){try{restoreEntry(old);}catch(err){}const i=entries.indexOf(old);if(i>=0)entries.splice(i,1);}else break;}
 }
 function handle(kind,obj,slot,target,io,appearing,source,projectile,fresh){
  let e=find(kind,obj,slot);
  if(!e){
   e={kind,obj,slot,io,label:read(()=>String(obj).slice(0,90),'?'),'first-ms':now(),'first-look':firstLook(projectile||null,!!fresh),
    original:null,target:null,source:source||null,set:null,'read-back':null,applied:0,reapplied:0,'found-changed-on-appearance':0,
    'overwritten-with':null,skipped:null,'not-taken':false,live:true,restored:null,'given-back':0,'applied-in-hand':null};
   entries.push(e);prune(kind);
   let original=null,problem=null;
   try{original=io.get();}catch(err){problem=err;}
   if(!original){e.skipped=problem?'colour read threw: '+String(problem).slice(0,80):'no-colour-parameter';counts[kind].skipped++;return e;}
   e.original=original;appearing=false;
  }
  e.live=true;e['last-ms']=now();
  if(e.skipped)return e;
  if(!target||e['not-taken'])return e;
  const w=want(kind,target,e.original.A);
  let current=null;
  try{current=io.get();}catch(err){fail(kind+' read',err);counts[kind].errors++;return e;}
  let write=false;
  if(e.target!==target.index){write=true;e.applied++;counts[kind].applied++;e.target=target.index;e.source=source||e.source;}
  else if(!same(current,w)){
   write=true;
   if(appearing){e['found-changed-on-appearance']++;counts[kind]['found-changed-on-appearance']++;e.applied++;counts[kind].applied++;}
   else{e.reapplied++;counts[kind].reapplied++;e['overwritten-with']=arr(current);}
  }
  if(write){
   if(e['first-write']===undefined)e['first-write']={frame:look.frame,'ms-after-first-sight':now()-e['first-ms']};
   try{io.put(w);}catch(err){fail(kind+' write',err);counts[kind].errors++;return e;}
   e.set=w;
   let back=null;
   try{back=io.get();}catch(err){fail(kind+' read back',err);}
   e['read-back']=back;
   if(!same(back,w)){e['not-taken']=true;counts[kind]['not-taken']++;}
  }else e['read-back']=current;
  return e;
 }
 // An entry of the hand arcs whose item is no longer the body in control's: its original back, nothing else.
 function giveBackArcs(e){
  if(e.skipped||!e.original||e.target===null||e['not-taken'])return;
  if(!valid(e.obj)){e.target=null;return;}
  try{e.io.put(e.original);e['read-back']=read(()=>e.io.get());e['given-back']++;counts['hand-arcs']['given-back']++;}
  catch(err){fail('hand-arcs give back',err);}
  e.target=null;
 }
 function niagaraOf(actor){return read(()=>Array.from(actor.K2_GetComponentsByClass(UNiagaraComponent)),[]);}
 function assetName(c){
  const a=read(()=>c.GetAsset());
  const p=a?read(()=>LibSystem.GetPathName(a),''):'';
  return String(p||'').toLowerCase().split('.').pop();
 }
 function puckItemOf(pawn){
  const items=read(()=>Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems),[]);
  return items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null;
 }

 // ---- markers: the waiting bodies' own PlayerIndicator
 function markerOf(b){
  const pawn=pawnOf(b);
  if(!valid(pawn))return null;
  let mk=markers[b.index];
  if(mk&&mk.pawn===pawn)return mk;
  const ind=read(()=>pawn.PlayerIndicator);
  if(!ind){fail('marker','no PlayerIndicator on body '+b.index);return null;}
  const label=read(()=>ind.Label),col=read(()=>copy(ind.IndicatorIcon.Color));
  mk=markers[b.index]={pawn,ind,body:b.index,name:b.name,'original-label':label,'original-colour':col,ours:false,
   'label-set':null,'colour-set':null,'label-read':null,'colour-read':null,applied:0,reapplied:0,'given-back':0,'not-taken':false,restored:null};
  return mk;
 }
 function readMarker(mk){
  mk['label-read']=read(()=>String(mk.ind.Label));
  mk['colour-read']=read(()=>copy(mk.ind.IndicatorIcon.Color));
 }
 function giveBack(mk){
  try{
   if(mk['label-set']!==null)mk.ind.Label=mk['original-label'];
   if(mk['colour-set']&&mk['original-colour'])mk.ind.IndicatorIcon.Color=mk['original-colour'];
   mk.ours=false;mk['given-back']++;
  }catch(e){fail('marker give back',e);}
  readMarker(mk);
 }
 function tickMarkers(){
  // While no body of the three is in control (a swap under way) no marker is written: the one coming into control
  // would be named for a moment.
  if(!active)return;
  for(const b of bodies){
   const mk=markerOf(b);
   if(!mk)continue;
   if(b===active){if(mk.ours)giveBack(mk);continue;}
   if(mk['not-taken']){readMarker(mk);continue;}
   // A field whose original could not be read is never written: dispose could not put it back.
   const canLabel=mk['original-label']!==null&&mk['original-label']!==undefined,canColour=!!mk['original-colour'];
   if(!canLabel&&!canColour){if(!mk.skipped){mk.skipped='original label and colour not readable';fail('marker','body '+b.index+': '+mk.skipped);}continue;}
   const col=canColour?markerColour(b,mk['original-colour'].A):null;
   const label=read(()=>String(mk.ind.Label)),seen=read(()=>copy(mk.ind.IndicatorIcon.Color));
   let write=false;
   if(!mk.ours){write=true;mk.applied++;}
   else if((canLabel&&label!==b.name)||(canColour&&!same(seen,col))){write=true;mk.reapplied++;mk['overwritten-with']=[label,arr(seen)];}
   if(write){
    try{if(canLabel)mk.ind.Label=LibText.Conv_StringToText(b.name);if(canColour)mk.ind.IndicatorIcon.Color=col;mk.ours=true;}
    catch(e){fail('marker write',e);continue;}
    mk['label-set']=canLabel?b.name:null;mk['colour-set']=col;
    if(!canLabel||!canColour)mk.skipped=!canLabel?'original label not readable: label not written':'original colour not readable: colour not written';
    readMarker(mk);
    if((canLabel&&mk['label-read']!==b.name)||(canColour&&!same(mk['colour-read'],col)))mk['not-taken']=true;
   }else{mk['label-read']=label;mk['colour-read']=seen;}
  }
 }

 // ---- the tick
 function intact(){
  const list=read(()=>Array.from(ps.AvatarStates),[]);
  return list.length===3&&bodies.every(b=>list.includes(b.state));
 }
 function tick(){
  if(disposed)return;
  ticks++;
  if(!scoped()){dispose('out-of-scope');return;}
  if(!intact()){dispose('roster-changed');return;}
  for(const e of entries)e.live=false;
  const pawn=read(()=>pc.K2_GetPawn());
  active=bodyOf(pawn);
  const n=bodyOf(read(()=>ps.GetNextUncontrolledAvatar()));
  next=n&&n!==active?n:null;
  // the puck item of the body in control, in the hand or not
  const held=pawn?read(()=>pawn.GetPrimaryEquippedItem()):null;
  const inHand=held&&read(()=>held.GetSlot())===PUCK_SLOT?held:null;
  const item=inHand||(active?puckItemOf(pawn):null);
  const cameIntoHand=!!inHand&&inHand!==lastHandItem;
  if(item){
   // The components are listed when the item is first met, again when it comes into the hand (a component made
   // anew then is a new record), and every tenth tick while none is found.
   if(!arcsOf.has(item)||cameIntoHand||(!arcsOf.get(item).length&&ticks%10===0))arcsOf.set(item,niagaraOf(item).filter(c=>assetName(c)===ASSET['hand-arcs']));
   if(arcsOf.size>6)for(const k of Array.from(arcsOf.keys()))if(k!==item&&arcsOf.size>6)arcsOf.delete(k);
   const comps=arcsOf.get(item);
   if(cameIntoHand&&next)for(const c of comps){
    // Was it already in the next body's colour when it came into the hand?
    const e=find('hand-arcs',c,0),cur=read(()=>niagaraIo(c).get());
    const ours=!!e&&!!e.original&&!e.skipped&&same(cur,want('hand-arcs',next,e.original.A));
    counts['hand-arcs'][ours?'came-into-hand-ours':'came-into-hand-not-ours']++;
   }
   for(const c of comps){
    const e=handle('hand-arcs',c,0,next,niagaraIo(c),cameIntoHand,inHand?'next-body-in-hand':'next-body-not-in-hand',null);
    if(e&&e.target!==null&&e['applied-in-hand']===null)e['applied-in-hand']=!!inHand;
   }
  }
  // Arcs of any other item (a body that left control): their original back.
  const mine=item?arcsOf.get(item)||[]:[];
  for(const e of entries)if(e.kind==='hand-arcs'&&e.target!==null&&!mine.includes(e.obj))giveBackArcs(e);
  if(inHand){lastHandTarget=next;lastHandAt=now();}
  lastHandItem=inHand;
  // in flight, landed
  const actor=read(()=>ps.GetActiveRedeployActor());
  const d0=actor?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  // Version 3 (stage 15, R7): every disc and every flying puck the two-pucks step lists
  // (mod/candidate/three-body-two-pucks.js: api.discs(), api.flights()), besides the one in the slot.
  const two=read(()=>global.threeBodyTwoPucks);
  const listedDiscs=(two&&typeof two.discs==='function'?read(()=>two.discs()):null)||[];
  const listedFlights=(two&&typeof two.flights==='function'?read(()=>two.flights()):null)||[];
  const flying=[];
  if(actor&&!d0&&valid(actor))flying.push(actor);
  for(const a of listedFlights)if(valid(a)&&!flying.includes(a))flying.push(a);
  for(const k of Array.from(flightOf.keys()))if(!flying.includes(k))flightOf.delete(k);
  for(const a of flying){
   let fl=flightOf.get(a);
   if(!fl){
    const recent=now()-lastHandAt<=HAND_MEMORY_MS&&lastHandTarget;
    fl={actor:a,target:recent?lastHandTarget:next,source:recent?'next-body-when-last-in-hand':'next-body-at-first-sight'};
    flightOf.set(a,fl);
   }
   const trail=read(()=>a.NiagaraTrail);
   // The trail is in the signature (index 5) for the actor in the slot only: fresh when the look before did not see it.
   if(trail)handle('trail',trail,0,fl.target,niagaraIo(trail),false,fl.source,a,a===actor&&!!lastSig&&lastSig[5]!==trail);
  }
  flight=flying.length?flightOf.get(flying[0]):null;
  const ds=[];
  if(d0&&valid(d0))ds.push(d0);
  for(const x of listedDiscs)if(valid(x)&&!ds.includes(x))ds.push(x);
  for(const k of Array.from(discOf.keys()))if(!ds.includes(k))discOf.delete(k);
  for(const d of ds){
   // The disc in the slot is in the signature (index 4): what it holds at the look that first sees it is fresh; a listed
   // disc not in the slot, and anything found on a disc later, is bounded by the full tick before.
   const discFresh=d===d0&&!!lastSig&&lastSig[4]!==d;
   let rec=discOf.get(d);
   if(!rec){rec={actor:d,comps:niagaraOf(d).map(c=>({c,name:assetName(c)}))};discOf.set(d,rec);}
   const to=bodyOf(read(()=>d.PawnToRedeploy));
   for(const x of rec.comps){
    if(x.name===ASSET.path)handle('path',x.c,0,to,niagaraIo(x.c),false,'pawn-to-redeploy',null,discFresh);
    else if(x.name===ASSET.ring)handle('ring',x.c,0,to,niagaraIo(x.c),false,'pawn-to-redeploy',null,discFresh);
   }
   const mesh=read(()=>d.PuckStaticMesh);
   const slots=mesh?read(()=>mesh.GetNumMaterials(),0):0;
   for(let i=0;i<slots&&i<8;i++){
    const mi=read(()=>mesh.GetMaterial(i));
    if(!mi)continue;
    if(typeof read(()=>mi.SetVectorParameterValue)!=='function'){
     // A constant instance is shared by every puck: it is never written.
     const known=find('disc-emissive',mi,i);
     if(known)known.live=true;
     else{entries.push({kind:'disc-emissive',obj:mi,slot:i,label:read(()=>String(mi).slice(0,90),'?'),'first-ms':now(),'first-look':firstLook(null,discFresh),
      skipped:'not-a-dynamic-instance',live:true,applied:0,reapplied:0,restored:null});counts['disc-emissive'].skipped++;}
     continue;
    }
    handle('disc-emissive',mi,i,to,materialIo(mi),false,'pawn-to-redeploy',null,discFresh);
   }
  }
  disc=ds.length?discOf.get(ds[0]):null;
  tickMarkers();
 }

 // ---- the look: once per engine frame; the full tick at once when one of five things differs, else every 50 ms
 // Six things: the five above and the projectile's trail (actor.NiagaraTrail, the read the tick makes), so a trail that
 // registers on a projectile already seen is written in the frame it is first seen, not at the next 50 ms.
 function signature(){
  const p=read(()=>pc.K2_GetPawn());
  const a=read(()=>ps.GetActiveRedeployActor());
  const dd=a?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  const two=read(()=>global.threeBodyTwoPucks);
  const listed=two&&typeof two.discs==='function'?(read(()=>two.discs().length,0)||0)+(read(()=>two.flights().length,0)||0):0;
  return [p,read(()=>ps.GetNextUncontrolledAvatar()),p?read(()=>p.GetPrimaryEquippedItem()):null,a,dd,a&&!dd?read(()=>a.NiagaraTrail):null,listed];
 }
 function pulse(){
  if(disposed)return;
  runs++;
  const f=read(()=>Number(LibSystem.GetFrameCount()));
  const frame=typeof f==='number'&&Number.isFinite(f)?f:null;
  if(frame===null)noFrame++;
  else if(frame===look.frame)return;
  looks++;
  look={frame,at:now(),cause:null};
  // Another world, or the controller or player state no longer valid: no engine call on them here; the full tick
  // (which checks the scope first) ends the step.
  const sig=GWorld===world&&valid(pc)&&valid(ps)?signature():null;
  const changed=!sig||!lastSig||sig.some((x,i)=>x!==lastSig[i]);
  if(changed||Date.now()-lastFullAt>=TICK_MS){
   look.cause=changed?'change':'period';
   fullTicks++;if(changed)changeTicks++;
   lastFullAt=Date.now();
   tick();
   fullPrior={frame:look.frame,at:look.at};
  }
  lastSig=disposed?null:sig;
  prior={frame:look.frame,at:look.at};
 }

 // ---- dispose: every original back
 function restoreEntry(e){
  if(e.skipped||!e.original){e.restored='never-written';return;}
  if(!e.applied&&!e.reapplied){e.restored='never-written';return;}
  if(!valid(e.obj)){e.restored='gone';return;}
  try{e.io.put(e.original);const back=e.io.get();e.restored=same(back,e.original)?true:'ERROR: read back '+JSON.stringify(arr(back));}
  catch(err){e.restored='ERROR: '+String(err).slice(0,100);}
 }
 function dispose(why){
  if(disposed)return;
  disposed=true;endedWhy=String(why||'dispose');
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  for(const e of entries)try{restoreEntry(e);}catch(err){e.restored='ERROR: '+String(err).slice(0,100);}
  for(const mk of markers){
   if(!mk)continue;
   try{
    if(!mk.ours&&!mk['given-back']&&!mk.applied){mk.restored='never-written';continue;}
    if(!valid(mk.ind)){mk.restored='gone';continue;}
    const wroteLabel=mk['label-set']!==null,wroteColour=!!mk['colour-set']&&!!mk['original-colour'];
    if(wroteLabel)mk.ind.Label=mk['original-label'];
    if(wroteColour)mk.ind.IndicatorIcon.Color=mk['original-colour'];
    mk.ours=false;readMarker(mk);
    mk.restored=(!wroteLabel||mk['label-read']===String(mk['original-label']))&&(!wroteColour||same(mk['colour-read'],mk['original-colour']))?true:
     'ERROR: read back '+JSON.stringify([mk['label-read'],arr(mk['colour-read'])]);
   }catch(err){mk.restored='ERROR: '+String(err).slice(0,100);}
  }
  flight=disc=null;flightOf.clear();discOf.clear();lastHandItem=null;lastHandTarget=null;arcsOf.clear();lastSig=null;
  // No engine object is held after dispose (the records keep text and numbers only), so nothing of an ended range is
  // kept alive by this step's report.
  activeIndex=idx(active);nextIndex=idx(next);active=next=null;
  for(const e of entries){e.obj=null;e.io=null;}
  for(const mk of markers)if(mk){mk['original-label-text']=read(()=>String(mk['original-label']));mk.pawn=null;mk.ind=null;mk['original-label']=null;}
  for(const b of bodies)b.state=null;
  pc=ps=world=null;
 }

 // ---- report: reads only this step's own records; never an engine call, never a throw
 function entryRow(e){
  return {object:e.label,slot:e.slot,live:!!e.live,'first-ms':e['first-ms'],'first-look':e['first-look']||null,'first-write':e['first-write']||null,
   target:e.target,'target-name':e.target===null||e.target===undefined?null:NAMES[e.target],
   source:e.source||null,set:arr(e.set),'read-back':arr(e['read-back']),original:arr(e.original),applied:e.applied||0,reapplied:e.reapplied||0,
   'found-changed-on-appearance':e['found-changed-on-appearance']||0,'overwritten-with':e['overwritten-with']||null,
   'given-back':e['given-back']||0,'applied-in-hand':e['applied-in-hand']===undefined?null:e['applied-in-hand'],
   skipped:e.skipped||null,'not-taken':!!e['not-taken'],restored:e.restored};
 }
 function report(){
  try{
   const parts={};
   for(const k of KINDS){
    const mine=entries.filter(e=>e.kind===k);
    parts[k]=Object.assign({strength:STRENGTH[k]},counts[k],{entries:mine.slice(-KEEP).map(entryRow),'entries-seen':mine.length});
   }
   const palette={};
   for(const b of bodies){
    const p={};
    for(const k of KINDS)p[k]=arr(want(k,b,1));
    p.marker=arr(markerColour(b,1));
    palette[b.name]=p;
   }
   return {step:'three-body-colours',version:VERSION,installed:true,active:!disposed,'ended-why':endedWhy,bodies:3,'attached-to':ATTACHED,
    ticks,looks:{runs,looks,'full-ticks':fullTicks,'on-change':changeTicks,'without-frame-number':noFrame,'last-frame':look.frame},
    'ms-running':now(),names:NAMES,'avatar-ids':bodies.map(b=>b.id),'in-control':inControl(),next:nextNow(),palette,parts,
    markers:bodies.map(b=>{const mk=markers[b.index];if(!mk)return {body:b.index,name:b.name,seen:false};
     return {body:b.index,name:b.name,seen:true,waiting:b.index!==inControl(),ours:mk.ours,'label-set':mk['label-set'],'colour-set':arr(mk['colour-set']),
      'label-read':mk['label-read'],'colour-read':arr(mk['colour-read']),
      'original-label':mk['original-label-text']!==undefined?mk['original-label-text']:read(()=>String(mk['original-label'])),
      'original-colour':arr(mk['original-colour']),applied:mk.applied,reapplied:mk.reapplied,'given-back':mk['given-back'],
      'overwritten-with':mk['overwritten-with']||null,'not-taken':mk['not-taken'],skipped:mk.skipped||null,restored:mk.restored};}),
    errors:{count:errors.count,last:errors.last}};
  }catch(e){return {step:'three-body-colours',error:'ERROR: report: '+String(e).slice(0,150)};}
 }
 // stale(): used by a later install only; ends this one if its range or roster is gone. isActive() calls nothing.
 const api={version:VERSION,report,dispose:why=>{try{dispose(why);}catch(e){fail('dispose',e);}},isActive:()=>!disposed,
  stale:()=>{try{if(!disposed&&!scoped())dispose('out-of-scope');else if(!disposed&&!intact())dispose('roster-changed');}catch(e){fail('stale',e);}return disposed;}};
 try{
  pulse();
  if(disposed)return finish({step:'three-body-colours',installed:false,error:'ERROR: ended at the first tick: '+endedWhy,report:report()});
  timer=setInterval(()=>{try{pulse();}catch(e){fail('look',e);}},LOOK_MS);
  global.localThreeBodyColours=api;
  return finish({step:'three-body-colours',installed:true,bodies:3,'attached-to':ATTACHED,'in-control':idx(active),next:idx(next),report:report()});
 }catch(e){
  try{dispose('install-error');}catch(x){}
  return finish({step:'three-body-colours',installed:false,error:'ERROR: '+String(e).slice(0,150)});
 }
})();
