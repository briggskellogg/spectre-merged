// Three bodies, stage 5: the puck's glow in the colour of the body it will move, and the waiting bodies' own
// markers named alpha, beta and omega. Standalone Practice with three bodies only; with two it does nothing.
// Terms: tools/pending/three-body/stage5/terms.md. Reading: tools/pending/three-body/colours-and-labels.md.
//
// What it writes, and nothing else (every value it overwrites is read first and put back by dispose()):
//   hand-arcs      the puck item in hand (pawn.GetPrimaryEquippedItem(), GetSlot() 32): its Niagara component
//                  whose asset is NS_Duality_Recall_Puck, parameter Color          (target: the next body)
//   trail          the flying projectile (playerState.GetActiveRedeployActor() while LibDuality.GetRedeployDisc
//                  is null): NiagaraTrail, parameter Color                        (target: fixed at first sight)
//   path, ring     the landed disc (LibDuality.GetRedeployDisc): its Niagara components NS_Duality_Recall_Path
//                  and NS_Duality_Recall_Spawn, parameter Color                   (target: disc.PawnToRedeploy)
//   disc-emissive  the landed disc's PuckStaticMesh slots, only where the slot already holds a dynamic instance
//                  (one with SetVectorParameterValue) that overrides Emissive Color; written into that very
//                  instance, no new instance is made                                (target: disc.PawnToRedeploy)
//   markers        each WAITING body's own PlayerIndicator: Label and IndicatorIcon.Color, the two fields the
//                  game itself writes (bundle 78312-78313). The body in control keeps (or gets back) the game's.
// The shell's paint is in textures and stays the game's green.
//
// When: a 50 ms timer (setInterval), the mechanism of the kept steps mod/restore-local-hull-mine.js (228) and
// mod/restore-local-actor-state-machines.js (271). The bundle has no event for the moments needed here (the puck
// taken in hand, the next body changing, the projectile registering, the disc appearing); the swap queue's
// OnFixedTickBP is the tick of the swap state machine and runs only while a swap runs. A part is written when it
// first appears or its target changes; afterwards each tick only reads it back, and writes again only when the
// read differs (counted as a re-apply, with the value found). A write that does not read back as written is
// counted as not taken and not repeated on that object.
//
// Words (global.scriptStageWord; none = install): install, report, dispose.
// Labels in replies are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const VERSION=1,TICK_MS=50,PUCK_SLOT=32,KEEP=6,HAND_MEMORY_MS=1000;
 const NAMES=['alpha','beta','omega'];
 // Hue: the glowing core of the owner's pictures, sRGB median turned linear, largest channel 1 (terms).
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 // Strength: the largest channel of the game's own value of each parameter (measured, terms).
 const STRENGTH={'hand-arcs':1,trail:10,path:1,ring:1,'disc-emissive':10};
 const KINDS=['hand-arcs','trail','path','ring','disc-emissive'];
 const ASSET={'hand-arcs':'ns_duality_recall_puck',path:'ns_duality_recall_path',ring:'ns_duality_recall_spawn'};
 const EMISSIVE='Emissive Color';
 const ATTACHED='timer: setInterval '+TICK_MS+' ms (as mod/restore-local-hull-mine.js and mod/restore-local-actor-state-machines.js)';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const arr=c=>c?[r4(c.R),r4(c.G),r4(c.B),r4(c.A)]:null;
 function colour(r,g,b,a){const c=new FLinearColor();c.R=r;c.G=g;c.B=b;c.A=a;return c;}
 const copy=c=>c&&[c.R,c.G,c.B,c.A].every(Number.isFinite)?colour(c.R,c.G,c.B,c.A):null;
 const near=(x,y)=>Math.abs(x-y)<=1e-4+1e-5*Math.abs(y);
 const same=(a,b)=>!!a&&!!b&&near(a.R,b.R)&&near(a.G,b.G)&&near(a.B,b.B)&&near(a.A,b.A);
 const sameRGB=(a,b)=>!!a&&!!b&&near(a.R,b.R)&&near(a.G,b.G)&&near(a.B,b.B);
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
 let timer=null,disposed=false,endedWhy=null,ticks=0,active=null,next=null,activeIndex=null,nextIndex=null;
 const inControl=()=>disposed?activeIndex:idx(active),nextNow=()=>disposed?nextIndex:idx(next);
 let lastHandItem=null,lastHandTarget=null,lastHandAt=-1e9,flight=null,disc=null;
 const handArcs=new Map();
 function fail(where,e){errors.count++;errors.last=where+': '+String(e).slice(0,150);}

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
 function handle(kind,obj,slot,target,io,appearing,source){
  let e=find(kind,obj,slot);
  if(!e){
   e={kind,obj,slot,io,label:read(()=>String(obj).slice(0,90),'?'),'first-ms':now(),original:null,target:null,source:source||null,
    set:null,'read-back':null,applied:0,reapplied:0,'found-changed-on-appearance':0,'overwritten-with':null,
    skipped:null,'not-taken':false,live:true,restored:null};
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
   try{io.put(w);}catch(err){fail(kind+' write',err);counts[kind].errors++;return e;}
   e.set=w;
   let back=null;
   try{back=io.get();}catch(err){fail(kind+' read back',err);}
   e['read-back']=back;
   if(!same(back,w)){e['not-taken']=true;counts[kind]['not-taken']++;}
  }else e['read-back']=current;
  return e;
 }
 function niagaraOf(actor){return read(()=>Array.from(actor.K2_GetComponentsByClass(UNiagaraComponent)),[]);}
 function assetName(c){
  const a=read(()=>c.GetAsset());
  const p=a?read(()=>LibSystem.GetPathName(a),''):'';
  return String(p||'').toLowerCase().split('.').pop();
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
  // in hand
  const item=pawn?read(()=>pawn.GetPrimaryEquippedItem()):null;
  const inHand=item&&read(()=>item.GetSlot())===PUCK_SLOT?item:null;
  if(inHand){
   const appearing=inHand!==lastHandItem;
   // The components are listed when the puck comes into the hand, and again every tenth tick while none is found.
   if(appearing||!handArcs.has(inHand)||(!handArcs.get(inHand).length&&ticks%10===0)){
    handArcs.clear();
    handArcs.set(inHand,niagaraOf(inHand).filter(c=>assetName(c)===ASSET['hand-arcs']));
   }
   for(const c of handArcs.get(inHand))handle('hand-arcs',c,0,next,niagaraIo(c),appearing,'next-body');
   lastHandTarget=next;lastHandAt=now();
  }
  lastHandItem=inHand;
  // in flight, landed
  const actor=read(()=>ps.GetActiveRedeployActor());
  const d=actor?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  if(actor&&!d&&valid(actor)){
   if(!flight||flight.actor!==actor){
    const recent=now()-lastHandAt<=HAND_MEMORY_MS&&lastHandTarget;
    flight={actor,target:recent?lastHandTarget:next,source:recent?'next-body-when-last-in-hand':'next-body-at-first-sight'};
   }
   const trail=read(()=>actor.NiagaraTrail);
   if(trail)handle('trail',trail,0,flight.target,niagaraIo(trail),false,flight.source);
  }else flight=null;
  if(d&&valid(d)){
   if(!disc||disc.actor!==d)disc={actor:d,comps:niagaraOf(d).map(c=>({c,name:assetName(c)}))};
   const to=bodyOf(read(()=>d.PawnToRedeploy));
   for(const x of disc.comps){
    if(x.name===ASSET.path)handle('path',x.c,0,to,niagaraIo(x.c),false,'pawn-to-redeploy');
    else if(x.name===ASSET.ring)handle('ring',x.c,0,to,niagaraIo(x.c),false,'pawn-to-redeploy');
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
     else{entries.push({kind:'disc-emissive',obj:mi,slot:i,label:read(()=>String(mi).slice(0,90),'?'),'first-ms':now(),
      skipped:'not-a-dynamic-instance',live:true,applied:0,reapplied:0,restored:null});counts['disc-emissive'].skipped++;}
     continue;
    }
    handle('disc-emissive',mi,i,to,materialIo(mi),false,'pawn-to-redeploy');
   }
  }else disc=null;
  tickMarkers();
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
  flight=disc=null;lastHandItem=null;lastHandTarget=null;handArcs.clear();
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
  return {object:e.label,slot:e.slot,live:!!e.live,'first-ms':e['first-ms'],target:e.target,'target-name':e.target===null||e.target===undefined?null:NAMES[e.target],
   source:e.source||null,set:arr(e.set),'read-back':arr(e['read-back']),original:arr(e.original),applied:e.applied||0,reapplied:e.reapplied||0,
   'found-changed-on-appearance':e['found-changed-on-appearance']||0,'overwritten-with':e['overwritten-with']||null,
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
    ticks,'ms-running':now(),names:NAMES,'avatar-ids':bodies.map(b=>b.id),'in-control':inControl(),next:nextNow(),palette,parts,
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
  tick();
  if(disposed)return finish({step:'three-body-colours',installed:false,error:'ERROR: ended at the first tick: '+endedWhy,report:report()});
  timer=setInterval(()=>{try{tick();}catch(e){fail('tick',e);}},TICK_MS);
  global.localThreeBodyColours=api;
  return finish({step:'three-body-colours',installed:true,bodies:3,'attached-to':ATTACHED,'in-control':idx(active),next:idx(next),report:report()});
 }catch(e){
  try{dispose('install-error');}catch(x){}
  return finish({step:'three-body-colours',installed:false,error:'ERROR: '+String(e).slice(0,150)});
 }
})();
