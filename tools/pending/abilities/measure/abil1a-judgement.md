# abil1a judged: the seven walls on the owner's build v68 (session of 2026-12-10)

Reader: one read-only agent, 2026-12-10. Nothing was launched or built. This file is the only file written.
Marks: MEASURED (a readings line `logs/abil1a-readings.txt` N, or a field of the joined record in
`logs/feel-abil1a-script-<n>-ability-measure-run-collect-*.json`), READ (file and line), INFERRED (and what it rests
on). Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; Ini =
`runtime/inspected-assets/Spectre/Config/DefaultEngine.ini`.

## 0. In short

- **Prepared Wall works as the original's design for sight and shots.** It hides the dummy from the game's own sight
  test at every moment and in the pictures. Shots go through it, and the original is built that way: its boxes let
  shots pass. **Its timings differ from the script's values** (wind-down after 8.06 s, script 7; the spline gone
  0.78-1.30 s into its wind-down, where the script's wind-down state destroys it after 3.5 s). Both values can be set
  by the asset (EditDefaultsOnly), so whether they differ from the original: cannot say (see Check).
- **Partition stops sight as the original does, and shots pass through it by design**, both measured. It is laid
  along the aim line, so the dummy is mostly seen *beside* it, not through it. **It did not wind down within the
  window**: it stayed in its active state for the whole 9.9 s. The script's default is 5 s then 3.5 s, but WallLifetime
  is an asset-settable value (EditDefaultsOnly), so whether this differs from the original: cannot say (see Check).
- **Vector Wall does not work in this build.** The wall that is drawn and collides is 380 to 910 metres from its
  path. Nothing appears in the pictures, and nothing blocks sight or shots. This is the known v68 fault: its class is
  not on the bridge's list of four.
- **Hex Barrier can be seen through. That is the original's collision design:** its sections ignore the sight
  channel, and they are drawn as a translucent honeycomb. **The barrier stood at the dummy, not in front of it**:
  its surface is 8 cm short of the trace's end at the dummy's centre, the dummy's head is inside a section's
  collision, and in picture 034 the barrier's base runs through the dummy's feet. A pistol shot took the same 26 as
  without it while the sections kept 150. Because the dummy straddles the barrier, whether that bullet crossed the
  barrier cannot be said (see Check).
- **Hyper Dome can be seen through, by its collision design.** No trace and no shot crossed its shot-stopping parts,
  because the body stood inside the drawn dome. **Whether it stops a shot: cannot be judged.**
- **Smoke Shift (void: the dummy was killed by the use's own shot test)**: by hand, from the readings before the kill.
  It blocks the sight channel and lets shots through (by design). It lived 14.0 s (original 14). The game's own sight
  test still saw the dummy, because both bodies were inside the smoke, and the game's rule then ignores the smoke.
  Whether it hides from outside was not measured.
- **Forcefield (void: a Hex section left standing was in the way of the shot traces)**: its own readings follow the
  original. Collision is off while starting and on while active; it blocks shots and not sight (by design); the states
  run in order. Whether it stops a real bullet from outside cannot be tested in the range.
- In no use did the dummy lose less health through a wall than in the control shot (26 = 26 every time).

## 1. Readings common to every use (what they can and cannot say)

- MEASURED: the session ran to the end on v68 with the game still running, gate 396 cm, stand 350 cm, every facing
  check valid, the item in hand at the left press the ability's own in all six left-button uses (readings 2-9, 29-33
  and the same lines per use).
- MEASURED: every use carries the error `camera rotation: ... BP_SpectreCameraManager_C`. That is a spare reading
  (probe `mod/probe/ability-measure-run.js` 370), not a fault of the abilities.
- **The traces end exactly at the dummy.** MEASURED: before every use `vis-forward` first meets the dummy at 354-356 cm
  (readings 39, 83, 126, 177, 223, 269, 323). INFERRED (arithmetic on the record's `aim.eye` [-686,-9201,154] and
  `aim.dummy-at` [-800,-8870,90]): the line from the eye to the dummy's capsule centre is 356 cm long. So the probe's
  traces (probe 384-392) and the game's sight test (bundle 71213-71222: it also ends at `K2_GetActorLocation`) touch
  the dummy only at their last centimetre. At several moments they met **nothing** (`first=None 0 cm`; readings 48,
  129, 135, 141, 225, 271, 281). INFERRED: a `None` means nothing at all stood on the line, wall included. It does
  **not** mean that the wall blocked. Only a first hit on the wall's own actor (`(OWN)`) is evidence of blocking.
- MEASURED: `sight-dummy-to-body` was `seen=False first=None` before every use. It has no baseline, so it says nothing
  about a wall unless its first hit is the wall (Prepared Wall, Partition).
- MEASURED: one pistol shot took 26 from the dummy (health plus armour) in every control and every through-wall shot
  (readings 62-63, 103-104, 198-199, 243-244, 301-302). The dummy's health was never restored between uses.
- MEASURED: the item count (`charges`) did not change in any use (readings 36, 81, 122, 172, 218, 262, 320). Of the
  six left-button uses, only Prepared Wall gained cooldown tags (reading 65; on 3105 ms, off 13108 ms, so 10.0 s). Its
  HUD counter shows 9.5 / 8.0 / 7.2 / 4.0 (pictures 003-006). Whether the range keeps charges full, and whether the
  original does: NOT ESTABLISHED.
- The sound recording `logs/smcapture-abil1a-walls.wav` was not used. Its reader's own header
  (`tools/read-sound-capture.py` 1-19) says it can tell that something sounded after a marker, not which sound. None
  of the six questions below turns on that.

## 2. Prepared Wall (Monark; PrepWall_Spline_C + BP_Remnant_Back_Wall_C), use 1, VALID

Pictures looked at: shot-abil1a-001 (control), 002 (before), 003 (m500), 004 (m2000), 005 (shot), 006 (m6000).

1. State machine. MEASURED (reading 35): `WallTargeting@2305 > CreateSpline@3028 > SpawnWall@3063 > None@3944`. The
   wall's own machine `WallActive@3146 > WallWindDown@11206` (record `actor-states`). READ: the original's states
   WallActive then WallWindDown, then destroy (bundle 9742-9810). MEASURED: cooldown tags on for 10.0 s (reading 65)
   and charge 2 -> 2.
2. What appeared. MEASURED (readings 37-38): the spline actor and the back wall, both first seen 3146 ms. The back wall
   was 36 cm from the aim point. The spline actor's own place reads [0,0,0], the world origin, but its boxes stand
   at [-738,-9049] to [-741,-9042] (record `moments[].components`). So the "9015 cm from aim" is the root of a spline
   actor, not a misplaced wall (INFERRED from those box places). Lifetime: WallWindDown came 8.06 s after the actor
   was first seen. The spline was gone by 12504 ms (last seen 11984) and the back wall by 13025.
   READ: WallLifetime 7 (bundle 1378), InitialLifeSpan 10 (1381), wind-down 3.5 s (9949, 9789).
   **Differences:** wind-down at 8.06 s, not 7 s. The spline was destroyed 8.8-9.4 s after first sight, not 10 s.
   MEASURED (record `actor-states` and `tracked`): WallWindDown at 11206 ms, the spline last seen 11984 and gone
   12504, so it was destroyed 0.78-1.30 s into its wind-down. READ: WallWindDownState destroys the wall when a timer
   of WindDownLifetime runs out (bundle 9789, 9808-9810), 3.5 s in the script (9949); PreparedWall_Spline's script
   does not change it (1369-1386). Both WallLifetime and WindDownLifetime are EditDefaultsOnly (bundle 10234-10240),
   so the asset may set its own values. Cause: NOT ESTABLISHED. The census runs every ~520 ms (record `tracked.samples`), and the machine's start may lag
   the first census.
3. Sight. MEASURED: `sight-body-to-dummy` false, first hit own `PrepWall_Spline_C` at 156-160 cm, at 500, 2000 and
   6000 ms. `sight-dummy-to-body` first hit own `BP_Remnant_Back_Wall_C` at 48-49 cm. `vis-forward` and `vis-back`
   were blocked by own at every moment (readings 41, 48, 55). Across: the back wall and the middle box blocked 4/4 on
   the sight channel (readings 44, 51, 58). Collision index -1 at 500 ms, then 27. The blocking boxes were on (first
   1, last 1), and the distortion boxes were on from 2000 ms (record `components.fields`). READ: CollisionWindUpDelay
   0.6 (1379).
4. Shot. MEASURED: `shot-forward` reached the dummy at 500 and 6000 ms (`None` at 2000, see section 1). Across: shot
   blocked by own 0/4 at every moment. Shot test: the control took 100/50 -> 91/33, the through-wall shot 91/33 ->
   82/16 (readings 62-63). **The shot went through.** READ: each blocking box responds Overlap to the Shot channel
   14 (bundle 10034) and Block to Visibility (10031). MEASURED: ExtraCube and the back wall's box carry profile
   `WorldOverlapActorOverlapShotBlockVis` (record parts). READ: Ini 268, "block visibility ... but only overlap
   shots". **Shooting through is the original's design.**
5. Drawn. MEASURED (pictures): 003 shows a bright wall forming, with the dummy's outline still faintly seen through
   the mesh. In 004, 005 and 006 a large translucent panelled wall fills the right half of the view and the dummy
   cannot be seen. In 005 the view is put on the dummy's centre, and the dummy is hidden behind the wall's bright edge
   and panel.
6. Original vs measured. Sight blocked and shots passing both match the READ design. The timings differ from the
   script's values, as in point 2 (wind-down late by 1.06 s, destroyed 2.2-2.7 s early within the wind-down); whether
   they differ from the asset's own values cannot be said.

## 3. Partition (Ghostlink; AR_Wall_Spline_C), use 2, VALID

Pictures looked at: shot-abil1a-007 (control), 008 (before), 009 (m500), 010 (m2000), 011 (shot), 012 (m4500).

1. State machine. MEASURED (reading 80): `WallTargeting@2284 > CreateSpline@3027 > SpawnWall@3068 > None@3885`. The
   wall's machine `WallActive@3145` had **no further change up to the window end at 13005 ms** (record
   `actor-states`). The wall was still present at the end (record `end.still-present`), and `winding-down` was false
   at 4500 ms (reading 101). No cooldown tag (reading 106); charge 2 -> 2.
   READ: WallActiveState sets a timer of WallLifetime 5 s (bundle 9751, 9948), then WallWindDown, then destroy
   WindDownLifetime 3.5 s later (9789, 9808-9810, 9949). **Difference from the script's default: the active timer
   did not end in 9.86 s, where the script's default ends it at 5 s.** But WallLifetime is EditDefaultsOnly (bundle
   10234-10236): the asset AR_Wall_Spline_C may set its own value, which no file here can read, as this report already
   allows for the dome (section 6.1). So whether it differs from the original: CANNOT SAY (correction, see Check).
   Prepared Wall runs the same states (it extends JS_AR_WallSpline, bundle 1368) and did wind down. MEASURED: by the next use the wall was gone (`leftovers` of vector-wall: alive false, reading 158).
   When and how it went is NOT ESTABLISHED.
2. What appeared. MEASURED: one spline actor, first seen 3145 ms. Its boxes ran from [-730,-9073,151] near the body
   toward the dummy (record parts), and its middle box lay at [-1027,-8213,-239], past the dummy and 239 cm below
   the floor (record `moments[1].cross`). READ: the targeting state's preview spline comes from a projectile-path
   prediction (`PredictSplinePointsOp.GetSplinePoints`, bundle 12732-12736). INFERRED from that, and from the
   picture: the spawned wall follows the same forward path, so laying it along the aim line is the ability's own
   design. That the wall's points are the preview's points was not read. Whether the original's path also goes below the floor: NOT ESTABLISHED.
3. Sight. MEASURED: `sight-body-to-dummy` false, first hit own wall at 96-98 cm, at 500, 2000 and 4500 ms.
   `sight-dummy-to-body` and `vis-back` were blocked by own at 0 cm (the dummy's head is inside a box), and
   `vis-forward` by own at 102 cm (readings 85, 91, 97). Across: the middle box blocked 1/4, and the actor centre
   0/4 (readings 88, 94, 100). Those across traces say little: the actor centre is the world origin, and the middle
   box is underground (point 2).
4. Shot. MEASURED: `shot-forward` reached the dummy at every moment. Shot test: the control took 82/16 -> 72/0, the
   through-wall shot 72/0 -> 46/0, the same 26 (readings 103-104). READ: the boxes overlap the Shot channel (bundle
   10034). **Shooting through is the original's design.**
5. Drawn. MEASURED (pictures): 009-012 show a tall cyan column running from the bottom of the view up past the dummy
   (the wall seen end-on). The part of the dummy behind it is hidden, and the rest of the dummy stands visible beside
   it. 010 and 011 show a colour-split effect over the whole frame, which is absent in 009 and 012. Its source is NOT
   ESTABLISHED: the distortion boxes read off (`distortion first 0 last 0`) at all three moments (readings 89, 95,
   101). **Difference:** Prepared Wall's distortion boxes came on (section 2.3). Partition's stayed off at 500 ms with
   a collision index of 21, while READ bundle 9853-9877 switches them on for indices up to the current one. Cause NOT
   ESTABLISHED.
6. Original vs measured: sight blocked and shots passing match the design. The lifetime is longer than the script's
   default (point 1); against the asset's own value it cannot be judged. The distortion state differs from Prepared
   Wall.

## 4. Vector Wall (Vector; BP_Momentum_LightWall_C), use 3, VALID (no shot test by the terms)

Pictures looked at: shot-abil1a-013 (before), 014 (m300), 015 (m600), 016 (m2000), 017 (m6000).

1. State machine. MEASURED (reading 121): `ChooseWall@985 > SpawnWall@1728 > None@2465`, charge 2 -> 2.
2. What appeared. MEASURED (readings 123-125; record `projectiles`): the actor was spawned at the hand ([-743,-9036,140]
   at 1728 ms). From 1749 ms its actor and collision places were 38,000-91,000 cm away (e.g. [7663,-295,-31066]),
   while its simulated place moved slowly toward the dummy ([-759,-8988,113] at 1950 ms, about 225 cm/s). Only 1 of
   26 rows in 0-500 ms was within 1 unit ("NOT all"). MEASURED (record `projectiles` rows, corrected): the simulated
   place stood on the body-to-dummy line at the 300 ms moment (2007 ms: [-764,-8975,109]) and the 600 ms moment
   (2305 ms: [-785,-8913,102]), reached the dummy's place at 2507 ms ([-800,-8869,101]) and went on past it; it sank
   below the floor from about 4765 ms (z -83) and stayed at z -288/-289 from 5787 ms (not judged). Life-span field 10.99. The actor was still present at the window end and gone by the next use
   (reading 205).
3. Sight. MEASURED: before the use the game's sight test saw the dummy. At 300, 600 and 2000 ms it met **nothing**,
   and at 6000 ms it saw the dummy again (readings 129-147). No trace met the wall at any moment, and the across
   traces through the actor met nothing (it is far away). At the 300 and 600 ms moments the simulated wall stood on
   the line (point 2), and still nothing on the line was met: the place where the wall should be had no collision.
4. Shot. No shot test (terms 6). MEASURED: `shot-forward` met nothing or the dummy and never the wall.
5. Drawn. MEASURED (pictures): in 014-015 the device is in hand with its prompts showing. In 016-017 the pistol is
   back. **No wall is seen in any picture.**
6. Original. READ: a projectile, JS_MovingWall (bundle 26199). MEASURED (record parts): its box carries
   `WorldOverlapActorOverlapShotBlockVis`, so by design it would block sight and let shots through (Ini 268). READ
   `tools/pending/abilities/thrown-objects.md` 15-22, 73: v68's display copy covers four classes by name and not
   JS_MovingWall, so the drawn and colliding copy is far from the path. **Fault of this build:** nothing is drawn and
   nothing collides where the wall moves. The staged v81 build is meant to cover it; it was not run here.

## 5. Smoke Shift (Morrgen; GAP_AreaControl_VisionBlocker_C -> BP_AreaControl_VisionBlockerOverlap_C), use 4, VOID

Pictures looked at: shot-abil1a-018 (control), 019 (before), 020 (m1500), 021 (m3000), 022 (shot), 023 (m8000).

Void by the terms (reading 164). MEASURED (record `dummy-changes`): the use's own shot test took the dummy from 20/0
to 0/0 at 7005 ms. A new dummy appeared at 8505 ms (100/0) and read 100/50 at 8609 ms. Everything before 8505 ms is of
the first dummy and is read by hand below (terms 7 allows this); the 8000 ms moment (11006 ms) is of the new one.

1. State machine. MEASURED (reading 171): `Equipping@2083 > Equipped@2687 > WindUp@3048 > Release@3166 >
   ThrowProjectile@3208 > None@3625`, charge 2 -> 2. Tags `Ability.Recalling` and `Ability.Status` were held
   3208-3708 ms (record `tag-changes`). READ: JSGA_RedeployThrow carries `Ability.Recalling` (bundle 16674). Whether
   this throw is that class: NOT ESTABLISHED.
2. What appeared. MEASURED (readings 173-176): the grenade exploded at 3326 ms, 32 cm from the aim point. Its actor
   and simulated places agreed (11 of 11 rows: smoke is on v68's list). The smoke actor was first seen 3409 ms and
   gone 17448 ms, so it lived **14.04 s**. READ: InitialLifeSpan 14 (bundle 12333). It matches.
3. Sight. MEASURED: `vis-forward` and `vis-back` first met the smoke at **0 cm** at 1500 and 3000 ms, so both the eye
   and the dummy's head were inside it (INFERRED: a trace that starts inside a blocking shape reports 0 cm, as the
   Hex section's 0 cm `shot-back` also shows). Across 4/4 blocked on sight. Both spheres: enabled, sight Block, Shot
   Overlap (record parts). **Yet `sight-body-to-dummy` saw the dummy** at 1500 and 3000 ms (readings 180, 186).
   READ: the game's sight test ignores every overlap actor that both pawns overlap and that holds the looking
   pawn's Head point (bundle 71218-71219, 71256-71272), and the smoke is such an actor (`extends
   JS_SpectreOverlapActor`, 12318). **Seeing each other inside the same smoke is the original's own rule.** Whether
   it hides a body from a viewer **outside**: NOT MEASURED (the body was inside).
4. Shot. MEASURED: the control took 46/0 -> 20/0, the shot through the smoke 20/0 -> 0/0, the same 26 (readings
   198-199). The shot test fired before the replacement, so it is of the first dummy. READ: Ini 258, VisionBlocker
   "block visibility and cameras but nothing else" (Shot Ignore). Correction: no file read here says the smoke's
   spheres carry that profile; MEASURED they carry `Custom` with sight Block and Shot Overlap (record parts), so
   Ini 258 is not their profile as measured. Either response lets shots pass, and no script line sets these spheres'
   collision (12318-12335). **Shooting through is consistent with the measured responses; that the asset's own
   setting is the same: INFERRED (no build step sets a collision profile).**
5. Drawn. MEASURED (pictures): 020 shows dark green smoke billowing around the viewer. 021-023 show the view inside
   green smoke, with the dummy faint but visible a few metres ahead. 023 shows a kill notice on the left.
6. Original vs measured: lifetime and shot behaviour match. The sight behaviour from inside follows the game's rule.
   From outside it cannot be said from this use.

## 6. Hyper Dome (Muu; GAP_Vanguard_Tertiary_RedeployShield_C -> BP_Vanguard_Tertiary_TS_C), use 5, VALID

Pictures looked at: shot-abil1a-024 (control), 025 (before), 026 (m2000), 027 (m5000), 028 (shot), 029 (m12000).

1. State machines. MEASURED (reading 217): `Equipping@2087 ... ThrowProjectile@3246 > None@3628`, charge 2 -> 2.
   The dome `ShieldGrow@3406 > ShieldActive@4447 > ShieldShuttingDown@18524`, and gone at 20606 (record
   `actor-states`, reading 220). Grow 1.04 s. READ GrowLifetime 1 (bundle 23283): matches. Active **14.08 s**.
   READ ShieldActiveLifetime 20.0 in the script (23281, 23183). Shutdown to gone 2.08 s. READ WindDownLifetime 2
   (23282), applied by the project's adapter (`mod/restore-local-actor-state-machines.js` 161-165), not by the
   original. **Difference:** active 14.1 s against the script's 20 s. INFERRED: the Blueprint may set its own value.
   Its health reads 300 where the script sets 150 (23300), so Blueprint values do differ from the script's. NOT
   ESTABLISHED.
2. What appeared. MEASURED: the dome exploded at 3385 ms and its actor stood 9 cm from the aim point (readings
   220-221). The thrown capsule's actor was 70,052 cm from its simulation (whether its class is on v68's list was not
   read: correction), but the dome was placed at the simulated landing point.
3. Sight. MEASURED (record parts): ShieldStaticMesh and ShieldSphereCollision are both enabled with
   `BlockAllDamage`, sight Ignore and Shot Block. The visible `Cylinder` overlaps sight. The sight test met nothing at
   2000 ms (see section 1) and **saw the dummy** at 5000 and 12000 ms (readings 225, 231, 237). READ: Ini 261,
   BlockAllDamage ignores Visibility. **See-through is the original's collision design.**
4. Shot. MEASURED: no trace met any part of the dome at any moment: forward, back, and the across traces at eye
   height through its centre, 0/4 (readings 228-240). The control took 100/50 -> 91/33 and the shot 91/33 -> 82/16.
   The dome's health stayed 300 (reading 244). READ: same-team damage is ignored (bundle 23298). **No line crossed the
   dome's shot-stopping parts**, so whether it stops a shot **cannot be judged** from this use. See point 5 for why.
5. Drawn. MEASURED (pictures): 026-029 show a large cyan-striped floor pattern under and in front of the viewer, a
   rainbow-sheened transparent dome over the whole view, and its far edge arc behind the dummy. **The body is inside
   the drawn dome** and the dummy is plainly visible. INFERRED from the pictures with point 4: both bodies were inside
   the drawn dome, yet the eye was not inside its shot-stopping collision. A trace starting inside that collision
   would have reported 0 cm, as Hex's `shot-back` did. So either the collision is much smaller than the drawn dome,
   or it does not answer line traces. NOT ESTABLISHED: the probe reads no radius or bounds.
6. Original vs measured: see-through matches the profile. Whether it stops shots is open. The active time differs
   from the script default.

## 7. Hex Barrier (Bloom; BP_Medic_Shield_TS_C + 4 x BP_Medic_ShieldSection_TS_C), use 6, VALID

Pictures looked at: shot-abil1a-030 (control), 031 (before), 032 (m500), 033 (m2000), 034 (shot), 035 (m6000); also
036-039 (Forcefield's use, in which it still stands).

1. State machine. MEASURED (reading 261): `Target@2084 > PlaceAnim@3028 > WindDownAnimState@3209 > None@3909`,
   charge 1 -> 1.
2. What appeared. MEASURED (readings 263-268): the targeting actor; the shield 4 cm from the aim point; four sections
   (roots at [-727,-9080,0]; StaticMesh at z 70; boxes and Niagara at different places around it). They were still
   present at the window end (13007 ms) and still alive through the Forcefield use (reading 349). READ: the script
   gives the shield no lifetime. It is destroyed on round reset (bundle 24097-24098) and its sections with it on end play
   (24109-24113, 24127-24140), and a section on no health (24231-24246). Whether the native parent AMedicShieldActor has a lifetime: NOT ESTABLISHED.
3. Sight. MEASURED (record parts): each section's StaticMesh is enabled with `BlockAllDamage`, sight Ignore and Shot
   Block. The sight test met **nothing** at 500 and 2000 ms (no blocker on the line, section 1) and **saw the
   dummy** through the barrier at 6000 ms (readings 271, 281, 291). Across: sight 0/4 for every actor. READ: Ini 261,
   BlockAllDamage ignores Visibility. No build step sets a collision profile on the sections (the only files that
   call a collision setter are the actor-machine step, the siphon wave step and candidates; checked by search). So
   **see-through is the original asset's own collision**, and the translucent look is its own drawing (INFERRED).
4. Shot. MEASURED: `shot-forward` first met own section StaticMesh at 348 cm at every moment, 8 cm short of the
   trace's end at the dummy's centre (356 cm) and 6-8 cm short of where the trace meets the dummy without the barrier
   (354-356 cm), and `shot-back` met it at 0 cm from the dummy's head, i.e. the head is inside a section's collision
   (readings 271, 281, 291). MEASURED (record parts at 500 ms): the sections' boxes stand 160-209 cm from the shield
   centre [-752,-9009], the dummy 147 cm from it. **So the barrier's surface runs through the dummy, not in front of
   it** (correction). Across: shot blocked by own 4/4 (traces centred on the shield) and 2/4 (sections). The shot
   test took the dummy from 72/0 to 46/0, the same 26 as the control (82/16 -> 72/0), and every section kept 150
   health (readings 301-302), while the probe's Shot-channel trace along the aim line first met the section.
   Corrected reading: the weapon's own hit place and line were not recorded, and part of the dummy stands on the
   body's side of the barrier, so **whether the bullet crossed the barrier cannot be said**; "a pistol shot went
   through" is not established. READ: the section script sets no `bIgnoreDamageFromSameTeam` (24192-24200); its
   Blueprint is not readable.
5. Drawn. MEASURED (pictures): 032, 033 and 035 show a yellow honeycomb arc around the view with the dummy's legs at
   its base; 034 (view level) shows the barrier's base arc running through the dummy's feet. The dummy is plainly
   visible in every frame. The same holds in 036-039.
6. Original vs measured: see-through matches its collision. Whether it stops shots is open: this placement put the
   barrier through the dummy. No lifetime was measured, and none is in the script.

## 8. Forcefield (Monark; BP_Forcefield_Barrier_C), use 7, VOID

Pictures looked at: shot-abil1a-036 (before), 037 (m500), 038 (m2000), 039 (m4000).

Void by the terms (reading 324): before the use `shot-forward` and `shot-back` first met a Hex section left standing.
Terms 11 say what remains: its own barrier's parts and its across traces.

1. State machine. MEASURED (reading 319): `IceBlockSM Applying@627 > Active@1967 > WindingDown@4846 > None@5645`.
   WindingDown lasted 0.80 s. READ WindDownDuration 0.8 (bundle 32412): matches. Applying plus Active lasted 4.22 s.
   READ: both states belong to PreWindDown, whose timer is ActiveDuration 4.7 s (32051-32055, 32099-32103, 32024-32026,
   32411). **Difference of 0.48 s**, cause NOT ESTABLISHED. The barrier's machine: `Starting@808 > Active@1849 >
   ShuttingDown@5784` (record `actor-states`). Thrower tags `Invulnerable`, `BlockFire.Weapon` and `EquipmentDown`
   were held 704-5708 ms (record `tag-changes`). Charge 1 -> 1.
2. What appeared. MEASURED: the barrier was at the body (0 cm from the thrower; READ attached to the pawn, bundle
   31976), with an invulnerability cue. Both were still present at the window end, 1.8 s after ShuttingDown
   (readings 321-322). READ: the ShuttingDown timer callback is empty (bundle 33479-33480); what removes the barrier
   is not in the script.
3. Sight. MEASURED: the HitMesh responds Ignore on the sight channel, and across sight is 0/4 (readings 329-342). The
   game's sight test saw the dummy at all three moments. READ: HitMesh profile BlockAllDamage (33565) and Ini 261.
   **See-through by design.** Not named before (added): MEASURED the HitMesh's profile name reads `Custom`, not
   `BlockAllDamage` (record parts at 2000 ms); its sight (Ignore) and Shot (Block) responses are those of
   BlockAllDamage, the other channels were not read. Why the name differs: NOT ESTABLISHED.
4. Shot. MEASURED: HitMesh collision 0 in Starting (500 ms) and 1 in Active (2000, 4000 ms) (readings 330, 336, 342).
   READ: off in StartingUp (33416), on in Active (33439). Across shot traces blocked by own 3/4. The fourth met a map
   crate first, and a trace from the far side met the barrier at 182 cm (record `cross`). `shot-forward` from the eye
   met the barrier at 0 cm. Health 300; READ 250 in the script (33566), as with the dome (Blueprint values,
   INFERRED). A real shot from outside cannot be made in the range (walls.md 194-195). No shot test, by the terms.
5. Drawn. MEASURED (pictures): 037-039 show bright ribs around the viewer and the label INVULNERABLE; the purple-tinted
   dotted bubble shows in 038-039, not in 037 (correction). The dummy is visible through it, and the Hex Barrier still stands in front.
6. Original vs measured: collision timing, the sight and shot responses, and the states all follow the READ original,
   except the 0.48 s early wind-down.

## 9. See through, shoot through: the plain list

| ability | can the dummy be seen through it | can it be shot through | design or fault |
|---|---|---|---|
| Prepared Wall | no (game's sight test and pictures) | yes | both by design (READ 10031-10034, Ini 268); timings differ from the script, cannot say against the asset |
| Partition | no (sight test); seen beside it, not through it | yes | both by design; lifetime longer than the script default, **cannot say** against the asset |
| Vector Wall | yes: nothing is there | yes: nothing is there | **fault** (drawn and colliding copy 380-910 m away) |
| Smoke Shift (void) | from inside, yes (faint); from outside not measured | yes | by design (game's shared-smoke rule; Ini 258) |
| Hyper Dome | yes | **cannot say** (no line crossed it) | see-through by design (BlockAllDamage) |
| Hex Barrier | yes | **cannot say** (the barrier stood through the dummy) | see-through by design; shots open |
| Forcefield (void) | yes | blocks shot traces from outside; a real bullet not testable | by design (READ 33565, Ini 261) |

## 10. Faults of the session itself (what a corrected second session needs)

1. **The dummy's health carries over, and the shot tests kill it.** MEASURED: 26 per shot, two shots per wall use,
   150 in all, and the health was never restored between uses. The third wall use with shot tests (Smoke Shift)
   killed it with its own through-smoke shot. Needed: at most two shot-test uses per dummy life, or a use order that
   puts the repeated Smoke Shift first. Also a probe check that reads the dummy's health before K and refuses to
   start a shot test that could kill it. The reader's void rule is also coarser than the event: it voids the whole
   use, while the readings before 8505 ms were of the first dummy. It could void only the moments after the
   replacement.
2. **What an earlier use leaves standing.** MEASURED: the Hex sections stood through the next use. READ: the
   Forcefield HitMesh is switched off in ShuttingDown (bundle 33498), and MEASURED its barrier is still present after
   it. Needed: Forcefield **before** Hex Barrier (with a parts reading after ShuttingDown confirming collision 0), or
   Hex Barrier last in its own range entry. Smoke and dome ended by themselves (14.0 s, 17.2 s), but the windows must
   cover them, or the next use waits.
3. **Traces that end at the dummy's centre.** Needed: probe traces that run past the dummy (and past the body for the
   back direction), or that end at a bone, so that a miss can no longer read as "nothing in the way". The game's own
   sight test stays as it is. The reader should report `first=None` as "no blocker", not as "not seen".
4. **Smoke geometry.** Both bodies were inside the smoke (0 cm traces). Needed: a stand or aim that leaves the body
   outside, the smoke spheres' radius read (scaled sphere radius, bounds), and the same sight tests from outside.
5. **Dome geometry.** The body was inside the drawn dome, and no line crossed its shot-stopping parts. Needed: the
   radius or bounds of ShieldSphereCollision, ShieldStaticMesh and Cylinder recorded, and an aim that puts the dummy
   inside and the body outside (or the reverse) by those bounds. Then the shot test means something.
6. **Windows too short for the wall ends.** Partition was still in WallActive at 13005 ms. Needed: a window of at
   least 5 + 3.5 s after the wall appears plus margin (about 14 s after U) and moments after 5 s, to see whether
   WallWindDown ever comes. The same for Prepared Wall after 7 s. A census finer than ~520 ms near the expected
   ends would also help.
7. **Across traces of spline walls at the wrong place.** The spline actors' place is the world origin, and
   Partition's middle box was underground past the dummy. Needed: take the blocking box nearest the body-to-dummy
   line, not the middle one, and skip the actor centre of spline actors.
8. **Hex shoot-through undecided.** The barrier was placed so that its surface ran through the dummy (aim 150 cm
   short; barrier radius about 160-210 cm). Needed: an aim that leaves the whole dummy beyond the barrier (for
   example a shorter aim distance); and (reads and the same test inputs only): a shot aimed at a section itself,
   with the section's health read; `HealthComponent.bIgnoreDamageFromSameTeam` read on the sections, the dome and the
   Forcefield barrier; the shot's own hit actor if the weapon exposes it.
9. **Charges.** The item count never moved. Needed: the cooldown tags and the count read again a few seconds after
   each use. What the count measures here is not established.
10. **The spare camera reading** (probe line 370) makes every use carry an error. Remove it, so that the error lines
    show only real faults.
11. **Record size.** Hex Barrier's record took two pages (34,365 characters); the other uses one. With longer windows
    and the added reads, a use can pass four pages, as abil1b's did. Needed: fewer parts per actor (the Niagara and
    arrow components carry nothing), or more collect stages per use.
12. **Vector Wall** can only be judged on a build whose drawn copy follows its path (v81 staged). Corrected: this
    session already had moments with the simulated wall on the body-to-dummy line (300 and 600 ms; it reached the
    dummy's place at 2507 ms), so the same moments serve on v81.

## 11. Not established

The native vision manager's hiding in this standalone client. The Blueprint lifetimes and healths that differ from
the script (Prepared Wall wind-down 8.06 s, dome active 14.1 s, Forcefield early by 0.48 s, healths 300). The source
of the colour-split effect in Partition's pictures 010-011. What finally removed Partition's wall. Whether the
original lets a shooter's bullets pass their own side's Hex Barrier. The asset values of WallLifetime and
WindDownLifetime for both spline walls (Partition's longer active time, Prepared Wall's early destroy in its
wind-down). Why the Forcefield HitMesh profile reads `Custom`. Whether the Hex shot crossed the barrier.

## 12. Check

An adversarial check of this report, 2026-12-10, by a second read-only agent. Nothing was launched. Looked at every
picture of the session, logs/shot-abil1a-001.png to logs/shot-abil1a-039.png. Each correction made above, with its
proof:

1. **Partition's "lifetime fault" was not carried; now "cannot say".** READ: WallLifetime and WindDownLifetime are
   `UPROPERTY('EditDefaultsOnly', 'BlueprintReadOnly')` on JS_AR_WallSpline (bundle 10234-10240), so the 5 s at
   bundle 9948 is the script's default and AR_Wall_Spline_C may set its own value, which nothing here reads. The
   report itself treats the dome's 20 s the same way (section 6.1). MEASURED stays: WallActive only, from 3145 to
   13005 ms (record `actor-states`, `end.still-present`; census samples to 12505 ms in `tracked`). INFERRED: a
   longer asset value would also fit this, so neither "fault" nor "as the original" is carried.
2. **Prepared Wall: a difference was not named; the verdict "in everything measured" was too strong.** MEASURED:
   record `actor-states` [11206, PrepWall_Spline_C, WallSM, WallWindDown] and `tracked` PrepWall_Spline_C last
   sample 11984, gone 12504: destroyed 0.78-1.30 s into the wind-down. READ: WallWindDownState sets a destroy timer
   of WindDownLifetime (bundle 9789, 9808-9810), 3.5 s by default (9949), not changed by PreparedWall_Spline's script
   (1369-1386). With point 1 (asset-settable), the verdict is now: sight and shots as the original's design, timings
   cannot be judged.
3. **Hex Barrier "a pistol shot went through it" is not established; "in front of the dummy" is corrected.**
   MEASURED: `shot-forward` first meets the section at 348 cm against a 356 cm line to the dummy's centre and dummy
   hits at 354-356 cm before the use (readings 269, 271, 281, 291); `shot-back` meets it at 0 cm from the dummy's
   head (same readings); record parts at 500 ms put the sections' boxes 160-209 cm from the shield centre and the
   dummy 147 cm from it. Pictures: in 034 the barrier's base arc runs through the dummy's feet. INFERRED from these:
   the dummy straddles the barrier, and the weapon's own hit line and place were not recorded
   (`shot.trace` is the probe's own Shot-channel trace, mod/probe/ability-measure-run.js 619), so the 26 damage does
   not show the bullet crossed the barrier.
4. **Vector Wall: "about 125 cm short of the dummy at 1950 ms" (section 10.12) and "from 10108 ms z -289" (4.2)
   were wrong.** MEASURED (record `projectiles` rows): [2007, simulation [-764,-8975,109]], [2305, [-785,-8913,102]],
   [2507, [-800,-8869,101]] against `dummy-at` [-800,-8870,90]; the point at 2007 ms lies on the body-to-dummy line
   (offsets -78,226 against -114,331, both 0.68 of the way); z -83 at 4765 ms, -288 from 5787 ms, -289 from 6348 ms.
   The fault verdict stands and is stronger: at the 300 and 600 ms moments the simulated wall stood on the line and
   every forward trace met nothing (readings 129, 135).
5. **Smoke Shift: Ini 258 was cited as the smoke's profile; the measured spheres are `Custom`.** MEASURED: record
   parts at 1500 ms, Sphere and SphereOverlap2 profile `Custom`, vis-response 2, shot-response 1. READ: VisionBlocker
   has Shot Ignore (Ini 258); no script line sets these spheres' collision (bundle 12318-12335). Shooting through
   holds either way; the "by design" part is now marked INFERRED.
6. **Forcefield: a difference was not named.** MEASURED: record parts at 2000 ms, HitMesh profile `Custom`
   (readings 330, 336, 342 list profiles ['Custom', 'NoCollision']), where READ bundle 33565 sets `BlockAllDamage`.
   The sight and Shot responses match BlockAllDamage (Ini 261). Added as NOT ESTABLISHED.
7. **Forcefield picture 037** shows no purple tint (looked at 037, 038, 039); corrected in 8.5.
8. **Hyper Dome: "(not on v68's list)" for the thrown capsule was not READ** for its class (thrown-objects.md lists
   the four installed classes, not this one's parent). Reworded.

Checked and found to hold (not changed): the void of Smoke Shift (record `dummy-changes` [7005, 0, 0] and the new
dummy at 8505/8609; `times` t-use 3001, shot at +3600 plus the usual 0.4 s) and of Forcefield (reading 324); every
bundle line cited for the sight test (71203-71226, 71256-71272), the wall boxes (10031, 10034; channel 14 is
GameTraceChannel1 "Shot", Ini 286), the dome (23183, 23281-23283, 23298, 23300), the smoke life (12333), the hex
script (24097-24098, 24109-24113, 24192-24200, 24231-24246), Forcefield (31976, 32024-32026, 32051-32055,
32099-32103, 32411-32412, 33416, 33439, 33479-33480, 33498, 33565-33567), and Ini 258, 261, 268; Prepared Wall's
pictures 003-006 and HUD 9.5/8.0/7.2/4.0; Partition's pictures 009-012 and the colour split in 010-011; no wall in
Vector Wall's 013-017 and the dummy visible in 014-016; Smoke Shift's 020-023 and the kill notice in 023; the dome
and both bodies inside its drawn ring in 026-029; the tags and states of every use against the record.
