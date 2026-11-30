# The enemy's animation shown, and the range still removes and respawns (2026-11-30, file-only)

Nothing was launched. No file the player's build loads was changed. New files:
- `mod/candidate/enemy-presentation.js`: the candidate.
- `tools/test-enemy-presentation.cjs`: 19 tests, plus 22 deliberate breaks, each caught.
- `mod/restore-local-enemy-presentation.js`: the setup step's file. It is named by no list until the patch is applied.
- `tools/pending/v65-enemy-presentation-setup.patch`: NOT APPLIED.
- `tools/pending/block-1130c/enemy-runs.json`: runs `enemy1` and `enemysetup1`.

Scratch: `...\scratchpad\round3\` holds:
- `uber.txt`: the spawner's ubergraph, disassembled with the block-1130 `kdis.py`;
- `make-patch.cjs`;
- `make-runs.py`;
- `step-header.js`.

Marks used below: READ (file and line or offset), MEASURED (a number in a named log), INFERRED.

## 1. What did not happen under Role 1, and when the Role matters

### The step that is missing: the old body's removal. The respawn happens.

**MEASURED.**
- deathshow1 and deathshow2:
  - script-7 has `lingering-dead` 1.
  - script-15 has `restored-dead` 1 and `gone` 0, tens of seconds after the kill.
  - So the old body was never pending kill.
- flinch2: script-11 has `lingering-dead` 1.
- The new dummy does appear under Role 1:
  - facts `dummies-seen[1]` at +1,604 ms (deathshow1) and +1,599 ms (deathshow2);
  - in deathshow2, the watch's hp column turns 0 -> 100 at +1,496.
  - The watch's "1 pawn" (term 8) is therefore the watch staying on the lingering body. INFERRED, as the run notes say.
- Control (deathfacts1, Role 3):
  - every cell of the old body is "pending kill" at +1,488;
  - its `gone-ms` and dummy 1's `seen-ms` are both +1,584;
  - the watch's second pawn is at +1,501 (death65b: +1,497).

**READ.** `logs/dummy-death-blueprint-v43a.txt`, `ExecuteUbergraph_BP_ShootingRange_BotSpawn` (`scratchpad\round3\uber.txt`):
- `OnDeath` enters at 0x1ce8. It calls the guard `^AAYNyxJi0oiPATHJ7-JpS4XnT` with no context, so on the spawner itself. That is the Actor function at native 0x5dab8c0, INFERRED `HasAuthority`; the spawner is untouched, so this is not the dummy's Role. The guard is followed by `Delay(self, member f780)` (0x1d06), which resumes at 0x000f.
- 0x000f does the following:
  - if `IsValid(member bc80)` (the target dummy), it calls by name with that pawn as its one argument (0x0036; INFERRED `KickBot`, the spawner's function that takes the pawn);
  - then a call by name on member b8c0 (0x004d, not named);
  - then member flag e0c0 := false (0x0071). `SpawnBot` (0xbf4) sets that flag true and returns early while it is true (0x0c12).
- `KickBot` (515 bytes) does the following:
  - it calls `GetController()` on the pawn and casts it to `SpectreAIController`;
  - it calls the Controller function `^AASNjRZrxueqdDAKFh3zkzwFD` twice (native 0x5e93c00; INFERRED `UnPossess`);
  - when the game mode is a `SpectreMatchGameMode` and its flag (member 2ad80) is false, it calls the game mode's `^AAUGAnDhx66u3hPhwt-6+psBh(controller)`, then calls by name on the pawn (name index 0x27b1870; INFERRED a destroy) (0x01ae..0x01d7).
- `SpawnBot` (0xbf4..0xe01) does the following:
  - when the game mode's same flag is set and the controller is valid, it calls the game mode's `27b3ed1(controller, self)` and `^AAwHDWKEqiBqScPoo-qxZ1yW8(controller, self, true)`;
  - otherwise it gets a new controller from `^AAcPUj1eJp4RKpP3I-VE+iLHJ()`;
  - then it takes `K2_GetPawn` as the new dummy and binds `OnDeath` to its `OnDeath0`.

**INFERRED.** Which engine call removes the body is not read. The game-mode functions have no row in `logs/native-symbols.tsv`. The candidate causes for the refusal are:
- the engine's `DestroyActor` refusing a non-authority actor (from the UE 4.27 source; not found in the image by the earlier reader's scans);
- the life-span setter image+0x55e1ce0 arming only for Role 3 or a torn-off actor (READ 0x55e1d05..0x55e1d20).

Either way the removal comes at the end of the spawner's own Delay. MEASURED in the control at +1,488 at the latest; it fits the respawn at +1,497 to +1,584.

### Where the Role matters

| Moment | Time after the kill | Reads the Role? | Under Role 1 |
|---|---|---|---|
| The adapter's death call (`OnDeathBP`) | 0 | the dummy graph has no Role test (READ, candidate-shown.md 5) | MEASURED ran; `deaths-seen` 2, the same 3-ring pattern as the control kill |
| The bridge's death routine | +31 to +47 ms (status lines) | the body reads none; the callee 0x32e2390 writes pawn+0x4f0 and anim+0x600 only for Role 3 (READ, statue-and-flinch.md, second reading) | MEASURED ran (status 4 calls 1); extra-0 stays 0 |
| The montage shown | +33 to +750 | the mesh tick 0x30d39f0 reads the owner's Role every frame (READ) | MEASURED 43 moving rows; at Role 3 there are 0 |
| The ragdoll start (physics on) | +545 to +613 (Role 3), +753 (Role 1) | none found | MEASURED on in both cases, the row after the montage's last; the body falls in both (deathpics1, deathshow1 head-z to -76) |
| The removal | +1,480 to +1,488 (control) | INFERRED as above | MEASURED not done |
| The respawn | +1,497 to +1,604 | the spawner's guard is on the spawner itself (READ) | MEASURED done; the new pawn is Role 3 |
| The flinch montage shown | 0 to 600 after each hit | the mesh tick, as above | MEASURED shown on 5 of 5 hits (flinch2) |
| A fresh dummy's weapon draw | 0 to 1,000 after spawn | the mesh tick | MEASURED frozen at Role 1 (deathshow2 obs. 3); it moves at Role 3 (deathfacts1) |

So the Role must be 1 from before each montage until the montage ends, and 3 again before about +1,480. Physics comes on at +753. That leaves about 700 ms between the two.

## 2. The arrangement

These rules hold for every range dummy, from the moment the look sees it:
- **Role 1** (STAND-IN, named: the value a client's copy had). RemoteRole is left as it is.
- **Role 3 back** (the value read before the write; no number of the file's own) when the dead body's mesh simulates physics. That is the game's own ragdoll start at the death montage's end.
  - The look runs every 50 ms only over bodies that this file changed. The look's period is a STAND-IN for a notification.
  - Physics is read as `mesh.IsAnySimulatingPhysics()`, the death-facts column MEASURED tonight.
- **Backstop:** a newer dummy seen while a dead body still reads 1 puts that body back (`restored-late`). The removal has then most likely been missed; a run reads it as outcome (c).

The other plausible arrangement is a word of the same file, `install-at-hit`:
- Role 1 is written only on a hit, just before that hit's flinch is sent, or right after the death call (deathshow1's measured order).
- It keeps a fresh dummy's weapon draw at Role 3 (moving, as measured).
- Its flinch order (write, then broadcast in the same script task) is unmeasured.

The plain word `install` (from the moment the dummy is seen) is the one the files support best:
- flinch2 and deathshow2 measured exactly this Role-1 timing;
- it is also what a client's copy of the enemy was.

Its MEASURED cost is a frozen weapon-draw pose on the new dummy. It is written down in the runs and not judged.

Rejected:
- **Role 3 back at the death montage's end, read by the montage name.** A flinch still playing at the kill could trigger it early and freeze the death. Physics on is MEASURED in every run, one row later.
- **Hooking the spawner's removal call.** It is not reachable from script.

The flinch sender is dummy-flinch.js's own:
- the same calls with the same arguments and the same stand-ins (hit location, component, bone, shot direction, damage type);
- the same skips (the kill, a dead flag, not a dummy, the player's bodies, no damage, the 60-broadcast cap);
- chained after any consumer already on the damage feedback's hook, as in flinch2;
- its report is kept under `flinch`.

The file never writes to a pawn of `pc.PlayerState.getAvatarPawns()` or `K2_GetPawn()`, nor to anything whose name is not the dummy class's.

Health is read only from an avatar state that still names this pawn, because the avatar moves to the new dummy (MEASURED in deathshow2).

On its own error it halts:
- it sets `halted` and `halt-reason`;
- it puts every Role back;
- the death call and the hits still pass on.

An error of the lifecycle adapter's own is answered as that adapter answers it (`Lifecycle error: ...`) and counted in `adapter-errors`. That is not a halt.

`remove` (and the leave handler's `dispose()`) does the following:
- it unwraps the death call and the hook only if they still hold this file's own;
- it takes its delegate bindings off;
- it puts Role 3 back on every changed body still in the world that still reads 1, whether alive, dying or dead.

## 3. Tests

`node --test tools/test-enemy-presentation.cjs`: **19 of 19 pass**. The candidate runs behind the real lifecycle adapter and, where named, the real kill-feed step. The range is restated as follows:
- the bridge's routine at +47;
- the death montage;
- physics at +753;
- the spawner's removal at +1,480, refused when the body is not Role 3;
- a new dummy at +1,500;
- the Blueprint's flinch;
- a frame every 16 ms counting "shown" frames (montage active, Role not 3).

The break list in the last test has 22 breaks, and every one is caught. The task's four named cases are each covered by a test:
- a second dummy appearing;
- a dummy gone;
- remove while a body is dying;
- the kill feed attached before and after.

The other breaks:
- the word not cleared;
- no Aux;
- no put-back at the ragdoll;
- a put-back that writes nothing;
- dead bodies given Role 1;
- the player's bodies not excluded;
- remove leaving Roles;
- unconditional unwrap and unhook;
- the earlier consumer not called;
- a halt leaving Roles;
- the look or the timer throwing out;
- a flinch on the kill;
- no look after install;
- at-hit writing at install;
- the death call skipped when halted;
- any Role overwritten;
- the adapter's error thrown on;
- no already-installed answer;
- the dying body never marked;
- no late backstop.

The test also holds `mod/restore-local-enemy-presentation.js` equal to the candidate from `(function(){` on, as `tools/test-actor-state-machines.cjs` does for the kit machines' step.

## 4. The setup step (NOT APPLIED)

`tools/pending/v65-enemy-presentation-setup.patch` (git diff, LF) does the following:
- In `tools/range-setup-manifest.ps1` it adds v65 step `S 0 mod/restore-local-enemy-presentation.js "installed":true` **directly after the kill-feed step** (36 in all; position 29). The reasons:
  - it wraps `global.localDummyLifecycle.onDamage` (an earlier step);
  - it needs the damage feedback adapter's hook (`onAnnounce`, v4);
  - it chains after the kill feed's consumer, so the kill feed keeps getting every hit first. That is the order flinch1 and flinch2 measured (`chained` true).
- In `mod/restore-local-navigation.js` it disposes `global.localEnemyPresentation` after the kill feed. By then the feedback adapter has already cleared its hook, so nothing is put onto a disposed adapter.
- It extends `tools/test-range-setup-manifest.ps1`:
  - placement right after the kill-feed step, after the lifecycle step and before the leave handler;
  - the step appears once, and its text;
  - v60 does not get it;
  - v65 = v60 + 4;
  - the step equals the candidate, and its plain word is `install`;
  - the leave handler line.
- It extends `tools/test-range-leave.cjs` (the disposal list).

Checked in a scratch worktree (`git -c core.autocrlf=false worktree add --detach`, HEAD fb53e88, since removed):
- `git apply` succeeds, and `git apply --check` passes on the working tree.
- `test-range-setup-manifest.ps1` passes: "from v60 32 setup steps".
- `Get-RangeSetupSteps`: v58 25, v59 26, v60 to v64 32, v65 36.
- `test-range-leave.cjs` 3/3, `test-enemy-presentation.cjs` 19/19, `test-dummy-flinch.cjs` 20/20, `test-kill-feed.cjs` 20/20, `test-dummy-client-copy.cjs` 16/16.
- `test-actor-state-machines.cjs` fails in the worktree only because `runtime/` (the bundle) is not in a worktree. It passes 40/40 in the main tree, and the patch does not touch it.

## 5. Runs (`tools/pending/block-1130c/enemy-runs.json`)

- **`enemy1`**:
  - the build as it is (35 steps);
  - the first entry is a control kill;
  - in the second entry the candidate is installed by script stage, then death-facts and the hit-reaction watch as deathshow1 used them (four watch collects, as flinch2);
  - report, the kill feed's report, six facts pages, then remove before leave.
- **`enemysetup1`**:
  - needs the patch, and runs only after `enemy1`'s outcome (a);
  - the ordinary path; only `report` words, read in each entry;
  - the watched kill is in the second entry.
- Both:
  - have deciding terms with tonight's runs as controls: the flinch per hit, the death pose, physics at the montage end, the Role back before removal, exactly one new dummy 1,400 to 1,700 ms after the kill with the old body gone, hp per shot, and the kill feed and feedback lines;
  - add 36 steps in both entries (the launcher log) for `enemysetup1`;
  - carry safety terms (closed by the runner, crash dump, saved settings, census) and a MEANING clause for each failure.
- The commands contain none of `% " & > | ^ <`. Each has two range entries, `hitsetup` once per entry, and the watch only in the second entry.

## Open (every issue)

- Everything about the running game here is unmeasured. Whether Role 3 at the ragdoll start is enough for the removal is the run's D4.
- The removal call itself is not read: the by-name call 0x27b1870 on the pawn, the game mode's two functions and the `DestroyActor` role test. If the game-mode flag is set in the range, `KickBot` returns before it, and the removal is then elsewhere (the game mode's respawn function is a candidate).
- What calls `SpawnBot` after `OnDeath` is not read (the call by name on member b8c0 at 0x004d is not named).
- The double death call per kill (`deaths-seen` 2) is not explained. It comes from the bridge's ring pattern, which is the same in the control.
- The new dummy's frozen weapon draw under `install` (MEASURED in deathshow2) is not addressed. `install-at-hit` avoids it and is unmeasured.
- The idle drift at Role 1 (2.6 to 2.9 cm, flinch2) stays.
- The ragdoll's continued fall after the Role goes back to 3 is INFERRED from the Role-3 control's fall (deathpics1).
- The flinch stand-ins of dummy-flinch.js stay: hit location, component, bone, shot direction, damage type, and the sender itself.

## Second reader (2026-11-30, file-only)

- Re-derived, agrees: MEASURED in deathshow2's facts, the old body's avatar state turns null at +1,502 (the unpossess of the spawner's step at 0x000f) while the body stays at Role 1 and is never pending kill; in deathfacts1 (Role 3) pending kill comes at +1,488. So the spawner's step after the Delay runs under Role 1 and only the removal in it fails. The TearOff/SetLifeSpan pair at the death is off (kill-server-half.md 10, MEASURED `tearOffOnDeath:false`), so no removal is armed at the death itself; Role 3 at the ragdoll start (+753) comes about 700 ms before that step.
- The step file equals the candidate from `(function(){` on; `git -c core.autocrlf=false apply --check` passes on the working tree; in a scratch worktree with the patch: manifest test PASS, v60 to v64 32 steps, v65 36 (enemy step at 29, right after the kill feed), leave test and candidate test 22 of 22.
- Fixed in `block-1130c/enemy-runs.json` (checks: `tools/test-enemy-runs.cjs`, 5 of 5; each fault check fails on the old text):
  1. T0 named the feedback json files as holding 'rounds 12 -> 6'; that text is in the transcript (`feedback-1: rounds 12 -> 6`, flinch2), not the json. Now the transcript.
  2. D3 allowed four 16 ms rows between physics on and Role 3; a 50 ms look plus a late frame plus the next sample can take six. Now seven rows (about 110 ms) and before +1,400.
  3. enemysetup1 (a) kept the step without the limit that no dummy given Role 1 after its own spawn is shot in either run. Written beside (a) now.
- Open, added: neither run shoots a respawned dummy under the arrangement (its draw froze at Role 1 in deathshow2); a run with a second kill in one entry is needed before the step is trusted for the player's second kill. Not fixed: on 'the range is no longer live' the look stops without putting Roles back (the leave handler's dispose does it).

## Adoption (block 1201, 2026-11-30, file-only)

The owner said "Yes, adopt it". Nothing was launched; the patch is regenerated, not applied.

- **Default changed** (`mod/candidate/enemy-presentation.js`, and the step file `mod/restore-local-enemy-presentation.js` with the same code from `(function(){` on). No word and `install` now mean `at-hit`: a dummy keeps role 3 until its first hit or its death call. `install-at-hit` names the same arrangement. The from-spawn arrangement is reachable for tests only, under `install-from-spawn` (mode label `from-start`, as before). The report's `version` is now 2, so that a run can tell the new file from the old one.
  - MEASURED basis: enemy3 held every term for the first dummy and the respawned one. enemy2 showed the respawned dummy freezing under from-spawn.
- **The step cannot fail the range setup.**
  - READ, `tools/LocalRangeBridge.cpp` `lifeRunStep`: the setup judges a script step by `strstr` of its success texts in the reply. A reply over the 8 KB buffer keeps only a prefix. A failed step stops the setup with the player's input held (`tools/start-merged.ps1` line 203).
  - Every reply of the file now begins with `"ran":true`. That covers every word, every refusal, the not-serializable fallback and an error of its own. The manifest line's success text is `"ran":true` (`T 'ran'`), not `"installed":true`.
  - `installed` and `reason` still say what happened. A missing or other-version lifecycle adapter, a missing feedback adapter or consumer hook, a missing dummy class, a refused wrapper or hook, an unreadable word, or an error after the hooks were set each give installed false with a reason. Anything already attached is disposed. Nothing throws.
  - Tests cover each case, including the reply prefix.
- **Tests.**
  - `tools/test-enemy-presentation.cjs`: 22 of 22. New checks cover the defaults, all three words, a dummy spawned after the install keeping role 3 through its draw until its first hit, the never-fail cases and the step file. 14 new breaks of the changed parts, 36 in all, are each caught.
  - `tools/test-enemy-runs.cjs`: 6 of 6, with one check of the new run file.
- **Patch** (`tools/pending/v65-enemy-presentation-setup.patch`, regenerated against the working tree at ff76d97). It touches the same four files as before. The only changes are the manifest line's success text and the manifest test's checks: the line, the `at-hit` default and the reply prefix.
  - In a scratch worktree it applies. The manifest test says PASS. v60 to v64 have 32 steps and v65 has 36, with this step at index 28 directly after the kill feed.
  - `node --test` passes 106 of 106 for range-leave, enemy-presentation, kill-feed, dummy-flinch and actor-state-machines. The worktree was given a copy of the runtime script bundle that the last test reads.
  - The working tree stays unpatched: `apply --check` passes and `apply -R --check` fails.
- **Kill feed under the candidate.**
  - READ, enemy3 script 10: kills-seen 2, feed-calls 2, both rows sent true and heard 1. heard 1 means the HUD's own OnKillEvent fired during the ShowKillEvent call. enemy1 script 10 shows one kill and one call, sent true and heard 1.
  - The kill feed's `attached false, chained false` is expected. The candidate's consumer sits on top of the hook and calls the kill feed's first; the candidate reports attached true and chained true.
  - Not shown: that the entry is drawn on screen.
  - The proving run reads the same fields in scripts 2 and 11.
- **Proving run** `enemysetup2`: `tools/pending/block-1201/enemysetup2-run.json`, started by `tools/pending/block-1201/run-enemysetup2.cmd`. It needs the patch applied first.
  - Limits found while composing it (READ): `logs/range-setup-result.txt` is rewritten at every setup, so only the second entry's step reply is kept and the first entry's state comes from its report. The `dummy` stage's recordings keep fixed names, so the second entry overwrites the first's.
- **Open.**
  - Not second-read: this session had no reviewer agents.
  - Everything about the step in the player's path is unmeasured until `enemysetup2`.
  - The first entry's flinch and death are not watched.
  - Whether the kill feed entry is drawn on screen is not read.
  - The open items listed above still stand: idle drift, the removal call, the double death call, and the flinch stand-ins.
