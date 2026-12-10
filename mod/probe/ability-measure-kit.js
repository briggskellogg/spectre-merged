// PROBE, for an unattended test session only (the ability measuring sessions
// abil1a and abil1b, tools/pending/abilities/measure/terms.md). Not part of any
// build and not a step of the range setup. It presses nothing and calls no
// function of the game: it only writes the choice for the NEXT stage, which must
// be script:mod/probe/kit-select.js (the range's own sponsor request: the game
// state's AbilitySponsors list, then the controller's ServerSetPlayerManufacture,
// shipping-bundle.js 178163-178170; in this client answered by
// mod/restore-local-sponsors.js, the range setup's stand-in for the server side),
// and it reads that probe's report.
//
// Words (global.scriptStageWord):
//   kit-monark, kit-ghostlink, kit-vector, kit-morrgen, kit-muu, kit-bloom,
//   kit-umbra, kit-ryker, kit-pinnacle
//                 global.kitSelectConfig={match:<asset-name fragment as character
//                 codes>} for the next stage. The sponsors' asset names are given as
//                 character codes because the engine rewrites reflected names in
//                 script text, string literals included (mod/probe/kit-select.js 14-18):
//                 Remnant, AugmentedReality, Momentum, AreaControl, Kit8, Guardian,
//                 Recon, Lookout, Soldier (asset names read from the earlier walk,
//                 logs/feel-codexcoverage1205m-kit-current-sponsors.json).
//   restore       global.kitSelectConfig={restore:true}: the sponsor the session
//                 started with.
//   report        (default) global.kitSelect.report() cut down: complete, the
//                 player sponsor, what is missing, the possessed body's three items.
// Reply labels are lower-case and hyphenated: the engine rewrites reflected names
// in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'report');
 global.scriptStageWord='';
 const out={probe:'ability-measure-kit',word};
 const KITS={
  'monark':[82,101,109,110,97,110,116],
  'ghostlink':[65,117,103,109,101,110,116,101,100,82,101,97,108,105,116,121],
  'vector':[77,111,109,101,110,116,117,109],
  'morrgen':[65,114,101,97,67,111,110,116,114,111,108],
  'muu':[75,105,116,56],
  'bloom':[71,117,97,114,100,105,97,110],
  'umbra':[82,101,99,111,110],
  'ryker':[76,111,111,107,111,117,116],
  'pinnacle':[83,111,108,100,105,101,114]
 };
 const MAX_REPLY=44000;
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('original standalone range required');
  const m=/^kit-([a-z]+)$/.exec(word);
  if(m){
   if(!KITS[m[1]])throw Error('unknown kit');
   global.kitSelectConfig={match:KITS[m[1]].slice()};
   out.next='kit-select';out.kit=m[1];
  }else if(word==='restore'){
   global.kitSelectConfig={restore:true};
   out.next='kit-select';out.restore=true;
  }else if(word==='report'){
   reportInto(out);
  }else throw Error('unknown word');
 }catch(e){out.error='ERROR: '+String(e).slice(0,200);}
 let s;
 try{s=JSON.stringify(out);}catch(e){s=JSON.stringify({probe:'ability-measure-kit',word,error:'ERROR: reply not serialisable'});}
 if(s.length>MAX_REPLY)s=JSON.stringify({probe:'ability-measure-kit',word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
 return s;

 function reportInto(o){
  const k=global.kitSelect;
  if(!k||typeof k.report!=='function'){o.error='ERROR: kit-select has not run in this script context';return;}
  let r=null;
  try{r=k.report();}catch(e){o.error='ERROR: report threw: '+String(e).slice(0,160);return;}
  o.complete=r&&r.complete===true;
  o['player-sponsor']=r?r['player-sponsor']:null;
  o.requested=r?r.requested:null;
  o['since-ms']=r?r['since-ms']:null;
  o.call=r?r.call:null;
  o.missing=r&&Array.isArray(r.missing)?r.missing.slice(0,8):null;
  o['stand-in-errors']=r&&Array.isArray(r['stand-in-errors'])?r['stand-in-errors'].slice(0,4):null;
  o.errors=r&&Array.isArray(r.errors)?r.errors.slice(-4):null;
  o.bodies=r&&Array.isArray(r.bodies)?r.bodies.map(b=>({avatar:b.avatar,items:Array.isArray(b.items)?b.items.map(i=>({slot:i.slot,'item-class':i['item-class'],count:i.count})):null})):null;
  try{const pawn=LocalRangeController.K2_GetPawn();o.possessed=pawn?String(pawn).slice(0,90):null;o['possessed-avatar']=pawn&&pawn.AvatarState?String(pawn.AvatarState).slice(0,90):null;}
  catch(e){o.possessed='ERROR: '+String(e).slice(0,100);}
 }
})();
