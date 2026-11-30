# firstaim2: the first aim of a newly taken weapon at a cap of 160, judged by the letter of tools/pending/block-1130/firstaim2-run.json

File-only reading: no game, launcher or runner was started and no existing file was changed. No run-firstaim2.md existed before this one;
there is no run-firstaim1.md either (firstaim1's verdict is FIRST-PRINCIPLES.md line 1499: "not reproduced").

Session 2026-11-30 00:42:09 to 00:45:26 (logs/hands-off-firstaim2.txt lines 1 and 138; logs/series-firstaim2.txt; the brief's "about 01:00"
is 18 minutes off). Readers: `python tools/pending/block-1130/read-firstaim1.py firstaim2` and `... firstaim1` (both exit 0, rows agree with
the tables), and, for the per-frame columns the reader does not give, a scratch script (scratchpad firstaim2/an.py, an2.py) over the
collect pages' rows, one row per engine frame (the last row of each frame). Script numbers are firstaim2's (firstaim1's +1 up to 10, +2 after).

## Rendered frame rate (from the recordings' own columns)

| take | rows | distinct frames | engine frames / time | frame interval (median, max) | frames in first 500 ms of an aim |
|---|---|---|---|---|---|
| firstaim2 rifle (5-7) | 1193 | 896 | 896 / 5.597 s = 160.1 fps | 6.0 ms, 9 ms | 80, 80, 80 |
| firstaim2 sniper (15-17) | 1188 | 891 | 896 / 5.597 s = 160.1 fps | 6.0 ms, 18 ms | 80, 80, 80 |
| firstaim2 again (22-24) | 1188 | 894 | 896 / 5.596 s = 160.1 fps | 6.0 ms, 13 ms | 81, 81, 80 |
| firstaim1 rifle | 1359 | 1307 | 1343 / 5.595 s = 240.0 fps | 4.0 ms, 9 ms | 117, 116, 117 |
| firstaim1 sniper | 1347 | 1299 | 1344 / 5.599 s = 240.0 fps | 4.0 ms, 13 ms | 118, 118, 118 |
| firstaim1 again | 1352 | 1299 | 1344 / 5.598 s = 240.1 fps | 4.0 ms, 9 ms | 118, 119, 116 |

MEASURED (columns ms and frame; summary.aims[].frames). At 160 the probe writes more rows than frames (1193 rows, 896 frames), so
every time below is resolved to one rendered frame: about 6.25 ms at 160, 4.2 ms at 240.

## Terms

| term | what it asks | measured | verdict |
|---|---|---|---|
| What it is | firstaim1's stages with frame-cap cap-160 first in each range entry; script numbers shifted | stage list as commanded (transcript line 1); 28 scripts saved, numbered as the table in the term | as stated |
| Why | descriptive (sprint and the frame's time slice; owner's sight about 160 ms behind) | aim-watch-1.json: weapon done 220 ms, sight 379 ms after the press (lag 159) | as stated (written down) |
| C0 | scripts 1 and 12 was-set true, 't.MaxFPS 160'; rendered rate 160 within 10 % | both replies: was-set true, asked-cap 160, command 't.MaxFPS 160', problems []; rate 160.1 fps in all three takes (80-81 frames per 500 ms) | holds: the run is read |
| S0 (firstaim1's) | 'session ... starting'; '(NativeLocal, v65): 34 setup steps ran in-game'; reenter line; no ENDED | starting line 1; line 11 says **35** setup steps (359 ms); reenter line 59; 'ENDED' 0 times | **fails by the letter** on the step count (35, not 34). firstaim1 itself also logged 35 (hands-off-firstaim1.txt line 11) while sprintfacts2 at 00:17 logged 34: the build gained a step between the terms' writing and both runs. Not explained away: the term names a build that did not run |
| G1 | rifle newly taken: script 3 BP_AR_Heavy_C, returned, taken, no adapter errors; script 4 started, in-hand BP_AR_Heavy_C | script 3: weapon-class BP_AR_Heavy_C, Store.Item.AR.Burst split 8, money 9000 -> 5800, returned true, taken true, adapter-errors []; script 4 started true, in-hand BP_AR_Heavy_C | holds |
| G2 | sniper newly taken via the other body and the swap | script 13: BP_Sniper_BoltAction_C, to-body 1, split 1, cost 5500, returned true, taken true, held-by-other-body 1, swap 'scheduled'; split 0 cost 15700 affordable false; money 9000 -> 3500; script 14 started, in-hand sniper; script 15 events: '[450] swap (give-sniper-boltaction): ... in hand BP_Sniper_BoltAction_C' | holds |
| V | takes 5, 15, 22: why duration, presses sent, 3 aims, given class, state-at-press 4, frame-longest <= 20 ms, errors empty | all three: duration (5603, 5603, 5602 ms), press-source sent, 3 aims, class as given, state 4, frame-longest 7-8 ms, errors [], missing [], dropped 0 | holds |
| N | weapon-done, sight-half, sight-full, lag, gap-largest, snap per aim | see the table below; lag -6/-7/-7 (rifle), -12/-13/-12 (sniper), -12/-13/-12 (again); gap-largest 0.068-0.114; snap false everywhere | written down |
| OUTCOME A | aim 1 gap >= 0.8 and sight-half >= 100 ms after aim 3's, aim 3 gap < 0.3 | aim 1 gap 0.105 (rifle), 0.070 (sniper); sight-half 94 vs 93, 105 vs 112 | not met |
| OUTCOME B | every aim of both new takes gap < 0.3 and lag within +-20 ms | gap max 0.114; lag -6 to -13 ms | **holds: not reproduced** (at 160 as at 240) |
| OUTCOME C | G1, G2 or V fails | none fails | not met |
| Contrast (script 22) | gap < 0.3, lag within +-20 | gap 0.068-0.082, lag -12/-13 | holds (as expected) |
| A1 | only if firstaim1 was judged and shows the first-aim lag at 240: (a) < 40 ms here vs > 100 there; (b) > 100 here too; (c) firstaim1 shows no lag | firstaim1 (judged, FIRST-PRINCIPLES.md 1499) lag -4 (rifle), -18 (sniper) on aim 1 | **(c)**: nothing to compare; A1 cannot decide whether the lag goes with the frame's time slice |
| A2 | written down: aims 2 and 3 and the weapon's aim-in times beside firstaim1's | see the table below | written down |
| S9 | closed by the runner; settings line; no newer crash folder (with firstaim1's: 30 s lines twice, completed line, blackbox, two leaves, disposed) | 'game still running 30 s after leaving the range' lines 55 and 124; 'session firstaim2 completed with the game still running' line 126; 'game exit code 0xFFFFFFFF at 00:45:23 (closed by this runner)' line 129; 'saved settings unchanged' line 138; read-blackbox.py: 'exit path: NOT OBSERVED: the process was killed or terminated itself without unloading', no 'unhandled' anywhere; read-crash-dump.py list: newest folder 2026-11-29 01:31, older than the run; two 'stage: leave' (47, 116); scripts 11 and 28 disposed true | holds |

Written down (firstaim1's list): facts per take: rifle first-raise 0.75 s, raise 0.60, ads-in 0.22, equipped-before 0 at the take's start
(the weapon was in state 3, equipping, on the take's first row at 0 ms and ready, state 4, at 9 ms); sniper first-raise 1.35 s, raise 1,
ads-in 0.30, equipped-before 1; ForceFirstTimeEquipAnims 1. Rifle aim 1 press: give answered 00:42:59.612, aimsoon answered 00:43:00.422, press
503 ms after the take start, so about 1.3 s after the give (INFERRED from transcript times). Montages none, anim-changes 0, loads 0 in every
aim; parts-changes 2 per sniper aim, 0 per rifle aim (the same at 240). The pistol probe at the re-entry (logs/feel-firstaim2-aim-reentry.json,
695 rows) ran at 00:44:07, before the second cap stage at 00:44:14: not at the 160 cap; not read.

## 160 against 240, per weapon and aim

Times in ms after the press (aim-in) or after the release (aim-out), resolved to the rendered frame: 6.25 ms at 160 (firstaim2),
4.2 ms at 240 (firstaim1). Weapon = GetOwnerViewStateADSProgress reaching 0.999; sight = pawn.GetADSFrac reaching 0.999 (aim-in) or 0.001
(aim-out). "Lag > 30" checks, at levels 0.1 to 0.9, the time the sight reaches the level minus the time the weapon does. Step = the largest
change of the sight between two consecutive frames as a share of its travel 0 to 1. Backward = frames on which the sight fraction moves
against its direction (press to release, release to +700 ms), and frames on which the screen offset's magnitude (optic-x, optic-y) does.

| weapon, aim | weapon in 160 / 240 | sight full 160 / 240 | weapon out 160 / 240 | sight out 160 / 240 | step in 160 / 240 | step out 160 / 240 | largest sight-behind-weapon, in / out, 160 vs 240 | backward |
|---|---|---|---|---|---|---|---|---|
| rifle 1 (new) | 231 / 225 | 225 / 221 | 194 / 192 | 194 / 187 | 0.065 / 0.056 | 0.072 / 0.050 | 19, 25 vs 17, 17 | none |
| rifle 2 | 231 / 225 | 226 / 221 | 193 / 192 | 193 / 187 | 0.066 / 0.057 | 0.072 / 0.058 | 19, 20 vs 16, 17 | none |
| rifle 3 | 231 / 225 | 224 / 221 | 193 / 191 | 193 / 187 | 0.066 / 0.042 | 0.074 / 0.048 | 19, 19 vs 17, 17 | sight none; offset magnitude 26 reversals of at most 0.0002 (of 0.21) in the 700 ms after release, at 160 only |
| sniper 1 (new) | 305 / 305 | 293 / 287 | 113 / 109 | 131 / 125 | 0.052 / 0.038 | 0.114 / 0.069 | 12, 19 vs 16, 20 | none |
| sniper 2 | 307 / 305 | 294 / 288 | 113 / 108 | 131 / 125 | 0.051 / 0.032 | 0.104 / 0.103 | 20, 26 vs 12, 25 | none |
| sniper 3 | 306 / 305 | 294 / 288 | 113 / 109 | 125 / 126 | 0.051 / 0.032 | 0.111 / 0.071 | 20, 26 vs 13, 20 | none (one offset reversal of 0.0001 at 240) |
| again 1 (not new) | 306 / 304 | 294 / 292 | 113 / 108 | 132 / 120 | 0.053 / 0.056 | 0.112 / 0.121 | 19, 25 vs 13, 21 | none |
| again 2 | 306 / 304 | 293 / 292 | 112 / 108 | 131 / 120 | 0.051 / 0.059 | 0.108 / 0.070 | 19, 19 vs 13, 21 | sight none; offset 3 reversals of at most 0.0001 on aim-in at 160 |
| again 3 | 306 / 304 | 294 / 291 | 113 / 109 | 132 / 121 | 0.051 / 0.061 | 0.101 / 0.125 | 19, 19 vs 12, 21 | none |

MEASURED (an.py and an2.py over the collect pages). The reader's own sight-full (all rows, not one per frame) differs by at most 2 ms
(rifle aim 2: 224 against 226). What differs between 160 and 240: every time is longer at 160 by 0 to 12 ms, about one to two rendered
frames (weapon in +6 ms rifle, +0 to +2 sniper; sight full +3 to +6; sight out +7 rifle, +5 to +12 sniper); the largest per-frame step of
the sight is larger at 160 on most aims, as a longer frame would give (INFERRED). The first aim is no different from the second and third
at either rate. No lag of the sight behind the weapon reaches 30 ms (largest 26 ms on the sniper's aim-out at 160, 25 at 240); the sight
fraction never goes backward; the screen offset's reversals are 0.1 % of its travel or less. Sniper aim-out: the sight trails the weapon
by 12-19 ms at 160 and 12-17 at 240 at the 0.001 threshold, at both rates.

## The owner's own case, logs/aim-watch-1.json, against firstaim2

The recording (MEASURED, its rows; columns ms, right, left, sight, aim, weapon-aim, fov, weapon-state, weapon, body): 14999 samples in 60 s
(about 4 ms apart), rows written only when a value changes (894 rows). Its "sight" is pawn.GetADSFrac (mod/probe/aim-watch.js line 54), the
same quantity as the probe's sight column.

- Rifle (weapon 3, BP_AR_Heavy_C, body 0): appears at 6833 ms in state 3 (equipping), ready (4) at 7574 (741 ms, the 0.75 s first raise);
  right button down at 8187, 613 ms after ready and 1354 ms after the weapon appeared; held to 10041 (1854 ms). Weapon-aim rises in even
  steps of about 0.019 per 4 ms and reaches 1 at 8407 (220 ms); the sight stays at 0 with no row in between and is 1 on the row at 8566
  (379 ms): lag +159, a one-sample jump from 0 to 1.
- Sniper (weapon 5, body 1, reached by the body change at 17254 with state 4 already): press at 17675, 421 ms after the body change; weapon-aim
  0.875 at 17938 with the sight still 0; the sight 0.704 at 17942 (267 ms), 0.999 at 17975 (300 ms) with the weapon 1 at 17975.

What distinguishes it from firstaim1/firstaim2 in the columns: the same two weapons and the same ways of taking them (a new rifle on body 0
equipping through state 3; a sniper on the other body reached by the swap); the probe's rifle press was also about 1.3 s after the give
(INFERRED from transcript times), and the probe's rifle take also began in state 3. What differs: the owner's presses were their own mouse
(the probe's are sent; press-source 'sent'), the owner held the rifle aim 1854 ms against the probe's 600, and the owner's sniper press came
421 ms after the body change against about 2 s in the probe (the swap at +450 ms after the give, the aimsoon word about 2 s after the give,
the press 504 ms into the take; INFERRED from the transcript and events). Columns the owner's recording lacks: frame number, optic offsets,
equipped-before, parts and animations, so nothing in it says which of these is the cause.

Does firstaim2 reproduce the delayed-then-snapping sight? **No.** Owner's new rifle: weapon 220 ms, sight 0 until 379 ms, then 1 at once;
firstaim2's new rifle: weapon 231 ms, sight half at 94 ms and full at 225 ms, rising with the weapon (largest per-frame step 0.065). Owner's
sniper: sight 0 until 267 ms while the weapon reached 0.875; firstaim2's: sight half at 105 ms, full at 293, lag never above 20 ms.

## Open, not read

- The snapshot pages (scripts 9-10, 19-20, 26-27) and their curves at 0, 100, 200, 300, 450 ms: firstaim1's terms ask for them only under
  OUTCOME A, which did not occur.
- The pistol re-entry probe (logs/feel-firstaim2-aim-reentry.json and .p1): ran before the second cap stage; not read.
- The blackbox's 7522 exceptions reaching structured handling and 6 hitches of 25 ms or more over the session: not read beyond the exit path.
- Script 2's list (store offers): printed by the reader, not checked against firstaim1's.
- S0's step count: the build ran 35 setup steps in both firstaim1 and firstaim2; which step was added after sprintfacts2 (34) is not read here.
- Whether the lag goes with the frame's time slice (A1) remains undecided: no scripted run has yet produced the lag at any frame rate.
