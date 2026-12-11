// Three bodies: the puck's shell in the colour of the body it will move (candidate; in no build and no setup list).
// Checked offline by tools/test-three-body-puck-paint.cjs (stand-ins). Never run in the game.
//
// The owner's words (2026-12-10): "the puck needs to be recolored"; "it does switch which puck you are using but there
// is no visual vue" (cue); "punchier colors". The pictures are made outside the game by tools/prepare-puck-textures.py
// (tint: an automatic first pass; merge: the owner's painted copy where there is one, else the automatic one) into
// runtime/puck-textures/ready/<body>/<texture name>.png. This step only loads them and shows them.
//
// Which body: the puck moves the body the game holds as the next one, ps.GetNextUncontrolledAvatar() (READ: the reading
// mod/three-body-puck-key.js 86 and 90 make before and after its choice; its choose writes nothing else that a reader
// could take: it calls ps.UpdateNextAvatarState() with the list reordered and puts the list back, 111-118, and
// global.threeBodyPuckKey exposes report(), dispose() and chooseOther() only, 238). So, as mod/three-body-colours.js
// 290-295 and 320-336 do for the puck's arcs, trail and disc:
//   hand    the puck item (slot 32) of the body in control, in the hand or not (puck-key 257, colours 293-295): the
//           NEXT body's pictures; a waiting body's item is given its own materials back.
//   flight  the thrown puck, ps.GetActiveRedeployActor() while LibDuality.GetRedeployDisc(ps) is null: the next body
//           when the puck was last in hand (up to 1000 ms before), else the next body at first sight; fixed per throw.
//   disc    the landed disc, LibDuality.GetRedeployDisc(ps): the body of disc.PawnToRedeploy.
// Bodies: the index in ps.AvatarStates at install (0 alpha, 1 beta, 2 omega), as mod/three-body-colours.js 112.
//
// How a slot is painted (MEASURED in threebody7c, logs/threebody7c-readings.txt sections 3, 5, 6, 7):
//   the slots of every mesh component (K2_GetComponentsByClass(UMeshComponent)) of the subject; a slot whose material
//   (or a parent of it) holds the texture parameter 'Base Color + Linework' takes the picture named after THAT texture:
//   a texture whose name ends in BCL_02 gets <name>.png, one ending in BCL gets <name>.png; any other is left. Never by
//   slot index: the thrown puck and the disc hold the two materials in the other order (MEASURED threebody7c 7).
//   hand, flight  the route MEASURED on the puck in hand (apply-same, apply-swap, restore): a dynamic instance of our own
//                 (UKismetMaterialLibrary.CreateDynamicMaterialInstance(GWorld, the slot's material)), its
//                 SetTextureParameterValue('Base Color + Linework', picture), put in with SetMaterial; the kept material
//                 put back restores the game's look. On the thrown puck the same route is INFERRED (its slots hold the
//                 same two constant instances, MEASURED threebody7c 7; never tried).
//   disc          the slots hold the game's own dynamic instances (MEASURED threebody7c 7), into which
//                 mod/three-body-colours.js writes 'Emissive Color' directly (its 20-22, 341-355); an instance of ours in
//                 the slot would hide that instance from it (it skips an instance without its own Emissive entry, 178).
//                 So here the picture is written into the game's instance itself with SetTextureParameterValue, the
//                 texture it showed kept and written back to put it back. INFERRED from UE 4.27 (a parameter set on a
//                 dynamic instance shows); never tried in this build.
// A body whose picture is missing or failed to load keeps the game's look in that slot. Pictures are loaded with
// UKismetRenderingLibrary.ImportFileAsTexture2D (MEASURED threebody7c 5), each file once per install, and kept
// referenced by this step's record until off. That the record keeps a picture alive is INFERRED, so every use asks
// first whether it still is: one found gone is counted (lost) and loaded again, at most 3 times per picture; after
// that the game's look stays for it. 'held' in the state reply is that question's answer at the reply. Only files
// under <project>/runtime/puck-textures/ready/ are read; nothing is written anywhere.
//
// The project folder: from global.threeBodyPaintRoot when an earlier setup step set it (no start does today: the bridge
// sends a step file as it is, tools/LocalRangeBridge.cpp lifeRunStep, so the owner's start would need a one-line step
// before this one that sets it), else from global.scriptStageLogs (the runner's 'script:' stage sets it to <project>/logs,
// tools/run-hands-off-session.ps1 345; mod/probe/three-body-puck-textures.js 178-180 takes its parent the same way).
// With neither, the step does not install.
//
// When: one timer (setInterval 1 ms) with one look per engine frame (LibSystem.GetFrameCount), as mod/three-body-
// colours.js 30-38 and 369-391 (MEASURED there: the timer runs at least once in every engine frame). A look reads the
// body in control, the next body, the item in hand, the projectile, the disc and the disc's body; when one differs from
// the look before, the full tick runs in that frame (so a new choice shows within one look); otherwise every 50 ms,
// when each slot of ours is also read back. A slot found changed is written again; one written again more than 20
// times within 5 s (the game keeps setting it back) is given back and left. Version 1 counted the 20 over the
// record's whole life, which would have ended the paint for good after 20 single set-backs (the independent
// checker's open point); whether the game sets a slot back at all is not measured yet: 'reapplied' shows it.
//
// Words (global.scriptStageWord; none = on):
//   on     installs (an earlier install is put back and ended first: a second on leaves one timer).
//   off    every slot back to the game's own material or texture, the timer ended, the pictures let go.
//   state  per body what loaded, what each slot shows now, every change (the last 24) and every error (the last 8).
// A new world (or controller, or a roster that is not the install's three) ends the step at its next look: what can
// still be reached is put back, what went with the world is counted as gone. An item that goes away is forgotten.
// Labels are lower-case and hyphenated, and folder and file-name parts are spelled in character codes, on purpose: the
// engine rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'on');
 global.scriptStageWord='';
 const VERSION=2,LOOK_MS=1,CHECK_MS=50,PUCK_SLOT=32,MAX_SLOTS=8,MAX_COMPS=4,HAND_MEMORY_MS=1000,MAX_REAPPLY=20,REAPPLY_WINDOW_MS=5000,MAX_RELOAD=3;
 const KEEP_CHANGES=24,KEEP_ERRORS=8,MAX_RECORDS=48,MAX_REPLY=6900;
 const COLOUR='Base Color + Linework';
 const C=a=>String.fromCharCode.apply(null,a);
 const STEP=C([116,104,114,101,101,45,98,111,100,121,45,112,117,99,107,45,112,97,105,110,116]);
 const RUNTIME=C([114,117,110,116,105,109,101]),FOLDER=C([112,117,99,107,45,116,101,120,116,117,114,101,115]);
 const READY=C([114,101,97,100,121]),EXT=C([46,112,110,103]);
 const NAMES=[C([97,108,112,104,97]),C([98,101,116,97]),C([111,109,101,103,97])];
 const BCL=C([66,67,76]),BCL02=C([66,67,76,95,48,50]);
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const text=(o,n)=>o===null||o===undefined?null:read(()=>String(o).slice(0,n||70),'?');
 const pathOf=o=>{if(!o)return null;const p=read(()=>LibSystem.GetPathName(o));return typeof p==='string'&&p?p:read(()=>String(o),'');};
 const nameOf=o=>{const p=pathOf(o);return p===null?null:String(p).split('.').pop().split(':').pop();};
 const kindOf=n=>{const s=String(n||'');if(!/^[A-Za-z0-9_]+$/.test(s))return null;if(s.endsWith(BCL02))return 'bcl-02';if(s.endsWith(BCL))return 'bcl';return null;};
 // The bound is in bytes; the bridge sends UTF-8: every character outside ASCII is written as a JSON escape.
 const ascii=t=>t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 function finish(o){
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:STEP,error:bad(e)});}
  // Too long: the oldest changes go first, then the errors, then the slot rows.
  for(const k of [['changes','last'],['errors','last'],['slots']]){
   if(s.length<=MAX_REPLY)break;
   const box=k.length===2?(o.report||o)[k[0]]:(o.report||o);
   const arr=box?box[k[k.length-1]]:null;
   if(!Array.isArray(arr))continue;
   while(arr.length&&s.length>MAX_REPLY){arr.shift();(o.report||o).trimmed=true;s=ascii(JSON.stringify(o));}
  }
  if(s.length>MAX_REPLY)s=JSON.stringify({step:STEP,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 }
 const reportOf=api=>{try{return api.report();}catch(e){return {step:STEP,error:'ERROR: report threw: '+String(e).slice(0,120)};}};

 const existing=global.threeBodyPuckPaint;
 if(word==='state')return finish(existing?reportOf(existing):{step:STEP,present:false});
 if(word==='off'){
  if(!existing)return finish({step:STEP,present:false,off:false});
  try{existing.dispose('off');}catch(e){}
  return finish({step:STEP,present:true,off:true,report:reportOf(existing)});
 }
 if(word!=='on')return finish({step:STEP,error:'ERROR: unknown word (on, off, state)'});
 // A second on: the earlier install is put back and ended first, whatever this one then finds.
 let earlier=null;
 if(existing){try{existing.dispose('replaced');earlier=true;}catch(e){earlier=bad(e);}}

 let world=GWorld,pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 function scoped(){
  return read(()=>GWorld===world&&!global.Merged&&LibJavascript.GetNetMode(world)===0&&LocalRangeController===pc&&valid(pc)&&
   LibGameplay.GetPlayerController(world,0)===pc&&valid(ps)&&pc.PlayerState===ps,false)===true;
 }
 if(!read(()=>String(pc).includes('ShootingRangeController'),false)||!scoped())
  return finish({step:STEP,installed:false,'disposed-earlier':earlier,error:'ERROR: standalone practice range required'});
 const states=read(()=>Array.from(ps.AvatarStates),[]);
 const cap=read(()=>LibGameplay.GetGameState(world).GetMaxAvatarsPerPlayer());
 if(states.length===2)return finish({step:STEP,installed:false,inert:true,bodies:2,'max-avatars':cap,'disposed-earlier':earlier,
  why:'two bodies: nothing is painted'});
 if(states.length!==3||cap!==3||new Set(states).size!==3)
  return finish({step:STEP,installed:false,bodies:states.length,'max-avatars':cap,'disposed-earlier':earlier,error:'ERROR: three bodies required'});
 // The project folder (see the head of this file).
 let root='',rootSource=null;
 {
  const own=global.threeBodyPaintRoot;
  const logs=String(global.scriptStageLogs||'').replace(/\\/g,'/').replace(/\/+$/,'');
  if(typeof own==='string'&&own){root=own.replace(/\\/g,'/').replace(/\/+$/,'');rootSource='three-body-paint-root';}
  else if(logs.lastIndexOf('/')>0){root=logs.slice(0,logs.lastIndexOf('/'));rootSource='logs-folder';}
  if(root.indexOf('..')>=0){root='';rootSource='refused: a folder with ..';}
 }
 const R=read(()=>UKismetRenderingLibrary),M=read(()=>UKismetMaterialLibrary);
 const missing=[];
 if(typeof read(()=>R.ImportFileAsTexture2D)!=='function')missing.push('import-file-as-texture');
 if(typeof read(()=>M.CreateDynamicMaterialInstance)!=='function')missing.push('create-dynamic-instance');
 if(!root)missing.push('the project folder (global.threeBodyPaintRoot or global.scriptStageLogs)');
 if(missing.length)return finish({step:STEP,installed:false,missing:missing,'folder-source':rootSource,'disposed-earlier':earlier,
  error:'ERROR: cannot paint: '+missing.join('; ')});

 const bodies=states.map((state,i)=>({index:i,name:NAMES[i],state}));
 const pawnOf=b=>read(()=>b.state.getPawn());
 const bodyOf=p=>{if(!p)return null;const b=bodies.find(x=>pawnOf(x)===p);return b?b.index:null;};
 const began=Date.now(),now=()=>Date.now()-began;
 // pictures[body]: Map texture name -> {texture, picture, loaded, width, height, error, tex}
 const pictures=[new Map(),new Map(),new Map()];
 const records=[],changes=[],errors={count:0,last:[]};
 const counts={applied:0,reapplied:0,'given-back':0,gone:0,'replaced-by-game':0,'no-picture':0,'not-a-colour-texture':0,'not-taken':0,loads:0,lost:0};
 let timer=null,disposed=false,endedWhy=null,changeCount=0,restoredAtEnd=null;
 let looks=0,runs=0,fullTicks=0,changeTicks=0,lastFullAt=-1e9,lastSig=null,lookFrame=null;
 let inControl=null,nextIndex=null,flight=null,lastHandAt=-1e9,lastHandTarget=null;
 const plain=new Map();      // comp -> Map(slot -> material) of slots found with no colour texture of ours to show
 const compsOf=new Map();    // owner -> its mesh components
 function fail(where,e){errors.count++;errors.last.push(where+': '+String(e).slice(0,120));if(errors.last.length>KEEP_ERRORS)errors.last.shift();}
 function note(r,to){
  changeCount++;
  changes.push({ms:now(),part:r.part,slot:r.slot,texture:r.texName,from:r.shows===null?'game':NAMES[r.shows],to:to===null?'game':NAMES[to]});
  if(changes.length>KEEP_CHANGES)changes.shift();
 }

 // ---- the pictures
 function load(m,b){
  counts.loads++;
  m.tex=null;m.loaded=false;
  try{
   const t=R.ImportFileAsTexture2D(GWorld,root+'/'+m.picture);
   if(valid(t)){m.tex=t;m.loaded=true;m.error=null;m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}
   else m.error='not loaded (missing or unreadable): the game\'s look stays for this body';
  }catch(e){m.error=bad(e);fail('load '+NAMES[b],e);}
 }
 function picture(b,name){
  const map=pictures[b];
  let m=map.get(name);
  if(m){
   // A picture that is no longer alive: counted, and loaded again within its bound.
   if(m.tex&&!valid(m.tex)){
    m.tex=null;m.loaded=false;m.lost++;counts.lost++;
    if(m.lost<=MAX_RELOAD)load(m,b);
    else m.error='lost '+m.lost+' times: not loaded again (bound): the game\'s look stays for this body';
   }
   return m;
  }
  const short=[RUNTIME,FOLDER,READY,NAMES[b],name+EXT].join('/');
  m={texture:name,picture:short,loaded:false,width:null,height:null,error:null,tex:null,lost:0};
  if(map.size>=4){m.error='ERROR: more than 4 colour textures for one body: not loaded (bound)';return m;}
  map.set(name,m);
  load(m,b);
  return m;
 }
 // The texture a material shows under the colour parameter: its own entry, else its parent's, up the chain
 // (as mod/probe/three-body-puck-textures.js 694-704).
 function effective(mat){
  let x=mat;
  for(let d=0;x&&d<10;d++){
   const p=read(()=>Array.from(x.TextureParameterValues||[]).find(v=>String(v.ParameterInfo.Name)===COLOUR));
   if(p)return read(()=>p.ParameterValue);
   const parent=read(()=>x.Parent);
   if(!parent||parent===x)break;
   x=parent;
  }
  return null;
 }

 // ---- one slot
 function forget(r,why){
  const i=records.indexOf(r);
  if(i>=0)records.splice(i,1);
  if(why&&counts[why]!==undefined)counts[why]++;
 }
 function giveBack(r){
  if(r.shows===null)return true;
  let ok=null;
  try{
   if(r.mode==='instance'){
    if(!valid(r.comp)){ok='gone';}
    else if(read(()=>r.comp.GetMaterial(r.slot))===r.ours){r.comp.SetMaterial(r.slot,r.original);ok=read(()=>r.comp.GetMaterial(r.slot))===r.original;}
    else ok='left: the slot holds another material now';
   }else{
    if(!valid(r.obj)){ok='gone';}
    else{r.obj.SetTextureParameterValue(COLOUR,r.origTex);ok=effective(r.obj)===r.origTex;}
   }
  }catch(e){ok=bad(e);fail('give back '+r.part,e);}
  note(r,null);
  r.shows=null;r.set=null;
  if(ok==='gone')counts.gone++;else counts['given-back']++;
  return ok;
 }
 function recordOf(part,owner,comp,i,disc){
  let r=records.find(x=>x.comp===comp&&x.slot===i)||null;
  const mat=read(()=>comp.GetMaterial(i));
  if(r){
   if(r.mode==='instance'&&mat!==r.ours&&mat!==r.original){r.shows=null;forget(r,'replaced-by-game');r=null;}
   else if(r.mode==='parameter'&&mat!==r.obj){giveBack(r);forget(r,'replaced-by-game');r=null;}
  }
  if(r)return r;
  if(!mat)return null;
  let known=plain.get(comp);
  if(known&&known.get(i)===mat)return null;
  const tex=effective(mat);
  const name=tex?nameOf(tex):null;
  const kind=kindOf(name);
  if(!kind){
   if(!known){known=new Map();plain.set(comp,known);}
   known.set(i,mat);
   if(tex)counts['not-a-colour-texture']++;
   return null;
  }
  if(records.length>=MAX_RECORDS){fail('records','more than '+MAX_RECORDS+' slots: not painted (bound)');return null;}
  const dynamic=typeof read(()=>mat.SetTextureParameterValue)==='function';
  r={part,owner,comp,slot:i,mode:disc&&dynamic?'parameter':'instance',original:mat,obj:disc&&dynamic?mat:null,origTex:tex,texName:name,kind,
   ours:null,shows:null,set:null,applied:0,reapplied:0,recent:[],'not-taken':false,label:text(comp,50)};
  records.push(r);
  return r;
 }
 function shows(r,tex){
  if(r.mode==='instance')return read(()=>r.comp.GetMaterial(r.slot))===r.ours&&effective(r.ours)===tex;
  return effective(r.obj)===tex;
 }
 function paintSlot(r,target,check){
  if(r['not-taken'])return;
  if(target===null)return;          // no body to show (a swap under way): the slot stays as it is
  const pic=picture(target,r.texName);
  if(!pic.tex){
   if(r.shows!==null){giveBack(r);counts['no-picture']++;}
   return;
  }
  if(r.shows===target){
   if(!check||shows(r,pic.tex))return;
   r.reapplied++;counts.reapplied++;
   const t=now();
   r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);r.recent.push(t);
   if(r.recent.length>MAX_REAPPLY){r['not-taken']=true;counts['not-taken']++;giveBack(r);return;}
  }
  try{
   if(r.mode==='instance'){
    if(!r.ours){
     const mid=M.CreateDynamicMaterialInstance(GWorld,r.original);
     if(!valid(mid)||typeof read(()=>mid.SetTextureParameterValue)!=='function'){fail('instance '+r.part,'no dynamic instance returned');r['not-taken']=true;return;}
     r.ours=mid;
    }
    r.ours.SetTextureParameterValue(COLOUR,pic.tex);
    if(read(()=>r.comp.GetMaterial(r.slot))!==r.ours)r.comp.SetMaterial(r.slot,r.ours);
   }else r.obj.SetTextureParameterValue(COLOUR,pic.tex);
  }catch(e){fail('paint '+r.part,e);return;}
  if(r.shows!==target){note(r,target);r.applied++;counts.applied++;}
  r.shows=target;r.set=pic.tex;
  if(!shows(r,pic.tex)){fail('paint '+r.part,'slot '+r.slot+' does not read back the picture');}
 }
 function paint(part,owner,target,check){
  let comps=compsOf.get(owner);
  if(!comps){comps=read(()=>Array.from(owner.K2_GetComponentsByClass(UMeshComponent)),[]).slice(0,MAX_COMPS);compsOf.set(owner,comps);}
  for(const comp of comps){
   if(!valid(comp))continue;
   const n=Math.min(read(()=>comp.GetNumMaterials(),0)||0,MAX_SLOTS);
   for(let i=0;i<n;i++){
    const r=recordOf(part,owner,comp,i,part==='disc');
    if(r)paintSlot(r,target,check);
   }
  }
 }
 function puckItemOf(pawn){
  const items=read(()=>Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems),[]);
  return items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null;
 }

 // ---- the tick
 function intact(){
  const list=read(()=>Array.from(ps.AvatarStates),[]);
  return list.length===3&&bodies.every(b=>list.includes(b.state));
 }
 function tick(check){
  if(disposed)return;
  if(!scoped()){dispose('out-of-scope');return;}
  if(!intact()){dispose('roster-changed');return;}
  const pawn=read(()=>pc.K2_GetPawn());
  const active=bodyOf(pawn);
  const n=bodyOf(read(()=>ps.GetNextUncontrolledAvatar()));
  const next=n!==null&&n!==active?n:null;
  inControl=active;nextIndex=next;
  const held=pawn?read(()=>pawn.GetPrimaryEquippedItem()):null;
  const inHand=held&&read(()=>held.GetSlot())===PUCK_SLOT?held:null;
  const item=inHand||(active!==null?puckItemOf(pawn):null);
  const subjects=[];
  if(item&&valid(item))subjects.push(['hand',item,next]);
  if(inHand){lastHandAt=now();lastHandTarget=next;}
  const actor=read(()=>ps.GetActiveRedeployActor());
  const disc=actor?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  if(actor&&!disc&&valid(actor)){
   if(!flight||flight.actor!==actor){
    const recent=now()-lastHandAt<=HAND_MEMORY_MS&&lastHandTarget!==null;
    flight={actor,target:recent?lastHandTarget:next};
   }
   subjects.push(['flight',actor,flight.target]);
  }else flight=null;
  if(disc&&valid(disc))subjects.push(['disc',disc,bodyOf(read(()=>disc.PawnToRedeploy))]);
  // Records of an owner that is no longer a subject (a waiting body's item, a puck that landed): given back and
  // forgotten; of one that went away: forgotten.
  const owners=subjects.map(s=>s[1]);
  for(const r of records.slice()){
   if(owners.includes(r.owner))continue;
   if(!valid(r.owner)||!valid(r.comp)){forget(r,'gone');continue;}
   giveBack(r);forget(r,null);
  }
  for(const k of Array.from(compsOf.keys()))if(!owners.includes(k))compsOf.delete(k);
  for(const k of Array.from(plain.keys()))if(!valid(k)||!Array.from(compsOf.values()).some(cs=>cs.includes(k)))plain.delete(k);
  for(const s of subjects){
   try{paint(s[0],s[1],s[2],check);}catch(e){fail('tick '+s[0],e);}
  }
 }
 function signature(){
  const p=read(()=>pc.K2_GetPawn());
  const a=read(()=>ps.GetActiveRedeployActor());
  const d=a?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  return [p,read(()=>ps.GetNextUncontrolledAvatar()),p?read(()=>p.GetPrimaryEquippedItem()):null,a,d,d?read(()=>d.PawnToRedeploy):null];
 }
 function pulse(){
  if(disposed)return;
  runs++;
  const f=read(()=>Number(LibSystem.GetFrameCount()));
  const frame=typeof f==='number'&&Number.isFinite(f)?f:null;
  if(frame!==null&&frame===lookFrame)return;
  lookFrame=frame;looks++;
  const sig=GWorld===world&&valid(pc)&&valid(ps)?signature():null;
  const changed=!sig||!lastSig||sig.some((x,i)=>x!==lastSig[i]);
  const due=Date.now()-lastFullAt>=CHECK_MS;
  if(changed||due){
   fullTicks++;if(changed)changeTicks++;
   if(due)lastFullAt=Date.now();
   tick(due);
  }
  lastSig=disposed?null:sig;
 }

 // ---- off: everything put back
 function dispose(why){
  if(disposed)return;
  disposed=true;endedWhy=String(why||'off');
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  const back=[];
  for(const r of records.slice()){
   const row={part:r.part,slot:r.slot,texture:r.texName};
   row.restored=r.shows===null?'not ours':giveBack(r);
   back.push(row);
  }
  restoredAtEnd=back.slice(0,12);
  records.length=0;compsOf.clear();plain.clear();flight=null;lastSig=null;lastHandTarget=null;
  // No engine object is held after off: the pictures are let go, the records keep text and numbers only.
  for(const map of pictures)for(const m of map.values())m.tex=null;
  for(const b of bodies)b.state=null;
  pc=ps=world=null;
 }

 // ---- state
 function slotRow(r){
  const row={part:r.part,slot:r.slot,component:r.label,texture:r.texName,mode:r.mode,shows:r.shows===null?'game':NAMES[r.shows],
   applied:r.applied,reapplied:r.reapplied,'not-taken':r['not-taken']};
  if(!disposed&&r.shows!==null)row['reads-back']=read(()=>shows(r,r.set),false);
  if(!disposed&&r.mode==='instance')row['holds-ours']=!!r.ours&&valid(r.comp)&&read(()=>r.comp.GetMaterial(r.slot))===r.ours;
  return row;
 }
 function report(){
  try{
   const per={};
   for(const b of bodies)per[b.name]={pictures:Array.from(pictures[b.index].values()).map(m=>({texture:m.texture,picture:m.picture,loaded:m.loaded,
    held:!!m.tex&&valid(m.tex),lost:m.lost,width:m.width,height:m.height,error:m.error}))};
   const key=read(()=>global.threeBodyPuckKey);
   const choice=key&&typeof key.report==='function'?read(()=>key.report()['last-choice']):null;
   return {step:STEP,version:VERSION,installed:true,active:!disposed,'ended-why':endedWhy,'folder-source':rootSource,
    'attached-to':'timer: setInterval '+LOOK_MS+' ms, one look per engine frame, the full tick at once on a change and every '+CHECK_MS+' ms',
    looks:{runs,looks,'full-ticks':fullTicks,'on-change':changeTicks},'ms-running':now(),'in-control':inControl,next:nextIndex,
    'puck-key':{present:!!key,'last-choice-to':choice&&typeof choice==='object'?read(()=>choice.to):null},
    bodies:per,slots:records.map(slotRow),restored:restoredAtEnd,counts:Object.assign({},counts),
    changes:{total:changeCount,last:changes.slice()},errors:{count:errors.count,last:errors.last.slice()}};
  }catch(e){return {step:STEP,error:'ERROR: report: '+String(e).slice(0,140)};}
 }
 const api={version:VERSION,report,isActive:()=>!disposed,dispose:why=>{try{dispose(why);}catch(e){fail('dispose',e);}}};
 try{
  // The pictures of the colour textures the body in control's puck item shows now, for each body, loaded at once (a
  // picture of a texture met later is loaded when first needed).
  const pawn=read(()=>pc.K2_GetPawn()),item=pawn?puckItemOf(pawn):null;
  const names=[];
  for(const comp of item?read(()=>Array.from(item.K2_GetComponentsByClass(UMeshComponent)),[]).slice(0,MAX_COMPS):[]){
   const n=Math.min(read(()=>comp.GetNumMaterials(),0)||0,MAX_SLOTS);
   for(let i=0;i<n;i++){const t=effective(read(()=>comp.GetMaterial(i)));const nm=t?nameOf(t):null;if(kindOf(nm)&&!names.includes(nm))names.push(nm);}
  }
  for(const b of bodies)for(const nm of names)picture(b.index,nm);
  global.threeBodyPuckPaint=api;
  pulse();
  if(disposed)return finish({step:STEP,installed:false,error:'ERROR: ended at the first look: '+endedWhy,report:report()});
  timer=setInterval(()=>{try{pulse();}catch(e){fail('look',e);}},LOOK_MS);
  const loaded={};
  for(const b of bodies)loaded[b.name]=Array.from(pictures[b.index].values()).filter(m=>m.loaded).length;
  return finish({step:STEP,installed:true,bodies:3,'disposed-earlier':earlier,'folder-source':rootSource,textures:names,loaded,
   'in-control':inControl,next:nextIndex,report:report()});
 }catch(e){
  try{dispose('install-error');}catch(x){}
  return finish({step:STEP,installed:false,error:bad(e)});
 }
})();
