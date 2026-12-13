// PROBE, for one unattended test session only (three bodies, stage 16: two spectres on the HUD; tag hud1, terms
// tools/pending/three-body/hud/terms.md). Not part of any build and not a step of the range setup. Its name has a 2:
// mod/probe/three-body-hud-facts.js is an older probe of the HUD cue (2026-12-10) and is kept as it is.
// Line numbers are lines of runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js.
//
// The F words READ ONLY (getters, the class search of the kept step mod/restore-local-offline-ui.js 16 and 56, the
// geometry reads of mod/probe/store-menu-2.js, MEASURED in store4). The N words each try ONE engine call form that the
// step mod/candidate/three-body-hud-spectres.js uses and no earlier session ran, alone, and put back what they changed
// within the same call or by their own '-back' word; each says what it left ('left-behind'). Every call is caught and
// answered by itself: a refusal is a reading ('ERROR: ...').
//
// Words (global.scriptStageWord; cleared here):
//   f-wrapper     the wrapper JS_PlayerStatusSpectreStatusWrapper (96588-96659) found by its class global if that can
//                 be reached, else by walking all user widgets and keeping those with its bound members; how many, which
//                 are the local player's (GetOwningPlayer, offline-ui 56).
//   f-parents     the chosen wrapper's parent chain to the top (class, name, children, own index, the slot's class and
//                 numbers) and the top's path name (which names its outers).
//   f-tree-N      page N of the trees, each to depth 4: the wrapper's (its root found by GetParent from its switcher),
//                 each body widget's (from its Portrait) and the portrait's: class, name, visibility, the text of a text
//                 block, a key widget's keyboard text and action name (as the puck's ActionKey, 92621), bound members.
//   f-widgets     the switcher (active index and widget, children against SpectreStatusWidget0/1), each body widget's
//                 run-time class, body, portrait fields (191094-191100), the low-health border, the call to action,
//                 and the geometry of the wrapper and of each body widget.
//   f-bodies      ps.AvatarStates (index, id, pawn) against the player store's two maps the wrapper reads (96594,
//                 96608-96610), the viewed body (183175), the body in control and the next body.
//   n-owner       GetOwningPlayer() of the wrapper and of a body widget.
//   n-desired     GetDesiredSize() (the game's form, 124425) of the wrapper and the two body widgets.
//   n-outer       LibSystem.GetOuterObject from the top of the parent chain, three steps.
//   n-portrait-index  ps.GetAvatarStatePortraitFromIndex(i) for 0, 1, 2, each alone (83304, 191138).
//   n-bound       ps.AvatarPortraitChanged.IsBoundToObject(<portrait>) (the form 97212) for both body widgets.
//   n-make        k = SpectreStatusWidget0.GetClass(); new k(<the wrapper's parent>) (the game's form 60603, 75654),
//                 never added; its bound members; SetOwningPlayer(pc) (60604) and GetOwningPlayer. Kept for n-set.
//   n-set         SetWidgetAvatarState(ps, omega, 2) on that instance (184644, 89776-89781), what it took; then its
//                 CleanupDisposers and, if its portrait bound itself, the portrait's own unbindEvents (191223-191227).
//   n-release     the instance let go (CleanupDisposers once more, the record dropped).
//   n-opacity     GetRenderOpacity() and the RenderOpacity field of the shown body widget; SetRenderOpacity(0.2) (the
//                 game's dimming, 92596); read; the value before written back; read. One call: no frame drawn between.
//   n-shadow      the portrait of each game body widget: SetShadowColor(<its body's hue>) (191197, the game's call
//                 88592); read back; LEFT for the picture that follows; n-shadow-back writes the numbers read before.
//   n-image       the portrait image of each: SetColorAndOpacity(<hue>, its own alpha) (189349-189353); LEFT for the
//                 picture; n-image-back writes the numbers read before.
//   n-add         the add form of the parent's real class (HorizontalBox AddChildToHorizontalBox 118327, Overlay
//                 AddChildToOverlay 95346, CanvasPanel AddChildToCanvas 60605) with a fresh instance, its slot setters
//                 with the wrapper's own numbers (each alone), GetDesiredSize, SetRenderTranslation on an overlay, then
//                 SetWidgetAvatarState(ps, omega, 2) on the instance in the parent; then CleanupDisposers and RemoveChild,
//                 the portrait's binding read (unbound by its own routine if its Destruct did not run) and the parent's
//                 children read back (all in one call: no frame drawn). Any other class: nothing is tried, the class is named.
//   gate          the session's rule for its install part, from the N words' outcomes kept by this probe: ok only when
//                 n-owner, n-desired, n-make, n-opacity and n-add went as the step needs (the add, every slot setter, the
//                 body taken, the removal, nothing left); the carriers accepted (n-shadow / n-image written and put back).
//                 Written to global.threeBodyHudGate, read by the step's install and colour words.
// Labels are lower-case and hyphenated: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const VERSION=1,MAX_REPLY=6900,PAGE=5600,DEPTH=4,MAX_ROWS=160,NOTE_MS=120000;
 const NAMES=['alpha','beta','omega'];
 const HUE=[[1,0.9911,0.0018],[0,0.557,1],[1,0.0018,0]];
 const word=String(global.scriptStageWord||'f-wrapper');
 global.scriptStageWord='';
 const out={probe:'three-body-hud-facts-2',version:VERSION,word:word};
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const q=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const usable=v=>v!==null&&v!==undefined&&!failed(v);
 const r3=v=>typeof v==='number'?Math.round(v*1000)/1000:v;
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const finish=o=>{let s;try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({probe:out.probe,word:word,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:out.probe,version:VERSION,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const cls=o=>{if(!usable(o))return o===undefined?null:o;const c=q(()=>LibSystem.GetPathName(o.GetClass()));return usable(c)?String(c).slice(0,120):c;};
 const short=o=>{const c=cls(o);return typeof c==='string'&&!failed(c)?c.split('.').pop():c;};
 const nameOf=o=>usable(o)?q(()=>String(LibJavascript.GetName(o)).slice(0,60)):null;
 const vis=w=>q(()=>w.GetVisibility());
 const four=c=>{const v=q(()=>[r3(c.R),r3(c.G),r3(c.B),r3(c.A)]);return v;};
 const two=v=>q(()=>[r3(v.X),r3(v.Y)]);
 const textOf=t=>usable(t)?q(()=>String(typeof t.ToString==='function'?t.ToString():t).slice(0,60)):t;
 const pc=q(()=>LocalRangeController),ps=usable(pc)?q(()=>pc.PlayerState):null;
 const states=usable(ps)?(q(()=>Array.from(ps.AvatarStates))||[]):[];
 const idOf=st=>{const i=Array.isArray(states)?states.indexOf(st):-1;return i<0?null:i;};
 const pawnName=i=>nameOf(q(()=>states[i].getPawn()));
 const control=()=>idOf(q(()=>pc.K2_GetPawn().AvatarState));
 const next=()=>idOf(q(()=>ps.GetNextUncontrolledAvatar().AvatarState));
 const colour=v=>{const c=new FLinearColor();c.R=v[0];c.G=v[1];c.B=v[2];c.A=v[3];return c;};

 // ---- the wrapper: by its class global, else by walking all user widgets
 function wrappers(){
  const kind=q(()=>typeof JS_PlayerStatusSpectreStatusWrapper);
  const k=kind==='function'||kind==='object'?q(()=>JS_PlayerStatusSpectreStatusWrapper.GetDefaultObject().GetClass()):null;
  let via='class',all;
  if(usable(k))all=q(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],k,false).FoundWidgets));
  else{
   via='walk';
   const u=q(()=>UUserWidget.GetDefaultObject().GetClass());
   all=q(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],u,false).FoundWidgets).filter(w=>usable(q(()=>w.AvatarSwitcher))&&usable(q(()=>w.SpectreStatusWidget0))&&usable(q(()=>w.SpectreStatusWidget1))));
  }
  const list=Array.isArray(all)?all:[];
  const mine=list.filter(w=>q(()=>w.GetOwningPlayer())===pc&&usable(q(()=>w.GetParent())));
  const pick=mine.length===1?mine[0]:(mine.length===0&&list.length===1?list[0]:null);
  return {'global-kind':kind,via:via,error:failed(all)?all:null,count:list.length,owned:mine.length,list:list,pick:pick};
 }
 const geo=w=>{
  if(!usable(w))return null;
  const g=q(()=>w.GetCachedGeometry());
  if(!usable(g))return {error:failed(g)?g:'ERROR: no geometry'};
  return {a:two(q(()=>USlateBlueprintLibrary.LocalToAbsolute(g,FVector2D.zeroVector))),l:two(q(()=>USlateBlueprintLibrary.GetLocalSize(g))),
   px:q(()=>{const r=USlateBlueprintLibrary.LocalToViewport(GWorld,g,FVector2D.zeroVector);return [r3(r.PixelPosition.X),r3(r.PixelPosition.Y)];})};
 };
 // a slot's numbers by its class, every field read alone
 function slotOf(w){
  const sl=q(()=>w.Slot);
  if(!usable(sl))return {class:sl};
  const c=short(sl),o={class:c};
  const m=p=>usable(p)?q(()=>[r3(p.Left),r3(p.Top),r3(p.Right),r3(p.Bottom)]):p;
  if(c==='HorizontalBoxSlot'||c==='VerticalBoxSlot'||c==='OverlaySlot'){
   const s=c==='HorizontalBoxSlot'?q(()=>UHorizontalBoxSlot.Cast(sl)):c==='OverlaySlot'?q(()=>UOverlaySlot.Cast(sl)):sl;
   o.padding=m(q(()=>s.Padding));o.ha=q(()=>s.HorizontalAlignment);o.va=q(()=>s.VerticalAlignment);
   if(c!=='OverlaySlot')o.size=q(()=>[s.Size.SizeRule,r3(s.Size.Value)]);
  }else if(c==='CanvasPanelSlot'){
   const s=q(()=>UCanvasPanelSlot.Cast(sl));
   o.anchors=q(()=>{const a=s.GetAnchors();return [r3(a.Minimum.X),r3(a.Minimum.Y),r3(a.Maximum.X),r3(a.Maximum.Y)];});
   o.align=two(q(()=>s.GetAlignment()));o.pos=two(q(()=>s.GetPosition()));o.size=two(q(()=>s.GetSize()));
   o.auto=q(()=>s.GetAutoSize());o.z=q(()=>s.GetZOrder());
  }else{o.padding=m(q(()=>sl.Padding));o.ha=q(()=>sl.HorizontalAlignment);o.va=q(()=>sl.VerticalAlignment);}
  return o;
 }
 const childCount=w=>{const p=q(()=>UPanelWidget.Cast(w));return usable(p)?q(()=>p.GetChildrenCount()):null;};

 const W=word.indexOf('f-tree-')===0?null:wrappers();
 const wr=W?W.pick:null;
 const w0=usable(wr)?q(()=>wr.SpectreStatusWidget0):null,w1=usable(wr)?q(()=>wr.SpectreStatusWidget1):null,sw=usable(wr)?q(()=>wr.AvatarSwitcher):null;
 const parent=usable(wr)?q(()=>wr.GetParent()):null;
 const need=(...xs)=>xs.every(usable);
 const refuse=why=>finish(Object.assign(out,{refused:why}));
 const G=global.threeBodyHudFacts2||(global.threeBodyHudFacts2={made:null,saved:{},tree:null,results:{}});
 if(!G.results)G.results={};
 const shownWidget=()=>{const a=q(()=>sw.GetActiveWidget());return usable(a)?a:null;};

 try{
  if(word==='f-wrapper'){
   out.found={'global-kind':W['global-kind'],via:W.via,error:W.error,count:W.count,owned:W.owned,chosen:usable(wr)};
   out.items=W.list.slice(0,4).map(w=>({path:q(()=>String(LibSystem.GetPathName(w)).slice(-160)),class:cls(w),owned:q(()=>w.GetOwningPlayer())===pc,
    visibility:vis(w),parent:short(q(()=>w.GetParent())),'has-members':[usable(q(()=>w.AvatarSwitcher)),usable(q(()=>w.SpectreStatusWidget0)),usable(q(()=>w.SpectreStatusWidget1)),usable(q(()=>w.CallToActionWidget))]}));
   return finish(out);
  }
  if(!usable(wr)&&word.indexOf('f-tree-')!==0)return refuse('no single wrapper of the local player (found '+(W?W.count:'?')+', owned '+(W?W.owned:'?')+')');
  if(word==='f-parents'){
   const levels=[];let x=wr;
   for(let k=0;k<12&&usable(x);k++){
    const p=q(()=>x.GetParent());
    levels.push({level:k,class:cls(x),name:nameOf(x),children:childCount(x),index:usable(p)?q(()=>p.GetChildIndex(x)):null,slot:slotOf(x),visibility:vis(x)});
    if(!usable(p)){out.top={path:q(()=>String(LibSystem.GetPathName(x)).slice(-220)),'parent-read':p};break;}
    x=p;
   }
   out.levels=levels;
   out.siblings=usable(parent)?Array.from({length:Math.min(childCount(parent)||0,12)},(_,i)=>{const c=q(()=>parent.GetChildAt(i));return {i:i,class:short(c),name:nameOf(c),wrapper:c===wr,visibility:vis(c)};}):null;
   out.geometry={wrapper:geo(wr),parent:geo(parent)};
   return finish(out);
  }
  if(word.indexOf('f-tree-')===0){
   const page=Number(word.slice(7));
   if(!Number.isInteger(page)||page<1)return refuse('no such page');
   let note=G.tree;
   if(page===1||!note||Date.now()-note.at>NOTE_MS){
    const W2=wrappers(),w=W2.pick;
    if(!usable(w))return refuse('no single wrapper of the local player');
    const rows=[];
    const members=new Map();
    const mem=(o,k)=>{const v=q(()=>o[k]);if(usable(v))members.set(v,k);return v;};
    const s0=mem(w,'SpectreStatusWidget0'),s1=mem(w,'SpectreStatusWidget1'),sw2=mem(w,'AvatarSwitcher');mem(w,'CallToActionWidget');
    const p0=usable(s0)?mem(s0,'Portrait'):null,p1=usable(s1)?mem(s1,'Portrait'):null;
    if(usable(s0))mem(s0,'LowHealthBackground');if(usable(s1))mem(s1,'LowHealthBackground');
    const img=usable(p0)?mem(p0,'PortraitImage'):null;
    const rootOf=x=>{let r=x;for(let k=0;k<10;k++){const p=q(()=>r.GetParent());if(!usable(p))return r;r=p;}return r;};
    const walk=(tree,x,path,depth)=>{
     if(!usable(x)||rows.length>=MAX_ROWS)return;
     const row={t:tree,p:path,c:short(x),n:nameOf(x),v:vis(x),k:childCount(x)};
     if(members.has(x))row.m=members.get(x);
     const tb=q(()=>UTextBlock.Cast(x));if(usable(tb))row.text=textOf(q(()=>tb.GetText()));
     const kt=q(()=>x.KeyboardText);if(usable(kt))row.key=textOf(q(()=>kt.GetText()));
     const an=q(()=>x.InputActionName);if(usable(an))row.action=String(an).slice(0,40);
     rows.push(row);
     if(depth>=DEPTH||typeof row.k!=='number')return;
     const pw=q(()=>UPanelWidget.Cast(x));
     for(let i=0;i<row.k&&i<12;i++)walk(tree,q(()=>pw.GetChildAt(i)),path+'/'+i,depth+1);
    };
    if(usable(sw2))walk('wrapper',rootOf(sw2),'w',0);
    if(usable(p0))walk('status-0',rootOf(p0),'s0',0);
    if(usable(p1))walk('status-1',rootOf(p1),'s1',0);
    if(usable(img))walk('portrait-0',rootOf(img),'p0',0);
    out['root-of-wrapper-is-member']=usable(sw2)?members.has(rootOf(sw2)):null;
    const pages=[];let cur=[],size=0;
    for(const r of rows){const n=JSON.stringify(r).length+1;if(size+n>PAGE&&cur.length){pages.push(cur);cur=[];size=0;}cur.push(r);size+=n;}
    if(cur.length)pages.push(cur);
    note=G.tree={at:Date.now(),pages:pages,total:rows.length,cut:rows.length>=MAX_ROWS};
    out.rebuilt=true;
   }else out.rebuilt=false;
   Object.assign(out,{page:page,pages:note.pages.length,'rows-total':note.total,'rows-cut':note.cut,'built-at':note.at,beyond:page>note.pages.length,rows:note.pages[page-1]||[]});
   out['rows-on-page']=out.rows.length;
   return finish(out);
  }
  if(word==='f-widgets'){
   out.switcher={class:cls(sw),'active-index':q(()=>sw.GetActiveWidgetIndex()),'active-is':(()=>{const a=shownWidget();return a===w0?0:(a===w1?1:(usable(a)?'other':null));})(),
    children:childCount(sw),'child-0-is-widget-0':q(()=>sw.GetChildAt(0)===w0),'child-1-is-widget-1':q(()=>sw.GetChildAt(1)===w1)};
   const bb=q(()=>typeof JS_AvatarBottomBarWidget);
   out.status=[w0,w1].map((w,i)=>{
    const p=q(()=>w.Portrait),lh=q(()=>w.LowHealthBackground);
    return {i:i,class:cls(w),'bottom-bar':bb==='function'?usable(q(()=>JS_AvatarBottomBarWidget.Cast(w))):'global '+bb,visibility:vis(w),
     body:NAMES[idOf(q(()=>w.WidgetAvatarState))]||null,'avatar-id':q(()=>w.widgetAvatarId),health:q(()=>w.Health),
     portrait:usable(p)?{class:short(p),index:q(()=>p.AvatarIndex),shadow:four(q(()=>p.ShadowColor)),offset:two(q(()=>p.ShadowOffset)),
      material:usable(q(()=>p.MaterialDynamic)),texture:q(()=>String(LibSystem.GetPathName(p.PortraitTexture)).split('/').pop().slice(0,60)),
      attached:q(()=>p.bPlayerStateEventAttached),'image-visibility':vis(q(()=>p.PortraitImage)),'image-colour':four(q(()=>p.PortraitImage.ColorAndOpacity))}:p,
     'low-health':usable(lh)?{class:short(lh),colour:four(q(()=>lh.BrushColor))}:lh,geometry:geo(w)};
   });
   const cta=q(()=>wr.CallToActionWidget);
   out['call-to-action']=usable(cta)?{class:cls(cta),visibility:vis(cta)}:cta;
   out.geometry={wrapper:geo(wr),switcher:geo(sw)};
   return finish(out);
  }
  if(word==='f-bodies'){
   const D=q(()=>global.debug&&global.debug.MobXStore?global.debug.MobXStore:MobXStore);
   out.list=states.map((st,i)=>({i:i,id:q(()=>st.getAvatarId()),pawn:pawnName(i),alive:q(()=>st.getPawn().IsAlive())}));
   const keys=m=>q(()=>Array.from(m.keys()));
   out['viewed-player-map']=keys(q(()=>D.local.lastActiveViewedPlayer.avatarStates));
   out['player-map']=keys(q(()=>D.players.get(D.local.lastActiveViewedPlayer.playerId).avatarStates));
   out['local-map']=keys(q(()=>D.local.localPlayerStateStore.avatarStates));
   out['viewed-avatar-id']=q(()=>D.local.lastActiveViewedAvatar.avatarId);
   out['in-control']=control();out.next=next();out.cap=q(()=>LibGameplay.GetGameState(GWorld).GetMaxAvatarsPerPlayer());
   return finish(out);
  }
  // ---- N: each new form alone
  const left=[];
  if(word==='n-owner'){out.wrapper=q(()=>wr.GetOwningPlayer()===pc);out['widget-0']=q(()=>w0.GetOwningPlayer()===pc);}
  else if(word==='n-desired'){out.wrapper=two(q(()=>wr.GetDesiredSize()));out['widget-0']=two(q(()=>w0.GetDesiredSize()));out['widget-1']=two(q(()=>w1.GetDesiredSize()));}
  else if(word==='n-outer'){
   let top=wr;for(let k=0;k<12;k++){const p=q(()=>top.GetParent());if(!usable(p))break;top=p;}
   const chain=[];let o=top;
   for(let k=0;k<3;k++){o=q(()=>LibSystem.GetOuterObject(o));chain.push(usable(o)?{class:cls(o),name:nameOf(o)}:o);if(!usable(o))break;}
   out.top=short(top);out.outers=chain;
  }
  else if(word==='n-portrait-index'){out.portraits=[0,1,2].map(i=>{const t=q(()=>ps.GetAvatarStatePortraitFromIndex(i));return usable(t)?q(()=>String(LibSystem.GetPathName(t)).split('/').pop().slice(0,60)):t;});}
  else if(word==='n-bound'){out.bound=[w0,w1].map(w=>q(()=>ps.AvatarPortraitChanged.IsBoundToObject(w.Portrait)));out['bound-wrapper']=q(()=>ps.AvatarPortraitChanged.IsBoundToObject(wr));}
  else if(word==='n-make'){
   if(!need(w0,parent))return refuse('the body widget or the parent could not be read');
   if(G.made)return refuse('an instance is kept already: n-release first');
   const k=q(()=>w0.GetClass());
   const e=q(()=>new k(parent));
   // the engine's refusal is a reading, kept under its own name (a field 'error' marks a whole reply as failed)
   out.made=usable(e);out['make-error']=failed(e)?e:null;
   if(usable(e)){
    G.made=e;
    out.class=cls(e);out['same-class']=q(()=>e.GetClass()===k);out.parent=q(()=>e.GetParent());
    out.members={portrait:usable(q(()=>e.Portrait)),'low-health':usable(q(()=>e.LowHealthBackground)),'avatar-state':q(()=>e.WidgetAvatarState===null)};
    out['set-owning-player']=q(()=>{e.SetOwningPlayer(pc);return true;});
    out['owning-player']=q(()=>e.GetOwningPlayer()===pc);
   }
  }
  else if(word==='n-set'){
   const e=G.made;
   // n-make made none (its refusal is a reading): nothing to try here, said as a reading, not as a refusal
   if(!usable(e))return finish(Object.assign(out,{'not-tried':'no instance kept: n-make made none','left-behind':[]}));
   if(states.length!==3)return refuse('three bodies required');
   out.call=q(()=>{e.SetWidgetAvatarState(ps,states[2],2);return true;});
   out.took=NAMES[idOf(q(()=>e.WidgetAvatarState))]||null;out.health=q(()=>e.Health);
   const p=q(()=>e.Portrait);
   out.portrait=usable(p)?{index:q(()=>p.AvatarIndex),attached:q(()=>p.bPlayerStateEventAttached),bound:q(()=>ps.AvatarPortraitChanged.IsBoundToObject(p))}:p;
   out.cleanup=q(()=>{e.CleanupDisposers();return true;});
   if(usable(p)&&q(()=>p.bPlayerStateEventAttached)===true)out.unbind=q(()=>{p.unbindEvents();return true;});
   out.after=usable(p)?{attached:q(()=>p.bPlayerStateEventAttached),bound:q(()=>ps.AvatarPortraitChanged.IsBoundToObject(p))}:null;
   if(out.after&&(out.after.attached===true||out.after.bound===true))left.push('the made portrait bound to the player state');
  }
  else if(word==='n-release'){
   const e=G.made;
   out.kept=usable(e);
   if(usable(e))out.cleanup=q(()=>{e.CleanupDisposers();return true;});
   G.made=null;
  }
  else if(word==='n-opacity'){
   const w=shownWidget()||w0;
   const o0=q(()=>w.GetRenderOpacity()),f0=q(()=>w.RenderOpacity);
   out.read=[r3(o0),r3(f0)];
   const v0=typeof o0==='number'?o0:f0;
   if(typeof v0!=='number'){G.results[word]={left:0,dim:false,back:false};}
   if(typeof v0!=='number')return finish(Object.assign(out,{'left-behind':left,note:'no opacity readable: nothing written'}));
   out.dim=q(()=>{w.SetRenderOpacity(0.2);return true;});out['after-dim']=[r3(q(()=>w.GetRenderOpacity())),r3(q(()=>w.RenderOpacity))];
   out.back=q(()=>{w.SetRenderOpacity(v0);return true;});out['after-back']=[r3(q(()=>w.GetRenderOpacity())),r3(q(()=>w.RenderOpacity))];
   const now=typeof out['after-back'][0]==='number'?out['after-back'][0]:out['after-back'][1];
   if(typeof now!=='number'||Math.abs(now-v0)>0.001)left.push('the opacity of the shown body widget');
  }
  else if(word==='n-shadow'||word==='n-image'){
   const c=word.slice(2);
   if(G.saved[c])return refuse('written already: '+word+'-back first');
   const rec=[];
   for(const w of [w0,w1]){
    const i=idOf(q(()=>w.WidgetAvatarState));
    const p=q(()=>w.Portrait),img=usable(p)?q(()=>p.PortraitImage):null;
    const v0=c==='shadow'?four(q(()=>p.ShadowColor)):four(q(()=>img.ColorAndOpacity));
    const r={body:NAMES[i]||null,before:v0};
    if(i===null||!Array.isArray(v0)){r.written='not written: body or value not read';rec.push(r);continue;}
    const h=HUE[i],v=[h[0],h[1],h[2],c==='image'?v0[3]:1];
    r.written=q(()=>{if(c==='shadow')p.SetShadowColor(colour(v));else img.SetColorAndOpacity(colour(v));return true;});
    r.after=c==='shadow'?four(q(()=>p.ShadowColor)):four(q(()=>img.ColorAndOpacity));
    r.w=w;rec.push(r);
   }
   G.saved[c]=rec;
   out.portraits=rec.map(r=>({body:r.body,before:r.before,written:r.written,after:r.after}));
   out.note='left for the picture; '+word+'-back writes the numbers read before';
  }
  else if(word==='n-shadow-back'||word==='n-image-back'){
   const c=word.slice(2,-5),rec=G.saved[c];
   if(!rec)return refuse('nothing written by n-'+c);
   out.portraits=rec.map(r=>{
    if(r.written!==true)return {body:r.body,back:'nothing to put back'};
    const p=q(()=>r.w.Portrait),img=usable(p)?q(()=>p.PortraitImage):null;
    const back=q(()=>{if(c==='shadow')p.SetShadowColor(colour(r.before));else img.SetColorAndOpacity(colour(r.before));return true;});
    const now=c==='shadow'?four(q(()=>p.ShadowColor)):four(q(()=>img.ColorAndOpacity));
    const same=Array.isArray(now)&&now.every((x,k)=>Math.abs(x-r.before[k])<=0.001);
    if(!same)left.push(c+' of '+r.body);
    return {body:r.body,back:back,now:now,same:same};
   });
   delete G.saved[c];
  }
  else if(word==='n-add'){
   if(!need(w0,parent))return refuse('the body widget or the parent could not be read');
   const pk=short(parent);
   out['parent-class']=pk;
   const kind=pk==='HorizontalBox'?'hbox':pk==='Overlay'?'overlay':pk==='CanvasPanel'?'canvas':null;
   if(!kind){G.results[word]={tried:false,'parent-class':pk,left:0};return finish(Object.assign(out,{tried:false,note:'the parent is not a HorizontalBox, an Overlay or a CanvasPanel: no add form tried','left-behind':left}));}
   const before=Array.from({length:childCount(parent)||0},(_,i)=>q(()=>parent.GetChildAt(i)));
   const s0=slotOf(wr);out['wrapper-slot']=s0;
   const k=q(()=>w0.GetClass());
   const e=q(()=>new k(parent));
   if(!usable(e)){G.results[word]={tried:true,made:false,'parent-class':pk,left:0};return finish(Object.assign(out,{made:e,'left-behind':left}));}
   out['set-owning-player']=q(()=>{e.SetOwningPlayer(pc);return true;});
   const slot=q(()=>kind==='hbox'?parent.AddChildToHorizontalBox(e):kind==='overlay'?parent.AddChildToOverlay(e):parent.AddChildToCanvas(e));
   out.add=usable(slot)?short(slot):slot;out['in-parent']=q(()=>e.GetParent()===parent);
   const s=kind==='hbox'?q(()=>UHorizontalBoxSlot.Cast(slot)):kind==='overlay'?q(()=>UOverlaySlot.Cast(slot)):q(()=>UCanvasPanelSlot.Cast(slot));
   const set={};
   if(usable(s)){
    if(kind!=='canvas'){
     set.padding=q(()=>{const m=new FMargin();[m.Left,m.Top,m.Right,m.Bottom]=s0.padding;s.SetPadding(m);return true;});
     set.ha=q(()=>{s.SetHorizontalAlignment(s0.ha);return true;});set.va=q(()=>{s.SetVerticalAlignment(s0.va);return true;});
     if(kind==='hbox')set.size=q(()=>{const z=new FSlateChildSize();z.SizeRule=s0.size[0];z.Value=s0.size[1];s.SetSize(z);return true;});
     if(kind==='overlay'){set.translation=q(()=>{e.SetRenderTranslation(FVector2D.makeVector(10,0));return true;});set['translation-read']=q(()=>[r3(e.RenderTransform.Translation.X),r3(e.RenderTransform.Translation.Y)]);}
    }else{
     set.anchors=q(()=>{const a=new FAnchors();a.Minimum.X=s0.anchors[0];a.Minimum.Y=s0.anchors[1];a.Maximum.X=s0.anchors[2];a.Maximum.Y=s0.anchors[3];s.SetAnchors(a);return true;});
     set.align=q(()=>{s.SetAlignment(FVector2D.makeVector(s0.align[0],s0.align[1]));return true;});
     set.auto=q(()=>{s.SetAutoSize(s0.auto===true);return true;});
     set.size=q(()=>{s.SetSize(FVector2D.makeVector(s0.size[0],s0.size[1]));return true;});
     set.pos=q(()=>{s.SetPosition(FVector2D.makeVector(s0.pos[0],s0.pos[1]));return true;});
     set.z=q(()=>{s.SetZOrder(s0.z);return true;});
    }
   }
   out.set=set;out['entry-slot']=slotOf(e);out.desired=two(q(()=>e.GetDesiredSize()));
   out.members={portrait:usable(q(()=>e.Portrait)),'low-health':usable(q(()=>e.LowHealthBackground))};
   // the step's body call on an entry in the parent (184644, 89776-89781): omega, then read; all in this one call
   if(states.length===3){out['set-state']=q(()=>{e.SetWidgetAvatarState(ps,states[2],2);return true;});out.took=NAMES[idOf(q(()=>e.WidgetAvatarState))]||null;
    out['set-portrait']=usable(q(()=>e.Portrait))?{index:q(()=>e.Portrait.AvatarIndex),attached:q(()=>e.Portrait.bPlayerStateEventAttached)}:null;}
   out.cleanup=q(()=>{e.CleanupDisposers();return true;});
   out.remove=q(()=>{parent.RemoveChild(e);return true;});
   out['out-of-parent']=q(()=>e.GetParent()!==parent);
   if(out['out-of-parent']!==true)left.push('the trial entry in the parent');
   const after=Array.from({length:childCount(parent)||0},(_,i)=>q(()=>parent.GetChildAt(i)));
   out['children-as-before']=after.length===before.length&&after.every((x,i)=>x===before[i]);
   if(!out['children-as-before'])left.push('the parent\'s children');
   const p=q(()=>e.Portrait);
   out['portrait-attached-after']=usable(p)?q(()=>p.bPlayerStateEventAttached):null;
   // its Destruct unbinds it (191114-191117); if it did not run, the portrait's own routine (191223-191227)
   if(out['portrait-attached-after']===true)out.unbind=q(()=>{p.unbindEvents();return true;});
   out['portrait-bound-after']=usable(p)?q(()=>ps.AvatarPortraitChanged.IsBoundToObject(p)):null;
   if((usable(p)&&q(()=>p.bPlayerStateEventAttached)===true)||out['portrait-bound-after']===true)left.push('the trial entry\'s portrait bound to the player state');
   out['wrapper-slot-after']=slotOf(wr);
   if(JSON.stringify(out['wrapper-slot-after'])!==JSON.stringify(s0))left.push('the wrapper\'s slot');
  }
  else if(word==='gate'){
   // The rule of the session's install part (terms.md, part I): the step is installed only when every form its attach
   // needs was accepted alone here and the parent is of a handled class; a carrier is offered only when it was accepted
   // and put back. The rule is written to global.threeBodyHudGate, which the step reads at its install and colour words.
   const R=G.results,why=[];
   const need=(w,f,say)=>{const r=R[w];if(!r)why.push(w+' not run');else if(!f(r))why.push(w+': '+say);};
   need('n-owner',r=>r.wrapper===true,'the wrapper not the local player\'s');
   need('n-desired',r=>Array.isArray(r.wrapper)&&r.wrapper[0]>0,'no desired width');
   need('n-make',r=>r.made===true&&r['same-class']===true&&r['owning-player']===true,'no instance of the class made and owned');
   need('n-opacity',r=>r.dim===true&&r.back===true&&r.left===0,'the opacity not written and put back');
   need('n-add',r=>r.tried!==false&&typeof r.add==='string'&&r['in-parent']===true&&r['out-of-parent']===true&&r['children-as-before']===true&&r.took==='omega'&&r.left===0&&
    Object.keys(r.set||{}).every(k=>k==='translation-read'||r.set[k]===true),'the add, a slot setter, the body or the removal not as needed');
   const carriers=['shadow','image'].filter(c=>{const a=R['n-'+c],b=R['n-'+c+'-back'];return !!a&&!!b&&a.written===true&&b.left===0;});
   global.threeBodyHudGate={ok:why.length===0,why:why,carriers:carriers,parent:R['n-add']?R['n-add']['parent-class']:null,at:Date.now()};
   out.gate=global.threeBodyHudGate;out.results=Object.keys(R);
   return finish(out);
  }
  else return refuse('unknown word');
  out['left-behind']=left;
  G.results[word]={left:left.length,wrapper:out.wrapper,made:out.made,'same-class':out['same-class'],'owning-player':out['owning-player'],dim:out.dim,back:out.back,
   tried:out.tried,add:out.add,'in-parent':out['in-parent'],'out-of-parent':out['out-of-parent'],'children-as-before':out['children-as-before'],took:out.took,set:out.set,
   'parent-class':out['parent-class'],written:Array.isArray(out.portraits)?out.portraits.every(x=>x.written===true||x.back===true):undefined};
  return finish(out);
 }catch(e){return finish(Object.assign(out,{error:bad(e)}));}
})();
