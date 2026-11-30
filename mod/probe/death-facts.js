// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It only reads: it adds no listener, calls no function
// that changes anything, sends no input and stands in for nothing. Unmeasured: it
// has never run in the game.
//
// What it is for. The player wrote that a dummy that dies "just falls no ragdoll
// effect". The watch files of death65b and death2 show the death montage's clock
// running for 0.55 to 0.7 s while the bones stay at the standing pose, then a limp
// ragdoll (tools/pending/death/ragdoll.md, sections 0 and 3, "## Second reading").
// The candidates for the frozen pose are unmeasured: the death state never written
// (IsDead false), the Role-3 branch of image+0x32e2390 (mesh+0x100a, pawn+0x4f0,
// anim instance+0x600), or an animation-update setting of the dummy's mesh. This
// records those facts for every range dummy, every 16 ms, so that one run says
// which of them changes at the death and which does not.
// Notes: tools/pending/death/facts-probe.md.
//
// EXTRA NAMES. The reflected names of the three bytes that image+0x32e2390 writes
// (mesh+0x100a, pawn+0x4f0, anim instance+0x600) are not known to this file. The
// reader of the anim switch (tools/pending/death/statue-and-flinch.md) fills them
// in here: 'on' is 'mesh', 'pawn' or 'anim', 'name' the reflected property name as
// the engine knows it. An entry with an empty name is listed in 'once' as not named
// and is not read. Each named entry becomes one more column ('extra-<n>').
(function(){
 // Filled by the second reader (2026-11-29) from statue-and-flinch.md section 1 and
 // logs/range-properties.tsv: pawn+0x4f0 is the SpectrePlayerPawn row at offset 1264,
 // size 1 (line 323); the actor's bit 0x20 at +0x6c is the Actor row at offset 108 with
 // byte and field mask 0x20 (line 32); that bit is the one image+0x30d3d50 tests before
 // the bone refresh. mesh+0x100a and anim+0x600 have no row in any dump: still unnamed.
 // A hashed name is looked up as the engine knows it (as mod/configure-native-local.js 22
 // writes one).
 const EXTRA_NAMES=[
  {offset:'mesh+0x100a',on:'mesh',name:''},
  {offset:'pawn+0x4f0',on:'pawn',name:'^AAoEXWwBcueLVmGTOzcmaBHTm'},
  {offset:'anim+0x600',on:'anim',name:''},
  {offset:'actor+0x6c-bit-0x20',on:'pawn',name:'^AAsCwiDbloVleHLrJWqIfjq9H'},
 ];
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start            sample every 16 ms, for at most 30 s; sampling also ends by
//                    itself 2,500 ms after the first kill it sees (a dummy's health
//                    going from above 0 to 0 or below)
//   collect          the next page (each reply under 40,000 characters);
//                    'collect-<n>' gives page n (from 0). The first collect ends the
//                    sampling (why: 'collected'), so every page is cut from one record
//   stop             end the sampling and remove global.deathFacts (collect first)
//   (anything else)  the overview
// The state is global.deathFacts: report(), collect(n), dispose(why).
//
// Dummies: every range pawn whose name contains ShootingRange_Dummy, found among
// GetAllActorsOfClass(ASpectrePlayerPawn) at start and every 200 ms. Each pawn ever
// seen keeps its index (0, 1, ...), so that the dying dummy and the one the range
// spawns after it are both followed. A pawn that is no longer in the scan gets one
// row with 'in-scan' 0 and is not read again.
// A row is kept for a dummy whenever any of its cells differs from that dummy's last
// kept row, or 100 ms have passed since it.
//
// Columns, per dummy and sample (the game's own names; where they are read):
//   ms, frame, dummy   ms since start; LibSystem.GetFrameCount() as hit-reaction-watch.js
//                      125 reads it (its rows carry the same number, so the two line up);
//                      the dummy's index. The frame is not compared when deciding a row
//   in-scan            1 while the pawn is in the scan
//   pawn-dead          pawn.IsDead()                     bundle 11793 (pawn.IsDead())
//   avatar-dead        pawn.AvatarState.IsDead()         a member of the avatar state,
//                                                        logs/dummy-death-contract-v43a.txt line 4
//   dead-flag          pawn.bIsDead, what the lifecycle adapter reads
//                                                        (mod/restore-local-dummy-lifecycle.js 17)
//   hp                 pawn.AvatarState.getHealth()      as mod/probe/hit-reaction-watch.js 206
//   local-role         pawn.GetLocalRole()               bundle 23560
//   remote-role        pawn.GetRemoteRole()              bundle 74706
//   physics            mesh.IsAnySimulatingPhysics()     hit-reaction-watch.js 203 (measured there)
//   collision-profile  mesh.GetCollisionProfileName()    bundle 71781 (on a component)
//   mesh-yaw           mesh.RelativeRotation.Yaw         bundle 82452 (a component's RelativeRotation)
//   mesh-visible       mesh.IsVisible()                  hit-reaction-watch.js 205
//   actor-hidden       pawn.bHidden                      hit-reaction-watch.js 205
//   anim-class         index into 'anim-classes' of mesh.GetAnimInstance()'s name
//   any-montage        anim.IsAnyMontagePlaying()        hit-reaction-watch.js 202
//   montage            index into 'montages' of anim.GetCurrentActiveMontage(), -1 none
//   montage-playing    anim.Montage_IsPlaying(montage)   bundle 78628
//   montage-at         anim.Montage_GetPosition(montage) hit-reaction-watch.js 201
//   montage-rate       anim.Montage_GetPlayRate(montage)       engine name, not in the bundle
//   montage-weight     anim.Montage_GetBlendingWeight(montage) engine name, not in the bundle
//   tick-option        mesh.VisibilityBasedAnimTickOption  its enum EVisibilityBasedAnimTickOption
//                                                        is in logs/range-objects.tsv line 9068
//   pause-anims        mesh.bPauseAnims                  engine name, not in the bundle
//   no-skeleton-update mesh.bNoSkeletonUpdate            engine name, not in the bundle
//   update-rate-opt    mesh.bEnableUpdateRateOptimizations engine name, not in the bundle
//   recently-rendered  mesh.WasRecentlyRendered(0.2)     engine name, not in the bundle
//   rendered-flag      mesh.bRecentlyRendered            engine name, not in the bundle
//   fixed-tick-auth    pawn.HasFixedTickAuthority()      bundle (2 uses); mod/configure-native-local.js 18
//   mesh-tick-on       mesh.IsComponentTickEnabled()     engine name, not in the bundle
//   anim-rate-scale    mesh.GlobalAnimRateScale          engine name, not in the bundle
//                      (these three asked for by statue-and-flinch.md section 5)
//   head-x/y/z, pelvis-x/y/z
//                      LibMath.InverseTransformLocation(pawn.GetTransform(),
//                      mesh.GetSocketLocation(bone)), rounded to 0.1 cm, the bones
//                      chosen by the same patterns as hit-reaction-watch.js 153
//   extra-<n>          the EXTRA_NAMES entries that carry a name
// "engine name, not in the bundle": the name is Unreal Engine 4.27's; whether this
// build answers to it is not in the files. 'once.names' says, per name, what the
// first dummy's object holds under it ('function', 'number', 'boolean', 'object',
// or 'undefined' when nothing), and a cell that cannot be read says 'none' or
// 'error: ...'. A read that throws leaves 'error: <message>' in its cell and never
// leaves the timer. Booleans are 1 / 0.
// Once: the names found and not found, the bones chosen, the anim instance's own
// member names that look like death, inactivity, update or montage readers.
// The cost of the probe itself: 'sample-ms-max' and 'sample-ms-total' in the report.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text.
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.deathFacts;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop'){const stopped=old.dispose('stopped by the stage');const report=old.report();global.deathFacts=undefined;return say({word,stopped,removed:global.deathFacts===undefined,report});}
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-sampling':true});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.deathFacts=undefined;
  const VERSION=1,SAMPLE_MS=16,LIMIT_MS=30000,AFTER_KILL_MS=2500,KEEP_MS=100,SCAN_MS=200,MAX_ROWS=6000,MAX_DUMMIES=8,PAGE_CHARS=36000,MAX_ERRORS=24,ERROR_CHARS=60,MAX_TICK_ERRORS=10;
  const pawnclass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const began=Date.now(),at=()=>Date.now()-began;
  const st={version:VERSION,controller:pc,active:true,sampling:false,why:'',ended:null,'kill-ms':null,'kill-dummy':null,once:{},rows:[],errors:[],
   counters:{samples:0,'cell-errors':0,'sample-errors':0,'scan-errors':0,'rows-dropped':0,'tick-errors':0,'sample-ms-max':0,'sample-ms-total':0},cursor:0,'dummies-seen':[],montages:[],'anim-classes':[]};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
  const bit=v=>v===true?1:v===false?0:v;
  const r1=v=>Math.round(v*10)/10,r3=v=>Math.round(v*1000)/1000;
  const num=v=>typeof v==='number'?r3(v):v;
  // One cell: the value, or 'error: ...' when the read throws.
  const cell=(label,f)=>{try{const v=f();return v===undefined||v===null?'none':num(bit(v));}catch(e){st.counters['cell-errors']++;fail(label,e);return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const listIndex=(list,name,cap)=>{let i=list.indexOf(name);if(i<0){if(list.length>=cap)return -2;list.push(name);i=list.length-1;}return i;};
  const shortName=o=>String(o).slice(1).split(' ')[0].slice(0,60);
  const frameNow=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return 'none';}};
  const named=EXTRA_NAMES.filter(x=>x&&typeof x.name==='string'&&x.name.length>0);
  const COLUMNS=['ms','frame','dummy','in-scan','pawn-dead','avatar-dead','dead-flag','hp','local-role','remote-role','physics','collision-profile','mesh-yaw','mesh-visible','actor-hidden',
   'anim-class','any-montage','montage','montage-playing','montage-at','montage-rate','montage-weight','tick-option','pause-anims','no-skeleton-update','update-rate-opt',
   'recently-rendered','rendered-flag','fixed-tick-auth','mesh-tick-on','anim-rate-scale','head-x','head-y','head-z','pelvis-x','pelvis-y','pelvis-z'].concat(named.map((x,i)=>'extra-'+i));
  const HP=COLUMNS.indexOf('hp');
  // The bones, by the patterns of hit-reaction-watch.js 153 (head; pelvis).
  const choose=mesh=>{
   const names=[];
   try{for(const n of Array.from(mesh.GetAllSocketNames()||[]))names.push(String(n));}catch(e){fail('socket names',e);}
   try{const bones=mesh.GetNumBones();for(let i=0;i<bones&&i<400;i++){const n=String(mesh.GetBoneName(i));if(names.indexOf(n)<0)names.push(n);}}catch(e){fail('bone names',e);}
   const pick=group=>{for(const re of group){const n=names.find(x=>re.test(x));if(n)return n;}return null;};
   return {'head-bone':pick([/^head$/i,/head/i]),'pelvis-bone':pick([/^pelvis$/i,/pelvis|hips/i]),'name-count':names.length};
  };
  let bones=null;
  const point=(d,bone)=>{
   if(!bone)return ['none','none','none'];
   try{const v=LibMath.InverseTransformLocation(d.pawn.GetTransform(),d.mesh.GetSocketLocation(bone));return [r1(v.X),r1(v.Y),r1(v.Z)];}
   catch(e){st.counters['cell-errors']++;fail('bone '+bone,e);const t='error: '+text(e).slice(0,ERROR_CHARS);return [t,t,t];}
  };
  const objectOf=(d,on)=>on==='pawn'?d.pawn:on==='mesh'?d.mesh:on==='anim'?d.mesh.GetAnimInstance():null;
  const read=d=>{
   const p=d.pawn;
   const mesh=()=>d.mesh;
   let anim=null,montage=null;
   const animClass=cell('anim-class',()=>{anim=mesh().GetAnimInstance();return anim?listIndex(st['anim-classes'],shortName(anim),16):-1;});
   const montageCell=cell('montage',()=>{if(!anim)return -1;montage=anim.GetCurrentActiveMontage();return montage?listIndex(st.montages,shortName(montage),32):-1;});
   const onMontage=(label,f)=>montage?cell(label,f):'none';
   const head=point(d,bones?bones['head-bone']:null),pelvis=point(d,bones?bones['pelvis-bone']:null);
   return [at(),frameNow(),d.index,1,
    cell('pawn-dead',()=>p.IsDead()),
    cell('avatar-dead',()=>p.AvatarState.IsDead()),
    cell('dead-flag',()=>p.bIsDead),
    cell('hp',()=>p.AvatarState.getHealth()),
    cell('local-role',()=>p.GetLocalRole()),
    cell('remote-role',()=>p.GetRemoteRole()),
    cell('physics',()=>mesh().IsAnySimulatingPhysics()),
    cell('collision-profile',()=>String(mesh().GetCollisionProfileName()).slice(0,40)),
    cell('mesh-yaw',()=>r1(mesh().RelativeRotation.Yaw)),
    cell('mesh-visible',()=>mesh().IsVisible()),
    cell('actor-hidden',()=>p.bHidden),
    animClass,
    anim?cell('any-montage',()=>anim.IsAnyMontagePlaying()):'none',
    montageCell,
    onMontage('montage-playing',()=>anim.Montage_IsPlaying(montage)),
    onMontage('montage-at',()=>anim.Montage_GetPosition(montage)),
    onMontage('montage-rate',()=>anim.Montage_GetPlayRate(montage)),
    onMontage('montage-weight',()=>anim.Montage_GetBlendingWeight(montage)),
    cell('tick-option',()=>mesh().VisibilityBasedAnimTickOption),
    cell('pause-anims',()=>mesh().bPauseAnims),
    cell('no-skeleton-update',()=>mesh().bNoSkeletonUpdate),
    cell('update-rate-opt',()=>mesh().bEnableUpdateRateOptimizations),
    cell('recently-rendered',()=>mesh().WasRecentlyRendered(0.2)),
    cell('rendered-flag',()=>mesh().bRecentlyRendered),
    cell('fixed-tick-auth',()=>p.HasFixedTickAuthority()),
    cell('mesh-tick-on',()=>mesh().IsComponentTickEnabled()),
    cell('anim-rate-scale',()=>mesh().GlobalAnimRateScale)]
    .concat(head,pelvis,named.map((x,i)=>cell('extra-'+i,()=>{const o=objectOf(d,x.on);if(!o)return 'none';return o[x.name];})));
  };
  const once=st.once;
  const describe=(o,name)=>{try{if(!o)return 'no object';return typeof o[name];}catch(e){return 'error: '+text(e).slice(0,ERROR_CHARS);}};
  const takeOnce=d=>{
   let anim=null;try{anim=d.mesh.GetAnimInstance();}catch(e){}
   let avatar=null;try{avatar=d.pawn.AvatarState;}catch(e){}
   // [label, name]: the name is what is looked up (the engine rewrites it consistently);
   // the label, hyphenated, is what the reply carries.
   const LOOKUPS={
    'on-pawn':[d.pawn,[['is-dead','IsDead'],['dead-flag','bIsDead'],['local-role','GetLocalRole'],['remote-role','GetRemoteRole'],['actor-hidden','bHidden'],['mesh','Mesh'],['avatar-state','AvatarState'],['transform','GetTransform'],['fixed-tick-auth','HasFixedTickAuthority']]],
    'on-avatar':[avatar,[['is-dead','IsDead'],['get-health','getHealth']]],
    'on-mesh':[d.mesh,[['any-simulating','IsAnySimulatingPhysics'],['collision-profile','GetCollisionProfileName'],['relative-rotation','RelativeRotation'],['is-visible','IsVisible'],['anim-instance','GetAnimInstance'],['socket-location','GetSocketLocation'],
     ['tick-option','VisibilityBasedAnimTickOption'],['pause-anims','bPauseAnims'],['no-skeleton-update','bNoSkeletonUpdate'],['update-rate-opt','bEnableUpdateRateOptimizations'],['recently-rendered','WasRecentlyRendered'],['rendered-flag','bRecentlyRendered'],
     ['mesh-tick-on','IsComponentTickEnabled'],['anim-rate-scale','GlobalAnimRateScale']]],
    'on-anim':[anim,[['any-montage','IsAnyMontagePlaying'],['active-montage','GetCurrentActiveMontage'],['montage-playing','Montage_IsPlaying'],['montage-at','Montage_GetPosition'],['montage-rate','Montage_GetPlayRate'],['montage-weight','Montage_GetBlendingWeight']]]};
   const kinds={},missing=[];
   for(const where of Object.keys(LOOKUPS)){
    const [o,list]=LOOKUPS[where];kinds[where]={};
    for(const [label,name] of list){const k=describe(o,name);kinds[where][label]=k;if(k==='undefined'||k==='no object')missing.push(where+' '+label);}
   }
   once['name-kinds']=kinds;
   once['names-not-found']=missing;
   once['extra-names']=EXTRA_NAMES.map(x=>{
    const r={'byte-at':x.offset,'object-of':x.on,'is-named':x.name?1:0};
    if(!x.name)return r;
    let o=null;try{o=objectOf(d,x.on);}catch(e){}
    r['value-kind']=describe(o,x.name);return r;
   });
   once['bones-chosen']=bones;
   once['anim-members']=cell('anim-members',()=>{
    if(!anim)return [];
    const out=[];const re=/dead|death|inactiv|activ|update|montage|slot|weight|ragdoll|tick|freeze|pause|visib/i;
    let o=anim,depth=0;
    while(o&&depth<8&&out.length<60){for(const n of Object.getOwnPropertyNames(o))if(re.test(n)&&out.indexOf(n)<0&&out.length<60)out.push(String(n));o=Object.getPrototypeOf(o);depth++;}
    return out;
   });
  };
  const known=[];
  const scan=()=>{
   let found=[];
   try{found=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnclass).OutActors).filter(a=>/ShootingRange_Dummy/.test(String(a)));}
   catch(e){st.counters['scan-errors']++;fail('scan',e);return;}
   for(const a of found){
    if(known.some(d=>d.pawn===a))continue;
    if(known.length>=MAX_DUMMIES)break;
    const d={pawn:a,mesh:null,index:known.length,present:true,last:null,lastKept:-1e9,lastHp:null,'seen-ms':at()};
    try{d.mesh=a.Mesh;}catch(e){fail('mesh',e);}
    if(!bones&&d.mesh){bones=choose(d.mesh);}
    known.push(d);
    st['dummies-seen'].push({dummy:d.index,name:cell('name',()=>String(a).slice(1,60)),'seen-ms':d['seen-ms']});
    // Once, for the first dummy only (the first reading tested once.names, which nothing sets,
    // so every new dummy re-took and overwrote it).
    if(!once['name-kinds'])takeOnce(d);
   }
   for(const d of known){
    if(!d.present)continue;
    if(found.indexOf(d.pawn)<0){
     d.present=false;
     const gone=COLUMNS.map(()=> 'none');gone[0]=at();gone[1]=frameNow();gone[2]=d.index;gone[3]=0;
     keep(gone);
     const info=st['dummies-seen'][d.index];if(info)info['gone-ms']=at();
    }
   }
  };
  const keep=row=>{if(st.rows.length<MAX_ROWS)st.rows.push(row);else{st.counters['rows-dropped']++;st.dispose('row cap');}};
  const same=(a,b)=>{if(!a||!b||a.length!==b.length)return false;for(let i=2;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
  let lastScan=-1e9;
  const take=()=>{
   const t0=Date.now();
   try{
    const now=at();
    if(now-lastScan>=SCAN_MS){lastScan=now;scan();}
    for(const d of known){
     if(!d.present||!st.active)continue;
     const row=read(d);
     const hp=row[HP];
     if(typeof hp==='number'){
      if(st['kill-ms']===null&&typeof d.lastHp==='number'&&d.lastHp>0&&hp<=0){st['kill-ms']=row[0];st['kill-dummy']=d.index;}
      d.lastHp=hp;
     }
     if(!same(row,d.last)||row[0]-d.lastKept>=KEEP_MS){keep(row);d.last=row;d.lastKept=row[0];}
    }
    st.counters.samples++;
   }catch(e){st.counters['sample-errors']++;fail('sample',e);}
   const cost=Date.now()-t0;
   st.counters['sample-ms-total']+=cost;if(cost>st.counters['sample-ms-max'])st.counters['sample-ms-max']=cost;
   if(st.active&&at()>=LIMIT_MS)st.dispose('time cap');
   if(st.active&&st['kill-ms']!==null&&at()>=st['kill-ms']+AFTER_KILL_MS)st.dispose('after the kill');
  };
  let timer=null;
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.sampling=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(timer!==null){clearInterval(timer);timer=null;}
   return {why:st.why};
  };
  st.report=function(){return {version:VERSION,active:st.active,sampling:st.sampling,why:st.why,at:at(),ended:st.ended,'kill-ms':st['kill-ms'],'kill-dummy':st['kill-dummy'],
   'sample-ms':SAMPLE_MS,'limit-ms':LIMIT_MS,'after-kill-ms':AFTER_KILL_MS,'keep-ms':KEEP_MS,rows:st.rows.length,counters:Object.assign({},st.counters),errors:st.errors.slice()};};
  st.collect=function(n){
   // The first collect ends the sampling, so that every page is cut from one fixed record.
   if(st.active)st.dispose('collected');
   const head={kind:'overview',report:st.report(),once:st.once,columns:COLUMNS,'dummies-seen':st['dummies-seen'],montages:st.montages,'anim-classes':st['anim-classes']};
   const pages=[];let cur=[],used=JSON.stringify(head).length;
   for(const row of st.rows){
    const s=JSON.stringify(row);
    if(cur.length&&used+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];used=0;}
    cur.push(row);used+=s.length+1;
   }
   pages.push(cur);
   const page=n===undefined?st.cursor:Math.max(0,Math.floor(n));
   st.cursor=page+1;
   const out={page,pages:pages.length,done:page+1>=pages.length,active:st.active,total:st.rows.length};
   if(page===0)out.overview=head;
   out.columns=COLUMNS;out.rows=pages[page]||[];
   return out;
  };
  global.deathFacts=st;
  const live=()=>st.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
  st.sampling=true;
  take();
  if(st.active)timer=setInterval(()=>{
   try{
    if(!st.active)return;
    if(!live()){st.dispose('the range was left');return;}
    take();
   }catch(e){
    // A throw before take() (the range check) would otherwise skip the time cap in take()
    // and keep the timer forever: the cap and a run of failed checks end it here.
    fail('tick',e);
    try{
     st.counters['tick-errors']++;
     if(st.active&&at()>=LIMIT_MS)st.dispose('time cap');
     else if(st.active&&st.counters['tick-errors']>=MAX_TICK_ERRORS)st.dispose('the range check failed');
    }catch(x){if(timer!==null){clearInterval(timer);timer=null;}}
   }
  },SAMPLE_MS);
  return say({word,started:true,version:VERSION,'sample-ms':SAMPLE_MS,'limit-ms':LIMIT_MS,'after-kill-ms':AFTER_KILL_MS,'dummies-seen':st['dummies-seen'],'bones-chosen':bones,'names-not-found':once['names-not-found']||null,'extra-names':once['extra-names']||null,columns:COLUMNS});
 }catch(e){
  try{if(word==='start'&&global.deathFacts&&global.deathFacts.active)global.deathFacts.dispose('could not start');}catch(x){}
  return say({word,error:text(e).slice(0,200)});
 }
})();
