// Read-only. Reports what decides how a shot is processed in this world:
// whether the game state says shots are client-authoritative, and the network
// role of every actor on the path from trigger to damage. Roles: 1 simulated,
// 2 autonomous (client-like), 3 authority (server-like).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const out={errors:{}};
 const read=(k,f)=>{try{out[k]=f();}catch(e){out.errors[k]=String(e).slice(0,120);}};
 const pc=LocalRangeController,pawn=pc.K2_GetPawn(),gs=LibGameplay.GetGameState(GWorld);
 const who=a=>a?{name:String(a).slice(0,70),role:a.Role,remoteRole:a.RemoteRole}:null;
 read('netMode',()=>LibJavascript.GetNetMode(GWorld));
 read('clientAuthoritative',()=>gs.IsGameClientAuthoritative());
 read('gameState',()=>who(gs));
 read('gameMode',()=>who(LibGameplay.GetGameMode(GWorld)));
 read('controller',()=>who(pc));
 read('playerState',()=>who(pc.PlayerState));
 read('pawns',()=>Array.from(pc.PlayerState.getAvatarPawns()).map(p=>({pawn:who(p),possessed:p===pawn,avatarState:who(p.AvatarState),item:who(p.GetPrimaryEquippedItem()),fixedTickAuthority:p.HasFixedTickAuthority(),localControl:p.IsLocallyControlled()})));
 read('dummy',()=>{const d=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  return d?{actor:who(d),avatarState:who(d.AvatarState),health:d.AvatarState.getHealth(),armor:d.AvatarState.getArmor(),alive:d.IsAlive()}:null;});
 read('recoilBehavior',()=>pawn.GetRecoilBehavior());
 read('frame',()=>LibFixedTick.GetCurrentFrame(GWorld));
 read('worldTime',()=>LibGameplay.GetTimeSeconds(GWorld));
 return JSON.stringify(out);
})();
