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
