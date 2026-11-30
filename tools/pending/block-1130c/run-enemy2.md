# enemy2 judged by the letter (terms: tools/pending/block-1130c/enemy2-run.json)

Session ran 01:02:01 to 01:06:21; clean: 'session enemy2 completed with the game still running', 'closed by this runner', runner-enemy2.out 'saved settings unchanged', no crash folder after 2026-11-29 01:31, blackbox 'exit path: NOT OBSERVED: killed' (no 'unhandled exception'), both census lines 0 (holds). No shot-enemy2 pictures exist.

## Second kill: it happened, but death-facts did not see it
- hit-reaction watch (feel-enemy2-script-4..6, `hits`): 9 dummy hits. Pawn 0: 8971, 9862, 10758, 11658, 12558, kill 13458. Pawn 1 (the respawned dummy): 23211, 24711, kill 29961. Three pawns (`pawns` at 0, 14959, 31462).
- death-facts (script-11..16, overview): `why` 'after the kill', `kill-ms` 14210, `after-kill-ms` 2500, `ended` 16723. Rows end at 16707. `dummies-seen` holds only dummy 0 and dummy 1, and dummy 1's rows end with hp 100. The probe stops 2.5 s after its FIRST kill. That is about 7 s before the first hit on pawn 1 (INFERRED: the watch clock puts it 9753 ms after the first kill).

## Terms
- X0: NOT READ. The watch clauses hold (more than 6 hits; second kill on pawn 1, not pawn 0). The death-facts clause fails: there is no third dummy index, because the probe's time ran out after the first kill. By the term, the question stays open.
- X1: NOT READ. No death-facts rows of the second dummy cover its hits.
- X2: NOT READ (per X0).
- X3: NOT READ (role is in death-facts only).
- X4 (written down only):
  - Weapon draw of pawn 1 (watch rows): bones moved in samples 14959 to 15096. They then stayed at 0 cm for 19 samples while montage-at rose 0.247 to 1.198, so the draw FROZE. death-facts: dummy 1 went role 3 to 1 at 15857, which is 46 ms after it was seen at 15810. Pawn 2 also moved 4 samples and then froze.
  - Kill feed for kill 2 (script-10): victim 'Bot 2', sent true, heard 1, placed 8, tags include Effect.Damage.Head and Shot.Critical. kills-seen 2, feed-calls 2, errors [].
  - Damage feedback: the transcript has no feedback line for the 'dummy' stage. Only feedback-1 and feedback-2 PASS, for hitsetup.

## Not foreseen (watch file, which no term names for the second kill)
- hp/armour of pawn 1 (watch `hp`/`armour`): 100/50, then 74/2, then 2/0, then 0/0. It died on the THIRD hit (74 damage each, script-9 flinch.recent; a head critical), not the sixth.
- Flinch NOT shown on pawn 1. A Flinch montage started at after-ms 0 on both non-kill hits, but post-600 = 0 at all five points and the moving-run is 0 rows (pre-300 also 0).
- Death shown. Forward04 started 39 ms after the kill, pose moving-run 122 rows, post-600 max 85.9 cm. Physics came on at 30591.
- Replaced. Pawn 2 was first seen 1501 ms after the kill hit. Candidate script-9 shows body 1 phase 'restored', 'physics on', restored-after-death-ms 644 (enemy1's R window is 700-950), role-now 'gone'. errors [] and halted false; the only role-1 pawn is the living dummy 2. Watch `errors` show 2 'GetTransform on invalid object' (INFERRED: the body was pending kill by 31462).
- INFERRED: the second dummy's pose was frozen from about 140 ms after spawn until death (draw, idle pre-300 and flinch all 0). Only the death montage moved it.

## First kill against enemy1's terms
- C holds: install writes 1, role 3 to 1, all flags true.
- F holds: moving-runs 6, 7, 6, 9, 10; post-600 max 7.14-9.69; Flinch after-ms 0; script-9 recent rows called take-point-damage, heard 1, role 1.
- H holds: 91/33, 82/16, 72/0, 46/0, 20/0, 0/0.
- D1 holds: Death montage at +35 ms; montage-at rising run 44; pose run 44; role 1 throughout.
- D2 holds: physics 1 at +751, in the first row after the last montage row (at 0.708). The next row, at 15715, is a read error (pending kill).
- D3 holds: role 3 three rows after physics, at +800.
- D4 FAILS by the letter: dummy 1 seen-ms 15810 is 1 ms EARLIER than dummy 0 gone-ms 15811. Seen at +1600, within window.
- K holds: both PASS lines, rounds 12 -> 6.
- X holds: script-18 values; status 4 delays 47 ms; script-17 removed true.
- R holds for body 0 (restored-after-death-ms 799, role-now gone).
- By design, the run-wide counts differ from enemy1's terms, which assume one kill:
  - T0/watch: 9 hits, 2 kills, 3 pawns.
  - R: deaths-seen 4, restored-physics 2, flinch broadcasts 7, skipped-kill 2.
  - Status 4: remembered 2, calls 2.
  - Script-10: kills-seen 2.
Helpers: C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\judge-1130c\e2a.py to e2e.py
