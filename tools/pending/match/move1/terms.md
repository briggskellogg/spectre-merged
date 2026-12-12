# Session matchmove1: terms (written before any run)

One unattended session on the staged test build v82 (`build-v82.md`), started only by `run-matchmove1.cmd` and only on the
owner's go-ahead; one go-ahead covers this one launch. The launch target stays v68. Nothing here has run.

## The question

On a real match map (Greenbelt_P, the Defusal mode, no server), once round 0 is in combat: do the fixed-tick frames run,
does the owner's pawn move with the forward key, does one shot fire, does the pawn keep its authority, and is the
first-person view drawn? Asked three times: before anything (the control), after the range's simulation start-up for the
match controller WITHOUT the range's role change, and WITH it. The role is then put back and read again.

## What is run (in this order)

1. The command's guards (all read only): a second start refused (the tag's transcript exists); no game process; the files
   it needs; 13 files by SHA-256 (the runner before the patch, the launcher, the script channel, the launcher's build
   selection, the two runner probes, the probe and the five steps, the reader); build v82 registered as made for this session
   (`runtime\native\build-v82.json` naming version 82, this DLL file and its SHA-256, and the DLL with that SHA-256; else it
   refuses, "build v82 is not registered"); the session patch not in already and fitting.
2. The settings copy (a new folder under `runtime\player-settings`, each copy compared by SHA-256), the lists before, the
   bridge log's length, the runner's and launcher's hashes. Then `git apply` of `session.patch` to the runner.
3. The runner: `-Tag matchmove1 -BuildVersion 82 -MatchExperiment -MatchTravel travel-level-long-Greenbelt_P -MatchStages
   <the list>`. No `-Force`, no `-Visible`, no `-Overwrite`, no `-DirectRange`. The runner's own match route: the menu,
   `mod/probe/match-load.js` 'facts' and the travel word (the game's own OpenLevel with the Defusal mode), the wait for the
   new world (a 'state' every 5 s, at most 180 s). Then, in place of the watch, the stage list of `tools/read-matchmove1.py`
   (STAGES, 48 stages):
   - `match-admission.js:admit`: `MinPlayers` 6 -> 1 (the only write; copied from the other agent's
     `mod/candidate/match-start-gate.js` on branch codex/control-foundation, commit 51373f9, its line 45, with its guards);
   - `until match-move.js:round4:170`: the probe asked every 2 s until round 0 is in combat (round state 4), at most 170 s;
   - pass a (control): `read-a1`, 1 s, `read-a2`, `side-a1`, picture, `press-a` (forward held 1 s), its result, picture,
     `fire-a` (one shot), its result, picture;
   - the start-up: bridge `recoverylocal`, `match-input-focus.js`, `match-native-local.js`, `match-input-preferences.js`,
     bridge `localpresentation`, bridge `restoreweapons` (the range's order: tools/range-setup-manifest.ps1 lines 23-35,
     without the range-only steps);
   - pass b: the same reads and presses, then `side-b1`, 10 s, `side-b2` (every bot's place twice, 10 s apart);
   - `match-role.js:set` (controller and both bodies Role 2, as configure-native-local.js lines 21-23), pass c, then
     `match-role.js:undo` (the recorded roles back), `read-d1`, 1 s, `read-d2`, `side-d1`.
   A reply with `"late":true` (the round no longer round 0's combat, or under 15 s of it left) ends the list.
4. The runner closes the test game as every session does; the bridge cannot travel back to the menu in this session.
5. The command takes the patch out, compares the runner and launcher with their hashes from before, the settings lists,
   `mod\candidate`, copies the bridge log written during the run to `logs\range-bridge-matchmove1.txt`, and runs the reader.

## Pass

The session is complete when: build v82 loaded (the transcript asks v82, the launcher selected v82, the bridge wrote
`Match world accepted=Greenbelt_P`), the map loaded (the new world answered ready on Greenbelt_P), the admission was made,
round 0's combat began, the list ran to its end, and every read, press, shot, step and role change was carried out and
read (each reply file present; each press and shot ran to its duration with its two inputs). The reader prints
`ANSWER complete` and exits 0 only then, with no line marked `!!`.

The outcome is in letters (Y, N, or ? when not read), per pass: `frames` (the fixed frame read twice about 1 s apart, the
second higher and not -1), `moved` (at least 50 cm on the ground in the one-second press), `fired` (the clip lower after
the shot), `authority` (the pawn and both bodies `HasAuthority()`), `view` (the first-person mesh `Mesh1P.IsVisible()`, the
component's own visibility flag; its `bHiddenInGame` is printed beside it, and the pictures are for a person).
A: the control; B: without the role change; C: with it. The letters are the measurement; no letter decides the pass. A
letter is Y or N only from values that were read: a value missing or answered 'error', a clip that is not a number (no
weapon with a clip in hand), or fewer than two bodies read for `authority`, gives `?`, and the reader marks that line: the
session is then not complete (a read not read).

What a pass shows: what these reads saw in one round of one map on one build. What it does not show: that movement or
firing feel right, that anything works in a later round, on another map, with three bodies, or with the bomb; that the
bots act as a match's should; anything about the shipped game with a server.

False failures: the round ends or the owner's pawn dies before the list ends (the bots are live; nothing holds them);
the press refused because the view turned in its first 450 ms (the probe's stillness guard); the travel or the load taking
longer than 180 s; a bridge word refused by its own guard (that is a reading, not a failure: the reader prints the line);
the weapon in hand without a clip (the `fired` letter is then `?` and marked). The time is not expected to run out: the
list takes about 80 s after round state 4 (estimated from about 0.8 s per script stage in store1 plus the stages' own
waits), and the other agent's run codexmatch1203k read 119.3 s of combat left when it first saw state 4 (MEASURED,
`logs/feel-codexmatch1203k-script-5..8-match-load-collect-*.json`), so the 15 s guard leaves about 25 s spare.

## Every change the session makes

In the game (all in memory, gone when the client closes): the travel to Greenbelt_P (the game's own OpenLevel);
`MinPlayers` 6 -> 1 on the Defusal game mode (cannot be undone usefully: the match starts); the bridge's `recoverylocal`
(the controller's state-machine table swapped to the bridge's copies, local authority on every state machine with it,
the bots' included; manager +0x2e3 = 1; the tick enabled; and the `:recovery` view update, controller +0x980 = pawn);
`localpresentation` (the presentation groups' two flags, and the range's aim step-start routine for the bodies,
`configureAimPresentation`, LocalAimPresentation.h 219) and `restoreweapons` (weapon registration, the screen-effect,
projectile-context and puck-display set-up, on this world); the input mode, viewport focus, pawn input and cursor flag
(match-input-focus); the movement-state flag +0x108 on each body, the controller's view-target reason and view target
(match-native-local); the controller's `ServerSetInputPreferences` in the script realm and its input preferences, READ from
the saved settings, nothing saved (match-input-preferences); the forward axis held 1 s and one shot, three times each;
nine pictures; the Role of the controller and both bodies set to 2 and put back.

On disk: the runner's logs and replies under `logs/`; the pictures (the engine writes them, on the picture probe's console
command, to its own `Saved\Screenshots` folder, as in every session with pictures; the runner moves this run's pictures to
`logs/shot-matchmove1-nnn.png` and leaves older ones there untouched); the bridge's own files (`logs/range-bridge.log`,
`runtime/native-recovery-result.json`, `runtime/range-player.json`, the mailbox; and, rewritten by each of the three
bridge words as by every non-script bridge command, `logs/range-objects.tsv` and `logs/range-properties.tsv`: the
object dump of `scan(true)`, LocalRangeBridge.cpp 332 in v82); the settings copy under
`runtime/player-settings`. The runner patch is in the runner only while the runner runs.

Not written by anything the session sends, the pictures above apart: the owner's key bindings or saved settings,
`Engine.ini`, any other file in the game's saved folder (`Saved\Config\WindowsClient`, `Saved\SaveGames`). The game itself
may still rewrite its own files; the runner copies them before and puts back any that
changed, and the command compares the lists. Earlier match runs that showed `Engine.ini` changed (the other agent's
codexmatch1204c to 1204v, builds v72-v79, 17 runs) all ran that branch's view step with pictures; runs without it did not
(codexmatch1203k/n/q, 1204a/b, combat1205*), and range sessions with pictures (store1 on v81, 7 pictures) left the settings
unchanged. This session runs no view step of that branch. The cause is not established: if `Engine.ini` changes again the
reader prints it (the runner restores it).

## The local backend

The game's own awards and match history are written by `AwardPlayersForRoundParticipation` (shipping bundle 51007-51019:
GrantXp, GrantBpXp, GrantFans) called only from `K2_OnHandleMatchHasEnded` (50127-50134), and `reportMatchHistory` (51020)
called only from `K2_ReportFinalMatchHistory` (50143-50145): at the end of a match, not of a round (READ). The session ends
in round 0's combat and stops itself 15 s before the round's end, so neither is reached (INFERRED). What GrantXp would do in
the local backend if reached is not known. Nothing else that writes to the backend is called by the session's scripts.
