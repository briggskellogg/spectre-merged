# Three bodies, stage 11: the game's own pull-out at the puck key (session threebody11)

Written before any run. The run is judged by the letter of these terms; nothing here is changed after a run to make a
reading pass. Nothing has been launched for this stage.

## Why

The owner's words (2026-12-11): "lets focus on the painted pucks first and make sure there is the animation of pulling
out the puck when you switch puck colors like you are pulling out a different puck".

Version 1 of the puck key step (`mod/three-body-puck-key.js`, installed by the setup) chooses the other teammate at a
press and the paint step repaints the top half of the puck in hand; nothing in the hand moves. The candidate
`mod/candidate/three-body-puck-key-2.js` (version 2) keeps the choice of version 1 and, after it, asks the game to play
its own pull-out of the puck by one of seven modes (`none`, `montage`, `equip`, `holster`, `cancel`, `holster-first`,
`cancel-first`; with no word: `holster`, its default). Which of them makes the game play the pull-out it plays at an
ordinary take-out, with the puck back in hand and aiming, the choice made once and the paint kept, is not known: only
the game's native code decides it, and no offline test can say it. This session measures it, mode by mode.

## Changed before any run (the lead's W1 to W5, 2026-12-11)

The first build of this stage was changed before any run; the reasons:

- W1 (the watcher's rows). Version 1 of the watcher `mod/probe/three-body-pullout.js` kept a row at every engine frame
  while a montage played (the arms' montage position and the puck's equip progress change at every frame), which cost
  three pages a trial and the command's line, and forced recordings of 900 ms with the press at 100 ms: a working
  replay longer than about 800 ms would have failed c1 by the letter. Version 2 of the watcher counts those two columns
  as changed only when their step changes: the montage position (`arms-at`) in steps of 0.05 s, the equip progress
  (`equip-prog`) in steps of 0.1 (the step of a value v is floor(v / step) taken on whole thousandths; -1 and null are
  steps of their own); a kept row holds the exact values (to 0.001); every other column counts at any change, and the
  first and the last look are kept as before. The start reply and every summary name the steps (`change-steps`). The
  trials now record 2,500 ms with the press at 300 ms (the runner waits 3 s), in 3 pages (below).
- W2 (c1 leaned on the watcher's last row). c1 now places the replay's end on the watcher's rows (below) and reads
  every row from there to the last; when the recording ended before the replay did, that part is not measured.
- W3 (c3 (a) was read at the first row with the puck back in hand; a montage that starts a few frames after the item
  comes into the hand would have failed a working route). c3 (a) now reads a window (below).
- W4 (the candidate's first game call was made inside the throw machine's own OnFixedTickBP callback). Moved: the
  press tick only starts the replay and its timer (and, in montage and equip, makes the choice there exactly as
  version 1 makes it); the timer's first look makes the first game call (HolsterItem, K2_CancelAbility,
  EquipItemBySlot or the montages). Nothing but what version 1 calls is called inside a machine's tick callback (a
  replay that ends inside the press tick looks nothing up again there). The report's milliseconds are still counted
  from the press tick. The report's last replay also gives `press-wall-ms` (the wall clock at the press tick) and
  `end-frame` (the engine frame of the look that ended it), for W2.
- W5 (a second clean trial of montage and equip, so that their c4 is measured). It does not fit; see "What was cut".

## What is run

One unattended session, tag `threebody11`, by `run-stage11.cmd` here (made by `make_stage11_cmd.py` here from
`../stage10/run-stage10.cmd`; every guard of the stage 10 command kept). Stage 10's route: the staged test build v81,
the launcher's in-game setup with the travel word, two range entries, the paint step installed by the three-body
start's own setup (44 setup steps; step 41 the small step, step 42 the paint step).

The session patch depends on the live launcher (`tools/start-merged.ps1`), which the generator reads (read only):

| the live launcher | session patch | the launcher guards of the command |
|---|---|---|
| does not name the paint step (now, read 2026-12-11) | `../stage10/session.patch` unchanged (the runner and the launcher) | not named before; named once the patch is in; not named after |
| names the paint step and the small step (stage 10's launcher change kept) | `../stage3/session-runner.patch` alone (the runner) | named before, else nothing starts; named after |
| anything else | the generator writes nothing | - |

The command writes into the series file the line of the state it was made for; the reader reads it back
(`the launcher state the command was made for`). The files here are made for the first state: `session.patch` is byte
for byte stage 10's. `python make_stage11_cmd.py <project folder> --check` writes nothing and exits 0 only when both
files here are what the generator makes for the launcher as it is at that moment; run it right before the go-ahead.

The candidate and the watcher probe `mod/probe/three-body-pullout.js` (version 2) are sent by the runner as script
stages; neither is in the setup. The candidate is never left installed by the session: the textures probe's `dispose`
and the range leave end it (the second entry shows the setup's own key step back, version 1).

## The plan (tools/read-three-body-stage11.py, PLAN; the generator asserts it)

149 stages, 138 of them script stages, 15 trials. A trial is one watcher recording:
`start-<label>-2500-press-300:3` (it looks at every engine frame for 2,500 ms, keeps a row at each change by the rule
of W1, and presses the puck key 300 ms in, held 80 ms; the runner waits 3 s), its 3 pages of rows, then the
candidate's `key-state` and the paint step's `state`.

The pages: in the stand-in rehearsal (144 frames a second, the watcher version 2 as it is) the trials had 54 to 68 rows
(1 or 2 pages of the watcher's fixed budget of 3,900 bytes) and the put-away baseline 27 rows (1 page); each trial is
asked 3 pages and the put-away baseline 2: the most the stand-in needed plus one page of margin. A trial with more rows
than its pages hold is marked (`every row read`).

Entry 1 (alpha in control):
1. Stage 10's opening reads (facts, key-walk state, colour-read state, paint step state).
2. Three baselines, no key step of ours involved: `base1` the first take-out of the entry (the press of the watcher is a
   take-out, the puck away); `base2` a put-away (3,000 ms recorded, 2 pages, no press of the watcher: the textures
   probe's `put-away:3` in the next stage presses the cancel about 0.7 s after the start, the runner's time per script
   stage MEASURED in threebody9; the generator asserts that at least 1,500 ms are recorded after it even if that stage
   took twice as long, and that the recording has ended before its rows are asked); `base3` a later take-out (pressed
   with the puck away). `base1` and `base3` hold 2,200 ms after their press. `base3` is the baseline of c3 and c6.
3. For each mode in the order none, montage, equip, holster, cancel, holster-first, cancel-first: a take-out (4 s: the
   puck in hand and aiming at least 3 s before the first press of the mode), the candidate installed with the word
   `pullout-<mode>`, then
   - the clean trial `<c>a` (watcher with press, no pictures) for none, montage, equip, holster, cancel;
   - for holster, cancel, holster-first, cancel-first: a series of 20 pictures 100 ms apart asked right before the
     start, the picture trial `<c>b` (the paint state read with a 4 s settle), then one settled single picture `<c>s`.
     The series begins about 1 s before the press (one stage, then 300 ms) and runs about 1 s past it (INFERRED from
     the stage time; with the press at 100 ms it ran about 1.2 s past it).
   Codes: none `no`, montage `mo`, equip `eq`, holster `ho`, cancel `ca`, holster-first `hf`, cancel-first `cf`.
4. The default: a take-out, the candidate installed with no word (its default, holster), one trial `dfa`; the puck put
   away, the candidate's `key-state`, the gate (the throw through the gate as in stage 10), the key-walk state and the
   paint state after it; a take-out in the second body, the candidate's `key-state`, one trial `c2a`.
5. The end of entry 1: put-away, the pictures state, the textures probe's `dispose`, the key-walk state; leave.

Entry 2: facts, key-walk state, colour-read state, paint step state, the candidate's `key-state` (it must report the
setup's own key step, version 1), a take-out, the candidate installed again with no word, one trial `e2a`; put-away,
the pictures state, `dispose`; leave. The last script stage before each leave sets no word of the candidate.

Pictures: 84 (4 single, 80 in four series). The runner's own waits add to 144 s; the round trips of the 138 script
stages are not measured for this plan (INFERRED: the session takes several minutes longer than stage 10's).

### What was cut, and why

The stage list rides on one command line, and the line must stay under 8,000 characters (cmd.exe cuts at 8,191). The
design's full plan did not fit; done, in the design's order:
1. the picture trials of none, montage and equip: cut;
2. the clean trials of holster-first and cancel-first: cut (they have only their picture trial);
3. the entry 2 trial: kept.
Also: after the gate the facts and colour-read reads of stage 10 are not repeated (the key-walk state is).

W5, measured with the generator (2026-12-11), 2,500 ms trials in 3 pages: the longest line is 8,330 characters with a
second clean trial of both montage and equip, 8,006 with one of them, 7,682 with none (each such trial costs 324
characters). Neither fits, so neither is in the plan (the reader's `SECOND_CLEAN` is empty; the reader and the
generator handle a mode named there). The command's longest line is 7,682 characters.

Consequence, by the letter: c4 of montage and equip is "not measured" (each has one trial only), so neither can be the
answer; the answer can only be holster or cancel or '-'.

## The criteria (per mode; read by tools/read-three-body-stage11.py)

Each mode's first trial (`<c>a`, or `<c>b` where there is no clean trial) is judged on c1, c2, c3, c5, c6. A later
trial of the same mode (`hob` after `hoa`, `cab` after `caa`) is judged on c1 and c2 again; those lines count as c4.
Counts are taken against the candidate's report before the trial (zero after an install).

A per-mode line can be met, not met (`!!`), or not measured (`!?`). A criterion with a line not met is NO; else with a
line not measured it is "not measured"; a mode meets a criterion only when every line of it is met.

- **c1 the replay ended well.** The key step state: installed version 2, installed, world-current, the mode asked.
  The last replay in the report: ended `done`, its press the last press, throw state `Targeting` at its end, hand slot
  32 at its end, total at most 3,000 ms, binding `same` or `rebound`, the bound machine still current. The counts
  since before the trial: replays +1, done +1, stalled away 0, stalled draw 0, interrupted 0, replay errors 0, errors 0.
  The rows from the replay's end (W2): the end is placed on the watcher's rows by the engine frame of the candidate's
  last look (`end-frame`; the watcher's `frame` column counts the same engine frames) or, without it, by the wall clock
  (`press-wall-ms` + total, against the watcher's `began-wall-ms`). Rows are kept at changes only, so the row in effect
  at the end is the last row at or before it; that row and every later row must show the puck in hand (slot 32) and
  the throw machine running (`throw-active` 1) in `Targeting`. When the recording does not cover the end (its last row
  is before the end), the rows part is not measured (`!?`): c1 is then "not measured" and the mode cannot be the
  answer; it is not a failure of the route. For `c2a` (G) and `e2a` (E), which are not per-mode criteria, that line is
  marked as not met and the rest of the trial is still read.
- **c2 exactly one choice, the next body afterwards the other teammate.** Choices +1 in the report and +1 in the rows'
  key-choices column; in control, next before and next after three different bodies; the last choice's press the last
  press, from the next before, to the next after.
- **c3 the game's own pull-out played.** (a) (W3) The take-out window of a recording: from the puck's return into the
  hand (the first row after the press with the puck, slot 32, in hand after the hand held something else since the
  press; when the puck never left the hand: the first row after the press where a montage starts, that is its name
  changes or its position goes back) until 100 ms after the throw machine is back in Targeting with the puck in hand
  (or the recording's end when it never is). In it there must be a row whose arms montage is the baseline take-out's
  montage at a position no larger than the baseline's first position + 0.05 s. The baseline is read by the same rule
  from `base3`'s own take-out window: its montage and first position are those of the first row of the window where a
  montage starts, or of the window's first row when none starts in it and its montage started after the press (the
  last start between the press and the window is a start of that montage); a montage already playing at the press and
  never started again is no take-out montage: none is found and the baseline line (B) is marked. (Added by the
  independent checker before any run: without it such a baseline's late position widened the limit of (a) for every
  trial; rehearsal `gbasecarried2` below.) (b) The equip progress goes from under 0.2,
  read at a row with the puck (slot 32) in hand, to over 0.9 later, both after the press; read on the kept rows, which
  hold the exact values. Both require every row of the trial read.
- **c4 a later press chooses again.** The later trial's c1 and c2 lines (above). For the default mode also: the throw
  works and moves the chosen body: the last choice before the gate is the next body after `dfa`; the transcript's gate
  result says `arrived; body swapped: True`; the key-walk's in-control after the gate and the body index of the first
  row of `c2a` are that body.
- **c5 the paint on the top half after the replay.** The paint step's state after the trial: active, no ended-why;
  exactly one slot row of the hand's `T_DualityPuck_BCL`: shows the next body, paint true, reads back true, in slot
  true, not-taken false (the slot not given up); errors 0.
- **c6 nothing but the puck item in hand at the end.** The last row: the hand item is the baseline's puck item, slot
  32, the pending item nothing or the puck; the report's end hand slot 32.

Mode `none` is the control and judged under N only: one choice, no replay, no timer, the next body changed.
The `-first` modes are described (their table row), never the answer.

**ANSWER** = the first mode in the order holster, cancel, equip, montage that meets every criterion (c1 to c6), or '-'.
The reader exits 0 only when the route's outcome is A, the answer is holster (the default) and no line outside the
per-mode criteria is marked.

Lines outside the per-mode criteria carry a letter: S setup (44 steps, the small step and paint step, as stage 10),
B the baselines (each recording complete, finished by itself, its press made, no failed reads in the columns the
criteria read, the take-out montage found in `base3`'s own window), K the installs (version 2, the mode and word
asked, 6 machines), N the control, G the second body (`c2a`, judged on c1, c2, c3, c5, c6), E the second entry (the
setup's key step version 1 before our install, our install again, `e2a` judged as G), X anything else (numbering,
replies, recordings, pictures, guards, owner's files).

The reader also prints, for a person and judged on nothing: each trial's timeline (the watcher's rows as a table,
names resolved, ms from the press) and what differs from the baseline; the single pictures as box means.

## Rehearsal (2026-12-11, made again on the final files; scratch only; a stand-in engine)

The reader was run on folders built from the new files' own replies: the candidate, the watcher (version 2) and
version 1 run as they are in a stand-in engine (Node, a frame every 7 ms, about 143 a second), with made-up native
answers per mode (the stand-in's montage plays only the montage, its equip only the equip progress, holster and cancel
a put-away and the game's take-out), made-up pictures and the stage 10 rehearsal's other files. A rehearsal proves the
reader's and the steps' own logic against a stand-in; it proves nothing about what the game's native code does.

Columns: exit; lines marked outside the per-mode criteria; per-mode lines not met; per-mode lines not measured; ANSWER.

The session author's builder (adapted: the plan as above; `rowsmissing` now removes page 2 of `hoa`, the page that
holds rows, page 3 being empty):

| folder | planted fault | exit | outside | not met | not measured | ANSWER |
|---|---|---|---|---|---|---|
| good | - | 0 | 0 | 4 | 0 | holster |
| keptgood | the command made for the kept launcher | 0 | 0 | 4 | 0 | holster |
| awaynever | holster: the puck never leaves the hand (stalled away) | 1 | 0 | 7 | 0 | cancel |
| drawnever | holster: the puck never comes back (stalled draw) | 1 | 0 | 14 | 0 | cancel |
| twochoices | holster: two choices for one press | 1 | 0 | 6 | 0 | cancel |
| othermontage | holster: the arms play a montage not the baseline's | 1 | 0 | 5 | 0 | cancel |
| noprogress | holster: the equip progress does not rise | 1 | 0 | 5 | 0 | cancel |
| paintgiveup | holster: the paint step gives the slot up | 1 | 0 | 5 | 0 | cancel |
| weaponend | holster: a weapon in hand 400 ms after the return | 1 | 0 | 10 | 0 | cancel |
| notrebound | holster: the machine replaced and not rebound | 1 | 0 | 5 | 0 | cancel |
| rowsmissing | holster: a page of rows missing | 1 | 2 | 6 | 0 | cancel |
| replyerror | a reply with an error | 1 | 1 | 4 | 0 | holster |
| e2notinstalled | entry 2: the candidate not installed | 1 | 7 | 4 | 0 | holster |
| e2keyv2 | entry 2: the setup's key step not version 1 | 1 | 1 | 4 | 0 | holster |
| throwother | the throw moves the other body | 1 | 0 | 5 | 0 | cancel |
| laternochoice | holster: the later press does not choose | 1 | 0 | 5 | 0 | cancel |
| fnameobject | the state name comes back as an object (the candidate compares through String(), as version 1) | 0 | 0 | 4 | 0 | holster |

The independent checker's folders (its builder adapted: each is the good folder built under its own name, then one
fault planted in the replies):

| folder | planted fault | exit | outside | not met | not measured | ANSWER |
|---|---|---|---|---|---|---|
| hoaslow | hoa: total 3,500 ms | 1 | 0 | 5 | 0 | cancel |
| hoalatepos | hoa: the arms 0.2 s further in from the return on | 1 | 0 | 5 | 0 | cancel |
| hoapending | hoa: a gun pending at the end | 1 | 0 | 5 | 0 | cancel |
| hoanextsame | hoa: the next body never changes in the rows | 1 | 0 | 6 | 0 | cancel |
| hoabinding | hoa: binding no-machine | 1 | 0 | 5 | 0 | cancel |
| hoaerrors | hoa: one more step error | 1 | 0 | 6 | 0 | cancel |
| hoaneverleft | hoa: the puck never leaves the hand, no montage start | 1 | 0 | 5 | 0 | cancel |
| hobtwo | hob: two choices in the rows | 1 | 0 | 5 | 0 | cancel |
| gatewrong | the key-walk's in-control after the gate another body | 1 | 0 | 5 | 0 | cancel |
| paintshows | hoa: the paint shows alpha | 1 | 0 | 5 | 0 | cancel |
| c2astall | c2a: stalled draw | 1 | 2 | 4 | 0 | holster |
| base3noprog | base3: the progress never under 0.5 | 1 | 1 | 4 | 0 | holster |
| hoarefused | hoa: the watcher's press refused | 1 | 1 | 4 | 0 | holster |
| hoaarmsnull | hoa: failed reads of arms-at | 1 | 1 | 4 | 0 | holster |
| installmode | install-ho: mode cancel | 1 | 1 | 4 | 0 | holster |
| hoaworld | hoa: the key step not world-current | 1 | 0 | 5 | 0 | cancel |
| hoamodewrong | hoa: the report's mode cancel | 1 | 0 | 5 | 0 | cancel |

New folders (W6):

| folder | what | exit | outside | not met | not measured | ANSWER |
|---|---|---|---|---|---|---|
| slow1500 | hoa: Targeting 1,440 ms after the equip; the replay's total 1,496 ms | 0 | 0 | 4 | 0 | holster |
| montagelate3 | hoa: the arms' montage starts 21 ms (three frames) after the puck is in hand | 0 | 0 | 4 | 0 | holster |
| montagenever | hoa: no arms montage after the return | 1 | 0 | 5 | 0 | cancel |
| pastend | hoa: the put-away 400 ms, Targeting 1,900 ms after the equip; total 2,308 ms, the end after the recording | 1 | 0 | 4 | 1 | cancel |
| quantonly | hoa's rows reduced to the step changes of arms-at and equip-prog (60 of 67 rows), with the first and the last | 0 | 0 | 4 | 0 | holster |

Each wrong folder is marked on the line of its fault, and none gives holster with exit 0. `pastend` gives holster's
c1 as "not measured" (`!?`, the rows part), not as NO; holster is then not the answer. In `quantonly` holster's c3 (b)
is read (under 0.2 at 116 ms, over 0.9 later) and c3 (a) is found at position 0.018. `fnameobject` is no longer a wrong
folder: it was made with the candidate's first text (which compared the state name without `String(...)`) and gave
'-'; the candidate was changed before any run and the folder gives holster, as it must.

The four lines not met in the good folder are the stand-in's own: montage c3 (b), equip c3 (b), holster-first c3 (a),
cancel-first c3 (a) (in the stand-in the `-first` modes bring the puck back with the first take-out's montage, not
the later take-out's). Equip c3 (a), not met in the first build's good folder, is now met in the stand-in: there the
puck never leaves the hand, the stand-in's EquipItemBySlot(32) runs its take-out again, and the arms' montage starts
again 4 ms after the press at position 0.004 (montage: 12 ms, 0.008), which the window's rule counts as a start.

The table of the good folder, as the reader printed it:

| mode | c1 | c2 | c3 | c4 | c5 | c6 |
|---|---|---|---|---|---|---|
| none | - | - | - | - | - | - |
| montage | yes | yes | NO | not measured | yes | yes |
| equip | yes | yes | NO | not measured | yes | yes |
| holster | yes | yes | yes | yes | yes | yes |
| cancel | yes | yes | yes | yes | yes | yes |
| holster-first | yes | yes | NO | not measured | yes | yes |
| cancel-first | yes | yes | NO | not measured | yes | yes |

The dry runs of the command against the stand-in runner were not made: a game process was running when checked.

### The independent check (2026-12-11, before any run)

The checker changed, before any run: the reader's baseline rule (above, c3 (a)) and its reading of a G or E trial
whose replay ends after the recording (before, the reader stopped the section at that line); the two offline tests
gained checks (the candidate: dispose and a new install between the press tick and the timer's first look; the
watcher: a failed read from step 0 is a step of its own, a change of `key-choices` alone keeps a row). All 39 folders
above were built again with the session author's builder and read with the reader as it now is: every answer, exit and
count as in the tables above. The checker's own folders (built the same way, one change each; `hoa` unless named):

| folder | what | exit | outside | not met | not measured | ANSWER |
|---|---|---|---|---|---|---|
| gbasecarried2 | `base3`'s montage already playing at its press, never started again (0.6 s on); `hoa`'s arms 0.2 s further in | 1 | 4 | 8 | 0 | - |
| gbasecarried | `base3`'s montage of before the press carried through (another name) | 1 | 4 | 8 | 0 | - |
| gbasenone | `base3`: no arms montage after its press | 1 | 4 | 8 | 0 | - |
| gwin1late | the take-out montage first seen 101 ms after Targeting (from its start) | 1 | 0 | 5 | 0 | cancel |
| gwinedge | control: first seen exactly 100 ms after Targeting | 0 | 0 | 4 | 0 | holster |
| glatepos | the right montage in the window only at the baseline's first position + 0.051 s | 1 | 0 | 5 | 0 | cancel |
| gposedge | control: its first row in the window exactly at the first position + 0.05 s | 0 | 0 | 4 | 0 | holster |
| gmontstartbefore | control: the take-out montage starts two frames before the puck is in hand | 0 | 0 | 4 | 0 | holster |
| gendother | the report says done; a row after the end shows a gun in hand, the last row the puck | 1 | 0 | 5 | 0 | cancel |
| gendnottarget | the report says done in Targeting; four rows from the end say Equipping | 1 | 0 | 5 | 0 | cancel |
| gendearly | the report's end-frame before the puck's return | 1 | 0 | 5 | 0 | cancel |
| grecshort | the end-frame 30 frames past the recording | 1 | 0 | 4 | 1 | cancel |
| grecshortwall | no end-frame; the wall clock puts the end 50 ms past the recording | 1 | 0 | 4 | 1 | cancel |
| gprog90 | the equip progress held at 0.9 (never over it) | 1 | 0 | 5 | 0 | cancel |
| glowaway | the progress under 0.2 only while the puck is away | 1 | 0 | 5 | 0 | cancel |
| gc2apast | `c2a`: the replay's end-frame past the recording | 1 | 1 | 4 | 0 | holster |

Before the checker's change `gbasecarried2` gave exit 0 and holster (the baseline line read the carried montage at
0.637 and `hoa`'s 0.202 met the widened limit 0.687), and `gc2apast` stopped the section "default" with a reader error.

## Not established

- Which mode, if any, makes the game play its own pull-out at the key: the session's question. Every number of the
  rehearsal is the stand-in's.
- Whether the game returns the throw machine's state name as a string. The candidate compares `String(...)` with
  'Targeting', as version 1 does (changed by the independent checker before any run; rehearsal `fnameobject`).
- What the equip progress reads while the puck is away; c3 (b) therefore reads the low value only with the puck in hand.
- Whether the baseline's later take-out montage (`base3`) is the montage a press should play; the first take-out
  (`base1`) may differ and is listed.
- Whether 2,500 ms covers a replay in the game (the stand-in's ordinary replays took about 230 ms; a replay whose end
  falls after the recording gives c1 "not measured", as `pastend`).
- Whether 3 pages hold every row of a trial in the game: the stand-in's trials had 54 to 68 rows (at most 2 pages); a
  column that changes more often in the game than in the stand-in (for example the arcs) adds rows. A trial with more
  rows is marked (`every row read`).
- The watcher's steps (0.05 s, 0.1) are the lead's; the 100 ms after Targeting of c3 (a) is the lead's; the thresholds
  0.05 s, 0.2 and 0.9 are the design's; none is measured in this build.
- When the puck never leaves the hand (montage, equip), c3 (a) counts a position that goes back as a montage start;
  a montage that loops while aiming would then meet it without any replay (the stand-in's aiming montage loops every
  1.2 s). Whether the game's aiming montage loops is not known. (Neither mode can be the answer in this
  plan: their c4 is not measured.)
- That the candidate's last look and the watcher's look in the same engine frame read the same state (the end placed
  by `end-frame`) is INFERRED: both read between the engine's updates.
- That the timer's first look comes in the frame of the press or the next is MEASURED only in the stand-in; in the
  game the 1 ms timer ran 249.6 times a second against 144.1 frames (quoted in `mod/three-body-colours.js` 30-38).
- The session's length, and whether 20 pictures 100 ms apart are taken at that rate in the game.
- Whether the pictures show the pull-out: a person judges them; the reader only counts them and lists box means.
