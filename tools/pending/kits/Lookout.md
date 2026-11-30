# Ryker (Sponsor_Lookout): the three items, where each stops, and why

Written offline on November 29, 2026. File-only research: nothing was run, nothing was changed. Labels: READ (file:line),
MEASURED (recording or log), INFERRED (from what). "Bundle" is
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. All three item scripts sit in one source
folder, `Gameplay/Abilities/Trapper/` (READ bundle 35081, 35824, 36450, 36607).

Recordings: `logs/feel-names1-kit-names-Sponsor_Lookout.json` (main), fact sheet `tools/pending/kits/walk-facts.txt`
47-53, sound names `logs/feel-names1-script-2-sound-names-stop.json`, operation sounds
`logs/feel-names1-operation-sounds-1.json`. The same walk in barrier1, death65, death65b, listen1, sound65, v63all,
wide1 and wide2 gives the same picture for every slot (MEASURED, checked new classes, explosions, projectile destroyed,
tag sides): dagger explodes and stays; mine projectile explodes, is destroyed, a mine appears; a sentry appears. One
exception: in `death65` the Tertiary slot shows only `TA_Lookout_Tertiary_WatcherSentry_C` and one tag change, i.e. the
sentry was not placed in that run (MEASURED; why is not established).

Mechanism tags used: `state-machine-never-started` (same tag as AugmentedReality.md and the trap),
`overlap-handler-binding-stripped`, `spawn-op-callback-unbound`, `server-values-never-assigned`. Side observation
(not a cause here): `projectile-display-init-unhooked` (Recon.md).

Common facts used below:
- READ 76896-76898: `activateStateMachine(initialState)` calls the native `ActivateStateMachine`.
- READ (trap.md 1b, bundle 76093-76097): `State.addListener` asserts unless the machine's states do not use onConfigure
  or the call is inside onConfigure.
- MEASURED (walk-facts 66): a `bServerOnly` spawn operation does spawn in this client: the prepared wall's
  `SpawnWallOp` (bundle 1047, `bServerOnly = true`) made `PrepWall_Spline_C` in names1.
- MEASURED (walk-facts, other kits): equipment damage and effects from spawned actors do reach the dummy here
  (toxin 77 -> 44 with tags; splinter 100 -> 86).
- MEASURED (sound names): the walk's sound probe saw `S_LookOut_Primary_Impact` 1/1 and
  `S_Lookout_Secondary_MineLandOnGround` 1/1 played; no loop named `Sentry`, `Lookout_ProxMine`,
  `Lookout_PulseScan_Wave_Friendly` or `_Enemy` was started or asked for (loops list: 7 kinds, none of these).

---

## Primary: Wave Scan (`BP_Lookout_Primary_PulseScan_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Lookout_Primary_PulseScan_C` > `JSGA_DaggerThrowProjectile` > `JSGA_ThrowProjectile` (MEASURED chain). It
  throws `GAP_Lookout_Primary_PulseScan_Device_C` > `JS_PulseScanner_Projectile` > `JS_DaggerProjectile` (MEASURED chain;
  class 36543). The dagger names no ExplosionActorClass (MEASURED `effect none`).
- The dagger has its own machine `ProjectileSM` = `PulseScanner_Projectile_SM` (36520-36537, property 36570/36600) with two
  states. `Waiting` (onEnterState 36473-36484) listens to the native `OnProjectileExploded`, stores impact point, normal and
  the hit actor, and goes to `SpawnDevice`. `SpawnDevice` (36487-36507): a `SpawnActorOperation` with `bServerOnly = true`,
  class `PlantedDeviceClass` (36491-36492), origin = impact point, direction from the normal, instigator = owner pawn, team
  (36496-36499); when spawned it calls `OnPlantedActorSpawned` (embeds the device in a moving object, 36558-36565); after
  `ShutdownDuration` 0.2 s (36547) the dagger destroys itself (36503-36505). The machine destroys the dagger when all the
  owner's avatars die (36528). Waiting is the first state: no transition leads into it (READ; the only transition is to
  SpawnDevice, 36482).
- The planted device `JS_PulseScanner_PlantedActor` (36191-36445): health 1, team-ignoring (36217-36219), 3 waves
  (`TotalWavesToFire` 3, `InitialWaveDelay` 1.25 s, `DelayBetweenWaves` 3.5 s, `PreWaveChargeTime` 1 s, `ShutdownTime` 3 s,
  `ProjectileSpeed` 1250, `MinWaveLifetime` 1.5, `MaxWaveLifetime` 7; 36204-36211). Machine `ActorSM` = `PulseScanner_SM`
  (36118-36160): Deploying (35928-35951, timer) -> ChargingUp (35975-36018: charge sound op, `OnBeginFiringWave` on the
  client, then the owner's active pawn location is stored as `WaveTargetLocation` 35998) -> FireWave (36019-36079:
  `SpawnActorOp` of `WaveClass` 36025, Niagara burst, 1P/3P fire sound 36031-36041, widget text) -> Deployed (timer) ->
  ChargingUp ... -> ShuttingDown (36080-36117: widget COMPLETED or DESTROYED, mesh hidden, destruction Niagara, destroy
  after 3 s). Lifetime group: an owner-only widget "PULSE {n} OF {3}" with a progress bar and a minimap icon
  (35853-35927, 36150-36159). Deploying is the first state: no transition leads into it (READ 35941, 35964, 35999,
  36003, 36051, 36061, 36064, 36147).
- The wave `JS_PulseScanWave_Projectile` (35659-35819): a box 150 x 800 x 3000 cm, overlap-only-pawn (35671-35675); on
  `BeginScanOverlap` with an enemy pawn it applies `ScannedEffectClass` to it, records its location and plays
  `ScannedSound` to the owner (35704-35718); a looping wave sound, friendly or enemy, follows it (35683-35686); machine
  `PulseScanWaveSM` Active / ShuttingDown (fade, slow down, destroy; 35608-35658).
- What the player sees and hears (READ, the above): the dagger's impact (sound), a planted device with an owner widget
  counting three pulses, a charge-up sound and a fire burst per pulse, a wave travelling from the device toward the
  thrower's body with its own looping sound, enemies it passes get the scanned effect and the thrower hears a cue.

### 2. What happens here (MEASURED, names1 slot 0)
- Slot key at 354: ability active, throw machine in `Equipped` (machine-at 0 = ThrowSM) at 1304. Left press at 1455;
  the dagger is first seen at 1709 (role 3, owner the pawn, life 9.95 s), tags `Ability.Status.PreventVaultAnimation`
  came 1709 and went 2109; commit 1; machine back to None by 2205.
- The dagger exploded by its event at 1817 (+362 ms after left), at (-921, -8551, 89), hit actor
  `SM__Art_Merged_TL_10`; `S_LookOut_Primary_Impact` played (sound names, 1/1).
- After that nothing: new classes only the dagger itself for the 5.2 s that follow; no `destroyed-at` for the dagger
  (it should have destroyed itself 0.2 s after the device was made); dummy health 78 -> 78, no dummy tags.
- The explosion-actor step saw it and left it alone: `classless` 16 -> 17 across the slot (MEASURED `factories`).
- `drift-max` 56805 cm at 1908 (after the explosion): the dagger's actor and movement positions disagree. The hit place
  is right (it hit a range mesh), so this is the display fault of unhooked projectiles, not the cause here (Recon.md).

### 3. Where it stops, and why
- Stops at the dagger's own machine: `ProjectileSM` is never started, so `Waiting` never listens to the explosion and
  `SpawnDevice` never runs. READ: `JS_PulseScanner_Projectile.ReceiveBeginPlay` 36549-36557 is `super`, then
  `if (IS_CLIENT) { stencil }` with no else; no `ProjectileSM.activateStateMachine` anywhere in the bundle (grep: the
  only `ProjectileSM.activateStateMachine` is GAP_Vanguard_Secondary's, 22224). MEASURED consequence: the dagger is not
  destroyed after its explosion and no device class appears.
- Behind it, three more stripped pieces (READ), each enough to stop the item further on:
  a. the planted device's `ActorSM` is never started either: its `ReceiveBeginPlay` 36223-36245 sets
     `OwningPlayerState`, the stencil autorun and the vision team, and no start. The developer copy of this device,
     `JS_BombTosser_PlantedActor` (4443-4461, its assert text even says "pulse scanner"), lacks the start the same way.
  b. FireWave's `onActorSpawned(SpawnedActor)` (36047-36058: shoots the wave, team, owner) has no binding: nothing
     registers it on `SpawnActorOp` (traces: handler with no binding; the BombTosser copy 4309 likewise).
  c. FireWave reads `this.storedDirection` and `this.storedLifetime` (36054-36055) that nothing assigns;
     `WaveTargetLocation` is written (35998) and never read; `MinWaveLifetime`/`MaxWaveLifetime` are set (36207-36208)
     and never read; the wave stores `baseLifespan` (35680) and sets its life span to 0 (35681) and never reads it, and
     its begin-play ends in an emptied `else ;` (35689-35690); `BeginScanOverlap` (35704) has no binding; the wave's
     machine is never started. (Same as projectiles.md item 2.)
- Cause class: SERVER-LINES-STRIPPED. Traces named above. Sibling classes whose server lines are still in the bundle:
  `GAP_Vanguard_Secondary.ReceiveBeginPlay` 22218-22224 (a projectile with its own `ProjectileSM` and stateful component
  starts it after super, unconditionally); `JS_ProxMine_Mine.ReceiveBeginPlay` 35368-35375 (same source folder, starts
  `MineSM` after super); `JS_Recon_ChargeFlash.ReceiveBeginPlay` 30405-30428 (the same `if (IS_CLIENT) {stencil...}`
  shape, with the start kept in its `else`, 30425-30427); devices starting 'Deploying' in begin-play: `JS_Bombard` 4905,
  `JS_Recon_ChargeFlash_Strike` 30703; spawn callback bound in onConfigure: `PlaceObject_PlaceState.onConfigure` 14787
  (`this.SpawnObject.onActorSpawned(this.onActorSpawned)`); overlap handler bound in the state: `RevealBlade_Revealing`
  30963-30964 (addListener on `OnComponentBeginOverlap` plus `SetCollisionEnabled(1)`; also pushes `scannedEnemies`).

### 4. Adapters in the build
None covers it. The explosion-actor step serves only projectiles whose Blueprint names an ExplosionActorClass
(mod/restore-local-explosion-actors.js header); this dagger names none (MEASURED `effect none`, counted `classless`),
because its device is made by its own machine's spawn operation, which never runs. No adapter starts actor machines.

### 5. Smallest recovery
Staged, all the game's own code doing the work: (1) start the dagger's `ProjectileSM` in `Waiting` once its own
begin-play has run, the call `GAP_Vanguard_Secondary` makes at 22224 (SIBLING-IDIOM; state chosen from the machine's own
graph); the game's own `SpawnDevice` then makes the device (its `bServerOnly` spawn works here, as the prepared wall's
does). (2) start the device's `ActorSM` in `Deploying` after its begin-play has set `OwningPlayerState` (the
`onActivateStateMachine` at 36126 exits without it), as `JS_Bombard` 4905 / `JS_Recon_ChargeFlash_Strike` 30703
(SIBLING-IDIOM). With (1)+(2) the device, its owner widget, its three charge/fire cycles and its end show without any
wave. (3) bind FireWave's own `onActorSpawned` to `SpawnActorOp` in its onConfigure, idiom 14787 (SIBLING-IDIOM).
(4) the wave's direction and lifetime: INFERRED only, from the unused `WaveTargetLocation`, `MinWaveLifetime`,
`MaxWaveLifetime` and `ProjectileSpeed` (direction from the device toward the stored target, lifetime the travel time
clamped to 1.5..7 s); where the wave spawns (the op's Origin is never set in script) is not established; plus the
wave's `BeginScanOverlap` binding (idiom 30963-30964), its machine start and its end. Label of the whole: INFERRED (steps
1-3 are sibling idioms; step 4 is not carried by a sibling and must be listed as such before anything is built).

### 6. How an unattended run could show it
Same walk, but watch 12 s after the left press (1.25 + 2 x 3.5 + 3 s; the probe's 5 s window would see only the first
pulse). Read in the slot: `new-classes` gains a planted-device class (Blueprint name not known; chain must contain
`JS_PulseScanner_PlantedActor`) and, after steps 3-4, wave projectiles with chain `JS_PulseScanWave_Projectile`; the
dagger's `destroyed-at` about 200 ms after `event-at`; the sound-names probe's lists gain the charge and fire sounds and
the loop `Lookout_PulseScan_Wave_Friendly`; `tag-changes` side `dummy` (the scanned effect) if the dummy stands between
device and body. A probe addition: read the device's `ActorSM.GetCurrentStateName()` each 500 ms (the probe reads only the
ability's machines today) and `WavesFired`.

---

## Secondary: Hull Mine (`BP_Lookout_Secondary_ProxMine_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Lookout_Secondary_ProxMineThrow_C` > `JSGA_ThrowProjectile` (MEASURED chain), two charges (limit 2). Throws
  `GAP_Lookout_Secondary_ProxMine_C` > `JS_ProxMine_Projectile` > `JS_GrenadeProjectile` (MEASURED); its begin-play turns its
  automatic overlap update off and takes the instigator's team (35106-35110). Its Blueprint names
  `BP_Lookout_Secondary_ProxMine_Mine_C` as explosion actor, with mesh rotation (MEASURED set-up).
- The mine `JS_ProxMine_Mine` (35330-35398): health 100; detection cylinder radius 450 cm, half-height 150
  (`DetectionAreaMesh`, overlap-only-pawn); shockwave sphere 650 cm; arming 0.75 s; 3 detonations 1 s apart, 15 damage per
  hit; shutdown 2.5 s (35333-35340, 35362-35366). Its own begin-play turns detection and shockwave collision off and
  starts `MineSM` in `Arming` (35368-35375).
- `ProxMineSM` (35298-35328): Arming (35149-35177: arming sound op `ArmingAudio`, bounce-and-turn toward
  `intendedRotation`, timer) -> Armed (35187-35209: detection collision on; overlap update on; `OnArmed`;
  `onOverlapBegin(OtherActor)` goes to Detonating for an enemy that is not a clone) -> Detonating (35214-35260: looping
  sound `Lookout_ProxMine`, shockwave collision on, every 1 s `DealEquipmentDamage` on each actor in the overlap state,
  shockwave sound, `MulticastOnCreateShockwave`, after 3 to ShuttingDown) -> ShuttingDown (35274-35285: destroy after
  2.5 s). The group `ProxMine_ActiveGroup` (35122-35145) binds the health component's point and radial damage: shot while
  Armed it detonates, shot while Detonating or at 0 health it shuts down.
- The player sees and hears: the mine lands and settles (landing sound), arms, and when an enemy comes within 4.5 m it
  pulses three shockwaves with a looping sound; enemies within 6.5 m take 15 per pulse.

### 2. What happens here (MEASURED, names1 slot 1)
- Slot key 7355, `Equipped` at 8305, left 8455; the mine projectile first seen 8709 (role 3, fuse 0, life 9.97); tags
  PreventVaultAnimation came 8709, went 9109; commit 1; charges 2 -> 2 (the native consume, as every kit).
- It exploded by event at 9195 (+740 ms) at (-1079, -8765, 5) on `SM_TL_Bld_Floor2_511`, was destroyed at 9293.
- The explosion-actor step made the mine: `spawned` 3 -> 4 and `mesh-turn` 0 -> 1 across the slot (MEASURED
  `factories`, slot 1 before/end), and `BP_Lookout_Secondary_ProxMine_Mine_C` x1 is among the new classes.
- `S_Lookout_Secondary_MineLandOnGround` was asked for by a state operation, served by the operation-sounds step and
  played (MEASURED operation-sounds `recent`, sound names 1/1). INFERRED that this is the Arming state's `AudioOp`
  (`ArmingAudio`, configured in Arming.onConfigure 35155, played on entry): the projectile has no machine and the throw
  ability's machine plays no landing sound in script; the Blueprint value of `ArmingAudio` was not read. So the mine's own
  begin-play ran and `MineSM` entered Arming (INFERRED, from that sound).
- No `Lookout_ProxMine` loop was started or asked for (MEASURED sound names): Detonating was never entered. Dummy health
  78 -> 78, no dummy tags. The probe does not read the mine's machine, its position, or the dummy's position.
- The fact sheet's verdict "effect: none seen" and "effect actor: no" does not count the mine's appearance (the probe's
  effect actors are overlap actors and shields; the mine is a `JS_StatefulAbilitySystemActor`).

### 3. Where it stops, and why
- Stops in Armed: `onOverlapBegin(OtherActor)` (35200-35204) is a handler that nothing binds. READ traces: its removal is
  still there, `this.ownerActor.AbilityOverlap.OnBeginOverlap.RemoveAll(this)` in `onCleanUpState` (35206), and it is the
  only mention of `OnBeginOverlap` in the whole bundle. So no proximity ever leads to Detonating.
- The binding is not an `addListener` (the machine uses onConfigure, so an addListener outside onConfigure would assert,
  and the cleanup removes it explicitly rather than relying on the state's own listener removal). The sibling pair
  `X.Add(this, this.handler)` / `X.RemoveAll(this)` is READ at 6174/6178 (`JS_Scout_SeekerProjectile`:
  `HealthComponent.OnHandleOutOfHealth.Add(this, this.onOutOfHealth)` in begin-play, `RemoveAll(this)` in end-play) and
  2389. INFERRED: the stripped line was `this.ownerActor.AbilityOverlap.OnBeginOverlap.Add(this, this.onOverlapBegin)` in
  Armed, most likely in onEnterState beside `ActivateAutomaticOverlapUpdate()` (35196).
- Further traces of stripped server lines (READ): `intendedRotation` is a Replicated property (35458-35460) that nothing
  assigns, so Arming turns the mine toward a zero rotator; ShuttingDown never calls `MulticastOnBeginShuttingDown`
  (defined 35391) and never plays its `DestroyedSound` (Manual play type, 35276).
- Cause class: SERVER-LINES-STRIPPED. Not "needs a moving enemy" in principle: the static dummy counts if it is inside the
  4.5 m cylinder when Armed turns the detection on (INFERRED: the overlap component's automatic update reports actors
  already inside; native, not read). Whether the dummy was within 450 cm of (-1079, -8765) is not established (no
  recording holds the dummy's position).

### 4. Adapters in the build
The explosion-actor step covers the lost spawn and did make the mine (MEASURED). Nothing covers the Armed binding.
`mod/candidate/trap-state-machine.js` (not in the build) has the same kind of problem for the trap's `CheckOverlap`, on
a `USpectreOverlapComponent`; its notes already cite this mine as the evidence for an `OnBeginOverlap` delegate.

### 5. Smallest recovery
Bind the mine's own `ProxMine_ArmedState.onOverlapBegin` to its own `AbilityOverlap.OnBeginOverlap` when the mine enters
Armed, with the `Add(this, handler)` form whose counterpart `RemoveAll(this)` the state still performs on cleanup (so the
game's own cleanup removes it), modelled on the Add/RemoveAll pair at 6174/6178. Everything else (detection collision,
overlap update, the team and clone test, three shockwaves, damage through the source item, the loop and shockwave
sounds, shutdown, destroy) is the game's own. Label SIBLING-IDIOM (the delegate and the object are pinned by the class's
own removal line; the exact place in the state is INFERRED). Not established: whether `OnBeginOverlap` exists by that
name on the native component in this image and fires in standalone, and whether the overlap state list
`OverlappingActorsWithConditionReplicated` that the damage loop reads (35236); it also asserts the source item, 35235 is filled here; a read-only probe should
check both before anything is built. `intendedRotation` stays zero (not recoverable from the client; cosmetic).

### 6. How an unattended run could show it
Two tests. Without any change, the game's own damage path: throw the mine, wait 1.5 s (Armed), shoot it with the pistol;
the ActiveGroup's bound point-damage handler should take it to Detonating (whether the native health delegates fire on
this role-3 actor is not established, which this test settles). With the binding: throw it at the dummy's feet and wait
8 s. Read: a new probe field with the mine's `MineSM.GetCurrentStateName()` every 100-500 ms (expect Arming, Armed,
Detonating, ShuttingDown) and its location next to the dummy's location; sound names `Lookout_ProxMine` loop and the
shockwave sound; slot `end.dummy-health` (expect three drops of up to 15 each, less armour); the mine gone about 6.5 s
after it armed.

---

## Tertiary: Arc Sentry (`BP_Lookout_Tertiary_WatcherSentry_Equipment_C`)

### 1. The original (READ)
- Ability `GA_Lookout_Tertiary_WatcherSentry_C` > `JSGA_PlaceObject` (MEASURED chain; class 15023). Target actor
  `TA_Lookout_Tertiary_WatcherSentry_C`, placed actor `BP_Lookout_Tertiary_WatcherSentry_C` (MEASURED set-up). The place
  state's spawn operation sets class, origin, direction, team, no owner, instigator = owner pawn (14789-14809); the group's
  `onActorSpawned` posts the team voice line and ends the ability (14942-14981). It does not start the placed actor's
  machine (READ).
- The sentry `JS_WatcherSentryActor` (36801 on): health 45, team-ignoring; a rotating pivot with a scan box 2500 cm long,
  50 wide, 1000 high on a line-of-sight overlap component (`VisionOverlapTriggerComponent`, `bUpdateWithLos`,
  `bIgnoreAlliesForLos`) (36803-36848). Machine `ActorSM` = `WatcherSentryActorSM` (36780, property READ 36934-36935):
  Deploying (36633-36660, `bIsInitialState = true` 36636, warm-up sound, owner-only vision plane hidden, 2 s) -> Searching
  (36672-36732: scan rotation op on the pivot, loop sound `ScanLoopEventName` 'Sentry', `OnBeginScanning`;
  `handleOverlap(otherActor)`: for an enemy pawn apply `SpottedGameplayEffect` through the source item, muzzle flash, dart
  sound, "SENTRY TRIGGERED" notification to the owner, a viewer sound, a damage-direction indicator for a player victim)
  -> ShuttingDown (1 s) -> Destroyed (destroyed sound, machine exits) (36748-36778). Begin-play takes the instigator's
  avatar state and makes the minimap cone and scan line (36857-36867, 36907 on).
- The player sees and hears: a sentry that unfolds for 2 s, then sweeps a beam with a scan loop; an enemy caught in the
  beam is marked (spotted effect), a dart is fired with a flash and sound, and the owner gets "SENTRY TRIGGERED".

### 2. What happens here (MEASURED, names1 slot 2)
- Slot key 14355; tags PreventVaultAnimation came at 14609, went at 16310; the placement machine shows
  `WindDownAnimState` running at 16205 (the group's onActorSpawned path, 14951), then None at 16706; commit 1; charges
  1 -> 1. `BP_Lookout_Tertiary_WatcherSentry_C` x1 appeared.
- Nothing after: no sound named `Sentry` started or asked for (loops list), no dummy tags, dummy health 78 -> 78. The
  probe does not read the sentry's machine or rotation; "effect actor: no" does not count the sentry.

### 3. Where it stops, and why
- Stops at the sentry's own machine: nothing in the client starts `ActorSM`. READ: begin-play 36857-36867 turns the scan
  box's collision off, takes the avatar state, makes the minimap icons, and has no start; no
  `ActorSM.activateStateMachine` in the module; the placer does not start it (14942-14981). MEASURED consequence: the
  Searching state's loop 'Sentry' never asked for its sound (a loop operation asks as soon as its state runs; the
  all-operation-sounds step in v65 answers loops).
- Behind it (READ): `handleOverlap(otherActor)` (36689) has no binding, and the scan box's collision, turned off at
  begin-play (36859), is never turned on. That is the same shape as the trap's `CheckOverlap(overlappedActor)` on a
  `USpectreOverlapComponent`, for which the delegate name is not in the client (trap.md 1b).
- Cause class: SERVER-LINES-STRIPPED. Traces: a declared machine with an initial state nobody starts; a handler with no
  binding; a collision switched off and never on. Siblings with the start still present: the no-argument start of a
  spawned actor's machine by its spawner, `spawnedActor.WallSM.activateStateMachine()` (1063, 12842), which uses the
  state marked `bIsInitialState`; begin-play starts at 3980, 4905, 30703, 31097 (`JS_Recon_Reveal`, whose machine runs
  here: its `S_Recon_Reveal_Activate` played in names1). The overlap binding sibling for a component begin-overlap is
  30963-30964; for this one-actor handler shape it is the mine's `OnBeginOverlap` (above), on a different component class.
- A static dummy is enough in principle: the beam rotates, so a dummy within 25 m of the sentry is swept (INFERRED from
  the rotation op and box size). It does not need another player except for the damage-direction indicator (skipped for a
  bot, 36725-36727).

### 4. Adapters in the build
None. The placement itself is the game's own and works (MEASURED). No adapter starts placed actors' machines; the trap
candidate (`mod/candidate/trap-state-machine.js`) does exactly that for one class, by name, and is not in the build.

### 5. Smallest recovery
Start the sentry's own `ActorSM` with the no-argument start once its own begin-play has run (it then enters Deploying,
the state the class itself marks initial at 36636), the call the prepared-wall spawner makes at 1063 and 12842; this is
the same mechanism as the trap candidate's start and could be one adapter for both (SIBLING-IDIOM). That alone gives the
deploy, the sweeping beam and its loop, and the end after health 0. The detection then needs `handleOverlap` bound to
the overlap component and the scan box's collision turned on in Searching; the component's delegate is not named
anywhere in the client, so that part is INFERRED (the same open question as the trap's `install-overlap` word). Also not
established: whether the native spawn op filled the sentry's `SpawnedActorDataComponent` source item, which
`handleOverlap` asserts (36704). Label of the whole: INFERRED (start SIBLING-IDIOM; detection INFERRED).

### 6. How an unattended run could show it
Place the sentry facing the dummy (the walk already does), watch 8 s. Read: a new probe field with the sentry's
`ActorSM.GetCurrentStateName()` (expect Deploying, then Searching after 2 s) and the pivot's rotation over time; sound
names: loop `Sentry` (and the warm-up sound if its Blueprint sets one). With the detection bound: `tag-changes` side
`dummy` (the spotted effect), the dart sound in the sound names, the kill-feed/notification readers for
"SENTRY TRIGGERED".

---

## Not established
- The dummy's position in the walk (no recording holds it), so whether the mine landed within 450 cm of it, and whether
  the dummy stands between the Wave Scan device and the body.
- That `S_Lookout_Secondary_MineLandOnGround` is the mine's `ArmingAudio` (Blueprint value not read); hence that MineSM
  ran Arming and Armed (INFERRED only).
- Whether `USpectreAbilityOverlapComponent.OnBeginOverlap` exists by that name in this image and fires in standalone, and
  whether its `OverlappingActorsWithConditionReplicated` list is filled here.
- Whether the native health-component damage delegates fire on a role-3 placed or spawned actor here (the mine's own
  shoot-to-detonate path).
- Where the pulse-scan wave spawns (the op's Origin is never set in script), its direction and lifetime formulas.
- Which delegate of `USpectreOverlapComponent` the sentry's `handleOverlap` was bound to.
- Whether the sentry's and the device's `SpawnedActorDataComponent` source item is set by the native spawn operations.
- Why the sentry was not placed in run death65.
- The Blueprint class name of the Wave Scan's planted device (`PlantedDeviceClass`).

## Second reading

Second reader, 2026-11-29, file-only. Each slot re-derived from the bundle, the names1 recording and walk-facts.

- Wave Scan: CONFIRMED. READ 36549-36557: begin-play is super plus an IS_CLIENT stencil block, no machine start; READ 36478 Waiting listens to OnProjectileExploded only once entered; grep: `ProjectileSM.activateStateMachine` appears only at 22224 (Vanguard). No second press or hold exists in the throw class (READ JSGA_DaggerThrowProjectile 68055-68065: velocities only), so the walk's presses are not the cause. Refinement: the cited sibling 30425-30427 starts its machine in the `else` of `if (IS_CLIENT)`; in standalone IS_CLIENT is true, so even that intact idiom would not start here (INFERRED). The recovery must start the machine without the IS_CLIENT test. READ 35990-35996: the wave target is the thrower's possessed pawn, falling back to GetNextUncontrolledAvatar (the other body). Not checked: BombTosser 4443-4461.
- Hull Mine: CONFIRMED. READ 35187-35209. grep finds `OnBeginOverlap` only at 35206. READ 35374: MineSM starts in Arming. READ 35154-35160: Arming configures AudioOp with `ArmingAudio` and a timer to Armed. The landing sound is still only INFERRED to be ArmingAudio. MISSED, and it removes one "not established": in the same names1 recording, Guardian's BP_ToxinSphere_C was spawned at (-1082.4, -8764.9, 2.1) and Augmented Reality's distortion field at the same point (MEASURED, explosion-actor recent list, at-point). The ToxinSphere poisoned the dummy (health 77 -> 44, Poisoned tag; MEASURED walk-facts). The mine landed at (-1079, -8765, 5), 3 cm from that point. So the dummy stood within the toxin sphere's radius of the mine (MEASURED points; INFERRED that this is within 450 cm, because the sphere's radius was not read). MISSED: Detonating also asserts `SpawnedActorDataComponent.GetSourceItem()` (35235). The explosion-actor adapter checks the projectile's source item (mod/restore-local-explosion-actors.js 153-155), but not whether SpectreSpawnActor writes it into the mine. Not established. Report line 202 is garbled at this point.
- Arc Sentry: CONFIRMED. READ 36857-36867: no start; 36636 bIsInitialState; activateStateMachine(initialState) passes through to native ActivateStateMachine (76896), so starting with no argument relies on the native initial-state flag. That is the same as the WallSM start, which is MEASURED to run here. grep 36600-36950: handleOverlap has no reference besides its definition, and VisionOverlapBoxComponent is only switched off (36859). MISSED gates in handleOverlap (READ 36690-36700): it returns unless the actor casts to the script class `JS_SpectrePawnFT` and InstigatorAvatarState is set. The dummy is `BP_Spectre_Bot_ShootingRange_Dummy_C` (MEASURED, recording), a native ASpectrePlayerPawn. Whether its chain includes JS_SpectrePawnFT is not established. If it does not, a bound sentry would sweep but never spot the dummy. The wave's handler (35705) only needs ASpectrePlayerPawn, so it is not gated this way. Not checked: why death65 did not place the sentry.
