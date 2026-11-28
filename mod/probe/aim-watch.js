// A passive recorder for a session the PLAYER is playing, used only with their
// word for that recording. It presses nothing, moves nothing and changes nothing
// in the game: it reads a few values on a timer and keeps them in
// global.aimWatch until mod/probe/aim-watch-collect.js fetches them.
// It exists because the player reported that aiming sometimes "gets stuck" and
// that the time to aim in is uneven, and the bridge's per-frame aim trace has no
// column for the mouse button: this records the button beside the aim state.
//
// What is read, and where the game's own script or the earlier probe uses it:
//   pc.IsInputKeyDown(key)                    mod/probe/feel-probe-start.js line 51
//   new FKey(), key.KeyName                   mod/probe/feel-probe-start.js line 50
//   pawn.GetADSFrac()                         what the sight is drawn from (probe line 116)
//   pawn.GetViewStateADSFrac()                the weapon's own aim progress (probe line 116)
//   weapon.GetOwnerViewStateADSProgress()     probe line 116
//   weapon.GetCurrentState()                  probe line 115
//   pc.PlayerCameraManager.GetFOVAngle()      probe line 115
//   pawn.GetPrimaryEquippedItem()             shipping-bundle.js 18969
// A row is kept only when something in it changed, so a still player costs
// nothing. Columns: ms since the start, right mouse down, left mouse down, sight
// fraction, weapon aim progress, weapon's view of that progress, field of view,
// weapon state, index of the weapon in hand, index of the body in control.
// The length comes from global.aimWatchConfig={seconds:N} written in front of
// this text by the sender (default 30, at most 90). It stops itself.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
  if(global.aimWatch&&global.aimWatch.running)return JSON.stringify({started:false,error:'A recording is already running'});
  const cfg=global.aimWatchConfig||{};global.aimWatchConfig=null;
  const seconds=Math.min(Math.max(Number(cfg.seconds)||30,1),90);
  const key=n=>{const k=new FKey();k.KeyName=n;return k;};
  const RIGHT=key('RightMouseButton'),LEFT=key('LeftMouseButton');
  const r3=v=>Math.round(v*1000)/1000,r2=v=>Math.round(v*100)/100;
  const t={running:true,begun:Date.now(),seconds,rows:[],weapons:[],bodies:[],errors:[],samples:0,dropped:0,why:'',
   columns:['ms','right','left','sight','aim','weapon-aim','fov','weapon-state','weapon','body']};
  global.aimWatch=t;
  const MAX_ROWS=20000;
  const indexOf=(list,name)=>{let i=list.indexOf(name);if(i<0){if(list.length>=24)return -1;list.push(name);i=list.length-1;}return i;};
  const num=f=>{try{const v=f();return typeof v==='number'?v:(typeof v==='boolean'?(v?1:0):null);}catch(e){return null;}};
  const note=e=>{if(t.errors.length<12)t.errors.push(String(e).slice(0,120));};
  let last='',timer=null;
  t.stop=why=>{if(!t.running)return;t.running=false;t.why=String(why||'stopped');t.ms=Date.now()-t.begun;if(timer!==null){try{clearInterval(timer);}catch(e){}timer=null;}};
  const sample=()=>{
   if(!t.running)return;
   try{
    const at=Date.now()-t.begun;
    if(at>=seconds*1000){t.stop('time');return;}
    if(LibGameplay.GetPlayerController(GWorld,0)!==pc){t.stop('the controller changed');return;}
    t.samples++;
    const pawn=pc.K2_GetPawn();
    if(!pawn)return;
    let weapon=null;try{weapon=pawn.GetPrimaryEquippedItem();}catch(e){}
    const sight=num(()=>pawn.GetADSFrac()),aim=num(()=>pawn.GetViewStateADSFrac());
    const rest=[num(()=>pc.IsInputKeyDown(RIGHT)),num(()=>pc.IsInputKeyDown(LEFT)),
     sight===null?null:r3(sight),aim===null?null:r3(aim),
     weapon?(v=>v===null?null:r3(v))(num(()=>weapon.GetOwnerViewStateADSProgress())):null,
     (v=>v===null?null:r2(v))(num(()=>pc.PlayerCameraManager.GetFOVAngle())),
     weapon?num(()=>weapon.GetCurrentState()):null,
     weapon?indexOf(t.weapons,String(weapon).slice(1,48)):-1,
     indexOf(t.bodies,String(pawn).slice(1,40))];
    const text=rest.join(',');
    if(text===last)return;
    last=text;
    if(t.rows.length>=MAX_ROWS){t.dropped++;return;}
    t.rows.push([at].concat(rest));
   }catch(e){note(e);}
  };
  timer=setInterval(sample,1);
  sample();
  return JSON.stringify({started:true,seconds,columns:t.columns.length});
 }catch(e){
  return JSON.stringify({started:false,error:String(e).slice(0,200)});
 }
})();
