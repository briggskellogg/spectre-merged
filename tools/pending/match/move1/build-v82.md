# Build v82 (staged test build for the session matchmove1): how it was made, what it changes, how to register it

Nothing here is registered or copied into `runtime/`. The DLL, its PDB and its source record were left in the author's
scratch folder; the lead copies them and registers the build (last section). The launch target stays v68.

## 1. The rebuild of v81 first (the record holds)

- READ `runtime/native/build-v81-source.json`: v81 = commit `a25277c` + `tools/pending/abilities/thrown-objects.patch`
  (sha256 `be164ced...b462`) + `tools/pending/three-body/stage2/bridge-three-bodies.patch` (sha256 `c3f4afd8...cf66`);
  flags `-O2 -g -fms-extensions -fno-exceptions`, defines `SPECTRE_WEAPON_FX_CANDIDATE=1`, `SPECTRE_WEAPON_FIRE_CANDIDATE=1`,
  `SPECTRE_AUTHORITY_SNAPSHOT_CANDIDATE=1`, `SPECTRE_PROJECTILE_DISPLAY_EVERY_CLASS=1`, `SPECTRE_PRESENTATION_BUILD=81`; 30 sources, all LF.
- MEASURED: the 30 sources exported from `a25277c` with LF line ends, the two patches applied (thrown-objects.patch also
  touches `tools/build-presentation-candidate.ps1`, which is not a bridge source: applied with `--include='tools/Local*'`):
  every source's sha256 equals the record's (30 of 30).
- Recipe as `tools/pending/abilities/v68-rebuild.md` (zig 0.13.0 in `runtime/zig/zig-windows-x86_64-0.13.0`, read only;
  `ZIG_LIB_DIR` its lib folder; global and local caches in scratch):
  `zig cc -x c++ -shared -O2 -g -fms-extensions -fno-exceptions -D<the five defines> -o work/LocalRangeBridge-v81-candidate.dll tools/LocalRangeBridge.cpp -luser32 -ldbghelp`
  with `SOURCE_DATE_EPOCH=1796873974` (= 0x6B1A1EF6, the COFF time stamp READ from the v81 DLL's header).
- MEASURED: 308,736 bytes (v81's size), sha256 `43d80512...1f79` (v81: `35db333e...b787`); compared byte by byte: 8 bytes
  differ, file offsets 0x49e20-0x49e27 (RVA 0x4b020, section `.buildid`), the first half of the PDB GUID
  (v81 `d35c7fb0b793fd42`, rebuild `5a882cb8305b11fb`); the second half `4c4c44205044422e` is the same. This is the
  difference the v68 rebuild found too (v68-rebuild.md line 62). The build took about 32 s.

## 2. v82 = v81's sources + `bridge-match-world.patch`, build number 82

- The patch (this folder) changes only `tools/LocalRangeBridge.cpp`; every added line is inside
  `#if SPECTRE_PRESENTATION_BUILD>=82` (6 blocks), no line is taken out (checked by `tools/test-match-move.cjs`).
- MEASURED: the v82 sources built with `SPECTRE_PRESENTATION_BUILD=81` give v81's DLL except the same 8 GUID bytes: the patch
  changes nothing below build 82.
- MEASURED: the patch applied to a fresh copy of v81's sources reproduces the v82 sources byte for byte.
- The build: the same command with `-DSPECTRE_PRESENTATION_BUILD=82`, `-o work/LocalRangeBridge-v82-candidate.dll`, and the same
  `SOURCE_DATE_EPOCH=1796873974` (v81's time; a pinned time, not the time of building).
- MEASURED results (in the author's scratch folder `stage/`):

| file | bytes | sha256 |
|---|---|---|
| `LocalRangeBridge-v82-candidate.dll` | 310,784 | `3ad304866183af9383602bb3e4643e72999d39389770c6d89297ece1becb3a00` |
| `LocalRangeBridge-v82-candidate.pdb` | 1,224,704 | `bff8e6561696ec791a684dee618b8cf18fe57bfdcfea422e89073c74c43b33d1` |
| `build-v82-source.json` | 7,956 | `a2cac2cad3a5a878325e65327874bde9c2bb6354d579d75f53f7a9d5865f5249` |

  `build-v82-source.json` has the form of `build-v81-source.json`: version 82, base build 81, commit `a25277c`, the three
  patches with their sha256 (this folder's patch: `7b95db45a86a3baf41c4ddaf1d94ee64ec447e5992b992cb9150beec7a1d69fd`), the
  flags with `SPECTRE_PRESENTATION_BUILD=82`, the DLL's sha256, and the 30 sources with sha256 and line ends (checked
  against the v82 sources: 30 of 30). The DLL holds the two new log texts once each (`Match world accepted`, `Recovery on
  the match world`). The bridge reports its status version as `"v" SPECTRE_PRESENTATION_BUILD` (LocalRangeBridge.cpp 597),
  so v82 answers `v82`.
- The PDB holds the scratch folder's absolute paths (as every PDB built this way does): it stays out of the repository.

## 3. What the patch changes (and why the range does not change)

- `scan()` found the world only by the name `ShootingRange_P` (v81 LocalRangeBridge.cpp line 321). v82 also notes, in the same
  pass over the objects, the class `World` (the one object of that name whose outer is `/Script/Engine`) and every object of
  that class whose package lies under `/Game/Maps/Production/` and whose name is not `ShootingRange_P` (at most 32). MEASURED in
  `logs/range-objects-codexmatch1203k.tsv` (a Greenbelt match dump): 22 such worlds, `Greenbelt_P` and 21 sublevel worlds.
- Only when no range world was found, v82 asks each candidate's first player controller through the game's own
  `GameplayStatics.GetPlayerController` (the lookup the range uses) and takes the one world whose controller's class is
  `BP_SpectrePlayerController_C`; two or none: none taken. It logs `Match world accepted=<name> package=<package> candidates=<n>
  with match controller=<m>` when the choice changes. That sublevel worlds answer no controller is expected, not measured.
- Range: the range's world is found first, by its name, as before; with it found the match branch is not entered and
  nothing is remembered (`else if(found.world)matchWorldAccepted=0`). `ShootingRange_P` is never a candidate. So on the range
  every value `scan()` returns is v81's (INFERRED from the code; the build-81 compile of the v82 sources is v81's DLL).
- `recoverylocal` (v81 lines 569-609) runs unchanged on whichever world was found, with all its guards (window thread, the
  controller's input component, the manager's authority, rate 62.5, not in a tick, the vtable check). v82 adds one log line
  after it when that world is the accepted match world: `Recovery on the match world=<name> configured=<0|1> manager=<addr>`.
- Lifecycle: v82 refuses to start the range's setup on an accepted match world (`lifeTick` AwaitRange returns). The
  lifecycle begins only with `rangebatch`, whose travel goes to the range; were it sent on a match map, the map being left
  must not be taken for the range. So the lifecycle status does NOT accept a match world (see the author's report: not done
  as the brief wrote it).
- New capability, unused by the session: on a match map with v82 every bridge command finds the world, so `:menu`/`:range`
  travel, the `:script` channel (`LocalRangeWorld/LocalRangeController/LocalRangePawn`), and the `:recovery` view update
  (controller +0x980 = pawn, `OnRep_CurrentViewTarget`) work there; each command also writes `runtime/range-player.json`
  (as on the range).

## 4. Registration (for the lead, after the check; nothing of this was done)

From the project folder, after copying the three files from the author's scratch `stage/` folder into `runtime\native`
(compare each copy's sha256 with the table above):

```
powershell -NoProfile -ExecutionPolicy Bypass -Command ". .\tools\launcher-build.ps1; Register-LauncherBuild -NativeDirectory runtime\native -Version 82 -File LocalRangeBridge-v82-candidate.dll -Readiness $true -WeaponEffects $true -FiringPresentation $true -StatusVersion v82 -Lifecycle $true -Staged $true"
```

Run it from `cmd.exe` (or Git Bash with the same quoting): typed in a PowerShell prompt, the double-quoted text would turn
each `$true` into the word `True` before the inner PowerShell sees it, and `Register-LauncherBuild`'s `[bool]` parameters
refuse a word (checker's note, M2g; READ tools/launcher-build.ps1 lines 27-30).

Checker's rebuild (M2g, MEASURED): the same recipe from a fresh export of `a25277c` in a second scratch folder (30 of 30
sources equal to both source records; the patch applied with `git apply` in that scratch tree) gave a v82 DLL of 310,784 bytes
that differs from the table's DLL in 8 bytes only, file offsets 0x4a620-0x4a627 (section `.buildid`, the PDB GUID's first
half); a v81 rebuild differs from `runtime/native/LocalRangeBridge-v81-candidate.dll` in the same 8-byte GUID half at
0x49e20-0x49e27 only; and the patched sources built with `SPECTRE_PRESENTATION_BUILD=81` differ from that v81 rebuild in
the same 8 bytes only.

The flags are v81's record (`runtime/native/build-v81.json`: readiness, weaponEffects, firingPresentation true, lifecycle
true). `-Staged $true` writes `runtime/native/build-v82.json` only: v82 is selectable with `-BuildVersion 82` and does not
become the newest completed build (tools/launcher-build.ps1, the Staged branch). `run-matchmove1.cmd` refuses to start
unless that file names version 82, this DLL's file name and sha256, and the DLL has that sha256.
