#pragma once
// Original overlap simulation, with an original engine GUID-cache owner supplied
// only for its synchronous actor sort. No IDs, hits or actor ordering are invented.
// Unregistered objects keep the original GetNetGUID result (zero).
static LocalNativeCopy localOverlapTickCopy;
static const unsigned originalOverlapTables[]={0x7662308,0x76df6e8};
static uintptr_t localOverlapTable[2][21]={};
struct LocalOverlapBinding{uintptr_t object;unsigned index,type;};
static LocalOverlapBinding localOverlapBindings[256]={};
static unsigned localOverlapCount=0;
static uintptr_t localIdentityWorld=0,localIdentityDriver=0;
static unsigned localIdentityWorldIndex=0,localIdentityDriverIndex=0;
static unsigned localIdentitySorts=0;
static LocalStateBinding localSpawnFunction={};
using OriginalSpawnExec=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static OriginalSpawnExec originalSpectreSpawn=nullptr;
using OriginalActorSort=void(__fastcall*)(uintptr_t*,int,bool,bool);
static void __fastcall localOriginalActorSort(uintptr_t* actors,int count,bool a,bool b){
 auto original=reinterpret_cast<OriginalActorSort>(base+0x30e30a0);
 bool supply=count>1&&count<=4096&&
  liveObject(localIdentityWorld,localIdentityWorldIndex)&&
  liveObject(localIdentityDriver,localIdentityDriverIndex)&&
  !*reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48)&&
  *reinterpret_cast<uintptr_t*>(localIdentityDriver+0x158);
 if(supply)for(int i=0;i<count;i++){
  uintptr_t actor=actors[i];char driverName[64]={};
  if(!actor||!liveObject(actor,*reinterpret_cast<unsigned*>(actor+8))||
     reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(actor))[0x170/8])(actor)!=localIdentityWorld||
     !nameAt(actor+0x108,driverName,sizeof(driverName))||strcmp(driverName,"GameNetDriver")){
   supply=false;break;
  }
 }
 if(!supply){original(actors,count,a,b);return;}
 // The original sort only reads identities. Its native comparator already
 // handles a missing cache entry. Restore before overlap events/gameplay run.
 *reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48)=localIdentityDriver;
 __try{original(actors,count,a,b);}
 __finally{*reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48)=0;}
 if(localIdentitySorts++<12)log("Original overlap identity cache used count=%d; standalone world restored",count);
}
static void installOriginalOverlapComponents(uintptr_t owner){
 if(!localOverlapTickCopy.address()||!liveObject(localIdentityWorld,localIdentityWorldIndex))return;
 for(unsigned i=0,n=objectCount();i<n;i++)__try{
  uintptr_t o=objectAt(i);
  if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||(*reinterpret_cast<unsigned*>(o+0x28)&0x10)||
     (owner&&*reinterpret_cast<uintptr_t*>(o+0x20)!=owner))continue;
  unsigned type=2;
  for(unsigned j=0;j<2;j++)if(*reinterpret_cast<uintptr_t*>(o+0x228)==base+originalOverlapTables[j])type=j;
  if(type==2)continue;
  // UObject outer actor must belong to the current original range.
  uintptr_t actor=*reinterpret_cast<uintptr_t*>(o+0x20);
  if(!actor||reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(actor))[0x170/8])(actor)!=localIdentityWorld)continue;
  unsigned slot=localOverlapCount;
  for(unsigned j=0;j<localOverlapCount;j++)if(!liveObject(localOverlapBindings[j].object,localOverlapBindings[j].index)){slot=j;break;}
  if(slot>=256)continue;
  localOverlapBindings[slot]={o,i,type};if(slot==localOverlapCount)++localOverlapCount;
  *reinterpret_cast<uintptr_t**>(o+0x228)=localOverlapTable[type]+1;
  log("Original overlap interface initialized component=%llx owner=%llx type=%u",(unsigned long long)o,(unsigned long long)actor,type);
 }__except(EXCEPTION_EXECUTE_HANDLER){}
}
static void __fastcall localOriginalSpawnComplete(uintptr_t object,uintptr_t stack,uintptr_t result){
 originalSpectreSpawn(object,stack,result);
 __try{
  uintptr_t actor=result?*reinterpret_cast<uintptr_t*>(result):0;
  if(actor){installOriginalOverlapComponents(actor);log("Original spawn completion inspected actor=%llx",(unsigned long long)actor);}
 }__except(EXCEPTION_EXECUTE_HANDLER){log("Original overlap spawn initialization failed=%lx",GetExceptionCode());}
}
// Build switch. SPECTRE_PRESENTATION_BUILD==61 compiles v61's switch of the two
// image tables (below, it ended the game in run ver61). Every other build,
// v60 and v62 included, compiles none of it: those builds are v60 here, plus, from
// v62, the redirect of the sort's one call site further down.
#if SPECTRE_PRESENTATION_BUILD==61
// v61: the guarded tick for every component of the two classes, however its
// actor was spawned. The native spawn operation (image+0x338a1a0, it calls the
// deferred spawn 0x5981600 directly) makes thrown projectiles and placed objects
// without passing the wrapped script function, so per-component installation
// never reached them; one of them crashed in the sort (image+0x30e365e reading
// 0x158, run kits1). While a range is configured, entry [7] of each of the two
// tables in the image holds the verified copy instead of image+0x30c1670. The
// copy's sort falls back to the game's own sort unless every actor in it belongs
// to the configured range world (localOriginalActorSort), so a component in any
// other world runs what it ran before. The per-component tables stay as they are.
// The copy is never unmapped (LocalNativeCopy::release), so an entry that cannot
// be put back still points at valid code.
static bool localOverlapImageSwitched[2]={};
static uintptr_t localOverlapImageCopy=0;
// Guarded call, not a guarded statement: see LocalAimPresentation.h 59-61.
__declspec(noinline) static bool overlapEntryExchangeRaw(uintptr_t* entry,uintptr_t expected,uintptr_t wanted){
 DWORD previous=0,ignored=0;
 if(!VirtualProtect(entry,sizeof(*entry),PAGE_READWRITE,&previous))return false;
 const bool exchanged=static_cast<uintptr_t>(InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(entry),static_cast<LONG64>(wanted),static_cast<LONG64>(expected)))==expected;
 VirtualProtect(entry,sizeof(*entry),previous,&ignored);
 return exchanged;
}
__declspec(noinline) static uintptr_t overlapEntryReadRaw(const uintptr_t* entry){return *entry;}
static bool overlapEntryExchange(uintptr_t* entry,uintptr_t expected,uintptr_t wanted){
 __try{return overlapEntryExchangeRaw(entry,expected,wanted);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
static uintptr_t overlapEntryRead(const uintptr_t* entry){
 __try{return overlapEntryReadRaw(entry);}__except(EXCEPTION_EXECUTE_HANDLER){return 0;}
}
// Puts `original` back in every entry this bridge switched and that still holds
// `copy`. An entry holding anything else is left alone and forgotten (foreign);
// one that holds the copy but could not be written stays marked (stuck).
static void overlapEntriesRestore(uintptr_t* const* entries,unsigned n,uintptr_t original,uintptr_t copy,bool* switched,unsigned& foreign,unsigned& stuck){
 foreign=stuck=0;
 for(unsigned i=0;i<n;i++){
  if(!switched[i])continue;
  if(overlapEntryExchange(entries[i],copy,original)){switched[i]=false;continue;}
  if(overlapEntryRead(entries[i])==copy)stuck++;
  else{switched[i]=false;foreign++;}
 }
}
// Every entry from `original` to `copy`, or none: on a failure the entries this
// call switched are put back before it returns false.
static bool overlapEntriesSwitch(uintptr_t* const* entries,unsigned n,uintptr_t original,uintptr_t copy,bool* switched){
 for(unsigned i=0;i<n;i++)switched[i]=false;
 if(!copy||!original)return false;
 for(unsigned i=0;i<n;i++){
  if(overlapEntryExchange(entries[i],original,copy)){switched[i]=true;continue;}
  unsigned foreign=0,stuck=0;
  overlapEntriesRestore(entries,n,original,copy,switched,foreign,stuck);
  if(foreign||stuck)log("Original overlap image tables: switch failed and %u entries could not be put back (foreign=%u)",stuck,foreign);
  return false;
 }
 return true;
}
static uintptr_t* originalOverlapImageEntry(unsigned i){return reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i])+7;}
static void restoreOriginalOverlapImageTables(){
 if(!localOverlapImageSwitched[0]&&!localOverlapImageSwitched[1])return;
 uintptr_t* entries[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
 unsigned foreign=0,stuck=0;
 overlapEntriesRestore(entries,2,base+LocalOverlapTickSpec.rva,localOverlapImageCopy,localOverlapImageSwitched,foreign,stuck);
 log("Original overlap image tables restored tick=%llx foreign=%u stuck=%u",(unsigned long long)(base+LocalOverlapTickSpec.rva),foreign,stuck);
}
#endif // SPECTRE_PRESENTATION_BUILD==61
#if SPECTRE_PRESENTATION_BUILD>=62
// v62: the game's own overlap tick (image+0x30c1670) calls the sort from exactly
// one place, image+0x30c1838: E8 63 18 02 00, call image+0x30e30a0 (the saved
// image, tools/image-dis.py at 0x30c1838; no other rel32 field in .text and no
// absolute pointer in the image refers to the sort). That call is sent to the
// same guard the per-component copy uses (localOriginalActorSort, above), on the
// game window thread only (localRedirectedActorSort, below), so a component whose
// actor came from anywhere has it. Nothing else of v60 changes:
// the per-component copy, the spawn hook and the tables stay as they are.
//
// Only the four displacement bytes change, through a trampoline within rel32
// reach: jmp qword ptr [rip+0], then the absolute address of the guard. The
// trampoline is entered by the game's call and leaves by a jump, so it never has
// a frame of its own: the callee sees the stack exactly as the direct call left
// it (return address image+0x30c183d on top), and it is compiled code in this DLL
// with its own unwind data. It is never freed (a thread may be on it).
//
// The write: the quadword image+0x30c1838..0x30c183f (the call and the first
// three bytes of the next instruction, which stay as they are) is 8-aligned and
// is the last quadword of the 64-byte line image+0x30c1800, so one locked 8-byte
// compare-exchange replaces it whole for every processor. It is made on the game
// thread from the window timer, between frames, where the tick does not run
// (every "identity cache used" line in logs/range-bridge.log is on that thread).
static const unsigned OverlapSortCallRva=0x30c1838,OverlapSortRva=0x30e30a0;
struct OverlapSortRedirect{
 uintptr_t image,site;
 uint64_t original,patched;   // the quadword at site before and after
 unsigned char* trampoline;
 uintptr_t trampolineTarget;
 bool installed;
};
static OverlapSortRedirect localOverlapSortRedirect={};
// Guarded calls, not guarded statements: see LocalAimPresentation.h 59-61.
__declspec(noinline) static uint64_t overlapSortQwordReadRaw(uintptr_t at){return *reinterpret_cast<const volatile uint64_t*>(at);}
static bool overlapSortQwordRead(uintptr_t at,uint64_t& value){
 __try{value=overlapSortQwordReadRaw(at);return true;}__except(EXCEPTION_EXECUTE_HANDLER){value=0;return false;}
}
// Executable throughout (PAGE_EXECUTE_READWRITE, never a non-executable state),
// one aligned locked store, the page's protection put back, then the flush.
__declspec(noinline) static bool overlapSortQwordExchangeRaw(uintptr_t at,uint64_t expected,uint64_t wanted){
 DWORD previous=0,ignored=0;
 if(!VirtualProtect(reinterpret_cast<void*>(at),8,PAGE_EXECUTE_READWRITE,&previous))return false;
 const bool exchanged=static_cast<uint64_t>(InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(at),static_cast<LONG64>(wanted),static_cast<LONG64>(expected)))==expected;
 VirtualProtect(reinterpret_cast<void*>(at),8,previous,&ignored);
 FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(at),8);
 return exchanged;
}
static bool overlapSortQwordExchange(uintptr_t at,uint64_t expected,uint64_t wanted){
 if((at&7)||(at&63)>56)return false;
 __try{return overlapSortQwordExchangeRaw(at,expected,wanted);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
static uintptr_t overlapSortTrampolineTarget(const unsigned char* t){uintptr_t v=0;memcpy(&v,t+6,8);return v;}
// Above the image, the first free granule from which `site`'s call reaches it.
static unsigned char* overlapSortTrampolineCreate(uintptr_t image,uintptr_t site,uintptr_t target){
 SYSTEM_INFO info={};GetSystemInfo(&info);
 const uintptr_t gran=info.dwAllocationGranularity,next=site+5;
 for(uintptr_t at=(image+0x96ae000+gran-1)&~(gran-1);at+16-next<=0x7fffffffull;at+=gran){
  auto t=static_cast<unsigned char*>(VirtualAlloc(reinterpret_cast<void*>(at),4096,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE));
  if(!t)continue;
  t[0]=0xff;t[1]=0x25;memset(t+2,0,4);memcpy(t+6,&target,8);
  DWORD ignored=0;
  if(!VirtualProtect(t,4096,PAGE_EXECUTE_READ,&ignored)){VirtualFree(t,0,MEM_RELEASE);return nullptr;}
  FlushInstructionCache(GetCurrentProcess(),t,16);
  return t;
 }
 return nullptr;
}
// 1: redirected now; 2: already redirected by this bridge, nothing written;
// 0: refused, nothing written, `why` says what differed. `seen` is the quadword read.
static int overlapSortRedirectInstall(OverlapSortRedirect& r,uintptr_t image,uintptr_t replacement,const char*& why,uint64_t& seen){
 why=nullptr;seen=0;
 const uintptr_t site=image+OverlapSortCallRva;
 if(!image||!replacement){why="no image or no guard";return 0;}
 if((site&7)||(site&63)>56){why="the call's quadword is not aligned inside one cache line";return 0;}
 if(!LocalNativeCopy::preparePages(site,8)||!overlapSortQwordRead(site,seen)){why="the call site is not readable";return 0;}
 unsigned char bytes[8];memcpy(bytes,&seen,8);
 if(bytes[0]!=0xe8){why="not a call (E8)";return 0;}
 int32_t relative=0;memcpy(&relative,bytes+1,4);
 const uintptr_t target=site+5+static_cast<intptr_t>(relative);
 if(r.installed){
  if(r.image==image&&seen==r.patched&&target==reinterpret_cast<uintptr_t>(r.trampoline)&&r.trampolineTarget==replacement)return 2;
  why="redirected before and no longer as this bridge left it";return 0;
 }
 if(target!=image+OverlapSortRva){why="the call does not target the sort at game+0x30e30a0";return 0;}
 // A trampoline made earlier (an install, a restore, an install) is used again.
 if(!r.trampoline||r.image!=image||r.trampolineTarget!=replacement){
  unsigned char* t=overlapSortTrampolineCreate(image,site,replacement);
  if(!t){why="no memory within rel32 reach of the call for the trampoline";return 0;}
  r.trampoline=t;r.trampolineTarget=replacement;
 }
 const intptr_t distance=reinterpret_cast<intptr_t>(r.trampoline)-static_cast<intptr_t>(site+5);
 if(distance<INT32_MIN||distance>INT32_MAX){why="the trampoline is out of rel32 reach";return 0;}
 const int32_t redirected=static_cast<int32_t>(distance);
 uint64_t patched=seen;memcpy(reinterpret_cast<unsigned char*>(&patched)+1,&redirected,4);
 if(!overlapSortQwordExchange(site,seen,patched)){why="the call site could not be written, or changed while it was written";return 0;}
 r.image=image;r.site=site;r.original=seen;r.patched=patched;r.installed=true;
 return 1;
}
// Puts the call back. 1: put back; 2: nothing was redirected; 0: left alone,
// because the image is no longer mapped there or someone else has changed the
// bytes since (forgotten), or the write failed (still marked). Writes no log: it
// is also called from DllMain.
static int overlapSortRedirectRestore(OverlapSortRedirect& r){
 if(!r.installed)return 2;
 MEMORY_BASIC_INFORMATION m={};
 if(!VirtualQuery(reinterpret_cast<void*>(r.site),&m,sizeof(m))||m.State!=MEM_COMMIT||reinterpret_cast<uintptr_t>(m.AllocationBase)!=r.image){r.installed=false;return 0;}
 uint64_t now=0;
 if(!overlapSortQwordRead(r.site,now)||now!=r.patched){r.installed=false;return 0;}
 if(!overlapSortQwordExchange(r.site,r.patched,r.original))return 0;
 r.installed=false;return 1;
}
static void overlapSortBytes(uint64_t value,char* text,size_t size){
 unsigned char b[8];memcpy(b,&value,8);
 snprintf(text,size,"%02x %02x %02x %02x %02x %02x %02x %02x",b[0],b[1],b[2],b[3],b[4],b[5],b[6],b[7]);
}
// The redirect's own entry (added in review). The per-component copy reaches the
// guard only for components this bridge chose; the redirect reaches it from every
// thread that runs the image's tick. The guard lends world+0x48 and takes it back,
// and two threads doing that at once could take it from each other, so only the
// game window thread (where every measured sort ran) gets the guard. Any other
// thread gets the game's own sort, exactly as in v60. The counts are logged when
// the range is left, so a run can show that the redirect itself carried sorts.
static volatile LONG localRedirectSorts=0,localRedirectLent=0,localRedirectOtherThread=0;
static void __fastcall localRedirectedActorSort(uintptr_t* actors,int count,bool a,bool b){
 if(GetCurrentThreadId()!=windowThread){
  InterlockedIncrement(&localRedirectOtherThread);
  reinterpret_cast<OriginalActorSort>(base+OverlapSortRva)(actors,count,a,b);
  return;
 }
 const unsigned lentBefore=localIdentitySorts;
 localOriginalActorSort(actors,count,a,b);
 InterlockedIncrement(&localRedirectSorts);
 if(localIdentitySorts!=lentBefore)InterlockedIncrement(&localRedirectLent);
}
// From removeOriginalOverlapIdentity, before the range world is forgotten.
static void logOverlapSortRedirectUse(){
 if(!localOverlapSortRedirect.installed||!localIdentityWorld)return;
 log("Overlap sort call site, this range: sorts through the redirect=%ld, identity cache lent=%ld; on other threads, the game's own sort=%ld",
     InterlockedExchange(&localRedirectSorts,0),InterlockedExchange(&localRedirectLent,0),InterlockedExchange(&localRedirectOtherThread,0));
}
// From configureOriginalOverlapIdentity, which the range setup runs on the game
// window thread (LocalRangeBridge.cpp, the `overlapidentity` step).
static void installOverlapSortRedirect(){
 const char* why=nullptr;uint64_t seen=0;int result=0;
 InterlockedExchange(&localRedirectSorts,0);InterlockedExchange(&localRedirectLent,0);InterlockedExchange(&localRedirectOtherThread,0);
 if(GetCurrentThreadId()!=windowThread)why="not on the game window thread";
 else result=overlapSortRedirectInstall(localOverlapSortRedirect,base,reinterpret_cast<uintptr_t>(localRedirectedActorSort),why,seen);
 char before[32]={},after[32]={};
 overlapSortBytes(seen,before,sizeof(before));
 if(result==1){
  overlapSortBytes(localOverlapSortRedirect.patched,after,sizeof(after));
  log("Overlap sort call site redirected at game+0x30c1838: bytes %s now %s, trampoline=%llx to the guarded sort=%llx",before,after,
      (unsigned long long)reinterpret_cast<uintptr_t>(localOverlapSortRedirect.trampoline),(unsigned long long)localOverlapSortRedirect.trampolineTarget);
 }else if(!result)log("Overlap sort call site redirect refused: %s; bytes at game+0x30c1838: %s",why,seen?before:"not read");
}
static void removeOverlapSortRedirect(){overlapSortRedirectRestore(localOverlapSortRedirect);}
#endif // SPECTRE_PRESENTATION_BUILD>=62
static void removeOriginalOverlapIdentity(){
#if SPECTRE_PRESENTATION_BUILD>=62
 logOverlapSortRedirectUse();
#endif
#if SPECTRE_PRESENTATION_BUILD==61
 // Before the copy is released: the next configure tests these entries again.
 restoreOriginalOverlapImageTables();
#endif
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 if(liveObject(localSpawnFunction.object,localSpawnFunction.index))
  InterlockedCompareExchange64((volatile LONG64*)(localSpawnFunction.object+0x108),(LONG64)((uintptr_t)originalSpectreSpawn^mask),(LONG64)((uintptr_t)localOriginalSpawnComplete^mask));
 localSpawnFunction={};
 for(unsigned i=0;i<localOverlapCount;i++){
  const auto& v=localOverlapBindings[i];
  if(liveObject(v.object,v.index)&&*reinterpret_cast<uintptr_t**>(v.object+0x228)==localOverlapTable[v.type]+1)
   *reinterpret_cast<uintptr_t*>(v.object+0x228)=base+originalOverlapTables[v.type];
 }
 localOverlapCount=0;localIdentitySorts=0;localIdentityWorld=0;localIdentityDriver=0;
 localOverlapTickCopy.release();
}
static bool configureOriginalOverlapIdentity(uintptr_t world){
 if(localIdentityWorld)return localIdentityWorld==world;
 if(!world||*reinterpret_cast<uintptr_t*>(world+0x48))return false;
 uintptr_t driver=0;
 for(unsigned i=0,n=objectCount();i<n;i++)__try{
  uintptr_t o=objectAt(i);char cls[64]={};
  if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||*reinterpret_cast<uintptr_t*>(o+0x20)!=world||
     (*reinterpret_cast<unsigned*>(o+0x28)&0x10)||!safeName(*reinterpret_cast<uintptr_t*>(o+0x18),cls,sizeof(cls))||strcmp(cls,"DemoNetDriver"))continue;
  if(driver)return false; // Refuse ambiguous or unrelated cache owners.
  if(!*reinterpret_cast<uintptr_t*>(o+0x158)||*reinterpret_cast<uintptr_t*>(o+0x90))return false;
  driver=o;
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 if(!driver)return false;
 for(unsigned i=0;i<2;i++)if(reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i])[7]!=base+LocalOverlapTickSpec.rva)return false;
 LocalNativeCopy::CallOverride sort={0x30e30a0,reinterpret_cast<uintptr_t>(localOriginalActorSort)};
 if(!localOverlapTickCopy.create(base,LocalOverlapTickSpec,&sort,1))return false;
 for(unsigned i=0;i<2;i++){
  auto table=reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i]);
  memcpy(localOverlapTable[i],table-1,sizeof(localOverlapTable[i]));localOverlapTable[i][8]=localOverlapTickCopy.address();
 }
 localIdentityWorld=world;localIdentityWorldIndex=*reinterpret_cast<unsigned*>(world+8);
 localIdentityDriver=driver;localIdentityDriverIndex=*reinterpret_cast<unsigned*>(driver+8);
 for(unsigned i=0,n=objectCount();i<n;i++)__try{
  uintptr_t o=objectAt(i);char name[96]={},outer[64]={};
  if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||!safeName(o,name,sizeof(name))||strcmp(name,"^AAiH+N2P1xSVx2D30OVEzHTHW")||
     !safeName(*reinterpret_cast<uintptr_t*>(o+0x20),outer,sizeof(outer))||strcmp(outer,"SpectreFunctionLibrary"))continue;
  const uint64_t mask=0xb7af68eb3ba6ff9cull;
  uintptr_t exec=*reinterpret_cast<uint64_t*>(o+0x108)^mask;
  if(exec!=base+0x35e0e70||*reinterpret_cast<unsigned short*>(o+0xec)!=0x88||*reinterpret_cast<unsigned short*>(o+0xee)!=0x80)break;
  localSpawnFunction={o,i};originalSpectreSpawn=reinterpret_cast<OriginalSpawnExec>(exec);
  InterlockedExchange64((volatile LONG64*)(o+0x108),(LONG64)((uintptr_t)localOriginalSpawnComplete^mask));
  break;
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 if(!localSpawnFunction.object){removeOriginalOverlapIdentity();return false;}
#if SPECTRE_PRESENTATION_BUILD==61
 {
  uintptr_t* entries[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
  localOverlapImageCopy=localOverlapTickCopy.address();
  if(!overlapEntriesSwitch(entries,2,base+LocalOverlapTickSpec.rva,localOverlapImageCopy,localOverlapImageSwitched)){
   log("Original overlap image tables not switched; overlap identity refused");
   removeOriginalOverlapIdentity();return false;
  }
  log("Original overlap image tables switched to the guarded tick copy=%llx (every component of both classes)",(unsigned long long)localOverlapImageCopy);
 }
#endif
 installOriginalOverlapComponents(0);
 log("Original overlap cache configured driver=%llx components=%u",(unsigned long long)driver,localOverlapCount);
#if SPECTRE_PRESENTATION_BUILD>=62
 // After v60's setup, which it does not change; its outcome does not decide the step.
 installOverlapSortRedirect();
#endif
 return true;
}
