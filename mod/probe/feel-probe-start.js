// Diagnostic only, started by hand; never part of a normal launch.
// Fires through the original engine test-input path (no OS input, no custom
// shot, recoil or damage) and records what the original game then does:
// view/aim rotation per frame, ammunition, field of view, weapon state, target
// health, and the damage/gameplay events delivered to the local player state.
//
// It must only run with nobody at the controls. The first v51 probe session ran
// while the player was still playing: it pressed their trigger and dropped their
// aim. So the probe now waits, sends nothing if the view moved or a movement key
// is down, and stops (releasing its inputs) the moment the view is moved by hand.
//
// Configure with global.feelProbeConfig; collect with feel-probe-collect.js.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||global.Merged)
   throw Error('Original standalone Practice required');
  if(global.feelProbe&&global.feelProbe.running)throw Error('A feel probe is already running');
  const cfg=Object.assign({fire:'tap',shots:3,gapMs:1500,holdMs:1500,ads:false,adsToggles:0,aimDummy:false,durationMs:8000,authority:[]},global.feelProbeConfig||{});
  if(cfg.durationMs>20000)throw Error('Probe duration is limited to 20 seconds');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('Original engine input test method unavailable');
  const pawn=pc.K2_GetPawn(),ps=pc.PlayerState;
  let dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  const norm=a=>a>180?a-360:a,r3=v=>Math.round(v*1000)/1000;
  const t={running:true,started:Date.now(),cfg,rows:[],events:[],inputs:[],errors:[],dummy:String(dummy),weapon:String(pawn.GetPrimaryEquippedItem()),
   columns:['at','frame','ctrlP','ctrlY','view0P','view0Y','aim1P','aim1Y','aim2P','aim2Y','camP','camY','fov','clip','state','hp','armor','opticX','opticY']};
  global.feelProbe=t;
  const at=()=>Date.now()-t.started;
  const note=(list,value)=>{if(list.length<200)list.push(value);};
  const moveKeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyHeld=()=>moveKeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  if(cfg.aimDummy){
   if(!dummy)throw Error('No original dummy to aim at');
   const target=dummy.K2_GetActorLocation(),eye=pc.PlayerCameraManager.K2_GetActorLocation();target.Z+=35;
   const dx=target.X-eye.X,dy=target.Y-eye.Y,dz=target.Z-eye.Z;
   const aim=FRotator.makeRotator(Math.atan2(dz,Math.sqrt(dx*dx+dy*dy))*180/Math.PI,Math.atan2(dy,dx)*180/Math.PI,0);
   pawn.ForceViewRotation(aim);pc.SetControlRotation(aim);
  }
  // Delivery of the original damage and gameplay-event delegates, read-only.
  const handles=[];
  const listen=(name,owner,make)=>{try{const d=owner[name];const h=d.Add(make);handles.push(()=>d.Remove(h));}catch(e){note(t.errors,name+': '+e);}};
  listen('DidDamage',ps,(owned,victim,info)=>{let s;try{s=JSON.stringify(info);}catch(e){s=String(e);}note(t.events,{at:at(),type:'DidDamage',victim:String(victim).slice(0,60),info:String(s).slice(0,400)});});
  listen('EventReceived',ps,(tag,payload)=>{let name;try{name=String(tag.TagName);}catch(e){name=String(tag);}note(t.events,{at:at(),type:'Event',tag:name.slice(0,80)});});
  const ctrl=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
  const start=ctrl();let base=null,last='';
  const moved=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
  const sample=()=>{
   try{
    const p=pc.K2_GetPawn(),w=ASpectreWeapon.Cast(p.GetPrimaryEquippedItem()),c=ctrl();
    // Hands on the controls: stop at once, releasing every test input.
    if(base&&(moved(c,base,0.08)||keyHeld())){t.stop('player-input-detected');return;}
    const get=f=>{try{const v=f();return typeof v==='number'?r3(v):v;}catch(e){return null;}};
    const rot=f=>{try{const r=f();return [r3(norm(r.Pitch)),r3(norm(r.Yaw))];}catch(e){return [null,null];}};
    const optic=(()=>{try{const o=p.GetScreenSpaceOpticOffsets();return [Math.round(o.X*1e5)/1e5,Math.round(o.Y*1e5)/1e5];}catch(e){return [null,null];}})();
    let hp=null,armor=null;
    if(dummy){try{hp=r3(dummy.AvatarState.getHealth());armor=r3(dummy.AvatarState.getArmor());}catch(e){dummy=null;note(t.events,{at:at(),type:'DummyGone'});}}
    const row=[r3(c[0]),r3(c[1])].concat(rot(()=>p.GetWeaponAimRotation(0)),rot(()=>p.GetWeaponAimRotation(1)),rot(()=>p.GetWeaponAimRotation(2)),
     rot(()=>pc.PlayerCameraManager.K2_GetActorRotation()),[get(()=>pc.PlayerCameraManager.GetFOVAngle()),w?get(()=>w.GetCurrentAmmoInClip()):null,w?get(()=>w.GetCurrentState()):null,hp,armor],optic);
    const key=row.join(',');
    if(key!==last){last=key;if(t.rows.length<330)t.rows.push([at(),LibFixedTick.GetCurrentFrame(GWorld)].concat(row));}
   }catch(e){note(t.errors,'sample: '+e);}
  };
  const timers=[],restores=[];
  const send=(action,event,when)=>timers.push(setTimeout(()=>{
   if(!t.running)return;
   try{
    // Experiment: let server calls made during this shot run as the authority.
    if(action==='Fire'&&event===0)for(const who of cfg.authority){
     const actor=who==='controller'?pc:who==='pawn'?pc.K2_GetPawn():null;if(!actor)continue;
     const before=actor.Role;actor.Role=3;const restore=()=>{actor.Role=before;};restores.push(restore);
     timers.push(setTimeout(restore,300));note(t.inputs,{at:at(),authority:who,roleBefore:before});
    }
    input(pc,action,event);note(t.inputs,{at:at(),action,event});
   }catch(e){note(t.errors,action+': '+e);}
  },when));
  let fireEnd=500;
  if(cfg.ads)send('AltFire',0,600);
  const fireFrom=cfg.ads?1300:700;
  if(cfg.adsToggles){
   // Repeated aim in/out to look for intermittent transitions.
   for(let i=0;i<cfg.adsToggles;i++){send('AltFire',0,700+i*900);send('AltFire',1,700+i*900+500);}
   fireEnd=700+cfg.adsToggles*900;
  }else if(cfg.fire==='hold'){send('Fire',0,fireFrom);send('Fire',1,fireFrom+cfg.holdMs);fireEnd=fireFrom+cfg.holdMs;}
  else if(cfg.fire==='tap')for(let i=0;i<cfg.shots;i++){send('Fire',0,fireFrom+i*cfg.gapMs);send('Fire',1,fireFrom+80+i*cfg.gapMs);fireEnd=fireFrom+80+i*cfg.gapMs;}
  if(cfg.ads){
   const release=Math.min(cfg.durationMs-900,fireEnd+1200);
   send('AltFire',1,release);
   // If aiming is set to toggle, the release leaves the sights up: toggle back.
   const fov0=pc.PlayerCameraManager.GetFOVAngle();
   timers.push(setTimeout(()=>{try{if(t.running&&pc.PlayerCameraManager.GetFOVAngle()<fov0-1){input(pc,'AltFire',0);note(t.inputs,{at:at(),action:'AltFire',event:0,toggleBack:true});setTimeout(()=>{try{input(pc,'AltFire',1);}catch(e){}},90);}}catch(e){note(t.errors,'toggle-back: '+e);}},release+500));
  }
  const interval=setInterval(sample,16);
  t.stop=function(reason){
   if(!t.running)return;t.running=false;t.stopReason=reason;t.ended=at();
   clearInterval(interval);timers.forEach(clearTimeout);
   restores.forEach(r=>{try{r();}catch(e){}});
   // Never leave a test input held; only release what this probe pressed.
   const pressed=new Set(t.inputs.filter(i=>i.event===0).map(i=>i.action));
   pressed.forEach(a=>{try{input(pc,a,1);}catch(e){}});
   handles.forEach(h=>{try{h();}catch(e){}});
  };
  // Nothing is sent before this check passes (first input is at 600 ms or later).
  timers.push(setTimeout(()=>{
   const now=ctrl();
   if(moved(now,start,0.02)||keyHeld()){t.stop('player-active-before-start');return;}
   base=now;
  },450));
  setTimeout(()=>t.stop('duration'),cfg.durationMs);
  sample();
  return JSON.stringify({started:true,cfg,dummy:t.dummy,weapon:t.weapon});
 }catch(e){return JSON.stringify({started:false,error:String(e),stack:String(e.stack).slice(0,400)});}
})();
