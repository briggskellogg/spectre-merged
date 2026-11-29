// Offline check of v62's stack record in the flight recorder (tools/LocalBlackBox.h,
// SPECTRE_PRESENTATION_BUILD==62; v63 does not compile it). Not part of the bridge; it never opens, loads or
// attaches to the game. This program stands in for the game image: the recorder is
// told that this executable is the image, so an access violation in it is "inside
// the game image" and gets its return addresses recorded.
//
// usage: blackbox-stack-harness <scratch root, ending in a slash; it must hold logs/>
// It writes <root>logs/blackbox.bin, then reads it back and prints PASS or FAILED.
// Decode the same file with tools/pending/bridge-v62/read-blackbox-stacks.py.
// build (from the project root):
//   runtime\zig\zig-windows-x86_64-0.13.0\zig.exe cc -x c++ -O2 -fms-extensions -fno-exceptions -Wall
//     -o <scratch>\blackbox-stack-harness.exe tools\tests\blackbox-stack-harness.cpp
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <stdarg.h>
#include <string.h>
#define SPECTRE_PRESENTATION_BUILD 62
// The recorder's other functions are not called here.
#pragma clang diagnostic ignored "-Wunused-function"
#include "../LocalBlackBox.h"
static int failures=0;static unsigned checks=0;
#define CHECK(c) do{checks++;if(!(c)){printf("FAILED line %d: %s\n",__LINE__,#c);failures++;}}while(0)
static volatile uintptr_t sink=0;
// Three frames of this "image", the last one reading address 0x158.
__declspec(noinline) static void faultInner(uintptr_t at){sink=*reinterpret_cast<volatile uintptr_t*>(at);}
__declspec(noinline) static void faultMiddle(uintptr_t at){faultInner(at);sink++;}
__declspec(noinline) static void faultOuter(uintptr_t at){faultMiddle(at);sink++;}
__declspec(noinline) static bool faultCaught(uintptr_t at){
 __try{faultOuter(at);return false;}__except(GetExceptionCode()==EXCEPTION_ACCESS_VIOLATION?EXCEPTION_EXECUTE_HANDLER:EXCEPTION_CONTINUE_SEARCH){return true;}
}
// Inside `function`: by its unwind entry, or for a leaf without one (faultInner),
// within its first 64 bytes.
static bool within(uint64_t address,const void* function){
 const uint64_t start=reinterpret_cast<uint64_t>(function);
 DWORD64 imageBase=0;PRUNTIME_FUNCTION f=RtlLookupFunctionEntry(start,&imageBase,nullptr);
 if(!f)return address>=start&&address<start+64;
 return address>=imageBase+f->BeginAddress&&address<imageBase+f->EndAddress;
}
int main(int argc,char** argv){
 if(argc<2){printf("usage: blackbox-stack-harness <root/>\n");return 2;}
 const uintptr_t image=reinterpret_cast<uintptr_t>(GetModuleHandleW(nullptr));
 CHECK(blackBoxOpen(argv[1],image));
 if(!blackBox){printf("FAILED: the recorder could not be opened under %s\n",argv[1]);return 1;}
 CHECK(!memcmp(blackBox->stackMagic,"SMSTK1",7)&&blackBox->stackNext==0);
 printf("S1. an access violation inside the image: the fault and up to 12 return addresses\n");
 CHECK(faultCaught(0x158));
 CHECK(blackBox->stackNext==1&&blackBox->stackSkipped==0);
 const BlackBoxStack& s=blackBox->stacks[0];
 CHECK(s.thread==GetCurrentThreadId()&&within(s.address,reinterpret_cast<const void*>(faultInner)));
 CHECK(s.frames>=4&&s.frames<=12);
 CHECK(within(s.returns[0],reinterpret_cast<const void*>(faultMiddle)));
 CHECK(within(s.returns[1],reinterpret_cast<const void*>(faultOuter)));
 CHECK(within(s.returns[2],reinterpret_cast<const void*>(faultCaught)));
 CHECK(within(s.returns[3],reinterpret_cast<const void*>(main)));
 for(unsigned i=0;i<s.frames;i++)printf("  return %u: image+%#llx\n",i,(unsigned long long)(s.returns[i]-image));
 // The exception ring still has it, as before.
 const BlackBoxException& e=blackBox->exceptions[(blackBox->exceptionNext-1)%128];
 CHECK(e.code==0xC0000005&&e.address==s.address&&e.info1==0x158);
 printf("S2. an access violation outside the image: recorded as before, no stack\n");
 blackBox->imageBase=image+0x10000000ull;   // this program is no longer "the image"
 CHECK(faultCaught(0x160));
 CHECK(blackBox->stackNext==1);
 blackBox->imageBase=image;
 printf("S3. a second fault inside: the next ring entry\n");
 CHECK(faultCaught(0x168)&&blackBox->stackNext==2&&blackBox->stacks[1].frames>=4);
 FlushViewOfFile(blackBox,sizeof(BlackBox));
 if(failures){printf("FAILED: %d of %u checks\n",failures,checks);return 1;}
 printf("PASS: %u flight-recorder stack checks (this program stood in for the game image)\n",checks);
 return 0;
}
