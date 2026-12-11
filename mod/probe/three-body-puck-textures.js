// PROBE, for an unattended test session only (three bodies, stage 7: the puck's paint). Not part of any build and not
// a step of the range setup. Terms: tools/pending/three-body/stage7/terms.md. Reading of every engine routine it calls:
// tools/pending/three-body/puck-textures-reading.md. Reader: tools/read-three-body-stage7.py. Checked offline by
// tools/test-three-body-puck-textures.cjs (stand-ins). Ran in threebody7 (refused at the first export call) and in
// threebody7b (version 1: read, export, swap and restore all as the terms ask; the four files it wrote are whole but
// are 8 times enlargements of 256 x 256 copies, MEASURED by tools/check-puck-textures.py: the engine drew from the part
// of each texture that was loaded at that moment). Version 2 adds the words full-size, full-size-off, export-early and
// apply-same; version 3 adds to full-size the cached size bias (d), the cinematic groups, and four fields that are only
// read. None of this has run.
//
// What it is for: the owner recolours the puck's shell by hand. The shell's paint is the texture parameter
// 'Base Color + Linework' of the puck's two material instances (MEASURED logs/feel-threebody1-script-26-three-body-look-
// materials-1.json: T_DualityPuck_BCL on MI_DualityPuck_Body, T_DualityPuck_BCL_02 on MI_DualityPuck_Body_2, beside
// 'Light Masks' and 'FX Masks'). The game writes its own textures out as picture files through the engine's routines,
// the owner repaints them, and the pictures come back the same way. The pictures live only under
// runtime/puck-textures/ (outside the repository); no reply holds a picture, a pixel or an absolute path.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage; the runner refuses a ':' inside a word, so every
// word below is written with '-'; 'apply:<x>' is taken as 'apply-<x>' for callers that can send it):
//   routines      reads only: the kind (typeof) and the script arity (.length) of every routine this probe may call,
//                 the two engine enums if the script exposes them, whether the folder is known. Calls nothing.
//   take-out      presses the original puck action by name (150 ms), as mod/probe/three-body-key-walk.js 169-173 does;
//                 nothing if the puck is in hand already or one of twelve keys is down (key-walk 103-104).
//   put-away      presses the original cancel by name (60 ms) if the puck is in hand (key-walk 195).
//   read          for the puck of the body in control (the item in hand if it is the puck, else the puck item of the
//                 inventory, said which), the thrown puck and the landed disc as far as each exists now: every mesh
//                 component, every slot, the material in it, its class and parent chain, and its own scalar, vector and
//                 texture parameter entries (textures with their size and sRGB flag). Paged (word page-<n>).
//   export        every texture named by what 'read' and 'watch' found, drawn by the engine to a render target of the
//                 texture's own size and written by the engine's ExportRenderTarget to
//                 runtime/puck-textures/original/<texture name>.png. A texture written in this world already is not
//                 written again ('export-again' writes all again). Replies the routine's own return value per file;
//                 the file sizes are read by the reader (a script cannot stat a file).
//   full-size     asks the engine to hold the textures the read knows at their full size, by ordinary means, each
//                 reported: (a) on every mesh component of the puck item SetTextureForceResidentFlag(true) and
//                 PrestreamTextures(120, false, groups), groups being 0, or -1 (every texture group's cinematic levels)
//                 where a texture's NumCinematicMipLevels does not read 0; (b) on every texture the fields
//                 bForceMiplevelsToBeResident, bIgnoreStreamingMipBias and bGlobalForceMipLevelsToBeResident set true
//                 where they read as a boolean; (c) the console variables r.Streaming.UseAllMips 1, and
//                 r.Streaming.MipBias 0 and r.MipMapLODBias 0 where they read other than zero, through
//                 UKismetSystemLibrary.ExecuteConsoleCommand (the call mod/probe/frame-cap.js made in sprintfps1, where
//                 the measured frame rates followed). Only where neither (a) nor (b) took:
//                 r.Streaming.FullyLoadUsedTextures 1 as well; (d) on every texture the field CachedCombinedLODBias set
//                 to 0 where it reads as a number above 0 (the engine holds no more of a texture than its size halved
//                 that many times, whatever asks for all of it). Thirteen console variables are read before and after
//                 (LibSystem.GetConsoleVariableIntValue as the game's own script reads one, bundle 130391, and the
//                 float form beside it). Per texture, read only, before and after and again at every export: the
//                 cached bias, bHasStreamingUpdatePending, bUseCinematicMipLevels, ForceMipLevelsToBeResidentTimestamp.
//                 Every routine, field and variable name of (a) to (d) is INFERRED from UE 4.27 and unproven in this
//                 build: what is not there is reported and left alone. The engine loads over the following frames; the
//                 session waits before it exports. Nothing is saved.
//   full-size-off first what still holds, then everything full-size set is put back: the console variables to what
//                 they read before, the component flag off, each texture field (the cached bias too) to what it read
//                 before.
//   export-early  like export-again, but into runtime/puck-textures/original-early/ and without marking a texture as
//                 written: a first copy some seconds before the real export, to see whether loading was still under way.
//   apply-swap    loads, through the engine's ImportFileAsTexture2D, the EXPORTED pictures of the two colour textures
//                 and shows the second on the first slot and the first on the second (no file made by hand needed).
//   apply-same    like apply-swap, but each slot gets the exported picture of ITS OWN colour texture: how the picture
//                 files look on the puck, to set beside the game's own look.
//   apply-alpha, apply-beta, apply-omega
//                 loads runtime/puck-textures/<body>/<texture name>.png for each slot's colour texture and shows it;
//                 a file that is missing or unreadable leaves that slot as it is.
//                 Both apply words: on the puck IN HAND only; per slot a dynamic instance of our own whose parent is
//                 the slot's material as it is, put into the slot with SetMaterial; the slot's material is kept and
//                 put back by 'restore'. Only the parameter 'Base Color + Linework' is set (the masks are not colour).
//   restore       every slot we changed gets its kept material back (only where it still holds ours).
//   watch         a timer (10 ms, ends by itself after 60 s, or 2 s after a landed disc has gone): the thrown puck and
//                 the landed disc are read like 'read' at first sight and once more 300 ms later.
//   watched       ends the watch and gives its record (paged).
//   state         (default) what the hand's slots hold now (material, ours or not, colour texture), every change
//                 made and restored, the exports, the loads, the errors.
//   dispose       restore, end the watch and any press, drop the probe's record.
//   page-<n>      page n of the reply right before (any other word forgets earlier pages); when that reply fitted
//                 one page: 'beyond-last-page', no error field.
// With a routine or an object missing it reports which and changes nothing.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names in script text, string literals
// included; the folder names are spelled in character codes for the same reason (as the runner spells the logs folder).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 let word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 if(word.indexOf('apply:')===0)word='apply-'+word.slice(6);
 const VERSION=3,PAGE=7000,MAX_REPLY=8191,PUCK_SLOT=32,COLOUR='Base Color + Linework',MAX_TEXTURES=12,MAX_SLOTS=8;
 const WATCH_MS=10,WATCH_CAP=60000,SETTLE_MS=300,AFTER_DISC_MS=2000,PRESTREAM_S=120;
 const PUCK='DualityEquipment',CANCEL='AbilityCancel';
 const C=a=>String.fromCharCode.apply(null,a);
 const RUNTIME=C([114,117,110,116,105,109,101]),FOLDER=C([112,117,99,107,45,116,101,120,116,117,114,101,115]);
 const ORIGINAL=C([111,114,105,103,105,110,97,108]),EXT=C([46,112,110,103]);
 const EARLY=C([111,114,105,103,105,110,97,108,45,101,97,114,108,121]);
 // The engine's console variables about how much of a texture is loaded, each with the label the reply uses. The names
 // are spelled in character codes like the folder names (in order: sg.TextureQuality, r.TextureStreaming,
 // r.Streaming. MipBias / PoolSize / LimitPoolSizeToVRAM / FullyLoadUsedTextures / UseAllMips / UsePerTextureBias /
 // Boost / DropMips / MaxEffectiveScreenSize, r.MipMapLODBias, r.MaxAnisotropy). INFERRED from UE 4.27.
 const CVARS=[
  ['texture-quality',C([115,103,46,84,101,120,116,117,114,101,81,117,97,108,105,116,121])],
  ['texture-streaming',C([114,46,84,101,120,116,117,114,101,83,116,114,101,97,109,105,110,103])],
  ['streaming-mip-bias',C([114,46,83,116,114,101,97,109,105,110,103,46,77,105,112,66,105,97,115])],
  ['streaming-pool-size',C([114,46,83,116,114,101,97,109,105,110,103,46,80,111,111,108,83,105,122,101])],
  ['streaming-limit-pool-to-vram',C([114,46,83,116,114,101,97,109,105,110,103,46,76,105,109,105,116,80,111,111,108,83,105,122,101,84,111,86,82,65,77])],
  ['streaming-fully-load-used',C([114,46,83,116,114,101,97,109,105,110,103,46,70,117,108,108,121,76,111,97,100,85,115,101,100,84,101,120,116,117,114,101,115])],
  ['streaming-use-all-mips',C([114,46,83,116,114,101,97,109,105,110,103,46,85,115,101,65,108,108,77,105,112,115])],
  ['streaming-use-per-texture-bias',C([114,46,83,116,114,101,97,109,105,110,103,46,85,115,101,80,101,114,84,101,120,116,117,114,101,66,105,97,115])],
  ['streaming-boost',C([114,46,83,116,114,101,97,109,105,110,103,46,66,111,111,115,116])],
  ['streaming-drop-mips',C([114,46,83,116,114,101,97,109,105,110,103,46,68,114,111,112,77,105,112,115])],
  ['streaming-max-effective-screen-size',C([114,46,83,116,114,101,97,109,105,110,103,46,77,97,120,69,102,102,101,99,116,105,118,101,83,99,114,101,101,110,83,105,122,101])],
  ['mip-map-lod-bias',C([114,46,77,105,112,77,97,112,76,79,68,66,105,97,115])],
  ['max-anisotropy',C([114,46,77,97,120,65,110,105,115,111,116,114,111,112,121])]];
 // The three fields of a texture that tell the engine to hold all of it (INFERRED from UE 4.27), by reply label.
 const FLAGS=[
  ['force-resident',t=>t.bForceMiplevelsToBeResident,(t,v)=>{t.bForceMiplevelsToBeResident=v;}],
  ['ignore-mip-bias',t=>t.bIgnoreStreamingMipBias,(t,v)=>{t.bIgnoreStreamingMipBias=v;}],
  ['global-force-resident',t=>t.bGlobalForceMipLevelsToBeResident,(t,v)=>{t.bGlobalForceMipLevelsToBeResident=v;}]];
 // The cached sum of a texture's size biases (INFERRED from UE 4.27: UStreamableRenderAsset::CachedCombinedLODBias,
 // which the streamer reads through GetCachedLODBias; in a cooked build it is the texture's cinematic levels plus what
 // the device profile's group limits cut). The engine holds no more of a texture than its size halved that many times,
 // whatever asks for all of it. Same shape as a FLAGS entry; set to 0 by full-size where it reads above 0.
 const BIAS=['cached-lod-bias',t=>t.CachedCombinedLODBias,(t,v)=>{t.CachedCombinedLODBias=v;}];
 // Fields that are only read (INFERRED from UE 4.27): the cached bias, whether loading is still under way, whether
 // the cinematic levels are in use, and the engine's time (seconds) until which a prestream holds the texture.
 const SEEN=[['cached-lod-bias',t=>t.CachedCombinedLODBias],['streaming-pending',t=>t.bHasStreamingUpdatePending],
  ['cinematic-in-use',t=>t.bUseCinematicMipLevels],['held-until',t=>t.ForceMipLevelsToBeResidentTimestamp]];
 const BODIES=[C([97,108,112,104,97]),C([98,101,116,97]),C([111,109,101,103,97])];
 // ETextureRenderTargetFormat and EBlendMode as UE 4.27 numbers them (INFERRED from the engine's public headers, not
 // READ in any file here): used only when the script exposes no enum object of that name.
 const RTF_RGBA8=2,RTF_RGBA8_SRGB=3,BLEND_OPAQUE=0;
 const out={probe:'three-body-puck-textures',version:VERSION,word:word};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const text=(o,n)=>o===undefined?undefined:(o===null?null:String(o).slice(0,n||90));
 const pathOf=o=>{
  if(o===null||o===undefined)return null;
  try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,200);}catch(e){}
  return String(o).slice(0,200);
 };
 const nameOf=o=>{const p=pathOf(o);return p===null?null:String(p).split('.').pop().split(':').pop();};
 const classOf=o=>{const t=read(()=>String(o),'');const h=/<<([A-Za-z0-9_]+)>>/.exec(t);return h?h[1]:'ERROR: class not in the object text';};
 const list=v=>Array.from(v||[]);
 const kind=f=>{try{return typeof f();}catch(e){return bad(e);}};
 const arity=f=>{try{const x=f();return typeof x==='function'?x.length:null;}catch(e){return null;}};
 const describeReturn=v=>v===undefined?'undefined':(v===null?null:(typeof v==='object'?'object '+String(v).slice(0,80):v));
 const clean=(v,d)=>{
  if(v===null||typeof v!=='object')return v;
  let engine=false;
  try{engine=typeof v.toJSON==='function';}catch(e){engine=true;}
  if(engine||d>14)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,80);
  if(Array.isArray(v))return v.map(x=>clean(x,d+1));
  const o={};
  for(const k of Object.keys(v))o[k]=clean(v[k],d+1);
  return o;
 };

 let rec=null;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  const ps=pc.PlayerState;
  rec=global.puckTextures;
  if(rec&&(rec.world!==GWorld||rec.pc!==pc)){
   // Another world: what an earlier record changed went with that world; nothing of it is touched.
   out['earlier-record']={ended:'another world or controller',applied:rec.applied.length,exports:rec.exports.length};
   // The textures and the console variables outlive a world: what full-size set is put back even so.
   if(rec.full&&rec.full.on)out['earlier-record']['full-size-undone']=undoFull(rec);
   halt(rec,'another-world');releaseAll(rec);
   rec=null;
  }
  if(!rec&&word!=='dispose')rec=global.puckTextures={world:GWorld,pc,ps,began:Date.now(),textures:new Map(),applied:[],history:[],
   exports:[],written:new Set(),loads:[],errors:[],pages:null,watch:null,held:new Map(),timer:null,presses:[],full:null};
  // page-<n> belongs to the reply right before it: any other word forgets the pages of an earlier reply.
  if(rec&&!/^page-\d+$/.test(word))rec.pages=null;
  out.bodies=read(()=>list(ps.AvatarStates).length);
  const logsDir=String(global.scriptStageLogs||'').replace(/\\/g,'/');
  const root=logsDir.lastIndexOf('/')>0?logsDir.slice(0,logsDir.lastIndexOf('/')):'';
  const folderOf=sub=>root?[root,RUNTIME,FOLDER,sub].join('/'):'';
  const shortOf=(sub,file)=>[RUNTIME,FOLDER,sub,file].join('/');

  if(word==='routines')routines();
  else if(word==='take-out'||word==='put-away')press(word);
  else if(word==='read'){const r=readAll();Object.assign(out,r);}
  else if(word==='export'||word==='export-again')exportAll(word==='export-again',ORIGINAL,true);
  else if(word==='export-early')exportAll(true,EARLY,false);
  else if(word==='full-size')fullSize();
  else if(word==='full-size-off')fullOff();
  else if(word.indexOf('apply-')===0)apply(word.slice(6));
  else if(word==='restore'){out.restored=restore();out.hand=handNow();}
  else if(word==='watch')startWatch();
  else if(word==='watched'){
   const w=rec.watch;
   if(!w)out.error='ERROR: no watch (the word watch comes first)';
   else{halt(rec,'word');Object.assign(out,watchRecord(w));}
  }
  else if(word==='state')state();
  else if(word==='dispose'){
   if(!rec)out.present=false;
   else{out.present=true;out.restored=restore();if(rec.full&&rec.full.on)out['full-size-undone']=undoFull(rec);
    halt(rec,'dispose');releaseAll(rec);out.final=summary();delete global.puckTextures;rec=null;}
  }
  else if(/^page-\d+$/.test(word)){
   const n=Number(word.slice(5)),p=rec.pages;
   // The reply before fitted one page (or was not a paged word): not an error, there is no page n.
   if(!p){out.of=null;out.page=n;out.pages=1;out['beyond-last-page']=true;out.note='the reply before was not paged';}
   else{out.of=p.of;out.page=n;out.pages=p.chunks.length;if(n>=2&&n<=p.chunks.length)out.materials=p.chunks[n-1];else out['beyond-last-page']=true;}
  }
  else out.error='ERROR: unknown word';

  // ---------------------------------------------------------------- words
  function routines(){
   const R=read(()=>UKismetRenderingLibrary),M=read(()=>UKismetMaterialLibrary);
   const names=['ImportFileAsTexture2D','CreateRenderTarget2D','BeginDrawCanvasToRenderTarget','EndDrawCanvasToRenderTarget','ExportRenderTarget'];
   const labels=['import-file-as-texture','create-render-target','begin-draw-canvas','end-draw-canvas','export-render-target'];
   const rows={};
   names.forEach((n,i)=>{rows[labels[i]]={kind:kind(()=>R[n]),arity:arity(()=>R[n])};});
   rows['create-dynamic-instance']={kind:kind(()=>M.CreateDynamicMaterialInstance),arity:arity(()=>M.CreateDynamicMaterialInstance)};
   rows['canvas-draw-texture']={kind:kind(()=>UCanvas.prototype.K2_DrawTexture),arity:arity(()=>UCanvas.prototype.K2_DrawTexture)};
   rows['set-texture-parameter']={kind:kind(()=>UMaterialInstanceDynamic.prototype.SetTextureParameterValue),arity:arity(()=>UMaterialInstanceDynamic.prototype.SetTextureParameterValue)};
   rows['vector-2d-make']={kind:kind(()=>FVector2D.makeVector)};
   rows['linear-colour']={kind:kind(()=>FLinearColor)};
   out.routines=rows;
   out.enums={'render-target-format':enumKeys(()=>ETextureRenderTargetFormat),'blend-mode':enumKeys(()=>EBlendMode)};
   out['folder-known']=!!root;
   out['input-kind']=kind(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
  }
  function enumKeys(f){
   const e=read(f);
   if(e===null||e===undefined)return 'absent';
   if(typeof e!=='object'&&typeof e!=='function')return 'ERROR: not an object: '+typeof e;
   const keys=read(()=>Object.keys(e),[]);
   return {kind:typeof e,keys:keys.slice(0,16).map(k=>String(k).slice(0,40)),'key-count':keys.length};
  }

  function press(which){
   const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
   if(typeof input!=='function'){out.missing=['engine test input (UMTInputBlueprintFunctionLibrary, as key-walk 97)'];out.pressed=false;return;}
   const keys=['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton'];
   const down=keys.filter(n=>read(()=>{const k=new FKey();k.KeyName=n;return pc.IsInputKeyDown(k);},false)===true);
   const before=handNow();
   out.before={'puck-in-hand':before['puck-in-hand'],'throw-state':before['throw-state']};
   if(down.length){out.pressed=false;out.why='a key is down: '+down.join(' ');return;}
   if(rec.held.size){out.pressed=false;out.why='a press of an earlier word is still held';return;}
   const action=which==='take-out'?PUCK:CANCEL,hold=which==='take-out'?150:60;
   if(which==='take-out'&&before['puck-in-hand']===true){out.pressed=false;out.why='the puck is in hand already';return;}
   if(which==='put-away'&&before['puck-in-hand']!==true){out.pressed=false;out.why='the puck is not in hand';return;}
   input(pc,action,0);
   rec.held.set(action,Date.now()+hold);
   rec.presses.push([Date.now()-rec.began,which,hold]);
   if(rec.timer===null)rec.timer=setInterval(()=>{try{tickPresses(rec);}catch(e){note(rec,'press timer',e);}},10);
   out.pressed=true;out['hold-ms']=hold;
  }

  function readAll(){
   const m={},textures=[];
   const r={subjects:{hand:handSubject(m),flight:null,disc:null},materials:m};
   const actor=read(()=>ps.GetActiveRedeployActor());
   const disc=actor?read(()=>LibDuality.GetRedeployDisc(ps)):null;
   if(actor&&!disc)r.subjects.flight=subject(actor,m,'flight');
   if(disc)r.subjects.disc=subject(disc,m,'disc');
   for(const t of rec.textures.values())textures.push(textureRow(t));
   r.textures=textures;
   return r;
  }

  function exportAll(again,sub,mark){
   const R=read(()=>UKismetRenderingLibrary);
   const need={'create-render-target':()=>R.CreateRenderTarget2D,'begin-draw-canvas':()=>R.BeginDrawCanvasToRenderTarget,
    'end-draw-canvas':()=>R.EndDrawCanvasToRenderTarget,'export-render-target':()=>R.ExportRenderTarget,
    'vector-2d-make':()=>FVector2D.makeVector,'linear-colour':()=>FLinearColor};
   const missing=Object.keys(need).filter(k=>kind(need[k])!=='function');
   if(!root)missing.push('the logs folder (global.scriptStageLogs), from which the pictures folder is found');
   if(!rec.textures.size)missing.push('textures: none known yet (the word read comes first)');
   if(missing.length){out.missing=missing;out.written=0;return;}
   const formats=enumValues();
   out['format-source']=formats.source;
   const folder=folderOf(sub);
   const rows=[];
   let n=0;
   for(const t of rec.textures.values()){
    if(n++>=MAX_TEXTURES){rows.push({texture:'ERROR: more textures than '+MAX_TEXTURES+': not written (bound)'});break;}
    if(!again&&rec.written.has(t.name)){rows.push({texture:t.name,skipped:'written in this world already'});continue;}
    rows.push(exportOne(R,t,folder,formats,mark));
   }
   out.files=rows;
   out.written=rows.filter(x=>x.steps&&x.steps.export===true).length;
   out.folder=[RUNTIME,FOLDER,sub].join('/');
   if(rec.full)out['full-size-on']=rec.full.on;
  }
  // MEASURED in threebody7 (reply 9): a member of the script's enum object handed to CreateRenderTarget2D as the
  // Format was refused ("Unable to assign value to property Format: Not a number"), and nothing was written. READ:
  // the game's own script and the project's steps hand enums to native calls as plain numbers (bundle 4358
  // SetCollisionEnabled(0), 2066 SetVisibility(2); mod/restore-local-offline-ui.js 12 SetVisibility(1)). So a NUMBER
  // is handed over: the member itself when it is a whole number; else the index under which the enum object itself
  // lists that name (its keys in threebody7 reply 4: "0".."11", then the names); else the 4.27 number.
  function enumNumber(e,name,fallback){
   const v=read(()=>e[name]);
   const member=v===null?'not there':typeof v;
   if(typeof v==='number'&&Number.isInteger(v))return {n:v,source:'script enum member',member};
   const keys=read(()=>Object.keys(e),[])||[];
   for(const k of keys){
    if(!/^[0-9]+$/.test(k))continue;
    const x=read(()=>e[k]);
    if(x===name||(v!==null&&x===v))return {n:Number(k),source:'script enum index of the name',member};
   }
   return {n:fallback,source:'4.27 number (INFERRED)',member};
  }
  function enumValues(){
   const f=read(()=>ETextureRenderTargetFormat),b=read(()=>EBlendMode);
   const lin=enumNumber(f,'RTF_RGBA8',RTF_RGBA8),srgb=enumNumber(f,'RTF_RGBA8_SRGB',RTF_RGBA8_SRGB),op=enumNumber(b,'BLEND_Opaque',BLEND_OPAQUE);
   return {linear:lin.n,srgb:srgb.n,opaque:op.n,
    source:{format:lin.source===srgb.source?lin.source:lin.source+' / '+srgb.source,blend:op.source,
     numbers:{'rgba8':lin.n,'rgba8-srgb':srgb.n,'blend-opaque':op.n},members:{'rgba8':lin.member,'rgba8-srgb':srgb.member,'blend-opaque':op.member}}};
  }
  function exportOne(R,t,folder,formats,mark){
   const row={texture:t.name,parameters:Array.from(t.params).slice(0,4),steps:{}};
   if(!/^[A-Za-z0-9_]+$/.test(t.name)){row.skipped='ERROR: a name that is not a plain file name';return row;}
   if(!valid(t.tex)){row.skipped='ERROR: the texture object is no longer valid';return row;}
   const w=read(()=>t.tex.Blueprint_GetSizeX()),h=read(()=>t.tex.Blueprint_GetSizeY());
   row.width=w;row.height=h;
   row.seen=seenNow(t.tex);
   if(!(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=8192&&h<=8192)){row.skipped='ERROR: size not readable as two whole numbers up to 8192';return row;}
   let srgb=read(()=>t.tex.SRGB);
   row['srgb-source']=typeof srgb==='boolean'?'texture':'parameter name (INFERRED: the colour parameter is sRGB, the masks are not)';
   if(typeof srgb!=='boolean')srgb=t.params.has(COLOUR);
   row.srgb=srgb;
   const fmt=srgb?formats.srgb:formats.linear;
   row.format=srgb?'rgba8-srgb':'rgba8';
   row.file=t.name+EXT;
   let rt=null,ctx=null,opened=false;
   try{
    const clear=new FLinearColor();clear.R=0;clear.G=0;clear.B=0;clear.A=0;
    rt=R.CreateRenderTarget2D(GWorld,w,h,fmt,clear,false);
    row.steps.create=valid(rt)?true:'ERROR: no render target returned: '+text(rt,60);
    if(row.steps.create!==true)return row;
    const begun=R.BeginDrawCanvasToRenderTarget(GWorld,rt);
    let canvas=read(()=>begun.Canvas);ctx=read(()=>begun.Context);
    opened=true;
    // The reply's own shape decides, not a name assumed for it: where no Canvas / Context field is there, the canvas
    // is the reply's field that carries the draw routine, the context the field that carries a RenderTarget.
    const bkeys=read(()=>Object.keys(begun),[])||[];
    row['begin-keys']=bkeys.slice(0,8).map(k=>String(k).slice(0,24));
    if(!valid(canvas))for(const k of bkeys){const x=read(()=>begun[k]);
     if(x&&typeof x==='object'&&typeof read(()=>x.K2_DrawTexture)==='function'&&valid(x)){canvas=x;row['canvas-from']=String(k).slice(0,24);break;}}
    if(ctx===null)for(const k of bkeys){const x=read(()=>begun[k]);
     if(x&&typeof x==='object'&&read(()=>'RenderTarget' in x,false)===true){ctx=x;row['context-from']=String(k).slice(0,24);break;}}
    row.steps.begin=valid(canvas)?true:'ERROR: no canvas in the reply (keys: '+read(()=>Object.keys(begun).join(' '),'?')+')';
    if(row.steps.begin===true){
     const V=(x,y)=>FVector2D.makeVector(x,y);
     const white=new FLinearColor();white.R=1;white.G=1;white.B=1;white.A=1;
     const drawn=canvas.K2_DrawTexture(t.tex,V(0,0),V(w,h),V(0,0),V(1,1),white,formats.opaque,0,V(0.5,0.5));
     row.steps.draw=true;row['draw-return']=describeReturn(drawn);
    }
   }catch(e){row.steps[row.steps.create===undefined?'create':(row.steps.begin===undefined?'begin':'draw')]=bad(e);}
   finally{
    if(opened){
     try{const ended=R.EndDrawCanvasToRenderTarget(GWorld,ctx);row.steps.end=true;row['end-return']=describeReturn(ended);
      if(ctx===null)row.steps.end='ERROR: ended without a context from the begin reply';}
     catch(e){row.steps.end=bad(e);}
    }
   }
   if(row.steps.begin!==true||row.steps.draw!==true||row.steps.end!==true)return row;
   try{
    const ret=R.ExportRenderTarget(GWorld,rt,folder,row.file);
    row.steps.export=true;row['export-return']=describeReturn(ret);
    const entry={texture:t.name,file:row.file,at:Date.now()-rec.began,'export-return':row['export-return']};
    if(mark)rec.written.add(t.name);else entry.early=true;
    rec.exports.push(entry);
   }catch(e){row.steps.export=bad(e);}
   return row;
  }

  function apply(what){
   const swap=what==='swap',same=what==='same',body=BODIES.indexOf(what);
   if(!swap&&!same&&body<0){out.error='ERROR: unknown word (apply-swap, apply-same, apply-alpha, apply-beta, apply-omega)';return;}
   const R=read(()=>UKismetRenderingLibrary),M=read(()=>UKismetMaterialLibrary);
   const missing=[];
   if(kind(()=>R.ImportFileAsTexture2D)!=='function')missing.push('import-file-as-texture');
   if(kind(()=>M.CreateDynamicMaterialInstance)!=='function')missing.push('create-dynamic-instance');
   if(!root)missing.push('the logs folder (global.scriptStageLogs), from which the pictures folder is found');
   const hand=handItem();
   if(!hand.item||!hand.inHand)missing.push('the puck in hand of the body in control');
   const slots=hand.item&&hand.inHand?colourSlots(hand.item):[];
   if(hand.item&&hand.inHand&&!slots.length)missing.push('a slot with the parameter '+COLOUR);
   if(slots.some(s=>typeof read(()=>s.comp.SetMaterial)!=='function'))missing.push('SetMaterial on the mesh component');
   if(swap&&slots.length&&(slots.length!==2||slots[0].texName===slots[1].texName))missing.push('two slots with two different colour textures (found '+slots.length+')');
   if(missing.length){out.missing=missing;out.changed=0;out.hand=handNow();return;}
   const sub=(swap||same)?ORIGINAL:BODIES[body];
   const loaded=new Map();
   const rows=[];
   slots.forEach((s,k)=>{
    const want=swap?slots[1-k].texName:s.texName;
    const file=want+EXT;
    const row={component:text(s.comp,60),slot:s.slot,'material-before':pathOf(s.material),'colour-texture-before':s.texName,
     'picture':shortOf(sub,file)};
    if(!/^[A-Za-z0-9_]+$/.test(want)){row.left='ERROR: a texture name that is not a plain file name';rows.push(row);return;}
    let tex=loaded.get(file);
    if(tex===undefined){
     try{tex=R.ImportFileAsTexture2D(GWorld,folderOf(sub)+'/'+file);}catch(e){tex=null;row['load-error']=bad(e);}
     loaded.set(file,tex);
     rec.loads.push({at:Date.now()-rec.began,picture:shortOf(sub,file),loaded:valid(tex),width:read(()=>tex.Blueprint_GetSizeX()),height:read(()=>tex.Blueprint_GetSizeY())});
    }
    if(!valid(tex)){row.left='not loaded (missing or unreadable): the slot is left as it is';rows.push(row);return;}
    row.loaded={name:nameOf(tex),width:read(()=>tex.Blueprint_GetSizeX()),height:read(()=>tex.Blueprint_GetSizeY())};
    let r=s.ours;
    try{
     if(!r){
      const mid=M.CreateDynamicMaterialInstance(GWorld,s.material);
      if(!valid(mid)||typeof read(()=>mid.SetTextureParameterValue)!=='function'){row.left='ERROR: no dynamic instance returned';rows.push(row);return;}
      r={comp:s.comp,slot:s.slot,original:s.material,'original-path':pathOf(s.material),'original-texture':s.texName,ours:mid,made:Date.now()-rec.began,sets:0};
      mid.SetTextureParameterValue(COLOUR,tex);
      s.comp.SetMaterial(s.slot,mid);
      rec.applied.push(r);
      row['instance-made']=true;
     }else{r.ours.SetTextureParameterValue(COLOUR,tex);row['instance-made']=false;}
     r.sets++;r.shown=row.picture;
     row.set=true;
    }catch(e){row.set=bad(e);rows.push(row);return;}
    row['slot-holds-ours']=read(()=>s.comp.GetMaterial(s.slot)===r.ours,false);
    const eff=effective(r.ours,COLOUR);
    row['parameter-reads-the-loaded-picture']=!!eff&&eff.tex===tex;
    row['parameter-texture-now']=eff?nameOf(eff.tex):null;
    rows.push(row);
   });
   out.what=swap?'swap':(same?'same':BODIES[body]);
   out.slots=rows;
   out.changed=rows.filter(x=>x.set===true).length;
   out.hand=handNow();
  }

  // ---- full size: the engine holds a texture only as far as it thinks the screen needs (MEASURED threebody7b: the
  // exported files were 8 times enlargements of 256 x 256 copies). Three ordinary means to have all of it held.
  // The reply carries the float reading rounded to 4 places; 'exact' (when given) keeps the unrounded reading by label,
  // so that a variable is put back to what it read, not to its rounded reading.
  function cvarRead(name,exact,label){
   const i=read(()=>LibSystem.GetConsoleVariableIntValue(name)),f=read(()=>LibSystem.GetConsoleVariableFloatValue(name));
   if(exact)exact[label]=typeof f==='number'?f:(typeof i==='number'?i:null);
   return [typeof i==='number'?i:null,typeof f==='number'?r4(f):null];
  }
  function cvarsNow(exact){const o={};for(const c of CVARS)o[c[0]]=cvarRead(c[1],exact,c[0]);return o;}
  function flagsNow(tex){const o={};for(const f of FLAGS){const v=read(()=>f[1](tex));o[f[0]]=typeof v==='boolean'?v:(v===null?'not there':typeof v);}return o;}
  function seenNow(tex){const o={};for(const s of SEEN){const v=read(()=>s[1](tex));
   o[s[0]]=typeof v==='boolean'?v:(typeof v==='number'?r4(v):(v===null?'not there':typeof v));}return o;}
  function prim(f){const v=read(f);return v===null?null:(typeof v==='object'?String(v).slice(0,40):v);}
  function fullSize(){
   const missing=[];
   if(!rec.textures.size)missing.push('textures: none known yet (the word read comes first)');
   if(missing.length){out.missing=missing;out['full-size']={on:!!(rec.full&&rec.full.on)};return;}
   if(rec.full&&rec.full.on){out['full-size']={on:true,already:true,'set-at-ms':rec.full.at,now:fullNow(rec.full)};return;}
   const f=rec.full={on:true,at:Date.now()-rec.began,cvars:[],textures:[],comps:[]};
   const reply={on:true,'prestream-seconds':PRESTREAM_S,kinds:{'read-int':kind(()=>LibSystem.GetConsoleVariableIntValue),
    'read-float':kind(()=>LibSystem.GetConsoleVariableFloatValue),'command':kind(()=>UKismetSystemLibrary.ExecuteConsoleCommand)}};
   const exact={},before=cvarsNow(exact);
   reply['variables-before']=before;
   // (b) first half: what the fields read before anything is called
   const tex=[];
   let n=0;
   for(const t of rec.textures.values()){
    if(n++>=MAX_TEXTURES)break;
    if(!valid(t.tex))continue;
    tex.push({t,before:flagsNow(t.tex),seen:seenNow(t.tex)});
   }
   // The cinematic levels of a texture are held only for the texture groups a prestream names (INFERRED from UE 4.27):
   // every group is named (-1, all bits) unless every texture's count of such levels reads 0.
   const groups=tex.some(x=>read(()=>x.t.tex.NumCinematicMipLevels)!==0)?-1:0;
   reply['cinematic-groups']=groups;
   // (a) the puck item's mesh components
   const hand=handItem();
   reply.components=[];
   for(const c of (hand.item?meshComps(hand.item):[]).slice(0,4)){
    const row={component:text(c,60),'flag-kind':kind(()=>c.SetTextureForceResidentFlag),'prestream-kind':kind(()=>c.PrestreamTextures)};
    if(row['flag-kind']==='function'){try{c.SetTextureForceResidentFlag(true);row.flag=true;}catch(e){row.flag=bad(e);}}
    if(row['prestream-kind']==='function'){try{c.PrestreamTextures(PRESTREAM_S,false,groups);row.prestream=true;}catch(e){row.prestream=bad(e);}}
    f.comps.push({comp:c,flag:row.flag===true});
    reply.components.push(row);
   }
   if(!hand.item)reply['components-note']='no puck item on the body in control: (a) not done';
   // (b) second half: the fields themselves
   reply.textures=[];
   let held=0;
   for(const x of tex){
    const kept={tex:x.t.tex,name:x.t.name,wrote:[]};
    const row={texture:x.t.name,before:x.before,facts:{'lod-bias':prim(()=>x.t.tex.LODBias),'lod-group':prim(()=>x.t.tex.LODGroup),
     'never-stream':prim(()=>x.t.tex.NeverStream),'cinematic-mips':prim(()=>x.t.tex.NumCinematicMipLevels),
     'first-resource-mip':prim(()=>x.t.tex.FirstResourceMemMip),'mip-load-options':prim(()=>x.t.tex.MipLoadOptions),
     'compression':prim(()=>x.t.tex.CompressionSettings)}};
    for(const fl of FLAGS){
     if(typeof x.before[fl[0]]!=='boolean')continue;
     try{fl[2](x.t.tex,true);kept.wrote.push([fl[0],x.before[fl[0]]]);}catch(e){row['write-error-'+fl[0]]=bad(e);}
    }
    // (d) the cached size bias: to 0 only where it read as a number above 0; what it read is kept and put back
    const lb=read(()=>BIAS[1](x.t.tex));
    if(typeof lb==='number'&&lb>0){
     try{BIAS[2](x.t.tex,0);kept.wrote.push([BIAS[0],lb]);}catch(e){row['write-error-'+BIAS[0]]=bad(e);}
    }
    row.after=flagsNow(x.t.tex);
    row.seen={before:x.seen,after:seenNow(x.t.tex)};
    if(row.after['force-resident']===true||row.after['global-force-resident']===true)held++;
    f.textures.push(kept);
    reply.textures.push(row);
   }
   reply['textures-told-to-stay']=held;
   // (c) the console variables
   const asks=[['streaming-use-all-mips','1']];
   const bias=before['streaming-mip-bias'],lod=before['mip-map-lod-bias'];
   if(bias&&bias[1]!==null&&bias[1]!==0)asks.push(['streaming-mip-bias','0']);
   if(lod&&lod[1]!==null&&lod[1]!==0)asks.push(['mip-map-lod-bias','0']);
   const viaComponent=f.comps.some(c=>c.flag);
   reply['fully-load-used-asked']=!held&&!viaComponent;
   if(!held&&!viaComponent)asks.push(['streaming-fully-load-used','1']);
   reply.asked=[];
   for(const a of asks){
    const name=CVARS.find(c=>c[0]===a[0])[1],was=before[a[0]];
    const row={variable:a[0],value:a[1],before:was};
    // A variable that cannot be read cannot be put back: it is left alone.
    if(was[0]===null&&was[1]===null){row.set=false;row.why='not readable: left alone';reply.asked.push(row);continue;}
    const back=String(typeof exact[a[0]]==='number'?exact[a[0]]:(was[1]!==null?was[1]:was[0]));
    if(Number(back)===Number(a[1])){row.set=false;row.why='already that value';reply.asked.push(row);continue;}
    const done=cvarSet(name,a[1]);
    row.set=done;
    if(done===true)f.cvars.push({label:a[0],name,back,asked:a[1]});
    row.after=cvarRead(name);
    reply.asked.push(row);
   }
   out['full-size']=reply;
  }
  function cvarSet(name,value){
   try{UKismetSystemLibrary.ExecuteConsoleCommand(GWorld,name+' '+value,LibGameplay.GetPlayerController(GWorld,0));return true;}
   catch(e){return bad(e);}
  }
  function fullNow(f){
   return {variables:f.cvars.map(c=>[c.label,c.asked,cvarRead(c.name)]),
    textures:f.textures.map(x=>valid(x.tex)?[x.name,flagsNow(x.tex),seenNow(x.tex)]:[x.name,'gone']),components:f.comps.length};
  }
  function fullOff(){
   if(!rec.full||!rec.full.on){out['full-size']={on:false,note:'nothing to put back'};return;}
   const held=fullNow(rec.full);
   out['full-size']={on:false,'held-until-now':held,undone:undoFull(rec),'variables-after':cvarsNow()};
  }
  // Everything full-size set, put back: the variables first, then the component flag, then each field to what it read
  // before (the component call writes the first field itself, so the fields come last).
  function undoFull(r){
   const f=r.full,o={variables:[],components:[],textures:[]};
   if(!f)return o;
   for(const c of f.cvars){const done=cvarSet(c.name,c.back);const now=cvarRead(c.name);
    const v=now[1]!==null?now[1]:now[0];
    o.variables.push({variable:c.label,'back-to':c.back,done,now,'as-before':v!==null&&r4(Number(v))===r4(Number(c.back))});}
   for(const c of f.comps){
    if(!c.flag)continue;
    if(!valid(c.comp)){o.components.push({component:'gone'});continue;}
    try{c.comp.SetTextureForceResidentFlag(false);o.components.push({component:text(c.comp,60),off:true});}
    catch(e){o.components.push({component:text(c.comp,60),off:bad(e)});}
   }
   for(const x of f.textures){
    if(!valid(x.tex)){o.textures.push({texture:x.name,back:'gone'});continue;}
    const row={texture:x.name,back:{}};
    for(const w of x.wrote){
     const fl=FLAGS.concat([BIAS]).find(q=>q[0]===w[0]);
     try{fl[2](x.tex,w[1]);row.back[w[0]]=read(()=>fl[1](x.tex))===w[1]?true:'ERROR: reads '+String(read(()=>fl[1](x.tex)));}
     catch(e){row.back[w[0]]=bad(e);}
    }
    row.now=flagsNow(x.tex);
    row['seen-now']=seenNow(x.tex);
    o.textures.push(row);
   }
   f.on=false;f.comps=[];f.textures=[];f.cvars=[];
   o['all-back']=o.variables.every(v=>v.done===true&&v['as-before']===true)&&o.components.every(c=>c.off===true)
    &&o.textures.every(x=>typeof x.back==='object'&&Object.keys(x.back).every(k=>x.back[k]===true));
   return o;
  }

  function restore(){
   if(!rec)return [];
   const rows=[];
   for(const r of rec.applied){
    const row={component:text(r.comp,60),slot:r.slot,'original-material':r['original-path']};
    if(!valid(r.comp)){row.restored='gone';}
    else{
     const cur=read(()=>r.comp.GetMaterial(r.slot));
     if(cur!==r.ours){row.restored='left: the slot holds another material now ('+text(pathOf(cur),120)+')';}
     else{
      try{r.comp.SetMaterial(r.slot,r.original);
       const back=read(()=>r.comp.GetMaterial(r.slot));
       row.restored=back===r.original?true:'ERROR: read back '+text(pathOf(back),120);
       const eff=effective(back,COLOUR);
       row['colour-texture-now']=eff?nameOf(eff.tex):null;
       row['colour-texture-as-before']=!!eff&&nameOf(eff.tex)===r['original-texture'];
      }catch(e){row.restored=bad(e);}
     }
    }
    rec.history.push({slot:r.slot,'original-material':r['original-path'],shown:r.shown||null,sets:r.sets,restored:row.restored});
    rows.push(row);
   }
   rec.applied=[];
   return rows;
  }

  function startWatch(){
   if(rec.watch)halt(rec,'replaced');
   const w=rec.watch={began:Date.now(),ended:0,active:true,why:'',ticks:0,errors:[],timer:null,materials:{},
    flight:null,disc:null,'disc-gone-ms':null};
   w.timer=setInterval(()=>{try{watchTick(w);}catch(e){if(w.errors.length<8)w.errors.push(String(e).slice(0,150));}},WATCH_MS);
   out.started=true;out.watch={running:true};
  }
  function watchTick(w){
   const age=Date.now()-w.began;
   w.ticks++;
   if(age>WATCH_CAP){stopWatch(w,'time-cap');return;}
   if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc){stopWatch(w,'controller-changed');return;}
   const actor=read(()=>ps.GetActiveRedeployActor());
   const disc=actor?read(()=>LibDuality.GetRedeployDisc(ps)):null;
   const look=(slot,obj)=>{
    if(!w[slot]){w[slot]={'first-ms':age,actor:text(obj),object:obj,first:subject(obj,w.materials,slot),settled:null};return;}
    const s=w[slot];
    if(s.settled===null&&s.object===obj&&age-s['first-ms']>=SETTLE_MS&&valid(obj)){s.settled=subject(obj,w.materials,slot);s['settled-ms']=age;}
   };
   if(actor&&!disc&&valid(actor))look('flight',actor);
   if(disc&&valid(disc)){look('disc',disc);w['disc-gone-ms']=null;}
   else if(w.disc){
    if(w['disc-gone-ms']===null)w['disc-gone-ms']=age;
    if(age-w['disc-gone-ms']>=AFTER_DISC_MS)stopWatch(w,'disc-gone');
   }
  }
  function watchRecord(w){
   const part=s=>s?{'first-ms':s['first-ms'],actor:s.actor,first:s.first,settled:s.settled,'settled-ms':s['settled-ms']===undefined?null:s['settled-ms']}:null;
   const t=[];for(const x of rec.textures.values())t.push(textureRow(x));
   return {watch:{why:w.why,'ms-running':(w.active?Date.now():w.ended)-w.began,ticks:w.ticks,errors:w.errors},
    subjects:{flight:part(w.flight),disc:part(w.disc)},textures:t,materials:w.materials};
  }

  function state(){
   out.hand=handNow();
   out.summary=summary();
  }
  function summary(){
   return {applied:rec.applied.map(r=>({slot:r.slot,'original-material':r['original-path'],shown:r.shown||null,sets:r.sets,
     'slot-holds-ours':read(()=>r.comp.GetMaterial(r.slot)===r.ours,false)})),
    history:rec.history.slice(-12),exports:rec.exports.slice(-16),loads:rec.loads.slice(-16),presses:rec.presses.slice(-8),
    'textures-known':Array.from(rec.textures.keys()).slice(0,16),watch:rec.watch?{active:rec.watch.active,why:rec.watch.why}:null,
    'full-size-on':!!(rec.full&&rec.full.on),
    errors:rec.errors.slice(-8)};
  }

  // ---------------------------------------------------------------- reading
  function handItem(){
   const pawn=read(()=>pc.K2_GetPawn());
   const held=pawn?read(()=>pawn.GetPrimaryEquippedItem()):null;
   const inHand=!!held&&read(()=>held.GetSlot())===PUCK_SLOT;
   let item=inHand?held:null;
   if(!item&&pawn)item=read(()=>list(pawn.AvatarState.GetAllInventoryItems().OutItems).find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null);
   return {pawn,item,inHand};
  }
  function throwState(item){
   const ability=item?read(()=>item.GetPrimaryAbilityInstance()):null;
   const m=ability?read(()=>ability.ThrowSM):null;
   return m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null;
  }
  function handNow(){
   const h=handItem();
   const row={'puck-in-hand':h.inHand,item:text(h.item,70),'throw-state':throwState(h.item)};
   if(!h.item)return row;
   row.slots=[];
   for(const c of meshComps(h.item)){
    const n=Math.min(read(()=>c.GetNumMaterials(),0)||0,MAX_SLOTS);
    for(let i=0;i<n;i++){
     const mat=read(()=>c.GetMaterial(i));
     const ours=!!rec&&rec.applied.some(r=>r.ours===mat);
     const eff=effective(mat,COLOUR);
     row.slots.push({component:text(c,60),slot:i,material:pathOf(mat),ours,'colour-texture':eff?nameOf(eff.tex):null,'colour-set-on':eff?eff.on:null});
    }
   }
   return row;
  }
  function meshComps(owner){return read(()=>list(owner.K2_GetComponentsByClass(UMeshComponent)),[]);}
  function colourSlots(item){
   const rows=[];
   for(const c of meshComps(item)){
    const n=Math.min(read(()=>c.GetNumMaterials(),0)||0,MAX_SLOTS);
    for(let i=0;i<n;i++){
     const mat=read(()=>c.GetMaterial(i));
     if(!mat)continue;
     const r=rec.applied.find(x=>x.comp===c&&x.slot===i&&x.ours===mat)||null;
     const base=r?r.original:mat;
     const eff=effective(base,COLOUR);
     if(!eff||!eff.tex)continue;
     rows.push({comp:c,slot:i,material:base,ours:r,texName:nameOf(eff.tex)});
    }
   }
   return rows;
  }
  // The texture a material shows under a parameter: its own entry, else its parent's, up the chain.
  function effective(mat,name){
   let x=mat;
   for(let d=0;x&&d<10;d++){
    const p=read(()=>list(x.TextureParameterValues).find(v=>String(v.ParameterInfo.Name)===name));
    if(p)return {tex:read(()=>p.ParameterValue),on:pathOf(x)};
    const parent=read(()=>x.Parent);
    if(!parent||parent===x)break;
    x=parent;
   }
   return null;
  }
  function handSubject(m){
   const h=handItem();
   if(!h.item)return {error:'ERROR: no puck item (slot 32) on the body in control'};
   const s=subject(h.item,m,h.inHand?'hand':'pocket');
   s['in-hand']=h.inHand;s['throw-state']=throwState(h.item);
   return s;
  }
  function subject(owner,m,label){
   const s={kind:label,actor:text(owner),meshes:[]};
   const comps=meshComps(owner);
   for(const c of comps.slice(0,4)){
    const asset=meshAsset(c);
    const row={component:text(c,70),'mesh-kind':asset.kind,'mesh-asset':asset.path,visible:q(()=>c.IsVisible()),'slot-count':q(()=>c.GetNumMaterials()),slots:[]};
    const n=typeof row['slot-count']==='number'?Math.min(row['slot-count'],MAX_SLOTS):0;
    for(let i=0;i<n;i++)row.slots.push(q(()=>material(m,c.GetMaterial(i),0)));
    row['slot-names']=q(()=>list(c.GetMaterialSlotNames()).slice(0,MAX_SLOTS).map(x=>String(x).slice(0,60)));
    s.meshes.push(row);
   }
   if(comps.length>4)s.meshes.push({component:'ERROR: '+(comps.length-4)+' more mesh components not listed (bound)'});
   return s;
  }
  function meshAsset(c){
   let o;
   try{o=c.SkeletalMesh;}catch(e){o=undefined;}
   if(o!==undefined)return {kind:'skeletal',path:pathOf(o)};
   try{o=c.StaticMesh;}catch(e){o=undefined;}
   if(o!==undefined)return {kind:'static',path:pathOf(o)};
   return {kind:'unknown',path:'ERROR: neither mesh field can be read on this component'};
  }
  // A material is described once per reply, under its path; a slot holds the path.
  function material(m,mat,depth){
   if(mat===null||mat===undefined)return null;
   const key=pathOf(mat);
   if(m[key]||depth>8||Object.keys(m).length>=40)return key;
   const d={object:text(mat,110),class:classOf(mat)};
   m[key]=d;
   d['base-material']=q(()=>pathOf(mat.GetBaseMaterial()));
   let parent;
   try{parent=mat.Parent;}catch(e){parent=undefined;}
   d['is-instance']=parent!==undefined;
   d.parent=parent===undefined||parent===null?null:material(m,parent,depth+1);
   if(parent!==undefined){
    const nm=p=>String(p.ParameterInfo.Name).slice(0,60);
    d.scalars=params(()=>mat.ScalarParameterValues,48,p=>[nm(p),r4(p.ParameterValue)]);
    d.vectors=params(()=>mat.VectorParameterValues,32,p=>{const v=p.ParameterValue;return [nm(p),r4(v.R),r4(v.G),r4(v.B),r4(v.A)];});
    d.textures=params(()=>mat.TextureParameterValues,24,p=>{
     const t=p.ParameterValue;
     if(t)remember(t,nm(p));
     return [nm(p),pathOf(t),read(()=>t.Blueprint_GetSizeX()),read(()=>t.Blueprint_GetSizeY()),read(()=>t.SRGB)];
    });
   }
   return key;
  }
  function params(get,cap,row){
   const all=q(()=>list(get()));
   if(failed(all))return all;
   const rows=all.slice(0,cap).map(p=>q(()=>row(p)));
   if(all.length>cap)rows.push('ERROR: '+(all.length-cap)+' more not listed (bound)');
   return rows;
  }
  function remember(tex,param){
   const name=nameOf(tex);
   if(!name)return;
   let t=rec.textures.get(name);
   if(!t){if(rec.textures.size>=24)return;t={name,tex,path:pathOf(tex),params:new Set()};rec.textures.set(name,t);}
   t.params.add(param);
  }
  function textureRow(t){
   return {name:t.name,path:t.path,parameters:Array.from(t.params).slice(0,4),width:read(()=>t.tex.Blueprint_GetSizeX()),
    height:read(()=>t.tex.Blueprint_GetSizeY()),srgb:read(()=>t.tex.SRGB),valid:valid(t.tex),written:rec.written.has(t.name)};
  }
 }catch(e){out.error=bad(e);}
 return finish();

 // ---------------------------------------------------------------- helpers outside the scope check
 function note(r,where,e){if(r&&r.errors.length<20)r.errors.push(where+': '+String(e).slice(0,140));}
 function tickPresses(r){
  const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
  const now=Date.now();
  for(const pair of Array.from(r.held.entries()))if(now>=pair[1]){try{input(r.pc,pair[0],1);}catch(e){note(r,'release',e);}r.held.delete(pair[0]);}
  if(!r.held.size&&r.timer!==null){try{clearInterval(r.timer);}catch(e){}r.timer=null;}
 }
 function releaseAll(r){
  const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
  for(const a of Array.from(r.held.keys())){try{input(r.pc,a,1);}catch(e){note(r,'release',e);}}
  r.held.clear();
  if(r.timer!==null){try{clearInterval(r.timer);}catch(e){}r.timer=null;}
 }
 function stopWatch(w,why){
  if(w.timer!==null){try{clearInterval(w.timer);}catch(e){}w.timer=null;}
  if(w.active){w.active=false;w.why=why;w.ended=Date.now();}
  // No engine object is kept after the watch: its record holds text and numbers only.
  for(const k of ['flight','disc'])if(w[k])w[k].object=null;
 }
 function halt(r,why){if(r&&r.watch)stopWatch(r.watch,why);}
 // The bound is in bytes and the bridge sends the reply as UTF-8 (tools/LocalRangeBridge.cpp 654-655): every character
 // outside ASCII is written as a JSON escape, so one character is one byte.
 function ascii(t){return t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));}
 function finish(){
  let s;
  try{s=ascii(JSON.stringify(clean(out,0)));}catch(e){s=ascii(JSON.stringify({probe:out.probe,word:word,error:bad(e)}));}
  if(s.length>PAGE&&out.materials&&typeof out.materials==='object'&&rec){
   // Paged: the materials are cut into pieces; page 1 carries the rest of the reply and as many as fit.
   const all=out.materials,keys=Object.keys(all),chunks=[];
   out.materials={};
   const head=JSON.stringify(clean(out,0)).length+40;
   let cur={},size=head;
   for(const k of keys){
    const one=JSON.stringify(clean({[k]:all[k]},0)).length;
    if(size+one>PAGE&&Object.keys(cur).length){chunks.push(cur);cur={};size=200;}
    cur[k]=all[k];size+=one;
   }
   chunks.push(cur);
   rec.pages={of:word,chunks:chunks.map(c=>clean(c,0))};
   out.materials=chunks[0];out.page=1;out.pages=chunks.length;
   try{s=ascii(JSON.stringify(clean(out,0)));}catch(e){s=ascii(JSON.stringify({probe:out.probe,word:word,error:bad(e)}));}
  }
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 }
})();
