'use strict';
// Offline check of mod/probe/aim-matrix.js on stand-ins for the game objects it reads and the
// engine's test input. The stand-in body has a weapon whose aim progress follows the AltFire
// input (200 ms in, 170 ms out) and a drawn sight that follows the progress 16 ms late, or
// stands still when the test freezes it. It shows the words, the guards (standalone range
// only, stillness before anything is sent, a hand on the controls stops the run and releases
// what is held), what each set sends and when, which reads each read mode makes, the rows,
// the paging, the probe's own verdicts, and that nothing is written to a game object.
// It cannot say what the real objects answer or whether the real game takes these inputs.
// ENV AIM_MATRIX=<file> runs the same checks on another copy (used to break it on purpose).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const file=process.env.AIM_MATRIX||path.join(root,'mod/probe/aim-matrix.js');
const source=fs.readFileSync(file,'utf8');
const FRAME=4;

function fixture(opt={}){
 const writes=[],sent=[],calls={};
 const count=name=>{calls[name]=(calls[name]||0)+1;};
 const guard=(label,o)=>new Proxy(o,{set(t,k,v){writes.push(label+'.'+String(k));t[k]=v;return true;},defineProperty(t,k,d){writes.push(label+'.'+String(k));return Reflect.defineProperty(t,k,d);}});
 let clock=5000000,frame=100;const timers=new Map();let nextId=1;
 const world={alt:0,a:0,sight:0,history:[],freeze:false,view:{Pitch:0,Yaw:10},keys:new Set(),axes:{},maps:['PracticeMode'],menuToggleCloses:opt.menuToggleCloses!==false,menuBackCloses:opt.menuBackCloses!==false,
  menuClearCloses:opt.menuClearCloses!==false,menuOpens:opt.menuOpens!==false,speed:0,tags:new Set(),turned:0,otherController:false,weapon:'BP_Pistol_SemiAuto_C_2147479396'};
 class FKey{constructor(){this.KeyName='';}}
 class FGameplayTag{constructor(){this.TagName='';}}
 const weapon=guard('weapon',{GetOwnerViewStateADSProgress:()=>world.a,GetCurrentState:()=>4,GetADSOutDuration:()=>0.17,toString:()=>'['+world.weapon+' - <<ASpectreWeapon>>]'});
 const pawnBody={GetPrimaryEquippedItem:()=>opt.noWeapon?null:weapon,GetADSFrac:()=>world.sight,GetViewStateADSFrac:()=>world.a,GetCurrentADSInDuration:()=>0.2,
  GetControlRotation:()=>{count('control-rotation');return {Pitch:world.view.Pitch,Yaw:world.view.Yaw};},
  GetVelocity:()=>{count('velocity');return {X:world.speed,Y:0,Z:0};},hasTag:tag=>{count('has-tag');return world.tags.has(tag.TagName);},
  GetScreenSpaceOpticOffsets:()=>{count('optic');return {X:0,Y:0};},GetWeaponAimRotation:()=>{count('aim-rotation');return {Pitch:0,Yaw:0,Roll:0};},
  toString:()=>'[BP_Spectre_Pawn_FT_C_2147479411 - <<ASpectrePlayerPawn>>]'};
 const pawn=guard('pawn',pawnBody);
 const scheme=guard('scheme',{GetActiveActionMapsBP:()=>world.maps.slice()});
 const hud=guard('hud',{GetMenuStackManager:()=>({CurrentFocusScreen:{HandleBackPressed:()=>{count('back');if(world.menuBackCloses)world.maps=world.maps.filter(m=>m!=='BuyMenu');}}}),
  getInGameMenuContainer:()=>({MainLayer:{ClearScreens:()=>{count('clear');if(world.menuClearCloses)world.maps=world.maps.filter(m=>m!=='BuyMenu');}}})});
 const pc=guard('controller',{K2_GetPawn:()=>opt.noPawn?null:pawn,IsInputKeyDown:k=>{count('key-down');return k.KeyName==='RightMouseButton'?!!world.alt:world.keys.has(k.KeyName);},
  PlayerInput:{CurrentInputScheme:scheme},PlayerCameraManager:{GetFOVAngle:()=>{count('fov');return 103;}},GetHUD:()=>hud,
  toString:()=>opt.menuController?'[BP_SpectrePlayerControllerForMenu_C_1]':'[BP_SpectreShootingRangeController_C_2147480209 - <<APlayerController>>]'});
 const input=(controller,action,event)=>{
  if(opt.inputThrows===action)throw new Error('input refused');
  sent.push([clock-world.began,action,event]);
  if(action==='AltFire')world.alt=event===0?1:0;
  if(action==='TogglePurchaseMenu'&&event===0){
   if(world.maps.includes('BuyMenu')){if(world.menuToggleCloses)world.maps=world.maps.filter(m=>m!=='BuyMenu');}
   else if(world.menuOpens)world.maps=world.maps.concat(['BuyMenu']);
  }
 };
 const axis=(controller,name,value)=>{sent.push([clock-world.began,name,value]);if(name==='Turn'){world.turned++;world.view.Yaw+=value;}else world.axes[name]=value;};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>opt.netMode||0},
  LibGameplay:{GetPlayerController:()=>world.otherController?{}:pc},
  LibGameplayTag:{HasTag:(c,tag)=>c.has(tag.TagName)},
  LibSystem:{GetFrameCount:()=>{count('frame-count');return frame;}},
  UMTInputBlueprintFunctionLibrary:opt.noInput?{}:{'^AAgNh6FqdtXuHkP3IqNE87lBE':input,'^AAcN8ZpFIEUU5jP4ytMSocxbD':axis},
  FKey,FGameplayTag,
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 if(opt.merged)ctx.Merged=true;
 if(!opt.noWorld)ctx.GWorld={};
 ctx.global=ctx;
 vm.createContext(ctx);
 world.began=clock;
 const send=word=>{ctx.scriptStageWord=word;const text=vm.runInContext(source,ctx);try{return JSON.parse(text);}catch(e){return text;}};
 // One rendered frame: the body's aim moves, the sight follows 16 ms late unless frozen, then the timers fire once.
 const step=()=>{
  clock+=FRAME;frame++;
  world.a=world.alt?Math.min(1,world.a+FRAME/200):Math.max(0,world.a-FRAME/170);
  world.history.push(world.a);
  if(!world.freeze)world.sight=world.history[Math.max(0,world.history.length-5)];
  if(opt.onFrame)opt.onFrame(world,clock-world.began);
  for(const [id,tm] of Array.from(timers))if(timers.has(id))tm.f();
 };
 const advance=ms=>{const end=clock+ms;while(clock<end)step();};
 const begin=word=>{world.began=clock;return send(word);};
 const collectAll=()=>{const first=send('collect');let rows=first.rows?first.rows.slice():[];const sizes=[JSON.stringify(first).length];
  for(let p=2;p<=(first.pages||1);p++){const next=send('collect-'+p);sizes.push(JSON.stringify(next).length);rows=rows.concat(next.rows);}
  return {first,rows,sizes};};
 return {ctx,world,send,begin,advance,step,collectAll,timers,writes,sent,calls,pawn,pc};
}
const downs=(f,action)=>f.sent.filter(e=>e[1]===action&&e[2]===0).map(e=>e[0]);
const ups=(f,action)=>f.sent.filter(e=>e[1]===action&&e[2]===1).map(e=>e[0]);
const near=(got,want,slack,what)=>assert.ok(Math.abs(got-want)<=slack,`${what}: ${got} is not within ${slack} of ${want}`);
const finish=(f,word)=>{const s=f.begin(word);assert.equal(s.run.started,true,JSON.stringify(s));f.advance(s.run['duration-ms']+50);return s;};

test('words: Aux without a world, the standalone range only, the sets, an unknown word, the word is cleared',()=>{
 assert.equal(fixture({noWorld:true}).send('sets'),'Aux');
 for(const o of [{netMode:1},{menuController:true},{merged:true}])assert.match(fixture(o).send('run-stand').refused,/standalone range required/);
 const f=fixture();
 const sets=f.send('sets').sets;
 assert.deepEqual(Object.keys(sets).sort(),['air','fire','first','menu','mid','move','sprint','stand','swap','switch','taps','turn']);
 assert.deepEqual(sets.stand.trials,['stand','stand','stand','stand-long-rest','stand']);
 assert.deepEqual(sets.taps.trials,['tap-30','tap-30','tap-30','tap-60','tap-60','tap-60','tap-100','tap-100','tap-100','tap-150','tap-150','tap-150']);
 for(const k of Object.keys(sets)){assert.ok(sets[k]['duration-ms']>3000&&sets[k]['duration-ms']<45000,k+' '+sets[k]['duration-ms']);assert.ok(!sets[k].trials.includes('back-up'));}
 assert.equal(f.ctx.scriptStageWord,'','the word is taken and cleared');
 assert.equal(f.send('nonsense').unknown,true);
 assert.equal(f.send('state').unknown,false);
 assert.match(f.send('collect').error,/no run/);
 assert.match(f.send('run-nosuch').run.error,/no such set/);
 assert.equal(f.sent.length,0);
});

test('stand: nothing before the stillness check, five holds of 700 ms after their rests, ends by duration with nothing held',()=>{
 const f=fixture();
 const s=f.begin('run-stand');
 assert.equal(s.run.started,true);assert.equal(s.run.reads,'s');assert.equal(s.run.facts['in-hand'],'BP_Pistol_SemiAuto_C');
 assert.deepEqual(s.run.facts['maps-before'],['PracticeMode']);
 f.advance(1300);assert.equal(f.sent.length,0,'rest of 900 ms after the 500 ms lead');
 f.advance(s.run['duration-ms']);
 const d=downs(f,'AltFire'),u=ups(f,'AltFire');
 assert.equal(d.length,5);assert.equal(u.length,5);
 near(d[0],1400,2*FRAME,'first press');
 d.forEach((t,i)=>near(u[i]-t,700,FRAME,'hold '+i));
 near(d[1]-u[0],900+900,2*FRAME,'observe then rest');
 near(d[3]-u[2],900+2500,2*FRAME,'the long rest');
 assert.equal(f.sent.filter(e=>e[1]!=='AltFire').length,0,'nothing but the aim input');
 const c=f.collectAll();
 assert.equal(c.first.why,'duration');
 assert.equal(c.first.columns.length,12);
 assert.ok(c.rows.every(r=>r.length===12));
 assert.deepEqual(c.first.trials.map(t=>t.press.length),[1,1,1,1,1]);
 assert.equal(c.first.counts.trials,5);assert.equal(c.first.counts['sight-late'],0);assert.equal(c.first.counts.stuck,0);assert.equal(c.first.counts['no-answer'],0);
 for(const v of c.first.verdicts){
  assert.ok(v['aim-first']!==null&&v['aim-first']<=3*FRAME,'aim-first '+v['aim-first']);
  near(v['aim-in'],200,3*FRAME,'aim-in');near(v['sight-in'],216,3*FRAME,'sight-in');
  near(v['aim-out'],170,3*FRAME,'aim-out');near(v['sight-out'],186,3*FRAME,'sight-out');
 }
 assert.equal(f.timers.size,0,'the sampling timer is gone');
});

test('rows: every frame inside a transition, thinned at rest and on the plateau, the trial index, the pages',()=>{
 const f=fixture();finish(f,'run-stand');
 const c=f.collectAll();
 const t0=c.first.trials[0],press=t0.press[0],release=t0.release[0];
 const inside=c.rows.filter(r=>r[0]>=press&&r[0]<press+200);
 assert.ok(inside.length>=45,'one row per frame while aiming in: '+inside.length);
 const plateau=c.rows.filter(r=>r[0]>=press+450&&r[0]<release);
 assert.ok(plateau.length>=3&&plateau.length<=8,'thinned on the plateau: '+plateau.length);
 const rest=c.rows.filter(r=>r[0]>=release+450&&r[0]<release+850);
 assert.ok(rest.length>=1&&rest.length<=10,'thinned at rest: '+rest.length);
 assert.ok(c.rows.every((r,i)=>i===0||r[0]>c.rows[i-1][0]),'rows in time order');
 assert.deepEqual([...new Set(c.rows.map(r=>r[11]))],[0,1,2,3,4]);
 assert.ok(c.rows.filter(r=>r[2]===1).every(r=>r[3]===1),'the key reads down while the button is held');
 assert.ok(c.sizes.every(n=>n<49000),'every page under the reply limit: '+c.sizes);
 assert.equal(c.first.total,c.rows.length);
 assert.match(f.send('collect-99').error,/no such page/);
});

test('a frozen sight is seen: late on the way in, stuck after the release, and its rows are kept',()=>{
 let f=fixture({onFrame:(w,ms)=>{w.freeze=ms>1350&&ms<1800;}});
 finish(f,'run-stand');
 let c=f.collectAll();
 assert.equal(c.first.verdicts[0]['sight-late'],1);assert.ok(c.first.verdicts[0]['sight-first']>300);
 assert.equal(c.first.counts['sight-late'],1);assert.equal(c.first.verdicts[1]['sight-late'],0);
 f=fixture({onFrame:(w,ms)=>{w.freeze=ms>2000&&ms<2900;}});
 finish(f,'run-stand');
 c=f.collectAll();
 assert.equal(c.first.verdicts[0].stuck,1);assert.equal(c.first.counts.stuck,1);assert.equal(c.first.verdicts[1].stuck,0);
 const release=c.first.trials[0].release[0];
 assert.ok(c.rows.filter(r=>r[0]>release+300&&r[0]<release+700).length>80,'full rate while the sight stands away from the weapon');
});

test('guards: a moving view or a held key before the start, a hand on the controls later, a changed controller',()=>{
 let f=fixture({onFrame:(w,ms)=>{if(ms===200)w.view.Yaw+=1;}});
 f.begin('run-stand');f.advance(3000);
 assert.equal(f.send('collect').why,'player-active-before-start');assert.equal(f.sent.length,0);
 f=fixture();f.world.keys.add('W');f.begin('run-stand');f.advance(3000);
 assert.equal(f.send('collect').why,'player-active-before-start');assert.equal(f.sent.length,0);
 f=fixture({onFrame:(w,ms)=>{if(ms===1600)w.view.Pitch+=0.5;}});
 f.begin('run-stand');f.advance(4000);
 const c=f.send('collect');
 assert.equal(c.why,'player-input-detected');assert.ok(c.ended<1700);
 assert.equal(downs(f,'AltFire').length,1);assert.equal(ups(f,'AltFire').length,1,'the held aim input was released');
 assert.equal(f.world.alt,0);assert.equal(f.timers.size,0);
 f=fixture({onFrame:(w,ms)=>{if(ms===1500)w.otherController=true;}});
 f.begin('run-stand');f.advance(3000);
 assert.equal(f.world.alt,0);
 const changed=f.send('collect');
 assert.equal(changed.why,'the controller changed');assert.ok(changed.ended<1600);
});

test('refusals: a run already going, a feel probe, a first-aim take, no test input, no body',()=>{
 let f=fixture();f.begin('run-stand');f.advance(100);
 assert.match(f.send('run-taps').run.error,/already going/);
 f=fixture();f.ctx.feelProbe={running:true};assert.match(f.send('run-stand').run.error,/feel probe/);
 f=fixture();f.ctx.firstAim={takes:[{running:true}]};assert.match(f.send('run-stand').run.error,/first-aim/);
 assert.match(fixture({noInput:true}).send('run-stand').run.error,/test input unavailable/);
 assert.match(fixture({noPawn:true}).send('run-stand').run.error,/no body/);
 f=fixture({inputThrows:'AltFire'});f.begin('run-stand');f.advance(3000);
 assert.equal(f.send('collect').why,'an input could not be sent');
});

test('taps and mid: the releases come 30, 60, 100 and 150 ms after the press; half way in; a second press half way out',()=>{
 let f=fixture();finish(f,'run-taps');
 let d=downs(f,'AltFire'),u=ups(f,'AltFire');
 assert.equal(d.length,12);
 [30,60,100,150].forEach((ms,k)=>{for(let i=0;i<3;i++)near(u[k*3+i]-d[k*3+i],ms,FRAME,'tap '+ms);});
 let c=f.collectAll();
 assert.equal(c.first.counts.trials,12);assert.equal(c.first.counts['no-answer'],0);assert.equal(c.first.counts.stuck,0);
 f=fixture();finish(f,'run-mid');
 d=downs(f,'AltFire');u=ups(f,'AltFire');
 assert.equal(d.length,9);assert.equal(u.length,9);
 for(let i=0;i<3;i++)near(u[i]-d[i],100,FRAME,'release half way in');
 for(let i=0;i<3;i++){near(u[3+2*i]-d[3+2*i],600,FRAME,'first hold');near(d[4+2*i]-u[3+2*i],85,FRAME,'press half way out');near(u[4+2*i]-d[4+2*i],600,FRAME,'second hold');}
 c=f.collectAll();
 assert.deepEqual(c.first.trials.filter(t=>t.name==='press-mid-out').map(t=>t.press.length),[2,2,2]);
});

test('move and sprint: the axes go back to 0, the sprint input is down before the aim, the aim comes 30 ms after its release',()=>{
 let f=fixture();finish(f,'run-move');
 assert.equal(f.world.axes.MoveForward,0);assert.equal(f.world.axes.MoveRight,0);
 assert.equal(downs(f,'AltFire').length,8);assert.equal(ups(f,'AltFire').length,8);
 let c=f.collectAll();
 assert.deepEqual(c.first.trials.filter(t=>!t.quiet).map(t=>t.name),['run-forward','run-back','run-forward','run-back','strafe-right','strafe-left','strafe-right','strafe-left']);
 const quiet=c.first.trials.map((t,i)=>t.quiet?i:-1).filter(i=>i>=0);
 assert.deepEqual(quiet,[0,5]);assert.ok(c.rows.every(r=>!quiet.includes(r[11])),'no rows for the steps that only move the body');
 const forward=f.sent.filter(e=>e[1]==='MoveForward'&&e[2]===1).map(e=>e[0]);
 near(downs(f,'AltFire')[0]-forward[0],500,FRAME,'aim 500 ms into the run');
 f=fixture();finish(f,'run-sprint');
 const sd=downs(f,'UseSprintHold'),su=ups(f,'UseSprintHold'),d=downs(f,'AltFire');
 assert.equal(sd.length,6);assert.equal(su.length,6);assert.equal(d.length,6);
 for(let i=0;i<3;i++){assert.ok(sd[i]<d[i]&&d[i]<su[i],'aim while the sprint input is held');near(d[i]-sd[i],400,FRAME,'aim 400 ms after sprint');}
 for(let i=3;i<6;i++)near(d[i]-su[i],30,FRAME,'aim 30 ms after the sprint release');
 assert.equal(f.world.axes.MoveForward,0);
});

test('fire, air, switch, swap: what is pressed before the aim and how long before',()=>{
 let f=fixture();finish(f,'run-fire');
 let d=downs(f,'AltFire');
 assert.equal(downs(f,'Fire').length,5);assert.equal(ups(f,'Fire').length,5);assert.equal(downs(f,'Reload').length,2);
 for(let i=0;i<3;i++)near(d[i]-downs(f,'Fire')[i],120,FRAME,'aim after the shot');
 for(let i=0;i<2;i++)near(d[3+i]-downs(f,'Reload')[i],300,FRAME,'aim into the reload');
 f=fixture();finish(f,'run-air');
 d=downs(f,'AltFire');assert.equal(d.length,3);
 for(let i=0;i<3;i++)near(d[i]-downs(f,'Jump')[i],120,FRAME,'aim after the jump');
 f=fixture();finish(f,'run-switch');
 d=downs(f,'AltFire');assert.equal(d.length,4);
 near(d[0]-downs(f,'SecondaryWeapon')[0],1000,FRAME,'aim after the secondary');near(d[1]-downs(f,'PrimaryWeapon')[0],1000,FRAME,'aim after the primary');
 f=fixture();finish(f,'run-swap');
 d=downs(f,'AltFire');assert.equal(d.length,5);assert.equal(downs(f,'UseDualitySwap').length,2);assert.equal(ups(f,'UseDualitySwap').length,2);
 near(d[0]-downs(f,'UseDualitySwap')[0],2500,FRAME,'aim after the swap');near(d[2]-downs(f,'UseDualitySwap')[1],2500,FRAME,'aim after the swap back');
 f=fixture();finish(f,'run-first');
 d=downs(f,'AltFire');assert.equal(d.length,3);near(d[0],500,2*FRAME,'the first aim as soon as the check allows');
});

test('menu: opened and closed with the action; the fallbacks; a menu that stays open stops the run',()=>{
 let f=fixture();finish(f,'run-menu');
 let c=f.send('collect');
 assert.equal(c.facts['menu-opened'],'yes');assert.equal(c.facts['menu-closed'],'by the action');assert.deepEqual(c.facts['maps-in-menu'],['PracticeMode','BuyMenu']);
 assert.deepEqual(c.facts['maps-after'],['PracticeMode']);assert.equal(c.why,'duration');
 assert.equal(downs(f,'TogglePurchaseMenu').length,2);assert.equal(ups(f,'TogglePurchaseMenu').length,2);
 assert.deepEqual(c.trials.filter(t=>!t.quiet).map(t=>t.press.length),[1,1,1,1]);
 f=fixture({menuToggleCloses:false});finish(f,'run-menu');
 c=f.send('collect');assert.equal(c.facts['menu-closed'],'by the screen\'s back');assert.equal(f.calls.back,1);assert.equal(c.why,'duration');
 f=fixture({menuToggleCloses:false,menuBackCloses:false});finish(f,'run-menu');
 c=f.send('collect');assert.equal(c.facts['menu-closed'],'by clearing the layer');assert.equal(f.calls.clear,1);
 f=fixture({menuToggleCloses:false,menuBackCloses:false,menuClearCloses:false});finish(f,'run-menu');
 c=f.send('collect');assert.equal(c.why,'menu-left-open');assert.equal(c.facts['menu-closed'],'no');
 assert.equal(downs(f,'AltFire').length,1,'only the aim before the menu was made');assert.equal(f.world.alt,0);
 f=fixture({menuOpens:false});finish(f,'run-menu');
 c=f.send('collect');assert.equal(c.facts['menu-opened'],'no');assert.equal(c.why,'duration');
});

test('turn: the view is pushed on every frame of the two turning holds only, and that does not stop the run',()=>{
 const f=fixture();finish(f,'run-turn');
 const c=f.send('collect');
 assert.equal(c.why,'duration');
 const pushes=f.sent.filter(e=>e[1]==='Turn').map(e=>e[0]);
 const turning=c.trials.filter(t=>t.name==='turning');
 assert.equal(turning.length,2);
 assert.ok(pushes.length>2*400);
 assert.ok(pushes.every(t=>turning.some(tr=>t>=tr.start-310&&t<=tr.end)),'only inside the turning trials');
 assert.ok(c.facts['yaw-after']>c.facts['yaw-before']+5);
});

test('reads: the owner\'s recorder\'s set, the default, and the older probes\' reads as a control',()=>{
 let f=fixture();finish(f,'run-stand-w');
 let c=f.collectAll();
 assert.equal(c.first.reads,'w');assert.ok(c.rows.every(r=>r[1]===null&&r[7]===null&&r[8]===null));
 for(const k of ['velocity','has-tag','frame-count','optic','aim-rotation','fov'])assert.equal(f.calls[k],undefined,k);
 f=fixture();f.world.speed=503;f.world.tags.add('Ability.Status.Sprinting');finish(f,'run-stand');
 c=f.collectAll();
 assert.ok(c.rows.every(r=>r[7]===503&&r[8]===1&&typeof r[1]==='number'));
 assert.ok(c.rows[c.rows.length-1][1]>c.rows[0][1]);
 for(const k of ['optic','aim-rotation','fov'])assert.equal(f.calls[k],undefined,k);
 const perFrame=f.calls['control-rotation']/(c.first.samples||1);
 assert.ok(perFrame<0.2,'the control rotation is read on every eighth sample only: '+perFrame);
 f=fixture();finish(f,'run-stand-a');
 c=f.send('collect');assert.equal(c.reads,'a');assert.deepEqual(c.missing,[]);
 assert.ok(f.calls.optic>1000&&f.calls['aim-rotation']>1000&&f.calls.fov>1000);
});

test('nothing is written to a game object; stop and dispose release and remove; the file fits the bridge\'s script buffer',()=>{
 for(const set of ['stand','move','sprint','fire','menu','swap','turn']){const f=fixture();finish(f,'run-'+set);f.collectAll();assert.deepEqual(f.writes,[],set);}
 let f=fixture();f.begin('run-stand');f.advance(1500);
 assert.equal(f.world.alt,1);
 assert.equal(f.send('stop').stopped,true);assert.equal(f.world.alt,0);assert.equal(f.timers.size,0);
 assert.equal(f.send('collect').why,'stopped by the stage');
 f=fixture();f.begin('run-sprint');f.advance(3700);
 assert.equal(f.world.axes.MoveForward,1);assert.equal(f.sent.filter(e=>e[1]==='UseSprintHold').length,1,'forward and the sprint input are held when the run is disposed');
 assert.equal(f.send('dispose').disposed,true);
 assert.equal(f.ctx.aimMatrix,null);assert.equal(f.world.axes.MoveForward,0);assert.equal(f.timers.size,0);
 const last=name=>f.sent.filter(e=>e[1]===name).pop();
 assert.equal(last('UseSprintHold')[2],1);
 assert.ok(fs.statSync(file).size<60000,'under the 65,535 bytes the bridge reads, with room for the runner\'s prefix');
 assert.ok(!/[^\x00-\x7f]/.test(source),'plain ASCII');
});

test('many rows: a sight that never follows fills several pages, each under the reply limit, and no row is lost between them',()=>{
 const f=fixture({onFrame:(w)=>{w.freeze=true;w.sight=0.5;}});
 finish(f,'run-taps');
 const c=f.collectAll();
 assert.ok(c.first.pages>=2,'pages: '+c.first.pages);
 assert.ok(c.sizes.every(n=>n<49000),'sizes: '+c.sizes);
 assert.equal(c.rows.length,c.first.total);
 assert.ok(c.rows.every((r,i)=>i===0||r[0]>c.rows[i-1][0]));
 assert.equal(c.first.dropped,0);
});

test('a no-answer is counted: the weapon does not move at all',()=>{
 const f=fixture({onFrame:(w)=>{w.a=0;w.sight=0;}});
 finish(f,'run-stand');
 const c=f.send('collect');
 assert.equal(c.counts['no-answer'],5);
 assert.ok(c.verdicts.every(v=>v['aim-first']===null&&v['aim-in']===null));
});

test('end to end: the saved replies of a run are read by tools/pending/allnight/aim/read-aim-matrix.py',t=>{
 const {spawnSync}=require('node:child_process'),os=require('node:os');
 const reader=path.join(root,'tools/pending/allnight/aim/read-aim-matrix.py');
 if(spawnSync('python',['--version']).status!==0||!fs.existsSync(reader)){t.skip('python or the reader is not here');return;}
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'aim-matrix-'));
 try{
  // As the runner saves script stages: feel-<tag>-script-<n>-<file name>-<word>.json.
  const record=(tag,opt,words)=>{
   const f=fixture(opt);let n=0;
   const save=(word,reply)=>fs.writeFileSync(path.join(folder,`feel-${tag}-script-${++n}-aim-matrix-${word}.json`),JSON.stringify(reply));
   for(const word of words){
    const s=f.begin(word);save(word,s);f.advance(s.run['duration-ms']+50);
    const first=f.send('collect');save('collect',first);
    for(let p=2;p<=first.pages;p++)save('collect-'+p,f.send('collect-'+p));
   }
  };
  const read=tag=>{const r=spawnSync('python',[reader,tag,folder],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout;};
  record('clean',{},['run-stand','run-taps','run-mid','run-move','run-menu']);
  let text=read('clean');
  assert.match(text,/no press was flagged LATE, STUCK or NOANSWER/);
  assert.doesNotMatch(text,/PROBLEM|NOT A FULL RUN|differs from this reading/);
  assert.match(text,/run 5: set menu/);assert.match(text,/menu-closed: by the action/);
  assert.match(text,/stand\s+stand\s+BP_Pistol_SemiAuto_C\s+s\s+n=4/);
  assert.match(text,/taps\s+tap-30\s+BP_Pistol_SemiAuto_C\s+s\s+n=3/);
  assert.match(text,/mid\s+press-mid-out\s+BP_Pistol_SemiAuto_C\s+s\s+n=6/);
  record('late',{onFrame:(w,ms)=>{w.freeze=ms>1350&&ms<1800;}},['run-stand']);
  text=read('late');
  assert.match(text,/FLAGGED: 1 presses \(run, trial, name, flags\): 1\/0 stand LATE/);
  assert.doesNotMatch(text,/differs from this reading/);
  record('stuck',{onFrame:(w,ms)=>{w.freeze=ms>2000&&ms<2900;}},['run-stand-w']);
  text=read('stuck');
  assert.match(text,/FLAGGED: 1 presses \(run, trial, name, flags\): 1\/0 stand STUCK/);
  assert.match(text,/reads w/);
 }finally{fs.rmSync(folder,{recursive:true,force:true});}
});
