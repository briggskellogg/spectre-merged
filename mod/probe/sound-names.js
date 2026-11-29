// PROBE, for an unattended test session only. It changes nothing the game does:
// it sits above whatever is in place on the vision manager's two functions
// PlayInstantSound and StartLoopingSound, lets every call through unchanged, and
// keeps a table: which one-shot sound (the last part of options.AkEvent_Path) and
// which loop (options.SoundName, shipping-bundle.js 70133-70150) was asked for, how
// often, and how often a playing sound came back (a number other than 0) or did not.
// The range setup's world-sounds step counts the same calls without their names
// (mod/restore-local-world-sounds.js); run wide1 of November 29, 2026 left one silent
// one-shot sound and two silent loops unnamed.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord): 'start' (or
// none), 'collect' (the tables so far), 'stop' (the tables, then the functions that
// were in place come back). Stop it before the range is left, so that the range's
// own leave handler finds its functions where it put them.
// Reply of collect and stop: instant-kinds, loop-kinds, instant-silent and
// loop-silent (the names with at least one call that brought no playing sound),
// loops and instant (rows: name, asked, played, silent, other), errors.
// Hyphenated labels on purpose: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'start');global.scriptStageWord=undefined;
 const previous=global.soundNames;
 if(word==='collect'||word==='stop'){
  const out=previous&&previous.report?previous.report():{started:false};
  if(word==='stop'&&previous&&typeof previous.dispose==='function'){previous.dispose();global.soundNames=null;}
  return JSON.stringify(out);
 }
 if(word!=='start')return JSON.stringify({started:false,reason:'unknown word'});
 if(previous&&previous.active)return JSON.stringify({started:true,already:true});
 if(typeof USpectreVisionManagerWorldSubsystem==='undefined'||!USpectreVisionManagerWorldSubsystem.prototype)throw Error('Original vision manager class unavailable');
 const holder=USpectreVisionManagerWorldSubsystem.prototype;
 const state={active:true,instant:{},loops:{},errors:[]};
 const fail=e=>{if(state.errors.length<10)state.errors.push(String(e).slice(0,120));};
 const tail=t=>{const text=String(t);return text.slice(text.lastIndexOf('.')+1).slice(0,70);};
 const tally=(table,name,id)=>{
  const row=table[name]||(table[name]={asked:0,played:0,silent:0,other:0});
  row.asked++;
  if(typeof id==='number'){if(id!==0)row.played++;else row.silent++;}else row.other++;
 };
 const made=[];
 const wrap=(fnName,table,nameOf)=>{
  const below=holder[fnName];
  if(typeof below!=='function'){fail(fnName+' missing');return;}
  const wrapper=function(){
   const result=below.apply(this,arguments);
   try{const id=result&&typeof result==='object'?result.$:result;tally(table,nameOf(arguments[2]),id);}catch(e){fail(e);}
   return result;
  };
  try{
   const own=Object.prototype.hasOwnProperty.call(holder,fnName),before=own?Object.getOwnPropertyDescriptor(holder,fnName):null;
   Object.defineProperty(holder,fnName,{value:wrapper,writable:true,configurable:true,enumerable:before?!!before.enumerable:false});
   if(holder[fnName]!==wrapper)throw Error('the class did not take the wrapper for '+fnName);
   made.push({fnName,wrapper,own,before});
  }catch(e){fail(e);}
 };
 wrap('PlayInstantSound',state.instant,o=>{try{return tail(o.AkEvent_Path)||'(empty)';}catch(e){return 'unnamed';}});
 wrap('StartLoopingSound',state.loops,o=>{try{return String(o.SoundName).slice(0,70)||'(empty)';}catch(e){return 'unnamed';}});
 state.report=function(){
  const rows=t=>Object.keys(t).sort().map(k=>[k,t[k].asked,t[k].played,t[k].silent,t[k].other]);
  const quiet=t=>Object.keys(t).filter(k=>t[k].silent>0||t[k].other>0).sort();
  return {started:true,active:state.active,'instant-kinds':Object.keys(state.instant).length,'loop-kinds':Object.keys(state.loops).length,
   'instant-silent':quiet(state.instant),'loop-silent':quiet(state.loops),loops:rows(state.loops),instant:rows(state.instant).slice(0,150),errors:state.errors.slice()};
 };
 state.dispose=function(){
  state.active=false;
  // Each function below comes back only if this probe's wrapper is still the one in place.
  for(const m of made.slice().reverse()){
   try{if(holder[m.fnName]===m.wrapper){if(m.own&&m.before)Object.defineProperty(holder,m.fnName,m.before);else delete holder[m.fnName];}}catch(e){}
  }
 };
 global.soundNames=state;
 return JSON.stringify({started:true,wrapped:made.map(m=>m.fnName),errors:state.errors.slice()});
})();
