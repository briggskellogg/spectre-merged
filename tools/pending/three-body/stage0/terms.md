# Three bodies, stage 0: the reading run. Terms.

Written 2026-12-09, revised the same day after two reviews and again after three independent checks (probes, command, reader). Nothing in this file has been run in the game. It states what one session must show, where each reading lands, what the session writes and where, and how to see that it changed nothing of the owner's.

Marks: READ (a file and line), MEASURED (a log or a file made by a test), INFERRED.

## What the session is

- **One** unattended session, tag `threebody0`, on the build the owner's shortcut runs (v68 today), with the two bodies the range has now. One start of the game; inside it the range is entered twice (the runner's own `leave` and `reenter` stages), so that the second throw is made the way earlier sessions made it.
- Started by `tools/pending/three-body/stage0/run-stage0.cmd`, only on the owner's go-ahead. One go-ahead covers this one launch. The command refuses to start if `logs/hands-off-threebody0.txt` exists (exit code 1, nothing written) and stops before the runner if a game process is running.
- **How it is started:** as a detached process with no time cap, for example `Start-Process -FilePath cmd.exe -ArgumentList '/c','"<live folder>\tools\pending\three-body\stage0\run-stage0.cmd"' -WindowStyle Minimized`. The command waits for no key. The runner has no overall deadline of its own (READ; its watchdog acts only when the runner dies), so nothing may put one on it: a time cap, a closed window or a killed process ends the runner before its end block, and **then the saved settings are not put back by the runner** (READ runner 2121 to 2157). In that case the watchdog closes the game and its launcher about 3 s after the runner is gone (READ runner 219 to 229); the transcript has no end line; the series log has no "series finished" line; the command's after-list is not made; and the fresh copy of the settings that the command makes first (below) is what there is to put back by hand.
- Expected length: about 6 minutes, normally 5.5 to 6.5 (INFERRED from MEASURED stage times in `logs/hands-off-swap5.txt`, `-killfeed2.txt`, `-listen1.txt`, plus this session's fixed waits: 82 s for the keys part). Worst case about 45 minutes (INFERRED from the runner's own waits: up to 16 min of start waits, 43 script stages of up to 30 s, the gate's 85 s, two leaves of 60 + 30 s, a re-entry of up to 180 s). The time a script stage takes is not measured.
- The runner is used as it is. No force switch, no full-screen override, no build number, no patch, no bridge build. Nothing the build loads is changed.
- New files, none of them loaded by the build: three probes `mod/probe/three-body-facts.js`, `three-body-look.js`, `three-body-keys.js`, sent with the runner's own `script:` stage; the command; the reader `tools/read-three-body-stage0.py`; the offline test `tools/test-three-body-stage0.cjs`.

## What the runner itself does beyond the stages (as in every session)

- **It mutes the game** for this process: a script call `SetMasterVolume(0)` on the game instance at the welcome screen, the menu, the range, the menu again and the range again (READ runner 305 to 315, 1467, 1476, 1507, 2088, 2103). The saved volume setting is not touched by that call.
- **Its `reenter` stage presses aim twice.** After the second range entry it waits 4 s, mutes, saves `feel-threebody0-info-reentry.json`, and runs its own feel probe `aim-reentry` with `{adsToggles:2,durationMs:3600}`: the sight is raised and lowered with the original aim action, then 6 s pass (READ runner 2094 to 2107). So the second entry's first script (29) comes after two aim presses of the runner's own.
- If the second entry fails, the runner's `reenter` stage ends with "reenter: second range entry did NOT complete" (or "reenter skipped") and **the stage list goes on**: the `break` there leaves only that stage (MEASURED by the command check with a PowerShell snippet). Stages 29 to 43 then run at the menu or in a half-set range: the probes refuse outside the range (their first check) or answer an error; the `gate` stage polls for up to 85 s; the final `leave` waits up to 90 s. What the gate stage's own script does at the menu is not established. The reader flags the re-entry line and every reading that is then missing.

## What is written, and where

Nothing is written into the game image, and no file of this round writes into the two folders of saved settings. These are all the writes, verified against the runner (READ `tools/run-hands-off-session.ps1` 106 to 350, 1355 to 1395, 2052 to 2157; `tools/run-local-script.ps1`) and, for the launcher, read in part (`tools/start-merged.ps1` 65, 123, 215, 356, 395, 400 to 410):

| who writes | what | where |
|---|---|---|
| the command | a fresh copy of every file in the two settings folders, each compared with its original by SHA-256; without it nothing is started | `runtime/player-settings/<date-time>-before-threebody0/` (the copy of 2026-11-29 stays) |
| the command | the series log, **appended to** (each attempt starts with a `==== attempt started` line); in it the runner's exit code, the runner's own lines on the re-entry and the end (copied from the transcript), or, if no transcript was made, the last 12 lines of the runner's error output; whether Python was found; the reader's exit code | `logs/series-threebody0.txt` |
| the command | the runner's output and error output, the two lists of the settings files' hashes, a copy of the setup result, the readings | `logs/runner-threebody0.out`, `.err`, `logs/threebody0-settings-before.txt`, `-after.txt`, `logs/range-setup-result-threebody0.txt`, `logs/threebody0-readings.txt`. A file of these left by an earlier attempt (one that never made a transcript) is **moved** to `<name>.earlier-<n>`, not deleted |
| the runner | its transcript; the launcher's output | `logs/hands-off-threebody0.txt`; `logs/launcher-threebody0.txt`, `.err` |
| the runner | one JSON file per script stage, and its own stage files | `logs/feel-threebody0-script-<n>-<probe>-<word>.json`; `feel-threebody0-info.json`, `-puck.json` (and `-puck.p<n>.json` pages), `-after-puck.json`, `-info-reentry.json`, `-aim-reentry.json` (and pages), `-gate.json`, `-after-gate.json` |
| the runner | copies of the flight recorder: one before each stage, one at the end | `logs/blackbox-threebody0-<nn>-<stage>.bin`, `logs/blackbox-threebody0.bin`. For script stages the name holds `:` and `/`, so those copies fail without a word (READ runner 287 to 300; MEASURED by the command check: run listen1 has none); an old, harmless fault |
| the runner | the game's log console at the end (and at a stop) | `logs/console-threebody0-end.txt` (`-stopped.txt`) |
| the runner | the text of every script it sends, and the bridge's mailbox | `runtime/feel-probe-run.js`, `runtime/local-probe.js`, `runtime/native-command-v9.txt`, `runtime/local-command.lock`, **outside logs** (READ runner 264 to 265, 274 to 286; run-local-script.ps1) |
| the runner, only if the lobby's Practice start fails | the practice request the local backend would have written | `runtime/local-practice-request.json` (READ runner 1374 to 1381) |
| the runner, at its start | removes the files of an earlier run **under this tag** (transcript, launcher log, recorder copies, `feel-threebody0-*.json`, `shot-threebody0-*`); since the command refuses an existing transcript, this touches only an attempt that never made one; and `runtime/aim-presentation.txt` if an earlier run left it | `logs/`, `runtime/` (READ runner 128 to 142, 186 to 198) |
| the bridge and the launcher (unchanged, as in every session) | the script reply file, the recorder, the bridge log, the setup result, the process and range records, the readiness file, the session-end line, a kept recorder copy (the folder keeps the newest 40 and removes older ones) | `logs/local-script-result.txt`, `logs/blackbox.bin`, `logs/range-bridge.log`, `logs/range-setup-result.txt`, `runtime/client-process.json`, `runtime/range-lifecycle.json`, `logs/practice-readiness-latest.json`, `logs/session-ends.txt`, `logs/sessions/blackbox-<time>-v68.bin`. Not traced one by one: these are the files of every session |
| the game engine, asked by the picture probe | every picture, as a PNG. `mod/probe/screen-shot.js` 60 hands the engine the console command `shot showui`; the look probe asks for pictures through `global.screenShots.take`, and the runner's `puck` stage asks for two more at its throw press (`mod/probe/feel-probe-start.js` 127) | **`%LOCALAPPDATA%\Spectre\Saved\Screenshots`**, under the game's saved data but neither of the two settings folders. The runner moves the files of this run to `logs/shot-threebody0-<nnn>.png` when the session ends (READ runner 137 to 142, 601 to 612). The owner allowed pictures on 2026-11-28; this run asks for about 40 (INFERRED; 42 on the stand-in) |
| the game engine (as in every start) | its own log; on a crash, a crash folder | `%LOCALAPPDATA%\Spectre\Saved\Logs`, possibly `Saved\Crashes` (INFERRED from earlier sessions, not listed for this run) |
| the game, and the runner after it | a settings file the game rewrites during the session is put back from memory by the runner at its end | the two settings folders. The runner's end block is the only code of this round that writes there; it runs only if the runner ends by itself |

The command only reads the settings folders, the pictures folder (hashes, a file count) and the transcript.

## What the probes do and do not do

- `three-body-facts.js` and `three-body-look.js` read. They call getters, never a function whose name starts with Set, never `UpdateNextAvatarState`, never `CreateDynamicMaterialInstance`. They add no listener to anything of the game's. Each keeps one record of its own under `global` (`threeBodyFacts`, `threeBodyLook`); the look probe runs a 10 ms timer for at most 120 s and stops itself.
- **The look probe causes a console command.** It contains none itself (the offline test's text scan would reject `ExecuteConsoleCommand` in it), but when the picture probe is following, each first sight and each settled reading asks `global.screenShots.take`, and that sends `shot showui` (READ look.js `picture`, screen-shot.js 60 and 67).
- **The word `slots` reads only what the engine itself hands out.** It reads up to 700 members of the player state and, one level down, up to 120 members of each of up to 40 objects it holds: reflected members through the engine's own getters, and plain fields. A getter written in the game's script is counted (`slots.script-getters-left-alone`) and never run. An engine getter is told by `Function.prototype.toString.call(getter)` containing `[native code]`; the getter's own `toString` is never asked, because a script getter could bring one (changed after the checks; the plain name `toString` is ordinary in the bundle, 177 uses, so the engine does not rewrite it). A bound function or a Proxy of a function would also pass that test: the bundle defines no property with a bound getter and its only two `new Proxy` are MobX's (READ), so this is not expected, and not excluded. **One level down it enters only objects that an engine getter handed out, never the value of a plain field** (a plain field can hold a script object such as a MobX Proxy, whose own traps would run when its members are listed or read); such values are counted in `slots.plain-objects-not-entered`. So no script of the game's runs in `slots`. Its time bound (2.5 s) is checked at every name of the walk and before every read; one read has no bound of its own. That an engine getter only hands out the stored value is INFERRED from how reflected members behave (an earlier probe walked members in the running game: `mod/probe/bot-control-facts.js`, MEASURED `logs/feel-codexdiag1203b-script-1-bot-control-facts-read.json`), not shown for every member. It reads members no probe has read before, so it stays the last stage before `leave`. It can be taken out of the stage list without touching any other reading. The word `members` follows the same getter rule: a member whose name matches is read once only if its getter is the engine's own.
- **The word `members` no longer works around the engine's rewriting of names.** The two search words (`NextAvatar`, `Uncontrolled`) stand in the file whole, like every other name. If the engine rewrites one, the search is for what it became; `members.needles` says whether that happened. The look-ups by full name were always written plainly.
- `three-body-keys.js` presses original actions by name through the engine's own test input (the same call `mod/probe/feel-probe-start.js` uses): `DualityEquipment`, `UseDualitySwap`, `AbilityCancel`; `AltFire` only if a sight has to be lowered; and the equip action of the item held at the start (for example `SecondaryWeapon`, read from the game with `GetItemEquipInputName`) only if another item is in hand after a case. It never presses Fire or the confirm action, so it never throws the puck. After each case it puts the puck away, swaps back to the body it started in, takes the start item again and lowers a raised sight, and it writes down whether that worked.
- **"As before"** (`restore.base`, `state.base-now`) means all of: the starting body in control; the item in hand is the one held at the start (so not the puck); no swap machine active, running or queued; no redeploy actor and no redeploy in progress; the sight down (the aim fraction at most 0.05, or at most the value read at the start); no test input held; and no release of a test input that failed. A failed release is kept in `state.releases-failed`. The run refuses to start without a readable aim fraction, without a swap machine to watch (`setup.swap-machines` 0), or outside "as before".
- **The sight:** after the puck is away and the item checked, the aim fraction is read, read again 400 ms later, and only if it is up and not already falling is `AltFire` pressed once (90 ms); 700 ms later it is read again: `restore.aim-back-pressed`, `restore.ads-frac-before-aim-back`, `restore.ads-frac-after-aim-back`, `restore.aim-dropped`.
- **A swap that only queues is not a started swap.** The original queues a swap pressed during a redeploy, during its cooldown, or at death (states `SwapRecallQueued`, `SwapCooldownQueued`, `DeathCamQueuedSwap`, READ bundle 19876 to 19893); the body does not move. The probe gives for each watch `-machine-active` (any state), `-states` (the states seen), `-body-changed`, and `-started` (the body changed, or a state that is not a queued one ran). The reader decides "started" from `-body-changed` and `-states` itself. A swap machine still in a queued state when the run ends is `state.swap-queued-at-end`; at the `stop` word, `state.swap-queued-now`.
- **Whether the owner's key bindings matter to these presses is not established.** The probe names no key and binds none, so no binding changes. But the runner's gate stage injects `Fire` and the puck is thrown (MEASURED `logs/feel-swap5-gate.json`: Throwing, then Deploying), while the throw's aiming state listens only for `AbilityConfirm` (READ bundle 16257); both are on the left mouse button in `DefaultInput.ini` 130 and 151. So the test input may act through the key an action is bound to, and then whatever else the owner has bound to that key is pressed with it (INFERRED). The owner's `Input.ini` puts the puck on F4, the swap on F3, cancel and AltFire on the right mouse button; none shares a key with Fire or AbilityConfirm (READ by the probe check).
- **The check for a hand on the controls is small.** Nothing is sent unless the view was still for the first 450 ms and none of twelve keys is down then or between cases: W, A, S, D, SpaceBar, LeftControl, LeftShift, the two mouse buttons, and LeftAlt, F1, F3 (the owner's sprint, crouch and swap). If the view cannot be read, or that check throws, the run stops (`view-unreadable`, `still-check-failed`) and nothing is pressed; any other step outside a case that throws stops it too (`step-threw`). The session's window is parked off screen and without focus, so the game most likely gets no key from a person at all and this check most likely never fires (INFERRED). What keeps the session unattended is the runner: its window guard, its notice, its refusal to start beside a full-screen application. The runner checks for a full-screen application only at its start, and the owner's input during the run is not watched (READ runner 154 to 157, 172); the guard's time in the foreground is in the transcript's end, and the reader prints it.
- **The keys part has two ends of its own, and they add up.** After 38 s (the soft end) no further case is started, and a case under way is cut short and put back with the same steps as after every case. After 80 s (the hard end) the probe ends whatever it is doing. The caps of the putting back add up to 39.2 s (swap end 6, put away 1.5, replay watch 1.2, swap end 6, swap back 7, settle 5, swap back again 7, put away again 1.5, start item 2, settle 0.5, sight look 0.4, sight back 0.7, last 0.4); with 2 s for the timer's own steps (about 150 ms for each of the 13 waits) a worst-case putting back after the soft end ends by 79.2 s, inside the hard end. `setup.caps` gives these numbers and `fits`. A normal run takes about 20 to 30 s (INFERRED from the stand-in: under 38 s), so the soft end does not cut it. The stage list waits 82 s before it asks for the result, so the result is never collected from a run still under way. The word `stop` only releases held inputs and puts nothing back; its reply says in `base-now` whether the range is as the run found it.
- The throws are the runner's own stages `puck` and `gate`, unchanged.
- Every read is wrapped: a member that is missing gives a text starting `ERROR: ` in that field, never a stopped script. Replies are cut at 44,000 characters: a longer reply is replaced whole by an error text (`reply exceeded bound`) and the reader then marks its readings MISSING. That the largest (look `hand`, with all meshes and Niagara parameters) fits is INFERRED, not measured.

## The stage list and the files it writes

The runner numbers `script:` stages in order and writes `logs/feel-threebody0-script-<n>-<probe>-<word>.json` (it counts a stage before sending it, so a stage with no reply keeps the numbering; READ runner 328 to 350). Fifty stages, forty-three of them scripts. **The reader takes every file by this number**, never by its place among the files on disk.

| n | probe and word | what it is for |
|---|---|---|
| 1, 2 | facts `read`, twice, 2 s apart | readings 1 to 4 from script 1; script 2 holds "a moment apart" |
| 3 | facts `members` | reading 2, names and types |
| 4 | keys `run` (then 40 s wait) | reading 7 starts |
| 5, 6 | keys `state` (then 20 s and 22 s wait) | progress; the waits outlast the probe's 80 s |
| 7 | keys `collect` | reading 7 |
| 8 to 11 | keys `rows-1` to `rows-4` | the per-tick record, every page the probe can hold (1,500 rows, 450 a page) |
| 12 | keys `stop` | nothing to end if the run finished; its `base-now`, `releases-failed`, `swap-queued-at-end`, `swap-queued-now` are the state before the throws |
| 13 | facts `read` | the bodies after the keys part |
| 14 | screen-shot `follow-on` | pictures at the look probe's moments |
| 15 | look `start` | readings 5 and 6, pass 1 |
| 16 | screen-shot `series-24-400-puck` | a timed picture series over the throw |
| - | runner stage `puck`, then `idle` (5 s) | the original throw; writes `feel-threebody0-puck.json`, `-after-puck.json` |
| 17 | screen-shot `halt` | |
| 18 to 21 | look `collect`, `hand`, `flight`, `disc` | reading 5, pass 1 |
| 22 to 24 | look `materials-1` to `-3` | reading 5, materials |
| 25 | look `stop` | |
| 26, 27 | screen-shot `follow-off`, `state` | reading 6: the pictures of pass 1 in order. Asked for before the level change: the picture probe's list ends with the level (MEASURED in run listen1 for a series started at the menu, screen-shot.js 32 to 33); that a whole script context ends there is INFERRED |
| 28 | facts `read` | the bodies after the throw |
| - | runner stages `leave`, `reenter` | back to the menu and into the range again: all forty setup steps run a second time; then the runner's own two aim presses and its mute (above) |
| 29 | facts `read` | the numbers and bodies of the second entry |
| 30 | screen-shot `follow-on` | |
| 31 | look `start` | pass 2 |
| - | runner stage `gate`, then `idle` | second throw: walk to the gate, throw through it, swap; writes `feel-threebody0-gate.json` |
| 32 to 39 | look, the same eight words | reading 5, pass 2 |
| 40, 41 | screen-shot `follow-off`, `state` | reading 6: the pictures of pass 2 in order |
| 42 | facts `read` | the bodies at the end |
| 43 | facts `slots` | reading 2, the wide look; last on purpose |
| - | runner stage `leave` | the session ends as other sessions end |

**The facts word `read` runs six times: scripts 1, 2, 13, 28, 29 and 42.** Script 1 gives readings 1 to 4; script 2 "a moment apart"; script 29 the numbers and bodies of the second entry; scripts 13, 28 and 42 the bodies, the body in control and the next body after each part.

Why the second entry: in every earlier session the `gate` stage came first after a range entry, at most with script stages (and the runner's own re-entry steps) before it, and it arrived and swapped each time (MEASURED `logs/hands-off-swap5.txt`, `-killfeed2.txt`, `-listen1.txt`, both entries of each). A gate stage after a keys part and a puck throw in the same entry has never been run. With the leave and the re-entry the gate stage runs as it was measured, and nothing the keys part or the first throw left can reach it.

## What counts as read

A field counts as read when the file is there, the field is there, and its value is not a text starting `ERROR: `. `null` is a reading where the game may answer "nothing" (for example no redeploy actor); the reader marks it `null`. Where these terms make a value a **condition** (listed under readings 2, 6 and 7 and "must not have changed"), any other value is marked `ERROR` by the reader with the value the terms need. Everything else is **not established** and is reported that way, never filled in. The reader marks such lines `!! ERROR` or `!! MISSING`, and notes of a fault with `!! NOTE`; **every line marked `!!` is counted, and any one of them gives exit code 1**. Lines marked `..` are readings these terms name as tried or not counted (the list of Niagara user parameters, the loadout built now, three extra readings of the puck in hand); they are shown and never change the exit code. A reply of an unexpected shape never stops the reader: a section it cannot read becomes one `!!` line and the other sections are still printed.

## The readings

### 1. The numbers

File: script 1, `three-body-facts-read`; and script 29 for the second entry (the same five numbers, printed and counted).

| field | meaning |
|---|---|
| `mode.max-avatars-per-player`, `mode.initial-avatars-per-player`, `mode.can-recycle-existing-avatars` | the game mode's own numbers |
| `mode.class-name`, `mode.options-string` | the game mode's class and its options string |
| `game-state.max-avatars-per-player` | `GetMaxAvatarsPerPlayer()` on the game state |
| `game-state.max-avatars-by-script-reader` | the same through the script's own reader (bundle 80591) |

Settles: the option text for stage 1 (whether `InitialAvatarsPerPlayer` must be given as well as `MaxAvatarsPerPlayer`, and what the options string looks like today).

**Does not settle the second reading's point 3.** That point asks whether the number can be read at setup step 2, the moment the range pawn exists. This read comes after all forty steps; a value read later cannot show it was readable then. A read through the runner's `-LoadStages` switch would not show it either: step 2 answers at world time 0.0167 s, the range's first frame (MEASURED `logs/range-setup-result.txt`, second line, `worldTime`, in the copy written 2026-12-09 19:15 and in that of 2026-12-07), and a script sent from outside is not answered before that (INFERRED). So point 3 stays open after this run, and its remedy stays what the second reading wrote: the guard keeps today's rule, falls back to it when the number cannot be read, and is measured in the two-body acceptance run. The reader prints step 2's own world time and number of bodies from this session's setup result, as the one reading of "at step 2" there is; the copy is taken after the run, so it is that of the **second** range entry (INFERRED: each entry's setup writes the file anew; whether it rewrites or appends is not established, and the reader takes the last line of each step either way).

### 2. The player's bodies

Files: script 1 and 2 `read`; script 3 `members`; script 43 `slots`; and scripts 13, 28, 29, 42 `read` for the bodies after each part.

| field | meaning |
|---|---|
| `player.avatar-states`, `player.bodies[]` (`index`, `avatar-state`, `avatar-id`, `pawn`, `primary`, `is-active-state`, `in-control`, `is-next`, `alive`, `hidden`, `controller`) | the list as the game holds it; the reader prints each body on two lines (which body; its state) |
| `player.in-control`, `player.in-control-index` | the body in control |
| `player.next.first`, `.second`, `.same`, `.body-index` | `GetNextUncontrolledAvatar()` read twice in one call |
| script 2: `player.next.earlier.same`, `.ms-ago`, `.value` | the same getter a moment apart. **Condition:** `ms-ago` is a few seconds (the reader needs 500 to 8,000 ms; the stage waits 2 s), and `earlier.value` is script 1's own `player.next.first`, so the earlier reading is shown to be script 1's |
| `player.next.update-kind` | `typeof` of `UpdateNextAvatarState`; the function is never called |
| `members.matches[]` (`key`, `kind`, `has-setter`, `engine-getter`, `holds`), `members.needles` | every member whose name contains NextAvatar or Uncontrolled: name and type only. A getter written in script is named and not read (`holds` says so); `members.engine-getters` and `members.script-getters` count the two kinds (both printed and counted; if no getter at all is recognised as the engine's, the reader adds a `!!` note: members and slots then read nothing through getters) |
| `members.lookups[]` | a few full names asked directly (the engine rewrites names; a plain name asked in script reaches the real member) |
| `members.error`, `slots.error` | a walk that stopped on an error: printed as an ERROR |
| `slots.matches[]` (`path`, `equals`, `plain`, `has-setter`) | any member whose value **is** the next body's avatar state or pawn (the same object) |
| `slots.id-matches[]`, `slots.id-matches-total`, `slots.next-avatar-id` | any number member, on the player state or one level down in an object an engine getter handed out, equal to the next body's avatar id. The id is an integer inside a struct (READ bundle 8246 to 8248), so a slot kept as a handle would not be found by object. **Hints only:** a small number can be equal by chance |
| `slots.evaluated`, `slots.script-getters-left-alone`, `slots.plain-objects-not-entered` | how many members were read; how many getters written in the game's script were counted and not read; how many plain fields holding an object were not entered. A slot kept behind such a getter or inside such an object would not be found by this run |
| scripts 13, 28, 29, 42: `player.avatar-states`, `player.in-control`, `player.in-control-index`, `player.next.first`, `player.next.body-index`, `player.bodies[]` | the same, after the keys part, after the throw, at the second entry and at the end |

Settles: the ring order in section 4 of the design (which index is "next" from which body); whether a slot that script can set exists (stage 3: script route or the bridge's copy of the game's store, the owner's question 1). `has-setter` says only that the member's descriptor has a setter; nothing is set, so whether a write would take is **not** shown by this run.

### 3. The dummy

File: script 1 `read`. Fields `others-count`, and for each other player state `others[]`: `object`, `bot`, `avatar-states`, `pawns`, `live-pawns`, `hidden-pawns`, `world-pawns-owned`; `primary-avatar-id`, `primary-index`, `active-index`; `loadout.stored` (the three array lengths, counted) and `loadout.built` (printed, `..`); `bodies[]` with `avatar-id`, `primary`, `is-active-state`, `alive`, `hidden`, `controller`. Also `world-pawns.count`.

This is the design's "the same for one dummy": the list, which body is primary, which is the active one and which has a controller, and the loadout arrays. `controller` is `GetController()` on the pawn, a name the bundle uses on pawns (READ, for example 1942); whether it answers for a bot's pawn in the range is what the run shows: the dummy's body lines are not counted and an error in `controller` alone does not mark them.

Settles: the baseline for the second reading's point 1 (the dummy will very likely get three bodies too) and for the bot's side of the loadout assert at bundle 80607 to 80609. Stage 1 compares against these numbers; the owner's decision on the dummy's bodies needs them.

### 4. The loadout arrays and the HUD store

File: script 1 `read`.

| field | meaning |
|---|---|
| `loadout.stored.primary-weapons`, `.secondary-weapons`, `.armor` | lengths of `AvatarPrimaryWeapons`, `AvatarSecondaryWeapons`, `AvatarArmor` in the stored `InitialLoadoutState` |
| `loadout.built.*` | the same lengths from the record the game's own builder makes now. **These cannot differ from the number of bodies:** the builder pushes one entry per valid avatar state (READ bundle 80564 to 80572). Only the stored record can show a mismatch. Printed, not counted |
| `hud.store-kind` | whether the HUD store was reached: `object` (a condition), or an error text |
| `hud.local-avatar-stores`, `hud.players`, `hud.all-avatar-stores` | the counts in the HUD store |
| `hud.local-active-avatar-id`, `hud.local-primary-avatar-id` (from `hud.rows[]`) | the HUD's active body and primary body for the local player |

The route is the game's own: its script publishes its stores as `global.debug.MobXStore` (READ bundle 183706, 197080 to 197090). `hud.route` is a fixed text naming that route and can never be an error. If the object is not there in the running game, `hud.store-kind` is the error text and the counts are not established; no other route is invented.

Settles: the loadout guards of stage 1 (the "mismatch in length" asserts at bundle 80607 to 80609); the second reading's point 9 (the route to the HUD store, and through it the HUD's active body, or drop stage 2's term).

### 5. The puck's look

Files: pass 1 scripts 15 (start), 18 to 24 (collect, hand, flight, disc, materials-1 to -3), 25 (stop); pass 2 scripts 31, 32 to 38, 39. **Condition:** each pass's `start` reply has `started: true`. A thing counts where it is first seen (by its reply, or else by the watch in `collect`); pass 2 is the second chance for what pass 1 did not show, and a thing not seen in the other pass is a plain note there.

| file and field | meaning |
|---|---|
| `look-collect`: `state.subjects.hand|flight|disc.seen`, `.settled` | whether each thing was seen, and read again after it settled. If the watch saw a thing and its own reply failed or says not seen, the reader says so as an ERROR |
| `look-hand|flight|disc`: `subject.class-name` | its class |
| `subject.meshes[]`: `component`, `mesh-asset`, `slot-count`, `slots[]` | each mesh component, its mesh, the number of material slots, the material in each |
| `subject.niagara[]`: `asset`, `colour-parameter`, `user-parameters` | each Niagara component's asset, the value of its `Color` parameter, the list of user parameters if script can list them (`..` if not) |
| `look-flight`: `subject.show-trail`, `is-client`, `trail-colour`, `thrower-team`, `ability-team-colour` | the trail: the two gates before the colour is set (bundle 68109 to 68133), the colour it has, the thrower's team, and what the game's team colour function gives |
| `look-collect`: `state.trail-samples` | the trail's colour at every change the 10 ms watch sees during the flight |
| `look-materials-<n>`: `materials[]` (`path`, `parent`, `base-material`, `is-instance`, `scalars`, `vectors`, `textures`) | each material met, its parent chain one link per entry, and the parameters each instance overrides |
| `subject.slots-changed-since-first-sight` | whether the game itself swapped a material after the thing appeared |

Settles: the colour levers. Stage 5 (the trail): whether the trail is shown and coloured on this client, with which parameter, and the control value of the second reading's point 5. Stage 6 (the puck itself): whether the meshes carry material instances with a colour parameter at all, to be compared with the owner's pictures in `tools/pending/three-body/reference/`.

### 6. Pictures

Files: `logs/shot-threebody0-<nnn>.png`, in the order the runner finds them (by write time). The order and labels are in the two `screen-shot-state` files (scripts 27 and 41, field `asked`), one list for each range entry; the reader joins them. Labels `puck hand first|settled`, `puck flight first|settled`, `puck disc first|settled|late` come from the look probe's moments; `puck <i>` is the timed series; `fire +60`, `fire +200` follow the runner's own throw press.

Counts as read: at least one picture file for each of hand, flight and disc **asked for at a moment the look probe saw that thing**. A `fire +` picture follows the press, not a seen projectile, and does not count as a flight picture. **Condition:** the number of picture files equals the number asked for; otherwise the file numbers cannot be matched to the labels. Whether the engine writes the files in the order asked is not established; whether the puck is actually visible in a picture is for a person to judge; the run cannot say either.

Settles: what today's blue puck looks like in each place, as the reference for stages 5 and 6.

### 7. The keys

Files: script 4 (`run`), script 7 (`collect`), scripts 8 to 11 (per-tick rows), script 12 (`stop`).

| case | fields under `cases[].findings` | question |
|---|---|---|
| `second-press` | `puck-in-hand-after-first-press`, `aiming-seen`. Before the second press: `puck-in-hand-before-second-press`, `hand-before-second-press`, `puck-ability-active-before-second-press`, `throw-running-before-second-press`, `throw-state-before-second-press`. After it: `second-press-put-the-puck-away`, `hand-after-second-press`, `puck-ability-active-after-second-press`, `throw-running-after-second-press`, `throw-state-after-second-press` | what is in hand after one press; does the original put the puck away on a second press; the puck ability and the throw's state before and after |
| `swap-in-hand` | `moment-at-swap-press`, `puck-in-hand-at-swap-press`, `puck-pending-at-swap-press`, `throw-running-at-swap-press`, `throw-state-at-swap-press`, `puck-ability-active-at-swap-press`, `pressed-before-aiming`, `swap-body-changed`, `swap-states`, `swap-machine-active` | does the swap start when pressed after the puck action and before the aim |
| `swap-in-aim` | `aiming-seen`, `swap-during-aim-body-changed`, `swap-during-aim-states`, `swap-during-aim-machine-active`, `puck-in-hand-before-cancel`, `cancel-put-the-puck-away`, `swap-after-cancel-body-changed`, `swap-after-cancel-states`, `swap-after-cancel-machine-active` | what becomes of a swap pressed during the aim once the aim is cancelled |
| each watch | the reader's own line "`<watch>` started (body and states)": yes if the body changed or a state that is not a queued one ran; "no: queued only" if only queued states were seen | whether a swap started, decided from the body and the states, not from the machine being active |
| each press: `cases[].presses[]` | `ticks`, `held-yes`, `held-unreadable`, `first-yes-ms`, `yes-after-release` | `LibSpectreGameplay.IsPlayerActionHeld(pawn, action)` at every timer tick of an injected press |
| each case: `cases[].restore` | `steps`, `swap-after-put-away-*`, `body-restored`, `puck-away`, `item-as-at-start`, `ads-frac`, `aim-back-pressed`, `aim-dropped`, `base` | how it was put back |

The moment of the swap-in-hand case: the original's throw goes from its `Equipping` state to `Targeting` at the very moment the item reaches its equipped state (READ bundle 16086 to 16116), so the puck may never be in hand while the throw is not yet aiming. The swap is therefore pressed at the first tick the throw's machine is running in `Equipping`, with the puck still on its way to the hand. `moment-at-swap-press` says which moment was caught: `equipping-puck-pending`, `equipping-puck-in-hand`, `puck-in-hand-throw-not-running`, `aiming` (too late) or `none` (the puck never came; then no swap is pressed).

`IsPlayerActionHeld` is the only "held" getter the game's script has (READ: 15 uses, for example bundle 10751); `setup.held-getter-kind` says whether it exists in the running game.

**Conditions** (anything else is an ERROR and the reading does not count):

- script 4: `run.started` is true.
- script 7: `state.why` is `finished`. Any other end (`time-cap`, `could-not-restore`, `player-input-detected`, `view-unreadable`, `still-check-failed`, `step-threw`, ...) means not every case ran.
- script 7: `setup.swap-machines` is at least 1, and `setup.caps.fits` is true.
- each case has `ran: true`, was not cut short, has no `error` (a step that threw), and its `restore.base` is `as before`; no case has `left-behind`; where `restore.aim-back-pressed` is true, `restore.aim-dropped` is true.
- `pressed-before-aiming` is true. If it is false the swap-in-hand case did not catch a moment before the aim and the second reading's point 7 is not answered.
- `aiming-seen` is true in `swap-in-aim` (without an aim no swap is pressed there).
- script 12, the last keys reply, taken from that script itself: `state.base-now` is `as before` (the range before the throws is as the keys part found it), `state.releases-failed` is empty, `state.swap-queued-at-end` and `state.swap-queued-now` are false.
- every page of rows the probe holds was fetched (`row-pages` against the pages on disk).
- `state.errors` is empty (otherwise a `!!` note).

Settles: the control of section 6 (puck key chooses if the puck stays in hand; otherwise the swap-key fallback); the second reading's point 7 (would the fallback take the original swap away); of point 6 only this: whether the getter sees an **injected** press held for 150 ms and for 40 ms, at the probe's timer ticks.

**Does not settle whether a short tap is seen.** The 40 ms press is not shown to be shorter than one fixed tick: the fixed tick rate is not read (the bundle has no use of `GetWorldDeltaSeconds`, `FixedTickRate`, `FixedDeltaSeconds` or `GetFixedDeltaTime`, so no reader for it is known and none is guessed), and `state.ms-per-tick` is the cadence of the probe's own timer, not of the game's fixed tick. That question stays with stage 4 and the owner's own key press.

## What the session must not have changed, and how that is checked

| must hold | where it is read |
|---|---|
| the build is v68 and all forty setup steps ran | `logs/hands-off-threebody0.txt`: the line "Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game". Any other text there is an ERROR |
| the second range entry completed | the transcript's line "reenter: second range entry completed its in-game setup" |
| every setup step answered ok | `logs/range-setup-result-threebody0.txt`: the last line of each of the forty steps ends in `ok` (the step the file numbers 10, counting from 0, shows one FAILED line and then ok in ordinary sessions; the last line counts). The shared file `logs/range-setup-result.txt` carries no mark of its session (the copy on disk now was written 2026-12-09 19:15 by another session, MEASURED). So the command copies it **only if it was written after this run's start**, and the reader takes the copy **only if the transcript has the "v68): 40 setup steps" line**. After the re-entry the file is that of the second entry (INFERRED) |
| a fresh copy of the saved settings was made before the start | the series log's line "fresh copy of the saved settings: N files copied to ...", in the last attempt's block |
| the owner's key bindings and saved settings are as before | (a) the transcript's line "saved settings unchanged", or a "changed by this run and restored" list that names neither `Input.ini` nor `SpectreSettings.sav` (in earlier sessions only `GameUserSettings.ini` and `Engine.ini` were ever in that list); the reader marks either name as an ERROR, and every transcript line "could not restore ..." as an ERROR. (b) `logs/threebody0-settings-before.txt` and `-after.txt`, the SHA-256 of every file in the two settings folders, taken by the command before and after; the two lists must be identical and must both name the two key files |
| the engine's pictures folder is as before | the series log: the number of files in `%LOCALAPPDATA%\Spectre\Saved\Screenshots` before and after the run (the runner moves this run's pictures out). A count only: a new empty folder would not show |
| the keys probe left nothing behind | script 7 and script 12: the conditions of reading 7 |
| nothing was installed | the probes set nothing but their own two records and their own timers; the offline test counts every mutator and setter call on the stand-in and requires zero. Not covered by that count: the picture probe's console command `shot showui`, which the look probe causes (above); the runner's own mute and its two aim presses after the re-entry (above); and the engine getters `slots` reads, which the stand-in cannot imitate (getters written in script are not run: the offline test plants three that would record a call, one with a `toString` that claims native code, and a plain field holding a Proxy whose traps would record a call, and requires that none of them runs) |
| the session ended as others do | the transcript's "session threebody0 completed with the game still running" and "game exit code ... (closed by this runner)". "completed; the game had already ended", "ENDED BY ITSELF", "stopped: ..." and "no game process was ever seen" are ERRORs |

The reader prints the rows of this table in its first block, except the keys rows, which are in its section 7 (scripts 7 and 12). The command also copies the runner's own end lines into the series log.

## Left out, and why

1. **The count of `TeamNumChanged` events after the projectile's BeginPlay** (asked for in the design's stage 0 list). Counting needs a listener added to the game's own delegate, which is a change. The trail's colour and the thrower's team are sampled instead, every 10 ms, and kept at every change. **That is a substitute and counts no events:** two events inside one 10 ms step, or an event that changes neither value, are not seen. The design's question stays open after this run.
2. **Parameters of a base material that no instance overrides.** Script has no call that lists them.
3. **The list of Niagara user parameters** is tried; if script cannot reach it the field is an error text (`..`). The asset names and the value of `Color` do not depend on it.
4. **The owner's own key.** An injected press is not a key press. The second reading's point 6 stays open until the owner presses the key once in a later stage.
5. **Whether a write to a member with a setter takes.** Nothing is written in this run.
6. **The second reading's point 3** (the number at setup step 2) and **the short tap** of point 6: see readings 1 and 7.

## Not established before the run

- Whether each member the probes ask for exists in the running game. That is what the run is for.
- Whether the engine's own getters print `[native code]` through `Function.prototype.toString` in this build. If they do not, `members` and `slots` read nothing through getters: safe, but empty (the reader then adds a `!!` note). Whether fetching a descriptor runs a native getter: `bot-control-facts` found accessors and no data fields, which suggests it does not (INFERRED).
- That an engine getter only hands out a stored value (INFERRED), and how long one read of an engine member takes (one read has no time bound of its own; soft pointers, for example, are not measured).
- Whether the runner's `puck` stage, thrown where the player stands after the keys part, gives a landed disc. Older sessions show the stage ran, not that a disc appeared; and in those sessions it came after a gate stage, not at the spawn point. Hence pass 2 through `gate`.
- Whether a `gate` stage behaves as measured with the look probe's 10 ms watch and the picture probe running beside it. In the earlier sessions only other script stages came before it.
- Whether the `leave` stage behaves as measured right after a puck throw with no swap in between (in the three sessions read, a `swap` stage and others lay between).
- What the remaining stages do if the second entry fails partway (above): INFERRED that script and gate stages run in a half-set range or at the menu until the final leave times out; the gate stage's own script there is not read.
- How long the landed disc stays. In gate stages it stayed registered about 1.3 to 1.5 s, because the stage swaps to the placed body (MEASURED `logs/feel-swap5-gate.json` and `feel-killfeed2-gate.json`, redeploy rows 6450 to 7729). The disc's settled reading is taken at 600 ms and its late picture at 1 s. If the disc is gone sooner, the first-sight reading is all there is, the watch does not end by `all-read`, and the `stop` word ends it; the reader then shows `settled: false`.
- How long the swap's cooldown is in the range, and so whether a swap-back lands within its 7 s cap. A swap pressed during the cooldown queues (READ bundle 19887); the probe never cancels a queued swap, so one could fire after the probe ends: `swap-queued-at-end` and `swap-queued-now` in script 12, and the bodies in script 13, would show it.
- Whether the keys part changes anything the first throw depends on (a recharge, for example). The keys probe never throws; `restore` and `base-now` record what it saw. The second throw is made in a fresh range entry.
- Whether the test input acts through the owner's bound keys (above).
- Whether a raised sight is a toggle or a hold in the owner's settings: the probe presses `AltFire` once only if the sight stays up and is not falling, and reads it again after.
- The real tick rate of the keys probe's timer in a parked window. The time budget assumes about 150 ms at most for each of its 13 waits; if the timer is slower, a putting back cut at the soft end may still meet the hard end, which then ends the run and says so (`time-cap-while-putting-back`).
- Real reply sizes. That the largest reply fits 44,000 characters is INFERRED.
- Whether the engine writes picture files in the order asked (the file-to-label match depends on it), and whether each range entry rewrites `logs/range-setup-result.txt` or appends to it.
- Whether a whole script context ends at a level change (only the picture probe's list was MEASURED to end there).
- Whether a person touches the machine during the run: the runner does not watch input after its start; the guard's foreground time is reported at the end. An old issue of the runner stays: it adopts any client process at the game's path (READ runner 210), so a game the owner started by the shortcut while the test is starting could be adopted and later closed by it. Only the on-screen notice stands against that.
- `slots` reads reflected members no probe has read before (engine getters and plain fields only): that this is free of effects is INFERRED, and whether the session survives it is not established. If it ends the session, the readings before it are already on disk, but the session's end and the final `leave` are then not as other sessions'.
- The probes' behaviour is tested against a stand-in only (`node --test tools/test-three-body-stage0.cjs`, 18 tests, all passing on 2026-12-09), not against the game. The revised command was run four times against a stand-in for the runner in a scratch folder with spaces and parentheses in its path, with fake settings folders (nothing of the game started): a refusal of the runner (the error lines reached the series log), a normal pass (the files of the refused attempt were kept as `.earlier-1`, the runner's end lines were copied, the lists matched, the setup copy was taken), a pass without Python (said in the series log), a pass with Python (the reader's exit code was written), and a start with a transcript present (refused, exit code 1). Its branches for "a game process is running", a failed settings copy and settings that differ were not exercised in this revision (the command check exercised them on the previous one).

## Reading it

`python tools/read-three-body-stage0.py threebody0` (the command runs it and writes `logs/threebody0-readings.txt`; its exit code is in the series log). `--full` prints long values and every material parameter. `--logs DIR` reads another folder.
