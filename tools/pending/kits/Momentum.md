# Vector Dynamics (Sponsor_Momentum): Dual Amp, Vector Wall, Nano Sphere

File-only research, November 29, 2026. Nothing was run, and no existing file was changed. Bundle line numbers refer to
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Labels: READ (file:line), MEASURED
(a recording or log), INFERRED (and from what).

Recordings used: `logs/feel-names1-kit-names-Sponsor_Momentum.json` (latest, v65), and the same walk in `wide1`, `wide2`,
`v63all`, `v63swap`, `death65b` and `sound65`. All seven agree slot for slot: the same states, the same new classes,
drift within 1 percent (MEASURED, compared with an inline reader). The sound table is
`logs/feel-names1-script-2-sound-names-stop.json`. The bridge log is `logs/range-bridge.log`.

The v60 crash: this kit ended the game in v60 (game+0x30e365e, `tools/pending/bridge-v62/notes.md` 155). Every walk
from v63 on completed with the game still running (MEASURED in the seven recordings above, `"done":true,"why":"finished"`).
Which of the three items set it off was never established, and it no longer matters for this note.

Why the probe scores 0/3: the verdict "effect" counts only an effect actor, a shield, a tag that comes on the dummy, a
loss of health or armour on the dummy, or a heal (READ `tools/pending/kits/walk-facts.txt` 69). A buff on oneself, a
moving wall, or a ball that never latches on scores nothing.

## Slot 0, Primary: Dual Amp (BP_Momentum_Reflection_Equipment_C, GA_Momentum_Primary_Reflection_C > JSGA_Reflection)

**Original (READ).**
- `K2_ActivateAbility` starts `ReflectionSM` in 'Activating' (25252). The activation montage runs.
- When the montage finishes, the ability commits with `commitAbility('initial')` (24638). With a second body it goes to
  'SpawningMarker' (24644), and with one body to 'Waiting'.
- SpawningMarker places `DummyActor`, a `JS_ReflectionPointActor`, at the owner's feet plus 50 (24686). It sets the
  marker's life to InitialDuration plus ShutdownDuration (24701) and moves to 'ReactivateAllowedOnFirstBody'.
- That state is in the group ActiveOnFirstBody (24712-24760):
  - the owner gets `SpeedUpGameplayEffect` (24714) for InitialDuration (24729);
  - a widget shows "USE AGAIN TO SUMMON SPECTRE" with a countdown;
  - an enemy kill refreshes the buff and the timer (24718, 24732-24739).
- Pressing the slot key again (24782, 24795-24810) teleports the uncontrolled second body to the marker. This happens
  at the montage notify 'TriggerTeleport' (24853), through `LibDuality.TryDeployPawnToLocation`, the WarpIn cue and the
  teleport sound (25296-25309). The ability then activates on the second body by the gameplay event `SecondBodyMoved`
  (24855). There it goes to 'ReactivatedOnSecondBody' and the second body gets the same buff (25121-25162).
- If the first body dies, the event `FirstBodyDied` (24790) puts the second body's ability in
  'ReactivateAllowedOnSecondBody'. Pressing Primary there teleports that body itself.
- The marker plays its begin sound and the loop 'Momentum_ReflectionPoint' under IS_CLIENT (26385-26390).

**Here (MEASURED, names1 slot 0).**
- At 1304 ms the machine is running in 'ReactivateAllowedOnFirstBody' and commit was counted once.
- New actors: `BP_Momentum_ReflectionPoint_C` x1 (the marker) and `GC_Momentum_FireRateUp_C` x3.
- Tags that came on self at 1305: `Ability.Status.Effect.Positive.Amped`, `GameplayCue.Ability.Momentum.FireRateUp`
  and `...FireRateUp.Weapon`.
- The state was held through the end of the slot (6905).
- The tags went at 9309, about 8 s after they came, inside the next slot. INFERRED: this is the end of ReflectionTimer
  (InitialDuration is a Blueprint default, not read).
- Sounds: the loop 'Momentum_ReflectionPoint' was asked for once and came back playing, and the one-shot
  'S_Reflection_CanHitGround' played once (sound table). INFERRED by name that the one-shot belongs to this item.
- Charges 1 -> 1: the range gives infinite ammunition (bundle 51853, FIRST-PRINCIPLES "The range's own rule").
- The walk never presses the slot key a second time, so the teleport was never tried.

**Where it stops.** It does not stop. The first half (marker, buff, timer, sounds) runs to the end of what the walk
asks for.
- Cause: WORKS-PROBE-BLIND. The effect is a buff on oneself plus a marker, and the verdict counts neither.
- Mechanism tag: `self-buff-probe-blind`.
- Not exercised: `teleport-needs-second-press`.
- Not established: whether `OnPlayerKilledEnemy` is ever broadcast here. It is a native delegate that no script
  broadcasts (grep: only listeners at 482, 24718, 25130). The server's kill handlers are not called in standalone
  (FIRST-PRINCIPLES "On a kill none of these is called"), so the kill refresh of the buff is likely dead (INFERRED).
  Tag: `kill-event-server-only`.

**Adapters.** None is needed for what was seen. The marker's loop plays without one: it is a direct
`LibAudio.playLoopingSound`, not an operation.

**Recovery.** Nothing is needed for the part that was exercised (NOTHING-NEEDED). For the kill refresh, nothing should
be done until a dummy kill is shown not to fire `OnPlayerKilledEnemy`. If it does not fire, the stand-in would belong
with the kill-feed work (`tools/pending/presentation3/kill-feed.md`), not with this kit.

**Test.**
- Same walk, plus a second press of PrimaryEquipment 1.5 s after the first read.
- Read for both bodies: location before and after; distance of body 1 to the marker's `getLocation()`; body 1's
  Reflection machine state (expect ReactivatedOnSecondBody); body 1's tags (expect Amped).
- Read new classes (a WarpIn cue actor) and the sound table (teleport-from and teleport-to events).
- Count self-tags such as Amped as an effect for self-buff items.
- For the kill refresh, kill the dummy while Amped and read whether the Amped tag's remaining time is reset.
  This needs a reader for the effect's remaining time, which the probe does not have.

## Slot 1, Secondary: Vector Wall (BP_Momentum_Secondary_LightWall_Equipment_C, GA_Momentum_Secondary_LightWall_C > JSGA_Moving_Wall)

**Original (READ).**
- `K2_ActivateAbility` starts `WallSM` in 'ChooseWall' (24519). Inputs are suppressed before combat (24360).
- Fire commits 'slow' (24378): speed 225, life 10. AltFire commits 'fast' (24384): speed 450, life 6 (24509-24518).
- 'SpawnWall' places `WallTargetActor` 175 cm ahead along the flat forward and 50 cm up (24424-24433), yaw only.
- `onActorSpawned` does the following:
  - sets the life span (24443);
  - posts a team voice line;
  - shoots the wall as a projectile along the instigator's flat forward at the chosen speed (24455);
  - plays `ThirdPersonFireAudio` under IS_CLIENT (24459).
  When the montage finishes, the machine exits.
- The wall `JS_MovingWall` (26199-26346) does this in the script:
  - minimap icon under IS_CLIENT (26218-26225);
  - updates its looping sound in the tick if one is playing (26233);
  - a grow-in of its mesh to (0.2, 6, 3) over 1 s when `updateInitialSize` is set (26236-26246);
  - plays its end sound in `OnBeginShuttingDown` (26251-26255);
  - destroys itself on round reset.
- The script has no overlap, damage or effect on pawns. Whatever else the wall does (blocking sight or shots) is in the
  Blueprint `BP_Momentum_LightWall_C` or its mesh collision, which is not on disk (INFERRED: no Momentum Blueprint
  appears in `logs/range-objects.tsv`).

**Here (MEASURED, names1 slot 1).**
- States: None > ChooseWall at 8304, then None from 9205. SpawnWall fell between two samples.
- At 8509 the projectile `BP_Momentum_LightWall_C` (chain BP_Momentum_LightWall_C > JS_MovingWall > JS_BaseProjectile),
  role 3, life 10.95, not exploded and not destroyed by the end of the slot. That is expected: it lives by its life span.
- `drift-max` 95549 cm at 12109 ms. The other six runs show 94495 to 96076.
- Commit once. No tag on the dummy. Dummy health 78 -> 78.
- The one-shot 'S_LightWall_NanoBotsLeaveDevice' played once. INFERRED by name that it is `ThirdPersonFireAudio`
  (24459).
- No 'Momentum_LightWall' or 'Momentum_LightWall_Fast' loop was asked for (the sound table's loops).

**Where it stops.** The ability's script runs to its end: the wall is made and shot. What is wrong is in two places.
1. The wall is drawn about 955 m from where it is simulated. The probe measures the actor's location against the
   movement component's own position, at which the mesh is drawn (READ `mod/probe/kit-abilities.js` 358-369, bundle
   23582).
   - This is the garbage-position fault of projectile classes the bridge's display hook does not cover
     (FIRST-PRINCIPLES 414, 461, 509).
   - The build in use hooks four classes by name: JS_RedeployThrow_Projectile, JS_GrenadeProjectile,
     JS_Soldier_FlashProjectile and JS_Soldier_SplinterSubProjectile (MEASURED, `logs/range-bridge.log` 106792-106795;
     READ `tools/LocalProjectilePresentation.h` 7-11).
   - `JS_MovingWall` overrides `ReceiveBeginPlay` (26216), so it is not covered
     (`tools/pending/abilities2/placed-and-targeted.md` 4.2). INFERRED: the player does not see the wall where it is.
   - Mechanism tag: `projectile-display-unhooked`.
2. The wall's own start and end presentation is never set off. Traces (READ):
   - `startLoopingAudio()` (26261) has no caller anywhere in the bundle.
   - The wall's `bIsFastWall` (26207) is never set. The ability's `initWallData` (24419-24423) sets only the state's
     own field.
   - `updateInitialSize` is never set true (26212, 26236, 26244).
   - `BeginAudioEvent` is declared (26283) and never read.
   - `isShuttingDown` is written (26252) and never read.
   - The wall's `MulticastOnBeginShuttingDown` (26248) and its `ShutdownDuration` (26209) have no caller or reader.
   - Siblings with these lines still in place: the same sponsor's `JS_ReflectionPointActor` plays its begin sound and
     loop in `ReceiveBeginPlay` under IS_CLIENT (26385-26390); `JS_Momentum_SeekerProjectile`'s ShuttingDown state calls
     `MulticastOnBeginShuttingDown` and destroys after `ShutdownDuration` (25872-25881).
   - Not established: whether the missing caller was a server line or was cut for another reason.
     `startLoopingAudio` has no UFUNCTION decorator, so a Blueprint could not have called it (INFERRED from the
     decorator lists 26268-26340).
   - Mechanism tag: `actor-start-lines-stripped`.

Class for the slot: WORKS-PROBE-BLIND for the gameplay the script describes, with the two defects above. Against a
static dummy, a moving wall with no scripted effect on pawns can show nothing the verdict counts.

**Adapters.**
- The explosion-actor step does not apply: the wall never explodes and names no effect actor (`effect none`).
- The all-operation-sounds step does not apply: the wall's sounds are direct `LibAudio` calls, not state operations.
- The display hook is native (the bridge), and v65 covers four classes. v61's class-chain selector covered all 18
  ("installed on 18 of 18", FIRST-PRINCIPLES 495), but that build ended the game, and which of its two changes did it is
  not established.

**Recovery.**
1. Display (SIBLING-IDIOM). The bridge's own display initialization put on `JS_MovingWall` (and
   `JS_Momentum_SeekerProjectile`) by name, the way the four were fixed. This is not the v61 class-chain selector. It
   lets the game's own display copy place the mesh. It is a bridge change, so it would be staged and proven in a run
   of its own.
2. Start and end presentation (INFERRED). The method bodies show what was done, but no line shows who called them or
   when. A stand-in would have to:
   - set `bIsFastWall` from the speed the ability chose;
   - set `updateInitialSize` and call `startLoopingAudio()` after the wall's begin-play;
   - call `MulticastOnBeginShuttingDown()` `ShutdownDuration` before the life span ends.
   It would be modelled on 26385-26390 and 25872-25881. Under the owner's rule this waits for their word, like the
   trap's trigger.

**Test.**
- Same walk.
- Read `drift-max` (expect under 100 cm with the display fix).
- Read the wall's location against the player at 0.5 s steps (expect about 225 cm/s along the facing).
- Read `GetLifeSpan()`, and the sound table for the 'Momentum_LightWall' loop and the wall's end event.
- Read the mesh's relative scale at 0.2, 0.5 and 1.2 s (the grow-in).
- Add a right-press variant for the fast wall (expect 450 cm/s, life 6).
- Whether the wall blocks the dummy's sight or shots cannot be shown against a static dummy that does not shoot.
  A hit trace through the wall from the player is the nearest reading.

## Slot 2, Tertiary: Nano Sphere (BP_Momentum_Tertiary_LightningBall_Equipment_C, GA_Momentum_Tertiary_LightningBall_C > JSGA_ThrowProjectile)

**Original (READ).**
- The shared throw machine (`ThrowSM` 'Equipping', 20066-20068) throws `GAP_Momentum_LightningBall_C`, a
  `JS_Momentum_SeekerProjectile` (25978-26174).
- The ball has 40 health and ignores its own team (25989-25991). It can be shot; damage plays a sound and multicasts
  `OnBallDamaged` (25647-25652).
- Its machine `SeekerSM` (`SeekerProjectileSM` 25976) has these states:
  - StartingUp (25668-25684): overlap off; goes to Seeking when the native `OnProjectileInitialInterpolationCompleted`
    fires.
  - Seeking (25692-25802): overlap sphere on; 6 s timer to ShuttingDown; on a begin-overlap with an enemy player pawn
    it attaches if there is line of sight and it is within the sphere's radius (25769-25795). Attaching stops the ball,
    sets the replicated `trackedPawn` and goes to Draining. A fixed tick retries the overlappers it remembers. It draws
    the minimap trail under IS_CLIENT.
  - Draining (25816-25864): a smaller shot sphere; shows the 'OnActive' components and hides the 'PreActive' ones;
    plays the loop 'Momentum_LightningBall_Attached'; after 2.5 s goes to ShuttingDown. It owns a
    `PawnGameplayEffectOperation DrainEffectOp` (25862).
  - ShuttingDown (25867-25889): no collision; `MulticastOnBeginShuttingDown`; destroyed after 1 s.
- Group Active_Group: the loop 'Momentum_LightningBall'; when all of the owner's bodies die it goes to ShuttingDown.
- On a client, the tick draws the tether beam's spline to `trackedPawn`'s waist (26006-26013).
- The player sees a ball that flies, sits and seeks for up to 6 s, latches onto an enemy in reach with a beam, drains
  for 2.5 s with its own loop, then winds down.

**Here (MEASURED, names1 slot 2).**
- The throw machine ran: None > Equipped > None.
- The projectile `GAP_Momentum_LightningBall_C` appeared at 15710 (chain ... > JS_Momentum_SeekerProjectile >
  JS_BaseProjectile), role 3, life 0, not exploded, not destroyed.
- `drift-max` 97388 cm. The other runs show 96878 to 98618.
- Self tags `Ability.Cooldown.Momentum.Seeker` (came and stayed) and `PreventVaultAnimation` (came and went).
- Commit once. No tag on the dummy. Health 78 -> 78.
- Sounds: 'S_LightningBall_HitObjects' x11 (the ball bouncing about, INFERRED by name). No 'Momentum_LightningBall' or
  'Momentum_LightningBall_Attached' loop was ever asked for.
- Life 0 is the ball's own `SetLifeSpan(0)` (26004), so nothing ends it but the machine or a round reset.

**Where it stops.** At the ball's begin-play: `ReceiveBeginPlay` (26002-26005) is `super` plus `SetLifeSpan(0)`, and
`SeekerSM.activateStateMachine` is called nowhere in the bundle (grep 'SeekerSM': only the declaration 26067 and the
class list).
- Traces (READ):
  - a 'Transient' machine with a complete graph that nobody starts;
  - `EffectToUse` (26071) is declared and never read;
  - `DrainEffectOp` is never configured;
  - `MulticastOnTetherAttached` (26021) has no caller;
  - `StateReplication.bDelayedRegister = true` (25997): the machine's state is replicated, so the server started it and
    clients followed (INFERRED).
- Siblings whose start is still in the bundle:
  - `JS_Scout_SeekerProjectile` has the same base, the same `bDelayedRegister` (6162) and its own machine started in
    its `ReceiveBeginPlay` after super (6172);
  - the trap's siblings 3980, 4905, 5355 and 30703 (`tools/pending/presentation3/trap.md` 1a).
- The first state is StartingUp (READ, the graph: no transition leads into it).
- Mechanism tag: `state-machine-never-started` (the same as the trap). Class: SERVER-LINES-STRIPPED.

Two further gates come after the start (READ):
1. Seeking's `onComponentBeginOverlap` returns at once on `if (Entry_1.IS_CLIENT) return;` (25770). IS_CLIENT is true
   in standalone (7981-7983). Its server half (25771-25780) is present but never reached. The fixed-tick retry
   (25717-25723) only walks overlappers that this handler would have stored, so the ball never attaches. The same idiom
   gates the Scout seeker's tracking tick (5889) and Siphon Wave (31550).
   Mechanism tag: `server-half-behind-if-client-return`. Class: CLIENT-CODE-GATED.
2. In Draining, `DrainEffectOp` keeps no effect class and no target, because nothing configures it. When it starts, it
   applies nothing (`internal_triggerGameplayEvent` needs `EffectClass`, 74105). So a latched ball would show its
   beam, components and loop but would drain nothing.
   - The configure signature is READ at 74077 (`configure(effectClass, targetPawn, options)`).
   - The idiom of setting `EffectClass` and `TargetPawn` is READ at 20737-20738.
   - Which pawn, and which options, the server used: not established.
   Mechanism tag: `effect-op-config-stripped`.
- Display, as for the wall: drawn about 974 m off (`projectile-display-unhooked`).
- Not established: whether `OnProjectileInitialInterpolationCompleted` fires for this class here. It belongs to the
  thrown mesh's interpolation (`ProjectileMeshInterpolateDuration` 0.5, 20025), the same display machinery the hook
  covers. If it does not fire, a started machine stays in StartingUp.
- INFERRED: with no machine and life 0, each thrown ball stays in the world until a round reset (26036-26038).

**Adapters.**
- The explosion-actor step does not apply: the ball never explodes (it has no `OnExplode`) and names no effect.
- The all-operation-sounds step (`mod/restore-local-all-operation-sounds.js`) would make its operation sounds play once
  the machine runs: StartupAudio, the two loops, damaged, wind-down and destroy are all state operations.
- No adapter starts actor machines in general. `mod/candidate/trap-state-machine.js` (a candidate, not in the build) is
  the shape for one.

**Recovery (label INFERRED, the weakest of its parts).** Three parts:
1. Start `SeekerSM` in 'StartingUp' once per ball after its begin-play (SIBLING-IDIOM: 6172, the trap candidate's
   carrier).
2. Let the server half of `SeekingState.onComponentBeginOverlap` run by answering IS_CLIENT false for the duration of
   that one handler only (GAME-OWN-SWITCH: the game's own module flag `Entry_1.IS_CLIENT`, read live at each call,
   7981-7983). This is like the operation-sounds step answering `Object_IsServer` yes for chosen operations.
3. When Draining begins, configure `DrainEffectOp` with the ball's own `EffectToUse` and `trackedPawn`, and call
   `MulticastOnTetherAttached(trackedPawn)` (INFERRED: fields and functions present, callers absent).

The display fix is shared with the wall. Part 3 is a reconstruction from traces and waits for the owner's word. Parts
1 and 2 alone would give the latch, the beam and the sounds.

**Test.**
- Same walk.
- At 0.5, 1, 2, 4 and 7 s after the throw, read the ball's `SeekerSM.IsActive()`, `GetCurrentStateName()` and
  `trackedPawn`.
- Read the ball's location against the dummy's waist, and `OverlapCollisionComp.GetScaledSphereRadius()`.
- Read the dummy's tags, health and armour across the 2.5 s drain.
- Read the sound table for 'Momentum_LightningBall' and '_Attached'.
- Read `String(ball.EffectToUse)` once, to name the drain effect.
- Read `drift-max`, and whether the ball is destroyed about 1 s after ShuttingDown.
- The ball must come to rest within its sphere of the dummy with line of sight. Thrown at 3000 from 3.5 m it bounces
  (11 hits), so an underhand throw, or a throw at the floor before the dummy, gives a better chance. Whether the dummy,
  a bot pawn, passes `isA(ASpectrePlayerPawn)` and the team test: its class prints `<<ASpectrePlayerPawn>>` (MEASURED
  in the walk's stand record), so the first holds.

## Not established
- What `SpeedUpGameplayEffect` and `EffectToUse` are (Blueprint defaults; class names readable at run time).
- Whether the teleport half of Dual Amp works: `LibDuality.CanPawnTeleportToLocation` and `TryDeployPawnToLocation` are
  native, and the event activation goes to the second body's ability system.
- Whether `OnPlayerKilledEnemy` fires on a dummy kill (the buff refresh).
- What the wall does to players beyond moving (Blueprint, not on disk), and who called its start and end lines.
- Whether `OnProjectileInitialInterpolationCompleted` fires for the seeker.
- Why 9 `GC_Momentum_FireRateUp_C` actors appeared during the wall's slot while Amped was still on.
- Which side of the 955-974 m drift is the garbage one for these two classes. The project record says the drawn copy
  is (FIRST-PRINCIPLES 461), but that is not measured for these classes.

## Second reading
- Dual Amp: CONFIRMED. names1 slot 0 samples 2204-6705 all ReactivateAllowedOnFirstBody, active (MEASURED, feel-names1 json). onStateTimerEnded (READ 24739-24744) calls endAbility when ReflectionTimer (InitialDuration, 24729) ends, which fits the tags leaving at 9309 inside slot 1 (INFERRED). The kill-refresh cite should be FIRST-PRINCIPLES 223 (OnPlayerKilledEnemy listeners listed as still missing), not 404 (READ). No mod/*.js mentions OnPlayerKilledEnemy (READ, grep). The 9 GC_Momentum_FireRateUp_C in slot 1 are most simply the buff's cue ending at 9309 (INFERRED from the timing; not checked in the recording).
- Vector Wall: CONFIRMED. Display hook: range-bridge.log 106792-106795 installs on four classes only (READ). JS_MovingWall.bIsFastWall and updateInitialSize carry no UPROPERTY decorator (only lines 26207/26212/26236/26244 mention them, READ grep), so no Blueprint default could set them: only script could, and no script does. The flag's value exists in Wall_SpawnWallState.bIsFastWall (24379/24385/24420), and onActorSpawned (24437-24461) has the spawned wall in hand but passes only the life span: the carrier for the missing line is there (INFERRED; what the line was is not established).
- Nano Sphere: CONFIRMED with one addition. The sibling JS_Scout_SeekerProjectile's acquisition (Scout_Seeker_SeekingState.onFixedTick, READ 5815-5817) is gated by the same `if (Entry_1.IS_CLIENT) return;`. So the IS_CLIENT gate is a shared pattern, and the Recon seeker should be blocked at the same place (INFERRED, not checked in the Recon recording). A narrowing of IS_CLIENT should be designed once for both seekers. IS_CLIENT is a plain export set once in Shared_Init (READ 7979-7983), so a scoped swap is mechanically possible (INFERRED). StartingUp waits on OnProjectileInitialInterpolationCompleted (READ 25676-25681); whether that fires stays not established.
