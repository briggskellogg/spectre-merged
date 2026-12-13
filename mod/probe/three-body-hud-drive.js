// PROBE, for one unattended test session only (three bodies, stage 16: two spectres on the HUD; tag hud1, terms
// tools/pending/three-body/hud/terms.md). Not part of any build and not a step of the range setup. It drives and reads
// the step mod/candidate/three-body-hud-spectres.js (global.threeBodyHudSpectres), which the session installs before it.
// It presses ORIGINAL ACTIONS BY NAME through the engine's test input, as mod/probe/three-body-two-pucks-drive.js 71 and
// 148-157 and mod/probe/three-body-key-walk.js do (UMTInputBlueprintFunctionLibrary[...](controller, action, 0 press /
// 1 release)); it names no key and binds none. It presses only: UseDualitySwap (the swap key), DualityEquipment (the
// puck key) and AbilityCancel (the cancel). It never presses Fire: no puck is thrown. A press is refused while one of
// twelve keys is down (the check of mod/probe/three-body-two-pucks-drive.js 108-109).
//
// Words (global.scriptStageWord; cleared here):
//   fields       what the driver can reach: the test input, the keys down, the step's record, the body in control, the
//                body the swap key goes to, the puck in hand.
//   read-<label> both entries, read from the widgets: the step's report (which body each shows, the game's page, the
//                opacities, the colours, the slot numbers) and the geometry on screen of the wrapper, the step's entry
//                and the game's two body widgets (GetCachedGeometry, LocalToAbsolute, GetLocalSize, LocalToViewport:
//                MEASURED in store4 through mod/probe/store-menu-2.js); the body in control, the one selected, the puck
//                in hand. Kept under its label; the reader judges it.
//   swap         the swap key tapped (70 ms); a look every frame until the body in control has changed and no swap
//                machine runs, then 800 ms more (cap 6000 ms). Events with times and frames.
//   select       the puck key (150 ms); once the puck is in hand and its throw machine aims, 600 ms; the puck key again
//                (80 ms): with the key step of the three-body start (mod/candidate/three-body-puck-key-2.js) this
//                selects the other waiting body; 700 ms; the selection before and after. The puck stays in hand.
//   put-away     the cancel (70 ms) when the puck is in hand; until it is away (cap 2000 ms).
//   tree         after the step's removal: the parent's children in order (class, name), the wrapper's slot numbers,
//                the opacity of the game's two body widgets, every instance of their class (in a parent or not) and
//                whether each is the game's, plus the step's report.
//   state        the running sequence and every sequence so far (events, findings).
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const VERSION=1,MAX_REPLY=6900,HARD_END=8000,PUCK_SLOT=32,AIM='Targeting';
 const PUCK='DualityEquipment',SWAP='UseDualitySwap',CANCEL='AbilityCancel';
 const NAMES=['alpha','beta','omega'];
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const usable=v=>v!==null&&v!==undefined;
 const r1=v=>typeof v==='number'&&isFinite(v)?Math.round(v*10)/10:null;
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const finish=o=>{let s;try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({probe:'three-body-hud-drive',error:bad(e)});}
  if(s.length>MAX_REPLY&&o.reads){o.reads='cut';s=ascii(JSON.stringify(o));}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:'three-body-hud-drive',word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const G=global.threeBodyHudDrive||(global.threeBodyHudDrive={reads:{},seqs:[],current:null,timer:null,held:new Map(),errors:[]});
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
 const step=()=>{const s=global.threeBodyHudSpectres;return s&&typeof s.report==='function'?s:null;};
 const states=()=>read(()=>Array.from(ps.AvatarStates),[]);
 // bodies by their place in ps.AvatarStates as read now (the step names them by the order at its install; the key step
 // restores the list's order within its own call, mod/candidate/three-body-puck-key-2.js 160-205)
 const named=p=>{if(!p)return null;const k=states().indexOf(read(()=>p.AvatarState));return k>=0?k:null;};
 const control=()=>named(read(()=>pc.K2_GetPawn()));
 const next=()=>named(read(()=>ps.GetNextUncontrolledAvatar()));
 const hand=p=>read(()=>p.GetPrimaryEquippedItem());
 const puckInHand=()=>{const h=hand(read(()=>pc.K2_GetPawn()));return !!h&&read(()=>h.GetSlot())===PUCK_SLOT;};
 const throwState=()=>{
  const p=read(()=>pc.K2_GetPawn());
  const items=read(()=>Array.from(p.AvatarState.GetAllInventoryItems().OutItems),[]);
  const it=items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT);
  const m=it?read(()=>it.GetPrimaryAbilityInstance().ThrowSM):null;
  return m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null;
 };
 const swapRunning=()=>{
  const p=read(()=>pc.K2_GetPawn());
  const items=read(()=>Array.from(p.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items),[]);
  for(const spec of items)for(const inst of read(()=>Array.from(spec.ReplicatedInstances),[]))if(String(inst).startsWith('[GA_Swap_C_')){const m=read(()=>inst.SwapSM);return !!m&&read(()=>m.IsActive())===true;}
  return false;
 };
 const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&isFinite(f)?f:null;};
 const keysDown=()=>['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton']
  .filter(n=>read(()=>{const k=new FKey();k.KeyName=n;return pc.IsInputKeyDown(k);},false)===true);
 const geo=w=>{
  if(!usable(w))return null;
  const g=read(()=>w.GetCachedGeometry());
  if(!usable(g))return null;
  const a=read(()=>USlateBlueprintLibrary.LocalToAbsolute(g,FVector2D.zeroVector)),l=read(()=>USlateBlueprintLibrary.GetLocalSize(g));
  const v=read(()=>USlateBlueprintLibrary.LocalToViewport(GWorld,g,FVector2D.zeroVector).PixelPosition);
  return {abs:a?[r1(a.X),r1(a.Y)]:null,size:l?[r1(l.X),r1(l.Y)]:null,px:v?[r1(v.X),r1(v.Y)]:null,vis:read(()=>w.GetVisibility())};
 };
 const pathOf=o=>String(read(()=>LibSystem.GetPathName(o.GetClass()),'')).split('.').pop().slice(0,60);
 const nameOf=o=>usable(o)?String(read(()=>LibJavascript.GetName(o),'?')).slice(0,60):null;

 // ---- inputs
 function tap(c,action,ms,name){
  if(typeof input!=='function')throw Error('engine test input unavailable');
  const down=keysDown();
  if(down.length){c.events.push([Date.now()-c.began,'refused-'+name,down.join(' ')]);return false;}
  input(pc,action,0);
  G.held.set(action,Date.now()+ms);
  c.events.push([Date.now()-c.began,'tap-'+name,frameNow()]);
  return true;
 }
 function releaseDue(all){for(const [a,until] of Array.from(G.held.entries()))if(all||Date.now()>=until){try{input(pc,a,1);}catch(e){}G.held.delete(a);}}
 // ---- a sequence: steps {name, do, until, cap}; one look per frame on a 1 ms timer
 function begin(name,steps){
  if(G.current)return {refused:'a sequence runs: '+G.current.name};
  const c={name:name,began:Date.now(),at:0,stepAt:Date.now(),steps:steps,events:[],findings:{},done:false,why:null,frame:null};
  G.current=c;G.seqs.push(c);if(G.seqs.length>8)G.seqs.shift();
  if(G.timer===null)G.timer=setInterval(()=>{try{tick();}catch(e){G.errors.push(bad(e));}},1);
  return {began:true,sequence:name};
 }
 function end(c,why){
  c.done=true;c.why=why;c.ms=Date.now()-c.began;releaseDue(true);G.current=null;
  if(G.timer!==null){try{clearInterval(G.timer);}catch(e){}G.timer=null;}
 }
 function tick(){
  releaseDue(false);
  const c=G.current;if(!c)return;
  const f=frameNow();if(f!==null&&f===c.frame)return;c.frame=f;
  if(Date.now()-c.began>HARD_END){end(c,'hard end');return;}
  const s=c.steps[c.at];
  if(!s){end(c,'done');return;}
  if(!s.started){s.started=Date.now();if(s.do){const ok=s.do(c);if(ok===false){end(c,'refused at '+s.name);return;}}}
  const t=Date.now()-s.started;
  if(s.until&&!s.until(c,t)){if(t>=(s.cap||2000)){c.events.push([Date.now()-c.began,'cap-'+s.name,f]);if(s.fatal){end(c,'cap at '+s.name);return;}}else return;}
  if(!s.until&&t<(s.wait||0))return;
  c.events.push([Date.now()-c.began,'end-'+s.name,f]);
  c.at++;
 }
 const F=(c,k,v)=>{c.findings[k]=v;};

 // ---- read: both entries from the widgets
 function readBoth(){
  const s=step(),rep=s?read(()=>s.report(),null):null,A=s?s.A:null;
  const o={'in-control':NAMES[control()]||null,selected:NAMES[next()]||null,'puck-in-hand':puckInHand(),'swap-running':swapRunning()};
  o.step=rep?{attached:rep.attached,'attach-why':rep['attach-why'],page:rep.page,entry:rep.entry,game:rep.game,parent:rep.parent,carrier:rep.carrier,mark:rep.mark,
   counts:rep.counts?{looks:rep.counts.looks,retargets:rep.counts.retargets,'side-changes':rep.counts['side-changes'],'opacity-writes':rep.counts['opacity-writes'],'colour-writes':rep.counts['colour-writes'],'page-not-waiting':rep.counts['page-not-waiting']}:null,errors:rep.errors}:null;
  if(A){
   const sw=read(()=>A.sw.GetActiveWidget());
   o.geometry={wrapper:geo(A.wrapper),entry:geo(A.e),'game-0':geo(A.g[0].w),'game-1':geo(A.g[1].w),'page-widget':sw===A.g[0].w?0:(sw===A.g[1].w?1:null)};
  }
  return o;
 }
 const reply={probe:'three-body-hud-drive',version:VERSION,word:word};
 if(!usable(pc)||!usable(ps))return finish(Object.assign(reply,{refused:'no range controller'}));
 if(word==='fields'){
  Object.assign(reply,{input:typeof input,'keys-down':keysDown(),'step-installed':!!step(),'step-active':!!(step()&&step().active),
   'in-control':NAMES[control()]||null,selected:NAMES[next()]||null,'puck-in-hand':puckInHand(),'throw-state':throwState(),'swap-running':swapRunning(),bodies:states().length});
  return finish(reply);
 }
 if(word.indexOf('read-')===0){
  const label=word.slice(5);
  const o=readBoth();
  G.reads[label]=Object.assign({at:Date.now()},o);
  Object.assign(reply,{label:label},o);
  return finish(reply);
 }
 if(word==='swap'){
  let from=null;
  Object.assign(reply,begin('swap',[
   {name:'press',do:c=>{from=control();F(c,'from',NAMES[from]||null);F(c,'selected-before',NAMES[next()]||null);return tap(c,SWAP,70,'swap');}},
   {name:'switched',until:()=>control()!==from&&control()!==null&&!swapRunning(),cap:6000,fatal:true},
   {name:'settle',wait:800},
   {name:'record',do:c=>{F(c,'to',NAMES[control()]||null);F(c,'selected-after',NAMES[next()]||null);}}
  ]));
  return finish(reply);
 }
 if(word==='select'){
  Object.assign(reply,begin('select',[
   {name:'puck',do:c=>{F(c,'selected-before',NAMES[next()]||null);F(c,'in-control',NAMES[control()]||null);return tap(c,PUCK,150,'puck-1');}},
   {name:'aiming',until:()=>puckInHand()&&throwState()===AIM,cap:3000,fatal:true},
   {name:'wait-1',wait:600},
   {name:'mid',do:c=>{F(c,'selected-with-puck',NAMES[next()]||null);}},
   {name:'puck-2',do:c=>tap(c,PUCK,80,'puck-2')},
   {name:'wait-2',wait:700},
   {name:'record',do:c=>{F(c,'selected-after',NAMES[next()]||null);F(c,'puck-in-hand',puckInHand());F(c,'throw-state',throwState());}}
  ]));
  return finish(reply);
 }
 if(word==='put-away'){
  if(!puckInHand()){reply.note='no puck in hand: nothing pressed';return finish(reply);}
  Object.assign(reply,begin('put-away',[
   {name:'cancel',do:c=>tap(c,CANCEL,70,'cancel')},
   {name:'away',until:()=>!puckInHand(),cap:2000},
   {name:'record',do:c=>{F(c,'puck-in-hand',puckInHand());}}
  ]));
  return finish(reply);
 }
 if(word==='tree'){
  const s=step(),rep=s?read(()=>s.report(),null):null;
  // the wrapper: the step's last one is gone after removal, so search again by the class search of the step
  const k=read(()=>JS_PlayerStatusSpectreStatusWrapper.GetDefaultObject().GetClass());
  let all=usable(k)?read(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],k,false).FoundWidgets),[]):[];
  if(!usable(k)){const u=read(()=>UUserWidget.GetDefaultObject().GetClass());all=read(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],u,false).FoundWidgets),[]).filter(w=>usable(read(()=>w.AvatarSwitcher))&&usable(read(()=>w.SpectreStatusWidget0)));}
  const mine=all.filter(w=>read(()=>w.GetOwningPlayer())===pc&&usable(read(()=>w.GetParent())));
  reply.wrappers={found:all.length,owned:mine.length};
  const wr=mine.length===1?mine[0]:null;
  if(wr){
   const parent=read(()=>wr.GetParent());
   const n=read(()=>parent.GetChildrenCount(),0);
   reply.parent={class:pathOf(parent),children:Array.from({length:Math.min(n,16)},(_,i)=>{const x=read(()=>parent.GetChildAt(i));return {i:i,class:pathOf(x),name:nameOf(x),wrapper:x===wr};})};
   const w0=read(()=>wr.SpectreStatusWidget0),w1=read(()=>wr.SpectreStatusWidget1);
   reply.game={opacity:[w0,w1].map(w=>r1(read(()=>w.GetRenderOpacity()))),shadow:[w0,w1].map(w=>read(()=>{const c=w.Portrait.ShadowColor;return [r1(c.R),r1(c.G),r1(c.B),r1(c.A)];})),
    image:[w0,w1].map(w=>read(()=>{const c=w.Portrait.PortraitImage.ColorAndOpacity;return [r1(c.R),r1(c.G),r1(c.B),r1(c.A)];}))};
   const bk=read(()=>w0.GetClass());
   const inst=usable(bk)?read(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],bk,false).FoundWidgets),[]):[];
   reply.instances=inst.slice(0,10).map(x=>({game:x===w0||x===w1,'in-a-parent':usable(read(()=>x.GetParent())),'parent-is-wrappers-parent':read(()=>x.GetParent())===parent,
    body:NAMES[states().indexOf(read(()=>x.WidgetAvatarState))]||null,'portrait-attached':read(()=>x.Portrait.bPlayerStateEventAttached)}));
   reply['instances-total']=inst.length;
   reply.geometry={wrapper:geo(wr)};
  }
  reply.step=rep?{active:rep.active,attached:rep.attached,removed:rep.removed,'left-behind':rep['left-behind'],detaches:rep.detaches}:null;
  return finish(reply);
 }
 if(word==='state'){
  const c=G.current;
  Object.assign(reply,{running:c?c.name:null,errors:G.errors.slice(-4),held:Array.from(G.held.keys()),
   sequences:G.seqs.map(x=>({name:x.name,done:x.done,why:x.why,ms:x.ms||null,findings:x.findings,events:x.events.slice(0,24)})),reads:Object.keys(G.reads)});
  return finish(reply);
 }
 return finish(Object.assign(reply,{refused:'unknown word'}));
})();
