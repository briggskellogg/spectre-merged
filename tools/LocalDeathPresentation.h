// Bridge v64: a body's visible death, by the client's own death routine.
// Compiled only at SPECTRE_PRESENTATION_BUILD>=64 (LocalRangeBridge.cpp includes it there).
//
// What it recovers. On the original game a dying body was shown by the client's
// death routine image+0x32d0720 (death montage chosen by hit direction, the pawn's
// OnPawnDeath broadcast, the Blueprint event OnDeathBP, the montage, the ragdoll),
// reached from the replicated death state (avatar callback image+0x3192d20, which
// returns at once for Role 3, i.e. always in standalone). The routine is also a
// reflected pawn function, `^AAYCfRBeJeIaocA1dGGufzG08` (thunk image+0x36c3f00,
// 0 bytes of parameters). tools/pending/presentation2/death-presentation.md.
//
// How. The range's lifecycle adapter (mod/restore-local-dummy-lifecycle.js) calls the
// dummy's OnDeathBP at the zero-health moment. Every event call of OnDeathBP on the
// dummy is turned by the engine's event call into a call of the dummy class's event
// graph with the override's entry offset as its one int parameter, and runs that
// event graph's +0x108 (image+0x3bbb3b8..0x3bbb3ce, 0x3bbb601..0x3bbb62d). This piece
// puts its doorbell there, while switched on. A ring for a qualifying dummy is
// remembered and the graph is not run then; on the bridge's next timer tick the
// pawn's own death function is called, which makes its own event call of OnDeathBP
// (image+0x32d0d02..0x32d0d53); that one passes through, so the respawn graph runs
// once, as it does today. Every other entry of the event graph passes through untouched.
//
// Stand-ins (the dedicated server's or the replication's part): the moment (the
// adapter's zero-health detection, deferred by one timer delivery, in place of the
// replicated death state) and the death context nobody fills in (direction 0).
//
// Off by default at every range setup; switched by `deathpresentation on|off|status`.
// Off is v63: nothing of this piece is installed, hooked or written.
// From v65 (SPECTRE_PRESENTATION_BUILD>=65) it is still off at the start of every range setup, and once the
// setup has completed the bridge's timer switches it on by the command's own routine, retrying a refusal that
// only says "not ready yet" (deathPresentationSetupTick, at the end). runtime/death-presentation.txt whose first
// word is "off" keeps it off. Whatever that attempt comes to, the range setup's result is not touched.
// Writes: the event-graph function object's +0x108 (heap, stored XOR 0xb7af68eb3ba6ff9c,
// by compare-exchange, put back by compare-exchange) and this bridge's own statics.
// Nothing is written into the game image.
static bool lifeRangeSettled();
static const uintptr_t DeathInterpreterRva=0x3bb9ad0;   // the script interpreter's entry (every Blueprint function's +0x108)
static const uintptr_t DeathThunkRva=0x36c3f00;         // thunk of the 12-character death function, jumps to 0x32d0720
static const uintptr_t DeathEventNameRva=0x8d339c0;     // FName the death routine looks up (0x32d0d02, 0x32d0d0f)
static const uintptr_t DeathFindFunctionRva=0x3bbb060;  // the engine's find-function-by-name through the object's class
static const uint64_t DeathEntryKey=0xb7af68eb3ba6ff9cull;
static const unsigned DeathOverrideFlags=0x8080800;     // MEASURED, runtime/dummy-death-native-v43a.json
static const unsigned DeathFunctionFlags=0x80401;       // READ, logs/native-symbols.tsv 3386
static const char* const DeathDummyClassName="BP_Spectre_Bot_ShootingRange_Dummy_C";
static const char* const DeathFunctionName="^AAYCfRBeJeIaocA1dGGufzG08";
struct DeathPending{uintptr_t pawn;unsigned index;ULONGLONG ringTick;long ring;};
static volatile LONG deathOn=0;
static bool deathInstalled=false;
static LocalStateBinding deathGraph={},deathOverride={},deathFunction={},deathClass={},deathPawnClass={},deathWorld={};
static uint32_t deathEntry=0;
static uintptr_t deathOriginalExec=0;     // decoded; set at the first install, never cleared
static DeathPending deathPending[8]={};
static unsigned deathPendingCount=0;
// Bodies that already got the death routine (review, 2026-11-29). The game runs the routine once per
// death: the avatar callback calls it only on the alive-to-dead change it caches at avatar+0x2f1
// (image+0x3192e07..0x3192e35, death-presentation.md V4). A later ring for such a body passes through
// (its graph runs at once, as in v63) instead of entering the routine a second time. An entry is dropped
// as soon as its body is no longer live or is pending kill, before its address or index can be reused.
static DeathPending deathDone[16]={};
static unsigned deathDoneCount=0;
static unsigned deathCallDepth=0;
static uintptr_t deathCallPawn=0;
static bool deathCallRang=false;
static unsigned deathRingLines=0;
static char deathReason[240]="off (off by default at every range setup)";
static volatile LONG deathRings=0,deathRemembered=0,deathPassedOff=0,deathPassedInside=0,deathPassedNotQualified=0,
 deathPassedRepeat=0,deathPassedFull=0,deathPassedThread=0,deathOtherEntries=0;
static long deathCalls=0,deathRoutineCalls=0,deathRoutineRang=0,deathBridgeEventCalls=0,deathPlainEventCalls=0,deathDropped=0,
 deathInstalls=0,deathRefusals=0,deathRemovals=0;
static void deathResetCounters(){
 deathRings=deathRemembered=deathPassedOff=deathPassedInside=deathPassedNotQualified=deathPassedRepeat=deathPassedFull=deathPassedThread=deathOtherEntries=0;
 deathCalls=deathRoutineCalls=deathRoutineRang=deathBridgeEventCalls=deathPlainEventCalls=deathDropped=deathInstalls=deathRefusals=deathRemovals=0;
 deathRingLines=0;
}
static void deathSetReason(const char* text){snprintf(deathReason,sizeof(deathReason),"%s",text);}
#if SPECTRE_PRESENTATION_BUILD>=65
// ---- v65: the attempt after a completed range setup (state; the attempt itself is at the end of this file)
// This header is included before the range lifecycle's state is declared (LocalRangeBridge.cpp), so nothing
// here can read or change lifeState, the setup's step results or runtime/range-lifecycle.json.
enum DeathSetupPhase{DeathSetupIdle,DeathSetupArmed,DeathSetupTrying,DeathSetupEnded};
static DeathSetupPhase deathSetupPhase=DeathSetupIdle;  // Idle: no completed setup in this range entry yet
static ULONGLONG deathSetupCompletedAt=0,deathSetupLastAttempt=0;
static unsigned deathSetupAttempts=0;
static bool deathSetupOptOut=false;                    // runtime/death-presentation.txt said "off" at this setup
static char deathSetupCommandWord[8]="";               // 'on' or 'off' sent in this range entry before the attempts began
static const char* deathSetupOutcome="none";
static char deathSetupLastRefusal[240]="";
static bool deathNotReady=false;                       // the last refusal of installDeathPresentation was of the "not ready" kind
static const ULONGLONG DeathSetupIntervalMs=1000,DeathSetupWindowMs=30000;
static bool deathSetupPending(){return deathSetupPhase==DeathSetupArmed||deathSetupPhase==DeathSetupTrying;}
static void deathSetupEnd(const char* outcome,const char* format,...){
 deathSetupPhase=DeathSetupEnded;deathSetupOutcome=outcome;
 char text[400];va_list args;va_start(args,format);vsnprintf(text,sizeof(text),format,args);va_end(args);
 log("Death presentation at range setup: %s",text);
}
// From lifeRunSetup, after the range has become settled and its state is written: two stores and nothing else.
static void deathPresentationSetupCompleted(ULONGLONG now){deathSetupCompletedAt=now;deathSetupPhase=DeathSetupArmed;}
// The commands 'on' and 'off' end this range entry's attempts, also ones that have not begun yet.
static void deathSetupCommand(const char* word){
 if(deathSetupPending())deathSetupEnd("command","attempts ended by the command 'deathpresentation %s' after %u attempts",word,deathSetupAttempts);
 else if(deathSetupPhase==DeathSetupIdle)snprintf(deathSetupCommandWord,sizeof(deathSetupCommandWord),"%s",word);
}
// A removal (the range left, its native setup removed, a new range entry, an exception) ends them with its reason.
static void deathSetupRemoved(const char* why){
 if(deathSetupPending())deathSetupEnd("ended","off: %s after %u attempts",why,deathSetupAttempts);
}
static void deathSetupNewRange(){
 deathSetupPhase=DeathSetupIdle;deathSetupCompletedAt=deathSetupLastAttempt=0;deathSetupAttempts=0;deathSetupOptOut=false;
 deathSetupCommandWord[0]=0;deathSetupOutcome="none";deathSetupLastRefusal[0]=0;deathNotReady=false;
}
// The proof's refusals that say "not ready yet": the dummy's three pointers the death routine reads untested.
static bool deathPointerNullReason(const char* why){
 return why&&(!strcmp(why,"pawn+0xc50 (its avatar state) is null")||!strcmp(why,"its avatar state's +0x6d8 (the state holder) is null")||!strcmp(why,"pawn+0x518 is null"));
}
#endif
// UStruct::IsChildOf as the image does it (0x3bbb5d9..0x3bbb5f1): the parent's depth at
// +0x40, the child's chain of struct bases at +0x38, chain[depth] == parent+0x38.
static bool deathIsChildOf(uintptr_t cls,uintptr_t parent){
 if(!cls||!parent)return false;
 const int depth=*reinterpret_cast<int*>(parent+0x40);
 if(depth<0||depth>*reinterpret_cast<int*>(cls+0x40))return false;
 const uintptr_t* chain=*reinterpret_cast<uintptr_t**>(cls+0x38);
 return chain&&chain[depth]==parent+0x38;
}
static uintptr_t deathDecoded(uintptr_t function){return static_cast<uintptr_t>(*reinterpret_cast<uint64_t*>(function+0x108)^DeathEntryKey);}
static const char* deathValueText(uintptr_t value,char* text,size_t capacity){
 if(value>=base&&value<base+0x96ae000)snprintf(text,capacity,"game+%llx",(unsigned long long)(value-base));
 else snprintf(text,capacity,"%llx",(unsigned long long)value);
 return text;
}
__declspec(noinline) static const char* deathQualifiesRaw(uintptr_t pawn){
 if(!pawn)return "no object";
 const unsigned index=*reinterpret_cast<unsigned*>(pawn+8);
 if(!liveObject(pawn,index))return "the object is not a live object";
 // The engine's event call skips an object whose item has flag bit 29 (image+0x3bbb359..0x3bbb361).
 if(objectItemFlags(index)&(1u<<29))return "the object is pending kill";
 if(*reinterpret_cast<unsigned*>(pawn+0x28)&0x10)return "the object is a default object";
 if(!liveObject(deathClass.object,deathClass.index)||!liveObject(deathPawnClass.object,deathPawnClass.index))return "the dummy's class or SpectrePlayerPawn is no longer a live object";
 const uintptr_t cls=*reinterpret_cast<uintptr_t*>(pawn+0x18);
 if(!deathIsChildOf(cls,deathClass.object))return "its class is not the dummy's class and does not derive from it";
 if(!deathIsChildOf(cls,deathPawnClass.object))return "it is not a SpectrePlayerPawn";
 // The death routine dereferences these three without a test (0x32d077e, 0x32d082a, 0x32d0949, 0x32d0950).
 const uintptr_t avatar=*reinterpret_cast<uintptr_t*>(pawn+0xc50);
 if(!avatar)return "pawn+0xc50 (its avatar state) is null";
 if(!*reinterpret_cast<uintptr_t*>(avatar+0x6d8))return "its avatar state's +0x6d8 (the state holder) is null";
 if(!*reinterpret_cast<uintptr_t*>(pawn+0x518))return "pawn+0x518 is null";
 if(!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex))return "the local player's state is not known";
 if(*reinterpret_cast<uintptr_t*>(pawn+0x2c8)==localWeaponPlayerState||*reinterpret_cast<uintptr_t*>(avatar+0x100)==localWeaponPlayerState)return "it is one of the local player's own bodies";
 if(!liveObject(deathWorld.object,deathWorld.index))return "the range world is not live";
 const uintptr_t world=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(pawn))[0x170/8])(pawn);
 if(world!=deathWorld.object)return "it is not in the range world";
 return nullptr;
}
static const char* deathQualifies(uintptr_t pawn){
 __try{return deathQualifiesRaw(pawn);}__except(EXCEPTION_EXECUTE_HANDLER){return "reading it faulted";}
}
// Guarded reads sit in functions that are never inlined, the guard around the call: with this
// compiler a faulting read written directly inside __try is not caught (LocalAimPresentation.h 59-61).
__declspec(noinline) static unsigned deathIndexRaw(uintptr_t object){return *reinterpret_cast<unsigned*>(object+8);}
__declspec(noinline) static bool deathFrameRaw(uintptr_t frame,uintptr_t& node,uint32_t& entry){
 node=*reinterpret_cast<uintptr_t*>(frame+0x10);                 // the frame's node: the replaced function
 const uintptr_t locals=*reinterpret_cast<uintptr_t*>(frame+0x28); // the frame's locals: the parameters copied in
 if(!locals)return false;
 entry=*reinterpret_cast<uint32_t*>(locals);
 return true;
}
static void deathRingLog(long ring,uintptr_t pawn,uint32_t entry,const char* outcome,const char* detail){
 if(GetCurrentThreadId()!=windowThread||deathRingLines>=64)return;
 deathRingLines++;
 unsigned index=0;__try{index=deathIndexRaw(pawn);}__except(EXCEPTION_EXECUTE_HANDLER){index=0xffffffffu;}
 log("Death presentation ring %ld: pawn=%llx index=%u entry=%#x outcome=%s%s",ring,(unsigned long long)pawn,index,entry,outcome,detail?detail:"");
}
// The decision. true: remembered, the graph is not run now. false: the original exec runs.
__declspec(noinline) static bool deathPresentationRing(uintptr_t object,uintptr_t frame){
 uintptr_t node=0;uint32_t entry=0;
 __try{if(!deathFrameRaw(frame,node,entry))node=0;}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
 if(!node||node!=deathGraph.object||entry!=deathEntry){InterlockedIncrement(&deathOtherEntries);return false;}
 const long ring=InterlockedIncrement(&deathRings);
 if(!deathOn){InterlockedIncrement(&deathPassedOff);deathRingLog(ring,object,entry,"passed: the piece is off",nullptr);return false;}
 if(GetCurrentThreadId()!=windowThread){InterlockedIncrement(&deathPassedThread);return false;}
 if(deathCallDepth){
  if(object==deathCallPawn)deathCallRang=true;
  InterlockedIncrement(&deathPassedInside);
  deathRingLog(ring,object,entry,"passed: inside the bridge's death call",object==deathCallPawn?nullptr:" (another pawn)");
  return false;
 }
 if(const char* why=deathQualifies(object)){
  InterlockedIncrement(&deathPassedNotQualified);
  char detail[160];snprintf(detail,sizeof(detail)," (%s)",why);
  deathRingLog(ring,object,entry,"passed: the body does not qualify",detail);
  return false;
 }
 const unsigned index=*reinterpret_cast<unsigned*>(object+8);
 for(unsigned i=0;i<deathPendingCount;i++)if(deathPending[i].pawn==object&&deathPending[i].index==index){
  InterlockedIncrement(&deathPassedRepeat);
  deathRingLog(ring,object,entry,"passed: already pending (the graph runs now, as before)",nullptr);
  return false;
 }
 for(unsigned i=0;i<deathDoneCount;i++)if(deathDone[i].pawn==object&&deathDone[i].index==index){
  InterlockedIncrement(&deathPassedRepeat);
  deathRingLog(ring,object,entry,"passed: the death routine already ran for this body (the graph runs now, as before)",nullptr);
  return false;
 }
 if(deathPendingCount>=8){InterlockedIncrement(&deathPassedFull);deathRingLog(ring,object,entry,"passed: 8 deaths already pending",nullptr);return false;}
 deathPending[deathPendingCount++]={object,index,GetTickCount64(),ring};
 InterlockedIncrement(&deathRemembered);
 deathRingLog(ring,object,entry,"remembered for the next timer tick (the graph does not run now)",nullptr);
 return true;
}
using DeathExecFn=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
// The engine's signature: (object, frame, result) (image+0x3bbb601..0x3bbb62d).
static void __fastcall deathPresentationDoorbell(uintptr_t object,uintptr_t frame,uintptr_t result){
 if(deathPresentationRing(object,frame))return;
 const uintptr_t exec=deathOriginalExec?deathOriginalExec:base+DeathInterpreterRva;
 reinterpret_cast<DeathExecFn>(exec)(object,frame,result);
}
__declspec(noinline) static bool deathDoorbellInPlaceRaw(){
 return liveObject(deathGraph.object,deathGraph.index)&&deathDecoded(deathGraph.object)==reinterpret_cast<uintptr_t>(deathPresentationDoorbell);
}
static bool deathDoorbellInPlace(){__try{return deathDoorbellInPlaceRaw();}__except(EXCEPTION_EXECUTE_HANDLER){return false;}}
// The override's own event call (what the adapter makes today), with the inside mark,
// so that the doorbell passes it through.
static bool deathEventCall(uintptr_t pawn){
 deathCallPawn=pawn;deathCallRang=false;deathCallDepth++;
 const bool ok=invoke(pawn,deathOverride.object,nullptr,0);
 deathCallDepth--;deathCallPawn=0;
 return ok;
}
static void deathCallLog(long call,const DeathPending& p,const char* outcome){
 log("Death presentation call %ld: ring=%ld pawn=%llx index=%u delay=%llu ms outcome=%s",call,p.ring,(unsigned long long)p.pawn,p.index,
     (unsigned long long)(GetTickCount64()-p.ringTick),outcome);
}
__declspec(noinline) static bool deathPendingLiveRaw(uintptr_t pawn,unsigned index){return liveObject(pawn,index)&&!(objectItemFlags(index)&(1u<<29));}
static bool deathPendingLive(const DeathPending& p){__try{return deathPendingLiveRaw(p.pawn,p.index);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}}
// A pending death that cannot get the death routine: the plain event call, so that no death is swallowed.
static void deathPlain(long call,const DeathPending& p,const char* why){
 char outcome[240];
 if(!deathPendingLive(p)){deathDropped++;deathCallLog(call,p,"dropped: the pawn is no longer live (its respawn graph did not run; no event call is made on nothing)");return;}
 if(!liveObject(deathOverride.object,deathOverride.index)){deathDropped++;deathCallLog(call,p,"dropped: the OnDeathBP override is no longer a live object (no event call could be made)");return;}
 const bool ok=deathEventCall(p.pawn);
 deathPlainEventCalls++;
 snprintf(outcome,sizeof(outcome),"plain event call (%s): call=%d graph entered=%s",why,ok,deathCallRang?"yes":"not seen");
 deathCallLog(call,p,outcome);
}
static void deathDeferred(long call,const DeathPending& p){
 if(!deathPendingLive(p)){deathDropped++;deathCallLog(call,p,"dropped: the pawn is no longer live (its respawn graph did not run; no event call is made on nothing)");return;}
 if(!deathDoorbellInPlace()){deathPlain(call,p,"the doorbell is no longer on the event graph");return;}
 if(!liveObject(deathFunction.object,deathFunction.index)){deathPlain(call,p,"the death function is no longer a live object");return;}
 if(const char* why=deathQualifies(p.pawn)){char text[200];snprintf(text,sizeof(text),"the body no longer qualifies: %s",why);deathPlain(call,p,text);return;}
 deathCallPawn=p.pawn;deathCallRang=false;deathCallDepth++;
 const bool ran=invoke(p.pawn,deathFunction.object,nullptr,0);
 deathCallDepth--;
 deathRoutineCalls++;
 if(deathDoneCount<16)deathDone[deathDoneCount++]={p.pawn,p.index,p.ringTick,p.ring};
 else{memmove(deathDone,deathDone+1,sizeof(DeathPending)*15);deathDone[15]={p.pawn,p.index,p.ringTick,p.ring};}
 char outcome[240];
 if(deathCallRang){
  deathRoutineRang++;
  snprintf(outcome,sizeof(outcome),ran?"the death routine ran and made the event call (the graph ran once, inside it)":
           "the death routine faulted after its event call (the graph ran once, inside it)");
 }else{
  const bool made=deathEventCall(p.pawn);
  deathBridgeEventCalls++;
  snprintf(outcome,sizeof(outcome),"the death routine %s without the event call; the bridge made it: call=%d graph entered=%s",
           ran?"returned":"faulted",made,deathCallRang?"yes":"not seen");
 }
 deathCallPawn=0;
 deathCallLog(call,p,outcome);
}
static void deathTakePending(DeathPending* out,unsigned& n){n=deathPendingCount;memcpy(out,deathPending,sizeof(DeathPending)*n);deathPendingCount=0;}
// The interpreter back by compare-exchange, only where the doorbell is still there.
// 0: the event graph is no longer live; 1: put back; 2: another value is there (left).
__declspec(noinline) static int deathPutBackRaw(LONG64& before){
 if(!liveObject(deathGraph.object,deathGraph.index))return 0;
 const LONG64 mine=static_cast<LONG64>(reinterpret_cast<uintptr_t>(deathPresentationDoorbell)^DeathEntryKey);
 const LONG64 game=static_cast<LONG64>(deathOriginalExec^DeathEntryKey);
 before=InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(deathGraph.object+0x108),game,mine);
 return before==mine?1:2;
}
// Range left, switched off, a new range entry. Pending deaths get the plain event call first.
static void removeDeathPresentation(const char* why){
#if SPECTRE_PRESENTATION_BUILD>=65
 deathSetupRemoved(why);
#endif
 if(deathPendingCount){
  DeathPending work[8];unsigned n=0;deathTakePending(work,n);
  for(unsigned i=0;i<n;i++){char text[160];snprintf(text,sizeof(text),"%s with the death pending",why);deathPlain(++deathCalls,work[i],text);}
 }
 InterlockedExchange(&deathOn,0);
 if(!deathInstalled)return;
 deathInstalled=false;deathRemovals++;
 char now[40];int outcome=0;LONG64 before=0;
 __try{outcome=deathPutBackRaw(before);}__except(EXCEPTION_EXECUTE_HANDLER){outcome=3;}
 if(outcome==0)log("Death presentation removal (%s): not put back: the event graph %llx is no longer a live object",why,(unsigned long long)deathGraph.object);
 else if(outcome==1)log("Death presentation removal (%s): event graph %llx +0x108 put back to %s",why,(unsigned long long)deathGraph.object,deathValueText(deathOriginalExec,now,sizeof(now)));
 else if(outcome==2)log("Death presentation removal (%s): not put back: event graph %llx +0x108 holds %s, not this bridge's doorbell; left as it is",why,(unsigned long long)deathGraph.object,
          deathValueText(static_cast<uintptr_t>(before)^DeathEntryKey,now,sizeof(now)));
 else log("Death presentation removal (%s): reading the event graph faulted",why);
 snprintf(deathReason,sizeof(deathReason),"off (%s)",why);
}
// DllMain at process exit: no game code is called and nothing is logged.
static void deathPresentationProcessExit(){
 InterlockedExchange(&deathOn,0);deathPendingCount=0;
 if(!deathInstalled)return;
 deathInstalled=false;
 LONG64 before=0;
 __try{deathPutBackRaw(before);}__except(EXCEPTION_EXECUTE_HANDLER){}
}
// Bodies that got the routine and are now gone or pending kill leave the list.
static void deathPruneDone(){
 for(unsigned i=0;i<deathDoneCount;)if(deathPendingLive(deathDone[i]))i++;else deathDone[i]=deathDone[--deathDoneCount];
}
// The bridge's timer, game window thread.
static void deathPresentationTick(bool settled){
 if(!deathInstalled&&!deathPendingCount)return;
 if(GetCurrentThreadId()!=windowThread)return;
 if(!settled){removeDeathPresentation("the range is no longer settled");return;}
 deathPruneDone();
 if(!deathPendingCount)return;
 DeathPending work[8];unsigned n=0;deathTakePending(work,n);
 for(unsigned i=0;i<n;i++)deathDeferred(++deathCalls,work[i]);
}
// From lifeBegin: every range entry starts with the piece off and the counters at 0.
static void deathPresentationNewRange(){
 removeDeathPresentation("a new range entry");
 deathDoneCount=0;
 deathResetCounters();
 deathSetReason("off (off by default at every range setup)");
#if SPECTRE_PRESENTATION_BUILD>=65
 // The attempt comes only after this entry's setup has completed (deathPresentationSetupCompleted).
 deathSetupNewRange();
#endif
}
// ---- the proof and the install (command `deathpresentation on`)
static unsigned deathDifferences=0;
static void deathDiffers(const char* format,...){
 char text[300];va_list args;va_start(args,format);vsnprintf(text,sizeof(text),format,args);va_end(args);
 log("Death presentation proof differs: %s",text);
 if(!deathDifferences++)snprintf(deathReason,sizeof(deathReason),"refused: %s",text);
}
static bool deathNameText(uintptr_t fname,char* output,int capacity){
 output[0]=0;
 __try{return nameAt(fname,output,capacity);}__except(EXCEPTION_EXECUTE_HANDLER){output[0]=0;return false;}
}
__declspec(noinline) static uintptr_t deathWorldOfRaw(uintptr_t actor){return reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(actor))[0x170/8])(actor);}
static uintptr_t deathWorldOf(uintptr_t actor){__try{return deathWorldOfRaw(actor);}__except(EXCEPTION_EXECUTE_HANDLER){return 0;}}
static uintptr_t deathFindFunction(uintptr_t object,const unsigned char* name){
 __try{return reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t,const void*)>(base+DeathFindFunctionRva)(object,name);}
 __except(EXCEPTION_EXECUTE_HANDLER){return 0;}
}
struct DeathScan{
 uintptr_t dummies[16];unsigned dummyCount;
 uintptr_t onDeath[16];unsigned onDeathCount;
 uintptr_t deathFns[4];unsigned deathFnCount;
 uintptr_t pawnClasses[4];unsigned pawnClassCount;
 unsigned unreadable;
};
__declspec(noinline) static void deathScanOneRaw(DeathScan& s,unsigned i){
 const size_t prefix=strlen(DeathDummyClassName);
 const uintptr_t o=objectAt(i);
 if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)return;
 char name[160];if(!safeName(o,name,sizeof(name)))return;
 // Dummies already pending kill (replaced ones wait for the collector's next purge) are left out here, so
 // that they cannot fill the 16 places before the live one is reached.
 if(!strncmp(name,DeathDummyClassName,prefix)&&name[prefix]=='_'&&!(*reinterpret_cast<unsigned*>(o+0x28)&0x10)){if(!(objectItemFlags(i)&(1u<<29))&&s.dummyCount<16)s.dummies[s.dummyCount++]=o;}
 else if(!strcmp(name,"OnDeathBP")){if(s.onDeathCount<16)s.onDeath[s.onDeathCount++]=o;}
 else if(!strcmp(name,DeathFunctionName)){if(s.deathFnCount<4)s.deathFns[s.deathFnCount++]=o;}
 else if(!strcmp(name,"SpectrePlayerPawn")){
  char cls[32];if(safeName(*reinterpret_cast<uintptr_t*>(o+0x18),cls,sizeof(cls))&&!strcmp(cls,"Class")&&s.pawnClassCount<4)s.pawnClasses[s.pawnClassCount++]=o;
 }
}
static void deathScanObjects(DeathScan& s){
 memset(&s,0,sizeof(s));
 for(unsigned i=0,n=objectCount();i<n&&n<2000000;i++){__try{deathScanOneRaw(s,i);}__except(EXCEPTION_EXECUTE_HANDLER){s.unreadable++;}}
}
__declspec(noinline) static bool deathClassNameRaw(uintptr_t object,char* name,int capacity){return safeName(*reinterpret_cast<uintptr_t*>(object+0x18),name,capacity);}
__declspec(noinline) static bool deathGraphReadRaw(uintptr_t graph,unsigned& flags,unsigned& parms,uintptr_t& outer,unsigned& script){
 if(!graph||!liveObject(graph,*reinterpret_cast<unsigned*>(graph+8)))return false;
 flags=*reinterpret_cast<unsigned*>(graph+0xe8);parms=*reinterpret_cast<unsigned short*>(graph+0xec);
 outer=*reinterpret_cast<uintptr_t*>(graph+0x20);script=*reinterpret_cast<unsigned*>(graph+0xc8);
 return true;
}
__declspec(noinline) static void deathPointersRaw(uintptr_t pawn,uintptr_t& avatar,uintptr_t& holder,uintptr_t& mesh){
 avatar=*reinterpret_cast<uintptr_t*>(pawn+0xc50);holder=avatar?*reinterpret_cast<uintptr_t*>(avatar+0x6d8):0;mesh=*reinterpret_cast<uintptr_t*>(pawn+0x518);
}
static bool installDeathPresentation(uintptr_t world){
 if(deathInstalled){log("Death presentation: already on");return true;}
 deathDifferences=0;
#if SPECTRE_PRESENTATION_BUILD>=65
 deathNotReady=false;
#endif
 char a[40],b[40],c[40];
 if(GetCurrentThreadId()!=windowThread)deathDiffers("not on the game window thread");
 if(!lifeRangeSettled())deathDiffers("the range is not settled (setup, leaving or no range)");
 if(!world||!liveObject(world,*reinterpret_cast<unsigned*>(world+8)))deathDiffers("the range world is not known");
 if(!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex))deathDiffers("the local player's state is not known (the range setup's restoreweapons step)");
 if(deathDifferences){deathRefusals++;log("Death presentation not installed: %u differences; nothing written, the piece stays off",deathDifferences);return false;}
 DeathScan s;deathScanObjects(s);
 // The live dummy: of the dummy's class by name, in the range world.
 uintptr_t dummy=0;unsigned inWorld=0;
 for(unsigned i=0;i<s.dummyCount;i++){
  char cls[96]={};
  bool named=false;__try{named=deathClassNameRaw(s.dummies[i],cls,sizeof(cls));}__except(EXCEPTION_EXECUTE_HANDLER){named=false;}
  if(!named)continue;
  if(strcmp(cls,DeathDummyClassName)||deathWorldOf(s.dummies[i])!=world)continue;
  if(!inWorld++)dummy=s.dummies[i];
 }
 if(!dummy){deathDiffers("no live %s in the range world (%u objects so named, %u unreadable)",DeathDummyClassName,s.dummyCount,s.unreadable);deathRefusals++;
#if SPECTRE_PRESENTATION_BUILD>=65
  // Not ready: the range's spawner may not have placed its dummy yet (every earlier check has passed).
  deathNotReady=deathDifferences==1;
#endif
  log("Death presentation not installed: %u differences; nothing written, the piece stays off",deathDifferences);return false;}
 const uintptr_t cls=*reinterpret_cast<uintptr_t*>(dummy+0x18);
 uintptr_t override_=0,nativeDecl=0,pawnClass=0,deathFn=0;unsigned overrides=0,pawnClasses=0,deathFns=0;
 for(unsigned i=0;i<s.pawnClassCount;i++)if(deathIsChildOf(cls,s.pawnClasses[i])){if(!pawnClasses++)pawnClass=s.pawnClasses[i];}
 for(unsigned i=0;i<s.onDeathCount;i++){
  const uintptr_t outer=*reinterpret_cast<uintptr_t*>(s.onDeath[i]+0x20);
  if(outer==cls){if(!overrides++)override_=s.onDeath[i];}
  else if(pawnClass&&outer==pawnClass)nativeDecl=s.onDeath[i];
 }
 for(unsigned i=0;i<s.deathFnCount;i++)if(pawnClass&&*reinterpret_cast<uintptr_t*>(s.deathFns[i]+0x20)==pawnClass){if(!deathFns++)deathFn=s.deathFns[i];}
 char clsName[96]={};safeName(cls,clsName,sizeof(clsName));
 if(pawnClasses!=1)deathDiffers("the dummy's class derives from %u classes named SpectrePlayerPawn (exactly 1 is required)",pawnClasses);
 if(overrides!=1)deathDiffers("%u OnDeathBP functions have the dummy's class as their outer (exactly 1 is required)",overrides);
 if(deathFns!=1)deathDiffers("%u functions %s have SpectrePlayerPawn as their outer (exactly 1 is required)",deathFns,DeathFunctionName);
 if(!override_||!deathFn||!pawnClass){deathRefusals++;log("Death presentation not installed: %u differences; nothing written, the piece stays off",deathDifferences);return false;}
 // The override: an event with no parameters whose event call is replaced by the event graph.
 const unsigned ovFlags=*reinterpret_cast<unsigned*>(override_+0xe8);
 const unsigned ovParms=*reinterpret_cast<unsigned short*>(override_+0xec);
 const uintptr_t ovOuter=*reinterpret_cast<uintptr_t*>(override_+0x20);
 const uintptr_t graph=*reinterpret_cast<uintptr_t*>(override_+0xf8);
 const uint32_t entry=*reinterpret_cast<uint32_t*>(override_+0x100);
 unsigned graphFlags=0,graphParms=0,graphScript=0;uintptr_t graphOuter=0;bool graphLive=false;
 __try{graphLive=deathGraphReadRaw(graph,graphFlags,graphParms,graphOuter,graphScript);}__except(EXCEPTION_EXECUTE_HANDLER){graphLive=false;}
 log("Death presentation proof: dummy=%llx class=%s (%llx) dummies in the range world=%u override=%llx flags=%#x parms=%u outer=%llx event-graph=%llx graph-flags=%#x graph-parms=%u graph-outer=%llx entry=%#x graph-script=%u",
     (unsigned long long)dummy,clsName,(unsigned long long)cls,inWorld,(unsigned long long)override_,ovFlags,ovParms,(unsigned long long)ovOuter,
     (unsigned long long)graph,graphFlags,graphParms,(unsigned long long)graphOuter,entry,graphScript);
 if(ovFlags!=DeathOverrideFlags)deathDiffers("the override's flags are %#x, not %#x",ovFlags,DeathOverrideFlags);
 if(ovParms!=0)deathDiffers("the override's parameter size is %u, not 0",ovParms);
 if(ovOuter!=cls)deathDiffers("the override's outer is not the dummy's class");
 if(!graphLive)deathDiffers("the override's +0xf8 is not a live function object");
 else if(graph>=base&&graph<base+0x96ae000)deathDiffers("the event graph %llx lies inside the game image",(unsigned long long)graph);
 else{
  if(graphOuter!=cls)deathDiffers("the event graph's outer is not the dummy's class");
  if(graphParms!=4)deathDiffers("the event graph's parameter size is %u, not 4 (one int, the entry offset)",graphParms);
  if(!entry||entry>=graphScript)deathDiffers("the entry offset %#x is not inside the event graph's %u bytes of script",entry,graphScript);
 }
 const uintptr_t interp=base+DeathInterpreterRva;
 const uintptr_t ovExec=deathDecoded(override_),graphExec=graphLive?deathDecoded(graph):0,declExec=nativeDecl?deathDecoded(nativeDecl):0;
 log("Death presentation proof: override +0x108=%s event-graph +0x108=%s native declaration=%llx +0x108=%s (the interpreter is game+%llx)",
     deathValueText(ovExec,a,sizeof(a)),deathValueText(graphExec,b,sizeof(b)),(unsigned long long)nativeDecl,nativeDecl?deathValueText(declExec,c,sizeof(c)):"none",(unsigned long long)DeathInterpreterRva);
 if(ovExec!=interp)deathDiffers("the override's +0x108 does not decode to the interpreter game+%llx",(unsigned long long)DeathInterpreterRva);
 if(graphLive&&graphExec!=interp)deathDiffers("the event graph's +0x108 does not decode to the interpreter game+%llx",(unsigned long long)DeathInterpreterRva);
 // The name the client death routine looks up, resolved the way the routine resolves it.
 unsigned char eventName[12];memcpy(eventName,reinterpret_cast<const void*>(base+DeathEventNameRva),sizeof(eventName));
 char eventText[96];if(!deathNameText(base+DeathEventNameRva,eventText,sizeof(eventText)))snprintf(eventText,sizeof(eventText),"(unreadable)");
 const uintptr_t found=deathFindFunction(dummy,eventName);
 char foundName[96]={};if(found)safeName(found,foundName,sizeof(foundName));
 log("Death presentation proof: the death routine's name at game+%llx is %s and resolves on the dummy's class to %llx (%s)",
     (unsigned long long)DeathEventNameRva,eventText,(unsigned long long)found,found==override_?"the override":found?foundName:"nothing");
 if(found!=override_)deathDiffers("the death routine's name does not resolve on the dummy's class to the override (it resolves to %llx)",(unsigned long long)found);
 const unsigned fnFlags=*reinterpret_cast<unsigned*>(deathFn+0xe8);
 const unsigned fnParms=*reinterpret_cast<unsigned short*>(deathFn+0xec);
 const uintptr_t fnGraph=*reinterpret_cast<uintptr_t*>(deathFn+0xf8);
 const uintptr_t fnExec=deathDecoded(deathFn);
 uintptr_t avatar=0,holder=0,mesh=0;
 __try{deathPointersRaw(dummy,avatar,holder,mesh);}__except(EXCEPTION_EXECUTE_HANDLER){avatar=holder=mesh=0;}
 log("Death presentation proof: death function=%llx outer=%llx (SpectrePlayerPawn) flags=%#x parms=%u +0xf8=%llx +0x108=%s; dummy +0xc50=%llx avatar +0x6d8=%llx +0x518=%llx",
     (unsigned long long)deathFn,(unsigned long long)pawnClass,fnFlags,fnParms,(unsigned long long)fnGraph,deathValueText(fnExec,a,sizeof(a)),
     (unsigned long long)avatar,(unsigned long long)holder,(unsigned long long)mesh);
 if(fnExec!=base+DeathThunkRva)deathDiffers("the death function's +0x108 does not decode to game+%llx",(unsigned long long)DeathThunkRva);
 if(fnParms!=0)deathDiffers("the death function's parameter size is %u, not 0",fnParms);
 if(fnGraph!=0)deathDiffers("the death function's +0xf8 is not 0");
 if(fnFlags!=DeathFunctionFlags)deathDiffers("the death function's flags are %#x, not %#x",fnFlags,DeathFunctionFlags);
 if(!deathDifferences){
  // The live dummy itself must qualify, or the piece could never act.
  deathClass={cls,*reinterpret_cast<unsigned*>(cls+8)};deathPawnClass={pawnClass,*reinterpret_cast<unsigned*>(pawnClass+8)};
  deathWorld={world,*reinterpret_cast<unsigned*>(world+8)};
  if(const char* why=deathQualifies(dummy)){
   deathDiffers("the live dummy does not qualify: %s",why);
#if SPECTRE_PRESENTATION_BUILD>=65
   // Not ready: one of the three pointers the death routine reads untested is not set yet (the only difference).
   deathNotReady=deathDifferences==1&&deathPointerNullReason(why);
#endif
  }
 }
 if(deathDifferences){
  deathRefusals++;
  log("Death presentation not installed: %u differences; nothing written, the piece stays off",deathDifferences);
  return false;
 }
 deathGraph={graph,*reinterpret_cast<unsigned*>(graph+8)};deathOverride={override_,*reinterpret_cast<unsigned*>(override_+8)};
 deathFunction={deathFn,*reinterpret_cast<unsigned*>(deathFn+8)};deathEntry=entry;deathOriginalExec=interp;
 deathPendingCount=0;deathRingLines=0;
 // The command never runs inside a death call (both come from the timer, which does not re-enter), so a
 // depth left over by an exception in an earlier tick is cleared here rather than passing every later ring.
 deathCallDepth=0;deathCallPawn=0;deathCallRang=false;
 deathPruneDone();
 InterlockedExchange(&deathOn,1);
 const LONG64 mine=static_cast<LONG64>(reinterpret_cast<uintptr_t>(deathPresentationDoorbell)^DeathEntryKey);
 const LONG64 game=static_cast<LONG64>(interp^DeathEntryKey);
 const LONG64 before=InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(graph+0x108),mine,game);
 if(before!=game){
  InterlockedExchange(&deathOn,0);deathDifferences=0;
  deathDiffers("the event graph's +0x108 changed before it was replaced (now %s)",deathValueText(static_cast<uintptr_t>(before)^DeathEntryKey,a,sizeof(a)));
  deathRefusals++;
  log("Death presentation not installed: %u differences; nothing written, the piece stays off",deathDifferences);
  return false;
 }
 deathInstalled=true;deathInstalls++;
 deathSetReason("on");
 log("Death presentation installed: event graph %llx +0x108 now this bridge's doorbell %llx (was game+%llx), entry %#x, dummy class %s",
     (unsigned long long)graph,(unsigned long long)reinterpret_cast<uintptr_t>(deathPresentationDoorbell),(unsigned long long)DeathInterpreterRva,entry,clsName);
 return true;
}
static void deathPresentationStatus(){
#if SPECTRE_PRESENTATION_BUILD>=65
 // v65: three fields for the attempt after the range setup, after the v64 counts and before the reason.
 log("Death presentation status: on=%ld installed=%d pending=%u rings=%ld remembered=%ld passed-off=%ld passed-inside=%ld passed-not-qualified=%ld passed-repeat=%ld passed-full=%ld passed-other-thread=%ld other-entries=%ld calls=%ld routine-calls=%ld routine-rang=%ld bridge-event-calls=%ld plain-event-calls=%ld dropped=%ld installs=%ld refusals=%ld removals=%ld setup-attempts=%u setup-outcome=%s setup-opt-out=%d; reason: %s",
     (long)deathOn,deathInstalled?1:0,deathPendingCount,(long)deathRings,(long)deathRemembered,(long)deathPassedOff,(long)deathPassedInside,(long)deathPassedNotQualified,
     (long)deathPassedRepeat,(long)deathPassedFull,(long)deathPassedThread,(long)deathOtherEntries,deathCalls,deathRoutineCalls,deathRoutineRang,
     deathBridgeEventCalls,deathPlainEventCalls,deathDropped,deathInstalls,deathRefusals,deathRemovals,
     deathSetupAttempts,deathSetupPending()?"pending":deathSetupOutcome,deathSetupOptOut?1:0,deathReason);
 return;
#endif
 log("Death presentation status: on=%ld installed=%d pending=%u rings=%ld remembered=%ld passed-off=%ld passed-inside=%ld passed-not-qualified=%ld passed-repeat=%ld passed-full=%ld passed-other-thread=%ld other-entries=%ld calls=%ld routine-calls=%ld routine-rang=%ld bridge-event-calls=%ld plain-event-calls=%ld dropped=%ld installs=%ld refusals=%ld removals=%ld; reason: %s",
     (long)deathOn,deathInstalled?1:0,deathPendingCount,(long)deathRings,(long)deathRemembered,(long)deathPassedOff,(long)deathPassedInside,(long)deathPassedNotQualified,
     (long)deathPassedRepeat,(long)deathPassedFull,(long)deathPassedThread,(long)deathOtherEntries,deathCalls,deathRoutineCalls,deathRoutineRang,
     deathBridgeEventCalls,deathPlainEventCalls,deathDropped,deathInstalls,deathRefusals,deathRemovals,deathReason);
}
// `deathpresentation on|off|status`; every form ends with the status line.
static bool deathPresentationCommand(const char* argument,uintptr_t world){
 while(*argument==' ')argument++;
 auto word=[&](const char* w){const size_t n=strlen(w);return !strncmp(argument,w,n)&&(argument[n]==0||argument[n]==' ');};
 bool ok=true;
 if(word("on")){
#if SPECTRE_PRESENTATION_BUILD>=65
  deathSetupCommand("on");
#endif
  ok=installDeathPresentation(world);
 }
 else if(word("off")){
#if SPECTRE_PRESENTATION_BUILD>=65
  deathSetupCommand("off");
#endif
  removeDeathPresentation("switched off");
 }
 else if(!word("status")){log("Death presentation: the command takes on, off or status");ok=false;}
 deathPresentationStatus();
 return ok;
}
#if SPECTRE_PRESENTATION_BUILD>=65
// ---- v65: switched on by itself after a completed range setup
// runtime/death-presentation.txt: only its first word is read, once per range setup. 0: no file;
// 1: the word is "off" (any case; after a UTF-8 or UTF-16 LE byte-order mark and white space); 2: another word.
__declspec(noinline) static int deathSetupChoiceRaw(){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/death-presentation.txt",root);
 FILE* file=fopen(path,"rb");if(!file)return 0;
 unsigned char raw[64]={};const size_t n=fread(raw,1,sizeof(raw),file);fclose(file);
 size_t i=0;bool wide=false;
 if(n>=3&&raw[0]==0xef&&raw[1]==0xbb&&raw[2]==0xbf)i=3;
 else if(n>=2&&raw[0]==0xff&&raw[1]==0xfe){i=2;wide=true;}
 char text[64]={};size_t used=0;
 for(;i<n&&used<sizeof(text)-1;i+=wide?2:1){if(wide&&(i+1>=n||raw[i+1]))break;text[used++]=static_cast<char>(raw[i]);}
 const char* p=text;while(*p==' '||*p=='\t'||*p=='\r'||*p=='\n')p++;
 const bool off=(p[0]|0x20)=='o'&&(p[1]|0x20)=='f'&&(p[2]|0x20)=='f'&&(p[3]==0||p[3]==' '||p[3]=='\t'||p[3]=='\r'||p[3]=='\n');
 return off?1:2;
}
// One timer delivery. Nothing happens unless this range entry's setup has completed and the attempts are not over:
// not during the setup (the phase is still Idle), not while leaving or at the menu (not settled: the attempts end).
__declspec(noinline) static void deathPresentationSetupTick(bool settled,ULONGLONG now,uintptr_t(*rangeWorld)()){
 if(!deathSetupPending())return;
 if(GetCurrentThreadId()!=windowThread)return;
 if(!settled){deathSetupRemoved("the range is no longer settled (leaving, or left)");return;}
 if(deathSetupPhase==DeathSetupArmed){
  // The first delivery after the setup: the command and the file decide whether there is any attempt.
  deathSetupPhase=DeathSetupTrying;
  if(deathSetupCommandWord[0]){deathSetupEnd("command","attempts ended by the command 'deathpresentation %s' after 0 attempts",deathSetupCommandWord);return;}
  const int choice=deathSetupChoiceRaw();
  if(choice==1){
   deathSetupOptOut=true;deathSetReason("off (switched off by runtime/death-presentation.txt)");
   deathSetupEnd("opt-out","off: switched off by runtime/death-presentation.txt");return;
  }
  if(choice==2)log("Death presentation at range setup: runtime/death-presentation.txt is there, but its first word is not \"off\"; it does not switch the piece off");
 }
 const ULONGLONG since=now-deathSetupCompletedAt;
 if(since>=DeathSetupWindowMs){
  if(deathSetupAttempts)deathSetupEnd("gave-up","off: still not ready %llu ms after the setup (%s) after %u attempts",(unsigned long long)since,deathSetupLastRefusal,deathSetupAttempts);
  else deathSetupEnd("gave-up","off: no timer delivery within %llu ms of the setup after 0 attempts",(unsigned long long)DeathSetupWindowMs);
  return;
 }
 if(deathSetupAttempts&&now-deathSetupLastAttempt<DeathSetupIntervalMs)return;
 deathSetupAttempts++;deathSetupLastAttempt=now;
 // The command's own routine, with the range world.
 const bool on=installDeathPresentation(rangeWorld());
 if(on){
  log("Death presentation at range setup: attempt %u, %llu ms after the setup: on",deathSetupAttempts,(unsigned long long)since);
  deathSetupEnd("on","on after %u attempts, %llu ms",deathSetupAttempts,(unsigned long long)since);
  return;
 }
 snprintf(deathSetupLastRefusal,sizeof(deathSetupLastRefusal),"%s",strncmp(deathReason,"refused: ",9)?deathReason:deathReason+9);
 if(deathNotReady){
  log("Death presentation at range setup: attempt %u, %llu ms after the setup: refused, not ready (%s); tried again in 1 s, until 30 s after the setup",
      deathSetupAttempts,(unsigned long long)since,deathSetupLastRefusal);
  return;
 }
 log("Death presentation at range setup: attempt %u, %llu ms after the setup: refused (%s); not a \"not ready\" refusal, so no further attempt",
     deathSetupAttempts,(unsigned long long)since,deathSetupLastRefusal);
 deathSetupEnd("refused","off: %s after %u attempts",deathSetupLastRefusal,deathSetupAttempts);
}
// The timer's call (LocalRangeBridge.cpp Timer, after the lifecycle). A fault ends the attempts and takes out
// whatever was installed; it is not passed on, so the lifecycle's own guard never sees it.
static void deathPresentationSetupTimer(bool settled,ULONGLONG now,uintptr_t(*rangeWorld)()){
 __try{deathPresentationSetupTick(settled,now,rangeWorld);}
 __except(EXCEPTION_EXECUTE_HANDLER){
  log("Death presentation at range setup: stopped after exception=%lx",GetExceptionCode());
  __try{removeDeathPresentation("after an exception in the attempt at range setup");}__except(EXCEPTION_EXECUTE_HANDLER){}
 }
}
#endif
