#pragma once
#include <stddef.h>
// Flight recorder for the local client.
//
// Three sessions in a row ended with the game process simply gone: no Windows
// crash event, no dump, nothing in the bridge log. Nothing recorded how the
// process ended, so nothing could be said about why. This keeps a small
// file-backed memory mapping (logs/blackbox.bin) that the operating system
// writes out even when the process is killed. Recording is a handful of memory
// writes; it changes nothing in the game.
//
// It records: the last heartbeat from the window timer and from the simulation
// tick, what the bridge was last doing, the most recent exceptions that reached
// structured handling, how the process ended when that is observable, and the
// pacing of every simulation frame (totals, a histogram and the worst hitches).
// Every field sits on its natural alignment; the decoder relies on this layout.
struct BlackBoxException{uint64_t tick;uint32_t thread,code;uint64_t address,info0,info1;};
struct BlackBoxMarker{uint64_t tick;char text[56];};
struct BlackBoxHitch{uint64_t tick;float frameMs,gameDeltaMs;};
#if SPECTRE_PRESENTATION_BUILD>=62
// v62: an access violation inside the game image also leaves up to 12 return
// addresses of the faulting thread (raw; the image base is in the header, so a
// reader prints them as game+offset). Appended after the hitches: every offset the
// existing reader (tools/read-blackbox.py) uses is unchanged.
struct BlackBoxStack{uint64_t tick;uint32_t thread,frames;uint64_t address;uint64_t returns[12];};
#endif
struct BlackBox{
 char magic[8];
 uint32_t version,pid;
 uint64_t imageBase,startTick,startFileTime;
 uint64_t heartbeatTick,frameTick;
 uint32_t exitPath,exitCode;      // exitPath: 0 not observed (killed), 1 ExitProcess, 2 unhandled exception
 uint64_t exitTick,exitAddress;
 uint64_t frames;
 double frameMsSum;
 float frameMsMax;uint32_t quietTraps;   // breakpoint/single-step traps raised outside the game image
 uint64_t frameBuckets[8];        // <6, <9, <13, <17.5, <25, <34, <50, >=50 ms
 uint32_t exceptionNext,markerNext,hitchNext,scripts;
 uint64_t exceptionTotal,lastScriptTick;
 BlackBoxException exceptions[128];
 BlackBoxMarker markers[96];
 BlackBoxHitch hitches[256];
#if SPECTRE_PRESENTATION_BUILD>=62
 char stackMagic[8];              // "SMSTK1": the stack ring below is present
 uint32_t stackNext,stackSkipped; // stackSkipped: faults while another walk was running
 BlackBoxStack stacks[16];
#endif
};
static_assert(sizeof(BlackBoxException)==40&&sizeof(BlackBoxMarker)==64&&sizeof(BlackBoxHitch)==16,"recorder layout");
static_assert(offsetof(BlackBox,exceptions)==200,"recorder layout");
#if SPECTRE_PRESENTATION_BUILD>=62
static_assert(sizeof(BlackBoxStack)==120&&offsetof(BlackBox,stackMagic)==200+128*40+96*64+256*16&&offsetof(BlackBox,stacks)==15576,"recorder layout");
#endif
static BlackBox* blackBox=nullptr;
static LARGE_INTEGER blackBoxFrequency={},blackBoxLastFrame={};
static void blackBoxMark(const char* format,...){
 BlackBox* b=blackBox;if(!b)return;
 BlackBoxMarker& m=b->markers[(InterlockedIncrement(reinterpret_cast<volatile LONG*>(&b->markerNext))-1)%96];
 m.tick=GetTickCount64();
 va_list args;va_start(args,format);vsnprintf(m.text,sizeof(m.text),format,args);va_end(args);
 m.text[sizeof(m.text)-1]=0;
}
#if SPECTRE_PRESENTATION_BUILD>=62
// The walk: from a copy of the fault's own context, one frame at a time with the
// unwind data already registered for the code (the image's, this DLL's, the native
// copies'); where there is none, the leaf rule (return address at [rsp]). Every
// read is inside the thread's committed stack (TEB StackLimit..StackBase), at most
// 12 frames, each strictly higher on the stack. Nothing is allocated: one static
// context, one walk at a time. A fault inside the walk is in ntdll or this DLL,
// never in the image, so it is not walked again; it is caught below.
static CONTEXT blackBoxWalkContext;
static volatile LONG blackBoxWalkBusy=0;
__declspec(noinline) static void blackBoxWalkRaw(const CONTEXT* fault,BlackBoxStack& s){
 const NT_TIB* tib=reinterpret_cast<const NT_TIB*>(NtCurrentTeb());
 const DWORD64 low=reinterpret_cast<DWORD64>(tib->StackLimit),high=reinterpret_cast<DWORD64>(tib->StackBase);
 CONTEXT& c=blackBoxWalkContext;
 memcpy(&c,fault,sizeof(c));
 for(unsigned i=0;i<12;i++){
  const DWORD64 rsp=c.Rsp;
  if(rsp<low||rsp+8>high)return;
  DWORD64 imageBase=0;
  PRUNTIME_FUNCTION f=RtlLookupFunctionEntry(c.Rip,&imageBase,nullptr);
  if(f){PVOID handler=nullptr;DWORD64 frame=0;RtlVirtualUnwind(UNW_FLAG_NHANDLER,imageBase,c.Rip,f,&c,&handler,&frame,nullptr);}
  else{c.Rip=*reinterpret_cast<const DWORD64*>(rsp);c.Rsp=rsp+8;}
  if(!c.Rip||c.Rsp<=rsp||c.Rsp>high)return;
  s.returns[i]=c.Rip;s.frames=i+1;
 }
}
static void blackBoxStack(BlackBox* b,const EXCEPTION_POINTERS* ep,const BlackBoxException& e){
 if(!ep->ContextRecord)return;
 if(InterlockedCompareExchange(&blackBoxWalkBusy,1,0)){InterlockedIncrement(reinterpret_cast<volatile LONG*>(&b->stackSkipped));return;}
 BlackBoxStack& s=b->stacks[(InterlockedIncrement(reinterpret_cast<volatile LONG*>(&b->stackNext))-1)%16];
 s.frames=0;s.tick=e.tick;s.thread=e.thread;s.address=e.address;
 __try{blackBoxWalkRaw(ep->ContextRecord,s);}__except(EXCEPTION_EXECUTE_HANDLER){}
 InterlockedExchange(&blackBoxWalkBusy,0);
}
#endif
// Registered last in the vectored chain: it only sees exceptions that no earlier
// handler resumed, and it never handles one itself.
static LONG CALLBACK blackBoxException(EXCEPTION_POINTERS* ep){
 BlackBox* b=blackBox;
 if(!b||!ep||!ep->ExceptionRecord)return EXCEPTION_CONTINUE_SEARCH;
 const DWORD code=ep->ExceptionRecord->ExceptionCode;
 // Debugger chatter and thread naming are not failures.
 if(code==0x40010006||code==0x4001000a||code==0x406d1388)return EXCEPTION_CONTINUE_SEARCH;
 // About 25 breakpoint traps a second are raised from system libraries in this
 // process and handled by the client itself (measured November 27: 5,368 in
 // 218 s). Counted, not recorded, so they cannot push real faults out of the ring.
 if(code==0x80000003||code==0x80000004){
  const uint64_t at=reinterpret_cast<uint64_t>(ep->ExceptionRecord->ExceptionAddress);
  if(at<b->imageBase||at>=b->imageBase+0x96ae000ull){InterlockedIncrement(reinterpret_cast<volatile LONG*>(&b->quietTraps));return EXCEPTION_CONTINUE_SEARCH;}
 }
 BlackBoxException& e=b->exceptions[(InterlockedIncrement(reinterpret_cast<volatile LONG*>(&b->exceptionNext))-1)%128];
 e.tick=GetTickCount64();e.thread=GetCurrentThreadId();e.code=code;
 e.address=reinterpret_cast<uint64_t>(ep->ExceptionRecord->ExceptionAddress);
 e.info0=ep->ExceptionRecord->NumberParameters>0?ep->ExceptionRecord->ExceptionInformation[0]:0;
 e.info1=ep->ExceptionRecord->NumberParameters>1?ep->ExceptionRecord->ExceptionInformation[1]:0;
 InterlockedIncrement64(reinterpret_cast<volatile LONG64*>(&b->exceptionTotal));
#if SPECTRE_PRESENTATION_BUILD>=62
 if(code==0xC0000005&&e.address>=b->imageBase&&e.address<b->imageBase+0x96ae000ull)blackBoxStack(b,ep,e);
#endif
 return EXCEPTION_CONTINUE_SEARCH;
}
// The last 8,192 calls of the simulation tick, one line each: how long after
// the previous call, the delta the engine passed, and the tick type. Written
// to logs/frame-trace.tsv by the `frametrace` command.
struct FrameTraceSample{float ms,gameDeltaMs;uint32_t tick;uint32_t type;};
static FrameTraceSample frameTrace[8192];
static unsigned frameTraceNext=0;
static void blackBoxDumpFrames(const char* rootPath){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/frame-trace.tsv",rootPath);
 FILE* out=fopen(path,"w");if(!out)return;
 fprintf(out,"ms\tgameDeltaMs\ttickType\ttick\n");
 const unsigned total=frameTraceNext,count=total<8192?total:8192;
 for(unsigned i=0;i<count;i++){const FrameTraceSample& s=frameTrace[(total-count+i)%8192];fprintf(out,"%.3f\t%.3f\t%u\t%u\n",s.ms,s.gameDeltaMs,s.type,s.tick);}
 fclose(out);
}
static void blackBoxFrame(float gameDeltaSeconds,int tickType){
 BlackBox* b=blackBox;if(!b)return;
 LARGE_INTEGER now;QueryPerformanceCounter(&now);
 if(blackBoxLastFrame.QuadPart&&blackBoxFrequency.QuadPart){
  const double ms=(now.QuadPart-blackBoxLastFrame.QuadPart)*1000.0/blackBoxFrequency.QuadPart;
  FrameTraceSample& sample=frameTrace[(frameTraceNext++)%8192];
  sample.ms=static_cast<float>(ms);sample.gameDeltaMs=gameDeltaSeconds*1000.0f;sample.tick=static_cast<uint32_t>(GetTickCount64());sample.type=static_cast<uint32_t>(tickType);
  // A gap of seconds is a load or a pause, not a frame.
  if(ms<5000){
   b->frames++;b->frameMsSum+=ms;if(ms>b->frameMsMax)b->frameMsMax=static_cast<float>(ms);
   const double limits[]={6,9,13,17.5,25,34,50};unsigned bucket=7;
   for(unsigned i=0;i<7;i++)if(ms<limits[i]){bucket=i;break;}
   b->frameBuckets[bucket]++;
   if(ms>=25){
    BlackBoxHitch& h=b->hitches[(b->hitchNext++)%256];
    h.tick=GetTickCount64();h.frameMs=static_cast<float>(ms);h.gameDeltaMs=gameDeltaSeconds*1000.0f;
   }
  }
 }
 blackBoxLastFrame=now;b->frameTick=GetTickCount64();
}
static void blackBoxResetFramePacing(){blackBoxLastFrame.QuadPart=0;}
static bool blackBoxOpen(const char* rootPath,uintptr_t imageBase){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/blackbox.bin",rootPath);
 HANDLE file=CreateFileA(path,GENERIC_READ|GENERIC_WRITE,FILE_SHARE_READ|FILE_SHARE_WRITE|FILE_SHARE_DELETE,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
 if(file==INVALID_HANDLE_VALUE)return false;
 const DWORD size=(sizeof(BlackBox)+4095)&~4095u;
 HANDLE mapping=CreateFileMappingA(file,nullptr,PAGE_READWRITE,0,size,nullptr);
 if(!mapping){CloseHandle(file);return false;}
 auto view=static_cast<BlackBox*>(MapViewOfFile(mapping,FILE_MAP_ALL_ACCESS,0,0,size));
 if(!view){CloseHandle(mapping);CloseHandle(file);return false;}
 // The handles stay open for the life of the process on purpose.
 memset(view,0,size);
 memcpy(view->magic,"SMBBOX1",8);view->version=1;view->pid=GetCurrentProcessId();view->imageBase=imageBase;
 view->startTick=GetTickCount64();
#if SPECTRE_PRESENTATION_BUILD>=62
 memcpy(view->stackMagic,"SMSTK1",7);
#endif
 FILETIME now;GetSystemTimeAsFileTime(&now);view->startFileTime=(static_cast<uint64_t>(now.dwHighDateTime)<<32)|now.dwLowDateTime;
 QueryPerformanceFrequency(&blackBoxFrequency);
 blackBox=view;
 AddVectoredExceptionHandler(0,blackBoxException);
 return true;
}
static void blackBoxExit(uint32_t path,uint32_t code,uint64_t address){
 BlackBox* b=blackBox;if(!b||b->exitPath)return;
 b->exitPath=path;b->exitCode=code;b->exitAddress=address;b->exitTick=GetTickCount64();
 FlushViewOfFile(b,sizeof(BlackBox));
}
