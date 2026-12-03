# The block of December 2: four unattended sessions

Entered here BEFORE anything runs. Nothing starts without the player's word for this block; the game must be closed;
the runner refuses over a full-screen application and is never forced. The block file is `run-block.cmd` beside this
note (written by `make_block.py`; the commands for `switch3`, `grenade4c` and `grenade4` are taken from the notes that
prepared them). Its log is `logs/block-1202.txt`. About 40 minutes in all. Silent (no sound capture, no volume set).

Build in every session: the player's, v65 with 36 setup steps, as committed. Only `grenade4` runs with a setup patch,
which the block applies just before that session and takes out directly after it.

The runner has one new stage for this block, `aimtraceonly` (`tools/pending/allnight/aim/runner-aimtraceonly.patch`,
applied to the runner on December 2 and committed with this note; the runner's offline dry run reads "0 problem(s)"
with it). It sends the bridge's existing `aimtrace 2000` and keeps the file; it changes no other stage. The runner
is a test tool; the player's build does not load it.

## aimmove1 (look only: it decides nothing and changes nothing)

- For: run `aimmatrix1` (December 1) showed the drawn sight at 0 on every aim made while moving, jumping or
  sprinting, with the weapon's own aim complete in 204 to 226 ms (`tools/pending/allnight/aim/notes.md` section 10).
  That run did not record the presentation history's counter, and took no picture. This run repeats the pistol's
  `stand`, `move`, `sprint`, `air`, `stand` sets with the bridge's trace beside each set (nine traces of 2,000
  rendered frames), then enters the range a second time and takes 64 pictures 400 ms apart over one `move` set.
- Stages: `runs.json` beside this note, entry `aimmove1`; `-IdleSeconds 5`; cap 240. About 6 minutes.
- Usable when: 36 setup steps in both range entries; every `run-...` reply has `"started":true`; every first collect
  page has `why` `duration`; both `stand` sets read as in `aimmatrix1` (delay at most 12 ms, in 196 to 212, s-first at
  most 45, out 166 to 184, no flag); every `aimtraceonly` line names a saved trace; closed by the runner; saved
  settings restored; no crash folder newer than the block's start.
- What it can show, written before it runs (reader `tools/pending/allnight/aim/read-aim-matrix.py aimmove1` for the
  probe's rows, `tools/pending/allnight/aim/trace-stalls.py logs/aim-trace-aimmove1-<n>.tsv` for the traces):
  - (a) In the traces beside `move`, `sprint` and `air`: `historyApplied` more than one frame behind
    `simulationFrame` over several rows in a row while `holderProgress` moves and `copyProgress` stays where it was.
    Then the stall of the player's own recordings (`aim-trace-player-2.tsv` rows 177-422 and 957-1121) is set off by
    the body's movement, and the next step is the read of the history's error text
    (`tools/pending/allnight/aim/frozen-sight.md` sections 7 and 10.5), which needs a staged bridge build.
  - (b) `historyApplied` = `simulationFrame` - 1 on every row of those traces while `copyProgress` stays 0 and
    `holderProgress` moves. Then the lookup runs and the view state's copy is not filled for another reason; the
    next trace needs the columns of notes section 6, and the player's own stall is a second fault.
  - (c) The traces beside the two `stand` sets: no stall while `holderProgress` moves (the control).
  - (d) If the `move`, `sprint` and `air` trials are NOT flagged LATE this time, `aimmatrix1` is not repeated and
    the traces say nothing about that fault; written down as such.
  - (e) The pictures (`logs/shot-aimmove1-*`): on the pictures taken while a `move` trial's rows have the weapon's
    own progress at 1, whether the weapon is drawn raised to the eye or at the hip. Named picture by picture. A
    picture costs a frame of about 44 ms, so entry 2's rows are not read for timing.

## switch3 (look only: it decides nothing and changes nothing)

- For: the player's "if i switch between items fast enough they break". Runs `switch1` and `switch2` found no break in
  56 and 102 cases, all standing still; the family that switches while moving stopped at its first case through a
  fault of the probe's guard, since repaired (`tools/pending/allnight/switch/notes.md` sections 8 and 9). This run
  sends 36 cases: switching while moving, with Fire held, during a reload; the equipment keys in quick alternation;
  wheel notches while moving.
- Stages, usability rule (eight points) and the definition of a break: notes section 9, by the letter. About 8 minutes.

## grenade4c and grenade4 (the proving pair for the notice-only step; terms written before the runs)

- What is proven: `tools/pending/allnight/grenade/explosion-notice-only-setup.patch`, which makes
  `mod/restore-local-explosion-notice-only.js` setup step 37 of v65: the game's own `Client_OnExploded` once per
  exploded ability projectile, a stand-in for a notice the dedicated server sent. Without it, exploded sub-grenades
  of the Splinter Grenade stay drawn on the floor (runs `grenade1`, `grenade2c`). It does NOT bring the burst: that is
  a cue the server delivered, a separate repair (`tools/pending/allnight/grenade/note.md` section 14).
- `grenade4c`: the player's build as it is, the control. `grenade4`: the same stage list with the patch applied by the
  block and taken out by the block.
- Terms: note section 15.3, terms 1, 2, 3, 3b, 6, 7, 8, 10 and 11, by the letter, expected numbers from `grenade4c`.
  Term 11 (pictures) is judged by a look, named picture by picture.
- Decision rule: the step is PROPOSED to the player for their build only if terms 1, 2, 3, 3b, 6, 7, 8 and 10 hold by
  the letter and term 11 shows the exploded bodies gone where the control's stay. It goes in only on their word.
  Otherwise the patch stays out. If `grenade4c` is unusable (a throw window without its projectiles), nothing is
  proposed on this pair. If a term fails only because the term was wrongly written and the control proves it, the
  patch stays out, the controls are shown, and the player decides.
- About 8 minutes each, two range entries each, pictures only in the second.

## Not in this block, and why

- The Splinter's burst: the second reader asks for one census run with the earlier cue candidate before any bridge
  change (`grenade/note.md` 14.7 step 1). That candidate's earlier form has to be restored as a file with its test
  first; not done yet.
- The death's direction: both kills of `deathlook1` were shots from the dummy's front, so a kill from its side or
  back is needed to tell a constant direction from a computed one; no stage places the shooter yet
  (`death/death-pieces.md` section 6).
- Sprint at 240 frames a second: waits for what `aimmove1` shows, because the movement state's interpolation is the
  common suspect (`aim/frozen-sight.md` 10.4; `tools/pending/sprint/run-timeslice1.md`).
