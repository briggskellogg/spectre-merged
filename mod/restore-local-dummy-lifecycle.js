// Range-only connection from original damage completion to the authored dummy
// death/respawn graph. No health writes, replacement spawn timer or animation.
// Native avatar death-state propagation/presentation remains a separate gap.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 if(global.localDummyLifecycle&&global.localDummyLifecycle.controller===pc&&global.localDummyLifecycle.version===3)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(global.localDummyLifecycle)global.localDummyLifecycle.dispose();
 const state=global.localDummyLifecycle={version:3,controller:pc,active:true,deaths:0,healthEvents:0,bindingsCreated:0,errors:[]};
 const bindings=new Map();
 state.onDamage=function(dummy){
  if(!state.active||LibGameplay.GetPlayerController(GWorld,0)!==pc||LibJavascript.GetNetMode(GWorld)!==0)return 'Inactive';
  try{
   if(!dummy||!String(dummy).startsWith('[BP_Spectre_Bot_ShootingRange_Dummy_C_')||!dummy.AvatarState)return 'Unsupported target';
   state.bind(dummy);
   if(dummy.AvatarState.getHealth()>0||dummy.bIsDead)return 'No death transition';
   if(!dummy.Spawner||!dummy.Spawner.bAllowBotDeath)return 'Original spawner disallows death';
   dummy.OnDeathBP();state.deaths++;return 'Original range death graph';
  }catch(e){state.errors.push(String(e));if(state.errors.length>20)state.errors.shift();return 'Lifecycle error: '+String(e);}
 };
 state.bind=function(dummy){
  if(!state.active||!String(dummy).startsWith('[BP_Spectre_Bot_ShootingRange_Dummy_C_'))return;
  const avatar=dummy.AvatarState;
  if(!avatar||bindings.has(avatar))return;
  // The original spawner reuses this avatar/ability system across pawn respawns.
  // Its preserved attribute callback therefore covers real periodic equipment
  // damage and subsequent targets without a timer or a replacement spawn hook.
  const handle=avatar.AddCallback_AttributeChanged('Health',(value,previous)=>{
   state.healthEvents++;
   if(state.active&&value<=0&&previous>value)state.onDamage(avatar.getPawn());
  });
  bindings.set(avatar,handle);state.bindingsCreated++;
 };
 for(const dummy of LibGameplay.GetAllActorsOfClass(GWorld,BP_Spectre_Bot_ShootingRange_Dummy_C).OutActors)state.bind(dummy);
 state.dispose=function(){
  state.active=false;
  for(const [avatar,handle] of bindings)if(!UJavascriptLibrary.IsPendingKill(avatar))avatar.RemoveCallback_AttributeChanged('Health',handle);
  bindings.clear();
 };
 return JSON.stringify({installed:true,originalDummyRespawn:true,healthEventBindings:bindings.size,nativeDeathPresentationVerified:false});
})();
