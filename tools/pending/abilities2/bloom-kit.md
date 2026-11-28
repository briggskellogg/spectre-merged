# Bloom Technologies kit (Sponsor_Guardian) in the standalone range: file-only notes, 2026-11-27

Nothing was launched. Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`
(line numbers below are lines of that file). Every statement is marked READ (with the place) or INFERRED
(with what it is inferred from). Blueprint assets are not on disk, so class defaults are named as reads for the probe.

## Summary

1. No script class of the three Bloom abilities calls a Server-prefixed function, and none of their own
   script functions is stripped to an assert. The pieces that will not happen sit elsewhere (below).
2. Swarm Grenade: its ability is a `JSGA_ThrowProjectile` child. If its projectile names an
   `ExplosionActorClass`, the toxin area is never made: `JS_BaseProjectile.SpawnExplosionActor` is the stripped
   function (67805-67811) and the bridge offers only three other class names to the factory
   (`tools/LocalRangeBridge.cpp` 338). This is the one clear server-only gap. Likely what the owner saw:
   grenade thrown, no cloud, no damage.
3. Twin Mend: heal-self (right mouse) is intact, but the original rule refuses it at full health and only
   plays the "invalid target" sound. Heal-other (left mouse) has no transition left in the client script:
   with a valid target it only posts team voice (13970-13979). In a solo range the owner starts at 100 health,
   so both buttons do nothing but a sound. That is the original rule plus one missing piece.
4. Hex Barrier: its ability is `JSGA_PlaceObject` (same class as Morrgen's Hidden Grasp). The whole script
   chain is intact and uses the same native spawn operation that already spawns grenades locally. What cannot
   be told from files: who spawns the shield's sections (not in the script: Blueprint or stripped), and whether
   sections, being overlap actors made outside `LibSpectre.SpectreSpawnActor`, get the bridge's overlap fix.
5. Charges not dropping is the range's own rule: `PC.SetInfiniteAmmo(true, 'ShootingRangeInfiniteAmmo', true)`
   (51853). Not a server piece.
6. The probe presses only `Fire`; the player's left mouse sends `Fire` and `AbilityConfirm`. A placement
   ability may need `AbilityConfirm`, so the probe could report a false "does not place".

---

## 0. Things that hold for all three

### 0.1 Key press to activation
- READ: slot index to ability: `ASpectreAvatarState.getAbilityByIndex` 8224-8239.
- READ: no script handler turns PrimaryEquipment / SecondaryEquipment / TertiaryEquipment into an equip request
  (grep for `OnPrimaryEquipment` finds only a developer RC-car pawn at 5539). The handler is native
  (`SpectreAbilityPawn.OnPrimaryEquipment` etc. are script events in `logs/native-symbols.tsv`). Native: not examined.
- READ (measured, run ver60, `logs/feel-ver60-abilities-as-is.json`): on the slot key the Pinnacle abilities become
  active and their state machine reaches `Equipped`; the range's round state is 4 and `HasCombatStarted()` is true
  (47276-47278: states 4 and 5), `IsBuyPhaseActive()` false (47483-47485: state 3). So no "before combat" input
  block applies in the range (10761/10813 for throws, 13926 for the heal, 14839/14866 and 34970-34972 for placement).
- READ: generic activation of a state-machine ability: `StateMachineEquippableItemAbility.K2_CanActivateAbility`
  77289-77294 (blocked only by the ability's own `AbilityActivationTag`), `K2_ActivateAbility` 77295-77299
  (activates every state machine).

### 0.2 Server-prefixed calls
- READ: a search of the modules these abilities use found no call to any `Server*` function:
  AbilityStateMachines 10493-11666, GA_MedicHeal 13805-14146, GA_PlaceObject 14739-15140, GA_ThrowProjectile
  19992-20436, JS_EquippableItemAbility 22040-22098, MedicHeal cue and widget 23897-24059, MedicShield 24059-24333,
  ground-trace target actor 34850-35081, JS_SpectreOverlapActor 60136-60160, Projectiles 67754-68075.
  The whole StateMachine folder 71862-77549 has no `Server*` call either; it has two `IS_SERVER` uses (74895, 74904,
  PlaySound1P3POperation) and one `IsAuthority()` (75152, the cosmetic temporary-actor operation).
  Only authority check in the Bloom classes: `assert(this.HasAuthority())` in
  `JS_MedicShieldSection.SetReplicatedParentShield` 24255-24262.
- READ (measured): in run ver60 the server-call census was bound to the controller and both bodies
  (`logs/range-bridge.log` 78185-78188, all three with role 2) and logged no "Server call from local" line while
  the three Pinnacle abilities ran (78189-78399). So activation, commit and throw made no server call on the
  controller or a pawn.
- INFERRED (stock UE 4.27 ability system, not read in this binary): the remaining server calls an ability can make
  are the ability system component's own (`ServerTryActivateAbility`, `ServerSetReplicatedTargetData`,
  `ServerSetReplicatedEvent`). They are sent only when the component's owner is not authority. The avatar states
  had role 3 in `logs/sponsor-startup-v33a.txt`. Which actor owns the pawn's ability system component was not read.
  Probe read: `pawn.GetSpectreAbilitySystemComponent().GetOwner()` and that actor's role.

### 0.3 Cost, charges, cooldown, recharge
- READ: commit is `this.StateMachine.OwnerAbility.K2_CommitAbility()` (76305-76306, 76335-76336, 76614-76615,
  76644-76645, 77106-77107, 77143-77144). Native; no script server call.
- READ: `JS_EquippableItemAbility.ShouldItemConsumeAmmoOnActivate` 22059-22065: true during the buy phase for
  abilities tagged `Ability.ConsumeDuringBuyPhase`, otherwise the native parent decides. Native parent: not examined
  (reflected names are encrypted in the image; no name string to find it by).
- READ: `ItemStackCost = 1` is set in script only for throw abilities (20056). For the shield and the heal it is a
  Blueprint default. Probe read: `ability.ItemStackCost` on all three.
- READ: the range turns on infinite ammo for every controller at match start:
  `JS_ShootingRangeGameMode.K2_OnHandleMatchHasStarted` 51820-51825 calls `setPlayersInfiniteAmmo` 51848-51856:
  `PC.SetInfiniteAmmo(true, 'ShootingRangeInfiniteAmmo', true)`. The other two callers pass two arguments
  (50501 rule set, 52558 tutorial). INFERRED: the third argument extends it to equipment charges; it fits the
  measured fact that no charge was used up (counts stayed 1 and 2 in ver60). The native setter was not examined.
  So "no charge used" is the original range, not a missing server piece.
- READ: cooldown effects are generated from the tag tree: `generateCooldownGameplayEffects` 52856-52884 makes
  `JSGE_Cooldown_<name>` for each leaf of `Ability.Cooldown`, 5.0 s, and each requires the tag
  `Ability.EnableCooldowns` on the target (52873). The tree has `Medic.Heal_Target`, `Medic.Shield`,
  `Medic.ToxinGrenade_Instant` (54858-54862); the three classes exist in the running game
  (`logs/range-objects.tsv` rows 54457-54462). No script adds `Ability.EnableCooldowns` (only 52873 and the tag's
  definition 54890). INFERRED: cooldowns are off unless native code or a Blueprint adds that tag.
- READ: recharge: `K2_ShouldAbilityStartRecharge` 22066-22076 needs a `RechargeEffectClass`, a count below the
  limit, and (for items tagged `Item.PreventRechargeBeforeCombat`) combat started. With infinite ammo the count
  never drops, so recharge never starts in the range.

### 0.4 The cheat tags
- READ: `JS_ShootingRangeGameMode.EnableDemigod` 51860-51870 (called at 51824) adds `Cheat.UnlimitedHealth` and
  `Cheat.UnlimitedArmor` to every avatar state of every player state the game state lists at match start. The
  tutorial mode does the same at 52547-52548. Tag definitions 55078-55079.
- READ: no script reads either tag (those six lines are the only mentions). Whatever they do to damage is native.
- READ: the two tag names are in the image as wide strings at 0x7698858 and 0x7698828 (next to `Cheat.God` at
  0x7698888) and are registered in one large native initialiser (references at 0x3359e1b-0x3359ea4 and
  0x3359c53-0x3359cdc). The native code that tests the tags was NOT traced: the tag is kept in a native structure,
  not referenced by address.
- INFERRED (from the function's name only): "demigod" usually means damage is taken but health cannot reach zero.
  If so, health can fall below maximum in the range and a heal can be valid there. Not measured: in ver60 the
  player's health stayed 100 because nothing damaged the player.
  Probe read: own health before and after own damage (for example the Swarm Grenade at one's feet once it works).

### 0.5 Bridge facts that decide what an ability's actors get
- READ `tools/LocalProjectilePresentation.h` 8, 13-45: the hook is on the `ReceiveBeginPlay` function objects of
  four script classes. A projectile gets the display fix and `notifyLocalProjectile` only if its class chain runs
  one of those four functions.
- READ `tools/LocalRangeBridge.cpp` 335-339: the script factory is called only for three class names.
- READ `tools/LocalOverlapIdentity.h` 41-66, 100-112: the overlap fix (a local copy of the overlap interface table
  so that the actor sort can borrow an identity cache) is applied to (a) overlap components that exist when the
  `overlapidentity` setup command runs and (b) the actor returned by the reflected spawn function of
  `SpectreFunctionLibrary` (exec 0x35e0e70, the one script reaches as `LibSpectre.SpectreSpawnActor`).
  An overlap actor that enters the world by any other path keeps the original table.
  READ `SPECTRE-MERGED.md` 50-52: without the fix the original sort crashed the client at RVA 0x30e365e in
  v35a, v35b and v36a ("The v36 candidate missed the ability-overlap interface and its spawn path").

---

## 1. Hex Barrier: BP_Guardian_Bee_Barrier_Equipment_TS_C, ability GA_Guardian_Bee_Medic_Shield_TS_C

### Class
- READ (running game, `logs/fidelity-inventory-v38b.txt` line 4): the ability instance
  `GA_Guardian_Bee_Medic_Shield_TS_C` carries the property `ActiveObjects`.
- READ: `ActiveObjects` is declared by exactly one script class, `JSGA_PlaceObject` (15031, 15103-15106).
  INFERRED: the ability's script class is `JSGA_PlaceObject` (15023-15054), state machine `PlaceObjectSM`
  (14985-15022). The same class serves Morrgen's Hidden Grasp (`logs/placement-equipped-v42d.txt`:
  `GA_AreaControl_Tertiary_Duality_SlowTrap_Placeable_C` has `PlaceSM - PlaceObjectSM`).
  Probe read to confirm: `ability.PlaceSM` exists; `ability.PlacedActor`, `ability.PlacementTargetActor`,
  `ability.MaxPlacedObjects`, `ability.bSuppressInputsBeforeCombat`, `ability.SpawnObjectAnimEventName`.

### Chain
1. Slot key (PrimaryEquipment): native equip, then `JSGA_PlaceObject.K2_ActivateAbility` 15033-15035:
   `PlaceSM.ActivateStateMachine('Target')`. READ. Measured for the sibling ability: Hidden Grasp reached state
   `Target` on its slot key in v42d (`logs/placement-equipped-v42d.txt`, second body).
2. State `Target` = `PlaceObject_TargetState` 14837-14889. Its `WaitTargetDataOperation` (75802-75900) makes the stock
   task `UAbilityTask_WaitTargetData.WaitTargetData(ability, 'Test', 1, this.Actor)` (75827), spawns the target actor
   (`ability.PlacementTargetActor`, 14846) with `BeginSpawningActor` / `FinishSpawningActor` (75828-75837) and listens
   for `ValidData`, `InvalidData`, `Cancelled` (75844-75846). READ. The condition is
   `IsLocalStateHolder() || local view target is the owner pawn` (75821). No authority test, no server call.
3. Confirm. The target actor is native (`ASpectreTargetActor_GroundTrace`, script child 34870-34973; script adds only
   the minimap icon, rotate on alt-fire 34937-34947 and the before-combat block 34970-34972). How it takes the confirm
   was not read (native). INFERRED from stock UE: a user-confirmed target actor waits for the ability system's local
   confirm, which the engine binds to the confirm input action; the game's action is `AbilityConfirm` (the script
   itself binds that name elsewhere, 13641, 16094, 34633). Left mouse sends Fire and AbilityConfirm, so the player's
   click should confirm. `mod/probe/ability-check.js` presses only `Fire` (lines 282-283).
4. Valid target: `onTargetDataValid` 14848-14859 stores the target actor's transform in the group
   (`setTargetActorTransform` 14939-14941) and goes to `PlaceAnim`. Invalid: `onTargetDataInvalid` 14860-14873 plays
   the denied sound (client block). READ.
5. Group `PlaceObject_PlaceStateGroup` 14890-14984 plays the place montages; on the anim notify named by
   `ability.SpawnObjectAnimEventName` (default 'SpawnProjectile', 15027) it copies the transform to the `Place` state,
   calls `commitAbility()` and goes to `Place` (14923-14931). READ.
6. State `Place` = `PlaceObject_PlaceState` 14778-14826. `onEnterState` 14789-14810 returns at once when not the
   local state holder (14790-14792); otherwise it fills the spawn operation: `ActorClass = ability.PlacedActor`,
   `Origin` (target point plus `HeightOffset`, pushed out to `MinDistancePlacedFromPlayer`), `Direction`, `TeamNum`,
   `bNoOwnerActor = true`, `OverrideInstigatorPawn = owner pawn`. READ.
7. The spawn itself is `Ops.SpawnActorOperation` 75095-75141, a thin script child of native
   `USpectreStateSpawnActorOperation`: script only forwards the native `OnActorSpawned` event (75100-75116).
   NATIVE NOT EXAMINED: the class has no rows in `logs/native-symbols.tsv` and its names are not in the image, so
   I could not locate its code offline.
   Evidence that it runs locally: the throw state uses the very same operation class for the grenade
   (`TP_ProjectileThrowState.SpawnProjectile`, 11425-11449, 11500-11503), and in ver60 the grenades it spawned
   existed with role 3 (`logs/feel-ver60-abilities-as-is.json`, projectiles). READ + INFERRED.
   What differs for placement: `bNoOwnerActor` and `OverrideInstigatorPawn` are set (the throw sets neither).
   Whether that branch behaves differently in standalone: cannot tell without the running game.
8. `onActorSpawned` 14811-14813 then the group's 14942-14956: team voice, then `WindDownAnimState` or
   `completePlace` 14957-14964 (ends the ability). READ.

### The placed actor
- READ: `JS_MedicShieldActor` 24080-24191 extends native `AMedicShieldActor`. Its comment (24188): it "represents the
  'whole shield' ... By itself it doesn't do much except play 'global' events. Most of the work is done by the shield
  sections that are sub-actors of this one." Script: looping sound and deploy sound on begin play 24100-24108,
  stop sound and destroy all registered sections on end play 24109-24114 and 24127-24140, `RoundReset` destroys it.
- READ: `JS_MedicShieldSection` 24192-24328 extends `JS_SpectreOverlapActor` (itself an empty child of native
  `ASpectreOverlapActor`, 60150-60154). Health component with `InitialHealth = 150` (24199), crack visual from health
  24218-24224, hit cue 24225-24230, on out of health destroys itself with the break cue 24231-24246.
- READ: nothing in the script spawns sections. `WallSectionClass` and `SectionSpawnersRoot` are declared (24087-24088,
  24157-24164) and never read; `SetReplicatedParentShield` (24255-24262, asserts authority) has no script caller;
  `ShuttingDown` is written (24090, 24112) and never read; nothing sets a lifetime.
  INFERRED: the section spawner, the "all sections gone" rule and the lifetime live in the placed actor's Blueprint
  graph or were server-only script that the build removed without trace (the build removes a server-only `if` block
  whole: compare 67805-67811, where only the kept `else` branch survives as a bare block). Which of the two: cannot
  tell without the running game.

### Server-only or absent pieces
| piece | where | kind | evidence |
|---|---|---|---|
| Tracking of placed objects and the placed-object limit | `JSGA_PlaceObject`: `TrackSpawnedActor` 15042-15044 has no caller; `ActiveObjects` is never added to; `MaxPlacedObjects` (comment at 15132: "If we place an object and are already at our max, we will destroy the oldest object") is never read | absent from the client script (INFERRED: removed server-only code, or done in Blueprint) | READ: definitions only, no call sites |
| Section spawning for the shield | `JS_MedicShieldActor` 24080-24141 | absent from the script (Blueprint or removed) | READ: fields declared, never used |
| Native spawn operation | `USpectreStateSpawnActorOperation` | native, not examined | runs locally for throws (measured) |
| Overlap fix for sections | `tools/LocalOverlapIdentity.h` 61-66 | project side: only actors from `LibSpectre.SpectreSpawnActor` are covered | READ |

### Prediction
- Slot key shows the placement preview (state `Target`): INFERRED from the measured sibling.
- Left click: by the script nothing stops the chain. What the owner actually saw at this step cannot be told from
  files. Three outcomes are open and the probe must separate them: (a) the shield actor and its sections appear and
  work; (b) the shield actor appears (sound only) with no sections, because the section spawner was a removed
  server piece; (c) the placement is never confirmed or spawned.
- Risk to report before any live test: a section is an overlap actor. If it is spawned by Blueprint or native code
  rather than through `LibSpectre.SpectreSpawnActor`, it keeps the original overlap table, and the original actor
  sort with two or more actors inside it is the path that crashed at RVA 0x30e365e in v35/v36. INFERRED from 0.5.
  The earlier placement probe of the sibling ability ended with the client exiting before results were read
  (`SPECTRE-MERGED.md` 42; cause not established).

### Repair
- For the ability: none needed by the script reading. Cannot tell without the running game.
- If outcome (b): nothing of the original section spawner is left in the script. A stand-in would have to be based
  on the placed actor's own data (`WallSectionClass`, the child components of `SectionSpawnersRoot`) and the
  section's own `SetReplicatedParentShield`, spawned with the game's `LibSpectre.SpectreSpawnActor` (so the overlap
  fix applies). The spawn loop would be project-written.
- If sections are spawned by Blueprint: the bridge would need to apply its existing overlap fix to them (project
  side, no game logic).

### Probe reads
- State sequence of `ability.PlaceSM.GetCurrentStateName()` at 50 ms: expect Target, PlaceAnim, Place,
  WindDownAnimState, none.
- `ability.PlaceSM.PlaceObjectGroup.animEventReceived`, `.actorSpawned`, `.animFinished`.
- `ability.PlaceSM.Place.SpawnObject.GetSpawnedActor()`: class name, role, `GetLifeSpan()`, `GetInstigator()`.
- On the shield actor: `RegisteredShieldParts.length`, `WallSectionClass`, number of children of
  `SectionSpawnersRoot`; count of `JS_MedicShieldSection` actors and each one's `ParentShield` and role.
- Press `AbilityConfirm` together with `Fire` (as the left mouse does); record which of the two the placement
  needed.
- Bridge log: any "Original overlap interface initialized ... owner=<section>" line after placement.
- Class defaults: `PlacedActor`, `PlacementTargetActor`, `MaxPlacedObjects`, `ItemStackCost`, `RechargeEffectClass`.

---

## 2. Twin Mend: BP_Guardian_Bee_Heal_Equipment_TS_C, ability GA_Guardian_Bee_Medic_Heal_C

### Class
- READ: script class `JSGA_MedicHeal` 14072-14137 (running game has `JSGA_MedicHeal` and `MedicHealSM`,
  `logs/range-objects.tsv` rows 55024-55028). It has no `K2_ActivateAbility` of its own; the base class activates
  the machine (77295-77299) and `TargetSelectionState` is the initial state (13921-13924).

### Chain
1. Slot key (SecondaryEquipment): native equip, base activation, state `TargetSelection` 13920-14054.
2. `onConfigure` 13925-13946: inputs are suppressed before combat (13926; combat has started in the range), the
   reticule targeting operation targets friends at any distance (13927-13928), a local indicator actor is spawned
   (13929-13933), `Fire` calls `onPrimaryFire` (13934) and alt-fire calls `onAltFire` (13935). If the button is already
   held on entry the handler is called at once (13936-13945). READ.
3. `isValidTarget` 13997-14010: the target must be alive and at least one alive avatar of the target's player state
   must have `getHealthMax() - getHealth() - getOverheal() + getHealthDrain() > 0`. READ: verified as the earlier
   notes say.
4. `onAltFire` 13984-13996: if the own pawn is a valid target: `this.sm.HealSelf.HealTarget = OwnerPawn`,
   `transitionTo('HealSelf')`, team voice. Otherwise the invalid-target sound. READ: verified.
5. `onPrimaryFire` 13970-13983: with a valid target it ONLY posts the team voice (13973-13978); there is no
   assignment of the target and no transition. Otherwise the invalid-target sound. READ: verified.
   The only transitions out of target selection in the whole bundle are 13987-13988 (grep for `HealTarget` and
   `'HealSelf'`).
6. `HealTargetState` 13831-13908 (and `HealSelfState` 13909-13919, same code with the self montages): plays the
   montages, on the notify 'SpawnProjectile' (13836, 13847-13848) calls `healTarget` 13864-13880: `commitAbility()`,
   then for every alive avatar of the target's player state: outgoing spec of `HealGameplayEffectToUse`, the tag
   `ability.HealTagToAssignToTarget` set by caller to 1, `BP_ApplyGameplayEffectSpecToTarget`. The effect is the
   self effect when the target belongs to the owner, else the targeted effect (13862). Montage end ends the ability
   (13849-13851). READ: intact, no authority test, no server call.

### What the original did on primary fire
- READ: everything the heal-other path needs is still there except the two statements: the state `HealTarget`
  is registered (14061-14064), it has a replicated property `HealTarget` (13902-13905), the ability has
  `TargetedHealGameplayEffect` and `ToolUseMedicHealTargetMontages`, the targeting operation targets friends
  (13927), the cooldown tag is named `Medic.Heal_Target` (54859), and the range loads the two HUD textures
  `T_UI_AbilityOptiona_GuardianHealingSelf` and `UI_AbilityOptional_GuardianHealingOther`
  (`logs/range-objects.tsv` rows 86410-86411).
- READ: no `ServerHealTarget` or any other server function, and no gameplay event, exists for it in the bundle.
- INFERRED: the original set the target on the `HealTarget` state and transitioned to it, the mirror of
  13987-13988, inside a server-only block that the client build removed whole. Reasons: the build removes such
  blocks without trace (section 4, point 1); a voice line announcing a heal with no heal is not something a designer
  leaves; and the reticule target depends on other players' positions, which only the server knows exactly, while
  healing oneself can be predicted by the client. This is an inference. The other reading (heal-other was cut by
  design and the voice line forgotten) cannot be excluded from the bundle.

### In the range
- READ: the range tags every avatar with `Cheat.UnlimitedHealth` / `Cheat.UnlimitedArmor` (51860-51870).
  Their effect on damage is native and not traced (0.4).
- READ (measured, ver60): the player's health was 100 the whole run. At full health with no overheal
  `isValidTarget` is false for the own pawn, so alt-fire plays the invalid-target sound and nothing else.
  That is the original rule, not a missing piece.
- INFERRED: the only friendly pawn in the solo range is the player's own second body. Whether the native reticule
  targeting accepts one's own other body as a friend was not read.

### Server-only or absent pieces
| piece | where | kind | evidence |
|---|---|---|---|
| Transition to heal-other | `TargetSelectionState.onPrimaryFire` 13970-13983 | absent from the client script (INFERRED: removed server-only block) | READ: compare 13984-13996 |
| Effect of the cheat tags | native | not examined | READ: no script reader |

### Prediction
The owner, at full health: slot key equips the device and shows the targeting indicator; right mouse and left
mouse both give at most the invalid-target sound. Nothing is healed because nothing is missing. If the owner had
lost health: right mouse should run the self heal on both bodies (intact path; same commit and effect-application
calls that Adrena-Link used successfully in ver60). Left mouse on the own second body would only play a voice line.

### Repair
- Heal-self: none needed.
- Heal-other: nothing of the original statements is left. A stand-in would be two statements mirrored from the
  intact sibling at 13987-13988 (`this.sm.HealTarget.HealTarget = target; this.transitionTo('HealTarget')`), added
  around `onPrimaryFire` at run time; everything after the transition is the game's own code. It matters only when
  there is a friendly body to target.

### Probe reads
- Before pressing: `avatar.getHealthMax()`, `getHealth()`, `getOverheal()`, `getHealthDrain()` for both bodies.
- `ability.HealSM.GetCurrentStateName()` at 50 ms; `ability.HealSM.TargetSelection.TargetOp.GetTarget()` while
  aiming at the own second body (is one's own other body a "friend").
- After own damage (if any can be taken with the cheat tags): alt-fire, then the state sequence, health of both
  bodies over time, active effect of class `ability.SelfHealGameplayEffect`.
- Class defaults: `SelfHealGameplayEffect`, `TargetedHealGameplayEffect`, `HealTagToAssignToTarget`,
  `AkInvalidHealTargetSound`, `ItemStackCost`.

---

## 3. Swarm Grenade: BP_Guardian_Bee_Toxin_Equipment_C, ability GA_Guardian_Bee_ToxinGrenade_Instant_C

### Class
- READ (running game, `logs/fidelity-inventory-v38b.txt` line 4): the ability instance carries
  `AbilityActiveGameplayEffect` and the functions `SetMinimapLineActiveOrUpdate` and `getActiveProjectile`.
- READ: `getActiveProjectile` is defined only by `JSGA_ThrowProjectile` (20096-20104); `AbilityActiveGameplayEffect`
  is its property (20181-20184). INFERRED: the ability is a Blueprint child of `JSGA_ThrowProjectile` (20014-20108),
  state machine `UThrowProjectileSM` (11524-11660). There is no toxin-specific ability script.
- READ: "Instant" is a naming family of cooldown tags (`Controller_ImpactSmoke_Instant`, `Controller_Molotov_Instant`,
  `Controller_IntelDrone_Instant`, `Medic.ToxinGrenade_Instant`; `logs/range-objects.tsv` rows 54433-54438 and 54461-54462, bundle 54861).
  It says nothing readable about how the grenade explodes.

### Chain
1. Slot key (TertiaryEquipment): `K2_CanActivateAbility` 20060-20065 (blocked by `Ability.Status.Throw`),
   `K2_ActivateAbility` 20066-20069: `ThrowSM.activateStateMachine('Equipping')`. READ.
2. `Equipping` 10724-10801 to `Equipped` 10803-10858; `Fire` pressed goes to `WindUp` (10816-10818), release to
   `Release`. READ. Measured for two other children of the same class in ver60 (splinter, flash).
3. `TP_ProjectileThrowGroup` 11291-11382: on the montage notify 'SpawnProjectile' go to `ThrowProjectile`
   (11318-11326). `TP_ProjectileThrowState.onEnterState` 11427-11453 fills the spawn operation
   (`ability.ProjectileClassToUse`, origin, direction, team); `onActorSpawned` 11459-11498 commits the ability
   (11461) and calls `projectile.Shoot(...)` (11482). READ. No authority test, no server call.
4. The projectile's script base is `JS_BaseProjectile` 67774-67823 or a child. Which child owns its
   `ReceiveBeginPlay` cannot be read from files: candidates are `JS_GrenadeProjectile` 68002-68029 (its `ReceiveBeginPlay` 68013; hooked by the
   bridge) and `JS_DaggerProjectile` 67941-67972 (its `ReceiveBeginPlay` 67954) or `JS_BaseProjectile` itself (not hooked).
   READ (owner's session, process 145256, `logs/range-bridge.log` 76846-77354, kit Sponsor_Guardian per
   `logs/range-setup-result.txt` of 14:39): two projectiles passed the hooked BeginPlay (77183, 77344). With the
   Bloom kit only the Swarm Grenade and the puck are thrown. INFERRED: if either was the Swarm Grenade, its class
   derives from one of the four hooked classes. The log does not name the class.
5. Explosion: native (`AAbilityProjectile`), not examined. Script side: `OnExplode` 67781-67785 plays
   `AkExplodeEvent`; `Client_OnExploded` 67786-67791 spawns `ExplosionSystem`; the projectile's
   `OnProjectileExploded` event is what the existing factory listens to.
6. The toxin area. `SpawnExplosionActor(SpawnTransform)` 67805-67811 is stripped: when the projectile has an
   `ExplosionActorClass` it runs `assert(false)`, which throws (196682-196686). READ. It has no script caller
   (one definition, no call site); the caller is the projectile's Blueprint graph or native code.
   Whether the Swarm Grenade's projectile has an `ExplosionActorClass` at all is a Blueprint default: needs the
   running game. The asset folder name seen in the range is `.../SourceOfPower/Bee/ToxinSmoke/...`
   (`logs/range-objects.tsv` row 58496) and the item tag is `Item.Weapon.Equipment.ToxinSmoke` (55995).
7. What the area does. Nothing of it is in the script: the generic area actor `JS_SpectreOverlapActor` is an empty
   child of native `ASpectreOverlapActor` (60150-60155). Script mentions only: `Damage.Type.Poison` (55219),
   `Effect.Asset.Poison` (55261), `Ability.Status.Poisoned` (54988), `Ability.Status.Effect.Negative.Poisoned`
   (54950), cue tags `GameplayCue.Poisoned` (55489) and `GameplayCue.AttachGadget.ToxinGrenade` (55415), and the
   victim's voice line when the damage payload has `Damage.Type.Poison` (81164-81167). No script reads the
   Poisoned status tags. Damage over time, slow, vision: all in the area actor's Blueprint data and native overlap
   code. Cannot tell without the running game.
   READ (measured for a sibling): Morrgen's acid puddle, also an `ASpectreOverlapActor`, lived its 7 s and dealt
   12 damage per 0.5 s once the factory spawned it (`SPECTRE-MERGED.md` 29, 48).

### Server-only or absent pieces
| piece | where | kind | evidence |
|---|---|---|---|
| Spawn of the explosion (toxin) actor | `JS_BaseProjectile.SpawnExplosionActor` 67805-67811 | stripped body (assert) | READ |
| Handing the projectile to the factory | `tools/LocalRangeBridge.cpp` 335-339; `mod/restore-local-grenades.js` 14-15 | project side: three class names only | READ |
| Explosion trigger and the area's effects | native `AAbilityProjectile`, `ASpectreOverlapActor` | native, not examined | work for the three covered grenades (measured) |

### Prediction
The grenade is equipped on the slot key and thrown on left mouse, flies and lands (same class and path as the
measured splinter and flash). If its projectile names an `ExplosionActorClass`: no toxin area appears, no damage,
possibly an explosion sound and particle burst, and a script error "Assertion failed" if the stripped function is
reached. The charge is not used up (range rule). INFERRED; it matches the owner's session in which two hooked
projectiles were thrown and no actor was spawned through `LibSpectre.SpectreSpawnActor` (no "Original spawn
completion inspected" line between 77183 and 77354).

### Repair
The same stand-in the three covered grenades already have: on the projectile's own `OnProjectileExploded`, call
the game's `LibSpectre.SpectreSpawnActor` with the projectile's own `ExplosionActorClass` and
`ExplosionActorOverrideValues`. `mod/candidate/general-explosion-actors.js` is exactly that for every other class
(written, never run). Stand-in part: the one spawn call and its argument order, taken from
`mod/restore-local-grenades.js` (measured for three classes). Everything else is the game's own. Because the
spawn goes through `LibSpectre.SpectreSpawnActor`, the area actor also gets the overlap fix.
Before serving the class: read the four projectile defaults below; the candidate refuses
`bSpawnExplosionActorWithMeshRotation` (meaning not established).

### Probe reads
- `ability.ProjectileClassToUse` and `ability.UnderhandProjectileClassToUse`: class name and the chain of parent
  class names up to the first `JS_` class.
- On that class's default object: `ExplosionActorClass`, `ExplosionActorOverrideValues`,
  `bSpawnExplosionActorWithoutRotation`, `bSpawnExplosionActorWithMeshRotation`, `ExplosionGameplayCueTag`,
  `ExplosionSystem`, `AkExplodeEvent`.
- Bind the projectile's `OnProjectileExploded` (do not poll `bExploded` every 500 ms): time, hit location, normal.
- Script errors containing "Assertion failed" during the throw.
- After the candidate spawns the area: its class, `GetLifeSpan()`, own and dummy health and tags over its life
  (look for `Ability.Status.Poisoned`), bridge log line "Original spawn completion inspected".

---

## 4. Cross-cutting

1. Build stripping leaves no trace when the server-only block had no `else`. READ: kept `else` branches survive as
   bare blocks (67806-67810, 80829-80833); empty server endpoints are bare (78833-78853). So "defined but never
   called or read" is the only fingerprint of a removed server piece: `TrackSpawnedActor`/`ActiveObjects`/
   `MaxPlacedObjects` (15028-15053), `WallSectionClass`/`SectionSpawnersRoot`/`ShuttingDown`/
   `SetReplicatedParentShield` (24087-24112, 24255), the heal-other transition (13970-13983).
2. Overlap fix coverage (0.5). Proposal: before a live Hex Barrier or Hidden Grasp test, have the bridge apply
   `installOriginalOverlapComponents` to overlap actors that are not returned by `LibSpectre.SpectreSpawnActor`
   (for example from the spawn-completion of the state spawn operation, or on the overlap actor's own BeginPlay),
   and log each one. This is project plumbing, not game logic.
3. Probe: press `AbilityConfirm` with `Fire`; bind `OnProjectileExploded`; read the ability system component's
   owner and role.
4. The range's infinite ammo explains unchanged charge counts; do not treat it as a defect.

## 5. Open questions
1. Who spawns the shield sections: the placed actor's Blueprint, or removed server script?
2. Does `USpectreStateSpawnActorOperation` spawn locally when `bNoOwnerActor` is set? (Native not located offline.)
3. Does the placement target actor confirm on `Fire` or on `AbilityConfirm`?
4. Does the Swarm Grenade's projectile name an `ExplosionActorClass`, and which script class is its base?
5. What do `Cheat.UnlimitedHealth` / `Cheat.UnlimitedArmor` do natively: no damage, or damage without death?
6. Does the native reticule targeting accept the player's own second body as a friend?
7. Was heal-other removed by the build (server-only) or by design? Not decidable from the bundle.
8. What does the third argument of `SetInfiniteAmmo` mean, and what does the native
   `ShouldItemConsumeAmmoOnActivate` test?
9. Why did the client exit during the v42b placement probe of Hidden Grasp (same ability class)?
