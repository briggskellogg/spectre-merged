# Three bodies, stage 13: the early choice, the new picture from the new take-out's first look (session threebody13)

Written before any run. The run is judged by the letter of these terms; nothing here is changed after a run to make a
reading pass. Nothing has been launched for this stage.

## Why

The owner (2026-12-11) asked for the game's own pull-out when the puck's colour is switched, "like you are pulling out a
different puck". Stage 12 (session `threebody12`, MEASURED, `logs/threebody12-readings.txt`, ANSWER Y, EARLY E1,
PAINT P0) put version 3 of the key step into the three-body start in mode `cancel`: the pull-out at every press, the
pistol in hand for about 50 ms in between. Its experimental mode `cancel-early` showed no pistol at all in its two
trials x1 and x2.

But x1's rows show one more thing (READ, `logs/threebody12-readings.txt` lines 1037 to 1069, x1's timeline): at 35 ms
after the press (frame 35102) the put-away (puck state 2, the put-away montage, the pistol pending); at 42 ms (frame
35103) the game takes the puck out again at once (the take-out montage `AN_DualityPuck_ThrowRelease_1P_Montage` at
0.028 s, puck state 3), while the next body is still the old one (omega) and the puck carries the old picture (`oo`);
at 49 ms (frame 35104) the next body is the new one (beta) and the puck carries `bb`. So the new take-out's first look
showed the old picture. Stage 12's c7 did not mark it: c7 compares the paint the puck carries with the paint it should
carry (`paint-want`, which follows the next body), and at that look both were still the old body's.

Why one look late (READ, `mod/candidate/three-body-puck-key-2.js`, its `early()`; the same lines in version 4 lines
436 to 466): in `cancel-early` the choice waits for the first look where the put-away is over; with the early ask that
look is the one where the redraw is seen (`drawn`: puck state 3 or the equip progress falling), one look after the game
began it. The key step's own report for x1 says choice `drawn`, the early ask at 13 ms, 20 ms in all.

Stage 13 makes the choice at the early ask itself, and measures, frame by frame in both bodies and at both range
entries, that (a) no other item than the puck comes into the hand from the press to the recording's end and (b) the new
take-out never begins with the old body's picture.

## What is run

One unattended session, tag `threebody13`, by `run-stage13.cmd` here (made by `make_stage13_cmd.py` here from
`../stage12/run-stage12.cmd`; every guard of the stage 12 command kept). Stage 10's route: the staged test build v81,
the launcher's in-game setup with the travel word, two range entries, 44 setup steps.

The files it uses:
- the candidate key step `mod/candidate/three-body-puck-key-4.js`, version 4: version 3 (the frozen file
  `mod/candidate/three-body-puck-key-2.js`, unchanged) with a ninth mode `cancel-early-ask` as its default. In that mode
  the choice is made in the same look as the early ask, right after it (version 4 line 448:
  `if(mode==='cancel-early-ask'&&R.where===null){R.where='ask';R.chosen=choose(pressFrame);if(!S.active)return endReplay('halted');}`).
  Every other path of `cancel-early` is unchanged; the eight modes and the words of version 3 work as before
  (`pullout-cancel-early` still chooses at `drawn`). Its install reply carries
  `"check":"three-body-puck-key:4:<mode>:installed"` when, and only when, it installed in that mode; the word
  `key-state` reads its state without installing. Its test, `tools/test-three-body-puck-key-4.cjs`, runs version 3's
  whole test over version 4 (version and default put back to 3 and `cancel` in a scratch copy) and a suite of its own
  for the new mode, with planted faults.
- the watcher probe `mod/probe/three-body-pullout.js`, version 3, unchanged (it already reads at every look the hand,
  the montages, the equip progress, the puck state, the next body and the paint the puck carries and should carry).
- the paint step, the small step and the colours step as the live launcher puts them, unchanged.

### The launcher change (the session patch, for this session only)

`session.patch` = stage 3's `session-runner.patch` (the runner, unchanged) followed by `launcher-early.patch` (made by
`make_launcher_patch.py` here against the live launcher, blob `e3e344d`): the key step line of the three-body setup list
names `mod/candidate/three-body-puck-key-4.js` with the check text
`"check":"three-body-puck-key:4:cancel-early-ask:installed"` in the place of version 3, and seven comment lines say so.
Nothing else in the launcher changes. The start's own setup installs version 4 at both range entries; the session sends
the key step no install word at all (only `key-state`). Its offline test, `tools/test-three-body-launcher-early.ps1`,
applies the patch to scratch copies of the launcher, runs the setup list's lines, checks the replies of version 4 and
version 3 against their check texts, and catches its planted faults.

The command's launcher guards (made for the live launcher as it is now, which names version 3 with the check text of
mode `cancel`):
- before the session: the live launcher puts version 3 of the key step and the colours step into the list; names the
  paint step and the small step; names version 3 with its check text; does not name version 4 (else nothing starts);
- once the patch is in: the patched launcher names the paint step and the small step; names version 4 with its check
  text; no longer names version 3's step line (else the patch comes out and nothing starts);
- after the session: the live launcher does not name version 4; names version 3 with its check text; names the paint
  step and the small step.
The series file's line of the launcher state the command was made for: "this command was made for a live launcher that
names version 3 of the key step with its check text, the paint step and the small step, and not version 4 (session
patch: the runner and the key step line)".

## The plan (tools/read-three-body-stage13.py, PLAN; the generator asserts it)

133 stages, 123 of them script stages, 15 recordings (6 baselines, 9 trials, all in the default mode
`cancel-early-ask`). Stage 12's plan without its early part (no `install-x`, no `x1`, no `x2`, no install word):
a trial is one watcher recording `start-<label>-2500-press-<at>:3`, its 3 pages of rows, the key step's `key-state` and
the paint step's `state`.

Entry 1, the first body: the opening reads; `base1`, a put-away, `base1later` (the two baselines); `a1`, `a2` (single
presses at 300 ms, the puck in hand and aiming); `a3` (two presses 700 ms apart: 300 and 1,000 ms); `a4` (two presses
110 ms apart: 300 and 410 ms); `a5` (a series of 20 pictures 100 ms apart right before its start, then the 4 s paint
settle and the single picture `a5s`); a put-away, a take-out, `a6` (a press after a later take-out); a put-away, the
gate (the throw through the gate after the switches), the reads after it.

The second body: `c2base`, a put-away, `c2later` (its baselines); `b1`; `b2` (a series of 20 pictures right before its
start, the settle and `b2s`); put-away, the pictures state, `dispose`, leave; enter again.

Entry 2: the opening reads (the start's own setup installed version 4 again); `e2base`, a put-away, `e2later`; `e1`
(the settle and `e1s`); put-away, the pictures state, `dispose`; leave. The last script stage before each leave is not
the key step.

Pictures: 43 (3 single, 40 in two series, one in each body). The runner's own waits add to 97 s. The command's longest
line (the stage list) is 6,858 characters, under the 8,000 the generator asserts (cmd.exe cuts at 8,191).

a4: with the early ask the replay ends about 20 ms after the press (MEASURED, x1 and x2 in threebody12: 20 ms), so the
second press 110 ms later most likely falls after its end: a4's outcome B (two replays) is the expected one; A and C
stay allowed as in stage 12. In the rehearsal the outcome was B.

## The criteria (read by tools/read-three-body-stage13.py)

Every reading line is met, not met (`!!`) or not measured (`!?`). A line marked `!?` never counts as met.

c1, c2, c3, c5, c6 and c7 are stage 12's, word for word, with two changes: the key step read is version 4 in mode and
default `cancel-early-ask` (c1, the opening reads, T, B, E), and the setup's step 39 is
`mod/candidate/three-body-puck-key-4.js`. The baselines, PAINT BY FRAME and the PAINT line (over the six baselines
only) as stage 12. See `../stage12/terms.md`, "The criteria", for their text.

### c8 the switch (letter W), every press trial (a1 to a6, b1, b2, e1)

**(a) No other item in hand.** From the first press to the recording's end, no row whose hand item is anything but
nothing (`-`) or the baseline's puck item in slot 32. A row with another item (the pistol, a rifle) is a `!!` line naming
its ms after the press, item and slot. Rows with nothing in hand are listed, judged on nothing (the hand empty between
the put-away and the take-out is the game's own). With no press, a recording not whole or no rows, the line is `!?`
unless a row with another item was found.

**(b) No old picture in the new take-out.** For each accepted press (both of a3; a4 as its outcome says), its part of
the rows from the press to the next accepted press or the recording's end:
- OLD: the `paint-pic` of the row in effect right before the press, with the puck (slot 32) in hand; NEW: the
  `paint-want` of the last row of the part with the puck in hand (the paint the choice asked for). Both must be two
  letters without `?`, `!` or `-`, and different; else the line is `!?`.
- THE TAKE-OUT BEGAN at the first row of the part with the puck (slot 32) in hand whose arms montage (`arms-montage`) is
  a usable baseline's take-out montage at a position (`arms-at`) no larger than that baseline's first position + 0.05 s
  (c3's rule). The montage position alone is not used: the take-out montage also loops while the puck is held, and its
  position jitters at the loop's seam (READ, x1's rows: 0.632 then 0.613). The puck item's state is not used either: it
  reads 3 while the puck is held and settled as well. No such row: `!?`.
- An OLD ROW is a row from the take-out's start to the part's end with the puck in hand whose `paint-pic` carries the
  old body's letters where the two bodies' letters differ: its picture letter is OLD's where OLD's and NEW's picture
  letters differ, or its light letter is OLD's where OLD's and NEW's light letters differ.
- One old row: `!!`. No old row and every row of the take-out with the puck in hand readable: met. No old row but an
  unreadable row there: `!?`.

**The put-away rows** (from the press to the take-out's start, the old puck going down, in the put-away montage) carry
the old picture by design: the old puck is put away. They are listed (with the old paint, with the new), never a
fault. With the early ask most presses show none or two such rows; a row with the new paint there means the choice came
during the put-away, which is what version 4 does.

**OLD PICTURE** (a line of its own after the ANSWER, never the ANSWER, never the exit code): for each trial and accepted
press, the looks (engine frames) and milliseconds the old body's paint stood after the new take-out began: from the
take-out's first row to the first row with the new paint (or to the part's end when none came), 0 when no old row.
The same line also gives, per press, the put-away rows with the puck in hand that already carry the new paint (the old
puck going down in the new colour; added by the checker): with the early ask the game redrew at once in x1, so none or
one such row is expected, but a game that waits for the put-away to end before it answers the ask (the rehearsal
`queuea1`: two such rows, ANSWER Y) would show the old puck change colour while it goes down. That is listed for a person
to weigh, never the ANSWER.

### The parts and their letters

The ANSWER's letters, in this order: **S A D T B E P W G**. S, A, D, T, B, E, P and G as stage 12 with version 4 in
the place of version 3: at each entry step 39 `mod/candidate/three-body-puck-key-4.js` ok; no row of version 1
(`mod/three-body-puck-key.js`) or version 3 (`mod/candidate/three-body-puck-key-2.js`); step 39's reply holds the text
`"check":"three-body-puck-key:4:cancel-early-ask:installed"` and not version 3's check text, and reads as step
`three-body-puck-key`, version 4, installed true, mode `cancel-early-ask`, word null, check
`three-body-puck-key:4:cancel-early-ask:installed`, 6 machines, no error field. G now holds the 43 labels, the two
series, and the seven launcher guards above (before: version 3 with its check text named, version 4 not; during:
version 4 with its check text; after: version 4 not, version 3 with its check text, the paint step and the small step).

- **W the switch.** c8 (a) and (b) in every press trial. W stands after P and before G: the paint at every look is
  told before the switch's picture, the guards last.

**ANSWER** = `Y` only when the route's outcome is A and no line is marked, neither `!!` nor `!?`; else the letter of the
first part in the order S A D T B E P W G with a marked line, the other failing parts named. The reader exits 0 only
for `Y`.

## The pictures (for a person; judged on nothing)

Two series of 20 pictures, 100 ms apart, asked right before the start of `a5` (the first body) and `b2` (the second
body); the press is at 300 ms of the recording, so about the third to fifth picture of each series falls around the
switch. What to look for: the puck coming up again after the press already in the new body's colour; no picture with
the pistol or another gun in hand; no picture of the puck rising in the old body's colour. A series 100 ms apart cannot
show one look of about 7 ms: the rows are the measure, the pictures only show a person what the hand looks like. The
three single pictures `a5s`, `b2s`, `e1s` are taken after the 4 s settle (the settled puck in the next body's colour).

## Possible false failures, and what was done

- The paint step and the key step run on their own timers, one look per engine frame each. If, within a frame, the
  paint step runs before the key step (INFERRED: timers in the order they were made, the paint step's made at setup and
  the key step's at the press), the choice at frame N changes the paint at frame N+1, the frame the game's take-out is
  first seen in x1. If the game begins the take-out in the same frame as the ask and the watcher reads that frame after
  the paint step has run with the old body, one old row would stand for one look (about 7 ms at 144 looks a second).
  That would be a true finding about the mode at this measure, and W marks it; the OLD PICTURE line gives the looks and
  ms so a person can weigh it.
- c8 (b) finds the take-out's start by the baselines' montage. With no usable baseline the line is `!?` (and A, B or E
  fails on its own). A take-out that plays another montage than the baseline's is not seen as begun: `!?`.
- A hand item read as nothing (`-`) is never a fault under (a); a failed read (`null`) in the hand column is a fault of
  the recording's whole-ness (stage 12's line), and under (a) it counts as another item.
- The paint of a row whose `paint-pic` cannot be read inside the take-out makes (b) `!?` unless an old row was found.
- The series file's lines start with cmd's `%time%`, which has a leading space before 10:00. The reader's three
  anchored guard patterns (before the session) allow leading space (checker's fix); before that fix a session started
  between 00:00 and 09:59 would have read those guards as MISSING and answered G.

## Rehearsal (2026-12-11, scratch only; a stand-in engine)

The reader was run on folders made by a stand-in engine of ours (from stage 12's rehearsal builder), with the real
watcher and the real version 4 run in it, the setup installing version 4 by its own reply at both entries. The stand-in
answers an early ask during the put-away as x1 shows the game did (the puck drawn again at once, state 3, the take-out
montage from 0). MEASURED (the reader's output on each folder):

| folder | what is wrong | ANSWER | exit |
|---|---|---|---|
| good | nothing | Y | 0 |
| pistolb1 | b1: the stand-in ignores the early ask; a gun comes into the hand | W (c8 a) | 1 |
| oldchoiceb1 | b1: the first row of the new take-out carries the old paint and wants it (the choice one look late, as x1) | W (c8 b; OLD PICTURE b1 1 look, 8 ms) | 1 |
| oldlighte1 | e1: the first row of the new take-out carries the old light letter, the picture right | W (c8 b) | 1 |
| oldpica2 | a2: the paint 30 ms behind the next body | P (c7), W too | 1 |
| oldpicb2late | b2: the paint 120 ms behind | P (c7), W too | 1 |
| e2v3 | version 3 installed at the second entry | S | 1 |
| e2fail | version 4 not installed at the second entry | S | 1 |
| e1v3holdall | version 3 at both entries | S | 1 |
| setupearly | version 4 installed in mode `cancel-early` (stage 12's choice at `drawn`) | S (c8 b marked in the trials too) | 1 |
| throwother | the gate swaps to another body than the one chosen | T | 1 |
| stalledaway | a1: the put-away never ends | A | 1 |
| nomontage | a2: no take-out montage of the arms | A (c3; c8 b `!?`) | 1 |
| b1missing | b1's replies missing | B | 1 |
| pexposeda1 | a1: one exposed row in the take-out | P | 1 |
| unreadtakeout | b1: an unreadable paint in the take-out | P (`!?`, c8 b `!?` too) | 1 |
| picmissing | one picture file missing | G | 1 |
| stageorder | two stage lines swapped | G | 1 |
| guardv4before | the series file: the live launcher named version 4 before the session | G | 1 |
| queuea1 | a1: the stand-in queues the early ask until the put-away ends | Y (a passing answer of the game) | 0 |

The command: `make_stage13_cmd.py --check` exits 0 on the files here. Dry run (2026-12-11, MEASURED: `tasklist` showed
no process with Spectre in its name right before; `tools/session-helpers/dry-run-session-command.py` in scratch copies
with a stand-in for the runner), modes `ok` and `kill`: both exit 0; the stand-in received PLAN's 133 stages exactly;
the series file's launcher lines in the order above; the patch taken out, the runner, the launcher and the readiness
step byte for byte as before; the live files unchanged by both runs; the stand-in's own `!!!!!` line that the in-game
setup did not run (no game).

## What a Y would establish, and what it would not

A `Y` would establish, for this one session on build v81 only: the start's own setup installed version 4 in mode
`cancel-early-ask` at both range entries; at every press of the nine trials, in both bodies and at both entries, the
pull-out played (stage 12's criteria), no other item than the puck was in hand from the press to the recording's end at
any look the watcher made, and no look of the new take-out carried the old body's picture or light letter; two presses
700 ms and 110 ms apart and the throw through the gate after the switches as stage 12's criteria say.

It would not establish: anything between two looks of the watcher (one engine frame, about 7 ms); what is drawn on the
screen at a look (the watcher reads the material's parameter values, not pixels; the pictures are for a person); other
builds, other frame rates, a press while moving or in other states than aiming with the puck in hand; the third body's
take-out; anything after many more presses; that the owner sees it as a different puck; that the old puck keeps its old
colour while it goes down (put-away rows in the new paint are listed only, see OLD PICTURE).
