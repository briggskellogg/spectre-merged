# Two placed actors that never start: Glare Burst's drone and Arc Sentry's sentry (read 2026-12-10)

Written offline. Nothing was launched, built or run in the game for this file; no existing file was changed. Files
written: this note, `mod/candidate/placed-actor-machines.js` (a candidate, in no step list),
`mod/probe/placed-actor-facts.js` (a read-only probe) and `tools/test-placed-actor-machines.cjs` (offline test).
Marks: READ (file and line; a bare number is a line of
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`), MEASURED (a log or record, named),
INFERRED (and what it rests on). Nothing here is called working: the candidate is written and checked offline only.

## 0. In short (for someone who has read nothing else)

In the shut-down game, many abilities place an object in the world, and each such object runs a small "state
machine": a list of stages (charge up, act, wind down, disappear) that the object walks through on timers. In the
owner's build (v68) two of those objects are placed and drawn but their machine never starts, so they never do
anything and never go away (MEASURED, `tools/pending/abilities/measure/abil1b-judgement.md` sections 5 and 9):

- **Glare Burst's drone** (Umbra's third item; the object `BP_Recon_Tertiary_ChargeFlash_C`). It should charge for
  1.25 s, fire a flash wave forward, fly off and vanish.
- **Arc Sentry's sentry** (Ryker's third item; `BP_Lookout_Tertiary_WatcherSentry_C`). It should unfold for 2 s,
  then sweep a scan beam and mark enemies it sees.

What the game's own script says about who starts them:

- **The drone: the start is in the script, and it is plain why it never runs here.** The drone's own "begin play"
  routine says: if this copy of the game is a client, draw the map icon; otherwise (a dedicated server), start the
  machine in its first stage `ChargingUp`. This practice range is one program that is client and server at once, and
  the game counts it as a client, so the "otherwise" never runs. Nothing else in the script starts the drone.
- **The sentry: the start is not in the script.** Its first stage is only flagged "initial"; its begin play, the
  ability that places it and every other script line are silent about starting it. Whatever started it in the
  original (native code, or a server line that was removed) cannot be read. By the rule of this project (recover,
  never guess), no step was written for the sentry.
- **The three objects the project's setup already starts** (Dead Zone's field, Nano Sphere, Hyper Dome / Pathmaker
  dome) are like the sentry, not like the drone: none has a start line in the script. The setup starts them by the
  same call the game uses for other objects ("SIBLING-IDIOM", the project's grade for that). Only the dome, like the
  sentry, has its first stage flagged "initial". So the drone is the only one of the five whose original start can be
  read word for word.

What was written: a candidate setup step that makes exactly the drone's own missing call,
`ActorSM.activateStateMachine('ChargingUp')`, once per drone, on the copy that owns it, after its begin play. It is not
in any step list. The same call made by the project's older candidate has already run on v68 (MEASURED, run
`codexability1205o`, section 4): the drone charged, flashed, flew off and was gone. What that run did not show is a
flash on anybody, and that is not this step's to fix (section 5).

## 1. The two actors, step by step (READ)

### 1.1 Glare Burst's drone

| step | what the script says | where |
|---|---|---|
| class | `JS_Recon_ChargeFlash extends JS_StatefulAbilitySystemActor` | 30365 |
| its base | `JS_StatefulAbilitySystemActor extends ASpectreStatefulActor` (adds an ability system component only) | 65357-65364 |
| the Blueprint is this class | MEASURED, not READ: the setup step's watch found `BP_Recon_Tertiary_ChargeFlash_C_2147476673` by `instanceof JS_Recon_ChargeFlash` | `logs/feel-asmrecon2-script-5-actor-machine-watch-collect.json`, `actor-name` |
| machine field | `ActorSM`, type `ChargeFlashSM` (UPROPERTY) | 30460-30463 |
| states | `ActiveGroup` (group), `ChargingUp`, `Flashing`, `FlyingOff`, `ShuttingDown` | 30339-30364 |
| who places it | the ability class `JSGA_Recon_ChargeFlash` (no code of its own beyond defaults) holds a `USpawnObjectAtLocationStateMachine`; that machine's spawn callback commits the ability and moves its own machine on, and does not touch the drone's machine. That the v68 item (a selector-type item, abil1b 5.1) places the drone through this ability is not READ; no other script line that spawns the drone was found | 28816-28824, 28864-28866, 10537-10553, 10623-10631 |
| who starts the machine | the drone's own `ReceiveBeginPlay`: `if (Entry_1.IS_CLIENT) { minimap icon, stencil autorun } else { this.ActorSM.activateStateMachine('ChargingUp'); }`; it does not call `super` | 30405-30428 |
| which side | the else of IS_CLIENT. `IS_CLIENT = (netMode === 0 \|\| netMode === 2 \|\| netMode === 3)`, so only net mode 1, a dedicated server, takes the else | 7979-7983, 7991 |
| the only such line | the bundle has two `activateStateMachine('ChargingUp')` lines: this one (30426) and the begin play of `JS_Recon_Reveal` (class at 31049, line 31097; checker's correction: the earlier text named it "Recon Wing's device", a name no bundle line gives); the offline test checks it | test, "the call is the original's own line" |
| which net modes run it (checker) | the else runs only where `Entry_1.IS_CLIENT` is false, i.e. net mode 1. A listen server (mode 2) takes the IS_CLIENT branch too. So, read literally, the original started the drone only on a dedicated server; in standalone (mode 0) the original code, run unchanged, never starts it. The candidate makes in mode 0 the call the original made in mode 1. That the original's own practice range was served by a dedicated server is not READ here (FIRST-PRINCIPLES.md line 410 lists Glare Burst 30425 among "if client return" code that never reaches its server half in standalone) | 7982, 30407, 30425 |
| when, against the original | the original line runs inside `ReceiveBeginPlay`; the candidate calls at its first look after `HasActorBegunPlay` reads true (at install, then every 50 ms), so its start comes up to one look (about 50 ms) later than the original's would have. INFERRED: this shifts the drone's rows by at most one look; not measured | candidate, `SCAN_MS` |
| first state | `ChargingUp`: timer `ChargeUpTime` (1.25) then `Flashing`; on entering it the place sound and the loop `Recon_ChargeFlash` are its operations; joins `ActiveGroup` | 30251-30262, 30371, 30380 |
| ActiveGroup | the fly loop `Recon_ChargeFlash_Fly`; on entering the group, out of health goes to `ShuttingDown` | 30235-30243, 30381 |
| Flashing | timer `Max(FlyOffTime - ChargeUpTime, 0)` then `FlyingOff`; its own `SpawnProjectile` fires `SpawnedFlashProjectile` forward from the drone and shoots it in its `onActorSpawned` | 30280-30303, 30372 |
| what ends it | `FlyingOff` (and `ShuttingDown` on out of health) call `OnBeginFlyingOff` / `OnBeginShuttingDown` and `SetLifeSpan(ShutDownTime)` (1.75): the engine's life span destroys the actor | 30321-30335, 30373 |
| other end | `RoundReset` destroys it | 30452-30456 |
| the flash itself | the wave `JS_Recon_ChargeFlash_Projectile` applies `FlashEffect` to pawns it overlaps | 28406-28440 (read by abil1b at 28423-28430) |

### 1.2 Arc Sentry's sentry

| step | what the script says | where |
|---|---|---|
| class | `JS_WatcherSentryActor extends ASpectreStatefulActor` | 36801 |
| the Blueprint is this class | MEASURED, not READ: `BP_Lookout_Tertiary_WatcherSentry_C_2147472283` found by `instanceof JS_WatcherSentryActor` | `logs/feel-asmlook1-script-15-actor-machine-watch-collect.json`, `actor-name` |
| machine field | `ActorSM`, type `WatcherSentryActorSM` (UPROPERTY 'Transient') | 36932-36935 |
| states | `Deploying`, `Searching`, `ShuttingDown`, `Destroyed` | 36780-36800 |
| first state | `Deploying` sets `bIsInitialState = true` in its constructor | 36633-36637 |
| who places it | **not READ** (checker's correction: the earlier text stated `JSGA_PlaceObject` as read). No script line names the sentry's class outside its own module (grep of `WatcherSentry`: 36607-37136 and the module list at 214239); which ability's `PlacedActor` is the sentry's Blueprint is data in the item's Blueprint, not in the script. What can be read: IF the sentry is placed by `JSGA_PlaceObject`, its `Place` state spawns `PlacedActor` through a `SpawnActorOperation` (`bNoOwnerActor`, instigator the placing pawn), and the spawn callback goes to the group's `onActorSpawned`, which plays the team voice line and ends the place animation; nothing there touches the placed actor's machine | 14778-14813, 14942-14964, 15023-15035 |
| begin play | `super.ReceiveBeginPlay()` (native), switches the scan box's collision off, stores the instigator's avatar state, then a bare block `{ this.createMinimapIcons(); }` with no condition (36865-36867). No start | 36857-36868 |
| folded blocks (checker) | READ: the sentry's code has two bare blocks with no condition, the begin play's (36865-36867) and one in `Searching`'s enter (36680-36682), while its own end play keeps a run-time `if (Entry_1.IS_CLIENT)` (36871). The bundle has bare blocks of the same shape where a server-only body was replaced: `GiveWeaponToPawn` is `{ throw new Error('Cannot access GiveWeaponToPawn on Client'); }` (43725-43729), `GetGameMode` likewise (71072-71076), and a projectile's `SpawnExplosionActor` is `{ (0, Assert_1.assert)(false); }` (67805-67811). INFERRED from that shape: the sentry's two blocks are the client half of a compile-time condition whose other half was removed from this client bundle; what the removed half held (a start, the scan box's collision, the binding of `handleOverlap`) cannot be read. This is the only READ support for "cut" for the sentry; it is not a reading of the start | 36680-36682, 36865-36867, 43725-43729, 67805-67811, 71072-71076 |
| who starts the machine | **not in the script.** No line names the sentry's `ActorSM` except its declaration; no spawn callback starts it. A no-argument start that would use the initial flag exists for other objects (walls: `spawnedActor.WallSM.activateStateMachine()`, 1063 and 12842), and the script's own `activateStateMachine` passes its argument to the native `ActivateStateMachine` (76896-76898), but nothing calls either for the sentry. Whether the native `ASpectreStatefulActor` begin play starts a flagged state cannot be read | grep of the bundle for `ActorSM` and `bIsInitialState` |
| Deploying | on entering: hides the non-owner plane, timer `DeployDuration` (2.0) then `Searching`, out of health goes to `ShuttingDown`; warm-up sound | 36638-36658, 36825 |
| Searching | starts the pivot rotation (`TransformOperation` on `RotationPivot`), loop `Sentry`, out of health to `ShuttingDown`, `OnBeginScanning`. `handleOverlap(otherActor)` applies the spotted effect and fires the dart, but nothing in the script binds it, and nothing switches the scan box's collision back on | 36672-36731, 36859 |
| what ends it | only out of health: `ShuttingDown` waits `ShutdownDuration` (1) then `Destroyed`, which exits the machine. No line destroys the actor; `RoundReset` does (`K2_DestroyActor`). Its health starts at 45 | 36748-36771, 36829, 36850, 36897-36899 |

So for the sentry the start path cannot be read from the files. I stopped there for it: no candidate entry.

INFERRED (resting on the v68 measurement that its `ActorSM` reads None in every sample, abil1b-judgement 9.1, while
the drone stands on its authority copy in the same build): if the native base class started a flagged initial state
by itself, it would have done so here; it did not. That says the original start was elsewhere (a server line that is
not in this client, or native code that does not run in this mode). Which, cannot be said.

Checker's addition (READ): the sentry is not the only stateful actor whose machine no script line starts. Among the 24 class lines
that extend `ASpectreStatefulActor` or `JS_StatefulAbilitySystemActor` (grep `extends ASpectreStatefulActor {` and
`extends JS_StatefulAbilitySystemActor_1.JS_StatefulAbilitySystemActor {`; the count includes
`JS_StatefulAbilitySystemActor` itself), four in the bundle's `Developer/Gameplay/Abilities` modules have no
`activateStateMachine` / `ActivateStateMachine` call for their machine anywhere in the bundle (grep of both, and of
the machines' field names); the other classes of that list were not each checked: `JS_Aggro_PinPoint_Apply` (3255) and `JS_Aggro_PinPoint_Manager` (3475), whose begin plays only call super
(3272-3274, 3496-3498) and whose first states `SpawnManagersSM` and `StartUpSM` carry `bIsInitialState` (3214,
3375); and `JS_SmokerBlockadeActor` (module 6420) and `JS_SmokerSkySmokeActor` (module 7143), whose begin plays
have an `if (Entry_1.IS_CLIENT)` block with no else and whose first states are not flagged. These do not say who
starts the sentry; they say only that a flagged first state with no script start is a pattern of the bundle, not a
single loss. Whether any of these ever ran is not known here.

## 2. The three classes the setup step already starts (READ), for comparison

The step is `mod/restore-local-actor-state-machines.js` (another agent's uncommitted changes are in it; read, not
changed); in v68 it starts only these three (MEASURED, `logs/range-setup-result-abil1b.txt`, the file's line 36,
whose first column is step 34: `"word":"proven::"`, entries dead-zone, nano-sphere, pathmaker-dome).

| | Dead Zone field | Nano Sphere | Pathmaker / Hyper Dome |
|---|---|---|---|
| class, base | `JS_DistortionField_OverlapActor extends JS_SpectreOverlapActor` (10436), which `extends ASpectreOverlapActor` with nothing added (60150-60151) | `JS_Momentum_SeekerProjectile extends JS_BaseProjectile` (25978), `extends AAbilityProjectile` (67774) | `JS_Kit8_RecallShield extends JS_SpectreOverlapActor` (23273) |
| machine | `DistortionFieldSM` (10449-10452) | `SeekerSM` | `ActorSM` |
| first state, how known | `Active`: no transition enters it (10383); not flagged | `StartingUp`: no transition enters it; not flagged | `ShieldGrow`: `bIsInitialState = true` (23127-23131) |
| start line in the script | none: begin play only calls super (10444-10446) | none: begin play calls super and `SetLifeSpan(0)` (26002-26005) | none: begin play calls super and, on IS_CLIENT, adds a health listener (23303-23308) |
| first state does | timer `TotalDuration - WindDownDuration` (9), loop `AR_DistortionField` (10381-10388) | collision off, waits for the native event `OnProjectileInitialInterpolationCompleted`, then `Seeking` (25668-25682) | grow timer `GrowLifetime` (1), then `ShieldActive` (23136-23145) |
| what ends it | `WindingDown` timer destroys the actor (10401-10408) | `ShuttingDown` timer destroys it (25867-25888) | `ShieldShuttingDown` turns collision and health off; nothing destroys it in the script (23205-23216); the setup step adds a life span of its own after shutdown (`expireLocalDome`, step lines 151-167) |
| started by the setup | MEASURED asmar1 / asmsetup2 (FIRST-PRINCIPLES.md, "The five kit runs") | MEASURED asmmom1 | MEASURED asmkit81 |

What the five have in common (READ): each is listed by a native base (`ASpectreOverlapActor`, `AAbilityProjectile`,
`ASpectreStatefulActor`), each has one script machine field whose first state no transition enters, and each
machine's script `activateStateMachine(name)` passes to the native start (76896-76898).

What differs (READ):
- Only the drone has its own start line (30426), with its own first state named, in its own begin play. For the
  other four (the three plus the sentry) there is no start line anywhere; the setup step's start for the three is
  graded SIBLING-IDIOM in its own table (step lines 34-49), i.e. copied from how other classes start theirs
  (3980, 4905, 30703, 31097), not recovered.
- Only the drone's line is behind IS_CLIENT. The sentry's and the dome's first states carry `bIsInitialState`; the
  field's and the sphere's do not.
- The drone and the sentry share their native base `ASpectreStatefulActor` with no script class in between that
  starts anything; the field and the dome are overlap actors, the sphere a projectile.

## 3. The candidate step (written; for the drone only)

`mod/candidate/placed-actor-machines.js` (12.1 KB after the checker's two corrections). In the manner of the setup's machine step (READ that file):
- one look at install and then every 50 ms; actors listed by `ASpectreStatefulActor` and told by
  `instanceof JS_Recon_ChargeFlash` (the class name joined at run time, as the step does);
- for each drone, once: if its machine is already running, nothing (`already-running`); if a start was already called
  for it by this candidate or by the setup's step, nothing (`earlier-install`: both use the one record
  `global.localActorMachinesStarted`, the step's own, READ step lines 70-75); if `LibSpectre.HasActorBegunPlay` is
  absent or false, wait (`no-begun-test`, `not-begun`); if `Role` is not 3, refuse (`not-authority`, or `role-unread`
  when it is not a number): the original line ran on the dedicated server's copy, which owns the actor (INFERRED: the
  original's condition is `IS_CLIENT`, not a role test; the Role test is this candidate's own guard); otherwise
  mark it and call `ActorSM.activateStateMachine('ChargingUp')`, the original's own call (30426). A start that throws
  is counted (`start-failed`) and not tried again;
- refuses outside the standalone practice range (thrown, as the step does); refuses when the game's own
  `global._IS_CLIENT` reads false (7991: then the original's line runs by itself; since the candidate already refuses
  any net mode but 0, and 7982 makes IS_CLIENT true in mode 0, this refusal is reached only if that global was
  changed by something else); does nothing, and sets no look, when the class or the base is not there (it does
  dispose an earlier install of another version or range entry first, and writes `localPlacedActorMachines` null);
- a repeated `install` answers `already-installed` only while its look still runs; a look that stopped itself (the
  range entry not live on one look) is replaced by a new install (checker's correction, see section 8);
- words `install` (also none and ''), `report`, `pause`, `resume`, `remove`; any other word is refused;
- its own global `localPlacedActorMachines`; it never reads or changes the setup's `localActorMachines`;
- every reply under 8,191 bytes (a `cut` mark when it had to shorten), at most 40 drones held at once (`over-cap`
  counts each drone refused for that once; checker's correction, see section 8);
- marks an open sound recording `placed glare-burst <n> <what>`; writes nothing else.

The reply names `arc-sentry` under `not-taken` with the reason "original start not read in the script".

Not in any step list (the offline test checks `tools/range-setup-manifest.ps1`, `tools/start-merged.ps1` and
`mod/restore-local-navigation.js`). The leave handler does not dispose it; a test session must `remove` it before
`leave` (a script context ends with the level anyway: FIRST-PRINCIPLES.md, as quoted in
`tools/pending/kits/actor-state-machines.md` V1).

`mod/probe/placed-actor-facts.js` (5.1 KB), read-only: one snapshot per send of each drone and sentry (at most 6 per
class): name, Role, begun, machine present, running, state, life span, place, whether a start was marked in the shared
record, the actor's own timing values, and for the sentry the pivot yaw (0.1 degree), the scan box collision and
health. It starts nothing (the offline test checks that its use leaves both machines as they were).

Offline (MEASURED in this session): `node --test tools/test-placed-actor-machines.cjs`: tests 16, pass 16, fail 0. The
test runs the drone's and the sentry's own script classes, cut from the bundle, on the stand-ins of
`tools/test-actor-state-machines.cjs` (required, not changed; its own 43 tests still pass). Thirteen deliberate breaks
of the candidate (role ignored, no shared mark, record not shared, the setup's global used, wrong first state, begun
ignored, already-running ignored, pause ignored, IS_CLIENT false ignored, missing class not refused, no reply cap, no
cap, other range entry) are each caught by at least one test (scratch `mutate.cjs`, outside the repository). What the
stand-ins cannot say: how the native machine, `Role`, `HasActorBegunPlay` and the engine's life span behave.

After the checker (MEASURED in the checker's session): the same command gives tests 22, pass 22, fail 0 (six tests
added, named `checker: ...`); `node --test tools/test-actor-state-machines.cjs` still gives 43 of 43. Against the
author's version of the candidate (the two corrections of section 8 undone in a scratch copy, run through the test's
`PLACED_MACHINES_CANDIDATE` variable) the same 22 give pass 20, fail 2: the two tests of those corrections.

## 4. What is already measured with this same call (MEASURED)

- v65, the older candidate `mod/candidate/actor-state-machines.js` under the word `install-glare-burst` (run
  asmrecon2, `tools/pending/block-1129/run-asmrecon2.md`): charging-up, flashing 1,299 ms later, flying-off 1,000 ms
  later, gone 1,700 ms later; the drone's instant sounds `S_Recon_Flash_Deploy` and `S_Recon_Flash_Drone_Fly` played;
  both loops `Recon_ChargeFlash` and `Recon_ChargeFlash_Fly` asked for and silent; no tag on the dummy.
- v68, the same older candidate, same word (`logs/feel-codexability1205o-script-26-actor-state-machines-report.json`,
  build "NativeLocal, v68", 40 setup steps, `logs/hands-off-codexability1205o.txt` line 11): two drones, each started
  here, rows [0 charging-up, 1302 flashing, 2303 flying-off, 4053 gone] and [1900, 3205, 4205, 5956]; errors [].
- So on v68 the call itself starts the drone and its own states run to its end. Its flash on a body is not measured
  as working anywhere: asmrecon2 drone 175 cm from the dummy, no tag (`run-asmrecon2.md` "Observations"); in
  codexability1205o the wave was a short-lived `GAP_Recon_Tertiary_Chargeflash_ts_C` (READ
  `tools/pending/takeover-1209/abilities-b.md` 143-145).

The new candidate differs from the older one's entry in: its own global (so it can be loaded beside the setup's
step without disposing it, which the older candidate's single-entry word does, READ
`tools/pending/kits/actor-state-machines.md` S4), the authority test and the IS_CLIENT test, and the reply cap.

## 5. What a test session must show before the step may be called working

On the owner's build, one range entry, a session that loads `mod/candidate/placed-actor-machines.js:install` after the
setup and before the Glare Burst use, then `report`, the probe, and `remove` before `leave`:
1. The setup's machine step still installed with `word` `proven::` and its three entries (its own report), and this
   candidate's install reply `installed` true, `class` found, `is-client` written down.
2. For the drone of the use: `seen` 1, `started` 1, `start-failed` 0, `already-running` 0, `role` 3, `errors` [];
   rows charging-up, flashing, flying-off, gone; the gaps within the bands asmrecon2 measured (charging-up to flashing
   1,000-1,500 ms; flashing to flying-off 749-1,249 ms; flying-off to gone 1,500-2,000 ms), and the probe showing
   the actor's own `ChargeUpTime`, `FlyOffTime`, `ShutDownTime` (a Blueprint may set them).
3. The drone gone in the census (no leftover drone in later uses, as abil1b section 14 item 2 asks).
4. A flash wave actor appearing at Flashing (the measure probe's new-actor list).
5. With the sentry placed in the same entry: its `ActorSM` still None (the candidate does not touch it), and
   `earlier-install`/`already-running` 0 for the drone unless the setup's step was given a drone word.
6. The rest of the build as in every run: no error line, no crash folder, settings and key bindings unchanged.

Only items 1 to 4 decide whether the step starts the drone as the original. Whether the flash reaches a body is a
separate question (section 6) and is not a term of this step.

## 6. Not established

- Who started the sentry's machine in the original, and on which side: not in the script (section 1.2). No step.
- Whether the native `ASpectreStatefulActor` begin play starts a state flagged initial (INFERRED: not in this mode).
- What `Role` reads for the drone in the game (the candidate refuses unless it is 3; the earlier v68 run started the
  drone without that test, so Role 3 is INFERRED, from the spawn being local in standalone, not measured).
- Whether the flash wave ever flashes a body here: the wave is a thrown class that abil1b found drawn and colliding far
  from its simulation (thrown-objects.md; abil1b section 14 item 9); the drone's own place is near the dummy
  (172 cm behind it, abil1b 5.2).
- Why both drone loops come back silent (asmrecon2).
- Whether the drone's fly-off is drawn, and whether the game's life span destroys it in v68 by the same path
  (codexability1205o shows `gone` rows, not how).
- Why the sentry's drawn height changes between pictures while its machine reads None (abil1b Check C4).
- The leave handler does not know this candidate; disposal rests on `remove` and on the script context ending with
  the level (not measured for this file).
- Which ability places the sentry (not READ; section 1.2), and whether the sentry's folded blocks hid a start.
- Whether the original's own practice range ran the drone at all: read literally, its line runs only in net mode 1
  (section 1.1).
- A drone whose machine was started by a hand that keeps no mark in `global.localActorMachinesStarted` and whose
  machine has already exited would be started a second time (its machine reads inactive and it is not marked). No
  such hand is known in the script or the project's steps (grep: only the setup step, the older candidate, this
  candidate and the probe name the record, and the drone's own line never runs here); the drone's own states never
  exit its machine (30321-30335), so this is a stand-in limit, not a measured case.
- Whether the 50 ms between the drone's begin play and the candidate's start (section 1.1) changes anything the
  player sees.

## 7. Faults found in files that were not to be changed (reported, not changed)

- `tools/pending/abilities/measure/abil1b-judgement.md` section 1 and Check: "logs/range-setup-result-abil1b.txt
  line 34". The machine step is on the file's line 36; 34 is its step number in the first column (MEASURED: `grep -n
  actor-state-machines logs/range-setup-result-abil1b.txt` prints `36:34	S	mod/restore-local-actor-state-machines.js`).
  The content quoted is right.
- `mod/restore-local-actor-state-machines.js` lines 1-2: "nothing in this client starts, because the dedicated
  server's start line was cut from the client bundle". For the drone the start line is in the bundle (30426), behind
  IS_CLIENT; for the other entries no start line can be read, so "cut" is INFERRED, not READ (for the sentry the
  folded blocks of section 1.2 support it; they do not show it). A wording fault, not a code fault. (Checker's
  correction: the earlier text said the same header is in `mod/candidate/actor-state-machines.js`; it is not: `grep -n
  "start line was cut"` finds it only in `mod/restore-local-actor-state-machines.js` line 2, and the candidate's header,
  lines 1-6, says nothing of the kind.)

## 8. Checker's pass (2026-12-10, offline; nothing launched)

Every bundle line cited in sections 1 to 3 was opened. What they say matches the text above, and each is about the
class named, with these corrections (made in place above and marked "checker"):
- Section 1.1: 31097 is `JS_Recon_Reveal`'s begin play (class at 31049); "Recon Wing" is a name no line gives.
- Section 1.1, added: a listen server (net mode 2) also takes the IS_CLIENT branch, so the original line runs only in
  net mode 1; and the original calls inside begin play, the candidate at its next look.
- Section 1.2: which ability places the sentry is not READ (the table had stated `JSGA_PlaceObject` as read).
- Section 1.2, added: the sentry's two bare blocks (36680-36682, 36865-36867) have the shape the bundle gives
  server-only code that was removed (43725-43729, 67805-67811, 71072-71076). INFERRED support for "cut", no more.
- Section 1.2, added: four other stateful actors in `Developer/` modules have no script start either (3255, 3475,
  6420, 7143).
- Section 7: the header text is not in `mod/candidate/actor-state-machines.js`; it is only in
  `mod/restore-local-actor-state-machines.js`, on lines 1-2.

Start paths looked for and not found: grep of the bundle for `JS_Recon_ChargeFlash`, `ChargeFlashSM`, `ChargingUp`,
`WatcherSentry`, `ActorSM`, `activateStateMachine(` / `ActivateStateMachine(`, `bIsInitialState`, and the base classes
`JS_StatefulAbilitySystemActor` and `ASpectreStatefulActor`. The script's `tryStateTransition` (77728-77738) activates
a machine that is not running, but it is a method of `RedeployStateMachine` (77677), not called for
these two. The spawn operation (`SpawnActorOperation`, 75095) binds a callback and starts nothing. No other start was
found.

Two faults proven in the candidate and corrected there (both shown by a test that fails on the author's version and
passes on the corrected one):
1. A look that stopped itself (one look on which the range entry was not live, e.g. another controller in slot 0)
   left `active` true. A repeated `install` then answered `{"installed":true,"already-installed":true}` while nothing
   looked, and a drone placed after that was never started. Now `already-installed` needs the look to be running;
   otherwise the install is made anew (the shared record still prevents a second start). Test "checker: a look that
   stopped itself ...".
2. `over-cap` was counted once per look for each drone over the cap of 40, so it counted looks, not drones (43 drones
   over 5 looks gave a number far above 3). Now each such drone is counted once. Test "checker: over-cap counts
   drones ...".

Fixtures added for what the first tests did not reach: a drone already started by another hand (counted
`already-running`, not started again, its rows still kept); a drone destroyed between the look and the call (seen,
then destroyed while listed: not started, counted gone; destroyed by the start of another drone on the same look: not
started; destroyed inside the call: one `start-failed`, one error, no retry, still marked in the shared record; its
machine field read empty: `no-machine` once); two drones of one class (started once each, rows kept apart, one flash
wave each); the dispose word `remove` (stops the look, a waiting drone is not started, `report`, a second `remove` and
`pause` answer not installed, a later install starts only the drone no install started).

Checked and found as the author said: the candidate makes one call, the drone's own (`activateStateMachine` with
`ChargingUp`), and calls nothing else on the actor but reads (`IsActive`, `GetCurrentStateName`, `Role`,
`HasActorBegunPlay`, `IsPendingKill`); every refusal is counted under its own name; with the class or the list base
absent it sets no look; no step list, launcher or leave handler names it.

`git status --short` (checker's session): every tracked file marked changed was last written before the author's
first new file (the newest, `FIRST-PRINCIPLES.md`, at 17:35:17; the author's probe at 17:41:48, file times), and
`git diff HEAD` of the tracked files contains no mention of `placed-actor`. INFERRED from that: the author changed no
existing file. The four files of this work are untracked.
