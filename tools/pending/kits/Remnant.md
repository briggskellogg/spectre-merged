# Monark (Sponsor_Remnant): Forcefield, Prepared Wall, Siphon Wave

Written offline on November 29, 2026. File-only research: nothing was run. Labels: READ (file:line), MEASURED
(recording or log), INFERRED (from what). "Bundle" is
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Recording:
`logs/feel-names1-kit-names-Sponsor_Remnant.json`. The same walk in death65, death65b, sound65, v63all, v63swap,
wide1 and wide2 gives the same states, the same new classes and the same projectile facts. I compared all seven
(MEASURED): the drift ranges from 87006 to 106240 cm and nothing reaches the dummy in any of them. Fact sheet:
`tools/pending/kits/walk-facts.txt` 61-67. Sound table: `logs/feel-names1-script-2-sound-names-stop.json`.

Slots are not crossed in this kit (MEASURED): Primary `BP_Forcefield_Equipment_C`, Secondary `BP_PrepWall_Equipment_C`,
Tertiary `BP_SiphonWave_Equipment_C`.

The v60 crash: in `barrier1` the game ended just after the Prepared Wall was confirmed. The fault was at game+0x30e365e,
the overlap sort (FIRST-PRINCIPLES.md 510). Since the v63 bridge every walk of this kit reads "ended (finished)"
(MEASURED, the seven runs above). Nothing of it is left to do for this kit.

Mechanism tags used, with the tags of the other kits' notes reused where the cause is the same:
`self-buff-probe-blind` (Momentum), `blocker-needs-opponent` (new), `authority-machine-interpolated-state` and
`server-hook-uncalled` (Ghostlink's Partition, the same wall class), `state-machine-never-started` (trap, Momentum),
`spawn-callback-owner-stripped` (new), `server-half-behind-if-client-return` (Momentum), and
`projectile-display-unhooked` (Momentum; Recon calls the same thing `projectile-display-init-unhooked`).

---

## Primary: Forcefield (`BP_Forcefield_Equipment_C`, `GA_Forcefield_C > JSGA_IceBlock`)

### 1. The original (READ)
- `JSGA_IceBlock` 32405-32427. Its own defaults are ActiveDuration 4.7, WindDownDuration 0.8 and DestroyedDuration 3
  (32411-32413), with no alt fire. It can activate only while `IceBlockSM` is idle (32419). `K2_ActivateAbility`
  starts `IceBlockSM` in 'Applying' (32425).
- Machine `IceBlockStateMachine` (32267-32400). It has two groups and five states.
  - Group IceBlockBarrierUp (31956-32005):
    - It spawns `IceBlockBarrierActor` at the pawn with a spawn operation and attaches it to the pawn's root
      (31958, 31973-31977).
    - It listens for the barrier running out of health (31978), which leads to 'Destroyed'.
    - It applies `DamageReductionEffect` and `JSGE_FastRedeploy` to the owner (31960-31961).
    - It commits (31967) and puts on `Effect.EquipmentDown` (31968-31971).
    - On exit it calls `beginShutdown()` on the barrier (31987-31994). On cleanup it removes the tag (31998-32004).
  - Group PreWindDown (32009-32022): a move-slow effect, and a timer of ActiveDuration started on entry (32025) that
    leads to 'WindingDown'.
  - States:
    - 'Applying' (32046-32071): 1P/3P montages, an equip block, a team voice line, and the cue
      `GameplayCue.Ability.Remnant.Invulnerable` (32069). When the 1P montage ends it goes to 'Active' (32072-32074).
    - 'Active' (32098-32146): the loop `Remnant_Forcefield` (32106), and the weapon raised again (holsterAbility,
      32114-32118). Pressing the slot key again goes to 'WindingDown_WithAnim' (32107, 32124-32126). Planting or
      defusing goes to 'WindingDown' (32119-32123).
    - 'WindingDown' (32178-32205): plays `BarrierWindingDownAkEvent` under IS_CLIENT (32196-32198), then ends the
      ability after WindDownDuration.
    - 'WindingDown_WithAnim' (32207-32245): adds the deactivation montages and re-equips the item and then the last
      weapon.
    - 'Destroyed' (32153-32170): shows "DESTROYED" for 3 s.
  - The machine also keeps a segmented progress widget, "USE AGAIN TO END" and then "DEMATERIALIZING" (32281-32362).
- Barrier `JS_IceBlock_Barrier` (33543-33600). It has 250 health and ignores damage from its own team (33566-33567).
  Its `HitMesh` has collision profile 'BlockAllDamage' (33564). Its own `ReceiveBeginPlay` starts `BarrierSM` in
  'Starting' (33573-33576).
  - Starting (33398-33415): collision off. Shield-up sound after 0.75 s (33411). 'Active' after 1.25 s.
  - Active (33418-33456): collision on, damage-taken handlers (33433-33435), a same-team hit costs 0 (33441-33448).
    Out of health leads to `beginShutdown`.
  - ShuttingDown (33458-33489): dissolve sound (33485) or the out-of-health sound, collision off.
- What the player sees and hears: a dome of shield attached to the body. The player is invulnerable and slowed and
  cannot fire. There is a progress bar, a loop sound, and shield-up, shield-down and dissolve sounds. Pressing the
  slot key again ends it early.
- What the server did: nothing in this chain is server-only. The only role test, `IS_SERVER || !bIsRollingBack`
  (32114), is true here.

### 2. Here (MEASURED, slot 0)
- The slot key at 353 ms. At 409 ms the body gains `Effect.EquipmentDown`, `Ability.Status.Effect.Positive.Invulnerable`,
  `Ability.Status.BlockFire.Weapon`, `Ability.Status.BlockSprint` and `GameplayCue.Ability.Remnant.Invulnerable`, with
  their parents. Commit counted 1.
- 1305 ms 'Applying'. At 1709 ms the cue tags go, which is the end of Applying (INFERRED: the cue operation belongs to
  that state, 32069). 2204-4205 ms 'Active', with the pistol back in hand. 4705-5205 ms 'WindingDown'. At 5405 ms the
  other tags go. 5705 ms 'None'.
- New classes: `BP_Forcefield_Barrier_C` x1 (in `others`, `ASpectreStatefulActor`) and `GC_Invulnerable_C` x1.
- Sounds (names1 table): the loop `Remnant_Forcefield` was asked for once and played. `S_Remnant_Forcefield_Shield_Up`,
  `_Shield_Down` and `_Dissolve` were each asked for once and played once.
- Charges 1 -> 1 (the range's infinite ammo, placed-and-targeted.md finding 6). Dummy 78 -> 78, no tag on it.
- INFERRED (states against the script):
  - The barrier's own machine ran. Shield_Up is Starting's delayed sound (33411), Shield_Down is WindingDown's (32197)
    and Dissolve is ShuttingDown's with health above 0 (33485).
  - 'WindingDown' began 3.8 to 4.35 s after the key, not the 4.7 s of the script default (32411). So the Blueprint
    `GA_Forcefield_C` sets its own ActiveDuration. The value is not on disk.

### 3. Where it stops
It does not stop. Every state of the script's own path is reached, and each sound it asks for plays. causeClass
WORKS-PROBE-BLIND.
- The probe counts an effect only as an effect actor, a shield, a tag on the dummy or lost health. The Forcefield acts
  on the player: tags, a barrier actor of a class the probe does not take for a shield, and sounds.
- What it protects against needs an enemy that shoots. The barrier ignores the player's own team (33567, 33441-33447)
  and the static dummy does not fire. So the damage block and the 'Destroyed' path (barrier out of health) cannot show
  in this range. That part is NEEDS-ANOTHER-PLAYER.
- Mechanism tag: `self-buff-probe-blind` (the block part: `blocker-needs-opponent`).

### 4. Adapters
None is needed. The spawn operation places the barrier, and the barrier starts its own machine in its own begin-play
(33575, intact). The sound steps are what make the loop and the three one-shot sounds play
(`mod/restore-local-all-operation-sounds.js`, `restore-local-world-sounds.js`). The explosion-actor step does not
apply because no projectile is thrown.

### 5. Smallest recovery
NOTHING-NEEDED.

### 6. How an unattended run could show it
Walk Monark alone.
- Slot 0, at 0.3, 1.5 and 3 s after the key: read `ability.IceBlockSM.SpawnedActor`, which is the barrier.
  - On the barrier: `BarrierSM` current state (Starting, then Active), `HitMesh.GetCollisionEnabled()` (0, then 1),
    `HealthComponent.GetCurrentHealth()` (250) and `GetAttachParentActor()` (the body).
  - On the machine: `WidgetOp.Widget` (present).
  - On the ability: its `ActiveDuration` (the Blueprint value).
- Press the slot key a second time at 2.5 s. 'WindingDown_WithAnim' should follow, and the tags should go about 0.8 s
  later.
- Keep the sound-names table as it is.

---

## Secondary: Prepared Wall (`BP_PrepWall_Equipment_C`, `GA_PrepWall_C > JSGA_PreparedWall`)

### 1. The original (READ)
- `JSGA_PreparedWall` 1247-1267 starts `WallSM` (`UPreparedWallSM` 1168-1243) in 'WallTargeting' (1265). Its own
  defaults are 21 segments of 75 cm (1250-1251), a minimum floor distance of 149, 100 cm ahead of the player, a
  ground trace, and a pitch limit of 40.
- When the machine is activated (1188-1198) it applies `PreparedGameplayEffectClass` to the owner and remembers the
  other body as `OtherBodyShadow`.
- 'WallTargeting' (787-976):
  - Under IS_CLIENT for the local holder it predicts the spline along the view, with a preview spline actor, a preview
    end wall and minimap lines (836-846, 865-916, 917-960).
  - Fire, or the slot key if the item is offhand, sends `Server_SetWallSegmentLength` under IS_CLIENT. That is a
    script Server RPC with its body intact (1169-1172). It then commits and goes to 'CreateSpline' (801-818).
  - Alt fire goes to 'SpawnWallFromSpectre' if `bHasAltFire` (821-827).
  - The gameplay event `PreparedWall.ActivateOnSpectre` commits and goes to 'CreateSpline' (796-797, 828-836). That is
    the other body's form.
  - Inputs are suppressed before combat (795).
- 'CreateSpline' (999-1029) traces the real points and goes to 'SpawnWall'.
- 'SpawnWall' (1037-1076) spawns `WallSplineClass` with `bServerOnly` and `bNoOwnerActor` (1046-1048). On spawn it
  hands over the points and starts the wall's `WallSM` (1061-1064). Under IS_CLIENT it posts a voice line. When the
  1P montage ends it goes to 'Finishing', which ends the ability (1149-1153).
- 'SpawnWallFromSpectre' (1085-1124) sends the event to the other body's ability system (1112-1121).
- Wall `PreparedWall_Spline` 1368, a child of `JS_AR_WallSpline` 9931:
  - Its own defaults (1373-1383) are 5 wide, 400 high, a lifetime of 7 s, a 0.6 s collision wind-up, an initial life
    span of 10, and an extra cube for the end.
  - Its `UpdateSplinePoints` adds floor decals and moves `EndWall` to the last point (1395-1431).
  - Both halves of the wind-down hook tell the end wall (`Server_OnBeginWindingDown` 1479-1481,
    `Client_OnBeginWindingDown` 1483-1485).
- `EndWall` (`PreparedWall_EndWall` 751-786, a `UPROPERTY('BlueprintReadWrite','Replicated')` at 1492-1495) has no
  script setter, and `StartupEndWall(lifetime,height)` has no script caller (READ: its only mentions are 752, 770 and
  784).
- The base wall: `JS_AR_WallSpline`'s `UpdateSplinePoints` (9977-10075) builds, per segment, a box that blocks
  visibility and other traces and a distortion box with a post-process and overlap handlers.
  - `WallSplineSM` (9752-9905): 'WallActive' (9752-9781) runs a timer of `WallLifetime` and raises
    `WallCollisionEnableIndex`. 'WallWindDown' (9784-9831) plays `ARWallWindDownEvent` and calls
    `Client_OnBeginWindingDown` under IS_CLIENT (9790-9800), then destroys the actor after `WindDownLifetime`.
- What the player sees and hears: a preview line on the ground. On confirm, a shimmering wall rises along the ground
  ahead, about 16 m long and 4 m high, with a cross-wall at its far end and a minimap line. It blocks sight and stands
  7 s, then winds down with a sound.
- What the server did:
  - It held the authoritative spawn (`bServerOnly`). It set `EndWall` (replicated, no script setter). It called the
    Blueprint event `Server_OnBeginWindingDown`, which has no caller left in the bundle (READ; Ghostlink notes (b)).
  - INFERRED: it called `StartupEndWall`, or the wall's Blueprint did.

### 2. Here (MEASURED, slot 1)
- The slot key at 7354 ms. 'WallTargeting' at the 8305 ms read. Left press at 8454 ms.
- At 8510 ms `BP_Remnant_Back_Wall_C` and `PrepWall_Spline_C` appear (`overlaps`, both `ASpectreOverlapActor`) and
  `Ability.Cooldown.Remnant.PreparedWall` comes on. Commit counted 1.
- 9205 ms 'SpawnWall'. 9705 ms 'None', with the pistol in hand. Both actors are counted in every sample up to
  13705 ms, 5.2 s after the spawn.
- The cooldown tag goes at 18506 ms, during slot 2 (10 s).
- Dummy 78 -> 78, no tag on it. Charges 2 -> 2.
- The sound table has one `S_AR_Wall_WindDown`, asked for and played. Ghostlink's notes give it to Partition, whose
  lifetime is 5 s. This wall's wind-down, due about 7 s after 8510, falls in slot 2, and no second wind-down sound is
  in the table. Not established: whether this wall's wind-down was reached, or whether its Blueprint names another or
  an empty event. The table holds one silent one-shot named "None".

### 3. Where it stops
Nothing measured shows it stopping. The full path is reached: targeting, commit, spawn and the hand-over to `WallSM`.
The wall and its end wall exist. causeClass WORKS (the probe counts this slot).
- What it is for, blocking sight and shots of an opponent, needs an opponent. Tag `blocker-needs-opponent`.
- Things not established:
  - (a) Whether the segment boxes are switched. The switch is in `WallSplineSM.onInterpolate` (9849-9890) and needs
    `InterpolatedState`, as for Partition. Tag `authority-machine-interpolated-state`.
  - (b) What the Blueprint's `Server_OnBeginWindingDown` adds. It has no caller. For this class the end-wall part of
    it also runs through the client half (1483-1485, called at 9799). Tag `server-hook-uncalled`.
  - (c) The wind-down itself, see above.
  - (d) Alt fire, which hands the wall to the second body. The walk never pressed right, and `bHasAltFire` is a
    Blueprint default.
  - (e) Whether `EndWall` was assigned before `UpdateSplinePoints` ran. At 1430 it is used with no null test. The end
    wall exists, but its place was not read.

### 4. Adapters
None. The ability's spawn operation places the wall although it is `bServerOnly`: the actor appears (MEASURED). The
explosion-actor step is not involved because nothing is thrown. The overlap-sort guard of the v63 bridge is what keeps
this wall's overlap components from ending the game (MEASURED: v60 `barrier1` against v63 and later).

### 5. Smallest recovery
NOTHING-NEEDED for what is measured. The two conditional steps are the same as Partition's in Ghostlink's notes:
- If (a) shows a null `InterpolatedState`, run the game's own `onInterpolate` body with the machine as its own state
  under authority. Modelled on `getWallSplinePoints` 9900 and `Canonical()` 76089. SIBLING-IDIOM.
- For (b), call `Server_OnBeginWindingDown` next to 9799 in net mode 0. INFERRED. Shared with Partition, and
  harmless for this class's end wall only if the Blueprint does not double what the client half already does: not
  established.

### 6. How an unattended run could show it
Walk Monark alone and keep slot 1 open 12 s, which covers the 7 s lifetime and the wind-down.
- At 1, 3 and 8 s after the spawn, on the `PrepWall_Spline_C`, read:
  - `WallSM` current state, `WallCollisionEnableIndex` and `InterpolatedState` (null or not);
  - `DistortionCollisionComponents.length` and `BlockingCollisionComponents.length` (20 expected), and
    `GetCollisionEnabled()` of the first and last of each;
  - `bIsSplineWindingDown`;
  - `EndWall` (not null) and its location against `ExtraCube.K2_GetComponentLocation()`;
  - when the wall is destroyed.
- With only this kit walked, the sound table attributes `S_AR_Wall_WindDown` (or "None") to this wall.
- For (d), press right mouse during targeting. Read the second body's `GA_PrepWall_C` machine state and whether a
  second `PrepWall_Spline_C` appears.

---

## Tertiary: Siphon Wave (`BP_SiphonWave_Equipment_C`, `GA_SiphonWave_C > JSGA_SiphonWave`)

### 1. The original (READ)
- `JSGA_SiphonWave` 33309-33322 starts `SiphonWaveSM` (`USiphonWaveSM` 33281-33306) in 'Equipped' (33320). Base speed
  1600 (33315), left hand socket.
- Prediction group (33060-33106): a predicted arc with a spline actor and a cyan minimap line.
- 'Equipped' (33108-33124): Fire commits and goes to 'WaitingToSpawn' (33132-33136). Alt fire cancels.
- Firing group (33126-33150): montages. The anim notify 'SpawnWave' leads to 'SpawnWave'. When the 1P montage ends
  the ability ends.
- 'WaitingToSpawn' (33152-33163) stores the eye point and rotation.
- 'SpawnWave' (33164-33235) runs a spawn operation with `WaveActor` and the team at the stored point.
  `onActorSpawned` (33215-33231) posts a team voice line and calls `projectile.Shoot(...)` at BaseSpeed (33226). It
  does not set the wave's owner and does not turn on its overlap.
- Wave `JSGAP_SiphonArea_Overlap` 31699-31917, a `JS_BaseProjectile`:
  - Its defaults are HealAmount 40, DrainAmount 20, overheal on, ActiveTimer 1.56 and ShuttingDownTimer 0.25
    (31702-31707), with a box `ProjectileEffectOverlap` and a trail.
  - Its own `ReceiveBeginPlay` (31721-31748) sets the team on the vision component. Under IS_CLIENT it adds a minimap
    icon and line.
  - It has no `activateStateMachine` and does not bind the box.
- The wave's machine `SiphonActorSM` (31685-31697) has two states.
  - 'Active' (31487-31662): on entry a timer of ActiveTimer, then 'ShuttingDown' (31531-31535).
    - `OnComponentBeginOverlap(ProjectileEffectOverlap, OtherActor, ...)` (31572-31598) is a UFUNCTION (31656-31660).
      For each enemy pawn: it drains `min(DrainAmount, health-1)` through `EnemyEffect` stacks, after first removing
      the enemy's overheal stacks. On the first enemy it heals all of the owner's living bodies by 40 through
      `HealEffect` and `VisualHealEffect`, with overheal stacks beyond 100 (31600-31650). It plays
      `ProjectileHitAkEvent` to the owner (31594-31597).
    - On exit it plays the hit or missed sound under IS_SERVER (31536-31546).
    - `onFixedTick` (31548-31570) starts with `if (IS_CLIENT) return;`. Its body leaves ground marks, a
      `GeoOverlapActorClass` actor every 0.05 s through `LibSpectre.SpectreSpawnActor` (31561). The mark class is
      `JS_SiphonGeoOverlapActor` 31448-31484, with a 3 s life and a `Remnant_Siphon_Mark` loop.
    - `onConfigure` (31530-31532) binds nothing.
  - 'ShuttingDown' (31664-31683): after 0.25 s it exits and destroys the wave (31666-31667).
  - The heal reads `this.ownerActor.SiphonOwnerPlayerState` (31542, 31594, 31602-31603). That is a
    `UPROPERTY('BlueprintReadWrite')` with no setter in the wave's own chain.
- What the player sees and hears: an arc preview, then a wave of energy thrown from the left hand that flies about
  25 m (1600 x 1.56 s) and leaves glowing marks on the floor. An enemy it passes loses 20 health, and both of the
  player's bodies gain 40 (overheal above 100). Hit or miss sound to the player, a minimap icon and line.
- What the server did: it ran the wave's machine and its overlap. The dedicated server's client lines are absent;
  the code below is what is left.

### 2. Here (MEASURED, slot 2)
- The slot key at 14355 ms. 'Equipped' at 15306 ms. Left press at 15455 ms.
- At 15505 ms `GAP_SiphonWave_C` (chain `JSGAP_SiphonArea_Overlap` > `JS_BaseProjectile` > `AAbilityProjectile`) is
  first seen, role 3, owner the body. `Ability.Cooldown.Remnant.SiphonWave` comes on. Commit counted 1.
- 16205 ms 'None'. The state passed through WaitingToSpawn and SpawnWave between two samples.
- The wave is still there at every sample to 20702 ms, 5.2 s after the spawn:
  - `fuse` 0, `life` 0, exploded no, no event;
  - `drift-max` 104998 cm at 20202 ms (65 reads).
- The cooldown goes at 20506 ms (5 s). Dummy 78 -> 78, no tag on it, no change in the player's tags beyond the
  cooldown.
- No mark class appears.
- No sound of this wave is in the table: the hit, miss, shutdown and `Remnant_Siphon_Mark` sounds are all missing.

### 3. Where it stops
The ability's own part works: equip, commit, spawn and the shot. It stops at the wave. The wave's machine is never
started, so 'Active' is never entered.
- MEASURED symptom: the script's own end of the wave, ShuttingDown's destroy 1.81 s after the start (31531, 31667),
  never happens. The wave outlives that by more than 3 s with life span 0.
- READ cause: no line in the bundle starts `SiphonWaveActorSM`. Its only mentions are 31759-31760, the `IsActive` test
  at end-play, and 31784.
- causeClass SERVER-LINES-STRIPPED. Traces:
  - a machine with states that nobody starts;
  - a UFUNCTION overlap handler with the component's name as its first parameter, which nothing binds;
  - a field that is read three times and never written in the wave's chain;
  - the end-play test `if (this.SiphonWaveActorSM.IsActive())` (31759), which only makes sense if something started
    it.
- Siblings whose lines are still in the bundle:
  - Projectiles that start their own actor machine in their `ReceiveBeginPlay` after super:
    `JS_Scout_Flash_Projectile` 5355 and `GAP_Vanguard_Secondary` 22224. Also the trap's siblings 3980, 4905 and
    30703, and the barrier of this kit, 33575.
  - A state binding a component's begin-overlap in its onConfigure: `RevealBlade_Revealing` 30963
    (`this.addListener(this, this.ownerActor.RevealCollision.OnComponentBeginOverlap, ...)`). Also
    `IceBlock_Barrier_Active` 33433-33435.
  - The other spawner of this very class, `JS_SiphonArea_Device`'s 'Flashing' (`SiphonArea_Flashing.onActorSpawned`
    33805-33815). Its spawn callback sets `SiphonOwnerPlayerState = SpawnedActorData.GetSourcePlayerState()` (33809)
    and the end position, and turns the box on with `ProjectileEffectOverlap.SetCollisionEnabled(1)` (33812) before
    `Shoot`. The wave ability's callback (33215-33231) does only the voice line and `Shoot`. INFERRED: the owner and
    the collision lines of the wave's callback were server-only and stripped. `Recon_Sensor`'s ability likewise turns
    its wave's box on in its spawn callback (Recon.md, 30056-30065).
  - The device's own start is missing too (its `ReceiveBeginPlay` 33913 has none), but that device is not in this kit.
- The first state is 'Active' (READ: two states, and only Active leads to ShuttingDown, 31531).
- Mechanism tags: `state-machine-never-started` (start and binding, as for the trap) and
  `spawn-callback-owner-stripped` (owner and collision).
- Behind the start, two more gates:
  1. The marks: `onFixedTick` returns on `if (Entry_1.IS_CLIENT) return;` (31549-31551), and IS_CLIENT is true in
     standalone (7981-7983). The body is present and never reached. CLIENT-CODE-GATED. Tag
     `server-half-behind-if-client-return` (Momentum's Nano Sphere, 25770, and the Scout seeker, 5889).
  2. Display: the class has its own `ReceiveBeginPlay` and is not among the four that the bridge's display hook takes
     (tools/LocalProjectilePresentation.h 8-20). The drift of 1050 m is the same signature as every other unhooked
     class. The player would see the trail far from the real wave. Tag `projectile-display-unhooked`.
     - It does not block the hit. INFERRED from Recon: the Pulsefinder wave, also unhooked with about 832 m drift,
       still overlapped the dummy and tagged it 200 ms after its spawn (Recon.md slot 1). So collision follows the
       actor and not the drawn copy.
- Not established:
  - whether `GAP_SiphonWave_C`'s box is enabled by default (its Blueprint);
  - which `EnemyEffect`, `HealEffect` and `OverhealEffect` it names, and their tags;
  - what the Blueprint `GA_SiphonWave_C` sets for `WaveActor` beyond the class seen.

### 4. Adapters
None of the build's adapters covers this.
- The explosion-actor step (`mod/restore-local-explosion-actors.js` 14-22) acts on a projectile's explosion that names
  an `ExplosionActorClass`. This wave never explodes: it has no `OnExplode` and ends by its own machine's destroy
  (31667). It names no effect actor (MEASURED: `effect` none, `factory-class` false).
- The mark spawn would go through `LibSpectre.SpectreSpawnActor`, the function the bridge's overlap guard wraps
  (placed-and-targeted.md 4.1).
- The sound steps would make the hit and miss sounds play once the state runs: the to-viewer wrapper in
  `mod/restore-local-more-sounds.js` 146, and IS_SERVER for the exit sound.
- No adapter in the build starts actor machines. `mod/candidate/trap-state-machine.js` (a candidate, not in the
  build) is the shape for one.

### 5. Smallest recovery
Label SIBLING-IDIOM for the first three parts, GAME-OWN-SWITCH for the fourth.
1. Once per `JSGAP_SiphonArea_Overlap` after its own begin-play, call the game's own
   `SiphonWaveActorSM.activateStateMachine('Active')`. Modelled on 5355 and 22224, with the trap candidate as carrier.
2. In Active's configure, bind its own `OnComponentBeginOverlap` to `ownerActor.ProjectileEffectOverlap.
   OnComponentBeginOverlap` with the state's own `addListener`. Modelled on 30963; removal by the state's own cleanup
   (trap.md 1b).
3. When the wave ability's spawn finishes, set `SiphonOwnerPlayerState` to the owner's player state and turn the box
   on. These are the two lines the device sibling still carries for this same class (33809, 33812). Without the owner,
   the first hit throws at 31603.
4. For the floor marks, answer IS_CLIENT false for the duration of that one `onFixedTick`. This is the game's own
   module flag, as Momentum's notes propose for 25770.

The display drift is shared with every unhooked class and belongs to the bridge's hook. It is not part of this item's
recovery. Nothing here invents a value: heal, drain, timers and effects stay the item's own.

### 6. How an unattended run could show it
Same walk, standing 3.5 m from the dummy and facing it.
- For the wave, read at 0.1, 0.5, 1.0 and 2.0 s after first sight:
  - `SiphonWaveActorSM.IsActive()` and `GetCurrentStateName()` (Active, then ShuttingDown);
  - `ProjectileEffectOverlap.GetCollisionEnabled()`;
  - `SiphonOwnerPlayerState` (not null);
  - the time of its `OnDestroyed` (about 1.8 s expected).
- On the dummy: health, which should fall by 20 within 0.3 s; `AbilitySystemComponent.GetGameplayEffectCount(wave.
  EnemyEffect)`; and its `tag-changes`.
- On each of the player's two avatar states: the `OverhealEffect` count (health is 100 under `Cheat.UnlimitedHealth`,
  so the heal turns into overheal stacks).
- New classes: the mark class, several within 1.5 s, each gone after 3 s, with the `Remnant_Siphon_Mark` loop.
- The sound table: the wave's hit event.

---

## Not established
- The Blueprint values: `GA_Forcefield_C`'s ActiveDuration (measured about 4.0 to 4.35 s), `GA_PrepWall_C`'s
  `bHasAltFire`, `GAP_SiphonWave_C`'s box default and its three effect classes.
- Whether the Prepared Wall reached its wind-down, and what its Blueprint's `Server_OnBeginWindingDown` and
  `StartupEndWall` do, and who calls the latter.
- Whether `WallSplineSM.InterpolatedState` is filled under authority here (shared with Partition).
- Whether the Forcefield's progress widget is shown. It was not read.
- Which of the two positions behind the Siphon wave's drift is the drawn one. Measured siblings say collision is at
  the actor's.
- Whether the native `ASpectreOverlapActor` applies anything to a pawn inside the Prepared Wall's distortion box.

## Second reading

Second reader, November 29, 2026, file-only. I re-read the bundle lines named below, the recording
`logs/feel-names1-kit-names-Sponsor_Remnant.json` (slots, steps, samples, tag changes, projectiles) and the names1 sound
table. I did not re-check the other seven runs, Recon's Pulsefinder measurement, or the image.

### Forcefield: PARTLY confirmed
- Confirmed (MEASURED): the steps are slot key 353, left 1454 (during Applying; harmless, because BlockFire.Weapon is
  on); tags on at 409, cue off at 1709, the rest off at 5405; Active 2204-4205, WindingDown 4705-5205, None 5705.
  Shield_Up, Shield_Down, Dissolve and the loop `Remnant_Forcefield` were each asked for once and played once.
- Confirmed (READ 32019-32026, 32054-32055): the ActiveDuration timer starts when the PreWindDown group is entered,
  and 'Applying' is already in that group. So the timer starts at about 409 ms. WindingDown came by 4705 ms. INFERRED:
  the Blueprint value is at most about 4.3 s, against the script's 4.7 (32411).
- Refuted in part: "no server-only line in this chain". Two traces of stripped lines are in the barrier:
  - The timer callback of `IceBlock_Barrier_ShuttingDown` is empty (READ 33478-33479): `configureTimer(this, () => { })`.
    No line in the script destroys the barrier.
  - `JS_IceBlock_Barrier.MulticastOnBeginWindingDown` (33577-33578, which calls `OnBeginWindingDown`) has no caller.
    Its only other mention is its decorator, 33687.
  - INFERRED: the server destroyed the barrier when that timer ran out, and multicast the wind-down. Neither is measured.
    The probe lists the barrier once, under `others`, and gives no time at which it was destroyed. Not established:
    whether `BP_Forcefield_Barrier_C` outlives the ability here, and whether the spawn operation's own clean-up
    removes it.
- The verdict WORKS-PROBE-BLIND stands for what the player sees. The barrier's end needs one more reading: when
  `BP_Forcefield_Barrier_C` is destroyed, if it ever is.

### Prepared Wall: PARTLY confirmed
- Confirmed (MEASURED): slot key 7354, left 8454. Both actors appear at 8510 and are in every sample to 13705.
  Cooldown off at 18506. The dummy stays at 78.
- Not a measurement of the wall's end: slot 2's `overlaps` 0 means no *new* overlap actor in that slot
  (`mod/probe/kit-abilities.js` 517-520 keeps the list per slot). It does not mean the wall was gone.
- Correction to point (b): `Server_OnBeginWindingDown` is not only a Blueprint event. `PreparedWall_Spline` overrides
  it in script (READ 1479-1481) with the same body as the client half (1483-1485): `this.EndWall.OnBeginWindingDown()`.
  The base bodies are empty (10097-10100). So the conditional recovery "call `Server_OnBeginWindingDown` next to 9799
  in net mode 0" would call `EndWall.OnBeginWindingDown` twice for this class (READ). Any Blueprint extension on top of
  that is still not established. That step should not be taken for this class unless a reading shows something the
  client half does not already do.
- Also READ: `InitialLifeSpan = 10` (1383). The engine ends the wall 10 s after spawn even if the wind-down never comes.
  So "wall present at 13705" cannot tell whether the 7 s machine ran or not.
- The walk's inputs are what the item needs: the slot key, then fire, commits (801-818). Alt fire was never pressed.

### Siphon Wave: CONFIRMED in substance, with corrections to the citations and to the order of the recovery
- Confirmed (READ): `SiphonWaveActorSM` is mentioned only at 31759-31760 (the end-play IsActive test), 31785 and 31917
  (declarations). Nothing starts it. `SiphonOwnerPlayerState` is written only at 33809, in the device's spawn
  callback. The wave ability's `onActorSpawned` (33215-33231) does the voice line and `Shoot` only. 'Active'
  `onConfigure` (31530-31532) only configures the timer.
- Confirmed (MEASURED): left 15455. The wave is first seen at 15505, role 3, fuse 0, life 0, not exploded, effect
  none. Drift-max 104998 cm at 20202 (65 reads). One projectile in every sample to 20702. Dummy 78 throughout, heal
  false. None of the wave's sounds is in the table.
- Citation corrections (READ):
  - `RevealBlade_Revealing` binds its collision in `onEnterState` (30962-30963), not in `onConfigure`. trap.md infers
    that onConfigure runs on each entry, so either place works as the idiom. But the citation is wrong.
  - `IceBlock_Barrier_Active` 33433-33435 binds health-component delegates, not a component overlap. It is not a
    sibling for part 2.
  - A closer sibling for part 2, missed: `JS_Recon_ChargeFlash_Projectile` (28406-28436). It is the same
    `JS_BaseProjectile` base, with the same box named 'Box' bound as `ProjectileEffectOverlap`, and the same handler
    signature `OnComponentBeginOverlap(ProjectileEffectOverlap, ...)` (28423). It binds in its own `ReceiveBeginPlay`
    with `this.ProjectileEffectOverlap.OnComponentBeginOverlap.Add(this, this.OnComponentBeginOverlap)` (28436).
  - `JS_Recon_Sensor_Projectile` turns its box off in its own begin-play (`WaveOverlap.SetCollisionEnabled(0)`, 28655)
    and binds it there too (28656). In the Siphon wave the handler sits on the state, so the state's `addListener`
    (25699, 30963) is still the right carrier.
- Missed, and it matters for the order of the recovery:
  - `SiphonActor_Active.onExitState` (31536-31546) reads `ownerPlayerState.PawnPrivate` with no null test whenever
    IS_SERVER is true (it is in standalone) and the miss or hit event is set.
  - So parts 1 and 3 must go together: started without the owner, the wave throws at its own exit (about 31543) even
    when it hits nobody, not only on the first hit (31603).
  - The device sibling sets the owner first and then turns the box on (33809 before 33812). The recovery should keep
    that order: owner, then box, so that no overlap can reach the handler before the owner is set.
  - Whether part 1 (the start in begin-play) comes before part 3 (the owner, in the spawn callback) under a non-deferred
    spawn is not established. With the box off until part 3, the order is harmless, but only if the Blueprint default
    of the box is off, and that default is not established.
- The `IS_CLIENT` return in `onFixedTick` (31549-31551) is confirmed. The drift gate is confirmed only as far as
  `tools/LocalProjectilePresentation.h`: builds other than 61 hook four names, and this class is not one of them. That
  the drift does not block the hit is the first reader's inference from Recon. UNVERIFIABLE here.

### Other things missed
- `Siphon` in FIRST-PRINCIPLES.md 224 and 265 is `JSGA_Siphon` (32563-33008, fed by `PlayerDamaged.Attacker`,
  32664). It is a different item, not in this kit's granted list. The Siphon Wave does not depend on those events.
  Nobody should conflate the two.
- The kit's slot count "1/3" is the probe's. By what the player sees, Forcefield and Prepared Wall work and the Siphon
  Wave does not. The barrier's and the wall's ends are both unmeasured (see above).
