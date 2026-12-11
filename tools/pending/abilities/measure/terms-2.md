# Ability measuring, second round: terms (abil2a, abil2b)

Written and checked offline only (tools/test-ability-measure2.cjs: 612 passed, 0 failed, after the check at the end
of this file; 589 before it). Nothing here has run in the game. Labels: MEASURED (file and field), READ (file and line), INFERRED (and what it rests on).

Files: mod/probe/ability-measure2-run.js (the probe), mod/probe/ability-measure-kit.js (the first round's kit probe,
unchanged), tools/read-ability-measure2.py (the reader), tools/pending/abilities/measure/run-abil2a.cmd and
run-abil2b.cmd (made by make_abil2_cmd.py from run-abil1a.cmd and run-abil1b.cmd: they differ only in the session
name, the probe's, reader's and terms' names, and the stage list; `python make_abil2_cmd.py --diff` shows every
differing line). With a build number as first argument the tags are abil2a-v81 and abil2b-v81. Every first-round
guard is kept as written.

## 1. What changed from the first round, and why

1. **Camera reading dropped.** The first round's probe (mod/probe/ability-measure-run.js line 370) asked the camera
   manager for GetCameraRotation. It errored in every use (MEASURED: logs/abil1a-readings.txt and
   logs/abil1b-readings.txt, "function is not defined on type 'BP_SpectreCameraManager_C'"); the name does not occur
   in the game's script bundle (READ). The second reading of the view is now the body's own GetControlRotation
   (READ: used by the bundle at 82344), recorded as `control-yaw-off`.
2. **Paging.** Both first-round records longer than 49,092 characters had a run of NUL characters starting at record
   character 49,092 (MEASURED: logs/feel-abil1b-script-32-...-collect-2.json, 25 NULs at page character 19,092;
   ...-script-40-...-collect-2.json, 23 NULs at the same place; written as `\u0000` escapes, so they were in the
   script's string before the reply left it; the two reply heads differ by 5 characters and so do the file offsets,
   so the place is tied to the record, not the reply). The first round's split() writes no NUL on records of those
   two lengths (offline check). **The cause is not established**; INFERRED only: something in the engine's handling
   of a string of about 49,000 characters or more. The second round therefore never builds one: the record is
   serialised in pieces (one JSON text per line, arrays in groups of at most 4,000 characters), pages are at most
   24,000 characters, and no string the probe builds reaches 49,092 (offline check, with a JSON wrapper that records
   the longest string, on a long Pulsefinder use and on a record thinned to four pages). Each page carries its length
   and FNV-1a hash when packed and its hash and NUL count when sent; the reader names a damaged page with the NUL
   run's page and record character, reads every piece that still parses, names what was lost, and never prints a
   damaged record as missing.
3. **The dummy.** Damage per pistol shot is 26 (MEASURED in the first round: 100/50 -> 91/33 -> 82/16 -> 72/0 -> 46/0).
   A use whose own shots need N (26 per shot: control and shot-shot, plus one for the Hex section) does not start
   when the dummy's health plus armour is N or less (`dummy-could-die`); a damage use (Splinter Grenade, Meltdown)
   does not start below 150 (`dummy-not-fresh`). Before such a use a `fresh-dummy-<use>` step fires the weapon in
   hand at the dummy every 700 ms (at most 8 shots, 9 s) until the range's own death routine replaces it with a
   full dummy (READ: mod/restore-local-dummy-lifecycle.js connects health 0 to the authored OnDeathBP; MEASURED in
   the first round: a new dummy about 1.5 s later at 100/50). The probe writes no health. A dummy that dies inside a
   use is recorded as `dummy-died` (ms of the use's clock); only readings after it are void.
4. **Leftovers.** Each use waits up to 4 s for what the previous use left (`left-wait`: gone, still standing) before
   its own start, and the before-traces flag a hit on a leftover. The probe removes nothing (no routine of the game
   removes these objects on request that the probe could call without writing state). Order and what is expected to
   stay: section 3.
5. **Walls.** Traces now run 150 cm past the dummy's centre (forward) and 150 cm past the eye (back); the record holds
   `dummy-cm` and `body-cm` and each hit says whether it is the target. The reader names each trace's case: target
   first / own, leftover or other before the target / nothing at all (the line missed the target too) / beyond the
   target. Across-traces use the blocking box nearest the line (`box-i-of-n`, `off-line-cm`), not the actor's place.
   Effect parts (Niagara, arrow, billboard, audio) are skipped and counted; every part gives its bounds and sphere
   parts their radius; the reader says whether the eye and the dummy lie inside each (as a sphere: INFERRED).
6. **Thrown objects** are repeated per abil1b-judgement section 14 (section 2 below).

## 2. What each use asks

Session abil2a (walls), in this order, each under its own kit:

| use | kit | aim | moments (ms after the use) | asks |
|---|---|---|---|---|
| prepared-wall | monark | floor 120 cm short of the dummy | 500, 2000, 6000, 7500, 9500 | does it block sight and shots before, during and after its 7 s active time |
| partition | ghostlink | floor 120 cm short | 500, 2000, 4500, 5500, 9000, 12500 | its state after 5 s and after 8.5 s (window 15 s) |
| vector-wall | vector | the dummy | 300, 600, 2000, 6000 | does the moving wall block on the line |
| smoke-shift | morrgen | floor 60 cm beyond the dummy | 1500, 3000, 8000 | smoke over the dummy, the body outside: is sight blocked |
| hyper-dome | muu | floor 60 cm beyond the dummy | 2000, 5000, 12000 | the dome between body and dummy: sight and shots through its shell |
| forcefield | monark | the dummy (slot key only) | 500, 2000, 4000, 5500, 6500 | the barrier on the body: shot-back from the dummy's head; collision after ShuttingDown |
| hex-barrier | bloom | floor 120 cm from the eye | 500, 2000, 6000; section shot at 6500 | sight and shots through it; a shot at the section nearest the line and its health |

Session abil2b (thrown): patches (muu, window 16.5 s past its 14.5 s fuse), dazzler (muu, moments either side of its
explosion at about U+1.1 s), pulsefinder (umbra, waves rows capped at 25 after the first three), splinter-grenade
(pinnacle, full dummy, moments among the child explosions U+1.7 to U+2.8 s, rows capped at 30 after the first two),
nano-sphere (vector, window past its end at about U+8.5 s), meltdown (morrgen, full dummy, last: it kills the dummy).

Not repeated: Recon Wing, Glare Burst, Wave Scan, Arc Sentry, Dead Zone. Nothing new can be judged of them on v68
from what the first round showed (abil1b-judgement section 14): the selector items hide the ability's state, and the
sentry and the drone stand for good on the line. The first round's premise that Nano Sphere and Dead Zone leave
objects for good (terms.md 33-36) is not true on v68 (abil1b-judgement 14.2).

## 3. What is expected to remain after each use

INFERRED from the first round's records (abil1a/abil1b judgements): prepared-wall nothing (gone about 10 s after the
use); partition possibly the wall (gone by the next use in round 1); vector-wall its projectile until its ~11 s life;
smoke-shift nothing (14.0 s life); hyper-dome nothing (gone at U+17.6 s); forcefield the barrier actor, its collision
expected off; hex-barrier its shield and sections for good (hence last); patches nothing after its fuse; dazzler
nothing; pulsefinder the Detected effect on the dummy; splinter-grenade two Proxy actors; nano-sphere nothing;
meltdown nothing after 7 s, and the dummy killed and replaced. The `left-wait` line of the next use shows what was
in fact still standing.

## 4. What makes a use void

- the kit is not ready (wrong item in the slot, no charge, wrong sponsor): nothing is pressed;
- `dummy-could-die` or `dummy-not-fresh` at the start: nothing is pressed; the fresh-dummy line says why;
- the facing before or at the use is more than the limit off (INVALID), or the item in hand at the left press is not
  the ability's (INVALID: a hit on the dummy is not the ability's);
- the body changes, a step throws, or an input is refused: the use ends, every press is released (ERROR);
- for a wall: before the use the body's sight test does not see the dummy (wall-comparison INVALID); a before-trace
  first meets an actor an earlier use left (leftover-in-the-way INVALID);
- per reading, not per use: a moment, dummy reading or shot read after `dummy-died` is INVALID, and so is one whose
  own dummy reading shows a dead dummy, another dummy or none (and every reading after the first such moment); a page
  that is damaged or missing is an ERROR naming what was lost, and the rest is read.

## 5. Not established

- why the first round's records were damaged at record character 49,092 (section 1.2);
- that the game answers as the offline stand-in does: GetControlRotation on the body, GetComponentBounds and
  GetScaledSphereRadius on these parts, the dummy's yaw and collision readers, the weapon firing during the
  fresh-dummy step, the range replacing the dummy within 9 s;
- whether aiming 60 cm beyond the dummy puts the smoke and the dome between the body and the dummy (the reader
  reports the radius against the eye and the dummy; the place is the game's);
- what Patches does for a damaged own-team body (no such body and no robot on v68);
- the cause of any first-round reading the judgements left open;
- whether the centre of a Hex section mesh's bounds is where the section stands (see Check, S), and whether the
  fresh-dummy step's shots reach the dummy while an earlier use's object stands on the line.

## Check (adversarial second reading, 2026-12-10)

Read against the first round's files (diffs), the judgements' sections 10 and 14 and their Check sections; my own
offline cases are section 11 of tools/test-ability-measure2.cjs. Nothing was launched; no existing file was changed.
Corrected (each case failed before the correction and passes after it):

- S. **The section shot was aimed at the floor at the barrier's pivot, not at a section.** MEASURED (first round's record,
  logs/feel-abil1a-script-48..51, hex-barrier `moments[0].components`): all four sections' `Sphere` (collision 0)
  and `StaticMesh` (collision 1, Shot Block) parts stand at one place, [-727,-9080] at z 0 and 70, 1 cm from the
  body-to-dummy line; each section's Box, Niagara and PostProcessCollision stand on the arc 160-210 cm from the
  shield's centre. The probe took the part whose own place was nearest the line; on that layout it picks the floor
  `Sphere` (case S reproduces it; that the new placement gives the same layout is INFERRED from round 1). Now it takes a part that blocks the Shot channel (collision on, response 14 = 2) before any other, at the
  centre of its bounds (LibSystem.GetComponentBounds(..).Origin, as bundle 68530 uses it); the target records `point`
  and `blocks-shot`. INFERRED only: that a section mesh's bounds centre lies on its section.
- B. **A moment read between the death and the probe's next 100 ms health sample stood as valid.** The reader now
  also takes each moment's own dummy reading (health 0 or less, `same` false, or no dummy) as the death's latest time.
- C. **A shot whose after-reading followed the death stood as valid.** The reader voided a shot only if the death came
  at most 650 ms after the press; the probe reads 710 ms after it (press at +300, reading at +1010). It now uses 710 and
  also voids a shot whose own dummy reading shows a dead or another dummy; the control shot is judged the same way.
- A2. **After a missing page, the record character of a damaged page was counted without that page.** It is now given as
  not known. (A NUL run at exactly record character 49,092 on page 3 is named correctly: case A.)
- H. **A record that lost its `dummy-died` piece to damage read every moment as valid.** The loss is now named
  (ERROR, and in the damage list), and the moments are judged by their own dummy readings.

Held: the camera reading is gone; the pages, hashes and the 49,092 bound (my case on a 14-projectile Pulsefinder
record); the fresh-dummy step and the need of 26 per own shot; a leftover of an earlier, not the last, use is still
flagged on the before line (case F); both commands differ from the first round's only in the session name, the probe's,
reader's and terms' names and the stage list, and keep every guard line (case D/E: the second-start refusal, the build
number check, the tag-clash check, the running-game check, the crash-dump line, the settings backup and the keep).
