# Aiming: what the owner's recordings show, the path read, and the run that can look for it (2026-11-30 night)

File-only. Nothing was started; no file the owner's build loads was changed; no bridge source was touched.
Marks: READ (file:line, bundle line or image+offset), MEASURED (number from a named log), INFERRED.
"bundle" = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; image = `runtime/client-image.bin`.

## 1. In one paragraph

The owner's button is never the problem: in their own recording every press reached the weapon in 3 to 8 ms
(MEASURED, `logs/aim-watch-1.json`). What goes wrong is the picture. The drawn sight (`pawn.GetADSFrac`, built from
the body's presentation copy) at times stops following the weapon's own aim progress: it stays where it was for
125 to 1,021 ms and then jumps. On the way in that is "the timing to get in is inconsistent"; after a release it
is "stuck in it". In the bridge's own traces of those moments the body's presentation history is not being applied
(history+0x1a50 stands still while frames go on). In every scripted trace we have, that history is applied on
every simulation frame, also when no probe is running. So the scripted tests never met the state in which the
fault lives. Why the owner's session gets into that state is NOT settled offline; the measurement is prepared.

## 2. The owner's recordings, read again

### 2.1 `logs/aim-watch-1.json` (November 28, 14:28, v60, 250 samples a second, right mouse button beside the aim)

MEASURED, every press (scratch `watch_presses.py`; ms after the press or release):

| press at | weapon | weapon first moves / done | sight first moves / full | note |
|---|---|---|---|---|
| 1174 | pistol (still equipping, state 3) | 3 / 200 | 32 / 200 | normal; before any purchase or swap; after 480 ms without input |
| 8187 | heavy rifle, first aim (bought at 6833, ready at 7574) | 4 / 220 | **379 / 379** | sight at 0 for 379 ms, then at 1 in one sample; the field of view followed the weapon all the time |
| 10041 release | rifle | weapon at 0 after 188 | **sight never reached 0**: stood at 0.012 for 704 ms | the last 20 ms of the aim-out were not drawn |
| 10745 | rifle, second aim | 4 / 221 | **125** / 221 | stood at 0.012, then caught up within 30 ms |
| 12492 | rifle, third aim | 4 / 220 | 11 / 215 | normal (226 ms after the last change) |
| 17675 | bolt-action sniper, first aim after the body swap of 17254 | 5 / 300 | **267** / 300 | |
| 19689, 22551 | sniper after a shot | 461, 83 | 477, 95 | the game's own refusal: no aim until about 1.53 s after a bolt-action shot (18622 + 1528, 21105 + 1530) |
| 20555, 26960 | sniper, rifle | 4, 3 | 16, 24 | normal (308 and 138 ms after the last change) |

So the three late sights came after 613, 516 and 421 ms in which nothing had changed; the normal ones after 138 to
480 ms. Body swaps were at 3507 and 4455, the purchase at 6833 (the bridge found the two new weapons at 7250:
`logs/range-bridge.log`, tick 52025750; recording start tick 52018500).

### 2.2 `logs/aim-trace-player-1.tsv` to `-4.tsv` (November 27, 22:06, v60, one row per rendered frame, 240 a second)

MEASURED with `tools/pending/allnight/aim/trace-stalls.py` (a stall = `historyApplied` more than one frame behind
`simulationFrame`; `historyRequested` equals the frame on every row, `groupB8` 1, flags constant):

- player-2 rows 177-422 (737-1758 ms, frames 6538-6601): the aim-in had completed at frame 6537; the release came at
  975 ms; the weapon's progress went 1.000 -> 0.000 by 1158 ms; copy, x and w stayed 1.000 until frame 6602: the
  sight stood fully up for 600 ms after the weapon had finished aiming out. One rendered frame later the copy is 0.000
  (no interpolation: with the remaining fraction 0.18 an interpolation from 1 would have given 0.82).
- player-2 rows 957-1121 (3988-4671 ms): the aim-out was being drawn (copy 0.991, 0.980, 0.968, 0.957 on the four frames
  of step 6740, exactly the interpolation from 1.0 to the step's 0.9564) and from step 6741 on nothing more was
  applied; the weapon went on to 0 and the copy stood at 0.957 for 683 ms.
- player-3 rows 0-53: an idle stall; the aim-in began at 192 ms and was drawn from frame 7121 on (two frames later).
- The other six stalls are with the weapon at rest (0.25 to 1.03 s): nothing to draw.
- player-1 (frames 1287-1807, before the session's first purchase; the owner did not aim): no stall.
- Scripted traces `aim-trace-ver60-1.tsv`, `-2.tsv`, `aim-trace-aim1-1.tsv` to `-3.tsv`: **no stall on any of 10,000 rows**;
  in ver60-1 the 536 rows before 2230 ms and the 372 rows after 6780 ms were taken with no script probe running at all
  (the probe's presses are at 2980..5691 ms; it runs 4.4 s), body idle: applied = frame - 1 on every row.
- The seven quick reversals of player-4 (rows 3750-5230 ms) are all drawn correctly.
- Session timeline (READ `logs/range-bridge.log` 80578-81029): trace 1 at tick 1460094640; the first purchase (two new
  weapons found) at 1460128765; trace 2 at 1460177921 on body 0; the session's first body swap at 1460184203 (6282 ms
  into trace 2: the idle stall 5284-6317 ended 39 ms after it); trace 3 on body 1; trace 4 on body 0.

### 2.3 What lines up, and what does not

- Lines up (MEASURED): every late or stuck sight is a stretch in which the body's history is not applied; before the
  session's first purchase neither session shows one (player-1; the pistol aim at 1174 ms).
- Does not line up: the bridge's 750 ms housekeeping (period exactly 750.0 ms between the "Local history recycled"
  lines; the two freezes of 2.1 ended at 8566 and 10868 ms, the passes were at 8250, 9000, 10500, 11250; the history
  trim itself changes no flag: READ image+0x229ce00); frame rate (240 in both); weapon (pistol, rifle and sniper all
  have unfrozen aims); the button (answered in 3 to 8 ms every time).
- Refuted (MEASURED, 2.2): "the scripted probes' own reads keep the history alive". With no probe it is alive too.
- INFERRED, to be measured: what the owner's session has and no scripted session ever had before these traces is the
  buy menu opened on screen and a purchase made in it, and real devices. A scripted purchase by the same request
  (`first-aim.js give`) and a scripted body swap were followed by normal sights (`firstaim1`, `firstaim2`, `aim1`,
  `aim2`), but the history itself was never traced there without a probe.

## 3. The path from the button to the drawn sight

| link | what it is | read |
|---|---|---|
| a real button | window message -> the engine's viewport -> the controller's InputKey. NOT READ in the image (engine code; focus, capture and double click live here) | - |
| the test input | `UMTInputBlueprintFunctionLibrary[...](pc, action, event)`: image+0x67636b0 finds the first key mapping whose action name matches (0x6763920-0x676393a; which settings object the list belongs to was not read) and calls the controller's table slot +0xc50 with that key, the event, amount 0.0 and gamepad false (0x6763964-0x6763979). For AltFire that key is RightMouseButton in the owner's file (READ, read only: `Input.ini` line 80; line 81 a second mapping to None; AltFireToggle unbound, lines 82-83: aim is hold) | READ |
| key -> action | the game's input scheme (script): `KeyPressedBP` -> `KeyState.press()` -> `PressActions` of the key's output; `release()` releases exactly the actions that were pressed (bundle 57803-57841, 58461-58494). Game's own | READ |
| action -> pending event | the fixed-tick input's callbacks image+0x2268390 (pressed) and 0x2268470 (released): dropped when the action is in the set at input+0x3d8 or there is no manager (input+0x230); else {action index, 1 or 2} appended to the buffer's pending list (buffer+0x38). Game's own | READ |
| one record per rendered frame | image+0x22665e0 (phase 2 of the manager's tick; run here because the bridge's tick copy has the authority jump removed: stand-in). The record starts as a copy of the previous one; each pending event sets or clears its bit in 96 held bits (record+0xd8, 0x2266ab0-0x2266b0b); the events themselves are appended to the record (0x2266b1f-0x2266b62). So a press and a release inside one rendered frame leave the held bit clear and both edges in the record | READ |
| replay as sub-tick steps | image+0x22688f0 -> 0x226f390 -> each object's ProcessSubTickInputStep with the time since the previous record (`tools/pending/sprint/time-slice.md`) | READ there |
| the weapon's aim | script machine `UWeaponADS_SM` (bundle 20733-21099): all four states step in `onProcessSubTickInputStep`, so the progress moves once per rendered frame: `progress += dt / duration` while `Weapon.IsInAltFire()` and CanADS and CanProgressADS (20818-20838); out with `GetADSOutDuration` (20877). Game's own. `IsInAltFire` and how AltFire starts it are native and NOT READ | READ |
| the game's own refusals | CanADS false: no weapon, vaulting, the body swap's cue, weapon state 1 or 2, state 6 unless a script weapon, state 3 unless equipped before and bAllowADSEquip (20635-20669). CanProgressADS false: reload unless bAllowADSReload and the reload's rest is shorter than the aim-in; equip with time left longer than the aim-in; bStopADSOnFire weapons until the next shot is nearer than the aim-in, or an empty clip (20680-20732). Sprint: the sprint machine will not start while the aim fraction is above 0 (18967-18986); nothing in the aim machine asks about sprint, jump or movement | READ |
| the view state's fixed tick | image+0x3455cd0: (1) copies the tick's input records into a step array of the view state (component+0xd0 holder, array +0x140) when the body has the input and the ids match (0x3455d1d-0x3455f44); (2) a native aim progression that runs only when image+0x3443040(weapon) is false (0x34560d0-0x345622f), so not for these weapons (INFERRED from the measured times following the script's rule); (3) lets the accumulator decay when the progress has rested (0x3456430-0x3456501) | READ |
| writing the progress | image+0x345c9e0 (from the weapon's script call, thunk 0x37e8a51): marks the state dirty (+0x98) and its history "something dirty" (+0x2212) when the quantised value changes (0x345cab8-0x345caec) | READ |
| snapshot per step | image+0x22a2ee0 -> 0x22a30d0 (phase 5). When the history's +0x2214 is set and nothing is flagged, the new snapshot is a byte copy of the last (0x22a35f8-0x22a361c, 0x22a4df9). Otherwise each state: dirty -> serialised, its record gets "changed in frame f" (0x22a413b-0x22a4156), except that on an authority history (+0x220d, which is what we are) identical bytes keep the old frame (0x22a4518-0x22a499a); not dirty -> the old record is carried over. Game's own; that our body's history is an authority history is the standalone setup | READ |
| lookup per rendered frame | image+0x22a4f40 (phase 6; stand-in: the tick copy runs it under authority, group+0xb8 forced to 1 by the bridge every 750 ms). It reads the newest snapshot's "latest changed frame" (0x227fa30 -> history+0x20d0). If that is older than the previous snapshot it interpolates nothing and applies the newest once, and only if something changed after the frame last applied (0x22a5613, 0x22a7cf5-0x22a7d0b). Else it interpolates each changed state into its copy and stores the applied frame (0x22a7ce8) | READ |
| the drawn sight | the component's per-frame routine image+0x34557f0 takes x from the copy only and eases w (`logs/investigation-2026-11-27-aim.md`); `GetADSFrac` = x^3 + w(...). The step-start routine is the bridge's verified copy since v60 (stand-in, `tools/LocalAimPresentation.h`). The field of view is not on this path: it followed the weapon during every freeze | READ there |

What the stalls must be, by this reading (INFERRED): during a stall the lookup takes the "nothing changed" exit, so
the snapshots of those steps carry no record with a new changed-frame although the weapon's progress moved; when
the stall ends the copy is set to the current value at once. By the code as read, a change of the aim progress
alone should mark the state and the history and so get its snapshot. It did not, twice in player-2. Which link
fails is not read: the helper that loads a snapshot (image+0x22d8ba0) and several others jump through the run-time
table, and the dirty flags were never recorded.

## 4. What was prepared

| file | what |
|---|---|
| `mod/probe/aim-matrix.js` | the probe (new; 24 KB; header says the words, sets and rows) |
| `tools/test-aim-matrix.cjs` | its offline test: `node --test tools/test-aim-matrix.cjs`, 16 tests pass; 20 of 20 deliberate breaks caught (scratch `break.py`) |
| `tools/pending/allnight/aim/read-aim-matrix.py` | the reader: per press key, delay, in, s-first, s-in, lag; per release out-d, out, s-out, backward steps; flags LATE, STUCK, NOANSWER; a table per situation |
| `tools/pending/allnight/aim/test-read-aim-matrix.py` | its test, 8 pass (`python tools/pending/allnight/aim/test-read-aim-matrix.py`); the node test also runs the reader on the probe's own replies |
| `tools/pending/allnight/aim/trace-stalls.py` | counts the stalls of a bridge aim trace (`--test` for its own check); the numbers of 2.2 |
| `tools/pending/allnight/aim/runner-aimtraceonly.patch` | optional: a runner stage `aimtraceonly` (the bridge's `aimtrace 2000` alone, reads only, no probe of the runner's). Made from a scratch copy; the runner itself was never edited. `git apply --check` passes; the patched copy parses with 0 errors; not run through `tools/tests/runner-stage-dry-run.ps1` |
| `tools/pending/allnight/aim/aimmatrix1-stages.txt` | the stage list of section 5, one line |

The probe presses through the same test input as the runner's `aim` stage. Its reads per frame are those of the
owner's own recorder (sight, view progress, weapon progress, weapon state, the right mouse key) plus the engine frame,
the speed and the sprint tag; `-w` leaves those three out, `-a` adds the older probes' reads as a control. Guards:
standalone range only; nothing sent before 450 ms of a still view and no movement key; a view moved by hand stops
the run and releases everything (not in the sets `swap`, `menu`, `turn`, which move the view themselves); it refuses
beside a running feel probe or first-aim take; it writes nothing to a game object.
Unproven in the game (the facts of each run say what happened): that the `Turn` axis moves the view by the amount
sent; that `TogglePurchaseMenu` opens and closes the buy menu (if it will not close, the run stops with
`menu-left-open`); that `PrimaryWeapon` / `SecondaryWeapon` switch items (the switch agent's `item-switch.js` knows
more); the room to run (6.5 m forward and back, 3.2 m sideways: READ `SPECTRE-MERGED.md` 58; the speed column shows
a body stopped by a wall).

## 5. The discovery run `aimmatrix1` (look only: it decides nothing and changes nothing)

Build as it is (v65, 36 steps), cap 240, one range entry, pistol first, the rifle given before anything else of
its part, no kit walk, no pictures, no sound. About 8.5 minutes with the game closed. Tag `aimmatrix1` is unused (no `logs/hands-off-aimmatrix1.txt`).

The exact command, one line (the stage list alone is also in `aimmatrix1-stages.txt`; silent, no pictures; 77 stages,
waits 338 s, about 8.5 minutes in all):

    powershell -NoProfile -ExecutionPolicy Bypass -File toolsun-hands-off-session.ps1 -Tag aimmatrix1 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/probe/aim-matrix.js:run-stand-w:16,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-stand:16,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-taps:25,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-mid:17,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-fire:17,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-air:10,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-move:23,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-sprint:31,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,aim,script:mod/probe/aim-matrix.js:run-swap:21,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/first-aim.js:give-ar-heavy,script:mod/probe/aim-matrix.js:run-first:9,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-stand:16,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-taps:25,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-mid:17,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-switch:16,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-sprint:31,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-stand-a:16,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-turn:13,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:run-menu:17,script:mod/probe/aim-matrix.js:collect,script:mod/probe/aim-matrix.js:collect-2,script:mod/probe/aim-matrix.js:collect-3,script:mod/probe/aim-matrix.js:dispose,leave

Order: cap 240; pistol: `stand-w`, `stand`, `taps`, `mid`, `fire`, `air`, `move`, `sprint`, then the runner's own `aim`
(the old probe, for comparison), `swap`; `first-aim.js:give-ar-heavy` and at once `first`; rifle: `stand`, `taps`,
`mid`, `switch`, `sprint`, `stand-a`, `turn`; `menu` last; `dispose`; `leave`. Each run is followed by `collect`,
`collect-2`, `collect-3` (a spare page answers "no such page" and is ignored). Waits per set: stand 16, taps 25,
mid 17, fire 17, air 10, move 23, sprint 31, swap 21, first 9, switch 16, turn 13, menu 17 s.
Read with `python tools/pending/allnight/aim/read-aim-matrix.py aimmatrix1`.

Usable when: the transcript has the 36 setup steps; every `run-...` reply has `"started":true`; every first page
has `why` `duration` (the reader prints NOT A FULL RUN otherwise); and the pistol's `stand` trials read as the old
probe does in the same session: delay at most 12 ms, in 196 to 212, s-first at most 45, out 166 to 184, no backward
step (the `aim` stage of this run and of `tscontrol1`: in 200 to 206, out 170 to 175).

**Reproduced** = at least one press flagged LATE (the sight first moves more than 80 ms after the weapon's own
progress; the owner's three cases 121 to 375 ms, their unfrozen aims 11 to 32 ms, every scripted aim so far under
30 ms) or STUCK (the sight still above 0.02 400 ms after the weapon's progress reached 0; the owner's cases 600 to
700 ms; normally the two reach 0 within 20 ms of each other), in a full run, on a press the weapon answered. Then the
set and trial names say where: only `after-menu` -> the buy menu; only in `-w` and not `-a` -> a probe's reads do
matter after all; `stand` everywhere -> rest alone is enough here; `turning` clean where `stand` is not -> a moving
view keeps the picture alive.
**Not reproduced** = no LATE and no STUCK anywhere. Then the difference is in what a script cannot do (the purchase
made in the menu, the real mouse and keys), and the next step is the trace of section 6 in the owner's own session.
Written down either way, as the game's own rules and not as faults: NOANSWER and long delays in `after-shot`,
`during-reload`, `in-air`, `sprint-held`, `after-sprint-release`, `after-switch-*`; whether taps of 30 and 60 ms are
answered at all; the spread of delay and in-time inside each situation (uneven = a spread above 20 ms).

Variant with the bridge's trace (needs `runner-aimtraceonly.patch` applied for the run and `-IdleSeconds 5`):
replace `...:run-stand-w:16` by `...:run-stand-w,aimtraceonly,idle`, the same for `run-first:9` and `run-menu:17`.
`python tools/pending/allnight/aim/trace-stalls.py logs/aim-trace-aimmatrix1-<n>.tsv` then says whether the history
ever stalls in an unattended session with only the quiet probe: every earlier scripted trace says never.

## 6. If a cause is to be found: what the bridge's trace would have to carry (described, not made)

All reads, nothing written; one more group of columns on the existing `aimtrace` rows (`tools/LocalAimTrace.h`),
with `history` = holder+0x78 as today:

- the view state's own flags: holder+0x98 (dirty), holder+0xb4 (the frame its record was last renewed, written by
  the snapshot at image+0x22a4145 / 0x22a3d73 / 0x22a499a), copy+0xb4 (written by the lookup at 0x22a6f00 / 0x22a764e /
  0x22a8169), and whether holder+0x120 (the progress property's owner, what the setter marks) is the holder itself;
- the history's flags: +0x2212, +0x2213, +0x2214, +0x222a; +0x20d0 and +0x2048 (the two snapshots' latest changed
  frame as the lookup last read them);
- the newest snapshot: entries[count-1] +0x00 number, +0x10 size, +0x24 (latest changed frame as the snapshot wrote it);
- once per trace, the states of the group (history+0x180: sparse array, 24-byte elements, state pointer at +8, number
  = [+0x188] - [+0x1b4]) with class names, and per row for each (at most 24) its +0x98 and +0xb4: this names the
  state that changes on every frame in a scripted session and stops changing in the owner's;
- the component's other holder (component+0xd0): +0x98, +0x138 (number of input steps copied this tick); the
  controller's input (controller+0x888): +0xf0, +0xf8, the buffer (+0x248) +0x20 and +0x70.

With these one trace over a stall says which link of section 3 failed. It writes nothing into the image and
nothing into the game's objects.

## 7. Recovery

None designed: no cause is proven, and a recovery by the owner's rule has to name the routine of the game that
is not doing its work. What can be said: the drawn sight is the game's own routine reading the game's own
presentation copy; the stand-ins on that path are the tick copy that runs the client's phases under authority,
group+0xb8, the step-start copy of v60 and the history trim. A change that merely keeps some state of the body
changing every frame would hide the fault and is not a recovery.

## 8. Not read, open

- The window's side of a real button (focus, capture, double click) and the controller's InputKey override.
- `IsInAltFire` / `StartAltFire` (native), and the sets at input+0x3d8.
- Why a change of the aim progress alone did not get its snapshot in player-2 (section 3, last paragraph).
- Which state changes on every frame in scripted sessions.
- Whether an original client drew its own body's sight from the copy as well (left open on November 27).
- `GetScreenSpaceOpticOffsets`: by name length, size and flags it is the const function at image+0x36c66d0, whose
  body is behind the run-time table (INFERRED).

## 9. Scratch (not in the project)

`C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\88bf9b70-7ff8-4353-a345-77c715e55e24\scratchpad\aim`:
listings `lookup-22a4ea0.asm`, `append-22a2ee0.asm`, `viewtick-3455c70.asm`, `rec-22665e0.asm`; `player-<n>.txt` (the
traces row by row), `aim-watch-1.rows.txt`; `watch_presses.py`, `timeline.py`, `stalls.py`, `find_mt2.py`, `bylen.py`
(a hashed name's first three characters after `^` give the plain name's length: (18 bits) >> 1), `refs.py`,
`scan_disp.py`, `break.py`, `run-hands-off-session.patched.ps1`.
