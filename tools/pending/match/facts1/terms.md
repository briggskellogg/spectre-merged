# Session matchfacts1: the read-only facts for a real map (terms, written before any run)

Judged by the letter. Nothing here has run. The command is `run-matchfacts1.cmd` here, made by
`make_matchfacts1_cmd.py` (with `--check`). It is started only on the owner's go-ahead; one go-ahead covers this one
launch.

## Why

The owner's words (2026-12-11): "let me play on a map with my spectres and try and plant the bomb. The enemies can be
static for now. And I need to be able to easily switch sides of the map." Before anything is built for that, this
session reads, with the game's own names, what the practice range and a match map hold: who has authority over the
owner's bodies, whether there is a bomb site, whether the plant ability is there, whether the bomb's class resolves,
whether the travel option `MaxRoundsPerRole` is honoured, the team starts of both sides and the owner's side.

## Route: ONE launch, in two parts

- Part A: the three-body start's ordinary steps on the staged test build v81 (`-ThreeBodies -BuildVersion 81`, the
  launcher's in-game setup with the travel word; the owner's own start stays v68). One range entry. The probe
  `mod/probe/match-facts.js` word `range` reads there.
- Then the runner's own `leave` stage (the range's Leave Match; the launcher brings the main menu back). MEASURED with
  three bodies in `threebody12` (`logs/hands-off-threebody12.txt` 310-318: "menu return: launcher reports the main menu
  ready again", "game still running 30 s after leaving the range").
- Part B: from that main menu, `mod/probe/match-load-2.js` word `travel-level-long-Greenbelt_P-rounds1` calls the
  engine's `LibGameplay.OpenLevel(GWorld, '/Game/Maps/Production/Greenbelt/Greenbelt_P', true, options)` once, with
  `options` = `game=/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C?MaxRoundsPerRole=1`. This is the
  route `matchload2` MEASURED (from the first main menu: Greenbelt_P with BP_DefusalGameMode_C, net mode 0, ready 6 s
  after the call; `logs/hands-off-matchload2.txt`, `logs/feel-matchload2-script-2-...json`), plus the one option.
  `mod/probe/match-facts.js` then reads at `map-1` to `map-5`, about 31, 62, 93, 124 and 161 s after the travel.
- No admission write: the mode keeps its gate of six players (bundle 50047-50083; `MinPlayers` MEASURED 6 in
  `matchload2`), so the match must not start. The mode gives up `WaitingToStartSeconds` (120, MEASURED) after it began
  to wait (`K2_OnHandleMatchIsWaitingToStart` sets a timer that calls `AbortMatch`, bundle 50106-50110). `map-5` comes
  after that. The runner then closes the client as every session does.

Why one launch and not two: the runner can do both with `script:` stages and its own `leave` stage. The only runner
change is stage 3's three-body patch (below), the same as the sessions `store1` and `threebody12` used. The runner's
`-MatchExperiment` branch is not used: it never enters the range (`tools/run-hands-off-session.ps1` 118, 1485) and it
sends only `mod/probe/match-load.js` (1388).

## The session patch

`session.patch` here is `tools/pending/three-body/stage3/session-runner.patch` byte for byte (also byte for byte the
store session's `session.patch`): the runner's `-ThreeBodies` switch (passes `-ThreeBodies` to the launcher, waits for
"Three-body Practice ready" or "practice range loaded") and its `threebody` stage (reads the three-body presentation's
and swap queue's own records and `GetMaxAvatarsPerPlayer()`). It changes nothing else. The command applies it for this
session only and takes it out afterwards; the runner, the launcher and the readiness step must then be byte for byte as
before (SHA-256). Checked offline: `git -c core.autocrlf=false apply --check` fits the runner as it is now (blob
6bff106, SHA-256 beginning a1a74a3230bd). The launcher is not patched.

## The plan (the stage list; the reader's `STAGES`)

1. `threebody` (the patch's status read)
2. `script:mod/probe/match-facts.js:range` (Part A)
3. `leave`
4. `script:mod/probe/match-load-2.js:travel-level-long-Greenbelt_P-rounds1:30` (the travel, then 30 s)
5. `script:mod/probe/match-facts.js:map-1:30`
6. `script:mod/probe/match-facts.js:map-2:30`
7. `script:mod/probe/match-facts.js:map-3:30`
8. `script:mod/probe/match-facts.js:map-4:36`
9. `script:mod/probe/match-facts.js:map-5` (the end)

The runner numbers the script stages 1 to 7 and saves each reply as `logs/feel-matchfacts1-script-<n>-<file>-<word>.json`.

## What is read (the brief's items)

Part A, `range` (refused unless the level is ShootingRange_P):
1. The controller and its class, its role and `HasAuthority()`. For each body of the owner (`getAvatarPawns()`):
   `GetLocalRole()`, `GetRemoteRole()`, `HasAuthority()`, `HasFixedTickAuthority()` (the script's own test, bundle
   40271, 45932), its avatar state (`pawn.AvatarState`) with `IsLocalStateHolder()` if the avatar state has that routine
   (the bundle calls it on state machines and states, 456, 76091; otherwise "not there"), the avatar state's own
   `HasAuthority()` and role, and the body's swap ability's state machine `IsLocalStateHolder()` (the read
   `mod/restore-local-swap-queue.js` 31 makes). Which body is controlled. Place and yaw.
2. The bomb sites: actors of `JS_BombTargetZone` (bundle 40527): count, id (`BombsiteID`), state (`BombsiteState`), place,
   bounds (`LibSystem.GetActorBounds`, bundle 24105). The team starts too (`ASpectreTeamStart`).
3. Each body's abilities (`GetSpectreAbilitySystemComponent().ActivatableAbilities.Items`, the read
   `mod/probe/match-range-facts.js` 155 makes, MEASURED in `rangefacts1`): count, names, any name with PlantBomb; whether
   the class `JSGA_PlantBomb` is known to the script (bundle 15592); and `UClass.Load` of
   `/Game/Gameplay/GameModes/Objectives/Bomb/Base/Blueprints/BP_BombEquippable.BP_BombEquippable_C` (the asset is named in
   `runtime/inspected-assets/Spectre/Config/DefaultGame.ini` 143): the class and its default object's name. Nothing is
   spawned, granted or equipped.
   Also: the team roles, the offense team, the owner's team and side in the range, and the fixed-tick frame.

Part B, `map-1` to `map-5` (refused at the main menu, in the range, or with no game mode; map-5's refusal still says
where the client is):
4. The game mode's and the game state's `MaxRoundsPerRole` (the mode reads it from the travel options in
   `K2_InitGame`, bundle 49807, and hands it to the state, 49824), the overtime value, `MaxRoundsPerMatch`, the mode's
   `OptionsString`, the match state, `MinPlayers` and `GetMinPlayers()`, `NumPlayers`, `NumBots`,
   `WaitingToStartSeconds`; the player array (team, bot, avatars, bodies).
5. Every team start (`ASpectreTeamStart`, bundle 46643-46656): `StartingSpawnTeam`, `SpawnTeam`, `GetTeam()`, place, yaw,
   counted by `StartingSpawnTeam`. The owner's team (`GetTeamNum()` of the player state), `TeamRoles`, the owner's role
   (ETeamRole 2 attacker, 3 defender, bundle 69267-69270), `GetOffenseTeam()`, `GetTeamIndexForTeamRole(2/3)`.
6. The bomb sites as in 2.
7. The owner's pawn (`K2_GetPawn()`), the owner's bodies with the facts of 1 (expected none: `matchload2` MEASURED
   "pawn none" in all 154 rows), the avatar states, the fixed-tick frame and the interpolation frame and the engine frame
   with the time, at each of the five readings (the frame over about 130 s).
8. The end: `map-5`'s match state and level (expected Aborted on Greenbelt_P, as `matchload2` MEASURED:
   `logs/feel-matchload2-script-9-match-load-state.json`), or, if the client has left the map, where it is.
9. The guards: the runner's own line about the saved settings; the command's settings lists before and after; and the
   newest last-write time under `runtime/postgres-data` before and after, with the files written during the run by
   name (file times only, read from the file list; the database is not opened). Reported only.

## Criteria

The session's answers are facts either way. It PASSES when every read was answered, by the reader
`tools/read-matchfacts1.py` (exit 0, last line `ANSWER complete`). A cell "not there" (a routine, class or field the game
does not have) is an answer. Not an answer: a missing reply, a refused reply (except map-5's, which says where the client
is), a reply in pages, an unreadable reply, or a cell "error: ..." in a fact the brief names (each body's facts, each
bomb site's id, state, place and size in the range and on the map, each team start's two team fields and place, the
owner's team, the team roles and the owner's role). A reading of map-1 to map-4 counts only if it was made on the planned
map and mode (level `Greenbelt_P`, a mode class with `BP_DefusalGameMode_C` in its name). The reader's groups:
R the route (the start line with the planned stages, the three-body range ready, the menu back after the leave, the
game running on, the travel asked, the game closed by the runner and not ended by itself), A Part A, B Part B (map-1 to
map-4), E the end (map-5), G the guards (the runner's saved-settings line, both database lists, the session patch out,
the files the session depends on as before, and no alarm line `!!!!!` of the command). The command appends to its series
file on every try: the reader reads only the lines after the last `===== series started` line.

The reader's line OPEN says what was read for each open question: does the range hold a bomb site; do the owner's bodies
have authority in the range; is `MaxRoundsPerRole` honoured (both 1); are there team starts for both sides (both
`StartingSpawnTeam` 0 and 1); which side the owner is on.

## What a pass establishes, and what it does not

It establishes, for this build and this route: the authority facts of the three bodies in the range; whether the range
has bomb sites, the plant ability and the bomb's class; on Greenbelt_P waiting for players: whether the option reaches
the mode and the state, where the team starts and bomb sites are and of which side, the owner's team and side before any
round, the fixed-tick frame while waiting.

It does not establish: anything about a started match (no round starts); whether the owner can move, fire or plant on a
match map; who would carry the bomb; the side after a swap (no round ends, so the swap at `MaxRoundsPerRole` is not
reached); that the option works the same with three bodies' travel options; that a load from the menu after a range
entry behaves as one from the first menu in other respects (only what is read here).

## Changes to the game, and the backend

In memory only: the range entry and its setup (the three-body start's own), the leave, the travel, and the class load
of the bomb (a class resolved; no object made). Nothing is spawned, granted, equipped or written by the probes (offline
test `tools/test-match-facts.cjs`: 89 checks, 32 of 32 planted faults caught). The session writes no saved settings
itself; the runner copies them first and puts back any file that changed (its own guard). The local backend: the match
never starts, `JS_MatchGameMode.K2_OnHandleMatchAborted` is empty (bundle 50148), and the progress routines run per
round and at a match's end (`GrantBpXp` 51015, `reportMatchHistory` 51020-51022 from `K2_ReportFinalMatchHistory`
50143) (READ). Whether the native side writes anything on the abort is unknown: the database folder's file times are
reported before and after. The database runs during every session, so a changed time alone does not show a match write.

## Possible false failures

- The map load after a range entry takes longer than 30 s: `map-1` then times out (no reply, B) though the map loads.
- The leave fails or the menu returns slowly (the runner waits 60 s): the travel is refused "not the main menu" (R).
- The three-body setup fails (the launcher goes back to the menu): the runner stops; nothing of A or B.
- A full-screen application in front: the runner refuses to start (nothing changed, the patch taken out).
- A file the session depends on changed after generation (the launcher is the owner's uncommitted file): the command
  refuses before anything; make the command again with the generator.
- The engine rewrites the option key `MaxRoundsPerRole` in the probe's text: the probe writes it as one plain literal, as
  the bundle does at 49807, so both should be treated alike (INFERRED from FIRST-PRINCIPLES.md 272); if the option is
  not honoured the reply's `options` and the mode's `OptionsString` show what was sent and received.

## Part C (Tutorial_P): left out

The brief allows it only if the bundle shows that loading it and leaving within seconds writes nothing to the saved
settings or the backend. It does not: `JS_TutorialGameMode` has `MinPlayers` 1 (bundle 52500), so `ReadyToStartMatch`
returns true about 4 s after the players are ready (the tutorial delay, 50064-50071), and the match starts by itself;
from there the mode's start, the tutorial manager's progress (`CompleteTutorial`, 65553) and the save game's
`SaveIfDirty` callers (96350, 117145, 152315, 158472, 158665) are reachable, and the tutorial's room logic is in
Blueprints the script does not hold. So it cannot be shown to write nothing.
