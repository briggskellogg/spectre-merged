#pragma once
#include <windows.h>
#include <stdint.h>
#include <string.h>

// Build 173322: USpectreStateMachine::Interpolate (interface = object+0x108).
// The client binary skips all original native/JS cosmetic interpolation when
// the state owns authority (+0x31). A standalone range needs both halves.
// Only removes that skip; the original active/deactivated checks remain intact.
// Install on the game thread outside a tick, only for standalone local practice;
// remove before travel. Does not implement or alter any physics calculations.
class LocalPresentationGate {
    uintptr_t image=0;
    bool active=false;
    static bool write(uintptr_t address,const unsigned char* bytes) {
        DWORD previous=0,ignored=0;
        if(!VirtualProtect(reinterpret_cast<void*>(address),6,PAGE_EXECUTE_READWRITE,&previous))return false;
        memcpy(reinterpret_cast<void*>(address),bytes,6);
        FlushInstructionCache(GetCurrentProcess(),reinterpret_cast<void*>(address),6);
        return VirtualProtect(reinterpret_cast<void*>(address),6,previous,&ignored)!=0;
    }
public:
    static constexpr uintptr_t rva=0x339502e;
    bool installed() const{return active;}
    bool install(uintptr_t base) {
        if(active)return base==image;
        const unsigned char expected[]={0x80,0xbe,0x29,0xff,0xff,0xff,0,0x0f,0x85,0x10,0x01,0,0};
        if(!base||memcmp(reinterpret_cast<void*>(base+rva-7),expected,sizeof(expected)))return false;
        const unsigned char nops[]={0x90,0x90,0x90,0x90,0x90,0x90};
        if(!write(base+rva,nops))return false;
        image=base;active=true;return true;
    }
    bool remove() {
        if(!active)return true;
#if SPECTRE_PRESENTATION_BUILD>=63
        // Nothing calls install() in this source (since v21), so nothing can be
        // active; from v63 the writing part of remove() is not compiled either.
        return false;
#else
        const unsigned char nops[]={0x90,0x90,0x90,0x90,0x90,0x90};
        const unsigned char original[]={0x0f,0x85,0x10,0x01,0,0};
        if(memcmp(reinterpret_cast<void*>(image+rva),nops,6))return false;
        if(!write(image+rva,original))return false;
        active=false;image=0;return true;
#endif
    }
};
