# Setup audit (reader "setup"), 2026-12-09

Read-only audit of the range setup steps the owner's build (v68) loads today, live folder vs main a92bc9c.
Marks: READ (file:line), MEASURED (log), INFERRED (my conclusion, from what).

(work in progress; sections are filled in as the audit goes)

## Manifest (tools/range-setup-manifest.ps1)

- READ 117-126: for BuildVersion >= 68, after restore-local-explosion-actors.js, four steps are added:
  explosion-notice-only (success text `"ran":true`), hidden-grasp, hull-mine, siphon-wave (success text `"installed":true`).
- READ 8-11: the header now claims "The launcher now seals this list and its source files in a per-launch provenance record". Not checked whether the live launcher does this (outside this question).
- INFERRED: hidden-grasp, hull-mine and siphon-wave are REQUIRED steps (they need `"installed":true`), and each of them THROWS when its class or prerequisite is missing (see below), so each of them can fail the whole setup. This breaks the project's rule that an optional step must never fail the setup. Only explosion-notice-only is written as optional (every reply begins with "ran":true).

## New step: mod/restore-local-hull-mine.js (230 lines, untracked)

1. What it does: every 50 ms (READ 228) lists all ASpectreStatefulActor actors (READ 193), finds the Hull Mine actors (class JS_ProxMine_Mine, READ 22) owned by the local player state (READ 40-47), wraps the Armed state's prototype methods onConfigure and onCleanUpState (READ 161-182). On onConfigure it adds a listener to actor.AbilityOverlap.OnBeginOverlap that calls the Armed state's own onOverlapBegin (READ 124-151); onCleanUpState removes that listener.
2. Kind: (b)-like: the game's own handler (Armed.onOverlapBegin) is attached to the game's own overlap delegate. No typed-in gameplay number: waves, damage per wave, arming time, delay, shutdown time and radii are READ from the actor (ArmingTime, DetonationDelay, DetonationCount, DamagePerShockwaveHit, ShutdownTime, DetectionRadius..., READ 87-91) and only reported, never written. The "three waves of 15 damage one second apart" are not in this script. Not established here: why the game's own onConfigure does not bind this delegate itself in standalone (the step's header calls it the "original proximity handler"; whether binding it is what the server-side setup did is INFERRED by that agent, not shown).
   Observation-only invention: findTarget looks up the dummy by name regex `BP_Spectre_Bot_ShootingRange_Dummy_C_` (READ 54) for diagnostics; it does not decide gameplay.
3. Can fail the setup: YES. `throw Error('Original standalone range required')` (READ 16) and `throw Error('Original mine class or delegate unavailable')` (READ 24); with the manifest needing "installed":true the step fails.
4. Leave: dispose clears the 50 ms interval, removes listeners, restores both prototype methods (READ 109-122). Polls every 50 ms with GetAllActorsOfClass. Self-disposes on context change (READ 123).

## New step: mod/restore-local-siphon-wave.js (339 lines, untracked)

1. What it does: subscribes to restore-local-sponsors.js `subscribeInventoryReady` (READ 23-25, 329). When both bodies carry Monark's JSGA_SiphonWave (READ 47-53) it wraps SpawnWave.onActorSpawned (READ 296-314). On each spawned JSGAP_SiphonArea_Overlap actor owned by the player it: sets `actor.SiphonOwnerPlayerState = ps` (READ 246), wraps the Active state's onConfigure to register the state's own OnComponentBeginOverlap as listener on ProjectileEffectOverlap.OnComponentBeginOverlap through the state's own Listeners.addListener (READ 174-212), calls `rec.machine.activateStateMachine('Active')` (READ 249), and if the overlap component's collision is 0 sets it to 1 (READ 252: `if (rec.collision === 0) rec.component.SetCollisionEnabled(1);`).
2. Kind: the overlap handler and machine start are the game's own routines (a/b). The drain of 20, 1.6 s and 0.25 s are NOT in this script; the script reads ActiveTimer and ShuttingDownTimer from the actor and refuses to run if outside 0..60 s (READ 135-138), it does not write them. Items that are (c) or unproven:
   - `actor.SiphonOwnerPlayerState = ps;` (READ 246): a field written by us; whether the server set exactly this is not shown in the script.
   - `if (rec.collision === 0) rec.component.SetCollisionEnabled(1);` (READ 252): a forced collision state, chosen by us.
   - `activateStateMachine('Active')` (READ 249): the state name to start in is typed here.
   - 250 ms watch timers (READ 316-322, 330-336) are housekeeping, not gameplay.
3. Can fail the setup: YES. Throws 'Original standalone Practice required' (READ 18) and 'Original inventory-ready sponsor service required' (READ 25). With the default Bloom kit it returns installed:true with mode waiting-for-monark (READ 53, 66), so the class missing at install does not fail it; a missing sponsor service does.
4. Leave: disposeManager clears both intervals, unsubscribes, restores wrapped methods (READ 58-63, 271-283). Polls (two 250 ms intervals).

## New step: mod/restore-local-hidden-grasp.js (268 lines, untracked)

1. What it does: every 50 ms (READ 14, 265) lists ASpectreOverlapActor actors, finds the trap class JS_AreaControl_SlowTrap_Placeable owned by the player (READ 32, 52-58), and once the actor's own begin-play has run (DMI_DecalRadius set, READ 195-196) starts its machine with `machine.activateStateMachine('Inactive')` (READ 201). Wraps the Active state's onConfigure to add listeners for HealthComponent.OnHandleOutOfHealth -> HandleOutOfHealth (READ 116-121) and DetonationOverlapComponent.OnBeginOverlap -> CheckOverlap (READ 122-129), and wraps onEnterState to run CheckOverlap once over the actors already inside (OverlappingActorsReplicated) after the original onEnterState (READ 133-151).
2. Kind: the handlers are the trap's own (a/b). The slow and its ten seconds are NOT in this script; the header says the original CheckOverlap applies the Triggered transition and tags (READ 4). Items that are (c) or unproven:
   - the delegate choice for CheckOverlap is marked by the script itself as "Stand-in 3 (inferred delegate)" (READ 122).
   - the entry sweep over current occupants: "Reconstructing the missing server sweep is inferred" (READ 6). This is a reconstruction of server behaviour, not a call proven to be what the server did.
   - the start state 'Inactive' is typed (READ 201); the start trigger (DMI_DecalRadius set) is a chosen sign of begin-play.
   - visibility is off (READ 24: visibility:false; READ 7 "full visibility remains unverified").
3. Can fail the setup: YES. Throws for wrong mode (READ 15), no player state (READ 16), missing trap class (READ 33). Also returns installed:false without throwing when global.localTrapMachine is active (READ 23); with the manifest needing installed:true that also fails the setup.
4. Leave: dispose clears the interval and restores both wrapped methods; listeners already added stay with their state until the state's own cleanup; machines started here keep running (READ 252-262). Self-disposes when the controller/world changes (READ 265). Polls every 50 ms.

## New step: mod/restore-local-explosion-notice-only.js (105 lines, untracked)

1. What it does: every 50 ms lists AAbilityProjectile actors not yet exploded (READ 86-93), listens to each one's OnProjectileExploded and OnDestroyed (READ 79-80); on explosion calls the projectile's own `Client_OnExploded()` on the next tick (READ 72-75, 50). Wraps JS_BaseProjectile.prototype.Client_OnExploded to see the game call it itself and then stand down for that class (READ 41-44).
2. Kind: (b) stand-in for the server's client explosion notice, done by calling the game's own routine. No numbers. setTimeout(0) is a one-tick defer, not gameplay timing.
3. Can fail the setup: NO. Every reply begins with ran:true (READ 6) and the manifest wants only "ran":true (manifest READ 121); all failures return say({installed:false,...}) (READ 14-21).
4. Leave: dispose clears interval, removes listeners, restores the wrapper (READ 95-102). The interval keeps running (doing nothing) if the context changes without dispose: live() only returns early (READ 87), it never self-disposes, so it depends on the leave handler. Note: unlike the other steps it does not clear global.scriptStageWord (READ 7).

## Where the numbers come from (bundle checks)

- Hull Mine: 0.75 s arming, 1 s delay, 3 waves, 15 damage per wave are the class's own defaults, READ shipping-bundle.js 35333-35337 (ArmingTime, DetonationDelay, DetonationCount, DamagePerShockwaveHit). The step only reads them. The Armed state's own onCleanUpState does `this.ownerActor.AbilityOverlap.OnBeginOverlap.RemoveAll(this)` (READ bundle 35205-35206) but its onConfigure binds nothing (READ 35192-35194): INFERRED that the binding line was cut from the client bundle, which supports the step as a stand-in for a cut line; the step binds a closure rather than `this`, so the game's RemoveAll(this) cannot remove it and the step removes it itself (READ hull-mine 170-173).
- Siphon Wave: DrainAmount 20, HealAmount 40, ActiveTimer 1.56, ShuttingDownTimer 0.25 are the class's defaults, READ bundle 31702-31707, used by the game's own states (READ 31534 `startTimer(this.ownerActor.ActiveTimer)`, 31671). Not in our script. The Siphon Wave's own spawn callback (READ bundle 33215-33230) does NOT set SiphonOwnerPlayerState, start the actor's machine or switch collision on. A sibling path, SiphonArea_Flashing.onActorSpawned (READ 33807-33812), does set `SiphonOwnerPlayerState = ...GetSourcePlayerState()` and `ProjectileEffectOverlap.SetCollisionEnabled(1)` for the same actor class. INFERRED: the step's owner field and collision switch copy that sibling idiom (borrowed, not shown to be what the server did for Siphon Wave); starting the machine in 'Active' is the agent's choice.
- Hidden Grasp: no slow amount or duration in the step; the 10 s is not in the script (READ whole file). Whether it comes from the game's effect asset was not checked here.
- Hyper Dome (actor-state-machines change, Pathmaker dome = class JS_Kit8_RecallShield, READ restore-local-actor-state-machines.js 47): the new guard calls `actor.SetLifeSpan(windDown)` with `windDown=actor.WindDownLifetime` (READ diff, expireLocalDome). The number is read at run time (class default 2, READ bundle 23282), but the game's own ShieldShuttingDownState (READ bundle 23205-23215) schedules no end; siblings do (HealingRobot `WindDownTimer.startTimer(this.ownerActor.WindDownLifetime)` READ 22663; wall `WallDestroyTimer.setTimer(WallActor.WindDownLifetime, ...)` READ 9789). Kind (c)-leaning: a destruction timer of ours, its length taken from the actor, its rule inferred from siblings. Quote: `actor.SetLifeSpan(windDown);`
- Grenades (Splinter air burst): when the hit is all zero the step now spawns the explosion actor at `p.K2_GetActorLocation()` (READ diff of restore-local-grenades.js). The game's own client effect uses the same location (READ bundle 67789), but the server's spawn line is not in the bundle: kind (c), a chosen location. Quote: `const location=zeroHit?p.K2_GetActorLocation():hit.Location;`

## Changed steps (live = branch tip dcc7f0f for all eleven step files and the manifest; byte compare ignoring CR, MEASURED)

- restore-local-buying.js: same purchase routing; the three ServerRequest* replacements are now wrappers that fall back to the original when not local, plus a dispose that restores them and the factory (READ diff). No gameplay numbers. Leave handler now calls dispose (navigation diff). Before, the controller methods were never restored on leave (READ a92bc9c version via diff).
- restore-local-sponsors.js: adds subscribeInventoryReady (our own event, fired after both original InitializeAvatarInventoryBySponsor calls succeed, READ diff) and resets `initialized` before a grant so a failed grant is retried. Housekeeping, nothing invented.
- restore-local-dummy-lifecycle.js: refuses a second OnDeathBP for the same pawn (WeakSet requestedDeaths). Guard, not a value. Not seen exercised in the six runs (no duplicateDeathsSkipped field in their feel files, MEASURED by grep).
- restore-local-grenades.js: accepts Splinter explosions with an all-zero normal (see above) and checks vectors are finite.
- restore-local-explosion-actors.js: listener bookkeeping (attach/detach/retire), retires projectiles that vanished, disposes itself when the context changes. Nothing invented.
- restore-local-actor-state-machines.js: Hyper Dome expiry guard (above); header rewritten.
- restore-local-navigation.js (leave handler): disposes the four new steps and calls buying.dispose (READ diff).
- All of these stay required steps (installed:true); none gained a new throw at install (READ diffs).

## Q5: files referred to

- `Get-RangeSetupSteps 68` gives 40 steps; every script step file exists in the live folder (MEASURED, PowerShell check). latest-build.json names v68 (READ).
- Files the new steps name in comments or depend on exist: mod/candidate/{hidden-grasp-lifecycle,hull-mine-overlap,siphon-wave-lifecycle,trap-state-machine}.js, tools/pending/gameplay-repair-20261205.md, tools/pending/kits/actor-state-machines.md (MEASURED ls).
- Missing in live: the offline tests for the new steps (branch-only, below), and the updated tools/test-range-setup-manifest.ps1, test-range-leave.cjs and test-dummy-client-copy.cjs (live copies are a92bc9c versions; branch-files.txt 239, 323-324 "M").

## Q6: offline tests run (node --test, Node v24.18.0; manifest test with TEMP pointed at my scratchpad)

| test | pass | fail |
|---|---|---|
| test-actor-state-machines.cjs | 43 | 0 |
| test-explosion-actors-2.cjs | 13 | 0 |
| test-explosion-notice-only.cjs | 16 | 0 |
| test-explosion-notices.cjs | 9 | 0 |
| test-general-explosion-actors.cjs | 8 | 0 |
| test-grenade-effects.cjs | 5 | 0 |
| test-trap-state-machine.cjs | 15 | 0 |
| test-trap-watch.cjs | 5 | 0 |
| test-dummy-flinch.cjs | 20 | 0 |
| test-range-leave.cjs (a92bc9c version) | 3 | 0 |
| test-dummy-client-copy.cjs (a92bc9c version) | 15 | 1 |
| test-range-setup-manifest.ps1 (a92bc9c version) | PASS | - |

- The one failure: "at-death: a second death call for the same pawn writes nothing more" expects `already-changed` 1, gets 0. INFERRED cause: the new dummy-lifecycle guard stops the second death before it reaches the enemy-presentation step; the branch rewrote this test for exactly that (git diff a92bc9c codex/control-foundation -- tools/test-dummy-client-copy.cjs). A stale test, not a fault in the step.
- The live manifest test passes but only checks up to v60 lists ("from v60 32 setup steps"); it does not check the v68 list at all (MEASURED output).
- Not run (exist only in the branch): test-hidden-grasp-lifecycle.cjs, test-hull-mine-overlap.cjs, test-local-siphon-wave.cjs, test-siphon-wave-lifecycle.cjs, test-local-grenade-factory.cjs, test-grenade-air-probe.cjs, test-twin-mend-transition.cjs, test-patches-lifecycle-facts.cjs, and the branch versions of test-range-leave.cjs, test-range-setup-manifest.ps1, test-dummy-client-copy.cjs, test-actor-state-machines.cjs, test-explosion-actors-2.cjs, test-explosion-notice-only.cjs. So the 113 offline tests the record cites (gameplay-repair-20261205.md 164) are not reproduced here.

## Q7: later-fix.patch

- What it changes in the step (diff -w after applying to a scratch copy): before, if the game itself was seen calling Client_OnExploded on any bound projectile, the whole projectile class was stood down for the rest of the session, even when our call had not happened, so later projectiles of that class would get no notice. After: the game's call only suppresses our call for that projectile; the class is stood down only if the game's call comes after ours (binding.notifiedLocally). It also updates the candidate copy and the test. Most of the patch is a whole-file line-ending rewrite.
- Can it occur today: MEASURED: in every notice report of codexsetup1205e (5 reports) and codexability1205q (2 reports) every class shows `already:0, stood-down:false`. READ: the bundle has no script caller of Client_OnExploded besides the two definitions and their super calls (67786-67787, 68490-68491). INFERRED: possible in principle, not observed; low risk in the owner's build.
- Applies cleanly: `git apply --check` printed only "Checking patch" for the three files, no error (MEASURED). Not applied.

## Q8: which runs proved what through the real setup path

Caveat for all: the runs were made from the other agent's worktree; no run transcript records hashes of the step files, so that the steps run equal today's live files is INFERRED from the file dates and the record, not proven. Setup size per run (MEASURED, transcript line 11 or 10): codexsetup1205e 37 steps, codexstages1205g 38, codexstartup1205h 40, codexability1205q 40, codexability1205s 40, combat1205grenadelifecycle 40.

- explosion-notice-only: codexsetup1205e (37-step setup includes it) and codexability1205q: reports show calls for GAP_RedeployThrowProjectile_C (the puck throw), GAP_Soldier_Splinter_C, its SubProjectile_C (8 per grenade) and GAP_ToxinGrenade_C, 0 errors (feel-codexsetup1205e-script-{2,10,13,19,24}-..., feel-codexability1205q-script-{7,12}-...). The notice reaching the puck projectile is a side effect not discussed in the record.
- hidden-grasp: codexstages1205g (38 steps; the candidate was only asked to "report"): reports 7 and 39 show traps-seen 1, machines-started 1, entry-triggered 1, entered-triggered 1 (feel-codexstages1205g-script-7/39-hidden-grasp-lifecycle-report.json). In the 40-step run codexstartup1205h no Hidden Grasp was thrown (traps-seen 0 in all eleven status reports). The slow and the 10 s expiry are the record's claim (gameplay-repair 141-145); not re-checked here.
- hull-mine: codexstartup1205h reports 14 and 27: bound 1, callbacks 1, arming -> armed -> detonating, 3 waves, dummy health/armor 100/50 -> 94/41 -> 88/32, then gone; parameters read 0.75 / 1 / 3 / 15 / 2.5 (feel-codexstartup1205h-script-14/27-repair-runtime-status-report.json). Also passed after Leave and re-entry (report 27 is after the leave at transcript line 79).
- siphon-wave: codexstartup1205h reports 5, 8, 19, 32, 36: waiting on Bloom, ready on Monark, removed on Ryker; accepted 1-2 waves per core, faults 0; dummy 100 -> 80 and 82 -> 62 (feel-codexstartup1205h-script-*-repair-runtime-status-report.json). Healing of an injured owner and overheal: not shown (the record says so too, 190-191).
- actor-state-machines (Hyper Dome guard): codexability1205s reports 6 and 8, before the stage that installs a candidate: two domes, shutdown-expiry-scheduled 2, shutting-down at 40853 ms then gone at 42901 ms (feel-codexability1205s-script-6/8-actor-state-machines-report.json).
- grenades: Splinter attempts recorded with 0 "contract mismatch" in codexsetup1205e (12), codexability1205q (11), combat1205grenadelifecycle (2) (MEASURED grep). Whether any was the all-zero air-burst case: not established.
- buying, sponsors, explosion-actors, navigation: exercised by every 40-step run (setup passed, kit changes worked, Leave worked in codexstartup1205h line 79-80); no run isolates their new code. dummy-lifecycle's guard: no run shows it firing.

## Verdict on the owner's rule (INFERRED from the above)

- Obeys (game's own routines, no numbers of ours): explosion-notice-only (stand-in call), hull-mine (game's handler on the game's delegate; numbers all the game's), explosion-actors, buying, sponsors, navigation, dummy-lifecycle guard.
- Partly reconstruction: hidden-grasp (its own header says the occupant sweep and the overlap delegate are inferred); siphon-wave (owner field, collision switch and start state borrowed from a sibling or chosen).
- Invented decisions with authored values: Hyper Dome `SetLifeSpan(WindDownLifetime)`; Splinter air-burst spawn location.
- Setup safety: hidden-grasp, hull-mine and siphon-wave are required steps that throw on a missing class/service; any such failure fails the whole range setup. Only explosion-notice-only is safe.
