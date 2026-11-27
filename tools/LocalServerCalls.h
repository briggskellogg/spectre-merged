#pragma once
// Server calls made by the local player in a standalone world: a census.
//
// Build 173322's AActor::GetFunctionCallspace (RVA 0x55e02e0) returns Absorbed
// for a server function called on an actor whose role is below authority when
// the world is standalone. This was read from the image: in the standalone
// branch, role < 3 together with FUNC_NetServer returns 0. The local controller
// and pawns carry the client role so that client presentation runs, so every
// server call they originate is dropped without a trace.
//
// Known from the saved reflection data: the pawn class has exactly one server
// function, ServerSetWalking; the controller has 26, including
// Server_ProcessClientAuthoritativeShotData (not used in the range, where the
// game state reports shots are not client-authoritative).
//
// This module is diagnostic. For the actors bound by the `servercalls` command
// it wraps the callspace decision, logs each absorbed server function the first
// time it is seen, and counts calls. The original routine always runs first.
// A function is only re-routed to run locally if it is named on the allow list
// below, which is empty: nothing changes behaviour until a specific call has
// been understood and added deliberately.
static const unsigned LocalCallspaceRva=0x55e02e0;
static const unsigned LocalCallspaceTableEntries=2048;
static const char* const LocalRoutedServerCalls[]={nullptr};
struct LocalCallspaceBinding{uintptr_t object;unsigned index;uintptr_t* original;uintptr_t* table;};
static LocalCallspaceBinding localCallspaceBindings[4]={};
static unsigned localCallspaceCount=0;
struct LocalServerFunction{uintptr_t function;bool routed;unsigned long long calls;char name[96];};
static LocalServerFunction localServerFunctions[96]={};
static unsigned localServerFunctionCount=0;
static int __fastcall localFunctionCallspace(uintptr_t actor,uintptr_t function,uintptr_t stack){
 const int result=reinterpret_cast<int(__fastcall*)(uintptr_t,uintptr_t,uintptr_t)>(base+LocalCallspaceRva)(actor,function,stack);
 if(result!=0||!function)return result;
 const unsigned flags=*reinterpret_cast<unsigned*>(function+0xe8);
 // FUNC_NetServer, not FUNC_BlueprintAuthorityOnly, on a non-authority actor:
 // the one case the standalone branch of the original routine absorbs.
 if(!(flags&0x200000)||(flags&0x4)||*reinterpret_cast<unsigned char*>(actor+0x114)>=3)return result;
 for(unsigned i=0;i<localServerFunctionCount;i++)if(localServerFunctions[i].function==function){
  localServerFunctions[i].calls++;return localServerFunctions[i].routed?2:result;
 }
 if(localServerFunctionCount>=96)return result;
 LocalServerFunction& entry=localServerFunctions[localServerFunctionCount++];
 entry.function=function;entry.calls=1;entry.routed=false;
 char owner[160]={};
 safeName(function,entry.name,sizeof(entry.name));safeName(actor,owner,sizeof(owner));
 for(const char* allowed:LocalRoutedServerCalls)if(allowed&&!strcmp(entry.name,allowed))entry.routed=true;
 log("Server call from local %s: %s flags=%x %s",owner,entry.name,flags,entry.routed?"now runs locally":"absorbed by the engine (left as is)");
 return entry.routed?2:result; // FunctionCallspace::Local
}
static bool installLocalServerCalls(uintptr_t actor){
 if(!actor)return false;
 for(unsigned i=0;i<localCallspaceCount;i++)
  if(localCallspaceBindings[i].object==actor&&liveObject(actor,localCallspaceBindings[i].index))return true;
 if(localCallspaceCount>=4)return false;
 auto vt=*reinterpret_cast<uintptr_t**>(actor);
 // The table must be the game's own, fully readable for the copied length, and
 // contain the original routine where an actor keeps it.
 const uintptr_t first=reinterpret_cast<uintptr_t>(vt-1),last=first+(LocalCallspaceTableEntries+1)*sizeof(uintptr_t);
 const auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
 const auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
 if(first<base||last>base+nt->OptionalHeader.SizeOfImage){log("Server call census rejected: actor table is not inside the game image");return false;}
 MEMORY_BASIC_INFORMATION info={};
 for(uintptr_t at=first;at<last;at=reinterpret_cast<uintptr_t>(info.BaseAddress)+info.RegionSize)
  if(!VirtualQuery(reinterpret_cast<void*>(at),&info,sizeof(info))||info.State!=MEM_COMMIT||(info.Protect&(PAGE_NOACCESS|PAGE_GUARD))){
   log("Server call census rejected: actor table is not fully readable");return false;
  }
 int entry=-1;
 for(int i=0;i<200;i++)if(vt[i]==base+LocalCallspaceRva){entry=i;break;}
 if(entry<0){log("Server call census rejected: original callspace routine not found in the actor table");return false;}
 auto table=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,(LocalCallspaceTableEntries+1)*sizeof(uintptr_t)));
 if(!table)return false;
 memcpy(table,vt-1,(LocalCallspaceTableEntries+1)*sizeof(uintptr_t));
 table[1+entry]=reinterpret_cast<uintptr_t>(localFunctionCallspace);
 localCallspaceBindings[localCallspaceCount++]={actor,*reinterpret_cast<unsigned*>(actor+8),vt,table};
 *reinterpret_cast<uintptr_t**>(actor)=table+1;
 char name[160]={};safeName(actor,name,sizeof(name));
 log("Server call census connected actor=%s entry=%d role=%u",name,entry,*reinterpret_cast<unsigned char*>(actor+0x114));
 return true;
}
static void removeLocalServerCalls(){
 for(unsigned i=0;i<localCallspaceCount;i++){
  auto& b=localCallspaceBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object)==b.table+1)*reinterpret_cast<uintptr_t**>(b.object)=b.original;
  // The table is left allocated: a destroyed-but-not-yet-freed actor may still use it.
  b={};
 }
 for(unsigned i=0;i<localServerFunctionCount;i++)
  log("Server call summary %s routed=%d calls=%llu",localServerFunctions[i].name,localServerFunctions[i].routed,localServerFunctions[i].calls);
 localCallspaceCount=0;localServerFunctionCount=0;
}
