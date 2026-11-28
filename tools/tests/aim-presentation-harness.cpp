// Offline harness for tools/LocalAimPresentation.h and tools/LocalAimTrace.h (v60).
// Not part of the bridge. It never opens, loads or attaches to the game.
//
// usage: aim-presentation-harness <runtime/client-image.bin> <scratch folder with trailing slash>
//
// A reserved range stands in for the image. Committed in it, from the saved image
// file: the 0xeb bytes of the view-state component's step-start routine
// (image+0x3454df0), the first 0x1f bytes and the nine-byte return of the two class
// getters it calls (0x36d0d90, 0x381d610: "return the cached class when there is
// one"), and the 21 entries of the interface table at 0x76b3d28 rebased to the
// reserved range. Everything else is a fake: classes, bodies, components, state
// holders, copies, weapons, a player state, a fixed-tick manager, and a stand-in
// for the per-frame routine (0x34557f0).
//
// Unlike tools/test-weapon-native-copies.cpp this harness RUNS the 0xeb bytes, the
// original and the bridge's copy, against those fakes, to see what each stores.
// The unwind record is synthetic; the real one is only checked in the game.
#include <windows.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <math.h>
#include "../LocalNativeCopy.h"
static const char* root="";
static char rootBuffer[MAX_PATH];
static uintptr_t base;
static char logText[1<<16];static size_t logUsed=0;static unsigned logLines=0;
static void log(const char* format,...){
 char line[512];va_list a;va_start(a,format);vsnprintf(line,sizeof(line),format,a);va_end(a);
 printf("  log: %s\n",line);logLines++;
 const size_t n=strlen(line);if(logUsed+n+2<sizeof(logText)){memcpy(logText+logUsed,line,n);logUsed+=n;logText[logUsed++]='\n';logText[logUsed]=0;}
}
static unsigned logged(const char* text){unsigned n=0;for(const char* p=logText;(p=strstr(p,text));p+=strlen(text))n++;return n;}
static uintptr_t liveObjects[64];static unsigned liveCount=0;
static bool liveObject(uintptr_t object,unsigned index){return object&&index<liveCount&&liveObjects[index]==object&&*reinterpret_cast<unsigned*>(object+8)==index;}
struct LocalStateBinding{uintptr_t object;unsigned index;};
static LocalStateBinding localWeaponBindings[256]={};
static unsigned localWeaponBindingCount=0;
#include "../LocalAimPresentation.h"
#include "../LocalAimTrace.h"
static int failures=0;static unsigned checks=0;
#define CHECK(c) do{checks++;if(!(c)){printf("FAILED line %d: %s\n",__LINE__,#c);failures++;}}while(0)
template<class T> static T& at(uintptr_t p,size_t o){return *reinterpret_cast<T*>(p+o);}
static uintptr_t block(size_t n){return reinterpret_cast<uintptr_t>(calloc(1,n));}
static uintptr_t object(size_t n){const uintptr_t o=block(n);at<unsigned>(o,8)=liveCount;liveObjects[liveCount++]=o;return o;}
static void kill(uintptr_t o){liveObjects[at<unsigned>(o,8)]=0;}
// A class as the routine tests it (0x3454e0f..2f): [class+0x40] depth, [class+0x38] the chain, chain[depth] = class+0x38.
static uintptr_t makeClass(uintptr_t parent){
 const uintptr_t c=block(0x100);const int depth=parent?at<int>(parent,0x40)+1:0;
 uintptr_t* chain=static_cast<uintptr_t*>(calloc(depth+1,sizeof(uintptr_t)));
 for(int i=0;i<depth;i++)chain[i]=at<uintptr_t*>(parent,0x38)[i];
 chain[depth]=c+0x38;at<uintptr_t*>(c,0x38)=chain;at<int>(c,0x40)=depth;return c;
}
struct Body{uintptr_t pawn,view,holder,copy,holderValues,copyValues,history,group,gate,avatar,weapon;};
static uintptr_t pawnClass,copyClass,otherClass,gameTable;
static Body makeBody(uintptr_t state,bool throughAvatar){
 Body b={};
 b.pawn=object(0x1000);b.view=object(0x400);b.holder=block(0x200);b.copy=block(0x200);b.holderValues=block(0x20);b.copyValues=block(0x20);
 b.history=block(0x2400);b.group=block(0x200);b.gate=block(0x100);b.avatar=block(0x200);b.weapon=object(0x400);
 at<uintptr_t>(b.pawn,0x18)=makeClass(pawnClass);               // a class derived from the one the routine asks for
 at<uintptr_t>(b.pawn,0x520)=b.view;at<uintptr_t>(b.pawn,0xc50)=b.avatar;
 if(throughAvatar)at<uintptr_t>(b.avatar,0x100)=state;else{at<uintptr_t>(b.pawn,0x2c8)=state;at<uintptr_t>(b.avatar,0x100)=state;}
 at<uintptr_t>(b.view,0xa8)=b.pawn;at<uintptr_t>(b.view,0xb8)=gameTable;at<uintptr_t>(b.view,0xe8)=b.holder;
 at<unsigned char>(b.holder,0x31)=1;at<unsigned char>(b.holder,0x32)=0;                      // standalone: authority, not local
 at<uintptr_t>(b.holder,0x38)=b.copy;at<uintptr_t>(b.holder,0x78)=b.history;at<uintptr_t>(b.holder,0x118)=b.holderValues;
 at<uintptr_t>(b.copy,0x18)=copyClass;at<uintptr_t>(b.copy,0x118)=b.copyValues;
 at<uintptr_t>(b.history,0x158)=b.group;at<unsigned char>(b.group,0xb8)=1;at<unsigned char>(b.group,0xb9)=0;at<uintptr_t>(b.group,0x128)=b.history;
 at<uintptr_t>(b.weapon,0x370)=b.pawn;at<uintptr_t>(b.weapon,0x368)=b.avatar;
 at<float>(b.holderValues,8)=0.80f;at<float>(b.copyValues,8)=0.30f;
 return b;
}
using StepStartFn=void(__fastcall*)(uintptr_t,int,bool);
using InterpolateFn=void(__fastcall*)(uintptr_t,float,float,float,int);
// As the manager calls slot +0x30: through the table the component has now.
static float stepStart(const Body& b,int frame){
 const uintptr_t iface=b.view+0xb8;at<float>(iface,0xfc)=9.0f;at<float>(iface,0x104)=9.0f;
 reinterpret_cast<StepStartFn>(at<uintptr_t*>(b.view,0xb8)[0x30/8])(iface,frame,false);
 return at<float>(iface,0xfc);
}
static bool readInto(FILE* file,long rva,size_t size){
 return fseek(file,rva,SEEK_SET)==0&&fread(reinterpret_cast<void*>(base+rva),1,size,file)==size;
}
static void bind(const Body& b){localWeaponBindings[localWeaponBindingCount++]={b.weapon,at<unsigned>(b.weapon,8)};}
int main(int argc,char** argv){
 if(argc<3){printf("usage: aim-presentation-harness <runtime/client-image.bin> <scratch folder with trailing slash>\n");return 2;}
 snprintf(rootBuffer,sizeof(rootBuffer),"%s",argv[2]);root=rootBuffer;
 char path[MAX_PATH];
 snprintf(path,sizeof(path),"%sruntime",root);CreateDirectoryA(path,nullptr);
 snprintf(path,sizeof(path),"%slogs",root);CreateDirectoryA(path,nullptr);
 char choicePath[MAX_PATH];snprintf(choicePath,sizeof(choicePath),"%sruntime/aim-presentation.txt",root);DeleteFileA(choicePath);
 FILE* image=fopen(argv[1],"rb");
 if(!image){printf("FAILED: %s could not be opened\n",argv[1]);return 2;}
 base=reinterpret_cast<uintptr_t>(VirtualAlloc(nullptr,0x96ae000,MEM_RESERVE,PAGE_READWRITE));
 CHECK(base!=0);
 const auto commit=[](uintptr_t rva,size_t size,DWORD protect){return VirtualAlloc(reinterpret_cast<void*>(base+(rva&~uintptr_t(4095))),size,MEM_COMMIT,protect)!=nullptr;};
 CHECK(commit(0,0x1000,PAGE_READWRITE));
 CHECK(commit(0x3454000,0x2000,PAGE_EXECUTE_READWRITE)&&commit(0x36d0000,0x2000,PAGE_EXECUTE_READWRITE)&&commit(0x381d000,0x2000,PAGE_EXECUTE_READWRITE));
 CHECK(commit(0x76b3000,0x1000,PAGE_READWRITE)&&commit(0x8e54000,0x1000,PAGE_READWRITE)&&commit(0x8e59000,0x1000,PAGE_READWRITE));
 CHECK(readInto(image,0x3454df0,0xeb));
 CHECK(readInto(image,0x36d0d90,0x1f)&&readInto(image,0x36d18e3,9)&&readInto(image,0x381d610,0x1f)&&readInto(image,0x381e149,9));
 // Both getters: mov rax,[rip+x]; test rax,rax; jne <add rsp,0xf0; pop rbp; ret>. Nothing else of them is committed.
 const unsigned char tail[]={0x48,0x81,0xc4,0xf0,0,0,0,0x5d,0xc3};
 CHECK(!memcmp(reinterpret_cast<void*>(base+0x36d18e3),tail,9)&&!memcmp(reinterpret_cast<void*>(base+0x381e149),tail,9));
 CHECK(at<unsigned char>(base,0x36d0d9f)==0x48&&at<unsigned char>(base,0x36d0da0)==0x8b&&at<unsigned char>(base,0x36d0da1)==0x05);
 CHECK(0x36d0da6+at<int>(base,0x36d0da2)==0x8e54d20&&0x381d626+at<int>(base,0x381d622)==static_cast<int>(AimCopyClassRva));
 CHECK(0x36d0daf+at<int>(base,0x36d0dab)==0x36d18e3&&0x381d62f+at<int>(base,0x381d62b)==0x381e149);
 // The table, rebased from the saved image (its own base is in its header).
 unsigned peOffset=0;uint64_t imageBase=0,saved[1+LocalAimViewTableSlots]={};
 CHECK(fseek(image,0x3c,SEEK_SET)==0&&fread(&peOffset,4,1,image)==1&&fseek(image,peOffset+0x30,SEEK_SET)==0&&fread(&imageBase,8,1,image)==1);
 CHECK(fseek(image,AimViewTableRva-8,SEEK_SET)==0&&fread(saved,8,1+LocalAimViewTableSlots,image)==1+LocalAimViewTableSlots);
 fclose(image);
 uintptr_t* table=reinterpret_cast<uintptr_t*>(base+AimViewTableRva);gameTable=base+AimViewTableRva;
 for(unsigned i=0;i<1+LocalAimViewTableSlots;i++)table[static_cast<int>(i)-1]=static_cast<uintptr_t>(saved[i]-imageBase)+base;
 CHECK(LocalAimViewTableSlots==20&&table[0x30/8]==base+AimStepStartRva&&table[0x40/8]==base+AimInterpolateRva);
 uintptr_t gameTableBefore[1+LocalAimViewTableSlots];memcpy(gameTableBefore,table-1,sizeof(gameTableBefore));
 // Stand-in for 0x34557f0: [rcx+0xfc] = [rcx+0x204]; [rcx+0x208] = fifth argument; [rcx+0x20c] = xmm3
 const unsigned char interpolate[]={0xf3,0x0f,0x10,0x81,0x04,0x02,0x00,0x00,0xf3,0x0f,0x11,0x81,0xfc,0x00,0x00,0x00,
  0x8b,0x44,0x24,0x28,0x89,0x81,0x08,0x02,0x00,0x00,0xf3,0x0f,0x11,0x99,0x0c,0x02,0x00,0x00,0xc3};
 memcpy(reinterpret_cast<void*>(base+AimInterpolateRva),interpolate,sizeof(interpolate));
 at<unsigned char>(base,0x800)=1;                                // synthetic unwind record, version 1
 RUNTIME_FUNCTION entries[1]={{static_cast<DWORD>(AimStepStartRva),static_cast<DWORD>(AimStepStartRva+0xeb),0x800}};
 CHECK(RtlAddFunctionTable(entries,1,base));
 unsigned char originalBytes[0xeb];memcpy(originalBytes,reinterpret_cast<void*>(base+AimStepStartRva),0xeb);
 CHECK(originalBytes[0x69]==0x75&&originalBytes[0x6a]==0x4e);

 pawnClass=makeClass(makeClass(0));copyClass=makeClass(makeClass(0));otherClass=makeClass(makeClass(0));
 at<uintptr_t>(base,0x8e54d20)=pawnClass;at<uintptr_t>(base,AimCopyClassRva)=copyClass;
 const uintptr_t state=object(0x400),otherState=object(0x400),manager=block(0x1000);
 at<float>(manager,0x1c8)=1.0f/62.5f;at<unsigned char>(manager,0xb80)=1;
 Body a=makeBody(state,false);     // the controlled body: pawn+0x2c8 is the local player state
 Body b=makeBody(state,true);      // the other body: only its avatar (pawn+0xc50, +0x100) names the player state
 Body dummy=makeBody(otherState,false);
 const uintptr_t gameT=base+AimViewTableRva;
 const auto fixT=reinterpret_cast<uintptr_t>(aimPresentationTable+1);

 printf("1. runtime/aim-presentation.txt says original\n");
 {FILE* f=fopen(choicePath,"w");CHECK(f!=nullptr);if(f){fputs("original\n",f);fclose(f);}}
 bind(a);bind(b);bind(dummy);
 configureAimPresentation(a.pawn);
 CHECK(!aimPresentationWanted&&refreshAimPresentation(a.pawn)==0&&aimPresentationViewCount==0);
 CHECK(at<uintptr_t>(a.view,0xb8)==gameT&&at<uintptr_t>(b.view,0xb8)==gameT&&at<uintptr_t>(dummy.view,0xb8)==gameT);
 CHECK(!localAimStepStartCopy.rawAddress());                    // nothing was even copied
 CHECK(logged("Aim presentation: original step-start routine kept (runtime/aim-presentation.txt)")==1);
 CHECK(stepStart(a,1)==0.80f);                                  // the game's routine: the holder's own progress
 DeleteFileA(choicePath);localWeaponBindingCount=0;

 printf("2. range setup: 'localpresentation' with the controlled body, then the weapons\n");
 configureAimPresentation(a.pawn);
 CHECK(aimPresentationWanted&&at<uintptr_t>(a.view,0xb8)==fixT&&at<uintptr_t>(b.view,0xb8)==gameT&&at<uintptr_t>(dummy.view,0xb8)==gameT);
 CHECK(logged("Aim presentation: step-start copy installed components=1")==1);
 bind(a);bind(b);bind(dummy);
 CHECK(refreshAimPresentation(a.pawn)==2);
 CHECK(at<uintptr_t>(a.view,0xb8)==fixT&&at<uintptr_t>(b.view,0xb8)==fixT);     // two components
 CHECK(at<uintptr_t>(dummy.view,0xb8)==gameT);                                   // and not the third
 CHECK(logged("Aim presentation: step-start copy installed components=2")==1);
 const unsigned linesAfterInstall=logLines;
 CHECK(refreshAimPresentation(0)==2&&refreshAimPresentation(a.pawn)==2&&logLines==linesAfterInstall);   // no change, no line
 const uintptr_t copyAddress=localAimStepStartCopy.address();
 CHECK(copyAddress&&copyAddress!=base+AimStepStartRva);
 for(unsigned i=0;i<1+LocalAimViewTableSlots;i++){
  if(i==1+0x30/8)CHECK(aimPresentationTable[i]==copyAddress);     // slot +0x30 replaced
  else CHECK(aimPresentationTable[i]==gameTableBefore[i]);         // every other slot, and the entry before the table, unchanged
 }
 CHECK(!memcmp(table-1,gameTableBefore,sizeof(gameTableBefore)));  // the game's table itself untouched
 CHECK(!memcmp(reinterpret_cast<void*>(base+AimStepStartRva),originalBytes,0xeb));
 CHECK(at<unsigned char>(copyAddress,0x69)==0x90&&at<unsigned char>(copyAddress,0x6a)==0x90);

 printf("3. what each routine stores\n");
 CHECK(stepStart(a,2)==0.30f&&stepStart(b,2)==0.30f);            // the copy: the presentation copy's value
 CHECK(fabsf(at<float>(a.view+0xb8,0x104)-0.30f*0.30f*0.30f*0.30f)<1e-7f);
 CHECK(stepStart(dummy,2)==0.80f);                               // the dummy keeps the game's routine
 {
  // All combinations of the conditions the routine tests. The copy must store exactly
  // what the game's routine stores for a holder without authority, and nothing else.
  Body x=makeBody(otherState,false);const uintptr_t iface=x.view+0xb8;unsigned combinations=0,same=0,changed=0;
  const auto run=[&](uintptr_t routine,float& fc,float& f104){at<float>(iface,0xfc)=9.0f;at<float>(iface,0x104)=7.0f;
   reinterpret_cast<StepStartFn>(routine)(iface,5,false);fc=at<float>(iface,0xfc);f104=at<float>(iface,0x104);};
  for(int gate=0;gate<3;gate++)for(int holderLocal=0;holderLocal<2;holderLocal++)for(int authority=0;authority<2;authority++)
  for(int b9=0;b9<2;b9++)for(int copy=0;copy<2;copy++)for(int group=0;group<3;group++){
   at<uintptr_t>(x.pawn,0xc10)=gate?x.gate:0;at<unsigned char>(x.gate,0x32)=gate==2;
   at<unsigned char>(x.holder,0x32)=holderLocal;at<unsigned char>(x.group,0xb9)=b9;at<uintptr_t>(x.holder,0x38)=copy?x.copy:0;
   at<uintptr_t>(x.holder,0x78)=group?x.history:0;at<uintptr_t>(x.history,0x158)=group==2?x.group:0;
   float gameFc,game104,clientFc,client104,copyFc,copy104;
   at<unsigned char>(x.holder,0x31)=authority;run(base+AimStepStartRva,gameFc,game104);run(copyAddress,copyFc,copy104);
   at<unsigned char>(x.holder,0x31)=0;run(base+AimStepStartRva,clientFc,client104);
   combinations++;
   if(copyFc==clientFc&&copy104==client104)same++;
   if(copyFc!=gameFc){changed++;CHECK(authority&&!holderLocal&&gate!=2&&copy&&!(group==2&&b9)&&gameFc==0.80f&&copyFc==0.30f);}
   if(gate==2)CHECK(copyFc==9.0f&&copy104==7.0f);               // a local gate holder: nothing written, by either
  }
  CHECK(combinations==144&&same==144);
  CHECK(changed==10);                                            // authority, not local, a copy, group +0xb9 clear
  printf("   %u combinations: the copy stored what the game's routine stores without authority in %u; it differed from the game's routine with the given authority in %u\n",combinations,same,changed);
 }

 printf("4. aimpresentation off / on\n");
 CHECK(setAimPresentation(false,a.pawn));
 CHECK(at<uintptr_t>(a.view,0xb8)==gameT&&at<uintptr_t>(b.view,0xb8)==gameT&&at<uintptr_t>(dummy.view,0xb8)==gameT);   // removal restores the game's pointer
 CHECK(logged("Aim presentation: step-start copy removed components=2 (command)")==1);
 CHECK(refreshAimPresentation(0)==0&&at<uintptr_t>(a.view,0xb8)==gameT);                                               // and the refresh leaves it off
 CHECK(stepStart(a,3)==0.80f);
 CHECK(setAimPresentation(true,a.pawn)&&at<uintptr_t>(a.view,0xb8)==fixT&&at<uintptr_t>(b.view,0xb8)==fixT&&at<uintptr_t>(dummy.view,0xb8)==gameT);
 CHECK(localAimStepStartCopy.address()==copyAddress&&stepStart(a,3)==0.30f);

 printf("5. the trace's call counting on top of the installed copy\n");
 const auto frame=[&](const Body& body,int number,bool step,float holderProgress,float copyProgress){
  const uintptr_t i=body.view+0xb8;
  at<float>(body.holderValues,8)=holderProgress;at<float>(body.copyValues,8)=copyProgress;at<float>(i,0x204)=copyProgress;
  if(step)at<int>(manager,0x1e0)=at<int>(manager,0x1e0)+1;
  uintptr_t* live=at<uintptr_t*>(body.view,0xb8);
  if(step)reinterpret_cast<StepStartFn>(live[0x30/8])(i,at<int>(manager,0x1e0),false);
  reinterpret_cast<InterpolateFn>(live[0x40/8])(i,1.0f/240,0.001f*number,0.25f*(number%4),at<int>(manager,0x1e0));
  CHECK(at<int>(i,0x208)==at<int>(manager,0x1e0));               // the fifth argument reached the routine
  CHECK(fabsf(at<float>(i,0x20c)-0.25f*(number%4))<1e-6f);       // and the fourth
  aimTraceSample(manager,1.0f/240,0);
 };
 CHECK(!startAimTrace(a.pawn+1," 5"));                           // not a live body
 CHECK(startAimTrace(a.pawn," 6 calls"));
 CHECK(aimTraceHooked&&at<uintptr_t>(a.view,0xb8)==reinterpret_cast<uintptr_t>(aimTraceTable+1));
 CHECK(aimTraceBelow==aimPresentationTable+1&&aimTraceBelowStepStart==copyAddress);
 for(unsigned i=0;i<1+LocalAimViewTableSlots;i++)if(i!=1+0x30/8&&i!=1+0x40/8)CHECK(aimTraceTable[i]==gameTableBefore[i]);
 CHECK(logged("stepStart=bridge copy (authority branch not taken)")==1);
 CHECK(!startAimTrace(a.pawn," 6"));                             // already running
 CHECK(refreshAimPresentation(0)==2&&at<uintptr_t>(a.view,0xb8)==reinterpret_cast<uintptr_t>(aimTraceTable+1));   // the refresh sees through it
 for(int f=0;f<6;f++)frame(a,f,f==1||f==4,0.50f+0.04f*f,0.40f+0.04f*f);
 CHECK(!aimTraceWanted&&!aimTraceHooked&&aimTraceCount==6);
 CHECK(at<uintptr_t>(a.view,0xb8)==fixT);                        // the copy's table is put back, not the game's
 CHECK(aimTraceRows[1].stepStartCalls==1&&aimTraceRows[1].interpolateCalls==1&&aimTraceRows[2].stepStartCalls==0&&aimTraceRows[2].interpolateCalls==1);
 CHECK(fabsf(aimTraceRows[1].stepStartStored-0.44f)<1e-6f&&fabsf(aimTraceRows[1].interpolateOldX-0.44f)<1e-6f);   // the copy's value, not the holder's 0.54
 CHECK(fabsf(aimTraceRows[1].holderProgress-0.54f)<1e-6f&&fabsf(aimTraceRows[1].copyProgress-0.44f)<1e-6f&&aimTraceRows[1].fault==0);
 CHECK(aimTraceRows[0].stepStartRoutine==1&&aimTraceRows[5].stepStartRoutine==1&&aimTraceRows[1].holderAuthority==1&&aimTraceRows[1].copyPresent==1);
 {FILE* f=fopen((snprintf(path,sizeof(path),"%slogs/aim-trace.tsv",root),path),"r");CHECK(f!=nullptr);
  if(f){char header[2048]={};fgets(header,sizeof(header),f);fclose(f);CHECK(strstr(header,"\tinterpolatePercent\tstepStartRoutine\n")!=nullptr);}}

 printf("6. the same trace on a component with the game's table (the dummy)\n");
 CHECK(startAimTrace(dummy.pawn," 3 calls")&&aimTraceHooked&&aimTraceBelow==reinterpret_cast<uintptr_t*>(gameT));
 CHECK(logged("stepStart=game's routine")==1);
 for(int f=0;f<3;f++)frame(dummy,f,f==1,0.60f,0.20f);
 CHECK(!aimTraceHooked&&at<uintptr_t>(dummy.view,0xb8)==gameT);
 CHECK(fabsf(aimTraceRows[1].stepStartStored-0.60f)<1e-6f&&aimTraceRows[1].stepStartRoutine==0);   // the knock's source: the holder's value

 printf("7. aimpresentation off and on while the counting is on top\n");
 CHECK(startAimTrace(a.pawn," 9 calls")&&aimTraceBelow==aimPresentationTable+1);
 frame(a,0,true,0.70f,0.10f);CHECK(fabsf(aimTraceRows[0].stepStartStored-0.10f)<1e-6f&&aimTraceRows[0].stepStartRoutine==1);
 CHECK(setAimPresentation(false,a.pawn));
 CHECK(at<uintptr_t>(a.view,0xb8)==reinterpret_cast<uintptr_t>(aimTraceTable+1)&&aimTraceBelow==reinterpret_cast<uintptr_t*>(gameT)&&at<uintptr_t>(b.view,0xb8)==gameT);
 frame(a,1,true,0.70f,0.10f);CHECK(fabsf(aimTraceRows[1].stepStartStored-0.70f)<1e-6f&&aimTraceRows[1].stepStartRoutine==0);
 CHECK(setAimPresentation(true,a.pawn)&&aimTraceBelow==aimPresentationTable+1&&at<uintptr_t>(b.view,0xb8)==fixT);
 frame(a,2,true,0.70f,0.10f);CHECK(fabsf(aimTraceRows[2].stepStartStored-0.10f)<1e-6f&&aimTraceRows[2].stepStartRoutine==1);
 CHECK(setAimPresentation(false,a.pawn));
 aimTraceAbort();
 CHECK(!aimTraceHooked&&at<uintptr_t>(a.view,0xb8)==gameT);     // what was underneath at the end is what comes back
 CHECK(setAimPresentation(true,a.pawn)&&at<uintptr_t>(a.view,0xb8)==fixT);

 printf("8. components that are left alone\n");
 Body wrong=makeBody(state,true);at<uintptr_t>(wrong.copy,0x18)=otherClass;bind(wrong);        // a copy the routine would not accept
 CHECK(refreshAimPresentation(0)==2&&at<uintptr_t>(wrong.view,0xb8)==gameT);
 CHECK(logged("components=2; one left alone: a presentation copy is not of the class the routine reads")==1);
 at<uintptr_t>(wrong.copy,0x18)=copyClass;at<uintptr_t>(wrong.holder,0x38)=0;                    // no copy yet: wait
 CHECK(refreshAimPresentation(0)==2&&at<uintptr_t>(wrong.view,0xb8)==gameT);
 CHECK(logged("components=2; one left alone: a view-state component has no presentation copy yet")==1);
 at<uintptr_t>(wrong.holder,0x38)=wrong.copy;
 CHECK(refreshAimPresentation(0)==3&&at<uintptr_t>(wrong.view,0xb8)==fixT);                     // follows a change
 Body dead=makeBody(state,true);bind(dead);kill(dead.view);                                     // a dead component is skipped
 CHECK(refreshAimPresentation(0)==3&&at<uintptr_t>(dead.view,0xb8)==gameT);
 CHECK(logged("one left alone: a body's view-state component is not a live object")==1);
 Body odd=makeBody(state,true);at<uintptr_t>(odd.view,0xb8)=gameT+8;bind(odd);                   // an unknown table is not replaced
 CHECK(refreshAimPresentation(0)==3&&at<uintptr_t>(odd.view,0xb8)==gameT+8);
 Body foreign=makeBody(state,true);at<uintptr_t>(foreign.view,0xa8)=dummy.pawn;bind(foreign);   // not this pawn's component
 CHECK(refreshAimPresentation(0)==3&&at<uintptr_t>(foreign.view,0xb8)==gameT);
 const uintptr_t stray=object(0x400);at<uintptr_t>(stray,0x370)=base+0x2000;                     // a weapon whose owner cannot be read
 localWeaponBindings[localWeaponBindingCount++]={stray,at<unsigned>(stray,8)};
 CHECK(refreshAimPresentation(0)==3);
 CHECK(at<uintptr_t>(dummy.view,0xb8)==gameT);
 kill(b.view);                                                   // a component that dies while installed
 CHECK(refreshAimPresentation(0)==2);
 CHECK(logged("Aim presentation: step-start copy installed components=2; one left alone")>=1);

 printf("9. leaving the range (removeNativeLocal's order) with the counting still on\n");
 CHECK(startAimTrace(a.pawn," 50 calls")&&at<uintptr_t>(a.view,0xb8)==reinterpret_cast<uintptr_t>(aimTraceTable+1));
 aimTraceAbort();removeAimPresentationForRange();
 CHECK(at<uintptr_t>(a.view,0xb8)==gameT&&at<uintptr_t>(wrong.view,0xb8)==gameT&&!aimPresentationWanted&&aimPresentationViewCount==0);
 CHECK(at<uintptr_t>(b.view,0xb8)==fixT);                        // the dead one was not written to
 CHECK(!localAimStepStartCopy.address()&&localAimStepStartCopy.rawAddress()==copyAddress);     // released, still mapped
 CHECK(refreshAimPresentation(a.pawn)==0&&at<uintptr_t>(a.view,0xb8)==gameT);
 CHECK(stepStart(a,9)==at<float>(a.holderValues,8));
 configureAimPresentation(a.pawn);                               // the next range entry
 CHECK(at<uintptr_t>(a.view,0xb8)==fixT&&localAimStepStartCopy.address()==copyAddress&&aimPresentationTable[1+0x30/8]==copyAddress);
 removeAimPresentationForRange();
 CHECK(at<uintptr_t>(a.view,0xb8)==gameT);

 printf("10. a copy that cannot be verified installs nothing\n");
 at<unsigned char>(base,AimCopyClassGetterRva+0x10)^=1;          // the getter is not the one read from the image
 localAimStepStartCopy.release();aimPresentationTable[1+0x30/8]=0;
 configureAimPresentation(a.pawn);
 CHECK(!aimPresentationWanted&&at<uintptr_t>(a.view,0xb8)==gameT&&logged("Aim presentation: not installed: the copy's class getter is not the one read from the image")==1);
 at<unsigned char>(base,AimCopyClassGetterRva+0x10)^=1;
 table[0x30/8]+=1;                                               // the table does not hold the routine that was read
 configureAimPresentation(a.pawn);
 CHECK(!aimPresentationWanted&&at<uintptr_t>(a.view,0xb8)==gameT&&logged("Aim presentation: not installed: the game's view-state table is not the one read from the image")==1);
 table[0x30/8]-=1;
 kill(state);
 CHECK(!setAimPresentation(true,a.pawn)&&at<uintptr_t>(a.view,0xb8)==gameT&&logged("the controlled body has no live player state")==1);

 printf("11. the trace alone: reads only, a body that disappears, an unreadable manager, an unknown table\n");
 char second[MAX_PATH];snprintf(second,sizeof(second),"%ssecond/",root);CreateDirectoryA(second,nullptr);
 snprintf(path,sizeof(path),"%slogs",second);CreateDirectoryA(path,nullptr);root=second;
 CHECK(startAimTrace(dummy.pawn,"")&&aimTraceWanted==600&&!aimTraceHooked);
 aimTraceSample(manager,1.0f/240,0);
 CHECK(aimTraceRows[0].stepStartCalls==-1&&aimTraceRows[0].stepStartRoutine==0&&aimTraceCount==1);
 kill(dummy.view);aimTraceSample(manager,1.0f/240,0);
 CHECK(!aimTraceWanted&&aimTraceCount==1);
 CHECK(startAimTrace(a.pawn," 1"));aimTraceSample(base+0x1000,1.0f/240,0);
 CHECK(aimTraceRows[0].fault==1&&!aimTraceWanted);
 at<uintptr_t>(a.view,0xb8)=gameT+8;CHECK(startAimTrace(a.pawn," 3 calls"));CHECK(!aimTraceHooked);aimTraceAbort();
 CHECK(at<uintptr_t>(a.view,0xb8)==gameT+8&&logged("call counting refused")==1);
 if(failures)printf("FAILED %d of %u checks\n",failures,checks);
 else printf("PASS: %u aim presentation and aim trace checks against fakes (the step-start routine's bytes were run; the game was not started)\n",checks);
 return failures?1:0;
}
