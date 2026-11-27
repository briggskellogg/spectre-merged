// One-shot, read-only description of the original engine input test functions.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
struct FString{wchar_t* data;int count,capacity;};
static uintptr_t base;
static bool nameAt(uintptr_t at,char* out,int capacity){
 FString s={};reinterpret_cast<void(__fastcall*)(void*,FString*)>(base+0x396aea0)((void*)at,&s);
 if(!s.data||s.count<1||s.count>4096)return false;
 int n=WideCharToMultiByte(CP_UTF8,0,s.data,s.count-1,out,capacity-1,nullptr,nullptr);
 reinterpret_cast<void(__fastcall*)(void*)>(base+0x29662b0)(s.data);out[n]=0;return n>0;
}
static DWORD WINAPI Probe(void*){
 base=(uintptr_t)GetModuleHandleW(nullptr);
 auto nt=(IMAGE_NT_HEADERS64*)(base+((IMAGE_DOS_HEADER*)base)->e_lfanew);
 if(nt->OptionalHeader.SizeOfImage!=0x96ae000)return 1;
 FILE* out=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/input-test-metadata.tsv","w");if(!out)return 2;
 uint32_t v=(*(uint32_t*)(base+0x8d81560)+0x813a3688u)^0xa841b301u;
 unsigned count=(v>>29)|(v<<3);if(count>2000000){fclose(out);return 3;}
 auto chunks=*(uintptr_t**)(base+0x8d81550);
 for(unsigned i=0;i<count;i++)__try{
  uint64_t encoded=*(uint64_t*)(chunks[i>>16]+(i&0xffff)*24+16)+0x268ce681da535bc8ull;
  uintptr_t object=((encoded<<12)|(encoded>>52))^0x0dce57e0bdef9364ull;
  char name[512]={},cls[128]={},outer[128]={};
  if(!object||*(unsigned*)(object+8)!=i||!nameAt(object+12,name,sizeof(name))||!nameAt(*(uintptr_t*)(object+24)+12,cls,sizeof(cls)))continue;
  if(strcmp(cls,"Function")||!*(uintptr_t*)(object+32)||!nameAt(*(uintptr_t*)(object+32)+12,outer,sizeof(outer)))continue;
  if(strcmp(outer,"MTInputBlueprintFunctionLibrary")&&strcmp(outer,"ActionBlueprintFunctionLibrary"))continue;
  fprintf(out,"FUNCTION\t%s\t%s\t%llx\t%llx\n",outer,name,(unsigned long long)object,(unsigned long long)(*(uintptr_t*)(object+0x108)^0xb7af68eb3ba6ff9cull));
  uintptr_t field=*(uintptr_t*)(object+0x58)^0xe1c92a4f461f78feull;
  for(unsigned j=0;field&&j<64;j++){
   char prop[512]={};if(!nameAt(field+0x28,prop,sizeof(prop)))break;
   fprintf(out,"PARAM\t%s\t%s\t%d\t%d\t",name,prop,*(int*)(field+0x4c),*(int*)(field+0x3c));
   for(unsigned k=0;k<160;k++)fprintf(out,"%02x",((unsigned char*)field)[k]);fputc('\n',out);
   field=*(uintptr_t*)(field+0x20);
  }
 }__except(EXCEPTION_EXECUTE_HANDLER){}
 fclose(out);return 0;
}
BOOL WINAPI DllMain(HINSTANCE module,DWORD reason,void*){
 if(reason==DLL_PROCESS_ATTACH){DisableThreadLibraryCalls(module);HANDLE t=CreateThread(nullptr,0,Probe,nullptr,0,nullptr);if(t)CloseHandle(t);}return TRUE;
}
