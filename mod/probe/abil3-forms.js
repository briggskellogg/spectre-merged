// PROBE, for an unattended test session only: the class session abil3 (tools/pending/abilities/abil3/terms.md),
// its first script stage after the range is ready. Not part of any build and not a step of the range setup. It reads
// only: it presses nothing, turns nothing, calls no setter, binds no listener and spawns nothing.
//
// What it is for. Every read the abil3 trials depend on is tried here ALONE, each in its own try, before any trial,
// on objects that stand in the range now (the possessed body, the other body, the dummy, the player state), and the
// reply says per read whether it answered and what. Each read was run by an earlier session (the terms list where);
// none is new to the engine, but none has run in this probe's company, so a refusal is named here first and the
// trials that depend on it are named in the reader.
//   other-body     the player state's getAvatarPawns (as mod/restore-local-siphon-wave.js and
//                  mod/restore-local-buying.js read it), the body that is not possessed, its place and tags
//   redeploy       ps.RedeploySM.GetCurrentStateName(), ps.IsRedeployInProgress(), ps.GetActiveRedeployActor()
//                  (as mod/probe/through-gate.js 61 reads them)
//   owner-hidden   GetOwner() and bHidden of an actor (the dummy) (mod/probe/body-control.js 212,
//                  mod/probe/hit-reaction-watch.js 205)
//   hidden-in-game bHiddenInGame of a component (the dummy's Mesh) (mod/probe/match-move.js 72)
//   capsule-radius GetScaledCapsuleRadius() of a capsule (the dummy's CapsuleComponent) (mod/probe/trap-watch.js 122;
//                  shipping-bundle.js 11869)
//   control-view   the PAWN's GetControlRotation (ability-measure2-run.js; bundle 82344). The controller's own is
//                  refused in the script layer (matchplay1): it is never called here.
//   step-reports   the report() of our own steps: Hidden Grasp (global.localHiddenGraspLifecycle), Siphon Wave
//                  (global.localSiphonWave), the general explosion step (global.localExplosionActors), and the grenade
//                  factory's attempt count (global.localGrenadeFactory): project script, not engine calls
// Word (global.scriptStageWord): try (default). Reply labels are lower-case and hyphenated: the engine rewrites
// reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'try');
 global.scriptStageWord='';
 const out={probe:'abil3-forms',version:1,word,forms:[]};
 const text=v=>{try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}};
 const vec=v=>v&&Number.isFinite(v.X)?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;
 const tagNames=value=>{const found=[];const walk=v=>{if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&!found.includes(v))found.push(v);}else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);};walk(JSON.parse(JSON.stringify(value)));return found.slice(0,30);};
 // One form: its name, 'ok' or 'threw', and what it answered (undefined counts as a refusal: the read is not there).
 const form=(name,fn)=>{
  try{const v=fn();if(v===undefined)out.forms.push([name,'threw','ERROR: '+name+': undefined']);else out.forms.push([name,'ok',v]);}
  catch(e){out.forms.push([name,'threw','ERROR: '+name+': '+String(e).slice(0,140)]);}
 };
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('original standalone range required');
  if(word!=='try')throw Error('unknown word');
  const body=pc.K2_GetPawn(),ps=pc.PlayerState;
  const dummies=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,ASpectrePlayerPawn).OutActors).filter(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  const dummy=dummies[0]||null;
  out.possessed=text(body);out.dummy=text(dummy);
  form('other-body',()=>{
   const all=Array.from(ps.getAvatarPawns());
   const other=all.find(p=>!!p&&p!==body)||null;
   return {count:all.length,'possessed-in-list':all.includes(body),other:text(other),at:other?vec(other.K2_GetActorLocation()):null,
    tags:other?tagNames(other.AvatarState.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags()):null};
  });
  form('redeploy',()=>[text(ps.RedeploySM.GetCurrentStateName()),ps.IsRedeployInProgress()?1:0,text(ps.GetActiveRedeployActor())]);
  form('owner-hidden',()=>{if(!dummy)throw Error('no dummy');return {owner:text(dummy.GetOwner()),hidden:!!dummy.bHidden};});
  form('hidden-in-game',()=>{if(!dummy)throw Error('no dummy');return !!dummy.Mesh.bHiddenInGame;});
  form('capsule-radius',()=>{if(!dummy)throw Error('no dummy');return Math.round(dummy.CapsuleComponent.GetScaledCapsuleRadius());});
  form('control-view',()=>{const r=body.GetControlRotation();return [Math.round(r.Pitch),Math.round(r.Yaw)];});
  const pairs=o=>{const r=[];if(o&&typeof o==='object')for(const k of Object.keys(o)){const v=o[k];if(typeof v==='number'||typeof v==='boolean'||(typeof v==='string'&&v.length<=60))r.push([k,v]);if(r.length>=24)break;}return r;};
  form('report-hidden-grasp',()=>{const g=global.localHiddenGraspLifecycle;if(!g||typeof g.report!=='function')return 'not installed';return pairs(g.report());});
  form('report-siphon-wave',()=>{const g=global.localSiphonWave;if(!g||typeof g.report!=='function')return 'not installed';return pairs(g.report());});
  form('report-explosion-actors',()=>{const g=global.localExplosionActors;if(!g||typeof g.report!=='function')return 'not installed';return pairs(g.report());});
  form('grenade-factory',()=>{const f=global.localGrenadeFactory;return f?f.attempts.length:'not installed';});
 }catch(e){out.error='ERROR: '+String(e).slice(0,200);}
 let s;
 try{s=JSON.stringify(out);}catch(e){s=JSON.stringify({probe:'abil3-forms',word,error:'ERROR: reply not serialisable'});}
 if(s.length>44000)s=JSON.stringify({probe:'abil3-forms',word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
 return s;
})();
