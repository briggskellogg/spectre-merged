// Three bodies: choosing the other teammate, as an experiment of a test session
// (stage 3 of tools/pending/three-body/design.md; terms in
// tools/pending/three-body/stage3/terms.md). Not part of any build; sent only by
// the unattended runner's 'script:' stage.
//
// The game keeps one stored "next body" per player: the swap goes to it, the
// puck places it (design.md F2-F6). Its own routine UpdateNextAvatarState()
// (bundle 34660; image 0x31c51d0, design.md F4) walks the player state's list of
// bodies from the place after the body in control, wrapping, and stores the
// first live one. With three bodies that is always the same one of the other
// two. This probe asks the game's own routine for the OTHER one:
//
//   choose   reads the list and, where the wanted body does not already stand
//            right after the body in control, exchanges the places of the two
//            bodies the player is not in; calls the game's
//            UpdateNextAvatarState(); and puts the list back as it was, all
//            inside this one call. Nothing but the game's own routine writes
//            the stored next body. Used twice it goes there and back. Refused unless
//            there are exactly three bodies, the body in control and the next
//            body are both in the list and are not the same body, no redeploy
//            actor is registered, no redeploy is in progress, and the player's
//            HUD store says false for both swap in progress and swap pending (a
//            value that cannot be read refuses too). A puck in hand that is not
//            yet thrown is not refused. Replies what was read before, what the
//            list read back as after each of the two writes, and what the game
//            names as next afterwards.
//   ring     calls UpdateNextAvatarState() alone: the game's own rule again.
//            Refused on the same redeploy and swap conditions as choose.
//   read     (default) reads only: the list's order by avatar id, which body is
//            in control, which is next, the redeploy state.
//   engine   reads only: the kind (typeof) of the engine's texture and render
//            target routines a later colour step would need. Calls none of them.
//
// What 'choose' writes: the player state's list of bodies, twice (changed, then
// as before), through the script engine's own property access, and whatever the
// game's routine stores. No file, no setting, no key, nothing in the game image.
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'read');
 global.scriptStageWord='';
 const out={probe:'three-body-choice',version:1,word:word,'read-only':word==='read'||word==='engine'};
 const bad=e=>'ERROR: '+String(e).slice(0,150);
 const q=f=>{try{const v=f();return v===undefined?'ERROR: undefined (no such member, or no value)':v;}catch(e){return bad(e);}};
 const text=o=>o===undefined?undefined:(o===null?null:String(o).slice(0,110));
 const finish=()=>{let s;try{s=JSON.stringify(out);}catch(e){s=JSON.stringify({probe:out.probe,word:word,error:bad(e)});}return s;};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return finish();
  }
  const ps=pc.PlayerState;
  const idsOf=states=>states.map(st=>st?st.getAvatarId():null);
  // One reading of the player's bodies. The engine objects stay in 'states' and never go into the reply.
  // The swap is not a redeploy: IsRedeployInProgress() (bundle 77787) does not cover it. The swap takes its target
  // at activation (19709) and possesses through the game's possession routine, which reads the stored next body again
  // (design.md F3, F5), so a choice in between would split the two. The game keeps the swap's state in the
  // player's HUD store (setSwapInProgress 19461/19295, setSwapPending 77822; fields 183290-183291), reached as
  // the facts probe reaches it (global.debug.MobXStore.players, row.owner). Anything but false there is a swap.
  const swapState=()=>{
   const row=Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps);
   if(!row)return {'swap-in-progress':'ERROR: no player store whose owner is the local player state','swap-pending':null};
   return {'swap-in-progress':q(()=>row.isSwapInProgress),'swap-pending':q(()=>row.isSwapPending)};
  };
  const look=()=>{
   const states=Array.from(ps.AvatarStates);
   const pawn=pc.K2_GetPawn(),next=ps.GetNextUncontrolledAvatar();
   const pawns=states.map(st=>st?st.getPawn():null);
   const r={count:states.length,ids:idsOf(states).slice(0,8),alive:pawns.slice(0,8).map(p=>p?!!p.IsAlive():null),
    'in-control-index':pawns.findIndex(p=>!!p&&p===pawn),'next-index':pawns.findIndex(p=>!!p&&p===next),
    next:text(next),'redeploy-actor':text(ps.GetActiveRedeployActor()),'redeploy-in-progress':!!ps.IsRedeployInProgress()};
   let sw;try{sw=swapState();}catch(e){sw={'swap-in-progress':bad(e),'swap-pending':null};}
   r['swap-in-progress']=sw['swap-in-progress'];r['swap-pending']=sw['swap-pending'];
   r['in-control-id']=r['in-control-index']>=0?r.ids[r['in-control-index']]:null;
   r['next-id']=r['next-index']>=0?r.ids[r['next-index']]:null;
   return {r:r,states:states};
  };
  // What forbids a write of the stored next body now (choose and ring both make the game's routine write it).
  const busy=B=>{
   const why=[];
   if(B['redeploy-actor']!==null)why.push('a redeploy actor is registered');
   if(B['redeploy-in-progress'])why.push('a redeploy is in progress');
   if(B['swap-in-progress']!==false)why.push('a swap is in progress or its state is not readable');
   if(B['swap-pending']!==false)why.push('a swap is pending or its state is not readable');
   return why;
  };
  if(word==='read'){out.now=look().r;}
  else if(word==='ring'){
   out.before=look().r;
   const why=busy(out.before);
   if(why.length){out.refused=why.join('; ');return finish();}
   out.call=q(()=>{ps.UpdateNextAvatarState();return 'called';});
   out.after=look().r;
  }
  else if(word==='choose'){
   const first=look(),B=first.r,S=first.states;
   out.before=B;
   const why=[];
   if(B.count!==3)why.push('not three bodies');
   if(B['in-control-index']<0)why.push('the body in control is not in the list');
   if(B['next-index']<0)why.push('the next body is not in the list');
   if(B['next-index']>=0&&B['next-index']===B['in-control-index'])why.push('the next body is the body in control');
   why.push(...busy(B));
   if(why.length){out.refused=why.join('; ');return finish();}
   const c=B['in-control-index'],n=B['next-index'],o=[0,1,2].find(i=>i!==c&&i!==n);
   out.asked={'in-control-index':c,'next-index':n,'other-index':o,'other-id':B.ids[o],'other-alive':B.alive[o]};
   // The game's routine takes the first live body after the one in control. So the wanted body goes to the place
   // right after it and the present next body to the place after that; where the list already stands so, it is
   // not written at all and the routine is called on the list as it is.
   const p1=(c+1)%3,p2=(c+2)%3;
   const changed=S.slice();changed[p1]=S[o];changed[p2]=S[n];
   const differs=o!==p1;
   const w={'order-before':B.ids,'order-wanted':idsOf(changed),'list-written':differs,'order-written':null,called:false,threw:null,'order-restored':null};
   try{
    if(differs){ps.AvatarStates=changed;w['order-written']=idsOf(Array.from(ps.AvatarStates));}
    ps.UpdateNextAvatarState();
    w.called=true;
   }catch(e){w.threw=bad(e);}
   finally{
    if(differs){try{ps.AvatarStates=S;w['order-restored']=idsOf(Array.from(ps.AvatarStates));}catch(e){w['order-restored']=bad(e);}}
   }
   out.write=w;
   const A=look().r;
   out.after=A;
   out['list-took-the-write']=differs?JSON.stringify(w['order-written'])===JSON.stringify(w['order-wanted']):null;
   out['order-as-before']=JSON.stringify(A.ids)===JSON.stringify(B.ids);
   out.chosen=A['next-index']===o;
   out['in-control-unchanged']=A['in-control-index']===c;
  }
  else if(word==='engine'){
   // Kinds only: nothing here is called.
   out.kinds={
    'rendering-library':q(()=>typeof UKismetRenderingLibrary),
    'import-file-as-texture':q(()=>typeof UKismetRenderingLibrary.ImportFileAsTexture2D),
    'create-render-target':q(()=>typeof UKismetRenderingLibrary.CreateRenderTarget2D),
    'begin-draw-canvas':q(()=>typeof UKismetRenderingLibrary.BeginDrawCanvasToRenderTarget),
    'end-draw-canvas':q(()=>typeof UKismetRenderingLibrary.EndDrawCanvasToRenderTarget),
    'draw-material-to-target':q(()=>typeof UKismetRenderingLibrary.DrawMaterialToRenderTarget),
    'export-render-target':q(()=>typeof UKismetRenderingLibrary.ExportRenderTarget),
    'export-texture':q(()=>typeof UKismetRenderingLibrary.ExportTexture2D),
    'material-library':q(()=>typeof UKismetMaterialLibrary),
    'create-dynamic-instance':q(()=>typeof UKismetMaterialLibrary.CreateDynamicMaterialInstance),
    'texture-class':q(()=>typeof UTexture2D),
    'render-target-class':q(()=>typeof UTextureRenderTarget2D),
    'canvas-class':q(()=>typeof UCanvas),
    'dynamic-instance-class':q(()=>typeof UMaterialInstanceDynamic),
    'set-texture-parameter':q(()=>typeof UMaterialInstanceDynamic.prototype.SetTextureParameterValue),
    'set-vector-parameter':q(()=>typeof UMaterialInstanceDynamic.prototype.SetVectorParameterValue)};
  }
  else out.error='ERROR: unknown word';
 }catch(e){out.error=bad(e);}
 return finish();
})();
