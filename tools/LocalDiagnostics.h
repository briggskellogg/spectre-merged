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
