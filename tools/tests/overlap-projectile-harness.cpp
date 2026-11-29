// Offline harness (not part of the bridge; it never opens, loads or attaches to the
// game). It compiles the headers the way one bridge build does:
//  -DSPECTRE_PRESENTATION_BUILD=61: the two v61 changes (the 71 checks of v61):
//  A. tools/LocalOverlapIdentity.h: entry [7] of the two overlap interface tables in
//     the image switched to the guarded tick copy and put back (fake tables), and the
//     sort wrapper's fallback for actors outside the configured range world.
//  B. tools/LocalProjectilePresentation.h: the ReceiveBeginPlay selector by class
//     chain against a fake object table, and the ownership decision.
//  default (63): A1 and A5 as above (v60's code, which v63 keeps), and
//  D. v63's class-constructor route (tools/LocalOverlapIdentity.h, the >=63 block)
//     against fake class objects with the wrapper at +0xd8: the layout proof and
//     each refusal (nothing written), the swap, a derived class that holds the
//     wrapper, constructions on the game thread and on another thread, templates
//     and default objects skipped, removal order (disarm, class pointers, every
//     object), a construction in flight after removal, a second range entry, the
//     sort guard's decline lines, and the census line.
//  -DSPECTRE_PRESENTATION_BUILD=62: A1 and A5, and
//  C. v62's redirect of the sort's one call site (image+0x30c1838) on a fake image:
//     the saved image's bytes accepted and only the displacement changed, wrong bytes
//     refused with nothing written, restore, a second install, the call executed
//     through the trampoline into the guard, and an exception from beneath it caught
//     by a frame above the call (the trampoline has no frame); C8 (review): the
//     redirect's entry lends the driver on the game window thread only, any other
//     thread gets the game's own sort, and the counts are logged at range leave.
//
// usage: overlap-projectile-harness <runtime/client-image.bin>
// build (from the project root):
//   runtime\zig\zig-windows-x86_64-0.13.0\zig.exe cc -x c++ -O2 -fms-extensions -fno-exceptions -Wall
//     [-DSPECTRE_PRESENTATION_BUILD=61|62] -o <scratch>\overlap-projectile-harness.exe tools\tests\overlap-projectile-harness.cpp
//
// A reserved range stands in for the image. From the saved image only the two
// table entries are read, to check that slot [7] is the tick the copy is made of.
// Everything else is a fake. The copied tick itself is not run here; the game's
// sort is a stand-in that records what it saw.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include "../LocalNativeCopy.h"
#ifndef SPECTRE_PRESENTATION_BUILD
#define SPECTRE_PRESENTATION_BUILD 63
#endif
static uintptr_t base;
#if SPECTRE_PRESENTATION_BUILD>=62
static DWORD windowThread=0;   // the bridge's game window thread; here, main's
#endif
static char logText[1<<20];static size_t logUsed=0;
static void log(const char* format,...){
 char line[1024];va_list a;va_start(a,format);vsnprintf(line,sizeof(line),format,a);va_end(a);
 printf("  log: %s\n",line);
 const size_t n=strlen(line);if(logUsed+n+2<sizeof(logText)){memcpy(logText+logUsed,line,n);logUsed+=n;logText[logUsed++]='\n';logText[logUsed]=0;}
}
static unsigned logged(const char* text){unsigned n=0;for(const char* p=logText;(p=strstr(p,text));p+=strlen(text))n++;return n;}
#if SPECTRE_PRESENTATION_BUILD>=63
static unsigned loggedAfter(size_t from,const char* text){unsigned n=0;for(const char* p=logText+from;(p=strstr(p,text));p+=strlen(text))n++;return n;}
#endif
// The fake object array and names.
static uintptr_t objects[4096];static unsigned objectTotal=0;
// Review 2: called at every objectCount(), so a check can see the state when a walk of the array begins.
static void(*objectCountProbe)()=nullptr;
static unsigned objectCount(){if(objectCountProbe)objectCountProbe();return objectTotal;}
static uintptr_t objectAt(unsigned i){return i<objectTotal?objects[i]:0;}
static bool liveObject(uintptr_t object,unsigned index){return object&&index<objectTotal&&objects[index]==object&&*reinterpret_cast<unsigned*>(object+8)==index;}
struct NameEntry{uintptr_t key;const char* name;};
static NameEntry names[4096];static unsigned nameTotal=0;
static void setName(uintptr_t key,const char* name){names[nameTotal++]={key,name};}
static bool lookupName(uintptr_t key,char* output,int capacity){
 for(unsigned i=nameTotal;i-->0;)if(names[i].key==key){snprintf(output,capacity,"%s",names[i].name);return true;}
 return false;
}
// The bridge's nameAt takes an FName address; safeName passes object+12.
static bool nameAt(uintptr_t fname,char* output,int capacity){return lookupName(fname,output,capacity);}
static bool safeName(uintptr_t object,char* output,int capacity){return object&&lookupName(object+12,output,capacity);}
struct LocalStateBinding{uintptr_t object;unsigned index;};
static uintptr_t localWeaponPlayerState=0;static unsigned localWeaponPlayerStateIndex=0;
static unsigned notified=0;static uintptr_t notifiedActor=0;
static void notifyLocalProjectile(uintptr_t actor){notified++;notifiedActor=actor;}
static void clearLocalProjectileContext(){}
// configure and install need the game's objects and code; they are not called here.
#pragma clang diagnostic ignored "-Wunused-function"
#include "../LocalOverlapIdentity.h"
#include "../LocalProjectilePresentation.h"
static int failures=0;static unsigned checks=0;
#define CHECK(c) do{checks++;if(!(c)){printf("FAILED line %d: %s\n",__LINE__,#c);failures++;}}while(0)
template<class T> static T& at(uintptr_t p,size_t o){return *reinterpret_cast<T*>(p+o);}
static uintptr_t block(size_t n){return reinterpret_cast<uintptr_t>(calloc(1,n));}
static uintptr_t object(size_t n,const char* name){const uintptr_t o=block(n);at<unsigned>(o,8)=objectTotal;objects[objectTotal++]=o;if(name)setName(o+12,name);return o;}
static void resetObjects(){objectTotal=0;nameTotal=0;}
#if SPECTRE_PRESENTATION_BUILD==61
// A class as LocalAimPresentation.h 119-122 tests it: [class+0x40] depth, [class+0x38] the chain, chain[depth] = class+0x38.
static uintptr_t classClass,scriptPackage,jsPackage;
static uintptr_t makeClass(uintptr_t parent,const char* name,uintptr_t outer){
 const uintptr_t c=object(0x100,name);const int depth=parent?at<int>(parent,0x40)+1:0;
 uintptr_t* chain=static_cast<uintptr_t*>(calloc(depth+1,sizeof(uintptr_t)));
 for(int i=0;i<depth;i++)chain[i]=at<uintptr_t*>(parent,0x38)[i];
 chain[depth]=c+0x38;at<uintptr_t*>(c,0x38)=chain;at<int>(c,0x40)=depth;
 at<uintptr_t>(c,0x18)=classClass;at<uintptr_t>(c,0x20)=outer;return c;
}
static const uint64_t mask=0xb7af68eb3ba6ff9cull;
static uintptr_t beginPlay(uintptr_t cls,uintptr_t exec,unsigned short params){
 const uintptr_t f=object(0x200,"ReceiveBeginPlay");at<uintptr_t>(f,0x20)=cls;at<uint64_t>(f,0x108)=exec^mask;at<unsigned short>(f,0xec)=params;return f;
}
static uintptr_t nativeObject,nativeActor,nativeProjectile,nativePawn,otherBase;
// The object table of the game as far as the selector reads it. `leaveOut` drops one required class.
static uintptr_t fnDagger,fnWrongEntry,fnWrongParams,fnUnrelated,fnRequired[4];
static void buildTable(const char* leaveOut,bool secondBase){
 resetObjects();
 classClass=object(0x100,"Class");at<uintptr_t>(classClass,0x18)=classClass;
 scriptPackage=object(0x100,"/Script/Spectre");jsPackage=object(0x100,"/Script/Javascript");
 nativeObject=makeClass(0,"Object",scriptPackage);nativeActor=makeClass(nativeObject,"Actor",scriptPackage);
 nativeProjectile=makeClass(nativeActor,"AbilityProjectile",scriptPackage);
 nativePawn=makeClass(nativeActor,"SpectrePlayerPawn",scriptPackage);
 if(secondBase)makeClass(nativeActor,"AbilityProjectile",scriptPackage);
 // Same name, wrong outer: not the native class.
 makeClass(nativeActor,"AbilityProjectile",jsPackage);
 const uintptr_t jsBase=makeClass(nativeProjectile,"JS_BaseProjectile",jsPackage);
 const uintptr_t grenade=makeClass(jsBase,"JS_GrenadeProjectile",jsPackage);
 const uintptr_t redeployBase=makeClass(jsBase,"JS_BaseRedeployThrow_Projectile",jsPackage);
 const uintptr_t redeploy=makeClass(redeployBase,"JS_RedeployThrow_Projectile",jsPackage);
 const uintptr_t flash=makeClass(grenade,"JS_Soldier_FlashProjectile",jsPackage);
 const uintptr_t splinter=makeClass(jsBase,"JS_Soldier_SplinterSubProjectile",jsPackage);
 const uintptr_t dagger=makeClass(jsBase,"JS_DaggerProjectile",jsPackage);
 const uintptr_t mine=makeClass(grenade,"JS_ProxMine_Projectile",jsPackage);
 const uintptr_t wall=makeClass(jsBase,"JS_MovingWall",jsPackage);
 otherBase=makeClass(nativeActor,"JS_SomethingElse",jsPackage);
 const uintptr_t required[4]={redeploy,grenade,flash,splinter};
 const char* requiredNames[4]={"JS_RedeployThrow_Projectile","JS_GrenadeProjectile","JS_Soldier_FlashProjectile","JS_Soldier_SplinterSubProjectile"};
 const uintptr_t thunk=base+ProjectileScriptThunkRva;
 for(unsigned i=0;i<4;i++)fnRequired[i]=leaveOut&&!strcmp(leaveOut,requiredNames[i])?0:beginPlay(required[i],thunk,0);
 fnDagger=beginPlay(dagger,thunk,0);
 beginPlay(wall,thunk,0);
 fnWrongEntry=beginPlay(mine,base+0x1234560,0);       // derives, but its entry is not the script thunk
 fnWrongParams=beginPlay(mine,thunk,8);               // derives, thunk, but parameters
 fnUnrelated=beginPlay(otherBase,thunk,0);            // thunk, does not derive
 // A Blueprint-style function of another name on a derived class.
 const uintptr_t other=object(0x200,"ReceiveTick");at<uintptr_t>(other,0x20)=grenade;at<uint64_t>(other,0x108)=thunk^mask;
}
static bool scanned(const ProjectileBeginScan& s,uintptr_t f){for(unsigned i=0;i<s.count;i++)if(s.functions[i].object==f)return true;return false;}
#endif
// The game's sort, as the copied tick reaches it: records whether the world had a net driver lent.
// With sortFaults set it then reads address 0x158, as the sort did in runs kits1 and swap3.
static unsigned sortCalls=0;static uintptr_t sortSawDriver=0;static uintptr_t sortWorld=0;
static bool sortFaults=false;static volatile uintptr_t sortSink=0;
static void __fastcall fakeSort(uintptr_t*,int,bool,bool){
 sortCalls++;sortSawDriver=at<uintptr_t>(sortWorld,0x48);
 if(sortFaults)sortSink=*reinterpret_cast<volatile uintptr_t*>(static_cast<uintptr_t>(0x158));
}
static uintptr_t __fastcall fakeGetWorld(uintptr_t actor){return at<uintptr_t>(actor,0x800);}
static uintptr_t fakeActorTable[0x200/8];
static uintptr_t makeActor(uintptr_t world,const char* driverName){
 const uintptr_t a=object(0x1000,"actor");at<uintptr_t*>(a,0)=fakeActorTable;at<uintptr_t>(a,0x800)=world;
 if(driverName)setName(a+0x108,driverName);return a;
}
#if SPECTRE_PRESENTATION_BUILD==61
static void __fastcall fakeOriginalBegin(uintptr_t,uintptr_t,uintptr_t){}
#endif
#if SPECTRE_PRESENTATION_BUILD==62
// ---- C. helpers. The call site's quadword and its page.
static uint64_t qwordAt(uintptr_t a){uint64_t v;memcpy(&v,reinterpret_cast<void*>(a),8);return v;}
static uint64_t qwordOf(const unsigned char* b){uint64_t v;memcpy(&v,b,8);return v;}
static DWORD protectionAt(uintptr_t a){MEMORY_BASIC_INFORMATION m={};return VirtualQuery(reinterpret_cast<void*>(a),&m,sizeof(m))?m.Protect:0;}
// Writes `bytes` at `at` in a page that is execute-read afterwards, as the image's code is.
static void writeCode(uintptr_t at,const unsigned char* bytes,size_t n){
 DWORD old=0;VirtualProtect(reinterpret_cast<void*>(at),n,PAGE_EXECUTE_READWRITE,&old);
 memcpy(reinterpret_cast<void*>(at),bytes,n);
 VirtualProtect(reinterpret_cast<void*>(at),n,PAGE_EXECUTE_READ,&old);
 FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(at),n);
}
static unsigned replacementCalls=0;
static void __fastcall countingReplacement(uintptr_t*,int,bool,bool){replacementCalls++;}
// Calls the executable fake around the call site (image+0x30c1830, see C5).
__declspec(noinline) static void callFakeSite(uintptr_t* actors,int count){
 reinterpret_cast<OriginalActorSort>(base+0x30c1830)(actors,count,false,false);
}
// The guard is around the call (LocalAimPresentation.h 59-61); true if an access violation came up through it.
static bool callFakeSiteFaults(uintptr_t* actors,int count){
 __try{callFakeSite(actors,count);return false;}__except(GetExceptionCode()==EXCEPTION_ACCESS_VIOLATION?EXCEPTION_EXECUTE_HANDLER:EXCEPTION_CONTINUE_SEARCH){return true;}
}
static RUNTIME_FUNCTION fakeSiteUnwind[1];
static DWORD WINAPI otherThreadSort(void* actors){callFakeSite(static_cast<uintptr_t*>(actors),2);return 0;}
#endif
#if SPECTRE_PRESENTATION_BUILD>=63
// ---- D. helpers. The game's two class-constructor wrappers as stand-ins at their image
// addresses (a jump there): each records its call and gives the object its image table, as
// the game's constructors do (image+0x30c0ca1 and image+0x352382d).
static unsigned gameCtorCalls[2]={};static uintptr_t gameCtorInitializer[2]={};
static void __fastcall fakeGameCtor0(uintptr_t initializer){
 gameCtorCalls[0]++;gameCtorInitializer[0]=initializer;
 const uintptr_t o=*reinterpret_cast<uintptr_t*>(initializer);if(o)at<uintptr_t>(o,0x228)=base+0x7662308;
}
static void __fastcall fakeGameCtor1(uintptr_t initializer){
 gameCtorCalls[1]++;gameCtorInitializer[1]=initializer;
 const uintptr_t o=*reinterpret_cast<uintptr_t*>(initializer);if(o)at<uintptr_t>(o,0x228)=base+0x76df6e8;
}
static void writeJump(uintptr_t where,uintptr_t target){
 auto p=reinterpret_cast<unsigned char*>(where);p[0]=0xff;p[1]=0x25;memset(p+2,0,4);memcpy(p+6,&target,8);
 FlushInstructionCache(GetCurrentProcess(),p,14);
}
// Class objects in the vendor layout: +0x18 class, +0x48 super, +0xa8 size, +0xd8 class constructor, +0x110 default object.
struct FakeClasses{uintptr_t meta,bpgc,component,c,a,cdoC,cdoA,derived;};
static FakeClasses fk;
static uintptr_t makeClassObject(uintptr_t meta,const char* name,uintptr_t super,uintptr_t ctor,unsigned size){
 const uintptr_t k=object(0x260,name);at<uintptr_t>(k,0x18)=meta;at<uintptr_t>(k,0x48)=super;at<uintptr_t>(k,0xd8)=ctor;at<unsigned>(k,0xa8)=size;return k;
}
static uintptr_t makeDefault(uintptr_t cls,const char* name,unsigned size,uintptr_t table){
 const uintptr_t d=object(size,name);at<uintptr_t>(d,0x18)=cls;at<unsigned>(d,0x28)=0x10;at<uintptr_t>(cls,0x110)=d;at<uintptr_t>(d,0x228)=table;return d;
}
static void buildClasses(){
 resetObjects();
 fk.meta=object(0x260,"Class");at<uintptr_t>(fk.meta,0x18)=fk.meta;
 fk.bpgc=object(0x260,"BlueprintGeneratedClass");at<uintptr_t>(fk.bpgc,0x18)=fk.meta;at<uintptr_t>(fk.bpgc,0x48)=fk.meta;
 fk.component=makeClassObject(fk.meta,"ActorComponent",0,base+0x1234500,0x100);
 fk.c=makeClassObject(fk.meta,"SpectreOverlapComponent",fk.component,base+0x36947f0,0x2c0);
 fk.a=makeClassObject(fk.meta,"SpectreAbilityOverlapComponent",fk.c,base+0x35237f0,0x340);
 fk.cdoC=makeDefault(fk.c,"Default__SpectreOverlapComponent",0x2c0,base+0x7662308);
 fk.cdoA=makeDefault(fk.a,"Default__SpectreAbilityOverlapComponent",0x340,base+0x76df6e8);
 // A Blueprint class bound before the range: UClass::Bind copied the game's wrapper into it by value.
 fk.derived=makeClassObject(fk.bpgc,"BP_DerivedAbilityOverlap_C",fk.a,base+0x35237f0,0x360);
 at<uintptr_t>(base,0x8e53a08)=fk.c;at<uintptr_t>(base,0x8e4e8c8)=fk.a;
}
// The engine's construction: the object allocated (class, outer, flags set), then call [class+0xd8] with the initializer.
static uintptr_t lastInitializer=0;
static void constructExisting(uintptr_t o){
 static uintptr_t initializer[4];initializer[0]=o;lastInitializer=reinterpret_cast<uintptr_t>(initializer);
 reinterpret_cast<void(__fastcall*)(uintptr_t)>(at<uintptr_t>(at<uintptr_t>(o,0x18),0xd8))(lastInitializer);
}
static uintptr_t construct(uintptr_t cls,uintptr_t outer,unsigned flags,const char* name){
 const uintptr_t o=object(0x360,name);at<uintptr_t>(o,0x18)=cls;at<uintptr_t>(o,0x20)=outer;at<unsigned>(o,0x28)=flags;
 constructExisting(o);return o;
}
static DWORD WINAPI otherThreadConstruct(void* o){
 uintptr_t initializer[1]={reinterpret_cast<uintptr_t>(o)};
 reinterpret_cast<void(__fastcall*)(uintptr_t)>(at<uintptr_t>(at<uintptr_t>(reinterpret_cast<uintptr_t>(o),0x18),0xd8))(reinterpret_cast<uintptr_t>(initializer));
 return 0;
}
static uintptr_t* declineActors=nullptr;static int declineCount=0;
static DWORD WINAPI otherThreadDecline(void*){localOriginalActorSort(declineActors,declineCount,false,false);return 0;}
// Entry [7] of the table copies: stands for the guarded tick copy, which calls the guard.
static unsigned fakeTickCalls=0;
static void __fastcall fakeTick(uintptr_t* actors,int count){fakeTickCalls++;localOriginalActorSort(actors,count,false,false);}
// Review 1: every write that faults inside the fake image while it is sealed (all of
// its committed pages read-only or execute-read), seen before any of the bridge's own
// __try frames can swallow it (the removal walk has one).
static volatile LONG imageWriteFaults=0;static uintptr_t imageWriteFaultAt=0;
static LONG WINAPI imageWriteWatch(EXCEPTION_POINTERS* e){
 const EXCEPTION_RECORD* r=e->ExceptionRecord;
 if(r->ExceptionCode==EXCEPTION_ACCESS_VIOLATION&&r->NumberParameters>=2&&r->ExceptionInformation[0]==1&&
    r->ExceptionInformation[1]>=base&&r->ExceptionInformation[1]<base+0x96ae000){
  InterlockedIncrement(&imageWriteFaults);imageWriteFaultAt=r->ExceptionInformation[1];
 }
 return EXCEPTION_CONTINUE_SEARCH;
}
static bool onBridgeTable(uintptr_t o,unsigned type){return at<uintptr_t*>(o,0x228)==localOverlapTable[type]+1;}
static bool onImageTable(uintptr_t o,unsigned type){return at<uintptr_t>(o,0x228)==base+originalOverlapTables[type];}
#endif
int main(int argc,char** argv){
 if(argc<2){printf("usage: overlap-projectile-harness <runtime/client-image.bin>\n");return 2;}
 base=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,0x96ae000,MEM_RESERVE,PAGE_READWRITE));
 CHECK(base!=0);
 const auto commit=[](uintptr_t rva,size_t size,DWORD protect){return VirtualAlloc(reinterpret_cast<void*>(base+(rva&~uintptr_t(4095))),size,MEM_COMMIT,protect)!=nullptr;};
 // ---- A. The two interface tables, entry [7], as the saved image has them.
 printf("A1. the saved image: entry [7] of both overlap tables is the tick the copy is made of\n");
 {
  FILE* image=fopen(argv[1],"rb");
  if(!image){printf("FAILED: %s could not be opened\n",argv[1]);return 2;}
  unsigned peOffset=0;uint64_t imageBase=0;
  CHECK(fseek(image,0x3c,SEEK_SET)==0&&fread(&peOffset,4,1,image)==1&&fseek(image,peOffset+0x30,SEEK_SET)==0&&fread(&imageBase,8,1,image)==1);
  CHECK(commit(originalOverlapTables[0],0x1000,PAGE_READWRITE)&&commit(originalOverlapTables[1],0x1000,PAGE_READWRITE));
  for(unsigned i=0;i<2;i++){
   uint64_t saved[9]={};
   CHECK(fseek(image,originalOverlapTables[i]-8,SEEK_SET)==0&&fread(saved,8,9,image)==9);
   CHECK(saved[8]-imageBase==LocalOverlapTickSpec.rva);   // table[7]; saved[0] is table[-1]
   auto table=reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i]);
   for(int j=-1;j<8;j++)table[j]=static_cast<uintptr_t>(saved[j+1]-imageBase)+base;
#if SPECTRE_PRESENTATION_BUILD==61
   CHECK(originalOverlapImageEntry(i)==table+7&&*originalOverlapImageEntry(i)==base+LocalOverlapTickSpec.rva);
#else
   CHECK(table[7]==base+LocalOverlapTickSpec.rva);
#endif
   // The private table starts one word earlier, so its [8] is the image's [7] (line 99).
   CHECK(&localOverlapTable[i][8]-&localOverlapTable[i][0]==(table+7)-(table-1));
  }
  fclose(image);
  // As the image's .rdata: read-only.
  DWORD old=0;CHECK(VirtualProtect(reinterpret_cast<void*>(base+(originalOverlapTables[0]&~4095u)),0x1000,PAGE_READONLY,&old));
  CHECK(VirtualProtect(reinterpret_cast<void*>(base+(originalOverlapTables[1]&~4095u)),0x1000,PAGE_READONLY,&old));
 }
#if SPECTRE_PRESENTATION_BUILD==61
 const uintptr_t tick=base+LocalOverlapTickSpec.rva,copy=0x7ff012340000ull;
 printf("A2. switched, then restored by removeOriginalOverlapIdentity (read-only pages)\n");
 {
  uintptr_t* entries[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
  localOverlapImageCopy=copy;
  CHECK(overlapEntriesSwitch(entries,2,tick,copy,localOverlapImageSwitched));
  CHECK(*entries[0]==copy&&*entries[1]==copy&&localOverlapImageSwitched[0]&&localOverlapImageSwitched[1]);
  MEMORY_BASIC_INFORMATION m={};
  CHECK(VirtualQuery(entries[0],&m,sizeof(m))&&m.Protect==PAGE_READONLY);
  CHECK(VirtualQuery(entries[1],&m,sizeof(m))&&m.Protect==PAGE_READONLY);
  removeOriginalOverlapIdentity();
  CHECK(*entries[0]==tick&&*entries[1]==tick&&!localOverlapImageSwitched[0]&&!localOverlapImageSwitched[1]);
  CHECK(logged("Original overlap image tables restored")==1&&logged("foreign=0 stuck=0")==1);
  CHECK(VirtualQuery(entries[0],&m,sizeof(m))&&m.Protect==PAGE_READONLY);
  // Nothing switched: removal writes nothing and logs nothing.
  removeOriginalOverlapIdentity();
  CHECK(logged("Original overlap image tables restored")==1&&*entries[0]==tick&&*entries[1]==tick);
 }
 printf("A3. restore leaves a foreign value alone\n");
 {
  uintptr_t* entries[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
  CHECK(overlapEntriesSwitch(entries,2,tick,copy,localOverlapImageSwitched));
  const uintptr_t foreignValue=0x7ff0aaaa0000ull;
  CHECK(overlapEntryExchange(entries[1],copy,foreignValue));   // someone else's hook on top
  removeOriginalOverlapIdentity();
  CHECK(*entries[0]==tick&&*entries[1]==foreignValue&&!localOverlapImageSwitched[0]&&!localOverlapImageSwitched[1]);
  CHECK(logged("foreign=1 stuck=0")==1);
  CHECK(overlapEntryExchange(entries[1],foreignValue,tick));
 }
 printf("A4. a failure half way leaves nothing switched\n");
 {
  // Second entry not writable: an address that is reserved, not committed.
  uintptr_t* entries[2]={originalOverlapImageEntry(0),reinterpret_cast<uintptr_t*>(base+0x5000000)};
  CHECK(!overlapEntriesSwitch(entries,2,tick,copy,localOverlapImageSwitched));
  CHECK(*entries[0]==tick&&!localOverlapImageSwitched[0]&&!localOverlapImageSwitched[1]);
  // Second entry holds something other than the game's tick.
  uintptr_t other[1]={0x7ff0bbbb0000ull};
  uintptr_t* entries2[2]={originalOverlapImageEntry(0),other};
  CHECK(!overlapEntriesSwitch(entries2,2,tick,copy,localOverlapImageSwitched));
  CHECK(*entries2[0]==tick&&other[0]==0x7ff0bbbb0000ull&&!localOverlapImageSwitched[0]&&!localOverlapImageSwitched[1]);
  // First entry already not the game's: nothing is written at all.
  uintptr_t first[1]={0x7ff0cccc0000ull};
  uintptr_t* entries3[2]={first,originalOverlapImageEntry(1)};
  CHECK(!overlapEntriesSwitch(entries3,2,tick,copy,localOverlapImageSwitched));
  CHECK(first[0]==0x7ff0cccc0000ull&&*originalOverlapImageEntry(1)==tick);
  // No copy: refused before any write.
  uintptr_t* entries4[2]={originalOverlapImageEntry(0),originalOverlapImageEntry(1)};
  CHECK(!overlapEntriesSwitch(entries4,2,tick,0,localOverlapImageSwitched)&&*entries4[0]==tick&&*entries4[1]==tick);
  removeOriginalOverlapIdentity();
  CHECK(*originalOverlapImageEntry(0)==tick&&*originalOverlapImageEntry(1)==tick);
 }
#endif
 printf("A5. the sort wrapper: the game's sort as before unless every actor is in the range world\n");
 {
  resetObjects();
  CHECK(commit(0x30e3000,0x1000,PAGE_EXECUTE_READWRITE));
  // jmp [rip+0] to the stand-in, at the sort's address.
  unsigned char* sort=reinterpret_cast<unsigned char*>(base+0x30e30a0);
  sort[0]=0xff;sort[1]=0x25;memset(sort+2,0,4);const uintptr_t target=reinterpret_cast<uintptr_t>(fakeSort);memcpy(sort+6,&target,8);
  FlushInstructionCache(GetCurrentProcess(),sort,14);
  fakeActorTable[0x170/8]=reinterpret_cast<uintptr_t>(fakeGetWorld);
  const uintptr_t world=object(0x200,"ShootingRange_P"),otherWorld=object(0x200,"MainMenu"),driver=object(0x200,"DemoNetDriver");
  at<uintptr_t>(driver,0x158)=block(0x40);sortWorld=world;
  localIdentityWorld=world;localIdentityWorldIndex=at<unsigned>(world,8);localIdentityDriver=driver;localIdentityDriverIndex=at<unsigned>(driver,8);
  uintptr_t inRange[2]={makeActor(world,"GameNetDriver"),makeActor(world,"GameNetDriver")};
  uintptr_t mixed[2]={makeActor(world,"GameNetDriver"),makeActor(otherWorld,"GameNetDriver")};
  uintptr_t elsewhere[2]={makeActor(otherWorld,"GameNetDriver"),makeActor(otherWorld,"GameNetDriver")};
  sortCalls=0;localOriginalActorSort(inRange,2,false,false);
  CHECK(sortCalls==1&&sortSawDriver==driver&&at<uintptr_t>(world,0x48)==0);
  sortCalls=0;localOriginalActorSort(mixed,2,false,false);
  CHECK(sortCalls==1&&sortSawDriver==0);
  sortCalls=0;localOriginalActorSort(elsewhere,2,false,false);
  CHECK(sortCalls==1&&sortSawDriver==0);
  sortCalls=0;localOriginalActorSort(inRange,1,false,false);
  CHECK(sortCalls==1&&sortSawDriver==0);
  // After the range is left (world reset by removeOriginalOverlapIdentity): never lent.
  removeOriginalOverlapIdentity();
  sortCalls=0;localOriginalActorSort(inRange,2,false,false);
  CHECK(sortCalls==1&&sortSawDriver==0&&at<uintptr_t>(world,0x48)==0);
 }
#if SPECTRE_PRESENTATION_BUILD==61
 // ---- B. The projectile selector and the ownership decision.
 printf("B1. the selector: derives / does not derive / wrong entry / parameters\n");
 {
  buildTable(nullptr,false);
  static ProjectileBeginScan s;
  const char* why=projectileBeginScan(s);
  CHECK(why==nullptr);
  CHECK(s.baseClass.object==nativeProjectile&&s.pawnClass.object==nativePawn);
  CHECK(s.count==6);
  for(unsigned i=0;i<4;i++)CHECK(scanned(s,fnRequired[i]));
  CHECK(scanned(s,fnDagger));
  CHECK(!scanned(s,fnWrongEntry)&&!scanned(s,fnWrongParams)&&!scanned(s,fnUnrelated));
  bool wall=false;for(unsigned i=0;i<s.count;i++)if(!strcmp(s.classes[i],"JS_MovingWall"))wall=true;
  CHECK(wall);
 }
 printf("B2. the selector: a class hooked until v60 missing, or the base class ambiguous\n");
 {
  static ProjectileBeginScan s;
  const char* names4[4]={"JS_RedeployThrow_Projectile","JS_GrenadeProjectile","JS_Soldier_FlashProjectile","JS_Soldier_SplinterSubProjectile"};
  for(const char* missing:names4){
   buildTable(missing,false);
   const char* why=projectileBeginScan(s);
   CHECK(why&&strstr(why,"hooked until v60"));
  }
  buildTable(nullptr,true);
  const char* why=projectileBeginScan(s);
  CHECK(why&&strstr(why,"AbilityProjectile"));
 }
 printf("B3. ownership\n");
 {
  buildTable(nullptr,false);
  const uintptr_t local=object(0x400,"PlayerState"),remote=object(0x400,"PlayerState");
  const uintptr_t pawnBp=makeClass(nativePawn,"BP_Spectre_Pawn_FT_C",jsPackage);
  const uintptr_t deviceClass=makeClass(nativeActor,"BP_Soldier_SplinterSpawner_C",jsPackage);
  auto pawn=[&](uintptr_t state){const uintptr_t p=object(0x1000,"pawn");at<uintptr_t>(p,0x18)=pawnBp;at<uintptr_t>(p,0x2c8)=state;return p;};
  auto device=[&](uintptr_t lookalike){const uintptr_t d=object(0x1000,"device");at<uintptr_t>(d,0x18)=deviceClass;at<uintptr_t>(d,0x2c8)=lookalike;return d;};
  auto projectile=[&](uintptr_t owner,uintptr_t instigator){const uintptr_t a=object(0x1000,"projectile");at<uintptr_t>(a,0x100)=owner;at<uintptr_t>(a,0x140)=instigator;return a;};
  const uintptr_t mine=pawn(local),theirs=pawn(remote);
  CHECK(projectileIsLocal(projectile(mine,0),local,nativePawn));                    // owner pawn, local
  CHECK(projectileIsLocal(projectile(mine,mine),local,nativePawn));
  CHECK(!projectileIsLocal(projectile(theirs,0),local,nativePawn));                 // owner pawn of another player
  CHECK(!projectileIsLocal(projectile(theirs,mine),local,nativePawn));              // the Owner decides when it is a pawn
  CHECK(projectileIsLocal(projectile(device(0),mine),local,nativePawn));            // device owner, local instigator
  CHECK(!projectileIsLocal(projectile(device(0),theirs),local,nativePawn));         // device owner, another player's instigator
  CHECK(!projectileIsLocal(projectile(device(local),0),local,nativePawn));          // device owner, no instigator; its +0x2c8 is not read as a state
  CHECK(!projectileIsLocal(projectile(0,0),local,nativePawn));
  CHECK(projectileIsLocal(projectile(0,mine),local,nativePawn));                    // no owner, local instigator
  // An instigator that is not a live object, or a device as instigator: never a pawn.
  const uintptr_t stale=pawn(local);objects[at<unsigned>(stale,8)]=0;
  CHECK(!projectileIsLocal(projectile(device(0),stale),local,nativePawn));
  CHECK(!projectileIsLocal(projectile(device(0),device(local)),local,nativePawn));
  CHECK(!projectileIsLocal(projectile(mine,0),0,nativePawn)&&!projectileIsLocal(projectile(mine,0),local,0));
  // Through the hook body: a device-owned projectile of the local player gets the
  // display table and the hand-over; one of another player gets neither.
  localWeaponPlayerState=local;localWeaponPlayerStateIndex=at<unsigned>(local,8);
  projectilePawnClass={nativePawn,at<unsigned>(nativePawn,8)};originalProjectileBegin=fakeOriginalBegin;
  auto withMovement=[&](uintptr_t a){
   const uintptr_t movement=object(0x400,"movement"),state=block(0x40);
   at<uintptr_t>(movement,0)=base+0x76617a8;at<uintptr_t>(movement,0xf8)=base+0x7661708;at<uintptr_t>(movement,0x1a8)=state;at<unsigned char>(state,0x31)=1;
   at<uintptr_t>(a,0x310)=movement;at<unsigned char>(a,0x114)=3;return movement;
  };
  const uintptr_t ours=projectile(device(0),mine),theirsProjectile=projectile(device(0),theirs);
  const uintptr_t ourMovement=withMovement(ours),theirMovement=withMovement(theirsProjectile);
  notified=0;localProjectileBegin(ours,0,0);
  CHECK(at<uintptr_t*>(ourMovement,0xf8)==projectileDisplayTable+1&&notified==1&&notifiedActor==ours);
  localProjectileBegin(ours,0,0);                                                     // a second run changes nothing
  CHECK(at<uintptr_t*>(ourMovement,0xf8)==projectileDisplayTable+1&&notified==1);
  localProjectileBegin(theirsProjectile,0,0);
  CHECK(at<uintptr_t>(theirMovement,0xf8)==base+0x7661708&&notified==1);
  // Removal puts the movement component's table back.
  removeProjectilePresentation();
  CHECK(at<uintptr_t>(ourMovement,0xf8)==base+0x7661708&&projectilePawnClass.object==0);
 }
#endif
#if SPECTRE_PRESENTATION_BUILD==62
 // ---- C. v62: the sort's one call site, image+0x30c1838, redirected to the guard.
 windowThread=GetCurrentThreadId();
 const uintptr_t site=base+OverlapSortCallRva;
 unsigned char saved[8]={};
 printf("C1. the saved image's call site: accepted; only the four displacement bytes change, to the trampoline\n");
 {
  FILE* image=fopen(argv[1],"rb");
  CHECK(image&&fseek(image,OverlapSortCallRva,SEEK_SET)==0&&fread(saved,1,8,image)==8);
  if(image)fclose(image);
  const unsigned char expected[8]={0xe8,0x63,0x18,0x02,0x00,0x49,0x8b,0x7f};
  CHECK(!memcmp(saved,expected,8));                      // call image+0x30e30a0; mov rdi,[r15+0x28] begins
  CHECK((site&7)==0&&(site&63)==0x38);                   // one aligned quadword, the last of its cache line
  CHECK(commit(0x30c1000,0x1000,PAGE_EXECUTE_READWRITE));
  writeCode(site,saved,8);
  OverlapSortRedirect r={};const char* why="unset";uint64_t seen=0;
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==1&&why==nullptr&&seen==qwordOf(saved));
  unsigned char now[8];memcpy(now,reinterpret_cast<void*>(site),8);
  int32_t relative=0;memcpy(&relative,now+1,4);
  CHECK(now[0]==0xe8&&!memcmp(now+5,saved+5,3));        // opcode and the next instruction untouched
  CHECK(r.trampoline&&site+5+static_cast<intptr_t>(relative)==reinterpret_cast<uintptr_t>(r.trampoline));
  const unsigned char jump[6]={0xff,0x25,0,0,0,0};
  CHECK(!memcmp(r.trampoline,jump,6)&&overlapSortTrampolineTarget(r.trampoline)==reinterpret_cast<uintptr_t>(countingReplacement));
  CHECK(protectionAt(site)==PAGE_EXECUTE_READ&&protectionAt(reinterpret_cast<uintptr_t>(r.trampoline))==PAGE_EXECUTE_READ);
  // No unwind entry for the trampoline: it is never a frame (entered by a call, left by a jump).
  DWORD64 unwindBase=0;
  CHECK(RtlLookupFunctionEntry(reinterpret_cast<DWORD64>(r.trampoline),&unwindBase,nullptr)==nullptr);
  // The guard it jumps to is compiled code with an unwind entry of its own.
  CHECK(RtlLookupFunctionEntry(reinterpret_cast<DWORD64>(localOriginalActorSort),&unwindBase,nullptr)!=nullptr);
  printf("C2. a second install changes nothing\n");
  unsigned char* first=r.trampoline;const uint64_t patched=qwordAt(site);
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==2&&qwordAt(site)==patched&&r.trampoline==first);
  printf("C3. restore puts the original bytes back; a second restore writes nothing\n");
  CHECK(overlapSortRedirectRestore(r)==1&&qwordAt(site)==qwordOf(saved)&&!r.installed&&protectionAt(site)==PAGE_EXECUTE_READ);
  CHECK(overlapSortRedirectRestore(r)==2&&qwordAt(site)==qwordOf(saved));
  // Installed again: the same trampoline, the same bytes as the first time.
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==1&&r.trampoline==first&&qwordAt(site)==patched);
  // Someone else rewrites the call afterwards: a further install refuses, and restore leaves their bytes alone.
  const unsigned char foreign[8]={0xe8,0x11,0x22,0x33,0x00,0x49,0x8b,0x7f};
  writeCode(site,foreign,8);
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==0&&why&&qwordAt(site)==qwordOf(foreign));
  CHECK(overlapSortRedirectRestore(r)==0&&!r.installed&&qwordAt(site)==qwordOf(foreign));
  writeCode(site,saved,8);
 }
 printf("C4. wrong opcode, wrong target, unreadable site: refused and nothing written\n");
 {
  const unsigned char jmpToSort[8]={0xe9,0x63,0x18,0x02,0x00,0x49,0x8b,0x7f};       // a jump, not a call
  const unsigned char callElsewhere[8]={0xe8,0x73,0x18,0x02,0x00,0x49,0x8b,0x7f};   // call image+0x30e30b0
  const unsigned char nops[8]={0x90,0x90,0x90,0x90,0x90,0x49,0x8b,0x7f};
  const unsigned char* wrong[3]={jmpToSort,callElsewhere,nops};
  for(const unsigned char* bytes:wrong){
   writeCode(site,bytes,8);
   OverlapSortRedirect r={};const char* why=nullptr;uint64_t seen=0;
   CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==0&&why);
   CHECK(qwordAt(site)==qwordOf(bytes)&&seen==qwordOf(bytes)&&!r.installed&&!r.trampoline&&protectionAt(site)==PAGE_EXECUTE_READ);
   CHECK(overlapSortRedirectRestore(r)==2&&qwordAt(site)==qwordOf(bytes));
  }
  // An image whose call site page is not committed: refused before any read.
  OverlapSortRedirect r={};const char* why=nullptr;uint64_t seen=0;
  CHECK(overlapSortRedirectInstall(r,base+0x10000,reinterpret_cast<uintptr_t>(countingReplacement),why,seen)==0&&why&&seen==0&&!r.trampoline);
  writeCode(site,saved,8);
 }
 // The executable fake: sub rsp,28h; 4 nops; at +8 the call exactly as the image has
 // it (the same displacement reaches the same sort); add rsp,28h; ret. Unwind data for
 // it as the image's own .pdata would give the tick: a 4-byte prolog allocating 28h.
 const unsigned char fakeCaller[18]={0x48,0x83,0xec,0x28,0x90,0x90,0x90,0x90,0xe8,0x63,0x18,0x02,0x00,0x48,0x83,0xc4,0x28,0xc3};
 const unsigned char fakeUnwindInfo[8]={0x01,0x04,0x01,0x00,0x04,0x42,0x00,0x00};
 writeCode(base+0x30c1830,fakeCaller,sizeof(fakeCaller));
 writeCode(base+0x30c1900,fakeUnwindInfo,sizeof(fakeUnwindInfo));
 fakeSiteUnwind[0]={0x30c1830,0x30c1830+sizeof(fakeCaller),0x30c1900};
 CHECK(RtlAddFunctionTable(fakeSiteUnwind,1,base));
 const uint64_t executable=qwordAt(site);
 resetObjects();
 const uintptr_t world=object(0x200,"ShootingRange_P"),driver=object(0x200,"DemoNetDriver");
 at<uintptr_t>(driver,0x158)=block(0x40);sortWorld=world;
 uintptr_t inRange[2]={makeActor(world,"GameNetDriver"),makeActor(world,"GameNetDriver")};
 const auto configureFakes=[&](){localIdentityWorld=world;localIdentityWorldIndex=at<unsigned>(world,8);localIdentityDriver=driver;localIdentityDriverIndex=at<unsigned>(driver,8);};
 printf("C5. the call executed: before, the game's sort without the driver; redirected, through the guard with it; restored, without\n");
 {
  configureFakes();
  sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1&&sortSawDriver==0);                 // the image's own path: what crashed in swap3
  OverlapSortRedirect r={};const char* why=nullptr;uint64_t seen=0;
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(localOriginalActorSort),why,seen)==1);
  sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1&&sortSawDriver==driver&&at<uintptr_t>(world,0x48)==0);
  // Range left: the redirect stays, the guard falls back to the game's sort.
  removeOriginalOverlapIdentity();
  sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1&&sortSawDriver==0&&at<uintptr_t>(world,0x48)==0);
  CHECK(overlapSortRedirectRestore(r)==1&&qwordAt(site)==executable);
  configureFakes();
  sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1&&sortSawDriver==0);
  removeOriginalOverlapIdentity();
 }
 printf("C6. exceptions still unwind: a fault beneath the redirected call reaches a handler above it\n");
 {
  OverlapSortRedirect r={};const char* why=nullptr;uint64_t seen=0;
  CHECK(overlapSortRedirectInstall(r,base,reinterpret_cast<uintptr_t>(localOriginalActorSort),why,seen)==1);
  // The game's sort faults while the driver is lent: the guard's __finally gives the world back.
  configureFakes();sortFaults=true;sortCalls=0;
  CHECK(callFakeSiteFaults(inRange,2)&&sortCalls==1&&sortSawDriver==driver);
  CHECK(at<uintptr_t>(world,0x48)==0);
  // Faulting with nothing lent (fallback path), and again: the stack is intact each time.
  removeOriginalOverlapIdentity();
  CHECK(callFakeSiteFaults(inRange,2)&&at<uintptr_t>(world,0x48)==0);
  sortFaults=false;sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1);
  CHECK(overlapSortRedirectRestore(r)==1&&qwordAt(site)==executable);
 }
 printf("C7. the bridge's entry: one line when installed, none for a second install, one with the bytes when refused\n");
 {
  const unsigned before=logged("Overlap sort call site redirected");
  installOverlapSortRedirect();
  CHECK(logged("Overlap sort call site redirected")==before+1&&localOverlapSortRedirect.installed);
  CHECK(logged("bytes e8 63 18 02 00 48 83 c4 now e8 ")==1&&localOverlapSortRedirect.trampolineTarget==reinterpret_cast<uintptr_t>(localRedirectedActorSort));
  installOverlapSortRedirect();
  CHECK(logged("Overlap sort call site redirected")==before+1&&logged("refused")==0);
  removeOverlapSortRedirect();
  CHECK(qwordAt(site)==executable&&!localOverlapSortRedirect.installed);
  // On another thread than the game window's: refused before anything is read.
  windowThread=GetCurrentThreadId()+1;
  installOverlapSortRedirect();
  CHECK(logged("refused: not on the game window thread; bytes at game+0x30c1838: not read")==1&&qwordAt(site)==executable);
  windowThread=GetCurrentThreadId();
  // Wrong bytes: refused, and the line shows what was there.
  const unsigned char jmpToSort[8]={0xe9,0x63,0x18,0x02,0x00,0x49,0x8b,0x7f};
  writeCode(site,jmpToSort,8);
  installOverlapSortRedirect();
  CHECK(logged("refused: not a call (E8); bytes at game+0x30c1838: e9 63 18 02 00 49 8b 7f")==1&&qwordAt(site)==qwordOf(jmpToSort)&&!localOverlapSortRedirect.installed);
  removeOverlapSortRedirect();
  CHECK(qwordAt(site)==qwordOf(jmpToSort));
  writeCode(site,reinterpret_cast<const unsigned char*>(&executable),8);
 }
 printf("C8. (review) the bridge's entry: the guard on the game window thread only; any other thread gets the game's own sort; counts at range leave\n");
 {
  const unsigned lines=logged("Overlap sort call site, this range:");
  configureFakes();
  installOverlapSortRedirect();
  CHECK(localOverlapSortRedirect.installed&&localOverlapSortRedirect.trampolineTarget==reinterpret_cast<uintptr_t>(localRedirectedActorSort));
  sortCalls=0;callFakeSite(inRange,2);
  CHECK(sortCalls==1&&sortSawDriver==driver&&at<uintptr_t>(world,0x48)==0);
  CHECK(localRedirectSorts==1&&localRedirectLent==1&&localRedirectOtherThread==0);
  // The same call from another thread: the game's sort, nothing lent.
  sortCalls=0;sortSawDriver=1;
  HANDLE other=CreateThread(nullptr,0,otherThreadSort,inRange,0,nullptr);
  CHECK(other&&WaitForSingleObject(other,10000)==WAIT_OBJECT_0);
  if(other)CloseHandle(other);
  CHECK(sortCalls==1&&sortSawDriver==0&&at<uintptr_t>(world,0x48)==0);
  CHECK(localRedirectSorts==1&&localRedirectLent==1&&localRedirectOtherThread==1);
  // A sort the guard does not lend for (one actor): counted, not lent.
  sortCalls=0;callFakeSite(inRange,1);
  CHECK(sortCalls==1&&sortSawDriver==0&&localRedirectSorts==2&&localRedirectLent==1);
  // Range left: one line with the counts, which then start again.
  removeOriginalOverlapIdentity();
  CHECK(logged("Overlap sort call site, this range: sorts through the redirect=2, identity cache lent=1; on other threads, the game's own sort=1")==1);
  CHECK(logged("Overlap sort call site, this range:")==lines+1&&localRedirectSorts==0&&localRedirectOtherThread==0);
  // Left again with no range configured: no further line.
  removeOriginalOverlapIdentity();
  CHECK(logged("Overlap sort call site, this range:")==lines+1);
  removeOverlapSortRedirect();
  CHECK(qwordAt(site)==executable&&!localOverlapSortRedirect.installed);
 }
 RtlDeleteFunctionTable(fakeSiteUnwind);
#endif
#if SPECTRE_PRESENTATION_BUILD>=63
 // ---- D. v63: the class-constructor route.
 windowThread=GetCurrentThreadId();
 // The image's .data holding the two class pointers, and the two wrappers' code (stand-ins).
 CHECK(commit(0x8e4e000,0x1000,PAGE_READWRITE)&&commit(0x8e53000,0x1000,PAGE_READWRITE));
 CHECK(commit(0x3694000,0x1000,PAGE_EXECUTE_READWRITE)&&commit(0x3523000,0x1000,PAGE_EXECUTE_READWRITE));
 writeJump(base+0x36947f0,reinterpret_cast<uintptr_t>(fakeGameCtor0));
 writeJump(base+0x35237f0,reinterpret_cast<uintptr_t>(fakeGameCtor1));
 // Review 1: the fake image sealed while the bridge's code runs. Its committed pages are
 // the two tables (read-only since A1), the .data page of each class pointer and the code
 // page of each wrapper; the rest is reserved only. A write by the bridge into any of them
 // faults and is counted by imageWriteWatch (checked after every step below).
 CHECK(AddVectoredExceptionHandler(1,imageWriteWatch)!=nullptr);
 const auto seal=[&](bool on){
  static const unsigned dataPages[2]={0x8e4e000u,0x8e53000u},codePages[2]={0x3694000u,0x3523000u};
  DWORD old=0;bool ok=true;
  for(unsigned i=0;i<2;i++)ok&=VirtualProtect(reinterpret_cast<void*>(base+dataPages[i]),0x1000,on?PAGE_READONLY:PAGE_READWRITE,&old)!=0;
  for(unsigned i=0;i<2;i++)ok&=VirtualProtect(reinterpret_cast<void*>(base+codePages[i]),0x1000,on?PAGE_EXECUTE_READ:PAGE_EXECUTE_READWRITE,&old)!=0;
  return ok;
 };
 // The table copies as configureOriginalOverlapIdentity leaves them: the image tables from
 // [-1], with [8] (interface entry [7]) the guarded tick copy, here a stand-in.
 for(unsigned i=0;i<2;i++){
  memcpy(localOverlapTable[i],reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i])-1,sizeof(localOverlapTable[i]));
  localOverlapTable[i][8]=reinterpret_cast<uintptr_t>(fakeTick);
 }
 uintptr_t imageTables[2][9];
 for(unsigned i=0;i<2;i++)memcpy(imageTables[i],reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i])-1,sizeof(imageTables[i]));
 const auto imageTablesUnchanged=[&](){for(unsigned i=0;i<2;i++)if(memcmp(imageTables[i],reinterpret_cast<uintptr_t*>(base+originalOverlapTables[i])-1,sizeof(imageTables[i])))return false;return imageWriteFaults==0;};
 const unsigned char wrapperJump[2]={0xff,0x25};
 const auto wrappersUnchanged=[&](){return !memcmp(reinterpret_cast<void*>(base+0x36947f0),wrapperJump,2)&&!memcmp(reinterpret_cast<void*>(base+0x35237f0),wrapperJump,2);};
 uintptr_t world=0,otherWorld=0,driver=0;
 const auto makeRange=[&](){
  world=object(0x200,"ShootingRange_P");otherWorld=object(0x200,"MainMenu");driver=object(0x200,"DemoNetDriver");
  at<uintptr_t>(driver,0x158)=block(0x40);sortWorld=world;
  localIdentityWorld=world;localIdentityWorldIndex=at<unsigned>(world,8);localIdentityDriver=driver;localIdentityDriverIndex=at<unsigned>(driver,8);
 };
 const uintptr_t bridge0=overlapBridgeConstructor(0),bridge1=overlapBridgeConstructor(1);
 CHECK(bridge0&&bridge1&&bridge0!=bridge1&&!overlapInsideImage(bridge0)&&!overlapInsideImage(bridge1));
 printf("D1. the proof on fake class objects: accepted; every class holding a game wrapper gets this bridge's\n");
 buildClasses();makeRange();
 CHECK(seal(true));   // review 1: sealed from here to D11
 size_t mark=logUsed;
 CHECK(installOverlapClassConstructors());
 CHECK(at<uintptr_t>(fk.c,0xd8)==bridge0&&at<uintptr_t>(fk.a,0xd8)==bridge1&&at<uintptr_t>(fk.derived,0xd8)==bridge1);
 CHECK(at<uintptr_t>(fk.component,0xd8)==base+0x1234500);                 // another class: untouched
 CHECK(localOverlapClassArmed==1&&localOverlapClassSwapCount==3);
 CHECK(loggedAfter(mark,"Overlap class proof SpectreOverlapComponent: game+8e53a08=")==1&&loggedAfter(mark,"Overlap class proof SpectreAbilityOverlapComponent: game+8e4e8c8=")==1);
 CHECK(loggedAfter(mark,"(by name ")==2&&loggedAfter(mark,", 1 so named)")==2&&loggedAfter(mark,"+0xd8=game+36947f0 (xor ")==1&&loggedAfter(mark,"+0xd8=game+35237f0 (xor ")==1);
 CHECK(loggedAfter(mark,"+0xa8=0x2c0 ")==1&&loggedAfter(mark,"+0xa8=0x340 ")==1&&loggedAfter(mark,"default+0x228=game+7662308")==1&&loggedAfter(mark,"default+0x228=game+76df6e8")==1);
 CHECK(loggedAfter(mark,"Overlap class constructor found class=")==3&&loggedAfter(mark,"name=BP_DerivedAbilityOverlap_C ")==1&&loggedAfter(mark,"(the game's wrapper of type 1)")==2);
 CHECK(loggedAfter(mark,"Overlap class constructors replaced on 3 of 3 classes")==1&&loggedAfter(mark,"differs")==0&&loggedAfter(mark,"armed=1")==1);
 CHECK(imageTablesUnchanged()&&wrappersUnchanged());
 // Asked again while replaced: refused, nothing changes.
 mark=logUsed;
 CHECK(!installOverlapClassConstructors());
 CHECK(loggedAfter(mark,"Overlap class proof differs: class constructors are already replaced")==1&&loggedAfter(mark,"not replaced")==1);
 CHECK(at<uintptr_t>(fk.c,0xd8)==bridge0&&at<uintptr_t>(fk.a,0xd8)==bridge1&&localOverlapClassArmed==1&&localOverlapClassSwapCount==3);
 printf("D2. constructions on the game thread: the game's wrapper runs with the same initializer, then the one store\n");
 const uintptr_t actor=makeActor(world,"GameNetDriver"),elsewhereActor=makeActor(otherWorld,"GameNetDriver");
 const size_t movesMark=logUsed;
 const uintptr_t flash=construct(fk.c,actor,0,"FlashOverlapComponent");
 CHECK(gameCtorCalls[0]==1&&gameCtorInitializer[0]==lastInitializer&&onBridgeTable(flash,0));
 const uintptr_t ability=construct(fk.a,actor,0,"AbilityOverlap");
 CHECK(gameCtorCalls[1]==1&&gameCtorInitializer[1]==lastInitializer&&onBridgeTable(ability,1));
 const uintptr_t derivedObject=construct(fk.derived,actor,0,"BP_DerivedAbilityOverlap_C_0");
 CHECK(gameCtorCalls[1]==2&&onBridgeTable(derivedObject,1));
 const uintptr_t elsewhereObject=construct(fk.c,elsewhereActor,0,"MenuOverlap");   // any world: moved too
 CHECK(onBridgeTable(elsewhereObject,0));
 CHECK(localOverlapConstructSeen==4&&localOverlapConstructMoved==4&&localOverlapConstructTemplate==0&&localOverlapConstructOffThread==0);
 CHECK(loggedAfter(movesMark,"Overlap class constructor moved component=")==4);
 { char line[160];snprintf(line,sizeof(line),"Overlap class constructor moved component=%llx outer=%llx type=1 to the guarded tick",(unsigned long long)ability,(unsigned long long)actor);CHECK(loggedAfter(movesMark,line)==1); }
 CHECK(imageTablesUnchanged()&&wrappersUnchanged());
 printf("D3. default objects and templates are left on the image table; a null object is passed through\n");
 const uintptr_t cdoLike=construct(fk.c,actor,0x10,"Default__Something");                 // flag 0x10 on the object
 const uintptr_t subobject=construct(fk.a,fk.cdoC,0,"TemplateSubobject");                // its outer has flag 0x10
 const uintptr_t orphan=construct(fk.c,0,0,"NoOuter");                                   // no outer
 CHECK(onImageTable(cdoLike,0)&&onImageTable(subobject,1)&&onImageTable(orphan,0));
 CHECK(localOverlapConstructTemplate==3&&localOverlapConstructMoved==4&&localOverlapConstructSeen==7);
 { uintptr_t empty[1]={0};const unsigned before=gameCtorCalls[0];
   reinterpret_cast<void(__fastcall*)(uintptr_t)>(at<uintptr_t>(fk.c,0xd8))(reinterpret_cast<uintptr_t>(empty));
   CHECK(gameCtorCalls[0]==before+1&&localOverlapConstructSeen==8&&localOverlapConstructMoved==4); }
 printf("D4. a construction on another thread: moved, counted, no log line from that thread\n");
 const uintptr_t threaded=object(0x360,"ThreadOverlap");at<uintptr_t>(threaded,0x18)=fk.a;at<uintptr_t>(threaded,0x20)=actor;
 mark=logUsed;
 { HANDLE t=CreateThread(nullptr,0,otherThreadConstruct,reinterpret_cast<void*>(threaded),0,nullptr);
   CHECK(t&&WaitForSingleObject(t,10000)==WAIT_OBJECT_0);if(t)CloseHandle(t); }
 CHECK(onBridgeTable(threaded,1)&&localOverlapConstructOffThread==1&&localOverlapConstructMoved==5&&logUsed==mark);
 printf("D5. at most 8 lines a range from the wrapper\n");
 uintptr_t more[6];
 for(unsigned i=0;i<6;i++)more[i]=construct(i&1?fk.a:fk.c,actor,0,"MoreOverlap");
 for(unsigned i=0;i<6;i++)CHECK(onBridgeTable(more[i],i&1));
 CHECK(localOverlapConstructMoved==11&&localOverlapConstructSeen==15&&loggedAfter(movesMark,"Overlap class constructor moved component=")==8);
 printf("D6. the sort guard: declines counted, the first 12 of a range logged with the condition; the game's sort runs as before\n");
 {
  mark=logUsed;
  const uintptr_t inRange2=makeActor(world,"GameNetDriver"),demoNamed=makeActor(world,"DemoNetDriver"),unnamed=makeActor(world,nullptr);
  struct Case{uintptr_t a[2];int count;const char* reason;int element;};
  const Case cases[]={
   {{actor,elsewhereActor},2,"an actor is not in the range world",1},
   {{actor,demoNamed},2,"an actor's net driver name is not GameNetDriver",1},
   {{unnamed,actor},2,"an actor's net driver name could not be read",0},
   {{actor,0},2,"an actor is null or not live",1},
  };
  unsigned declined=0;
  for(const Case& k:cases){
   uintptr_t pair[2]={k.a[0],k.a[1]};sortCalls=0;sortSawDriver=1;
   localOriginalActorSort(pair,k.count,false,false);declined++;
   char line[300];snprintf(line,sizeof(line),"Original overlap identity sort declined count=2 reason=%s element=%d actor=%llx declines=%u; the game's own sort runs",
                           k.reason,k.element,(unsigned long long)k.a[k.element],declined);
   CHECK(sortCalls==1&&sortSawDriver==0&&at<uintptr_t>(world,0x48)==0&&loggedAfter(mark,line)==1);
  }
  static uintptr_t many[5000];for(auto& m:many)m=actor;
  sortCalls=0;localOriginalActorSort(many,5000,false,false);declined++;
  CHECK(sortCalls==1&&sortSawDriver==0&&loggedAfter(mark,"declined count=5000 reason=more than 4096 actors element=-1 actor=0 declines=5;")==1);
  uintptr_t good[2]={actor,inRange2};
  at<uintptr_t>(world,0x48)=0x7ff011110000ull;sortCalls=0;localOriginalActorSort(good,2,false,false);declined++;
  CHECK(sortCalls==1&&sortSawDriver==0x7ff011110000ull&&loggedAfter(mark,"reason=the range world already has a net driver element=-1 actor=0 declines=6;")==1);
  at<uintptr_t>(world,0x48)=0;
  const uintptr_t cache=at<uintptr_t>(driver,0x158);at<uintptr_t>(driver,0x158)=0;
  sortCalls=0;localOriginalActorSort(good,2,false,false);declined++;
  CHECK(sortCalls==1&&sortSawDriver==0&&loggedAfter(mark,"reason=the identity driver has no identity cache element=-1 actor=0 declines=7;")==1);
  at<uintptr_t>(driver,0x158)=cache;
  // Not declines: one actor (the game's sort returns at once), and a lent sort.
  sortCalls=0;localOriginalActorSort(good,1,false,false);
  CHECK(sortCalls==1&&sortSawDriver==0&&localOverlapSortDeclines==7);
  sortCalls=0;localOriginalActorSort(good,2,false,false);
  CHECK(sortCalls==1&&sortSawDriver==driver&&at<uintptr_t>(world,0x48)==0&&localOverlapSortDeclines==7);
  // Ten more: counted, but only 12 lines in the range.
  for(int i=0;i<10;i++){uintptr_t pair[2]={actor,elsewhereActor};localOriginalActorSort(pair,2,false,false);declined++;}
  CHECK(localOverlapSortDeclines==17&&loggedAfter(mark,"Original overlap identity sort declined")==12);
  // On another thread: counted, not logged.
  uintptr_t pair[2]={actor,elsewhereActor};declineActors=pair;declineCount=2;
  const size_t before=logUsed;
  HANDLE t=CreateThread(nullptr,0,otherThreadDecline,nullptr,0,nullptr);
  CHECK(t&&WaitForSingleObject(t,10000)==WAIT_OBJECT_0);if(t)CloseHandle(t);
  CHECK(localOverlapSortDeclines==18&&logUsed==before);
 }
 printf("D7. the census: by the class chain; bridge / image (templates, range world, elsewhere) / other\n");
 // Made before the classes were replaced (the image table, as v60's sweep would find them):
 const uintptr_t early=object(0x2c0,"EarlyOverlap");at<uintptr_t>(early,0x18)=fk.c;at<uintptr_t>(early,0x20)=actor;at<uintptr_t>(early,0x228)=base+0x7662308;
 const uintptr_t earlyElsewhere=object(0x2c0,"EarlyMenuOverlap");at<uintptr_t>(earlyElsewhere,0x18)=fk.a;at<uintptr_t>(earlyElsewhere,0x20)=elsewhereActor;at<uintptr_t>(earlyElsewhere,0x228)=base+0x76df6e8;
 const uintptr_t strange=object(0x360,"OtherTableOverlap");at<uintptr_t>(strange,0x18)=fk.a;at<uintptr_t>(strange,0x20)=actor;at<uintptr_t>(strange,0x228)=0x7ff022220000ull;
 // Not an instance of either class, though its +0x228 holds an image table value: not counted.
 const uintptr_t lookalike=object(0x2c0,"Lookalike");at<uintptr_t>(lookalike,0x18)=fk.component;at<uintptr_t>(lookalike,0x20)=actor;at<uintptr_t>(lookalike,0x228)=base+0x7662308;
 // v60's sweep put this one on the copy and holds it in its bindings list.
 const uintptr_t swept=object(0x2c0,"SweptOverlap");at<uintptr_t>(swept,0x18)=fk.c;at<uintptr_t>(swept,0x20)=actor;at<uintptr_t*>(swept,0x228)=localOverlapTable[0]+1;
 localOverlapBindings[0]={swept,at<unsigned>(swept,8),0};localOverlapCount=1;
 mark=logUsed;
 CHECK(overlapCensus());
 // instances: 2 default objects, flash, ability, derivedObject, elsewhereObject, cdoLike, subobject, orphan, threaded, 6 more, early, earlyElsewhere, strange, swept = 20
 // on the bridge table: flash, ability, derivedObject, elsewhereObject, threaded, 6 more, swept = 12
 // on an image table: 2 default objects, cdoLike, subobject, orphan (templates 5), early (range world), earlyElsewhere (elsewhere) = 7; other: strange
 CHECK(loggedAfter(mark,"Overlap census: instances=20 on-bridge-table=12 on-image-table=7 on-other-table=1 image-table-template=5 image-table-range-world=1 image-table-elsewhere=1 unreadable=0 range-configured=1 armed=1 classes-on-bridge-wrapper=3 classes-on-game-wrapper=0 constructions-seen=15 constructions-moved=11 constructions-template=3 constructions-off-thread=1 constructions-unarmed=0 sort-declines=18")==1);
 CHECK(at<uintptr_t>(lookalike,0x228)==base+0x7662308&&onImageTable(early,0));   // the census writes nothing
 // Review 2: the instance the judged number counts is named, after the census line.
 { char line[300];snprintf(line,sizeof(line),"Overlap instance in the range world still on an image table 1 of 1: object=%llx name=EarlyOverlap class=SpectreOverlapComponent outer=%llx outer-name=actor",
                           (unsigned long long)early,(unsigned long long)actor);
   CHECK(loggedAfter(mark,line)==1&&loggedAfter(mark,"Overlap instance in the range world")==1&&strstr(logText+mark,"Overlap census: ")<strstr(logText+mark,"Overlap instance in")); }
 printf("D8. removal: disarmed, class pointers put back (a foreign one left and logged, one bound while replaced put back), every moved object put back\n");
 const uintptr_t later=makeClassObject(fk.bpgc,"BP_LaterAbilityOverlap_C",fk.a,bridge1,0x360);  // Bind copied the bridge's wrapper
 const uintptr_t foreignValue=base+0x5555550;
 at<uintptr_t>(fk.derived,0xd8)=foreignValue;                                                  // someone else's, on top of the bridge's
 mark=logUsed;
 // Review 2: the order inside the removal, seen when its walk of the array begins: already
 // disarmed, and the listed class pointers already put back (before the walk, not by it).
 static LONG armedAtWalk=-1;static uintptr_t cAtWalk=0,aAtWalk=0;static unsigned walks=0;
 walks=0;objectCountProbe=[](){if(!walks++){armedAtWalk=localOverlapClassArmed;cAtWalk=at<uintptr_t>(fk.c,0xd8);aAtWalk=at<uintptr_t>(fk.a,0xd8);}};
 removeOriginalOverlapIdentity();
 objectCountProbe=nullptr;
 CHECK(walks>=1&&armedAtWalk==0&&cAtWalk==base+0x36947f0&&aAtWalk==base+0x35237f0);
 CHECK(localOverlapClassArmed==0&&localOverlapClassSwapCount==0&&localIdentityWorld==0&&localOverlapCount==0);
 CHECK(at<uintptr_t>(fk.c,0xd8)==base+0x36947f0&&at<uintptr_t>(fk.a,0xd8)==base+0x35237f0&&at<uintptr_t>(later,0xd8)==base+0x35237f0);
 CHECK(at<uintptr_t>(fk.derived,0xd8)==foreignValue);
 CHECK(onImageTable(flash,0)&&onImageTable(ability,1)&&onImageTable(derivedObject,1)&&onImageTable(elsewhereObject,0)&&onImageTable(threaded,1)&&onImageTable(swept,0));
 for(unsigned i=0;i<6;i++)CHECK(onImageTable(more[i],i&1));
 CHECK(at<uintptr_t>(strange,0x228)==0x7ff022220000ull&&onImageTable(early,0)&&onImageTable(cdoLike,0));
 { char line[200];snprintf(line,sizeof(line),"Overlap class constructor not put back: class=%llx holds game+5555550, not this bridge's wrapper; left as it is",(unsigned long long)fk.derived);CHECK(loggedAfter(mark,line)==1); }
 CHECK(loggedAfter(mark,"Overlap class constructors put back on 2 classes (not put back 1, bound while replaced and put back 1); components put back on the image tables=12 (unreadable objects 0)")==1);
 CHECK(loggedAfter(mark,"Overlap class constructors, this range: constructions seen=15 moved=11 template or default object=3 off the game thread=1 unarmed=0; sort declines=18")==1);
 // Order in the log: the put-back line before the range line (the class route goes first, then v60's teardown).
 CHECK(strstr(logText+mark,"Overlap class constructors put back")<strstr(logText+mark,"Overlap class constructors, this range"));
 CHECK(imageTablesUnchanged()&&wrappersUnchanged());
 printf("D9. after removal: a construction already inside the bridge's wrapper passes through; one that stores the copy late is harmless\n");
 const uintptr_t lateObject=object(0x2c0,"LateOverlap");at<uintptr_t>(lateObject,0x18)=fk.c;at<uintptr_t>(lateObject,0x20)=actor;
 { uintptr_t initializer[1]={lateObject};const unsigned before=gameCtorCalls[0];
   localOverlapClassConstructor0(reinterpret_cast<uintptr_t>(initializer));
   CHECK(gameCtorCalls[0]==before+1&&onImageTable(lateObject,0)&&localOverlapConstructUnarmed==1); }
 // Past the armed test before the range was left, the store lands afterwards (as it can on a loading thread):
 at<uintptr_t*>(lateObject,0x228)=localOverlapTable[0]+1;
 // The copies are static and unchanged; entry [7] is still the guarded tick (LocalNativeCopy::release keeps the code mapped).
 CHECK(localOverlapTable[0][8]==reinterpret_cast<uintptr_t>(fakeTick)&&!memcmp(localOverlapTable[0],imageTables[0],8*8));
 { uintptr_t pair[2]={actor,makeActor(world,"GameNetDriver")};
   const uintptr_t* iface=at<uintptr_t*>(lateObject,0x228);
   fakeTickCalls=0;sortCalls=0;sortSawDriver=1;
   reinterpret_cast<void(__fastcall*)(uintptr_t*,int)>(iface[7])(pair,2);
   CHECK(fakeTickCalls==1&&sortCalls==1&&sortSawDriver==0&&at<uintptr_t>(world,0x48)==0); }   // no range: the guard declines, the game's sort runs
 printf("D10. a second range entry in the same process installs again, and its removal also finds the late object\n");
 localIdentityWorld=world;localIdentityWorldIndex=at<unsigned>(world,8);localIdentityDriver=driver;localIdentityDriverIndex=at<unsigned>(driver,8);
 mark=logUsed;
 CHECK(installOverlapClassConstructors());
 CHECK(at<uintptr_t>(fk.c,0xd8)==bridge0&&at<uintptr_t>(fk.a,0xd8)==bridge1&&at<uintptr_t>(later,0xd8)==bridge1&&at<uintptr_t>(fk.derived,0xd8)==foreignValue);
 CHECK(loggedAfter(mark,"Overlap class constructors replaced on 3 of 3 classes")==1&&localOverlapClassArmed==1&&localOverlapConstructSeen==0&&localOverlapSortDeclines==0);
 const uintptr_t second=construct(fk.a,actor,0,"SecondEntryOverlap");
 CHECK(onBridgeTable(second,1)&&loggedAfter(mark,"Overlap class constructor moved component=")==1);
 // Review 2: the decline lines start again in a new range (the first range used all 12), and a
 // decline on another thread is counted and not logged while lines are still available.
 {
  uintptr_t pair[2]={actor,elsewhereActor};declineActors=pair;declineCount=2;
  const size_t before=logUsed;
  HANDLE t=CreateThread(nullptr,0,otherThreadDecline,nullptr,0,nullptr);
  CHECK(t&&WaitForSingleObject(t,10000)==WAIT_OBJECT_0);if(t)CloseHandle(t);
  CHECK(localOverlapSortDeclines==1&&logUsed==before);
  localOriginalActorSort(pair,2,false,false);
  CHECK(localOverlapSortDeclines==2&&loggedAfter(before,"Original overlap identity sort declined count=2 reason=an actor is not in the range world element=1")==1&&loggedAfter(before,"declines=2;")==1);
 }
 mark=logUsed;
 CHECK(overlapCensus());
 CHECK(loggedAfter(mark,"on-bridge-table=2 ")==1&&loggedAfter(mark,"classes-on-bridge-wrapper=3 classes-on-game-wrapper=0 constructions-seen=1 constructions-moved=1")==1);
 // Review 2: an "object" inside the image given to the wrapper's tail is left alone (the page is
 // sealed: a write would fault), even with an image table at +0x228 and a range-world outer.
 {
  const uintptr_t inside=base+0x8e53000;
  CHECK(seal(false));at<uintptr_t>(inside,0x20)=actor;at<unsigned>(inside,0x28)=0;at<uintptr_t>(inside,0x228)=base+0x7662308;CHECK(seal(true));
  const LONG moved=localOverlapConstructMoved;
  overlapClassConstructed(inside);
  CHECK(at<uintptr_t>(inside,0x228)==base+0x7662308&&localOverlapConstructMoved==moved&&imageWriteFaults==0);
 }
 // Review 2: the census follows the class chain to any depth, and an instance whose outer cannot
 // be asked for its world is counted as unreadable, in no subcount.
 {
  const auto field=[](size_t from,const char* name)->long{const char* p=strstr(logText+from,"Overlap census: ");if(!p)return -1;p=strstr(p,name);return p?strtol(p+strlen(name),nullptr,10):-1;};
  mark=logUsed;CHECK(overlapCensus());
  const long instances0=field(mark," instances="),range0=field(mark," image-table-range-world="),unreadable0=field(mark," unreadable="),
             elsewhere0=field(mark," image-table-elsewhere="),template0=field(mark," image-table-template="),onImage0=field(mark," on-image-table=");
  uintptr_t super=fk.c;
  for(int i=0;i<5;i++)super=makeClassObject(fk.bpgc,"BP_DeepOverlap_C",super,base+0x1234500,0x2c0);
  const uintptr_t deep=object(0x2c0,"DeepOverlap");at<uintptr_t>(deep,0x18)=super;at<uintptr_t>(deep,0x20)=actor;at<uintptr_t>(deep,0x228)=base+0x7662308;
  const uintptr_t noVtable=block(0x100);   // an outer whose table cannot be read
  const uintptr_t faulting=object(0x2c0,"FaultingOuterOverlap");at<uintptr_t>(faulting,0x18)=fk.c;at<uintptr_t>(faulting,0x20)=noVtable;at<uintptr_t>(faulting,0x228)=base+0x7662308;
  mark=logUsed;CHECK(overlapCensus());
  CHECK(instances0>=0&&field(mark," instances=")==instances0+2&&field(mark," image-table-range-world=")==range0+1&&field(mark," unreadable=")==unreadable0+1);
  CHECK(field(mark," on-image-table=")==onImage0+2&&field(mark," image-table-elsewhere=")==elsewhere0&&field(mark," image-table-template=")==template0);
  // At most 8 named a census.
  CHECK(range0+1>8&&loggedAfter(mark,"Overlap instance in the range world still on an image table ")==8&&loggedAfter(mark," 8 of ")==1);
  at<uintptr_t>(faulting,0x228)=0x7ff033330000ull;at<uintptr_t>(deep,0x228)=0x7ff033330000ull;   // out of the later counts (on another table)
 }
 removeOriginalOverlapIdentity();
 CHECK(onImageTable(second,1)&&onImageTable(lateObject,0)&&at<uintptr_t>(fk.c,0xd8)==base+0x36947f0&&at<uintptr_t>(later,0xd8)==base+0x35237f0);
 mark=logUsed;
 CHECK(overlapCensus());
 CHECK(loggedAfter(mark,"on-bridge-table=0 ")==1&&loggedAfter(mark,"range-configured=0 armed=0 classes-on-bridge-wrapper=0 classes-on-game-wrapper=3 ")==1);
 // Review 2: with no range configured nothing counts as in the range world (the runner then says NOT JUDGED).
 CHECK(loggedAfter(mark,"image-table-range-world=0 ")==1&&loggedAfter(mark,"image-table-elsewhere=0 ")==0);
 // Left again with nothing configured: no range line.
 mark=logUsed;removeOriginalOverlapIdentity();
 CHECK(loggedAfter(mark,"this range")==0&&loggedAfter(mark,"put back on")==0);
 printf("D11. each difference in the proof: refused, nothing written, what differed logged\n");
 struct Refusal{const char* expect;void(*change)();void(*undo)();};
 static uintptr_t saved=0;
 static char insideText[128]="(set by its case)";
 static const Refusal refusals[]={
  {"Overlap class proof differs: SpectreOverlapComponent: the class object or its default object could not be read (null, inside the image, or unreadable)",
   [](){at<uintptr_t>(base,0x8e53a08)=0;},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: the class object or its default object could not be read (null, inside the image, or unreadable)",
   [](){at<uintptr_t>(base,0x8e4e8c8)=base+0x8e4e000;},nullptr},
  {"Overlap class proof differs: SpectreOverlapComponent: 2 class objects so named, and the image's pointer is not cross-checked",
   [](){makeClassObject(fk.meta,"SpectreOverlapComponent",fk.component,base+0x1234500,0x2c0);},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: 1 class objects so named, and the image's pointer is another one",
   [](){const uintptr_t k=makeClassObject(fk.meta,"SpectreAbilityOverlapComponentOld",fk.c,base+0x35237f0,0x340);makeDefault(k,"Default__Old",0x340,base+0x76df6e8);at<uintptr_t>(base,0x8e4e8c8)=k;},nullptr},
  {"Overlap class proof differs: SpectreOverlapComponent: +0xd8 is not the game's class-constructor wrapper game+36947f0",
   [](){at<uintptr_t>(fk.c,0xd8)=(base+0x36947f0)^0xb7af68eb3ba6ff9cull;},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: +0xa8 is not the object size 0x340",
   [](){at<unsigned>(fk.a,0xa8)=0x338;},nullptr},
  {"Overlap class proof differs: SpectreOverlapComponent: the default object's +0x228 is not the image table game+7662308",
   [](){at<uintptr_t*>(fk.cdoC,0x228)=localOverlapTable[0]+1;},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: +0x110 is not this class's default object",
   [](){at<uintptr_t>(fk.cdoA,0x18)=fk.c;},nullptr},
  {"Overlap class proof differs: not on the game window thread",
   [](){windowThread=GetCurrentThreadId()+1;},[](){windowThread=GetCurrentThreadId();}},
  {"Overlap class proof differs: the guarded tick copy or a table copy is not ready",
   [](){saved=localOverlapTable[1][8];localOverlapTable[1][8]=0;},[](){localOverlapTable[1][8]=saved;}},
  {"Overlap class proof differs: 18 class objects hold an overlap class constructor (at most 16 are handled)",
   [](){for(int i=0;i<15;i++)makeClassObject(fk.bpgc,"BP_Many_C",fk.c,base+0x36947f0,0x2c0);},nullptr},
  {"Overlap class proof differs: the two class objects do not have the same non-null class",
   [](){at<uintptr_t>(fk.a,0x18)=fk.bpgc;},nullptr},
  // Review 2: each per-class check for the other class too, and a class object inside the image.
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: +0xd8 is not the game's class-constructor wrapper game+35237f0",
   [](){at<uintptr_t>(fk.a,0xd8)=base+0x36947f0;},nullptr},
  {"Overlap class proof differs: SpectreOverlapComponent: +0xa8 is not the object size 0x2c0",
   [](){at<unsigned>(fk.c,0xa8)=0x340;},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: the default object's +0x228 is not the image table game+76df6e8",
   [](){at<uintptr_t>(fk.cdoA,0x228)=base+0x7662308;},nullptr},
  {"Overlap class proof differs: SpectreOverlapComponent: +0x110 is not this class's default object",
   [](){at<uintptr_t>(fk.c,0x110)=fk.cdoA;},nullptr},
  {insideText,
   [](){const uintptr_t k=base+0x8e4e000;memset(reinterpret_cast<void*>(k),0,0x260);at<unsigned>(k,8)=objectTotal;objects[objectTotal++]=k;
        at<uintptr_t>(k,0x18)=fk.bpgc;at<uintptr_t>(k,0x48)=fk.a;at<uintptr_t>(k,0xd8)=base+0x35237f0;
        snprintf(insideText,sizeof(insideText),"Overlap class proof differs: class object %llx lies inside the game image",(unsigned long long)k);},nullptr},
  {"Overlap class proof differs: SpectreAbilityOverlapComponent: the class object or its default object could not be read (null, inside the image, or unreadable)",
   [](){const uintptr_t k=base+0x8e4e000;memcpy(reinterpret_cast<void*>(k),reinterpret_cast<void*>(fk.a),0x260);at<unsigned>(k,8)=objectTotal;objects[objectTotal++]=k;
        setName(k+12,"SpectreAbilityOverlapComponent");at<uintptr_t>(base,0x8e4e8c8)=k;at<uintptr_t>(fk.a,0xd8)=base+0x1234500;},nullptr},
 };
 for(const Refusal& r:refusals){
  CHECK(seal(false));buildClasses();makeRange();r.change();CHECK(seal(true));
  const uintptr_t c0=at<uintptr_t>(fk.c,0xd8),a0=at<uintptr_t>(fk.a,0xd8),d0=at<uintptr_t>(fk.derived,0xd8);
  const unsigned seen=gameCtorCalls[0];
  mark=logUsed;
  CHECK(!installOverlapClassConstructors());
  if(r.undo)r.undo();
  const bool written=at<uintptr_t>(fk.c,0xd8)!=c0||at<uintptr_t>(fk.a,0xd8)!=a0||at<uintptr_t>(fk.derived,0xd8)!=d0||localOverlapClassArmed||localOverlapClassSwapCount;
  CHECK(!written);
  CHECK(loggedAfter(mark,r.expect)==1);
  CHECK(loggedAfter(mark,"Overlap class constructors not replaced: ")==1&&loggedAfter(mark,"replaced on")==0);
  CHECK(imageTablesUnchanged()&&wrappersUnchanged());
  if(written||loggedAfter(mark,r.expect)!=1)printf("  (refusal case: %s)\n",r.expect);
  // v60's behaviour stays: a construction runs the game's wrapper directly; nothing moves it.
  if(at<uintptr_t>(fk.c,0xd8)==base+0x36947f0){
   const unsigned moved=localOverlapConstructMoved;
   const uintptr_t plain=construct(fk.c,makeActor(world,"GameNetDriver"),0,"PlainOverlap");
   CHECK(gameCtorCalls[0]==seen+1&&onImageTable(plain,0)&&localOverlapConstructMoved==moved);
  }
  localIdentityWorld=0;
 }
 // Review 2: a range whose proof was refused (nothing replaced in it) still walks the array at
 // removal, so a table copy left by an earlier range's late construction goes back.
 {
  CHECK(seal(false));buildClasses();makeRange();at<uintptr_t>(fk.a,0xa8)=0x338;CHECK(seal(true));
  CHECK(!installOverlapClassConstructors()&&localOverlapClassSwapCount==0);
  const uintptr_t leftover=object(0x2c0,"LeftoverOverlap");at<uintptr_t>(leftover,0x18)=fk.a;at<uintptr_t>(leftover,0x20)=makeActor(world,"GameNetDriver");
  at<uintptr_t*>(leftover,0x228)=localOverlapTable[1]+1;
  mark=logUsed;removeOriginalOverlapIdentity();
  CHECK(onImageTable(leftover,1)&&loggedAfter(mark,"components put back on the image tables=1 ")==1);
 }
 // The proof line shows a transformed pointer both ways (case 5): as read, and XOR'd with the function-pointer key.
 { char text[64];snprintf(text,sizeof(text),"(xor %llx)",(unsigned long long)(base+0x36947f0));CHECK(logged(text)>=1); }
 // Review 1: no write into the sealed fake image in D1-D11 (proof, swap, constructions on
 // both threads, declines, census, removal, late store, second entry, refusals).
 CHECK(imageWriteFaults==0);
 if(imageWriteFaults)printf("  (a write into the fake image faulted at game+%llx)\n",(unsigned long long)(imageWriteFaultAt-base));
 CHECK(seal(false));
#endif
 if(failures){printf("FAILED: %d of %u checks\n",failures,checks);return 1;}
#if SPECTRE_PRESENTATION_BUILD==61
 printf("PASS: %u overlap-table and projectile-selection checks against fakes (the game was not started)\n",checks);
#elif SPECTRE_PRESENTATION_BUILD>=63
 printf("PASS: %u v63 checks: the class-constructor route, its proof and refusals, removal, the decline lines and the census, against fakes (the game was not started)\n",checks);
#else
 printf("PASS: %u v62 checks: the sort's call-site redirect, the sort guard and the saved image's tables, against fakes (the game was not started)\n",checks);
#endif
 return 0;
}
