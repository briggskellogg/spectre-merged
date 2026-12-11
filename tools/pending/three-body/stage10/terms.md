# Three bodies, stage 10: the paint step installed by the three-body start's own setup. Terms.

Written 2026-12-11 before any run. One unattended session, tag `threebody10`, started by `run-stage10.cmd` as a process of its own and only on the owner's go-ahead (one go-ahead covers one launch). The command is made by `make_stage10_cmd.py` here from `../stage9/run-stage9.cmd` (never edited by hand). Judged by the ANSWER and OUTCOME letters in `logs/threebody10-readings.txt` (reader `tools/read-three-body-stage10.py`) by the letter, and by a direct look at the raw files for every reading a conclusion rests on. Nothing here has run in the game.

The lead starts it with:

    start-session-checked.ps1 -Tag threebody10 -Command 'tools\pending\three-body\stage10\run-stage10.cmd' -Patch 'tools\pending\three-body\stage10\session.patch'

## Why

Stage 9 ran the paint step (version 4, `mod/candidate/three-body-puck-paint.js`) by words sent from the session. For the owner it must come up by itself: the three-body start's own setup has to install it at every range entry, with the project folder and the light the small step gives it, and no word sent. This session asks, once:

- Does the setup run 44 steps at both range entries, with the small step (`runtime/three-body-paint-root.js`, step 41) and the paint step (step 42) both ok, and the paint step's install reply saying folder source `three-body-paint-root` and light source `three-body-paint-light`?
- With no word sent, is the top half of the puck in hand painted in the next body's colour for every body the key offers, in two bodies in control, while the other half keeps the game's look?
- Does `off` give the game's look back and `on` bring the paint back (first body), and does `off` give the look back on the second body's puck (the game's own dynamic instances)?
- Is the step installed again, and painting, at the second range entry?

## What is run

- `session.patch` (one file): `../stage3/session-runner.patch` (6,134 bytes) followed by `launcher-paint.patch` (5,296 bytes), byte for byte, made by the generator, which never edits either. It applies to `tools/run-hands-off-session.ps1` and `tools/start-merged.ps1` for the length of the session and is taken out after it. Proven in a scratch copy: it applies, the two files come out as with the two patches applied one by one, and taken out they are byte for byte as before (and equal to the live files).
- The patched launcher adds two setup steps after `mod/three-body-colours.js` (39 key, 40 colours): 41 `runtime/three-body-paint-root.js` (the small step the launcher writes: sets `global.threeBodyPaintRoot` to the project folder and `global.threeBodyPaintLight` to `emissive-top`, answers `Aux` outside the world) and 42 `mod/candidate/three-body-puck-paint.js`; the readiness step moves to 43 (44 steps). MEASURED in threebody9: 42 steps, 39 key, 40 colours, 41 readiness.
- The command checks after applying that the patched launcher names `@('mod/candidate/three-body-puck-paint.js',` and `three-body-paint-root` (else an alarm and the patch is taken out); after the session, that the live launcher does not name the paint step (else an alarm).
- The setup's result file (`logs/range-setup-result.txt`) is opened for writing at step 0 of every range entry (READ `tools/LocalRangeBridge.cpp` 940-990), so only the last entry's survives. The command starts a watch in the background (`powershell`, one line) that copies every version of the file left unchanged for 3 s to `logs/range-setup-result-threebody10-entry-<n>.txt`, logs to `logs/threebody10-setup-watch.txt`, and ends on a stop file the command writes after the runner (or after 1,800 s). Tested in scratch on a stand-in result file written in pieces 0.2 s apart and again 5 s later: two copies, each the full file of its entry.
- 167 stages, 143 script stages, 39 pictures (15 single: 11 compared and 4 listed only; 24 in the throw series at 450 ms), the runner's own waits 188 s in script stages and 17 idles. The stage list is the reader's `STAGES` (reader 79-141); the generator asserts the command writes exactly that list, and asserts on the list itself that every compared picture's take-out has at least one take-out before it in its body's time in control and an `arm` between the put-away before it and the picture, that each listed picture is the first take-out (or not) and has a press (or not) as `CAUSES` (reader 164) says, that the first take-out of every time in control is a listed one, and that in each body the pictures with the step on and after off come in the same order (2 before 1 in the first body, 1 before 2 in the second). The command's longest line is 7,565 characters (the generator stops above 8,000).

## The plan, in short

Entry 1, alpha in control: the step's state before any word (`paint-entry-1`); the first take-out `c1-first-nopress` (listed); blocks `c1-paint-2`, `c1-paint-1`; `off`; blocks `c1-off-2`, `c1-off-1`; `on`; blocks `c1-on-2`, `c1-on-1`; the throw (gate) with the series; beta in control: the first take-out `c2-first-press` (listed); blocks `c2-paint-1`, `c2-paint-2`; `off`; blocks `c2-off-1`, `c2-off-2`; leave. Entry 2: the step's state before any word (`paint-entry-2`); the first take-out `e2-first-nopress` (listed); block `e2-c1-paint-2`; the later take-out `e2-later-nopress` (listed); leave.

A block: put the puck away, idle, one key press (`arm`), take the puck out and wait 9 s, the probe's read, the step's state, the key's state, one picture. Every compared picture follows a press in its own take-out, and its take-out is never the first of its body's time in control.

A listed take-out (reader 86-97): idle, (one key press only in `c2-first-press`), take the puck out and wait 9 s, the step's state, the key's state, one picture; `e2-later-nopress` starts with putting the puck away. Its picture is never compared. The press of `c2-first-press` moves beta's next body once, so in the second body the pictures come 1 before 2, with the step on and after off alike; each picture keeps the same pair (in control, next) as before and its partner the same place in its own group. The first body's take-out has no press, so the gate still comes after an even number of presses there and throws to beta as in threebody9.

## Measured numbers the terms use

- Pictures settle (threebody9, MEASURED with a scratch reading of its transcript and key-walk replies): the arcs pictures 001, 041, 045, 046 were the only single pictures with no key press in their take-out, taken 6.04-6.75 s after the take-out's reply; the settled ones all had a press, 6.06-13.61 s after the take-out (004: 6.06 s, a press, no arcs). Time alone does not separate them; the press does. The lead's premise that the arcs are an effect of too little time after the take-out is not supported by these numbers. The independent checker measured again with this reader's own routine of the time (`settled`, since replaced by `takeouts`, which counts the seconds the same way: from the take-out's `answered` line to the picture's `answered` line): arcs 5.97 (001), 6.75 (041), 6.00 (045), 6.20 (046) s; settled singles 6.17 (004) to 13.58 (043) s; the press came 0.50 to 0.78 s after the take-out's reply and 5.39 to 12.81 s before the picture. The checker also READ that the four arcs pictures are exactly the first take-out of a body newly in control (001 and 045 the first of each entry, 041 and 046 the first after each gate), so "no press" and "first take-out" cannot be told apart in threebody9: no first take-out was pictured later than 6.75 s, and whether its arcs are gone at 9 s is NOT measured. As first written, `c1-paint-2`, `c2-paint-2` and `e2-c1-paint-2` were such first take-outs (with a press); arcs in them would have marked C for a reason that has nothing to do with the paint. Changed before any run: each time a body newly comes into control, one take-out comes first whose picture is listed only, so that every compared picture has the three properties every settled single picture of threebody9 had.
- The rule, judged from the transcript (reader 1032-1105 `takeouts`, 1156-1173): for every compared picture, (a) the take-outs answered before its own take-out in the same time in control (since the transcript's first stage, or the last `stage: gate` or `stage: reenter` line), at least 1 (`MIN_EARLIER`, reader 188); (b) a press between the take-out and the picture: a key-walk `arm` answered after the put-away before the take-out, and the key-walk `state` answered between the take-out and the picture holding as its last arm sequence one that the key-walk `state` answered before that `arm` did not hold (another `began`), with `pressed` true, its `armed` record with the puck in hand and an `after-arm` record (the key-walk keeps its last six sequences: READ `mod/probe/three-body-key-walk.js` 295-296; the press waits for the puck in hand and aiming: 225-238); (c) 9.0 s or more from the take-out's answer to the picture's answer (`SETTLE_S`, reader 187: 6.75 s plus about a third; chosen, not measured; the take-out waits 9 s); and the next body after the press is the next body at the picture. A compared picture failing one marks C. Its take-out is the last take-out answered before the picture with no put-away answered between.
- MEASURED by the session's fix author, this reader's `takeouts` run on threebody9's transcript and replies (read only): the four arcs pictures 001, 041, 045, 046 give [take-outs before, a press, seconds] [0, false, 5.97], [0, false, 6.75], [0, false, 6.00], [0, false, 6.20]; the seven other single pictures [1, true, 6.70] (002), [1, true, 12.67] (003), [2, true, 6.17] (004), [1, true, 7.50] (042), [1, true, 13.58] (043), [2, true, 6.68] (044), [1, true, 6.71] (047). The routine thus separates the two groups in threebody9 exactly as the checker read them by hand; it cannot say which of the three causes ends the arcs there.
- The game's settled look, read by the stage 9 reader's own numbers routine on threebody9's pictures (MEASURED; box means R, G, B): 002 (alpha in control, next omega) top [89.8, 109.3, 83.9], other [49.3, 71.3, 54.9]; 047 (beta in control, next alpha) top [84.1, 108.7, 86.0], other [45.8, 71.3, 56.6]. Between two settled game pictures of the same pair: 6.3 or less (top), 3.5 or less (other); the arcs picture 046 against its settled partner: 52.9 (other). `OTHER_TOL` 42.4 (reader 199) is the stage 9 tolerance, unchanged; it sits between the two.
- The gate (threebody9, MEASURED): 12.7 s from the gate stage to the next; thrown at 5,554 ms, the swap at 6,005 ms, placed at 8,096 ms after the gate probe started. The series runs 23 x 450 ms = 10.35 s, started right before the gate (screen-shot series are asynchronous: READ `mod/probe/screen-shot.js`).

## The letters (judged by the letter; a line marked `!!` sets its letter)

Every check is a `line(...)` (reader 232-239): a failing one prints `!!`, counts in `lines marked !!` and adds its letter. The answer is `Y` only when no line is marked and no letter is set (reader 1386); otherwise the letters set, in the order `SIHBLTOECX` (reader 1329-1333), or `-` when the route's outcome is not A. The reader exits 0 only for `Y` with no line marked (reader 1400).

- **S, the setup** (reader 390-497): the launcher's lines say 44 setup steps at both entries and the new sentence both times; the watch's copies hold two range entries and the runner's copy is the last entry's final copy; at each entry 44 distinct steps, rows 39-43 with the right targets and `ok`; step 41's reply has exactly `step`, `installed`, `length` and the length equals the project folder's; step 42's reply starts as the step's install reply, with folder source `three-body-paint-root`, light `emissive-top` (top `emissive`, other nothing), light source `three-body-paint-light`, version 4, no errors; step 39 installed with 6 machines attached; `runtime/three-body-paint-root.js` exists, was written during the run, decodes to the project folder, sets light `emissive-top`, answers `Aux` outside the world. Also the key and colour steps' state words at both entries (reader 498-510).
- **I, the step as the setup installed it** (reader 578-608): before any word at entry 1: present, active, version 4, folder source `three-body-paint-root`, not ended; the light from the global; no errors; the top half's picture loaded and held for all three bodies once the puck is in hand.
- **H, the top half** (reader 619-709, 710-734): for every painted block, the step's slot rows show the next body's picture on the top half, read back, in the slot, on the right parent; the probe's read agrees; the key's press changed the next body as wanted.
- **B, the other half untouched** (reader 649, 653, 731): no paint, no light, no instance written on the other half.
- **L, the light lever** (reader 657, 670): `Emissive Color` written on the top half at the body's hue and read back.
- **T, the throw** (reader 749-807): as stage 9: the thrown puck's and the disc's top half take the picture; the series reply started with 24 pictures at 450 ms (else X).
- **O, off and on** (reader 821-871, 1200-1214): both `off` replies end the step and give every row back; the probe's reads after off show the game's slots; `on` (first body) installs again with the same folder and light source, puts the earlier install back, version 4, no errors, and paints the top row again; the off pictures are within 42.4 of the game's settled look for the body in control (alpha: 002, beta: 047); the `c1-on` pictures show the body's hue on the top half.
- **E, the second entry** (reader 872-910): the step present and active before any word at entry 2, folder and light from the small step, not ended; its `ms-running` no larger than the time from the transcript's last `stage: reenter` line to that state's answer (installed during the re-entry, not left from entry 1; added by the checker); the puck in hand painted again.
- **C, the pictures as numbers** (reader 1107-1199): every compared picture (the eleven of `COMPARED`, reader 161) settled by the rule above (not the first take-out of its body's time in control, a press between the take-out and the picture, 9.0 s or more after the take-out, the next body after the press the next at the picture; reader 1156-1173) and its numbers read (a listed picture whose numbers cannot be read marks X instead, reader 1153 and 1155); the top half within 20 degrees of the body's hue at saturation 0.5 or more; the other half within 42.4 of its partner; the body's band rose most, by 3.0 or more.
- **X, anything else** (reader 320-344, 1262-1300 and the lines marked X elsewhere): the stage list and every reply at its number, the transcript's `stage:` lines equal to the stage list, in order (reader 1159-1161; added by the second checker: `takeouts` counts the take-outs of a time in control from these lines, and without the `stage: gate` line a compared picture after the gate whose own time in control had no take-out before it passed the rule), no reply with an error, the step's replies under 7,000 bytes; the pictures asked and found (39 files, the four listed ones included), the puck in hand at every single picture; a picture with the step on and its partner after off with the same pair (in control, next; reader 1179-1183, marked X, not C as these terms said before); the command's series lines (the patched launcher names the paint step and the small step; after the session the live launcher does not name it; the setup watch was started; the root file's before and after lines); the watch ended before its time limit; `runtime/puck-textures` lists the same before and after; no alarm in the series file; the stage 1 check that nothing of the owner's was touched.

## Listed only: what ends the game's arcs (reader 1218-1260, section 9b; never judged)

In threebody9 three things went together in the four pictures with arcs and cannot be told apart there: little time after the take-out, no press after it, and the first take-out of a body newly in control. The four take-outs added here each give one picture, 9 s after the take-out like the compared ones, never compared and never marking a line:

| picture | its take-out | a press | in threebody9 a picture of this kind |
| --- | --- | --- | --- |
| `c1-first-nopress` | the first of entry 1 (alpha) | no | showed arcs (001, 5.97 s) |
| `c2-first-press` | the first after the gate (beta) | yes | was never taken |
| `e2-first-nopress` | the first of entry 2 (alpha) | no | showed arcs (045, 6.00 s) |
| `e2-later-nopress` | the third of entry 2 (alpha) | no | was never taken |

For each the reader prints, under a heading that says a person reads it: [take-outs before, a press, seconds] as measured from the transcript and as planned; the step's top row and the pair (in control, next) at the picture; the largest channel difference of each box from REF for the body in control (the top half is painted here, so that difference is large by design) and from this session's compared picture of the same pair with the step on (`c1-paint-1` for both first pictures without a press, there being no compared picture of that pair at entry 2; `c2-paint-2`; `e2-c1-paint-2`). The first take-out with a press is the one after the gate: at entry 1 a press there would make the presses before the gate odd and throw to another body than in threebody9, and at entry 2 it would change the next body of the one compared picture there and so its partner. The press costs one stage (about 0.7 s by the pace below). How a person might read the numbers (INFERRED, one picture each, nothing decided by them): arcs in the two first pictures without a press but not in `c2-first-press` point to the press; arcs in all three first pictures but not in `e2-later-nopress` point to the first take-out; arcs in none at 9 s leave time possible.

## Expected duration (INFERRED)

From threebody9's pace (MEASURED there: 52 s from the runner's start to the first stage; a script stage takes 0.67 s on average besides its own wait; an idle 5.0 s; the gate 12.7 s; a leave 40.8 s; a re-entry 21.5 s; 44 s from the last stage to the runner's end; the series file's steps around the runner 33 s): 52 + (143 x 0.67 + 188 + 17 x 5.0 + 12.7 + 40.8 + 21.5 + 1.6) + 44 + 33 = 574 s, about 9.6 minutes from the command's start to the reader's last line, about 82 s more than the same sum for the session as first written (122 script stages, 140 s, 13 idles). INFERRED: the game's load times may differ.

## Rehearsed (scratch, never the game)

The reader was run on rehearsal folders built from the paint step's own replies (the step as it is, in a script context with a stand-in engine; the small step's text taken from `launcher-paint.patch` and run there with a scratch folder), threebody9's text replies for the probes the two stages share (the tag renamed), probe reads and key-walk replies made in their shape, and made-up 1280 x 720 pictures (no game picture was read or copied). After the change above every folder was rebuilt on the final reader by the fix author with both earlier authors' builders adapted to the new stage list (the stand-in's step replies for the four added take-outs and the second body's new order; every key-walk `state` now lists the last six arm sequences with their `began`, as the probe keeps them: READ `mod/probe/three-body-key-walk.js` 295-296; a fresh list at the re-entry; the four listed pictures made up with the top half painted and, for the two first take-outs without a press, an arcs-like other half, so that section 9b shows large numbers that mark nothing). The answers and the counts of marked lines are the same as the earlier authors measured before the change, folder by folder. The good folder answered `Y` (0 lines marked, exit 0); every wrong folder exit 1:

| folder | what is wrong | answer (lines marked) |
| --- | --- | --- |
| nopaint | the setup runs no paint step (43 steps) | SIHBLOEC (58) |
| rootfailed | the small step FAILED, the setup stopped | `-` (route B; 19) |
| logsfolder | folder source `logs-folder` | SIOE (5) |
| nolight | the light not from the global | SILOE (13) |
| defother | the default writes the light on the other half (a planted copy of the step) | SIBLTC (32) |
| e2nopic | the top half not painted at the second entry | HEC (6) |
| keeptex | `off` does not give the look back | HOC (18) |
| arcs | a picture with arcs inside a comparison (`c1-off-1`) | OC (3) |
| early | one compared picture (`c2-off-2`) 6.26 s after its take-out | C (1) |
| missingpic | one compared picture missing | CX (4) |
| launcherafter | the launcher still names the paint step after the session | X (2) |
| steps42 | 42 steps instead of 44 | S (18) |

The independent checker's fifteen wrong folders (each one fault planted in a copy of the good folder, the logs only), rebuilt from the new good folder with its builder unchanged:

| folder | what is wrong | answer (lines marked) |
| --- | --- | --- |
| onecopy | the watch copied only the second entry | S (1) |
| e2step42failed | entry 2: the paint step's last row FAILED, the setup stopped there | S (4) |
| e2oldsentence | the launcher's second line has the old sentence | S (1) |
| nopress | no press in `c2-paint-2`'s take-out (its arm sequence not pressed) | HC (2) |
| e2ended | entry 2: the step is the one ended at entry 1 | E (1) |
| swappics | the pictures of `c1-paint-1` and `c1-off-1` swapped | OC (4) |
| nopicline | the launcher said a body has no picture | X (1) |
| rootold | the root file older than the start's mark | S (1) |
| thirdgroup | a third range entry in the watch's copies | S (2) |
| smallkeys | step 41's reply at entry 1 carries another key | S (1) |
| e2lightdefault | step 42 at entry 2: the light from the default | S (2) |
| shot899 | `c2-off-1` 8.99 s after its take-out | C (1) |
| e2oldinstall | entry 2: the step has run since long before the re-entry | E (1) |
| offsameonly | `off` (second body) lists no row given back | O (1) |
| e2samestate | entry 2's state reply a byte copy of entry 1's | Y (0; not caught, as before; READ: a byte copy at another stage cannot come from the game, and entry 2's own setup reply is judged under S) |

New wrong folders for the rule of the added take-outs (built with the adapted builder; each marks exactly the lines named):

| folder | what is wrong | the line marked | answer (lines marked) |
| --- | --- | --- | --- |
| cmpfirst | the take-out of `c2-first-press` gave no answer in the transcript, so `c2-paint-1` comes from the first take-out of beta's time in control | `c2-paint-1`: [0, true, 12.26, true] | C (1) |
| cmpnopress | the `arm` of `c1-paint-1`'s take-out gave no answer in the transcript (the key-walk replies unchanged) | `c1-paint-1`: [2, false, 12.26, false, no arm answered since the puck was put away] | C (1) |
| cmpsoon | `c2-paint-1` taken 8.01 s after its take-out's answer | `c2-paint-1`: [1, true, 8.01, true] | C (1) |
| cmpoldseq | the key-walk state at `c1-off-1` holds no sequence of its own arm (its last arm sequence is `c1-off-2`'s) | `c1-off-1`: [4, false, 12.26, false, the last arm sequence at the picture is not new since the arm] | C (1) |
| causemissing | the listed picture `c2-first-press` neither asked nor taken | the labels asked, the file count (38 of 39), its label asked 0 times, its numbers | X (4) |

The checker's `nopress` now also shows the new rule's reason: [2, false, 12.26, false, the new arm sequence did not press with the puck in hand].

The second checker of the change rebuilt every folder above with the fix author's builder on the final reader (the same answers and counts) and planted its own faults in copies of that good folder (logs only). Before the line on the transcript's `stage:` lines was added, `nogatefirst` and `nogateline` answered `Y`; with it (and every other folder unchanged in answer and count):

| folder | what is wrong | answer (lines marked) |
| --- | --- | --- |
| armednothand | `c1-on-1`: the new arm sequence's `armed` record with the puck not in hand | C (1) |
| noafterarm | `c2-off-2`: the new arm sequence has no `after-arm` record | HC (2) |
| nextmoved | `c1-paint-2`: the next body after the press is not the next body at the picture | HC (2) |
| ownnoanswer | `c1-off-2`: its own take-out gave no answer in the transcript | C (1) |
| beganstring | `e2-c1-paint-2`: the new arm sequence's `began` is not a number | C (1) |
| firstnotinhand | `c1-first-nopress`: the puck not in hand at the listed first take-out's picture (so the next take-out would be the first) | X (1) |
| firsterror | the take-out of `c2-first-press` replies with an error | X (1) |
| nogatefirst | no `stage: gate` line in the transcript, and the take-out of `c2-first-press` gave no answer | X (1) |
| nogateline | no `stage: gate` line in the transcript | X (1) |
| secs9 (a control, not wrong) | `c1-paint-1` exactly 9.00 s after its take-out | Y (0) |

The two earlier authors' own builders (before the change) no longer build on the final reader (a key-walk role of the added take-outs is missing in them); none of their partial folders answered `Y`.

## Not established

- Nothing of this has run in the game: not the launcher change, not the small step, not the watch, not version 4 installed by the setup.
- That the bodies come in threebody9's order (alpha, then beta after the gate) is INFERRED; the references 002 and 047 are taken by the body in control, and a different order is a marked line, not a silent pass.
- That the series running while the gate's walk starts changes nothing of the gate is INFERRED (the series is asynchronous; threebody9 ran it the same way).
- That the install loads the pictures for every body at once when the puck item is found at install is READ in the step, not measured.
- The watch is tested on a stand-in file only; if the bridge rewrites the file with pauses over 3 s inside one entry, the copies of that entry are grouped by the reader (a copy that is the start of the next one), READ, tested in rehearsal only.
- Whether the arcs belong to the first take-out, to the missing press or to time is not known; the listed pictures are there to show it, and they are never judged. That a compared picture taken from a later take-out with a press at 9 s or more shows no arcs is INFERRED from threebody9 (every such picture there had none), not measured for the first-take-out case, which no compared picture uses any more.
- The rule of the added take-outs is judged from the transcript's answer lines and the key-walk's `began` values; that the live key-walk lists an arm sequence that is new for every `arm` stage is READ in the probe (295-297) and MEASURED on threebody9 (the seven settled single pictures judged pressed); the rehearsal's key-walk replies are made in that shape.
- The time from the press to the picture is not judged: the rule asks for a press between the take-out and the picture, not for how long before the picture it came. In threebody9 the press came 0.50 to 0.78 s after the take-out's reply (5.39 to 12.81 s before the picture); the key-walk may press as late as about 12.4 s after its `arm` (READ in the generator's comment on the key-walk), so a late press would put the picture close after it (INFERRED; a press after the key-walk `state` of the block is not seen by the rule at all and the picture would be judged as having had none, which marks C).
- Dry runs of the command with the stand-in runner were not made, neither by the first authors nor after this change: a game process was running each time.
