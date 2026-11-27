// Bounded read-only native observation. No hooks, writes, or gameplay calls.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
static uintptr_t base;
static uint64_t rol(uint64_t v,unsigned n){return(v<<n)|(v>>(64-n));}
static unsigned count(){uint32_t v=(*reinterpret_cast<uint32_t*>(base+0x8d81560)+0x813a3688u)^0xa841b301u;return(v>>29)|(v<<3);}
static uintptr_t at(unsigned i){auto chunks=*reinterpret_cast<uintptr_t**>(base+0x8d81550);return rol(*reinterpret_cast<uint64_t*>(chunks[i>>16]+(i&65535)*24+16)+0x268ce681da535bc8ull,12)^0x0dce57e0bdef9364ull;}
static DWORD WINAPI worker(void*){
 base=(uintptr_t)GetModuleHandleW(nullptr);
 auto nt=(IMAGE_NT_HEADERS64*)(base+((IMAGE_DOS_HEADER*)base)->e_lfanew);
 if(nt->OptionalHeader.SizeOfImage!=0x96ae000)return 1;
 FILE* f=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/projectile-native-trace.txt","w");if(!f)return 2;
 fprintf(f,"pid=%lu read-only observation\n",GetCurrentProcessId());
 auto end=GetTickCount64()+90000;unsigned rows=0;
 while(GetTickCount64()<end&&rows<10000){
  unsigned n=count();if(n>2000000)break;
  for(unsigned i=0;i<n;i++)__try{
   uintptr_t o=at(i);
   if(!o||*reinterpret_cast<unsigned*>(o+8)!=i||*reinterpret_cast<uintptr_t*>(o)!=base+0x76617a8)continue;
   uintptr_t s=*reinterpret_cast<uintptr_t*>(o+0x1a8);
   if(!s||!*reinterpret_cast<uintptr_t*>(s+0x78))continue;
   uintptr_t view=*reinterpret_cast<uintptr_t*>(s+0x38),owner=*reinterpret_cast<uintptr_t*>(o+0xa8);
   fprintf(f,"tick=%llu comp=%llx state=%llx view=%llx owner=%llx role=%u authority=%u,%u presentation=%u\n",GetTickCount64(),(unsigned long long)o,(unsigned long long)s,(unsigned long long)view,(unsigned long long)owner,owner?*reinterpret_cast<unsigned char*>(owner+0x114):0,*reinterpret_cast<unsigned char*>(s+0x31),*reinterpret_cast<unsigned char*>(s+0x32),*reinterpret_cast<unsigned char*>(s+0x2a4));
   ++rows;
  }__except(EXCEPTION_EXECUTE_HANDLER){}
  fflush(f);Sleep(15);
 }
 fprintf(f,"Finished rows=%u\n",rows);fclose(f);return 0;
}
BOOL WINAPI DllMain(HINSTANCE m,DWORD reason,void*){if(reason==DLL_PROCESS_ATTACH){DisableThreadLibraryCalls(m);HANDLE t=CreateThread(nullptr,0,worker,nullptr,0,nullptr);if(t)CloseHandle(t);}return TRUE;}
