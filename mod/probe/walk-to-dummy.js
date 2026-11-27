// Unattended diagnostic only. Walks the possessed body to the range dummy along
// the game's own navigation path using the original movement input; native
// movement, collision and acceleration do all the displacement. It takes over
// the view and movement while it runs, so it must never run with a player at
// the controls. Progress is kept in global.probeWalk: a trail of
// [ms, x, y, speed] twice a second shows where the time went.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController,p=pc.K2_GetPawn();
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  if(global.Merged||LibJavascript.GetNetMode(GWorld)!==0||!dummy)throw Error('Original dummy range required');
  const path=UNavigationSystemV1.FindPathToLocationSynchronously(GWorld,p.K2_GetActorLocation(),dummy.K2_GetActorLocation(),p,null);
  if(!path||!path.IsValid()||path.IsPartial())throw Error('No complete original navigation route');
  // PathPoints holds borrowed engine structs; copy the values before the path is collected.
  const points=JSON.parse(JSON.stringify(path.PathPoints)).map(q=>({X:q.X,Y:q.Y}));
  let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].X-points[i-1].X,points[i].Y-points[i-1].Y);
  const started=Date.now(),t=global.probeWalk={points:points.length,pathLength:Math.round(length),done:false,errors:[],index:1,trail:[]};
  const axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'],input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  const move=(x,y)=>{axis(pc,'MoveForward',x);axis(pc,'MoveRight',y);};
  const view=FRotator.makeRotator(0,0,0);p.ForceViewRotation(view);pc.SetControlRotation(view);
  let timer=null,n=0,nextTrail=0,heldX=null,heldY=null,heldSince=0,nextTry=0;
  t.jumps=0;t.crouches=0;
  const stop=why=>{clearInterval(timer);move(0,0);t.done=true;t.why=why;const at=p.K2_GetActorLocation(),to=dummy.K2_GetActorLocation();t.distance=Math.round(Math.hypot(at.X-to.X,at.Y-to.Y));t.ticks=n;t.ms=Date.now()-started;};
  timer=setInterval(()=>{
   try{
    if(pc.K2_GetPawn()!==p){stop('pawn changed');return;}
    if(++n>2600){stop('time limit');return;}
    const pos=p.K2_GetActorLocation(),now=Date.now()-started;
    if(now>=nextTrail&&t.trail.length<90){nextTrail=now+500;const v=p.GetVelocity();t.trail.push([now,Math.round(pos.X),Math.round(pos.Y),Math.round(Math.hypot(v.X,v.Y))]);}
    // Not moving for 600 ms while pushing: the route crosses something the
    // navigation data does not show. Jump as a player would; every third try, crouch.
    if(heldX===null||Math.hypot(pos.X-heldX,pos.Y-heldY)>12){heldX=pos.X;heldY=pos.Y;heldSince=now;}
    else if(now-heldSince>600&&now>=nextTry){
     nextTry=now+900;
     if((t.jumps+t.crouches)%3===2){t.crouches++;input(pc,'UseCrouchHold',0);setTimeout(()=>{try{input(pc,'UseCrouchHold',1);}catch(e){}},800);}
     else{t.jumps++;input(pc,'Jump',0);setTimeout(()=>{try{input(pc,'Jump',1);}catch(e){}},120);}
    }
    // Stop four metres short of the dummy, on the route's last leg, with it in view.
    const to=dummy.K2_GetActorLocation();
    if(t.index>=points.length-1&&Math.hypot(to.X-pos.X,to.Y-pos.Y)<400){stop('arrived');return;}
    let at=points[t.index],dx=at.X-pos.X,dy=at.Y-pos.Y;
    // A waypoint counts as reached inside 70 cm, or once it has been passed: a body
    // moving at speed otherwise circles a tight radius instead of going on.
    const from=points[t.index-1],sx=at.X-from.X,sy=at.Y-from.Y;
    if(Math.hypot(dx,dy)<70||dx*sx+dy*sy<=0){
     if(t.index>=points.length-1){stop('end of route');return;}
     t.index++;at=points[t.index];dx=at.X-pos.X;dy=at.Y-pos.Y;
    }
    const l=Math.hypot(dx,dy)||1;move(dx/l,dy/l);
   }catch(e){t.errors.push(String(e));stop('error');}
  },16);
  return JSON.stringify({walking:true,points:points.length,pathLength:t.pathLength});
 }catch(e){return JSON.stringify({walking:false,error:String(e)});}
})();
