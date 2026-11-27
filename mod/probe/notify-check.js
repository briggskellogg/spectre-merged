// Unattended diagnostic only; never part of a build and never run in a session a
// player can touch. It sends the game's own "you did damage" notification to the
// local player state once for each combination of the four fields the game's
// script reads, then calls the game's own kill handler once. A feel probe
// recording around it (watchSounds) shows what the receiving end does with
// each: which notifications arrive and which sound events the game asks for.
// This separates "the game's receiving end works here" from "the stand-in for
// the server's sender works", so one run answers both.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController,ps=pc.PlayerState,pawn=pc.K2_GetPawn();
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(global.localDamageFeedback&&global.localDamageFeedback.active)throw Error('Remove the damage feedback adapter first');
  if(global.probeNotify&&!global.probeNotify.done)throw Error('A notification check is already running');
  const pawnClass=typeof ASpectrePlayerPawn!=='undefined'?ASpectrePlayerPawn:AActor;
  const dummy=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,pawnClass).OutActors).find(a=>/BP_Spectre_Bot_ShootingRange_Dummy_C_/.test(String(a)));
  if(!dummy)throw Error('No range dummy');
  const owned=pawn.AvatarState,victim=dummy.AvatarState,victimState=victim.GetOwningPlayerState();
  const t=global.probeNotify={started:Date.now(),done:false,steps:[],errors:[]};
  const cases=[
   ['armour hit',{ArmorDamage:-17}],
   ['armour break',{ArmorDamage:-16,bDidBreakArmor:true}],
   ['no armour',{}],
   ['headshot',{ArmorDamage:-48,bHeadShot:true}],
   ['kill shot',{bKillShot:true}],
  ];
  const send=(label,values)=>{
   try{
    const info=new FNotifyDidDamageInfo();
    for(const key of Object.keys(values))info[key]=values[key];
    ps.ClientNotifyDidDamage(owned,victim,info);
    t.steps.push({at:Date.now()-t.started,sent:label});
   }catch(e){t.errors.push(label+': '+String(e).slice(0,140));}
  };
  cases.forEach(([label,values],index)=>setTimeout(()=>send(label,values),300+index*450));
  setTimeout(()=>{
   try{
    if(victimState&&typeof victimState.BP_InformAboutKill==='function'){
     victimState.BP_InformAboutKill(owned,victim,pawn.GetPrimaryEquippedItem(),false);
     t.steps.push({at:Date.now()-t.started,sent:'kill handler'});
    }else t.errors.push('kill handler: not available on '+String(victimState).slice(0,60));
   }catch(e){t.errors.push('kill handler: '+String(e).slice(0,140));}
   t.done=true;
  },300+cases.length*450);
  return JSON.stringify({scheduled:true,notifications:cases.length,killHandler:1,victim:String(victim).slice(0,60),victimState:String(victimState).slice(0,60)});
 }catch(e){return JSON.stringify({scheduled:false,error:String(e).slice(0,200)});}
})();
