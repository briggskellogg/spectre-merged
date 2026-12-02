// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes no rule of the game. Unmeasured: it has
// never run in the game. Notes: tools/pending/allnight/aim/notes.md.
//
// What it is for. The owner's oldest complaint is aiming down sights: "responds
// but uneven", "the timing to get in is inconsistent sometimes and sometimes
// youll get stuck in it". In their own recordings the weapon's aim answered every
// press in 3 to 8 ms, and what went wrong was the DRAWN sight: pawn.GetADSFrac()
// stayed where it was while the weapon's own progress moved (frozen for 125 to
// 1,021 ms, then one jump). In the bridge's traces of those moments the pawn's
// presentation history stops being applied (history+0x1a50 stands still). No
// scripted test has shown it: there the history is applied on every simulation
// frame, also with no probe running. So this probe runs a matrix of situations
// and records, frame by frame, the button, the weapon's own aim progress, the
// drawn sight, the speed and the sprint tag, with as few reads as the owner's
// own recorder made (mod/probe/aim-watch.js), in which the fault was visible.
//
// Input: the engine's test input, as mod/probe/feel-probe-start.js (its lines
// 37, 125, 128). READ in the image: that function (image+0x67636b0) looks the
// action up in the key mappings, takes the first key bound to it and calls the
// controller's own InputKey (table slot +0xc50) with that key: for AltFire the
// right mouse button. From there on it is the path a real button takes (the
// game's input scheme, bundle 58461; the fixed-tick input's callbacks
// image+0x2268390 / 0x2268470). What it does not pass through: the window's
// message handling (focus, capture, double click) and the mouse itself.
//
// Words (the runner's 'script:' stage sets global.scriptStageWord):
//   sets                 the sets, their trials and how long each run takes
//   run-<set>            start a set; reads per frame: sight, view progress,
//                        weapon progress, weapon state, the right mouse key,
//                        engine frame, speed, sprint tag
//   run-<set>-w          the same with the owner's recorder's reads only
//                        (no frame, speed or sprint columns)
//   run-<set>-a          the same plus the reads the older probes made on every
//                        frame (screen offsets of the sight, weapon aim
//                        rotation, control rotation, field of view): a control
//                        for whether a probe's own reads hide the fault
//   collect, collect-<n> the last run: facts, trials, the probe's own verdict
//                        per trial and page n of the rows (a reply is cut near
//                        49,000 characters); the first collect ends the run
//   stop                 end a running set, releasing what it holds
//   state / dispose
// Sets (a trial rests first, so that nothing has changed for 900 ms before a press):
//   stand   five holds standing still (one after 2,500 ms of rest)
//   taps    taps of 30, 60, 100 and 150 ms, three each
//   mid     release in the middle of the aim-in, press in the middle of the aim-out
//   move    aiming while running forward and back and while strafing
//   sprint  aiming with the sprint input held; aiming 30 ms after releasing it
//   fire    aiming 120 ms after a shot; aiming 300 ms into a reload
//   air     aiming 120 ms after a jump
//   first   the first aim as soon as the stillness check allows (after a
//           'give' of mod/probe/first-aim.js), then two more
//   switch  the first aim after the secondary and after the primary weapon is
//           taken in hand again (actions never driven by a probe before)
//   swap    the first aim after the body swap, and after swapping back
//   menu    aims after the buy menu was opened and closed with the game's own
//           action (unproven; the facts say whether it opened and closed; if it
//           cannot be closed the run stops: use it last before 'leave')
//   turn    holds while the view is turned a little on every frame (axis
//           'Turn'; unproven; the facts carry the yaw before and after)
// Nothing is sent unless the view has been still and no movement key held for
// the first 450 ms; a run stops, releasing what it pressed, when the view is
// moved by hand (sets that move the view themselves cannot check that).
//
// Rows: [ms, frame, button, key, weapon-aim, sight, view, speed, sprint,
// weapon-state, weapon, trial]. ms since the run began; frame counts engine
// frames from the run's first; button is the aim input as sent (1 held);
// key what the controller says of the right mouse button; the three aim
// values in thousandths; trial the index into 'trials'. Every sample inside
// a transition is kept; once both aim values have rested for 150 ms every
// twelfth. Labels are lower-case and hyphenated on purpose: the engine
// rewrites reflected names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const text=e=>{try{return String(e);}catch(x){return 'error without readable text';}};
 const say=v=>{try{return JSON.stringify(v);}catch(e){return '{"error":"reply not serializable"}';}};
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const out={word:word};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return say(out);
  }
  const VERSION=1,HOLD=700,OBSERVE=900,REST=900,MAX_ROWS=7000,PAGE=44000;
  let st=global.aimMatrix;
  if(st&&(st.controller!==pc||st.version!==VERSION||!st.active)){try{st.dispose();}catch(e){}st=null;}
  if(!st)st=global.aimMatrix=(function(){
   const self={version:VERSION,controller:pc,active:true,run:null,errors:[]};
   const fail=e=>{if(self.errors.length<20)self.errors.push(text(e).slice(0,160));};
   const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'],axis=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'];
   const num=f=>{try{const v=f();return typeof v==='number'?v:(typeof v==='boolean'?(v?1:0):null);}catch(e){return null;}};
   const milli=v=>v===null?null:Math.round(v*1000);
   const label=o=>{try{return String(o).replace(/^\[/,'').split(' ')[0].replace(/_\d+$/,'');}catch(e){return '?';}};
   const norm=a=>a>180?a-360:a;
   const ctrl=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
   const moved=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
   const makekey=n=>{const k=new FKey();k.KeyName=n;return k;};
   const movekeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(makekey);
   const rightkey=makekey('RightMouseButton');
   const keyheld=()=>movekeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
   const sprinttag=(()=>{const t=new FGameplayTag();t.TagName='Ability.Status.Sprinting';return t;})();
   const sprinting=pawn=>{
    if(typeof pawn.hasTag==='function')return pawn.hasTag(sprinttag)?1:0;
    const s=typeof pawn.GetAvatarState==='function'?pawn.GetAvatarState():pawn.AvatarState;
    return LibGameplayTag.HasTag(s.SpectreAbilitySystem.GetOwnedGameplayTags().TagContainer,sprinttag,true)?1:0;
   };
   const maps=()=>{try{return Array.from(pc.PlayerInput.CurrentInputScheme.GetActiveActionMapsBP()).map(m=>String(m)).slice(0,12);}catch(e){return ['unreadable: '+text(e).slice(0,60)];}};
   const menuopen=()=>maps().some(m=>/menu/i.test(m)&&!/unreadable/.test(m));
   // One trial: steps [at, op, name, value] with at in ms from the trial's start, after its rest.
   // ops: d action down, u action up, x axis value, aim / unaim (AltFire, marked), open / close (buy menu), turn (0/1).
   const hold=(name,rest,extra)=>({name,rest:rest===undefined?REST:rest,steps:(extra||[]).concat([[0,'aim'],[HOLD,'unaim']]),length:HOLD+OBSERVE});
   const tap=ms=>({name:'tap-'+ms,rest:REST,steps:[[0,'aim'],[ms,'unaim']],length:ms+OBSERVE});
   const tapkey=(at,name,len)=>[[at,'d',name],[at+(len||100),'u',name]];
   const sets=(t)=>({
    stand:[hold('stand'),hold('stand'),hold('stand'),hold('stand-long-rest',2500),hold('stand')],
    taps:[30,60,100,150].reduce((l,ms)=>l.concat([tap(ms),tap(ms),tap(ms)]),[]),
    mid:[0,1,2].map(()=>({name:'release-mid-in',rest:REST,steps:[[0,'aim'],[Math.round(t.in/2),'unaim']],length:Math.round(t.in/2)+OBSERVE}))
     .concat([0,1,2].map(()=>{const again=600+Math.round(t.out/2);return {name:'press-mid-out',rest:REST,steps:[[0,'aim'],[600,'unaim'],[again,'aim'],[again+600,'unaim']],length:again+600+OBSERVE};})),
    move:[{name:'back-up',rest:300,steps:[[0,'x','MoveForward',-1],[1600,'x','MoveForward',0]],length:1900,quiet:true}]
     .concat([1,-1,1,-1].map(d=>({name:d>0?'run-forward':'run-back',rest:400,steps:[[0,'x','MoveForward',d],[500,'aim'],[1100,'unaim'],[1250,'x','MoveForward',0]],length:1100+OBSERVE})))
     .concat([{name:'step-left',rest:300,steps:[[0,'x','MoveRight',-1],[400,'x','MoveRight',0]],length:700,quiet:true}])
     .concat([1,-1,1,-1].map(d=>({name:d>0?'strafe-right':'strafe-left',rest:400,steps:[[0,'x','MoveRight',d],[200,'aim'],[600,'unaim'],[800,'x','MoveRight',0]],length:600+OBSERVE}))),
    sprint:[0,1,2].reduce((l)=>l.concat([
      {name:'back-up',rest:300,steps:[[0,'x','MoveForward',-1],[1600,'x','MoveForward',0]],length:1900,quiet:true},
      {name:'sprint-held',rest:400,steps:[[0,'x','MoveForward',1],[300,'d','UseSprintHold'],[700,'aim'],[1300,'unaim'],[1500,'u','UseSprintHold'],[1600,'x','MoveForward',0]],length:1300+OBSERVE}]),[])
     .concat([0,1,2].reduce((l)=>l.concat([
      {name:'back-up',rest:300,steps:[[0,'x','MoveForward',-1],[1600,'x','MoveForward',0]],length:1900,quiet:true},
      {name:'after-sprint-release',rest:400,steps:[[0,'x','MoveForward',1],[300,'d','UseSprintHold'],[800,'u','UseSprintHold'],[830,'aim'],[1430,'unaim'],[1600,'x','MoveForward',0]],length:1430+OBSERVE}]),[])),
    fire:[0,1,2].map(()=>({name:'after-shot',rest:REST,steps:tapkey(0,'Fire',80).concat([[120,'aim'],[720,'unaim']]),length:720+OBSERVE}))
     .concat([0,1].map(()=>({name:'during-reload',rest:REST,steps:tapkey(0,'Fire',80).concat(tapkey(500,'Reload')).concat([[800,'aim'],[1500,'unaim']]),length:2700}))),
    air:[0,1,2].map(()=>({name:'in-air',rest:REST,steps:tapkey(0,'Jump').concat([[120,'aim'],[720,'unaim']]),length:720+OBSERVE})),
    first:[hold('first-after-take',0),hold('stand'),hold('stand')],
    'switch':[0,1].reduce((l)=>l.concat([hold('after-switch-secondary',REST,tapkey(-1000,'SecondaryWeapon')),hold('after-switch-primary',REST,tapkey(-1000,'PrimaryWeapon'))]),[]),
    swap:[hold('after-swap',REST,tapkey(-2500,'UseDualitySwap')),hold('stand'),hold('after-swap-back',REST,tapkey(-2500,'UseDualitySwap')),hold('stand'),hold('stand-long-rest',2500)],
    menu:[hold('before-menu'),{name:'menu',rest:300,steps:[[0,'open'],[900,'close']],length:2600,quiet:true},hold('after-menu'),hold('after-menu'),hold('after-menu-long-rest',2500)],
    turn:[hold('stand'),hold('turning',REST,[[-300,'turn',1],[HOLD+OBSERVE-50,'turn',0]]),hold('turning',REST,[[-300,'turn',1],[HOLD+OBSERVE-50,'turn',0]]),hold('stand')]
   });
   // The whole run as one list of steps on the run's clock.
   const plan=(list)=>{
    const steps=[],trials=[];let at=500;
    list.forEach((t,i)=>{
     const lead=Math.max(0,-Math.min.apply(null,t.steps.map(s=>s[0])));
     const start=at+t.rest+lead;
     t.steps.forEach(s=>steps.push({at:start+s[0],op:s[1],name:s[2],value:s[3],trial:i}));
     trials.push({name:t.name,quiet:!!t.quiet,start:start,end:start+t.length,press:[],release:[]});
     at=start+t.length;
    });
    steps.sort((a,b)=>a.at-b.at);
    return {steps,trials,duration:at+300};
   };
   self.sets=function(){
    const t={in:200,out:170},all=sets(t),o={};
    Object.keys(all).forEach(k=>{const p=plan(all[k]);o[k]={trials:all[k].filter(x=>!x.quiet).map(x=>x.name),'duration-ms':p.duration};});
    return o;
   };
   self.stop=function(why){
    const r=self.run;
    if(!r||!r.running)return;
    r.running=false;r.why=String(why);r.ended=Date.now()-r.begun;
    if(r.interval!==null){clearInterval(r.interval);r.interval=null;}
    // Never leave a test input held; only what this run pressed.
    Object.keys(r.held).forEach(a=>{if(r.held[a]){try{input(pc,a,1);}catch(e){fail(e);}r.held[a]=0;}});
    Object.keys(r.axes).forEach(a=>{if(r.axes[a]){try{axis(pc,a,0);}catch(e){fail(e);}r.axes[a]=0;}});
    r.button=0;
    r.facts['maps-after']=maps();
    try{r.facts['yaw-after']=Math.round(ctrl()[1]*100)/100;}catch(e){}
   };
   const press=(r,action,event)=>{
    input(pc,action,event);r.held[action]=event===0?1:0;
    if(r.inputs.length<300)r.inputs.push([Date.now()-r.begun,action,event]);
    if(action!=='AltFire'&&action!=='Fire')r.ownkeys=true;
   };
   const push=(r,name,value)=>{
    axis(pc,name,value);r.axes[name]=value;r.ownkeys=true;
    if(r.inputs.length<300)r.inputs.push([Date.now()-r.begun,name,value]);
   };
   const closemenu=(r,tries)=>{
    if(!menuopen()){r.facts['menu-closed']=r.facts['menu-closed']||'by '+(tries?['the action','the screen\'s back','clearing the layer'][tries-1]:'itself');return;}
    if(tries>=3){r.facts['menu-closed']='no';self.stop('menu-left-open');return;}
    try{
     if(tries===0){press(r,'TogglePurchaseMenu',0);r.later.push([Date.now()-r.begun+80,()=>press(r,'TogglePurchaseMenu',1)]);}
     else if(tries===1){const s=pc.GetHUD().GetMenuStackManager().CurrentFocusScreen;if(s)s.HandleBackPressed();}
     else pc.GetHUD().getInGameMenuContainer().MainLayer.ClearScreens();
    }catch(e){fail(e);}
    r.later.push([Date.now()-r.begun+450,()=>closemenu(r,tries+1)]);
   };
   const act=(r,s,now)=>{
    const t=r.trials[s.trial];
    if(s.op==='aim'){press(r,'AltFire',0);r.button=1;t.press.push(now);}
    else if(s.op==='unaim'){press(r,'AltFire',1);r.button=0;t.release.push(now);}
    else if(s.op==='d')press(r,s.name,0);
    else if(s.op==='u')press(r,s.name,1);
    else if(s.op==='x')push(r,s.name,s.value);
    else if(s.op==='turn'){r.turning=!!s.name;r.viewmoves=true;}
    else if(s.op==='open'){r.facts['maps-before-menu']=maps();press(r,'TogglePurchaseMenu',0);r.later.push([now+80,()=>press(r,'TogglePurchaseMenu',1)]);r.later.push([now+700,()=>{r.facts['maps-in-menu']=maps();r.facts['menu-opened']=menuopen()?'yes':'no';}]);}
    else if(s.op==='close')closemenu(r,0);
   };
   const sample=()=>{
    const r=self.run;
    if(!r||!r.running)return;
    try{
     if(LibGameplay.GetPlayerController(GWorld,0)!==pc){self.stop('the controller changed');return;}
     const now=Date.now()-r.begun;
     if(now>=r.duration){self.stop('duration');return;}
     const pawn=pc.K2_GetPawn();
     if(!pawn)return;
     if(!r.base){
      // The stillness check: nothing is sent before it has passed.
      if(now<450)return;
      if(moved(ctrl(),r.start,0.02)||keyheld()){self.stop('player-active-before-start');return;}
      r.base=ctrl();
     }
     r.samples++;
     // A hand on the controls, looked for on every eighth sample only, to keep the reads per frame few.
     if(!r.viewmoves&&r.samples%8===0&&(moved(ctrl(),r.base,0.08)||(!r.ownkeys&&keyheld()))){self.stop('player-input-detected');return;}
     while(r.later.length&&r.later[0][0]<=now){const l=r.later.shift();try{l[1]();}catch(e){fail(e);}if(!r.running)return;}
     while(r.cursor<r.steps.length&&r.steps[r.cursor].at<=now){const s=r.steps[r.cursor++];try{act(r,s,now);}catch(e){fail(e);self.stop('an input could not be sent');return;}if(!r.running)return;}
     if(r.turning){try{axis(pc,'Turn',0.02);}catch(e){fail(e);r.turning=false;}}
     // The reads. 'w': the owner's recorder's reads only.
     let weapon=null;try{weapon=pawn.GetPrimaryEquippedItem();}catch(e){}
     const sight=milli(num(()=>pawn.GetADSFrac())),view=milli(num(()=>pawn.GetViewStateADSFrac()));
     const aim=weapon?milli(num(()=>weapon.GetOwnerViewStateADSProgress())):null;
     const state=weapon?num(()=>weapon.GetCurrentState()):null;
     const key=num(()=>pc.IsInputKeyDown(rightkey));
     let frame=null,speed=null,sprint=null;
     if(r.reads!=='w'){
      frame=num(()=>LibSystem.GetFrameCount());
      if(frame!==null){if(r.frame0===null)r.frame0=frame;frame-=r.frame0;}
      speed=num(()=>{const v=pawn.GetVelocity();return Math.round(Math.hypot(v.X,v.Y));});
      sprint=num(()=>sprinting(pawn));
     }
     if(r.reads==='a'){
      try{pawn.GetScreenSpaceOpticOffsets();}catch(e){r.missing.optic=1;}
      try{pawn.GetWeaponAimRotation(0);}catch(e){r.missing.rotation=1;}
      try{pawn.GetControlRotation();pc.PlayerCameraManager.GetFOVAngle();}catch(e){r.missing.camera=1;}
     }
     let wi=-1;
     if(weapon){const name=label(weapon);wi=r.weapons.indexOf(name);if(wi<0&&r.weapons.length<24){r.weapons.push(name);wi=r.weapons.length-1;}}
     // Which trial this sample belongs to, and whether it is kept.
     while(r.trial<r.trials.length-1&&now>=r.trials[r.trial+1].start-r.lead)r.trial++;
     const t=r.trials[r.trial];
     if(t.quiet||now<t.start-r.lead)return;
     const moving=v=>v!==null&&v>1&&v<999;
     const steady=!r.button&&!moving(aim)&&!moving(sight)&&!moving(view)&&(aim===sight||aim===null||sight===null);
     if(!steady||r.button!==r.lastbutton)r.unsteady=now;
     r.lastbutton=r.button;
     const full=now-r.unsteady<150;
     const held=r.button&&aim!==null&&aim>=999&&sight!==null&&sight>=999;
     if(!held)r.plateau=now;
     if((full&&!(held&&now-r.plateau>150))||r.samples%12===0){
      if(r.rows.length<MAX_ROWS)r.rows.push([now,frame,r.button,key,aim,sight,view,speed,sprint,state,wi,r.trial]);else r.dropped++;
     }
    }catch(e){if(r.sampleerrors.length<12)r.sampleerrors.push(text(e).slice(0,140));}
   };
   self.begin=function(set,reads){
    if(self.run&&self.run.running)return {started:false,error:'a run is already going'};
    if(typeof input!=='function'||typeof axis!=='function')return {started:false,error:'engine test input unavailable'};
    if(global.feelProbe&&global.feelProbe.running)return {started:false,error:'a feel probe is running'};
    const other=global.firstAim&&global.firstAim.takes&&global.firstAim.takes[global.firstAim.takes.length-1];
    if(other&&other.running)return {started:false,error:'a first-aim take is running'};
    const pawn=pc.K2_GetPawn();
    if(!pawn)return {started:false,error:'no body in control'};
    let weapon=null;try{weapon=pawn.GetPrimaryEquippedItem();}catch(e){}
    const secs=f=>{const v=num(f);return v!==null&&v>0.02&&v<3?Math.round(v*1000):null;};
    const times={in:secs(()=>pawn.GetCurrentADSInDuration())||200,out:(weapon&&secs(()=>weapon.GetADSOutDuration()))||170};
    const all=sets(times);
    if(!Object.prototype.hasOwnProperty.call(all,set))return {started:false,error:'no such set',sets:Object.keys(all)};
    const p=plan(all[set]);
    const r={set,reads,begun:Date.now(),duration:p.duration,steps:p.steps,trials:p.trials,cursor:0,trial:0,lead:120,running:true,why:'',ended:null,
     rows:[],inputs:[],later:[],held:{},axes:{},weapons:[],missing:{},sampleerrors:[],dropped:0,samples:0,button:0,lastbutton:0,unsteady:-1e9,plateau:0,frame0:null,
     base:null,start:ctrl(),ownkeys:false,viewmoves:set==='swap'||set==='menu'||set==='turn',turning:false,interval:null,pages:null,
     facts:{'in-hand':weapon?label(weapon):'none',body:label(pawn),'ads-in-ms':times.in,'ads-out-ms':times.out,'maps-before':maps(),'yaw-before':Math.round(ctrl()[1]*100)/100}};
    self.run=r;
    r.interval=setInterval(sample,1);
    return {started:true,set,reads,trials:p.trials.filter(t=>!t.quiet).map(t=>t.name),'duration-ms':p.duration,facts:r.facts};
   };
   // The probe's own reading of one trial, from the rows: the reader (tools/pending/allnight/aim/read-aim-matrix.py) does the same from the saved pages.
   self.verdicts=function(r){
    return r.trials.map((t,i)=>{
     if(t.quiet)return null;
     const rows=r.rows.filter(x=>x[11]===i);
     const v={trial:i,name:t.name,rows:rows.length,presses:t.press.length};
     if(!t.press.length){v.note='no press sent';return v;}
     const p=t.press[0],rel=t.release[t.release.length-1];
     const after=(from,test)=>{const x=rows.find(y=>y[0]>=from&&test(y));return x?x[0]-from:null;};
     const a0=(rows.filter(x=>x[0]<=p).pop()||rows[0]||[])[4]||0;
     v['aim-first']=after(p,x=>x[4]!==null&&x[4]>a0+2);
     v['sight-first']=after(p,x=>x[5]!==null&&x[5]>((rows.filter(y=>y[0]<=p).pop()||rows[0]||[])[5]||0)+2);
     v['aim-in']=after(p,x=>x[4]!==null&&x[4]>=999);
     v['sight-in']=after(p,x=>x[5]!==null&&x[5]>=999);
     if(rel!==undefined){
      v['aim-out']=after(rel,x=>x[4]!==null&&x[4]<=1);
      v['sight-out']=after(rel,x=>x[5]!==null&&x[5]<=1);
      const zero=v['aim-out']===null?null:rel+v['aim-out'];
      v.stuck=zero!==null&&rows.some(x=>x[0]>=zero+400&&x[5]!==null&&x[5]>20)?1:0;
     }
     v['sight-late']=v['aim-first']!==null&&(v['sight-first']===null||v['sight-first']-v['aim-first']>80)?1:0;
     return v;
    }).filter(v=>v);
   };
   self.page=function(r,n,firstroom){
    if(!r.pages){
     r.pages=[];let from=0;
     while(from<r.rows.length){
      const room=r.pages.length?PAGE:firstroom;let chars=0,to=from;
      while(to<r.rows.length){const len=JSON.stringify(r.rows[to]).length+1;if(chars+len>room&&to>from)break;chars+=len;to++;}
      r.pages.push([from,to]);from=to;
     }
     if(!r.pages.length)r.pages.push([0,0]);
    }
    const p=r.pages[n-1];
    return p?{page:n,pages:r.pages.length,from:p[0],to:p[1],total:r.rows.length,rows:r.rows.slice(p[0],p[1])}:{page:n,pages:r.pages.length,error:'no such page'};
   };
   self.report=function(){
    const r=self.run;
    return {active:self.active,errors:self.errors.slice(-6),run:r?{set:r.set,reads:r.reads,running:r.running,why:r.why,rows:r.rows.length,at:Date.now()-r.begun,'duration-ms':r.duration}:null};
   };
   self.dispose=function(){
    self.stop('disposed');self.active=false;
    if(global.aimMatrix===self)global.aimMatrix=null;
   };
   return self;
  })();
  const r=st.run;
  const m=/^run-([a-z]+)(?:-([wa]))?$/.exec(word);
  if(word==='sets')out.sets=st.sets();
  else if(m)out.run=st.begin(m[1],m[2]||'s');
  else if(word==='stop'){st.stop('stopped by the stage');out.stopped=true;}
  else if(word==='collect'||/^collect-\d+$/.test(word)){
   if(!r)out.error='no run in this range entry';
   else{
    if(r.running)st.stop('collected');
    const n=word==='collect'?1:Number(word.slice(8));
    if(n===1){
     out.set=r.set;out.reads=r.reads;out.why=r.why;out.ended=r.ended;out.facts=r.facts;out.weapons=r.weapons;out.missing=Object.keys(r.missing);
     out.columns=['ms','frame','button','key','weapon-aim','sight','view','speed','sprint','weapon-state','weapon','trial'];
     out.trials=r.trials.map(t=>({name:t.name,quiet:t.quiet?1:0,start:t.start,end:t.end,press:t.press,release:t.release}));
     out.verdicts=st.verdicts(r);
     out.counts={trials:out.verdicts.length,'sight-late':out.verdicts.filter(v=>v['sight-late']).length,stuck:out.verdicts.filter(v=>v.stuck).length,
      'no-answer':out.verdicts.filter(v=>v.presses&&v['aim-first']===null).length};
     out.inputs=r.inputs.slice(0,120);out.samples=r.samples;out.dropped=r.dropped;out.errors=r.sampleerrors;
     Object.assign(out,st.page(r,1,Math.max(4000,PAGE-JSON.stringify(out).length)));
    }else Object.assign(out,{set:r.set},st.page(r,n,PAGE));
   }
  }
  else if(word==='dispose'){st.dispose();out.disposed=true;return say(out);}
  else out.unknown=word!=='state';
  out.state=st.report();
 }catch(e){out.error=text(e).slice(0,200);}
 return say(out);
})();
