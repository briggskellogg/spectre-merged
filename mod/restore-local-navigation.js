// Keep the original Leave Match confirmation. A standalone range has no online
// match-finalization service; the launcher performs ordinary local menu travel.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController'))throw new Error('Original standalone range required');
 if(global.localRangeNavigation&&global.localRangeNavigation.controller===pc)return JSON.stringify({installed:true,alreadyInstalled:true});
 const original=pc.LeaveMatch,state=global.localRangeNavigation={controller:pc,requested:false};
 pc.LeaveMatch=function(){
  if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetPlayerController(GWorld,0)!==pc)return original.apply(this,arguments);
  state.requested=true;
  if(global.localInputPreferences){global.localInputPreferences.dispose();global.localInputPreferences=null;}
  if(global.localDummyLifecycle){global.localDummyLifecycle.dispose();global.localDummyLifecycle=null;}
  if(global.localScreenEffects){global.localScreenEffects.dispose();global.localScreenEffects=null;}
  if(global.localSwapQueue){global.localSwapQueue.dispose();global.localSwapQueue=null;}
  if(global.localGrenadeFactory){global.localGrenadeFactory.dispose();global.localGrenadeFactory=null;}
  if(global.localSponsors){global.localSponsors.dispose();global.localSponsors=null;}
  if(global.localDamageFeedback){global.localDamageFeedback.dispose();global.localDamageFeedback=null;}
  if(global.localExplosionActors){global.localExplosionActors.dispose();global.localExplosionActors=null;}
  if(global.localWorldSounds){global.localWorldSounds.dispose();global.localWorldSounds=null;}
  if(global.localMoreSounds){global.localMoreSounds.dispose();global.localMoreSounds=null;}
  if(global.localBarrierSections){global.localBarrierSections.dispose();global.localBarrierSections=null;}
  if(global.localOperationSounds){global.localOperationSounds.dispose();global.localOperationSounds=null;}
  if(global.localViewerSounds){global.localViewerSounds.dispose();global.localViewerSounds=null;}
  if(global.localOperationSoundsWide){global.localOperationSoundsWide.dispose();global.localOperationSoundsWide=null;}
  if(global.localKillFeed){global.localKillFeed.dispose();global.localKillFeed=null;}
  if(global.localEnemyPresentation){global.localEnemyPresentation.dispose();global.localEnemyPresentation=null;}
  if(global.localActorMachines){global.localActorMachines.dispose();global.localActorMachines=null;}
  if(global.localBuying){global.debug._ShopEconomy.GiveWeaponToPawn=global.localBuying.originalFactory;global.localBuying=null;}
  if(global.localPuckFactory){LibDuality.SpawnRedeployDiscForPlayer=global.localPuckFactory.original;global.localPuckFactory=null;}
 };
 return JSON.stringify({installed:true});
})();
