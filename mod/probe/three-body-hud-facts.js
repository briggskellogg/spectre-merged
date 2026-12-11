// PROBE, for a test session only (three bodies, the HUD cue). Not part of any build and not a step of the range setup.
// Written and checked offline (tools/test-three-body-hud-cue.cjs), never run. Reading: tools/pending/three-body/cue-and-choice.md.
// It READS ONLY: it calls getters and the widget finder the kept step mod/restore-local-offline-ui.js uses (16, 56),
// never a routine whose name starts with Set, adds no listener, keeps no timer. What it keeps is its own record
// global.threeBodyHudFactsPages (the pages of its last 'read' reply).
//
// Words (global.scriptStageWord):
//   read     (default) the HUD elements that show the swap and the puck, as found now, each with the path by which it
//            was reached: the wrapper JS_PlayerStatusSpectreStatusWrapper (its AvatarSwitcher's active index, its two
//            status widgets: class, visibility, the body index of WidgetAvatarState, the Portrait's ShadowColor,
//            ShadowOffset, AvatarIndex, the PortraitTexture's name, whether it has a MaterialDynamic, the
//            LowHealthBackground's BrushColor), the
//            CallToActionWidget's class and visibility; the inventory widget JS_InventoryWidget (with its show/hide
//            State) and its slot-32 widget
//            InventoryPlaceSpectre (class, visibility, DisplayImage: ColorAndOpacity, render opacity, the brush's
//            resource name; DisplayName if it has one, as text; the ActionKey's KeyboardText as text;
//            PendingSwapPanel and RecallProgressWidget visibility); the body in control and the stored next body as
//            indices; the step's own state if installed. A reply over 24,000 characters is split into pages.
//   page:N   page N of the last 'read' reply (from 0).
//   keys     only the KIND (typeof) of each input routine a "choose a body" key would need, on the player controller
//            and elsewhere; it calls none of them.
// Field reads that the bundle itself does not make (Brush.ResourceObject, RenderOpacity, BrushColor, the
// visibility of a status widget) are marked as such in 'not-read-in-bundle'; a failed read is the text 'ERROR: ...'.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');
 global.scriptStageWord='';
 const PAGE=24000,NAMES=['alpha','beta','omega'];
 const out={probe:'three-body-hud-facts',version:1,word:word,'read-only':true};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const failed=v=>typeof v==='string'&&v.indexOf('ERROR: ')===0;
 const r4=v=>typeof v==='number'?Math.round(v*10000)/10000:v;
 const four=c=>{if(!c||typeof c.R!=='number')return 'ERROR: no colour';return [r4(c.R),r4(c.G),r4(c.B),r4(c.A)];};
 const name=o=>{if(o===null||o===undefined||failed(o))return o===undefined?null:o;try{const p=LibSystem.GetPathName(o);if(typeof p==='string'&&p)return p.slice(0,160);}catch(e){}return String(o).slice(0,160);};
 // The class's path, as mod/probe/match-load.js 132 reads one (name(x.GetClass())); else the object's own text without its
 // brackets (check 2026-12-10: before, a trailing ']' was kept and the object's NAME was given as its class).
 const cls=o=>{if(!o||failed(o))return o||null;const c=q(()=>LibSystem.GetPathName(o.GetClass()));
  if(typeof c==='string'&&!failed(c)&&c)return c.slice(0,160);return 'object-text: '+String(o).replace(/^\[/,'').replace(/\]$/,'').split(' ')[0].slice(0,90);};
 const text=t=>{if(!t||failed(t))return t||null;return q(()=>String(typeof t.ToString==='function'?t.ToString():t).slice(0,120));};
 const vis=w=>q(()=>w.GetVisibility());
 const finish=o=>{let s;try{s=JSON.stringify(o);}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}return s;};

 if(word.indexOf('page:')===0){
  const pages=global.threeBodyHudFactsPages,n=Number(word.slice(5));
  if(!Array.isArray(pages))return finish(Object.assign(out,{error:'ERROR: no pages: run the word read first'}));
  if(!Number.isInteger(n)||n<0||n>=pages.length)return finish(Object.assign(out,{error:'ERROR: no such page',pages:pages.length}));
  return finish(Object.assign(out,{page:n,pages:pages.length,text:pages[n]}));
 }

 const pc=q(()=>LocalRangeController);
 if(word==='keys'){
  // A name that is not defined at all reads as 'undefined' (as the typeof operator would answer for a bare name).
  const t=f=>{try{return typeof f();}catch(e){return e instanceof ReferenceError?'undefined':bad(e);}};
  const input=failed(pc)?null:q(()=>pc.PlayerInput);
  out.kinds={
   'controller-is-input-key-down':t(()=>pc.IsInputKeyDown),
   'controller-was-input-key-just-pressed':t(()=>pc.WasInputKeyJustPressed),
   'controller-was-input-key-just-released':t(()=>pc.WasInputKeyJustReleased),
   'controller-get-input-key-time-down':t(()=>pc.GetInputKeyTimeDown),
   'controller-input-component':t(()=>pc.InputComponent),
   'controller-player-input':t(()=>pc.PlayerInput),
   'player-input-get-action-mapping-info':t(()=>input.GetActionMappingInfo),
   'player-input-is-pressed':t(()=>input.IsPressed),
   'player-input-was-just-pressed':t(()=>input.WasJustPressed),
   'lib-input':t(()=>LibInput),
   'lib-input-get-key':t(()=>LibInput.GetKey),
   'lib-input-key-is-gamepad-key':t(()=>LibInput.Key_IsGamepadKey),
   'f-key':t(()=>FKey),
   'input-settings':t(()=>UInputSettings),
   'input-settings-get':t(()=>UInputSettings.GetInputSettings),
   'spectre-player-input':t(()=>USpectrePlayerInput),
   'is-player-action-held':t(()=>LibSpectreGameplay.IsPlayerActionHeld)};
  out.note='typeof only; none of these was called';
  return finish(out);
 }
 if(word!=='read')return finish(Object.assign(out,{error:'ERROR: unknown word (read, page:N, keys)'}));

 const notInBundle=[];
 const ps=failed(pc)?pc:q(()=>pc.PlayerState);
 const states=failed(ps)?[]:(q(()=>Array.from(ps.AvatarStates))||[]);
 const list=Array.isArray(states)?states:[];
 const pawns=list.map(s=>q(()=>s.getPawn()));
 const indexOfPawn=p=>{const i=pawns.findIndex(x=>!!x&&!failed(x)&&x===p);return i<0?null:i;};
 const indexOfState=s=>{const i=list.findIndex(x=>!!x&&x===s);return i<0?null:i;};
 const control=failed(pc)?pc:indexOfPawn(q(()=>pc.K2_GetPawn()));
 const next=failed(ps)?ps:indexOfPawn(q(()=>ps.GetNextUncontrolledAvatar()));
 out.bodies=list.length;out['in-control']=control;out.next=next;
 out['next-name']=typeof next==='number'?NAMES[next]||null:null;

 function widgetsOf(className,get){
  const k=q(()=>typeof get());
  if(k!=='function'&&k!=='object')return {error:'class '+className+' not reachable ('+k+')',list:[]};
  const found=q(()=>Array.from(UWidgetBlueprintLibrary.GetAllWidgetsOfClass(GWorld,[],get().GetDefaultObject().GetClass(),false).FoundWidgets));
  if(failed(found))return {error:found,list:[]};
  return {list:found.map(w=>({w,owned:q(()=>w.GetOwningPlayer())===pc}))};
 }
 function image(img,path){
  if(!img||failed(img))return {path,present:false,value:img||null};
  notInBundle.push(path+'.Brush.ResourceObject',path+'.RenderOpacity');
  return {path,present:true,class:cls(img),visibility:vis(img),'colour-and-opacity':(()=>{const c=q(()=>img.ColorAndOpacity);return failed(c)?c:four(c);})(),
   'render-opacity':q(()=>img.RenderOpacity),'brush-resource':name(q(()=>img.Brush.ResourceObject)),
   'set-colour-and-opacity':q(()=>typeof img.SetColorAndOpacity)};
 }
 // The wrapper: the portrait above the swap key (JS_PlayerStatusSpectreStatusWrapper, bundle 96588-96639).
 const wr=widgetsOf('JS_PlayerStatusSpectreStatusWrapper',()=>JS_PlayerStatusSpectreStatusWrapper);
 out.wrappers={error:wr.error||null,count:wr.list.length,items:wr.list.slice(0,4).map(({w,owned},i)=>{
  const path='GetAllWidgetsOfClass(JS_PlayerStatusSpectreStatusWrapper)['+i+']';
  const sw=q(()=>w.AvatarSwitcher);
  const status=['SpectreStatusWidget0','SpectreStatusWidget1'].map(k=>{
   const s=q(()=>w[k]),p=failed(s)?s:q(()=>s.Portrait);
   const lh=failed(s)?s:q(()=>s.LowHealthBackground);
   notInBundle.push(path+'.'+k+'.LowHealthBackground.BrushColor');
   return {path:path+'.'+k,class:cls(s),visibility:failed(s)?s:vis(s),
    'avatar-index':failed(s)?s:indexOfState(q(()=>s.WidgetAvatarState)),
    portrait:failed(p)?{present:false,value:p}:{class:cls(p),'shadow-colour':(()=>{const c=q(()=>p.ShadowColor);return failed(c)?c:four(c);})(),
     'shadow-offset':(()=>{const o=q(()=>p.ShadowOffset);return failed(o)?o:[r4(o.X),r4(o.Y)];})(),'avatar-index':q(()=>p.AvatarIndex),
     'portrait-texture':name(q(()=>p.PortraitTexture)),'set-shadow-colour':q(()=>typeof p.SetShadowColor),
     // SetShadowColor reaches the screen only through this material (bundle 191197-191202; made in update(), 191122).
     'material-dynamic':(()=>{const m=q(()=>p.MaterialDynamic);return failed(m)?m:(m?name(m):null);})(),
     'image':image(q(()=>p.PortraitImage),path+'.'+k+'.Portrait.PortraitImage')},
    'low-health-background':failed(lh)?{present:false,value:lh}:{class:cls(lh),'brush-colour':(()=>{const c=q(()=>lh.BrushColor);return failed(c)?c:four(c);})()}};
  });
  const cta=q(()=>w.CallToActionWidget);
  return {path,owned,class:cls(w),visibility:vis(w),'switcher-active-index':failed(sw)?sw:q(()=>sw.GetActiveWidgetIndex()),status,
   'call-to-action':failed(cta)?{present:false,value:cta}:{class:cls(cta),visibility:vis(cta)}};
 })};
 // The inventory: the puck icon by the puck key (JS_InventoryWidget.InventoryPlaceSpectre, bundle 92897-92898, 92920-92923).
 const iv=widgetsOf('JS_InventoryWidget',()=>JS_InventoryWidget);
 out.inventories={error:iv.error||null,count:iv.list.length,items:iv.list.slice(0,4).map(({w,owned},i)=>{
  const path='GetAllWidgetsOfClass(JS_InventoryWidget)['+i+'].InventoryPlaceSpectre';
  const slot=q(()=>w.InventoryPlaceSpectre);
  if(failed(slot)||!slot)return {path,owned,class:cls(w),visibility:vis(w),puck:{present:false,value:slot||null}};
  const dn=q(()=>slot.DisplayName),ak=q(()=>slot.ActionKey);
  const psw=q(()=>slot.PendingSwapPanel),rp=q(()=>slot.RecallProgressWidget);
  // The inventory widget fades itself out 4 s after it is shown unless a weapon with a low magazine is equipped
  // (bundle 92821-92854, 92870-92885; State of JS_AnimatedShowHideWidget, 186019: 0 Hidden, 1 Hiding, 2 Shown, 3 Showing).
  return {path,owned,class:cls(w),visibility:vis(w),'show-hide-state':q(()=>w.State),puck:{present:true,class:cls(slot),visibility:vis(slot),
   image:image(q(()=>slot.DisplayImage),path+'.DisplayImage'),
   'display-name':failed(dn)||!dn?{present:false,value:dn||null}:{class:cls(dn),visibility:vis(dn),text:text(q(()=>dn.GetText())),
    'colour-and-opacity':(()=>{const c=q(()=>dn.ColorAndOpacity.SpecifiedColor);return failed(c)?c:four(c);})()},
   'action-key':failed(ak)||!ak?{present:false,value:ak||null}:{class:cls(ak),text:text(q(()=>ak.KeyboardText.GetText())),'input-action-name':q(()=>String(ak.InputActionName))},
   'pending-swap-panel':failed(psw)||!psw?{present:false,value:psw||null}:{visibility:vis(psw)},
   'recall-progress':failed(rp)||!rp?{present:false,value:rp||null}:{visibility:vis(rp)}}};
 })};
 out['not-read-in-bundle']=Array.from(new Set(notInBundle)).slice(0,24);
 const step=global.threeBodyHudCue;
 out.step=step?q(()=>step.state()):'absent';
 const s=finish(out);
 if(s.length<=PAGE){global.threeBodyHudFactsPages=[s];return s;}
 const pages=[];for(let i=0;i<s.length;i+=PAGE)pages.push(s.slice(i,i+PAGE));
 global.threeBodyHudFactsPages=pages;
 return finish({probe:out.probe,version:1,word:word,'read-only':true,paged:true,pages:pages.length,'reply-characters':s.length,
  'in-control':control,next:next,note:'the reply is split: ask page:0 to page:'+(pages.length-1)});
})();
