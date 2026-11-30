'use strict';
// Offline check of mod/candidate/kill-feed.js (and of its setup-step copy,
// mod/restore-local-kill-feed.js) against stand-ins for the game and a fake of
// the damage-feedback adapter's consumer hook (state.onAnnounce(entry, owned,
// victim, hit)), and once behind the real mod/candidate/damage-feedback-v4.js.
// The HUD used here runs a restatement of ScriptHUD.ShowKillEvent, bundle lines
// 101237-101270, word for word (the test compares it with the bundle when the
// bundle is present); its native super and the HUD layer are recorders. This
// proves what the candidate calls, how often and with what, and what the HUD's
// own function then builds from it; it cannot say whether the running game draws
// an entry (that needs the proposed run).
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'mod/candidate/kill-feed.js'),'utf8');
const plain=v=>JSON.parse(JSON.stringify(v));

// Restated from shipping-bundle.js 101237-101270 (ScriptHUD.ShowKillEvent).
const showkillevent=`    ShowKillEvent(SourceAvatarState, TargetAvatarState, DamageCauser, EffectContext, EffectSourceTagContainer) {
        var _a;
        super.ShowKillEvent(SourceAvatarState, TargetAvatarState, DamageCauser, EffectContext, EffectSourceTagContainer);
        const message = new FEventFeedMessage;
        const killerPlayerState = SourceAvatarState === null || SourceAvatarState === void 0 ? void 0 : SourceAvatarState.getPlayerState();
        const victimPlayerState = TargetAvatarState === null || TargetAvatarState === void 0 ? void 0 : TargetAvatarState.getPlayerState();
        if (killerPlayerState && victimPlayerState) {
            const localPlayerState = LibSpectreGameplay.GetViewTargetPlayerState(this);
            message.KillerDesc = killerPlayerState.GetShortPlayerName();
            message.VictimDesc = victimPlayerState.GetShortPlayerName();
            message.VictimTeamNum = victimPlayerState.getTeam();
            message.VictimNumAvatarStatesAlive = victimPlayerState.NumAvatarStatesAlive();
            message.KillerTeamNum = killerPlayerState.getTeam();
            message.KillerRoundKills = killerPlayerState.NumKillsThisRound;
            message.bKillerIsOwner = killerPlayerState === localPlayerState;
            message.bVictimIsOwner = victimPlayerState === localPlayerState;
            message.SourceTags = EffectSourceTagContainer;
            if (SourceAvatarState) {
                const killCeremonyData = SourceAvatarState.GetKillCeremonyDataFor(EffectSourceTagContainer);
                message.KillCeremonyData = killCeremonyData;
                message.bUseIcon = true;
                const isCriticalKill = EffectSourceTagContainer.hasTag(GameplayTags_1.GameplayTags.Effect.Asset.Weapon.Shot.Critical);
                if (isCriticalKill) {
                    message.InstigatorIcon = message.VictimNumAvatarStatesAlive === 1 ? killCeremonyData.CriticalEliminationIcon : killCeremonyData.CriticalKillIcon;
                }
                else {
                    message.InstigatorIcon = message.VictimNumAvatarStatesAlive === 1 ? killCeremonyData.EliminationIcon : killCeremonyData.KillIcon;
                }
            }
            (_a = this.getInGameMenuContainer()) === null || _a === void 0 ? void 0 : _a.HudLayer.AddEventMessage(message);
            super.AddToEventFeed(message);
        }
        this.OnKillEvent.Broadcast(SourceAvatarState, TargetAvatarState, DamageCauser, EffectContext, EffectSourceTagContainer);
    }`;
const bundle=path.join(root,'runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js');

// A multicast delegate as script sees a native one: Add gives a handle, Remove takes it.
function delegate(){
 const bound=new Map();let next=1;
 return {bound,Add(f){const h=next++;bound.set(h,f);return h;},Remove(h){bound.delete(h);},IsBound(){return bound.size>0;},
  Broadcast(...args){for(const f of Array.from(bound.values()))f(...args);}};
}
class TagContainer{constructor(){this.GameplayTags=[];}addTag(t){if(!this.GameplayTags.some(g=>g.TagName===t.TagName))this.GameplayTags.push(t);}
 hasTag(t){return this.GameplayTags.some(g=>g.TagName===t.TagName||g.TagName.startsWith(t.TagName+'.'));}}
class Tag{constructor(){this.TagName='None';}}
class ContextHandle{constructor(){this.empty=true;}}
const ceremony={KillIcon:'kill-icon',CriticalKillIcon:'critical-kill-icon',EliminationIcon:'elimination-icon',CriticalEliminationIcon:'critical-elimination-icon'};

function fixture(options={}){
 const calls=[];
 const local={toString:()=>'[BP_SpectrePlayerState_C_1]',NumKillsThisRound:0,GetShortPlayerName:()=>'Player',getTeam:()=>0,NumAvatarStatesAlive:()=>1};
 const dummystate={toString:()=>'[BP_SpectrePlayerState_C_2]',NumKillsThisRound:0,GetShortPlayerName:()=>'Bot 1',getTeam:()=>1,NumAvatarStatesAlive:()=>0};
 const mine={toString:()=>'[BP_SpectreAvatarState_C_10]',getPlayerState:()=>local,GetKillCeremonyDataFor:tags=>{calls.push(['ceremony',tags]);return ceremony;}};
 let pawn={toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_1]'};
 const victim={toString:()=>'[BP_SpectreAvatarState_C_20]',getPlayerState:()=>options.noPlayerState?null:dummystate,getPawn:()=>pawn};
 const hudlayer={AddEventMessage(m){calls.push(['hud-layer',m]);}};
 const context={GWorld:{},JSON,Date,Object,Array,String,Error,Math,Number,Map,Set,
  LibJavascript:{GetNetMode:()=>context.netMode},netMode:0,
  LibGameplay:{GetPlayerController:()=>context.currentController},
  LibSpectreGameplay:{GetViewTargetPlayerState:()=>local},
  GameplayTags_1:{GameplayTags:{Effect:{Asset:{Weapon:{Shot:{Critical:{TagName:'Effect.Asset.Weapon.Shot.Critical'}}}}}}},
  FEventFeedMessage:class{constructor(){this.KillerDesc='';this.VictimDesc='';}},
  FGameplayTag:Tag,FGameplayTagContainer:TagContainer,FGameplayEffectContextHandle:ContextHandle,
  calls,hudlayer};
 context.global=context;vm.createContext(context);
 // The native HUD the script class extends: recorders for the two native functions it calls.
 vm.runInContext(`globalThis.NativeHUD=class{ShowKillEvent(...a){calls.push(['native-show',...a]);}AddToEventFeed(m){calls.push(['native-feed',m]);}};
  globalThis.ScriptHUD=class extends NativeHUD{constructor(){super();this.OnKillEvent=null;}getInGameMenuContainer(){return {HudLayer:hudlayer};}
${showkillevent}
  };`,context);
 const hud=new context.ScriptHUD();hud.OnKillEvent=delegate();
 const shown=[];
 const original=hud.ShowKillEvent;
 hud.ShowKillEvent=function(...a){shown.push(a);return original.apply(this,a);};
 const pc={PlayerState:local,toString:()=>options.controllerName||'[BP_SpectreShootingRangeController_C_1]',GetHUD:()=>options.noHud?null:hud};
 context.LocalRangeController=pc;context.currentController=pc;
 const feed={active:true,version:4,controller:pc,onAnnounce:null,errors:[],
  announce(entry,hit,who){if(typeof this.onAnnounce==='function'){try{this.onAnnounce(entry,who===undefined?mine:who,victim,hit);}catch(e){this.errors.push(String(e));}}}};
 if(options.noHook){delete feed.onAnnounce;feed.version=3;}
 if(!options.noAdapter)context.localDamageFeedback=feed;
 const marks=[];
 if(options.capture)context.soundCapture={mark:t=>{marks.push(t);return true;}};
 const run=(word,file=source)=>{context.scriptStageWord=word;const r=vm.runInContext(file,context);return r==='Aux'?r:JSON.parse(r);};
 return {context,feed,local,dummystate,mine,victim,hud,pc,calls,shown,marks,run,
  replacepawn:()=>{pawn={toString:()=>'[BP_Spectre_Bot_ShootingRange_Dummy_C_2]'};return pawn;},
  state:()=>context.localKillFeed};
}
const bodyhit={health:-20,armor:-30,head:false,limb:false,kill:false};
const killhit={health:-80,armor:0,head:true,limb:false,kill:true};
const killtags=['Effect.Damage.Head','Item.Weapon.Pistol.SemiAuto','Effect.Asset.Weapon.Shot'];
const weapon={toString:()=>'[BP_Pistol_C_5]'};

test('the restated HUD function is the bundle text, word for word',{skip:!fs.existsSync(bundle)&&'bundle not present'},()=>{
 const lines=fs.readFileSync(bundle,'utf8').split('\n').slice(101236,101270).join('\n');
 const squash=t=>t.replace(/\s+/g,' ').trim();
 assert.equal(squash(showkillevent),squash(lines));
});
test('contexts without a world answer Aux',()=>{
 const f=fixture();delete f.context.GWorld;
 assert.equal(vm.runInContext(source,f.context),'Aux');assert.equal(f.feed.onAnnounce,null);
});
test('refuses, saying why, outside the standalone range, without the adapter and without its hook',()=>{
 let f=fixture();f.context.netMode=3;assert.match(f.run('install').reason,/standalone range/);
 f=fixture({controllerName:'[BP_SpectrePlayerController_C_1]'});assert.match(f.run('').reason,/standalone range/);
 f=fixture();f.context.Merged={};assert.match(f.run('install').reason,/standalone range/);
 f=fixture({noAdapter:true});assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture();f.feed.active=false;assert.match(f.run('install').reason,/no damage feedback adapter/);
 f=fixture({noHook:true});const r=f.run('install');assert.equal(r.installed,false);assert.match(r.reason,/version 3\) has no consumer hook/);
 assert.equal('onAnnounce' in f.feed,false);assert.equal(f.context.localKillFeed,null);
 assert.match(f.run('dance').reason,/unknown word/);
});
test('one kill gives one ShowKillEvent with the game objects, and the HUD builds one entry from them',()=>{
 const f=fixture();
 assert.deepEqual(f.run('install'),{installed:true,version:1,attached:true,chained:false,'adapter-version':4});
 assert.equal(f.context.scriptStageWord,'','the word is used once');
 f.feed.announce(bodyhit,{tags:['Effect.Damage.Body'],weapon});
 assert.equal(f.shown.length,0,'a hit that did not kill shows nothing');
 f.feed.announce(killhit,{tags:killtags,weapon});
 assert.equal(f.shown.length,1);
 const [source0,target,causer,handle,tags]=f.shown[0];
 assert.equal(source0,f.mine);assert.equal(target,f.victim);assert.equal(causer,weapon);
 assert.equal(handle.empty,true,'an empty context handle: the context is not recovered');
 assert.deepEqual(tags.GameplayTags.map(t=>t.TagName),killtags);
 const kinds=f.calls.map(c=>c[0]);
 assert.deepEqual(kinds,['native-show','ceremony','hud-layer','native-feed']);
 const message=f.calls.find(c=>c[0]==='native-feed')[1];
 assert.deepEqual([message.KillerDesc,message.VictimDesc,message.KillerTeamNum,message.VictimTeamNum,message.bKillerIsOwner,message.bVictimIsOwner,message.VictimNumAvatarStatesAlive,message.KillerRoundKills,message.InstigatorIcon],
  ['Player','Bot 1',0,1,true,false,0,0,'kill-icon']);
 assert.equal(message.SourceTags,tags);
 assert.equal(f.calls.find(c=>c[0]==='hud-layer')[1],message,'the same message goes to the HUD layer');
 const s=f.state().report();
 assert.deepEqual([s['hits-seen'],s['kills-seen'],s['feed-calls'],s.heard,s['skipped-repeat'],s['tags-unavailable'],s['listening-huds']],[2,1,1,1,0,0,1]);
 assert.deepEqual(plain(s.recent.map(r=>[r.killer,r.victim,r.tags,r['killer-round-kills'],r.sent,r.heard,r.placed])),[['Player','Bot 1',killtags,0,true,1,3]]);
 assert.equal(s.attached,true);assert.deepEqual(plain(s.errors),[]);
});
test('a critical tag picks the critical icon in the HUD, as the bundle does',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(killhit,{tags:['Effect.Asset.Weapon.Shot.Critical']});
 assert.equal(f.calls.find(c=>c[0]==='native-feed')[1].InstigatorIcon,'critical-kill-icon');
});
test('a victim without a player state gets no call and no entry',()=>{
 const f=fixture({noPlayerState:true});f.run('install');
 f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.shown.length,0);assert.equal(f.calls.length,0);
 const s=f.state().report();assert.deepEqual([s['kills-seen'],s['skipped-no-victim-player-state'],s['feed-calls']],[1,1,0]);
});
test('no HUD and no avatar states are counted and nothing is called',()=>{
 let f=fixture({noHud:true});f.run('install');f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.state().report()['skipped-no-hud'],1);assert.equal(f.calls.length,0);
 f=fixture();f.run('install');f.feed.announce(killhit,{tags:killtags},null);
 assert.equal(f.state().report()['skipped-no-avatar-state'],1);assert.equal(f.shown.length,0);
});
test('a second kill announced for the same death is a repeat; the next death is shown again',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(killhit,{tags:killtags});
 f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.shown.length,1);assert.equal(f.state().report()['skipped-repeat'],1);
 // The respawn gives the recycled avatar state a new pawn: a new death.
 f.replacepawn();f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.shown.length,2);
 // Same pawn again, but a damaging hit came in between: also a new death.
 f.feed.announce(bodyhit,{tags:[]});f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.shown.length,3);assert.equal(f.state().report()['skipped-repeat'],1);
});
test('an adapter that passes no tag names gives an empty container and says so',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(killhit,undefined);
 assert.equal(f.shown.length,1);assert.deepEqual(f.shown[0][4].GameplayTags,[]);assert.equal(f.shown[0][2],null);
 assert.equal(f.state().report()['tags-unavailable'],1);
});
test('a HUD call that throws is recorded here and never reaches the adapter',()=>{
 const f=fixture();f.run('install');
 f.hud.ShowKillEvent=()=>{throw Error('hud failed');};
 f.feed.announce(killhit,{tags:killtags});
 assert.deepEqual(f.feed.errors,[]);
 const s=f.state().report();assert.equal(s['feed-calls'],0);assert.match(s.errors[0],/show: Error: hud failed/);
});
test('an error anywhere in the candidate stays in its own errors and never reaches the adapter',()=>{
 const f=fixture();f.run('install');
 // A failure outside the guarded HUD call: building the empty context handle throws.
 f.context.FGameplayEffectContextHandle=class{constructor(){throw Error('no handle');}};
 f.feed.announce(killhit,{tags:killtags});
 assert.deepEqual(f.feed.errors,[],'the adapter saw nothing thrown');
 const s=f.state().report();assert.equal(s['feed-calls'],0);assert.match(s.errors[0],/no handle/);
 assert.equal(f.shown.length,0);
});
test('a kill skipped for want of a HUD does not make the next kill of the same death a repeat',()=>{
 const f=fixture();f.run('install');
 const gethud=f.pc.GetHUD;f.pc.GetHUD=()=>null;
 f.feed.announce(killhit,{tags:killtags});
 f.pc.GetHUD=gethud;f.feed.announce(killhit,{tags:killtags});
 const s=f.state().report();
 assert.deepEqual([s['skipped-no-hud'],s['skipped-repeat'],s['feed-calls']],[1,0,1]);
});
test('a kill event heard outside the call is counted apart, not as the call\'s own',()=>{
 const f=fixture();f.run('install');
 f.feed.announce(killhit,{tags:killtags});
 f.hud.OnKillEvent.Broadcast(f.mine,f.victim,null,null,null);
 const s=f.state().report();assert.deepEqual([s.heard,s['heard-outside']],[1,1]);
 const st=f.state();f.run('remove');f.hud.OnKillEvent.Broadcast(f.mine,f.victim,null,null,null);
 assert.equal(st['heard-outside'],1,'nothing counted after removal');
});
test('nothing is sent once the session is no longer the standalone range',()=>{
 const f=fixture();f.run('install');
 f.context.currentController={};f.feed.announce(killhit,{tags:killtags});
 f.context.currentController=f.pc;f.context.netMode=3;f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.shown.length,0);assert.equal(f.state().report()['hits-seen'],0);
});
test('an open sound recording gets a marker per call',()=>{
 const f=fixture({capture:true});f.run('install');f.feed.announce(killhit,{tags:killtags});
 assert.deepEqual(f.marks,['kill-feed sent heard 1']);
});
test('a consumer already on the hook keeps every hit, first; dispose puts it back',()=>{
 const f=fixture();const seen=[];const other=(entry)=>seen.push(entry.kill);
 f.feed.onAnnounce=other;
 assert.equal(f.run('install').chained,true);
 f.feed.announce(bodyhit,{tags:[]});f.feed.announce(killhit,{tags:killtags});
 assert.deepEqual(seen,[false,true]);assert.equal(f.shown.length,1);
 f.run('remove');assert.equal(f.feed.onAnnounce,other);
});
test('report and remove words; installing twice keeps one consumer; dispose restores exactly what it replaced',()=>{
 const f=fixture();
 assert.deepEqual(f.run('report'),{installed:false});
 assert.deepEqual(f.run('remove'),{disposed:false});
 f.run('install');
 const consumer=f.feed.onAnnounce,state=f.state();
 assert.deepEqual(f.run('install'),{installed:true,'already-installed':true});assert.equal(f.feed.onAnnounce,consumer);assert.equal(f.state(),state);
 f.feed.announce(killhit,{tags:killtags});
 assert.equal(f.hud.OnKillEvent.bound.size,1);
 assert.equal(f.run('report')['feed-calls'],1);
 assert.deepEqual(f.run('remove'),{disposed:true});
 assert.equal(f.feed.onAnnounce,null,'the hook holds what it held before');
 assert.equal(f.hud.OnKillEvent.bound.size,0,'its own HUD listener is gone');
 assert.equal(f.context.localKillFeed,null);assert.equal(state.active,false);
 f.feed.announce(killhit,{tags:killtags});assert.equal(f.shown.length,1);
 const other=()=>{};f.feed.onAnnounce=other;state.dispose();assert.equal(f.feed.onAnnounce,other,'a later consumer is left alone');
});
test('a reinstalled adapter leaves the candidate detached; sending the file again attaches to the new one',()=>{
 const f=fixture();f.run('install');
 f.context.localDamageFeedback={active:true,version:4,controller:f.pc,onAnnounce:null};
 assert.equal(f.state().report().attached,false);
 assert.equal(f.run('install').attached,true);
 assert.equal(typeof f.context.localDamageFeedback.onAnnounce,'function');assert.equal(f.feed.onAnnounce,null,'and lets go of the old one');
});
test('names rule: result labels and own local names are lower-case or hyphenated and never a forbidden word',()=>{
 const forbidden=['listeners','method','pos','property','size'];
 const code=source.split('\n').filter(l=>!l.startsWith('//')).join('\n');
 const labels=new Set();
 for(const m of code.matchAll(/'([A-Za-z-]+)':/g))labels.add(m[1]);
 for(const m of code.matchAll(/[{,]([A-Za-z]+):/g))labels.add(m[1]);
 for(const m of code.matchAll(/state\[(?:'|")([^'"]+)/g))labels.add(m[1]);
 for(const label of labels){assert.match(label,/^[a-z-]+$/,'label '+label);assert.ok(!forbidden.includes(label),'label '+label);}
 const locals=new Set();
 for(const m of code.matchAll(/\b(?:const|let|var)\s+(?:\[([^\]]+)\]|([A-Za-z_$][\w$]*))/g))for(const n of (m[1]||m[2]).split(','))locals.add(n.trim());
 for(const m of code.matchAll(/function\s*\(([^)]*)\)/g))for(const n of m[1].split(','))if(n.trim())locals.add(n.trim());
 for(const m of code.matchAll(/\(?([A-Za-z_$][\w$,]*)\)?=>/g))for(const n of m[1].split(','))if(n.trim())locals.add(n.trim());
 for(const name of locals){assert.match(name,/^[a-z]+$/,'local '+name);assert.ok(!forbidden.includes(name),'local '+name);}
 assert.ok(locals.has('killerstate')&&locals.has('victimstate'),'the scan found the locals');
});
test('the setup step is the candidate from its first code line on',()=>{
 const step=fs.readFileSync(path.join(root,'mod/restore-local-kill-feed.js'),'utf8');
 const code=t=>t.slice(t.indexOf('(function(){'));
 assert.equal(code(step),code(source));
 const f=fixture();assert.equal(f.run('',step).installed,true,'with no word the step installs');
});

// With the real candidate adapter (mod/candidate/damage-feedback-v4.js) in front, driven by a
// restated order of the armour calculation's library calls (as tools/test-victim-events.cjs does):
// proves that one kill gives one call, after the shooter's notification and the kill sounds' call,
// and that a further shot into the dead dummy gives none.
const adaptersource=fs.readFileSync(path.join(root,'mod/candidate/damage-feedback-v4.js'),'utf8');
test('behind the real v4 adapter: one entry per kill, after the shooter is told and the kill sounds are asked for',()=>{
 const f=fixture({noAdapter:true});
 const order=[];let timers=[],nextid=1;
 const c=f.context;
 Object.assign(f.local,{DidDamage:delegate(),ClientNotifyDidDamage(owned,victim,info){order.push('notify');this.DidDamage.Broadcast(owned,victim,info);},GetNumKillsThisRound:()=>0});
 Object.assign(f.dummystate,{BP_InformAboutKill(){order.push('kill-sounds');}});
 Object.assign(f.mine,{GetOwningPlayerState:()=>f.local,GetOwner:()=>f.local});
 Object.assign(f.victim,{hp:100,ar:0,GetOwningPlayerState:()=>f.dummystate,GetOwner:()=>f.dummystate,getHealth(){return this.hp;},getArmor(){return this.ar;},IsLastLivingAvatar:()=>true});
 const Calc={GetAbilitySystemComponent:(params,index)=>params.asc[index],AddModValueToExecutionOutput:()=>undefined,
  GetExecutionTags:params=>({GameplayTags:params.tags.map(TagName=>({TagName}))}),GetExecutionSourceEquippableItem:()=>weapon};
 Object.assign(c,{setTimeout:fn=>{const id=nextid++;timers.push({id,f:fn});return id;},clearTimeout:id=>{timers=timers.filter(t=>t.id!==id);},
  LibSpectreGameplay:Object.assign({},c.LibSpectreGameplay,{GetGameplayAttributeFromSet:(set,name)=>({AttributeName:name})}),USpectreHealthSet:{},
  USpectreBaseGameplayEffectExecutionCalculation:Calc,
  ASpectreAvatarState:{Cast:o=>o===f.victim||o===f.mine?o:null},ASpectrePlayerState:{Cast:o=>o===f.local||o===f.dummystate?o:null},
  FNotifyDidDamageInfo:class{constructor(){this.bKillShot=false;this.bHeadShot=false;this.bDidBreakArmor=false;this.ArmorDamage=0;}}});
 const original=f.hud.ShowKillEvent;f.hud.ShowKillEvent=function(...a){order.push('show-kill-event');return original.apply(this,a);};
 const shoot=(health,tags)=>{
  const params={asc:[{OwnerActor:f.mine},{OwnerActor:f.victim}],tags};
  Calc.GetAbilitySystemComponent(params,0);Calc.GetAbilitySystemComponent(params,1);
  Calc.AddModValueToExecutionOutput({AttributeName:'Armor'},{},0,0);
  Calc.AddModValueToExecutionOutput({AttributeName:'Health'},{},0,health);
  f.victim.hp=Math.max(0,f.victim.hp+health);
  const due=timers;timers=[];for(const t of due)t.f();
 };
 assert.equal(f.run('',adaptersource).hooked,true);
 assert.equal(f.run('install').attached,true);
 shoot(-40,['Effect.Damage.Body']);
 shoot(-60,killtags);
 shoot(-60,killtags);
 assert.deepEqual(order,['notify','notify','kill-sounds','show-kill-event']);
 const s=f.state().report(),adapter=c.localDamageFeedback.report();
 assert.equal(adapter.kills,1);assert.equal(adapter.notApplied,1,'the shot into the dead dummy is not announced');
 assert.deepEqual([s['hits-seen'],s['kills-seen'],s['feed-calls'],s.heard],[2,1,1,1]);
 assert.deepEqual(plain(s.recent[0].tags),killtags);assert.equal(f.shown[0][2],weapon);
 // The range's leave handler disposes the adapter: the candidate is then detached.
 c.localDamageFeedback.dispose();
 assert.equal(f.state().report().attached,false);
 f.run('remove');assert.equal(f.hud.OnKillEvent.bound.size,0);
});
