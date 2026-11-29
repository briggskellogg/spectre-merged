// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses nothing and changes nothing the game
// decides; it only reads. Unmeasured: it has never run in the game.
//
// What it is for. mod/probe/sound-facts.js reads Morrgen's trap three times (0, 1,
// 5 s). To judge mod/candidate/trap-state-machine.js, a run needs, per placed trap,
// its machine over time and what its components are doing: this records it.
// Notes: tools/pending/presentation3/trap.md.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start            watch for up to 5 minutes, a look every 100 ms
//   collect          the next page (well under the ~49,000 characters a reply
//                    carries); 'collect-<n>' gives page n (from 0)
//   stop             end the watch (timer cleared); the record stays for collect
//   (anything else)  the overview
// The state is global.trapWatch: report(), collect(n), dispose(why).
//
// Per trap (an ASpectreOverlapActor that is an instance of the trap's script class,
// found as sound-facts.js finds it; at most 6 traps), the game's own names read
// (shipping-bundle.js lines):
//  - every look: ActorSM.IsActive() and GetCurrentStateName() (as sound-facts.js
//    reads them), kept only when they change, with the time: 'rows'
//    [ms, running 0/1, state] where state is inactive / active / triggered /
//    destroyed / none / other (the trap's four names 11929-11949, compared here,
//    never written);
//  - every fifth look, kept only when something changed ('facts', at most 40):
//    GetCollisionEnabled() of MainSkeletalMesh, DetonationOverlapCapsuleComponent,
//    TriggeredSlowCapsuleComponent, VisibilityCollision and SphereOverlap (11955-
//    11959, 11995-11997, 11858, 12049); bHiddenInGame of MainSkeletalMesh and
//    RadiusDecal and the mesh's IsVisible() (11772, 11788, 11857, 11867, 11909);
//    HealthComponent.GetCurrentHealth() (as 23322 reads a health component); the
//    trap's SpectreTeamAlignment.GetTeamNum() (11738); how many actors the
//    detonation component lists (SpectreOverlapState.OverlappingActorsReplicated,
//    as 3995 reads a USpectreOverlapComponent); the 2D distance in cm (to 25 cm) to
//    the range dummy and to the possessed body;
//  - once, at first sight ('once'): what kind of thing each delegate the adapter
//    might bind is (none / multicast / single / other): HealthComponent.
//    OnHandleOutOfHealth, DetonationOverlapComponent.OnBeginOverlap and
//    OnEndOverlap, SpectreAbilityOverlap.OnBeginOverlap (the ability overlap
//    component's, the one ProxMine uses at 35206), VisibilityCollision.
//    OnComponentBeginOverlap; the radii (DetonationOverlapCapsuleComponent.
//    CapsuleRadius 11740, TriggeredSlowCapsuleComponent.GetScaledCapsuleRadius()
//    11869, VisibilityCollision.GetScaledSphereRadius() 11999); the dummy's and the
//    body's team numbers and whether the dummy is an ASpectrePlayerPawn (the
//    trap's handlers act only on those, 11746-11750).
// If a sound recording is open (mod/probe/sound-capture.js), state changes are
// marked in it. Labels are lower-case and hyphenated on purpose: the engine
// rewrites reflected names in script text, string literals included.
// What it cannot show: a state that lasts less than one look (100 ms); which
// delegate the original bound CheckOverlap to (only which ones exist).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const word=String(global.scriptStageWord||'report');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.trapWatch;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop')return say({word,stopped:old.dispose('stopped by the stage'),report:old.report()});
   if(word==='collect')return say(Object.assign({word},old.collect()));
   const m=/^collect-(\d+)$/.exec(word);
   if(m)return say(Object.assign({word},old.collect(Number(m[1]))));
   return say({word,report:old.report()});
  }
  if(old&&old.active&&old.controller===pc)return say({word,started:false,'already-watching':true});
  if(old&&typeof old.dispose==='function')try{old.dispose('replaced by a new start');}catch(e){}
  global.trapWatch=null;
  const VERSION=1,SCAN_MS=100,WATCH_MS=5*60*1000,FACTS_EVERY=5,MAX_TRAPS=6,MAX_ROWS=60,MAX_FACTS=40,PAGE_CHARS=40000,MAX_ERRORS=20;
  const spelled=s=>s.split('|').join('');
  const trapClass=global[spelled('JS_Area|Control_Slow|Trap_Place|able')];
  if(typeof trapClass!=='function'||typeof ASpectreOverlapActor==='undefined')throw Error('Original trap class unavailable');
  const began=Date.now(),at=()=>Date.now()-began;
  const counters={looks:0,'traps-seen':0,'state-changes':0,'facts-kept':0,'facts-dropped':0,'rows-dropped':0,marks:0};
  const st={version:VERSION,controller:pc,active:true,watching:false,why:'',ended:null,counters,traps:[],errors:[],cursor:0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+String(e).slice(0,140));};
  const mark=text=>{try{if(global.soundCapture&&global.soundCapture.mark('watch '+text))counters.marks++;}catch(e){}};
  const read=(f,fallback)=>{try{const v=f();return v===undefined?'none':v;}catch(e){return fallback===undefined?'unreadable':fallback;}};
  const kindOf=d=>{
   if(d===undefined)return 'none';
   if(d===null)return 'null';
   try{if(typeof TMulticastDelegate!=='undefined'&&d instanceof TMulticastDelegate)return 'multicast';}catch(e){}
   try{if(typeof TDelegate!=='undefined'&&d instanceof TDelegate)return 'single';}catch(e){}
   return 'other '+typeof d;
  };
  const named=[['Inactive','inactive'],['Active','active'],['Triggered','triggered'],['Destroyed','destroyed']];
  const stateOf=machine=>{
   let running=false,name='None';
   try{running=!!machine.IsActive();name=String(machine.GetCurrentStateName());}catch(e){return [0,'unreadable'];}
   if(!running)return [0,'none'];
   for(const [n,label] of named)if(n===name)return [1,label];
   return [1,'other'];
  };
  const flat=(a,b)=>{try{const p=a.K2_GetActorLocation(),q=b.K2_GetActorLocation();return Math.round(Math.hypot(p.X-q.X,p.Y-q.Y)/25)*25;}catch(e){return 'unreadable';}};
  const findDummy=()=>{
   try{const cls=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
    return Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;}catch(e){return null;}
  };
  const collision=c=>read(()=>c.GetCollisionEnabled());
  const facts=actor=>{
   const dummy=findDummy();let body=null;try{body=pc.K2_GetPawn();}catch(e){}
   return {
    'mesh-collision':collision(actor.MainSkeletalMesh),'detonation-collision':collision(actor.DetonationOverlapCapsuleComponent),
    'slow-collision':collision(actor.TriggeredSlowCapsuleComponent),'visibility-collision':collision(actor.VisibilityCollision),
    'sphere-collision':collision(actor.SphereOverlap),
    'mesh-hidden':read(()=>actor.MainSkeletalMesh.bHiddenInGame),'mesh-visible':read(()=>actor.MainSkeletalMesh.IsVisible()),
    'decal-hidden':read(()=>actor.RadiusDecal.bHiddenInGame),
    health:read(()=>actor.HealthComponent.GetCurrentHealth()),team:read(()=>actor.SpectreTeamAlignment.GetTeamNum()),
    'inside-count':read(()=>Array.from(actor.DetonationOverlapComponent.SpectreOverlapState.OverlappingActorsReplicated).length),
    'dummy-cm':dummy?flat(actor,dummy):'no dummy','body-cm':body?flat(actor,body):'no body'};
  };
  const once=actor=>{
   const dummy=findDummy();let body=null;try{body=pc.K2_GetPawn();}catch(e){}
   return {
    delegates:{'out-of-health':read(()=>kindOf(actor.HealthComponent.OnHandleOutOfHealth)),
     'detonation-begin':read(()=>kindOf(actor.DetonationOverlapComponent.OnBeginOverlap)),
     'detonation-end':read(()=>kindOf(actor.DetonationOverlapComponent.OnEndOverlap)),
     'ability-overlap-begin':read(()=>kindOf(actor.SpectreAbilityOverlap.OnBeginOverlap)),
     'visibility-begin':read(()=>kindOf(actor.VisibilityCollision.OnComponentBeginOverlap))},
    'detonation-radius':read(()=>actor.DetonationOverlapCapsuleComponent.CapsuleRadius),
    'slow-radius':read(()=>actor.TriggeredSlowCapsuleComponent.GetScaledCapsuleRadius()),
    'visibility-radius':read(()=>actor.VisibilityCollision.GetScaledSphereRadius()),
    'dummy-team':dummy?read(()=>dummy.GetTeamNum()):'no dummy',
    'dummy-player-pawn':dummy?read(()=>typeof ASpectrePlayerPawn!=='undefined'&&dummy instanceof ASpectrePlayerPawn):'no dummy',
    'body-team':body?read(()=>body.GetTeamNum()):'no body'};
  };
  const records=new Map();
  const look=()=>{
   counters.looks++;
   let actors=[];
   try{actors=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectreOverlapActor).OutActors);}catch(e){fail('list',e);return;}
   for(const actor of actors){
    let isTrap=false;try{isTrap=actor instanceof trapClass;}catch(e){}
    if(!isTrap)continue;
    let rec=records.get(actor);
    if(!rec){
     if(st.traps.length>=MAX_TRAPS)continue;
     rec={index:st.traps.length,'seen-ms':at(),once:null,rows:[],facts:[],lastRow:'',lastFacts:'',ended:null};
     records.set(actor,rec);st.traps.push(rec);counters['traps-seen']++;
     try{rec.once=once(actor);}catch(e){fail('once',e);}
     mark('trap '+rec.index+' seen');
    }
    let machine=null;try{machine=actor.ActorSM;}catch(e){}
    const [running,label]=machine?stateOf(machine):[0,'no machine'];
    const key=running+label;
    if(key!==rec.lastRow){
     if(rec.lastRow!==''){counters['state-changes']++;mark('trap '+rec.index+' '+label);}
     if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),running,label]);else counters['rows-dropped']++;
     rec.lastRow=key;
    }
    if(counters.looks%FACTS_EVERY===1||key!==rec.lastFactsRow){
     rec.lastFactsRow=key;
     let f=null;try{f=facts(actor);}catch(e){fail('facts',e);}
     const s=f?JSON.stringify(f):'';
     if(f&&s!==rec.lastFacts){rec.lastFacts=s;if(rec.facts.length<MAX_FACTS){rec.facts.push(Object.assign({ms:at()},f));counters['facts-kept']++;}else counters['facts-dropped']++;}
    }
   }
   for(const [actor,rec] of Array.from(records.entries())){
    let isGone=false;try{isGone=UJavascriptLibrary.IsPendingKill(actor);}catch(e){}
    if(isGone||actors.indexOf(actor)<0){records.delete(actor);rec.ended=at();if(rec.rows.length<MAX_ROWS)rec.rows.push([at(),0,'gone']);mark('trap '+rec.index+' gone');}
   }
  };
  let scanId=null;
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.watching=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(scanId!==null){clearInterval(scanId);scanId=null;}
   records.clear();
   return {why:st.why};
  };
  const brief=rec=>({index:rec.index,'seen-ms':rec['seen-ms'],ended:rec.ended,rows:rec.rows.slice(0,20),'fact-count':rec.facts.length});
  st.report=function(){return {version:VERSION,active:st.active,watching:st.watching,why:st.why,at:at(),ended:st.ended,'watch-ms':WATCH_MS,counters:Object.assign({},counters),traps:st.traps.map(brief),errors:st.errors.slice()};};
  const items=()=>{
   const out=[{kind:'overview',report:st.report()}];
   for(const rec of st.traps)out.push({kind:'trap',index:rec.index,'seen-ms':rec['seen-ms'],ended:rec.ended,once:rec.once,rows:rec.rows,facts:rec.facts});
   return out;
  };
  st.collect=function(n){
   const pages=[];let cur=[],used=0;
   for(let it of items()){
    let s=JSON.stringify(it);if(s===undefined)continue;
    if(s.length>PAGE_CHARS){it={kind:'cut',of:it.kind,text:s.slice(0,PAGE_CHARS-400)};s=JSON.stringify(it);}
    if(cur.length&&used+s.length+1>PAGE_CHARS){pages.push(cur);cur=[];used=0;}
    cur.push(it);used+=s.length+1;
   }
   if(cur.length)pages.push(cur);
   const page=n===undefined?st.cursor:Math.max(0,Math.floor(n));
   st.cursor=page+1;
   return {page,pages:pages.length,done:page+1>=pages.length,active:st.active,items:pages[page]||[]};
  };
  global.trapWatch=st;
  const live=()=>st.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
  const until=Date.now()+WATCH_MS;
  st.watching=true;
  look();
  scanId=setInterval(()=>{
   try{
    if(!live()){st.dispose('the range was left');return;}
    if(Date.now()>=until){st.dispose('five minutes over');return;}
    look();
   }catch(e){fail('look',e);}
  },SCAN_MS);
  mark('start');
  return say({word,started:true,version:VERSION,'watch-ms':WATCH_MS,'traps-now':st.traps.length});
 }catch(e){
  try{if(word==='start'&&global.trapWatch&&global.trapWatch.active)global.trapWatch.dispose('could not start');}catch(x){}
  return say({word,error:String(e).slice(0,200)});
 }
})();
