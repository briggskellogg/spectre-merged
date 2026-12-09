# Bridge audit: the other agent's native changes (a92bc9c -> a25277c -> 4f3c022 -> dcc7f0f)

Reader: bridge question, 2026-12-09. Read only; nothing was built, run or changed except this note.
Marks: READ (code or record, with place), MEASURED (hash, log row), INFERRED (my conclusion, with its basis).

## Short answer

- The owner's build v68 contains one new native feature, and it is switched on: the "authority snapshot candidate" (flag SPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE=1). It swaps the table pointer of the local player's movement-history object and runs an altered copy of the game's snapshot-interpolation routine. It writes nothing into the game image. But it changes how the game behaves rather than recovering it (see 6), and it is live in the owner's sessions (102 log lines, last on Dec 7).
- v79 (test only) adds the match candidates. It also writes nothing into the game image. It forces one heap flag (the match clock "ready" byte), swaps table pointers on heap objects, calls the game's damage and ability-grant routines, and switches one engine setting to "0" through the game's own setter. It also has its own copy of the client's health-obfuscation constants, and reads health with them (only for logging; see 3).
- No "build 80" source and no compiled "world decoder" exist in the branch, the worktree or runtime/native. What does exist of the decoder work is two Python readers that only read memory (commit c695b69). They capture the encoded world global and its key constants from a running client. They are not in any DLL.
- The 4 Dec 00:39 crash belongs to run codexmatch1204c with test build v72 (not v68). The game's own code read through a null pointer at image+0x30e365e.
- Provenance: v68 is clean. Its DLL hash agrees in all three places, and all 30 source hashes equal commit a25277c. But the live folder can no longer rebuild v68. Three of its headers are still the a92bc9c versions, and two are missing.

## 1. Every new or changed native source, with its switch

### a92bc9c -> a25277c (v68, owner's build) — READ: git diff --stat, 9 files, +635/-7

| File | What it does | Switch |
|---|---|---|
| tools/LocalAuthoritySnapshot.h (new) | On the local player's movement-history holder (pawn+0x438 -> +0x488), swaps the holder's table pointer to a bridge copy. In that copy, slot 0x2e0 (InterpolateSnapshot, image+0x2296410) is replaced by a bridge function. That function runs a bridge-made copy of the routine with the header reads redirected and one store removed (see 2 and 6). | SPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE (=1 in v68) |
| tools/AuthoritySnapshotCopyMetadata.h (new) | Relocation tables for copying image+0x2296410 (0x44a bytes) and image+0x2296860 (0x4da bytes); comment says "no original executable bytes" | same (included by the above) |
| tools/LocalNativeCopy.h (changed) | create() gets a new parameter authorityHeaderReader. When it is set, two call sites in the copy (offsets 0x42, 0x58, original `call [rax+0x158]`) become calls to a bridge thunk. A 3-byte store at copy offset 0x69 is overwritten with NOPs. | used only by the above |
| tools/LocalAimPresentation.h (changed) | Calls localAuthoritySnapshot::install on each local body during the aim refresh, and remove when aim presentation is removed | `#if SPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE` |
| tools/LocalAimTrace.h (changed) | Diagnostic only: adds history-label/holder fields and the history error string (up to 4096 UTF-16 units) to logs/aim-trace.tsv; reads only | aim trace (pre-existing, command-driven) |
| tools/tests/authority-snapshot-harness.cpp, tests/fixtures/authority-movement-snapshots.json, tests/aim-presentation-harness.cpp, tests/test-read-aim-trace.py | Off-game tests; not in the DLL | — |

LocalRangeBridge.cpp is NOT changed in this step (READ: not in the --stat list).

### a25277c -> 4f3c022 (v79, test only) — READ: 50 files, +3955/-5

LocalRangeBridge.cpp (+61) only adds `#include`s and command dispatch for the verbs below. Each verb is behind `#if FLAG && SPECTRE_PRESENTATION_BUILD>=N` (READ: git diff a25277c 4f3c022 -- tools/LocalRangeBridge.cpp). scan() gains a matchCandidate mode that also accepts a match world name.

| Files | What it does | Switch (build gate) |
|---|---|---|
| LocalBotPrimaryCommand.h, LocalBotPrimaryGrant.h, BotPrimaryGrantPolicy.h, BotPrimaryCommandIdentity.h | Disposable command: grants one original primary-weapon ability to a bot through the game's GiveAbility, with no rollback ("every attempted native mutation requires process exit") | SPECTRE_BOT_WEAPON_REGISTRATION_CANDIDATE (>=69) |
| LocalMatchReady.h, MatchReadyIdentity.h | "Arms the original authority clock": checks manager authority=1, rate 62.5, original tick slot, then WRITES manager+0x2e3=1 and calls image+0x5cff5d0(manager+0x38,true) (READ: LocalMatchReady.h ~l.76-77 at 4f3c022) | SPECTRE_MATCH_WORLD_CANDIDATE (>=70) |
| LocalMatchCombatIdentity.h | Captures and keeps exact identities of the six players and their bodies; header says "no native grant, hook, input or game write" | SPECTRE_MATCH_COMBAT_CANDIDATE (>=71) |
| LocalMatchWeaponCommand.h, LocalMatchWeaponGrant.h, LocalMatchWeapons.h, MatchWeaponCommandIdentity.h | Registers the original weapon abilities (GAS specs) for the 12 match weapons | SPECTRE_MATCH_WEAPON_REGISTRATION_CANDIDATE (>=71) |
| LocalMatchOverlapIdentity.h, MatchOverlapCommandIdentity.h | Reuses the Practice overlap-identity setup (configureOriginalOverlapIdentity) in a match | SPECTRE_MATCH_OVERLAP_CANDIDATE (>=73) |
| LocalMatchHitObserver.h, MatchHitObserverCore.h, MatchHitCommandIdentity.h, MatchHitObserverTestFixture.h | Makes native copies of the fire activation and trace routines. Gives each of 12 ability instances its own table copy with slot 0x3f8 pointing to the copy, then records the hits. Also reads avatar health (see 3). | SPECTRE_MATCH_HIT_OBSERVER_CANDIDATE (>=75; damage part >=77) |
| LocalMatchDamage.h, MatchDamageRouter.h, MatchDamageEffectIdentity.h, MatchDamageCommandIdentity.h, MatchDamageDiagnostics.h, MatchExecutionScope.h | For observed hits, calls the game's eligibility routine image+0x316ebf0 and deal-damage routine image+0x3438af0 (READ: LocalMatchDamage.h l.23-24). Runs inside a scope that swaps the match manager's table pointer to a copy with slot 110 (tick) wrapped (MatchExecutionScope.h l.28, 34). | SPECTRE_MATCH_DAMAGE_CANDIDATE (>=79) |
| MatchOwnedEngineContext.h, MatchOwnedEngineContextCode.h, MatchOwnedEngineScope.h | Checks, by reading only, that the engine (plain global image+0x8f01f30) has exactly one world context and that it belongs to the captured world. Also memcmp-guards three image code ranges (0x5d26730, 0x5d2e4e0, 0x55e01b0). No call. | part of the damage scope (>=79) |
| LocalMatchTimerMode.h, MatchTimerMode.h, MatchTimerModeCode.h, MatchTimerModeIdentity.h, MatchTimerRegistry.h | Reads the 12 weapons' fixed-tick registries (keys 4 and 256). Memcmp-guards 10 code ranges. Then, once per process, calls the original console-variable setter with L"0" (from 1) to "select the original fixed-step mode" (MatchTimerMode.h, apply()). | SPECTRE_MATCH_TIMER_MODE_CANDIDATE (>=79) |
| timer-mode-code-fixture.h and tools/test-*.cpp (17 files) | Off-game tests (the fixture is listed among v79 sources) | — |

### 4f3c022 -> dcc7f0f (tip)

No native source changed (READ: git diff --stat 4f3c022 dcc7f0f lists no .h/.cpp/tests path). The later 11 commits are script, mod and note work.

## 2. "The bridge writes nothing into the game image"

I went through every write site in the new code: VirtualProtect, WriteProcessMemory, MinHook/Detour, memcpy/memset, and assignments through computed pointers. I grepped the new and changed files at a25277c and 4f3c022 for them and read each hit. There is no WriteProcessMemory, MinHook or Detour anywhere in the new code. The only VirtualProtect is LocalNativeCopy.h l.191. It applies to `code`, the bridge's own VirtualAlloc'd block (l.68), and sets PAGE_EXECUTE_READ.

v68 write sites (READ, a25277c):
- LocalNativeCopy.h l.68-112, 191: the copy is VirtualAlloc'd in the bridge's own memory and filled from the image by memcpy (the image is the read source). Thunks, the call redirection (l.108) and the NOP of the store (l.112) are written into that copy. Target: **bridge memory**.
- LocalAuthoritySnapshot.h l.119: memcpy of the image's movement table (image+0x7731af0, read) into the bridge's static `table`, then the slot is replaced. Target: **bridge memory**.
- LocalAuthoritySnapshot.h l.141 and l.153: `*(holder)=table+1` and restored to the original on remove. Target: the vtable pointer field of a **heap object** (the movement-history holder).
- LocalAuthoritySnapshot.h invalidateFailedCopy: `*(holder+0x38 -> copy +0x60) = 0`. Target: a byte in a **heap object**.
- readAuthorityHeader: writes the parse output byte into the caller's buffer, plus a bridge-local masks array. Target: caller's stack buffer / **bridge memory**.
- LocalAimTrace.h: writes only to bridge rows and a log file.

**Verdict v68 (INFERRED from the above): no write into the game image, neither code nor data.** The image is only read: memcpy sources, hash checks, memcmp guards, and the table read at image+0x7731af0.

v79 write sites added (READ, 4f3c022):
- LocalMatchReady.h l.76: manager+0x2e3 = 1 (**heap** object field).
- MatchExecutionScope.h l.28, 34: bridge table copy; manager vtable pointer swapped (**heap**). The comment calls it "the only game-memory write" and says there is no restoration.
- LocalMatchHitObserver.h l.35, 38: 12 bridge table copies; the vtable pointer of each ability instance is swapped (**heap**). Native copies live in **bridge memory**.
- MatchDamageRouter.h / MatchHitObserverCore.h memcpy calls only copy *from* game objects into bridge records.
- LocalMatchCombatIdentity.h l.222: memset of bridge state.
- Indirect: calls into original routines (GiveAbility, image+0x5cff5d0, image+0x316ebf0, image+0x3438af0, the cvar setter). These write whatever the game's own code writes; the bridge does not write the image itself.

**Verdict v79 (INFERRED): no write into the game image either.** All direct writes go to bridge memory or heap-object fields.

Limit: I read only the new or changed code. The older write sites in LocalRangeBridge.cpp (l.158, 161, 194, 247-250, 398-488 at 4f3c022) were already there at a92bc9c and are outside this audit.

## 3. The stopped work

- "Build 80 / native multi-generation callback/hook". The only record is tools/pending/match-current-status-20261204.md l.136 (READ). It says the build was left "unintegrated, uncompiled and unlaunched".
  - I found no source for it: git grep over dcc7f0f, the worktree C:/Users/FLP02/.codex/worktrees/spectre-control-foundation/SpectreMerge (git status there shows only 3 modified .js/.cjs files), git stash (empty) and branch list (main, master of 11-26, codex/control-foundation).
  - runtime/native has no v80 file (MEASURED: ls).
  - Nothing of it exists to inspect, and nothing is compiled.
- "Protected-world decoder" (commit c695b69, 2026-12-04 15:44). It adds only Python readers and notes, no native code (READ: git show --stat).
  - tools/read-match-world-decoder.py: its docstring says "Bounded VM_READ-only capture of the original engine world decoder helper ... does not execute a decoder". It reads, from a running test client, the encoded world global (image+0x8de3c38), a selector byte and **four key constants of the client's pointer obfuscation** (OPERANDS, l.26-29). It also checks that the decoder code bytes are unchanged. I found no xor/rotate arithmetic in it (grep), so it records the keys but does not compute the decoded pointer.
  - The same commit adds tools/test-match-world-decoder.py and tools/pending/original-current-world-evidence.txt (offline disassembly notes on GetWorld routines).
  - **This is a component for decoding an obfuscated pointer of the client.** It is in no DLL, and no v68 or v79 native file references it (INFERRED: v79's own scope text says "No encoded-global decoder dependency", and no such header is in either source list).
- Commit 4f3c022 "owned engine context ... original timer mode" is the v79 code described in 1. MatchOwnedEngine* reads the plain engine global image+0x8f01f30 and the context array. It does not decode anything. MatchTimer* calls an original setter. Both are compiled into v79 only.
- **One more piece that decodes a protected client value, and it IS compiled into v79:** MatchHitObserverCore.h l.85 (4f3c022) turns the raw stored health of a HealthSet (+0x138) into a float, using two constants the bridge carries itself. The comment at LocalMatchHitObserver.h l.14 says the routine was taken from the game's own alive-count routine. It feeds observation and the damage-router duplicate veto ("optional health can veto a duplicate", MatchDamageRouter.h). It is not in v68. I describe it only; I did not examine it further.
- Older pre-existing decoders (not from this agent, not changed): LocalDeathPresentation.h (+0x108 XOR key), LocalInputMetadata.cpp and LocalOpticProbe.cpp (object-array entry decoding). These are in a92bc9c already.

## 4. Provenance (MEASURED with a hash script in my scratchpad)

- latest-build.json, build-v68.json and build-v68-source.json all name sha256 69b57534...546d. The sha256 of runtime/native/LocalRangeBridge-v68-candidate.dll on disk (305,664 bytes, Dec 3 18:30) is the same. **Equal.**
- build-v68-source.json against commit a25277c: all 30 sources match.
  - 27 match only the **CRLF** form of the committed text.
  - 3 match the committed blob byte for byte, which is **LF** (LocalAimPresentation.h, LocalAimTrace.h, LocalNativeCopy.h).
  - So v68 was built from a25277c's content, checked out with mixed line endings.
- build-v79-source.json against 4f3c022: 52 of 53 match (CRLF or LF form). tools/LocalRangeBridge.cpp (376f9592...efcf) matches no committed version in either pure form. The worktree's file has exactly that hash. `git status` in the worktree shows it unmodified, and `git diff --no-index --ignore-cr-at-eol` against 4f3c022 shows no difference. So v79's LocalRangeBridge.cpp is 4f3c022's content with mixed line endings (INFERRED).
  - The v79 DLL hash b24e96eb...025a equals build-v79.json and build-v79-source.json.
  - The commit (16:05:37 -0700) and the build (23:05:41Z) are 4 s apart.
- Live folder: tools/LocalAimTrace.h, LocalNativeCopy.h and LocalAimPresentation.h are still the a92bc9c versions. LocalAuthoritySnapshot.h and AuthoritySnapshotCopyMetadata.h are absent (MEASURED: hash script; also takeover-1209/live-vs-branch.txt l.30, 33, 78-80).
  - **The live folder cannot rebuild the v68 it runs.** v68's sources exist only in commit a25277c.

## 5. The crash of December 4, 00:39

- Folder UE4CC-Windows-C53062844BA96BC8897F22B0278136C6_0001 (00:39), read with tools/read-crash-dump.py latest (MEASURED):
  - access violation, thread 43428, reading address 0x158, at image+0x30e365e;
  - bytes `4c 8b a8 58 01 00 00` = mov r13,[rax+0x158], rax=0.
  - The loaded bridge module is **LocalRangeBridge-v72-candidate.dll**.
  - The dump retained only 64 bytes of stack, so --stack 96 gives 8 entries.
- image-dis at 0x30e365e (READ): the instruction before it is `call 0x55e01b0`, and its result is used without a null check.
- Run: logs/hands-off-codexmatch1204c.txt (MEASURED).
  - l.1: "build v72", start 00:37:33.
  - It travelled to Greenbelt_P with BP_DefusalGameMode and started a 240 s watch.
  - l.22: "THE GAME ENDED 47 s after the watch began" (00:39:06).
  - l.25: exit code 0x3 "ENDED BY ITSELF".
  - The other runs that night ended at 00:02, 00:18 and 00:28, so only this run fits the dump.
- v72 flags (build-v72-source.json; commit 73edf00): authority snapshot, bot weapon registration, match world, match combat, match weapon registration.
- What ended the game: the client's own code, in the routine at image+0x30e365e, which the other agent's note match-crash-codexmatch1204c.md (branch) calls the "original overlap actor sort". The helper at image+0x55e01b0 returned null, and the next instruction read through it.
  - The other agent's note identifies the two compared actors as two team-0 bot pawns. I did not re-check those names.
  - Its explanation: the match clock enables the overlap path without the Practice overlap-identity preparation. That is the agent's inference and is consistent with what I read, but I have not established it.
  - Not the owner's build. Not a protection kill: an ordinary access violation with a dump, unlike the v19/v20/v61/v62 terminations.

## 6. Recreation instead of recovery in the v68 sources

All INFERRED from reading LocalAuthoritySnapshot.h and LocalNativeCopy.h at a25277c:

- **readAuthorityHeader is a header parser written by the bridge.** It reads a count byte, reads and discards count*32 bits of masks, and then writes its own validity result (1, or 0 if the archive's error bit is set). The game's original reader would read one validity byte. Its comment says the authority format differs from what the client reader expects. That may be true, but the bridge supplies the parsing and the validity decision; the game does not.
- **One original store is removed.** The 3 bytes at copy offset 0x69 are NOPed, so the routine no longer writes the source's validity byte ("a presentation read must not change the authoritative source's validity"). This changes the original algorithm.
- **A forced state:** after a failed decode, invalidateFailedCopy sets the copy's byte +0x60 to 0 (failedCopies counter).
- **Fixed limits and shapes:**
  - 47 descriptors required;
  - descriptor types 0-4, 9 and 7 with subtype<=2 only;
  - mask count up to 255;
  - holder tag 0x918d469a.
  - These are identity checks (it refuses, and falls back to the original routine), not gameplay values.
- **There is no own timer and no gameplay number** (speed, damage, time) in the v68 change.
- **It is live in the owner's sessions:** logs/range-bridge.log (last written Dec 7 20:34) has 102 "Authority snapshot candidate" lines. The latest are "installed ... descriptors=47" for two holders, and a removal reporting calls=1620 headers=48600 unsupported=0 failedCopies=0 (MEASURED).
- For v79 (not the owner's build), similar points:
  - manager+0x2e3 is forced to 1, gated on rate 62.5;
  - an engine setting is changed to "0" on the agent's reading that it is the original fixed-step mode. Whether the dedicated server ran with that value is not shown in the code;
  - the bridge, not the game, decides when deal-damage is called.

## Not established

- Whether the v68 authority-snapshot change has an effect the owner can feel, good or bad. No run comparing with and without it was read.
- The meaning of image+0x55e01b0. The other agent calls it GetNetDriver-shaped in one note and lists it as an "ordinary engine-context source" in MatchOwnedEngineContextCode.h. I did not disassemble it.
- Whether the older write sites in LocalRangeBridge.cpp are all heap or bridge memory (outside this audit).
- No secrets were seen in the files read. agent/ELEVENLABS-CONNECTION.md and agent/voice were not opened.
