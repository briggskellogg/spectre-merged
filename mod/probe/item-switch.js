// PROBE, for an unattended test session only. Not part of any build and not a
// step of the range setup. It changes no rule of the game and no key binding.
// Ran in the game in runs switch1 and switch2 (November 30); notes in
// tools/pending/allnight/switch/notes.md.
//
// What it is for. The owner, November 30, bridge v65, practice range, 240 frames
// a second: "if i switch between items fast enough they break". Not known: which
// items, how fast, what "break" looks like. This probe switches the held item
// through the engine's test input (the entry mod/probe/first-aim.js and
// mod/probe/kit-abilities.js press with: UMTInputBlueprintFunctionLibrary
// [...](controller, action, 0 press / 1 release)), in fixed patterns at falling
// intervals, and after each pattern, once the hand has settled, records what the
// game says is held, the equip state's fields, what is shown, and whether one
// shot fires. The slowest interval of the same run is the control: a faster
// case "breaks" where its settled record differs from the control's.
//
// The action sent for an item is the one the game itself names for that item:
// pawn.GetItemEquipInputName(item) (shipping-bundle.js 801, 1585, 24781, 32674),
// so no key and no binding is involved; if that returns nothing the default
// action name is sent (runtime/inspected-assets/Spectre/Config/DefaultInput.ini:
// PrimaryWeapon 1, SecondaryWeapon 2, MeleeWeapon 3, PrimaryEquipment Q,
// DualityEquipment V) and the reply says which ('input-from').
//
// Roles, found by 'setup' among the body in control's inventory
// (avatarState.GetAllInventoryItems().OutItems, as mod/local-combat.js 87):
//   P  the weapon whose equip action is PrimaryWeapon (the rifle the runner's
//      first-aim give-ar-heavy buys). The base: every case starts and ends on P.
//   S  the weapon of SecondaryWeapon (the pistol)
//   M  the melee item (ASpectreMeleeEquippable)
//   A  an ability item that the game takes in hand when its slot action is
//      pressed: the first of the three equipment items for which a slow press
//      puts it in hand ('run' tries them in order; MEASURED in run nbase1 for
//      the AreaControl kit's PrimaryEquipment: logs/feel-nbase1-kit-three-
//      Sponsor_AreaControl.json, "Equipped" with the item in hand at +950 ms)
//   D  the puck (BP_RedeployThrow_Equipment, action DualityEquipment; taken out
//      by the test input in mod/probe/through-gate.js)
// Patterns (each step sent one interval after the one before, from the base P):
//   ab      S                 aba   S P             abc   S M
//   ability A P               puck  D P
//   shot    S then Fire       aim   S then AltFire held 300 ms
//   mash    S P S P S         (each switch inside the equip of the one before)
// Intervals: 400 (the control), 200, 120, 80, 50, 30, 16 ms, slowest first.
// A switch press is held min(40, max(8, interval/2)) ms; Fire 60 ms.
//
// One row per script timer tick (1 ms timer; at 240 frames a second about one
// row per frame, INFERRED as in first-aim.js) while a case runs, kept when a
// value other than time changes. Columns: see 'columns' in the replies.
//   hand            index into 'items' of pawn.GetPrimaryEquippedItem() (-1 none,
//                   100+n unknown kinds in 'other-kinds')
//   hand-slot       item.GetSlot() (8258-8288: 1, 2, 16; 19276: 32 the puck)
//   wstate          weapon.GetCurrentState() (3 equipping, 4/5 equipped, 6
//                   reloading: 45862, 20650-20700)
//   equip-left, equip-prog, been-equipped   GetEquipTimeRemaining (20710),
//                   GetItemEquipProgress (15243), HasItemBeenEquipped (20661)
//   pending, last   pawn.GetItemPendingEquip() (19276), pawn.LastItemEquipped (457)
//   arms-visible, arms-montage   pawn.Mesh1P (first-aim.js)
//   hand-meshes     the held item's visible mesh components (IsVisible)
//   visible-items   bit n: item n has a visible mesh and is not hidden
//   blocked         bit n: controller.IsItemEquippingAllowed(REASONS[n]) is false
//                   (73268-73310; the reasons the script sets, list below)
//   ability-active  bit n: item n's GetPrimaryAbilityInstance().bIsActive
//   ads, clip       pawn.GetADSFrac(), held weapon's GetCurrentAmmoInClip()
// Settled: 150 ms after the last input, when no item is pending, the held
// item's equip time is out and the row has not changed for 300 ms; at most
// 3500 ms after the last input ('settle-why' timeout otherwise).
// Then the shot: with a weapon in hand that is not melee, a reload first when
// the clip is empty, then Fire 60 ms; rounds = clip before minus clip 500 ms
// later. Then the base is restored: AltFire toggled back if the sight is up
// 450 ms after the last aim input, P pressed and settled, twice at most; a
// failed restore stops the run ('could-not-restore'), since every later case
// would start from an unknown state. P is reloaded when its clip is below 5.
//
// Guards: nothing is sent while a movement key is held; the run stops, releasing
// what it pressed, the moment the view turns by hand (outside the 1.2 s after a
// shot, whose recoil turns it) or a movement key is held. 600 s cap. dispose and
// a second 'run' release everything held. While the probe's own MoveForward axis
// is pushed, the key guard is off (the engine's test axis call presses the bound
// key itself: run switch2 stopped at its first moving case on its own key); it
// returns once no movement key is down after the axis is back at 0, and a key
// still down AXIS_GRACE ms after that counts as a player's.
//
// Words (global.scriptStageWord, from the runner's 'script:' stage):
//   kit-<letters>   ask for the first sponsor whose asset name contains the
//                   letters (lower case), with the call the sponsor screen makes
//                   (pc.ServerSetPlayerManufacture, 178170, as kit-select.js);
//                   nothing when it already is the sponsor
//   setup           the roles found now, each item's equip action and slot
//   run3            run switch3: the conditions (moving, Fire held, reloading),
//                   kit-alt at the six run2 intervals, wheel-2-m and wheel-5-m
//   run, run-<ms>   warm-up (each role taken once, slowly, which also proves the
//                   test input reaches it), then every pattern at every interval
//                   (run-<ms>: that interval only); returns at once
//   state           progress
//   collect         setup, warm-up, one short line per case with its 'breaks'
//                   and 'differs' (the comparison with the control), the
//                   slowest interval at which each pattern differs, the events
//   cases-<n>       page n of the full case records (sent inputs with times,
//                   settled facts, shot, restore), about 40,000 characters a page
//   rows-<n>        page n of the rows (a reply is cut near 49,000 characters)
//   stop, dispose
// Labels are lower-case and hyphenated on purpose: the engine rewrites reflected
// names in script text, string literals included.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'state');
 global.scriptStageWord='';
 const out={word:word};
 try{
  const pc=LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged){
   out.refused='original standalone range required';return JSON.stringify(out);
  }
  const VERSION=1;
  let st=global.itemSwitch;
  if(st&&(st.controller!==pc||st.version!==VERSION||!st.active)){try{st.dispose('replaced');}catch(e){}st=null;}
  if(!st)st=global.itemSwitch=make(pc,VERSION);
  if(word.indexOf('kit-')===0)out.kit=st.kit(word.slice(4));
  else if(word==='setup')out.setup=st.setup();
  else if(word==='run'||/^run-\d+$/.test(word))out.run=st.run(word==='run'?null:Number(word.slice(4)));
  else if(word==='run2'||/^run2-(wheel|kit|cond)$/.test(word))out.run=st.run2(word==='run2'?null:word.slice(5));
  else if(word==='run3')out.run=st.run2('run3');
  else if(word==='state')out.state=st.report();
  else if(word==='collect')Object.assign(out,st.collect());
  else if(/^rows-\d+$/.test(word))Object.assign(out,st.rows(Number(word.slice(5))));
  else if(/^cases-\d+$/.test(word))Object.assign(out,st.casePages(Number(word.slice(6))));
  else if(word==='stop'){st.stop('word');out.state=st.report();}
  else if(word==='dispose'){st.dispose('word');out.disposed=true;}
  else out.error='unknown word';
 }catch(e){out.error=String(e).slice(0,200);}
 return JSON.stringify(out);

 function make(pc,VERSION){
  const self={version:VERSION,controller:pc,active:true,events:[],errors:[],cases:[],rowlog:[],warm:null,roles:null,items:[],
   otherKinds:[],running:false,why:'',phase:'idle',held:new Map(),started:0};
  const INTERVALS=[400,200,120,80,50,30,16];
  const PATTERNS=[['ab',['S']],['aba',['S','P']],['abc',['S','M']],['ability',['A','P']],['puck',['D','P']],
   ['shot',['S','fire']],['aim',['S','aim']],['mash',['S','P','S','P','S']]];
  const REASONS=['Equipping','Reflection_Reactivate','Reflection_Place','Ability_Reactivate','SpawnBot','WeaponRadialExiting',
   'WeaponRadial','SiphonFiring','Siphon','ProjectionAbility','Primal_Activate_Animation','PrepWall','PlacingObject',
   'IceBlock_Reactivate','IceBlockAnim','EquipmentRadialExiting','EquipmentRadial','Duality_Swap','Bomb_Plant','Bomb_Defuse'];
  // run2 (switch2): the wheel, the Soldier kit's equipment, and switching while moving, firing or reloading.
  // A notch is NextWeapon pressed and released in one tick; at most one notch is sent per tick, so an
  // interval of 1 means consecutive frames. Every family has its 400 ms cases as the control.
  const NOTCH='NextWeapon',MOVE='MoveForward';
  const IV2=[400,100,50,30,16,1],IV2_COND=[400,50,16];
  const plan2=family=>{
   const list=[];
   // run3 (switch3): what switch2 did not reach (the conditions), kit-alt again with one switch press per tick
   // (switch2's one-frame kit-alt sent its second E while the first was still held), and the knife's wheel cases
   // with rows (switch2's rows ran out at case 39, before them).
   if(family==='run3')return plan2('cond').concat(plan2('kit').filter(q=>q.pattern==='kit-alt'),
    plan2('wheel').filter(q=>q.pattern==='wheel-2-m'||q.pattern==='wheel-5-m'));
   if(!family||family==='wheel')for(const start of ['P','S','M'])for(const k of [2,3,5,8])for(const iv of IV2)
    list.push({pattern:'wheel-'+k+'-'+start.toLowerCase(),iv,start,steps:Array.from({length:k},()=>'notch')});
   if(!family||family==='kit')for(const [name,steps] of [['e-c',['E1','E3']],['e-1',['E1','P']],['e-n',['E1','notch']],['n-e',['notch','E1']],['alt',['E1','E2','E3','E1']]])
    for(const iv of IV2)list.push({pattern:'kit-'+name,iv,steps});
   if(!family||family==='cond')for(const cond of ['move','firehold','reload'])for(const [name,steps] of [['ab',['S']],['mash',['S','P','S','P','S']]])
    for(const iv of IV2_COND)list.push({pattern:cond+'-'+name,iv,cond,steps});
   return list;
  };
  const DEFAULT_INPUT={P:'PrimaryWeapon',S:'SecondaryWeapon',M:'MeleeWeapon',A:'PrimaryEquipment',D:'DualityEquipment',
   E1:'PrimaryEquipment',E2:'SecondaryEquipment',E3:'TertiaryEquipment'};
  const EQUIPMENT_INPUTS=['PrimaryEquipment','SecondaryEquipment','TertiaryEquipment'];
  const COLUMNS=['case','ms','frame','hand','hand-slot','wstate','equip-left','equip-prog','been-equipped','pending','last',
   'arms-visible','arms-montage','hand-meshes','visible-items','blocked','ability-active','ads','clip','first-person'];
  const AXIS_GRACE=250,SETTLE_AFTER=150,SETTLE_STILL=300,SETTLE_CAP=3500,SHOT_WAIT=500,FIRE_HOLD=60,AIM_HOLD=300,RUN_CAP=600000,ROWS_PER_CASE=300,ROWS_TOTAL=12000;
  self.columns=COLUMNS;
  const input=UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'];
  const fail=e=>{if(self.errors.length<30)self.errors.push(String(e).slice(0,160));};
  const note=t=>{self.events.push([self.started?Date.now()-self.started:0,String(t).slice(0,160)]);if(self.events.length>80)self.events.shift();};
  const r3=v=>Math.round(v*1000)/1000;
  const num=f=>{try{const v=f();return typeof v==='number'?r3(v):(typeof v==='boolean'?(v?1:0):null);}catch(e){return null;}};
  const read=f=>{try{const v=f();return v===undefined?null:v;}catch(e){return null;}};
  const label=o=>{try{return String(o).replace(/^\[/,'').split(' ')[0];}catch(e){return '?';}};
  const kindof=o=>o?label(o).replace(/_\d+$/,''):'none';
  const intern=(list,text)=>{let i=list.indexOf(text);if(i<0){if(list.length>=64)return -1;list.push(text);i=list.length-1;}return i;};
  const norm=a=>a>180?a-360:(a<-180?a+360:a);
  const makekey=n=>{const k=new FKey();k.KeyName=n;return k;};
  const movekeys=['W','A','S','D','SpaceBar','LeftControl','LeftShift'].map(makekey);
  const keyheld=()=>movekeys.some(k=>{try{return pc.IsInputKeyDown(k);}catch(e){return false;}});
  // Run switch2 (November 30) stopped at its first moving case, 'player-input-detected (movement key)': the
  // engine's test axis call presses the key bound to the axis, as mod/probe/feel-probe-start.js 52-54 measured.
  // So while the probe's own axis is pushed the key guard is off (the view guard stays); after the probe sets it
  // back to 0 the guard returns as soon as no movement key is down, and a key still down AXIS_GRACE ms later is a
  // player's.
  self.axisOff=null;
  const keyGuard=now=>{
   if(self.axes.size){self.axisOff=null;return false;}
   if(self.axisOff!==null){if(!keyheld()){self.axisOff=null;return false;}return now-self.axisOff>AXIS_GRACE;}
   return keyheld();
  };
  const ctrl=()=>{const r=pc.K2_GetPawn().GetControlRotation();return [norm(r.Pitch),norm(r.Yaw)];};
  const moved=(a,b,limit)=>Math.abs(a[0]-b[0])>limit||Math.abs(norm(a[1]-b[1]))>limit;
  const mark=t=>{if(global.soundCapture)try{global.soundCapture.mark(String(t).replace(/[^a-z0-9 ._-]/gi,'-'));}catch(e){}};
  const pawnNow=()=>read(()=>pc.K2_GetPawn());
  const where=pawn=>{const v=read(()=>pawn.K2_GetActorLocation());return v&&typeof v.X==='number'?{X:v.X,Y:v.Y}:null;};
  const inventory=pawn=>{try{return Array.from(pawn.AvatarState.GetAllInventoryItems().OutItems);}catch(e){return [];}};
  const isMelee=item=>{try{return typeof ASpectreMeleeEquippable!=='undefined'&&ObjectIsA(item,ASpectreMeleeEquippable);}catch(e){return false;}};
  const weaponOf=item=>read(()=>ASpectreWeapon.Cast(item));
  const inputName=(pawn,item)=>{const v=read(()=>pawn.GetItemEquipInputName(item));const s=v===null?'':String(v);return s&&s!=='None'?s:'';};

  // ---- inputs
  const send=(action,event,c)=>{
   if(typeof input!=='function')throw Error('engine test input unavailable');
   input(pc,action,event);
   if(event===0)self.held.set(action,Date.now());else self.held.delete(action);
   if(c&&c.sent.length<40)c.sent.push([Date.now()-c.begun,action===c.actionOf.fire?'fire':action===c.actionOf.aim?'aim':action===NOTCH?'notch':(c.roleOf[action]||action.toLowerCase().slice(0,12)),event]);
   mark('item-switch '+(event===0?'down ':'up ')+(c?c.n:'-'));
  };
  // Movement through the engine's test axis call (mod/probe/feel-probe-start.js 37, 128, 151).
  const axisCall=UMTInputBlueprintFunctionLibrary['^AAcN8ZpFIEUU5jP4ytMSocxbD'];
  self.axes=new Set();
  const sendAxis=(name,value,c)=>{
   if(typeof axisCall!=='function')throw Error('engine test axis unavailable');
   axisCall(pc,name,value);if(value)self.axes.add(name);else{self.axes.delete(name);if(!self.axes.size)self.axisOff=self.started?Date.now()-self.started:0;}
   if(c&&c.sent.length<40)c.sent.push([Date.now()-c.begun,'axis',value]);
  };
  const releaseAll=()=>{
   for(const a of Array.from(self.held.keys())){try{input(pc,a,1);}catch(e){fail(e);}self.held.delete(a);}
   for(const a of Array.from(self.axes)){try{axisCall(pc,a,0);}catch(e){fail(e);}self.axes.delete(a);}
  };

  // ---- reads
  const reasonsBlocked=()=>{if(typeof pc.IsItemEquippingAllowed!=='function')return null;let m=0;for(let i=0;i<REASONS.length;i++){try{if(pc.IsItemEquippingAllowed(REASONS[i])===false)m|=1<<i;}catch(e){}}return m;};
  const handIndex=item=>{if(!item)return -1;const i=self.items.findIndex(x=>x.ref===item);if(i>=0)return i;const k=intern(self.otherKinds,kindof(item));return k<0?-2:100+k;};
  const meshes=item=>{if(!item)return null;try{let v=0;for(const c of Array.from(item.K2_GetComponentsByClass(UMeshComponent))){try{if(c.IsVisible())v++;}catch(e){}}return v;}catch(e){return null;}};
  const shown=item=>{const m=meshes(item);if(m===null)return null;const hidden=read(()=>item.bHidden);return m>0&&hidden!==true?1:0;};
  const montage=anim=>{if(!anim)return -1;try{const m=anim.GetCurrentActiveMontage();return m?intern(self.montages,kindof(m)):-1;}catch(e){return null;}};
  self.montages=[];
  const row=(c,pawn,now)=>{
   const hand=read(()=>pawn.GetPrimaryEquippedItem()),w=weaponOf(hand),arms=read(()=>pawn.Mesh1P);
   let vis=0,act=0;
   self.items.forEach((x,i)=>{if(shown(x.ref)===1)vis|=1<<i;const a=read(()=>x.ref.GetPrimaryAbilityInstance());if(a&&read(()=>a.bIsActive)===true)act|=1<<i;});
   return [c?c.n:-1,now,num(()=>LibSystem.GetFrameCount()),handIndex(hand),hand?num(()=>hand.GetSlot()):null,w?num(()=>w.GetCurrentState()):null,
    w?num(()=>w.GetEquipTimeRemaining()):null,hand?num(()=>hand.GetItemEquipProgress()):null,hand?num(()=>hand.HasItemBeenEquipped()):null,
    handIndex(read(()=>pawn.GetItemPendingEquip())),handIndex(read(()=>pawn.LastItemEquipped)),
    arms?num(()=>arms.IsVisible()):null,montage(arms?read(()=>arms.GetAnimInstance()):null),meshes(hand),vis,reasonsBlocked(),act,
    num(()=>pawn.GetADSFrac()),w?num(()=>w.GetCurrentAmmoInClip()):null,num(()=>pawn.IsFirstPerson())];
  };
  const at=name=>COLUMNS.indexOf(name);
  // The part of a row that decides "settled": everything but time, frame, sight and clip.
  const settleKey=r=>[at('hand'),at('hand-slot'),at('wstate'),at('pending'),at('arms-visible'),at('arms-montage'),at('hand-meshes'),at('visible-items'),at('blocked'),at('ability-active')].map(i=>r[i]).join(',');
  const clipOf=role=>{const x=self.roles&&self.roles[role];const w=x?weaponOf(x.ref):null;return w?num(()=>w.GetCurrentAmmoInClip()):null;};

  // ---- setup
  self.kit=function(letters){
   const res={letters};
   if(!/^[a-z0-9]+$/.test(letters)){res.refused='bad letters';return res;}
   const gs=LibGameplay.GetGameState(GWorld),ps=pc.PlayerState;
   const list=read(()=>Array.from(gs.AbilitySponsors))||[];
   const s=list.find(x=>String(read(()=>LibJavascript.GetName(x))||'').toLowerCase().includes(letters));
   res.sponsors=list.length;
   if(!s){res.refused='no sponsor of that name';return res;}
   res.sponsor=String(read(()=>LibJavascript.GetName(s)));
   if(read(()=>ps.PlayerSponsor)===s){res.call='already the sponsor';return res;}
   pc.ServerSetPlayerManufacture(s);res.call='made';note('kit asked: '+res.sponsor);
   return res;
  };
  self.setup=function(){
   const pawn=pawnNow();if(!pawn)return {refused:'no body in control'};
   const items=inventory(pawn);
   self.items=items.slice(0,24).map(ref=>({ref,kind:kindof(ref),slot:num(()=>ref.GetSlot()),input:inputName(pawn,ref),weapon:weaponOf(ref)?1:0,melee:isMelee(ref)?1:0}));
   const find=f=>{const i=self.items.findIndex(f);return i<0?null:i;};
   const byInput=(name,extra)=>find(x=>x.input===name&&(!extra||extra(x)));
   const roles={};
   const pick=(role,i,from)=>{if(i===null||i===undefined)return;roles[role]={index:i,ref:self.items[i].ref,input:self.items[i].input||DEFAULT_INPUT[role],'input-from':self.items[i].input?'game':'default',candidates:null};self.items[i].from=from;};
   pick('P',byInput(DEFAULT_INPUT.P,x=>x.weapon&&!x.melee),'input');
   pick('S',byInput(DEFAULT_INPUT.S,x=>x.weapon&&!x.melee),'input');
   pick('M',(()=>{const i=byInput(DEFAULT_INPUT.M);return i!==null?i:find(x=>x.melee);})(),'input');
   pick('D',(()=>{const i=byInput(DEFAULT_INPUT.D);return i!==null?i:find(x=>/RedeployThrow_Equipment/.test(x.kind));})(),'input');
   // A: the equipment items, in the order of their actions; 'run' keeps the first that a press takes in hand.
   const equipment=[];
   for(const name of EQUIPMENT_INPUTS){const i=byInput(name);if(i!==null)equipment.push(i);}
   // Without the game's names: the equipment slot (16, 8280-8288), in inventory order.
   if(!equipment.length)self.items.forEach((x,i)=>{if(x.slot===16&&equipment.length<3)equipment.push(i);});
   if(equipment.length){pick('A',equipment[0],'input');roles.A.candidates=equipment;}
   // E1, E2, E3: the three equipment items by their own action (run2's kit family).
   EQUIPMENT_INPUTS.forEach((name,k)=>pick('E'+(k+1),byInput(name),'input'));
   // Without the game's names (an empty GetItemEquipInputName) fall back to the item kinds.
   if(!roles.P){const ws=self.items.map((x,i)=>i).filter(i=>self.items[i].weapon&&!self.items[i].melee);
    const hand=read(()=>pawn.GetPrimaryEquippedItem());const h=ws.find(i=>self.items[i].ref===hand);
    if(ws.length>=2&&h!==undefined){pick('P',h,'held');const o=ws.find(i=>i!==h);if(!roles.S)pick('S',o,'other weapon');}}
   self.roles=roles;self.pawn=pawn;
   const res={body:kindof(pawn)+' '+label(pawn).slice(-10),items:self.items.map(x=>({kind:x.kind,slot:x.slot,input:x.input,weapon:x.weapon,melee:x.melee})),
    roles:Object.keys(roles).reduce((o,k)=>{o[k]={index:roles[k].index,input:roles[k].input,'input-from':roles[k]['input-from'],candidates:roles[k].candidates};return o;},{}),
    'in-hand':kindof(read(()=>pawn.GetPrimaryEquippedItem())),sponsor:String(read(()=>LibJavascript.GetName(pc.PlayerState.PlayerSponsor))),
    missing:['P','S','M','A','D'].filter(k=>!roles[k]),'input-entry':typeof input==='function'?1:0};
   if(!roles.P)res.refusal='no primary weapon: the runner gives one with mod/probe/first-aim.js give-ar-heavy before this word';
   return res;
  };

  // ---- the run
  let timer=null;
  const plan=only=>{
   const list=[];
   for(const iv of INTERVALS){if(only&&iv!==only)continue;for(const [name,steps] of PATTERNS)list.push({pattern:name,iv,steps});}
   return list;
  };
  const estimate=list=>Math.round(list.reduce((s,c)=>s+(c.steps.length-1)*c.iv+1800+700+1000,0)/1000)+20;
  // run2's estimate from run switch1's measured pace: 56 cases in 123.7 s, about 2.2 s a case, plus a slow
  // switch of about 0.9 s before a case that starts from another weapon, plus the inputs and the leads.
  const estimate2=list=>Math.round(list.reduce((s,c)=>s+(c.steps.length-1)*c.iv+(c.cond?700:0)+2300+(c.start&&c.start!=='P'?950:0),0)/1000)+15;
  self.run2=function(family){
   const res=begin(plan2(family),['M','S','A','P','D','P','E3','P']);
   if(res.refused)return res;
   return {cases:self.queue.length,family:family||'all',intervals:IV2,'cond-intervals':IV2_COND,patterns:Array.from(new Set(self.queue.map(q=>q.pattern))),'estimate-s':estimate2(self.queue),columns:COLUMNS};
  };
  self.run=function(only){
   if(only&&INTERVALS.indexOf(only)<0)return {refused:'interval not in the list',intervals:INTERVALS};
   const res=begin(plan(only),['M','S','A','P','D','P']);
   if(res.refused)return res;
   return {cases:self.queue.length,intervals:only?[only]:INTERVALS,patterns:PATTERNS.map(p=>p[0]),'estimate-s':estimate(self.queue),columns:COLUMNS};
  };
  function begin(queue,warm){
   if(self.running)return {refused:'a run is going'};
   if(!self.roles||!self.roles.P){const s=self.setup();if(!self.roles||!self.roles.P)return {refused:'setup has no primary weapon',setup:s};}
   if(pawnNow()!==self.pawn)return {refused:'the body in control changed since setup'};
   if(typeof input!=='function')return {refused:'engine test input unavailable'};
   if(keyheld())return {refused:'a movement key is held'};
   releaseAll();
   self.cases=[];self.rowlog=[];self.queue=queue;self.warm={steps:[],done:false};self.why='';self.running=true;self.started=Date.now();
   self.base=ctrl();self.lastShot=-1e9;self.n=0;self.cur=null;self.warmCur=null;self.axisOff=null;
   for(const k of Object.keys(self.roles))self.roles[k].none=false;
   self.warmQueue=warm.filter(r=>self.roles[r]);
   self.phase='warm';
   timer=setInterval(tick,1);
   note('run: '+self.queue.length+' cases');
   return {};
  }
  self.stop=function(why){
   if(timer!==null){clearInterval(timer);timer=null;}
   releaseAll();
   if(self.running){self.running=false;self.why=self.why||String(why||'stopped');self.phase='ended';note('run ended: '+self.why);}
  };
  const step=(c,role)=>role==='fire'?{action:c.actionOf.fire,hold:FIRE_HOLD}:role==='aim'?{action:c.actionOf.aim,hold:AIM_HOLD}:{action:self.roles[role].input,hold:Math.min(40,Math.max(8,Math.floor(c.iv/2)))};
  // A small machine of its own for one slow switch (warm-up and restore): press, then settle.
  const slow=(role,now)=>({role,phase:'press',t0:now,lastInput:now,stillSince:now,key:'',tries:0});
  const settled=(s,r,now)=>{
   const key=settleKey(r);
   if(key!==s.key){s.key=key;s.stillSince=now;}
   // Run switch1 (November 30): with only the equip time out the weapon was still in state 3 for a few frames,
   // and a Fire then was eaten in the 400 ms control too. Settled now also waits for the weapon to leave state 3.
   const pending=r[at('pending')]!==-1,left=r[at('equip-left')],equipping=r[at('wstate')]===3;
   if(now-s.lastInput>=SETTLE_AFTER&&!pending&&!equipping&&!(typeof left==='number'&&left>0)&&now-s.stillSince>=SETTLE_STILL)return 'settled';
   if(now-s.lastInput>=SETTLE_CAP)return 'timeout';
   return '';
  };
  const handIs=(r,role)=>self.roles[role]&&r[at('hand')]===self.roles[role].index;
  const log=(c,r)=>{
   if(!c)return;
   const key=r.slice(3).join(',');
   if(key===c.lastkey&&!c.sending)return;
   c.lastkey=key;
   if(c.rows>=ROWS_PER_CASE||self.rowlog.length>=ROWS_TOTAL){c.dropped++;return;}
   c.rows++;self.rowlog.push(r);
  };
  function tick(){
   if(!self.running)return;
   try{
    const now=Date.now()-self.started;
    if(LibGameplay.GetPlayerController(GWorld,0)!==pc){self.stop('the controller changed');return;}
    if(now>RUN_CAP){self.stop('time-cap');return;}
    const pawn=pawnNow();
    if(!pawn||pawn!==self.pawn){self.stop('the body in control changed');return;}
    if(keyGuard(now)){self.stop('player-input-detected (movement key)');return;}
    const view=ctrl();
    if(self.held.has('Fire'))self.lastShot=now;
    if(now-self.lastShot<1200)self.base=view;
    else if(moved(view,self.base,0.08)){self.stop('player-input-detected (view turned)');return;}
    if(self.phase==='warm')return warmTick(pawn,now);
    if(self.phase==='case')return caseTick(pawn,now);
   }catch(e){fail(e);if(self.errors.length>=30)self.stop('too many errors');}
  }
  // ---- warm-up: every role once, slowly, from M to P; A tries the equipment items in turn.
  function warmTick(pawn,now){
   let s=self.warmCur;
   if(!s){
    const role=self.warmQueue.shift();
    if(!role){
     self.warm.done=true;
     const P=self.warm.steps.filter(x=>x.role==='P');
     if(!P.length||!P[P.length-1].reached){self.stop('could-not-restore (the base P was not taken in hand in the warm-up)');return;}
     self.phase='case';return;
    }
    s=self.warmCur=slow(role,now);
   }
   const r=row(null,pawn,now);
   if(s.phase==='press'){const a=self.roles[s.role].input;try{input(pc,a,0);self.held.set(a,Date.now());}catch(e){fail(e);}s.phase='release';s.lastInput=now;return;}
   if(s.phase==='release'){if(now-s.lastInput>=40){const a=self.roles[s.role].input;try{input(pc,a,1);}catch(e){fail(e);}self.held.delete(a);s.phase='settle';s.lastInput=now;}return;}
   const done=settled(s,r,now);
   if(!done)return;
   const reached=handIs(r,s.role);
   self.warm.steps.push({role:s.role,item:self.items[self.roles[s.role].index].kind,input:self.roles[s.role].input,reached:reached?1:0,
    'in-hand':r[at('hand')],wstate:r[at('wstate')],settle:done,ms:now-s.t0});
   self.warmCur=null;
   if(!reached&&s.role==='A'){
    const cands=self.roles.A.candidates||[],next=cands[cands.indexOf(self.roles.A.index)+1];
    if(next!==undefined){
     self.roles.A.index=next;self.roles.A.ref=self.items[next].ref;self.roles.A.input=self.items[next].input||EQUIPMENT_INPUTS[cands.indexOf(next)]||DEFAULT_INPUT.A;
     self.warmQueue.unshift('P','A');note('warm: A tries '+self.items[next].kind);return;
    }
    note('warm: no equipment item is taken in hand; the ability pattern is skipped');self.roles.A.none=true;
   }
   if(!reached&&s.role!=='A'&&s.role!=='P'){self.roles[s.role].none=true;note('warm: '+s.role+' not taken in hand; its patterns are skipped');}
  }
  // ---- one case: inputs, settle, shot, restore
  function newCase(now){
   let next=null;
   while(self.queue.length){
    const q=self.queue.shift();
    const skip=q.steps.concat(q.start?[q.start]:[]).find(x=>x!=='fire'&&x!=='aim'&&x!=='notch'&&(!self.roles[x]||self.roles[x].none));
    if(skip){self.cases.push({n:self.n++,pattern:q.pattern,iv:q.iv,skipped:'role '+skip+' not available'});continue;}
    next=q;break;
   }
   if(!next){self.stop('finished');return null;}
   const c={n:self.n++,pattern:next.pattern,iv:next.iv,steps:next.steps,begun:Date.now(),t0:now,sent:[],rows:0,dropped:0,lastkey:'',
    actionOf:{fire:'Fire',aim:'AltFire'},roleOf:{},phase:'inputs',schedule:[],lastInput:now,stillSince:now,key:'',adsMax:0,
    expected:null,record:{n:self.n-1,pattern:next.pattern,iv:next.iv}};
   for(const k of Object.keys(self.roles))if(!(self.roles[k].input in c.roleOf))c.roleOf[self.roles[k].input]=k;
   // run2: a condition sets a lead before the first switch (READ nothing; chosen so that the condition is
   // under way when the switch arrives): move 300 ms, Fire held from 150 ms before, reload 700 ms
   // (one shot so that the clip is not full, then Reload 150 ms before the switch).
   const lead=next.cond==='move'?300:next.cond==='firehold'?150:next.cond==='reload'?700:0;
   const last=lead+(next.steps.length-1)*next.iv;
   if(next.cond==='move'){const dir=c.n%2?-1:1;c.schedule.push({at:0,axis:MOVE,value:dir},{at:last+300,axis:MOVE,value:0});c.record.direction=dir;}
   if(next.cond==='firehold')c.schedule.push({at:0,action:'Fire',event:0,role:'fire'},{at:last+300,action:'Fire',event:1,role:'fire'});
   if(next.cond==='reload')c.schedule.push({at:0,action:'Fire',event:0,role:'fire'},{at:FIRE_HOLD,action:'Fire',event:1,role:'fire'},
    {at:lead-150,action:'Reload',event:0,role:'reload'},{at:lead-90,action:'Reload',event:1,role:'reload'});
   next.steps.forEach((role,i)=>{
    const t=lead+i*next.iv;
    if(role==='notch'){c.schedule.push({at:t,notch:true,role});c.expected=null;return;}
    const s=step(c,role);c.schedule.push({at:t,action:s.action,event:0,role,hold:s.hold},{at:t+s.hold,action:s.action,event:1,role});
    if(role!=='fire'&&role!=='aim')c.expected=role;});
   c.schedule.sort((a,b)=>a.at-b.at||(b.event===undefined?0:b.event)-(a.event===undefined?0:a.event));
   c.record.hold=next.steps[0]==='notch'?0:step(c,next.steps[0]).hold;
   if(next.cond){c.record.cond=next.cond;c.record.lead=lead;}
   if(next.start){c.record.start=next.start;if(next.start!=='P'){c.phase='pre';c.pre={stage:'press',tries:0,t:now};}}
   c.record['clips-before']={P:clipOf('P'),S:clipOf('S')};
   return c;
  }
  function caseTick(pawn,now){
   let c=self.cur;
   if(!c){c=self.cur=newCase(now);if(!c)return;self.base=ctrl();}
   const r=row(c,pawn,now-c.t0);
   if(typeof r[at('ads')]==='number')c.adsMax=Math.max(c.adsMax,r[at('ads')]);
   c.sending=false;
   if(c.phase==='pre'){
    // run2: a slow switch to the case's starting weapon, settled, before its inputs (twice at most).
    const p=c.pre;
    // run3: when the start item came into the hand, so that a later change of the held item's own state (the
    // knife's ability, switch2) can be timed from it: 'start-held-ms' is how long it was held at the first input.
    if(handIs(r,c.record.start)){if(p.inHandAt===undefined)p.inHandAt=now;}else p.inHandAt=undefined;
    if(p.stage==='press'){
     if(handIs(r,c.record.start)&&r[at('pending')]===-1&&r[at('wstate')]!==3){c.phase='inputs';c.t0=now;c.begun=Date.now();c.lastInput=now;c.record['pre-tries']=p.tries;c.record['start-held-ms']=now-p.inHandAt;self.base=ctrl();return;}
     if(p.tries>=2){c.record.pre={ok:0,tries:p.tries,hand:r[at('hand')]};finishCase(c);self.stop('could-not-reach the start '+c.record.start+' of case '+c.n);return;}
     send(self.roles[c.record.start].input,0,null);p.tries++;p.down=now;p.stage='up';return;
    }
    if(p.stage==='up'){if(now-p.down>=40){send(self.roles[c.record.start].input,1,null);p.stage='settle';p.lastInput=now;p.stillSince=now;p.key='';}return;}
    if(p.stage==='settle'&&settled(p,r,now))p.stage='press';
    return;
   }
   if(c.phase==='inputs'){
    // run3: how far the body went while the inputs were sent (the move condition must move it).
    if(!c.loc0)c.loc0=where(pawn);
    // One switch input per tick (a notch or a switch press), as a player's: run switch2's one-frame kit-alt sent
    // E, X, C and E again in one tick, the second E while the first was still held. A press sent late keeps its
    // hold from when it went out; a press of an action still held sends that release first and goes next tick.
    let switched=false;
    // Releases that are due go first, even behind a press that waits for its tick.
    for(let i=0;i<c.schedule.length;){const x=c.schedule[i];
     if(x.event===1&&x.at<=now-c.t0&&self.held.has(x.action)){c.schedule.splice(i,1);send(x.action,1,c);c.sending=true;c.lastInput=now;
      if(x.role==='aim')c.aimReleased=now;}else i++;}
    while(c.schedule.length&&c.schedule[0].at<=now-c.t0){
     const s0=c.schedule[0];
     if(s0.notch){
      if(switched)break;
      c.schedule.shift();send(NOTCH,0,c);send(NOTCH,1,c);switched=true;c.sending=true;c.lastInput=now;continue;
     }
     if(s0.axis){const s=c.schedule.shift();sendAxis(s.axis,s.value,c);c.sending=true;continue;}
     if(s0.event===0&&s0.hold!==undefined&&s0.role!=='fire'&&s0.role!=='aim'){
      if(switched)break;
      if(self.held.has(s0.action)){
       const i=c.schedule.findIndex(x=>x.action===s0.action&&x.event===1);
       if(i>=0){const up=c.schedule.splice(i,1)[0];send(up.action,1,c);c.sending=true;c.lastInput=now;}
       break;
      }
      switched=true;
      const late=now-c.t0-s0.at,up=c.schedule.find(x=>x!==s0&&x.action===s0.action&&x.event===1);
      if(late>0&&up){up.at=Math.max(up.at,now-c.t0+s0.hold);c.schedule.sort((a,b)=>a.at-b.at||(b.event===undefined?0:b.event)-(a.event===undefined?0:a.event));}
     }
     const s=c.schedule.splice(c.schedule.indexOf(s0),1)[0];send(s.action,s.event,c);c.sending=true;c.lastInput=now;
     if(s.role==='fire'&&s.event===0)self.lastShot=now;
     if(s.role==='aim'&&s.event===1)c.aimReleased=now;
    }
    log(c,r);
    if(!c.schedule.length){c.phase='settle';c.stillSince=now;const b=where(pawn),a=c.loc0;
     c.record['moved-cm']=a&&b?Math.round(Math.sqrt((b.X-a.X)*(b.X-a.X)+(b.Y-a.Y)*(b.Y-a.Y))):null;}
    return;
   }
   log(c,r);
   if(c.phase==='settle'){
    const done=settled(c,r,now);if(!done)return;
    if(c.aimReleased&&now-c.aimReleased<450)return;
    c.record['settle-why']=done;c.record['settle-ms']=now-c.lastInput;
    c.record.settled=settledFacts(pawn,r,c);
    c.record['clips-after-inputs']={P:clipOf('P'),S:clipOf('S')};
    c.record['ads-max']=r3(c.adsMax);
    const hand=read(()=>pawn.GetPrimaryEquippedItem()),w=weaponOf(hand);
    if(w&&!isMelee(hand)){c.phase='shot';c.shot={weapon:kindof(hand),stage:'check',t:now};}
    else{c.record.shot={tested:0,why:hand?'not a firearm in hand':'nothing in hand'};c.phase='restore';}
    return;
   }
   if(c.phase==='shot')return shotTick(c,pawn,r,now);
   if(c.phase==='restore')return restoreTick(c,pawn,r,now);
  }
  function settledFacts(pawn,r,c){
   const hand=read(()=>pawn.GetPrimaryEquippedItem());
   const others=[];self.items.forEach((x,i)=>{if(x.ref!==hand&&shown(x.ref)===1)others.push(i);});
   const parent=hand?read(()=>hand.GetAttachParentActor()):null;
   return {hand:r[at('hand')],expected:self.roles[c.expected]?self.roles[c.expected].index:null,'hand-ok':c.expected===null?null:(handIs(r,c.expected)?1:0),
    'hand-slot':r[at('hand-slot')],wstate:r[at('wstate')],'equip-left':r[at('equip-left')],'equip-prog':r[at('equip-prog')],
    'been-equipped':r[at('been-equipped')],pending:r[at('pending')],last:r[at('last')],'arms-visible':r[at('arms-visible')],
    'hand-meshes':r[at('hand-meshes')],'hand-hidden':hand?num(()=>hand.bHidden):null,
    'hand-attached':parent===null?null:(parent===pawn?1:0),'hand-socket':hand?String(read(()=>hand.GetAttachParentSocketName())||'').slice(0,40):null,
    'others-shown':others,'visible-items':r[at('visible-items')],blocked:r[at('blocked')],'ability-active':r[at('ability-active')],
    ads:r[at('ads')],'first-person':r[at('first-person')]};
  }
  function shotTick(c,pawn,r,now){
   const s=c.shot,hand=read(()=>pawn.GetPrimaryEquippedItem()),w=weaponOf(hand);
   if(!w){c.record.shot={tested:0,why:'the weapon left the hand'};c.phase='restore';return;}
   const clip=num(()=>w.GetCurrentAmmoInClip()),state=num(()=>w.GetCurrentState());
   if(s.stage==='check'){
    if(clip===0&&!s.reloaded){send('Reload',0,null);s.reloaded=now;s.stage='reload-up';return;}
    s.before=clip;s.stage='down';
   }
   if(s.stage==='reload-up'){if(now-s.reloaded>=60){send('Reload',1,null);s.stage='reloading';}return;}
   if(s.stage==='reloading'){if((clip>0&&state!==6)||now-s.reloaded>4000){s.stage='check';}return;}
   if(s.stage==='down'){send('Fire',0,null);self.lastShot=now;s.down=now;s.stage='up';s.states=[];return;}
   if(state!==null&&s.states.indexOf(state)<0&&s.states.length<8)s.states.push(state);
   if(s.stage==='up'){if(now-s.down>=FIRE_HOLD){send('Fire',1,null);s.stage='wait';}return;}
   if(s.stage==='wait'&&now-s.down>=SHOT_WAIT){
    c.record.shot={tested:1,weapon:s.weapon,before:s.before,after:clip,rounds:(typeof s.before==='number'&&typeof clip==='number')?s.before-clip:null,
     states:s.states,reloaded:s.reloaded?1:0};
    c.phase='restore';
   }
  }
  function restoreTick(c,pawn,r,now){
   let s=c.restore;
   if(!s){
    s=c.restore={stage:'aim',t:now,tries:0,lastInput:now,stillSince:now,key:''};
   }
   if(s.stage==='aim'){
    if(typeof r[at('ads')]==='number'&&r[at('ads')]>0.5&&!s.toggled){send('AltFire',0,null);s.toggled=now;s.stage='aim-up';return;}
    s.stage='press';
   }
   if(s.stage==='aim-up'){if(now-s.toggled>=60){send('AltFire',1,null);s.stage='aim-wait';}return;}
   if(s.stage==='aim-wait'){if(now-s.toggled>=450)s.stage='press';return;}
   if(s.stage==='press'){
    if(handIs(r,'P')&&r[at('pending')]===-1&&!(typeof r[at('equip-left')]==='number'&&r[at('equip-left')]>0)){s.stage='reload';return;}
    if(s.tries>=2){
     c.record.restore={ok:0,tries:s.tries,'aim-toggled':s.toggled?1:0,hand:r[at('hand')]};
     finishCase(c);self.stop('could-not-restore after case '+c.n+' ('+c.pattern+' '+c.iv+' ms)');return;
    }
    send(self.roles.P.input,0,null);s.tries++;s.down=now;s.stage='press-up';return;
   }
   if(s.stage==='press-up'){if(now-s.down>=40){send(self.roles.P.input,1,null);s.stage='settle';s.lastInput=now;s.stillSince=now;s.key='';}return;}
   if(s.stage==='settle'){if(settled(s,r,now))s.stage='press';return;}
   if(s.stage==='reload'){
    const clip=clipOf('P');
    if(typeof clip==='number'&&clip<5&&!s.reloaded){send('Reload',0,null);s.reloaded=now;s.stage='reload-up';return;}
    c.record.restore={ok:1,tries:s.tries,'aim-toggled':s.toggled?1:0,ms:now-s.t,reloaded:s.reloaded?1:0};
    finishCase(c);return;
   }
   if(s.stage==='reload-up'){if(now-s.reloaded>=60){send('Reload',1,null);s.stage='reloading';}return;}
   if(s.stage==='reloading'){const w=weaponOf(self.roles.P.ref);const st=w?num(()=>w.GetCurrentState()):null;if((now-s.reloaded>400&&st!==6)||now-s.reloaded>4000)s.stage='reload';return;}
  }
  function finishCase(c){
   c.record.rows=c.rows;c.record.dropped=c.dropped;c.record.sent=c.sent;
   self.cases.push(c.record);self.cur=null;
  }

  // ---- reports
  // The control of a case: the same pattern at the slowest interval of this run.
  const SIGNATURE=['hand-ok','hand','wstate','pending','arms-visible','hand-meshes','hand-hidden','hand-attached','visible-items','blocked','ability-active','first-person'];
  const judge=()=>{
   const slowest=Math.max.apply(null,self.cases.filter(c=>c.settled).map(c=>c.iv).concat([0]));
   return self.cases.map(c=>{
    if(!c.settled)return c;
    const ctl=self.cases.find(x=>x.pattern===c.pattern&&x.iv===slowest&&x.settled);
    const differs=[];
    if(ctl&&ctl!==c){
     for(const k of SIGNATURE)if(JSON.stringify(c.settled[k])!==JSON.stringify(ctl.settled[k]))differs.push(k);
     const ads=v=>typeof v==='number'&&v>0.05;
     if(ads(c.settled.ads)!==ads(ctl.settled.ads))differs.push('ads');
     const fired=x=>x.shot&&x.shot.tested?(x.shot.rounds>0?1:0):null;
     if(fired(c)!==fired(ctl))differs.push('shot');
     if((c.restore&&c.restore.ok)!==(ctl.restore&&ctl.restore.ok))differs.push('restore');
    }
    const breaks=[];
    if(c.settled.hand===-1)breaks.push('empty-hand');else if(c.settled['hand-ok']===0)breaks.push('wrong-item');
    if(c.shot&&c.shot.tested&&!(c.shot.rounds>0))breaks.push('no-shot');
    if(c.restore&&!c.restore.ok)breaks.push('restore-failed');
    if(c['settle-why']==='timeout')breaks.push('never-settled');
    return Object.assign({},c,{control:ctl?ctl.iv:null,differs,breaks});
   });
  };
  self.report=function(){
   return {running:self.running,phase:self.phase,why:self.why,'cases-done':self.cases.length,'cases-left':self.queue?self.queue.length:0,
    current:self.cur?{n:self.cur.n,pattern:self.cur.pattern,iv:self.cur.iv,phase:self.cur.phase}:null,'warm-done':self.warm?self.warm.done:false,
    rows:self.rowlog.length,held:Array.from(self.held.keys()).length,errors:self.errors.slice(-6),events:self.events.slice(-10),
    ms:self.started?Date.now()-self.started:0};
  };
  self.collect=function(){
   const cases=judge();
   const first={};
   for(const c of cases)if(c.breaks&&(c.breaks.length||c.differs.length)){if(!first[c.pattern]||c.iv>first[c.pattern].iv)first[c.pattern]={iv:c.iv,breaks:c.breaks,differs:c.differs};}
   // One short line per case here; the full records are in 'cases-<n>' pages.
   const brief=cases.map(c=>c.skipped?{n:c.n,pattern:c.pattern,iv:c.iv,skipped:c.skipped}:
    {n:c.n,pattern:c.pattern,iv:c.iv,hand:c.settled?c.settled.hand:null,ok:c.settled?c.settled['hand-ok']:null,wstate:c.settled?c.settled.wstate:null,
     rounds:c.shot&&c.shot.tested?c.shot.rounds:null,restore:c.restore?c.restore.ok:null,'settle-ms':c['settle-ms'],breaks:c.breaks,differs:c.differs});
   return {state:self.report(),columns:COLUMNS,reasons:REASONS.length,items:self.items.map(x=>({kind:x.kind,slot:x.slot,input:x.input,weapon:x.weapon,melee:x.melee})),
    roles:self.roles?Object.keys(self.roles).reduce((o,k)=>{o[k]={index:self.roles[k].index,input:self.roles[k].input,none:self.roles[k].none?1:0};return o;},{}):null,
    'other-kinds':self.otherKinds,montages:self.montages,warm:self.warm,cases:brief,'slowest-break-by-pattern':first,events:self.events.slice(-30),errors:self.errors};
  };
  self.casePages=function(n){
   const LIMIT=40000,pages=[];let page=[],size=0;
   for(const c of judge()){const s=JSON.stringify(c).length+1;if(size+s>LIMIT&&page.length){pages.push(page);page=[];size=0;}page.push(c);size+=s;}
   if(page.length)pages.push(page);
   if(n<1||n>pages.length)return {page:n,pages:pages.length,cases:[]};
   return {page:n,pages:pages.length,cases:pages[n-1]};
  };
  self.rows=function(n){
   const LIMIT=45000,pages=[];let page=[],size=0;
   for(const r of self.rowlog){const s=JSON.stringify(r).length+1;if(size+s>LIMIT&&page.length){pages.push(page);page=[];size=0;}page.push(r);size+=s;}
   if(page.length)pages.push(page);
   if(n<1||n>pages.length)return {page:n,pages:pages.length,rows:[]};
   return {page:n,pages:pages.length,columns:COLUMNS,rows:pages[n-1]};
  };
  self.dispose=function(why){
   self.stop(why||'disposed');self.active=false;
   if(global.itemSwitch===self)global.itemSwitch=null;
  };
  return self;
 }
})();
