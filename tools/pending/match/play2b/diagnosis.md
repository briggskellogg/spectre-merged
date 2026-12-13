# matchplay2b: diagnosis (read-only)

## Summary
1. The site, the bomb in hand, both plants and the swaps never did their work. Every trial after the shots
   (site-walk, equip-bomb, plant, plant-fire, swaps) stopped itself at 456 ms with `stopReason`
   "player-active-before-start" (MEASURED replies 42, 45, 48, 52, 57; probe `end` reply 63 `records`). That is the
   probe's own stillness guard (match-play-2.js:284-290), which fires 50 ms before site-walk's first teleport (500 ms).
   So the body was never placed outside or inside site A: it stayed where shoot-3 had put it, [4942.6,-1456.1,90.3],
   400 cm from the enemy, about 40 m from site A [3295,2155,0] (MEASURED 35 `placeAfterMove`, 42 `after.place`).
   "No objective zone" is true but is not why: nothing was tried. Pictures 8 to 16 are one view because nothing moved.
2. Why the guard fired is NOT settled (it records no numbers). It passed in every trial before shoot-3, failed in
   every one after. INFERRED candidates: the control rotation still moving after the shots (recoil pitch correction is
   on: match-input-preferences reply), or the unwrapped pitch compare (line 287) after shoot-3's pitch -4.2. In
   matchplay1 the guard was dead (its `pc.GetControlRotation()` is refused), so its teleport into the site ran.
3. The view (Q1): "control" = `pawn.GetControlRotation()`; "camera" = `PlayerCameraManager.K2_GetActorRotation()`;
   heading = atan2 of the pawn's place change. The Turn axis (bound to MouseX, DefaultInput.ini:269) turned nothing
   (MEASURED rows, LOOKED AT film 114.4-115.6). A written control rotation moves the walk (heading -10 = control) but not
   the camera (camera stayed 0). Under Role 2 for 250 ms the camera and the body's yaw jumped to the control's -20 and
   kept it after Role 3 came back; later writes were again not followed. As the session stood a player could NOT look
   around on the map; a real mouse was never tried.
4. The camera read is the true view: in picture 8 the three bot bodies sit exactly where camera yaw -20 / pitch 0 and
   FOV 103 put them (the target 170 px right of the crosshair, computed 18.5 deg). LOOKED AT + INFERRED.
5. The shots (Q3) missed. The crosshair sat on the red wall left of the target in all three shots (LOOKED AT film
   136.3-137.7); the game's own aim code in the bundle starts from the pawn's eyes view point (45925, 14396, 40941) and
   the eyes read [0,0] = the camera, not the control (MEASURED forms-pawn). "Hits do not register on a map" is not
   supported: the probe judged the aim by the control angle (0 deg) instead of the camera angle (18.5 deg).
6. The cure (Q2): MEASURED item before [38.5,17.3,-26.9], reference under Role 2 [38.4,17.1,-14.9] (12 cm higher),
   a-d within 0.2-2.1 cm: holds. LOOKED AT: before = only the pistol's corner at the bottom (as in all matchplay1 start
   pictures); after = slide and hand up at the right (pictures 5-7, film from 122.1 s). Normal look: not settled.
7. The bomb (Q4) was picked up by walking over it in turn-v0's walk (path passed 96 cm from it; film about 116.4 s),
   before the cure; bomb-walk then answered "carried already" and its record has no `how`, `walkFrom`, `walkTo`: hence
   the reader's three None.
8. The bot (Q6): the script starts bots only at the preparation start (`StartBotAI`, 51142); nothing restarts a brain
   mid-combat. It read running at the watch (after the teleport beside it and the shots), not moving. Cause native, unknown.
9. The form camera-view-target-pov (Q7): `cam().ViewTarget.POV.Location` came back undefined (error on `.X`), though
   `ViewTarget.Target` reads. The camera actor's rotation already answers the view (point 4); `pawn.GetActorEyesViewPoint`
   answers too and agreed with it.
10. Goal: MEASURED working: three bodies, options, bots stopped, walking, bomb pickup by walking, the cure, firing.
   MEASURED broken: mouse look. Untried here: the site, the plant, swaps, a hit, a round end (matchplay1 planted).
11. Faults: the guard (no numbers, no reason; silent kill of five trials), the reader (prints "not inside", "no objective
   zone", nothing for W, and still says complete), the shot verdict (control angle), the terms (no rule for a stopped
   trial, no check that pictures differ or the body moved).
Clips: the cure 120.5-125.5 s; the shots 135.0-138.5 s (keys listed in section Clips).

## Times used
- Film start 19:52:18.156 (logs/video-matchplay2b.txt), length 184.9 s (ffmpeg). The probe's `now()` maps to film
  seconds as now/1000 + 31.9 (from the picture cure-250-during, epoch 1797130460726, read 8 ms after `reference` at
  90659), then minus about 0.3 to 0.4 s, calibrated on three film events: the Role 2 jump seen at 122.05-122.1
  (predicted 122.36), the teleport seen at 135.4-135.6 (predicted 135.83), the first clip drop 12 -> 11 seen at 136.6
  (Fire pressed predicted 136.93). Film times below are +-0.2 s. INFERRED.
- Pictures (MEASURED `asked` epochs, film seconds): 1 s-bodies 79.8, 2 v0-view 113.1, 3 v0-turned 118.6, 4 c250-before
  120.9, 5 cure-250-during 122.6, 6 cure-250-back 122.9, 7 cure-250-held 132.6, 8 e-shot 137.6, 9 p-walk 145.1,
  10 l-walk 150.5, 11 l-site 152.1, 12 l-during 158.1, 13 l-after 159.6, 14 l-fire-during 162.7, 15 l-fire-after 164.2,
  16 l-planted 165.0 (the picture epochs are the probe's; the film shows the same content about 0.3 s earlier).
- Contact sheets beside this file: turn.png (113.6-117.6, 4/s), cure.png (120.6-125.35, 4/s), teleport.png
  (133.0-135.8, 5/s), shots.png (135.6-139.0, 5/s), shots-crop.png (centre crop 136.3-137.7, 10/s),
  after-shots.png (139-168, 1/s), mp1-sheet.png (matchplay1 pictures 1-13 and twopucks1 2-4).

## Q1. The view
What each read is (READ mod/probe/match-play-2.js):
- "control": `pawn.GetControlRotation()` (line 166 `ctrlOf`), reported [pitch, yaw] wrapped to -180..180 (247).
- "camera": `pc.PlayerCameraManager.K2_GetActorRotation()` (164, 167); its place `K2_GetActorLocation()` (168).
- "actorYaw": the pawn's `K2_GetActorRotation().Yaw` (248).
- walk heading: atan2 of the pawn's `K2_GetActorLocation()` change between 1700 ms and 3000 ms of the turn trial
  (485-491); compared with the camera yaw read at 1700 ms ("settled").
What was measured (reply 27, `rows` every 50 ms, `inputs`):
- Turn axis 0.5 from 713 to 1001 ms: control stayed [0,-20], camera [0,0], actor yaw 0 in every row to 1306 ms.
  `turnedBy 0`. MEASURED.
- At 1300 ms the aid wrote control yaw -10: rows from 1353 ms read control [0,-10], camera still [0,0], actor yaw 0.
- MoveForward 1801-2810 ms: the body went from [-4888,-1031] to [-4398.1,-1117.2], 497.4 cm, heading -10 = the
  control's yaw, 10 deg off the camera. MEASURED. The walk follows the control rotation, the screen does not.
- At 3100 ms the control was written back to -20 (rows from 3162 ms).
What the film shows (LOOKED AT turn.png): 113.6 to 115.6 s the building, the floating ATTACKERS ATTACK lettering and the
crosshair do not shift at all, through the Turn axis (about 114.4-114.7 s) and the write (about 115.0 s). From about
115.85 s the view moves forward into the lettering (the walk); its 10 deg sideways drift is not resolvable at sheet scale.
Why the camera read [0,0] at v0 and [0,-20] at the shots (MEASURED reply 31): `before` at 90451 camera [0,0],
actor yaw 0; Role 2 written at 90451; `reference` at 90659 (208 ms later, roles 2/false everywhere) camera [0,-20],
actor yaw -20; check a at 91011 (Role 3 back) camera -20; the aid then wrote control -10 (check b control -10, camera
-20, actor yaw -20) and the camera never followed again through d (100707). Teleports keep the actor's rotation
(match-play-2.js:602 passes `K2_GetActorRotation()`), so at the shots the camera was still [0,-20] (reply 35 `aimRead`).
So: the camera takes the body's yaw; the body's yaw took the control's yaw only while Role 2 stood.
What in the game's script moves the camera with the control rotation: READ, nothing in the bundle. The bundle's own
`SetControlRotation` calls are the spectator cameras (82330, 82631); the gameplay consumers of the view use
`pawn.GetActorEyesViewPoint()` (fire/melee 45925 with `GetCameraDamageStartLocation` 14396, planting 40941, traces 7660)
and `ForceViewRotation` (e.g. 19633, 66011, 70494), a pawn-side view rotation separate from the controller's. MEASURED
forms-pawn (reply 15): pawn eyes rotation [0,0] while the pawn's control rotation was [0,-20,0]. The step from control
to pawn view is native (not in the bundle). INFERRED from the Role 2 result: the native fixed-tick input path feeds the
control rotation into the pawn's view only when the body is an autonomous proxy (Role 2); under Role 3 (authority with
no client sending input) the view state is never fed, so the camera stays where it was. The bridge's own log lines
"local movement installed" and "Aim presentation: step-start copy installed" (transcript, localpresentation stage) are
the project's native layer acting there; which of its paths is Role-dependent is not read here.
Bottom line: as the session stood, a player could not look around on the map. MEASURED: the Turn axis, which is the
mouse's X axis (runtime/inspected-assets/Spectre/Config/DefaultInput.ini:269 `AxisName="Turn" ... Key=MouseX`), turned
nothing, and even a turned control rotation does not move the camera under Role 3. A real mouse was not used (the test
input is the engine's own injection); that it would behave the same is INFERRED, not measured.

## Q2. The cure
MEASURED reply 31: `before` (Role 3, 90451) item [38.5,17.3,-26.9] (x forward, y right, z up, cm, in the camera actor's
frame); `reference` (Role 2 standing, 90659) [38.4,17.1,-14.9], 12 cm from before, nearly all upward; roles put back
at 90706 (`restored` true); checks a (91011) [38.3,17,-14.8], b (91811, after the Turn axis and the +10 aid)
[38.3,17.2,-14.4], c (93411, after a 455 cm walk) [36.5,16.3,-15], d (100707) [38,17.1,-13.8]; from the reference
0.2/0.5/2.1/1.2 cm; Role 3 with authority at a and d; verdict holds. The pistol stayed in hand (`pistolInHand` true).
LOOKED AT (full frames): picture 4 (before) only a sliver of the pistol at the bottom edge near x 920-1000 (1280-wide);
the same low look in pictures 1-3 and in all of matchplay1's start pictures (mp1-sheet). Pictures 5 and 6 (during
Role 2, just after the put-back) and 7 (10 s later, by the truck): the slide, sights and gloved hand stand up at the
right, x 910-1140, y 455-720; 5, 6 and 7 are the same pose. Film cure.png: low until 121.85, raised from 122.1 (the
same frame the view jumps 20 deg), raised to 125.35 and in every later frame to 168 s (after-shots.png).
Is the raised pose the normal one? Not settled. matchplay1 has no raised pistol on the map. The practice range picture
logs/shot-twopucks1-002.png shows the pistol up at the right too, but tilted up more steeply; that view looks down at
the floor, so the poses cannot be compared, and no range read of the item in camera space exists (only the six map
reads near [38,17,-26]). INFERRED: the raised pose looks like a held pistol, the low one does not.

## Q3. The shots
Where the game's fire starts and points: READ, the gun's hit trace is not in the bundle (searched for its trace and aim
calls; only melee is). The bundle's closest code, the knife: direction = `GetActorEyesViewPoint().OutRotation` composed
with `GetWeaponAimRotation(0)` (45925-45927), origin = `GetCameraDamageStartLocation` (14396); planting faces the eyes too
(40941). The muzzle is not used for aim in any read code. MEASURED reply 15: eyes rotation [0,0] = camera, not the
control [0,-20]. INFERRED: the pistol's shots go where the camera looks, not where the control rotation points.
MEASURED reply 35: teleport true to [4942.6,-1456.1,90.3]; aim written [-4.2,-1.9] and read back on the control; camera
[0,-20]; angle to the chest 0 deg by control, 18.5 deg by camera, 400 cm; three shots, clip 12 -> 11 -> 10 -> 9,
health 100, damage 0.
LOOKED AT picture 8 and shots-crop.png: the crosshair is on the red wall beside the crates, left of the standing figure;
the crosshair opens (fire spread) at 136.6, 137.0 and 137.4 s, the muzzle flashes at about 137.0 and 137.4 (shots.png);
the view never moves. No tracer and no impact mark are resolvable in the compressed film at the wall (not settled).
Geometry check (INFERRED from MEASURED numbers): with camera yaw -20, pitch 0, horizontal FOV 103 at 1280 px, the
target's chest (yaw -1.9, pitch -4.2) projects to x 810, y 397; the other two bot bodies (places from facts-f1, reply 8)
to x about 383 and 956. Picture 8 has figures at about x 390 (kneeling), 810 (standing) and 960 (behind the gun): the
standing one at 810 is the target, about 170 px right of the crosshair.
Verdict: "hits do not register on a map" is not supported; the shots most likely missed by 18.5 deg. The probe used the
control angle when the pawn form answered (match-play-2.js:625), following the terms (play2 terms line 194-195).

## Q4. The bomb
MEASURED reply 27 rows: the turn walk passed x -4504 at y -1098.6 (row 2713 ms), 96 cm from the bomb at
[-4505,-1195,-97.4] (reply 8). Reply 37: the bomb's pawn owner is the held body at 109482. LOOKED AT: picture 2
(113.1) shows the bomb icon "DROPPED" at the right; picture 3 (118.6) "CARRYING"; turn.png shows the label from about
116.35 s. INFERRED: picked up by walking over it during turn-v0's walk (no Use pressed anywhere before; inputs listed in
replies 27 and 31).
Why the reader prints None (READ match-play-2.js:635 and read-matchplay2b.py:439): with the bomb already carried the
probe makes a record `{carried:true, already:true}` and stops it at once, without `how`, `walkFrom`, `walkTo`
(MEASURED reply 39: `stopReason "carried already"`); the reader prints `rec.get('how')`, `walkFrom`, `walkTo`: None.

## Q5. The site
matchplay1 (READ mod/probe/match-play.js:460-473; MEASURED logs/feel-matchplay1-script-50-match-play-result-site-go.json):
teleport at 500 ms straight to the site's place +100 cm, [3295,2155,100]; `teleported` true; after: place
[3295,2248.1,90.2], zone BP_Obj_Bombsite_A_3, site state 2, can plant true; then the plant held.
matchplay2b (READ match-play-2.js:667-699): at 500 ms a teleport to 200 cm outside the site's bounds
(`LibSystem.GetActorBounds`), facing the middle at 900 ms, MoveForward from 1200 ms, fallback teleport into the middle at
4500 ms. MEASURED reply 42: `stopReason "player-active-before-start"`, `ended 456`; no `teleported`, no `dest`, no
`extent`, no `reads.placed`, no `fallback`: none of the timers ran (rec.stop clears them, line 277). After: place
[4942.6,-1456.1,90.3] = shoot-3's `placeAfterMove`, zone none, site state 2, can plant false.
What "inside an objective zone" needs: READ, the probes read `pawn.GetCurrentObjectiveZone()`; matchplay1 measured it
answering the site when the body stood at the site's place. Not tested here because the body never moved.
Did the body move? No: same place in replies 35 (after), 42 (start and after); pictures 8-16 identical except the
timer and the reveal-walls text; after-shots.png (139-168 s) no movement. No teleport was refused: none was asked.
The label "ATTACKER START" stays on the HUD's left after the teleport to the defenders' yard (pictures 8-16); INFERRED a
stale area label, not the body's place.
Whose fault: the probe's guard, triggered by a state that began with shoot-3. The cure did not trip it (shoot-3's own
guard at 450 ms passed, after the cure; reply 35 `stopReason duration`). Every trial after shoot-3 tripped it. What
shoot-3 changed: the teleport, the first non-zero pitch write (-4.2), three shots. Which one keeps the control rotation
(or a key read) changing is not settled; see Summary 2. Map state is not the cause (site state 2, round state 4, 77 s
left, MEASURED reply 42 and 40).
Same for equip-bomb (reply 45: the AuxiliaryWeapon tap at 700 ms never sent, `inputs` empty), plant and plant-fire
(replies 48, 52: `inputs` empty; holds of 5400 ms never pressed) and swaps (reply 57: `swaps` empty, both taps never
sent). So no plant key was ever pressed in this session.

## Q6. The bot
MEASURED: stop-b4 brain running true -> false (digest line 55; transcript stage stop-b4 at 19:54:03.9); read-b4b at
19:54:10 still false; bots-watch reply 58 running true from 0 ms (probe time 133803, film about 165.4) to 10 s, place
unchanged [5342.4,-1469.6,90.3]; stop-p1 true -> false; bots-travel reply 61 false for 5 s.
READ bundle: the script stops every bot at the round start (`initializePlayerForRoundStart`, `AiC.StopLogic("GameState")`
50510) and starts them only at the preparation start (`notifyBots_RoundPreparationStateStarted` -> `StartBotAI` 51142,
called 50773); the other AI calls are events (`SendRoundStartEvent` 50509, `SendPrepPhaseStartEvent` 51143,
`SendRoundEndEvent` 51152). Nothing in the script restarts a brain mid-combat.
When: between 19:54:10 (stopped) and the watch start (running). Between them: the teleport 400 cm in front of the bot
and three shots (film about 135.5-137.3). INFERRED candidates: native AI response to the enemy coming into view or to
shots (a behaviour tree service or perception restarting logic). Not settled; matchplay1 also left the bot running
(its digest: "bots left [True]") after the same teleport and a shot.

## Q7. camera-view-target-pov
READ match-play-2.js:448: `const v=cam().ViewTarget.POV; vec(v.Location) ...`. MEASURED reply 15:
"TypeError: cannot read property 'X' of undefined": `v` existed (else the error would name 'Location'), `v.Location`
did not. `cam().ViewTarget.Target` does read (view-v0 `viewTargetIsPawn` true). INFERRED: the script layer gives the
view target struct but not POV's fields (the camera view struct may not be exposed to the scripts); not settled.
Forms that answer the camera's true view: the camera actor's own rotation and place (`K2_GetActorRotation`,
`K2_GetActorLocation`), already read and confirmed by picture 8's geometry (Q3); `pawn.GetActorEyesViewPoint()` answered
the same rotation [0,0] and place [-4888,-1031,55.2] as the camera actor (reply 15). Untried here and to be tried alone
first: `pc.GetPlayerViewPoint()` (an engine controller call; its exposure to the scripts is not known). Refused
earlier: `PlayerCameraManager.GetCameraRotation()` (abil1a, cited in play2 terms line 101-103).

## Q8. For the owner's goal
Measured working on the map (this session unless named):
- three bodies by the travel options; 99-round options honoured (digest 36-41);
- one enemy bot admitted and stopped at states 3 and 4, standing still (digest 42-56);
- MoveForward walks the held body (497 cm, 455 cm), along the control rotation (reply 27, 31);
- the bomb picked up by walking over it (Q4);
- the Role 2 cure raises the pistol and keeps it through a turn, a walk and 10 s, Roles back to 3 (reply 31);
- the pistol fires: clip 12 -> 9 (reply 35), spread and flashes on film;
- the test teleport works (reply 35);
- matchplay1: the plant from a teleport into site A (planted at 4763 ms, fuse 50 s) and two swaps.
Measured broken:
- looking around: the Turn (mouse X) axis turns nothing; a turned control rotation does not move the camera under
  Role 3 (Q1); so aiming at anything means the screen and the shot point elsewhere than the control;
- the bot's brain does not stay stopped (Q6).
Untried in this session (nothing pressed): walking into the site, the bomb in hand, the plant by AuxiliaryWeapon or
Fire, the swaps, the round after; a hit with the camera on the target; a real mouse; switching sides.
Faults the next issue must fix:
- Probe, guard: record the start and 450 ms reads (raw pitch, yaw, and which key read held) and the reason that fired;
  wrap the pitch difference like the yaw (line 287); decide whether the guard should run at all in an unattended run,
  or let it only report. A guard that stops must make the stage count as not run.
- Probe, after-shot state: read the control rotation every 100 ms for a few seconds after the shots, to settle what
  moves.
- Probe, shots: aim and judge by the camera (the view the shots use, Q3), or by the eyes view point; teleport with a
  rotation that faces the target (the camera follows the body's yaw) instead of only writing the control rotation.
- Probe, bomb-walk: when already carried, still fill `how` ("before the trial"), and say when it was picked up.
- Reader: print every trial's `stopReason`; mark x (not run) for "player-active-before-start" and for a trial whose
  `inputs` is empty when it should have pressed; print W when `swaps` is empty; never print "why: no objective zone"
  for a trial that never placed the body; check that the body's place changed between stages that move it; flag
  consecutive pictures that do not differ. With these rules matchplay2b would read P, L and W as x, not complete.
- Terms: the shot reading's rule (control angle first) and the missing rule for a self-stopped trial; the parts table
  names "the owner holds a key" as a false failure of the guard but gives the reader no way to show it.

## Clips for the owner
A. The cure, film 120.5-125.5 s. Before (low pistol, only its corner at the bottom) to 122.0; at about 122.05 the view
   swings about 20 deg left and the pistol comes up; the raised pistol stays through the rest. Pressed or done by the
   test inside the range (+-0.2 s): Role 2 written on the controller and bodies at about 122.05 (not a key), the roles
   put back at about 122.3 (not a key); Turn axis 0.5 from about 122.7 to 123.0; test aid SetControlRotation (+10 deg)
   at about 123.1; MoveForward 1 from about 123.5 to 124.5. The picture stages press nothing.
B. The three shots, film 135.0-138.5 s. Pressed or done inside: test aid K2_TeleportTo (400 cm from the bot) at about
   135.5 (the view jumps from the truck to the defenders' yard); test aid SetControlRotation toward the bot's chest at
   about 135.9 (nothing changes on screen); Fire tapped 80 ms at about 136.5, 136.9 and 137.3 (clip 12 -> 11 -> 10 -> 9;
   the crosshair is on the wall left of the standing bot). The picture stage presses nothing.
