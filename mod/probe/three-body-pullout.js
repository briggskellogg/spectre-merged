// PROBE, for an unattended test session only (three bodies, stage 11: the puck's
// pull-out played again when the puck key chooses the other teammate; tag
// threebody11). Not part of any build and not a step of the range setup.
//
// What it is for. The owner (2026-12-11) wants the game's own pull-out of the puck
// to play again when a press of the puck key switches the puck's colour. The
// candidate step mod/candidate/three-body-puck-key-2.js replays it in one of
// several modes. This probe watches, once per engine frame, what the game shows
// and holds around such a press, so that the terms
// (tools/pending/three-body/stage11/terms.md) can be judged from rows.
//
// It changes nothing in the game besides the one press it may be asked for. It
// reads through getters only; the press is the puck action by name through the
// engine's test input, as mod/probe/three-body-key-walk.js 166-173 makes one
// (UMTInputBlueprintFunctionLibrary[...](controller, action, 0 press / 1 release)),
// with that probe's refusal (292): nothing is pressed while one of twelve keys is
// down. It names no key and binds none.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage; cleared here):
//   start-<label>-<ms>               begin the recording <label> (lower-case letters
//                                    and digits, 1 to 24) for <ms> (1 to 8000) ms.
//   start-<label>-<ms>-press-<at>    the same, and press the puck action once at
//                                    <at> ms, held 80 ms (<at> + 80 < <ms>).
//                                    Replies at once; the recording ends by itself.
//                                    Refused: a recording running, a label already
//                                    recorded, a bad number; with a press also: no
//                                    test input, a key down. At the press itself a
//                                    key down refuses it (recorded, nothing sent).
//   start-<label>-<ms>-press-<at>-<at2>[-<at3>]   (version 3, stage 12, D2) up to
//                                    three presses, each held 80 ms: the times must
//                                    rise, each press's hold must end before the next
//                                    press (<at> + 80 < <at2>) and the last one's
//                                    before the recording's end; else refused, nothing
//                                    started, the reason said. Each press is refused
//                                    or sent at its own moment as the single press
//                                    (a refused press does not stop the later ones).
//                                    A press goes down only when no press of this
//                                    probe is down and not in the engine frame of the
//                                    release before it. With two or three presses the
//                                    start reply and the recording state also carry
//                                    'presses' (one object a press, in order: at,
//                                    state, down-ms, down-frame, up-ms, up-frame,
//                                    refused); the single-press fields describe the
//                                    first press. With one press every reply is the
//                                    one of version 2 but for the version number.
//   rows-<label>-<page>              page <page> (from 1) of that recording's rows,
//                                    with its columns, names table and summary;
//                                    every reply is under 7,000 bytes and the pages
//                                    together hold every row once, in order. The rows
//                                    of a page once full stay the same while the
//                                    recording grows (a fixed row budget of 3,900
//                                    bytes a page; a page past the last has none).
//   state                            (default) every recording: rows, running or
//                                    ended and why, the press, errors per column.
//   halt                             ends the running recording now (its press is
//                                    released first).
// One recording runs at a time. At most 48 recordings and 60,000 rows are kept; to
// make room for a new one the oldest ended recordings are dropped (counted).
//
// When: one timer (setInterval, 1 ms) while a recording runs and none otherwise,
// one look per engine frame (LibSystem.GetFrameCount(), as mod/three-body-colours.js
// 30-38 and 369-391 do). A row is kept at the first look, at every look where a
// column other than 'ms' and 'frame' differs from the look before, and at the last
// look (made when the recording ends, unless the controller changed). Two columns
// change at every frame by nature while a montage plays or an item is drawn: the
// arms' montage position (arms-at) and the puck's equip progress (equip-prog). For
// the change test only, each of these two counts as changed when its step changes:
// arms-at in steps of 0.05 s, equip-prog in steps of 0.1 (the step of a value v is
// floor(v / step), taken on whole thousandths so that a value on a step's edge is in
// that step; -1 and null are steps of their own). A kept row holds the exact values
// (to 0.001). Every other column counts at any change. (Version 2: version 1 kept a
// row at every frame while a montage played, which costs pages and the command's
// line; the steps are the lead's (stage 11, W1), not measured.) The steps are named
// in the start reply and in every summary ('change-steps').
//
// Columns (each read caught: a read that throws, or gives no value, gives null and
// is counted for its column; -1 is a read that found nothing; -2 a name past the
// names table's 32 entries). Names are indices into the recording's names table
// (told apart by their whole text; one over 48 characters is shown as its first 30,
// '~' and its last 17). At most 4,000 rows a recording; past that the last look
// takes the place of the row before it and the rest are counted as dropped.
//   ms, frame          since the start; LibSystem.GetFrameCount()
//   body-index         the body in control in the player state's AvatarStates
//   next-index         ps.GetNextUncontrolledAvatar() in the same list
//   hand-item, hand-slot   pawn.GetPrimaryEquippedItem() (kind), its GetSlot()
//   pending-item       pawn.GetItemPendingEquip() (mod/probe/item-switch.js 236)
//   pending-primary    pawn.PendingPrimaryItem (bundle 16102)
//   the puck item: the item in hand when its slot is 32, else the slot-32 item of
//   the body's inventory (as mod/probe/three-body-key-walk.js 112-120):
//   puck-state         GetCurrentState() (read on weapons in item-switch.js 234;
//                      on the puck item never read before: not established)
//   equip-prog         GetItemEquipProgress() (item-switch.js 235; read on the puck
//                      in hand in run switch1)
//   been-equipped      HasItemBeenEquipped() 1/0 (item-switch.js 235; the same)
//   ability-active     GetPrimaryAbilityInstance().bIsActive 1/0 (three-body-keys.js 220)
//   throw-active, throw-state   the ability's ThrowSM IsActive() 1/0,
//                      GetCurrentStateName() (three-body-puck-key.js 148-150)
//   redeploy-state     ps.RedeploySM.GetCurrentStateName() (through-gate.js 61)
//   arms-montage, arms-at, arms-section   pawn.Mesh1P's anim instance:
//                      GetCurrentActiveMontage() (item-switch.js 228),
//                      Montage_GetPosition(montage) in s (death-facts.js 186),
//                      Montage_GetCurrentSection(montage) (no file has called it:
//                      not established; null and counted if it fails)
//   body-montage       pawn.Mesh's anim instance's montage (bundle 54133)
//   item-montage       the puck item's GetItemMesh() anim instance's montage
//                      (first-aim.js 249 on weapons; on the puck not established)
//   arcs-active        how many of the puck item's Niagara components of asset
//                      ns_duality_recall_puck (found as mod/three-body-colours.js
//                      213-218, 300 finds them) answer IsActive() true; -1 none found
//   puck-held          LibSpectreGameplay.IsPlayerActionHeld(pawn, puck action) 1/0
//   key-choices, key-replays, key-done   global.threeBodyPuckKey.report(): choices,
//                      pullout.replays (or pullout.counts.replays), pullout.done
//                      (likewise); read at most every 50 ms; null without a count
//                      error when the step or the field is not there, counted when
//                      report() throws
//   test-press         1 while a press of this probe is down, else 0
//   paint-pic, paint-want   (stage 12, F1; columns 27 and 28, 'pic' and 'want' in the terms; hyphenated like every
//                      label) the paint the puck in the hand carries at this look, read back
//                      from the game, and the paint it should carry by the choice as it stands at this look. Two letters
//                      each: first the top half's picture ('Base Color + Linework'), then the light in the middle
//                      ('Emissive Color' on the top half: the light of the paint step's default mode emissive-top),
//                      a, b or o for alpha's, beta's or omega's paint, g for the game's own (unpainted), ? when it
//                      cannot be told, ! when the read threw (pic only; such a look is counted in errors-by-column for
//                      'paint-pic' and the first error's text is kept in the summary's 'pic-reads'). '-' (one character)
//                      when the item in hand is not the puck: then no material and no paint step is touched at all;
//                      '??' when the hand cannot be read.
//                      pic, read only (no Set*, no Create*, nothing made or changed): the puck item's mesh components
//                      (K2_GetComponentsByClass(UMeshComponent), the first 4, listed once per item), each slot's
//                      material (GetMaterial, up to 8 slots); a slot is the top half when its material or a parent of
//                      it holds the game's texture ending in BCL (not BCL_02) under 'Base Color + Linework', as
//                      mod/candidate/three-body-puck-paint.js 49-52 and 156 tell the halves (once per material). The
//                      picture: the first entry of that parameter up the chain (own entry first, as the paint step's
//                      effective(), its lines 292-302): the game's BCL texture is g; a texture of the paint step's is
//                      told by its object: the paint step loads its pictures as transient textures whose names say no
//                      body, so the watcher learns which body a texture object is from the paint step's own report()
//                      (its slot row of the hand's top half with paint true, reads back true, the same component and
//                      slot: then the texture in the slot is the one it wrote for the body it 'shows'); report() is
//                      called only for a texture not yet known, at most every 50 ms and 40 times a recording; until
//                      known the letter is ?. The light: the instance's OWN entry of 'Emissive Color' (none: g); a value
//                      equal to a body's hue at strength 10 (mod/candidate/three-body-puck-paint.js 141 and 319) gives
//                      that body; else g when it equals what the parents give (their entry, else the parent's
//                      K2_GetVectorParameterValue), else ?.
//                      want: '??' when global.threeBodyPuckPaint is missing or not active (isActive()), or the next
//                      body (the next-index of this row: the body the puck would move, the paint step's own
//                      ps.GetNextUncontrolledAvatar(), its lines 520-522) is not another body; else the next body's
//                      letter for the picture when the paint step loaded that body's picture of the top half, g when it
//                      did not, and the next body's letter for the light when the paint step's light mode writes
//                      'Emissive Color' on the top half, g when not. Which pictures loaded and the light mode are
//                      read from report() once a recording (at the first look with the puck in hand) and again at each
//                      learning call; never a full report at every frame.
//                      What they cannot tell: a parameter read back is not a picture of the screen (what the engine
//                      draws, and when, is not read); the thrown puck and the landed disc are not read; a light of
//                      another mode than emissive-top (Point Light Color) is not read: in such a mode the light letter
//                      reads g and want says g; the bodies are counted in ps.AvatarStates as it is at the look, the
//                      paint step counts them as they were at its install (the same list unless reordered). The paint
//                      step and this watcher each run on a 1 ms timer once per engine frame; which runs first within a
//                      frame is not known (INFERRED: in the order the timers were made, the paint step's first), so a
//                      stale look of one frame where the choice changes can be the order of the two timers and not
//                      what the frame shows.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const PROBE='three-body-pullout',VERSION=3,MAX_REPLY=7000;
 const out={probe:PROBE,version:VERSION,word:word.slice(0,60)};
 const bad=e=>'ERROR: '+String(e).slice(0,120);
 // The bound is in bytes; the bridge sends UTF-8: every character outside ASCII is written as a JSON escape.
 const ascii=t=>t.replace(/[\u007f-\uffff]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const finish=()=>{
  let s;
  try{s=ascii(JSON.stringify(out));}catch(e){s=JSON.stringify({probe:PROBE,word:out.word,error:bad(e)});}
  if(s.length>=MAX_REPLY)s=JSON.stringify({probe:PROBE,word:out.word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  let W=global.threeBodyPullout;
  if(W&&(W.controller!==pc||W.version!==VERSION)){try{W.halt('another range');}catch(e){}W=null;}
  if(!W)W=global.threeBodyPullout=make(pc);
  let m;
  if((m=/^start-([a-z0-9]{1,24})-(\d{1,6})(?:-press-(\d{1,6})(?:-(\d{1,6})(?:-(\d{1,6}))?)?)?$/.exec(word))){
   const ats=[m[3],m[4],m[5]].filter(x=>x!==undefined).map(Number);
   Object.assign(out,W.start(m[1],Number(m[2]),ats.length?ats:null));
  }
  else if((m=/^rows-([a-z0-9]{1,24})-(\d{1,4})$/.exec(word)))Object.assign(out,W.page(m[1],Number(m[2])));
  else if(word==='state')Object.assign(out,W.state());
  else if(word==='halt')Object.assign(out,W.haltWord());
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 function make(pc){
  const PUCK='DualityEquipment',PUCK_SLOT=32,HOLD_MS=80,MAX_MS=8000,COUNTER_MS=50,ARCS_RELIST_MS=100;
  const ARCS_ASSET='ns_duality_recall_puck';
  const MAX_NAMES=32,NAME_CHARS=48,ROWS_BUDGET=3900,MAX_ROWS=4000,MAX_ALL_ROWS=60000,MAX_RECORDINGS=48,STATE_BOUND=6900;
  const COLUMNS=['ms','frame','body-index','next-index','hand-item','hand-slot','pending-item','pending-primary',
   'puck-state','equip-prog','been-equipped','ability-active','throw-active','throw-state','redeploy-state',
   'arms-montage','arms-at','arms-section','body-montage','item-montage','arcs-active','puck-held',
   'key-choices','key-replays','key-done','test-press','paint-pic','paint-want'];
  const COL={};COLUMNS.forEach((c,i)=>{COL[c]=i;});
  // The change test's steps, in thousandths (the values are kept to 0.001): see the head of this file.
  const STEP_OF={'arms-at':50,'equip-prog':100};
  const STEPS_SAID={'arms-at':0.05,'equip-prog':0.1};
  const STEPPED=Object.keys(STEP_OF).map(c=>[COL[c],STEP_OF[c]]);
  const stepOf=(v,k)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?Math.floor(Math.round(v*1000)/k):v;
  const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
  const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o))===true);
  const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
  const watchKeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyDown=()=>watchKeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&Number.isFinite(f)?f:null;};
  const r3=v=>Math.round(v*1000)/1000;
  const text=o=>String(o).replace(/^\[/,'').split(' ')[0];
  const kindOf=o=>text(o).replace(/_\d+$/,'');
  // Value guards: a read that gives no value of the kind expected throws, so it is counted for its column.
  const num=v=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error('not a number');return v;};
  const flag=v=>{if(typeof v!=='boolean')throw Error('not a truth value');return v?1:0;};
  const some=v=>{if(v===undefined)throw Error('no such member');return v;};

  const self={controller:pc,version:VERSION,list:[],current:null,timer:null,dropped:0};

  // ---- one recording
  // Names are told apart by their whole text; a long one is shown by its head and tail (montage names differ at the end).
  function intern(rec,t){
   const s=String(t);
   let i=rec.fullNames.indexOf(s);
   if(i>=0)return i;
   if(rec.fullNames.length>=MAX_NAMES){rec.namesOverflow++;return -2;}
   rec.fullNames.push(s);
   rec.names.push(s.length>NAME_CHARS?s.slice(0,NAME_CHARS-18)+'~'+s.slice(-17):s);
   return rec.names.length-1;
  }
  function puckOf(rec,pawn,hand){
   if(hand&&read(()=>hand.GetSlot())===PUCK_SLOT){rec.puck={pawn:pawn,item:hand};return hand;}
   if(rec.puck&&rec.puck.pawn===pawn&&valid(rec.puck.item))return rec.puck.item;
   const found=Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems).find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null;
   rec.puck=found?{pawn:pawn,item:found}:null;
   return found;
  }
  function assetOf(c){
   const a=read(()=>c.GetAsset());
   const p=a?read(()=>LibSystem.GetPathName(a)):'';
   return String(p||'').toLowerCase().split('.').pop();
  }
  function arcsOf(rec,item,cameIntoHand,t){
   const A=rec.arcs;
   if(!A||A.item!==item||cameIntoHand||(!A.comps.length&&t-A.at>=ARCS_RELIST_MS)){
    const comps=Array.from(item.K2_GetComponentsByClass(UNiagaraComponent)).filter(c=>!!c&&assetOf(c)===ARCS_ASSET);
    rec.arcs={item:item,comps:comps,at:t};
   }
   return rec.arcs.comps;
  }
  function counters(rec,t){
   const K=rec.keys;
   if(t-K.at<COUNTER_MS&&K.at>=0)return K.values;
   K.at=t;K.reads++;
   const step=global.threeBodyPuckKey;
   if(!step||typeof step.report!=='function'){K.values=[null,null,null];K.present=false;return K.values;}
   K.present=true;
   let r;
   try{r=step.report();}catch(e){K.values=[null,null,null];K.failed=true;return K.values;}
   const n=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
   const po=r&&typeof r.pullout==='object'&&r.pullout?r.pullout:null;
   const cs=po&&typeof po.counts==='object'&&po.counts?po.counts:null;
   const pick=k=>{const a=po?n(po[k]):null;return a!==null?a:(cs?n(cs[k]):null);};
   K.values=[r?n(r.choices):null,pick('replays'),pick('done')];
   return K.values;
  }
  // ---- (stage 12, F1) pic and want: see the head of this file. Reads only.
  const PIC_COLOUR='Base Color + Linework',PIC_LIGHT='Emissive Color',PIC_STRENGTH=10,PIC_COMPS=4,PIC_SLOTS=8,LEARN_MS=50,LEARN_MAX=40;
  const C=a=>String.fromCharCode.apply(null,a);
  const BCL=C([66,67,76]),BCL02=C([66,67,76,95,48,50]);
  const BODY_NAMES=[C([97,108,112,104,97]),C([98,101,116,97]),C([111,109,101,103,97])],LETTERS=['a','b','o'];
  // The hue of each body: mod/candidate/three-body-puck-paint.js 141, number for number.
  const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
  const halfOf=n=>{const s=String(n||'');if(!/^[A-Za-z0-9_]+$/.test(s))return null;if(s.endsWith(BCL02))return 'other';if(s.endsWith(BCL))return 'top';return null;};
  const texName=x=>String(LibSystem.GetPathName(x)||'').split('.').pop().split(':').pop();
  const ownEntry=(list,name)=>{if(!list)return null;for(const e of Array.from(list))if(e&&String(e.ParameterInfo.Name)===name)return e;return null;};
  const finiteC=c=>!!c&&[c.R,c.G,c.B].every(v=>typeof v==='number'&&Number.isFinite(v));
  const nearV=(x,y)=>Math.abs(x-y)<=1e-3+1e-4*Math.abs(y);
  const picNew=()=>({item:null,comps:[],halves:new Map(),tex:new Map(),learnAt:-1e9,calls:0,learned:0,info:null,infoAsked:false,firstError:null});
  function picError(rec,e){if(rec.pic.firstError===null)rec.pic.firstError=bad(e);}
  // Which half a material is: the first entry of the colour parameter up the chain that names a texture of the game's.
  function halfOfMat(P,mat){
   if(P.halves.has(mat))return P.halves.get(mat);
   let x=mat,h=null;
   for(let d=0;x&&d<10;d++){
    const e=ownEntry(x.TextureParameterValues,PIC_COLOUR);
    if(e&&e.ParameterValue){h=halfOf(texName(e.ParameterValue));if(h!==null)break;}
    const parent=x.Parent;
    if(!parent||parent===x)break;
    x=parent;
   }
   P.halves.set(mat,h);
   return h;
  }
  function topSlots(P,item){
   if(P.item!==item){const cs=Array.from(item.K2_GetComponentsByClass(UMeshComponent)).filter(c=>!!c).slice(0,PIC_COMPS);P.comps=cs;P.item=item;}
   const out=[];
   for(const c of P.comps){
    const n=Math.min(Number(c.GetNumMaterials())||0,PIC_SLOTS);
    for(let i=0;i<n;i++){const m=c.GetMaterial(i);if(m&&halfOfMat(P,m)==='top')out.push({comp:c,slot:i,mat:m});}
   }
   return out;
  }
  // What the paint step decides with (which pictures loaded, whether its light mode writes the top half's light), from its report.
  function takeInfo(P,r){
   if(!r||typeof r!=='object'||!r.bodies||typeof r.bodies!=='object'||!r.light||typeof r.light!=='object')return;
   const loaded=BODY_NAMES.map(n=>{const b=r.bodies[n];const ps=b&&Array.isArray(b.pictures)?b.pictures:null;if(!ps)return null;
    const m=ps.find(x=>!!x&&halfOf(x.texture)==='top');return !!m&&m.loaded===true&&m.held!==false;});
   P.info={loaded:loaded,light:String(r.light.top||'').split('+').indexOf('emissive')>=0};
  }
  // A texture object of the paint step's: which body, from its report (see the head of this file).
  function learn(P,s,x,t){
   if(t-P.learnAt<LEARN_MS||P.calls>=LEARN_MAX)return null;
   const api=global.threeBodyPuckPaint;
   if(!api||typeof api.report!=='function')return null;
   P.learnAt=t;P.calls++;
   const r=api.report();
   takeInfo(P,r);
   const label=String(s.comp).slice(0,50);
   const rows=(r&&Array.isArray(r.slots)?r.slots:[]).filter(q=>!!q&&q.part==='hand'&&q.paint===true&&q['reads-back']===true&&q['in-slot']!==false&&
    q.slot===s.slot&&q.component===label&&halfOf(q.texture)==='top');
   if(rows.length!==1)return null;
   const b=BODY_NAMES.indexOf(rows[0].shows);
   if(b<0)return null;
   P.tex.set(x,LETTERS[b]);P.learned++;
   return LETTERS[b];
  }
  function texLetter(P,s,t){
   let x=s.mat,tex=null;
   for(let d=0;x&&d<10;d++){const e=ownEntry(x.TextureParameterValues,PIC_COLOUR);if(e){tex=e.ParameterValue;break;}const p=x.Parent;if(!p||p===x)break;x=p;}
   if(!tex)return '?';
   if(P.tex.has(tex))return P.tex.get(tex);
   const h=halfOf(texName(tex));
   if(h!==null){const l=h==='top'?'g':'?';P.tex.set(tex,l);return l;}
   return learn(P,s,tex,t)||'?';
  }
  function lightLetter(s){
   const e=ownEntry(s.mat.VectorParameterValues,PIC_LIGHT);
   if(!e)return 'g';
   const v=e.ParameterValue;
   if(!finiteC(v))return '?';
   for(let b=0;b<3;b++)if(nearV(v.R,HUE[b][0]*PIC_STRENGTH)&&nearV(v.G,HUE[b][1]*PIC_STRENGTH)&&nearV(v.B,HUE[b][2]*PIC_STRENGTH))return LETTERS[b];
   let x=s.mat.Parent,g=null;
   for(let d=0;x&&d<10;d++){const pe=ownEntry(x.VectorParameterValues,PIC_LIGHT);if(pe){g=pe.ParameterValue;break;}const p=x.Parent;if(!p||p===x)break;x=p;}
   const parent=s.mat.Parent;
   if(!g&&parent&&typeof parent.K2_GetVectorParameterValue==='function')g=parent.K2_GetVectorParameterValue(PIC_LIGHT);
   return finiteC(g)&&nearV(v.R,g.R)&&nearV(v.G,g.G)&&nearV(v.B,g.B)?'g':'?';
  }
  function picOf(rec,t,hand){
   const P=rec.pic;
   let tops;
   try{tops=topSlots(P,hand);}catch(e){picError(rec,e);return '!!';}
   // One letter over every top-half slot: the same letter in each, else ? (! when one read threw; ? when none was found).
   const one=f=>{const seen=[];for(const s of tops){let l;try{l=f(s);}catch(e){picError(rec,e);l='!';}if(seen.indexOf(l)<0)seen.push(l);}
    if(seen.indexOf('!')>=0)return '!';return seen.length===1?seen[0]:'?';};
   return one(s=>texLetter(P,s,t))+one(lightLetter);
  }
  function wantOf(rec,row){
   const api=global.threeBodyPuckPaint;
   let active=false;
   try{active=!!api&&typeof api.isActive==='function'&&api.isActive()===true;}catch(e){active=false;}
   if(!active)return '??';
   const nx=row[COL['next-index']],me=row[COL['body-index']];
   if(typeof nx!=='number'||nx<0||nx>2||nx===me)return '??';
   const P=rec.pic;
   if(!P.info&&!P.infoAsked&&typeof api.report==='function'){P.infoAsked=true;P.calls++;try{takeInfo(P,api.report());}catch(e){}}
   const I=P.info;
   if(!I)return '??';
   const L=LETTERS[nx];
   return (I.loaded[nx]===true?L:I.loaded[nx]===false?'g':'?')+(I.light===true?L:'g');
  }
  function readRow(rec,t,f){
   const row=new Array(COLUMNS.length).fill(null);
   const cell=(name,fn)=>{const i=COL[name];try{const v=fn();if(v===undefined||v===null)throw Error('no value');row[i]=v;}catch(e){rec.colErrors[i]++;row[i]=null;}};
   row[0]=t;
   if(f===null)rec.colErrors[1]++;else row[1]=f;
   const ps=read(()=>pc.PlayerState);
   const pawn=read(()=>pc.K2_GetPawn());
   const need=o=>{if(!o)throw Error('missing');return o;};
   cell('body-index',()=>{const list=Array.from(need(ps).AvatarStates).map(s=>s?s.getPawn():null);return list.findIndex(p=>!!p&&p===need(pawn));});
   cell('next-index',()=>{const list=Array.from(need(ps).AvatarStates).map(s=>s?s.getPawn():null);const nx=need(ps).GetNextUncontrolledAvatar();return nx?list.findIndex(p=>!!p&&p===nx):-1;});
   let hand=null,handOk=false;
   try{hand=some(need(pawn).GetPrimaryEquippedItem());handOk=true;}catch(e){}
   cell('hand-item',()=>{if(!handOk)throw Error('hand');return hand?intern(rec,kindOf(hand)):-1;});
   cell('hand-slot',()=>{if(!handOk)throw Error('hand');return hand?num(hand.GetSlot()):-1;});
   cell('pending-item',()=>{const v=some(need(pawn).GetItemPendingEquip());return v?intern(rec,kindOf(v)):-1;});
   cell('pending-primary',()=>{const v=some(need(pawn).PendingPrimaryItem);return v?intern(rec,kindOf(v)):-1;});
   let puck=null;
   try{puck=pawn?puckOf(rec,pawn,handOk?hand:null):null;}catch(e){puck=null;}
   const cameIntoHand=!!puck&&hand===puck&&rec.lastHand!==puck;
   rec.lastHand=handOk?hand:null;
   cell('puck-state',()=>num(need(puck).GetCurrentState()));
   cell('equip-prog',()=>r3(num(need(puck).GetItemEquipProgress())));
   cell('been-equipped',()=>flag(need(puck).HasItemBeenEquipped()));
   let ability=null;
   try{ability=need(puck).GetPrimaryAbilityInstance();}catch(e){ability=null;}
   cell('ability-active',()=>flag(need(ability).bIsActive));
   let machine=null;
   try{machine=need(ability).ThrowSM;}catch(e){machine=null;}
   cell('throw-active',()=>flag(need(machine).IsActive()));
   cell('throw-state',()=>intern(rec,String(some(need(machine).GetCurrentStateName()))));
   cell('redeploy-state',()=>intern(rec,String(some(need(need(ps).RedeploySM).GetCurrentStateName()))));
   let anim=null,montage=null,montageOk=false;
   try{anim=need(need(pawn).Mesh1P.GetAnimInstance());montage=some(anim.GetCurrentActiveMontage());montageOk=true;}catch(e){}
   cell('arms-montage',()=>{if(!montageOk)throw Error('arms');return montage?intern(rec,text(montage)):-1;});
   cell('arms-at',()=>{if(!montageOk)throw Error('arms');return montage?r3(num(anim.Montage_GetPosition(montage))):-1;});
   cell('arms-section',()=>{if(!montageOk)throw Error('arms');return montage?intern(rec,String(some(anim.Montage_GetCurrentSection(montage)))):-1;});
   cell('body-montage',()=>{const m=some(need(need(pawn).Mesh.GetAnimInstance()).GetCurrentActiveMontage());return m?intern(rec,text(m)):-1;});
   cell('item-montage',()=>{const a=some(need(need(puck).GetItemMesh()).GetAnimInstance());if(!a)return -1;const m=some(a.GetCurrentActiveMontage());return m?intern(rec,text(m)):-1;});
   cell('arcs-active',()=>{const comps=arcsOf(rec,need(puck),cameIntoHand,t);if(!comps.length)return -1;let k=0;for(const c of comps)if(flag(c.IsActive())===1)k++;return k;});
   cell('puck-held',()=>flag(LibSpectreGameplay.IsPlayerActionHeld(need(pawn),PUCK)));
   const kv=counters(rec,t);
   for(let j=0;j<3;j++){const i=COL['key-choices']+j;if(rec.keys.failed)rec.colErrors[i]++;row[i]=kv[j];}
   rec.keys.failed=false;
   row[COL['test-press']]=rec.presses.some(p=>p.state==='down')?1:0;
   // (F1) pic and want: no material and no paint step is touched unless the puck is the item in hand.
   const slot=handOk&&hand?read(()=>hand.GetSlot()):null;
   if(!handOk||(hand&&typeof slot!=='number')){row[COL['paint-pic']]='??';row[COL['paint-want']]='??';}
   else if(!hand||slot!==PUCK_SLOT){row[COL['paint-pic']]='-';row[COL['paint-want']]='-';}
   else{
    row[COL['paint-pic']]=picOf(rec,t,hand);
    if(row[COL['paint-pic']].indexOf('!')>=0)rec.colErrors[COL['paint-pic']]++;
    row[COL['paint-want']]=wantOf(rec,row);
   }
   return row;
  }
  function keep(rec,row,kind){
   if(rec.rows.length>=MAX_ROWS){
    // At the bound the last look still ends the list: it takes the place of the row before it.
    if(kind==='last'){rec.rows[rec.rows.length-1]=row;}
    rec.rowsDropped++;return;
   }
   rec.rows.push(row);
  }
  function look(rec,kind,t,f){
   rec.looks++;
   if(f===null)rec.noFrame++;else rec.lastFrame=f;
   if(rec.firstFrame===null&&f!==null)rec.firstFrame=f;
   const row=readRow(rec,t,f);
   const cmp=row.slice();
   for(const [i,k] of STEPPED)cmp[i]=stepOf(cmp[i],k);
   const key=JSON.stringify(cmp.slice(2));
   if(kind==='first'||kind==='last'||key!==rec.lastKey)keep(rec,row,kind);
   rec.lastKey=key;
  }
  function release(rec,p,t){
   try{input(pc,PUCK,1);}catch(e){
    p['release-failed']=bad(e);
    // a later press's failed release: said in the recording's last error (the summary's release-failed is the first press's)
    if(p!==rec.press)rec.lastError='press '+(rec.presses.indexOf(p)+1)+' release: '+bad(e);
   }
   p.state='up';p.upMs=t;p.upFrame=frameNow();p.upWall=Date.now();rec.upFrame=p.upFrame;
  }
  // The presses in order: a release when its hold is over; then at most one press goes down, when its time has come,
  // no press is down and the engine frame is not the one of the release before it (so a release is always seen).
  function pressStep(rec,t){
   for(const p of rec.presses)if(p.state==='down'&&Date.now()-p.downWall>=HOLD_MS)release(rec,p,t);
   if(rec.presses.some(p=>p.state==='down'))return;
   for(const p of rec.presses){
    if(p.state!=='waiting')continue;
    if(t<p.at)return;
    if(rec.upFrame!==null&&frameNow()===rec.upFrame)return;
    let why=null;
    if(typeof input!=='function')why='engine test input unavailable';
    else if(keyDown())why='a key is down';
    if(why){p.state='refused';p.refused=why;continue;}
    try{input(pc,PUCK,0);p.state='down';p.downWall=Date.now();p.downMs=t;p.downFrame=frameNow();}
    catch(e){p.state='refused';p.refused=bad(e);continue;}
    return;
   }
  }
  function end(rec,why,lastLook){
   if(!rec.running)return;
   const t=Date.now()-rec.began;
   for(const p of rec.presses){if(p.state==='down')release(rec,p,t);if(p.state==='waiting')p.state='not-reached';}
   if(lastLook){try{look(rec,'last',t,frameNow());}catch(e){rec.loopErrors++;rec.lastError=bad(e);}}
   rec.running=false;rec.why=why;rec.ended=t;
   // No engine object is kept once a recording has ended.
   rec.puck=null;rec.arcs=null;rec.lastHand=null;
   rec.pic.item=null;rec.pic.comps=[];rec.pic.halves=new Map();rec.pic.tex=new Map();
   if(self.current===rec)self.current=null;
   if(self.timer!==null){try{clearInterval(self.timer);}catch(e){}self.timer=null;}
  }
  function pulse(){
   const rec=self.current;
   if(!rec||!rec.running){if(self.timer!==null){try{clearInterval(self.timer);}catch(e){}self.timer=null;}return;}
   const t=Date.now()-rec.began;
   if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc){end(rec,'controller-changed',false);return;}
   pressStep(rec,t);
   if(t>=rec.asked){end(rec,'finished',true);return;}
   const f=frameNow();
   if(f!==null&&f===rec.lastFrame)return;
   look(rec,'look',t,f);
  }
  function allRows(){let n=0;for(const r of self.list)n+=r.rows.length;return n;}
  function makeRoom(){
   while(self.list.length>=MAX_RECORDINGS||allRows()>MAX_ALL_ROWS-MAX_ROWS){
    const i=self.list.findIndex(r=>!r.running);
    if(i<0)break;
    self.list.splice(i,1);self.dropped++;
   }
  }
  const pressView=p=>({at:p.at,state:p.state,'down-ms':p.downMs,'down-frame':p.downFrame,'up-ms':p.upMs,'up-frame':p.upFrame,refused:p.refused});
  // ats: null (no press) or the press times in the order of the word (one to three).
  self.start=function(name,ms,ats){
   const at=ats===null?null:ats[0];
   if(self.current&&self.current.running)return {started:false,refused:'a recording is running ('+self.current.name+')'};
   if(!(ms>=1&&ms<=MAX_MS))return {started:false,refused:'the length must be 1 to '+MAX_MS+' ms'};
   if(ats!==null&&ats.length>1){
    for(let k=1;k<ats.length;k++)if(!(ats[k]>ats[k-1]))return {started:false,refused:'the press times must rise'};
    for(let k=1;k<ats.length;k++)if(!(ats[k-1]+HOLD_MS<ats[k]))return {started:false,refused:'each press and its hold must end before the next press'};
   }
   const lastAt=ats===null?null:ats[ats.length-1];
   if(at!==null&&!(at>=0&&lastAt+HOLD_MS<ms))return {started:false,refused:'the press and its hold must end before the recording'};
   if(self.list.some(r=>r.name===name))return {started:false,refused:'that label is already recorded'};
   if(at!==null){
    if(typeof input!=='function')return {started:false,refused:'engine test input unavailable'};
    if(keyDown())return {started:false,refused:'a key is down'};
   }
   makeRoom();
   const rec={name:name,asked:ms,began:Date.now(),running:true,why:null,ended:null,rows:[],names:[],fullNames:[],namesOverflow:0,
    colErrors:COLUMNS.map(()=>0),looks:0,noFrame:0,firstFrame:null,lastFrame:null,lastKey:null,rowsDropped:0,
    loopErrors:0,lastError:null,puck:null,arcs:null,lastHand:null,keys:{at:-1,values:[null,null,null],reads:0,present:null,failed:false},
    presses:(ats||[]).map(a=>({at:a,state:'waiting',downMs:null,downFrame:null,upMs:null,upFrame:null,refused:null})),upFrame:null,pic:picNew()};
   rec.press=rec.presses.length?rec.presses[0]:{at:null,state:'none',downMs:null,downFrame:null,upMs:null,upFrame:null,refused:null};
   self.list.push(rec);self.current=rec;
   look(rec,'first',0,frameNow());
   self.timer=setInterval(()=>{try{pulse();}catch(e){const r=self.current;if(r){r.loopErrors++;r.lastError=bad(e);if(r.loopErrors>=50)end(r,'too-many-errors',false);}}},1);
   const reply={started:true,'recording-label':name,'asked-ms':ms,'press-at':at,'hold-ms':at===null?null:HOLD_MS,'change-steps':STEPS_SAID,columns:COLUMNS};
   if(rec.presses.length>1)reply.presses=rec.presses.map(pressView);
   return reply;
  };
  function summary(rec){
   const p=rec.press;
   const s={'recording-label':rec.name,running:rec.running,why:rec.why,'asked-ms':rec.asked,'began-wall-ms':rec.began,'change-steps':STEPS_SAID,
    'ms-run':rec.running?Date.now()-rec.began:rec.ended,'look-count':rec.looks,'no-frame':rec.noFrame,
    'first-frame':rec.firstFrame,'last-frame':rec.lastFrame,'rows-kept':rec.rows.length,'rows-dropped':rec.rowsDropped,
    'press-at':p.at,'press-state':p.state,'press-down-ms':p.downMs,'press-down-frame':p.downFrame,
    'press-up-ms':p.upMs,'press-up-frame':p.upFrame,'press-held-ms':p.downWall!==undefined&&p.upWall!==undefined?p.upWall-p.downWall:null,
    'press-refused':p.refused,'release-failed':p['release-failed']||null,
    'errors-by-column':rec.colErrors.slice(),'names-overflow':rec.namesOverflow,
    'key-step-present':rec.keys.present,'key-step-reads':rec.keys.reads,
    'loop-errors':rec.loopErrors,'last-error':rec.lastError};
   if(rec.presses.length>1)s.presses=rec.presses.map(pressView);
   // (F1) only when the paint step's report was read or a read of pic threw: otherwise the summary is version 3's as it was
   const P=rec.pic;
   if(P.calls>0||P.firstError!==null)s['pic-reads']={'report-calls':P.calls,'textures-learned':P.learned,'first-error':P.firstError};
   return s;
  }
  // Pages: rows packed in order against a fixed budget, so the boundaries of the pages already full never move.
  function pages(rec){
   const list=[];let cur=[],used=0;
   for(const r of rec.rows){
    const b=JSON.stringify(r).length+1;
    if(used+b>ROWS_BUDGET&&cur.length){list.push(cur);cur=[];used=0;}
    cur.push(r);used+=b;
   }
   if(cur.length)list.push(cur);
   return list;
  }
  self.page=function(name,n){
   const rec=self.list.find(r=>r.name===name);
   if(!rec)return {error:'ERROR: no recording of that label','recording-labels':self.list.map(r=>r.name)};
   const all=pages(rec);
   return {'recording-label':name,page:n,pages:all.length,'rows-total':rec.rows.length,columns:COLUMNS,names:rec.names.slice(),
    'recording-state':summary(rec),rows:n>=1&&n<=all.length?all[n-1]:[]};
  };
  self.state=function(){
   const brief=r=>{const e={};r.colErrors.forEach((k,i)=>{if(k)e[COLUMNS[i]]=k;});
    return {'recording-label':r.name,running:r.running,why:r.why,'rows-kept':r.rows.length,'rows-dropped':r.rowsDropped,
     'press-state':r.press.state,'press-down-ms':r.press.downMs,'press-up-ms':r.press.upMs,'press-refused':r.press.refused,'column-errors':e,'loop-errors':r.loopErrors};};
   const res={running:self.current?self.current.name:null,'timer-set':self.timer!==null,'recordings-kept':self.list.length,
    'recordings-dropped':self.dropped,'key-step-present':!!global.threeBodyPuckKey,columns:COLUMNS,'recordings-omitted':0,'recording-list':self.list.map(brief)};
   while(res['recording-list'].length&&ascii(JSON.stringify(res)).length>STATE_BOUND){res['recording-list'].shift();res['recordings-omitted']++;}
   return res;
  };
  self.halt=function(why){if(self.current)end(self.current,why||'halted',false);};
  self.haltWord=function(){
   const rec=self.current;
   if(!rec)return {halted:false,why:'no recording is running'};
   end(rec,'halted',true);
   return {halted:true,'recording-state':summary(rec)};
  };
  return self;
 }
})();
