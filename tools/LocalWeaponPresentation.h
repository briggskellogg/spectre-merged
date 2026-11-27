#pragma once
// Allow the original weapon Tick to animate its optic on the local authority.
// Only its Role==Authority visual skip differs. Active/equipped checks, native
// transition math, curve, FOV, animation and all fixed-tick gameplay stay intact.
static LocalNativeCopy localWeaponTickCopy;
#ifdef SPECTRE_WEAPON_FX_CANDIDATE
// Candidate build. Runtime copying refuses any hash/unwind mismatch.
// This restores an original effects update; it does not establish audio/recoil.
static LocalNativeCopy localWeaponEffectsCopy;
static bool localWeaponEffectsFailed=false;
#endif
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
static LocalNativeCopy localWeaponFireCopy,localWeaponSoundCopy,localWeaponStopCopy;
#endif
static void releaseCandidateFiringCopies(){
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
 localWeaponFireCopy.release();localWeaponStopCopy.release();localWeaponSoundCopy.release();
#endif
}
static uintptr_t localWeaponTable[1025]={};
static LocalStateBinding localWeaponBindings[256]={};
static unsigned localWeaponBindingCount=0;
static bool originalWeaponTable(uintptr_t weapon){
 if(!weapon)return false;
 auto table=*reinterpret_cast<uintptr_t*>(weapon);
 return table==base+0x76ab4e8||(localWeaponTickCopy.address()&&table==(uintptr_t)(localWeaponTable+1));
}
static bool installOriginalWeaponPresentation(uintptr_t weapon){
 if(!originalWeaponTable(weapon))return false;
 if(*reinterpret_cast<uintptr_t**>(weapon)==localWeaponTable+1)return true;
 if(!localWeaponTickCopy.address()){
  auto table=reinterpret_cast<uintptr_t*>(base+0x76ab4e8);
  if(table[0x490/8]!=base+LocalWeaponTickSpec.rva)return false;
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
  if(localWeaponEffectsFailed)return false;
  const bool tablesMatch=table[0x9f0/8]==base+LocalWeaponFirePresentationSpec.rva&&table[0x9f8/8]==base+LocalWeaponFireStopSpec.rva;
  bool fireReady=tablesMatch&&localWeaponSoundCopy.create(base,LocalWeaponFireSoundSpec)&&localWeaponStopCopy.create(base,LocalWeaponFireStopSpec);
  if(fireReady){
   const LocalNativeCopy::CallOverride soundCall={LocalWeaponFireSoundSpec.rva,localWeaponSoundCopy.address()};
   fireReady=localWeaponFireCopy.create(base,LocalWeaponFirePresentationSpec,&soundCall,1);
  }
  if(!fireReady){
   releaseCandidateFiringCopies();
   localWeaponEffectsFailed=true;log("Candidate original firing presentation failed identity/hash/unwind verification");return false;
  }
#endif
#ifdef SPECTRE_WEAPON_FX_CANDIDATE
  if(localWeaponEffectsFailed)return false;
  if(!localWeaponEffectsCopy.create(base,LocalWeaponEffectsSpec)){
   releaseCandidateFiringCopies();
   localWeaponEffectsFailed=true;
   log("Candidate original weapon effects failed hash/unwind verification; no weapon tick installed");return false;
  }
  const LocalNativeCopy::CallOverride effectCall={LocalWeaponEffectsSpec.rva,localWeaponEffectsCopy.address()};
  if(!localWeaponTickCopy.create(base,LocalWeaponTickSpec,&effectCall,1)){localWeaponEffectsCopy.release();releaseCandidateFiringCopies();localWeaponEffectsFailed=true;return false;}
#else
  if(!localWeaponTickCopy.create(base,LocalWeaponTickSpec))return false;
#endif
  memcpy(localWeaponTable,table-1,sizeof(localWeaponTable));
  localWeaponTable[1+0x490/8]=localWeaponTickCopy.address();
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
  localWeaponTable[1+0x9f0/8]=localWeaponFireCopy.address();
  localWeaponTable[1+0x9f8/8]=localWeaponStopCopy.address();
#endif
 }
 unsigned slot=localWeaponBindingCount;
 for(unsigned i=0;i<localWeaponBindingCount;i++)if(!liveObject(localWeaponBindings[i].object,localWeaponBindings[i].index)){slot=i;break;}
 if(slot>=256)return false;
 localWeaponBindings[slot]={weapon,*reinterpret_cast<unsigned*>(weapon+8)};
 if(slot==localWeaponBindingCount)++localWeaponBindingCount;
 *reinterpret_cast<uintptr_t**>(weapon)=localWeaponTable+1;
 log("Original local weapon visual tick initialized weapon=%llx",(unsigned long long)weapon);
 return true;
}
static bool stopCandidateWeaponAudioBeforeTravel(){
#ifdef SPECTRE_WEAPON_FIRE_CANDIDATE
 if(!localWeaponStopCopy.address())return true;
 if(!liveObject(nativeLocalManager,nativeLocalManagerIndex)||*reinterpret_cast<unsigned char*>(nativeLocalManager+0xb94))return false;
 // Explicit pre-travel cleanup while the old world is still live. Use the
 // original stop routine with its real loop ID, before restoring weapon tables.
 // Do not invoke gameplay/Blueprint methods from garbage-collection teardown.
 __try{
  for(unsigned i=0;i<localWeaponBindingCount;i++){
   const auto& w=localWeaponBindings[i];
   if(!liveObject(w.object,w.index)||*reinterpret_cast<uintptr_t**>(w.object)!=localWeaponTable+1)continue;
   if(*reinterpret_cast<int*>(w.object+0x163c)){
    reinterpret_cast<void(__fastcall*)(uintptr_t)>(localWeaponStopCopy.address())(w.object);
    if(*reinterpret_cast<int*>(w.object+0x163c))return false;
   }
  }
 }__except(EXCEPTION_EXECUTE_HANDLER){log("Candidate original sound stop failed before travel");return false;}
#endif
 return true;
}
static void removeOriginalWeaponPresentation(){
 for(unsigned i=0;i<localWeaponBindingCount;i++){
  const auto& w=localWeaponBindings[i];
  if(liveObject(w.object,w.index)&&*reinterpret_cast<uintptr_t**>(w.object)==localWeaponTable+1)
   *reinterpret_cast<uintptr_t*>(w.object)=base+0x76ab4e8;
 }
 localWeaponBindingCount=0;localWeaponTickCopy.release();
 releaseCandidateFiringCopies();
#ifdef SPECTRE_WEAPON_FX_CANDIDATE
 localWeaponEffectsCopy.release();localWeaponEffectsFailed=false;
#endif
}
