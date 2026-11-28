// Offline harness for the two v61 changes (not part of the bridge; it never opens,
// loads or attaches to the game):
//  A. tools/LocalOverlapIdentity.h: entry [7] of the two overlap interface tables in
//     the image switched to the guarded tick copy and put back (fake tables), and the
//     sort wrapper's fallback for actors outside the configured range world.
//  B. tools/LocalProjectilePresentation.h: the ReceiveBeginPlay selector by class
//     chain against a fake object table, and the ownership decision.
//
// usage: overlap-projectile-harness <runtime/client-image.bin>
// build (from the project root):
//   runtime\zig\zig-windows-x86_64-0.13.0\zig.exe cc -x c++ -O2 -fms-extensions -fno-exceptions -Wall
//     -o <scratch>\overlap-projectile-harness.exe tools\tests\overlap-projectile-harness.cpp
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
static uintptr_t base;
static char logText[1<<16];static size_t logUsed=0;
static void log(const char* format,...){
 char line[512];va_list a;va_start(a,format);vsnprintf(line,sizeof(line),format,a);va_end(a);
 printf("  log: %s\n",line);
 const size_t n=strlen(line);if(logUsed+n+2<sizeof(logText)){memcpy(logText+logUsed,line,n);logUsed+=n;logText[logUsed++]='\n';logText[logUsed]=0;}
}
static unsigned logged(const char* text){unsigned n=0;for(const char* p=logText;(p=strstr(p,text));p+=strlen(text))n++;return n;}
// The fake object array and names.
static uintptr_t objects[256];static unsigned objectTotal=0;
static unsigned objectCount(){return objectTotal;}
static uintptr_t objectAt(unsigned i){return i<objectTotal?objects[i]:0;}
static bool liveObject(uintptr_t object,unsigned index){return object&&index<objectTotal&&objects[index]==object&&*reinterpret_cast<unsigned*>(object+8)==index;}
struct NameEntry{uintptr_t key;const char* name;};
static NameEntry names[512];static unsigned nameTotal=0;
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
// The game's sort, as the copied tick reaches it: records whether the world had a net driver lent.
static unsigned sortCalls=0;static uintptr_t sortSawDriver=0;static uintptr_t sortWorld=0;
static void __fastcall fakeSort(uintptr_t*,int,bool,bool){sortCalls++;sortSawDriver=at<uintptr_t>(sortWorld,0x48);}
static uintptr_t __fastcall fakeGetWorld(uintptr_t actor){return at<uintptr_t>(actor,0x800);}
static uintptr_t fakeActorTable[0x200/8];
static uintptr_t makeActor(uintptr_t world,const char* driverName){
 const uintptr_t a=object(0x1000,"actor");at<uintptr_t*>(a,0)=fakeActorTable;at<uintptr_t>(a,0x800)=world;
 if(driverName)setName(a+0x108,driverName);return a;
}
static void __fastcall fakeOriginalBegin(uintptr_t,uintptr_t,uintptr_t){}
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
   CHECK(originalOverlapImageEntry(i)==table+7&&*originalOverlapImageEntry(i)==base+LocalOverlapTickSpec.rva);
   // The private table starts one word earlier, so its [8] is the image's [7] (line 99).
   CHECK(&localOverlapTable[i][8]-&localOverlapTable[i][0]==(table+7)-(table-1));
  }
  fclose(image);
  // As the image's .rdata: read-only.
  DWORD old=0;CHECK(VirtualProtect(reinterpret_cast<void*>(base+(originalOverlapTables[0]&~4095u)),0x1000,PAGE_READONLY,&old));
  CHECK(VirtualProtect(reinterpret_cast<void*>(base+(originalOverlapTables[1]&~4095u)),0x1000,PAGE_READONLY,&old));
 }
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
 if(failures){printf("FAILED: %d of %u checks\n",failures,checks);return 1;}
 printf("PASS: %u overlap-table and projectile-selection checks against fakes (the game was not started)\n",checks);
 return 0;
}
