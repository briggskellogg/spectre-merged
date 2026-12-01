# Run timeslice1 judged (the fixed-tick movement patch, beside tscontrol1)

File-only judgement, 2026-11-30: no game, launcher, runner or build was started; no existing file was changed. Terms: tools/pending/sprint/timeslice-runs.json, second entry. Numbers from `python tools/pending/sprint/read-timeslice.py timeslice1` (and tscontrol1), logs/hands-off-timeslice1.txt, logs/launcher-timeslice1.txt, logs/block-timeslice.txt, the script answers logs/feel-timeslice1-script-<n>-*.json, and where said, the recordings read directly. The control is judged in run-tscontrol1.md: KS0, KP0, KR, K1, K3 hold; K4 not read; K5 written down.

## The block log

started 17:34:45.56; tscontrol1 17:34:45.85 to 17:42:37.60; **patch applied 17:42:37.89** (the line before 'starting timeslice1', same time); timeslice1 17:42:37.89 to 17:49:57.96; **patch taken out 17:49:58.00**; "mod/configure-native-local.js is as committed"; block finished 17:49:58.03. After the block: `git status --short` shows only ` M FIRST-PRINCIPLES.md`; `git diff --stat -- mod/configure-native-local.js` is empty.

## Terms

| Term | Asks | Measured | Result |
|---|---|---|---|
| S0 (DECIDING) | two launcher lines v65 / 36 steps; 'session timeslice1 starting'; reenter line; 'patch applied' before starting, 'patch taken out' after finished | launcher: 36 steps in 359 ms and 375 ms; hands-off 17:42:38.273 starting, 17:46:05.695 reenter; block log as above | holds |
| P0 (run read) | scripts 1, 6 was-set true 't.MaxFPS 240'; move-forward 228-252 frames/s, 1 engine frame per row | both answers was-set true, 't.MaxFPS 240', problems []; reader: window [1203, 1978], 181 steps, 1 engine frames per row, rendered 240 frames/s | holds |
| R (DECIDING) | scripts 2, 7: two bodies value false, boolean, role 2 on both bodies and on the controller | script 2: both bodies value false, boolean, role 2, controller role 2; script 7: the same; problems [] | holds |
| P1 (DECIDING) | scripts 4 and 9: 4 windows >= 20 rows; rise <= 300; run>600 >= 5; top-max 670.3 +-0.5; back-ms <= 400; back-value 504 +-0.5; entry 1 top-speed-600ms >= 640 | all 8 windows: 24 rows, rise 47-51 ms, run 23, top-max 670.3, back-ms 249-251, back-value 504; entry 1 top-speed-600ms 10560.2 / 12351.6 / 10394.2 / 11678.3 (see "not foreseen") | holds (by the letter) |
| P2 (DECIDING) | forward 503.3 +-1.5 both ways, walk 261.1 +-1.5, crouch 170.5 +-1.5 | forward **8985** (max 12351.6) and back **8997.1**; walk **10407.5**; crouch **8730.5** | **fails** |
| P3 (DECIDING) | cam and pos each: median 2.0-2.2 cm, stalls <= 0.10, backward <= 0.006, largest <= 1.6, p5 >= 0.75, p95 <= 1.25 | cam: median **536.6**, stalls 0.022, backward 0, largest 1.096, p5 0.915, p95 1.033. pos: median **0** (ref = mean 2.029), stalls **0.735**, backward 0, largest **3.993**, p5 **0**, p95 **3.993** | **fails** (cam on its median; pos on median, stalls, largest, p5, p95) |
| P4 (DECIDING) | every aim-in 192-213, every aim-out 162-184 (sight and weapon), adsFrac backward 0 | in 206, 203, 205, 204, 205, 204, 204, 204 (sight = weapon); out 171, 170, 171, 171, 171, 175/171, 171, 171; adsFrac backward 0 of 378, 0 of 77, 0 of 148 | holds |
| P5 (DECIDING) | >= 8 of 10 kicks within 0.06 of tscontrol1's same shot, none > 0.25 above | 10 of 10 within 0.06 (largest difference +0.036, rapid 4); none above by more than 0.036 | holds |
| P6 (DECIDING) | two 'gate result: arrived; body swapped: True'; feedback-1/2 'rounds 12 -> 6' and PASS | 17:45:06.681 and 17:47:01.768; feedback-1 17:45:18.775 / PASS 17:45:19.585; feedback-2 17:47:13.897 / PASS 17:47:14.697 | holds |
| P7 (DECIDING; K5 gave a control: tscontrol1 'walked 3 of 3') | 'walked 3 of 3'; no per-kit count below tscontrol1's; each kit line 'errors 0' and 'inputs left held: none' | 17:48:46.864 "walked 3 of 3: Soldier 3/3, Guardian 2/3, AreaControl 3/3; 8 of 9" (control 3/3, 2/3, 3/3: none lower). Soldier errors 0, none; Guardian errors 0, none; AreaControl **errors 1** (14810 dummy tags: TypeError ... AvatarState on pending kill object), none | **fails** (AreaControl 'errors 1'; the control's line has the same error at 14808 ms) |
| X (DECIDING) | after leaving x2; completed; closed by this runner; settings unchanged or only GameUserSettings.ini/Engine.ini; no ENDED; no crash newer than 17:34; setup file unmodified after the block | 17:45:59.599 and 17:49:53.911; completed 17:49:54.260; exit 0xFFFFFFFF (closed by this runner) 17:49:57.781; saved settings unchanged 17:49:57.940; no ENDED (case-sensitive); newest crash folder 2026-11-29 01:31:13; git: setup file not modified | holds |
| W (written down) | see the tables below | | written down |

## P1: scripts 4 and 9 of each session

| Session, script | win | rise-ms | run>600 | top-max | top-speed-600ms | back-ms | back-value |
|---|---|---|---|---|---|---|---|
| tscontrol1, 4 | 1/2/3/4 | - / - / - / - | 0/0/0/0 | 504 x4 | 503.3 x4 | 50/51/46/50 | 504 x4 |
| tscontrol1, 9 | 1/2/3/4 | - / - / - / - | 0/0/0/0 | 504 x4 | 503.3 x4 | 50/50/50/50 | 504 x4 |
| timeslice1, 4 | 1/2/3/4 | 50/49/50/50 | 23/23/23/23 | 670.3 x4 | 10560.2/12351.6/10394.2/11678.3 | 249/250/250/250 | 504 x4 |
| timeslice1, 9 | 1/2/3/4 | 50/50/50/50 | 23/23/23/23 | 670.3 x4 | 12351.6/10884.3/10412/11687.8 | 251/250/250/250 | 504 x4 |

## P2 and the strafe speeds (reader section b)

| | tscontrol1 | timeslice1 |
|---|---|---|
| forward / back | 503.3 / 503.3 | 8985 / 8997.1 |
| walk | 261.1 | 10407.5 |
| crouch | 170.5 | 8730.5 |
| strafe right / left | 466.5 / 499.5 | 7918.6 / 9235.8 |

## P3: smoothness of move-forward (reader section c)

| | tscontrol1 cam | tscontrol1 pos | timeslice1 cam | timeslice1 pos |
|---|---|---|---|---|
| window | [1202, 1941], 173 steps | same | [1203, 1978], 181 steps | same |
| median cm | 2.1 | 2.1 | 536.6 | 0 (ref = mean 2.029) |
| p5 / p95 | 0.952 / 1.048 | 0.952 / 1.048 | 0.915 / 1.033 | 0 / 3.993 |
| stalls | 0 | 0 | 0.022 | 0.735 |
| backward | 0 | 0 | 0 | 0 |
| largest | 1.286 | 1.286 | 1.096 | 3.993 |
| tick / between | n=47 med 1 / n=126 med 1 | same | n=49 med 0.998 / n=132 med 1 | n=49 med 3.993 / n=132 med 0, stalls 1 |

sim (written down): tscontrol1 = its pos; timeslice1 = its pos (median 0, stalls 0.735, largest 3.993).

## P4: every aim time (ms, sight/weapon)

| | tscontrol1 in | tscontrol1 out | timeslice1 in | timeslice1 out |
|---|---|---|---|---|
| aim-toggle | 204, 203, 203, 204, 204 | 171, 171, 171, 172, 170 | 206, 203, 205, 204, 205 | 171, 170, 171, 171, 171 |
| aim-hold | 204/204 | 175/171 | 204/204 | 175/171 |
| aim-reentry | 200/204, 200/205 | 171/171, 171/171 | 204/204, 204/204 | 171/171, 171/171 |
| adsFrac backward | 0/378, 0/73, 0/150 | | 0/378, 0/77, 0/148 | |
| opticX backward | 4/378, 0/73, 1/150 | | 5/378, 1/77, 1/148 | |

## P5: the ten kicks (degrees)

| shot | tscontrol1 | timeslice1 | difference |
|---|---|---|---|
| tap 1 | 0.384 | 0.376 | -0.008 |
| tap 2 | 0.375 | 0.374 | -0.001 |
| tap 3 | 0.374 | 0.377 | +0.003 |
| rapid 1 | 0.377 | 0.377 | 0.000 |
| rapid 2 | 0.301 | 0.302 | +0.001 |
| rapid 3 | 0.365 | 0.342 | -0.023 |
| rapid 4 | 0.295 | 0.331 | +0.036 |
| rapid 5 | 1.191 | 1.208 | +0.017 |
| ads tap 1 | 0.392 | 0.360 | -0.032 |
| ads tap 2 | 0.413 | 0.413 | 0.000 |

## W: written down beside tscontrol1

| | tscontrol1 | timeslice1 |
|---|---|---|
| (f) response, move-forward press 1 / press 2 | 9 / 8 ms (pos = cam = sim) | 24 / 16 ms (pos = cam = sim) |
| (f) response, back-release speed < 493 | 8 ms | 313 ms |
| (f) sprint-out / sprint-out-2 press | 21 / 21 ms | 21 / 20 ms |
| (g) jump height pos / cam / sim | 46.5 / 46.5 / 46.5 cm | 46.4 / **0** / 46.4 cm |
| (g) left the ground, air time | 8 ms, 354 ms | 17 ms, 367 ms |
| (h) crouch press | 154.3 -> 107.3, drop 47, 50/180/405 ms, against 0 | 154.3 -> -50041.2, drop 50195.5, 37/37/310 ms, against 1 |
| (h) crouch release | rise 47, 38/183/309 ms, against 0 | rise 50195.5, 25/25/25 ms, against 1 |
| sprint-out smoothness cam | median 2.1, p5 0.988, p95 1.012, stalls 0, backward 0, largest 1.016 | median 541.938, p5 0.119, p95 1.315, stalls 0.044, backward 0.029, largest 1.318 |
| sprint-out smoothness pos (= sim) | as cam | median 2.325, p5 0.731, p95 1.462, stalls 0.029, backward 0, largest 1.534 |
| sprint-out-2 cam / pos | 2.1, stalls 0, largest 1.036 / same | cam median 537.3, stalls 0.021, largest 1.257 / pos median 2.025, p5 0.333, stalls 0.043, largest 1.597 |
| entry 2 top speeds (script 9) | 503.3 x4 | 12351.6, 10884.3, 10412, 11687.8 |
| reports | script 2 and 7: both bodies true, boolean, role 2; fixed-frame 525 / 1275 | script 2 and 7: both bodies false, boolean, role 2, controller role 2, fixed-tick-authority true; fixed-frame 528 / 1324; problems [] |
| script 11 | BP_AR_Heavy_C refused, given [] | BP_AR_Heavy_C refused, given [] |
| script 13 (cap 240) pre / top-max per window | 504/504, 504/504, 504/504, 504/504 (rise -) | 504/670.3 x4 (rise 51/50/50/47, run 23) |
| script 17 (cap 120, control only) | 504/670.3 x4 (rise 49/50/50/51) | (not in this session) |

The tail's windows are the pistol's, not the rifle's: script 11 refused in both sessions and the sprint-out-3 recordings name BP_Pistol_SemiAuto_C. K4's rule is therefore not read; the pistol rises at 120 in the control (script 17) and at 240 under the patch (script 13).

## Not foreseen

1. **The 'cam' and 'speed' columns leave the body whenever it moves.** Read from the recordings directly (camera vs position, rows more than 50 cm apart in X or 200 cm in Z): in every movement recording of timeslice1 the camera reading leaves the body 715-741 ms into the recording (about 15-40 ms after the movement input) and is back on the body (difference 0.0) once the body stands still: move-forward 397 of 399 rows, move-strafe 388 of 390, move-crouch 144 of 148, move-walk 142 of 145, sprint-out 109 of 116, sprint-out-2 88 of 105, sprint-out-3 14 of 57, all sprint-back/key recordings likewise. Example, move-forward at 1153 ms: pos (1082.7, -10050, 90.3), cam (-53798.6, 3222.2, -42864.5), speed 9479.2, velZ -8729.6; the cam X moves about 530 cm per row. In tscontrol1 no row of any of these recordings has the camera off the body. This is what P2's, P3's cam and W's crouch and jump-cam numbers measure. No picture was taken in this block, so whether the drawn view itself left the body is **not read**.
2. **The body's own speeds, from positions** (my reading of the recordings, 1200-2200 ms, not a term's number): move-forward 476.1 cm/s (tscontrol1 491.8), move-crouch 167.5 (166.5). In sprint-out, per 250 ms from 700 ms: timeslice1 326, 486, 507, 502, 589, **659**, 244 (then the body stops, 0), against tscontrol1 at 240 330, 486, 504, 503, 503, 502, 435 and tscontrol1 at 120 (sprint-out-4) 318, 487, 503, 502, 565, 657, 665, 671, 667. So the body does reach the pistol's sprint pace under the patch in entry 1; the reader's top-speed-600ms of 10394-12352 that makes P1 hold is the broken speed column, not that pace. sprint-out-2 (entry 2) reaches 504 and stops at 0 from 1950 ms: no sprint pace before it stops.
3. pos moves only on simulation steps under the patch: about 8 cm every fourth 240 Hz frame (tick med 3.993, between med 0, stalls 0.735), exactly the case the MEANING names ("P3 with stalls near 0.74").
4. Both gate lines say "a shot at its chest first meets: Plane2 - <<AStaticMeshActor>>" (tscontrol1: "nothing"); 393 / 392 cm from the dummy against 397 / 399. The gate still reports arrived and swapped, and the hits PASS.
5. Script 11 refused the rifle in both sessions (see above).
6. The window guard: a test window was in the foreground for 478 ms (one request to minimize; tscontrol1 0 ms).
7. The kits stood 337 cm from the dummy (tscontrol1 354 cm). AreaControl errors 1 in both sessions.
8. No 'NOT A FULL RECORDING', every script stage answered with problems [], runner-timeslice1.err is empty, saved settings unchanged, frame rates 239.5-240.4 engine frames/s in the movement recordings.

## Verdict

The block is not void: KS0, KP0, KR, K1 and K3 of tscontrol1 hold, and S0, P0 and R hold here (the switch read false on both bodies in both entries). P1 holds by the letter (the sprint's top value rises to 670.3 in 8 of 8 windows at 240 frames a second; the body's own pace reaches 659 cm/s in entry 1's sprint-out), P4, P5, P6 and X hold. **P2, P3 and P7 fail**: speeds 8985 / 10407.5 / 8730.5 against 503.3 / 261.1 / 170.5; move-forward cam median 536.6 cm and pos stalls 0.735 with largest 3.993; AreaControl's kit line errors 1. By the MEANING the patch stays out. P3 failing with pos stalls 0.735 is the case the MEANING names: the movement state's interpolation copy is missing or not valid in this setup, and its next step is a staged diagnostic bridge build reading state +0x38, copy +0x60 and both positions, not a workaround. The camera reading's departure from the body (item 1 above) is beyond what the MEANING foresaw and belongs in that diagnostic.
