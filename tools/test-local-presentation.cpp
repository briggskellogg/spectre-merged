#include "LocalPresentationGate.h"
#include <stdio.h>
int main(){
    const size_t size=0x3400000;
    auto mem=static_cast<unsigned char*>(VirtualAlloc(nullptr,size,MEM_RESERVE|MEM_COMMIT,PAGE_READWRITE));
    if(!mem)return 1;
    const unsigned char original[]={0x80,0xbe,0x29,0xff,0xff,0xff,0,0x0f,0x85,0x10,0x01,0,0};
    auto site=mem+LocalPresentationGate::rva-7;
    memcpy(site,original,sizeof(original));
    LocalPresentationGate gate;
    site[2]^=1;
    if(gate.install(reinterpret_cast<uintptr_t>(mem)))return 2;
    site[2]^=1;
    if(!gate.install(reinterpret_cast<uintptr_t>(mem))||!gate.installed())return 3;
    if(!gate.install(reinterpret_cast<uintptr_t>(mem)))return 4;
    if(gate.install(reinterpret_cast<uintptr_t>(mem)+1))return 5;
    if(memcmp(site,original,7)||site[7]!=0x90||site[12]!=0x90)return 6;
    site[7]=0xcc;
    if(gate.remove())return 7;
    site[7]=0x90;
    if(!gate.remove()||memcmp(site,original,sizeof(original))||gate.installed())return 8;
    VirtualFree(mem,0,MEM_RELEASE);
    puts("PASS: presentation signature guard, idempotence, identity, tamper refusal and exact restoration.");
    return 0;
}
