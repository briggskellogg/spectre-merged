# Run tscontrol1 judged (the control of the time-slice block)

File-only judgement, 2026-11-30: no game, launcher, runner or build was started; no existing file was changed. Terms: tools/pending/sprint/timeslice-runs.json, first entry. Numbers from `python tools/pending/sprint/read-timeslice.py tscontrol1`, logs/hands-off-tscontrol1.txt, logs/launcher-tscontrol1.txt, logs/block-timeslice.txt, the script answers logs/feel-tscontrol1-script-<n>-*.json, and where said, the recordings read directly.

## The block log (logs/block-timeslice.txt)

block started 17:34:45.56; starting tscontrol1 17:34:45.85; finished tscontrol1 17:42:37.60; patch applied 17:42:37.89; starting timeslice1 17:42:37.89; finished timeslice1 17:49:57.96; patch taken out 17:49:58.00; "mod/configure-native-local.js is as committed" 17:49:58.03; block finished 17:49:58.03. No line "is already changed".

## Terms

| Term | Asks | Measured | Result |
|---|---|---|---|
| KS0 (DECIDING, block) | 'session tscontrol1 starting', 'reenter: second range entry completed its in-game setup'; two launcher lines v65 / 36 steps; no 'is already changed' | hands-off line 1 (17:34:46.528) and 17:38:19.641; launcher: 36 steps in 453 ms and in 359 ms; block log has no such line | holds |
| KP0 (control read) | scripts 1 and 6 was-set true, 't.MaxFPS 240'; move-forward 228-252 frames/s, 1 engine frame per row | script-1 and script-6 answers: was-set true, command 't.MaxFPS 240', problems []; reader: rendered 240 frames/s, 1 engine frames per row | holds |
| KR (DECIDING, reading) | scripts 2 and 7: two bodies, value true, value-type boolean, role 2 | script 2: both bodies value true, boolean, role 2 (controller role 2); script 7: the same; problems [] | holds |
| K1 (DECIDING, fault reproduced) | scripts 4 and 9: 4 windows, >= 90 sprinting rows all max-speed 504 +-0.5, rise-ms '-' in all four | script 4: 96 rows sprinting, 96 at 504, rise '-' x4; script 9: 95 rows sprinting, 95 at 504, rise '-' x4 | holds |
| K2 (written down) | the comparison sections | see the tables below and run-timeslice1.md | written down |
| K3 (DECIDING, health) | two 'gate result: arrived; body swapped: True'; feedback-1/2 'rounds 12 -> 6' with PASS; 'after leaving ... 30 s' twice; 'completed with the game still running'; 'closed by this runner'; 'saved settings unchanged'; no ENDED; no crash folder newer than 17:34 | 17:37:20.769 and 17:39:15.182 gate lines; feedback-1 17:37:32.915 / PASS 17:37:33.725; feedback-2 17:39:27.256 / PASS 17:39:28.048; after leaving 17:38:13.793 and 17:42:33.561; completed 17:42:33.905; exit 0xFFFFFFFF (closed by this runner) 17:42:37.449; saved settings unchanged 17:42:37.578; no line with ENDED (case-sensitive search); newest crash folder 2026-11-29 01:31:13 | holds |
| K4 (written down; rifle) | script 11 names BP_AR_Heavy_C given to the body in control, else 'not read'; scripts 13 and 17 pre and top-max | script 11: weapon-class BP_AR_Heavy_C, body-in-control 1, but "refused": "no offer and split index hands this weapon to the body in control", "given": []. The sprint-out-3 and sprint-out-4 recordings name the weapon BP_Pistol_SemiAuto_C_2147474982 | **not read** (the rifle was not given) |
| K5 (written down; kits) | 'walked 3 of 3' with per-kit counts and total of 9; three kit lines 'ended (finished) ... events 0; errors 0; inputs left held: none' | 17:41:00.383 "walked 3 of 3: Soldier 3/3, Guardian 2/3, AreaControl 3/3; slots with an effect: 8 of 9". Soldier: events 0, errors 0, none. Guardian: events 0, errors 0, none. AreaControl: events 0, **errors 1** (14808 dummy tags: TypeError ... AvatarState on pending kill object BP_Spectre_Bot_ShootingRange_Dummy_C), none | written down; the AreaControl line is not in the form the term describes (errors 1) |

The numbers K4 would have read (the pistol, since the rifle was not given): script 13 (cap 240) windows 1-4: pre 504, top-max 504, rise '-', run>600 0, top-speed-600ms 0 / 503.3 / 503.3 / 503.3. Script 17 (cap 120): pre 504, top-max 670.3, rise 49 / 50 / 50 / 51 ms, run>600 23, top-speed-600ms 669.5 / 669.6 / 669.5 / 669.1, back-ms 250 / 249 / 250 / 250, back-value 504. K4's rule about the rifle's ease time cannot be applied: no window was taken with the rifle.

## K2: the numbers written down (entry 1 unless said)

- Sprint, script 4: win 1-4 rows 24, rise '-', run>600 0, top-max 504, top-speed-600ms 503.3, pre 504, back-ms 50 / 51 / 46 / 50, back-value 504. Script 9: rows 24/23/24/24, rise '-', run 0, top-max 504, top-speed 503.3, back-ms 50, back-value 504.
- (b) speeds: forward 503.3 (max 503.4) and back 503.3; walk 261.1; crouch 170.5; strafe right 466.5 (max 494.7), left 499.5.
- (c) move-forward window [1202, 1941] ms, 173 steps: cam and pos and sim identical: median 2.1 cm, p5 0.952, p95 1.048, stalls 0, backward 0, largest 1.286. sprint-out: median 2.1, p5 0.988, p95 1.012, stalls 0, backward 0, largest 1.016 (cam = pos = sim). sprint-out-2: median 2.1, p5 0.984, p95 1.012, stalls 0, backward 0, largest 1.036.
- (d) aim-toggle in 204, 203, 203, 204, 204 (sight = weapon), out 171, 171, 171, 172, 170; adsFrac backward 0 of 378; opticX backward 4 of 378. aim-hold in 204/204, out 175/171; 0 of 73; opticX 0 of 73. aim-reentry in 200/204, 200/205, out 171/171, 171/171; 0 of 150; opticX 1 of 150.
- (d) recoil: taps 0.384, 0.375, 0.374; rapid 0.377, 0.301, 0.365, 0.295, 1.191; ads-taps 0.392, 0.413.
- gate lines 397 cm and 399 cm from the dummy, "a shot at its chest first meets: nothing"; feedback-1 and feedback-2 rounds 12 -> 6, 6 notifications, 8 sounds, PASS.
- (f) response move-forward press 9 ms and 8 ms (pos = cam = sim); sprint-out 21 ms (rows 16 ms apart).
- (g) jump 46.5 cm (pos = cam = sim), left the ground 8 ms after, air 354 ms.
- (h) crouch camera 154.3 -> 107.3 (drop 47), 10/50/90 % at 50/180/405 ms, against 0; rise 47 at 38/183/309 ms, against 0.

## Not foreseen

- Script 11 refused the rifle in this session ("no offer and split index hands this weapon to the body in control", given []); the tail's sprint windows (scripts 13 and 17) are the pistol's. Same answer in timeslice1.
- Script 17 at a cap of 120 with the pistol: the sprint rises under the sub-tick mode (rise 49-51 ms, top-max 670.3, top-speed 669.1-669.6); the pos-derived body speed in sprint-out-4 (read from the recording, 250 ms chunks) reaches 657-671 cm/s. This is the known frame-rate dependence (sprintfps1 script 3), reproduced on today's 36-step build.
- sprint-out-3 has only 15 rows ("probe sprint-out-3: 15 rows, ended by: duration"; the siblings have 182); timeslice1's has 57. Not used by any term.
- Script 13 window 1: top-speed-600ms 0 (the other three 503.3), in both sessions.
- AreaControl's kit line has errors 1 (the dummy pending kill at 14808 ms), in both sessions.
- The window guard: 0 ms in the foreground. No 'NOT A FULL RECORDING', no stage that did not answer, every script answer has problems [], runner-tscontrol1.err is empty, saved settings unchanged.

## Verdict

KS0, KP0, KR, K1 and K3 hold: the block is not void, the control is read, and today's fault is reproduced in both entries (no sprint rise at 240 frames a second in 8 of 8 windows). K4 is not read (the rifle was not given); K5 is written down as 3/3, 2/3, 3/3, 8 of 9, with AreaControl's errors 1.
