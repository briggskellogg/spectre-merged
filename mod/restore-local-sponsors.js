// Reconnect the range-only sponsor selection request to the preserved setter.
// Original asynchronous asset loading, grants, inventory and HUD delegates run.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
     throw new Error('Original standalone practice required');
 if(global.localSponsors&&global.localSponsors.controller===pc)return JSON.stringify({installed:true,alreadyInstalled:true});
 const original=pc.ServerSetPlayerManufacture,state=global.localSponsors={controller:pc,original,requests:[],errors:[],initialized:null,initializing:false};
 const local=()=>LibJavascript.GetNetMode(GWorld)===0&&LocalRangeController===pc&&pc.PlayerState===ps;
 const fail=e=>{state.errors.push(String(e));if(state.errors.length>20)state.errors.shift();};
 state.onChanged=function(){
     if(!local()||state.initializing||ps.PendingSponsor)return;
     const sponsor=ps.PlayerSponsor;
     if(!sponsor||sponsor===state.initialized||!sponsor.GrantedItemClassesLoaded.length)return;
     const avatars=Array.from(ps.getValidAvatarStates()),pawns=Array.from(ps.getAvatarPawns());
     if(avatars.length!==2||pawns.length!==2||pawns.some(p=>!p.HasFixedTickAuthority()))return;
     const actors=[pc,...pawns],roles=actors.map(a=>a.Role);
     state.initializing=true;
     try{
         for(const actor of actors)actor.Role=3;
         for(const avatar of avatars)avatar.InitializeAvatarInventoryBySponsor(sponsor);
         state.initialized=sponsor;
     }catch(e){fail(e);}
     finally{actors.forEach((actor,i)=>actor.Role=roles[i]);state.initializing=false;}
 };
 ps.OnPlayerSponsorChanged.Add(state.onChanged);
 pc.ServerSetPlayerManufacture=function(sponsor){
     if(!local())
         return original.apply(this,arguments);
     const gs=LibGameplay.GetGameState(GWorld);
     if(!sponsor||!Array.from(gs.AbilitySponsors).includes(sponsor))throw new Error('Original range sponsor required');
     try{
         ps.SetSponsor(sponsor);
         state.onChanged();
         state.requests.push(String(sponsor));if(state.requests.length>20)state.requests.shift();
     }catch(e){fail(e);throw e;}
 };
 state.dispose=function(){ps.OnPlayerSponsorChanged.Remove(state.onChanged);pc.ServerSetPlayerManufacture=original;};
 state.onChanged();
 return JSON.stringify({installed:true,originalSponsorLoading:true,initialized:String(state.initialized),errors:state.errors});
})();
