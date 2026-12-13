// CANDIDATE setup step, three bodies, stage 16: the two waiting spectres on the HUD. Not in any start; session hud1 sends
// it as script stages (tools/pending/three-body/hud/terms.md). Offline test: tools/test-three-body-hud-spectres.cjs.
// Line numbers are lines of runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js unless a file is
// named. The owner's words (2026-12-12): "i like that you can only switch between alpha, beta, and omegaq in those orders
// but they all need to be visible in the hud as having 2 spectres not just one".
//
// The game's display (READ): JS_PlayerStatusSpectreStatusWrapper (96588-96659) holds a switcher and exactly two body
// widgets. Widget 0 gets entry [0] of the player store and widget 1 entry [1] (96594-96596); the switcher shows page 1
// when widget 0's body is the one viewed, else page 0 (96602). So with three bodies one waiting body is never shown, and
// omega never (INFERRED from those lines with the store's order alpha, beta, omega: 183328-183334).
//
// What this step does (the lead's rules H1 to H7):
//   H1  the game's wrapper, switcher and call to action are left as they are: no field, slot or binding of theirs is
//       written. The step writes only the render opacity (the mark, H5) and the portrait colour (H4, by a word) of the
//       wrapper's two body widgets; every value is read first, kept as numbers, and put back by new structs.
//   H2  ONE more entry: an instance of the class of the wrapper's own SpectreStatusWidget0 (its run-time class), made by
//       the game's form for a HUD widget made at run time, new <class>(<panel>) then SetOwningPlayer(pc) then the
//       panel's own add form (60603-60616, 75654-75665; the store step's new k(outer), mod/candidate/three-body-store-2.js
//       755), put in the wrapper's own parent beside the wrapper, and given the waiting body that the game's page does not
//       show by the game's own SetWidgetAvatarState(ps, state, index) (184644; the bottom-bar override 89776-89781). No
//       look-alike element is drawn. Its health, armour and state stay current by the class's own Autoruns (184660-184728).
//   H3  order alpha, beta, omega (identity: the place in ps.AvatarStates at install, as mod/three-body-colours.js 106 names
//       the bodies): the entry goes left of the game's entry when its body comes first, else right, read at each look
//       from the bodies really shown (the game's page read from its switcher, GetActiveWidget, 97082), never assumed.
//   H4  colour (alpha yellow, beta blue, omega red; the numbers of mod/three-body-colours.js 64) on both entries by a
//       carrier chosen by a word: 'shadow' the portrait's SetShadowColor (the game's routine 191197-191202, called by the
//       game at 88592), 'image' the portrait image's SetColorAndOpacity keeping its alpha (the game's form 189349-189353),
//       'none' (the default: nothing written). A carrier whose write the engine refuses is put back and not used.
//   H5  the mark: the body the swap key goes to now is ps.GetNextUncontrolledAvatar() (as the key step reads it,
//       mod/candidate/three-body-puck-key-2.js 169). Its entry stays at its own opacity; the other entry is dimmed by
//       SetRenderOpacity(0.2), the game's own dimming of an unavailable HUD item (92595-92601). On the game's side both
//       body widgets get the same opacity (only the page shown is drawn). A word turns the mark off.
//   H6  one look per engine frame on a 1 ms timer (setInterval and LibSystem.GetFrameCount, as mod/three-body-colours.js
//       30-38 and 470): at a body switch the entry is given its new body, the side, colours and marks set; a value is
//       written only when it differs from the step's last write. The step binds no delegate.
//   H7  the attach (the entry and every write) is all or nothing: a failure puts back what was done and is not retried
//       on the same wrapper. 'remove' takes the entry out (CleanupDisposers, RemoveChild: the store step's forms 626-627),
//       puts every saved number back by new structs, and reads what is left from the widgets (the entry's parent, the
//       parent's children in order, the wrapper's slot numbers, the opacities and colours, the portrait's binding by
//       its own bPlayerStateEventAttached, 191217-191227, and IsBoundToObject, the game's form 97212). The step writes
//       no slot of the game's: the wrapper's slot numbers are read at the attach and compared at the removal. Inert unless the
//       player has exactly three bodies in the standalone practice range. No key binding, setting or saved file is
//       touched; no menu is opened or closed.
// Placement by the parent's real class (any other class: the attach refuses and says so):
//   HorizontalBox  AddChildToHorizontalBox (118327); the entry's slot set to the wrapper's own numbers (padding, size,
//                  alignments) by new structs; only right of the wrapper, and only when the wrapper is the box's last
//                  child (an insert at an index is not used: InsertChildAt, 169655, is not known to update a live panel).
//   Overlay        AddChildToOverlay (95346); the wrapper's padding and alignments; the entry drawn beside the wrapper by
//                  SetRenderTranslation of plus or minus the wrapper's desired width (GetDesiredSize, 124425).
//   CanvasPanel    AddChildToCanvas (60605); the wrapper's anchors, alignment, auto size, size and z order (the game's
//                  setters, 60612-60613, 75664-75665); the position the wrapper's, moved by plus or minus its width (the
//                  slot's size, or its desired width when it sizes itself). Stretched anchors: refused.
// The wrapper is found by the class search the kept step mod/restore-local-offline-ui.js uses (16, 56), with this
// class's global; if the global cannot be reached, among all user widgets by its two bound body widgets. When it is not
// found (the HUD not built yet) the step looks again every 500 ms; a wrapper made anew (HUD rebuilt) is followed.
//
// Words (global.scriptStageWord; only its own words are taken and cleared, any other installs): install (or none),
// state, remove, colour-none, colour-shadow, colour-image, mark-on, mark-off (the brief's 'colour <carrier>' and 'mark
// on|off': the runner takes no space in a word). Check text: "check":"three-body-hud-spectres:1:installed".
// In a test session only, global.threeBodyHudGate (written by mod/probe/three-body-hud-facts-2.js, word gate) can close
// the install (installed false, nothing made) and limits the colour words to the carriers it lists; a start has none.
// Labels in replies are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const STEP='three-body-hud-spectres',VERSION=1,MAX_REPLY=6900,LOOK_MS=1,SEEK_MS=500,DIM=0.2;
 const CHECK=STEP+':'+VERSION+':installed';
 const NAMES=['alpha','beta','omega'];
 // The markers' hue of mod/three-body-colours.js 64 (alpha yellow, beta blue, omega red).
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const CARRIERS=['none','shadow','image'];
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const read=(f,d)=>{try{const v=f();return v===undefined?(d===undefined?null:d):v;}catch(e){return d===undefined?null:d;}};
 const usable=v=>v!==null&&v!==undefined;
 const list=v=>read(()=>Array.from(v),[]);
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const finish=o=>{
  let s;
  try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({step:STEP,version:VERSION,error:bad(e)});}
  if(s.length>MAX_REPLY&&o.state){delete o.state.errors;o.state['errors-cut']=true;s=ascii(JSON.stringify(o));}
  if(s.length>MAX_REPLY)s=JSON.stringify({step:STEP,version:VERSION,word:o.word,error:'ERROR: reply exceeded bound','reply-characters':s.length});
  return s;
 };
 const valid=o=>usable(o)&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const four=c=>{const v=read(()=>[c.R,c.G,c.B,c.A]);return v&&v.every(x=>typeof x==='number'&&isFinite(x))?v:null;};
 const colour=v=>{const c=new FLinearColor();c.R=v[0];c.G=v[1];c.B=v[2];c.A=v[3];return c;};
 const sameFour=(a,b)=>!!a&&!!b&&a.length===4&&b.length===4&&a.every((x,k)=>Math.abs(x-b[k])<=0.001);
 const near=(a,b)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=0.001;

 // ---- the word
 const raw=String(global.scriptStageWord||'');
 let word='install';
 if(/^(install|state|remove|mark-on|mark-off)$/.test(raw)||/^colour-(none|shadow|image)$/.test(raw)){word=raw;global.scriptStageWord='';}
 const reply={step:STEP,version:VERSION,word:word};
 const previous=global.threeBodyHudSpectres;
 if(previous&&typeof previous.stale==='function')read(()=>previous.stale());

 if(word==='state'){
  reply.installed=!!(previous&&previous.active);
  reply.state=previous&&typeof previous.report==='function'?read(()=>previous.report(),{error:'ERROR: report failed'}):null;
  if(!previous)reply.why='not installed';
  return finish(reply);
 }
 if(word==='remove'){
  if(!previous||!previous.active){reply.removed=false;reply.why='not installed';return finish(reply);}
  reply.removed=true;
  reply.result=read(()=>previous.remove('word'),{error:'ERROR: remove failed'});
  reply.state=read(()=>previous.report(),null);
  return finish(reply);
 }
 // The session's gate (mod/probe/three-body-hud-facts-2.js, word gate): present only in a test session; absent in a start.
 const gate=global.threeBodyHudGate&&typeof global.threeBodyHudGate==='object'?global.threeBodyHudGate:null;
 if(word.indexOf('colour-')===0||word.indexOf('mark-')===0){
  if(!previous||!previous.active){reply.refused='not installed';return finish(reply);}
  const c=word.slice(7);
  if(word.indexOf('colour-')===0&&c!=='none'&&gate&&Array.isArray(gate.carriers)&&gate.carriers.indexOf(c)<0){
   reply.refused='the carrier '+c+' was not accepted and put back alone (the session\'s gate)';reply.state=read(()=>previous.report(),null);return finish(reply);
  }
  reply.result=word.indexOf('colour-')===0?read(()=>previous.setCarrier(word.slice(7)),{error:'ERROR: carrier failed'}):read(()=>previous.setMark(word==='mark-on'),{error:'ERROR: mark failed'});
  reply.state=read(()=>previous.report(),null);
  return finish(reply);
 }

 // ---- install: where we are (as mod/three-body-colours.js 97-110)
 const world=GWorld;
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 if(previous&&previous.active){
  if(previous.world===world&&previous.controller===pc){
   reply.installed=true;reply.check=CHECK;reply['already-installed']=true;reply.state=read(()=>previous.report(),null);
   return finish(reply);
  }
  reply['removed-earlier']=read(()=>previous.remove('installed again in another range'),{error:'ERROR: remove failed'});
 }
 const inert=why=>{reply.installed=false;reply.inert=true;reply.why=why;return finish(reply);};
 const scoped=()=>read(()=>GWorld===world&&!global.Merged&&LibJavascript.GetNetMode(world)===0&&LocalRangeController===pc&&valid(pc)&&
  String(pc).includes('ShootingRangeController')&&LibGameplay.GetCurrentLevelName(world,true)==='ShootingRange_P'&&
  LibGameplay.GetPlayerController(world,0)===pc&&valid(ps)&&pc.PlayerState===ps,false)===true;
 if(!scoped())return inert('standalone practice range required');
 const states=list(read(()=>ps.AvatarStates));
 const cap=read(()=>LibGameplay.GetGameState(world).GetMaxAvatarsPerPlayer());
 reply.bodies=states.length;
 if(states.length===2)return inert('two bodies: the game\'s own display shows the one waiting body; nothing is changed');
 if(states.length!==3||cap!==3||new Set(states).size!==3)return inert('three bodies required (list '+states.length+', game '+cap+')');
 if(gate&&gate.ok!==true){
  reply.installed=false;reply.gated=true;reply.why='the session\'s gate is closed: '+String((gate.why||[]).join('; ')).slice(0,400);
  return finish(reply);
 }

 // ---- the record
 const S={version:VERSION,active:true,world:world,controller:pc,carrier:'none',mark:true,timer:null,frame:null,lastSeek:0,
  A:null,failedOn:null,'attach-why':null,attaches:0,detaches:[],removed:null,'left-behind':null,errors:[],
  counts:{looks:0,seeks:0,retargets:0,'opacity-writes':0,'colour-writes':0,'side-changes':0,'page-not-waiting':0,'order-not-kept':0,'carrier-refused':0}};
 const fail=(where,e)=>{S.errors.push(where+': '+bad(e));if(S.errors.length>8)S.errors.shift();};
 const idOf=st=>{const i=states.indexOf(st);return i<0?-1:i;};
 const idOfPawn=p=>usable(p)?idOf(read(()=>p.AvatarState)):-1;
 const control=()=>idOfPawn(read(()=>pc.K2_GetPawn()));
 const selected=()=>idOfPawn(read(()=>ps.GetNextUncontrolledAvatar()));
 const listIndex=i=>{const k=list(read(()=>ps.AvatarStates)).indexOf(states[i]);return k<0?i:k;};
 const opacityOf=w=>{const a=read(()=>w.GetRenderOpacity());return typeof a==='number'?a:read(()=>w.RenderOpacity);};
 const pathOf=o=>String(read(()=>LibSystem.GetPathName(o.GetClass()),''));
 const kindOf=p=>{const c=pathOf(p);return /UMG\.HorizontalBox$/.test(c)?'hbox':/UMG\.Overlay$/.test(c)?'overlay':/UMG\.CanvasPanel$/.test(c)?'canvas':null;};
 const kids=p=>{const n=read(()=>p.GetChildrenCount());const o=[];if(typeof n!=='number')return null;for(let i=0;i<n;i++)o.push(read(()=>p.GetChildAt(i)));return o;};
 const v2=(x,y)=>FVector2D.makeVector(x,y);
 // ---- a slot as numbers (a struct read from a slot is taken as live: mod/candidate/three-body-store-2.js 36-39)
 function slotNumbers(kind,slot){
  return read(()=>{
   if(kind==='hbox'){const s=UHorizontalBoxSlot.Cast(slot)||slot,z=s.Size,p=s.Padding;return {pad:[r3(p.Left),r3(p.Top),r3(p.Right),r3(p.Bottom)],rule:z.SizeRule,value:r3(z.Value),ha:s.HorizontalAlignment,va:s.VerticalAlignment};}
   if(kind==='overlay'){const s=UOverlaySlot.Cast(slot)||slot,p=s.Padding;return {pad:[r3(p.Left),r3(p.Top),r3(p.Right),r3(p.Bottom)],ha:s.HorizontalAlignment,va:s.VerticalAlignment};}
   const s=UCanvasPanelSlot.Cast(slot)||slot,a=s.GetAnchors(),al=s.GetAlignment(),po=s.GetPosition(),sz=s.GetSize();
   return {anchors:[r3(a.Minimum.X),r3(a.Minimum.Y),r3(a.Maximum.X),r3(a.Maximum.Y)],align:[r3(al.X),r3(al.Y)],pos:[r3(po.X),r3(po.Y)],size:[r3(sz.X),r3(sz.Y)],
    auto:s.GetAutoSize()===true,z:s.GetZOrder()};
  });
 }
 const sameSlot=(a,b)=>!!a&&!!b&&JSON.stringify(a)===JSON.stringify(b);
 // the entry's slot against the numbers written; a canvas slot that sizes itself keeps its own size (not written)
 const slotMatches=(kind,got,want)=>{if(!got||!want)return false;if(kind==='canvas'&&want.auto){const x=Object.assign({},got,{size:null}),y=Object.assign({},want,{size:null});return sameSlot(x,y);}return sameSlot(got,want);};
 function setSlot(kind,slot,n){
  if(kind==='hbox'){
   const s=UHorizontalBoxSlot.Cast(slot)||slot;
   const z=new FSlateChildSize();z.SizeRule=n.rule;z.Value=n.value;
   const m=new FMargin();m.Left=n.pad[0];m.Top=n.pad[1];m.Right=n.pad[2];m.Bottom=n.pad[3];
   s.SetPadding(m);s.SetSize(z);s.SetHorizontalAlignment(n.ha);s.SetVerticalAlignment(n.va);return;
  }
  if(kind==='overlay'){
   const s=UOverlaySlot.Cast(slot)||slot;
   const m=new FMargin();m.Left=n.pad[0];m.Top=n.pad[1];m.Right=n.pad[2];m.Bottom=n.pad[3];
   s.SetPadding(m);s.SetHorizontalAlignment(n.ha);s.SetVerticalAlignment(n.va);return;
  }
  const s=UCanvasPanelSlot.Cast(slot)||slot;
  const a=new FAnchors();a.Minimum.X=n.anchors[0];a.Minimum.Y=n.anchors[1];a.Maximum.X=n.anchors[2];a.Maximum.Y=n.anchors[3];
  s.SetAnchors(a);s.SetAlignment(v2(n.align[0],n.align[1]));s.SetAutoSize(n.auto);
  if(!n.auto)s.SetSize(v2(n.size[0],n.size[1]));
  s.SetPosition(v2(n.pos[0],n.pos[1]));s.SetZOrder(n.z);
 }
 function addTo(kind,parent,e){
  if(kind==='hbox')return parent.AddChildToHorizontalBox(e);
  if(kind==='overlay')return parent.AddChildToOverlay(e);
  return parent.AddChildToCanvas(e);
 }
 // The entry's slot: the wrapper's own numbers; on a canvas the position moved by the side (H3).
 function wanted(A,side){
  const n=JSON.parse(JSON.stringify(A.slot0));
  if(A.kind==='canvas')n.pos=[r3(n.pos[0]+(side==='left'?-A.width:A.width)),n.pos[1]];
  return n;
 }
 function place(A,side){
  if(A.kind==='hbox'){A.side=side;return;}
  if(A.kind==='canvas'){const n=wanted(A,side);setSlot('canvas',A.slot,n);A.want=n;}
  else A.e.SetRenderTranslation(v2(side==='left'?-A.width:A.width,0));
  A.side=side;
 }
 // ---- the bodies shown: the game's two widgets and its page, read from the widgets
 function game(A){
  const b=A.g.map(x=>idOf(read(()=>x.w.WidgetAvatarState)));
  const act=read(()=>A.sw.GetActiveWidget());
  let page=-1,pageWidget=-1;
  if(usable(act)){pageWidget=act===A.g[0].w?0:(act===A.g[1].w?1:-1);page=pageWidget>=0?b[pageWidget]:idOf(read(()=>act.WidgetAvatarState));}
  return {bodies:b,page:page,'page-widget':pageWidget};
 }
 // ---- colour carriers (H4): each write on a portrait, read first as numbers
 const portraitOf=w=>read(()=>w.Portrait);
 const imageOf=w=>read(()=>w.Portrait.PortraitImage);
 const carrierRead=(c,w)=>c==='shadow'?four(read(()=>portraitOf(w).ShadowColor)):c==='image'?four(read(()=>imageOf(w).ColorAndOpacity)):null;
 function carrierWrite(c,w,v){
  if(c==='shadow')portraitOf(w).SetShadowColor(colour(v));
  else if(c==='image'){const img=imageOf(w);img.SetColorAndOpacity(colour(v));}
 }
 function hueFor(c,w,i,orig){
  const h=HUE[i];
  // 'image' keeps the image's own alpha (the game's setIconColorPreserveOpacity, 189349-189353)
  return [h[0],h[1],h[2],c==='image'?(orig?orig[3]:1):1];
 }
 // targets: [widget, body, its record of originals]
 function targets(A,G){
  const t=[];
  if(A.e&&A.shown>=0)t.push({w:A.e,body:A.shown,rec:A.eRec});
  A.g.forEach((x,k)=>{if(G.bodies[k]>=0)t.push({w:x.w,body:G.bodies[k],rec:x});});
  return t;
 }
 function paint(A,G){
  if(S.carrier==='none')return;
  for(const t of targets(A,G)){
   const key=S.carrier+':'+t.body;
   if(t.rec.painted===key)continue;
   const v=hueFor(S.carrier,t.w,t.body,t.rec[S.carrier+'0']);
   carrierWrite(S.carrier,t.w,v);S.counts['colour-writes']++;
   t.rec.painted=key;
  }
 }
 function unpaint(A,c,left){
  if(c==='none')return;
  for(const rec of [A.eRec].concat(A.g)){
   const w=rec===A.eRec?A.e:rec.w;
   if(!rec.painted||!valid(w))continue;
   const v0=rec[c+'0'];
   try{if(v0)carrierWrite(c,w,v0);}catch(e){if(left)left.push('colour '+c+': '+bad(e));}
   if(left&&v0&&!sameFour(carrierRead(c,w),v0))left.push('colour '+c+' of '+(rec===A.eRec?'the entry':'a game body widget'));
   rec.painted=null;
  }
 }
 // ---- the mark (H5)
 function marks(A,G){
  const sel=selected();
  const on=S.mark;
  const eWant=on&&sel===G.page&&sel!==A.shown?DIM:A.eRec.op0;
  const gWant=on&&sel===A.shown&&sel!==G.page;
  const writes=[[A.e,A.eRec,eWant]].concat(A.g.map(x=>[x.w,x,gWant?DIM:x.op0]));
  for(const [w,rec,v] of writes){
   if(typeof v!=='number'||rec.opWritten===v)continue;
   if(rec.opWritten===null&&near(v,rec.op0))continue;
   w.SetRenderOpacity(v);rec.opWritten=v;S.counts['opacity-writes']++;
  }
  A.sel=sel;
 }
 function unmark(A,left){
  for(const rec of [A.eRec].concat(A.g)){
   const w=rec===A.eRec?A.e:rec.w;
   if(rec.opWritten===null||!valid(w))continue;
   try{w.SetRenderOpacity(rec.op0);}catch(e){if(left)left.push('opacity: '+bad(e));}
   if(left&&rec!==A.eRec&&!near(opacityOf(w),rec.op0))left.push('opacity of a game body widget (now '+r3(opacityOf(w))+')');
   rec.opWritten=null;
  }
 }
 // ---- the entry's body (H2, H3): the waiting body the game's page does not show
 function retarget(A,G){
  const c=control();
  if(c<0)return;
  const waiting=[0,1,2].filter(i=>i!==c);
  let m=A.shown;
  if(waiting.indexOf(G.page)>=0)m=waiting.find(i=>i!==G.page);
  else{S.counts['page-not-waiting']++;if(waiting.indexOf(m)<0)m=waiting[0];}
  const now=idOf(read(()=>A.e.WidgetAvatarState));
  if(m!==now){A.e.SetWidgetAvatarState(ps,states[m],listIndex(m));S.counts.retargets++;}
  A.shown=m;
  if(waiting.indexOf(G.page)>=0){
   const side=m<G.page?'left':'right';
   if(side!==A.wantSide){
    A.wantSide=side;
    if(A.kind==='hbox'){if(side==='left')S.counts['order-not-kept']++;}
    else if(side!==A.side){place(A,side);S.counts['side-changes']++;}
   }
   A.orderKept=A.kind==='hbox'?side==='right':A.side===side;
  }
 }
 // ---- attach: all or nothing
 function findWrapper(){
  const k=read(()=>JS_PlayerStatusSpectreStatusWrapper.GetDefaultObject().GetClass());
  let via='class',all;
  if(usable(k))all=list(read(()=>UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],k,false).FoundWidgets));
  else{
   via='walk';
   const u=read(()=>UUserWidget.GetDefaultObject().GetClass());
   all=list(read(()=>UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],u,false).FoundWidgets)).filter(w=>usable(read(()=>w.AvatarSwitcher))&&usable(read(()=>w.SpectreStatusWidget0))&&usable(read(()=>w.SpectreStatusWidget1)));
  }
  all=all.filter(w=>valid(w)&&usable(read(()=>w.GetParent())));
  const mine=all.filter(w=>read(()=>w.GetOwningPlayer())===pc);
  const pick=mine.length===1?mine[0]:(mine.length===0&&all.length===1?all[0]:null);
  return {via:via,found:all.length,owned:mine.length,wrapper:pick};
 }
 function attach(wr,how){
  const A={wrapper:wr,how:how,kind:null,parent:null,e:null,slot:null,inParent:false,shown:-1,side:null,orderKept:null,sel:-1,
   eRec:{op0:1,opWritten:null,painted:null,shadow0:null,image0:null},g:[],before:null,slot0:null,width:null,want:null};
  const why=w=>{throw new Error(w);};
  try{
   const parent=read(()=>wr.GetParent());
   if(!usable(parent))why('the game\'s entry has no parent');
   A.parent=parent;A.kind=kindOf(parent);
   if(!A.kind)why('the parent is a '+(pathOf(parent).split('.').pop()||'class not read')+': only a HorizontalBox, an Overlay or a CanvasPanel is handled');
   A.sw=read(()=>wr.AvatarSwitcher);
   const w0=read(()=>wr.SpectreStatusWidget0),w1=read(()=>wr.SpectreStatusWidget1);
   if(!usable(A.sw)||!usable(w0)||!usable(w1))why('the wrapper\'s switcher or body widgets could not be read');
   A.g=[w0,w1].map(w=>({w:w,op0:opacityOf(w),opWritten:null,painted:null,shadow0:carrierRead('shadow',w),image0:carrierRead('image',w)}));
   if(A.g.some(x=>typeof x.op0!=='number'))why('the game body widgets\' opacity could not be read');
   A.before=kids(parent);
   if(!A.before||A.before.indexOf(wr)<0)why('the parent\'s children could not be read');
   A.slot0=slotNumbers(A.kind,read(()=>wr.Slot));
   if(!A.slot0)why('the wrapper\'s slot could not be read');
   if(A.kind==='canvas'&&A.slot0.anchors[0]!==A.slot0.anchors[2])why('the wrapper is anchored stretched across');
   if(A.kind==='hbox'&&A.before[A.before.length-1]!==wr)why('the wrapper is not the box\'s last child: an entry beside it would need a reorder of the game\'s children');
   const desired=read(()=>wr.GetDesiredSize().X);
   A.width=A.kind==='canvas'&&!A.slot0.auto?A.slot0.size[0]:desired;
   if(A.kind!=='hbox'&&!(typeof A.width==='number'&&A.width>0))why('the game\'s entry width could not be read');
   const G=game(A);
   const c=control();
   const side=G.page>=0&&c>=0?([0,1,2].filter(i=>i!==c&&i!==G.page)[0]<G.page?'left':'right'):'right';
   if(A.kind==='hbox'&&side==='left')why('the entry would go left of the game\'s entry in a horizontal box');
   // the game's form for a HUD widget made at run time (60603-60605)
   const k=w0.GetClass();
   const e=new k(parent);
   if(!usable(e))why('the entry was not made');
   A.e=e;
   e.SetOwningPlayer(pc);
   A.slot=addTo(A.kind,parent,e);A.inParent=true;
   if(read(()=>e.GetParent())!==parent)why('the entry is not in the parent');
   A.eRec.op0=opacityOf(e);if(typeof A.eRec.op0!=='number')A.eRec.op0=1;
   setSlot(A.kind,A.slot,A.kind==='canvas'?wanted(A,side):A.slot0);
   A.want=A.kind==='canvas'?wanted(A,side):A.slot0;
   if(!slotMatches(A.kind,slotNumbers(A.kind,A.slot),A.want))why('the entry\'s slot did not take the numbers ('+JSON.stringify(slotNumbers(A.kind,A.slot))+')');
   if(A.kind==='overlay')place(A,side);else A.side=side;
   A.eRec.shadow0=carrierRead('shadow',e);A.eRec.image0=carrierRead('image',e);
   retarget(A,G);
   if(A.shown<0||idOf(read(()=>e.WidgetAvatarState))!==A.shown)why('the entry did not take its body');
   paint(A,G);marks(A,G);
   S.A=A;S.attaches++;S['attach-why']=null;S.failedOn=null;
   return true;
  }catch(x){
   const left=detachParts(A);
   S.failedOn=wr;S['attach-why']=bad(x).slice(7)+(left.length?' (put back with '+left.length+' left: '+left.join('; ').slice(0,200)+')':'');
   return false;
  }
 }
 // ---- detach: everything back; what is left is read from the widgets
 function detachParts(A){
  const left=[];
  const step=(what,f)=>{try{f();}catch(e){left.push(what+': '+bad(e));}};
  if(S.carrier!=='none')unpaint(A,S.carrier,left);
  unmark(A,left);
  const e=A.e,parent=A.parent;
  if(usable(e)){
   step('the entry\'s autoruns',()=>{e.CleanupDisposers();});
   if(A.inParent&&valid(parent))step('the entry out',()=>{parent.RemoveChild(e);});
   if(valid(parent)&&read(()=>e.GetParent())===parent)left.push('the entry is still in the parent');
   A.inParent=false;
   // the portrait's own binding (191217-191227): its Destruct unbinds it; if it did not run, the game's own routine
   const pt=portraitOf(e);
   if(usable(pt)&&read(()=>pt.bPlayerStateEventAttached)===true)step('the entry portrait\'s binding',()=>{pt.unbindEvents();});
   if(usable(pt)&&read(()=>pt.bPlayerStateEventAttached)===true)left.push('the entry portrait still bound to the player state');
   if(usable(pt)){const ib=read(()=>ps.AvatarPortraitChanged.IsBoundToObject(pt),'unread');if(ib===true)left.push('the player state\'s portrait event still bound to the entry (IsBoundToObject)');A.bound=ib;}
  }
  if(A.before&&valid(parent)){
   const now=kids(parent);
   if(!now||now.length!==A.before.length||now.some((x,i)=>x!==A.before[i]))left.push('the parent\'s children not as before');
  }
  // the step writes no slot of the game's (H1): the wrapper's slot is only read, and a difference is named, not written
  if(A.slot0&&valid(A.wrapper)&&A.kind&&!sameSlot(slotNumbers(A.kind,read(()=>A.wrapper.Slot)),A.slot0))
   left.push('the wrapper\'s slot differs from its numbers at the attach (now '+JSON.stringify(slotNumbers(A.kind,read(()=>A.wrapper.Slot)))+')');
  return left;
 }
 function detach(why){
  const A=S.A;
  if(!A)return {why:why,attached:false,'left-behind':[]};
  S.A=null;
  const left=detachParts(A);
  const r={why:why,attached:true,kind:A.kind,'portrait-bound':A.bound===undefined?null:A.bound,'left-behind':left};
  S.detaches.push({why:why,left:left.length});if(S.detaches.length>6)S.detaches.shift();
  S['left-behind']=left;
  return r;
 }
 // ---- one look per engine frame (H6)
 function look(){
  const f=read(()=>Number(LibSystem.GetFrameCount()));
  if(typeof f==='number'&&isFinite(f)){if(f===S.frame)return;S.frame=f;}
  S.counts.looks++;
  if(!scoped()){end('the range was left');return;}
  if(list(read(()=>ps.AvatarStates)).length!==3){if(S.A)detach('not three bodies');S['attach-why']='not three bodies';return;}
  let A=S.A;
  if(A&&(!valid(A.wrapper)||read(()=>A.wrapper.GetParent())!==A.parent||read(()=>A.e.GetParent())!==A.parent)){detach('the game\'s entry or ours left its place');A=null;}
  if(!A){
   if(Date.now()-S.lastSeek<SEEK_MS)return;
   S.lastSeek=Date.now();S.counts.seeks++;
   const w=findWrapper();
   S.seen={via:w.via,found:w.found,owned:w.owned};
   if(!w.wrapper){S['attach-why']=w.found?'more than one wrapper, none chosen':'no wrapper of the local player found';return;}
   if(w.wrapper===S.failedOn)return;
   attach(w.wrapper,w.via);
   return;
  }
  const G=game(A);
  try{retarget(A,G);paint(A,G);marks(A,G);}catch(e){fail('look',e);}
 }
 function stop(){if(S.timer!==null){try{clearInterval(S.timer);}catch(e){}S.timer=null;}}
 function end(why){stop();S.active=false;S.removed={why:why,result:read(()=>detach(why),null)};}
 function remove(why){
  stop();
  const r=detach(why);
  S.active=false;S.removed={why:why,at:Date.now()};
  return r;
 }
 function stale(){if(S.active&&(GWorld!==S.world||read(()=>LocalRangeController)!==pc))end('the range was left');}
 function setCarrier(c){
  if(CARRIERS.indexOf(c)<0)return {outcome:'unknown-carrier'};
  const A=S.A,old=S.carrier;
  if(!A){S.carrier=c;return {outcome:'kept-for-the-attach',carrier:c};}
  const left=[];
  unpaint(A,old,left);
  S.carrier=c;
  if(c==='none')return {outcome:'carrier',carrier:c,from:old,'left-behind':left};
  try{paint(A,game(A));}
  catch(e){
   const back=[];unpaint(A,c,back);S.carrier='none';S.counts['carrier-refused']++;
   return {outcome:'refused',carrier:c,error:bad(e),'put-back':back,'left-behind':left};
  }
  return {outcome:'carrier',carrier:c,from:old,'left-behind':left};
 }
 function setMark(on){
  S.mark=on;
  const A=S.A;
  if(A){if(on)marks(A,game(A));else{const left=[];unmark(A,left);return {outcome:'mark',mark:on,'left-behind':left};}}
  return {outcome:'mark',mark:on};
 }
 // ---- the report: read from the widgets where the widgets can say it
 function report(){
  const A=S.A;
  const out={active:S.active,attached:!!A,'attach-why':S['attach-why'],seen:S.seen||null,carrier:S.carrier,mark:S.mark,
   'in-control':NAMES[control()]||null,selected:NAMES[selected()]||null};
  if(A){
   const G=game(A);
   const all=kids(A.parent)||[];
   out.parent={kind:A.kind,how:A.how,children:all.length,'wrapper-index':all.indexOf(A.wrapper),'entry-index':all.indexOf(A.e)};
   out.page=NAMES[G.page]||null;out['page-widget']=G['page-widget'];
   out.entry={body:NAMES[idOf(read(()=>A.e.WidgetAvatarState))]||null,opacity:r3(opacityOf(A.e)),colour:carrierRead(S.carrier,A.e),
    slot:slotNumbers(A.kind,read(()=>A.e.Slot)),want:A.want,side:A.side,'order-kept':A.orderKept,width:r3(A.width),
    translation:A.kind==='overlay'?read(()=>[r3(A.e.RenderTransform.Translation.X),r3(A.e.RenderTransform.Translation.Y)]):null};
   out.game={bodies:G.bodies.map(b=>NAMES[b]||null),opacity:A.g.map(x=>r3(opacityOf(x.w))),'opacity-before':A.g.map(x=>r3(x.op0)),
    colour:A.g.map(x=>carrierRead(S.carrier,x.w)),'wrapper-slot':slotNumbers(A.kind,read(()=>A.wrapper.Slot)),'wrapper-slot-before':A.slot0};
  }
  out.counts=S.counts;out.attaches=S.attaches;out.detaches=S.detaches;out.removed=S.removed;out['left-behind']=S['left-behind'];
  out.errors=S.errors.slice(-4);
  return out;
 }
 Object.assign(S,{report,remove,stale,setCarrier,setMark,look});

 // ---- install: the record, the timer, one look now
 global.threeBodyHudSpectres=S;
 try{
  S.timer=setInterval(()=>{try{look();}catch(e){fail('timer',e);}},LOOK_MS);
  look();
 }catch(e){
  const r=read(()=>remove('install failed'),{error:'ERROR: the put-back threw'});
  reply.installed=false;reply.error='install failed: '+bad(e);reply['put-back']=r;
  reply.state=read(()=>report(),null);
  return finish(reply);
 }
 reply.installed=true;reply.check=CHECK;reply.attached=!!S.A;
 reply.state=read(()=>report(),null);
 return finish(reply);
})();
