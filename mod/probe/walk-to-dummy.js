// Unattended diagnostic only. Walks the possessed body to the range dummy along
// the game's own navigation path using the original movement input; native
// movement, collision and acceleration do all the displacement. It takes over
// the view and movement while it runs, so it must never run with a player at
// the controls.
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
  const points=JSON.parse(JSON.stringify(path.PathPoints)),t=global.probeWalk={points:points.length,done:false,errors:[],index:1};
  const axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'];
  const move=(x,y)=>{axis(pc,'MoveForward',x);axis(pc,'MoveRight',y);};
  const view=FRotator.makeRotator(0,0,0);p.ForceViewRotation(view);pc.SetControlRotation(view);
  let timer=null,n=0;
  const stop=()=>{clearInterval(timer);move(0,0);t.done=true;const at=p.K2_GetActorLocation(),to=dummy.K2_GetActorLocation();t.distance=Math.round(Math.hypot(at.X-to.X,at.Y-to.Y));t.ticks=n;};
  timer=setInterval(()=>{
   try{
    if(pc.K2_GetPawn()!==p||++n>950){stop();return;}
    const pos=p.K2_GetActorLocation();let at=points[t.index],dx=at.X-pos.X,dy=at.Y-pos.Y;
    if(Math.hypot(dx,dy)<(t.index===points.length-1?260:28)){if(++t.index>=points.length){stop();return;}at=points[t.index];dx=at.X-pos.X;dy=at.Y-pos.Y;}
    const length=Math.hypot(dx,dy);move(dx/length,dy/length);
   }catch(e){t.errors.push(String(e));stop();}
  },16);
  return JSON.stringify({walking:true,points:points.length});
 }catch(e){return JSON.stringify({walking:false,error:String(e)});}
})();
