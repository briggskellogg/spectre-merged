# Class session abil3: terms (Pinnacle and Morrgen to the end, Monark's two open points)

Written and checked offline only (tools/test-abil3.cjs). Nothing here has run in the game. Labels: MEASURED (file and
field), READ (file and line), INFERRED (and what it rests on). Earlier notes are claims until labelled.

Files: mod/probe/ability-measure3-run.js (the probe: abil2's probe with the shot sequence taken out and the readings
of section 4 added), mod/probe/abil3-forms.js (the first stage: each read the trials need, tried alone),
mod/probe/ability-measure-kit.js and mod/probe/kit-select.js (unchanged: the kits are given the way abil2 gave
them, by the range's own sponsor request), tools/read-abil3.py (the reader), make_abil3_cmd.py and run-abil3.cmd
(made from abil2b's command; `python make_abil3_cmd.py --diff` shows every line that differs). One session, tag
abil3, on v68, the owner's usual build, as abil2a and abil2b ran (logs/launcher-abil2b.txt names v68: MEASURED).

**No session.patch.** The runner and the launcher run this session as they ran abil2a and abil2b: the stage list
goes on the runner's command line, and its `script:` stage takes any file under mod/probe with a word of
`[A-Za-z0-9._-]*` (READ: tools/run-hands-off-session.ps1). Nothing in either file needs to differ, so no patch is
offered (RULES-ADD round 2, point 5).

## 1. Why

abil2b measured Pinnacle's and Morrgen's thrown objects once each (logs/abil2b-readings.txt: MEASURED) and left the
points this session asks: when each Splinter child explodes against when it comes to rest; Flash with the dummy
facing and not facing; Adrena-Link held and released early; Smoke Shift thrown underhand; Meltdown's burn on a
fresh dummy; Hidden Grasp's trigger path; Siphon Wave's drain; the Forcefield barrier after 6.5 s.

## 2. The first stage: each read alone, before the trials

Every engine call form the trials use has run in an earlier game session; none is new. The probe's newer reads are
the same forms on other objects. `mod/probe/abil3-forms.js try` runs each one alone, in its own try, read only,
before any trial, and its reply names each `ok` or `threw`. The reader marks a form that threw ERROR together with
the trials that depend on it.

| try | form | earlier session that ran it | trials |
|---|---|---|---|
| other-body | `pc.PlayerState.getAvatarPawns()`, the other pawn's AvatarState tags, place | the range's own steps call it every session (READ: mod/restore-local-siphon-wave.js, mod/restore-local-buying.js) | adrena-full, adrena-early, siphon-wave, smoke-underhand |
| redeploy | `ps.RedeploySM.GetCurrentStateName()`, `ps.IsRedeployInProgress()`, `ps.GetActiveRedeployActor()` | MEASURED: logs/feel-threebody13-gate.json (mod/probe/through-gate.js 61) | smoke-underhand |
| owner-hidden | `actor.GetOwner()`, `actor.bHidden` | MEASURED: bodyctl1 script 23 (`owner-is-player`); READ: mod/probe/death-facts.js reads bHidden | splinter-grenade (the Proxy actors) |
| hidden-in-game | `component.bHiddenInGame` | READ: matchmove1's probe (`arms-hidden-in-game`) | hidden-grasp (the decal) |
| capsule-radius | `capsule.GetScaledCapsuleRadius()` | MEASURED: the trap watch runs (589.07 on the trap's TriggeredSlowCapsuleComponent) | hidden-grasp |
| control-view | `pawn.GetControlRotation()` (never the controller's: "function is not defined on type") | MEASURED: abil2a/abil2b `control-yaw-off` | every use |
| report-hidden-grasp, report-siphon-wave, report-explosion-actors, grenade-factory | our own steps' `report()` and `attempts` (project script, not an engine form) | READ: mod/restore-local-hidden-grasp.js, -siphon-wave.js, -explosion-actors.js | hidden-grasp, siphon-wave, smoke-underhand |

The game's own uses of the same forms (READ, the script bundle runtime/inspected-assets/.../shipping-bundle.js):
GetOwner at 3976; bHidden at 54249; GetScaledCapsuleRadius at 11869; GetCurrentStateName on a state machine
throughout (for example 13001-13046 for the redeploy machine); the input action 'AltFire' at 12711, 24362 and in the
input scheme at 58854. The Splinter child's script fields (ExplosionTimeAfterProjectileRest and the damage fields,
bundle 68474-68480) are read the way abil2b read `bExploded` on the same objects (MEASURED: abil2b).

## 3. The stages, in order, and every press

78 stages: the runner's gate, idle and leave, and 75 script stages. Every wait is the probe's own table
(`stage-wait-s`, `fresh-wait-s`); `python make_abil3_cmd.py --stages` prints the list.

1. `gate` (the runner's own: through the puck gate to the dummy, the body swapped), `idle` (3 s).
2. Pictures follow on; the sound capture starts (`start-classes`); the probe's table (`abilities`); `abil3-forms try`.
3. Pinnacle (`kit-pinnacle`, the range's sponsor request, `report`): `fresh-dummy-splinter-grenade`, then
   splinter-grenade, flash-front, flash-back, adrena-full, adrena-early, each `use-<name>` then `collect-1` to `-4`.
4. Morrgen: `fresh-dummy-meltdown`, meltdown, hidden-grasp.
5. Monark: siphon-wave, forcefield.
6. Morrgen again: smoke-underhand (last, so that the body its redeploy moves stands in no later trial).
7. The kit the session started with (`restore`, request, `report`); the probe's `state`; the sound capture stops;
   pictures stop following; the picture probe's `state`; `leave` (the runner's own).

**Every press of the session itself** (through the game's test input, `UMTInputBlueprintFunctionLibrary`, press then
release): `PrimaryEquipment`, `SecondaryEquipment`, `TertiaryEquipment` (the slot key of each use, released after
150 ms, except the Adrena-Link uses, where `SecondaryEquipment` is held: see section 4); `Fire` and
`AbilityConfirm` together (the thrown uses: splinter-grenade, flash-front, flash-back, meltdown, hidden-grasp,
siphon-wave), released after 150 ms; `AltFire` alone (smoke-underhand), released after 150 ms; `Fire` at the dummy
every 700 ms, at most 8 times (the fresh-dummy steps, only while the dummy is below 150). The view is turned by the
body's `ForceViewRotation` and the controller's `SetControlRotation` (aiming at each use's point). The runner's own
gate stage (mod/probe/through-gate.js, unchanged, as in abil2) walks by the `MoveForward` and `MoveRight` axes,
presses `DualityEquipment` and `Fire` to throw the puck through the gate and `UseDualitySwap` to swap to the body it
places (READ: the action names in mod/probe/through-gate.js); its leave stage is the runner's own, as in abil2. No key is pressed by any other piece; the forcefield is the slot
key alone. **Every press is released** by the probe at the end of a use, whatever ends it.

## 4. The trials and their readings

| use | kit, slot | aim | moments (ms after the use) | window | reads |
|---|---|---|---|---|---|
| splinter-grenade | Pinnacle, primary | floor 120 cm short of the dummy | 1100, 2400, 5000 | 7 s | each child: first seen, at rest (speed under 1 cm/s), exploded, moved again after rest; the first child's ExplosionTimeAfterProjectileRest and damage fields; a picture every 100 ms from the first child to 1 s after the last explosion with no child still waiting (at most 45); class, name, owner and bHidden of every actor outside BP_/GC_/GAP_/TA_ (the two Proxy actors abil2b saw) |
| flash-front | Pinnacle, tertiary | floor 200 cm in front of the dummy, along its yaw (150 cm from the eye: the dummy faces the body) | 500, 3000, 6000 | 7 s | the flight rows; the explosion's place, its distance and angle from the dummy's facing (the reader computes them); Effect.Flashed on the dummy and on the thrower, tags read every 20 ms; pictures 100, 500, 1500 ms after the explosion |
| flash-back | the same | floor 200 cm behind the dummy | the same | 7 s | the same |
| adrena-full | Pinnacle, secondary, **held** | the dummy | 1000, 3000, 6000, 10000, 13500 | 15 s | the ability's machine (AdrenalineSM) every tick; the key released when every machine has read None for 300 ms after being active (`machine-ended`), at the latest 1.5 s before the window ends (`limit`); the holder's tags and the cue actors; the other body's tags (the speed effect), place and distance before, at each moment and at the end; a picture at 1 s |
| adrena-early | the same | the dummy | 1000, 2500, 4500 | 6 s | the same; the key released 1 s after the heal began (the machine in ApplyAdrenaline, or the tag Adrenaline.Healing), else 4 s after the press (`fallback-no-heal-read`) |
| meltdown | Morrgen, secondary | floor 30 cm short | 1500, 4000 | 20 s | the dummy's health and armour at every change, read every tick (20 ms), on a dummy made fresh first; its Burning tags; the puddle's and every GC_Burning actor's first and last sight |
| hidden-grasp | Morrgen, tertiary | floor 150 cm short | 500, 3000, 11000, 13500 | 15 s | our step's counts before and after (the occupants path `entry-triggered`, the game's `check-overlap-true`); the trap's state, decal hidden and visible, slow capsule's collision and radius, trigger radius, mesh, health, life-span, distance to the dummy at each moment; its states and end; the dummy's Slow tags; pictures at 500, 3000 and 11000 |
| siphon-wave | Monark, tertiary | the dummy | 300, 800, 1600, 3000 | 5 s | our step's counts before and after; the dummy's health; the other body |
| forcefield | Monark, primary (slot key alone) | the dummy | 500, 2000, 4000, 6500, 10000, 20000 | 21 s | the barrier's parts (visible, collision) and its life; pictures at 6500, 10000 and 20000 |
| smoke-underhand | Morrgen, primary, then AltFire | floor 60 cm beyond the dummy | 1500, 4000, 8000 | 16 s | the item in hand at the AltFire press; the projectile classes; the smoke actor; the general explosion step's counts and the grenade factory's attempts before and after; RedeploySM every tick; the other body's place before and at the end |

The Adrena-Link release "at about 1 s" is taken as 1 s after the heal begins, because the machine leaves on release
only from ApplyAdrenaline (READ: bundle 17672-17677, `InputOp.onInputReleased(ActivationInput, ..., exitStateMachine)`
where ActivationInput is the item's own equip input); the reader also gives the time from the press. **Heal:** the
holder carries Cheat.UnlimitedHealth and reads full health in every abil2 use (MEASURED: abil2a and abil2b tags);
no body below full can be had without a change these terms exclude, so the reader prints "not measurable" with that
reason. The dummy is static: Hidden Grasp lands with the dummy inside its trigger radius when it arms, so "the dummy
enters" cannot be made here; the reader says so with the two numbers. Flash "facing toward / away" is made by placing
the grenade in front of or behind the dummy (the dummy is not turned: that would write its state).

## 5. What "complete" means, and what is never counted

The reader prints `ANSWER: COMPLETE` and exits 0 only if **no line is marked !!**: every stage of the command is named
in the transcript in its order and answered; no reply holds an error; every first-stage form read `ok`; every use's
record is whole, ended at its window's end, is valid (facing, kit, in hand), has its moments and pictures, and its
section 4 readings are there. A stage that threw (`error` in its reply), did not run (not in the transcript), or
answered late (the runner's "gave no reply" after 30 s) is marked MISSING or ERROR and is **never counted as read**.
A stage the transcript calls answered whose reply file (`feel-<tag>-script-<n>-...json`, numbered as the runner numbers
script stages: tools/run-hands-off-session.ps1 341-343) is not there is marked MISSING as well, because an error in it
could not be seen (added by the independent check).
Otherwise it prints `ANSWER: NOT COMPLETE` with the count and the first marked lines, and exits 1.

"Complete" says the trials ran and were read. **What each one measured is an outcome, reported by letter, not a
pass:** a child that exploded before it came to rest, a Flashed tag on neither side, a barrier gone before 20 s, no
smoke from the underhand throw, the trap triggered by either path: these are findings, printed with `..` or `ok`.

A pass does **not** establish: anything about a moving enemy (the dummy is static); the heal amount; what the owner
sees on a screen of another size; anything on the two-body or three-body start of later builds (v68 only); the sound
beyond the level at each press mark.

## 6. What could fail falsely

- A picture the game is still writing when the next is asked can be skipped. The probe's "taken" means only that the
  picture command was sent without an error (READ: mod/probe/screen-shot.js, its `take`); a command that threw marks
  the series ERROR, but a file the game did not write is seen only as a count of files that differs from the count
  asked, which the reader prints as `..` (not marked). The 100 ms series asks at most 45; earlier runs wrote 140 files
  at 100 ms (MEASURED: 140 files each of shot-grenade1-* and shot-grenade2-*).
- The flash may explode short of its aim point (a bounce); the reader prints the real distance and angle, so a
  "front" throw that landed behind is visible, not hidden.
- If the heal never shows as a state or tag, adrena-early releases at 4 s and the line says `fallback-no-heal-read`
  (shown, not marked); if the machine never returns to None, adrena-full releases at the limit (shown).
- The siphon step installs on the inventory-ready event after the Monark kit (INFERRED from
  mod/restore-local-siphon-wave.js's subscription); if not installed at the use, the step line is ERROR.
- The meltdown fresh-dummy step needs a weapon in hand after the Morrgen kit; abil2b's did the same and worked
  (MEASURED: abil2b meltdown fresh-dummy `replaced`, 2 shots).
- The command stops before the start if any of the 19 files it depends on (section 3 of make_abil3_cmd.py: the
  probes, the runner, the launcher, the range setup list, six range steps, the readers) differs from when the command
  was made. Several of those files are being changed in the working folder by other work; if one changes before the
  launch, the series file says which and nothing starts. Then `python make_abil3_cmd.py` is run again, its `--check`
  and `node tools/test-abil3.cjs` rerun, and the new hashes are what the go-ahead covers.
- A Splinter child that comes to rest is told from one still in the air by its speed (under 1 cm/s at a 20 ms tick);
  a child that stops for one tick in the air would read as at rest. The rows of each child (every 20 ms for 1 s) are
  in the record to check it.

## 7. What changes in memory only (nothing is saved)

The dummy is damaged and, by the range's own death routine, replaced (fresh-dummy steps, Splinter, Meltdown). The
underhand smoke may redeploy the other body to the smoke (its place is read before and after). Adrena-Link's speed
effect lands on the other body. The kit is put back to the sponsor the session started with. No saved setting, key
binding or save game is written; the command compares the saved settings byte for byte before and after, and hashes
the files the session depends on before and after (section 3 of make_abil3_cmd.py).

## 8. Length

78 stages; the waits add up to about 276 s (ten uses 236 s, two fresh-dummy steps 22 s, five kit requests 15 s, idle
3 s) and about 65 other stages of about 1 s each (abil2b: 57 script stages and 6 uses from 09:38:29 to 09:43:19,
MEASURED: logs/hands-off-abil2b.txt); with the launch (about 45 s in abil2b) and the gate, about 7 minutes. Under
ten minutes, so one session, not two.
