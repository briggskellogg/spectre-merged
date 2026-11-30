// PROBE, for an unattended test session only. It installs nothing and changes nothing the game does.
// What one look of the actor-state-machines step costs in the running game. The step looks at two actor lists every
// 50 ms for the whole range visit (mod/candidate/actor-state-machines.js 277-305 and 330; its copy in the range
// setup is mod/restore-local-actor-state-machines.js), and that cost had not been measured (notes, "## Review of the
// setup step", last finding). This probe calls the installed adapter's own look (global.localActorMachines.scan, the
// same call its timer makes) up to 400 times in a row, for at most 1500 ms, and times it. A look made here does
// what the timer's next look would do and nothing else; it only adds to the adapter's count of looks.
//
// Word (the runner's 'script:' stage sets global.scriptStageWord): 'measure' (or none).
// Reply: was-measured, look-count, total-ms, mean-ms, worst-ms, over-2-ms (looks that took more than 2 ms),
// found-most (the most actors of the adapter's classes one look met), time-source ('fine' when the engine offers a
// sub-millisecond clock, else 'whole-ms': then a single look under 1 ms reads 0 and only total-ms and mean-ms are
// exact), looks-before and looks-after (the adapter's own count), adapter-word, adapter-version, problems.
// Hyphenated labels on purpose: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'measure');global.scriptStageWord=undefined;
 if(word!=='measure')return JSON.stringify({'was-measured':false,reason:'unknown word'});
 const adapter=global.localActorMachines;
 if(!adapter||typeof adapter.scan!=='function'||!adapter.active)return JSON.stringify({'was-measured':false,reason:'no active adapter'});
 const MOST=400,LONGEST_MS=1500;
 let fine=false;
 try{fine=typeof performance!=='undefined'&&!!performance&&typeof performance.now==='function';}catch(e){fine=false;}
 const clock=fine?()=>performance.now():()=>Date.now();
 const problems=[];
 const before=adapter.looks;
 let count=0,worst=0,slow=0,most=0;
 const began=clock();let previous=began;
 while(count<MOST){
  let met=0;
  try{met=adapter.scan();}catch(e){if(problems.length<5)problems.push(String(e).slice(0,120));break;}
  const now=clock(),took=now-previous;previous=now;count++;
  if(took>worst)worst=took;
  if(took>2)slow++;
  if(typeof met==='number'&&met>most)most=met;
  if(now-began>=LONGEST_MS)break;
 }
 const total=previous-began,tidy=x=>Math.round(x*1000)/1000;
 return JSON.stringify({'was-measured':count>0,'look-count':count,'total-ms':tidy(total),'mean-ms':count?tidy(total/count):null,
  'worst-ms':tidy(worst),'over-2-ms':slow,'found-most':most,'time-source':fine?'fine':'whole-ms',
  'looks-before':before,'looks-after':adapter.looks,'adapter-word':String(adapter.wordKey),'adapter-version':adapter.version,problems});
})();
