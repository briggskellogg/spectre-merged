'use strict';
// Offline check of mod/restore-local-navigation.js: what the range's leave handler
// removes, and that it is harmless for a build whose setup installed less (the
// file is read from the working folder by every build). No game is involved.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(path.resolve(__dirname,'..'),'mod/restore-local-navigation.js'),'utf8');

function fixture(){
 const calls=[];
 const pc={toString:()=>'[BP_SpectreShootingRangeController_C_1]',LeaveMatch(){calls.push('original');}};
 const context={GWorld:{},LocalRangeController:pc,JSON,String,Error,
  LibJavascript:{GetNetMode:()=>0},LibGameplay:{GetPlayerController:()=>pc},
  LibDuality:{SpawnRedeployDiscForPlayer:'wrapped'},debug:{_ShopEconomy:{GiveWeaponToPawn:'wrapped'}}};
 context.global=context;vm.createContext(context);
 const adapter=name=>({dispose(){calls.push(name);}});
 return {context,pc,calls,adapter,run:()=>JSON.parse(vm.runInContext(source,context))};
}
const disposable=['localInputPreferences','localDummyLifecycle','localScreenEffects','localSwapQueue','localGrenadeFactory','localSponsors','localDamageFeedback','localExplosionActors','localWorldSounds','localMoreSounds','localBarrierSections','localOperationSounds','localViewerSounds','localOperationSoundsWide','localKillFeed','localEnemyPresentation','localActorMachines'];

test('leaving removes every adapter the setup installed, the damage feedback one included',()=>{
 const f=fixture();
 assert.equal(f.run().installed,true);
 for(const name of disposable)f.context[name]=f.adapter(name);
 f.context.localBuying={originalFactory:'original factory'};
 f.context.localPuckFactory={original:'original puck'};
 f.pc.LeaveMatch();
 assert.deepEqual(f.calls,disposable,'each is disposed once, in order, and the original leave is not called');
 for(const name of disposable)assert.equal(f.context[name],null,name+' is cleared');
 assert.equal(f.context.debug._ShopEconomy.GiveWeaponToPawn,'original factory');
 assert.equal(f.context.LibDuality.SpawnRedeployDiscForPlayer,'original puck');
 assert.equal(f.context.localRangeNavigation.requested,true);
});
test('a build whose setup installed no damage feedback leaves exactly as before',()=>{
 const f=fixture();
 f.run();
 for(const name of disposable.filter(n=>n!=='localDamageFeedback'))f.context[name]=f.adapter(name);
 assert.doesNotThrow(()=>f.pc.LeaveMatch());
 assert.deepEqual(f.calls,disposable.filter(n=>n!=='localDamageFeedback'));
 assert.equal(f.context.localDamageFeedback,undefined,'nothing is created for it');
 assert.equal(f.context.localRangeNavigation.requested,true);
});
test('with nothing installed at all the leave request is still recorded',()=>{
 const f=fixture();
 f.run();
 assert.doesNotThrow(()=>f.pc.LeaveMatch());
 assert.deepEqual(f.calls,[]);
 assert.equal(f.context.localRangeNavigation.requested,true);
});
