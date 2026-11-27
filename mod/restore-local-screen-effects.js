// The original default modifier supports PostProcessSettings with no optional
// material override. Its helper otherwise appends a null blendable every frame.
// Preserve the authored settings/materials and the original modifier/blending.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 if(global.localScreenEffects)return JSON.stringify({installed:true,alreadyInstalled:true});
 const prototype=JS_PostProcessCameraModifier.prototype,original=prototype.createPostProcessMaterialDynamic;
 if(typeof original!=='function')throw Error('Original screen material helper unavailable');
 const state=global.localScreenEffects={active:true,skippedNullOverrides:0};
 const guarded=function(){
  if(state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0&&!this.PostProcessMaterial){state.skippedNullOverrides++;return;}
  return original.apply(this,arguments);
 };
 prototype.createPostProcessMaterialDynamic=guarded;
 state.dispose=function(){state.active=false;if(prototype.createPostProcessMaterialDynamic===guarded)prototype.createPostProcessMaterialDynamic=original;};
 return JSON.stringify({installed:true,originalSettingsRetained:true});
})();
