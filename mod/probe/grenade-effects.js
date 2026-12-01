// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It presses the equipment keys and the left button and
// turns the view, so it must never run with a player at the controls.
//
// What it is for: the owner's report "splinter grenade effects dont work"
// (2026-11-30). It measures, for one aimed throw at a time, every piece the
// game's own script plays for a thrown grenade, so that the Splinter Grenade can
// be compared with the Swarm Grenade inside the same run:
//   - every new ability projectile: class, the explosion fields its Blueprint
//     sets (effect system, explosion sound, explosion cue tag, effect actor),
//     its explosion event (time, place, hit actor), whether the mesh is hidden
//     250 ms and 1000 ms after it, its effect components, its destruction;
//   - calls of the script's client explosion routine (JS_BaseProjectile
//     Client_OnExploded, shipping-bundle.js 67786-67791, which spawns the
//     projectile's ExplosionSystem; and the splinter child's own 68490-68493,
//     which also hides its mesh), counted by class; and of HandleBounce 67792;
//   - every effect spawn asked from script (LibFX SpawnSystemAtLocation /
//     SpawnSystemAttached, LibGameplay SpawnEmitterAtLocation / Attached /
//     SpawnDecalAtLocation): time, template, the asking object's class;
//   - the dummy's health, armour and tags before and after; the actors that
//     appeared, by class.
// Each wrapper calls the original with the same this and arguments and returns
// its result; dispose() puts every one back (or leaves it as a pass-through if
// something wrapped it again meanwhile). Its own reads are guarded.
//
// Words (global.scriptStageWord, set by the runner's script: stage):
//   install                 the instruments on (once per script context)
//   kit-soldier, kit-guardian, kit-restore
//                           write global.kitSelectConfig for the NEXT stage,
//                           which must be script:mod/probe/kit-select.js
//   throw-<where>-<slot>    where: floor (120 cm short of the dummy, on the
//                           floor) or dummy (its capsule centre); slot: primary,
//                           secondary, tertiary. Opens a window: slot key at
//                           +150 ms (released +300), aim at +900, left button
//                           (Fire and AbilityConfirm) at +1000, released +1150.
//                           Give the stage a wait of 9 s or more.
//   collect                 the last window, in full
//   report                  every window, counts only
//   dispose                 the instruments off
// Labels are lower-case and hyphenated: the engine rewrites reflected names in
// script text, string literals included (mod/probe/sound-capture.js).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'report');
 const out={word};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  const codes=s=>Array.from(s).map(c=>c.charCodeAt(0));
  if(word==='kit-soldier'){global.kitSelectConfig={match:codes('Soldier')};out.next='kit-select';return JSON.stringify(out);}
  if(word==='kit-guardian'){global.kitSelectConfig={match:codes('Guardian')};out.next='kit-select';return JSON.stringify(out);}
  if(word==='kit-restore'){global.kitSelectConfig={restore:true};out.next='kit-select';return JSON.stringify(out);}
  let g=global.grenadeEffects;
  if(word==='install'){
   if(g&&g.active){out.installed=true;out.already=true;return JSON.stringify(out);}
   g=global.grenadeEffects=install(pc);
   out.installed=true;out.wrapped=g.wrapStates;return JSON.stringify(out);
  }
  if(!g||!g.active)throw Error('Not installed');
  if(word==='dispose'){out.left=g.dispose();return JSON.stringify(out);}
  if(word==='collect'){out.window=g.windows.length?g.windows[g.windows.length-1]:null;out.errors=g.errors.slice(-10);return JSON.stringify(out);}
  if(word==='report'){out.windows=g.windows.map(w=>({label:w.label,projectiles:w.projectiles.length,exploded:w.projectiles.filter(p=>p['exploded-at']!==null).length,'client-calls':w['client-calls'],'fx-calls':w.fx.length,'dummy-before':w['dummy-before'],'dummy-after':w['dummy-after']}));out.errors=g.errors.slice(-10);return JSON.stringify(out);}
  const m=/^throw-(floor|dummy)-(primary|secondary|tertiary)$/.exec(word);
  if(m){out.window=g.throwAt(m[1],m[2]);return JSON.stringify(out);}
  throw Error('Unknown word');
 }catch(e){out.error=String(e).slice(0,200);return JSON.stringify(out);}

 function install(pc){
  const started=Date.now(),now=()=>Date.now()-started;
  const text=v=>{try{return v===null||v===undefined?null:String(v).slice(0,90);}catch(e){return '?';}};
  const short=v=>{const s=text(v);if(!s)return null;const m=/^\[([A-Za-z0-9_]+?)(_\d+)? -/.exec(s);return m?m[1]:s.slice(0,60);};
  const className=c=>{if(!c)return null;const s=String(c),m=/function\s+([A-Za-z0-9_]+)/.exec(s)||/class\s+([A-Za-z0-9_]+)/.exec(s);return m?m[1]:s.slice(0,70);};
  const g={active:true,windows:[],errors:[],wrapStates:{}};
  const fail=(label,e)=>{if(g.errors.length<40)g.errors.push(now()+' '+label+': '+String(e).slice(0,140));};
  const mark=t=>{try{if(global.soundCapture&&typeof global.soundCapture.mark==='function')global.soundCapture.mark(t);}catch(e){}};
  let win=null;
  const wrapped=[];
  const wrap=(label,holderOf,key,onCall)=>{
   let holder;try{holder=holderOf();}catch(e){g.wrapStates[label]='not reachable';return;}
   if(!holder){g.wrapStates[label]='not reachable';return;}
   let original;try{original=holder[key];}catch(e){g.wrapStates[label]='unreadable';return;}
   if(typeof original!=='function'){g.wrapStates[label]='not a function';return;}
   const own=Object.prototype.hasOwnProperty.call(holder,key);
   const descriptor=own?Object.getOwnPropertyDescriptor(holder,key):null;
   const record={label,holder,key,original,own,descriptor,on:true};
   const wrapper=function(){
    if(record.on){try{onCall(this,arguments);}catch(e){fail(label,e);}}
    return original.apply(this,arguments);
   };
   record.wrapper=wrapper;
   try{Object.defineProperty(holder,key,{value:wrapper,writable:true,configurable:true,enumerable:descriptor?descriptor.enumerable:false});wrapped.push(record);g.wrapStates[label]='wrapped';}
   catch(e){g.wrapStates[label]='could not wrap';}
  };
  const clientCall=(label)=>(self)=>{const c=short(self)||'?';if(win){win['client-calls'][label+' '+c]=(win['client-calls'][label+' '+c]||0)+1;}if(label==='base'){const r=watch.get(self);if(r)r['client-calls']++;}};
  wrap('base-client-exploded',()=>JS_BaseProjectile.prototype,'Client_OnExploded',clientCall('base'));
  wrap('splinter-client-exploded',()=>JS_Soldier_SplinterSubProjectile.prototype,'Client_OnExploded',clientCall('splinter-child'));
  wrap('base-bounce',()=>JS_BaseProjectile.prototype,'HandleBounce',(self)=>{const r=watch.get(self);if(r)r.bounces++;});
  const fxCall=(kind,tpl,ctx)=>(self,args)=>{if(!win||win.fx.length>=80)return;win.fx.push({at:now()-win.t0,kind,template:short(args[tpl])||text(args[tpl]),asker:short(args[ctx])});mark('fx-'+kind);};
  wrap('fx-system-at-location',()=>LibFX,'SpawnSystemAtLocation',fxCall('system-at',1,0));
  wrap('fx-system-attached',()=>LibFX,'SpawnSystemAttached',fxCall('system-attached',0,1));
  wrap('fx-emitter-at-location',()=>LibGameplay,'SpawnEmitterAtLocation',fxCall('emitter-at',1,0));
  wrap('fx-emitter-attached',()=>LibGameplay,'SpawnEmitterAttached',fxCall('emitter-attached',0,1));
  wrap('fx-decal-at-location',()=>LibGameplay,'SpawnDecalAtLocation',fxCall('decal-at',1,0));
  // A cue executed through the script routine (the request only: what its notify then draws is native and not
  // seen by a script wrapper; a notify actor would show in 'new-classes', the rest only in pictures).
  wrap('cue-execute',()=>LibAbilitySystem,'ExecuteGameplayCueUsingAbilitySystem',(self,args)=>{if(!win||win.fx.length>=80)return;let t=null;try{t=tagNames(args[1])[0]||null;}catch(e){}win.fx.push({at:now()-win.t0,kind:'cue-execute',template:t,asker:short(args[0]&&args[0].AvatarActor)});mark('fx-cue');});

  const list=cls=>{try{return cls?Array.from(LibGameplay.GetAllActorsOfClass(GWorld,cls).OutActors):[];}catch(e){return [];}};
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const findDummy=()=>list(pawnClass).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)))||null;
  const tagNames=value=>{const found=[];const walk=v=>{if(typeof v==='string'){if(/^[A-Z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(v)&&!found.includes(v))found.push(v);}else if(v&&typeof v==='object')for(const k of Object.keys(v))walk(v[k]);};walk(JSON.parse(JSON.stringify(value)));return found;};
  const dummyState=()=>{const d=findDummy();if(!d)return null;const r={};try{r.health=d.AvatarState.getHealth();r.armor=d.AvatarState.getArmor();}catch(e){r.error='unreadable';}try{r.tags=tagNames(d.AvatarState.GetSpectreAbilitySystemComponent().GetOwnedGameplayTags()).slice(0,20);}catch(e){}return r;};
  const fxCount=a=>{const r={};for(const [k,c] of [['niagara',()=>UNiagaraComponent],['particles',()=>UParticleSystemComponent],['decals',()=>UDecalComponent]]){try{r[k]=Array.from(a.GetComponentsByClass(c())).length;}catch(e){r[k]=null;}}return r;};
  const hidden=p=>{try{return p.Mesh?!!p.Mesh.bHiddenInGame:null;}catch(e){return null;}};
  const watch=new Map(),bindings=[];
  const fieldText=v=>{try{if(v===null||v===undefined)return null;const s=String(v);return s===''||/None/.test(s)?null:s.slice(0,90);}catch(e){return '?';}};
  const look=()=>{
   if(!win)return;
   for(const p of list(AAbilityProjectile)){
    if(watch.has(p))continue;
    if(win.projectiles.length>=16){win['projectiles-dropped']++;watch.set(p,null);continue;}
    const r={cls:short(p),at:now()-win.t0,role:null,system:null,'explode-sound':null,'cue-tag':null,effect:null,
     'exploded-at':null,where:null,'hit-actor':null,processed:null,'hidden-at-sight':hidden(p),'hidden-250':null,'hidden-1000':null,
     'fx-at-250':null,'client-calls':0,bounces:0,'destroyed-at':null};
    try{r.role=p.Role;}catch(e){}
    r.system=fieldText(p.ExplosionSystem);r['explode-sound']=fieldText(p.AkExplodeEvent);r.effect=className(p.ExplosionActorClass);
    try{const t=tagNames(p.ExplosionGameplayCueTag);r['cue-tag']=t.length?t[0]:null;}catch(e){}
    watch.set(p,r);win.projectiles.push(r);
    const w=win;
    const exploded=hit=>{try{if(r['exploded-at']!==null)return;r['exploded-at']=now()-w.t0;mark('explode-'+String(r.cls).toLowerCase().replace(/[^a-z]/g,'').slice(0,30));
     try{r.where=JSON.parse(JSON.stringify(hit.Location));}catch(e){}r['hit-actor']=short(hit.Actor);try{r.processed=!!p.bProcessedExplodeLocally;}catch(e){}
     setTimeout(()=>{try{if(!UJavascriptLibrary.IsPendingKill(p)){r['hidden-250']=hidden(p);r['fx-at-250']=fxCount(p);}}catch(e){}},250);
     setTimeout(()=>{try{if(!UJavascriptLibrary.IsPendingKill(p))r['hidden-1000']=hidden(p);}catch(e){}},1000);
    }catch(e){fail('exploded',e);}};
    const destroyed=()=>{r['destroyed-at']=now()-w.t0;};
    try{p.OnProjectileExploded.Add(exploded);p.OnDestroyed.Add(destroyed);bindings.push({p,exploded,destroyed});}catch(e){fail('bind',e);}
   }
  };
  const timer=setInterval(()=>{try{look();}catch(e){fail('look',e);}},50);
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  const LEFT=['Fire','AbilityConfirm'];
  const actions={primary:'PrimaryEquipment',secondary:'SecondaryEquipment',tertiary:'TertiaryEquipment'};
  g.throwAt=(where,slot)=>{
   if(win&&!win.closed)throw Error('A throw window is still open');
   if(typeof input!=='function')throw Error('Original engine input test methods unavailable');
   const pawn=pc.K2_GetPawn(),d=findDummy();
   if(!pawn||!d)throw Error('No body or no dummy');
   const before=new Set(list(AActor));
   win={label:where+'-'+slot,t0:now(),closed:false,steps:[],projectiles:[],'projectiles-dropped':0,'client-calls':{},fx:[],
    'dummy-before':dummyState(),'dummy-after':null,'new-classes':{},aim:null};
   g.windows.push(win);if(g.windows.length>8)g.windows.shift();
   const w=win,step=s=>w.steps.push([now()-w.t0,s]);
   mark('throw-'+where+'-'+slot);
   const later=(ms,fn)=>setTimeout(()=>{try{fn();}catch(e){fail(w.label+' at '+ms,e);}},ms);
   const action=actions[slot];
   later(150,()=>{input(pc,action,0);step('slot key pressed');});
   later(300,()=>{input(pc,action,1);step('slot key released');});
   later(900,()=>{
    const at=d.K2_GetActorLocation();let half=88;try{half=d.CapsuleComponent.GetScaledCapsuleHalfHeight();}catch(e){}
    let eye;try{eye=pawn.GetPawnViewLocation();}catch(e){const l=pawn.K2_GetActorLocation();eye=FVector.makeVector(l.X,l.Y,l.Z+64);}
    let target;
    if(where==='dummy')target=at;
    else{const dx=eye.X-at.X,dy=eye.Y-at.Y,l=Math.hypot(dx,dy)||1;target=FVector.makeVector(at.X+dx/l*120,at.Y+dy/l*120,at.Z-half);}
    const rot=LibMath.FindLookAtRotation(eye,target);
    pawn.ForceViewRotation(rot);pc.SetControlRotation(rot);
    w.aim={eye:JSON.parse(JSON.stringify(eye)),target:JSON.parse(JSON.stringify(target)),distance:Math.round(Math.hypot(eye.X-target.X,eye.Y-target.Y))};
    step('aimed');
   });
   later(1000,()=>{for(const a of LEFT)input(pc,a,0);step('left pressed');});
   later(1150,()=>{for(const a of LEFT)input(pc,a,1);step('left released');});
   later(8500,()=>{
    w['dummy-after']=dummyState();
    for(const a of list(AActor)){if(before.has(a))continue;const c=short(a)||'?';w['new-classes'][c]=(w['new-classes'][c]||0)+1;}
    w.closed=true;step('closed');
   });
   return {label:w.label,opens:true,'closes-after-ms':8500};
  };
  g.dispose=()=>{
   g.active=false;clearInterval(timer);
   for(const b of bindings){try{if(!UJavascriptLibrary.IsPendingKill(b.p)){b.p.OnProjectileExploded.Remove(b.exploded);b.p.OnDestroyed.Remove(b.destroyed);}}catch(e){}}
   const left=[];
   for(const r of wrapped.reverse()){
    r.on=false;
    try{
     if(r.holder[r.key]!==r.wrapper){left.push(r.label);continue;}
     if(r.own)Object.defineProperty(r.holder,r.key,r.descriptor);else delete r.holder[r.key];
    }catch(e){left.push(r.label);}
   }
   return left;
  };
  return g;
 }
})();
