#pragma once
// Preserve the shipped body/view eligibility, materials, camera modifiers and
// Blueprint callbacks. Its network-driver prerequisite excludes every offline
// world; only that branch changes for the original local training world.
static LocalNativeCopy localPostEligible,localPostCreate,localPostMaterials,localPostStart,localPostView;
static uintptr_t localPostWorld=0;
static unsigned localPostWorldIndex=0,localPostCount=0,localPostDiagnostics=0;
static LocalStateBinding localPostBindings[512]={},localPostFunctions[2]={};
static uintptr_t localPostTable[181]={}; // RTTI plus native component vtable through StopCue.
using PostExec=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
static bool isLocalPostComponent(uintptr_t object){
 if(!object||!nativeLocalManager||!liveObject(localPostWorld,localPostWorldIndex)||
    *reinterpret_cast<uintptr_t*>(localPostWorld+0x48)||*reinterpret_cast<uintptr_t*>(localPostWorld+0xf0))return false;
 auto vt=*reinterpret_cast<uintptr_t**>(object);
 if(vt!=reinterpret_cast<uintptr_t*>(base+0x76d5060)&&vt!=localPostTable+1)return false;
 return reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(base+0x1ab2fe0)(object)==localPostWorld;
}
static bool __fastcall localPostEligibility(uintptr_t object){
 bool local=false;
 __try{local=isLocalPostComponent(object);}__except(EXCEPTION_EXECUTE_HANDLER){}
 return reinterpret_cast<bool(__fastcall*)(uintptr_t)>(local?localPostEligible.address():base+0x306d830)(object);
}
static void __fastcall localPostStartCue(uintptr_t object,uintptr_t target){
 bool local=false;
 __try{local=isLocalPostComponent(object);}__except(EXCEPTION_EXECUTE_HANDLER){}
 reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t)>(local?localPostStart.address():base+0x306bfb0)(object,target);
 if(local&&localPostDiagnostics++<32)
  log("Original local screen cue started component=%llx target=%llx modifier=%llx",(unsigned long long)object,(unsigned long long)target,(unsigned long long)*reinterpret_cast<uintptr_t*>(object+0xb00));
}
static bool installLocalPostComponent(uintptr_t object){
 if(!isLocalPostComponent(object))return false;
 if(*reinterpret_cast<uintptr_t**>(object)==localPostTable+1)return true;
 unsigned slot=localPostCount;
 for(unsigned i=0;i<localPostCount;i++)if(!liveObject(localPostBindings[i].object,localPostBindings[i].index)){slot=i;break;}
 if(slot>=512)return false;
 localPostBindings[slot]={object,*reinterpret_cast<unsigned*>(object+8)};if(slot==localPostCount)++localPostCount;
 *reinterpret_cast<uintptr_t**>(object)=localPostTable+1;
 return true;
}
static void __fastcall localPostStartExec(uintptr_t object,uintptr_t stack,uintptr_t result){
 // First-use cues can be spawned and activated within the same frame. Connect
 // their per-instance StartCue before calling the unchanged native exec parser.
 __try{installLocalPostComponent(object);}__except(EXCEPTION_EXECUTE_HANDLER){}
 reinterpret_cast<PostExec>(base+0x35fb4e0)(object,stack,result);
}
static void __fastcall localPostViewExec(uintptr_t object,uintptr_t stack,uintptr_t result){
 bool local=false;
 __try{local=installLocalPostComponent(object);}__except(EXCEPTION_EXECUTE_HANDLER){}
 reinterpret_cast<PostExec>(local?localPostView.address():base+0x3502660)(object,stack,result);
}
static void removeOriginalPostProcess(){
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 const unsigned originals[]={0x35fb4e0,0x3502660};
 const uintptr_t hooks[]={reinterpret_cast<uintptr_t>(localPostStartExec),reinterpret_cast<uintptr_t>(localPostViewExec)};
 for(unsigned i=0;i<2;i++){
  const auto& f=localPostFunctions[i];
  if(liveObject(f.object,f.index))InterlockedCompareExchange64((volatile LONG64*)(f.object+0x108),(LONG64)((base+originals[i])^mask),(LONG64)(hooks[i]^mask));
  localPostFunctions[i]={};
 }
 for(unsigned i=0;i<localPostCount;i++){
  const auto& b=localPostBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object)==localPostTable+1)
   *reinterpret_cast<uintptr_t*>(b.object)=base+0x76d5060;
 }
 localPostWorld=0;localPostCount=0;localPostDiagnostics=0;
 localPostView.release();localPostStart.release();localPostMaterials.release();localPostCreate.release();localPostEligible.release();
}
static bool configureOriginalPostProcess(uintptr_t world){
 if(localPostWorld)return localPostWorld==world;
 if(!world||!nativeLocalManager||*reinterpret_cast<uintptr_t*>(world+0x48)||*reinterpret_cast<uintptr_t*>(world+0xf0))return false;
 auto vt=reinterpret_cast<uintptr_t*>(base+0x76d5060);
 if(vt[0x590/8]!=base+0x306bfb0||vt[0x598/8]!=base+0x306c1f0)return false;
 const LocalNativeCopy::CallOverride predicate={0x306d830,reinterpret_cast<uintptr_t>(localPostEligibility)};
 if(!localPostEligible.create(base,LocalPostProcessEligibleSpec)||
    !localPostCreate.create(base,LocalPostProcessCreateSpec,&predicate,1)||
    !localPostMaterials.create(base,LocalPostProcessMaterialsSpec,&predicate,1)){
  log("Original screen copy setup failed: predicate/create/materials");removeOriginalPostProcess();return false;
 }
 const LocalNativeCopy::CallOverride calls[]={{0x306d4a0,localPostCreate.address()},{0x306ccf0,localPostMaterials.address()}};
 if(!localPostStart.create(base,LocalPostProcessStartSpec,calls,2)||!localPostView.create(base,LocalPostProcessViewSpec,calls,2)){
  log("Original screen copy setup failed: start/view");removeOriginalPostProcess();return false;
 }
 const uint64_t mask=0xb7af68eb3ba6ff9cull;
 for(unsigned i=0,n=objectCount();i<n;i++)__try{
  uintptr_t o=objectAt(i);char name[64]={},outer[64]={};
  if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||!safeName(o,name,sizeof(name))||
     !safeName(*reinterpret_cast<uintptr_t*>(o+0x20),outer,sizeof(outer)))continue;
  int kind=!strcmp(name,"StartCue")?0:!strcmp(name,"OnViewTargetChanged")?1:-1;
  if(kind<0)continue;
  if(strcmp(outer,kind?"PostProcessCueComponent":"SpectreGameplayCueBlendComponent"))continue;
  if((*reinterpret_cast<uint64_t*>(o+0x108)^mask)!=base+(kind?0x3502660:0x35fb4e0))continue;
  localPostFunctions[kind]={o,i};
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 if(!localPostFunctions[0].object||!localPostFunctions[1].object){log("Original screen exec lookup failed start=%llx view=%llx",(unsigned long long)localPostFunctions[0].object,(unsigned long long)localPostFunctions[1].object);removeOriginalPostProcess();return false;}
 memcpy(localPostTable,vt-1,sizeof(localPostTable));localPostTable[1+0x590/8]=reinterpret_cast<uintptr_t>(localPostStartCue);
 localPostWorld=world;localPostWorldIndex=*reinterpret_cast<unsigned*>(world+8);
 InterlockedExchange64((volatile LONG64*)(localPostFunctions[0].object+0x108),(LONG64)((uintptr_t)localPostStartExec^mask));
 InterlockedExchange64((volatile LONG64*)(localPostFunctions[1].object+0x108),(LONG64)((uintptr_t)localPostViewExec^mask));
 log("Original screen effects connected to standalone training world=%llx",(unsigned long long)world);
 return true;
}
