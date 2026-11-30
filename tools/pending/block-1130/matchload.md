# block-1130: 'matchload1', a match map with the original Defusal mode and no server (file-only, 2026-11-29)

Nothing was launched to write this. Block-1129 was running on the machine; no existing file was changed.
Tags: **READ** (file and line), **MEASURED** (a number or line in a named log), **INFERRED**.

## What was made (all new files)

| File | What |
|---|---|
| `mod/probe/match-load.js` | the probe: words `facts`, `travel`, `travel-<Map>_P`, `travel-guess`, `state`, `watch`, `report`, `collect`, `collect-<n>`, `stop` |
| `tools/test-match-load.cjs` | 19 offline tests, `node --test tools/test-match-load.cjs`: 19 pass. 14 deliberate breaks of the probe (scratch `mutate.cjs`) were each caught |
| `tools/pending/block-1130/runner-match-experiment.patch` | the runner change, `-MatchExperiment` (git diff, LF, against the current runner, md5 409bb45a...) |
| `tools/tests/match-experiment-dry-run.ps1` | offline dry run of the new runner path on stand-ins, `-Runner <path>` |
| `tools/pending/block-1130/matchload-runs.json` | the two sessions with their terms: `matchload1` and `postcheck1` (and `matchload1g`, a variant not in the block) |

Checks on the patched scratch copy (`%TEMP%\claude\...\scratchpad\block-1130\b\tools\run-hands-off-session.ps1`, identical to the working tree runner after `git apply`):
- `[System.Management.Automation.Language.Parser]::ParseFile`: 0 errors.
- `tools/tests/runner-stage-dry-run.ps1 -Runner <copy>` (the harness takes a path, READ its `param`): `dry run finished: 0 problem(s)`, exit 0.
- `tools/tests/match-experiment-dry-run.ps1 -Runner <copy>`: `match dry run finished: 0 problem(s)` (whole path, travel refused, menu coming back, game ending during the load, never ready, watch not started, no pictures, and that the match branch holds no bridge command).
- `git -c core.autocrlf=false apply --check` on the working tree: passes. Apply it only after block-1129 has finished.

## How a session starts today, and what the match path changes (READ)

- Runner: launcher, `Wait-Log 'Project mod loaded'`, the welcome button through its own handler, `Wait-Log 'Main menu ready'`, `FrameProbe 'menu'`, the lobby line, `-MenuStages` scripts (run-hands-off-session.ps1 1358-1378). Then `Start-Practice` (1326-1355: `mod/probe/start-practice.js`, or the fallback practice request file), the wait for `practice range loaded` while `-LoadStages` are retried (1383-1397), then the stage loop (1402-1981) and the `finally` that closes the game with `stop-client.ps1` and puts back the saved settings (1987-2026).
- `-MatchExperiment` keeps everything up to and including the menu stages and the whole `finally`. It wraps the Practice request, the range wait and the stage loop in `if ($MatchExperiment) { Invoke-MatchExperiment } else { ... }` (not re-indented, to keep the patch small). `-DirectRange` is refused with it; `-Stages` and `-LoadStages` are emptied.
- `Invoke-MatchExperiment` sends only scripts (`Invoke-GameScript`, the same mailbox `:script` as every probe) and `screen-shot.js`. No `Send-BridgeCommand`, no `Start-Practice`, no `LeaveMatch` (checked by the dry run on the function text).
- Practice protocol: `Read-PracticeRequest` throws for any map but `ShootingRange_P` (local-practice-protocol.ps1 34). The match path never writes a request, so the protocol is never asked. The launcher sits in its menu loop: it rewrites its own session file every 0.5 s and reads for a request; it checks only that the game is alive (start-merged.ps1 172-181). It sends nothing to the game there.
- Bridge: the world is found only by the name `ShootingRange_P` (LocalRangeBridge.cpp 321); off the range the lookup cache is never valid (275-279), so every `:script` command rescans all objects (296-300); `LocalRangeWorld/Controller/Pawn` are exposed only when that world was found (646-648). The `:script` path itself needs only the script contexts (`JavascriptContext_` objects, 318), so scripts still run on a match map (INFERRED from the code; the menu already works this way, MEASURED every session). The simulation's ready bit is set only by `:offline` with the range world (612-628). The bridge's travel URL is fixed (827-831) and the lifecycle waits for `ShootingRangeController` (857); neither is used.
- The travel function: the bridge finds `ClientTravelInternal` by that plain name (311) and calls it on the menu controller with a 40-byte block: FString URL, byte 16 = 0 (TRAVEL_Absolute), non-seamless (832-835). The reflected name is plain (logs/range-objects.tsv 7669: `ClientTravelInternal`, not a `^AA...` name), so the script can call `pc.ClientTravelInternal(url, 0, false, guid)`. Whether the JS binding takes the FGuid argument as given is unmeasured: the probe passes `new FGuid()` when that constructor exists, else a plain `{A,B,C,D}` object, and records any throw in `travel.error`.
- A script realm does not outlive a level change (READ runner header 78-79, measured in run listen1; start-merged.ps1 "Travel creates a fresh JS realm"). So `facts` and `travel` run in the menu's realm, `state`, `watch`, `collect`, `stop` in the map's realm; each has its own `global.matchLoad`. `state` answers `knows-travel` 0 in a fresh realm: when the menu comes back with 0 twice, the runner ends the wait (the travel failed).
- Pictures: `mod/probe/screen-shot.js` depends on range names only in its `load-` word (it waits for `ShootingRange_P`); `shot`, `series-...` and `state` use `GWorld` and the current controller (READ). So pictures are taken off the range with `series-6-25000-match`.

## The probe's choices (READ unless marked)

- Map path: only from the asset registry in `travel` (`UAssetRegistryHelpers.GetAssetRegistry().GetAssetsByClass('World')`, then `GetAssetsByPath('/Game/Maps', recursive)` if the first gives nothing). Whether the script layer binds these is unknown: the bundle never calls them (grep: 0) and their reflected function names are obfuscated (`AssetRegistryHelpers` children are `^AA...` in logs/range-objects.tsv 19338-19350); the engine rewrites plain names in script text to those (FIRST-PRINCIPLES.md 272), so the plain call may work. An error here is the finding. Preference: Greenbelt_P (the backend's `defaultMap`, READ MtnConfigServiceRpc...json), then Junction_P, Metro_P, Commons_P, Canal_P. `range-listed` is a control: the range must be in a working list.
- `travel-guess` (not used in matchload1): `/Game/Maps/Production/Greenbelt/Greenbelt_P`, GUESSED from the two READ paths `/Game/Maps/Production/ShootingRange/ShootingRange_P` and `/Game/Maps/Production/Tutorial/Tutorial_P` (DefaultEngine.ini 433-434). The reply says `guessed: ...`.
- `?game=/Game/Gameplay/GameModes/BP_DefusalGameMode.BP_DefusalGameMode_C`: the `GlobalDefaultGameMode` (DefaultEngine.ini 429); the `Defusal` alias lacks `_C` (432).
- Class defaults: `UClass.Load` of that path and `GetDefaultObject()`, as hit-facts.js 72 does (MEASURED to work for a Blueprint effect, logs/feel-ver59-hit-facts.json). Fields only: no function is called on the default object (a native getter there has no world; the colleague's range probe `mod/probe/match-range-facts.js` makes the same choice). This loads the class if not loaded; it sets nothing. The registry calls leave the out parameter out of the argument list, as the game's own `GetAllActorsOfClass(this, cls).OutActors` does (bundle 7568), and read `OutAssetData` from the answer.
- Rows read `GetMinPlayers()` live as well as the `MinPlayers` field, as the roadmap's second reading asks (the gate calls `GetMinPlayers()`, bundle 50054; the range passed the gate with one human, MEASURED logs/feel-ver60-server-arm.json).
- Bomb sites by the class `JS_BombTargetZone` looked up as a global (the way actor-machine-watch.js 114 finds script classes), scanned every 10 s; the carrier by `IsCarryingBomb()` on each avatar state (bundle 49099, 80665, 81011); planted by the mode's `hasBombBeenPlanted()` (49230).
- Paths and type names inside the probe are spelled in pieces (`'BP_Defusal|Game|Mode'`), joined at run time, so no rewrite can touch them; labels are hyphenated.

## Stand-ins

None in the game. The probe calls the game's own travel function and reads; the runner's new path is test tooling. `matchload1g`'s guessed map path is a guess, labelled as such, and is not in the block.

## Open issues (all unmeasured)

1. Whether the JS binding reaches the asset registry at all. If not, matchload1 ends after the facts with the travel refused (about 1.5 minutes), and the map path needs another route: `matchload1g` (guessed path) or a picture of the custom-lobby screen (MWS section 5).
2. Whether `ClientTravelInternal` called from script travels like the bridge's native call (same function; the bridge's call is MEASURED, the script call is not).
3. Whether a non-seamless travel to a match map from the menu, with the local backend's party still in the menu, is accepted by the game instance and its Pragma subsystems. The range travel is the same call and works (MEASURED every session); a match map may trip match-only services.
4. If more than one script context has `GWorld`, a `travel` sent to all contexts would be called once per context. The `Aux` convention suggests one, never counted.
5. How long a match map takes to load, and whether the polls during the load (each blocks up to 6 s, then 5 s pause) slow it. The bridge rescans every object on each poll off the range; its cost there is unmeasured.
6. Whether the watcher's 1 s timer keeps its pace in the match world, and the cost of one row (each row records `cost-ms`).
7. The runner's master-volume call is repeated after the load; whether the volume survives the travel without it is unmeasured.
8. `postcheck1`'s expected setup step count depends on block-1129's decision about `tools/pending/v65-actor-state-machines-setup.patch` (34 without it, MEASURED tonight in sprint1 and killfacts1; 35 with it, per asmsetup2's own terms). Write which is expected from `git status` before the run.
9. The patch's main branch is not re-indented: the range path sits inside `else { ... }` with its old indentation. Cosmetic only; the parser and both dry runs accept it.

## Second reading (2026-11-30, file-only; nothing launched, no existing file changed)

Verdict: the probe is sound and unchanged. I revised the runner patch (`runner-match-experiment.patch` now holds the second
reader's version; the colleague's version is kept in the scratch folder). `tools/pending/block-1130/runs.json` outranks
`matchload-runs.json`. matchload1 needs the patch. rangefacts1 and postcheck1 do not.

Re-derived:
- Travel: READ `LocalRangeBridge.cpp` 309-311 and 827-835. The bridge finds `ClientTravelInternal` by its plain name on
  `BP_SpectrePlayerControllerForMenu_C_`. Its parameter block is 36 bytes: the URL as FString at 0, the travel type byte at 16
  (0 = TRAVEL_Absolute), bSeamless at 17 (0), and the FGuid at 20. That fits (URL, TravelType, bSeamless, MapPackageGuid),
  which is what the probe passes (`url,0,false,guid`). The bundle never calls ClientTravel or OpenLevel (0 matches). That the
  script call acts like the native one is INFERRED (a Client RPC on a local controller in net mode 0).
- `MainMenu` is the level name the project's own scripts test for (`restore-local-offline-ui.js` 5). GameDefaultMap is
  /Game/Maps/FrontEnd/MainMenu and TransitionMap is None (DefaultEngine.ini 420, 427). So a failed travel can only come back
  as `MainMenu`, and `ready` cannot be faked by an entry map.
- What is sent: in the menu and in the match world, only `script` commands through `tools/run-local-script.ps1`. FrameProbe
  and Set-Silence are scripts too. No range, menu, rangebatch or other bridge command is sent. The launcher sits in its
  practice-request loop (`start-merged.ps1` 172-180) and sends nothing. The "What it is" term used to say "no bridge command of
  any kind"; it is corrected, and S0 now names the bridge log's Script context lines.
- Ending: every path leaves Invoke-MatchExperiment by `return` or by falling through. The runner's own `finally` then runs
  stop-client, the saved-settings restore and the window-guard line. The runner's md5 is still 409bb45a....

Faults fixed, each with a test in `tools/tests/match-experiment-dry-run.ps1` (cases I to L, new):
1. The watch's rows exist only in the match world's script realm. If the game's own code left the map during the 150 s
   (Aborted, then a return to the menu), the rows were lost and the session could not even say when.
   - The patch now sends a quiet `state` every 10th second while a started watch runs. An answer without an active watch is
     saved as `match-watch-gone`, printed, and the pages are asked at once.
   - Tests: case I (the world goes), J (it stays: no false alarm), K (no watch: no looks). Against the colleague's patch,
     I fails (4 checks).
2. The runner puts back changed files in Saved\Config\WindowsClient and Saved\SaveGames, but a file written anew there was
   never named. A match map is the first place where that is plausible.
   - Under -MatchExperiment only, the patch now lists both folders at the start. At the end it prints either `saved settings:
     no new file ...` or `NEW FILES ...` (left in place, for the owner).
   - Test: case L, which uses a fake LOCALAPPDATA and checks with the parser that both listings sit under `if ($MatchExperiment)`
     and that the report is in the finally block. Against the colleague's patch, L fails (4 checks).
   - The first form used `if/else` and tripped case H, which looks for the first `if ($MatchExperiment)` with an else. It was
     rewritten without an else.

Checks of the revised patch:
- `git apply --check` passes on the working tree; LF only; it removes 1 line (the param line it extends) and adds 104.
- A scratch copy with it applied parses with 0 errors and is byte-identical to the revised scratch copy.
- `match-experiment-dry-run.ps1 -Runner <copy>`: 0 problems.
- `runner-stage-dry-run.ps1 -Runner <copy>`: 0 problems, and its 146 output lines are identical to the same harness run against
  the unpatched runner. Ordinary sessions behave the same.

Still unverified (also in runs.json):
- Whether the script layer binds the asset registry. If it does not, the travel is refused, which is a finding.
- Whether a script ClientTravelInternal behaves like the bridge's native call.
- Whether the Pragma menu state lets a match map load.
- The load time, and the cost of the bridge's full object scan per `script` on a match map.
- Whether `JS_BombTargetZone` is a global.
- What the native game mode does on a world with one player.
- O2's 95 to 125 s abort window is INFERRED.
