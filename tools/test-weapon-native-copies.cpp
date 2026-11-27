// Isolated memory test. Never opens/loads/attaches to Spectre or executes any
// copied game function. Synthetic unwind records test copying infrastructure;
// they do NOT prove the real game's unwind ranges or behavior.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "LocalNativeCopy.h"

static unsigned checks=0;
#define CHECK(value) do { if(!(value)){printf("FAIL line %u: %s\n",__LINE__,#value);return 1;}++checks; } while(0)
static bool originalsMatch(uintptr_t image,const NativeCopySpec* const* specs,unsigned count){
 for(unsigned i=0;i<count;i++)if(LocalNativeCopy::hash(reinterpret_cast<unsigned char*>(image+specs[i]->rva),specs[i]->size)!=specs[i]->hash)return false;
 return true;
}
static bool unchangedOtherBytes(uintptr_t image,const LocalNativeCopy& copy,const NativeCopySpec& spec,const unsigned* shortOffsets,unsigned shortCount){
 for(unsigned i=0;i<spec.size;i++){
  bool allowed=false;
  for(unsigned j=0;j<spec.count;j++){const auto& r=spec.relocations[j];if(i>=r.offset&&i<r.offset+r.width)allowed=true;}
  for(unsigned j=0;j<spec.gateCount;j++)if(i>=spec.gates[j]&&i<spec.gates[j]+6)allowed=true;
  for(unsigned j=0;j<shortCount;j++)if(i>=shortOffsets[j]&&i<shortOffsets[j]+2)allowed=true;
  if(!allowed&&reinterpret_cast<unsigned char*>(image+spec.rva)[i]!=reinterpret_cast<unsigned char*>(copy.address())[i])return false;
 }
 return true;
}
static bool callRedirected(const LocalNativeCopy& caller,unsigned callOffset,uintptr_t expected){
 const auto p=reinterpret_cast<unsigned char*>(caller.address()+callOffset);
 if(p[0]!=0xe8)return false;
 int32_t relative=0;memcpy(&relative,p+1,4);
 const auto thunk=p+5+relative;
 uintptr_t target=0;memcpy(&target,thunk+6,8);
 const unsigned char prefix[]={0xff,0x25,0,0,0,0};
 return !memcmp(thunk,prefix,6)&&target==expected;
}
int main(){
 const NativeCopySpec* specs[]={&LocalWeaponTickSpec,&LocalWeaponEffectsSpec,&LocalWeaponFirePresentationSpec,&LocalWeaponFireStopSpec,&LocalWeaponFireSoundSpec};
 const auto image=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,0x96ae000,MEM_RESERVE,PAGE_READWRITE));
 CHECK(image!=0);
 CHECK(VirtualAlloc(reinterpret_cast<void*>(image),4096,MEM_COMMIT,PAGE_READWRITE)!=nullptr);
 auto unwind=reinterpret_cast<unsigned char*>(image+0x800);unwind[0]=1; // version 1, no code executed
 RUNTIME_FUNCTION entries[5]={};
 FILE* file=fopen("runtime/client-image.bin","rb");CHECK(file!=nullptr);
 for(unsigned i=0;i<5;i++){
  const auto& s=*specs[i];const unsigned begin=s.rva&~4095u,end=(s.rva+s.size+4095)&~4095u;
  CHECK(VirtualAlloc(reinterpret_cast<void*>(image+begin),end-begin,MEM_COMMIT,PAGE_READWRITE)!=nullptr);
  CHECK(fseek(file,s.rva,SEEK_SET)==0);
  CHECK(fread(reinterpret_cast<void*>(image+s.rva),1,s.size,file)==s.size);
  entries[i]={s.rva,s.rva+s.size,0x800};
 }
 fclose(file);CHECK(RtlAddFunctionTable(entries,5,image));
 LocalNativeCopy sound,stop,fire,fx,tick;
 CHECK(sound.create(image,LocalWeaponFireSoundSpec));
 CHECK(stop.create(image,LocalWeaponFireStopSpec));
 const LocalNativeCopy::CallOverride soundCall={LocalWeaponFireSoundSpec.rva,sound.address()};
 CHECK(fire.create(image,LocalWeaponFirePresentationSpec,&soundCall,1));
 CHECK(fx.create(image,LocalWeaponEffectsSpec));
 const LocalNativeCopy::CallOverride effectCall={LocalWeaponEffectsSpec.rva,fx.address()};
 CHECK(tick.create(image,LocalWeaponTickSpec,&effectCall,1));
 CHECK(originalsMatch(image,specs,5));
 const unsigned fireGates[]={0x1d2},soundGates[]={0x409,0x776,0x8e2},stopGates[]={0x132},fxGates[]={0x291};
 CHECK(unchangedOtherBytes(image,fire,LocalWeaponFirePresentationSpec,fireGates,1));
 CHECK(unchangedOtherBytes(image,sound,LocalWeaponFireSoundSpec,soundGates,3));
 CHECK(unchangedOtherBytes(image,stop,LocalWeaponFireStopSpec,stopGates,1));
 CHECK(unchangedOtherBytes(image,fx,LocalWeaponEffectsSpec,fxGates,1));
 CHECK(unchangedOtherBytes(image,tick,LocalWeaponTickSpec,nullptr,0));
 for(auto off:soundGates)CHECK(*reinterpret_cast<unsigned short*>(sound.address()+off)==0x9090);
 CHECK(*reinterpret_cast<unsigned short*>(fire.address()+0x1d2)==0x9090);
 CHECK(*reinterpret_cast<unsigned short*>(stop.address()+0x132)==0x9090);
 CHECK(*reinterpret_cast<unsigned short*>(fx.address()+0x291)==0x9090);
 CHECK(callRedirected(fire,0x343fe5f-LocalWeaponFirePresentationSpec.rva,sound.address()));
 for(unsigned i=0;i<LocalWeaponTickSpec.count;i++)if(LocalWeaponTickSpec.relocations[i].target==LocalWeaponEffectsSpec.rva)
  CHECK(callRedirected(tick,LocalWeaponTickSpec.relocations[i].offset-1,fx.address()));
 LocalNativeCopy rejected;
 const LocalNativeCopy::CallOverride wrongCall={LocalWeaponFireSoundSpec.rva+1,sound.address()};
 CHECK(!rejected.create(image,LocalWeaponFirePresentationSpec,&wrongCall,1)&&!rejected.address());
 auto original=reinterpret_cast<unsigned char*>(image+LocalWeaponFireStopSpec.rva);
 original[0x133]^=1;
 CHECK(!rejected.create(image,LocalWeaponFireStopSpec)&&!rejected.address());
 auto altered=LocalWeaponFireStopSpec;altered.hash=LocalNativeCopy::hash(original,altered.size);
 CHECK(!rejected.create(image,altered)&&!rejected.address()); // exact branch guard, even with matching hash
 original[0x133]^=1;
 // A released copy reports address 0 (not installed) but stays mapped, because
 // game objects may still point at it; installing again returns the same mapping.
 const uintptr_t kept[5]={tick.address(),fx.address(),fire.address(),stop.address(),sound.address()};
 tick.release();fx.release();fire.release();stop.release();sound.release();
 CHECK(!tick.address()&&!fx.address()&&!fire.address()&&!stop.address()&&!sound.address());
 CHECK(tick.rawAddress()==kept[0]&&fx.rawAddress()==kept[1]&&fire.rawAddress()==kept[2]&&stop.rawAddress()==kept[3]&&sound.rawAddress()==kept[4]);
 CHECK(*reinterpret_cast<unsigned char*>(kept[0])==*reinterpret_cast<unsigned char*>(image+LocalWeaponTickSpec.rva));
 CHECK(sound.create(image,LocalWeaponFireSoundSpec)&&sound.address()==kept[4]);
 CHECK(tick.create(image,LocalWeaponTickSpec,&effectCall,1)&&tick.address()==kept[0]);
 CHECK(unchangedOtherBytes(image,tick,LocalWeaponTickSpec,nullptr,0));
 // A kept copy is never replaced by a different function, and never unmapped to make room for one.
 CHECK(!sound.create(image,LocalWeaponFireStopSpec)&&sound.address()==kept[4]);
 CHECK(originalsMatch(image,specs,5));
 CHECK(RtlDeleteFunctionTable(entries));CHECK(VirtualFree(reinterpret_cast<void*>(image),0,MEM_RELEASE));
 printf("PASS: %u isolated native-copy checks; original bytes preserved, exact gates, call thunks, hash/tamper rejection, and copies kept and reused after release. Synthetic unwind only; gameplay NOT tested.\n",checks);
 return 0;
}
