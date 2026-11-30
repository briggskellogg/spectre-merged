# block-1130c: a way to load a match map that script can reach (file-only, 2026-11-30)

Nothing was launched. Sources: the bundle (`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`,
line numbers), `logs/native-objects.tsv`, `logs/native-symbols.tsv`, `logs/map-file-list.txt`, the two ini files under
`runtime/inspected-assets/Spectre/Config`, `runtime/client-image.bin` (offsets), `tools/LocalRangeBridge.cpp`, and
matchload1's files. Runs: `match-runs.json` here (matchload2, matchload3, matchload4, postcheck2).

## 1. The travels the script layer can reach

| Route | Reachable from script? | Evidence | How close to the game's own map change |
|---|---|---|---|
| `APlayerController::ClientTravelInternal` (the bridge's own call for the range, LocalRangeBridge.cpp 311, 827-835) | **No** | MEASURED `undefined` on the menu controller (logs/feel-matchload1-script-2-match-load-travel.json). Its flags `0x1820cc0` (logs/native-symbols.tsv 2925) have no BlueprintCallable bit (`0x04000000`), while functions scripts do use have it (e.g. `AddYawInput` `0x4020400`). That the script binding skips non-callable functions is INFERRED from this one pair, not read. | The same function the range travel uses (MEASURED every session, natively). |
| `ClientTravel` | No | Not a reflected function at all: only `ClientTravelInternal` is in logs/native-objects.tsv (row 7668). | - |
| `UGameplayStatics::OpenLevel` | **Probably yes (INFERRED)** | The script layer names the library `LibGameplay` (READ bundle 197091: `global.LibGameplay = UGameplayStatics`); `OpenLevel` is a reflected function of `GameplayStatics` (READ native-objects.tsv 20130, outer row 2586 `GameplayStatics`); other statics of the same class answer from script (MEASURED: GetCurrentLevelName, GetPlayerController in matchload1's facts). Its own kind is not measured: matchload2's `facts.routes.open-level-kind` reads it before the call. The bundle never calls it (0 matches). | Closest. With `bAbsolute` true it asks the engine for a TRAVEL_Absolute client travel of `<level>?<options>`, which is what `ClientTravelInternal` does for a non-seamless travel; only the controller's PreClientTravel notice is skipped (UE4 4.27 behaviour, INFERRED, not read in this image). |
| Console `open <map>?game=...` through `UKismetSystemLibrary.ExecuteConsoleCommand(GWorld, cmd, pc)` | **Yes for the call (MEASURED); the command INFERRED** | The call is MEASURED working in this shipping client (`mod/probe/screen-shot.js` 60 sends `shot showui`; e.g. logs/hands-off-aim1.txt `pictures: 210 moved`). The engine's `OPEN` command word is compiled in: UTF-16 `OPEN` at image 0x7b8bd38 (next to `-REPLAYPLAYLIST=` and `GAME=`), referenced by two inlined command compares at 0x5d237eb and 0x588ab4c; `TRAVEL` at 0x7b8bf58 next to `RECONNECT` and `DISCONNECT` (READ). | Same engine travel as OpenLevel ('open' is TRAVEL_Absolute; INFERRED). `travel` is a partial travel and is not used. |
| `ASpectrePlayerController::ServerTravelToMap` | No (INFERRED) | Server RPC, flags `0x220cc0` (native-symbols 3146), no BlueprintCallable bit, same kind as ClientTravelInternal; the menu controller is `ASpectrePlayerController_Menu` (whether a subclass of it is not read). Not tried. | A server-side travel; not the client's own path. |
| Game instance | No travel function | `GameInstance` reflects only events (`HandleTravelError`, `HandleNetworkError`, `ReceiveInit`, `ReceiveShutdown`, native-symbols 220ff.); `SpectreGameInstance` and `Pragma_GameInstance_ExtGameInstance` add none readable. | - |
| The menu's own flow when a match is found | Not a script travel | The menu's script only calls the native lobby subsystem: `lobbySubsystem.StartMatchmaking(...)` (bundle 110222, 113540), `CheckOngoingMatch`, `ReconnectToMatch` (106612-106620); no script handler travels (0 matches for ClientTravel, OpenLevel, ServerTravel, ConsoleCommand calls). The leave happens inside the native Pragma subsystems after the backend answers (INFERRED); the custom-match map list comes from the backend's mode config (`LobbyModeFilter.BuildOrderedMapDataListForTag`, 105624). | That is the game's real way; it needs the backend to hand over a server, which the local backend does not. |

## 2. Where the map path comes from

- **A file does name the paths**: `logs/map-file-list.txt` (a pak listing, 2026-11-01; how it was made is not
  recorded in the files searched) lists `Spectre\Content\Maps\Production\<Name>\<Name>_P.umap` for Greenbelt (271),
  Junction (564), Metro (716), Commons (471), Canal (113), and the range the same way (666), whose path is MEASURED to
  load. agent/MATCH-WITHOUT-SERVER.md line 32 says no readable file names them; that sentence missed this listing.
  It is still a listing of files, not an in-game read, so the probe labels the path **guessed** and says where from.
- `USpectreProjectSettings.LevelDescriptions` (bundle 71370-71375; DefaultGame.ini 506) maps only short names
  (`Greenbelt_P` shown as "Mill", `Junction_P` as "Skyway", Metro, Commons, Canal) to display names and loading images:
  no path.

Guesses, in the order to try, with the reason:
1. `/Game/Maps/Production/Greenbelt/Greenbelt_P` (long form): the pak listing's file; the backend's defaultMap.
2. the same path by the console route: in case OpenLevel is not bound or does not start a load.
3. `Greenbelt_P` (short form): if the long path made the engine travel and fail back to the menu; UE4 looks up a short
   map name in the mounted files itself (INFERRED; the shipping image keeps no log text that shows it).
Other maps (Junction_P, Metro_P, Commons_P, Canal_P) are accepted by the same words and are not in the series.

## 3. The probe and the runner (test tooling only; nothing the player's build loads changed)

- `mod/probe/match-load.js`: new words `travel-<level|console>-<long|short>-<Map>_P`, each refused unless in the main
  menu with the menu controller, no travel asked in this realm, one of the five maps, and the route's function a
  function here; ONE call; the reply records route, form, map, level, options or the console command, the call text,
  the source ('read: asset registry' or 'guessed: ...'), called, returned, error. `facts` now also reads
  `routes` (kinds only: open-level, console-command, client-travel-internal, pc console-command, pc client-travel).
  Old words unchanged. md5 551c73c2b3df09778cf4d951aea99b43.
- `tools/test-match-load.cjs`: tests 20-24 added; `node --test`: 24 of 24 pass.
- `tools/run-hands-off-session.ps1` (edited directly): `-MatchTravel` accepts the route words; in the load wait, six
  answers in a row from the menu realm that asked the travel (knows-travel 1) end the wait with 'match: the menu that
  asked the travel still answers ...: the engine did not take the travel' (a map load blocks the game thread, so that
  realm cannot answer once a load began: INFERRED). Parses with 0 errors; md5 f676cb94d6d8a5889b5684e662313a48.
- `tools/tests/match-experiment-dry-run.ps1`: cases M (the check accepts the route words, refuses others), M2 (a
  route word reaches the probe and is saved under its own name), N (six same-realm answers end the wait), N2 (timeouts
  break the run). Prints 'match dry run finished: 0 problem(s)'. `tools/tests/runner-stage-dry-run.ps1`: 146 lines,
  'dry run finished: 0 problem(s)' (unchanged).

## 4. Open issues

1. Whether `OpenLevel` is bound (matchload2's F0 answers it before the call).
2. Whether a travel started from the menu without the backend's match hand-over is accepted by the Pragma subsystems;
   matchload1's open issue 3 stands.
3. A failed load may leave the menu in place or reload it; both are told apart (O1a/O1b), but which one UE4 does for a
   missing package in this build is INFERRED.
4. The shipping client writes almost nothing to its console file (matchload1's had 1 line), so the engine's own reason
   for a failed travel will probably not be in the logs.
5. More than one script context with GWorld would make the call once per context (matchload1's open issue 4 stands).
6. Short-name lookup in a pak build is INFERRED only.
7. The working tree had other untracked files while this was written (`tools/run-hands-off-session.head.ps1`,
   `tools/pending/block-1130/run-matchload1.md`): not this task's; the runner had no uncommitted change before the edit.
