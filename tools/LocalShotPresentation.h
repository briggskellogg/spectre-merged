#pragma once
// Original impact/trail cue implementations suppress authoritative weapons.
// In standalone the same weapon simulates the shot and supplies local visuals.
// Route only that player's real cue context through verified original copies.
// No trace, penetration, damage, surface, particle or sound data is generated.
static LocalNativeCopy localHitCueCopy,localTrailCueCopy;
struct LocalCueBinding{uintptr_t object;unsigned index;uintptr_t* original;uintptr_t* table;};
static LocalCueBinding localCueBindings[32]={};
static unsigned localCueCount=0,localCueDiagnostics=0;
static bool localCueFailed=false;
static uintptr_t localCueManager=0;
static unsigned localCueManagerIndex=0;
static uintptr_t* localCueManagerOriginal=nullptr;
static uintptr_t localCueManagerTable[129]={};
using LocalCueFn=bool(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static bool isLocalShotContext(uintptr_t parameters){
 if(!nativeLocalManager||!localWeaponPlayerState||!liveObject(localWeaponPlayerState,localWeaponPlayerStateIndex)||!parameters)return false;
 uintptr_t context=*reinterpret_cast<uintptr_t*>(parameters+0x10);
 if(!context)return false;
 auto table=*reinterpret_cast<uintptr_t**>(context);
 uintptr_t weapon=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(table[0x58/8])(context);
 if(!originalWeaponTable(weapon)||*reinterpret_cast<unsigned char*>(weapon+0x114)!=3)return false;
 uintptr_t avatar=*reinterpret_cast<uintptr_t*>(weapon+0x368),state=*reinterpret_cast<uintptr_t*>(weapon+0x360);
 return avatar&&state&&*reinterpret_cast<uintptr_t*>(avatar+0x100)==localWeaponPlayerState&&*reinterpret_cast<unsigned char*>(state+0x31);
}
static bool runOriginalShotCue(bool trail,uintptr_t cue,uintptr_t target,uintptr_t parameters){
 bool local=false;
 __try{local=isLocalShotContext(parameters);}__except(EXCEPTION_EXECUTE_HANDLER){}
 const uintptr_t original=base+(trail?0x33096a0:0x3361e30);
 const uintptr_t recovered=trail?localTrailCueCopy.address():localHitCueCopy.address();
 bool result=reinterpret_cast<LocalCueFn>(local&&recovered?recovered:original)(cue,target,parameters);
 if(local&&localCueDiagnostics++<64)log("Original local shot presentation cue=%s result=%u",trail?"trail":"impact",result);
 return result;
}
static bool __fastcall localOriginalHitCue(uintptr_t cue,uintptr_t target,uintptr_t parameters){return runOriginalShotCue(false,cue,target,parameters);}
static bool __fastcall localOriginalTrailCue(uintptr_t cue,uintptr_t target,uintptr_t parameters){return runOriginalShotCue(true,cue,target,parameters);}
static void __fastcall localDispatchShotCue(uintptr_t manager,uintptr_t asc,uintptr_t tag,uintptr_t prediction,uintptr_t parameters){
 bool local=false;uintptr_t actor=0;
 __try{
  local=isLocalShotContext(parameters)&&asc&&!(*reinterpret_cast<unsigned char*>(asc+0x343));
  if(local){
   uintptr_t info=*reinterpret_cast<uintptr_t*>(asc+0x390);
   if(info)actor=reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(base+0x3bfbbd0)(info+0x10);
   local=actor!=0;
  }
 }__except(EXCEPTION_EXECUTE_HANDLER){local=false;}
 if(!local){
  reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,uintptr_t,uintptr_t)>(base+0x24a4d70)(manager,asc,tag,prediction,parameters);return;
 }
 // The original authority route ends at the absent replication-proxy RPC.
 // Use its original local delivery branch (HandleGameplayCue, Executed=2),
 // with the exact original context and actor from ASC ActorInfo. This endpoint
 // takes a by-value parameter temporary: release it just as 0x24a4d70 does.
 auto vt=*reinterpret_cast<uintptr_t**>(manager);
 reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,int,uintptr_t,bool)>(vt[0x2d0/8])(manager,actor,tag,2,parameters,false);
 reinterpret_cast<void(__fastcall*)(uintptr_t)>(base+0x2458410)(parameters);
 if(localCueDiagnostics<64)log("Original local shot cue dispatched actor=%llx",(unsigned long long)actor);
}
static void installOriginalShotCueManager(uintptr_t object){
 if(localCueManager||!object||(*reinterpret_cast<unsigned*>(object+0x28)&0x10))return;
 auto vt=*reinterpret_cast<uintptr_t**>(object);
 if(vt!=reinterpret_cast<uintptr_t*>(base+0x74ec928)||vt[0x290/8]!=base+0x24a4d70||vt[0x2d0/8]!=base+0x24a0a20)return;
 memcpy(localCueManagerTable,vt-1,sizeof(localCueManagerTable));
 localCueManagerTable[1+0x290/8]=reinterpret_cast<uintptr_t>(localDispatchShotCue);
 localCueManager=object;localCueManagerIndex=*reinterpret_cast<unsigned*>(object+8);localCueManagerOriginal=vt;
 *reinterpret_cast<uintptr_t**>(object)=localCueManagerTable+1;
 log("Original local shot cue delivery connected manager=%llx",(unsigned long long)object);
}
static void installOriginalShotCue(uintptr_t object){
 if(localCueFailed||!object||!(*reinterpret_cast<unsigned*>(object+0x28)&0x10))return;
 auto vt=*reinterpret_cast<uintptr_t**>(object);
 // Exact native cue tables, including their Blueprint default instances.
 if(vt!=reinterpret_cast<uintptr_t*>(base+0x7722010)&&vt!=reinterpret_cast<uintptr_t*>(base+0x76ea5d8))return;
 const bool trail=vt[0x298/8]==base+0x33096a0;
 if(!trail&&vt[0x298/8]!=base+0x3361e30)return;
 if(localCueCount>=32)return;
 if(!localHitCueCopy.address()){
  if(!localHitCueCopy.create(base,LocalHitCueSpec)||!localTrailCueCopy.create(base,LocalTrailCueSpec)){
   localHitCueCopy.release();localTrailCueCopy.release();localCueFailed=true;log("Original shot cue copy validation failed");return;
  }
 }
 auto table=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,90*sizeof(uintptr_t)));
 if(!table)return;
 memcpy(table,vt-1,90*sizeof(uintptr_t));
 table[1+0x298/8]=reinterpret_cast<uintptr_t>(trail?localOriginalTrailCue:localOriginalHitCue);
 localCueBindings[localCueCount++]={object,*reinterpret_cast<unsigned*>(object+8),vt,table};
 *reinterpret_cast<uintptr_t**>(object)=table+1;
 log("Original shot cue display initialized object=%llx type=%s",(unsigned long long)object,trail?"trail":"impact");
}
static void removeOriginalShotPresentation(){
 if(liveObject(localCueManager,localCueManagerIndex)&&*reinterpret_cast<uintptr_t**>(localCueManager)==localCueManagerTable+1)
  *reinterpret_cast<uintptr_t**>(localCueManager)=localCueManagerOriginal;
 localCueManager=0;localCueManagerOriginal=nullptr;
 for(unsigned i=0;i<localCueCount;i++){
  const auto& b=localCueBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object)==b.table+1)*reinterpret_cast<uintptr_t**>(b.object)=b.original;
  // Left allocated: an object not restored above may still use its table.
 }
 localCueCount=0;localCueDiagnostics=0;localCueFailed=false;localHitCueCopy.release();localTrailCueCopy.release();
}
