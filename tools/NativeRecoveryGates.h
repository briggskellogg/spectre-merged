#pragma once
#include <windows.h>
#include <stdint.h>
#include <string.h>

// Build 173322, TickComponent RVA 0x2270890. These two JNE instructions skip
// original local input collection and original presentation for authority worlds.
// Keep authority intact, and enter those ORIGINAL blocks for one selected manager.
// This is an untested-in-game recovery candidate, not a replacement physics loop.
namespace recovery {
struct GateSpec { uintptr_t rva, target; unsigned char bytes[6]; };
static const GateSpec gates[] = {
    {0x2271ffe,0x22720d5,{0x0f,0x85,0xd1,0,0,0}},
    {0x2272744,0x2272c5a,{0x0f,0x85,0x10,0x05,0,0}}
};

// Called in place of JNE. RBX is the manager at both verified sites.
// Preserve registers and flags. Matching manager falls through. For all other
// managers, reproduce the original branch including its original flags.
inline size_t makeStub(unsigned char* out, uintptr_t manager, uintptr_t target) {
    const unsigned char code[] = {
        0x9c,                           // pushfq
        0x50,                           // push rax
        0x48,0xb8,0,0,0,0,0,0,0,0,    // mov rax, manager
        0x48,0x39,0xc3,                 // cmp rbx, rax
        0x58,                           // pop rax
        0x74,0x16,                     // je matched (40)
        0x9d,                           // popfq
        0x74,0x15,                     // jz fallthrough (42)
        0x48,0x8d,0x64,0x24,0x08,     // discard injected call's return address
        0xff,0x25,0,0,0,0,             // jmp [rip]
        0,0,0,0,0,0,0,0,              // original branch destination
        0x9d,0xc3,                     // matched: popfq; ret
        0xc3                            // fallthrough: ret
    };
    memcpy(out,code,sizeof(code));
    memcpy(out+4,&manager,8); memcpy(out+32,&target,8);
    return sizeof(code);
}

class NativeRecoveryGates {
    unsigned char* allocation=nullptr;
    uintptr_t image=0, selected=0;
    unsigned char installedBytes[2][6]={};
    bool active=false;
public:
    bool installed() const { return active; }
    uintptr_t manager() const { return selected; }
    bool install(uintptr_t base, uintptr_t manager) {
        if(!base || !manager) return false;
        if(active) return image==base && selected==manager;
        const unsigned char authorityTest[]={0x80,0xbb,0x80,0x0b,0,0,0};
        for(const auto& gate:gates) {
            if(memcmp(reinterpret_cast<void*>(base+gate.rva),gate.bytes,6) ||
               memcmp(reinterpret_cast<void*>(base+gate.rva-7),authorityTest,7)) return false;
        }
        SYSTEM_INFO info={}; GetSystemInfo(&info);
        const uintptr_t gran=info.dwAllocationGranularity;
        const uintptr_t anchor=(base+gates[0].rva)&~(gran-1);
        // rel32 calls require nearby memory. Allocate data first, then make RX.
        for(uintptr_t distance=gran;distance<0x70000000 && !allocation;distance+=gran) {
            for(int direction=-1;direction<=1;direction+=2) {
                uintptr_t address=direction<0 ? anchor-distance : anchor+distance;
                if(address<gran || address>0x00007ffffffe0000ull) continue;
                allocation=static_cast<unsigned char*>(VirtualAlloc(reinterpret_cast<void*>(address),4096,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE));
                if(allocation) break;
            }
        }
        if(!allocation) return false;
        for(unsigned i=0;i<2;i++) {
            makeStub(allocation+i*64,manager,base+gates[i].target);
            const intptr_t distance=reinterpret_cast<intptr_t>(allocation+i*64)-static_cast<intptr_t>(base+gates[i].rva+5);
            if(distance<INT32_MIN || distance>INT32_MAX) { VirtualFree(allocation,0,MEM_RELEASE); allocation=nullptr; return false; }
            const int32_t relative=static_cast<int32_t>(distance);
            installedBytes[i][0]=0xe8; memcpy(installedBytes[i]+1,&relative,4); installedBytes[i][5]=0x90;
        }
        DWORD old=0;
        if(!VirtualProtect(allocation,4096,PAGE_EXECUTE_READ,&old)) { VirtualFree(allocation,0,MEM_RELEASE); allocation=nullptr; return false; }
        FlushInstructionCache(GetCurrentProcess(),allocation,4096);
        DWORD protection[2]={};
        for(unsigned i=0;i<2;i++) {
            if(!VirtualProtect(reinterpret_cast<void*>(base+gates[i].rva),6,PAGE_EXECUTE_READWRITE,&protection[i])) {
                for(unsigned j=0;j<i;j++) { DWORD ignored; VirtualProtect(reinterpret_cast<void*>(base+gates[j].rva),6,protection[j],&ignored); }
                VirtualFree(allocation,0,MEM_RELEASE); allocation=nullptr; return false;
            }
        }
        // Caller must be the game thread, outside TickComponent. Never install in
        // an executing tick or in another process. Original disk image is untouched.
        for(unsigned i=0;i<2;i++) {
            memcpy(reinterpret_cast<void*>(base+gates[i].rva),installedBytes[i],6);
            FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(base+gates[i].rva),6);
        }
        // Protected regions overlap in this build. Restore in reverse order.
        for(int i=1;i>=0;i--) { DWORD ignored; VirtualProtect(reinterpret_cast<void*>(base+gates[i].rva),6,protection[i],&ignored); }
        image=base; selected=manager; active=true; return true;
    }
    bool remove() {
        if(!active) return true;
#if SPECTRE_PRESENTATION_BUILD>=63
        // v63 refuses the :recoveryscheduler route and compiles no call of install()
        // (LocalRangeBridge.cpp), so nothing can be active and nothing is written here.
        return false;
#else
        for(unsigned i=0;i<2;i++) if(memcmp(reinterpret_cast<void*>(image+gates[i].rva),installedBytes[i],6)) return false;
        DWORD protection[2]={};
        for(unsigned i=0;i<2;i++) {
            if(!VirtualProtect(reinterpret_cast<void*>(image+gates[i].rva),6,PAGE_EXECUTE_READWRITE,&protection[i])) {
                for(unsigned j=0;j<i;j++) { DWORD ignored; VirtualProtect(reinterpret_cast<void*>(image+gates[j].rva),6,protection[j],&ignored); }
                return false;
            }
        }
        for(unsigned i=0;i<2;i++) { memcpy(reinterpret_cast<void*>(image+gates[i].rva),gates[i].bytes,6); FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(image+gates[i].rva),6); }
        for(int i=1;i>=0;i--) { DWORD ignored; VirtualProtect(reinterpret_cast<void*>(image+gates[i].rva),6,protection[i],&ignored); }
        active=false; image=selected=0; VirtualFree(allocation,0,MEM_RELEASE); allocation=nullptr; return true;
#endif
    }
};
}
