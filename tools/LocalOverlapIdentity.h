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
static void removeOriginalOverlapIdentity(){
 // Before the copy is released: the next configure tests these entries again.
 restoreOriginalOverlapImageTables();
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
 {
  uintptr_t* entries[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
  localOverlapImageCopy=localOverlapTickCopy.address();
  if(!overlapEntriesSwitch(entries,2,base+LocalOverlapTickSpec.rva,localOverlapImageCopy,localOverlapImageSwitched)){
   log("Original overlap image tables not switched; overlap identity refused");
   removeOriginalOverlapIdentity();return false;
  }
  log("Original overlap image tables switched to the guarded tick copy=%llx (every component of both classes)",(unsigned long long)localOverlapImageCopy);
 }
 installOriginalOverlapComponents(0);
 log("Original overlap cache configured driver=%llx components=%u",(unsigned long long)driver,localOverlapCount);
 return true;
}
