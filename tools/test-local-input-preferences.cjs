'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../mod/restore-local-input-preferences.js'),'utf8');
function fixture(){
 let saved={RecoilBehavior:2,bRecoilPitchCorrectionEnabled:true,EndWalkWhenFiringBehavior:0},level='ShootingRange_P',forwarded=0;
 const settings={GetRecoilBehavior:()=>saved.RecoilBehavior,GetRecoilPitchCorrectionEnabled:()=>saved.bRecoilPitchCorrectionEnabled,GetGamepadConfig:()=>({EndWalkWhenFiringBehavior:saved.EndWalkWhenFiringBehavior})};
 const original=function(){forwarded++;};
 const pc={InputPreferences:{RecoilBehavior:0,bRecoilPitchCorrectionEnabled:false,EndWalkWhenFiringBehavior:0},ServerSetInputPreferences:original,
  GetInputPreferences(){return this.InputPreferences;},updateInputPreferencesFromGameUserSettings(){this.ServerSetInputPreferences({...saved});},
  UpdateControllerFromUserSettings(){this.updateInputPreferencesFromGameUserSettings();}};
 const context={GWorld:{},LocalRangeController:pc,LibJavascript:{GetNetMode:()=>0},LibGameplay:{GetCurrentLevelName:()=>level,GetPlayerController:()=>pc},
  USpectreGameUserSettings:{Cast:x=>x},UGameUserSettings:{GetGameUserSettings:()=>settings}};
 context.global=context;vm.createContext(context);
 return {pc,context,original,run:()=>JSON.parse(vm.runInContext(code,context)),save:value=>{saved=value;},menu:()=>{level='MainMenu';},forwarded:()=>forwarded};
}
test('original preference updater delivers saved settings and later changes without replacing recoil data',()=>{
 const f=fixture();assert.equal(f.run().matchesSaved,true);assert.equal(f.pc.InputPreferences.RecoilBehavior,2);
 f.save({RecoilBehavior:1,bRecoilPitchCorrectionEnabled:false,EndWalkWhenFiringBehavior:1});f.pc.updateInputPreferencesFromGameUserSettings();
 assert.equal(f.pc.InputPreferences.RecoilBehavior,1);assert.equal(f.context.localInputPreferences.deliveries,2);
 f.run();assert.equal(f.context.localInputPreferences.deliveries,3);
 f.context.localInputPreferences.dispose();assert.equal(f.pc.ServerSetInputPreferences,f.original);
});
test('preference handoff rejects invalid values and delegates outside the local range',()=>{
 const f=fixture();f.run();assert.throws(()=>f.pc.ServerSetInputPreferences({RecoilBehavior:99}),/Invalid/);
 assert.equal(f.pc.InputPreferences.RecoilBehavior,2);f.menu();f.pc.ServerSetInputPreferences({});assert.equal(f.forwarded(),1);
});
