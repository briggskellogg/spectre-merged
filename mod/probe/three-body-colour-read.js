// PROBE, for an unattended test session only (three bodies, stage 5). Not part of any build and not a step of the
// range setup. It reads what mod/three-body-colours.js reports and what the game's own objects hold now. It calls
// no setter, writes no field, makes no material instance and adds no listener. What it keeps is its own record of
// the word 'watch', global.threeBodyColourWatch, and that word's one timer, which ends by itself.
// Terms: tools/pending/three-body/stage5/terms.md. Reader: tools/read-three-body-stage5.py.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   state      the step's own report (global.localThreeBodyColours.report()), or 'absent'
//   markers    per body of the player state's list: is there a PlayerIndicator, IsVisible(), its Label as text,
//              IndicatorIcon.Color, the path of IndicatorIcon.IconTexture, the draw flags bDrawLabelOnTopOfIcon,
//              bDrawDistance and bShowHealth (as draw-label-on-top, draw-distance, show-health); whether the body
//              is in control or next
//   originals  (default) the colour values the parts hold now, read straight from the game's objects: per body the
//              puck item of its inventory (slot 32) and the Color of its NS_Duality_Recall_Puck component; and,
//              if one is out now, the projectile's trail and the disc's path, ring and Emissive Color per slot
//   watch      begin a watch (a new record; it ends by itself after 90 s, or 2 s after a landed disc has gone):
//              every 20 ms each part's colour is read and kept at every change, with the moment and the object
//   watched    end the watch and give its record
// The disc stays registered only about 1.3 to 1.5 s in the gate stage (three-body-look.js 43-45), and the look
// probe describes each material once, at its first sight (three-body-look.js 241-244); so the disc's Emissive
// Color after the step has written it is read here, by the watch.
// A reading that fails becomes the text 'ERROR: ...' in its own field and never a throw. Labels are lower-case and
// hyphenated on purpose: the engine rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'originals');
 global.scriptStageWord='';
 const MAX_REPLY=44000,PUCK_SLOT=32,TICK_MS=20,CAP_MS=90000,AFTER_DISC_MS=2000,SAMPLES=24;
 const NAMES=['alpha','beta','omega'];
 const ASSET={'hand-arcs':'ns_duality_recall_puck',path:'ns_duality_recall_path',ring:'ns_duality_recall_spawn'};
 const EMISSIVE='Emissive Color';
 const out={probe:'three-body-colour-read',version:1,word:word,'read-only':true};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const text=(o,n)=>o===undefined?undefined:(o===null?null:String(o).slice(0,n||90));
 const pathOf=o=>{
  if(o===null||o===undefined)return null;
  try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,200);}catch(e){}
  return String(o).slice(0,200);
 };
 const clean=(v,d)=>{
  if(v===null||typeof v!=='object')return v;
  let engine=false;
  try{engine=typeof v.toJSON==='function';}catch(e){engine=true;}
  if(engine||d>12)return 'ERROR: an engine object where a value was expected: '+String(v).slice(0,80);
  if(Array.isArray(v))return v.map(x=>clean(x,d+1));
  const o={};
  for(const k of Object.keys(v))o[k]=clean(v[k],d+1);
  return o;
 };
 const finish=()=>{
  let s;
  try{s=JSON.stringify(clean(out,0));}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 const four=c=>{
  if(!c||typeof c.R!=='number')throw Error('no colour: '+String(c).slice(0,60));
  return [r4(c.R),r4(c.G),r4(c.B),r4(c.A)];
 };
 function niagaraColour(c){
  return q(()=>{
   const v=c.GetVariableLinearColor('Color');
   const x=(v&&typeof v==='object'&&v.$!==undefined)?v.$:v;
   if(v&&v.bIsValid===false)return 'ERROR: no Color parameter (bIsValid false)';
   return four(x);
  });
 }
 function emissive(mi){
  return q(()=>{
   for(const p of Array.from(mi.VectorParameterValues||[]))
    if(String(p.ParameterInfo.Name)===EMISSIVE)return four(p.ParameterValue);
   return 'ERROR: the instance overrides no Emissive Color';
  });
 }
 function assetName(c){
  let a;
  try{a=c.GetAsset();}catch(e){return bad(e);}
  return String(pathOf(a)||'').toLowerCase().split('.').pop();
 }
 const niagaraOf=actor=>{try{return Array.from(actor.K2_GetComponentsByClass(UNiagaraComponent));}catch(e){return [];}};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  const ps=pc.PlayerState;
  const states=Array.from(ps.AvatarStates);
  const pawn=q(()=>pc.K2_GetPawn()),next=q(()=>ps.GetNextUncontrolledAvatar());
  const indexOf=p=>{const i=states.findIndex(s=>{try{return s.getPawn()===p;}catch(e){return false;}});return i<0?null:i;};
  out.bodies=states.length;
  out['in-control-index']=failed(pawn)?pawn:indexOf(pawn);
  out['next-index']=failed(next)?next:indexOf(next);
  const step=global.localThreeBodyColours;
  out.step=step===undefined||step===null?'absent':{present:true,active:q(()=>step.isActive())};
  if(word==='state'){
   out.state=step?q(()=>step.report()):'absent';
  }else if(word==='markers'){
   out.markers=states.map((s,i)=>{
    const row={index:i,'expected-name':NAMES[i]||null};
    const p=q(()=>s.getPawn());
    if(failed(p)||!p){row.error=failed(p)?p:'ERROR: no pawn';return row;}
    row['in-control']=p===pawn;row['is-next']=p===next;
    const ind=q(()=>p.PlayerIndicator);
    row.marker=!failed(ind)&&!!ind;
    if(!row.marker){row.error=failed(ind)?ind:'ERROR: no PlayerIndicator';return row;}
    row.visible=q(()=>ind.IsVisible());
    row.label=q(()=>String(ind.Label).slice(0,60));
    row.colour=q(()=>four(ind.IndicatorIcon.Color));
    row.texture=q(()=>pathOf(ind.IndicatorIcon.IconTexture));
    // Three draw flags of the same component class, read only: the game writes the first two on map pings
    // (bundle 27700-27701) and the third from the sponsor (78205). Not written by the step.
    row['draw-label-on-top']=q(()=>ind.bDrawLabelOnTopOfIcon);
    row['draw-distance']=q(()=>ind.bDrawDistance);
    row['show-health']=q(()=>ind.bShowHealth);
    return row;
   });
  }else if(word==='originals'){
   out.pucks=states.map((s,i)=>{
    const row={index:i};
    const p=q(()=>s.getPawn());
    if(failed(p)||!p){row.error=failed(p)?p:'ERROR: no pawn';return row;}
    // The inventory as mod/probe/item-switch.js 197 and mod/local-combat.js 87 read it.
    const items=q(()=>Array.from(p.AvatarState.GetAllInventoryItems().OutItems));
    if(failed(items)){row.error=items;return row;}
    const puck=items.find(x=>{try{return x.GetSlot()===PUCK_SLOT;}catch(e){return false;}});
    if(!puck){row.error='ERROR: no item in slot 32';return row;}
    row.item=text(puck);
    row['in-hand']=q(()=>p.GetPrimaryEquippedItem()===puck);
    row.arcs=niagaraOf(puck).filter(c=>assetName(c)===ASSET['hand-arcs']).slice(0,4).map(c=>({component:text(c),colour:niagaraColour(c)}));
    return row;
   });
   const actor=q(()=>ps.GetActiveRedeployActor());
   const disc=failed(actor)||!actor?null:q(()=>LibDuality.GetRedeployDisc(ps));
   out['redeploy-actor']=failed(actor)?actor:text(actor);
   if(actor&&!failed(actor)&&!disc){
    out.trail=q(()=>{const t=actor.NiagaraTrail;if(!t)throw Error('no trail component');return {component:text(t),colour:niagaraColour(t)};});
   }
   if(disc&&!failed(disc))out.disc=discParts(disc);
  }else if(word==='watch'){
   const old=global.threeBodyColourWatch;
   if(old)halt(old,'replaced');
   const w=global.threeBodyColourWatch=make(pc,ps,states);
   out.started=true;out.watch=summary(w);
  }else if(word==='watched'){
   const w=global.threeBodyColourWatch;
   if(!w)out.error='ERROR: no watch (the word watch comes first)';
   else{halt(w,'word');out.watch=record(w);}
  }else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 function discParts(disc){
  const d={actor:text(disc),'pawn-to-redeploy':q(()=>text(disc.PawnToRedeploy)),niagara:[],slots:[]};
  for(const c of niagaraOf(disc).slice(0,8))d.niagara.push({component:text(c),asset:assetName(c),colour:niagaraColour(c)});
  const mesh=q(()=>disc.PuckStaticMesh);
  const n=failed(mesh)||!mesh?0:q(()=>mesh.GetNumMaterials());
  for(let i=0;typeof n==='number'&&i<n&&i<8;i++){
   const mi=q(()=>mesh.GetMaterial(i));
   if(failed(mi)||!mi){d.slots.push({slot:i,error:failed(mi)?mi:'ERROR: empty slot'});continue;}
   d.slots.push({slot:i,material:text(mi),dynamic:q(()=>typeof mi.SetVectorParameterValue==='function'),'emissive-color':emissive(mi)});
  }
  return d;
 }

 // ---- the watch: reads only
 function make(pc,ps,states){
  const w={began:Date.now(),ended:0,active:true,why:'',ticks:0,errors:[],timer:null,pc,ps,states,
   keys:{},samples:{},'disc-first-ms':null,'disc-gone-ms':null,'flight-first-ms':null,'hand-first-ms':null,targets:[]};
  w.timer=setInterval(()=>{try{tick(w);}catch(e){if(w.errors.length<12)w.errors.push(String(e).slice(0,150));}},TICK_MS);
  return w;
 }
 function halt(w,why){
  if(w.timer!==null){try{clearInterval(w.timer);}catch(e){}w.timer=null;}
  if(w.active){w.active=false;w.why=why;w.ended=Date.now();}
 }
 function sample(w,kind,obj,colour,age){
  const key=JSON.stringify([text(obj,60),colour]);
  if(w.keys[kind]===key)return;
  w.keys[kind]=key;
  const list=w.samples[kind]||(w.samples[kind]=[]);
  if(list.length<SAMPLES)list.push([age,text(obj,60),colour]);
 }
 function tick(w){
  const age=Date.now()-w.began;
  w.ticks++;
  if(age>CAP_MS){halt(w,'time-cap');return;}
  if(LibGameplay.GetPlayerController(GWorld,0)!==w.pc){halt(w,'controller-changed');return;}
  const ps=w.ps,pawn=w.pc.K2_GetPawn();
  let item=null;
  try{item=pawn.GetPrimaryEquippedItem();}catch(e){item=null;}
  if(item){let slot=null;try{slot=item.GetSlot();}catch(e){}if(slot!==PUCK_SLOT)item=null;}
  if(item){
   if(w['hand-first-ms']===null)w['hand-first-ms']=age;
   for(const c of niagaraOf(item))if(assetName(c)===ASSET['hand-arcs'])sample(w,'hand-arcs',c,niagaraColour(c),age);
  }
  let actor=null,disc=null;
  try{actor=ps.GetActiveRedeployActor();}catch(e){actor=null;}
  if(actor){try{disc=LibDuality.GetRedeployDisc(ps);}catch(e){disc=null;}}
  if(actor&&!disc){
   if(w['flight-first-ms']===null)w['flight-first-ms']=age;
   let t=null;try{t=actor.NiagaraTrail;}catch(e){t=null;}
   if(t)sample(w,'trail',t,niagaraColour(t),age);
  }
  if(disc){
   if(w['disc-first-ms']===null)w['disc-first-ms']=age;
   const to=q(()=>{const p=disc.PawnToRedeploy;const i=w.states.findIndex(s=>s.getPawn()===p);return i<0?null:i;});
   if(w.targets.length<8&&(!w.targets.length||w.targets[w.targets.length-1][1]!==to))w.targets.push([age,to]);
   for(const c of niagaraOf(disc)){
    const name=assetName(c);
    if(name===ASSET.path)sample(w,'path',c,niagaraColour(c),age);
    else if(name===ASSET.ring)sample(w,'ring',c,niagaraColour(c),age);
   }
   let mesh=null;try{mesh=disc.PuckStaticMesh;}catch(e){mesh=null;}
   let n=0;try{n=mesh?mesh.GetNumMaterials():0;}catch(e){n=0;}
   for(let i=0;i<n&&i<8;i++){
    let mi=null;try{mi=mesh.GetMaterial(i);}catch(e){mi=null;}
    if(mi)sample(w,'disc-emissive-'+i,mi,emissive(mi),age);
   }
  }else if(w['disc-first-ms']!==null){
   if(w['disc-gone-ms']===null)w['disc-gone-ms']=age;
   if(age-w['disc-gone-ms']>=AFTER_DISC_MS)halt(w,'disc-gone');
  }
 }
 function summary(w){
  return {running:w.active&&w.timer!==null,why:w.why,'ms-running':(w.active?Date.now():w.ended)-w.began,ticks:w.ticks};
 }
 function record(w){
  return Object.assign(summary(w),{'hand-first-ms':w['hand-first-ms'],'flight-first-ms':w['flight-first-ms'],'disc-first-ms':w['disc-first-ms'],
   'disc-gone-ms':w['disc-gone-ms'],'disc-targets':w.targets,samples:w.samples,errors:w.errors});
 }
})();
