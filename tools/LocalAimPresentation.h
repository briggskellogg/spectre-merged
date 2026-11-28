#pragma once
// Aim presentation (v60): the sight being bent back at every simulation step.
//
// Cause, read from the image (tools/pending/aim/aim-cause-details.txt and
// FIRST-PRINCIPLES.md, seventh session; fitted to one saved recording, not yet
// measured in the running game). The view-state component (pawn+0x520) has an
// interface table at component+0xb8 (image+0x76b3d30). Its slot +0x30
// (image+0x3454df0) runs at the start of every simulation step and, when the
// component's state holder (component+0xe8) has authority (+0x31), stores the
// holder's own aim progress into the presented value (component+0x1b4). The
// per-frame routine (slot +0x40, image+0x34557f0) then compares the lagging
// presentation copy (holder+0x38) with it and bends the sight back for one
// rendered frame. A client never takes that branch: for a local holder the
// routine returns without writing, for one that is neither it stores the
// copy's value, which is what the per-frame routine itself wrote last.
//
// What this does. The local player's bodies get a table that is the game's
// table (20 slots, length read from the image: LocalAimViewTableSlots in
// NativeCopyMetadata.h) with slot +0x30 pointing at a verified copy of the
// game's routine in which that one two-byte jump (image+0x3454e59, 75 4e) is
// not taken (LocalNativeCopy.h). No constant changes and this file writes
// nothing to a component except its table pointer. A range dummy or any other
// pawn keeps the game's table. removeNativeLocal() puts the pointer back.
//
// Which bodies: the controlled pawn handed over by the command, and the owner
// (weapon+0x370) of every weapon the bridge has bound for the local player;
// a body counts when its player state (pawn+0x2c8), or that of its avatar
// (pawn+0xc50, +0x100), is the local one. Those are the fields the bridge
// already uses for `weaponpresentationstatus` and `aimstate`.
//
// Switches. runtime/aim-presentation.txt containing the word "original" keeps
// the game's routine; it is read once, when the range step 'localpresentation'
// is accepted. `aimpresentation on` / `aimpresentation off` install or remove
// it inside a running range.
//
// Uses from LocalRangeBridge.cpp: base, root, log(), liveObject(),
// LocalStateBinding, localWeaponBindings. Game thread only; no locking.
static LocalNativeCopy localAimStepStartCopy;
static const uintptr_t AimViewTableRva=0x76b3d30,AimStepStartRva=0x3454df0,AimInterpolateRva=0x34557f0;
// Where the class getter the routine calls for the copy (image+0x381d610) keeps its result.
static const uintptr_t AimCopyClassGetterRva=0x381d610,AimCopyClassRva=0x8e59be0;
static uintptr_t aimPresentationTable[1+LocalAimViewTableSlots]={};
static LocalStateBinding aimPresentationViews[16]={};
static unsigned aimPresentationViewCount=0;
static LocalStateBinding aimPresentationPlayer={};
static bool aimPresentationWanted=false;
static char aimPresentationLast[200]={};
// LocalAimTrace.h: its call counting may sit on top of one component's table.
// Then the table underneath is the one this file reads and changes.
static uintptr_t* aimTraceTableBelow(uintptr_t view);
static void aimTraceSetTableBelow(uintptr_t* table);

// One line per change, not one per refresh.
static void aimPresentationReport(const char* format,...){
 char line[200];va_list arguments;va_start(arguments,format);vsnprintf(line,sizeof(line),format,arguments);va_end(arguments);
 if(!strcmp(line,aimPresentationLast))return;
 strcpy(aimPresentationLast,line);log("%s",line);
}
// Reads sit in functions that are never inlined and the guard is around the call:
// with this compiler a faulting read written directly inside __try was not caught
// in the aim trace's offline harness (aim-cause-details.txt, section 5).
__declspec(noinline) static uintptr_t* aimViewTableRaw(uintptr_t view){return *reinterpret_cast<uintptr_t**>(view+0xb8);}
__declspec(noinline) static void aimViewSetTableRaw(uintptr_t view,uintptr_t* table){*reinterpret_cast<uintptr_t**>(view+0xb8)=table;}
static uintptr_t* aimViewTable(uintptr_t view){
 if(uintptr_t* below=aimTraceTableBelow(view))return below;
 __try{return aimViewTableRaw(view);}__except(EXCEPTION_EXECUTE_HANDLER){return nullptr;}
}
static bool aimViewSetTable(uintptr_t view,uintptr_t* table){
 if(aimTraceTableBelow(view)){aimTraceSetTableBelow(table);return true;}
 __try{aimViewSetTableRaw(view,table);return true;}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
// The verified copy and the table. Returns why they could not be made.
__declspec(noinline) static const char* aimPresentationPrepareRaw(){
 const auto table=reinterpret_cast<uintptr_t*>(base+AimViewTableRva);
 if(table[0x30/8]!=base+AimStepStartRva||table[0x40/8]!=base+AimInterpolateRva)return "the game's view-state table is not the one read from the image";
 // image+0x381d61f: mov rax,[rip+0x563c5ba]; test rax,rax; jne (return it).
 const unsigned char getter[]={0x48,0x8b,0x05,0xba,0xc5,0x63,0x05,0x48,0x85,0xc0,0x0f,0x85};
 if(memcmp(reinterpret_cast<void*>(base+AimCopyClassGetterRva+0xf),getter,sizeof(getter)))return "the copy's class getter is not the one read from the image";
 if(!localAimStepStartCopy.create(base,LocalAimStepStartSpec))return "the step-start copy failed its hash, guard-byte, relocation or unwind check";
 memcpy(aimPresentationTable,table-1,sizeof(aimPresentationTable));
 aimPresentationTable[1+0x30/8]=localAimStepStartCopy.address();
 return nullptr;
}
static const char* aimPresentationPrepare(){
 if(localAimStepStartCopy.address()&&aimPresentationTable[1+0x30/8]==localAimStepStartCopy.address())return nullptr;
 __try{return aimPresentationPrepareRaw();}__except(EXCEPTION_EXECUTE_HANDLER){return "reading the game's view-state table faulted";}
}
__declspec(noinline) static uintptr_t aimPresentationPlayerStateRaw(uintptr_t pawn,unsigned& index){
 const uintptr_t state=*reinterpret_cast<uintptr_t*>(pawn+0x2c8);
 if(state)index=*reinterpret_cast<unsigned*>(state+8);
 return state;
}
__declspec(noinline) static bool aimPresentationLocalBodyRaw(uintptr_t pawn,uintptr_t state){
 if(!liveObject(pawn,*reinterpret_cast<unsigned*>(pawn+8)))return false;
 if(*reinterpret_cast<uintptr_t*>(pawn+0x2c8)==state)return true;
 const uintptr_t avatar=*reinterpret_cast<uintptr_t*>(pawn+0xc50);
 return avatar&&*reinterpret_cast<uintptr_t*>(avatar+0x100)==state;
}
__declspec(noinline) static uintptr_t aimPresentationWeaponOwnerRaw(uintptr_t weapon){return *reinterpret_cast<uintptr_t*>(weapon+0x370);}
// One body's component, or the reason it is left alone.
__declspec(noinline) static const char* aimPresentationViewRaw(uintptr_t pawn,uintptr_t& view,unsigned& viewIndex){
 view=*reinterpret_cast<uintptr_t*>(pawn+0x520);
 if(!view)return "a body has no view-state component";
 viewIndex=*reinterpret_cast<unsigned*>(view+8);
 if(!liveObject(view,viewIndex))return "a body's view-state component is not a live object";
 // The routine takes its pawn from interface-0x10 (0x3454dfa) and its holder from interface+0x30 (0x3454e4b).
 if(*reinterpret_cast<uintptr_t*>(view+0xa8)!=pawn)return "a view-state component is owned by another object";
 const uintptr_t holder=*reinterpret_cast<uintptr_t*>(view+0xe8);
 if(!holder||!*reinterpret_cast<uintptr_t*>(holder+0x118))return "a view-state component has no state holder with values";
 const uintptr_t copy=*reinterpret_cast<uintptr_t*>(holder+0x38);
 // Without a copy the routine falls back to the holder (0x3454e80) and the
 // change would do nothing; the component waits for the next refresh.
 if(!copy)return "a view-state component has no presentation copy yet";
 // With the jump gone the routine reads the copy as it does on a client
 // (0x3454e79..eb3): it asks for the getter's class and then reads
 // [copy+0x118]+8, the same reads the per-frame routine makes (0x3455b34..90).
 // A copy of another class leaves it with a null pointer there (0x3454ea5),
 // so such a component keeps the game's table. Checked here once, at install.
 const uintptr_t wanted=*reinterpret_cast<uintptr_t*>(base+AimCopyClassRva),cls=*reinterpret_cast<uintptr_t*>(copy+0x18);
 if(!wanted||!cls)return "the presentation copy's class could not be read";
 const int depth=*reinterpret_cast<int*>(wanted+0x40);
 if(depth<0||depth>*reinterpret_cast<int*>(cls+0x40)||(*reinterpret_cast<uintptr_t**>(cls+0x38))[depth]!=wanted+0x38)return "a presentation copy is not of the class the routine reads";
 if(!*reinterpret_cast<uintptr_t*>(copy+0x118))return "a presentation copy has no values";
 return nullptr;
}
static const char* aimPresentationInstallView(uintptr_t view,unsigned viewIndex){
 uintptr_t* current=aimViewTable(view);
 if(current!=aimPresentationTable+1&&current!=reinterpret_cast<uintptr_t*>(base+AimViewTableRva))return "a view-state component does not have the game's table";
 unsigned slot=aimPresentationViewCount;
 for(unsigned i=0;i<aimPresentationViewCount;i++)if(aimPresentationViews[i].object==view&&aimPresentationViews[i].index==viewIndex){slot=i;break;}
 if(slot==aimPresentationViewCount)for(unsigned i=0;i<aimPresentationViewCount;i++)if(!liveObject(aimPresentationViews[i].object,aimPresentationViews[i].index)){slot=i;break;}
 if(slot>=16)return "too many view-state components";
 if(current!=aimPresentationTable+1&&!aimViewSetTable(view,aimPresentationTable+1))return "writing a component's table pointer faulted";
 aimPresentationViews[slot]={view,viewIndex};if(slot==aimPresentationViewCount)aimPresentationViewCount++;
 return nullptr;
}
static unsigned aimPresentationInstalled(){
 unsigned installed=0;
 for(unsigned i=0;i<aimPresentationViewCount;i++){
  const auto& b=aimPresentationViews[i];
  if(liveObject(b.object,b.index)&&aimViewTable(b.object)==aimPresentationTable+1)installed++;
 }
 return installed;
}
// Puts the game's table back on every component that still has this one. A
// component that is gone is not touched. The copy stays mapped (LocalNativeCopy).
static unsigned removeAimPresentation(){
 unsigned restored=0;
 for(unsigned i=0;i<aimPresentationViewCount;i++){
  const auto& b=aimPresentationViews[i];
  if(liveObject(b.object,b.index)&&aimViewTable(b.object)==aimPresentationTable+1&&
     aimViewSetTable(b.object,reinterpret_cast<uintptr_t*>(base+AimViewTableRva)))restored++;
 }
 aimPresentationViewCount=0;
 return restored;
}
// Brings the local player's bodies up to date. `controlled` is the pawn a
// command looked up, or 0 from the periodic refresh, which then relies on the
// weapons' owners. Returns the number of components that have the copy.
__declspec(noinline) static unsigned refreshAimPresentation(uintptr_t controlled){
 if(!aimPresentationWanted)return 0;
 if(!liveObject(aimPresentationPlayer.object,aimPresentationPlayer.index)){
  aimPresentationWanted=false;removeAimPresentation();
  aimPresentationReport("Aim presentation: not installed: the local player state is gone");return 0;
 }
 if(const char* reason=aimPresentationPrepare()){
  // Not retried: a copy that fails verification fails it every time.
  aimPresentationWanted=false;removeAimPresentation();
  aimPresentationReport("Aim presentation: not installed: %s",reason);return 0;
 }
 uintptr_t bodies[8]={};unsigned bodyCount=0;
 if(controlled)bodies[bodyCount++]=controlled;
 for(unsigned i=0;i<localWeaponBindingCount&&bodyCount<8;i++){
  const auto& w=localWeaponBindings[i];
  if(!liveObject(w.object,w.index))continue;
  uintptr_t owner=0;
  __try{owner=aimPresentationWeaponOwnerRaw(w.object);}__except(EXCEPTION_EXECUTE_HANDLER){owner=0;}
  bool seen=!owner;
  for(unsigned j=0;j<bodyCount;j++)if(bodies[j]==owner)seen=true;
  if(!seen)bodies[bodyCount++]=owner;
 }
 const char* leftAlone=nullptr;
 for(unsigned i=0;i<bodyCount;i++){
  bool local=false;uintptr_t view=0;unsigned viewIndex=0;const char* reason=nullptr;
  __try{local=aimPresentationLocalBodyRaw(bodies[i],aimPresentationPlayer.object);}__except(EXCEPTION_EXECUTE_HANDLER){local=false;}
  if(!local)continue;
  __try{reason=aimPresentationViewRaw(bodies[i],view,viewIndex);}__except(EXCEPTION_EXECUTE_HANDLER){reason="reading a body's view state faulted";}
  if(!reason)reason=aimPresentationInstallView(view,viewIndex);
  if(reason)leftAlone=reason;
 }
 const unsigned installed=aimPresentationInstalled();
 if(installed&&leftAlone)aimPresentationReport("Aim presentation: step-start copy installed components=%u; one left alone: %s",installed,leftAlone);
 else if(installed)aimPresentationReport("Aim presentation: step-start copy installed components=%u",installed);
 else aimPresentationReport("Aim presentation: not installed: %s",leftAlone?leftAlone:"no body of the local player has been found yet");
 return installed;
}
static bool aimPresentationOriginalChosen(){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/aim-presentation.txt",root);
 char choice[96]={};FILE* setting=fopen(path,"r");
 if(setting){fread(choice,1,sizeof(choice)-1,setting);fclose(setting);}
 return strstr(choice,"original")!=nullptr;
}
static bool aimPresentationAdoptPlayer(uintptr_t pawn){
 uintptr_t state=0;unsigned index=0;
 __try{state=aimPresentationPlayerStateRaw(pawn,index);}__except(EXCEPTION_EXECUTE_HANDLER){state=0;}
 if(!state||!liveObject(state,index))return false;
 aimPresentationPlayer={state,index};return true;
}
// Range setup, when the 'localpresentation' step is accepted: whose bodies, and which routine.
static void configureAimPresentation(uintptr_t pawn){
 aimPresentationLast[0]=0;
 if(aimPresentationOriginalChosen()){
  aimPresentationWanted=false;removeAimPresentation();
  aimPresentationReport("Aim presentation: original step-start routine kept (runtime/aim-presentation.txt)");return;
 }
 if(!aimPresentationAdoptPlayer(pawn)){aimPresentationWanted=false;aimPresentationReport("Aim presentation: not installed: the controlled body has no live player state");return;}
 aimPresentationWanted=true;
 refreshAimPresentation(pawn);
}
// `aimpresentation on|off` inside a running range. True when the request was carried out.
static bool setAimPresentation(bool on,uintptr_t pawn){
 aimPresentationLast[0]=0;
 if(!on){
  aimPresentationWanted=false;
  aimPresentationReport("Aim presentation: step-start copy removed components=%u (command); the game's routine is back",removeAimPresentation());
  return true;
 }
 if(!aimPresentationAdoptPlayer(pawn)){aimPresentationWanted=false;aimPresentationReport("Aim presentation: not installed: the controlled body has no live player state");return false;}
 aimPresentationWanted=true;
 return refreshAimPresentation(pawn)!=0;
}
// For removeNativeLocal(): the range is being left.
static void removeAimPresentationForRange(){
 const bool had=aimPresentationWanted||aimPresentationViewCount;
 aimPresentationWanted=false;
 const unsigned restored=removeAimPresentation();
 aimPresentationPlayer={};aimPresentationLast[0]=0;
 localAimStepStartCopy.release();
 if(had)log("Aim presentation: step-start copy removed components=%u",restored);
}
