# Thrown and launched abilities: projectile, explosion, what is left behind

File-only investigation, 2026-11-27. Nothing was started, nothing outside this file was written.
Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; a bare number is a line of it.
Every statement is marked READ (file and line) or INFERRED (from what). Native code was not disassembled for this
note: the image's reflected names are encrypted and no projectile function is in `runtime/offline-restoration/symbol-map.json`
(READ: 546 entries, none of AAbilityProjectile). Where a native body matters it says "native not examined".

## 0. The ten findings that change the plan

1. READ. `SpawnExplosionActor` has no caller left anywhere: three hits in the bundle, all in its own definition
   (67805, 67847, 67913). The Blueprint base of the grenades, `GAP_GrenadeTemplate_C`, has its own `OnExplode` graph
   whose references (logs/smoke-blueprint-v33a.txt) are: the parent `OnExplode`, `K2_GetActorRotation`, `IsValid`,
   `Add_VectorVector`, `LineTraceSingle`, two `LinearColor`, four names that are encrypted; `SpawnExplosionActor` is not
   among them. INFERRED from that: the caller was inside the script's own `JS_BaseProjectile.OnExplode` and was removed
   without a trace, so both halves (the caller that built the transform, and the body) are gone.
2. READ. Server pieces are also removed silently, not only as asserts. `PulseScanner_FireWave_State` reads
   `this.storedDirection` and `this.storedLifetime` (36054, 36055) that nothing assigns, and has an `onActorSpawned`
   (36048) that nothing registers. `JS_Vanguard_Primary_Moving.ReceiveBeginPlay` ends in two unused locals (23566-23567).
   Emptied `else ;` branches: 33932, 35689. So "25 stripped functions" undercounts what the server did.
3. READ. In standalone `IS_SERVER` and `IS_CLIENT` are both true (7981-7983). Code written as "if client ... else
   server" or "if client return" therefore never runs its server half here: 25770 (Nano Sphere attach), 31550 (Siphon
   wave floor trace), 30407/30425-30427 (Glare Burst device never starts charging), 5816, 5889.
4. READ. Eighteen script classes own a `ReceiveBeginPlay`; the bridge hooks four. `super.ReceiveBeginPlay()` in the script
   does not pass through the hooked function object (SPECTRE-MERGED.md line 25: the flash and the splinter child had to
   be added by name although their parent `JS_GrenadeProjectile` was already hooked). Without the hook a projectile's
   actor position was garbage (logs/pinnacle-flash-v45c.txt: X 61577, Z -65502 at the explosion; smoke-projectile-v32b.txt).
   Not hooked today: the Dagger family (Recon Wing's and Wave Scan's projectiles), Hull Mine, Dazzler, Vector Wall,
   Nano Sphere, Pulsefinder's wave, Glare Burst's wave, Siphon Wave, Patches (moving).
5. READ. Three projectile classes have no script `ReceiveBeginPlay` anywhere in their chain: `JS_ARWall_Projectile`
   (Partition), `Vanguard_Primary_Static` (Patches), `JS_BaseRedeployThrow_Projectile` (abstract). No rule built on
   script `ReceiveBeginPlay` functions can reach a Blueprint child of the first two.
6. READ. The hook only admits a projectile whose Owner is a pawn of the local player, or the exact splinter chain
   (tools/LocalProjectilePresentation.h 18-31). Projectiles spawned by a device (Glare Burst wave, Siphon device wave,
   Wave Scan wave, any sub-projectile) have the device as Owner and are rejected.
7. READ. The flash exploded on November 3 with a hit that carried the projectile's position and a zero normal, 1.59 s
   after it was first seen (logs/pinnacle-flash-v47a.txt: seen 2312 ms, event 3899 ms, gone by 4106 ms). Nothing in the
   script starts that: the only `SetExplodeTimer` call is the splinter child's (68563). The projectile has a native
   `FuzeTimer` property (11055, 22144, 22163). INFERRED: the fuse is native and reads `FuzeTimer`. Native not examined.
8. READ. Charges were consumed once: logs/smoke-projectile-v32b.txt count 1 -> 0 on the throw and back to 1 within 21 s;
   logs/smoke-state-v32b.txt 2 -> 1. From v33a on no log shows a count change (smoke-state-v33a 2 -> 2; flash v45c, v46b,
   v47a 2 -> 2; today 1 -> 1 and 2 -> 2). The decision is native: `ShouldItemConsumeAmmoOnActivate` (22059-22065).
9. READ. Two intact spawn calls that are closest to the lost one pass the spawning actor itself as Owner (31561 the
   projectile, 68670 the spawner). The grenade factory and the candidate pass the projectile's owner (the pawn).
10. READ. `ExplosionGameplayCueTag` (67891) has no reader left in the bundle. INFERRED: the server executed it at the
    explosion; neither factory does.

## 1. The projectile class tree

Only `JS_BaseProjectile` extends `AAbilityProjectile` directly (READ: one match for "extends AAbilityProjectile", 67774).
No script class extends any of the leaf classes below (READ: grep for each as a parent, no match).

Legend: RBP = the class declares its own `ReceiveBeginPlay` function object (decorator line given). "entry" = which
script class's `ReceiveBeginPlay` the engine reaches first for a Blueprint child of this class. Hooked = on the bridge's
list (tools/LocalProjectilePresentation.h line 8).

| Class (lines) | Parent | Own RBP | Entry / hooked | Explode path and authority gates |
|---|---|---|---|---|
| JS_BaseProjectile (67774-67916) | AAbilityProjectile | no | none | `OnExplode` 67781 plays `AkExplodeEvent`; `Client_OnExploded` 67786 spawns `ExplosionSystem`; `SpawnExplosionActor` 67805 stripped; `HandleBounce` 67792; `RoundReset` destroys. No gate. |
| JS_DaggerProjectile (67941-68001) | Base | yes 67990 | own / NOT hooked | none of its own |
| JS_GrenadeProjectile (68002-68054) | Base | yes 68043 | own / hooked | none of its own |
| JS_BaseRedeployThrow_Projectile (42719) | Base | no | none | abstract, empty |
| JS_RedeployThrow_Projectile (68100-) | BaseRedeploy | yes 68287 | own / hooked | `OnExplode` 68159: super, then the recall disc through `LibDuality.SpawnRedeployDiscForPlayer` 68200 (stripped native wrapper, served by restore-local-puck.js). Treats an all-zero hit as invalid and uses the actor's location (68165-68167). No authority gate. Sets NumBounces, ExplodeOnAnyImpact=false, lifespan 4 s in RBP (68110-68116). |
| JS_Soldier_FlashProjectile (68347-68409) | Grenade | yes 68435 | own / hooked | `OnExplode` 68356: super, then `if (HasAuthority())` 68358 overlap + line of sight + flash effect. No actor spawned. |
| JS_Soldier_SplinterSubProjectile (68474-68568) | Base | yes 68602 | own / hooked | `OnBounceStuck` 68561 -> `SetExplodeTimer(2.5)` 68563 (the only script-started fuse). `OnExplode` 68494: damage, no gate. `bDestroyOnExplode=false`, lifespan 2 after. |
| JS_Momentum_Projectile (25511-25563) | Grenade | no | Grenade's / hooked | `OnBounce` 25517 -> 0.5 s timer -> `Explode(hit built from own location)` 25534. `OnExplode` 25536: `if (HasAuthority())` damage + debuff. |
| JS_ProxMine_Projectile (35105-35111) | Grenade | yes 35117 | own / NOT hooked | none of its own; the mine `JS_ProxMine_Mine` (35330) has no spawn site in the script |
| GAP_Vanguard_Secondary (22201-22257) | Flash | yes 22307 | own / NOT hooked | flash's `OnExplode`; RBP starts its state machine (22224); steered each fixed tick against `FuzeTimer` (22144) |
| JS_Scout_Flash_Projectile (5339) | Flash | yes 5405 | own / NOT hooked | developer kit; `Explode(new FHitResult)` 5311 |
| JS_BombTosser_ThrownProjectile (4732) | Dagger | yes 4766 | own / NOT hooked | developer kit; `OnExplode` 4748 |
| JS_BombTosser_BombProjectile (4689) | SplinterSub | no | SplinterSub's / hooked | developer kit |
| JS_Recon_Reveal_Projectile (28572) | Dagger | no | Dagger's / NOT hooked | empty class |
| JS_PulseScanner_Projectile (36543-36566) | Dagger | yes 36592 | own / NOT hooked | state machine listens to `OnProjectileExploded` 36478 and spawns `PlantedDeviceClass` 36489-36507; the machine is never activated in the script |
| JS_Scout_SeekerProjectile (6129) | Base | yes 6316 | own / NOT hooked | developer kit |
| JS_Vanguard_Primary_Moving (23519-23590) | Base | yes 23650 | own / NOT hooked | RBP: client branch returns for role 3 (23559-23564); server spawn of `HealBotClass` stripped (23566-23567) |
| Vanguard_Primary_Static (23706-23791) | Base | no | none | `OnExplode` 23745: spawns `HealBotClass` itself through `SpectreSpawnActor` 23755, no gate |
| JS_Momentum_SeekerProjectile (25978-26043) | Base | yes 26115 | own / NOT hooked | no explosion; `SeekerSM` never activated in the script; attach returns on IS_CLIENT 25770 |
| JS_MovingWall (26199-26267) | Base | yes 26309 | own / NOT hooked | no explosion; lives by lifespan (24443) |
| JS_Recon_ChargeFlash_Projectile (28406-28479) | Base | yes 28535 | own / NOT hooked | no explosion; overlap gated by `HasAuthority()` 28425 |
| JS_Recon_Sensor_Projectile (28602-28699) | Base | yes 28781 | own / NOT hooked | no explosion; overlap spawns a ping with `SpawnActorFromClassOnServer` 28639 |
| JSGAP_SiphonArea_Overlap (31699-31781) | Base | yes 31891 | own / NOT hooked | no explosion; state machine never activated, overlap handler 31572 never bound |
| JS_PulseScanWave_Projectile (35659-35726) | Base | yes 35772 | own / NOT hooked | no explosion; server half of RBP emptied 35689-35690 |
| JS_ARWall_Projectile (67725-67749) | Base | no | none | nothing of its own; gravity 0 |

Blueprint layer, READ from logs/smoke-blueprint-v33a.txt (a November 3 dump): `GAP_GrenadeTemplate_C` sits between
`JS_GrenadeProjectile` and the grenade Blueprints and overrides `OnExplode` (calls the parent, then traces and places
effects; also has `SpawnEffects`). `GAP_AreaControl_VisionBlocker_C` calls native `Explode` from its own `OnBounce` (with
a dot product against a threshold) and from `ProjectileStopEvent`. `GAP_AreaControl_SmokeAndPuck_C` has its own
`OnExplode`, `ReceiveBeginPlay`, `ReceiveEndPlay`. So what makes a given grenade explode is partly in its Blueprint and
can only be read in the running game.

What triggers `OnExplode`: native `Explode(hit)` (script calls at 5311, 25534; Blueprint calls above), native
`SetExplodeTimer(seconds)` (68563), and native settings the script only sets for the puck: `NumBounces`,
`MaxBounceResponse`, `ExplodeOnAnyImpact`, `ExplosionOnImpactNormal`, `ExplosionOnImpactNormalDotThreshold`,
`bDestroyOnExplode` (68110-68115), plus `FuzeTimer`. Flags read by script: `bExploded`, `bProcessedExplodeLocally`
(20100). Event: `OnProjectileExploded(hit)` (36478).

## 2. The contract of the stripped SpawnExplosionActor

What is left (all READ):

- Signature: `SpawnExplosionActor(SpawnTransform: FTransform): void`, a reflected function (67805, 67842-67847, 67913).
- The guard survived: nothing happens unless `this.ExplosionActorClass` is set (67806).
- `ExplosionActorClass` is typed `TSubclassOf<AActor>` (67913): any actor, not only overlap actors.
- `ExplosionActorOverrideValues: TArray<FSetByCallerValues>` (67895, 67913).
- `bSpawnExplosionActorWithoutRotation`: "By default, the projectile's rotation will be used for spawning the explosion
  actor." `bSpawnExplosionActorWithMeshRotation`: "If true, the projectile's mesh's rotation will be used ..." and it is
  only editable when the first is not set (67905, 67913).
- `ExplosionGameplayCueTag: FGameplayTag` (67891): no reader anywhere.
- No property about air bursts or attaching to a surface exists on the base class (READ: property list at 67913; grep
  for AirBurst / Stick / AttachTo found nothing on projectiles). The one place the script embeds a spawned device in
  what it hit is Wave Scan's own code (36559-36564, `AddEmbeddableObject` on a `UMoveableWorldObjectInterface` actor).
- The projectile's mesh is `this.Mesh` (67949, 68009, 68107, 68492). INFERRED: "the projectile's mesh's rotation" is
  that component's rotation.
- The spawn function, as the five intact calls use it (6706, 23755, 31561, 68670, 81038):
  `LibSpectre.SpectreSpawnActor(worldContext, actorClass, transform, sourceAbilitySystem, teamNumber, setByCallerValues
  [, seventh, owner, instigator, sourceItem])`.
  The seventh argument is the pawn at 23755, the projectile at 31561, the source item at 68670, null at 81038: an
  object, meaning not known. Owner is the spawning actor itself at 31561 and 68670. Team is the projectile's own team at
  31561 (`ownerActor.getTeam()`) and `LibSpectre.GetTeamNumber(instigator)` at 68670.
- What the spawned actors read at their own start: the spawner reads `SpawnDataComponent.GetSourceAbilitySystem()` and
  `GetSourceItem()` and asserts both (68665-68668); the mine reads `SpawnedActorDataComponent.GetSourceItem()` (35234);
  Wave Scan's device and the sentry read `this.Instigator` as the player's pawn (36226, 36861) and the device destroys
  itself without it (36230-36233); the siphon device reads `SpawnedActorData.GetSourceAvatarState()` and
  `GetSourcePlayerState()` (33803, 33809). So source ability system, source item and a pawn Instigator are required.
- After one spawn the script sets a team component and calls a multicast (31562-31565); after another it sets a team
  alignment and `bReplicates` (23758-23760). Whether the lost body did anything after the spawn cannot be told.

What `mod/restore-local-grenades.js` does (measured for three classes): listens to `OnProjectileExploded`; location =
`hit.Location`; rotation = identity for acid, else the projectile's; requires an impact normal; arguments (projectile,
class, transform, source ability system, local team, override values, projectile, projectile's owner, projectile's
instigator, source item).

`mod/candidate/general-explosion-actors.js` against the evidence:

Matches the evidence
- Serves only when `ExplosionActorClass` is set (67806).
- Uses the game's spawn function with the argument order of 31561 and 68670; override values in the sixth place as
  23755 does with its own; source ability system and item from the projectile's spawned-actor data.
- Identity rotation when `bSpawnExplosionActorWithoutRotation` (the authors' comment; measured for the acid in v42).
- Accepts a hit without a normal: the November 3 flash event had a real position and a zero normal.

Goes beyond the evidence
- Location = `hit.Location`. The lost function was handed a transform by a lost caller; where that caller took the
  place from is unknown. Measured right for three classes only.
- Owner = the projectile's owner (the pawn). Both intact analogues pass the spawning actor. Measured to work for three.
- Team = the local player's team number. The analogues use the projectile's or the instigator's team.
- Only the local player's projectiles. The server served every projectile; in standalone every projectile has role 3.
- Finds projectiles by scanning every 50 ms for 90 s. After 90 s nothing is served; a projectile that explodes inside
  one scan interval is counted "late" and gets nothing.

Wrong or left out
- `p.GetOwner().GetOwningPlayerState()` (candidate line 109) assumes the owner is a pawn. For a projectile owned by a
  device it throws, is caught and returned as an error string; such a projectile is never served.
- A hit that is all zero would spawn at the world origin. The game's own code expects such hits: 68165-68167 guards
  against it, 5311 produces one. The candidate only looks at the normal.
- Mesh rotation is refused although `this.Mesh` is readable; the comment in the candidate that the component "has not
  been read anywhere" is out of date.
- `ExplosionGameplayCueTag` is not executed.
- It does not look whether a Blueprint replaced `SpawnExplosionActor` (visible as `String(p.SpawnExplosionActor)` no
  longer being the script text; the November 3 logs show the script text for the Morrgen classes).
- `GAP_AreaControl_SmokeAndPuck_C` names the smoke as its explosion actor (logs/morrgen-projectile-contracts-v41b.txt)
  and is served by neither factory today: the bridge passes three names only, and the candidate would serve it only
  through its scan.

## 3. The 27 items

P = projectile involved. "game read" = what only the running game can tell.

Bloom (Sponsor_Guardian)
- Hex Barrier: P not evidenced. Shield actors `JS_MedicShieldActor` 24080, `JS_MedicShieldSection` 24192. Game read:
  class chain of the ability; whether anything deriving from AAbilityProjectile appears.
- Twin Mend: no P (`JSGA_MedicHeal` 14072).
- Swarm Grenade: P INFERRED (ability name `GA_Guardian_Bee_ToxinGrenade_Instant_C`; tags 54861, 55415, 55995; no
  Guardian module in the script, so it is Blueprint on `JSGA_ThrowProjectile`). The player's session logged two hook
  lines and no hand-off, which fits a `JS_GrenadeProjectile` child that is not one of the three names. If it names an
  explosion actor, nothing is left behind today. Game read: projectile class, `ExplosionActorClass`, both rotation
  switches, override values, `FuzeTimer`.

Pinnacle (Sponsor_Soldier)
- Splinter Grenade: `GAP_Soldier_Splinter_C` -> `BP_Soldier_SplinterSpawner_C` -> eight `GAP_Soldier_Splinter_SubProjectile_C`.
  Measured working today.
- Adrena-Link: no P. Measured working today.
- Flash Grenade: `GAP_Soldier_Flash_C` on `JS_Soldier_FlashProjectile`, no explosion actor (measured). See section 4.

Morrgen (Sponsor_AreaControl)
- Smoke Shift: `GAP_AreaControl_VisionBlocker_C` -> `BP_AreaControl_VisionBlockerOverlap_C` (served, measured v34-v41).
  The underhand throw is `GAP_AreaControl_SmokeAndPuck_C` (a puck that also names the smoke; 13000-13060): not served.
- Meltdown: `GAP_AreaControl_Secondary_C` -> `BP_AreaControl_Secondary_AcidPuddle_C` (served, measured v42-v45).
- Hidden Grasp: trap actor `JS_AreaControl_SlowTrap_Placeable` 11666-12299; no spawn site names it. P unknown.
  Game read: ability class chain; if thrown, the projectile's `ExplosionActorClass`.

Ghostlink (Sponsor_AugmentedReality)
- Partition: item name says projectile; `JS_ARWall_Projectile` 67725 has nothing that makes a wall, so INFERRED the wall
  is its explosion actor. No script `ReceiveBeginPlay` in its chain: outside any hook. The other wall ability,
  `JSGA_AR_Wall` 12900, spawns a spline actor with a server-only operation (12828).
- Dupe: no P (`JSGA_AR_Passive_Clone` 12570).
- Dead Zone: field actor `JS_DistortionField_OverlapActor` 10436; its state machine is never activated in the script.
  P unknown.

Umbra (Sponsor_Recon)
- Recon Wing: either placed (`JSGA_Recon_Reveal_Enhanced` 29702) or thrown (`JSGA_Recon_Reveal` 29335 with
  `JS_Recon_Reveal_Projectile` 28572, Dagger family, not hooked). Device `JS_Recon_Reveal` 31049 starts itself (31097).
- Pulsefinder: `JS_Recon_Sensor_Projectile` 28602 shot at 1800 (30065). No explosion. Not hooked.
- Glare Burst: device `JS_Recon_ChargeFlash` 30365 then wave `JS_Recon_ChargeFlash_Projectile` 28406. The device's
  start is in the server-only else branch (30425-30427): in standalone it never charges.

Vector (Sponsor_Momentum)
- Dual Amp: no P (`JSGA_Reflection` 25235).
- Vector Wall: the wall is the projectile, `JS_MovingWall` 26199, shot at 24455. Not hooked.
- Nano Sphere: `JS_Momentum_SeekerProjectile` 25978 (its sound is 'Momentum_LightningBall', matching the item name).
  State machine never activated in the script; attach returns on IS_CLIENT (25770). Not hooked.

Ryker (Sponsor_Lookout)
- Wave Scan: `JS_PulseScanner_Projectile` 36543 -> device `JS_PulseScanner_PlantedActor` 36191 -> wave
  `JS_PulseScanWave_Projectile` 35659. Three breaks: machine not activated, wave spawn wiring stripped, wave's server
  half emptied.
- Hull Mine: `JS_ProxMine_Projectile` 35105 (grenade family, own begin, not hooked); mine `JS_ProxMine_Mine` 35330 has no
  spawn site, INFERRED explosion actor.
- Arc Sentry: `JS_WatcherSentryActor` (begin at 36857 needs a pawn Instigator). P unknown.

Muu (Sponsor_Kit8)
- Patches: `Vanguard_Primary_Static` 23706 (spawns its robot itself at 23755) and/or `JS_Vanguard_Primary_Moving` 23519
  (server spawn stripped). Which one the shipped item throws: game read.
- Dazzler: `GAP_Vanguard_Secondary` 22201, a steered flash on `FuzeTimer`. Not hooked.
- Hyper Dome: `JS_Kit8_RecallShield` 23273. P unknown.

Monark (Sponsor_Remnant)
- Forcefield: no P (`JSGA_IceBlock` 32408).
- Prepared Wall: no P (`JSGA_PreparedWall` 1247, server-only spawn operation 1047).
- Siphon Wave: `JSGAP_SiphonArea_Overlap` 31699 shot at 33226. No activation of its machine, overlap never bound, floor
  trace returns on IS_CLIENT (31550). Not hooked.

## 4. The flash grenade

- Script side (READ): `JS_Soldier_FlashProjectile.OnExplode` 68356-68408 applies the flash under `HasAuthority()`. The
  projectile has role 3 in standalone (measured, every log), so the gate passes.
- What makes it explode: nothing in the script. INFERRED native fuse on `FuzeTimer`; or its Blueprint. November 3:
  explosion 1.59 s after first sight, in the air (zero normal), `bExploded` and `bProcessedExplodeLocally` both true in
  the event, actor gone 200 ms later; owner had `Effect.Flashed` and `GameplayCue.Effects.Flashed` from 3912 ms to
  before 6505 ms.
- Today's probe could not see it: it reads the flag every 500 ms on live actors only, the actor lives about 200 ms after
  exploding, and its last read (20902 ms, 5.4 s after Fire) is after the flash effect would have ended.
- What could stop it in standalone, in order of what the evidence supports: (a) nothing, it still explodes (the hook
  still fired for it today: ten hook lines for ten projectiles in logs/hands-off-ver60.txt 145-156); (b) a fuse counted
  on a clock that client pacing changed; (c) an authority or net-mode test in the native fuse. (b) and (c) need the
  native code or the measurement below.
- The probe must record, for every projectile from the moment it exists: class, `FuzeTimer`, `GetLifeSpan()`,
  `bDestroyOnExplode` if readable; a listener on `OnProjectileExploded` storing time, `hit.Location`, `hit.ImpactNormal`,
  `bExploded`, `bProcessedExplodeLocally`; a listener on `OnDestroyed` storing time and `bExploded`; and from Fire until
  4 s later, every 100 ms, the owner's and the dummy's owned tags (looking for `Effect.Flashed`).

## 5. Charges

- Where a thrown ability pays (READ): `TP_ProjectileThrowState.onActorSpawned` 11459-11461 calls the state's
  `commitAbility()`, which is `OwnerAbility.K2_CommitAbility()` (76305-76306): native. `ItemStackCost = 1` (20056) is a
  native property. No script decrements a count except Siphon at round reset (32906). The probe's counter said "not a
  function" because `commitAbility` lives on the state, not on the ability.
- The decision is `ShouldItemConsumeAmmoOnActivate()` (22059-22065): the script forces true only for abilities tagged
  `Ability.ConsumeDuringBuyPhase` while the buy phase is active, else asks native. INFERRED from that shape: native
  answers "no" during the buy phase.
- The rule set gives every player `SetInfiniteAmmo(true, 'RuleSetInfiniteAmmo')` at round start (50501) and takes it
  back at combat start (50602). The range's game mode gives `SetInfiniteAmmo(true, 'ShootingRangeInfiniteAmmo', true)`
  to everyone when the match starts and never takes it back (51820-51856); the third argument is used nowhere else and
  its meaning is not in the script. The same function installs the unlimited-health tags that every log shows, so it ran.
- No unlimited-utility cheat tag exists (the Cheat tags are God, UnlimitedArmor, UnlimitedHealth: 55076-55080). Free
  utility for a round is a casual-mode economy tweak (18196-18212), not the range.
- Against "it is simply the range's rule": on November 3 a charge was consumed and recharged (finding 8), and weapon
  reserves went down on reload in v28d and v38a (SPECTRE-MERGED.md lines 99 and 55), which `HasInfiniteAmmo` would
  prevent (21605).
- Not an absorbed server call: no server function is involved in the commit path that is left in the script.
- Verdict: cannot tell without the running game whether today's missing consumption is the range's own infinite-ammo
  rule taking effect or a native authority branch. One read settles it: `ability.ShouldItemConsumeAmmoOnActivate()`.

## 6. For the bridge

(a) Script classes that own a `ReceiveBeginPlay` and derive from the projectile base (18): JS_DaggerProjectile,
JS_GrenadeProjectile, JS_RedeployThrow_Projectile, JS_Soldier_FlashProjectile, JS_Soldier_SplinterSubProjectile,
JS_ProxMine_Projectile, GAP_Vanguard_Secondary, JS_Vanguard_Primary_Moving, JS_Momentum_SeekerProjectile, JS_MovingWall,
JS_Recon_ChargeFlash_Projectile, JS_Recon_Sensor_Projectile, JSGAP_SiphonArea_Overlap, JS_PulseScanWave_Projectile,
JS_PulseScanner_Projectile, JS_BombTosser_ThrownProjectile, JS_Scout_Flash_Projectile, JS_Scout_SeekerProjectile.

The rule "every function object named ReceiveBeginPlay whose outer class derives from AAbilityProjectile and whose
native entry is the script thunk" selects exactly these. It is safe as a selector, with five conditions:
1. The class test must walk the class chain (the idiom at tools/LocalAimPresentation.h 121-122), not compare names.
2. The fixed count of four must go: the array (line 9) and the success test (lines 64, 84).
3. The hook body must stay harmless when it runs twice for one actor. It is today: the second run fails the table
   test at line 33-34 and returns before the hand-off.
4. Line 21 reads a pawn field on whatever the Owner is. For device-owned projectiles the Owner is not a pawn; the
   class must be tested first, and ownership should be decided through the Instigator (the pawn in every case read).
5. Display selection for the newly covered classes is unmeasured. Their movement component is checked by table address
   (line 33), so a different component is skipped, not corrupted.
It cannot reach Blueprint children of JS_ARWall_Projectile and Vanguard_Primary_Static.

(b) The hand-off should carry the actor and nothing else, for every class (drop the three-name test at
tools/LocalRangeBridge.cpp 338), exposed as today. Source data is not filled yet at that moment, so the script validates
at the explosion. The script should take the player from the Instigator.

(c) Must not get an explosion actor from a general factory:
- the three classes for as long as restore-local-grenades.js serves them (double spawn);
- any projectile without `ExplosionActorClass`;
- any projectile whose `SpawnExplosionActor` is no longer the script's (a Blueprint replaced it).
No class needs excluding by name. The lost code sat in the base class and asked only whether the class was set, so the
puck that also leaves smoke, Patches and Wave Scan get one if and only if their Blueprint names one; that is a game read.
Sub-projectiles named none today (measured).

## 7. One mechanism instead of three names (proposal, unmeasured)

The explosion actor does not need the bridge. Every script `OnExplode` calls `super.OnExplode(Impact)` first (4750,
23746, 25537, 68160, 68357, 68495), and the template Blueprint calls the parent too. Replacing
`JS_BaseProjectile.prototype.OnExplode` with "the original, then, on authority and with a class set, the one spawn
call" puts the stand-in where finding 1 says the original was, for every class and every player, with the hit in hand.
Unknown and to be measured first: whether the engine's call into the script picks up a replaced prototype function
(mod/candidate/arm-practice-readiness.js already wraps a game-mode prototype function the same way).
The stand-in part would be: the spawn call's arguments and where the transform comes from. Based on: 31561 and 68670
for the arguments, the two authored switches for rotation, three measured classes for the location.
The bridge hook is then needed for display selection only.

## 8. Open, and the read that settles each

1. Does the flash still explode? Listener on `OnProjectileExploded` and `OnDestroyed` from the projectile's first
   moment, plus the owner's tags every 100 ms for 4 s (section 4).
2. Why is no charge used? Before each throw: `ability.ShouldItemConsumeAmmoOnActivate()`, the equipped weapon's
   `HasInfiniteAmmo()` and `HasInfiniteClip()`, `GetRoundState()`. During: a listener on the item's
   `OnItemStackCountChanged` (77964) so a use followed by a refill is not missed; the return value of
   `ability.ThrowSM.ThrowProjectile.commitAbility()` (wrap it on that state object); `ability.RechargeEffectClass`.
3. For every item of every kit, on the projectile's class default object: class name and parent chain,
   `ExplosionActorClass`, `bSpawnExplosionActorWithoutRotation`, `bSpawnExplosionActorWithMeshRotation`,
   `ExplosionActorOverrideValues`, `ExplosionGameplayCueTag`, `FuzeTimer`, and whether `String(p.SpawnExplosionActor)`
   and `String(p.OnExplode)` are script text or native. Reach it through `ability.ProjectileClassToUse` and
   `UnderhandProjectileClassToUse` (20112-20116) where the ability has them, else from the first live projectile.
4. For every projectile class not hooked today: actor location against `ProjectileMovementComp.GetMovementStateLocation()`
   (23582) over its flight, to see whether it has the garbage-position fault the four hooked classes had.
5. Do the actor state machines that the script never activates run anyway (a Blueprint could start them)? For Nano
   Sphere, Wave Scan's projectile, Siphon Wave, Dead Zone: `machine.IsActive()` and `GetCurrentStateName()` one second
   after spawn.
6. Does a replaced `JS_BaseProjectile.prototype.OnExplode` get called (section 7)? One counter.
7. Who called `SpawnExplosionActor`, and from where it took the place: not recoverable from the files; the four
   encrypted references in the template Blueprint's graph were not resolved.
8. The third argument of `SetInfiniteAmmo`, the native body of `ShouldItemConsumeAmmoOnActivate`, the native fuse:
   native, not examined.

Probe labels must not be spelled like reflected names (the engine rewrites them in script text sent in).
