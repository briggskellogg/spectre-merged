// Reconnect missing client-only request endpoints to the preserved economy.
// This reconstructs the absent weapon factory; prices, eligibility, paired
// inventories, transactions, armor, equipment and refunds remain original.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,ps=pc.PlayerState;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)
     throw new Error('Original standalone practice required');
 const economy=global.debug._ShopEconomy;
 if(global.localBuying&&global.localBuying.controller===pc)return JSON.stringify({installed:true,alreadyInstalled:true});
 const state=global.localBuying={controller:pc,requests:[],weapons:[],errors:[],originalFactory:economy.GiveWeaponToPawn};
 const local=()=>LibJavascript.GetNetMode(GWorld)===0&&LocalRangeController===pc&&pc.PlayerState===ps;
 const append=(list,value)=>{list.push(value);if(list.length>30)list.shift();};
 economy.GiveWeaponToPawn=function(pawn,weaponClass,modTags,effects){
     if(!local())return state.originalFactory.apply(this,arguments);
     if(!Array.from(ps.getAvatarPawns()).includes(pawn)||!pawn.IsAlive()||!pawn.HasFixedTickAuthority())
         throw new Error('Purchase target is not an original local avatar');
     if(!weaponClass||!ASpectreWeapon.Cast(weaponClass.GetDefaultObject()))throw new Error('Original weapon class required');
     // The stock range catalog has no purchase-time modifiers. Refuse unknown
     // contracts rather than silently dropping them. Weapon-owned effects and
     // configuration are initialized by the original construction/inventory code.
     if((modTags&&modTags.GameplayTags.length)||(effects&&effects.length))
         throw new Error('Purchase-time weapon modifiers still require validation');
     const item=LibSpectreGameplay.SpawnActorFromClass(GWorld,weaponClass,pawn.GetTransform(),null,null,1);
     if(!item)throw new Error('Original weapon spawn failed');
     const result=pawn.TryReplaceItemAtSlotIndex(item,-1);
     if(!result.bItemWasAddedToInventory){item.K2_DestroyActor();throw new Error('Original inventory rejected weapon');}
     ps.ApplyWeaponCosmetics(item);
     pawn.EquipItem(item,true,true);
     let shared=null;
     if(result.$&&result.$!==item){
         if(economy.TryAddItemToTeamSharedInventory(result.$,pawn.AvatarState))shared=result.$;
         else LibSpectre.TryAddItemToGameCache(result.$,true);
     }
     append(state.weapons,{id:item.getWeaponId(),pawn:String(pawn),authority:item.HasFixedTickAuthority()});
     return {WeaponReceived:item,bReceivedFromSharedInventory:false,ItemAddedToSharedInventory:shared};
 };
 function dispatch(method,args){
     if(!local())throw new Error('Practice session changed');
     // The same standalone actors supply client presentation between requests.
     // Original server inventory methods require actor authority, not merely
     // fixed-tick authority. Borrow that role only for this synchronous request;
     // restore it before a render/tick or notification can run.
     const actors=[pc,...Array.from(ps.getAvatarPawns())];
     const roles=actors.map(actor=>actor.Role);
     let value=false;
     try{
         for(const actor of actors)actor.Role=3;
         value=ps[method].apply(ps,args);
         append(state.requests,{method,result:value,money:ps.GetSpendableAmountMoney()});
     }catch(e){append(state.errors,String(e));}
     finally{actors.forEach((actor,i)=>{actor.Role=roles[i];});}
     try{
         ps.OnRep_ShopTransactions();
         ps.OnInitialLoadoutStateUpdated.Broadcast();
     }catch(e){append(state.errors,String(e));}
     return value;
 }
 pc.ServerRequestPurchaseShopItemForSelf=(tag,category,index)=>dispatch('HandleServerRequestPurchaseShopItem',[ps,tag,category,index]);
 pc.ServerRequestRefundOrBuyFromTeammates=(tag,category,index)=>dispatch('HandleServerRequestRefundOrBuyFromTeammates',[tag,category,index]);
 pc.ServerRequestRefundForItemType=type=>dispatch('HandleServerRequestRefundForItemType',[type]);
 return JSON.stringify({installed:true,originalEconomy:true,purchaseModifiersSupported:false});
})();
