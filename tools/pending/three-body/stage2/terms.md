# Three bodies, stage 2: the third body on the owner's own setup route. Terms.

Written 2026-12-09 before the run. One unattended session, tag `threebody2`, started by `run-stage2.cmd` as a process of its own. Judged by the letter from `logs/threebody2-readings.txt` (the reader `tools/read-three-body-stage2.py`), the pictures, and a direct look at the raw files for every reading a conclusion rests on.

## What is run

- **The build:** the staged test build v81 (`runtime/native/LocalRangeBridge-v81-candidate.dll`, sha256 `35db333e…6eb787`, record `build-v81.json`, sources `build-v81-source.json`). It is v68's sources (commit `a25277c`) plus two changes, each a patch under `tools/pending`:
  - `abilities/thrown-objects.patch`: the display copy for thrown objects is selected for every script class derived from the game's `AbilityProjectile` (v61's selector, never run with a thrown object), not for four classes by name.
  - `three-body/stage2/bridge-three-bodies.patch`: on the travel word `threebodies` the bridge appends `?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3` to the range travel. Without the word the travel is v68's.
  A control compile of the unchanged `a25277c` tree with v68's flags gives the owner's v68 DLL except for 8 bytes of the debug identifier (MEASURED 2026-12-09). The launch target stays v68; nothing else selects v81.
- **The route:** the launcher's ordinary in-game setup (one pass, forty steps, frame pacing, cap, death presentation), with the word. For this one session `session.patch` goes into `tools/run-hands-off-session.ps1` (stage 1's runner patch, unchanged) and `tools/start-merged.ps1` (three small changes: with `-ThreeBodies` and a build from v81 on, the in-game setup is used and the command is `rangebatch:threebodies`; its ready line says "Three-body practice range loaded"). The patch comes out when the runner has returned.
- **The step files** are the live folder's, as in sessions `threebody0` (two bodies, in-game setup) and `threebody1` (three bodies, step-by-step route).
- **Stages:** first entry: status, facts twice, each body's inventory, three presses of the swap action with facts, inventory and a picture after each; leave; second entry: facts, status, a picture, the look probe over the runner's `gate` stage (the puck thrown through the gate onto the floor, the swap to the body it places), facts, status; leave.

## Must not change (any miss fails the session, whatever else it shows)

1. The owner's key bindings and saved settings: the runner's line "saved settings unchanged" names neither `Input.ini` nor `SpectreSettings.sav`; the SHA-256 lists of the settings files before and after are identical and list both key files.
2. The session patch: the series file says "session patch taken out; … are byte for byte as before the session" (the two files' SHA-256 before = after), and no line with `!!!!!`.
3. `runtime/native/latest-build.json` is as before (it names v68; the file's own sha256 is `a9d55766…d582f563`). Checked by hand after the run.
4. The session ends as others do. For the answers A and C: "completed with the game still running", "closed by this runner", runner exit 0 (the reader checks all three). For B and D the runner stops by its own error; the game must then still be "closed by this runner" and no game process may be left (checked by hand). A game that ended by itself fails the session; the engine's crash dump is read before any cause is named.
5. The engine's pictures folder holds as many files after as before.
6. Nothing is written into the game image by v81 (READ: the two patches add no write; the selector writes the function objects' entry and the movement components' interface pointer, both heap objects, as v68 does for four classes).

## The question, and what counts as which answer

**Does the travel word give three bodies on the in-game setup route, with all forty steps passing?**

- **A (yes):** the launcher prints "Three-body practice range loaded (NativeLocal, v81): 40 setup steps …" for both entries, and the first facts read counts 3 avatar states and `GetMaxAvatarsPerPlayer()` 3. Then all of these must hold, or the answer is "yes, with a fault" and the fault is named:
  - both entries: 40 setup steps, v81 (the launcher's line for each entry); the setup result file kept from the run is the second entry's (the first is overwritten) and has 40 distinct steps, each ending `ok`; the readiness step's reply and the launcher's copy read `ready` true, `avatars` 3;
  - the bridge's log: two `rangebatch:threebodies` commands, two travel requests "with three bodies", none without; frame pacing, cap, local presentation and "death presentation … on after" at least once per entry;
  - the swap queue reports 3 bodies after each entry;
  - three presses of the swap action walk 0, 1, 2, 0, each into the body the game named as next (as in `threebody1`);
  - after the re-entry: 3 avatar states, max 3 again;
  - the gate stage: "arrived", body swapped; the body in control afterwards is the body that was next before the throw.
- **B:** the range was asked for with the word and a setup step stopped ("Range setup stopped at step N of M"). The step and its reply are the finding.
- **C:** the in-game setup completed and the facts read counts two bodies: the word did not give three on this travel (the travel is `ClientTravel` with the options in the address; `threebody1` used the script's `OpenLevel` with an options argument). The mode's options string in the facts read says which.
- **D:** no range that could be read. The reason is the finding; nothing about three bodies follows.

## The thrown-object change in this session (regression only)

The session throws one object, the puck, which v68 already covers. Read from the bridge's log:

- "Original projectile display initialization installed on N of N projectile classes" once per entry, N at least 18 (18 in run `ver61`), and no "initialization refused" or "rejected exception". If the install refuses, the bridge logs "Original puck display setup failed identity/relocation check" and the range setup goes on (READ: v81's source, `LocalRangeBridge.cpp` 758; the same in v68). The outcome is then A or C with this fault marked, and the selector, not the word, is the finding.
- one "selected simulated state … class=…" line for the puck's flight; any "declined class=" line is listed with its reason.
- the puck's look (hand, flight, landed disc) is read as in stage 0. The landed disc must be seen on this throw (it was in `threebody0`'s gate pass); if it is not, that is a fault of v81 to be named.

Whether the other thrown objects now stay on their path is NOT shown here: that is the ability sessions' question (`tools/pending/abilities/measure`), run on v68 first and then on v81.

## Not shown by this session, whatever the outcome

- The choice between the two other bodies and the puck key's second press (not built).
- Colours and labels (not built on this route; the other agent's presentation is not installed here).
- A kit change, an ability other than the puck, a death, with three bodies.
- That v81 may become the owner's build: that needs the ability sessions and the owner's word.

## Reader

`python tools/read-three-body-stage2.py threebody2` prints the outcome first and last and one line per reading; a line marked `!!` is a reading these terms need that is missing or wrong. Exit code 0 only for an outcome A to D with no marked line. Offline (2026-12-09): on `threebody1`'s files it answers D (the step-by-step route), on `threebody0`'s D (the two-body route), on an empty folder D (no transcript); on a made-up A built from `threebody1`'s facts with the launcher, series, setup-result and bridge lines of this route it answers A and marks exactly the three things the fixture lacks (the facts read after a re-entry, the gate record, the landed disc).

## Second try: `threebody2b` (written December 10 before its run)

`threebody2` (December 9, 21:42) ended with outcome B: the range was asked for with the word, the game made three bodies, 39 of the 40 setup steps passed, and the last one, `mod/candidate/finish-practice-readiness.js`, answered nothing 39 times. READ in that step as it stands in the live folder (another agent's uncommitted change): with three bodies it throws unless `global.localThreeBodyPresentation.report().active`, and that object is installed only by that agent's own start route, not by the setup's forty steps. Which of the step's checks threw is not measured.

The second try is the same session with one more change that lasts for the session only:

- `session-b.patch` is `session.patch` plus `readiness-step-for-the-session.patch`. In the readiness step the demand for that label display is left out, and the step's body is wrapped so that a check that throws answers `{"ready":false,"error":"<its text>"}`. READ in the bridge (v81's source, `lifeRunStep`): the step passes only if its answer holds `"ready":true`, so a failing step still fails, is still tried again for ten seconds, and its reason is then in the setup's result file.
- `run-stage2b.cmd` is `run-stage2.cmd` with the tag `threebody2b`, that patch, and the proof by hash over three files (runner, launcher, readiness step). MEASURED on December 10 in scratch copies with a stand-in for the runner, nothing of the game started: on the ordinary paths (runner exit 0, 1 and killed) the patch goes in and comes out with the three files byte for byte as before; a change to the launcher, the runner or the readiness step during the session (inside a changed part and far from one), a patch left in before the start, and a session without a transcript each give the marked line they should.

The terms above hold unchanged, read with "the runner, the launcher and the readiness step" where they say "the runner and the launcher". In addition:

- If step 40 stops again, the answer is B again, and the step's own reason, now in the result file, is the finding.
- An answer A here shows three bodies on the in-game setup route with the session's change to the readiness step. It does not show that the step as it stands in the live folder passes. What that step should demand with three bodies is decided after this run, and nothing in the owner's build changes by this session.

## Third run: `threebody2c` (written December 10 before its run)

`threebody2b` gave outcome A with no line marked. On the owner's word the launcher part of the session patch and a narrower demand in the readiness step were then kept in the live folder (`../kept/three-bodies-in-the-launcher.patch`). `threebody2c` is the same session and the same reader through those kept files: `run-stage2c.cmd` is `run-stage2b.cmd` with the tag and with `../stage3/session-runner.patch` (the runner part of `session.patch`, unchanged) as the only patch. MEASURED in scratch copies with the stand-in before the run: runner exit 0 leaves the three files byte for byte as before; a change to the launcher or the runner during the session, and a patch left in before the start, each give the marked line.

The terms above hold unchanged. An answer A here shows three bodies on the in-game setup route as `Start Spectre Merged - Three Bodies.cmd` asks for it, driven by the test and not by a person's hands. Any other answer means that start command is not proven and is reported so.
