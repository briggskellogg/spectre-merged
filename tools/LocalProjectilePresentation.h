#pragma once
// Original puck/grenade initialization installs an instance-only display copy.
// No actor transforms, projectile velocities or collision results are supplied.
static LocalNativeCopy projectileDisplayCopy;
static uintptr_t projectileDisplayTable[21]={};
static LocalStateBinding projectileBindings[64]={};
static unsigned projectileBindingCount=0;
// Build switch. SPECTRE_PRESENTATION_BUILD==61 compiles v61's selector (every
// script ReceiveBeginPlay of a class derived from AbilityProjectile, decided by
// class chain; it was in the build that ended the game in run ver61). Every other
// build, v60 and v62 included, compiles v60's selector after the #else, as it was
// built into v60 (git eac0030): the four class names, by the function's outer.
#if SPECTRE_PRESENTATION_BUILD==61
// v61: every script ReceiveBeginPlay whose class derives from the game's
// AbilityProjectile (tools/pending/abilities2/projectiles.md section 6: 18 classes
// in the script), not four names. These four were hooked by name until v60 and
// must still be among those found, or nothing is hooked.
static const char* projectileBeginRequired[]={"JS_RedeployThrow_Projectile","JS_GrenadeProjectile","JS_Soldier_FlashProjectile","JS_Soldier_SplinterSubProjectile"};
static LocalStateBinding projectileBeginFunctions[32]={};
static unsigned projectileBeginCount=0;
// /Script/Spectre.AbilityProjectile and /Script/Spectre.SpectrePlayerPawn, found at install.
static LocalStateBinding projectileBaseClass={},projectilePawnClass={};
static const uintptr_t ProjectileScriptThunkRva=0x22fded0;
using ProjectileBeginExec=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static ProjectileBeginExec originalProjectileBegin=nullptr;
// Reads sit in functions that are never inlined and the guard is around the call
// (LocalAimPresentation.h 59-61).
// The class test of LocalAimPresentation.h 119-122: [class+0x40] depth, [class+0x38] the chain.
__declspec(noinline) static bool projectileClassDerivesRaw(uintptr_t cls,uintptr_t wanted){
 if(!cls||!wanted)return false;
 const int depth=*reinterpret_cast<int*>(wanted+0x40);
 const uintptr_t* chain=*reinterpret_cast<uintptr_t**>(cls+0x38);
 return depth>=0&&depth<=*reinterpret_cast<int*>(cls+0x40)&&chain&&chain[depth]==wanted+0x38;
}
static bool projectileClassDerives(uintptr_t cls,uintptr_t wanted){
 __try{return projectileClassDerivesRaw(cls,wanted);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
// A live object whose class derives from SpectrePlayerPawn; only then is +0x2c8 its player state.
__declspec(noinline) static uintptr_t projectilePlayerPawnStateRaw(uintptr_t object,uintptr_t pawnClass,bool& pawn){
 pawn=false;
 if(!object||!liveObject(object,*reinterpret_cast<unsigned*>(object+8)))return 0;
 if(!projectileClassDerivesRaw(*reinterpret_cast<uintptr_t*>(object+0x18),pawnClass))return 0;
 pawn=true;
 return *reinterpret_cast<uintptr_t*>(object+0x2c8);
}
static uintptr_t projectilePlayerPawnState(uintptr_t object,uintptr_t pawnClass,bool& pawn){
 __try{return projectilePlayerPawnStateRaw(object,pawnClass,pawn);}__except(EXCEPTION_EXECUTE_HANDLER){pawn=false;return 0;}
}
__declspec(noinline) static void projectileOwnersRaw(uintptr_t actor,uintptr_t& owner,uintptr_t& instigator){
 owner=*reinterpret_cast<uintptr_t*>(actor+0x100);instigator=*reinterpret_cast<uintptr_t*>(actor+0x140);
}
// The local player's projectile: decided by the Owner (AActor +0x100) when that
// is a player pawn, otherwise by the Instigator (+0x140) when that is one. A
// device or spawner that owns a projectile is never read as a pawn.
static bool projectileIsLocal(uintptr_t actor,uintptr_t localState,uintptr_t pawnClass){
 if(!localState||!pawnClass)return false;
 uintptr_t owner=0,instigator=0;
 __try{projectileOwnersRaw(actor,owner,instigator);}__except(EXCEPTION_EXECUTE_HANDLER){return false;}
 bool pawn=false;
 uintptr_t state=projectilePlayerPawnState(owner,pawnClass,pawn);
 if(!pawn)state=projectilePlayerPawnState(instigator,pawnClass,pawn);
 return pawn&&state==localState;
}
static void __fastcall localProjectileBegin(uintptr_t actor,uintptr_t stack,uintptr_t result){
 originalProjectileBegin(actor,stack,result);
 __try{
  if(!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex)||
     *reinterpret_cast<unsigned char*>(actor+0x114)!=3)return;
  if(!liveObject(projectilePawnClass.object,projectilePawnClass.index)||
     !projectileIsLocal(actor,localWeaponPlayerState,projectilePawnClass.object))return;
  uintptr_t movement=*reinterpret_cast<uintptr_t*>(actor+0x310);
  if(!movement||*reinterpret_cast<uintptr_t*>(movement)!=base+0x76617a8||
     *reinterpret_cast<uintptr_t*>(movement+0xf8)!=base+0x7661708)return;
  uintptr_t state=*reinterpret_cast<uintptr_t*>(movement+0x1a8);
  if(!state||!*reinterpret_cast<unsigned char*>(state+0x31))return;
  unsigned slot=projectileBindingCount;
  for(unsigned i=0;i<projectileBindingCount;i++)if(!liveObject(projectileBindings[i].object,projectileBindings[i].index)){slot=i;break;}
  if(slot>=64)return;
  projectileBindings[slot]={movement,*reinterpret_cast<unsigned*>(movement+8)};
  if(slot==projectileBindingCount)++projectileBindingCount;
  *reinterpret_cast<uintptr_t**>(movement+0xf8)=projectileDisplayTable+1;
  log("Original projectile display selected simulated state actor=%llx movement=%llx",(unsigned long long)actor,(unsigned long long)movement);
  notifyLocalProjectile(actor);
 }__except(EXCEPTION_EXECUTE_HANDLER){log("Projectile display initialization rejected exception=%lx",GetExceptionCode());}
}
static void removeProjectilePresentation(){
 clearLocalProjectileContext();
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 for(unsigned i=0;i<projectileBeginCount;i++){
  const auto& f=projectileBeginFunctions[i];
  if(liveObject(f.object,f.index))
   InterlockedCompareExchange64((volatile LONG64*)(f.object+0x108),(LONG64)((uintptr_t)originalProjectileBegin^mask),(LONG64)((uintptr_t)localProjectileBegin^mask));
 }
 projectileBeginCount=0;projectileBaseClass={};projectilePawnClass={};
 for(unsigned i=0;i<projectileBindingCount;i++){
  const auto& b=projectileBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object+0xf8)==projectileDisplayTable+1)
   *reinterpret_cast<uintptr_t*>(b.object+0xf8)=base+0x7661708;
 }
 projectileBindingCount=0;projectileDisplayCopy.release();
}
// What one pass over the object array found. Nothing is written while it runs.
struct ProjectileBeginScan{
 LocalStateBinding functions[_countof(projectileBeginFunctions)];
 char classes[_countof(projectileBeginFunctions)][64];
 unsigned count;
 LocalStateBinding baseClass,pawnClass;
 unsigned baseClasses,pawnClasses;
 bool overflow;
 // Script ReceiveBeginPlay functions with the thunk, kept until the base class is known.
 struct Candidate{uintptr_t function,outer;unsigned index;};
 Candidate candidates[4096];
 unsigned candidateCount;
};
__declspec(noinline) static void projectileBeginInspectRaw(ProjectileBeginScan& s,unsigned i){
 uintptr_t o=objectAt(i);char name[128]={},kind[64]={},outer[64]={};
 if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||!safeName(o,name,sizeof(name)))return;
 if(!strcmp(name,"AbilityProjectile")||!strcmp(name,"SpectrePlayerPawn")){
  // The native class itself: its class is Class and its outer the /Script/Spectre package.
  if(!safeName(*reinterpret_cast<uintptr_t*>(o+0x18),kind,sizeof(kind))||strcmp(kind,"Class")||
     !safeName(*reinterpret_cast<uintptr_t*>(o+0x20),outer,sizeof(outer))||strcmp(outer,"/Script/Spectre"))return;
  if(name[0]=='A'){s.baseClass={o,i};s.baseClasses++;}else{s.pawnClass={o,i};s.pawnClasses++;}
  return;
 }
 if(strcmp(name,"ReceiveBeginPlay"))return;
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 const uintptr_t exec=*reinterpret_cast<uint64_t*>(o+0x108)^mask;
 if(exec!=base+ProjectileScriptThunkRva||*reinterpret_cast<unsigned short*>(o+0xec)!=0)return;
 const uintptr_t cls=*reinterpret_cast<uintptr_t*>(o+0x20);
 if(!cls)return;
 if(s.candidateCount>=_countof(s.candidates)){s.overflow=true;return;}
 s.candidates[s.candidateCount++]={o,cls,i};
}
// Fills `s`; returns why nothing may be hooked, or nullptr.
static const char* projectileBeginScan(ProjectileBeginScan& s){
 memset(&s,0,sizeof(s));
 const unsigned n=objectCount();
 for(unsigned i=0;i<n;i++)__try{projectileBeginInspectRaw(s,i);}__except(EXCEPTION_EXECUTE_HANDLER){}
 if(s.baseClasses!=1)return "the game's AbilityProjectile class was not found exactly once";
 if(s.pawnClasses!=1)return "the game's SpectrePlayerPawn class was not found exactly once";
 if(s.overflow)return "too many script ReceiveBeginPlay functions";
 for(unsigned c=0;c<s.candidateCount;c++){
  const auto& k=s.candidates[c];
  if(!projectileClassDerives(k.outer,s.baseClass.object))continue;
  if(s.count>=_countof(s.functions))return "more projectile classes than the bridge can hold";
  if(!safeName(k.outer,s.classes[s.count],sizeof(s.classes[s.count])))return "a projectile class name could not be read";
  s.functions[s.count++]={k.function,k.index};
 }
 for(const char* required:projectileBeginRequired){
  bool found=false;
  for(unsigned j=0;j<s.count;j++)if(!strcmp(s.classes[j],required)){found=true;break;}
  if(!found){log("Original projectile display: required class %s not among the %u found",required,s.count);return "a class hooked until v60 was not found";}
 }
 return nullptr;
}
static ProjectileBeginScan projectileBeginScanResult;
static bool installProjectilePresentation(){
 if(projectileBeginCount)return true;
 auto table=reinterpret_cast<uintptr_t*>(base+0x7661708);
 if(table[8]!=base+LocalProjectileInterpolateSpec.rva||!projectileDisplayCopy.create(base,LocalProjectileInterpolateSpec))return false;
 memcpy(projectileDisplayTable,table-1,sizeof(projectileDisplayTable));
 projectileDisplayTable[9]=projectileDisplayCopy.address();
 auto& s=projectileBeginScanResult;
 if(const char* why=projectileBeginScan(s)){
  log("Original projectile display initialization refused: %s",why);
  removeProjectilePresentation();return false;
 }
 projectileBaseClass=s.baseClass;projectilePawnClass=s.pawnClass;
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 originalProjectileBegin=reinterpret_cast<ProjectileBeginExec>(base+ProjectileScriptThunkRva);
 for(unsigned i=0;i<s.count;i++){
  const auto& f=s.functions[i];
  // Only where the thunk is still the entry (nothing has changed it since the scan).
  if(InterlockedCompareExchange64((volatile LONG64*)(f.object+0x108),(LONG64)((uintptr_t)localProjectileBegin^mask),(LONG64)((base+ProjectileScriptThunkRva)^mask))!=(LONG64)((base+ProjectileScriptThunkRva)^mask))continue;
  projectileBeginFunctions[projectileBeginCount++]=f;
  log("Original projectile display initialization installed class=%s",s.classes[i]);
 }
 log("Original projectile display initialization installed on %u of %u projectile classes",projectileBeginCount,s.count);
 if(projectileBeginCount==s.count)return true;
 removeProjectilePresentation();return false;
}
#else // v60 and v62: v60 as built
static const char* projectileBeginClasses[]={"JS_RedeployThrow_Projectile","JS_GrenadeProjectile","JS_Soldier_FlashProjectile","JS_Soldier_SplinterSubProjectile"};
static LocalStateBinding projectileBeginFunctions[_countof(projectileBeginClasses)]={};
static unsigned projectileBeginCount=0;
using ProjectileBeginExec=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static ProjectileBeginExec originalProjectileBegin=nullptr;
static void __fastcall localProjectileBegin(uintptr_t actor,uintptr_t stack,uintptr_t result){
 originalProjectileBegin(actor,stack,result);
 __try{
  if(!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex)||
     *reinterpret_cast<unsigned char*>(actor+0x114)!=3)return;
  uintptr_t owner=*reinterpret_cast<uintptr_t*>(actor+0x100);
  // ASpectrePlayerPawn::PlayerState; +0x100 is the actor's controller owner.
  if(!owner)return;
  if(*reinterpret_cast<uintptr_t*>(owner+0x2c8)!=localWeaponPlayerState){
   // The original splinter factory assigns the spawner as Owner and the
   // player's pawn as Instigator (AActor +0x140). Admit that exact chain only.
   char actorClass[128]={},ownerClass[128]={},pawnClass[128]={};
   uintptr_t instigator=*reinterpret_cast<uintptr_t*>(actor+0x140);
   if(!safeName(*reinterpret_cast<uintptr_t*>(actor+24),actorClass,sizeof(actorClass))||strcmp(actorClass,"GAP_Soldier_Splinter_SubProjectile_C")||
      !safeName(*reinterpret_cast<uintptr_t*>(owner+24),ownerClass,sizeof(ownerClass))||strcmp(ownerClass,"BP_Soldier_SplinterSpawner_C")||
      !instigator||!liveObject(instigator,*reinterpret_cast<unsigned*>(instigator+8))||
      !safeName(*reinterpret_cast<uintptr_t*>(instigator+24),pawnClass,sizeof(pawnClass))||strcmp(pawnClass,"BP_Spectre_Pawn_FT_C")||
      *reinterpret_cast<uintptr_t*>(instigator+0x2c8)!=localWeaponPlayerState)return;
  }
  uintptr_t movement=*reinterpret_cast<uintptr_t*>(actor+0x310);
  if(!movement||*reinterpret_cast<uintptr_t*>(movement)!=base+0x76617a8||
     *reinterpret_cast<uintptr_t*>(movement+0xf8)!=base+0x7661708)return;
  uintptr_t state=*reinterpret_cast<uintptr_t*>(movement+0x1a8);
  if(!state||!*reinterpret_cast<unsigned char*>(state+0x31))return;
  unsigned slot=projectileBindingCount;
  for(unsigned i=0;i<projectileBindingCount;i++)if(!liveObject(projectileBindings[i].object,projectileBindings[i].index)){slot=i;break;}
  if(slot>=64)return;
  projectileBindings[slot]={movement,*reinterpret_cast<unsigned*>(movement+8)};
  if(slot==projectileBindingCount)++projectileBindingCount;
  *reinterpret_cast<uintptr_t**>(movement+0xf8)=projectileDisplayTable+1;
  log("Original projectile display selected simulated state actor=%llx movement=%llx",(unsigned long long)actor,(unsigned long long)movement);
  notifyLocalProjectile(actor);
 }__except(EXCEPTION_EXECUTE_HANDLER){log("Projectile display initialization rejected exception=%lx",GetExceptionCode());}
}
static void removeProjectilePresentation(){
 clearLocalProjectileContext();
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 for(unsigned i=0;i<projectileBeginCount;i++){
  const auto& f=projectileBeginFunctions[i];
  if(liveObject(f.object,f.index))
   InterlockedCompareExchange64((volatile LONG64*)(f.object+0x108),(LONG64)((uintptr_t)originalProjectileBegin^mask),(LONG64)((uintptr_t)localProjectileBegin^mask));
 }
 projectileBeginCount=0;
 for(unsigned i=0;i<projectileBindingCount;i++){
  const auto& b=projectileBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object+0xf8)==projectileDisplayTable+1)
   *reinterpret_cast<uintptr_t*>(b.object+0xf8)=base+0x7661708;
 }
 projectileBindingCount=0;projectileDisplayCopy.release();
}
static bool installProjectilePresentation(){
 if(projectileBeginCount==_countof(projectileBeginClasses))return true;
 auto table=reinterpret_cast<uintptr_t*>(base+0x7661708);
 if(table[8]!=base+LocalProjectileInterpolateSpec.rva||!projectileDisplayCopy.create(base,LocalProjectileInterpolateSpec))return false;
 memcpy(projectileDisplayTable,table-1,sizeof(projectileDisplayTable));
 projectileDisplayTable[9]=projectileDisplayCopy.address();
 const unsigned n=objectCount();
 for(unsigned i=0;i<n;i++)__try{
  uintptr_t o=objectAt(i);char name[128]={},outer[128]={};
  if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||!safeName(o,name,sizeof(name))||strcmp(name,"ReceiveBeginPlay")||
     !safeName(*reinterpret_cast<uintptr_t*>(o+32),outer,sizeof(outer)))continue;
  bool supported=false;for(const char* expected:projectileBeginClasses)if(!strcmp(outer,expected)){supported=true;break;}
  if(!supported)continue;
  const uint64_t mask=0xb7af68eb3ba6ff9cull;
  auto exec=(ProjectileBeginExec)(*reinterpret_cast<uint64_t*>(o+0x108)^mask);
  if((uintptr_t)exec!=base+0x22fded0||*reinterpret_cast<unsigned short*>(o+0xec)!=0)continue;
  if(projectileBeginCount>=_countof(projectileBeginFunctions))continue;
  projectileBeginFunctions[projectileBeginCount++]={o,i};originalProjectileBegin=exec;
  InterlockedExchange64((volatile LONG64*)(o+0x108),(LONG64)((uintptr_t)localProjectileBegin^mask));
  log("Original projectile display initialization installed class=%s",outer);
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 if(projectileBeginCount==_countof(projectileBeginClasses))return true;
 removeProjectilePresentation();return false;
}
#endif // SPECTRE_PRESENTATION_BUILD==61
