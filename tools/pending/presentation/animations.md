# Animation and visual effects: what the original drives, what the standalone range drives

File-only notes, 2026-11-28. Nothing was started, nothing outside this file was written.
Scope: everything a player sees from their own actions and from the bodies in the range, except the enemy's hit
and death presentation (a colleague's) and sounds (another colleague's).

Conventions. Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; a bare number is a
line of it. Image offsets are of `runtime/client-image.bin`. Every claim is marked READ (file and line, or offset),
MEASURED (a log of an earlier run; the log is named) or INFERRED (from what). "Standalone" = net mode 0, the local
controller and both player bodies at role 2 (`mod/configure-native-local.js` 16-19), everything spawned locally at
role 3, `IS_SERVER` and `IS_CLIENT` both true (7981-7983). The owner's build is v60.

## 0. Summary, most important first

1. **Aim arcs and placement previews are very likely not drawn, the puck's throw arc and travel line among them.**
   Every throw and placement preview is a `SpawnTemporaryLocalActorOperation` (9 uses), and that operation refuses to
   run when `IsCosmetic && this.IsAuthority()` (READ 75151-75156; `IsCosmetic` defaults to true, 75145). The machines
   that own them are the player's ability machines, which hold authority in standalone (INFERRED: the bridge only
   puts its interpolation copy on machines whose authority byte +0x31 is set, and it does so for the player's
   machines, `tools/LocalRangeBridge.cpp` 175-182). Users: the puck's throw arc and travel line (16130-16146), every
   thrown grenade's arc (`TP_PredictionLineGroup` 11038-11060), Partition and Prepared Wall previews (12762, 949),
   Twin Mend's heal-target marker (13929), Siphon Wave's arc (33116), the ping marker (27434). Nobody has ever
   looked for them. What `IsAuthority()` returns is not known (the native entries jump out of the image,
   `tools/pending/abilities2/placed-and-targeted.md` 1.2). One read settles it (section 2, item 10).
2. **That an ability works says nothing about whether its montage is seen.** The state machines' montage
   operations keep their own clock: transitions wait on `OnAnimMontageFinished` (wired by a method called
   `onFirstPersonAnimTimerFinished`, 73935-73937), on "relevant notifies" listed in the configuration (16313), on
   `IsMontageCompleted()` (16500) and on `GetCurrentSectionName()` (21493). INFERRED from those names and from the
   server needing the same timing without drawing anything: the flow can advance whether or not a mesh plays the
   montage. So last night's "the throw states got SpawnProjectile" proves the clock, not the picture.
   First-person weapon montages were seen playing on the arms mesh in earlier builds (fire, reload, draw, put-away,
   optic zoom: MEASURED `logs/reload-fidelity-v38b.txt`, `logs/action-interruptions-paced-v40a.txt`). Ability
   montages (30 pawn and 30 item montage operations in the script) and the knife's attack (`bLocalOnly`,
   14306, 14313) have never been sampled.
3. **Fourteen of eighteen ability projectile classes are drawn hundreds of metres from where they fly** (MEASURED
   in `kits1` and `barrier1`: 717 to 985 m, FIRST-PRINCIPLES.md 461 and 509). v60 hooks the projectile display on
   four classes by name. The flight of Pulsefinder's waves, Wave Scan, Hull Mine, Patches, Dazzler, Hyper Dome,
   Vector Wall, Nano Sphere, Glare Burst's and Siphon's waves and the Recon dagger family is invisible to the player.
   The class-chain selector of staged v61 fixes exactly this, and v61 failed for a reason not yet attributed.
4. **Dupe's clone holds an invisible weapon.** `JS_CloneBot.createCosmeticItemActor` gives the clone's hand and
   holster weapon actors a mesh, animation class and cosmetics only `if (!this.HasAuthority())` (READ 38412-38427).
   A locally spawned clone has authority (INFERRED from every locally spawned actor measured at role 3).
5. **What the bridge already restores and was seen working:** the fixed-tick presentation phase and the state
   machines' cosmetic interpolation (v19 onward), the optic zoom (v38), impacts on the world for the player's own
   shots (v40), the swap's screen effect (v41), puck flight drawn where it flies (v30), the flash whiteout
   (v46b/v47a), recoil (v58-v60), the aim sight without the knock (v60). Cue actors appear for Pinnacle and
   Pulsefinder (MEASURED, kits1 `new-classes`). Muzzle flash and the weapon's second effect are switched on by the
   v48 copy but no run has looked at them.
6. **The body the player is not in** has no input of its own: of a player's two bodies only one has
   `FixedTickInputProxy.FixedTickInput` (READ 19339-19343, 19552-19556). Its presentation is local and would follow
   whatever its fixed-tick simulation does (INFERRED), and the bridge's weapon, shot-cue, projectile and aim
   presentation already select by the local player state, not by the possessed pawn, so they would cover it
   (READ `tools/LocalShotPresentation.h` isLocalShotContext, `tools/LocalAimPresentation.h` 25-29). Two things would
   leak to the player's own view if that body ran abilities: camera modifiers (`CameraModifierOperation` adds to
   the local camera under `IS_CLIENT` with no view-target test, 72164-72185) and anything keyed only on
   `IS_CLIENT`.

## 1. How the original drives presentation (shared machinery)

### 1.1 The fixed-tick manager's presentation phase (READ)
- The manager's tick (image+0x2270890) skips two phases when the manager holds authority (manager+0xb80): local
  input collection (jump at 0x2271ffe) and local presentation (jump at 0x2272744) (READ
  `tools/audit-recovery.py` 57-58; `tools/prepare-native-copies.py` 11). A dedicated server presents nothing; a
  client's manager has no authority, so it presents.
- The bridge runs a verified copy of that tick with both jumps removed (`tools/LocalRangeBridge.cpp` 226-242,
  `LocalTickSpec` gates 0x176e and 0x1eb4 in `tools/NativeCopyMetadata.h` 437-438), and the setup step
  `localpresentation` sets every fixed-tick group to local presentation (+0xb8 = 1, +0xb9 = 0) (READ
  `tools/LocalRangeBridge.cpp` 679-699: "Local fixed-tick presentation, distinct from extrapolating a remote actor").
- Per state machine, the Interpolate routine (image+0x3394fb0) returns before all native and script cosmetic
  interpolation when the machine holds authority (+0x31, the test at 0x3395027/0x339502e) (READ
  `tools/LocalPresentationGate.h` 6-10 and the disassembly). The bridge gives every live machine with that byte set
  a table whose Interpolate is a copy without that jump (READ `tools/LocalRangeBridge.cpp` 163-187, 236). This is
  what runs the 23 script `onInterpolate` callbacks (list in 1.4).
- Per view-state component, v60 replaces the step-start routine (image+0x3454df0) on the local player's two bodies
  by a copy that does not take the authority branch, which removed the sight knock (READ
  `tools/LocalAimPresentation.h` 2-29; MEASURED run ver60, FIRST-PRINCIPLES.md 386-391).

### 1.2 State-machine operations that present (READ, counted from the `design:type` declarations)
| operation | uses | what it does | what it tests |
|---|---|---|---|
| `Pawn1P3PMontageOperation` (native `USpectreState1P3PMontagePawnOperation`) | 30 | plays `Montage1P` / `Montage3P` of a `FSpectreState1P3PMontageOperationConfiguration` on the pawn | native, not read; script adds listeners only (73926-73952) |
| `Item1P3PMontageOperation` | 30 | the same on the held item's mesh | `CanRunOperationLocallyBP`: `Montage1P !== null` then the native rule (73986-73993) |
| `Mesh1P3PMontageOperation` | 3 | the same on a named mesh | as above (74006-74013) |
| `Pawn1P3PAnimOperation`, `Item1P3PAnimOperation` | 6 + ? | single animations with a "first person anim timer" | native; item: `Montage1P !== null` (74026-74033) |
| `SpawnTemporaryLocalActorOperation` | 9 | spawns a preview actor while the state runs, destroys it after | `IsCosmetic && IsAuthority()` refuses (75151-75156) |
| `GameplayCueOperation` | 11 | adds a cue while the state runs (adrenaline, swap, thermal vision, melee rumble, Ice Block, Siphon) | native |
| `CameraModifierOperation` | (class 72159) | camera modifier on the local camera | `IS_CLIENT` only (72169, 72178) |
| `AnimationModifierOperation` | (class 71980) | `SpectrePawn.AddAnimModifierTimer` on the fixed-tick clock | none (71988-71997) |
| `HideEquippableItemMeshOperation` | 2 | hides the item mesh in `onInterpolate` | `IsLocalStateHolder()` picks the canonical state (72767-72783) |

### 1.3 Gameplay cues (READ)
The script cue classes test only the target's class, `IsFirstPerson()` and the local view target, never a role:
- `JSGC_PostProcessNotify_Actor` (52930-53044): camera modifier only when `localPC.GetViewTarget() === MyTarget`
  (52960).
- `JSGC_PawnPostProcessCue` (53369-53676): third-person particle effect attached to the body when the target is not
  first person (53503-53510), material blends on 1P and 3P meshes, 1P or 3P sound.
- `JSGC_Flashed` (53156-53267): the flash; HUD overlay, ear ring.
- `JSGC_WeaponGameplayCue` (53846-53933): material parameter blends on the weapon mesh.
- `JS_PawnMontageGameplayCue` (54112-54150): plays the 1P or 3P montage by `IsFirstPerson()` (54133-54141).
- `JS_PawnStaticGameplayCue` (54739-54767): third-person particle effects when not first person.
- `JS_EmitterSpawnerCue` (54001-54009): an emitter at the cue location.
- `JS_SpectreGameplayCueNotify_Actor` (54565-54640): hide for team, alpha in/out.
So a cue that is delivered will draw. Delivery is the question: the shooter's own shot cues needed the bridge's
reroute (v40, `tools/LocalShotPresentation.h`), and screen-effect components needed their network-driver test
answered (v41, `tools/LocalPostProcessPresentation.h`).

### 1.4 Script per-frame presentation (`onInterpolate`, READ)
PreparedWall targeting 912, RC car 2075, Partition wind-down 9848, grenade arc 11071, Partition targeting 12750,
puck arc 16161, adrenaline drain 17703, ADS optic overlay 20981, Patches device 22161, healing bot 22575/22666,
Momentum seeker 25881, Recon ping 28926, Recon sensor 29923, Ice Block 32328, Siphon arc 33080, Hull Mine arming
35164, Pulse scanner 35886, doors 61475/61561, crosshair hiding 72767, spline camera offset 75353, wait-target 75863.

### 1.5 Anim notifies (READ)
`JS_BlendInkSettingsAnimNotifyState`, `JS_BlendMaterialParametersAnimNotifyState`,
`JS_BlendNiagaraSystemParametersAnimNotifyState` (37188-37745), `JS_AnimNotify_TriggerMontage` (78618),
the reload magazine notifies (199480-199519): no role test anywhere; the force-feedback notify tests `IS_CLIENT`
(37766). They run whenever the montage really plays on a mesh.

## 2. Category by category

Each entry: what the player sees; the chain; where standalone stops; status; smallest repair; what a probe records.

### 1. Ability montages on the arms and body (throw, place, inject, wind-up)
- Chain (READ): the ability state configures a `FSpectreState1P3PMontageOperationConfiguration` with `Montage1P` and
  `Montage3P` and hands it to a pawn montage operation, plus a second one for the item (puck throw 16267-16274 and
  16308-16320, generic place group `PlaceObject_PlaceStateGroup` 14890, Prepared Wall spawn 1049-1060, grenade
  wind-up 10877-10895). Flow waits on the operation's own finish and notify
  events (16321-16335) and on its timer (`onFirstPersonAnimTimerFinished` → `OnAnimMontageFinished`, 73935-73937).
- Stops: not established. The only test in script is in the item variant (`Montage1P !== null`, 73987-73993); the
  pawn variant's play rule is native and was not read. INFERRED (from the timer naming and 16313's
  `RelevantNotifies`) that the operation keeps time without a mesh, so the working ability flow of last night is no
  evidence either way. The same native operation does play the 1P reload montage in standalone (item 3), so the
  likely answer is that it plays; INFERRED, not measured.
- Status: unknown.
- Repair: none until measured. If the mesh is not played, the gate is inside the native operation (a class B gate,
  to be found the way the optic and weapon-effect gates were).
- Measure: for every kit slot, on every rendered frame from slot key to end: `pawn.GetMesh1P().GetAnimInstance()
  .GetCurrentActiveMontage()` and `Montage_GetPosition`, the same on `pawn.Mesh`, and on
  `item.GetItemMesh().GetAnimInstance()`; next to it the operation's `MontageConfiguration.Montage1P`,
  `IsMontageCompleted()` and `GetCurrentSectionName()` (script-callable: 21492-21493, 16500). Pass: the arms anim
  instance shows the operation's `Montage1P` while the operation is active and its position advances.

### 2. Ability item montages (the grenade, device or disc in the hand)
- Chain (READ): `Item1P3PMontageOperation` (30 uses), `ItemThrowAnim`, `ItemCookAnim`, `ItemWindupThrowAnim`.
  `HideItemMeshOperation` hides the item after release (16336, 16362).
- Stops: unknown; same native rule as 1.
- Status: unknown.
- Repair: as 1.
- Measure: as 1, on the item's mesh; plus `item.GetItemMesh().bHiddenInGame` per frame during release.

### 3. First-person weapon animation: fire, reload, draw, put-away, optic zoom
- Chain (READ): reload: `ReloadAnimOperation` (pawn montage op) with `PlayerMontages.FirstPersonMontage` and an item
  op (21416-21432); fire and draw/put-away are native weapon states (`GetCurrentState()` 4 idle, 5 fire, 6 reload,
  2 put-away: MEASURED in the logs below). Optic zoom: the weapon's own tick, which skipped its visual zoom under
  authority; the bridge runs a copy without that skip (`tools/LocalWeaponPresentation.h` 2-4, gate 0x34310a4).
- Stops: should work. MEASURED on Mesh1P: `AN_Pistol_SemiAuto_Fire_1P_Montage`, `..._Reload_1P_Montage`,
  `..._WeaponDraw_1P_Montage`, `..._WeaponPutAway_1P_Montage`, the same for the suppressed rifle, sniper and knife
  draw, `AN_AR_Heavy_ADS_OpticZoomIn/Out_ADD_1P_Montage` (`logs/reload-fidelity-v38b.txt`,
  `logs/action-interruptions-paced-v40a.txt`). The player reported on November 3 that reload, equip and zoom
  animations were intermittent (SPECTRE-MERGED.md 40); zoom was fixed in v38; nothing has sampled these since the
  pacing change of v58.
- Status: works (measured), on v38 to v40.
- Repair: none known.
- Measure: the v38b reload probe (`runtime/test-original-reload-fidelity.js`) re-run on v60 for each of the 19
  guns: per frame the Mesh1P montage name and position across fire, reload, draw and put-away; count the actions
  where the expected montage never appears or its position stalls for more than two frames.

### 4. Knife attack
- Chain (READ): `MeleeAttackState` plays the attack montage with `bLocalOnly = true` (14302-14314); the hit window is
  computed from fixed-tick frames (14351-14359), not from the montage.
- Stops: unknown. What `bLocalOnly` tests is native. Only the knife's draw and put-away have been seen
  (MEASURED `logs/action-interruptions-paced-v40a.txt`).
- Status: unknown.
- Repair: none until measured.
- Measure: knife equipped, Fire pressed three times 0.6 s apart; per frame the Mesh1P montage name and position.
  Pass: the three attack montages of `MeleeItem.getAttackMontageData(i)` appear in turn.

### 5. Weapon inspect
- Chain: no inspect montage, input or state exists in the script (READ: the only "Inspect" names are the locker UI,
  164158-189107).
- Status: unknown. If the build has one, it is native or Blueprint.
- Measure: the weapon's reflected properties for a montage named like inspect (the v38b fidelity inventory already
  lists weapon functions; extend it to montage-typed properties).

### 6. Aiming down sights: sight, field of view, optic overlay
- Chain (READ): `UWeaponADS_SM`; overlay widget in `onInterpolate` when the view target's player state is the owner's
  (20981-21001); the sight eases with `GetADSFrac` fed by the presentation phase.
- Stops: works. MEASURED v38 (optic transitions), ver60 (sight without the knock, 0 of 282 frames backward,
  FIRST-PRINCIPLES.md 386-391).
- Status: works (measured).

### 7. Recoil: view kick and gun kick
- Chain (READ): firing event image+0x343fb70 sends the view impulse; the bridge's copy removes one authority jump
  (0x343fd42) (`tools/prepare-native-copies.py` 37; weapon-effects-candidate.json `viewEvent`).
- Status: works (measured): ver58 to ver60 recordings follow the authored list (FIRST-PRINCIPLES.md 306, 390).

### 8. Muzzle flash and the weapon's second effect (probably the shell or smoke)
- Chain (READ): the weapon's effects update (image+0x34340b0) updates two Niagara components (weapon+0x1568 and
  +0x14e8) and skipped both under authority; v48 onward runs a copy without that skip (0x3434341, `74 10` → nop)
  (`runtime/offline-restoration/weapon-effects-candidate.json`). The muzzle system is `NS_MuzzleFlash_Pistol` for the
  pistol and the weapon carries Blueprint events `OnFireStartMuzzleFX`, `OnFireStopMuzzleFX` (MEASURED property dumps
  `logs/gun-presentation-v49a.txt`, `logs/fidelity-inventory-v38b.txt`).
- Stops: should work. The evidence file itself says it is "not evidence that muzzle/fire state events reach these
  components". What the second component draws is not known (INFERRED shell or smoke from there being two).
- Status: should work (read).
- Measure: after each of ten shots, within 50 ms: for every `UNiagaraComponent` of the weapon,
  `GetAsset()` and `IsActive()`; also whether the weapon's dirty flag (+0x153c, set by the firing event at
  0x343fc26) is cleared by the next frame. Pass: the muzzle component is active after every shot.

### 9. Tracers and impacts on the world from the player's shots
- Chain (READ): the weapon raises `GameplayCue.Weapon.BulletTrail` and `GameplayCue.Impact.WeaponInstant`
  (55472-55520); under authority the cue manager queues them for a replication proxy a standalone game lacks; the
  bridge routes only the local player's shot context through the manager's own local delivery (slot 0x2d0, executed
  type 2) and runs copies of the impact and trail handlers without their authority skips
  (`tools/LocalShotPresentation.h` 31-60, gates in `tools/NativeCopyMetadata.h` 1587, 1623).
- Stops: works for the world. MEASURED: `NS_BulletSquib_Concrete` activated at the hit (SPECTRE-MERGED.md 44);
  cue census ver59 `hits1`: 22 trail and 11 impact cues handed over for 11 shots (FIRST-PRINCIPLES.md 267).
  Not measured: whether the trail is drawn; impacts on the dummy are the colleague's.
- Status: works (measured), impacts; trails should work (read).
- Measure: `cuecensus` during five shots at a wall plus, per shot, the active pooled Niagara components whose asset
  names contain `Trail` or `Tracer`.

### 10. Aim arcs and placement previews of abilities
- Chain (READ): every thrown ability and the puck have a prediction-line group whose
  `SpawnPredictionSplineOp` is a `SpawnTemporaryLocalActorOperation` (grenades 11059-11060, puck 16138-16146 with a
  second one for the travel line). Targeted placements use the same operation for their preview (Partition 12762,
  Prepared Wall 949/953, Twin Mend's target marker 13929, Siphon 33116, ping 27434).
- Stops: `CanRunOperationLocallyBP` returns false when `IsCosmetic && this.IsAuthority()` (READ 75151-75156). On a
  client the player's machine is not the authority, on the server it is, so the preview is drawn on the client only
  (INFERRED from that line and the operation's comment). In standalone the player's machines carry the authority
  byte (READ: the bridge's interpolation copy is installed exactly on those, `tools/LocalRangeBridge.cpp` 175-182),
  so if `IsAuthority()` reads that byte the preview is never spawned. That last step is INFERRED.
- Status: broken (inferred).
- Repair (game's own code, one condition answered as a client would): in a range-setup adapter, replace
  `SpawnTemporaryLocalActorOperation.prototype.CanRunOperationLocallyBP` with a function that, in net mode 0 and when
  the operation's `StateMachine.OwnerPawn` belongs to the local player state, returns
  `Object.getPrototypeOf(SpawnTemporaryLocalActorOperation.prototype).CanRunOperationLocallyBP.call(this)` (the
  native rule the original reaches on a client), and otherwise calls the original. Stand-in part: only the answer to
  "is this the authority", based on the client's role in the original. A prototype replacement of a script method
  is honoured when native code calls it for script classes (MEASURED: the `OnExplode` counting wrapper was called
  for the ten script-class explosions, FIRST-PRINCIPLES.md 464); these operations are script classes, not Blueprint
  subclasses (READ 75142).
- Measure: puck equipped and held in targeting 1 s; then a grenade; per 100 ms:
  `sm.PredictionLineGroup.SpawnPredictionSplineOp.SpawnedActor` (null or actor), the operation's `IsAuthority()`,
  `IsLocalStateHolder()`, `CanRunOperationLocallyBP()`, and the classes of new actors deriving from
  `AProjectilePredictionSplineActor` or `JS_SplineMeshActor`. Broken if `SpawnedActor` stays null and
  `IsAuthority()` is true.

### 11. The puck: throw, flight, trail, landing disc, recall, swap
- Throw montage: as item 1 (16267-16320). Unknown.
- Arc and travel line: item 10. Broken (inferred).
- Flight: the display copy selects the main simulated state (v30). Works (MEASURED within 0.0000153 units,
  SPECTRE-MERGED.md 66, 63, 51).
- Trail: `NiagaraTrail` coloured under `IS_CLIENT` (68127-68133) and handed to the projectile proxy
  (`HandleProjectileProxyAssigned_BP`, 68136-68140). Should work (read); never looked at.
- Landing disc and recall: the disc is spawned by the stand-in for the stripped `SpawnRedeployDiscForPlayer`
  (`mod/restore-local-puck.js`, original 70483); its `DeployState.onEnterState` calls the Blueprint
  `SpawnClientEffects(..., ShouldShowRecallFX(), ...)` with no role test (42077-42106, 42390-42407), success calls
  `BP_OnRecallSuccess(ShouldShowRecallFX())` (42378). Should work (read); the redeploy itself is MEASURED, its
  effects are not.
- Swap and its screen effect: swap cues `GameplayCue.DualLife.Swap.Full/.Electricity/.Flash` from
  `GameplayCueOperation`s (19450-19453); the post-process component's network-driver test answered by the bridge
  (`tools/LocalPostProcessPresentation.h`). Works (MEASURED v41b, chromatic distortion seen, SPECTRE-MERGED.md 46).
- Measure for trail and disc: during a throw, `projectile.NiagaraTrail.IsActive()` and the proxy's components; after
  landing, the disc's Niagara and mesh components `IsVisible()`/`IsActive()` every 100 ms until it is destroyed.

### 12. Flight of the other ability projectiles
- Chain (READ): the same display copy, installed only from a hook on script `ReceiveBeginPlay`; v60 hooks four
  classes by name (`tools/LocalProjectilePresentation.h` 8-12 describes the v61 change; FIRST-PRINCIPLES.md 414).
- Stops: MEASURED, classes without the hook are drawn 717 to 985 m from their simulation (Pulsefinder's waves up to
  858 m; Wave Scan, Hull Mine, Patches, Dazzler, Hyper Dome) (FIRST-PRINCIPLES.md 461, 509).
- Status: broken (measured; listed as read from the record).
- Repair: the class-chain selector of v61 alone (every script `ReceiveBeginPlay` of a class deriving from
  `AbilityProjectile`, 18 found and hooked in run ver61), behind its own switch, without v61's image-table switch,
  as FIRST-PRINCIPLES.md 501 already plans. All game code.
- Measure: the kit probe's drawn-versus-simulated distance per projectile class, with the hook on and off in one
  entry. Pass: largest drift under 100 cm for every class.

### 13. Placed devices, walls, traps and their own per-frame visuals
- Chain (READ): state machines on the spawned actor with `onInterpolate` (Partition wind-down 9848, Patches 22161,
  Momentum seeker 25881, Recon sensor 29923, Ice Block 32328, Hull Mine arming 35164, pulse scanner 35886).
- Stops: their machines get the bridge's interpolation copy only when the bridge's object walk reaches them, a full
  pass every 750 ms (READ `tools/LocalRangeBridge.cpp` 198-217). So the first frames, up to 750 ms, of a newly
  spawned actor's cosmetic interpolation are skipped (INFERRED from the cadence; a timer bar or a bank rotation
  would sit still for that time).
- Status: broken (inferred), for the first ≤750 ms only.
- Repair: install the copy on the machines of an actor when the projectile begin-play hook or the explosion-actor
  adapter sees it, instead of waiting for the walk. Bridge code only; the copy is the existing one.
- Measure: for one Hull Mine and one Partition wall, the frame number of the first `onInterpolate` call (counting
  wrapper on the state's prototype) against the actor's spawn frame.

### 14. Gameplay cue actors of abilities (their visuals)
- Chain: section 1.3.
- MEASURED (kits1 `new-classes`): Pinnacle `GC_Soldier_Adrenaline_HealOverTime_C`, `GC_Soldier_Adrenaline_Lifetime_C`,
  `GC_SoldierAdrenaline_ThermalVision_C`, `GC_FlashBlend_C`; Pulsefinder `GC_Recon_Detected_C`. The cue tags appear
  on the bodies (`GameplayCue.Ability.Soldier.Adrenaline.*`, `GameplayCue.Effects.Flashed`,
  `GameplayCue.Ability.Recon.Detected`).
- Not seen: any cue actor or `GameplayCue.*` tag for the Swarm Grenade's poison on the dummy, although the dummy
  carried `Ability.Status.Burning` and `Ability.Status.Effect.Negative.Poisoned` and lost health (kits1 Guardian
  slot 2); none for Hidden Grasp, Partition, Dead Zone, Recon Wing, Hull Mine, Arc Sentry, Hyper Dome, Dazzler,
  Hex Barrier. Either those effects carry no cue, use a static cue (no actor, no tag), or the cue is not delivered.
- Status: works (measured) for Pinnacle and Pulsefinder; unknown for the rest.
- Measure: per slot, run `cuecensus` (it logs effect cue requests and handed cues, `tools/LocalDiagnostics.h`
  164-225), and read the cue list of every effect class found on a target
  (`effectClass.GetDefaultObject().GameplayCues`). Classes to look for: any `GC_*` actor, and handled tags under
  `GameplayCue.Ability.*`, `GameplayCue.Effects.*`.

### 15. Screen effects of the local player
- Flash: works (MEASURED whiteout and clear, SPECTRE-MERGED.md 25; kits1 `Effect.Flashed` on player and dummy).
- Adrenaline drain and thermal vision: `onInterpolate` sets the MPC `Drain` when first person (17703-17706); the
  thermal-vision cue actor appeared (MEASURED). Should work (read) for the picture.
- Swap distortion: works (measured, item 11).
- Toxin/poison while standing in it: a pawn post-process cue if the effect carries one (INFERRED); never measured.
  Unknown.
- Damage direction indicator: `ClientShowDamageDirectionIndicator` is a client function (79450) with one script
  caller, the watcher sentry (36726); for weapon and grenade damage the sender was native or server code
  (INFERRED from the client-call shape and the single caller). The player's own "I was hit" handler runs only when
  the player state is not the authority (81756). Broken (inferred) for self-damage; rarely seen in the range.
- Measure: stand in the toxin sphere 2 s: camera modifiers on `PlayerCameraManager` (class names) and post-process
  cue components started (the bridge already logs "Original local screen cue started", 64 lines max).

### 16. Dupe's clone: held and holstered weapon
- Chain (READ): `JS_CloneBot.initializeWeaponActors` → `createCosmeticItemActor` (38380-38427): mesh, ink settings,
  anim class and weapon cosmetics are applied only `if (!this.HasAuthority())` (38415).
- Stops: the clone is spawned locally (`BP_SpectreClone_C` with `BP_Spectre_AI_Clone_Controller_C`, MEASURED kits1),
  so it has authority (INFERRED: every locally spawned actor measured had role 3). Its two weapon actors exist with
  no mesh.
- Status: broken (inferred).
- Repair: wrap `JS_CloneBot.prototype.createCosmeticItemActor`: call the original; when net mode is 0 and
  `this.HasAuthority()`, run the same four statements of 38416-38425 on the returned actor. Stand-in part: only the
  branch condition. INFERRED that a JS-to-JS call (`this.createCosmeticItemActor` from 38385) reaches the replaced
  prototype method.
- Measure: after Dupe, `clone.HasAuthority()`, `clone.WeaponActor.ItemMesh.SkeletalMesh`,
  `clone.HolsteredWeaponActor.ItemMesh.SkeletalMesh` (null when broken).

### 17. Dupe's clone: its body animation
- Chain (READ): `SetBotParameters` and `updateBotAnimations` (38467-38517) set idle, run, walk, crouch sequences from
  the held item; `FixedTick` adds forward input (38571-38588). No role test on the animation path.
- Status: should work (read). Not measured.
- Measure: clone's `BodySkeletalMesh.GetAnimInstance()` class, the clone's speed, and `OwnerItemRunningSequence`
  non-null, during its 5 s life.

### 18. Third-person animation of the body the player is not in (see section 3)
- Status: unknown.

### 19. The dummy's own presentation, apart from hits and death
- Chain: Blueprint `BP_Spectre_Bot_ShootingRange_Dummy` on `BP_Spectre_Pawn_FT` (MEASURED owners in
  `logs/dummy-blueprint-v42d.txt`); it binds `ViewStateComponentUpdate`, `OnAvatarStateSet`, `CustomStencilChanged`,
  "Event Teleport In/Out" (same file). Its fixed-tick group gets local presentation like every group (item 1.1).
  The aim fix of v60 is deliberately not on its view state (READ `tools/LocalAimPresentation.h` 22-23).
- Stops: nothing read stops it. "Teleport In/Out" belongs to its respawn and is left to the colleague.
- Status: should work (read).
- Measure: `dummy.Mesh.GetAnimInstance()` class and its active montage every 100 ms for 5 s while not hit.

### 20. Anim-notify effects inside montages (ink, material, Niagara blends)
- Status: should work (read), whenever the montage plays (no gate, section 1.5).

## 3. The body the player is not in (the next goal)

What its picture is made from (INFERRED unless marked):
- **Position and pose:** its own fixed-tick simulation, presented locally (every group set to local presentation,
  READ `tools/LocalRangeBridge.cpp` 690-695). There is no replicated snapshot behind it in standalone; whatever the
  simulation does is what is drawn.
- **Body animation:** the native third-person anim instance `USpectreCharacterAnimInstance3P` on `pawn.Mesh`, which
  has an inactivity timer the redeploy clears (READ 42353-42355). Its inputs (speed, in air, crouch, aim) are native
  and Blueprint, not on disk. INFERRED that it reads the movement component and view state of the same pawn.
- **Montages:** the 1P/3P choice of the montage operation is native; the script's own montage cue chooses by
  `IsFirstPerson()` (READ 54133-54137). INFERRED: a body that is not the view target plays `Montage3P`.
- **Weapon and shot presentation:** selected by the local player state, so it covers both bodies: weapon tick,
  effects and firing copies are put on every weapon whose avatar belongs to the local player state
  (READ `tools/LocalRangeBridge.cpp` 83-95, 171-174); shot cues by the shooter's player state
  (READ `tools/LocalShotPresentation.h` 15-24); projectile display by the owner pawn's player state (v61 source;
  in v60 by class name); aim fix on both bodies (READ `tools/LocalAimPresentation.h` 25-29).
- **Input:** none. Only one of a player's bodies has `FixedTickInputProxy.FixedTickInput`; the swap code reads input
  from whichever has it (READ 19339-19343, 19552-19556). So the body follows input only if input is written into
  that body's own fixed-tick input, the path the controller's input takes, and the bridge's input phase walks every
  group whose input object is enabled (READ `tools/LocalRangeBridge.cpp` 410-420). `AddMovementInput`, which the
  game's own clone uses (38485, 38581), is a different pawn class (`JS_CloneBot` extends `ASpectreStatefulPawn`,
  38267) and is not evidence for the player pawn.
- **Aim offset:** for a pawn without a controller the engine's base aim rotation falls back to a replicated pitch
  a standalone game never writes (INFERRED from engine behaviour); probe below.
- **Would leak to the player's view if that body ran abilities:** `CameraModifierOperation` (IS_CLIENT only,
  72164-72185), the adrenaline MPC write if `IsFirstPerson()` were wrongly true (17704), `PlaySound1P3POperation`
  (the sound colleague's). Cues and post-process effects are keyed on the local view target and would not leak
  (READ 52960, 53173).
- **Measure:** on the inactive body, every 100 ms for 3 s while the player walks: `pawn.Mesh.GetAnimInstance()`
  class, `pawn.IsFirstPerson()`, `pawn.FixedTickInputProxy.FixedTickInput` (expected null),
  `pawn.GetBaseAimRotation()`, `pawn.GetVelocity()`, the 3P active montage; and once, the role and the authority
  byte (+0x31) of its avatar's ability machines.

## 4. Cross-cutting

- **Two rules decide most of what is not drawn:** a cosmetic operation that refuses the authority (item 10) and a
  client branch written `if (!HasAuthority())` (item 16). A full sweep of the script for both shapes found these
  two only among the presentation paths: the other `!HasAuthority()` returns (28425, 40636, 40648, 63904, 79084,
  80588, 81030, 81049, 81092, 83473) guard server work, which runs (READ).
- **Measure pictures, not flow.** Every ability measurement so far reads state machines, tags, actors and health.
  None reads an anim instance, a Niagara component's activity or a preview actor. The tests also run off screen
  and silenced, so nobody has looked. A per-frame presentation sampler (montage per mesh, active Niagara components
  of the weapon and the ability actors, preview actors) beside the kit walk would cover items 1, 2, 8, 10, 11, 13
  in one run.
- **Prototype replacement as the repair tool for script gates.** Items 10 and 16 are one condition each in script
  classes; the project has a measured precedent that native calls reach a replaced script prototype method
  (FIRST-PRINCIPLES.md 464) and a working adapter of that kind (`mod/restore-local-screen-effects.js`).

## 5. Open questions, and the read that settles each

1. What `USpectreStateOperation::IsAuthority()` returns for the player's ability machines in standalone: call it
   on `PredictionLineGroup.SpawnPredictionSplineOp` during puck targeting (item 10).
2. Whether the native pawn montage operation plays on the mesh under authority, and what `bLocalOnly` tests:
   sample the anim instances during throws, placements and knife attacks (items 1, 4).
3. Whether the Swarm Grenade's poison effect carries a cue: read its effect class's `GameplayCues` (item 14).
4. Whether the muzzle flash component is active after a shot (item 8).
5. Whether the 750 ms wait for the interpolation copy is visible (item 13).
6. What the third-person anim instance of an unpossessed body reads for aim (section 3).
