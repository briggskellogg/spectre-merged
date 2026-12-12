// CANDIDATE STEP for a match map, session matchmove1 (tools/pending/match/move1/terms.md). Not part of any setup.
// The range's role change as its own step: mod/configure-native-local.js lines 21-23 set the controller's Role and each
// body's Role to 2 (the range's pictures need it, per that step). On a match map the plant finishes only if the planting
// pawn HasAuthority() (shipping-bundle.js 15437), so this step is measured apart and put back.
// Words (global.scriptStageWord):
//   set    records the controller's and each body's Role, then writes 2 to each (the range's lines, nothing else)
//   undo   writes back the Roles recorded by 'set' (only to the same controller and bodies)
// What it changes in the game: those Role fields, and on 'undo' the same fields back.
(function(){
 if(typeof GWorld==='undefined')return 'Aux';
 const word=String(global.scriptStageWord||'');global.scriptStageWord=undefined;
 const spell=s=>s.split('|').join('');
 const maps=['Green|belt_P','Junc|tion_P','Met|ro_P','Com|mons_P','Can|al_P'].map(spell);
 const reply={step:'match-role',version:1,word,errors:[]};
 try{
  const pc=typeof LocalRangeController==='undefined'?null:LocalRangeController;
  if(LibJavascript.GetNetMode(GWorld)!==0||!maps.includes(String(LibGameplay.GetCurrentLevelName(GWorld,true)))||!pc||
     pc!==LibGameplay.GetPlayerController(GWorld,0)||!String(pc).includes(spell('BP_Spectre|Player|Controller_C'))||global.Merged)
   throw Error('the original standalone match controller is required');
  const pawns=Array.from(pc.PlayerState.getAvatarPawns());
  const roles=()=>({controller:pc.Role,bodies:pawns.map(p=>p.Role),authority:pawns.map(p=>p.HasAuthority())});
  reply.before=roles();
  if(word==='set'){
   if(global.localMatchRole)throw Error('the role change was made already');
   global.localMatchRole={world:GWorld,pc,pawns,controller:pc.Role,bodies:pawns.map(p=>p.Role)};
   pc.Role=2;
   for(const p of pawns)p.Role=2;
   reply.set=true;
  }else if(word==='undo'){
   const st=global.localMatchRole;
   if(!st||st.world!==GWorld||st.pc!==pc)throw Error('no role change of this controller to undo');
   pc.Role=st.controller;
   st.pawns.forEach((p,i)=>{p.Role=st.bodies[i];});
   global.localMatchRole=null;
   reply.undone=true;
  }else throw Error('unknown word');
  reply.after=roles();
 }catch(e){reply.errors.push(String(e).slice(0,200));}
 return JSON.stringify(reply);
})();
