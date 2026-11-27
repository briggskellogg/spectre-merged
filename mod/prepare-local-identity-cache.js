// Construct the original engine cache owner without attaching a network/replay
// driver, creating sockets, connecting, recording, or assigning artificial IDs.
// The bridge lends its cache only to the original synchronous overlap sort.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(LocalRangeController).includes('ShootingRangeController')||GWorld.NetDriver||GWorld.DemoNetDriver)throw new Error('Original standalone range required');
 if(!global.localOriginalIdentityCache)global.localOriginalIdentityCache={world:GWorld,driver:new UDemoNetDriver(GWorld)};
 const state=global.localOriginalIdentityCache;
 if(state.world!==GWorld||!state.driver||UJavascriptLibrary.IsPendingKill(state.driver))throw new Error('Original cache owner is stale');
 return JSON.stringify({prepared:true,driver:String(state.driver),standalone:LibJavascript.GetNetMode(GWorld)===0});
})();
