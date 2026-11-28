// Unattended diagnostic only. Second half of server-facts.js: returns what was
// counted between the two files, reads the kill count and the combat report
// again, and puts every wrapper and listener back. It is a separate file, like
// feel-probe-collect.js and frame-rate-collect.js, because the runner already
// sends probes as start/collect pairs and a file needs no configuration that
// way. It has no refusal of its own beyond needing an armed probe: taking the
// wrappers out must always be possible, whatever the session has become.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const t=global.probeServer;
  if(!t)return JSON.stringify({collected:false,error:'No server-facts probe was armed'});
  if(t.done)return JSON.stringify({collected:false,again:true,before:t.before,during:t.during,after:t.after,errors:t.errors});
  if(typeof t.finish!=='function')return JSON.stringify({collected:false,error:'The armed probe has no finish step'});
  t.finish();
  return JSON.stringify({collected:true,before:t.before,during:t.during,after:t.after,errors:t.errors});
 }catch(e){return JSON.stringify({collected:false,error:String(e).slice(0,200)});}
})();
