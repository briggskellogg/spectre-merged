#pragma once
// Read-only diagnostics for unattended sessions. None of these is part of a
// normal launch; each runs only when its command is sent.
//
// `symbols`   Writes logs/native-symbols.tsv: every function object with its
//             owner, flags, parameter size and native entry point. The client's
//             reflected names are encrypted in the image, so this table is the
//             only way to go from a name to code. A function object (0x110
//             bytes in build 173322) keeps its entry point at +0x108 XORed with
//             a build constant; both facts were read from the November 3 dumps
//             and checked against 546 functions. Entry points that are a jump
//             through the runtime table (mov rax,[rip+x]; jmp [rax+y]) are
//             followed to their real target.
// `viewstate` Logs, for each local body, the view-state component's state
//             holder: its authority flags, interface table, presentation copy
//             and the aim progress held in each. The aim fraction used for
//             presentation (RVA 0x34580a0) returns the holder's own value when
//             +0x31 or +0x32 is set or its group has +0xb9, and otherwise the
//             value in the copy at +0x38.
// `cuecensus` Logs the next 48 cue requests that come from applied effects and the
//             next 96 cues handed to their presentation (see the note at the code).
// `dumpcode`  `dumpcode <rva>[:<bytes>][,<rva>[:<bytes>]...]` (hexadecimal). Writes
//             logs/code-<rva>.txt for each: the bytes of the function that starts
//             at that image offset. 533 of the client's reflected functions, and
//             many others (ClientNotifyDidDamage's handler among them), are only
//             a jump through the runtime table to a body the client places
//             outside its image at start-up, so the saved image cannot show them.
//             This follows such jumps and copies the body from where it lives.
//             An entry may also be `@<object name prefix>+<slot>`: the function in
//             that slot of the function table of the first live object so named
//             (for handlers whose class table cannot be told apart in the saved image).
//             Read it with tools/read-code-dump.py. Nothing is written to the game.
// `aimtrace`  `aimtrace [frames] [calls]` (LocalAimTrace.h). Records the next rendered
//             frames (default 600, at most 2000) of the controlled body's aim
//             presentation and writes logs/aim-trace.tsv. Reads only; with the word
//             `calls` the traced component's interface-table pointer is replaced for
//             the length of the trace to count its two routines, and put back.
// `aimpresentation on|off`  Not a diagnostic: installs or removes the v60
//             step-start copy for the local bodies (LocalAimPresentation.h), for a
//             comparison inside one range entry.
static const uint64_t NativeEntryKey=0xb7af68eb3ba6ff9cull;
static bool insideImage(uintptr_t address){
 const auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
 const auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
 return address>=base&&address<base+nt->OptionalHeader.SizeOfImage;
}
static uintptr_t followRuntimeJump(uintptr_t entry){
 __try{
  const unsigned char* p=reinterpret_cast<const unsigned char*>(entry);
  if(p[0]==0x48&&p[1]==0x8b&&p[2]==0x05&&p[7]==0xff&&p[8]==0xa0){
   const uintptr_t table=*reinterpret_cast<uintptr_t*>(entry+7+*reinterpret_cast<const int*>(p+3));
   const uintptr_t target=*reinterpret_cast<uintptr_t*>(table+*reinterpret_cast<const unsigned*>(p+9));
   return target;
  }
 }__except(EXCEPTION_EXECUTE_HANDLER){return 0;}
 return entry;
}
static bool readFunctionRow(uintptr_t object,char* name,char* owner,unsigned& flags,unsigned& parms,uintptr_t& entry){
 __try{
  if(!safeName(object,name,160))return false;
  const uintptr_t outer=*reinterpret_cast<uintptr_t*>(object+0x20);
  if(!outer||!safeName(outer,owner,160))owner[0]=0;
  flags=*reinterpret_cast<unsigned*>(object+0xe8);
  parms=*reinterpret_cast<unsigned short*>(object+0xec);
  entry=*reinterpret_cast<uint64_t*>(object+0x108)^NativeEntryKey;
  return true;
 }__except(EXCEPTION_EXECUTE_HANDLER){return false;}
}
static void dumpNativeSymbols(){
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/native-symbols.tsv",root);
 FILE* out=fopen(path,"w");if(!out)return;
 const unsigned count=objectCount();
 uintptr_t classes[3]={};const char* wanted[3]={"Function","DelegateFunction","SparseDelegateFunction"};
 for(unsigned i=0;i<count;i++){
  __try{
   const uintptr_t o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)continue;
   char name[160]={},type[160]={};
   if(!safeName(o,name,sizeof(name))||!safeName(*reinterpret_cast<uintptr_t*>(o+0x18),type,sizeof(type))||strcmp(type,"Class"))continue;
   for(int k=0;k<3;k++)if(!strcmp(name,wanted[k]))classes[k]=o;
  }__except(EXCEPTION_EXECUTE_HANDLER){}
 }
 unsigned written=0,jumps=0,outside=0;
 fprintf(out,"owner\tname\tflags\tparms\tentry\ttarget\n");
 for(unsigned i=0;i<count;i++){
  uintptr_t o=0,cls=0;
  __try{o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)continue;cls=*reinterpret_cast<uintptr_t*>(o+0x18);}__except(EXCEPTION_EXECUTE_HANDLER){continue;}
  if(!cls||(cls!=classes[0]&&cls!=classes[1]&&cls!=classes[2]))continue;
  char name[160]={},owner[160]={};unsigned flags=0,parms=0;uintptr_t entry=0;
  if(!readFunctionRow(o,name,owner,flags,parms,entry))continue;
  uintptr_t target=0;
  if(insideImage(entry)){target=followRuntimeJump(entry);if(target!=entry)jumps++;}
  const bool known=target&&insideImage(target);if(target&&!known)outside++;
  fprintf(out,"%s\t%s\t%x\t%x\t%llx\t%llx\n",owner,name,flags,parms,
   insideImage(entry)?static_cast<unsigned long long>(entry-base):0ull,known?static_cast<unsigned long long>(target-base):0ull);
  written++;
 }
 fclose(out);
 log("Native symbol table written functions=%u runtimeJumps=%u targetsOutsideImage=%u",written,jumps,outside);
}
static void dumpNativeCodeAt(unsigned long long rva,unsigned long long length){
 const auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
 const auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
 if(!rva||rva>=nt->OptionalHeader.SizeOfImage){log("Code dump refused: %llx is not inside the image",rva);return;}
 if(!length)length=0x300;
 if(length>0x4000)length=0x4000;
 uintptr_t target=base+static_cast<uintptr_t>(rva);unsigned hops=0;
 for(;hops<4;hops++){const uintptr_t next=followRuntimeJump(target);if(!next||next==target)break;target=next;}
 char path[MAX_PATH];snprintf(path,sizeof(path),"%slogs/code-%llx.txt",root,rva);
 FILE* out=fopen(path,"w");if(!out){log("Code dump %llx: the output file could not be opened",rva);return;}
 fprintf(out,"entry=%llx target=%llx base=%llx size=%lx hops=%u\n",rva,static_cast<unsigned long long>(target),
  static_cast<unsigned long long>(base),nt->OptionalHeader.SizeOfImage,hops);
 unsigned copied=0;
 // Byte by byte under a guard, so a body that ends at an unreadable page still yields what precedes it.
 for(;copied<length;copied++){
  unsigned char value=0;
  __try{value=*reinterpret_cast<const unsigned char*>(target+copied);}__except(EXCEPTION_EXECUTE_HANDLER){break;}
  fprintf(out,"%02x",value);
 }
 fprintf(out,"\n");fclose(out);
 log("Code dump entry=%llx target=%s%llx hops=%u bytes=%u",rva,insideImage(target)?"game+":"",
  static_cast<unsigned long long>(insideImage(target)?target-base:target),hops,copied);
}
static uintptr_t firstObjectNamed(const char* prefix,size_t length){
 for(unsigned i=0,n=objectCount();i<n;i++){
  __try{
   const uintptr_t o=objectAt(i);if(!o||*reinterpret_cast<unsigned*>(o+8)!=i)continue;
   char name[160]={};
   if(safeName(o,name,sizeof(name))&&!strncmp(name,prefix,length))return o;
  }__except(EXCEPTION_EXECUTE_HANDLER){}
 }
 return 0;
}
static unsigned long long tableSlotRva(const char* prefix,size_t length,unsigned long long slot){
 if(!length||length>120||slot>0x2000||(slot&7))return 0;
 const uintptr_t object=firstObjectNamed(prefix,length);
 if(!object){log("Code dump: no live object named %.*s...",static_cast<int>(length),prefix);return 0;}
 uintptr_t entry=0;
 __try{entry=*reinterpret_cast<uintptr_t*>(*reinterpret_cast<uintptr_t*>(object)+static_cast<uintptr_t>(slot));}__except(EXCEPTION_EXECUTE_HANDLER){entry=0;}
 if(!insideImage(entry)){log("Code dump: %.*s slot %llx does not point into the image",static_cast<int>(length),prefix,slot);return 0;}
 log("Code dump: %.*s slot %llx is game+%llx",static_cast<int>(length),prefix,slot,static_cast<unsigned long long>(entry-base));
 return entry-base;
}
static void dumpNativeCode(const char* list){
 unsigned done=0;
 while(list&&*list&&done<24){
  char* end=nullptr;
  unsigned long long rva=0;
  if(*list=='@'){
   const char* plus=strchr(list,'+');
   if(!plus)break;
   const unsigned long long slot=strtoull(plus+1,&end,16);
   if(end==plus+1)break;
   rva=tableSlotRva(list+1,static_cast<size_t>(plus-list-1),slot);
  }else rva=strtoull(list,&end,16);
  if(end==list)break;
  unsigned long long length=0;
  if(*end==':'){const char* from=end+1;length=strtoull(from,&end,16);if(end==from)break;}
  if(rva){dumpNativeCodeAt(rva,length);done++;}
  if(*end!=',')break;
  list=end+1;
 }
 log("Code dumps written=%u",done);
}
// Diagnostic, on command only (`cuecensus`): what the game asks its cue manager to
// show when an effect is applied, and what the manager is then asked to play.
// The manager's routine for cues that come from an applied effect (table slot
// 0x280, image+0x24a4940: effect definition at spec+0, its cue list at
// definition+0x478 with the count at +0x480, 0x60 bytes per cue, tags at +0x40
// with the count at +0x48, 12 bytes per tag) queues them for the replication
// proxy, which a standalone client does not have; slot 0x2d0 (image+0x24a0a20)
// is where a cue is actually handed to its presentation. Both are logged for a
// bounded number of calls and passed on unchanged.
static unsigned localCueRequestsToLog=0,localCueHandlesToLog=0;
static void __fastcall localCueFromEffectCensus(uintptr_t manager,uintptr_t asc,uintptr_t spec,uintptr_t prediction){
 if(localCueRequestsToLog){
  __try{
   const uintptr_t definition=spec?*reinterpret_cast<uintptr_t*>(spec):0;
   const int cues=definition?*reinterpret_cast<int*>(definition+0x480):0;
   if(cues>0){
    localCueRequestsToLog--;
    char effect[160]={},avatar[160]={},tags[420]={};
    safeName(definition,effect,sizeof(effect));
    const uintptr_t info=asc?*reinterpret_cast<uintptr_t*>(asc+0x390):0;
    const uintptr_t actor=info?reinterpret_cast<uintptr_t(__fastcall*)(uintptr_t)>(base+0x3bfbbd0)(info+0x10):0;
    if(actor)safeName(actor,avatar,sizeof(avatar));
    const uintptr_t first=*reinterpret_cast<uintptr_t*>(definition+0x478);
    size_t used=0;
    for(int i=0;first&&i<cues&&i<6;i++){
     const uintptr_t cue=first+0x60*static_cast<uintptr_t>(i);
     const uintptr_t data=*reinterpret_cast<uintptr_t*>(cue+0x40);
     const int count=*reinterpret_cast<int*>(cue+0x48);
     for(int j=0;data&&j<count&&j<6&&used+130<sizeof(tags);j++){
      char tag[120]={};
      if(nameAt(data+12*static_cast<uintptr_t>(j),tag,sizeof(tag)))used+=static_cast<size_t>(snprintf(tags+used,sizeof(tags)-used,"%s%s",used?",":"",tag));
     }
    }
    log("Cue census request effect=%s for=%s cues=%d tags=%s",effect,avatar[0]?avatar:"(no avatar)",cues,tags);
   }
  }__except(EXCEPTION_EXECUTE_HANDLER){log("Cue census request read failed=%lx",GetExceptionCode());}
 }
 reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,uintptr_t)>(base+0x24a4940)(manager,asc,spec,prediction);
}
static void __fastcall localCueHandleCensus(uintptr_t manager,uintptr_t actor,uintptr_t tag,int type,uintptr_t parameters,bool flag){
 if(localCueHandlesToLog){
  __try{
   localCueHandlesToLog--;
   char name[160]={},text[120]={};
   if(actor)safeName(actor,name,sizeof(name));
   if(tag)nameAt(tag,text,sizeof(text));
   log("Cue census handled tag=%s on=%s event=%d",text,name[0]?name:"(none)",type);
  }__except(EXCEPTION_EXECUTE_HANDLER){log("Cue census handle read failed=%lx",GetExceptionCode());}
 }
 reinterpret_cast<void(__fastcall*)(uintptr_t,uintptr_t,uintptr_t,int,uintptr_t,bool)>(base+0x24a0a20)(manager,actor,tag,type,parameters,flag);
}
static bool startCueCensus(){
 if(!localCueManager||!liveObject(localCueManager,localCueManagerIndex)||*reinterpret_cast<uintptr_t**>(localCueManager)!=localCueManagerTable+1){
  log("Cue census not started: the cue manager is not connected");return false;
 }
 if(localCueManagerOriginal[0x280/8]!=base+0x24a4940||localCueManagerOriginal[0x2d0/8]!=base+0x24a0a20){
  log("Cue census not started: unexpected cue manager table");return false;
 }
 localCueRequestsToLog=48;localCueHandlesToLog=96;
 localCueManagerTable[1+0x280/8]=reinterpret_cast<uintptr_t>(localCueFromEffectCensus);
 localCueManagerTable[1+0x2d0/8]=reinterpret_cast<uintptr_t>(localCueHandleCensus);
 log("Cue census started: next 48 effect cue requests and 96 handled cues are logged");
 return true;
}
static void logViewState(uintptr_t pawn){
 __try{
  char name[160]={};safeName(pawn,name,sizeof(name));
  const uintptr_t view=*reinterpret_cast<uintptr_t*>(pawn+0x520);
  if(!view){log("View state %s: none",name);return;}
  const uintptr_t holder=*reinterpret_cast<uintptr_t*>(view+0xe8);
  if(!holder){log("View state %s: component=%llx no state holder",name,static_cast<unsigned long long>(view));return;}
  const uintptr_t copy=*reinterpret_cast<uintptr_t*>(holder+0x38);
  const uintptr_t owner=*reinterpret_cast<uintptr_t*>(holder+0x78);
  const uintptr_t group=owner?*reinterpret_cast<uintptr_t*>(owner+0x158):0;
  const uintptr_t table=*reinterpret_cast<uintptr_t*>(holder+0x108);
  log("View state %s role=%u: holder authority(+0x31)=%u local(+0x32)=%u interfaceTable=%s%llx group(+0xb8,+0xb9)=%d,%d aimProgress holder=%f copy=%f eased(+0x1b4)=%f",
   name,*reinterpret_cast<unsigned char*>(pawn+0x114),*reinterpret_cast<unsigned char*>(holder+0x31),*reinterpret_cast<unsigned char*>(holder+0x32),
   insideImage(table)?"game+":"",static_cast<unsigned long long>(insideImage(table)?table-base:table),
   group?*reinterpret_cast<unsigned char*>(group+0xb8):-1,group?*reinterpret_cast<unsigned char*>(group+0xb9):-1,
   *reinterpret_cast<float*>(holder+0x110),copy?*reinterpret_cast<float*>(copy+0x110):-1.0f,*reinterpret_cast<float*>(view+0x1b4));
 }__except(EXCEPTION_EXECUTE_HANDLER){log("View state read failed=%lx",GetExceptionCode());}
}
