# A second team that acts: what the client holds

Written 2026-11-29, file-only. Nothing here was run in the game. Every claim is marked:
READ (file and line, or dump row), MEASURED (a number in a named log), INFERRED (my reading, untested).
Line numbers in `shipping-bundle.js` are for `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.

The goal this serves, in the owner's words: "try and play a full game back and forth planting the bomb,
different classes, everything, with pseudo voice interaction and switching on one if not both teams".

## Short answer

- The range dummy is not a scenery object. It is a bot player: its own player state named "Bot 1",
  team 1, two avatar states, one body in the world. The name is the one the range game mode gives only
  to players whose controller is an AI controller.
- The client still contains a real bot system for the full match: a native module `/Script/SpectreAI`,
  a Spectre AI controller, behaviour-tree decorators written for defusal ("is the bomb planted",
  "am I on the planting team"), and match game-mode hooks that fill empty slots with bots and start
  their AI each preparation phase. What is missing or unknown: the behaviour-tree assets themselves (the
  pak index is encrypted, so we cannot tell whether they ship), and every native body (the reflected
  names are there, the code behind them is unread).
- The range spawner of the dummy has original "movement" and "strafe" switches whose bytecode is in a
  log. That is the nearest original code that makes an opponent act.
- An agent-driven opponent can get a player state, a controller and bodies through the game's own
  bot path. It cannot use the original swap while its controller is an AI controller: the swap ability
  asserts that its owner is a player controller.

## 1. What the range dummy is

| Fact | Mark | Source |
|---|---|---|
| Class `BP_Spectre_Bot_ShootingRange_Dummy_C`, a `ASpectrePlayerPawn` | MEASURED | `logs/feel-ver60-combat-collect.json` (`dummy.name`) |
| Has its own `BP_SpectrePlayerState_C`, team 1, 2 avatar states, in the game state's player array | MEASURED | same file: `team 1`, `avatarStates 2`, `inPlayerArray true`; game state `playerArray 2`, `maxAvatarsPerPlayer 2` |
| Its player state's name is "Bot 1" | MEASURED | `logs/feel-killfeed2-script-2-kill-feed-report.json` (`victim: "Bot 1"`) |
| The range game mode names a player "Bot {n}" only when its controller `isA(AAIController)` | READ | bundle 51887-51893 (`K2_OnResetPlayer`) |
| So the dummy's controller is an AI controller | INFERRED from the two lines above; never read directly |
| Spawned by `BP_ShootingRange_BotSpawn26_2` (class `BP_ShootingRange_BotSpawn_C`), held in the dummy's `Spawner` field; spawner has `bAllowBotDeath true`, `bHasSpawned true` | MEASURED | `logs/dummy-death-contract-v43a.txt` |
| The spawner's graph gets the game mode, casts it to `BP_ShootingRangeGameMode_C`, calls a `SpectreMatchGameMode` function (rewritten name `^AAwHDWKEqiBqScPoo-qxZ1yW8`), calls `K2_GetPawn` on the result and casts it to the dummy class | READ | `logs/dummy-death-blueprint-v43a.txt`, `ExecuteUbergraph_BP_ShootingRange_BotSpawn` references at +0xc37, +0xc54, +0xd38, +0xd6d, +0xd89 |
| That call is the game mode spawning a bot controller (a function that returns a controller) | INFERRED (the call returns something with `K2_GetPawn`); its plain name is unknown because the script engine rewrites names |
| The spawner's `KickBot` takes the dummy's controller, casts it to `SpectreAIController`, and hands it to another game-mode function (`^AAUGAnDhx66u3hPhwt-6+psBh`) | READ | same log, `KickBot` references +0x21 to +0x1c5 |
| Spawner has `SetShouldMove`, `SetShouldStrafe`, `OnRep_bMoveBots`, `OnRep_bShouldStrafe`, `ReachedTarget`, `OnSuccess_9DB8...`/`OnFail_9DB8...`, `ReceiveTick`, two button events (`ButtonEnableMovement`, `ButtonEnableStrafe`) | READ | same log, function list |
| The `OnSuccess_<guid>`/`OnFail_<guid>` pair is the shape the engine's "AI Move To" node leaves in compiled bytecode, so the original range dummy could walk between points on an AI move | INFERRED (names only; bytecode not decoded) |
| The dummy's own graph only handles begin play and death (`OnDeathBP`, 276-byte ubergraph) | READ | `logs/dummy-blueprint-v42d.txt` |
| Role 3 (authority) on the dummy; the local bodies are set to role 2 by our setup | READ for ours (`mod/configure-native-local.js` 16-23); role 3 for the dummy is from the task brief, not found by me in a log |
| Only one dummy body exists in the world: three `ASpectrePlayerPawn` actors total, two `BP_Spectre_Pawn_FT_C` (the player) and one dummy | MEASURED | `logs/feel-ver57b-scene.json` `pawns` |
| So the dummy's second avatar state has no pawn | INFERRED from 2 avatar states and 1 pawn |
| The range game mode's `SpawnAvatarsForPlayer` computes 1 for an AI controller but passes the original count to `super` (the clamp is dead code in the shipped script) | READ | bundle 51880-51886 |
| The range gives bots an empty spawn inventory | READ | bundle 51826-51833 |
| The range applies unlimited health and armour tags to every avatar of every player at match start, bots included | READ | bundle 51860-51870 (`EnableDemigod`); MEASURED tags `Cheat.UnlimitedHealth`, `Cheat.UnlimitedArmor` on the kill in the kill-feed report |

Not measured: the dummy pawn's `Controller` object, its class, its brain component, whether a behaviour
tree runs, `bIsABot` on its player state.

## 2. Bots that act: what exists, what was server-only

**Native classes and functions (reflected names in `logs/native-objects.tsv`)** - all READ:

- `/Script/SpectreAI` (row 3701): `AIComponent`, `AIControllerImplementation`, `BTTask_FindGameSpecifiedLocation`,
  `BTTask_FindNearbyCover`, `BTTask_FindWanderLocation`, `BTTask_SelectAbility`, `SpectreAIWorldSubsystem`,
  enums `ETaskState`, `ECombatState`, `EBotState`, `EAILocation`, structs `KnownInfo`, `AILocation`, `BotConfig`, `Range`.
  This is a game-specific bot brain: cover, wander, ability choice, combat state.
- `SpectreAIController` (row 1362, 12 functions all under rewritten names), `SpectreBotWeaponData` (1392),
  `SpectreStateBotSpawnOperation` (1682).
- `SpectreMatchGameMode` (row 1557) functions include `InitializePlayerBot`, `SpawnAvatarsForPlayer`,
  `SpawnUnpossessedPawnAtTransform`, `SpawnUnpossessedPawnNearActor`, `AssignTeam`, `GetTeamAssignmentForPlayer`,
  `ReactivatePlayer`, plus about 30 rewritten names.
- `SpectreCheatManager` (row 1421) has `SpawnBot`, `ChangeTeam`, `FinishRound`, `SetMatchScore`, `SetSwitchSidesRound`.
  Whether a cheat manager is created in this shipping client is not known.
- Engine AI is all there: `AIController`, `BehaviorTree`, `BehaviorTreeComponent`, `BlackboardComponent`,
  `AIPerceptionComponent`, `AISense_Sight/Hearing/Damage/Team`, `PathFollowingComponent`, `AITask_MoveTo`,
  `BTTask_MoveTo`, `NavigationSystemV1`, `RecastNavMesh`.
- `Pawn.AIControllerClass` property at offset 696 (READ `logs/range-properties.tsv`).

**Script (bundle)** - all READ:

- Behaviour-tree decorators written for defusal: `JSBTD_IsEnemyBombPlanted` (38126-38170, asks
  `SpectreAIWorldSubsystem.GetObjectivesOfType(2)`) and `JSBTD_IsOnBombPlantingTeam` (38176-38215, requires a
  `ASpectreAIController`).
- Match game mode: `startRound` calls `this.FillBots()` first (50366-50367); `notifyBots_RoundPreparationStateStarted`
  calls `this.StartBotAI(AiC)` and `AiC.SendPrepPhaseStartEvent(round)` for every `ASpectreAIController`
  (51136-51145); `notifyBots_RoundEnded` sends `SendRoundEndEvent` (51147-51152); `notifyBots_RoundStarted` is empty
  (51134-51135; whether emptied by the strip or always empty is unknown).
- `restartAllPawns` restarts AI controllers like players and destroys clone bots (50436-50462); `respawnPlayer`
  works from a player state's controller (50381-50391).
- `MaxBots` is a game-mode field (tutorial sets it to 0, 52504). Its value in defusal is not in the script.
- Clone bots (`JS_CloneBot`, 38267 onward; `GA_SpawnBot` 17847; `SC_SpawnBot` 17927-17958): a 5-second, 150-health
  decoy that copies its owner's look and walks; it is spawned with an AI controller through
  `USpectreStateBotSpawnOperation` (`ControllerToSpawn`, `PawnToSpawn`). It is not a player and has no player state.

**Navigation in the range** - MEASURED: `logs/feel-ver57b-scene.json` holds a 13-point, non-partial path from the
player to the dummy returned by `FindPathToLocationSynchronously`, so the range map has navigation data loaded in
standalone. `DefaultEngine.ini` 413-415 sets `bAllowClientSideNavigation=True` (READ).

**What is missing or unknown**

- Behaviour-tree and blackboard assets: no names known. `logs/pak-file-list.txt` lists only the unencrypted part
  (25,079 content entries, nearly all Wwise and character files) and `logs/pak-inspection.log` says the archive is
  encrypted. Whether `BT_*` assets ship in the client is UNKNOWN; a running-game census of loaded `BehaviorTree`
  objects would answer it for the range.
- Native bodies of `FillBots`, `StartBotAI`, `InitializePlayerBot`, the bot-spawn function and the AI controller:
  not read. The client image does not hold these names as plain strings (one pass over `runtime/client-image.bin`:
  `SpawnBot`, `FillBots`, `StartBotAI`, `SpectreAIController` 0 hits in ASCII and UTF-16; `MaxBots` and
  `AIControllerClass` 1 UTF-16 hit each; output in the scratch folder `match-research/image-names.txt`). So the
  functions must be located from a running game (the function object's native pointer), not by string search.
- Whether the server-only strip removed the bot brain: the AI classes, BT task classes and decorators are present
  as reflected classes, so the code was linked into the client (INFERRED). Whether it was compiled to no-ops on
  the client is unknown until a body is read.

## 3. What an agent-driven opponent needs, and the game's own path to each

1. **A player state and controller on the other team.** The game already made one for the dummy (MEASURED above).
   Its path: the range spawner asks the game mode to spawn a bot (READ, plain name unknown), the game mode creates
   an AI controller with a `BP_SpectrePlayerState_C`, assigns team 1 and names it "Bot 1". For a match, `FillBots`
   is the same idea at round start (READ the call; body unread). INFERRED: reuse the dummy's own bot or have the
   spawner/game mode make more; no new controller class.
2. **Bodies.** For the local player our setup creates nothing: `mod/configure-native-local.js` 8-9 only checks
   that the original range already gave two bodies. The game's script route to place a body for a controller is
   `SpawnUnpossessedPawnAtTransform(controller, transform)` (deathmatch uses it per avatar, bundle 7680-7686) and
   `SpawnRemainingAvatarsForPlayer(controller)` (respawn path 50381-50404). Both are native game-mode functions
   callable from script. INFERRED: calling one of them with the dummy's AI controller would give its second
   avatar state a body through the original code. Untested; whether the second body would be the dummy class
   or a full `BP_Spectre_Pawn_FT_C` depends on the game mode's pawn class choice, which is unread.
3. **Input for its bodies.** Two original routes exist, neither tried:
   - AI movement: the AI controller's path following, as the range spawner's move/strafe switches used (READ names;
     INFERRED that they used AI Move To). Unknown whether path following drives `SpectreMovement` (the game's
     fixed-tick movement) in standalone.
   - Per-body input objects: `pawn.FixedTickInputProxy.FixedTickInput` (READ bundle 19552-19556; the lead already in
     `agent/SQUAD-SOCKET.md` 40). For an AI-possessed pawn it may be null (INFERRED).
   Firing and abilities for an AI body: not read.
4. **Damage, death, kill credit** against the player work today only through our adapters (see FIRST-PRINCIPLES);
   a bot shooting the player has never been tried.

Sizes (estimates, each depends on the first measurement): making the dummy walk with its own move/strafe switches,
small (one probe and one run) if the switches still work standalone; a second body for the bot, small to medium,
depends on what `SpawnUnpossessedPawnAtTransform` does with an AI controller; an agent steering bot bodies by
input, medium to large, depends on which input route reaches `SpectreMovement`; bot firing, unknown.

## 4. Swapping bodies for a player who is not local

READ, bundle `GA_Swap.ts` (19054 onward) and the ability base:

- `getOwnerController()` asserts the owner controller `isA(ASpectrePlayerController)` (76182-76184);
  `getOwnerControllerSafe()` casts to `ASpectrePlayerController` (76186-76188).
- The transfer state exits the swap when `getOwnerControllerSafe()` is null (19545-19548), sets the view target
  through `playerController.SpectreSetViewTargetWithBlend` (19571-19578, 19732-19737), reads the crouch keys from the
  player controller (19616-19617), and possesses the other body with the player state's `TryPossessOtherPawn()`
  (19618). The choice of body is `GetNextUncontrolledAvatar()` (19709).
- `SwapRecallQueued`'s completion is ours (`mod/restore-local-swap-queue.js`), and it is bound to
  `LocalRangeController` and to the local player state only (lines 7-9, 30).

So: for an AI-controlled opponent the original swap ability ends at once (no player controller). INFERRED options,
none tried: (a) the player state's own `TryPossessOtherPawn()` (native, `logs/native-objects.tsv` row 7236) called
for the bot, which skips the ability's camera and timing and is not the game's swap as played; (b) give the
opponent an `ASpectrePlayerController` instead of an AI controller (for example a second local player created by
the engine), which the swap accepts but which then has a view and input of its own to manage. Which of these the
original server did for bots is unknown; the decorators and `FillBots` show bots existed in matches, but nothing
read shows a bot swapping.

## First measurement (needs the owner's go-ahead; read-only, one range entry)

A probe that reports, for the dummy: `Controller` and its class, `bIsABot` on its player state,
`BrainComponent` and any `BehaviorTree` it runs, `GetBlackboard`, the path-following status, the dummy's
`FixedTickInputProxy.FixedTickInput`, whether its ability list holds `GA_Swap_C`, the spawner's move and strafe
flags; for the game mode: `MaxBots`; and a census of loaded `BehaviorTree` and `BlackboardData` objects.
Then, as a second step in the same run if allowed: the spawner's own `SetShouldMove(true)` and the dummy's position
every 200 ms for 10 s. That one step decides whether the original range code still moves an opponent standalone.
