# Sprint on v65: a measurement, not yet run

The player's words after ten minutes on v65 (November 29): "sprint seems to not be working". Nothing about
sprint has been measured in a game in any build. This folder holds what was built file-only to measure it in
one unattended session; no game was started for it.

Marks: READ (read in a named file at a named line), MEASURED (a number in a named log), INFERRED (reasoning; from what).

## The game's own chain (READ, runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js)

0. The key. The player's key file binds `UseSprintHold` to LeftAlt and `UseWalkHold` to LeftShift, the reverse of
   the defaults (READ FIRST-PRINCIPLES.md line 1389). `UseSprintHold` and `UseSprintToggle` are exclusive bindings (133830).
1. The ability. `JSGA_Sprint` (19020) and `JSGA_SprintToggle` (19044, extends it). What grants it and what ties it to the
   action is not in the script: no other script line names it (grep, 214175 is only the module load), and no unpacked asset
   under runtime/inspected-assets names `JSGA_Sprint` or `GA_Sprint` in text (grep). So the grant and the input link are native
   or in a binary asset (INFERRED from the two greps).
2. Activation. `K2_ActivateAbility` starts `SprintSM` in `Idle` (19026). The machine leaves on `UseSprintHold` released or
   `UseSprintToggle` pressed (18951-18956).
3. `Idle` -> `Sprinting` on a fixed tick when `SpectreMovement.GetInputVector2D().X >= 0.707` and `canSprint()` (18935, 18965):
   not (IsFiring() and a weapon equipped), `GetViewStateADSFrac() <= 0`, not IsVaulting()/IsJumping(), no tag
   `Ability.Status.Walking`, no tag `Ability.Status.BlockSprint` (18967-18986). `Sprinting` -> `Idle` below 0.675 or when
   canSprint() fails (18886-18896).
4. The tag. `Sprinting` holds `SprintStatusEffect` = `JSGE_SprintSpeed` (18883), which only grants `Ability.Status.Sprinting`
   (45671-45680).
5. The speed. No script line turns that tag into speed (grep of `Sprinting`/`SprintSpeed`: only 18883, 45671-45686, 54996).
   So native movement code reads the tag (INFERRED from the grep). The script-visible speed values are `GetMaxMoveSpeed()`,
   `GetWalkSpeedModifier()`, `GetCrouchSpeedModifier()`, `GetCurrentMaxSpeedModifier()` (38474-38483),
   `SpectreMovement.GroundSpeed` (38480), `GetMovementComponent().GetMaxSpeed()` (82447), the attribute `MaxMoveSpeed` (45630,
   read through the avatar state's `getAttributeValue`, 8318). No sprint speed or sprint modifier getter is named in the bundle (grep `Get*Speed*(`).

Controls (MEASURED, run swap1 on v60, read by scratch script `report-v65/swap1.py`):
- logs/feel-swap1-move-forward.json, `speed`, 1500-2200 ms: max 503.3, median 503.3, 109 rows.
- logs/feel-swap1-move-walk.json, `speed`, 1000-1700 ms (running): median 503.0, max 503.3, 44 rows; 2300-3000 ms (walk held): median 261.1, 44 rows.
- swap1 ran 'move' from the spawn point with no 'gate' (READ logs/hands-off-swap1.txt, stage lines 19:27:20-19:27:46).

## What was built

- tools/run-hands-off-session.ps1: stage `sprint` after `move` (two `Probe` calls, the move recorder): `sprint-out` facing yaw 0
  and `sprint-back` facing yaw 180, each: MoveForward 1 at 700 ms, `UseSprintHold` pressed at 1700 and released at 2900,
  MoveForward 0 at 3300, 4000 ms. Files logs/feel-<Tag>-sprint-out.json and -sprint-back.json. Header: stage list and one
  paragraph. Nothing else changed (git diff: 9 insertions, 1 deletion, the stage-list line).
- mod/probe/sprint-facts.js: reads only. Words `start` (a sample at once, then every 50 ms, at most 400), `collect` (next page) or
  `collect-<n>` (page n), `stop` (ends, answers the report, removes `global.sprintFacts`). Columns per sample:
  `ms, fwd, speed, max-speed, sprinting, walking, block-sprint, sprint-effects, firing, ads, vaulting, jumping, wants-crouch,
  ability, ability-active, machine-active, machine-state`. Once (`overview.once` on page 0): `has-tag` (which tag path ran),
  `classes`, `abilities` (per granted spec: where, input-id, instance names, active, sprint kind), `input-binding`, `speed`.
  Every read is wrapped: a throwing read leaves `error: <60 chars>` in its cell.
- tools/test-sprint-facts.cjs: offline, stand-ins for the body, movement, ability system, sprint instance and machine.

Names the probe uses that the bundle does NOT use, read guarded and reported, never relied on (INFERRED from UE 4.27's
FGameplayAbilitySpec): `NonReplicatedInstances`, `InputID`, `spec.Ability`. Two paths that are not proven in a game: the
script classes as globals under their own names (the pattern of mod/probe/actor-machine-watch.js line 114, itself unmeasured;
a name match on the instance's text is the fallback), and the bundle's `ASpectrePlayerPawn.prototype.hasTag` being present in a
script stage (its body, 8381-8386, is the fallback; `once['has-tag']` says which ran).

## Checks run (file-only)

- `node --test tools/test-sprint-facts.cjs`: 8 tests, 8 pass, 0 fail.
- Ten breaks in scratch copies (scratch `report-v65/breaks.cjs`), each caught: word not cleared (1 test fails), cap 4000 (3),
  sampling every 100 ms (6), a read not wrapped (2), pages of 90000 characters (1), stop keeps the global (1), a write to the
  ability object (1), wrong tag name (1), toggle not told apart (1), timer not cleared at dispose (3).
- PowerShell parser on the runner: 0 errors. The 'sprint' clause run against a stand-in Probe (scratch `sprint-stage-check.ps1`,
  the dry-run harness's own way of taking a clause out): exactly the two calls above.
- tools/tests/runner-stage-dry-run.ps1 (has no case for 'move' or 'sprint'; run as a regression): "dry run finished: 0 problem(s)", 116 ok lines.

## Proposed diagnostic run on v65 (needs the player's go-ahead; one launch)

Stages, at the spawn point as in swap1 (no 'gate'):

    move,
    script:mod/probe/sprint-facts.js:start, sprint,
    script:mod/probe/sprint-facts.js:collect-0, script:mod/probe/sprint-facts.js:collect-1, script:mod/probe/sprint-facts.js:stop,
    aim,
    script:mod/probe/sprint-facts.js:start, sprint,
    script:mod/probe/sprint-facts.js:collect-0, script:mod/probe/sprint-facts.js:collect-1, script:mod/probe/sprint-facts.js:stop,
    leave

'move' first gives v65's own control beside swap1's. 'collect-1' is there in case the record needs a second page; normally
it answers an empty page (rows of plain values are about 60-100 characters, 400 rows under 40,000; INFERRED from the test's
rows). Duration: about 2 x (4.7 s + collect) per 'sprint' (INFERRED from swap1's move timings), inside the facts' 20 s cap; the
second pass starts after 'aim', so its first rows show whether `ads` is still above 0 after five aim cycles and a held aim.
The runner copies the saved settings and puts them back; it has never touched Input.ini (READ FIRST-PRINCIPLES.md 1389): the
player's keys stay as they are.

Alignment: the facts' `ms` starts before the probe. Per pass, F = `ms` of the first row with `fwd >= 0.707` after a row with
`fwd` 0 (the probe's 700 ms). Sprint press = F+1000, release = F+2200 (to one sample, 50 ms).

### Terms (files logs/feel-<Tag>-script-<n>-sprint-facts-collect-0.json, -collect-1.json; logs/feel-<Tag>-sprint-out.json, -sprint-back.json)

- T0 control: feel-<Tag>-move-forward.json `speed` median over 1500-2200 ms is 503.3 +-1; feel-<Tag>-move-walk.json median
  over 2300-3000 ms is 261.1 +-1 (swap1 values). If not, movement itself changed between v60 and v65; judge nothing below.
- T1 granted: `overview.once.classes.sprint` is 'found' and `overview.once.abilities` has an instance with `sprint` 'hold' or 'toggle'.
- T2 active: some row in F+1000..F+2200 has `ability-active` 1 and `machine-active` 1.
- T3 state: some row in F+1100..F+2200 has `machine-state` 'sprinting'.
- T4 tag: every row with `machine-state` 'sprinting' (after its first) has `sprinting` 1 and `sprint-effects` >= 1.
- T5 speed: rows with `sprinting` 1, from 300 ms after the first, have `speed` > 508.3 (run speed + 5); and
  feel-<Tag>-sprint-out.json `speed` median over 2200-2900 ms > 508.3. No original sprint speed is known: only "above run speed" is judged.
- T6 release: rows in F+2400..F+2600 have `sprinting` 0 and `speed` <= 504.3.
- A cell with `error:` in a column a term needs makes that term "not read", not failed. A term is judged on both passes.

### What each outcome names

- T1 fails: the ability is not granted to the possessed body (or its class is not reachable; then `abilities` names what is there).
  The link is the grant, which is native or in a binary asset.
- T1 passes, T2 fails (never active, `machine-state` 'none'): the action does not reach the ability: the native input-to-ability
  link (`input-id` in `once.abilities` shows what the spec carries).
- T2 passes, T3 fails (machine stays 'idle'): canSprint() or the forward input says no. The same rows name which: `fwd` < 0.707,
  `firing` 1, `ads` > 0, `vaulting` or `jumping` 1, `walking` 1, `block-sprint` 1. If `ads` > 0 only in the second pass, the aim
  leaves the view-state progress above 0 and that blocks sprint: the aim fault and the sprint fault are one.
- T3 passes, T4 fails (machine 'sprinting' without the tag or without the effect): the state's effect operation
  (OwnerGameplayEffectOperation, native base USpectreStateGameplayEffectOperation) did not apply JSGE_SprintSpeed.
- T4 passes, T5 fails (tag present, no more speed; `max-speed` unchanged at 503.3): the native movement code that reads the tag.
- T5 and T6 pass on both passes: the game sprints when the action arrives. The fault is between the player's key and the
  action, which a scripted action cannot see (their LeftAlt for `UseSprintHold`; INFERRED, not measurable by this run).

## Open issues

- Nothing here has run in a game; every column's real answer is unknown.
- A state shorter than one sample (50 ms) is not seen; the machine ticks on the fixed tick (18886, 18916).
- Whether there is room at the spawn point for 4.3 s forward at up to sprint speed is not measured; 'sprint-back' brings the body
  back along the same line.
- The dry-run harness has no stage case for 'move' or 'sprint' (READ tools/tests/runner-stage-dry-run.ps1); the check of the new
  clause is a scratch script, not part of the harness.

## Second reading (2026-11-29, file-only)

Reviewed line by line by a second reader: mod/probe/sprint-facts.js, tools/test-sprint-facts.cjs, and the 'sprint' clause of tools/run-hands-off-session.ps1 (1535-1539, header 19 and 42-44).

Confirmed (READ):
- Reads only. Each call is a getter, or a bundle helper whose body only reads: hasTag 8380-8386, getAttributeValue 8319-8324 (GetActorGameplayAttribute plus GetAttributeValue), GetCurrentStateName 24741, IsActive 16725, GetGameplayEffectCount 1179. `new FGameplayTag()` with TagName set is how the bundle builds tags (57557-57563).
- The tag names are real: Ability.Status.{Sprinting, Walking, BlockSprint} (GameplayTags tree 54827, Status 54913, BlockSprint 54925).
- The word is cleared at once (line 64). stop disposes and clears the interval. The tick body is wrapped. The guard follows hit-reaction-watch.js 107-108.
- UseSprintHold is an action mapping (DefaultInput.ini 146). The probe injects actions by name (feel-probe-start.js 125), so the stage's action reaches the game the same way 'move' does with UseWalkHold.
- The runner parses with 0 errors. 'sprint' follows the Probe conventions of 'move': record 'move', face, script, and durationMs equal to the third argument.

Faults found and fixed (sprint-facts.js and test file only):
1. An error whose own text throws could escape the timer. String(e) was called inside the catch blocks of cell, fail and the tick. The fix is a guarded `text(e)` (line 63), used at 90, 93, 145 and 234. New test: "an error whose own text throws stays in its cell and never leaves the timer".
2. collect pages were cut from a record that was still growing. Rows are paged by characters from row 0 on each call. So when collect-0 ran while sampling went on, a later collect-1 started where page 0 now ended, and the rows in between were in neither file. Fix: the first collect ends the sampling, with why 'collected' (st.collect). New test: "the first collect ends the sampling: later pages come from the same record".
- Results: `node --test tools/test-sprint-facts.cjs` gives 10 tests, 10 pass. The original code, rebuilt in scratch (report-v65/sf-old.js), fails exactly the 2 new tests. Each fix removed alone fails its own test (sf-nottext.js, sf-nocollect.js). The ten earlier breaks are still all caught.

Stage list checked against the runner:
- Stages are split on ',' (line 91). A script stage is `script:<file>[:<word>[:<seconds>]]` (300-306). The word must match `^[A-Za-z0-9._-]*$`, so collect-0 is accepted.
- File names are feel-<Tag>-script-<n>-sprint-facts-<word>.json, where n counts every script stage in the run, menu stages included (309-311). With no -MenuStages the numbers are:
  - first pass: 1 start, 2 collect-0, 3 collect-1, 4 stop;
  - second pass: 5 start, 6 collect-0, 7 collect-1, 8 stop.
- 'aim' needs only the range loaded and the starting weapon in hand. It is two Probe calls plus the bridge 'aimstate' command, which is still in LocalRangeBridge.cpp 696. ver60 ran it after 'reenter'.
- Timing (INFERRED from swap1: 'move' took 26.0 s for 22.4 s of probe time, about 0.9 s overhead per probe): 'sprint' is about 11.2 s. That is inside the 20 s cap, and with fix 2 the record ends at collect-0.
- collect-1 normally answers an empty page.

Still open:
- Nothing has run in a game.
- Unverified in the bundle: whether the script classes are reachable as globals; whether GetGameplayEffectCount accepts the script class value; the names NonReplicatedInstances, InputID and spec.Ability (not in the bundle; read guarded).
- Room in front of the spawn after 'move': 'move-crouch' goes forward without coming back. A wall would lower `speed` while `fwd` is 1 and look like a T5 failure. Judge T5 as "not read" when the out-recording's position stops moving while fwd = 1.
