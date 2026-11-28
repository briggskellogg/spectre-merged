#pragma once
// DRAFT (not built into any bridge, not run in the game). Read-only diagnostic
// for unattended sessions, in the manner of LocalDiagnostics.h.
//
// `aimtrace [frames] [calls]`
//   Records the next <frames> rendered frames (default 600, at most 2000) and
//   writes logs/aim-trace.tsv, one row per rendered frame. A rendered frame is
//   one pass through localManagerTickRecorded (the bridge's per-frame entry to
//   the verified copy of the fixed-tick manager's tick, RVA 0x2270890); the row
//   is taken after that pass returns, so it shows what the frame left behind.
//
//   PART A (always): reads only. Nothing in the game is written.
//     manager      +0x2a8 the frame delta the tick measured itself and hands to
//                  the presentation phase when a group has +0xb8 or +0xb9
//                  (xmm12 at 0x2270b70..85), +0x1c8 step, +0x1cc accumulator,
//                  +0x1d8 remaining, +0x1e0 simulation frame, +0x204 / +0x218
//                  interpolation frame / remaining, +0xb80 authority.
//     view state   component = pawn+0x520: +0x1b4 (x), +0x1b8 (w), +0x1bc, +0xfc.
//     holder       component+0xe8: +0x31, +0x32, [[holder+0x118]+8];
//                  copy = holder+0x38: [[copy+0x118]+8].
//     gate holder  pawn+0xc10: +0x31, +0x32. The component's step-start routine
//                  (RVA 0x3454df0, table slot +0x30) returns without writing
//                  when this holder has +0x32 set (0x3454e35..45).
//     history      holder+0x78 (its +0x158 is the group; the group's +0x128
//                  points back to it): entry count +0x1e8, oldest and newest
//                  entry numbers, +0x1a4c requested, +0x1a50 applied,
//                  +0x220c..+0x220f.
//
//   PART B (only with the word `calls`): counts entries to the component's two
//     routines that write +0x1b4. This cannot be done by reading alone. It does
//     NOT patch game code: for the one traced component it replaces the
//     interface-table pointer at component+0xb8 (instance data; the game's
//     table is RVA 0x76b3d30) with a copy in which slot +0x30 (0x3454df0) and
//     slot +0x40 (0x34557f0) point at the two wrappers below. Each wrapper
//     calls the game's routine with the same arguments and records only. The
//     pointer is put back when the trace ends, when the pawn or component is
//     gone, and from aimTraceAbort(). This is the same technique the bridge
//     already uses for state machines (object+0x108) and the cue manager.
//     Columns filled by part B are -1 / nan without it.
//
// Uses from LocalRangeBridge.cpp: base, root, log(), liveObject().
// The tick and the command both run on the game thread; there is no locking.

struct AimTraceRow{
 double ms;unsigned tick;float deltaArgument;int tickType;unsigned fault;
 float managerDelta,step,accumulator,remaining,interpolationRemaining;int simulationFrame,interpolationFrame;int authority;
 float x,w,field1bc,fieldFc;unsigned fieldFcBits;
 int holderAuthority,holderLocal,copyPresent,gatePresent,gateAuthority,gateLocal,groupB8,groupB9,groupOwnsHistory;
 float holderProgress,copyProgress;
 int historyCount,historyOldest,historyNewest,historyRequested,historyApplied;unsigned historyFlags;
 int stepStartCalls,interpolateCalls,stepStartFrame,interpolateFrame;
 float stepStartStored,interpolateOldX,interpolateOldW,interpolateDelta,interpolatePercent;
};
struct AimTracePending{
 int stepStartCalls,interpolateCalls,stepStartFrame,interpolateFrame;
 float stepStartStored,interpolateOldX,interpolateOldW,interpolateDelta,interpolatePercent;
};
static const unsigned AimTraceMaxRows=2000;
static const uintptr_t AimTraceTableRva=0x76b3d30,AimTraceStepStartRva=0x3454df0,AimTraceInterpolateRva=0x34557f0;
static AimTraceRow aimTraceRows[AimTraceMaxRows];
static unsigned aimTraceWanted=0,aimTraceCount=0;
static uintptr_t aimTracePawn=0,aimTraceView=0;
static unsigned aimTracePawnIndex=0,aimTraceViewIndex=0;
static LARGE_INTEGER aimTraceStart={},aimTraceFrequency={};
static AimTracePending aimTracePending={};
// PART B state. Slot -1 is copied too, as the bridge does for its other tables.
static uintptr_t aimTraceTable[1+40]={};
static bool aimTraceHooked=false;

static void aimTraceResetPending(){
 memset(&aimTracePending,0,sizeof(aimTracePending));
 const float none=nanf("");
 aimTracePending.stepStartFrame=-1;aimTracePending.interpolateFrame=-1;
 aimTracePending.stepStartStored=none;aimTracePending.interpolateOldX=none;aimTracePending.interpolateOldW=none;
 aimTracePending.interpolateDelta=none;aimTracePending.interpolatePercent=none;
}

__declspec(noinline) static float aimTraceFloatRaw(uintptr_t address){return *reinterpret_cast<float*>(address);}
static float aimTraceFloat(uintptr_t address){
 __try{return aimTraceFloatRaw(address);}__except(EXCEPTION_EXECUTE_HANDLER){return nanf("");}
}
// ---- PART B: counting wrappers (instance table pointer only; see the header) ----
// Slot +0x30 as the manager calls it (0x2261d37, 0x22777c3): rcx interface, edx frame, r8b flag.
static void __fastcall aimTraceStepStart(uintptr_t iface,int frame,bool flag){
 reinterpret_cast<void(__fastcall*)(uintptr_t,int,bool)>(base+AimTraceStepStartRva)(iface,frame,flag);
 if(iface==aimTraceView+0xb8){
  aimTracePending.stepStartCalls++;aimTracePending.stepStartFrame=frame;
  // The value the game's routine left in component+0x1b4: what the next Interpolate takes as "previous".
  aimTracePending.stepStartStored=aimTraceFloat(iface+0xfc);
 }
}
// Slot +0x40 as the manager calls it (0x2261dca, 0x2277c9c, 0x2277ddb):
// rcx interface, xmm1 delta, xmm2 remaining, xmm3 percent, [rsp+0x20] frame.
static void __fastcall aimTraceInterpolate(uintptr_t iface,float delta,float remaining,float percent,int frame){
 if(iface==aimTraceView+0xb8){
  if(!aimTracePending.interpolateCalls){
   // Before the game's routine runs: the "previous" x and w it is about to compare against.
   aimTracePending.interpolateOldX=aimTraceFloat(iface+0xfc);
   aimTracePending.interpolateOldW=aimTraceFloat(iface+0x100);
   aimTracePending.interpolateDelta=delta;aimTracePending.interpolatePercent=percent;aimTracePending.interpolateFrame=frame;
  }
  aimTracePending.interpolateCalls++;
 }
 reinterpret_cast<void(__fastcall*)(uintptr_t,float,float,float,int)>(base+AimTraceInterpolateRva)(iface,delta,remaining,percent,frame);
}
__declspec(noinline) static bool aimTraceHookRaw(uintptr_t view){
  uintptr_t* table=*reinterpret_cast<uintptr_t**>(view+0xb8);
  if(reinterpret_cast<uintptr_t>(table)!=base+AimTraceTableRva||table[0x30/8]!=base+AimTraceStepStartRva||table[0x40/8]!=base+AimTraceInterpolateRva){
   log("Aim trace: call counting refused, the component's interface table is not game+%llx",static_cast<unsigned long long>(AimTraceTableRva));
   return false;
  }
  memcpy(aimTraceTable,table-1,sizeof(aimTraceTable));
  aimTraceTable[1+0x30/8]=reinterpret_cast<uintptr_t>(aimTraceStepStart);
  aimTraceTable[1+0x40/8]=reinterpret_cast<uintptr_t>(aimTraceInterpolate);
  *reinterpret_cast<uintptr_t**>(view+0xb8)=aimTraceTable+1;
  aimTraceHooked=true;return true;
}
static bool aimTraceHook(uintptr_t view){
 __try{return aimTraceHookRaw(view);}__except(EXCEPTION_EXECUTE_HANDLER){log("Aim trace: call counting failed=%lx",GetExceptionCode());return false;}
}
__declspec(noinline) static void aimTraceUnhookRaw(){
  if(liveObject(aimTraceView,aimTraceViewIndex)&&*reinterpret_cast<uintptr_t**>(aimTraceView+0xb8)==aimTraceTable+1)
   *reinterpret_cast<uintptr_t*>(aimTraceView+0xb8)=base+AimTraceTableRva;
}
static void aimTraceUnhook(){
 if(!aimTraceHooked)return;
 aimTraceHooked=false;
 __try{aimTraceUnhookRaw();}__except(EXCEPTION_EXECUTE_HANDLER){log("Aim trace: restoring the interface table failed=%lx",GetExceptionCode());}
}
// ---- end of PART B ----

static void aimTraceWrite(const char* reason){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/aim-trace.tsv",root);
 FILE* out=fopen(path,"w");
 if(!out){log("Aim trace: %s could not be opened",path);return;}
 fprintf(out,"row\tms\ttick\tdeltaArgument\ttickType\tfault\tmanagerDelta\tstep\taccumulator\tremaining\tsimulationFrame\tinterpolationFrame\tinterpolationRemaining\tauthority"
  "\tx\tw\tfield1bc\tfieldFc\tfieldFcBits\tholderAuthority\tholderLocal\tholderProgress\tcopyPresent\tcopyProgress\tgatePresent\tgateAuthority\tgateLocal"
  "\tgroupB8\tgroupB9\tgroupOwnsHistory\thistoryCount\thistoryOldest\thistoryNewest\thistoryRequested\thistoryApplied\thistoryFlags"
  "\tstepStartCalls\tstepStartFrame\tstepStartStored\tinterpolateCalls\tinterpolateFrame\tinterpolateOldX\tinterpolateOldW\tinterpolateDelta\tinterpolatePercent\n");
 for(unsigned i=0;i<aimTraceCount;i++){
  const AimTraceRow& r=aimTraceRows[i];
  fprintf(out,"%u\t%.4f\t%u\t%.9g\t%d\t%x\t%.9g\t%.9g\t%.9g\t%.9g\t%d\t%d\t%.9g\t%d"
   "\t%.9g\t%.9g\t%.9g\t%.9g\t%08x\t%d\t%d\t%.9g\t%d\t%.9g\t%d\t%d\t%d"
   "\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%08x"
   "\t%d\t%d\t%.9g\t%d\t%d\t%.9g\t%.9g\t%.9g\t%.9g\n",
   i,r.ms,r.tick,r.deltaArgument,r.tickType,r.fault,r.managerDelta,r.step,r.accumulator,r.remaining,r.simulationFrame,r.interpolationFrame,r.interpolationRemaining,r.authority,
   r.x,r.w,r.field1bc,r.fieldFc,r.fieldFcBits,r.holderAuthority,r.holderLocal,r.holderProgress,r.copyPresent,r.copyProgress,r.gatePresent,r.gateAuthority,r.gateLocal,
   r.groupB8,r.groupB9,r.groupOwnsHistory,r.historyCount,r.historyOldest,r.historyNewest,r.historyRequested,r.historyApplied,r.historyFlags,
   r.stepStartCalls,r.stepStartFrame,r.stepStartStored,r.interpolateCalls,r.interpolateFrame,r.interpolateOldX,r.interpolateOldW,r.interpolateDelta,r.interpolatePercent);
 }
 fclose(out);
 log("Aim trace written rows=%u reason=%s file=logs/aim-trace.tsv",aimTraceCount,reason);
}
static void aimTraceFinish(const char* reason){
 if(!aimTraceWanted)return;
 aimTraceWanted=0;
 aimTraceUnhook();
 aimTraceWrite(reason);
 aimTracePawn=0;aimTraceView=0;
}
// For removeNativeLocal(): never leave the instance pointing at this table.
static void aimTraceAbort(){
 if(aimTraceWanted)aimTraceFinish("aborted");else aimTraceUnhook();
}
// The reads are kept in functions of their own that are never inlined, and the guard sits
// around the call. With the bridge's compiler (zig cc, clang) and flags a faulting read
// written directly inside __try was NOT caught in the offline harness at -O2; a fault
// inside a called function was. See aim-cause-details.txt, section 5.
__declspec(noinline) static void aimTraceReadManagerRaw(uintptr_t manager,AimTraceRow& r){
  r.managerDelta=*reinterpret_cast<float*>(manager+0x2a8);
  r.step=*reinterpret_cast<float*>(manager+0x1c8);
  r.accumulator=*reinterpret_cast<float*>(manager+0x1cc);
  r.remaining=*reinterpret_cast<float*>(manager+0x1d8);
  r.simulationFrame=*reinterpret_cast<int*>(manager+0x1e0);
  r.interpolationFrame=*reinterpret_cast<int*>(manager+0x204);
  r.interpolationRemaining=*reinterpret_cast<float*>(manager+0x218);
  r.authority=*reinterpret_cast<unsigned char*>(manager+0xb80);
}
static void aimTraceReadManager(uintptr_t manager,AimTraceRow& r){
 __try{aimTraceReadManagerRaw(manager,r);}__except(EXCEPTION_EXECUTE_HANDLER){r.fault|=1;}
}
__declspec(noinline) static void aimTraceReadViewRaw(uintptr_t pawn,AimTraceRow& r){
  const uintptr_t view=*reinterpret_cast<uintptr_t*>(pawn+0x520);
  if(!view||view!=aimTraceView){r.fault|=0x10;return;}
  r.x=*reinterpret_cast<float*>(view+0x1b4);
  r.w=*reinterpret_cast<float*>(view+0x1b8);
  r.field1bc=*reinterpret_cast<float*>(view+0x1bc);
  r.fieldFc=*reinterpret_cast<float*>(view+0xfc);
  r.fieldFcBits=*reinterpret_cast<unsigned*>(view+0xfc);
  const uintptr_t gate=*reinterpret_cast<uintptr_t*>(pawn+0xc10);
  r.gatePresent=gate?1:0;
  if(gate){r.gateAuthority=*reinterpret_cast<unsigned char*>(gate+0x31);r.gateLocal=*reinterpret_cast<unsigned char*>(gate+0x32);}
  const uintptr_t holder=*reinterpret_cast<uintptr_t*>(view+0xe8);
  if(!holder){r.fault|=0x20;return;}
  r.holderAuthority=*reinterpret_cast<unsigned char*>(holder+0x31);
  r.holderLocal=*reinterpret_cast<unsigned char*>(holder+0x32);
  const uintptr_t holderValues=*reinterpret_cast<uintptr_t*>(holder+0x118);
  if(holderValues)r.holderProgress=*reinterpret_cast<float*>(holderValues+8);
  const uintptr_t copy=*reinterpret_cast<uintptr_t*>(holder+0x38);
  r.copyPresent=copy?1:0;
  if(copy){
   const uintptr_t copyValues=*reinterpret_cast<uintptr_t*>(copy+0x118);
   if(copyValues)r.copyProgress=*reinterpret_cast<float*>(copyValues+8);
  }
  const uintptr_t history=*reinterpret_cast<uintptr_t*>(holder+0x78);
  if(!history){r.fault|=0x40;return;}
  const uintptr_t group=*reinterpret_cast<uintptr_t*>(history+0x158);
  if(group){
   r.groupB8=*reinterpret_cast<unsigned char*>(group+0xb8);
   r.groupB9=*reinterpret_cast<unsigned char*>(group+0xb9);
   r.groupOwnsHistory=*reinterpret_cast<uintptr_t*>(group+0x128)==history?1:0;
  }
  const int count=*reinterpret_cast<int*>(history+0x1e8);
  uintptr_t* frames=*reinterpret_cast<uintptr_t**>(history+0x1e0);
  r.historyCount=count;
  if(frames&&count>0&&count<500000){
   r.historyOldest=*reinterpret_cast<int*>(frames[0]);
   r.historyNewest=*reinterpret_cast<int*>(frames[count-1]);
  }
  r.historyRequested=*reinterpret_cast<int*>(history+0x1a4c);
  r.historyApplied=*reinterpret_cast<int*>(history+0x1a50);
  r.historyFlags=*reinterpret_cast<unsigned*>(history+0x220c);
}
static void aimTraceReadView(uintptr_t pawn,AimTraceRow& r){
 __try{aimTraceReadViewRaw(pawn,r);}__except(EXCEPTION_EXECUTE_HANDLER){r.fault|=2;}
}
// Called once per rendered frame, after the tick copy has returned.
static void aimTraceSample(uintptr_t manager,float delta,int tickType){
 if(!aimTraceWanted)return;
 if(aimTraceCount>=AimTraceMaxRows||aimTraceCount>=aimTraceWanted){aimTraceFinish("complete");return;}
 if(!liveObject(aimTracePawn,aimTracePawnIndex)||!liveObject(aimTraceView,aimTraceViewIndex)){aimTraceFinish("the traced body is gone");return;}
 AimTraceRow& r=aimTraceRows[aimTraceCount];
 memset(&r,0,sizeof(r));
 const float none=nanf("");
 r.x=r.w=r.field1bc=r.fieldFc=r.holderProgress=r.copyProgress=none;
 r.managerDelta=r.step=r.accumulator=r.remaining=r.interpolationRemaining=none;
 r.simulationFrame=r.interpolationFrame=-1;
 r.holderAuthority=r.holderLocal=r.copyPresent=r.gatePresent=r.gateAuthority=r.gateLocal=r.groupB8=r.groupB9=r.groupOwnsHistory=-1;
 r.historyCount=r.historyOldest=r.historyNewest=r.historyRequested=r.historyApplied=-1;
 LARGE_INTEGER now;QueryPerformanceCounter(&now);
 r.ms=aimTraceFrequency.QuadPart?(now.QuadPart-aimTraceStart.QuadPart)*1000.0/aimTraceFrequency.QuadPart:0.0;
 r.tick=static_cast<unsigned>(GetTickCount64());
 r.deltaArgument=delta;r.tickType=tickType;
 aimTraceReadManager(manager,r);
 aimTraceReadView(aimTracePawn,r);
 if(aimTraceHooked){
  r.stepStartCalls=aimTracePending.stepStartCalls;r.stepStartFrame=aimTracePending.stepStartFrame;r.stepStartStored=aimTracePending.stepStartStored;
  r.interpolateCalls=aimTracePending.interpolateCalls;r.interpolateFrame=aimTracePending.interpolateFrame;
  r.interpolateOldX=aimTracePending.interpolateOldX;r.interpolateOldW=aimTracePending.interpolateOldW;
  r.interpolateDelta=aimTracePending.interpolateDelta;r.interpolatePercent=aimTracePending.interpolatePercent;
 }else{
  r.stepStartCalls=r.interpolateCalls=r.stepStartFrame=r.interpolateFrame=-1;
  r.stepStartStored=r.interpolateOldX=r.interpolateOldW=r.interpolateDelta=r.interpolatePercent=none;
 }
 aimTraceResetPending();
 if(++aimTraceCount>=aimTraceWanted)aimTraceFinish("complete");
}
__declspec(noinline) static uintptr_t aimTraceFindViewRaw(uintptr_t pawn,unsigned& pawnIndex,unsigned& viewIndex){
 pawnIndex=*reinterpret_cast<unsigned*>(pawn+8);
 const uintptr_t view=*reinterpret_cast<uintptr_t*>(pawn+0x520);
 if(view)viewIndex=*reinterpret_cast<unsigned*>(view+8);
 return view;
}
// `argument` is the text after ":aimtrace". Returns false when nothing was started.
static bool startAimTrace(uintptr_t pawn,const char* argument){
 if(aimTraceWanted){log("Aim trace already running rows=%u of %u",aimTraceCount,aimTraceWanted);return false;}
 int frames=argument?atoi(argument):0;
 if(frames<1)frames=600;
 if(frames>static_cast<int>(AimTraceMaxRows))frames=static_cast<int>(AimTraceMaxRows);
 const bool calls=argument&&strstr(argument,"calls")!=nullptr;
 uintptr_t view=0;unsigned pawnIndex=0,viewIndex=0;
 __try{view=aimTraceFindViewRaw(pawn,pawnIndex,viewIndex);}__except(EXCEPTION_EXECUTE_HANDLER){view=0;}
 if(!view||!liveObject(pawn,pawnIndex)||!liveObject(view,viewIndex)){log("Aim trace not started: the controlled body has no live view-state component");return false;}
 aimTracePawn=pawn;aimTracePawnIndex=pawnIndex;aimTraceView=view;aimTraceViewIndex=viewIndex;
 aimTraceCount=0;aimTraceResetPending();
 QueryPerformanceFrequency(&aimTraceFrequency);QueryPerformanceCounter(&aimTraceStart);
 bool counting=false;
 if(calls)counting=aimTraceHook(view);
 aimTraceWanted=static_cast<unsigned>(frames);
 log("Aim trace started frames=%d callCounting=%d (asked=%d) component=%llx",frames,counting,calls,static_cast<unsigned long long>(view));
 return true;
}
