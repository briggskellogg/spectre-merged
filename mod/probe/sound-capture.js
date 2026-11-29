// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes nothing in the game's rules.
//
// What it is for. No test has ever listened: a playing id is not a heard sound.
// Wwise can write what its engine sends to the speakers into a WAV file, and
// the game still carries the three reflected functions for it on
// UAkGameplayStatics (global LibAkAudio, shipping-bundle.js 197094):
// StartOutputCapture(file name), AddOutputCaptureMarker(text) and
// StopOutputCapture(). Their names were read in the client image (ASCII at
// image+0x82f513f, +0x82ef03b, +0x82f5292). The game's own script never calls
// them. Measured in run listen0 (November 28, 2026): they work in this build;
// a capture named without a folder is written, as 48,000 Hz 16-bit stereo, to
// %LOCALAPPDATA%\Spectre\Saved\Wwise\<name>.wav with the markers in it; a name
// with a full path leaves no file. A capture records what the engine plays, so
// the session must not run with the master volume at 0 (the runner's
// -MasterVolume).
//
// The game's own: the three functions and everything behind them. Nothing here
// is a stand-in for anything; this is an instrument.
//
// Sent by the runner's 'script:' stage, which sets
//   global.scriptStageWord  what to do:
//       start            begin a capture named smcapture-<tag>-a
//       start-<name>     begin a capture named smcapture-<tag>-<name>
//                        (lower-case letters and digits)
//       mark-<text>      put a marker with that text into the capture
//       stop             end the capture
//       state            (default) only say what is known
//   global.scriptStageTag   the session tag (lower-case letters and digits)
//   global.scriptStageLogs  the project's logs folder, forward slashes
// Other probes may mark the capture through global.soundCapture.mark(text): it
// does nothing unless a capture is open.
//
// The reply's labels are lower-case and hyphenated on purpose: the engine
// rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state'),tag=String(global.scriptStageTag||'x'),logs=String(global.scriptStageLogs||'');
 const out={word:word};
 try{
  if(LibJavascript.GetNetMode(GWorld)!==0||global.Merged)throw Error('Original standalone game required');
  const lib=UAkGameplayStatics;
  out['start-kind']=typeof lib.StartOutputCapture;out['marker-kind']=typeof lib.AddOutputCaptureMarker;out['stop-kind']=typeof lib.StopOutputCapture;
  const st=global.soundCapture||(global.soundCapture={open:null,began:0,files:[],marks:[],
   mark:function(text){
    if(!this.open)return false;
    const clean=String(text).replace(/[^a-z0-9 ._-]/gi,'-').slice(0,60);
    // Ended with ';': markers added in the same moment come out of the engine as one cue point with their texts
    // run together (seen in run listen1), and tools/read-sound-capture.py splits them there.
    try{UAkGameplayStatics.AddOutputCaptureMarker(clean+';');this.marks.push([Date.now()-this.began,clean]);if(this.marks.length>4000)this.marks.shift();return true;}catch(e){return false;}
   }});
  // Folders the engine knows, for finding the file afterwards.
  if(typeof UBlueprintPathsLibrary!=='undefined'){
   const paths={};
   for(const [label,name] of [['saved-dir','ProjectSavedDir'],['log-dir','ProjectLogDir'],['content-dir','ProjectContentDir'],['launch-dir','LaunchDir'],['base-dir','EngineDir']]){
    try{const p=UBlueprintPathsLibrary[name]();let full=p;try{full=UBlueprintPathsLibrary.ConvertRelativePathToFull(p,'');}catch(e){}paths[label]=String(full).slice(0,200);}catch(e){paths[label]='unreadable';}
   }
   out.folders=paths;
  }else out.folders='no paths library';
  if(word==='start'||word.indexOf('start-')===0){
   if(st.open){out['already-open']=st.open;}
   else{
    const part=word==='start'?'a':word.slice(6);
    if(!/^[a-z0-9]+$/.test(part))throw Error('capture names take lower-case letters and digits');
    const name='smcapture-'+tag+'-'+part;
    const result=lib.StartOutputCapture(name);
    st.open=name;st.began=Date.now();st.marks=[];st.files.push(name);
    out.started=true;out.name=name;out['returned']=result===undefined?'nothing':String(result).slice(0,60);
    st.mark('capture-begin');
   }
  }else if(word==='stop'){
   if(!st.open){
    // A script context does not outlive a level change (measured in run listen1), so a capture started before one
    // is not known here; the engine's stop is harmless when nothing is open.
    out['was-open']=false;
    try{lib.StopOutputCapture();out.forced=true;}catch(e){out.forced=false;}
   }else{
    st.mark('capture-end');
    const result=lib.StopOutputCapture();
    out.stopped=true;out.name=st.open;out['open-ms']=Date.now()-st.began;out['returned']=result===undefined?'nothing':String(result).slice(0,60);
    out['mark-count']=st.marks.length;out.marks=st.marks.slice(0,400);
    st.open=null;
   }
  }else if(word.indexOf('mark-')===0){
   out.marked=st.mark(word.slice(5));
  }
  out.open=st.open;out.files=st.files.slice(-6);
  try{const gi=USpectreGameInstance.Cast(LibGameplay.GetGameInstance(GWorld));out['volume-setting']=gi&&typeof gi.GetMasterVolume==='function'?gi.GetMasterVolume():'not readable';}catch(e){out['volume-setting']='unreadable';}
 }catch(e){out.error=String(e).slice(0,200);}
 return JSON.stringify(out);
})();
