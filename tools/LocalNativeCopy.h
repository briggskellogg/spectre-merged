#pragma once
#include <windows.h>
#include <stdint.h>
#include <string.h>
#include "NativeCopyMetadata.h"

// Run verified copies of existing functions through one instance's vtables.
// Original executable pages remain unchanged. Reviewed presentation branches
// and explicitly selected call sites differ. No gameplay calculations change.
class LocalNativeCopy {
 unsigned char* code=nullptr;
 RUNTIME_FUNCTION entries[256]={};
 unsigned count=0;
 bool registered=false;
 unsigned createdRva=0;
 bool verified=false;
 // Installed for the current range session. A released copy stays mapped but
 // reports address 0, which is what the rest of the bridge tests for.
 bool active=false;
 // Unmaps a copy nothing uses yet (a failed or unverified build).
 void discard(){if(registered)RtlDeleteFunctionTable(entries);registered=false;count=0;if(code)VirtualFree(code,0,MEM_RELEASE);code=nullptr;verified=false;createdRva=0;active=false;}
public:
 struct CallOverride { unsigned targetRva; uintptr_t replacement; };
 static bool preparePages(uintptr_t address,unsigned size){
  // The community loader leaves unused functions paged out. Request their
  // existing unwind metadata before reading; never substitute executable bytes.
  for(uintptr_t at=address;at<address+size;at=(at&~uintptr_t(4095))+4096){
   MEMORY_BASIC_INFORMATION m={};if(!VirtualQuery(reinterpret_cast<void*>(at),&m,sizeof(m)))return false;
   if(m.State!=MEM_COMMIT)return false;
   if(m.Protect==PAGE_NOACCESS||m.Protect==PAGE_EXECUTE||(m.Protect&PAGE_GUARD)){
    alignas(16) unsigned char stack[8192]={};CONTEXT context={};
    context.ContextFlags=CONTEXT_FULL;context.Rip=at;
    context.Rsp=reinterpret_cast<uintptr_t>(stack+2048);context.Rbp=context.Rsp;
    DWORD64 image=0,frame=0;PVOID handler=nullptr;
    __try{auto entry=RtlLookupFunctionEntry(at,&image,nullptr);if(entry)RtlVirtualUnwind(UNW_FLAG_NHANDLER,image,at,entry,&context,&handler,&frame,nullptr);}
    __except(EXCEPTION_EXECUTE_HANDLER){}
    if(!VirtualQuery(reinterpret_cast<void*>(at),&m,sizeof(m))||m.Protect==PAGE_NOACCESS||m.Protect==PAGE_EXECUTE||(m.Protect&PAGE_GUARD))return false;
   }
  }
  return true;
 }
 static uint64_t hash(const unsigned char* bytes,unsigned size){
  uint64_t h=14695981039346656037ull;for(unsigned i=0;i<size;i++)h=(h^bytes[i])*1099511628211ull;return h;
 }
 uintptr_t address()const{return active?reinterpret_cast<uintptr_t>(code):0;}
 // The mapping whether installed or not: for a call that can still arrive
 // through an object left over from an earlier range session.
 uintptr_t rawAddress()const{return reinterpret_cast<uintptr_t>(code);}
 bool create(uintptr_t image,const NativeCopySpec& spec,const CallOverride* overrides=nullptr,unsigned overrideCount=0){
  // A verified copy lives for the rest of the process and is reused by the
  // next range session: objects made during a long session can still point
  // at it after the range is left, so it must never be unmapped under them.
  if(code){
   if(verified){if(createdRva!=spec.rva)return false;active=true;return true;}
   discard();
  }
  if(overrideCount>8||(overrideCount&&!overrides))return false;
  const auto original=reinterpret_cast<unsigned char*>(image+spec.rva);
  if(!preparePages(image+spec.rva,spec.size))return false;
  if(hash(original,spec.size)!=spec.hash)return false;
  SYSTEM_INFO info={};GetSystemInfo(&info);
  const uintptr_t gran=info.dwAllocationGranularity;
  const uintptr_t begin=(image+0x96ae000+gran-1)&~(gran-1);
  const unsigned thunkStart=(spec.size+15)&~15u,allocationSize=thunkStart+overrideCount*16;
  for(uintptr_t at=begin;at<image+0x60000000&&!code;at+=gran)
   code=static_cast<unsigned char*>(VirtualAlloc(reinterpret_cast<void*>(at),allocationSize,MEM_COMMIT|MEM_RESERVE,PAGE_READWRITE));
  if(!code)return false;
  active=true;
  memcpy(code,original,spec.size);
  unsigned overrideUses[8]={};
  for(unsigned i=0;i<overrideCount;i++){
   // Tail-jump thunks preserve the original call ABI and need no unwind frame.
   auto thunk=code+thunkStart+i*16;thunk[0]=0xff;thunk[1]=0x25;
   memset(thunk+2,0,4);memcpy(thunk+6,&overrides[i].replacement,8);
  }
  for(unsigned i=0;i<spec.count;i++){
   const auto& r=spec.relocations[i];
   if(r.offset+r.width>spec.size||r.next>spec.size){discard();return false;}
   uintptr_t target=r.internal?address()+r.target-spec.rva:image+r.target;
   for(unsigned j=0;j<overrideCount;j++)if(!r.internal&&r.target==overrides[j].targetRva){
    if(r.offset<1||original[r.offset-1]!=0xe8||r.width!=4){discard();return false;}
    overrideUses[j]++;
    target=address()+thunkStart+j*16;
   }
   const intptr_t displacement=static_cast<intptr_t>(target)-static_cast<intptr_t>(address()+r.next);
   if(r.width==4&&displacement>=INT32_MIN&&displacement<=INT32_MAX){int32_t d=static_cast<int32_t>(displacement);memcpy(code+r.offset,&d,4);}
   else if(r.width==1&&displacement>=INT8_MIN&&displacement<=INT8_MAX)code[r.offset]=static_cast<unsigned char>(displacement);
   else{discard();return false;}
  }
  for(unsigned i=0;i<overrideCount;i++)if(overrideUses[i]!=1){discard();return false;}
  for(unsigned i=0;i<spec.gateCount;i++){
   const unsigned off=spec.gates[i];
   const bool opticGate=spec.rva==0x3431070&&spec.size==0x1b8&&off==0x34;
   const bool cueRoleGate=(spec.rva==0x3361e30&&spec.size==0x92d&&off==0x109)||
                          (spec.rva==0x33096a0&&spec.size==0x1d7&&off==0x8e);
   if(off+6>spec.size||original[off]!=0x0f||original[off+1]!=((opticGate||cueRoleGate)?0x84:0x85)){discard();return false;}
   memset(code+off,0x90,6);
  }
  if(spec.rva==0x30c8950){
   // Exact reviewed state-source selection in the puck display function.
   // Per-instance installation is restricted to the local authoritative puck.
   const unsigned char expected[]={0x4c,0x8b,0x70,0x38};
   const unsigned char localState[]={0x49,0x89,0xc6,0x90};
   if(spec.size!=0x46a||memcmp(original+0x85,expected,4)){discard();return false;}
   memcpy(code+0x85,localState,4);
  }
  if(spec.rva==0x34340b0){
   // Candidate only: original local weapon Niagara updates. Never change the
   // actor role, simulation, native shot/recoil data or executable image.
   const unsigned char compare[]={0x80,0xbb,0x14,0x01,0,0,3};
   const unsigned char branch[]={0x74,0x10};
   if(spec.size!=0x392||memcmp(original+0x27d,compare,7)||memcmp(original+0x291,branch,2)){discard();return false;}
   memset(code+0x291,0x90,2);
  }
  if(spec.rva==0x343fb70){
   const unsigned char guard[]={0x80,0x78,0x31,0,0x75,0x78,0x80,0x78,0x32,0,0x75,0x72};
   if(spec.size!=0x4b7||memcmp(original+0x1ce,guard,sizeof(guard))){discard();return false;}
   // Local authority needs the original ViewState event. Keep the predicted
   // state guard and all first-person/owner checks to avoid duplicate kick.
   memset(code+0x1d2,0x90,2);
  }
  if(spec.rva==0x3442600){
   const unsigned offsets[]={0x409,0x776,0x8e2};
   const unsigned char jumps[]={0x20,0x30,0x12};
   if(spec.size!=0x930){discard();return false;}
   for(unsigned i=0;i<3;i++){
    if(original[offsets[i]]!=0x74||original[offsets[i]+1]!=jumps[i]){discard();return false;}
    memset(code+offsets[i],0x90,2);
   }
   // Original one-shot/start-loop/update routing, event/skin data, attenuation,
   // first/third-person selection and RPC-component checks remain unchanged.
  }
  if(spec.rva==0x3440030){
   const unsigned char guard[]={0x80,0xbb,0x14,0x01,0,0,3,0x74,0x0d};
   if(spec.size!=0x156||memcmp(original+0x12b,guard,sizeof(guard))){discard();return false;}
   memset(code+0x132,0x90,2); // matching original stop, with the real sound ID
  }
  if(spec.rva==0x3454df0){
   // View-state component, step start (slot +0x30 of its interface table).
   // mov rax,[rdi+0x30]; cmp byte [rax+0x32],0; jne; cmp byte [rax+0x31],0;
   // jne 0x3454ea9; mov rcx,[rax+0x78]. Only the second jump goes: "the
   // holder has authority, store the holder's own progress". The local test
   // before it, the group test after it and both stores stay as they are.
   const unsigned char guard[]={0x48,0x8b,0x47,0x30,0x80,0x78,0x32,0,0x75,0x54,0x80,0x78,0x31,0,0x75,0x4e,0x48,0x8b,0x48,0x78};
   if(spec.size!=0xeb||memcmp(original+0x5b,guard,sizeof(guard))){discard();return false;}
   memset(code+0x69,0x90,2);
  }
  if(spec.rva==0x306d830){
   const unsigned char expected[]={0x0f,0x84,0xbf,0,0,0};
   if(spec.size!=0x119||memcmp(original+0x3d,expected,6)){discard();return false;}
   // Only the no-network-driver branch changes; all avatar, first/third person,
   // spectator and dedicated-server checks remain original. Caller is scoped
   // to screen-effect components in our active standalone training world.
   const int32_t continuation=0x306d884-0x306d873;
   memcpy(code+0x3f,&continuation,4);
  }
  // Preserve all original unwind fragments and their original image base. The
  // chained records and handlers remain in the original image, untouched.
  unsigned cursor=spec.rva;
  while(cursor<spec.rva+spec.size){
   DWORD64 tableBase=0;auto f=RtlLookupFunctionEntry(image+cursor,&tableBase,nullptr);
   if(!f||tableBase!=image||f->BeginAddress!=cursor||f->EndAddress<=cursor||f->EndAddress>spec.rva+spec.size||count>=256){discard();return false;}
   entries[count++]={static_cast<DWORD>(address()-image+f->BeginAddress-spec.rva),static_cast<DWORD>(address()-image+f->EndAddress-spec.rva),f->UnwindData};
   cursor=f->EndAddress;
  }
  if(!RtlAddFunctionTable(entries,count,image)){discard();return false;}
  registered=true;
  DWORD ignored=0;if(!VirtualProtect(code,allocationSize,PAGE_EXECUTE_READ,&ignored)){discard();return false;}
  FlushInstructionCache(GetCurrentProcess(),code,allocationSize);
  DWORD64 tableBase=0;auto f=RtlLookupFunctionEntry(address(),&tableBase,nullptr);
  if(!f||tableBase!=image||f->BeginAddress!=entries[0].BeginAddress||f->UnwindData!=entries[0].UnwindData){discard();return false;}
  verified=hash(original,spec.size)==spec.hash;createdRva=spec.rva;active=verified;
  return verified;
 }
 // Deliberately keeps the copy mapped (see create). Until v53 this unmapped the
 // code when the range was left; the November 26 session that ended within a
 // second of that teardown is the reason it no longer does.
 void release(){active=false;}
};
