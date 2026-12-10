# Why thrown objects leave their path (reading, 2026-12-09)

Rules kept: file-only. No game, launcher, runner or build was started; no git command that changes the repository.
Files created: this note and `tools/pending/abilities/thrown-objects.patch`. Scratch (sources of a25277c, the patched
copies, the patch): C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\a9555782-56e0-476e-bfc9-a68c8adfcf60\scratchpad\tp.
Marks: READ (file:line or image offset, image-relative, runtime/client-image.bin), MEASURED (a number in a named log),
INFERRED (and from what).

## Short answer

Every thrown object of the game moves on one movement class (table image+0x76617a8) with one fixed-tick interface
table (image+0x7661708, found exactly once in the image). Its simulation is stepped correctly in standalone: the step
uses the main simulated state when that state's +0x31 or +0x32 byte is set (READ 0x30c90c0-0x30c911b). But the routine
that places the actor and its collision on every presentation pass, slot 8 (+0x40) of that table, image+0x30c8950,
reads its position from a second state object, the interpolation copy at [state+0x38], with no test of role or
authority (READ 0x30c89ce-0x30c89d5). In standalone that copy is far from the simulation: up to 71,796 units for the
puck in v30, 34,000 to 70,000 units for the Nano Sphere and Patches today. The bridge's display copy changes exactly one
instruction of that routine so that it reads the main state, and puts it on a projectile's movement component only from
the script ReceiveBeginPlay of four classes (v68 is built with the "#else" list of four, a25277c
tools/LocalProjectilePresentation.h 183). Nano Sphere, Patches, Dazzler, Vector Wall, Pulsefinder's waves and the other
uncovered classes keep the original routine and are drawn, and collide, where the copy is. So the fault is "not on the
list", sitting on top of a copy that is never right in standalone (why the copy is wrong is not established). Glare
Burst's drone is a different kind (an actor state machine) and is not explained by this.

## 1. The display copy as built into v68 (READ)

- Source, a25277c `tools/LocalProjectilePresentation.h`. The v68 build (SPECTRE_PRESENTATION_BUILD 68) compiles the
  `#else` branch, lines 182-261: `projectileBeginClasses` (183) = JS_RedeployThrow_Projectile (the puck),
  JS_GrenadeProjectile, JS_Soldier_FlashProjectile, JS_Soldier_SplinterSubProjectile.
- Install, `installProjectilePresentation` 238-261, called from the `:restoreweapons` command (a25277c
  `tools/LocalRangeBridge.cpp` 758), after `configureLocalProjectileContext`. It (a) checks that slot 8 of the image
  table image+0x7661708 is image+0x30c8950 and makes a verified copy of that routine (`LocalProjectileInterpolateSpec`,
  a25277c `tools/NativeCopyMetadata.h` 856-894: rva 0x30c8950, 0x46a bytes, hash checked, 35 relocations); (b) copies
  the 21-entry table (from table-1) into the bridge's memory, `projectileDisplayTable`, with entry 9 (slot 8) pointing at
  the copy (241-243); (c) for every function object named ReceiveBeginPlay whose outer is one of the four names and whose
  entry is the script thunk image+0x22fded0, swaps the encoded entry at function+0x108 for `localProjectileBegin`
  (244-258). All four or nothing (259-260). Nothing is written into the image.
- The one change in the copy, `tools/LocalNativeCopy.h` (a25277c) in `create`: at +0x85 (image+0x30c89d5) the bytes
  `4c 8b 70 38` (`mov r14,[rax+0x38]`, r14 = the copy) become `49 89 c6 90` (`mov r14,rax`, r14 = the main simulated
  state). Everything else in the routine is the game's.
- The begin hook, `localProjectileBegin` 188-221: runs the game's ReceiveBeginPlay first; then only for actor role 3
  (actor+0x114), Owner (+0x100) whose +0x2c8 is the local player state, or the exact splinter chain (spawner Owner, pawn
  Instigator +0x140); movement = actor+0x310 must have the class table image+0x76617a8 and its interface (+0xf8) must
  still be the image table; state = movement+0x1a8 must exist with +0x31 set. Then it writes movement+0xf8 =
  `projectileDisplayTable+1` (a heap object), logs "Original projectile display selected simulated state", and hands the
  actor to the script for the three explosion classes (`notifyLocalProjectile`, LocalRangeBridge.cpp 355-370).
- Why it was needed: SPECTRE-MERGED.md line 88, "v30 fixed puck presentation by selecting the original main simulated
  projectile state in a verified native interpolation copy", visible/simulated distance at most 0.0000153 units.
  The same v30 log shows what the original routine would have drawn: `logs/puck-display-summary-v30a.txt`
  maxUnusedInterpolatedDistance 71796, last "view" (24166, 3222, -65994) while the puck lay at (1384, -10050, 0)
  (MEASURED). SPECTRE-MERGED.md line 99: v33 did the same for grenades. abilities2/projectiles.md finding 4: without the
  hook "a projectile's actor position was garbage" (pinnacle-flash-v45c: X 61577, Z -65502).
- The class-chain rule already exists in the same file, lines 13-181, compiled only for v61 (`#if
  SPECTRE_PRESENTATION_BUILD==61`): every script ReceiveBeginPlay whose class derives from /Script/Spectre.AbilityProjectile,
  the four still required, ownership by Owner pawn else Instigator pawn. In run ver61 it installed "on 18 of 18 projectile
  classes" (FIRST-PRINCIPLES.md 495, MEASURED there). v61 ended 6.8 s later, before anything was thrown; the project's
  own finding is that v61 and v62 were ended because they wrote into the image's pages (overlap table entries in v61,
  call-site bytes in v62), FIRST-PRINCIPLES.md 874-886 (seven image writers, all ended by a thread at a module's second
  byte; none of 116 loads without such a write). So nothing in the record blames the class-chain selector. It has never
  run with a projectile thrown.

## 2. The failing objects

All are AbilityProjectile actors (probe names end `<<AAbilityProjectile>>`) with `ProjectileMovementComp`; none uses an
actor state machine for its flight. Classes from the bundle (READ; line of the class) and abilities2/projectiles.md
section 1 (whether it has its own ReceiveBeginPlay).

| Object | Script class (bundle line) | Own script ReceiveBeginPlay | On v68's list |
|---|---|---|---|
| Nano Sphere `GAP_Momentum_LightningBall_C` | JS_Momentum_SeekerProjectile 25978, extends JS_BaseProjectile | yes (26115) | no |
| Patches `GAP_Vanguard_Primary_Moving_C` | JS_Vanguard_Primary_Moving 23519, extends JS_BaseProjectile | yes (23650) | no |
| Dazzler | GAP_Vanguard_Secondary 22201, extends JS_Soldier_FlashProjectile | yes, 22217, calls super 22218 | no: its own begin is a separate function object; super does not pass through the hooked object (projectiles.md finding 4) |
| Vector Wall | JS_MovingWall 26199, extends JS_BaseProjectile | yes (26309) | no |
| Recon Wing dagger | JS_Recon_Reveal_Projectile 28572, extends JS_DaggerProjectile 67941 | no; uses the Dagger's (67954) | no |
| Pulsefinder waves `GAP_Primary_Recon_Sensor_Projectile_C` | JS_Recon_Sensor_Projectile 28602, extends JS_BaseProjectile | yes (28781) | no |
| Glare Burst wave `GAP_Recon_Tertiary_Chargeflash_ts_C` | JS_Recon_ChargeFlash_Projectile 28406 | yes (28535) | no |
| Glare Burst drone `BP_Recon_Tertiary_ChargeFlash_C` | JS_Recon_ChargeFlash 30365, an `ASpectreStatefulActor` | n/a | not a projectile |

Measurements (MEASURED unless marked):
- Nano Sphere, v68, `logs/feel-codexability1205q-script-17-early-projectile-flight-report.json` (probe
  `mod/probe/early-projectile-flight.js`, 22 ms samples of actor, `GetMovementStateLocation`, mesh, collision, Velocity):
  at 0 ms all equal (-688,-9203,154); at 28 ms actor = mesh = collision = (21112,-41136,-27395) while the simulation is at
  (-695,-9180,148): 47,491 units apart. Distance per sample (my computation from the file): 47491, 44925, ... minimum
  34310 at 201 ms, 70248 at 507 ms. Velocity (movement.Velocity) is (0,0,0) in every far row. One sample (313 ms) has
  actor = simulation with a non-zero velocity. The simulation itself moves smoothly from the hand toward the dummy.
  Later, v68 run o, `logs/feel-codexability1205o-script-13/14-nano-sphere-facts-*.json` (about 2 s and 5 s after the
  throw, `logs/hands-off-codexability1205o.txt` 55-60): positions (38396,-54476,-35259) and (20827,36618,-35293),
  state Seeking, overlapping []. So it does not come back after the bridge's 750 ms housekeeping pass.
- Patches, v68: `...1205q-script-23-early-projectile-flight-report.json`: 0 and 21 ms on the simulation, from 41 ms
  44,501 units away (19611,-36687,-28329), 62,820 at 507 ms; one sample at 264 ms on the simulation. Run codexstages1205g
  (build v68, hands-off line 1), `logs/feel-codexstages1205g-script-25-patches-lifecycle-facts-report-1.json`
  (probe `mod/probe/patches-lifecycle-facts.js`): at 2001 ms (-685,-9202,154), then every 600 ms X falls about 12,260
  and Y about 35,900, Z stays at about -53,213, and both X and Y jump back by about 131,000 when they pass about +-65,000
  (e.g. X -65232 at 6001 ms, +54549 at 6600 ms). Still alive at 11,402 ms.
- Dazzler (abilities-c.md 146-150): detonation "where" (42431,-43444,-26510), hit-actor null, drift-max 123189 cm, v68
  walk codexcoverage1205m; v65 (-2897,31293,-34366). I did not reread those logs.
- Vector Wall (abilities-b.md 176): drift-max 96076 cm (v65), 82765 cm (v68 m). Not reread.
- Pulsefinder waves (abilities-b.md, Pulsefinder table): four waves at 7808...13809 ms, "drift 72690-87885 cm (both
  builds): the wave's actor is far from its movement position". Not reread.
- Recon Wing dagger (abilities-b.md 105): v65 exploded 11 ms after it appeared with where (0,0,0), no hit actor;
  v68 m exploded 12 ms after it appeared on a crate 85 cm ahead with a real hit (the walk faced a crate). So for the
  dagger the far display is not shown by a v68 number; it is INFERRED from its class not being covered.
- Splinter (`GAP_Soldier_Splinter_C`, on the list through JS_GrenadeProjectile), same run as the Nano Sphere: actor =
  simulation = collision in all 24 rows, 0 to 508 ms, velocity non-zero. This is the control: the covered class stays.
- Glare Burst: the drone `BP_Recon_Tertiary_ChargeFlash_C` stayed in state "none" until the candidate started its
  machine (hands-off-codexability1205o.txt 99; dummy-cm 125, so it is near, not far). The cause recorded in
  abilities-b.md is the machine start in the server-only branch of IS_CLIENT (bundle 30425-30427). Its wave
  `GAP_Recon_Tertiary_Chargeflash_ts_C` lived about 130 ms (seen 538, destroyed 670, same log line 93); where it was
  drawn is not measured.

When and by how much: the actor leaves the simulation between the first and the second or third sample, i.e. within
21-41 ms of first sight (one or two presentation passes after spawn), by 44,000-47,500 units at once, and never returns
for more than a single sample. INFERRED: the first sample is before the first presentation pass of slot 8 on this
component; the jump is the first call of image+0x30c8950 reading the copy.

## 3. What places the actor and its collision (READ, image)

- Callers: phase 6 of the fixed-tick manager, second loop 0x2272b60-0x2272bd2 -> 0x2261f80 (call at 0x2261fe1) ->
  0x2277b40, which calls slot +0x40 of each interface at 0x2277c9c and 0x2277ddb (READ here; the chain from
  tools/pending/sprint/fixed-tick-presentation.md 67). The table image+0x7661708 holds image+0x30c8950 at +0x40 and is
  the only place in the image that points at it (my scan of runtime/client-image.bin).
- The routine image+0x30c8950 (rcx = the interface = movement+0xf8; [rcx+0xb0] = movement+0x1a8 = the state):
  - 0x30c89ce-0x30c89dc: r14 = [state+0x38]; nothing is done if it is null; 0x30c89e2-0x30c8a07 it must be of the state
    class (0x3727870 and the class-chain test). No role, authority or local test chooses the object.
  - 0x30c8a0d-0x30c8a6f: target = r14 Location ([r14+0x128]+8), or a value from 0x3bfbbd0(+0x118)+0x2d0 when that
    applies.
  - 0x30c8966-0x30c89cb: sil = "place the actor", from component virtual +0x580 (image+0x30cc900, which jumps through
    [rip+0x53921a9]+0x5d40; not followed) and state+0x2a4.
  - 0x30c8a80-0x30c8aab: when placing, 0x57887d0(updated component [movement+0xb8], &target, 0, 0, 0): the root
    component, which is the collision sphere for these actors (patches probe "root" is a USphereComponent), goes to the
    copy's location. That is why mesh and collision equal the far actor in every far row.
  - Velocity: zero vector (image+0x8f2adc8, 12 zero bytes) when [r14+0x190] is set (0x30c8ab0-0x30c8ad2); the copy's
    velocity [r14+0x168] when state+0x32/+0x31 or group+0xb9 (0x30c8bca-0x30c8be1); otherwise (target-old)/dt. Written to
    movement+0xcc and the component's +0x218. The zero velocity in every far row fits the first branch (INFERRED).
  - 0x30c8bfd-0x30c8d83: the stop and impact events are taken from the copy ([r14+0x190], [r14+0x1b8], [r14+0x1f8],
    [r14+0x238]) and broadcast through 0x1ab5470. So the copy also decides which stop/impact the actor reports.
- The step, slot +0x38 image+0x30c8700 -> 0x30c8e60: at 0x30c90c0-0x30c911b it steps the main state when state+0x32,
  state+0x31 or group+0xb9 is set, otherwise the copy. This is why `GetMovementStateLocation` (the main state) is right.
- Compare the body's Interpolate image+0x3271ec0 (fixed-tick-presentation.md line 30): it uses the holder itself when
  the pawn's role is not 1. The projectile routine has no such choice: it always draws the copy. On a real client the
  copy is what replication and history fill; here nothing fills it correctly.
- Is the fault "not on the list" or "a state never initialised"? Both layers are real. (a) READ/MEASURED: the classes
  that stay are exactly the hooked ones (Splinter in the same run), the ones that leave are not hooked, and slot 8 reads
  the copy for them. (b) The copy itself is wrong in standalone for every class ever measured (puck v30, Nano, Patches).
  What the copy holds, and why it moves at tens of thousands of units a second and (for Patches) jumps by about 131,000
  (2^17 = 131,072) at about +-65,000, is NOT ESTABLISHED. A wrap at that size would fit a quantised network vector, and a
  remote interpolation clock that never advances is the project's earlier explanation for the body's copy
  (fixed-tick-presentation.md 93-97), but neither was read for projectiles. The bridge's 750 ms pass that marks every
  group local (a25277c LocalRangeBridge.cpp 388-390, period 210) does not cure it: the Nano Sphere is still far at 2 s and
  5 s.

## 4. The repair (proposal; patch written, not built)

The game's own rule is "every component on table image+0x7661708 is drawn by slot 8". The bridge's verified copy of slot
8, with its one reviewed change, is already the accepted stand-in for what the server-fed copy did. The repair is to put
that same copy on every projectile movement the game creates, not on four classes: v61's class-chain selector, in a build
of the v68 line that writes nothing into the image.

`tools/pending/abilities/thrown-objects.patch`, against a25277c (applies cleanly with `git apply --check` to a
`git archive a25277c tools` tree in scratch):
1. `tools/LocalProjectilePresentation.h`: a new switch `SPECTRE_PROJECTILE_DISPLAY_EVERY_CLASS` (default 0) selects the
   existing v61 branch (`#if SPECTRE_PRESENTATION_BUILD==61||SPECTRE_PROJECTILE_DISPLAY_EVERY_CLASS`). With it off the
   build is v68's code unchanged. In the v61 branch's `localProjectileBegin`, the tests are the same, but each decline now
   logs "Original projectile display declined class=<class> actor=..: <which test>" (at most 256 lines), and the
   selection line gains " class=<class>" (its prefix unchanged, so existing readers still match).
2. `tools/build-presentation-candidate.ps1`: switch `-EveryProjectileClass` adds the define, and refuses to build without
   `-Stage` (so the shortcut does not pick it up before its proving run).
Unchanged: the copy of 0x30c8950 and its one change, the image table check, all-or-nothing install, removal, the
three-name hand-off to the script, the 64 bindings.

Not covered by the patch: classes with no script ReceiveBeginPlay in their chain (JS_ARWall_Projectile, Partition;
Vanguard_Primary_Static, the Patches that lands static), and projectiles whose Owner and Instigator are not the local
player's pawn (decline line will show it). Not checked: compilation. A zig `-fsyntax-only` in scratch failed with
"FileNotFound" at line 1 for both the patched and the unpatched (v68) source, so it is the environment, not the patch;
the builder must compile it, and the offline harness `tools/tests/overlap-projectile-harness.cpp` (its v61 part B tests
this selector) should be built once with `-DSPECTRE_PRESENTATION_BUILD=61`.

### One proving run (terms)

Build: `build-presentation-candidate.ps1 -FiringPresentation -Version <next> -Stage -EveryProjectileClass`. One range
entry, the kit walk facing the dummy, `mod/probe/early-projectile-flight.js` started before each throw, with its subject
list widened to the classes below (today it watches four).
1. Bridge log: "Original projectile display initialization installed on N of N projectile classes", N >= 18 (18 in
   ver61), and no "initialization refused".
2. Per object, one line "selected simulated state ... class=<C>" and, in the probe report, actor = simulation and
   collision = actor in every row from 0 to 500 ms (distance < 1 unit; today 34,000-70,000), velocity non-zero while it
   flies:
   Nano Sphere GAP_Momentum_LightningBall_C; Patches GAP_Vanguard_Primary_Moving_C; Dazzler (its GAP class; detonation
   `where` within a few metres of the throw line, today 123189 cm drift); Vector Wall BP_Momentum_LightWall_C (moves 225
   cm/s from 175 cm ahead); Pulsefinder waves GAP_Primary_Recon_Sensor_Projectile_C (drift < 100 cm, today 72690-87885);
   Recon Wing dagger (its GAP class; hit where the crosshair is); Glare Burst wave GAP_Recon_Tertiary_Chargeflash_ts_C.
   A "declined" line for any of them names the test that still fails.
3. Nano Sphere later: `nano-sphere-facts.js` early/late positions within the range and `overlapping` non-empty when it
   passes the dummy.
Must not change for the four working classes (puck, smoke/grenades, flash, splinter and its sub-projectiles): one
"selected simulated state" line per throw as in v68; puck return and redeploy as in the v30 logs; the splinter control
rows (actor = simulation in 24 of 24); explosion hand-off lines "Local projectile event binding" for the three classes;
the session ends by the stage list, not by itself; leaving puts the interfaces back (no "rejected exception").

## Not established

- What the copy at [state+0x38] holds and why it moves (the wrap near 2^17 is an observation, not a reading).
- Whether each newly covered class passes the hook's tests: holder +0x31, actor+0x310 on the same movement class, the
  Owner/Instigator rule for device-spawned waves (Glare Burst and Wave Scan waves have a device as Owner).
- Component virtual +0x580 (image+0x30cc900) was not followed (indirect jump through a pointer table).
- Partition and static Patches: no trigger exists in this patch.
- Glare Burst's drone hang is a state-machine start, separate from this mechanism.
- Hex Barrier, Arc Sentry, Wave Scan's device: outside this question.
