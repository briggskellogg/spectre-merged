# Unattended runs of the night of November 30 to December 1

The owner's word for the night, typed at about 22:50: "you have all night to fix everything". Read as on November 29:
tonight only, unattended runs as often as needed while their game is closed; a fix goes into their build only if it
recovers the game's own behaviour and passes terms written before its proving run; key bindings and settings untouched;
nothing forced over a foreground application.

Each run is entered here BEFORE it starts: its tag, what it is for, and either its terms or the words "look only"
(a run that decides nothing).

## nbase1 (look only)

- Build: the owner's, v65 with 36 setup steps, nothing applied.
- For: seeing what the owner saw tonight. Pictures of the dummy's death (a series of 64 pictures 250 ms apart begun
  just before `hitsetup`, so about 5 s of it show the body after the sixth shot) and four pictures per ability slot of
  the Soldier, Guardian and AreaControl kits (`follow-on`), the Splinter Grenade among them wherever it is carried.
- Decides nothing. `hitsetup` runs beside pictures here, so its PASS line is not judged. The kit lines are written
  down as they come.
- Stages: `script:mod/probe/frame-cap.js:cap-240:2,gate,script:mod/probe/screen-shot.js:series-64-250-kill,hitsetup,idle,script:mod/probe/screen-shot.js:follow-on,kitsthree,script:mod/probe/screen-shot.js:follow-off,script:mod/probe/screen-shot.js:state,leave`
  with `-IdleSeconds 6`. About 4 minutes. No sound capture (the game stays silent in the room).
- Result (23:03): 36 setup steps, gate arrived, feedback-1 PASS, kits Soldier 3/3, Guardian 2/3, AreaControl 3/3
  (AreaControl errors 1), 100 pictures, closed by the runner, settings restored (GameUserSettings.ini, Engine.ini).

## grenade1 (measurement; decides between two readings, adopts nothing)

- Build: the owner's, v65 with 36 setup steps, nothing applied. Probe `mod/probe/grenade-effects.js` (new).
- For: which reading of the missing Splinter Grenade burst holds. Terms 1 to 5 of
  `tools/pending/allnight/grenade/note.md` section 5, as written there before the run. Term 6 (sound) is NOT
  measured: the run is silent (no `-MasterVolume`, the two sound-capture stages left out), because it is night.
- Stages: the list of the note's section 5 without `script:mod/probe/sound-capture.js:start-a` and `...:stop`.
  Two range entries (measurement, then pictures only). About 7 minutes.

## switch1 (measurement; decides nothing)

- Build: the owner's, v65 with 36 setup steps, nothing applied. Probe `mod/probe/item-switch.js` (new, 13 tests).
- For: defining "break" by numbers. Eight switching patterns at 400, 200, 120, 80, 50, 30 and 16 ms; the 400 ms
  cases are the control. Usable when `setup` finds the five roles, the warm-up reaches every role, and every 400 ms
  case has the expected item in hand with a shot fired and the restore ok
  (`tools/pending/allnight/switch/notes.md` section 4, written before the run).
- Stages: as in that section (cap 240, kit AreaControl, the rifle, setup, run, state, collect, cases-1 to 4,
  rows-1 to 20, leave). About 9 minutes. No pictures.

## deathlook1 (measurement; decides nothing)

- Build: the owner's, v65 with 36 setup steps, nothing applied. Existing probes only.
- For: the pieces of the dummy's death not yet measured (`tools/pending/allnight/death/death-pieces.md` section 4):
  entry 1 the ordinary path, entry 2 a watched kill twice (montage names, mesh yaw), entry 3 eighty pictures 150 ms
  apart over a whole death. Silent: no `-MasterVolume` and no sound capture (night), so the death's sounds are not
  measured. `idle` is 14 s (`-IdleSeconds 14`) so that the picture series ends inside it.
- About 7 minutes.

## grenade2c and grenade2 (the proving pair for the explosion notices; terms written before the runs)

- What is proven: `tools/pending/allnight/grenade/explosion-notices-setup.patch`, which makes
  `mod/restore-local-explosion-notices.js` setup step 37 of v65 (the game's own `Client_OnExploded` once per
  explosion, and the projectile's own explosion cue through the game's own cue routine; both stand in for notices
  the server sent; `tools/pending/allnight/grenade/note.md` section 9).
- `grenade2c`: the owner's build as it is (36 steps), the stage list of the note's section 10. The control.
- `grenade2`: the same stage list with the patch applied by the block and taken out again by the block.
- Terms: the note's section 10, terms 1 to 9, by the letter, with three changes made here before the runs:
  - Term 8 compares with `grenade2c`'s own `kits (three)` line and its per-kit `errors` counts, not with nbase1's
    (nbase1 had another stage list before the walk).
  - Term 10 (added): every `gate result` line of `grenade2` reads "arrived; body swapped: True" wherever
    `grenade2c`'s does (the puck is a projectile of the same base class and gets the notice).
  - Term 9 (pictures) is judged by my own look tonight and named picture by picture in the record: a burst at the
    sub-grenades' places in the Splinter series where `grenade1` 031-054 had none. Whether it looks RIGHT stays the
    owner's to judge.
- Decision rule: the step goes into the owner's build only if terms 1 to 8 and 10 hold by the letter and term 9
  shows the burst. Otherwise the patch stays out. If `grenade2c` is unusable (a throw window without its
  projectiles), nothing is adopted on this pair.
- Silent, two range entries each, about 8 minutes each.

## grenade2c and grenade2, result (23:32 to 23:50)

Judged by the letter in `tools/pending/allnight/grenade/note.md` section 11. Sessions clean, control usable. Terms 1
to 8 and 10 hold; term 9 fails: no burst is drawn (pictures 030-053 of both). The notice part works: all 24
sub-grenades get `Client_OnExploded` once and are gone at 250 ms, where the control's bodies stay on the floor. The
cue is requested 8 times per throw without error and draws nothing. By the decision rule the patch stayed out.

## grenade3 (the second proving run for the explosion notices; terms written before the run)

- What changed: the cue is no longer requested through `ExecuteGameplayCueUsingAbilitySystem` (READ: in standalone
  that request ends at the missing replication proxy, `tools/LocalShotPresentation.h` 52) but delivered through the
  ability system's own multicast `OnInvokeGameplayCueExecuted_WithParams`, with an empty prediction key and the same
  parameters (note section 12). The notice part is unchanged. Same patch name, still 37 steps.
- `grenade3`: the stage list of `grenade2`, patch applied by the block and taken out by the block. Control:
  `grenade2c` (same list, unpatched, tonight).
- Terms: as for `grenade2` above (the note's section 10 with the three changes), with these differences written in
  section 12: the candidate's report shows `cue-delivered` 16 (report 9) and 8 (report 32) for the sub-grenades;
  the probe's `cue-execute` rows are 0, so term 4 is read from the report.
- Decision rule: as for `grenade2`. In addition the flash grenade's pictures and kit line must be as in the control
  (its own tag is now delivered too): a second flash or any error keeps the patch out.

## aimmatrix1 (measurement; decides nothing)

- Build: the owner's, v65 with 36 setup steps, nothing applied. Probe `mod/probe/aim-matrix.js` (new, 16 tests),
  reader `tools/pending/allnight/aim/read-aim-matrix.py` (8 tests).
- For: the situations in which the owner aims and no scripted test did (while moving, with sprint held, just after
  a switch or a new weapon, short taps, a release in the middle of the aim-in, after a shot, during a reload, in the
  air), with the button, the weapon's own aim fraction, the drawn sight's fraction and the presentation history's
  counter per frame. Usable by the rule of `tools/pending/allnight/aim/notes.md` section 5 ("Usable when").
- Stages: `tools/pending/allnight/aim/aimmatrix1-stages.txt`. Cap 240, silent, no pictures, about 8.5 minutes.

## switch1, result (23:17 to 23:26)

Usable (7 of 8 control cases hold; the eighth and one other were a flaw of the probe's settle rule, since fixed).
No break in any of the 56 cases down to 16 ms (`tools/pending/allnight/switch/notes.md` section 6). The session
pressed the weapon keys' actions; it never sent the wheel's `NextWeapon`.

## switch2 (measurement; decides nothing)

- Build: the owner's, v65 with 36 setup steps, nothing applied. Probe `mod/probe/item-switch.js`, word `run2`
  (16 tests).
- For: the ways the owner switches that `switch1` did not send. READ from their key file (read only): `NextWeapon`
  on MouseScrollDown, the equipment on E, X and C. Wheel notches (press and release inside one frame) in bursts,
  the Soldier kit's three equipment actions in quick alternation, and switching while moving, firing and reloading.
- Usable by the rule of notes section 7 (among others: `wheel-2-p` at 400 ms must move off the rifle; if it does
  not, the wheel family measured nothing and is not read as "no break").
- Stages: notes section 7. About 9 minutes. Silent, no pictures.
