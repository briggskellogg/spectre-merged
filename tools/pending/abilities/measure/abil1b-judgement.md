# abil1b judged: the thrown objects and Pulsefinder on the owner's build v68 (read 2026-12-10)

Nothing was launched, built or changed for this reading; this file is the only file written in the repository. Marks:
MEASURED (a readings line, a record field or a picture, named), READ (file and line), INFERRED (and what it rests on).
Times are milliseconds of the probe's record (from "kit ready", K); "U+n" is n ms after the use press. The probe's actor
census runs every 250 ms, so a "gone" time is good to about 250 ms. Positions are in game units (cm). The dummy stands
at (-800, -8870, 90); the body's eye at (-686, -9200, 154), 349 cm away (MEASURED, every use's `stand` line).

## 0. In short (for someone who has read nothing else)

- **Work as the original (in what this session can see; INFERRED for both: the game's own puddle and field
  Blueprints ran here, but no original damage figure is READ, and the Dead Zone field's machine was started by the
  project's setup step, graded SIBLING-IDIOM, not by a start path READ in the original; see Check C7):** **Meltdown** (the acid lands under the dummy, its puddle is
  drawn, lives 7.0 s and burns the dummy 12 points every 0.5 s, killing it), **Dead Zone** (the field lands where aimed,
  runs its original 9 s + 1 s life, its loop is asked for and the screen distortion is drawn; what it does to a body
  inside is not in the script and could not be measured), and **Splinter Grenade's** gameplay (the grenade and its 8
  children fly on their path, explode near the dummy and take it from 100/50 to 30/0; whether the burst is drawn could
  not be seen in these pictures).
- **Pulsefinder works on the target, not on screen:** its sensor runs its original 30 s, sends 15 waves on the
  original schedule (0.4 s, then every 2 s), and the dummy carries the Detected tags from 0.7 s to 31.3 s. But every
  wave is drawn 40,000-94,000 cm from where it really flies, so nothing travels across the room in the pictures.
- **Throwables that do nothing (to the target):** **Patches** (thrown, drawn about 50,000-85,000 cm away, no healing
  robot ever appears), **Dazzler** (flies to the dummy's feet in the simulation, but explodes where it is drawn, about
  450 m away horizontally, 790 m in 3D: nobody is flashed), **Recon Wing** (the dagger explodes 15 ms after leaving the hand at its far drawn
  place; the reveal device runs its full original cycle there, 457 m away; the dummy is never revealed), **Glare Burst**
  (the drone lands 172 cm behind the dummy and never starts: no charge-up, no flash wave, no flash; it stays forever),
  **Wave Scan** (the dagger lands where aimed in the simulation, but no scanner device is planted and no wave is sent),
  **Arc Sentry** (placed exactly where aimed and drawn, but its own machine never starts: it never scans or spots and
  stays forever).
- **Could not be judged by the session's rules:** **Nano Sphere** (void: its forward shot test met the sentry Arc
  Sentry left standing). Its readings are still clear: its machine starts, seeks for 6 s and shuts down, but it is drawn
  and collides 34,000-95,000 cm away and never latches or drains.
- **Correction to what was handed to me:** the Pulsefinder and Splinter records are NOT longer than four pages. They are
  3 and 2 pages and complete; each holds 25 / 23 NUL characters at record character 49,092. With those few characters
  stood in for, both records parse and the reader's own per-use routine reads them in full (section 5 and 6).
- No sound question is answered beyond which loops were asked for (section 13).

## 1. The session (MEASURED unless marked)

- `logs/abil1b-readings.txt` 2-9: build "latest", loaded from v68; gate "arrived; body swapped: True; 395 cm"; runner
  "completed with the game still running"; game exit 0xFFFFFFFF "closed by this runner"; settings unchanged; sound
  `logs/smcapture-abil1b-thrown.wav` (54.8 MB). `logs/series-abil1b.txt`: a first attempt at 16:34 did not start (the
  runner refused to start over a full-screen application in front); the second attempt 16:36:18-16:43:23 ran.
- Bridge (readings 10-15): four "installed class=" lines: JS_RedeployThrow_Projectile, JS_GrenadeProjectile,
  JS_Soldier_FlashProjectile, JS_Soldier_SplinterSubProjectile; 12 "selected simulated state" lines without a class
  (`logs/range-bridge-abil1b.txt` 224, 360-378, 469, 508). INFERRED: nine of them are the Splinter grenade and its 8
  children (lines 360-378, one burst), 469 and 508 are Meltdown's and Dead Zone's grenades (both JS_GrenadeProjectile
  classes, READ tools/pending/kits/summary.md 35 for Dead Zone); which object line 224 is cannot be said from the line.
- Setup (`logs/range-setup-result-abil1b.txt` line 34): the actor-state-machine step ran with the plain word and
  started machines only for **dead-zone, nano-sphere, pathmaker-dome** (MEASURED). So the Wave Scan dagger and device,
  Arc Sentry, Glare Burst and the Patches robot entries (READ mod/restore-local-actor-state-machines.js 38-49) were not
  loaded in this build.
- Every use: kit complete and the expected item, facing 0/0, the ability's item in hand at the left press (Pulsefinder
  has no left press: its config `left: false`, its `in-hand-at-use` null; Check C8), `valid`
  (readings, each use's kit/facing/in-hand/valid lines). Each use carries the known spare camera-rotation error (task
  premise; not re-derived).
- Charges: every use reads "N -> N; changes []" (readings 38, 76, 112, 146, 189, 229, 264, 301, 343). INFERRED only
  that the count the probe reads does not fall in this range; whether the original lowered it here cannot be said.
- Pictures: 49 asked, 49 taken (`python tools/list-screen-shots.py abil1b`: shot-abil1b-001 to 049, each mapped to a
  use and moment). I looked at all 49.

## 2. Patches (Muu, primary; GAP_Vanguard_Primary_Moving_C)

1. State machine: MEASURED readings 37: ThrowSM None > Equipping@790 > Equipped@1409 > WindUp@1729 > Release@1867 >
   ThrowProjectile@1944 > None@2306; charges 1 -> 1 (38); no cooldown tag on the thrower (60). READ: the throw ability
   starts ThrowSM at Equipping (summary.md 197, bundle 20066-20068). The states run as the original's throw.
2. Flight: MEASURED readings 40-41: the actor appears at 1944 (U+243), rows 107, actor-to-simulation 68,398 cm in the
   first second and up to 102,253 cm after; within 1 unit in 2 of 26 rows of 0-500 ms; collision = actor (0 cm). The
   simulation itself (record rows) leaves the hand, passes within 40 cm of the dummy at 3048 and is at (-1708, -10948,
   50) at 14467, 2,182 cm from the aim. The drawn actor: (11189, -10433, -51421) at U+500, (61443, 11638, -53213) at
   U+11000 (readings 45, 57). Not exploded and not gone by the window end 14702 (U+13001).
3. After landing: MEASURED: no new actor besides the projectile (readings 39; `other-new` []); dummy 100/50 -> 100/50,
   no tag (59); thrower 100/0 -> 100/0, only the throw's PreventVaultAnimation tag (60). Pictures shot-abil1b-001
   (before), 002 (m500: hands empty after the throw), 003, 004, 005 (m2000, m6000, m11000: the pistol back in hand):
   nothing is drawn on the floor or near the dummy at any moment.
4. Original (READ): the projectile JS_Vanguard_Primary_Moving (bundle 23519, fuse 14.5 s) spawned on the server a
   HealBotClass robot that travels with it (replicated AuraActor, 23526-23530); the client keeps only two unused
   locals of that spawn (23567-23568), while the Static sibling still spawns it (23754-23755). The robot
   JS_Kit8_HealingRobot (22755) runs BotWindUp 1 s > BotActive 9 s > BotWindDown 2 s and heals own-team pawns in its
   sphere (summary.md 197; the heal itself INFERRED there).
   **Differs:** no robot at all (the spawn is missing in v68), and the projectile is drawn and collides tens of
   thousands of cm away (not on v68's display list, thrown-objects.md section 1-2). **Missing:** the object at the range,
   the robot, its drawn decal and heal, its loops. The heal could not have shown anyway: the thrower is at 100 with
   Cheat.UnlimitedHealth and the dummy is an enemy (readings 60, 59).

## 3. Dazzler (Muu, secondary; GAP_Vanguard_Secondary_TS_C)

1. State machine: MEASURED readings 75: ThrowSM ... ThrowProjectile@1828 > None@3348; charges 2 -> 2. The projectile's
   own machine: `actor-states` [1848, ProjectileSM, StartingUp, running]. READ: its ReceiveBeginPlay starts
   GAP_VanguardSecondarySM at StartingUp (summary.md 208, bundle 22217-22231). Runs as the original.
2. Flight: MEASURED readings 78-79: first 1828 (U+127), exploded 2803 (U+1102; the fuse is 1 s, READ summary.md 208),
   gone 2908; actor-to-simulation 128,700 cm in the first second; within 1 unit in 1 of 26 rows. The record rows: the
   simulation flies from the hand to the dummy and rests at (-793, -8890, 4) from 2428 on, 21 cm from the dummy's centre
   on the floor until 2790; the actor is at (-4882, 36024, -65031) from 2449 on, and that is where the probe reads it at
   the explosion ("exploded 2803 at [-4882, 36024, -65031]"), about 45,000 cm from the dummy horizontally and 79,143 cm
   from the simulated rest point in 3D (rows 2449-2790). In the explosion row (2803) the simulated place too reads
   (-4882, 36024, -65031) (corrected, see Check C5).
3. After: MEASURED: no new actor (77 only the projectile); dummy 100/50 unchanged, tags gained [] (94); thrower no
   tag but the throw's (95). Pictures shot-abil1b-006 (before), 007 (m500, hand forward), 008 (m1200, just after the
   explosion moment, hand forward), 009 (m3000): no drone near the dummy, no white flash, the dummy unchanged.
4. Original (READ bundle 68356-68372): at the fuse, on authority, the explosion sphere takes the overlapping player
   pawns and flashes each live one with line of sight (allies included when bCanFlashAllies). **Differs:** the sphere
   goes off where the actor is drawn, far away, so it catches no pawn (INFERRED from the actor place at the explosion and
   the empty tag lists). **Missing:** the drawn drone in the room, the flash on the dummy (and on the thrower).
   INFERRED (from rows 2428-2790 only; the explosion row's own simulated place is the far one): with the actor on its
   simulated place, the explosion would have been at the dummy's feet.

## 4. Recon Wing (Umbra, primary; dagger GAP_Recon_Secondary_Reveal_ts_C, device BP_Recon_Secondary_Reveal_Standard_C)

1. State machine: MEASURED readings 111: no ability machine seen (the selector item; known, summary.md 53). Device
   machine (`actor-states`): ActorSM ChargingUp@2107 > Revealing@3402 > ShuttingDown@4447; device gone 6264.
   Durations 1.30 s, 1.05 s, then 1.82 s to gone. READ summary.md 58: ChargingUp 1.2 s > Revealing 1 s > ShuttingDown,
   then a life span of 2 s; the device starts itself (bundle 31097). The device's cycle matches the original within the
   250 ms census.
2. Flight: MEASURED readings 114-115: the dagger appears at 1967 (U+267) and explodes at 1982 (U+282), 15 ms later, at
   (16975, -27172, -37943), 45,664 cm from the aim; rows 6. In the explosion row the simulation is at (-725, -9087, 74),
   still in the air about 120 cm in front of the eye (horizontal; 144 cm in 3D). The device appears at 2107 at the dagger's far place and never
   moves (113, 119, 123).
   INFERRED: the dagger exploded because its collision was at the far drawn place (thrown-objects.md 135: impact
   events come from the far copy); not established.
3. After: MEASURED: dummy 100/50 unchanged, tags gained [] (129): no Detected. Pictures shot-abil1b-010 (before), 011
   (m500, the throwing hand), 012 (m2000), 013 (m4500): no device, no reveal sphere, nothing on the dummy beyond the
   outline it has in the "before" picture too. Sound marker: one "wide loop Recon_Reveal" with a rise after it
   (section 13).
4. Original (READ summary.md 58): the dagger is thrown at 4500, its explosion actor is the device JS_Recon_Reveal
   (31049), whose 700 cm sphere puts RevealEffect on each enemy inside while Revealing. **Differs:** the device runs
   its original cycle 457 m from the range, so no enemy is inside. **Missing:** the flight to the floor point, the
   device at the range, the reveal on the dummy.

## 5. Glare Burst (Umbra, tertiary; target TA_Recon_Tertiary_Flash_C, drone BP_Recon_Tertiary_ChargeFlash_C)

1. State machine: MEASURED readings 145: no ability machine seen (selector-type item). Drone machine: `actor-states`
   [1848, ActorSM, None, not running], and nothing after. READ bundle 30405-30428: the drone's only machine start
   (`ActorSM.activateStateMachine('ChargingUp')`) is in the else branch of IS_CLIENT; this build's setup does not start
   it (section 1). Not as the original.
2. Placement: MEASURED readings 147-148: the target actor 806-2104; the drone from 1848 (U+147) at (-856, -8707, 0),
   still there at 9687 ("gone None"). My computation: 172 cm beyond the dummy on the line from the body. Not a
   projectile; no flight rows. (New: earlier notes could not say where the drone stands without a ping, summary.md 83;
   here it stands near the dummy, not at the world origin.)
3. After: MEASURED: no projectile of the flash wave in the record, dummy 100/50 unchanged, no tag (166), thrower only
   PreventVaultAnimation 806-2903. Pictures shot-abil1b-014 (before), 015 (m500: a dark ring shape at the dummy's waist
   and a green glow behind its legs), 016 (m1500: grey puffs at the dummy's sides), 017 (m3000), 018 (m5000: nothing
   distinct). What the ring, glow and puffs are cannot be said; no white flash is drawn in any of the four.
4. Original (READ summary.md 80): ChargingUp 1.25 s (place sound, loop Recon_ChargeFlash) > Flashing (fires
   JS_Recon_ChargeFlash_Projectile forward; that wave applies FlashEffect to pawns it overlaps, bundle 28423-28430) >
   FlyingOff, life 1.75 s. **Missing:** the whole machine: charge-up, flash wave, flash on the dummy, fly-off and end; the
   drone stays for the rest of the session (a leftover in every later use, readings 216, 251).

## 6. Pulsefinder (Umbra, secondary; BP_Primary_Recon_HeartbeatSensor_Equipment_C)

**The record.** MEASURED: `logs/feel-abil1b-script-31/32/33-ability-measure-run-collect-1/2/3.json`: serial 5,
`pages: 3`, `done: true`, `record-characters: 79766`; chunks 30,000 + 30,000 + 19,766 = 79,766; page 4 says
`beyond: true`. Page 2 holds 25 NUL characters at chunk offset 19,092 (record character 49,092). The text around them
is `...[15769` NUL x25 `-1031,-8202,154],[-64338,-56430,-26510],[0,0,0],0]`: the lost characters are one row's actor
place of one wave (INFERRED from the row layout `[ms, actor, simulation, collision, velocity, exploded]`). I joined the
pages in scratch, put `,null,[` in place of the NUL run, and ran the reader's own `read_use` on it (outside the
repository, nothing written into logs/). Every reading below comes from that run; the one damaged row (wave 8, 15769
ms) is shown by the reader as "1 rows without a simulated place" and is the stand-in, not the game.

1. State machine: MEASURED: SensorStateMachine None@25 > SensorIdle@623 > None@30646 (30.0 s from the press at 601);
   charges 2 -> 2; the thrower gets Ability.Status.BlockSprint at 706 and loses it at 30708. READ summary.md 69: an
   offhand ability lasting 30 s that slows the user. As the original.
2. Waves: MEASURED: 15 waves (12 rowed, 3 counted): first seen at U+445, then U+2447, 4463, 6463 ... 22467 (2.0 s
   apart); each wave's simulation passes within 65 cm of the dummy's centre (record rows) while its actor is drawn
   40,000-94,414 cm away (within 1 unit in 28 of 308 rows of 0-500 ms). READ summary.md 69: a wave after 0.4 s and then
   every 2 s, shot forward at 1800. Schedule as the original; drawing not.
3. Effect: MEASURED: detected-on-dummy: +Ability.Status.Effect.Negative.Detected and +GameplayCue.Ability.Recon.Detected
   at U+704, both removed at U+31303; GC_Recon_Detected_C appears at the dummy at 1326 and never goes (a leftover in
   every later use, readings 216). Dummy health 100/50 unchanged. Other new actors: the guide cone
   BP_Primary_Recon_HeartbeatSensor_Cone_C at the body 803-30708; BP_Recon_Primary_MapMesh_C at (0,0,0), one for the
   whole use and one per wave for about 1 s. No other class appeared, so no ping class is seen (whether MapMesh is the
   ping is not established, summary.md 74). Pictures shot-abil1b-019 (before), 020 (m600), 021 (m2600), 022 (m8000), 023
   (m16000): the sensor device in the left hand with a green screen and a white dotted pattern over the wall and floor
   ahead (INFERRED: the cone); 024 (m31000): the device gone, the pistol only. No wave is drawn crossing the room in any
   picture, and the dummy looks as in "before": the Detected tag has no mark in the pictures that I can tell apart.
4. Original (READ bundle 28630-28642): an enemy inside a wave gets DetectionEffect and VisualizeEffect and a ping actor
   is spawned on it. **Works:** the sensor, the wave schedule, the Detected effect on the dummy for the sensor's life.
   **Differs:** the waves are drawn far away. **Not established:** the ping, the VisualizeEffect's drawing.

## 7. Splinter Grenade (Pinnacle, primary; GAP_Soldier_Splinter_C and 8 x GAP_Soldier_Splinter_SubProjectile_C)

**The record.** MEASURED: serial 6, `pages: 2`, `done: true`, `record-characters: 56915`; chunks 30,000 + 26,915;
pages 3 and 4 `beyond`. Page 2 holds 23 NUL characters at chunk offset 19,092 (record character 49,092), inside the
rows of the last child: `...[4703,[-1171,-8854,12],...,1],[` NUL x23 `-1171,-8854,12],[-1171,-8854,12],[0,0,0],1]`.
The lost characters are one row's time and actor place (INFERRED from the layout). I put `null,null,[` there, dropped
that one row, and ran `read_use` as for Pulsefinder.

1. State machine: MEASURED: ThrowSM None > Equipping@785 > Equipped@1404 > WindUp@1729 > Release@1869 >
   ThrowProjectile@1944 > None@2327; charges 1 -> 1; the spawner's SplinterSpawnerStateMachine in SpawnWaiting at 2883.
2. Flight: MEASURED: the grenade 1944 (U+243): first floor contact at 2050 at (-770, -8957, 3), 28 cm from the aim
   (record row; corrected, see Check C1; (-793, -8891, 22) is the first census sample at 2104, after the bounce); it
   moves on to (-1001, -8684, 2) and explodes there at 2785 (U+1084), 274 cm from the dummy (horizontal; 288 cm in
   3D); actor = simulation in 25 of 25 rows (0 cm in all). The spawner (life 1.2) at the explosion place. 8 children 2785-3903, each exploding 3368-4487
   (U+1667 to U+2786) at 148-519 cm from the aim; actor = simulation in 207 of 207 rows. Each child gone about 2 s after
   its explosion.
3. After: MEASURED: dummy 100/50 -> 86/24 at 3403 -> 70/0 at 3604 -> 30/0 at 3708; no tag. Two actors of class
   "Proxy" appear at 3923 at two children's places and never go (leftovers in every later use, readings 216). Pictures
   shot-abil1b-025 (before), 026 (m1500: red curved trails of the children in flight past the dummy and one small
   canister), 027 (m3000: no trails, the dummy's pose changed), 028 (m5000: the dummy in another pose). The sound
   capture has 3 "enemy-presentation take-point-damage montage" markers in this use's window (capture 144,459-144,768
   ms); the other 11 of the session's 14 fall in Meltdown's window (corrected, see Check C2) (INFERRED: the dummy's flinch).
   No picture falls on a child's explosion (m1500, taken at 3204, is 164 ms before the first, m3000 is 216 ms after the last), so
   whether the burst is drawn cannot be said from this session.
4. Original (READ tools/pending/takeover-1209/abilities-a.md 86-95): parent explosion > spawner > 8 children that
   damage; the explosion cue GameplayCue.Ability.Soldier.Splinter.Explosion was executed by the server only and had no
   cue-execute record in v68 (MEASURED there). Earlier floor throws took the dummy 100 -> 30 (abilities-a.md 76,
   179). **Works:** flight, chain, damage, cleanup, matching the earlier v68 measurements. **Not established here:** the
   drawn burst; what the two lasting "Proxy" actors are.

## 8. Wave Scan (Ryker, primary; GAP_Lookout_Primary_PulseScan_Device_C)

1. State machine: MEASURED readings 188: ThrowSM ... ThrowProjectile@1929 > None@2325; charges 1 -> 1. The dagger's own
   machine: `actor-states` [2109, ProjectileSM, None, not running]. READ summary.md 151: the dagger's ProjectileSM
   (Waiting, then SpawnDevice) plants the device; this build's setup does not start it (section 1).
2. Flight: MEASURED readings 191-192 and rows: first 1929 (U+227), exploded 2068 (U+366) at (-872, -8661, 2): the actor
   was on its simulated place in that row, 29 cm from the aim (221 cm beyond the dummy, my computation). From the next
   rows the actor is drawn at (-25157, -37486, -65507), 75,585 cm away, while the simulation stays at the landing point.
   Gone at 11926 (life span 9.99 s: it ended by its life span).
3. After: MEASURED: no new actor besides the dagger (190); no planted device, no wave; dummy 30/0 -> 30/0, no tag (211).
   (The dummy was at 30/0 from Splinter.) Pictures shot-abil1b-029 (before), 030 (m1000), 031 (m3000), 032 (m8000),
   033 (m13000): nothing drawn near or beyond the dummy at any moment.
4. Original (READ summary.md 151): SpawnDevice plants JS_PulseScanner_PlantedActor at the impact point; it charges and
   fires three waves toward the thrower's body that apply ScannedEffectClass to enemy pawns they pass. **Missing:** the
   device, its waves, the scan effect, its widget and sounds; the dagger is drawn far away after its impact.

## 9. Arc Sentry (Ryker, tertiary; BP_Lookout_Tertiary_WatcherSentry_C)

1. State machine: MEASURED readings 228: PlaceSM None > Target@783 > PlaceAnim@1727 > WindDownAnimState@1908 >
   None@2484 (the place ability ran through); charges 1 -> 1. The sentry's own ActorSM: [2103, None, not running].
   READ bundle 36633-36636: WatcherSentry_DeployingState is the initial state; this build's setup does not start the
   machine (section 1).
2. Placement: MEASURED readings 230-231: target actor 803-2366; the sentry from 2103 (U+402) at (-752, -9009, 0), 4 cm
   from the aim, never gone. Not a projectile.
3. After: MEASURED: dummy 30/0 unchanged, no tag (246). The sentry stands in the shot trace from the body to the dummy
   (shot-forward first meets it at 177-201 cm, readings 234-242). Pictures shot-abil1b-034 (before), 035 (m1000), 036
   (m3000), 037 (m6000): the sentry is drawn in front of the dummy with a cyan glow; its drawn height and the parts of
   its legs that show differ between 035, 036 and 037 while the camera is unchanged (corrected, see Check C4: not "the
   same pose"); what moves it cannot be said (its ActorSM reads None throughout). No scan beam or dart is drawn.
4. Original (READ summary.md 173): Deploying 2 s (warm-up sound) > Searching (rotating scan, loop 'Sentry', an enemy
   in the 2500 x 50 x 1000 box gets SpottedGameplayEffect) > ShuttingDown > Destroyed. **Missing:** everything after
   placement: deploy, search, spotting the dummy, the end. It stays for the rest of the session.

## 10. Nano Sphere (Vector, tertiary; GAP_Momentum_LightningBall_C): VOID by the terms

The reader marks it INVALID (readings 268-269): before the use, shot-forward first meets the sentry left by Arc Sentry.
The flight readings do not depend on that trace; they are given as readings of a void use.

1. State machine: MEASURED readings 263: ThrowSM ... ThrowProjectile@1925 > None@2325; charges 2 -> 2; the thrower
   gets the cooldown tags Ability.Cooldown.Momentum.Seeker at 2009 to 10005 (8.0 s); the HUD shows the counter 7.7, 6.2,
   2.2 on the C icon (pictures 039, 040, 041). The sphere's SeekerSM: StartingUp@2106 > Seeking@2623 >
   ShuttingDown@8610 (Seeking 5.99 s); gone 10164. READ summary.md 128: Seeking opens its sphere for 6 s, ShuttingDown
   destroys after 1 s. The machine runs as the original's timing (started by the setup step).
2. Flight: MEASURED readings 266-267: actor-to-simulation 78,003 cm in the first second, up to 94,891 cm; within 1 unit
   in 1 of 25 rows. The simulation passes within 36 cm of the dummy's centre at 2366 (U+665) and ends at (-1433, -8899,
   120); the actor at (4182, 9781, -31253) at U+500 and (-54131, 968, -34024) at U+6000.
3. After: MEASURED: no Draining state, dummy 30/0 unchanged, no tag (282). Pictures shot-abil1b-038 (before), 039
   (m500), 040 (m2000), 041 (m6000): no sphere drawn; the sentry stands in front of the dummy in all four.
4. Original (READ bundle 25769-25775 and summary.md 128): the Seeking overlap handler returns at once when IS_CLIENT,
   and latching needs an enemy pawn in reach with line of sight; then Draining 2.5 s with a beam and DrainEffectOp.
   **Missing:** the latch and the drain (the handler's IS_CLIENT return; also its collision is far away), the sphere in
   the room.

## 11. Meltdown (Morrgen, secondary; GAP_AreaControl_Secondary_C, puddle BP_AreaControl_Secondary_AcidPuddle_C)

1. State machine: MEASURED readings 300: ThrowSM ... ThrowProjectile@1944 > None@2326; charges 2 -> 2.
2. Flight: MEASURED readings 309-310: first 1944, exploded 2083 (U+382) at (-805, -8855, 2), 46 cm from the aim, 16 cm
   from the dummy's centre (my computation); actor = simulation in 12 of 12 rows (on v68's list as a grenade class).
3. After: MEASURED: the puddle 2104-9126 (life span 6.98, readings 305); GC_Burning cue actors at the dummy from 2104
   (302-308). Dummy: Ability.Status.Burning and the burning cues at 2104; 30/0 -> 18 (2208) -> 6 (2708) -> 0 (3256, the
   tags go); a new dummy at 4707 (readings 293) at 88/0, burning from 4707, 88/50 -> 83/43 -> ... -> 42/0 at 8709 in
   steps of 12 every 0.5 s, the burning tags removed at 9106, 20 ms before the puddle went. Pictures shot-abil1b-042
   (before: the sentry in front of the dummy), 043 (m1500: a large dark acid pool with green swirls and bubbles around
   the dummy, the dummy in a death pose, a kill-feed entry), 044 (m4000: the pool and bubbles, the new dummy standing in
   it), 045 (m8000: no pool).
4. Original: the puddle's damage is Blueprint, not script (READ tools/pending/presentation/census-sounds1.md 287); the
   project's only earlier damage measurement is v44, "about 12 per 0.5 s, life 7" (READ abilities-a.md 80, 161).
   **Works:** the throw lands, the puddle is drawn, lives 7 s, burns whoever stands in it (here two dummies), the
   burning ends with the puddle. The original's own damage figures cannot be read from the script.

## 12. Dead Zone (Ghostlink, tertiary; GAP_AR_DistortionField_C, field BP_AR_DistortionField_C)

1. State machine: MEASURED readings 342: ThrowSM ... ThrowProjectile@1926 > None@2308; charges 2 -> 2. The field's
   DistortionFieldSM: Active@2107 > WindingDown@11208 (9.10 s); gone 12256 (1.05 s later). READ bundle 10440-10445:
   TotalDuration 10, WindDownDuration 1, loop AR_DistortionField, and ReceiveBeginPlay only calls super (the machine is
   started by the setup step). Timing as the original.
2. Flight: MEASURED readings 346-347: exploded 2044 (U+342) at (-794, -8888, 2), 41 cm from the aim, 19 cm from the
   dummy's centre; actor = simulation in 11 of 11 rows.
3. After: MEASURED: dummy 42/0 unchanged, no tag (362); thrower no tag but the throw's (363). Pictures shot-abil1b-046
   (before), 047 (m1000) and 048 (m5000): the whole view is broken into coloured stripes and blocks around the field,
   the sentry and the range targets drawn as ghostly outlines; 049 (m10500, during the wind-down): a normal view.
4. Original (READ summary.md 35): what the field applies to bodies inside is native and Blueprint; Ability.Status.
   Distorted exists but no script reads it for this field. **Works:** landing, field, its 9 s + 1 s life, its loop asked
   for (section 13), the distortion drawn. **Cannot be said:** its effect on a body inside (nothing measurable on the
   dummy; whether the thrower stood inside is not established).

## 13. Sound (MEASURED: `python tools/read-sound-capture.py logs/smcapture-abil1b-thrown.wav --groups`)

299.34 s, 112 markers. The markers name loops asked for: "wide loop Recon_Reveal" (with a rise after it),
"wide loop Momentum_LightningBall", "wide loop AR_DistortionField", one "wide loop" without a name; no marker names a
Vanguard, ChargeFlash, Sentry, PulseScan or HeartbeatSensor sound. The tool's own header: it "cannot tell which sound is
playing"; one-shots are not marked in this capture. So: the three loops above were asked for; whether any other cue
played, and whether any sound is the right one, cannot be said from this file.

## 14. Faults of the session that a corrected second session must remove

1. **Records above about 49,000 characters arrive damaged.** MEASURED: the only two records longer than 49,092
   characters (79,766 and 56,915; every other abil1a/abil1b record is 11,658-34,365) both hold a NUL run starting at
   record character 49,092. The cause is not established (the probe's split at mod/probe/ability-measure-run.js 295-303
   writes no NUL; INFERRED: somewhere between the script's string and the reply file). Needed: keep each use's record
   under that size (fewer wave rows for Pulsefinder after the first waves, fewer child rows for Splinter), and give each
   page its length and a hash so a damaged page is named. The reader should name the damaged position instead of
   dropping the whole record (its message today is only "joined pages are not JSON").
2. **The order leaves standing objects in later traces.** MEASURED: in this build Arc Sentry's sentry and Glare Burst's
   drone have no machine and never go; Splinter's two "Proxy" actors and Pulsefinder's GC_Recon_Detected_C also stay
   (readings 216, 251, 287). The sentry stands on the body-to-dummy line and voided Nano Sphere. The terms' premise that
   Nano Sphere and Dead Zone leave something for good (terms.md 33-36) no longer holds for v68's setup: the sphere is
   gone at 10164, the field at 12256. Needed: Arc Sentry last (or its floor point off the line); Glare Burst after every
   use whose traces could meet a point 172 cm behind the dummy; Nano Sphere repeated before Arc Sentry.
3. **The dummy's health carries over.** MEASURED: Splinter left it at 30/0; Wave Scan, Arc Sentry, Nano Sphere and
   Meltdown started at 30/0; Meltdown killed it and a new dummy stood from 4707. Needed for any damage reading: one
   damaging use per fresh dummy (damaging uses last, or each after a kill the range answers with a new dummy, measured
   1.45 s here) and the starting health recorded.
4. **Patches cannot show its purpose.** MEASURED: the thrower is at 100 with Cheat.UnlimitedHealth, the dummy is an
   enemy; the window (13 s) ends before the fuse (14.5 s, READ summary.md 197). Needed: a damaged own-team body in the
   robot's reach (and the robot itself, which v68 does not spawn), and a window past 14.5 s.
5. **Moments miss the events.** MEASURED: no Splinter picture at a child explosion (U+1667 to U+2786); Dazzler's m1200
   picture (2908) is 105 ms after its explosion (2803). Needed: moments set on the measured event times.
6. **Selector items hide their ability.** MEASURED: Recon Wing and Glare Burst give no ability-state reading
   (readings 111, 145). The second session cannot judge their state machines without another reader.
7. **Unexplained empty traces.** MEASURED: at Splinter U+5000 and Nano Sphere U+500/U+2000 the forward sight and
   visibility traces meet nothing at all although the dummy stands (readings 270, 274; Splinter rows above). Needed: the
   dummy's place and pose at each moment, so that such a trace can be read.
8. The spare camera-rotation reading (task premise) errors in every use; it should go.
9. Not a session fault but the reason most throwables do nothing here: on v68 every thrown class outside the four by
   name is drawn and collides far from its simulation (thrown-objects.md). The v81 run of this session is what tests the
   repair; nothing in this reading tests it.

## 15. Not established

- Why the NUL runs appear at character 49,092; whether more was lost than the one row each (the record lengths match
  their page sums, so no characters were missing, only replaced: MEASURED).
- The original's damage numbers for Meltdown and Splinter; the Dead Zone's effect on a body; the Pulsefinder ping; the
  Splinter burst's drawing; what the "Proxy" actors are; whether the counted charges should fall in this range.
- Which object the bridge's line 224 selection was.

## Check (adversarial second reading, 2026-12-10)

Method: the readings file was read line by line. The 11 records were rejoined from their pages in a scratch folder
outside the repository; for Pulsefinder and Splinter the same stand-ins as above were used. Each cited bundle line was
read in runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js, and the cited lines of
tools/pending/kits/summary.md, tools/pending/takeover-1209/abilities-a.md, tools/pending/presentation/census-sounds1.md,
tools/pending/abilities/thrown-objects.md, measure/terms.md, logs/range-setup-result-abil1b.txt (line 34) and
mod/restore-local-actor-state-machines.js were read too. `tools/read-sound-capture.py --groups` and `--markers` were
run once each, and all 49 pictures (shot-abil1b-001 to 049) were looked at. Nothing was launched, and only this file
was changed.

Held (unchanged): the NUL-run correction to the task premise (MEASURED: page lengths 30,000+30,000+19,766 and
30,000+26,915, NUL x25 and x23 at character 49,092, abil1a records 17,450-34,365 with none damaged). Also held: every
ability-state, actor-state, tag, health and gone time quoted for the eleven uses (record fields); the bundle readings
at 22217-22231 (Dazzler's machine has the one state StartingUp, so staying in it is as the original), 23557-23567,
23706/23745-23755 (Vanguard_Primary_Static spawns the robot in OnExplode), 28423-28430, 28628-28642, 30405-30428,
31094-31097, 36633-36636, 25769-25771 and 10436-10445; setup line 34 (only dead-zone, nano-sphere, pathmaker-dome);
and the picture statements for Patches, Dazzler, Recon Wing, Glare Burst, Pulsefinder, Wave Scan, Nano Sphere,
Meltdown and Dead Zone.

Corrections:
- C1 (Splinter, section 7.2): refuted. The record row [2050, (-770, -8957, 3), ...] is the first floor contact, 28 cm
  from the aim (-761, -8983, 2). (-793, -8891, 22) is the tracked grenade's first census sample at 2104, after the
  bounce.
- C2 (Splinter, section 7.3): refuted as placed. `--markers`: the 14 take-point-damage markers are at capture 144,459,
  144,619 and 144,768 ms (Splinter's window, after "shot splinter-grenade m1500" at 144,363). The other 11 fall
  between 244,459 and 250,987 ms (Meltdown's window, after "shot meltdown before" at 242,795). Also, m1500 was taken at
  record 3204 (record `pictures`), 164 ms before the first child explosion at 3368, not 166.
- C3 (Splinter, section 7.2): the "274 cm from the dummy" is horizontal; it is 288 cm in 3D. The same holds for
  Meltdown's "16 cm" (89 cm in 3D), Dead Zone's "19 cm" (90 cm), Glare Burst's "172 cm beyond" (194 cm in 3D, the
  reader's own "194 cm from aim", the aim being the dummy's centre) and Recon Wing's "120 cm in front of the eye"
  (144 cm). These are computed from the record places; the statements stand as horizontal distances.
- C4 (Arc Sentry, section 9.3 and the structured result): refuted. "Same pose in all three" does not match the
  pictures. In shot-abil1b-035, 036 and 037 the camera is the same (wall, pipes and target unchanged), but the drawn
  sentry's top sits at a different height in each, and its legs show in 036 and 037 but are hidden by the thruster
  glow in 035. What drives that change cannot be said: the sentry's ActorSM reads None in every sample.
- C5 (Dazzler, section 3.2 and section 0): holds with correction. "About 450 m" / "45,000 cm" is the horizontal
  distance. The actor-to-simulation distance is 79,143 cm (rows 2449-2790). The actor leaves the simulation at 2449,
  not 2463. In the explosion row 2803 the simulated place also reads (-4882, 36024, -65031) and the next row 2823 reads
  128,700 cm. So the INFERRED "would have exploded at the dummy's feet" rests on the rows before 2803 only.
- C6 (Recon Wing): held. The record row [1982, (16975, -27172, -37943), (-725, -9087, 74), (16975, ...), [0,0,0], 1]
  confirms an explosion 15 ms after the first row, with collision at the far place. The reader's "5 of 6 rows within 1
  unit" counts the four all-zero rows after the explosion and the first row.
- C7 (Meltdown and Dead Zone verdicts "works-as-original"): holds with correction. The measured behaviour is the
  game's own puddle and field running. The match to the original is INFERRED: no original damage figure is READ (v44
  in abilities-a.md 80 is an earlier local measurement, not the original), and the drawn pool and distortion cannot be
  compared with an original picture. Dead Zone's DistortionFieldSM was started by mod/restore-local-actor-state-machines.js
  (setup line 34, grade SIBLING-IDIOM), while the original's ReceiveBeginPlay (bundle 10444-10446) only calls super. Its
  durations (9.10 s + 1.05 s) do match TotalDuration 10 / WindDownDuration 1 (READ 10441-10442).
- C8 (section 1, every use "in hand at the left press"): holds with correction. Pulsefinder's config is `left: false`
  and its `in-hand-at-use` is null (record serial 5); its use is the SecondaryEquipment press at 601.

Missed by the first reading (MEASURED, not judged as faults):
- M1: Wave Scan's dagger simulation passes (-821, -8810, 46) at 2005, 64 cm horizontally from the dummy's centre at
  knee height, while its actor and collision are at far places (rows 1950-2047). Whether the original dagger, with
  its collision on its path, would have struck the dummy before reaching the floor point cannot be said.
- M2: Pulsefinder's GC_Recon_Detected_C cue actor stays (`gone` None, leftovers in uses 7-11) after the Detected tags
  are removed at 31904. Whether the original removes that actor cannot be said from this session.
- M3: In Pulsefinder's record `in-hand-at-use` is null (see C8). The reader had no readings for this use, so nothing in
  the readings file marks it.

Not refuted, but resting on less than claimed: the Glare Burst ring, glow and puffs (pictures 015, 016) are only
described. The drone at (-856, -8707, 0) is not visibly drawn in 017, 018 or in any later picture (029-049) where it
would stand behind the dummy, so "the drone stays" is a record reading, not a picture reading.
