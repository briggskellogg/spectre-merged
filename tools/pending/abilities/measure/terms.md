# Ability measuring, first group (walls, thrown objects and Pulsefinder): terms of the sessions abil1a and abil1b

First written 2026-12-09 evening; changed the same night after the check (READY WITH CHANGES: three blockers and the
lesser findings) and for the two-build comparison. Nothing in this file has been run in the game. It states what the
two sessions do, on the owner's build (v68) and on the staged test build v81, what each reading is, where it lands, what
is written and where, and what is not established. The v68 runs are the baseline against which every later repair of
these eighteen abilities is judged; the v81 runs say whether the display copy for every thrown-object class keeps each
object on its path.

Marks: READ (a file and line), MEASURED (a log or a file made by a test), INFERRED (my conclusion, and from what).

## 1. What the sessions are

- **Two** unattended sessions, each started by its own command, each one start of the game with one range entry. Each
  is run **twice**: first without an argument (the owner's build, the newest completed build; v68 today) and then with
  the argument `81` (the staged test build v81). Four runs in all:

  | purpose | command line (from the live folder) | tag | build |
  |---|---|---|---|
  | walls, baseline | `tools\pending\abilities\measure\run-abil1a.cmd` | `abil1a` | newest completed (v68) |
  | walls, test build | `tools\pending\abilities\measure\run-abil1a.cmd 81` | `abil1a-v81` | v81 |
  | thrown objects and Pulsefinder, baseline | `tools\pending\abilities\measure\run-abil1b.cmd` | `abil1b` | newest completed (v68) |
  | thrown objects and Pulsefinder, test build | `tools\pending\abilities\measure\run-abil1b.cmd 81` | `abil1b-v81` | v81 |

- **The order of the uses in abil1a (the walls):** Prepared Wall (Monark), Partition (Ghostlink), Vector Wall
  (Vector), Smoke Shift (Morrgen), Hyper Dome (Muu), Hex Barrier (Bloom), and **Forcefield last** (Monark again).
  Hex Barrier has no end here (READ walls.md 64). Forcefield's barrier `BP_Forcefield_Barrier_C` probably has none
  either: its shutdown callback is empty and no script line destroys it, its end was never measured (READ
  tools/pending/kits/Remnant.md 384-392 and the check of 2026-12-09); it stands around the body and blocks damage, so
  it would spoil the traces, control shots and shot tests of every wall after it. Both therefore come last, Forcefield
  after Hex Barrier.
- **The order of the uses in abil1b:** Patches, Dazzler (Muu); Recon Wing, Glare Burst, **Pulsefinder** (Umbra);
  Splinter Grenade (Pinnacle); Wave Scan, Arc Sentry (Ryker); then the three uses that leave something behind for good,
  last: **Nano Sphere** (Vector; the sphere lives forever, life 0, READ tools/pending/kits/summary.md 101, 129),
  **Meltdown** (Morrgen; its puddle is aimed 30 cm short of the dummy, under it), **Dead Zone** (Ghostlink; its field's
  machine is never started, so it has no 10 s end, READ summary.md "Dead Zone"; it lands 60 cm short of the dummy).
  Pulsefinder comes after Recon Wing and Glare Burst because a ping it makes would turn Recon Wing into its placed form
  (READ Recon.md 22-30, 37-38) and its sensor carried over into the Glare Burst slot in the earlier walk (READ Recon.md
  314-316, 341); and before the three that leave something, so that its traces and its Detected reading are not met by
  them.
- Started only on the owner's go-ahead; **one go-ahead covers one launch (one build)**. **How:** as a detached process
  with no time cap, e.g. `Start-Process -FilePath cmd.exe -ArgumentList '/c','"<live folder>\tools\pending\abilities\measure\run-abil1a.cmd"' -WindowStyle Minimized`,
  and for the test build `... -ArgumentList '/c','"<live folder>\tools\pending\abilities\measure\run-abil1a.cmd" 81' ...`.
  A time cap, a closed window or a killed process skips the runner's end block, and then the saved settings are not
  put back by the runner (READ runner 2121-2157); the fresh copy the command makes first is then what there is.
- **The argument.** Without it: no `-BuildVersion`, tag `abil1a` / `abil1b`. With a build number N (digits, no leading
  zero; anything else is refused with exit code 2 and nothing written): the runner gets `-BuildVersion N`, the tag is
  `abil1a-vN` / `abil1b-vN`, and every file the command writes is named by that tag. The runner reads the build record
  `runtime/native/build-vN.json` (READ tools/launcher-build.ps1 16-25: a specific version reads the record kept beside
  it, without changing the launch target); the command stops before anything if that record is not there.
- The runner is used as it is: no patch, no `-Force`, no `-Visible`, no `-Overwrite`. No patch goes into the runner or
  the launcher for these sessions.
- **The guards** (the same as `tools/pending/three-body/stage2/run-stage2.cmd`, minus its patch steps): it refuses to
  start if `logs/hands-off-<tag>.txt` exists (exit 1; one line appended to the series log, nothing else); it stops
  before the runner if a game process is running, if a file it needs is missing, or if the fresh copy of the owner's
  saved settings into `runtime/player-settings/<date-time>-before-<tag>/` cannot be made or does not match its
  original by SHA-256; it writes the settings hash lists before and after and compares them; it counts the engine's
  pictures folder before and after; it appends to `logs/series-<tag>.txt` (never overwrites it); files of an earlier
  attempt under the same tag are moved to `<name>.earlier-<n>`, never overwritten.
- **One guard more, found in this round:** the runner removes `logs/feel-<tag>-*.json`, `shot-<tag>-*.png` and
  `blackbox-<tag>-*.bin` of an earlier run before it starts (READ runner 130, 131, 142). For the tag `abil1a` those
  patterns also take in the files of `abil1a-v81`. So the run **without** an argument refuses to start while any
  `logs/feel-abil1a-v*-*.json`, `shot-abil1a-v*-*.png` or `blackbox-abil1a-v*.bin` exists (the same for abil1b). Run the
  baseline first, as the table above says. The run with 81 cannot reach the baseline's files.
- **If the game ends by itself** (the transcript says "ENDED BY ITSELF" or "the game had already ended"), the command
  writes "THE GAME ENDED BY ITSELF: run python tools\read-crash-dump.py latest before any cause is named" into the
  series log, and the reader marks it. No cause is named before that dump is read.
- **Audible.** Both commands pass `-MasterVolume 0.3` so that the sound capture records something (READ runner 86-87;
  memory note: at 0 the recording is silent). The game is then audible in the room at that volume for the session.
  The saved volume setting is not touched (READ runner header 5). If the owner does not want that, the two words
  `-MasterVolume 0.3` and the two `sound-capture.js` stages are removed together; nothing else depends on them.
- Expected length (INFERRED): abil1a about 5.5 minutes, abil1b about 7.5. Basis: start to range loaded 44 s and gate
  13 s (MEASURED `logs/hands-off-codexcoverage1205m.txt` 1, 11, 35-38); one script stage with a 2 s wait took 2.6 s
  (same file 14-17, so about 0.6 s per stage, one sample); fixed waits 141 s (abil1a) and 216 s (abil1b) in the use
  stages plus 3 s after each of the 7 sponsor requests and the restore; 66 and 86 script stages; leave about 40 s (same
  file 120-129). Worst case far longer: every script stage may wait up to 30 s for its reply (READ runner 346) and the
  gate up to 85 s (1687).
- Kit selection takes about 1.5 s here (MEASURED: `since-ms` 1423-1502 in the nine
  `logs/feel-codexcoverage1205m-kit-current-Sponsor_*-select.json`).

## 2. The two builds

- **v68**, the owner's build: the bridge's display copy of the projectile placement routine is put on the
  movement of four projectile classes by name (READ tools/pending/abilities/thrown-objects.md section 1); every other
  thrown object is drawn and collides where the game's interpolation copy is, tens of thousands of units from its
  simulated place (MEASURED there: Nano Sphere 34,310 to 70,248 units in its first 507 ms, Patches 44,501 to 62,820).
  Its bridge log has four "Original projectile display initialization installed class=" lines and "selected simulated
  state" lines without a class.
- **v81**, the staged test build (`runtime/native/build-v81.json`; READ tools/pending/three-body/stage2/terms.md 7-10):
  v68's sources plus `tools/pending/abilities/thrown-objects.patch` (the display copy is selected for every script
  class derived from the game's AbilityProjectile instead of four; each decline is logged "declined class=<C> ...:
  <which test>", each selection "selected simulated state ... class=<C>") and plus the three-body bridge change, which
  acts only on the travel word `threebodies`; these sessions never send it, so for them the travel is v68's (READ
  there). Its bridge log should have one "Original projectile display initialization installed on N of N projectile
  classes" line per range entry.
- **What a pass on v81 means, per thrown object:** in every row of its first 500 ms (the probe's 20 ms timer) the
  actor is within 1 unit of its simulated place (`GetMovementStateLocation`), where v68 shows tens of thousands of
  units. The probe rounds each coordinate to a whole unit, so two equal places can read up to 0.87 apart; 1 unit covers
  that. The reader prints this per class as "within 1 unit in k of n rows of 0-500 ms (all)" or "(NOT all)", and the
  bridge's "selected simulated state ... class=<C>" lines for the same class; a "declined class=<C>" line names the
  test that still fails. A pass says the object is drawn and collides on its path. It says nothing about what the
  object then does (seeking, healing, flashing, revealing): those readings stay as they are in both builds and are
  compared by eye.
- The comparison: `python tools\read-ability-measure.py --compare abil1b abil1b-v81` (and the same for abil1a, whose
  Vector Wall is a thrown object) prints one line per use and thrown-object class with both builds side by side: the
  number of objects, the largest actor-to-simulation distance in the first second and after it, and the rows within 1
  unit in the first 500 ms with PASS or no; then the bridge's projectile display lines of each run.

## 3. Files of this round (none is loaded by the build)

| file | what |
|---|---|
| `mod/probe/ability-measure-run.js` | one use per word, its record in pages; the readings below |
| `mod/probe/ability-measure-kit.js` | writes the sponsor choice for the next stage; reads kit-select's report (unchanged in the fix round) |
| `tools/pending/abilities/measure/run-abil1a.cmd`, `run-abil1b.cmd` | the commands (optional first argument: a build number) |
| `tools/pending/abilities/measure/terms.md` | this file |
| `tools/read-ability-measure.py` | the reader: one line per ability and reading; `--compare` for two tags |
| `tools/test-ability-measure.cjs` | the offline test (probes in a stand-in, the commands, the reader) |

Used as they are: `mod/probe/kit-select.js` (the range's own sponsor request), `mod/probe/screen-shot.js`,
`mod/probe/sound-capture.js`, the runner. No setup step, no bridge, no candidate is changed or sent.

## 4. The stage list (both sessions)

`gate`, `idle` (3 s), `screen-shot.js:follow-on`, `sound-capture.js:start-walls` (abil1b: `start-thrown`),
`ability-measure-run.js:abilities` (the table, kept with the results), then per sponsor:
`ability-measure-kit.js:kit-<sponsor>`, `kit-select.js::3` (empty word, 3 s wait), `ability-measure-kit.js:report`,
and per ability `ability-measure-run.js:use-<ability>:<wait>` followed by `collect-1` to `collect-4`; at the end
`ability-measure-kit.js:restore`, `kit-select.js::3`, `report`, `ability-measure-run.js:state`, `sound-capture.js:stop`,
`screen-shot.js:follow-off`, `screen-shot.js:state`, `leave`. The sponsors in order: abil1a monark, ghostlink, vector,
morrgen, muu, bloom, monark; abil1b muu, umbra, pinnacle, ryker, vector, morrgen, ghostlink.
The use stage's wait is the probe's own `stage-wait-s` (4 s kit wait + lead-in + window + 1.5 s): forcefield 14,
prepared-wall 20, partition 19, vector-wall 17, smoke-shift 24, hyper-dome 28, hex-barrier 19, nano-sphere 17,
patches 21, dazzler 14, recon-wing 16, glare-burst 16, pulsefinder 39, splinter-grenade 15, meltdown 18, dead-zone 20,
wave-scan 23, arc-sentry 17. The commands were generated from the probe's table, and the offline test checks every
wait against it. The runner lines are 3,375 (abil1a) and 4,403 (abil1b) characters before the tag and the build switch
are filled in, under cmd's 8,191.

## 5. How a kit is chosen, where the body stands, how the facing and the hand are checked

- **Kit, by the game's own means.** `ability-measure-kit.js kit-<sponsor>` writes `global.kitSelectConfig={match:...}`
  (the sponsor's asset-name fragment in character codes: the engine rewrites reflected names in script text, READ
  kit-select.js 14-18); the next stage `kit-select.js` makes the sponsor screen's own request
  `pc.ServerSetPlayerManufacture(sponsor)` (READ kit-select.js 4-8, bundle 178163-178170), answered in this client
  by the range setup's stand-in `mod/restore-local-sponsors.js`. The use itself waits up to 4 s for
  `kitSelect.report().complete` AND the possessed body's slot item being the expected class AND that item's charge
  (`GetItemCount`) being at least 1 (the item classes per slot are MEASURED in the nine select files named above;
  Forcefield, Hex Barrier, Patches, Splinter, Wave Scan, Arc Sentry and Dual Amp hold 1 charge there); otherwise it ends
  `kit-not-ready` and presses nothing. The reader also compares each kit report's sponsor with the one asked for by the
  stage before it (`kit-<name>`; for `restore`, the sponsor the session started with, as kit-select reports it), and
  each use's kit reading with the sponsor of its ability.
- **Stand.** Where the runner's `gate` stage leaves the body: walked through the puck gate to the dummy, 395-397 cm
  from it in the last v68 run (MEASURED codexcoverage1205m 38, 141). The probe does not walk. Valid only from 150 to
  700 cm; the reader marks the gate's own distance line INVALID outside that range.
- **Aim.** The probe turns the view to the ability's aim point the way `mod/probe/grenade-effects-1205.js` 185-186 did:
  `LibMath.FindLookAtRotation(eye, point)`, `pawn.ForceViewRotation`, `controller.SetControlRotation`. Aim points:
  `dummy` (its capsule centre): Forcefield, Vector Wall, Nano Sphere, Dazzler, Glare Burst, Pulsefinder.
  `floor-short-N`, on the floor N cm short of the dummy on the line from the eye: 120 for Prepared Wall, Partition,
  Smoke Shift, Hyper Dome, Patches, Recon Wing, Splinter; 150 for Hex Barrier and Arc Sentry; 60 for Dead Zone; 30 for
  Meltdown (its puddle must be under the dummy to show damage, abilities-a.md 80). `floor-beyond-250` for Wave Scan
  (its device fires its waves back toward the thrower, Lookout notes via abilities-c.md 162-164, so they pass the
  dummy). These points are my choice of where to test (INFERRED as useful), not numbers of the game.
- **The facing check, read from the game before the use and again 50 ms before the left press (or before the slot
  key for Forcefield and Pulsefinder):** `pawn.GetActorEyesViewPoint()` (the view the game's own wall targeting reads,
  bundle 1010): `yaw-off` = the view's yaw minus the direction from the eye to the dummy; `aim-off` = the angle between
  the view and the direction to the aim point; also `dummy-off`, the pitch, and the camera manager's yaw as a second
  reading (`camera-yaw-off`). Valid only if |yaw-off| and aim-off are both at most 3 degrees in both reads.
- **The item in hand at the left press** (new): just before the left press the probe reads the game's own reader of the
  equipped item, `pawn.GetPrimaryEquippedItem()` (bundle 18969, as mod/probe/ability-check.js 34 reads it), and records
  it as `in-hand-at-use`. If it is neither the slot's item nor of the expected class, the use is INVALID: Fire went to
  the weapon, and its hit on the dummy would read as the ability's effect. The press is still made and everything is
  recorded. Forcefield and Pulsefinder have no left press and no such check.
- An invalid use is still made and recorded, and every line of it is shown, but the reader marks it `!! INVALID`. The
  view is read again at every moment (`view at ... ms`, shown, not counted).

## 6. One use (mod/probe/ability-measure-run.js), times from K (kit ready)

K: aim; the actor list taken as "before"; the actors earlier uses left standing (`leftovers`, and a set the traces
compare against); the item in hand (start item), whether it is a weapon (not one of the three equipment items) and its
own equip action (`GetItemEquipInputName`); the charge count.
K+300: facing before; traces before the use (the "without" reading); the dummy and the thrower.
Walls with a shot test (all walls but Forcefield and Vector Wall): K+400 control shot (below), K+1350 aim back, K+1650
facing again, K+1700 picture `before`, slot key at T=K+1900. Others: picture `before` at K+400, slot key at T=K+600.
Slot action (`PrimaryEquipment` / `SecondaryEquipment` / `TertiaryEquipment`) pressed at T, released T+150. Abilities
used with the left button (all but Forcefield and Pulsefinder): aim again T+1000, facing T+1050, the item in hand read
and `Fire`+`AbilityConfirm` pressed at U=T+1100, released U+150 (the player's left button sends both, READ
kit-abilities.js 76-81). Forcefield and Pulsefinder: U=T.
At U + each moment (walls.md section 4 names 0.5, 2 and 6 s; per ability in the table, e.g. Vector Wall 0.3/0.6/2/6 s,
Hyper Dome 2/5/12 s, Pulsefinder 0.6/2.6/8/16/31 s): the reading set below and a picture `m<ms>`. Shot test at U+shot.
End at U+window, then every held input released and the record closed.

**Pulsefinder** (`BP_Primary_Recon_HeartbeatSensor_Equipment_C`, the SecondaryEquipment slot of Umbra, MEASURED in
the Recon select file): used on the slot key alone, as the game does (offhand; a left press would fire the pistol,
READ Recon.md 135-147), aimed at the dummy. Its sensor runs 30 s with a wave 0.4 s after the start and then every 2 s
(READ Recon.md 118-127); the window is 32 s so that no wave of it is taken for a later use's own (the reader marks any
wave of `GAP_Primary_Recon_Sensor_Projectile_C` in another use INVALID). Readings: the Detected tags on the dummy over
time (`Ability.Status.Effect.Negative.Detected` and its cue, read every 100 ms), each wave projectile's actor place
against its simulated place (12 waves rowed; the rest counted by class), the census (cone actor, map meshes, a ping if
one appears).

All the time, a 20 ms timer: every new `AAbilityProjectile`: a row `[ms, actor place, simulated place
(ProjectileMovementComp.GetMovementStateLocation), collision component place (CollisionComp or root), velocity,
exploded]` at every timer step for its first second, every 100 ms to 6 s, every 500 ms after (at most 220 rows, 12
projectiles; more are counted by class); first seen, gone, the time and place `bExploded` first reads true. The
ability's state machines (looked for under 25 names the script uses), changes only. Every 100 ms: dummy health and
armour, thrower health and armour, both bodies' tags (changes), the item's count. Every 250 ms: a census of all actors;
each new one is tracked (class, number, first seen, gone, life span, every 500 ms its place with the distance from the
aim point and from the thrower, its state machines), up to 30.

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
  the first hit's class, whether it is one of this use's actors (`own`), whether it is one an earlier use left standing
  (`leftover`, new), component, distance, place.
- walls only, `across`: for each standing actor of the use (not `GC_` cue or `TA_` targeting actors; at most 6) and, for
  spline walls, its middle blocking box: four traces 500 cm long at eye height through it, along the body-to-dummy line
  and across it, each in both directions, on channel 3 and on the Shot channel, with the body and the dummy ignored.
- walls only, `parts`: per standing actor, each primitive component (at most 10): collision enabled, profile, response
  to channel 3 and channel 14, visible, place; and the fields the walls.md reader named, where the actor has them; and
  its state machines.
- the dummy (health, armour, tags), the thrower, the charge count, the view.

### The shot test (walls.md 4.4: the deciding test)
At K+400 (control, without the wall) and at U+shot (through the wall): if the start item is a weapon and not in hand,
its own equip action is tapped (80 ms) and 900 ms allowed; if it is still not in hand the test is skipped with the
reason. Then the view is put on the dummy's centre, the facing read (valid within 3 degrees), `LibTrace.LineTraceShot`
eye-to-dummy read, the dummy's health and armour and every standing actor's health read, `Fire` pressed 60 ms (the
original weapon), and 650 ms later the same reads again. Then the aim goes back to the aim point. Forcefield: no shot
test (the user cannot fire inside it, abilities-c.md 202); Vector Wall: none (it passes the dummy within about 0.8 s).

## 7. What the probes do and do not do

- **Writes into the game, all of them:** the view (ForceViewRotation, SetControlRotation); presses and releases of
  original actions by name through the engine's test input (the same entry as kit-abilities.js 97): the slot actions,
  `Fire`, `AbilityConfirm`, and only for the shot test the start item's own equip action; `global.kitSelectConfig` for
  kit-select.js; the probe's own record under `global.abilityMeasure`. Through the other probes: pictures (`shot showui`
  console command, screen-shot.js 60) and the sound capture. The sponsor change itself is kit-select.js's request,
  answered by the range setup. The pistol shots of the shot tests damage the dummy, and that damage carries into later
  uses (30/0 seen in codexability1205o); the owner should accept these writes knowingly.
- **A dummy killed during the session.** Six landed pistol body shots (25 each, MEASURED in the hitsetup runs) kill a
  fresh dummy, and the wall session's control shots and shot tests can reach six; the thrown objects damage it too.
  The range puts a new dummy in its place about 1.5 s after the kill, with the old body staying for a moment without
  its avatar state (MEASURED in runs deathshow2 and enemy1). The probe therefore takes as the dummy the one that has
  an avatar state and health, never tracks a new dummy as an actor of the ability, and writes the moment a new dummy
  appears into the record (`dummy-replaced`). The reader marks a wall use with such a moment INVALID (its sight, trace
  and shot readings after that moment are of another dummy; the rows are still printed and are read by hand). For a
  thrown use it prints the moment without a mark: the flight readings do not depend on the dummy, and the dummy's
  health, armour and tags after that moment are the new dummy's.
- **The gate and the build.** A gate line other than "arrived; body swapped: True" is an ERROR (the body is then not
  where the session expects it). The reader prints which build the launcher loaded (`logs/launcher-<tag>.txt`); a
  run without a build number must have been loaded from v68, the baseline of the comparison, or it is INVALID.
- **No** setter other than the view, no listener, no wrapper, no spawn, no console command of its own, no
  `defineProperty` (the offline test scans the text for these). It reads members by name.
- **Every press is released on every way out**: the window end, the word `stop`, a step that throws, the body changing,
  the world changing, a press the engine refuses, and a hard end (14 s + window after the word). Tested offline for each.
- **Whether the owner's key bindings matter to these presses is not established.** The probe names no key and binds
  none; no binding changes.
- Every read is wrapped: a missing member gives an `ERROR: <what>: missing` text in its field, never a stopped script;
  the reader marks the line ERROR. Replies are at most 44,000 characters; a record is cut into pages of at most 30,000
  characters; above four pages the probe thins the rows (first 40 of each projectile kept, then every 2nd, 4th, ...)
  and says `trimmed`; at level 4 and 5 it drops the across traces and the parts, and the reader then marks those
  readings `!! MISSING` (never ok).
- The kit probe presses nothing and calls nothing of the game.

## 8. What is written, and where

With the tag `abil1a`, `abil1b`, `abil1a-v81` or `abil1b-v81`: the command's fresh copy
`runtime/player-settings/<date-time>-before-<tag>/`, `logs/series-<tag>.txt` (appended), `logs/runner-<tag>.out/.err`,
`logs/<tag>-settings-before.txt`/`-after.txt`, `logs/<tag>-bridge-offset.txt` (the bridge log's length at the start),
`logs/range-bridge-<tag>.txt` (the part of `logs/range-bridge.log` written during the run, cut out as run-stage2.cmd
does: the offset before, the slice after; if the log is shorter than at the start, the whole file, and the series log
says so), `logs/range-setup-result-<tag>.txt` and `logs/practice-readiness-<tag>.json` (each only if written during the
run), `logs/<tag>-readings.txt`; the runner's transcript `logs/hands-off-<tag>.txt`, one
`logs/feel-<tag>-script-<n>-<probe>-<word>.json` per script stage (READ runner 341-347), recorder copies, the console
at the end; pictures moved to `logs/shot-<tag>-<nnn>.png`; the sound capture `smcapture-<tag without signs>-walls.wav`
/ `-thrown.wav` moved to `logs/`. Nothing into the game image; nothing of this round writes into the two settings
folders (the runner's end block puts back what the game rewrote, and the command compares the hash lists before and
after: `settings compare`).

## 9. The reader

`tools/read-ability-measure.py <tag>` (the command runs it and keeps `logs/<tag>-readings.txt`). A tag `<session>-vN`
is read as that session on build vN. It prints `mark | ability | reading | value`:

- **Session lines:** the build the runner started (`session <tag> starting: build ...`; ERROR if it is not the build
  of the tag); the runner's end (ERROR unless "completed with the game still running": "stopped" and "completed; the
  game had already ended" are ERROR); the game's exit (ERROR for "ENDED BY ITSELF", "no game process was ever seen" or
  an unreadable exit code; then also the line "the game ended by itself: run python tools/read-crash-dump.py latest
  before any cause is named"); the gate (ERROR for "gate result: no result" or no distance; INVALID if its distance
  from the dummy is outside 150 to 700 cm); the runner's settings line; the sound recording (ERROR for "no file was
  found" or a file that could not be moved); the command's settings comparison.
- **Bridge lines** (from `logs/range-bridge-<tag>.txt`; MISSING if it is not there): every "Original projectile display
  initialization installed on N of N projectile classes" line (ok if N of N; for a tag of build 81 or later ERROR if
  there is none; on v68 shown as absent), the "installed class=" lines counted and named (v68 prints four), every
  "initialization refused" line (ERROR), the "selected simulated state ... class=<C>" lines counted per class, the
  ones without a class counted (v68), every "declined class=<C> ...: <reason>" line by class and reason.
- **Kit reports**, each against the sponsor asked by the stage before it (INVALID if another).
- **Per ability:** scheduled, table, end, valid, kit (item, sponsor of the ability, complete, charge at least 1), stand,
  facing-before, facing-at-use, in-hand-at-use (left-button uses), presses, ability-states, charges, each new actor,
  each projectile, **flight-summary** (one line per thrown-object class of the use: number of objects, the largest
  actor-to-simulation distance in 0-1000 ms and after 1000 ms, the rows within 1 unit in 0-500 ms, "all" or "NOT
  all"), for Pulsefinder **detected-on-dummy** (each change of a Detected tag on the dummy, in ms from the use) and
  **waves** (number rowed and not rowed, each wave's first sight and largest distance), **pulsefinder-carry-over**
  (INVALID if a Pulsefinder wave appears in another use), traces before, **leftover-in-the-way** (INVALID if any trace
  before the use first meets an actor an earlier use left standing; the probe flags the actor, and for records without
  the flag the reader matches the class against the use's leftovers), **wall-comparison** (walls: INVALID if the
  body's sight test before the use does not see the dummy: then what the wall changes cannot be read from the traces),
  per moment traces / view / actors / (walls) across and parts / dummy, control-shot and shot-shot (walls), dummy,
  thrower, pictures, sampling, errors, trimmed and leftovers (shown, not counted).
- Marks ok, null, `..`; `!! INVALID`, `!! ERROR`, `!! MISSING` counted; exit code 1 if any. "ok" means the reading is
  there; the reader judges presence and validity only, never whether an ability works.
- `--compare <tagA> <tagB>`: the flight summaries of both runs side by side and the bridge lines of each (section 2).

**What marks a use INVALID**, in one list: the kit (slot item, complete, charge, sponsor), the stand, either facing
read, not the ability's item in hand at the left press, an end other than the window, an input left held, a trace
before the use that first meets an actor an earlier use left standing, a wall whose before sight does not see the
dummy, a Pulsefinder wave in another use; a shot test whose facing was off marks that shot INVALID.

## 10. Offline test (MEASURED 2026-12-09 night: 659 passed, 0 failed)

`node tools/test-ability-measure.cjs`. Runs both probes in a Node vm against a stand-in of the objects they touch with a
fake clock, reads both commands, and runs the reader on records the stand-in produced. Besides the earlier checks
(script size, no console command, listener, defineProperty, spawn or setter but the view; no plain class or sponsor
names; kit words; every wait, sponsor and collect; a full wall use and a full thrown use; facing off; stop; a throwing
step; a body change; a refused press; a wrong kit; a missing member; a record too large; unknown words), the fix round
added: Pulsefinder in the table (slot, aim, no left press, the class decoded from its codes, the window over 30 s) and a
full Pulsefinder use in the stand-in (slot key only, waves rowed and counted, the Detected tag recorded); the order of
both sessions (Forcefield last after Hex Barrier; Pulsefinder after Recon Wing and Glare Burst and before Nano Sphere,
Meltdown, Dead Zone, which are last); the reader's lists in the commands' order; the commands' argument, tag, build
switch, build record check, refusal, game-process check, fresh copy with hash, settings lists, pictures count,
appended series log, bridge offset and slice, crash-dump line, the baseline's refusal while numbered files exist; the
item in hand at the left press (valid and pistol); a charge of 0; a leftover flagged in the traces of a second use;
and in the reader: a game ended by itself, "the game had already ended", a sound with no file, a gate with no result,
gates at 900 and 120 cm, a wrong build, the v81 and v68 bridge lines, a kit report with another sponsor, a use under
another sponsor, a use with no charge, a leftover in the way (with and without the probe's flag), a wall whose before
sight does not see the dummy, the pistol in hand, trimmed readings, Pulsefinder's lines, a carried-over wave, the
flight summary of a drifting and of an on-path object, `--compare`, and the default lists of a numbered tag. Run
against the files as they were before this round (copies in scratch), the same test gives 537 passed and 83 failed:
every blocker and every lesser fix has at least one check that the old behaviour fails (a few new checks are controls
that pass on both). The stand-in is mine: it shows the probes' own logic, not that the game
answers the same way.

Dry runs (2026-12-09 night): both commands, with and without `81`, in copies inside the scratch folder with a stand-in
runner that only writes a transcript, its arguments and bridge lines, and with LOCALAPPDATA pointed at a fake folder.
Seen there: the tags `abil1a`, `abil1a-v81`, `abil1b`, `abil1b-v81`; the runner given `-BuildVersion 81` only with the
argument; 69 and 89 stages in the order above; the fresh copies, settings lists, pictures counts and series logs per
tag; the bridge slice holding only the lines written during the run; the refusals (existing transcript, `x81`, `082`,
a build without a record, the baseline after a numbered run); and the crash-dump line when the stand-in game ended by
itself.

## 11. Not established (open before the run)

- Whether `LibScript`, `LibTrace` (globals at bundle 71398, 71857) and `UPrimitiveComponent`,
  `K2_GetComponentsByClass`, `GetCollisionEnabled`, `GetCollisionProfileName`, `GetCollisionResponseToChannel` answer in
  this client's script context as the bundle uses them. If not, those fields are error texts and the reader marks them.
- Whether `GetPrimaryEquippedItem()` names the ability's item while an ability is equipped here. If it keeps naming the
  pistol, every left-button use is marked INVALID by the in-hand check; the record still holds all its readings.
- Whether the dummy blocks the Visibility channel at all: the gate's shot trace to its chest met "nothing" (MEASURED
  hands-off-codexcoverage1205m 38, 141). If the body's sight test does not see the dummy before the use, every wall's
  comparison is marked INVALID (void), as it should be.
- Forcefield after Hex Barrier: if Hex Barrier is placed and stands between the body and the dummy, Forcefield's before
  traces first meet it and the reader marks Forcefield INVALID (leftover in the way). That is the rule doing its job;
  Forcefield is then measured by its own barrier's parts and its across traces only.
- Whether Pulsefinder's sensor ends at 30 s here, and whether its waves and its Detected tag behave as in the walk
  (Recon.md 135-139). If waves still appear in the next use, the reader marks that use INVALID.
- Whether the camera manager has `GetCameraRotation` here; whether ForceViewRotation holds the view through each
  ability's equip and throw; whether each placed ability accepts the floor points chosen (the v68 walk that failed to
  place Hex Barrier and Arc Sentry faced 109 degrees away, abilities-a.md 28-38, abilities-c.md 188-191).
- Whether the shot test's `Fire` reaches the pistol through the test input when the window has no focus; whether the
  game re-equips the start item by itself after each ability.
- Whether the native vision manager hides anything in standalone; these traces are the game's script tests, not the
  vision manager (walls.md 1, 5). What "see through walls" means to the owner (walls.md 0): these sessions now measure
  both the wall reading and one reveal (Pulsefinder's Detected tag and waves); Wave Scan and Recon Wing are measured
  as thrown objects and their reveal is seen only in the dummy's tags.
- Actors spawned by the control shot are tracked as the use's own (INFERRED minor); the 250 ms census plus pictures may
  stretch the 20 ms timer (the largest gap is recorded, not judged).
- v81 was built and staged by another round (stage2 terms); this round did not read `runtime/native/build-v81.json`
  or run v81. Whether v81 installs on every class, and which classes it declines, is exactly what the v81 runs measure.
