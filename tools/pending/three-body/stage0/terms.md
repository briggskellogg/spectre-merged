# Three bodies, stage 0: the reading run. Terms.

Written 2026-12-09, revised the same day after two reviews. Nothing in this file has been run in the game. It states what one session must show, where each reading lands, what the session writes and where, and how to see that it changed nothing of the owner's.

Marks: READ (a file and line), MEASURED (a log or a file made by a test), INFERRED.

## What the session is

- **One** unattended session, tag `threebody0`, on the build the owner's shortcut runs (v68 today), with the two bodies the range has now. One start of the game; inside it the range is entered twice (the runner's own `leave` and `reenter` stages), so that the second throw is made the way earlier sessions made it.
- Started by `tools/pending/three-body/stage0/run-stage0.cmd`, only on the owner's go-ahead. One go-ahead covers this one launch. The command refuses to start if `logs/hands-off-threebody0.txt` exists or a game process is running.
- The runner is used as it is. No force switch, no full-screen override, no build number, no patch, no bridge build. Nothing the build loads is changed.
- New files, none of them loaded by the build: three probes `mod/probe/three-body-facts.js`, `three-body-look.js`, `three-body-keys.js`, sent with the runner's own `script:` stage; the command; the reader `tools/read-three-body-stage0.py`; the offline test `tools/test-three-body-stage0.cjs`.
- Expected length: about 6 minutes. INFERRED from MEASURED stage times in `logs/hands-off-swap5.txt`, `-killfeed2.txt`, `-listen1.txt` (start to range about 40 s; a leave about 40 s; a re-entry about 25 s; a gate stage 12 to 15 s) plus this session's fixed waits (82 s for the keys part). The time a script stage takes is not measured.
- **The window the command runs in must not be closed.** If the runner's process is killed, its end block does not run: a watchdog closes the game, but nothing puts the saved settings back (READ runner 219 to 229, 2150 to 2157; this was so before this round). For that case the command makes a fresh copy of the settings first (below).

## What is written, and where

Nothing is written into the game image and nothing into the two folders of saved settings by any file of this round. These are all the writes:

| who writes | what | where |
|---|---|---|
| the command | a fresh copy of every file in the two settings folders, each compared with its original by SHA-256; without it nothing is started | `runtime/player-settings/<date-time>-before-threebody0/` (the copy of 2026-11-29 stays) |
| the command | the series log, two lists of the settings files' hashes, the runner's output, a copy of the setup result, the readings | `logs/` |
| the runner | its transcript and one JSON file per stage | `logs/` |
| the runner | the text of every script stage before it is sent (READ runner 264 to 265; so in every session that uses a script stage) | `runtime/feel-probe-run.js`, **outside logs** |
| the game engine, asked by the picture probe | every picture, as a PNG. `mod/probe/screen-shot.js` 60 hands the engine the console command `shot showui`; the look probe asks for pictures through `global.screenShots.take`, and the runner's `puck` stage asks for two more at its throw press (`mod/probe/feel-probe-start.js` 127) | **`%LOCALAPPDATA%\Spectre\Saved\Screenshots`**, which is under the game's saved data but is neither of the two settings folders. The runner moves the files of this run to `logs/shot-threebody0-<nnn>.png` when the session ends (READ runner 137 to 142, 603 to 611). The owner allowed pictures on 2026-11-28; this run asks for about 40 (INFERRED from the stage list: a series of 24, seven from each pass of the look probe, two at the throw press) |
| the runner | its own copy-and-restore of the saved settings: a file the game rewrote during the session is put back from memory at the end | the two settings folders. This is the only code that writes there |

The command only reads the settings folders and the pictures folder (hashes, a file count).

## What the probes do and do not do

- `three-body-facts.js` and `three-body-look.js` read. They call getters, never a function whose name starts with Set, never `UpdateNextAvatarState`, never `CreateDynamicMaterialInstance`. They add no listener to anything of the game's. Each keeps one record of its own under `global` (`threeBodyFacts`, `threeBodyLook`); the look probe runs a 10 ms timer for at most 120 s and stops itself.
- **The look probe causes a console command.** It contains none itself (the offline test's text scan would reject `ExecuteConsoleCommand` in it), but when the picture probe is following, each first sight and each settled reading asks `global.screenShots.take`, and that sends `shot showui` (READ look.js `picture`, screen-shot.js 60 and 67).
- **The word `slots` reads only what the engine itself hands out.** It reads up to 700 members of the player state and, one level down, up to 120 members of each of up to 40 structs it holds: reflected members through the engine's own getters, and plain fields. A getter written in the game's script is counted (`slots.script-getters-left-alone`) and never run (changed on December 9 after the reviews; the first version ran every getter). That an engine getter only hands out the stored value is INFERRED from how reflected members behave (an earlier probe walked members in the running game: `mod/probe/bot-control-facts.js`, MEASURED `logs/feel-codexdiag1203b-script-1-bot-control-facts-read.json`), not shown for every member. It reads members no probe has read before, so it stays the last stage before `leave`: if the engine objects to one, the session has its other readings already. It can be taken out of the stage list without touching any other reading. The word `members` follows the same rule: a member whose name matches is read once only if its getter is the engine's own.
- **The word `members` no longer works around the engine's rewriting of names.** The first version joined its two search words (`NextAvatar`, `Uncontrolled`) from pieces so that the engine's rewriting of names in script text could not touch them. It matched only plain names and decoded nothing, but it was written to get around the rewriter. Now the two words stand in the file whole, like every other name. If the engine rewrites one, the search is for what it became; `members.needles` says whether that happened. The look-ups by full name were always written plainly.
- `three-body-keys.js` presses original actions by name through the engine's own test input (the same call `mod/probe/feel-probe-start.js` uses): `DualityEquipment`, `UseDualitySwap`, `AbilityCancel`, and `AltFire` only if a sight has to be lowered. It never presses Fire or the confirm action, so it never throws the puck. After each case it puts the puck away and swaps back to the body it started in, and it writes down whether that worked.
- **Whether the owner's key bindings matter to these presses is not established.** The probe names no key and binds none, so no binding changes. But the runner's gate stage injects `Fire` and the puck is thrown (MEASURED `logs/feel-swap5-gate.json`: Throwing, then Deploying), while the throw's aiming state listens only for `AbilityConfirm` (READ bundle 16257); both are on the left mouse button in `DefaultInput.ini` 130 and 151. So the test input may act through the key an action is bound to, and then whatever else the owner has bound to that key is pressed with it (INFERRED).
- **The check for a hand on the controls is small.** Nothing is sent unless the view was still for the first 450 ms and none of twelve keys is down then or between cases: W, A, S, D, SpaceBar, LeftControl, LeftShift, the two mouse buttons, and LeftAlt, F1, F3 (the owner's sprint, crouch and swap). The session's window is parked off screen and without focus, so the game most likely gets no key from a person at all and this check most likely never fires (INFERRED). What keeps the session unattended is the runner: its window guard, its notice, its refusal to start beside a full-screen application.
- The keys part has two ends of its own. After 55 s no further case is started, and a case under way is cut short and put back with the same steps as after every case. After 80 s the probe ends whatever it is doing. The stage list waits 82 s before it asks for the result, so the result is never collected from a run still under way. The word `stop` only releases held inputs and puts nothing back; its reply says in `base-now` whether the range is as the run found it.
- The throws are the runner's own stages `puck` and `gate`, unchanged.
- Every read is wrapped: a member that is missing gives a text starting `ERROR: ` in that field, never a stopped script. Replies are cut at 44,000 characters and say so.

## The stage list and the files it writes

The runner numbers `script:` stages in order and writes `logs/feel-threebody0-script-<n>-<probe>-<word>.json`. Fifty stages, forty-three of them scripts.

| n | probe and word | what it is for |
|---|---|---|
| 1, 2 | facts `read`, twice, 2 s apart | readings 1 to 4; the second holds "a moment apart" |
| 3 | facts `members` | reading 2, names and types |
| 4 | keys `run` (then 40 s wait) | reading 7 starts |
| 5, 6 | keys `state` (then 20 s and 22 s wait) | progress; the waits outlast the probe's 80 s |
| 7 | keys `collect` | reading 7 |
| 8 to 11 | keys `rows-1` to `rows-4` | the per-tick record, every page the probe can hold (1,500 rows, 450 a page) |
| 12 | keys `stop` | nothing to end if the run finished; its `base-now` is the state before the throws |
| 13 | facts `read` | the bodies after the keys part |
| 14 | screen-shot `follow-on` | pictures at the look probe's moments |
| 15 | look `start` | readings 5 and 6, pass 1 |
| 16 | screen-shot `series-24-400-puck` | a timed picture series over the throw |
| - | runner stage `puck`, then `idle` (5 s) | the original throw; writes `feel-threebody0-puck.json`, `-after-puck.json` |
| 17 | screen-shot `halt` | |
| 18 to 21 | look `collect`, `hand`, `flight`, `disc` | reading 5, pass 1 |
| 22 to 24 | look `materials-1` to `-3` | reading 5, materials |
| 25 | look `stop` | |
| 26, 27 | screen-shot `follow-off`, `state` | reading 6: the pictures of pass 1 in order. Asked for here because a script context does not outlive a level change |
| 28 | facts `read` | the bodies after the throw |
| - | runner stages `leave`, `reenter` | back to the menu and into the range again: all forty setup steps run a second time |
| 29 | facts `read` | the numbers and bodies of the second entry |
| 30 | screen-shot `follow-on` | |
| 31 | look `start` | pass 2 |
| - | runner stage `gate`, then `idle` | second throw: walk to the gate, throw through it, swap; writes `feel-threebody0-gate.json` |
| 32 to 39 | look, the same eight words | reading 5, pass 2 |
| 40, 41 | screen-shot `follow-off`, `state` | reading 6: the pictures of pass 2 in order |
| 42 | facts `read` | the bodies at the end |
| 43 | facts `slots` | reading 2, the wide look; last on purpose |
| - | runner stage `leave` | the session ends as other sessions end |

Why the second entry: in every earlier session the `gate` stage came first after a range entry, at most with script stages before it, and it arrived and swapped each time (MEASURED `logs/hands-off-swap5.txt`, `-killfeed2.txt`, `-listen1.txt`, both entries of each). A gate stage after a keys part and a puck throw in the same entry has never been run. With the leave and the re-entry the gate stage runs as it was measured, and nothing the keys part or the first throw left can reach it.

## What counts as read

A field counts as read when the file is there, the field is there, and its value is not a text starting `ERROR: `. `null` is a reading where the game may answer "nothing" (for example no redeploy actor); the reader marks it `null`. Where these terms make a value a **condition** (listed under reading 6, reading 7 and "must not have changed"), any other value is marked `ERROR` by the reader with the value the terms need. Everything else is **not established** and is reported that way, never filled in. The reader marks such lines `!! ERROR` or `!! MISSING` and ends with exit code 1.

## The readings

### 1. The numbers

File: script 1, `three-body-facts-read` (and script 29 for the second entry).

| field | meaning |
|---|---|
| `mode.max-avatars-per-player`, `mode.initial-avatars-per-player`, `mode.can-recycle-existing-avatars` | the game mode's own numbers |
| `mode.class-name`, `mode.options-string` | the game mode's class and its options string |
| `game-state.max-avatars-per-player` | `GetMaxAvatarsPerPlayer()` on the game state |
| `game-state.max-avatars-by-script-reader` | the same through the script's own reader (bundle 80591) |

Settles: the option text for stage 1 (whether `InitialAvatarsPerPlayer` must be given as well as `MaxAvatarsPerPlayer`, and what the options string looks like today).

**Does not settle the second reading's point 3.** That point asks whether the number can be read at setup step 2, the moment the range pawn exists. This read comes after all forty steps; a value read later cannot show it was readable then. A read through the runner's `-LoadStages` switch would not show it either: step 2 answers at world time 0.0167 s, the range's first frame (MEASURED `logs/range-setup-result.txt` of 2026-12-07, second line, `worldTime`), and a script sent from outside is not answered before that (INFERRED). So point 3 stays open after this run, and its remedy stays what the second reading wrote: the guard keeps today's rule, falls back to it when the number cannot be read, and is measured in the two-body acceptance run. The reader prints step 2's own world time and number of bodies from this session's setup result, as the one reading of "at step 2" there is.

### 2. The player's bodies

Files: script 1 and 2 `read`; script 3 `members`; script 43 `slots`.

| field | meaning |
|---|---|
| `player.avatar-states`, `player.bodies[]` (`index`, `avatar-state`, `avatar-id`, `pawn`, `primary`, `is-active-state`, `in-control`, `is-next`, `alive`, `hidden`, `controller`) | the list as the game holds it |
| `player.in-control`, `player.in-control-index` | the body in control |
| `player.next.first`, `.second`, `.same`, `.body-index` | `GetNextUncontrolledAvatar()` read twice in one call |
| script 2: `player.next.earlier.same`, `.ms-ago` | the same getter a moment apart (about 2.5 s) |
| `player.next.update-kind` | `typeof` of `UpdateNextAvatarState`; the function is never called |
| `members.matches[]` (`key`, `kind`, `has-setter`, `engine-getter`, `holds`), `members.needles` | every member whose name contains NextAvatar or Uncontrolled: name and type only. A getter written in script is named and not read (`holds` says so); `members.engine-getters` and `members.script-getters` count the two kinds |
| `members.lookups[]` | a few full names asked directly (the engine rewrites names; a plain name asked in script reaches the real member) |
| `slots.matches[]` (`path`, `equals`, `plain`, `has-setter`) | any member whose value **is** the next body's avatar state or pawn (the same object) |
| `slots.id-matches[]`, `slots.id-matches-total`, `slots.next-avatar-id` | any number member, on the player state or one level down in a struct, equal to the next body's avatar id. The id is an integer inside a struct (READ bundle 8246 to 8248), so a slot kept as a handle would not be found by object. **Hints only:** a small number can be equal by chance |
| `slots.script-getters-left-alone` | how many getters written in the game's script were counted and not read. A slot kept behind such a getter would not be found by this run |

Settles: the ring order in section 4 of the design (which index is "next" from which body); whether a slot that script can set exists (stage 3: script route or the bridge's copy of the game's store, the owner's question 1). `has-setter` says only that the member's descriptor has a setter; nothing is set, so whether a write would take is **not** shown by this run.

### 3. The dummy

File: script 1 `read`. Fields `others-count`, and for each other player state `others[]`: `bot`, `avatar-states`, `pawns`, `live-pawns`, `hidden-pawns`, `world-pawns-owned`; `primary-avatar-id`, `primary-index`, `active-index`; `loadout.stored` and `loadout.built` (the three array lengths); `bodies[]` with `avatar-id`, `primary`, `is-active-state`, `alive`, `hidden`, `controller`. Also `world-pawns.count`.

This is the design's "the same for one dummy": the list, which body is primary, which is the active one and which has a controller, and the loadout arrays. `controller` is `GetController()` on the pawn, a name the bundle uses on pawns (READ, for example 1942); whether it answers for a bot's pawn in the range is what the run shows, and that line is not counted.

Settles: the baseline for the second reading's point 1 (the dummy will very likely get three bodies too) and for the bot's side of the loadout assert at bundle 80607 to 80609. Stage 1 compares against these numbers; the owner's decision on the dummy's bodies needs them.

### 4. The loadout arrays and the HUD store

File: script 1 `read`.

| field | meaning |
|---|---|
| `loadout.stored.primary-weapons`, `.secondary-weapons`, `.armor` | lengths of `AvatarPrimaryWeapons`, `AvatarSecondaryWeapons`, `AvatarArmor` in the stored `InitialLoadoutState` |
| `loadout.built.*` | the same lengths from the record the game's own builder makes now. **These cannot differ from the number of bodies:** the builder pushes one entry per valid avatar state (READ bundle 80564 to 80572). Only the stored record can show a mismatch. Printed, not counted |
| `hud.store-kind` | whether the HUD store was reached: `object`, or an error text |
| `hud.local-avatar-stores`, `hud.players`, `hud.all-avatar-stores` | the counts in the HUD store |
| `hud.local-active-avatar-id`, `hud.local-primary-avatar-id` (from `hud.rows[]`) | the HUD's active body and primary body for the local player |

The route is the game's own: its script publishes its stores as `global.debug.MobXStore` (READ bundle 183706, 197080 to 197090). `hud.route` is a fixed text naming that route and can never be an error. If the object is not there in the running game, `hud.store-kind` is the error text and the counts are not established; no other route is invented.

Settles: the loadout guards of stage 1 (the "mismatch in length" asserts at bundle 80607 to 80609); the second reading's point 9 (the route to the HUD store, and through it the HUD's active body, or drop stage 2's term).

### 5. The puck's look

Files: pass 1 scripts 18 to 24, pass 2 scripts 32 to 38. A thing counts where it is first seen; pass 2 is the second chance for what pass 1 did not show.

| file and field | meaning |
|---|---|
| `look-collect`: `state.subjects.hand|flight|disc.seen`, `.settled` | whether each thing was seen, and read again after it settled |
| `look-hand|flight|disc`: `subject.class-name` | its class |
| `subject.meshes[]`: `component`, `mesh-asset`, `slot-count`, `slots[]` | each mesh component, its mesh, the number of material slots, the material in each |
| `subject.niagara[]`: `asset`, `colour-parameter`, `user-parameters` | each Niagara component's asset, the value of its `Color` parameter, the list of user parameters if script can list them |
| `look-flight`: `subject.show-trail`, `is-client`, `trail-colour`, `thrower-team`, `ability-team-colour` | the trail: the two gates before the colour is set (bundle 68109 to 68133), the colour it has, and what the game's team colour function gives |
| `look-collect`: `state.trail-samples` | the trail's colour at every change the 10 ms watch sees during the flight |
| `look-materials-<n>`: `materials[]` (`path`, `parent`, `base-material`, `is-instance`, `scalars`, `vectors`, `textures`) | each material met, its parent chain one link per entry, and the parameters each instance overrides |
| `subject.slots-changed-since-first-sight` | whether the game itself swapped a material after the thing appeared |

Settles: the colour levers. Stage 5 (the trail): whether the trail is shown and coloured on this client, with which parameter, and the control value of the second reading's point 5. Stage 6 (the puck itself): whether the meshes carry material instances with a colour parameter at all, to be compared with the owner's pictures in `tools/pending/three-body/reference/`.

### 6. Pictures

Files: `logs/shot-threebody0-<nnn>.png`, in the order asked. The order and labels are in the two `screen-shot-state` files (scripts 27 and 41, field `asked`), one list for each range entry; the reader joins them. Labels `puck hand first|settled`, `puck flight first|settled`, `puck disc first|settled|late` come from the look probe's moments; `puck <i>` is the timed series; `fire +60`, `fire +200` follow the runner's own throw press.

Counts as read: at least one picture file for each of hand, flight and disc **asked for at a moment the look probe saw that thing**. A `fire +` picture follows the press, not a seen projectile, and does not count as a flight picture. **Condition:** the number of picture files equals the number asked for; otherwise the file numbers cannot be matched to the labels. Whether the puck is actually visible in a picture is for a person to judge; the run cannot say it.

Settles: what today's blue puck looks like in each place, as the reference for stages 5 and 6.

### 7. The keys

File: script 7, `three-body-keys-collect`; per-tick rows in scripts 8 to 11.

| case | fields under `cases[].findings` | question |
|---|---|---|
| `second-press` | before the second press: `puck-in-hand-before-second-press`, `hand-before-second-press`, `puck-ability-active-before-second-press`, `throw-running-before-second-press`, `throw-state-before-second-press`. After it: `second-press-put-the-puck-away`, `hand-after-second-press`, `puck-ability-active-after-second-press`, `throw-running-after-second-press`, `throw-state-after-second-press`. Also `puck-in-hand-after-first-press` | what is in hand after one press; does the original put the puck away on a second press; the puck ability and the throw's state before and after |
| `swap-in-hand` | `moment-at-swap-press`, `puck-in-hand-at-swap-press`, `puck-pending-at-swap-press`, `throw-state-at-swap-press`, `puck-ability-active-at-swap-press`, `pressed-before-aiming`, `swap-started`, `swap-body-changed`, `swap-states` | does the swap start when pressed after the puck action and before the aim |
| `swap-in-aim` | `aiming-seen`, `swap-during-aim-started`, `cancel-put-the-puck-away`, `swap-after-cancel-started`, `swap-after-cancel-body-changed` | what becomes of a swap pressed during the aim once the aim is cancelled |
| each press: `cases[].presses[]` | `ticks`, `held-yes`, `held-unreadable`, `first-yes-ms`, `yes-after-release` | `LibSpectreGameplay.IsPlayerActionHeld(pawn, 'DualityEquipment')` at every timer tick of an injected press |

The moment of the swap-in-hand case: the original's throw goes from its `Equipping` state to `Targeting` at the very moment the item reaches its equipped state (READ bundle 16086 to 16116), so the puck may never be in hand while the throw is not yet aiming. The swap is therefore pressed at the first tick the throw's machine is running in `Equipping`, with the puck still on its way to the hand. `moment-at-swap-press` says which moment was caught: `equipping-puck-pending`, `equipping-puck-in-hand`, `puck-in-hand-throw-not-running`, `aiming` (too late) or `none` (the puck never came; then no swap is pressed).

`IsPlayerActionHeld` is the only "held" getter the game's script has (READ: 15 uses, for example bundle 10751); `setup.held-getter-kind` says whether it exists in the running game.

**Conditions** (anything else is an ERROR and the reading does not count):

- `state.why` is `finished`. Any other end (`time-cap`, `could-not-restore`, `player-input-detected`, ...) means not every case ran.
- each case has `ran: true`, was not cut short, and its `restore.base` is `as before`; no case has `left-behind`.
- `pressed-before-aiming` is true. If it is false the swap-in-hand case did not catch a moment before the aim and the second reading's point 7 is not answered.
- `aiming-seen` is true in `swap-in-aim` (without an aim no swap is pressed there).
- the last keys reply's `state.base-now` is `as before`: the range before the throws is as the keys part found it.
- every page of rows the probe holds was fetched (`row-pages` against the pages on disk).

Settles: the control of section 6 (puck key chooses if the puck stays in hand; otherwise the swap-key fallback); the second reading's point 7 (would the fallback take the original swap away); of point 6 only this: whether the getter sees an **injected** press held for 150 ms and for 40 ms, at the probe's timer ticks.

**Does not settle whether a short tap is seen.** The 40 ms press is not shown to be shorter than one fixed tick: the fixed tick rate is not read (the bundle has no use of `GetWorldDeltaSeconds`, `FixedTickRate`, `FixedDeltaSeconds` or `GetFixedDeltaTime`, so no reader for it is known and none is guessed), and `state.ms-per-tick` is the cadence of the probe's own timer, not of the game's fixed tick. That question stays with stage 4 and the owner's own key press.

## What the session must not have changed, and how that is checked

| must hold | where it is read |
|---|---|
| the build is v68 and all forty setup steps ran | `logs/hands-off-threebody0.txt`: the line "Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game". Any other text there is an ERROR |
| the second range entry completed | the transcript's line "reenter: second range entry completed its in-game setup" |
| every setup step answered ok | `logs/range-setup-result-threebody0.txt`: the last line of each of the forty steps ends in `ok` (the step the file numbers 10, counting from 0, shows one FAILED line and then ok in ordinary sessions; the last line counts). The shared file `logs/range-setup-result.txt` carries no mark of its session (today's is from 2026-12-07 20:29). So the command copies it **only if it was written after this run's start**, and the reader takes the copy **only if the transcript has the "v68): 40 setup steps" line**. After the re-entry the file is that of the second entry (INFERRED: each entry's setup writes it anew) |
| a fresh copy of the saved settings was made before the start | the series log's line "fresh copy of the saved settings: N files copied to ..." |
| the owner's key bindings and saved settings are as before | (a) the transcript's line "saved settings unchanged", or a "changed by this run and restored" list that names neither `Input.ini` nor `SpectreSettings.sav` (in earlier sessions only `GameUserSettings.ini` and `Engine.ini` were ever in that list); the reader marks either name as an ERROR. (b) `logs/threebody0-settings-before.txt` and `-after.txt`, the SHA-256 of every file in the two settings folders, taken by the command before and after; the two lists must be identical and must both name the two key files |
| the engine's pictures folder is as before | the series log: the number of files in `%LOCALAPPDATA%\Spectre\Saved\Screenshots` before and after the run (the runner moves this run's pictures out) |
| the keys probe left nothing behind | script 7 and script 12: the conditions of reading 7 |
| nothing was installed | the probes set nothing but their own two records and their own timers; the offline test counts every mutator and setter call on the stand-in and requires zero. Not covered by that count: the picture probe's console command `shot showui`, which the look probe causes (above); and the engine getters `slots` reads, which the stand-in cannot imitate (getters written in script are not run: the offline test plants two that would record a call and requires that neither is called) |
| the session ended as others do | the transcript's "session threebody0 completed" and the game's exit line |

The reader prints all of these in its first block.

## Left out, and why

1. **The count of `TeamNumChanged` events after the projectile's BeginPlay** (asked for in the design's stage 0 list). Counting needs a listener added to the game's own delegate, which is a change. The trail's colour and the thrower's team are sampled instead, every 10 ms, and kept at every change. **That is a substitute and counts no events:** two events inside one 10 ms step, or an event that changes neither value, are not seen. The design's question stays open after this run.
2. **Parameters of a base material that no instance overrides.** Script has no call that lists them.
3. **The list of Niagara user parameters** is tried; if script cannot reach it the field is an error text. The asset names and the value of `Color` do not depend on it.
4. **The owner's own key.** An injected press is not a key press. The second reading's point 6 stays open until the owner presses the key once in a later stage.
5. **Whether a write to a member with a setter takes.** Nothing is written in this run.
6. **The second reading's point 3** (the number at setup step 2) and **the short tap** of point 6: see readings 1 and 7.

## Not established before the run

- Whether each member the probes ask for exists in the running game. That is what the run is for.
- Whether the runner's `puck` stage, thrown where the player stands after the keys part, gives a landed disc. Older sessions show the stage ran, not that a disc appeared; and in those sessions it came after a gate stage, not at the spawn point. Hence pass 2 through `gate`.
- Whether a `gate` stage behaves as measured with the look probe's 10 ms watch and the picture probe running beside it. In the earlier sessions only other script stages came before it.
- Whether the `leave` stage behaves as measured right after a puck throw with no swap in between (in the three sessions read, a `swap` stage and others lay between).
- How long the landed disc stays. In gate stages it stayed registered about 1.3 to 1.5 s, because the stage swaps to the placed body (MEASURED `logs/feel-swap5-gate.json` and `feel-killfeed2-gate.json`, redeploy rows 6450 to 7729). The disc's settled reading is taken at 600 ms and its late picture at 1 s (first version: 1.5 s, which that measure would have missed). If the disc is gone sooner, the first-sight reading is all there is, the watch does not end by `all-read`, and the `stop` word ends it; the reader then shows `settled: false`.
- Whether the keys part changes anything the first throw depends on (a recharge, for example). The keys probe never throws; `restore` and `base-now` record what it saw. The second throw is made in a fresh range entry.
- Whether the test input acts through the owner's bound keys (above).
- `slots` reads reflected members no probe has read before (engine getters and plain fields only): that this is free of effects is INFERRED, and whether the session survives it is not established. If it ends the session, the readings before it are already on disk, but the session's end and the final `leave` are then not as other sessions'.
- The probes' behaviour is tested against a stand-in only (`node --test tools/test-three-body-stage0.cjs`, 15 tests), not against the game. The command was run once against a stand-in for the runner in a scratch folder (nothing of the game started): its checks, the copy of the settings, the two lists, the copy-only-if-newer rule and the reader's start were seen to work there. Its branch for "a game process is running" was not exercised.

## Reading it

`python tools/read-three-body-stage0.py threebody0` (the command runs it and writes `logs/threebody0-readings.txt`). `--full` prints long values and every material parameter.
