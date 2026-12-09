# abilities-c: Ryker, Muu, Monark (nine items) — read-only audit, 2026-12-09

Reader: abilities-c. Read only; nothing run, no existing file changed. Marks: READ (code/record, file:line),
MEASURED (log file and field), INFERRED (my conclusion, with its basis).

## 0. Sources actually used, and one source the other agent's matrix does not cite

- Baseline nine-kit walks, build v65: `logs/feel-death65b-kit-all-Sponsor_{Lookout,Kit8,Remnant}.json`
  (sound65 copies are byte-size-identical for Lookout and Kit8; same picture).
- **The only ordinary-setup v68 nine-kit walk I found: run `codexcoverage1205m`** (`logs/hands-off-codexcoverage1205m.txt`
  line 11: "NativeLocal, v68: 40 setup steps"; walks `logs/feel-codexcoverage1205m-kit-current-Sponsor_<Kit>.json`).
  The matrix's evidence index does not cite it. In it the body stands 349 cm from the dummy but its view is
  **-109 degrees off the dummy** (transcript lines 240, 251, 262), so throws in that walk do not go toward the dummy.
  The run `codexfollowup1205n` named in the task holds no kit walk (only `first-aim-2` scripts; MEASURED `ls logs`).
- v68 repair runs: `codexstartup1205h` (40-step ordinary startup), `codexstages1205g` (session candidates),
  `codexability1205s` (Hyper Dome ordinary; Wave Scan candidates), `codexability1205q` (early flight).
- v65 candidate runs with sound recordings: `asmlook1` (Ryker), `asmkit81` (Muu), judged in
  `tools/pending/kits/run-asmlook1.md` and `run-asmkit81.md`.
- No screenshot exists for any of my nine items in any run I could find (MEASURED: `ls logs | grep ^shot-` tags are
  aim1, grenade*, death*, listen1, nbase1, swap1, codexmatch*, codexwide1203i, codexability1205o (Glare), etc.; none of
  the runs above). Sound captures exist only for asmlook1 and asmkit81 (`logs/smcapture-asmlook1-{a,b}.wav`,
  `smcapture-asmkit81-{a,b}.wav`), both v65 with a candidate.

## 1. Ryker — Hull Mine (BP_Lookout_Secondary_ProxMine_Equipment_C)

Original (READ, `tools/pending/kits/Lookout.md` 136-153; bundle 35187-35260 re-read by me): throw (2 charges) ->
projectile explodes -> mine actor spawned -> Arming 0.75 s (landing/arming sound) -> Armed (detection cylinder 450 cm)
-> enemy non-clone enters -> Detonating: loop `Lookout_ProxMine`, 3 shockwaves 1 s apart, each `DealEquipmentDamage` 15 on
**every overlapping actor with an ability system** (bundle 35236-35243: no team test in script), shockwave sound +
`MulticastOnCreateShockwave` -> ShuttingDown 2.5 s -> destroyed. Shot while Armed: detonates; shot while Detonating: shuts down.

Stages:
- Throw, projectile, mine spawn: MEASURED working, v68 ordinary (`feel-codexcoverage1205m-kit-current-Sponsor_Lookout.json`
  slot 1: projectile exploded at (-1061,-9201,5) on the floor, `new-classes` has `BP_Lookout_Secondary_ProxMine_Mine_C`).
- Arm -> trigger -> 3 waves -> shutdown -> gone: MEASURED working, v68 ordinary startup
  (`feel-codexstartup1205h-script-14-repair-runtime-status-report.json` hullMine.mines[0].rows: arming 43050, armed 43801,
  detonating 43806 with dummy-in-overlap true at 128 cm, waves at 44851/45851/46851, dummy 100/50 -> 94/41 -> 88/32 ->
  82/23, shutting-down 46851, gone 49351). Same in script 27 (second entry). The step that makes it work is
  `mod/restore-local-hull-mine.js`, which binds the mine's own `ProxMine_ArmedState.onOverlapBegin` to its own
  `AbilityOverlap.OnBeginOverlap` (lines 130-149) and calls the original handler unchanged (line 144). In the manifest
  for v68 (tools/range-setup-manifest.ps1 125). Its own report still says `"candidate":true` (cosmetic label).
- Shockwave visual request: MEASURED requested (`feel-codexstartup1205h-script-13-...collect.json` fx: 3 x
  `NS_Lookout_Secondary_Shockwave_RadialDamage` system-attached at 3124/4132/5140). Not seen on screen (no picture).
- Sounds (arming, loop `Lookout_ProxMine`, shockwave, shutdown): NEVER TESTED in v68. v65 names1 had only the landing
  sound (Lookout.md 161-165). No v68 sound list or recording for this item.
- **Self-damage, MEASURED in the v68 ordinary walk**: in `codexcoverage1205m` Lookout slot 1 (no pistol fired; steps are
  slot key, left press only), the thrower's own health went 100 -> 85 -> 71 -> 57 in step with the dummy 50 -> 35 -> 20
  -> 5 (samples 10705/11205/12205/13205). The body was 349 cm from the dummy and the mine landed beside it. Whether the
  original game hurt the thrower is NOT ESTABLISHED: the script's damage loop has no team test (READ 35236-35243); the
  filter, if any, is native (`OverlappingActorsWithConditionReplicated` or `DealEquipmentDamage`). Nobody has looked.
  The other agent's records do not mention it (codexstartup1205h reports read only the dummy's health).
- Team/clone filter: only the enemy branch MEASURED (mine-team 0, dummy-team 1). Friendly or clone: NEVER TESTED.
- Shoot-to-detonate / shoot-to-shut-down (damage handlers): NEVER TESTED.
- Charges/recharge: NEVER TESTED (Practice charges stay 2 -> 2, MEASURED in every walk).
- Placement turn (`intendedRotation` never assigned, Lookout.md 181-183): cosmetic, not recovered.

Verdict: EFFECT-WORKS (damage chain measured in the ordinary v68 build), with an open, measured question that the
thrower is damaged by his own mine.

## 2. Monark — Siphon Wave (BP_SiphonWave_Equipment_C)

Original (READ, `tools/pending/kits/Remnant.md` 218-255, bundle 31487-31917 / 33108-33322 as cited there): equip
(arc preview + minimap line) -> fire, commit -> anim notify spawns `WaveActor` and `Shoot` at 1600 -> wave machine
'Active' (timer ~1.56 s; live value 1.6) -> on each enemy pawn overlapped: drain `min(20, health-1)`; on the first enemy,
heal **all the owner's living bodies by 40, with overheal stacks above 100**; hit sound to the owner -> leaves glowing
floor marks every 0.05 s (`onFixedTick`, which begins `if (IS_CLIENT) return;`) with a `Remnant_Siphon_Mark` loop ->
hit/missed sound on exit (IS_SERVER) -> 'ShuttingDown' 0.25 s -> destroyed. Cooldown tag `Ability.Cooldown.Remnant.SiphonWave`.

Stages:
- Equip, commit, wave spawned and shot: MEASURED working, v65 and v68 walks (`feel-codexcoverage1205m-kit-current-Sponsor_Remnant.json`
  slot 2: `GAP_SiphonWave_C` seen 15506, destroyed 17354 = 1.85 s; cooldown tag on 15506, off 20508).
- Wave machine Active, drain on the dummy, no stacking, expiry 1.6 + 0.25 s, listener detached: MEASURED working,
  v68 ordinary startup (`feel-codexstartup1205h-script-8/19/32/36-repair-runtime-status-report.json` siphon rows:
  startState Active, currentState gone, listenerDetached true; observations dummy 100->80, 82->62 once per wave, later
  callbacks no change). Made to run by `mod/restore-local-siphon-wave.js` (sets `SiphonOwnerPlayerState` as the sibling
  spawner does, starts 'Active', binds the state's own `OnComponentBeginOverlap`, and turns the box collision on if it
  was off — lines 237-252; the collision switch is the adapter's own step, INFERRED, no sibling line cited for it).
- **Heal on the injured thrower: MEASURED working, in the other agent's own raw files** — contrary to its record.
  Report 19 observation at 4930: thrower's avatar `..._2147480182` health 58 before, 98 after, in the same callback that
  took the dummy 82 -> 62. Report 32/36 at 4865: 57 -> 97. Report 36 second wave at 20370: 97 -> 100. (The thrower was
  injured by his own Hull Mine earlier in the run — see section 1; INFERRED from 58/57 = 100 minus three ~14 hits.)
  `tools/pending/gameplay-repair-20261205.md` 190-191 says "Player bodies stayed at full health; injured healing and
  overheal remain unaccepted": the raw rows contradict the first half.
- Overheal above 100 / heal of the other body: NOT shown. The other body (`..._187`) reads 100 before and after; the
  97 -> 100 case shows no value above 100 in `health`. Whether overheal lives in another attribute was not read.
  NEVER TESTED in any field that could show it.
- Floor marks and their loop: NEVER TESTED; by the script they cannot appear here (`onFixedTick` returns under IS_CLIENT,
  Remnant.md 245-247). No recovery in the build. Presentation missing.
- Hit / miss sounds, the wave's look: NEVER TESTED (no sound list, no recording, no picture in any v68 run).
- In the v68 ordinary walk the dummy was not drained (5 -> 5), but that walk faced -109 degrees away from the dummy, so
  it says nothing either way.
- Charges/recharge: NEVER TESTED (2 -> 2 in every walk).

Verdict: EFFECT-WORKS (drain and owner heal measured in the ordinary v68 build); marks, sounds, overheal missing or untested.

## 3. Muu — Hyper Dome (BP_Vanguard_Tertiary_Pathmaker_Equipment_C; dome `BP_Vanguard_Tertiary_TS_C`)

Original (READ, Kit8.md 188-206; bundle 23127-23238, 23273-23330 re-read): throw -> impact -> dome actor -> ShieldGrow 1 s
(grow sound) -> ShieldActive (script 20 s; live 14 s) with loop `Vanguard_Tertiary_ShieldRecall` -> ShieldShuttingDown
(time-out sound `AKTimeOutEvent`, collision off, health off). Shot to 0 health -> ShieldDestroyed. Blocks/soaks enemy fire
(health 300 live), ignores own team. **Nothing in the script destroys the dome after ShuttingDown** (READ 23205-23217);
`WindDownLifetime` = 2 is declared (23282) but read by no game script (grep: only 23282, 23375, 23489 in that class).

Stages:
- Throw, impact on the floor, dome spawned: MEASURED working, v68 ordinary walk (`codexcoverage1205m` Kit8 slot 2:
  exploded on `SM_TL_Bld_Floor2_511`, overlap actor `BP_Vanguard_Tertiary_TS_C` at 16308).
- Grow 1.0 s -> active 14.0 s -> shutting down, collision 1 -> 0: MEASURED working, v68 ordinary
  (`feel-codexability1205s-script-9-actor-machine-watch-collect-0.json`: two domes, rows 2901 grow / 4005 active /
  17902 shutting-down / 20000 gone, and 23902 / 24902 / 38904 / 41001; facts shield-collision 1 then 0).
- Removal ~2.05 s after shutdown: MEASURED, but it is **the adapter's own end, not a game routine**:
  `mod/restore-local-actor-state-machines.js` 151-166 calls `actor.SetLifeSpan(actor.WindDownLifetime)`. The value is
  authored, the decision to destroy with it is not in the client's script. INFERRED: this is a reconstruction at the edge
  of the owner's rule; the matrix row calls it "verified" without that caveat.
- Sounds (grow, loop, time-out): MEASURED audible only in v65 with the candidate (`run-asmkit81.md` 43-48: loop asked and
  played, recording b ~5 dB louder during active, onset at the shutdown). NEVER TESTED in v68.
- Blocking enemy fire, taking damage, ShieldDestroyed: NEVER TESTED; needs an enemy who shoots (dome ignores own team,
  READ 23298 per Kit8.md).
- "Recall"/redeploy meaning (RecallDecal, puck `RecallSucceededSpawnedActorClass`): not established by anyone.
- Seen: no picture.

Verdict: NEEDS-OTHER-PLAYER (lifecycle measured; its purpose cannot show in the range).

## 4. Muu — Patches (BP_Vanguard_Primary_Equipment_C)

Original (READ, Kit8.md 28-52): thrown moving device (fuse 14.5 s) carries a healing robot `BP_Vanguard_Primary_Aura_TS_C`
(live class, `feel-codexstages1205g-script-24-...report.json`): WindUp 1 s -> Active 9 s (hover and heal loops, team
radius) -> WindDown 2 s -> ShutDown 1.75 s; heals own-team bodies inside; enemies can shoot it down.

Stages:
- Throw, projectile created: MEASURED (v65 and v68 walks, `GAP_Vanguard_Primary_Moving_C`).
- Flight: MEASURED wrong. `feel-codexability1205q-script-23-early-projectile-flight-report.json`: at 41 ms actor
  (19611,-36687,-28329) while simulation is (-698,-9173,147); `feel-codexstages1205g-script-25-...report-1.json` Z 154
  -> -52394.88 -> -53210.84. v68 walk drift-max 89587 cm.
- Robot spawn, attachment, machine, heal, sounds, end: MEASURED absent (`"aura":null` in 16 rows of script 25 page 1;
  no robot class in any walk). Cause READ (Kit8.md 60-78): the server half of `JS_Vanguard_Primary_Moving.ReceiveBeginPlay`
  that spawned the robot is stripped; the robot's machine start too. Recovery: written as a sibling-idiom proposal in
  Kit8.md 89-100; nothing in the build or as a candidate; the attachment recipe is unknown.
- Seen/heard: nothing.

Verdict: BROKEN.

## 5. Muu — Dazzler (BP_Vanguard_Secondary_Equipment_C)

Original (READ, Kit8.md 116-129): steered drone for 1 s following the thrower's view, then a flash (`Effect.Flashed`) on
all pawns with sight in its radius, allies included; poof sound.

Stages:
- Throw, projectile, fuse detonation at ~1.08 s: MEASURED (v65, v68 walks).
- Place of detonation: MEASURED wrong in every walk. v68 ordinary walk `codexcoverage1205m` Kit8 slot 1: `where`
  (42431,-43444,-26510), `hit-actor` null, drift-max 123189 cm; v65 death65b: (-2897,31293,-34366), hit null.
- Flash on the dummy or self: MEASURED absent (no dummy or self `Effect.Flashed` in any walk).
- Steering, lifetime bar: NEVER TESTED.
- Poof sound: request played in v65 names1 (Kit8.md 135), request level only.
- Cause (Kit8.md 139-162): not established; candidate explanation is that the bridge's projectile display hook does not
  cover `GAP_Vanguard_Secondary`'s own begin-play. v68's hook list is still the four classes
  (`git show a25277c:tools/LocalProjectilePresentation.h` lines 18 and 183). Recovery: proposed one-class addition, not built.

Verdict: BROKEN.

## 6. Ryker — Wave Scan (BP_Lookout_Primary_PulseScan_Equipment_C)

Original (READ, Lookout.md 36-64): dagger sticks -> its machine plants a scanner device and the dagger destroys itself
0.2 s later -> device: owner widget "PULSE n OF 3", three charge/fire cycles (1.25 s, then every 3.5 s) each firing a
scan wave toward the thrower's body with its own loop; enemies passed get the scanned effect and the owner hears a cue
-> shut down, destroyed 3 s later.

Stages:
- Throw and impact: MEASURED (v65 walk: exploded on a range mesh; impact sound played in names1).
- In the ordinary v68 build: dagger stays, no device (v68 walk: only the dagger class appears, no `destroyed-at`).
  MEASURED not working.
- Device plant, dagger removal, device three cycles, shutdown, gone: MEASURED only with two session candidates
  (`feel-codexability1205s-script-17` dagger waiting -> spawn-device -> gone 200 ms; `script-19` and `script-20` device
  deploying -> 3 x charging-up/fire-wave -> shutting-down -> gone 3.0 s later; waves-fired 3). The device stage is the
  INFERRED-grade candidate (`one:wave-scan-device:i`). Not in the build.
- Scan wave projectile, its travel, enemy marking, sounds, widget: MEASURED absent even with the candidates (no wave class
  in `script-16` new-classes or the watch). Cause READ (Lookout.md 84-94): FireWave's spawn callback is unbound and the
  wave's direction/lifetime are never assigned; recovery step 4 is INFERRED only.
- Seen/heard: nothing recorded.

Verdict: STARTS-ONLY.

## 7. Ryker — Arc Sentry (BP_Lookout_Tertiary_WatcherSentry_Equipment_C)

Original (READ, Lookout.md 218-234): place -> Deploying 2 s (warm-up sound) -> Searching: sweeping beam with `Sentry`
loop; an enemy in the beam is marked, a dart fires, owner gets "SENTRY TRIGGERED" -> health 0 -> shut down, destroyed.

Stages:
- Placement: MEASURED in v65 walks (death65b slot 2 `BP_Lookout_Tertiary_WatcherSentry_C` x1), **MEASURED failed in the
  v68 ordinary walk** (`codexcoverage1205m` Lookout slot 2: commit 0, only `TA_Lookout_Tertiary_WatcherSentry_C`, the
  ability still active at the end with `PreventVaultAnimation` left on; transcript line 246). Also not placed in v65
  run death65 (Lookout.md 297). Cause not established (that walk aimed -109 degrees off the dummy).
- Deploying, warm-up sound: MEASURED only with the v65 candidate (`run-asmlook1.md` 39-44: warm-up audible, 18.8 dB rise).
  Not in the v68 build (default set is Dead Zone, Nano Sphere, Hyper Dome; status matrix line 31).
- Sweep, loop audible, detection, dart, notification: MEASURED absent even with the candidate (pivot yaw unchanged, loop
  asked but silent; asmlook1). Detection binding INFERRED, not built.
- End: never ends in Searching (by its graph; asmlook1 alarm).

Verdict: BROKEN.

## 8. Monark — Forcefield (BP_Forcefield_Equipment_C)

Original (READ, Remnant.md 28-60): barrier attached to the body, invulnerable + slowed + no fire, loop and shield-up /
-down / dissolve sounds, progress widget, press again to end early, ends ~4.3 s (live), barrier 250 health blocks damage.

Stages:
- Activation tags, Applying -> Active -> WindingDown -> end, barrier actor and cue actor: MEASURED, v65 and v68 walks
  (`codexcoverage1205m` Remnant slot 0: tags at 409, cue off 1708, rest off 5408; samples Active; `BP_Forcefield_Barrier_C`).
- Sounds: requests played in v65 names1 (Remnant.md 75-76); request level only; NEVER TESTED in v68; no recording.
- Protection under damage, barrier destruction path: NEVER TESTED; needs a shooter.
- Barrier's own end: NEVER TESTED (Remnant.md 386-393: shutdown timer callback empty in the client; no destroy line).
- Press-again early end, widget: NEVER TESTED.

Verdict: NEEDS-OTHER-PLAYER.

## 9. Monark — Prepared Wall (BP_PrepWall_Equipment_C)

Original (READ, Remnant.md 118-159): targeting preview -> confirm -> 16 m x 4 m wall with end wall, minimap line, blocks
sight for 7 s -> wind-down sound -> destroyed; alt fire hands the wall to the other body.

Stages:
- Targeting, commit, wall and back wall spawned, cooldown on and off: MEASURED, v65 and v68 walks (`codexcoverage1205m`
  Remnant slot 1: both overlap actors at 8510, cooldown tag on 8510, off 18509).
- Wall machine (segment collision switching, 7 s timer, wind-down sound): NEVER TESTED (Remnant.md 173-187; a 10 s
  `InitialLifeSpan` would remove it regardless).
- Blocking sight/shots: NEVER TESTED; needs an opponent.
- Alt fire / other body: NEVER TESTED.
- Seen: no picture.

Verdict: NEEDS-OTHER-PLAYER.

## 10. Checks of the other agent's matrix rows (ability-restoration-status-20261205.md 55-63)

- Wave Scan row (55): HOLDS (death65b impact; 1205s scripts 17/19/20 candidates). It correctly says the scan is unverified.
- Hull Mine row (56): HOLDS for the dummy (1205g 17: 100/50 -> 82/23, then 82/23 -> 60/0; 1205h 14 and 27). OMITS that
  the thrower's own body took the same damage (codexcoverage1205m) — a measured open problem.
- Arc Sentry row (57): HOLDS for v65 placement and the v65 candidate; OMITS that v68's ordinary walk failed to place it.
- Patches row (58): HOLDS (41 ms divergence in 1205q 23; aura null; I count 16 null rows in page 1, it says 17 samples:
  minor).
- Dazzler row (59): PARTLY. "placement ... need verification" understates it: misplacement is measured in every walk incl. v68.
- Hyper Dome row (60): PARTLY. Lifecycle holds (1205s 9). "actor gone" is the adapter's `SetLifeSpan(WindDownLifetime)`,
  not an original routine; sounds were not measured in v68.
- Forcefield row (61): HOLDS (tags and states in death65b / codexcoverage1205m).
- Prepared Wall row (62): HOLDS.
- Siphon row (63): PARTLY. Drain, no stacking, expiry, two bodies hold (1205h 8/19/32/36). "Injured-player healing
  unaccepted" and repair record 190-191 "Player bodies stayed at full health" are CONTRADICTED by its own report rows
  (thrower 58 -> 98, 57 -> 97).

## 11. Problems found (not in the other agent's records)

1. Hull Mine damages its own thrower in v68 (MEASURED 100 -> 85 -> 71 -> 57, codexcoverage1205m Lookout slot 1). Whether the
   original did is not established; the script loop has no team test (bundle 35236-35243), so the filter, if any, is native.
2. Arc Sentry failed to place in the v68 ordinary walk and left the ability active (MEASURED, same run, slot 2).
3. Hyper Dome's disappearance is the adapter's own decision (SetLifeSpan with a field no game script reads).
4. The Siphon heal was measured but recorded by the other agent as untested; overheal and floor marks remain open.
5. No picture and no v68 sound evidence exists for any of the nine items; the only audio evidence is two v65 candidate
   recordings (asmlook1, asmkit81).
6. The only ordinary v68 nine-kit walk (codexcoverage1205m) faced -109 degrees off the dummy, so its "no effect" readings
   for aimed items are inconclusive; it is not cited in the matrix.

## 12. What I could not establish

- Whether the original Hull Mine hurt its owner (native overlap condition / DealEquipmentDamage not read).
- Why the Arc Sentry was not placed in codexcoverage1205m.
- Whether Siphon overheal is held in a separate attribute.
- Whether the Forcefield barrier and the Prepared Wall's machine ever end by the game's own path here.
- Anything a player sees for these nine items: no picture exists.
