# Actor state machines nobody starts: one table, one candidate, one watch

Built November 29, 2026, offline. Nothing here has run in the game. Files:
`mod/candidate/actor-state-machines.js` (the candidate), `mod/probe/actor-machine-watch.js` (the watch),
`tools/test-actor-state-machines.cjs` and `tools/test-actor-machine-watch.cjs` (35 offline tests).
Labels: READ (file:line; a bare number is a line of `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`),
MEASURED (a log or recording), INFERRED (from what is said). Sources: `summary.md` and the six kit notes beside this file,
`mod/candidate/trap-state-machine.js` with `tools/pending/presentation3/trap.md` (and its "## Review"), FIRST-PRINCIPLES.md runs `trap2` and `trap3`.

## 0. The engine, taken from the trap candidate

Everything below is the trap candidate's, generalised; nothing was re-derived.
- The start is the machine's own `activateStateMachine(<first state>)` (READ 76896-76898), the call siblings make in their
  own begin-play (READ 3980, 4905, 5355, 6172, 22224, 30703, 31097, 33575, 35373). It is made once per actor, from a look
  every 50 ms, only when `IsActive()` is false, and only after the actor's own begin-play has run. The moment is a
  stand-in (the original sat inside begin-play or a spawner's callback), as for the trap.
- The begin-play sign: where the class's own begin-play writes a field the candidate uses it, as `DMI_DecalRadius` for the
  trap: `OwningPlayerState` for the Wave Scan device (READ 36235), `DecalDMI` for the Patches robot (READ 22792). For the
  others the class's begin-play writes nothing the script can tell from a default (READ 10444-10446, 26002-26005,
  36549-36557, 36857-36867, 30405-30428, 23303-23308), so the game's own test `LibSpectre.HasActorBegunPlay(actor)` is used
  (READ 8590, 77661, 77953). Without that function nothing is started (`no-begun-test`). Not measured from a sent script.
- An actor is counted as started here from just before the call (`starting`), so a configure inside the call is ours (trap.md R2).
- Listeners are added with the state's own `addListener` in the state's own step and leave with its own cleanup
  (READ 76093-76097, 76156-76157, 77459-77476). In a machine on the new setup that step is `onConfigure` (the assert,
  READ 76093-76095); in one on the old setup (no `onConfigure` anywhere) a state adds its listeners on entry, as the
  sentry's own Searching does for `OnHandleOutOfHealth` (READ 36683), so the step is `onEnterState`. The state's prototype
  is found as the trap candidate finds Active's: the nearest prototype that owns the step and on which the handler
  resolves, looked for before each start and again while a binding is unwrapped (trap.md R2).
- Classes are reached as `global[<name joined at run time>]` (MEASURED for the trap class only: `by-global` true in hits1);
  actors are listed by their native base and told by `instanceof` (`ASpectreOverlapActor`, MEASURED for the trap;
  `AAbilityProjectile` and `ASpectreStatefulActor`, READ as the bases at 67774 and 36801/65357, not measured as lists).
  An actor an earlier entry already matches, or one pending kill, is not considered.
- Counted per class: seen, started, already-running, not-begun, no-begun-test, start-failed, no-machine, entered-<state>,
  entered-other, transitions, machine-ended, gone, and per binding configured, configure-other, paused, bound,
  no-delegate, collision-on, calls. An open sound recording is marked `machine <key> <index> <what>`.
- Words: `install` (DIRECT and SIBLING-IDIOM entries, no INFERRED binding), `install-inferred` (all), `install-<key>`
  (that entry alone, no INFERRED binding), `install-inferred-<key>` (that entry with its INFERRED bindings), `report`,
  `pause`, `resume`, `remove`. Machines started stay running after `remove` (as the trap's do); a wrapped step is put
  back only if the wrapper is still the one in place.

## 1. The table

| key | kit, item | script class . machine | first state, evidence | begun sign | label |
|---|---|---|---|---|---|
| dead-zone | AugmentedReality, Dead Zone | JS_DistortionField_OverlapActor . DistortionFieldSM | Active: the only state no transition enters (READ 10383: Active leads to WindingDown; nothing leads to Active); begin-play only calls super (READ 10444-10446); `DistortionFieldSM` named only at its declaration (summary, second reader) | HasActorBegunPlay | SIBLING-IDIOM: JS_Recon_Reveal starts its machine in its own begin-play with the first state's name (READ 31097), also 3980, 4905, 22224 |
| nano-sphere | Momentum, Nano Sphere | JS_Momentum_SeekerProjectile . SeekerSM | StartingUp: nothing enters it (READ transitions 25645, 25653, 25680, 25704, 25720, 25780, 25828) | HasActorBegunPlay | SIBLING-IDIOM: JS_Scout_SeekerProjectile, same base and the same `bDelayedRegister` (READ 6162 / 25997), starts its seeker machine in begin-play (READ 6172) |
| wave-scan-dagger | Lookout, Wave Scan (the thrown dagger) | JS_PulseScanner_Projectile . ProjectileSM | Waiting: nothing enters it (READ 36482 leads to SpawnDevice only); begin-play has no start (READ 36549-36557); the bundle's only `ProjectileSM.activateStateMachine` is Vanguard's (READ 22224) | HasActorBegunPlay | SIBLING-IDIOM: GAP_Vanguard_Secondary starts its ProjectileSM after super (READ 22224). The start is unconditional, not in an IS_CLIENT else (Lookout second reader) |
| wave-scan-device | Lookout, Wave Scan (the planted device) | JS_PulseScanner_PlantedActor . ActorSM | Deploying: nothing enters it (the transitions of 35928-36117 lead to ChargingUp, FireWave, Deployed and ShuttingDown only) | OwningPlayerState (READ 36235) | INFERRED, see below |
| arc-sentry | Lookout, Arc Sentry | JS_WatcherSentryActor . ActorSM | Deploying: `bIsInitialState = true` (READ 36636), nothing enters it | HasActorBegunPlay | SIBLING-IDIOM: begin-play starts in 'Deploying' (READ 3980, 4905, 30703); the no-argument spawner start (READ 1063, 12842) would rely on the flag, the name is passed instead |
| glare-burst | Recon, Glare Burst | JS_Recon_ChargeFlash . ActorSM | ChargingUp: the class's own line `this.ActorSM.activateStateMachine('ChargingUp')` (READ 30426) | HasActorBegunPlay | DIRECT: the line is the class's own, in the else of `if (Entry_1.IS_CLIENT)` (READ 30406-30427), and IS_CLIENT is true in standalone (READ 7979-7983), so it never runs here. It ran only on a dedicated server (net mode 2 also has IS_CLIENT true; Recon second reader) |
| pathmaker-dome | Kit8, Pathmaker dome | JS_Kit8_RecallShield . ActorSM | ShieldGrow: `bIsInitialState = true` (READ 23130), nothing enters it (READ 23144, 23187, 23319) | HasActorBegunPlay | SIBLING-IDIOM: 3980, 4905, 31097 |
| patches-robot | Kit8, Patches (the healing robot) | JS_Kit8_HealingRobot . ActorSM | BotWindUp: no state flagged, nothing enters it (READ 22538, 22582, 22631, 22673) | DecalDMI (READ 22792) | SIBLING-IDIOM: 3980, 4905, 5355, 30703, 31097. Inert here, see 3 |

One binding, behind the word `inferred`:

| entry | binding | evidence | label |
|---|---|---|---|
| arc-sentry | in Searching's own `onEnterState`, after the original: `this.addListener(this, owner.VisionOverlapTriggerComponent.OnBeginOverlap, handleOverlap)` when that is a multicast delegate, then `owner.VisionOverlapBoxComponent.SetCollisionEnabled(1)` | `handleOverlap(otherActor)` (READ 36689) has no binding anywhere (Lookout second reader, grep 36600-36950); its one-actor signature is CheckOverlap's and ProxMine's (READ 35200); `VisionOverlapTriggerComponent` is a USpectreOverlapComponent (READ 36807); such a component has a multicast `OnBeginOverlap` (MEASURED trap2, `once.delegates`); the box is switched off in begin-play (READ 36859) and on nowhere | INFERRED: which delegate (as trap step 3), and the collision. Like the trap's `install-visibility` (trap.md R1), the box is not switched off again: Searching has no exit step that would do it |

Why the device is INFERRED although its start is carried by siblings (READ 4905, 30703): the machine reaches FireWave,
whose spawn operation spawns a JS_PulseScanWave_Projectile (READ 36019-36047) that needs steps nothing in the client keeps:
`onActorSpawned` has no binding (READ 36048), `storedDirection` and `storedLifetime`, which it would pass to `Shoot`, are
never written (READ 36054-36055), and the wave's own Active state is emptied (READ 35608-35612). The wave's begin-play
clears its life span and starts its own loop `Lookout_PulseScan_Wave_Friendly` (READ 35680-35686). So started alone the
device would leave three waves that are never shot and never end, each with a loop (INFERRED from those lines). That is
not the original, and nothing in the client says what the missing step was. Off unless `install-inferred` or
`install-wave-scan-device` asks.

## 2. What each item should then do, from its own script, and how a run shows it

All expectations below are the classes' own code (READ); whether they happen in the game is unmeasured. The watch reads
each actor's own timing values once (`once`), because they are UPROPERTYs a Blueprint may set (READ 10441-10442 and
their UPROPERTY lines, e.g. 10468, 23371, 23379, 30479, 37055); the script defaults are given in brackets.
- dead-zone: Active (timer total-duration minus wind-down-duration [9 s], loop `AR_DistortionField`, READ 10381-10388),
  WindingDown (wind-down sound, `OnBeginWindingDown`, READ 10401-10411), then `destroy()` after wind-down-duration [1 s].
  Watch: rows active, winding-down, gone. Sound names: an `AR_DistortionField` loop row. What the field does to a pawn
  inside is native or Blueprint and not established (AugmentedReality second reader).
- nano-sphere: StartingUp waits for `OnProjectileInitialInterpolationCompleted` (READ 25676-25681), which is native and
  not established to fire here. Then Seeking (sphere collision on, READ 25701; seek-duration [6 s]), ShuttingDown
  (`MulticastOnBeginShuttingDown`), destroy after shutdown-duration [1 s] (READ 25867-25898). It cannot latch on: its
  overlap handler returns on IS_CLIENT (READ 25770-25771), left out. Watch: starting-up, then seeking or nothing.
- wave-scan-dagger: Waiting listens for `OnProjectileExploded` (READ 36478); SpawnDevice plants PlantedDeviceClass with
  its own bServerOnly SpawnActorOperation (READ 36489-36500) and destroys the dagger after shutdown-duration [0.2 s]
  (READ 36504-36506). A bServerOnly spawn operation does spawn here (MEASURED: the prepared wall, walk-facts.txt 66).
  So the game's own code makes the device; nothing more is needed for that step. Watch: waiting, spawn-device, gone,
  and a wave-scan-device actor appearing (not running under `install`). Hazard: in names1 the dagger exploded 108 ms
  after it was first seen (MEASURED, Lookout note); a start later than the explosion leaves it in Waiting until its life
  ends (about 10 s, MEASURED life 9.95), which shows as waiting then gone with no spawn-device.
- wave-scan-device (INFERRED word only): Deploying [0.25 s], ChargingUp [1 s], FireWave, Deployed, three times, then
  ShuttingDown [3 s] and destroy (READ 35928-36117); widget, charge and fire sounds. The waves stand still (section 1).
- arc-sentry: Deploying [2 s, warm-up sound] then Searching: the pivot turns (TransformOperation, READ 36679) and the loop
  `Sentry` plays (READ 36674, 36824). Searching has no end of its own; it ends only on out of health (READ 36683).
  Watch: deploying, searching, `pivot-yaw` changing. With the INFERRED binding: `scan-collision` 1; whether the dummy is
  spotted also needs the dummy to cast to JS_SpectrePawnFT (READ 36691) and the source item to be set (READ 36703);
  the watch's `once` reads both, plus the delegate's kind, without the binding.
- glare-burst: ChargingUp [1.25 s, place sound, loop `Recon_ChargeFlash`], Flashing (its own SpawnActorOperation fires
  JS_Recon_ChargeFlash_Projectile forward, READ 30287-30303), FlyingOff after fly-off-time minus charge-up-time [1.25 s],
  which sets a life span of shut-down-time [1.75 s] (READ 30321-30325). Watch: charging-up, flashing, flying-off,
  `life-on` true, gone. Where the drone stands without a ping is not established (PayloadTransform identity unless a
  ping is found, Recon second reader); the watch's `origin-cm`, `dummy-cm` and `body-cm` record it.
- pathmaker-dome: ShieldGrow [1 s, grow sound, scale operations], ShieldActive [20 s], ShieldShuttingDown (shield mesh
  collision 0, health off, READ 23205-23215). Watch: shield-grow, shield-active, shield-shutting-down, `shield-collision` 0.
- patches-robot: never seen here, because nothing spawns the robot (section 3).

## 3. Left out, and why

- Siphon Wave (Remnant): its Active state's `onExitState` dereferences `SiphonOwnerPlayerState.PawnPrivate` without a
  null test (READ 31536-31546), and only the device sibling's spawn callback writes that field (READ 33809, with the box
  switched on at 33812). Starting the machine alone would throw on every exit (Remnant second reader). Setting the owner
  is a spawn-callback stand-in, beyond a start and a binding: not built. Also behind it: the overlap binding (sibling
  28436) and the floor marks behind `if (IS_CLIENT) return` (READ 31549-31551).
- Hull Mine (Lookout): does not fit. Its machine is started by the game (READ 35373; its landing sound MEASURED played in
  names1). What is missing is `Armed.onOverlapBegin` bound in the Add(this, handler) form whose `RemoveAll(this)` the
  state still runs (READ 35200, 35206; pair idiom 6174/6178), on a machine that is already running. That needs a
  binding-only mechanism for running machines; where in Armed the Add went is INFERRED, and the Detonating source-item
  assert (READ 35234) is not established for the explosion-actor step's spawn.
- Patches: the robot's spawn (the server half of `JS_Vanguard_Primary_Moving.ReceiveBeginPlay`, READ 23557-23568;
  sibling 23745-23765) is a spawn the server made and no machine of the client makes it. Left out; the robot's entry is
  therefore inert.
- Wave Scan: everything after the device's FireWave (section 1).
- Nano Sphere: the narrowed IS_CLIENT answer for the overlap handler (READ 25770), the DrainEffectOp configuration and
  `MulticastOnTetherAttached` (Momentum note: INFERRED, waits for the owner's word).
- Pathmaker dome: nothing ends ShieldShuttingDown and nothing destroys the dome: it has no timer (READ 23205-23215) and
  the dome's `WindDownLifetime` is declared and never read (READ 23282, 23375; the robot's own reads its at 22663). A
  trace of a stripped line, not recovered. Its health handlers `onHandleNoHealth` / `onHandlePointDamage` (READ 23317,
  23321) have no binding; where they were bound is INFERRED and they matter only with enemy fire (Kit8 note).
- Arc Sentry's spotting effect, notification and viewer sound run only through the INFERRED binding and the two gates above.
- Morrgen's trap: its own candidate.
- Not this mechanism (summary): Partition and Prepared Wall (InterpolatedState under authority), Dupe (clone
  initialization), Recon Wing and Dazzler (projectile place), Pulsefinder (works), Dual Amp and Forcefield (self buffs),
  Vector Wall (display hook and stripped presentation lines).

## 4. Offline tests (MEASURED in this session)

`node --test tools/test-actor-state-machines.cjs tools/test-actor-machine-watch.cjs`: 35 pass. Each class's module is
cut out of the bundle by its webpack header and run unchanged on stand-ins restated from the bundle (header of the test).
The trap's tests still pass (20). Breaks made in scratch copies
(`scratchpad/machines/mutate.cjs`, `mutate-watch.cjs`, results in `mutations.txt`), each caught (failing tests of 35):
start in the second state (18), no already-running check (1), no begun test (2), install takes INFERRED entries (2),
inferred bindings without their word (1), binding for actors not started here (1), dispose leaves the wrapper (1), no
class filter (7), a failing start not caught (1), dispose does not stop the look (1), a camel-case label (1), the
single-entry word takes everything (1), pause ignored (1), an actor of an earlier entry's class taken twice (1), a
pending-kill actor started (1). Watch (of 7): running flag always 0 (1), no gone row (1), facts every look (1), no class
filter (3), wrong field (2). What the tests cannot say: how the native machine, its groups, the delegates and the
components behave; the stand-in machine's order (onNewOwner on activation, configure per entry, operations started after
onEnterState, groups not entered) is INFERRED as in the trap's tests.

## 5. Proposed unattended runs (terms written before any run)

One run per kit with an entry; Remnant has none. Compared stage by stage with `logs/hands-off-trap3.txt` and the runner's
header (READ `tools/run-hands-off-session.ps1` 19-80): `gate` then `hitsetup` in each entry (the lesson of `trap1`:
without `hitsetup` the body faced away and the trap was never placed), then `script:` stages, then `kits` (after `gate`,
it uses `-Kits` and `-KitPass`), `soundsreport`, `leave`, `reenter`; `sound-names.js` stopped before `leave` (its header);
the candidate installed by a `script:` stage after `gate` and `hitsetup` in the second entry only, removed before `leave`.
Build: no `-BuildVersion`, as the latest runs (MEASURED killfeed2: "(NativeLocal, v65): 34 setup steps"). Tags are new
(no `logs/hands-off-asm*.txt`, MEASURED listing).

Template (TAG, KIT, WAIT per kit below):

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag TAG -MasterVolume 0.15 -Kits KIT -KitPass asm -Stages gate,hitsetup,script:mod/probe/actor-machine-watch.js:start,script:mod/probe/sound-names.js:start,script:mod/probe/sound-capture.js:start-a:1,kits,script:mod/probe/actor-machine-watch.js:report:WAIT,script:mod/probe/actor-machine-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/sound-names.js:stop,script:mod/probe/actor-machine-watch.js:stop,soundsreport,leave,reenter,gate,hitsetup,script:mod/candidate/actor-state-machines.js:install,script:mod/probe/actor-machine-watch.js:start,script:mod/probe/sound-names.js:start,script:mod/probe/sound-capture.js:start-b:1,kits,script:mod/probe/actor-machine-watch.js:report:WAIT,script:mod/candidate/actor-state-machines.js:report,script:mod/probe/actor-machine-watch.js:collect,script:mod/probe/sound-capture.js:stop:1,script:mod/probe/sound-names.js:stop,script:mod/probe/actor-machine-watch.js:stop,soundsreport,script:mod/candidate/actor-state-machines.js:remove,leave

Script stages are numbered 1 to 19 in order (the counter is not reset by `reenter`, trap.md R5) and saved as
`logs/feel-TAG-script-<n>-<file>-<word>.json`: 1 watch start, 2 names start, 3 capture a, 4 watch report, 5 watch
collect, 6 capture stop, 7 names stop, 8 watch stop; 9 candidate install, 10 watch start, 11 names start, 12 capture b,
13 watch report, 14 candidate report, 15 watch collect, 16 capture stop, 17 names stop, 18 watch stop, 19 candidate remove.

A limit of the runner that the terms work around: both entries' kit walks save `logs/feel-TAG-kit-asm-Sponsor_<KIT>.json`,
so the second walk's recording replaces the first's (READ runner 909 and 235-236). The off side of a kit-recording
comparison is therefore `logs/feel-names1-kit-names-Sponsor_<KIT>.json` (the same walk on v65, MEASURED, walk-facts.txt),
and each walk's printed per-slot lines in `logs/hands-off-TAG.txt` stay for both entries.

Terms common to every run (C):
- C0 `logs/hands-off-TAG.txt`: "(NativeLocal, v65): 34 setup steps ran in-game" and "reenter: second range entry completed
  its in-game setup"; two lines "kits (asm): walked 1 of 1"; the item's slot line in each walk names the item (below).
- C1 fault reproduced (`...script-5-actor-machine-watch-collect.json`): exactly one item of the key; its rows before any
  'gone' row are all [*, 0, "none"]. Fewer than 2000 ms from `seen-ms` to the gone row or the overview's `at` leaves
  this undecided.
- C2 the start (`...script-14-actor-state-machines-report.json`): for the key, `class` "found", `seen` 1, `started` 1,
  `already-running` 0, `start-failed` 0, `errors` empty; `actors[0].rows[0]` is [t0, <first label>] with t0 minus
  `actors[0].seen-ms` from 0 to 300.
- C3 the watch agrees (`...script-15-actor-machine-watch-collect.json`): the key's item has a row [*, 1, <first label>].
- C4 removal (`...script-19-actor-state-machines-remove.json`): {"removed":true}.
- C5 the game survives: two "menu return: launcher reports the main menu ready again", the exit line "closed by this
  runner"; `python tools/read-blackbox.py logs/blackbox-TAG.bin` prints "exit path:" without "unhandled exception";
  `python tools/read-crash-dump.py list` shows no folder newer than the run's start.
Timing terms use the item's own `once` values from script 15 and allow 250 ms either way (candidate look 50 ms, watch
look 100 ms, both edges). A 'gone' row before the expected state (the runner selects the starting sponsor again after
the walk, and whether that removes actors is not known) leaves that timing term undecided, not failed.
Sound terms read `...script-7-sound-names-stop.json` (off) and `...script-17-sound-names-stop.json` (on), `loops` rows
[name, asked, played, silent, other]. A loop that belongs to a state group (the dome's, the sphere's, the drone's fly
loop) decides only the sound, not the candidate: whether a group's operations start with its states is not established.

AugmentedReality, Dead Zone (TAG asmar1, KIT AugmentedReality, WAIT 12):
- C0 slot line "slot 2 TertiaryEquipment: item BP_ARDevice_DistortionField_Equipment_C". Key dead-zone, first label active.
- A1 (script 15): rows [ta,1,"active"], then [tw,1,"winding-down"] with tw minus ta = (total-duration minus
  wind-down-duration) x 1000 plus or minus 250; then [tg,0,"gone"] with tg minus tw = wind-down-duration x 1000 plus or
  minus 250 (an optional [*,0,"none"] between is allowed).
- A2 sound: script 17 has a loop row "AR_DistortionField" with asked 1 or more and played 1 or more; script 7 has none.
- Kit recording: no difference is expected inside slot 2 (the field outlives the 5.5 s left of the slot); written down:
  `slots[2]['tag-changes']` with side "dummy" against names1's (a distortion tag would be new; not established that one comes).

Recon, Glare Burst (TAG asmrecon1, KIT Recon, WAIT 6):
- C0 slot line "slot 2 TertiaryEquipment: item BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C". Key glare-burst, first label charging-up.
- R1 (script 15): [tc,1,"charging-up"], [tf,1,"flashing"] with tf minus tc = charge-up-time x 1000 plus or minus 250;
  [to,1,"flying-off"] with to minus tf = (fly-off-time minus charge-up-time) x 1000 plus or minus 250; a fact with
  `life-on` true after to; [tg,0,"gone"] with tg minus to = shut-down-time x 1000 plus or minus 250.
- R2 sound: script 17 has a loop row "Recon_ChargeFlash" asked 1 or more; script 7 has none. Written down: a row
  "Recon_ChargeFlash_Fly" (group loop).
- Kit recording (`logs/feel-asmrecon1-kit-asm-Sponsor_Recon.json` against names1's): written down, not deciding (whether
  the probe lists a projectile the drone owns is not known): a `slots[2].projectiles` entry whose `chain` contains
  "JS_Recon_ChargeFlash_Projectile" (names1: none), its `drift-max`, and `slots[2]['tag-changes']` side dummy. Written
  down: the drone's `origin-cm`, `dummy-cm` and `body-cm` (where it stands). Slot 2 starts with Pulsefinder still running
  (Recon second reader).

Momentum, Nano Sphere (TAG asmmom1, KIT Momentum, WAIT 10):
- C0 slot line "slot 2 TertiaryEquipment: item BP_Momentum_Tertiary_LightningBall_Equipment_C". Key nano-sphere, first label starting-up.
- M1 (script 15), deciding whether the native interpolation event fires here: a row [ts,1,"seeking"] after starting-up
  (fires) or none (does not; then M2 is not read). If seeking: [td,1,"shutting-down"] with td minus ts = seek-duration
  x 1000 plus or minus 250, a fact `overlap-collision` 1 between them, `tracked` false throughout (the latch is gated,
  section 3), [tg,0,"gone"] with tg minus td = shutdown-duration x 1000 plus or minus 250. No "draining" row.
- M2 sound, not deciding the candidate: script 17 loop row "Momentum_LightningBall" (group loop).
- Kit recording: no difference expected inside slot 2 (7 s of machine against 5.2 s left); written down: `slots[2].projectiles[0]['destroyed-at']`.

Lookout, Wave Scan dagger and Arc Sentry (TAG asmlook1, KIT Lookout, WAIT 8):
- C0 slot lines "slot 0 PrimaryEquipment: item BP_Lookout_Primary_PulseScan_Equipment_C" and "slot 2 TertiaryEquipment:
  item BP_Lookout_Tertiary_WatcherSentry_Equipment_C". C1 to C3 for both keys (wave-scan-dagger, first label waiting;
  arc-sentry, first label deploying).
- L1 dagger (script 15): rows waiting, then [tsp,1,"spawn-device"], then [tg,0,"gone"] with tg minus tsp =
  shutdown-duration x 1000 plus or minus 250. A waiting row followed by gone with no spawn-device means the explosion
  came first: undecided (hazard, section 2).
- L2 the game's own spawn planted the device (script 15): an item of key wave-scan-device, its rows [*,0,"none"] only
  (`install` does not start it); the candidate's report has no wave-scan-device entry. Kit recording
  (`logs/feel-asmlook1-kit-asm-Sponsor_Lookout.json`): `slots[0]['new-classes']` has a key other than
  "GAP_Lookout_Primary_PulseScan_Device_C" (names1: only the dagger's), and `slots[0].projectiles[0]` has `destroyed-at`
  (names1: none).
- L3 sentry (script 15): [tdp,1,"deploying"], [tse,1,"searching"] with tse minus tdp = deploy-duration x 1000 plus or
  minus 250; after tse at least two facts with different `pivot-yaw`; `scan-collision` 0 throughout (no binding).
- L4 sound: script 17 loop row "Sentry" asked 1 or more; script 7 none.
- Written down for the INFERRED binding's own later run (`install-inferred-arc-sentry`, not proposed now): the sentry's
  `once` `trigger-begin`, `source-item`, `instigator-avatar`, `dummy-pawn-ft` in script 5 and 15.

Kit8, Pathmaker dome (TAG asmkit81, KIT Kit8, WAIT 20):
- C0 slot line "slot 2 TertiaryEquipment: item BP_Vanguard_Tertiary_Pathmaker_Equipment_C". Key pathmaker-dome, first label shield-grow.
- K1 (script 15): [tg,1,"shield-grow"], [ta,1,"shield-active"] with ta minus tg = grow-lifetime x 1000 plus or minus 250,
  [tsd,1,"shield-shutting-down"] with tsd minus ta = shield-active-lifetime x 1000 plus or minus 250, and a fact with
  `shield-collision` 0 after tsd. No gone row is expected (section 3).
- K2 the robot is never seen: no item of key patches-robot in scripts 5 and 15; `entries['patches-robot'].seen` 0 in 14.
- K3 sound, not deciding the candidate: script 17 loop row "Vanguard_Tertiary_ShieldRecall" (group loop).
- Kit recording: no difference expected inside slot 2; written down `slots[2]['tag-changes']`.

If C0 to C5 and the item's own state terms hold for a kit, the candidate has shown that kit's machines running in the
game. It stays a candidate either way; the INFERRED entry and binding wait for a word of their own.

## 6. Open

- Whether `global[<class name>]`, the two unmeasured base lists and `LibSpectre.HasActorBegunPlay` work from a sent script.
- Whether a group's operations (loops) start with its states; whether the seeker's interpolation event fires; whether
  selecting the starting sponsor again after the walk removes placed actors.
- Where the Glare Burst drone stands without a ping; whether its flash wave reaches the dummy.
- The INFERRED device entry: the lead may prefer to list it as left out instead.
- The runner's second kit walk replaces the first's recording (section 5); a per-entry label would need a runner change.

## Review

Second reader, November 29, 2026, offline. I read the candidate, the watch, both test files and each class's own module
in the bundle again, and tried to break all of them. Nothing was run in the game; nothing was committed. Line numbers
are the bundle's unless a file is named.

### R1. Entry by entry: machine, first state, begin sign, label

| key | verdict | what I checked |
|---|---|---|
| dead-zone | CARRIED, SIBLING-IDIOM | READ 10381-10452: two states; the only transition is 10383 (to WindingDown), so Active is the one nothing enters; the machine field is `DistortionFieldSM` (10449-10452, UCLASS 10486) and nothing else names it; begin-play only calls super (10444-10446). The machine uses onConfigure (10382), which matters only for bindings, and it has none. |
| nano-sphere | CARRIED, SIBLING-IDIOM | READ 25668-25976: transitions go to ShuttingDown (25645, 25653, 25704, 25828), Seeking (25680) and Draining (25720, 25780), never StartingUp. Field `SeekerSM` (decorators after 26044). Sibling 6166-6175 (Scout seeker, same `bDelayedRegister` 6162/25997) starts its machine in begin-play. Old setup (no onConfigure anywhere in the module). |
| wave-scan-dagger | CARRIED, SIBLING-IDIOM | READ 36473-36541: Waiting is entered by nothing, leads to SpawnDevice (36482). Added: the machine's own onActivateStateMachine dereferences the native `OwnerPlayerState` with no null test (36528). The stand-in machine of the tests sets it, so the tests cannot show what happens if the native side leaves it unset here; the start would then throw inside the call and count as `start-failed` (INFERRED from 36528 and the candidate's catch). |
| wave-scan-device | CARRIED, INFERRED | READ 35928-36159, 35608-35612, 35677-35691: as the builder says. Added: the wave's begin-play sets its life span to 0 (35681), so the waves would never end and each keeps its loop until the level changes. Because of that, `install-inferred` (all INFERRED parts at once) should not be used for a run; a run of another INFERRED part should use its single-entry word (`install-inferred-arc-sentry`). |
| arc-sentry | CARRIED, SIBLING-IDIOM | READ 36633-36781: Deploying is flagged initial (36636) and entered by nothing; transitions 36654, 36657, 36730, 36753. Field `ActorSM` (36935). Old setup: no onConfigure in the module, so the State.addListener assert (76093-76095) does not apply and Searching's own onEnterState adding a listener (36683) is the module's idiom. |
| arc-sentry, binding detection | CARRIED, INFERRED | No sibling's surviving line binds `handleOverlap`; the label is honest. Added: nothing in Searching ends after a spot (36689-36728 has no transition), so with the box left on, every pass of the sweep over the dummy would apply the spotted effect again, send the "SENTRY TRIGGERED" notification and play the dart sound (INFERRED from the code; whether the original server gated this elsewhere is not in the client). Decide that before the binding's run, together with trap.md R1. |
| glare-burst | CARRIED, DIRECT | READ 30405-30427: the start is the class's own line, in the else of IS_CLIENT; standalone has IS_CLIENT true (7979-7983). Flashing binds its own spawn callback (30293), so the flash wave is shot by the game's code. Added: the wave's overlap applies `FlashEffect` to any player pawn in its box with no team test, only `HasAuthority()` (28423-28431). In standalone that includes the player's own body if it stands in the box. The original server ran the same lines, so this is not a new effect, but where the drone stands without a ping is not established (Recon note: about 88 m away at the origin, INFERRED). After the effect, `GetSourceItem().ItemId` (28430) may throw if the wave has no source item; that is an error in the game's handler, not in the candidate. |
| pathmaker-dome | CARRIED, SIBLING-IDIOM | READ 23127-23238, 23303-23308: as the builder says. ShieldShuttingDown has no end, and the dome stays without collision until the level changes. Today, without the candidate, it stays too, with collision. |
| patches-robot | CARRIED, SIBLING-IDIOM (inert) | READ 22528-22800: BotWindUp is entered by nothing; begin-play writes `DecalDMI` (22792). Also seen: BotActive_Group's `onHandleNoHealth` / `onHandleDamage` (22533-22542) have no binding, a further stripped step that does not matter while nothing spawns the robot. |

Left out, checked: Siphon Wave (READ 31536-31547: the dereference sits behind `IS_SERVER && AkEventToPlay && ...`, so it throws only when an exit sound is set, which is still likely), Hull Mine (READ 35187-35208: onConfigure turns on the detection mesh and the cleanup still runs `RemoveAll(this)`, so a different mechanism, as the builder says). Both stay out.

### R2. What a running machine does here, and the risks

- Nothing loops in script without an end, apart from what the original also had: the sentry's Searching (ends only on
  health), the dome after its shutdown, the sphere left in StartingUp if the native interpolation event never comes (its
  begin-play already clears its life span, 26004, so today it also stays). The device's waves are the exception (R1).
- Collision switched on: the sphere's overlap sphere in Seeking (25701; its handler returns on IS_CLIENT, 25770), and the
  sentry's scan box only with the INFERRED binding. Since v63 the overlap sort does not end the game (FIRST-PRINCIPLES).
- Effects on players: the glare burst's flash (R1), applied by the game's own server lines, and the sentry's spotted
  effect only with the INFERRED binding. No state of the eight runs a client branch twice: the IS_CLIENT parts (minimap
  lines 25711-25713, widget 36031-36045, fire sound 35986-35988) run once on the one copy of the machine (READ).
- Actors destroyed by their own states: the field (10403), the sphere (25888), the dagger (36505), the drone by life span
  (30324), the device (36087). The candidate destroys nothing.

### R3. Would it run

- Labels: the reply to a repeated install was `alreadyInstalled` (camel case, against the rule). Now `already-installed`.
  Local names keep the trap candidate's style (camel case and upper-case constants), which ran in trap2 and trap3
  (MEASURED). None is one of listeners, method, pos, property or size (test).
- Reaching classes, bases and `LibSpectre.HasActorBegunPlay`: unmeasured from a sent script, as the builder says. Added to
  the watch: each item now carries `actor-name` (the engine's name of the actor), so a run shows which Blueprint was found
  under each script class. The Blueprint chains of the effect actors (BP_AR_DistortionField_C, BP_Vanguard_Tertiary_TS_C,
  BP_Recon_Tertiary_ChargeFlash_C, BP_Lookout_Tertiary_WatcherSentry_C) are not recorded anywhere (MEASURED: names1 records
  chains for projectiles only). The sphere's and the dagger's chains are recorded: GAP_Momentum_LightningBall_C >
  JS_Momentum_SeekerProjectile and GAP_Lookout_Primary_PulseScan_Device_C > JS_PulseScanner_Projectile (MEASURED,
  logs/feel-names1-kit-names-Sponsor_Momentum.json and _Lookout.json, slots[2] and slots[0] projectiles chain).
- Double start: fixed one case. A machine started here that had ended (the sentry's Destroyed exits its machine, 36770)
  was started again by a later install after `remove`, or by an install under another word, because the new install had
  fresh records and saw a machine that was not running. Now every actor whose start was called is kept in
  `global.localActorMachinesStarted` for the rest of the range entry, and is counted `earlier-install` instead. A second
  range entry starts from nothing, because the script context does not survive a level change.
- A list that throws used to give `actors=[]`, and every record of that base was then marked gone. Now that look skips the base.
- Dispose: it puts back the wrapped step only when its own wrapper is still in place, clears the look and the records,
  and leaves the machines running, as the trap candidate does (test). Listeners added by the binding go with Searching's
  own cleanup (76156-76157). The box collision is not put back (open, as trap.md R1).
- Watch: it now reads each actor's own loop names once (`loop-name`, and `fly-loop-name` for the drone): 10384, 30237,
  30258, 36674, 23116 configure them from UPROPERTYs (10440, 30380-30381, 36824, 23284). The sound terms below use these
  values, not the script defaults.

### R4. The tests

My breaks are in `scratchpad/machines/mutate2.cjs`, with the results in `mutations2.txt`. Each break was run against the
builder's tests (the current files without the section "second reader's checks") and against the tests as they are now.
The builder's tests missed eight of my 17 candidate breaks:
- the stated begin-play field ignored;
- a failed list marking every actor gone;
- an ended machine started again by a later install;
- a delegate that is not multicast bound anyway;
- the start not marked for later installs;
- a failing bind throwing into the game's own onEnterState;
- the install-time look skipping the range check;
- (watch) facts only at state changes, which would starve term L3 of sweep samples.

All are caught now. Two of them, the gone marking and the later-install restart, were faults of the candidate and are
fixed. Added: seven candidate tests and one watch test. The loop-name break counts as caught by the builder's tests only
because I changed their expectations along with the watch. The builder's 15 breaks were rerun on the reviewed candidate
(`mutate.cjs`), and each is still caught. One pattern moved because of my edit; it was rerun in `mutate2.cjs` and is caught.
MEASURED: `node --test tools/test-actor-state-machines.cjs tools/test-actor-machine-watch.cjs tools/test-trap-state-machine.cjs tools/test-trap-watch.cjs`
gives tests 62, pass 62, fail 0 (34 + 8 new, the trap's 20 unchanged).

### R5. The runs, compared stage by stage, and the corrected terms

Stage lists. I compared them with the header (READ tools/run-hands-off-session.ps1 19-80) and with the `trap2` and `trap3`
lists (FIRST-PRINCIPLES 924-967, logs/hands-off-trap3.txt line 1). Each entry has `gate`, then `hitsetup` once, then the
`script:` stages, then `kits` (after `gate`, with -Kits and -KitPass). In the first entry `sound-names.js` is stopped
before `leave` (its header), and so is the watch. In the second entry the candidate is installed after `gate` and
`hitsetup` and removed before `leave`. The script numbering 1 to 19 matches Invoke-ScriptStage (READ 294-316: one counter
per session, file `feel-<Tag>-script-<n>-<file name>-<word>.json`). There is no -BuildVersion: "build latest" gave
"(NativeLocal, v65): 34 setup steps" in killfeed2 (MEASURED). None of the five tags has a transcript (MEASURED listing).
The command lines stand as the builder wrote them.

Corrections to the terms:
- Controls. names1 walked nine kits on the 33-step build with only `sound-names`, so it is not the same stage list. Inside
  each proposed run, the transcript keeps both walks' per-slot lines ("slot N ...: item ...; projectiles: ...; effect
  actor: ...; new actor classes: ...", READ runner 751-806, MEASURED format in names1). These lines are now the off/on
  control for slot facts. Only the kit recording file is replaced by the second walk, so what remains is the on side.
  names1's recordings are still the reference for a plain walk, and are only written down.
- C1 (each kit): if script 5 or script 15 has no item of the key, the Blueprint was not found under the script class.
  The run then says nothing about the candidate: undecided, not failed. The item's `actor-name` is written down.
- C2: also `base` "found" and `earlier-install` 0.
- Sound terms: the loop row is the one named by the item's `once['loop-name']` in script 15 (for the drone also
  `fly-loop-name`, group loop, not deciding). Script 7 must have no row of that name, or one with asked 0.
- R1 (Recon): every fact before `to` has `life-on` false, and a fact at or after `to` has it true. The builder's "a fact
  with life-on true after to" would also hold if the Blueprint set an initial life span.
- L2 (Lookout), decided from this run's transcript. The second walk's "slot 0 PrimaryEquipment" line lists under "new
  actor classes:" a class other than GAP_Lookout_Primary_PulseScan_Device_C, and its "projectiles:" part says
  "destroyed". The first walk's slot 0 line has neither. Written down: script 15's wave-scan-device item, which should
  exist with rows [*,0,"none"] only (the device's own begin-play may destroy it if it finds no owner, 36230-36233, and the
  watch may then miss it), and `logs/feel-asmlook1-kit-asm-Sponsor_Lookout.json` slots[0].
- L1: the hazard case (a waiting row, then gone, and no spawn-device) is read from script 14's `actors[0].rows` as well as
  script 15. When both show it, it is undecided.
- K1, A1, M1: unchanged, with a 'gone' row before the expected state leaving the term undecided.
- C5 as in trap1 term 6. Both reader tools exist (tools/read-blackbox.py, tools/read-crash-dump.py).

Open after this review, beyond section 6:
- (a) the dagger machine's `OwnerPlayerState` (36528);
- (b) the sentry binding's repeated spotting;
- (c) `install-inferred` including the stuck waves;
- (d) the glare burst flash having no team test, so its place decides whether the player is flashed.
