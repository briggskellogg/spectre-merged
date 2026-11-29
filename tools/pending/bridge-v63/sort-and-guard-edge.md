# The overlap sort (image+0x30e30a0) and the edge of the bridge's guard

File-only research, November 28-29. Nothing was launched. No existing file was changed.
Labels: READ = from the saved image (`runtime/client-image.bin`) or source, with address or file:line.
MEASURED = from a log or crash dump, with the file. INFERRED = a conclusion, with what it rests on.
Addresses are image+RVA. Scratch scripts used: `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63\` (`dumps.py`, `sim.py`, `netname.py`, `writes.py`, `ent.py`, `rttivt.py`; `vt.py` there was overwritten by another process during this work and is not mine any more).

Saved image base (READ): 0x7ff7831e0000, from entry [7] of image+0x7662308 minus 0x30c1670 (the same holds for image+0x76df6e8).

## Short answer

- The sort is the engine's introsort (UE4 `Algo::IntroSort` shape) over an array of actor pointers. Its key for each actor is `actor->GetNetDriver()->GuidCache->GetNetGUID(actor)`, ascending, signed compare. It is not stable. (READ, details below.)
- The null `rax` at image+0x30e365e is the return value of image+0x55e01b0, which has the shape of `AActor::GetNetDriver`: for an actor whose `NetDriverName` (+0x108) is GameNetDriver it returns `GetWorld()->NetDriver` (world+0x48), with `GetWorld` taken per element through its own virtual at vtable+0x170. It is not a global. +0x158 of the driver is the identity (GUID) cache pointer. (READ)
- The two bool arguments are not read by any path of the sort or its heap-sort fallback. (READ) What they meant in the source is not established.
- Writes: the sort writes only its stack and the array, except that building a weak pointer to an actor can assign the actor a serial number (a locked write into the engine's object array item and a global counter). It allocates nothing. Its virtual calls are `GetWorld` (0x170), `IsFullNameStableForNetworking` (0x1e0) and `IsSupportedForNetworking` (0x1e8). The ones read for actors only read flags and outers. (READ, with limits listed below.)
- Under the guard the lent DemoNetDriver's cache is, as far as can be told, empty. Every actor then gets key 0. With all keys equal, the sort still moves elements: for 2 to 8 elements it moves the first element to the end; for 9 or more it swaps element 0 with element n/2. (READ for the algorithm; the empty cache is INFERRED.)
- On a networked client the original order would be ascending server-assigned GUID. That is not the order the range gets now. Whether the original practice range had a net driver at all is not established.
- Every condition under which the guard declines is also a condition under which lending would not have prevented the fault, except one: count above 4096. (READ and INFERRED, per-condition table below.)
- In all five sort-fault dumps the array held exactly 2 actors and the fault was the very first comparison. The heap is not in the dumps. Element A's class is not established. Element B is identified from the bridge log in each run. (MEASURED)

## 1. What the sort does

### Arguments and the early return

- READ 0x30e30a0: `cmp edx,2 ; jl 0x30e3628` and 0x30e3628 is `ret`. A count below 2, negative included, returns before anything is touched.
- READ, call site 0x30c1822-0x30c1838 in the tick: `rcx = r13` (data pointer of a local copy of the component's actor list, `[[r15+0x28]+0x118]` copied at 0x30c1780-0x30c17be), `edx = esi` (its count), `r8b = byte [rsp+0x78]`, `r9b = 0`. (Same as `tools/pending/bridge-v62/notes.md` line 186.)
- READ: the bools go to `esi`/`r14d` (0x30e30d3, 0x30e30db) and to `[rsp+0x20]` (r9b) and `[rsp+0x21]` (r8b) (0x30e30f9, 0x30e3102). They are reloaded at 0x30e350e/0x30e351d and 0x30e396d/0x30e3972 and passed in r9/r8 to the heap sort at 0x30e3c40 (0x30e35bc-0x30e35c6). The heap sort overwrites r8 before reading it (0x30e3c9e) and never reads r9 (READ, whole body 0x30e3c40-0x30e3db8). No comparison in the sort reads them. So in this build they select nothing.
- MEASURED: in all five sort-fault dumps both bytes are 0 (`dumps.py`, "bools a=00 b=00").

### The algorithm (READ)

- 0x30e30ea-0x30e3129: `MaxDepth = (int)(logf(count) * 2)` (`cvtdq2ps`, call 0x6f90446 = an import thunk, `addss xmm0,xmm0`, `cvttss2si`).
- 0x30e3118-0x30e312c: a 0x2e8-byte memset of a stack array after one 24-byte entry at rbp-0x50: 32 entries of {Min, Max, MaxDepth}, the UE4 introsort recursion stack. The first entry is {array, array+count-1, MaxDepth}.
- 0x30e317f: if `MaxDepth == 0`, heap sort 0x30e3c40 on the sub-range.
- 0x30e3187: if the sub-range has 8 or fewer elements, the "bubble" path at 0x30e3629: for `Max = Min, Item = Min+1 .. Current.Max`, `if key(*Max) < key(*Item) then Max = Item` (0x30e3927-0x30e3939, `cmp edi,eax ; cmovge rcx,r14`), then swap `*Max` with `*Current.Max` and decrement `Current.Max` (0x30e3945-0x30e3967).
- Otherwise partition: swap `Min[count/2]` with `Min[0]` (0x30e3196-0x30e31b6), scan from the left while `!(key(pivot) < key(*Inner.Min))` (inlined, 0x30e31c0-0x30e34b3), scan from the right while `!(key(*Inner.Max) < key(pivot))` (call 0x30c2c10, 0x30e34c2-0x30e34d8), swap, repeat; then save the bigger half on the stack and continue with the smaller (0x30e34f4-0x30e35b6), the UE4 rule.
- The comparison is `key(a) < key(b)`, signed 32-bit (`jge`, `cmovge`, and `setl` at 0x30c2c66).
- The function body ends with the `jmp 0x30e35cb` at 0x30e3978. 0x30e397d is a misdecode at the boundary.
- Every call target in 0x30e30a0-0x30e3978: 0x6f90446 (logf thunk), 0x6f821b2 (memset), 0x55e01b0 (x4), 0x58305a0 (x8), 0x38f48f0 and 0x392f5c0 (serial-number overflow report, x4), 0x30c2c10 (predicate), 0x30e3c40 (heap sort), 0x6f7fae0 (stack cookie check), and the virtuals `[vtable+0x1e0]` and `[vtable+0x1e8]` (x4 each). (READ, `sort1.txt`/`sort2.txt` in the scratch folder.)
- The "helpers" at 0x30e3980 and 0x30e39c0 are not called by the sort. Each is a small separate function: call a class getter (0x3562720, resp. 0x3561ba0), then compare `[class+0x40]` depth and `[class+0x38]` chain, the shape of an `IsA` test. (READ) What classes they test is not established.

### The key: GetNetGUID through the element's own driver (READ)

For each element X the sort runs (inlined at 0x30e31cd-0x30e3329 and three more copies; out of line in 0x30c2c10 -> 0x5a30750):

1. `driver = 0x55e01b0(X)`. 0x55e01b0: copies `X+0x108` (8 bytes) and `X+0x110` (4 bytes), calls `X->vtable[0x170]` (GetWorld), then tests "low dword of the name is 0 and high dword equals the GameNetDriver value" (the value comes from a table: `[image+0x8e26728 + [image+0x8e8e840]]`). If equal: returns `world ? [world+0x48] : 0` (0x55e01fc-0x55e020a). If not: returns `0x5d26730(GEngine at [image+0x8f01f30], world, name)`. 0x5d26730 finds the world's context in the engine's list (`engine+0xdf8`, count `+0xe00`, match `context+0x2a0 == world`) and scans that context's active driver list (`+0x240`, count `+0x248`, stride 16) for a driver whose name at `+0x198/+0x19c` matches, else returns 0. This is the shape of `AActor::GetNetDriver` and `UEngine::FindNamedNetDriver` (INFERRED from shape).
2. `cache = [driver+0x158]` (0x30e365e / 0x30e31db / 0x30e3345 / 0x30e37c4 and 0x30c2c35). A null driver faults here, reading 0x158. This is the instruction in all five dumps.
3. A weak pointer {object index `[X+8]`, serial} is made. The serial is read from the dword at the object's item in the global object array (chunk table at image+0x8d81550, obfuscated count at image+0x8d81560, 24-byte items). If it is 0, a new serial is taken by `lock xadd` on the counter at image+0x8d81538 and stored by `lock cmpxchg` into the item; a new value of 1000 or less (wrap) is reported through 0x38f48f0 and 0x392f5c0 and a byte at image+0x8e7d9b1 is set. This is the shape of `FUObjectArray::AllocateSerialNumber` with `START_SERIAL_NUMBER` 1000 (INFERRED from shape).
4. Lookup of the weak pointer in the map at `cache+0x50` (0x58305a0: a TSet FindId: empty when `[set+8] == [set+0x34]`, hash at `+0x38`/`+0x40`, size `+0x48`, 20-byte elements; key compare 0x1b37180). If found and the value dword at element+8 is above 0, the value is the key.
5. If not found or 0: call `X->vtable[0x1e0]`; if false call `X->vtable[0x1e8]`; if either is true, look up again and take the value (0 if absent); else 0.

This is exactly stock `FNetGUIDCache::GetNetGUID` with `SupportsObject` inlined (look up; else `IsFullNameStableForNetworking() || IsSupportedForNetworking()`; then `FindRef`) (INFERRED from shape). Consequence (READ from the control flow): the virtual calls never change the result. The key is the cached GUID value if the cache has the actor, else 0.

### What an unknown object yields, ties, stability

- Unknown object: key 0 (READ, steps 4-5).
- Ties: in the 2-8 path the first of equal maxima is kept (strict `<`), then swapped to the end. In the partition, equal keys stop neither scan. The sort is not stable. (READ)
- Simulated from the read algorithm (`sim.py`): with all keys 0, n = 2..8 gives `bcd..a` (the first element moves to the end, the rest keep their order); n >= 9 gives element 0 and element n/2 swapped and nothing else moved.

## 2. Does the sort write, allocate, or run gameplay?

- Array: swaps within [Min, Max] (READ).
- Own stack: the 0x3e0-byte frame and the recursion stack (READ).
- Object array item serial and the global serial counter: written only when an actor has no serial yet (READ, step 3; also in 0x3bfb9c0 at 0x3bfba30/0x3bfba80, called by 0x5a30750). This is engine state, written the same way on a networked client. It is not a write by the bridge and not into image code.
- No allocation: no call to an allocator in the sort, the predicate, GetNetDriver, FindId, the key compare or FindNamedNetDriver (READ, the call lists above; 0x58305a0 and 0x5d26730 write only their output slot and stack).
- Virtual calls on each element: GetWorld (0x170), and, because the lent cache holds nothing, 0x1e0 and 0x1e8 on every element in every comparison.
  - READ vtables (entries resolved through `runtime/acid-overlap-native-v44a.json` and `runtime/spawn-operation-objects-v42d.json`; that session's base 0x7ff7a32b0000): `BP_Spectre_Pawn_FT_C` (vtable image+0x768d610), `BP_SpectreShootingRangeController_C` (image+0x768a948), `Default__BP_AreaControl_Secondary_AcidPuddle_C` (image+0x769fb08): [0x170] = 0x55d0980, [0x1d8] = 0x55eb850, [0x1e0] = 0x3b5bfc0, [0x1e8] = 0x1a12fa0.
  - 0x55d0980 (GetWorld): reads flags of the actor and its outer and the object-array flags; calls 0x5555670 (finds the typed outer of class ULevel through 0x6053cd0, a class getter) and returns `[level+0xb0]`. Reads only (READ). The class getter can register its class on its first call ever (INFERRED, stock StaticClass behaviour; by range time it has run).
  - 0x3b5bfc0 (IsFullNameStableForNetworking shape): `outer->vtable[0x1d8]()` then `this->vtable[0x1d8]()`. 0x55eb850 (actor's 0x1d8): flag tests and 0x5555670; reads only. The level's own [0x1d8] was not resolved: no ULevel object is in the saved dumps and the image has no RTTI names. UObject's [0x1d8] (0x3b5bf40) calls 0x3bd1e90, which calls 0x3bcbfc0 (an archetype lookup under a lock; on a miss it computes through 0x3bcb420). Whether that path can write an engine cache was not followed to the end. Not established.
  - 0x1a12fa0 (actor's IsSupportedForNetworking): `mov al,1 ; ret`.
- Nothing in these paths calls script, events or gameplay code (READ for the functions listed). The limit: only three actor vtables were resolved. A native actor class that overrides 0x170, 0x1d8, 0x1e0 or 0x1e8 would run its own code. Not checked for every class.
- So the guard's premise "it only reads" holds for the array order, the driver and the cache. It does not hold in the strict sense for the object array (serial assignment). That write is the engine's own and is idempotent per object (INFERRED).

## 3. What the sort obtains under the guard

- READ `mod/prepare-local-identity-cache.js` lines 6-7: it refuses unless the world is standalone with no NetDriver and no DemoNetDriver, then makes `new UDemoNetDriver(GWorld)` once and keeps it in `global.localOriginalIdentityCache`. No InitBase, no connection, no recording.
- READ `tools/LocalOverlapIdentity.h` lines 314-326: the bridge accepts exactly one DemoNetDriver whose outer is the world, with `+0x158` set and `+0x90` zero.
- INFERRED (stock UNetDriver constructor creates the cache; nothing found that registers objects in it, since only replication and package-map code assign GUIDs and this driver is never initialised or ticked): the cache is empty. NOT MEASURED: no run has read the map at cache+0x50.
- (a) Objects the cache knows: their GUID value. In practice none are known (INFERRED above).
- (b) Unknown objects: 0.
- So in the range every key is 0. The result is the fixed permutation above: for the counts measured, the first actor moves to the end.
- MEASURED `logs/range-bridge.log`: 76 lines "Original overlap identity cache used": count=2 (18), 3 (5), 4 (6), 5 (34), 6 (13). The line is capped at 12 per range entry and declines are never logged (READ `LocalOverlapIdentity.h` line 39, line 33). So no decline has ever been observable in the logs.
- After the sort the tick compares the sorted copy with the stored list by `memcmp` and, if different, sets `[[rdi+0x120]+0x98]` and `[[[rdi+0x120]+0x78]+0x2212]` and copies the list (READ 0x30c183d-0x30c18cd). With constant keys, the same gathered order gives the same sorted order each tick. A change of gathered order alone then reads as a change. With distinct GUIDs it would not. (INFERRED; whether the gathered order is stable from tick to tick is not established.)
- The original on a networked client (INFERRED from the read key): replicated actors carry GUIDs assigned by the server, so the list would be ordered by ascending GUID, with actors unknown to the client's cache (key 0) first. That is a canonical order. The range's order is not that order whenever two or more actors overlap. Not established: what reads the order of this list downstream, and whether the original practice range ran with a net driver (a standalone original would have hit the same fault).

## 4. The guard's decline path

The guard (READ `tools/LocalOverlapIdentity.h` lines 18-33) declines and calls the game's sort unguarded unless all hold. For each: can it fail in the range, and would lending have helped?

| Condition (line) | Can it fail for range objects? | If declined, what the game's sort does | Would lending have avoided the fault? |
|---|---|---|---|
| count > 1 (20) | Yes, count 0 or 1 | Returns at once (READ 0x30e30a0) | No fault either way |
| count <= 4096 (20) | Not seen: measured counts 2-6 (log); the five crash lists held 2 | Faults at the first comparison (0x30e31db, the >8 path) | **Yes. The only condition where declining loses something lending would give** |
| world live (21) | Only after the world is gone (INFERRED) | Faults if count >= 2 | Lending into a dead world is not possible |
| driver live (22) | If the DemoNetDriver were collected. Whether the script's reference keeps it alive is not established | Faults if count >= 2 | Lending a dead driver reads freed memory |
| world+0x48 == 0 (23) | Only if something else attached a driver | Runs with that driver, no fault (if it has a cache) | Not needed |
| driver+0x158 set (24) | Only if the driver's cache were released (INFERRED) | Faults | No: the sort would fault reading cache+0x50 |
| element non-null, live (27) | A null element faults in the original as well (`movsd xmm0,[rcx+0x108]` at 0x55e01b6). A collected element is a dangling pointer | Faults / undefined | No |
| element's GetWorld == range world (28) | GetWorld is null for a CDO, or when the outer is being destroyed or unreachable (READ 0x55d0980). An actor in another world is not expected in the range (INFERRED) | GetNetDriver returns null or that world's driver | No: the sort uses the element's own world, not the range world |
| NetDriverName == "GameNetDriver" (29) | MEASURED: the Pawn, the range controller, the SpectreOverlapActor CDO and the acid puddle CDO all hold the same name {0, 0x0ffd022d} at +0x108 (v44a dump, `netname.py`), and element A in all five crash dumps held GameNetDriver (below). READ: the script bundle has no "NetDriverName" text. Not checked: every native actor class | `FindNamedNetDriver` returns null in a standalone world (INFERRED: no named driver registered); fault | No: the lent driver is not in the world context's driver list |

INFERRED from the table: apart from count > 4096, the guard declines exactly when the original sort would fault even with a driver lent. The checks reproduce, element by element, the conditions under which `GetNetDriver` returns world+0x48 of the range world.

Elements are actors: the sort calls the non-virtual `AActor::GetNetDriver` shape on each (READ), so the static element type is an actor pointer (INFERRED). Which actors can be in a list: any actor whose primitive the owning component accepts (bodies, projectiles, placed objects, area actors, the dummy). The `logs/range-objects.tsv` listing (written Nov 28 20:43) holds only class default objects and archetypes of the two component classes (owners include weapons, items, projectiles, placed objects, walls, area actors, `JS_SwapBeacon`) and no live bodies (0 rows `BP_Spectre_Pawn_FT_C_`) and no DemoNetDriver instance, so it cannot show live list members. `JS_SwapBeacon` is a JS actor class, not an online-beacon net driver user (READ: its class is not under OnlineBeacon in the listing). No beacon or extra net driver instance is in the listing (READ).

What the decline path could do instead of the unguarded call. Not chosen here.

1. **Call the game's sort anyway (v60 now).** Consequence: in a standalone world with count >= 2 it faults at the first comparison, every time (READ: the first comparison happens unconditionally and every element's driver is null). The exception is world+0x48 already set. Faithful to the original code. It is a crash, not a fallback.
2. **Return without sorting.** Consequence: no crash. The list keeps its gathered order instead of the permutation the original code produces with the lent cache. **Invents behaviour**: skips an original step.
3. **Lend anyway.** Consequence: identical to lending for count > 4096. For every other condition it does not stop the fault (table). Lending into a dead world or driver is a use-after-free. Not invented for count > 4096; useless otherwise.
4. **Skip the rest of the tick for that component this frame.** Consequence: no crash; overlap changes for that component are not processed that frame. **Invents behaviour.**
5. **Sort by another key (pointer, object index).** Consequence: no crash; a canonical order. **Invents behaviour**: neither the original client nor the lent cache produces that order.
6. **Make the missing driver exist for the failing case** (for example register the lent driver under the other name, or lend into another world). **Invents state.** Not supported by anything measured.

## 5. The five sort-fault dumps

MEASURED with `dumps.py` (my reader of the minidumps under `%LOCALAPPDATA%\Spectre\Saved\Crashes`). Thread ids match the bridge log of each run.

| Run (dump id) | thread | array (= r13 = r14 = Min) | count | A = rdi (slot 0) | B = r12 (slot 1) | tick r15 |
|---|---|---|---|---|---|---|
| kits1 (41AC6547...) | 144604 | 0x136c06def60 | 2 | 0x13282227090 | 0x135dd5ea060 | 0x135da24bfa8 |
| barrier1 (42A3CE4E...) | 138960 | 0x24dba1193b0 | 2 | 0x24cc99dbaf0 | 0x24a0fb5a060 | 0x24d2fd0d128 |
| swap2 (1243A4D4...) | 37684 | 0x1ba49131d20 | 2 | 0x1b722660100 | 0x1b713b8f010 | 0x1b72f64a1e8 |
| swap3 (558574B9...) | 33084 | 0x15f759855d0 | 2 | 0x15faeba9070 | 0x15cc56940c0 | 0x15fabce41a8 |
| swap4 (3AB3E772...) | 11984 | 0x248b9c3d120 | 2 | 0x248cd237090 | 0x248c8f540c0 | 0x246692ba4a8 |

- Register roles: at 0x30e365e in the 2-8 path, r14 = the Max slot, rsi = the Item slot, rdi = `*r14`, r12 = `*rsi`. r13 still holds the tick's array pointer (callee-saved, not yet overwritten), r15 is the tick's. (READ 0x30e3640-0x30e365e)
- Count: the first recursion-stack entry at rbp-0x50 is {Min, Min+8, MaxDepth 1}, so count 2. The tick's array copy on the stack (entry+0x90) holds num=2, max=2. StackTop still points at that first entry and r14 = Min, rsi = Min+8: the very first comparison of the sort.
- Return address at the sort's entry: image+0x30c183d in all five (the game's own tick).
- Element A's NetDriverName: the getter stores the element's name at the caller's [rsp+0]: {0, 0x0342022d} (kits1), {0, 0x0cdf022d}, {0, 0x13c7022d}, {0, 0x1914022d}, {0, 0x1921022d}. rcx = the session's GameNetDriver value with its low byte replaced by `sete cl` = 1, and dl = 1. So in all five A carried GameNetDriver and the getter returned via world+0x48. r9 = a class object and r8 = r9+0x38 in all five, the pattern of 0x5555670: A's GetWorld reached the level lookup. Whether A's world was null or its world+0x48 was 0 cannot be told from the registers (INFERRED: the latter, standalone).
- Memory: the array, A, B and the tick's object are **not in the dumps** (`--mem` and `dumps.py`: "not in the dump"). The dumps hold about 5.1 MB in about 3,780 regions: stacks and little else. The class or name of A and B cannot be read from the dumps.
- From `logs/range-bridge.log` (MEASURED, same thread ids):
  - kits1: B 0x135dd5ea060 is the pawn the controller had last (line 79138; the run had four pawns over its range entries). A is in no log line.
  - barrier1: B 0x24a0fb5a060 is an actor spawned through the wrapped script spawn function, given an ability overlap interface (type 1) at line 80114. Its class is not logged. A is in no log line.
  - swap2, swap3, swap4: B is the first body the controller possessed (lines 87814, 88338, 88867). Possession then moved to the second body (lines 88007, 88531, 89026). A is in no log line and is neither body.
  - The crashing component (the tick's r15, or r15-0x228) is in no log line: consistent with a component the bridge never installed.
- Not read: the run blackbox files `logs/blackbox-<run>-*.bin`. They might name A.

## Not established

- What the two bools selected in the source. They are dead in this build.
- Whether the lent cache is empty in practice (inferred, not read from a run).
- Whether the level's IsNameStableForNetworking and UObject's archetype lookup (0x3bcbfc0 -> 0x3bcb420) can write an engine cache.
- Whether every native actor class keeps the actor implementations of vtable 0x170/0x1d8/0x1e0/0x1e8 (three classes checked).
- Whether any actor in the range has a NetDriverName other than GameNetDriver (four measured, script bundle clean).
- Whether the script's reference keeps the DemoNetDriver alive against garbage collection.
- What reads the order of the sorted list after the tick, and whether the gathered order is stable from tick to tick.
- Whether the original practice range ran with a net driver.
- The class of element A in any of the five crashes, and of B in barrier1.

## Second reading

Second reader, November 29. File-only: nothing was launched. Re-derived from `runtime/client-image.bin` (`tools/image-dis.py`), the five dumps (`tools/read-crash-dump.py`), `logs/range-bridge.log` and the sources. Scratch: `scratchpad\v63\vt2.py`, `scratchpad\v63\dumps2.sh`.

Verdicts on the claims above:

- C1 key and GetNetDriver: CONFIRMED. READ 0x55e01b0-0x55e023a: copies +0x108/+0x110, calls vtable+0x170, compares low dword == 0 and high dword == `[image+0x8e26728 + [image+0x8e8e840]]`; equal: `world ? [world+0x48] : 0`; else 0x5d26730(GEngine, world, name). READ 0x5d26730: engine+0xdf8/+0xe00 context list, match context+0x2a0; driver list +0x240/+0x248; names at +0x198/+0x19c. One detail not in the notes: when no context matches it calls 0x5d2e4e0 (not followed). READ 0x30e365e-0x30e37bc and 0x5a30750: lookup in the set at cache+0x50 (0x58305a0 writes only its output slot), value at element+8 (20-byte elements), else virtual 0x1e0 then 0x1e8, look up again, else 0.
- C2 bools dead, count < 2 returns: CONFIRMED. READ 0x30e30a0 `cmp edx,2; jl 0x30e3628` (`ret`). Heap sort 0x30e3c40-0x30e3db8: first write of r8 at 0x30e3c9e, no read of r9 anywhere. Predicate 0x30c2c10 reads only rdx and r8. MEASURED: bytes [rsp+0x20], [rsp+0x21] are 00 00 in all five dumps.
- C3 writes: CONFIRMED for the paths read. READ: `lock xadd` at 0x30e36ca and 0x3bfba30 both resolve to image+0x8d81538; `lock cmpxchg` into the object item; no allocator in the sort's call list. Stronger than stated: seven actor-shaped vtables found in `runtime/*.json` (image+0x74a00f0, 0x76762f0, 0x7679988, 0x768a948, 0x768d610, 0x769fb08, 0x76ab4e8; saved-session base 0x7ff7a32b0000, image base 0x7ff7831e0000) all have [0x170]=0x55d0980, [0x1d8]=0x55eb850, [0x1e0]=0x3b5bfc0, [0x1e8]=0x1a12fa0 (MEASURED + READ, `vt2.py`). Their class names were not resolved. READ 0x55eb850: flag tests and 0x5555670 only. Level's [0x1d8] still not resolved.
- C4 not stable, all-zero permutation: CONFIRMED for the algorithm. READ 0x30e3927-0x30e3939 (`cmp edi,eax; cmovge`: Max moves only on strict <) and 0x30e34bd/0x30e355a: the right half starts at Inner.Min, so equal keys in the middle are left in place; this is what `sim.py` models. The empty cache stays INFERRED.
- C5 log counts: CONFIRMED. MEASURED 76 lines, 2:18, 3:5, 4:6, 5:34, 6:13. READ LocalOverlapIdentity.h:39 cap, reset at :311; :33 logs nothing.
- C6 decline = fault: CONFIRMED as an inference. Guard tests the same virtual (0x170) and the same driver+0x158 the sort uses; the name test is a string compare of FName::ToString, which matches the image's test when the name number is 0 (INFERRED). Caveat: only the count > 4096 and world+0x48 != 0 branches do not fault.
- C7 dumps: CONFIRMED. MEASURED all five: rbp-0x50 = {r14, r14+8, depth 1}; rsi = r14+8; r13 = r14; return address at rsp+0x3f8 = image+0x30c183d; [rsp+0] = {0, 0x....022d}; rcx = that value with low byte 01; rdx low byte 01. `--mem` on array, A, B and r15: not in the dump.
- C8 element B: CONFIRMED for the lines cited. MEASURED: 79138 is the last `Pawn=` line of thread 144604; 80114-80115 owner 24a0fb5a060 type=1; 87814/88338/88867 first pawn = B, 88007/88531/89026 later pawn. A's five addresses and r15 / r15-0x228: 0 log lines.

Missed or misframed:

1. READ 0x30c17ee-0x30c1811 and 0x30c1780-0x30c17be: the sort runs only when the tick found additions or removals (counts at rbp+0x338/+0x364 and rbp+0x2e8/+0x314); otherwise it jumps past the sort. Its input is a copy of the stored list `[[r15+0x28]+0x118]`, edited by 0x30e0570 (INFERRED from shape: applies the changes), not a fresh gathered list. So the notes' "same gathered order gives the same sorted order each tick" does not describe this code: no sort runs on unchanged ticks, and under all-zero keys every change event rotates the already-rotated stored list once more. The order is a function of change history (INFERRED from the READ flow plus C4).
2. The fault needs only one change event while 2 or more actors are listed (follows from 1 and C7).
3. The guard itself allocates and frees an FString per element per lent sort (nameAt, LocalRangeBridge.cpp:243-249, 0x396aea0 / 0x29662b0). Harmless as far as read, but "only reads" is a property of the sort, not of the guard.
4. While lent, world+0x48 is non-null for every thread. Whether any other thread reads the world's net driver or net mode during that window is not established.
