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
// Every relocated operand of the copy lands where the original's did: an
// operand inside the function on the same offset of the copy, any other on the
// same address of the image. The metadata's target is checked against the
// original's own bytes first. Operands inside a removed short jump are skipped.
static bool relocationsLand(uintptr_t image,const LocalNativeCopy& copy,const NativeCopySpec& spec,const unsigned* shortOffsets,unsigned shortCount,unsigned& landed){
 const auto original=reinterpret_cast<unsigned char*>(image+spec.rva),copied=reinterpret_cast<unsigned char*>(copy.address());
 for(unsigned i=0;i<spec.count;i++){
  const auto& r=spec.relocations[i];
  if(r.width!=4&&r.width!=1)return false;
  intptr_t before=0,after=0;
  if(r.width==4){int32_t a=0,b=0;memcpy(&a,original+r.offset,4);memcpy(&b,copied+r.offset,4);before=a;after=b;}
  else{before=static_cast<signed char>(original[r.offset]);after=static_cast<signed char>(copied[r.offset]);}
  if(static_cast<intptr_t>(spec.rva+r.next)+before!=static_cast<intptr_t>(r.target))return false;
  bool removed=false;
  for(unsigned j=0;j<shortCount;j++)if(r.offset>=shortOffsets[j]&&r.offset<shortOffsets[j]+2)removed=true;
  if(removed)continue;
  const uintptr_t expected=r.internal?copy.address()+r.target-spec.rva:image+r.target;
  if(copy.address()+r.next+after!=expected)return false;
  landed++;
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
 const NativeCopySpec* specs[]={&LocalWeaponTickSpec,&LocalWeaponEffectsSpec,&LocalWeaponFirePresentationSpec,&LocalWeaponFireStopSpec,&LocalWeaponFireSoundSpec,&LocalAimStepStartSpec};
 const auto image=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,0x96ae000,MEM_RESERVE,PAGE_READWRITE));
 CHECK(image!=0);
 CHECK(VirtualAlloc(reinterpret_cast<void*>(image),4096,MEM_COMMIT,PAGE_READWRITE)!=nullptr);
 auto unwind=reinterpret_cast<unsigned char*>(image+0x800);unwind[0]=1; // version 1, no code executed
 RUNTIME_FUNCTION entries[6]={};
 FILE* file=fopen("runtime/client-image.bin","rb");CHECK(file!=nullptr);
 for(unsigned i=0;i<6;i++){
  const auto& s=*specs[i];const unsigned begin=s.rva&~4095u,end=(s.rva+s.size+4095)&~4095u;
  CHECK(VirtualAlloc(reinterpret_cast<void*>(image+begin),end-begin,MEM_COMMIT,PAGE_READWRITE)!=nullptr);
  CHECK(fseek(file,s.rva,SEEK_SET)==0);
  CHECK(fread(reinterpret_cast<void*>(image+s.rva),1,s.size,file)==s.size);
  entries[i]={s.rva,s.rva+s.size,0x800};
 }
 fclose(file);CHECK(RtlAddFunctionTable(entries,6,image));
 LocalNativeCopy sound,stop,fire,fx,tick;
 CHECK(sound.create(image,LocalWeaponFireSoundSpec));
 CHECK(stop.create(image,LocalWeaponFireStopSpec));
 const LocalNativeCopy::CallOverride soundCall={LocalWeaponFireSoundSpec.rva,sound.address()};
 CHECK(fire.create(image,LocalWeaponFirePresentationSpec,&soundCall,1));
 CHECK(fx.create(image,LocalWeaponEffectsSpec));
 const LocalNativeCopy::CallOverride effectCall={LocalWeaponEffectsSpec.rva,fx.address()};
 CHECK(tick.create(image,LocalWeaponTickSpec,&effectCall,1));
 CHECK(originalsMatch(image,specs,6));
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
 // v60: the view-state component's step-start routine (image+0x3454df0). The
 // original has 75 4e at function offset 0x69 ("the holder has authority"); the
 // copy has two nops there, every other relocated operand lands on its original
 // target, and no other byte differs.
 {
  LocalNativeCopy aim;
  const auto aimOriginal=reinterpret_cast<unsigned char*>(image+LocalAimStepStartSpec.rva);
  CHECK(LocalAimStepStartSpec.rva==0x3454df0&&LocalAimStepStartSpec.size==0xeb&&LocalAimStepStartSpec.gateCount==0);
  CHECK(aimOriginal[0x69]==0x75&&aimOriginal[0x6a]==0x4e);
  CHECK(aim.create(image,LocalAimStepStartSpec));
  const auto aimCopy=reinterpret_cast<unsigned char*>(aim.address());
  CHECK(aimCopy[0x69]==0x90&&aimCopy[0x6a]==0x90);
  CHECK(aimOriginal[0x69]==0x75&&aimOriginal[0x6a]==0x4e);
  const unsigned aimGates[]={0x69};
  CHECK(unchangedOtherBytes(image,aim,LocalAimStepStartSpec,aimGates,1));
  unsigned landed=0,differing=0,relocated=0;
  CHECK(relocationsLand(image,aim,LocalAimStepStartSpec,aimGates,1,landed));
  CHECK(landed==LocalAimStepStartSpec.count-1&&landed==15);
  // Outside the two removed bytes, the only bytes that differ are the two calls' operands
  // (the copy sits elsewhere); jumps inside the function keep their bytes.
  for(unsigned i=0;i<LocalAimStepStartSpec.size;i++)if(aimOriginal[i]!=aimCopy[i]&&i!=0x69&&i!=0x6a)differing++;
  for(unsigned i=0;i<LocalAimStepStartSpec.count;i++)if(!LocalAimStepStartSpec.relocations[i].internal)relocated+=LocalAimStepStartSpec.relocations[i].width;
  CHECK(relocated==8&&differing<=relocated);
  for(unsigned i=0;i<LocalAimStepStartSpec.count;i++){
   const auto& r=LocalAimStepStartSpec.relocations[i];
   if(r.internal&&r.offset!=0x6a)CHECK(!memcmp(aimOriginal+r.offset,aimCopy+r.offset,r.width));
  }
  // A different jump, or different bytes before it, is refused even when the hash is made to match.
  LocalNativeCopy aimRejected;
  aimOriginal[0x6a]^=1;
  CHECK(!aimRejected.create(image,LocalAimStepStartSpec)&&!aimRejected.address());
  auto aimAltered=LocalAimStepStartSpec;aimAltered.hash=LocalNativeCopy::hash(aimOriginal,aimAltered.size);
  CHECK(!aimRejected.create(image,aimAltered)&&!aimRejected.address());
  aimOriginal[0x6a]^=1;aimOriginal[0x68]^=1;
  aimAltered.hash=LocalNativeCopy::hash(aimOriginal,aimAltered.size);
  CHECK(!aimRejected.create(image,aimAltered)&&!aimRejected.address());
  aimOriginal[0x68]^=1;
  CHECK(LocalNativeCopy::hash(aimOriginal,LocalAimStepStartSpec.size)==LocalAimStepStartSpec.hash);
  const uintptr_t aimKept=aim.address();aim.release();
  CHECK(!aim.address()&&aim.rawAddress()==aimKept&&aim.create(image,LocalAimStepStartSpec)&&aim.address()==aimKept);
 }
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
 CHECK(originalsMatch(image,specs,6));
 CHECK(RtlDeleteFunctionTable(entries));CHECK(VirtualFree(reinterpret_cast<void*>(image),0,MEM_RELEASE));
 printf("PASS: %u isolated native-copy checks; original bytes preserved, exact gates, call thunks, hash/tamper rejection, copies kept and reused after release, and the aim step-start copy (75 4e -> 90 90 at +0x69, 15 operands on their original targets, nothing else changed). Synthetic unwind only; gameplay NOT tested.\n",checks);
 return 0;
}
