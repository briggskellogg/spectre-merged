// Offline harness for aimtrace.h. Not part of the bridge. It builds a fake of the few
// structures the diagnostic reads (offsets as in the header), a reserved "image" with two
// tiny routines at the game's RVAs, runs some frames and checks the rows and the restore.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <math.h>
static const char* root="";
static char rootBuffer[MAX_PATH];
static uintptr_t base;
static unsigned logLines=0;
static void log(const char* format,...){va_list a;va_start(a,format);printf("  log: ");vprintf(format,a);va_end(a);printf("\n");logLines++;}
static uintptr_t liveObjects[8];static unsigned liveCount=0;
static bool liveObject(uintptr_t object,unsigned index){return object&&index<liveCount&&liveObjects[index]==object&&*reinterpret_cast<unsigned*>(object+8)==index;}
#include "aimtrace.h"
static int failures=0;
#define CHECK(c) do{if(!(c)){printf("FAILED line %d: %s\n",__LINE__,#c);failures++;}}while(0)
template<class T> static T& at(uintptr_t p,size_t o){return *reinterpret_cast<T*>(p+o);}
static uintptr_t block(size_t n){return reinterpret_cast<uintptr_t>(calloc(1,n));}
int main(int argc,char** argv){
 if(argc<2){printf("usage: test-aimtrace <root folder with trailing slash>\n");return 2;}
 snprintf(rootBuffer,sizeof(rootBuffer),"%s",argv[1]);root=rootBuffer;
 // A reserved range standing in for the image; only the pages used are committed.
 base=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,0x7700000,MEM_RESERVE,PAGE_NOACCESS));
 CHECK(base!=0);
 unsigned char* code=static_cast<unsigned char*>(VirtualAlloc(reinterpret_cast<void*>(base+0x3454000),0x2000,MEM_COMMIT,PAGE_EXECUTE_READWRITE));
 uintptr_t* tablePage=static_cast<uintptr_t*>(VirtualAlloc(reinterpret_cast<void*>(base+0x76b3000),0x2000,MEM_COMMIT,PAGE_READWRITE));
 CHECK(code&&tablePage);
 // Stand-in for 0x3454df0: [rcx+0xfc] = [rcx+0x200]   (the "holder" value kept in the fake at interface+0x200)
 const unsigned char stepStart[]={0xf3,0x0f,0x10,0x81,0x00,0x02,0x00,0x00,0xf3,0x0f,0x11,0x81,0xfc,0x00,0x00,0x00,0xc3};
 // Stand-in for 0x34557f0: [rcx+0xfc] = [rcx+0x204] (the "copy" value); [rcx+0x208] = fifth argument; [rcx+0x20c] = xmm3
 const unsigned char interpolate[]={0xf3,0x0f,0x10,0x81,0x04,0x02,0x00,0x00,0xf3,0x0f,0x11,0x81,0xfc,0x00,0x00,0x00,
  0x8b,0x44,0x24,0x28,0x89,0x81,0x08,0x02,0x00,0x00,0xf3,0x0f,0x11,0x99,0x0c,0x02,0x00,0x00,0xc3};
 memcpy(reinterpret_cast<void*>(base+AimTraceStepStartRva),stepStart,sizeof(stepStart));
 memcpy(reinterpret_cast<void*>(base+AimTraceInterpolateRva),interpolate,sizeof(interpolate));
 uintptr_t* table=reinterpret_cast<uintptr_t*>(base+AimTraceTableRva);
 for(int i=-1;i<40;i++)table[i]=0x1111000+i;
 table[0x30/8]=base+AimTraceStepStartRva;table[0x40/8]=base+AimTraceInterpolateRva;
 uintptr_t manager=block(0x1000),pawn=block(0x1000),view=block(0x400),holder=block(0x200),copy=block(0x200),gate=block(0x100),
  history=block(0x2400),group=block(0x200),holderValues=block(0x20),copyValues=block(0x20);
 uintptr_t entries[3];int numbers[3]={41,42,43};for(int i=0;i<3;i++)entries[i]=reinterpret_cast<uintptr_t>(&numbers[i]);
 liveObjects[0]=pawn;liveObjects[1]=view;liveCount=2;at<unsigned>(pawn,8)=0;at<unsigned>(view,8)=1;
 at<uintptr_t>(pawn,0x520)=view;at<uintptr_t>(pawn,0xc10)=gate;at<unsigned char>(gate,0x31)=1;at<unsigned char>(gate,0x32)=0;
 at<uintptr_t>(view,0xb8)=base+AimTraceTableRva;at<uintptr_t>(view,0xe8)=holder;
 at<unsigned char>(holder,0x31)=1;at<unsigned char>(holder,0x32)=0;at<uintptr_t>(holder,0x38)=copy;at<uintptr_t>(holder,0x78)=history;
 at<uintptr_t>(holder,0x118)=holderValues;at<uintptr_t>(copy,0x118)=copyValues;
 at<uintptr_t>(history,0x158)=group;at<uintptr_t>(history,0x1e0)=reinterpret_cast<uintptr_t>(entries);at<int>(history,0x1e8)=3;
 at<int>(history,0x1a4c)=43;at<int>(history,0x1a50)=43;at<unsigned>(history,0x220c)=0x00010101;
 at<unsigned char>(group,0xb8)=1;at<unsigned char>(group,0xb9)=0;at<uintptr_t>(group,0x128)=history;
 at<float>(manager,0x1c8)=1.0f/60;at<unsigned char>(manager,0xb80)=1;
 const uintptr_t iface=view+0xb8;
 CHECK(!startAimTrace(pawn+1," 5"));                    // not a live body
 CHECK(startAimTrace(pawn," 6 calls"));
 CHECK(aimTraceHooked&&at<uintptr_t>(view,0xb8)==reinterpret_cast<uintptr_t>(aimTraceTable+1));
 CHECK(!startAimTrace(pawn," 6"));                      // already running
 // Six rendered frames; a simulation step on the second and the fifth.
 for(int f=0;f<6;f++){
  const bool step=(f==1||f==4);
  at<float>(holderValues,8)=0.30f+0.02f*f;at<float>(copyValues,8)=0.20f+0.02f*f;
  at<float>(iface,0x200)=at<float>(holderValues,8);at<float>(iface,0x204)=at<float>(copyValues,8);
  if(step)at<int>(manager,0x1e0)=at<int>(manager,0x1e0)+1;
  at<float>(manager,0x2a8)=1.0f/240;at<float>(manager,0x1cc)=0.001f*f;at<float>(manager,0x1d8)=0.001f*f;
  uintptr_t* live=at<uintptr_t*>(view,0xb8);
  if(step)reinterpret_cast<void(__fastcall*)(uintptr_t,int,bool)>(live[0x30/8])(iface,at<int>(manager,0x1e0),false);
  reinterpret_cast<void(__fastcall*)(uintptr_t,float,float,float,int)>(live[0x40/8])(iface,1.0f/240,0.001f*f,0.25f*(f%4),at<int>(manager,0x1e0));
  CHECK(at<int>(iface,0x208)==at<int>(manager,0x1e0));   // fifth argument reached the routine
  CHECK(fabsf(at<float>(iface,0x20c)-0.25f*(f%4))<1e-6f); // fourth argument reached the routine
  at<float>(view,0x1b8)=0.5f;
  aimTraceSample(manager,1.0f/240,0);
 }
 CHECK(!aimTraceWanted&&!aimTraceHooked&&aimTraceCount==6);
 CHECK(at<uintptr_t>(view,0xb8)==base+AimTraceTableRva);     // put back
 const AimTraceRow& a=aimTraceRows[1];const AimTraceRow& b=aimTraceRows[2];
 CHECK(a.stepStartCalls==1&&a.interpolateCalls==1&&b.stepStartCalls==0&&b.interpolateCalls==1);
 CHECK(fabsf(a.stepStartStored-0.32f)<1e-6f&&fabsf(a.interpolateOldX-0.32f)<1e-6f); // the routine saw the step-start value as "previous"
 CHECK(fabsf(b.interpolateOldX-0.22f)<1e-6f&&fabsf(b.x-0.24f)<1e-6f);
 CHECK(a.simulationFrame==1&&a.historyNewest==43&&a.historyOldest==41&&a.historyCount==3&&a.groupOwnsHistory==1);
 CHECK(a.holderAuthority==1&&a.holderLocal==0&&a.gatePresent==1&&a.gateLocal==0&&a.copyPresent==1&&a.groupB8==1&&a.groupB9==0);
 CHECK(fabsf(a.holderProgress-0.32f)<1e-6f&&fabsf(a.copyProgress-0.22f)<1e-6f&&a.fault==0);
 // Keep the six-row file for the reader; later cases write to a second root.
 char second[MAX_PATH];snprintf(second,sizeof(second),"%ssecond/",argv[1]);root=second;
 // Reads only, no counting; a body that disappears ends the trace and still writes the file.
 CHECK(startAimTrace(pawn,""));CHECK(aimTraceWanted==600&&!aimTraceHooked);
 aimTraceSample(manager,1.0f/240,0);
 CHECK(aimTraceRows[0].stepStartCalls==-1&&aimTraceCount==1);
 liveCount=1;aimTraceSample(manager,1.0f/240,0);
 CHECK(!aimTraceWanted&&aimTraceCount==1);
 // An unreadable manager is a fault bit, not a crash.
#ifndef SKIP_FAULT
 liveCount=2;CHECK(startAimTrace(pawn," 1"));aimTraceSample(base+0x1000,1.0f/240,0);
 CHECK(aimTraceRows[0].fault==1&&!aimTraceWanted);
#endif
 liveCount=2;
 // Counting is refused when the table is not the one expected; the pointer is left alone.
 at<uintptr_t>(view,0xb8)=base+AimTraceTableRva+8;CHECK(startAimTrace(pawn," 3 calls"));CHECK(!aimTraceHooked);aimTraceAbort();
 CHECK(at<uintptr_t>(view,0xb8)==base+AimTraceTableRva+8);
 printf(failures?"FAILED %d checks\n":"all checks passed\n",failures);
 return failures?1:0;
}
