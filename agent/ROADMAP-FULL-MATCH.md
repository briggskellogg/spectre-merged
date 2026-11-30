# Roadmap: from the practice range to a full match played by agents (file-only, 2026-11-29)

The owner's goal tonight: "I want you to try and play a full game back and forth planting the bomb, different classes, everything, with pseudo voice interaction and switching on one if not both teams". Earlier: 1v1 on a private server with three bodies per person commanded by agents; nearer, "plug in an agent and command it around the practice range and call them alpha and omega", "2 agents maybe or 2 with an orchestrator".

Nothing was launched to write this. It rests on four colleague notes written tonight, cited by section:
`agent/MATCH-WITHOUT-SERVER.md` (MWS), `agent/SECOND-TEAM.md` (ST), `agent/DRIVING-BODIES.md` (DB), `agent/VOICE-LAYER.md` (VL), plus `agent/SQUAD-SOCKET.md`, `SPECTRE-MERGED.md` and searched lines of `FIRST-PRINCIPLES.md` (FP).

Tags: **READ** (file and line, or image offset), **MEASURED** (a number in a named log), **INFERRED**. Every size is an **estimate**, counted in **rounds**: one round is one design-build-review cycle followed by one unattended test block of about an hour. Each range says what moves it.

---

## 0. Where we are, in one table

| Piece of the goal | Today | Basis |
|---|---|---|
| Two bodies, swap between them on the player's own team | works in the range | MEASURED `logs/hands-off-asmkit81.txt` 19:57:06.778 "body swapped: True"; MEASURED `logs/feel-ver60-server-arm.json` maxAvatarsPerPlayer 2 |
| Kits ("different classes") | nine sponsors, 27 items; sponsor selection reconnected; Bloom, Pinnacle, Morrgen measured with original equipment on both bodies; not every ability accepted | READ SPECTRE-MERGED.md 37, 77; FP 410, 1350 |
| A match game mode, round machine, buy phase, score, side swap, overtime | present in the client script, gates true in standalone | READ MWS §2 (bundle 49019-51205); MEASURED range InProgress, round state 4 |
| The bomb: carry, plant, defuse, explode, score | present in the script, no stripped start line found on the main path | READ MWS §3 (bundle 15140-15446, 39143-41692, 49244-49263) |
| A match map loaded locally | never tried; map package paths unknown (pak index encrypted) | READ MWS §1 |
| Kills reaching the game mode (elimination, kill money) | do not today | MEASURED `logs/feel-ver60-server-arm.json` ReceiveKilled etc. count 0 |
| A second team that acts | one static dummy, a bot player state "Bot 1" on team 1 with one body | MEASURED `logs/feel-ver60-combat-collect.json`, `logs/feel-killfeed2-script-2-kill-feed-report.json`, `logs/feel-ver57b-scene.json` |
| An agent moving a body the player is not in | no original code does it; one input object in the world | MEASURED `logs/range-bridge.log` "groups=26 inputs=1"; READ DB §2 |
| Agent transport | 750 ms mailbox, median round trip 784 ms | MEASURED DB §3 (n=279, last 40 `logs/hands-off-*.txt`) |
| Voice | documented, nothing created or measured | READ VL; no MEASURED lines exist |

---

## 1. The three unknowns that decide the shape of everything

1. **U1: Does a match map load and run a round in this client in net mode 0?** If the content is absent or the native match flow refuses (six-player gate, `IsPlayerClientFullyInitialized`, FillBots), there is no "full game" on a real map, only the range. Settled by experiment 1 and 2 below (matchfacts A and B).
2. **U2: Can the game's own AI controller move a fixed-tick player body?** If yes, both "agent walks Omega" and "the other team acts" rest on one recovered mechanism (`ASpectreAIController`, path following). If no, both need new project wiring (a second input object, DB §2 route 2), which is not recovery and which the swap code does not expect (READ bundle 19339-19343). Settled by experiments 3 and 4 (P0 plus the dummy's own move switch, then E1).
3. **U3: Do the bot behaviour trees ship?** The decorators are in the script (READ bundle 38126-38215) but the trees are not, and the pak index is encrypted (READ `logs/pak-inspection.log`). If they ship and run, the opposing team can play itself with the original brain. If not, **the original bot behaviour cannot be recovered**; the choices are then (a) agents drive the opposing bodies too, (b) a project-written simple behaviour, clearly labelled as new, or (c) a second human. Settled by the census in experiment 3 (loaded `BehaviorTree` objects in the range) and, more strongly, by matchfacts B (whether FillBots' bots move on a match map).

The stages are ordered so that U1 and U2 are retired in the first unattended block, U3 in the first or second.

---

## 2. Stages

Each stage lists: **Delivers** (what the owner sees), **Rests on**, **Could sink it / settling experiment**, **Stand-ins** (test-only or project-written pieces, named as such), **Size**.

### Stage 1. Look at a match map with the game's own Defusal mode (U1)

- **Delivers:** pictures of a match map (backend default `Greenbelt_P`, READ `runtime/backend/staticws/MtnConfigServiceRpc.GetConfigForClientV1Request.json`) loaded from the menu, and a per-second record of match state, round state, players, bots, bomb sites and bomb carrier. No playing yet.
- **Rests on:** `GlobalDefaultGameMode=BP_DefusalGameMode_C` (READ DefaultEngine.ini 417-434); the bridge's own travel call is `ClientTravelInternal`, TRAVEL_Absolute (READ LocalRangeBridge.cpp 827-835; MEASURED "Travel call returned=1" in `logs/range-bridge.log`); `UClass.Load` already works in a probe (READ `mod/probe/hit-facts.js` 72); map content is loaded in the menu (READ `logs/native-objects.tsv`, Canal and Metro objects).
- **Could sink it:** map package path not listable (registry binding missing); six-player gate (`MinPlayers = 3 x MaxNumTeams`, READ bundle 49734-49737, 50047-50085, abort after 120 s at 50107-50111); fixed-tick simulation not started outside `ShootingRange_P` (READ LocalRangeBridge.cpp 612-628). **Experiments 1 and 2.**
- **Stand-ins:** none in part A. In part B the full class path in the URL (the `Defusal` alias lacks `_C`, READ DefaultEngine.ini 432). If B shows the gate, the next run writes the live `MinPlayers` once (test-only, same kind as `configure-local-range.js` writing `RoundCombatTimeoutSeconds`).
- **Size:** 1 to 2 rounds. 1 if the registry names the map and B reaches InProgress; 2 if the map path must come from another route (picture of the custom lobby, MWS §5) or the gate needs a second run.

### Stage 2. A body the player is not in walks by the game's own AI (U2, U3 first look)

- **Delivers:** in the range, while the player holds Alpha, Omega walks to a point and stops, and the player can still swap into it. Also: whether the range dummy walks with its spawner's own switch.
- **Rests on:** the dummy is a bot player state "Bot 1", team 1, two avatar states (MEASURED, see §0); the range names "Bot N" only for AI controllers (READ bundle 51887-51893), so its controller is INFERRED to be AI; the spawner's bytecode has `SetShouldMove`/`SetShouldStrafe` with an AI-Move-To-shaped success/fail pair (READ names, INFERRED meaning, `logs/dummy-death-blueprint-v43a.txt`); the range has a full nav path (MEASURED `logs/feel-ver57b-scene.json`, 13 points); an AI controller is spawned locally today by the AugmentedReality clone (MEASURED `logs/feel-asmar1-kit-asm-Sponsor_AugmentedReality.json`); the unpossessed body simulates movement without input (MEASURED `logs/range-setup-result.txt` steps 1 and 30, Z 438.0 to 418.3).
- **Could sink it:** the fixed-tick movement reads only the input proxy and ignores AI path following (then no recovered route exists: DB §2 route 2 is new wiring); possession of the inactive body breaks the swap or hands the body to another player state. **Experiments 3 and 4.**
- **Stand-ins:** the AI controller spawn and the possess/release around it are project calls to original functions (DB §2 E1); no new classes.
- **Size:** 1 to 3 rounds. 1 if P0 shows the dummy is AI-driven and E1 moves the body; 3 if possession needs care around the range's possession events (practice menu, HUD; READ `mod/setup-squad.js` 122-123) or the swap must be re-proven after release.

### Stage 3. The agent and voice path, offline (no game)

- **Delivers:** a typed (then spoken) conversation in which "Omega, hold" or "Alpha, move to marker B" reaches the offline `SquadCommandRouter` with a fake executor, with measured tool round-trip time and cost. Alpha and Omega can speak in two voices of one agent.
- **Rests on:** router and four tools exist with 14 offline tests (READ `agent/SQUAD-SOCKET.md`); ElevenLabs client tools, signed URLs, text-only mode, `supported_voices` (READ VL §1-6, docs read 2026-11-29); Node v24.18.0 (MEASURED VL).
- **Could sink it:** the account rejects squad-tools' schema features (`additionalProperties`, an untyped payload object; INFERRED VL); tool-call latency too long for live play (no published figure). Settled by **experiment 5**.
- **Stand-ins:** the fake executor; the whole voice layer is **new design, not recovered code** (the original had no agent command path).
- **Account steps:** the owner offered a key tonight. It belongs in a file outside the repository (for example `%USERPROFILE%\.spectre-merged\elevenlabs.key`), never pasted into a chat or a log; `.gitignore` does not cover a key file today (READ .gitignore). Creating tools, an agent or any session spends or creates something on the owner's account and needs the owner's yes each time (VL "Steps that touch the owner's account").
- **Size:** 1 to 2 rounds (not a game block; the "test block" is a text session). Depends on the schema being accepted as is.
- **Can run in parallel** with stages 1 and 2: it touches no game file.

### Stage 4. Play on a match map: local glue off the range

- **Delivers:** the player enters a match map from the launcher, with both bodies, HUD, swap, aiming and kit as in the range; the round machine runs prep (40 s) into combat (120 s) (READ bundle 49061-49064).
- **Rests on:** Stage 1's outcome; the list of range-welded glue: world lookup by name (READ LocalRangeBridge.cpp 321), controller lookup (661-664), simulation ready bit (612-628), travel buffer of 128 wide chars (827), lifecycle wait on `ShootingRangeController` (857), every adapter's controller check (e.g. `mod/configure-native-local.js` 6), the practice protocol's map allowlist (READ `tools/local-practice-protocol.ps1` 34), the launcher's 90 s wait for `range` (READ start-merged.ps1 198-203).
- **Could sink it:** the match map's player controller class differs from the range's, so presentation adapters (Role 2 writes, view target, input focus) behave differently; `IsPlayerClientFullyInitialized` never true. Settled by the first run of the ported build with the same watcher as Stage 1.
- **Stand-ins:** the `MinPlayers` write if Stage 1 shows the gate; match-health tracking off (as the range does today, `configure-local-range.js`).
- **Shared files:** `tools/LocalRangeBridge.cpp` (new build, staged, patch only until authorised), `tools/local-practice-protocol.ps1`, `tools/start-merged.ps1`, `tools/range-setup-manifest.ps1`, the mod/ adapters. This is the widest change on the list.
- **Size:** 2 to 5 rounds. Depends on how many adapters must change behaviour, not just their name check, and on whether the bridge build passes its first run.

### Stage 5. The bomb, back and forth

- **Delivers:** an attacker body carries the device, plants at site A or B (4 s), the combat timer stops, a defender defuses or it explodes, the score changes, post-combat (7 s), the next round starts, and at round 7 the sides swap (`JS_DefusalGameState.cycleTeamRoles`, READ bundle 46605-46621).
- **Rests on:** the bomb chain and scoring (READ MWS §3: bundle 15353-15446 plant, 40837-40860 site spawn, 13176-13230 and 39360 defuse, 39422 and 40671 explode, 49244/49253 scoring); sites enable at round state 4 (READ 41405-41409); defenders get the defuser in spawn inventory (READ 49276-49281).
- **Could sink it:**
  - **Who hands the bomb to an attacker is not in the script** (READ absence; only the destroy at 49263). It is native or Blueprint. If it does not happen locally, the original cannot be recovered from the script; the choice is a test-only stand-in that gives `Equippable_Bomb` through the inventory calls the game already uses (`InitializeAvatarInventoryBySponsor` path, `restore-local-sponsors.js`), labelled as such. Settled by the "bomb carrier" column of matchfacts B.
  - **The plant completes only if the planting pawn `HasAuthority()`** (READ bundle 15423-15446) while `configure-native-local.js` 16-21 sets the player's bodies to Role 2 (READ). INFERRED effect: the player's own plant fails silently. Settled by one plant with a body at Role 3 and one at Role 2 in the same run; the fix is a role borrow during the plant's expiry call, the same pattern the sponsor adapter already uses for inventory (READ SPECTRE-MERGED.md 77).
- **Stand-ins:** possibly the bomb hand-out (above); the role borrow.
- **Size:** 2 to 5 rounds. 2 if the carrier appears on its own and the role borrow is one adapter; 5 if the hand-out is missing and the planted-bomb actor's presentation (sound, effects, HUD) shows further strip gaps like those found in kits (FP 410).

### Stage 6. Kills that count (elimination wins, kill money, kill feed)

- **Delivers:** killing every body of the other team ends the round; with the bomb planted, only eliminating the defenders ends it (READ bundle 49168); kill money from `JSGA_SpectreEconomy.HandleKill` (READ 18390).
- **Rests on:** the death work already in progress: `Die` at image+0x32cf3e0, kill handler image+0x314a130 calling `ReceiveKilled`, options A/B/C (READ FP ~1434-1437); death-facts and kill-facts probes built, a block of ten runs waiting for the player's word (READ FP, last two entries; commit d9ccd6b).
- **Could sink it:** no caller of `Die` on the damage path in the readable image (READ FP 1434) means the kill must be handed to the game by the project (options A-C are project calls to original functions); risk that `ReceiveKilled` ends the round in the range because the dummy's second avatar state has no body (READ FP). Settled by the pending kill-facts run.
- **Stand-ins:** whichever of A/B/C is chosen; economy handlers `HandleDeath`, `HandleBombDefused`, `HandleBombExploded`, `HandleAssist` are **empty in this client** (READ MWS §2) and cannot be recovered from the script: rounds will score but those payouts will be missing unless written new.
- **Size:** 2 to 4 rounds, overlapping the death work already queued. Depends on which option survives the pending runs.

### Stage 7. An opposing team that is present and acts

- **Delivers:** the other team has its bodies on the map, moves, and either plays itself (original bots) or is driven by an agent.
- **Rests on:** `startRound` calls `FillBots()` and `SpawnRemainingAvatars()` (READ bundle 50366-50369); `StartBotAI`, `SendPrepPhaseStartEvent`, `SendRoundEndEvent` per AI controller (READ 51136-51152); native `/Script/SpectreAI` with cover, wander and ability-choice tasks (READ `logs/native-objects.tsv` 3701-3708); Stage 2's answer on AI movement.
- **Could sink it:** U3 (trees absent) and native FillBots doing nothing locally. Bot firing and abilities have **not been read** at all. A bot shooting the player has never been tried (READ ST §3.4). Settled by matchfacts B (NumBots, positions over 150 s) and experiment 3's census.
- **Choices if the original brain is absent:** (a) agents drive the opposing bodies through the same executor as Stage 8; (b) a project-written behaviour; (c) a second human. Only (a) fits the owner's "on one if not both teams" without inventing a fake original.
- **Stand-ins:** a second body for the bot through `SpawnUnpossessedPawnAtTransform` or `SpawnRemainingAvatarsForPlayer` with the bot's controller (READ calls bundle 7680-7686, 50381-50404; INFERRED to work).
- **Size:** 2 to 6 rounds if bots run their own trees; open-ended (not estimable before Stage 2 and matchfacts B) if they do not.

### Stage 8. Agents command bodies in the game (Alpha and Omega)

- **Delivers:** the owner speaks or types "Omega, push B"; Omega moves while the player is in Alpha; swapping into Omega takes it back from the agent at once (router rule, READ SQUAD-SOCKET.md).
- **Rests on:** Stage 2 (a recovered way to move a non-possessed body) and Stage 3 (the voice path); the possessed-body mechanisms already used by tests: test-input press/axis, `ForceViewRotation`, nav walk (READ DB §1; MEASURED walk arrived 392 cm, `logs/hands-off-asmkit81.txt`); snapshot reads already exist for alive, position, facing, health, ammo, swap and puck state (READ DB §4).
- **Could sink it:** transport too slow for live play (today 750 ms paced, MEASURED); a faster drain on every 50 ms timer delivery is a bridge change whose delivery rate is not measured (DB §3). Firing and abilities for a non-possessed body depend on per-pawn `IsPlayerActionHeld` (READ bundle 10751, 13306), which reads the input proxy the inactive body does not have (MEASURED input null). If Stage 2 gives movement but not actions, an agent body can walk and look but not shoot until a route is found.
- **Stand-ins:** the resident executor, snapshot revision, callsigns, markers, release-on-death: all new project code (DB §2-4). The voice layer is new design.
- **Shared files:** `tools/LocalRangeBridge.cpp` (fast mailbox, patch only until authorised); `tools/range-setup-manifest.ps1` (install the executor).
- **Size:** 3 to 6 rounds. Depends on Stage 2's route reaching actions as well as movement, and on the measured timer delivery rate.

### Stage 9. Swapping on the other team

- **Delivers:** an opposing player (bot or agent) swaps between its bodies.
- **Rests on:** `GA_Swap` requires an `ASpectrePlayerController` and exits without one (READ bundle 76182-76188, 19545-19548); the player state's own `TryPossessOtherPawn` (READ native-objects row 7236) and `GetNextUncontrolledAvatar` (READ 19709).
- **Could sink it:** nothing read shows the original server making a bot swap. **The original bot swap cannot be recovered from these files.** Choices: (a) call `TryPossessOtherPawn` for the bot (skips the ability's camera and timing, so not the game's swap as played); (b) give the opposing side a player controller (a second local player, or a listen server, `:listen` exists in the bridge, READ 829), which nothing has measured.
- **Size:** 1 to 2 rounds for (a); 3 to 6 for (b), depending on whether the engine accepts a second local player controller in this client at all.

### Stage 10. Different kits on each side and each body

- **Delivers:** each team picks sponsors, abilities fire with their sounds and effects in the match.
- **Rests on:** sponsor selection reconnected and measured for three sponsors (READ SPECTRE-MERGED.md 77); kit stages in the runner (MEASURED blackbox `logs/blackbox-asmkit81-07-kits.bin` and friends); the strip pattern in kits is known and silent (READ FP 410).
- **Could sink it:** per-kit gaps not yet gone through (the six kits are the player's current block, READ FP 1350); bot kit use not read.
- **Size:** 1 to 3 rounds for the match wiring; per-kit acceptance is ongoing work outside this roadmap's count.

### Stage 11. Three bodies per person

- **Delivers:** Alpha, Beta, Omega for one person.
- **Rests on:** `MaxAvatarsPerPlayer`, `InitialAvatarsPerPlayer`, `SpawnAvatarsForPlayer(player, count)` (READ FP 85); router already handles three bodies (READ SQUAD-SOCKET.md).
- **Could sink it:** the original game had two bodies; HUD, swap order and the puck's choice of teammate for a third body are **new design** (READ FP 85). Not recovered behaviour.
- **Size:** 1 to 3 rounds; depends on the HUD tolerating a third avatar state.

### Stage 12. The full match end to end

- **Delivers:** 14 rounds (goal 8, min delta 2, READ bundle 49058-49060), side swap at 7, overtime if enabled, the victory screen.
- **Rests on:** all of the above; `hasMetMatchEndCriteria`, `GetMatchWinnerTeam` (READ 50086-50104, 50186).
- **Could sink it:** match-end services (`reportMatchHistory` 51020, Pragma game-server subsystem 49796-49813) have no local counterpart; errors at the victory screen are possible (INFERRED). Choices: turn them off as the range turns off match health, or answer them from the local backend.
- **Size:** 1 to 3 rounds. A 14-round match lasts roughly 14 x (40 + 120 + 7) s, about 39 minutes at most (INFERRED from the timers), so one match fits one test block.

### Total

Adding the ranges: about **17 to 44 rounds**, with Stages 7 and 9(b) able to exceed their ranges if the bot brain is absent or a second player controller is refused. This is an estimate; the first block (Stages 1 and 2 experiments) is the one that narrows it most.

---

## 3. What can share one unattended block

- **Block A (one hour, one game start, no new bridge build):** matchfacts A (menu, ~1 min), P0 plus the dummy's `SetShouldMove` (range, a few minutes), E1 (conditional on P0, same range entry), then matchfacts B as the last stage (it travels away from the range and ends by closing the test game, because the bridge cannot travel back from a match map, READ MWS §5). Shared change: `tools/run-hands-off-session.ps1` only (new stages), as a one-run patch; new probes under `mod/probe/`.
- **Separately, no game:** experiment 5 (voice text-only), any time, with the owner's yes for each account step.
- **Not in one block:** anything needing the generalised bridge (Stage 4 onward), because that build must be staged and authorised first.
- The block of ten runs already queued (commit d9ccd6b) holds the machine; Block A comes after it.

---

## 4. The five experiments most worth running next

**1. matchfacts A: the menu reading (settles the map path and the six-player question).** Started: the game to its menu only, no range, no adapters; a new read-only probe `mod/probe/match-facts.js` (word `menu`) asks the asset registry for every World package and loads `BP_DefusalGameMode_C` with `UClass.Load` to read its defaults (MinPlayers, MaxPlayers, WaitingToStartSeconds, bDelayedStart, RoundTimers, MaxRoundsPerRole, MaxBots, PlayerControllerClass, GameStateClass). Recorded: `logs/matchfacts-maps.json` and the defaults. Outcomes: the registry lists `/Game/...Greenbelt_P` and the others, so part B can run on a read path; no registry binding, so the map path comes from a custom-lobby picture next; `MinPlayers` 6 means a local start needs a stand-in write; 1 or less means the match may start alone; `MaxBots` 0 means FillBots will add nobody. Shared files: `tools/run-hands-off-session.ps1` (new stage that never sends `rangebatch`), as a one-run patch.

**2. matchfacts B: one match map with the original Defusal mode (settles U1, first look at U3).** Started: from the menu, the probe calls the menu controller's own `ClientTravelInternal` with `<map from 1>?game=/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C`; no adapters. Recorded: every second for 150 s, match and round state, remaining time, NumPlayers, NumBots, live MinPlayers, player states with team and bodies, TeamRoles, bomb sites, which avatar carries the bomb, bot positions, and whether the fixed-tick frame advances; pictures at 5, 30, 60, 100, 140 s; the crash dump if the game dies, read before naming a cause. Outcomes: crash or no load means content or flow missing; WaitingToStart then Aborted near 120 s confirms the gate; InProgress with bots, round 3 then 4, sites found and a carrier means the client carries a real round (and moving bots answer U3 yes); InProgress with a frozen frame means the bridge's range-only simulation start is the gap. Shared files: the same runner stage; no bridge build.

**3. P0 plus the dummy's own move switch (settles whether an AI controller drives a fixed-tick body).** Started: an unattended range with the default setup, then the read-only `other-body-facts.js` (draft in the scratch folder, DB §2) extended with ST's reads, then the spawner's own `SetShouldMove(true)`. Recorded: for each pawn its controller and class, BrainComponent, AIControllerClass, input proxy, `bIsABot`, the dummy's running BehaviorTree and blackboard, a census of loaded BehaviorTree and BlackboardData objects, `MaxBots`; then the dummy's position every 200 ms for 10 s. Outcomes: dummy AI-controlled and it walks means the original range code moves an opponent standalone (E1 runs next, Stage 7 is cheaper); AI-controlled but still means path following does not reach the fixed-tick movement (the recovered route for non-possessed bodies is closed); trees loaded in the census answer U3 for the range. Shared files: the runner (new stage), one-run patch; probe file under `mod/probe/`.

**4. E1: Omega walks by the game's own AI controller (settles U2), only if 3 shows an AI-driven player pawn.** Started: in the same unattended range, spawn one controller of the dummy's controller class without `RestartPlayer`, stop its logic, possess the player's inactive body, `MoveToLocation` three metres ahead for 3 s, then `StopMovement`, `UnPossess`, destroy the controller, then press `UseDualitySwap` with the test input. Recorded: position and velocity every 100 ms, the body's player state, team and input proxy before and after, `GetNextUncontrolledAvatar`, the swap stage's result, the crash dump if any. Outcomes: the body moves and the swap into it completes means Stage 8's movement rests on recovered code; no motion means fixed-tick movement reads only the proxy, so agent bodies need new wiring (to be offered to the owner as new, not recovered); the body changes owner or the swap breaks means possession must be wrapped (the range's possession events). Shared files: the runner (new stage), one-run patch.

**5. Voice, text-only, against the offline router (settles the schema and the tool round trip).** Started: no game. With the owner's yes for each account step: the owner creates a scoped, credit-limited key and stores it in a file outside the repository; a local Node helper creates the four client tools and one text-only agent with Alpha and Omega voices, fetches a signed URL, opens the raw WebSocket with `text_only`, and routes each `client_tool_call` to `SquadCommandRouter` with a fake executor while a scripted list of typed commands runs. Recorded: whether each tool definition is accepted (and the error text if not), every tool call's round trip from `client_tool_call` to the agent's next message, cost per message from the account's usage, and the router's lease and release log. Outcomes: accepted and under about a second means the voice path is ready to meet the game executor; schema refused means squad-tools needs a provider-specific schema variant; slow round trips mean commands must be coarse (a marker, not a step). Shared files: none in the game; a `.gitignore` entry for the key path is recommended (shared, so as a patch for the owner to apply).

---

## 5. Where the original cannot be recovered (said plainly)

- Who hands the bomb to an attacker: not in the script (READ absence); native or Blueprint, unknown locally.
- Economy payouts on death, assist, defuse, explode: empty in this client's script (READ MWS §2).
- A bot swapping bodies: nothing read shows it; `GA_Swap` refuses non-player controllers (READ).
- Bot behaviour trees: not in the script; in the paks or nowhere, unknown (READ absence; U3).
- Any agent command path, voice, a third body, the puck's choice of teammate: never in the original; new design on top of recovered behaviour.
- Match-end services: talk to Pragma game-server services with no local counterpart.

---

## Second reading (adversarial, file-only, 2026-11-29)

Nothing was launched. Each stage's two load-bearing claims were re-derived from the bundle (`shipping-bundle.js`, line numbers), `tools/LocalRangeBridge.cpp`, `mod/`, the dumps and the logs. Verdicts: **HOLDS**, **WRONG**, **UNSUPPORTED** (the evidence does not reach the claim), **NEW** (a fact the roadmap missed). Tags as above.

### Stage 1 (match map, observe only)

1. *Six-player gate, and the stand-in "write MinPlayers once".* The gate HOLDS as read: Defusal sets `MaxPlayersPerTeam=3`, `MaxPlayers=3 x MaxNumTeams`, `MinPlayers=MaxPlayers` (READ 49052-49054); `ReadyToStartMatch` returns false while `NumPlayers < GetMinPlayers()` and requires every controller to cast to `JS_SpectrePlayerController` and be `IsPlayerClientFullyInitialized` (READ 50047-50085); abort after `WaitingToStartSeconds` (READ 50107-50111, 49745).
   - **NEW: bots cannot satisfy the gate.** `FillBots()` runs only in `startRound` (READ 50366-50367), which runs only from `K2_OnHandleMatchHasStarted` (READ 50112-50125), i.e. after the gate has passed. In UE4 `NumPlayers` counts human players and bots are `NumBots` (INFERRED from the engine). So on a Defusal map a lone player waits until the stand-in acts; "FillBots fills to 6" can never be what starts the match.
   - **UNSUPPORTED: that writing the `MinPlayers` property lowers the gate.** The gate calls `GetMinPlayers()`, a native function (no script body; READ 50054 is the only use). What it returns is unread. The range is the counter-evidence that something else decides: `JS_ShootingRangeGameMode` never sets `MinPlayers` (READ 51796-51809; grep shows only 7498, 49054, 49421, 49604, 49737, 52005, 52500) and inherits `MinPlayers=MaxPlayers` from `JS_MatchGameMode` (READ 49735-49737), yet the range reached InProgress with one human (MEASURED `logs/feel-ver60-server-arm.json` matchState InProgress, roundState 4). Either the range Blueprint's defaults lower it, or `GetMinPlayers()` does not read that field. Matchfacts must read `GetMinPlayers()` on the live range mode as well as the CDO field, so the stand-in is chosen on evidence. Fallback if the write does nothing: a script override of `ReadyToStartMatch` for the test only (the script is the game's own override point, READ 51584), labelled as a stand-in.
2. *Map content is in the client.* **Weaker than stated.** The "Canal and Metro objects" in `logs/native-objects.tsv` are 11 materials and textures (rows 78530-78819: `MF_ME_Rust_A`, `T_BG_Smoke`, ...), plausibly the menu's backdrop (INFERRED), not map packages. Supporting evidence the roadmap did not cite: Greenbelt's ambient Wwise banks ship (`S_Ambi_Greenbelt_A_Site.bnk`, `..._B_Site.bnk`, `..._Defender_Spawn.bnk`, READ `logs/pak-file-list.txt`). No `.umap` is in the readable list. Map presence stays INFERRED. The asset-registry route is plausible but unproven: `AssetRegistryHelpers` and `AssetRegistry` are reflected classes (READ native-objects rows 2295-2296), and the script never calls them (grep: 0 uses), so whether the JS layer binds `GetAssetsByClass` is unknown.
   - **NEW: the watcher plan does not fit the bridge off the range.** Off `ShootingRange_P` the bridge's lookup cache is never valid (`cachedRangeLookupValid` needs `f.world`, READ LocalRangeBridge.cpp 275-279), so **every** `:script` command re-scans the object array (READ 296-300), and `LocalRangeWorld/Controller/Pawn` are not exposed (READ 646-648). Commands are paced at 750 ms with a median round trip of 784 ms (MEASURED DB §3). A "every 1 s for 150 s" watcher sent as mailbox commands would sit at the pace limit and add a full scan each second (cost unmeasured). Use one resident watcher installed by the first `:script` after the map loads, timing itself with the in-game `setTimeout` the range probes already use. Whether a script started **before** travel survives it is unknown: do not rely on it.
   - HOLDS: no `rangebatch` means `lifeBegin` never runs and the lifecycle stays idle (READ 1022-1044), so the bridge will not act on a match map by itself. HOLDS: `:offline` refuses without `f.world` (READ 624), so B4 (InProgress with a frozen fixed-tick frame) is the **likely** outcome, not one of four equal ones.
   - **Size:** 1-2 is too narrow. 1-3 (estimate): add one for the gate if the property write does not move `GetMinPlayers()`.

### Stage 2 (Omega walks by the game's AI)

1. *The dummy is AI-controlled.* HOLDS as an inference: "Bot {0}" is written only when `NewPlayer.isA(AAIController)` (READ 51887-51893) and the victim is "Bot 1" (MEASURED `logs/feel-killfeed2-script-2-kill-feed-report.json`). The controller object itself is still unread.
2. *An AI controller can move a fixed-tick player pawn.* **UNSUPPORTED, and the action half is WRONG for this route.**
   - Movement: path following needs the pawn's movement component to take `RequestDirectMove`/path moves. The script calls `SpectreMovement.RequestDirectMove` only on the RC-car pawn (READ 1668, 1729, 1815, 1870), whose class is `ASpectreAbilityPawn` (READ 5480), not the player pawn (`ASpectrePlayerPawn`, READ 78182). The superclass of `SpectreMovementComponent` is not in any dump (native-objects row 1346 gives no parent; range-properties.tsv has no movement rows). The gravity settle (MEASURED Z 438.0 to 418.3) shows the simulation runs; it does not show it reads AI requests.
   - **NEW: an AI controller on a player body breaks its weapon and ability states.** The ability base's `getOwnerController()` asserts the owner controller `isA(ASpectrePlayerController)` (READ 76182-76184) and the bundle's `assert` throws (READ 196682-196686). The weapon's `IsAttackInputPressed` returns false only while `OwnerController` is null, then calls `getOwnerController()` (READ 14199-14209). So while an AI controller possesses Omega, any weapon/ability state reaching that call throws (18 call sites of `getOwnerController()`, grep count). An unpossessed body is safe (null controller). INFERRED consequence: route 1 can at most give movement; firing, abilities, and planting under an AI controller need another route. This also bears on how the original bots fired: not through this script path, or through code not in this client.
   - **Size:** 1-3 holds for movement only. Add an explicit "actions" outcome to E1.
   - Add to P0: the movement component's class and its super chain (`GetClass()`, super walk), `HasAuthority()` on each body, and the console error count while E1 holds possession. Add to E1: the `MoveToLocation` return code (a refused request is a finding in itself, without waiting 3 s).

### Stage 3 (voice offline)

1. *Squad-tools schemas use features ElevenLabs may refuse.* HOLDS: `additionalProperties:false` on all four tools, `lease: {type:'integer'}`, `payload: {type:'object'}` with no properties, `durationMs` integer with min/max (READ `agent/squad-tools.cjs` 14-31).
2. *The note's citations are page-backed and nothing rests on memory.* **Partly WRONG.**
   - Every documentation claim in VL names a URL (READ VL §1-6). Exceptions: the Flash v2.5 latency and credit figures cite "launch blog" with no URL (VL §5); `agents/list.md`, `agent-testing.md` and the latency blog are search summaries, not read pages (VL says so). VL also says pages went through a summariser, so no wording is verbatim.
   - **Local file citations in VL are wrong in line numbers**, which suggests they came from memory or an older version: `squad-tools.cjs:53-74`, `:59-64`, `:76-79` (the file has 42 lines; the schemas are 13-31, the `JSON.stringify` handlers 34-37); `SQUAD-SOCKET.md:95`, `:96`, `:115`, `:119-124`, `:128-129` (the file has 46 lines; "14 offline tests" is line 12, the 5 s deadline line 31, "not built yet" line 35); `integration-contract.json:4`, `:21-25`, `:22-24`, `:35`, `:36` (30 lines; the URL is 5, the tools 10-12, secrets 23, contextual updates 24). The content quoted matches the files; the line numbers do not.
   - "Node v24.18.0" is command output, not a named log, so it is not MEASURED by the project's rule. Re-read tonight: `node --version` printed `v24.18.0`.
   - "14 offline tests" is READ from SQUAD-SOCKET.md:12 (`tools/test-squad-command-router.cjs`). Not re-run here.
   - **Size:** 1-2 holds; depends on schema acceptance and on the owner's yes for each account step.

### Stage 4 (local glue off the range)

1. *The glue is welded to the range.* HOLDS and is wider than counted: 27 of the 38 top-level `mod/*.js` adapters use `LocalRangeController/Pawn/World`, which the bridge exposes only when it found `ShootingRange_P` (READ LocalRangeBridge.cpp 321, 646-648); 24 test for the string `ShootingRangeController` (grep counts). The death and presentation code finds its world through the same lookup (READ 1102).
2. *`IsPlayerClientFullyInitialized` will pass.* UNSUPPORTED for a match map: it passed in the range (MEASURED InProgress), but the match map's controller class comes from the Defusal Blueprint (unread).
- **Size:** 2-5 is too narrow. 3-8 (estimate). It depends on whether the bridge can expose the same three names for any world (then most adapters only lose a name check) or each adapter's behaviour must change.

### Stage 5 (the bomb)

1. *The plant needs `HasAuthority()` on the pawn.* HOLDS (READ 15437-15448). Role 2 is AutonomousProxy in UE4's `ENetRole`, so `HasAuthority()` is false (INFERRED from the engine). `configure-native-local.js` sets the controller and both bodies to Role 2 (READ 16-19).
2. *Nobody in the script hands out the bomb.* HOLDS: the only script reads of `Equippable_Bomb` are the destroy loop (READ 49263-49275), a HUD check (181705) and the UI's wait for the bomb actor (93068, 93126-93138). Correction to the cited line: the destroy is 49263-49275, not 49263 alone.
- **NEW (timing):** the plant starts its timer and commits only in the local state holder (READ 15389-15393), so the role borrow has to cover the expiry call inside the fixed-tick simulation, not a script call from outside; that is a wrapper on `PlantingBombState.onBombPlantTimerExpired`, untested.
- **Size:** 2-5 holds.

### Stage 6 (kills that count)

1. *No `Die` caller on the damage path.* HOLDS as the record states (READ FIRST-PRINCIPLES.md 1434); the probe's zero counts HOLD (MEASURED `logs/feel-ver60-server-arm.json`, ten `"count":0`).
2. *Options A/B/C give elimination.* **Incomplete. NEW:** `Die` first runs `CanDie`, which "wants a pawn of role 3" (READ FIRST-PRINCIPLES.md 1434). The player's own bodies are Role 2 (READ configure-native-local.js 16-19). So the same role conflict as the plant blocks the **player's** deaths through the game's own path; the record measured only the dummy (Role 3). Elimination of the player's team, and bomb-carrier deaths, need the role borrow too.
- **Size:** 2-4 is too narrow. 3-6 (estimate), depending on the option chosen and on one role borrow serving both plant and death.

### Stage 7 (opposing team acts)

1. *`FillBots` and `StartBotAI` exist.* HOLDS as calls (READ 50366-50369, 51136-51152); bodies native and unread.
2. *"2-6 rounds if the bot trees run."* **Too optimistic.** Trees running is not enough: bot firing goes through code the script shows asserting on non-player controllers (Stage 2 above), and how bots fired is unread. The condition should read "if trees run **and** bots fire", and FillBots cannot help start the match (Stage 1).
- **Size:** keep "not estimable" until P0, E1 and matchfacts B.

### Stage 8 (agents command bodies)

1. *Actions for a non-possessed body depend on `IsPlayerActionHeld`.* HOLDS (READ 14203, 13302-13316: defuse also requires `IsPawnControlled()` and no swapping tag).
2. *Stage 2's route can reach actions.* WRONG for an AI controller (assert, above). Actions on Omega need either the player's own controller in that body (the human must not be in it) or new wiring (DB §2 route 2). So "Omega fires while I play Alpha" has **no recovered route** found in these files.
- **Size:** 3-6 holds for movement and look only; actions are not estimable.

### Stage 9 (other team swaps)

- HOLDS: `GA_Swap` needs a player controller (READ 76182-76188 with the throwing `assert`; 19545-19548). No new finding. Size holds.

### Stages 10, 11

- Not re-derived beyond the citations; no contradiction found. Stage 11's range depends on the HUD as stated.

### Stage 12 (full match)

- **WRONG: "about 39 minutes at most".** The combat timer stops while the bomb is planted (READ 49194-49206) and the planted bomb runs `BombExplodeSeconds = 50` with `BombDefuseSeconds = 7` (READ 39527-39528). The upper bound per round is about 40 + 120 + 50 + 7 = 217 s; 14 rounds is about 51 minutes, before sponsor selection (`SponsorSelectionTimeoutSeconds = 30`, READ 49061), the intro state, travel and overtime (INFERRED sums). A full match may not fit a one-hour block with start-up; plan two blocks or a shortened test timer (stand-in, labelled).
- **Size:** 1-3 holds for the wiring.

### Totals

With the corrections (Stage 1 1-3, Stage 4 3-8, Stage 6 3-6, Stage 8 actions open), the sum is about **21 to 51 rounds** plus the open items: actions on a body the player is not in, bot firing, and the bot brain. Estimate; the first range block moves it most.

### Corrected short list

**Established (READ or MEASURED):**
- The Defusal round machine, bomb chain, scoring and side swap are in the script; the range runs the native match start into round state 4 locally (MEASURED).
- The Defusal gate needs `GetMinPlayers()` humans before bots can be added (READ 50047-50125, 50366).
- The plant (READ 15437) and the game's `Die` (READ FP 1434, `CanDie`) both need Role 3, and the local setup puts the player's bodies at Role 2 (READ configure-native-local.js 16-19).
- Ability and weapon states throw for a body owned by a non-player controller (READ 76182-76184, 14199-14209, 196682-196686).
- Off the range the bridge exposes no range names and re-scans per command (READ 275-300, 646-648); fixed-tick start is range-only (READ 624).
- Only one enabled input in the range world (MEASURED `logs/range-bridge.log` "groups=26 inputs=1", 3 lines); transport median 784 ms (MEASURED DB §3).
- squad-tools schemas use `additionalProperties`, integer bounds and an untyped object (READ squad-tools.cjs 14-31).

**Unknown:**
- What `GetMinPlayers()` returns, and why the range passed the gate.
- Whether the match map packages ship and the asset registry is reachable from script.
- Whether `SpectreMovementComponent` accepts AI path moves.
- How the original bots fired, whether bot trees ship, and whether `FillBots` adds anyone locally.
- Who hands out the bomb.
- Whether a script survives a world travel; the bridge's scan cost per command off the range.
- ElevenLabs schema acceptance, tool round trip and cost.

**Experiments, in the order I would run them:**
1. **P0, widened, in the range (read-only, no new runner mode).** Fold matchfacts A into it: `UClass.Load` of `BP_DefusalGameMode_C` and its CDO, the asset-registry query, and `GetMinPlayers()` and the `MinPlayers` field on the **live range mode**. Add the dummy's controller/brain/tree, the BehaviorTree census, `SpectreMovementComponent`'s super chain, and `HasAuthority()`/Role on each body.
2. **The dummy's own `SetShouldMove(true)`, same run.** Its position every 200 ms for 10 s.
3. **E1, same range entry, only if 1 shows an AI-driven player pawn.** Record the `MoveToLocation` return code, position every 100 ms, the console's assertion errors while possessed, then the swap into the body.
4. **Matchfacts B last in that block.** Travel to the map path from 1, with the full Defusal class; one resident watcher installed after load. Expect `WaitingToStart` and plan the gate stand-in from 1's `GetMinPlayers()` reading. End by closing the test game.
5. **In parallel, no game: voice text-only** against the offline router with a fake executor. Each account step needs the owner's yes; the key goes in a file outside the repository.
6. **Next block, after 1-4:** one Role 3 vs Role 2 death of a player body. This can run in the range, alongside the queued kill-facts work. Then one Role 3 vs Role 2 plant, which needs a match map, because the range has no bomb site (READ DB §4). Together they settle the role borrow for Stages 5 and 6.
