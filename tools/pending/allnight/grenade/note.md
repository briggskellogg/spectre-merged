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
