#pragma once
// Server calls made by the local player in a standalone world.
//
// Build 173322's AActor::GetFunctionCallspace (RVA 0x55e02e0) returns Absorbed
// for a server function called on an actor whose role is below authority when
// the world is standalone: Unreal assumes such a call can only be a mistake.
// The local controller and pawns carry the client role so that the game's
// client presentation runs, which makes every server call they originate
// vanish. One of them is the per-hit shot report: the weapon's hit function
// (RVA 0x3438470) sends each hit through the controller when the game state
// says shots are client-authoritative. Earlier builds replaced the lost report
// with a direct damage call for the range dummy, which skips everything the
// game does around a hit.
//
// There is no other server here. For the actors bound below, a server function
// on the allow list that the original routine absorbed is run locally instead,
// as it would be for a standalone player with the authority role. The original
// routine always runs first and every other result passes through unchanged.
// Every absorbed server function is logged once, routed or not, so the full set
// of dropped calls becomes visible instead of being found one symptom at a time.
static const unsigned LocalCallspaceRva=0x55e02e0;
static const unsigned LocalCallspaceTableEntries=2048;
static const char* const LocalRoutedServerCalls[]={"Server_ProcessClientAuthoritativeShotData"};
struct LocalCallspaceBinding{uintptr_t object;unsigned index;uintptr_t* original;uintptr_t* table;};
static LocalCallspaceBinding localCallspaceBindings[4]={};
static unsigned localCallspaceCount=0;
struct LocalServerFunction{uintptr_t function;bool routed;unsigned long long calls;};
static LocalServerFunction localServerFunctions[96]={};
static unsigned localServerFunctionCount=0;
static bool localShotReportRouted=false;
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
 char name[160]={},owner[160]={};
 safeName(function,name,sizeof(name));safeName(actor,owner,sizeof(owner));
 bool routed=false;
 for(const char* allowed:LocalRoutedServerCalls)if(!strcmp(name,allowed))routed=true;
 localServerFunctions[localServerFunctionCount++]={function,routed,1};
 if(routed&&!strcmp(name,"Server_ProcessClientAuthoritativeShotData"))localShotReportRouted=true;
 log("Server call from local %s: %s flags=%x %s",owner,name,flags,routed?"now runs locally":"absorbed by the engine (left as is)");
 return routed?2:result; // FunctionCallspace::Local
}
static bool installLocalServerCalls(uintptr_t actor){
 if(!actor)return false;
 for(unsigned i=0;i<localCallspaceCount;i++)
  if(localCallspaceBindings[i].object==actor&&liveObject(actor,localCallspaceBindings[i].index))return true;
 unsigned slot=localCallspaceCount;
 for(unsigned i=0;i<localCallspaceCount;i++)if(!liveObject(localCallspaceBindings[i].object,localCallspaceBindings[i].index)){
  HeapFree(GetProcessHeap(),0,localCallspaceBindings[i].table);slot=i;break;
 }
 if(slot>=4)return false;
 auto vt=*reinterpret_cast<uintptr_t**>(actor);
 // The table must be the game's own and contain the original routine exactly
 // where an AActor keeps it; the copy must be readable for its whole length.
 const uintptr_t first=reinterpret_cast<uintptr_t>(vt-1),last=first+(LocalCallspaceTableEntries+1)*sizeof(uintptr_t);
 const auto dos=reinterpret_cast<IMAGE_DOS_HEADER*>(base);
 const auto nt=reinterpret_cast<IMAGE_NT_HEADERS64*>(base+dos->e_lfanew);
 if(first<base||last>base+nt->OptionalHeader.SizeOfImage){log("Server call routing rejected: actor table is not inside the game image");return false;}
 MEMORY_BASIC_INFORMATION info={};
 for(uintptr_t at=first;at<last;at=reinterpret_cast<uintptr_t>(info.BaseAddress)+info.RegionSize)
  if(!VirtualQuery(reinterpret_cast<void*>(at),&info,sizeof(info))||info.State!=MEM_COMMIT||(info.Protect&(PAGE_NOACCESS|PAGE_GUARD))){
   log("Server call routing rejected: actor table is not fully readable");return false;
  }
 int entry=-1;
 for(int i=0;i<200;i++)if(vt[i]==base+LocalCallspaceRva){entry=i;break;}
 if(entry<0){log("Server call routing rejected: original callspace routine not found in the actor table");return false;}
 auto table=static_cast<uintptr_t*>(HeapAlloc(GetProcessHeap(),0,(LocalCallspaceTableEntries+1)*sizeof(uintptr_t)));
 if(!table)return false;
 memcpy(table,vt-1,(LocalCallspaceTableEntries+1)*sizeof(uintptr_t));
 table[1+entry]=reinterpret_cast<uintptr_t>(localFunctionCallspace);
 localCallspaceBindings[slot]={actor,*reinterpret_cast<unsigned*>(actor+8),vt,table};
 if(slot==localCallspaceCount)localCallspaceCount++;
 *reinterpret_cast<uintptr_t**>(actor)=table+1;
 char name[160]={};safeName(actor,name,sizeof(name));
 log("Server call routing connected actor=%s entry=%d role=%u",name,entry,*reinterpret_cast<unsigned char*>(actor+0x114));
 return true;
}
static void removeLocalServerCalls(){
 for(unsigned i=0;i<localCallspaceCount;i++){
  auto& b=localCallspaceBindings[i];
  if(liveObject(b.object,b.index)&&*reinterpret_cast<uintptr_t**>(b.object)==b.table+1)*reinterpret_cast<uintptr_t**>(b.object)=b.original;
  HeapFree(GetProcessHeap(),0,b.table);
 }
 for(unsigned i=0;i<localServerFunctionCount;i++){
  // The function objects may be gone after travel; report counts only.
  log("Server call summary index=%u routed=%d calls=%llu",i,localServerFunctions[i].routed,localServerFunctions[i].calls);
 }
 localCallspaceCount=0;localServerFunctionCount=0;localShotReportRouted=false;
}
