# Bridge v62 (staged only): v60, plus the sort guard at its one call site

Staged 2026-11-28 20:23. `runtime/native/latest-build.json` still names v60 (unchanged by content, sha256 da5c7798...). Nothing was launched.

## 1. What v60 is, and how v61 is kept out

- MEASURED: v60 is the current sources with the two headers of git `eac0030` (`tools/LocalOverlapIdentity.h`, `tools/LocalProjectilePresentation.h`). Built from them with `-DSPECTRE_PRESENTATION_BUILD=60` under its own file name, the DLL matches `runtime/native/LocalRangeBridge-v60-candidate.dll` (sha256 379693c0...) in `.text`, `.rdata`, `.data`, `.pdata`, `.tls` and `.reloc`. Only 14 bytes differ: the COFF time stamp (file offset 0x80) and the time stamp and PDB GUID in `.buildid`. Today's sources built at 61 match v61 the same way. The output file name is part of the image (export name), so the comparison builds use the original names.
- The v61-only code stays in the files but compiles only when `SPECTRE_PRESENTATION_BUILD==61`:
  - `tools/LocalOverlapIdentity.h` 68-136: the switch of the image tables (`overlapEntriesSwitch`, `restoreOriginalOverlapImageTables` and the rest). Also 268-271 in `removeOriginalOverlapIdentity` and 318-329 in `configureOriginalOverlapIdentity`.
  - `tools/LocalProjectilePresentation.h` 13-181: the selector that finds classes by their class chain. After `#else` (182-262) is v60's selector, copied unchanged from `eac0030`: the four class names, matched against the function's outer. A diff shows both blocks are verbatim.
- MEASURED that this holds after the edit:
  - The edited tree built at 60 is still identical to v60 in the sections listed above. Built at 61 it is identical to v61.
  - Preprocessing at 60 and at 62 (`zig cc -E -P`) gives outputs that differ only in additions and in one line, `candidateVersion` "60" to "62". Every addition is a `>=62` block.
  - The staged v62 DLL contains none of v61's strings ("Original overlap image tables", "installed on %u of %u", "required class %s"). It does contain v60's "installed class=%s".
  - The v60 session in `logs/range-bridge.log` 90581-90616 shows the same thing: four "installed class=" lines, no "installed on N of N" line and no table line.

## 2. What v62 adds (only `SPECTRE_PRESENTATION_BUILD>=62`)

| File | Where | What |
|---|---|---|
| `tools/LocalOverlapIdentity.h` | 137-266 | The call-site redirect: `overlapSortRedirectInstall`, `overlapSortRedirectRestore`, `overlapSortTrampolineCreate`, `installOverlapSortRedirect`, `removeOverlapSortRedirect` |
| `tools/LocalOverlapIdentity.h` | 331-334, in `configureOriginalOverlapIdentity` | `installOverlapSortRedirect()`, called after v60's "Original overlap cache configured" line. Its result does not decide the step. |
| `tools/LocalRangeBridge.cpp` | 1077-1082, `DllMain` | On `DLL_PROCESS_DETACH`, `removeOverlapSortRedirect()`. Writes no log. |
| `tools/LocalBlackBox.h` | 20-26, 43-53, 63-97, 119-121, 173-175 | The stack ring (step 4, below) |

The per-component copy, the spawn hook, the tables and the projectile hook are all v60's.

### Bytes verified

- READ, `tools/image-dis.py at 0x30c1838` on `runtime/client-image.bin`: `30c1838 call 0x30e30a0`.
- The quadword at 0x30c1838 is `e8 63 18 02 00 49 8b 7f`. The call's rel32 is 0x21863, and 0x30c183d + 0x21863 = 0x30e30a0. The last three bytes are the start of `mov rdi,[r15+0x28]` and are not changed.
- READ: in all of `.text` (0x1000-0x704d000) there is one rel32 field that resolves to 0x30e30a0, at 0x30c1839. The image holds no absolute pointer to 0x30e30a0.
- READ: the only absolute pointers to the tick 0x30c1670 are at 0x7662340 and 0x76df720. These are entry [7] of the two tables.
- At install, the running image is checked the same way:
  1. The quadword at base+0x30c1838 must be 8-aligned within one cache line (offset 0x38 in its 64-byte line).
  2. The page must be readable (`LocalNativeCopy::preparePages`).
  3. Byte 0 must be E8, and site+5+rel32 must equal base+0x30e30a0.
  4. If anything differs, nothing is written and the refused line is logged with the eight bytes seen.

### The write and the thread

- The install runs on the game window thread. `configureOriginalOverlapIdentity` is reached only from the `overlapidentity` step of `command()`, which runs from the window timer (`Timer`, `SetTimer` on the game window) in the lifecycle batch. `installOverlapSortRedirect` refuses on any other thread (`GetCurrentThreadId()!=windowThread`).
- MEASURED: that thread is the game thread, and the sort runs on it.
  - All 76 "Original overlap identity cache used" lines in `logs/range-bridge.log` are on their session's window thread.
  - The crash in `swap3` was on thread 33084, which was that session's window thread (`logs/blackbox-swap3.bin`).
  - So when the write is made, the game thread is in its message pump between frames, not in the tick.
- Even if another thread were executing that call:
  - The eight bytes are replaced by one `InterlockedCompareExchange64` on an 8-aligned quadword inside one cache line. Every processor sees either the old or the new 5-byte call, never a mix.
  - The page stays executable throughout (`PAGE_EXECUTE_READWRITE`, then its previous protection restored), and `FlushInstructionCache` follows.
- The trampoline is `ff 25 00 00 00 00` followed by the absolute address of `localOriginalActorSort`. It sits in its own 4 KiB allocation in the first free 64 KiB granule above the image that is within rel32 reach, and it is made execute-read before use. It is never freed.
- A second install is a no-op. On a later range entry `configure` runs again, the install sees its own bytes and logs nothing.
- `removeOriginalOverlapIdentity` leaves the redirect in place. After leaving the range, `localIdentityWorld` is 0, so the guard falls back to the game's own sort.
- On unload, the original quadword is put back only if three things hold: the page is still committed, it belongs to the same image allocation, and it still holds this bridge's bytes. Foreign bytes are left alone.
- INFERRED, not tested: `tools/LocalNativeCopy.h` line 8 says "Original executable pages remain unchanged". This is the first write to the image's code in the v60 line, though the code base has precedents (`NativeRecoveryGates.h`, `LocalPresentationGate.h`).

## 3. Unwinding

- The trampoline is entered by the game's own `call` and leaves by `jmp`. It pushes nothing and changes no register, so it never has a frame.
- `localOriginalActorSort` starts with the stack exactly as the direct call would have left it: return address base+0x30c183d on top. That function is compiled code in the DLL with its own `.pdata` entry. Its `__finally` needs one.
- The unwinder therefore goes: the sort's frames (image) -> `localOriginalActorSort` (DLL) -> the tick (image). If a thread is ever stopped on the jump itself, there is no function entry and the leaf rule (return address at [rsp]) is correct for it.
- The same pattern is the override thunk of `LocalNativeCopy` (line 72), which v60's seven components have used since v37.
- MEASURED in the harness (C6), on a fake caller that has unwind data:
  - A fault in the game's sort under the redirected call is caught by a handler above the call.
  - The guard's `__finally` gives the world back (world+0x48 == 0 afterwards).
- Finding, not changed: the overlap tick copy does register unwind data. `LocalNativeCopy::create`, lines 157-171, calls `RtlAddFunctionTable` with the live image's own UNWIND_INFO records, rebased to the copy, and verifies the lookup.
  - The 16-byte override thunks after the copy have none, by design.
  - The record's "made-up unwind data" (run `ver61`) is therefore inaccurate.
  - INFERRED, open: if the tick's unwind info has a language handler with scope tables, those image RVAs do not cover the copy. The original's own `__try` scopes would then not apply inside the copy. The saved image's unwind table is blank, so this needs a live read.

## 4. Return addresses on an access violation in the image (done; small)

- `tools/LocalBlackBox.h`: for an access violation whose address is inside the image, the existing vectored record also walks up to 12 return addresses. It walks from a copy of the fault's context (`RtlLookupFunctionEntry`/`RtlVirtualUnwind`, leaf rule otherwise).
- It stays inside the thread's committed stack, and each frame must be strictly higher than the one before.
- Nothing is allocated: one static `CONTEXT`, and one walk at a time (others are counted in `stackSkipped`).
- A fault inside the walk is in ntdll or the DLL, never in the image, so it is not walked. It is caught.
- The ring (16 entries, magic "SMSTK1") is appended after the hitches, so every offset `tools/read-blackbox.py` reads is unchanged. That reader still decodes a v62 file, which was tested.
- Read the new ring with `tools/pending/bridge-v62/read-blackbox-stacks.py logs/blackbox-<tag>.bin`.
- The stacks are written to the recorder file, not to `range-bridge.log`. Writing a file from the handler would allocate.
- MEASURED: in-image access violations that the game handles itself occur in a burst at start (game+0x396ae36, for example `blackbox-ver61.bin`). The walk is a few lookups each.

## 5. Tests (offline)

- `tools/tests/overlap-projectile-harness.cpp`, default build (v62): `PASS: 66 v62 checks: the sort's call-site redirect, the sort guard and the saved image's tables, against fakes (the game was not started)`. The C sections:
  - C1: the saved image's bytes are accepted. The rel32 lands on the trampoline, opcode and next instruction are untouched, protection is restored, and the trampoline has no unwind entry while the guard has one.
  - C2: a second install is harmless.
  - C3: restore puts the bytes back; a second restore writes nothing; reinstalling reuses the trampoline; foreign bytes are left alone.
  - C4: E9, wrong target, NOPs and an uncommitted site are each refused with nothing written and nothing allocated.
  - C5: the call is executed through the trampoline into the guard (driver lent, world restored) and falls back after the range is left.
  - C6: exception unwinding (above).
  - C7: the bridge's entry and its log lines.
- The same file with `-DSPECTRE_PRESENTATION_BUILD=61`: `PASS: 71 overlap-table and projectile-selection checks against fakes (the game was not started)`. v61's 71 checks are unchanged.
- `tools/tests/blackbox-stack-harness.cpp`: `PASS: 14 flight-recorder stack checks (this program stood in for the game image)`.
- The build script's own checks: "PASS: 81 isolated native-copy checks ...".

## 6. Staged build

- `runtime/native/LocalRangeBridge-v62-candidate.dll`, sha256 `fb68d1d1fa281b968c3462ffd9526e5d9b1cf470abe3980dafe2d44c33723eaa`.
- `runtime/native/build-v62.json` (staged).
- `latest-build.json` was the same before and after (sha256 `da5c7798728f1c2fd40ee8fcf8cb17bbc9be05e61fd64aa50718f880e3de80d4`, version 60).
- `tools/NativeCopyMetadata.h` was rewritten by the build script with identical content.

## New log lines (exact formats)

- `Overlap sort call site redirected at game+0x30c1838: bytes %s now %s, trampoline=%llx to the guarded sort=%llx`
  - Expected on the real image: `bytes e8 63 18 02 00 49 8b 7f now e8 XX XX XX XX 49 8b 7f`, where `XX` is the trampoline displacement.
- `Overlap sort call site redirect refused: %s; bytes at game+0x30c1838: %s`
  - The reason is one of:
    - `no image or no guard`
    - `the call's quadword is not aligned inside one cache line`
    - `the call site is not readable`
    - `not a call (E8)`
    - `redirected before and no longer as this bridge left it`
    - `the call does not target the sort at game+0x30e30a0`
    - `no memory within rel32 reach of the call for the trampoline`
    - `the trampoline is out of rel32 reach`
    - `the call site could not be written, or changed while it was written`
    - `not on the game window thread`
  - The bytes are `not read` when nothing was read.
- Unchanged: `Original overlap identity cache used count=%d; standalone world restored`.

## Proposed proving run (needs the player's word; about 3 minutes)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag v62swap -BuildVersion 62 -MasterVolume 0.3 -Stages gate,hitsetup,script:mod/probe/sound-capture.js:start-a:1,puck,swap,script:mod/probe/sound-capture.js:stop:1,kitsthree,soundsreport,leave

These are the stages of `swap3`. That run ended the game on v60 three times out of three, counting `swap2` and `swap4`. v62 passes only if every term holds:

1. `logs/hands-off-v62swap.txt`:
   - "session v62swap starting: build v62".
   - "(NativeLocal, v62): 32 setup steps ran in-game". 32 is today's v60 setup list, as in `swap4`, `swap5` and `aim2`.
   - "damage feedback from the range setup (feedback-1): PASS".
2. `logs/hands-off-v62swap.txt`:
   - "kits (three): walked 3 of 3: Soldier 3/3, Guardian" at 2/3 or 3/3, "AreaControl 3/3".
   - No "a probe did not finish". `swap3` also printed "walked 3 of 3" while failing, with AreaControl 0/3, so that line alone does not decide.
3. `logs/hands-off-v62swap.txt`:
   - "menu return: launcher reports the main menu ready again" and "game still running 30 s after leaving the range".
   - The run ends "completed with the game still running".
   - No "ENDED BY ITSELF".
4. `python tools/read-blackbox.py logs/blackbox-v62swap.bin`: no "access violation at game+0x30e365e", and the exit path is not "unhandled exception".
   - If any in-image access violation appears, report `tools/pending/bridge-v62/read-blackbox-stacks.py logs/blackbox-v62swap.bin` beside it.
5. `logs/range-bridge.log`, this session (after its "Bridge initialized windowThread=N"):
   - Exactly one "Overlap sort call site redirected at game+0x30c1838: bytes e8 63 18 02 00 49 8b 7f now e8 ", on thread N.
   - No "Overlap sort call site redirect refused".
   - At least one "Original overlap identity cache used".
6. `logs/range-bridge.log`, this session: v60's setup lines, as in 90581-90616, are unchanged and in the same order:
   - "Recovery configured=1 candidate=0 reason="
   - "Original overlap cache configured driver=... components=7", followed by the redirect line, then "Original overlap identity setup=1"
   - "Aim presentation: step-start copy installed components=1" and "=2"
   - exactly four "Original projectile display initialization installed class=" lines (JS_RedeployThrow_Projectile, JS_GrenadeProjectile, JS_Soldier_FlashProjectile, JS_Soldier_SplinterSubProjectile)
   - no "installed on" line and no "Original overlap image tables" line.

Measured, not deciding (a second session, only after the first passes):

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag v62kits -BuildVersion 62 -Stages gate,hitsetup,kits,leave -Kits Momentum,Remnant -KitPass v62

- Vector Dynamics (Sponsor_Momentum) ended `kits1`, and Monark (Sponsor_Remnant) ended `barrier1`, both at game+0x30e365e.
- Report the following:
  - each kit's "kit ... (v62)" lines in `logs/hands-off-v62kits.txt`
  - whether the game is still running after both kits
  - `tools/read-blackbox.py logs/blackbox-v62kits.bin`, together with the stack ring for any access violation in the image.

## Open questions

- Does the community loader ever restore or re-protect the image's code pages after the write? If it does, the redirect could be lost silently. The run shows a crash only if a fault returns; the stack ring then names it.
- Under the guard, does the overlap tick ever run on more than one thread at once? `localOriginalActorSort` lends world+0x48 and takes it back, and two threads doing that together could take it from each other. Every sort measured so far ran on the game thread.
- Does the tick's own unwind info carry a language handler whose scope tables would not cover the copy? This needs a live read.
- The "identity cache used" line is capped at 12 per range entry and is shared with the per-component path. A count of sorts that arrive through the redirect would need a separate entry point. It was left out to keep the change to what was asked.

## Review (2026-11-28, second agent; nothing launched, nothing promoted)

### Checked, no fault found
- **Diff scope.** `git diff -- tools/` touches only what the task allows. `FIRST-PRINCIPLES.md` shows as modified, but its time stamp is 20:09:56, the time of commit 9a598af and before this work. The modification is the "Direction from Briggs" lines. `tools/NativeCopyMetadata.h` is unchanged in git.
- **v61 cannot run in v62.** MEASURED:
  - Against `eac0030`, `tools/LocalOverlapIdentity.h` only adds lines. The `#else` block of `tools/LocalProjectilePresentation.h` is `eac0030`'s file verbatim.
  - Every call to `overlapEntriesSwitch`, `restoreOriginalOverlapImageTables` and `originalOverlapImageEntry` sits inside `#if SPECTRE_PRESENTATION_BUILD==61`. So does the class-chain selector.
  - I rebuilt the current tree at 60 myself. It is identical to `LocalRangeBridge-v60-candidate.dll` in `.text`, `.rdata`, `.data`, `.pdata`, `.tls` and `.reloc`; only `.buildid` differs. This holds both before and after my change.
  - The restaged DLL contains none of v61's strings. The per-component path (copy, spawn hook, tables) is v60's code, unchanged.
- **Bytes.** READ (`tools/image-dis.py at 0x30c1838 30 8`): the instruction before is `30c1835 mov rcx, r13` (`49 8b cd`), so 0x30c1838 starts an instruction: `call 0x30e30a0`, bytes `e8 63 18 02 00`.
  - A numpy scan of `.text` for E8, E9 and 0F 8x rel32 fields finds exactly one branch to 0x30e30a0, at 0x30c1838.
  - There are no short jumps to it, and no absolute pointer (`ImageBase+0x30e30a0`, aligned or not).
  - The three dwords equal to 0x30e30a0 in `.rdata` (0x7f8038c, 0x7f8039c, 0x7f803c0) are chained-unwind RUNTIME_FUNCTION triples {0x30e30a0, 0x30e30cf, 0x7f8035c}. They are not code references.
  - The fault 0x30e365e lies inside the sort's body. Its loop branches back there from 0x30e393f and 0x30e3967. The sort ends near 0x30e397d. The only outside branches into 0x30e30a1-0x30e3a00 are calls to 0x30e3980 and 0x30e39c0, which are separate small functions after it.
  - The tick is pointed at only from 0x7662340 and 0x76df720.
- **Displacement.** `patched` keeps bytes 0 and 5-7 and replaces bytes 1-4 with `trampoline-(site+5)`.
  - The trampoline is searched for only above the image, from `image+0x96ae000` up to `at+16-(site+5) <= 0x7fffffff`, so the displacement is positive and fits. If nothing fits, the install is refused and nothing is written. There is no "below the image" case to get wrong.
  - `ff 25 00 00 00 00` + imm64 is `jmp [rip+0]` reading t+6..t+13, which is correct.
- **Calling convention.** READ, call setup at 0x30c1822-0x30c1835: `rcx=r13` (array), `edx=esi` (count, int), `r8d=movzx byte [rsp+0x78]` (bool), `r9d=0` (bool).
  - The sort reads `edx` (`cmp edx,2`, `movsxd rax,edx`), `r8b` and `r9b` (`movzx`). That matches `(uintptr_t*,int,bool,bool)`.
  - After the call the tick does not read rax. It reads only rsi, r13, r14, r15, rbp and rbx, all nonvolatile, which compiled code preserves.
  - The trampoline pushes nothing, so the guard enters with rsp at 8 mod 16, as after any call. The tick copy's override has used this exact pattern and signature at the same call since v37.
- **Second range entry.** The live tick's hash changes once the redirect is in, so a fresh `LocalNativeCopy::create` would refuse it. It is never asked to: `create` reuses the verified copy without re-hashing (`tools/LocalNativeCopy.h` 53-54, `release` keeps `verified`). The redirect is installed only after a successful create in the same call. A second install returns 2 and logs nothing.
- **Thread of the install.** It runs on the game window thread. `command()` runs from `Timer` (`SetTimer` on the game window, `tools/LocalRangeBridge.cpp` 1035-1046, 1048), and `installOverlapSortRedirect` refuses on any other thread. That thread is in the message pump and not in the tick. A frame already inside the sort would return to 0x30c183d, which is not changed.
- **Unwinding.** The argument holds. The trampoline is never a return address. The guard has `.pdata`. The fault walk in the harness's C6 crosses the redirect.
  - The builder's finding is right. `LocalNativeCopy::create` (157-171) registers the image's own UNWIND_INFO for the copy through `RtlAddFunctionTable`; only the 16-byte thunks have none.
  - v62 adds no relocated code: one 14-byte jump with no frame. It adds no copies and no components.
- **Recorder.** File size: `sizeof(BlackBox)` grows from 15576 to 17512 bytes, so the mapping is 20480 bytes. The offsets `tools/read-blackbox.py` uses are unchanged; it read a v62 file correctly.
  - MEASURED (synthetic, scratch program): a caught in-image access violation costs 1.24 us at build 60 and 1.48 us at build 62, including the 12-frame walk.
- **Harness.** I broke the logic one change at a time. Each break failed the harness, either with FAILED lines or by crashing before its PASS line (rc 139/127). The breaks:
  - no target check
  - no E8 check
  - displacement written at byte 0
  - displacement computed from site+4
  - restore that writes nothing
  - no "already installed" check
  - protection not restored
  - trampoline disp32 not zero
  - no thread check
  - guard without `__finally`

### Findings
1. **Serious, fixed.** The redirect exposed the guard to every thread that runs the image's tick.
   - In v60 the guard (which writes world+0x48 and clears it) was reachable only from components the bridge put on the copy. Through the call site it is reachable from any thread. Two threads lending at once could clear each other's lend mid-sort. That would reproduce the 0x30e365e read, or leave the world with a net driver.
   - Every measured sort ran on the game thread, so this is a guard against something not yet seen.
   - Fix: `tools/LocalOverlapIdentity.h` 252-277, `localRedirectedActorSort`, is now the trampoline's target (line 283). On the game window thread it calls `localOriginalActorSort`, unchanged. On any other thread it calls the game's sort at image+0x30e30a0 directly, which is exactly v60's behaviour for that call.
   - The per-component copy still targets `localOriginalActorSort` and is unchanged.
2. **Minor, fixed.** Nothing in the log could show that the redirect itself carried a sort, so proving term 5 could pass on the per-component path alone.
   - New line, once per range (written by `logOverlapSortRedirectUse` from `removeOriginalOverlapIdentity`, lines 272-277 and 295-297, only when the redirect is installed and a range was configured):
     `Overlap sort call site, this range: sorts through the redirect=%ld, identity cache lent=%ld; on other threads, the game's own sort=%ld`
   - The counts are reset at each `installOverlapSortRedirect`.
3. **Minor, not changed.** The unload restore requires `AllocationBase == image` for the call site's page. If the community loader maps `.text` as a separate allocation, the restore is skipped silently, with the bytes left redirected at process exit. That is harmless: the trampoline stays mapped, and DllMain detach runs only at ExitProcess after the other threads have ended.
4. **Minor, not changed.** The stack ring holds 16 entries, and every first-chance in-image access violation is walked. For example, `blackbox-aim2.bin` has bursts of 19 at game+0x396ae36 that the game handles. Later in-image faults can push an earlier stack out. An unhandled crash is the last fault, so its stack stays.
   - The walk calls `RtlLookupFunctionEntry` inside the VEH, for frames above the handler too. Those calls could reach the loader's function-table callback (see `preparePages`). The OS dispatcher makes the same lookups for the frames below the handler anyway.
5. **Minor, not changed.** A locked 8-byte compare-exchange inside one line is the usual hot-patch method. It is not Intel's documented cross-modifying-code protocol. Here that does not matter, because the write is made on the game thread and no other thread is known to execute the tick.
6. **Minor (nit), not changed.** The refused line prints "not read" when the read succeeded but the quadword was 0.
7. **Minor (record), not changed.** This is the first write to the image's executable code in the v60 line. That contradicts `tools/LocalNativeCopy.h` line 8 ("Original executable pages remain unchanged"). The record needs a line on this; `FIRST-PRINCIPLES.md` was not edited.
8. **Minor (scope), not changed.** The guard lends only when every actor in the sort is in the range world and has net driver name "GameNetDriver" (`localOriginalActorSort` 20-32). Otherwise it falls back to the crashing sort.
   - Nothing offline shows that the actors of swap3's sort (the two bodies and the area) pass. If they do not, v62 behaves as v60. Only the proving run decides.

### Tests after the review
- `overlap-projectile-harness` (v62): `PASS: 77 v62 checks: the sort's call-site redirect, the sort guard and the saved image's tables, against fakes (the game was not started)`. That is the builder's 66 plus 11 in C8, which covers:
  - game thread lends
  - another thread gets the game's sort with nothing lent
  - the counts
  - the leave line once, and none when no range is configured
- With `-DSPECTRE_PRESENTATION_BUILD=61`: `PASS: 71 overlap-table and projectile-selection checks against fakes (the game was not started)`.
- C8 fails if any of these is broken: the thread check, the trampoline target, or the leave line.
- `blackbox-stack-harness`: `PASS: 14 flight-recorder stack checks (this program stood in for the game image)`.
- Build script: `PASS: 81 isolated native-copy checks; ...`, then `Staged v62 for testing (start-merged.ps1 -BuildVersion 62). The desktop launch target is unchanged.`

### Restaged
- `runtime/native/LocalRangeBridge-v62-candidate.dll`, SHA-256 `4efb6f62a8e8196146f54214335169386e3f97b313b5179f411a5e919ce5d476`. This replaces the builder's `fb68d1d1...`, and `runtime/native/build-v62.json` names it.
- `runtime/native/latest-build.json` was identical before and after by content: SHA-256 `da5c7798728f1c2fd40ee8fcf8cb17bbc9be05e61fd64aa50718f880e3de80d4`, version 60, file `LocalRangeBridge-v60-candidate.dll`.

### Proving terms, amended
- Term 5 adds a check at range leave in `logs/range-bridge.log`. The line "Overlap sort call site, this range: sorts through the redirect=N, identity cache lent=M; on other threads, the game's own sort=K" must appear once, with N >= 1.
- M >= 1 is expected after the puck-swap-ability stage. M = 0 with no crash would mean the stage did not reach the case.
- Record K. Any K > 0 refutes "the tick runs only on the game thread".
