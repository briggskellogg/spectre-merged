// PROBE, for an unattended test session only (three bodies, stage 0: the reading
// run on today's two-body build). Not part of any build and not a step of the
// range setup. It reads how the puck looks: the puck item in hand, the flying
// projectile and the landed disc. It presses nothing: the throw is made by the
// runner's own 'puck' stage (or its 'gate' stage) while this probe watches.
// It calls no setter, makes no material instance, adds no listener and changes
// no rule, binding or saved setting. What it keeps is its own record,
// global.threeBodyLook, and one timer that ends by itself.
// Design: tools/pending/three-body/design.md, "Stage 0" and section 5.
// Terms: tools/pending/three-body/stage0/terms.md. Reader: tools/read-three-body-stage0.py.
//
// How it sees the three things (each a reading the game's own script makes):
//   in hand   pawn.GetPrimaryEquippedItem() whose GetSlot() is 32 (the puck's
//             slot: bundle 19276, 19580-19582)
//   flight    playerState.GetActiveRedeployActor() while LibDuality
//             .GetRedeployDisc(playerState) is null: the projectile registers
//             itself there at BeginPlay (68122)
//   disc      LibDuality.GetRedeployDisc(playerState) (70623-70625)
// Each is read when first seen and once more after it has settled (in hand
// 600 ms, flight 150 ms, disc 600 ms): the Blueprints set their visuals after
// the first moment (puck-swap.md section 4). The settled reading is the one
// kept; it says whether the material slots changed since the first sight.
//
// What is read of each: its class; every mesh component (K2_GetComponentsByClass
// (UMeshComponent)) with its mesh asset, the number of material slots
// (GetNumMaterials) and the material in each slot (GetMaterial); for every
// material its base material (GetBaseMaterial, as the bundle uses at 37399),
// its parent chain (Parent) and, for instances, the scalar, vector and texture
// parameters the instance itself overrides (ScalarParameterValues,
// VectorParameterValues, TextureParameterValues: names and values). Parameters
// of the base material that no instance overrides cannot be listed from script.
// Every Niagara component (UNiagaraComponent) with its asset (GetAsset), the
// value of the one colour parameter the original itself sets, 'Color' (68129),
// through the getter the bundle uses (GetVariableLinearColor, 37578), and the
// user parameters if a list of them can be reached (it is tried; if not, the
// field says so). For the flight also: bShowProjectileTrail and the client
// flag (the two gates before the original's colour call, 68127-68128), the
// trail's colour at every change, and the game's own team colour for the
// thrower's team.
//
// Pictures: when mod/probe/screen-shot.js is following ('follow-on'), this
// probe asks it for a picture at each first sight and each settled reading, and
// once more 1 s after the disc appears (in the gate stage the disc stays
// registered only about 1.3 to 1.5 s: logs/feel-swap5-gate.json, redeploy rows
// 6450 to 7729). This probe itself sends no command; the picture is taken by
// screen-shot.js, which hands the engine the console command 'shot showui'
// (screen-shot.js 60), and the engine then writes a PNG under
// %LOCALAPPDATA%\Spectre\Saved\Screenshots, which the runner moves to logs.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   start          begin watching (a new record; at most 120 s, and it ends by
//                  itself once all three have been read)
//   collect        (default) what has been seen, the trail's colour samples,
//                  the pictures asked for, how many pages of materials exist
//   hand, flight, disc   the reading of that one thing
//   materials-<n>  page n of the materials, each described once
//   stop           end the watch
// A reading that fails becomes the text 'ERROR: ...' in its own field and never
// a throw. Labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'collect');
 global.scriptStageWord='';
 const MAX_REPLY=44000,PAGE=36000,CAP_MS=120000,TICK_MS=10,PUCK_SLOT=32;
 const SETTLE={hand:600,flight:150,disc:600},DISC_LATE=1000,KINDS=['hand','flight','disc'];
 const out={probe:'three-body-look',version:1,word:word,'read-only':true};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const text=(o,n)=>o===undefined?undefined:(o===null?null:String(o).slice(0,n||110));
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const list=v=>Array.from(v);
 const pathOf=o=>{
  if(o===null||o===undefined)return null;
  try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,200);}catch(e){}
  return String(o).slice(0,200);
 };
 // Nothing of the engine's goes into a reply as an object: its own serialiser could write the whole thing out.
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
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  let st=global.threeBodyLook;
  if(word==='start'){
   if(st)halt(st,'replaced');
   st=global.threeBodyLook=make(pc);
   out.started=true;out.state=report(st);
  }
  else if(!st)out.error='ERROR: not started (the word start comes first)';
  else if(word==='collect')out.state=report(st);
  else if(KINDS.indexOf(word)>=0)out.subject=subject(st,word);
  else if(/^materials-\d+$/.test(word))Object.assign(out,materialPage(st,Number(word.slice(10))));
  else if(word==='stop'){halt(st,'word');out.state=report(st);}
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();

 function make(pc){
  const s={version:1,controller:pc,began:Date.now(),ended:0,active:true,why:'',ticks:0,errors:[],
   subjects:{hand:null,flight:null,disc:null},track:{},materials:{},order:[],trail:[],trailKey:'',pictures:[],timer:null};
  s.timer=setInterval(()=>{try{tick(s);}catch(e){fail(s,e);}},TICK_MS);
  return s;
 }
 function halt(s,why){
  if(s.timer!==null){try{clearInterval(s.timer);}catch(e){}s.timer=null;}
  if(s.active){s.active=false;s.why=why;s.ended=Date.now();}
 }
 function fail(s,e){if(s.errors.length<12)s.errors.push(String(e).slice(0,150));}
 function picture(s,label){
  try{
   const shots=global.screenShots;
   if(!shots||typeof shots.take!=='function'||s.pictures.length>=24)return;
   s.pictures.push([Date.now()-s.began,label,shots.take('puck '+label)===true]);
  }catch(e){fail(s,e);}
 }

 // ---- the watch: reads only
 function tick(s){
  const now=Date.now();
  s.ticks++;
  if(now-s.began>CAP_MS){halt(s,'time-cap');return;}
  const pc=s.controller;
  if(LibGameplay.GetPlayerController(GWorld,0)!==pc){halt(s,'controller-changed');return;}
  const pawn=pc.K2_GetPawn(),ps=pc.PlayerState;
  let item=null,puck=false,actor=null,disc=null;
  try{item=pawn.GetPrimaryEquippedItem();}catch(e){item=null;}
  if(item){try{puck=item.GetSlot()===PUCK_SLOT;}catch(e){puck=false;}}
  try{actor=ps.GetActiveRedeployActor();}catch(e){actor=null;}
  if(actor){try{disc=LibDuality.GetRedeployDisc(ps);}catch(e){disc=null;}}
  follow(s,'hand',puck?item:null,now,pawn);
  follow(s,'flight',actor&&!disc?actor:null,now,pawn);
  follow(s,'disc',disc||null,now,pawn);
  if(KINDS.every(k=>s.track[k]&&s.track[k].settled&&s.track[k].late))halt(s,'all-read');
 }
 function follow(s,kind,actor,now,pawn){
  const t=s.track[kind]||(s.track[kind]={actor:null,since:0,settled:false,late:false,ignore:false,sightings:0});
  if(!actor){t.actor=null;return;}
  if(t.actor!==actor){
   t.actor=actor;t.sightings++;
   // A settled reading is kept: a later puck of the same kind is counted, not read again.
   if(t.settled){t.ignore=true;return;}
   t.ignore=false;t.since=now;t.late=false;
   s.subjects[kind]=capture(s,kind,actor,pawn,now,0);
   picture(s,kind+' first');
   if(kind==='flight'){s.trail=[];s.trailKey='';}
  }
  if(t.ignore)return;
  const age=now-t.since;
  if(!t.settled&&age>=SETTLE[kind]){
   const first=s.subjects[kind],again=capture(s,kind,actor,pawn,now,age);
   again['first-sight']={'at-ms':first['at-ms'],slots:slotList(first)};
   again['slots-changed-since-first-sight']=JSON.stringify(slotList(first))!==JSON.stringify(slotList(again));
   s.subjects[kind]=again;t.settled=true;
   picture(s,kind+' settled');
   if(kind!=='disc')t.late=true;
  }
  if(kind==='disc'&&!t.late&&t.settled&&age>=DISC_LATE){t.late=true;picture(s,'disc late');}
  if(kind==='flight')sampleTrail(s,actor,age);
 }
 function slotList(c){return Array.isArray(c.meshes)?c.meshes.map(m=>[m.component,m['mesh-asset'],m.slots]):c.meshes;}

 // ---- one reading
 function capture(s,kind,actor,pawn,now,age){
  const c={seen:true,kind:kind,'at-ms':now-s.began,'ms-since-first-sight':age,actor:q(()=>text(actor)),
   'class-name':q(()=>text(actor.GetClass())),team:q(()=>actor.getTeam()),
   meshes:meshes(s,actor,12,undefined),niagara:niagara(actor)};
  if(kind==='hand'){
   const ability=q(()=>actor.GetPrimaryAbilityInstance()),A=failed(ability)?null:ability;
   c.slot=q(()=>actor.GetSlot());
   c.ability=failed(ability)?ability:text(ability);
   c['ability-active']=q(()=>A.bIsActive);
   c['throw-running']=q(()=>A.ThrowSM.IsActive());
   c['throw-state']=q(()=>String(A.ThrowSM.GetCurrentStateName()));
   const mesh=q(()=>A.ProjectileMesh),PM=failed(mesh)?null:mesh;
   c['ability-projectile-mesh']=failed(mesh)?mesh:pathOf(mesh);
   c['pawn-meshes']=q(()=>list(pawn.K2_GetComponentsByClass(UMeshComponent)).slice(0,24).map(m=>{
    const a=meshAsset(m);return [String(m).slice(0,80),a.path,q(()=>m.IsVisible())];}));
   // The mesh the throw attaches to the hand (16563-16572): the pawn's components that carry that very asset.
   c['attached-puck-meshes']=PM?meshes(s,pawn,6,PM):null;
  }else if(kind==='flight'){
   c['show-trail']=q(()=>actor.bShowProjectileTrail);
   c['is-client']=q(()=>global._IS_CLIENT);
   c['trail-component']=q(()=>text(actor.NiagaraTrail));
   c['trail-colour']=trailColour(actor);
   c['thrower-team']=q(()=>actor.GetInstigator().getTeam());
   c['ability-team-colour']=q(()=>{const v=LibScript.GetAbilityTeamColor(actor.GetInstigator().getTeam(),null);
    if(!v||typeof v.R!=='number')throw Error('no colour returned');return {r:r3(v.R),g:r3(v.G),b:r3(v.B),a:r3(v.A)};});
  }else{
   c['pawn-to-redeploy']=q(()=>text(actor.PawnToRedeploy));
   c['redeploy-in-progress']=q(()=>s.controller.PlayerState.IsRedeployInProgress());
   c['machine-running']=q(()=>actor.RedeployDiscStateMachine.IsActive());
   c['machine-state']=q(()=>String(actor.RedeployDiscStateMachine.GetCurrentStateName()));
  }
  return c;
 }
 function meshAsset(c){
  let o;
  try{o=c.SkeletalMesh;}catch(e){o=undefined;}
  if(o!==undefined)return {kind:'skeletal',object:o,path:pathOf(o)};
  try{o=c.StaticMesh;}catch(e){o=undefined;}
  if(o!==undefined)return {kind:'static',object:o,path:pathOf(o)};
  return {kind:'unknown',object:null,path:'ERROR: neither mesh field can be read on this component'};
 }
 function meshes(s,owner,cap,only){
  const comps=q(()=>list(owner.K2_GetComponentsByClass(UMeshComponent)));
  if(failed(comps))return comps;
  const rows=[];
  for(const c of comps){
   if(rows.length>=cap)break;
   const asset=meshAsset(c);
   if(only!==undefined&&asset.object!==only)continue;
   const row={component:q(()=>text(c)),'mesh-kind':asset.kind,'mesh-asset':asset.path,visible:q(()=>c.IsVisible()),
    'slot-count':q(()=>c.GetNumMaterials()),slots:[]};
   const n=typeof row['slot-count']==='number'?Math.min(row['slot-count'],8):0;
   for(let i=0;i<n;i++)row.slots.push(q(()=>material(s,c.GetMaterial(i),0)));
   row['slot-names']=q(()=>list(c.GetMaterialSlotNames()).slice(0,8).map(x=>String(x).slice(0,60)));
   rows.push(row);
  }
  if(only===undefined&&comps.length>cap)rows.push({component:'ERROR: '+(comps.length-cap)+' more mesh components not listed (bound)'});
  return rows;
 }
 // A material is described once, under its path; a slot holds the path.
 function material(s,m,depth){
  if(m===null||m===undefined)return null;
  const key=pathOf(m);
  if(s.materials[key]||depth>8)return key;
  if(s.order.length>=80)return key;
  const d={path:key,object:String(m).slice(0,110)};
  s.materials[key]=d;s.order.push(key);
  d['base-material']=q(()=>pathOf(m.GetBaseMaterial()));
  let parent;
  try{parent=m.Parent;}catch(e){parent=undefined;}
  d['is-instance']=parent!==undefined;
  d.parent=parent===undefined||parent===null?null:material(s,parent,depth+1);
  if(parent!==undefined){
   const name=p=>String(p.ParameterInfo.Name).slice(0,60);
   d.scalars=params(()=>m.ScalarParameterValues,48,p=>[name(p),r3(p.ParameterValue)]);
   d.vectors=params(()=>m.VectorParameterValues,32,p=>{const v=p.ParameterValue;return [name(p),r3(v.R),r3(v.G),r3(v.B),r3(v.A)];});
   d.textures=params(()=>m.TextureParameterValues,24,p=>[name(p),pathOf(p.ParameterValue)]);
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
 function colourOf(comp){
  return q(()=>{
   const v=comp.GetVariableLinearColor('Color');
   const x=(v&&typeof v==='object'&&v.$!==undefined)?v.$:v;
   if(!x||typeof x.R!=='number')throw Error('no colour returned: '+String(v).slice(0,60));
   const o={r:r3(x.R),g:r3(x.G),b:r3(x.B),a:r3(x.A)};
   if(v&&typeof v.bIsValid==='boolean')o.valid=v.bIsValid;
   return o;
  });
 }
 function trailColour(actor){
  let trail;
  try{trail=actor.NiagaraTrail;}catch(e){return bad(e);}
  if(trail===undefined||trail===null)return 'ERROR: no trail component on this actor';
  return colourOf(trail);
 }
 function userParameters(asset,comp){
  // Tried, not known: whether a parameter store's list can be reached from script in this build.
  const names=store=>list(store.SortedParameterOffsets).slice(0,40).map(v=>String(v&&v.Name!==undefined?v.Name:v).slice(0,60));
  const tries=[];
  for(const pair of [['asset-exposed-parameters',()=>asset.ExposedParameters],['component-override-parameters',()=>comp.OverrideParameters]]){
   const r=q(()=>names(pair[1]()));
   if(!failed(r))return {route:pair[0],names:r};
   tries.push(pair[0]+': '+r.slice(7,70));
  }
  return 'ERROR: no list of user parameters can be reached from script ('+tries.join('; ')+')';
 }
 function niagara(actor){
  const comps=q(()=>list(actor.K2_GetComponentsByClass(UNiagaraComponent)));
  if(failed(comps))return comps;
  return comps.slice(0,8).map(c=>{
   let asset;
   try{asset=c.GetAsset();}catch(e){try{asset=c.Asset;}catch(e2){asset=undefined;}}
   return {component:q(()=>text(c)),asset:asset===undefined?'ERROR: the asset cannot be read':pathOf(asset),
    active:q(()=>c.IsActive()),visible:q(()=>c.IsVisible()),'colour-parameter':colourOf(c),
    'user-parameters':asset?userParameters(asset,c):null};
  });
 }
 function sampleTrail(s,actor,age){
  if(s.trail.length>=24)return;
  const colour=trailColour(actor),team=q(()=>actor.getTeam());
  const row=[failed(colour)?colour:[colour.r,colour.g,colour.b,colour.a],team];
  const key=JSON.stringify(row);
  if(key!==s.trailKey){s.trailKey=key;s.trail.push([age].concat(row));}
 }

 // ---- replies
 function pages(s){
  const all=[];
  let current=[],size=0;
  for(const key of s.order){
   const length=JSON.stringify(s.materials[key]).length;
   if(current.length&&size+length>PAGE){all.push(current);current=[];size=0;}
   current.push(key);size+=length;
  }
  if(current.length)all.push(current);
  return all;
 }
 function report(s){
  const subjects={};
  for(const k of KINDS){
   const c=s.subjects[k],t=s.track[k]||{};
   subjects[k]=c?{seen:true,'at-ms':c['at-ms'],settled:!!t.settled,sightings:t.sightings||0,actor:c.actor}:{seen:false};
  }
  return {running:s.active&&s.timer!==null,why:s.why,'ms-running':(s.active?Date.now():s.ended)-s.began,ticks:s.ticks,subjects:subjects,
   'material-count':s.order.length,'material-pages':pages(s).length,'trail-samples':s.trail,pictures:s.pictures,
   'pictures-following':!!(global.screenShots&&global.screenShots.follow),errors:s.errors};
 }
 function subject(s,kind){
  const c=s.subjects[kind];
  if(!c)return {seen:false,kind:kind};
  return Object.assign({settled:!!(s.track[kind]&&s.track[kind].settled)},c);
 }
 function materialPage(s,n){
  const all=pages(s);
  if(!(n>=1&&n<=all.length))return {page:n,pages:all.length,materials:[],'beyond-last-page':true};
  return {page:n,pages:all.length,materials:all[n-1].map(k=>s.materials[k])};
 }
})();
