'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const arm=fs.readFileSync(path.join(root,'mod/candidate/arm-practice-readiness.js'),'utf8');
const finish=fs.readFileSync(path.join(root,'mod/candidate/finish-practice-readiness.js'),'utf8');
const syncAudio=fs.readFileSync(path.join(root,'mod/candidate/synchronize-practice-audio-state.js'),'utf8');
function fixture(){
 let level='MainMenu',began=0,possessed=0,started=0;
 class Controller {
  constructor(){this.reasons={movement:new Set(['other-original-rule']),weapon:new Set(),ability:new Set()};}
  toString(){return '[BP_SpectreShootingRangeController_C]';}
  ReceiveBeginPlay(){began++;} ReceivePossess(){possessed++;}
  ShouldShowLoadingScreen(){return !!this.originalLoadingRequired;}
  SetMovementInputAllowed(yes,why){yes?this.reasons.movement.delete(why):this.reasons.movement.add(why);}
  SetWeaponInputAllowed(yes,why){yes?this.reasons.weapon.delete(why):this.reasons.weapon.add(why);}
  SetAbilityInputAllowed(yes,why){yes?this.reasons.ability.delete(why):this.reasons.ability.add(why);}
 }
 class Mode{K2_OnHandleMatchHasStarted(){started++;}}
 const pc=new Controller(),pawns=[0,1].map(()=>({IsAlive:()=>true,HasFixedTickAuthority:()=>true,GetPrimaryEquippedItem:()=>({}),K2_GetActorLocation:()=>({X:1,Y:2,Z:3}),IsFirstPerson:()=>true}));
 pc.PlayerState={getAvatarPawns:()=>pawns};pc.K2_GetPawn=()=>pawns[0];
 pc.PlayerCameraManager={ViewTarget:{Target:pawns[0]},K2_GetActorLocation:()=>({X:1,Y:2,Z:3}),K2_GetActorRotation:()=>({Pitch:0,Yaw:0,Roll:0}),GetFOVAngle:()=>103};
 const context={GWorld:{},LibJavascript:{GetNetMode:()=>0},LibGameplay:{GetCurrentLevelName:()=>level,GetPlayerController:()=>pc},JS_SpectrePlayerController:Controller,JS_ShootingRangeGameMode:Mode,LocalRangeController:pc};
 context.global=context; for(const name of ['localBuying','localSponsors','localPuckFactory','localDummyLifecycle','localRangeNavigation'])context[name]={};
 vm.createContext(context);
 return {pc,pawns,context,arm:()=>JSON.parse(vm.runInContext(arm,context)),finish:()=>JSON.parse(vm.runInContext(finish,context)),enter:()=>{level='ShootingRange_P';pc.ReceiveBeginPlay();pc.ReceivePossess(pawns[0]);new Mode().K2_OnHandleMatchHasStarted();},counts:()=>({began,possessed,started}),menu:()=>{level='MainMenu';}};
}
test('lifecycle holds original input until complete and preserves unrelated restrictions',()=>{
 const f=fixture();f.arm();assert.equal(f.pc.reasons.weapon.size,0);f.enter();
 assert.equal(f.pc.reasons.weapon.size,1);assert.deepEqual(f.counts(),{began:1,possessed:1,started:1});
 assert.equal(f.finish().ready,true);assert.equal(f.pc.reasons.weapon.size,0);assert.deepEqual([...f.pc.reasons.movement],['other-original-rule']);
});
test('failed avatar readiness stays blocked; normal later possession does not reblock',()=>{
 const f=fixture();f.arm();f.enter();f.pawns[1].IsAlive=()=>false;assert.throws(f.finish,/incomplete/);assert.equal(f.pc.reasons.weapon.size,1);
 f.pawns[1].IsAlive=()=>true;f.finish();f.pc.ReceivePossess(f.pawns[1]);assert.equal(f.pc.reasons.weapon.size,0);
});
test('reentry rearms one hook without duplicate original callbacks',()=>{
 const f=fixture();f.arm();f.enter();f.finish();f.menu();f.arm();f.enter();f.finish();assert.deepEqual(f.counts(),{began:2,possessed:2,started:2});
});
test('missing stage or lost pretravel context cannot report ready',()=>{
 const f=fixture();assert.throws(f.finish,/not armed/);f.arm();f.enter();delete f.context.localBuying;assert.throws(f.finish,/stage is absent/);assert.equal(f.pc.reasons.weapon.size,1);
});
test('JS readiness predicate preserves original requirements; native screen delivery is not claimed',()=>{
 const f=fixture();f.arm();assert.equal(f.pc.ShouldShowLoadingScreen(),false);
 f.enter();assert.equal(f.pc.ShouldShowLoadingScreen(),true);
 f.pawns[1].IsAlive=()=>false;assert.throws(f.finish,/incomplete/);
 assert.equal(f.pc.ShouldShowLoadingScreen(),true);
 f.pawns[1].IsAlive=()=>true;assert.equal(f.finish().originalLoadingQueries,2);
 assert.equal(f.pc.ShouldShowLoadingScreen(),false);
 f.pc.originalLoadingRequired=true;assert.equal(f.pc.ShouldShowLoadingScreen(),true);
 f.menu();f.arm();assert.equal(f.pc.ShouldShowLoadingScreen(),true);
});

test('new travel realm must arm its own controller and bad camera cannot release input',()=>{
 const menu=fixture();menu.arm();const range=fixture();range.enter();
 assert.throws(range.finish,/not armed/);
 assert.equal(range.arm().blocked,true);
 range.pc.PlayerCameraManager.ViewTarget.Target={};assert.throws(range.finish,/camera target/);
 assert.equal(range.pc.reasons.movement.has('SpectreMerged.PracticeInitialization'),true);
 range.pc.PlayerCameraManager.ViewTarget.Target=range.pawns[0];
 range.pc.PlayerCameraManager.GetFOVAngle=()=>NaN;assert.throws(range.finish,/invalid/);
 range.pc.PlayerCameraManager.GetFOVAngle=()=>103;assert.equal(range.finish().cameraTargetVerified,true);
});
test('audio synchronization uses actual original phases and rejects unknown values',()=>{
 const f=fixture(),calls=[];f.enter();
 f.context.LibGameplay.GetGameState=()=>({RoundState:3,MatchState:'WaitingToStart'});
 f.context.LibAudio={SetAudioGameplayState:value=>calls.push(['round',value]),SetAudioMatchState:value=>calls.push(['match',value])};
 const result=JSON.parse(vm.runInContext(syncAudio,f.context));
 assert.equal(result.audibilityVerified,false);assert.deepEqual(calls,[['round',3],['match','WaitingToStart']]);
 f.context.LibGameplay.GetGameState=()=>({RoundState:999,MatchState:'InProgress'});
 assert.throws(()=>vm.runInContext(syncAudio,f.context),/Unrecognized/);assert.equal(calls.length,2);
});
