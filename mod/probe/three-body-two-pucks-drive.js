// PROBE, for one unattended test session only (three bodies, stage 15: the second puck while the first body travels;
// tag twopucks1, tools/pending/three-body/stage15/terms.md). Not part of any build and not a step of the range setup.
//
// It drives the trials of the session and records, every 100 ms and at every event, what the game holds: the redeploy
// slot (ps.GetActiveRedeployActor(): '-', 'proj', or 'disc-<body>'), the player's redeploy machine
// (ps.RedeploySM.GetCurrentStateName(), MEASURED readable in the gate rows of threebody11 to 13), IsRedeployInProgress,
// the body in control and the selected (next) body (by identity: the body's place in the list the two-pucks step was
// installed with, its api.bodies(), else in ps.AvatarStates at this probe's first read in the world; 0 alpha, 1 beta,
// 2 omega; a later change of the list's ORDER is counted, never taken as another body), the item
// in hand (its slot), the state of the puck's throw machine of the body in control, the swap machine's state, the
// running discs (the two-pucks step's list when it is installed, else the discs this probe saw in the slot) with their
// remaining time, and the gameplay tags of the gate (pawn.hasTag(tag) with FGameplayTag{TagName}, MEASURED in the
// sessions sprint1 by mod/probe/sprint-facts.js; ps.hasTag(tag), the form bundle 16735 uses, tried alone by 'fields'):
//   on the player state: Ability.Recalling (P), Ability.Recalling.Accelerated (A);
//   on the body in control: Ability.Status.BlockRecall (B), Ability.Status.BlockSwap (S), Ability.Recalling (R);
//   on each body: Ability.Status.Ethereal (E, three digits).
//
// What it presses (by the engine's test input, as mod/probe/three-body-key-walk.js 166-173 and
// mod/probe/through-gate.js 21 and 36: UMTInputBlueprintFunctionLibrary[...](controller, action, 0 press / 1 release)),
// each a tap of 60 or 70 ms, never while one of twelve keys is down (mod/probe/three-body-puck-textures.js 239-243):
//   DualityEquipment (the puck), Fire, UseDualitySwap (the swap), AbilityCancel (the cancel).
// What it sets: the view, by body.ForceViewRotation and pc.SetControlRotation (mod/probe/through-gate.js 37, run in
// every gate crossing since threebody2): 15 degrees below level along the first leg of the game's navigation route
// (UNavigationSystemV1.FindPathToLocationSynchronously, through-gate.js 23) toward the body the throw will move. It never
// reads the control rotation (the script layer refuses GetControlRotation on the player controller).
// Pictures (trials c1 and t2 only): global.screenShots.take(label) (mod/probe/screen-shot.js, only after its word
// follow-on), each with its record (label, taken, the view aid). TEST AID of the pictures: when the view read from the
// pawn (pawn.GetControlRotation(), the game's own form, bundle 82344; tried alone in 'fields') does not face the
// subjects (the running discs of X and Y, else the bodies that arrived) within 25 degrees, or cannot be read, the view
// is written toward their midpoint (ForceViewRotation, SetControlRotation, as the aim), the picture taken 120 ms later,
// and the view written back 150 ms after it: to the view read before, else to the driver's own last write for that
// body; not written back when the body in control changed meanwhile or no view is known (said in the record).
// The redeploy clock (F2): ps.RedeploySM.RedeployFinishTime and RedeployDuration (fields of the machine, bundle
// 77684-77691, set by the travelling state's set-up from LibFixedTick.GetCurrentTime(this) plus the disc's time left,
// 77658-77667, and put to -1 when the machine exits, 77843-77847) with LibFixedTick.GetCurrentTime(GWorld) (the game's
// form, 21762, 61495), read in p1 before the write of nothing, after it, and after X's disc is registered again; each
// read tried alone in 'fields' first.
// Test aids of trial p1 only (the two-pucks step removed; each said in the trial's events): ps.SetActiveRedeployActor(null)
// and ps.SetActiveRedeployActor(disc) (the game's setter, bundle 80315), global.threeBodyPuckKey.chooseOther(ps) (the key
// step's measured choice), and the puck put away by its ability's K2_CancelAbility() (the form of the key step's cancel
// mode, measured in threebody11 and 12). Nothing else is written; it never possesses a body, never saves.
//
// Words (global.scriptStageWord; cleared here):
//   fields                 one read of each form the trials depend on, each caught and reported alone (the gate's
//                          tags on the player state and on each body, the redeploy machine, its finish time and
//                          duration, the fixed-tick time, the pending item, the view read from each body, the puck
//                          ability's recharge, cooldown and cost fields of each body: the check's C12).
//   start-<trial>          begins a trial (p1 g1 c1 t5on t5off t2 t6 z1); replies at once; the trial ends by itself.
//   rows-<trial>-<page>    page <page> (from 1) of that trial's rows (each page under 3,900 bytes of rows).
//   trial-<trial>          that trial's summary: ended and why, steps done, timeouts, errors, events, findings.
//   end-<trial>            what the two-pucks step and the key step reported when that trial ended.
//   state                  (default) every trial: ended or running and why, its events, its findings, its errors.
//   halt                   ends the running trial now (its inputs released first).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const VERSION=1,LOOK_MS=1,ROW_MS=100,PAGE_BYTES=3900,MAX_ROWS=400,MAX_REPLY=6900,HARD_END=30000;
 const PUCK='DualityEquipment',FIRE='Fire',SWAP='UseDualitySwap',CANCEL='AbilityCancel',PUCK_SLOT=32,AIM='Targeting';
 const TRIALS=['p1','g1','c1','t5on','t5off','t2','t6','z1'];
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,48);}catch(e){return '?';}};
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const r2=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*100)/100:null;
 const finish=o=>{let s;try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({probe:'three-body-two-pucks-drive',error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:'three-body-two-pucks-drive',word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const G=global.twoPucksDrive||(global.twoPucksDrive={trials:{},order:[],current:null,timer:null,held:new Map(),errors:[]});
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
 const two=()=>{const t=global.threeBodyTwoPucks;return t&&read(()=>t.isCurrent(),false)===true?t:null;};
 const tagOf=name=>{const t=new FGameplayTag();t.TagName=name;return t;};
 const TAGS={P:'Ability.Recalling',A:'Ability.Recalling.Accelerated',B:'Ability.Status.BlockRecall',S:'Ability.Status.BlockSwap',
  R:'Ability.Recalling',E:'Ability.Status.Ethereal'};
 const live=()=>(read(()=>Array.from(ps.AvatarStates))||[]).map(st=>read(()=>st.getPawn()));
 // Bodies by identity: the roster of this world (the two-pucks step's install list when it is installed, else the list
 // at the first read); a new order of ps.AvatarStates is counted and never renames a body.
 function roster(){
  let R=G.roster;
  if(!R||R.world!==GWorld||R.pc!==pc||!R.pawns.every(valid)){
   const t=two(),fromTwo=t&&typeof t.bodies==='function'?read(()=>t.bodies()):null;
   const own=Array.isArray(fromTwo)&&fromTwo.length===3;
   const l=own?fromTwo:live();
   if(l.length!==3||new Set(l).size!==3||l.some(p=>!p))return null;
   R=G.roster={world:GWorld,pc:pc,pawns:l.slice(),source:own?'two-pucks':'list',order:live(),changes:0,last:null};
  }
  const l=live();
  if(l.length===3&&l.some((p,i)=>p!==R.order[i])){R.changes++;R.last=Date.now();R.order=l;}
  return R;
 }
 const pawns=()=>{const R=roster();return R?R.pawns:live();};
 const rosterOf=()=>{const R=G.roster;return R?{source:R.source,'order-changes':R.changes,'last-change-wall':R.last}:null;};
 const idx=p=>p?pawns().indexOf(p):-1;
 const hand=p=>read(()=>p.GetPrimaryEquippedItem());
 const isPuck=i=>!!i&&read(()=>i.GetSlot())===PUCK_SLOT;
 const puckItem=p=>{const items=read(()=>Array.from(p.AvatarState.GetAllInventoryItems().OutItems));return items?items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null:null;};
 const throwMachine=p=>{const i=puckItem(p);const a=i?read(()=>i.GetPrimaryAbilityInstance()):null;return a?read(()=>a.ThrowSM):null;};
 const throwState=p=>{const m=throwMachine(p);return m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null;};
 const swapMachine=p=>{
  const items=read(()=>Array.from(p.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items))||[];
  for(const spec of items)for(const inst of read(()=>Array.from(spec.ReplicatedInstances))||[])if(String(inst).startsWith('[GA_Swap_C_'))return read(()=>inst.SwapSM);
  return null;
 };
 const has=(o,name)=>{const v=read(()=>o.hasTag(tagOf(name)));return v===true?1:(v===false?0:'?');};
 const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return typeof f==='number'&&Number.isFinite(f)?f:null;};
 const where=p=>{const v=read(()=>p.K2_GetActorLocation());return v?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;};
 const keysDown=()=>['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton']
  .filter(n=>read(()=>{const k=new FKey();k.KeyName=n;return pc.IsInputKeyDown(k);},false)===true);

 // ---- the discs: the two-pucks step's list, else the discs seen in the slot (kept by this probe)
 function discs(c){
  const t=two();
  const out=[];
  if(t)for(const d of read(()=>t.discs())||[])out.push(d);
  for(const d of c.seen)if(!out.includes(d))out.push(d);
  return out.filter(d=>valid(d)&&(read(()=>d.GetRedeployTimeRemaining())||0)>0);
 }
 const bodyOfDisc=d=>idx(read(()=>d.PawnToRedeploy));
 const travelling=(c,b)=>discs(c).some(d=>bodyOfDisc(d)===b);
 const discOf=(c,b)=>discs(c).find(d=>bodyOfDisc(d)===b)||null;
 function row(c){
  const pw=pawns(),ctrl=read(()=>pc.K2_GetPawn());
  const cur=read(()=>ps.GetActiveRedeployActor()),disc=cur?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  if(disc&&!c.seen.includes(disc))c.seen.push(disc);
  const slot=!cur?'-':(disc?'disc-'+bodyOfDisc(disc):'proj');
  const h=ctrl?hand(ctrl):null;
  const sm=ctrl?swapMachine(ctrl):null;
  const sw=sm&&read(()=>sm.IsActive())===true?String(read(()=>sm.GetCurrentStateName())):'-';
  const list=discs(c).map(d=>bodyOfDisc(d)+':'+r2(read(()=>d.GetRedeployTimeRemaining()))).join(';')||'-';
  const tags='P'+has(ps,TAGS.P)+'A'+has(ps,TAGS.A)+'B'+(ctrl?has(ctrl,TAGS.B):'?')+'S'+(ctrl?has(ctrl,TAGS.S):'?')+'R'+(ctrl?has(ctrl,TAGS.R):'?')+
   'E'+pw.map(p=>p?has(p,TAGS.E):'?').join('');
  return [Date.now()-c.began,frameNow(),slot,read(()=>String(ps.RedeploySM.GetCurrentStateName())),read(()=>ps.IsRedeployInProgress())===true?1:0,
   idx(ctrl),idx(read(()=>ps.GetNextUncontrolledAvatar())),h?(isPuck(h)?32:read(()=>h.GetSlot())):'-',ctrl?throwState(ctrl)||'-':'?',sw,list,tags];
 }
 // A row is kept at a change of what it shows (the discs by body only: their time left changes every frame) or after 100 ms.
 const keyRow=r=>JSON.stringify(r.slice(2,10).concat([String(r[10]).replace(/:[^;]*/g,''),r[11]]));
 function keepRow(c,force){
  const r=row(c);
  const k=keyRow(r);
  if(force||k!==c.lastKey||Date.now()-c.lastRowAt>=ROW_MS){
   if(c.rows.length<MAX_ROWS){c.rows.push(r);}else c['rows-dropped']++;
   c.lastKey=k;c.lastRowAt=Date.now();
  }
  return r;
 }
 // ---- inputs
 function tap(c,action,ms,name){
  if(typeof input!=='function')throw Error('engine test input unavailable');
  const down=keysDown();
  if(down.length){c.events.push([Date.now()-c.began,'refused-'+name,down.join(' ')]);return false;}
  input(pc,action,0);
  G.held.set(action,Date.now()+ms);
  c.events.push([Date.now()-c.began,'tap-'+name,frameNow()]);
  return true;
 }
 function releaseDue(all){for(const [a,until] of Array.from(G.held.entries()))if(all||Date.now()>=until){try{input(pc,a,1);}catch(e){}G.held.delete(a);}}
 function aimAt(c,b){
  const body=read(()=>pc.K2_GetPawn()),target=pawns()[b];
  const from=read(()=>body.K2_GetActorLocation()),to=read(()=>target.K2_GetActorLocation());
  let yaw=null,how='straight';
  try{
   const path=UNavigationSystemV1.FindPathToLocationSynchronously(GWorld,from,to,body,null);
   if(path&&path.IsValid()){const pts=JSON.parse(JSON.stringify(path.PathPoints));if(pts.length>1){yaw=Math.atan2(pts[1].Y-pts[0].Y,pts[1].X-pts[0].X)*180/Math.PI;how='route';}}
  }catch(e){c.errors.push('route: '+bad(e));}
  if(yaw===null)yaw=Math.atan2(to.Y-from.Y,to.X-from.X)*180/Math.PI;
  const r=FRotator.makeRotator(-15,yaw,0);body.ForceViewRotation(r);pc.SetControlRotation(r);
  c.view={body:body,Pitch:-15,Yaw:yaw};
  c.events.push([Date.now()-c.began,'aimed',Math.round(yaw),how]);
 }
 // ---- the findings a trial records (the reader judges them)
 const F=(c,k,v)=>{if(!(k in c.findings))c.findings[k]=v;};
 const ms=c=>Date.now()-c.began;
 const ctrlIdx=()=>idx(read(()=>pc.K2_GetPawn()));
 const nextIdx=()=>idx(read(()=>ps.GetNextUncontrolledAvatar()));
 const inHandAiming=()=>{const p=read(()=>pc.K2_GetPawn());return !!p&&isPuck(hand(p))&&throwState(p)===AIM;};
 const handPuck=()=>{const p=read(()=>pc.K2_GetPawn());return !!p&&isPuck(hand(p));};
 const flying=()=>{const cur=read(()=>ps.GetActiveRedeployActor());if(cur&&!read(()=>LibDuality.GetRedeployDisc(ps)))return true;const t=two();return !!t&&(read(()=>t.flights())||[]).length>0;};
 const gate=()=>{
  const p=read(()=>pc.K2_GetPawn()),nx=read(()=>ps.GetNextUncontrolledAvatar());
  const m=p?throwMachine(p):null;
  return {'slot-disc':!!read(()=>LibDuality.GetRedeployDisc(ps)),'throw-machine':!!m&&read(()=>m.IsActive())===true,
   'next-alive':!!nx&&read(()=>nx.IsAlive())===true,'next-ethereal':nx?has(nx,TAGS.E):'?','in-progress':read(()=>ps.IsRedeployInProgress()),
   'ps-throw-tag':has(ps,'Ability.Status.Throw')};
 };
 // ---- the steps
 const wait=(name,msWait)=>({name,do:c=>{c.until=Date.now()+msWait;},until:c=>Date.now()>=c.until,cap:msWait+1000});
 const S={
  far:{name:'far',do:c=>{
    const pw=pawns(),me=read(()=>pc.K2_GetPawn()),mine=where(me);
    const others=[0,1,2].filter(i=>pw[i]!==me);
    const dist=i=>{const w=where(pw[i]);return w&&mine?Math.hypot(w[0]-mine[0],w[1]-mine[1]):-1;};
    c.x=others.slice().sort((a,b)=>dist(b)-dist(a))[0];c.y=others.find(i=>i!==c.x);
    F(c,'x',c.x);F(c,'y',c.y);F(c,'distances-cm',others.map(i=>[i,Math.round(dist(i))]));
   },until:()=>true,cap:100},
  pick:{name:'pick',do:c=>{const me=ctrlIdx();c.x=nextIdx();c.y=[0,1,2].find(i=>i!==me&&i!==c.x);F(c,'x',c.x);F(c,'y',c.y);},until:()=>true,cap:100},
  aim:{name:'aim',do:c=>aimAt(c,c.x),until:()=>true,cap:100},
  out:{name:'out',do:c=>{if(!handPuck())tap(c,PUCK,60,'puck-out');},until:()=>inHandAiming(),cap:2500,fatal:true},
  switchx:{name:'switch',do:c=>{if(nextIdx()!==c.x)tap(c,PUCK,60,'puck-switch');},until:c=>nextIdx()===c.x&&inHandAiming(),cap:3000,fatal:true},
  fire:{name:'fire',do:c=>{tap(c,FIRE,70,'fire');F(c,'fired-ms',ms(c));},until:c=>flying()||travelling(c,c.x),cap:2500,fatal:true},
  flight:{name:'flight',do:()=>{},until:c=>{if(flying()){F(c,'flight-ms',ms(c));return true;}return travelling(c,c.x);},cap:2500},
  disc:{name:'disc',do:()=>{},until:c=>{if(travelling(c,c.x)){F(c,'x-disc-ms',ms(c));F(c,'x-remaining',r2(read(()=>discOf(c,c.x).GetRedeployTimeRemaining())));c.xdisc=discOf(c,c.x);return true;}return false;},cap:4000,fatal:true},
  arrive:{name:'arrive',do:()=>{},until:c=>{if(!travelling(c,c.x)){c.arrived[c.x]=true;F(c,'x-arrived-ms',ms(c));F(c,'x-arrived-at',where(pawns()[c.x]));return true;}return false;},cap:10000},
  arrivey:{name:'arrive-y',do:()=>{},until:c=>{if(!travelling(c,c.y)){c.arrived[c.y]=true;F(c,'y-arrived-ms',ms(c));F(c,'y-arrived-at',where(pawns()[c.y]));return true;}return false;},cap:10000}
 };
 const press=(name,key,tapName)=>({name,do:c=>{c.pressAt=ms(c);c.pressHand=label(hand(read(()=>pc.K2_GetPawn())));c.pressNext=nextIdx();c.pressCtrl=ctrlIdx();
   F(c,name+'-ms',c.pressAt);F(c,name+'-gate',gate());F(c,name+'-next-before',c.pressNext);F(c,name+'-x-travelling',travelling(c,c.x));
   F(c,name+'-y-travelling',c.y!==null&&travelling(c,c.y));tap(c,key,60,tapName);},until:()=>true,cap:100});
 const look=(name,msWait)=>({name,do:c=>{c.until=Date.now()+msWait;},until:c=>{
   if(Date.now()<c.until)return false;
   const p=read(()=>pc.K2_GetPawn());
   F(c,name+'-hand',isPuck(hand(p))?32:label(hand(p)));F(c,name+'-next',nextIdx());F(c,name+'-ctrl',ctrlIdx());
   F(c,name+'-x-travelling-end',travelling(c,c.x));F(c,name+'-y-travelling-end',c.y!==null&&travelling(c,c.y));
   return true;},cap:msWait+1000});
 const yout={name:'y-out',do:()=>{},until:c=>{if(inHandAiming()&&nextIdx()===c.y){F(c,'y-out-ms',ms(c));F(c,'y-out-x-travelling',travelling(c,c.x));return true;}return false;},cap:2500};
 const yfire={name:'y-fire',do:c=>{tap(c,FIRE,70,'fire-y');F(c,'y-fired-ms',ms(c));F(c,'y-fired-x-travelling',travelling(c,c.x));},until:()=>true,cap:100};
 const ydisc={name:'y-disc',do:()=>{},until:c=>{
   if(c.findings['x-arrived-ms']===undefined&&!travelling(c,c.x)&&c.findings['y-fired-ms']!==undefined){F(c,'x-arrived-ms',ms(c));F(c,'x-arrived-with-y-in-air',flying()&&!travelling(c,c.y));F(c,'x-arrived-at',where(pawns()[c.x]));}
   if(travelling(c,c.y)){F(c,'y-disc-ms',ms(c));F(c,'two-alive',travelling(c,c.x));return true;}return false;},cap:3500};
 // ---- the redeploy clock (F2): each value a number (rounded to 1 ms), or why it is not one
 const clockRead=f=>{try{const v=f();return typeof v==='number'&&Number.isFinite(v)?Math.round(v*1000)/1000:(v===undefined?'none':'not a number: '+String(v).slice(0,40));}catch(e){return bad(e);}};
 const clock=c=>({finish:clockRead(()=>ps.RedeploySM.RedeployFinishTime),duration:clockRead(()=>ps.RedeploySM.RedeployDuration),
  now:clockRead(()=>LibFixedTick.GetCurrentTime(GWorld)),'x-remaining':clockRead(()=>c.xdisc.GetRedeployTimeRemaining()),
  state:read(()=>String(ps.RedeploySM.GetCurrentStateName()))});
 // ---- pictures (F3)
 const PIC_SETTLE=120,PIC_AFTER=150,FACING_DEG=25;
 const placeOf=a=>{const v=read(()=>a.K2_GetActorLocation());return v&&typeof v.X==='number'?{X:v.X,Y:v.Y,Z:v.Z}:null;};
 const viewOf=p=>{const r=read(()=>p.GetControlRotation());return r&&typeof r.Yaw==='number'&&typeof r.Pitch==='number'?{Pitch:r.Pitch,Yaw:r.Yaw}:null;};
 const writeView=(body,pitch,yaw)=>{const r=FRotator.makeRotator(pitch,yaw,0);body.ForceViewRotation(r);pc.SetControlRotation(r);};
 function subjects(c){
  const pts=[];
  for(const b of [c.x,c.y]){
   if(typeof b!=='number')continue;
   const d=discOf(c,b);
   const p=d?placeOf(d):(c.arrived[b]?placeOf(pawns()[b]):null);
   if(p)pts.push(p);
  }
  return pts;
 }
 const picture=label=>[
  {name:'pic-aim-'+label,do:c=>{
    const body=read(()=>pc.K2_GetPawn()),rec={label:label,ms:ms(c),aid:null,taken:null,back:null};
    c.pictures.push(rec);c.pic=rec;
    const pts=subjects(c),eye=body?placeOf(body):null,v=body?viewOf(body):null;
    rec.view=v?[Math.round(v.Pitch),Math.round(v.Yaw)]:'not readable';rec.subjects=pts.length;
    if(!pts.length||!eye){rec.aid='none: no subject or no place to look from';return;}
    const m={X:pts.reduce((a,p)=>a+p.X,0)/pts.length,Y:pts.reduce((a,p)=>a+p.Y,0)/pts.length,Z:pts.reduce((a,p)=>a+p.Z,0)/pts.length};
    const yaw=Math.atan2(m.Y-eye.Y,m.X-eye.X)*180/Math.PI;
    const pitch=Math.max(-45,Math.min(10,Math.atan2(m.Z-(eye.Z+60),Math.hypot(m.X-eye.X,m.Y-eye.Y))*180/Math.PI));
    const off=v?Math.abs(((yaw-v.Yaw)%360+540)%360-180):null;
    if(off!==null&&off<=FACING_DEG){rec.aid='none: the view faces the subjects ('+Math.round(off)+' deg)';return;}
    rec.prior=v?{Pitch:v.Pitch,Yaw:v.Yaw,from:'read'}:(c.view&&c.view.body===body?{Pitch:c.view.Pitch,Yaw:c.view.Yaw,from:'driver-last'}:null);
    rec.body=body;
    writeView(body,pitch,yaw);
    rec.aid='test-aid: the view written toward the midpoint of '+pts.length+' subject(s) ('+Math.round(pitch)+', '+Math.round(yaw)+')';
    c.events.push([ms(c),'test-aid-view',label,Math.round(yaw)]);
   },until:()=>true,cap:100},
  wait('pic-settle-'+label,PIC_SETTLE),
  {name:'pic-'+label,do:c=>{
    const rec=c.pic;let ok=false;
    try{const s=global.screenShots;ok=!!(s&&typeof s.take==='function'&&s.take('twopucks '+c.name+' '+label)===true);}catch(e){rec.error=bad(e);}
    rec.taken=ok;c.events.push([ms(c),'picture',label,ok]);
   },until:()=>true,cap:100},
  wait('pic-hold-'+label,PIC_AFTER),
  {name:'pic-back-'+label,do:c=>{
    const rec=c.pic;c.pic=null;
    if(!rec||!rec.body)return;
    const now_=read(()=>pc.K2_GetPawn());
    if(now_!==rec.body)rec.back='not written back: the body in control changed';
    else if(!rec.prior)rec.back='not written back: no view known from before';
    else{writeView(rec.body,rec.prior.Pitch,rec.prior.Yaw);rec.back='test-aid: written back ('+rec.prior.from+')';c.events.push([ms(c),'test-aid-view-back',label,Math.round(rec.prior.Yaw)]);}
    delete rec.body;delete rec.prior;
   },until:()=>true,cap:100}];
 const PROGRAMS={
  p1:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.disc,
   {name:'aid-null',do:c=>{F(c,'clock-before',clock(c));const before=read(()=>String(ps.RedeploySM.GetCurrentStateName()));let err=null;try{ps.SetActiveRedeployActor(null);}catch(e){err=bad(e);}F(c,'clock-null',clock(c));
     F(c,'aid-null',{before:before,error:err,after:read(()=>String(ps.RedeploySM.GetCurrentStateName())),slot:label(read(()=>ps.GetActiveRedeployActor())),
      'in-progress':read(()=>ps.IsRedeployInProgress()),'x-remaining':r2(read(()=>c.xdisc.GetRedeployTimeRemaining())),'x-travelling':travelling(c,c.x)});},until:()=>true,cap:100},
   wait('w1',150),
   {name:'aid-register',do:c=>{let err=null;try{ps.SetActiveRedeployActor(c.xdisc);}catch(e){err=bad(e);}F(c,'clock-register',clock(c));
     F(c,'aid-register',{error:err,state:read(()=>String(ps.RedeploySM.GetCurrentStateName())),slot:label(read(()=>ps.GetActiveRedeployActor())),
      'machine-remaining':r2(read(()=>ps.RedeploySM.GetRedeployTimeRemaining())),'x-remaining':r2(read(()=>c.xdisc.GetRedeployTimeRemaining())),
      'in-progress':read(()=>ps.IsRedeployInProgress())});},until:()=>true,cap:100},
   press('c7shut',PUCK,'puck-c7-shut'),look('c7shut',400),
   {name:'aid-choose',do:c=>{let err=null,r=null;try{ps.SetActiveRedeployActor(null);r=global.threeBodyPuckKey.chooseOther(ps);}catch(e){err=bad(e);}
     F(c,'aid-choose',{error:err,chosen:r?r.chosen:null,reason:r?r.reason:null,refused:r?r.refused:null,next:nextIdx(),'x-travelling':travelling(c,c.x)});},until:()=>true,cap:100},
   {name:'machine-free',do:()=>{},until:()=>{const p=read(()=>pc.K2_GetPawn());const m=p?throwMachine(p):null;return !m||read(()=>m.IsActive())!==true;},cap:1500},
   press('c7open',PUCK,'puck-c7-open'),
   {name:'c7open-out',do:()=>{},until:c=>{if(handPuck()){F(c,'c7open-out-ms',ms(c));return true;}return false;},cap:1200},
   {name:'aid-cancel',do:c=>{const p=read(()=>pc.K2_GetPawn()),h=hand(p);if(isPuck(h)){try{h.GetPrimaryAbilityInstance().K2_CancelAbility();F(c,'aid-cancel','asked');}catch(e){F(c,'aid-cancel',bad(e));}}},
    until:()=>!handPuck(),cap:1500},
   S.arrive,wait('end',800)],
  g1:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.flight,S.disc,S.arrive,wait('end',800)],
  c1:[S.pick,S.aim,S.out,wait('settle',400),S.fire,S.disc,wait('w1',100),press('swap',SWAP,'swap'),...picture('x-travels'),
   {name:'in-x',do:()=>{},until:c=>{if(ctrlIdx()===c.x){F(c,'in-x-ms',ms(c));return true;}return false;},cap:12000},S.arrive,wait('end',800)],
  t5on:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.flight,wait('w1',60),press('press',PUCK,'puck-in-flight'),S.disc,yout,wait('w2',150),
   press('t4',PUCK,'puck-t4'),look('t4',400),
   {name:'cancel',do:c=>{if(handPuck())tap(c,CANCEL,60,'cancel');},until:()=>!handPuck(),cap:1500},S.arrive,wait('end',800)],
  t5off:[S.pick,S.aim,S.out,wait('settle',400),S.fire,S.flight,wait('w1',60),press('press',PUCK,'puck-in-flight'),S.disc,look('after',1200),S.arrive,wait('end',800)],
  t2:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.disc,...picture('x-landed'),press('press',PUCK,'puck-r2'),yout,wait('w2',120),yfire,ydisc,
   ...picture('y-landed'),press('t3',PUCK,'puck-r3'),look('t3',300),press('swap',SWAP,'swap'),
   {name:'swap-state',do:()=>{},until:c=>{const sm=swapMachine(read(()=>pc.K2_GetPawn()));F(c,'swap-state',sm&&read(()=>sm.IsActive())===true?String(read(()=>sm.GetCurrentStateName())):'-');return true;},cap:100},
   S.arrive,...picture('x-arrived'),{name:'in-x',do:()=>{},until:c=>{if(ctrlIdx()===c.x){F(c,'in-x-ms',ms(c));return true;}return false;},cap:6000},S.arrivey,...picture('y-arrived'),wait('end',800)],
  t6:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.disc,press('press',PUCK,'puck-r2'),yout,wait('w2',150),press('t4',PUCK,'puck-t4'),look('t4',400),
   {name:'wait-x',do:()=>{},until:c=>{const d=discOf(c,c.x);const r=d?read(()=>d.GetRedeployTimeRemaining()):0;return !d||r<=0.35;},cap:10000},
   yfire,ydisc,S.arrivey,wait('end',800)],
  z1:[S.far,S.aim,S.out,S.switchx,wait('settle',400),S.fire,S.disc,wait('w1',300),press('press',PUCK,'puck-after-removal'),look('after',800),S.arrive,wait('end',800)]
 };
 // ---- the runner of a trial: one look per engine frame
 function stop(c,why){
  releaseDue(true);
  if(G.timer!==null){try{clearInterval(G.timer);}catch(e){}G.timer=null;}
  if(c.pic&&c.pic.body){const rec=c.pic;try{if(rec.prior&&read(()=>pc.K2_GetPawn())===rec.body){writeView(rec.body,rec.prior.Pitch,rec.prior.Yaw);rec.back='test-aid: written back at the stop ('+rec.prior.from+')';}else rec.back='not written back: the trial stopped';}catch(e){rec.back=bad(e);}delete rec.body;delete rec.prior;c.pic=null;}
  c.ended=why;c['ended-ms']=ms(c);
  try{keepRow(c,true);}catch(e){}
  try{const t=two();c.end={'two-pucks':t?read(()=>t.report()):null};}catch(e){}
  try{const k=global.threeBodyPuckKey;const r=k?read(()=>k.report()):null;c.end.key=r?{travel:r.travel,ignored:r.ignored,choices:r.choices,'last-refusal':r['last-refusal']}:null;}catch(e){}
  G.current=null;
 }
 function step(c){
  const f=frameNow();
  if(f!==null){if(f===c.frame)return;c.frame=f;}
  releaseDue(false);
  if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc)return stop(c,'controller-changed');
  if(ms(c)>HARD_END)return stop(c,'hard-end');
  keepRow(c,false);
  const prog=PROGRAMS[c.name];
  while(c.at<prog.length){
   const s=prog[c.at];
   if(!c.started){c.started=true;c.stepAt=Date.now();try{s.do(c);}catch(e){c.errors.push(s.name+': '+bad(e));return stop(c,'threw-'+s.name);}keepRow(c,true);}
   let ok=false;try{ok=s.until(c);}catch(e){c.errors.push(s.name+' until: '+bad(e));return stop(c,'threw-'+s.name);}
   if(ok){c.done.push([s.name,ms(c)]);c.at++;c.started=false;continue;}
   if(Date.now()-c.stepAt>s.cap){
    c.timeouts.push([s.name,ms(c)]);
    if(s.fatal)return stop(c,'timeout-'+s.name);
    c.at++;c.started=false;continue;
   }
   return;
  }
  stop(c,'done');
 }
 function begin(name){
  if(G.current)return {started:false,error:'ERROR: a trial is running: '+G.current.name};
  if(G.trials[name])return {started:false,error:'ERROR: trial '+name+' was recorded already'};
  if(!pc||!ps||read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc)return {started:false,error:'ERROR: no local range controller'};
  if(pawns().length!==3)return {started:false,error:'ERROR: three bodies required'};
  if(typeof input!=='function')return {started:false,error:'ERROR: engine test input unavailable'};
  const down=keysDown();
  if(down.length)return {started:false,error:'ERROR: a key is down: '+down.join(' ')};
  if(handPuck())return {started:false,error:'ERROR: the puck is in hand'};
  const c={name:name,began:Date.now(),frame:null,at:0,started:false,stepAt:0,rows:[],'rows-dropped':0,lastKey:null,lastRowAt:0,
   events:[],findings:{},done:[],timeouts:[],errors:[],seen:[],x:null,y:null,ended:null,end:{},'two-pucks-at-start':!!two(),
   pictures:[],arrived:{},view:null,pic:null,
   'hold-at-start':two()?read(()=>two().hold()):null};
  G.trials[name]=c;G.order.push(name);G.current=c;
  keepRow(c,true);
  G.timer=setInterval(()=>{try{step(c);}catch(e){c.errors.push('look: '+bad(e));stop(c,'threw-look');}},LOOK_MS);
  return {started:true,trial:name,steps:PROGRAMS[name].map(s=>s.name),'two-pucks':c['two-pucks-at-start'],hold:c['hold-at-start']};
 }
 function summary(c){
  return {trial:c.name,ended:c.ended,'ended-ms':c['ended-ms'],running:G.current===c,rows:c.rows.length,'rows-dropped':c['rows-dropped'],x:c.x,y:c.y,
   pictures:c.pictures.map(p=>({label:p.label,ms:p.ms,taken:p.taken,aid:p.aid,back:p.back,view:p.view,subjects:p.subjects,error:p.error||null})),roster:rosterOf(),
   'two-pucks-at-start':c['two-pucks-at-start'],'hold-at-start':c['hold-at-start'],done:c.done,timeouts:c.timeouts,errors:c.errors.slice(0,6),
   events:c.events.slice(0,24),findings:c.findings};
 }
 function fields(){
  const out={};
  const one=(k,f)=>{try{const v=f();out[k]=v===undefined?'none':v;}catch(e){out[k]=bad(e);}};
  one('ps-has-tag-recalling',()=>ps.hasTag(tagOf(TAGS.P)));
  one('ps-has-tag-accelerated',()=>ps.hasTag(tagOf(TAGS.A)));
  one('redeploy-machine-state',()=>String(ps.RedeploySM.GetCurrentStateName()));
  one('redeploy-machine-active',()=>ps.RedeploySM.IsActive());
  one('redeploy-finish-time',()=>ps.RedeploySM.RedeployFinishTime);
  one('redeploy-duration',()=>ps.RedeploySM.RedeployDuration);
  one('fixed-tick-time',()=>LibFixedTick.GetCurrentTime(GWorld));
  one('pictures-following',()=>!!(global.screenShots&&global.screenShots.follow));
  one('redeploy-disc',()=>label(LibDuality.GetRedeployDisc(ps)));
  one('two-pucks-step',()=>!!two());
  one('key-step-choose',()=>typeof read(()=>global.threeBodyPuckKey.chooseOther));
  const bodies=[];
  for(const p of pawns()){
   const b={};
   const o=(k,f)=>{try{const v=f();b[k]=v===undefined?'none':v;}catch(e){b[k]=bad(e);}};
   o('ethereal',()=>p.hasTag(tagOf(TAGS.E)));
   o('block-recall',()=>p.hasTag(tagOf(TAGS.B)));
   o('pending-item',()=>label(p.PendingPrimaryItem));
   o('view',()=>{const r=p.GetControlRotation();return [Math.round(r.Pitch),Math.round(r.Yaw)];});
   const item=puckItem(p),ab=item?read(()=>item.GetPrimaryAbilityInstance()):null;
   b.ability=label(ab);
   o('recharge-effect-class',()=>label(ab.RechargeEffectClass));
   o('cooldown-effect-class',()=>label(ab.CooldownGameplayEffectClass));
   o('item-stack-cost',()=>ab.ItemStackCost);
   o('position',()=>where(p));
   bodies.push(b);
  }
  out.bodies=bodies;
  out['in-control']=ctrlIdx();out.next=nextIdx();out.roster=rosterOf();
  return out;
 }
 try{
  let m;
  if(word==='fields')return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,fields:fields()});
  if((m=/^start-([a-z0-9]+)$/.exec(word))){
   if(!TRIALS.includes(m[1]))return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,started:false,error:'ERROR: unknown trial ('+TRIALS.join(', ')+')'});
   return finish(Object.assign({probe:'three-body-two-pucks-drive',version:VERSION,word:word},begin(m[1])));
  }
  if((m=/^rows-([a-z0-9]+)-(\d+)$/.exec(word))){
   const c=G.trials[m[1]],page=Number(m[2]);
   if(!c)return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,error:'ERROR: no such trial'});
   const pages=[];let cur=[],size=0;
   for(const r of c.rows){const s=JSON.stringify(r).length+1;if(size+s>PAGE_BYTES&&cur.length){pages.push(cur);cur=[];size=0;}cur.push(r);size+=s;}
   if(cur.length)pages.push(cur);
   return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,trial:c.name,page:page,pages:pages.length,running:G.current===c,ended:c.ended,
    columns:['ms','frame','slot','machine','in-progress','in-control','next','hand','throw','swap','discs','tags'],rows:pages[page-1]||[]});
  }
  if((m=/^(trial|end)-([a-z0-9]+)$/.exec(word))){
   const c=G.trials[m[2]];
   if(!c)return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,error:'ERROR: no such trial'});
   if(m[1]==='trial')return finish(Object.assign({probe:'three-body-two-pucks-drive',version:VERSION,word:word},summary(c)));
   return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,trial:c.name,ended:c.ended,end:c.end});
  }
  if(word==='halt'){const c=G.current;if(c)stop(c,'halted');return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,halted:!!c});}
  if(word!=='state')return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,error:'ERROR: unknown word'});
  return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,order:G.order.slice(),running:G.current?G.current.name:null,
   roster:rosterOf(),trials:G.order.map(n=>{const c=G.trials[n];return {trial:n,ended:c.ended,rows:c.rows.length,timeouts:c.timeouts.length,errors:c.errors.length};})});
 }catch(e){return finish({probe:'three-body-two-pucks-drive',version:VERSION,word:word,error:bad(e)});}
})();
