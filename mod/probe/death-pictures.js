// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes nothing in the game's rules. Unmeasured: it
// has never run in the game.
//
// What it is for. A series of pictures of the range dummy's death at fixed times
// after the kill, for the player's eyes and to set beside the death facts
// (mod/probe/death-facts.js; notes tools/pending/death/facts-probe.md).
// mod/probe/screen-shot.js cannot take them: its series starts when its stage is sent,
// not at the kill, and its follow mode takes pictures only 60 and 200 ms after every
// shot fired (mod/probe/feel-probe-start.js 127), that is beside each of the six shots.
// This file takes the same picture the same way (the engine's own console command
// 'shot showui' through UKismetSystemLibrary.ExecuteConsoleCommand, as screen-shot.js
// 60 does), but only after the kill, at the times below.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   start     arm: read the range dummies' health every 16 ms for at most 60 s;
//             at the first kill seen (a dummy's health going from above 0 to 0 or
//             below) take one picture at each of 100, 300, 500, 650, 800, 1000 and
//             1300 ms after that sample, checking every rendered frame from the kill
//             on; then end by itself (why: 'pictures taken')
//   stop      end, and remove global.deathPictures
//   (other)   the record: the kill moment and the pictures asked for, in order
// The engine numbers its files itself; the runner moves them to logs/shot-<Tag>-<nnn>.png
// in the order written, so the n-th entry of 'pictures' is the n-th file when no other
// picture is taken in the run.
// Per picture: the planned and the actual ms after the kill sample, the frame number,
// and, read just before the command, the dead dummy's IsAnySimulatingPhysics and its
// active montage with its position (the reads of mod/probe/hit-reaction-watch.js
// 201-203). A read that throws leaves 'error: ...' in its field.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const say=value=>{try{return JSON.stringify(value);}catch(e){return '{"error":"reply not serializable"}';}};
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const word=String(global.scriptStageWord||'state');global.scriptStageWord=undefined;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const old=global.deathPictures;
  if(word!=='start'){
   if(!old)return say({word,error:'not started'});
   if(word==='stop'){const stopped=old.dispose('stopped by the stage');const record=old.record();global.deathPictures=undefined;return say({word,stopped,removed:global.deathPictures===undefined,record});}
   return say({word,record:old.record()});
  }
  if(old&&old.active)return say({word,started:false,'already-armed':true});
  global.deathPictures=undefined;
  const VERSION=1,POLL_MS=16,LIMIT_MS=60000,SCAN_MS=200,OFFSETS=[100,300,500,650,800,1000,1300],MAX_ERRORS=16,MAX_TICK_ERRORS=10;
  const pawnclass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const began=Date.now(),at=()=>Date.now()-began;
  const st={version:VERSION,active:true,why:'',ended:null,'kill-ms':null,'kill-dummy':null,pictures:[],failed:0,errors:[],polls:0,'tick-errors':0};
  const fail=(label,e)=>{if(st.errors.length<MAX_ERRORS)st.errors.push(at()+' '+label+': '+text(e).slice(0,140));};
  const field=(label,f)=>{try{const v=f();return v===true?1:v===false?0:(v===undefined||v===null?'none':v);}catch(e){fail(label,e);return 'error: '+text(e).slice(0,60);}};
  const known=[];let lastScan=-1e9,victim=null,next=0,timer=null;
  const scan=()=>{
   try{for(const a of Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnclass).OutActors))if(/ShootingRange_Dummy/.test(String(a))&&!known.some(d=>d.pawn===a)&&known.length<8)known.push({pawn:a,index:known.length,hp:null});}
   catch(e){fail('scan',e);}
  };
  const frame=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return null;}};
  const shoot=planned=>{
   const d=victim;
   let anim=null,montage=null;
   try{anim=d.pawn.Mesh.GetAnimInstance();montage=anim?anim.GetCurrentActiveMontage():null;}catch(e){fail('montage',e);}
   const entry={'planned-ms':planned,'taken-ms':at()-st['kill-ms'],frame:frame(),
    physics:field('physics',()=>d.pawn.Mesh.IsAnySimulatingPhysics()),
    montage:montage?field('montage name',()=>String(montage).slice(1).split(' ')[0].slice(0,60)):'none',
    'montage-at':montage?field('montage position',()=>Math.round(anim.Montage_GetPosition(montage)*1000)/1000):'none'};
   try{UKismetSystemLibrary.ExecuteConsoleCommand(GWorld,'shot showui',LibGameplay.GetPlayerController(GWorld,0));entry.asked=1;}
   catch(e){st.failed++;fail('picture',e);entry.asked=0;}
   st.pictures.push(entry);
  };
  const tick=()=>{
   if(!st.active)return;
   try{
    if(LibGameplay.GetPlayerController(GWorld,0)!==pc||LibJavascript.GetNetMode(GWorld)!==0){st.dispose('the range was left');return;}
    const now=at();
    if(st['kill-ms']===null){
     st.polls++;
     if(now>=LIMIT_MS){st.dispose('no kill in the time');return;}
     if(now-lastScan>=SCAN_MS){lastScan=now;scan();}
     for(const d of known){
      let hp=null;try{hp=d.pawn.AvatarState.getHealth();}catch(e){continue;}
      if(typeof hp!=='number')continue;
      if(typeof d.hp==='number'&&d.hp>0&&hp<=0){st['kill-ms']=now;st['kill-dummy']=d.index;victim=d;break;}
      d.hp=hp;
     }
     if(st['kill-ms']!==null){clearInterval(timer);timer=setInterval(()=>{try{tick();}catch(e){fail('tick',e);}},1);}
     return;
    }
    while(next<OFFSETS.length&&now-st['kill-ms']>=OFFSETS[next]){shoot(OFFSETS[next]);next++;}
    if(next>=OFFSETS.length)st.dispose('pictures taken');
   }catch(e){
    // A throw before the limit test (the range check above) would otherwise skip the
    // 60 s limit and keep the timer forever (tools/pending/death/facts-probe.md, second
    // reading): the limit and a run of failed ticks end it here, as in death-facts.js.
    fail('tick',e);
    try{
     st['tick-errors']++;
     if(st.active&&at()>=LIMIT_MS)st.dispose('time cap');
     else if(st.active&&st['tick-errors']>=MAX_TICK_ERRORS)st.dispose('the range check failed');
    }catch(x){if(timer!==null){clearInterval(timer);timer=null;}}
   }
  };
  st.dispose=function(why){
   if(!st.active)return {already:true,why:st.why};
   st.active=false;st.why=String(why||'disposed').slice(0,80);st.ended=at();
   if(timer!==null){clearInterval(timer);timer=null;}
   return {why:st.why};
  };
  st.record=function(){return {version:VERSION,active:st.active,why:st.why,at:at(),ended:st.ended,'poll-ms':POLL_MS,'limit-ms':LIMIT_MS,offsets:OFFSETS.slice(),
   'kill-ms':st['kill-ms'],'kill-dummy':st['kill-dummy'],'dummies-seen':known.length,polls:st.polls,'tick-errors':st['tick-errors'],pictures:st.pictures.slice(),failed:st.failed,errors:st.errors.slice()};};
  global.deathPictures=st;
  tick();
  if(st.active&&timer===null)timer=setInterval(()=>{try{tick();}catch(e){fail('tick',e);}},POLL_MS);
  return say({word,started:true,version:VERSION,offsets:OFFSETS,'dummies-seen':known.length,'command-kind':typeof UKismetSystemLibrary.ExecuteConsoleCommand});
 }catch(e){
  try{if(word==='start'&&global.deathPictures&&global.deathPictures.active)global.deathPictures.dispose('could not start');}catch(x){}
  return say({word,error:text(e).slice(0,200)});
 }
})();
