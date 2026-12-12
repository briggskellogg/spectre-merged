# Three bodies, stage 12: the key step's pull-out in the three-body start (session threebody12)

Written before any run. The run is judged by the letter of these terms; nothing here is changed after a run to make a
reading pass. Nothing has been launched for this stage.

Second round (2026-12-11, before any run; the lead's F1 to F6): the watcher reads at every engine frame which paint the
puck in the hand carries and which it should carry (two columns; criterion c7 and letter P; the PAINT line); a4 holds in
three named outcomes; each body and entry has a second baseline, a later take-out, and c3 holds against either; the
patched launcher's paint guard of stage 11 is back. The sections below are written for the second round.

## Why

The owner's words (2026-12-11): "lets focus on the painted pucks first and make sure there is the animation of pulling
out the puck when you switch puck colors like you are pulling out a different puck".

threebody11 (MEASURED, `logs/threebody11-readings.txt`, ANSWER cancel, reader exit 1): the mode `holster` of the
candidate `mod/candidate/three-body-puck-key-2.js` did nothing (every replay stalled after a second); the mode `cancel`
met c1, c2, c3, c5 and c6 in the first body (replays of 138 and 185 ms; the pistol in hand from 112 to 160 ms after the
press in the first trial, 48 ms, on the way). Stage 12 puts the candidate in the place of version 1 of the key step in
the three-body start's own setup, in its new default mode `cancel`, and measures whether the start then gives the
pull-out at every press, in both bodies, at both range entries, with the throw still working, and what two presses in a
row do. It also tries, last and apart, an eighth mode `cancel-early` that asks the game to take the puck out again at
the first look that sees the cancel (the candidate's own description), to learn whether the pistol's moment goes.

## What is run

One unattended session, tag `threebody12`, by `run-stage12.cmd` here (made by `make_stage12_cmd.py` here from
`../stage11/run-stage11.cmd`; every guard of the stage 11 command kept). Stage 10's route: the staged test build v81,
the launcher's in-game setup with the travel word, two range entries, 44 setup steps.

The files it uses as they will be at the go-ahead (made by another author in parallel with this session's files):
- the candidate key step `mod/candidate/three-body-puck-key-2.js`, version 3: seven modes of version 2 and
  `cancel-early`; with no word it installs in its default mode `cancel`; its install reply carries
  `"check":"three-body-puck-key:3:<mode>:installed"` when, and only when, it installed in that mode; the word
  `key-state` reads its state (and the version installed in this world) without installing;
- the watcher probe `mod/probe/three-body-pullout.js`, version 3: as version 2 (W1 of stage 11: a row at each change,
  the montage position in steps of 0.05 s, the equip progress in steps of 0.1), with up to three presses a recording:
  `start-<label>-<ms>-press-<at>[-<at2>[-<at3>]]`, the times strictly rising, each press held 80 ms and over before the
  next; with two or three presses asked its replies carry `presses`: one object per press with `at`, `state`,
  `down-ms`, `down-frame`, `up-ms`, `up-frame`, `refused`; the single-press fields describe the first press (with one
  press the replies are version 2's but for the version number, and carry no `presses`). Second round (F1; still
  version 3, it has never run): two more columns at the end of every row, `paint-pic` and `paint-want` (called pic and
  want below), each two letters, first the top half's picture (`Base Color + Linework`), then the light in the middle
  (`Emissive Color` on the top half, the light of the paint step's mode `emissive-top`): `a`, `b`, `o` for alpha's,
  beta's, omega's paint, `g` the game's own, `?` cannot be told, `!` the read threw (pic only); `-` when the item in hand
  is not the puck (then no material and no paint step is touched); `??` when the hand cannot be read. pic is read back
  from the slot's material in the game (reads only; how, and what it cannot tell, in the watcher's head comment); want
  is the next body (the row's `next-index`) as the paint step decides it, `??` when the paint step is missing or not
  active or the next body is not another body. A read of pic that threw is counted in `errors-by-column` for
  `paint-pic`, its first text in the summary's `pic-reads` (present only when the paint step's report was read or a read
  threw). The other 26 columns, the press logic and every reply's keys are as before (the offline test compares them
  with version 3 before F1 byte for byte on the same stand-in run).

### The launcher change (the session patch, for this session only)

`session.patch` here is `../stage3/session-runner.patch` (the runner) followed by `launcher-key.patch` here (made by
`make_launcher_patch.py` here against the live launcher as it is, which holds stage 10's paint change). The launcher
change is one line of the three-body setup list and comment lines above it: the key step line

    @('mod/three-body-puck-key.js', "${q}installed${q}:true")

becomes

    @('mod/candidate/three-body-puck-key-2.js', "${q}check${q}:${q}three-body-puck-key:3:cancel:installed${q}")

so the setup's bridge looks for the text `"check":"three-body-puck-key:3:cancel:installed"` in the step's reply, and
retries until it finds it. Nothing else of the launcher changes: the colours step, the small step and the paint step
follow as in stage 10; 44 setup steps of 48 (the offline test `tools/test-three-body-launcher-key.ps1` proves the
function's logic in scratch project folders; it proves nothing about the game).

The command's launcher guards (all read only):
- before the session the live launcher names the paint step and the small step, and does not name
  `three-body-puck-key-2`; else nothing starts. It still puts version 1 and the colours step into the list (kept from
  stage 11).
- once the patch is in, the patched launcher names the paint step and the small step (stage 11's guard, put back in the
  second round, F6), names `three-body-puck-key-2` and the check text, and no longer names version 1; else the patch
  comes out and nothing starts.
- after the session the live launcher does not name `three-body-puck-key-2` and still names the paint step and the
  small step.
The command writes into the series file the line of the launcher state it was made for; the reader reads it back.
`python make_stage12_cmd.py <project folder> --check` writes nothing and exits 0 only when `session.patch` and
`run-stage12.cmd` here are what the generator makes for the launcher as it is at that moment; run it right before the
go-ahead. The generator writes nothing when the live launcher is in another state, or when `launcher-key.patch` was not
made against the live launcher's blob.

The session sends the key step no install word until its last part: the start's own setup installs it at both
entries, and the session reads it only by `key-state`.

## The plan (tools/read-three-body-stage12.py, PLAN; the generator asserts it)

147 stages, 137 of them script stages, 17 recordings (6 baselines, 9 trials of the default mode, 2 of the early mode).
A trial is one watcher recording:
`start-<label>-2500-press-<at>:3` (2,500 ms at every engine frame; the press or presses at the times given, each held
80 ms; the runner waits 3 s), its 3 pages of rows, then the key step's `key-state` and the paint step's `state`.
Pages: stage 11's (3 a trial, the most its stand-in needed plus one); threebody11's trials had at most 38 rows, one page
(MEASURED).

Entry 1, the first body:
1. The opening reads: facts, key-walk state, colour-read state, paint step state, the key step's `key-state`
   (`key-entry-1`); idle 5 s.
2. `base1`: the first take-out of the entry (the watcher's press at 300 ms with the puck away): the first baseline of
   the first body. Then (F5) a put-away (`put-away:2`) and `base1later`: a later take-out recorded the same way, the
   second baseline. (MEASURED in threebody11: `base1` played `AN_DualityPuck_ThrowRelease_1P_Montage` at 0.008 s, and
   `cfb`, whose first raise was forced, the same montage at 0.045 s; but the second body's first take-out after the gate
   was never recorded, so each body and entry now has both.)
3. `a1`, `a2`: a press at 300 ms, the puck in hand and aiming.
4. `a3`: two presses at 300 and 1,000 ms (two pull-outs, the second after the first has ended).
5. `a4`: two presses at 300 and 410 ms, the second inside the running pull-out.
6. `a5`: a series of 20 pictures 100 ms apart asked right before the start, the trial, the paint state with a 4 s
   settle, one settled single picture `a5s`.
7. A put-away (`put-away:2`), a take-out (`take-out:4`), the key step's `key-state` (`key-before-a6`), then `a6` (a
   press after a later take-out).
8. A put-away (`put-away:4`), idle, the key step's `key-state` (`key-before-gate`), the gate (the throw through the gate
   as in stage 10), idle, the key-walk state and the paint state after it.

The second body:
9. The key step's `key-state` (`key-c2-state`); `c2base`: the second body's first take-out (its first baseline); a
   put-away and `c2later` (its later take-out, the second baseline); `b1`; `b2` (with the 4 s paint settle and the
   single picture `b2s`).
10. Put-away, the pictures state, the textures probe's `dispose`, the key-walk state; leave; enter again.

Entry 2:
11. Facts, key-walk state, colour-read state, paint step state, the key step's `key-state` (`key-entry-2`: the start's
    own setup installed it again); `e2base` (the first take-out: the first baseline); a put-away and `e2later` (the
    later take-out: the second baseline); `e1` (with the 4 s settle and `e1s`).
12. The early part, last: the key step installed with the word `pullout-cancel-early` (`install-x`), `x1`, then a series
    of 20 pictures, `x2` (the 4 s settle and `x2s`).
13. Put-away, the pictures state, `dispose`; leave. The last script stage before each leave is not the key step.

Pictures: 44 (4 single, 40 in two series). The runner's own waits add to 109 s; the round trips of the 137 script
stages are not measured for this plan (INFERRED from threebody11, 138 script stages in the session: of the order of ten
minutes in all; the rehearsal's stand-in clock, which is ours, gives 305 s without the setup and the leaves' real
lengths). The command's longest line (the stage list) is 7,612 characters, under the 8,000 the generator asserts
(cmd.exe cuts at 8,191); the first body's later baseline fits under it, so all three later baselines are in the plan.

### What was cut from the design, and why

- The design's two presses 60 ms apart (a4) cannot be asked: the watcher's press is held 80 ms, and version 3 of the
  watcher refuses a press asked before the earlier one is released (D2). a4's second press is at 410 ms, 110 ms after
  the first: the first press's hold is over (80 ms) and the pull-out it started is still running (MEASURED in
  threebody11: the cancel pull-outs lasted 138, 185 and 178 ms from the press). If a pull-out in this run ends before
  110 ms, the second press of a4 is a press after the pull-out: since the second round that is a4's outcome B (below),
  not a failure.
- No put-away baseline (stage 11's `base2`): nothing in these terms reads it.
- No second range entry's second trial and no second-body picture series: the trials kept are those the answer needs,
  and the command's line (7,612 characters with the later baselines) has little room left.

## The criteria (read by tools/read-three-body-stage12.py)

Every reading line is met, not met (`!!`) or not measured (`!?`). A line marked `!?` never counts as met.

### The trials of the default mode (a1 to a6, b1, b2, e1)

Counts are taken against the key step's report read right before the trial: the `key-state` after the trial before
(for `a1` the one after `base1later`; for `a6` `key-before-a6`; for `b1` the one after `c2later`; for `e1` the one after
`e2later`). The expectations of a later trial follow these reports (READ in the reader: `before = counts(...)` of the
`key-state` read right before, in first_body, second_body and entry2; the last choice's from and to are the rows' and
the report's next bodies, the throw's body is the last choice of `key-before-gate`, compared with a6's next after),
never an assumed parity of choices. A press is "accepted" when it starts a pull-out: every press of a1, a2, a5, a6, b1,
b2, e1 and both of a3; for a4 as its outcome (below) says.

**a4's outcome (F4).** The deltas of a4's report against the one before (presses, pull-outs, done, choices, ignored as
`replay`) must be exactly one of:
- **A** [2, 1, 1, 1, 1]: the second press fell inside the running pull-out and was ignored as `replay`: one pull-out,
  one choice; one accepted press (the first).
- **B** [2, 2, 2, 2, 0]: the second press fell after the pull-out's end and started one of its own: two pull-outs and
  two choices, both done; two accepted presses. c1 is judged on the last pull-out (the second press); c3 on each press
  as far as the rows allow: the first press's part ends at the second press, so its rise needs only the puck back in
  hand under 0.2 before the second press when the rise over 0.9 is not in its part (written in the second round after
  the rehearsal showed the rise cut off there).
- **C** [1, 1, 1, 1, 0]: the second press was not seen as a separate press (the key still down or a merged edge):
  one pull-out, one choice, the ignored counts unchanged; the `held-through` count's rise is listed.
Anything else is a marked line under D. The reader names the outcome. Only outcome A establishes that a press during a
running pull-out is ignored; B and C say nothing of it.

- **c1 the pull-out ended well.** The key step's `key-state` after the trial: installed version 3, report installed,
  world-current, mode `cancel`. The last pull-out in the report: ended `done`, its press number the last accepted
  press (the press count before the trial plus the accepted press's place), the report's presses the count before plus
  the presses asked, throw state `Targeting` at its end, hand slot 32 at its end, total at most 3,000 ms, binding
  `same` or `rebound`, the bound machine still current. The counts since before the trial: presses + the presses asked,
  pull-outs + the accepted presses, done + the accepted presses, stalled away 0, stalled draw 0, interrupted 0,
  pull-out errors 0, errors 0, ignored as `replay` + (presses asked - accepted presses), ignored otherwise 0. The rows
  from the last pull-out's end (stage 11's W2): placed on the watcher's rows by the engine frame of the key step's last
  look (`end-frame`) or, without it, by the wall clock; the row in effect at the end and every later row show the puck
  (slot 32) in hand and the throw machine running in `Targeting`; when the recording ended before the pull-out did,
  that line is not measured (`!?`). In a3 (and in a4 when its outcome is B) also: the row in effect right before the
  second press shows the puck in hand, the machine running, `Targeting` (the first pull-out had ended).
- **c2 one choice per accepted press.** The choices in the report and in the rows' `key-choices` column each rise by
  the number of accepted presses. One accepted press: the body in control, the next body before and the next body
  after are three different bodies, and the last choice is that press, from the next before to the next after. Two
  accepted presses (a3): in control, the next before and the next body right before the second press are three
  different bodies, the next after is the next before (two choices go round), and the last choice is the second press,
  from the third body to the next after.
- **c3 the game's own pull-out played after each accepted press.** As stage 11's c3, read in each accepted press's
  own part of the rows (from that press to the next accepted press, or to the recording's end): (a) in the take-out
  window (stage 11's W3) a row whose arms montage is the baseline's take-out montage at a position no larger than the
  baseline's first position + 0.05 s; (b) the equip progress from under 0.2 with the puck (slot 32) in hand to over
  0.9 later. The baselines are the same body's two take-outs in the same entry (F5): `base1` and `base1later` for a1 to
  a6, `c2base` and `c2later` for b1, b2, `e2base` and `e2later` for e1 (and for x1, x2). (a) holds when the montage
  matches EITHER usable baseline (each with its own montage and first position); the reader lists which baselines
  matched and prints whether the two baselines differ (montage, start position, item, equip progress).
- **c7 the paint at every look (letter P; F3).** Over the whole recording, no exposed row. A row is STALE when the puck
  (slot 32) is in hand and pic is not want, both read (two letters each, no `?`, no `!`); a row with the puck in hand
  and a `?` or `!` in pic or want, or a pic or want that is not two letters (`-`, missing), is UNREADABLE. A stale row
  is EXPOSED when its equip progress is at least 0.10 or the puck is settled (the puck in hand, throw state `Targeting`,
  the throw machine running: the reader's `aiming`, as c1 uses it). An exposed row is a `!!` line; with no exposed row,
  an unreadable row, a recording not whole, no rows, no paint columns or no row with the puck in hand make the line
  `!?`. Stale rows that are not exposed (the puck still low in the draw) are listed, judged on nothing.
- **c5 the paint on the top half after the trial.** The paint step's state after the trial: active, no ended-why;
  exactly one slot row of the hand's `T_DualityPuck_BCL`: shows the next body after the trial, paint true, reads back
  true, in slot true, not-taken false; errors 0.
- **c6 nothing but the puck item in hand at the end.** The last row: the hand item is the baseline's puck item, slot
  32, the pending item nothing or the puck; the report's end hand slot 32.

Every trial also needs its recording whole (marked under its part's letter): the watcher started with the label, the
2,500 ms and the press times asked; every row read on the pages asked; the recording ended by itself (`finished`, no
loop errors, no rows dropped); each press asked made and released (`state` `up`, `down-ms` and `up-ms` numbers),
none refused, each pressed no earlier than asked and after the press before it was released; no failed read in the
columns the criteria read (body-index, next-index, hand-item, hand-slot, pending-item, equip-prog, throw-state,
arms-montage, arms-at). The reader takes the presses from the `presses` list, or, when a reply has none, from the
single-press fields.

Listed, judged on nothing (the lead's D5): for every trial and accepted press, the milliseconds another item than the
puck was in hand from that press to the next accepted press or the recording's end (the rows hold until the next row),
which items, from when, to when (threebody11: the pistol 48 ms in its first cancel trial); and the last pull-out's
choice place, its milliseconds (away, hidden, draw, total) and when the equip was asked.

### The baselines (base1, base1later, c2base, c2later, e2base, e2later)

Each, listed (F5): its recording whole (above); a take-out montage found by stage 11's rule (the first montage start in
its own take-out window, else the window's first row when its montage started after the press), its first position and
the item in hand there; the equip progress from under 0.2 to over 0.9 after the press; the rule c3 applies finds the
baseline itself in its own window. A baseline meeting all of these is usable. Judged: each body and entry has at least
one usable baseline (a marked line under A, B or E when neither is usable; so B for the second body only when it has no
usable baseline at all). Each later baseline is recorded right after its first one's trial, the puck put away in
between by the plan's existing means (`put-away:2`, as before a6), its press at 300 ms with the puck away.

### PAINT BY FRAME (every recording; F3)

For every recording the reader prints two lines `PAINT BY FRAME <label>`: the runs of (item in hand, pic, want) with
their milliseconds from the recording's start; for each stretch with the puck in hand, its start and the milliseconds to
the first row where pic equals want; the counts and milliseconds of stale, exposed and unreadable rows (the rows hold
until the next row) with the exposed rows' times; the highest equip progress among the stale rows.

The last line of the reader, **PAINT** (never the ANSWER, never the exit code), over the six baselines and x1, x2:
`P2` an exposed row in one of them (named, with rows, ms, times, highest progress); else `P?` a recording not read, not
whole, without paint columns or without a row with the puck in hand, or an unreadable row (named where); else `P1` a
stale row that is not exposed (named); else `P0` no stale row.

### The parts and their letters

The ANSWER's letters, in this order: **S A D T B E P G**.

- **S the setup.** The route's outcome A (the stage 2 reader's decision, through the stage 6 reader as it is, with 44
  steps). The launcher: 44 setup steps at each of two range entries; the paint sentence at each. The setup watch: two
  range entries in its copies; the runner's copy the last entry's final copy. At each entry: 44 distinct step numbers,
  0 to 43; step 39 `mod/candidate/three-body-puck-key-2.js` ok, step 40 `mod/three-body-colours.js` ok, step 41
  `runtime/three-body-paint-root.js` ok, step 42 `mod/candidate/three-body-puck-paint.js` ok, step 43
  `mod/candidate/finish-practice-readiness.js` ok; no row of `mod/three-body-puck-key.js` (version 1 is not in the
  list); step 39's reply holds the text `"check":"three-body-puck-key:3:cancel:installed"` and reads as step
  `three-body-puck-key`, version 3, installed true, mode `cancel`, word null, check
  `three-body-puck-key:3:cancel:installed`, 6 machines attached, no error field; steps 41 and 42 as stage 10's terms
  (the small step's reply and its folder's length; the paint step's install reply: folder source
  `three-body-paint-root`, light `emissive-top`, top `emissive`, other empty, source `three-body-paint-light`, version
  4, errors 0); `runtime/three-body-paint-root.js` there after the run, written during it, its folder the project
  folder, its light mode `emissive-top`. Entry 1's opening reads: the key-walk's puck key installed, active,
  world-current; the colour step installed, active, version 2; the paint step installed, active, version 4, folder
  source `three-body-paint-root`, no ended-why; the key step by `key-state`: the word `key-state`, installed version 3,
  report version 3, installed, active, world-current, mode `cancel`, default `cancel`, 6 machines. Its presses,
  choices and pull-outs before the first press are listed only.
- **A the first body.** `base1`, `base1later` (baselines, above); `a1`, `a2`, `a5`, `a6` (c1, c2, c3, c5, c6 and their
  recordings).
- **D the double presses.** `a3`, `a4` (the same, with their counts above; a4's outcome A, B or C).
- **T the throw.** The last choice before the gate (`key-before-gate`) is the next body after `a6`; the transcript's
  gate result says `arrived; body swapped: True`; the key-walk's in-control after the gate and the body index of
  `c2base`'s first row are that body. Before the gate the key step: installed version 3, installed, mode `cancel`, no
  pull-out running.
- **B the second body.** `key-c2-state` as entry 1's key step reading (version 3, mode and default `cancel`, 6
  machines); `c2base`, `c2later` (baselines); `b1`, `b2` (c1, c2, c3, c5, c6).
- **E the second entry.** The setup of entry 2 is read under S (above). Entry 2's opening reads as entry 1's, marked E;
  `key-entry-2` as entry 1's key step reading; `e2base`, `e2later` (baselines); `e1` (c1, c2, c3, c5, c6).
- **P the paint at every look.** c7 in every trial of the default mode (a1 to a6, b1, b2, e1): an exposed row is `!!`,
  an unreadable row with the puck in hand `!?`. P stands after E and before G: a part's own criteria are told before
  the paint the puck carries, the guards last.
- **G the guards.** The stage list in the transcript's start line and its stage lines as PLAN, in order; every reply at
  the number of its stage; no script stage without a reply; no reply with an error field or not an object; the key
  step's, the watcher's and the paint step's replies under their bounds (6,900; 7,000; 7,000 bytes) (the early part's
  replies are read by the same lines under EARLY); no body without a puck picture in the launcher's log; the 44 picture
  labels asked in the plan's order and 44 picture files; each series started with 20 pictures 100 ms apart; the
  command's guards (the series file: the launcher state the command was made for; the saved settings byte for byte;
  mod\candidate the same files; the runner, the launcher and the readiness step byte for byte as before; the launcher's
  steps of before; no ready picture of the other half without the owner's copy; the setup watch started; the five
  six launcher guards above, among them the paint guard put back in the second round; no `!!!!!` alarm); the setup watch's own end line, not at its time limit; the pictures folder
  `runtime/puck-textures` the same files before and after; ready pictures of the top half for the three bodies; a ready
  picture of the other half only where the owner's copy is listed; the stage 6 reader's owner checks. A section the
  reader could not read is marked under its letter.

**ANSWER** = `Y` only when the route's outcome is A and no line is marked, neither `!!` nor `!?`; else the letter of the
first part in the order S A D T B E P G with a marked line, the other failing parts named. A `!?` line counts as a marked
line of its part. The reader exits 0 only for `Y`.

### EARLY (never the ANSWER, never the exit code)

The lines of the early part carry `[early]`; they decide only the EARLY line:
- `install-x`: step `three-body-puck-key`, version 3, installed, mode `cancel-early`, word `pullout-cancel-early`, check
  `three-body-puck-key:3:cancel-early:installed`, 6 machines, the earlier install disposed; its reply does not hold the
  setup's check text;
- `x1` and `x2` judged as the default trials (their recording whole, c1 with mode `cancel-early`, c2, c3 against
  `e2base`, c5, c6), counts from zero after the install;
- for each of `x1`, `x2`: no row from the press to the recording's end with an item in hand other than the baseline's
  puck item in slot 32. A row with nothing in hand is not "another item" (such rows are listed, judged on nothing);
- the early part's replies: at their numbers, none missing, none with an error field, under their bounds; the series
  before `x2` and the picture `x2s` are counted with all the pictures (G).

EARLY: `E1` when every early line is met; `E0` when one is not met (the reader names which); `E?` when none is not met
but one is not measured, or no early line was read (for instance the session ended before the early part). The fields
of the key step's report that name what the mode asked and saw are listed, judged on nothing.

### Not judged (for a person)

Each trial's timeline (the watcher's rows as a table, names resolved, ms from the first press) and what differs from
its baseline; the single pictures' box means (the top box and the other box of stage 10, with the next body named).
The pictures and the film of the session are judged by a person, not by the reader.

## Possible false failures (a working start marked by the letter), and what was done

All INFERRED unless marked:
- a4: a pull-out shorter than 110 ms (MEASURED in threebody11: 138 to 185 ms) would end before the second press; that
  press would then start a second pull-out. Since the second round (F4) that is outcome B, judged as two accepted
  presses, not a failure.
- a4: whether the key step sees the release of the first press and the second press within 110 ms depends on its looks
  and on the game's frames (MEASURED in threebody11: engine frame stalls up to about 44 ms; the watcher's hold measured
  83 to 99 ms). A second press the key step never sees is outcome C (presses +1), not a failure; then a4 says nothing
  of a press during a running pull-out.
- c7: the watcher reads the paint after the paint step's own look in the same engine frame only if its timer runs
  later in that frame (INFERRED: the paint step's timers are made first; the order is the engine's). A row one look
  late shows a stale row; it is exposed (a failure by the letter) only when the puck is already high (equip progress
  0.10 or more) or settled. Not tuned: the paint step paints on a change and every 50 ms (READ:
  mod/candidate/three-body-puck-paint.js lines 131, 571, 632), so a change while the puck is settled could be stale for
  up to one look of the paint step.
- c7: a texture the watcher has not learned yet (it learns a picture's body from the paint step's report, at most once
  per 50 ms and 40 times per recording) reads `?`, an unreadable row, `!?` under P. Not tuned.
- a4: what the game itself does with a press of the puck action during a cancel is the native code's (unknown); if it
  starts its own put-away or take-out the trial fails c1 or c6, which is a true finding about the start.
- The baselines: since the second round each body and entry has a first and a later take-out, and c3 (a) holds against
  either; a first take-out with another montage than the pull-out no longer fails c3 when the later one matches.
- The recording ends 2,200 ms after a single press (2,090 after a4's second press, 1,500 after a3's); a pull-out longer
  than that leaves c1's rows part
  not measured (`!?`), which by these terms marks the part (the ANSWER is then not Y).
- c2 of a3 needs the next body right before the second press read from the watcher's row in effect there; a row kept
  only at changes holds until the next row, so the value is the one in effect.
- The take-outs of `take-out:4` and the watcher's baseline presses are presses of the puck key with the puck away: the
  key step counts them (MEASURED in threebody11: presses +1, ignored `not-in-hand` +1); the counts of the trial after
  them are taken from a `key-state` read after them (`key-before-a6`, and the state after each baseline).

## Rehearsal (2026-12-11, scratch only; a stand-in engine)

The reader was run on 29 made-up folders (a builder and a stand-in engine of ours in the scratch folder, from stage
11's; nothing of a game read or started). The key step and the watcher ran as they were on disk at that moment, both
still being finished by another author (the key step 35,336 bytes, the watcher 27,786 bytes, version 3 with up to three
presses); the setup's install was the key step run with no word in the stand-in. The stand-in: a first take-out plays
the same arms montage as a later one; the cancel ends the throw machine at once and the puck goes 46 ms later, the
pistol then in hand until the puck is back 54 ms after the equip ask (so the default trials show the pistol about
56 ms, as threebody11 showed it 48 ms); an equip ask made while the puck is still going is queued behind the put-away
(nothing in hand in between) or, per folder, ignored. It shows what the reader does with replies of these shapes;
nothing about the game.

| folder | what is wrong | ANSWER | EARLY | exit |
|---|---|---|---|---|
| good | nothing | Y | E1 | 0 |
| v1installed | the setup installs version 1 at entry 1 | S | E1 | 1 |
| v3holster | the setup installs the candidate in mode holster | S | E1 | 1 |
| stalledaway | a1: the put-away never comes (stalled away) | A | E1 | 1 |
| nomontage | a2: no arms montage at the take-out | A | E1 | 1 |
| twochoices | a1: two choices in the report and the rows | A | E1 | 1 |
| a4accepted | a4: a fast pull-out, its second press starts a second one | D | E1 | 1 |
| a3onereplay | a3: the first pull-out still running at the second press (one pull-out) | D | E1 | 1 |
| throwother | the gate moves the other body | T | E1 | 1 |
| b1missing | the second body's trial b1 has no replies | B | E1 | 1 |
| entry2steps43 | entry 2 with 43 setup steps | S | E1 | 1 |
| picmissing | one picture file missing | G | E1 | 1 |
| stageorder | two stage lines of the transcript swapped | G | E1 | 1 |
| earlymissing | the early part's replies and pictures missing | Y | E? | 0 |
| earlypistol | x1: the early ask ignored, the pistol in hand | Y | E0 | 0 |
| earlystall | x2: the draw never comes | Y | E0 | 0 |
| drawnever | b1: the draw never comes | B | E1 | 1 |
| othermontage | e1: another montage at the take-out | E | E1 | 1 |
| noprogress | a5: no equip progress | A | E1 | 1 |
| weaponend | a6: the rifle back in hand 400 ms after the puck | A | E1 | 1 |
| paintgiveup | b2: the paint step gave up the slot | B | E1 | 1 |
| notrebound | a2: the bound machine not current | A | E1 | 1 |
| rowsmissing | a3: its first page of rows missing | D | E1 | 1 |
| replyerror | a reply with an error field (the paint state after a6) | G | E1 | 1 |
| laternochoice | b2: the game refuses the choice | B | E1 | 1 |
| pastend | a1: the pull-out ends after the recording (one line `!?`) | A | E1 | 1 |
| e2notinstalled | entry 2's install fails | S | E1 | 1 |
| firstother | a first take-out plays another montage than the pull-out | A | E0 | 1 |
| fnameobject | the state names come as objects, not strings | Y | E1 | 0 |

`firstother` and `a4accepted` gave A/E0 and D before the second round; they are the false failures it removed (see
below for their letters now).

Second round (2026-12-11, scratch only; the lead's F7): the builder and the stand-in engine copied again and given the
two paint columns: the stand-in puck's mesh has two slots (the top half a dynamic instance whose picture and light a
stand-in paint step writes at each of its looks, before the watcher's, for the next body; the other half the game's),
and the stand-in paint step reports its slot row as the paint step does. The REAL watcher (with paint-pic and
paint-want) and the REAL key step ran in it. The reader on every folder (MEASURED, 2026-12-11):

| folder | what is wrong | ANSWER | EARLY | PAINT | exit |
|---|---|---|---|---|---|
| good | nothing (a4 outcome A) | Y | E1 | P0 | 0 |
| the 29 folders above | as above | as above, but `a4accepted` and `firstother` | as above, but `firstother` E1 | P0, `earlymissing` P? | as above, but `a4accepted` and `firstother` 0 |
| a4accepted | a4: a fast pull-out, the second press starts a second one | Y (outcome B named) | E1 | P0 | 0 |
| firstother | every first take-out plays another montage | Y (the later baselines match) | E1 | P0 | 0 |
| pexposeda1 | a1: one exposed row (the puck high, the paint of another body) | P | E1 | P0 | 1 |
| pstalea1 | a1: one stale row at equip progress 0.022 (under 0.10, not settled) | Y (listed: 1 stale row, 20 ms) | E1 | P0 | 0 |
| pexposedc2base | c2base: one exposed row | Y | E1 | P2 (names c2base) | 0 |
| punreadb1 | b1: one unreadable row (`?`) with the puck in hand | P (`!?`) | E1 | P0 | 1 |
| a4merge | a4: the second press not seen as a press of its own | Y (outcome C named) | E1 | P0 | 0 |
| a4twochoicesonly | a4: two choices and one pull-out (the later counts consistent) | D | E1 | P0 | 1 |
| c2firstother | c2base plays another montage, c2later matches | Y (the difference printed) | E1 | P0 | 0 |
| c2nobase | no arms montage in c2base and c2later | B | E1 | P0 | 1 |
| paintguard | the series file says the patched launcher does not name the paint step | G | E1 | P0 | 1 |
| paintlag | a2: the stand-in paint 300 ms late after the change (stale 252 ms, 14 rows exposed) | P | E1 | P0 | 1 |

The `pstalea1` row was planted at the first row of a1 with the puck in hand under 0.10 and not aiming; the stand-in's
own stale rows are none in `good` (its paint runs before the watcher in the same tick, a choice of ours, not a
measurement of the game). In `rowsmissing` c7 of a3
is `!?` (its recording not whole): the folder's ANSWER stays D. The checker's eleven folders, run again with their
stages found by role (the plan's numbers moved): the same letters as before (`a4twochoices` A first and D). None gave
`Y`.

An independent check (2026-12-11, scratch only) changed the key step once (in `cancel-early` a replay also ends done
when the hand had left the puck and the puck is back aiming, as `cancel` ends; the key step is now 35,541 bytes) and
ran the 29 folders again on the final files: the same ANSWER, EARLY and exit for each. Eleven further wrong folders of
the checker, made from the good folder: a1's last row not `Targeting` (A); a3's second replay stalled (D); a4 with two
choices (A first, because a5's counts start from a4's report, and D); the key-walk after the gate naming the other body
(T); the key step state saying version 2 (S); `c2base` with the first body's index (T); the settings list differing
after the run (G); b1's rows taken from a1 (B); the paint after e1 showing the wrong body (E); a4's second press
refused (D); a1's rows taken from a2 (A). None gave `Y`.

The second round's independent check (2026-12-11, scratch only; the reader with its changes: a recording with no row
with the puck in hand is not measured under c7 and in the PAINT line) ran the 39 folders above again on the final
files (the same ANSWER, EARLY, PAINT and exit as the table says) and nine further folders of its own, made from the good
folder (MEASURED):

| folder | what is wrong | ANSWER | EARLY | PAINT | exit |
|---|---|---|---|---|---|
| gnocols | a2's rows without the two paint columns | P (`!?`) | E1 | P0 | 1 |
| gnopuckbase | base1later: the puck never in hand (pistol, `-`) | Y (base1 usable) | E1 | P? (base1later: no row with the puck in hand) | 0 |
| gbothq | a5: one row with the puck in hand, pic and want both `??` | P (`!?`) | E1 | P0 | 1 |
| gwantwrong | e1: one settled row whose want names another body | P | E1 | P0 | 1 |
| gexposedx1 | x1 (early mode): one exposed row | Y | E1 | P2 (names x1) | 0 |
| gstalebase | e2later: one stale row under 0.10, not settled (the light letter) | Y | E1 | P1 (names e2later) | 0 |
| gdashpuck | b2: one row with the puck in hand and pic `-` | P (`!?`) | E1 | P0 | 1 |
| gstaleaim | a6: one stale row settled with equip progress 0.05 (exposed by aiming alone) | P | E1 | P0 | 1 |
| gsettledonly | a1: every settled row's light letter of another body, the picture right | P | E1 | P0 | 1 |

The command: `make_stage12_cmd.py --check` exits 0 on the files here. Dry runs (2026-12-11, no game process running at
that moment, by `tools/session-helpers/dry-run-session-command.py`, in scratch copies with a stand-in for the runner)
in modes `ok` and `kill`: both exit 0; the stand-in received the stage list of PLAN exactly; the series file has the
launcher guard lines in order (the live launcher names the paint step and the small step, does not name the candidate;
the patched launcher names the candidate with its check text; after the session the live launcher does not name the
candidate and names the paint step and the small step); the patch taken out, the runner, the launcher and the readiness
step byte for byte as before; the live files unchanged by both runs. Second round (2026-12-11, MEASURED: `tasklist`
showed no process with Spectre in its name right before each): modes `ok` and `kill` again on the regenerated command,
both exit 0 (the stand-in's runner exit 0 and -1); the stand-in received PLAN's 147 stages exactly; the series file's
launcher lines in order now include the patched launcher naming the paint step and the small step, then the candidate
with its check text; the patch taken out and the three files byte for byte as before; the live files unchanged. In both
the stand-in's own `!!!!!` line that the in-game setup did not run (no game), as in the first round.

## What a Y would establish, and what it would not

A `Y` would establish, for this one session on build v81 only: the three-body start's own setup installed version 3 of
the key step in mode `cancel` at both range entries (and not version 1); at every press of the trials a1 to a6, b1, b2
and e1 the replay ended `done` with the game's own take-out montage and equip progress, one choice per accepted press,
the paint on the top half showing the next body and nothing but the puck in hand at the end; at every look of the
watcher in those trials, no exposed row (c7): the puck's top-half picture parameter and the light parameter read back
from the slot's material named the next body whenever the puck was in hand and up (equip progress 0.10 or more, or
settled); two presses 700 ms apart gave two replays and two choices; a4's outcome (A, B or C) as named, and only with
outcome A that a second press about 110 ms after the first was counted under `replay` with one choice; the throw through the gate moved the body chosen by a6; the second body (the one in control after the gate)
and the second range entry behaved as the first; the guards held (nothing of the owner's changed).

A `Y` would NOT establish: the third body in control (only two of the three bodies are ever in control here); another
item than the pistol as the item in hand before the puck (the session never holds another weapon); a death or a
redeploy during a replay; a long session or many presses (ten accepted presses of the default mode in all); presses
closer than about 110 ms or three presses in one recording; what the game does when the owner presses the key by hand;
the early mode `cancel-early` (judged only on the EARLY line); how it looks: the pictures and the film are judged by a
person, and the short show of the pistol between the put-away and the pull-out is listed (ms and item), never judged.

What c7 and the PAINT line establish, and what not: they read the material's parameter values at each engine frame the
watcher looks (the texture parameter and the light parameter of the top-half slot, as the game holds them), not the
screen: a value set is not a picture drawn (a frame drawn before the material updates, mip loading, or a light the
renderer ignores are not seen); the thrown puck and the disc in flight are not read (only the puck in hand); only the
two bodies in control here are read, never the third in control; a stale row under 0.10 and not settled is listed and
judged on nothing; the order of the watcher's and the paint step's looks within one frame is the engine's (INFERRED).

## Not established

- Whether the game's native code plays the pull-out at every press in the three-body start (this session measures it).
- Whether `cancel-early` takes away the pistol's moment (EARLY measures it; never the answer).
- The film of the session: the helper that films the game's window ran in threebody11; it is not part of these terms.
