// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch. It changes the player's sponsor kit in the practice range.
// It picks one sponsor and asks for it exactly as the range's own sponsor screen
// does (shipping-bundle.js 178152-178177: the game state's AbilitySponsors list,
// then the local controller's ServerSetPlayerManufacture(sponsor)). In this
// client that call reaches mod/restore-local-sponsors.js, the range setup's
// stand-in for the server side (ps.SetSponsor, then the original asynchronous
// load and InitializeAvatarInventoryBySponsor for both bodies). Nothing else is
// changed and nothing is pressed.
//
// The choice is written by the runner in front of this text, the way the other
// stages pass parameters (tools/run-hands-off-session.ps1, Probe and FrameProbe):
//   global.kitSelectConfig={index:3}        AbilitySponsors[3]
//   global.kitSelectConfig={match:[71,117]} the first sponsor whose asset name
//                                           contains these characters (any case);
//                                           given as character codes because the
//                                           engine rewrites any reflected name in a
//                                           script text, string literals included
//   global.kitSelectConfig={restore:true}   the sponsor the session started with
//   global.kitSelectConfig={list:true}      choose nothing; only the report
// It returns at once. Progress is read with global.kitSelect.report(), which the
// runner polls: the requested sponsor; whether the player state's PlayerSponsor
// is it; whether PendingSponsor is cleared; whether the stand-in's initialized
// sponsor is it; both bodies' three equipment items with class and count; and
// the stand-in's errors since the request. "complete" is true when the first
// three hold and both bodies have three items. Whether each item's class is one
// of the sponsor's own granted classes is reported beside it ("classes-match")
// but does not decide "complete": that comparison rests on class names read two
// different ways and has not been seen in the game.
// On the first call (per controller) it records, once: the asset names of all
// sponsors (with display names), of the game mode's RandomSelectionAbilitySponsors,
// and the sponsor the session started with (kept by reference for "restore").
//
// Names used, and where the game's own script uses them (shipping-bundle.js):
//   LibGameplay.GetGameState(GWorld).AbilitySponsors   mod/restore-local-sponsors.js 31-32;
//                                                      the screen's own read 178163-178165
//   pc.ServerSetPlayerManufacture(sponsor)             178170
//   LibJavascript.GetName(sponsor)                     51222
//   sponsor.SponsorUnlockItem.DisplayName.ToString()   51223
//   sponsor.GrantedItemClassesLoaded                   80996-80998, mod/restore-local-sponsors.js 15
//   LibScript.GetGameMode()                            60653
//   gameMode.RandomSelectionAbilitySponsors            51233 (declared 51446 on JS_MatchGameMode)
//   gameMode.bUseSponsors                              51214
//   ps.PlayerSponsor, ps.PendingSponsor                80929, 80956-80999
//   ps.getValidAvatarStates()                          7756
//   avatar.getPrimaryEquipment / getSecondaryEquipment / getTertiaryEquipment
//                                                      8224-8239
//   item.GetItemCount()                                8785, 32906
//   global.localSponsors {controller, original, initialized, requests, errors}
//                                                      mod/restore-local-sponsors.js 9-11
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const cfg=global.kitSelectConfig||{};
 global.kitSelectConfig=null;
 try{
  const pc=LocalRangeController,ps=pc.PlayerState;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(!ps)throw Error('No local player state');
  const text=v=>{try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}};
  const name=o=>{if(!o)return null;try{return LibJavascript.GetName(o);}catch(e){return text(o);}};
  // A class prints as "function BP_Name_C() { [native code] }" (mod/probe/ability-check.js).
  const className=c=>{
   if(!c)return null;
   try{const s=String(c),m=/function\s+([A-Za-z0-9_]+)/.exec(s)||/class\s+([A-Za-z0-9_]+)/.exec(s);if(m)return m[1];}catch(e){}
   try{if(typeof c==='function'&&c.name)return String(c.name);}catch(e){}
   try{return LibJavascript.GetName(c);}catch(e){return text(c);}
  };
  // "[BP_Thing_C_2147479403 - <<X>>]" -> "BP_Thing_C"
  const objectClass=o=>{const n=name(o);return n?String(n).replace(/^\[/,'').replace(/ - .*$/,'').replace(/_\d+$/,''):null;};
  // The same sponsor: the same script object, or failing that the same asset name (sponsors are data assets with
  // unique names). Identity alone would, if the engine ever handed out two script objects for one asset, leave
  // every selection incomplete and so lose the whole walk.
  const same=(a,b)=>!!a&&!!b&&(a===b||name(a)===name(b));
  const sponsors=()=>Array.from(LibGameplay.GetGameState(GWorld).AbilitySponsors);
  let k=global.kitSelect;
  if(!k||k.controller!==pc){
   // First call for this controller: what the session started with, recorded once.
   k={controller:pc,first:null,calls:0,errors:[]};
   const held={start:null,requested:null};
   Object.defineProperty(k,'held',{value:held,enumerable:false,writable:true});
   const first={at:Date.now(),sponsors:null,random:null,start:null,'start-index':null,'game-mode':null,'uses-sponsors':null};
   try{
    const all=sponsors();
    first.sponsors=all.map((s,i)=>{let display=null;try{display=s.SponsorUnlockItem.DisplayName.ToString();}catch(e){display='unreadable';}return {index:i,asset:name(s),display};});
    held.start=ps.PlayerSponsor||null;
    first.start=name(held.start);
    first['start-index']=held.start?all.indexOf(held.start):null;
   }catch(e){first.sponsors='unreadable: '+String(e).slice(0,120);}
   try{
    const gm=LibScript.GetGameMode();
    first['game-mode']=text(gm);
    try{first['uses-sponsors']=gm.bUseSponsors===undefined?null:gm.bUseSponsors;}catch(e){first['uses-sponsors']='unreadable';}
    const random=gm.RandomSelectionAbilitySponsors;
    first.random=random===undefined||random===null?'not on this game mode':Array.from(random).map(name);
   }catch(e){first.random='unreadable: '+String(e).slice(0,120);}
   k.first=first;
   k.fail=function(label,e){if(k.errors.length<20)k.errors.push(label+': '+String(e).slice(0,140));};
   k.report=function(){
    const r={requested:name(k.held.requested),'requested-index':k.requestedIndex===undefined?null:k.requestedIndex,
     'since-ms':k.requestedAt?Date.now()-k.requestedAt:null,call:k.call||null,
     'player-sponsor':null,'is-player-sponsor':null,pending:null,'pending-cleared':null,
     initialized:null,'initialized-is-it':null,'stand-in':null,'stand-in-errors':[],granted:null,bodies:[],
     'classes-match':null,complete:false,missing:[],errors:k.errors.slice(),first:k.first,calls:k.calls};
    const want=k.held.requested;
    const q=(key,f)=>{try{const v=f();r[key]=v===undefined?null:v;}catch(e){r[key]='unreadable: '+String(e).slice(0,90);}};
    q('player-sponsor',()=>name(ps.PlayerSponsor));
    q('is-player-sponsor',()=>same(ps.PlayerSponsor,want));
    q('pending',()=>name(ps.PendingSponsor));
    q('pending-cleared',()=>!ps.PendingSponsor);
    const s=global.localSponsors;
    q('stand-in',()=>!s?'not installed':s.controller!==pc?'installed for another controller':'installed');
    q('initialized',()=>s?name(s.initialized):null);
    q('initialized-is-it',()=>!!s&&same(s.initialized,want));
    q('stand-in-errors',()=>s?s.errors.slice(k.standInErrors||0).map(e=>String(e).slice(0,140)):[]);
    q('granted',()=>want?Array.from(want.GrantedItemClassesLoaded).map(className):null);
    try{
     const avatars=Array.from(ps.getValidAvatarStates());
     avatars.forEach((a,i)=>{
      const body={avatar:text(a),items:[]};
      for(const [slot,get] of [['primary',x=>x.getPrimaryEquipment()],['secondary',x=>x.getSecondaryEquipment()],['tertiary',x=>x.getTertiaryEquipment()]]){
       const it={slot,item:null,'item-class':null,count:null};
       try{const item=get(a);it.item=text(item);it['item-class']=objectClass(item);it.count=item?item.GetItemCount():null;}catch(e){it.item='unreadable: '+String(e).slice(0,80);}
       body.items.push(it);
      }
      r.bodies.push(body);
     });
    }catch(e){r.bodies='unreadable: '+String(e).slice(0,90);}
    if(!want)r.missing.push('nothing requested');
    else{
     if(r['is-player-sponsor']!==true)r.missing.push('the player state does not name it yet');
     if(r['pending-cleared']!==true)r.missing.push('a sponsor is still loading');
     if(r['initialized-is-it']!==true)r.missing.push('the stand-in has not initialized it');
     if(!Array.isArray(r.bodies)||r.bodies.length!==2)r.missing.push('not two bodies: '+(Array.isArray(r.bodies)?r.bodies.length:'unreadable'));
     else r.bodies.forEach((b,i)=>b.items.forEach(it=>{if(!it['item-class']||/^unreadable/.test(String(it.item)))r.missing.push('body '+i+' '+it.slot+' item missing');}));
     if(Array.isArray(r.granted)&&Array.isArray(r.bodies)){
      const classes=[];for(const b of r.bodies)for(const it of b.items)if(it['item-class'])classes.push(it['item-class']);
      r['classes-match']=classes.length===6&&classes.every(c=>r.granted.includes(c));
     }
     r.complete=r.missing.length===0;
    }
    return r;
   };
   global.kitSelect=k;
  }
  k.calls++;
  if(cfg.list)return JSON.stringify(k.report());
  // Which sponsor.
  const all=sponsors();
  let pick=null,how='';
  if(cfg.restore){pick=k.held.start;how='restore';if(!pick)throw Error('No starting sponsor was recorded');}
  else if(typeof cfg.index==='number'){pick=all[cfg.index]||null;how='index '+cfg.index;}
  else if(Array.isArray(cfg.match)){
   const want=String.fromCharCode.apply(null,cfg.match).toLowerCase();how='match '+want;
   pick=all.find(s=>String(name(s)).toLowerCase().includes(want))||null;
  }else throw Error('No choice given (index, match, restore or list)');
  if(!pick)throw Error('No sponsor for '+how);
  // The list's own object for it (the starting sponsor was kept from an earlier call), so that the stand-in's
  // own check (AbilitySponsors.includes) passes.
  const listed=all.includes(pick)?pick:all.find(x=>same(x,pick));
  if(!listed)throw Error('The chosen sponsor is not in the game state list');
  pick=listed;
  // The sponsor screen's request reaches the stand-in only; without it the engine absorbs the call.
  const s=global.localSponsors;
  if(!s||s.controller!==pc||pc.ServerSetPlayerManufacture===s.original)throw Error('The range sponsor stand-in (mod/restore-local-sponsors.js) is not installed for this controller');
  k.held.requested=pick;k.requestedIndex=all.indexOf(pick);k.requestedAt=Date.now();k.standInErrors=s.errors.length;
  if(same(ps.PlayerSponsor,pick)&&!ps.PendingSponsor&&same(s.initialized,pick)){
   // The screen closes without a call when the equipped sponsor is clicked (178157-178160).
   k.call='already the sponsor; no call made';
  }else{
   // Also when the sponsor is already the player's but the stand-in has not built its inventory (its first
   // attempt at install time is skipped while a body lacks fixed-tick authority): the game's SetSponsor does
   // nothing for the same sponsor (80931-80932) and the stand-in then builds both bodies' items. Without the
   // call that selection could never complete, and the walk starts with the sponsor the session usually has.
   try{pc.ServerSetPlayerManufacture(pick);k.call='made ('+how+')';}
   catch(e){k.call='threw: '+String(e).slice(0,120);k.fail('request',e);}
  }
  return JSON.stringify(k.report());
 }catch(e){
  return JSON.stringify({requested:null,complete:false,error:String(e).slice(0,200)});
 }
})();
