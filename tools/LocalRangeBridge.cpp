// Local-only bridge for the verified 173322 client. No network functionality.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <wchar.h>
#include <stdarg.h>
#include <dbghelp.h>
#include "NativeRecoveryGates.h"
#include "LocalPresentationGate.h"
#include "LocalNativeCopy.h"
#ifndef SPECTRE_PRESENTATION_BUILD
#define SPECTRE_PRESENTATION_BUILD 49
#endif
#define SPECTRE_TEXT_INNER(x) #x
#define SPECTRE_TEXT(x) SPECTRE_TEXT_INNER(x)
static const char* root="C:/Users/FLP02/Documents/MineScape/SpectreMerge/";
static uintptr_t base;
static HINSTANCE module;
static HWND gameWindow;
static DWORD windowThread;
static WNDPROC previousWindowProc;
static bool timerInstalled=false, busy=false, lookupVerified=false;
static char previous[128]={};
// In-process range lifecycle: a setup batch runs every step in one game-thread
// pass. batchMode suppresses reflection dumps; commandOk reports a native step.
static bool batchMode=false, commandOk=false;
static LPTOP_LEVEL_EXCEPTION_FILTER priorFilter;
using TickComponentFn=void(__fastcall*)(uintptr_t,float,int,uintptr_t);
static TickComponentFn originalManagerTick;
static uintptr_t hookedManager=0;
static unsigned inputStages=0;
static recovery::NativeRecoveryGates recoveryGates;
static LocalPresentationGate presentationGate;
static uintptr_t localPresentationManager=0;
static unsigned localPresentationManagerIndex=0;
static unsigned historyPasses=0;
static LocalNativeCopy localTickCopy,localInterpolateCopy;
static uintptr_t nativeLocalManager=0;
static unsigned nativeLocalManagerIndex=0;
static uintptr_t* nativeLocalOriginalTable=nullptr;
static uintptr_t* nativeLocalTable=nullptr;
static uintptr_t localStateTable[65]={};
struct LocalStateBinding{uintptr_t object;unsigned index;};
static LocalStateBinding localStates[4096]={};
static unsigned localStateCount=0;
static uintptr_t localWeaponPlayerState=0;
static unsigned localWeaponPlayerStateIndex=0;
static void installTargetHitAbility(uintptr_t ability,uintptr_t weapon);
static void removeTargetHitAbilities();
static void removeProjectilePresentation();
static void removeOriginalOverlapIdentity();
static void removeOriginalPostProcess();
static void removeLocalServerCalls();
#if SPECTRE_PRESENTATION_BUILD>=64
static void removeDeathPresentation(const char* why);
#endif
struct FString { wchar_t* data; int count,capacity; };
static void log(const char* format,...) {
    char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/range-bridge.log",root);
    FILE* f=fopen(path,"a");if(!f)return;
    fprintf(f,"[%lu/%llu] ",GetCurrentThreadId(),GetTickCount64());
    va_list args;va_start(args,format);vfprintf(f,format,args);va_end(args);
    fputc('\n',f);fclose(f);
}
#include "LocalBlackBox.h"
static LONG WINAPI Crash(EXCEPTION_POINTERS* ep){
    blackBoxExit(2,ep->ExceptionRecord->ExceptionCode,reinterpret_cast<uint64_t>(ep->ExceptionRecord->ExceptionAddress));
    log("Unhandled exception=%lx address=%p",ep->ExceptionRecord->ExceptionCode,ep->ExceptionRecord->ExceptionAddress);
    char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/local-range-crash.dmp",root);
    HANDLE file=CreateFileA(path,GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
    if(file!=INVALID_HANDLE_VALUE){MINIDUMP_EXCEPTION_INFORMATION info={GetCurrentThreadId(),ep,FALSE};MiniDumpWriteDump(GetCurrentProcess(),GetCurrentProcessId(),file,MiniDumpNormal,&info,nullptr,nullptr);CloseHandle(file);}
    return priorFilter?priorFilter(ep):EXCEPTION_CONTINUE_SEARCH;
}
static uint64_t rol(uint64_t v,unsigned n){return (v<<n)|(v>>(64-n));}
static uint64_t ror(uint64_t v,unsigned n){return (v>>n)|(v<<(64-n));}
static unsigned objectCount(){uint32_t v=(*reinterpret_cast<uint32_t*>(base+0x8d81560)+0x813a3688u)^0xa841b301u;return(v>>29)|(v<<3);}
static uintptr_t objectAt(unsigned i){auto chunks=*reinterpret_cast<uintptr_t**>(base+0x8d81550);return rol(*reinterpret_cast<uint64_t*>(chunks[i>>16]+(i&65535)*24+16)+0x268ce681da535bc8ull,12)^0x0dce57e0bdef9364ull;}
static bool liveObject(uintptr_t object,unsigned index){
 return object&&index<objectCount()&&objectAt(index)==object&&*reinterpret_cast<unsigned*>(object+8)==index;
}
#if SPECTRE_PRESENTATION_BUILD>=64
// The flags of an object's item (bit 29: pending kill), read as the engine's event call
// reads them before it runs anything (image+0x3bbb310..0x3bbb361). LocalDeathPresentation.h.
static unsigned objectItemFlags(unsigned i){auto chunks=*reinterpret_cast<uintptr_t**>(base+0x8d81550);return *reinterpret_cast<uint32_t*>(chunks[i>>16]+(i&65535)*24+8);}
#endif
#include "LocalWeaponPresentation.h"
#include "LocalShotPresentation.h"
#include "LocalAimPresentation.h"
#include "LocalAimTrace.h"
static unsigned registerOriginalWeapon(uintptr_t weapon,uintptr_t playerState){
 // Recover the absent ASpectreWeapon registration override. The parent item
 // method targets the avatar ASC; the original weapon activation path targets
 // the weapon ASC. Specs and instances are constructed/owned by native GAS.
 if(!originalWeaponTable(weapon)||
    (*reinterpret_cast<unsigned*>(weapon+0x28)&0x10)||
    *reinterpret_cast<unsigned char*>(weapon+0x114)!=3)return 0;
 uintptr_t avatar=*reinterpret_cast<uintptr_t*>(weapon+0x368);
 if(!avatar||*reinterpret_cast<uintptr_t*>(avatar+0x100)!=playerState)return 0;
 uintptr_t state=*reinterpret_cast<uintptr_t*>(weapon+0x360);
 uintptr_t asc=*reinterpret_cast<uintptr_t*>(weapon+0xae0);
 if(!state||!asc||!*reinterpret_cast<unsigned char*>(state+0x31))return 0;
 if(!installOriginalWeaponPresentation(weapon))return 0;
 const unsigned classes[]={0x690,0x698,0x1390};
 const unsigned handles[]={0x328,0x380,0x7f8};
 unsigned granted=0;
 for(unsigned i=0;i<3;i++){
  uintptr_t field=*reinterpret_cast<uintptr_t*>(state+handles[i]);
  uintptr_t abilityClass=*reinterpret_cast<uintptr_t*>(weapon+classes[i]);
  if(!field||!abilityClass||*reinterpret_cast<int*>(field)!=-1)continue;
  alignas(16) unsigned char spec[0xe0]={};int handle=-1;
  reinterpret_cast<uintptr_t(__fastcall*)(void*,uintptr_t,int,int,uintptr_t)>(base+0x249d970)(spec,abilityClass,1,-1,weapon);
  reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t,int*,void*)>(base+0x248d650)(asc,&handle,spec);
  reinterpret_cast<void(__fastcall*)(void*)>(base+0x2461210)(spec);
  if(handle!=-1){
   auto writable=reinterpret_cast<int*(__fastcall*)(uintptr_t)>(base+0x30dee10)(state+handles[i]);
   *writable=handle;granted++;
  }
  log("Original weapon=%llx ability index=%u grant=%d",(unsigned long long)weapon,i,handle);
 }
 uintptr_t specs=*reinterpret_cast<uintptr_t*>(asc+0x4a8);
 int specCount=*reinterpret_cast<int*>(asc+0x4b0);
 if(specs&&specCount>0&&specCount<100){
  for(int i=0;i<specCount;i++){
   uintptr_t spec=specs+i*0xe0,instances=*reinterpret_cast<uintptr_t*>(spec+0x78);
   int n=*reinterpret_cast<int*>(spec+0x80);
   if(instances&&n>0&&n<16)for(int j=0;j<n;j++)
    installTargetHitAbility(*reinterpret_cast<uintptr_t*>(instances+j*8),weapon);
  }
 }
 return granted;
}
static bool verifyWeaponRegistration(){
 const unsigned char give[]={0x48,0x89,0x5c,0x24,0x10,0x48,0x89,0x6c,0x24,0x18};
 return !memcmp(reinterpret_cast<void*>(base+0x248d650),give,sizeof(give))&&
        *reinterpret_cast<uintptr_t*>(base+0x76ab4e8+0x908)==base+0x1a11940;
}
static void removeNativeLocal(){
#if SPECTRE_PRESENTATION_BUILD>=64
 // Before anything else is taken out: a pending death gets its plain event call.
 removeDeathPresentation("the range's native setup is removed");
#endif
 // The trace first: it puts back whichever table it found, then that one goes.
 aimTraceAbort();
 removeAimPresentationForRange();
 removeLocalServerCalls();
 removeOriginalPostProcess();
 removeOriginalShotPresentation();
 removeOriginalWeaponPresentation();
 removeProjectilePresentation();
 removeOriginalOverlapIdentity();
 removeTargetHitAbilities();
 localWeaponPlayerState=0;
 if(!nativeLocalManager)return;
 for(unsigned i=0;i<localStateCount;i++){
  auto& s=localStates[i];
  if(liveObject(s.object,s.index)&&*reinterpret_cast<uintptr_t**>(s.object+0x108)==localStateTable+1)
   *reinterpret_cast<uintptr_t*>(s.object+0x108)=base+0x76a47b8;
 }
 if(liveObject(nativeLocalManager,nativeLocalManagerIndex)&&*reinterpret_cast<uintptr_t**>(nativeLocalManager)==nativeLocalTable+1)
  *reinterpret_cast<uintptr_t**>(nativeLocalManager)=nativeLocalOriginalTable;
 nativeLocalManager=0;localStateCount=0;
 // The table stays allocated and is reused: an object that was not restored
 // above must still find valid entries behind its table pointer.
 localTickCopy.release();localInterpolateCopy.release();
 log("Removed local instance presentation; original executable unchanged");
}
static bool refreshNativeLocalGuard(){
 if(!nativeLocalManager)return false;
 if(!liveObject(nativeLocalManager,nativeLocalManagerIndex)){removeNativeLocal();localPresentationManager=0;return false;}
 if(*reinterpret_cast<unsigned char*>(nativeLocalManager+0xb94))return false;
 if(localWeaponPlayerState&&!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex))localWeaponPlayerState=0;
 return true;
}
static void refreshNativeLocalRange(unsigned begin,unsigned end){
 // Only live original state-machine interface tables with local authority.
 // New weapon/disc state machines keep their native simulation authority.
 for(unsigned i=begin;i<end;i++){
  bool registering=false;
  __try{
   uintptr_t object=objectAt(i);
   if(object&&*reinterpret_cast<unsigned*>(object+8)==i){installOriginalShotCueManager(object);installOriginalShotCue(object);}
   if(object&&*reinterpret_cast<unsigned*>(object+8)==i&&localWeaponPlayerState&&
      originalWeaponTable(object)){
    registering=true;registerOriginalWeapon(object,localWeaponPlayerState);registering=false;
   }
   if(!object||*reinterpret_cast<unsigned*>(object+8)!=i||
      *reinterpret_cast<uintptr_t*>(object+0x108)!=base+0x76a47b8||
      !*reinterpret_cast<unsigned char*>(object+0x31))continue;
   unsigned slot=localStateCount;
   for(unsigned j=0;j<localStateCount;j++)if(!liveObject(localStates[j].object,localStates[j].index)){slot=j;break;}
   if(slot>=4096)continue;
   localStates[slot]={object,i};if(slot==localStateCount)localStateCount++;
   *reinterpret_cast<uintptr_t**>(object+0x108)=localStateTable+1;
  }__except(EXCEPTION_EXECUTE_HANDLER){
   if(registering){localWeaponPlayerState=0;log("Disabled weapon initialization after exception");}
  }
 }
}
static void refreshNativeLocal(){
 if(!refreshNativeLocalGuard())return;
 refreshNativeLocalRange(0,objectCount());
}
// Routine discovery of new weapons/state machines during play. One full pass
// over the object array still completes every RefreshPeriodMs (the previous
// cadence), but a tick only walks the share of the array that the time since
// the last tick calls for. The window timer is not delivered at a steady rate
// (the first v51 run saw seconds between ticks at the welcome screen), so the
// share is measured in elapsed time, never in tick counts.
static const ULONGLONG RefreshPeriodMs=750;
static unsigned refreshCursor=0;
static ULONGLONG refreshLast=0;
static void refreshNativeLocalSlice(){
 const ULONGLONG now=GetTickCount64();
 ULONGLONG elapsed=refreshLast?now-refreshLast:RefreshPeriodMs;
 refreshLast=now;
 if(!refreshNativeLocalGuard())return;
 const unsigned count=objectCount();
 if(count>2000000||!count)return;
 if(elapsed>=RefreshPeriodMs){refreshNativeLocalRange(0,count);refreshCursor=0;return;}
 unsigned remaining=static_cast<unsigned>(static_cast<ULONGLONG>(count)*elapsed/RefreshPeriodMs)+1;
 while(remaining){
  if(refreshCursor>=count)refreshCursor=0;
  unsigned end=refreshCursor+remaining;
  if(end>count)end=count;
  refreshNativeLocalRange(refreshCursor,end);
  remaining-=end-refreshCursor;refreshCursor=end;
 }
}
// Every simulation frame passes through here on its way to the verified copy of
// the original tick; the only additions are the frame-pacing record and, while
// an `aimtrace` is running, one row of reads after the tick has returned.
static void __fastcall localManagerTickRecorded(uintptr_t manager,float delta,int tickType,uintptr_t tickFunction){
 blackBoxFrame(delta,tickType);
 reinterpret_cast<TickComponentFn>(localTickCopy.rawAddress())(manager,delta,tickType,tickFunction);
 aimTraceSample(manager,delta,tickType);
}
static bool installNativeLocal(uintptr_t manager){
 if(nativeLocalManager)return nativeLocalManager==manager;
 auto vt=*reinterpret_cast<uintptr_t**>(manager);
 auto stateVT=reinterpret_cast<uintptr_t*>(base+0x76a47b8);
 if(vt[109]!=base+LocalTickSpec.rva||stateVT[8]!=base+LocalInterpolateSpec.rva)return false;
 if(!localTickCopy.create(base,LocalTickSpec)){log("Local tick copy verification failed");return false;}
 if(!localInterpolateCopy.create(base,LocalInterpolateSpec)){localTickCopy.release();log("Local state copy verification failed");return false;}
 if(!nativeLocalTable)nativeLocalTable=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,257*sizeof(uintptr_t)));
 if(!nativeLocalTable){localTickCopy.release();localInterpolateCopy.release();return false;}
 memcpy(nativeLocalTable,vt-1,257*sizeof(uintptr_t));nativeLocalTable[110]=reinterpret_cast<uintptr_t>(localManagerTickRecorded);blackBoxResetFramePacing();
 memcpy(localStateTable,stateVT-1,sizeof(localStateTable));localStateTable[9]=localInterpolateCopy.address();
 nativeLocalOriginalTable=vt;nativeLocalManager=manager;nativeLocalManagerIndex=*reinterpret_cast<unsigned*>(manager+8);
 *reinterpret_cast<uintptr_t**>(manager)=nativeLocalTable+1;
 refreshNativeLocal();
 log("Local original-function copies installed states=%u tick=%llx interpolation=%llx",localStateCount,(unsigned long long)localTickCopy.address(),(unsigned long long)localInterpolateCopy.address());
 return true;
}
static bool nameAt(uintptr_t fname,char* output,int capacity){
    FString s={};
    reinterpret_cast<void(__fastcall*)(void*,FString*)>(base+0x396aea0)(reinterpret_cast<void*>(fname),&s);
    if(!s.data||s.count<1||s.count>4096)return false;
    int n=WideCharToMultiByte(CP_UTF8,0,s.data,s.count-1,output,capacity-1,nullptr,nullptr);
    reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(s.data);
    if(n==0){output[0]=0;return false;}output[n]=0;return true;
}
static bool safeName(uintptr_t object,char* output,int capacity){
    __try{return nameAt(object+12,output,capacity);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
static void notifyLocalProjectile(uintptr_t actor);
static void clearLocalProjectileContext();
#include "LocalOverlapIdentity.h"
#include "LocalPostProcessPresentation.h"
#include "LocalProjectilePresentation.h"
struct Found{uintptr_t pc,statics,lookup,travel,world,getPawn,isFirstPerson,updateMeshes,updateView,restart,runScript,expose,manager,contexts[8];unsigned contextCount;};
static Found cachedRangeFound={};
static LocalStateBinding cachedRangeObjects[21]={};
static unsigned cachedRangeObjectCount=0;
static bool cachedRangeLookupValid(){
 if(!nativeLocalManager||cachedRangeFound.manager!=nativeLocalManager||!cachedRangeFound.world||!cachedRangeFound.contextCount)return false;
 for(unsigned i=0;i<cachedRangeObjectCount;i++)if(!liveObject(cachedRangeObjects[i].object,cachedRangeObjects[i].index))return false;
 return cachedRangeObjectCount!=0;
}
static void cacheRangeLookup(const Found& f){
 cachedRangeFound=f;cachedRangeObjectCount=0;
 const uintptr_t entries[]={f.pc,f.statics,f.lookup,f.travel,f.world,f.getPawn,f.isFirstPerson,f.updateMeshes,f.updateView,f.restart,f.runScript,f.expose,f.manager};
 for(auto o:entries)if(o)cachedRangeObjects[cachedRangeObjectCount++]={o,*reinterpret_cast<unsigned*>(o+8)};
 for(unsigned i=0;i<f.contextCount;i++)cachedRangeObjects[cachedRangeObjectCount++]={f.contexts[i],*reinterpret_cast<unsigned*>(f.contexts[i]+8)};
}
static void properties(uintptr_t cls,FILE* file){
    uintptr_t field=*reinterpret_cast<uintptr_t*>(cls+0x58)^0xe1c92a4f461f78feull;
    char parent[512]={};safeName(cls,parent,sizeof(parent));
    for(int i=0;field&&i<512;i++){
        char name[512]={};if(!nameAt(field+0x28,name,sizeof(name)))break;
        fprintf(file,"%s\t%s\t%llx\t%d\t%d\t",parent,name,(unsigned long long)field,*reinterpret_cast<int*>(field+0x4c),*reinterpret_cast<int*>(field+0x3c));
        for(unsigned j=0;j<160;j++)fprintf(file,"%02x",reinterpret_cast<unsigned char*>(field)[j]);fputc('\n',file);
        field=*reinterpret_cast<uintptr_t*>(field+0x20);
    }
}
static Found scan(bool dump){
    // Launcher status checks run during play. Reuse identity-checked range
    // objects instead of converting every UObject name on the game thread.
    // Explicit dumps, menu startup, travel and invalidation still scan normally.
    if(!dump&&cachedRangeLookupValid())return cachedRangeFound;
    Found found={};unsigned count=objectCount();if(count>2000000)return found;
    FILE* f=nullptr;FILE* pf=nullptr;if(dump){char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/range-objects.tsv",root);f=fopen(path,"w");snprintf(path,sizeof(path),"%slogs/range-properties.tsv",root);pf=fopen(path,"w");}
    for(unsigned i=0;i<count;i++){
        __try{
            uintptr_t o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)continue;
            char name[2048];if(!safeName(o,name,sizeof(name)))continue;
            uintptr_t outer=*reinterpret_cast<uintptr_t*>(o+32);
            if(f)fprintf(f,"%u\t%llx\t%llx\t%llx\t%s\n",i,(unsigned long long)o,(unsigned long long)*reinterpret_cast<uintptr_t*>(o+24),(unsigned long long)outer,name);
            if(strncmp(name,"BP_SpectrePlayerControllerForMenu_C_",36)==0)found.pc=o;
            if(strcmp(name,"Default__GameplayStatics")==0)found.statics=o;
            if(strcmp(name,"ClientTravelInternal")==0)found.travel=o;
            if(strcmp(name,"K2_GetPawn")==0)found.getPawn=o;
            if(strcmp(name,"IsFirstPerson")==0)found.isFirstPerson=o;
            if(strcmp(name,"OnUpdatePawnMeshes")==0)found.updateMeshes=o;
            if(strcmp(name,"OnRep_CurrentViewTarget")==0)found.updateView=o;
            if(strcmp(name,"ClientRestart")==0)found.restart=o;
            if(strncmp(name,"FixedTickManagerComponent_",26)==0){char c[128]={};if(safeName(*reinterpret_cast<uintptr_t*>(o+24),c,sizeof(c))&&strcmp(c,"FixedTickManagerComponent")==0)found.manager=o;}
            if(strncmp(name,"JavascriptContext_",18)==0&&found.contextCount<8)found.contexts[found.contextCount++]=o;
            if(strcmp(name,"^AASDIXzE+cyDb0J5s4ehyZuq0")==0)found.runScript=o;
            if(strcmp(name,"^AAMDWy0BkfOp4WE1K-QVFAOs2")==0)found.expose=o;
            if(strcmp(name,"ShootingRange_P")==0){char c[256];if(safeName(*reinterpret_cast<uintptr_t*>(o+24),c,sizeof(c))&&strcmp(c,"World")==0)found.world=o;}
            if(pf&&(strcmp(name,"SpectrePlayerPawn")==0||strcmp(name,"SpectrePlayerController")==0||strcmp(name,"PlayerController")==0||strcmp(name,"Pawn")==0||strcmp(name,"PrimitiveComponent")==0||strcmp(name,"SceneComponent")==0||strcmp(name,"Actor")==0||strcmp(name,"K2_GetPawn")==0||strcmp(name,"IsFirstPerson")==0||strcmp(name,"OnUpdatePawnMeshes")==0||strcmp(name,"OnRep_CurrentViewTarget")==0))properties(o,pf);
            if(strcmp(name,"GetPlayerController")==0){char parent[256];if(safeName(outer,parent,sizeof(parent))&&strcmp(parent,"GameplayStatics")==0)found.lookup=o;}
        }__except(EXCEPTION_EXECUTE_HANDLER){}
    }
    if(f)fclose(f);if(pf)fclose(pf);
    log("Objects=%u pc=%llx statics=%llx lookup=%llx travel=%llx",count,(unsigned long long)found.pc,(unsigned long long)found.statics,(unsigned long long)found.lookup,(unsigned long long)found.travel);
    cacheRangeLookup(found);
    return found;
}
static bool invoke(uintptr_t object,uintptr_t function,void* params,unsigned expectedSize){
    if(!object||!function)return false;
    unsigned size=*reinterpret_cast<unsigned short*>(function+0xec);
    if(size!=expectedSize){log("Parameter size mismatch %u/%u",size,expectedSize);return false;}
    uint64_t wrapped=ror(function^0x47c3c2da1859da13ull,22)+0x600f3d5c7368ca10ull;
    __try{
        reinterpret_cast<void(__fastcall*)(uintptr_t,uint64_t*,void*)>(base+0x3bbb2b0)(object,&wrapped,params);
        return true;
    }__except(EXCEPTION_EXECUTE_HANDLER){log("ProcessEvent exception=%lx",GetExceptionCode());return false;}
}
// Event-only handoff to the range's missing explosion-actor factory. Contexts
// are captured during setup and identity-checked; no polling or simulation edits.
static LocalStateBinding projectileContexts[8]={},projectileExpose={},projectileRunScript={};
static unsigned projectileContextCount=0;
static void clearLocalProjectileContext(){projectileContextCount=0;projectileExpose={};projectileRunScript={};}
static bool configureLocalProjectileContext(const Found& f){
 clearLocalProjectileContext();
 if(!f.expose||!f.runScript||!f.contextCount||f.contextCount>8||
    *reinterpret_cast<unsigned short*>(f.expose+0xec)!=24||*reinterpret_cast<unsigned short*>(f.runScript+0xec)!=40)return false;
 projectileExpose={f.expose,*reinterpret_cast<unsigned*>(f.expose+8)};
 projectileRunScript={f.runScript,*reinterpret_cast<unsigned*>(f.runScript+8)};
 for(unsigned i=0;i<f.contextCount;i++)projectileContexts[projectileContextCount++]={f.contexts[i],*reinterpret_cast<unsigned*>(f.contexts[i]+8)};
 return true;
}
static void notifyLocalProjectile(uintptr_t actor){
 char className[128]={};
 if(!safeName(*reinterpret_cast<uintptr_t*>(actor+24),className,sizeof(className))||
    (strcmp(className,"GAP_AreaControl_VisionBlocker_C")&&strcmp(className,"GAP_AreaControl_Secondary_C")&&strcmp(className,"GAP_Soldier_Splinter_C"))||
    !liveObject(projectileExpose.object,projectileExpose.index)||!liveObject(projectileRunScript.object,projectileRunScript.index))return;
 for(unsigned i=0;i<projectileContextCount;i++){
  const auto& ctx=projectileContexts[i];if(!liveObject(ctx.object,ctx.index))continue;
  wchar_t name[]=L"LocalRangeSpawnedProjectile";
  struct Expose{FString name;uintptr_t object;} ep={{name,(int)_countof(name),(int)_countof(name)},actor};
  if(!invoke(ctx.object,projectileExpose.object,&ep,24))continue;
  wchar_t source[]=L"(function(){if(typeof GWorld==='undefined'||!global.localGrenadeFactory)return 'Inactive';return global.localGrenadeFactory.bind(LocalRangeSpawnedProjectile);})();";
  struct Script{FString source;unsigned char options[8];FString result;} p={{source,(int)_countof(source),(int)_countof(source)},{0},{}};
  const bool ok=invoke(ctx.object,projectileRunScript.object,&p,40);
  if(p.result.data){if(p.result.count>0&&p.result.count<256)log("Local projectile event binding call=%d result=%ls",ok,p.result.data);reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(p.result.data);}
  ep.object=0;invoke(ctx.object,projectileExpose.object,&ep,24);
 }
}
#include "LocalTargetHits.h"
#include "LocalServerCalls.h"
#include "LocalDiagnostics.h"
#include "LocalStackSampler.h"
#if SPECTRE_PRESENTATION_BUILD>=64
#include "LocalDeathPresentation.h"
#endif
static void recycleLocalHistory(){
    if(!localPresentationManager)return;
    uintptr_t m=localPresentationManager;
    if(localPresentationManagerIndex>=objectCount()||objectAt(localPresentationManagerIndex)!=m||*reinterpret_cast<unsigned*>(m+8)!=localPresentationManagerIndex){localPresentationManager=0;return;}
    if(*reinterpret_cast<unsigned char*>(m+0xb94))return;
    auto groups=*reinterpret_cast<uintptr_t**>(m+0xaf8);
    int count=*reinterpret_cast<int*>(m+0xb00),frame=*reinterpret_cast<int*>(m+0x1e0);
    if(!groups||count<1||count>4096)return;
    unsigned removed=0,maxRetained=0;
    for(int i=0;i<count;i++){
        *reinterpret_cast<unsigned char*>(groups[i]+0xb8)=1;
        *reinterpret_cast<unsigned char*>(groups[i]+0xb9)=0;
        if(frame<512)continue;
        uintptr_t holder=*reinterpret_cast<uintptr_t*>(groups[i]+0x128);
        if(!holder||!*reinterpret_cast<unsigned char*>(holder+0x220c)||!*reinterpret_cast<unsigned char*>(holder+0x220d))continue;
        int n=*reinterpret_cast<int*>(holder+0x1e8),presentation=*reinterpret_cast<int*>(holder+0x1a4c);
        auto frames=*reinterpret_cast<uintptr_t**>(holder+0x1e0);
        if(!frames||n<257||n>500000)continue;
        int cutoff=frame-256;if(presentation-2<cutoff)cutoff=presentation-2;
        int trim=0;
        while(trim<n-256&&*reinterpret_cast<int*>(frames[trim])<cutoff)trim++;
        if(trim){
            // Original build-173322 history removal returns frames to its own pool.
            // Keep four seconds and both interpolation endpoints. No physics changes.
            reinterpret_cast<void(__fastcall*)(uintptr_t,int,int)>(base+0x229ce00)(holder,0,trim);
            removed+=trim;
        }
        if(static_cast<unsigned>(n-trim)>maxRetained)maxRetained=n-trim;
    }
    if((historyPasses++%80)==0)log("Local history recycled=%u maxRetained=%u frame=%d",removed,maxRetained,frame);
}
static void collectLocalInput(uintptr_t manager,float delta){
    // The shipping client omits this input-collection phase for authoritative worlds.
    // Reproduce its existing phase-2 loop (0x2272004) for our standalone world.
    if(!*reinterpret_cast<unsigned char*>(manager+0xb80)||
       !*reinterpret_cast<unsigned char*>(manager+0x2e3))return;
    auto groups=*reinterpret_cast<uintptr_t**>(manager+0xaf8);
    int count=*reinterpret_cast<int*>(manager+0xb00);
    if(!groups||count<1||count>4096)return;
    if(!(delta>0.f&&delta<.25f))delta=*reinterpret_cast<float*>(manager+0x1c8);
    int frame=*reinterpret_cast<int*>(manager+0x1e0);
    float remaining=*reinterpret_cast<float*>(manager+0x1d8);
    void* args[]={&delta,&frame,&remaining};
    unsigned char phase=*reinterpret_cast<unsigned char*>(manager+0x200);
    *reinterpret_cast<unsigned char*>(manager+0x200)=2;
    int processed=0;
    for(int i=0;i<count;i++){
        uintptr_t group=groups[i];
        if(!group||!(*reinterpret_cast<unsigned*>(group+0x190)&1))continue;
        uintptr_t input=*reinterpret_cast<uintptr_t*>(group+0x130);
        if(input&&*reinterpret_cast<unsigned char*>(input+0xf8)){
            uintptr_t iface=input+0xb8;
            auto vt=*reinterpret_cast<uintptr_t**>(iface);
            reinterpret_cast<void(__fastcall*)(uintptr_t,float,int,float)>(vt[4])(iface,delta,frame,remaining);
            processed++;
        }
        reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t,void*,void*)>(base+0x2277270)(group,0,args,args);
    }
    *reinterpret_cast<unsigned char*>(manager+0x200)=phase;
    if(inputStages++<3)log("Local input phase frame=%d groups=%d inputs=%d delta=%f",frame,count,processed,delta);
}
static void __fastcall LocalManagerTick(uintptr_t manager,float delta,int tickType,uintptr_t tickFunction){
    __try{collectLocalInput(manager,delta);}
    __except(EXCEPTION_EXECUTE_HANDLER){if(inputStages++<10)log("Local input phase exception=%lx",GetExceptionCode());}
    originalManagerTick(manager,delta,tickType,tickFunction);
}
static void installLocalInput(uintptr_t manager){
    if(manager==hookedManager)return;
    auto vt=*reinterpret_cast<uintptr_t**>(manager);
    if(vt[109]!=base+0x2270890){log("Local input tick identity mismatch");return;}
    // Only this instance's table changes. Preserve RTTI and every original entry.
    auto allocation=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,257*sizeof(uintptr_t)));
    if(!allocation)return;
    memcpy(allocation,vt-1,257*sizeof(uintptr_t));
    originalManagerTick=reinterpret_cast<TickComponentFn>(vt[109]);
    allocation[110]=reinterpret_cast<uintptr_t>(LocalManagerTick);
    InterlockedExchangePointer(reinterpret_cast<void* volatile*>(manager),allocation+1);
    hookedManager=manager;inputStages=0;
    log("Installed local input phase on manager=%llx",(unsigned long long)manager);
}
static bool lifeBegin(const char* text);
static VOID CALLBACK Timer(HWND,UINT,UINT_PTR,DWORD);
// The fixed-tick manager carries its own frame limiter (manager+0x148; table at
// image+0x7496e50; routine 0x2273320). The engine asks it first on every frame:
// when it is enabled it sleeps until the next simulation step and the engine's
// normal frame-rate handling (t.MaxFPS, the player's Frame Rate Limit setting)
// is skipped. The manager's start-up routine (0x226b7b0) enables it only when
// the manager's owner has the authority role, which is how a dedicated server
// paces itself; on a player's machine the owner is not the authority and the
// limiter stays off. Here the owner is the authority, so the whole game was
// held to about 62 frames a second, with an extra short frame whenever the
// whole-millisecond sleep woke early (measured November 27, 2026: 90% of game
// thread samples inside this sleep; t.MaxFPS without effect).
// Client pacing clears the limiter's enabled byte and its remembered wait.
static bool setLocalFramePacing(bool client){
    __try{
        if(!nativeLocalManager||!liveObject(nativeLocalManager,nativeLocalManagerIndex)){log("Frame pacing unchanged: no live fixed-tick manager");return false;}
        if(*reinterpret_cast<uintptr_t*>(nativeLocalManager+0x148)!=base+0x7496e50){log("Frame pacing unchanged: limiter not recognized");return false;}
        const unsigned char before=*reinterpret_cast<unsigned char*>(nativeLocalManager+0x168);
        *reinterpret_cast<unsigned char*>(nativeLocalManager+0x168)=client?0:1;
        if(client)*reinterpret_cast<float*>(nativeLocalManager+0x164)=0.0f;
        log("Frame pacing=%s limiter enabled %u -> %u interval=%f authority=%u",client?"client":"server",before,client?0:1,
            *reinterpret_cast<float*>(nativeLocalManager+0x160),*reinterpret_cast<unsigned char*>(nativeLocalManager+0xb80));
        blackBoxMark("frame pacing %s",client?"client":"server");
        return true;
    }__except(EXCEPTION_EXECUTE_HANDLER){log("Frame pacing change failed=%lx",GetExceptionCode());return false;}
}
static void command(const char* text){
    log("Command=%s",text);
    // Unattended diagnostics that need no object scan.
    if(strstr(text,":frametrace")){blackBoxDumpFrames(root);log("Frame trace written");return;}
    if(strstr(text,":stacksample")){startStackSampler();log("Stack sampler started");return;}
    if(const char* dump=strstr(text,":dumpcode ")){dumpNativeCode(dump+10);return;}
    if(strstr(text,":cuecensus")){commandOk=startCueCensus();return;}
#if SPECTRE_PRESENTATION_BUILD>=63
    // One "Overlap census:" line (LocalOverlapIdentity.h), read by the runner's 'overlapcensus' stage.
    if(strstr(text,":overlapcensus")){commandOk=overlapCensus();return;}
#endif
#if SPECTRE_PRESENTATION_BUILD>=64
    // `deathpresentation on|off|status` (LocalDeathPresentation.h); one status line each, read by the
    // runner's 'deathon', 'deathoff' and 'deathstatus' stages. The range lookup is the cached one.
    if(const char* death=strstr(text,":deathpresentation")){
        blackBoxMark("death presentation%.12s",death+18);
        // Only 'on' needs the range world; 'off' and 'status' make no object lookup at all.
        const char* word=death+18;while(*word==' ')word++;
        uintptr_t world=0;
        if(!strncmp(word,"on",2)&&(word[2]==0||word[2]==' ')){Found f=scan(false);world=f.world;}
        commandOk=deathPresentationCommand(death+18,world);
        return;
    }
#endif
    if(const char* pacing=strstr(text,":pacing ")){commandOk=setLocalFramePacing(strstr(pacing,"client")!=nullptr);return;}
    if(const char* period=strstr(text,":timerperiod ")){
        const int ms=atoi(period+13);
        if(ms>=10&&ms<=5000&&gameWindow){SetTimer(gameWindow,0x53504543,static_cast<UINT>(ms),Timer);log("Window timer period=%d ms",ms);}
        return;
    }
    if(blackBox){
        const char* name=strchr(text,':');name=name?name+1:text;
        if(strcmp(name,"script")){blackBoxMark("command %s",name);}
        else{blackBox->scripts++;blackBox->lastScriptTick=GetTickCount64();}
    }
    // Routine menu polling must not rewrite multi-megabyte reflection dumps.
    // Explicit status/recovery commands still capture those diagnostics.
    commandOk=false;
    const bool diagnostic=strstr(text,":symbols")||strstr(text,":aimstate")||strstr(text,":servercalls")||strstr(text,":aimtrace")||strstr(text,":aimpresentation ");
    Found f=scan(!batchMode&&!diagnostic&&strstr(text,":script")==nullptr&&strstr(text,":weaponpresentationstatus")==nullptr);
#ifdef SPECTRE_WEAPON_FX_CANDIDATE
    if(strstr(text,":weaponpresentationstatus")){
        unsigned bound=0,equippedBodies=0;
        uintptr_t equippedOwners[2]={};
        for(unsigned i=0;i<localWeaponBindingCount;i++){
            const auto& w=localWeaponBindings[i];
            if(!liveObject(w.object,w.index)||*reinterpret_cast<uintptr_t**>(w.object)!=localWeaponTable+1)continue;
            bound++;
            // Count real equipped weapons on distinct local avatar owners, not
            // two inventory items that might both belong to the same body.
            __try {
                const uintptr_t owner=*reinterpret_cast<uintptr_t*>(w.object+0x370);
                const uintptr_t avatar=*reinterpret_cast<uintptr_t*>(w.object+0x368);
                if(owner&&avatar&&liveObject(owner,*reinterpret_cast<unsigned*>(owner+8))&&
                   *reinterpret_cast<uintptr_t*>(owner+0x5c8)==w.object&&
                   *reinterpret_cast<uintptr_t*>(owner+0xc50)==avatar&&
                   *reinterpret_cast<uintptr_t*>(avatar+0x100)==localWeaponPlayerState&&
                   owner!=equippedOwners[0]&&owner!=equippedOwners[1]&&equippedBodies<2)
                    equippedOwners[equippedBodies++]=owner;
            } __except(EXCEPTION_EXECUTE_HANDLER) { }
        }
        const bool ok=f.world&&f.manager&&nativeLocalManager==f.manager&&
            liveObject(nativeLocalManager,nativeLocalManagerIndex)&&
            liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex)&&
            localWeaponTickCopy.address()&&localWeaponEffectsCopy.address()&&
            !localWeaponEffectsFailed&&equippedBodies==2;
        const char* candidateVersion="v48";
        bool firingConfigured=false;
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
        candidateVersion="v" SPECTRE_TEXT(SPECTRE_PRESENTATION_BUILD);
        firingConfigured=ok&&localWeaponFireCopy.address()&&localWeaponSoundCopy.address()&&localWeaponStopCopy.address();
#endif
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/native-weapon-presentation-result.json",root);
        FILE* result=fopen(path,"w");
        commandOk=ok;
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
        commandOk=firingConfigured;
#endif
        if(result){fprintf(result,"{\"request\":\"%s\",\"configured\":%s,\"candidate\":\"%s\",\"firingConfigured\":%s,\"boundWeapons\":%u,\"equippedBodies\":%u,\"verificationFailed\":%s,\"gameplayVerified\":false}",text,ok?"true":"false",candidateVersion,firingConfigured?"true":"false",bound,equippedBodies,localWeaponEffectsFailed?"true":"false");fclose(result);}
        return;
    }
#endif
    if(strstr(text,":recoverystop")) { localPresentationManager=0; removeNativeLocal();log("Recovery gates removed=%d presentation=%d",recoveryGates.remove(),presentationGate.remove()); return; }
    if(strstr(text,":recoverybase") || strstr(text,":recoveryscheduler") || strstr(text,":recoverylocal")) {
        const bool candidate=strstr(text,":recoveryscheduler")!=nullptr;
        const bool localCopy=strstr(text,":recoverylocal")!=nullptr;
        const char* error="";
        bool ok=false;
        struct RecoveryLookup { uintptr_t world; int index,pad; uintptr_t result; } lookup={f.world,0,0,0};
        uintptr_t input=0;
        if(f.world && invoke(f.statics,f.lookup,&lookup,24) && lookup.result)
            input=*reinterpret_cast<uintptr_t*>(lookup.result+0x888);
#if SPECTRE_PRESENTATION_BUILD>=63
        // The scheduler route writes 12 bytes of the game's code (NativeRecoveryGates.h);
        // from v63 the route is refused and nothing is written.
        if(candidate) error="the recovery scheduler route is refused: this build writes nothing into the game image";
        else
#endif
        if(GetCurrentThreadId()!=windowThread) error="Not on the game window thread";
        else if(!f.world || !f.manager) error="Original range world or manager missing";
        else if(!input || *reinterpret_cast<uintptr_t*>(input+0x230)!=f.manager) error="Range controller and simulation manager do not match";
        else if(hookedManager) error="Restart to remove the older input hook first";
        else if(!*reinterpret_cast<unsigned char*>(f.manager+0xb80)) error="Restart to restore original authority first";
        else if(*reinterpret_cast<float*>(f.manager+0x1c4)!=62.5f) error="Unexpected fixed simulation rate";
        else if(*reinterpret_cast<unsigned char*>(f.manager+0xb94)) error="Cannot change scheduling during a tick";
        else if((*reinterpret_cast<uintptr_t**>(f.manager))[109]!=base+0x2270890) error="Unexpected tick implementation";
#if SPECTRE_PRESENTATION_BUILD>=63
        // No call of NativeRecoveryGates::install is compiled into v63.
        else if(!(localCopy?installNativeLocal(f.manager):recoveryGates.remove())) error="Native scheduling instruction verification or installation failed";
#else
        else if(!(localCopy?installNativeLocal(f.manager):(candidate?recoveryGates.install(base,f.manager):recoveryGates.remove()))) error="Native scheduling instruction verification or installation failed";
#endif
        else {
            *reinterpret_cast<unsigned char*>(f.manager+0x2e3)=1;
            reinterpret_cast<void(__fastcall*)(uintptr_t,bool)>(base+0x5cff5d0)(f.manager+0x38,true);
            ok=true;
        }
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/native-recovery-result.json",root);
        FILE* result=fopen(path,"w");
        if(result){fprintf(result,"{\"request\":\"%s\",\"configured\":%s,\"mode\":\"%s\",\"gameplayVerified\":false,\"error\":\"%s\"}",text,ok?"true":"false",localCopy?"NativeLocal":(candidate?"NativeRecovery":"Baseline"),error);fclose(result);}
        log("Recovery configured=%d candidate=%d reason=%s",ok,candidate,error);
        if(!ok)return;
        commandOk=true;
    }
    if(strstr(text,":overlapidentity")){
        bool ok=nativeLocalManager==f.manager&&configureOriginalOverlapIdentity(f.world);
        log("Original overlap identity setup=%d",ok);
        commandOk=ok;
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/native-overlap-result.json",root);
        FILE* result=fopen(path,"w");if(result){fprintf(result,"{\"request\":\"%s\",\"configured\":%s}",text,ok?"true":"false");fclose(result);}
        return;
    }
    if(strstr(text,":offline")){
        if(recoveryGates.installed()){log("Restart before using an older simulation experiment");return;}
        // Build 173322's local authority already owns a complete state-holder list,
        // but the client-only startup leaves the time-synchronization-ready bit clear.
        // TickComponent (RVA 0x2270890) returns before simulation unless +0x2e3 is set.
        // This changes instance state only, never executable code or network services.
        if(!f.world||!f.manager){log("Offline simulation manager unavailable");return;}
        const bool authority=*reinterpret_cast<unsigned char*>(f.manager+0xb80)!=0;
        const float rate=*reinterpret_cast<float*>(f.manager+0x1c4);
        if(!authority||rate!=62.5f){log("Offline simulation guard rejected authority=%d rate=%f",authority,rate);return;}
        log("Offline simulation ready=%u frame=%d",*reinterpret_cast<unsigned char*>(f.manager+0x2e3),*reinterpret_cast<int*>(f.manager+0x1e0));
        *reinterpret_cast<unsigned char*>(f.manager+0x2e3)=1;
        reinterpret_cast<void(__fastcall*)(uintptr_t,bool)>(base+0x5cff5d0)(f.manager+0x38,true);
        if(strstr(text,":offlineclient")){
            // Use the client scheduler's collection and presentation phases while
            // the standalone world's actors retain their existing authority.
            *reinterpret_cast<unsigned char*>(f.manager+0xb80)=0;
            log("Enabled local client collection/presentation scheduler");
        }else installLocalInput(f.manager);
    }
    if(strstr(text,":script")){
        uintptr_t scriptPC=0,scriptPawn=0;
        if(f.world){struct Lookup{uintptr_t world;int index,pad;uintptr_t result;} lp={f.world,0,0,0};if(invoke(f.statics,f.lookup,&lp,24)){scriptPC=lp.result;if(scriptPC)invoke(scriptPC,f.getPawn,&scriptPawn,8);}}
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/local-probe.js",root);FILE* sf=fopen(path,"rb");if(!sf)return;
        char source[65536]={};size_t len=fread(source,1,sizeof(source)-1,sf);fclose(sf);
        wchar_t script[65536];int chars=MultiByteToWideChar(CP_UTF8,0,source,(int)len,script,65535);if(chars<=0)return;script[chars]=0;
        snprintf(path,sizeof(path),"%slogs/local-script-result.txt",root);FILE* out=fopen(path,"w");
        for(unsigned i=0;i<f.contextCount;i++){
            if(f.world&&f.expose){
                const wchar_t* names[]={L"LocalRangeWorld",L"LocalRangeController",L"LocalRangePawn"};uintptr_t objects[]={f.world,scriptPC,scriptPawn};
                for(int j=0;j<3;j++){struct Expose{FString name;uintptr_t object;} ep={{const_cast<wchar_t*>(names[j]),(int)wcslen(names[j])+1,(int)wcslen(names[j])+1},objects[j]};invoke(f.contexts[i],f.expose,&ep,24);}
            }
            struct Params{FString script;unsigned char options[8];FString result;} params={{script,chars+1,chars+1},{0},{}};
            bool ok=invoke(f.contexts[i],f.runScript,&params,40);
            log("Script context=%llx call=%d resultChars=%d",(unsigned long long)f.contexts[i],ok,params.result.count);
            if(out&&params.result.data&&params.result.count>0&&params.result.count<1000000){
                int bytes=WideCharToMultiByte(CP_UTF8,0,params.result.data,params.result.count-1,nullptr,0,nullptr,nullptr);
                char* utf8=static_cast<char*>(HeapAlloc(GetProcessHeap(),0,bytes+1));if(utf8){WideCharToMultiByte(CP_UTF8,0,params.result.data,params.result.count-1,utf8,bytes,nullptr,nullptr);utf8[bytes]=0;fprintf(out,"Context %llx:\n%s\n",(unsigned long long)f.contexts[i],utf8);HeapFree(GetProcessHeap(),0,utf8);}
                reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(params.result.data);
            }
        }
        if(out){fprintf(out,"Completed %s\n",text);fclose(out);}return;
    }
    if((!f.pc&&!f.world)||!f.statics||!f.lookup||!f.travel){log("Required objects unavailable");return;}
    struct Lookup{uintptr_t world;int index;int pad;uintptr_t result;} p={f.pc?f.pc:f.world,0,0,0};
    if(!invoke(f.statics,f.lookup,&p,24)){lookupVerified=false;return;}
    lookupVerified=p.result&&(f.pc?p.result==f.pc:true);f.pc=p.result;
    log("Player lookup=%llx verified=%d",(unsigned long long)p.result,lookupVerified);
    if(lookupVerified&&f.world){
        uintptr_t pawn=0;invoke(f.pc,f.getPawn,&pawn,8);
        char name[256]={};safeName(f.pc,name,sizeof(name));log("Controller=%s Pawn=%llx",name,(unsigned long long)pawn);
        if(pawn){unsigned char first=0;invoke(pawn,f.isFirstPerson,&first,1);safeName(pawn,name,sizeof(name));log("Pawn=%s firstPerson=%u",name,first);}
        auto pcvt=*reinterpret_cast<uintptr_t**>(f.pc);
        uintptr_t view=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(pcvt[0x6d8/8])(f.pc);
        bool local=reinterpret_cast<bool(__fastcall*)(uintptr_t)>(pcvt[0x6e8/8])(f.pc);
        log("Camera target=%llx local=%d currentTarget=%llx appliedTarget=%llx",(unsigned long long)view,local,(unsigned long long)*reinterpret_cast<uintptr_t*>(f.pc+0x980),(unsigned long long)*reinterpret_cast<uintptr_t*>(f.pc+0x970));
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/range-player.json",root);FILE* fstate=fopen(path,"w");if(fstate){fprintf(fstate,"{\"pc\":\"%llx\",\"pawn\":\"%llx\",\"world\":\"%llx\"}",(unsigned long long)f.pc,(unsigned long long)pawn,(unsigned long long)f.world);fclose(fstate);}
        if((strstr(text,":view")||strstr(text,":offline")||strstr(text,":recovery"))&&pawn&&local){
            *reinterpret_cast<uintptr_t*>(f.pc+0x980)=pawn;
            log("Update view=%d",invoke(f.pc,f.updateView,nullptr,0));
            unsigned char first=0;invoke(pawn,f.isFirstPerson,&first,1);log("First person after view update=%u",first);
        }
        if(strstr(text,":restart")&&pawn&&local){log("ClientRestart=%d",invoke(f.pc,f.restart,&pawn,8));}
        if(diagnostic&&pawn&&local&&nativeLocalManager==f.manager){
            // Unattended diagnostics only (see LocalDiagnostics.h, LocalServerCalls.h).
            uintptr_t bodies[4]={pawn};unsigned bodyCount=1;
#ifdef SPECTRE_WEAPON_FX_CANDIDATE
            for(unsigned i=0;i<localWeaponBindingCount&&bodyCount<4;i++){
                const auto& w=localWeaponBindings[i];
                if(!liveObject(w.object,w.index))continue;
                uintptr_t owner=0;
                __try{owner=*reinterpret_cast<uintptr_t*>(w.object+0x370);}__except(EXCEPTION_EXECUTE_HANDLER){owner=0;}
                if(!owner||!liveObject(owner,*reinterpret_cast<unsigned*>(owner+8)))continue;
                bool seen=false;for(unsigned j=0;j<bodyCount;j++)if(bodies[j]==owner)seen=true;
                if(!seen)bodies[bodyCount++]=owner;
            }
#endif
            if(strstr(text,":symbols")){blackBoxMark("diagnostic symbols");dumpNativeSymbols();}
            if(strstr(text,":aimstate"))for(unsigned i=0;i<bodyCount;i++)logViewState(bodies[i]);
            bool diagnosticOk=true;
            if(const char* trace=strstr(text,":aimtrace")){blackBoxMark("diagnostic aimtrace");startAimTrace(pawn,trace+9);}
            if(const char* choice=strstr(text,":aimpresentation ")){
                // A/B inside one range entry: `aimpresentation on` / `aimpresentation off`.
                const bool on=!strncmp(choice+17,"on",2),off=!strncmp(choice+17,"off",3);
                diagnosticOk=(on||off)&&!*reinterpret_cast<unsigned char*>(f.manager+0xb94)&&setAimPresentation(on,pawn);
                blackBoxMark("aim presentation %s ok=%d",on?"on":off?"off":"?",diagnosticOk);
                if(!on&&!off)log("Aim presentation: the command takes on or off");
            }
            if(strstr(text,":servercalls")){
                blackBoxMark("diagnostic servercalls");
                bool ok=installLocalServerCalls(f.pc);
                for(unsigned i=0;i<bodyCount;i++)ok=installLocalServerCalls(bodies[i])&&ok;
                log("Server call census bound controller and %u bodies ok=%d",bodyCount,ok);
            }
            commandOk=diagnosticOk;
        }
        if(strstr(text,":meshes")&&pawn&&local){unsigned char first=1;log("Update first-person meshes=%d",invoke(pawn,f.updateMeshes,&first,1));}
        if((strstr(text,":legacyinput")||strstr(text,":bufferedinput"))&&pawn&&local){
            uintptr_t input=*reinterpret_cast<uintptr_t*>(f.pc+0x888);
            if(input&&*reinterpret_cast<uintptr_t*>(input+0x230)==f.manager){
                *reinterpret_cast<unsigned char*>(input+0x1a8)=strstr(text,":bufferedinput")?1:0;
                log("Local input buffering=%u",*reinterpret_cast<unsigned char*>(input+0x1a8));
            }
        }
        if(strstr(text,":localpresentation")&&pawn&&local){
            uintptr_t input=*reinterpret_cast<uintptr_t*>(f.pc+0x888);
            const unsigned char removePrologue[]={0x45,0x85,0xc0,0x0f,0x88,0xee,0,0,0,0x55,0x56,0x41,0x57};
            if(input&&f.manager&&*reinterpret_cast<uintptr_t*>(input+0x230)==f.manager&&
               nativeLocalManager==f.manager&&
               *reinterpret_cast<unsigned char*>(f.manager+0xb80)&&
               !*reinterpret_cast<unsigned char*>(f.manager+0xb94)&&
               !memcmp(reinterpret_cast<void*>(base+0x229ce00),removePrologue,sizeof(removePrologue))){
                auto groups=*reinterpret_cast<uintptr_t**>(f.manager+0xaf8);
                int count=*reinterpret_cast<int*>(f.manager+0xb00);
                if(groups&&count>0&&count<4096&&localInterpolateCopy.address()){
                    for(int i=0;i<count;i++){
                        // Local fixed-tick presentation, distinct from extrapolating
                        // a remote actor whose replicated clock never advances.
                        *reinterpret_cast<unsigned char*>(groups[i]+0xb8)=1;
                        *reinterpret_cast<unsigned char*>(groups[i]+0xb9)=0;
                    }
                    localPresentationManager=f.manager;
                    localPresentationManagerIndex=*reinterpret_cast<unsigned*>(f.manager+8);
                    historyPasses=0;
                    log("Local presentation groups=%d",count);
                    // v60: the local bodies' step-start routine (LocalAimPresentation.h).
                    // Its outcome is logged and does not decide this step.
                    configureAimPresentation(pawn);
                    commandOk=true;
                }else log("Local presentation group or original instruction guard rejected");
            }else log("Local presentation identity/timing guard rejected");
        }
        if((strstr(text,":grantweapon")||strstr(text,":restoreweapons"))&&pawn&&local&&nativeLocalManager==f.manager){
            uintptr_t playerState=*reinterpret_cast<uintptr_t*>(pawn+0x2c8);
            if(playerState&&verifyWeaponRegistration()){
                if(strstr(text,":restoreweapons")){
                    localWeaponPlayerState=playerState;
                    localWeaponPlayerStateIndex=*reinterpret_cast<unsigned*>(playerState+8);
                    if(!configureOriginalPostProcess(f.world))log("Original screen effect setup failed identity/relocation check");
                    if(!configureLocalProjectileContext(f))log("Local projectile event context setup failed");
                    if(!installProjectilePresentation())log("Original puck display setup failed identity/relocation check");
                    refreshNativeLocal();
                    // The weapons just bound lead to both bodies.
                    refreshAimPresentation(pawn);
                    log("Original weapon initialization enabled for local player=%llx",(unsigned long long)playerState);
                    commandOk=true;
                }else log("Original weapon diagnostic grants=%u",registerOriginalWeapon(*reinterpret_cast<uintptr_t*>(pawn+0x5c8),playerState));
            }else log("Weapon registration identity guard rejected");
        }
        if(strstr(text,":shottrace")&&pawn&&local&&nativeLocalManager==f.manager){
            // Diagnostic calls the same origin/direction and collision routines
            // as native fire. It never sends a hit event or applies damage.
            uintptr_t weapon=*reinterpret_cast<uintptr_t*>(pawn+0x5c8);
            if(originalWeaponTable(weapon)){
                struct Vec{float x,y,z;};Vec rotation={},direction={},start={},end={};
                reinterpret_cast<Vec*(__fastcall*)(uintptr_t,Vec*)>(base+0x3162cf0)(weapon,&rotation);
                reinterpret_cast<Vec*(__fastcall*)(Vec*,Vec*)>(base+0x38ea2a0)(&rotation,&direction);
                reinterpret_cast<Vec*(__fastcall*)(uintptr_t,Vec*,Vec*)>(base+0x316ea20)(weapon,&start,&direction);
                end={start.x+direction.x*10000,start.y+direction.y*10000,start.z+direction.z*10000};
                struct Array{uintptr_t data;int count,capacity;};Array hits={};
                reinterpret_cast<void(__fastcall*)(uintptr_t,Array*,Vec*,Vec*,int,float,bool)>(base+0x343bc50)(weapon,&hits,&start,&end,
                    *reinterpret_cast<int*>(weapon+0x1320),*reinterpret_cast<float*>(weapon+0x1324),(*reinterpret_cast<unsigned char*>(weapon+0x1318)&8)!=0);
                log("Native trace rotation=%f,%f,%f start=%f,%f,%f end=%f,%f,%f hits=%d",rotation.x,rotation.y,rotation.z,start.x,start.y,start.z,end.x,end.y,end.z,hits.count);
                if(hits.count>=0&&hits.count<128){
                    for(int i=0;i<hits.count;i++){
                        uintptr_t hit=hits.data+i*0x198;
                        uintptr_t actor=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(base+0x3bfbbd0)(hit+0x68);
                        char actorName[256]={};if(actor)safeName(actor,actorName,sizeof(actorName));
                        auto point=reinterpret_cast<Vec*>(hit+0x18);
                        log("Native trace hit=%s point=%f,%f,%f blocking=%u",actorName,point->x,point->y,point->z,*reinterpret_cast<unsigned char*>(hit)&1);
                        reinterpret_cast<void(__fastcall*)(uintptr_t)>(base+0x30e4e50)(hit+0x168);
                    }
                    if(hits.data)reinterpret_cast<void(__fastcall*)(uintptr_t)>(base+0x29662b0)(hits.data);
                }
            }
        }
        const bool fireInput=strstr(text,":firepress")||strstr(text,":firerelease");
        const bool aimInput=strstr(text,":aimpress")||strstr(text,":aimrelease");
        const bool crouchInput=strstr(text,":crouchpress")||strstr(text,":crouchrelease");
        const bool jumpInput=strstr(text,":jumppress")||strstr(text,":jumprelease");
        const bool sprintInput=strstr(text,":sprintpress")||strstr(text,":sprintrelease");
        const bool zoomInput=strstr(text,":zoompress")||strstr(text,":zoomrelease");
        if((fireInput||aimInput||crouchInput||jumpInput||sprintInput||zoomInput)&&pawn&&local){
            // Diagnostic input uses the original binding callback and its FName.
            // No OS input is generated and no gameplay state is fabricated.
            uintptr_t input=*reinterpret_cast<uintptr_t*>(f.pc+0x888);
            uintptr_t actions=*reinterpret_cast<uintptr_t*>(input+0x1e0);
            int count=*reinterpret_cast<int*>(input+0x1e8);
            if(actions&&count>0&&count<128){
                for(int i=0;i<count;i++){
                    char action[128]={};uintptr_t key=actions+i*12;
                    const char* requested=aimInput?"AltFire":crouchInput?"UseCrouchHold":jumpInput?"Jump":sprintInput?"UseSprintHold":zoomInput?"OpticZoomToggle":"Fire";
                    if(nameAt(key,action,sizeof(action))&&strcmp(action,requested)==0){
                        bool pressed=strstr(text,":firepress")||strstr(text,":aimpress")||strstr(text,":crouchpress")||strstr(text,":jumppress")||strstr(text,":sprintpress")||strstr(text,":zoompress");
                        uintptr_t callback=base+(pressed?0x2268390:0x2268470);
                        reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t)>(callback)(input,key);
                        log("Queued original input callback: %s",action);break;
                    }
                }
            }
        }
    }
    if(strstr(text,":rangebatch")&&lookupVerified&&!lifeBegin(text))return;
    if((strstr(text,":range")||strstr(text,":listen")||strstr(text,":explore")||strstr(text,":menu"))&&lookupVerified){
        if(!stopCandidateWeaponAudioBeforeTravel()){log("Original weapon audio cleanup did not complete; refusing map travel");return;}
        localPresentationManager=0;
        removeNativeLocal();
        if(!presentationGate.remove()){log("Could not restore presentation gate; refusing map travel");return;}
        if(!recoveryGates.remove()){log("Could not restore recovery gates; refusing map travel");return;}
        wchar_t path[128]=L"/Game/Maps/Production/ShootingRange/ShootingRange_P";
        if(strstr(text,":menu"))wcscpy(path,L"/Game/Maps/FrontEnd/MainMenu");
        if(strstr(text,":listen"))wcscat(path,L"?listen");
        if(strstr(text,":explore"))wcscat(path,L"?game=/Script/Engine.GameModeBase");
        alignas(8) unsigned char params[40]={};
        FString url={path,(int)wcslen(path)+1,(int)wcslen(path)+1};
        memcpy(params,&url,sizeof(url));params[16]=0; // TRAVEL_Absolute, non-seamless.
        log("Requesting direct local %s travel",strstr(text,":menu")?"menu":"range");
        bool ok=invoke(f.pc,f.travel,params,36);log("Travel call returned=%d",ok);
    }
}
// ---------------------------------------------------------------------------
// In-process range lifecycle (v51).
// The launcher used to configure the range through about twenty separate
// mailbox round trips after the map was already visible, then asked the game
// "still in the range?" every few seconds for the whole session. Here the
// launcher hands over one manifest; the bridge waits for the range pawn, runs
// every step in a single game-thread pass, and reports state transitions to a
// file the launcher reads without touching the game. Each step is the same
// script or native command as before, with the same success condition.
struct LifeStep{char kind;bool wait;char target[160];char check[2][96];};
enum LifeState{LifeIdle,LifeAwaitRange,LifeSetup,LifeRange,LifeLeaving,LifeFailed};
static LifeStep lifeSteps[48];
static unsigned lifeStepCount=0,lifeStepIndex=0;
static ULONGLONG lifeChecked=0;
static LifeState lifeState=LifeIdle;
static char lifeSession[40]={};
static ULONGLONG lifeStarted=0,lifeSetupStarted=0,lifeStepStarted=0;
static LocalStateBinding lifeController={},lifeContext={};
static char lifeOutput[8192];
static const wchar_t LifeStatusScript[]=L"(function(){if(typeof GWorld==='undefined')return 'Aux';try{const pc=LibGameplay.GetPlayerController(GWorld,0);return pc&&String(pc).includes('ShootingRangeController')&&pc.K2_GetPawn()?'range':'loading';}catch(e){return 'loading';}})();";
static const wchar_t LifeLeaveScript[]=L"(function(){if(typeof GWorld==='undefined')return 'Aux';return global.localRangeNavigation&&global.localRangeNavigation.requested?'leave':'stay';})();";
static void lifeWriteState(const char* state,const char* detail){
    char path[MAX_PATH],pending[MAX_PATH];
    snprintf(path,sizeof(path),"%sruntime/range-lifecycle.json",root);
    snprintf(pending,sizeof(pending),"%sruntime/range-lifecycle.json.tmp",root);
    FILE* file=fopen(pending,"w");if(!file)return;
    fprintf(file,"{\"session\":\"%s\",\"state\":\"%s\",\"step\":%u,\"total\":%u,\"waitMs\":%llu,\"setupMs\":%llu,\"detail\":\"",lifeSession,state,lifeStepIndex,lifeStepCount,
        (unsigned long long)(lifeSetupStarted?lifeSetupStarted-lifeStarted:0),(unsigned long long)(lifeSetupStarted?GetTickCount64()-lifeSetupStarted:0));
    for(const char* c=detail;*c;c++)if(*c>=32&&*c!='"'&&*c!='\\')fputc(*c,file);
    fputs("\"}",file);fclose(file);
    MoveFileExA(pending,path,MOVEFILE_REPLACE_EXISTING);
    log("Range lifecycle state=%s step=%u/%u detail=%.200s",state,lifeStepIndex,lifeStepCount,detail);
    blackBoxMark("lifecycle %s %u/%u",state,lifeStepIndex,lifeStepCount);
}
static bool lifeControllerAndPawn(const Found& f,uintptr_t& pc,uintptr_t& pawn){
    pc=0;pawn=0;if(!f.world)return false;
    struct Lookup{uintptr_t world;int index,pad;uintptr_t result;} lp={f.world,0,0,0};
    if(!invoke(f.statics,f.lookup,&lp,24)||!lp.result)return false;
    pc=lp.result;invoke(pc,f.getPawn,&pawn,8);return true;
}
// Runs one script in the game's script contexts and keeps the first result that
// is not the auxiliary context's 'Aux' marker. onlyContext limits the call to a
// context already known to own the world.
static bool lifeRunScript(const Found& f,const wchar_t* script,int chars,char* output,int capacity,uintptr_t onlyContext){
    output[0]=0;bool captured=false;
    if(!f.runScript||!f.expose||*reinterpret_cast<unsigned short*>(f.runScript+0xec)!=40||*reinterpret_cast<unsigned short*>(f.expose+0xec)!=24)return false;
    uintptr_t pc=0,pawn=0;lifeControllerAndPawn(f,pc,pawn);
    for(unsigned i=0;i<f.contextCount;i++){
        if(onlyContext&&f.contexts[i]!=onlyContext)continue;
        if(f.world){
            const wchar_t* names[]={L"LocalRangeWorld",L"LocalRangeController",L"LocalRangePawn"};uintptr_t objects[]={f.world,pc,pawn};
            for(int j=0;j<3;j++){struct Expose{FString name;uintptr_t object;} ep={{const_cast<wchar_t*>(names[j]),(int)wcslen(names[j])+1,(int)wcslen(names[j])+1},objects[j]};invoke(f.contexts[i],f.expose,&ep,24);}
        }
        struct Params{FString script;unsigned char options[8];FString result;} params={{const_cast<wchar_t*>(script),chars+1,chars+1},{0},{}};
        invoke(f.contexts[i],f.runScript,&params,40);
        if(params.result.data){
            if(!captured&&params.result.count>1&&params.result.count<1000000&&wcscmp(params.result.data,L"Aux")!=0){
                int written=WideCharToMultiByte(CP_UTF8,0,params.result.data,params.result.count-1,output,capacity-1,nullptr,nullptr);
                if(written<=0){
                    // Result longer than the buffer: keep a truncated prefix.
                    int keep=params.result.count-1;if(keep>capacity/4)keep=capacity/4;
                    written=WideCharToMultiByte(CP_UTF8,0,params.result.data,keep,output,capacity-1,nullptr,nullptr);if(written<0)written=0;
                }
                output[written]=0;captured=true;
                lifeContext={f.contexts[i],*reinterpret_cast<unsigned*>(f.contexts[i]+8)};
            }
            reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(params.result.data);
        }
    }
    return captured;
}
static bool lifeLoadManifest(){
    lifeStepCount=0;
    char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/range-setup-manifest.txt",root);
    FILE* file=fopen(path,"r");if(!file)return false;
    char line[512];bool valid=true;
    while(fgets(line,sizeof(line),file)){
        line[strcspn(line,"\r\n")]=0;if(!line[0])continue;
        if(lifeStepCount>=48){valid=false;break;}
        LifeStep step={};char* fields[5]={};int count=0;char* cursor=line;
        while(count<5){fields[count++]=cursor;char* tab=strchr(cursor,'\t');if(!tab)break;*tab=0;cursor=tab+1;}
        if(count<3||(fields[0][0]!='S'&&fields[0][0]!='C')||fields[0][1]||strlen(fields[2])>=sizeof(step.target)||strstr(fields[2],"..")||strchr(fields[2],':')){valid=false;break;}
        step.kind=fields[0][0];step.wait=fields[1][0]=='1';strcpy(step.target,fields[2]);
        for(int i=0;i<2;i++)if(count>3+i){if(strlen(fields[3+i])>=sizeof(step.check[i])){valid=false;break;}strcpy(step.check[i],fields[3+i]);}
        // A script step with no success condition could never be verified.
        if(step.kind=='S'&&!step.check[0][0])valid=false;
        if(!valid)break;
        lifeSteps[lifeStepCount++]=step;
    }
    fclose(file);
    if(!valid||!lifeStepCount){lifeStepCount=0;return false;}
    return true;
}
static bool lifeRunStep(const Found& f,const LifeStep& step){
    lifeOutput[0]=0;
    {const char* leaf=strrchr(step.target,'/');blackBoxMark("setup %u %s",lifeStepIndex,leaf?leaf+1:step.target);}
    if(step.kind=='C'){
        char text[220];snprintf(text,sizeof(text),"%s:%s",lifeSession,step.target);
        commandOk=false;command(text);
        snprintf(lifeOutput,sizeof(lifeOutput),"native %s",commandOk?"ok":"rejected");
        return commandOk;
    }
    char path[MAX_PATH];snprintf(path,sizeof(path),"%s%s",root,step.target);
    FILE* file=fopen(path,"rb");if(!file){snprintf(lifeOutput,sizeof(lifeOutput),"script file missing");return false;}
    static char source[65536];static wchar_t script[65536];
    size_t length=fread(source,1,sizeof(source)-1,file);fclose(file);
    int chars=MultiByteToWideChar(CP_UTF8,0,source,(int)length,script,65535);
    if(chars<=0){snprintf(lifeOutput,sizeof(lifeOutput),"script unreadable");return false;}
    script[chars]=0;
    if(!lifeRunScript(f,script,chars,lifeOutput,sizeof(lifeOutput),0)){snprintf(lifeOutput,sizeof(lifeOutput),"no script result");return false;}
    for(int i=0;i<2;i++)if(step.check[i][0]&&!strstr(lifeOutput,step.check[i]))return false;
    return true;
}
static bool lifeRunStepGuarded(const Found& f,const LifeStep& step){
    __try{return lifeRunStep(f,step);}
    __except(EXCEPTION_EXECUTE_HANDLER){snprintf(lifeOutput,sizeof(lifeOutput),"exception %lx",GetExceptionCode());return false;}
}
static void lifeRunSetup(){
    batchMode=true;
    char recordPath[MAX_PATH];snprintf(recordPath,sizeof(recordPath),"%slogs/range-setup-result.txt",root);
    FILE* record=fopen(recordPath,lifeStepIndex?"a":"w");
    while(lifeStepIndex<lifeStepCount){
        const LifeStep& step=lifeSteps[lifeStepIndex];
        // Native steps change what scan() can reuse; look the range up per step.
        Found f=scan(false);
        if(!lifeStepStarted)lifeStepStarted=GetTickCount64();
        const bool ok=lifeRunStepGuarded(f,step);
        if(record)fprintf(record,"%u\t%c\t%s\t%s\t%s\n",lifeStepIndex,step.kind,step.target,ok?"ok":"FAILED",lifeOutput);
        if(!ok){
            // Steps that depend on the game finishing its own initialization may
            // be retried on later ticks; everything else fails closed at once.
            if(step.wait&&GetTickCount64()-lifeStepStarted<10000)break;
            char detail[400];snprintf(detail,sizeof(detail),"%s: %.300s",step.target,lifeOutput);
            lifeState=LifeFailed;lifeWriteState("failed",detail);
            if(record)fclose(record);
            batchMode=false;return;
        }
        lifeStepIndex++;lifeStepStarted=0;
    }
    if(record)fclose(record);
    batchMode=false;
    if(lifeStepIndex<lifeStepCount)return;
    Found f=scan(false);uintptr_t pc=0,pawn=0;
    if(!lifeControllerAndPawn(f,pc,pawn)||!pawn){lifeState=LifeFailed;lifeWriteState("failed","range controller lost after setup");return;}
    lifeController={pc,*reinterpret_cast<unsigned*>(pc+8)};
    // From v57 the range runs with the frame pacing of a player's machine. One
    // unattended session (November 27, 2026) recorded the same inputs both ways:
    // the simulation kept its 62.5 steps a second, speed, jump, fire cadence and
    // reload time were unchanged, and the largest single step of the sight during
    // an aim transition fell from 26-49% of its travel to 5-6%. A file
    // runtime/frame-pacing.txt containing "server" keeps the old pacing for comparison.
    //
    // With the limiter off the engine's own cap applies, and in the range that
    // cap is off unless the player has switched Frame Rate Limit on. Uncapped,
    // an idle scene ran at over 1,000 frames a second and a pistol shot kicked
    // the view 0.61 degrees at -29 degrees; at 144 and 240 frames a second it
    // kicked 0.36-0.37 degrees at -21 to -25, as it did before and as authored
    // (-19.85). So unless the player's own limit is on, the frame rate is capped
    // at 240, the value the game's Frame Rate Limit setting itself starts from.
    // runtime/frame-pacing.txt: "server", or "client <cap>" (0 for no cap).
    {
        char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/frame-pacing.txt",root);
        char choice[32]={};FILE* setting=fopen(path,"r");
        if(setting){fgets(choice,sizeof(choice),setting);fclose(setting);}
        if(strncmp(choice,"server",6)==0)log("Frame pacing left as server (runtime/frame-pacing.txt)");
        else if(setLocalFramePacing(true)){
            int cap=240;
            if(strncmp(choice,"client ",7)==0)cap=atoi(choice+7);
            if(cap<0||cap>1000)cap=240;
            wchar_t script[640];
            const int length=swprintf(script,_countof(script),L"(function(){if(typeof GWorld==='undefined')return 'Aux';try{const own=UGameUserSettings.GetGameUserSettings().GetFrameRateLimit();if(own>0)return 'player limit '+own;if(%d<=0)return 'no cap';LibSystem.ExecuteConsoleCommand(GWorld,'t.MaxFPS %d',LibGameplay.GetPlayerController(GWorld,0));return 'capped %d';}catch(e){return 'error '+String(e).slice(0,60);}})();",cap,cap,cap);
            char result[96]={};
            if(length>0&&lifeRunScript(f,script,length,result,sizeof(result),0))log("Frame rate cap: %s",result);else log("Frame rate cap script did not run");
        }
    }
    lifeState=LifeRange;lifeWriteState("range",lifeOutput);
#if SPECTRE_PRESENTATION_BUILD>=65
    // v65: the setup has completed and the range is settled. The death presentation is tried from the bridge's
    // timer (timerDeathSetup, after this lifecycle pass); this call only stores the time. Nothing it leads to
    // can change the state written above.
    deathPresentationSetupCompleted(GetTickCount64());
#endif
}
// Called from the travel command: remember the session and wait for the pawn.
static bool lifeBegin(const char* text){
    const char* colon=strchr(text,':');
    if(!colon||colon-text>=(ptrdiff_t)sizeof(lifeSession))return false;
    memcpy(lifeSession,text,colon-text);lifeSession[colon-text]=0;
#if SPECTRE_PRESENTATION_BUILD>=64
    // Every range entry starts with the death presentation off and its counters at 0.
    deathPresentationNewRange();
#endif
    lifeStepIndex=0;lifeStepStarted=0;lifeSetupStarted=0;lifeStarted=GetTickCount64();lifeController={};lifeContext={};
    if(!lifeLoadManifest()){lifeState=LifeFailed;lifeWriteState("failed","range setup manifest missing or invalid");return false;}
    lifeState=LifeAwaitRange;lifeWriteState("loading","");
    return true;
}
static void lifeTick(){
    // Elapsed time, not tick counts: timer delivery is irregular.
    const ULONGLONG now=GetTickCount64();
    if(lifeState==LifeIdle||lifeState==LifeLeaving||lifeState==LifeFailed)return;
    if(now-lifeChecked<(lifeState==LifeRange?RefreshPeriodMs:250))return;
    lifeChecked=now;
    if(lifeState==LifeAwaitRange){
        // Every 250 ms while the map loads. The moment the range pawn exists the
        // whole setup runs in this same pass, before another frame is simulated.
        if(GetTickCount64()-lifeStarted>90000){lifeState=LifeFailed;lifeWriteState("failed","the range did not become ready");return;}
        Found f=scan(false);
        if(!f.world||!f.contextCount)return;
        char status[64];
        if(!lifeRunScript(f,LifeStatusScript,(int)_countof(LifeStatusScript)-1,status,sizeof(status),0)||strcmp(status,"range"))return;
        lifeState=LifeSetup;lifeSetupStarted=GetTickCount64();
        lifeRunSetup();
    }else if(lifeState==LifeSetup){
        lifeRunSetup();
    }else if(lifeState==LifeRange){
        if(!liveObject(lifeController.object,lifeController.index)){lifeState=LifeIdle;lifeWriteState("left","range controller ended");return;}
        if(!cachedRangeLookupValid()||!liveObject(lifeContext.object,lifeContext.index))return;
        char status[64];
        if(lifeRunScript(cachedRangeFound,LifeLeaveScript,(int)_countof(LifeLeaveScript)-1,status,sizeof(status),lifeContext.object)&&!strcmp(status,"leave")){
            // The player confirmed the original Leave Match dialog. Same guarded
            // menu travel the launcher used to request through the mailbox.
            lifeState=LifeLeaving;lifeWriteState("leaving","");
            blackBoxMark("leave confirmed; menu travel");
            char text[64];snprintf(text,sizeof(text),"%s:menu",lifeSession);
            command(text);
        }
    }
}
static void timerMailbox(){
    char path[MAX_PATH];snprintf(path,sizeof(path),"%sruntime/native-command-v9.txt",root);
    FILE* f=fopen(path,"r");char next[128]={};
    if(f){fgets(next,sizeof(next),f);fclose(f);next[strcspn(next,"\r\n")]=0;}
    if(next[0]&&strcmp(next,previous)!=0){strcpy(previous,next);__try{command(next);}__except(EXCEPTION_EXECUTE_HANDLER){log("Command exception=%lx",GetExceptionCode());}}
}
static void timerHistory(){
    __try{recycleLocalHistory();}__except(EXCEPTION_EXECUTE_HANDLER){localPresentationManager=0;log("Stopped local history after exception=%lx",GetExceptionCode());}
}
// Body changes (a swap, a respawn, a bought weapon): once per housekeeping pass,
// from the weapons the refresh has bound. Does nothing unless the range step asked for it.
static void timerAimPresentation(){
    if(!aimPresentationWanted)return;
    __try{if(refreshNativeLocalGuard())refreshAimPresentation(0);}__except(EXCEPTION_EXECUTE_HANDLER){aimPresentationWanted=false;log("Aim presentation: refresh stopped after exception=%lx",GetExceptionCode());}
}
static void timerRefresh(){
    __try{refreshNativeLocalSlice();}__except(EXCEPTION_EXECUTE_HANDLER){localPresentationManager=0;log("Stopped local refresh after exception=%lx",GetExceptionCode());}
}
static void timerLifecycle(){
    __try{lifeTick();}__except(EXCEPTION_EXECUTE_HANDLER){batchMode=false;lifeState=LifeFailed;log("Range lifecycle exception=%lx",GetExceptionCode());}
}
#if SPECTRE_PRESENTATION_BUILD>=64
// The settled range: not during setup or leaving (LocalDeathPresentation.h).
static bool lifeRangeSettled(){return lifeState==LifeRange;}
// Every timer delivery, after the lifecycle: a death remembered by the doorbell gets the death routine.
static void timerDeathPresentation(){
    __try{deathPresentationTick(lifeRangeSettled());}
    __except(EXCEPTION_EXECUTE_HANDLER){
        log("Death presentation: tick stopped after exception=%lx",GetExceptionCode());
        __try{removeDeathPresentation("after an exception in the tick");}__except(EXCEPTION_EXECUTE_HANDLER){}
    }
}
#endif
#if SPECTRE_PRESENTATION_BUILD>=65
// v65: the range world for the attempt after a completed setup, by the same cached lookup the command uses.
static uintptr_t deathRangeWorld(){Found f=scan(false);return f.world;}
// Every timer delivery, after the lifecycle and before the deferred deaths: the death presentation switched on
// by itself after a completed range setup (LocalDeathPresentation.h). Guarded inside; never touches lifeState.
static void timerDeathSetup(){deathPresentationSetupTimer(lifeRangeSettled(),GetTickCount64(),deathRangeWorld);}
#endif
static VOID CALLBACK Timer(HWND,UINT,UINT_PTR,DWORD){
    if(blackBox)blackBox->heartbeatTick=GetTickCount64();
    if(busy)return;busy=true;
    // Ticks are requested every 50 ms but arrive irregularly. The mailbox and
    // history housekeeping keep their 750 ms cadence by elapsed time.
    static ULONGLONG housekeeping=0;
    const ULONGLONG now=GetTickCount64();
    if(!housekeeping||now-housekeeping>=RefreshPeriodMs){housekeeping=now;timerMailbox();timerHistory();timerAimPresentation();}
    timerRefresh();
    timerLifecycle();
#if SPECTRE_PRESENTATION_BUILD>=65
    timerDeathSetup();
#endif
#if SPECTRE_PRESENTATION_BUILD>=64
    timerDeathPresentation();
#endif
    busy=false;
}
static LRESULT CALLBACK GameWindowProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp){
    if(!timerInstalled){timerInstalled=SetTimer(hwnd,0x53504543,50,Timer)!=0;log("Window timer installed=%d",timerInstalled);}
    return CallWindowProcW(previousWindowProc,hwnd,msg,wp,lp);
}
static BOOL CALLBACK FindWindow(HWND w,LPARAM){
    DWORD pid=0;DWORD thread=GetWindowThreadProcessId(w,&pid);
    if(pid==GetCurrentProcessId()&&IsWindowVisible(w)){
        wchar_t title[256];GetWindowTextW(w,title,256);
        if(wcsncmp(title,L"Spectre",7)==0){gameWindow=w;windowThread=thread;return FALSE;}
    }return TRUE;
}
static DWORD WINAPI Worker(void*){
    base=reinterpret_cast<uintptr_t>(GetModuleHandleW(nullptr));
    auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
    auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
    if(nt->OptionalHeader.SizeOfImage!=0x96ae000)return 1;
    const bool recorder=blackBoxOpen(root,base);
    for(int attempt=0;attempt<150&&!gameWindow;attempt++){EnumWindows(FindWindow,0);if(!gameWindow)Sleep(200);}
    if(!gameWindow){log("Game window unavailable");return 2;}
    previousWindowProc=reinterpret_cast<WNDPROC>(SetWindowLongPtrW(gameWindow,GWLP_WNDPROC,reinterpret_cast<LONG_PTR>(GameWindowProc)));
    SetWindowTextW(gameWindow,L"Spectre Merged");
    priorFilter=SetUnhandledExceptionFilter(Crash);
    log("Bridge initialized windowThread=%lu windowProc=%p error=%lu recorder=%d",windowThread,previousWindowProc,GetLastError(),recorder);
    blackBoxMark("bridge initialized");
    return 0;
}
BOOL WINAPI DllMain(HINSTANCE instance,DWORD reason,void*){
    if(reason==DLL_PROCESS_ATTACH){module=instance;DisableThreadLibraryCalls(instance);HANDLE t=CreateThread(nullptr,0,Worker,nullptr,0,nullptr);if(t)CloseHandle(t);}
    // Reached when the process ends through ExitProcess; a killed process never gets here.
    if(reason==DLL_PROCESS_DETACH)blackBoxExit(1,0,0);
#if SPECTRE_PRESENTATION_BUILD>=64
    // The event graph's +0x108 back to the interpreter where the doorbell is still there; no game code, no log.
    if(reason==DLL_PROCESS_DETACH)deathPresentationProcessExit();
#endif
#if SPECTRE_PRESENTATION_BUILD==62
    // The sort's call site goes back to the game's own bytes before this DLL's
    // code goes away, if the image is still mapped and the bytes are still ours
    // (LocalOverlapIdentity.h). The trampoline stays mapped. Nothing is logged here.
    if(reason==DLL_PROCESS_DETACH)removeOverlapSortRedirect();
#endif
    return TRUE;
}
