// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes nothing in the game's rules.
//
// What it is for. No test has ever looked: what is drawn (hit markers, effects,
// the dummy's reaction, how the range appears when it loads) has only been
// described by the player. The engine can write the picture it draws to a file
// with its own console command 'shot' ('showui' keeps the interface in it). The
// client image still holds the command words (wide strings SCREENSHOT at
// image+0x782aec0 and HighResShot at image+0x7b8cda8), and the game's script
// exposes UKismetSystemLibrary as LibSystem (shipping-bundle.js 197092), whose
// ExecuteConsoleCommand hands a command to the player's viewport. The game's
// own script never does this, so whether it works in this shipping build, and
// where the pictures land, is measured with this probe.
//
// The game's own: the command and everything behind it. This is an instrument,
// not a stand-in.
//
// Sent by the runner's 'script:' stage (or its -MenuStages), which sets
//   global.scriptStageWord
//       shot             one picture now
//       shot-<label>     one picture now, noted under that label
//       series-<count>-<gap>[-<label>]
//                        count pictures, gap milliseconds apart (at most 120
//                        pictures, at least 50 ms apart); survives or not
//                        across a level change is one of the things measured
//       load-<count>-<gap>
//                        the same series, but only once the level is the
//                        practice range and only once per script context: the
//                        runner sends it again and again while the range loads
//                        (-LoadStages), so the series begins with the first
//                        moment the range's own script context answers.
//                        Measured in run listen1: a series started at the menu
//                        ends when the level changes, with its list.
//       halt             end a running series
//       follow-on        let the walking probes ask for pictures at their own
//                        moments (global.screenShots.take(label)): two after
//                        each shot of mod/probe/feel-probe-start.js, four per
//                        ability slot of mod/probe/kit-abilities.js
//       follow-off       stop that
//       state            (default) the list of pictures asked for so far
// The engine numbers its files itself (ScreenShot00000.png ...), so the reply's
// list, in order, is what tells which picture is which. Each request is also a
// marker in the sound recording when one is open.
//
// The reply's labels are lower-case and hyphenated on purpose: the engine
// rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 const out={word:word};
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||global.Merged)throw Error('Original standalone game required');
  const st=global.screenShots||(global.screenShots={asked:[],failed:0,timer:null,left:0,errors:[],follow:false});
  const fail=e=>{st.errors.push(String(e).slice(0,140));if(st.errors.length>8)st.errors.shift();};
  out['command-kind']=typeof UKismetSystemLibrary.ExecuteConsoleCommand;
  const take=label=>{
   try{
    // The world and controller of this moment: a series may outlive the level it was started in.
    const pc=LibGameplay.GetPlayerController(GWorld,0);
    UKismetSystemLibrary.ExecuteConsoleCommand(GWorld,'shot showui',pc);
    st.asked.push([Date.now(),label]);if(st.asked.length>600)st.asked.shift();
    if(global.soundCapture)try{global.soundCapture.mark('shot '+label);}catch(e){}
    return true;
   }catch(e){st.failed++;fail(e);return false;}
  };
  // For other probes: a picture now, only while following is on.
  st.take=label=>st.follow?take(String(label).replace(/[^a-z0-9 ._+-]/gi,'-').slice(0,50)):false;
  const halt=()=>{if(st.timer!==null){clearInterval(st.timer);st.timer=null;}st.left=0;};
  let level='unreadable';
  try{level=String(LibGameplay.GetCurrentLevelName(GWorld,true));}catch(e){}
  let series=word;
  if(word.indexOf('load-')===0){
   if(level!=='ShootingRange_P'){out.waiting=true;series='';}
   else if(st.loaded){out.already=true;series='';}
   else{st.loaded=true;series='series-'+word.slice(5)+'-range';}
  }
  if(word==='shot'||word.indexOf('shot-')===0){
   out.taken=take(word==='shot'?'single':word.slice(5));
  }else if(series.indexOf('series-')===0){
   const parts=series.split('-'),count=Math.min(120,Math.max(1,parseInt(parts[1],10)||1)),gap=Math.max(50,parseInt(parts[2],10)||200),label=parts.slice(3).join('-')||'series';
   halt();
   st.left=count;
   let index=0;
   const step=()=>{if(st.left<=0){halt();return;}st.left--;take(label+' '+(index++));if(st.left<=0)halt();};
   step();
   if(st.left>0)st.timer=setInterval(()=>{try{step();}catch(e){fail(e);halt();}},gap);
   out.started=true;out.count=count;out.gap=gap;
  }else if(word==='halt'){
   halt();out.halted=true;
  }else if(word==='follow-on'||word==='follow-off'){
   st.follow=word==='follow-on';
  }
  out.following=!!st.follow;
  out.running=st.timer!==null;out.left=st.left;out.failed=st.failed;out.errors=st.errors.slice(-4);
  out['asked-count']=st.asked.length;out.asked=st.asked.slice(-400);
  out.level=level;
 }catch(e){out.error=String(e).slice(0,200);}
 return JSON.stringify(out);
})();
