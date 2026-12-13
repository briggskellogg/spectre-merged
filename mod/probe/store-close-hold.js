// PROBE AND NAMED TEST AID, for an unattended test session only (three bodies, the store in a start of its own: session
// storestart1). Not part of any build and not a step of the range setup. Terms:
// tools/pending/three-body/store/terms5.md. Reader: tools/read-storestart1.py. Offline test:
// tools/test-three-body-store-start.cjs. Line numbers are lines of
// runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js.
//
// Why it exists. The buy menu's close runs its OnExit (117136-117147), which calls the save game's SaveIfDirty:
//   const playerController = JS_SpectrePlayerController_1.JS_SpectrePlayerController.Cast(this.GetOwningPlayer()); (117143)
//   playerController.GetSaveGame().SaveIfDirty();                                                                   (117145)
// (the module name JS_SpectrePlayerController_1 is the bundle's; a script stage reaches the class as a global name, as
// mod/restore-local-offline-ui.js reaches JS_InGamePauseMenu; when it is not there the probe takes the class the game
// uses at 152312, ASpectrePlayerControllerBase, and says which in its reply's 'route')
// SaveIfDirty can write the player's saved settings, and no test may. So for the moment of a close the session holds
// that one call off on the save object of the test client: an own property SaveIfDirty on that object, a function of
// this probe that counts the call and calls nothing (the game's own SaveIfDirty is not called while the hold stands).
// The game's OnExit reaches it only if the save object the game's route gives is the same script object every time;
// that premise, and an own property on a save object (not a widget) seen through the game's route and deleted again,
// are tried first on a call that changes nothing: the getter GetBuyMenuStatsView (the game's form,
// playerController.GetSaveGame().GetBuyMenuStatsView(), 116912), whose own property calls the class's own getter.
// The other calls on the close path write nothing to the save game: the menu's Destruct (117092-117112), the cells'
// Destruct (117991), the panels' Destruct (121378-121380); the only other SaveIfDirty calls of the bundle are other
// screens (96350, whose function returns early in practice at 96342-96343; 152315; 158472; 158665).
//
// Words (global.scriptStageWord; taken and cleared, whatever it is):
//   hold-try-set   the try, part 1: the save object read by three routes (the menu's own route of OnExit, with
//                  JS_SpectrePlayerController.Cast as at 117143, else ASpectrePlayerControllerBase.Cast as at 152312;
//                  LocalRangeController.GetSaveGame(); LibScript.GetLocalPlayerController().GetSaveGame() as at 96347),
//                  compared; an own GetBuyMenuStatsView set on it (it counts and calls the class's own getter); read back
//                  through the routes. It stands until hold-try-read (the next stage: a property kept across stages).
//   hold-try-read  the try, part 2: the save object by the menu's route again (the same object as at part 1?); the
//                  getter called in the game's form (the own one must be reached once and give the class's value);
//                  the own property deleted; read back (no own property, the class's getter again, a call through the
//                  route no longer counted).
//   hold-on        the hold: an own SaveIfDirty on the save object (counts, calls nothing), read back through the
//                  menu's route and the controller's route. Refused unless the try of this world passed and the save
//                  object is the one the try held. Put back at once if it is not seen through both routes.
//   close          the buy menu closed by the game's own routine: hud.TogglePurchaseMenu() (the buy key's action,
//                  95235-95237; with the buy menu in the layer it runs MainLayer.ClearScreens(), 100973-100974). Refused
//                  unless the hold stands in this world and is seen through the menu's route right now, the buy menu is
//                  the top screen, no screen is loading, and every earlier close under this hold has reached it.
//   hold-state     reads only: the hold, its calls, the closes, the top screen.
//   hold-off       the hold put back: the own SaveIfDirty deleted; read back through both routes (the class's own
//                  routine again). Refused while the buy menu is still in the menu layer, and while a close under this
//                  hold has not yet reached the held call (its OnExit may still be to come): the hold then stays on and
//                  the game's SaveIfDirty is still not called; the session sends hold-off again later.
// What it leaves: its own note global.storeCloseHold (the records; no listener, no timer). The buy menu closed by
// 'close' (the session opens it again by mod/probe/store-menu-2.js open-buy). It never calls the game's SaveIfDirty and
// never sets anything on a widget. Labels in replies are lower-case and hyphenated: the engine rewrites reflected names
// in script text; members are reached through code.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const PROBE='store-close-hold',VERSION=1,MAX_REPLY=6000;
 const WORDS=['hold-try-set','hold-try-read','hold-on','close','hold-state','hold-off'];
 const raw=String(global.scriptStageWord||'hold-state');
 global.scriptStageWord='';
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d)=>{try{const v=f();return v===undefined?(d===undefined?null:d):v;}catch(e){return d===undefined?null:d;}};
 const usable=v=>v!==null&&v!==undefined;
 const hasOwn=(o,k)=>read(()=>Object.prototype.hasOwnProperty.call(o,k),false)===true;
 const finish=o=>{let s;try{s=JSON.stringify(o);}catch(e){return JSON.stringify({probe:PROBE,version:VERSION,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:PROBE,version:VERSION,word:o.word,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const word=WORDS.indexOf(raw)>=0?raw:null;
 const reply={probe:PROBE,version:VERSION,word:word===null?raw.slice(0,40):word};
 if(word===null){reply.refused='unknown word';return finish(reply);}
 const world=GWorld;
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 const valid=o=>usable(o)&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const scope=read(()=>!global.Merged&&LibJavascript.GetNetMode(world)===0&&valid(pc)&&String(pc).includes('ShootingRangeController')&&
  LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&LibGameplay.GetPlayerController(world,0)===pc&&valid(ps),false)===true;
 const H=read(()=>LibScript.GetHUD());
 const layer=read(()=>H.getInGameMenuContainer().MainLayer);
 const menu=read(()=>H.BuyMenu);
 const topOf=()=>read(()=>layer.GetTopScreen());
 const R=global.storeCloseHold||(global.storeCloseHold={tryRec:null,hold:null,closes:[],log:[]});
 const note=t=>{R.log.push(t);if(R.log.length>12)R.log.shift();};
 // The save object by the routes the game itself uses.
 const routeName=typeof JS_SpectrePlayerController!=='undefined'?'JS_SpectrePlayerController.Cast':(typeof ASpectrePlayerControllerBase!=='undefined'?'ASpectrePlayerControllerBase.Cast':'GetOwningPlayer');
 function viaMenu(){
  const owner=menu.GetOwningPlayer();
  const c=routeName==='JS_SpectrePlayerController.Cast'?JS_SpectrePlayerController.Cast(owner):(routeName==='ASpectrePlayerControllerBase.Cast'?ASpectrePlayerControllerBase.Cast(owner):owner);
  return c.GetSaveGame();
 }
 const viaPc=()=>pc.GetSaveGame();
 const viaLocal=()=>LibScript.GetLocalPlayerController().GetSaveGame();
 const thisWorld=r=>!!r&&r.world===world;
 function holdView(){
  const h=R.hold;
  if(!h)return null;
  return {on:h.on,'this-world':thisWorld(h),calls:h.calls.length,
   'own-now':h.on&&thisWorld(h)?hasOwn(h.save,'SaveIfDirty'):null,
   'seen-via-menu':h.on&&thisWorld(h)?read(()=>viaMenu().SaveIfDirty===h.held,false):null};
 }
 const menuTop=()=>usable(menu)&&topOf()===menu;
 function common(){
  reply['route']=routeName;
  reply['menu-top']=menuTop();
  reply['screen-in-layer']=usable(topOf());
  reply.hold=holdView();
  reply.closes=R.closes.map(c=>[c.calls0,c.calls1,c['top-after-is-menu']]);
 }
 const refuse=why=>{reply.refused=why;common();return finish(reply);};
 if(!scope)return refuse('standalone practice range required');
 if(!usable(H)||!usable(layer)||!usable(menu))return refuse('no buy menu on the HUD');

 if(word==='hold-state'){common();reply.log=R.log.slice(-6);return finish(reply);}

 if(word==='hold-try-set'){
  if(R.hold&&R.hold.on&&thisWorld(R.hold))return refuse('the hold stands: the try runs before it');
  if(R.tryRec&&R.tryRec.pending&&thisWorld(R.tryRec))return refuse('a try stands: send hold-try-read');
  const out={};
  const a=read(()=>viaMenu()),b=read(()=>viaPc()),c=read(()=>viaLocal());
  out.routes=[usable(a),usable(b),usable(c)];
  out.same=[a===b,a===c];
  if(!usable(a))return refuse('the save object could not be read by the menu\'s route');
  const fn0=read(()=>a.GetBuyMenuStatsView);
  if(typeof fn0!=='function')return refuse('the save object has no GetBuyMenuStatsView');
  if(hasOwn(a,'GetBuyMenuStatsView'))return refuse('the save object already has an own GetBuyMenuStatsView');
  const rec={pending:true,world:world,save:a,fn0:fn0,held:null,calls:0,ok:null};
  rec.held=function(){rec.calls++;return fn0.apply(this,arguments);};
  try{a.GetBuyMenuStatsView=rec.held;out.set=true;}catch(e){out.set=bad(e);}
  out['own-set']=hasOwn(a,'GetBuyMenuStatsView');
  out['seen-through']=[read(()=>viaMenu().GetBuyMenuStatsView===rec.held,false),read(()=>viaPc().GetBuyMenuStatsView===rec.held,false)];
  R.tryRec=rec;
  note('try set');
  reply.tried=out;reply['stands-until']='hold-try-read';
  common();return finish(reply);
 }

 if(word==='hold-try-read'){
  const rec=R.tryRec;
  if(!rec||!rec.pending||!thisWorld(rec))return refuse('no try set in this world');
  const out={},left=[];
  const s2=read(()=>viaMenu());
  out['same-object-later']=s2===rec.save;
  out['own-still']=hasOwn(rec.save,'GetBuyMenuStatsView');
  const c0=rec.calls;
  let v1=null,v0=null;
  // the game's form: playerController.GetSaveGame().GetBuyMenuStatsView() (116912)
  try{v1=viaMenu().GetBuyMenuStatsView();out.call=true;}catch(e){out.call=bad(e);}
  out['held-reached']=rec.calls-c0;
  try{v0=rec.fn0.call(rec.save);out['class-call']=true;}catch(e){out['class-call']=bad(e);}
  out.value=[v1,v0];
  try{delete rec.save.GetBuyMenuStatsView;out.deleted=true;}catch(e){out.deleted=bad(e);}
  out['own-after']=hasOwn(rec.save,'GetBuyMenuStatsView');
  out['class-back']=[read(()=>rec.save.GetBuyMenuStatsView===rec.fn0,false),read(()=>viaMenu().GetBuyMenuStatsView===rec.fn0,false)];
  const c1=rec.calls;
  try{viaMenu().GetBuyMenuStatsView();out['call-after']=true;}catch(e){out['call-after']=bad(e);}
  out['counted-after-delete']=rec.calls-c1;
  if(out['own-after'])left.push('GetBuyMenuStatsView own property on the save object');
  rec.pending=false;
  rec.ok=out['same-object-later']===true&&out['own-still']===true&&out.call===true&&out['held-reached']===1&&out['class-call']===true&&v1===v0&&
   out.deleted===true&&out['own-after']===false&&out['class-back'][0]===true&&out['class-back'][1]===true&&out['call-after']===true&&out['counted-after-delete']===0;
  out.ok=rec.ok;
  note('try read: '+rec.ok);
  reply.tried=out;reply['left-behind']=left;
  common();return finish(reply);
 }

 if(word==='hold-on'){
  if(R.hold&&R.hold.on&&thisWorld(R.hold))return refuse('the hold stands already');
  if(!R.tryRec||!thisWorld(R.tryRec)||R.tryRec.ok!==true)return refuse('no passed try of the hold in this world');
  const save=read(()=>viaMenu());
  if(!usable(save)||save!==R.tryRec.save)return refuse('the save object is not the one the try held');
  const fn0=read(()=>save.SaveIfDirty);
  if(typeof fn0!=='function')return refuse('the save object has no SaveIfDirty');
  if(hasOwn(save,'SaveIfDirty'))return refuse('the save object already has an own SaveIfDirty');
  const h={on:false,world:world,save:save,fn0:fn0,held:null,calls:[],closes0:R.closes.length};
  // the held call: counted, nothing called (the game's SaveIfDirty is NOT called while the hold stands)
  h.held=function(){h.calls.push(Date.now());return undefined;};
  const out={};
  try{save.SaveIfDirty=h.held;out.set=true;}catch(e){out.set=bad(e);}
  out['own-set']=hasOwn(save,'SaveIfDirty');
  out['seen-through']=[read(()=>viaMenu().SaveIfDirty===h.held,false),read(()=>viaPc().SaveIfDirty===h.held,false)];
  if(out.set!==true||out['own-set']!==true||out['seen-through'][0]!==true||out['seen-through'][1]!==true){
   try{if(hasOwn(save,'SaveIfDirty'))delete save.SaveIfDirty;}catch(e){out['put-back']=bad(e);}
   out['own-after-put-back']=hasOwn(save,'SaveIfDirty');
   reply.tried=out;reply['left-behind']=out['own-after-put-back']?['SaveIfDirty own property on the save object']:[];
   return refuse('the hold is not seen through the game\'s route: put back at once');
  }
  h.on=true;R.hold=h;note('hold on');
  reply.on=true;reply.tried=out;
  common();return finish(reply);
 }

 if(word==='close'){
  const h=R.hold;
  if(!h||!h.on||!thisWorld(h))return refuse('no hold stands in this world');
  if(h.calls.length<R.closes.slice(h.closes0).length)return refuse('an earlier close under this hold has not reached it yet');
  if(read(()=>viaMenu().SaveIfDirty===h.held,false)!==true)return refuse('the hold is not seen through the menu\'s route now');
  if(!menuTop())return refuse('the buy menu is not the top screen');
  if(read(()=>layer.IsScreenLoading())===true)return refuse('a screen is loading in the menu layer');
  const c={world:world,calls0:h.calls.length,calls1:null,'top-after-is-menu':null,at:Date.now()};
  try{H.TogglePurchaseMenu();reply.called='hud.TogglePurchaseMenu()';}catch(e){reply.called=bad(e);}
  c.calls1=h.calls.length;
  c['top-after-is-menu']=menuTop();
  R.closes.push(c);note('close: '+c.calls0+' to '+c.calls1);
  reply['held-calls']=[c.calls0,c.calls1];
  reply['top-after']=usable(topOf())?(menuTop()?'the buy menu':'another screen'):null;
  common();return finish(reply);
 }

 // hold-off
 const h=R.hold;
 if(!h||!h.on||!thisWorld(h))return refuse('no hold stands in this world');
 if(usable(topOf())&&topOf()===menu)return refuse('the buy menu is still in the menu layer: the hold stays on');
 const closes=R.closes.slice(h.closes0).filter(c=>c.world===world);
 // every close under this hold must have reached the held call before it is put back: else the menu's OnExit may still
 // be to come, and it would reach the game's own SaveIfDirty
 if(h.calls.length<closes.length){reply['held-calls']=h.calls.length;reply['closes-under-hold']=closes.length;return refuse('a close under this hold has not reached it yet: the hold stays on');}
 const out={},left=[];
 try{delete h.save.SaveIfDirty;out.deleted=true;}catch(e){out.deleted=bad(e);}
 out['own-after']=hasOwn(h.save,'SaveIfDirty');
 out['class-back']=[read(()=>h.save.SaveIfDirty===h.fn0,false),read(()=>viaMenu().SaveIfDirty===h.fn0,false),read(()=>viaPc().SaveIfDirty===h.fn0,false)];
 if(out['own-after'])left.push('SaveIfDirty own property on the save object');
 out['closes-under-hold']=closes.length;
 out['held-calls']=h.calls.length;
 if(!out['own-after'])h.on=false;
 out.off=!h.on;
 note('hold off: '+h.calls.length+' calls, '+closes.length+' closes');
 reply.tried=out;reply['left-behind']=left;
 common();return finish(reply);
})();
