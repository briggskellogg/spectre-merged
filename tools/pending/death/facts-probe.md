# The dummy's death: a facts probe and a picture series

File-only, 2026-11-29. Nothing was launched. Written in the project: `mod/probe/death-facts.js`,
`mod/probe/death-pictures.js`, `tools/test-death-facts.cjs`, `tools/test-death-pictures.cjs`, this file. Nothing
existing was changed. Scratch (session scratchpad, `death-kill/`): `breaks.py` and `breaks-output.txt` (the
deliberate breaks), `read65b.py` (a reader of the death65b watch file), `size.cjs`.

Labels: READ (file and line, or image offset), MEASURED (a number in a named log), INFERRED (with its basis).

## 1. `mod/probe/death-facts.js`

Built in the manner of `mod/probe/sprint-facts.js`. It only reads: no listener, no input, no write. The test's
proxies record every property write on every stand-in object, and the record is empty.

- Words: `start`; `collect` (the next page) and `collect-<n>`; `stop`; anything else gives the overview. The
  first collect ends the sampling, so every page is cut from one fixed record. Each reply stays under 40,000
  characters: rows are cut at 36,000 including the overview.
- Sampling: every 16 ms. It ends at the first of these:
  - 30 s;
  - 6,000 rows;
  - the range left;
  - **2,500 ms after the first kill it sees**. A kill is a dummy's `hp` going from above 0 to 0 or below.
- Dummies: every `ASpectrePlayerPawn` whose name matches `/ShootingRange_Dummy/`. They are found at start and
  every 200 ms. Each pawn keeps the index it was first seen with (up to 8 pawns), so the dying dummy and the next
  one are both followed. A pawn that drops out of the scan gets one row with `in-scan` 0 and is not read again.
  The death65b watch logged "Calling Function ... on invalid object" for a pawn that was gone (MEASURED,
  `errors` of `logs/feel-death65b-script-2-hit-reaction-watch-collect.json`).
- Rows: a row is kept per dummy when any cell other than `ms` and `frame` changed, or when 100 ms have passed.
  With 16 ms sampling the 100 ms becomes 112 ms.
- Reads: each cell is read on its own. A read that throws leaves `error: <60 characters>`. An error whose own
  text throws leaves `error: error without readable text`. Nothing can throw out of the timer.
- Cost: `sample-ms-max` and `sample-ms-total` in `report.counters` give the probe's own cost.

Columns, and where each name comes from:

| column | read | source of the name |
|---|---|---|
| ms, frame, dummy, in-scan | own clock; `LibSystem.GetFrameCount()`; index; scan | frame as hit-reaction-watch.js 125, so rows line up with the watch's rows |
| pawn-dead | `pawn.IsDead()` | READ bundle 11793 |
| avatar-dead | `pawn.AvatarState.IsDead()` | MEASURED: a member of the avatar state in `logs/dummy-death-contract-v43a.txt` line 4 |
| dead-flag | `pawn.bIsDead` | READ mod/restore-local-dummy-lifecycle.js 17; MEASURED as a member in v43a |
| hp | `AvatarState.getHealth()` | READ hit-reaction-watch.js 206; MEASURED in its files |
| local-role, remote-role | `GetLocalRole()`, `GetRemoteRole()` | READ bundle 23560, 74706 |
| physics | `mesh.IsAnySimulatingPhysics()` | READ watch 203; MEASURED (0 to 1 in death65b) |
| collision-profile | `mesh.GetCollisionProfileName()` | READ bundle 71781 (on a component) |
| mesh-yaw | `mesh.RelativeRotation.Yaw` | READ bundle 82452 (a component's RelativeRotation) |
| mesh-visible, actor-hidden | `mesh.IsVisible()`, `pawn.bHidden` | READ watch 205 |
| anim-class | index into `anim-classes` | `GetAnimInstance()`, READ bundle 42353 |
| any-montage, montage, montage-at | `IsAnyMontagePlaying`, `GetCurrentActiveMontage` (index into `montages`), `Montage_GetPosition` | READ watch 198-202; MEASURED in its files |
| montage-playing | `Montage_IsPlaying(m)` | READ bundle 78628 |
| montage-rate, montage-weight | `Montage_GetPlayRate(m)`, `Montage_GetBlendingWeight(m)` | **not in the bundle or the dumps**: engine 4.27 names, unverified |
| tick-option | `mesh.VisibilityBasedAnimTickOption` | its enum `EVisibilityBasedAnimTickOption` is in logs/range-objects.tsv line 9068 (READ); the property name is unverified |
| pause-anims, no-skeleton-update, update-rate-opt, rendered-flag | `bPauseAnims`, `bNoSkeletonUpdate`, `bEnableUpdateRateOptimizations`, `bRecentlyRendered` | **unverified** engine names |
| recently-rendered | `mesh.WasRecentlyRendered(0.2)` | **unverified** engine name |
| head-x/y/z, pelvis-x/y/z | `LibMath.InverseTransformLocation(pawn.GetTransform(), mesh.GetSocketLocation(bone))`, rounded to 0.1 cm; bones by watch 153's patterns | as hit-reaction-watch.js 192 |
| extra-<n> | the named EXTRA_NAMES entries | see below |

Notes on the names:
- "Unverified" means the bundle uses none of these names, and the reflected dumps hold hashed names only, so
  their presence cannot be checked in the files. READ: `logs/range-properties.tsv` names are of the form
  `^AA...`, and the image holds no plain-text copy of `Montage_GetPosition`, a name MEASURED to work.
- `once.name-kinds` records, per object, what each name gives on the first dummy: `function`, `number`,
  `boolean`, `object` or `undefined`.
- `once.names-not-found` lists the names that give nothing.
- `once.anim-members` lists the anim instance's own member names that match
  death/inactiv/update/montage/slot/weight/tick/pause/visib.

**EXTRA_NAMES.** `tools/pending/death/statue-and-flinch.md` did not exist when this was finished (checked at the
end). So the list at the top of the probe has three entries with an empty name:
- `mesh+0x100a` on `mesh`;
- `pawn+0x4f0` on `pawn`;
- `anim+0x600` on `anim`.

How to fill them:
- The second reader fills `name` with the reflected property name.
- Each named entry becomes a column `extra-<n>` and is listed in `once.extra-names` with its `value-kind`.
- Unnamed entries show as `is-named` 0 and are not read.
- The list sits inside the function. A top-level `const` fails on the second send into one script context
  (found by the test).

Labels are hyphenated. Plain names appear only where they are looked up, never as output keys. The engine
rewrites reflected names in script text, string literals included (FIRST-PRINCIPLES.md 272).

Open points of the probe (INFERRED):
- At 16 ms it will most likely miss the 3 ms quarter turn (MEASURED in death65b at +39 and back at +42).
- `kill-ms` is the first sample with `hp` at or below 0, so it can be up to 16 ms after the kill hit.
- After the respawn, dummy 0's `hp` and `avatar-dead` are the new pawn's. The avatar is reused across respawns:
  READ, the comment in mod/restore-local-dummy-lifecycle.js 26-27, which is not a measurement.
- `anim-members` may come back with hashed names. MEASURED: the watch's error text shows a function as
  `^AAYEdowdaejEN2NoM4y+SzVX2`.

**A further candidate for the statue, from the bundle (READ bundle 42353-42355).** The game calls
`USpectreCharacterAnimInstance3P.Cast(pawn.Mesh.GetAnimInstance()).ClearInactivityTimer("Redeploy")` when a
pawn is redeployed.
- So the 3P anim instance has an inactivity timer. That it can stop the pose of an uncontrolled body is INFERRED
  from the name only.
- The bundle has no reader of it.
- The probe does not call it, since calling it would be a write. `anim-members` may show a member for it.

## 2. Tests and breaks

- `tools/test-death-facts.cjs`: 9 tests, all pass. They cover the words, Aux, standalone only, the sampling and
  the 112 ms keep, a non-kill hit and then the kill, the death as death65b measured it, a second dummy and the
  first leaving the scan, throwing reads, an error without text, a throwing scan, the 30 s cap, paging under
  40,000, stop, the range left, and EXTRA_NAMES.
- `tools/test-death-pictures.cjs`: 5 tests, all pass.
- Breaks, with `DEATH_FACTS=<copy>` (`breaks.py`, output in `breaks-output.txt`): **16 of 16 caught**. They were:
  - 50 ms sampling;
  - no 100 ms row;
  - no stop after the kill;
  - an unguarded read;
  - only one dummy;
  - pages too long;
  - the first collect not ending the sampling;
  - two writes into the game (`ClearInactivityTimer`; setting `bPauseAnims`);
  - a 60 s cap;
  - stop leaving the global;
  - a gone pawn still read;
  - an error whose text throws escaping;
  - a kill at any health change;
  - the frame compared;
  - error cells not cut.
- Breaks of the picture probe (`DEATH_PICTURES`): 5 of 5 caught. They were:
  - a picture before the kill;
  - the wrong times;
  - 16 ms checks after the kill;
  - a failing command escaping;
  - no 60 s limit.
- On stand-ins, a 13.5 s run gives 268 rows on one page of 32,337 characters (`size.cjs`). Real rows are wider,
  so expect one to three pages.

## 3. How death1, death2 and death65b were staged (READ FIRST-PRINCIPLES.md 1108-1220; logs/hands-off-death65b.txt)

- `death1`: pictures came from `screen-shot.js:follow-on`. In follow mode, `mod/probe/feel-probe-start.js` 127
  asks for a picture at +60 and +200 ms after every `Fire`, so 12 pictures sat beside the shots. The first entry
  fired five shots, so its control kill was lost.
- MEASURED in `logs/feel-death1-script-6-screen-shot-follow-off.json`: one +60/+200 pair was asked 1 ms apart
  (`1795947480609`, `...610`). So a picture request can slip by 140 ms or more.
- `death2` had no pictures, and both kills were made.
- `death65` lost a first-entry shot under the bone watch.
- `death65b` put the watched kill into the second entry (`...,leave,reenter,gate,deathstatus,
  script:...hit-reaction-watch.js:start:6,hitsetup,...collect,...collect,...stop,deathstatus,overlapcensus,leave`).
  All its terms held.
- The lessons:
  - a watched kill goes into the second entry;
  - no pictures beside a judged kill.

Timings in death65b (MEASURED, log and watch file):
- the watch started at 05:37:30.88 and `hitsetup` at 05:37:36.88;
- the kill hit came at watch ms 13,461 (05:37:44.34);
- the next stage came at 05:37:47.94, 3.6 s after the kill;
- the watch's frame rate was 4,499 frames in 17,998 ms.

The death itself, from the kill hit:
- Forward01 montage from +39 ms (position 0 to 0.528 by +554) with head (-3.2, -2.9, 68.1) unchanged;
- physics 1 from +613;
- head z -47.8 and pelvis z -68.1 at +1492;
- the new dummy at +1497.

death2: montage Forward05, physics from +755, new dummy at +1497.

## 4. Proposed run `deathfacts1` (v65 as it stands; not run)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathfacts1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,deathstatus,overlapcensus,leave

How the stages fit together:
- No `-BuildVersion`: the shortcut's build. `killfeed2` ran this way and logged "(NativeLocal, v65): 34 setup
  steps" (MEASURED, logs/hands-off-killfeed2.txt line 11).
- Script stages: 1 is the facts start, 2 the watch start, 3 and 4 the watch collects, 5 the watch stop, 6 to 9
  the facts pages, 10 the facts stop.
- Status files: 1 after the first gate, 2 after the first kill, 3 after the second gate, 4 after the watched
  kill.
- The facts probe starts about 14 s before the kill, so it is inside its 30 s. It stops itself 2.5 s after the
  kill, before `hitsetup` ends (about 3.6 s, as in death65b).

**Why the facts probe and the watch should not disturb each other (INFERRED, checked by terms 2 and 3):**
- The facts probe writes nothing and adds no listener. The watch's listeners (DidDamage, EventReceived,
  OnTakeAnyDamage) are not read by the facts probe.
- They use different globals (`deathFacts`; `hitReactionWatch`, `hitReactionFrom`). Each script takes and clears
  the stage word itself.
- What they share is the game thread. The facts probe adds about 33 reads per dummy every 16 ms, against the
  watch's per-frame bone reads. Whether that costs the shooting a shot is not known: the lost shots were in
  first entries only (MEASURED, three runs). So term 0 decides, and term 3 compares the watch's frame rate with
  death65b's.

Terms. They are read from `logs/hands-off-deathfacts1.txt`, `logs/feel-deathfacts1-script-<n>-<file>-<word>.json`
and the death status files.

0. Both kills are made: "feedback-1" and "feedback-2" PASS with "rounds 12 -> 6". `script-3-hit-reaction-watch-collect`
   has six hits on the dummy, one with `kill` true. Otherwise the run is repeated, not judged.
1. The log has:
   - "session deathfacts1 starting";
   - "(NativeLocal, v65): 34 setup steps ran in-game";
   - "reenter: second range entry completed its in-game setup";
   - "game still running 30 s after leaving the range" twice;
   - "completed with the game still running".
   Nothing ENDED and there is no new crash folder.
2. The facts probe ran whole:
   - `script-1-death-facts-start` has `started` true and one entry in `dummies-seen`.
   - In `script-6-death-facts-collect` `overview.report`:
     - `why` "after the kill";
     - `kill-ms` a number and `kill-dummy` 0;
     - `sample-errors` 0, `scan-errors` 0, `rows-dropped` 0;
     - `samples` at least 0.8 × `ended`/16;
     - `sample-ms-max` below 16.
   - `overview.dummies-seen` has exactly 2 entries. The second has `seen-ms` 1,300 to 1,800 ms after `kill-ms`
     (death65b +1497). The pages 6 to 9 together hold `total` rows.
3. The watch is undisturbed:
   - in `script-3`, `frames`/`ended-ms` is 0.20 or more (death65b 0.25);
   - the kill hit has a montage other than the weapon-draw one at the hit or started 0 to 600 ms after it
     (death65b: 39 ms);
   - `pawns` has 2 entries, the second 1,000 to 3,000 ms after the kill hit.
4. The routine ran for the watched kill, status 4:
   - `remembered` 1, `passed-inside` 1, `calls` 1, `routine-calls` 1, `routine-rang` 1;
   - `dropped` 0, `pending` 0;
   - a call line "the death routine ran and made the event call".
5. Both census lines read "0 (must be 0: holds)". `script-10-death-facts-stop` has `removed` true.
6. Control against death65b. In the facts rows of dummy 0, timed from `kill-ms`:
   - a death montage (a `montages` name containing "Death") appears 0 to 100 ms after it;
   - it is in 20 or more consecutive dummy-0 rows, with `montage-at` rising in each (death65b: 0 to 0.528 over
     515 ms);
   - `physics` goes from 0 to 1 between 450 and 900 ms after (death65b +613, death2 +755) and stays 1 in every
     later dummy-0 row with `in-scan` 1.
   If this does not hold, the facts below are reported, not read as an answer.
7. What the run measures. These are not pass or fail, but each must be stated from the rows:
   - (a) **Does the pose move under the death montage?** "Yes" if, in 3 or more consecutive death-montage rows of
     dummy 0, `head-z` or `pelvis-z` differs from the previous row by more than 0.5 cm. "No" if every such row is
     within 0.5 cm of the last pre-kill row (death65b: 68.1 and 5.5 throughout).
   - (b) For each of these columns, state its value in the last pre-kill row, in the death-montage rows, in the
     ragdoll rows, and in dummy 1's weapon-draw rows: `pawn-dead`, `avatar-dead`, `dead-flag`, `local-role`,
     `remote-role`, `collision-profile`, `mesh-yaw`, `anim-class`, `montage-playing`, `montage-rate`,
     `montage-weight`, `tick-option`, `pause-anims`, `no-skeleton-update`, `update-rate-opt`,
     `recently-rendered`, `rendered-flag` and every `extra-<n>`.
   - (c) For dummy 1, (a)'s test applied to its weapon-draw rows. It is expected to move: death2 head z 80.3 to
     69.3 under that montage (MEASURED, ragdoll.md "Second reading").
   - (d) Any column of (b) whose value in dummy 0's montage rows differs from dummy 1's draw rows is a candidate
     for the frozen pose. If none differs, the cause is not among the facts read, and that is the finding.
   - (e) `once.names-not-found` and `once.anim-members` are given as they are.

## 5. Proposed run `deathpics1` (separate; not run)

`mod/probe/screen-shot.js` as it is cannot take the seven pictures:
- its `series-` starts when its stage is sent, and the stage after `hitsetup` comes about 3.6 s after the kill
  (MEASURED above);
- `follow-on` gives only +60 and +200 ms after every shot, which puts pictures beside all six shots (READ
  feel-probe-start.js 127).

So `mod/probe/death-pictures.js` was built (section 1's manner, test in section 2):
- it reads the dummies' health every 16 ms;
- at the first kill it checks every frame;
- it asks `shot showui` (the command and call of screen-shot.js 60) at 100, 300, 500, 650, 800, 1000 and 1300 ms
  after the kill sample;
- per picture it records `planned-ms`, `taken-ms`, `frame`, `physics`, `montage` and `montage-at`.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathpics1 -Stages gate,deathstatus,hitsetup,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/probe/death-pictures.js:start:6,hitsetup,script:mod/probe/death-pictures.js:state,script:mod/probe/death-pictures.js:stop,deathstatus,overlapcensus,leave

How the stages fit together:
- The pictures start after the sixth (killing) shot, so they cannot cost the shooting a shot.
- No other probe and no other picture is in the run.
- The kill is not judged here. The facts belong to `deathfacts1`.

Terms:

0. Both kills are made: feedback-1 and feedback-2 PASS with "rounds 12 -> 6". Otherwise the run is repeated.
1. The session lines are as in deathfacts1 term 1, with `deathpics1`.
2. In `script-2-death-pictures-state`, `record`:
   - `why` "pictures taken" and `failed` 0;
   - 7 `pictures` with `planned-ms` 100, 300, 500, 650, 800, 1000 and 1300, each `asked` 1;
   - `kill-ms` a number.
   The log says "pictures: 7 moved to logs as shot-deathpics1-001 to shot-deathpics1-007". The n-th file is the
   n-th entry.
3. Timing:
   - every `taken-ms` is at or after its `planned-ms`;
   - a picture with `taken-ms` more than 50 ms late is named as slipped;
   - two pictures with the same `frame` are named as one moment.
   This is not a failure, but it says what each picture shows.
4. Agreement with death65b as control, reported:
   - `physics` 0 in the 100, 300 and 500 ms pictures, and 1 from 800 ms on;
   - at 650 ms, 1 if the montage ended as in death65b (+613) or 0 as in death2 (+755);
   - a death montage named in the 100 to 500 ms pictures, `montage` "none" from 800 ms on.
5. Status 4 shows the routine ran for this kill (as deathfacts1 term 4). Both census lines are 0, and stop has
   `removed` true.

The pictures themselves are for the player's eyes. Section 3 of ragdoll.md predicts from the measurements: a
standing body at 100 to 500 ms, then a limp fall, mostly down by 1,000 to 1,300 ms. That is not judged.

## 6. Open issues

- Seven names are unverified in this build (section 1). The probe reports them, it does not assume them.
- EXTRA_NAMES is not filled: statue-and-flinch.md was absent at the end.
- The 3 ms turn will most likely not be seen at 16 ms.
- Whether two probes in one entry cost a shot is unmeasured (deathfacts1 term 0 decides). If it does, the facts
  probe can run alone in a repeat.
- Picture requests can slip by 140 ms or more under load (death1, MEASURED). The record gives the true times.
- The inactivity timer of the 3P anim instance is a name only (bundle 42355).
- Neither probe has run in the game.

## Second reading (2026-11-29, file-only)

A second reader went through mod/probe/death-facts.js and tools/test-death-facts.cjs line by line. Nothing was launched.
Only those two files were changed (plus this section). `node --test tools/test-death-facts.cjs`: **13 tests, 13 pass**
(was 9). Each of the two faults below, put back alone in a scratch copy (`death-kill/r2-broken1.js`, `r2-broken2.js`,
run through DEATH_FACTS=), fails exactly its new test(s). `tools/test-death-pictures.cjs`: 5 pass, unchanged.

Confirmed:
- **It only reads.** Every call is a getter or a BlueprintPure-style read; `describe` evaluates `typeof o[name]` only;
  `Object.getOwnPropertyNames` invokes no getter. The test's write-recording proxies stay empty.
- **The word** is cleared right after the Aux return. The runner sets it only where GWorld exists (runner 313), as in
  hit-reaction-watch.js 64-65.
- **stop** always ends the timer: `dispose` is the only place `active` goes false, and it clears the interval.
- **Names.** Every member name is used by another mod script that has run, or by the bundle, except the ones listed in
  this note: GetRemoteRole and GetCollisionProfileName (bundle, once each), IsDead (bundle 11793), and the engine names
  Montage_GetPlayRate, Montage_GetBlendingWeight, VisibilityBasedAnimTickOption, bPauseAnims, bNoSkeletonUpdate,
  bEnableUpdateRateOptimizations, WasRecentlyRendered, bRecentlyRendered, plus the three new ones below.
  - Those engine names are in neither the bundle nor any dump (bundle grep: only Montage_IsPlaying, _Play,
    _JumpToSection, _SetPlayRate and _SetPosition). They stay unverified.
  - Montage_GetBlendingWeight is, as far as this reader recalls the UE 4.27 headers, a C++ member that is not
    BlueprintCallable. That recollection is unverified; the cell then answers 'error: ... not a function', which is
    harmless.
  - Labels are hyphenated; plain lower-case keys follow the other probes.

Faults fixed:
1. **The once-reading was re-taken for every new dummy.** `if(!once.names)` tested a key that nothing sets, so dummy
   1's lookups overwrote dummy 0's. Now `once['name-kinds']`.
   Test: "fault 1 (second reading): the once-reading is taken from the first dummy only".
2. **A throwing range check kept the timer forever.** `live()` (GetPlayerController, GetNetMode) runs before `take()`,
   and the time cap lives only in `take()`. A throw there went to `fail('tick')` on every tick, with no cap and no stop.
   Now the catch counts `tick-errors`, ends at the 30 s cap, or ends after 10 failed checks ('the range check failed').
   Tests: "fault 2" and "fault 2b".

Added:
- **EXTRA_NAMES filled from statue-and-flinch.md and the dump:**
  - pawn+0x4f0 = `^AAoEXWwBcueLVmGTOzcmaBHTm` (range-properties.tsv 323);
  - actor+0x6c bit 0x20 = `^AAsCwiDbloVleHLrJWqIfjq9H` (line 32).
  - mesh+0x100a and anim+0x600 have no name in any dump and stay unnamed.
  - Reading by hashed key follows configure-native-local.js 22, which writes one.
  - Columns extra-0 and extra-1.
- **Three columns the statue reader asked for:** `fixed-tick-auth` (HasFixedTickAuthority; bundle and
  configure-native-local.js 18), `mesh-tick-on` (IsComponentTickEnabled, an engine name) and `anim-rate-scale`
  (GlobalAnimRateScale, an engine name). Test: "the new columns".

Stage list corrected (now in tools/pending/block-1129/runs.json, deathfacts1):
- **Six facts collects in place of four.** A scratch simulation of a death65b-like run with four missing functions
  (`death-kill/r2-pages.cjs`) gave 269 rows in 3 pages of about 36,500 characters. Four collects left one page of margin;
  six leave three.
- **Script numbers:** 1 facts start, 2 watch start, 3 and 4 watch collect, 5 watch stop, 6 to 11 facts collect,
  12 facts stop.
- The terms are renumbered to match, with tick-errors 0 and the new columns added to term 7, and a term 8 for
  pawn+0x4f0.
- deathpics1 is unchanged.

Not fixed (not in the two files allowed):
- **mod/probe/death-pictures.js** has the same shape as fault 2. Its tick calls GetPlayerController inside the try
  (line 75), and its 60 s limit is checked after that call (line 79). A throwing call would leave the 16 ms timer running
  for the rest of the range entry; 'stop' still clears it.
- Still open: 16 ms sampling will likely miss the 3 ms turn at +39 ms; the probes have never run.
