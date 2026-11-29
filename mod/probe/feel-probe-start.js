// Diagnostic only, for unattended sessions; never part of a normal launch.
// Drives the possessed body through the original engine test-input path (no OS
// input, no custom shot, recoil, damage or movement) and records what the
// original game then does, once per frame.
//
// It must only run with nobody at the controls. The first probe session ran
// while the player was still playing: it pressed their trigger and dropped their
// aim; a later one snapped their view and walked their character. So nothing is
// sent, and the view is not touched, unless the view has been still and no
// movement key is held for the first 450 ms, and the probe stops (releasing only
// what it pressed) the moment the view is moved by hand.
//
// global.feelProbeConfig:
//   record   'aim' (default) or 'move': which columns are recorded
//   fire     'tap' | 'hold' | 'none'; shots, gapMs, holdMs
//   ads      hold aim for the firing window (or for adsHoldMs); adsToggles: N aim in/out cycles
//   sampleMs sampling interval (default 16; 1 records every rendered frame)
//   aimDummy point at the range dummy once the stillness check has passed
//   aimBone  with aimDummy: aim at this socket of the dummy's mesh (e.g. 'head') instead of its chest
//   watchSounds  note every interface sound the game's script plays (hit markers, kill sounds)
//   face     {pitch, yaw} to look along before a movement script
//   script   extra timed inputs: [{at, action, event}] or [{at, axis, value}]
//   expectViewChange  the inputs themselves change the view (swapping bodies):
//            after the stillness check, a moving view no longer stops the probe
// Collect with feel-probe-collect.js.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||global.Merged)
   throw Error('Original standalone Practice required');
  if(global.feelProbe&&global.feelProbe.running)throw Error('A feel probe is already running');
  const cfg=Object.assign({record:'aim',fire:'none',shots:3,gapMs:1500,holdMs:1500,ads:false,adsHoldMs:0,adsToggles:0,aimDummy:false,aimBone:null,watchSounds:false,face:null,script:[],durationMs:8000,sampleMs:16},global.feelProbeConfig||{});
  if(cfg.durationMs>20000)throw Error('Probe duration is limited to 20 seconds');
  if(!(cfg.sampleMs>=1&&cfg.sampleMs<=100))throw Error('sampleMs must be between 1 and 100');
  for(const step of cfg.script)if(!(step.at>=600))throw Error('Scripted inputs must start at 600 ms or later');
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'],axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'];
  if(typeof input!=='function'||typeof axis!=='function')throw Error('Original engine input test methods unavailable');
  const pawn=pc.K2_GetPawn(),ps=pc.PlayerState;
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  let dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  const norm=a=>a>180?a-360:a,r3=v=>Math.round(v*1000)/1000,r1=v=>Math.round(v*10)/10;
  const columns=cfg.record==='move'
   ?['at','frame','ctrlY','posX','posY','posZ','simX','simY','simZ','camX','camY','camZ','speed','velZ','fov','eframe']
   :['at','frame','ctrlP','ctrlY','view0P','view0Y','aim1P','aim1Y','aim2P','aim2Y','camP','camY','fov','clip','state','hp','armor','opticX','opticY','adsFrac','viewAdsFrac','weaponAdsProgress','eframe'];
  const t={running:true,started:Date.now(),cfg,rows:[],dropped:0,events:[],inputs:[],errors:[],dummy:String(dummy),weapon:String(pawn.GetPrimaryEquippedItem()),columns};
  global.feelProbe=t;
  const at=()=>Date.now()-t.started;
  const note=(list,value)=>{if(list.length<200)list.push(value);};
  const moveKeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(n=>{const k=new FKey();k.KeyName=n;return k;});
  const keyHeld=()=>moveKeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  // The engine's test input presses the bound keys, so once the probe itself has
  // sent a movement or key input the keyboard can no longer tell a player apart
  // (measured: every movement probe stopped itself 17 ms after its first input).
  // From then on only a view moved by hand counts as a player taking over.
  let ownKeys=false;
  const engineFrame=()=>{try{return Number(LibSystem.GetFrameCount());}catch(e){return null;}};
  // Delivery of the original damage and gameplay-event delegates, read-only.
  const handles=[];
  const listen=(name,owner,make)=>{try{const d=owner[name];const h=d.Add(make);handles.push(()=>d.Remove(h));}catch(e){note(t.errors,name+': '+e);}};
  // The event's label is deliberately not a name the game reflects: the game's script engine
  // rewrites such names wherever they appear in script text, string literals included (measured
  // November 27: a label spelled like the delegate came back as its "^A..." form).
  listen('DidDamage',ps,(owned,victim,info)=>{let s;try{s=JSON.stringify(info);}catch(e){s=String(e);}note(t.events,{at:at(),type:'hit-told',victim:String(victim).slice(0,60),info:String(s).slice(0,400)});});
  listen('EventReceived',ps,(tag,payload)=>{let name;try{name=String(tag.TagName);}catch(e){name=String(tag);}note(t.events,{at:at(),type:'Event',tag:name.slice(0,80)});});
  // Interface sounds the game's own script plays while the probe runs. The call is
  // passed through unchanged; the probe only notes which sound event it was.
  if(cfg.watchSounds&&typeof LibAudio!=='undefined'&&typeof LibAudio.PlayUISound==='function'){
   const original=LibAudio.PlayUISound;
   // A call with no sound event plays nothing; it is noted as 'none', not as a sound.
   // What the game's call hands back is kept beside it (a number or flag as it is, anything else as text).
   const watched=function(event){
    let entry=null;
    try{entry={at:at(),type:'UISound',event:event?String(event).slice(1,64):'none'};note(t.events,entry);}catch(e){}
    const result=original.apply(this,arguments);
    try{if(entry&&result!==undefined)entry.returned=(typeof result==='number'||typeof result==='boolean')?result:String(result).slice(0,48);}catch(e){}
    return result;
   };
   LibAudio.PlayUISound=watched;
   handles.push(()=>{if(LibAudio.PlayUISound===watched)LibAudio.PlayUISound=original;});
  }
  // How far the game's own damage handling gets on the target: each of these is
  // an original delegate the game's script itself listens to.
  if(dummy){
   const seen=name=>()=>note(t.events,{at:at(),type:name});
   try{
    // Player pawns keep health on their avatar state; only other actors have this component.
    const health=dummy.HealthComponent;
    if(health){listen('OnHandlePointDamage',health,seen('Target.OnHandlePointDamage'));listen('OnHandleOutOfHealth',health,seen('Target.OnHandleOutOfHealth'));}
   }catch(e){note(t.errors,'HealthComponent: '+e);}
   listen('OnTakeAnyDamage',dummy,seen('Target.OnTakeAnyDamage'));
   listen('OnPawnDeath',dummy,seen('Target.OnPawnDeath'));
  }
  const ctrl=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
  const start=ctrl();let base=null,last='';
  const moved=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
  const get=f=>{try{const v=f();return typeof v==='number'?r3(v):(typeof v==='boolean'?(v?1:0):v);}catch(e){return null;}};
  const rot=f=>{try{const r=f();return [r3(norm(r.Pitch)),r3(norm(r.Yaw))];}catch(e){return [null,null];}};
  const vec=f=>{try{const v=f();return [r1(v.X),r1(v.Y),r1(v.Z)];}catch(e){return [null,null,null];}};
  const sample=()=>{
   try{
    const p=pc.K2_GetPawn(),c=ctrl();
    // Hands on the controls: stop at once, releasing every test input.
    if(base&&!cfg.expectViewChange&&(moved(c,base,0.08)||(!ownKeys&&keyHeld()))){t.stop('player-input-detected');return;}
    let row;
    if(cfg.record==='move'){
     const velocity=(()=>{try{const v=p.GetVelocity();return [r1(Math.hypot(v.X,v.Y)),r1(v.Z)];}catch(e){return [null,null];}})();
     row=[r3(c[1])].concat(vec(()=>p.K2_GetActorLocation()),vec(()=>p.SpectreMovement.GetMovementStateLocation()),vec(()=>pc.PlayerCameraManager.K2_GetActorLocation()),velocity,[get(()=>pc.PlayerCameraManager.GetFOVAngle())]);
    }else{
     const w=ASpectreWeapon.Cast(p.GetPrimaryEquippedItem());
     const optic=(()=>{try{const o=p.GetScreenSpaceOpticOffsets();return [Math.round(o.X*1e5)/1e5,Math.round(o.Y*1e5)/1e5];}catch(e){return [null,null];}})();
     let hp=null,armor=null;
     if(dummy){try{hp=r3(dummy.AvatarState.getHealth());armor=r3(dummy.AvatarState.getArmor());}catch(e){dummy=null;note(t.events,{at:at(),type:'DummyGone'});}}
     row=[r3(c[0]),r3(c[1])].concat(rot(()=>p.GetWeaponAimRotation(0)),rot(()=>p.GetWeaponAimRotation(1)),rot(()=>p.GetWeaponAimRotation(2)),
      rot(()=>pc.PlayerCameraManager.K2_GetActorRotation()),[get(()=>pc.PlayerCameraManager.GetFOVAngle()),w?get(()=>w.GetCurrentAmmoInClip()):null,w?get(()=>w.GetCurrentState()):null,hp,armor],optic,
      [get(()=>p.GetADSFrac()),get(()=>p.GetViewStateADSFrac()),w?get(()=>w.GetOwnerViewStateADSProgress()):null]);
    }
    const key=row.join(',');
    // Collected in pages (feel-probe-collect.js), so the limit is memory, not one reply.
    if(key!==last){last=key;if(t.rows.length<2400)t.rows.push([at(),LibFixedTick.GetCurrentFrame(GWorld)].concat(row,[engineFrame()]));else t.dropped++;}
   }catch(e){note(t.errors,'sample: '+e);}
  };
  const timers=[],axes=new Set();
  const schedule=(when,fn)=>timers.push(setTimeout(()=>{if(!t.running)return;try{fn();}catch(e){note(t.errors,String(e));}},when));
  const press=(action,event,when)=>schedule(when,()=>{if(action!=='Fire'&&action!=='AltFire')ownKeys=true;input(pc,action,event);note(t.inputs,{at:at(),action,event});if(global.soundCapture)try{global.soundCapture.mark('in '+action+(event===0?' down':' up'));}catch(e){}
   // Two pictures after each shot, when mod/probe/screen-shot.js is following.
   if(action==='Fire'&&event===0&&global.screenShots&&global.screenShots.follow)for(const wait of [60,200])setTimeout(()=>{try{global.screenShots.take('fire +'+wait);}catch(e){}},wait);});
  const push=(name,value,when)=>schedule(when,()=>{ownKeys=true;axis(pc,name,value);axes.add(name);note(t.inputs,{at:at(),axis:name,value});if(global.soundCapture)try{global.soundCapture.mark('axis '+name+' '+value);}catch(e){}});
  let fireEnd=500;
  if(cfg.ads)press('AltFire',0,600);
  const fireFrom=cfg.ads?1300:700;
  if(cfg.adsToggles){
   // Repeated aim in/out to look for intermittent transitions.
   for(let i=0;i<cfg.adsToggles;i++){press('AltFire',0,700+i*1000);press('AltFire',1,700+i*1000+550);}
   fireEnd=700+cfg.adsToggles*1000;
  }else if(cfg.fire==='hold'){press('Fire',0,fireFrom);press('Fire',1,fireFrom+cfg.holdMs);fireEnd=fireFrom+cfg.holdMs;}
  else if(cfg.fire==='tap')for(let i=0;i<cfg.shots;i++){press('Fire',0,fireFrom+i*cfg.gapMs);press('Fire',1,fireFrom+80+i*cfg.gapMs);fireEnd=fireFrom+80+i*cfg.gapMs;}
  if(cfg.ads){
   const release=Math.min(cfg.durationMs-900,cfg.adsHoldMs?600+cfg.adsHoldMs:fireEnd+1200);
   press('AltFire',1,release);
   // If aiming is set to toggle, the release leaves the sights up: toggle back.
   const fov0=pc.PlayerCameraManager.GetFOVAngle();
   schedule(release+500,()=>{if(pc.PlayerCameraManager.GetFOVAngle()<fov0-1){input(pc,'AltFire',0);note(t.inputs,{at:at(),action:'AltFire',event:0,toggleBack:true});setTimeout(()=>{try{input(pc,'AltFire',1);}catch(e){}},90);}});
  }
  for(const step of cfg.script){if(step.axis)push(step.axis,step.value,step.at);else press(step.action,step.event,step.at);}
  const interval=setInterval(sample,cfg.sampleMs);
  t.stop=function(reason){
   if(!t.running)return;t.running=false;t.stopReason=reason;t.ended=at();
   clearInterval(interval);timers.forEach(clearTimeout);
   // Never leave a test input held; only release what this probe pressed.
   axes.forEach(name=>{try{axis(pc,name,0);}catch(e){}});
   new Set(t.inputs.filter(i=>i.event===0).map(i=>i.action)).forEach(a=>{try{input(pc,a,1);}catch(e){}});
   handles.forEach(h=>{try{h();}catch(e){}});
  };
  // Nothing is sent, and the view is not touched, before this check passes.
  timers.push(setTimeout(()=>{
   if(moved(ctrl(),start,0.02)||keyHeld()){t.stop('player-active-before-start');return;}
   const p=pc.K2_GetPawn();
   let look=null;
   if(cfg.aimDummy&&dummy){
    const target=dummy.K2_GetActorLocation(),eye=pc.PlayerCameraManager.K2_GetActorLocation();target.Z+=35;
    if(cfg.aimBone){
     // The socket's position is a borrowed engine value: copy the numbers out.
     try{const s=JSON.parse(JSON.stringify(dummy.Mesh.GetSocketLocation(cfg.aimBone)));target.X=s.X;target.Y=s.Y;target.Z=s.Z+(cfg.aimBone==='head'?5:0);t.aimedAt=cfg.aimBone;}
     catch(e){note(t.errors,'aimBone: '+e);}
    }
    const dx=target.X-eye.X,dy=target.Y-eye.Y,dz=target.Z-eye.Z;
    look=FRotator.makeRotator(Math.atan2(dz,Math.hypot(dx,dy))*180/Math.PI,Math.atan2(dy,dx)*180/Math.PI,0);
    t.dummyDistance=Math.round(Math.hypot(dx,dy));
   }else if(cfg.face){look=FRotator.makeRotator(cfg.face.pitch||0,cfg.face.yaw||0,0);}
   if(look){p.ForceViewRotation(look);pc.SetControlRotation(look);}
   base=ctrl();
  },450));
  setTimeout(()=>t.stop('duration'),cfg.durationMs);
  sample();
  return JSON.stringify({started:true,cfg,dummy:t.dummy,weapon:t.weapon});
 }catch(e){
  if(global.feelProbe&&global.feelProbe.running&&!global.feelProbe.stop)global.feelProbe.running=false;
  return JSON.stringify({started:false,error:String(e),stack:String(e.stack).slice(0,400)});
 }
})();
