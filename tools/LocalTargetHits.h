#pragma once
// Restore the missing local training-target notification at the original shot
// result boundary. No replacement trace, damage calculation or animation.
static LocalNativeCopy localFireActivateCopy,localFireTraceCopy;
struct LocalFireBinding{uintptr_t object,weapon;unsigned index;uintptr_t* original;uintptr_t* table;};
static LocalFireBinding localFireBindings[256]={};
static unsigned localFireCount=0;
struct LocalTargetFunction{uintptr_t cls,function;unsigned index;};
static LocalTargetFunction localTargetFunctions[16]={};
static unsigned localTargetFunctionCount=0;
static bool localHitCopyFailed=false;
static unsigned localHitDiagnostics=0;
static LocalStateBinding localDirectDamageClass={};
static uintptr_t originalDirectDamageClass(){
 if(liveObject(localDirectDamageClass.object,localDirectDamageClass.index))return localDirectDamageClass.object;
 localDirectDamageClass={};
 for(unsigned i=0,n=objectCount();i<n;i++){
  uintptr_t o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)continue;
  char name[128]={};if(!safeName(o,name,sizeof(name))||strcmp(name,"GE_DirectDamage_C"))continue;
  char type[128]={};if(!safeName(*reinterpret_cast<uintptr_t*>(o+0x18),type,sizeof(type))||strcmp(type,"BlueprintGeneratedClass"))continue;
  localDirectDamageClass={o,i};return o;
 }
 return 0;
}
static void deliverOriginalDummyDamage(uintptr_t weapon,uintptr_t actor,uintptr_t hit,uintptr_t direction,bool diagnostic){
 // The stock client retains ASpectreWeapon::DealDamage, its original spec/context
 // builders, GE_DirectDamage and BP_ArmorExecution. Reconnect this missing local
 // handoff; the original trace owns damage/falloff/penetration and GAS owns armor,
 // health, effects and notifications. Never synthesize a hit or write health.
 auto vt=*reinterpret_cast<uintptr_t**>(weapon);
 if(vt[0x830/8]!=base+0x3438af0||vt[0x8c8/8]!=base+0x316ebf0)return;
 const uintptr_t effect=originalDirectDamageClass();if(!effect)return;
 const bool allowed=reinterpret_cast<bool(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,uintptr_t)>(vt[0x8c8/8])(weapon,actor,effect,hit);
 if(!allowed){if(diagnostic)log("Original dummy damage rejected by stock eligibility");return;}
 alignas(8) unsigned char handle[8]={};
 reinterpret_cast<void*(__fastcall*)(uintptr_t,void*,uintptr_t,uintptr_t,float,uintptr_t)>(vt[0x830/8])(
  weapon,handle,hit,direction,*reinterpret_cast<float*>(hit+8),effect);
 if(diagnostic)log("Original dummy damage amount=%f applied=%u handle=%d",*reinterpret_cast<float*>(hit+0x14c),handle[4],*reinterpret_cast<int*>(handle));
 // The persistent original avatar Health callback owns the range death handoff,
 // including periodic equipment damage. No per-pellet script/context roundtrip.
}
static bool __fastcall localOriginalShotHit(uintptr_t weapon,uintptr_t hit,uintptr_t start,uintptr_t direction,int pellet){
 bool result=reinterpret_cast<bool(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,uintptr_t,int)>(base+0x3438470)(weapon,hit,start,direction,pellet);
 __try{
  if(!nativeLocalManager||!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex))return result;
  uintptr_t avatar=*reinterpret_cast<uintptr_t*>(weapon+0x368);
  if(!avatar||*reinterpret_cast<uintptr_t*>(avatar+0x100)!=localWeaponPlayerState||
     *reinterpret_cast<unsigned char*>(weapon+0x114)!=3)return result;
  uintptr_t actor=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(base+0x3bfbbd0)(hit+0x68);
  if(!actor)return result;
  const bool diagnostic=localHitDiagnostics++<64;
  char name[256]={};
  if(diagnostic&&safeName(actor,name,sizeof(name)))log("Original shot collision actor=%s pellet=%d distance=%f blocking=%u",name,pellet,*reinterpret_cast<float*>(hit+8),*reinterpret_cast<unsigned char*>(hit)&1);
  uintptr_t cls=*reinterpret_cast<uintptr_t*>(actor+0x18),function=0;
  char className[128]={};if(!safeName(cls,className,sizeof(className)))return result;
  if(strcmp(className,"BP_Spectre_Bot_ShootingRange_Dummy_C")==0){
   deliverOriginalDummyDamage(weapon,actor,hit,direction,diagnostic);return result;
  }
  // Forward real native collisions only to these preserved range blueprints.
  // Their event graphs own target folding, range settings and button visuals.
  // Original bullet hits can be non-blocking (e.g. pistol/button collisions).
  // The original trace already selected the hit; do not discard overlap hits.
  if(strcmp(className,"BP_ShootingRange_Target_Prototype_C")!=0&&
     strcmp(className,"BP_ShootingRange_ShootActivateButton_C")!=0)return result;
  for(unsigned i=0;i<localTargetFunctionCount;i++)if(localTargetFunctions[i].cls==cls&&liveObject(localTargetFunctions[i].function,localTargetFunctions[i].index))function=localTargetFunctions[i].function;
  if(!function){
   for(unsigned i=0,n=objectCount();i<n;i++){
    uintptr_t o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||*reinterpret_cast<uintptr_t*>(o+0x20)!=cls)continue;
    char fn[128]={};if(safeName(o,fn,sizeof(fn))&&strcmp(fn,"OnInstantTraceHit")==0&&
       *reinterpret_cast<unsigned short*>(o+0xec)==0xac){
     function=o;if(localTargetFunctionCount<16)localTargetFunctions[localTargetFunctionCount++]={cls,o,i};break;
    }
   }
  }
  if(!function)return result;
  // Verified reflected ParmsSize=0xac: weapon, FHitResult, float damage,
  // FVector shot direction, float distance. The target owns all hit behavior.
  alignas(8) unsigned char parameters[0xb0]={};
  memcpy(parameters,&weapon,8);memcpy(parameters+8,reinterpret_cast<void*>(hit),0x90);
  memcpy(parameters+0x98,reinterpret_cast<void*>(hit+0x14c),4);
  memcpy(parameters+0x9c,reinterpret_cast<void*>(direction),12);
  memcpy(parameters+0xa8,reinterpret_cast<void*>(hit+8),4);
  const bool invoked=invoke(actor,function,parameters,0xac);
  if(diagnostic)log("Original training target event actor=%s result=%d",name,invoked);
 }__except(EXCEPTION_EXECUTE_HANDLER){log("Local target notification failed=%lx",GetExceptionCode());}
 return result;
}
static void installTargetHitAbility(uintptr_t ability,uintptr_t weapon){
 if(!ability||localHitCopyFailed||(*reinterpret_cast<unsigned*>(ability+0x28)&0x10))return;
 auto vt=*reinterpret_cast<uintptr_t**>(ability);
 if(vt[0x3f8/8]!=base+0x336e010)return;
 if(!localFireTraceCopy.address()){
  LocalNativeCopy::CallOverride hit={0x3438470,reinterpret_cast<uintptr_t>(localOriginalShotHit)};
  if(!localFireTraceCopy.create(base,LocalFireTraceSpec,&hit,1)){localHitCopyFailed=true;log("Original trace copy validation failed");return;}
  LocalNativeCopy::CallOverride trace={0x336e1c0,localFireTraceCopy.address()};
  if(!localFireActivateCopy.create(base,LocalFireActivateSpec,&trace,1)){localFireTraceCopy.release();localHitCopyFailed=true;log("Original fire copy validation failed");return;}
 }
 unsigned slot=localFireCount;
 for(unsigned i=0;i<localFireCount;i++)if(!liveObject(localFireBindings[i].object,localFireBindings[i].index)){HeapFree(GetProcessHeap(),0,localFireBindings[i].table);slot=i;break;}
 if(slot>=256)return;
 auto table=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,257*sizeof(uintptr_t)));
 if(!table)return;
 memcpy(table,vt-1,257*sizeof(uintptr_t));table[1+0x3f8/8]=localFireActivateCopy.address();
 localFireBindings[slot]={ability,weapon,*reinterpret_cast<unsigned*>(ability+8),vt,table};
 if(slot==localFireCount)localFireCount++;
 *reinterpret_cast<uintptr_t**>(ability)=table+1;
 log("Original shot target notification connected ability=%llx",(unsigned long long)ability);
}
static void removeTargetHitAbilities(){
 for(unsigned i=0;i<localFireCount;i++){
  auto& b=localFireBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object)==b.table+1)*reinterpret_cast<uintptr_t**>(b.object)=b.original;
  HeapFree(GetProcessHeap(),0,b.table);
 }
 localFireCount=0;localTargetFunctionCount=0;localHitCopyFailed=false;localHitDiagnostics=0;localDirectDamageClass={};
 localFireActivateCopy.release();localFireTraceCopy.release();
}
