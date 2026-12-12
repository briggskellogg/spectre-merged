// Three bodies: the top half of the puck's shell, and its light, in the colour of the body the puck will move
// (candidate; in no build and no setup list). Checked offline by tools/test-three-body-puck-paint.cjs (stand-ins).
// Version 5 (stage 15, file mod/candidate/three-body-puck-paint-2.js; version 4 is mod/candidate/three-body-puck-paint.js,
// unchanged on disk): the rule R7 of stage 15, every disc keeps its body's colour for its whole life. The subjects
// "flight" and "disc" are taken from the list of the two-pucks step (mod/candidate/three-body-two-pucks.js: its
// api.discs() and api.flights()) besides the one actor in the slot, so that a disc no longer in the slot (the other
// body selected) and a puck still in the air after another disc's end emptied the slot (bundle 42377) keep their
// paint. Without the two-pucks step (or with it removed: its lists are empty) version 5 does what version 4 does.
// The signature of a look also holds the number of listed discs and flights. Nothing else is changed.
//
// The owner's words: "the puck needs to be recolored"; "it does switch which puck you are using but there is no visual
// vue" (cue); "punchier colors"; and, after watching version 2 in threebody8: "only the top half of the puck should be
// the new color. and the light in the middle. the bottom or right half should be the original color."
// So, from version 3:
//   the top half    the half with the chevron, colour texture T_DualityPuck_BCL (the material named ..._Body): the
//                   body's picture.
//   the other half  colour texture T_DualityPuck_BCL_02 (the material named ..._Body_2): the game's own texture stays.
//                   It is painted only where a picture for it lies in the ready folder, and the tool puts one there
//                   only when the owner painted a copy of that half.
//   the light       see "The light" below.
// The pictures are made outside the game by tools/prepare-puck-textures.py into
// runtime/puck-textures/ready/<body>/<texture name>.png. This step only loads them and shows them.
//
// Which body: the puck moves the body the game holds as the next one, ps.GetNextUncontrolledAvatar() (READ: the reading
// mod/three-body-puck-key.js 86 and 90 make before and after its choice). So, as mod/three-body-colours.js 290-295 and
// 320-336 do for the puck's arcs, trail and disc:
//   hand    the puck item (slot 32) of the body in control, in the hand or not: the NEXT body's look; a waiting
//           body's item is given its own look back.
//   flight  the thrown puck, ps.GetActiveRedeployActor() while LibDuality.GetRedeployDisc(ps) is null: the next body
//           when the puck was last in hand (up to 1000 ms before), else the next body at first sight; fixed per throw.
//   disc    the landed disc, LibDuality.GetRedeployDisc(ps): the body of disc.PawnToRedeploy.
// Bodies: the index in ps.AvatarStates at install (0 alpha, 1 beta, 2 omega), as mod/three-body-colours.js 112.
//
// What version 2 did, and what threebody8 MEASURED of it (logs/threebody8-readings.txt, logs/shot-threebody8-*.png):
//   It put an instance of its own over the slot's material (UKismetMaterialLibrary.CreateDynamicMaterialInstance, then
//   SetMaterial). On the first body's puck, whose slots held the game's two constant instances, that showed (pictures
//   003 and 004: red and blue). On the second body's puck, after the puck had moved that body and the player had gone
//   over to it, the slots already held dynamic instances the GAME had made there (reply 47: their outer is the item's
//   own ItemMesh, parents ..._Body and ..._Body_2, own entries Erosion Min 0, Erosion Progress 1, Clone Filter Weight 0;
//   none of those names stands in the script bundle, but the bundle has a writer that takes its names from data:
//   JSGC_WeaponGameplayCue (READ shipping-bundle.js 53846-53912) writes its ScalarMaterialParameters on every
//   material of the weapon's item mesh, each tick, with SetScalarParameterValueOnMaterials, and reads the values
//   it starts from with K2_GetScalarParameterValue on a fresh instance of the base material. That this cue wrote
//   those three is INFERRED).
//   Version 2 made its instance OF that instance. Pictures 005 and 006 show the puck as a grey chequered block while
//   the step's own read-back said all was well; INFERRED cause: the engine takes only a material or a constant
//   instance as an instance's parent, so that instance had none and drew the engine's default material. And after off
//   (pictures 007 and 008) the game's instances, put back, drew the puck see-through with only its outline, Erosion
//   Progress still 1; INFERRED: while our instance sat in the slot the game's later writes went into ours (the engine's
//   own routines write a value into whatever dynamic instance the slot holds), so the game's own instance never got
//   the values that end the effect. tools/pending/three-body/colours-and-labels.md had said it: "a hand tint must cope
//   with both: a slot that is already the game's dynamic instance, and one that is a constant instance".
//
// How a slot is written now, the same for hand, flight and disc: only ever INTO the dynamic instance that sits in the
// slot, never over it.
//   the slots of every mesh component (K2_GetComponentsByClass(UMeshComponent)) of the subject; a slot whose material
//   (or a parent of it) holds the texture parameter 'Base Color + Linework' with one of the puck's two colour textures
//   is a shell slot, told apart by THAT texture's name (ending in BCL or in BCL_02), never by slot index: the thrown
//   puck and the disc hold the two materials in the other order (MEASURED threebody7c 7).
//   the slot holds a dynamic instance (the game's own): it is written into as it is.
//   the slot holds a constant instance: the component's own routine makes the instance and puts it in,
//     comp.CreateDynamicMaterialInstance(slot, the slot's material) (READ: the game's script calls it so on a skeletal
//     mesh component, bundle JS_Kit8_HealingRobot ReceiveBeginPlay; on a slot that holds a dynamic instance the
//     routine returns that one). The game's own writers would have made the same instance at their first write, and
//     from then on they find ours and write into it. Should the routine be missing, the route MEASURED in threebody7c
//     (the library's instance, then SetMaterial) is taken for a constant instance only. Either way the instance is
//     kept only if its parent is the slot's former material and the slot holds it; else the slot gets its material
//     back and is left alone.
//   written: SetTextureParameterValue('Base Color + Linework', picture) where the body has a picture for the slot's
//     texture, and the light's SetVectorParameterValue (below). Before the first write of each, what the slot showed
//     is read and kept.
//   given back: the kept texture and the kept light values are written back into the instance; then, if we made the
//     instance and it carries no entry but those we wrote, the slot gets its constant instance back exactly as it was;
//     an instance of the game's, or one the game has written into meanwhile, stays in the slot with the game's values.
//   never tried in this build: the component's routine from this layer, a texture written into the game's own
//     instance on the puck in hand, and both light parameters on the hand. The test session is where they are tried.
//
// The light ("the light in the middle"). The game itself lights the landed puck by 'Emissive Color' on both of its
// instances, (0.5, 3.313, 10, 1) (MEASURED threebody2b, colours-and-labels.md 16), and mod/three-body-colours.js
// already writes that parameter on the landed disc in the body's colour at strength 10. In the hand and in flight the
// game sets nothing: the core is dark but for a small orange glow (picture threebody8 001 enlarged). The constant
// instance of the other half carries a light of its own kind, Point Light Radius 7, Point Light Weight 0.3 and a
// Point Light Position, and the master's 'Point Light Color' is (30, 10, 0.1, 0), an orange (MEASURED threebody7c
// reply 6). Which of the two makes the light the owner means is NOT MEASURED, and neither is which half's material
// draws the middle of the puck, so either can be written on either half and the test session pictures each:
//   emissive  'Emissive Color' = the body's hue at 10 (the game's own largest channel on the landed puck); hand and
//             flight only: on the disc it is the colours step's, never written here.
//   point     'Point Light Color' = the body's hue at 30 (the master's own largest channel); hand, flight and disc.
// Hue: the glow of the owner's pictures, the very numbers of mod/three-body-colours.js 64 (the offline test compares
// the two files). The value's fourth number is kept as it was. A parameter whose value before cannot be read is not
// written (it could not be given back).
// Where they are written, the light mode (from version 4 per half; a half is told by its colour texture, as above):
//   none             nothing
//   emissive         emissive on both halves          point            point on both halves
//   both             both on both halves
//   emissive-top     emissive on the top half only    emissive-other   emissive on the other half only
//   point-top        point on the top half only       point-other      point on the other half only
//   emissive-top-point-other   emissive on the top half and point on the other: each on the half whose own material
//                    sets that kind of light up (MEASURED threebody7c reply 6: ..._Body carries the Emiss scalars,
//                    ..._Body_2 the Point Light ones)
// The mode: global.threeBodyPaintLight when a start sets it to one of these, else emissive-top, which writes nothing at
// all on the other half (the owner: "the bottom or right half should be the original color"); the words light-<mode>
// change it while the step runs. A light the new mode no longer writes on a half is written back there to its value
// from before.
//
// A body whose picture is missing or failed to load keeps the game's look in that slot. Pictures are loaded with
// UKismetRenderingLibrary.ImportFileAsTexture2D (MEASURED threebody7c 5), each file once per install, and kept
// referenced by this step's record until off. That the record keeps a picture alive is INFERRED, so every use asks
// first whether it still is: one found gone is counted (lost) and loaded again, at most 3 times per picture; after
// that the game's look stays for it. Only files under <project>/runtime/puck-textures/ready/ are read; nothing is
// written anywhere.
//
// The project folder: from global.threeBodyPaintRoot when an earlier setup step set it (no start does today), else
// from global.scriptStageLogs (the runner's 'script:' stage sets it to <project>/logs). With neither, no install.
//
// When: one timer (setInterval 1 ms) with one look per engine frame (LibSystem.GetFrameCount), as mod/three-body-
// colours.js 30-38 and 369-391. A look reads the body in control, the next body, the item in hand, the projectile,
// the disc and the disc's body; when one differs from the look before, the full tick runs in that frame; otherwise
// every 50 ms, when each slot of ours is also read back. What is found changed is written again; a slot written again
// more than 20 times within 5 s, or whose material the game replaced more than 20 times within 5 s, is given back
// and left.
//
// Words (global.scriptStageWord; none = on):
//   on     installs (an earlier install is put back and ended first: a second on leaves one timer).
//   off    every slot given back, the timer ended, the pictures let go.
//   state  per body what loaded, what each slot carries now, every change (the last 24) and every error (the last 8).
//   light-<mode>   which light parameters are written on which half (the modes above), from the next look on.
// A new world (or controller, or a roster that is not the install's three) ends the step at its next look: what can
// still be reached is given back, what went with the world is counted as gone. An item that goes away is forgotten.
// Labels are lower-case and hyphenated, and folder and file-name parts are spelled in character codes, on purpose: the
// engine rewrites reflected names in script text, string literals included. 'Emissive Color' is the literal the
// colours step uses (MEASURED to work); the other light's name has never been through that rewriting, so it is
// spelled in character codes too.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'on');
 global.scriptStageWord='';
 const VERSION=5,LOOK_MS=1,CHECK_MS=50,PUCK_SLOT=32,MAX_SLOTS=8,MAX_COMPS=4,HAND_MEMORY_MS=1000,MAX_REAPPLY=20,REAPPLY_WINDOW_MS=5000,MAX_RELOAD=3;
 const KEEP_CHANGES=24,KEEP_ERRORS=8,MAX_RECORDS=48,MAX_REPLY=6900;
 const COLOUR='Base Color + Linework';
 const C=a=>String.fromCharCode.apply(null,a);
 const STEP=C([116,104,114,101,101,45,98,111,100,121,45,112,117,99,107,45,112,97,105,110,116]);
 const RUNTIME=C([114,117,110,116,105,109,101]),FOLDER=C([112,117,99,107,45,116,101,120,116,117,114,101,115]);
 const READY=C([114,101,97,100,121]),EXT=C([46,112,110,103]);
 const NAMES=[C([97,108,112,104,97]),C([98,101,116,97]),C([111,109,101,103,97])];
 const BCL=C([66,67,76]),BCL02=C([66,67,76,95,48,50]);
 // The light (see the head of this file). HUE is mod/three-body-colours.js 64, number for number.
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const LEVERS={emissive:{name:'Emissive Color',strength:10},
  point:{name:C([80,111,105,110,116,32,76,105,103,104,116,32,67,111,108,111,114]),strength:30}};
 // Per mode: the levers written on the top half, and those written on the other half.
 const MODES={none:[[],[]],emissive:[['emissive'],['emissive']],point:[['point'],['point']],both:[['emissive','point'],['emissive','point']],
  'emissive-top':[['emissive'],[]],'emissive-other':[[],['emissive']],'point-top':[['point'],[]],'point-other':[[],['point']],
  'emissive-top-point-other':[['emissive'],['point']]};
 const MODE_NAMES=Object.keys(MODES),DEFAULT_LIGHT='emissive-top';
 const OPTIONAL='bcl-02';   // the other half: painted only where a picture for it is there
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const text=(o,n)=>o===null||o===undefined?null:read(()=>String(o).slice(0,n||70),'?');
 const pathOf=o=>{if(!o)return null;const p=read(()=>LibSystem.GetPathName(o));return typeof p==='string'&&p?p:read(()=>String(o),'');};
 const nameOf=o=>{const p=pathOf(o);return p===null?null:String(p).split('.').pop().split(':').pop();};
 const kindOf=n=>{const s=String(n||'');if(!/^[A-Za-z0-9_]+$/.test(s))return null;if(s.endsWith(BCL02))return 'bcl-02';if(s.endsWith(BCL))return 'bcl';return null;};
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const arr=c=>c?[r4(c.R),r4(c.G),r4(c.B),r4(c.A)]:null;
 function colour(r,g,b,a){const c=new FLinearColor();c.R=r;c.G=g;c.B=b;c.A=a;return c;}
 const finite=c=>!!c&&[c.R,c.G,c.B,c.A].every(Number.isFinite);
 const near=(x,y)=>Math.abs(x-y)<=1e-4+1e-5*Math.abs(y);
 const same=(a,b)=>finite(a)&&finite(b)&&near(a.R,b.R)&&near(a.G,b.G)&&near(a.B,b.B)&&near(a.A,b.A);
 const isDynamic=m=>!!m&&typeof read(()=>m.SetTextureParameterValue)==='function'&&typeof read(()=>m.SetVectorParameterValue)==='function';
 // The bound is in bytes; the bridge sends UTF-8: every character outside ASCII is written as a JSON escape.
 const ascii=t=>t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 function finish(o){
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:STEP,error:bad(e)});}
  // Too long: the oldest changes go first, then the errors, then the slot rows.
  for(const k of [['changes','last'],['errors','last'],['slots']]){
   if(s.length<=MAX_REPLY)break;
   const box=k.length===2?(o.report||o)[k[0]]:(o.report||o);
   const list=box?box[k[k.length-1]]:null;
   if(!Array.isArray(list))continue;
   while(list.length&&s.length>MAX_REPLY){list.shift();(o.report||o).trimmed=true;s=ascii(JSON.stringify(o));}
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
 if(word.indexOf('light-')===0){
  const mode=word.slice(6);
  if(!MODE_NAMES.includes(mode))return finish({step:STEP,error:'ERROR: unknown light ('+MODE_NAMES.join(', ')+')'});
  if(!existing||read(()=>existing.isActive(),false)!==true||typeof existing.setLight!=='function')
   return finish({step:STEP,present:!!existing,active:false,light:null});
  let took=null;
  try{took=existing.setLight(mode);}catch(e){took=bad(e);}
  return finish({step:STEP,present:true,active:true,light:mode,took:took,report:reportOf(existing)});
 }
 if(word!=='on')return finish({step:STEP,error:'ERROR: unknown word (on, off, state, light-<mode>)'});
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
 if(!root)missing.push('the project folder (global.threeBodyPaintRoot or global.scriptStageLogs)');
 if(missing.length)return finish({step:STEP,installed:false,missing:missing,'folder-source':rootSource,'disposed-earlier':earlier,
  error:'ERROR: cannot paint: '+missing.join('; ')});
 const asked=read(()=>global.threeBodyPaintLight);
 let light=typeof asked==='string'&&MODE_NAMES.includes(asked)?asked:DEFAULT_LIGHT;
 const lightSource=light===asked?'three-body-paint-light':'default';

 const bodies=states.map((state,i)=>({index:i,name:NAMES[i],state}));
 const pawnOf=b=>read(()=>b.state.getPawn());
 const bodyOf=p=>{if(!p)return null;const b=bodies.find(x=>pawnOf(x)===p);return b?b.index:null;};
 const began=Date.now(),now=()=>Date.now()-began;
 // pictures[body]: Map texture name -> {texture, picture, optional, loaded, width, height, error, tex, lost}
 const pictures=[new Map(),new Map(),new Map()];
 const records=[],changes=[],errors={count:0,last:[]};
 const counts={applied:0,reapplied:0,'given-back':0,gone:0,'replaced-by-game':0,'no-picture':0,'not-a-colour-texture':0,'not-taken':0,
  loads:0,lost:0,made:0,'light-skipped':0};
 let timer=null,disposed=false,endedWhy=null,changeCount=0,restoredAtEnd=null;
 let looks=0,runs=0,fullTicks=0,changeTicks=0,lastFullAt=-1e9,lastSig=null,lookFrame=null;
 let inControl=null,nextIndex=null,flight=null,lastHandAt=-1e9,lastHandTarget=null;
 const flightOf=new Map();
 const plain=new Map();      // comp -> Map(slot -> material) of slots found with no colour texture of the puck's
 const compsOf=new Map();    // owner -> its mesh components
 const turned=new Map();     // comp -> Map(slot -> the times the game put another material into a slot of ours)
 function fail(where,e){errors.count++;errors.last.push(where+': '+String(e).slice(0,120));if(errors.last.length>KEEP_ERRORS)errors.last.shift();}
 const lightsOf=r=>Object.keys(r.lights).sort();
 const ours=r=>r.paint!==null||lightsOf(r).length>0;
 const look=r=>(r.shows===null?'game':NAMES[r.shows])+'|'+(r.paint!==null?'paint':'')+'|'+lightsOf(r).join('+');
 function note(r,from){
  changeCount++;
  changes.push({ms:now(),part:r.part,slot:r.slot,texture:r.texName,from:from===null?'game':NAMES[from],to:r.shows===null?'game':NAMES[r.shows],
   paint:r.paint!==null,light:lightsOf(r).join('+')});
  if(changes.length>KEEP_CHANGES)changes.shift();
 }

 // ---- the pictures
 function load(m,b){
  counts.loads++;
  m.tex=null;m.loaded=false;
  try{
   const t=R.ImportFileAsTexture2D(GWorld,root+'/'+m.picture);
   if(valid(t)){m.tex=t;m.loaded=true;m.error=null;m.width=read(()=>t.Blueprint_GetSizeX());m.height=read(()=>t.Blueprint_GetSizeY());}
   else m.error=m.optional?null:'not loaded (missing or unreadable): the game\'s look stays for this body';
  }catch(e){m.error=bad(e);fail('load '+NAMES[b],e);}
 }
 function picture(b,name,kind){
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
  m={texture:name,picture:short,optional:kind===OPTIONAL,loaded:false,width:null,height:null,error:null,tex:null,lost:0};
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
 // The value a light parameter has on an instance: the engine's own reader (its own entry or what it takes from its
 // parents), else the entries read up the chain; null when neither gives four numbers.
 function readLight(obj,lever){
  const name=LEVERS[lever].name;
  const v=read(()=>obj.K2_GetVectorParameterValue(name));
  if(finite(v))return colour(v.R,v.G,v.B,v.A);
  let x=obj;
  for(let d=0;x&&d<10;d++){
   const p=read(()=>Array.from(x.VectorParameterValues||[]).find(e=>String(e.ParameterInfo.Name)===name));
   if(p){const c=read(()=>p.ParameterValue);return finite(c)?colour(c.R,c.G,c.B,c.A):null;}
   const parent=read(()=>x.Parent);
   if(!parent||parent===x)break;
   x=parent;
  }
  return null;
 }
 const wantLight=(lever,b,alpha)=>{const s=LEVERS[lever].strength,h=HUE[b];return colour(h[0]*s,h[1]*s,h[2]*s,Number.isFinite(alpha)?alpha:1);};
 // The levers of the mode for a slot of that half. On the landed disc 'Emissive Color' is written by
 // mod/three-body-colours.js: never here.
 const leversFor=(part,kind)=>MODES[light][kind==='bcl'?0:1].filter(k=>!(part==='disc'&&k==='emissive'));

 // ---- one slot
 function forget(r,why){
  const i=records.indexOf(r);
  if(i>=0)records.splice(i,1);
  if(why&&counts[why]!==undefined)counts[why]++;
 }
 // The dynamic instance in the slot: the one that is there, else one made as the engine's own routines make it.
 function instanceOf(r){
  if(r.obj)return r.obj;
  const mat=read(()=>r.comp.GetMaterial(r.slot));
  if(!mat||mat!==r.first)return null;       // changed under us: the next look begins again
  if(isDynamic(mat)){r.obj=mat;r.made=false;r.route='game-instance';return mat;}
  let mid=null,route=null;
  if(typeof read(()=>r.comp.CreateDynamicMaterialInstance)==='function'){
   mid=read(()=>r.comp.CreateDynamicMaterialInstance(r.slot,mat));route='made-by-component';
  }
  if(!isDynamic(mid)&&typeof read(()=>M.CreateDynamicMaterialInstance)==='function'){
   mid=read(()=>M.CreateDynamicMaterialInstance(GWorld,mat));route='made-by-library';
   if(isDynamic(mid))read(()=>r.comp.SetMaterial(r.slot,mid));
  }
  if(!(isDynamic(mid)&&valid(mid)&&read(()=>mid.Parent)===mat&&read(()=>r.comp.GetMaterial(r.slot))===mid)){
   // Not an instance of the slot's material sitting in the slot: the slot's material back, and the slot left alone.
   read(()=>{if(r.comp.GetMaterial(r.slot)!==mat)r.comp.SetMaterial(r.slot,mat);});
   fail('instance '+r.part,'slot '+r.slot+': no instance of the slot\'s material in the slot');
   r['not-taken']=true;counts['not-taken']++;
   return null;
  }
  r.obj=mid;r.made=true;r.constant=mat;r.route=route;counts.made++;
  return mid;
 }
 // An instance we made that carries no entry but those we wrote.
 function onlyOurs(r){
  const names=f=>read(()=>Array.from(f()||[]).map(v=>String(v.ParameterInfo.Name)));
  const s=names(()=>r.obj.ScalarParameterValues),v=names(()=>r.obj.VectorParameterValues),t=names(()=>r.obj.TextureParameterValues);
  if(!s||!v||!t)return false;
  return s.length===0&&v.every(n=>r.wrote.includes(n))&&t.every(n=>r.wrote.includes(n));
 }
 function showsAll(r){
  if(!r.obj)return !ours(r);
  if(read(()=>r.comp.GetMaterial(r.slot))!==r.obj)return false;
  if(r.paint!==null&&effective(r.obj)!==r.set)return false;
  for(const k of lightsOf(r))if(!same(readLight(r.obj,k),r.lights[k].set))return false;
  return true;
 }
 // Everything of ours out of the slot: true, 'gone', or what did not go back.
 function giveBack(r){
  const from=r.shows,had=ours(r);
  let ok=true;
  r.how=null;
  try{
   const obj=r.obj;
   if(obj&&(!valid(obj)||!valid(r.comp)))ok='gone';
   else if(obj){
    if(r.paint!==null){
     obj.SetTextureParameterValue(COLOUR,r.origTex);
     if(effective(obj)!==r.origTex)ok='the texture did not go back';
    }
    for(const k of lightsOf(r)){
     obj.SetVectorParameterValue(LEVERS[k].name,r.lights[k].before);
     if(!same(readLight(obj,k),r.lights[k].before))ok='the light did not go back';
    }
    if(had)r.how='values-back';
    if(ok===true&&r.made&&read(()=>r.comp.GetMaterial(r.slot))===obj&&onlyOurs(r)){
     r.comp.SetMaterial(r.slot,r.constant);
     if(read(()=>r.comp.GetMaterial(r.slot))===r.constant){r.how='slot-material-back';r.obj=null;r.made=false;r.wrote=[];}
     else ok='the slot did not take its material back';
    }
   }
  }catch(e){ok=bad(e);fail('give back '+r.part,e);}
  r.paint=null;r.set=null;r.lights={};r.shows=null;
  if(had)note(r,from);
  if(ok==='gone')counts.gone++;else if(had)counts['given-back']++;
  return ok;
 }
 function turnedTooOften(comp,i){
  let m=turned.get(comp);
  if(!m){m=new Map();turned.set(comp,m);}
  const t=now(),list=(m.get(i)||[]).filter(x=>t-x<REAPPLY_WINDOW_MS);
  list.push(t);m.set(i,list);
  return list.length>MAX_REAPPLY;
 }
 function recordOf(part,owner,comp,i){
  let r=records.find(x=>x.comp===comp&&x.slot===i)||null;
  const mat=read(()=>comp.GetMaterial(i));
  let often=false;
  if(r&&mat!==(r.obj||r.first)){
   // The game put another material into the slot: what we wrote into the one before is taken out of it, and the slot
   // is met afresh.
   giveBack(r);forget(r,'replaced-by-game');r=null;
   often=turnedTooOften(comp,i);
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
  r={part,owner,comp,slot:i,first:mat,obj:null,made:false,constant:null,route:null,how:null,origTex:tex,texName:name,kind,
   paint:null,set:null,lights:{},skipped:{},wrote:[],shows:null,applied:0,reapplied:0,recent:[],'not-taken':often,label:text(comp,50)};
  if(often)counts['not-taken']++;
  records.push(r);
  return r;
 }
 function paintSlot(r,target,check){
  if(r['not-taken'])return;
  if(target===null)return;          // no body to show (a swap under way): the slot stays as it is
  const pic=picture(target,r.texName,r.kind);
  const levers=leversFor(r.part,r.kind).filter(k=>!r.skipped[k]);
  const hasPaint=!!pic.tex;
  const needPaint=hasPaint&&(r.paint!==target||r.set!==pic.tex);
  const dropPaint=!hasPaint&&r.paint!==null;
  const needLight=levers.some(k=>!r.lights[k]||r.lights[k].body!==target);
  const dropLight=lightsOf(r).filter(k=>!levers.includes(k));
  let again=false;
  if(!needPaint&&!dropPaint&&!needLight&&!dropLight.length){
   if(!check||!ours(r)||showsAll(r))return;
   // What we wrote is no longer what the slot shows: written again, within a bound.
   again=true;r.reapplied++;counts.reapplied++;
   const t=now();
   r.recent=r.recent.filter(x=>t-x<REAPPLY_WINDOW_MS);r.recent.push(t);
   if(r.recent.length>MAX_REAPPLY){r['not-taken']=true;counts['not-taken']++;giveBack(r);return;}
  }
  const was=look(r),from=r.shows;
  let threw=null;
  try{
   if(dropPaint){
    if(r.obj&&valid(r.obj))r.obj.SetTextureParameterValue(COLOUR,r.origTex);
    r.paint=null;r.set=null;counts['no-picture']++;
   }
   for(const k of dropLight){
    if(r.obj&&valid(r.obj))r.obj.SetVectorParameterValue(LEVERS[k].name,r.lights[k].before);
    delete r.lights[k];
   }
   const obj=hasPaint||levers.length?instanceOf(r):null;
   if(obj){
    if(hasPaint&&(needPaint||again)){
     obj.SetTextureParameterValue(COLOUR,pic.tex);
     r.paint=target;r.set=pic.tex;
     if(!r.wrote.includes(COLOUR))r.wrote.push(COLOUR);
    }
    for(const k of levers){
     let e=r.lights[k];
     if(!e){
      const before=readLight(obj,k);
      if(!before){r.skipped[k]=true;counts['light-skipped']++;continue;}
      e=r.lights[k]={before,body:null,set:null};
     }
     if(e.body!==target||again){
      const w=wantLight(k,target,e.before.A);
      obj.SetVectorParameterValue(LEVERS[k].name,w);
      e.body=target;e.set=w;
      if(!r.wrote.includes(LEVERS[k].name))r.wrote.push(LEVERS[k].name);
     }
    }
   }
  }catch(e){threw=e;fail('paint '+r.part,e);}
  // The record says what the slot carries now, whatever the writes did.
  r.shows=ours(r)?target:null;
  if(look(r)!==was){note(r,from);if(r.shows!==null){r.applied++;counts.applied++;}}
  if(!threw&&r.shows!==null&&!showsAll(r))fail('paint '+r.part,'slot '+r.slot+' does not read back what was written');
 }
 function paint(part,owner,target,check){
  let comps=compsOf.get(owner);
  if(!comps){comps=read(()=>Array.from(owner.K2_GetComponentsByClass(UMeshComponent)),[]).slice(0,MAX_COMPS);compsOf.set(owner,comps);}
  for(const comp of comps){
   if(!valid(comp))continue;
   const n=Math.min(read(()=>comp.GetNumMaterials(),0)||0,MAX_SLOTS);
   for(let i=0;i<n;i++){
    const r=recordOf(part,owner,comp,i);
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
  // Version 5 (stage 15, R7): every disc and every flying puck the two-pucks step lists
  // (mod/candidate/three-body-two-pucks.js: api.discs(), api.flights()), besides the one in the slot.
  const two=read(()=>global.threeBodyTwoPucks);
  const listedDiscs=(two&&typeof two.discs==='function'?read(()=>two.discs()):null)||[];
  const listedFlights=(two&&typeof two.flights==='function'?read(()=>two.flights()):null)||[];
  const flying=[];
  if(actor&&!disc&&valid(actor))flying.push(actor);
  for(const a of listedFlights)if(valid(a)&&!flying.includes(a))flying.push(a);
  for(const k of Array.from(flightOf.keys()))if(!flying.includes(k))flightOf.delete(k);
  for(const a of flying){
   if(!flightOf.has(a)){
    const recent=now()-lastHandAt<=HAND_MEMORY_MS&&lastHandTarget!==null;
    flightOf.set(a,{actor:a,target:recent?lastHandTarget:next});
   }
   subjects.push(['flight',a,flightOf.get(a).target]);
  }
  flight=flying.length?flightOf.get(flying[0]):null;
  const discs=[];
  if(disc&&valid(disc))discs.push(disc);
  for(const d of listedDiscs)if(valid(d)&&!discs.includes(d))discs.push(d);
  for(const d of discs)subjects.push(['disc',d,bodyOf(read(()=>d.PawnToRedeploy))]);
  // Records of an owner that is no longer a subject (a waiting body's item, a puck that landed): given back and
  // forgotten; of one that went away: forgotten.
  const owners=subjects.map(s=>s[1]);
  for(const r of records.slice()){
   if(owners.includes(r.owner))continue;
   if(!valid(r.owner)||!valid(r.comp)){forget(r,'gone');continue;}
   giveBack(r);forget(r,null);
  }
  for(const k of Array.from(compsOf.keys()))if(!owners.includes(k))compsOf.delete(k);
  const live=k=>valid(k)&&Array.from(compsOf.values()).some(cs=>cs.includes(k));
  for(const k of Array.from(plain.keys()))if(!live(k))plain.delete(k);
  for(const k of Array.from(turned.keys()))if(!live(k))turned.delete(k);
  for(const s of subjects){
   try{paint(s[0],s[1],s[2],check);}catch(e){fail('tick '+s[0],e);}
  }
 }
 function signature(){
  const p=read(()=>pc.K2_GetPawn());
  const a=read(()=>ps.GetActiveRedeployActor());
  const d=a?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  const two=read(()=>global.threeBodyTwoPucks);
  const listed=two&&typeof two.discs==='function'?(read(()=>two.discs().length,0)||0)+(read(()=>two.flights().length,0)||0):0;
  return [p,read(()=>ps.GetNextUncontrolledAvatar()),p?read(()=>p.GetPrimaryEquippedItem()):null,a,d,d?read(()=>d.PawnToRedeploy):null,listed];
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
 function setLight(mode){
  if(disposed||!MODE_NAMES.includes(mode))return false;
  light=mode;
  tick(true);
  return !disposed;
 }

 // ---- off: everything given back
 function dispose(why){
  if(disposed)return;
  disposed=true;endedWhy=String(why||'off');
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  const back=[];
  for(const r of records.slice()){
   const row={part:r.part,slot:r.slot,texture:r.texName};
   const had=ours(r),went=giveBack(r);
   row.restored=had?went:'not ours';row.how=r.how;
   back.push(row);
  }
  restoredAtEnd=back.slice(0,12);
  records.length=0;compsOf.clear();plain.clear();turned.clear();flight=null;flightOf.clear();lastSig=null;lastHandTarget=null;
  // No engine object is held after off: the pictures are let go, the records keep text and numbers only.
  for(const map of pictures)for(const m of map.values())m.tex=null;
  for(const b of bodies)b.state=null;
  pc=ps=world=null;
 }

 // ---- state
 function slotRow(r){
  const row={part:r.part,slot:r.slot,component:r.label,texture:r.texName,shows:r.shows===null?'game':NAMES[r.shows],paint:r.paint!==null,
   light:lightsOf(r).join('+'),route:r.route,applied:r.applied,reapplied:r.reapplied,'not-taken':r['not-taken']};
  const skipped=Object.keys(r.skipped).sort().join('+');
  if(skipped)row['light-skipped']=skipped;
  if(!disposed&&r.obj){
   row['in-slot']=valid(r.comp)&&read(()=>r.comp.GetMaterial(r.slot))===r.obj;
   row.parent=nameOf(read(()=>r.obj.Parent));
   row.own=[read(()=>Array.from(r.obj.ScalarParameterValues||[]).length),read(()=>Array.from(r.obj.VectorParameterValues||[]).length),
    read(()=>Array.from(r.obj.TextureParameterValues||[]).length)];
   const e=r.lights.emissive,p=r.lights.point;
   if(e)row.emissive=[arr(e.before),arr(readLight(r.obj,'emissive'))];
   if(p)row.point=[arr(p.before),arr(readLight(r.obj,'point'))];
  }
  if(!disposed&&r.shows!==null)row['reads-back']=read(()=>showsAll(r),false);
  return row;
 }
 function report(){
  try{
   const per={};
   for(const b of bodies)per[b.name]={pictures:Array.from(pictures[b.index].values()).map(m=>({texture:m.texture,picture:m.picture,optional:m.optional,
    loaded:m.loaded,held:!!m.tex&&valid(m.tex),lost:m.lost,width:m.width,height:m.height,error:m.error}))};
   const key=read(()=>global.threeBodyPuckKey);
   const choice=key&&typeof key.report==='function'?read(()=>key.report()['last-choice']):null;
   return {step:STEP,version:VERSION,installed:true,active:!disposed,'ended-why':endedWhy,'folder-source':rootSource,
    'attached-to':'timer: setInterval '+LOOK_MS+' ms, one look per engine frame, the full tick at once on a change and every '+CHECK_MS+' ms',
    looks:{runs,looks,'full-ticks':fullTicks,'on-change':changeTicks},'ms-running':now(),'in-control':inControl,next:nextIndex,
    light:{mode:light,top:MODES[light][0].join('+'),other:MODES[light][1].join('+'),source:lightSource,
     emissive:[LEVERS.emissive.name,LEVERS.emissive.strength],point:[LEVERS.point.name,LEVERS.point.strength]},
    'puck-key':{present:!!key,'last-choice-to':choice&&typeof choice==='object'?read(()=>choice.to):null},
    bodies:per,slots:records.map(slotRow),restored:restoredAtEnd,counts:Object.assign({},counts),
    changes:{total:changeCount,last:changes.slice()},errors:{count:errors.count,last:errors.last.slice()}};
  }catch(e){return {step:STEP,error:'ERROR: report: '+String(e).slice(0,140)};}
 }
 const api={version:VERSION,report,isActive:()=>!disposed,setLight:mode=>{try{return setLight(mode);}catch(e){fail('light',e);return false;}},
  dispose:why=>{try{dispose(why);}catch(e){fail('dispose',e);}}};
 try{
  // The pictures of the colour textures the body in control's puck item shows now, for each body, loaded at once (a
  // picture of a texture met later is loaded when first needed).
  const pawn=read(()=>pc.K2_GetPawn()),item=pawn?puckItemOf(pawn):null;
  const names=[];
  for(const comp of item?read(()=>Array.from(item.K2_GetComponentsByClass(UMeshComponent)),[]).slice(0,MAX_COMPS):[]){
   const n=Math.min(read(()=>comp.GetNumMaterials(),0)||0,MAX_SLOTS);
   for(let i=0;i<n;i++){const t=effective(read(()=>comp.GetMaterial(i)));const nm=t?nameOf(t):null;if(kindOf(nm)&&!names.includes(nm))names.push(nm);}
  }
  for(const b of bodies)for(const nm of names)picture(b.index,nm,kindOf(nm));
  global.threeBodyPuckPaint=api;
  pulse();
  if(disposed)return finish({step:STEP,installed:false,error:'ERROR: ended at the first look: '+endedWhy,report:report()});
  timer=setInterval(()=>{try{pulse();}catch(e){fail('look',e);}},LOOK_MS);
  const loaded={};
  for(const b of bodies)loaded[b.name]=Array.from(pictures[b.index].values()).filter(m=>m.loaded).length;
  return finish({step:STEP,installed:true,bodies:3,'disposed-earlier':earlier,'folder-source':rootSource,textures:names,loaded,light:light,
   'in-control':inControl,next:nextIndex,report:report()});
 }catch(e){
  try{dispose('install-error');}catch(x){}
  return finish({step:STEP,installed:false,error:bad(e)});
 }
})();
