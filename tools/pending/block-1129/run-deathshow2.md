# deathshow2: judged by the letter of its terms (tools/pending/block-1129/runs.json, kit "deathshow2")

Session: logs/hands-off-deathshow2.txt, 23:52:43.757 'starting' to 23:56:39.993 'runner finished' (about 3.9 minutes; term "Time" is not a limit). No shot-deathshow2-*.png files exist and no term asks for one.
Clocks: each script has its own clock. The watch's kill hit is at 13459 (script 4 hits[5].at). The facts' kill-ms is 14212 (script 8 overview.report). The candidate's deaths[0].at is 14958 (script 7). Offsets of about 753 ms (facts minus watch) and 746 ms (candidate minus facts) are INFERRED from these three kill times. They fit the start times in the session log (facts start 23:55:22.092, watch start 23:55:22.906, candidate install 23:55:21.309).

## Verdicts

| term | verdict |
|---|---|
| 0 | holds |
| 1 | holds |
| 2 | fails (deaths-seen 2; one part undecidable) |
| 3 (DECIDING) | holds |
| 4 | holds |
| 5 | written down: no movement by the rule |
| 6 | written down: no movement by the rule |
| 7 | holds |
| 8 | fails (the watch has 1 pawn) |
| 9 | holds |

## Term 0
- hands-off log 23:55:54.766: "feedback-1: PASS"; 23:53:54.231 "feedback-1: rounds 12 -> 6".
- 23:55:41.034: "feedback-2: PASS"; 23:55:40.230 "feedback-2: rounds 12 -> 6".
- logs/feel-deathshow2-script-4-hit-reaction-watch-collect.json: hits-count 6 and dummy-hits 6. All six hits are victim-is-dummy true, pawn 0. Exactly one (hits[5], at 13459) has kill true. HOLDS.

## Term 1 (as deathshow1 term 1)
- hands-off log:
  - 23:52:43.757 'session deathshow2 starting'
  - 23:53:23.119 '(NativeLocal, v65): 34 setup steps'
  - 23:54:47.595 'reenter: second range entry completed its in-game setup'
  - 'game still running 30 s after leaving the range' at 23:54:41.519 and at 23:56:36.138. The second comes after the candidate's remove at 23:55:49.902.
  - 23:56:36.467 'completed with the game still running'
  - 23:56:39.940 'closed by this runner'
  - grep 'ENDED': 0 lines.
- python tools/read-blackbox.py logs/blackbox-deathshow2.bin prints "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading". The output contains no 'unhandled exception'. The controls print the same exit-path line (death65b, deathshow1).
- python tools/read-crash-dump.py list: the newest folder is 2026-11-29 01:31:13 (UE4CC-...11D3A683...). No folder is newer than the run's start (2026-11-29 23:52:43).
- HOLDS.

## Term 2 (the candidate)
Script 1 (logs/feel-deathshow2-script-1-dummy-client-copy-install-from-start.json):
- installed true, mode "from-start", attached true, acting true, writes 1.
- changed has one entry: role-before 3, role-after 1, why "seen by the scan", at 0. errors [].
- OK.

Script 7 (logs/feel-deathshow2-script-7-dummy-client-copy-report.json):
- writes 2: OK.
- **deaths-seen 2 (term asks 1): FAILS.** deaths has two entries, both at 14958 on the same pawn (..._2147474756). Both have role-before 1, write null, called "OnDeathBP by the lifecycle adapter" and role-after 1. graph-ran-in-call is 0 in the first and 1 in the second.
- deaths[0].role-before 1: OK.
- deaths[0].write null: OK.
- stopped null: OK.
- errors []: OK.
- scan-running true: OK.
- changed[1] (dummy 1, ..._2147473411): at 16603, role-before 3, role-after 1, role-now 1.
- The bound "0 to 260 ms after it was first seen in the watch" is UNDECIDABLE from the files. The watch never saw dummy 1 (script 4 pawns has 1 entry; see term 8).
  - Read instead in the facts, INFERRED through the offset: the facts first saw dummy 1 at seen-ms 15811 (script 8 overview dummies-seen[1]). Its local-role turns 1 at facts 15857, which is 46 ms later. 16603 − 746 = 15857 (INFERRED).
- lingering-dead 1. changed[0] role-now 1 (dummy 0 still Role 1 at report time). This is read as deathshow1 (e'): the range's removal of the old body did not happen under Role 1.

Script 15 (logs/feel-deathshow2-script-15-dummy-client-copy-remove.json):
- disposed true, unwrapped true, restore-errors 0: OK.
- restored 2 = 1 + restored-dead 1: OK.
- gone 0 + restored-dead 1 = 1: OK.

Term 2 FAILS on deaths-seen 2 (the letter asks 1). The terms give no meaning clause for a term-2 failure.

## Term 3 (DECIDING): hp falls on each of the six shots
Script 4 + script 5 watch rows, pawn 0, column hp:
- 100 at 0
- 91 at 8967 (frame 24360)
- 82 at 9856
- 72 at 10756
- 46 at 11659
- 20 at 12555
- 0 at 13461

This is the same sequence as the control death65b (100 -> 91 -> 82 -> 72 -> 46 -> 20 -> 0). Each step falls 0 to 5 ms after a hit's 'at' (8968, 9855, 10754, 11654, 12555, 13459). feedback-2 PASS. The facts agree: dummy 0 hp changes at 9718, 10610, 11507, 12418, 13313 and 14212 to the same values.

HOLDS. Idle and hit are therefore read.

## Term 4: Role as read
Facts (scripts 8 to 11, 865 rows; scripts 12 and 13 have 0 rows):
- Dummy 0: local-role 1 in all 808 of its rows (ms 1 to 16674). remote-role 1 and fixed-tick-auth 1 in every row.
- Dummy 1: 57 rows (15811 to 16707). local-role 3 in 3 rows (15811, 15827, 15844, within its first 33 ms), then 1 in all 54 rows from 15857. remote-role 1 in every row.
- HOLDS, so terms 5 to 9 are read.

## Term 5: idle (written down, judged by the rule: more than 0.5 cm in five or more consecutive samples)
- Facts rows of dummy 0 before the first hit (ms < 9718, 465 rows, gaps 12 to 113 ms): the largest change between consecutive rows in head-x/y/z or pelvis-x/y/z is 0.2 cm. Longest moving run: 0.
- Watch: quiet-windows 20, windows 32 (script 4). The watch has 102 rows before the kill hit and no pair of rows in consecutive frames (frame gaps 9 to 244 before the first hit). Its rows are kept only when something changed (INFERRED from threshold-cm 0.5 and the frame gaps). So the longest run of consecutive frames moving more than 0.5 cm is 0.
- By the rule: no movement in idle.
- See observation 1: the pose does drift slowly by several cm.

## Term 6: hit (written down)

| hit at | montages-started | post-600 (head, spine_03, pelvis, hand_r, foot_l, mesh-origin, actor) | watch rows in 600 ms | longest run of consecutive frames moving more than 0.5 cm |
|---|---|---|---|---|
| 8968 | [] | 0.71, 1.01, 1.08, 1.01, 0.3, 0, 0 | 2 | 0 (frame gaps 71) |
| 9855 | [] | 4.3, 4.26, 4.53, 3.69, 0.46, 0, 0 | 8 | 0 (gaps 9 to 65) |
| 10754 | [] | 2.53, 2.2, 2.35, 2.26, 0.96, 0, 0 | 7 | 0 (gaps 9 to 46) |
| 11654 | [] | 2.39, 3.28, 3.68, 2.91, 1.16, 0, 0 | 9 | 0 (gaps 10 to 38) |
| 12555 | [] | 1.64, 2.18, 2.58, 2, 0.33, 0, 0 | 7 | 0 (gaps 15 to 52) |

- Facts rows in the 600 ms after each hp step: largest per-row change 0.1 / 0.3 / 0.3 / 0.3 / 0.2 cm. Longest run 0 in each.
- No montage started on any hit and no run of movement, as in the control.
- The post-600 values are not 0, where the control's were all 0. The watch's own per-point summary gives post-600-median against idle-600-max as −0.47, −0.31, 0, −0.18, −0.06. These values are no larger than the idle drift.
- By the rule: no hit reaction.

## Term 7: the death (deathshow1 terms 3, 5, 6, 7)

**deathshow1 term 3**, logs/feel-deathshow2-death-status-4.json:
- remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0, pending 0, plain-event-calls 0.
- hands-off 23:55:52.995: "call 1: ... delay=47 ms outcome=the death routine ran and made the event call". 47 ms is within 0 to 750.
- HOLDS.

**deathshow1 term 5**:
- The facts' first montage row is 14245 (montage index 0 = AN_Shared_Stand_Death_Forward05_3P_Montage, from script 8 overview.montages). That is 33 ms after kill-ms 14212.
- montage-at rises from 0.004 to 0.708 over 45 consecutive rows (14245 to 14948).
- Watch script 4 hits[5].montages-started: AN_Shared_Stand_Death_Forward05_3P_Montage, after-ms 35, not weapon-draw.
- HOLDS.

**deathshow1 term 6** (deciding there):
- Within the montage rows (14245 to 14948, 45 rows), head or pelvis changes by more than 0.5 cm from the previous row in 43 consecutive rows (the run ends at 14948).
- Examples:
  - head-x −0.2 (14245) to 118.7 (14948)
  - head-z 66.7 to 10.0
  - pelvis-z 4.9 to −29.1
- The control death65b had zero moving rows.
- Watch (written down): between the kill hit 13459 and the watch's first physics-1 row (14209), the longest run of consecutive frames moving more than 0.5 cm is 80 frames, ending at 14130.
- The kill hit's post-600 values: 76.39, 64.53, 53.82, 70.34, 28.59 (control 6.1 / 12.4 / 16.1 / 23.9 / 45.5).
- HOLDS: there is movement.

**deathshow1 term 7**:
- physics goes 0 to 1 at facts 14965, which is 753 ms after kill-ms (within 450 to 900).
- 14965 is the first row after the last montage row (14948).
- physics stays 1 in every later row of dummy 0, to 16674.
- montage-at in the last montage row: 0.708 (death65b 0.528, death2 0.704).
- HOLDS.

## Term 8: exactly one new dummy at 1,497 ms within 60
- The script-4 watch has pawns: 1 entry (only ..._2147474756) and events: 1 entry. The term asks for exactly 2 pawns, so it **FAILS by the letter**.
- The facts' dummies-seen has 2 entries. The second is seen-ms 15811, which is 1,599 ms after the facts' kill-ms. Read on the facts' own clock, that is outside 1,437 to 1,557.
- The watch's pawn-0 hp column turns from 0 to 100 at 14955 (armour 50 at 15056). That is 1,496 ms after the kill hit, while the pose columns stay on the corpse (head 191.7, 4.7, −76.1).
- The facts' dummy-0 hp turns to an error at 15714 (avatar-state null), 1,502 ms after kill-ms.
- INFERRED: the avatar-state passed to the new dummy at about 1,497 ms as in the control. The watch kept following the lingering old body (lingering-dead 1) and did not register the new pawn.
- deathshow1's watch also lists 1 pawn (logs/feel-deathshow1-script-4-hit-reaction-watch-collect.json). The control death65b lists 2 (second at 14958, kill 13461).
- Written down: dummy 1's weapon-draw rows (facts) do not move under Role 1. head-z 41.4 to 41.7. The only rows moving more than 0.5 cm are the 2 rows under Role 3 (15827, 15844). After that, head (10.3, 2.7, 41.7) is constant in all 54 Role-1 rows, while montage-at rises from 0.19 to 1.191. Control death2: head-z 80.3 to 69.3.

## Term 9: census and facts stop
- Both census lines in the hands-off log, 23:54:01.158 and 23:55:56.120: "instances in the range world still on an image table: 0 (must be 0: holds)".
- Script 14: removed true.
- HOLDS.

Written down (deathshow1 term 10 columns), from the facts:
- extra-0 (pawn+0x4f0): 0 in all 808 rows of dummy 0, through the death. It is 1 in dummy 1's rows.
- extra-1: 0 everywhere.

Dummy 0's montage rows:
- tick-option 0
- pause-anims 0 (it becomes 1 from the physics row 14965 on)
- no-skeleton-update 0
- update-rate-opt 0
- recently-rendered 1
- mesh-tick-on 1
- anim-rate-scale 1
- fixed-tick-auth 1

Dummy 1's draw rows have the same values: 0/0/0/0/1/1/1.

Dummy 0's rows before the kill have the same values, except that recently-rendered takes both 0 and 1.

## Outcome by MEANING
- **(a) occurred**: 3 and 7 hold with movement. The Death montage moved the pose in 43 consecutive 16 ms rows, and physics followed the montage's end at 753 ms.
- **(e) also occurred**: 8 fails (the watch has 1 pawn) and lingering-dead is 1. This is read as deathshow1 (e) and (e').
  - The corpse stayed in the world under Role 1 (restored-dead 1, gone 0 at the remove).
  - Under (e), a setup step may not use this order until the removal is read.
- (b) did not occur by the rule (5 and 6 show no movement).
- (c) did not occur (3 holds).
- (d) did not occur (7 holds).
- (f) did not occur (1 holds).
- Term 2 fails on deaths-seen 2. The terms give no meaning for that.

## Observations (not foreseen by the terms)
1. **The living Role-1 dummy's idle pose drifts slowly.** It stays below the rule's per-sample threshold, so the rule does not count it as movement.
   - Before the first hit:
     - watch head-x −5.4 to −0.7, head-y −4.4 to −1.3, head-z 65.6 to 69.0
     - facts head-x −5.5 to −0.6, head-z 65.6 to 69.1
     - 46 watch rows in 9 s
   - The control death65b has six pawn-0 rows in 12.5 s with head-z 68.1.
   - The rule (0.5 cm per sample) does not count a drift of about 0.2 cm per 16 ms row. The change against the control is still real in the numbers.
2. **The candidate recorded two deaths for one kill** (deaths-seen 2), both at 14958 on the same pawn. graph-ran-in-call is 0 in the first and 1 in the second. The bridge's status 4 shows rings 3, calls 1 and repeats 1.
3. **Dummy 1's weapon-draw pose froze once its Role became 1.** montage-at kept advancing from 0.19 to 1.191 while head stayed at (10.3, 2.7, 41.7). The death montage on dummy 0 under Role 1 moved. A Role-1 pawn spawned and drawing does not.
4. **The watch did not register the new pawn**, but its pawn-0 hp column switched to 100/50 at 1,496 ms. The watch probably reads hp through the avatar-state, which moved to the new dummy (INFERRED).
5. **The death-facts recorded 24 montage-weight errors** (report.errors, "function is not defined on type ABP_SpectreCharacter_3P_C") and cell-errors 229. montage-weight was already listed in names-not-found at the facts' start.
6. **The blackbox records 7979 handled exceptions.** The last ones are at +190.9 s, at game+0x396ae36 and 0x6612e32c, just after 'command recoverystop' (the leave). The controls have 11207 (death65b) and 8705 (deathshow1). There is no crash folder.
