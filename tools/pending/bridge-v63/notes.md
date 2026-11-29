# Bridge v63 (staged only): every new overlap component put on the guarded tick by its class constructor; nothing written into the game image

Staged 2026-11-29 (build record `completedUtc` 07:46:10 UTC). Nothing was launched: no game, no launcher, no runner session, no network. `runtime/native/latest-build.json` is byte-identical before and after (SHA-256 `da5c7798728f1c2fd40ee8fcf8cb17bbc9be05e61fd64aa50718f880e3de80d4`, version 60). The v60, v61 and v62 DLLs are unchanged (SHA-256 379693c0..., abac57db..., 4efb6f62..., the same before and after, MEASURED with `sha256sum`).

Labels: READ (a source file:line, the saved image `runtime/client-image.bin`, or a built DLL, with the address), MEASURED (a test's or a checker's output), INFERRED (with what it rests on).

**Staged DLL:** `runtime/native/LocalRangeBridge-v63-candidate.dll`, SHA-256 `a8b4679bd151de4adb03a266bbc239ea67214ec66420d74ee474b37d05db6304` since review 2 (restaged 08:22:24 UTC with one added read-only census line, see "Review 2"; the builder's and review 1's DLL was `7e11e288ce67a8fef2865036f7720cb87610adb1e7cb7646fc2935a2af67f2c1`), registered in `runtime/native/build-v63.json` (staged; selectable with `-BuildVersion 63`, not the desktop target).

## 0. The design, as built

The design D1-D9 of the task, implemented without another mechanism. Where it was read more narrowly or something was added, it is listed in section 8.

- D1: while a range is configured, every class object whose +0xd8 holds the game's wrapper image+0x36947f0 or image+0x35237f0 holds this bridge's wrapper `localOverlapClassConstructor0` / `localOverlapClassConstructor1` instead. Each calls the original with the same argument, then, if the new object's +0x228 holds image+0x7662308 or image+0x76df6e8, stores `localOverlapTable[type]+1`, the same value v60's sweep stores (READ `tools/LocalOverlapIdentity.h` 383-415; v60's store at 100 of the same file, `installOriginalOverlapComponents`). The manager-tick copy, `LocalNativeCopy`'s override rule and the dispatchers are untouched.
- D2: the proof, read-only, then the swap: `installOverlapClassConstructors` (`tools/LocalOverlapIdentity.h` 478-544).
- D3: the wrapper reads `[rcx]` first (as the game's wrapper does), calls the original, makes at most one plain store into the new object, calls no virtual function, takes no lock, skips default objects and templates by plain reads, acts only while armed, counts with interlocked counters, and logs at most 8 lines a range, only on the game window thread (`tools/LocalOverlapIdentity.h` 375-401).
- D4: called in `configureOriginalOverlapIdentity` after the tick copy and both table copies are made (`tools/LocalOverlapIdentity.h` 671-676) and immediately before v60's sweep `installOriginalOverlapComponents(0)` (701-707). Its result does not decide the step. v60's sweep, spawn hook and bindings list are unchanged.
- D5: `removeOriginalOverlapIdentity` first calls `removeOverlapClassConstructors` (disarm, the class pointers back, then the whole object array) and `logOverlapClassRange`, then v60's teardown, unchanged (`tools/LocalOverlapIdentity.h` 631-655, 567-589).
- D6: the guard's decline path still calls the game's sort; at >=63 each decline is counted and the first 12 of a range are logged with the condition (`tools/LocalOverlapIdentity.h` 18-58; v60's text kept verbatim under `#else`, 59-82).
- D7: `overlapcensus` (bridge: `tools/LocalOverlapIdentity.h` 589-624, `tools/LocalRangeBridge.cpp` 478-481; runner stage `tools/run-hands-off-session.ps1` 1779-1812).
- D8: v62's guards are now `==62`; the `:recoveryscheduler` route refuses at >=63; the writing parts of `NativeRecoveryGates::remove` and `LocalPresentationGate::remove` are not compiled at >=63; the inventory in section 4 shows no write-capable call site that can reach the image.

## 1. What changed and where

| File | Lines | What |
|---|---|---|
| `tools/LocalOverlapIdentity.h` | 18-83 | `#if >=63`: the sort guard with decline counting and logging; `#else`: v60's guard, verbatim |
| `tools/LocalOverlapIdentity.h` | 111-115 | comment only (v62 block is v62 only) |
| `tools/LocalOverlapIdentity.h` | 181, 337, 637, 709 | v62's guards `>=62` -> `==62` |
| `tools/LocalOverlapIdentity.h` | 338-630 | `#if >=63`: the class-constructor route, its proof, removal, census |
| `tools/LocalOverlapIdentity.h` | 632-636 | `#if >=63`, first in `removeOriginalOverlapIdentity`: `removeOverlapClassConstructors(); logOverlapClassRange();` |
| `tools/LocalOverlapIdentity.h` | 701-706 | `#if >=63`, in `configureOriginalOverlapIdentity` before v60's sweep: `installOverlapClassConstructors();` |
| `tools/LocalRangeBridge.cpp` | 478-481 | `#if >=63`: command `:overlapcensus` (before the object scan, like `:cuecensus`) |
| `tools/LocalRangeBridge.cpp` | 550-555 | `#if >=63`: `:recoveryscheduler` refused, reason "the recovery scheduler route is refused: this build writes nothing into the game image" |
| `tools/LocalRangeBridge.cpp` | 564-569 | `#if >=63`: the same line without any call of `NativeRecoveryGates::install`; `#else`: v60's line verbatim |
| `tools/LocalRangeBridge.cpp` | 1092 | v62's DllMain restore `>=62` -> `==62` |
| `tools/NativeRecoveryGates.h` | 99-115 | `#if >=63`: `remove()` returns after `if(!active)return true;`, its writing part under `#else` |
| `tools/LocalPresentationGate.h` | 35-45 | the same for `LocalPresentationGate::remove()` |
| `tools/LocalBlackBox.h` | 20, 43, 51, 63, 119, 173 | v62's stack ring `>=62` -> `==62` (section 8, item 1) |
| `tools/run-hands-off-session.ps1` | 19-22, 1779-1812 | stage `overlapcensus`, and its line in the header |
| `tools/tests/overlap-projectile-harness.cpp` | 1-29, 56-58, 182-243, 598-843, end | default build 63; section D (v63); C (v62) now `==62`; capacities raised (objects 4096, log 1 MB) |
| `tools/tests/runner-stage-dry-run.ps1` | 1008-1051 | six `overlapcensus` cases |
| `tools/tests/blackbox-stack-harness.cpp` | 2 | comment only |
| `tools/pending/bridge-v63/compare-sections.py`, `write-sites.py` | new | the two checkers used in sections 2 and 4 |

`tools/NativeCopyMetadata.h` was rewritten by the build script with identical content (SHA-256 `d25d42de...` before and after, MEASURED). Nothing in the do-not-edit list was edited.

## 2. Proofs

### v60, v61, v62 identity (MEASURED)

Method as in `tools/pending/bridge-v62/notes.md` section 1: the current sources built with the build script's exact compiler line (`zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions -DSPECTRE_WEAPON_FX_CANDIDATE=1 -DSPECTRE_WEAPON_FIRE_CANDIDATE=1 -DSPECTRE_PRESENTATION_BUILD=<N>`) into the scratch folder, under the script's output name `LocalRangeBridge-v<N>-staging.dll` (the export name is in `.rdata`: a build under another name differs there, MEASURED on the first try), then `tools/pending/bridge-v63/compare-sections.py`:

- before any edit, at 60: identical to `LocalRangeBridge-v60-candidate.dll` in `.text .rdata .data .pdata .tls .reloc`;
- after all edits, at 60, 61 and 62: identical to the v60, v61 and v62 candidate DLLs in those six sections (all three "RESULT: identical in .text .rdata .data .pdata .tls .reloc"). Only `.buildid` and the COFF time stamp differ.

### The staged DLL is the sources at 63 (MEASURED)

A scratch build at 63 and the staged DLL are identical in the six sections.

### No v61 or v62 code in v63 (MEASURED, string search of the staged DLL)

None of: "Original overlap image tables", "installed on", "required class" (v61), "Overlap sort call site", "redirect", "trampoline", "SMSTK" (v62). Present: v60's "Original overlap interface initialized component=", "Original overlap cache configured driver=", "Original projectile display initialization installed class=%s". No exported symbol of `NativeRecoveryGates` or `LocalPresentationGate` exists in v63 (v60 exports `..NativeRecoveryGates6removeEv`, `..7installEyy`, `..LocalPresentationGate6removeEv`).

### The layout the proof relies on, checked again on the saved image (READ)

- image+0x36947f0: `mov rcx,[rcx]; test rcx,rcx; jne 0x30c0c40; ret`, bytes `48 8b 09 48 85 c9 0f 85 44 c4 a2 ff c3`. image+0x35237f0: `push rbx; sub rsp,0x20; mov rbx,[rcx]; ...; call 0x30c0c40; ...; mov [rbx+0x228],rax` (rax = image+0x76df6e8).
- image+0x3a2b75d/0x3a2b765: the class constructor argument stored at `[rdi+0xd8]`. image+0x3be4ad5 `call qword ptr [rsi+0xd8]` and image+0x3a29281 `call qword ptr [rbx+0xd8]`, each after `mov rcx,rax` with rax the initializer.
- image+0x3693ab7 stores the class to 0x3693abe+0x57bff4a = image+0x8e53a08; image+0x351c105 to image+0x8e4e8c8. The saved image holds 0x1f3f674a380 and 0x1f3f6740100 there (outside the image). image+0x3693ad8 `lea` = image+0x36947f0; image+0x351c126 `lea` = image+0x35237f0.
- MEASURED, `logs/range-objects.tsv` (Nov 28): object 1348 `SpectreOverlapComponent` and 1349 `SpectreAbilityOverlapComponent` have class 1dde73c5b00, which is object 275 `Class`, and outer `/Script/Spectre`; their default objects are 24352 and 24355. So the name cross-check through the object array has something to find.

No research fact was found wrong (section 8 has nothing under "stopped").

## 3. How it behaves

### Setup (`installOverlapClassConstructors`, game window thread)

1. The decline and construction counters of the range are set to 0.
2. Read-only proof: C = [image+0x8e53a08], A = [image+0x8e4e8c8]; for each: non-null, outside the image, +0x18 (metaclass), +0xd8, +0xa8, +0x110 (default object D), D+0x18, D+0x228. One pass over the object array: the class objects (their class chain, +0x18 then +0x48, reaches the metaclass) named "SpectreOverlapComponent" / "SpectreAbilityOverlapComponent" whose class is the metaclass, and every class object whose +0xd8 holds one of the two game wrappers or one of this bridge's two.
3. Required: on the game window thread; not already replaced; both table copies hold the same non-null entry [7]; for each class: readable, exactly one class object so named and it is the image's pointer, +0xd8 == the game's wrapper (plain; the line also prints the value XOR the function-pointer key), +0xa8 == 0x2c0 / 0x340, D+0x18 == the class, D+0x228 == the image table; the same metaclass for both; at most 16 class objects found; none of them inside the image. Any difference: one "differs" line for each, one "not replaced" line, nothing written, and the range runs as v60.
4. Armed (interlocked), then each found class holding a game wrapper gets this bridge's wrapper by `InterlockedCompareExchange64` against the game's value; a class whose value changed meanwhile is logged and left. Classes found already holding this bridge's wrapper are left (they pass through when unarmed).

### The wrapper (any thread)

Counted as seen; off the game thread counted as such; unarmed: counted, the game's wrapper has already run, nothing else. Null object or an object inside the image: nothing. Template or default object (flag 0x10 at object+0x28, or at its outer's +0x28, or no outer): counted, left on the image table. Otherwise, if +0x228 is one of the two image tables: the one store, counted as moved, and on the game thread one of at most 8 log lines.

### Removal (`removeOriginalOverlapIdentity`)

1. Disarm (interlocked), first.
2. If any class pointer was ever replaced in this process: each listed class gets the game's wrapper back by compare-exchange, only where it still holds this bridge's wrapper; any other value is logged and left. Then every live object in the array, outside the image: +0x228 holding a table copy gets its image table back; a class object holding this bridge's wrapper (a class bound by `UClass::Bind` while the parent held it, READ image+0x3a2a031..0x3a2a044) gets the game's wrapper back by compare-exchange. One summary line when a range was configured or something was found.
3. The range's counter line, then v60's teardown unchanged (spawn function, bindings list, `localOverlapTickCopy.release()`).

A construction already past the armed test can still store a table copy after step 2 (for example on a loading thread). That is harmless: the table copies are static (`localOverlapTable`, `tools/LocalOverlapIdentity.h` 7) and keep the guarded copy at entry [7]; `LocalNativeCopy::release` only clears `active` and keeps the code mapped (`tools/LocalNativeCopy.h` 17-19, 178); the guard then finds no range configured, declines, and calls the game's sort, which is what that component runs without the bridge. The next removal's array walk puts its table back (harness D9 and D10).

A second range entry in the same process: the copy is reused (`tools/LocalNativeCopy.h` 53-54), the tables are copied again, the proof sees the game's wrappers again (they were put back) and replaces them again (harness D10).

## 4. Write-capable call sites in the staged v63 DLL (MEASURED with `tools/pending/bridge-v63/write-sites.py`; targets READ from the sources)

Imports: of VirtualProtect, VirtualProtectEx, WriteProcessMemory, FlushInstructionCache, NtProtectVirtualMemory, NtWriteVirtualMemory, ZwProtect/ZwWriteVirtualMemory, VirtualAllocEx, GetProcAddress, LoadLibraryA/W, only VirtualProtect, FlushInstructionCache (and VirtualAlloc, GetModuleHandleW) are imported. No GetProcAddress or LoadLibrary, so no API can be reached other than through the import table. Every reference to those import slots in `.text` (disassembly of every `.pdata` function and the gaps, cross-checked by a byte scan: 10 and 10), plus every direct `call`/`jmp` to the four import thunks (0):

| DLL rva | Function | Call | What it can target |
|---|---|---|---|
| 0x116ef | `LocalNativeCopy::create` (0x10d00) | VirtualProtect(code, allocationSize, PAGE_EXECUTE_READ) | `code` = VirtualAlloc'd by the same function (0x10f4b) at the first free granule from image+0x96ae000 upward, i.e. above SizeOfImage 0x96ae000 (READ `tools/LocalNativeCopy.h` 63-66, 168). Never the image. |
| 0x1170c | `LocalNativeCopy::create` | FlushInstructionCache(process, code, allocationSize) | the same allocation (`tools/LocalNativeCopy.h` 169) |
| 0x121da | 0x120a0, the MinGW runtime's pseudo-relocation pass (it references "Unknown pseudo relocation protocol version %d.") | loads VirtualProtect to put section protections back | only this DLL's own sections, and only for entries of its pseudo-relocation list, which is empty: `__RUNTIME_PSEUDO_RELOC_LIST__` == `__RUNTIME_PSEUDO_RELOC_LIST_END__` == rva 0x3f8d8 (exports) |
| 0x124c7 | 0x123a0, the runtime's `mark_section_writable` ("Address %p has no image-section", "VirtualQuery failed", "VirtualProtect failed") | VirtualProtect | a section of this DLL found from the address (INFERRED from the strings and MinGW's pseudo-reloc.c); reached only from 0x120a0's list loop, empty here |
| 0x2e850, 0x2ea50 | import thunks | `jmp [IAT]` | not called directly by anything (0 direct calls) |
| 0x10f4b | `LocalNativeCopy::create` | VirtualAlloc | own memory above the image |
| 0x10b2 | `Worker` | GetModuleHandleW(nullptr) | reads the image base |

So no call site of VirtualProtect, WriteProcessMemory (not imported) or FlushInstructionCache in v63 can target the image. For comparison, the v60 DLL has 26 references, including `NativeRecoveryGates::install` and `::remove` and `LocalPresentationGate::remove`, which target image+0x2271ffe, image+0x2272744 and image+0x339502e; the v62 DLL has 32.

Plain stores into the image are not visible to an import scan. READ: a search of `tools/*.h` and `tools/LocalRangeBridge.cpp` for stores, `memcpy`/`memset` or interlocked writes to `base+...` finds only `NativeRecoveryGates.h` 90 (install, not compiled into v63); the interlocked writes at `LocalPostProcessPresentation.h` 57 and `LocalProjectilePresentation.h` 174 target function objects' +0x108 (heap). v63's own writes: class+0xd8 of class objects (proved outside the image, and each found class checked), object+0x228 of new and listed objects (checked outside the image), and bridge statics. The harness checks after every D step that the fake image's two tables and the two wrappers' bytes are unchanged.

## 5. New log lines (exact formats)

Bridge (`tools/LocalOverlapIdentity.h`, `tools/LocalRangeBridge.cpp`):

1. `Overlap class proof %s: game+%x=%s (by name %s, %u so named) metaclass=%s +0xd8=%s (xor %llx) +0xa8=%#llx default=%s default+0x18=%s default+0x228=%s` - once per class at every setup. A value inside the image prints as `game+<rva>`. Expected live: `+0xd8=game+36947f0`, `+0xa8=0x2c0`, `default+0x228=game+7662308` and `+0xd8=game+35237f0`, `+0xa8=0x340`, `default+0x228=game+76df6e8`.
2. `Overlap class proof differs: %s` - one per difference. The reasons:
   - `not on the game window thread`
   - `class constructors are already replaced`
   - `the guarded tick copy or a table copy is not ready`
   - `<class>: the class object or its default object could not be read (null, inside the image, or unreadable)`
   - `<class>: <n> class objects so named, and the image's pointer is another one` / `... is not cross-checked`
   - `<class>: +0xd8 is not the game's class-constructor wrapper game+36947f0` (or `game+35237f0`)
   - `<class>: +0xa8 is not the object size 0x2c0` (or `0x340`)
   - `<class>: +0x110 is not this class's default object`
   - `<class>: the default object's +0x228 is not the image table game+7662308` (or `game+76df6e8`)
   - `the two class objects do not have the same non-null class`
   - `<n> class objects hold an overlap class constructor (at most 16 are handled)`
   - `class object <hex> lies inside the game image`
3. `Overlap class constructor found class=%s name=%s super=%s +0xd8=%s (%s wrapper of type %d)` - `the game's` or `this bridge's`; type 0 base, 1 ability.
4. `Overlap class constructors not replaced: %u differences; nothing written, v60's per-component installation only`
5. `Overlap class constructor changed before it was replaced class=%s now=%s; left as it is`
6. `Overlap class constructors replaced on %u of %u classes; this bridge's wrappers %llx (type 0) and %llx (type 1); armed=%ld` - expected live `replaced on 2 of 2` if no derived class exists.
7. `Overlap class constructor moved component=%llx outer=%llx type=%u to the guarded tick` - at most 8 a range, game window thread only.
8. `Overlap class constructor not put back: class=%llx is no longer a live object`
9. `Overlap class constructor not put back: class=%llx holds %s, not this bridge's wrapper; left as it is`
10. `Overlap class constructors put back on %u classes (not put back %u, bound while replaced and put back %u); components put back on the image tables=%u (unreadable objects %u)`
11. `Overlap class constructors, this range: constructions seen=%ld moved=%ld template or default object=%ld off the game thread=%ld unarmed=%ld; sort declines=%ld`
12. `Original overlap identity sort declined count=%d reason=%s element=%d actor=%llx declines=%ld; the game's own sort runs` - first 12 a range, game window thread only. `element` is -1 and `actor` 0 for the conditions that are not about one actor. Reasons, in the guard's order:
    - `more than 4096 actors`
    - `the range world is not live (no range configured)`
    - `the identity driver is not live`
    - `the range world already has a net driver`
    - `the identity driver has no identity cache`
    - `an actor is null or not live`
    - `an actor is not in the range world`
    - `an actor's net driver name could not be read`
    - `an actor's net driver name is not GameNetDriver`
13. `Overlap census: instances=%u on-bridge-table=%u on-image-table=%u on-other-table=%u image-table-template=%u image-table-range-world=%u image-table-elsewhere=%u unreadable=%u range-configured=%u armed=%ld classes-on-bridge-wrapper=%u classes-on-game-wrapper=%u constructions-seen=%ld constructions-moved=%ld constructions-template=%ld constructions-off-thread=%ld constructions-unarmed=%ld sort-declines=%ld`
14. `Overlap census not taken: the class objects at game+%x and game+%x could not be read`
15. Existing format, new reason: `Recovery configured=0 candidate=1 reason=the recovery scheduler route is refused: this build writes nothing into the game image`

Runner (`tools/run-hands-off-session.ps1`, stage `overlapcensus`):

- `overlap census {n}: {instances} instances; on this bridge's table {..}; on an image table {..} (templates and default objects {..}, in the range world {..}, elsewhere {..}); on another table {..}; constructions moved {..} of {..} seen ({..} off the game thread); sort declines {..}`
- `overlap census {n}: instances in the range world still on an image table: 0 (must be 0: holds)` / `{k} - MUST BE 0` / `NOT IN THE LINE`
- `overlap census {n}: not in the line: <fields>`
- `overlap census {n}: the bridge logged no census line (a bridge before v63, or the log was not readable)`
- `overlap census {n}: <the bridge's line>` when it is "Overlap census not taken: ..."
- and the runner's usual `saved feel-<Tag>-overlap-census-<n>.json (<k> chars)`.

## 6. The census result

`logs/feel-<Tag>-overlap-census-<n>.json`, one per use of the stage in a run (n from 1), one object, fields in this order, integers (null when the bridge's line lacks one):

`census`, `instances`, `on-bridge-table`, `on-image-table`, `on-other-table`, `image-table-template`, `image-table-range-world`, `image-table-elsewhere`, `unreadable`, `range-configured`, `armed`, `classes-on-bridge-wrapper`, `classes-on-game-wrapper`, `constructions-seen`, `constructions-moved`, `constructions-template`, `constructions-off-thread`, `constructions-unarmed`, `sort-declines`.

Meanings: an instance is any live object whose class chain (+0x18, then +0x48) reaches either class; class objects are not instances. `on-image-table` = `image-table-template` + `image-table-range-world` + `image-table-elsewhere`, except that an object whose outer's GetWorld faults is counted under `unreadable` only. Template means flag 0x10 on the object or its outer, or no outer (the wrapper's own rule). `range-configured` is 1 while the range world is live. The construction counters and `sort-declines` are those of the current range (reset at setup). **The proving number is `image-table-range-world`: it must be 0.**

## 7. Tests (all offline; nothing launched)

- `tools/tests/overlap-projectile-harness.cpp`, default (63): `PASS: 171 v63 checks: the class-constructor route, its proof and refusals, removal, the decline lines and the census, against fakes (the game was not started)`. Sections:
  - D1 the proof accepted on fake class objects (C, A, a Blueprint class derived from A bound earlier with the game's wrapper by value, an unrelated class); all three swapped, the unrelated one not; the proof and found lines; asked again while replaced: refused, nothing changed.
  - D2 constructions on the game thread through [class+0xd8]: the game's stand-in wrapper runs with the same initializer, then the store; base, ability and derived; another world too.
  - D3 default object (flag 0x10), subobject of a default object, no outer: left on the image table; a null object passed through.
  - D4 a construction on another thread: moved, counted off-thread, no log line.
  - D5 at most 8 wrapper lines.
  - D6 each decline reason logged with element and actor; the game's sort called with nothing lent; count 1 and a lent sort are not declines; 12 lines, all counted; a decline on another thread counted, not logged.
  - D7 the census line exactly, including an instance of an unrelated class holding an image table value (not counted), an object on another table, and v60's swept object.
  - D8 removal: disarmed; class pointers back; a foreign value left and logged; a class bound while replaced put back; every moved object (wrapper and v60 list) back; the summary and range lines in that order.
  - D9 after removal: a construction already inside the bridge's wrapper passes through (unarmed); a late store of the copy is harmless (entry [7] still the guarded tick; the guard declines with no range; the game's sort runs).
  - D10 a second range entry installs again; its removal also finds the late object; census after removal shows 0 on the bridge table and 3 classes on the game's wrapper; a leave with nothing configured logs nothing.
  - D11 twelve refusals, each: nothing written (+0xd8 of C, A and the derived class unchanged, not armed, nothing listed), its own "differs" line, one "not replaced" line, and a construction afterwards runs the game's wrapper directly, as in v60.
- The same file at `-DSPECTRE_PRESENTATION_BUILD=62`: `PASS: 77 v62 checks: ...`; at 61: `PASS: 71 overlap-table and projectile-selection checks ...`. Both unchanged.
- Breaking the v63 code one change at a time (scratch copies) fails the harness every time: no disarm at removal (20 checks fail), no template skip (8), no armed test (1), no +0xd8 proof (11), no +0xa8 proof (10), no default-object table proof (9), no object walk at removal (13), wrapper logging off the game thread (1), count below two counted as a decline (2), census by table value instead of class chain (1), listed class pointers not restored (1; the array walk also restores them), wrong table type (12). The unchanged control passes.
- `tools/tests/blackbox-stack-harness.cpp` (it defines 62): `PASS: 14 flight-recorder stack checks (this program stood in for the game image)`.
- `tools/tests/runner-stage-dry-run.ps1`: `dry run finished: 0 problem(s)`, with six new cases: the line read back and saved with the fixed fields in order; a non-zero range-world count called out; two uses, two numbered files; no line; "not taken"; a line with missing fields saved with null.
- Build script, staging mode (`tools/build-presentation-candidate.ps1 -FiringPresentation -Version 63 -Stage`): `PASS: 81 isolated native-copy checks; ...`, then `Staged v63 for testing (start-merged.ps1 -BuildVersion 63). The desktop launch target is unchanged.`

## 8. Deviations and readings of the design

1. D8 "change its guards from >=62 to ==62" was applied to every `>=62` guard, including v62's stack ring in `tools/LocalBlackBox.h`. The stack ring writes nothing into the image, but it is v62's code and the deliverable asks for no v62 strings in v63. v63's recorder file therefore has v60's layout. If the lead wants the ring in v63 (useful if a proving run faults in the image), it is six `==62` -> `>=62` changes in that one file, with no effect on v60.
2. D6: a sort of fewer than two actors is not counted as a decline (the game's sort returns before it reads anything, READ image+0x30e30a0; sort note section 4). Counting it would spend the 12 lines on harmless cases.
3. D6: the decline lines are written only on the game window thread (D3's rule for the wrapper); declines on other threads are counted.
4. D2, checks added to the stated three: on the game window thread; not already replaced; both table copies ready (the same entry [7]); the default object's +0x18 is the class; both class objects have the same non-null class; at most 16 class objects found; none inside the image. Each is a refusal with nothing written. The table check reads the table copies rather than `localOverlapTickCopy.address()`; configure sets both from it immediately before.
5. D5: the array walk also puts back any class object holding this bridge's wrapper (a class bound while the parent held it). D5 asks to put back "every class pointer"; the swap list alone cannot know such a class.
6. D7: the census line has more counts than listed: `on-other-table`, `unreadable`, `range-configured`, `armed`, `classes-on-bridge-wrapper`, `classes-on-game-wrapper`, `constructions-off-thread`, `constructions-unarmed`. They make the counts add up and show the class pointers' state before and after a leave.
7. D8: besides refusing `:recoveryscheduler`, the writing parts of `NativeRecoveryGates::remove()` and `LocalPresentationGate::remove()` are not compiled at >=63, and v63 has no call of `NativeRecoveryGates::install`. Without this the v63 DLL still held their image-targeting VirtualProtect calls (MEASURED: 18 references before, 10 after), unreachable only because `active` could never become true. Builds below 63 are unchanged (identity, section 2).
8. Every write of the new route is also refused for an address inside the image (the wrapper's object, the put-back walk), which the design does not state.

Stopped parts: none. No research fact was found wrong.

## 9. Proposed proving run (needs the player's word; not run)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag v63swap -BuildVersion 63 -Stages gate,hitsetup,overlapcensus,puck,swap,overlapcensus,kitsthree,overlapcensus,leave,overlapcensus

Judged by:
- every `overlapcensus` in the range: `image-table-range-world` 0;
- the one after `leave`: `on-bridge-table` 0 and `classes-on-bridge-wrapper` 0;
- no "ENDED BY ITSELF";
- `range-bridge.log`: "Overlap class constructors replaced on 2 of 2 classes" (or more, with the extra classes named in the found lines), no "differs".

Because the protection's delay after an image write was up to 281 s (`image-write-history.md`), a run of a few minutes cannot clear a build that writes into the image. v63 writes nothing there, so this does not apply in the same way. But class+0xd8 holding a pointer into the DLL is a new kind of heap write (section 10, 1), and only a run longer than about 5 minutes says anything about it.

## 10. Open questions

1. Does the client's protection look at class objects' +0xd8, or at engine-called pointers into non-image code? v60's function+0x108 pointers into the DLL are stored XOR'd; class+0xd8 is plain. Not established by any run (classes-and-construction.md section 7, last item).
2. Are components of these classes ever constructed off the game thread in this game? `constructions-off-thread` will say.
3. Blueprint construction-script templates (archetypes whose outer is a generated class) are not caught by the 0x10 rule, so they are moved too. If the engine's post-construct property copy copied +0x228 from a template, an instance could inherit a table copy. It would be harmless (the same guarded copy), and +0x228 is not a property (INFERRED, stock behaviour, not read here).
4. The image's save/restore record of +0xd8/+0xe0/+0xe8 (image+0x3a28dae / image+0x3a28c0a) was not read. If it ran during a range it could put back an old value. Not expected in a shipping run.
5. Cost on the game thread of the setup pass (one name per class object) and of the census (a class-chain walk per object, about 85,000 objects): not measured.
6. DllMain at process exit does not put the class pointers back. Heap only, and the DLL's code stays mapped until the process is gone.
7. On a configure that fails after the world is set (no spawn function found), the range line repeats the previous range's counters, which were not reset.
8. Components in other worlds constructed while the range is configured are moved too (by design). They run the guarded copy, whose guard declines for them and runs the game's sort; with the decline lines this is now visible.
9. Whether every decline reason other than "more than 4096 actors" is really a fault path in the range is the sort note's inference; the decline lines will show which conditions occur.

## Review 1

First reviewer, adversarial, November 29. Nothing was launched: no game, no launcher, no runner session, no network. I did not trust the report: I read `git diff -- tools/`, the saved image and the staged DLL with my own scripts (`C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63build\review1\pe.py`, a PE reader that compares sections, lists imports and finds every rip-relative reference to an import slot by byte scan, and `dlldis.py`, capstone over a DLL by RVA). Labels as above.

**Result: no defect that could end or corrupt the game was found. No bridge source was changed, so the staged DLL was not rebuilt.** It is still SHA-256 `7e11e288ce67a8fef2865036f7720cb87610adb1e7cb7646fc2935a2af67f2c1` (MEASURED, before and after). `runtime/native/build-v63.json` is unchanged (`ccdbd8a7...`). `runtime/native/latest-build.json` is `da5c7798728f1c2fd40ee8fcf8cb17bbc9be05e61fd64aa50718f880e3de80d4` before and after. The v60, v61 and v62 DLLs are unchanged (379693c0..., abac57db..., 4efb6f62...). The only file I changed besides these notes is the harness (R6). The log line formats and census field names in sections 5 and 6 are unchanged.

### R1. THE RULE: no write into the image (MEASURED on the staged DLL)

- Imports (pe.py): of the API that can change protection or write another region, only `VirtualProtect`, `FlushInstructionCache`, `VirtualAlloc` and `VirtualFree` are imported. Not imported: `WriteProcessMemory`, `VirtualProtectEx`, any `Nt`/`Zw` protect or write function, `GetProcAddress`, `LoadLibrary*`. `GetModuleHandleW`, `GetModuleHandleExW`, `CreateFileMappingA` and `MapViewOfFile` are also imported; they are the image-base read, the crash filter's module lookup and the black box's file mapping.
- References to those import slots in `.text`, by my byte scan: 20, including the 8 `jmp [IAT]` thunks. None of the thunks has a direct `call`/`jmp` caller. Each reference lies in a `.pdata` function. `VirtualProtect` is at 0x116ef, in 0x10d00-0x11858 (`LocalNativeCopy::create`): `VirtualProtect([rsi]=this->code, allocationSize, 0x20 PAGE_EXECUTE_READ)`, followed by `FlushInstructionCache` at 0x1170c on the same pointer. It is also at 0x121da and 0x124c7, in 0x120a0 and 0x123a0 (the MinGW runtime's pseudo-relocation pass). `VirtualFree` is at 0x10d99, 0x115b7 and 0x1189e, in `create` and in 0x11860-0x118c2 (`discard`), and frees only `code`. `VirtualAlloc` is at 0x10f4e. This agrees with section 4.
- The pseudo-relocation list is empty, read from the bytes. 0x120a0 loads the end and the start of the list from the slots at rva 0x3cba0 and 0x3cba8. Both hold rva 0x3f8d8 (base-relative). `cmp rax,7; jle` at 0x12115 then skips the whole pass, including the loop that would reach 0x123a0. The second `VirtualProtect` loop (0x121da) runs only over sections that the first loop marked, and none are marked.
- v61 and v62 are absent (string counts, pe.py). In the v63 DLL, each of these occurs 0 times: "Original overlap image tables", "Overlap sort call site", "trampoline", "SMSTK", "redirect", "NativeRecoveryGates", "LocalPresentationGate". The same search finds them in v61 or v62 as expected (for example v62: 3, 3, 1, 4, 2 and 1). No `>=62` guard remains in `tools/*.h` or `tools/*.cpp` (READ, grep).
- Plain stores (READ). The new route writes three things. It writes class+0xd8 only of class objects that the proof found outside the image (`LocalOverlapIdentity.h` 517, 534, 575, 556). It writes object+0x228 only of objects outside the image (388, 550, 581). It writes bridge statics. Each written field lies inside the object itself: a class object is 0x260 bytes, so +0xd8 is inside it, and +0x228 is written only when it already holds one of the two tables, which happens only in objects of 0x2c0 bytes or more. An object outside the image therefore cannot have the written word inside it. I searched `tools/*.h` and `LocalRangeBridge.cpp` for stores, memcpy, memset and interlocked writes to `base+`/`image+`. The only hits are `NativeRecoveryGates.h` 90 and 112, which are not compiled at 63 (no exported symbol, and no reference to the image's gate RVAs among the VirtualProtect sites above). The stores in `LocalPostProcessPresentation.h` 63, `LocalProjectilePresentation.h` 98 and 234 and `LocalWeaponPresentation.h` 99 write image addresses into heap objects; they are v60 code. Nothing hooks the image's import table (no IAT, MinHook or detour code, READ).
- The `:recoveryscheduler` refusal (`LocalRangeBridge.cpp` 550-555): `candidate` is true only for that command. It takes the refusal before any other test, and `ok` stays false. `:recoverylocal` and `:recoverybase` are unchanged. `presentationGate.remove()` and `recoveryGates.remove()` at 797-798 (map travel) still return true at 63, because `active` can never become true (`if(!active)return true;` comes before the new `return false`).

### R2. The class swap against the image (READ, runtime/client-image.bin)

- The wrappers. At image+0x36947f0: `mov rcx,[rcx]; test rcx,rcx; jne 0x30c0c40; ret`. At image+0x35237f0: `push rbx; sub rsp,0x20; mov rbx,[rcx]; test rbx,rbx; je ...; call 0x30c0c40; ...`. The bytes equal the proof's expectation. The class slots are written at image+0x3693ab7 (0x3693abe+0x57bff4a = image+0x8e53a08) and image+0x351c105 (0x351c10c+0x59327bc = image+0x8e4e8c8). The saved image holds 0x1f3f674a380 and 0x1f3f6740100 there, both heap. The `lea`s at image+0x3693ad8 and image+0x351c126 give the two wrappers.
- The four callers do not read rax. At image+0x3be4ad5 `call [rsi+0xd8]` is followed by `lea rcx,[rsp+0x60]; call 0x3be3760` (~FObjectInitializer), then `mov rax,rdi`. At image+0x3a29281 it is followed by `lea rcx,[rbp-0x50]; call 0x3be3760; cmp byte [rsp+0x40],0`. At image+0x1c387cf by `lea rcx,[rbp+0x68]; call 0x3be3760; mov r9,[r13]`. At image+0x5510d0e by `lea rcx,[rbp+0xd8]; call 0x3be3760; mov rax,[rbp-0x40]`. Each passes the initializer in rcx (`mov rcx,rax` after the FObjectInitializer constructor). So nothing depends on the original wrapper's tail jump leaving `this` in rax. The bridge's wrapper returns void.
- The bridge's wrapper as compiled (dlldis.py, staged DLL). Type 1 is at 0x97b0 and type 0 at 0x97e0: `push rsi; sub rsp,0x20; mov rsi,[rcx]; mov eax,<rva>; add rax,[base]; call rax; mov rcx,rsi; add rsp,0x20; pop rsi; jmp 0x9810`. The original therefore receives the engine's rcx unchanged. At its entry rsp is 16-aligned minus 8, as for a direct call, and it has 0x20 of shadow space. The only non-volatile register used, rsi, is saved and restored. Both functions have `.pdata`, so an exception thrown from the game's constructor unwinds through them. The tail at 0x9810 stores `localOverlapTable+j*0xa8+8`, which is `localOverlapTable[j]+1`, the value v60 stores. It picks j by the table value found (image+0x7662308 gives 0, image+0x76df6e8 gives 1). A null object (the original returns) is counted as seen and nothing else happens.
- UClass::Bind, image+0x3a2a031..0x3a2a044: a class bound while the parent is replaced copies the bridge's wrapper. Its constructions are then moved, which is correct, because the wrapper of the same type calls the same original. The removal walk puts it back (`overlapPutBackObjectRaw`, 552-556).
- The copy at image+0x3bb2d15..0x3bb2d38 copies +0xd8, +0xe0 and +0xe8 from rbx to r10, the object found by image+0x3b3fa80, only when rbx's object item has internal flag bit 25. The loop steps by 0x88 over a list. INFERRED: this is the registration of compiled-in classes (stock `UClassReplaceHotReloadClasses`-like), which runs at startup or when a module loads, not in a range. If it did copy the bridge's wrapper into a class object, the removal walk would find that class (its class chain reaches "Class").
- Save and restore, image+0x3a28dae and image+0x3a28c0a. Image+0x3a28d10 allocates a 0x60-byte record and saves into it +0x108, +0x100, +0x110 (when +0xa8 is non-zero), +0x118&1, +0xf8, +0xd8, +0xe0, +0xe8 and the +0x250 array. Image+0x3a28bb0 writes them all back (+0x118 and +0xf8 by OR). Neither function has a rel32 caller. Image+0x3a28d10 is a slot in seven vtables, among them image+0x74bc0c8, slot 0x190/8 of the UClass table image+0x74bbf38. Image+0x3a28bb0 is in one vtable, image+0x77cfe00. This is the stock `UClass::GetRestoreForUObjectOverwrite` / `FRestoreClassInfo::Restore` pair (INFERRED from the layout). Stock code uses it only inside one StaticAllocateObject/construction that overwrites an existing class object in place, on one thread. For a native class, that is a package export overwriting the same-named class, which is not expected in a cooked game (INFERRED). Its worst case is benign. A save before the swap with the restore after it puts the game's wrapper back during the range; the removal CAS then logs "not put back ... holds game+36947f0" and the census shows unmoved instances. A save during the range with the restore after removal puts the bridge's wrapper back after removal; the wrapper is then unarmed and only calls the original. The next proof refuses ("+0xd8 is not the game's wrapper"), so that range runs as v60, and the next removal walk puts the wrapper back. In neither case does a class point at anything that is not mapped code.

### R3. Threads (READ)

- Arming. `InterlockedExchange(&armed,1)` (527) comes after the table copies are written (configure 672-675) and before the first CAS. It is a full fence, so a construction through a replaced pointer always sees complete tables. Reads of `armed`, the class pointer and +0x228 are single aligned 8- or 4-byte accesses: no torn read is possible.
- Removal. After the disarm, a wrapper that had already passed the armed test may still store a table copy after the walk has passed that object. That object is left on `localOverlapTable[j]+1`, whose entry [8] is the tick copy. The tick copy is never unmapped once verified (`LocalNativeCopy.h` 50-54 reuses it, 17-21 and 178 keep it, and `discard()` is reached only before verification). The guard then declines with "the range world is not live" and calls the game's sort, which is exactly the component's behaviour without the bridge. The next removal's walk puts it back. Harness D9 and D10 cover this.
- A second configure copies the tables again with memcpy on the game thread while such a leftover may exist. Every entry except [8] is rewritten with the same value. [8] briefly holds the image's tick (image+0x30c1670) and then the copy. Both are valid code. The tick that reads [8] runs on the game thread (tick-callers note, item 6, MEASURED), so it does not run during the memcpy. This is v60's behaviour.
- Bind on a loading thread during the setup scan can copy the original wrapper into a new derived class just after the scan. That class's components are then not moved. This is a miss, not a fault; the census counts it as `image-table-*` and `classes-on-game-wrapper`.
- Logging. The wrapper logs only when `GetCurrentThreadId()==windowThread` (0x98da `cmp eax,ecx; jne`), and so does the decline line. Install, census and removal run only from `command()` and the window timer (`LocalRangeBridge.cpp` 1033, 1042-1048; `refreshNativeLocalGuard` is called from the timer slices), so on the game window thread. Install also refuses on any other thread.

### R4. Removal, re-entry and process exit (READ, and MEASURED in the harness)

- The order in `removeOriginalOverlapIdentity` (631-655): disarm; the listed classes are put back by CAS; the whole array is walked (+0x228 bridge to image table, and class objects holding a bridge wrapper back by CAS); the range line; v60's spawn function, list and `release()`, unchanged. Left behind after a leave, and harmless as shown above: leftover objects on a table copy, and classes holding the bridge's wrapper that were bound or restored concurrently. Each works with no range configured. The guard declines when `localIdentityWorld` is 0 (`liveObject(0,...)` returns false, `LocalRangeBridge.cpp` 77). The wrapper is unarmed and only calls the original.
- Re-entry: `create()` returns the same verified copy. `localOverlapClassSwapCount` and `armed` are 0 after removal. The proof sees the game's wrappers again (harness D10).
- Process exit with classes still replaced (a quit from inside the range). DllMain detach does only `blackBoxExit` at 63 (`LocalRangeBridge.cpp` 1089-1097; the restore is `==62`). The class pointers keep the bridge's wrapper. Nothing in the tree unloads the bridge (READ: there is no FreeLibrary in `tools/`). The engine's own shutdown runs before ExitProcess, while the DLL is mapped. ExitProcess ends the other threads before DLL detach, and the DLL stays mapped until the process is gone. So a construction during shutdown runs mapped code, and at most moves a component that will not tick again. INFERRED, not testable offline.

### R5. v60 identity (MEASURED)

I built the current tree at 60 and at 63 with the build script's compiler line and output name into `...\scratchpad\v63build\review1\b60` and `b63`. I compared them with my own section comparer (pe.py), not the builder's. At 60, `.text` (182374 bytes), `.rdata`, `.data`, `.pdata`, `.tls` and `.reloc` are identical to `runtime/native/LocalRangeBridge-v60-candidate.dll`. At 63, all six are identical to the staged `LocalRangeBridge-v63-candidate.dll` (`.text` 187446 bytes). The builds at 61 and 62 rest on the builder's MEASURED comparison: I did not redo them, and no source changed after it.

### R6. Change: the harness now seals the fake image (tools/tests/overlap-projectile-harness.cpp)

The builder's harness checked only that the two tables and the first two bytes of each wrapper stayed the same. A write elsewhere in the image would not have shown, including into the class pointers' `.data` pages, which are writable in the real game. Worse, a write made inside the removal walk's `__try` would have been swallowed. Now:
- lines 241-252: a vectored exception handler (it runs before any `__try` frame) counts every write fault inside [base, base+0x96ae000);
- 618-629: `seal()` sets every committed page of the fake image to read-only or execute-read: the two class-pointer `.data` pages and the two wrapper code pages, while the tables are already read-only and the rest is only reserved;
- 651: sealed from D1 to the end of D11; 846: unsealed only while a refusal case edits the fake image, then sealed again; 868-872: `imageWriteFaults==0` is checked, and `imageTablesUnchanged` now also requires it after every step.

MEASURED, mutation check on scratch copies (`...\review1\mut\`). Each mutation adds one write into the fake image's `.data` or code. In the wrapper after the store: the harness ends on the access violation, exit 139, no PASS. In the removal walk, inside its `__try`: 15 checks fail. In the census, inside its `__try`: 16 fail. In install after a swap, into the wrapper's code byte: exit 139. An unchanged control: PASS.

### R7. Findings that need no code change

1. Minor (READ, builder's open question 7). When `configureOriginalOverlapIdentity` fails at line 689 (no spawn function), `removeOriginalOverlapIdentity` prints a range line with the previous range's counters (zeros in a fresh process) and a put-back summary. It is cosmetic: "Original overlap identity setup=0" precedes it. A reader of a failed setup should ignore that line.
2. Minor (READ). `constructions-seen` also counts a call with a null object, which the original wrapper returns from. It is cosmetic, and such calls are not expected.
3. Note (READ). Template-like is decided only by flag 0x10, as D3 says. So archetypes (RF_ArchetypeObject 0x20, for example component templates whose outer is a generated class) are moved. They do not tick, and the census counts them under `on-bridge-table`, not `image-table-range-world`, so the proving number is not affected.
4. Note. The proving number counts any instance in the range world still on an image table. Besides genuine misses, this can include a component bound by `UClass::Bind` on a loading thread during the setup scan (R3), a component restored by the save/restore record (R2), a recycled subobject made before the swap that v60's sweep skipped, and anything past v60's 256-slot list. If the run reports a non-zero value, the found lines and `classes-on-game-wrapper` distinguish these cases.
5. The untracked `tools/run-hands-off-session.head.ps1` that the builder reported is no longer in the working tree (MEASURED: `ls` finds no such file and `git status` does not list it). I did not remove it.

### R8. Test outputs after review 1 (MEASURED)

- overlap-projectile-harness, default 63: `PASS: 199 v63 checks: ...` (171 before, plus 28 checks of the seal and the write watch).
- at 62: `PASS: 77 v62 checks: ...`; at 61: `PASS: 71 overlap-table and projectile-selection checks ...`.
- blackbox-stack-harness: `PASS: 14 flight-recorder stack checks (this program stood in for the game image)`.
- runner-stage-dry-run.ps1: the six `ok   overlapcensus, ...` lines; `dry run finished: 0 problem(s)`.
- I ran the build script's own checks without restaging, because nothing in the bridge changed. `prepare-native-copies.py` ends rc 0, and `tools/NativeCopyMetadata.h` is `d25d42de...` before and after. `audit-weapon-presentation.py` ends `originalCallsVerified: 1`. `test-weapon-native-copies.cpp`, compiled into scratch: `PASS: 81 isolated native-copy checks; ...`.

### R9. Verdict

The question that remains is the one in open question 1: whether the client's protection reacts to a plain heap pointer into the DLL at class+0xd8. Only a proving run longer than about 5 minutes can answer it, and that needs the owner's go-ahead (section 9). Offline, nothing in v63 writes into the image. Its new heap writes are each proved, reversible and harmless if left behind. v60 is byte-identical in its six sections.

## Review 2

Second reviewer, adversarial, November 29. Nothing was launched: no game, no launcher, no runner session, no network. Labels as above. Scratch: `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\v63build\review2\` (`mutate.py`, the mutation runner; `mut-final.txt`, its last output; `b60`..`b63`, the identity builds).

**Result.** No defect that could end or corrupt the game was found in the bridge. Found and fixed: the runner called a census "holds" where it proves nothing (R2-1), and a failing census could not say which instances it counted (R2-2, one read-only bridge line, so the DLL was rebuilt and restaged). The harness missed 13 of 64 deliberate breaks; it now catches 61 (R2-3). The three it cannot catch are not observable on one thread (listed).

### R2-1. Fixed: the runner's judged line (tools/run-hands-off-session.ps1 1809-1812)

READ: the bridge counts an instance under `image-table-range-world` only while `range-configured` is 1 (`LocalOverlapIdentity.h` 606); with no range every instance is `elsewhere`. And an instance whose count faults (for example its outer's GetWorld) is counted under `instances`, `on-image-table` and `unreadable` only, in no subcount (616). The runner printed `0 (must be 0: holds)` in both cases, so a census taken after `leave`, or before the range is set up, or with an unreadable instance, read as a pass. Now: `{k} - MUST BE 0` for any non-zero value (as before), `0, NOT JUDGED: no range was configured at this census` when `range-configured` is not 1, `0, NOT JUDGED: {u} objects could not be read` when `unreadable` is not 0, and `0 (must be 0: holds)` only otherwise. The JSON file is unchanged (same fields, same order). Two dry-run cases added (`tools/tests/runner-stage-dry-run.ps1` 1044-1047).

### R2-2. Added: which instances the judged number counts (tools/LocalOverlapIdentity.h 590, 606, 622-633; runner 1813-1814)

A non-zero proving number alone cannot tell a late-registered component from a recycled subobject, an object past v60's 256-slot list or a class missed by the swap. The census now keeps the first 8 such objects and, after its own line, logs one read-only line each:

`Overlap instance in the range world still on an image table %u of %u: object=%llx name=%s class=%s outer=%llx outer-name=%s`

(names read with `safeName`, `(unnamed)` when unreadable). It deliberately does not begin with "Overlap census", because the runner takes the last line matching `Overlap census` among the first 4 after its mark; 8 detail lines with that prefix could have pushed the census line out. The runner repeats each as `overlap census {n}: bridge: <line>` (dry-run case 'called out, and the bridge's named instances said').

### R2-3. The tests: 64 breaks, each in a scratch copy (MEASURED, `mutate.py`)

Each break edits a copy of `tools/`, builds the harness at 63 from it and runs it. Before my additions 13 were not caught: the +0xd8 proof checked for SpectreOverlapComponent only, the +0xa8 proof for the ability class only, the default object's table for SpectreOverlapComponent only; no refusal of a class object inside the image (neither the found-class check nor the image pointer's); no in-image object given to the wrapper; disarming last instead of first; skipping the removal walk in a range whose proof was refused; logging declines on any thread (the other-thread case ran after the 12 lines were used up, so the limit hid it); not resetting the decline-line count per range; a class chain walked only 2 deep; the census counting range-world instances when no range is configured; an unreadable instance not counted. Added (`tools/tests/overlap-projectile-harness.cpp`):

- 61-63: `objectCountProbe`, a hook in the fake `objectCount()`.
- 767-771 (D7): the detail line, exact, after the census line.
- 776-781 (D8): at the start of the removal's array walk, already disarmed and both listed class pointers already put back.
- 817-827 (D10): a decline on another thread with lines still available: counted, not logged; then one on the game thread: logged (the count restarts per range).
- 831-838: an "object" inside the sealed fake image with an image table at +0x228 and a range-world outer, given to the wrapper's tail: left alone, no write fault.
- 840-862: a class chain 6 deep (five Blueprint classes above SpectreOverlapComponent): its instance counted in the range world; an instance whose outer has no readable table: `unreadable` +1 and in no subcount; at most 8 detail lines.
- 864-866: after removal, `image-table-range-world=0` and `image-table-elsewhere` non-zero.
- 898-913 (D11): six refusals added: +0xd8 of the ability class holding the other wrapper, +0xa8 of the base class, the ability default object holding the other table, the base class's +0x110 pointing at the ability default object, a derived class object inside the image ("lies inside the game image"), the ability class pointer naming a full copy of the class inside the image ("could not be read").
- 936-945: a range whose proof is refused still walks the array at removal and puts back a table copy left from an earlier range.

Result, `mut-final.txt`: control PASS; 61 of 64 breaks fail the harness (by failed checks, or by a write fault in the sealed fake image, exit 0xC0000005). Not caught, and not observable offline on one thread: the class swap made by a plain store instead of a compare-exchange (READ: 534 and 575 are `InterlockedCompareExchange64`); no disarm when no class was swapped (unreachable: the proof requires the base class to hold the game's wrapper, so its exchange succeeds unless another thread changed it in between); the wrapper reading `[rcx]` after the original instead of before (equivalent, the game's wrappers do not write the initializer, READ image+0x36947f0 and image+0x35237f0).

Not testable in the harness at all: the order in `configureOriginalOverlapIdentity` (the swap after the table copies, before v60's sweep, D4), because configure needs the game's code. READ: 671-675 table copies, 705 `installOverlapClassConstructors()`, 707 v60's sweep.

### R2-4. The proof a run will be judged by

- Formats: every new bridge line has a fixed format (section 5 plus R2-2). The census line's fields are `name=<unsigned decimal>` separated by single spaces; the runner's regex `([a-z][a-z-]*)=(\d+)` reads all 18; no field name is a suffix of another in a way that matters (each is matched with its own `=`). `armed` is printed with `%ld` and is 0 or 1.
- Field names in `feel-<Tag>-overlap-census-<n>.json` (unchanged): `census`, `instances`, `on-bridge-table`, `on-image-table`, `on-other-table`, `image-table-template`, `image-table-range-world`, `image-table-elsewhere`, `unreadable`, `range-configured`, `armed`, `classes-on-bridge-wrapper`, `classes-on-game-wrapper`, `constructions-seen`, `constructions-moved`, `constructions-template`, `constructions-off-thread`, `constructions-unarmed`, `sort-declines`. The dry run checks the file text exactly and the field order.
- Can `image-table-range-world` be wrong?
  - Missed instance by class chain: no. The chain is walked up to 64 classes (433-437); the research found no derived class (classes-and-construction.md 5), and the harness now checks 6 deep.
  - Template counted as instance: no; flag 0x10 on the object or its outer, or no outer, puts it under `image-table-template` (603). Archetypes whose outer is a generated class (no flag 0x10) reach GetWorld; their world is not the range world (INFERRED: a class's GetWorld follows its outer, a package), so they count as `elsewhere`, never as range world.
  - Outer not an actor: GetWorld is UObject's virtual at slot 0x170/8 for every object (READ: v60 uses the same slot for actors, 95); for a component whose outer is a level or another component it gives that level's or component's world, which is the world it ticks in. INFERRED, stock.
  - A guard that hides a failure: an exception inside one object's count raises `unreadable` and leaves that object in no subcount, so the number could be low; the runner now refuses to call 0 a pass when `unreadable` is not 0 (R2-1).
  - Census not taken (class pointers unreadable): no file is saved and the bridge's reason is said; the lead's terms should treat a missing file as a failure.
  - Pass terms should therefore read: the file exists, `range-configured` 1, `unreadable` 0, `image-table-range-world` 0. The runner line says exactly that.
- The stage saves the file: READ 1779-1815 (`Save "overlap-census-$n"` at 1803, through the runner's `Save`, 229-232); MEASURED in the dry run (8 cases, all ok).

### R2-5. What only a live run can show, and where v63 shows it

| Unknown | Where it shows |
|---|---|
| The client's protection reacts to a plain DLL pointer at class+0xd8 | the runner's `ENDED BY ITSELF`; the tick in the prefix of `Overlap class constructors replaced on ...` against the black box's end tick |
| The live layout matches (pointers, +0xd8 plain, sizes, default objects) | `Overlap class proof ...` lines; any `Overlap class proof differs: ...` |
| A Blueprint class derived from either exists | `Overlap class constructor found ... name=...` lines (more than 2), `replaced on N of N` |
| The engine really constructs these components through class+0xd8 | census `constructions-seen` / `constructions-moved` rising after spawns (e.g. after `kitsthree`); `on-bridge-table` |
| Constructed before the swap and joined the range world after the sweep; recycled subobjects; more than 256 at setup | `image-table-range-world` non-zero, and the new `Overlap instance in the range world still on an image table ...` lines (R2-2) name them |
| Construction on the asynchronous loading thread | `constructions-off-thread` |
| Templates moved and instances inheriting a table copy | `constructions-template`, `on-bridge-table` vs. `constructions-moved` |
| A class pointer put back by the engine's save/restore record during a range | census `classes-on-game-wrapper` non-zero while `armed=1`; at removal `Overlap class constructor not put back: ... holds game+36947f0` |
| Whether a decline is a fault path in the range | `Original overlap identity sort declined ... reason=...` lines; `sort-declines` |
| Cost of the setup pass and the census | prefix ticks: first `Overlap class proof` to `replaced on`; `Command=...:overlapcensus` to `Overlap census:` |
| Leave puts everything back | the census after `leave`: `on-bridge-table` 0, `classes-on-bridge-wrapper` 0 (the runner says NOT JUDGED for the range-world number there, correctly) |

### R2-6. The diff read again for changes to v60's behaviour at 63 outside D1-D9 (READ)

None found beyond the builder's listed deviations. Checked: the sort guard at 63 tests the same conditions in the same order and calls the game's sort on every decline; `:recoveryscheduler` is the only refused route (`candidate`, LocalRangeBridge.cpp 542), and the range setup uses `recoverylocal` (range-setup-manifest.ps1 20; start-merged.ps1 249 default); `NativeRecoveryGates::remove`/`LocalPresentationGate::remove` at 63 return true when inactive, as at map travel (797-798); DllMain at 63 is v60's; the spawn hook and v60's sweep are unchanged and simply find already-moved components (fewer `Original overlap interface initialized` lines, expected). The black-box layout at 63 is v60's (deviation 1); the v62 stack reader keys on the `SMSTK1` magic, which is absent.

### R2-7. Rebuilt, restaged, identity (MEASURED)

- Sources at 60, 61, 62 built with the build script's line and output names into `review2\b60..b62`: `compare-sections.py` against the v60, v61, v62 candidates: `RESULT: identical in .text .rdata .data .pdata .tls .reloc` (each).
- Restaged with `tools/build-presentation-candidate.ps1 -FiringPresentation -Version 63 -Stage`: `PASS: 81 isolated native-copy checks; ...`, `Staged v63 for testing (start-merged.ps1 -BuildVersion 63). The desktop launch target is unchanged.` New SHA-256 `a8b4679bd151de4adb03a266bbc239ea67214ec66420d74ee474b37d05db6304` (`build-v63.json` `a4e75d1a...`, `completedUtc` 08:22:24). A scratch build at 63 is identical to it in the six sections.
- `runtime/native/latest-build.json` `da5c7798...80d4` before and after; v60/v61/v62 DLLs `379693c0...`, `abac57db...`, `4efb6f62...` unchanged; `tools/NativeCopyMetadata.h` `d25d42de...` before and after.
- `write-sites.py` on the new DLL: the same 10 references (10 by byte scan), only in `LocalNativeCopy::create` (now 0x10ec0) and the runtime's pseudo-relocation code (0x12260, 0x12560), 0 direct calls to the thunks; `__RUNTIME_PSEUDO_RELOC_LIST__` == `_END__` == rva 0x3f958 (empty). Strings absent: "Original overlap image tables", "Overlap sort call site", "trampoline", "SMSTK", "redirect", "NativeRecoveryGates", "LocalPresentationGate".

### R2-8. Test outputs after review 2 (MEASURED)

- overlap-projectile-harness, default 63: `PASS: 265 v63 checks: ...` (199 before).
- at 62: `PASS: 77 v62 checks: ...`; at 61: `PASS: 71 overlap-table and projectile-selection checks ...`.
- blackbox-stack-harness: `PASS: 14 flight-recorder stack checks (this program stood in for the game image)`.
- runner-stage-dry-run.ps1: eight `ok   overlapcensus, ...` lines; `dry run finished: 0 problem(s)`.

### R2-9. Verdict

Offline, v63 is ready for an unattended proving run, which still needs the owner's go-ahead. Its pass terms must use `range-configured` 1 and `unreadable` 0 together with `image-table-range-world` 0 (the runner line now does). The open risk is unchanged and only a run longer than about 5 minutes can answer it: whether the client's protection reacts to the plain DLL pointer at class+0xd8.
