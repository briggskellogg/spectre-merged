// CANDIDATE, for an unattended test session only. Not part of any build and not a step of the
// range setup. Unmeasured: it has never run in the game. Notes: tools/pending/sprint/switch-build.md.
//
// What it is for. The range setup's step mod/configure-native-local.js (lines 20-22) sets, on both
// of the player's bodies, the movement state's property '^ABCEV9TQHm60E+JETnxhPlGLe' to true. A
// reading of the game image (tools/pending/sprint/time-slice.md) names it the movement state's
// sub-tick switch (state +0x108, INFERRED name bSubTickMovementEnabled): true steps the movement once
// per rendered frame, false leaves it to the game's fixed tick of 16 ms, which is the game's own
// default. This file lets one session read the switch and turn it off (the candidate recovery) or
// back on (what the setup does today, the control), without changing the setup.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord; taken once):
//   report (or no word)  read only: the controller and each avatar body: name, role, possessed or
//                        not, the switch's value and its typeof, fixed-tick authority, actor location
//                        and the movement state's location; the net mode, and the fixed-tick frame of
//                        the possessed body when it can be read
//   off                  write false to the switch on every avatar body; before and after per body
//   on                   write true the same way
// A word that is not one of these is refused and nothing is written.
// Guards, as mod/configure-native-local.js 4-9: standalone (net mode 0), the shooting range's
// controller, not the merged mode, exactly two avatar bodies; otherwise a refusal that names why.
// It writes nothing but that one property, starts no timer and never throws out: each read has its
// own guard and its error goes to 'problems'. A read-back that differs from what was written is
// 'took': false. The reply is one JSON string. Labels are lower-case and hyphenated on purpose: the
// engine rewrites reflected names in script text, string literals included; the switch's own name is
// therefore written in its rewritten form, as the setup step writes it.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const KEY='^ABCEV9TQHm60E+JETnxhPlGLe';
 let word='';
 try{word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;}catch(e){}
 if(word==='')word='report';
 const problems=[];
 const say=v=>{
  try{return JSON.stringify(Object.assign({word},v,{problems}));}
  catch(e){try{return JSON.stringify({word,error:'reply not serializable',problems:problems.map(String)});}catch(x){return '{"error":"reply not serializable"}';}}
 };
 const note=(label,e)=>{try{problems.push(label+': '+String(e&&e.message||e).slice(0,120));}catch(x){problems.push(label+': unreadable error');}};
 const read=(label,f)=>{try{return f();}catch(e){note(label,e);return 'error';}};
 const vec=v=>{const c=JSON.parse(JSON.stringify(v));return [c.X,c.Y,c.Z].map(n=>typeof n==='number'?Math.round(n*100)/100:n);};
 const named=o=>String(o).slice(0,90);
 if(word!=='report'&&word!=='off'&&word!=='on')return say({refused:'unknown word'});
 // Guards. Nothing is written before all of them hold.
 let pc=null;
 try{pc=LocalRangeController;}catch(e){note('controller',e);}
 let mode=null;
 try{mode=LibJavascript.GetNetMode(GWorld);}catch(e){note('net-mode',e);return say({refused:'net mode unreadable'});}
 if(mode!==0)return say({refused:'not standalone','net-mode':mode});
 let isRange=false;
 try{isRange=!!pc&&String(pc).includes('ShootingRangeController');}catch(e){note('controller-name',e);}
 if(!isRange)return say({refused:'not the shooting range controller','net-mode':mode});
 let merged=false;
 try{merged=!!global.Merged;}catch(e){note('merged',e);merged=true;}
 if(merged)return say({refused:'merged mode','net-mode':mode});
 let pawns=null;
 try{pawns=Array.from(pc.PlayerState.getAvatarPawns());}catch(e){note('avatars',e);return say({refused:'avatars unreadable','net-mode':mode});}
 if(pawns.length!==2)return say({refused:'exactly two avatars required',avatars:pawns.length,'net-mode':mode});
 let possessed=null;
 try{possessed=pc.K2_GetPawn();}catch(e){note('possessed',e);}
 const isPossessed=p=>{try{return !!possessed&&(possessed===p||String(possessed)===String(p));}catch(e){note('possessed-compare',e);return 'error';}};
 const valueOf=(i,label)=>read('body-'+i+' '+label,()=>p2v(pawns[i]));
 const p2v=p=>p.SpectreMovement.SpectreMovementState[KEY];
 const kind=v=>v==='error'?'error':typeof v;
 if(word==='report'){
  const controller={
   name:read('controller name',()=>named(pc)),
   role:read('controller role',()=>pc.Role),
  };
  const bodies=pawns.map((p,i)=>{
   const value=valueOf(i,'value');
   return {
    name:read('body-'+i+' name',()=>named(p)),
    role:read('body-'+i+' role',()=>p.Role),
    possessed:isPossessed(p),
    value,
    'value-type':kind(value),
    'fixed-tick-authority':read('body-'+i+' authority',()=>p.HasFixedTickAuthority()),
    'actor-location':read('body-'+i+' actor-location',()=>vec(p.K2_GetActorLocation())),
    'state-location':read('body-'+i+' state-location',()=>vec(p.SpectreMovement.GetMovementStateLocation())),
   };
  });
  const frame=possessed?read('fixed-frame',()=>LibFixedTick.GetCurrentFrame(possessed)):'no possessed body';
  return say({'net-mode':mode,controller,bodies,'fixed-frame':frame});
 }
 // 'off' or 'on': the one property, on every avatar body.
 const want=word==='on';
 const bodies=pawns.map((p,i)=>{
  const before=valueOf(i,'before');
  let wrote=false;
  try{p.SpectreMovement.SpectreMovementState[KEY]=want;wrote=true;}catch(e){note('body-'+i+' write',e);}
  const after=valueOf(i,'after');
  return {
   name:read('body-'+i+' name',()=>named(p)),
   possessed:isPossessed(p),
   before,'before-type':kind(before),
   wrote,
   after,'after-type':kind(after),
   took:wrote&&after===want,
  };
 });
 return say({'net-mode':mode,written:want,bodies,'all-took':bodies.every(b=>b.took===true)});
})();
