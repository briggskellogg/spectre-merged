# enemy3 judged by the letter (terms: tools/pending/block-1130c/enemy3-run.json)

The arrangement was install-at-hit. Per logs/series-enemy3.txt, the session ran from 01:16:43 to 01:21:16; it started at 01:16, not 01:27 as the task text said. Every term holds: Y0, Y1, Y2 (a) to (d) and the safety terms. **Meaning, first branch:** this arrangement shows the flinch and the death on every dummy and leaves the range's own removal and respawn alone. It is the one to make the step's default and prove through the setup.

Helper scripts (scratchpad, not in the repo): C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\judge-enemy3\w.py, w2.py, f.py

The files use three clocks. The watch (scripts 4 to 7) has the kill hits at 13460 and 31156. Death-facts (scripts 11 to 16) has kill-ms 14213. The candidate (script 9) has the death-at values 14959 and 32655.

## Safety: holds
- hands-off-enemy3.txt has these lines:
  - line 1, 'session enemy3 starting'
  - line 11, '35 setup steps ran in-game'
  - line 62, 'second range entry completed its in-game setup'
  - lines 58 and 180, 'game still running 30 s after leaving the range'; line 180 comes after the script-18 remove
  - line 182, 'completed with the game still running'
  - line 185, 'closed by this runner'
- No line contains ENDED.
- runner-enemy3.out line 194: 'saved settings unchanged'.
- Census lines 49 and 171: 'instances in the range world still on an image table: 0 (must be 0: holds)'.
- read-blackbox prints 'exit path: NOT OBSERVED: ... killed or terminated itself without unloading', with no 'unhandled exception'.
- read-crash-dump list: the newest folder is 2026-11-29 01:31:13, which is before the run.

## Y0: holds
In script-4 `hits`, 12 hits all have victim-is-dummy true. Two have kill true:
- hit 6, pawn 0, at 13460
- hit 12, pawn 1, at 31156

## Y1, the first dummy (pawn 0 / dummy 0): holds
- **Flinch.** Source: watch hits 1 to 5, with rows of pawn 0 from scripts 4 to 7. Script 7 has next = total = 952, so all rows were read.
  - montages-started is Flinch_Backward at after-ms 0, 0, 4, 4, 4. On hit 2, restarted is true.
  - The longest moving run (frame gap at most 3, a bone point more than 0.5 cm) is 6, 7, 8, 7, 9.
  - The largest post-600 value per hit is 8.5, 7.82, 7.82, 8.25, 8.98 cm.
  - The first hit already flinched, so role 1 at the hit was not too late. Facts rows: hp 91 with role 3 at 9720, then role 1 with montage 0 at 9731. Script 9: body 0 'at a hit, before its flinch', role 3 -> 1.
  - Script 9 flinch.recent rows 1 to 5: called take-point-damage, heard 1, gates.local-role 1.
- **Death pose.** Source: facts, dummy 0. Stand_Death_Forward05 starts at +48 and covers 45 contiguous rows. montage-at rises over 44 increments. The pose run is 44 rows: head-z 67.9 -> 7.4, pelvis-z 5.6 -> -30.7. local-role is 1 in all of them. The watch has 150 rows in a row.
- **Physics when the montage ends.** Physics goes 0 -> 1 at +766, in the first row after the last montage row (17 ms later). The last montage row has montage-at 0.717. Physics is 1 until the pending-kill error row at 15717; the row at 15812 is 'none'. Written down: role 3 at +799, 2 rows after physics came on.
- **One new dummy, old body gone.** Facts overview dummies-seen has 2 entries: dummy 0 gone-ms 15812, dummy 1 seen-ms 15812 (+1599, equal to the gone-ms). In the watch, pawn 1 is first seen at 14957, +1497 after the kill hit. No other pawn appears in that window.
- **hp.** Pawn 0 goes 100/50, 91/33, 82/16, 72/0, 46/0, 20/0, 0/0, changing only at the hits.
- **Damage feedback.** hands-off lines 37 and 101: '(feedback-1): PASS' and '(feedback-2): PASS'. Lines 35 and 99: 'rounds 12 -> 6'.

## Y2, the second dummy (pawn 1), from the watch: holds
- **(a) Weapon draw: holds.**
  - WeaponDraw rows run from 14957 to 15923, with montage-at going 0.019 to 1.171.
  - The largest bone step from the previous sample is over 0.5 cm in 7 samples (14965 to 15044) and is 0.0 at 15055. It is then over 0.5 cm in **54 samples in a row**, from 15060 to 15923 (863 ms, minimum 0.63 cm). That is longer than enemy2's 10.
  - Pawn 2's draw (32661 to 33619) has the same values.
- **(b) Flinch after each non-killing hit: holds.**
  - Hits at 23212, 24712, 29960, 30356, 30755. Flinch_Backward starts at after-ms 1, 5, 1, 1, 2.
  - Longest moving run within hit .. hit+600: 6, 5, 9, 8, 39.
  - Cut at the next hit instead: 6, 5, 9, 8, 6.
  - The largest post-600 value per hit is 8.54, 8.54, 11.52, 6.18, 51.27 cm. (enemy2: 0.)
- **(c) Death: holds.** Stand_Death_Forward02 starts 31 ms after the kill hit. Its 118 rows run from 31187 to 31689, with a pose run of 117 rows. Physics is 1 from 31693.
- **(d) Third pawn: holds.** Pawn 2 is first seen at 32657, which is +1501 after the kill at 31156. Pawn 1's last watch row is 32640. In script 9, body 1 is phase restored with role-now 'gone'. dummies has dummy 1 gone-at 34201 and dummy 2 seen-at 34201, on the candidate's clock.

## Not foreseen by the terms
- **Shots.** The second dummy took 26-damage body shots. Its hp/armour went exactly like the first's: 91/33 down to 0/0. It died on the sixth hit; in enemy2 it died on the third, from 74 head hits.
- **Hit spacing.** On pawn 1 the gaps are 1500, 5248, 396, 399 and 401 ms. Because hits 9 to 11 come about 400 ms apart, their 600 ms windows overlap the next hit. The window for hit 11 contains the kill, and its 39-row run includes the death.
- **Y2(a) with enemy1's frame rule.** Under F's frame-gap rule (gap at most 3), the draw's longest run is only 3, because most watch frame gaps there are 4. Y2(a) does not name that rule.
- **Second body's death timing.**
  - The death montage ended at montage-at 0.508; the first ended at 0.717.
  - Physics came on +537 after the kill hit (watch).
  - Script 9: restored-after-death-ms 545 for body 1 and 791 for body 0.
- **Candidate (script 9).** halted false, errors [], adapter-errors 0, writes 2, put-back 2. deaths-seen 4 (two per kill), restored-physics 2, lingering-dead 0. Flinch: hits-seen 12, broadcasts 10, skipped-kill 2.
- **Removal (script 18).** restored 0 and gone 0. The living dummy 2 was never hit, so it never got role 1.
- **Kill feed and death status.**
  - Script 10: kills-seen 2, feed-calls 2, errors []. It reports attached false and chained false, as in enemy1.
  - Death status 4: remembered 2, calls 2, routine-rang 2, dropped 0. Death-routine delays 47 ms and 31 ms (lines 160 and 164).
- **Probe errors.**
  - Watch: 2 'GetTransform on invalid object' (bodies going away).
  - Death-facts: 531 cell-errors (montage-weight).
  - Death-facts ended 2.5 s after the first kill, by its design.
