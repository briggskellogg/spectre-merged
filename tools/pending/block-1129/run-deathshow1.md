# Run deathshow1: judged by the letter of its terms

Terms: tools/pending/block-1129/runs.json, entry "kit": "deathshow1". All files below are under logs/. Two clocks: the death-facts probe (kill-ms 14210) and the hit-reaction watch (kill hit at 13461) count from their own starts; times are compared only within one file.

## Verdict

| Term | Verdict | Numbers (file, field) |
|---|---|---|
| 0 validity | holds | hands-off: feedback-1 and feedback-2 "PASS", both "rounds 12 -> 6"; script-4 `hits-count` 6, `dummy-hits` 6, one hit `kill` true (at 13461) |
| 1 session | holds | all lines present; no "ENDED"; blackbox prints "exit path: NOT OBSERVED ..." and no "unhandled"; newest crash folder is 2026-11-29 01:31:13 (run started 23:48:37) |
| 2 candidate | **fails** | script-7 `deaths-seen` 2 (term: 1). Every other part holds (see below) |
| 3 routine | holds | death-status-4: remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0, pending 0, plain-event-calls 0; call line delay 47 ms |
| 4 Role | holds | dummy 0 local-role 3 in all 130 rows before 14210, 1 from 14210 to 16722; dummy 1 local-role 3 in all 57 rows |
| 5 montage | holds | facts: Death_Forward05 first row 14259 (+49 ms), montage-at rises 0.017 to 0.704 over 44 rows; watch: kill hit `montages-started` AN_Shared_Stand_Death_Forward05_3P_Montage, `after-ms` 39 |
| 6 DECIDING movement | **holds** | facts dummy 0: every row 14275..14946 (43 consecutive rows) moves more than 0.5 cm; head-z 68.1 -> 11.3, head-x -3.2 -> 117.2 |
| 7 physics | holds | physics 0 -> 1 at 14963 (+753 ms), the first row after the last montage row 14946, stays 1 to 16722; montage-at in last row 0.704 |
| 8 one new dummy | **fails** | script-4 `pawns` has 1 entry (term: exactly 2). facts `dummies-seen` has 2 entries (that part holds) |
| 9 census | holds | both census lines "...: 0 (must be 0: holds)"; script-14 `removed` true |
| 10 | written down | below |

Outcome by MEANING: (a) is not met (2 and 8 fail). (e') is met: script-7 `lingering-dead` 1 and `changed[0].role-now` 1. (e) is met by its own letter (6 holds, 8 fails via the watch), although the facts file shows a new dummy (see observations). DECIDING term 6 holds: the montage moved the pose under Role 1.

## Details per term

**Term 0.** hands-off-deathshow1.txt 23:49:49.584 "damage feedback from the range setup (feedback-1): PASS"; 23:49:48.737 "feedback-1: rounds 12 -> 6"; 23:51:36.285 feedback-2 PASS; 23:51:35.496 "feedback-2: rounds 12 -> 6". feel-deathshow1-script-4-hit-reaction-watch-collect.json `hits`: six entries, all `victim-is-dummy` true, pawn 0, the sixth (at 13461) `kill` true.

**Term 1.** hands-off: 23:48:37.774 "session deathshow1 starting"; 23:49:16.895 "(NativeLocal, v65): 34 setup steps"; 23:50:42.339 "reenter: second range entry completed its in-game setup"; 23:50:36.273 and 23:52:31.499 "game still running 30 s after leaving the range" (the second after script 15 at 23:51:45); 23:52:31.830 "completed with the game still running"; 23:52:35.324 "game exit code 0xFFFFFFFF at 23:52:32 (closed by this runner)". grep "ENDED" (case-sensitive): 0. `python tools/read-blackbox.py logs/blackbox-deathshow1.bin`: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading"; "unhandled" appears 0 times. `python tools/read-crash-dump.py list`: last folder 2026-11-29 01:31:13. runner-deathshow1.out: "saved settings unchanged". Time 23:48:37 to 23:52:35, about 4.0 min (term's time line is not a limit).

**Term 2.** feel-deathshow1-script-1-dummy-client-copy-install-at-death.json: installed true, mode "at-death", attached true, acting true, writes 0, errors [] (holds).
feel-deathshow1-script-7-dummy-client-copy-report.json: `deaths-seen` **2** (term asks 1: fails); writes 1, stopped null, errors [], attached true, living-skipped 0, not-role-3 0. deaths[0]: at 14957, role-before 3, write "written", role-after 1, hp 0, called "OnDeathBP by the lifecycle adapter", graph-ran-in-call 0. deaths[1]: at 14958, role-before 1, write "already changed", graph-ran-in-call **1**, role-after 1. `changed`: exactly one entry, at 14958 (1 ms after deaths[0].at), role-before 3, role-after 1, remote-role 1 (written down), role-now 1. `already-changed` 1. `lingering-dead` **1** (written down).
feel-deathshow1-script-15-dummy-client-copy-remove.json: disposed true, unwrapped true, restore-errors 0, changed-since 0, gone 0 + restored-dead 1 = 1 (holds), restored 1.

**Term 3.** feel-deathshow1-death-status-4.json: remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0, pending 0, plain-event-calls 0. hands-off 23:51:48.395 "call 1: ring=1 ... delay=47 ms outcome=the death routine ran and made the event call (the graph ran once, inside it)". 47 is within 0 to 750 (death65b 47). First-entry control kill (death-status-2 line 23:49:52.517): delay 31 ms, same outcome.

**Term 4.** Facts = feel-deathshow1-script-8 (page 0, 206 rows) + script-9 (page 1, 79 rows); total 285 (`total`); scripts 10 to 13 (pages 2 to 5) have 0 rows (`pages` 2). kill-ms 14210, kill-dummy 0 (`overview.report`). Dummy 0: local-role 3 in all 130 rows with ms < 14210; the row at 14210 already 1 and every row 14226..16722 is 1. Dummy 1 (rows 15814..16722, 57 rows): local-role 3 in every row. Written down: dummy 0 remote-role 1 before and after; fixed-tick-auth 1 before and after.

**Term 5.** Facts dummy 0: montage index 0 = "AN_Shared_Stand_Death_Forward05_3P_Montage" (`overview.montages[0]`); first montage row 14259 (+49 ms after kill-ms), montage-playing 1, montage-at 0.017; last montage row 14946, montage-at 0.704; 44 montage rows, montage-at strictly rising in all of them. Watch script-4 kill hit: `montages-started` [{name AN_Shared_Stand_Death_Forward05_3P_Montage, after-ms 39, restarted false}]; the weapon-draw montage is AN_AR_Standard_WeaponDraw_3P_Montage, a different one.

**Term 6 (DECIDING).** Facts dummy 0 montage rows 14259..14946 (physics 0 throughout; physics 1 first at 14963). Largest per-row change of head/pelvis x/y/z versus the previous row: 14259 0.4, 14275 0.6, 14292 1.2, 14309 2.1, 14326 3.1, ... 14435 0.6 (smallest in the run), ... 14946 4.3. Every row from 14275 to 14946 exceeds 0.5 cm: 43 consecutive rows. Head goes (-3.2, -2.9, 68.1) at 14242 to (117.2, -2.6, 11.3) at 14946; pelvis (-8.8, -7.5, 5.6) to (70.0, -8.0, -28.3). Control death65b per the term: head-z 68.1, pelvis-z 5.5 in every montage row, zero moving rows. Holds.
Written down from the watch (script-4, pawn 0, rows 13462..14215, 152 rows, frames 25803..25984 with 19 gaps of more than one frame, largest 9): longest run of consecutive rows in which a point moved more than 0.5 cm: 150 rows (13503 to 14215). Kill hit `post-600`: head 78.23, spine_03 64.1, pelvis 53.61, hand_r 68.08, foot_l 28.39 cm (control 6.1, 12.4, 16.1, 23.9, 45.5).

**Term 7.** Facts dummy 0: last montage row 14946 (physics 0, montage-at 0.704); next row 14963 physics 1, montage -1: 753 ms after kill-ms (450 to 900; death65b 613, death2 755); physics 1 in every row 14963..16722. Watch agrees: physics 1 first at 14215, 754 ms after the kill hit, and 1 in all 82 later rows.

**Term 8.** script-4 `pawns`: one entry (BP_Spectre_Bot_ShootingRange_Dummy_C_2147474618), `events` one "pawn" event; script-6 stop `pawns` 1. Term asks exactly 2: fails. Facts `overview.dummies-seen`: 2 entries (dummy 1 BP_..._2147473284 seen-ms 15814, i.e. kill-ms + 1604). Written down, dummy 1 weapon-draw rows (montage index 1, rate 1.2, montage-at 0.134 to 1.19 over 15814..16693): head-z 38.5 rising to 68.7 then 68.1; pelvis-z -15.6 to 6.8 to 5.5 (rows move, d up to 2.4 cm per row).

**Term 9.** hands-off 23:49:55.982 "overlap census 1: instances in the range world still on an image table: 0 (must be 0: holds)"; 23:51:51.428 same for census 2. feel-deathshow1-script-14-death-facts-stop.json `removed` true.

**Term 10 (written down).** Dummy 0 extra-0 (pawn+0x4f0): 0 in every row before the kill and through the death (all rows, including the montage rows). Dummy 1 extra-0: 1 in its draw rows, 0 in its last row (16722). Dummy 0 before the kill: tick-option 0, pause-anims 0, no-skeleton-update 0, update-rate-opt 0, recently-rendered 0/1, rendered-flag 0, mesh-tick-on 1, anim-rate-scale 1. Dummy 0 montage rows: tick-option 0, pause-anims 0, no-skeleton-update 0, update-rate-opt 0, recently-rendered 1, rendered-flag 1, mesh-tick-on 1, anim-rate-scale 1. Dummy 1 draw rows: the same except rendered-flag 0. The first entry's kill was not recorded by facts (as the term says).

## Observations (not foreseen by the terms)

- Two death calls on the dying dummy through the adapter: script-7 deaths[1] at 14958, role-before 1, "already changed", graph-ran-in-call 1, i.e. the graph ran inside the adapter's second call under Role 1. The bridge's status for the same kill shows rings 3 (ring 2 "passed: already pending (the graph runs now, as before)"), the same ring pattern as the first-entry control kill (death-status-2).
- The facts probe saw a new dummy at kill + 1604 ms (dummies-seen, seen-ms 15814) and its draw montage, while the watch never listed a second pawn: its rows stop at 15057 (kill hit + 1596 ms) although `ended-ms` is 18749. INFERRED: the watch kept following the lingering body and did not register the new one; so term 8's failure may be the watch, not the range's respawn. The facts time (+1604) is also outside 1,437 to 1,557, but that window is written for the watch.
- The old body stayed: lingering-dead 1, changed[0] role-now 1 in script-7 (outcome e'); script-15 put Role 3 back on it (restored-dead 1).
- After physics 1 the body falls: dummy 0 head-z 6.1 at 14963 to -76.1 by 15493 and stays; pause-anims becomes 1 from 14963.
- Dummy 0 pawn-dead is 0 in all montage rows while dead-flag is 1 and hp 0; from 15714 its hp cell reads "error: TypeError ..." and pawn-dead 1.
- rendered-flag of dummy 0 changes 0 -> 1 at the kill row 14210.
- montage-weight was not readable: 228 cell-errors in the facts report ("function is not defined on type 'ABP_SpectreCharacter_3P_C'").
- Blackbox exit path "NOT OBSERVED" for a runner-closed game; control blackbox-death65b.bin prints the same line.
- No logs/shot-deathshow1-*.png exist; no term asked for a picture.
