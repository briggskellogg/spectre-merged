// Standalone CPU test. Does not start, attach to, or read the game.
#include "NativeRecoveryGates.h"
#include <stdio.h>
struct Observation { uint64_t rax,rbx,afterFlags,beforeFlags,path; };
int main() {
    auto page=static_cast<unsigned char*>(VirtualAlloc(nullptr,4096,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE));
    if(!page)return 1;
    const uint64_t selected=0x123456780, sentinel=0x765432109abcdef0ull;
    // Wrapper arguments: RCX=manager, EDX=authority, R8=observations.
    const unsigned char wrapper[]={
        0x53,0x48,0x89,0xcb,                       // save RBX; RBX=RCX
        0x48,0xb8,0,0,0,0,0,0,0,0,              // RAX=sentinel
        0x85,0xd2,0x9c,0x41,0x59,                // test EDX; save flags in R9
        0xe8,0,0,0,0,0x90,                       // injected call plus padding
        0x41,0xba,0,0,0,0,0xeb,0x06,             // fallthrough: R10=0; jump tail
        0x41,0xba,1,0,0,0,                       // branch: R10=1
        0x49,0x89,0x00,0x49,0x89,0x58,0x08,     // save RAX and RBX
        0x9c,0x58,0x49,0x89,0x40,0x10,           // save flags AFTER stub
        0x4d,0x89,0x48,0x18,0x4d,0x89,0x50,0x20,// save flags BEFORE, path
        0x5b,0xc3
    };
    memcpy(page,wrapper,sizeof(wrapper)); memcpy(page+6,&sentinel,8);
    const int32_t callDistance=128-24; memcpy(page+20,&callDistance,4);
    recovery::makeStub(page+128,selected,reinterpret_cast<uintptr_t>(page+33));
    DWORD old;
    if(!VirtualProtect(page,4096,PAGE_EXECUTE_READ,&old))return 2;
    FlushInstructionCache(GetCurrentProcess(),page,4096);
    using Probe=void(*)(uintptr_t,int,Observation*);
    unsigned cases=0;
    const uintptr_t managers[]={selected,selected+16};
    for(uintptr_t manager: managers) {
        for(int authority=0;authority<2;authority++) {
            Observation o={}; reinterpret_cast<Probe>(page)(manager,authority,&o);
            const uint64_t expected=(manager==selected)?0:authority;
            if(o.path!=expected || o.rax!=sentinel || o.rbx!=manager || o.afterFlags!=o.beforeFlags) {
                printf("FAIL manager=%llx authority=%d path=%llu expected=%llu flags=%llx/%llx\n",(unsigned long long)manager,authority,(unsigned long long)o.path,(unsigned long long)expected,(unsigned long long)o.beforeFlags,(unsigned long long)o.afterFlags);return 3;
            }
            cases++;
        }
    }
    VirtualFree(page,0,MEM_RELEASE);
    // Test signature rejection and exact restoration on a synthetic image.
    const size_t size=0x2280000;
    auto fixture=static_cast<unsigned char*>(VirtualAlloc(nullptr,size,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE));
    if(!fixture)return 4;
    const unsigned char authorityTest[]={0x80,0xbb,0x80,0x0b,0,0,0};
    for(const auto& gate:recovery::gates) { memcpy(fixture+gate.rva-7,authorityTest,7);memcpy(fixture+gate.rva,gate.bytes,6); }
    recovery::NativeRecoveryGates gates;
    fixture[recovery::gates[1].rva]^=1;
    if(gates.install(reinterpret_cast<uintptr_t>(fixture),selected))return 5;
    if(memcmp(fixture+recovery::gates[0].rva,recovery::gates[0].bytes,6))return 6;
    fixture[recovery::gates[1].rva]^=1;
    if(!gates.install(reinterpret_cast<uintptr_t>(fixture),selected))return 7;
    if(!gates.installed() || gates.manager()!=selected)return 8;
    if(gates.install(reinterpret_cast<uintptr_t>(fixture),selected+16))return 9;
    if(!gates.remove() || gates.installed())return 10;
    for(const auto& gate:recovery::gates) if(memcmp(fixture+gate.rva,gate.bytes,6))return 11;
    VirtualFree(fixture,0,MEM_RELEASE);
    printf("PASS: %u CPU branch cases; register and flags preservation; signature rejection; manager isolation; exact removal. No game process used.\n",cases);
    return 0;
}
