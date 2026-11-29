# Bridge v65 (staged only): the death presentation switches itself on after every completed range setup

Staged 2026-11-29 (build record `completedUtc` 11:59:29 UTC). Nothing was launched: no game, no launcher, no `start-merged.ps1`, no runner session, no network. Not committed.

Labels: READ (a source file:line, or a built DLL at an RVA), MEASURED (a test's or a checker's output, a log line), INFERRED (with what it rests on).

**Staged DLL:** `runtime/native/LocalRangeBridge-v65-candidate.dll`, SHA-256 `55678e4ccdf3fd69fdaf37b2946f93372e00c50eda7a71a88965214232887fd5`, registered in `runtime/native/build-v65.json` (staged; selectable with `-BuildVersion 65`, not the desktop target; SHA-256 of the record `e199c92d35981a01d3ba47c1d4a974127d270f9a04115583845991d71c3d7be1`).

**Unchanged (MEASURED, `sha256sum` / `Get-FileHash` before my first edit and after the last build):** `runtime/native/latest-build.json` `a4e75d1ae7a1912ed9eb964853e87948e1c03fd240caf6e04b38c47080dada2f` (names v63); v60 `379693c0...`, v61 `abac57db...`, v62 `4efb6f62...`, v63 `a8b4679b...`, v64 `dcecbe57...` candidate DLLs; `tools/NativeCopyMetadata.h` `d25d42de...` (rewritten by the build script with identical content).

## 0. The answer

- Every step of F1-F6 was built; none was found wrong. Two readings beyond the text and one added log form are in section 8.
- At >=65 the end of `lifeRunSetup` stores the completion time, after `lifeState=LifeRange` and the `range` state file are written. Nothing else happens there. On the same timer delivery (after the lifecycle pass) and later ones, a guarded call tries `installDeathPresentation(rangeWorld)`, the routine `deathpresentation on` uses. A "not ready" refusal is tried again at most once a second, until 30 s after the setup. Any other refusal ends the attempts. `runtime/death-presentation.txt` whose first word is `off` means no attempt. A command `on` or `off` ends the attempts. Leaving, removal and a new range entry also end them.
- The setup's result and `lifeState` cannot be changed by the attempt. The header that holds it is included before `lifeState` is declared (READ `tools/LocalRangeBridge.cpp` 376-378 against 848-852), so it cannot name the lifecycle's state. The one call inside `lifeRunSetup` is two stores. The attempt runs in a separate timer step with its own `__try`, and its handler does not touch the lifecycle.
- Offline: the harness passes 559 checks at 65 (151 new) and 408 at 64. 20 of 20 deliberate breaks of the new code fail it. The runner dry run has 0 problems (5 new death-stage cases). v60-v64 are identical to their candidates in the six sections. The staged v65 is identical to a rebuild from the final sources. write-sites finds the same 10 references as v63 and v64, and none can reach the image.
- A live run is needed for what no fake can show: whether the dummy is ready when the setup completes, and how many attempts it takes (section 9 proposes it).

## 1. What was read, and where the attempt sits

- `lifeRunSetup` (READ `LocalRangeBridge.cpp` 955-1020). The step loop is the `while(lifeStepIndex<lifeStepCount)` at 959-976. A failing step sets `LifeFailed` (966-974), and a waiting native step may retry for 10 s (969). After the loop: the controller check (980-982), the frame-pacing choice (998-1012), then `lifeState=LifeRange;lifeWriteState("range",...)` (1013). The v65 call is at 1014-1019, after 1013. It is outside the loop (the loop has ended and the function returns right after) and inside the settled range (`lifeState` is `LifeRange`).
- `lifeRunSetup` runs inside `timerLifecycle`'s `__try`. Its handler sets `LifeFailed` (READ 1085-1087). An attempt made there could fail the setup through an exception. So the attempt is not made there. Only the time is stored: `deathPresentationSetupCompleted` (`LocalDeathPresentation.h` 97) does `deathSetupCompletedAt=now; deathSetupPhase=DeathSetupArmed`, two stores of statics, which cannot fault.
- The attempt: `Timer` (READ 1107-1124) runs `timerLifecycle()`, then at >=65 `timerDeathSetup()` (1117-1119), then `timerDeathPresentation()`. `timerDeathSetup` (1105) calls `deathPresentationSetupTimer(lifeRangeSettled(), GetTickCount64(), deathRangeWorld)`. That call has its own `__try` (`LocalDeathPresentation.h` 614-620). Its handler logs, calls `removeDeathPresentation("after an exception in the attempt at range setup")`, and does not rethrow. `deathRangeWorld` (1102) is `scan(false).world`, the lookup the command uses (READ 505). `busy` (1109) keeps the attempt from re-entering itself, the mailbox commands and the deferred tick. All of them run on the same window thread.
- So the first attempt is made on the timer delivery that completes the setup, after `lifeTick` has returned (INFERRED from the order at 1116-1119). The same delivery later runs `timerDeathPresentation`, which has nothing to do then.
- `installDeathPresentation` refuses unless the range is settled, on the game window thread, the world live and the local state known (READ `LocalDeathPresentation.h` 386-397). The attempt's own checks (settled, thread) come before it. Those refusals therefore cannot arise from the attempt, only as defence.
- The cost of one attempt: in run death2 the command's proof and install took one tick of the log clock. MEASURED in `logs/range-bridge.log` 100381-100386: `Command=...deathpresentation on` at 98643546, `Death presentation installed` at 98643562, 16 ms at a timer resolution of about 15.6 ms. A refused attempt costs the same object pass.

## 2. How it behaves (F1-F5)

Phases (`deathSetupPhase`, `LocalDeathPresentation.h` 80): `Idle` (no completed setup in this range entry), `Armed` (completed, nothing done yet), `Trying`, `Ended`. `deathPresentationNewRange` (from `lifeBegin`, every range entry) resets to `Idle` (`deathSetupNewRange`, 106-110). It also keeps v64's flush and off-by-default (F5).

`deathPresentationSetupTick(settled, now, rangeWorld)` (572-612), on every timer delivery:
1. Nothing unless `Armed` or `Trying`, and nothing on another thread. So there is no attempt during the setup (`Idle`) or at the menu (`Idle` after `lifeBegin`, or `Ended`).
2. Not settled (`lifeState` is not `LifeRange`: leaving, left, failed): the attempts end with "off: the range is no longer settled (leaving, or left) after N attempts". No attempt is made.
3. The first delivery (`Armed` to `Trying`) checks two things. If a command `on`/`off` was sent in this range entry before the completion, the attempts end ("... after 0 attempts"). Otherwise `runtime/death-presentation.txt` is read, once (F3). An `off` ends them: "off: switched off by runtime/death-presentation.txt". The status reason becomes `off (switched off by runtime/death-presentation.txt)`. A file with another first word is logged once and ignored.
4. 30 s or more since the completion: the attempts end ("off: still not ready ..."). No attempt is made at or after 30 000 ms.
5. Less than 1 000 ms since the previous attempt: nothing.
6. An attempt: `installDeathPresentation(rangeWorld())`. On: two lines, and the attempts end. A "not ready" refusal: one line, and the next attempt is due 1 s later. Any other refusal: one line, then the final line.

At most 30 attempts (at 0, 1, ..., 29 s when deliveries come at least that often; MEASURED in harness 22c).

**The commands (F4)** (`deathPresentationCommand`, 533-550). `on` and `off` first call `deathSetupCommand` (99-102). If the attempts are pending, they end ("attempts ended by the command 'deathpresentation on|off' after N attempts"). If the setup has not completed yet in this entry, the word is kept and the first delivery ends the attempts with "after 0 attempts". Then the command does exactly what v64 did: `on` calls `installDeathPresentation(world)` and `off` calls `removeDeathPresentation("switched off")`. `status` changes nothing. Every form still ends with the status line.

**Removal** (`removeDeathPresentation`, 281-284) first ends pending attempts with its own reason. The reasons are the v64 ones (`the range's native setup is removed` from `removeNativeLocal`, for travel, `:recoverystop` and a lost manager; `a new range entry`; `after an exception in the tick`) plus `after an exception in the attempt at range setup`.

### Which refusals are "not ready", and why only those (F2)

`deathNotReady` is set inside `installDeathPresentation` at >=65 (390, 409-413, 482-486) in two places only:
1. "no live BP_Spectre_Bot_ShootingRange_Dummy_C in the range world (...)" and it is the only difference (411). Every check before it has passed when it is reached (the four checks at 393-397 return first). The range's spawner may not have placed or registered the dummy yet. This is the case the design names.
2. "the live dummy does not qualify: pawn+0xc50 (its avatar state) is null" / "... its avatar state's +0x6d8 (the state holder) is null" / "... pawn+0x518 is null" and it is the only difference (484, `deathPointerNullReason` 112-114). These are the three pointers the death routine reads untested (v64 notes 1.2). A freshly spawned dummy gets them while it initialises (INFERRED: they are set by the spawn's own initialisation, which may finish after the setup's last step). The qualify check runs only when there is no other difference (READ 476-486), so "only difference" holds by construction.

Every other refusal ends the attempts at once:
- The class-level proof: flags, parameter sizes, outer classes, +0xf8/+0x100, the decoded +0x108 values, the name lookup, the counts of overrides, death functions and SpectrePlayerPawn ancestors. These belong to the loaded Blueprint and native classes and do not change while the range runs. A difference means the layout is not the one proven, and retrying would repeat it every second for 30 s.
- "the local player's state is not known". The setup's `restoreweapons` step sets it (READ `LocalRangeBridge.cpp` 750-755), and the setup has completed, so it does not come later by itself. Only `removeNativeLocal` and a dead state object clear it (READ 153, 172).
- "the range world is not known", "the range is not settled", "not on the game window thread". The attempt checks settled and thread itself, and the world comes from the same lookup the setup used.
- The other qualify reasons on the live dummy (one of the local player's own bodies, a default object, not in the range world, reading it faulted, and so on). They concern what the object is, not whether it has finished initialising.
- "the event graph's +0x108 changed before it was replaced". Another writer is there. The piece must not race it.

### F6 against F1: the outcome never changes the setup

READ: `deathPresentationSetupCompleted` is called after `lifeWriteState("range",...)` (`LocalRangeBridge.cpp` 1013-1019). The attempt code is in a header included at 376-378, before the lifecycle's declarations (847-856), and it cannot name `lifeState`, `lifeOutput`, `lifeStepIndex` or `range-lifecycle.json`. Its only writes outside its own statics are the v64 install's compare-exchange on G+0x108 and the v64 removal's compare-exchange. The harness's stand-ins for the lifecycle's result are unchanged after every outcome (section 6).

## 3. What changed and where

| File | Lines | What |
|---|---|---|
| `tools/LocalDeathPresentation.h` | 29-32 | head comment: v65's behaviour |
| | 76-115 | `#if >=65` the attempt's state; `deathSetupEnd`, `deathPresentationSetupCompleted`, `deathSetupCommand`, `deathSetupRemoved`, `deathSetupNewRange`, `deathPointerNullReason` |
| | 282-284 | `#if >=65` first in `removeDeathPresentation`: `deathSetupRemoved(why)` |
| | 329-332 | `#if >=65` last in `deathPresentationNewRange`: `deathSetupNewRange()` |
| | 389-391, 409-413, 480-487 | `#if >=65` in `installDeathPresentation`: `deathNotReady` cleared, then set at the no-dummy refusal and at the three-pointer refusal (the qualify line was put in braces so the directive could sit inside it; same code at 64) |
| | 517-527 | `#if >=65` the status line with three more fields |
| | 537-547 | `#if >=65` `deathSetupCommand("on")` / `("off")` before the v64 actions (braces added; same code at 64) |
| | 551-621 | `#if >=65` `deathSetupChoiceRaw` (the file), `deathPresentationSetupTick`, `deathPresentationSetupTimer` (the guard) |
| `tools/LocalRangeBridge.cpp` | 1014-1019 | `#if >=65` at the end of `lifeRunSetup`: `deathPresentationSetupCompleted(GetTickCount64())` |
| | 1100-1106 | `#if >=65` `deathRangeWorld()`, `timerDeathSetup()` |
| | 1117-1119 | `#if >=65` in `Timer`, after `timerLifecycle()`: `timerDeathSetup()` |
| `tools/run-hands-off-session.ps1` | 27-29, 362-376, 384, 392-409 | header lines; `Invoke-DeathPresentationStage`: the three setup fields read, saved and said; the first use says the bridge's lines since its start in this process; `at range setup` added to the said lines, at most 80 |
| `tools/tests/runner-stage-dry-run.ps1` | 1061, 1087, 1123-1181 | the field list and the saved JSON with the three fields; five new cases |
| `tools/tests/death-presentation-harness.cpp` | head, 35-39, 295-554, 958-968 | default build 65 (`-DSPECTRE_PRESENTATION_BUILD=64` builds the v64 harness); `root` in a temp folder; section 22 |
| `tools/pending/bridge-v65/notes.md` | new | this file |

Nothing in the do-not-edit list was edited. `git status`: besides the files above only `FIRST-PRINCIPLES.md`, which someone else modified.

## 4. New log lines (exact formats)

All from `tools/LocalDeathPresentation.h`. Every one begins `Death presentation at range setup: ` (`deathSetupEnd`, 91-95, and the `log` calls in 572-620):

Per attempt (one line each):
1. `Death presentation at range setup: attempt %u, %llu ms after the setup: on`
2. `Death presentation at range setup: attempt %u, %llu ms after the setup: refused, not ready (%s); tried again in 1 s, until 30 s after the setup`, where `%s` is the proof's first difference (the status reason without `refused: `)
3. `Death presentation at range setup: attempt %u, %llu ms after the setup: refused (%s); not a "not ready" refusal, so no further attempt`

Final state (exactly one per range entry whose setup completed):
4. `Death presentation at range setup: on after %u attempts, %llu ms` (ms since the setup completed)
5. `Death presentation at range setup: off: %s after %u attempts`, with `%s` one of: the refusal of another kind (after line 3); `still not ready %llu ms after the setup (<last refusal>)` (gave up); `the range is no longer settled (leaving, or left)`; `the range's native setup is removed`; `a new range entry`; `after an exception in the tick`; `after an exception in the attempt at range setup`
6. `Death presentation at range setup: off: no timer delivery within 30000 ms of the setup after 0 attempts` (the first delivery after the setup came 30 s late)
7. `Death presentation at range setup: off: switched off by runtime/death-presentation.txt`
8. `Death presentation at range setup: attempts ended by the command 'deathpresentation %s' after %u attempts` (`on` or `off`; `after 0 attempts` when the command came before the setup completed)

Other:
9. `Death presentation at range setup: runtime/death-presentation.txt is there, but its first word is not "off"; it does not switch the piece off` (once, at the first delivery after the setup, before the attempt)
10. `Death presentation at range setup: stopped after exception=%lx` (the guard; followed by line 5 with `after an exception in the attempt at range setup`)

The proof's own lines (v64 formats 1-7 of `tools/pending/bridge-v64/notes.md` section 4) are logged by each attempt, as they are by the command. A "no live dummy" refusal logs `proof differs` and `not installed`. A null-pointer refusal also logs the four `proof:` lines.

Runner: `death presentation {n}: at range setup: attempts {a}, outcome {o}, opt-out file seen (first word off)|not seen`; `death presentation {n}: at range setup: not in the line: <fields>`; `death presentation {n}: at range setup: no setup fields in the line (a bridge before v65)`; and `death presentation {n}: bridge: Death presentation at range setup: ...` for each such bridge line.

## 5. The status line and the status file

Bridge line (>=65): the v64 fields, then ` setup-attempts=%u setup-outcome=%s setup-opt-out=%d`, then `; reason: %s`.
- `setup-attempts`: attempts made in this range entry (0 when none).
- `setup-outcome`: `none` (no completed setup in this entry yet), `pending` (completed, the attempts not over), `on`, `refused` (another kind), `gave-up` (30 s, or no delivery within 30 s), `opt-out`, `command` (ended by `on`/`off`), `ended` (a removal: left, unsettled, native setup removed, new entry, an exception).
- `setup-opt-out`: 1 when this entry's setup read the file and its first word was `off`, else 0.
- `refusals` (v64's counter) now also counts refused attempts, so with outcome `on`, `refusals` = `setup-attempts` - 1 unless a command was refused too.

`logs/feel-<Tag>-death-status-<n>.json`: fields in this order: `status`, the 21 v64 counts, **`setup-attempts`** (integer), **`setup-outcome`** (text), **`setup-opt-out`** (integer), `word`, `reason`. Missing ones are null. A v64 line gives three nulls and the runner says "a bridge before v65".

## 6. Tests (all offline; nothing launched)

- `tools/tests/death-presentation-harness.cpp` at 65 (build line in its head comment; output `...\scratchpad\v65build\harness65.txt`): `PASS: 559 v65 death-presentation checks: ... the attempt after a completed range setup (on, not ready retried once a second for 30 s, other refusals final, the opt-out file, the commands, leaving, a fault, a second entry), and a sealed fake image never written (the game was not started)`. At 64 (`-DSPECTRE_PRESENTATION_BUILD=64`, `harness64.txt`): `PASS: 408 v64 death-presentation checks: ...`, the v64 count. Sections 1-21 run unchanged at 65.
  Section 22, with a fake world lookup that counts its calls (and can fault), stand-ins for the lifecycle's result (`lifeState` = range, the state file = "range") checked after each outcome, the opt-out file in a temp folder of the harness's own, and the timer's clock given by the test:
  - 22a. 160 deliveries over 40 s, settled and unsettled, with no completed setup: no lookup, no line, outcome `none`.
  - 22b. The completion stores only (phase `Armed`, no lookup, outcome `pending`). The first delivery 3 ms later installs: `attempt 1, 3 ms after the setup: on`, `on after 1 attempts, 3 ms`, the v64 proof lines, no `proof differs`. 1 200 more deliveries over 60 s make no lookup and log nothing. A kill is then remembered and gets the death routine, and the graph runs once.
  - 22c. No live dummy, deliveries every 100 ms for 40 s: exactly 30 attempts, at 0, 1 000, ..., 29 000 ms, each not ready; `off: still not ready 30000 ms after the setup (...) after 30 attempts`; nothing after; `refusals` 30; the interpreter never replaced. Irregular deliveries (37 to 1 736 ms apart, 45 s): never two attempts within 1 000 ms, none at or after 30 s, outcome `gave-up`.
  - 22d. Each of the three pointers null at the first attempt: `refused, not ready (the live dummy does not qualify: <pointer> ...)`; nothing at +999 ms; on at +1 000 ms, `on after 2 attempts, 1000 ms`. The dummy placed 5 s after the setup: `on after 6 attempts, 5000 ms`.
  - 22e. Six refusals of another kind (the override's flags, the local state unknown, the death function's flags, two overrides, the dummy is the local player's body, a null pointer together with a flags difference): one attempt, line 3, `off: <reason> after 1 attempts`. After the cause is removed, 157 deliveries over 39 s make no lookup. Not installed, image unchanged.
  - 22f. The file: `off`, `  OFF\r\n`, UTF-8 with BOM, UTF-16 LE with BOM (what PowerShell 5.1's `>` writes), `off please`, `\toff`: no lookup, line 7, `setup-opt-out` 1, reason `off (switched off by runtime/death-presentation.txt)`. `offline`, `on`, an empty file, `of`: line 9, then on. Written after the first attempt, it does not stop the second (read once). The next range entry reads it again (opt-out).
  - 22g. `off` while pending ends the attempts (line 8, `after 1 attempts`), and a dummy that becomes ready is not installed afterwards. `on` while pending installs by the command and ends them (installs 1, no later lookup), and `off` after it stays off. `on` refused while pending also ends them. `status` changes nothing (the next attempt comes). `off` before the setup completes means no attempt (line 8, `after 0 attempts`), and the next entry tries again.
  - 22h. Leaving (unsettled) with attempts pending ends them (`after 1 attempts`), and unsettled at the first delivery `after 0 attempts`. The removal of the native setup ends them. A delivery on another thread does nothing. On by the setup, then v64's removal when the range is no longer settled.
  - 22i. The world lookup faults: `stopped after exception=c0000005`, `off: after an exception in the attempt at range setup after 1 attempts`, nothing installed, the lifecycle stand-ins untouched.
  - 22j. A second entry after on with a death pending: v64's flush (one graph run), off, interpreter back, outcome `none`, `setup-attempts` 0, `installs` 0. No attempt before its setup completes, then on again. After an entry that gave up, the next entry is on at its first attempt.
  - 22k. The three fields after ` removals=` and before `; reason: `.
- Mutation check (`...\scratchpad\v65build\mutate65.py`, result `...\v65build\mut65-result.txt`): control PASS; **20 of 20 breaks fail the harness**: interval 500 ms; window 60 s; no live dummy not retried; any qualify reason counted as not ready; the pointer reasons not counted; commands do not end the attempts; a command before the completion ignored; opt-out not honoured; opt-out case-sensitive; UTF-16 not read; the file read at every delivery; unsettled does not end; removal does not end; any thread; a new range keeps the phase; a refusal of another kind retried; the guard does not catch (exit 0xc0000005); the attempt at the completion itself; the status shows the stored outcome while pending; the first attempt waits a second.
- `tools/tests/runner-stage-dry-run.ps1` (`...\v65build\dryrun.txt`): the twelve `ok   death stages` lines. Seven are v64's, with the saved JSON now carrying three nulls. Five are new: on by itself (fields saved, the attempt's lines said); the opt-out seen; gave up then `deathoff`; a v64 line said to have no setup fields; the first use says the lines since the bridge's start in this process and not an earlier process's, and the second use only what followed (the runner's own `Get-BridgeLineCount`/`Get-BridgeLines` on a log file). Result: 114 `ok` lines, 0 `BAD`, `dry run finished: 0 problem(s)`.
- `tools/tests/overlap-projectile-harness.cpp` (unchanged, default 63, `runtime/client-image.bin`): `PASS: 265 v63 checks: ...`.
- Build script, staging mode (`tools/build-presentation-candidate.ps1 -FiringPresentation -Version 65 -Stage`): `PASS: 81 isolated native-copy checks; ...`, `Staged v65 for testing (start-merged.ps1 -BuildVersion 65). The desktop launch target is unchanged.`

## 7. Identity and write-site proofs (MEASURED)

- Before any edit, the sources built at 64 matched the v64 candidate (`...\v65build\pre64`): `RESULT: identical in .text .rdata .data .pdata .tls .reloc`.
- The final sources built with the build script's compiler line under its output name into `...\v65build\b60`..`b64` (`build-ids.sh`), compared with `tools/pending/bridge-v63/compare-sections.py` against the v60, v61, v62, v63, v64 candidates: `RESULT: identical in .text .rdata .data .pdata .tls .reloc`, five times. At 65 (`b65`) against the staged DLL: identical too.
- `tools/pending/bridge-v63/write-sites.py` on the staged v65 (`...\v65build\write-sites-v65.txt`). Imports considered: `FlushInstructionCache`, `GetModuleHandleW`, `VirtualAlloc`, `VirtualProtect`. Not imported: `VirtualProtectEx`, `WriteProcessMemory`, `Nt/ZwProtectVirtualMemory`, `Nt/ZwWriteVirtualMemory`, `VirtualAllocEx`, `GetProcAddress`, `LoadLibraryA/W`, `GetModuleHandleA`. "10 references by disassembly, 10 by byte scan", "0 direct calls/jumps to the import thunks". Functions: `Worker` 0x10e0 (GetModuleHandleW); `LocalNativeCopy::create` 0x14130..0x14c88 (VirtualAlloc, VirtualProtect, FlushInstructionCache on its own allocation); 0x154d0 (strings: "%d bit pseudo relocation at %p out of range ...", the MinGW pseudo-relocation pass) and 0x157d0 ("VirtualProtect failed with code 0x%x", "Address %p has no image-section", its helper). The four import thunks. With addresses masked, the listing is line for line the same as v64's.
- The pseudo-relocation list is empty: the pass compares `[rip+0x2d0d5]` (rva 0x42610) and `[rip+0x2d0d3]` (rva 0x42618), both rva 0x45338, at 0x15534..0x15549, and `jle` returns.
- READ, the new code's stores: the bridge's own statics (`deathSetup*`, `deathNotReady`, `deathReason`). It calls only the v64 `installDeathPresentation` and `removeDeathPresentation`, whose only stores outside statics are the two compare-exchanges on the event graph's +0x108, a heap function object refused when inside the image (v64 notes R1). The file is opened `rb` and only read. Nothing of v65 writes into the image. The harness's sealed image confirms it for every path it runs (`imageUnchanged()` in 22b-22k and section 20).
- Byte search of the staged DLL: 0 each of "Original overlap image tables", "Overlap sort call site", "trampoline", "SMSTK", "redirect", "NativeRecoveryGates", "LocalPresentationGate". Present: "Death presentation status:", "Death presentation at range setup: %s", "setup-attempts=%u setup-outcome=%s setup-opt-out=%d", "runtime/death-presentation.txt", "Death presentation ring %ld", "Overlap census:".

## 8. Deviations and readings of the design

1. **A command before the setup completes (reading of F4).** A command `on` or `off` sent in a range entry before its setup has completed also stops that entry's attempts ("attempts ended by the command ... after 0 attempts"). Without this, an `off` sent during the setup would be overridden by the attempt a moment later. A command at the menu does not carry over: `lifeBegin` resets.
2. **An added final form.** F2 names three final lines. Ending by a command is a fourth (line 8): "off" would be wrong when `on` was the command. Ending by a removal uses F2's "off: <reason> after N attempts".
3. **The opt-out's "first word" (reading of F3).** Leading white space and a UTF-8 or UTF-16 LE byte-order mark are skipped, and `off` is matched in any case, followed by the end, a space, a tab or a line end. The precedent (`frame-pacing.txt`, `strncmp(choice,"server",6)`) does neither. The reason is that PowerShell 5.1's `>` writes UTF-16 LE, and an opt-out written that way would otherwise be silently ignored. Only the first 64 bytes are read. A file with another first word is said once (line 9) and has no other effect.
4. **Where the attempt is made (F1).** It is not made inside `lifeRunSetup`, because an exception there would reach the lifecycle's handler, which sets `LifeFailed` (section 1). It is made on the first timer delivery after the completion, and the first of those is the same delivery, after `lifeTick` has returned.
5. **Not ready requires the only difference (F2).** The no-dummy refusal is the only difference by construction. The pointer refusal is required to be the only one, and the qualify check runs only then.
6. **`refusals`** (v64's counter) counts refused attempts as well as refused commands. It was not split.
7. **Runner, first use.** The first death stage of a run now says the bridge's lines from the last "Bridge initialized" line instead of from the stage itself, so the first entry's attempt is in the transcript. It says at most 80 lines (was 40).

Stopped parts: none.

## 9. Proposed proving run (needs the owner's go-ahead; not run)

The piece comes on by itself in both entries. Entry 1 is the test (kill, then all nine kits with the piece on). Entry 2 switches it off right after `gate` and is the control kill. Shots are as in `death2` (no pictures; `death1` lost a shot to them, FIRST-PRINCIPLES.md 1135). `logs/hands-off-death65.txt` does not exist, so the tag is free. `runtime/death-presentation.txt` must not exist (it does not now: `ls` said "No such file or directory").

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag death65 -BuildVersion 65 -KitPass all -Stages gate,deathstatus,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,deathstatus,kits,deathstatus,overlapcensus,leave,reenter,gate,deathoff,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,deathstatus,overlapcensus,leave

Numbering (checked against the runner and `death2`): script stages 1-4 in entry 1 (start, collect, collect, stop), 5-8 in entry 2, so the first collects are `script-2-...` and `script-6-...` as in `death2`. Death status 1 (after `gate`), 2 (after the kill), 3 (after `kits`), 4 (`deathoff`), 5 (after the control kill). Feedback 1 and 2; census 1 and 2.

Pass terms. All are in `logs/hands-off-death65.txt` unless a file is named; JSON files are `logs/feel-death65-*.json`. Expected numbers are from `death2` (FIRST-PRINCIPLES.md 1154-1164 and `logs/hands-off-death2.txt`); which entry of `death2` each comes from is named.

0. Both kills made: "feedback-1" and "feedback-2" PASS with "rounds 12 -> 6" (death2: both). If either fails with fewer than six shots, the run is repeated, not judged.
1. "session death65 starting: build v65"; "(NativeLocal, v65): 32 setup steps ran in-game" (death2: 32 steps in 328 ms); "reenter: second range entry completed its in-game setup"; "after leaving: game still running 30 s after leaving the range" twice; "session death65 completed with the game still running"; no "ENDED BY ITSELF", no "THE GAME ENDED", no "ENDED after leaving"; no crash folder newer than the run's start.
2. **On by itself, entry 1** (`death-status-1.json`, word `status`): `on` 1, `installed` 1, `installs` 1, `setup-outcome` "on", `setup-attempts` from 1 to 30, `setup-opt-out` 0, `refusals` = `setup-attempts` - 1, `reason` "on". Said with it: "death presentation 1: bridge: Death presentation at range setup: on after <k> attempts, <T> ms" with T below 30000; any earlier attempt lines say "refused, not ready"; no "not a \"not ready\" refusal", no "stopped after exception"; the proof lines as in death2 status 3: "override +0x108=game+3bb9ad0 event-graph +0x108=game+3bb9ad0", "is OnDeathBP and resolves on the dummy's class to ... (the override)", "flags=0x80401 parms=0 +0xf8=0 +0x108=game+36c3f00", "Death presentation installed: ... entry 0x10c"; no "proof differs" except before a not-ready attempt line; no "NOT INSTALLED" (that is for `deathon` only). k and T are the run's own new numbers: nothing in `death2` measures them.
3. **The kill with the piece on, entry 1** (`death-status-2.json`), as death2 status 4 (its entry 2): `installed` 1, `remembered` 1, `passed-inside` 1, `passed-repeat` 0 or 1 (death2: 1), `rings` = `remembered` + `passed-inside` + `passed-repeat` (death2: 3), `passed-off`, `passed-not-qualified`, `passed-full`, `passed-other-thread` 0, `calls` 1, `routine-calls` 1, `routine-rang` 1 and `bridge-event-calls` 0 (death2: 1 and 0), `plain-event-calls` 0, `dropped` 0, `pending` 0, `setup-outcome` "on". One "Death presentation call 1: ring=1 ..." line with "delay=<d> ms" for d from 0 to 750 (death2: 46) and "outcome=the death routine ran"; nothing "faulted", no "ProcessEvent exception=", no "tick stopped".
4. **One respawn per kill:** `script-2-hit-reaction-watch-collect.json` and `script-6-...` each have exactly 2 `pawns`, the second 1000 to 3000 ms after the hit with `kill` true (death2: 1,497 ms with the piece, 1,500 ms without).
5. **Visibly dies, entry 1** (`script-2-...`, the hit with `kill` true and `victim-is-dummy` true), as death2's entry 2: `post-complete` true; `montage-at-hit`, or the `name` of a `montages-started` entry with `after-ms` 0 to 600, is a montage other than `AN_AR_Standard_WeaponDraw_3P_Montage` (death2: "AN_Shared_Stand_Death_Forward05_3P_Montage" at 39 ms; death1: "Forward04"); the largest of `post-600[0]`..`[4]` at least 5.0 cm (death2: head 6.1, spine 12.4, pelvis 16.1, right hand 23.9, left foot 45.5).
6. **All nine kits with the piece on:** "kits (all): walked 9 of 9". The slot counts are for comparison only, not a term. The nearest list on record is `wide1`/`wide2` (gate, hitsetup, candidates, kits; v63): "Soldier 3/3, Guardian 2/3, AreaControl 3/3, AugmentedReality 3/3, Recon 1/3, Momentum 0/3, Lookout 0/3, Kit8 1/3, Remnant 1/3". Neither `death2` nor any other run has walked kits with the piece on. `death-status-3.json`: `installed` 1, `dropped` 0, `pending` 0; among the "death presentation 3: bridge:" lines no "faulted", no "ProcessEvent exception=", no "tick stopped". Every ring during the walk is said. A kit that kills the dummy shows as more `remembered` and `routine-calls`; that number is new, not judged.
7. Census: "overlap census 1: instances in the range world still on an image table: 0 (must be 0: holds)" and the same for census 2 (death2: both).
8. **On by itself again in entry 2, then off** (`death-status-4.json`, word `off`): `on` 0, `installed` 0, `removals` 1, `installs` 1, `pending` 0, `setup-outcome` "on", `setup-attempts` from 1 to 30, `reason` "off (switched off)"; the line "Death presentation removal (switched off): event graph ... +0x108 put back to game+3bb9ad0" (death2 status 5). The counters were reset at this entry (v64 behaviour), so `rings` 0 here.
9. **The control kill, entry 2** (`death-status-5.json`): `on` 0, `installed` 0, `rings` 0, `remembered` 0, `calls` 0, `setup-outcome` "on" (unchanged since status 4). In `script-6-...` the kill hit: `post-complete` true, every `post-600[0]`..`[4]` below 0.5 cm, `montage-at-hit` null, `montages-started` empty (death2's entry 1: 0 cm on all five, no montage). If the control fails, term 5 is not judged and the run is reported as "control changed".

If term 2 fails with `setup-outcome` "gave-up", the dummy was not ready within 30 s and entry 1 is v63 again. The "not ready" lines say which pointer or the missing dummy. If it fails with "refused", the line names the difference, as `deathon` would have.

## 10. Open questions

1. How long after the setup the dummy is ready is not known. `death2` switched on 30 484 ms after its second setup completed (MEASURED: `Range lifecycle state=range` at log tick 98613062, the command at 98643546; in its first run, death1, 31 968 ms: 98254453 to 98286421), so those runs prove only that the dummy was ready by then, not how early. If it is not ready within 30 s, the piece stays off for that entry; the log and `setup-outcome` "gave-up" say so.
2. Each attempt makes the proof's pass over the object array on the game thread (16 ms for the command in death2, one log-clock tick). With the dummy missing for the whole window that is up to 30 such passes, one a second, and up to 210 log lines (7 for a null-pointer refusal, 3 for a missing dummy). Not measured in the game.
3. With the setup's attempt on, the piece is on for every range entry of the player's. Every kill of any dummy in the range now goes through the v64 doorbell and the death routine. Only the `hitsetup` kill (death1, death2) and, after this run, the kit walk have been watched. Other ways of killing (other weapons, abilities near the dummy, several dummies at once) are what FIRST-PRINCIPLES.md 1168 lists as next.
4. The v64 open questions all stand (`tools/pending/bridge-v64/notes.md` section 10 and R8). In particular: the server's half of a death is not there, and the death context is defaults (direction 0).
5. `latest-build.json` still names v63. Promoting v65 is a separate step, after a proving run and the ordinary-path check.

## Review

Second reader, 2026-11-29. Read `git diff -- tools/`, the staged DLL, `logs/hands-off-death2.txt`, the death2 part of `logs/range-bridge.log` (from line 99878) and the watch files `logs/feel-death2-script-{2,3,6,7}-*.json`. Nothing was launched. **No bridge code was changed, so nothing was restaged**: the staged v65 is still `55678e4c...`, and `build-v65.json` is still `e199c92d...`. Changed: `tools/tests/death-presentation-harness.cpp` (section 22l-22o), `tools/run-hands-off-session.ps1` (how the death stages say the bridge's lines), `tools/tests/runner-stage-dry-run.ps1` (one case), and the new `tools/pending/bridge-v65/check-integration.py`. Scratch files are under `...\scratchpad\v65build\review\`.

### R1. Can it block the range? No (READ, and MEASURED where a test says so)

- **What the launcher is told.** `tools/start-merged.ps1` reads only `runtime/range-lifecycle.json`. It names `range-bridge.log` only in an error text (READ, line 201). The file is written by `lifeWriteState` alone, and the `range` write comes before `deathPresentationSetupCompleted` (READ `LocalRangeBridge.cpp` 1013-1018). That call is two stores and the last statement of `lifeRunSetup`.
- **lifeState.** The attempt runs in `timerDeathSetup`, after `timerLifecycle()` in `Timer` (1116-1119). It is outside `timerLifecycle`'s `__try`, whose handler sets `LifeFailed` (1086). Its own `__try` is in `deathPresentationSetupTimer`, around a `noinline` tick, and the handler does not rethrow. The header is included at 377, before `enum LifeState` at 848, and its code does not name the lifecycle. `commandOk` and `batchMode`, which the setup's native steps read, are not touched either. **check-integration.py** checks all of this in the sources: 27 checks, PASS.
- **Every outcome.** A refusal of either kind, a fault (harness 22i: `RaiseException` in the world lookup), a missing dummy for all 30 s (22c), a file that cannot be opened (`fopen` fails: treated as no file, so the attempt goes ahead), leaving inside the 30 s (22h), and a second entry (22j) all end in the piece off. The harness's lifecycle stand-ins are unchanged after each one (MEASURED: 574 checks PASS).
- **Not during setup, leaving or at the menu.** During the setup the phase is `Idle`: `lifeBegin` resets it, and only the completion arms it. Leaving and left are not settled, which ends the attempts. The menu command's `removeNativeLocal` ends them as well (READ 141, 824). Inside one timer delivery the mailbox runs first, then the lifecycle (which can complete the setup), then the attempt. `Armed` therefore never outlives the delivery that completes the setup, and no command can arrive while it lasts.
- **Not past 30 s, not more than once a second.** The window is counted from the completion. An attempt needs `since < 30000` and 1000 ms since the last one, so there are at most 30. MEASURED in 22c, and in the new 22m (first delivery 5 s late: 25 attempts at 5 000 ... 29 000 ms; first delivery 30 s late: none).

### R2. Is it v64 otherwise?

- With `runtime/death-presentation.txt` saying `off`, the game is treated exactly as v64 treats it with the piece off. There is no world lookup, no proof, nothing installed, and the interpreter stays in place (MEASURED, harness 22f). The log and the status are not identical, by design. There is one `off: switched off by runtime/death-presentation.txt` line per entry. The status reason is `off (switched off by runtime/death-presentation.txt)` instead of `off (off by default at every range setup)`. The status line has three more fields, and the file is opened once per entry. A command `on`/`off` sent before the setup completes is answered as in v64, but the entry then ends with `attempts ended by the command ... after 0 attempts` and the file is not read (new check 22o).
- v64's commands, its removal on leave and its once-per-body rule are unchanged. The diff touches none of `deathPresentationRing`, `deathDeferred`, `deathPresentationTick` or `deathPruneDone`. The v64 harness still passes 408 checks.
- **Identity, MEASURED** (my rebuild of the sources as found, with the build script's compiler line; `review\ids-before.txt`): v60, v61, v62, v63 and v64 against their candidates, and v65 against the staged DLL, each `RESULT: identical in .text .rdata .data .pdata .tls .reloc`. I changed no bridge source afterwards.
- **write-sites.py** on the staged v65 (`review\ws65.txt`): "10 references by disassembly, 10 by byte scan", "0 direct calls/jumps to the import thunks". The functions are 0x10e0, 0x14130..0x14c88 (`LocalNativeCopy::create`), 0x154d0 and 0x157d0. With addresses masked, the listing is identical to v64's (`diff` of the masked listings: no output).
- Hashes before and after (MEASURED): `latest-build.json` `a4e75d1a...`, v60-v64 `379693c0`, `abac57db`, `4efb6f62`, `a8b4679b`, `dcecbe57`, `NativeCopyMetadata.h` `d25d42de`. All unchanged.

### R3. The tests: 23 breaks of my own (MEASURED)

`review\review-mutate.py` (header, 15 mutations) and `review\mutate-cpp.py` (the .cpp integration, 8 mutations). Results are in `review\mut-before.txt`, `mut-after.txt` and `cppmut-result.txt`.

Against the builder's harness (559 checks), four real breaks went through:
- R1: `deathNotReady` not cleared at each proof. A stale "not ready" would make every later refusal of another kind be retried for 30 s.
- R3: the line for "no delivery in 30 s" was never used.
- R10: the gave-up line named the first refusal instead of the last.
- R12: the file was read before a command word.

Two more were equivalent: R11 (the word stored after the attempts ended, and never used) and R15 (the outcome set while still retrying, overwritten later). The .cpp integration is not built by the harness at all, so C1-C8 (the completion stored at the setup's start or before the state is written, the timer step missing, called unguarded, inside the lifecycle's guard or outside `#if >=65`, the header naming `lifeState`, the tick inlined) would all have gone through.

Added:
- **Harness 22l**: "not ready", then the local state unknown, or then a class difference, ends at attempt 2.
- **22m**: the window counted from the completion, with the first delivery 5 s and 30 s late.
- **22n**: the gave-up line names the last refusal.
- **22o**: a command before the completion decides, and the file is then not read.
- **check-integration.py** for the .cpp.

Result: harness at 65 `PASS: 574 v65 death-presentation checks` (15 new), at 64 `PASS: 408`. Of the 13 non-equivalent header breaks, 13 are caught (R1-R10, R12, R13 and R14). The builder's 20 are still all caught against the extended harness (`review\mutate65-rerun.txt`). The integration check catches C1-C8, and its control passes. Overlap harness: `PASS: 265 v63 checks`.

### R4. The runner: the final line could be left out (fixed)

`Invoke-DeathPresentationStage` said at most 80 matching lines, the first ones in log order. A not-ready refusal of the pointer kind logs 7 lines. Its first use (status 1) now reads from the bridge's start. So more than about 11 such attempts would push the `on after <k> attempts` line, and the attempts after it, out of the transcript, and term 2 could not be decided from it. Now:
- The `at range setup` lines and the other lines each have their own limit of 80, kept in the log's order.
- Anything left out is counted: `death presentation {n}: bridge: not said: <a> 'at range setup' lines and <b> other lines (they are in logs/range-bridge.log)`.

New dry-run case (29 not-ready attempts with all their proof lines, then on): ok. Dry run: 116 `ok`, 0 `BAD`, `dry run finished: 0 problem(s)` (`review\dryrun.txt`). New runner line: the "not said" line above.

### R5. Minor, not changed

- The 30th not-ready line still says "tried again in 1 s" when no further attempt will come. Only the wording is wrong.
- An opt-out file that is open for writing at the moment it is read counts as absent.
- Each attempt's `scan(false)` is the cached lookup; it scans again only when the cache is invalid (READ 300).

### R6. The proving run, compared with the runner and with death2

The stage list is right as proposed:
- Script stages 1-4 are entry 1 and 5-8 are entry 2, so the first collects are `script-2` and `script-6`.
- The watch's hits and pawns are in the first collect. The second holds only the rows after the page: `feel-death2-script-7` has only `rows`, MEASURED.
- Death status files are 1 to 5, feedback 1 and 2, census 1 and 2.
- It takes no pictures: no `screen-shot.js` stage, no `-MenuStages`/`-LoadStages`. `kit-abilities.js` takes pictures only when `screen-shot.js` follows (READ 545).

The terms needed five corrections:
1. **Status 1 can still be `pending`.** death2's first `deathstatus` came 19 187 ms after its setup completed (MEASURED, log ticks 98519234 to 98538421). A dummy ready at 20-29 s would make the builder's term 2 fail although the piece comes on before the kill. The kill came about 35 s after the setup (watch start plus 13.46 s), so status 2 is final. The setup fields are judged there.
2. **Entry 2's `deathoff` falls at the 30 s border.** death2's command in the same place came at 30 484 ms. A dummy not yet ready then gives outcome `command` or `gave-up`, not `on`. The control and "on by itself again" are therefore separate terms.
3. **The step count depends on a pending patch.** `Get-RangeSetupSteps 65` gives 32 now (MEASURED by dot-sourcing `tools/range-setup-manifest.ps1`). `tools/pending/v65-all-operation-sounds-setup.patch` (commit bda97d1) makes it 33.
4. **Removal on leave (F5) was not judged.** It is now term 10.
5. **Shot count.** "Six shots" is also checked on the watch's side (6 hits, one with `kill` true). The kit walk takes about 4 minutes, not 8 (wide1: 02:06:22 to 02:10:33, MEASURED).

Final command (preconditions: `runtime/death-presentation.txt` absent; the sound patch not applied, else term 1 reads 33; `logs/hands-off-death65.txt` absent):

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag death65 -BuildVersion 65 -KitPass all -Stages gate,deathstatus,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,deathstatus,kits,deathstatus,overlapcensus,leave,reenter,gate,deathoff,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,deathstatus,overlapcensus,leave

Final terms. The transcript is `logs/hands-off-death65.txt`, and files are `logs/feel-death65-<name>.json`. "Said with status n" means the lines `death presentation n: bridge: ...`. If the transcript has a `not said:` line, the same lines are counted in `logs/range-bridge.log` after this run's last `Bridge initialized` line.

0. **Both kills made.** `damage feedback from the range setup (feedback-1): PASS` and the same for `feedback-2`, each with `feedback-N: rounds 12 -> 6`. In `script-2-hit-reaction-watch-collect` and `script-6-...`: `hits` has 6 entries, all `victim-is-dummy` true, exactly one with `kill` true (death2: both). Otherwise the run is repeated, not judged.
1. **The session.**
   - `session death65 starting: build v65`
   - `(NativeLocal, v65): 32 setup steps ran in-game` (death2: 32 in 328 ms; 33 if the sound patch was applied)
   - `reenter: second range entry completed its in-game setup`
   - `after leaving: game still running 30 s after leaving the range` twice
   - `session death65 completed with the game still running`
   - no `ENDED BY ITSELF`, `THE GAME ENDED` or `ENDED after leaving`, and no crash folder newer than the run's start.
2. **On by itself, entry 1.** Judged at `death-status-2`:
   - `setup-outcome` "on", `setup-attempts` 1-30, `setup-opt-out` 0, `installs` 1, `refusals` = `setup-attempts` - 1.
   - `death-status-1` has either `on` 1 with outcome "on", or `on` 0 with outcome "pending"; either is allowed, and the report says which.
   - Said with status 1 and 2 together: exactly one `Death presentation at range setup: on after <k> attempts, <T> ms` with k = `setup-attempts` and T < 30000, and exactly k `attempt` lines.
   - The first k-1 attempt lines say `refused, not ready`. There is no `not a "not ready" refusal`, no `stopped after exception` and no `off:`.
   - The number of `Death presentation proof differs:` lines equals k-1.
   - The proof lines as in death2 status 3: `override +0x108=game+3bb9ad0 event-graph +0x108=game+3bb9ad0`, `is OnDeathBP and resolves on the dummy's class to ... (the override)`, `flags=0x80401 parms=0 +0xf8=0 +0x108=game+36c3f00`, and `Death presentation installed: ... entry 0x10c`.
   - k and T have no death2 value.
3. **The kill with the piece on** (`death-status-2`, as death2 status 4, its entry 2):
   - Counts: `installed` 1, `remembered` 1, `passed-inside` 1, `passed-repeat` 0 or 1 (death2 1), `rings` = `remembered` + `passed-inside` + `passed-repeat` (death2 3).
   - `passed-off`, `passed-not-qualified`, `passed-full` and `passed-other-thread` are 0.
   - `calls` 1, `routine-calls` 1, `routine-rang` 1, `bridge-event-calls` 0, `plain-event-calls` 0, `dropped` 0, `pending` 0.
   - Said with status 2: one `Death presentation call 1: ring=1 ... delay=<d> ms outcome=the death routine ran and made the event call` with d from 0 to 750 (death2 46).
   - No `faulted`, no `ProcessEvent exception=` and no `tick stopped`.
4. **One respawn per kill.** In `script-2-...` and `script-6-...`, `pawns` has exactly 2 entries, and `pawns[1].at` minus the kill hit's `at` is 1000 to 3000 (death2: 1 500 in `script-2`, the piece off; 1 497 in `script-6`, on).
5. **Visible death, entry 1** (`script-2-...`, the kill hit; as death2 `script-6`):
   - `post-complete` true.
   - `montage-at-hit`, or a `montages-started` entry with `after-ms` 0 to 600, names a montage other than `AN_AR_Standard_WeaponDraw_3P_Montage` (death2: `AN_Shared_Stand_Death_Forward05_3P_Montage` at 39 ms).
   - The largest of `post-600[0]`..`[4]` is at least 5.0 (death2: 6.11, 12.35, 16.14, 23.9, 45.54).
6. **All nine kits with the piece on.**
   - `kits (all): walked 9 of 9`. The slot counts are only for comparison (wide1/wide2 on v63 without the piece: Soldier 3/3, Guardian 2/3, AreaControl 3/3, AugmentedReality 3/3, Recon 1/3, Momentum 0/3, Lookout 0/3, Kit8 1/3, Remnant 1/3).
   - `death-status-3`: `installed` 1, `dropped` 0, `pending` 0.
   - Said with status 3: no `faulted`, no `ProcessEvent exception=`, no `tick stopped` and no `at range setup`.
7. **Census.** `overlap census 1: instances in the range world still on an image table: 0 (must be 0: holds)`, and the same for census 2 (death2: both).
8. **The control is off before the control kill** (`death-status-4`, word `off`): `on` 0, `installed` 0, `pending` 0, `rings` 0, `setup-attempts` at least 1, and `setup-opt-out` 0.
9. **The control kill, entry 2.**
   - `death-status-5`: `on` 0, `installed` 0, `rings` 0, `remembered` 0, `calls` 0.
   - `script-6-...` kill hit: `post-complete` true, every `post-600[0]`..`[4]` below 0.5, `montage-at-hit` null, `montages-started` empty (death2's entry 1, `script-2`: all 0, no montage).
   - If 8 or 9 fails, term 5 is not judged and the run is reported as "control changed".
10. **On by itself again in entry 2, and removed on leave (F5).** `death-status-4` has `setup-outcome` "on", `installs` 1 and `removals` 1. Said with status 4, in this order:
    - one `Death presentation removal (the range's native setup is removed): event graph ... +0x108 put back to game+3bb9ad0` or `... (the range is no longer settled): ...` (entry 1's leave)
    - then entry 2's `Death presentation at range setup: on after <k> attempts, <T> ms` with T < 30000
    - then `Death presentation removal (switched off): event graph ... +0x108 put back to game+3bb9ad0` (death2 status 5).

    Outcome `command` (`deathoff` came before the piece was on) or `gave-up` fails 10 only. 8 and 9 are still judged.
