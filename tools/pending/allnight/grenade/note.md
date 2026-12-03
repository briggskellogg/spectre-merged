# Splinter Grenade: "effects dont work" (night of 2026-11-30)

File-only. No game, runner or build started. Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.
Marks: READ (file:line), MEASURED (named log of a named run), INFERRED.

## 1. What the Splinter Grenade is

- Kit Soldier (sponsor Pinnacle), slot 0 PrimaryEquipment: item `BP_Soldier_SplinterGrenade_Equipment_C`, ability
  `GA_Soldier_Splinter_Grenade_C` (> JSGA_ThrowProjectile), projectile `GAP_Soldier_Splinter_C` (> GAP_GrenadeTemplate_C
  > JS_GrenadeProjectile > JS_BaseProjectile), effect actor `BP_Soldier_SplinterSpawner_C` (JS_Soldier_SplinterSpawner),
  which spawns eight `GAP_Soldier_Splinter_SubProjectile_C` (JS_Soldier_SplinterSubProjectile). MEASURED
  `logs/feel-nbase1-kit-three-Sponsor_Soldier.json` slot 0 (`what`, `projectiles`, `new-classes`).
- Pieces the original plays (READ):
  | piece | where |
  |---|---|
  | throw | JSGA_ThrowProjectile 11417-11498 |
  | bounce sound | JS_BaseProjectile.HandleBounce 67792 |
  | main explosion sound | OnExplode 67781 (AkExplodeEvent, if set) |
  | **burst effect (Niagara)** | **Client_OnExploded 67786-67791: `ExplosionSystem` at the projectile** |
  | explosion cue | `ExplosionGameplayCueTag` 67891: no reader left; INFERRED executed by the server |
  | spawner (stand-in for stripped SpawnExplosionActor 67805) | mod/restore-local-grenades.js |
  | 8 children, spawn sound | SpawnSplinterProjectileState 68640-68680 (`IsAuthority`, true here) |
  | child fuse | OnBounceStuck -> SetExplodeTimer(2.5) 68561-68563 |
  | child damage | OnExplode 68494-68551 (overlap, bone traces, DealDamage with ExplosionDamageGameplayEffectClass) |
  | child sound | OnExplode -> AkExplodeEvent (S_Soldier_Splinter_Explo) |
  | **child burst + child mesh hidden** | **child Client_OnExploded 68490-68493 (super spawns ExplosionSystem, then `Mesh.SetHiddenInGame(true)`)**; life span 2 s after (68496) |
  | on the target | GE_RadialDamage_Splinter_Grenade -> cues RadialDamage, Camera.Shake.Medium; NS_FragGrenadeReaction on the dummy mesh |

## 2. What runs in the owner's build (v65/36)

| piece | state | evidence |
|---|---|---|
| throw, flight, 4 bounces | runs | MEASURED nbase1 slot 0; census sounds1 (4 bounce sounds) |
| main explosion on floor, spawner, 8 children, 8 explosions | runs | MEASURED nbase1: main 2510 ms, children 3082-4202, each destroyed 2.0 s after its explosion |
| damage | runs | MEASURED nbase1: dummy 100/50 -> 70/0; timeslice1 same; kits1 100/50 -> 86/24 |
| spawn / bounce / explosion sounds | run | MEASURED census-sounds1.md 101-109 (8+8+8 ids); louder with repairs 6/8 (FIRST-PRINCIPLES 584) |
| target cues, NS_FragGrenadeReaction | asked | MEASURED census-sounds1.md 110, 150-151 (GC_RadialDamage's emitter has a null template) |
| **burst effect of main and children** | **not seen** | MEASURED census sounds1: no LibFX spawn for any of five exploding grenades (census-sounds1.md 294-298) |
| **children hidden after exploding** | **INFERRED not** | nbase1 pictures, below |
| explosion cue tag | not executed (nothing in the client does) | READ 67891; restore-local-explosion-actors.js 56-58; its value for these classes not measured |

Pictures, run nbase1 (MEASURED, looked at by me): `shot-nbase1-065` grenade in hand; `-066` (left +0.9 s, before the
main explosion at +1.05 s) pistol view, nothing in flight visible; `-067` (about +2.3 s; children 1-5 have exploded at
+1.63..+2.15 s) red splinter trails and several small splinter bodies on the floor, **no burst, flash, smoke or mark
anywhere**; `-068` (about +4.4 s; children 1-5 destroyed, 6-8 exploded at +2.4..+2.75 s, gone at +4.43..+4.75 s)
**three small dark bodies still lying where three children should be hidden** (about x 857/966/1170 of 1280), no burst
and no scorch. The same in listen1 `-051/-052`. The picture-to-walk time is from the label schedule (INFERRED, +-100 ms).
No picture caught the instant of an explosion (the probe has four per slot), so "no burst" is INFERRED, not shown.

So the gameplay chain works and is heard; what is missing is what the client draws at each explosion.
The Swarm Grenade looks fine because its visible effect is its effect actor `BP_ToxinSphere_C` (restored, v60), not
`ExplosionSystem` (INFERRED).

## 3. Why (not settled offline)

Two readings fit, and only a run separates them:
- A. `Client_OnExploded` is never called in standalone. Its name and its use only in the client half (it hides a mesh,
  spawns a burst) say it was started by the server's notice of the explosion (replicated flag or multicast). INFERRED.
  The native caller could not be read: the reflected names are encrypted in `runtime/client-image.bin` (no plain
  `Client_OnExploded`, `bExploded`, `ExplosionGameplayCueTag`; searched).
- B. It is called, but these Blueprints leave `ExplosionSystem` empty and the burst came from the explosion cue the
  server executed (`ExplosionGameplayCueTag`). Then the mesh would be hidden, which nbase1 `-068` argues against.
None of our stand-ins is in the way: restore-local-grenades.js and restore-local-explosion-actors.js only listen and
spawn the spawner; the bridge's hook touches ReceiveBeginPlay only (READ LocalProjectilePresentation.h 18, 183-205).

## 4. Recovery (A) prepared

`mod/candidate/explosion-client-notify.js`: stands in for the server's notice only. On each ability projectile's
OnProjectileExploded (event route measured working), on the next tick, if the game did not call it, it calls the
projectile's own `Client_OnExploded()` once; the game's routine spawns the burst and hides the child. It stands down
for the session the first time the game calls the routine itself on a watched projectile. Limit: a native call into a
Blueprint grenade's routine bypasses the script wrapper (MEASURED for OnExplode, FIRST-PRINCIPLES 464), so the
stand-down is decided on the children (script class). Use only if the run shows reading A.
Test: `node --test tools/test-grenade-effects.cjs` (5 pass, incl. the candidate). Setup patch (not applied; files
restored byte for byte, sha1 checked): `tools/pending/allnight/grenade/explosion-notify-setup.patch` (manifest step
after restore-local-explosion-actors.js -> 37 steps for every build >= 60, so the setup-list test's count moves;
leave handler disposes it; new `mod/restore-local-explosion-notify.js`).
For B: the cue would need the server's call (which function, which target, which parameters): nothing in the client
says; not designed. Measure the tag first.

## 5. Measurement run (tag `grenade1`, free)

Probe `mod/probe/grenade-effects.js` (words in its header; test above). One aimed throw per window, 8.5 s.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag grenade1 -MasterVolume 0.3 -Stages gate,presentation,script:mod/probe/sound-capture.js:start-a,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-dummy-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-dummy-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/sound-capture.js:stop,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,leave,reenter,gate,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-splinter,script:mod/probe/grenade-effects.js:throw-floor-primary:12,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-swarm,script:mod/probe/grenade-effects.js:throw-floor-tertiary:12,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,leave

`presentation` gives the census and the bridge's cue census over the kit walks (cues at the explosion). Entry 2 has
pictures only (70 at 100 ms covering hand, flight, all child explosions). Not dry-run against the runner
(sim-stages.ps1 not used); the stage syntax is READ from the runner 324-344 (empty word with seconds is accepted).

Files: `feel-grenade1-script-<n>-grenade-effects-collect.json` (one per throw), `smcapture-grenade1-a.wav`.

Terms that decide the reading (Splinter window = floor-primary of entry 1; control = floor-tertiary):
1. Done: Splinter window has 9 projectiles with `exploded-at` set; Swarm window a `GAP_ToxinGrenade_C` exploded.
2. Reading A: every `GAP_Soldier_Splinter_SubProjectile_C` row has `client-calls` 0 and `hidden-250` false, and
   `client-calls` in the window has no `splinter-child` key. Reading B: `client-calls` >= 1 and `hidden-250` true.
3. Whether a burst exists to be restored: the children's `system` (and the main's) not null. If null with A, the
   candidate draws nothing: report the `cue-tag` column instead.
4. Control difference: the Swarm window's `fx` and `new-classes` (BP_ToxinSphere_C 1) against the Splinter's.
5. Damage: Splinter dummy-before vs dummy-after lower in both splinter windows (expected: holds).
6. Sound: markers `explode-gapsoldiersplintersubprojectile` 8 in the capture, each with a rise within 300 ms
   (`python tools/read-sound-capture.py logs/smcapture-grenade1-a.wav`).

## 6. Proving run, once the candidate is a step (or sent as a script stage after `install` in a copy of the run above)

Same stage list with `script:mod/candidate/explosion-client-notify.js` sent before each `install`. Terms:
1. `global.localExplosionNotify.report()` (add a stage printing it): `called` >= 9 per splinter throw, `already` 0,
   `stood-down` false, errors [].
2. Splinter window: each child `client-calls` 1, `hidden-250` true; `fx` holds one `system-at` per exploded projectile
   that names a `system` (template equals that `system`).
3. Damage, sounds and the Swarm window unchanged from the measurement run (same counts within +-1).
4. Pictures: in entry 2's series, frames within 100-300 ms after each child explosion show a burst at that child's
   place, and no splinter body is drawn there afterwards. A person (the owner) judges it looks right.

## 7. Open

- The native caller of Client_OnExploded and the server's cue call: not read (encrypted names).
- Whether the splinters' ExplosionSystem is set at all: the run decides.
- What GAP_GrenadeTemplate_C's own OnExplode graph draws (LineTraceSingle, two colours, four encrypted names;
  logs/smoke-blueprint-v33a.txt): not known; maybe a scorch mark.

## 8. Run grenade1 (23:08-23:17, silent, no sound-capture stages): results

Session (MEASURED `logs/hands-off-grenade1.txt`): entry 1 "36 setup steps ran in-game in 343 ms"; "reenter: second
range entry completed its in-game setup"; every probe word answered (scripts 1-31, no error reply); both disposes
`left: []`; game alive 30 s after each leave; "completed with the game still running", exit 0xFFFFFFFF "closed by
this runner"; "saved settings changed by this run and restored". 140 pictures. Script numbers are those of the
transcript (no sound stages).

Windows (feel-grenade1-script-N-grenade-effects-collect.json): 5 floor-primary, 7 dummy-primary, 11 floor-tertiary,
13 dummy-tertiary, 23 floor-primary (entry 2), 28 floor-tertiary (entry 2).
**Unusable: 13** (dummy-tertiary): the dummy was dead (health 0 at start); aiming threw "Calling Function ... on
invalid object" at 900 ms, so it was thrown unaimed. All grenades in 5 and 7 landed on the floor (`hit-actor`
SM_TL_Bld_Floor2): there was no direct hit on the dummy.

Terms, by the letter:
1. Holds. 5, 7, 23: 9 projectiles each, all with `exploded-at` (main + 8 children). 11, 28: GAP_ToxinGrenade_C exploded.
2. **Reading A holds for the routine**: in 5, 7 and 23 all 24 children have `client-calls` 0, `hidden-250` false,
   `hidden-1000` false; `client-calls` in the window is `{}` (no base call, no child call). The Swarm also 0.
3. **Fails: there is no ExplosionSystem burst to restore for the Splinter.** `system` null for GAP_Soldier_Splinter_C
   and for every child. Children: `explode-sound` S_Soldier_Splinter_Explo, **`cue-tag`
   GameplayCue.Ability.Soldier.Splinter.Explosion**. Main: sound null, cue null. (Swarm: `system`
   NS_ToxinGrenade_Explosion, sound S_Guardian_Toxin_Explo, cue null, effect BP_ToxinSphere_C.)
4. Holds as a difference. Splinter `fx`: per child hit on the dummy, NS_FragGrenadeReaction attached to the dummy's
   mesh plus GC_RadialDamage's emitter with a null template (3, 2, 3 hits); nothing at any explosion place. Swarm `fx`
   empty from script, `new-classes` BP_ToxinSphere_C 1.
5. Holds in 7 (100/50 -> 70/0) and 23 (100/50 -> 30/0). In 5 by the letter it fails (78/36 -> 100/50) because the
   dummy was killed and respawned inside the window (`new-classes` BP_Spectre_Bot_ShootingRange_Dummy_C 1; 3 hits).
6. Not measured (silent).

Pictures entry 2, looked at by me: Splinter 031-054 (all eight child explosions fall in 037-048): red splinter trails
around the dummy, **no burst, flash or smoke at any frame**. Swarm 078-101: the bee device, the throw, then at
093 a large white burst with rays, 094 yellow rings and white puffs, 095 on the screen goes yellow (the cloud).
So the Swarm draws a burst although its ExplosionSystem was not spawned from script either: that burst is the
restored effect actor's own (INFERRED: BP_ToxinSphere_C, a Blueprint, is the only new piece).

**Which reading.** Mixed: A for `Client_OnExploded` (never called; children stay drawn for their last 2 s), B for the
burst: the Splinter's visible explosion was the cue `GameplayCue.Ability.Soldier.Splinter.Explosion`, which the
server executed per child and nothing in the client executes (no reader of ExplosionGameplayCueTag, READ 67891).
The candidate `explosion-client-notify.js` would only hide the children (and for the Swarm spawn
NS_ToxinGrenade_Explosion, which may double the burst it already draws): it does not fix the complaint and is
**not proposed**; no grenade2 command line is written. Its test still passes (5/5, re-run).

**What the client still has for the burst (B).** The cue notify for the tag is content of the client (the cue
manager handles cues by tag; the bridge's cue census shows the dummy's RadialDamage cue handled). The game's own
routine to execute a cue from script is present and used by siblings: `LibAbilitySystem.MakeGameplayCueParameters` +
`ExecuteGameplayCueUsingAbilitySystem` (bundle 5364-5365: an ability actor executes its break cue on its own ability
system at HitResult.Location/Normal; also 3751, 24227, 25304, 45955). A stand-in would execute
ExplosionGameplayCueTag once at each projectile's OnProjectileExploded through that routine.
**Not recoverable from the client:** which ability system the server used (the projectile's source ability system is
the obvious one), which parameters (location, normal, instigator, causer), and whether it was executed or added. The
sibling at 5364 is the nearest pattern; choosing it is a decision for the lead/owner, not a reading. Not measured:
whether a cue executed from script in standalone reaches its notify (the knife's impact cue 45955 would be the
evidence to look for in an earlier census).

## 9. The decided repair: both notices stood in for (lead's decision, 2026-11-30 night)

Files:
- `mod/candidate/explosion-notices.js`: the candidate. Words: install (default), report, remove; every reply begins
  with `"ran":true`. Counters per class: `called`, `cue-run`, `no-tag`, `already`, `stood-down` {notice, cue},
  `errors`; plus `seen`, `listening` and the last 20 errors.
- `tools/test-explosion-notices.cjs`: 9 tests pass, including deliberate breaks: the parameter routine throws, the
  projectile's routine throws, there is no spawned-actor data, a projectile's reads throw. Each is counted, none is
  thrown into the game.
- `mod/probe/grenade-effects.js` extended: an `fx` row of kind `cue-execute` (template = the tag) for every cue
  executed through the script routine. A cue's drawn effect is native: the probe sees the request; a notify actor
  would show in `new-classes`; the drawing itself shows only in pictures. `tools/test-grenade-effects.cjs`: 5 pass.
- Setup form: `tools/pending/allnight/grenade/explosion-notices-setup.patch` (not applied; `git apply --check`
  clean). The three loaded files were restored byte for byte (sha1 checked). The patch:
  - adds `mod/restore-local-explosion-notices.js` (the candidate's code from the first code line on);
  - adds the v65 step directly after `restore-local-explosion-actors.js`, with success text `"ran":true` as the
    enemy-presentation step has, so that a failure never stops the setup;
  - adds the leave handler's dispose;
  - adds checks to `tools/test-range-setup-manifest.ps1`: position, text, the step listed once, same code as the
    candidate, v60 without it, v65 = v60 + 5.
  With the patch applied, that test PASSED here (run, then the files restored).
  **The build then reports 37 setup steps** (v60's 32 + 5; v61-v64 unchanged).
- `mod/candidate/explosion-client-notify.js` is superseded (kept for the record).

The cue call, field by field, against the sibling `JS_Scout_Flash_Projectile.onOutOfHealth` (bundle 5364-5365).

Taken from the sibling:
- NormalizedMagnitude 0 and RawMagnitude 0;
- EffectContext `asc.MakeEffectContext()`; MatchedTagName `new FGameplayTag()`;
- OriginalTag = the projectile's own tag field; two empty tag containers;
- Location and Normal = the hit's `Location` and `Normal`;
- Instigator and EffectCauser = `asc.AvatarActor`; then `null, null, 0, 0, null, false`;
- the executing call `ExecuteGameplayCueUsingAbilitySystem(asc, tag, params)`;
- asc = the projectile's own ability system, read through `K2_GetAbilitySystemComponent` (the sibling's
  `this.AbilitySystem`, which its `K2_GetAbilitySystemComponent` returns, 5368).

Chosen (INFERRED), because the call cannot be made without them:
- when the projectile answers no ability system: the source ability system of its spawned-actor data (what the
  spawner and the children are given, 68660-68670);
- when the hit is all zero: the projectile's own location (68165-68167).

Nothing else was chosen. Timing: both notices run on the next tick after the projectile's explosion event (the event
is measured working).

## 10. Proving run grenade2 (with the patch applied; the step installed by the real range setup)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag grenade2 -Stages gate,script:mod/candidate/explosion-notices.js:report,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-dummy-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notices.js:report,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notices.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,gate,kitsthree,script:mod/candidate/explosion-notices.js:report,leave,reenter,gate,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-splinter,script:mod/probe/grenade-effects.js:throw-floor-primary:12,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-swarm,script:mod/probe/grenade-effects.js:throw-floor-tertiary:12,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notices.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,leave

- Silent: no -MasterVolume, no sound stages. Pictures only in entry 2.
- The `report` word of the candidate file only reads the step's state; it installs nothing.
- Dry run, offline: the runner's rules re-applied in Python to this list (script path pattern, word pattern, seconds,
  file exists, unknown stage names, a save name used twice). Result: 42 stages, 35 script stages, nothing refused, no
  save name twice. Not run through sim-stages.ps1.
- Script numbers (saves `feel-grenade2-script-<n>-...`):
  - entry 1: 1 report (after gate); 6 and 8 Splinter collects; 9 report; 13 and 15 Swarm collects (both at the
    floor); 16 report; 20 report (after kitsthree);
  - entry 2: 26 Splinter collect; 31 Swarm collect; 32 report.

Terms (control = grenade1: same probe, same kits, same throws):
1. Transcript:
   - "37 setup steps ran in-game" (grenade1: 36);
   - "reenter: second range entry completed its in-game setup";
   - "completed with the game still running", closed by this runner;
   - "saved settings changed by this run and restored";
   - no crash dump.
2. Script 1: `"installed":true`; every class `errors` 0. It may already list the puck's class, from the gate.
3. Collects 6, 8 and 26 (Splinter):
   - 9 projectiles, all exploded (as grenade1);
   - each of the 8 `GAP_Soldier_Splinter_SubProjectile_C` rows: `client-calls` 1 and `hidden-250` true (grenade1:
     0 and false, 24 of 24);
   - window `client-calls`: `base GAP_Soldier_Splinter_SubProjectile_C` 8 and
     `splinter-child GAP_Soldier_Splinter_SubProjectile_C` 8;
   - main: `base GAP_Soldier_Splinter_C` 1 is expected. If the call into the Blueprint grenade does not pass the
     script prototype, it shows 0 while the report's `called` says 1; the report decides.
4. Same windows, `fx`:
   - 8 rows `cue-execute` with template `GameplayCue.Ability.Soldier.Splinter.Explosion`, each within 0-100 ms after
     one child's `exploded-at` (grenade1: none);
   - no `system-at` row for the Splinter (its system is null);
   - the hit rows on the dummy (NS_FragGrenadeReaction, GC_RadialDamage) as in grenade1.
5. Reports 9 and 32:
   - `GAP_Soldier_Splinter_SubProjectile_C`: called 16, cue-run 16, no-tag 0, already 0, stood-down false/false,
     errors 0 (entry 2: called 8, cue-run 8);
   - `GAP_Soldier_Splinter_C`: called 2, cue-run 0, no-tag 2. Its tag is empty (MEASURED grenade1), so a Splinter
     throw runs 8 cues, not 9;
   - report `errors` empty.
6. Damage, windows 6, 8 and 26, as in grenade1: dummy-after lower than dummy-before (grenade1: 100/50 -> 70/0 and
   -> 30/0), or a new dummy in `new-classes` (a kill, as in grenade1 window 5).
7. Swarm, collects 13, 15 and 31: as grenade1 (1 projectile exploded, `new-classes` BP_ToxinSphere_C 1, the dummy
   carries Burning and Poisoned), **plus what (a) adds, stated beforehand**:
   - `client-calls` `base GAP_ToxinGrenade_C` 1;
   - one `fx` row `system-at` with template `NS_ToxinGrenade_Explosion` at the explosion;
   - no `cue-execute` row (its tag is empty);
   - report 16: `GAP_ToxinGrenade_C` called 2, no-tag 2, errors 0.
8. kitsthree: "kits (three): walked 3 of 3: Soldier 3/3, Guardian 2/3, AreaControl 3/3", and AreaControl
   "errors 1" (the dummy-tags TypeError), as in nbase1. Report 20: no class with errors.
9. Pictures, entry 2:
   - Splinter series (about 70 at 100 ms): in the frames 0-300 ms after each child's `exploded-at`, a burst at that
     child's place, and no splinter body there afterwards (grenade1 031-054: none);
   - Swarm series: the burst of grenade1 093-094, possibly with NS_ToxinGrenade_Explosion over it;
   - a person judges whether it looks right.

What a run could trip over:
- Whether a cue executed from script in standalone reaches its notify is not measured. Term 5 can hold with nothing
  drawn (term 9 fails); then the notify path, not the stand-in, is the next question.
- The native `Client_OnExploded` that the script's super reaches is unread. The puck (JS_RedeployThrow_Projectile, a
  JS_BaseProjectile) gets the notice too, in every `gate`: watch the puck's swap in the gate lines and its class in
  report 1. A Blueprint override of the routine would not be reached by a script call.
- The step is in v65's list, so the owner's next session gets it once the patch is applied.
- `kit-restore` selects the sponsor that kit-select.js recorded first in that script context (in grenade1 entry 1
  that was Guardian, "already the sponsor"). Harmless, but the starting kit may differ from the session's own.

## 11. Proving pair grenade2c (control) and grenade2 (patched): judgement

Terms as amended in `tools/pending/allnight/runs.md` (written before the runs). All MEASURED from the named files.

Session checks, both runs:
- Block log `logs/block-allnight-2.txt`: grenade2c 23:32:42-23:40:16; "patch applied" 23:40:29; grenade2
  23:40:29-23:48:04; "patch taken out"; "setup files are as committed".
- Both transcripts: "completed with the game still running", "closed by this runner", "saved settings changed by this
  run and restored".
- `python tools/read-crash-dump.py list`: the newest crash folder is from 2026-11-28 19:49, older than both runs.
- The control is usable: every throw window has its projectiles.

Terms:
1. Holds. "36 setup steps ... 312 ms" (grenade2c) and "37 setup steps ... 328 ms" (grenade2). Re-entry completed in
   both; closed by the runner; settings line present; no crash.
2. Holds. grenade2 script 1: installed true, errors []. Its only class is `GAP_RedeployThrowProjectile_C` (the
   puck): called 1, no-tag 1, errors 0.
3. Holds. Collects 6, 8 and 26:
   - 9 projectiles, 9 exploded in each;
   - every child: `client-calls` 1 and `hidden-250` true, 24 of 24 (grenade2c: 0 and false, 24 of 24);
   - window counts `base GAP_Soldier_Splinter_SubProjectile_C` 8 and `base GAP_Soldier_Splinter_C` 1; the main
     grenade's call is seen.
   - Deviation from the letter: there is no `splinter-child` key. The probe's child-class wrapper did not see the
     calls, but the child's own override ran, since every child is hidden.
4. Holds. In each Splinter window there are 8 `cue-execute` rows with template
   `GameplayCue.Ability.Soldier.Splinter.Explosion`, 3-5 ms after each child's `exploded-at`. There is no `system-at`
   row. The hit rows are as in the control (3/3, 1/1, 3/3 for windows 6, 8 and 26 in both runs).
5. Holds.
   - Report 9: children called 16, cue-run 16, no-tag 0, already 0, stood-down false/false, errors 0; main called 2,
     no-tag 2.
   - Report 32: children called 8, cue-run 8; main called 1, no-tag 1.
   - errors [] in every report.
6. Holds. Damage is identical in the two runs:
   - window 6: 100/50 -> 30/0;
   - window 8: 30/0 -> 100/50, with a new dummy (a kill);
   - window 26: 100/50 -> 30/0.
7. Holds, with the stated addition only. Windows 13, 15 and 31 are as in the control: dummy values identical (100/50
   -> 70/20, 60/10 -> 2/0, 30/0 -> 88/42 with a respawn), BP_ToxinSphere_C 1, Burning and Poisoned. The addition: `base
   GAP_ToxinGrenade_C` 1 and one `system-at NS_ToxinGrenade_Explosion` per window. Report 16: `GAP_ToxinGrenade_C`
   called 2, no-tag 2, errors 0.
8. Holds against grenade2c. Both runs walked 3 of 3: Soldier 1/3, Guardian 1/3, AreaControl 2/3, 4 of 9 slots with an
   effect; per-kit errors 0, 0, 0 in both runs. These numbers are lower than nbase1's because the second gate left
   the body 109 degrees off the dummy in both runs (the "body swapped: False" gate). That is a flaw of my stage list,
   not of the patch.
9. **Fails.** Splinter series looked at side by side, pictures 030-053 of both runs, with crops around the dummy at
   038, 040, 042, 044, 046 and 050:
   - no burst, flash or smoke is drawn at any sub-grenade's place in either run. The only extra drawing is small
     orange sparks on the dummy's body (038, 040), the same in both runs (NS_FragGrenadeReaction);
   - **the exploded bodies are gone in grenade2 only.** grenade2c shows the dark splinter bodies on the floor and
     against the targets from 038 to 053 (four still visible at 050); grenade2 at 042-050 shows none left where
     children had exploded, only those still in flight or not yet exploded.
10. Holds. Gate results are the same line for line: first gate "arrived; body swapped: True" in both; second gate
    "arrived; body swapped: False" in both; entry 2 "True" in both.

Not foreseen:
- The flash in the kit walk: `GAP_Soldier_Flash_C` has an explosion cue tag; report 20 shows called 1, cue-run 1,
  errors 0. Its slot reads the same as the control: Effect.Flashed on self and dummy, `GC_FlashBlend_C` 2 in both.
- The smoke and the acid each got the notice once (no-tag), errors 0.
- The stim is not a projectile and is untouched (the slot is the same in both runs).
- The puck got the notice once in the first gate (called 1); its swap was True as in the control.
- Swarm pictures 090-095: the white burst at 094 is the same in both runs. At 095 grenade2 shows more small orange
  sparks at the right edge (INFERRED: the added NS_ToxinGrenade_Explosion).
- Frame times were not measured by this stage list.
- The executed splinter cue drew nothing visible and brought no new actor class (`new-classes` Proxy 2 in both runs).
  INFERRED: the cue reaches no notify that draws here; for comparison, the flash's native cue path made
  `GC_FlashBlend_C` actors. Why is not settled.

By the decision rule (term 9 must show the burst), **the patch stays out**. What was proven: notice (a) works and
removes the lingering bodies. The cue (b) runs without error but draws nothing.

## 12. Why the executed cue drew nothing, and the cue delivered instead (for run grenade3)

The lead's reading, checked against this client:
- **Confirmed for the route (READ).** `ExecuteGameplayCueUsingAbilitySystem` leads to the cue manager's slot 0x290
  (image+0x24a4d70). Our own bridge already documents that in standalone this route "ends at the absent
  replication-proxy RPC" (tools/LocalShotPresentation.h 52-53). For the player's shot cues the bridge already stands
  in, through the manager's local delivery slot 0x2d0 (HandleGameplayCue, Executed=2). The splinter cue went into
  slot 0x290 too, and run grenade2 shows the result: 16 cues executed, nothing drawn, no error.
- **The game's script never calls the delivery.** No `InvokeGameplayCue`, `OnInvoke...` or `NetMulticast...` in the
  bundle (grep, 0 hits). The script only executes cues (3751, 5364, 24227, 25304, 45955).
- **This client's names differ from stock (READ, logs/native-symbols.tsv).**
  - The ability system's multicasts are `AbilitySystemComponent.OnInvokeGameplayCueExecuted_WithParams` (flags
    0x24c40: Net, NetMulticast, Native, Event, Public; parameters 0xe8 bytes) and its siblings. The names are plain,
    not hashed.
  - The thunk image+0x24fd2f0 copies the parameters (copy routine 0x24591f0) and calls the implementation through
    the component's table slot 0x520 with (tag, prediction key, parameters), READ at 0x24fd573-0x24fd582. The
    argument order is the stock multicast's.
  - The body behind slot 0x520 was not read (the ability system's table was not located offline). That it calls
    InvokeGameplayCueEvent(Executed) when the key is not a local client key is INFERRED, from the stock engine as the
    lead knows it.
  - What a dedicated server most likely sent this viewer (INFERRED, from names and sizes):
    `VisionManagerRPCComponent.Client_CallOnInvokeGameplayCueExecuted_WithParams` (flags 0x1080c40, a client RPC,
    0xf0 bytes = the multicast's 0xe8 + one pointer, presumably the ability system). Its thunk 0x25df2c0 calls the
    component's slot 0x490. The component is reachable from script as `controller.VisionManagerRPCComponent` (bundle
    70007). Its argument order is not known, so it is not used.
- **How the dummy's RadialDamage cue reaches its notify here** (it is drawn: NS_FragGrenadeReaction): through the
  effect-applied route (manager slot 0x280), which the bridge's census logs as "handled" on the dummy. That route was
  not read further. It does not touch script-executed cues.

Change (files):
- `mod/candidate/explosion-notices.js`: the notice part is unchanged. The cue part builds the same parameters (same
  fields from the sibling) and delivers them with `asc.OnInvokeGameplayCueExecuted_WithParams(tag, new
  FPredictionKey(), params)` on the same ability system. The queue route is no longer called.
- Counters: `cue-run` (parameters built and delivery attempted) and the new `cue-delivered` (the call returned).
  Report field `cue-watch`: `multicast` when the stand-down watch is in place.
- Stand-down for the cue: the multicast is wrapped on `UAbilitySystemComponent.prototype`. A call from anyone but us
  with a tag that exploded within 1 s stands the class down.
- If `FPredictionKey` is missing, or the multicast is not reachable on that ability system, it is an error per class;
  the notice still runs.
- `tools/test-explosion-notices.cjs`: 9 of 9 pass, with new breaks (no prediction-key struct, the multicast throws).
  The test also checks that the queue route is not called and that the key is empty.
- The patch `tools/pending/allnight/grenade/explosion-notices-setup.patch` was regenerated under the same name. It
  holds the same manifest, leave and test changes plus the new step file. With it applied, the manifest test passed
  and 37 steps are still reported. The loaded files were restored byte for byte (sha1 checked); `git apply --check`
  is clean.

Proving run `grenade3`, patch applied, control `grenade2c`: the section-10 stage list unchanged, with `-Tag grenade3`
(silent; pictures in entry 2 only). Terms: section 10 as amended in runs.md (term 8 against grenade2c, term 10 the
gates), with these differences:
- Terms 4 and 5: `cue-delivered` instead of `cue-run`. Report 9: children called 16 and cue-delivered 16; main
  called 2 and no-tag 2. Report 32: children 8 and 8. Errors [], `cue-watch` multicast. The probe's `cue-execute`
  rows will now be **0**: the delivery does not pass `ExecuteGameplayCueUsingAbilitySystem`. Term 4 is therefore
  read from the report, not from `fx`.
- New, expected but not required: the cue's notify may show as a new class in the Splinter windows' `new-classes`
  (a GameplayCueNotify actor; the flash's cue makes `GC_FlashBlend_C`). A static notify shows nothing there.
- The flash in the kit walk: its own explosion tag is now delivered too (report 20, `GAP_Soldier_Flash_C`
  cue-delivered 1). Its slot must read as in grenade2c (Effect.Flashed on self and dummy, `GC_FlashBlend_C` 2). A
  second flash or a longer white screen is a finding to report.
- Term 9 as before: a burst at the sub-grenades' places in the Splinter series where grenade2c 030-053 has none, and
  the bodies gone (as in grenade2).

If it still draws nothing, other explanations, not settled offline:
- the body behind slot 0x520 checks authority or the key differently from stock;
- the delivery reaches the manager, but the notify for `GameplayCue.Ability.Soldier.Splinter.Explosion` is not
  loaded in this range (cue notifies load by path; the manager may only know the loaded ones);
- the notify draws relative to the target actor (the thrower's avatar here) and not at the location in the
  parameters;
- the server used the vision RPC with another ability system (for example the projectile's source on the receiving
  side).
The bridge's `cuecensus` (the `presentation` stage) logs every cue handed to presentation (slot 0x2d0). Adding
`presentation` before the throws in a later run would show whether the delivered tag reaches the manager at all.

## 13. Run grenade3 (patched, control grenade2c): judgement

Session (MEASURED):
- `logs/block-allnight-4.txt`: patch applied 23:57:33; patch taken out 00:05:06; "setup files are as committed".
- `logs/hands-off-grenade3.txt`: 37 setup steps (328 ms); re-entry completed; closed by this runner; settings
  restored.
- Newest crash folder: 2026-11-29 01:31, older than the run.

Terms:
1. Holds.
2. Holds: report 1 shows the puck called 1, errors 0.
3. Holds: in windows 6, 8 and 26, every child has client-calls 1 and is hidden at 250 ms (8 of 8 in each window); the
   main grenade has 1.
4. **Fails.** Reports 9, 16, 20 and 32 show `cue-delivered` 0. Children `cue-run` 16 and errors 16, each "cue
   multicast not reachable on SpectreAbilitySystem"; `cue-watch` none.
   - So `OnInvokeGameplayCueExecuted_WithParams` is not a script-visible function, neither on the game's ability
     system object nor on `UAbilitySystemComponent.prototype`.
   - Nothing was delivered.
5. **Fails**, by the same counts (errors are not empty).
6. Holds: damage is identical to grenade2c (30/0, a kill, 30/0).
7. Holds as stated: the Swarm is as in grenade2c, plus `system-at NS_ToxinGrenade_Explosion` 1 per window.
8. Holds: the same kit lines as grenade2c (1/3, 1/3, 2/3; errors 0).
   - The flash rule holds by its data: the slot is identical to grenade2c (Effect.Flashed on self and dummy,
     GC_FlashBlend_C 2).
   - The flash's tag was not delivered either (errors 1).
9. **Not looked at.** No cue was delivered (term 4), so nothing new can be drawn by it. The pictures were not compared
   tonight, for lack of usage.
10. Holds: the gate lines read as in grenade2c (True, False, True).

Not foreseen: the reflected name exists in the native function table but is not reachable from script. INFERRED:
Unreal.js does not expose NetMulticast functions, or exposes them under a hashed name. Not checked: whether a `^...`
member on the ability system object maps to it.
Patch: stays out by the rule. The notice part alone is proven twice (grenade2 and grenade3).

## 14. How the explosion cue can be delivered by the game's own code (reading only, 2026-12-02)

Nothing was built or run. Image offsets are image+0x...; the image's base for its absolute pointers is
0x7ff7831e0000 (cue manager table image+0x74ec928, slot 0x290 holds base+0x24a4d70). Marks as before.

### 14.1 The client-side receiving routine, the one both server messages end in

- READ. The ability system's table: the stock class's is image+0x74de110 (stored by the constructor 0x24784e0 at
  0x24784ff), Spectre's subclass's is image+0x7652718 (constructor 0x3077040, store at 0x3077055). Both hold
  slot 0x520 = 0x247d0a0 and slot 0x550 = 0x247e7d0. Slot 0x558 is 0x247eac0 (`cmp byte [rcx+0x730],0; sete al`)
  in the stock table and 0x307db60 in Spectre's, a jump through the run-time table (`jmp [rax+0x6028]`):
  unreadable offline.
- READ. Slot 0x520 = 0x247d0a0 (asc, &tag, &key, params): avatar = weak get (0x3bfbbd0) of asc+0x390 +0x10; when
  the avatar is non-null and asc+0x343 is 0, cue manager (0x2458220, vslot 0x40, vslot 0x2b8) slot 0x2d0
  (manager, avatar, &tag, 2 = Executed, params, 0) (0x247d0b5-0x247d126); then it releases its by-value parameters
  (`jmp 0x2458410`, 0x247d12d-0x247d13f). The key (r8) is never read. There is no authority, net-mode or key test.
- READ. The multicast's thunk 0x24fd2f0 calls slot 0x520 (0x24fd573-0x24fd582, section 12).
- READ. The vision RPC: the component's class table is image+0x7515668 (Spectre's subclass image+0x7785a38; both
  have slot 0x488 = 0x25cdef0, 0x490 = 0x25cde80, 0x498 = 0x25cdd50). Thunk 0x25df2c0 decodes, in order,
  (1) an object reference, 8 bytes, [rbp+0x60]; (2) a 12-byte tag, [rsp+0x30]; (3) a 16-byte prediction key
  (qword, dword, word zeroed), [rsp+0x40]; (4) the cue parameters, [rsp+0x60]; it calls slot 0x490 (this, obj, &tag,
  &key, &params) at 0x25df5cd. Size check: 8 + 12 (padded to 0x18) + 0x10 + 0xc8 = 0xf0, the reflected size.
  Body 0x25cde80-0x25cdeef: if the object is null, return; otherwise copy tag, key and parameters (0x24591f0) and
  call the object's slot 0x520 (0x25cded9). So the receiving client runs exactly 0x247d0a0 on the ability system
  named. The body does not consume the caller's parameters (it passes a copy). INFERRED: the object parameter is
  the ability system (the call goes through its slot 0x520).
- So both possible server messages (the ability system's multicast, the vision client RPC) end in the ability
  system's slot 0x520 on the receiving client (READ). Which one the server used is still INFERRED (section 12); it
  does not change the routine that draws.

### 14.2 Why the grenade2 request drew nothing (route 4)

Path, READ unless marked:
1. Script `LibAbilitySystem.ExecuteGameplayCueUsingAbilitySystem` is the library function
   `^ABIFWHRMBUwqefCdYTXAL+G7f` (logs/native-symbols.tsv 4491; identity INFERRED: name length 36 by the
   first-17-bits rule, size 0xe0 = 8 + 12 padded + 0xc8). Thunk 0x24f0840: if the ability system is non-null,
   0x247c770(asc, &tag, &params) (0x24f0a73-0x24f0a91).
2. 0x247c770: the manager as above; key = the ability system's scoped key asc+0x168 (0x247c7b9); parameters copied;
   manager slot 0x290 (0x247c7f1). In this build slot 0x290 is the bridge's `localDispatchShotCue`, installed in
   every session (MEASURED logs/range-bridge.log 134218, 134572, 135096: "Original local shot cue delivery
   connected"); a call that is not a local shot goes on to the original 0x24a4d70
   (tools/LocalShotPresentation.h:47-48).
3. 0x24a4d70 builds a pending cue (tag array +0x00, key +0x20, payload type byte +0x30 = 0, ability system +0x38,
   parameters +0xb8; 0x180 bytes each), offers it to vslot 0x2b8, appends it to the list at manager+0x2d8, and when
   manager+0x2e8 is 0 calls slot 0x2a0. The effect route, slot 0x280 (0x24a4940), reaches the same list and flush
   through 0x24a4ef0 (0x24a4f04-0x24a4f76).
4. The flush, slot 0x2a0 = 0x24a4f90. Per cue: authority = asc vslot 0x558 (0x24a5080); local key = key.Current > 0
   and the key's byte +5 == 0 (0x24a5086-0x24a509a); rep = asc vslot 0x550 (0x24a50a3); **rep null: the cue is
   skipped** (0x24a50ac). Payload 0 on the authority: rep vslot 0x10, then rep vslot 0x30 (one tag) or 0x38
   (0x24a50d7-0x24a51b8). Not the authority and a local key: per tag the same body as 0x247d0a0, inline (avatar from
   asc+0x390+0x10, asc+0x343, manager slot 0x2d0 with 2; 0x24a52b0-0x24a5338). Authority is tested first.
5. Slot 0x550 = 0x247e7d0: when asc+0x341 is set, the interface of the actor at asc+0x388 (null when there is
   none); otherwise the ability system's own interface (0x2505f10, 0x3bd1d20).
6. The ability system's own interface table: stock image+0x74ddfb0 (stored at 0x2478537 into object+0x130),
   Spectre's image+0x7652fb8 (0x307708d). Slot 0x30 is 0x2458c70 in the stock one (copies, then interface slot 0x80
   = 0x2501320, which finds a function by name on the ability system (0x3bbb060) and runs it: the multicast's
   caller) and **0x3081e50 in Spectre's**.
7. 0x3081e50 (Spectre's Call_InvokeGameplayCueExecuted_WithParams): after an effect-context step, it calls 0x308fab0
   (INFERRED: the vision world subsystem) and 0x3081920(asc). When both are non-null and the role byte (+0x114) of
   asc+0xa8 is 3, it **returns without passing the cue on** (0x3081f02-0x3081f2c, release at 0x3081f6f);
   otherwise it calls interface slot 0x80, the multicast (0x3081f69). 0x3081920 reads the ability system's actor
   info (asc+0x390) and returns `+0x850` of the controlling player's controller (0x30819f8), the offset that
   tools/pending/presentation/sounds.md:218 READ as the controller's RPC component. Spectre's other overrides
   0x3081a20, 0x3081ad0, 0x3081c80 and 0x3081fa0 carry the same test (each calls 0x308fab0 and 0x3081920 and has
   `cmp byte [rax+0x114],3`).

So the condition that would have let the request through (READ): 0x3081920 returning null (an ability system that
belongs to no player with an RPC component), or that owner's role not 3, or no subsystem from 0x308fab0. Then the
multicast runs; that it runs locally in net mode 0 is INFERRED (the stock engine's call-space rule). The local-key
branch cannot be reached on the authority. In the range the owner is the authority (role 3; INFERRED from the death
note's "always in standalone") and the thrower is a player, so a Splinter cue executed on the projectile's or the
thrower's ability system stops at 0x3081f2c: INFERRED for grenade2, because the candidate did not record which
ability system it used. MEASURED agreement: in grenade1 the executed cue of the dummy (a bot) went through the same
flush and was handled (logs/hands-off-grenade1.txt 222-223: request GE_RadialDamage_Splinter_Grenade, handled
GameplayCue.RadialDamage event=2). It can be settled with the `presentation` (cuecensus) stage plus a bridge log
line in the flush for asc+0x341, asc+0x388, the 0x3081920 result and asc+0xa8's role; it is not settled offline.
The dedicated server's piece that, on the authority, sent the viewers their cue after 0x3081e50 returned is not
read (candidates: the flush's opening broadcast at manager+0x38, 0x24a4fce; the effect-context step
0x3081e85-0x3081eec).

### 14.3 Route verdicts

1. **A hashed name: no.** READ logs/native-symbols.tsv: of the 3522 hashed native functions none has the Net flag;
   all 235 native Net functions have plain names. The five multicasts (1053-1057, flags 0x24c40) and the five vision
   cue RPCs (4851-4855, 0x1080c40) are not BlueprintCallable. MEASURED precedents that such a function is not
   visible to script: grenade3 (the multicast) and matchload2 (`ClientTravelInternal`, flags 0x1820cc0,
   `"client-travel-internal-kind":"undefined"` in logs/hands-off-matchload2.txt). The only script-visible cue
   routes are `ExecuteGameplayCueUsingAbilitySystem` (14.2: dropped) and the library's 26-character
   `^AA0N63syRemGbGJ0k8DrHteGm` (tsv 4493; thunk 0x24ef5a0 calls a target interface's slot 0x18 with (actor,
   &params+0x2c, event, params), 0x24ef7f4-0x24ef835; INFERRED ForwardGameplayCueToTarget). That one goes to the
   actor's own cue interface, not to the manager's notify set (INFERRED, stock engine): not the server's route.
   No GameplayCueManager or SpectreAbilitySystem function is reflected at all (tsv owners).
2. **The vision RPC: the right routine, not callable from script.** Object: the local controller's
   `VisionManagerRPCComponent` (bundle 70007; natively controller+0x850). Call: slot 0x490 (this, asc, &tag, &key,
   &params); body as in 14.1, with no net-mode, role, key or visibility test on the client (the visibility choice
   was the server's). Script cannot call it (route 1).
3. **The bridge: yes, the smallest addition.** How the shot cues work today (READ tools/LocalShotPresentation.h):
   `installOriginalShotCueManager` (59-68) checks the manager's table (image+0x74ec928, slot 0x290 = 0x24a4d70,
   slot 0x2d0 = 0x24a0a20), copies it into the bridge's own memory, puts `localDispatchShotCue` in slot 0x290 and
   points the manager object at the copy (a heap field). `localDispatchShotCue` (37-58): for the local player's shot
   context (16-25) with asc+0x343 clear, the avatar from asc+0x390+0x10 (0x3bfbbd0), then manager slot 0x2d0
   (manager, avatar, tag, 2, params, false) and the release of the parameters with 0x2458410, as 0x24a4d70 does
   (0x24a4ebd-0x24a4ec0). That is the body of 0x247d0a0 written out (14.1), found from the flush's local branch.
   The addition (described only): in the not-a-shot case of `localDispatchShotCue`, when the tag reads (as the
   census reads tags, with `nameAt`) `GameplayCue.Ability.Soldier.Splinter.Explosion` and the ability system's
   table slot 0x520 is base+0x247d0a0, call that slot with (asc, tag, prediction, parameters) and return, with no
   release afterwards (0x247d0a0 releases its by-value parameters itself). Nothing new is written: the slot is
   already replaced in every session. The request channel already exists: the script's own
   `ExecuteGameplayCueUsingAbilitySystem` call arrives there (14.2, step 2). Other existing channels, not needed:
   the bridge polls a script global (LifeLeaveScript, tools/LocalRangeBridge.cpp 858 and 1057) and the doorbell on a
   function object's +0x108 (tools/LocalDeathPresentation.h 12-21).
4. **ExecuteGameplayCueUsingAbilitySystem alone: no** (14.2).

### 14.4 Is the notify there?

Not settled offline. logs/map-file-list.txt lists maps only; runtime/inspected-assets holds only the script
bundle. No log names a cue notify for the Splinter (the GC_ names in logs: GC_RadialDamage_C,
GC_Lookout_Secondary_RadialDamage_C, GC_ForceFeedback_Damage_C, GC_Soldier_Adrenaline_Lifetime_C, GC_FlashBlend_C).
That a delivered but unloaded notify is loaded on demand and then played is INFERRED from the stock engine only.
Measurement: the cuecensus line `handled tag=GameplayCue.Ability.Soldier.Splinter.Explosion` proves delivery to
slot 0x2d0; a GC_..._C actor in the probe's `new-classes`, or the pictures, prove a notify.

### 14.5 How the Swarm and the flash draw here

- Swarm: not a cue. Its burst is the explosion actor BP_ToxinSphere_C (MEASURED grenade1 `new-classes`, pictures
  093-095), spawned by the stand-in mod/restore-local-explosion-actors.js (lines 1-30: the server's spawn).
- Flash: a duration effect's cues. MEASURED logs/hands-off-grenade1.txt 290-299: GameplayCue.Effects.Flashed is
  handled on the pawn and the dummy with events 0, 1 and 3 (active, while active, removed), never 2; and
  GC_FlashBlend_C x2 (line 66). Those events are raised where the effect is applied, not through the executed route
  (INFERRED, stock engine). The Splinter's burst is an executed cue (event 2), whose only client entry is slot
  0x520; its equivalent is therefore 14.3 (3).

### 14.6 Open

- Which ability system and avatar the server named. 0x247d0a0 plays the cue on the avatar from asc+0x390+0x10, so
  a projectile avatar must still be alive (the sibling at bundle 5364-5366 destroys itself 1 s after its cue:
  INFERRED as the pattern).
- The body behind Spectre's slot 0x558 (run-time table), and asc+0x341/0x388 for the projectile and the pawn.
- The server's fan-out after 0x3081e50 returns; what 0x308fab0 is.
- Whether the notify is loaded (14.4).

### 14.7 Second reader's check of section 14 (reading only, 2026-12-02)

Nothing was built, run or committed. I opened every offset myself with tools/image-dis.py and read the tables from
runtime/client-image.bin (base 0x7ff7831e0000). Marks as before.

Verdicts on the fifteen claims:
1. **Confirmed (READ).** 0x247d0a0-0x247d13f: the avatar is the weak get (0x3bfbbd0) of [asc+0x390]+0x10. A null
   avatar or a set asc+0x343 skips the play. Otherwise the cue manager is fetched (0x2458220, vslot 0x40, vslot 0x2b8)
   and its slot 0x2d0 is called with (manager, avatar, &tag copy, 2, params, 0). It always ends in `jmp 0x2458410`
   on r9, so it releases the parameters itself. r8 (the key) is never read, and there is no authority or net-mode
   test. Tables: image+0x74de630 and image+0x7652c38 (= 0x74de110+0x520 and 0x7652718+0x520) hold 0x247d0a0. No
   other place in the image points at it, and there is no direct call to it.
   **New:** the routine does not test asc+0x390 for null (`mov rcx,[rcx+0x390]; add rcx,0x10; call 0x3bfbbd0`),
   while the bridge's own shot branch does (LocalShotPresentation.h:42-43).
2. **Confirmed (READ).** Body 0x25cde80: returns when rdx is null; otherwise copies the tag, the 16-byte key and the
   parameters (0x24591f0 into its own frame) and calls [obj]+0x520 with the copies (0x25cded9). Both component tables
   hold 0x25cde80 at 0x490 (image+0x7515af8, 0x7785ec8). Slot 0x488 (0x25cdef0, the multi-tag sibling) also calls
   slot 0x520, once per tag (0x25ce097).
3. **Confirmed (READ).** Thunk 0x25df2c0 decodes, in order: 8 bytes into [rbp+0x60]; 12 bytes (qword+dword) into
   [rsp+0x30]; 16 bytes into [rsp+0x40]; parameters into [rsp+0x60] (0xc1 bytes zeroed). It then calls
   [this]+0x490(this, obj, &tag, &key, &params) at 0x25df5cd. tsv:4853 gives 0xf0.
4. **Confirmed (READ).** 0x24fd56e-0x24fd582: the parameters are copied, then [this]+0x520 is called with (this,
   &tag, &key, copy).
5. **Confirmed (READ, logs/native-symbols.tsv).** 235 native Net functions, 3522 hashed native functions, 0 hashed
   with Net. Rows 1053-1057 have flags 0x24c40 and rows 4851-4855 have 0x1080c40; none has 0x4000000. **Checked
   further:** every BlueprintCallable function whose parameters are cue-sized (0xc8-0x100 bytes) is listed. The
   ability system's 0xcc-byte `^AAsDDcb5...` (thunk 0x24ff570) passes a tag and a 0xb8-byte struct to slot 0x5e0
   (0x2491a90): an event, not a cue. GameplayAbility's 0xd8-byte `^AA+BjN6...` (thunk 0x253f1b0, this-slot 0x428)
   has the shape of K2_ExecuteGameplayCueWithParams (INFERRED); like the library call, it would reach 0x247c770. The
   image's other callers of 0x247c770 are 0x245f961, 0x24f0a91 and 0x337c268. No script route to slot 0x520 was
   found. The notify classes' own OnExecute (tsv 4739, 4746) are script-callable, but calling a notify ourselves would
   recreate the manager's choice, so it is not used.
6. **Confirmed for the two cases measured.** logs/hands-off-matchload2.txt has `client-travel-internal-kind`
   undefined on a real ASpectrePlayerController. That function is a client RPC (0x1820cc0), the same kind as the
   vision RPC. logs/hands-off-grenade3.txt has 36 "cue multicast not reachable". The general rule is INFERRED: the
   vision RPC itself was never tried from script. Also READ: none of the 201 native Net functions without
   BlueprintCallable is named anywhere in the game's script bundle.
7. **Confirmed (READ).** 0x24f0a73-0x24f0a91: if the ability system is null, the call is skipped; otherwise
   0x247c770. 0x247c770 copies the key from asc+0x168 (0x247c7b9) and the parameters (0x24591f0), then calls manager
   [vt]+0x290 with the copy as the fifth argument (0x247c7f1). It does not release them afterwards (0x247c7f7-0x247c80f).
   So the routine in slot 0x290 owns the copy (0x24a4d70 releases it at 0x24a4ec0).
8. **Confirmed (READ), one detail added.** 0x24a5080: authority = asc slot 0x558. 0x24a5086-0x24a509a: the local
   key. 0x24a50a3-0x24a50af: rep = slot 0x550, and a null rep skips the cue **before** either branch, so it also
   blocks the non-authority branch's inline play. The authority branch tests payload 0 and calls rep slot 0x30 (one
   tag) or 0x38 (several) (0x24a50ce-0x24a51b8). Payload 1 (effect cues, 0x24a53fa) calls rep slot 0x18 on the
   authority and 0x247c190 otherwise. Manager slot 0x2b8 (0x1a12fa0) is `mov al,1; ret`, so the pending list
   drops nothing.
9. **Confirmed (READ), with detail.** 0x3081e50 is entered through the interface at asc+0x130 (`lea rbx,[rsi-0x130]`,
   0x3081ef0). The cue is dropped at 0x3081f2c→0x3081f6f when three things hold: 0x308fab0(0x1ab2fe0(asc)) is
   non-null, 0x3081920(asc) is non-null, and [asc+0xa8]+0x114 is 3. 0x3081920 returns +0x850 of one of three
   objects:
   - the actor info's +0x18 object, when it passes the class test 0x36ac6d0;
   - otherwise the +0x08 object, when it passes the same test;
   - otherwise [[[+0x08 object]+0x100]+0x838]+0x2a8, after the tests 0x354fa30 and 0x30951e0 (0x308192a-0x30819f8).

   "The player controller's" is therefore INFERRED for the class at 0x36ac6d0. Spectre's FromSpec override 0x3081a20
   (interface slot 0x18) carries the same test (0x3081a4a-0x3081a7c).
10. **Could not check; the inference is strengthened, and one premise is refuted.**
   - Refuted: "the candidate did not record which ability system it used". The probe recorded that ability system's
     avatar: every Splinter `cue-execute` row in logs/feel-grenade2-script-6-grenade-effects-collect.json has `asker`
     BP_Spectre_Pawn_FT_C. That is the probe's `args[0].AvatarActor`, mod/probe/grenade-effects.js:106 (MEASURED). So
     the ability system's avatar was the thrower's pawn: player-owned, not a projectile.
   - New MEASURED agreement, across earlier runs: the census logged 47 effect cue requests
     `GE_Soldier_Adrenaline_Heal for=BP_Spectre_Pawn_FT_C` in logs/hands-off-sounds1.txt, and 94 in
     logs/hands-off-listen1.txt. Neither run has a single `Adrenaline.Healing ... event=2` handled line, and sounds1
     used only 46 of its 96 handled lines. Every handled executed cue in logs/ is either a bridge shot cue on the
     weapon or a bot dummy's cue (RadialDamage, Camera.Shake, Burning).
   - Which instruction drops the cue is still unmeasured: 0x3081f2c, a null rep (asc+0x341/0x388), or Spectre's
     slot 0x558 saying "not authority" together with a key that is not local.
   - The same gap hides every executed cue on the player's own ability system, not only the Splinter's (INFERRED from
     the above; reported, not repaired here).
11. **Confirmed (MEASURED logs/hands-off-grenade1.txt 222-223),** with one correction: the dummy's cue is payload 1.
   It went through the flush's 0x24a53fa branch (rep slot 0x18 = 0x3081a20), not through the 0x30/0x3081e50 path. It
   agrees with the gate only by the same test in a sibling routine.
12. **Confirmed (READ, MEASURED).** logs/range-bridge.log 134218, 134572 and 135096 read "Original local shot cue
   delivery connected"; the log has 172 such lines. LocalShotPresentation.h:59-68 puts localDispatchShotCue in slot
   0x290 only when the table is image+0x74ec928 with 0x24a4d70 and 0x24a0a20. "Every session" is not checked line
   by line.
13. **Confirmed (READ),** with two differences: 0x247d0a0 fetches the manager itself (0x2458220 chain) and passes a
   copy of the tag; the bridge uses the manager it was given and the caller's tag.
14. **Confirmed (MEASURED grenade1)** for the flash and for the Swarm's actor, but not for the pictures:
    - flash: Flashed handled with events 0/1/3 on the pawn and the dummy (290-299); no Flashed event=2 in any log;
      `GC_FlashBlend_C x2` at line 66;
    - Swarm: `BP_ToxinSphere_C x1 / appeared: y`;
    - the pictures (093-095) were not re-viewed.
15. **Confirmed (READ).** logs/map-file-list.txt has 864 lines, all .umap; runtime/inspected-assets/Spectre/Content
   holds only ScriptBundles. No GC_ name for the Splinter exists in logs/ or in the bundle.

What section 14 did not consider:
- **The recovery replaces the game's own server part instead of adding the message.** The described change returns
  without running 0x24a4d70. For that tag, the authority route's own code never runs: the pending cue, the flush and
  0x3081e50's effect-context step (0x3081e85-0x3081eec, which on role 3 calls the context's vslot 0x68). On the
  dedicated server that code ran, and the client then received the message. The owner's rule allows a stand-in only
  for the message. The game's own receiving body shows how to add the message without consuming the request: it
  copies, then calls 0x520 with the copy (0x25cdec4-0x25cded9). Grenade2 already ran the original route with this
  very request: no error and no crash (MEASURED, hands-off-grenade2.txt report lines `errors 0`). So keeping it costs
  nothing that has been seen.
- **Missing null guard:** see claim 1. The call must check that asc and [asc+0x390] are both non-null.
- **14.6's "a projectile avatar must still be alive"** does not apply to grenade2's choice: the avatar was the
  thrower's pawn (claim 10). So 0x247d0a0 would play the cue on the thrower's pawn, with the place in the parameters.
  Whether the notify draws at Location or on the target actor is still open.
- **Measure before building.** Whether the original route hands the Splinter tag to slot 0x2d0 at all is not settled
  offline. If it does, and nothing is drawn, the bridge change cannot help, because the cause is then the notify or
  the target.

Whether the recovery stands: **only in a corrected form, and only after one measurement.** As it should read:

> Step 1, measurement (no new code). A run with grenade2's candidate (the version in commit 2261cf3,
> `git show 2261cf3:mod/candidate/explosion-notices.js`, as its own step or script stage), with the `presentation`
> stage (cuecensus) entered before the Splinter throws. Term: the bridge's lines in that run's transcript show no
> `Cue census handled tag=GameplayCue.Ability.Soldier.Splinter.Explosion` line while the handled budget (96) is not
> used up. If such lines appear, stop: the cause is then downstream (the notify or the target), and the bridge change
> below is not built.
> Step 2, bridge change (described only). In localDispatchShotCue (tools/LocalShotPresentation.h:37), in the branch
> that is not a local shot, when asc is non-null, [asc+0x390] is non-null and nameAt(tag) is
> "GameplayCue.Ability.Soldier.Splinter.Explosion", and inside the existing __try:
> (1) Copy the 12-byte tag and the 16-byte key into the bridge's stack, and copy the parameters into an 8-aligned
>     0xd0-byte stack buffer with the game's copy routine 0x24591f0(dest, src), as 0x25cde80 does.
> (2) Call the original 0x24a4d70(manager, asc, tag, prediction, parameters) unchanged. That is the game's own server
>     part, and it releases its own parameters.
> (3) If the ability system's table slot 0x520 is base+0x247d0a0, call it with (asc, &tagCopy, &keyCopy, copy). Do
>     not release afterwards: 0x247d0a0 releases the copy itself. If the slot does not match, release the copy with
>     0x2458410.
> Game's own: the script parameters and the execute call, 0x24a4d70 and its flush, 0x247d0a0, manager slot 0x2d0
> and the notify. Stand-ins:
> - the server's execution (when, on which ability system, with which parameters; grenade2's choice gives the
>   thrower's pawn's ability system);
> - the server's message to this client (the bridge's call to 0x520).
> Nothing new is written into the image; slot 0x290 is already the bridge's. Proving terms add, from the census:
> exactly one `handled tag=GameplayCue.Ability.Soldier.Splinter.Explosion ... event=2` per sub-grenade explosion. Two
> would mean the original route also delivered, a double play. Add the pictures of the Splinter windows against
> grenade2c, and a new class in `new-classes` if the notify is an actor.

## 15. The notice-only step and its proving pair grenade4c / grenade4 (prepared 2026-12-02; nothing run)

### 15.1 What exists

- `mod/candidate/explosion-notice-only.js` (repaired): part (a) of `mod/candidate/explosion-notices.js` alone, the
  game's own `Client_OnExploded` once per explosion on the next tick, with the same stand-down. Repairs to the file as
  the earlier session left it (READ, its committed form in 3bc0ceb):
  - the header still described the cue as a stand-in and named the two-notice patch;
  - the cue's leftovers (`cue-run`, `cue-delivered`, `no-tag`, `cue-watch`, the tag clock with `Date.now()`, the reads
    of the hit and the tag) are gone, so a projectile's unreadable tag can no longer count as an error;
  - it has its own global `global.localExplosionNoticeOnly` and refuses to install while `global.localExplosionNotices`
    (the two-notice candidate) is installed, so that no projectile gets the notice from both.
  Counters per class: `called`, `already`, `stood-down` (true/false), `errors`. Report: `active`, `seen`, `listening`,
  `classes`, `errors`. The notice lines are character for character those of the two-notice candidate (the test
  checks).
- `tools/test-explosion-notice-only.cjs`: 13 tests, 13 pass (MEASURED, node --test, 2026-12-02), with deliberate
  breaks (the routine throws, the delegate refuses, the actor list throws, unreadable `bExploded`, tag and name, remove
  while a notice waits, a second install, another controller). The fixture's clock answers `Date.now()`; the candidate
  stamps no time. Seven deliberate mutations of the candidate (stand-down removed, counter removed, the call made
  inside the game's delegate, the once-guard removed, the two-candidate refusal removed, errors swallowed, the watch
  counting unbound projectiles) each fail at least one test (MEASURED, scratch copies). The two-notice test still
  passes 9 of 9.
- `tools/pending/allnight/grenade/explosion-notice-only-setup.patch`, made as the two-notice patch was. v65 gets
  `mod/restore-local-explosion-notice-only.js` (new in the patch: the candidate's code from `(function(){` on, with a
  step header) as step 37 directly after the explosion-actor step, success text `"ran":true`; the leave handler
  disposes `global.localExplosionNoticeOnly`; `tools/test-range-setup-manifest.ps1` checks the place, the line, once
  only, not in v60, the step equal to the candidate, the default word and `"ran":true`, and v65 = v60 + 5 steps.
  With it applied the manifest test PASSED and the node test passed 13 of 13 (its step-equality test then active).
  Then `git -c core.autocrlf=false apply -R`; the three loaded files' sha1 equal those before the edit (3756edd5
  navigation, 19fa3b48 manifest, 3f20b371 manifest test); `git apply --check` on the committed files is clean (all
  MEASURED, 2026-12-02). It must not be applied together with `explosion-notices-setup.patch` (both change the same
  manifest-test lines).

### 15.2 Part 2 (the cue): nothing written

The condition for a script candidate does not hold: the route of section 14 needs a bridge change (no script call
reaches slot 0x520: 14.3 and 14.7 claim 5, READ), and the second reader's verdict (14.7) is that the recovery stands
only in a corrected form and only after one measurement. So there is no `explosion-cue.js` and no run grenade5. The
next cue step is 14.7's step 1 (a census run with grenade2's candidate); it is not entered here.

### 15.3 The runs

Tags checked unused: `logs/hands-off-grenade4c.txt` and `logs/hands-off-grenade4.txt` do not exist (2026-12-02).
The stage list is section 10's, unchanged except that the report stages send `mod/candidate/explosion-notice-only.js`
(the word `report` only reads; in the control it replies `installed` false, "not installed"). Silent (no
-MasterVolume, no sound stages); pictures only in entry 2. About 8 minutes each. Script numbers as in section 10:
1 report; 6 and 8 Splinter collects; 9 report; 13 and 15 Swarm collects; 16 report; 20 report after kitsthree;
entry 2: 24 Splinter picture series, 26 Splinter collect, 29 Swarm series, 31 Swarm collect, 32 report. The
runner's script path rule (`tools/run-hands-off-session.ps1`:333) accepts the file name (READ).

Control, the owner's build as committed (36 steps):

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag grenade4c -Stages gate,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-dummy-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,gate,kitsthree,script:mod/candidate/explosion-notice-only.js:report,leave,reenter,gate,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-splinter,script:mod/probe/grenade-effects.js:throw-floor-primary:12,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-swarm,script:mod/probe/grenade-effects.js:throw-floor-tertiary:12,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,leave

Patched, in the same block directly after the control. First
`git -c core.autocrlf=false apply tools/pending/allnight/grenade/explosion-notice-only-setup.patch`, then

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag grenade4 -Stages gate,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-dummy-primary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:throw-floor-tertiary:10,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,gate,kitsthree,script:mod/candidate/explosion-notice-only.js:report,leave,reenter,gate,script:mod/probe/grenade-effects.js:install,script:mod/probe/grenade-effects.js:kit-soldier,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-splinter,script:mod/probe/grenade-effects.js:throw-floor-primary:12,script:mod/probe/grenade-effects.js:collect,script:mod/probe/grenade-effects.js:kit-guardian,script:mod/probe/kit-select.js::15,script:mod/probe/screen-shot.js:series-70-100-swarm,script:mod/probe/grenade-effects.js:throw-floor-tertiary:12,script:mod/probe/grenade-effects.js:collect,script:mod/candidate/explosion-notice-only.js:report,script:mod/probe/grenade-effects.js:dispose,script:mod/probe/grenade-effects.js:kit-restore,script:mod/probe/kit-select.js::15,leave

then `git -c core.autocrlf=false apply -R tools/pending/allnight/grenade/explosion-notice-only-setup.patch` and
`git status --short` (no `mod/restore-local-explosion-notice-only.js`, the three files unmodified), each logged in the
block log.

Terms, by the letter (section 10's terms 1-3, 6-8 and 10 as corrected in runs.md; expected numbers from grenade4c):
1. Transcripts: grenade4 "37 setup steps ran in-game", grenade4c "36 setup steps"; in both "reenter: second range
   entry completed its in-game setup", "completed with the game still running", closed by this runner, "saved
   settings changed by this run and restored"; no crash folder newer than the block's start
   (`python tools/read-crash-dump.py list`); the block log shows "patch applied" before grenade4, "patch taken out"
   after it and "setup files are as committed".
2. grenade4 script 1: `"installed":true`, report `errors` empty, every class `errors` 0 (it may list the puck,
   `GAP_RedeployThrowProjectile_C` called 1). grenade4c script 1: `"installed":false`.
3. Collects 6, 8 and 26 of grenade4: 9 projectiles, 9 exploded; each of the 8 `GAP_Soldier_Splinter_SubProjectile_C`
   rows has `client-calls` 1 and `hidden-250` true, 24 of 24 (grenade4c: 0 and false, 24 of 24); window
   `client-calls` `base GAP_Soldier_Splinter_SubProjectile_C` 8 and `base GAP_Soldier_Splinter_C` 1 (no
   `splinter-child` key is required, section 11 term 3). The same windows' `fx` have no `cue-execute` row with the
   Splinter's template in either run (no cue is requested).
3b. (In place of terms 4 and 5, which were about the cue.) Report 9: the child class called 16, already 0, stood-down
   false, errors 0; `GAP_Soldier_Splinter_C` called 2, errors 0. Report 32: child called 8, main called 1, errors 0.
   Report `errors` empty in reports 9, 16, 20 and 32.
6. Damage, windows 6, 8 and 26: dummy-before/after and the `new-classes` dummy entries identical to grenade4c's same
   windows.
7. Swarm, collects 13, 15 and 31: as grenade4c (projectiles, `new-classes` BP_ToxinSphere_C 1, Burning and Poisoned,
   dummy values), plus exactly what the notice adds: `client-calls` `base GAP_ToxinGrenade_C` 1 and one `fx` row
   `system-at` `NS_ToxinGrenade_Explosion` per window. Report 16: `GAP_ToxinGrenade_C` called 2, errors 0.
8. kitsthree: grenade4's `kits (three)` line and its per-kit `errors` equal grenade4c's. Report 20: no class with
   errors. The flash slot reads as in grenade4c (Effect.Flashed on self and dummy, `GC_FlashBlend_C` 2); the flash
   grenade gets the notice only (called 1), no cue.
10. Every `gate result` line of grenade4 reads as grenade4c's, line for line (grenade2c had True, False, True).
11. Pictures, entry 2, Splinter series (script 24, about 70 at 100 ms). The range judged is grenade4c's 038-053, the
    range in which grenade2c showed the dark splinter bodies on the floor and against the targets; if grenade4c's
    bodies lie in another range, that range of grenade4c is judged instead. From 042 on, every place where grenade4c
    shows the body of an exploded sub-grenade shows none in grenade4's picture of the same number. Bodies still in
    flight or not yet exploded may show in both. Named picture by picture in the record. No burst is expected or
    required.

Decision rule: the step goes into the owner's build only if terms 1-3, 3b, 6-8, 10 and 11 hold by the letter. If
grenade4c is unusable (a throw window without its projectiles), nothing is adopted on this pair. A known flaw is kept
for comparability with grenade2c: the list's second gate leaves the body off the dummy ("body swapped: False",
section 11 term 8).
