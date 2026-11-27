// Unattended diagnostic only. Takes the possessed body to the range dummy the
// way the range is built to be crossed. The dummy stands behind a gate that
// stops bodies (level actor BlockingVolume5_2 on the route's sixth leg) and
// lets the puck through: on November 3 the same crossing was made by walking to
// the gate, throwing the puck through it, swapping to the body it placed, and
// walking on (logs/path-gate-v47a.txt, logs/path-dummy-v47a.txt).
// This repeats that with the original inputs only: the game's navigation route,
// the movement axes, and the DualityEquipment, Fire and UseDualitySwap actions.
// Native movement, the puck's flight and the swap do everything else.
// It takes over the view and movement while it runs, so it must never run with
// a player at the controls. Progress is kept in global.probeGate.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController,ps=pc.PlayerState,first=pc.K2_GetPawn();
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  if(global.Merged||LibJavascript.GetNetMode(GWorld)!==0||!dummy)throw Error('Original dummy range required');
  if(global.probeGate&&!global.probeGate.done)throw Error('A gate crossing is already running');
  const axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'],input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof axis!=='function'||typeof input!=='function')throw Error('Original engine input test methods unavailable');
  const route=body=>{
   const path=UNavigationSystemV1.FindPathToLocationSynchronously(GWorld,body.K2_GetActorLocation(),dummy.K2_GetActorLocation(),body,null);
   if(!path||!path.IsValid()||path.IsPartial())throw Error('No complete original navigation route');
   // PathPoints holds borrowed engine structs; copy the values before the path is collected.
   return JSON.parse(JSON.stringify(path.PathPoints)).map(q=>({X:q.X,Y:q.Y}));
  };
  const started=Date.now(),now=()=>Date.now()-started;
  const t=global.probeGate={done:false,phase:'walk',steps:[],trail:[],redeploy:[],errors:[],index:1};
  let body=first,points=route(body),timer=null,ticks=0,nextTrail=0,heldX=null,heldY=null,heldSince=0,phaseSince=0,nextRedeploy=0;
  t.points=points.length;
  const at=()=>{const v=body.K2_GetActorLocation();return [Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];};
  const step=(phase,note)=>{t.phase=phase;phaseSince=now();if(t.steps.length<40)t.steps.push({at:now(),phase,pos:at(),note:note||''});};
  const move=(x,y)=>{axis(pc,'MoveForward',x);axis(pc,'MoveRight',y);};
  const tap=(action,ms)=>{input(pc,action,0);setTimeout(()=>{try{input(pc,action,1);}catch(e){}},ms);};
  const look=(pitch,yaw)=>{const r=FRotator.makeRotator(pitch,yaw,0);body.ForceViewRotation(r);pc.SetControlRotation(r);};
  const sight=()=>{
   // What a shot from the eye to the dummy's chest meets first.
   try{
    const start=pc.PlayerCameraManager.K2_GetActorLocation(),end=dummy.K2_GetActorLocation();end.Z+=35;
    const r=LibSystem.LineTraceSingleByProfile(GWorld,start,end,'ProjectileCollision',false,[body],0,new FHitResult,false,FLinearColor.RED,FLinearColor.GREEN,0);
    return r.$&&r.OutHit.bBlockingHit?String(r.OutHit.Actor||'').slice(1,48):'nothing';
   }catch(e){return 'trace failed: '+String(e).slice(0,60);}
  };
  const stop=why=>{
   clearInterval(timer);try{move(0,0);}catch(e){}
   for(const action of ['Fire','DualityEquipment','UseDualitySwap'])try{input(pc,action,1);}catch(e){}
   t.done=true;t.why=why;t.ms=now();t.ticks=ticks;t.end=at();t.swapped=body!==first;
   try{const to=dummy.K2_GetActorLocation(),p=body.K2_GetActorLocation();t.distance=Math.round(Math.hypot(p.X-to.X,p.Y-to.Y));}catch(e){}
   t.firstMeets=sight();
   try{const record=global.localPuckFactory&&global.localPuckFactory.attempts.slice(-1)[0];if(record)t.puck={stage:record.stage,success:record.success,error:record.error,landing:record.landing&&[Math.round(record.landing.X),Math.round(record.landing.Y),Math.round(record.landing.Z)]};}catch(e){}
  };
  look(0,0);step('walk','to the gate');
  timer=setInterval(()=>{
   try{
    if(++ticks>4200){stop('time limit');return;}
    const possessed=pc.K2_GetPawn(),time=now();
    if(time>=nextTrail&&t.trail.length<140){nextTrail=time+500;const p=possessed.K2_GetActorLocation(),v=possessed.GetVelocity();t.trail.push([time,Math.round(p.X),Math.round(p.Y),Math.round(Math.hypot(v.X,v.Y)),t.phase]);}
    if(t.phase!=='walk'&&t.phase!=='walk on'&&time>=nextRedeploy&&t.redeploy.length<60){
     nextRedeploy=time+250;
     try{t.redeploy.push([time,ps.IsRedeployInProgress()?1:0,String(ps.RedeploySM.GetCurrentStateName()),String(ps.GetActiveRedeployActor()).slice(1,40)]);}catch(e){if(t.errors.length<6)t.errors.push('redeploy: '+String(e).slice(0,90));nextRedeploy=time+5000;}
    }
    if(t.phase==='walk'||t.phase==='walk on'){
     if(possessed!==body){stop('the possessed body changed while walking');return;}
     const pos=body.K2_GetActorLocation(),to=dummy.K2_GetActorLocation();
     // Stop four metres short of the dummy, on the route's last leg, with it in view.
     if(t.index>=points.length-1&&Math.hypot(to.X-pos.X,to.Y-pos.Y)<400){stop('arrived');return;}
     if(heldX===null||Math.hypot(pos.X-heldX,pos.Y-heldY)>12){heldX=pos.X;heldY=pos.Y;heldSince=time;}
     else if(time-heldSince>1200){
      // Pushing against something the navigation data does not show.
      if(t.phase==='walk on'){stop('stopped by an obstacle after the gate');return;}
      move(0,0);
      const next=points[Math.min(t.index,points.length-1)];
      t.gateYaw=Math.round(Math.atan2(next.Y-pos.Y,next.X-pos.X)*180/Math.PI);
      // The same aim the November 3 crossing used: along the route, 15 degrees below level.
      look(-15,t.gateYaw);step('aim','stopped at the gate; facing the next waypoint, 15 degrees below level');
      return;
     }
     let target=points[t.index],dx=target.X-pos.X,dy=target.Y-pos.Y;
     // A waypoint counts as reached inside 70 cm, or once it has been passed.
     const from=points[t.index-1],sx=target.X-from.X,sy=target.Y-from.Y;
     if(Math.hypot(dx,dy)<70||dx*sx+dy*sy<=0){
      if(t.index>=points.length-1){stop('end of route');return;}
      t.index++;target=points[t.index];dx=target.X-pos.X;dy=target.Y-pos.Y;
     }
     const l=Math.hypot(dx,dy)||1;move(dx/l,dy/l);
     return;
    }
    const waited=time-phaseSince;
    if(t.phase==='aim'&&waited>=500){tap('DualityEquipment',60);step('equip','puck taken out');}
    else if(t.phase==='equip'&&waited>=1100){tap('Fire',70);step('thrown','puck thrown');}
    else if(t.phase==='thrown'&&waited>=450){tap('UseDualitySwap',60);step('swap','swap requested while the puck is in flight');}
    else if(t.phase==='swap'){
     if(possessed!==first){
      body=possessed;points=route(body);t.index=1;t.pointsAfter=points.length;heldX=null;
      look(0,0);step('walk on','in the placed body');
     }else if(waited>=10000){stop('no body change within 10 s of the swap request');}
    }
   }catch(e){t.errors.push(String(e).slice(0,160));stop('error');}
  },16);
  return JSON.stringify({started:true,points:points.length,from:at()});
 }catch(e){return JSON.stringify({started:false,error:String(e)});}
})();
