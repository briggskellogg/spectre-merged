# flinch1: judged by the written terms

Terms: tools/pending/block-1129/runs.json, entry "kit": "flinch1". Files read: logs/hands-off-flinch1.txt, logs/feel-flinch1-*.json, logs/runner-flinch1.err (empty, 0 bytes), logs/blackbox-flinch1.bin (via tools/read-blackbox.py), tools/read-crash-dump.py list. No logs/shot-flinch1-*.png exist; no term asks for a picture. Row checks were computed by a scratch script (C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\judge-1129\flinch1.py) over the rows of script-3 (240 rows, from 0, next 240) and script-4 (92 rows, from 240, next 332); together 332 = total.

## Verdict

Outcome (2) of the terms: T3 (a) holds, T3 (b) fails. The flinch montage AN_Shared_Flinch_Backward_3P_Montage starts on every one of the five non-killing hits (after-ms 0 or 1) and its clock runs, but no bone point moves by even 0.5 cm in any hit's 600 ms, and post-600 is 0 for every point of every hit. The terms read this as "the montage is started and not shown": the statue reading (tools/pending/death/statue-and-flinch.md) is the next question, and flinch2 decides it. T3 is deciding and fails. Every other term holds: T0, T1, T2, T4, T5, T6 and T7.

## Terms

**T0 both kills made: holds.** hands-off line 35 says "feedback-1: rounds 12 -> 6; ..." and line 96 says "feedback-2: rounds 12 -> 6; ...". script-3 `hits` has 6 entries, all with `victim-is-dummy` true. Only hit 6 (at 13462) has `kill` true.

**T1 session: holds.**
- Line 1 reads "session flinch1 starting".
- Line 11 reads "(NativeLocal, v65): 34 setup steps ran in-game in 297 ms".
- Line 62 reads "reenter: second range entry completed its in-game setup".
- "game still running 30 s after leaving the range" appears twice, on lines 58 and 140.
- Line 142 reads "session flinch1 completed with the game still running".
- `grep -c ENDED` returns 0.
- read-blackbox prints "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading". It has no "unhandled exception".
- In the crash-dump list, the newest folder is 2026-11-29 01:31:13. The run started at 23:56:48 on 2026-11-29.
- Also: the end of the log says "saved settings unchanged" and "runner finished".

**T2 candidate ran whole: holds.**
- script-1 = {"installed":true,"version":1,"attached":true,"chained":true,"adapter-version":4}.
- script-7 shows the following:
  - Status: active true, halted false, halt-reason null, errors [], earlier-errors 0, attached true, chained true.
  - Counters: hits-seen 6, broadcasts 5, skipped-kill 1, every other skipped-* 0, heard 5, heard-outside 0.
  - Recent rows 1 to 5: called "take-point-damage", heard 1, bound-before 1, gates.is-alive 1, with.bone "".
  - with.damage is 26 in each of rows 1 to 5. The adapter health+armour lost, from feedback-2-adapter recent 1 to 5, is 9+17, 9+17, 10+16, 26+0 and 26+0, which is 26 each.
  - with.direction is (-0.319,0.93,-0.181), (-0.315,0.931,-0.183), (-0.316,0.931,-0.182), (-0.316,0.932,-0.18) and (-0.318,0.931,-0.181). The squared norm of the first is 0.9995, so it is a unit vector to rounding. The others are similar.
  - Recent row 6: kill true, called "nothing", why "kill".
- script-9 = {"disposed":true}.

**T3 the flinch (deciding): fails.** (a) holds for all five hits. (b) fails for all five.

From the script-3 summary:

| hit | at (ms) | montage-at-hit | montages-started | (b) rows in [at, at+600] | longest run of rows with a bone step > 0.5 cm | largest bone step (cm) | post-600 (5 bone points) |
|---|---|---|---|---|---|---|---|
| 1 | 8969 | null | Flinch_Backward, after-ms 1, restarted false | 11 | 0 | 0 | 0,0,0,0,0 |
| 2 | 9862 | Flinch_Backward | Flinch_Backward, after-ms 0, restarted true | 10 | 0 | 0 | 0,0,0,0,0 |
| 3 | 10761 | Flinch_Backward | Flinch_Backward, after-ms 0, restarted true | 10 | 0 | 0 | 0,0,0,0,0 |
| 4 | 11661 | Flinch_Backward | Flinch_Backward, after-ms 1, restarted true | 10 | 0 | 0 | 0,0,0,0,0 |
| 5 | 12561 | Flinch_Backward | Flinch_Backward, after-ms 1, restarted true | 10 | 0 | 0 | 0,0,0,0,0 |

- (a) The name AN_Shared_Flinch_Backward_3P_Montage contains neither "Death" nor "WeaponDraw". Its after-ms are within 0 to 50. Hits 2 to 5 had the same montage active at the hit and show restarted true. script-7 recent rows 1 to 5 have after.montage "AN_Shared_Flinch_Backward_3P_Montage".
- (b) No run of three or more consecutive moving rows exists in any window. The largest of the first five post-600 values is 0 for every hit, against the bound of at least 1.0 cm. All five windows are inside the pages (next 332 = total in script-4, script-5 and script-6), so (b) is read for every hit, not "not read".
- In the rows, the montage clock runs while the bones are still. For hit 1, the rows' montage-at goes 0 at 8970, 0.064 at 9023, 0.128 at 9090, 0.192 at 9153 and 0.256 at 9215. The same 0.064 steps appear after every hit. The bone columns are identical row to row: head -3.2,-2.9,68.1 throughout, for example.
- Control death65b: no montage, 0 cm. flinch1 adds the montage but keeps the 0 cm.

**T4 no extra damage (deciding): holds.**
- hp/armour in pawn 0's rows change only at the hits. Row ms and the value from that row on: 0 100/50, 8969 91/33, 9862 82/16, 10761 72/0, 11662 46/0, 12562 20/0, 13463 0/0. This equals death65b's 91/33, 82/16, 72/0, 46/0, 20/0, 0/0.
- Within each hit's window there is one value only.
- feedback-2-adapter recent shows head false and limb false on all six hits.
- hands-off line 96 has "damage notifications 6".

**T5 kill and respawn as in control (deciding): holds.**
- The kill hit 6 has kill true. montages-started is AN_Shared_Stand_Death_Forward01_3P_Montage, after-ms 47, inside 0 to 100 (death65b 39).
- In pawn 0's rows, physics first reads 1 at hit+621 ms, inside 450 to 900 (death65b 613). All 187 later pawn-0 rows read 1.
- script-3 `pawns` has 2 entries. The second is at 14963 ms, which is hit+1501, inside 1300 to 1800 (death65b 1497).
- death-status-4: remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0, pending 0.
- Line 124 reads "outcome=the death routine ran and made the event call".
- Written down: montage-at-hit for the kill hit was "AN_Shared_Flinch_Backward_3P_Montage", so the flinch montage was still active at the kill. script-7 row 5 before.montage-at was 0.912. The kill row at 13463 shows montage-at 0.896.

**T6 damage feedback: holds.** Lines 35 (feedback-1) and 96 (feedback-2) both read "rounds 12 -> 6; dummy health 100 ->  (lowest 0), armour 50 -> ; damage notifications 6; interface sounds 8 (S_HitMarker_Armor, S_HitMarker_Armor, S_Break_Armor, S_HitMarker_Armor, S_HitMarker_Body, S_HitMarker_Body, S_HUD_Kill_2ndBody, S_HUD_Kill_Trial_Epic_Kill1)". Lines 37 and 98 read "damage feedback from the range setup (feedback-1/-2): PASS". There were no extra sounds.

**T7 census: holds.** Line 49 (census 1) and line 131 (census 2) both read "instances in the range world still on an image table: 0 (must be 0: holds)". In the JSON, image-table-range-world is 0 in both.

**Time:** the run went from 23:56:48 (line 1) to 00:00:44 ("runner finished"), about 4 minutes. The terms set no limit.

## Measured, written down

- **Per hit, from script-7 recent:**
  - before.montage: hit 1 "none", hit-flag 0, any-montage 0. Hits 2 to 5: Flinch_Backward with montage-at 0.896, 0.896, 0.896 and 0.912, hit-flag 1, any-montage 1.
  - after.montage: Flinch_Backward, montage-at 0, any-montage 1, hit-flag 1 for all five hits.
  - hit-flag goes 0 -> 1 at hit 1 and stays 1, as expected.
- **Gates, the same on all five hits:** first-person 0, locally-controlled 1, player-controlled 0, bot-controlled 1, local-role 3.
- **with.direction:** see T2. pawn-yaw is -90 on all five.
- **Montage names seen:** the script-3 `montages` list holds AN_Shared_Flinch_Backward_3P_Montage, AN_Shared_Stand_Death_Forward01_3P_Montage and AN_AR_Standard_WeaponDraw_3P_Montage. Which of the four arrays the flinch came from is not in the files, so it is undecidable from them.
- **frames/ended-ms:** script-3 has 4688/18755 = 0.250, against death65b 0.25.
- **per-point (script-3 `per-point`):**
  - idle-600-max: head 32.8, spine_03 28.67, pelvis 27.42, hand_r 63.7, foot_l 21.54, mesh-origin 0, actor 1.7. All idle-600 medians are 0.
  - post-600-median and post-600-max are 0 for every point.
  - quiet-windows 20, windows 32, hits-compared 5.
  - Kill hit post-600: 6.11, 12.35, 16.14, 23.9, 45.54, 0, 0.

## Observations (not foreseen by the terms)

1. The watch has an error. script-3 `errors` and script-8 `errors` both contain "read: TypeError: Calling Function ^AAYEdowdaejEN2NoM4y+SzVX2 on invalid object", and script-3 has read-failures 1. INFERRED: this is likely the read of the first pawn after it was replaced. It does not touch the hit windows, which all have post-complete true.
2. While the flinch montage plays, the watch writes a row only about every 60 ms. These rows mark the montage-clock steps (montage-step-s 0.05). There are no per-frame rows, because nothing moved. So the term-0 note's expectation of "a row nearly every frame" for a moving dummy did not apply. script-5 and script-6 were empty, because next 332 = total.
3. In the kill window, the bone points jump about 45.5 cm at 13509 and again at 13516, two consecutive rows (13462+47 and +54). After that they are still until physics at about +621. The idle-600-max figures (up to 63.7 cm for hand_r) come from outside the five hit windows. INFERRED: they come from the death/physics part.
4. The blackbox exit path is "NOT OBSERVED: the process was killed or terminated itself without unloading". It says "last simulation frame +186.2s" and "last timer heartbeat +226.5s". The guard line reads "test process 33520 ended" at 233.80 s. T1's wording is met, but the game's own exit was not recorded. INFERRED: the runner closed it.
5. The dummy-flinch candidate's own row shows the montage restarting near 0.9 s on hits 2 to 5. This means each flinch ran almost to its end before the next shot, about 900 ms apart, from recent `at` differences of 892 to 901 ms.
