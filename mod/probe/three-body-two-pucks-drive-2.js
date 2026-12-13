// PROBE, for one unattended test session only (three bodies, stage 15, second issue; tag twopucks2,
// tools/pending/three-body/stage15b/terms.md). Not part of any build and not a step of the range setup. Version 2 of the
// driver mod/probe/three-body-two-pucks-drive.js (unchanged on disk); its global is twoPucksDrive2, so the two never meet.
//
// What changed from version 1 (the second brief, item 4; the diagnosis of twopucks1, B1 to B7):
//   - Every press meant for a state waits on that state, never on a fixed time: the redeploy machine
//     (ps.RedeploySM.GetCurrentStateName()), the throw machine of the body in control (its ThrowSM.GetCurrentStateName()),
//     the item in hand, the disc's time left (disc.GetRedeployTimeRemaining()). The state read at the press is recorded
//     with it ('<press>-state'). A press whose state does not come within its bound is not made: the trial is marked
//     'not arranged' at that press, its puck is put away (AbilityCancel), and it ends 'not-arranged-<press>'; such a
//     trial is judged by nothing.
//   - Long travels and separate landings: before X's throw, with X's puck in hand (Targeting), the view is turned
//     through twelve headings 30 degrees apart at 10 degrees above level (a named test aid: the view written, as the aim
//     of version 1), and at each the game's own predicted travel time for X is read (ps.RedeploySM.GetRedeployTimeRemaining()
//     returns PredictedRedeployDuration while Targeting, bundle 77759-77761; the game writes it from
//     LibDuality.GetRedeployDurationForPawn at the predicted landing, 16201-16203). Beside it, for the same heading, the
//     game's routine LibDuality.GetRedeployDurationForPawnWithScale(X, point, 1.0) (bundle 70586-70604; the game's own
//     call 42100) at the point the throw would reach (the owner's place plus the last measured throw distance at that
//     pitch, else 900 cm, put on the ground by LibDuality.GetNearestValidSpawnLocation(point, FVector.upVector), the form
//     of bundle 68167). The heading chosen: a prediction (else the routine's time) of at least the trial's need (2.5 s;
//     3.5 s in t2) and at least 0.4 s away from X's time to the owner's own feet (a throw that hits an object close in
//     front lands at the owner's feet: entries 2 and 3 of twopucks1; this is the aid 'aim away from it'); of those, the
//     one nearest the need plus one second. Y's heading (t2, t6): turned from X's by 90, -90, 135, -135, 180 degrees,
//     the first whose point lies at least 600 cm from X's real landing and whose prediction for Y is not Y's time to the
//     owner's feet and is 2 s or more (else the longest of those tried). In t2, Y is fired only when its prediction is
//     at least 0.3 s longer than X's time left, so that X (selected) arrives first: the arrival of either disc empties
//     the slot (bundle 42377), and with the other order the queued swap can start into X while X still travels (the
//     stand-in showed it; the other order is not tried). Where each puck really landed is read back from its disc (PawnDeployLocation) before anything is
//     judged: the throw's distance, the landing's distance to every body, the two landings' distance.
//   - The control: the swap key only while the machine is Traveling and X's disc has at least 1 s left.
//   - The early press: e1 presses 150 ms after the fire tap with the thrown puck still the item in hand and the throw
//     machine in Release, ThrowProjectile or ProjectileThrownButNotActive; e2 after the puck has left the hand while it
//     flies (no disc yet); both with the hold on. e3 the same as e1 with the hold off, its landing at least 300 cm from
//     every body.
//   - Arrivals: for X and Y, the local factory's own record of the disc (global.localPuckFactory.attempts, the newest
//     record whose 'disc' is String(disc), mod/restore-local-puck.js 29 and 35: success, after, finished) and the
//     driver's own read of the body 300 ms after the disc's end (a watcher in every look, whatever step runs).
//   - Colours with two discs running: each kept row carries the paint step's and the colours step's own numbers per body
//     (counted from their report(): the paint step's slots of part 'disc' by the body they show; the colours step's live
//     entries of the path, ring and disc-emissive parts by target), 'p:<letter><count>...|c:...'.
//   - The clock: each kept row carries [RedeployDuration, RedeployFinishTime, LibFixedTick.GetCurrentTime(GWorld), the
//     HUD's countdown value]. The HUD's value is computed as the countdown widget computes it (bundle 93408-93412,
//     93443-93449): from the player's store row (global.debug.MobXStore.players, the row whose owner is the player state:
//     its redeployState, redeployDuration, redeployFinishTime), shown only when the state is Travelling (4) and the
//     duration is above 0, then max(finish - LibScript.GetCurrentTime(), 0); else null. That the widget's store
//     (DataStores.local.viewTargetPlayer) is this row is INFERRED.
// Kept from version 1: the rows (every 100 ms and at every change), the gate tags, bodies by identity (0 alpha, 1 beta,
// 2 omega), the pictures through mod/probe/screen-shot.js with their view aid and its put-back, the presses by the
// engine's test input (UMTInputBlueprintFunctionLibrary, 0 press / 1 release), never while one of twelve keys is down.
// It never reads the controller's control rotation (refused by the script layer); never possesses a body, never saves.
//
// What it presses: DualityEquipment (the puck), Fire, UseDualitySwap (the swap), AbilityCancel (the cancel).
// What it sets: the view of the body in control (ForceViewRotation and SetControlRotation): the aim and the sweep of
// headings before a throw, and the picture aid (toward the discs, written back after the picture).
//
// Words (global.scriptStageWord; cleared here):
//   fields                 one read of each form, each caught and reported alone (the new ones first tried here).
//   start-<trial>          begins a trial (g1 c2 e1 e2 t2 e3 t6 z1 o1); replies at once; the trial ends by itself.
//   rows-<trial>-<page>    page <page> (from 1) of that trial's rows (each page under 6,000 bytes of rows).
//   trial-<trial>          that trial's summary: ended and why, steps done, timeouts, errors, events, findings.
//   end-<trial>            what the two-pucks step, the key step and the order step reported when that trial ended.
//   state                  (default) every trial: ended or running and why.
//   halt                   ends the running trial now (its inputs released first).
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const VERSION=2,LOOK_MS=1,ROW_MS=100,PAGE_BYTES=6000,MAX_ROWS=420,MAX_REPLY=6900,HARD_END=34000,PROBE='three-body-two-pucks-drive-2';
 const PUCK='DualityEquipment',FIRE='Fire',SWAP='UseDualitySwap',CANCEL='AbilityCancel',PUCK_SLOT=32,AIM='Targeting';
 const THROWN=['Release','ThrowProjectile','ProjectileThrownButNotActive','CooldownState'],EARLY=['Release','ThrowProjectile','ProjectileThrownButNotActive'];
 const TRIALS=['g1','c2','e1','e2','t2','e3','t6','z1','o1'];
 const PITCH=10,SWEEP_MS=200,R_DEFAULT=900,FEET_S=0.4,APART_CM=600,AWAY_CM=300,READ_AFTER_MS=300,Y_MIN_S=2.0,Y_AFTER_S=0.3;
 const YAWS=[0,30,60,90,120,150,180,210,240,270,300,330],Y_TURNS=[90,-90,135,-135,180];
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const read=(f,d=null)=>{try{const v=f();return v===undefined?d:v;}catch(e){return d;}};
 const valid=o=>!!o&&(typeof IsValidUObject!=='function'||read(()=>IsValidUObject(o),false)===true);
 const bad=e=>'ERROR: '+String(e).slice(0,140);
 const label=o=>{if(o===null||o===undefined)return null;try{return String(o).replace(/^\[/,'').split(' ')[0].slice(0,48);}catch(e){return '?';}};
 const ascii=t=>t.replace(/[^\x00-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4));
 const num=v=>typeof v==='number'&&Number.isFinite(v);
 const r2=v=>num(v)?Math.round(v*100)/100:null;
 const r3=v=>num(v)?Math.round(v*1000)/1000:null;
 const finish=o=>{let s;try{s=ascii(JSON.stringify(o));}catch(e){return JSON.stringify({probe:PROBE,error:bad(e)});}
  if(s.length>MAX_REPLY)s=JSON.stringify({probe:PROBE,word:word,error:'ERROR: reply exceeded bound','reply-characters':s.length});return s;};
 const G=global.twoPucksDrive2||(global.twoPucksDrive2={trials:{},order:[],current:null,timer:null,held:new Map(),throwR:null});
 const pc=read(()=>LocalRangeController),ps=read(()=>pc.PlayerState);
 const input=read(()=>UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE']);
 const two=()=>{const t=global.threeBodyTwoPucks;return t&&read(()=>t.isCurrent(),false)===true?t:null;};
 const tagOf=name=>{const t=new FGameplayTag();t.TagName=name;return t;};
 const TAGS={P:'Ability.Recalling',A:'Ability.Recalling.Accelerated',B:'Ability.Status.BlockRecall',S:'Ability.Status.BlockSwap',R:'Ability.Recalling',E:'Ability.Status.Ethereal'};
 const live=()=>(read(()=>Array.from(ps.AvatarStates))||[]).map(st=>read(()=>st.getPawn()));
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
 const rosterOf=()=>{const R=G.roster;return R?{source:R.source,'order-changes':R.changes}:null;};
 const idx=p=>p?pawns().indexOf(p):-1;
 const ctrl=()=>read(()=>pc.K2_GetPawn());
 const hand=p=>read(()=>p.GetPrimaryEquippedItem());
 const isPuck=i=>!!i&&read(()=>i.GetSlot())===PUCK_SLOT;
 const puckItem=p=>{const items=read(()=>Array.from(p.AvatarState.GetAllInventoryItems().OutItems));return items?items.find(x=>!!x&&read(()=>x.GetSlot())===PUCK_SLOT)||null:null;};
 const throwMachine=p=>{const i=puckItem(p);const a=i?read(()=>i.GetPrimaryAbilityInstance()):null;return a?read(()=>a.ThrowSM):null;};
 const throwState=p=>{const m=p?throwMachine(p):null;return m&&read(()=>m.IsActive())===true?String(read(()=>m.GetCurrentStateName())):null;};
 const swapMachine=p=>{
  const items=read(()=>Array.from(p.GetSpectreAbilitySystemComponent().ActivatableAbilities.Items))||[];
  for(const spec of items)for(const inst of read(()=>Array.from(spec.ReplicatedInstances))||[])if(String(inst).startsWith('[GA_Swap_C_'))return read(()=>inst.SwapSM);
  return null;
 };
 const has=(o,name)=>{const v=read(()=>o.hasTag(tagOf(name)));return v===true?1:(v===false?0:'?');};
 const frameNow=()=>{const f=read(()=>Number(LibSystem.GetFrameCount()));return num(f)?f:null;};
 const where=v=>v&&num(v.X)?[Math.round(v.X),Math.round(v.Y),Math.round(v.Z)]:null;
 const placeOf=a=>where(read(()=>a.K2_GetActorLocation()));
 const flat=(a,b)=>a&&b?Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])):null;
 const machine=()=>read(()=>String(ps.RedeploySM.GetCurrentStateName()));
 const keysDown=()=>['W','A','S','D','SpaceBar','LeftControl','LeftShift','LeftAlt','F1','F3','LeftMouseButton','RightMouseButton']
  .filter(n=>read(()=>{const k=new FKey();k.KeyName=n;return pc.IsInputKeyDown(k);},false)===true);
 // ---- the discs: the two-pucks step's list, else the discs seen in the slot (kept by this probe)
 const left=d=>{const v=d?read(()=>d.GetRedeployTimeRemaining()):null;return num(v)?v:0;};
 function discs(c){
  const t=two(),out=[];
  if(t)for(const d of read(()=>t.discs())||[])out.push(d);
  for(const d of c.seen)if(!out.includes(d))out.push(d);
  return out.filter(d=>valid(d)&&left(d)>0);
 }
 const bodyOfDisc=d=>idx(read(()=>d.PawnToRedeploy));
 const discOf=(c,b)=>discs(c).find(d=>bodyOfDisc(d)===b)||null;
 const travelling=(c,b)=>typeof b==='number'&&!!discOf(c,b);
 const leftOf=(c,b)=>{const d=discOf(c,b);return d?left(d):0;};
 const recordOf=disc=>{const fac=read(()=>global.localPuckFactory);const l=fac&&Array.isArray(fac.attempts)?fac.attempts:[];const n=read(()=>String(disc));
  for(let i=l.length-1;i>=0;i--)if(l[i]&&l[i].disc===n)return l[i];return null;};
 // ---- the clock and the colours (each kept row)
 const storeRow=()=>{try{return Array.from(global.debug.MobXStore.players.values()).find(x=>x&&x.owner===ps)||null;}catch(e){return null;}};
 function clockCol(){
  const row=storeRow(),sd=row?read(()=>row.redeployDuration):null,sf=row?read(()=>row.redeployFinishTime):null,ss=row?read(()=>row.redeployState):null;
  const t=read(()=>LibScript.GetCurrentTime());
  const hud=ss===4&&num(sd)&&sd>0&&num(sf)&&num(t)?Math.max(sf-t,0):null;
  return [r3(read(()=>ps.RedeploySM.RedeployDuration)),r3(read(()=>ps.RedeploySM.RedeployFinishTime)),r3(read(()=>LibFixedTick.GetCurrentTime(GWorld))),r3(hud)];
 }
 const tally=n=>Object.keys(n).sort().map(k=>k+n[k]).join('')||'0';
 function colourCol(){
  const p=read(()=>global.threeBodyPuckPaint),c=read(()=>global.localThreeBodyColours);
  const pr=p&&typeof p.report==='function'?read(()=>p.report()):null,cr=c&&typeof c.report==='function'?read(()=>c.report()):null;
  let ps_='-',cs='-';
  if(pr&&Array.isArray(pr.slots)){const n={};for(const s of pr.slots)if(s&&s.part==='disc'){const k=String(s.shows).slice(0,1);n[k]=(n[k]||0)+1;}ps_=tally(n);}
  if(cr&&cr.parts){const n={};for(const k of ['path','ring','disc-emissive'])for(const e of ((cr.parts[k]||{}).entries||[]))
   if(e&&e.live&&e.target!==null&&e.target!==undefined){const nm=String(e['target-name']||e.target).slice(0,1);n[nm]=(n[nm]||0)+1;}cs=tally(n);}
  return 'p:'+ps_+'|c:'+cs;
 }
 function row(c){
  const pw=pawns(),me=ctrl();
  const cur=read(()=>ps.GetActiveRedeployActor()),disc=cur?read(()=>LibDuality.GetRedeployDisc(ps)):null;
  if(disc&&!c.seen.includes(disc))c.seen.push(disc);
  const slot=!cur?'-':(disc?'disc-'+bodyOfDisc(disc):'proj');
  const h=me?hand(me):null,sm=me?swapMachine(me):null;
  const sw=sm&&read(()=>sm.IsActive())===true?String(read(()=>sm.GetCurrentStateName())):'-';
  const list=discs(c).map(d=>bodyOfDisc(d)+':'+r2(left(d))).join(';')||'-';
  const tags='P'+has(ps,TAGS.P)+'A'+has(ps,TAGS.A)+'B'+(me?has(me,TAGS.B):'?')+'S'+(me?has(me,TAGS.S):'?')+'R'+(me?has(me,TAGS.R):'?')+'E'+pw.map(p=>p?has(p,TAGS.E):'?').join('');
  return [Date.now()-c.began,frameNow(),slot,machine(),read(()=>ps.IsRedeployInProgress())===true?1:0,idx(me),idx(read(()=>ps.GetNextUncontrolledAvatar())),
   h?(isPuck(h)?32:read(()=>h.GetSlot())):'-',me?throwState(me)||'-':'?',sw,list,tags];
 }
 const keyRow=r=>JSON.stringify(r.slice(2,10).concat([String(r[10]).replace(/:[^;]*/g,''),r[11]]));
 function keepRow(c,force){
  const r=row(c),k=keyRow(r);
  if(force||k!==c.lastKey||Date.now()-c.lastRowAt>=ROW_MS){
   r.push(clockCol());r.push(r[10]!=='-'?colourCol():'-');
   if(c.rows.length<MAX_ROWS)c.rows.push(r);else c['rows-dropped']++;
   c.lastKey=k;c.lastRowAt=Date.now();
  }
 }
 // ---- inputs and the view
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
 const writeView=(body,pitch,yaw)=>{const r=FRotator.makeRotator(pitch,yaw,0);body.ForceViewRotation(r);pc.SetControlRotation(r);};
 function aimTo(c,yaw,why){const b=ctrl();writeView(b,PITCH,yaw);c.view={body:b,Pitch:PITCH,Yaw:yaw};c.events.push([ms(c),'aimed-'+why,Math.round(yaw)]);}
 // ---- the game's travel times (test aid of the aim)
 const predicted=()=>{const v=read(()=>ps.RedeploySM.GetRedeployTimeRemaining());return num(v)&&v>=0?v:null;};
 const durationTo=(pawn,loc)=>{const v=read(()=>LibDuality.GetRedeployDurationForPawnWithScale(pawn,loc,1.0));return num(v)?v:null;};
 function pointAt(yaw,R){
  const me=ctrl(),at=me?read(()=>me.K2_GetActorLocation()):null;
  if(!at)return null;
  const a=yaw*Math.PI/180;
  const v=read(()=>FVector.makeVector(at.X+R*Math.cos(a),at.Y+R*Math.sin(a),at.Z));
  const s=v?read(()=>LibDuality.GetNearestValidSpawnLocation(v,FVector.upVector)):null;
  return s&&s.Location?s.Location:v;
 }
 const feetOf=pawn=>{const me=ctrl();const at=me?read(()=>me.K2_GetActorLocation()):null;return at?durationTo(pawn,at):null;};
 // ---- findings
 const F=(c,k,v)=>{if(!(k in c.findings))c.findings[k]=v;};
 const ms=c=>Date.now()-c.began;
 const ctrlIdx=()=>idx(ctrl());
 const nextIdx=()=>idx(read(()=>ps.GetNextUncontrolledAvatar()));
 const handPuck=()=>{const p=ctrl();return !!p&&isPuck(hand(p));};
 const inHandAiming=()=>{const p=ctrl();return !!p&&isPuck(hand(p))&&throwState(p)===AIM;};
 const flying=()=>{const cur=read(()=>ps.GetActiveRedeployActor());if(cur&&!read(()=>LibDuality.GetRedeployDisc(ps)))return true;const t=two();return !!t&&(read(()=>t.flights())||[]).length>0;};
 const stateAt=c=>({ms:ms(c),machine:machine(),throw:throwState(ctrl()),hand:handPuck()?32:label(hand(ctrl())),slot:label(read(()=>ps.GetActiveRedeployActor())),
  'x-left':r2(leftOf(c,c.x)),'y-left':c.y===null?null:r2(leftOf(c,c.y)),flight:flying(),next:nextIdx(),ctrl:ctrlIdx(),predicted:r2(predicted())});
 // ---- the arrivals watcher (every look): the factory's record and a read READ_AFTER_MS after the disc's end
 function watch(c){
  for(const who of ['x','y']){
   const d=c[who+'disc'];
   if(!d)continue;
   if(c.endAt[who]===undefined&&!(valid(d)&&left(d)>0)){c.endAt[who]=Date.now();F(c,who+'-end-ms',ms(c));F(c,who+'-end-place',placeOf(pawns()[c[who]]));}
   if(c.endAt[who]!==undefined&&!c.readDone[who]&&Date.now()-c.endAt[who]>=READ_AFTER_MS){
    c.readDone[who]=true;c.arrived[c[who]]=true;
    const at=placeOf(pawns()[c[who]]),rec=c[who+'rec'],land=c.findings[who+'-landing'];
    F(c,who+'-arrived-at',at);F(c,who+'-arrived-cm',flat(at,land));
    F(c,who+'-record',rec?{success:rec.success===undefined?null:rec.success,after:where(rec.after),finished:r3(rec.finished),'cm':flat(where(rec.after),land)}:null);
   }
  }
 }
 // ---- the steps
 const wait=(name,msWait)=>({name,do:c=>{c.until=Date.now()+msWait;},until:c=>Date.now()>=c.until,cap:msWait+1000});
 const quiet={name:'quiet',do:()=>{},until:c=>{
   const t=two(),n=t?(read(()=>t.discs())||[]).filter(d=>left(d)>0).length:0,cur=read(()=>ps.GetActiveRedeployActor());
   const m=throwMachine(ctrl());
   const sm=swapMachine(ctrl());return n===0&&!cur&&!(m&&read(()=>m.IsActive())===true)&&!handPuck()&&!(sm&&read(()=>sm.IsActive())===true);},cap:12000,arrange:true};
 const far={name:'far',do:c=>{
   const pw=pawns(),me=ctrl(),mine=placeOf(me);
   const others=[0,1,2].filter(i=>pw[i]!==me);
   const dist=i=>{const w=placeOf(pw[i]);return w&&mine?Math.hypot(w[0]-mine[0],w[1]-mine[1]):-1;};
   c.x=others.slice().sort((a,b)=>dist(b)-dist(a))[0];c.y=others.find(i=>i!==c.x);
   F(c,'x',c.x);F(c,'y',c.y);F(c,'ctrl',ctrlIdx());F(c,'places',pw.map(placeOf));},until:()=>true,cap:100};
 const out={name:'out',do:c=>{if(!handPuck())tap(c,PUCK,60,'puck-out');},until:()=>inHandAiming(),cap:2500,fatal:true};
 const switchx={name:'switch',do:c=>{if(nextIdx()!==c.x)tap(c,PUCK,60,'puck-switch');},until:c=>nextIdx()===c.x&&inHandAiming(),cap:3000,fatal:true};
 // X's heading: the sweep (test aid), then the choice.
 const sweepx=need=>({name:'sweep-x',do:c=>{c.sw={i:0,next:Date.now(),samples:[],feet:feetOf(pawns()[c.x]),R:G.throwR||R_DEFAULT};},until:c=>{
   const W=c.sw;
   if(Date.now()<W.next)return false;
   if(W.i>0){const y=YAWS[W.i-1],p=pointAt(y,W.R);const w=where(p),aw=pawns().map(b=>flat(placeOf(b),w)).filter(num);W.samples.push([y,r2(predicted()),r2(p?durationTo(pawns()[c.x],p):null),aw.length?Math.min(...aw):null]);}
   if(W.i<YAWS.length){aimTo(c,YAWS[W.i],'sweep');W.i++;W.next=Date.now()+SWEEP_MS;return false;}
   const good=k=>W.samples.filter(s=>num(s[k])&&s[k]>=need&&s[k]<=7.8&&!(num(W.feet)&&Math.abs(s[k]-W.feet)<FEET_S)&&!(num(s[3])&&s[3]<AWAY_CM));
   let pick=good(1),by='prediction';
   if(!pick.length){pick=good(2);by='routine';}
   let ok=pick.length>0;
   if(!ok){pick=W.samples.filter(s=>num(s[1])||num(s[2]));by='longest (not enough)';pick.sort((a,b)=>(b[1]||b[2]||0)-(a[1]||a[2]||0));pick=pick.slice(0,1);}
   else{const k=by==='prediction'?1:2;pick.sort((a,b)=>Math.abs(a[k]-need-1)-Math.abs(b[k]-need-1));}
   c.xyaw=pick.length?pick[0][0]:YAWS[0];
   F(c,'x-sweep',{need:need,feet:r2(W.feet),R:Math.round(W.R),by:by,ok:ok,chosen:c.xyaw,samples:W.samples});
   aimTo(c,c.xyaw,'x');return true;},cap:YAWS.length*SWEEP_MS+2500});
 const fire={name:'fire',do:c=>{c.fireFrom=placeOf(ctrl());c.fireAt=Date.now();tap(c,FIRE,70,'fire');F(c,'fired-ms',ms(c));},until:c=>{const t=throwState(ctrl());return (t!==null&&t!==AIM&&t!=='Equipping')||flying()||travelling(c,c.x);},cap:2500,fatal:true};
 const flight={name:'flight',do:()=>{},until:c=>{if(flying()){F(c,'flight-ms',ms(c));return true;}return travelling(c,c.x);},cap:2500};
 function landed(c,who,d){
  const land=where(read(()=>d.PawnDeployLocation.Location));
  c[who+'disc']=d;c[who+'rec']=recordOf(d);
  F(c,who+'-disc-ms',ms(c));F(c,who+'-left-at-start',r2(left(d)));F(c,who+'-landing',land);F(c,who+'-record-found',!!c[who+'rec']);
  const from=who==='x'?c.fireFrom:c.yFireFrom;
  const R=flat(from,land);F(c,who+'-throw-cm',R);
  if(num(R)&&R>100)G.throwR=R;
  const pw=pawns();F(c,who+'-landing-bodies-cm',pw.map((p,i)=>i===c[who]?null:flat(placeOf(p),land)));
 }
 const disc={name:'disc',do:()=>{},until:c=>{const d=discOf(c,c.x);if(d){landed(c,'x',d);return true;}return false;},cap:4000,fatal:true};
 // A press that waits on its state; the state read at the press is kept. Not arranged within the bound: no press.
 const pressWhen=(name,key,cond,cap,meant)=>({name,do:()=>{},until:c=>{
   if(!cond(c))return false;
   c.pressAt=ms(c);F(c,name+'-ms',c.pressAt);F(c,name+'-state',stateAt(c));F(c,name+'-meant',meant);F(c,name+'-next-before',nextIdx());
   if(!tap(c,key,60,name))F(c,name+'-refused',true);
   return true;},cap:cap,arrange:true});
 const pressAt=(name,key,after,cond,meant)=>({name,do:()=>{},until:c=>{
   if(Date.now()-c.fireAt<after)return false;
   if(!cond(c))return false;
   c.pressAt=ms(c);F(c,name+'-ms',c.pressAt);F(c,name+'-after-fire-ms',Date.now()-c.fireAt);F(c,name+'-state',stateAt(c));F(c,name+'-meant',meant);
   tap(c,key,60,name);return true;},cap:after+300,arrange:true});
 const look=(name,msWait)=>({name,do:c=>{c.until=Date.now()+msWait;},until:c=>{
   if(Date.now()<c.until)return false;
   F(c,name+'-hand',handPuck()?32:label(hand(ctrl())));F(c,name+'-next',nextIdx());F(c,name+'-ctrl',ctrlIdx());
   F(c,name+'-x-travelling-end',travelling(c,c.x));F(c,name+'-y-travelling-end',travelling(c,c.y));F(c,name+'-state-end',stateAt(c));
   return true;},cap:msWait+1000});
 const yout={name:'y-out',do:()=>{},until:c=>{if(inHandAiming()&&nextIdx()===c.y){F(c,'y-out-ms',ms(c));F(c,'y-out-x-travelling',travelling(c,c.x));F(c,'y-out-x-left',r2(leftOf(c,c.x)));return true;}return false;},cap:3000};
 // Y's heading: turned from X's, its point far from X's real landing, its prediction not Y's time to the owner's feet.
 const yaim={name:'y-aim',do:c=>{c.ya={i:0,next:0,tries:[],feet:feetOf(pawns()[c.y]),R:c.findings['x-throw-cm']||G.throwR||R_DEFAULT};},until:c=>{
   const A=c.ya;
   if(Date.now()<A.next)return false;
   if(A.pending!==undefined){
    const t=A.tries[A.tries.length-1];t.push(r2(predicted()));
    if(!(num(t[3])&&num(A.feet)&&Math.abs(t[3]-A.feet)<FEET_S)&&num(t[3])&&t[3]>=Y_MIN_S){c.yyaw=t[0];F(c,'y-aim',{feet:r2(A.feet),R:A.R,tries:A.tries,chosen:c.yyaw,ok:true});return true;}
    delete A.pending;
   }
   while(A.i<Y_TURNS.length){
    const yaw=((c.xyaw+Y_TURNS[A.i++])%360+360)%360,p=pointAt(yaw,A.R);
    const apart=flat(where(p),c.findings['x-landing']);
    if(num(apart)&&apart<APART_CM){A.tries.push([yaw,apart,'near']);continue;}
    A.tries.push([yaw,apart,r2(p?durationTo(pawns()[c.y],p):null)]);
    aimTo(c,yaw,'y');A.pending=yaw;A.next=Date.now()+SWEEP_MS;return false;
   }
   const kept=A.tries.filter(t=>t.length>3&&num(t[3])&&!(num(A.feet)&&Math.abs(t[3]-A.feet)<FEET_S)).sort((a,b)=>b[3]-a[3]);
   c.yyaw=kept.length?kept[0][0]:(A.tries.length?A.tries[A.tries.length-1][0]:c.xyaw);aimTo(c,c.yyaw,'y');F(c,'y-aim',{feet:r2(A.feet),R:A.R,tries:A.tries,chosen:c.yyaw,ok:false});return true;},cap:Y_TURNS.length*SWEEP_MS+1500};
 const ydisc={name:'y-disc',do:()=>{},until:c=>{
   if(c.findings['x-end-ms']!==undefined&&c.findings['x-ended-with-y-in-air']===undefined&&c.findings['y-fire-ms']!==undefined)F(c,'x-ended-with-y-in-air',c.findings['y-disc-ms']===undefined);
   const d=discOf(c,c.y);
   if(d){landed(c,'y',d);F(c,'two-alive',travelling(c,c.x));F(c,'landings-apart-cm',flat(c.findings['x-landing'],c.findings['y-landing']));return true;}return false;},cap:3500};
 const arrive=who=>({name:'arrive-'+who,do:()=>{},until:c=>!!c.readDone[who],cap:12000});
 const cancel={name:'cancel',do:c=>{if(handPuck())tap(c,CANCEL,60,'cancel');},until:()=>!handPuck(),cap:1500};
 const tidy={name:'tidy',do:c=>{if(handPuck())tap(c,CANCEL,60,'tidy-cancel');},until:()=>!handPuck(),cap:1500,tidy:true};
 const inx={name:'in-x',do:()=>{},until:c=>{if(ctrlIdx()===c.x){F(c,'in-x-ms',ms(c));return true;}return false;},cap:12000};
 const swapState={name:'swap-state',do:()=>{},until:c=>{const sm=swapMachine(ctrl());F(c,'swap-state',sm&&read(()=>sm.IsActive())===true?String(read(()=>sm.GetCurrentStateName())):'-');return true;},cap:100};
 // ---- pictures (as version 1): the view aid toward the subjects, written back after
 const PIC_SETTLE=120,PIC_AFTER=150,FACING_DEG=25;
 const posOf=a=>{const v=read(()=>a.K2_GetActorLocation());return v&&num(v.X)?{X:v.X,Y:v.Y,Z:v.Z}:null;};
 const viewOf=p=>{const r=read(()=>p.GetControlRotation());return r&&num(r.Yaw)&&num(r.Pitch)?{Pitch:r.Pitch,Yaw:r.Yaw}:null;};
 function subjects(c){
  const pts=[];
  for(const b of [c.x,c.y]){if(typeof b!=='number')continue;const d=discOf(c,b);const p=d?posOf(d):(c.arrived[b]?posOf(pawns()[b]):null);if(p)pts.push(p);}
  return pts;
 }
 const picture=lab=>[
  {name:'pic-aim-'+lab,do:c=>{
    const body=ctrl(),rec={label:lab,ms:ms(c),aid:null,taken:null,back:null};
    c.pictures.push(rec);c.pic=rec;
    const pts=subjects(c),eye=body?posOf(body):null,v=body?viewOf(body):null;
    rec.view=v?[Math.round(v.Pitch),Math.round(v.Yaw)]:'not readable';rec.subjects=pts.length;
    if(!pts.length||!eye){rec.aid='none: no subject or no place to look from';return;}
    const m={X:pts.reduce((a,p)=>a+p.X,0)/pts.length,Y:pts.reduce((a,p)=>a+p.Y,0)/pts.length,Z:pts.reduce((a,p)=>a+p.Z,0)/pts.length};
    const yaw=Math.atan2(m.Y-eye.Y,m.X-eye.X)*180/Math.PI;
    const pitch=Math.max(-45,Math.min(10,Math.atan2(m.Z-(eye.Z+60),Math.hypot(m.X-eye.X,m.Y-eye.Y))*180/Math.PI));
    const off=v?Math.abs(((yaw-v.Yaw)%360+540)%360-180):null;
    if(off!==null&&off<=FACING_DEG){rec.aid='none: the view faces the subjects ('+Math.round(off)+' deg)';return;}
    rec.prior=v?{Pitch:v.Pitch,Yaw:v.Yaw,from:'read'}:(c.view&&c.view.body===body?{Pitch:c.view.Pitch,Yaw:c.view.Yaw,from:'driver-last'}:null);
    rec.body=body;writeView(body,pitch,yaw);
    rec.aid='test-aid: the view written toward the midpoint of '+pts.length+' subject(s) ('+Math.round(pitch)+', '+Math.round(yaw)+')';
    c.events.push([ms(c),'test-aid-view',lab,Math.round(yaw)]);
   },until:()=>true,cap:100},
  wait('pic-settle-'+lab,PIC_SETTLE),
  {name:'pic-'+lab,do:c=>{
    const rec=c.pic;let ok=false;
    try{const s=global.screenShots;ok=!!(s&&typeof s.take==='function'&&s.take('twopucks2 '+c.name+' '+lab)===true);}catch(e){rec.error=bad(e);}
    rec.taken=ok;c.events.push([ms(c),'picture',lab,ok]);
   },until:()=>true,cap:100},
  wait('pic-hold-'+lab,PIC_AFTER),
  {name:'pic-back-'+lab,do:c=>{
    const rec=c.pic;c.pic=null;
    if(!rec||!rec.body)return;
    if(ctrl()!==rec.body)rec.back='not written back: the body in control changed';
    else if(!rec.prior)rec.back='not written back: no view known from before';
    else{writeView(rec.body,rec.prior.Pitch,rec.prior.Yaw);rec.back='test-aid: written back ('+rec.prior.from+')';c.events.push([ms(c),'test-aid-view-back',lab,Math.round(rec.prior.Yaw)]);}
    delete rec.body;delete rec.prior;
   },until:()=>true,cap:100}];
 // ---- the trials
 const head=need=>[quiet,far,out,switchx,sweepx(need),wait('settle',250),fire];
 const early=(c)=>handPuck()&&EARLY.includes(throwState(ctrl()))&&!travelling(c,c.x);
 const PROGRAMS={
  g1:[...head(2.5),flight,disc,arrive('x'),wait('end',500),tidy],
  c2:[...head(2.5),disc,pressWhen('swap',SWAP,c=>machine()==='Traveling'&&leftOf(c,c.x)>=1.0,1500,'the machine Traveling, X with at least 1 s left'),
   ...picture('x-travels'),inx,arrive('x'),wait('end',500),tidy],
  e1:[...head(2.5),pressAt('early',PUCK,150,early,'150 ms after Fire: the thrown puck in hand, the throw machine in Release, ThrowProjectile or ProjectileThrownButNotActive, no disc'),
   flight,disc,yout,pressWhen('t4',PUCK,c=>inHandAiming()&&nextIdx()===c.y&&leftOf(c,c.x)>=0.6,1500,'Y aiming, X with at least 0.6 s left'),look('t4',300),cancel,arrive('x'),wait('end',400),tidy],
  e2:[...head(2.5),pressWhen('late',PUCK,c=>!handPuck()&&(flying()||THROWN.includes(throwState(ctrl())))&&!travelling(c,c.x),2000,'the puck out of the hand and in the air, no disc yet'),
   flight,disc,yout,cancel,arrive('x'),wait('end',400),tidy],
  e3:[...head(2.5),pressAt('early',PUCK,150,early,'as e1, with the hold off'),flight,disc,look('after',1200),arrive('x'),wait('end',400),tidy],
  t2:[...head(3.5),disc,...picture('x-landed'),pressWhen('press',PUCK,c=>leftOf(c,c.x)>=2.0&&!handPuck(),1000,'X with at least 2 s left, no puck in hand'),yout,yaim,wait('y-settle',150),
   {name:'y-from',do:c=>{c.yFireFrom=placeOf(ctrl());},until:()=>true,cap:100},
   pressWhen('y-fire',FIRE,c=>inHandAiming()&&nextIdx()===c.y&&leftOf(c,c.x)>=1.0&&num(predicted())&&predicted()>leftOf(c,c.x)+Y_AFTER_S,2500,
    'Y aiming, X with at least 1 s left, Y\'s predicted travel at least 0.3 s longer than X\'s time left (X arrives first)'),ydisc,...picture('y-landed'),
   pressWhen('t3',PUCK,c=>leftOf(c,c.x)>=0.5&&leftOf(c,c.y)>=0.5&&!handPuck(),1500,'X and Y travelling, each with at least 0.5 s left'),look('t3',300),
   {name:'select-x',do:c=>{if(nextIdx()!==c.x&&!handPuck())tap(c,PUCK,60,'select-x');},until:c=>nextIdx()===c.x,cap:700},
   pressWhen('swap',SWAP,c=>nextIdx()===c.x&&leftOf(c,c.x)>=0.4,1500,'X selected and travelling with at least 0.4 s left'),swapState,
   arrive('x'),...picture('x-arrived'),inx,arrive('y'),...picture('y-arrived'),wait('end',400),tidy],
  t6:[...head(2.5),disc,pressWhen('press',PUCK,c=>leftOf(c,c.x)>=1.6&&!handPuck(),1000,'X with at least 1.6 s left, no puck in hand'),yout,
   pressWhen('t4',PUCK,c=>inHandAiming()&&nextIdx()===c.y&&leftOf(c,c.x)>=0.8,1000,'Y aiming, X with at least 0.8 s left'),look('t4',300),yaim,
   {name:'y-from',do:c=>{c.yFireFrom=placeOf(ctrl());},until:()=>true,cap:100},
   pressWhen('y-fire',FIRE,c=>inHandAiming()&&nextIdx()===c.y&&leftOf(c,c.x)>0.05&&leftOf(c,c.x)<=0.6,9000,'Y aiming, X with 0.05 to 0.6 s left'),
   ydisc,arrive('x'),arrive('y'),wait('end',400),tidy],
  z1:[...head(2.5),disc,pressWhen('press',PUCK,c=>leftOf(c,c.x)>=1.0&&!handPuck(),1000,'X with at least 1 s left, no puck in hand'),look('after',800),arrive('x'),wait('end',400),tidy],
  o1:[...head(2.5),disc,arrive('x'),wait('end',600),tidy]
 };
 // ---- the runner of a trial: one look per engine frame
 function snapshot(){
  const t=two(),k=global.threeBodyPuckKey,o=global.localPuckOrder;
  const tr=t?read(()=>t.report()):null,kr=k?read(()=>k.report()):null,orr=o?read(()=>o.report()):null;
  return {'two-pucks':tr?{history:(tr.history||[]).slice(-4),arrivals:tr.arrivals,records:tr.records,writes:{count:(tr.writes||{}).count,last:((tr.writes||{}).last||[]).slice(-4)},
    foreign:tr.foreign,errors:tr.errors,refusals:(tr.refusals||{}).counts,'order-changes':tr['order-changes'],held:tr.held,hold:tr.hold}:null,
   key:kr?{travel:Object.assign({},kr.travel,{last:((kr.travel||{}).last||[]).slice(-3)}),ignored:kr.ignored,choices:kr.choices,'to-travel':kr['to-travel'],version:kr.version,'last-refusal':String(kr['last-refusal']||'').slice(0,80)}:null,
   order:orr?{active:orr.active,discs:orr.discs,'registered-again':orr['registered-again'],'already-set':orr['already-set'],'not-taken':orr['not-taken'],
    'with-swap-queued':orr['with-swap-queued'],last:(orr.last||[]).slice(-2),errors:orr.errors}:null};
 }
 function stop(c,why){
  releaseDue(true);
  if(G.timer!==null){try{clearInterval(G.timer);}catch(e){}G.timer=null;}
  if(c.pic&&c.pic.body){const rec=c.pic;try{if(rec.prior&&ctrl()===rec.body){writeView(rec.body,rec.prior.Pitch,rec.prior.Yaw);rec.back='test-aid: written back at the stop ('+rec.prior.from+')';}else rec.back='not written back: the trial stopped';}catch(e){rec.back=bad(e);}delete rec.body;delete rec.prior;c.pic=null;}
  c.ended=why;c['ended-ms']=ms(c);
  try{keepRow(c,true);}catch(e){}
  try{c.end=snapshot();}catch(e){c.end={error:bad(e)};}
  const t=two();c['two-writes-at-end']=t?read(()=>t.report().writes.count):null;
  G.current=null;
 }
 function step(c){
  const f=frameNow();
  if(f!==null){if(f===c.frame)return;c.frame=f;}
  releaseDue(false);
  if(read(()=>LibGameplay.GetPlayerController(GWorld,0))!==pc)return stop(c,'controller-changed');
  if(ms(c)>HARD_END)return stop(c,'hard-end');
  keepRow(c,false);
  try{watch(c);}catch(e){c.errors.push('watch: '+bad(e));}
  const prog=PROGRAMS[c.name];
  while(c.at<prog.length){
   const s=prog[c.at];
   if(!c.started){c.started=true;c.stepAt=Date.now();try{s.do(c);}catch(e){c.errors.push(s.name+': '+bad(e));return stop(c,'threw-'+s.name);}keepRow(c,true);}
   let ok=false;try{ok=s.until(c);}catch(e){c.errors.push(s.name+' until: '+bad(e));return stop(c,'threw-'+s.name);}
   if(ok){c.done.push([s.name,ms(c)]);c.at++;c.started=false;continue;}
   if(Date.now()-c.stepAt>s.cap){
    c.timeouts.push([s.name,ms(c)]);
    // Not arranged, or a fatal step out of time: the puck put away (the last step), then the end.
    if((s.arrange||s.fatal)&&!s.tidy&&!c.cut){c.cut=(s.arrange?'not-arranged-':'timeout-')+s.name;if(s.arrange)F(c,s.name+'-arranged',false);c.at=prog.length-1;c.started=false;continue;}
    c.at++;c.started=false;continue;
   }
   return;
  }
  stop(c,c.cut||'done');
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
  const t=two();
  const c={name:name,began:Date.now(),frame:null,at:0,started:false,stepAt:0,rows:[],'rows-dropped':0,lastKey:null,lastRowAt:0,
   events:[],findings:{},done:[],timeouts:[],errors:[],seen:[],x:null,y:null,ended:null,end:{},'two-pucks-at-start':!!t,
   pictures:[],arrived:{},view:null,pic:null,endAt:{},readDone:{},cut:null,
   'hold-at-start':t?read(()=>t.hold()):null,'two-writes-at-start':t?read(()=>t.report().writes.count):null,'order-at-start':!!global.localPuckOrder&&read(()=>global.localPuckOrder.isActive())===true};
  G.trials[name]=c;G.order.push(name);G.current=c;
  keepRow(c,true);
  G.timer=setInterval(()=>{try{step(c);}catch(e){c.errors.push('look: '+bad(e));stop(c,'threw-look');}},LOOK_MS);
  return {started:true,trial:name,steps:PROGRAMS[name].map(s=>s.name),'two-pucks':c['two-pucks-at-start'],hold:c['hold-at-start'],order:c['order-at-start']};
 }
 function summary(c){
  return {trial:c.name,ended:c.ended,'ended-ms':c['ended-ms'],running:G.current===c,rows:c.rows.length,'rows-dropped':c['rows-dropped'],x:c.x,y:c.y,
   pictures:c.pictures.map(p=>({label:p.label,ms:p.ms,taken:p.taken,aid:p.aid,back:p.back,view:p.view,subjects:p.subjects,error:p.error||null})),roster:rosterOf(),
   'two-pucks-at-start':c['two-pucks-at-start'],'hold-at-start':c['hold-at-start'],'order-at-start':c['order-at-start'],
   'two-writes':[c['two-writes-at-start'],c['two-writes-at-end']],done:c.done.map(d=>d[0]),timeouts:c.timeouts,errors:c.errors.slice(0,6),
   events:c.events.filter(e=>!/^aimed-sweep/.test(e[1])).slice(0,24),findings:c.findings};
 }
 function fields(){
  const out={};
  const one=(k,f)=>{try{const v=f();out[k]=v===undefined?'none':v;}catch(e){out[k]=bad(e);}};
  const me=ctrl(),at=me?read(()=>me.K2_GetActorLocation()):null;
  one('redeploy-machine-state',()=>String(ps.RedeploySM.GetCurrentStateName()));
  one('redeploy-duration',()=>r3(ps.RedeploySM.RedeployDuration));
  one('redeploy-finish-time',()=>r3(ps.RedeploySM.RedeployFinishTime));
  one('predicted-duration-field',()=>r3(ps.RedeploySM.PredictedRedeployDuration));
  one('machine-time-left',()=>r3(ps.RedeploySM.GetRedeployTimeRemaining()));
  one('fixed-tick-time',()=>r3(LibFixedTick.GetCurrentTime(GWorld)));
  one('script-time',()=>r3(LibScript.GetCurrentTime()));
  one('store-row',()=>{const r=storeRow();return r?[r.redeployState,r3(r.redeployDuration),r3(r.redeployFinishTime),r.isRedeployInProgress]:'no row';});
  one('vector-make',()=>where(FVector.makeVector(at.X+100,at.Y,at.Z)));
  one('nearest-valid-spawn',()=>where(LibDuality.GetNearestValidSpawnLocation(at,FVector.upVector).Location));
  one('factory-records',()=>{const l=global.localPuckFactory.attempts;const r=l[l.length-1];return [l.length,r?Object.keys(r).sort().join(' '):null];});
  one('paint-disc-slots',()=>colourCol());
  one('two-pucks-step',()=>{const t=two();return t?[t.version,read(()=>t.hold())]:false;});
  one('key-step',()=>{const k=global.threeBodyPuckKey;return k?[k.version,k.mode]:false;});
  one('order-step',()=>{const o=global.localPuckOrder;return o?o.isActive():'absent';});
  one('throw-distance-known',()=>G.throwR);
  const bodies=[];
  for(const p of pawns()){
   const b={};
   const o=(k,f)=>{try{const v=f();b[k]=v===undefined?'none':v;}catch(e){b[k]=bad(e);}};
   o('duration-to-owner',()=>r3(LibDuality.GetRedeployDurationForPawnWithScale(p,at,1.0)));
   o('position',()=>placeOf(p));
   o('view',()=>{const r=p.GetControlRotation();return [Math.round(r.Pitch),Math.round(r.Yaw)];});
   o('ethereal',()=>p.hasTag(tagOf(TAGS.E)));
   bodies.push(b);
  }
  out.bodies=bodies;
  out['in-control']=ctrlIdx();out.next=nextIdx();out.roster=rosterOf();
  return out;
 }
 try{
  let m;
  if(word==='fields')return finish({probe:PROBE,version:VERSION,word:word,fields:fields()});
  if((m=/^start-([a-z0-9]+)$/.exec(word))){
   if(!TRIALS.includes(m[1]))return finish({probe:PROBE,version:VERSION,word:word,started:false,error:'ERROR: unknown trial ('+TRIALS.join(', ')+')'});
   return finish(Object.assign({probe:PROBE,version:VERSION,word:word},begin(m[1])));
  }
  if((m=/^rows-([a-z0-9]+)-(\d+)$/.exec(word))){
   const c=G.trials[m[1]],page=Number(m[2]);
   if(!c)return finish({probe:PROBE,version:VERSION,word:word,error:'ERROR: no such trial'});
   const pages=[];let cur=[],size=0;
   for(const r of c.rows){const s=JSON.stringify(r).length+1;if(size+s>PAGE_BYTES&&cur.length){pages.push(cur);cur=[];size=0;}cur.push(r);size+=s;}
   if(cur.length)pages.push(cur);
   return finish({probe:PROBE,version:VERSION,word:word,trial:c.name,page:page,pages:pages.length,running:G.current===c,ended:c.ended,
    columns:['ms','frame','slot','machine','in-progress','in-control','next','hand','throw','swap','discs','tags','clock:duration,finish,now,hud','colours'],rows:pages[page-1]||[]});
  }
  if((m=/^(trial|end)-([a-z0-9]+)$/.exec(word))){
   const c=G.trials[m[2]];
   if(!c)return finish({probe:PROBE,version:VERSION,word:word,error:'ERROR: no such trial'});
   if(m[1]==='trial')return finish(Object.assign({probe:PROBE,version:VERSION,word:word},summary(c)));
   return finish({probe:PROBE,version:VERSION,word:word,trial:c.name,ended:c.ended,end:c.end});
  }
  if(word==='halt'){const c=G.current;if(c)stop(c,'halted');return finish({probe:PROBE,version:VERSION,word:word,halted:!!c});}
  if(word!=='state')return finish({probe:PROBE,version:VERSION,word:word,error:'ERROR: unknown word'});
  return finish({probe:PROBE,version:VERSION,word:word,order:G.order.slice(),running:G.current?G.current.name:null,
   roster:rosterOf(),trials:G.order.map(n=>{const c=G.trials[n];return {trial:n,ended:c.ended,rows:c.rows.length,timeouts:c.timeouts.length,errors:c.errors.length};})});
 }catch(e){return finish({probe:PROBE,version:VERSION,word:word,error:bad(e)});}
})();
