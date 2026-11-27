// Bounded diagnostic of original reflected input dispatch. Not a startup mod.
// Calls each original implementation unchanged and restores pointers after 90 s.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
static uintptr_t base;
struct FString { wchar_t* data; int count,capacity; };
using Exec=void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t);
struct Binding {uintptr_t object;unsigned index;Exec original;};
static Binding bindings[3]={};
static const char* labels[]={"KeyPressedBP","KeyReleasedBP","ToggleInGameMenu"};
static unsigned hits[3]={};
static uint64_t rol(uint64_t v,unsigned n){return(v<<n)|(v>>(64-n));}
static unsigned count(){uint32_t v=(*reinterpret_cast<uint32_t*>(base+0x8d81560)+0x813a3688u)^0xa841b301u;return(v>>29)|(v<<3);}
static uintptr_t at(unsigned i){auto chunks=*reinterpret_cast<uintptr_t**>(base+0x8d81550);return rol(*reinterpret_cast<uint64_t*>(chunks[i>>16]+(i&65535)*24+16)+0x268ce681da535bc8ull,12)^0x0dce57e0bdef9364ull;}
static bool name(uintptr_t object,char* out){
 FString s={};reinterpret_cast<void(__fastcall*)(void*,FString*)>(base+0x396aea0)(reinterpret_cast<void*>(object+12),&s);
 if(!s.data||s.count<1||s.count>256)return false;
 int n=WideCharToMultiByte(CP_UTF8,0,s.data,s.count-1,out,255,nullptr,nullptr);
 reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(s.data);out[n]=0;return n>0;
}
static void record(unsigned slot,uintptr_t object){
 if(++hits[slot]>100)return;
 FILE* f=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/input-native-trace.txt","a");if(!f)return;
 fprintf(f,"tick=%llu %s object=%llx",GetTickCount64(),labels[slot],(unsigned long long)object);
 void* frames[24];USHORT n=RtlCaptureStackBackTrace(0,24,frames,nullptr);
 for(USHORT i=0;i<n;i++)fprintf(f," %llx",(unsigned long long)((uintptr_t)frames[i]-base));
 fputc('\n',f);fclose(f);
}
static void __fastcall press(uintptr_t o,uintptr_t s,uintptr_t r){record(0,o);bindings[0].original(o,s,r);}
static void __fastcall release(uintptr_t o,uintptr_t s,uintptr_t r){record(1,o);bindings[1].original(o,s,r);}
static void __fastcall menu(uintptr_t o,uintptr_t s,uintptr_t r){record(2,o);bindings[2].original(o,s,r);}
static Exec callbacks[]={press,release,menu};
static DWORD WINAPI worker(void*){
 base=(uintptr_t)GetModuleHandleW(nullptr);auto dos=(IMAGE_DOS_HEADER*)base;auto nt=(IMAGE_NT_HEADERS64*)(base+dos->e_lfanew);
 if(dos->e_magic!=IMAGE_DOS_SIGNATURE||nt->OptionalHeader.SizeOfImage!=0x96ae000)return 1;
 const uint64_t mask=0xb7af68eb3ba6ff9cull;const unsigned total=count();if(total>2000000)return 2;
 for(unsigned i=0;i<total;i++)__try{
  uintptr_t object=at(i);if(!object||*reinterpret_cast<unsigned*>(object+8)!=i)continue;
  char n[256],outer[256];if(!name(object,n))continue;
  for(unsigned j=0;j<3;j++)if(!bindings[j].object&&!strcmp(n,labels[j])&&
   name(*reinterpret_cast<uintptr_t*>(object+32),outer)&&!strcmp(outer,j==2?"ScriptHUD":"InputScheme")){
    auto pointer=reinterpret_cast<volatile LONG64*>(object+0x108);
    auto original=(Exec)(*pointer^mask);if((uintptr_t)original!=base+0x22fded0)continue;
    bindings[j]={object,i,original};
    InterlockedExchange64(pointer,(LONG64)((uintptr_t)callbacks[j]^mask));
  }
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 FILE* f=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/input-native-trace.txt","a");
 if(f){fprintf(f,"Installed pid=%lu press=%llx release=%llx menu=%llx\n",GetCurrentProcessId(),(unsigned long long)bindings[0].object,(unsigned long long)bindings[1].object,(unsigned long long)bindings[2].object);fclose(f);}
 Sleep(90000);
 for(unsigned j=0;j<3;j++)__try{auto b=bindings[j];if(b.object&&b.index<count()&&at(b.index)==b.object)InterlockedCompareExchange64((volatile LONG64*)(b.object+0x108),(LONG64)((uintptr_t)b.original^mask),(LONG64)((uintptr_t)callbacks[j]^mask));}__except(EXCEPTION_EXECUTE_HANDLER){}
 f=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/input-native-trace.txt","a");if(f){fprintf(f,"Restored pid=%lu hits=%u,%u,%u\n",GetCurrentProcessId(),hits[0],hits[1],hits[2]);fclose(f);}return 0;
}
BOOL WINAPI DllMain(HINSTANCE m,DWORD reason,void*){if(reason==DLL_PROCESS_ATTACH){DisableThreadLibraryCalls(m);HANDLE t=CreateThread(nullptr,0,worker,nullptr,0,nullptr);if(t)CloseHandle(t);}return TRUE;}
