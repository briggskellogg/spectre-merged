'use strict';
// Offline check of mod/probe/first-aim-2.js (written 2026-11-30 for run firstaim1,
// tools/pending/block-1130/extra-runs.md).
// Part A runs every test of tools/test-first-aim.cjs (version 1's test, not changed)
// against first-aim-2.js: the file path and the global's name are the only two
// substitutions, each checked to happen exactly once.
// Part B checks the mended give against a stand-in shop shaped like the range's
// own catalogue (logs/feel-aim1-script-1-first-aim-list.json: offers of nine
// weapons, the offered weapon first, eight tier partners after it), the game's
// GetShopWeapons (shipping-bundle.js 43857-43866) copied, and prices from
// FREEFORM_WEAPON_PRICES (43364-43384) with the pair rule of GetPriceForShopItem
// (43897-43949): split above 0 = the first weapon and the split's weapon; split 0 =
// every weapon of the offer. The stand-in game refuses a purchase the money does
// not cover, as the game refused version 1's sniper give in run aim1
// (logs/feel-aim1-script-13-first-aim-give-sniper-boltaction.json: returned false).
// It cannot say what the real game charges, refunds or refuses; the run's reply does.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');

// ---- Part A: version 1's tests on version 2 ----
{
 let text=fs.readFileSync(path.join(root,'tools/test-first-aim.cjs'),'utf8');
 const swap=(from,to)=>{const parts=text.split(from);if(parts.length!==2)throw Error('expected exactly one "'+from+'" in tools/test-first-aim.cjs, found '+(parts.length-1));text=parts.join(to);};
 swap("path.join(root,'mod/probe/first-aim.js')","path.join(root,'mod/probe/first-aim-2.js')");
 swap('f.context.firstAim,null','f.context.firstAim2,null');
 text=text.split("test('").join("test('version 1 test on first-aim-2.js: ");
 new Function('require','__dirname',text)(require,__dirname);
}

// ---- Part B: the give against a shop shaped like the range's ----
const PRICES={weapon_pistol_semiauto:0,weapon_shotgun_heavy:500,weapon_smg_tactical:500,weapon_smg_rapidfire:800,weapon_ar_semiauto:1300,
 weapon_ar_burst:800,weapon_ar_suppressed:2400,weapon_ar_heavy:2400,weapon_mg_highcal:1100,weapon_mg_rapidfire:1700,weapon_sniper_boltaction:5000};
function shop(options={}){
 let clock=1000000,nextId=1;const begun=clock;
 const timers=new Map(),inputs=[],purchases=[];
 const make=(name,id)=>{const f=new Function('return function '+name+'(){}')();f.GetDefaultObject=()=>({getWeaponId:()=>id});return f;};
 const C={};
 for(const [name,id] of [['BP_Pistol_SemiAuto_C','weapon_pistol_semiauto'],['BP_Sniper_BoltAction_C','weapon_sniper_boltaction'],['BP_AR_Heavy_C','weapon_ar_heavy'],
  ['BP_AR_Burst_C','weapon_ar_burst'],['BP_Shotgun_Heavy_C','weapon_shotgun_heavy'],['BP_SMG_RapidFire_C','weapon_smg_rapidfire'],['BP_AR_SemiAuto_C','weapon_ar_semiauto'],
  ['BP_AR_Suppressed_C','weapon_ar_suppressed'],['BP_SMG_Tactical_C','weapon_smg_tactical'],['BP_MG_HighCal_C','weapon_mg_highcal'],['BP_MG_RapidFire_C','weapon_mg_rapidfire']])C[name]=make(name,id);
 const partners=['BP_Shotgun_Heavy_C','BP_SMG_RapidFire_C','BP_AR_SemiAuto_C','BP_AR_Suppressed_C','BP_SMG_Tactical_C','BP_MG_HighCal_C','BP_MG_RapidFire_C','BP_AR_Heavy_C'].map(n=>C[n]);
 const offer=(tag,first)=>({ItemTag:{TagName:tag},StoreCategory:{TagName:'Store.Weapon.Primary.Freeform'},ItemType:{TagName:'Store.Type.Weapon.Primary'},SplitPairItemIndex:-1,
  Weapons:[first,...partners],clone(){return Object.assign({},this,{Weapons:this.Weapons.slice()});}});
 const offers=[offer('Store.Item.AR.Burst',C.BP_AR_Burst_C),offer('Store.Item.Sniper.BoltAction',C.BP_Sniper_BoltAction_C)];
 const GetShopWeapons=item=>{let w=item.Weapons.slice();if(w.length===1)w.push(w[0]);else if(item.SplitPairItemIndex>0)w=[w[item.SplitPairItemIndex],w[0]];return w;};
 const price=cls=>PRICES[cls.GetDefaultObject().getWeaponId()];
 const cost=item=>item.Weapons.length>2&&item.SplitPairItemIndex>0?price(item.Weapons[0])+price(item.Weapons[item.SplitPairItemIndex]):item.Weapons.reduce((a,c)=>a+price(c),0);
 let money=options.money===undefined?9000:options.money;
 class Weapon{constructor(cls){this.cls=cls;}toString(){return `[${this.cls.name}_2147470001 - <<ASpectreWeapon>>]`;}GetCurrentState(){return 4;}GetOwnerViewStateADSProgress(){return 0;}}
 class Pawn{
  constructor(n){this.n=n;this.hand=new Weapon(C.BP_Pistol_SemiAuto_C);this.items=[this.hand];this.rot={Pitch:0,Yaw:10};}
  toString(){return `[BP_Spectre_Pawn_FT_C_214747900${this.n} - <<ASpectrePlayerPawn>>]`;}
  GetControlRotation(){return this.rot;} GetPrimaryEquippedItem(){return this.hand;} HasItem(cls){return this.items.some(i=>i.cls===cls);}
 }
 const bodies=[new Pawn(1),new Pawn(2)];let control=0;
 const avatars=bodies.map(b=>({getPawn:()=>b}));
 const ps={getValidAvatarStates:()=>avatars,GetSpendableAmountMoney:()=>money};
 const buying={requests:[],weapons:[],errors:[]};
 const pc={toString:()=>'[BP_SpectreShootingRangeController_C_1]',K2_GetPawn:()=>bodies[control],PlayerState:ps,IsInputKeyDown:()=>false,
  PlayerCameraManager:{GetFOVAngle:()=>103},
  ServerRequestPurchaseShopItemForSelf:(tag,category,split)=>{
   purchases.push({tag:tag.TagName,split});
   const item=offers.find(o=>o.ItemTag===tag).clone();item.SplitPairItemIndex=split;
   const due=cost(item);
   if(due>money){buying.requests.push({result:false,money});return false;}
   money-=due;
   GetShopWeapons(item).forEach((cls,i)=>{if(i>1)return;const w=new Weapon(cls);bodies[i].items.push(w);bodies[i].hand=w;buying.weapons.push({id:cls.GetDefaultObject().getWeaponId(),pawn:String(bodies[i])});});
   buying.requests.push({result:true,money});return true;
  }};
 buying.controller=pc;
 const economy={GetShopWeapons,GetRelativePurchaseDataForStoreItem:(p,item)=>{if(options.unpriced&&options.unpriced(item))throw Error('price unreadable');return {type:'Full',cost:cost(item)};},GetPotentialRefundValue:()=>options.refund||0};
 const input=(controller,action,event)=>{inputs.push({at:clock-begun,action,event});if(action==='UseDualitySwap'&&event===0)control=1-control;};
 const context={GWorld:{},LocalRangeController:pc,FKey:class{},Date:{now:()=>clock},
  setTimeout:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(0,ms),every:0});return id;},clearTimeout:id=>{timers.delete(id);},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,due:clock+Math.max(ms,4),every:Math.max(ms,4)});return id;},clearInterval:id=>{timers.delete(id);},
  LibJavascript:{GetNetMode:()=>0,RequestAsyncLoad:()=>'handle'},
  LibGameplay:{GetPlayerController:()=>pc,GetGameState:()=>({GetShopItemsForPlayer:()=>offers})},
  LibSystem:{GetFrameCount:()=>Math.floor((clock-begun)/4),GetConsoleVariableIntValue:()=>1},
  ASpectreWeapon:{Cast:o=>o instanceof Weapon?o:null},UMeshComponent:function(){},
  UMTInputBlueprintFunctionLibrary:{'^AAgNh6FqdtXuHkP3IqNE87lBE':input},
  localBuying:buying,debug:{_ShopEconomy:economy}};
 context.global=context;vm.createContext(context);
 const sources={1:fs.readFileSync(path.join(root,'mod/probe/first-aim.js'),'utf8'),2:fs.readFileSync(path.join(root,'mod/probe/first-aim-2.js'),'utf8')};
 const send=(word,version=2)=>{context.scriptStageWord=word;return JSON.parse(vm.runInContext(sources[version],context));};
 const elapse=ms=>{
  const end=clock+ms;
  for(;;){let pick=null;for(const [id,t] of timers)if(t.due<=end&&(!pick||t.due<pick.t.due))pick={id,t};if(!pick)break;
   clock=Math.max(clock,pick.t.due);if(pick.t.every)pick.t.due+=pick.t.every;else timers.delete(pick.id);pick.t.f();}
  clock=end;
 };
 return {send,elapse,inputs,purchases,bodies,context,timers,money:()=>money,control:()=>control};
}

test('the sniper: split 0 (all nine weapons) is beyond the money; the pair that gives it to the other body is bought and the bodies are swapped',()=>{
 const f=shop();
 const g=f.send('give-sniper-boltaction').give;
 const zero=g.candidates.find(c=>c.split===0);
 assert.deepEqual(zero,{'item-tag':'Store.Item.Sniper.BoltAction',split:0,body:0,cost:15700,refund:0,affordable:false});
 assert.equal(g['candidates-total'],9);
 assert.ok(g.candidates.filter(c=>c.split>0).every(c=>c.body===1&&c.affordable));
 assert.equal(g.split,1,'the cheapest pair, first found: the heavy shotgun to body 0 (500 + 5000)');
 assert.equal(g.cost,5500);assert.equal(g['to-body'],1);
 assert.deepEqual(g['weapons-by-body'].slice(0,2),['BP_Shotgun_Heavy_C','BP_Sniper_BoltAction_C']);
 assert.equal(g.returned,true);assert.equal(g.taken,true);assert.equal(g['held-by-other-body'],1);assert.equal(g.swap,'scheduled');
 assert.equal(g['money-before'],9000);assert.equal(g['money-after'],3500);
 assert.deepEqual(f.purchases,[{tag:'Store.Item.Sniper.BoltAction',split:1}]);
 f.elapse(1000);
 assert.deepEqual(f.inputs.map(i=>[i.at,i.action,i.event]),[[450,'UseDualitySwap',0],[550,'UseDualitySwap',1]]);
 assert.equal(f.control(),1);
 assert.equal(String(f.bodies[1].hand.cls.name),'BP_Sniper_BoltAction_C');
 assert.match(f.send('give-sniper-boltaction').give.refused,/already holds/,'the body now in control holds it');
});
test('version 1 on the same shop picks split 0 and the shop refuses it, as the game did in aim1',()=>{
 const f=shop({money:5800});
 const g=f.send('give-sniper-boltaction',1).give;
 assert.equal(g.split,0);assert.equal(g.returned,false);assert.equal(g.taken,false);
 assert.equal(g['money-before'],5800);assert.equal(g['money-after'],5800);
});
test('the heavy rifle: as version 1 and as measured in aim1 (AR.Burst split 8, 9,000 -> 5,800), no swap',()=>{
 const f=shop();
 const g=f.send('give-ar-heavy').give;
 assert.equal(g['item-tag'],'Store.Item.AR.Burst');assert.equal(g.split,8);assert.equal(g['to-body'],0);assert.equal(g.cost,3200);
 assert.equal(g['money-after'],5800);assert.equal(g.taken,true);assert.equal(g.swap,undefined);
 const v1=shop().send('give-ar-heavy',1).give;
 assert.equal(v1.split,8);assert.equal(v1['money-after'],5800);
 f.elapse(3000);
 assert.equal(f.inputs.length,0);
});
test('not enough money for any candidate: refused, nothing bought; a refund the game would give is counted',()=>{
 const f=shop({money:1000});
 const g=f.send('give-sniper-boltaction').give;
 assert.match(g.refused,/within the money/);
 assert.equal(f.purchases.length,0);
 assert.equal(g.candidates.length,9);
 const r=shop({money:3000,refund:3200});
 const h=r.send('give-sniper-boltaction').give;
 assert.equal(h.split,1);assert.equal(h.candidates.find(c=>c.split===1).refund,3200);
});
test('version 1 and version 2 keep separate state in one range entry',()=>{
 const f=shop();
 f.send('give-ar-heavy',1);
 assert.ok(f.context.firstAim&&f.context.firstAim.active);
 assert.equal(f.send('state').state.active,true);
 assert.ok(f.context.firstAim2);
 assert.equal(f.send('dispose').disposed,true);
 assert.equal(f.context.firstAim2,null);
 assert.ok(f.context.firstAim&&f.context.firstAim.active,'version 1 untouched');
 f.send('dispose',1);
 assert.equal(f.context.firstAim,null);
 assert.equal(f.timers.size,0);
});
test('aimsoon after the swap: presses at 500, 2000 and 3500 ms on the body now in control',()=>{
 const f=shop();
 f.send('give-sniper-boltaction');
 f.elapse(2000);
 const t=f.send('aimsoon-sniper').take;
 assert.equal(t.started,true);assert.equal(t.facts['in-hand'],'BP_Sniper_BoltAction_C');
 f.elapse(6000);
 const alt=f.inputs.filter(i=>i.action==='AltFire').map(i=>[i.at-2000,i.event]);
 assert.deepEqual(alt,[[500,0],[1100,1],[2000,0],[2600,1],[3500,0],[4100,1]]);
 const c=f.send('collect');
 assert.equal(c.why,'duration');assert.equal(c.summary.aims.length,3);
 assert.equal(c.summary.aims[0].weapon,'BP_Sniper_BoltAction_C');
});
test('second reading: a price that cannot be read does not put split 0 ahead of a priced pair',()=>{
 const f=shop({unpriced:item=>item.SplitPairItemIndex===0});
 const g=f.send('give-sniper-boltaction').give;
 const zero=g.candidates.find(c=>c.split===0);
 assert.equal(zero.cost,null);assert.equal(zero.affordable,true);
 assert.equal(g.split,1);assert.equal(g['to-body'],1);assert.equal(g.cost,5500);assert.equal(g.returned,true);assert.equal(g.swap,'scheduled');
});
test('second reading: with no price readable at all, the choice is that of version 1 (split 0 to the body in control)',()=>{
 const f=shop({unpriced:()=>true});
 const g=f.send('give-sniper-boltaction').give;
 assert.equal(g.split,0);assert.equal(g['to-body'],0);assert.equal(g.returned,false);
});
