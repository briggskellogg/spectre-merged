# Run enemy1: judged by the letter of its terms (2026-11-30)

Terms: tools/pending/block-1130c/enemy-runs.json, entry -Tag enemy1. Session 00:57:51 to 01:01:53 (logs/hands-off-enemy1.txt; logs/block-1130c.txt: 00:57:50 to 01:01:53, about 4.1 min). Helper scripts (scratchpad, not in the repo): judge-1130c/enemy1_watch.py, enemy1_facts.py.

## Verdict

Outcome (a) is **not met in full, by the letter**. Every DECIDING term (F, D1, D2, D3, D4, H) holds, and so do S1, T0, C, K and X. **R fails on one item.** R requires restored-after-death-ms to be 700 to 950. Script 9 has **645**. Every other item in R holds. None of the outcomes (b) to (j) occurred. In plain terms: the flinch showed on all five non-killing hits and the death animation played. Physics came on in the row right after the montage. Role 3 came back in time. Exactly one new dummy arrived 1,603 ms after the kill, the old body was gone, and hp fell exactly as in the controls. Physics simply came on about 110 ms earlier than the R window expected.

## Terms

- **T0 holds.** hands-off-enemy1.txt lines 35 and 98 say 'feedback-1: rounds 12 -> 6' and 'feedback-2: rounds 12 -> 6'. In script-4 `hits`, all 6 hits have victim-is-dummy true, and exactly one (hit 6, at 13457) has kill true.
- **S1 holds.** These lines are present in hands-off-enemy1.txt:
  - 'session enemy1 starting' (line 1)
  - 'NativeLocal, v65): 35 setup steps ran in-game' (line 11)
  - 'reenter: second range entry completed its in-game setup' (line 61)
  - 'game still running 30 s after leaving the range' twice (lines 57 and 166; the second comes after the script-18 remove at line 145)
  - 'completed with the game still running' (line 168)
  - 'closed by this runner' (line 171)

  No line contains ENDED. read-blackbox prints 'exit path: NOT OBSERVED: the process was killed or terminated itself without unloading', which has no 'unhandled exception'. In read-crash-dump list, the newest folder is 2026-11-29 01:31, which is before the run. runner-enemy1.out line 180 says 'saved settings unchanged'. Both census lines say '...image table: 0 (must be 0: holds)' (lines 49 and 157).
- **C holds.** Script 1 has: installed true, version 1, mode from-start, death-call-attached, attached, chained and acting all true, halted false, writes 1, and changed has one entry with role 3 -> 1. errors is [].
- **F (DECIDING) holds.** Source: script-4 `hits` 1 to 5, plus rows of pawn 0 from scripts 4 and 5. Script 6 and 7 have next = total = 537, so all rows were read.
  - (a) AN_Shared_Flinch_Backward_3P_Montage after-ms is 0, 0, 0, 1, 0. On hit 2 restarted is true.
  - (b) The longest run of consecutive moving rows (frame gap at most 3, some bone point more than 0.5 cm) is 4, 7, 6, 10, 10.
  - The largest post-600 value per hit is 7.8, 8.32, 6.95, 8.9, 9.62.
  - In script 9 flinch.recent rows 1 to 5: called take-point-damage, heard 1, gates.local-role 1.
- **D1 (DECIDING) holds.** Source: scripts 11 to 15 rows of dummy 0, with kill-ms 14210 from overview.report.
  - AN_Shared_Stand_Death_Forward04_3P_Montage first appears at +49 ms.
  - The montage spans 36 contiguous rows. montage-at rises across all 36 (35 increments).
  - Within those rows there is one moving run of 35 rows: head-z goes 67.3 to 26.4 and pelvis-z goes 5.3 to -31.2.
  - local-role is 1 in every montage row.
- **D2 (DECIDING) holds.** The last montage row is at +611, with montage-at **0.579** (written down; deathshow had 0.704 and 0.708). Physics goes 0 -> 1 at **+628**, in the very next row (17 ms later). It is 1 in every readable row after that, up to 15701. The row at 15714 reads 'error ... invalid object' because the body is pending kill. The row at 15813 is 'none', with in-scan 0.
- **D3 (DECIDING) holds.** local-role is 3 from +641, which is 1 row after the first physics-1 row and before +1,400. It stays 3 in every readable row through 15701. It is 1 in every earlier row. The last two rows of dummy 0 hold no role: 15714 is the pending-kill error and 15813 is 'none'. The deathfacts1 control had the same shape (pending kill, then gone); INFERRED to be the same pattern.
- **D4 (DECIDING) holds.**
  - overview dummies-seen has 2 entries. Dummy 0 gone-ms is 15813. Dummy 1 seen-ms is 15813, which is **+1,603** after the kill and equal to the gone-ms.
  - Script-4 pawns has 2 entries. The second is first seen at 14957, which is **+1,500** after the kill hit at 13457.
  - Written down: dummy 1's local-role is 3 at 15813 and 1 from 15859 (46 ms later). It has 56 weapon-draw rows, whose longest moving run is 3 rows.
- **H (DECIDING) holds.** Pawn 0 hp/armour changes only at the hits: 100/50, then 91/33 (8964), 82/16 (9856), 72/0 (10757), 46/0 (11656), 20/0 (12557) and 0/0 (13458). There are no changes between hits.
- **K holds.** hands-off lines 37 and 100 say 'damage feedback from the range setup (feedback-1/-2): PASS', and lines 35 and 98 have 'rounds 12 -> 6'. Script 10 has kills-seen 1, feed-calls 1, every skipped-... 0 and errors [].
- **R fails (one item).** Script 9 has **restored-after-death-ms 645**, but the term requires 700 to 950. Its death-at is 14956 and physics-at 15601, both on the candidate's clock. Everything else in R holds:
  - mode from-start, active true, halted false, halt-reason null, errors [], adapter-errors 0
  - deaths-seen **2** (two adapter death calls, at 14956 and 14957), restored-physics 1, restored-late 0, lingering-dead 0, dying-now 0
  - the body of the kill: phase restored, restored-why 'physics on', role-now 'gone'
  - dummies: the old dummy has gone-at 16601 and the new one has gone-at null
  - death-call-attached, attached and chained true
  - flinch: hits-seen 6, broadcasts 5, skipped-kill 1, every other skipped-... 0, heard 5, heard-outside 0, earlier-errors 0
- **X holds.** Script 18 has disposed, unwrapped and unhooked true, restore-errors 0, changed-since 0, restored 1 and restored-dying 0.
  - Death status 4 has remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0 and pending 0.
  - The call line 'the death routine ran and made the event call' has delay=47 ms (hands-off line 148).
  - Script 17 has removed true.

## W (written down)

- Idle drift of pawn 0 before the first hit: the watch's own pre-300 for hit 1 is head 0.9, spine 1, pelvis 0.9, hand 0.86 and foot 0.1 cm. My maximum displacement from the first row, up to the hit, is 3.15 to 3.57 cm (foot 0.71). That measure is mine, INFERRED to be comparable to flinch2's 2.6 to 2.9.
- Frame gaps between pawn-0 rows: 257 rows have a gap of 1, 50 a gap of 2, 17 a gap of 3, and 166 a gap above 3 (largest 175).
- Death montage name: Stand_Death_Forward04.
- deaths-seen is 2.

## Not foreseen by the terms

- The candidate's physics/restore came about 110 ms earlier than in deathshow: physics at +628 in the facts, restored-after 645 in script 9. The montage ended at montage-at 0.579, against about 0.70 there.
- Script 10's own kill-feed report says attached false and chained false. INFERRED: the candidate holds the hook chain. The terms do not mention these fields.
- Script 8 and script 4 each have one read error: 'GetTransform on invalid object'. INFERRED to be the old body going away.
- death-facts logged 521 montage-weight cell errors ('function is not defined on type ABP_SpectreCharacter_3P_C').
