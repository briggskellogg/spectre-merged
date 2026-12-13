# Session matchplay2b: the second issue of matchplay2, with a probe the bridge takes

Written before any run of this issue. Judged by the letter. One unattended session, one launch, on the staged test
build v82 on Greenbelt_P with the Defusal mode, exactly as matchplay2. It is started only on the owner's go-ahead; one
go-ahead covers one launch.

- `run-matchplay2b.cmd`, made by `make_matchplay2b_cmd.py` (`--check` compares, checks the sizes and writes nothing). The
  stage list is `PLAN` in `tools/read-matchplay2b.py`; the reader reads the session.

## The terms are matchplay2's

The terms of this session are `tools/pending/match/play2/terms.md` (SHA-256
`d81fda5a5b5aaf41a6addfe9a68cb5baa346f10ba77047a907d72c3ea39eedb2`). Every number, stop rule, criterion and judgment in
it holds unchanged for matchplay2b: what is run and why, what the session never does, what it changes, the new call forms
tried alone, the late rule, part O, part C with `HOLD_CM = 4.0` and `DIFF_CM = 4.0`, part E with `AIM_DEG = 1`, parts P,
L, Q and R, the test aids, the keys, the parts table, the timing, the reader's letters and its `ANSWER complete` rule, and
the session patch. Where those terms name `mod/probe/match-play-2.js`, `tools/read-matchplay2.py`,
`make_matchplay2_cmd.py`, `run-matchplay2.cmd`, `node tools/test-match-play-2.cjs`, the tag `matchplay2` or the folder
`play2`, read for this issue `mod/probe/match-play-2b.js`, `tools/read-matchplay2b.py`, `make_matchplay2b_cmd.py`,
`run-matchplay2b.cmd`, `node tools/test-match-play-2b.cjs`, the tag `matchplay2b` and the folder `play2b`. Nothing else
is read differently.

**No dry run.** As for matchplay2: nothing here has been run, in the game or as a stand-in command. The offline proof is
`node tools/test-match-play-2b.cjs`, the generator's `--check`, `git apply --check` of the session patch, and the
reader's rehearsals on stand-in folders.

## What matchplay2 showed

MEASURED `logs/hands-off-matchplay2.txt` and `logs/series-matchplay2.txt` (run on 2026-12-12 at 16:39, 37 s from the
start of the runner to its end): the guards held, the patch went in and came out, the game reached its main menu, and
then the runner's first two words to the probe were refused before they reached the game: "match: 'facts' gave no
reply: Local script exceeds the bridge size limit." and the same for the travel word; "no travel was made"; the runner
closed the client. The saved settings and `mod\candidate` were as before.

READ `tools/run-local-script.ps1` line 13: a script whose text is over 65,534 UTF-8 bytes is refused (the bridge reads a
script into a buffer of 64 KiB, `tools/LocalRangeBridge.cpp` 642 and 942). `mod/probe/match-play-2.js` is 65,738 bytes.
Neither the offline test nor the generator's check looked at sizes.

Nothing of the game was measured in matchplay2: no travel, no map, no stage. Its tag has a transcript and cannot be used
again (the command refuses a tag whose transcript exists).

## What changed for matchplay2b (and nothing else)

1. **The probe's comment lines.** `mod/probe/match-play-2b.js` is `mod/probe/match-play-2.js` (SHA-256
   `32f26d3249b88e64bdc6b95ad9db2147be948f5944bff3bdd9356bf665ab46d3`) with its 116 full-line comments removed (a line
   whose first non-blank characters are `//`; 11,358 bytes) and a header of five comment lines that names the source and
   its SHA-256. No line of code changed. With full-line comments removed from both files, the rest is byte for byte the
   same: a check of the offline test proves it. The reply field `"probe":"match-play-2"` is code and stays as it is; no
   reader or test checks it. The global state names (`global.matchPlay2`, `global.matchPlay2Menu`) stay too; they live
   only in the test game's script realm, which a new launch starts fresh. The new probe is 54,943 bytes.
2. **The names.** The tag `matchplay2b`; the folder `tools/pending/match/play2b`; the reader `tools/read-matchplay2b.py`
   (the stages name the new probe, so the reply files are `feel-matchplay2b-script-<n>-match-play-2b-<word>.json`); the
   command's rem lines (two lines added saying this is the second issue). The stage list, the waits, the pictures, the
   guards and the closing checks are matchplay2's, the probe's path in them changed.
3. **The session patch.** matchplay2's `session.patch` with the new probe's path only: `-MatchProbe` also takes
   `mod/probe/match-play-2b.js` (the filter is `match-(load|play|play-2|play-2b)`); the travel word
   `travel-rounds99-<Map>_P` needs `-MatchProbe mod/probe/match-play-2b.js`; the stage kind `until:` names
   `mod/probe/match-play-2b.js`; the three comment lines that name the session and the probe say matchplay2b and the new
   path. It is made from the same committed runner (SHA-256 `a1a74a3230bd...`).
4. **The size rule.** The generator refuses to write, and its `--check` fails, when any script the session sends is over
   64,000 bytes (the bridge's limit is 65,534; the runner puts a line of its own in front of a stage script, about 400
   bytes here, INFERRED from the runner's text of that line and the length of the logs folder's path). The scripts: every
   path `mod/.../<name>.js` named in the command, the probe the match route sends by itself (`-MatchProbe`: `facts`, the
   travel word, the `state` polls) and the two the runner sends by itself at the menu (`mod/probe/frame-rate-start.js`,
   `mod/probe/frame-rate-collect.js`). Nine scripts; the three largest: `mod/probe/match-play-2b.js` 54,943 bytes,
   `mod/candidate/match-bots.js` 6,567, `mod/candidate/match-admission-2.js` 5,769.
5. **The reader's one added reading.** When the transcript says a script was refused by the bridge size limit (any line
   with "exceeds the bridge size limit", a script stage that "gave no reply" for that reason among them), the reader names
   that first, on a marked line, in plain words, and answers `ANSWER INCOMPLETE` (exit 1). Every other reading and the
   `ANSWER complete` rule are matchplay2's.

## Every key or action the session presses (for the clip captions; copied from matchplay2's terms)

All through the engine's test input (`UMTInputBlueprintFunctionLibrary`, by action or axis name; nothing reaches the
operating system; none of the owner's key bindings is read or written):

- **Turn** axis 0.5 for 300 ms: `turn-v0`, each cure, `turn-r1`.
- **MoveForward** axis 1: 1 s in `turn-v0`, each cure and `turn-r1`; up to 1.5 s in `bomb-walk`; up to 3 s in `site-walk`.
- **MeleeWeapon**, then **SecondaryWeapon** (80 ms taps): `cure-1000-equip` only.
- **Fire** three 80 ms taps 400 ms apart: `shoot-3`. **Fire** held: `plant-fire` only (only if `plant` did not plant).
- **Use** one 80 ms tap: `bomb-walk`, only if the walk and the placement did not pick the bomb up.
- **AuxiliaryWeapon** one 80 ms tap: `equip-bomb`; held for the plant seconds + the remaining equip time + 1 s (at most
  9 s): `plant`.
- **UseDualitySwap** two 60 ms taps about 3 s apart: `swaps`.

The probe's own pictures (`global.screenShots.take`) and the picture stages press nothing.

## The test aids (copied from matchplay2's terms)

A test aid is a call no player could make. Each is named in its reply under `testAids`, every entry beginning
`test-aid `, and the probe's `end` lists them all. They are in no start file.

- `pawn.K2_TeleportTo(place, rotation)` (the vent's player teleport, bundle 62669; MEASURED in matchplay1): E (400 cm from
  the enemy), P (300 cm from the bomb; onto it as the fallback), L (outside site A; into it as the fallback).
- `pc.SetControlRotation(rotation)` (bundle 82330, 82631; MEASURED to answer in matchplay1): V and C (10 degrees on when
  the Turn axis turned under 1 degree; the view put back), E (at the chest), P (at the bomb), L (at the site's middle).
- The Role writes of part C are the trial itself, not aids; each is recorded under the probe's `changes`.

## The files of this issue (SHA-256)

- `mod/probe/match-play-2b.js`: 54943 bytes, SHA-256 `7b72a7890a3f65d8ff5b64db6ed05bc6b2ac190a955c4024bb86807c442136e1`
- `tools/read-matchplay2b.py`: 35155 bytes, SHA-256 `66d9ca1263f0d786c5387a2eb18222fd41f0265495727d19feef9dcf037da85d`
- `tools/test-match-play-2b.cjs`: 73191 bytes, SHA-256 `1c3092a4f9baf1e431bbe37e58d2687ea19726305d8430f46d7adc40f77fbd2d`
- `tools/pending/match/play2b/make_matchplay2b_cmd.py`: 43476 bytes, SHA-256 `7a27db7c12b3679fa8b5a9e67f188ac194765a3a404deee7d18f67d9693db9ea`
- `tools/pending/match/play2b/run-matchplay2b.cmd`: 24457 bytes, SHA-256 `4dcffa96c355e70a2cad021895629a02a4fa29b13f53997022f036b7c44ca847`
- `tools/pending/match/play2b/session.patch`: 12631 bytes, SHA-256 `31be0b65191aac72df9471a52c2b63be89c00e49980abbaf40b79e0307778c37`

The offline proof, MEASURED before any run: `node tools/test-match-play-2b.cjs` ended "129 passed, 0 failed; 71 of 71
faults caught" (matchplay2's 120 checks and 63 faults over the new files, plus 9 checks and 8 faults for the comment
strip, the size rule and the size refusal); `node tools/test-match-play-2.cjs` still ends "120 passed, 0 failed; 63 of 63
faults caught"; the generator's `--check` passes; `git -c core.autocrlf=false apply --check` of the patch passes on the
runner as it is (SHA-256 `a1a74a3230bd...`).
