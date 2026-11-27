// Manual diagnostic only. One original engine test-input press and release;
// no OS cursor motion, custom shot/recoil implementation or recurring input.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||LibGameplay.GetCurrentLevelName(GWorld,true)!=='ShootingRange_P'||
     !pc.IsWeaponInputAllowed()||global.Merged)throw Error('Ready original Practice required');
  const key=new FKey();key.KeyName='LeftMouseButton';
  if(pc.IsInputKeyDown(key))throw Error('Physical fire key is already held');
  // Verified existing reflection contract: Context, ActionName, InputEventType.
  // Native weapon Fire is not present in the JS UI key map on this client.
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  if(typeof input!=='function')throw Error('Original engine input test method unavailable');
  const trace={started:Date.now(),released:false,error:null};global.originalFireTest=trace;
  setTimeout(()=>{try{input(pc,'Fire',1);trace.released=true;}catch(e){trace.error=String(e);}},150);
  input(pc,'Fire',0);
  return JSON.stringify({testStarted:true,releaseAfterMs:150});
 }catch(e){return JSON.stringify({testStarted:false,error:String(e),stack:String(e.stack)});}
})();
