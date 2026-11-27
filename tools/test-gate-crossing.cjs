'use strict';
// Offline check of mod/probe/through-gate.js against a small simulated range:
// the recorded navigation route to the dummy, a wall across its sixth leg that
// stops bodies, a puck that places the second body past the wall about 1.3 s
// after the throw-and-swap inputs, and movement at running speed. It checks the
// script's own sequencing (walk, stop at the wall, aim, puck, throw, swap, walk
// on, stop short of the dummy) and that it gives up cleanly when the body never
// changes. It says nothing about the game's puck or swap.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','mod/probe/through-gate.js'),'utf8');
// The route the game returned on November 27 (logs/feel-ver57b-scene.json).
const ROUTE=[[910,-10050],[896,-9740],[696,-9124],[688,-9108],[660,-9088],[420,-8930],[310,-8930],[0,-9304],[-32,-9332],[-560,-9332],[-600,-9324],[-644,-9272],[-800,-8870]];
const WALL=380;

function world(options={}){
 let clock=1000;const timers=[];let nextId=1;
 const axes={MoveForward:0,MoveRight:0},pressed=[],released=[];
 const vector=(x,y,z)=>({X:x,Y:y,Z:z});
 const makePawn=(name,x,y)=>({name,x,y,vx:0,vy:0,view:null,toString(){return `[${name} - <<ASpectrePlayerPawn>>]`;},
  K2_GetActorLocation(){return vector(this.x,this.y,90);},GetVelocity(){return vector(this.vx,this.vy,0);},ForceViewRotation(r){this.view=r;}});
 const first=makePawn('BP_Spectre_Pawn_FT_C_1',910,-10050),second=makePawn('BP_Spectre_Pawn_FT_C_2',730,-10210);
 const dummy=makePawn('BP_Spectre_Bot_ShootingRange_Dummy_C_9',-800,-8870);
 let possessed=first,equippedAt=0,thrownAt=0,swapAt=0;
 const pc={K2_GetPawn:()=>possessed,SetControlRotation(){},PlayerState:{IsRedeployInProgress:()=>thrownAt>0&&possessed===first,RedeploySM:{GetCurrentStateName:()=>thrownAt?'Deploying':'None'},GetActiveRedeployActor:()=>null},
  PlayerCameraManager:{K2_GetActorLocation:()=>vector(possessed.x,possessed.y,154)},toString:()=>'[BP_SpectreShootingRangeController_C_1]'};
 const input=(controller,action,event)=>{
  (event===0?pressed:released).push([clock-1000,action]);
  if(event!==0)return;
  if(action==='DualityEquipment')equippedAt=clock;
  if(action==='Fire'&&equippedAt&&clock-equippedAt>=1000)thrownAt=clock;
  if(action==='UseDualitySwap'&&thrownAt)swapAt=clock;
 };
 const context={
  GWorld:{},LocalRangeController:pc,JSON,Math,String,Array,Error,Date:{now:()=>clock},
  setTimeout:(f,ms)=>{const id=nextId++;timers.push({id,at:clock+ms,f});return id;},setInterval:(f,ms)=>{const id=nextId++;timers.push({id,at:clock+ms,f,every:ms});return id;},
  clearTimeout:id=>{const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1);},clearInterval:id=>{const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1);},
  LibJavascript:{GetNetMode:()=>0},ASpectrePlayerPawn:class{},AActor:class{},
  LibGameplay:{GetAllActorsOfClass:()=>({OutActors:[first,second,dummy]})},
  UMTInputBlueprintFunctionLibrary:{'^AAcN8ZpFIEUU5jP4ytMSocxbD':(controller,name,value)=>{axes[name]=value;},'^AAgNh6FqdtXuHkP3IqNE87lBE':input},
  UNavigationSystemV1:{FindPathToLocationSynchronously:(w,from)=>{
   // From the placed body the route is the remainder past the wall.
   const rest=from.X<WALL?ROUTE.slice(7):ROUTE.slice(1);
   return {IsValid:()=>true,IsPartial:()=>false,PathPoints:[[from.X,from.Y]].concat(rest).map(q=>({X:q[0],Y:q[1],Z:1}))};
  }},
  FRotator:{makeRotator:(pitch,yaw,roll)=>({Pitch:pitch,Yaw:yaw,Roll:roll})},FHitResult:class{},FLinearColor:{RED:0,GREEN:0},
  LibSystem:{LineTraceSingleByProfile:()=>({$:true,OutHit:{bBlockingHit:true,Actor:possessed.x<WALL?dummy:{toString:()=>'[SM_Container_B_300x600x250_A8 - <<AStaticMeshActor>>]'}}})},
 };
 context.global=context;vm.createContext(context);
 const advance=ms=>{
  for(const end=clock+ms;clock<end;){
   clock+=16;
   // Running speed along the held axes (the view is level and along +X while walking); the wall stops the first body.
   const body=possessed,speed=500*0.016;
   let nx=body.x+axes.MoveForward*speed,ny=body.y+axes.MoveRight*speed;
   if(body===first&&nx<WALL+38&&body.y>-9000)nx=WALL+38;
   body.vx=(nx-body.x)/0.016;body.vy=(ny-body.y)/0.016;body.x=nx;body.y=ny;
   if(!options.noSwap&&swapAt&&clock-swapAt>=1300&&possessed===first){second.x=10.6;second.y=-8927.9;possessed=second;axes.MoveForward=0;axes.MoveRight=0;}
   for(const timer of timers.filter(t=>t.at<=clock)){
    if(!timers.includes(timer))continue;
    if(timer.every)timer.at+=timer.every;else timers.splice(timers.indexOf(timer),1);
    timer.f();
   }
  }
 };
 return {context,first,second,dummy,axes,pressed,released,advance,start:()=>JSON.parse(vm.runInContext(source,context)),state:()=>context.probeGate};
}

test('walks to the wall, sends the puck through, swaps, and walks on to the dummy',()=>{
 const w=world();
 const started=w.start();
 assert.equal(started.started,true);assert.equal(started.points,13);
 for(let i=0;i<70&&!w.state().done;i++)w.advance(1000);
 const t=w.state();
 assert.equal(t.done,true);assert.equal(t.why,'arrived');assert.equal(t.swapped,true);
 assert.deepEqual(Array.from(t.steps,s=>s.phase),['walk','aim','equip','thrown','swap','walk on']);
 assert.equal(t.gateYaw,180,'aims along the blocked leg');
 assert.ok(t.distance<400&&t.distance>150,`stops short of the dummy (${t.distance} cm)`);
 assert.match(t.firstMeets,/Dummy/);
 assert.deepEqual(w.pressed.map(p=>p[1]),['DualityEquipment','Fire','UseDualitySwap']);
 const times=Object.fromEntries(w.pressed.map(p=>[p[1],p[0]]));
 assert.ok(times.Fire-times.DualityEquipment>=1050,'the puck is given time to come out before the throw');
 assert.ok(times.UseDualitySwap-times.Fire>=400&&times.UseDualitySwap-times.Fire<700,'the swap is asked for while the puck is in flight');
 assert.deepEqual([w.axes.MoveForward,w.axes.MoveRight],[0,0],'no movement input is left held');
 assert.deepEqual(Array.from(t.errors),[]);
 assert.ok(t.ms<45000,`whole crossing took ${t.ms} ms`);
});
test('gives up cleanly when the body never changes',()=>{
 const w=world({noSwap:true});w.start();
 for(let i=0;i<70&&!w.state().done;i++)w.advance(1000);
 const t=w.state();
 assert.equal(t.done,true);assert.equal(t.swapped,false);
 assert.match(t.why,/no body change/);
 assert.match(t.firstMeets,/Container/);
 assert.deepEqual([w.axes.MoveForward,w.axes.MoveRight],[0,0]);
 // Everything pressed was released again.
 for(const action of ['DualityEquipment','Fire','UseDualitySwap'])assert.ok(w.released.some(r=>r[1]===action),action+' released');
});
test('refuses to start twice',()=>{
 const w=world();w.start();
 assert.equal(w.start().started,false);
});
