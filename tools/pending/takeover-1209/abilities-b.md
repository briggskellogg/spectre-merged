# abilities-b: nine items (Ghostlink, Umbra, Vector), read 2026-12-09

Reader: read-only. Nothing run. Marks: READ (file:line or address), MEASURED (log file and field), INFERRED (my conclusion, with what from).

## Sources found so far

- The other agent's matrix rows for my nine items: tools/pending/ability-restoration-status-20261205.md lines 37-39, 46-51 (READ). Its own header (line 3) already says "No ability is accepted across every dimension".
- The v68 run named in the task as holding a kit walk, codexfollowup1205n: its transcript logs/hands-off-codexfollowup1205n.txt (127 lines) has the stages frames, aim, sprint, first-aim-2 script, gate, puck-to-bay, weapon-catalog, ground-item, leave. There is NO kit stage and no kit-all file for this tag (MEASURED: `ls logs | grep codexfollowup1205n`; kit-all files exist only for tags death65, death65b, sound65, v63all). So there is no v68 nine-kit walk for these items.

(continued below as the work proceeds)

## What the build loads (READ)

- tools/range-setup-manifest.ps1 line 114 adds mod/restore-local-actor-state-machines.js after the navigation step; lines 120-126 add, for build 68 and up, explosion-notice-only, hidden-grasp, hull-mine and siphon-wave. None of the v68 additions names any of my nine items.
- mod/restore-local-actor-state-machines.js lines 34-47: entries dead-zone (proven 'asmar1'), nano-sphere (proven 'asmmom1'), glare-burst (proven '' = not in the default set). Line 53: the plain word 'install' takes only 'proven' entries. So in the owner's build the Dead Zone field and the Nano Sphere get their machines started; the Glare Burst drone does not.
- No setup step touches Partition, Dupe, Recon Wing, Pulsefinder, Dual Amp or Vector Wall by name, other than the generic explosion-actor step (Recon Wing's device, Dead Zone's field) and the generic sound steps.

## Runs that hold evidence for my items

- v65, ordinary setup WITHOUT the machine step (death65b and sound65, 2026-11-29 05:33-05:48; the machine step entered v65 only on 2026-11-30 00:30, FIRST-PRINCIPLES.md judgment of block one). Each kit walked once: slot key, then a left press (fires the pistol if the item is offhand), samples every 500 ms.
- v65 proving runs with the machine candidate installed for the test (asmar1, asmmom1, asmrecon1, 2026-11-29 19:34-20:01) and the setup-step run asmsetup2 (ordinary 35-step setup with the step) and the Glare repeat asmrecon2 (candidate).
- v68 ordinary 40-step setup: codexability1205o (Nano Sphere at the dummy with nano-sphere-facts; Glare Burst at the floor without, then with, the glare candidate) and codexability1205q (Nano Sphere at the dummy with early-projectile-flight). These are the ONLY v68 runs I found that touch my items. No v68 run touches Partition, Dupe, Dead Zone, Recon Wing, Pulsefinder, Dual Amp or Vector Wall.
- Pictures: the shot-* sets in logs are aim, death, grenade (Splinter), match, listen1, swap, sprint; codexability1205o's 25 pictures are of the Splinter throw (transcript line 31-33, 130). I found NO picture of any of my nine items.

### Correction to the run list above

A later search (grep of every logs/hands-off-codex*.txt for my items' class names) found two more v68 runs:
- codexcoverage1205m (v68, 40 steps, transcript line 11): a full nine-kit walk, stage "kits" after a re-entry and gate (lines 141-143), files logs/feel-codexcoverage1205m-kit-current-Sponsor_<Kit>.json. THIS is the v68 nine-kit walk. The other agent's matrix does not cite it.
  Caveat, MEASURED: in this walk the dummy stayed at health 50 armour 0 in every slot of all three of my kits, so not even the pistol shot on the left press reached it; the Recon Wing dagger hit SM_Crate_Plastic_Large_A_2 at (-602,-9200,154) 12 ms after it appeared. INFERRED: the walk was not aimed at the dummy (a crate in the way). So it tests activation and spawns, and nothing about effects on the dummy.
- codexsponsors1205k (v68): kit selection only (repair-kit-choice / kit-select scripts); no item was used.

## Spot checks of the script bundle (READ, runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js)

- 10444-10445: the Dead Zone field's ReceiveBeginPlay only calls super.
- 25769-25771: Nano Sphere SeekingState.onComponentBeginOverlap begins `if (Entry_1.IS_CLIENT) return;`.
- 26003-26005: the seeker's ReceiveBeginPlay is super plus SetLifeSpan(0).
- 30425-30427: Glare drone: `else { this.ActorSM.activateStateMachine('ChargingUp'); }`.
- 38412-38416: Dupe clone createCosmeticItemActor spawns JS_CloneWeaponActor, then the mesh only `if (!this.HasAuthority())`.
- 38620-38623: the clone's OnInstantTraceHitActor (reveal on being shot) region.
These match the line numbers in tools/pending/kits/summary.md (within one line).

---

# Item by item

Key to runs: death65b / sound65 = v65 ordinary setup BEFORE the machine step existed; asmar1 / asmmom1 / asmrecon1 = v65 with the machine candidate installed for the test (recording at volume 0.15); asmsetup2 = v65 ordinary 35-step setup WITH the machine step (same entries as today); asmrecon2 = v65 + glare candidate; codexcoverage1205m, codexability1205o, codexability1205q = v68 ordinary 40-step setup (o also installs the glare candidate mid-run).

## 1. Ghostlink / AugmentedReality: Partition (primary)

Original (READ, kits/summary.md 13, bundle 12681-12858, 9931-10160): hold the key -> WallTargeting (preview spline, minimap line) -> CreateSpline (21 points, 75 cm apart) -> SpawnWall (spawn the wall, commit, start WallSM) with montage and voice -> wall WallActive for WallLifetime 5 s: per-segment blocking boxes (sight channel) and distortion boxes with a post-process for anyone inside, switched in WallSplineSM.onInterpolate (9848-9893) -> WallWindDown: wind-down sound, Client_OnBeginWindingDown, destroy after 3.5 s. Charges: 2, cost 1.

| Stage | Status |
|---|---|
| Activation, targeting, SpawnWall, commit | MEASURED working: death65b slot 0 states SpawnWall at 2205 then None; commit 1; v68 codexcoverage1205m slot 0 the same (SpawnWall 2204, None 2703, commit 1). Ordinary setup. |
| Wall actor appears | MEASURED: AR_Wall_Spline_C at 1509 ms (death65b), 1508 ms (v68 m). Its position was never read. |
| Segment blocking of sight / bullets | NEVER TESTED. |
| Distortion boxes and post-process on someone inside | NEVER TESTED. Open question (summary.md 15): onInterpolate needs InterpolatedState, which may be empty on an authority machine; then the distortion boxes stay disabled from creation (bundle 10045). |
| Wind-down sound | MEASURED once, v65 names1: S_AR_Wall_WindDown asked 1, played 1 (hands-off-names1.txt 162). Attribution to the wall INFERRED (name and timing); no state was read. Not measured in v68. |
| Destroy / clean-up time | NEVER TESTED (the probe stops ~5 s after the wall appears). |
| Charge use / recharge | NOT MEASURABLE here: charges stay 2 -> 2 under the walk's unlimited tags (death65b charges field). |

Seen or heard: no picture; no recording judged for this item. Only state read by script plus one sound-name row.
Cause of gaps: unknown for the effect (no reading taken); Server_OnBeginWindingDown has no caller (stripped, summary.md 15). Recovery: none in the build; a conditional stand-in for InterpolatedState is only described (summary.md 17), not built.
VERDICT: STARTS-ONLY.

## 2. Ghostlink: Dupe (secondary)

Original (READ, summary.md 24; bundle 17880-18049, 38267-38684): SpawnBotSM montage, BlockReload, sweep a spawn point 35 cm ahead, native spawn of the clone pawn and AI controller, commit under IsAuthority (17943), copy crouch/walk/ADS. JS_CloneBot (150 health, 5 s life) copies the owner's look and weapons, runs forward at the owner's speed with footsteps; an enemy who shoots it is revealed (38620-38636); it dies at 0 health or disappears after 5 s + 2 s life span.

| Stage | Status |
|---|---|
| Activation and BlockReload | MEASURED: tag on self 7409-8309 (death65b), 7408-8308 (v68 m). Machine states missed by the sampling (summary.md 25). |
| Clone pawn and controller spawn, commit | MEASURED: BP_SpectreClone_C 1 and BP_Spectre_AI_Clone_Controller_C 1, commit 1 (death65b and v68 m slot 1). |
| Clone initialization (copied look, held weapons) | MEASURED not working, INFERRED cause: no JS_CloneWeaponActor in any of nine v65 walks (second reader, summary.md 29) nor in v68 m (new classes exactly the two above). So initializeCloneActor never ran. |
| Clone runs forward, footsteps | NEVER TESTED (no position read). |
| 5 s end and removal | NEVER TESTED. INFERRED: without initialization there is no termination timer (summary.md 29). |
| Reveal of an enemy who shoots it | NEEDS-OTHER-PLAYER; never possible against the dummy. |
| Dummy damage in this slot (v65) | Pistol, not the clone (96->87 after the left press, summary.md 25). |

Seen or heard: nothing; no picture, no sound name for the clone.
Cause: first stop is checkCloneActorInitialized (38304-38322) returning early; which of PawnToClone / gameplay-ready / ItemToPlaceInHand is empty was never read (summary.md 29). Recovery: none worked out; "not recoverable from the files" per the second reader.
VERDICT: STARTS-ONLY (and its payoff needs an enemy who shoots).

## 3. Ghostlink: Dead Zone (tertiary)

Original (READ, summary.md 35; bundle 20014-20116, 10381-10486): throw GAP_AR_DistortionField_C (fuse 0) -> explosion spawns BP_AR_DistortionField_C -> DistortionFieldSM Active for TotalDuration 10 s minus WindDown 1 s with loop AR_DistortionField -> WindingDown (sound, OnBeginWindingDown, destroy after 1 s). What it does to those inside is native/Blueprint (tags like Ability.Status.Distorted exist, 54936).

| Stage | Status |
|---|---|
| Throw, flight, explosion | MEASURED: death65b slot 2 projectile exploded on the floor; v68 m exploded at 16247 at (-1061,-9200,2) on SM_TL_Bld_Floor2_511, drift 0. Ordinary setup. |
| Field spawned (explosion-actor step) | MEASURED: BP_AR_DistortionField_C in death65b and v68 m. S_AR_DistGrenade_Explode played (names1). |
| Machine Active, loop, wind-down, destroy | MEASURED working with the ordinary setup in v65 asmsetup2 (logs/feel-asmsetup2-script-4-actor-state-machines-report.json: active 55702, winding-down 64752, gone 65751). Loop heard: asmar1 (candidate) recording b at -53 dBFS during the field, rise 6.3 dB at wind-down (tools/pending/kits/run-asmar1.md 30-36). NOT measured in v68 (no machine watch in m). |
| Effect on an enemy inside | NEVER SHOWN: no tag, no health change on the dummy in any run; in asmar1 the field landed ~300 cm from the dummy (run-asmar1.md 40), so the dummy may not have been inside. Not established. |
| Effect on teammates / self | NEVER TESTED. |

Seen or heard: heard in one recording (asmar1, candidate); no picture.
Cause of the gap: what the field does is native/Blueprint (summary.md 39). Recovery: the machine start is IN THE BUILD (mod/restore-local-actor-state-machines.js 34, proven 'asmar1'); the effect has none.
VERDICT: STARTS-ONLY (full lifecycle and sound, main effect never measured).

## 4. Umbra / Recon: Recon Wing (primary)

Original (READ, summary.md 58): selector looks for a Pulsefinder ping from a teammate; without one, JSGA_Recon_Reveal throws a dagger at 4500; it explodes and spawns JS_Recon_Reveal which starts itself (31097): ChargingUp 1.2 s -> Revealing 1 s (700 cm sphere grows, RevealEffect on each enemy inside, activate sound and loop, minimap zone, detected sound to the thrower) -> ShuttingDown, life span 2 s. With a ping: the enhanced device is placed at the ping.

| Stage | Status |
|---|---|
| Throw | MEASURED: dagger seen 1708 ms (death65b, v68 m). The item reports no ability instance, so no commit count. |
| Dagger flight and impact | v65 MEASURED wrong: exploded 11 ms after it appeared with 'where' (0,0,0), no hit actor (death65b slot 0); device ~372 m from the range (summary.md 59, names1). v68 m: exploded 12 ms after it appeared on a crate 85 cm in front, real hit (feel-codexcoverage1205m-kit-current-Sponsor_Recon.json slot 0). So in v68 the one throw recorded did NOT show the garbage place; whether a free flight lands right is NEVER TESTED. |
| Device spawned, Revealing, activate sound | MEASURED: BP_Recon_Secondary_Reveal_Standard_C (death65b, v68 m); S_Recon_Reveal_Activate played 1 (v65 names1). |
| Device loop Recon_Reveal | MEASURED silent: asked 1, played 0, silent 1 (hands-off-names1.txt 162). |
| Reveal on an enemy inside the sphere | NEVER SHOWN: no dummy tag in any run; never thrown so the sphere reached the dummy. |
| Enhanced form at a ping | NEVER TESTED (ping creation itself not established). |
| Minimap zone, thrower's detected sound | NEVER TESTED. |

Seen or heard: no picture; one-shot played as a sound name only.
Cause: the v65 misplacement cause is not established (the second reader refuted the display-hook explanation, summary.md 63). Recovery: none.
VERDICT: STARTS-ONLY.

## 5. Umbra: Pulsefinder (secondary)

Original (READ, summary.md 69): 30 s offhand ability: commit, slow, guide cone, progress widget, loop Recon_HeartbeatSensorActive; a wave at eye height 0.4 s after start and every 2 s (1800 cm/s); an enemy in the 2D cone gets DetectionEffect and VisualizeEffect, and a ping actor is spawned on them (28636-28640); press again after 2 s to cancel.

| Stage | Status |
|---|---|
| Activation, commit, slow | MEASURED: BlockSprint on self 7409, commit 1 (death65b slot 1); v68 m the same (7408, commit 1). |
| Waves every 2 s | MEASURED: four GAP_Primary_Recon_Sensor_Projectile_C at 7808, 9809, 11809, 13809 (death65b; v68 m 7808...13805). Drift 72690-87885 cm (both builds): the wave's actor is far from its movement position. |
| Detected tags and cue on an enemy in the cone | MEASURED working on v65: dummy gained Ability.Status.Effect.Negative.Detected and GameplayCue.Ability.Recon.Detected at 8009, GC_Recon_Detected_C appeared (death65b slot 1; GC_Recon_Detected_C also appears in hands-off-asmrecon1, asmrecon2, death65, kits1, listen1, names1, sound65, v63all, wide1, wide2; builds v65 and earlier, never in a v68 transcript). In v68 m: NO tag (walk not aimed at the dummy, see caveat): v68 untested. |
| Loop sound | MEASURED: Recon_HeartbeatSensorActive asked 1, played 1 (names1 162). |
| Ping actor on the target | NOT ESTABLISHED (no JS_Recon_Sensor_Ping in any log; BP_Recon_Primary_MapMesh_C x4 unexplained, summary.md 74). |
| Cancel / end | Tags removed at 16609 when the next slot's key was pressed (death65b slot 2); INFERRED to be the equipment switch, not an explicit cancel or the 30 s end. |
| Two bodies, switching | NEVER TESTED. |

Dummy damage in the slot: pistol (summary.md 74). Seen or heard: no picture; the loop as a sound name only.
VERDICT: EFFECT-WORKS (on v65; the v68 walk did not reach the dummy).

## 6. Umbra: Glare Burst (tertiary)

Original (READ, summary.md 80; bundle 30365-30428): place the drone JS_Recon_ChargeFlash; its machine ChargingUp 1.25 s (place sound, loop) -> Flashing (spawns a flash wave forward that applies FlashEffect to player pawns it overlaps, 28423-28430) -> FlyingOff, life 1.75 s.

| Stage | Status |
|---|---|
| Drone placed | MEASURED: BP_Recon_Tertiary_ChargeFlash_C (death65b slot 2; v68 o floor throw). In v68 m only TA_Recon_Tertiary_Flash_C appeared and no drone (walk facing a crate). |
| Machine start in the owner's build | MEASURED not working: the start sits in the else branch of IS_CLIENT (bundle 30426). v68 o: the drone seen at 1903 stayed in state "none" until the candidate was installed at 11300 (hands-off-codexability1205o.txt 99). The entry is not in the default set (mod/restore-local-actor-state-machines.js 45, proven ''). |
| With the candidate: ChargingUp -> Flashing -> FlyingOff -> gone | MEASURED (candidate only): asmrecon2 rows 25402/26701/27701/29401 (logs/feel-asmrecon2-script-15-actor-machine-watch-collect.json); v68 o two drones, rows 0/1302/2303/4053 and 1900/3205/4205/5956 (line 96). |
| Flash wave | With the candidate: short-lived GAP_Recon_Tertiary_Chargeflash_ts_C actors at 538 (gone 670) and 2433 (gone 2573) in v68 o (line 93); in asmrecon1 drift 79389 cm (run-asmrecon1.md 46). |
| Flash on an enemy | MEASURED not working (candidate): the drone stood 175 cm from the dummy (asmrecon2 facts dummy-cm 175) and the dummy got no tag; v68 o dummy 30/0 tags [] before and after. |
| Sounds | Candidate: S_Recon_Flash_Deploy and S_Recon_Flash_Drone_Fly played; loops Recon_ChargeFlash and _Fly silent (run-asmrecon1.md 42-44). Default build: none. |

Seen or heard: no picture; one-shots in a recording only with the candidate.
VERDICT: BROKEN in the owner's build (the drone appears and hangs, never charges, flashes or leaves). Even with the candidate the flash never marked the dummy.

## 7. Vector / Momentum: Dual Amp (primary)

Original (READ, summary.md 106; bundle 24620-24860, 25121-25162, 26385-26390): montage, commit, marker JS_ReflectionPointActor at the feet (begin sound, loop Momentum_ReflectionPoint), ReactivateAllowedOnFirstBody: SpeedUp (fire-rate) effect on the owner for InitialDuration with a countdown widget, refreshed by a kill; a second key press teleports the other body to the marker (WarpIn cue, sound) and buffs that body.

| Stage | Status |
|---|---|
| Activation, commit, marker | MEASURED: state ReactivateAllowedOnFirstBody, commit 1, BP_Momentum_ReflectionPoint_C 1 (death65b and v68 m slot 0). |
| Buff on self | MEASURED: Amped and FireRateUp tags on self 1306 -> removed 9310 (death65b; v68 m the same times), GC_Momentum_FireRateUp_C actors. |
| Actual faster firing | NEVER TESTED (no shot cadence read with the buff). |
| Marker loop and sounds | MEASURED as names: Momentum_ReflectionPoint asked 1 played 1; S_Reflection_CanHitGround played (names1 162). |
| Second press: teleport other body, buff it | NEVER TESTED (no log anywhere contains ReactivatedOnSecondBody or WarpIn). |
| Kill refresh | NEVER TESTED; INFERRED dead (native OnPlayerKilledEnemy has no broadcaster, summary.md 109, 111). |
| Countdown widget | NEVER TESTED. |

Seen or heard: no picture; sound names only.
VERDICT: EFFECT-WORKS (self-buff applied and timed; half the item, the teleport, never tried).

## 8. Vector: Vector Wall (secondary)

Original (READ, summary.md 117; bundle 24358-24520, 26199-26346): Fire = slow wall (225 cm/s, life 10), AltFire = fast (450, life 6); placed 175 cm ahead and shot flat forward; minimap icon, loop Momentum_LightWall(_Fast), 1 s grow-in, end sound on shutdown. Effect on pawns is in the Blueprint (not on disk).

| Stage | Status |
|---|---|
| Activation, ChooseWall, commit | MEASURED: states None > ChooseWall > None, commit 1 (names1; death65b; v68 m). |
| Wall actor spawned | MEASURED: BP_Momentum_LightWall_C at 8510 (death65b, v68 m). |
| Wall at the right place / moving | MEASURED wrong: drift-max 96076 cm (death65b), 82765 cm (v68 m). Whether the collision follows the far actor (as with the Nano Sphere, below) was never read for the wall. |
| Loop, grow-in, end sound | MEASURED absent: no Momentum_LightWall loop in any transcript (grep of all hands-off files); only S_LightWall_NanoBotsLeaveDevice played (names1). Cause READ: startLoopingAudio has no caller, bIsFastWall and updateInitialSize never set (summary.md 119, 122). |
| Blocking / effect on pawns | NEVER TESTED. |
| Fast form (AltFire) | NEVER TESTED. |
| End of life | NEVER TESTED (not destroyed within the slot). |

Seen or heard: no picture; one one-shot as a sound name.
Recovery: display fix and presentation lines only proposed (summary.md 121), not built; nothing in v68 names JS_MovingWall.
VERDICT: BROKEN (misplaced by hundreds of metres in both builds, no presentation).

## 9. Vector: Nano Sphere (tertiary)

Original (READ, summary.md 128; bundle 25606-26174): throw a 40-health seeker; SeekerSM StartingUp -> Seeking (overlap sphere 6 s, latch onto an enemy in reach with line of sight, set trackedPawn) -> Draining 2.5 s (beam to the waist, loop _Attached, DrainEffectOp) -> ShuttingDown multicast, destroy after 1 s. Loop Momentum_LightningBall while active.

| Stage | Status |
|---|---|
| Throw, commit, cooldown tag | MEASURED: commit 1, Ability.Cooldown.Momentum.Seeker on self (death65b; v68 m). |
| Machine StartingUp -> Seeking -> ShuttingDown -> gone | MEASURED with the ordinary setup: asmsetup2 rows 82903/83403/89403/90900; v68 o rows 2004/2504/8504/10005 (hands-off-codexability1205o.txt 66); v68 q destroyed-at 9218. IN THE BUILD (entry nano-sphere). |
| Where the sphere is | MEASURED wrong in v68: actor, mesh and collision at (21112,-41136,-27395) by 28 ms while the simulation is at (-695,-9180,148), ending at (-10143,51429,-34760) at 507 ms (logs/feel-codexability1205q-script-17-early-projectile-flight-report.json); o run positions (38396,-54476,-35259) and (20827,36618,-35293) while Seeking, overlapping [] (line 57, 60). |
| Latch, beam, drain | MEASURED not working: target null, tracked false, no Draining row, dummy unchanged (asmsetup2; o; q collect dummy 70/24 before and after). Causes READ: IS_CLIENT return in the overlap handler (bundle 25770); DrainEffectOp unconfigured ("operation":{"effect":null}, o line 57). And the sphere is hundreds of metres away. |
| Loop sound | MEASURED silent: Momentum_LightningBall asked 1, played 0, silent 1 (run-asmmom1.md 14). |
| Being shot (40 health) | NEVER TESTED. |

Seen or heard: no picture; the loop silent.
Recovery: the machine start is in the build; the narrowed IS_CLIENT answer and the drain configuration are only proposed (summary.md 132), and the other agent left it as "source investigation only" (gameplay-repair-20261205.md 215-218). The misplacement has no worked-out cause or recovery.
VERDICT: BROKEN (runs its timer far from the player, never latches or drains).

---

# The other agent's matrix rows checked against the raw files

- Partition "Wall placement and commit": PARTLY. Commit and actor MEASURED; the wall's position was never read, so "placement" is not shown.
- Partition "timed wind-down observed in the reviewed sound census": PARTLY. One S_AR_Wall_WindDown in names1 (v65), attributed by name only; no wall state read.
- Dupe "Clone and controller spawn ... No clone weapon actor was seen": HOLDS (death65b and v68 m slot 1 new classes).
- Dead Zone "Field active, wind-down after about 9s, destruction about 1s later": HOLDS for v65 with the setup step (asmsetup2 report); not re-measured on v68.
- Recon Wing "Projectile and reveal device created ... ~372m outside the arena": HOLDS for v65. In the v68 walk (not cited) the dagger hit a crate in front instead.
- Pulsefinder "Waves, dummy detection tags, tag removal on cancellation": PARTLY. Waves and tags HOLD (death65b). The removal is at the next slot's key press; calling it "cancellation" is inferred. The v68 walk showed no tag.
- Glare Burst "Candidate repeat ... gaps 1299/1000/1700ms ... No dummy flash; two loops silent; not in default set": HOLDS (asmrecon2 rows 25402/26701/27701/29401; restore-local-actor-state-machines.js 45).
- Dual Amp "Reflection point, Amped/fire-rate cues and timed tag removal": HOLDS (death65b slots 0-1). "Effect-signals" is the right word: firing rate not measured.
- Vector Wall "Wall actor and commit": HOLDS.
- Nano Sphere "Startup, seek, shutdown and destruction": HOLDS (asmsetup2; v68 o).
- Nano Sphere "actor and overlap position diverge from its simulated flight by the 28ms sample. No dummy latch or drain": HOLDS (q script 17 row 28; o overlapping []).
- Evidence index [B-AR], [B-Umbra], [B-Vector] = death65b: these are v65 walks made BEFORE the machine step existed, so they do not show today's Dead Zone and Nano Sphere. The v68 walk codexcoverage1205m is not cited. The "walk inside codexfollowup1205n" named in my task does not exist (that run walked weapons only).

# Open issues and what I could not establish

- No picture of any of the nine items exists in logs (the shot-* sets are aim, death, Splinter, match, sprint, swap, listen1). Nobody has looked at any of these nine on screen in a recorded test.
- Recordings exist only from the v65 asm runs (smcapture-asmar1/asmmom1/asmrecon1/2 a and b). They were judged only for the machine items. The other items' sounds are sound-name rows (asked/played by the sound system), which say a sound was requested and a voice returned, not that it was audible.
- No v68 run aimed any of my items at the dummy except the Nano Sphere (q, o). So for Pulsefinder, Dead Zone, Recon Wing, Partition and Dupe, everything effect-related rests on v65.
- Not read by me: the bridge v68 source for the projectile display hook (whether it now covers JS_MovingWall or the seeker). The v68 drift values (82765, 82664) say the wall and sphere are still misplaced.
- The reason the Recon dagger exploded at (0,0,0) in v65 and on a crate in v68 is not established; the v68 throw was blocked at 85 cm, so it is no proof that the v65 fault is gone.
- Charges and recharge cannot be read from any walk (unlimited tags; counts never change).
