// Read-only in-process diagnostic for original Windows unwind metadata.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
static DWORD WINAPI Probe(void*) {
 const uintptr_t image=(uintptr_t)GetModuleHandleW(nullptr);
 FILE* out=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/native-function-unwind.txt","w");
 if(!out)return 1;
 const uintptr_t functions[]={0x2270890,0x3394fb0,0x336e010,0x336e1c0,0x336f7b9,0x336f9e3,0x30c1670,0x30c1838,0x30c2bfb,0x30e30a0,0x30e365e,0x3431070,0x3431223};
 for(uintptr_t rva:functions){
  DWORD64 base=0;
  __try{
   auto entry=RtlLookupFunctionEntry(image+rva,&base,nullptr);
   fprintf(out,"rva=%llx image=%llx tableBase=%llx entry=%p",(unsigned long long)rva,(unsigned long long)image,(unsigned long long)base,entry);
   if(entry){fprintf(out," begin=%lx end=%lx unwind=%lx bytes=",entry->BeginAddress,entry->EndAddress,entry->UnwindData);auto bytes=(unsigned char*)(base+entry->UnwindData);for(int i=0;i<96;i++)fprintf(out,"%02x",bytes[i]);}
   fputc('\n',out);
  }__except(EXCEPTION_EXECUTE_HANDLER){fprintf(out,"exception=%lx\n",GetExceptionCode());}
 }
 fclose(out);return 0;
}
BOOL WINAPI DllMain(HINSTANCE module,DWORD reason,void*){
 if(reason==DLL_PROCESS_ATTACH){DisableThreadLibraryCalls(module);HANDLE thread=CreateThread(nullptr,0,Probe,nullptr,0,nullptr);if(thread)CloseHandle(thread);}return TRUE;
}
