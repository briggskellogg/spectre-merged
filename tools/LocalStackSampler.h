#pragma once
// Where is the game thread spending its time? A diagnostic for unattended
// sessions, run only by the `stacksample` command.
//
// A helper thread stops the game thread for an instant, 240 times about 2 ms
// apart, and each time copies where it was executing and the top of its stack.
// Nothing is unwound while the game thread is stopped: that would need locks
// the stopped thread may hold. Afterwards, with the game running again, every
// copied stack value that points just past a call instruction inside the game
// image is listed as a likely return address, innermost first. The result is
// logs/stack-samples.txt: one line per sample.
//
// First use (November 27, 2026): each frame in the range waits about 15 ms
// before the simulation tick is reached, with the engine's own frame cap off;
// this shows which code is waiting.
static const unsigned StackSampleCount=240,StackSampleDepth=448;
static uintptr_t stackSampleValues[StackSampleCount][StackSampleDepth];
static uintptr_t stackSampleRip[StackSampleCount];
static unsigned stackSampleUsed[StackSampleCount];
static volatile LONG stackSamplerBusy=0;
static bool followsCall(uintptr_t address){
 // A return address is preceded by a call: E8 rel32, or an FF /2 form of 2, 3, 6 or 7 bytes.
 __try{
  const unsigned char* p=reinterpret_cast<const unsigned char*>(address);
  if(p[-5]==0xe8)return true;
  if(p[-2]==0xff&&(p[-1]&0x38)==0x10)return true;
  if(p[-3]==0xff&&(p[-2]&0x38)==0x10)return true;
  if(p[-6]==0xff&&(p[-5]&0x38)==0x10)return true;
  if(p[-7]==0xff&&(p[-6]&0x38)==0x10)return true;
  if(p[-3]==0x41&&p[-2]==0xff&&(p[-1]&0x38)==0x10)return true;
  if(p[-4]==0x41&&p[-3]==0xff&&(p[-2]&0x38)==0x10)return true;
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 return false;
}
static void describeAddress(uintptr_t address,char* out,size_t size){
 HMODULE module=nullptr;
 if(address&&GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS|GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,reinterpret_cast<LPCWSTR>(address),&module)&&module){
  wchar_t path[MAX_PATH]={};GetModuleFileNameW(module,path,MAX_PATH);
  const wchar_t* leaf=wcsrchr(path,L'\\');leaf=leaf?leaf+1:path;
  if(reinterpret_cast<uintptr_t>(module)==base)snprintf(out,size,"game+%llx",static_cast<unsigned long long>(address-base));
  else snprintf(out,size,"%ls+%llx",leaf,static_cast<unsigned long long>(address-reinterpret_cast<uintptr_t>(module)));
 }else snprintf(out,size,"%llx",static_cast<unsigned long long>(address));
}
static DWORD WINAPI stackSampleThread(void*){
 HANDLE thread=OpenThread(THREAD_SUSPEND_RESUME|THREAD_GET_CONTEXT|THREAD_QUERY_INFORMATION,FALSE,windowThread);
 if(!thread){log("Stack sampler could not open the game thread error=%lu",GetLastError());InterlockedExchange(&stackSamplerBusy,0);return 1;}
 unsigned taken=0;
 for(unsigned i=0;i<StackSampleCount;i++){
  stackSampleUsed[i]=0;stackSampleRip[i]=0;
  if(SuspendThread(thread)==static_cast<DWORD>(-1))break;
  CONTEXT context;context.ContextFlags=CONTEXT_CONTROL;
  if(GetThreadContext(thread,&context)){
   stackSampleRip[i]=context.Rip;
   // Copy only inside the committed stack region: no fault, so no exception
   // dispatch (and none of its locks) while the game thread is stopped.
   MEMORY_BASIC_INFORMATION region={};
   if(VirtualQuery(reinterpret_cast<void*>(context.Rsp),&region,sizeof(region))&&region.State==MEM_COMMIT&&!(region.Protect&(PAGE_GUARD|PAGE_NOACCESS))){
    const uintptr_t end=reinterpret_cast<uintptr_t>(region.BaseAddress)+region.RegionSize;
    const uintptr_t* stack=reinterpret_cast<const uintptr_t*>(context.Rsp&~uintptr_t(7));
    unsigned n=0;
    for(;n<StackSampleDepth&&reinterpret_cast<uintptr_t>(stack+n+1)<=end;n++)stackSampleValues[i][n]=stack[n];
    stackSampleUsed[i]=n;
   }
  }
  ResumeThread(thread);
  taken=i+1;
  Sleep(2);
 }
 CloseHandle(thread);
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/stack-samples.txt",root);
 FILE* out=fopen(path,"w");
 if(out){
  for(unsigned i=0;i<taken;i++){
   char where[160];describeAddress(stackSampleRip[i],where,sizeof(where));
   fprintf(out,"%s |",where);
   unsigned listed=0;
   for(unsigned n=0;n<stackSampleUsed[i]&&listed<28;n++){
    const uintptr_t value=stackSampleValues[i][n];
    if(value>=base+0x1000&&value<base+0x704d000&&followsCall(value)){fprintf(out," %llx",static_cast<unsigned long long>(value-base));listed++;}
   }
   fputc('\n',out);
  }
  fclose(out);
 }
 log("Stack samples written count=%u",taken);
 InterlockedExchange(&stackSamplerBusy,0);
 return 0;
}
static void startStackSampler(){
 if(InterlockedCompareExchange(&stackSamplerBusy,1,0)!=0)return;
 HANDLE worker=CreateThread(nullptr,0,stackSampleThread,nullptr,0,nullptr);
 if(worker)CloseHandle(worker);else InterlockedExchange(&stackSamplerBusy,0);
}
