# Ghostlink (Sponsor_AugmentedReality): Partition, Dupe, Dead Zone

File-only research, November 29, 2026. Nothing was run, built or changed. Bundle line numbers refer to
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Labels: READ (file:line), MEASURED
(a log or recording file), INFERRED (from what is named).

Recordings used: `logs/feel-names1-kit-names-Sponsor_AugmentedReality.json` (run names1), with the same walk in
wide1, wide2, v63all, death65b, sound65, kits1 and listen1. In all eight the three slots look the same
(MEASURED: commit 1 in every slot, the same new classes, the field at 16.2 s to 16.4 s, the dummy's tags unchanged).
Sound names come only from names1 (`logs/hands-off-names1.txt` 162, probe `mod/probe/sound-names.js`).

Two corrections to earlier notes:
- `tools/pending/abilities2/projectiles.md` guessed that Partition is a projectile whose explosion is the wall
  (`JS_ARWall_Projectile` 67725). MEASURED: the item's ability is `GA_ARDevice_Wall_C > JSGA_AR_Wall`, and no
  projectile appears. `JS_ARWall_Projectile` (READ 67725-67734: gravity 0, destroyed on round reset) is not used by
  this item.
- `tools/pending/abilities2/placed-and-targeted.md` describes Dupe as `JSGA_AR_Passive_Clone` (12570), set off by
  the puck. MEASURED: the granted item is `BP_ARDevice_Clone_Equipment_C`, ability
  `GA_ARDevice_SpawnClone_C > JSGA_SpawnBot` (18033), set off by its slot key. The passive clone is a different
  ability that this kit's three slots do not grant.

---

## Primary: Partition (`BP_ARDevice_Wall_Projectile_Equipment_C`, `GA_ARDevice_Wall_C > JSGA_AR_Wall`)

### 1. What it does in the original (READ)
- The ability's machine `UARWallSM` (12861) has the states WallTargeting, CreateSpline (find spline points) and
  SpawnWall. Wall_TargetingState (12681-12757) is the first state. Under `IS_CLIENT` for the local holder it
  shows a preview spline (a `SpawnTemporaryLocalActorOperation` plus `CosmeticSplinePathOperation`, 21 segments
  75 cm apart, 12688-12700) and a preview line on the minimap (12730-12744). It waits for Fire, or the slot key
  if the item is offhand (12701-12708). AltFire cancels (12717-12721). Inputs are held back until combat
  starts (12688).
- Wall_FindSplinePointsState (12782-12797) traces the real points and goes to SpawnWall.
- Wall_SpawnARWallState (12825-12858) spawns `WallSplineClass` with `bServerOnly = true` and
  `bNoOwnerActor = true` (12827-12829), plays the 1P and 3P montages and the item's montage, and posts a team
  voice line (12848-12856). When the actor is spawned it commits, hands the points to the wall's machine and
  starts it (12838-12843).
- The wall `JS_AR_WallSpline` (9931) is an overlap actor with a spline, a Niagara spline effect and, per segment,
  two boxes (10024-10073). The blocking box is created enabled (query only). It blocks channel 3 (INFERRED:
  visibility traces) and ignores channels 0 and 1. The distortion box is created disabled, with a
  post-process component and the overlap handlers. Defaults: wall 150 wide and 300 high, `WallLifetime` 5 s,
  `WindDownLifetime` 3.5 s (9940-9956). A minimap line follows the wall (10106-10129).
- The wall's machine `WallSplineSM` (9835-9905): WallActive (9742) runs a timer of `WallLifetime`. Its
  `onFixedTick` raises `WallCollisionEnableIndex` (the wind-up). WallWindDown (9784-9831) sets
  `bIsSplineWindingDown`. Under `IS_CLIENT` it plays `ARWallWindDownEvent` at the point nearest the view target
  and calls `Client_OnBeginWindingDown`. It stops the loops and destroys the actor after `WindDownLifetime`. The
  machine's `onInterpolate` (9848-9893) is what turns the segments' distortion and blocking boxes and their
  post-process on or off by `WallCollisionEnableIndex`. It reads `this.InterpolatedState` directly (9851).
- Player view: a shimmering wall appears in front of the player and its line shows on the minimap. A player who
  walks into it sees a distortion post-process and hears a 1P loop (`OnOverlapComponentEnter` / `Exit`,
  10135-10160; the effect beyond that is in the native `ASpectreOverlapActor`, not in script). The wall blocks
  sight traces. It has an in-world loop named `AR_Wall` (9966, run natively) and a wind-down sound.

### 2. What happens here (MEASURED, names1 slot 0)
- The slot key at 354 ms starts the ability: active, state WallTargeting at the 1304 ms read. Left press at
  1453 ms. SpawnWall at 2204 ms, then None from 2704 ms on. The pistol is back in hand.
- `AR_Wall_Spline_C` appears at 1507 ms (the `overlaps` entry) and is still counted at the last sample (6704 ms).
  The commit is counted once. Charges stay 2 (the range's rule). No tags change on self or on the dummy. The
  dummy's health stays 96.
- One `S_AR_Wall_WindDown` was asked for and played in the whole names1 walk (MEASURED, sound-names table). INFERRED
  to be Partition's: the name, and 5 s of `WallLifetime` puts its wind-down inside the walk. The other
  `JS_AR_WallSpline` in the walk, Monark's prepared wall (1368), has `WallLifetime` 7 (1378) and would need its
  own Blueprint event to be named. So the wall's own machine ran from WallActive into WallWindDown (INFERRED).

### 3. Where it stops, and why
Nothing in the recording shows it stopping. The spawn, the commit, the hand-over to `WallSM` and the timed
wind-down all happen. Three things are not established:
- (a) Whether the segments' boxes are ever switched. The switch is in `WallSplineSM.onInterpolate` (9849-9890),
  and it does nothing unless `WallSplineSM.Cast(this.InterpolatedState)` returns a value (9851-9852). On a
  dedicated server this callback never ran. A client got `InterpolatedState` from replication. Here the
  machine holds authority, and its `onInterpolate` runs only through the bridge's interpolation copy
  (`tools/pending/presentation/animations.md` 1.1, 13). Whether `InterpolatedState` is filled on an authority
  machine is not established. The game's own `Canonical()` (76089, 76429) guards against
  `InterpolatedState === null`, which shows it can be null. If it is null, the distortion boxes stay disabled
  from creation (10045): no distortion post-process and no 1P loop when walking in. The blocking boxes stay
  enabled from creation (10025), which is the server's behaviour in the original (INFERRED).
- (b) `Server_OnBeginWindingDown` (a `BlueprintImplementableEvent`, 10309-10314) has no caller anywhere in the
  bundle. WallWindDownState calls only the client half, `Client_OnBeginWindingDown`, under `IS_CLIENT`
  (9799). The sibling `PreparedWall_Spline` overrides the server half to start its end wall's wind-down
  (1479-1481), so it was called once. INFERRED: the server-side call in WallWindDownState.onEnterState was
  stripped. What `AR_Wall_Spline_C`'s Blueprint does in that event cannot be read from the files (Blueprint).
- (c) What the native overlap actor applies to a pawn inside a distortion box. The dummy shows no tag, but the
  dummy may be outside the wall, and the boxes may never have been enabled (a).

causeClass WORKS-PROBE-BLIND. Mechanism tags: `authority-machine-interpolated-state` (a, to be measured) and
`server-hook-uncalled` (b).

### 4. Adapters already in the build
None is needed for the spawn: the ability spawns the wall itself through a spawn operation, and here that
operation runs although it is `bServerOnly` (MEASURED: the actor appears). The explosion-actor adapter is not
involved because no projectile is thrown. The bridge's interpolation copy is what makes `onInterpolate` run at
all (READ animations.md 1.1).

### 5. Smallest recovery
None for what is measured: label NOTHING-NEEDED. Two steps depend on a measurement first.
- If (a) shows `InterpolatedState` null on the wall's machine: run the game's own `onInterpolate` body with the
  machine itself as its interpolated state when the machine holds authority in net mode 0. This is modelled on
  the wall's own `getWallSplinePoints` (9900: `HasAuthority() || IsLocalStateHolder() ? this : InterpolatedState`)
  and on `Canonical()` (76089). Label SIBLING-IDIOM.
- For (b): call `WallActor.Server_OnBeginWindingDown()` on entering WallWindDown in net mode 0, next to the
  client call of 9799. Its order relative to the client call is not known. Label INFERRED.

### 6. How an unattended run could show it
Walk this kit alone, and keep slot 0 open for 10 s so that the wall's 5 s + 3.5 s is covered.
- At 0.5, 2 and 6 s after the wall appears, read `WallSM`'s current state, `WallCollisionEnableIndex`,
  `WallSM.InterpolatedState` (null or not), `DistortionCollisionComponents.length` (20 expected: 21 points),
  `GetCollisionEnabled()` of the first and last distortion and blocking boxes, `bIsSplineWindingDown`, and when
  the wall is destroyed (about 8.5 s expected).
- Read the dummy's overlapping actors and tags.
- Use the sound-names table with only this kit walked (`S_AR_Wall_WindDown` 1, attributed without doubt).
- Optionally, move the body into the wall and read the distortion box's post-process `bEnabled`, then take a
  picture.

---

## Secondary: Dupe (`BP_ARDevice_Clone_Equipment_C`, `GA_ARDevice_SpawnClone_C > JSGA_SpawnBot`)

### 1. What it does in the original (READ)
- `JSGA_SpawnBot` (18033-18049): it can be activated unless the owner has `Ability.Status.Active`, and it starts
  `SpawnBotSM` in Activation.
- `USpawnBotSM` (17994-18027): it plays the activation montage (1P, 3P and item). On the montage's `SpawnClone`
  notify it goes to DetermineSpawnPoint, and when the montage ends the machine exits. It applies
  `JSGE_BlockReload` (18008) and turns off item equipping while it runs (18015-18026).
- SC_DetermineSpawnPoint (17880-17911): the local holder sweeps a capsule `BotSpawnOffsetDist` (35) ahead of the
  body, longer when the body is running forward, and takes the spawn transform there or at the first blocking
  hit.
- SC_SpawnBot (17916-17947): the native `USpectreStateBotSpawnOperation` spawns `BotPawnToSpawn` with
  `BotControllerToSpawn`. In `onBotSpawned`, under `IsAuthority()`, it commits and passes on whether the owner
  is crouching, walking or aiming down sights, so that the clone moves the same way (`SetBotParameters`,
  38482-38500).
- The clone `JS_CloneBot` (38267-39055) has 150 health and a 5 s life (38271-38272). It copies the owner's
  customization and builds two cosmetic weapon actors, the held item and the holstered one (38377-38427). It
  runs forward at the owner's speed (`FixedTick` 38571-38589), plays footsteps through the vision manager
  (38608-38619, under `HasAuthority`) and a start sound (38363-38365, `IS_CLIENT`).
- An enemy who shoots the clone (`OnInstantTraceHitActor` 38620-38636, under `HasAuthority`, enemy team only
  unless friendly fire is on) is revealed: the clone's instigator applies `RevealEffectClass` to the shooter. The
  clone takes damage and at 0 health plays its death sound and ends (38637-38653).
- Otherwise it ends after 5 s (`BeginBotTermination` 38668-38684: collision off, disappear sound, a 2 s life
  span). The decoy and the reveal on being shot are the item's purpose.

### 2. What happens here (MEASURED, names1 slot 1)
- Slot key at 7354 ms: `Ability.Status.BlockReload` comes at 7408 ms and goes at 8308 ms. That is the
  machine's `BlockReloadEffect` (18008), so `SpawnBotSM` ran for about 0.9 s between the probe's reads at
  7204 ms and 8304 ms. The probe's "activation seen: no" and "states: None" are a sampling gap.
- `BP_SpectreClone_C` and `BP_Spectre_AI_Clone_Controller_C` appeared, and the commit is counted once. The only
  commit in this ability is in `onBotSpawned` under `IsAuthority()` (18027), so the bot spawner's
  `OnBotSpawned` fired and that test answered yes (INFERRED from the counter).
- The dummy's 96 -> 87 health and 50 -> 33 armour are not the clone's. The ability ended before the left press
  at 8454 ms, the pistol stayed in hand at every read, and so the left press fired the pistol. INFERRED: the
  same 9-health loss follows an offhand ability in the Soldier kit (Stim, 86 -> 77), and `JS_CloneBot` has no
  code that shoots.

### 3. Where it stops, and why
- The decoy payoff (an enemy shoots it and is revealed) cannot show: the range dummy does not shoot. Its trigger
  is a hit by an enemy weapon trace (38620-38636), and the hit is delivered natively. causeClass
  NEEDS-ANOTHER-PLAYER, mechanism `decoy-needs-enemy-fire`.
- The clone's weapon actors are given no mesh, ink settings, anim class or cosmetics, because that block runs only
  `if (!this.HasAuthority())` (38415). A locally spawned clone holds authority (INFERRED: every locally spawned
  actor measured has role 3; the clone's role itself was not read). So the clone very probably runs with empty
  hands. Mechanism `clone-weapon-mesh-authority-gate` (CLIENT-CODE-GATED), as already found in
  `tools/pending/presentation/animations.md` 16.
- Not established: whether the native spawner set `PawnToClone` and `ItemToPlaceInHand` on the clone.
  `JSGA_SpawnBot` does not set them; only the passive clone sets `BotSpawner.PawnToClone` (12504). No script line
  sets `ItemToPlaceInHand`. If either is missing, `checkCloneActorInitialized` (38304-38322) returns early: no
  5 s termination timer, no customization, no weapons. In that case `SetBotParameters` asserts `PawnToClone`
  (38487), and `updateBotAnimations` asserts `ItemToPlaceInHand` (38506-38507), after the commit. Nothing in the
  recordings reads these.

### 4. Adapters already in the build
None applies, and none is needed for the spawn: the native bot spawn operation ran locally (MEASURED). No adapter
touches `JS_CloneBot`.

### 5. Smallest recovery
For the weapon mesh: after the game's own `createCosmeticItemActor`, run the same four statements of
38416-38425 on the returned actor when the clone holds authority in net mode 0. The stand-in is only the branch
condition; this is the repair already worked out in animations.md 16. Label INFERRED. The reveal needs an enemy
that shoots, so there is nothing to recover for the range. It becomes testable once an AI enemy shoots, which is
the 3v3 target. If the measurement in section 6 shows `PawnToClone` or `ItemToPlaceInHand` empty, the files do not
say what the native spawner should have put there. One hint is the passive clone's `GetNextUncontrolledAvatar()`
(12504), but that is the other ability. That part would be NOT-RECOVERABLE without the image's spawner code.

### 6. How an unattended run could show it
- In slot 1, sample `SpawnBotSM` every 100 ms (not 500 ms) for Activation > DetermineSpawnPoint > SpawnBot.
- At 0.5, 2.5, 4.5 and 7.5 s after the clone appears, read its `PawnToClone`, `ItemToPlaceInHand`,
  `bIsCloneActorInitialized`, `HasAuthority()`, `CurrentCloneHealth`, `bIsMoving`, location (it should move
  forward several metres), `bIsBotTerminated`, `WeaponActor.ItemMesh.SkeletalMesh` and
  `HolsteredWeaponActor.ItemMesh.SkeletalMesh`. It should be destroyed about 7 s after it appears.
- Do not press left in this slot, so that the pistol does not muddy the dummy's numbers.
- Take a picture 1 s after the spawn for the clone's body and hands.

---

## Tertiary: Dead Zone (`BP_ARDevice_DistortionField_Equipment_C`, `GA_ARDevice_DistortionField_C > JSGA_ThrowProjectile`)

### 1. What it does in the original (READ)
- `JSGA_ThrowProjectile` (20014) starts `ThrowSM` in Equipping (20068) and throws `ProjectileClassToUse`
  (20112). MEASURED: `GAP_AR_DistortionField_C`, chain `GAP_GrenadeTemplate_C > JS_GrenadeProjectile >
  JS_BaseProjectile`, fuse 0, explosion actor `BP_AR_DistortionField_C`, spawned without rotation.
- On explosion the dedicated server spawned the explosion actor. The client's `SpawnExplosionActor` is stripped
  to an assert (67805-67811, as recorded in `mod/restore-local-explosion-actors.js` header).
- The field `JS_DistortionField_OverlapActor` (10436-10486) is an overlap actor with a stateful component. Its
  machine `DistortionFieldSM` (`DistortionField_OverlapActorSM`, 10422-10431) has Active (10381-10397) and
  WindingDown (10401-10418).
  - Active starts a timer of `TotalDuration - WindDownDuration` (10 - 1 s) and holds the looping sound
    `AR_DistortionField` (10383-10388, 10440).
  - WindingDown plays `WindDownSound`, calls the Blueprint event `OnBeginWindingDown`, and destroys the actor
    after 1 s (10402-10409).
  - No state leads into Active, so Active is the first state (READ, from the graph).
- What the field applies to someone inside is not in script. `JS_SpectreOverlapActor` is an empty subclass of
  the native `ASpectreOverlapActor` (60150-60155). The bundle declares `Ability.Status.Distorted` (54936),
  `Passive.Distort` (55313), the attribute `Distortion` (38083) and `Cooldown.AR.DistortionField` (54837), but no
  script reads them for this field.
- Player view: a grenade that bursts on impact (sound `S_AR_DistGrenade_Explode`) into a field that lasts 10 s,
  loops its sound, and winds down with a sound. The effect on enemies inside belongs to the Blueprint and the
  native overlap actor (not established which).

### 2. What happens here (MEASURED, names1 slot 2)
- Slot key at 14355 ms: the state is Equipped at the 15305 ms read. Left press at 15455 ms. The projectile is
  seen at 15709 ms (role 3, drift 0). It explodes by its event at 16199 ms, on the floor at (-1082, -8765, 2),
  and is destroyed at 16298 ms.
- The explosion-actor adapter spawned `BP_AR_DistortionField_C` at the hit, with identity rotation and a life
  span of 0 (factories.explosion-candidate.recent). The field is counted in every sample up to 20706 ms.
  `S_AR_DistGrenade_Explode` was asked for and played once (names1 sound table).
- `PreventVaultAnimation` came and went on self. No tag came on the dummy, and its health stayed 87.
- No loop named `AR_DistortionField` was asked for in the whole names1 walk (MEASURED: the loops table has seven
  names, not this one). The range setup answers yes to looping-sound operations
  (`mod/restore-local-all-operation-sounds.js`), and other actor loops (`Recon_Reveal`, `Remnant_Forcefield`)
  were asked. INFERRED: the field never entered Active.

### 3. Where it stops, and why
The field is spawned, and its machine is never started. Its `ReceiveBeginPlay` (10443-10445) only calls super. No
line in the bundle calls `DistortionFieldSM.activateStateMachine` (the name occurs only in its declaration,
10452, 10486). The trap of Morrgen leaves the same trace (`tools/pending/presentation3/trap.md` 1a: its
machine was measured as not running).

Sibling evidence that such machines were started in the actor's own begin-play after super (READ):
- `JS_Recon_Reveal` 31092-31097, `this.ActorSM.activateStateMachine('ChargingUp')`. It is spawned by the same
  explosion-actor adapter in this walk, and its start sound `S_Recon_Reveal_Activate` played (MEASURED, names1).
- `JS_Aggro_ShowStopper_Stun` 3975-3980.
- `JS_Bombard` 4905.
- the RC projectile 22219-22224.

So without the start:
- no 10 s lifetime: the field never winds down and is never destroyed (life span 0; MEASURED present 4.5 s
  after spawn, at the last sample);
- no loop sound;
- no wind-down sound;
- no `OnBeginWindingDown`.

Whether the native overlap part already applies its effect without the machine is not established: the dummy
showed no tag. A toxin cloud spawned by the same adapter at the same point did poison the dummy (Guardian slot
2, 77 -> 44, MEASURED names1). So the point is within reach of the dummy for a cloud of that size, but the
field's size and effect are unknown. causeClass SERVER-LINES-STRIPPED, mechanism `state-machine-never-started`
(the same tag as the trap).

### 4. Adapters already in the build
The explosion-actor step covers the spawn (MEASURED). By its own header it sets nothing on the actor after the
spawn, so it does not start the machine.

### 5. Smallest recovery
Start the field's own machine once, in Active, right after its begin-play, by the game's own
`activateStateMachine` (76896-76898). The first state is read from the field's graph. The place is modelled on
`JS_Recon_Reveal` 31092-31097 and the other siblings above, and the mechanism is the one the trap needs. From then
on the field's own states run its timer, loop, wind-down and destroy. Label SIBLING-IDIOM. The effect on enemies
inside stays the native overlap actor's. If it shows nothing after this, it is not recoverable from the files.

### 6. How an unattended run could show it
- Keep slot 2 open for 12 s.
- Read `DistortionFieldSM` running and current state at 0.5, 5, 9.5 and 10.5 s after the field appears
  (expected: Active, Active, WindingDown, gone).
- Record the field's destroyed time (about 10 s).
- In the sound-names table, `AR_DistortionField` should be asked once in the loops and the wind-down sound
  among the one-shot sounds.
- Read the field's overlapping actors (is the dummy inside?) and the dummy's tags, looking for
  `Ability.Status.Distorted` or `Passive.Distort`.

---

## Mechanism tags used
- `authority-machine-interpolated-state`: script `onInterpolate` that reads `InterpolatedState` directly, on a
  machine that holds authority here (Partition; to be measured).
- `server-hook-uncalled`: a server half (`Server_On...`) whose caller was stripped while the client half is
  called (Partition wind-down).
- `decoy-needs-enemy-fire`: the effect comes only from an enemy's shot (Dupe's reveal).
- `clone-weapon-mesh-authority-gate`: cosmetic set-up skipped under `HasAuthority()` (Dupe's weapon actors).
- `state-machine-never-started`: an actor's own machine that nobody starts (Dead Zone's field; also the trap).

## Not established
- Whether `WallSplineSM.InterpolatedState` is filled on the authority wall, so whether the wall's distortion
  boxes ever turn on.
- What `AR_Wall_Spline_C`'s `Server_OnBeginWindingDown` does (Blueprint).
- Whether `S_AR_Wall_WindDown` in names1 was Partition's or the prepared wall's (INFERRED Partition's).
- Whether the native in-world loop `AR_Wall` plays. The sound-names probe wraps only the script-visible
  functions, so a native call would not be counted.
- Whether the clone's `PawnToClone` and `ItemToPlaceInHand` were set by the native spawner, whether it moves,
  and whether it ends after 5 s.
- The clone's own role (inferred 3).
- What the distortion field applies to someone inside, its radius, and whether the dummy was inside.

## Second reading

Second reader, November 29, 2026. File-only: nothing was run, built or changed. Each finding re-derived from the
bundle, the names1 recording and the other eight recordings of this walk.

### Partition: CONFIRMED as stated, one note
- READ 9848-9893: `onInterpolate` casts `this.InterpolatedState` and does nothing when it is empty; it switches the
  distortion boxes, their post-process and the blocking boxes by `WallCollisionEnableIndex`, which the two states'
  `onFixedTick` write (9766, 9817-9818). Blocking boxes are created enabled (10023), distortion boxes disabled
  (10045). READ animations.md 1.1: the native Interpolate returns early on an authority machine, so on the
  dedicated server this body never ran; the distortion was a client-side presentation. The report's reading holds.
- MEASURED names1 line 162: `["S_AR_Wall_WindDown",1,1,0,0]`; no `AR_Wall` loop and no `AR_DistortionField` loop
  in the loop table. `AR_Wall` is `VisionManagerSoundID` (9966), native, so its absence says nothing (agrees).
- READ: `Server_OnBeginWindingDown` occurs only at 1479-1480, 1535, 10097, 10314; no caller. Agrees.
- Note on the walk: the census of new actors runs only in the 500 ms samples, which start about 750 ms after the
  left press (probe 469, 548, 565). The targeting preview actor (`WallTargetingSplineActorClass`, 12687) lives only
  during WallTargeting, so its absence from `new-classes` is not evidence either way.

### Dupe: PARTLY. The report missed a measurement that moves the stop upstream
- MEASURED in all nine recordings (names1, wide1, wide2, v63all, death65, death65b, sound65, kits1, listen1):
  slot 1's `new-classes` is exactly `BP_SpectreClone_C` 1 and `BP_Spectre_AI_Clone_Controller_C` 1 (`new-actors` 2).
  READ 38377-38388: `initializeCloneActor` -> `initializeWeaponActors` always calls `createCosmeticItemActor`, which
  spawns a `JS_CloneWeaponActor` (38413) before the `HasAuthority` test. The census lists every new `AActor` at
  9209 ms and every 500 ms to 13902 ms, and it caught the clone. So no clone weapon actor was ever spawned, and
  INFERRED: `initializeCloneActor` did not run (`bIsCloneActorInitialized` never set) in any of the nine walks.
  `checkCloneActorInitialized` (38304-38322) returned early: `PawnToClone` empty, `PawnToClone` not gameplay-ready
  (it then waits on `OnInitGameplayReady`, 38312), or `ItemToPlaceInHand` empty. Which of the three is not
  established.
- Consequences (INFERRED from 38344-38377): no 5 s termination timer, no customization copy, no start sound, no
  owner-death hook, `CurrentCloneHealth` not set. The clone probably never ends on its own; whether it stays in the
  range was not read (the probe keeps no presence list for it).
- So the `clone-weapon-mesh-authority-gate` (38415) is real code but downstream: it cannot be the stop today, and
  the proposed mesh repair would have no actor to act on. The first stop is the initialization check. Its recovery
  is not carried by the files: no script line sets `ItemToPlaceInHand`, and `PawnToClone` is set only by the
  passive clone (12504). If a read shows only the gameplay-ready wait is the cause, that is a different, smaller
  question (why the player body's `OnInitGameplayReady` does not fire again); otherwise NOT-RECOVERABLE without the
  native spawner's code in the image.
- Line fix: the commit is at 17943 (`onBotSpawned` 17935-17957, under `IsAuthority()` 17938), not 18027. The
  `SetBotParameters` call (17954) asserts nothing itself in the lines read; `updateBotAnimations` (38503-38507)
  asserts both fields, so if `SetBotParameters` reached it with them empty an exception followed the commit. No
  game log for names1 with script exceptions was found among the logs (not established).
- The sampling-gap reading of "activation seen: no" is CONFIRMED (tag changes 7408 and 8308, reads 7204 and 8304).
  The pistol attribution of 96 -> 87 is INFERRED and plausible (first sample after the left press is 9209 ms).
- NEEDS-ANOTHER-PLAYER for the reveal is CONFIRMED (38619-38636), but it is the second gate, not the first.

### Dead Zone: CONFIRMED
- READ 10443-10445: begin-play only calls super; `DistortionFieldSM` appears only at 10452 and 10486. READ
  31092-31097: `JS_Recon_Reveal` starts its `ActorSM` at the end of its own begin-play with no role test.
- The absence of the loop is meaningful: the field's `LoopingSound` is a `PlayLoopSoundOperation` (10396), the same
  operation type as Ice Block's `Remnant_Forcefield` (32151-32154), which names1 did record
  (`["Remnant_Forcefield",1,1,0,0]`, line 162). A Blueprint start in `BP_AR_DistortionField_C` would not be
  stripped and would have produced that loop. Its absence across the walk supports "nobody starts it".
- `activateStateMachine(initialState)` (76896-76898) passes the name to the native call; Recon passes
  `'ChargingUp'`, so passing `'Active'` explicitly follows the sibling exactly. The recovery (SIBLING-IDIOM) is
  carried; the effect on a pawn inside stays native or Blueprint and is not established.

### Missed by the report, in one list
1. Dupe: no `JS_CloneWeaponActor` in any of nine walks, so the clone's initialization never ran; this is the
   first stop, ahead of the authority gate and the enemy-fire need.
2. Dupe: the commit line number (17943, not 18027).
3. The walk's census timing makes short-lived actors (the wall's targeting preview) invisible; worth knowing for
   any slot whose actor lives under a second before the left press.
