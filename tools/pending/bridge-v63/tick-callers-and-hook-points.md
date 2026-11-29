# v63 research: who calls the overlap tick, and where outside the image every component can be given the guarded copy

File-only. Nothing was launched. Sources: the saved image `runtime/client-image.bin` (saved base 0x7ff7831e0000,
worked out from entry [7] of the table at image+0x7662308, which holds base+0x30c1670), the five sort-fault crash
dumps, `logs/range-bridge.log`, `runtime/native/LocalRangeBridge-v60-candidate.dll`, and the bridge source.
Labels: READ (image or source, with address or file:line), MEASURED (dump or log, named), INFERRED (and from what).
Scratch helpers: `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63\`
(`chain.py` reads the frame slots of all five dumps, `xref.py` finds rel32 callers and absolute pointers,
`dll.py` disassembles the bridge DLL by RVA, `q.py` prints dump memory as qwords).

## 1. The call chain above the overlap tick

Dumps: kits1 (UE4CC-...41AC6547), barrier1 (...42A3CE4E), swap2 (...1243A4D4), swap3 (...558574B9), swap4 (...3AB3E772).
All offsets below are from the faulting rsp. The five dumps give the same values at every slot (MEASURED, `chain.py`).

| # | Frame | How it is entered | Through what |
|---|---|---|---|
| 0 | sort image+0x30e30a0, fault at +0x30e365e | `call 0x30e30a0` at image+0x30c1838 | direct call in the image |
| 1 | overlap tick image+0x30c1670 | `call qword ptr [r11+0x38]` at image+0x227797d (also `call [rax+0x38]` at +0x2277ab9) | the component's own table pointer at component+0x228 (heap field) |
| 2 | dispatcher image+0x2277840 ("phase 4 of a registry") | `call 0x2277840` at offset 0x1ae3 of the bridge's copy of image+0x2270890 (original site image+0x2272373) | direct rel32 call, but inside the bridge's own memory |
| 3 | bridge copy of the fixed-tick manager's TickComponent (image+0x2270890), mapped at image+0x96b0000 | `call qword ptr [rip+...]` at bridge DLL +0xb5c9 | a pointer in the bridge |
| 4 | bridge `localManagerTickRecorded` (DLL +0xb3c0..0xb90f) | `call qword ptr [rax+0x368]` at image+0x570c1bb (entry [109]) | the manager's table pointer at manager+0 (heap field, already the bridge's table) |
| 5 | image+0x570c0e0 region, component tick function's ExecuteTick | `call [r10+8]` at image+0x5d099bd, `call [rax+0x30]` at +0x5cfc37c, `call 0x5cfc0c0` at +0x5cfedfc | tick task and task graph (INFERRED: UE4 FTickFunctionTask / task graph shape) |

Evidence, link by link:
- 0->1. READ: the sort's frame is 0x3f8 at the fault; `[rsp+0x3f8]` = image+0x30c183d in all five (MEASURED).
- 1. READ image+0x30c1670: `push rbp; push r15; sub rsp,0x518` = 0x528 bytes. So the tick's return slot is
  rsp+0x400+0x528 = rsp+0x928, which holds image+0x2277981 in all five (MEASURED). The tick saves the caller's rbx at
  `[rsp+0x538]` (image+0x30c16b6) = rsp+0x938; that slot holds 0x47c3c2da1859da13 in all five (MEASURED), the constant
  the dispatcher loads into rbx before its loop (READ image+0x22778f3). So the caller is this dispatcher.
- The candidates named in the task: rsp+0x528 (image+0x55db759, after `call 0x1c5bd80`) and rsp+0x558 (image+0x555567e,
  after `call 0x6053cd0`) lie inside the tick's own frame (rsp+0x400..rsp+0x928), so they are stale values, not
  return addresses of the live chain (READ frame sizes; MEASURED slot positions).
- 1, the object. MEASURED in all five: the tick saves the dispatcher's r14 (the entry's object) at `[rsp+0x500]`
  (READ image+0x30c17d9) = fault rsp+0x900, and the fault's r15 (the tick's `this`, READ `mov r15,rcx` at
  image+0x30c1698) equals that object + 0x228 every time (kits1 0x135da24bd80 / +0x228, ... swap4 0x246692ba280).
  READ: entry [0] of both tables is `sub rcx,0x228; jmp 0x30c0e30` (image+0x30e49cc), so +0x228 is the interface
  subobject of the component.
- 2. READ image+0x2277840: `push rbx; push r12; push r13; sub rsp,0x90` = 0xa8 bytes, return slot rsp+0x9d8, which
  holds image+0x96b1ae8 in all five (MEASURED). That address is outside the module (module size 0x96ae000, MEASURED
  `--modules`). MEASURED `logs/range-bridge.log`: "Local original-function copies installed ... tick=7ff75d6c0000" with
  base 0x7ff754010000, i.e. the bridge's tick copy is at image+0x96b0000 (also READ `tools/LocalNativeCopy.h` 63: copies
  go to the first free granule above image+0x96ae000). 0x96b1ae8-0x96b0000 = 0x1ae8, which is READ
  `tools/NativeCopyMetadata.h` 343: relocation `{0x1ae4,4,0x1ae8,0x2277840}` of `LocalTickSpec` (rva 0x2270890, line 438).
  MEASURED: the dispatcher's pushed r12 is the manager+0xaf8 (swap3: 0x15cbc11a4f8 = 0x15cbc119a00+0xaf8), which is the
  array the copy walks at that site (READ image+0x227265a `lea r12,[rbx+0xaf8]`, loop at +0x22722d7..+0x227237f).
- 3. READ image+0x2270890: `push rbp; push rbx; push r15; sub rsp,0x620` = 0x638 bytes, return slot rsp+0x9e0+0x638 =
  rsp+0x1018, which holds `LocalRangeBridge-v60-candidate.dll`+0xb5cf in swap3 (MEASURED). READ the DLL at +0xb5c9:
  `call qword ptr [rip+...]` with rcx=manager, xmm1=delta, r8d=tick type, r9=tick function, preceded by the frame-pacing
  record: this is `localManagerTickRecorded` (`tools/LocalRangeBridge.cpp` 221-225; INFERRED from the shape, the DLL has
  no symbols here).
- 4. DLL function +0xb3c0 (pdata) pushes 7 registers and subtracts 0x70 (0xa8 bytes): return slot rsp+0x10c8 =
  image+0x570c1c1 (MEASURED swap3). READ image+0x570c1bb: `rcx=[rdi+0x28]` (tick function's target), `call [rax+0x368]`
  (entry [109]). READ `tools/LocalRangeBridge.cpp` 235, 238: the bridge gives the manager a heap copy of its table whose
  entry [109] is `localManagerTickRecorded`.

Whether each link may be replaced by the bridge:
- sort call (0x30c1838): image code. Not allowed (v62).
- entry [7] through component+0x228: heap field per object. Allowed (v60 does it).
- the two calls of the dispatcher (0x2271764 and 0x2272373 in the image; offsets 0xed4 and 0x1ae3 in the copy):
  the copy is the bridge's own memory. Allowed. READ `xref.py`: these are the only two references to 0x2277840 in the
  image's code, and both are inside 0x2270890.
- the manager's TickComponent: READ `xref.py`: image+0x2270890 has no rel32 caller and one absolute pointer, at
  image+0x7496d48 (a class table). It is reached only through a table pointer, and for the range manager that pointer is
  the bridge's heap table already. So in the range world every call of the overlap tick passes through bridge code
  first (INFERRED from the three READ facts above plus: the overlap tick has no rel32 caller and its only absolute
  pointers are the two table entries image+0x7662340 and +0x76df720, READ).

## 2. How a component gets into the list, and when it first ticks

What the list is (READ):
- The manager's step walks an array of "registries" at manager+0xaf8 (8-byte pointers). For each, phase 4 runs when
  `registry+0x190` has bit 2 and `registry+0xbc` < the simulation frame `manager+0x1e0` (image+0x2272300..+0x227231c).
- The dispatcher 0x2277840(registry, -, args, args) first calls 0x22629f0 (re-reads changed masks, below), then looks
  up key 4 in a map at registry+0xc8 (elements of 32 bytes: key at +0, TArray at +8, next at +0x18; hash at
  registry+0x100 / pointer +0x108, size +0x110), and walks that TArray of 24-byte entries:
  +0 object, +8 interface pointer, +0x10 flags (bit 2 tested), +0x14 "native" byte.
  Native entries: `call [[e+8]]+0x38`. Non-native: script function by name (ProcessEvent, vtable +0x230) or, when absent,
  object + PointerOffset from the class's interface list (class+0x208, 16-byte entries) then `call [..]+0x38`.
  A null object is removed in place (image+0x2277abe). The count `[list+8]` and data `[list]` are re-read every
  iteration (image+0x2277928, +0x2277933), so entries appended during the loop are reached in the same loop.
- Eleven dispatchers share this shape, one per key (READ `disp.py`): key 1 entry [4], 2 [6], 4 [7], 8 [9], 0x10 [8],
  0x20 [13], 0x40 [14], 0x80 [11], 0x100 [12], 0x800 [15], 0x2000 [3].
- An object's keys come from its interface entry [2] (image+0x22bdcc0 calls `[..]+0x10`). For both overlap tables entry
  [2] is image+0x2a71380, `mov eax,0x24`: keys 4 (entry [7], the tick, image+0x30c1670) and 0x20 (entry [13],
  image+0x30c3760). Only entry [7] reaches the sort (READ: one call site of the sort).

How an object is added (READ):
- image+0x2262460(registry, actor, bool deferIfNotAttached): if the bool is set and `registry+0x175` is 0 the actor is
  queued in `registry+0x158`; otherwise image+0x2262530 registers it now and, when its flag is set, computes the mask
  (0x22bdcc0) and adds the entry to every key list (0x2262e40, which calls find-or-add 0x227b220 and append 0x2279a20).
- `registry+0x175` is set to 1 at image+0x2264399, where the registry is attached to the manager (stored at
  registry+0x148, appended to manager+0xb18) and its queue is flushed (0x22638a0). So in a running range a new actor is
  added to the lists immediately (INFERRED: the range's registries were attached at setup).
- Callers of 0x2262460: image+0x3072ea0 and +0x3073940 (in two virtuals of an actor class; the first sets actor+0x440=1,
  the second clears it), and +0x2263e89. The registry is a component found on another actor through vcall +0x650
  (GetComponentByClass shape) and checked against a class (0x22b7ae0). Which engine event calls 0x3072cd0 (BeginPlay,
  PostInitializeComponents, or a Spectre hook) is NOT ESTABLISHED.

Timing (INFERRED from the READ loop structure, nothing measured):
- 0x2270890 runs a fixed-step loop: accumulator `manager+0x1cc` against step `manager+0x1c8`, frame `manager+0x1e0`
  incremented at image+0x2272154, back-edge `jmp 0x22720f1` at image+0x2272667. Phases per step (byte manager+0x200):
  2 (key 1), 3 (key 2), 4 (key 4, the overlap tick), 5, 6. One TickComponent call runs zero or more steps.
- The native spawn operation compares its machine's frame with 0x2255f40() before spawning
  (`tools/pending/abilities2/placed-and-targeted.md` 1.2), so spawns happen inside the steps, i.e. inside the bridge's copy.
- So a component registered in phase 2 or 3 of a step ticks in phase 4 of the same step; one registered in phase 5 or 6
  ticks in the next step, which can be in the same TickComponent call. One registered during phase 4 (an overlap event
  spawning something) ticks later in the same phase-4 loop, because the loop re-reads the list. The overlap tick does run
  script synchronously: it calls image+0x30c3d80, which calls ProcessEvent (`call [rax+0x230]` at image+0x30c3ea0) (READ).
- Not established: which phase runs ability state machines; the manager's tick group; whether any spawn really happens
  during phase 4. Nothing in the logs times spawn against first tick.

## 3. Candidate hook points that write nothing into the image

### A. The two dispatcher calls inside the bridge's copy of the manager tick (recommended)
- What is written: in the bridge's copy (image+0x96b0000, bridge memory), the rel32 of the calls at copy offsets 0xed4
  and 0x1ae3 points at a 16-byte thunk in the same copy (LocalNativeCopy's existing CallOverride mechanism) that jumps
  to a bridge function with the dispatcher's signature (rcx registry, rdx, r8 args, r9 args). That function, while a range
  is configured, walks the registry's key-4 list (the same reads the dispatcher makes, READ 0x227786f..0x22778de) and,
  for each entry whose object is live, whose `[e+8]` is object+0x228, whose `[object+0x228]` is image+0x7662308 or
  +0x76df6e8, and whose actor is in the range world, writes component+0x228 (heap field, as v60 does). Then it calls the
  image's dispatcher 0x2277840 unchanged. Before walking it should also cover objects whose mask is about to change:
  either look at the registry's changed-mask list (registry+0x138, count +0x140) or call image+0x22629f0 first
  (INFERRED harmless: the dispatcher calls it first anyway and it empties the list, READ image+0x2262e07).
- When it takes effect: immediately before every phase-4 dispatch of every registry, in every step, both in the forward
  path and in the re-simulation path. A component registered at any time before that dispatch is covered before its
  first tick.
- The one gap: a component added during the phase-4 loop itself is reached later in the same loop without passing the
  walk. Close it in bridge memory too: point entry [8] of the bridge's two tables (`localOverlapTable[type][8]`, today the
  copy) at a bridge function that calls the guarded copy and then repeats the walk for the registry being dispatched
  (cheap: only when the list's count changed). Every guarded tick then sweeps right after itself, so anything spawned by
  an overlap event is covered before the loop reaches it. What stays open: an entry appended during the tick of some
  OTHER key-4 implementer that is not an overlap component (not established that one exists; see below).
- Removal: the copy is never unmapped and is reused across range sessions (READ `tools/LocalNativeCopy.h` 50-54), so
  the overrides stay; the bridge function passes straight to 0x2277840 when no range is configured. Leaving the range
  keeps v60's restore of component+0x228 for every binding (`tools/LocalOverlapIdentity.h` 306-310).
- What could go wrong:
  1. `LocalNativeCopy::create` refuses an override that is used other than exactly once (READ LocalNativeCopy.h, the
     `overrideUses[i]!=1` test). 0x2277840 is called twice in the copy, so the rule needs an expected count.
  2. A verified copy is reused for the process lifetime and `create` returns early when it exists (READ 50-54), so the
     overrides must be in the first creation (`installNativeLocal`, LocalRangeBridge.cpp 231); a copy made without them
     cannot get them later in that process.
  3. The bindings table holds 256 (`localOverlapBindings`, LocalOverlapIdentity.h 9, 55); when full, installation is
     skipped silently (`if(slot>=256)continue;`). With per-spawn coverage this limit is reachable in a long session; it
     should log and must be sized or recycled deliberately.
  4. Reading the map wrongly would miss entries. A run can check it: log, per registry, the key-4 count and how many were
     already guarded, and after each dispatch count entries still on the image table in the range world (that number
     must stay 0).
  5. Other classes may also be in key-4 lists. A census at range setup (class of every key-4 entry) settles whether the
     gap in A's last point exists.
  6. Thread: all five faults are on the game thread (MEASURED); the dispatcher runs where the manager's tick function runs.

### B. The world's actor-spawned delegate
- READ: the deferred spawn image+0x5981600 takes the world in rcx (saved at [rbp-0x70], image+0x5981659) and near its end
  calls image+0x1b2ea50 twice with that world: `world+0x398` before image+0x55dc1f0 (image+0x5982b68), and `world+0x350`
  after image+0x3b509b0 (image+0x5982c10), the actor in rdx. image+0x1b2ea50 is a multicast broadcast: lock count +0x14
  incremented, invocation list TArray at +0 walked from the last element, 16-byte elements {instance pointer, size},
  `call [[instance]+0x50](instance, actor)`, a false result leads to compaction (0x1a33b90).
- INFERRED (UE 4.27 order): +0x398 is the pre-initialization broadcast, +0x350 is OnActorSpawned; 0x55dc1f0 is
  PostSpawnInitialize.
- A hand-made entry would mean appending to an engine TArray with the engine's allocator, allocating an instance the
  engine later frees with its allocator, and supplying an instance table whose every slot the engine may call (execute
  +0x50, plus destruction, compaction and handle slots whose positions are not established). That is recreating an engine
  type; not recommended.
- Timing problem: the native spawn operation uses deferred construction (abilities2 note 1.2, step 4 and the finish
  0x338a9b0), so the broadcast fires before FinishSpawning. Components added by a Blueprint construction script do not
  exist yet then. INFERRED from `logs/range-objects.tsv`: most overlap components share one encrypted name (native
  default subobjects), but `DetonationOverlapComponent` (index 54659) and `FlashOverlapComponent` (56253) have plain
  names (Blueprint-added). So B would miss some.

### C. The bridge's existing per-frame code
- READ: `localManagerTickRecorded` (LocalRangeBridge.cpp 221-225) runs once per manager TickComponent call. The flight
  recorder's frame count is incremented there (`blackBoxFrame`, LocalBlackBox.h 138-147), so it counts TickComponent calls,
  not simulation steps (one call runs zero or more steps, READ section 2). The window timer (LocalRangeBridge.cpp 1048, 50 ms)
  is coarser still.
- A sweep there runs before the copy, so it cannot see actors spawned inside the copy's steps, and those can tick in the
  same call (section 2). Certainty is low. Cost: the object array is 60,846 entries in `logs/range-objects.tsv` (MEASURED)
  and is said to reach about 300,000; a full walk per frame is the v60 setup sweep each frame. Cheaper sources exist (each
  registry's list at registry+0x118, or the key-4 lists themselves) but then A is the better place for the same walk.
  A high-water mark of the object array does not show reused indices (INFERRED from UE's free list).

### D. The native spawn operation
- READ (abilities2 note 1.2): operation class table at image+0x76a4f80 (117 entries), slot 112 = image+0x338a1a0 (spawn),
  which calls 0x5981600 and, unless op+0x168 is set, the finish 0x338a9b0 directly; the reflected native 0x378b220 is
  `jmp 0x338a9b0` (the script "finish spawning").
- Hook without image writes: give each operation object a heap copy of its table with slot 112 wrapped (call the
  original, then install on the actor's components), and wrap the finish function object's +0x108 pointer like v60's spawn
  function. Takes effect right after the actor is finished, before any later dispatch, also inside phase 4.
- Limits: the operation objects must be found (they are instanced per ability; a sweep is needed at setup and whenever
  abilities are granted, not established when that is); and 0x5981600 has 25 direct callers in the image (READ
  `xref.py`), so other native spawns are not covered.

## 4. Ranking

By certainty that a component can never tick unguarded, then by how little changes:
1. A with the post-tick walk on the bridge's own table entry: every phase-4 dispatch in the range world passes through it
   (READ chain); open only for entries added during a non-overlap key-4 implementer's tick (census decides). Changes: one
   override rule in LocalNativeCopy, two thunks in the copy, two bridge functions, the entry [8] of the bridge's two tables.
   No new kind of write (component+0x228 only).
2. A without the post-tick walk: open for anything spawned from an overlap event during phase 4.
3. D plus v60's script-function wrap: covers spawn operations and script spawns at the moment they finish; misses the
   other 23 callers of 0x5981600 and any operation object not yet found.
4. B: covers every SpawnActor, but too early for Blueprint-added components under deferred construction, and needs a
   hand-made engine delegate instance.
5. C: misses in-step spawns; the most expensive.

## Not established
- Which engine event calls the registering virtual image+0x3072cd0, and in which phase ability state machines run.
- Whether any class other than the two overlap components is in a key-4 list.
- The names behind world+0x350 / +0x398 (UE 4.27 order is the only basis).
- The tick group of the manager's tick function.
- The measured delay between a spawn and its component's first overlap tick.
- Whether the registry's +0x118 list holds every registered object (only its use in 0x22629f0 was read).

## Second reading

A second reader checked this note on 2026-11-29. Only files were read and nothing was launched. The helpers are in the
scratchpad `v63\` folder: `r2b_slots.sh` (frame slots of the five dumps), `r2b_xref.py` (rel32, rip-relative
and absolute references), `r2b_tbl.py` (the two interface tables), `r2b_loop.py` (exits of the step loop) and
`r2b_dll.py` (disassembles the bridge DLL).

Confirmed:
- C1, MEASURED with the dump reader in all five dumps (kits1, barrier1, swap2, swap3, swap4):
  - [rsp+0x3f8] is image+0x30c183d. [rsp+0x928] is image+0x2277981. [rsp+0x938] is 0x47c3c2da1859da13.
  - [rsp+0x9d8] is image+0x96b1ae8. [rsp+0x1018] is LocalRangeBridge-v60-candidate.dll+0xb5cf, with the DLL at
    0x72fa0000 or 0x66550000 (`--modules`). [rsp+0x10c8] is image+0x570c1c1.
  - READ: the frame sizes are 0x528 (tick), 0xa8 (dispatcher), 0x638 (image+0x2270890) and 0xa8 (DLL +0xb3c0:
    seven pushes, then sub 0x70). The DLL has `call [rip+..]` at +0xb5c9, and the image has `call [rax+0x368]` at
    +0x570c1bb.
  - READ NativeCopyMetadata.h:196 and :343. Copy offset 0x1ae3 is the original site 0x2272373, the forward step
    path. All five faults came through this site.
- C2, MEASURED: the fault's r15 minus [rsp+0x900] is 0x228 in all five. READ: r14 is not written between
  0x30c1670 and the save at 0x30c17d9. Correction to the evidence: entry [0] of 0x76df6e8 is image+0x3523a38, not
  0x30e49cc (READ `r2b_tbl.py`). It is also `sub rcx,0x228`, so the conclusion stands.
- C3, READ with my own scan:
  - 0x2277840 has exactly two callers, call@2272373 and call@2271764.
  - 0x30c1670 has no rel32 or rip-relative reference. Its only absolute references are 0x7662340 and 0x76df720.
  - 0x2270890 has only one reference, the absolute pointer at 0x7496d48.
  - 0x30e30a0 has one caller, call@30c1838. 0x5981600 has 25 rel32 callers.
- C4, READ:
  - LocalNativeCopy.h:90 rejects an override unless it is used exactly once.
  - Lines 53-54 return early when a verified copy exists, and they ignore the overrides passed.
  - NativeCopyMetadata.h has exactly two relocations to 0x2277840 (lines 196 and 343).
- C5, READ:
  - The loop re-reads count and data at 0x2277928 and 0x2277933.
  - The tick calls 0x30c3d80 at 0x30c2909. 0x30c3ea0 `call [rax+0x230]` is inside 0x30c3d80, through the branch
    at 0x30c3e31.
  - Registration: 0x2262460 queues the actor only when its flag is set and registry+0x175 is 0. A key list is
    filled at 0x22629c3-0x22629d4, and only when the flag (r12b) is set. The caller at 0x3072e97 passes 1, and the
    caller at 0x3073937 passes 0.
  - INFERRED, not demonstrated: that an overlap event really registers a component during the loop.
- C7, READ: the world is saved at [rbp-0x70] (0x5981659), the only store to that slot. Then come the broadcast
  of +0x398 (0x5982b68), then 0x55dc1f0 (0x5982ba0), then 0x3b509b0, then the broadcast of +0x350 (0x5982c10).
  The broadcast routine 0x1b2ea50 matches the note: 16-byte elements walked backward, `call [[e]+0x50]`, and a
  tail jump to 0x1a33b90 on a false or empty result. The names are still INFERRED.

Corrections:
- C6 (PARTLY), READ `r2b_loop.py`. The step loop is image+0x22720f1..0x227266b. Its only exits are 0x227219a
  (to 0x227266c) and 0x2272654 (to 0x227273d), and nothing jumps into it from outside. Inside one step only
  phases 3, 4 and 5 run (0x22721d5, 0x22722cd, 0x2272428). Phase 2 runs once per call before the loop: it is set
  at 0x2272004, and the key-1 dispatcher 0x2277270 is called at 0x22720c3. Phase 6 runs once per call after the
  loop (0x227276b). The image skips phases 2 and 6 when manager+0xb80 is set (0x2271ffe, 0x2272744). These are
  the two gates that LocalTickSpec replaces with no-ops (gates 0x176e and 0x1eb4), so in the copy both always run.
- The basis for "spawns happen inside the steps" is weaker than the note states. The spawn operation compares a
  frame number with 0x2255f40(), and a frame comparison does not show where the operation runs. Which tick
  function runs ability machines is still not established. The conclusion "a sweep before the copy can miss a
  spawn" still holds as a possibility. It is not shown to happen.
- MEASURED: logs/range-objects.tsv has 60,846 rows, but its highest index is 84,444. The object array therefore
  has at least 84,445 slots, not 60,846.
- Section 3D says 25 callers, and the ranking says "the other 23". 25 is READ. Which caller is the wrapped script
  spawn is not established.
- The summary's "entry [8] of the bridge's two tables" means array index 8 of `localOverlapTable[type]`.
  The array starts at table[-1], so that index is interface entry [7] (LocalOverlapIdentity.h:332, and the
  harness check at tests/overlap-projectile-harness.cpp:196). It is not interface entry [8] (key 0x10).

Missed by the note, and a design would trip over each:
1. The bridge installs its manager table on one manager per process at a time (LocalRangeBridge.cpp:227,
   `if(nativeLocalManager)return nativeLocalManager==manager;`). The claim "every range overlap tick passes
   through bridge code" therefore also needs two things: the range world has exactly one such manager, and every
   registry that holds range components is in that manager's +0xaf8 array. Neither is established. A run-time
   check should count the managers whose table is image+0x7496d48.
2. Between range setup and the table swap, and after `removeNativeLocal` (lines 148-149), the image tick runs
   directly. A cannot cover those windows.
3. installOriginalOverlapComponents walks the whole object array even when it is given an owner
   (LocalOverlapIdentity.h:43). A per-dispatch walk must not call it. It needs a new routine that writes
   component+0x228 from the key-4 entries and records the binding.
4. 0x2262530 has two more callers besides the ones the note names: 0x22b7950 outside the registry code, and the
   recursive 0x226271b and 0x2262935. Registration therefore has at least one more route. A covers it anyway,
   because it reads the lists.
5. The bridge's table copy holds table[-1..19] (21 qwords, LocalOverlapIdentity.h:7, 332). The image's slot [20]
   holds a different adjustor thunk: image+0x30e4948 in one table and image+0x3523a2c in the other, both
   `sub rcx,0x30`. This is existing v60 behaviour. It matters only if any caller uses entry [20] or later through
   this pointer, and that is not established.
6. The faulting component's heap memory is not in the dumps ("not in the dump" for the manager and the component
   at swap3). That the component held an image table is INFERRED from the image tick being on the stack.
