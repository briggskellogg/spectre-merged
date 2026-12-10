# Walls, domes, fields and clouds: what the original stops, what we supply, what is measured

Reader: one read-only agent, 2026-12-09 evening. Nothing was run, nothing in the build was changed; this file is the
only file written. Marks: READ (file:line), MEASURED (log or picture), INFERRED (my conclusion, with its basis).
Bundle = runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js.
Ini = runtime/inspected-assets/Spectre/Config/DefaultEngine.ini.

## 0. The owner's words, and what they may mean

- READ FIRST-PRINCIPLES.md 1586: "start with the see through walls and the throwables that do nothing". The reading
  given to the owner ("the barrier abilities whose walls do not block sight") was NOT confirmed by them.
- Another reading is open: the abilities that let one see enemies through walls (Pulsefinder, Wave Scan,
  Recon Wing; the game has the tags VisionManager.ForceVisibleThroughWalls / ForceVisibleToEye, bundle 55001-55004).
  This note covers the wall reading, as the task asks. Ask the owner which one they meant.

## 1. The game's means (shared by all walls)

Channels (READ Ini 286-302): ECC_GameTraceChannel1 = "Shot" (default Block); 2 "Projectile"; 3 "DynamicObjects";
in script numbering Visibility = 3 and Shot = 14 (bundle 15982/15986 turn a pawn mesh's response to 14 off and on
for Projection; 71236 uses 14 for "collision vector to bones"; LibTrace.LineTraceShot uses GameTraceChannel1, 71811-71815).
Responses: 0 Ignore, 1 Overlap, 2 Block; enabled: 0 none, 1 query only.

Profiles that name walls and smoke (READ Ini):
- 258 VisionBlocker: query only, Shot Ignore, Visibility and Camera at default (block); help text: "Used for things
  like smoke that should block visibility and cameras but nothing else."
- 265 WorldOverlapActorBlockShotAndVis: "block visibility, shot, and aim assist ... smokes, AR walls and so on."
- 268 WorldOverlapActorOverlapShotBlockVis: "block visibility and aim assist, but only overlap shots ... smokes, AR walls."
- 261 BlockAllDamage: query only, Visibility Ignore, Camera Ignore, Shot not listed so Block (default, 286):
  stops shots, not sight.
- 260 BlockShotAndMelee (BlockOnlyShots redirects to it): stops shots only.
- 262 SpectreLos: "used to test for LOS".

How sight is decided in the original:
- For abilities: LibScript.CheckPawnLineOfSightToActor (bundle 71203-71226): a Visibility-channel (3) trace from the
  pawn's Head socket to the actor; true only if the first hit is the target. Used by the flash (4000, 68372) and the
  sentry/seeker (5826, 5892, 5994). READ.
- For who-sees-whom: the native vision manager. Walls give it trace points: JS_AR_WallSpline fills
  VisionManagerViewableComponent.OptionalRelativePositionsUsedForLineTraces and a visibility box (10007-10018);
  the bomb has TeleportBasedOnBroadphaseFlag (40132); the game mode listens to OnVisibleToEyesChanged (50518-50519);
  Prepared Wall sets ForceVisibilityWhenBroadPhaseVisible (1386); the Forcefield's health has
  bShowKillConfirmWhenVisionBlocked (33569). READ. INFERRED: on a dedicated server the vision manager decided what each
  client was sent or shown, so an enemy behind smoke or an AR wall was hidden even where the wall's own look is not
  opaque. Whether the native vision manager hides anything in this standalone client: NOT ESTABLISHED (its native
  names are obscured in logs/native-symbols.tsv; I did not go further, by the rules).
- For bots: native perception; not read.

## 2. Per wall: the original, our supply, the measurements, the likely cause, the allowed repair

### 2.1 Hex Barrier (Bloom; BP_Medic_Shield_TS_C + BP_Medic_ShieldSection_TS_C)
- Original, READ: JS_MedicShieldActor 24080-24141 (the whole shield "doesn't do much", comment 24188); sections
  JS_MedicShieldSection 24192-24262 extend JS_SpectreOverlapActor (empty child of native ASpectreOverlapActor,
  60150-60151); 150 health (24199), hit cue on point damage (24225-24230), break on no health (24231-24246),
  VisionManagerViewableComponent team set (24207). No collision profile, no vision blocker, no material in the script:
  the section's components and look are in its Blueprint (not on disk; the asset files are encrypted and left alone).
  INFERRED: health plus a point-damage handler means the sections are meant to be hit by shots, so to stop shots.
  Whether they block sight, and for whom (team), is NOT ESTABLISHED from files.
- Server: spawned the sections and set the parent (the loop is gone; WallSectionClass/SectionSpawnersRoot are never
  read; SetReplicatedParentShield asserts authority, 24255-24262). Ours: mod/restore-local-barrier-sections.js stands in
  (SpectreSpawnActor with the game's own argument order, then the section's own SetReplicatedParentShield; manifest
  line 78, from v60). Missing: the barrier's lifetime and the all-sections-gone rule (header of the step says so).
- MEASURED: v65 death65b: barrier 1, sections 4, registered 4 (abilities-a.md 19). v60 pictures
  logs/sheet-listen1-abilities-pinnacle-bloom-morrgen.png frames 061-070: blue preview, build-up, yellow honeycomb of
  four sections; the dummy is plainly visible through the honeycomb in every frame (by eye, low resolution); the wall is
  still standing in frames 083-132 (no lifetime). v68: never placed with a valid aim (abilities-a.md 32, 70).
- NEVER TESTED: the sections' collision (enabled, profile, response to Shot and Visibility); a shot through it; a
  section losing health; a sight trace through it; anything on v68.
- Likely cause of "see through": the drawn look is the game's own asset, which renders as a translucent honeycomb
  (MEASURED picture), so see-through to the eye is probably by design (INFERRED; cannot be confirmed without the
  Blueprint). Whatever hid an enemy behind it in the original (vision manager, if the sections block Visibility) is not
  established here. Likely cause of "shoot through", if it happens: not established; candidates (all INFERRED) are
  (a) the section's collision is off or the wrong profile because the server switched it on, (b) the game's own weapon
  trace ignores same-team objects (the player placed it), which would be by design in a range with no enemy shooter.
- Repair allowed: none until measured. If a read shows collision off where the Blueprint default is on, find the game's
  own routine that switches it (none in the script); do not set a profile by hand. Lifetime: no number in the script;
  nothing to recover from files.

### 2.2 Smoke Shift (Morrgen; GAP_AreaControl_VisionBlocker_C -> BP_AreaControl_VisionBlockerOverlap_C)
- Original, READ: JS_AreaControl_VisionBlockerOverlap 12318-12350: InitialLifeSpan 14 (12333), StartGrow on begin-play,
  the SphereOverlap is scaled each tick by ScaleCurve over RevealTimeDuration 1 s (12343-12349), smoke Niagara
  'SmokeVFX'. The sphere's profile is Blueprint. INFERRED: it is the VisionBlocker profile (name, and Ini 258's help
  text names smoke): blocks sight and cameras for everyone, own team included; shots pass by design.
- Server: the grenade's explosion spawned the overlap actor. Ours: mod/restore-local-grenades.js 41 spawns the
  projectile's own ExplosionActorClass with LibSpectre.SpectreSpawnActor and the source data (manifest lines 41/72).
- MEASURED: creation v68 (codexability1205p script 6, abilities-a.md 72); lifetime 13.98 s on v35
  (logs/smoke-lifetime-v35a.txt); look: large dark teal dome, opaque from outside (frames 075-081 of the sheet above).
- NEVER TESTED: a Visibility trace or CheckPawnLineOfSightToActor through it; the sphere's profile, scale and radius;
  the view from inside.
- Likely cause of "see through": none found; the picture shows an opaque dome. Repair: none until measured.

### 2.3 Partition (Ghostlink; AR_Wall_Spline_C, class JS_AR_WallSpline)
- Original, READ: per segment a blocking box created ENABLED, query only, all channels Overlap, Visibility BLOCK,
  WorldStatic/WorldDynamic Ignore, Shot (14) OVERLAP (10025-10036): it blocks sight traces and lets shots through by
  design. A distortion box per segment, created disabled (10040-10049), carries a post-process for anyone inside
  (10046-10049). WallSplineSM.onInterpolate (9848-9893) switches both sets by WallCollisionEnableIndex (wind-up and
  wind-down) and the post-process, but only through InterpolatedState (9851). Overlap shape set to NoCollision (9970).
  Lifetime 5 s, wind-down 3.5 s (9950-9951).
- Server: the ability's SpawnWall (bServerOnly) spawned the wall and started WallSM; clients ran onInterpolate.
  READ summary.md 18 (from animations.md 1.1): the native Interpolate returns early on an authority machine, so a
  dedicated server never ran that body; its boxes stayed as created. Ours: the ability's own spawn runs here (MEASURED:
  actor and commit, v65 death65b and v68 codexcoverage1205m, abilities-b.md 54-55). No setup step touches it.
- So in our build (INFERRED from the READ lines): every blocking box is on from spawn until destroy (like the server's
  copy), and the distortion boxes and post-process never come on.
- MEASURED: actor, commit, wind-down sound once (v65 names1). Picture frames 086-091 (second sheet): a tall cyan-white
  column in front of the dummy (the wall seen end-on; it runs along the view, 21 points 75 cm apart).
- NEVER TESTED: InterpolatedState (null or not), any box's GetCollisionEnabled, a sight trace, the post-process.
- Cause and repair: shooting through is by design (READ). Seeing through: the boxes block Visibility, so the game's own
  sight test should fail through it (INFERRED, to be measured); the drawn look's opacity is the asset's. The one
  allowed repair, only after a read shows InterpolatedState null under authority: run the game's own onInterpolate
  body with the machine as its own interpolated state in net mode 0, modelled on getWallSplinePoints (9900) and
  Canonical (76089) (summary.md 17). It restores wind-up and the post-process; it does not add blocking.

### 2.4 Prepared Wall (Monark; PrepWall_Spline_C + BP_Remnant_Back_Wall_C)
- Original, READ: PreparedWall_Spline extends JS_AR_WallSpline (1368-1386): WallWidth 5, DistortionWidth 25,
  WallHeight 400, WallLifetime 7, InitialLifeSpan 10, CollisionWindUpDelay 0.6, ForceVisibilityWhenBroadPhaseVisible.
  Same boxes as Partition: blocks Visibility, shots pass by design. Also ExtraCube (static mesh, Blueprint collision)
  and EndWall (replicated, no script setter, 1492-1495). Spawn: bServerOnly, then setWallSplinePoints and
  activateStateMachine (1046-1062).
- Ours: own ability (MEASURED v65 and v68 m: both actors at 8510, cooldown on/off). Missing: as Partition.
  Server_OnBeginWindingDown must NOT be added (summary.md 261: it would double EndWall.OnBeginWindingDown).
- NEVER TESTED: the wall machine, any collision, sight or shots. Cause and repair: as Partition.

### 2.5 Forcefield (Monark; BP_Forcefield_Barrier_C, class JS_IceBlock_Barrier)
- Original, READ: HitMesh profile BlockAllDamage (33565): stops shots, ignores Visibility (Ini 261): see-through BY
  DESIGN. HitMesh collision off in StartingUp (33416), on in Active (33439), off in ShuttingDown (33498); 250 health,
  ignores same-team damage (33566-33567); attached to the body (31976); its machine starts in its own begin-play (33575).
- Ours: the ability's own path; no stand-in. MEASURED: states and barrier actor (v65, v68 m; abilities-c.md 206-207).
- NEVER TESTED: HitMesh collision, a shot stopped. Repair: none for sight (by design).

### 2.6 Hyper Dome (Muu; BP_Vanguard_Tertiary_TS_C, class JS_Kit8_RecallShield)
- Original, READ: ShieldStaticMesh and ShieldSphereCollision (23277-23280); health ignores same team (23298); shutdown
  and destroyed switch ShieldStaticMesh collision off (23211, 23232). Profile and material: Blueprint.
- Server: the explosion spawned the dome and started SheildRecallSM. Ours: explosion-actors step spawns it;
  mod/restore-local-actor-state-machines.js 47 starts ShieldGrow (proven asmkit81).
- MEASURED: v68 codexability1205s script 9: shield-collision 1 at grow, 0 at shutdown, health 300
  (logs/feel-codexability1205s-script-9-actor-machine-watch-collect-0.json). Picture frames 131-132: a transparent
  dome around the dummy (by eye). INFERRED: transparent by design (the asset's own look).
- NEVER TESTED: the mesh's profile, a shot stopped, a sight trace. Note: the dome's end is the adapter's
  SetLifeSpan(WindDownLifetime) after the game's own shutdown (actor-state-machines.js 151-166; abilities-c.md 253).

### 2.7 Vector Wall (Momentum; BP_Momentum_LightWall_C, class JS_MovingWall)
- Original, READ: a projectile (26199); no collision or effect in script; all in the Blueprint (summary.md 117).
- MEASURED: drift-max 82765 cm on v68 (abilities-b.md 176): the drawn copy is far from the actor's movement position.
  READ summary.md 118: the bridge's display initialization covers four classes by name and not JS_MovingWall.
- Likely cause of "see/shoot through": nothing is drawn (and perhaps nothing collides) where the wall should be
  (INFERRED). Repair allowed: the bridge's existing display initialization extended to JS_MovingWall by name
  (summary.md 121), a bridge change for a later build, written as a patch; not this round.

### 2.8 Others among the 27
- Dead Zone (Ghostlink field): its effect is native (Ability.Status.Distorted, abilities-b.md 86); machine started
  (proven asmar1). Not a sight wall by the script; NOT ESTABLISHED.
- Swarm Grenade cloud, Hidden Grasp area: damage/slow areas, no sight or shot blocking in the script (INFERRED).
- Morrgen's underhand smoke with the puck (GAP_AreaControl_SmokeAndPuck_C): not served (abilities-a.md 155).
- mod/local-combat.js 22, 69 (Merged mode only, not in the range manifest) resolves hits with a Visibility-channel
  trace: in that mode Partition/Prepared Wall would stop shots and Forcefield would not, the reverse of the original
  (READ; INFERRED consequence). The range uses the original hit traces (SPECTRE-MERGED.md 56).

## 3. The other agent's change to the barrier step (C:/Users/FLP02/.codex/worktrees/spectre-control-foundation/...)

READ (line-ending-insensitive diff): only scan() changes. Instead of serving each barrier once, it re-serves a barrier
up to MAX_READINESS_CHECKS = 5 times (100 ms apart) while the outcome is 'No instigator' or 'No source item'; other
outcomes stop at once. Its candidate copy is identical from the first code line (checked) and tools/test-barrier-
sections.cjs gains two tests (late instigator and item; give-up after five).
Judgement by the rules:
- It adds no game behaviour and writes nothing new; no duplicate sections (both retried outcomes return before the
  spawn loop; the "Already has sections" guard stays). Acceptable in kind.
- Its reason is not measured: no run recorded noinstigator or noitem; v65 death65b served on the first look; the v68
  walk never placed a barrier. "Nothing unmeasured is called working": it may only enter as a staged candidate with a
  run.
- VERSION stays 1: in a session where the live step is installed, sending the new text returns alreadyInstalled and the
  change never takes effect. The version must go up.
- Reporting changes meaning: noinstigator/noitem now count looks, not barriers, and up to five records per barrier
  push real outcomes out of recent (last four).
- It does nothing about see-through or shoot-through. It touches a file the build loads, so it must not reach the
  live folder this round except as a patch under tools/pending.

## 4. How to measure blocking, unattended, with the game's own means (reads only)

Face the dummy first (the old walk faced 109 degrees away): body.ForceViewRotation(r); pc.SetControlRotation(r), as
mod/probe/grenade-effects-1205.js 186 does. Place the wall between body and dummy (Hex Barrier ~300 cm ahead).
Then, at 0.5, 2 and 6 s:
1. Sight, the game's own rule: LibScript.CheckPawnLineOfSightToActor(body, dummy, [], GWorld) (71203): $ and
   OutHit.Actor (the blocker's name). And LibTrace.LineTraceByCollisionChannel(eye, dummyLoc, [body], 3) (71835).
2. Shots, the game's own channel: LibTrace.LineTraceShot(eye, dummy.GetWaistLocation(), [body]) (71811); OutHit.Actor
   and OutHit.Component. Probes already call LibSystem.LineTraceSingle (mod/probe/range-scene.js 27, 36); pass draw
   type 0 so nothing is drawn.
3. The wall's components: for each primitive component GetCollisionEnabled(), GetCollisionProfileName() (as
   mod/probe/death-facts.js 178), GetCollisionResponseToChannel(3) and (14). Partition/Prepared Wall:
   WallSM.InterpolatedState null or not, WallCollisionEnableIndex, BlockingCollisionComponents.length and the first and
   last GetCollisionEnabled(). Hex: each section's HealthComponent.GetCurrentHealth().
4. The deciding test: fire the original weapon by the engine's test input through the wall at the dummy; read the dummy's
   health and the wall's health (section, dome, Forcefield barrier). This is the game's own hit path.
5. Picture: the runner's picture stage (as logs/shot-listen1-*.png) at the same instants, from the same view, with and
   without the wall; one frame from inside the smoke. A person judges the look; the traces judge the blocking.
None of these writes to the game. A Forcefield needs the body inside and a shooter outside: not testable in the range
without a second body; read its HitMesh only.

## 5. What I could not establish

- What the owner meant by "see through walls".
- Any Blueprint collision profile or material (Hex sections, smoke sphere, dome mesh, Vector Wall, ExtraCube, EndWall).
- Whether the native vision manager hides enemies in standalone; whether the range's native weapon trace ignores
  same-team walls.
- Whether InterpolatedState is null on our authority walls (a second-hand READ says the native interpolation returns
  early on authority; not checked by me).
- Whether the Hex Barrier was see-through in the original game; only our picture shows it translucent.
