# Umbra (Sponsor_Recon): the three items, where each stops, and why

Written offline on November 29, 2026. File-only research: nothing was run. Labels: READ (file:line), MEASURED
(recording or log), INFERRED (from what). "Bundle" is
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Recording: `logs/feel-names1-kit-names-Sponsor_Recon.json`
(the same walk in wide1, wide2, v63all, death65, death65b, sound65, kits1 and listen1 gives the same numbers; checked
for slots 0 and 1). Fact sheet: `tools/pending/kits/walk-facts.txt` 33-39.

Slot names are crossed in this kit (MEASURED, walk-facts 37-39): the PrimaryEquipment slot holds
`BP_Recon_Enhanced_Secondary_Reveal_Equipment_C` (Recon Wing), the SecondaryEquipment slot holds
`BP_Primary_Recon_HeartbeatSensor_Equipment_C` (Pulsefinder), the TertiaryEquipment slot
`BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C` (Glare Burst). Below, "Primary" etc. are the slots.

Mechanism tags used: `projectile-display-init-unhooked`, `selector-needs-ping-from-other-body`,
`server-ping-spawn-native`, `machine-start-in-server-branch`, `payload-transform-unknown`.

---

## Primary: Recon Wing (`BP_Recon_Enhanced_Secondary_Reveal_Equipment_C`)

### 1. The original (READ)
- The item carries a selector, `JSGA_Recon_Sensor_Selector` (bundle 29040, abstract, `AutoActivateOnGrant` 29052),
  with two possible abilities, `FoundPingAbility` and `NoPingFoundAbility` (`GetPossibleAbilityList` 29054-29056).
  Its machine `PingSweepCastStateMachine` (29011) starts in `FindPingState` (28903 `bIsInitialState`) and on every
  fixed tick (`triggerCheck` 28913-28991): only for the active body (28918), it looks at every `JS_Recon_Sensor_Ping`
  (28926), skips pings whose `Instigator` is this body (28930) or is not a pawn of the same team (28933-28938),
  keeps the one nearest the view line within `MaxDistanceFromCenter` 200 cm (28943-28951, 29047), stores its
  ground point as `PayloadTransform` (28976-28979, ground trace 29000-29008), and tells the item
  `SetCalledToAction` / `SetSelectorAbilityActive(found)` (28983-28984). Which of the two abilities runs is chosen
  natively: `LockActivationStatus` 29057 and `ConsumeSelection` 29135 have no script caller (READ, whole bundle).
- No ping: thrown form `JSGA_Recon_Reveal` 29335. `K2_ActivateAbility` 29383-29393 starts `ThrowProjectileSM` at
  'Equipping'; velocity 4500 (29341). Projectile class family `JS_Recon_Reveal_Projectile` 28572 (empty) <
  `JS_DaggerProjectile` 67941 (gravity scale 2, air friction 2, own `ReceiveBeginPlay` 67954). The explosion is
  native; the device comes from the projectile's `ExplosionActorClass` (MEASURED: the recording names it
  `BP_Recon_Secondary_Reveal_Standard_C`), which the dedicated server spawned (stripped `SpawnExplosionActor`
  67805, per `mod/restore-local-explosion-actors.js` 14-20).
- Ping found: placed form `JSGA_Recon_Reveal_Enhanced` 29702, spawn-at-location machine (10526-10660) placing the
  device at the ping's ground point (`PayloadTransform`, 10547-10549).
- The device `JS_Recon_Reveal` 31049 starts its own machine in `ReceiveBeginPlay` (31097, no role test):
  ChargingUp (`RevealDelayToReveal` 1.2 s, 31078; charge-up loop `RevealChargeUpEventName` 30902; collision off)
  -> Revealing (30942-30980: collision on, `RevealScan` turns on the reveal VFX and a minimap zone icon 31103-31117,
  the sphere grows along `RevealScaleCurve` to `RevealRadius` 700 cm 31080; activation sound `RevealActivateAK`,
  loop `RevealGrowStartEventName`; each enemy pawn overlapping gets `RevealEffect` 30970, and the thrower hears
  `RevealDetectedPlayerAK` by `playSoundToViewer` 30978) -> after `RevealTimeDuration` 1.0 s ShuttingDown
  (`SetLifeSpan(2)`, 30986-30990). Shooting it (1 health, `ShotCollision`) ends it (30884-30888).

### 2. Here (MEASURED, slot 0)
- Slot key at 354 ms, left at 1454. `GetPrimaryAbilityInstance()` of the item is null (the probe's "ability none",
  `mod/probe/kit-abilities.js` 241), so no ability, state or commit is visible. Charges 2 throughout (range rule).
- A projectile `GAP_Recon_Secondary_Reveal_ts_C` (chain `JS_Recon_Reveal_Projectile` > `JS_DaggerProjectile` >
  `JS_BaseProjectile`) is first seen at 1705 ms, 251 ms after left: the thrown form ran (INFERRED: no ping
  existed, slot 0 is walked before Pulsefinder). Tags `Ability.Status.PreventVaultAnimation` on self 1705-2108.
- It explodes by its event at 1715 ms, 10 ms after first sight, with an all-zero hit (`where` 0,0,0, `hit-actor`
  null, `zero-hit` true); destroyed at 1813. Same in all nine recordings (explosion 3 to 16 ms after first sight).
- The explosion-actor step spawned `BP_Recon_Secondary_Reveal_Standard_C` (`made`, chain `ASpectreStatefulActor`)
  at the projectile's own location, because the hit was zero: (17985, -23689, -28248). In the eight other
  recordings: X 17146 to 18657, Y -21207 to -25772, Z -26557 to -28457. The range's grenades in the same runs
  land at about (-1082, -8765, 2) (`recent`), so the device is about 370 m from the dummy and 280 m below it.
- The device's own machine runs: in names1 `S_Recon_Reveal_Activate` was played once and the loop `Recon_Reveal`
  asked for once (silent) (`logs/hands-off-names1.txt` 162). Those are the Revealing state's two sounds (READ
  30962-30963), so the device reached Revealing. It is gone within the slot (fact sheet "destroyed"), consistent
  with 1.2 + 1.0 + 2 s (INFERRED).
- Dummy: no tag change, health 87 -> 87.

### 3. Where it stops
At the projectile's place. Everything of the game's own runs (the throw, the explosion, the stand-in device spawn,
the device's machine and sounds), but the dagger is somewhere else than where it was thrown: it explodes within
one or two frames with no hit at a point 370 m away, and the device reveals an empty sphere there.
- MEASURED: the place is garbage (`at-point` above is `K2_GetActorLocation()` of the projectile,
  `mod/restore-local-explosion-actors.js` 161).
- READ: the bridge's projectile display initialization is put on four script `ReceiveBeginPlay` functions by name
  in every build but v61 (`tools/LocalProjectilePresentation.h` 182-183: `JS_RedeployThrow_Projectile`,
  `JS_GrenadeProjectile`, `JS_Soldier_FlashProjectile`, `JS_Soldier_SplinterSubProjectile`). `JS_DaggerProjectile`
  has its own `ReceiveBeginPlay` (67954), so its projectiles do not pass through a hooked function object
  (tools/pending/abilities2/projectiles.md section 4).
- Sibling evidence, MEASURED: before the hook, Pinnacle's flash exploded at (61577, 3222, -65502) with a zero normal
  (`logs/pinnacle-flash-v45c.txt`); with the hook it explodes at the range (projectiles.md 7, v47a).
- INFERRED, not established: that the 10 ms explosion with a zero hit is a consequence of the same garbage place
  (for example the native kill-height or a sweep to the garbage point). The native explode path was not read.
- Cause class: not established in the strict sense (the link from the unhooked display path to the early
  explosion is inferred); the garbage place itself is measured and its sibling cause measured.
- Second, independent condition for the placed form: a ping by a team pawn other than the active body
  (28930-28938). The player's other body is such a pawn (INFERRED from 28918, 28930: only identity with the active
  body is excluded). Pings come from Pulsefinder's wave (see Secondary), whose ping spawn is itself not established.

### 4. Adapter coverage
The explosion-actor step does cover this projectile (MEASURED: `handled`, `made`). Its zero-hit rule (use the
projectile's own location, modelled on bundle 68165-68167) is right; what it is given is wrong. No adapter covers
the projectile's display path; the bridge covers four classes.

### 5. Smallest recovery
Put the bridge's existing projectile display initialization on `JS_DaggerProjectile`'s `ReceiveBeginPlay` as well:
one more class name in the v60 selector list, nothing else. Modelled on the four classes it serves since v47/v60
(measured fix for the grenades and Pinnacle's flash). Label SIBLING-IDIOM. The dagger is the local pawn's own
projectile (MEASURED owner `BP_Spectre_Pawn_FT_C`), so the hook's admission test (182-200) admits it. Note:
the v61 build that widened this hook to all eighteen classes also switched the overlap tables and ended the game;
which half did it is not established (FIRST-PRINCIPLES.md, run ver61), so this one class should be added alone,
behind its own switch. The same change covers Ryker's Wave Scan (same family). If the dagger still explodes at
once with a zero hit after that, the cause is not established and the next read is the native explode path.
The placed form needs no recovery of its own beyond a ping (Secondary).

### 6. Unattended test
Walk Umbra as now, with the dagger class hooked. Read in the slot-0 recording: `projectiles[0]` `exploded-at`
minus `at` (expect hundreds of ms, not 10), `where` non-zero and `hit-actor`; the explosion candidate's
`recent[...]` for `GAP_Recon_Secondary_Reveal_ts` `at-point` within a few metres of the dummy and `zero-hit`
absent; `tag-changes` on the dummy gaining the reveal effect's tag (name not known from the script: any tag that
comes on the dummy 1.2 to 2.2 s after the explosion); the sound-names report with `S_Recon_Reveal_Activate`. The
probe should also record the device's location and its `ActorSM` current state once a second (it records neither).
For the placed form: body B uses Pulsefinder on the dummy, swap to body A, press Recon Wing; read whether a
projectile appears (thrown form) or `BP_Recon_Secondary_Reveal_*` appears with no projectile (placed form), and
the count of `JS_Recon_Sensor_Ping` actors before the press.

---

## Secondary: Pulsefinder (`BP_Primary_Recon_HeartbeatSensor_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Primary_Recon_Sensor_ts_C` > `JSGA_Recon_Sensor` 30114 (`SensorDuration` 30 s, cancel lock 2 s,
  first wave after 0.4 s then every 2 s, active loop `Recon_HeartbeatSensorActive`, 30117-30126, offhand:
  `bHasActivatedPeriod`). Started by the base `K2_ActivateAbility` (77277-77292).
- `SensorActiveGroup` 29793: `commitAbility()` 29833, duration and cancel timers, a guide cone actor
  (`SensorConeActor`) attached to the pawn with a 30 s life (29945-29953), a slow effect on self, a progress widget
  "PULSING", the looping sound, a minimap wedge. Pressing the slot key again after 2 s cancels (29894-29897).
- `SensorIdleState` 29995: on the local state holder starts the wave timer (30007-30009) and plays the charge-up
  `AKEventChargeUpProjectile` to the team (30010). `SpawnSensorProjectileState` 30016: spawn op with
  `ProjectileClassToUse` at eye height, yaw only; on spawn turns the wave's overlap on and shoots it forward at
  1800 (30056-30065).
- Wave `JS_Recon_Sensor_Projectile` 28602 (1 s life, 1550 long, 100 to 1000 wide): an enemy pawn inside the 2D cone
  (28691-28699) gets `DetectionEffect` and `VisualizeEffect` (28636-28637), and a ping actor is spawned at its
  waist + 45 cm by `LibSpectreGameplay.SpawnActorFromClassOnServer` (28638-28639), then `SpawnedPing.setTeam(...)`
  with no null test (28640). The ping `JS_Recon_Sensor_Ping` 31311 shows an indicator and a minimap icon; it is
  what Recon Wing's and (INFERRED) Glare Burst's selector look for.

### 2. Here (MEASURED, slot 1)
- Slot key 7355; `Ability.Status.BlockSprint` on self at 7409; commit counted 1; the machine `SensorIdle` running in
  every sample. Waves at 7809, 9809, 11809, 13809 (0.4 s after activation, then every 2 s, as authored).
- At 8009 the dummy gains `Ability.Status.Effect.Negative.Detected`, `GameplayCue.Ability.Recon.Detected` and their
  parents; `GC_Recon_Detected_C` appears. The tags go at 16610 (slot 2). New classes also
  `BP_Primary_Recon_HeartbeatSensor_Cone_C` x1 and `BP_Recon_Primary_MapMesh_C` x4.
- Sounds: the loop `Recon_HeartbeatSensorActive` plays (`logs/hands-off-names1.txt` 162). `playSoundToTeam` was
  called 5 times and refused as "no-sound" (167; `mod/restore-local-more-sounds.js` 165): the only caller in the
  bundle is 30010 (tools/pending/presentation/more-sounds-notes.md 30), so the charge-up sound is null in this
  ability's data (INFERRED: authored empty; nothing missing).
- Each wave's actor location and movement position differ by about 832 m (`drift-max` 83255 to 83266 cm).
- Dummy health 87 -> 78, armour 33 -> 16 between 8305 and 9209: after the left press at 8455 with the pistol
  equipped (the sensor is offhand). INFERRED: the pistol's shot, not the sensor; the fact sheet's "dummy lost
  health" for this slot is the pistol.

### 3. Where it stops
It does not stop: the item does what its script says to the dummy (WORKS). Two things short of the original:
- The wave is drawn about 830 m from where it is simulated: the same unhooked display path as the dagger (READ
  `JS_Recon_Sensor_Projectile.ReceiveBeginPlay` 28651, not among the four names). The player does not see the wave
  sweep (INFERRED from the drift).
- The ping: no new actor class that could be a ping appears (MEASURED: the classes above; `MapMesh` x4 does not
  follow the wave count, which is 3 at the last sample, so INFERRED it is not the ping). INFERRED: the native "on
  server" spawn returned null in standalone (28640 would then throw inside the overlap handler, after the two
  effects were applied, which matches what is seen). Not established: the native function was not read and the
  game's script exceptions are not logged anywhere this project keeps. Tag `server-ping-spawn-native`.

### 4. Adapter coverage
None needed for the effect. The ping spawn is not covered by any adapter; the display path is the bridge's.

### 5. Smallest recovery
For the effect: nothing. For the wave's display: the same one-class addition to the display hook
(`JS_Recon_Sensor_Projectile`), SIBLING-IDIOM. For the ping: first establish what
`SpawnActorFromClassOnServer` returns here (a probe reading the count of `JS_Recon_Sensor_Ping` and catching the
exception at 28640). If it returns null, the smallest stand-in is to answer that one native call with the game's
own local spawn `LibSpectreGameplay.SpawnActorFromClass(GWorld, class, transform)` (used by the script itself at
10606, 10618, 40845). That call takes no owner or instigator, and the ping's `Instigator` is exactly what the
selector reads (28930-28934), so the stand-in would have to carry them; a sibling that spawns with an owner and an
instigator is not in the script other than the "on server" call itself (18758 spray, 28639). INFERRED (the
server-only half is native and its exact behaviour is not in the client); waits for the measurement.

### 6. Unattended test
The walk as now already shows it: slot 1 `tag-changes` with `side` "dummy" gaining
`Ability.Status.Effect.Negative.Detected`, `new-classes` with `GC_Recon_Detected_C`. Add: the count of
`JS_Recon_Sensor_Ping` actors at every sample (expected one per wave that touched the dummy), `drift-max` under
100 cm once the class is hooked, and, so that health loss is not misread, a variant that does not press left for
an offhand item.

---

## Tertiary: Glare Burst (`BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C`)

### 1. The original (READ)
- Ability `JSGA_Recon_ChargeFlash` 28816 (constructor only: `PayloadTransform` identity, wait for the montage end)
  on the spawn-at-location machine (10526-10660): `PlacementState` -> on the montage's anim event `SpawnState`
  (spawn op, `bNoOwnerActor`, origin and direction from `PayloadTransform`) -> `commitAbility()` -> wind-down ->
  end (10600-10633). `PayloadTransform` is written only by the selector (28979, 29137).
- Drone `JS_Recon_ChargeFlash` 30365: in `ReceiveBeginPlay` 30405-30428 the client half makes the minimap
  corridor icon and the stencil (30407-30424); the else branch, i.e. the server, starts the machine:
  `this.ActorSM.activateStateMachine('ChargingUp')` (30426). ChargingUp (`ChargeUpTime` 1.25 s, place sound
  `FlashPlaceAK`, loop 'Recon_ChargeFlash', 30264-30276) -> Flashing (30278-30305: launch sound `FlashLaunchAK`,
  spawn op fires `SpawnedFlashProjectile` 7.5 cm in front of the drone along its facing and shoots it) ->
  FlyingOff after `FlyOffTime - ChargeUpTime` (1.25 s; `OnBeginFlyingOff`, life 1.75 s). Fly loop
  'Recon_ChargeFlash_Fly' in the active group (30245); shot down -> ShuttingDown.
- Flash wave `JS_Recon_ChargeFlash_Projectile` 28406: a box overlap; a player pawn it touches gets `FlashEffect`
  when the wave has authority (28423-28430). A minimap wave icon (28434-28443).
- A second actor, `JS_Recon_ChargeFlash_Strike` 30670 (loop 'Recon_ChargeFlash_Enhanced'), starts its own machine
  unconditionally (30703): Deploying (`BlindDelay` 1 s) -> Explode (`ApplyBlind` 30717: `FlashEffect` on every
  overlapping player pawn under `HasAuthority()`). INFERRED: the enhanced form, placed at a ping by the selector
  (which ability spawns it is Blueprint data).

### 2. Here (MEASURED, slot 2)
- Slot key 14355; `PreventVaultAnimation` on self at 14609 (before the left press at 15455, so the ability started
  on the key alone, as a spawn-at-location machine does: INFERRED) until 16610; Pulsefinder's `BlockSprint` went
  at 14609 (the sensor ended when this ability started).
- `GetPrimaryAbilityInstance()` null again ("ability none"): which ability ran is not visible.
- `BP_Recon_Tertiary_ChargeFlash_C` appears (x1, first seen in the 16206 sample). No projectile at all in the
  slot (`projectiles` []), no tag on the dummy, health 78 -> 78.
- Sounds: none of the drone's: no 'Recon_ChargeFlash' or 'Recon_ChargeFlash_Fly' loop and no ChargeFlash one-shot
  in the names1 lists (`logs/hands-off-names1.txt` 162), although the walk asked for 25 kinds of one-shot.

### 3. Where it stops
At the drone's `ReceiveBeginPlay` (bundle 30405-30428). In standalone `IS_CLIENT` is true (7982: net mode 0), so
the client branch runs and the else branch with the only start of the machine (30426) never does. The drone then
sits with no state: no charge-up, no flash wave, no fly-off, never destroyed (INFERRED; it has no life span until
FlyingOff). MEASURED consequences: no wave projectile, none of its sounds. Cause class CLIENT-CODE-GATED: the
server's line is in the client, behind a net-mode test. Tag `machine-start-in-server-branch` (siblings of the
same shape: tools/pending/abilities2/projectiles.md 3, Siphon Wave 31550, Nano Sphere 25770).
Second, not established: where the drone was put. With no ping, `PayloadTransform` is the identity unless native
code writes it (READ: only the selector writes it, 28979, 29137, and only when a ping is found), which would put
the drone at the world origin facing +X. The probe does not record the drone's location. Tag
`payload-transform-unknown`.
After the start, the next likely stop: the flash wave is spawned by the drone (device owner), has its own
`ReceiveBeginPlay` (28433) and is refused by the display hook's owner test (LocalProjectilePresentation.h 192-200),
so it may be drawn at a garbage place; whether its overlap still reaches the dummy is not established (Pulsefinder's
unhooked wave did reach the dummy).

### 4. Adapter coverage
None. It is not an explosion actor (no projectile precedes it) and the trap's machine candidate
(`mod/candidate/trap-state-machine.js`, not in the build) serves only the trap's class.

### 5. Smallest recovery
After a `JS_Recon_ChargeFlash` actor's begin-play in standalone, run the game's own else-branch line once:
`ActorSM.activateStateMachine('ChargingUp')` (30426). Nothing is reconstructed: the line, its state name and its
place (end of `ReceiveBeginPlay`) are the script's; the client half keeps running as now, as on a listen server.
Modelled on the trap candidate's way of starting a machine after begin-play, with the difference that here the
call is read, not inferred. Label GAME-OWN-SWITCH. Before relying on it, establish where the drone stands (see 3);
if it stands at the world origin, the missing piece is the native `PayloadTransform` choice for the no-ping form,
which is not recoverable from the script (Blueprint and native data). The flash wave's display may then need the
display hook to admit device-owned projectiles whose instigator is the local pawn (the v61 rule, 52-63).

### 6. Unattended test
With the start in place, walk slot 2 and read: the drone's location against the player's and the dummy's (to be
added to the probe), its `ActorSM` state once a second (expect ChargingUp, Flashing about 1.25 s later, FlyingOff,
then destroyed about 1.75 s after); a `JS_Recon_ChargeFlash_Projectile` in `projectiles` about 1.25 s after the
drone appears, with its `drift-max`; `tag-changes` on the dummy (the flash's effect: Pinnacle's flash gives
`Effect.Flashed`, so expect a flashed tag, name to be read); the sound-names report gaining 'Recon_ChargeFlash'
and 'Recon_ChargeFlash_Fly' loops and the place and launch one-shots.

---

## Not established (in order of what it blocks)
1. Where Glare Burst's drone is placed without a ping (identity `PayloadTransform`, or native fills it).
2. Why the Recon Wing dagger explodes 10 ms after spawn with a zero hit; whether hooking its class fixes that.
3. Whether `SpawnActorFromClassOnServer` gives a ping in standalone (28639); this decides both enhanced forms.
4. Which ability classes the two selector items actually run (the probe sees no primary ability instance).
5. The reveal effect's tag name and the flash effect's tag name (Blueprint data).
6. Whether the unhooked flash wave's overlap would reach the dummy.
7. The reveal's loop `Recon_Reveal` comes back silent (a name the loop table does not answer; FIRST-PRINCIPLES.md,
   run names1); whether that is the original's own gap is not known.

## Second reading

Second reader, file-only, 2026-11-29. Sources re-read: walk-facts.txt 33-39, logs/feel-names1-kit-names-Sponsor_Recon.json
(slots, projectiles, samples, tag changes), logs/feel-names1-kit-names-Sponsor_*.json (every projectile's chain, drift,
explosion time and place), logs/feel-names1-kit-names-Sponsor_Kit8.json (explosion-actor `at-point`), bundle 7979-7983,
28620-28664, 29335-29384, 28960-28991, 29135-29141, 30226-30330, 30405-30428, 36543-36600, 67942-67969, 75095-75141,
tools/LocalProjectilePresentation.h 1-40, 178-215, mod/probe/kit-abilities.js 60-66, 361-370.

### Primary, Recon Wing: the cause is REFUTED as stated; the recovery is not carried
- CONFIRMED (MEASURED): the dagger explodes 10 ms after first sight, `where` 0,0,0, `hit-actor` null, `drift-max` 0 over 2
  reads; the device is made at (17985, -23689, -28248) (Kit8 json, `at-point`, 9 identical entries in that cumulative
  report); the range's grenades land at (-1082, -8765, 2); distance about 372 m (computed).
- Against the cause (MEASURED, names1 json for Lookout): `GAP_Lookout_Primary_PulseScan_Device_C` > `JS_PulseScanner_Projectile`
  > `JS_DaggerProjectile` is the same dagger family, is NOT hooked either (its own `ReceiveBeginPlay` at bundle 36549 calls
  `super`, i.e. the dagger's 67954; not among the four names, LocalProjectilePresentation.h 183), and yet it explodes
  108 ms after first sight with a real hit at (-921, -8551, 89), at the range. So "unhooked dagger begin-play gives a
  garbage place" does not hold for the family.
- Also against it (MEASURED): every unhooked projectile in the walk shows a large drift (sensor waves 83255-83266 cm,
  PulseScan 56805, ProxMine 88065, Siphon 104998, Vanguard moving 104647); the Recon dagger shows drift 0, like the
  hooked grenades. Whatever moves the Recon dagger moves actor and movement state together, a different symptom from
  the display fault. And the hook does not move actors at all: its own header says "No actor transforms, projectile
  velocities or collision results are supplied" (LocalProjectilePresentation.h 2-3, READ).
- Sibling caveat (MEASURED): `GAP_Vanguard_Secondary_TS_C` (chain via the hooked `JS_Soldier_FlashProjectile`) still
  explodes at a garbage place (-2903, 31291, -34388) in names1, so "hooked means right place" is not clean either.
- The report's admission claim is PARTLY: the hook admits a projectile only if its owner's player state is the local one
  AND its movement component's vtable is `base+0x76617a8` with `+0xf8 == base+0x7661708` AND `state+0x31` is set
  (LocalProjectilePresentation.h 196-212, READ). The owner part is measured; the movement-component part is not
  established for the dagger.
- Where it stops, corrected: at the projectile's place, cause not established. INFERRED candidates, none read: the spawn
  origin the throw machine gives this class (the same TP throw machine places grenades correctly, so a class- or
  Blueprint-specific origin/socket), or the world's kill height (Z -28248, explosion with no hit at once). Next reads:
  where the first sight's actor location is (the probe does not record it) and the throw state's `Origin` for this
  ability (bundle `TP_ProjectileThrowState.onEnterState` 11427-11453 per bloom-kit.md) versus the grenade's.
- Recovery: adding the dagger to the hook is NOT carried by the evidence (the unhooked PulseScan dagger lands right).
  Label: not established; nothing to switch yet.
- Simpler explanation checked: the walk's presses. Left at 1454 throws (dagger seen 251 ms later, same in 9 runs at
  +256..+270 ms); a hold or aim is not what is missing, the throw happens. Not refuted, not needed.

### Secondary, Pulsefinder: CONFIRMED for the effect; two details wrong
- CONFIRMED (MEASURED): BlockSprint at 7409, commit 1, waves at 7809, 9809, 11809, 13809, dummy tags at 8009, the loop
  `Recon_HeartbeatSensorActive` asked and played (names1 sound report). READ 28636-28640: both effects are forced before
  the ping spawn, so the effect does not depend on the ping.
- PARTLY: "MapMesh x4 does not follow the wave count, which is 3". The json's projectile list has 4 waves (the 4th first
  seen at 13809, after the last sample 13705); new-classes counts 3 for the same reason. MapMesh x4 equals the wave count
  and equally the hit count (one hit per wave is possible, `HitActorArray` is per wave). So MapMesh neither proves nor
  disproves a ping; whether `BP_Recon_Primary_MapMesh_C` is the `SensorPingActor` is not established (Blueprint data; the
  ping script class `JS_Recon_Sensor_Ping` 31311 is an AActor with a sphere and a ping indicator, nothing "map mesh"
  in it, which weakly argues against).
- The pistol inference is consistent (INFERRED): other walk slots show a pistol hit of 9 health (100->86 aside: 96->87,
  86->77, 87->78); slot 0 and slot 2 left presses cost nothing because the held items take the left press.
- Missed: the sensor is still running when slot 2 begins; BlockSprint goes and the dummy's Detected tags are removed at
  14609/16610 inside the Glare Burst slot (MEASURED, slot 2 tag changes). Glare Burst's slot is therefore not a clean
  start, and the Detected tags seen in the fact sheet's "went" for slot 2 belong to Pulsefinder.
- Recovery for the ping stays INFERRED until measured, as the report says. UNVERIFIABLE here.

### Tertiary, Glare Burst: CONFIRMED stop; recovery plausible, one wording wrong
- CONFIRMED (READ 30405-30428 with 7979-7983): the only `activateStateMachine('ChargingUp')` in the bundle is 30426 (grep),
  in the else of `IS_CLIENT`; standalone gives IS_CLIENT true. MEASURED: no projectile in the slot, no ChargeFlash sound
  name in names1's sound reports (loop table lists 7 loops, no `Recon_ChargeFlash`).
- Note: IS_CLIENT is also true for net mode 2 (7982), so a listen server would not have started it either; the original
  start ran only on a dedicated server. The report's "as on a listen server" should read "as on a dedicated server plus
  the client half".
- READ: the Flashing state's spawn is `Operations.SpawnActorOperation` (30289-30316, wrapper 75095-75116 over native
  `USpectreStateSpawnActorOperation`), the same op measured spawning the Pulsefinder waves here, so the flash wave would
  spawn (INFERRED from the sibling). The place and loop sounds are operations the range already answers as server
  (one-shot and loop), INFERRED to play.
- Recovery GAME-OWN-SWITCH is carried by the read: one line, the game's own. Open, as the report says: the drone's place
  (`PayloadTransform` identity, 28820; written only at 28979 and 29137 for a found ping), so with no ping the spawn origin
  would be (0,0,0) if this item does go through 10548 (INFERRED; about 88 m from the range by the coordinates above).
- Simpler explanation checked: the item was equipped (sample 16206 shows it held) and the drone was made, so the press was
  enough to place; the machine start is what is missing.

### Missed by the report
- The unhooked PulseScan dagger that lands right (refutes the Primary cause).
- The drift-0 signature of the Recon dagger versus every unhooked class.
- The hook's movement-component conditions in the admission test.
- The miscount of waves (4, not 3) behind the MapMesh argument.
- Pulsefinder's sensor carrying over into the Glare Burst slot.
