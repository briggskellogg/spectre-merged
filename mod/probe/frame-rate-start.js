// Unattended diagnostic only, read-only apart from the optional console command.
// Reports what paces the frame loop in this process: the engine's frame-rate
// limits and smoothing, the saved display settings, whether the window has
// focus, and then, for durationMs, how often script timers run, how many engine
// frames pass, and the frame delta the engine reports. An optional console
// command (for example 't.MaxFPS 240') is issued first; console settings made
// this way are not saved. Collect with frame-rate-collect.js.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const cfg=Object.assign({durationMs:3000,command:''},global.frameProbeConfig||{});
 const t=global.frameProbe={started:Date.now(),done:false,samples:[],errors:[],command:cfg.command};
 const read=(k,f)=>{try{t[k]=f();}catch(e){t.errors.push(k+': '+String(e).slice(0,90));}};
 const pc=LibGameplay.GetPlayerController(GWorld,0);
 read('level',()=>LibGameplay.GetCurrentLevelName(GWorld,true));
 if(cfg.command)read('commandSent',()=>{LibSystem.ExecuteConsoleCommand(GWorld,cfg.command,pc);return true;});
 read('maxFps',()=>LibSystem.GetConsoleVariableFloatValue('t.MaxFPS'));
 read('vsync',()=>LibSystem.GetConsoleVariableIntValue('r.VSync'));
 read('idleWhenNotForeground',()=>LibSystem.GetConsoleVariableIntValue('t.IdleWhenNotForeground'));
 read('engine',()=>({fixed:GEngine.bUseFixedFrameRate,fixedRate:GEngine.FixedFrameRate,smooth:GEngine.bSmoothFrameRate,range:JSON.stringify(GEngine.SmoothedFrameRateRange).slice(0,160)}));
 read('settings',()=>{const s=UGameUserSettings.GetGameUserSettings();return {limit:s.GetFrameRateLimit(),vsync:s.IsVSyncEnabled(),mode:s.GetFullscreenMode()};});
 read('focused',()=>pc.GetIsWindowFocused());
 const frame=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return null;}};
 const fixed=()=>{try{return LibFixedTick.GetCurrentFrame(GWorld);}catch(e){return null;}};
 const delta=()=>{try{return Math.round(LibGameplay.GetWorldDeltaSeconds(GWorld)*100000)/100;}catch(e){return null;}};
 const timer=setInterval(()=>{
  const now=Date.now()-t.started;
  if(t.samples.length<2000)t.samples.push([now,frame(),delta(),fixed()]);
  if(now>=cfg.durationMs){clearInterval(timer);t.done=true;}
 },1);
 return JSON.stringify({started:true,level:t.level,command:cfg.command,errors:t.errors});
})();
