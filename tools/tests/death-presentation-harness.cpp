// Offline harness for bridge v64's death presentation (tools/LocalDeathPresentation.h).
// Not part of the bridge; it never opens, loads or attaches to the game.
//
// A reserved range stands in for the game image. Only four places of it are
// committed, and all four are sealed read-only before the first test: the script
// interpreter's entry (image+0x3bb9ad0), the death function's thunk (image+0x36c3f00)
// and the engine's find-function (image+0x3bbb060), each a jump to a fake here, and
// the FName the death routine looks up (image+0x8d339c0). A vectored handler counts
// every write fault inside the range, and the committed bytes are compared at the end.
// Everything else is a fake: objects, classes (with the image's struct-base chain at
// +0x38/+0x40), function objects (+0xe8 flags, +0xec parameter size, +0xf8/+0x100 the
// event-graph replacement, +0x108 the exec stored XOR 0xb7af68eb3ba6ff9c), and the
// engine's event call (invoke), which does what image+0x3bbb2b0 does as far as this
// piece depends on it: the pending-kill test, the no-script test, the event-graph
// replacement, the locals copy and the call of the decoded +0x108 with (object, frame, result).
//
// From v65 the harness is built at 65 by default (section 22: the attempt after a completed range setup);
// -DSPECTRE_PRESENTATION_BUILD=64 builds it as it was for v64 (sections 1-21 only).
//
// build (from the project root):
//   runtime\zig\zig-windows-x86_64-0.13.0\zig.exe cc -x c++ -O2 -fms-extensions -fno-exceptions -Wall
//     -o <scratch>\death-presentation-harness.exe tools\tests\death-presentation-harness.cpp
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#ifndef SPECTRE_PRESENTATION_BUILD
#define SPECTRE_PRESENTATION_BUILD 65
#endif
static uintptr_t base;
static const size_t ImageSize=0x96ae000;
static DWORD windowThread=0;
#if SPECTRE_PRESENTATION_BUILD>=65
// The bridge's root, here a folder of the harness's own under the temporary directory: the opt-out file
// runtime/death-presentation.txt is written and removed there, never in the project.
static char root[MAX_PATH]="";
#endif
static char logText[1<<20];static size_t logUsed=0;
static void log(const char* format,...){
 char line[1200];va_list a;va_start(a,format);vsnprintf(line,sizeof(line),format,a);va_end(a);
 printf("  log: %s\n",line);
 const size_t n=strlen(line);if(logUsed+n+2<sizeof(logText)){memcpy(logText+logUsed,line,n);logUsed+=n;logText[logUsed++]='\n';logText[logUsed]=0;}
}
[[maybe_unused]] static unsigned logged(const char* text){unsigned n=0;for(const char* p=logText;(p=strstr(p,text));p+=strlen(text))n++;return n;}
static size_t mark(){return logUsed;}
static unsigned loggedAfter(size_t from,const char* text){unsigned n=0;for(const char* p=logText+from;(p=strstr(p,text));p+=strlen(text))n++;return n;}
static const char* lastLine(const char* prefix){const char* found=nullptr;for(const char* p=logText;(p=strstr(p,prefix));p++)found=p;return found;}
// Fake object array.
static uintptr_t objects[4096];static unsigned objectTotal=0;static unsigned itemFlags[4096];
static unsigned objectCount(){return objectTotal;}
static uintptr_t objectAt(unsigned i){return i<objectTotal?objects[i]:0;}
static bool liveObject(uintptr_t object,unsigned index){return object&&index<objectTotal&&objects[index]==object&&*reinterpret_cast<unsigned*>(object+8)==index;}
static unsigned objectItemFlags(unsigned i){return i<objectTotal?itemFlags[i]:0;}
struct NameEntry{uintptr_t key;const char* name;};
static NameEntry names[4096];static unsigned nameTotal=0;
static void setName(uintptr_t key,const char* name){names[nameTotal++]={key,name};}
static bool lookupName(uintptr_t key,char* output,int capacity){
 for(unsigned i=nameTotal;i-->0;)if(names[i].key==key){snprintf(output,capacity,"%s",names[i].name);return true;}
 return false;
}
static bool nameAt(uintptr_t fname,char* output,int capacity){return lookupName(fname,output,capacity);}
static bool safeName(uintptr_t object,char* output,int capacity){return object&&lookupName(object+12,output,capacity);}
struct LocalStateBinding{uintptr_t object;unsigned index;};
static uintptr_t localWeaponPlayerState=0;static unsigned localWeaponPlayerStateIndex=0;
static bool settledRange=true;
static bool lifeRangeSettled(){return settledRange;}
template<class T> static T& at(uintptr_t p,size_t o){return *reinterpret_cast<T*>(p+o);}
static const uint64_t Key=0xb7af68eb3ba6ff9cull;
// ---- the engine's event call, as far as the piece depends on it (image+0x3bbb2b0)
using ExecFn=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static uintptr_t lastExecObject=0,lastExecFrame=0,lastExecResult=1;
static unsigned eventCalls=0;
static void fakeEventCall(uintptr_t object,uintptr_t function,void* params){
 eventCalls++;
 // 0x3bbb310..0x3bbb361: an object whose item has bit 29 set runs nothing.
 if(itemFlags[at<unsigned>(object,8)]&(1u<<29))return;
 // 0x3bbb367..0x3bbb3b2: a function without the native flag and without script runs nothing.
 if(!(at<unsigned>(function,0xe8)&0x400)&&!at<unsigned>(function,0xc8))return;
 // 0x3bbb3b8..0x3bbb3ce: the event-graph replacement.
 int local=0;void* parms=params;
 if(at<uintptr_t>(function,0xf8)){local=static_cast<int>(at<uint32_t>(function,0x100));parms=&local;function=at<uintptr_t>(function,0xf8);}
 // 0x3bbb45c..0x3bbb46a: the parameters copied into the locals; 0x3bbb4a9..0x3bbb4b1: node, object, locals.
 alignas(16) unsigned char locals[64]={};const unsigned n=at<unsigned short>(function,0xec);if(n&&parms)memcpy(locals,parms,n);
 alignas(16) unsigned char frame[0xb0]={};
 at<uintptr_t>(reinterpret_cast<uintptr_t>(frame),0x10)=function;at<uintptr_t>(reinterpret_cast<uintptr_t>(frame),0x18)=object;
 at<uintptr_t>(reinterpret_cast<uintptr_t>(frame),0x28)=reinterpret_cast<uintptr_t>(locals);
 // 0x3bbb601..0x3bbb62d: mov r9,[fn+0x108]; xor r9,key; call r9 (object, frame, result 0 for no return value).
 lastExecObject=object;lastExecFrame=reinterpret_cast<uintptr_t>(frame);lastExecResult=0;
 reinterpret_cast<ExecFn>(at<uint64_t>(function,0x108)^Key)(object,reinterpret_cast<uintptr_t>(frame),0);
}
static bool invoke(uintptr_t object,uintptr_t function,void* params,unsigned expectedSize){
 if(!object||!function)return false;
 const unsigned size=at<unsigned short>(function,0xec);
 if(size!=expectedSize){log("Parameter size mismatch %u/%u",size,expectedSize);return false;}
 __try{fakeEventCall(object,function,params);return true;}
 __except(EXCEPTION_EXECUTE_HANDLER){log("ProcessEvent exception=%lx",GetExceptionCode());return false;}
}
#pragma clang diagnostic ignored "-Wunused-function"
#include "../LocalDeathPresentation.h"
static int failures=0;static unsigned checks=0;
#define CHECK(c) do{checks++;if(!(c)){printf("FAILED line %d: %s\n",__LINE__,#c);failures++;}}while(0)
// ---- what the fakes record
struct GraphRun{uintptr_t object;uint32_t entry;uintptr_t frame,result;DWORD thread;};
static GraphRun graphRuns[256];static unsigned graphRunCount=0;
static void __fastcall fakeInterpreter(uintptr_t object,uintptr_t frame,uintptr_t result){
 const uintptr_t locals=at<uintptr_t>(frame,0x28);
 if(graphRunCount<256)graphRuns[graphRunCount++]={object,locals?at<uint32_t>(locals,0):0xffffffffu,frame,result,GetCurrentThreadId()};
}
static unsigned runsOf(uintptr_t object,uint32_t entry){unsigned n=0;for(unsigned i=0;i<graphRunCount;i++)if(graphRuns[i].object==object&&graphRuns[i].entry==entry)n++;return n;}
enum RoutineMode{RoutineRings,RoutineSilent,RoutineFaults,RoutineFaultsAfter,RoutineRingsOther};
static RoutineMode routineMode=RoutineRings;
static uintptr_t routineOther=0;   // RoutineRingsOther: the routine's event call lands on this body instead (review)
static unsigned routineCalls=0,routineNullPointers=0;static uintptr_t routineLast=0;
static uintptr_t findResult=0;static bool findByClass=true;
static unsigned char eventNameBytes[12]={0x5a,0x1e,0x07,0x00,0,0,0,0,0x5a,0x1e,0x07,0x00};
static uintptr_t fnOverride,fnGraph,fnNative,fnDeath,fnBeginPlay,clsDummy;
static bool isChildOf(uintptr_t cls,uintptr_t parent){return deathIsChildOf(cls,parent);}
static bool raceOnFind=false;   // another writer changes the event graph's +0x108 between the proof's read and the swap
static uintptr_t __fastcall fakeFindFunction(uintptr_t object,const void* name){
 if(raceOnFind)at<uint64_t>(fnGraph,0x108)=0xabcdef0^Key;
 if(memcmp(name,eventNameBytes,12))return 0;
 if(!findByClass)return findResult;
 return isChildOf(at<uintptr_t>(object,0x18),clsDummy)?fnOverride:fnNative;
}
// The client death routine as far as this piece depends on it (0x32d0720): the three
// unchecked pointers, then the event call of OnDeathBP found by name (0x32d0d02..0x32d0d53).
static void __fastcall fakeDeathRoutine(uintptr_t object,uintptr_t,uintptr_t){
 routineCalls++;routineLast=object;
 const uintptr_t avatar=at<uintptr_t>(object,0xc50);
 if(!avatar||!at<uintptr_t>(avatar,0x6d8)||!at<uintptr_t>(object,0x518))routineNullPointers++;
 if(routineMode==RoutineFaults)RaiseException(0xc0000005,0,0,nullptr);
 if(routineMode!=RoutineSilent){
  const uintptr_t fn=fakeFindFunction(object,reinterpret_cast<const void*>(base+DeathEventNameRva));
  if(fn)fakeEventCall(routineMode==RoutineRingsOther?routineOther:object,fn,nullptr);
 }
 if(routineMode==RoutineFaultsAfter)RaiseException(0xc0000005,0,0,nullptr);
}
// ---- the fake image
static volatile LONG imageWriteFaults=0;
static LONG CALLBACK writeWatch(EXCEPTION_POINTERS* ep){
 const EXCEPTION_RECORD* r=ep->ExceptionRecord;
 if(r->ExceptionCode==EXCEPTION_ACCESS_VIOLATION&&r->NumberParameters>=2&&r->ExceptionInformation[0]==1&&
    r->ExceptionInformation[1]>=base&&r->ExceptionInformation[1]<base+ImageSize)InterlockedIncrement(&imageWriteFaults);
 return EXCEPTION_CONTINUE_SEARCH;
}
static const uintptr_t pages[4]={0x36c3000,0x3bb9000,0x3bbb000,0x8d33000};
static const uintptr_t InImagePage=0x5000000;
// A copy of the event-graph function object inside the sealed image: written while unsealed, then sealed again.
static uintptr_t graphInImage(){
 const uintptr_t g=base+InImagePage;DWORD old=0;
 VirtualProtect(reinterpret_cast<void*>(g),4096,PAGE_READWRITE,&old);
 memcpy(reinterpret_cast<void*>(g),reinterpret_cast<void*>(fnGraph),0x200);
 at<unsigned>(g,8)=objectTotal;itemFlags[objectTotal]=0;objects[objectTotal++]=g;
 VirtualProtect(reinterpret_cast<void*>(g),4096,PAGE_READONLY,&old);
 return g;
}
static unsigned char pageCopy[4][4096];
static void stub(uintptr_t rva,const void* target){
 unsigned char* p=reinterpret_cast<unsigned char*>(base+rva);
 p[0]=0x48;p[1]=0xb8;const uint64_t t=reinterpret_cast<uint64_t>(target);memcpy(p+2,&t,8);p[10]=0xff;p[11]=0xe0;
}
static bool makeImage(){
 base=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,ImageSize,MEM_RESERVE,PAGE_NOACCESS));
 if(!base)return false;
 for(uintptr_t p:pages)if(!VirtualAlloc(reinterpret_cast<void*>(base+p),4096,MEM_COMMIT,PAGE_READWRITE))return false;
 // One more page, sealed like the rest, for a function object placed inside the image (refusal case).
 if(!VirtualAlloc(reinterpret_cast<void*>(base+InImagePage),4096,MEM_COMMIT,PAGE_READONLY))return false;
 stub(DeathInterpreterRva,reinterpret_cast<const void*>(fakeInterpreter));
 stub(DeathThunkRva,reinterpret_cast<const void*>(fakeDeathRoutine));
 stub(DeathFindFunctionRva,reinterpret_cast<const void*>(fakeFindFunction));
 memcpy(reinterpret_cast<void*>(base+DeathEventNameRva),eventNameBytes,12);
 setName(base+DeathEventNameRva,"OnDeathBP");
 DWORD old=0;
 for(unsigned i=0;i<4;i++){
  if(!VirtualProtect(reinterpret_cast<void*>(base+pages[i]),4096,i<3?PAGE_EXECUTE_READ:PAGE_READONLY,&old))return false;
  memcpy(pageCopy[i],reinterpret_cast<void*>(base+pages[i]),4096);
 }
 FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(base),ImageSize);
 return true;
}
static bool imageUnchanged(){for(unsigned i=0;i<4;i++)if(memcmp(pageCopy[i],reinterpret_cast<void*>(base+pages[i]),4096))return false;return imageWriteFaults==0;}
// ---- fake objects
static uintptr_t block(size_t n){return reinterpret_cast<uintptr_t>(calloc(1,n));}
static uintptr_t object(size_t n,const char* name){const uintptr_t o=block(n);at<unsigned>(o,8)=objectTotal;itemFlags[objectTotal]=0;objects[objectTotal++]=o;if(name)setName(o+12,name);return o;}
static uintptr_t classClass,functionClass,scriptPackage,dummyPackage;
static uintptr_t makeClass(uintptr_t parent,const char* name,uintptr_t outer){
 const uintptr_t c=object(0x260,name);const int depth=parent?at<int>(parent,0x40)+1:0;
 uintptr_t* chain=static_cast<uintptr_t*>(calloc(depth+1,sizeof(uintptr_t)));
 for(int i=0;i<depth;i++)chain[i]=at<uintptr_t*>(parent,0x38)[i];
 chain[depth]=c+0x38;at<uintptr_t*>(c,0x38)=chain;at<int>(c,0x40)=depth;at<uintptr_t>(c,0x48)=parent;
 at<uintptr_t>(c,0x18)=classClass;at<uintptr_t>(c,0x20)=outer;return c;
}
static uintptr_t makeFunction(const char* name,uintptr_t outer,unsigned flags,unsigned short parms,uintptr_t exec,unsigned script){
 const uintptr_t f=object(0x200,name);at<uintptr_t>(f,0x18)=functionClass;at<uintptr_t>(f,0x20)=outer;
 at<unsigned>(f,0xe8)=flags;at<unsigned short>(f,0xec)=parms;at<unsigned short>(f,0xee)=0xffff;at<unsigned>(f,0xc8)=script;at<uint64_t>(f,0x108)=exec^Key;return f;
}
static uintptr_t vtable[64];
static uintptr_t __fastcall fakeGetWorld(uintptr_t actor){return at<uintptr_t>(actor,0x50);}
static uintptr_t worldRange,worldOther,clsSpectrePawn,clsBot,clsDerived,clsBody,localState,botState;
static unsigned dummySerial=0;
static uintptr_t makePawn(uintptr_t cls,const char* name,uintptr_t world,uintptr_t state){
 const uintptr_t p=object(0x1000,name);at<uintptr_t*>(p,0)=vtable;at<uintptr_t>(p,0x18)=cls;at<uintptr_t>(p,0x50)=world;at<uintptr_t>(p,0x20)=world;
 const uintptr_t avatar=object(0x800,"BP_SpectreAvatarState_C");at<uintptr_t>(avatar,0x6d8)=block(0x400);at<uintptr_t>(avatar,0x100)=state;
 at<uintptr_t>(p,0xc50)=avatar;at<uintptr_t>(p,0x518)=block(0x400);at<uintptr_t>(p,0x2c8)=state;
 return p;
}
static uintptr_t makeDummy(uintptr_t world,uintptr_t cls=0){
 static char text[64][64];char* n=text[dummySerial++%64];snprintf(n,64,"BP_Spectre_Bot_ShootingRange_Dummy_C_%u",2147478737u-dummySerial);
 return makePawn(cls?cls:clsDummy,n,world,botState);
}
static uintptr_t dummy1;
static void buildGame(){
 objectTotal=0;nameTotal=0;setName(base+DeathEventNameRva,"OnDeathBP");
 for(auto& v:vtable)v=0;vtable[0x170/8]=reinterpret_cast<uintptr_t>(fakeGetWorld);
 classClass=object(0x260,"Class");at<uintptr_t>(classClass,0x18)=classClass;
 functionClass=object(0x260,"Function");at<uintptr_t>(functionClass,0x18)=classClass;
 scriptPackage=object(0x100,"/Script/Spectre");dummyPackage=object(0x100,"/Game/Bots/BP_Spectre_Bot_ShootingRange_Dummy");
 const uintptr_t obj=makeClass(0,"Object",scriptPackage),actor=makeClass(obj,"Actor",scriptPackage),pawn=makeClass(actor,"Pawn",scriptPackage);
 clsSpectrePawn=makeClass(pawn,"SpectrePlayerPawn",scriptPackage);
 clsBot=makeClass(clsSpectrePawn,"BP_Spectre_Bot_C",dummyPackage);
 clsDummy=makeClass(clsBot,"BP_Spectre_Bot_ShootingRange_Dummy_C",dummyPackage);
 clsDerived=makeClass(clsDummy,"BP_Spectre_Bot_ShootingRange_Dummy_Child_C",dummyPackage);
 clsBody=makeClass(clsSpectrePawn,"BP_Spectre_Pawn_FT_C",dummyPackage);
 const uintptr_t interp=base+DeathInterpreterRva;
 fnNative=makeFunction("OnDeathBP",clsSpectrePawn,0x8080800,0,interp,0);
 makeFunction("OnRevived",clsSpectrePawn,0x8020800,0,interp,0);
 fnDeath=makeFunction(DeathFunctionName,clsSpectrePawn,0x80401,0,base+DeathThunkRva,0);
 // An intermediate Blueprint class's own override (a parent's OnDeathBP; not the dummy's).
 makeFunction("OnDeathBP",clsBot,0x8080800,0,interp,0x12);
 fnGraph=makeFunction("ExecuteUbergraph_BP_Spectre_Bot_ShootingRange_Dummy",clsDummy,0x8001,4,interp,0x114);
 fnOverride=makeFunction("OnDeathBP",clsDummy,0x8080800,0,interp,0x12);at<uintptr_t>(fnOverride,0xf8)=fnGraph;at<uint32_t>(fnOverride,0x100)=0x10c;
 fnBeginPlay=makeFunction("ReceiveBeginPlay",clsDummy,0x8020c00&~0x400u,0,interp,0x12);at<uintptr_t>(fnBeginPlay,0xf8)=fnGraph;at<uint32_t>(fnBeginPlay,0x100)=0xc1;
 worldRange=object(0x400,"ShootingRange_P");worldOther=object(0x400,"MainMenu");
 localState=object(0x800,"BP_SpectrePlayerState_C_1");botState=object(0x800,"BP_SpectrePlayerState_C_2");
 localWeaponPlayerState=localState;localWeaponPlayerStateIndex=at<unsigned>(localState,8);
 makePawn(clsBody,"BP_Spectre_Pawn_FT_C_1",worldRange,localState);
 makePawn(clsBody,"BP_Spectre_Pawn_FT_C_2",worldRange,localState);
 // The class default object of the dummy class: named like a dummy, flag 0x10.
 const uintptr_t cdo=makePawn(clsDummy,"Default__BP_Spectre_Bot_ShootingRange_Dummy_C",0,0);at<unsigned>(cdo,0x28)=0x10;
 dummy1=makeDummy(worldRange);
 findByClass=true;findResult=0;routineMode=RoutineRings;settledRange=true;
}
static uint64_t graphExec(){return at<uint64_t>(fnGraph,0x108)^Key;}
static bool doorbellOn(){return graphExec()==reinterpret_cast<uintptr_t>(deathPresentationDoorbell);}
static bool interpreterBack(){return graphExec()==base+DeathInterpreterRva;}
static bool command(const char* word){return deathPresentationCommand(word,worldRange);}
static void freshRange(){deathPresentationNewRange();graphRunCount=0;routineCalls=0;routineNullPointers=0;eventCalls=0;}
static void kill(uintptr_t pawn){invoke(pawn,fnOverride,nullptr,0);}   // the adapter's dummy.OnDeathBP()
// The range replaces a dead body (its respawn graph, about 1.5 s later): the old one goes pending kill, a fresh
// one stands. Used before a kill of "the dummy" whose body already got the death routine (review: the routine
// runs at most once per body, so killing the same body again passes through as v63).
static void respawn(){itemFlags[at<unsigned>(dummy1,8)]|=1u<<29;dummy1=makeDummy(worldRange);}
static DWORD WINAPI otherThreadTick(void*){deathPresentationTick(true);return 0;}
static unsigned long long lastDelay(){
 const char* line=lastLine("Death presentation call ");if(!line)return ~0ull;
 const char* p=strstr(line," delay=");return p?strtoull(p+7,nullptr,10):~0ull;
}
static long statusField(const char* field){
 const char* line=lastLine("Death presentation status:");if(!line)return -999;
 char key[64];snprintf(key,sizeof(key)," %s=",field);const char* p=strstr(line,key);if(!p)return -998;
 return strtol(p+strlen(key),nullptr,10);
}
// ---- another thread
static DWORD WINAPI otherThreadKill(void* pawn){kill(reinterpret_cast<uintptr_t>(pawn));return 0;}
static DWORD WINAPI otherThreadOn(void*){return command(" on")?1:0;}
static void onThread(LPTHREAD_START_ROUTINE fn,void* arg,DWORD* code=nullptr){
 HANDLE t=CreateThread(nullptr,0,fn,arg,0,nullptr);WaitForSingleObject(t,INFINITE);if(code)GetExitCodeThread(t,code);CloseHandle(t);
}
// ---- refusal cases: each must write nothing and leave the piece off
struct Refusal{const char* label;void(*apply)();const char* reason;bool callPathIntact=true;};
static void refuse(const Refusal& r){
 buildGame();freshRange();
 r.apply();
 const uint64_t graphBefore=at<uint64_t>(fnGraph,0x108),overrideBefore=at<uint64_t>(fnOverride,0x108);
 const unsigned flagsBefore=at<unsigned>(fnOverride,0xe8);
 const size_t m=mark();
 const bool ok=command(" on");
 printf("refusal: %s\n",r.label);
 CHECK(!ok);
 CHECK(at<uint64_t>(fnGraph,0x108)==graphBefore&&at<uint64_t>(fnOverride,0x108)==overrideBefore&&at<unsigned>(fnOverride,0xe8)==flagsBefore);
 CHECK(!deathOn&&!deathInstalled);
 CHECK(loggedAfter(m,"Death presentation not installed: ")==1);
 CHECK(loggedAfter(m,"Death presentation installed")==0);
 CHECK(loggedAfter(m,r.reason)>=1);
 CHECK(statusField("on")==0&&statusField("installed")==0&&statusField("refusals")==1);
 const char* line=lastLine("Death presentation status:");CHECK(line&&strstr(line,"; reason: refused: "));
 // A ring afterwards runs what the game would run, at once, as v63 does (where the case left the call path intact).
 const unsigned before=graphRunCount;kill(dummy1);
 if(r.callPathIntact)CHECK(graphRunCount==before+1&&runsOf(dummy1,0x10c)>=1);
 CHECK(deathPendingCount==0&&statusField("rings")==0&&routineCalls==0);
 CHECK(imageUnchanged());
}
#if SPECTRE_PRESENTATION_BUILD>=65
// ---- v65: the attempt after a completed range setup
static unsigned worldLookups=0;static bool worldFaults=false;
static uintptr_t fakeRangeWorld(){worldLookups++;if(worldFaults)RaiseException(0xc0000005,0,0,nullptr);return worldRange;}
// The lifecycle's own result as the bridge writes it just before the completion call (lifeState=LifeRange and
// runtime/range-lifecycle.json "range"). The header cannot name the real ones; these stand-ins show that no
// outcome of the attempt reaches them.
enum FakeLife{FakeSetup,FakeRange};
static int fakeLifeState=FakeSetup;static char fakeLifeFile[32]="";
static void setupCompleted(ULONGLONG now){fakeLifeState=FakeRange;strcpy(fakeLifeFile,"range");deathPresentationSetupCompleted(now);}
static bool lifeUntouched(){return fakeLifeState==FakeRange&&!strcmp(fakeLifeFile,"range");}
static void setupTick(ULONGLONG now,bool settled=true){deathPresentationSetupTimer(settled,now,fakeRangeWorld);}
static char choicePath[MAX_PATH]="";
static void choiceFile(const void* bytes,size_t n){
 if(!bytes){DeleteFileA(choicePath);return;}
 FILE* f=fopen(choicePath,"wb");if(f){fwrite(bytes,1,n,f);fclose(f);}
}
static void choiceText(const char* text){choiceFile(text,strlen(text));}
static bool outcomeIs(const char* word){
 deathPresentationStatus();
 const char* line=lastLine("Death presentation status:");char key[64];snprintf(key,sizeof(key)," setup-outcome=%s ",word);
 return line&&strstr(line,key);
}
static void entry(){buildGame();freshRange();fakeLifeState=FakeSetup;fakeLifeFile[0]=0;worldLookups=0;worldFaults=false;choiceFile(nullptr,0);}
static unsigned lookupsAfter(ULONGLONG from,ULONGLONG to,ULONGLONG step){const unsigned before=worldLookups;for(ULONGLONG t=from;t<=to;t+=step)setupTick(t);return worldLookups-before;}
static DWORD WINAPI otherThreadSetupTick(void*){setupTick(100000);return 0;}
static long liveField(const char* field){deathPresentationStatus();return statusField(field);}
static void sectionSetup(){
 const ULONGLONG T=100000;size_t m;
 printf("22. v65: switched on by itself after a completed range setup\n");
 printf("22a. no attempt during the setup or at the menu (no completed setup in this range entry)\n");
 entry();m=mark();
 for(ULONGLONG t=0;t<40000;t+=250){setupTick(t,false);setupTick(t,true);}
 CHECK(worldLookups==0&&!deathInstalled&&interpreterBack()&&loggedAfter(m,"Death presentation at range setup")==0&&loggedAfter(m,"Death presentation proof")==0);
 CHECK(outcomeIs("none")&&liveField("setup-attempts")==0&&liveField("setup-opt-out")==0);
 printf("22b. completed and ready: the first delivery switches it on; nothing more is tried\n");
 setupCompleted(T);
 CHECK(!deathInstalled&&worldLookups==0&&deathSetupPhase==DeathSetupArmed);   // the completion itself only stores
 CHECK(outcomeIs("pending"));
 m=mark();setupTick(T+3);
 CHECK(deathInstalled&&doorbellOn()&&worldLookups==1);
 CHECK(loggedAfter(m,"Death presentation proof: dummy=")==1&&loggedAfter(m,"Death presentation installed: event graph")==1&&loggedAfter(m,"proof differs")==0);
 CHECK(loggedAfter(m,"Death presentation at range setup: attempt 1, 3 ms after the setup: on\n")==1&&loggedAfter(m,"Death presentation at range setup: on after 1 attempts, 3 ms\n")==1);
 CHECK(loggedAfter(m,"Death presentation at range setup: ")==2);
 CHECK(lookupsAfter(T+50,T+60000,50)==0&&loggedAfter(m,"Death presentation at range setup: ")==2);
 CHECK(liveField("setup-attempts")==1&&outcomeIs("on")&&liveField("setup-opt-out")==0&&liveField("installs")==1&&liveField("refusals")==0);
 CHECK(strstr(lastLine("Death presentation status:"),"; reason: on")!=nullptr);
 graphRunCount=0;routineCalls=0;kill(dummy1);CHECK(graphRunCount==0&&deathPendingCount==1);
 deathPresentationTick(true);CHECK(routineCalls==1&&graphRunCount==1&&runsOf(dummy1,0x10c)==1);
 CHECK(lifeUntouched()&&imageUnchanged());
 printf("22c. not ready (no live dummy): tried at most once a second, given up 30 s after the setup\n");
 {
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;
  setupCompleted(T);m=mark();
  ULONGLONG at_[64];unsigned seen=0;
  for(ULONGLONG t=T;t<=T+40000;t+=100){const unsigned before=deathSetupAttempts;setupTick(t);if(deathSetupAttempts!=before&&seen<64)at_[seen++]=t-T;}
  bool spaced=true;for(unsigned i=1;i<seen;i++)if(at_[i]-at_[i-1]<1000)spaced=false;
  CHECK(seen==30&&deathSetupAttempts==30&&worldLookups==30&&spaced&&at_[0]==0&&at_[29]==29000);
  CHECK(loggedAfter(m,"after the setup: refused, not ready (no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world (")==30);
  CHECK(loggedAfter(m,"Death presentation at range setup: attempt 30, 29000 ms after the setup: refused, not ready")==1);
  CHECK(loggedAfter(m,"Death presentation at range setup: off: still not ready 30000 ms after the setup (no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world (")==1);
  CHECK(loggedAfter(m,") after 30 attempts\n")==1&&loggedAfter(m,"Death presentation at range setup: off:")==1);
  CHECK(!deathInstalled&&interpreterBack()&&outcomeIs("gave-up")&&liveField("setup-attempts")==30&&liveField("refusals")==30&&liveField("installs")==0);
  CHECK(lookupsAfter(T+40000,T+90000,100)==0);
  CHECK(lifeUntouched()&&imageUnchanged());
  // Irregular deliveries (gaps of 37 to 1736 ms): never two attempts within a second, none at or after 30 s.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);
  seen=0;ULONGLONG t=T;unsigned seed=12345;
  while(t<T+45000){const unsigned before=deathSetupAttempts;setupTick(t);if(deathSetupAttempts!=before&&seen<64)at_[seen++]=t-T;seed=seed*1103515245u+12345u;t+=37+(seed>>16)%1700;}
  spaced=true;for(unsigned i=1;i<seen;i++)if(at_[i]-at_[i-1]<1000)spaced=false;
  CHECK(spaced&&seen>=15&&seen<=30&&at_[seen-1]<30000&&outcomeIs("gave-up")&&!deathInstalled);
 }
 printf("22d. not ready, then ready: switched on at the next attempt\n");
 {
  struct Case{const char* label;size_t pointer;bool avatarField;const char* why;};
  const Case cases[]={{"pawn+0xc50 null",0xc50,false,"the live dummy does not qualify: pawn+0xc50 (its avatar state) is null"},
   {"avatar+0x6d8 null",0x6d8,true,"the live dummy does not qualify: its avatar state's +0x6d8 (the state holder) is null"},
   {"pawn+0x518 null",0x518,false,"the live dummy does not qualify: pawn+0x518 is null"}};
  for(const Case& c:cases){
   printf("   %s\n",c.label);
   entry();
   const uintptr_t holder=c.avatarField?at<uintptr_t>(dummy1,0xc50):dummy1;
   const uintptr_t kept=at<uintptr_t>(holder,c.pointer);at<uintptr_t>(holder,c.pointer)=0;
   setupCompleted(T);m=mark();
   setupTick(T);
   char want[200];snprintf(want,sizeof(want),"attempt 1, 0 ms after the setup: refused, not ready (%s); tried again in 1 s",c.why);
   CHECK(!deathInstalled&&loggedAfter(m,want)==1&&loggedAfter(m,"Death presentation proof: dummy=")==1);
   at<uintptr_t>(holder,c.pointer)=kept;
   setupTick(T+999);CHECK(worldLookups==1&&!deathInstalled);
   setupTick(T+1000);
   CHECK(deathInstalled&&worldLookups==2&&loggedAfter(m,"Death presentation at range setup: on after 2 attempts, 1000 ms")==1);
   CHECK(outcomeIs("on")&&liveField("setup-attempts")==2&&liveField("refusals")==1&&liveField("installs")==1&&lifeUntouched());
  }
  // The dummy placed 5 s after the setup.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  for(ULONGLONG t=T;t<T+5000;t+=250)setupTick(t);
  at<uintptr_t>(dummy1,0x50)=worldRange;
  for(ULONGLONG t=T+5000;t<T+40000;t+=250)setupTick(t);
  CHECK(deathInstalled&&deathSetupAttempts==6&&loggedAfter(m,"Death presentation at range setup: on after 6 attempts, 5000 ms")==1&&lifeUntouched());
 }
 printf("22e. a refusal of another kind ends the attempts at once\n");
 {
  struct Case{const char* label;void(*apply)();void(*undo)();const char* why;};
  static uintptr_t extra=0;
  const Case cases[]={
   {"the override's flags",[](){at<unsigned>(fnOverride,0xe8)=0x8020800;},[](){at<unsigned>(fnOverride,0xe8)=0x8080800;},"the override's flags are 0x8020800, not 0x8080800"},
   {"the local player's state unknown",[](){localWeaponPlayerState=0;},[](){localWeaponPlayerState=localState;},"the local player's state is not known (the range setup's restoreweapons step)"},
   {"the death function's flags",[](){at<unsigned>(fnDeath,0xe8)=0x4420401;},[](){at<unsigned>(fnDeath,0xe8)=0x80401;},"the death function's flags are 0x4420401, not 0x80401"},
   {"two overrides",[](){extra=makeFunction("OnDeathBP",clsDummy,0x8080800,0,base+DeathInterpreterRva,0x12);},[](){at<uintptr_t>(extra,0x20)=clsBot;},"2 OnDeathBP functions have the dummy's class as their outer"},
   {"the dummy is the local player's own body",[](){at<uintptr_t>(at<uintptr_t>(dummy1,0xc50),0x100)=localState;},[](){at<uintptr_t>(at<uintptr_t>(dummy1,0xc50),0x100)=botState;},"the live dummy does not qualify: it is one of the local player's own bodies"},
   {"a null pointer together with another difference",[](){at<uintptr_t>(dummy1,0x518)=0;at<unsigned>(fnOverride,0xe8)=0x8020800;},[](){at<uintptr_t>(dummy1,0x518)=block(0x400);at<unsigned>(fnOverride,0xe8)=0x8080800;},"the override's flags are 0x8020800, not 0x8080800"},
  };
  for(const Case& c:cases){
   printf("   %s\n",c.label);
   entry();c.apply();setupCompleted(T);m=mark();
   setupTick(T);
   char want[300];snprintf(want,sizeof(want),"Death presentation at range setup: attempt 1, 0 ms after the setup: refused (%s",c.why);
   CHECK(!deathInstalled&&interpreterBack()&&loggedAfter(m,want)==1&&loggedAfter(m,"not a \"not ready\" refusal, so no further attempt")==1);
   snprintf(want,sizeof(want),"Death presentation at range setup: off: %s",c.why);
   CHECK(loggedAfter(m,want)==1&&loggedAfter(m," after 1 attempts\n")==1);
   c.undo();
   CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&outcomeIs("refused")&&liveField("setup-attempts")==1&&liveField("refusals")==1);
   CHECK(lifeUntouched()&&imageUnchanged());
  }
 }
 printf("22f. the opt-out file: first word \"off\"; read once per range setup\n");
 {
  struct Case{const char* label;const char* bytes;size_t n;bool optOut;};
  static const char utf8[]="\xef\xbb\xbfoff\r\n";static const char utf16[]="\xff\xfeo\0f\0f\0\r\0\n\0";
  const Case cases[]={{"off",  "off",3,true},{"  OFF and CRLF","  OFF\r\n",7,true},{"UTF-8 with a byte-order mark",utf8,sizeof(utf8)-1,true},
   {"UTF-16 LE with a byte-order mark (PowerShell 5.1's >)",utf16,sizeof(utf16)-1,true},{"off and more words","off please\n",11,true},{"a tab then off","\toff",4,true},
   {"offline",  "offline",7,false},{"on","on\n",3,false},{"empty",  "",0,false},{"of",  "of",2,false}};
  for(const Case& c:cases){
   printf("   %s\n",c.label);
   entry();choiceFile(c.bytes,c.n);setupCompleted(T);m=mark();
   setupTick(T);
   if(c.optOut){
    CHECK(worldLookups==0&&!deathInstalled&&interpreterBack());
    CHECK(loggedAfter(m,"Death presentation at range setup: off: switched off by runtime/death-presentation.txt\n")==1&&loggedAfter(m,"Death presentation at range setup: ")==1);
    CHECK(outcomeIs("opt-out")&&liveField("setup-opt-out")==1&&liveField("setup-attempts")==0);
    CHECK(strstr(lastLine("Death presentation status:"),"; reason: off (switched off by runtime/death-presentation.txt)")!=nullptr);
    CHECK(lookupsAfter(T+50,T+40000,250)==0);
   }else{
    CHECK(worldLookups==1&&deathInstalled&&loggedAfter(m,"runtime/death-presentation.txt is there, but its first word is not \"off\"; it does not switch the piece off")==1);
    CHECK(outcomeIs("on")&&liveField("setup-opt-out")==0);
   }
   CHECK(lifeUntouched());
  }
  // Read once: written after the first attempt, it does not stop the later ones.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  setupTick(T);CHECK(worldLookups==1);
  choiceText("off");
  setupTick(T+1000);CHECK(worldLookups==2);
  at<uintptr_t>(dummy1,0x50)=worldRange;setupTick(T+2000);
  CHECK(deathInstalled&&outcomeIs("on")&&liveField("setup-opt-out")==0&&loggedAfter(m,"switched off by runtime/death-presentation.txt")==0);
  // ... and read again at the next range setup.
  freshRange();fakeLifeState=FakeSetup;worldLookups=0;
  CHECK(!deathInstalled&&interpreterBack());
  setupCompleted(T+100000);setupTick(T+100000);
  CHECK(worldLookups==0&&!deathInstalled&&outcomeIs("opt-out")&&liveField("setup-opt-out")==1);
  choiceFile(nullptr,0);
 }
 printf("22g. the commands: 'off' and 'on' end the attempts; 'status' does not\n");
 {
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);m=mark();
  CHECK(command(" off"));
  CHECK(loggedAfter(m,"Death presentation at range setup: attempts ended by the command 'deathpresentation off' after 1 attempts")==1);
  at<uintptr_t>(dummy1,0x50)=worldRange;
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&outcomeIs("command")&&liveField("setup-attempts")==1&&lifeUntouched());
  // 'on' while the attempts wait: the command's own install, and no attempt after it.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);m=mark();
  at<uintptr_t>(dummy1,0x50)=worldRange;
  CHECK(command(" on")&&deathInstalled);
  CHECK(loggedAfter(m,"Death presentation at range setup: attempts ended by the command 'deathpresentation on' after 1 attempts")==1);
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&liveField("installs")==1&&outcomeIs("command"));
  CHECK(command(" off")&&!deathInstalled&&lookupsAfter(T+40000,T+50000,250)==0);   // and 'off' afterwards stays off
  // 'on' refused (still not ready) also ends them.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);
  CHECK(!command(" on")&&!deathInstalled);
  at<uintptr_t>(dummy1,0x50)=worldRange;
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&outcomeIs("command"));
  // 'status' changes nothing.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);
  CHECK(command(" status")&&outcomeIs("pending")&&liveField("setup-attempts")==1);
  at<uintptr_t>(dummy1,0x50)=worldRange;setupTick(T+1000);
  CHECK(deathInstalled&&outcomeIs("on")&&liveField("setup-attempts")==2);
  // 'off' during the setup, before it completes: no attempt in this range entry.
  entry();m=mark();
  CHECK(command(" off"));
  setupCompleted(T);setupTick(T);
  CHECK(worldLookups==0&&!deathInstalled&&loggedAfter(m,"Death presentation at range setup: attempts ended by the command 'deathpresentation off' after 0 attempts")==1);
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&outcomeIs("command")&&lifeUntouched());
  // ... and the next range entry tries again.
  freshRange();fakeLifeState=FakeSetup;worldLookups=0;setupCompleted(T+100000);setupTick(T+100000);
  CHECK(worldLookups==1&&deathInstalled&&outcomeIs("on"));
 }
 printf("22h. leaving, the range's native setup removed, another thread: no attempt\n");
 {
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);m=mark();
  at<uintptr_t>(dummy1,0x50)=worldRange;
  setupTick(T+500,false);   // leaving: the range is no longer settled
  CHECK(loggedAfter(m,"Death presentation at range setup: off: the range is no longer settled (leaving, or left) after 1 attempts")==1);
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&outcomeIs("ended")&&lifeUntouched());
  // Unsettled at the first delivery after the setup: no attempt at all.
  entry();setupCompleted(T);m=mark();setupTick(T,false);
  CHECK(worldLookups==0&&loggedAfter(m,"off: the range is no longer settled (leaving, or left) after 0 attempts")==1&&lookupsAfter(T,T+40000,250)==0&&!deathInstalled);
  // Travel or recoverystop (removeNativeLocal's removal) while the attempts wait.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);setupTick(T);m=mark();
  removeDeathPresentation("the range's native setup is removed");
  at<uintptr_t>(dummy1,0x50)=worldRange;
  CHECK(loggedAfter(m,"Death presentation at range setup: off: the range's native setup is removed after 1 attempts")==1);
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&outcomeIs("ended"));
  // Another thread's delivery does nothing; the window thread's does.
  entry();setupCompleted(T);
  onThread(otherThreadSetupTick,nullptr);CHECK(worldLookups==0&&!deathInstalled&&outcomeIs("pending"));
  setupTick(T);CHECK(worldLookups==1&&deathInstalled);
  // On by the setup, then leaving: v64's removal as before.
  deathPresentationTick(false);CHECK(!deathInstalled&&interpreterBack());
  CHECK(lookupsAfter(T+1000,T+40000,250)==0);
 }
 printf("22i. a fault in the attempt: caught, the attempts end, nothing installed, the lifecycle untouched\n");
 {
  entry();setupCompleted(T);worldFaults=true;m=mark();
  setupTick(T);
  CHECK(loggedAfter(m,"Death presentation at range setup: stopped after exception=c0000005")==1);
  CHECK(loggedAfter(m,"Death presentation at range setup: off: after an exception in the attempt at range setup after 1 attempts")==1);
  worldFaults=false;
  CHECK(lookupsAfter(T+1000,T+40000,250)==0&&!deathInstalled&&interpreterBack()&&outcomeIs("ended")&&lifeUntouched());
 }
 printf("22j. a second range entry starts again from off and tries again\n");
 {
  entry();setupCompleted(T);setupTick(T);CHECK(deathInstalled);
  graphRunCount=0;kill(dummy1);CHECK(deathPendingCount==1);
  m=mark();deathPresentationNewRange();fakeLifeState=FakeSetup;worldLookups=0;
  CHECK(!deathInstalled&&!deathOn&&interpreterBack()&&graphRunCount==1&&runsOf(dummy1,0x10c)==1&&deathPendingCount==0);   // v64's flush at a new entry
  freshRange();
  CHECK(outcomeIs("none")&&liveField("setup-attempts")==0&&liveField("installs")==0&&liveField("setup-opt-out")==0);
  CHECK(strstr(lastLine("Death presentation status:"),"; reason: off (off by default at every range setup)")!=nullptr);
  for(ULONGLONG t=T;t<T+40000;t+=250)setupTick(t);CHECK(worldLookups==0&&!deathInstalled);   // its setup has not completed
  respawn();setupCompleted(T+50000);setupTick(T+50000);
  CHECK(deathInstalled&&worldLookups==1&&outcomeIs("on")&&liveField("installs")==1);
  // After an entry that gave up, the next one tries again too.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);lookupsAfter(T,T+31000,500);CHECK(outcomeIs("gave-up"));
  freshRange();fakeLifeState=FakeSetup;worldLookups=0;at<uintptr_t>(dummy1,0x50)=worldRange;
  setupCompleted(T+100000);setupTick(T+100000);CHECK(deathInstalled&&outcomeIs("on")&&worldLookups==1);
 }
 // Added by the second reader (tools/pending/bridge-v65/notes.md "## Review"): cases that the first harness let through.
 printf("22l. a \"not ready\" refusal followed by one of another kind: the second ends the attempts (no stale \"not ready\")\n");
 {
  // Through an early refusal of the proof (it returns before the dummy is looked for).
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  setupTick(T);CHECK(worldLookups==1&&!deathInstalled&&loggedAfter(m,"attempt 1, 0 ms after the setup: refused, not ready (no live ")==1);
  localWeaponPlayerState=0;
  setupTick(T+1000);
  CHECK(worldLookups==2&&loggedAfter(m,"Death presentation at range setup: attempt 2, 1000 ms after the setup: refused (the local player's state is not known")==1);
  CHECK(loggedAfter(m,"Death presentation at range setup: off: the local player's state is not known (the range setup's restoreweapons step) after 2 attempts\n")==1);
  localWeaponPlayerState=localState;at<uintptr_t>(dummy1,0x50)=worldRange;
  CHECK(lookupsAfter(T+2000,T+40000,250)==0&&!deathInstalled&&outcomeIs("refused")&&liveField("setup-attempts")==2&&lifeUntouched());
  // Through the whole proof (a class-level difference found after the dummy).
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  setupTick(T);
  at<uintptr_t>(dummy1,0x50)=worldRange;at<unsigned>(fnOverride,0xe8)=0x8020800;
  setupTick(T+1000);
  CHECK(loggedAfter(m,"attempt 2, 1000 ms after the setup: refused (the override's flags are 0x8020800, not 0x8080800); not a \"not ready\" refusal")==1);
  at<unsigned>(fnOverride,0xe8)=0x8080800;
  CHECK(lookupsAfter(T+2000,T+40000,250)==0&&!deathInstalled&&interpreterBack()&&outcomeIs("refused")&&imageUnchanged());
 }
 printf("22m. the 30 s are counted from the completion, not from the first delivery\n");
 {
  // The first delivery 30 s late: no attempt at all.
  entry();setupCompleted(T);m=mark();setupTick(T+30000);
  CHECK(worldLookups==0&&!deathInstalled&&loggedAfter(m,"Death presentation at range setup: off: no timer delivery within 30000 ms of the setup after 0 attempts\n")==1);
  CHECK(outcomeIs("gave-up")&&liveField("setup-attempts")==0&&lookupsAfter(T+30050,T+60000,250)==0&&lifeUntouched());
  // The first delivery 5 s late and the dummy never ready: attempts at 5 000 ... 29 000 ms, 25 of them.
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  lookupsAfter(T+5000,T+40000,100);
  CHECK(deathSetupAttempts==25&&worldLookups==25&&loggedAfter(m,"attempt 1, 5000 ms after the setup: refused, not ready")==1&&loggedAfter(m,"attempt 25, 29000 ms after the setup: refused, not ready")==1);
  CHECK(loggedAfter(m,"Death presentation at range setup: off: still not ready 30000 ms after the setup (")==1&&outcomeIs("gave-up")&&!deathInstalled);
 }
 printf("22n. the gave-up line names the last refusal, not the first\n");
 {
  entry();at<uintptr_t>(dummy1,0x50)=worldOther;setupCompleted(T);m=mark();
  setupTick(T);
  at<uintptr_t>(dummy1,0x50)=worldRange;const uintptr_t mesh=at<uintptr_t>(dummy1,0x518);at<uintptr_t>(dummy1,0x518)=0;
  lookupsAfter(T+1000,T+31000,500);
  CHECK(loggedAfter(m,"Death presentation at range setup: off: still not ready 30000 ms after the setup (the live dummy does not qualify: pawn+0x518 is null) after 30 attempts\n")==1);
  at<uintptr_t>(dummy1,0x518)=mesh;
  CHECK(!deathInstalled&&outcomeIs("gave-up")&&liveField("setup-attempts")==30);
 }
 printf("22o. a command before the completion decides before the file: the file is then not read\n");
 {
  entry();choiceText("off");m=mark();
  CHECK(command(" off"));
  setupCompleted(T);setupTick(T);
  CHECK(loggedAfter(m,"attempts ended by the command 'deathpresentation off' after 0 attempts")==1&&loggedAfter(m,"switched off by runtime/death-presentation.txt")==0);
  CHECK(outcomeIs("command")&&liveField("setup-opt-out")==0&&worldLookups==0&&!deathInstalled);
  choiceFile(nullptr,0);
 }
 printf("22k. the status line: the three fields after the v64 counts, before the reason\n");
 {
  deathPresentationStatus();
  const char* line=lastLine("Death presentation status:");
  const char* r=line?strstr(line," removals="):nullptr;const char* a=r?strstr(r," setup-attempts="):nullptr;
  const char* o=a?strstr(a," setup-outcome="):nullptr;const char* p=o?strstr(o," setup-opt-out="):nullptr;const char* q=p?strstr(p,"; reason: "):nullptr;
  CHECK(q!=nullptr);
  entry();
  CHECK(imageUnchanged());
 }
}
#endif
int main(int argc,char**){
 (void)argc;
 windowThread=GetCurrentThreadId();
#if SPECTRE_PRESENTATION_BUILD>=65
 {
  char temp[MAX_PATH];GetTempPathA(sizeof(temp),temp);
  snprintf(root,sizeof(root),"%sdeath-presentation-harness-%lu\\",temp,GetCurrentProcessId());
  CreateDirectoryA(root,nullptr);
  char runtimeDir[MAX_PATH];snprintf(runtimeDir,sizeof(runtimeDir),"%sruntime",root);CreateDirectoryA(runtimeDir,nullptr);
  snprintf(choicePath,sizeof(choicePath),"%sruntime\\death-presentation.txt",root);
  DeleteFileA(choicePath);
 }
#endif
 AddVectoredExceptionHandler(1,writeWatch);
 if(!makeImage()){printf("FAIL: the fake image could not be made\n");return 2;}
 printf("1. off by default; nothing installed; the adapter's call runs the graph at once (v63)\n");
 buildGame();freshRange();
 CHECK(!deathOn&&!deathInstalled&&interpreterBack());
 kill(dummy1);
 CHECK(graphRunCount==1&&runsOf(dummy1,0x10c)==1&&routineCalls==0&&deathRings==0);
 deathPresentationTick(true);CHECK(routineCalls==0&&graphRunCount==1);
 command(" status");
 CHECK(statusField("on")==0&&statusField("installed")==0&&statusField("pending")==0&&statusField("rings")==0);
 CHECK(lastLine("Death presentation status:")&&strstr(lastLine("Death presentation status:"),"; reason: off (off by default at every range setup)"));
 CHECK(imageUnchanged());

 printf("2. the proof accepted and the doorbell installed\n");
 size_t m=mark();
 CHECK(command(" on"));
 CHECK(deathOn&&deathInstalled&&doorbellOn());
 CHECK(at<uint64_t>(fnOverride,0x108)==((base+DeathInterpreterRva)^Key));     // only the event graph's +0x108 changes
 CHECK(at<uint64_t>(fnDeath,0x108)==((base+DeathThunkRva)^Key));
 CHECK(loggedAfter(m,"Death presentation proof: dummy=")==1&&loggedAfter(m,"override +0x108=game+3bb9ad0 event-graph +0x108=game+3bb9ad0")==1);
 CHECK(loggedAfter(m,"flags=0x8080800 parms=0")==1&&loggedAfter(m,"graph-parms=4")==1&&loggedAfter(m,"entry=0x10c graph-script=276")==1);
 CHECK(loggedAfter(m,"the death routine's name at game+8d339c0 is OnDeathBP and resolves on the dummy's class to")==1&&loggedAfter(m,"(the override)")==1);
 CHECK(loggedAfter(m,"flags=0x80401 parms=0 +0xf8=0 +0x108=game+36c3f00")==1);
 CHECK(loggedAfter(m,"Death presentation installed: event graph")==1&&loggedAfter(m,"(was game+3bb9ad0), entry 0x10c, dummy class BP_Spectre_Bot_ShootingRange_Dummy_C")==1);
 CHECK(loggedAfter(m,"dummies in the range world=1")==1);
 CHECK(statusField("on")==1&&statusField("installed")==1&&statusField("installs")==1);
 CHECK(command(" on")&&statusField("installs")==1);                         // a second "on" changes nothing
 CHECK(imageUnchanged());

 printf("3. other entries of the event graph pass through untouched\n");
 graphRunCount=0;
 invoke(dummy1,fnBeginPlay,nullptr,0);
 CHECK(graphRunCount==1&&runsOf(dummy1,0xc1)==1&&deathRings==0&&deathOtherEntries==1);
 CHECK(graphRuns[0].frame==lastExecFrame&&graphRuns[0].object==lastExecObject&&graphRuns[0].result==0);   // the same three arguments
 {int resume=0x58;invoke(dummy1,fnGraph,&resume,4);}                        // a latent resume calls the graph directly
 CHECK(graphRunCount==2&&runsOf(dummy1,0x58)==1&&deathRings==0&&deathOtherEntries==2);
 // Another object of the dummy's class with another entry: through, untouched.
 const uintptr_t other=makeDummy(worldOther);
 invoke(other,fnBeginPlay,nullptr,0);CHECK(runsOf(other,0xc1)==1&&deathRings==0);
 CHECK(deathPendingCount==0&&routineCalls==0);
 // The doorbell entered directly (it is reached only through the event graph's +0x108, so these are
 // the guards behind the engine's own guarantees): another node with the same int, an object of
 // another class, a pending-kill object. Each passes to the interpreter with the same three arguments.
 {
  struct Direct{const char* label;uintptr_t object;uintptr_t node;const char* why;};
  const uintptr_t stranger=makePawn(clsBody,"BP_Spectre_Pawn_FT_C_7",worldRange,botState);
  const uintptr_t dying=makeDummy(worldRange);itemFlags[at<unsigned>(dying,8)]|=1u<<29;
  const Direct cases[]={{"another node, same int",dummy1,fnBeginPlay,nullptr},{"an object of another class",stranger,fnGraph,"(its class is not the dummy's class and does not derive from it)"},
   {"a pending-kill object",dying,fnGraph,"(the object is pending kill)"}};
  for(const Direct& c:cases){
   printf("   direct: %s\n",c.label);
   alignas(16) unsigned char locals[16]={};at<uint32_t>(reinterpret_cast<uintptr_t>(locals),0)=0x10c;
   alignas(16) unsigned char frame[0xb0]={};
   at<uintptr_t>(reinterpret_cast<uintptr_t>(frame),0x10)=c.node;at<uintptr_t>(reinterpret_cast<uintptr_t>(frame),0x28)=reinterpret_cast<uintptr_t>(locals);
   graphRunCount=0;m=mark();const long rings=deathRings;
   deathPresentationDoorbell(c.object,reinterpret_cast<uintptr_t>(frame),0x77);
   CHECK(graphRunCount==1&&graphRuns[0].object==c.object&&graphRuns[0].frame==reinterpret_cast<uintptr_t>(frame)&&graphRuns[0].result==0x77&&deathPendingCount==0);
   if(c.why)CHECK(deathRings==rings+1&&loggedAfter(m,c.why)==1);else CHECK(deathRings==rings);
  }
  deathResetCounters();   // the numbering below starts from these direct rings' absence
 }

 printf("4. the kill: remembered, the graph not run now; the next tick calls the death routine; the graph runs once inside it\n");
 graphRunCount=0;m=mark();
 kill(dummy1);
 CHECK(graphRunCount==0&&deathPendingCount==1&&deathRemembered==1&&deathRings==1&&routineCalls==0);
 CHECK(loggedAfter(m,"Death presentation ring 1: pawn=")==1&&loggedAfter(m,"entry=0x10c outcome=remembered for the next timer tick (the graph does not run now)")==1);
 deathPresentationTick(true);
 CHECK(routineCalls==1&&routineLast==dummy1&&routineNullPointers==0);
 CHECK(graphRunCount==1&&runsOf(dummy1,0x10c)==1);
 CHECK(deathPendingCount==0&&deathRoutineCalls==1&&deathRoutineRang==1&&deathBridgeEventCalls==0&&deathPassedInside==1);
 CHECK(loggedAfter(m,"Death presentation call 1: ring=1 pawn=")==1&&loggedAfter(m,"outcome=the death routine ran and made the event call (the graph ran once, inside it)")==1);
 CHECK(loggedAfter(m," delay=")==1&&loggedAfter(m,"outcome=passed: inside the bridge's death call")==1);
 deathPresentationTick(true);CHECK(routineCalls==1&&graphRunCount==1);   // nothing more
 CHECK(imageUnchanged());

 printf("5. the routine returns without the event call: the bridge makes it; one graph run\n");
 CHECK(lastDelay()<5000);   // the delay is measured from the ring (review)
 respawn();
 routineMode=RoutineSilent;graphRunCount=0;routineCalls=0;m=mark();
 {const long inside=deathPassedInside,repeat=deathPassedRepeat;
 kill(dummy1);CHECK(graphRunCount==0&&deathPendingCount==1);
 deathPresentationTick(true);
 CHECK(routineCalls==1&&graphRunCount==1&&runsOf(dummy1,0x10c)==1&&deathBridgeEventCalls==1);
 CHECK(deathPassedInside==inside+1&&deathPassedRepeat==repeat);}   // the bridge's own event call carries the inside mark (review)
 CHECK(loggedAfter(m,"outcome=the death routine returned without the event call; the bridge made it: call=1 graph entered=yes")==1);
 printf("5b. the routine faults before the event call: the bridge makes it; one graph run\n");
 respawn();
 routineMode=RoutineFaults;graphRunCount=0;routineCalls=0;m=mark();
 kill(dummy1);deathPresentationTick(true);
 CHECK(routineCalls==1&&graphRunCount==1&&runsOf(dummy1,0x10c)==1&&deathBridgeEventCalls==2);
 CHECK(loggedAfter(m,"ProcessEvent exception=c0000005")==1&&loggedAfter(m,"outcome=the death routine faulted without the event call; the bridge made it: call=1 graph entered=yes")==1);
 printf("5c. the routine faults after the event call: no second graph run\n");
 respawn();
 routineMode=RoutineFaultsAfter;graphRunCount=0;routineCalls=0;m=mark();
 kill(dummy1);deathPresentationTick(true);
 CHECK(routineCalls==1&&graphRunCount==1&&deathBridgeEventCalls==2);
 CHECK(loggedAfter(m,"outcome=the death routine faulted after its event call (the graph ran once, inside it)")==1);
 routineMode=RoutineRings;

 printf("6. rings for bodies that do not qualify: the graph runs at once, nothing remembered\n");
 {
  struct Case{const char* label;uintptr_t pawn;const char* why;};
  const uintptr_t elsewhere=makeDummy(worldOther);
  const uintptr_t noAvatar=makeDummy(worldRange);at<uintptr_t>(noAvatar,0xc50)=0;
  const uintptr_t noHolder=makeDummy(worldRange);at<uintptr_t>(at<uintptr_t>(noHolder,0xc50),0x6d8)=0;
  const uintptr_t noMesh=makeDummy(worldRange);at<uintptr_t>(noMesh,0x518)=0;
  const uintptr_t own=makePawn(clsDummy,"BP_Spectre_Bot_ShootingRange_Dummy_C_9",worldRange,localState);
  const uintptr_t ownAvatar=makeDummy(worldRange);at<uintptr_t>(at<uintptr_t>(ownAvatar,0xc50),0x100)=localState;
  const uintptr_t deflt=makeDummy(worldRange);at<unsigned>(deflt,0x28)=0x10;
  const uintptr_t notLive=makeDummy(worldRange);const unsigned notLiveIndex=at<unsigned>(notLive,8);
  const uintptr_t badAvatar=makeDummy(worldRange);at<uintptr_t>(badAvatar,0xc50)=0x10;   // a read through it faults; the guard catches it
  const Case cases[]={{"another world",elsewhere,"(it is not in the range world)"},{"no avatar",noAvatar,"(pawn+0xc50 (its avatar state) is null)"},
   {"no state holder",noHolder,"(its avatar state's +0x6d8 (the state holder) is null)"},{"no +0x518",noMesh,"(pawn+0x518 is null)"},
   {"the local player's own body (+0x2c8)",own,"(it is one of the local player's own bodies)"},{"the local player's own body (avatar +0x100)",ownAvatar,"(it is one of the local player's own bodies)"},
   {"a default object",deflt,"(the object is a default object)"},{"an unreadable avatar state",badAvatar,"(reading it faulted)"},{"not in the object array",notLive,"(the object is not a live object)"}};
  objects[notLiveIndex]=0;
  for(const Case& c:cases){
   graphRunCount=0;m=mark();const long before=deathPassedNotQualified;
   kill(c.pawn);
   printf("   %s\n",c.label);
   CHECK(graphRunCount==1&&runsOf(c.pawn,0x10c)==1&&deathPendingCount==0&&deathPassedNotQualified==before+1);
   CHECK(loggedAfter(m,"outcome=passed: the body does not qualify")==1&&loggedAfter(m,c.why)==1);
  }
  objects[notLiveIndex]=notLive;
  // Done with these bodies: out of the range world, so that a later proof does not pick one as "the live dummy".
  for(const Case& c:cases)at<uintptr_t>(c.pawn,0x50)=worldOther;
  // A class derived from the dummy's qualifies.
  const uintptr_t child=makeDummy(worldRange,clsDerived);
  graphRunCount=0;kill(child);
  CHECK(graphRunCount==0&&deathPendingCount==1);
  deathPresentationTick(true);CHECK(runsOf(child,0x10c)==1&&routineLast==child);
  // The local player's state unknown: nothing qualifies.
  localWeaponPlayerState=0;graphRunCount=0;m=mark();kill(dummy1);
  CHECK(graphRunCount==1&&deathPendingCount==0&&loggedAfter(m,"(the local player's state is not known)")==1);
  localWeaponPlayerState=localState;
 }

 printf("7. a ring while off: the doorbell (if reached at all) passes it through\n");
 {
  deathOn=0;graphRunCount=0;m=mark();const long before=deathPassedOff;
  kill(dummy1);
  CHECK(graphRunCount==1&&runsOf(dummy1,0x10c)==1&&deathPendingCount==0&&deathPassedOff==before+1&&loggedAfter(m,"outcome=passed: the piece is off")==1);
  deathOn=1;
 }
 printf("8. a ring on another thread passes, counted, not logged\n");
 {
  graphRunCount=0;m=mark();const long before=deathPassedThread;
  onThread(otherThreadKill,reinterpret_cast<void*>(dummy1));
  CHECK(graphRunCount==1&&graphRuns[0].thread!=windowThread&&deathPendingCount==0&&deathPassedThread==before+1&&loggedAfter(m,"Death presentation ring")==0);
  DWORD code=9;onThread(otherThreadOn,nullptr,&code);CHECK(code==1);   // already on: "on" changes nothing, on any thread
 }
 printf("9. a repeat ring for a pending pawn passes (the graph runs now, as two calls did before)\n");
 {
  respawn();
  graphRunCount=0;routineCalls=0;
  kill(dummy1);kill(dummy1);
  CHECK(graphRunCount==1&&deathPendingCount==1&&deathPassedRepeat==1);
  deathPresentationTick(true);
  CHECK(routineCalls==1&&graphRunCount==2&&runsOf(dummy1,0x10c)==2);
 }
 printf("10. eight pending at most; the ninth passes\n");
 {
  uintptr_t many[9];for(auto& p:many)p=makeDummy(worldRange);
  graphRunCount=0;routineCalls=0;
  for(auto p:many)kill(p);
  CHECK(deathPendingCount==8&&graphRunCount==1&&runsOf(many[8],0x10c)==1&&deathPassedFull==1);
  deathPresentationTick(true);
  CHECK(routineCalls==8&&graphRunCount==9&&deathPendingCount==0);
  for(unsigned i=0;i<8;i++)CHECK(runsOf(many[i],0x10c)==1);
 }
 printf("11. the pawn gone before the tick: dropped, counted, no event call on nothing\n");
 {
  const uintptr_t gone=makeDummy(worldRange);const unsigned index=at<unsigned>(gone,8);
  graphRunCount=0;routineCalls=0;m=mark();const long dropped=deathDropped;const unsigned calls=eventCalls;
  kill(gone);CHECK(deathPendingCount==1);
  objects[index]=0;
  deathPresentationTick(true);
  CHECK(deathDropped==dropped+1&&routineCalls==0&&graphRunCount==0&&eventCalls==calls+1);
  CHECK(loggedAfter(m,"outcome=dropped: the pawn is no longer live (its respawn graph did not run; no event call is made on nothing)")==1);
  objects[index]=gone;
  const uintptr_t dying=makeDummy(worldRange);
  kill(dying);itemFlags[at<unsigned>(dying,8)]|=1u<<29;
  deathPresentationTick(true);
  CHECK(deathDropped==dropped+2&&routineCalls==0&&graphRunCount==0);
 }
 printf("12. the doorbell taken away before the tick: the plain event call\n");
 {
  respawn();
  graphRunCount=0;routineCalls=0;m=mark();
  kill(dummy1);CHECK(deathPendingCount==1);
  at<uint64_t>(fnGraph,0x108)=(base+DeathInterpreterRva)^Key;
  deathPresentationTick(true);
  CHECK(routineCalls==0&&graphRunCount==1&&runsOf(dummy1,0x10c)==1);
  CHECK(loggedAfter(m,"outcome=plain event call (the doorbell is no longer on the event graph): call=1")==1);
  at<uint64_t>(fnGraph,0x108)=reinterpret_cast<uintptr_t>(deathPresentationDoorbell)^Key;
  printf("12b. the body no longer qualifies at the tick: the plain event call\n");
  const uintptr_t later=makeDummy(worldRange);
  graphRunCount=0;m=mark();
  kill(later);at<uintptr_t>(later,0x518)=0;
  deathPresentationTick(true);
  CHECK(routineCalls==0&&graphRunCount==1&&runsOf(later,0x10c)==1&&loggedAfter(m,"plain event call (the body no longer qualifies: pawn+0x518 is null)")==1);
 }
 printf("13. switched off with a death pending: its plain event call, then the interpreter back\n");
 {
  graphRunCount=0;routineCalls=0;m=mark();
  kill(dummy1);CHECK(deathPendingCount==1&&graphRunCount==0);
  CHECK(command(" off"));
  CHECK(routineCalls==0&&graphRunCount==1&&runsOf(dummy1,0x10c)==1&&deathPendingCount==0);
  CHECK(!deathOn&&!deathInstalled&&interpreterBack());
  CHECK(loggedAfter(m,"outcome=plain event call (switched off with the death pending): call=1 graph entered=yes")==1);
  CHECK(loggedAfter(m,"Death presentation removal (switched off): event graph")==1&&loggedAfter(m,"+0x108 put back to game+3bb9ad0")==1);
  CHECK(statusField("on")==0&&statusField("installed")==0&&statusField("removals")==1);
  graphRunCount=0;kill(dummy1);CHECK(graphRunCount==1&&deathPendingCount==0);   // off: v63
  CHECK(command(" off")&&statusField("removals")==1);                        // off again: nothing
  CHECK(imageUnchanged());
 }
 printf("14. the range left with a death pending (the tick sees an unsettled range)\n");
 {
  CHECK(command(" on")&&doorbellOn());
  graphRunCount=0;m=mark();
  kill(dummy1);settledRange=false;
  deathPresentationTick(false);
  CHECK(routineCalls==0&&graphRunCount==1&&runsOf(dummy1,0x10c)==1&&!deathInstalled&&interpreterBack());
  CHECK(loggedAfter(m,"plain event call (the range is no longer settled with the death pending)")==1);
  settledRange=true;
  printf("14b. not settled: refused\n");
  settledRange=false;m=mark();CHECK(!command(" on")&&!deathInstalled&&interpreterBack());
  CHECK(loggedAfter(m,"Death presentation proof differs: the range is not settled (setup, leaving or no range)")==1);
  settledRange=true;
 }
 printf("15. a second range entry starts off, counters at 0; on again works\n");
 {
  CHECK(command(" on"));kill(dummy1);CHECK(deathPendingCount==1);
  graphRunCount=0;m=mark();
  deathPresentationNewRange();
  CHECK(graphRunCount==1&&!deathOn&&!deathInstalled&&interpreterBack()&&deathPendingCount==0);
  CHECK(loggedAfter(m,"plain event call (a new range entry with the death pending)")==1&&loggedAfter(m,"Death presentation removal (a new range entry)")==1);
  command(" status");
  CHECK(statusField("rings")==0&&statusField("installs")==0&&statusField("removals")==0&&statusField("calls")==0&&statusField("on")==0);
  CHECK(strstr(lastLine("Death presentation status:"),"; reason: off (off by default at every range setup)")!=nullptr);
  graphRunCount=0;routineCalls=0;
  CHECK(command(" on")&&doorbellOn());
  kill(dummy1);deathPresentationTick(true);
  CHECK(routineCalls==1&&graphRunCount==1);
  CHECK(statusField("installs")==1);
  command(" status");
  CHECK(statusField("rings")==2&&statusField("remembered")==1&&statusField("routine-calls")==1&&statusField("routine-rang")==1&&statusField("passed-inside")==1);
 }
 printf("16. removal when someone else replaced +0x108: left as it is\n");
 {
  at<uint64_t>(fnGraph,0x108)=0x1234567^Key;m=mark();
  command(" off");
  CHECK(graphExec()==0x1234567&&!deathInstalled);
  CHECK(loggedAfter(m,"not put back: event graph")==1&&loggedAfter(m,"holds 1234567, not this bridge's doorbell; left as it is")==1);
  at<uint64_t>(fnGraph,0x108)=(base+DeathInterpreterRva)^Key;
 }
 printf("17. process exit: put back, no game code, no log\n");
 {
  CHECK(command(" on")&&doorbellOn());respawn();kill(dummy1);CHECK(deathPendingCount==1);
  graphRunCount=0;routineCalls=0;m=mark();
  deathPresentationProcessExit();
  CHECK(interpreterBack()&&!deathOn&&!deathInstalled&&deathPendingCount==0&&routineCalls==0&&graphRunCount==0&&logUsed==m);
 }
 printf("18. the command's words\n");
 {
  m=mark();CHECK(!command(" maybe"));
  CHECK(loggedAfter(m,"Death presentation: the command takes on, off or status")==1&&loggedAfter(m,"Death presentation status: ")==1);
  CHECK(!command(" only"));CHECK(!deathInstalled);
  m=mark();CHECK(command(" status"));CHECK(loggedAfter(m,"Death presentation status: on=0 installed=0 pending=0 rings=")==1);
  const char* line=lastLine("Death presentation status:");
  const char* fields[]={"on","installed","pending","rings","remembered","passed-off","passed-inside","passed-not-qualified","passed-repeat","passed-full",
   "passed-other-thread","other-entries","calls","routine-calls","routine-rang","bridge-event-calls","plain-event-calls","dropped","installs","refusals","removals"};
  const char* p=line;bool ordered=true;
  for(const char* f:fields){char key[48];snprintf(key,sizeof(key)," %s=",f);const char* q=strstr(p,key);if(!q){ordered=false;break;}p=q+1;}
  CHECK(ordered&&strstr(line,"; reason: "));
 }
 printf("19. the proof refuses, each time with nothing written\n");
 {
  static const Refusal refusals[]={
   {"the override's flags",[](){at<unsigned>(fnOverride,0xe8)=0x8020800;},"the override's flags are 0x8020800, not 0x8080800"},
   {"the override's parameter size",[](){at<unsigned short>(fnOverride,0xec)=4;},"the override's parameter size is 4, not 0",false},
   {"no event graph at +0xf8",[](){at<uintptr_t>(fnOverride,0xf8)=0;},"the override's +0xf8 is not a live function object",false},
   {"the event graph not a live object",[](){objects[at<unsigned>(fnGraph,8)]=0;},"the override's +0xf8 is not a live function object"},
   {"the event graph of another class",[](){at<uintptr_t>(fnGraph,0x20)=clsBot;},"the event graph's outer is not the dummy's class"},
   {"the event graph's parameter size",[](){at<unsigned short>(fnGraph,0xec)=8;},"the event graph's parameter size is 8, not 4"},
   {"the entry outside the script",[](){at<uint32_t>(fnOverride,0x100)=0x200;},"the entry offset 0x200 is not inside the event graph's 276 bytes of script",false},
   {"the override's +0x108",[](){at<uint64_t>(fnOverride,0x108)=(base+0x3bb9000)^Key;},"the override's +0x108 does not decode to the interpreter game+3bb9ad0"},
   {"the event graph's +0x108",[](){at<uint64_t>(fnGraph,0x108)=0x1234560^Key;},"the event graph's +0x108 does not decode to the interpreter game+3bb9ad0",false},
   {"the event graph inside the image",[](){at<uintptr_t>(fnOverride,0xf8)=graphInImage();},"lies inside the game image",false},
   {"the routine's name resolves to the native declaration",[](){findByClass=false;findResult=fnNative;},"the death routine's name does not resolve on the dummy's class to the override"},
   {"the routine's name resolves to nothing",[](){findByClass=false;findResult=0;},"resolves on the dummy's class to 0 (nothing)"},
   {"the death function's +0x108",[](){at<uint64_t>(fnDeath,0x108)=(base+0x36c4250)^Key;},"the death function's +0x108 does not decode to game+36c3f00"},
   {"the death function's parameter size",[](){at<unsigned short>(fnDeath,0xec)=0x10;},"the death function's parameter size is 16, not 0"},
   {"the death function's +0xf8",[](){at<uintptr_t>(fnDeath,0xf8)=fnGraph;},"the death function's +0xf8 is not 0"},
   {"the death function's flags",[](){at<unsigned>(fnDeath,0xe8)=0x4420401;},"the death function's flags are 0x4420401, not 0x80401"},
   {"no death function",[](){at<uintptr_t>(fnDeath,0x20)=clsBot;},"0 functions ^AAYCfRBeJeIaocA1dGGufzG08 have SpectrePlayerPawn as their outer"},
   {"two overrides",[](){makeFunction("OnDeathBP",clsDummy,0x8080800,0,base+DeathInterpreterRva,0x12);},"2 OnDeathBP functions have the dummy's class as their outer"},
   {"no live dummy in the range world",[](){at<uintptr_t>(dummy1,0x50)=worldOther;},"no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world"},
   {"the live dummy does not qualify",[](){at<uintptr_t>(dummy1,0xc50)=0;},"the live dummy does not qualify: pawn+0xc50 (its avatar state) is null"},
   {"the dummy's class does not derive from SpectrePlayerPawn",[](){at<uintptr_t*>(clsDummy,0x38)[at<int>(clsSpectrePawn,0x40)]=0;},"the dummy's class derives from 0 classes named SpectrePlayerPawn"},
   {"the local player's state is not known",[](){localWeaponPlayerState=0;},"the local player's state is not known (the range setup's restoreweapons step)"},
   {"the range is not settled",[](){settledRange=false;},"the range is not settled (setup, leaving or no range)"},
  };
  for(const Refusal& r:refusals){refuse(r);localWeaponPlayerState=localState;settledRange=true;}
  // Not on the game window thread.
  buildGame();freshRange();m=mark();DWORD code=9;onThread(otherThreadOn,nullptr,&code);
  printf("refusal: not on the game window thread\n");
  CHECK(code==0&&!deathInstalled&&interpreterBack()&&loggedAfter(m,"Death presentation proof differs: not on the game window thread")==1);
  // The event graph's +0x108 changed between the proof and the swap: the compare-exchange fails.
  printf("refusal: +0x108 changed before the swap\n");
  buildGame();freshRange();m=mark();
  raceOnFind=true;
  CHECK(!command(" on"));
  raceOnFind=false;
  CHECK(!deathOn&&!deathInstalled&&graphExec()==0xabcdef0);
  CHECK(loggedAfter(m,"Death presentation proof differs: the event graph's +0x108 changed before it was replaced (now abcdef0)")==1&&loggedAfter(m,"Death presentation installed")==0);
  CHECK(imageUnchanged());
 }
 printf("21. review: the routine once per body; the done list pruned; a reused address with a new index; the tick's thread; counters; a stale depth; a pending-kill dummy not chosen by the proof\n");
 {
  buildGame();freshRange();
  CHECK(command(" on"));
  graphRunCount=0;routineCalls=0;m=mark();
  kill(dummy1);deathPresentationTick(true);
  CHECK(routineCalls==1&&graphRunCount==1&&deathDoneCount==1);
  // The same body rings again (a second zero-health change): the graph runs now, the routine is not entered again.
  const long repeat=deathPassedRepeat;
  kill(dummy1);
  CHECK(graphRunCount==2&&runsOf(dummy1,0x10c)==2&&deathPendingCount==0&&deathPassedRepeat==repeat+1);
  CHECK(loggedAfter(m,"outcome=passed: the death routine already ran for this body (the graph runs now, as before)")==1);
  deathPresentationTick(true);CHECK(routineCalls==1&&graphRunCount==2);
  // The body goes pending kill: the next tick drops it from the list.
  itemFlags[at<unsigned>(dummy1,8)]|=1u<<29;deathPresentationTick(true);CHECK(deathDoneCount==0);
  // A body freed and its address taken by a new object with a new index before any tick: the new one is not "done".
  const uintptr_t x=makeDummy(worldRange);
  kill(x);deathPresentationTick(true);CHECK(routineCalls==2&&deathDoneCount==1);
  objects[at<unsigned>(x,8)]=0;at<unsigned>(x,8)=objectTotal;itemFlags[objectTotal]=0;objects[objectTotal++]=x;
  graphRunCount=0;kill(x);CHECK(deathPendingCount==1&&graphRunCount==0);
  deathPresentationTick(true);CHECK(routineCalls==3&&graphRunCount==1);
  // A pending body freed and its address taken by a new object with a new index before the tick: the new one's
  // ring is its own death (remembered), not a repeat; at the tick the old one is dropped, the new one gets the routine.
  {
   const uintptr_t r=makeDummy(worldRange);
   kill(r);CHECK(deathPendingCount==1);
   objects[at<unsigned>(r,8)]=0;at<unsigned>(r,8)=objectTotal;itemFlags[objectTotal]=0;objects[objectTotal++]=r;
   graphRunCount=0;const long repeats=deathPassedRepeat,dropped=deathDropped;const unsigned calls=routineCalls;
   kill(r);CHECK(deathPendingCount==2&&graphRunCount==0&&deathPassedRepeat==repeats);
   deathPresentationTick(true);CHECK(deathDropped==dropped+1&&routineCalls==calls+1&&graphRunCount==1);
  }
  // The routine's event call lands on another body: not counted as the called body's, so the bridge makes its own.
  {
   const uintptr_t a=makeDummy(worldRange),b=makeDummy(worldRange);
   routineMode=RoutineRingsOther;routineOther=b;graphRunCount=0;m=mark();const long bridgeCalls=deathBridgeEventCalls;
   kill(a);deathPresentationTick(true);
   CHECK(runsOf(b,0x10c)==1&&runsOf(a,0x10c)==1&&deathBridgeEventCalls==bridgeCalls+1);
   CHECK(loggedAfter(m,"outcome=passed: inside the bridge's death call (another pawn)")==1&&loggedAfter(m,"the bridge made it: call=1 graph entered=yes")==1);
   routineMode=RoutineRings;routineOther=0;
  }
  const unsigned routinesSoFar=routineCalls;
  // The tick on another thread does nothing.
  const uintptr_t y=makeDummy(worldRange);
  kill(y);CHECK(deathPendingCount==1);
  onThread(otherThreadTick,nullptr);CHECK(routineCalls==routinesSoFar&&deathPendingCount==1);
  deathPresentationTick(true);CHECK(routineCalls==routinesSoFar+1&&deathPendingCount==0&&lastDelay()<5000);
  // Switched off with a death pending: the plain event call is counted in the status line.
  const uintptr_t z=makeDummy(worldRange);
  kill(z);const long plain=deathPlainEventCalls;
  CHECK(command(" off")&&statusField("plain-event-calls")==plain+1&&runsOf(z,0x10c)==1);
  // A depth left over (an exception in an earlier tick): "on" clears it, so a kill is remembered, not passed as inside.
  deathCallDepth=1;deathCallPawn=0x1234;
  CHECK(command(" on")&&deathCallDepth==0);
  const uintptr_t v=makeDummy(worldRange);graphRunCount=0;
  kill(v);CHECK(deathPendingCount==1&&graphRunCount==0);
  deathPresentationTick(true);CHECK(runsOf(v,0x10c)==1&&routineLast==v);
  // The proof does not take a pending-kill dummy as the live dummy.
  buildGame();freshRange();
  itemFlags[at<unsigned>(dummy1,8)]|=1u<<29;
  const uintptr_t fresh=makeDummy(worldRange);
  char want[64];snprintf(want,sizeof(want),"Death presentation proof: dummy=%llx ",(unsigned long long)fresh);
  m=mark();CHECK(command(" on")&&loggedAfter(m,want)==1&&loggedAfter(m,"dummies in the range world=1")==1);
  command(" off");
  // Twenty replaced dummies still waiting for the collector, before the live one: they do not crowd it out.
  buildGame();freshRange();
  itemFlags[at<unsigned>(dummy1,8)]|=1u<<29;
  for(int i=0;i<20;i++){const uintptr_t old=makeDummy(worldRange);itemFlags[at<unsigned>(old,8)]|=1u<<29;}
  const uintptr_t live=makeDummy(worldRange);
  snprintf(want,sizeof(want),"Death presentation proof: dummy=%llx ",(unsigned long long)live);
  m=mark();CHECK(command(" on")&&loggedAfter(m,want)==1);
  command(" off");
  CHECK(imageUnchanged());
 }
#if SPECTRE_PRESENTATION_BUILD>=65
 sectionSetup();
 choiceFile(nullptr,0);
 {char runtimeDir[MAX_PATH];snprintf(runtimeDir,sizeof(runtimeDir),"%sruntime",root);RemoveDirectoryA(runtimeDir);RemoveDirectoryA(root);}
#endif
 printf("20. the image: sealed throughout, never written\n");
 CHECK(imageWriteFaults==0);
 CHECK(imageUnchanged());
 if(failures){printf("FAIL: %d of %u checks failed\n",failures,checks);return 1;}
 printf("PASS: %u v%d death-presentation checks: the proof and its refusals, other entries untouched, rings while off and for bodies that do not qualify, the deferred death routine (rings, silent, faults), pawns gone before the tick, switching off and leaving with work pending, a second range entry, process exit, the routine at most once per body, the proof past replaced dummies, %sand a sealed fake image never written (the game was not started)\n",
        checks,SPECTRE_PRESENTATION_BUILD,SPECTRE_PRESENTATION_BUILD>=65?"the attempt after a completed range setup (on, not ready retried once a second for 30 s, other refusals final, the opt-out file, the commands, leaving, a fault, a second entry), ":"");
 return 0;
}
