// CANDIDATE (in no step list): three bodies, the chosen body on the game's own HUD. Written and checked offline
// (tools/test-three-body-hud-cue.cjs), never run. Reading and terms: tools/pending/three-body/cue-and-choice.md.
//
// The owner (2026-12-10): the puck key does switch the stored next body, but "there is no visual" cue. MEASURED in
// logs/shot-threebody5-003.png and -010.png: with the puck in the hand only a few thin sparks at the puck's edge
// change colour. This step puts the colour of the stored next body (the body a swap or the puck would move to)
// on two HUD elements the game itself uses for the swap and the puck:
//   puck-icon        the puck's icon by the puck key, bottom right: JS_InventoryWidget.InventoryPlaceSpectre (the
//                    slot-32 widget, bundle 92897-92898, field 92920-92923), its DisplayImage (a UImage, 92629-92631
//                    for JS_RedeployEquipmentWidget). Written with UImage.SetColorAndOpacity, keeping the alpha, as the
//                    bundle's own setIconColorPreserveOpacity does (189349-189353), except that the alpha kept is the
//                    one read at first sight, not at each write. The game's script sets only the render opacity of
//                    this image (92596, 92600), never its colour (no DisplayImage.SetColorAndOpacity in the bundle).
//                    NOT ESTABLISHED: whether the widget Blueprint does (OnSetCurrentEquipped is a Blueprint event of
//                    its base class, 93525-93528; a write there shows as 'reapplied'). INFERRED from 92821-92885: the
//                    whole inventory widget, this icon with it, fades itself out 4 s after it is shown unless a weapon
//                    with a low magazine is equipped, so with the puck in the hand this cue is mostly faded or hidden.
//   portrait-shadow  the portrait above the swap key, bottom centre: JS_PlayerStatusSpectreStatusWrapper's
//                    SpectreStatusWidget0 and SpectreStatusWidget1 (96633-96639), each a JS_AvatarBottomBarWidget
//                    (INFERRED from its comment, 89872: "owned by the JS_PlayerStatusSpectreStatusWrapper") whose
//                    Portrait is a JS_PortraitWidget (89820-89822). Written with the portrait's own SetShadowColor
//                    (191197-191202), the routine the game uses to colour a portrait by relationship
//                    (JS_EndRoundAnnouncementWidget, 88592 and 88604). SetShadowColor sets the material parameter only
//                    when the portrait has a MaterialDynamic (191197-191202), and its own comment (191337) says the
//                    colour is used "if the portrait has a shadow color like the full body material": whether the
//                    bottom bar's close-up portrait shows a shadow at all is NOT ESTABLISHED. The read-back below is
//                    of the field only; each entry says whether a MaterialDynamic was there. The face (PortraitImage's texture) is not
//                    touched, so it stays readable. Both status widgets are written: only one is on screen at a time
//                    (the AvatarSwitcher, 96600-96603), and which one it is does not matter for the colour.
//   puck-name        the body's name, ONLY if the puck widget instance has a DisplayName text part of its own (the
//                    weapon widgets have one, 92565-92567, and the game writes the item's name into it, 92534; for the
//                    puck widget the script declares none, 92586-92650, so this is a run-time fact): written with
//                    SetText, read with GetText (a UTextBlock's GetText().ToString(), 156184). When there is none the
//                    part says so and nothing is made.
// What the portrait's FACE shows is not changed: with three bodies the wrapper fills its two status widgets from
// the first two bodies of the store (96595-96596), so the face is alpha's or beta's, never omega's (READ; see
// cue-and-choice.md). The colour is the chosen body's; the face can disagree. Changing the face is an option set
// out in cue-and-choice.md, not done here.
//
// Every value written is read first and given back on 'restore', on 'remove', on leaving the range and when the
// widget is no longer the one found. An element that is absent is not written and its reason is in 'absent'.
//
// When: one timer (setInterval 1 ms) with ONE LOOK PER ENGINE FRAME (LibSystem.GetFrameCount), as
// mod/three-body-colours.js 30-38; the look reads two things (the body in control, the stored next body) and the
// full pass runs at once when either differs, otherwise every 250 ms (to see a value the game has overwritten, and
// a widget that appears late). The widgets are looked for with UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,
// [], X.GetDefaultObject().GetClass(), false).FoundWidgets and GetOwningPlayer(), as mod/restore-local-offline-ui.js
// 16 and 56 do: at install, every second while an element is missing or a found widget is no longer valid, and every
// 5 s otherwise.
//
// Words (global.scriptStageWord; none = install): install, state, restore, remove.
//   restore  every original back, writing stops; the record stays (state still answers). install starts anew.
//   remove   as restore, and the record is dropped.
// Labels in replies are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'install');
 global.scriptStageWord='';
 const STEP='three-body-hud-cue',VERSION=1,LOOK_MS=1,CHECK_MS=250,FIND_MISSING_MS=1000,FIND_MS=5000,KEEP=8;
 const NAMES=['alpha','beta','omega'];
 // The palette of mod/three-body-colours.js 64 (the hue; strength 1 here, as for its markers, 117).
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const PARTS=['puck-icon','portrait-shadow','puck-name'];
 const STATUS=['SpectreStatusWidget0','SpectreStatusWidget1'];
 const ATTACHED='timer: setInterval '+LOOK_MS+' ms, one look per engine frame (LibSystem.GetFrameCount, as mod/three-body-colours.js), '+
  'the full pass at once on a change and every '+CHECK_MS+' ms';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const arr=c=>c&&typeof c==='object'?[r4(c.R),r4(c.G),r4(c.B),r4(c.A)]:null;
 function colour(r,g,b,a){const c=new FLinearColor();c.R=r;c.G=g;c.B=b;c.A=a;return c;}
 const copy=c=>c&&[c.R,c.G,c.B,c.A].every(Number.isFinite)?colour(c.R,c.G,c.B,c.A):null;
 const near=(x,y)=>Math.abs(x-y)<=1e-4+1e-5*Math.abs(y);
 const same=(a,b)=>!!a&&!!b&&near(a.R,b.R)&&near(a.G,b.G)&&near(a.B,b.B)&&near(a.A,b.A);
 const textOf=t=>{if(t===null||t===undefined)return null;const s=read(()=>typeof t.ToString==='function'?t.ToString():String(t));return s===null?null:String(s);};
 const finish=o=>{try{return JSON.stringify(o);}catch(e){return JSON.stringify({step:STEP,error:'ERROR: '+String(e).slice(0,150)});}};
 const stateOf=api=>{try{return api.state();}catch(e){return {step:STEP,error:'ERROR: state threw: '+String(e).slice(0,150)};}};

 const existing=global.threeBodyHudCue;
 if(word==='state')return finish(existing?stateOf(existing):{step:STEP,present:false});
 if(word==='restore'||word==='remove'){
  if(!existing)return finish({step:STEP,present:false,[word==='restore'?'restored':'removed']:false,why:'not installed'});
  try{existing.end(word);}catch(e){}
  if(word==='remove'&&global.threeBodyHudCue===existing)global.threeBodyHudCue=null;
  // 'restored'/'removed' say the word was carried out; 'all-given-back' says whether every original read back (check 2026-12-10).
  return finish({step:STEP,present:true,[word==='restore'?'restored':'removed']:true,'all-given-back':read(()=>existing.allBack(),null),state:stateOf(existing)});
 }
 if(word!=='install')return finish({step:STEP,error:'ERROR: unknown word (install, state, restore, remove)'});
 if(existing&&typeof existing.stale==='function')read(()=>existing.stale());
 if(existing&&read(()=>existing.isActive(),false)===true)
  return finish({step:STEP,installed:true,'already-installed':true,bodies:3,'attached-to':ATTACHED});
 if(existing)try{existing.end('replaced');}catch(e){}

 let world=GWorld,pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 function scoped(){
  return read(()=>GWorld===world&&!global.Merged&&LibJavascript.GetNetMode(world)===0&&
   LocalRangeController===pc&&valid(pc)&&String(pc).includes('ShootingRangeController')&&
   LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&
   LibGameplay.GetPlayerController(world,0)===pc&&valid(ps)&&pc.PlayerState===ps,false)===true;
 }
 if(!scoped())return finish({step:STEP,installed:false,error:'ERROR: standalone practice range required'});
 const states=read(()=>Array.from(ps.AvatarStates),[]);
 const cap=read(()=>LibGameplay.GetGameState(world).GetMaxAvatarsPerPlayer());
 if(states.length===2)return finish({step:STEP,installed:false,inert:true,bodies:2,'max-avatars':cap,why:'two bodies: the HUD is the game\'s own'});
 if(states.length!==3||cap!==3||new Set(states).size!==3)
  return finish({step:STEP,installed:false,bodies:states.length,'max-avatars':cap,error:'ERROR: three bodies required'});
 // The routines and classes the step needs, as the bundle and the kept steps use them; a missing one is a refusal.
 const kinds={'widget-library':typeof read(()=>UWidgetBlueprintLibrary.GetAllWidgetsOfClass),
  'inventory-class':typeof read(()=>JS_InventoryWidget),'status-wrapper-class':typeof read(()=>JS_PlayerStatusSpectreStatusWrapper),
  'linear-colour':typeof read(()=>FLinearColor),'text-from-string':typeof read(()=>LibText.Conv_StringToText),
  'frame-count':typeof read(()=>LibSystem.GetFrameCount)};
 if(kinds['widget-library']!=='function')return finish({step:STEP,installed:false,kinds,error:'ERROR: routine missing: UWidgetBlueprintLibrary.GetAllWidgetsOfClass'});
 if(kinds['linear-colour']!=='function')return finish({step:STEP,installed:false,kinds,error:'ERROR: routine missing: FLinearColor'});
 const classOf=name=>{const k=kinds[name];if(k!=='function'&&k!=='object')return null;
  const cls=read(()=>(name==='inventory-class'?JS_InventoryWidget:JS_PlayerStatusSpectreStatusWrapper).GetDefaultObject().GetClass());return cls||null;};
 const CLS={inventory:classOf('inventory-class'),wrapper:classOf('status-wrapper-class')};
 if(!CLS.inventory&&!CLS.wrapper)return finish({step:STEP,installed:false,kinds,error:'ERROR: neither HUD class is reachable (JS_InventoryWidget, JS_PlayerStatusSpectreStatusWrapper)'});

 const bodies=states.map((state,i)=>({index:i,name:NAMES[i],state}));
 const pawnOf=b=>read(()=>b.state.getPawn());
 const bodyOf=p=>p?bodies.find(b=>pawnOf(b)===p)||null:null;
 const idx=b=>b?b.index:null;
 const began=Date.now(),now=()=>Date.now()-began;
 const entries=[],absent={},refused={},counts={},errors={count:0,last:null};
 for(const p of PARTS){absent[p]=null;refused[p]=null;counts[p]={found:0,applied:0,reapplied:0,'not-taken':0,'given-back':0,errors:0};}
 if(!CLS.inventory){refused['puck-icon']=refused['puck-name']='class JS_InventoryWidget not reachable ('+kinds['inventory-class']+')';}
 if(!CLS.wrapper)refused['portrait-shadow']='class JS_PlayerStatusSpectreStatusWrapper not reachable ('+kinds['status-wrapper-class']+')';
 let timer=null,ended=false,endedWhy=null,active=null,next=null,activeIndex=null,nextIndex=null;
 let lost=false,looks=0,runs=0,passes=0,onChange=0,finds=0,lastFind=-1e9,lastPass=-1e9,lastSig=null,lastFrame=null,noFrame=0;
 function fail(where,e){errors.count++;errors.last=where+': '+String(e).slice(0,150);}

 // ---- the elements, as found now
 function widgetsOf(cls){
  const found=Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],cls,false).FoundWidgets||[]);
  return found.filter(w=>valid(w)&&read(()=>w.GetOwningPlayer())===pc);
 }
 function colourIo(kind,o){
  if(kind==='puck-icon')return {get:()=>copy(o.ColorAndOpacity),put:c=>o.SetColorAndOpacity(c)};
  return {get:()=>copy(o.ShadowColor),put:c=>o.SetShadowColor(c)};
 }
 // Each candidate: {part, obj, path} or a reason it is absent / refused.
 function candidates(){
  const out=[],why={};
  const note=(p,s)=>{if(!why[p])why[p]=s;};
  if(CLS.inventory){
   let list=[];
   try{list=widgetsOf(CLS.inventory);}catch(e){fail('find inventory',e);note('puck-icon','looking for JS_InventoryWidget threw');note('puck-name','looking for JS_InventoryWidget threw');}
   if(!list.length){note('puck-icon','no JS_InventoryWidget of this player on screen yet');note('puck-name','no JS_InventoryWidget of this player on screen yet');}
   list.forEach((iw,i)=>{
    const slot=read(()=>iw.InventoryPlaceSpectre);
    if(!valid(slot)){note('puck-icon','the inventory widget has no InventoryPlaceSpectre');note('puck-name','the inventory widget has no InventoryPlaceSpectre');return;}
    const img=read(()=>slot.DisplayImage);
    if(!valid(img))note('puck-icon','the puck widget has no DisplayImage');
    else if(typeof read(()=>img.SetColorAndOpacity)!=='function')note('puck-icon','routine missing: DisplayImage.SetColorAndOpacity');
    else out.push({part:'puck-icon',obj:img,path:'inventory['+i+'].InventoryPlaceSpectre.DisplayImage'});
    const txt=read(()=>slot.DisplayName);
    if(!valid(txt))note('puck-name','the puck widget has no DisplayName text part (none is declared for it in the script, bundle 92586-92650)');
    else if(typeof read(()=>txt.SetText)!=='function'||typeof read(()=>txt.GetText)!=='function')note('puck-name','routine missing: DisplayName.SetText or GetText');
    else if(kinds['text-from-string']!=='function')note('puck-name','routine missing: LibText.Conv_StringToText');
    else out.push({part:'puck-name',obj:txt,path:'inventory['+i+'].InventoryPlaceSpectre.DisplayName'});
   });
  }
  if(CLS.wrapper){
   let list=[];
   try{list=widgetsOf(CLS.wrapper);}catch(e){fail('find wrapper',e);note('portrait-shadow','looking for JS_PlayerStatusSpectreStatusWrapper threw');}
   if(!list.length)note('portrait-shadow','no JS_PlayerStatusSpectreStatusWrapper of this player on screen yet');
   list.forEach((wr,i)=>{
    for(const k of STATUS){
     const sw=read(()=>wr[k]);
     if(!valid(sw)){note('portrait-shadow','the wrapper has no '+k);continue;}
     const pt=read(()=>sw.Portrait);
     if(!valid(pt)){note('portrait-shadow',k+' has no Portrait');continue;}
     if(typeof read(()=>pt.SetShadowColor)!=='function'){note('portrait-shadow','routine missing: Portrait.SetShadowColor');continue;}
     out.push({part:'portrait-shadow',obj:pt,path:'wrapper['+i+'].'+k+'.Portrait'});
    }
   });
  }
  return {out,why};
 }
 function find(obj,part){return entries.find(e=>e.obj===obj&&e.part===part)||null;}
 function discover(){
  finds++;lastFind=now();
  const {out,why}=candidates();
  for(const e of entries)e.live=false;
  for(const c of out){
   let e=find(c.obj,c.part);
   if(!e){
    e={part:c.part,obj:c.obj,path:c.path,label:read(()=>String(c.obj).slice(0,90),'?'),'first-ms':now(),original:null,'original-text':null,
     target:null,set:null,'read-back':null,applied:0,reapplied:0,'overwritten-with':null,'not-taken':false,skipped:null,live:true,restored:null,
     'material-dynamic':null};
    if(c.part==='puck-name'){
     const t=read(()=>c.obj.GetText());
     if(t===null)e.skipped='original text not readable';else{e.originalObj=t;e['original-text']=textOf(t);}
    }else{
     e.io=colourIo(c.part,c.obj);
     let o=null;try{o=e.io.get();}catch(err){}
     if(!o)e.skipped='original colour not readable';else e.original=o;
    }
    entries.push(e);counts[c.part].found++;
   }
   e.live=true;e.path=c.path;
  }
  // A widget no longer found: its original back now (it may be gone with a rebuilt HUD).
  for(const e of entries)if(!e.live&&e.target!==null)giveBack(e,'no-longer-found');
  for(const p of PARTS)absent[p]=out.some(c=>c.part===p)?null:(why[p]||null);
  // Records kept bounded; a dropped record has had its original back.
  while(entries.length>KEEP*3){const i=entries.findIndex(e=>!e.live);if(i<0)break;entries.splice(i,1);}
 }
 // ---- writing one element
 function want(e,body){
  if(e.part==='puck-name')return body.name;
  const h=HUE[body.index];return colour(h[0],h[1],h[2],e.original.A);
 }
 function apply(e,body){
  if(e.skipped||e['not-taken'])return;
  // A widget that is no longer valid (a rebuilt HUD): its record says so and the widgets are looked for again.
  if(!valid(e.obj)){e.live=false;giveBack(e,'gone');lost=true;return;}
  const w=want(e,body);
  let current=null;
  try{current=e.part==='puck-name'?textOf(e.obj.GetText()):e.io.get();}catch(err){fail(e.part+' read',err);counts[e.part].errors++;return;}
  let write=false,again=false;
  if(e.target!==body.index)write=true;
  else if(e.part==='puck-name'?current!==w:!same(current,w)){write=true;again=true;}
  if(!write){e['read-back']=e.part==='puck-name'?current:arr(current);return;}
  // A write that throws is set aside with its reason and not tried again (check 2026-12-10: before, it was retried
  // every 250 ms and each retry was counted as a game overwrite). The target is kept only if an earlier write took,
  // so that the original is given back; a first write that threw changed nothing.
  try{
   if(e.part==='puck-name')e.obj.SetText(LibText.Conv_StringToText(w));else e.io.put(w);
  }catch(err){fail(e.part+' write',err);counts[e.part].errors++;e.skipped='write threw: '+String(err).slice(0,100);return;}
  if(again){e.reapplied++;counts[e.part].reapplied++;e['overwritten-with']=e.part==='puck-name'?current:arr(current);}
  else{e.applied++;counts[e.part].applied++;}
  e.target=body.index;
  if(e.part==='portrait-shadow')e['material-dynamic']=read(()=>valid(e.obj.MaterialDynamic),null);
  e.set=e.part==='puck-name'?w:arr(w);e.restored=null;
  const back=read(()=>e.part==='puck-name'?textOf(e.obj.GetText()):e.io.get());
  e['read-back']=e.part==='puck-name'?back:arr(back);
  if(e.part==='puck-name'?back!==w:!same(back,w)){e['not-taken']=true;counts[e.part]['not-taken']++;}
 }
 function giveBack(e,why){
  if(e.target===null)return;
  if(!valid(e.obj)){e.target=null;e.restored='gone';return;}
  try{
   if(e.part==='puck-name'){e.obj.SetText(e.originalObj);const b=textOf(e.obj.GetText());e.restored=b===e['original-text']?true:'ERROR: read back '+JSON.stringify(b);}
   else{e.io.put(e.original);const b=read(()=>e.io.get());e.restored=same(b,e.original)?true:'ERROR: read back '+JSON.stringify(arr(b));}
   counts[e.part]['given-back']++;
  }catch(err){e.restored='ERROR: '+String(err).slice(0,100);fail(e.part+' give back',err);}
  e.target=null;e.why=why;
 }

 // ---- the full pass and the look
 function intact(){
  const list=read(()=>Array.from(ps.AvatarStates),[]);
  return list.length===3&&bodies.every(b=>list.includes(b.state));
 }
 function pass(){
  if(ended)return;
  passes++;lastPass=now();
  if(!scoped()){end('out-of-scope');return;}
  if(!intact()){end('roster-changed');return;}
  active=bodyOf(read(()=>pc.K2_GetPawn()));
  const n=bodyOf(read(()=>ps.GetNextUncontrolledAvatar()));
  next=n&&n!==active?n:null;
  const missing=PARTS.some(p=>!refused[p]&&absent[p]&&p!=='puck-name')||entries.some(e=>e.live&&!valid(e.obj));
  if(lost||now()-lastFind>=(missing?FIND_MISSING_MS:FIND_MS)){lost=false;discover();}
  for(const e of entries){
   if(!e.live)continue;
   // No next body (a swap under way, or the next body not one of the three): the game's own look, until there is one.
   if(!next){giveBack(e,'no-next-body');continue;}
   apply(e,next);
  }
 }
 function pulse(){
  if(ended)return;
  runs++;
  const f=read(()=>Number(LibSystem.GetFrameCount()));
  const frame=typeof f==='number'&&Number.isFinite(f)?f:null;
  if(frame===null)noFrame++;
  else if(frame===lastFrame)return;
  lastFrame=frame;looks++;
  const sig=GWorld===world&&valid(pc)&&valid(ps)?[read(()=>pc.K2_GetPawn()),read(()=>ps.GetNextUncontrolledAvatar())]:null;
  const changed=!sig||!lastSig||sig.some((x,i)=>x!==lastSig[i]);
  if(changed||now()-lastPass>=CHECK_MS){if(changed)onChange++;pass();}
  lastSig=ended?null:sig;
 }
 function end(why){
  if(ended)return;
  ended=true;endedWhy=String(why||'end');
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  for(const e of entries){
   if(e.target===null){if(e.restored===null)e.restored=e.applied?e.restored:'never-written';continue;}
   giveBack(e,endedWhy);
  }
  activeIndex=idx(active);nextIndex=idx(next);active=next=null;lastSig=null;
  for(const e of entries){e.obj=null;e.io=null;e.originalObj=null;}
  for(const b of bodies)b.state=null;
  pc=ps=world=null;
 }
 function row(e){
  return {part:e.part,path:e.path,object:e.label,live:!!e.live,'first-ms':e['first-ms'],target:e.target,'target-name':e.target===null?null:NAMES[e.target],
   original:e.part==='puck-name'?e['original-text']:arr(e.original),set:e.set,'read-back':e['read-back'],applied:e.applied,reapplied:e.reapplied,
   'overwritten-with':e['overwritten-with'],'not-taken':e['not-taken'],skipped:e.skipped,restored:e.restored,
   'material-dynamic':e.part==='portrait-shadow'?e['material-dynamic']:undefined};
 }
 function state(){
  try{
   const parts={};
   for(const p of PARTS){const mine=entries.filter(e=>e.part===p);
    parts[p]=Object.assign({},counts[p],{absent:absent[p],refused:refused[p],entries:mine.slice(-KEEP).map(row)});}
   return {step:STEP,version:VERSION,installed:true,active:!ended,'ended-why':endedWhy,bodies:3,'attached-to':ATTACHED,
    'in-control':ended?activeIndex:idx(active),next:ended?nextIndex:idx(next),
    'next-name':(()=>{const i=ended?nextIndex:idx(next);return i===null?null:NAMES[i];})(),
    looks:{runs,looks,passes,'on-change':onChange,finds,'without-frame-number':noFrame},'ms-running':now(),kinds,parts,
    'portrait-read-back':'the field ShadowColor only: SetShadowColor sets the material parameter only when the portrait has a MaterialDynamic (bundle 191197-191202), see material-dynamic',
    'all-given-back':allBack(),
    errors:{count:errors.count,last:errors.last}};
  }catch(e){return {step:STEP,error:'ERROR: state: '+String(e).slice(0,150)};}
 }
 // True unless a give-back did not read back as the original (restored 'ERROR: ...').
 function allBack(){return entries.every(e=>!(typeof e.restored==='string'&&e.restored.indexOf('ERROR')===0));}
 const api={version:VERSION,state,allBack,end:why=>{try{end(why);}catch(e){fail('end',e);}},isActive:()=>!ended,
  stale:()=>{try{if(!ended&&!scoped())end('out-of-scope');else if(!ended&&!intact())end('roster-changed');}catch(e){fail('stale',e);}return ended;}};
 try{
  discover();
  pulse();
  if(ended)return finish({step:STEP,installed:false,error:'ERROR: ended at the first look: '+endedWhy,state:state()});
  timer=setInterval(()=>{try{pulse();}catch(e){fail('look',e);}},LOOK_MS);
  global.threeBodyHudCue=api;
  return finish({step:STEP,installed:true,bodies:3,'attached-to':ATTACHED,'in-control':idx(active),next:idx(next),state:state()});
 }catch(e){
  try{end('install-error');}catch(x){}
  return finish({step:STEP,installed:false,error:'ERROR: '+String(e).slice(0,150)});
 }
})();
