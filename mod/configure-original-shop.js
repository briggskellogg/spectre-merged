// The standalone game mode has no Pragma game-server subsystem. Its original
// GetShopData consequently selects V2 while the local HUD selects V3. Select
// the same original catalog as the HUD and use the existing SetShopData path.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(LocalRangeController).includes('ShootingRangeController'))
     throw new Error('Original standalone range required');
 const gm=LibGameplay.GetGameMode(GWorld),gs=LibGameplay.GetGameState(GWorld);
 const freeform=LibScript.GET_FEATURE_FLAG('BuyMenuV3',true);
 const data=freeform?gm.ShopData:gm.ShopDataV2;
 if(!data)throw new Error('Original shop catalog is unavailable');
 gs.SetShopData(data);
 // RepNotify is not delivered by a network connection in this standalone world.
 gs.OnShopDataReceived.Broadcast();
 return JSON.stringify({configured:true,freeform,catalog:String(data),offers:gs.GetShopItemsForPlayer(LocalRangeController.PlayerState).length,
     menuReady:global.debug.MobXStore.buyMenu.bStoreDataReady});
})();
