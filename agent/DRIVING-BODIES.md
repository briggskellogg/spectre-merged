# Driving bodies: what the game gives an agent today

Research notes, November 29, 2026. File-only: nothing was launched. Every claim is marked **READ** (file and line,
or image offset), **MEASURED** (a number in a named log) or **INFERRED**. Sizes of work are estimates. The bundle
is `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js` ("bundle" below). Scratch work,
including two scripts that were run on the logs and a draft probe that was not run, is in
`C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\match-research\`.

## Short answer

- **The body the player is in** can already be driven by the game's own input path: the engine's test-input
  functions press named actions and push named axes on the local controller (READ `mod/probe/feel-probe-start.js`
  37, 125-128). Walking to a place, facing, firing, reloading, swapping and throwing the puck have all been
  driven this way in unattended runs. Six of the eight router actions map onto this directly (table below). The
  catch is that this path is the **human's controller**: it drives whichever body the human is in, which is the
  one body the router forbids an agent to command.
- **The body the player is not in has no input at all**, and nothing in the original game ever drives one by
  input. An input object belongs to a controller. The swap moves the player's input by **possessing** the other
  body (READ bundle 19618, `playerState.TryPossessOtherPawn()`). The only original way to move an unpossessed body
  is the puck redeploy, and that moves it along a path to a landing spot. It does not walk it. Any "agent walks
  Omega while I play Alpha" design is therefore **new behaviour**, not a recovered one. The nearest original
  machinery is the game's **AI controller** (`ASpectreAIController`, behaviour-tree decorators about planting the
  bomb, bot player states). This is the lead worth measuring.
- **Transport today:** one script takes a median **784 ms** to come back (MEASURED, n=279), and it is paced by
  a 750 ms mailbox poll inside the bridge (READ). Inside the game the run takes ≤16 ms. A standing channel needs
  an in-game resident executor plus a faster mailbox. Both are new project code.
- **Snapshots:** the existing adapters already read everything the router needs except `revision`, callsigns and a
  clean id string. Positions, facing, health, ammunition and the game's own vision events can all be read with
  calls the probes already use.

## 1. The body the player is in

### Mechanisms already used by unattended tests

| Mechanism | Where | Evidence |
|---|---|---|
| Press/release a named action on the local controller: `UMTInputBlueprintFunctionLibrary['^AAgNh6Fqdt…'](pc, action, 0/1)` | feel-probe-start.js 37, 125 | READ |
| Push a named axis: `['^AAcN8ZpF…'](pc, 'MoveForward'/'MoveRight', v)` | feel-probe-start.js 37, 128; walk-to-dummy.js 20-21 | READ |
| Face a direction: `pawn.ForceViewRotation(r); pc.SetControlRotation(r)` | feel-probe-start.js 171; walk-to-dummy.js 22 | READ |
| Aim at a target point: atan2 from the camera to the dummy's socket | feel-probe-start.js 160-169 | READ |
| Walk along the game's own navigation path: `UNavigationSystemV1.FindPathToLocationSynchronously`, then 16 ms steering with the view held at yaw 0 so that the axes are world X/Y; jump or crouch when stuck for 600 ms | walk-to-dummy.js 14-17, 22, 26-53 | READ; "gate result: arrived; body swapped: True; 392 cm from the dummy" `logs/hands-off-asmkit81.txt` 19:57:06.778 (MEASURED) |
| Release on stop: zero every axis pushed, release every action pressed | feel-probe-start.js 147-154; walk-to-dummy.js 25 | READ |
| Abilities: slot key (`PrimaryEquipment`/`SecondaryEquipment`/`TertiaryEquipment`), then left = `Fire`+`AbilityConfirm`, right = `AltFire`+`AbilityCancel` | kit-abilities.js 100-102, 546-549 | READ |
| Change sponsor kit through the range's own sponsor request | kit-select.js 3-8 | READ |
| Reload; swap (`UseDualitySwap` press/release); puck (`DualityEquipment`, then `Fire`) | run-hands-off-session.ps1 1186, 1450, 1455 | READ |

The action and axis names come from the game's own `Config/DefaultInput.ini` (READ). Among them are
`PrimaryWeapon`, `SecondaryWeapon`, `MeleeWeapon`, `Reload`, `Use` (the planting/defusing key, INFERRED from the
name and from bundle 13306), `Jump`, `UseCrouchHold`, `UseWalkHold`, `UseSprintHold`, `DualityEquipment`,
`UseDualitySwap`, `RemoteThrowUtility`, `UsePingLocation`, and the axes `MoveForward`, `MoveRight`, `Turn` and
`LookUp`.

### Router action → mechanism (possessed body only)

| Router action | Mechanism | Status |
|---|---|---|
| `hold` | release everything; push nothing | exists (release code above) |
| `look_at_marker` | ForceViewRotation + SetControlRotation toward a point | exists; **markers do not exist** |
| `move_to_marker` | nav path + axis steering (walk-to-dummy.js) | exists for "to the dummy"; needs markers and a general target |
| `follow` | move_to_marker re-planned toward another body's position every N ms | not written; parts exist |
| `reload` | `Reload` press/release | exists (runner 1186) |
| `equip` | `PrimaryWeapon`/`SecondaryWeapon`/`MeleeWeapon` press/release | names READ in DefaultInput.ini; **never driven by a probe** |
| `use_ability` | slot key, then left (Fire+AbilityConfirm) or, for `alternate`, right (AltFire+AbilityCancel); `puck` = `DualityEquipment` then `Fire` | exists (kit-abilities, runner 1455) |
| `fire_burst` | `Fire` press, hold, release | exists (feel-probe fire tap/hold) |

### What is missing for the possessed body

- **Markers.** There are none. A marker table (name → world point) would be new data. The range's training
  targets and the dummy can be found by class (READ: feel-probe-start.js 41; bridge log names
  `BP_ShootingRange_Target_Prototype1..5`, MEASURED in `logs/range-bridge.log`), so a first table could come from
  actors that are already there.
- **General path following.** walk-to-dummy.js is specific to the dummy: it has a fixed stop distance, a 2600-tick
  cap and a yaw forced to 0. The yaw-0 trick also takes the player's view, so a general executor would have to
  rotate the axes by the current yaw instead (INFERRED).
- **A deadline enforced inside the game.** The router's timer runs outside the game. The release has to happen
  inside it, because a lost message must not leave a key held. The probes do this with `setTimeout` in the game
  (feel-probe-start.js 174). An executor needs the same thing per command (INFERRED).
- **Release on swap or death.** walk-to-dummy stops when `pc.K2_GetPawn()` changes (READ 28). Nothing stops on
  death. The router expects both events to arrive as a snapshot change.
- **The human hazard.** These inputs are the human's controller. The probes refuse to start if the view moved or a
  movement key was held in the first 450 ms (feel-probe-start.js 156-157), because earlier probes pressed the
  player's trigger and walked their character (READ 5-10). An agent may use this path only when no human is
  playing that controller, for example a fully agent-played side or an unattended test.

## 2. The body the player is not in

### How a body gets input (READ)

- The player controller owns the input object: `SpectrePlayerController.FixedTickInputComponent` at +0x888 (2184),
  next to `FixedTickGroupComponent` (+0x890) and `FixedTickCoordinatorComponent` (+0x898) (`logs/range-properties.tsv`
  line 282 and the neighbouring rows). The bridge reads the same +0x888 (`tools/LocalRangeBridge.cpp` 577, 716).
- Each pawn has only a proxy: `SpectrePlayerPawn.FixedTickInputProxy` at +0x410 (range-properties.tsv 310). The
  script reads `pawn.FixedTickInputProxy.FixedTickInput` to decide whether a body has player input (bundle 14203,
  19339-19343, 19552-19556), and reads held actions per pawn with `LibSpectreGameplay.IsPlayerActionHeld(pawn, name)`
  (15 call sites, e.g. 10751, 13306).
- The swap moves input by possession, not by copying. `tryPossess` calls `playerState.TryPossessOtherPawn()`
  (bundle 19618). That is a native event on `SpectrePlayerState` (`logs/native-symbols.tsv`: flags 0x0c020c00,
  thunk 0x35c6940). While the swap is running, the script reads crouch and teleport intent from "whichever of
  the two pawns has the input" (19339-19352, 19552-19560). This shows that only one of a player's bodies ever
  has it.
- The bridge's restored input phase walks every fixed-tick group and collects from each group's input object
  when that object is enabled (`group+0x130`, `input+0xf8`; LocalRangeBridge.cpp 410-438).
  **MEASURED:** `Local input phase … groups=26 inputs=1` (`logs/range-bridge.log`, three lines, e.g. tick
  171971343). There is exactly one enabled input in the world, the controller's.
- **MEASURED** (`logs/range-setup-result.txt` steps 1 and 30): the unpossessed body has `input "null"`,
  `fixedAuthority true`, `alive true`. Its Z went from 438.0 to 418.3 between the two reads, so its fixed-tick
  movement simulation runs without input (it was settling under gravity).
- The pawn class carries `AIControllerClass` (Pawn +696, range-properties.tsv) (READ). Whether the Spectre pawn sets
  it is not read.

### What the unpossessed body does each tick

It simulates movement (MEASURED: the fall above). With no input proxy target, every `IsPlayerActionHeld` on it is
false, or the script returns early (bundle 14203-14205). It does not walk, fire or turn by itself (INFERRED from the
reads above; consistent with the original game, where the inactive body stands until swapped into or redeployed
by puck).

### Can the game's own code give it input?

Three candidate routes, none tried:

1. **The game's AI controller (recommended first).** The original game has bots. `ASpectreAIController` is a
   native class (range-objects.tsv 1362). The game mode restarts, resets and starts rounds for AI controllers
   (bundle 50451-50458, 50505-50511, 50606-50611). The range game mode names AI players "Bot {0}" (51887-51893)
   and caps AI players at one avatar (51880-51885). Behaviour-tree decorators exist for "is the enemy bomb planted"
   and "am I on the planting team" (38126-38215, using `USpectreAIWorldSubsystem`, which is present at
   range-objects.tsv 3708). The behaviour-tree assets and tasks themselves are **not in the script**. They would be
   in the paks or native code, and their presence in this client is not established.
   The game also spawns an AI controller locally today: **MEASURED** `"new-classes":{"BP_SpectreClone_C":1,
   "BP_Spectre_AI_Clone_Controller_C":1}` in `logs/feel-asmar1-kit-asm-Sponsor_AugmentedReality.json` (the
   AugmentedReality kit's clone, through the native `USpectreStateBotSpawnOperation`, bundle 17927-17957). That
   clone is a different pawn class: `JS_CloneBot extends ASpectreStatefulPawn` (38267), which moves with
   `AddMovementInput` (READ 38485, 38581). That is no evidence that a fixed-tick player pawn follows an AI controller.
   The earlier project prototype `mod/setup-squad.js` (not in the range setup; no log of a run found) assumes the
   range dummy has a controller with a `BrainComponent` (READ 15-16, 96). It spawns that controller class, runs
   `gm.RestartPlayer(controller)`, then stops its logic and `UnPossess`es (54-72). If the dummy really is
   AI-controlled, then a fixed-tick player pawn driven by an `ASpectreAIController` is already in the world (INFERRED;
   P0 below checks it).
2. **A second input object on the body's proxy.** This means creating a `USpectreFixedTickInputComponent` and
   pointing the inactive proxy at it. Not recommended. The component has no input source of its own, because its
   collection runs from a controller's player input (INFERRED from `collectLocalInput` calling `vt[4]` of
   `input+0xb8`). Each group holds one input (`group+0x130`). And the swap code assumes only one body has an
   input (19339-19343): with two, it would read the agent's crouch and teleport keys as the player's. This would be
   project-made wiring, not recovery.
3. **The input-stream player.** `FixedTickInputComponent.StartServerInputStreamFile` exists (native-symbols.tsv,
   thunk 0x22b9430, server RPC, implementation through virtual slots +0x440/+0x448), and `DefaultInput.ini` 206
   binds `StartInputStream` to Shift+F6. It replays a recorded input stream into an input component, on the server
   side (INFERRED from the name and flags). It still needs an input component on the body, so it does not remove
   the problem in route 2. It is noted because it is the original's own "input without a human".

### P0: the smallest read-only probe

Draft (not run, not in the project): `…\scratchpad\match-research\other-body-facts.js`. Run it once in an
unattended range with the default setup. It reads, for every `ASpectrePlayerPawn` (both bodies and the dummy):
controller and its class, `BrainComponent`, `AIControllerClass`, the proxy and `FixedTickInput`, the
property descriptor of `FixedTickInput` (only to see whether it is script-visible; it is never assigned), fixed
authority, alive, owning player state and `bIsABot`, velocity. It also reads the controller's input and group, every
`ASpectreAIController` with its pawn, the AI world subsystem, and the current frame. It changes nothing.

It answers four questions. Does an AI controller already drive a fixed-tick player pawn (the dummy)? Does the
inactive body have an `AIControllerClass`? Is the proxy's field reflected? Is the AI subsystem live?

### E1: the smallest active experiment (route 1)

Only after P0, and only if P0 shows the dummy (or something else) is a fixed-tick player pawn with an AI controller.
In an unattended range, with no player:

1. Spawn one controller of the dummy's controller class, by the same calls as setup-squad.js 54 (do **not** run
   `RestartPlayer`: that spawns a new body). Stop its logic.
2. `controller.Possess(inactiveBody)`, then read: does `ps.GetNextUncontrolledAvatar()` still return it? Do the body's
   `GetOwningPlayerState()`, team and `FixedTickInputProxy.FixedTickInput` change?
3. For 3 s, `controller.MoveToLocation(point 3 m ahead)` (engine AI move). Sample position and velocity every 100 ms.
4. Release: `StopMovement()`, `UnPossess()`, `K2_DestroyActor()` on the controller. Read again. Then press
   `UseDualitySwap` with the test input and check that the swap into that body still completes (runner's
   'swap' stage).

The pass is the body's position changing under its own movement, followed by a swap into it that still works.
The fail modes are themselves findings: no motion (the fixed-tick movement reads only the input proxy, not the AI
path); the body lost to another player state; the swap broken.

Risks: possession may run the pawn's and controller's possession events (camera, HUD, the practice menu the range
opens on a possession change; setup-squad.js 122-123 notes this). The AI player state may count as a second player
(scoreboard, kill feed, team). The game mode's AI handling may reset it at round events (50451-50458). A crash in
native possession code is possible: read the crash dump before naming a cause. Teardown may leave the body
`Controller` null in a way the swap does not expect. Estimate: P0 is a few minutes to run. E1 is a 30-80 line
probe plus one runner stage, and it depends entirely on P0.

## 3. Transport

How a command reaches the game today (READ):

- `tools/run-local-script.ps1` takes a lock, writes the script to `runtime/local-probe.js`, then writes
  `<guid>:script` to `runtime/native-command-v9.txt` (lines 14-21). It polls `logs/local-script-result.txt`
  every 250 ms for `Completed <guid>` (22-33).
- The bridge reads the mailbox only in its housekeeping pass, every **750 ms** (`RefreshPeriodMs=750`,
  LocalRangeBridge.cpp 210, 1112-1114). That pass runs on a window timer requested at 50 ms whose arrivals are
  irregular (1107-1126). A new line runs `command()` (1067-1072), which logs `Command=<id>:script` (487).

MEASURED (script `…\match-research\roundtrip.py`, over the last 40 `logs/hands-off-*.txt` and the last 4 MB of
`logs/range-bridge.log`):

- Runner "stage: script:…" → "saved …script-…": **n=279, min 269 ms, median 784 ms, p90 809 ms, max 848 ms.**
- In the game, `Command=…:script` → last script line of that pass: median 0 ms, p90 16 ms, max 656 ms.
- Gaps between consecutive script commands are quantised at 750 ms: 2800 of 8519 gaps fall at 750 ms, and the
  rest at multiples (1500, 2250, 3000, 3750).

So nearly all of the round trip is the 750 ms poll plus the 250 ms result poll, not the game.

What a standing channel would need (all new project code; estimates):

1. **A resident in-game executor** (one script installed once, like the restore adapters). It would hold a
   per-body command, run a 16 ms in-game timer as walk-to-dummy does, enforce each command's deadline with an
   in-game timer, release on deadline, swap, death or stop, and keep a ring buffer of snapshots with a revision
   counter. It is the only part that touches the game. Estimate: 200-400 lines. Depends on markers and on what E1
   shows for other bodies.
2. **A faster mailbox in the bridge.** Commands to the executor are small (one line each), so they do not need
   the script path. The bridge would check a second small file, or a named pipe drained on the game thread, on
   **every** timer delivery instead of every 750 ms, and hand the line to the resident executor through the same
   script call it already uses (`lifeRunScript`). It would write the executor's latest snapshot to a file or
   shared-memory block that the agent host reads. The memory-mapped recorder file is precedent for the reverse
   direction (run-hands-off-session.ps1, `Copy-Shared`). The 50 ms timer bounds the latency at about 50-100 ms
   if the deliveries keep pace (not measured). Draining in the simulation tick hook (`LocalManagerTick`, 62.5 Hz;
   the bridge refuses any other rate, READ 589) would give about 16 ms, but it runs script inside the simulation
   tick, which is riskier. The bridge is a shared setup file, so this is **patch only until authorised**.
   Estimate: 60-120 lines of C++.
3. **The agent host** (Node): a router plus an executor stub that writes commands and reads snapshots. A few
   snapshots a second means reading the shared block every 100-250 ms. Estimate: 100-200 lines over the existing
   `agent/` code.

None of this measures how often timer deliveries actually arrive. The first thing to read in a run is the gaps
between the bridge's `heartbeatTick` updates (black box), or a log line per drain.

## 4. Snapshots

| Router field | Already read by | How |
|---|---|---|
| `sessionId` | bridge `lifeSession` (LocalRangeBridge.cpp 853, set 1024-1025, written to its state file 864) | not exposed to script; the executor can mint its own per range world |
| `revision` | nothing | new: a counter in the executor, bumped on every change |
| `ready` | candidate/finish-practice-readiness.js (`"ready":true`, MEASURED range-setup-result.txt step 33) | the executor can require it plus `recovery-status.cleanBaseline` |
| `humanBodyId` | recovery-status.js 6, 24 (`possessed: p === pawn`) | `pc.K2_GetPawn()` |
| body `id` | recovery-status.js 10 | `String(p)` is `[BP_Spectre_Pawn_FT_C_2147479373 - <<…>>]`, which fails the router's id pattern (`[A-Za-z0-9_.:-]`); use the object name inside the brackets (INFERRED) |
| `callsign` | none in the range setup (only the old prototype, squad-labels.js / setup-squad.js 102) | new: fixed per avatar state at range start, e.g. first avatar = alpha |
| `alive` | recovery-status.js 24 | `p.IsAlive()` |
| `inTransition` (swap) | restore-local-swap-queue.js 18-38 | the body's `GA_Swap` `SwapSM.IsActive()` / `GetCurrentStateName()` |
| `inTransition` (puck) | restore-local-puck.js 33-38 | `ps.GetActiveRedeployActor()` non-null; `disc.OnRedeployFinished` |

What an agent would additionally need, and where a read already exists:

- position and velocity: `K2_GetActorLocation`, `SpectreMovement.GetMovementStateLocation`, `GetVelocity`
  (recovery-status.js 26-27, feel-probe-start.js 107-108)
- facing: `GetControlRotation`, `GetActorEyesViewPoint` (recovery-status.js 28)
- health and armour: `AvatarState.getHealth()` / `getArmor()` (feel-probe-start.js 113, read on the dummy)
- weapon, ammunition, weapon state: `GetPrimaryEquippedItem`, `GetCurrentAmmoInClip`, `GetCurrentState`
  (feel-probe-start.js 110, 115)
- equipment charges and status tags: kit-abilities.js (item count; `GetOwnedGameplayTags`, 415)
- what each body sees: the game's own vision system. The game mode subscribes both bodies'
  `VisionManagerViewableComponent.OnVisibleToEyesChanged` (bundle 50516-50519). Whether it fires in this
  standalone client is not measured.
- round and objective state (for planting): the game state and `USpectreAIWorldSubsystem.GetObjectivesOfType`
  (bundle 38155-38156). The range has no bomb site; that is the match map's (not built).

## Open issues (all of them)

1. No original code drives an unpossessed player body by input. Routes 1-3 above are unproven, and route 2 would
   be new wiring.
2. The bot behaviour trees (planting, defending) are not in the script. Whether their assets are in this client's
   paks is not established.
3. No markers; no general path follower; no release on death.
4. The test-input path is the human's controller: never usable while a human plays that controller.
5. Transport is 750 ms paced; the faster mailbox is bridge work, patch only until authorised.
6. Snapshot ids need a clean string; callsigns and revision do not exist yet.
7. P0 and E1 have not been run; nothing in section 2 about the running game beyond the two MEASURED lines is known.
