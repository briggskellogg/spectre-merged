// Spectre 173322 investigation only. Uses decoded object-array layout observed in this build.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
struct FString { wchar_t* data; int count; int capacity; };
static uintptr_t base;
static uint64_t rol64(uint64_t v, unsigned bits) { return (v << bits) | (v >> (64-bits)); }
static uint32_t countObjects() {
    uint32_t v = (*reinterpret_cast<uint32_t*>(base+0x8d81560)+0x813a3688u)^0xa841b301u;
    return (v >> 29) | (v << 3);
}
static uintptr_t getObject(unsigned index) {
    auto chunks = *reinterpret_cast<uintptr_t**>(base+0x8d81550);
    uintptr_t item = chunks[index >> 16] + (index & 0xffff)*24;
    return rol64(*reinterpret_cast<uint64_t*>(item+16)+0x268ce681da535bc8ull,12)^0x0dce57e0bdef9364ull;
}
static bool printObject(FILE* file, unsigned index) {
    __try {
        uintptr_t object=getObject(index);
        if (!object) return false;
        if (*reinterpret_cast<unsigned*>(object+8)!=index) return false;
        FString name={};
        using NameFn=void(__fastcall*)(void*,FString*);
        reinterpret_cast<NameFn>(base+0x396aea0)(reinterpret_cast<void*>(object+12),&name);
        if (!name.data || name.count<1 || name.count>4096) return false;
        char utf8[16384];
        int n=WideCharToMultiByte(CP_UTF8,0,name.data,name.count-1,utf8,sizeof(utf8)-1,nullptr,nullptr);
        if(n<0 || n>=(int)sizeof(utf8))return false;
        utf8[n]=0;
        fprintf(file,"%u\t%llx\t%llx\t%llx\t%s\n",index,(unsigned long long)object,
            (unsigned long long)*reinterpret_cast<uintptr_t*>(object+24),
            (unsigned long long)*reinterpret_cast<uintptr_t*>(object+32),utf8);
        // Investigation snapshot: engine-allocated name strings remain until process exit.
        return true;
    } __except(EXCEPTION_EXECUTE_HANDLER) { return false; }
}
static DWORD WINAPI Worker(void*) {
    base=reinterpret_cast<uintptr_t>(GetModuleHandleW(nullptr));
    auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
    auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
    if(nt->OptionalHeader.SizeOfImage!=0x96ae000)return 1;
    FILE* file=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/native-objects.tsv","w");
    FILE* log=fopen("C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/native-probe.log","w");
    if(!file||!log)return 2;
    unsigned count=countObjects(),valid=0;
    fprintf(log,"count=%u base=%llx\n",count,(unsigned long long)base);fflush(log);
    if(count>2000000)return 3;
    for(unsigned i=0;i<count;i++) {
        if(printObject(file,i))++valid;
        if(i==127 && valid<32) { fprintf(log,"Layout validation failed: valid=%u\n",valid);break; }
        if(i%4096==0) { fprintf(log,"index=%u valid=%u\n",i,valid);fflush(log);fflush(file); }
    }
    fprintf(log,"Complete: valid=%u\n",valid);fclose(log);fclose(file);return 0;
}
BOOL WINAPI DllMain(HINSTANCE module,DWORD reason,void*) {
    if(reason==DLL_PROCESS_ATTACH) {
        DisableThreadLibraryCalls(module);
        HANDLE thread=CreateThread(nullptr,0,Worker,nullptr,0,nullptr);
        if(thread)CloseHandle(thread);
    }
    return TRUE;
}
