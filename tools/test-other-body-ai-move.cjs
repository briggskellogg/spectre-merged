'use strict';
// Offline check of mod/candidate/other-body-ai-move.js on stand-ins: the player's two
// bodies, the range dummy with an AI controller, a spawn function that makes another
// controller of that class (with a player state, as a bot controller has), possession
// that changes the body's controller, owner and Pawn.PlayerState as the engine's does,
// a move request that walks the body at 300 cm/s, the game's navigation path, the clock
// and the timers. It shows the preconditions (each one refuses without changing
// anything), the one try per entry, the record, the letting go by itself at 3 s, the
// put-back of what possession changed, and that each break ends in a stated reason with
// no controller left behind and no timer running.
// ENV OTHER_BODY_AI_MOVE=<file> runs the same checks on another copy.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(process.env.OTHER_BODY_AI_MOVE||path.join(root,'mod/candidate/other-body-ai-move.js'),'utf8');

function fixture(opt={}){
 const calls=[];
 let clock=8000000;const timers=new Map();let nextId=1;
 const w={leftRange:false,moveCode:2,walking:false,goal:null,possessThrows:false,swapOnPossess:false,sampleThrows:false,pathValid:true,pathPoints:null,aiNoPlayerState:false};
 const AI=function(){};AI.Cast=o=>o&&o.__ai?o:null;
 const ctrlClass={toString:()=>'[BP_Spectre_AI_Controller_C]'};
 const localPs={toString:()=>'[BP_ShootingRangePlayerState_C_1 - <<ASpectrePlayerState>>]'};
 const gs={PlayerArray:[localPs,{toString:()=>'[Bot 1 state]'}]};
 const mkPawn=(label,x,team,extra)=>Object.assign({toString:()=>'['+label+' - <<ASpectrePlayerPawn>>]',x,y:0,team,alive:true,Controller:null,PlayerState:null,owner:null,
  IsAlive(){return this.alive;},GetController(){return this.Controller;},GetTeamNum(){return this.team;},GetLocalRole:()=>2,
  K2_GetActorLocation(){return {X:this.x,Y:this.y,Z:90};},K2_GetActorRotation:()=>({Yaw:0}),GetVelocity(){return {X:this.Controller&&this.Controller.__ai&&w.walking?300:0,Y:0,Z:0};},
  GetOwningPlayerState:()=>localPs,GetOwner(){return this.owner;},SetOwner(o){calls.push('SetOwner '+label);this.owner=o;},
  FixedTickInputProxy:{FixedTickInput:null},GetTransform(){return {Translation:{X:this.x,Y:this.y,Z:90}};},AIControllerClass:{toString:()=>'[AIController]'}},extra||{});
 const pc={toString:()=>'[BP_ShootingRangeController_C_1 - <<APlayerController>>]',PlayerState:localPs};
 const human=mkPawn('BP_Spectre_Pawn_FT_C_1',1200,0,{Controller:pc,PlayerState:localPs,owner:pc,FixedTickInputProxy:{FixedTickInput:{toString:()=>'[input]'}}});
 const body=mkPawn('BP_Spectre_Pawn_FT_C_2',-300,0,{owner:pc});
 const made=[];
 const controllerProto=()=>({__ai:true,GetClass:()=>ctrlClass,pawn:null,destroyed:false,BrainComponent:null,
  Possess(p){calls.push('Possess '+String(p));if(w.possessThrows)throw new Error('possess broke');this.pawn=p;p.Controller=this;p.owner=this;p.PlayerState=this.PlayerState;if(w.swapOnPossess)pc.pawn=body;},
  UnPossess(){calls.push('UnPossess');if(this.pawn){this.pawn.Controller=null;this.pawn.owner=null;this.pawn.PlayerState=null;this.pawn=null;}},
  MoveToLocation(goal,r,a,b,c,d,e,f){calls.push('MoveToLocation');w.goal=goal;if(w.moveCode===2)w.walking=true;return w.moveCode;},
  StopMovement(){calls.push('StopMovement');w.walking=false;},GetMoveStatus(){return w.walking?3:0;},
  StopLogic(){calls.push('StopLogic');},IsMoveInputIgnored:()=>false,
  K2_DestroyActor(){calls.push('destroy controller');this.destroyed=true;if(this.PlayerState){this.PlayerState.destroyed=true;gs.PlayerArray=gs.PlayerArray.filter(s=>s!==this.PlayerState);}},
  K2_GetPawn(){return this.pawn;}});
 const dctrl=Object.assign(controllerProto(),{toString:()=>'[BP_Spectre_AI_Controller_C_0 - <<ASpectreAIController>>]'});
 const dummy=mkPawn('BP_Spectre_Bot_ShootingRange_Dummy_C_7',1600,1,{Controller:dctrl});
 pc.pawn=human;pc.K2_GetPawn=()=>pc.pawn;
 localPs.getAvatarPawns=()=>opt.bodies?opt.bodies(human,body,dummy):[human,body];
 localPs.GetNextUncontrolledAvatar=()=>body.Controller?null:{toString:()=>'[avatar of body 2]'};
 const ctx={
  LocalRangeController:pc,
  LibJavascript:{GetNetMode:()=>0},
  LibGameplay:{GetAllActorsOfClass:()=>({OutActors:[human,body,dummy]}),GetPlayerController:()=>w.leftRange?{}:pc,GetGameMode:()=>({GameState:gs}),GetGameState:()=>gs},
  LibSpectreGameplay:{SpawnActorFromClass:(world,k,tr)=>{calls.push('spawn '+String(k));if(opt.spawnNothing)return null;
   const c=Object.assign(controllerProto(),{toString:()=>'[BP_Spectre_AI_Controller_C_9 - <<ASpectreAIController>>]'});
   if(!w.aiNoPlayerState){c.PlayerState={toString:()=>'[Bot 2 state]',K2_DestroyActor(){calls.push('destroy state');this.destroyed=true;}};gs.PlayerArray=gs.PlayerArray.concat([c.PlayerState]);}
   made.push(c);return c;}},
  UNavigationSystemV1:{FindPathToLocationSynchronously:(world,from,to)=>({IsValid:()=>w.pathValid,IsPartial:()=>false,
   PathPoints:w.pathPoints||[{X:from.X,Y:0,Z:90},{X:from.X+200,Y:0,Z:90},{X:to.X,Y:0,Z:90}]})},
  UJavascriptLibrary:{IsPendingKill:o=>!!(o&&o.destroyed)},
  AAIController:AI,ASpectrePlayerPawn:function(){},
  Date:{now:()=>clock},
  setInterval:(f,ms)=>{const id=nextId++;timers.set(id,{f,ms,due:clock+ms});return id;},
  clearInterval:id=>{timers.delete(id);},
  JSON,Math,String,Number,Array,Object,Error,RegExp,
 };
 ctx.GWorld={};ctx.global=ctx;
 vm.createContext(ctx);
 const send=word=>{ctx.scriptStageWord=word;const t=vm.runInContext(source,ctx);try{return JSON.parse(t);}catch(e){return t;}};
 const advance=ms=>{const end=clock+ms;while(clock<end){clock+=10;
  if(w.walking&&body.Controller&&body.Controller.__ai){body.x=Math.min(w.goal.X,body.x+3);if(body.x>=w.goal.X-1)w.walking=false;}
  if(w.sampleThrows)body.K2_GetActorLocation=()=>{throw new Error('location broke');};
  for(const [id,tm] of Array.from(timers))if(timers.has(id)&&clock>=tm.due){tm.due+=tm.ms;tm.f();}}};
 return {ctx,w,send,advance,timers,calls,human,body,dummy,dctrl,pc,gs,made,localPs};
}
const untouched=f=>{assert.deepEqual(f.calls,[],'nothing called');assert.equal(f.body.Controller,null);assert.equal(f.made.length,0);assert.equal(f.timers.size,0);};

test('Aux without a world; the word is cleared; unknown words; report and release before try',()=>{
 const f=fixture();delete f.ctx.GWorld;f.ctx.scriptStageWord='try';
 assert.equal(vm.runInContext(source,f.ctx),'Aux');
 const g=fixture();assert.equal(g.send('report').tried,false);assert.equal(g.ctx.scriptStageWord,undefined);
 assert.equal(g.send('release').tried,false);assert.equal(g.send('walk').error,'unknown word');untouched(g);
});

test('try: the body the player is not in is possessed, asked to move 300 cm along the path, recorded, let go at 3 s and checked',()=>{
 const f=fixture();const s=f.send('try');
 assert.equal(s.acted,true);assert.equal(s.ok,1);assert.equal(s['move-code'],2);assert.equal(s['move-code-kind'],'number');
 assert.match(s.target.body,/Pawn_FT_C_2/);assert.match(s.target['controller-class'],/AI_Controller_C/);assert.deepEqual(s.target.goal,[0,0,90]);
 assert.equal(s.target.path['goal-from-body-cm'],300);assert.equal(s.during.possessed,1);assert.equal(s.during['player-pawn'],String(f.human));
 assert.ok(f.calls.indexOf('Possess '+String(f.body))>0);assert.ok(!f.calls.includes('Possess '+String(f.human)),'never the player\'s body');
 assert.ok(!f.calls.some(c=>/Possess .*Dummy/.test(c)),'never the dummy');
 assert.equal(f.timers.size,1);
 f.advance(3500);
 const r=f.send('report');
 assert.equal(f.timers.size,0);assert.equal(r.released.why,'3 s recorded');
 assert.ok(r.rows.length>=29&&r.rows.length<=32);assert.equal(r.summary['max-from-first-cm'],300);assert.equal(r.summary['last-to-goal-cm'],0);
 const c=r.released.check;
 assert.equal(c['no-controller'],1);assert.equal(c.alive,1);assert.equal(c['player-same-body'],1);assert.equal(c['owner-as-before'],1);
 assert.equal(c['pawn-player-state-as-before'],1);assert.equal(c['player-array-as-before'],1);assert.equal(c['controller-gone'],1);assert.equal(c['as-before'],1);
 assert.ok(f.calls.includes('SetOwner BP_Spectre_Pawn_FT_C_2'),'the owner put back with the engine\'s own setter');
 assert.equal(f.body.owner,f.pc);assert.ok(f.made[0].destroyed);
 const t=f.send('release');assert.equal(t.release.already,true);assert.equal(t['check-now']['as-before'],1);
 const again=f.send('try');assert.equal(again.skipped,true);assert.match(again.why,/tried once/);assert.equal(f.made.length,1);
});

test('break 1: the inactive body has a controller; break 2: it is dead; break 3: it holds an input',()=>{
 const f=fixture();f.body.Controller={toString:()=>'[someone]'};let s=f.send('try');assert.equal(s.skipped,true);assert.match(s.why,/has a controller/);
 const g=fixture();g.body.alive=false;s=g.send('try');assert.match(s.why,/not alive/);untouched(g);
 const h=fixture();h.body.FixedTickInputProxy={FixedTickInput:{toString:()=>'[input]'}};s=h.send('try');assert.match(s.why,/holds an input/);untouched(h);
 assert.equal(f.made.length,0);assert.equal(f.timers.size,0);
});

test('break 4: the dummy controller is not an AI controller; break 5: a function the release needs is missing',()=>{
 const f=fixture();f.dctrl.__ai=false;let s=f.send('try');assert.match(s.why,/not an AI controller/);untouched(f);
 const g=fixture();delete g.dctrl.UnPossess;g.made.length=0;s=g.send('try');assert.match(s.why,/lacks callable functions/);untouched(g);
});

test('break 6: never the player\'s body or the dummy: two bodies the player is not in, or the dummy among them',()=>{
 const f=fixture({bodies:(h,b,d)=>[h,b,d]});let s=f.send('try');assert.match(s.why,/exactly one body/);untouched(f);
 const g=fixture({bodies:(h,b,d)=>[h,d]});s=g.send('try');assert.match(s.why,/range dummy/);untouched(g);
 const h=fixture({bodies:(h,b,d)=>[h,h]});s=h.send('try');assert.match(s.why,/exactly one body/);untouched(h);
});

test('break 7: no valid path, and a path too short',()=>{
 const f=fixture();f.w.pathValid=false;let s=f.send('try');assert.match(s.why,/no valid navigation path/);untouched(f);
 const g=fixture();g.w.pathPoints=[{X:-300,Y:0,Z:90},{X:-250,Y:0,Z:90}];s=g.send('try');assert.match(s.why,/too short/);untouched(g);
});

test('break 8: the move request fails (0): let go at once, no wait, no timer',()=>{
 const f=fixture();f.w.moveCode=0;const s=f.send('try');
 assert.equal(s.ok,0);assert.equal(s['move-code'],0);assert.equal(s.released.why,'move refused');assert.equal(f.timers.size,0);
 assert.equal(f.body.Controller,null);assert.ok(f.made[0].destroyed);assert.equal(s.released.check['as-before'],1);
});

test('break 9: possession throws: the controller it made is removed and nothing is left possessed',()=>{
 const f=fixture();f.w.possessThrows=true;const s=f.send('try');
 assert.equal(s.ok,0);assert.match(s.why,/not possessed/);assert.ok(f.made[0].destroyed);assert.equal(f.body.Controller,null);assert.equal(f.timers.size,0);
 assert.ok(s.errors.some(e=>/possess broke/.test(e)));
});

test('break 10: possession moves the player\'s own controller: let go at once',()=>{
 const f=fixture();f.w.swapOnPossess=true;const s=f.send('try');
 assert.equal(s.ok,0);assert.match(s.why,/player body changed/);assert.equal(f.body.Controller,null);assert.ok(f.made[0].destroyed);
});

test('break 11: the record throws: it lets go; break 12: the range is left: the timer ends',()=>{
 const f=fixture();f.send('try');f.w.sampleThrows=true;f.advance(300);
 let r=f.send('report');assert.equal(r.released.why,'the recorder failed');assert.equal(f.timers.size,0);assert.equal(f.body.Controller,null);
 const g=fixture();g.send('try');g.w.leftRange=true;g.advance(300);
 r=g.send('report');assert.equal(r.released.why,'the range was left');assert.equal(g.timers.size,0);
});

test('break 13: the spawn gives nothing: nothing to let go, nothing possessed',()=>{
 const f=fixture({spawnNothing:true});const s=f.send('try');
 assert.equal(s.ok,0);assert.match(s.why,/returned nothing/);assert.equal(f.body.Controller,null);assert.equal(f.timers.size,0);
 assert.ok(!f.calls.some(c=>c.startsWith('Possess')));
});

test('the release word before 3 s lets go at once; a player state the engine left is removed too',()=>{
 const f=fixture();f.send('try');f.advance(500);
 f.made[0].K2_DestroyActor=function(){calls.push('destroy controller only');this.destroyed=true;};
 const calls=f.calls;
 const t=f.send('release');
 assert.equal(t.release.why,'release word');assert.equal(f.timers.size,0);assert.equal(f.body.Controller,null);
 assert.ok(calls.includes('destroy state'),'the bot player state left behind is destroyed');
 assert.ok(t.release.steps.includes('destroy-left-player-state:1'));
});

test('not the original range',()=>{
 const f=fixture();f.ctx.LibJavascript.GetNetMode=()=>1;const s=f.send('try');assert.equal(s.skipped,true);untouched(f);
});
