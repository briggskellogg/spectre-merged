# Morrgen's trap: what the server did, what is restored, what is not

Written offline on November 29, 2026. Nothing here has run in the game. Files:
`mod/candidate/trap-state-machine.js` (the candidate), `mod/probe/trap-watch.js` (the watch),
`tools/test-trap-state-machine.cjs` and `tools/test-trap-watch.cjs` (offline tests, 18 pass).
Labels: READ (file:line), MEASURED (log), INFERRED (from what). "Bundle" is
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. The trap's module is
`runtime/JS_AreaControl_SlowTrap_Placeable.original.js`; its line N is bundle line N+11665 (READ: original
67 = bundle 11732, original 285 = bundle 11950). Bundle lines are used below.

## 0. What was measured before this

- MEASURED (`logs/feel-hits1-script-9-sound-facts-collect.json`): one placed trap,
  `BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C`, chain `JS_AreaControl_SlowTrap_Placeable` >
  `JS_SpectreOverlapActor` > `ASpectreOverlapActor` > `ASpectreStatefulActor`; the script class reachable as a
  global (`by-global` true); role 3 and local role 3; `ActorSM` present, `running` false, `current` None at first
  sight, 1 s and 5 s; `DMI_DecalRadius` and `DMI_MainSkeletalMesh` set (the trap's own begin-play ran);
  `ActivateAudioEvent` S_Trap_PlaceonGround; `ActivationDelay` 0.2; deploy voice tag VO.UTL.Kit6.Tertiary
  (valid); `StealthAudioEvent` and `UnstealthAudioEvent` null; `LifetimeLoop` empty.

## 1. The stripped server lines, worked out

### 1a. How and when the machine was started, and in which state
- READ bundle 11994-12010: the trap's `ReceiveBeginPlay` turns off three collisions, calls super, sets vision
  values and, under `IS_CLIENT`, makes the materials. No `activateStateMachine`.
- READ bundle 3980 (`JS_Aggro_ShowStopper_Stun`), 4905 (`JS_Bombard`), 5355, 6172, 30703: siblings start their actor
  machine in their own `ReceiveBeginPlay`, after `super.ReceiveBeginPlay()`, as
  `this.ActorSM.activateStateMachine('<first state>')`. The function: READ 76896-76898
  (`activateStateMachine(initialState) { this.ActivateStateMachine(initialState); }`).
- READ 11929-11949: the states are Inactive, Active, Triggered, Destroyed. READ 11704-11706 (Inactive.Activate
  goes to Active), 11753 (CheckOverlap goes to Triggered), 11757 (HandleOutOfHealth goes to Destroyed): no state
  leads into Inactive, and Inactive.onEnterState (11694-11703) starts the activation timer and posts the deploy line.
  So the first state is Inactive (READ, from the trap's own graph).
- INFERRED (siblings above, and `JS_WatcherSentryActor` 36857-36867, whose `ReceiveBeginPlay` has no start either
  although its states exist): the trap's start sat in `ReceiveBeginPlay` in a block this client build does not
  carry. Where in that function is not known; the siblings put it after `super.ReceiveBeginPlay()`.

### 1b. The four handlers: which event, in which state method, how removed
- READ 76093-76097 with 196682-196686 (`assert` throws an Error, `Utility/Assert.tsx`): `State.addListener` throws unless the
  machine does not use onConfigure or the call is inside onConfigure. READ 76114-76121: a machine uses onConfigure
  as soon as one of its states defines it; the trap's states all do (11691, 11722, 11845, 11899). So every listener
  the trap's states added was added in an onConfigure (READ, direct consequence of the assert).
- READ 76156-76157: `ReceiveOnCleanUpState` removes all of a state's listeners (`this.Listeners.removeAll()`),
  StateTypes 77440-77470 (a multicast delegate's listener is removed with `Remove`, a single one with `Unbind`,
  anything else is an assertion failure). So the removal was the state's own cleanup (READ).
- INFERRED that onConfigure runs on each entry into the state and cleanup on each exit (the native side is not
  readable): READ 1646-1651 (`RCCarAbilityState_Spawn.onConfigure` takes the pawn's eye position as the spawn
  origin), 1859-1866 (`RCCarAbilityState_Possessed.onConfigure` reads `SpawnedPawn`, which is set only during the
  Spawn state, 1663), 35192-35208 (`ProxMine_ArmedState`: collision on in onConfigure, off in onCleanUpState). A
  configure done once at the machine's start could not read either value.
- HandleOutOfHealth(): READ 11756-11758, trap HealthComponent 11954. Idiom READ 33433-33434
  (`IceBlock_Barrier_Active.onConfigure`: `this.addListener(this, this.ownerActor.HealthComponent.OnHandleOutOfHealth,
  this.onHandleOutOfHealth)`), also 4377, 30241, 33751, 36647 (other states). Recovered by the sibling's idiom.
- CheckVisibility(VisibilityCollision, OtherActor, OtherComp, OtherBodyIndex, bFromSweep, SweepResult) and
  EndVisibilityCheck(VisibilityCollision, OtherActor, OtherComp, OtherBodyIndex): READ 11759, 11775, 11824-11834
  (the reflected parameter types: primitive component, actor, primitive component, int, bool, hit result). These
  are the parameters of a primitive component's begin-overlap and end-overlap delegates, and the first is named
  after the trap's sphere `VisibilityCollision` (11959). Idiom READ 30963 and 30969
  (`RevealBlade_Revealing`: `OnComponentBeginOverlap(RevealCollision, OtherActor, ...)` bound with
  `this.addListener(this, this.ownerActor.RevealCollision.OnComponentBeginOverlap, ...)`), 25699-25700. Recovered by
  signature and the sibling's idiom.
- CheckOverlap(overlappedActor), one actor, returns a boolean: READ 11745-11755, 11810-11816. Not recovered: the
  script never names a delegate of a `USpectreOverlapComponent` (READ: across the bundle only `SpectreOverlapState`,
  `bUpdateWithLos`, `bIgnoreAlliesForLos`, `DeactivateAutomaticOverlapUpdate`, `GetScaledSphereRadius`,
  `SphereRadius`, `AttachParent`, `SetCollisionProfileName` are used on such components), and the reflected names
  of that class in the object dump are rewritten (READ `logs/range-objects.tsv`, outer 1dde748a100: five rewritten
  names beside `HandleBeginOverlap`, `HandleEndOverlap`, `IsActorExcludedFromOverlap`). INFERRED candidate: the
  component's `OnBeginOverlap`, from `ProxMine_ArmedState.onOverlapBegin(OtherActor)` (35200) whose binding is gone
  from this client while its removal `this.ownerActor.AbilityOverlap.OnBeginOverlap.RemoveAll(this)` is still there
  (35206). That component is a `USpectreAbilityOverlapComponent` (35343), not the trap's class. The watch reads which
  of these delegates exist on the trap.

### 1c. Other traces
- READ 11732: Active.onEnterState reads `DetonationOverlapComponent` into a constant and never uses it. Because of
  the assert above, what used it was not an `addListener`. Not recovered. INFERRED candidates, neither chosen:
  `ActivateAutomaticOverlapUpdate()` (as ProxMine 35196), or a pass over
  `SpectreOverlapState.OverlappingActorsReplicated` calling CheckOverlap (the boolean return would stop such a pass;
  the read itself as 3995, 5821).
- READ 11996: begin-play turns `VisibilityCollision` off; nothing in the client turns it on. INFERRED that the
  server (or a stripped block) turned it on in Active (idiom ProxMine 35193 in onConfigure; 30964, 25701 right after
  binding).
- READ 11685-11686, 11974-11975: the module imports `JS_SpectrePlayerController` and `GameplayNotifications` and
  defines the texts TRAP TRIGGERED and TRAP DESTROYED and their icons (12183-12197), and uses none of them. The
  sibling idiom is READ 36711-36714 (`GameplayNotifications.sendMessageToClient(controller, text, icon,
  GameplayTags.UI.GameplayNot...)`), but the trap module does not import GameplayTags, so its last argument is not
  known. Not recovered.
- READ 12150-12153, 12228-12237: `Triggered1pAudioEvent`, `Destroyed1pAudioEvent`, `TeamVODestroyGameplayTag`,
  `TeamVODetectGameplayTag`, `TeamVODisarmGameplayTag` are declared and never read. Not recovered (who heard them and
  when is not in the client).
- The slow itself: READ 11858 (Triggered turns on `TriggeredSlowCapsuleComponent`, attached to the ability overlap
  component 11980) and 11859/12049 (`SphereOverlap` on). No script applies an effect, so the slow is the native
  overlap actor's (INFERRED from the attachment). The game's own; nothing stood in for.
- READ 11914-11916: Destroyed ends the machine and does not destroy the actor. Whether the health component destroys
  it is not in the script. The game's own; untouched.
- Team: READ 11738, 11750: the trap compares against its `SpectreTeamAlignment`; nothing in the module sets it.
  INFERRED set natively when placed. Untouched; the watch reads it.

## 2. Evidence table: what the candidate does

| Step (word) | The trap's own line | Modelled on | Label |
|---|---|---|---|
| 1 Start the machine in Inactive, once per trap, after its begin-play (`install`) | no call in 11994-12010; first state from 11694-11706, 11753, 11757 | 3980, 4905, 5355, 30703 | SIBLING-IDIOM (call), first state READ from the trap's graph |
| 2 Active.onConfigure: `addListener(this, ownerActor.HealthComponent.OnHandleOutOfHealth, HandleOutOfHealth)` (`install`) | 11756-11758, 11954; onConfigure forced by 76094-76095 | 33433-33434 | SIBLING-IDIOM |
| 3 Active.onConfigure: `addListener(this, ownerActor.DetonationOverlapComponent.OnBeginOverlap, CheckOverlap)`, only if it is a multicast delegate (`install-overlap`) | 11745-11755, 11956 | 35200, 35206 (another component class) | INFERRED |
| 4 Active.onConfigure: `addListener` of CheckVisibility / EndVisibilityCheck to `VisibilityCollision.OnComponentBeginOverlap` / `OnComponentEndOverlap`, and `VisibilityCollision.SetCollisionEnabled(1)` (`install-visibility`) | 11759-11790, 11959, 11996 | binding 30963/30969, 25699-25700; collision 35193 | binding by signature (SIBLING-IDIOM), collision INFERRED |

Line by line, game's own or stand-in (`mod/candidate/trap-state-machine.js`):
- Guards, word, report, pause, resume, remove, dispose, the 50 ms look: the candidate's own scaffolding, the shape
  of `mod/candidate/operation-sounds.js` and `mod/restore-local-explosion-actors.js` (polling, because nothing
  hands a placed actor to script; READ `tools/pending/abilities2/placed-and-targeted.md` 4.2 and the explosion
  adapter's header).
- Finding the trap: `GetAllActorsOfClass(GWorld, ASpectreOverlapActor)` and `instanceof` the trap's script class
  reached as a global with its name joined at run time: the way `mod/probe/sound-facts.js` 158, 224-226 finds it
  (MEASURED working in hits1).
- "Begun" test `actor.DMI_DecalRadius`: the trap's own begin-play sets it (READ 12002; MEASURED set at first sight).
  A stand-in for "after ReceiveBeginPlay".
- `machine.IsActive()`, `GetCurrentStateName()`: the game's own readers (as sound-facts.js reads them). A machine
  already running is left alone and gets no bindings.
- `machine.activateStateMachine('Inactive')`: the game's own function; the stand-in is that it is called, and when.
- Finding Active's prototype: the state object `machine.Active` (or the machine's `Graph`), up its chain to the
  prototype that owns onConfigure, onEnterState and the four handlers (READ 11721-11799). Wrapping its onConfigure:
  the stand-in's carrier. The original onConfigure runs first, unchanged, with the same this and arguments (it
  configures the activation sound, 11722-11729), then steps 2 to 4, only for traps this script started.
- `this.addListener(...)`: the game's own function on the state; the listener is a counting function that calls
  the state's own handler with the same this and arguments, and swallows and counts an exception (the only change
  of behaviour: an error in the game's handler is counted instead of reaching the engine).
- Removal of what steps 2 to 4 bound: the game's own state cleanup (76156-76157). `dispose()` puts back the one
  function it replaced (Active's onConfigure, the same descriptor, only if the wrapper is still in place); machines
  started stay running; listeners already bound stay until their state is cleaned up.
- Marks into an open sound recording: `global.soundCapture.mark('trap <n> <what>')` at seen, machine-started,
  entered-inactive / active / triggered / destroyed, out-of-health, check-overlap-true, machine-ended, gone.

## 3. Not recovered, and why
1. Which delegate CheckOverlap was bound to (1b): the client never names a delegate of the trap's component class.
   Step 3 is a labelled inference behind its own word; it also binds nothing if the delegate is not a multicast one.
2. What Active.onEnterState did with `DetonationOverlapComponent` (11732): two candidates, no evidence to choose.
3. The exact moment of the start: inside `ReceiveBeginPlay`, unreachable; the candidate starts at the first look
   after the trap's begin-play (up to about 50 ms plus a frame later; INFERRED from the look interval).
4. The notifications TRAP TRIGGERED / TRAP DESTROYED: the call's last argument is unknown (1c).
5. The 1P sounds and the three unused voice tags: no reader left.
6. Whether the visibility collision was turned on, and by whom: the handlers are presentation (a local sound and
   the mesh's hidden flag, 11771-11773) yet their binding is missing; step 4 is the inference.
7. Whether the native machine configures per entry (1b): INFERRED from script use, not read.

## 4. Hazards
1. The overlap sort. MEASURED earlier (FIRST-PRINCIPLES.md 413; `tools/pending/abilities2/placed-and-targeted.md`
   4.1, READ from bridge code): the bridge prepares only components of actors from `LibSpectre.SpectreSpawnActor`;
   the trap is placed by the native spawn operation, so its `DetonationOverlapComponent` and its ability overlap
   component are not prepared, and the game ends if such a component runs its update with two or more actors in it.
   Which steps switch on overlap updates:
   - Step 1 and 2: none. Step 1 makes the trap's own Active state run, which turns nothing on (11730-11744).
   - Step 3: turns nothing on itself. A true CheckOverlap enters Triggered, whose own code turns on
     `TriggeredSlowCapsuleComponent` (on the ability overlap component, 11858, 11980) and `SphereOverlap`
     (11859, 12049). With the dummy and a body both inside the slow capsule, that is two actors.
   - Step 4: turns on `VisibilityCollision` (attached to the root, 11984). Whether the root is itself an overlap
     component is not known (ASpectreOverlapActor is native); assume it may feed one.
   - Not switched by anything here, and not known: whether `DetonationOverlapComponent` already updates on its own
     from placement. ProxMine turns its own update off explicitly (35108, 35356), which suggests the default is on
     (INFERRED). MEASURED in hits1: a trap was placed and the game survived, nothing stood in it.
   Test order: `install` may run on v60 now. `install-overlap` and `install-visibility` only after the bridge's
   overlap guard covers every component (the v62 line) has passed its proving run, or with the body more than the
   slow radius (watch: `slow-radius`) away from the trap.
2. The activation sound needs `LibJavascript.Object_IsServer(operation)` to be true (READ 73673) with the trap as
   emitter (READ 73649: `soundEmitter` defaults to the owner actor). Not measured for the trap. The range setup's
   operation-sounds step answers true only for the local player's bodies' operations, so a false answer here stays
   false ('not-local' in its report). If the trap reaches Active and is silent, that is a separate missing piece.
3. `StealthAudioEvent` / `UnstealthAudioEvent` are null (MEASURED hits1): with step 4 the trap's own CheckVisibility
   passes null to `LibAudio.playLocalSound` (11771). Effect unknown; an exception is caught and counted.
4. The kit walk presses Fire; a shot may hit the trap's mesh (`BlockAllDamage`, 11985): with step 2 that leads to
   Destroyed (the game's own handler). Allowed for in the pass terms.
5. The candidate replaces one function on a prototype shared by every trap (Active's onConfigure); no other class is
   touched (tested offline). It never calls `ActivateAutomaticOverlapUpdate`.

## 5. Proposed stages (one run, build v60, two range entries)

Assumptions: the kit walk places the trap in its last slot, in front of the body, as in hits1 (MEASURED there);
the dummy does not move; the body does not move during the walk. Walking a body into the trap is not proposed: both
bodies are the player's team and the trap's own CheckOverlap ignores its own team (11750), so it could only add a
second actor to the components (hazard 1). A trigger test needs the dummy inside the detonation capsule: the first
entry's watch says whether it is (`dummy-cm` against `detonation-radius`). Placing the trap at the dummy on purpose
would need a new stage and is not proposed here.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag trap1 -BuildVersion 60 -MasterVolume 0.3 -Kits AreaControl -KitPass trapon -Stages gate,script:mod/probe/trap-watch.js:start,script:mod/probe/sound-capture.js:start-a:1,kitsthree,script:mod/probe/trap-watch.js:report:8,script:mod/probe/trap-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/trap-watch.js:stop,soundsreport,leave,reenter,gate,script:mod/candidate/trap-state-machine.js:install,script:mod/probe/trap-watch.js:start,script:mod/probe/sound-capture.js:start-b:1,kits,script:mod/probe/trap-watch.js:report:8,script:mod/candidate/trap-state-machine.js:report,script:mod/probe/trap-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/trap-watch.js:stop,soundsreport,script:mod/candidate/trap-state-machine.js:remove,leave

Script stages are numbered in order: 1 watch start, 2 capture a, 3 watch report (then 8 s), 4 watch collect,
5 capture stop, 6 watch stop; 7 candidate install, 8 watch start, 9 capture b, 10 watch report (then 8 s),
11 candidate report, 12 watch collect, 13 capture stop, 14 watch stop, 15 candidate remove. Entry 1 walks three
kits with label 'three' (AreaControl last), entry 2 only AreaControl with label 'trapon', so the kit files differ.
Later, after the overlap guard is proven, the same second entry with `install-overlap` (and separately
`install-visibility`), only if entry 1 showed the dummy inside `detonation-radius`.

## 6. Proposed pass terms (written before any run)
Looks: candidate 50 ms, watch 100 ms; every time range below is wider than two looks.
1. Fault reproduced, entry 1: `logs/feel-trap1-script-4-trap-watch-collect.json`: exactly one item of kind 'trap';
   every row has running 0 and state 'none'; the overview's `at` minus the trap's `seen-ms` is at least 5000.
2. Start, entry 2: `logs/feel-trap1-script-11-trap-state-machine-report.json`: `traps-seen` 1, `machines-started`
   1, `start-failed` 0, `already-running` 0, `active-prototype` 'found and wrapped', `errors` empty;
   `traps[0].rows[0]` is [t0, 'inactive'] with t0 minus `traps[0].seen-ms` between 0 and 300.
3. Arming: `traps[0].rows[1]` is [t1, 'active'] with t1 minus t0 between 100 and 450 (ActivationDelay 0.2 s,
   MEASURED); `entered-inactive` 1, `entered-active` 1, `configure-active` 1, `bound-health` 1, `bound-overlap` 0,
   `bound-visibility` 0; `entered-destroyed` 0 or 1 (hazard 4) and `transitions` 1 or 2 accordingly;
   `entered-other` 0, `configure-other` 0.
4. The watch agrees: `logs/feel-trap1-script-12-trap-watch-collect.json`: the trap's rows contain, in this order,
   a row [*, 1, 'inactive'] and a row [*, 1, 'active'], the second 100 to 550 ms after the first; in every `facts`
   entry `visibility-collision` and `slow-collision` are as in entry 1's first facts entry (the `install` word
   switches nothing on); `once.delegates` present (its values are the measurement for `install-overlap`).
5. Removal: `logs/feel-trap1-script-15-trap-state-machine-remove.json` is {"removed":true}.
6. The game survives: `logs/hands-off-trap1.txt` shows the second 'leave' done and the runner closing the client;
   no access violation in `logs/blackbox-trap1-*.bin`.
7. Sound, deciding the next step rather than passing the candidate: in `logs/smcapture-trap1-b.wav`, the marker
   'trap 0 entered-active' and a sound onset 0 to 600 ms after it; in `logs/smcapture-trap1-a.wav` nothing after
   'watch trap 0 seen' plus 0.2 s that is not also there in entry 2 before 'trap 0 entered-active'. If there is no
   onset, the operation-sounds report printed by 'soundsreport' after entry 2 tells which half failed
   (hazard 2). The deploy voice line at 'trap 0 machine-started' is recorded as observed or not, no term.

## Review

Second reader, November 29, 2026, offline. I read the trap's module, the state machine base, the class generator,
the siblings, the runner and the reader myself. Every line number below is a bundle line unless a file is named.
Tests now: 20 pass (`node --test tools/test-trap-state-machine.cjs tools/test-trap-watch.cjs`, MEASURED in this session).

### R1. Is each restored step carried by the evidence
- Step 1, start in Inactive: carried. READ 3980, 4905, 30703 (`'Deploying'`), 5355, 6172 (another machine) start an
  actor machine with `activateStateMachine('<first>')`, and 76896-76898 is that function. Inactive is READ from the trap's
  own graph (11704-11706, 11753, 11757: nothing leads into Inactive). The moment (a 50 ms look after begin-play, instead
  of inside ReceiveBeginPlay) and the begun test (`DMI_DecalRadius`, READ 12002) are stand-ins and are labelled so.
- Step 2, health listener in Active.onConfigure: carried. READ 76093-76097 (the assert), 196682-196686 (`assert` throws),
  76109-76113 and 76766-76773 (a machine whose states define onConfigure switches to the new setup), so a listener of a
  trap state can only have been added in an onConfigure. Event READ 33434 (`IceBlock_Barrier_Active.onConfigure`, the
  same delegate, in onConfigure), also 4377 (`BombTosser_SM.onConfigure`). Removal READ 76156-76157 and 77459-77476.
- Step 3 (`install-overlap`): INFERRED and behind its own word, as the notes say. Nothing in the client names a delegate
  of a `USpectreOverlapComponent`; ProxMine's removal (35206) is on another class.
- Step 4 (`install-visibility`): binding by signature, behind its own word. The collision step is INFERRED. Note that the
  siblings cited for "bind, then turn the collision on" (30963-30964 RevealBlade, 25699-25701 SeekingState) do both in
  onEnterState of machines on the old setup (they use `onNewOwner` and `setTimer`, READ 30958-30961, 25704). Only
  ProxMine 35192-35194 turns a collision on in onConfigure, and it turns it off again in onCleanUpState (35206-35207).
  The candidate turns `VisibilityCollision` on and never off, so after Active is left the sphere stays on with no
  listener. That is a difference from the only onConfigure precedent. Not changed here, because adding the turn-off
  would be a further inference. It must be decided before `install-visibility` runs.
- Nothing un-evidenced inside `install` except the scaffolding: the 50 ms look, the 40-trap cap, and the counting
  wrapper. That wrapper swallows an exception thrown by the game's handler, which the original would not do.

### R2. Would it run as written
- Fixed, real defect: the trap was marked as started here only after `activateStateMachine` returned. If the native
  machine configures its states inside that call (the notes' 1b is only INFERRED), the wrapper saw `started` still
  'not-yet', counted `configure-other` and bound nothing. Now `started` is 'starting' just before the call, and the
  wrapper accepts 'starting' or 'here'. New test: `configureAtStart` fixture. Under that reading the health listener
  is bound while the trap is still Inactive. What a transition from a state that is not current does is unknown
  (native). That only matters if the trap is shot during its 0.2 s Inactive.
- Fixed, fragility: the Active prototype was looked for once, before the first start, and a miss was final ('not found'
  for the whole install). READ 76766-76773: `ReceiveOnStateMachineConstructed` walks `this.Graph`, so the states exist
  once the machine is constructed. But whether they can be read from script before the start is unmeasured. Now it is
  looked for again on every look while a trap started here is Inactive. New test: `statesLate` fixture.
- Fixed, fragility: the prototype test needed the four reflected handlers as own properties of the same prototype as
  onConfigure. READ 212596-212765: the class generator sorts decorated methods into `UFunctions` and the rest into
  `JSFunctions` and hands both to the native `CreateClass` (212746), whose layout of the result's prototype is not
  readable. Now the nearest prototype that owns `onConfigure` (the one `this.onConfigure` resolves to) is taken if the
  handlers resolve on it. Only the Active state class has them.
- Names: the local and label rule holds. No `listeners`, `method`, `pos`, `property` or `size` (checked by the test,
  READ the text). The result key `alreadyInstalled` and some locals (`trapClass`, `stepsKey`) are camel case, as in the
  precedents `mod/candidate/operation-sounds.js` 53 and `viewer-sounds.js` 50, and are not spelled like a reflected
  name. Left as is. The state names 'Inactive', 'Active', ... are game names used as names (intended), compared with
  `GetCurrentStateName()` as `mod/probe/sound-facts.js` does.
- Reaching classes: the trap class goes through `global[...]`, with the name joined at run time, as sound-facts.js does
  (MEASURED by-global true in hits1). The Active state goes through the instance's prototype chain, as
  `mod/restore-local-explosion-actors.js` 132-133 does. `machine.Graph` is a real member (READ 76772).
- Listeners leave with their state (READ 76156). Installing twice with the same word does nothing. A new word disposes
  the old install, and a trap the old one started is then 'before' and is not started again (tested). A new range entry
  is a new context, and the look stops itself when the controller or player state changes. `dispose()` puts back the
  one descriptor it replaced. Machines started stay running. That is the original's behaviour for a placed trap, not a
  leftover.

### R3. Harm to others
- One function is wrapped: `onConfigure` of `AreaControlSlowTrap_ActiveState`. That class is used only by
  `AreaControlSlowTrapActorSM` (READ original 264-284). The wrapper does nothing for a trap this install did not start.
- Other players' traps: the candidate starts every trap whose machine is not running, whoever placed it. That matches
  what the server did for every trap (INFERRED, same evidence as step 1), and a trap already running is left alone.
  None exist in the range.
- Overlap updates: agreed with hazard 1. `install` turns on no collision and calls no overlap update (READ 11730-11744,
  11690-11706). It does newly let the native machine run for the trap. Whether a running `ASpectreStatefulActor`
  machine does anything native per frame is not readable (the trap's states add no tick listeners). The test order in
  the notes (`install` alone first) stands.

### R4. Do the tests fail when the logic is broken
Mutations made in scratch copies (`scratchpad/trap/mutate.cjs`, `mutations.json`), both test files run on each, MEASURED:
- start in 'Active' instead of 'Inactive': 13 of 20 fail. Caught.
- bind for every trap, not only those started here: 1 fails. Caught.
- `dispose()` leaves the wrapper in place: 1 fails. Caught.
- double start (the already-running check removed): 1 fails. Caught.
- no begun test: 1 fails. Caught.
- the watch writes running 0 for a running machine: with the builder's tests, 18 of 18 passed. Not caught, and pass
  term 4 depends on that flag. Fixed: the watch test now checks [running, state] per row. 1 fails now. Caught.
- the builder's order ('here' set after the start call), against the new `configureAtStart` test: 1 fails. Caught.
- no second look for the Active prototype, against the new `statesLate` test: 1 fails. Caught.
- wrong label for Active: 2 fail. Caught.
- control (no change): 20 pass.
What the tests cannot say: how the native machine, the delegates and the components really behave. They run the
trap's own module unchanged on stand-ins.

### R5. Stages and terms
The file names are right. READ `tools/run-hands-off-session.ps1` 297-299: the script counter is not reset by
`reenter`, and names are `feel-<Tag>-script-<n>-<file name without .js>-<word>.json`. Stages 4, 11, 12 and 15 are
the files named. Tag `trap1` has no transcript yet (MEASURED, `logs/` listing), and a reused tag is refused (89).
`kitsthree` ignores `-Kits` and walks Soldier, Guardian, AreaControl (READ 1630-1636). `-Kits AreaControl -KitPass trapon`
apply to `kits`. Changes to the terms so that each is decidable without judgement:
- Term 1: the kit walk selects the starting sponsor again at its end (READ 40-45), and whether that removes the trap
  is not known. So read the rows before any [*,0,'gone'] row: all are [*,0,'none']. The span from `seen-ms` to the
  'gone' row (or to the overview's `at` when there is none) is at least 5000. A shorter span leaves term 1 undecided,
  not failed.
- Term 4: unchanged; the running flag is now tested offline.
- Term 6, as the runner writes it (READ 1795-1812, 1856): `logs/hands-off-trap1.txt` has the line "menu return:
  launcher reports the main menu ready again" twice, and the line "game exit code ... (closed by this runner)", not
  "ENDED BY ITSELF". For the recorder, `python tools/read-blackbox.py logs/blackbox-trap1.bin` prints "exit path:"
  without "unhandled exception". "No access violation in blackbox-*.bin" is not decidable as written: the recorder
  keeps exceptions that reach structured handling, and routine ones are counted there too (READ
  `tools/read-blackbox.py` 66-72).
- Term 7: as written it is not decidable. The marker 'trap 0 entered-active' is written at the candidate's next look,
  up to 50 ms after the entry. The activation sound starts on entry, so it can fall in the reader's "before" window
  and show no rise. "Comparable onset" and "says which half failed" are judgement: the operation-sounds report counts
  'not-local' calls without naming the sound (READ `mod/restore-local-operation-sounds.js` 94). Replacement: run
  `python tools/read-sound-capture.py logs/smcapture-trap1-b.wav --markers --onsets --after-ms 600` and take the marker
  'trap 0 machine-started' (written in the same call as the start, so Inactive's 0.2 s timer begins there). Result
  "activation sound heard" if an onset lies 150 to 600 ms after it. Otherwise "undecided" (a voice line or a kit sound
  may mask it), and the next step is a reader of `Object_IsServer` on the trap's operation. It does not pass or fail
  the candidate.

### R6. Open
- Not recovered, unchanged: the list in section 3.
- `install-visibility` leaves `VisibilityCollision` on after Active (R1); decide before it runs.
- Unmeasured: whether the state objects can be read before the start, where the class generator puts the handlers,
  and when the native machine configures. The candidate now copes with either answer, and its report says which
  happened (`active-prototype`, `configure-active`, `configure-other`).
