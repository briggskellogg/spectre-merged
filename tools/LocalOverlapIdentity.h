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
#if SPECTRE_PRESENTATION_BUILD>=63
// v63: the same guard, the same conditions in the same order, and on a decline
// the same call of the game's sort. Added: every decline (a sort of two or more
// actors that is not lent the identity cache) is counted, and the first 12 of a
// range are logged on the game window thread with the condition that failed.
// tools/pending/bridge-v63/sort-and-guard-edge.md section 4: apart from more than
// 4096 actors, a decline is a case in which the game's sort faults. A count below
// two is not a decline: the game's sort returns before it reads anything.
static volatile LONG localOverlapSortDeclines=0;
static unsigned localOverlapDeclinesLogged=0;   // game window thread only
static void __fastcall localOriginalActorSort(uintptr_t* actors,int count,bool a,bool b){
 auto original=reinterpret_cast<OriginalActorSort>(base+0x30e30a0);
 const char* why=nullptr;int element=-1;uintptr_t actor=0;
 if(count<=1){original(actors,count,a,b);return;}
 if(count>4096)why="more than 4096 actors";
 else if(!liveObject(localIdentityWorld,localIdentityWorldIndex))why="the range world is not live (no range configured)";
 else if(!liveObject(localIdentityDriver,localIdentityDriverIndex))why="the identity driver is not live";
 else if(*reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48))why="the range world already has a net driver";
 else if(!*reinterpret_cast<uintptr_t*>(localIdentityDriver+0x158))why="the identity driver has no identity cache";
 else for(int i=0;i<count;i++){
  actor=actors[i];char driverName[64]={};
  if(!actor||!liveObject(actor,*reinterpret_cast<unsigned*>(actor+8))){why="an actor is null or not live";element=i;break;}
  if(reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(actor))[0x170/8])(actor)!=localIdentityWorld){why="an actor is not in the range world";element=i;break;}
  if(!nameAt(actor+0x108,driverName,sizeof(driverName))){why="an actor's net driver name could not be read";element=i;break;}
  if(strcmp(driverName,"GameNetDriver")){why="an actor's net driver name is not GameNetDriver";element=i;break;}
 }
 if(why){
  const LONG declines=InterlockedIncrement(&localOverlapSortDeclines);
  if(GetCurrentThreadId()==windowThread&&localOverlapDeclinesLogged<12){
   localOverlapDeclinesLogged++;
   log("Original overlap identity sort declined count=%d reason=%s element=%d actor=%llx declines=%ld; the game's own sort runs",count,why,element,(unsigned long long)(element>=0?actor:0),declines);
  }
  original(actors,count,a,b);return;
 }
 // The original sort only reads identities. Its native comparator already
 // handles a missing cache entry. Restore before overlap events/gameplay run.
 *reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48)=localIdentityDriver;
 __try{original(actors,count,a,b);}
 __finally{*reinterpret_cast<uintptr_t*>(localIdentityWorld+0x48)=0;}
 if(localIdentitySorts++<12)log("Original overlap identity cache used count=%d; standalone world restored",count);
}
#else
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
#endif // SPECTRE_PRESENTATION_BUILD>=63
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
// v60 and v62 included, compiles none of it: those builds are v60 here, plus, in
// v62 only, the redirect of the sort's one call site further down (it ended the
// game in run v62swap), and from v63 the class-constructor route after it.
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
#if SPECTRE_PRESENTATION_BUILD==62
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
#endif // SPECTRE_PRESENTATION_BUILD==62
#if SPECTRE_PRESENTATION_BUILD>=63
// v63: every new component of the two classes is put on the guarded copy when it
// is constructed, however its actor was made, and nothing is written into the
// game image (tools/pending/bridge-v63/notes.md).
//
// In this build a class object keeps its class-constructor wrapper plainly at
// class+0xd8; the engine calls it for every construction with the object
// initializer in rcx (image+0x3be4ad5 `call [rsi+0xd8]`, image+0x3a29281 and two
// more sites). The two wrappers are image+0x36947f0 (SpectreOverlapComponent,
// size 0x2c0, interface table image+0x7662308) and image+0x35237f0
// (SpectreAbilityOverlapComponent, size 0x340, image+0x76df6e8); the image keeps
// the two class objects at image+0x8e53a08 and image+0x8e4e8c8
// (classes-and-construction.md 2-3). Class objects are heap objects. While a
// range is configured, every class object whose +0xd8 holds one of the two
// wrappers holds this bridge's wrapper instead: it calls the original with the
// same argument and then, if the new object's +0x228 holds one of the two image
// tables, makes the one store v60's sweep makes (localOverlapTable[type]+1).
static const unsigned OverlapClassPointerRvas[2]={0x8e53a08,0x8e4e8c8};
static const unsigned OverlapClassConstructorRvas[2]={0x36947f0,0x35237f0};
static const unsigned OverlapClassSizes[2]={0x2c0,0x340};
static const char* const OverlapClassNames[2]={"SpectreOverlapComponent","SpectreAbilityOverlapComponent"};
using OverlapClassConstructor=void(__fastcall*)(uintptr_t);
// Set once the tick copy and both table copies are ready, before the first class
// pointer is replaced; cleared first thing when the range is left.
static volatile LONG localOverlapClassArmed=0;
static volatile LONG localOverlapConstructSeen=0,localOverlapConstructMoved=0,localOverlapConstructTemplate=0,
                     localOverlapConstructOffThread=0,localOverlapConstructUnarmed=0;
static unsigned localOverlapConstructLogged=0;   // game window thread only
struct LocalOverlapClassSwap{uintptr_t cls;unsigned index,type;};
static LocalOverlapClassSwap localOverlapClassSwaps[16]={};
static unsigned localOverlapClassSwapCount=0;
static uintptr_t localOverlapMetaclass=0;        // the class of both class objects ("Class")
static bool localOverlapClassesEverSwapped=false;
// Every write of this route is made only outside the mapped image (SizeOfImage 0x96ae000).
static bool overlapInsideImage(uintptr_t v){return v>=base&&v<base+0x96ae000;}
// A class default object or a template: flag 0x10 on the object or on its
// outer, or no outer at all. Plain reads only.
static bool overlapTemplateLike(uintptr_t object){
 const uintptr_t outer=*reinterpret_cast<const uintptr_t*>(object+0x20);
 return (*reinterpret_cast<const unsigned*>(object+0x28)&0x10)||!outer||(*reinterpret_cast<const unsigned*>(outer+0x28)&0x10);
}
// After the game's wrapper has constructed `object`. Safe on any thread: plain
// reads, interlocked counters, at most one plain store into the new object, no
// virtual call, no lock; a log line only on the game window thread, at most 8
// per range.
static void overlapClassConstructed(uintptr_t object){
 InterlockedIncrement(&localOverlapConstructSeen);
 const bool gameThread=GetCurrentThreadId()==windowThread;
 if(!gameThread)InterlockedIncrement(&localOverlapConstructOffThread);
 if(!localOverlapClassArmed){InterlockedIncrement(&localOverlapConstructUnarmed);return;}
 if(!object||overlapInsideImage(object))return;
 if(overlapTemplateLike(object)){InterlockedIncrement(&localOverlapConstructTemplate);return;}
 const uintptr_t table=*reinterpret_cast<const uintptr_t*>(object+0x228);
 for(unsigned j=0;j<2;j++)if(table==base+originalOverlapTables[j]){
  *reinterpret_cast<uintptr_t**>(object+0x228)=localOverlapTable[j]+1;
  InterlockedIncrement(&localOverlapConstructMoved);
  if(gameThread&&localOverlapConstructLogged<8){
   localOverlapConstructLogged++;
   log("Overlap class constructor moved component=%llx outer=%llx type=%u to the guarded tick",(unsigned long long)object,
       (unsigned long long)*reinterpret_cast<const uintptr_t*>(object+0x20),j);
  }
  return;
 }
}
// The object pointer is the initializer's first field, as the game's wrapper reads it (mov rcx,[rcx]).
static void __fastcall localOverlapClassConstructor0(uintptr_t initializer){
 const uintptr_t object=*reinterpret_cast<const uintptr_t*>(initializer);
 reinterpret_cast<OverlapClassConstructor>(base+OverlapClassConstructorRvas[0])(initializer);
 overlapClassConstructed(object);
}
static void __fastcall localOverlapClassConstructor1(uintptr_t initializer){
 const uintptr_t object=*reinterpret_cast<const uintptr_t*>(initializer);
 reinterpret_cast<OverlapClassConstructor>(base+OverlapClassConstructorRvas[1])(initializer);
 overlapClassConstructed(object);
}
static uintptr_t overlapBridgeConstructor(unsigned type){
 return type?reinterpret_cast<uintptr_t>(localOverlapClassConstructor1):reinterpret_cast<uintptr_t>(localOverlapClassConstructor0);
}
// Guarded calls, not guarded statements: see LocalAimPresentation.h 59-61.
__declspec(noinline) static uintptr_t overlapQwordRaw(uintptr_t at){return *reinterpret_cast<const volatile uintptr_t*>(at);}
static bool overlapQword(uintptr_t at,uintptr_t& value){
 __try{value=overlapQwordRaw(at);return true;}__except(EXCEPTION_EXECUTE_HANDLER){value=0;return false;}
}
static const char* overlapValueText(uintptr_t v,char* text,size_t size){
 if(overlapInsideImage(v))snprintf(text,size,"game+%llx",(unsigned long long)(v-base));else snprintf(text,size,"%llx",(unsigned long long)v);
 return text;
}
// A class object: its own class, followed through the super chain (+0x48), reaches the metaclass.
__declspec(noinline) static bool overlapIsClassObjectRaw(uintptr_t object,uintptr_t metaclass){
 uintptr_t c=*reinterpret_cast<const uintptr_t*>(object+0x18);
 for(unsigned d=0;c&&d<64;d++){if(c==metaclass)return true;c=*reinterpret_cast<const uintptr_t*>(c+0x48);}
 return false;
}
// 1: an instance of the ability class or a class derived from it; 0: of the base
// class or one derived from it; -1: neither. Decided by the class chain only.
__declspec(noinline) static int overlapInstanceTypeRaw(uintptr_t object,uintptr_t c,uintptr_t a){
 uintptr_t k=*reinterpret_cast<const uintptr_t*>(object+0x18);
 for(unsigned d=0;k&&d<64;d++){if(k==a)return 1;if(k==c)return 0;k=*reinterpret_cast<const uintptr_t*>(k+0x48);}
 return -1;
}
// Which wrapper a value is: 0/1 the game's, 2/3 this bridge's, -1 neither.
static int overlapConstructorKind(uintptr_t v){
 for(unsigned i=0;i<2;i++){if(v==base+OverlapClassConstructorRvas[i])return static_cast<int>(i);if(v==overlapBridgeConstructor(i))return static_cast<int>(i)+2;}
 return -1;
}
struct OverlapClassFound{uintptr_t cls;unsigned index;int kind;};
// Object i if it is a live object at its own index, else 0.
__declspec(noinline) static uintptr_t overlapObjectRaw(unsigned i){
 const uintptr_t o=objectAt(i);
 return o&&*reinterpret_cast<const unsigned*>(o+8)==i?o:0;
}
// For one object: is it a class object, and what does its +0xd8 hold (kind as overlapConstructorKind).
__declspec(noinline) static bool overlapClassKindRaw(uintptr_t o,uintptr_t metaclass,int& kind){
 if(!overlapIsClassObjectRaw(o,metaclass))return false;
 kind=overlapConstructorKind(*reinterpret_cast<const uintptr_t*>(o+0xd8));
 return true;
}
// One pass over the object array: the class objects named as the two classes
// (class "Class", the metaclass), and every class object whose +0xd8 holds one
// of the four wrappers. Reads only.
static void overlapFindClasses(uintptr_t metaclass,uintptr_t byName[2],unsigned named[2],OverlapClassFound* found,unsigned capacity,unsigned& foundCount,unsigned& foundTotal){
 byName[0]=byName[1]=0;named[0]=named[1]=0;foundCount=foundTotal=0;
 for(unsigned i=0,n=objectCount();i<n;i++){
  uintptr_t o=0,cls=0;int kind=-1;bool isClass=false;
  __try{o=overlapObjectRaw(i);isClass=o&&overlapClassKindRaw(o,metaclass,kind);}__except(EXCEPTION_EXECUTE_HANDLER){isClass=false;}
  if(!isClass||!overlapQword(o+0x18,cls))continue;
  if(cls==metaclass){
   char name[96]={};
   if(safeName(o,name,sizeof(name)))for(unsigned j=0;j<2;j++)if(!strcmp(name,OverlapClassNames[j])){byName[j]=o;named[j]++;}
  }
  if(kind<0)continue;
  if(foundCount<capacity)found[foundCount++]={o,i,kind};
  foundTotal++;
 }
}
// Range setup, after the tick copy and both table copies are ready and before
// v60's sweep. Proves the layout on the live process and logs it; only then
// replaces the class pointers. If anything differs nothing is written, what
// differed is logged, and v60's behaviour stays as it is. The setup step's
// outcome does not depend on this. Game window thread (the overlapidentity step).
static bool installOverlapClassConstructors(){
 InterlockedExchange(&localOverlapConstructSeen,0);InterlockedExchange(&localOverlapConstructMoved,0);
 InterlockedExchange(&localOverlapConstructTemplate,0);InterlockedExchange(&localOverlapConstructOffThread,0);
 InterlockedExchange(&localOverlapConstructUnarmed,0);InterlockedExchange(&localOverlapSortDeclines,0);
 localOverlapConstructLogged=0;localOverlapDeclinesLogged=0;
 unsigned differences=0;
 auto differ=[&](const char* what){differences++;log("Overlap class proof differs: %s",what);};
 if(GetCurrentThreadId()!=windowThread)differ("not on the game window thread");
 if(localOverlapClassArmed||localOverlapClassSwapCount)differ("class constructors are already replaced");
 // configureOriginalOverlapIdentity puts the tick copy's address in entry [7] of both copies just before.
 if(!localOverlapTable[0][8]||localOverlapTable[1][8]!=localOverlapTable[0][8])differ("the guarded tick copy or a table copy is not ready");
 uintptr_t cls[2]={},metaclass[2]={},ctor[2]={},size[2]={},cdo[2]={},cdoClass[2]={},cdoTable[2]={};
 bool read[2]={};
 for(unsigned i=0;i<2;i++){
  read[i]=overlapQword(base+OverlapClassPointerRvas[i],cls[i])&&cls[i]&&!overlapInsideImage(cls[i])&&
          overlapQword(cls[i]+0x18,metaclass[i])&&overlapQword(cls[i]+0xd8,ctor[i])&&overlapQword(cls[i]+0xa8,size[i])&&
          overlapQword(cls[i]+0x110,cdo[i])&&cdo[i]&&overlapQword(cdo[i]+0x18,cdoClass[i])&&overlapQword(cdo[i]+0x228,cdoTable[i]);
  size[i]&=0xffffffffu;
 }
 uintptr_t byName[2]={};unsigned named[2]={};
 OverlapClassFound found[16]={};unsigned foundCount=0,foundTotal=0;
 const bool sameMetaclass=read[0]&&read[1]&&metaclass[0]&&metaclass[0]==metaclass[1];
 if(sameMetaclass)overlapFindClasses(metaclass[0],byName,named,found,16,foundCount,foundTotal);
 for(unsigned i=0;i<2;i++){
  char a[32],b[32],c[32],d[32],e[32],f[32],g[32];
  log("Overlap class proof %s: game+%x=%s (by name %s, %u so named) metaclass=%s +0xd8=%s (xor %llx) +0xa8=%#llx default=%s default+0x18=%s default+0x228=%s",
      OverlapClassNames[i],OverlapClassPointerRvas[i],overlapValueText(cls[i],a,sizeof(a)),overlapValueText(byName[i],b,sizeof(b)),named[i],
      overlapValueText(metaclass[i],c,sizeof(c)),overlapValueText(ctor[i],d,sizeof(d)),(unsigned long long)(ctor[i]^0xb7af68eb3ba6ff9cull),
      (unsigned long long)size[i],overlapValueText(cdo[i],e,sizeof(e)),overlapValueText(cdoClass[i],f,sizeof(f)),overlapValueText(cdoTable[i],g,sizeof(g)));
  char what[160];
  if(!read[i]){snprintf(what,sizeof(what),"%s: the class object or its default object could not be read (null, inside the image, or unreadable)",OverlapClassNames[i]);differ(what);continue;}
  if(named[i]!=1||byName[i]!=cls[i]){snprintf(what,sizeof(what),"%s: %u class objects so named, and the image's pointer is %s",OverlapClassNames[i],named[i],named[i]==1?"another one":"not cross-checked");differ(what);}
  if(ctor[i]!=base+OverlapClassConstructorRvas[i]){snprintf(what,sizeof(what),"%s: +0xd8 is not the game's class-constructor wrapper game+%x",OverlapClassNames[i],OverlapClassConstructorRvas[i]);differ(what);}
  if(size[i]!=OverlapClassSizes[i]){snprintf(what,sizeof(what),"%s: +0xa8 is not the object size %#x",OverlapClassNames[i],OverlapClassSizes[i]);differ(what);}
  if(cdoClass[i]!=cls[i]){snprintf(what,sizeof(what),"%s: +0x110 is not this class's default object",OverlapClassNames[i]);differ(what);}
  if(cdoTable[i]!=base+originalOverlapTables[i]){snprintf(what,sizeof(what),"%s: the default object's +0x228 is not the image table game+%x",OverlapClassNames[i],originalOverlapTables[i]);differ(what);}
 }
 if(read[0]&&read[1]&&!sameMetaclass)differ("the two class objects do not have the same non-null class");
 if(foundTotal>16){char what[96];snprintf(what,sizeof(what),"%u class objects hold an overlap class constructor (at most 16 are handled)",foundTotal);differ(what);}
 for(unsigned k=0;k<foundCount;k++)if(overlapInsideImage(found[k].cls)){char what[96];snprintf(what,sizeof(what),"class object %llx lies inside the game image",(unsigned long long)found[k].cls);differ(what);}
 for(unsigned k=0;k<foundCount;k++){
  char a[32],b[32],c[32],name[96]={};uintptr_t super=0,now=0;
  safeName(found[k].cls,name,sizeof(name));overlapQword(found[k].cls+0x48,super);overlapQword(found[k].cls+0xd8,now);
  log("Overlap class constructor found class=%s name=%s super=%s +0xd8=%s (%s wrapper of type %d)",overlapValueText(found[k].cls,a,sizeof(a)),name[0]?name:"(unnamed)",
      overlapValueText(super,b,sizeof(b)),overlapValueText(now,c,sizeof(c)),found[k].kind<2?"the game's":"this bridge's",found[k].kind&1);
 }
 if(differences){log("Overlap class constructors not replaced: %u differences; nothing written, v60's per-component installation only",differences);return false;}
 localOverlapMetaclass=metaclass[0];
 // Armed first: a construction through a replaced pointer then always finds both tables ready.
 InterlockedExchange(&localOverlapClassArmed,1);
 unsigned swapped=0,wanted=0;
 for(unsigned k=0;k<foundCount;k++){
  if(found[k].kind>=2)continue;                 // already this bridge's (passes through while unarmed)
  wanted++;
  const unsigned type=static_cast<unsigned>(found[k].kind);
  const uintptr_t original=base+OverlapClassConstructorRvas[type],replacement=overlapBridgeConstructor(type);
  const uintptr_t was=static_cast<uintptr_t>(InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(found[k].cls+0xd8),static_cast<LONG64>(replacement),static_cast<LONG64>(original)));
  if(was!=original){char a[32],b[32];log("Overlap class constructor changed before it was replaced class=%s now=%s; left as it is",overlapValueText(found[k].cls,a,sizeof(a)),overlapValueText(was,b,sizeof(b)));continue;}
  localOverlapClassSwaps[localOverlapClassSwapCount++]={found[k].cls,found[k].index,type};swapped++;
  localOverlapClassesEverSwapped=true;
 }
 if(!swapped)InterlockedExchange(&localOverlapClassArmed,0);
 log("Overlap class constructors replaced on %u of %u classes; this bridge's wrappers %llx (type 0) and %llx (type 1); armed=%ld",swapped,wanted,
     (unsigned long long)overlapBridgeConstructor(0),(unsigned long long)overlapBridgeConstructor(1),localOverlapClassArmed);
 return swapped!=0;
}
// Every object in the array: an object whose +0x228 holds one of this bridge's
// table copies gets the image table back; a class object whose +0xd8 holds one
// of this bridge's wrappers gets the game's wrapper back (compare-exchange).
__declspec(noinline) static void overlapPutBackObjectRaw(uintptr_t o,unsigned& objects,unsigned& classes){
 const uintptr_t table=*reinterpret_cast<const uintptr_t*>(o+0x228);
 for(unsigned j=0;j<2;j++)if(table==reinterpret_cast<uintptr_t>(localOverlapTable[j]+1)){
  *reinterpret_cast<uintptr_t*>(o+0x228)=base+originalOverlapTables[j];objects++;break;
 }
 if(!localOverlapMetaclass||!overlapIsClassObjectRaw(o,localOverlapMetaclass))return;
 const int kind=overlapConstructorKind(*reinterpret_cast<const uintptr_t*>(o+0xd8));
 if(kind<2)return;
 const uintptr_t original=base+OverlapClassConstructorRvas[kind-2];
 if(static_cast<uintptr_t>(InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(o+0xd8),static_cast<LONG64>(original),static_cast<LONG64>(overlapBridgeConstructor(kind-2))))==overlapBridgeConstructor(kind-2))classes++;
}
// Range leave, first thing in removeOriginalOverlapIdentity: disarm, put back the
// class pointers this bridge replaced (only where they still hold its wrapper;
// anything else is logged and left), then put the image table back in every object
// of the array that holds a table copy. v60's own restore of its bindings follows
// and finds nothing left to do for those. A construction that was already past
// the armed test may still store a table copy afterwards: the copies are static
// and the tick copy stays mapped (LocalNativeCopy::release), so that component
// runs the guarded copy, whose guard declines with no range configured and calls
// the game's sort, which is what it would have run anyway.
static void removeOverlapClassConstructors(){
 InterlockedExchange(&localOverlapClassArmed,0);
 if(!localOverlapClassesEverSwapped)return;
 unsigned restored=0,foreign=0,boundLater=0,objects=0,unreadable=0;
 for(unsigned k=0;k<localOverlapClassSwapCount;k++){
  const auto& s=localOverlapClassSwaps[k];
  if(!liveObject(s.cls,s.index)){foreign++;log("Overlap class constructor not put back: class=%llx is no longer a live object",(unsigned long long)s.cls);continue;}
  const uintptr_t original=base+OverlapClassConstructorRvas[s.type],replacement=overlapBridgeConstructor(s.type);
  const uintptr_t was=static_cast<uintptr_t>(InterlockedCompareExchange64(reinterpret_cast<volatile LONG64*>(s.cls+0xd8),static_cast<LONG64>(original),static_cast<LONG64>(replacement)));
  if(was==replacement)restored++;
  else{foreign++;char a[32];log("Overlap class constructor not put back: class=%llx holds %s, not this bridge's wrapper; left as it is",(unsigned long long)s.cls,overlapValueText(was,a,sizeof(a)));}
 }
 localOverlapClassSwapCount=0;
 for(unsigned i=0,n=objectCount();i<n;i++){
  __try{const uintptr_t o=overlapObjectRaw(i);if(o&&!overlapInsideImage(o))overlapPutBackObjectRaw(o,objects,boundLater);}__except(EXCEPTION_EXECUTE_HANDLER){unreadable++;}
 }
 // One line per range left, or whenever something was found to put back.
 if(localIdentityWorld||restored||foreign||boundLater||objects||unreadable)
 log("Overlap class constructors put back on %u classes (not put back %u, bound while replaced and put back %u); components put back on the image tables=%u (unreadable objects %u)",
     restored,foreign,boundLater,objects,unreadable);
}
// The census (`overlapcensus`, unattended tests): every instance of the two
// classes or of a class derived from them, by the class chain. Game window thread.
struct OverlapCensus{unsigned instances,onBridge,onImage,onOther,imageTemplate,imageRange,imageElsewhere,unreadable,classesBridge,classesGame;uintptr_t rangeImage[8];unsigned rangeImageKept;};
__declspec(noinline) static void overlapCensusObjectRaw(uintptr_t o,uintptr_t c,uintptr_t a,uintptr_t metaclass,bool configured,OverlapCensus& n){
 if(metaclass&&overlapIsClassObjectRaw(o,metaclass)){
  const int kind=overlapConstructorKind(*reinterpret_cast<const uintptr_t*>(o+0xd8));
  if(kind>=2)n.classesBridge++;else if(kind>=0)n.classesGame++;
  return;
 }
 if(overlapInstanceTypeRaw(o,c,a)<0)return;
 n.instances++;
 const uintptr_t table=*reinterpret_cast<const uintptr_t*>(o+0x228);
 if(table==reinterpret_cast<uintptr_t>(localOverlapTable[0]+1)||table==reinterpret_cast<uintptr_t>(localOverlapTable[1]+1)){n.onBridge++;return;}
 if(table!=base+originalOverlapTables[0]&&table!=base+originalOverlapTables[1]){n.onOther++;return;}
 n.onImage++;
 if(overlapTemplateLike(o)){n.imageTemplate++;return;}
 const uintptr_t outer=*reinterpret_cast<const uintptr_t*>(o+0x20);
 const uintptr_t world=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>((*reinterpret_cast<uintptr_t**>(outer))[0x170/8])(outer);
 if(configured&&world==localIdentityWorld){n.imageRange++;if(n.rangeImageKept<8)n.rangeImage[n.rangeImageKept++]=o;}else n.imageElsewhere++;
}
static bool overlapCensus(){
 uintptr_t c=0,a=0,metaclass=0;
 if(!overlapQword(base+OverlapClassPointerRvas[0],c)||!overlapQword(base+OverlapClassPointerRvas[1],a)||!c||!a||!overlapQword(c+0x18,metaclass)){
  log("Overlap census not taken: the class objects at game+%x and game+%x could not be read",OverlapClassPointerRvas[0],OverlapClassPointerRvas[1]);return false;
 }
 const bool configured=liveObject(localIdentityWorld,localIdentityWorldIndex);
 OverlapCensus n={};
 for(unsigned i=0,count=objectCount();i<count;i++){
  __try{if(const uintptr_t o=overlapObjectRaw(i))overlapCensusObjectRaw(o,c,a,metaclass,configured,n);}__except(EXCEPTION_EXECUTE_HANDLER){n.unreadable++;}
 }
 log("Overlap census: instances=%u on-bridge-table=%u on-image-table=%u on-other-table=%u image-table-template=%u image-table-range-world=%u image-table-elsewhere=%u unreadable=%u range-configured=%u armed=%ld classes-on-bridge-wrapper=%u classes-on-game-wrapper=%u constructions-seen=%ld constructions-moved=%ld constructions-template=%ld constructions-off-thread=%ld constructions-unarmed=%ld sort-declines=%ld",
     n.instances,n.onBridge,n.onImage,n.onOther,n.imageTemplate,n.imageRange,n.imageElsewhere,n.unreadable,configured?1u:0u,localOverlapClassArmed,
     n.classesBridge,n.classesGame,localOverlapConstructSeen,localOverlapConstructMoved,localOverlapConstructTemplate,localOverlapConstructOffThread,
     localOverlapConstructUnarmed,localOverlapSortDeclines);
 // Review 2: which instances the judged number counts (at most 8 a census), read only, after
 // the line above. Not "Overlap census..." so that the runner's search finds the line above.
 for(unsigned k=0;k<n.rangeImageKept;k++){
  const uintptr_t o=n.rangeImage[k];uintptr_t cls=0,outer=0;
  char name[96]={},clsName[96]={},outerName[96]={};
  safeName(o,name,sizeof(name));
  if(overlapQword(o+0x18,cls))safeName(cls,clsName,sizeof(clsName));
  if(overlapQword(o+0x20,outer))safeName(outer,outerName,sizeof(outerName));
  log("Overlap instance in the range world still on an image table %u of %u: object=%llx name=%s class=%s outer=%llx outer-name=%s",k+1,n.imageRange,
      (unsigned long long)o,name[0]?name:"(unnamed)",clsName[0]?clsName:"(unnamed)",(unsigned long long)outer,outerName[0]?outerName:"(unnamed)");
 }
 return true;
}
// From removeOriginalOverlapIdentity, while the range world is still known.
static void logOverlapClassRange(){
 if(!localIdentityWorld)return;
 log("Overlap class constructors, this range: constructions seen=%ld moved=%ld template or default object=%ld off the game thread=%ld unarmed=%ld; sort declines=%ld",
     localOverlapConstructSeen,localOverlapConstructMoved,localOverlapConstructTemplate,localOverlapConstructOffThread,localOverlapConstructUnarmed,localOverlapSortDeclines);
}
#endif // SPECTRE_PRESENTATION_BUILD>=63
static void removeOriginalOverlapIdentity(){
#if SPECTRE_PRESENTATION_BUILD>=63
 // Disarmed first, the class pointers and every moved object put back, then v60's teardown.
 removeOverlapClassConstructors();
 logOverlapClassRange();
#endif
#if SPECTRE_PRESENTATION_BUILD==62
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
#if SPECTRE_PRESENTATION_BUILD>=63
 // The tick copy and both table copies are ready (above). The class pointers are
 // replaced before v60's sweep, so nothing constructed in between is missed. Its
 // outcome does not decide the step: refused, the range runs as v60.
 installOverlapClassConstructors();
#endif
 installOriginalOverlapComponents(0);
 log("Original overlap cache configured driver=%llx components=%u",(unsigned long long)driver,localOverlapCount);
#if SPECTRE_PRESENTATION_BUILD==62
 // After v60's setup, which it does not change; its outcome does not decide the step.
 installOverlapSortRedirect();
#endif
 return true;
}
