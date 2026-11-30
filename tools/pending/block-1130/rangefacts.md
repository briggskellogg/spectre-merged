# rangefacts1: the range's facts, the dummy's own move switch, the other body under the game's AI controller

Written 2026-11-29/30, file-only. Nothing was launched: no game, no launcher, no runner session. A block of
unattended measurements was running on this machine; this work changed no existing file, it only created the
files listed below. At its end `git status` also showed `M` on `mod/restore-local-navigation.js`,
`tools/range-setup-manifest.ps1`, `tools/test-range-leave.cjs` and `tools/test-range-setup-manifest.ps1` (besides
FIRST-PRINCIPLES.md, modified at the start): not made by this work; the lead should know of them before the block's
safety term "no file the player's build loads has changed" is judged. Tags: **READ** (file and line, or bytecode offset), **MEASURED** (a number in a named log),
**INFERRED**. Nothing below about the running game is MEASURED by this work; the files have never run in the game.

Read first, as asked: `agent/ROADMAP-FULL-MATCH.md` (its "## Second reading" outranks its first text and was
followed), `agent/MATCH-WITHOUT-SERVER.md`, `agent/SECOND-TEAM.md`, `agent/DRIVING-BODIES.md`. Only the roadmap
has a "## Second reading"; the other three have none (READ, `grep '^## '`).

## Files (all new)

| File | What |
|---|---|
| `mod/probe/match-range-facts.js` | read-only probe, word `read`: P0 widened plus matchfacts A |
| `mod/candidate/dummy-move-switch.js` | words `start`, `collect`, `stop`: the spawner's own `SetShouldMove` |
| `mod/candidate/other-body-ai-move.js` | words `try`, `report`, `release`: E1 |
| `tools/test-match-range-facts.cjs` | 12 offline tests, 16 stand-in breaks |
| `tools/test-dummy-move-switch.cjs` | 13 offline tests, 10 stand-in breaks |
| `tools/test-other-body-ai-move.cjs` | 13 offline tests, 13 stand-in breaks |
| `tools/pending/block-1130/rangefacts-runs.json` | the session `rangefacts1` in the shape of block-1129's runs.json |

Scratch (not in the project): `...\scratchpad\block-1130\` holds `kdis.py` (a small Kismet disassembler used on
the spawner's bytecode), `children.py` (lists a class's functions from `logs/native-objects.tsv`), `mutate.cjs` and
`mutate-result.txt`, and `runner-copy.ps1`.

## 1. The probe (`match-range-facts.js`)

One reading, no global kept, nothing written, no function that changes anything called. Sections and their
sources are in the file's header. Points a reader should know:

- **Names.** Most engine names this probe needs are rewritten in this build (`logs/native-objects.tsv`: the 21
  functions of `AIController`, row 1361, are all `^AA...` except `K2_ClearFocus`, `K2_SetFocalPoint`, `K2_SetFocus`,
  `OnUsingBlackBoard`; `AssetRegistryHelpers` row 2295 and `AssetRegistry` row 2296 likewise; READ). The probe uses
  the plain names (`GetMoveStatus`, `GetPathFollowingComponent`, `BrainComponent`, `GetAssetRegistry`,
  `GetAssetsByClass`, `GetObjectsOfClass`) and relies on the engine rewriting them in script text (READ
  FIRST-PRINCIPLES.md 272: "a script can use the plain names"). Whether each one resolves is recorded as its
  `typeof` first, so a name that does not resolve is a recorded answer, not a guess.
- **Two names are from my knowledge of the script plugin, not from a project file:**
  `UJavascriptLibrary.GetObjectsOfClass` (census) and `UJavascriptLibrary.GetSuperClasses` (super chain). INFERRED
  that they exist. Each is called only if its kind is `function`; otherwise the reply says why. The super chain does
  not depend on it: the movement component is tested with `Cast` against seven engine movement classes, which needs
  only the class objects (the bundle uses `X.Cast` throughout).
- **Strings that must reach the engine unchanged** (the class name `World` for the registry query and the Defusal
  class path) are spelled in character codes, because the engine rewrites string literals too (READ FP 272; the
  runner does the same for the logs folder, run-hands-off-session.ps1 315-316).
- **Default objects:** only fields are read on the Defusal default object. No function is called on it
  (`GetMinPlayers()` on a default object could reach a world that does not exist; INFERRED risk, avoided).
  `GetMinPlayers()` is called on the live range mode, where the game's own script calls it (READ bundle 50054).
- **The registry:** `UAssetRegistryHelpers.GetAssetRegistry().GetAssetsByClass(World, false)`. The game's script
  never calls the registry (READ, 0 matches), so whether the script layer binds it is unknown; if not, the reply
  says which step failed (`no asset registry helper class in script`, `the helper class has no registry getter`,
  `no registry object`, `no class query on the registry object`, `no asset list in the answer`).
- **Caps:** 12 pawns, 30 members per object, 60 asset names, 20 census names, 4 s for the whole reading (later
  sections say `skipped: time cap`), replies under 38,000 characters.
- **The draft** `...\scratchpad\match-research\other-body-facts.js` was read and not used as is: camel-case labels
  (`controllerClass`, `aiControllerClass`: the engine may rewrite them), no range check, no time cap, no
  per-section cost, `LibSubsystem.GetWorldSubsystem(pc, X.StaticClass)` untested in any probe, and the `pc.PlayerState`
  read outside a guard. Its questions are all asked again here, each in its own guarded cell.

## 2. The move switch (`dummy-move-switch.js`)

**The bytecode, READ** (`logs/dummy-death-blueprint-v43a.txt`, `ExecuteUbergraph_BP_ShootingRange_BotSpawn`, 8,355
bytes, disassembled in scratch with `kdis.py`; opcode meanings are UE 4.27's, INFERRED from the engine, and every
window decoded cleanly to its jumps and end):

| Entry | Bytes | What it does |
|---|---|---|
| `SetShouldMove` | 36 | one parameter, stored on the graph's frame, enter at 0x206c, jump 0xa2c |
| 0xa2c | | `FlushNetDormancy`; flag at the spawner's member (dd00) := parameter; jump 0xa0a: `MarkPropertyDirtyFromRepIndex(self, 15, name)`; jump 0x936: a call by name, no argument (INFERRED `OnRep_bMoveBots`, the waypoint material, whose own bytecode sets `MI_Tutorial_Waypoint_Active` or `MI_Glass_Vehicle`) |
| 0x944 | | if the flag: `Length(array member ba00)`; 0 ends here (0x9af); else 0x329 |
| 0x329-0x44a | | element [index] of that array -> `^AAuIZvstPfBJ5xGz1DGmy7CxR(self, the dummy, vector 0, element, 5.0, false)`; binds `OnSuccess_9DB8...` and `OnFail_9DB8...` to its two delegates. The arguments are those of the engine's AI Move To proxy (world context, pawn, destination, target actor, acceptance radius, stop on overlap): INFERRED from the shape; the function is the first child of `AIBlueprintHelperLibrary` (native-objects row 3444, READ) |
| 0x44b | | strafe setting on an object the dummy's controller returns (INFERRED its path following); true or false by the strafe flag |
| flag cleared | | 0x9be: if the controller is valid, a call by name with no argument on it (INFERRED `StopMovement`). Nothing walks the dummy back |
| `OnSuccess` | | 0x2071: stores its result, calls a function by name (INFERRED `ReachedTarget`): 0x1f74 index := (index+1) mod length, then 0x32e: the next move. It does not test the flag |
| `OnFail` | | 0xe48: stores its result. Nothing else: a failed move ends the walk |
| `SetShouldStrafe` | 36 | **separate**: one parameter, enter 0x209b, jump 0xb7f: its own flag (d9e0), then 0xb5d dirty-mark and the strafe setting |
| `ButtonEnableMovement` OnActivate | 18 | enter 0x2091, jump 0xba1: if guard `^AAYNyxJi0oiPATHJ7-JpS4XnT` (the same guard `SpawnBot` and `OnRep_TargetDummy` use; INFERRED `HasAuthority`): call by name with NOT(flag): a toggle |
| `ButtonEnableStrafe` OnActivate | 18 | enter 0x2096, jump 0x1b4d: the same for the strafe flag |

**The caller in the original:** a component of the spawner, `ButtonEnableMovement`, toggles the flag (READ above).
The game's script never calls `SetShouldMove` (READ, 0 matches in the bundle). Whether that button is present in
this range is unknown: the spawner's `ButtonEnableDeath` member is null (MEASURED `logs/dummy-death-contract-v43a.txt`);
the probe reads `ButtonEnableMovement` and `ButtonEnableStrafe`. **Stand-in, named:** the caller (a test script, not
the button). Nothing else is stood in for.

**What it records:** flag before and after, the array members with their lengths (the patrol list's name is not in
the dump), the dummy's controller and `GetMoveStatus`, then position, speed and move status every 200 ms for 10 s
(51 rows). `stop` puts the flag back with the spawner's own function to the value it had (normally false) and
records 3 s more, so that `collect` says whether it stops (predicted from the bytecode), keeps moving or returns.
One start per range entry; if the flag was already set it makes no call and puts nothing back.

## 3. The other body under the game's AI controller (`other-body-ai-move.js`)

E1 of DRIVING-BODIES.md section 2, with the second reading's limits: movement only (an AI-owned player body's
weapon and ability states assert, READ bundle 76182-76184, 14199-14209, 196682-196686), the move request's return
code kept and a refused request not waited on.

- **Preconditions (all read before any change; any failing one answers `skipped` with the reason):** the original
  range; not tried before in this entry; exactly one of the player's bodies is not the one the player is in, and it
  is alive, uncontrolled, holds no input, is on the player's team and is not a dummy; the dummy's controller is an
  `AAIController` (Cast); that controller has callable `Possess`, `UnPossess`, `MoveToLocation`, `StopMovement`,
  `GetMoveStatus`, `K2_DestroyActor`; `LibSpectreGameplay.SpawnActorFromClass` is callable; the game's navigation
  gives a path from the body toward the dummy of at least 150 cm (goal: 300 cm along it).
- **Steps:** spawn one controller of the dummy's controller class at the body (**stand-in, named**: a project call
  to an original function; the original made bot controllers through the game mode's own function, the one the
  spawner calls at 0xd21/0xe06, which also spawns a body); stop its logic; `Possess`; stop logic again; check the
  player is still in the same body; `MoveToLocation(goal, 50, true, true, true, false, null, true)`; record every
  100 ms for 3 s; let go by itself.
- **Letting go:** `StopMovement`, `UnPossess`, `K2_DestroyActor` on the controller it made; its player state too if
  the engine left it. Then the body is compared with before. The owner is put back with `SetOwner` if it differs;
  `Pawn.PlayerState` with a plain write of its earlier value if it differs (**stand-in, named**). Team and owning
  player state are compared and recorded only. The session's two `swap` stages afterwards are the check that the
  game's swap into that body still works.
- **Risks (INFERRED, each to be read in the run's files):** a bot controller brings a player state of its own, so
  the game state's player array grows by one while it lives, and destroying the controller makes the engine call
  the game mode's logout for it (engine behaviour, not read in this image); possession may set the body's
  `PlayerState` to the bot's and change its owner (put back); weapon or ability states may assert while the AI
  holds the body (console, written down); the native possession code may not expect an AI controller on a
  `ASpectrePlayerPawn` and could end the game: the crash dump is read before anything is said about why.

## 4. Tests

`node --test` on each: 12, 13 and 13 tests pass (run 2026-11-30 on this machine). Mutation check
(`...\scratchpad\block-1130\mutate.cjs`, result `mutate-result.txt`): each break is one textual change to a scratch
copy, run through the test's ENV variable (`MATCH_RANGE_FACTS`, `DUMMY_MOVE_SWITCH`, `OTHER_BODY_AI_MOVE`); controls
PASS; **9 of 9, 9 of 9 and 10 of 10 breaks caught**. One break was not caught at first (the probe's asset list
without its cap); the test was tightened and it is caught now.

## 5. The session and the runner

`rangefacts-runs.json`: one range entry on the build as it stands: `gate`, the reading, the move switch (start, 11
s, collect, stop, 4 s, collect), the other-body candidate (try, 4 s, report, release), `swap`, `swap`, the last
reading, `leave`. The terms there say what each file must contain to be read at all, what each outcome means for
the roadmap's stages 1, 2 and 7, and the safety terms. **No runner change is needed:** `script:`, `gate`, `swap` and
`leave` exist as they are (READ run-hands-off-session.ps1 299-321, 1448-1452, 1570-1589, 1919-1960); the stage
list was checked against the runner's own path and word patterns (308-309). A scratch copy of the runner parses
with 0 errors (hash equal to the live file). No patch, so the dry-run harness was not run; it does accept a path
(`param([string]$Runner ...)`, tools/tests/runner-stage-dry-run.ps1 10).

## Open issues (all of them)

1. Nothing here has run in the game. Every name resolution, every return shape (`GetObjectsOfClass` and the
   registry's out lists, `MoveToLocation`'s enum) is recorded by the run, not known.
2. `GetObjectsOfClass` and `GetSuperClasses` on the script library are INFERRED to exist; if not, the census says
   so and U3's range answer falls back to the dummy controller's members.
3. The patrol list's member name is unknown; the probe and the candidate list every array member with its length.
4. The meaning of three called-by-name functions in the spawner (INFERRED `OnRep_bMoveBots`, `StopMovement`,
   `ReachedTarget`) and of the guard (INFERRED `HasAuthority`) rests on their position and arguments, not on names.
5. E1 adds a player state for 3 s and calls the game mode's logout path when it destroys the controller (INFERRED
   engine behaviour); the effect on the range's scoreboard or HUD is not read.
6. The second `swap` stage overwrites the first's recording (READ runner 1450: same file name); only the
   transcript lines show the first.
7. The inactive body after `gate` stands behind the puck gate; if the navigation from it to the dummy is partial,
   the candidate accepts it (recorded as `partial`), and the goal may be short of 300 cm.
8. A dummy that walks (move switch) changes where it stands for the swaps and the last reading; the terms read
   positions from the run's own files, not from earlier runs.

## Second reading (2026-11-30, file-only; nothing launched, no existing file changed)

Verdict: the three range scripts may run as rangefacts1. No fault found in them, so they are unchanged. The session
needs no runner patch. Its terms are corrected in `tools/pending/block-1130/runs.json`, which outranks
`rangefacts-runs.json`.

Names, re-derived:
- READ `logs/dummy-death-blueprint-v43a.txt`: SetShouldMove is 36 bytes. It copies one parameter and enters the graph at 0x206c.
  The scratch disassembler (`kdis.py`, rerun on 0x936-0xa9a) shows FlushNetDormancy, then the flag is set from the parameter,
  then a jump to MarkPropertyDirty at 0xa0a, then 0x936. One bool parameter is right.
- INFERRED, and not readable in any dump: `bMoveBots`, `bShouldStrafe` and `Spawner` come from their OnRep functions, and
  `ButtonEnableMovement`/`Strafe` from the BndEvt names. `bHasSpawned` and `bAllowBotDeath` appear in no file I read; they are
  probe-only guarded cells. If a name is wrong, the move switch answers `skipped` (it checks typeof).
- Correction to section 2 (and to M3): with the flag off, the graph calls by name on the spawner member `inst ...df80` at
  0x9e5. SetShouldStrafe changes an object that this same member returns at 0xa6a. So whether that member is the dummy or its
  controller is not read. "StopMovement on the controller" stays INFERRED. M3 in runs.json now says so.
- READ: the bundle reads enums as numbers (`GetLocalRole() === 3`). So the candidate's `typeof move.value === 'number'` test
  fits how the layer returns values. The 0/1/2 meanings stay INFERRED.
- READ: `===` on pawns is relied on by sprint-facts.js (`pc.K2_GetPawn()===pawn`), which ran in sprint1. If it failed here,
  the other-body candidate would skip, or release at once. It would never act on the wrong body.
- Engine API, INFERRED (UE 4.27, not in the dumps): Possess, UnPossess, MoveToLocation (8 arguments in the order used),
  StopMovement, GetMoveStatus and BrainComponent.StopLogic. Every one is checked as a function before use.

Safety, walked through:
- The probe only reads, apart from UClass.Load of the Defusal class (it loads assets and writes nothing) and the two queries.
- The move switch calls SetShouldMove only with `true` at start and with the value from before at stop. If a stage
  never comes, the recorders end by themselves (10 s, 3 s, hard cap 30 s). The flag then stays set until `leave` destroys
  the world. Leaving runs through LeaveMatch on the controller, which nothing here touches.
- The other-body candidate refuses in these cases: the player's body (by `!== human` and an exactly-one-other check), the dummy
  (by identity and by name), and a second try. Every precondition is read before the spawn. If a step after the spawn fails,
  it releases at once. If its own unpossess never runs, the controller's destroy still unpossesses (engine
  AController::Destroyed, INFERRED).
- Remaining risk, INFERRED and not fixable from files: a controller with a player state brings a JS player state into the
  game state for about 3 s, and destroying it runs the native game mode's Logout. The bundle has no script Logout handler
  (0 matches). L1 and the new note in E2 record whether anything stays. Neither path touches LeaveMatch.
- The four `M` files in git status: they are block-1129's applied `v65-actor-state-machines-setup.patch` (`git apply -R
  --check` passes; the four files are exactly that patch's). The build therefore runs 35 steps now (MEASURED asmsetup2
  00:05:36). The terms now take 34 or 35 from git status before the block.

Tests rerun: test-match-range-facts 12/12, test-dummy-move-switch 13/13, test-other-body-ai-move 13/13. The scripts were not
changed, so no new test was needed for them.
- Later the same night (00:17): git status no longer shows the four files. A commit 8c6ed57 has landed, and `git apply --check` of the v65 patch passes forwards, so the patch is not applied now. Unless that changes before the block, the build is expected to run 34 steps. The runner patch's `git apply --check` still passes after that commit.
