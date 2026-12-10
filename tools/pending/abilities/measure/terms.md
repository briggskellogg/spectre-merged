# Ability measuring, first group (walls and thrown objects): terms of the two sessions abil1a and abil1b

Written 2026-12-09 evening. Nothing in this file has been run in the game. It states what the two sessions do on the
build as the owner has it (v68, no repair), what each reading is, where it lands, what is written and where, and what
is not established. It is the baseline against which every later repair of these seventeen abilities is judged.

Marks: READ (a file and line), MEASURED (a log or a file made by a test), INFERRED (my conclusion, and from what).

## 1. What the sessions are

- **Two** unattended sessions, each started by its own command, each one start of the game with one range entry:
  - `abil1a`, the walls: Forcefield and Prepared Wall (Monark), Partition (Ghostlink), Vector Wall (Vector),
    Smoke Shift (Morrgen), Hyper Dome (Muu), Hex Barrier (Bloom; last, because nothing ends it here, READ
    walls.md 64). Command `tools/pending/abilities/measure/run-abil1a.cmd`.
  - `abil1b`, the thrown objects: Nano Sphere (Vector), Patches and Dazzler (Muu), Recon Wing and Glare Burst
    (Umbra), Splinter Grenade (Pinnacle), Meltdown (Morrgen), Dead Zone (Ghostlink), Wave Scan and Arc Sentry (Ryker).
    Command `run-abil1b.cmd`.
- Started only on the owner's go-ahead; one go-ahead covers one launch. **How:** as a detached process with no time
  cap, e.g. `Start-Process -FilePath cmd.exe -ArgumentList '/c','"<live folder>\tools\pending\abilities\measure\run-abil1a.cmd"' -WindowStyle Minimized`.
  A time cap, a closed window or a killed process skips the runner's end block, and then the saved settings are not
  put back by the runner (READ runner 2121-2157); the fresh copy the command makes first is then what there is.
- The runner is used as it is: no `-Force`, no `-BuildVersion`, no `-Visible`, no `-Overwrite`; the command refuses to
  start if `logs/hands-off-<tag>.txt` exists (exit 1, nothing written) and stops before the runner if a game process
  is running (the same checks as `tools/pending/three-body/stage0/run-stage0.cmd`, whose shape both commands copy).
- **Audible.** Both commands pass `-MasterVolume 0.3` so that the sound capture records something (READ runner 86-87;
  memory note: at 0 the recording is silent). The game is then audible in the room at that volume for the session.
  The saved volume setting is not touched (READ runner header 5). If the owner does not want that, the two words
  `-MasterVolume 0.3` and the two `sound-capture.js` stages are removed together; nothing else depends on them.
- Expected length (INFERRED): abil1a about 5.5 minutes, abil1b about 6.5. Basis: start to range loaded 44 s and gate
  13 s (MEASURED `logs/hands-off-codexcoverage1205m.txt` 1, 11, 35-38); one script stage with a 2 s wait took 2.6 s
  (same file 14-17, so about 0.6 s per stage, one sample); fixed waits 141 s (abil1a) and 177 s (abil1b) in the use
  stages plus 3 s after each sponsor request; 63 and 81 script stages; leave about 40 s (same file 120-129).
  Worst case far longer: every script stage may wait up to 30 s for its reply (READ runner 346) and the gate up to
  85 s (1687). Both stay under twelve minutes unless script replies are slow.
- Kit selection takes about 1.5 s here (MEASURED: `since-ms` 1423-1502 in the nine
  `logs/feel-codexcoverage1205m-kit-current-Sponsor_*-select.json`).

## 2. Files of this round (all new; none is loaded by the build)

| file | what |
|---|---|
| `mod/probe/ability-measure-run.js` | one use per word, its record in pages; the readings below |
| `mod/probe/ability-measure-kit.js` | writes the sponsor choice for the next stage; reads kit-select's report |
| `tools/pending/abilities/measure/run-abil1a.cmd`, `run-abil1b.cmd` | the commands |
| `tools/pending/abilities/measure/terms.md` | this file |
| `tools/read-ability-measure.py` | the reader: one line per ability and reading |
| `tools/test-ability-measure.cjs` | the offline test (probes in a stand-in, the commands, the reader) |

Used as they are: `mod/probe/kit-select.js` (the range's own sponsor request), `mod/probe/screen-shot.js`,
`mod/probe/sound-capture.js`, the runner. No setup step, no bridge, no candidate is changed or sent.

## 3. The stage list (both sessions)

`gate`, `idle` (3 s), `screen-shot.js:follow-on`, `sound-capture.js:start-walls` (abil1b: `start-thrown`),
`ability-measure-run.js:abilities` (the table, kept with the results), then per sponsor:
`ability-measure-kit.js:kit-<sponsor>`, `kit-select.js::3` (empty word, 3 s wait), `ability-measure-kit.js:report`,
and per ability `ability-measure-run.js:use-<ability>:<wait>` followed by `collect-1` to `collect-4`; at the end
`ability-measure-kit.js:restore`, `kit-select.js::3`, `report`, `ability-measure-run.js:state`, `sound-capture.js:stop`,
`screen-shot.js:follow-off`, `screen-shot.js:state`, `leave`.
The use stage's wait is the probe's own `stage-wait-s` (4 s kit wait + lead-in + window + 1.5 s): forcefield 14,
prepared-wall 20, partition 19, vector-wall 17, smoke-shift 24, hyper-dome 28, hex-barrier 19, nano-sphere 17,
patches 21, dazzler 14, recon-wing 16, glare-burst 16, splinter-grenade 15, meltdown 18, dead-zone 20, wave-scan 23,
arc-sentry 17. The commands were generated from the probe's table, and the offline test checks every wait against it.

## 4. How a kit is chosen, where the body stands, how the facing is checked

- **Kit, by the game's own means.** `ability-measure-kit.js kit-<sponsor>` writes `global.kitSelectConfig={match:...}`
  (the sponsor's asset-name fragment in character codes: the engine rewrites reflected names in script text, READ
  kit-select.js 14-18); the next stage `kit-select.js` makes the sponsor screen's own request
  `pc.ServerSetPlayerManufacture(sponsor)` (READ kit-select.js 4-8, bundle 178163-178170), answered in this client
  by the range setup's stand-in `mod/restore-local-sponsors.js`. The use itself waits up to 4 s for
  `kitSelect.report().complete` AND the possessed body's slot item being the expected class (the item classes per
  slot are MEASURED in the nine select files named above); otherwise it ends `kit-not-ready` and presses nothing.
- **Stand.** Where the runner's `gate` stage leaves the body: walked through the puck gate to the dummy, 395-397 cm
  from it in the last v68 run (MEASURED codexcoverage1205m 38, 141). The probe does not walk. Valid only from 150 to
  700 cm.
- **Aim.** The probe turns the view to the ability's aim point the way `mod/probe/grenade-effects-1205.js` 185-186 did:
  `LibMath.FindLookAtRotation(eye, point)`, `pawn.ForceViewRotation`, `controller.SetControlRotation`. Aim points:
  `dummy` (its capsule centre): Forcefield, Vector Wall, Nano Sphere, Dazzler, Glare Burst. `floor-short-N`, on the floor
  N cm short of the dummy on the line from the eye: 120 for Prepared Wall, Partition, Smoke Shift, Hyper Dome, Patches,
  Recon Wing, Splinter; 150 for Hex Barrier and Arc Sentry; 60 for Dead Zone; 30 for Meltdown (its puddle must be
  under the dummy to show damage, abilities-a.md 80). `floor-beyond-250` for Wave Scan (its device fires its waves
  back toward the thrower, Lookout notes via abilities-c.md 162-164, so they pass the dummy). These points are my
  choice of where to test (INFERRED as useful), not numbers of the game.
- **The facing check, read from the game before the use and again 50 ms before the left press (or before the slot
  key for Forcefield):** `pawn.GetActorEyesViewPoint()` (the view the game's own wall targeting reads, bundle 1010):
  `yaw-off` = the view's yaw minus the direction from the eye to the dummy; `aim-off` = the angle between the view and
  the direction to the aim point; also `dummy-off` (3D angle to the dummy), the pitch, and the camera manager's yaw as
  a second reading (`camera-yaw-off`; if that function is missing it is an error text). **Valid** only if |yaw-off| and
  aim-off are both at most 3 degrees in both reads, the stand is in range and the kit is right. An invalid use is still
  made and recorded, and every line of it is shown, but the reader marks it `!! INVALID`. The view is read again at every
  moment (`view at ... ms`, shown, not counted).

## 5. One use (mod/probe/ability-measure-run.js), times from K (kit ready)

K: aim; the actor list taken as "before"; the item in hand (start item), whether it is a weapon (not one of the three
equipment items) and its own equip action (`GetItemEquipInputName`); the charge count; leftovers of earlier uses.
K+300: facing before; traces before the use (the "without" reading); the dummy and the thrower.
Walls with a shot test (all walls but Forcefield and Vector Wall): K+400 control shot (below), K+1350 aim back, K+1650
facing again, K+1700 picture `before`, slot key at T=K+1900. Others: picture `before` at K+400, slot key at T=K+600.
Slot action (`PrimaryEquipment` / `SecondaryEquipment` / `TertiaryEquipment`) pressed at T, released T+150. Abilities
used with the left button (all but Forcefield): aim again T+1000, facing T+1050, `Fire`+`AbilityConfirm` at U=T+1100,
released U+150 (the player's left button sends both, READ kit-abilities.js 76-81). Forcefield: U=T.
At U + each moment (walls.md section 4 names 0.5, 2 and 6 s; per ability in the table, e.g. Vector Wall 0.3/0.6/2/6 s,
Hyper Dome 2/5/12 s): the reading set below and a picture `m<ms>`. Shot test at U+shot. End at U+window, then every
held input released and the record closed.

All the time, a 20 ms timer: every new `AAbilityProjectile`: a row `[ms, actor place, simulated place
(ProjectileMovementComp.GetMovementStateLocation), collision component place (CollisionComp or root), velocity,
exploded]` at every timer step for its first second, every 100 ms to 6 s, every 500 ms after (at most 220 rows, 12
projectiles; more are counted by class); first seen, gone, the time and place `bExploded` first reads true. The
ability's state machines (looked for under 25 names the script uses, e.g. ThrowSM, WallSM, ActorSM; READ bundle
property declarations), changes only. Every 100 ms: dummy health and armour, thrower health and armour, both bodies'
tags (changes), the item's count. Every 250 ms: a census of all actors; each new one is tracked (class, number, first
seen, gone, life span, every 500 ms its place with the distance from the aim point and from the thrower, its state
machines under the same names), up to 30.

**The timer is not the engine's tick.** A script cannot be called once per engine frame without registering something
with the game; the probe registers nothing. Rows are taken at the 20 ms timer; `sampling` gives the count and the
largest gap (each picture costs a frame of about 44 ms, memory note).

### Readings at each moment
- `actors`: each tracked actor: class, number, alive, place, cm from the aim point, cm from the thrower.
- `traces` (the game's own sight and shot tests, both directions): `sight-body-to-dummy` =
  `LibScript.CheckPawnLineOfSightToActor(body, dummy, [], world)` (READ bundle 71203-71226: Visibility channel 3 from the
  pawn's Head socket, true only if the first hit is the target); `sight-dummy-to-body` the same from the dummy's side;
  `vis-forward`/`vis-back` = `LibTrace.LineTraceByCollisionChannel(eye→dummy / dummy head→eye, channel 3)` (71835);
  `shot-forward`/`shot-back` = `LibTrace.LineTraceShot` (71811-71815, the Shot channel GameTraceChannel1). Each gives
  the first hit's class, whether it is one of this use's actors (`own`), component, distance, place.
- walls only, `across`: for each standing actor of the use (not `GC_` cue or `TA_` targeting actors; at most 6) and, for
  spline walls, its middle blocking box: four traces 500 cm long at eye height through it, along the body-to-dummy line
  and across it, each in both directions, on channel 3 and on the Shot channel, with the body and the dummy ignored.
  This is the "from both sides" reading: the session cannot walk the body behind a wall, so the traces are taken from
  both sides instead. The Partition and the Prepared Wall run along the view (READ bundle 1010-1016: the spline is
  traced forward from the eye), so a sight line from the body to the dummy may run along them rather than through
  them; the across traces still cross them.
- walls only, `parts`: per standing actor, each primitive component (at most 10): collision enabled, profile, response
  to channel 3 and channel 14, visible, place; and the fields the walls.md reader named, where the actor has them:
  `WallSM` state, `InterpolatedState` null or present, `WallCollisionEnableIndex`, blocking and distortion boxes (count,
  first and last enabled), `bIsSplineWindingDown`, `HealthComponent.GetCurrentHealth()`, `HitMesh` and
  `ShieldStaticMesh` collision, life span; and its state machines.
- the dummy (health, armour, tags), the thrower, the charge count, the view.

### The shot test (walls.md 4.4: the deciding test)
At K+400 (control, without the wall) and at U+shot (through the wall): if the start item is a weapon and not in hand,
its own equip action is tapped (80 ms) and 900 ms allowed; if it is still not in hand the test is skipped with the
reason. Then the view is put on the dummy's centre, the facing read (valid within 3 degrees), `LibTrace.LineTraceShot`
eye-to-dummy read, the dummy's health and armour and every standing actor's health read, `Fire` pressed 60 ms (the
original weapon), and 650 ms later the same reads again. Then the aim goes back to the aim point, so later pictures are
from the same view. Forcefield: no shot test (the user cannot fire inside it, abilities-c.md 202); Vector Wall: none
(it passes the dummy within about 0.8 s, before the weapon is back in hand; INFERRED from 225 cm/s, summary.md 117).

## 6. What the probes do and do not do

- **Writes into the game, all of them:** the view (ForceViewRotation, SetControlRotation); presses and releases of
  original actions by name through the engine's test input (the same entry as kit-abilities.js 97): the slot actions,
  `Fire`, `AbilityConfirm`, and only for the shot test the start item's own equip action; `global.kitSelectConfig` for
  kit-select.js; the probe's own record under `global.abilityMeasure`. Through the other probes: pictures (`shot showui`
  console command, screen-shot.js 60) and the sound capture. The sponsor change itself is kit-select.js's request,
  answered by the range setup.
- **No** setter other than the view, no listener, no wrapper, no spawn, no console command of its own, no
  `defineProperty` (the offline test scans the text for these). It reads members by name; a reflected property's getter is
  the engine's (INFERRED, as for every earlier probe).
- **Every press is released on every way out**: the window end, the word `stop`, a step that throws, the body changing,
  the world changing, a press the engine refuses, and a hard end (14 s + window after the word). Tested offline for each
  (section 9). An input whose release throws stays listed in `end.still-held` and makes the use invalid.
- **Whether the owner's key bindings matter to these presses is not established** (as three-body stage 0 terms section
  "What the probes do": the test input may act through the key an action is bound to). The probe names no key and binds
  none; no binding changes. The owner's left button carries Fire and AbilityConfirm (DefaultInput.ini 130, 151, READ
  there by stage 0), so a `Fire` press for the shot test may also confirm; with a weapon in hand that does nothing more
  (INFERRED).
- Every read is wrapped: a missing member gives an `ERROR: <what>: missing` text in its field, never a stopped script;
  the reader marks the line ERROR. Replies are at most 44,000 characters; a record is cut into pages of at most 30,000
  characters (fewer if its escaped form would pass 42,000); above four pages the probe thins the rows (first 40 of each
  projectile kept, then every 2nd, 4th, ...) and says `trimmed`.
- The kit probe presses nothing and calls nothing of the game.

## 7. What is written, and where

As in stage 0 (`tools/pending/three-body/stage0/terms.md` "What is written"), with the tag `abil1a` / `abil1b`:
the command's fresh copy `runtime/player-settings/<date-time>-before-<tag>/`, `logs/series-<tag>.txt` (appended),
`logs/runner-<tag>.out/.err`, `logs/<tag>-settings-before.txt`/`-after.txt`, `logs/range-setup-result-<tag>.txt` (only
if written during the run), `logs/<tag>-readings.txt`; the runner's transcript `logs/hands-off-<tag>.txt`, one
`logs/feel-<tag>-script-<n>-<probe>-<word>.json` per script stage (READ runner 341-347), recorder copies, the console
at the end; pictures moved to `logs/shot-<tag>-<nnn>.png`; the sound capture `smcapture-<tag>-walls.wav` /
`-thrown.wav` moved to `logs/` and read by the runner (READ runner 588-599). Nothing into the game image; nothing of
this round writes into the two settings folders (the runner's end block puts back what the game rewrote, and the
command compares the hash lists before and after: `settings compare`).

## 8. The reader

`tools/read-ability-measure.py <tag>` (the command runs it and keeps `logs/<tag>-readings.txt`). It joins each use's
pages by the serial inside them and prints `mark | ability | reading | value`, per ability: scheduled, table, end,
valid, kit, stand, facing-before, facing-at-use, presses, ability-states, charges, each new actor, each projectile
(max actor-to-simulation distance in its first 500 ms and over all rows, max collision-to-actor distance, exploded when
and where), traces before, per moment traces / view / actors / (walls) across and parts / dummy, control-shot and
shot-shot (walls), dummy, thrower, pictures, sampling, errors, and the leftovers of earlier uses (shown, not counted).
Session lines: the runner's end line, the gate result, the runner's settings line, the sound recording, the game's
exit code, the command's settings comparison, every kit report. Marks ok, null, `..`; `!! INVALID`, `!! ERROR`,
`!! MISSING` counted; exit code 1 if any. The reader judges presence and validity only; it says nothing is working.

## 9. Offline test (MEASURED 2026-12-09: 516 passed, 0 failed)

`node tools/test-ability-measure.cjs`. Runs both probes in a Node vm against a stand-in of the objects they touch with a
fake clock. Checks: script size under the bridge limit; no console command, listener, defineProperty, spawn or setter
but the view in either text; no sponsor or item class name in plain text; the kit words and their codes; the table's
17 abilities; both commands (no force switches, refusal of an existing transcript, settings copy and comparison, every
use under its own sponsor, every wait at least the probe's, four collects after each use, sound and pictures on and off,
restore at the end, every probe file present); a full wall use (valid, presses balanced, three moments, the wall seen
by the traces, across traces, wall fields, control shot -9 health, the shot test reads the wall's health, pictures at
the planned moments, all labels lower-case-hyphenated); a thrown use (rows every step in the first second, actor and
simulation apart as in the measured fault, explosion time); facing not followed gives INVALID; `stop` with the left
button held; a step that throws; a body change; a refused press; a wrong kit (nothing pressed); a missing member (error
text, use goes on); a record too large (thinned to at most four pages, each under the reply bound); unknown words; and
the reader on records the stand-in produced (valid, projectile gap, across counts, shot lines, a missing ability, an
invalid use, a missing page; exit codes). The stand-in is mine: it shows the probes' own logic, not that the game
answers the same way.

## 10. Not established (open before the run)

- Whether `LibScript`, `LibTrace` (globals at bundle 71398, 71857) and `UPrimitiveComponent`,
  `K2_GetComponentsByClass`, `GetCollisionEnabled`, `GetCollisionProfileName`, `GetCollisionResponseToChannel` answer in
  this client's script context as the bundle uses them. If not, those fields are error texts and the reader marks them.
- Whether the camera manager has `GetCameraRotation` here (only a second facing reading; if missing, every use gets
  one error line per facing read).
- Whether ForceViewRotation holds the view through an ability's equip and throw; the facing reads show it.
- Whether each placed ability (Hex Barrier, Arc Sentry, Prepared Wall, Partition, Hidden-Grasp-like placements) accepts
  the floor points chosen; the v68 walk that failed to place Hex Barrier and Arc Sentry faced 109 degrees away
  (abilities-a.md 28-38, abilities-c.md 188-191), so these runs are the first aimed ones on v68.
- Whether the shot test's `Fire` reaches the pistol through the test input when the window has no focus (the gate
  stage's `Fire` did throw the puck, MEASURED stage 0 terms 55 via logs/feel-swap5-gate.json); whether the game re-equips
  the start item by itself after each ability (otherwise the probe taps its equip action).
- Whether the native vision manager hides anything in standalone; these traces are the game's script tests, not the
  vision manager (walls.md 1, 5).
- Where Glare Burst's drone stands (READ summary.md 85: PayloadTransform identity without a ping) and whether Wave
  Scan's device appears at all in the ordinary build (abilities-c.md 169): the census records whatever appears.
- Leftovers: Hex Barrier has no end here, Dead Zone's field and the Nano Sphere have none either (summary.md 36-41, 101);
  earlier uses' actors still standing are listed at each use's start, and the traces before each use show whether one
  stands between body and dummy. The Pulsefinder carry-over seen in the old walk does not apply (it is not used).
- What "see through walls" means to the owner (walls.md 0): these sessions measure the wall reading; the reveal reading
  (Pulsefinder, Wave Scan, Recon Wing showing enemies) would need other readings and is not covered.
