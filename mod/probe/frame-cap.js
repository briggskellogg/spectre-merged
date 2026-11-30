// PROBE, for an unattended test session only. Not part of any build.
// It sets the engine's frame-rate cap for the rest of the session with the engine's own console variable
// (t.MaxFPS), the same way the bridge sets its cap of 240 after the range setup (tools/LocalRangeBridge.cpp 1008)
// and through the same call the picture probe uses for its console command (mod/probe/screen-shot.js 60). The
// variable is not saved anywhere; the next session starts from the bridge's cap again.
//
// What it is for. Run sprintfacts2 (November 30, 2026) showed the sprint's speed factor rising only on the sample
// after a picture was taken, that is after one long frame, and run sprint1, with steady frames near 240 a second,
// never showed it rising. This probe lets one session press sprint at several frame rates without any picture.
//
// Word (the runner's 'script:' stage sets global.scriptStageWord): 'cap-<n>' with n from 30 to 1000.
// Reply: was-set, asked-cap, command, command-kind, problems. Hyphenated labels on purpose: the engine rewrites
// reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;
 const m=/^cap-([0-9]{2,4})$/.exec(word);
 if(!m)return JSON.stringify({'was-set':false,reason:'unknown word'});
 const cap=Number(m[1]);
 if(!(cap>=30&&cap<=1000))return JSON.stringify({'was-set':false,reason:'cap out of range','asked-cap':cap});
 const problems=[];
 const command='t.MaxFPS '+cap;
 let kind='undefined',done=false;
 try{kind=typeof UKismetSystemLibrary.ExecuteConsoleCommand;}catch(e){problems.push('kind: '+String(e).slice(0,100));}
 if(kind==='function'){
  try{UKismetSystemLibrary.ExecuteConsoleCommand(GWorld,command,LibGameplay.GetPlayerController(GWorld,0));done=true;}
  catch(e){problems.push('command: '+String(e).slice(0,100));}
 }
 return JSON.stringify({'was-set':done,'asked-cap':cap,command,'command-kind':kind,problems});
})();
