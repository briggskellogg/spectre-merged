// Returns what frame-rate-start.js measured, summarized: per second, how often
// script timers ran, how many engine frames passed and how many fixed
// simulation frames; and how the reported frame delta and the gaps between
// timer runs were distributed.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const t=global.frameProbe;
 if(!t)return JSON.stringify({collected:false,error:'No frame probe in this script context'});
 const s=t.samples,out={collected:true,done:t.done,level:t.level,command:t.command,commandSent:t.commandSent,maxFps:t.maxFps,vsync:t.vsync,idleWhenNotForeground:t.idleWhenNotForeground,engine:t.engine,settings:t.settings,focused:t.focused,errors:t.errors,samples:s.length};
 if(s.length>1){
  const a=s[0],b=s[s.length-1],seconds=(b[0]-a[0])/1000;
  const bucket=(values,limits)=>{const counts=limits.map(()=>0).concat([0]);for(const v of values){let i=limits.findIndex(l=>v<l);if(i<0)i=limits.length;counts[i]++;}return counts;};
  out.seconds=seconds;
  out.timerRunsPerSecond=Math.round((s.length-1)/seconds*10)/10;
  out.engineFramesPerSecond=a[1]!==null&&b[1]!==null?Math.round((b[1]-a[1])/seconds*10)/10:null;
  out.fixedFramesPerSecond=a[3]!==null&&b[3]!==null?Math.round((b[3]-a[3])/seconds*10)/10:null;
  out.gapLimitsMs=[3,6,9,13,17.5,25,50];
  out.timerGaps=bucket(s.slice(1).map((r,i)=>r[0]-s[i][0]),out.gapLimitsMs);
  out.reportedDeltas=bucket(s.filter(r=>r[2]!==null).map(r=>r[2]),out.gapLimitsMs);
  out.engineFrameSteps=bucket(s.slice(1).filter((r,i)=>r[1]!==null&&s[i][1]!==null).map((r,i)=>r[1]-s[i][1]),[1,2,3,4,6,9]);
  out.first=s.slice(0,24);
 }
 return JSON.stringify(out);
})();
