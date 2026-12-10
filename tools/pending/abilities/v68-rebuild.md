# Rebuilding the owner's bridge v68 from commit a25277c (2026-12-09)

Nothing was launched. Nothing in runtime/native, latest-build.json or the repository was written; every build output went to the session scratch folder
`C:/Users/FLP02/AppData/Local/Temp/claude/e856347eab6ed6b9/a9555782-56e0-476e-bfc9-a68c8adfcf60/scratchpad` (called `$S` below), including the Zig caches.

## Result in one line

The rebuilt DLL is the same size (305,664 bytes) as the owner's and identical in every code, data, import, relocation and exception-table byte.
With the link time stamp pinned, exactly **8 bytes** differ: the first half of the PDB GUID in the CodeView debug record. That half is a hash of
the PDB, and the PDB records the build directory. (MEASURED)

## 1. How a bridge build is made here

- READ `tools/build-presentation-candidate.ps1` (same content at a25277c and in the live folder). It compiles with Zig 0.13.0,
  `runtime/zig/zig-windows-x86_64-0.13.0/zig.exe` (sha256 2e44af5b...8e84, MEASURED), command `zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions <defines> -o <dll> tools/LocalRangeBridge.cpp -luser32 -ldbghelp`,
  and registers the result through `tools/launcher-build.ps1` `Register-LauncherBuild` (lines 27-67). Register-LauncherBuild writes `build-vNN.json` (with `-Stage`) or
  `latest-build.json`.
- That script **cannot make v68**. It never passes `-DSPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE=1`. It also writes into runtime/native and runtime/zig-cache,
  and it runs prepare-native-copies.py and a test executable first. (READ, lines 9, 12-19, 23-28, 36-37)
- Nothing in the repository writes `build-vNN-source.json`. `git grep "source.json"` and `compileFlags` at a25277c, 4f3c022 and
  codex/control-foundation find only prose notes. The record was written outside any committed script. (READ)
- The v68 command is written out in `tools/pending/authority-snapshot-v68.md` at 4f3c022, lines 69-82 (READ):
  `zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions -DSPECTRE_WEAPON_FX_CANDIDATE=1 -DSPECTRE_WEAPON_FIRE_CANDIDATE=1 -DSPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE=1 -DSPECTRE_PRESENTATION_BUILD=68 -o work/LocalRangeBridge-v68-candidate.dll tools/LocalRangeBridge.cpp -luser32 -ldbghelp`,
  with `ZIG_LIB_DIR` set to the Zig lib folder. `build-v68-source.json` lists only `-O2 -g -fms-extensions -fno-exceptions` and the four defines. `-x c++ -shared -luser32 -ldbghelp` come from the note.
- `build-v68-source.json` gives 30 files with sha256 values. It does not name line ends. The line-end form below was found by matching each hash
  against the LF and CRLF forms of the committed blob. (MEASURED)

## 2. Exact steps (Git Bash)

```bash
R=/c/Users/FLP02/Documents/MineScape/SpectreMerge
S='C:/Users/FLP02/AppData/Local/Temp/claude/e856347eab6ed6b9/a9555782-56e0-476e-bfc9-a68c8adfcf60/scratchpad'
Z="$R/runtime/zig/zig-windows-x86_64-0.13.0"
PY=/c/Users/FLP02/AppData/Local/Programs/Python/Python312/python
# 2a. export the 30 recorded files from a25277c, each in the line-end form whose sha256 equals the record
$PY -I "$S/scripts/export_sources.py" "$R" "$R/runtime/native/build-v68-source.json" a25277c "$S/v68/src"
#     (for each source: git show a25277c:<path>; try as-committed / LF / CRLF; write the form whose sha256 matches) -> "ALL MATCH"
# 2b. build in the scratch folder with scratch caches
cd "$S/v68/src" && mkdir -p work2
export ZIG_GLOBAL_CACHE_DIR="$S/zigcache/global" ZIG_LOCAL_CACHE_DIR="$S/zigcache/local" ZIG_LIB_DIR="$Z/lib"
export SOURCE_DATE_EPOCH=1796347811   # = 0x6B1217A3, the owner's link time 2026-12-04 01:30:11 UTC; omit it and the link uses the current time
"$Z/zig.exe" cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions \
  -DSPECTRE_WEAPON_FX_CANDIDATE=1 -DSPECTRE_WEAPON_FIRE_CANDIDATE=1 -DSPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE=1 -DSPECTRE_PRESENTATION_BUILD=68 \
  -o work2/LocalRangeBridge-v68-candidate.dll tools/LocalRangeBridge.cpp -luser32 -ldbghelp
# 3. compare
sha256sum work2/LocalRangeBridge-v68-candidate.dll "$R/runtime/native/LocalRangeBridge-v68-candidate.dll"
$PY -I "$S/scripts/pe_diff.py" "$R/runtime/native/LocalRangeBridge-v68-candidate.dll" work2/LocalRangeBridge-v68-candidate.dll
```

Line-end forms that reproduce the record (MEASURED; every committed blob is LF):
- **LF** (as committed), 4 files: LocalAimPresentation.h, LocalAimTrace.h, LocalAuthoritySnapshot.h and LocalNativeCopy.h.
- **CRLF**, the other 26 files, including AuthoritySnapshotCopyMetadata.h and LocalRangeBridge.cpp.

The build needs only these 30 files. The scratch tree contained nothing else from the project, and the compile succeeded (MEASURED). The committed
`AuthoritySnapshotCopyMetadata.h` matches the record, so `prepare-authority-snapshot-copies.py` (which reads the client image) did not need to run.

## 3. Result

| build (all from the same 30 files) | sha256 | difference from the owner's 69b57534...546d |
|---|---|---|
| `$S/v68/src/work/...` current time | 392c02a4...e498 | 11 bytes in 6 runs: COFF TimeDateStamp (file 0x80-0x83), debug-directory TimeDateStamp (0x49204-0x49207), PDB GUID bytes 0-7 (0x49220-0x49227) |
| `$S/v68/src/work2/...` SOURCE_DATE_EPOCH=1796347811 | b192015e...94f7 | **8 bytes**, 0x49220-0x49227 (RVA 0x4B020, section .buildid): the GUID's first half, a=0a424a1090e86019, b=4ee9c98f4ae690a7 |
| same again, same directory | b192015e...94f7 | the same file again: the build is deterministic |
| copy of the tree in `$S/v68-alt/src` | 1abb43e7...17f0 | the same 8 bytes, a third value: the GUID depends on the build directory |
| all 30 files converted to LF (`$S/v68-lf/src`) | 2268593f...5c47 | the same 8 bytes only: line ends change nothing but the GUID |

All MEASURED with `$S/scripts/pe_diff.py`. The sections .text, .rdata, .data, .pdata, .tls and .reloc are equal, and so are the headers apart from the time stamp.
The GUID's second half is `4c4c44205044422e` ("LLD PDB.") in every build. lld writes that marker when it hashes the PDB's contents into the GUID. The PDB
holds the clang `-cc1` command lines, with absolute paths (MEASURED, 95 path-bearing strings in `$S/v68/src/work2/*.pdb`). The CodeView record's PDB name
is the bare `LocalRangeBridge-v68-candidate.pdb` in both files, and the owner's DLL contains no path string (MEASURED). That the hash covers those paths
and the source checksums is INFERRED from the marker and the three directory and line-end experiments. The lld source was not read.

**Not established:** the original build directory. a25277c was committed 33 s after the link (18:30:44 -0700 against 18:30:11). The only other worktree is
`C:/Users/FLP02/.codex/worktrees/spectre-control-foundation/SpectreMerge`, which holds no v68 output and no PDB (READ). The owner's v68 PDB exists nowhere
under MineScape. A byte-identical file would need that directory and cache path. It is not needed: the GUID only ties the DLL to a PDB, and the
loaded code is identical.

## 4. Live tools/ against the v68 set, and what v79 added

The live folder (main) does not contain a25277c. The merge base is a92bc9c, and a25277c is three commits past it on codex/control-foundation
(735e14c, 04f15a6, a25277c). Line endings were ignored in this comparison. (MEASURED, `$S/scripts/compare_sets.py`, output `$S/compare.tsv`)

**The v68 set (30 files) in the live folder:**
- **Missing (2):** `tools/LocalAuthoritySnapshot.h` (164 lines) and `tools/AuthoritySnapshotCopyMetadata.h` (144 lines).
- **Older (3):** These are the v60 contents from 2757b6f. `tools/LocalAimPresentation.h` has 240 lines against 249, without `#include "LocalAuthoritySnapshot.h"` and the authority reader hooks. `tools/LocalAimTrace.h` has 334 lines against 409; it lacks the step-start/interpolate columns. `tools/LocalNativeCopy.h` has 179 lines against 202; it lacks the `CallOverride` thunks in `create()`. Together the five files are 421 lines short and have 6 lines in older form (`git diff --ignore-cr-at-eol a25277c`).
- **Same text (25):** includes `tools/LocalRangeBridge.cpp`. Its live content (LF, sha256 396814b2...) equals a25277c's text and is unchanged since 73bbb32 (v65). So v65 to v68 changed only headers.
- **Line ends:** 23 of these 25 are LF in the live folder where the record is CRLF. `LocalDeathPresentation.h` and `NativeCopyMetadata.h` are byte-equal to the record. Line ends change only the GUID (above).
- **Newer:** none. No live bridge source carries content later than a25277c.
- **Also differs:** `tools/tests/aim-presentation-harness.cpp` is older. `tools/tests/authority-snapshot-harness.cpp` is missing. Neither is part of the DLL.

**v79 (commit 4f3c022, record `build-v79-source.json`, 53 files) on top of v68** (READ / MEASURED):
- 16 commits from 9e52be3 to 4f3c022, dated 2026-12-03 18:58 to 2026-12-04 16:05.
- `tools/LocalRangeBridge.cpp`: +56/-5 lines.
  - Ungated: `#include "MatchReadyIdentity.h"`, a new `scan(bool dump,bool matchCandidate=false)` parameter that skips the range lookup cache, and 8 new `#include`s (LocalBotPrimaryCommand.h, LocalMatchReady.h, LocalMatchOverlapIdentity.h, LocalMatchCombatIdentity.h, LocalMatchWeapons.h, LocalMatchHitObserver.h, LocalMatchDamage.h, LocalMatchTimerMode.h).
  - Gated: command dispatch behind the new flags.
- 32 new headers, 2,293 lines in all: BotPrimary*, LocalBotPrimary*, LocalMatch*, Match*, timer-mode-code-fixture.h.
- The 25 headers shared with v68 are byte-equal. The v79 record does not list the six probe/test .cpp files; they are not part of the bridge DLL.
- 8 new defines: BOT_WEAPON_REGISTRATION, MATCH_WORLD, MATCH_COMBAT, MATCH_WEAPON_REGISTRATION, MATCH_OVERLAP, MATCH_HIT_OBSERVER, MATCH_DAMAGE, MATCH_TIMER_MODE. `SPECTRE_PRESENTATION_BUILD=79`.
- Per takeover-1209/bridge.md line 97, v79's LocalRangeBridge.cpp was built from 4f3c022 text with mixed line ends. That was not re-measured here.

**Plan for a next build as "v68 sources plus one change":**
1. Export a25277c's 30 files as in step 2a.
2. Apply the one change as a patch under tools/pending.
3. Build with the v68 flags plus `-DSPECTRE_PRESENTATION_BUILD=<N>` (plus a new flag if the change is gated) into the scratch folder.
4. Compare against v68 with pe_diff. With the v68 time stamp pinned, any byte outside the 8-byte GUID belongs to the change.

Do **not** build from the live tools/. It lacks two headers that LocalAimPresentation.h needs at a25277c, so a v68-flag build of the live tree would be a v65-era bridge.
That last point is INFERRED: the live tree was not compiled.

**Not established:**
- Whether 4f3c022's sources with the v68 flags give the v68 code. The ungated `scan` parameter and the 8 new includes make it unlikely to be byte-equal; not compiled.
- Whether the rebuilt DLL behaves like the owner's in the game. This is not needed, since the bytes that load are equal, and no game was run.
