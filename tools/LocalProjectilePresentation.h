#pragma once
// Original puck/grenade initialization installs an instance-only display copy.
// No actor transforms, projectile velocities or collision results are supplied.
static LocalNativeCopy projectileDisplayCopy;
static uintptr_t projectileDisplayTable[21]={};
static LocalStateBinding projectileBindings[64]={};
static unsigned projectileBindingCount=0;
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
