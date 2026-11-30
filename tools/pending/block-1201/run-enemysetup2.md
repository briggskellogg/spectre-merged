# enemysetup2 judged by the letter (terms: tools/pending/block-1201/enemysetup2-run.json)

logs/series-enemysetup2.txt: series started 11:37:01, finished enemysetup2 11:41:48, series finished 11:41:56. All 18 script files, death status 1 to 4 and both census files are present.

**Verdict.** Every deciding term holds except **Y2(e), which fails by its letter**: the respawned dummy's armour goes 0 -> 50 at 15051 on the watch clock, 96 ms after it was first seen and before any hit, so its "health and armour change only at its hits" is not met. The same spawn-time fill is in enemy3's control (pawn 1 100/0 at 14957, 100/50 at 15055; pawn 2 the same), which was judged as holding. From the first hit on, every change is at a hit and the last is 0/0 at the kill hit. Under MEANING a failing deciding term takes the patch out. Applying that to a row that the control also has, and that the terms did not foresee, is the owner's call. I did not relax the term.

Helper scripts (scratchpad, not in the repo): C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\judge-enemysetup2\w.py, w2.py, w3.py, f.py. These are enemy3's scripts with the file numbers changed, plus w3.py, which counts samples in a row with no frame-gap rule, as enemy3's Y2(a) count did.

The files use three clocks:
- **Watch** (scripts 5 to 8): kill hits at 13454 and 30407.
- **Death-facts** (scripts 12 to 17): kill-ms 14214.
- **Step:** entry 1 (script 1) death-at 28794 and 45743; entry 2 (script 10) death-at 49137 and 66090.

## S0 setup: holds
- launcher-enemysetup2.txt has two lines that say "36 setup steps ran in-game", in 406 ms and 328 ms. No line says "Range setup stopped at step".
- hands-off line 81: "reenter: second range entry completed its in-game setup".

## S1 the step's reply: holds
range-setup-result.txt (entry 2):
- Line 27: `27 S mod/restore-local-kill-feed.js ok`. Directly after it, line 28: `28 S mod/restore-local-enemy-presentation.js ok {"ran":true,...`.
- The JSON has installed true, version 2, mode "at-hit", death-call-attached true, attached true, chained true, acting true, halted false, writes 0, changed [], errors [], adapter-version 3, feedback-version 4, replaced null and dummies 1. It has no "already-installed".

Entry 1, script 1: version 2, mode at-hit, active true, replaced null.

## K kill feed: holds
Scripts 2 and 11 each have:
- kills-seen 2, feed-calls 2, heard 2, errors [].
- recent: two rows, both sent true and heard 1. The victims are "Bot 1" and "Bot 2".

attached false and chained false, as expected. listening-huds is 1.

## C the step at each entry's end: holds
Scripts 1 and 10 each have halted false, errors [], adapter-errors 0, restored-late 0, lingering-dead 0, death-call-attached true, attached true, chained true and look-running true.

**bodies.** There are two bodies. Each has why "at a hit, before its flinch", phase restored, restored-why "physics on" and role-now "gone", with role 3 -> 1.

**flinch.recent.** All 10 rows with kill false have called take-point-damage, heard 1 and gates.local-role 1. skipped-halted is 0 and heard-outside is 0.

**Against the enemy3 control (writes 2, put-back 2, restored-physics 2, broadcasts 10, skipped-kill 2):** both scripts have the same values, and deaths-seen 4 (two per kill).

**restored-after-death-ms:** entry 1 657 and 657; entry 2 766 and 562.

No third dummy was hit: writes is 2 and there is no "living" body.

## Y0: holds
Script 5 hits lists 12 hits, all victim-is-dummy. Two have kill true:
- hit 6, pawn 0, at 13454
- hit 12, pawn 1, at 30407

Pawn 0's six hits come first.

## Y1 first dummy of entry 2: holds
The watch rows are all read: script 8 has next = total = 944.

**(a) Flinch.** For hits 1 to 5, montages-started is Flinch_Backward at after-ms 0, 0, 5, 1, 0. The longest moving run is 6, 7, 8, 6, 9. A run is a frame gap of at most 3 and a bone moving more than 0.5 cm, counted in the hit .. hit+600 window. The post-600 head values are 8.5, 7.82, 7.9, 8.16, 8.92 cm.

**(b) Death pose.** In the facts, Stand_Death_Forward05 runs from +45 to +734: 44 contiguous rows, with montage-at rising over 43 increments. The pose moves in 43 rows in a row: head-z goes 67.9 -> 11.3 and pelvis-z 5.6 -> -28.3, with local-role 1 throughout. The watch has 153 death rows, of which 152 move in a row.

**(c) Physics.** Physics comes on at +750, in the first facts row after the montage's last row (16 ms later). The montage's last row has montage-at 0.704.

**(d) Role.** local-role is 3 at +750, which is 0 rows after the first physics-1 row and before +1400.

**(e) New dummy.** dummies-seen has exactly one new dummy: dummy 1 at seen-ms 15810, which is +1596 after kill-ms. dummy 0 has gone-ms 15810.

**(f) hp.** The watch for pawn 0 reads 100/50, then 91/33 at 8966, 82/16 at 9858, 72/0 at 10753, 46/0 at 11658, 20/0 at 12554 and 0/0 at 13456. The hits are at 8966, 9858, 10753, 11657, 12554 and 13454.

## Y2 respawned dummy, pawn 1
**(a) Weapon draw: holds.** WeaponDraw runs from 14955 to 15917, with montage-at going 0 to 1.171. w3.py counts samples in a row without a frame-gap rule, which is the count enemy3 used. The bone moves more than 0.5 cm in 7 samples in a row (14960 to 15038), then 0.0 at 15051, then **54 in a row**, from 15055 to 15917 (minimum 0.63 cm). 54 is more than 5 and more than enemy2's 10. With the frame-gap-3 rule the longest run is 4, as in enemy3, where it was 3.

**(b) Flinch: holds.** The hits are at 22460, 23960, 29206, 29607 and 30007. Each starts Flinch_Backward at after-ms 0. Cut at the next hit, the moving runs are 6, 7, 9, 8, 6. The post-600 values are 8.5, 8.63, 11.52, 6.18 and 18.03 cm.

**(c) Death: holds.** Stand_Death_Forward02 starts 27 ms after the kill hit. It has 115 rows, from 30434 to 30937, and the pose run is 114 rows. Physics is on from 30941.

**(d) Third pawn: holds.** Pawn 2 is first seen at 31909, which is +1502 after 30407. Pawn 1's last row is at 31825.

**(e) hp: FAILS by the letter.** Pawn 1 reads:
- 100/0 at 14955
- 100/50 at 15051 (no hit)
- 91/33 at 22460
- 82/16 at 23960
- 72/0 at 29206
- 46/0 at 29607
- 20/0 at 30007
- 0/0 at 30408 (the kill hit is at 30407)

Every change from the first hit on is at a hit, and the value reaches 0/0 at the kill hit. The armour change at 15051 is not at a hit. In enemy3 the same thing happened at 15055, 98 ms after spawn.

## E1 entry 1, script 1: holds
dummies has 3 entries:
- dummy 0: seen-at 0, gone-at 30402
- dummy 1: seen-at 30402, gone-at 47400
- dummy 2: seen-at 47400

Respawn timing against the bodies' death-at:
- dummy 1: 30402 - 28794 (bodies[0] death-at) = 1608
- dummy 2: 47400 - 45743 (bodies[1] death-at) = 1657

Both are within 1400 to 1900. In flinch.recent, all 10 non-kill rows have gates local-role 1 and called take-point-damage. Entry 2 on the step's clock, written down only: 50804 - 49137 = 1667 and 67602 - 66090 = 1512.

## F damage feedback: holds
- hands-off line 35: "feedback-1: rounds 12 -> 6"; line 37: "(feedback-1): PASS".
- line 115: "feedback-2: rounds 12 -> 6"; line 117: "(feedback-2): PASS".

## X safety: holds
hands-off-enemysetup2.txt has these lines:
- line 1, "session enemysetup2 starting"
- lines 68 and 184, census "...: 0 (must be 0: holds)"
- lines 77 and 193, "game still running 30 s after leaving the range"; one comes after each leave
- line 195, "completed with the game still running"
- line 198, "closed by this runner"

No line contains ENDED. runner-enemysetup2.out line 205 says "saved settings unchanged".

read-blackbox has no "unhandled exception". It shows "exit path: NOT OBSERVED: ... killed or terminated itself without unloading", and its last markers are first-chance 0xc0000005 and 0xc0000096 at 251 to 272 s, which I wrote down only.

read-crash-dump list: the newest folder is 2026-11-29 01:31:13, before the run, so no dump was read.

## Written down only
**Death status 4:** remembered 2, calls 2, routine-rang 2, dropped 0. Status 2 is the same. Routine delays are 47 and 31 ms in both entries (lines 57, 61, 173, 177).

**Watch and death-facts errors:**
- Watch: 2 "GetTransform on invalid object" errors and read-failures 2.
- Death-facts: 555 cell-errors (montage-weight). It ended "after the kill" at 16723.

**Launcher:** the last line says "Game process ended at 17:00:00 with exit code 0xFFFFFFFF", a clock that does not match the runner's 11:41:45.

## Not foreseen by the terms
- **Y2(e) spawn fill.** The respawned dummy (and pawn 2) first read armour 0, then 50 about 96 ms later, with no hit. The terms' control enemy3 has the same rows. The term does not say whether a spawn-time fill counts as a change.
- **Y2(a) counting rule.** The term names no frame-gap rule for the draw count. Without it the count is 54; with gap at most 3 it is 4.
- **Hit spacing.** Hits 9 to 11 on pawn 1 are about 400 ms apart, so their 600 ms windows overlap the next hit. The cut-at-next-hit runs are given above.
- **Two terms that came out unchanged.** The step's reply reports dummies 1. Entry 1 and entry 2 each report restored-after-death-ms twice: 657/657 and 766/562.
