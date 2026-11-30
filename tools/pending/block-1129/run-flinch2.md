# Run flinch2: judged against its written terms

Terms: tools/pending/block-1129/runs.json, entry kit "flinch2". It refers to flinch1's terms (same file, kit "flinch1"), with flinch2's script numbering: 1 client-copy install-from-start, 2 flinch install, 3 watch start, 4 to 7 watch collect, 8 flinch report, 9 watch stop, 10 flinch remove, 11 client-copy report, 12 client-copy remove. All files below are under logs/ unless stated.

## Verdict

| Term | Verdict |
|---|---|
| T0 | holds |
| T1 | holds |
| C0 | holds |
| T2 | holds |
| T3 (deciding) | holds |
| T4 (deciding) | holds |
| T5 (deciding) | holds, with a difference written down (no second pawn in the watch) |
| T6 | holds |
| T7 | holds |
| Time | about 3.9 min (not a limit) |

Outcome: (a). flinch1 ended in outcome (2): its montages started, and post-600 was 0 for all five hits. Here T3 holds. By the terms, the flinch montage is the Blueprint's own and shows when the dummy's mesh takes the client branch; the Role 3 server branch is what hides it.

## Session

- hands-off-flinch2.txt line 1, 00:00:52.787: 'session flinch2 starting'. Line 151, 00:04:45.104: 'session flinch2 completed with the game still running'. The game was closed by the runner (line 154, exit 0xFFFFFFFF, 'closed by this runner'). Line 161: 'saved settings unchanged'. Line 162: 'runner finished'.
- Time: 00:00:52.787 to 00:04:48.629 is 3.93 min. The terms expected about 5 min and set no limit.
- runner-flinch2.err: 0 bytes.

## T0: holds

- hands-off line 35 (feedback-1) and line 99 (feedback-2) both read 'rounds 12 -> 6'.
- script-4 (feel-flinch2-script-4-hit-reaction-watch-collect.json) `hits`: 6 entries, all `victim-is-dummy` true. Exactly one, hit 6 at 13465, has `kill` true.
- The hp falls on each shot, so the T0 caveat does not apply. Pawn 0's watch rows (script-4 and script-5 rows, hp/armour columns) read 100/50 before hit 1, then 91/33, 82/16, 72/0, 46/0, 20/0 and 0/0 after the six hits.

## T1: holds

- Line 1: 'session flinch2 starting'.
- Line 32: '(NativeLocal, v65): 34 setup steps ran in-game in 313 ms'.
- Line 62: 'reenter: second range entry completed its in-game setup'.
- 'game still running 30 s after leaving the range' appears twice, at lines 58 and 149.
- Line 151: 'session flinch2 completed with the game still running'.
- 'ENDED' count in the log: 0.
- `python tools/read-blackbox.py logs/blackbox-flinch2.bin` prints 'exit path: NOT OBSERVED: the process was killed or terminated itself without unloading'. That is an 'exit path:' line, and the output has no 'unhandled exception'. The runner killed the process itself (line 154).
- `python tools/read-crash-dump.py list`: the newest folder is 2026-11-29 01:31:13. The run started at 00:00:52 on the night of 2026-11-29/30 (INFERRED date 2026-11-30 from the block window), so no folder is newer than the run.

## C0 (client copy ran): holds

- script-1: `installed` true, `mode` "from-start", `role-before` 3 and `role-after` 1 for the dummy _2147474622.
- script-11: `stopped` null, `errors` [], `writes` 2. `changed` lists the watched dummy BP_Spectre_Bot_ShootingRange_Dummy_C_2147474622 (the same name as script-3 `dummy`) with `role-after` 1 and `role-now` 1. It also lists a second dummy, _2147473288, at 16602 (role 3 to 1). `lingering-dead` is 1.
- script-12: `disposed` true, `restore-errors` 0, `restored` 2, `restored-dead` 1.

## T2 (candidate ran whole): holds

- script-2: {installed:true, version:1, attached:true, chained:true, adapter-version:4}.
- script-8 counters: `active` true, `halted` false, `halt-reason` null, `errors` [], `earlier-errors` 0, `attached` true, `chained` true.
- script-8 hit counts: `hits-seen` 6, `broadcasts` 5, `skipped-kill` 1, every other skipped-* 0, `heard` 5, `heard-outside` 0.
- recent rows 1 to 5: `called` 'take-point-damage', `heard` 1, `bound-before` 1, gates.is-alive 1, `with.bone` ''.
- recent rows 1 to 5, gates.local-role is 1 in every row. That is the client copy's write; in flinch1 it was 3 (feel-flinch1-script-7-dummy-flinch-report.json).
- with.damage is 26 in each of rows 1 to 5. feedback-2-adapter recent shows health+armour lost per hit as 9+17, 9+17, 10+16, 26+0 and 26+0, which is 26 each time.
- with.direction norms are 0.9999, 1.0002, 0.9997, 0.9998 and 1.0004, so each is a unit vector.
- recent row 6: `kill` true, `called` 'nothing', `why` 'kill'.
- The flinch remove (script-10 in this numbering) is {"disposed":true}.

## T3 (the flinch, deciding): holds

### Sources

- script-4 summary `hits`.
- Rows of scripts 4 and 5. script-4 has `next` 266 of `total` 471, and script-5 has `next` 471, so every row was read.
- script-6 and script-7 have empty rows (next 471 of total 471). Nothing is "not read".

### Per-hit numbers

`montage` in the rows is an index into script-4 `montages`: 0 is AN_Shared_Flinch_Backward_3P_Montage and 1 is the death montage.

| Hit | at (ms) | montages-started | after-ms | restarted | recent row k after.montage | rows in at..at+600 | longest run of moving rows (frame step ≤3, a bone point >0.5 cm) | max of post-600 first five |
|---|---|---|---|---|---|---|---|---|
| 1 | 8973 | AN_Shared_Flinch_Backward_3P_Montage | 1 | false (montage-at-hit null) | same | 25 | 7 | 7.8 (head) |
| 2 | 9864 | same | 1 | true (was active) | same | 31 | 7 | 8.36 |
| 3 | 10764 | same | 1 | false (montage-at-hit null) | same | 24 | 6 | 6.95 |
| 4 | 11665 | same | 0 | true | same | 27 | 9 | 8.9 |
| 5 | 12565 | same | 0 | true | same | 30 | 10 | 9.69 |

Reading of the table:

- (a) holds for all five hits. Each montage name contains neither 'Death' nor 'WeaponDraw', and every after-ms is between 0 and 50.
- (b) holds for all five hits. Each has a run of at least 3 consecutive moving rows (the shortest is 6), and each largest post-600 value is at least 1.0 cm.
- Counted by tools: scratchpad script judge-1129/flinch2.py, reading the five bone points (the head, spine_03, pelvis, hand_r and foot_l columns; not mesh-origin and not actor).

### Control

flinch1 (feel-flinch1-script-3-hit-reaction-watch-collect.json): the same montage started 0 to 1 ms after each of the five hits, but post-600 was [0,0,0,0,0] for every non-killing hit.

## T4 (no extra damage, deciding): holds

- Pawn 0's rows between hit k and hit k+1 each hold exactly one hp/armour pair: 91/33, 82/16, 72/0, 46/0 and 20/0. After the kill hit the pair is 0/0, at row 13499.
- These pairs equal death65b's and do not change between hits.
- hands-off line 99: 'damage notifications 6'.
- After the last hit, the rows show 100/0 at +1496 ms and 100/50 at +1596 ms. This is after hit 6, not between hits; see the observations.

## T5 (kill and respawn): holds for this run's question; a difference is written down

### Holds

- Kill hit (script-4 hits[5]): `kill` true, `montages-started` AN_Shared_Stand_Death_Forward03_3P_Montage at after-ms 34. The limit is 0 to 100; death65b had 39.
- Physics: in pawn 0's rows it goes 0 to 1 first at +641 ms after the kill hit (row 14106). The window is 450 to 900, and death65b had 613. It stays 1 to the last row at +1596.
- Status 4 (feel-flinch2-death-status-4.json): remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0, pending 0. hands-off line 133: 'the death routine ran and made the event call'.
- Written down: montage-at-hit for the kill is null, so no flinch montage was active at the kill.

### Written down, not failed

The terms say a difference under Role 1 is written down here, not failed. script-4 `pawns` has 1 entry, not 2: no second pawn at 1,300 to 1,800 ms, where death65b had one at +1,497.

- script-9 also shows `pawns` 1.
- Pawn 0's rows end at 15061 (+1596). In those rows hp goes to 100 at +1496 (row 14961) while physics is still 1, and armour goes to 50 at +1596.
- The client copy's report (script-11) lists a second dummy, _2147473288, changed at its own clock 16602, and `lingering-dead` 1.
- INFERRED: under Role 1 the respawned dummy was not picked up as a new pawn by the watch, and the dead body stayed in the world. This is deathshow2's question.

## T6: holds

- hands-off line 99 (feedback-2), exactly: 'rounds 12 -> 6; ... damage notifications 6; interface sounds 8 (S_HitMarker_Armor, S_HitMarker_Armor, S_Break_Armor, S_HitMarker_Armor, S_HitMarker_Body, S_HitMarker_Body, S_HUD_Kill_2ndBody, S_HUD_Kill_Trial_Epic_Kill1)'.
- Line 101: 'damage feedback from the range setup (feedback-2): PASS'.
- feedback-1 is the same text (line 35), with PASS at line 37. No extra sounds.

## T7: holds

hands-off lines 49 and 140 both read 'instances in the range world still on an image table: 0 (must be 0: holds)'.

## Measured, written down (not pass/fail)

- gates rows 1 to 5: first-person 0, locally-controlled 1, player-controlled 0, bot-controlled 1, local-role 1.
- hit-flag before each hit:
  - Row 1: 0, then 1 after.
  - Rows 2 and 3: 1.
  - Rows 4 and 5: 0. flinch1's terms expected 1 from the first hit on.
  - It is 1 after every hit.
- before.montage: none, Flinch at 0.892, none, none, none.
- Montage names seen (script-4 `montages`): AN_Shared_Flinch_Backward_3P_Montage and AN_Shared_Stand_Death_Forward03_3P_Montage. flinch1 saw Forward01 and AN_AR_Standard_WeaponDraw_3P_Montage as well.
- Watch frames/ended-ms: 4688/18754 = 0.25, the same as death65b's 0.25.
- per-point (script-4):
  - head: idle-600-max 2.89, post-600-median 8.36, post-600-max 9.69.
  - spine_03: idle max 2.6, post max 5.58.
  - pelvis: idle max 2.58, post max 4.32.
  - hand_r: idle max 2.54, post max 4.57.
  - foot_l: idle max 0.52, post max 1.16.
  - mesh-origin and actor: 0.
- pawn-yaw -90 and with.direction about (-0.32, 0.93, -0.18) on every hit.

## Observations the terms did not foresee

1. Under Role 1 the idle dummy drifts. The 45 rows before hit 1 each differ from the previous row by 0.5 to 0.6 cm, and idle-600-max is about 2.6 to 2.9 cm on head, spine, pelvis and hand. In flinch1 the figures were 0. The idle rows are sparse, with frame steps much larger than 3 (for example 22588 to 22626 to 22696), so they never form the 3-consecutive-row runs of T3 b. The flinch post-600 values (6.95 to 9.69 cm on the head) are well above the idle maximum.
2. The respawn under Role 1 differs from death65b. The watch saw no second pawn. In the old pawn's rows, hp and armour went back to 100/50 while that pawn stayed in physics. The client copy reports one lingering dead body, which its remove restored (restored-dead 1).
3. The death montage was Forward03 here and Forward01 in flinch1 and death65b. INFERRED: the death routine picks it at random.
4. hit-flag read 0 before hits 4 and 5, although flinch1's note expected it to stay 1.
5. read-blackbox reports 'exit path: NOT OBSERVED' because the runner killed the game at the end, as it states it does.
