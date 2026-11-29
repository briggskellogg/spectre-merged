// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. A measurement: it changes nothing in the game, sends
// no input and stands in for nothing. Unmeasured: it has never run in the game.
//
// What it is for. Does the range dummy react to a hit, and does that change when
// the victim's per-hit event (mod/candidate/victim-events.js) is broadcast?
// tools/pending/presentation/enemy-hits.md, B3 and B5: HitReaction and
// StartHitReactionTimeline are Blueprint events of the pawn (78355-78358,
// 78561-78572) with no caller in the script; their caller is either the impact
// cue (runs locally) or a Blueprint bound to the pawn's OnTakeAnyDamage (silent
// in standalone). This records the dummy's body once per rendered frame, so two
// range entries (without and with the candidate) can be compared.
//
// Words (global.scriptStageWord, set by the runner's 'script:' stage):
//   start        begin watching the range dummy, for at most 60 s
//   collect      stop watching (listeners removed) and return the result; rows
//                come in pages: each 'collect' continues from where the last one
//                ended (global.hitReactionFrom), 'collect.<n>' starts at row n.
//                The first page (from row 0) carries the summary, shortened if it
//                would pass 36,000 characters ("trimmed" lists what was shortened).
//                A page holds an estimated 250 rows (from the row width, not measured);
//                a moving idle body gives a row nearly every frame, so two collects
//                carry only the first seconds of rows;
//                the per-hit figures in the summary are computed from every frame.
//   stop         stop watching and remove every listener; the data stays for collect
//   state        (default) say how far the watch is
//
// What is read, per rendered frame (setInterval(fn,1), as the feel probe's
// sampleMs 1 "records every rendered frame", mod/probe/feel-probe-start.js 17):
//  - points of the dummy's mesh relative to the actor (LibMath.InverseTransformLocation
//    of the actor's transform, as the script does at 16434): up to five bones or
//    sockets chosen at start from the mesh's own names (head, the highest spine
//    bone, pelvis, right hand, left foot, whichever exist; GetAllSocketNames and
//    GetBoneName), the mesh component's own origin, and the actor's location
//    against where that pawn was first seen;
//  - the mesh's anim instance: GetCurrentActiveMontage, Montage_GetPosition,
//    IsAnyMontagePlaying; IsAnySimulatingPhysics of the mesh; the actor's bHidden
//    and the mesh's IsVisible; the avatar's getHealth and getArmor (as the feel
//    probe reads them, feel-probe-start.js 113).
// A row is kept only when a point moved more than 0.5 cm, the montage position
// moved more than 0.05 s, or any other column changed, against the last row kept.
// The per-hit figures are computed from every frame, not from the rows.
// Hits: an own listener on the local player state's DidDamage (what the damage
// feedback adapter raises, one tick after the game applied the damage). Heard
// broadcasts: own listeners on the dummy pawn's OnTakeAnyDamage and on both
// player states' EventReceived. Listener counts of those delegates cannot be read
// from script; IsBound() can, and is read before this probe adds its own.
// The dummy is found by class name (BP_Spectre_Bot_ShootingRange_Dummy_C, as the
// feel probe finds it) every 200 ms and whenever reading it fails; a new pawn
// (the range replaces the dummy about 1.5 s after it dies) is attached afresh.
//
// The summary, per hit: the largest displacement of each point in the 300 ms
// before the hit (against the frame 300 ms before) and in the 600 ms after it
// (against the last frame before the hit), the montage at the hit and any montage
// that started (or restarted) after it, and how many OnTakeAnyDamage broadcasts
// were heard from 50 ms before to 600 ms after. Besides: the same displacement
// over consecutive 600 ms windows with no hit from 1 s before to 50 ms after
// ("idle"), and, for every point, the median and largest post-hit displacement
// over the non-kill hits on the dummy whose 600 ms ran on one pawn.
// Labels are lower-case and hyphenated on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const watch=global.hitReactionWatch;
 const reply=x=>JSON.stringify(x);
 if(word==='state')return reply(watch?watch.status():{watching:false});
 if(word==='stop'){
  if(!watch)return reply({stopped:false,reason:'no watch in this script context'});
  watch.stop('stopped');
  return reply(Object.assign({stopped:true},watch.status()));
 }
 const paged=/^collect(?:\.(\d+))?$/.exec(word);
 if(paged){
  if(!watch)return reply({collected:false,reason:'no watch in this script context'});
  watch.stop('collected');
  const all=watch.rows.length;
  const from=Math.max(0,Math.min(all,paged[1]!==undefined?Number(paged[1]):(global.hitReactionFrom|0)));
  const rest=from?{from}:Object.assign({from},watch.summary());
  // The summary itself is kept under 36,000 characters so that the reply stays below the
  // 49,000 at which a reply is cut: the least needed parts are shortened first, and "trimmed" says which.
  const fits=()=>JSON.stringify(rest).length<=36000;
  if(!from&&!fits()){
   rest.trimmed=[];
   const steps=[
    ['events',()=>{rest['events-dropped']+=Math.max(0,rest.events.length-20);rest.events=rest.events.slice(0,20);}],
    ['delegates',()=>{rest.delegates=rest.delegates.map(d=>({label:d.label,at:d.at,count:d.count,bound:d.bound}));}],
    ['found',()=>{if(rest.found)rest.found=Object.assign({},rest.found,{'first-names':[]});rest.pawns=rest.pawns.slice(0,4);}],
    ['hits',()=>{rest.hits=rest.hits.slice(0,12);}],
    ['events-all',()=>{rest['events-dropped']+=rest.events.length;rest.events=[];}]];
   for(const step of steps){if(fits())break;step[1]();rest.trimmed.push(step[0]);}
  }
  const rows=[];
  let used=JSON.stringify(rest).length+80,next=from;
  for(;next<all;next++){
   const length=JSON.stringify(watch.rows[next]).length+1;
   if(used+length>40000&&rows.length)break;
   if(used+length>46000)break;
   rows.push(watch.rows[next]);used+=length;
  }
  global.hitReactionFrom=next;
  // "total" and "next" lead the reply so a caller can page without parsing it.
  return reply(Object.assign({collected:true,total:all,next},rest,{rows}));
 }
 if(word!=='start')return reply({started:false,reason:'unknown word '+word});
 const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!pc||!String(pc).includes('ShootingRangeController')||global.Merged)return reply({started:false,reason:'original standalone range required'});
 if(watch&&watch.running)return reply({started:false,reason:'a watch is already running'});
 if(watch&&typeof watch.stop==='function')watch.stop('replaced');
 const ps=pc.PlayerState;
 const pawnclass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
 const limit=60000,threshold=0.5,montagestep=0.05,maxrows=12000,ringms=450,before=300,after=600,windowms=600;
 const r1=v=>Math.round(v*10)/10,r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
 const w={running:true,began:Date.now(),why:'',ended:null,rows:[],dropped:0,hits:[],events:[],'events-dropped':0,windows:[],
  pawns:[],montages:[],points:null,found:null,delegates:[],errors:[],frames:0,'no-dummy-frames':0,'read-failures':0,
  'victim-events-installed':!!(global.localVictimEvents&&global.localVictimEvents.active),
  'adapter-version':global.localDamageFeedback?global.localDamageFeedback.version:null};
 global.hitReactionWatch=w;
 global.hitReactionFrom=0;
 const at=()=>Date.now()-w.began;
 const note=e=>{if(w.errors.length<20)w.errors.push(String(e).slice(0,160));};
 const record=x=>{if(w.events.length<300)w.events.push(x);else w['events-dropped']++;};
 const mark=text=>{try{if(global.soundCapture)global.soundCapture.mark(text);}catch(e){}};
 const frame=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return null;}};
 const get=f=>{try{const v=f();return typeof v==='number'?r3(v):(typeof v==='boolean'?(v?1:0):(v===undefined?null:v));}catch(e){return null;}};
 const removers=[];
 // One own listener; returns its remover (also kept for stop).
 const listen=(d,fn,label)=>{
  try{const handle=d.Add(fn);const remove=()=>{try{d.Remove(handle);}catch(e){}};removers.push(remove);return remove;}
  catch(e){note(label+': '+e);return null;}
 };
 // What script can read of a delegate's bindings: IsBound only. The object's own keys are listed to show what it offers.
 const bindings=(label,d)=>{
  const r={label,at:at(),count:'not readable'};
  try{r.bound=!!d.IsBound();}catch(e){r.bound='not readable';}
  try{r.kind=typeof d;r.keys=Object.keys(d).slice(0,12).map(String);}catch(e){}
  try{const proto=Object.getPrototypeOf(d);r['proto-keys']=proto?Object.getOwnPropertyNames(proto).slice(0,16).map(String):[];}catch(e){}
  if(w.delegates.length<24)w.delegates.push(r);
  return r;
 };
 // Pawns that could not be read (destroyed or being destroyed) are not attached again. (No Set
 // size is read: the engine rewrites that word in script text.)
 const broken=new Set();
 const finddummy=()=>{
  try{return Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnclass).OutActors).find(a=>!broken.has(a)&&/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;}
  catch(e){note('find: '+e);return null;}
 };
 const choose=mesh=>{
  const names=[];let bones=0;
  try{for(const n of Array.from(mesh.GetAllSocketNames()||[]))names.push(String(n));}catch(e){note('socket names: '+e);}
  try{bones=mesh.GetNumBones();for(let i=0;i<bones&&i<400;i++){const n=String(mesh.GetBoneName(i));if(!names.includes(n))names.push(n);}}catch(e){note('bone names: '+e);}
  const groups=[[/^head$/i,/head/i],[/^spine_?0?3$/i,/^spine_?0?2$/i,/spine/i,/chest/i],[/^pelvis$/i,/pelvis|hips/i],[/^hand_r$/i,/hand/i],[/^foot_l$/i,/foot/i]];
  const picked=[];
  for(const group of groups){for(const re of group){const n=names.find(x=>re.test(x)&&!picked.includes(x));if(n){picked.push(n);break;}}}
  if(!picked.length)for(const n of names.slice(0,3))picked.push(n);
  return {picked,'name-count':names.length,'bone-count':bones,'first-names':names.slice(0,40)};
 };
 const indexof=(list,name,cap)=>{let i=list.indexOf(name);if(i<0){if(list.length>=cap)return -2;list.push(name);i=list.length-1;}return i;};
 let pawncount=0,current=null,lastscan=-1e9,dummystate=null,dummystatelisten=null,ring=[],win=null,lastrow=null;
 const detach=()=>{if(current&&current.remove)current.remove();current=null;};
 const attach=pawn=>{
  const index=pawncount++;
  const info={name:String(pawn).slice(1,60),at:at(),frame:frame()};
  if(w.pawns.length<16)w.pawns.push(info);
  let mesh=null,avatar=null,state=null;
  try{mesh=pawn.Mesh;}catch(e){note('mesh: '+e);}
  try{avatar=pawn.AvatarState;}catch(e){}
  try{state=avatar.GetOwningPlayerState();}catch(e){}
  if(!state){try{state=ASpectrePlayerState.Cast(avatar.GetOwner());}catch(e){}}
  if(!w.points&&mesh){const c=choose(mesh);w.points=c.picked;w.found=c;}
  info.missing=(w.points||[]).filter(n=>{try{return mesh.DoesSocketExist(n)===false;}catch(e){return false;}});
  info['anim-instance']=get(()=>String(mesh.GetAnimInstance()).slice(1,60));
  // Bindings as the game left them, before this probe adds its own.
  bindings('dummy-pawn take-any-damage '+index,pawn.OnTakeAnyDamage);
  if(state&&state!==dummystate){
   if(dummystatelisten)dummystatelisten();
   dummystate=state;
   bindings('dummy-player-state event-received',state.EventReceived);
   dummystatelisten=listen(state.EventReceived,(tag)=>{let name;try{name=String(tag.TagName);}catch(e){name='?';}record({type:'event-heard',who:'dummy',at:at(),frame:frame(),tag:name.slice(0,80)});mark('hit-watch event dummy');},'dummy event');
  }
  const remove=listen(pawn.OnTakeAnyDamage,(damaged,damage)=>{
   record({type:'take-any-damage',at:at(),frame:frame(),pawn:index,damage:typeof damage==='number'?r2(damage):String(damage).slice(0,24)});
   mark('hit-watch take-any-damage');
  },'take any damage');
  current={pawn,mesh,avatar,index,name:info.name,start:null,remove};
  record({type:'pawn',at:at(),pawn:index,name:info.name});
  mark('hit-watch pawn '+index);
 };
 const read=c=>{
  const xf=c.pawn.GetTransform(),pts=[];
  for(const n of w.points){const v=LibMath.InverseTransformLocation(xf,c.mesh.GetSocketLocation(n));pts.push([r1(v.X),r1(v.Y),r1(v.Z)]);}
  const o=LibMath.InverseTransformLocation(xf,c.mesh.K2_GetComponentLocation());pts.push([r1(o.X),r1(o.Y),r1(o.Z)]);
  const a=c.pawn.K2_GetActorLocation();
  if(!c.start)c.start={x:a.X,y:a.Y,z:a.Z};
  pts.push([r1(a.X-c.start.x),r1(a.Y-c.start.y),r1(a.Z-c.start.z)]);
  let anim=null;try{anim=c.mesh.GetAnimInstance();}catch(e){}
  let montage=null;try{montage=anim?anim.GetCurrentActiveMontage():null;}catch(e){}
  const mname=montage?String(montage).slice(1).split(' ')[0].slice(0,60):'';
  const midx=mname?indexof(w.montages,mname,32):-1;
  const mat=montage?get(()=>anim.Montage_GetPosition(montage)):null;
  const any=anim?get(()=>anim.IsAnyMontagePlaying()):null;
  let physics=get(()=>c.mesh.IsAnySimulatingPhysics());
  if(physics===null)physics=get(()=>c.mesh.IsSimulatingPhysics());
  const hidden=get(()=>c.pawn.bHidden),visible=get(()=>c.mesh.IsVisible());
  const hp=get(()=>c.avatar.getHealth()),armour=get(()=>c.avatar.getArmor());
  return {pts,midx,mat,rest:[any,physics,hidden,visible,hp,armour]};
 };
 const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
 const zeros=()=>new Array(w.points.length+2).fill(0);
 const sample=()=>{
  if(!w.running)return;
  try{
   const now=at();
   if(now>=limit){w.stop('time');return;}
   if(LibGameplay.GetPlayerController(GWorld,0)!==pc){w.stop('the controller changed');return;}
   w.frames++;
   if(!current||now-lastscan>=200){
    lastscan=now;
    const found=finddummy();
    if(found!==(current?current.pawn:null)){detach();if(found)attach(found);}
   }
   if(!current||!w.points){w['no-dummy-frames']++;return;}
   let s;
   try{s=read(current);}catch(e){w['read-failures']++;if(w['read-failures']<=3)note('read: '+e);if(w['read-failures']<=32)broken.add(current.pawn);detach();lastscan=-1e9;return;}
   const index=current.index;
   // Rows: only on a change beyond the thresholds.
   const flat=[].concat(...s.pts);
   const values=[index].concat(flat,[s.midx,s.mat],s.rest);
   let changed=!lastrow||lastrow[0]!==index||lastrow.length!==values.length;
   if(!changed){
    for(let i=1;i<=flat.length&&!changed;i++)if(Math.abs(values[i]-lastrow[i])>threshold)changed=true;
    const m=flat.length+1;
    if(!changed&&values[m]!==lastrow[m])changed=true;
    if(!changed&&(values[m+1]===null)!==(lastrow[m+1]===null))changed=true;
    if(!changed&&values[m+1]!==null&&Math.abs(values[m+1]-lastrow[m+1])>montagestep)changed=true;
    for(let i=m+2;i<values.length&&!changed;i++)if(values[i]!==lastrow[i])changed=true;
   }
   if(changed){lastrow=values;if(w.rows.length<maxrows)w.rows.push([now,frame()].concat(values));else w.dropped++;}
   // Ring of recent frames for the 300 ms before a hit.
   ring.push({at:now,pts:s.pts,pawn:index});
   while(ring.length&&(ring[0].at<now-ringms||ring.length>800))ring.shift();
   // Open post-hit windows.
   for(const h of w.hits){
    if(!h.open)continue;
    if(index!==h.pawn){h['pawn-changed']=true;h.open=false;continue;}
    for(let i=0;i<s.pts.length;i++){const d=dist(s.pts[i],h.base[i]);if(d>h.post[i])h.post[i]=d;}
    h['post-frames']++;
    const restarted=s.midx>=0&&s.midx===h.lastmontage&&s.mat!==null&&h.lastat!==null&&s.mat<h.lastat-montagestep;
    if(s.midx>=0&&(s.midx!==h.lastmontage||restarted)&&h['montages-started'].length<6)h['montages-started'].push({name:w.montages[s.midx]||'?','after-ms':now-h.at,restarted});
    h.lastmontage=s.midx;h.lastat=s.mat;
    if(now-h.at>=after)h.open=false;
   }
   // Consecutive 600 ms windows, for the idle motion.
   if(!win||now-win.start>=windowms||win.pawn!==index){
    if(win&&w.windows.length<200)w.windows.push({start:win.start,end:win.last,max:win.max.map(r2)});
    win={start:now,last:now,base:s.pts,max:zeros(),pawn:index};
   }else{
    win.last=now;
    for(let i=0;i<s.pts.length;i++){const d=dist(s.pts[i],win.base[i]);if(d>win.max[i])win.max[i]=d;}
   }
  }catch(e){note('sample: '+e);}
 };
 const onhit=(owned,victim,info)=>{
  if(!w.running)return;
  try{
   const now=at();
   let dummyhit=false;try{dummyhit=!!current&&victim===current.avatar;}catch(e){}
   let kill=null;try{kill=!!info.bKillShot;}catch(e){}
   const h={at:now,frame:frame(),'victim-is-dummy':dummyhit,kill,pawn:current?current.index:-1,victim:String(victim).slice(1,50),
    pre:null,'pre-frames':0,'pre-pawn-changed':false,post:null,'post-frames':0,'pawn-changed':false,open:false,base:null,
    'montage-at-hit':null,'montages-started':[],lastmontage:-1,lastat:null};
   const last=ring.length?ring[ring.length-1]:null;
   if(current&&w.points&&last&&last.pawn===current.index){
    const span=ring.filter(x=>x.at>=now-before);
    if(span.length){
     const base=span[0].pts;h.pre=zeros();
     for(const x of span){if(x.pawn!==span[0].pawn){h['pre-pawn-changed']=true;continue;}for(let i=0;i<x.pts.length;i++){const d=dist(x.pts[i],base[i]);if(d>h.pre[i])h.pre[i]=d;}}
     h['pre-frames']=span.length;h['pre-from-ms']=now-span[0].at;
    }
    h.base=last.pts;h.post=zeros();h.open=true;
    const m=lastrow?lastrow[(w.points.length+2)*3+1]:-1;
    h.lastmontage=typeof m==='number'?m:-1;
    h['montage-at-hit']=h.lastmontage>=0?w.montages[h.lastmontage]:null;
    h.lastat=lastrow?lastrow[(w.points.length+2)*3+2]:null;
   }
   if(w.hits.length<40)w.hits.push(h);
   mark('hit-watch hit');
  }catch(e){note('hit: '+e);}
 };
 const median=list=>{if(!list.length)return null;const s=list.slice().sort((a,b)=>a-b);const m=s.length>>1;return r2(s.length%2?s[m]:(s[m-1]+s[m])/2);};
 w.summary=function(){
  const labels=(w.points||[]).concat(['mesh-origin','actor']);
  const n=labels.length;
  const hits=w.hits.map(h=>{
   const heard=w.events.filter(e=>e.type==='take-any-damage'&&e.at>=h.at-50&&e.at<=h.at+after).length;
   return {at:h.at,frame:h.frame,victim:h.victim,'victim-is-dummy':h['victim-is-dummy'],kill:h.kill,pawn:h.pawn,
    'pre-300':h.pre?h.pre.map(r2):null,'pre-frames':h['pre-frames'],'pre-from-ms':h['pre-from-ms']===undefined?null:h['pre-from-ms'],'pre-pawn-changed':h['pre-pawn-changed'],
    'post-600':h.post?h.post.map(r2):null,'post-frames':h['post-frames'],'pawn-changed':h['pawn-changed'],
    'post-complete':!!h.post&&!h.open&&!h['pawn-changed'],
    'montage-at-hit':h['montage-at-hit'],'montages-started':h['montages-started'],'take-any-damage-heard':heard};
  });
  const quiet=w.windows.filter(x=>x.end-x.start>=windowms-50&&!w.hits.some(h=>h.at>=x.start-1000&&h.at<=x.end+50));
  const used=hits.filter(h=>h['victim-is-dummy']&&h.kill===false&&h['post-complete']);
  const column=(list,key,i)=>list.map(x=>x[key]).filter(Boolean).map(v=>v[i]);
  const perpoint=labels.map((label,i)=>{
   const idle=quiet.map(x=>x.max[i]),post=column(used,'post-600',i),pre=column(used,'pre-300',i);
   const r={point:label,'idle-600-max':idle.length?r2(Math.max(...idle)):null,'idle-600-median':median(idle),
    'post-600-median':median(post),'post-600-max':post.length?r2(Math.max(...post)):null,'pre-300-median':median(pre)};
   r['post-median-over-idle-max']=r['post-600-median']!==null&&r['idle-600-max']!==null?r2(r['post-600-median']-r['idle-600-max']):null;
   return r;
  });
  return {columns:['ms','frame','pawn'].concat(...labels.map(l=>[l+'-x',l+'-y',l+'-z']),['montage','montage-at','any-montage','physics','actor-hidden','mesh-visible','hp','armour']),
   points:labels,found:w.found,'threshold-cm':threshold,'montage-step-s':montagestep,'limit-ms':limit,
   watching:w.running,why:w.why,'ended-ms':w.ended,frames:w.frames,'no-dummy-frames':w['no-dummy-frames'],'read-failures':w['read-failures'],dropped:w.dropped,
   'victim-events-installed':w['victim-events-installed'],'adapter-version':w['adapter-version'],
   pawns:w.pawns,montages:w.montages,delegates:w.delegates,
   'hits-count':hits.length,'dummy-hits':hits.filter(h=>h['victim-is-dummy']).length,
   'take-any-damage-count':w.events.filter(e=>e.type==='take-any-damage').length,
   'event-heard-count':{local:w.events.filter(e=>e.type==='event-heard'&&e.who==='local').length,dummy:w.events.filter(e=>e.type==='event-heard'&&e.who==='dummy').length},
   hits,'quiet-windows':quiet.length,'windows':w.windows.length,'hits-compared':used.length,'per-point':perpoint,
   events:w.events.slice(0,100),'events-dropped':w['events-dropped']+Math.max(0,w.events.length-100),errors:w.errors};
 };
 w.status=function(){return {watching:w.running,why:w.why,ms:at(),frames:w.frames,rows:w.rows.length,hits:w.hits.length,events:w.events.length,pawns:w.pawns.length,points:w.points,errors:w.errors.slice(-6)};};
 let timer=null;
 w.stop=function(why){
  if(!w.running)return;
  w.running=false;w.why=String(why||'stopped');w.ended=at();
  if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}
  while(removers.length){const remove=removers.pop();remove();}
  current=null;dummystatelisten=null;ring=[];
  for(const h of w.hits)h.open=false;
  if(win&&w.windows.length<200&&win.last>win.start)w.windows.push({start:win.start,end:win.last,max:win.max.map(r2)});
  win=null;
  mark('hit-watch end');
 };
 // The local player state: bindings as the game left them, then own listeners.
 bindings('local-player-state event-received',ps.EventReceived);
 bindings('local-player-state did-damage',ps.DidDamage);
 listen(ps.DidDamage,onhit,'hits');
 listen(ps.EventReceived,(tag)=>{let name;try{name=String(tag.TagName);}catch(e){name='?';}record({type:'event-heard',who:'local',at:at(),frame:frame(),tag:name.slice(0,80)});},'local event');
 mark('hit-watch start');
 sample();
 timer=setInterval(sample,1);
 return reply({started:true,'limit-ms':limit,dummy:current?current.name:null,points:w.points,found:w.found,delegates:w.delegates,errors:w.errors});
})();
