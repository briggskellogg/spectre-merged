# Placed, targeted and self abilities: shared machinery and the eight non-Bloom kits

File-only notes, 2026-11-27. Nothing was launched, nothing outside this file was written.
Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js` (line numbers are lines of it).
Image = `runtime/client-image.bin` read through `tools/image-dis.py`; offsets are image-relative.
Every statement is marked READ (file and line, or image offset) or INFERRED (from what).

## 0. The short version

1. READ: the native spawn operation (`USpectreStateSpawnActorOperation`) makes no server call and has no role
   test on the spawn path. Its one net test (`bServerOnly`) asks the world's net driver whether it is a server
   and passes when there is no net driver, which is the standalone case. It is the same class that spawns the
   thrown grenades that were measured working, so it is not what stops placed objects.
2. READ: ability, equipment, item and state-machine scripts of the nine kits contain exactly one script server
   call: `Server_SetWallSegmentLength` (Prepared Wall, 806 -> 1158), on a state-machine object, body intact.
   Abilities do not use server calls for their logic; they use replicated state machines plus authority tests.
3. What is actually missing or blocked, per kit (details in section 3):
   - Dupe: passive, started only by a gameplay event that carries the thrown puck. No sender of that event is
     left in the script (READ: no sender; INFERRED: it was in the stripped puck spawner 70483 or native).
   - Patches: the server's spawn of the healing robot inside the moving projectile's begin-play is stripped
     (READ 23557-23568: locals computed, then nothing); the static variant's spawn is intact (READ 23745-23765).
   - Hull Mine, Dead Zone, Recon Wing (thrown form), probably Arc Sentry and Hyper Dome: the placed actor is not
     spawned by any script left in the client, so it comes from the projectile's `ExplosionActorClass`, i.e.
     the stripped `SpawnExplosionActor` 67805 (INFERRED from absence; the class default is Blueprint-only).
   - Siphon Wave: the wave's server tick is behind `if (IS_CLIENT) return;` (READ 31550), which is true in
     standalone, so that part (ground decal actors) never runs. The wave itself and its heal are not behind it.
   - Partition and Prepared Wall: the server wind-down hook has no caller left (READ: only call site in the whole
     bundle is the `super` call at 1480).
4. Crash risk (INFERRED from READ bridge code): the guard that fixed the v37 smoke crash is put on overlap
   components only for actors that come out of `LibSpectre.SpectreSpawnActor` and for components that exist at
   setup. Actors spawned by the native spawn operation (every placed object, every projectile) do not pass that
   hook. Placed actors that carry the same overlap components (Hidden Grasp trap, Partition wall, Prepared Wall,
   Hyper Dome shield, Dazzler projectile, Hull Mine) run the original overlap tick with no identity cache.
5. The probe's commit counter cannot see commits: `commitAbility` is a method of the state, not of the ability
   (READ 76335-76336); it calls `OwnerAbility.K2_CommitAbility()`. Count that instead.
6. "No ability used up a charge" is very likely the range's own rule, not a fault: the range game mode calls
   `PC.SetInfiniteAmmo(true, 'ShootingRangeInfiniteAmmo', true)` for every controller (READ 51848-51853); a
   match uses the two-argument form (READ 50501). What the third argument does is native and was not read.

## 1. Shared machinery

### 1.1 Script side (all READ)
- Ability base: `JS_EquippableItemAbility` 22059-22073 (`ShouldItemConsumeAmmoOnActivate`, recharge rule).
  `StateMachineEquippableItemAbility` 77277-77292: `K2_CanActivateAbility` refuses only when the avatar has
  `AbilityActivationTag`; `K2_ActivateAbility` activates every machine in `this.StateMachines` at its initial
  state. An ability class with no `K2_ActivateAbility` of its own (Recon Wing enhanced 29702, Glare Burst 28816,
  Pulsefinder 30114) therefore starts from this base.
- Commit: `AbilityState.commitAbility` 76335-76348 = `OwnerAbility.K2_CommitAbility()` (native) plus analytics.
  `GenericAbilityState.commitAbility` 76305. The ability object has no `commitAbility` in these classes.
- Place-object ability `JSGA_PlaceObject` 15023 (copy: `runtime/GA_PlaceObject.original.js`):
  `K2_ActivateAbility` 15033 -> `PlaceSM.ActivateStateMachine('Target')`.
  `PlaceObject_TargetState` 14837: a `WaitTargetDataOperation` with the ability's `PlacementTargetActor`;
  valid target data -> stores the target actor's transform, `transitionTo('PlaceAnim')`; invalid -> denied sound and,
  before combat, the message "CAN'T PLACE BEFORE COMBAT" when `bSuppressInputsBeforeCombat`.
  `PlaceObject_PlaceStateGroup` 14890: plays the place montage; on the anim event named by
  `SpawnObjectAnimEventName` ('SpawnProjectile') it copies the transform, calls `commitAbility()`, `transitionTo('Place')`.
  `PlaceObject_PlaceState` 14778: `onEnterState` returns at once unless `IsLocalStateHolder()` (14790); then sets
  `SpawnObject.ActorClass = PlacedActor`, `Origin`, `Direction`, `TeamNum`, `bNoOwnerActor = true`,
  `OverrideInstigatorPawn = owner pawn`. `onActorSpawned` -> group -> wind-down -> `endAbility()`.
- Wait-target operation 75802-75906: creates `UAbilityTask_WaitTargetData.WaitTargetData(ability, 'Test', 1, Actor)`
  (1 = confirmed by the user) only when `IsLocalStateHolder()` or the local view target is the owner pawn (75821);
  the confirm itself is the engine's AbilityConfirm input. `ValidData`/`InvalidData`/`Cancelled` are broadcast locally.
- Target actor `JS_SpectreTargetActor_GroundTrace` 34870: native trace; `BP_ShouldBlockTargeting` 34970 blocks
  when `bSuppressInputsBeforeCombat && !HasCombatStarted()`; right mouse rotates when `bRotateOnAltFire` 34937.
- Spawn-at-location machine `USpawnObjectAtLocationStateMachine` 10526-10660: no targeting; initial state
  `PlacementState`, montage, anim event -> `SpawnState` (spawn op, `bNoOwnerActor`, origin and direction from the
  ability's `PayloadTransform`, 10547-10549) -> `commitAbility()` in `onActorSpawned` 10624 -> end.
  `PayloadTransform` is written only by the Recon selector (28979, 29137); its default is identity.
- Script wrapper of the spawn operation 75095-75117 (copy: `runtime/SpawnActorOperation.original.js`): only binds
  `OnActorSpawned` to a delegate and exposes `GetSpawnedActor()`. Properties the scripts set on it, whole bundle:
  `ActorClass` 30 times, `Origin` 16, `Direction` 15, `TeamNum` 12, `bServerOnly` 5 (1047, 2631, 2632, 12828, 36491),
  `bNoOwnerActor` 4, `bDisableOperation` 2, `OverrideInstigatorPawn` 2, `OverrideOwnerActor` 1, `SetByCallerValues` 1.
- `SpawnTemporaryLocalActorOperation` 75142-75168 (targeting previews): `CanRunOperationLocallyBP` returns false
  when `IsCosmetic && this.IsAuthority()` (75152). If the ability machine reports authority in standalone, no
  preview actor is spawned (Partition, Prepared Wall, Siphon Wave previews). Not established: see 1.3.
- Net execution policy: only two script abilities set it (17188 and 18395, both 3 = server only: the event
  listener and the economy ability). Every kit ability inherits the native or Blueprint default, not on disk.

### 1.2 Native spawn operation (READ from the image unless marked)
How it was found: the class and its default object are in the saved dump `runtime/spawn-operation-objects-v42d.json`
(session base 0x7ff7a32b0000 from the function-object table at image+0x74bb640, same method as
`tools/build-symbol-map.py`). The default object's first word gives the class's virtual table at image+0x76a4f80
(117 entries). The class's two reflected natives: 0x378b200 (8-byte result; jumps out of the image through the
table at [rip+0x4cd38a9]+0x74e0, so its body is not in the image) and 0x378b220 (no parameters; `jmp 0x338a9b0`).
The second shares its encrypted name with `AbilityTask_SpawnActor`'s 0x38-byte function in `logs/native-symbols.tsv`,
so it is the "finish spawning" function (INFERRED from the shared name).
- Table entries that belong to this class (addresses in the 0x3389f80-0x338b920 block): slot 0 0x3389f80,
  slot 80 0x338a050, slot 112 0x338a1a0, slot 113 0x338b530, slot 108 0x338b690, slot 109 0x338b820.
- Slot 112, 0x338a1a0-0x338a983, is the spawn. In order:
  1. 0x338a1b0-0x338a1ca: compares a frame number of the machine (`[this+0x108]` -> `[+0x508]`) with 0x2255f40();
     returns if different.
  2. 0x338a1d0-0x338a205: if the byte at `this+0x169` is set: world = vcall +0x170 (GetWorld); driver =
     `[world+0x48]`, else `[world+0xf0]`; if a driver exists and its vcall +0x388 returns false, return.
     `world+0x48` is the net driver (READ `tools/LocalOverlapIdentity.h` line 36 writes the driver there);
     vcall +0x388 on a driver is the "is server" test (READ 0x55e00b0-0x55e0151, the actor net-mode routine,
     uses the same call). With no driver the test is skipped. INFERRED: `this+0x169` is `bServerOnly` (it is the
     only flag with a net test; every saved instance has 0 there and none of them was a wall or scanner).
  3. 0x338a22a-0x338a2a8: r13 = byte `[[machine+0x78]+0x220e]`; r12 = 1 only for an owner pawn (`[machine+0x2a0]`)
     with op flags `+0x31`/`+0x32` and `+0x169` clear. r12 selects a predicted spawn; r13 is required on every
     path that spawns (0x338a441 and 0x338a54c both leave when it is 0). What sets `+0x220e` was not established;
     it is on the machine's state-replication object. The thrown-grenade spawn uses the same test and was
     measured working, so it is set for the local player's ability machines (INFERRED).
  4. 0x338a5b2-0x338a653: builds spawn parameters (owner, instigator, flags) and calls 0x5981600 with the world
     `[machine+0x288]`, the class `[this+0x170]`, a constant transform and the parameters; result checked
     against a class (0x5db23e0) and stored through `[this+0x210]`. INFERRED from the call shape: deferred actor spawn.
  5. 0x338a6e2-0x338a859: only when r12: asks the actor's net driver (0x55e01b0) and, if there is one, registers
     an identity in `[driver+0x158]`. The null case is tested (0x338a6f0 `je 0x338a859`): no driver, no crash.
  6. 0x338a940: unless the byte at `this+0x168` is set, calls 0x338a9b0.
- 0x338a9b0-0x338b522, finish: sets `this+0x258`, sets instigator (`actor+0x140`) from the machine's pawn unless
  `this+0x178`, or from `this+0x180` (override), sets the owner through vcall +0x480 with null when `this+0x188`
  (INFERRED: `bNoOwnerActor`) or `this+0x190` (override owner); writes team (`this+0x1f0`) and a lifetime
  (`this+0x1f4` -> `actor+0xa8` when >= 0); 0x55dcf50 finishes the actor. One role test at 0x338ad0b-0x338ad31
  (actor role 3, another object's role 3, net mode 3) only records a value for a real network client.
- No call to the callspace routine 0x55e02e0, no ProcessEvent 0x3bbb2b0, no server function anywhere in
  0x338a1a0-0x338b522 (READ: the full call list of the range).
- Saved instances (range, November 3): thrown-projectile operations show `+0x170` = class set, `+0x1f0` = 0,
  `+0x258` = 1, `+0x168` = `+0x169` = 0. So the fields above are the ones the script sets.
- Not established: the meaning of `+0x31`, `+0x32`, `+0x168`, `machine+0x2d6`, `holder+0x220e`; which virtual is
  "start" versus "tick"; the body of `GetSpawnedActor` (outside the image); whether `IsLocalStateHolder` and
  `IsAuthority` (entries 0x3782d80/0x3782da0/0x3782dc0, all jumps out of the image) are true for a machine whose
  pawn carries the client role.

### 1.3 What a running game must tell us about the shared part
- `ability.StateMachines` (77251): for each machine `IsActive()`, `GetCurrentStateName()`, `IsLocalStateHolder()`,
  `IsAuthority()` (the script calls both on machines and states: 12494, 14790).
- Role of the four owners: possessed pawn, its `AvatarState`, the player state, the controller (`Role`, the name the
  probe already reads on projectiles). It decides whether the engine's own ability calls
  (try-activate, target data, end, cancel) are sent as server calls and absorbed.
- The bridge's own census (`servercalls` in `tools/LocalServerCalls.h`) bound to the pawn, controller, player state
  and avatar state during the probe: its log names every absorbed server function.

## 2. Server-prefixed calls (whole bundle: 44 call sites, 25 names; READ by grep of `.Server[A-Z_]`)

### 2.1 In ability, equipment, item and state-machine scripts
| call site | function | called on | body | when dropped |
|---|---|---|---|---|
| 806 | `Server_SetWallSegmentLength` (decl. 1238 'Server','Reliable'; body 1158-1161 intact) | the Prepared Wall ability state machine (a plain object, not an actor) | intact | the wall is built with the default `DistanceBetweenSplinePoints` instead of the length shown while targeting. Whether a state-machine object routes this through its owner actor's callspace was not read; if it does not, it simply runs. |
| 1480 | `super.Server_OnBeginWindingDown()` | Prepared Wall spline actor (override 1479-1482 calls `EndWall.OnBeginWindingDown()`) | a Blueprint event (decl. 1531, 10310), not a network function | never reached: no caller is left in the bundle (the client twin is called at 9799 under `IS_CLIENT`). INFERRED stripped server branch in `WallWindDownState.onEnterState`. |
| 2396, 2402, 2408 | `ServerCancelSkySmokeAbility` | controller | stripped (79382, census) | developer kit (Smoker), not one of the nine |
| 28212 | `Server_DestroyActor` (decl. 28251 'Server') | the ping actor itself | intact 28240 | ping actors are spawned locally, so they have authority: runs |
| 2970 | `SetClientReady` ('Server') | Smoker passive ability | - | developer kit |

### 2.2 Called on the controller, pawn or player state (absorbed while those carry the client role)
`ServerScriptCommand` x9 (60560-61097, surrender), purchase endpoints x8 (stood in by restore-local-buying.js),
`ServerSetPlayerManufacture` 178171 (stood in), `ServerSetInputPreferences` 78989 (stood in),
`ServerPingLocation` 124550, 124833 (stripped 79380: map pings do nothing), `Server_SetMapPlacementData` 79394
(stripped 79391), `ServerSetAvatarPawnLocation` 125050, 125056 and `ServerSetAvatarPawnRotate` 80882 (stripped
80865, 80885: placing the second body on the map), `ServerFinishRoundIntro` 79475 (stripped 79464),
`ServerSetCaptureSessionForceLocalAnimations` 82576, 82595 (on a spectator behaviour's pawn; not followed), `Server_SendAnticheatResponse`
169033, 204283, `ServerExecuteAtLocation` (stripped 79397; no caller left in the bundle).
None of these is on the path of a kit ability of the nine sponsors.

### 2.3 On objects that have authority in standalone (they run)
`Server_SelectSponsor`, `Server_SetLockedState`, `Server_NotifyClientFinishedLoadingSponsors` (sponsor-select player
state, 83560-83613, 52278, 48681): not the range. `Server_BroadcastADSMessageComplete` 65533 (tutorial manager).

### 2.4 Server pieces that are not server calls
- `LibSpectreGameplay.SpawnActorFromClassOnServer` 28639 (Pulsefinder ping) and 18758 (spray): native, not examined.
- `IsAuthority()` gates: 12494, 12509, 12539 (Dupe), 17938 (spawn bot), 14399, 14428 (melee).
- `HasAuthority()` gates in kit actors: 28425 (Glare Burst projectile overlap), 30718 (Glare Burst strike),
  25538 (Momentum debuff projectile), 68358 (flash, Dazzler's base), 24256 (Bloom shield). Actors spawned
  locally have role 3 (measured for grenades), so these pass.
- `if (IS_CLIENT) return;` before server-only work: 31550 only, inside the nine kits.
- `GetLocalRole() === 3` taken to mean "I am the owning client": 23560 (Patches moving projectile).

## 3. Abilities, kit by kit

Legend for the probe pattern: P = the present pattern (slot key, 0.8 s, left mouse) exercises it.
Asset-to-script mapping is INFERRED from names unless the line says READ; the Blueprint ability classes of the
eight kits are not on disk (only the Pinnacle ones are in `logs/range-objects.tsv`). The read that settles each:
`item.GetPrimaryAbilityInstance()` printed, plus the names of its script parents.

### Pinnacle
**Adrena-Link** - `JSGA_Soldier_Adrenaline` 17774 (READ: `GA_Soldier_AdrenalineAbility_Offhand_C` in range-objects).
Slot key activates (offhand). `AdrenalineWaitForInjectState` 17641 waits for the montage's StimInjected time ->
`ApplyAdrenalineState` 17668: heal and slow effects on the owner, speed buff on the other body if there is one
(17694-17700), `commitAbility()` 17701, timer to the InjectRemove notify -> pull out. Releasing the slot key while in
ApplyAdrenaline exits the machine (17677-17678). Server pieces: none in script. Measured working (ver60).
Pattern: P for activation and effect. Not exercised: the hold. To test it: press and keep the slot key down past the
inject time, release about 1 s later, expect the machine to exit and the heal effect to end early.

### Morrgen
**Hidden Grasp** - actor `JS_AreaControl_SlowTrap_Placeable` 11950 (an overlap actor with its own machine:
Inactive 11690 -> timer `ActivationDelay` -> Active 11721 -> enemy overlap 11745-11753 -> Triggered 11844 (slow
capsule on, timer `DetonationDuration`) -> destroy 11878; out of health -> Destroyed 11898). No authority test in
the module. Ability class: not found in script; INFERRED `JSGA_PlaceObject` (the actor is named Placeable and
PlaceObject is the only script ability with `PlacedActor` plus a ground target).
Prediction: target preview on the slot key, placed on confirm if the trace is valid and combat has started (or
the flag is off); the trap then runs. Risk: its overlap components are not given the identity guard (section 4.1).
Pattern: P only if the view rests on valid ground within range at the moment of the click; aim slightly down.
Then the dummy must be inside the detonation capsule after `ActivationDelay`; 5 s of watching may be short.

### Ghostlink
**Partition** - `JSGA_AR_Wall` 12900. Initial state `Wall_TargetingState` 12681: preview by a temporary local actor;
Fire (or the slot key if the item is offhand, 12703-12707) -> 'CreateSpline' 12795 (native spline path op) ->
'SpawnWall' 12825: spawn op with `bServerOnly = true`, `bNoOwnerActor = true` (12828-12829), class `WallSplineClass`;
`onActorSpawned` -> `commitAbility()` -> `WallSM.setWallSplinePoints`, `activateStateMachine()` (12839-12844).
Wall actor `JS_AR_WallSpline` 9931 (overlap actor): active for `WallLifetime` then wind-down and destroy (states 9742 and 9784, destroy 9808-9811).
Inputs are suppressed before combat (12688). Server pieces: the wind-down server hook has no caller (2.1).
Prediction: works if combat has started; preview may be missing (1.1, cosmetic rule). Risk 4.1.
Pattern: P.

**Dupe** - `JSGA_AR_Passive_Clone` 12570 (READ: it commits with the analytics name 'ability_use_dupe', 12514).
It has no key activation. `K2_ActivateAbilityFromEvent` 12584 expects an event whose `OptionalObject` is a
`JS_DualityRedeployDisc` (the thrown puck) -> 'SpectreLocation' 12451 waits for the disc's `OnRedeployFinished` ->
'SpawnBot' 12486: under `IsAuthority()` sets the native bot spawner (`USpectreStateBotSpawnOperation`) to the stored
location with `PawnToClone = GetNextUncontrolledAvatar()`; on spawn commits and parks the clone (12507-12525).
`K2_CanActivateAbility` needs item count > 0 (12577).
Server pieces: the sender of the triggering event. READ: the bundle has 13 `K2_HandleGameplayEvent` senders
(1119 ... 81057) and none passes a disc; the only `OptionalObject =` assignment is 25274 (Dual Amp).
INFERRED: the sender was in the stripped `LibDuality.SpawnRedeployDiscForPlayer` 70483 or is native.
`mod/restore-local-puck.js` sends no gameplay event (READ: 0 occurrences).
Prediction: nothing happens on the slot key or on a puck throw. Needs a second body as well.
Pattern: not exercised. The original trigger cannot be named from files; the nearest test is: throw the puck
with a Dupe charge available and watch for the machine `PassiveBotSM` becoming active.

**Dead Zone** - actor `JS_DistortionField_OverlapActor` 10436 (Active for `TotalDuration - WindDownDuration`, then
WindingDown, destroy; 10381-10410). Ability and projectile: not found in script. INFERRED a thrown grenade whose
`ExplosionActorClass` is this actor (stripped 67805). Belongs to the thrown-projectile colleague.

### Umbra
**Recon Wing** - three script classes: selector `JSGA_Recon_Sensor_Selector` 29040 (`AutoActivateOnGrant`), thrown form
`JSGA_Recon_Reveal` 29335 (throw machine 'Equipping' 29392, projectile `JS_Recon_Reveal_Projectile` 28572, a dagger
projectile), placed form `JSGA_Recon_Reveal_Enhanced` 29702 (spawn-at-location machine). The selector's
`FindPingState` 28911-28991 looks every tick for a `JS_Recon_Sensor_Ping` whose instigator is a team pawn other than
the owner pawn (28947-28955) near the view line; if found it stores the ping's ground transform in
`PayloadTransform` (28979) and calls `item.SetSelectorAbilityActive(true)` (28984). `LockActivationStatus` 29057 and
`ConsumeSelection` 29135 have no script caller: native item code chooses `FoundPingAbility` or `NoPingFoundAbility`.
Reveal actor `JS_Recon_Reveal` 31049: ChargingUp -> Revealing (overlap applies `RevealEffect`, 30969-30974) -> ShuttingDown.
Server pieces: how the dagger projectile turns into the reveal actor is not in script (INFERRED `ExplosionActorClass`,
stripped 67805; not one of the bridge's three classes).
Prediction: thrown; the projectile flies and sticks; no reveal actor appears. Enhanced form needs pings made by
the other body's Pulsefinder.
Pattern: P for the thrown form.

**Pulsefinder** - `JSGA_Recon_Sensor` 30114 (offhand, `bHasActivatedPeriod`). Slot key starts it; `SensorActiveGroup`
29793: `commitAbility()` 29833, 30 s duration, slow effect, guide cone actor; `SensorIdleState` 29995 fires
`SpawnSensorProjectileState` 30031 after 0.4 s and then every 2 s: spawn op with the wave projectile
`JS_Recon_Sensor_Projectile` 28602, shot forward at 1800 (30065). Pressing the slot key again after 2 s cancels (29813).
Wave overlap 28620-28643: enemy pawn inside the 2D cone gets `DetectionEffect` and `VisualizeEffect` and a ping actor
from `LibSpectreGameplay.SpawnActorFromClassOnServer` (28639), then `SpawnedPing.setTeam(...)` with no null test.
Server pieces: that native "on server" spawn; not examined. If it returns null in standalone, 28640 throws.
Prediction: activates and sends waves; the dummy gets the two effects; ping uncertain.
Pattern: slot key only; the Fire tap is irrelevant. 5 s shows two or three waves.

**Glare Burst** - `JSGA_Recon_ChargeFlash` 28816: constructor only; spawn-at-location machine with `PlacedActor` at
`PayloadTransform`. Drone actor `JS_Recon_ChargeFlash` 30365: ChargingUp (`ChargeUpTime`) -> Flashing: spawn op fires
`JS_Recon_ChargeFlash_Projectile` 28406 (30287) whose overlap applies `FlashEffect` under `HasAuthority()` (28425-28429)
-> FlyingOff -> destroy. Strike actor `JS_Recon_ChargeFlash_Strike` 30591: `ApplyBlind` 30717 under `HasAuthority()`.
Not established from files: whether the item's ability is this class directly (then the drone spawns at the
identity transform, the world origin) or a selector that fills the transform. Not a thrown grenade.
Pattern: slot key (base activation); if a selector is involved, the same ping condition as Recon Wing.

### Vector Dynamics
**Dual Amp** - `JSGA_Reflection` 25235. `K2_ActivateAbility` 25251 -> 'Activating' 24621: montage, on its event
`commitAbility('initial')` 24638; with a second body -> 'SpawningMarker' 24682 (spawn op places `DummyActor`, a
`JS_ReflectionPointActor` 26367, at the owner's feet, 24684-24688) -> 'ReactivateAllowedOnFirstBody' 24775: pressing
the slot key again teleports the other body to the marker if `LibDuality.CanPawnTeleportToLocation` (24795-24810);
without a second body -> 'Waiting'. Event triggers 25241 and 25254-25265 hand the ability to the other body through
`K2_HandleGameplayEvent` on its ability system (25276, intact).
READ hazard: `ReactivateAllowedOnFirstBodyState.onConfigure` 24793 reads `GetNextUncontrolledAvatar().OnPawnDeath`
with no null test: with one body this throws while the machine is configured.
Pattern: slot key; then a second slot-key press 1 s or more after the marker appears. Fire is not used.

**Vector Wall** - `JSGA_Moving_Wall` 24509. Equipped state `Wall_ChooseWallState` 24358: Fire -> `commitAbility('slow')`,
AltFire -> `commitAbility('fast')` (24377-24388); 'SpawnWall' 24397: spawn op with `WallTargetActor`, 175 units ahead
(24424-24433); `onActorSpawned` sets the lifespan and shoots it as a projectile (`JS_MovingWall` 26199).
Inputs suppressed before combat (24360). Server pieces: none in script.
Prediction: works if combat has started. The wall's begin-play is not one of the four the bridge hooks, so its
display copy is not installed (section 4.2).
Pattern: P (left mouse = slow wall). Right mouse for the fast wall.

**Nano Sphere** - projectile `JS_Momentum_SeekerProjectile` 25978 with its own machine (Startup, Seeking, Draining,
ShuttingDown 25668-25867). A thrown projectile: colleague's.

### Ryker
**Wave Scan** - thrown `JS_PulseScanner_Projectile` 36543 (dagger projectile with an actor machine). On the native
`OnProjectileExploded` delegate (36478) -> 'SpawnDevice' 36489: spawn op with `bServerOnly = true`, class
`PlantedDeviceClass`, `OverrideInstigatorPawn` (36491-36499) -> `OnPlantedActorSpawned`. Planted device
`JS_PulseScanner_PlantedActor` 36191: Deploying -> ChargingUp -> FireWave (spawn op with `WaveClass`, 36025) -> Deployed
... -> ShuttingDown; wave `JS_PulseScanWave_Projectile` 35659. Begin-play destroys the device if the instigator pawn
has no player state (36230-36233).
Server pieces: none found; this chain does not use `ExplosionActorClass`.
Prediction: the most likely of the Ryker three to work end to end.
Pattern: P, but the view must rest on a surface within throw range; the 5 s watch may end before the first wave.

**Hull Mine** - thrown `JS_ProxMine_Projectile` 35105 (grenade projectile; turns off its automatic overlap update and
takes the instigator's team, 35108-35109). Mine `JS_ProxMine_Mine` 35330: Arming -> Armed (enemy overlap, clones
ignored, 35200-35203) -> Detonating (`DealEquipmentDamage` per shockwave, 35232-35240) -> ShuttingDown.
Server pieces: nothing in script creates the mine from the projectile. INFERRED `ExplosionActorClass` (67805).
Prediction: thrown, lands, no mine. Pattern: P for the throw.

**Arc Sentry** - actor `JS_WatcherSentryActor` 36801 (Deploying -> Searching -> ShuttingDown -> Destroyed, 36633-36764).
How it is deployed: not found in script (no projectile and no ability class in that module).

### Muu
**Patches** - two projectile classes and the robot: `JS_Vanguard_Primary_Moving` 23519, `Vanguard_Primary_Static` 23706,
robot `JS_Kit8_HealingRobot` 22755 (overlap actor; WindUp, Active, WindDown, ShutDown 22556-22703).
Static: `OnExplode` 23745-23765 spawns `HealBotClass` with `LibSpectre.SpectreSpawnActor` and stores it in `AuraActor`. Intact.
Moving: `ReceiveBeginPlay` 23557-23568 returns early when `IS_CLIENT && GetLocalRole() === 3`; the rest computes the
owner pawn and a spawn transform and stops: the robot spawn is gone (INFERRED stripped; `AuraActor` is a replicated
property with `OnRep_AuraActor` 23526). `IsRelevantToRewind` 23573 reads `this.AuraActor.SphereOverlap` with no null
test when no history is found.
Also in the module: `JSGA_Kit8_Aura` 22461 (slot key: commit, two aura actors attached to both bodies, second press
cancels, 22367-22411); whether the shipped item uses it is not known.
Prediction: depends on which projectile class the item throws (Blueprint). Static: robot appears, through the
hooked spawn function. Moving: no robot.
Pattern: P for a throw.

**Dazzler** - projectile `GAP_Vanguard_Secondary` 22201, a child of the flash projectile, with its own actor machine
(22120-22188). READ `logs/range-objects.tsv`: its default object carries a `SpectreAbilityOverlapComponent`, three
spheres and a `StateReplicationComponent`. Thrown projectile: colleague's. Risk 4.1 applies.

**Hyper Dome** - actor `JS_Kit8_RecallShield` 23273 (overlap actor, health 150, Grow, Active, ShuttingDown, Destroyed
23127-23226). Deployment: not found in script.

### Monark
**Forcefield** - `JSGA_IceBlock` 32408 (READ: its loop sound is 'Remnant_Forcefield', 32106). `K2_ActivateAbility` 32424
-> 'Applying' 32051 -> barrier group 31956: spawn op with `IceBlockBarrierActor` (`JS_IceBlock_Barrier` 33543),
`commitAbility()` 31967 -> 'Active' 32099: slot key again ends it (32107-32108); planting or defusing ends it (32120).
Server pieces: none found (`IS_SERVER ||` at 32114 is true in standalone).
Prediction: works. Pattern: slot key only; second press to end. Fire not used.

**Prepared Wall** - `JSGA_PreparedWall` 1247. Targeting 787: two preview actors; Fire (or slot key if offhand) ->
`Server_SetWallSegmentLength` under `IS_CLIENT` (806), `commitAbility()` 809 -> 'CreateSpline' 995 -> spawn state 1040:
spawn op `bServerOnly`, `bNoOwnerActor` (1047-1048), wall `PreparedWall_Spline` 1368 (child of the Partition wall) with an
end wall `PreparedWall_EndWall` 751. A second form for the other body is started by the event
`PreparedWall.ActivateOnSpectre` (796, sender 1119 intact). Inputs suppressed before combat (795).
Server pieces: 2.1 rows one and two.
Prediction: wall appears if combat has started; segment length may be the default; end wall never told to wind down.
Pattern: P.

**Siphon Wave** - `JSGA_SiphonWave` 33309: 'Equipped' 33125; Fire -> `commitAbility()` -> 'WaitingToSpawn' -> 'SpawnWave'
33200: spawn op with `WaveActor`, shot as a projectile (33224-33226). Wave actor in `GAP_SiphonArea_Collider.ts`
(machine state `SiphonActor_Active` 31523): heals the owner's bodies per enemy hit; `onFixedTick` 31549 starts with
`if (IS_CLIENT) return;` so the ground decal actors (`GeoOverlapActorClass`, 31553-31566) are never made in standalone.
The sound at 31541 is under `IS_SERVER` and runs.
Prediction: wave flies and heals on hit; no ground decals. Pattern: P.

## 4. Cross-cutting

### 4.1 Overlap components on natively spawned actors (INFERRED from READ code)
READ `tools/LocalOverlapIdentity.h`: the guarded overlap tick is installed by `installOriginalOverlapComponents`,
called once at setup for all live components (line 115) and afterwards only from `localOriginalSpawnComplete`
(lines 61-67), the wrapper of one function of `SpectreFunctionLibrary` with 0x88 bytes of parameters at 0x35e0e70.
READ `mod/restore-local-grenades.js` line 32: the factory spawns through `LibSpectre.SpectreSpawnActor`, so that is
the wrapped function. Script callers of it: 6706, 23755 (Patches static), 31561 (Siphon decals), 68670, 81038.
The native spawn operation calls 0x5981600 directly (1.2), not that function.
Consequence: a placed actor or projectile with a `USpectreOverlapComponent` or `USpectreAbilityOverlapComponent`
keeps the original tick. The v37 record says the original sort needs an identity cache that standalone lacks and
that this crashed with smoke; the wrapper only matters when more than one actor overlaps (line 20 `count>1`).
Affected by class: Hidden Grasp trap, Partition wall, Prepared Wall and its end wall, Hyper Dome shield, the
healing robot when not spawned through the wrapped function, Dead Zone field, Dazzler projectile, Hull Mine.
Proposal (bridge, not written here): call `installOriginalOverlapComponents(actor)` for the actor a spawn
operation has just finished, i.e. after 0x338a9b0 returns, the same way the wrapped function is treated.

### 4.2 Projectile begin-play hook covers four script classes only
READ `tools/LocalProjectilePresentation.h` line 8. A script class that overrides `ReceiveBeginPlay` has its own
function object, so these are not covered: dagger projectile 67954 (Recon Wing, Wave Scan), moving wall 26216,
sensor wave 28651, charge flash projectile 28433, prox mine 35106, scan wave 35677, Patches moving 23557.
INFERRED: their display copy is not installed and they are never offered to the explosion-actor factory.

### 4.3 The probe counts the wrong commit
READ `mod/probe/ability-check.js` (counter list `commitAbility`, `K2_CanActivateAbility`, `K2_ActivateAbility` on the
ability object) against bundle 76335-76336. Replace the first by `K2_CommitAbility` on the ability object: the
script reaches it as `this.StateMachine.OwnerAbility.K2_CommitAbility()`.

### 4.4 Second body
Dupe, Dual Amp (teleport), Adrena-Link (speed buff), Patches aura, Recon Wing and Glare Burst enhanced forms, the
Prepared Wall and Siphon "on Spectre" events all read `GetNextUncontrolledAvatar()`. Record the number of avatar
states and that call's result once per run.

## 5. What the probe should record

Once per run: roles of pawn, avatar state, player state, controller; `ps.GetAvatarStates().length`;
`ps.GetNextUncontrolledAvatar()`; `gameState.HasCombatStarted()` (already), `gameState.RemoteUtilityThrowsEnabled`
(29382); the bridge's server-call census bound to those four actors.
Per slot, before the key: the ability printed with its script parent names; `ability.NetExecutionPolicy`;
`ability.StateMachines.length`; for a selector `FoundPingAbility`, `NoPingFoundAbility`; `PlacedActor`,
`PlacementTargetActor`, `PayloadTransform` where they exist; `item.HasInfiniteAmmo()` if it is a function.
Per sample: for every machine in `ability.StateMachines`: running, state name, `IsLocalStateHolder()`, `IsAuthority()`;
`ability.bIsActive`; item count; call count of `K2_CommitAbility`; every new actor by class name (not only three
kinds), with `Role`, owner, instigator and location; for spawn operations reachable from the current state:
`ActorClass`, `bServerOnly`, `GetSpawnedActor()`.
Result labels must not be spelled like reflected names (the engine rewrites them): use labels such as
'holder', 'auth', 'policy', 'made'.
Per ability, the classes to look for and the extra reads are in the structured result and in section 3.

## 6. Open points
1. `IsLocalStateHolder()` and `IsAuthority()` for an ability machine in standalone: bodies are outside the image.
2. What sets the state holder byte at +0x220e that every spawn needs.
3. Whether a server function declared on a state-machine object (806) is routed through an actor's callspace.
4. `SpawnActorFromClassOnServer` in standalone (28639).
5. Blueprint-only facts: the ability class of Hidden Grasp, Dead Zone, Arc Sentry, Hyper Dome, Patches, Glare Burst;
   each projectile's `ExplosionActorClass`.
6. The sender of the event that starts Dupe.
7. The third argument of `SetInfiniteAmmo` (51853) and whether it covers equipment charges.
8. Whether the range has started combat (`HasCombatStarted`) when the probe runs: five abilities suppress input before it.
