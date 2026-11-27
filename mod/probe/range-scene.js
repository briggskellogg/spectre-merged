// Unattended diagnostic only, read-only. Where things are in the range and what
// stands between the player and the dummy: positions of the possessed body, the
// dummy, the tutorial door the project closes, the training targets and every
// pawn; the game's own navigation route to the dummy; and, from the player and
// from each point of that route, whether a shot at the dummy's chest would be
// blocked and by what (the projectile collision profile the game itself uses).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const out={errors:[]};
 const read=(k,f)=>{try{out[k]=f();}catch(e){out.errors.push(k+': '+String(e).slice(0,110));}};
 const pc=LocalRangeController,p=pc.K2_GetPawn();
 const loc=a=>{const v=a.K2_GetActorLocation();return [Math.round(v.X),Math.round(v.Y),Math.round(v.Z)];};
 const all=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AActor).OutActors);
 const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
 const pawns=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors);
 const dummy=pawns.find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
 read('pawn',()=>loc(p));
 read('dummy',()=>loc(dummy));
 read('door',()=>all.filter(a=>String(a).startsWith('[BP_Tutorial_Door -')).map(a=>({at:loc(a),closed:a.IsDoorClosed()})));
 read('portal',()=>all.filter(a=>String(a).startsWith('[BP_Tutorial_Waypoint_2 -')).map(loc));
 read('targets',()=>all.filter(a=>/BP_ShootingRange_Target/.test(String(a))).slice(0,14).map(a=>[String(a).slice(1,38)].concat(loc(a))));
 read('pawns',()=>pawns.map(a=>[String(a).slice(1,46)].concat(loc(a))));
 // A shot from an eye at this point to the dummy's chest.
 const see=(x,y,eyeZ)=>{
  const start=new FVector();start.X=x;start.Y=y;start.Z=eyeZ;
  const end=dummy.K2_GetActorLocation();end.Z+=35;
  const r=LibSystem.LineTraceSingleByProfile(GWorld,start,end,'ProjectileCollision',false,[p],0,new FHitResult,false,FLinearColor.RED,FLinearColor.GREEN,0);
  let actor='';try{actor=String(r.OutHit.Actor||'');}catch(e){actor='?';}
  return {hit:!!(r.$&&r.OutHit.bBlockingHit),distance:Math.round(r.OutHit.Distance),actor:actor.slice(0,56),reachesDummy:/Dummy/.test(actor)};
 };
 read('seeFromHere',()=>{const at=loc(p);return see(at[0],at[1],at[2]+64);});
 // What a body walking a leg of the route would run into, at chest height (the pawn collision profile).
 const walk=(a,b)=>{
  const start=new FVector();start.X=a.X;start.Y=a.Y;start.Z=a.Z+90;
  const end=new FVector();end.X=b.X;end.Y=b.Y;end.Z=b.Z+90;
  const r=LibSystem.LineTraceSingleByProfile(GWorld,start,end,'Pawn',false,[p],0,new FHitResult,false,FLinearColor.RED,FLinearColor.GREEN,0);
  let actor='';try{actor=String(r.OutHit.Actor||'');}catch(e){actor='?';}
  return {blocked:!!(r.$&&r.OutHit.bBlockingHit),after:Math.round(r.OutHit.Distance),by:actor.slice(0,64)};
 };
 read('walls',()=>all.filter(a=>/SplineCollisionWall/.test(String(a))).slice(0,16).map(a=>[String(a).slice(1,30)].concat(loc(a),[a.GetActorEnableCollision()])));
 read('path',()=>{
  const path=UNavigationSystemV1.FindPathToLocationSynchronously(GWorld,p.K2_GetActorLocation(),dummy.K2_GetActorLocation(),p,null);
  const points=JSON.parse(JSON.stringify(path.PathPoints));
  out.legs=points.slice(1).map((q,i)=>{try{return walk(points[i],q);}catch(e){return {error:String(e).slice(0,90)};}});
  return {partial:path.IsPartial(),points:points.map(q=>{
   const at=[Math.round(q.X),Math.round(q.Y),Math.round(q.Z)];
   let view;try{view=see(q.X,q.Y,q.Z+150);}catch(e){view={error:String(e).slice(0,90)};}
   return {at,see:view};
  })};
 });
 return JSON.stringify(out);
})();
