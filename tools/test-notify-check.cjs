'use strict';
// Offline check of mod/probe/notify-check.js (the unattended test's direct check
// of the game's receiving end): what it sends, in which order, and that it
// refuses to run beside the damage feedback adapter. No game is involved.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/probe/notify-check.js'),'utf8');

function fixture(){
 const timers=[],sent=[];
 const botState={toString:()=>'[BP_SpectrePlayerState_C_2]',BP_InformAboutKill:(killer,victim,causer,head)=>sent.push({kill:true,killer,victim,causer,head})};
 const owned={toString:()=>'[BP_SpectreAvatarState_C_10]'},victim={toString:()=>'[BP_SpectreAvatarState_C_20]',GetOwningPlayerState:()=>botState};
 const weapon={toString:()=>'[BP_Pistol_SemiAuto_C_1]'};
 const ps={ClientNotifyDidDamage:(a,b,info)=>sent.push({owned:a,victim:b,info:Object.assign({},info)})};
 const pawn={AvatarState:owned,GetPrimaryEquippedItem:()=>weapon};
 const dummy={AvatarState:victim,toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_7 - <<ASpectrePlayerPawn>>]'};
 const pc={PlayerState:ps,K2_GetPawn:()=>pawn,toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const context={GWorld:{},LocalRangeController:pc,JSON,Date,Object,Array,String,Error,
  setTimeout:(f,ms)=>{timers.push({f,ms});return timers.length;},
  LibJavascript:{GetNetMode:()=>0},LibGameplay:{GetAllActorsOfClass:()=>({OutActors:[pawn,dummy]})},
  ASpectrePlayerPawn:class{},AActor:class{},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;}}};
 context.global=context;vm.createContext(context);
 return {context,sent,owned,victim,weapon,botState,
  run:()=>JSON.parse(vm.runInContext(source,context)),
  elapse:()=>{for(const t of timers.splice(0).sort((a,b)=>a.ms-b.ms))t.f();}};
}

test('sends each case once, in order, then the kill handler',()=>{
 const f=fixture();const result=f.run();
 assert.equal(result.scheduled,true);assert.equal(result.notifications,5);
 assert.equal(f.sent.length,0,'nothing is sent before the timers run');
 f.elapse();
 const notifications=f.sent.filter(s=>!s.kill);
 assert.deepEqual(notifications.map(s=>[s.info.ArmorDamage,s.info.bDidBreakArmor,s.info.bHeadShot,s.info.bKillShot]),
  [[-17,false,false,false],[-16,true,false,false],[0,false,false,false],[-48,false,true,false],[0,false,false,true]]);
 for(const s of notifications){assert.equal(s.owned,f.owned);assert.equal(s.victim,f.victim);}
 const last=f.sent[f.sent.length-1];
 assert.deepEqual([last.kill,last.killer,last.victim,last.causer,last.head],[true,f.owned,f.victim,f.weapon,false]);
 const state=f.context.probeNotify;
 assert.equal(state.done,true);
 assert.deepEqual(JSON.parse(JSON.stringify(state.steps.map(s=>s.sent))),['armour hit','armour break','no armour','headshot','kill shot','kill handler']);
 assert.equal(state.errors.length,0);
});
test('refuses to run while the damage feedback adapter is installed, and twice at once',()=>{
 const f=fixture();
 f.context.localDamageFeedback={active:true};
 assert.match(f.run().error,/Remove the damage feedback adapter first/);
 f.context.localDamageFeedback={active:false};
 assert.equal(f.run().scheduled,true);
 assert.match(f.run().error,/already running/);
});
test('a kill handler that is missing is reported, not thrown',()=>{
 const f=fixture();
 delete f.botState.BP_InformAboutKill;
 f.run();f.elapse();
 assert.match(f.context.probeNotify.errors[0],/kill handler: not available/);
 assert.equal(f.context.probeNotify.done,true);
});
