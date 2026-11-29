// The Hex Barrier's sections in the standalone range. When Bloom's Hex Barrier is
// placed, this spawns the barrier's sections, which the dedicated server used to
// spawn; it stands in for that spawning. A step of the range setup from build v60
// on (tools/range-setup-manifest.ps1); taken out again by the range's leave handler
// (mod/restore-local-navigation.js). What has been measured with it is recorded in
// FIRST-PRINCIPLES.md, not here, so this file does not change while a build that
// loads it is in use. The full reasoning, with line references, is in
// mod/candidate/barrier-sections.js; the code is the same as there from the first
// code line on, which tools/test-barrier-sections.cjs checks.
//
// What is missing. Bloom's Hex Barrier places an actor of the game's class
// AMedicShieldActor (script JS_MedicShieldActor, shipping-bundle.js 24080-24191).
// Its authors' comment says the barrier itself "doesn't do much"; the work is
// done by its sections, sub-actors of the class the barrier names as
// WallSectionClass. Run kits1 measured the barrier being placed and no section
// appearing. Nothing in the client's script spawns sections: WallSectionClass
// and SectionSpawnersRoot (24087-24088) are declared and never read, and the
// section's SetReplicatedParentShield (24255-24262, asserts authority) has no
// caller. The spawn loop was the server's and is gone without a trace.
//
// The game's own, untouched: the barrier actor (placed by the ability's own
// state machine and the native spawn operation), the section class and the
// spawner components its Blueprint carries, the spawn function
// LibSpectre.SpectreSpawnActor, the section's own SetReplicatedParentShield,
// which registers it with the barrier (24250-24262, 24115-24120), and all a
// section then does (150 health, crack visuals, break; 24192-24246).
// The stand-in, and what each part is based on:
//  - one section per child component of SectionSpawnersRoot, at that child's
//    world transform. Based on the names only (a root of "section spawners" and
//    a "wall section class"); the lost loop is not in the client. If the barrier
//    has no such children or names no class, nothing is spawned and the report
//    says what was found.
//  - the spawn call's arguments in the order of the game's own call at 31561,
//    where an actor spawns a sub-actor of its own: world context = the barrier,
//    class, transform, source ability system, team, no set-by-caller values, the
//    barrier, owner = the barrier, instigator = the barrier's instigator, source
//    item.
//  - source ability system: the barrier's instigator pawn's own
//    (K2_GetAbilitySystemComponent, as the barrier's script itself takes it at
//    24133). Team: LibSpectre.GetTeamNumber(instigator), the game's expression
//    at 68670. Source item: the instigator's equipment item whose ability is the
//    one that places this barrier class (ability.PlacedActor, 15062); if none is
//    found nothing is spawned.
//  - finding a new barrier by looking every 100 ms (for this test only).
// Not done, because nothing left says how: a lifetime for the barrier, and the
// rule for when all its sections are gone.
//
// report(): seen (barriers), served, sections (spawned), noclass, nospawners,
// noinstigator, noitem, noactor, recent (last four: barrier, section-class,
// spawner-count, made, registered-after), errors. Hyphenated labels on purpose:
// the engine rewrites reflected names in script text.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const pc=LocalRangeController,VERSION=1;
 if(LibJavascript.GetNetMode(GWorld)!==0||!String(pc).includes('ShootingRangeController')||global.Merged)throw Error('Original standalone range required');
 const previous=global.localBarrierSections;
 if(previous&&previous.active&&previous.controller===pc&&previous.version===VERSION)return JSON.stringify({installed:true,alreadyInstalled:true});
 if(previous&&typeof previous.dispose==='function')previous.dispose();
 global.localBarrierSections=null;
 if(typeof AMedicShieldActor==='undefined'||typeof LibSpectre.SpectreSpawnActor!=='function')throw Error('Original barrier class or spawn function unavailable');
 const SCAN_MS=100,WATCH_LIMIT_MS=Infinity,MAX_SECTIONS=16;
 let seen=new Set(),timer=null,until=0;
 const state={version:VERSION,controller:pc,active:true,watching:false,
  seen:0,served:0,sections:0,noclass:0,nospawners:0,noinstigator:0,noitem:0,noactor:0,recent:[],errors:[]};
 const fail=e=>{state.errors.push(String(e).slice(0,160));if(state.errors.length>20)state.errors.shift();};
 const live=()=>state.active&&LibGameplay.GetPlayerController(GWorld,0)===pc&&LibJavascript.GetNetMode(GWorld)===0;
 const className=c=>{const m=/function\s+([A-Za-z0-9_]+)/.exec(String(c));return m?m[1]:String(c).slice(0,70);};
 // The instigator's item whose ability places this barrier class.
 const sourceItem=(pawn,barrier)=>{
  const avatar=pawn.AvatarState;
  if(!avatar)return null;
  // By class name: an actor prints as "[BP_Name_C_123 - <<...>>]" and a class as "function BP_Name_C() {...}".
  const wanted=String(barrier).slice(1).split(' ')[0].replace(/_\d+$/,'');
  for(const get of [a=>a.getPrimaryEquipment(),a=>a.getSecondaryEquipment(),a=>a.getTertiaryEquipment()]){
   try{
    const item=get(avatar),ability=item?item.GetPrimaryAbilityInstance():null;
    if(!ability||!ability.PlacedActor)continue;
    if(className(ability.PlacedActor)===wanted)return item;
   }catch(e){fail(e);}
  }
  return null;
 };
 state.serve=function(barrier){
  const record={barrier:String(barrier).slice(1,60)};
  state.recent.push(record);if(state.recent.length>8)state.recent.shift();
  try{
   if(barrier.Role!==3){record['why-not']='not role 3';return 'Unsupported';}
   const cls=barrier.WallSectionClass;
   record['section-class']=cls?className(cls):'none';
   const root=barrier.SectionSpawnersRoot;
   const count=root&&typeof root.GetNumChildrenComponents==='function'?root.GetNumChildrenComponents():0;
   record['spawner-count']=count;
   try{record['registered-before']=barrier.RegisteredShieldParts.length;}catch(e){}
   if(!cls){state.noclass++;record['why-not']='the barrier names no section class';return 'No section class';}
   if(!count){state.nospawners++;record['why-not']='the barrier has no spawner components';return 'No spawners';}
   if(record['registered-before']>0){record['why-not']='sections are already registered';return 'Already has sections';}
   const instigator=barrier.GetInstigator();
   const asc=instigator&&typeof instigator.K2_GetAbilitySystemComponent==='function'?instigator.K2_GetAbilitySystemComponent():null;
   if(!instigator||!asc){state.noinstigator++;record['why-not']='no instigator with an ability system';return 'No instigator';}
   const item=sourceItem(instigator,barrier);
   if(!item){state.noitem++;record['why-not']='no item of the instigator places this barrier';return 'No source item';}
   const team=LibSpectre.GetTeamNumber(instigator);
   let made=0;
   for(let i=0;i<count&&i<MAX_SECTIONS;i++){
    const child=root.GetChildComponent(i);
    if(!child)continue;
    const section=LibSpectre.SpectreSpawnActor(barrier,cls,child.K2_GetComponentToWorld(),asc,team,[],barrier,barrier,instigator,item);
    if(!section){state.noactor++;continue;}
    // The section's own function: sets its parent and registers it with the barrier.
    section.SetReplicatedParentShield(barrier);
    made++;state.sections++;
   }
   record.made=made;
   try{record['registered-after']=barrier.RegisteredShieldParts.length;}catch(e){}
   if(made)state.served++;
   return made?'Served':'Nothing spawned';
  }catch(e){fail(e);record['why-not']='error: '+String(e).slice(0,90);return String(e);}
 };
 state.scan=function(){
  if(!live())return 0;
  let fresh=0;
  try{
   const now=Array.from(LibGameplay.GetAllActorsOfClass(GWorld,AMedicShieldActor).OutActors);
   for(const b of now)if(!seen.has(b)){seen.add(b);state.seen++;fresh++;state.serve(b);}
   const still=new Set();for(const b of now)if(seen.has(b))still.add(b);seen=still;
  }catch(e){fail(e);}
  return fresh;
 };
 const halt=()=>{if(timer!==null){clearInterval(timer);timer=null;}state.watching=false;};
 state.watch=function(){
  if(!state.active)return false;
  until=Date.now()+WATCH_LIMIT_MS;
  if(timer===null){
   state.watching=true;
   timer=setInterval(()=>{try{if(!live()||Date.now()>=until){halt();return;}state.scan();}catch(e){fail(e);halt();}},SCAN_MS);
  }
  return true;
 };
 state.report=function(){
  return {active:state.active,watching:state.watching,seen:state.seen,served:state.served,sections:state.sections,
   noclass:state.noclass,nospawners:state.nospawners,noinstigator:state.noinstigator,noitem:state.noitem,noactor:state.noactor,
   recent:state.recent.slice(-4),errors:state.errors.slice(-6)};
 };
 state.dispose=function(){state.active=false;halt();seen.clear();};
 global.localBarrierSections=state;
 state.scan();state.watch();
 return JSON.stringify({installed:true,candidate:true,version:VERSION});
})();
