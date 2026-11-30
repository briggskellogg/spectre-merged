# Sprint: the sub-tick switch, built for one unattended run (2026-11-30)

Rules kept: no game, launcher or runner was started; no existing file in the working tree was changed; the patch was
built in a scratch worktree only. Marks: MEASURED (a command's output here), READ (file:line), INFERRED.
Background: tools/pending/sprint/time-slice.md (the property '^ABCEV9TQHm60E+JETnxhPlGLe' is the movement state's
+0x108, INFERRED name bSubTickMovementEnabled; the game's default is false; mod/configure-native-local.js 20-22 sets it
true on both of the player's bodies).

## The three files

| file | what it does |
|---|---|
| `mod/candidate/fixed-tick-movement.js` | A runner stage, not a setup step. Words: `report` (also no word; read only), `off` (writes false to the one property on both avatar bodies), `on` (writes true, the control: what the setup does today). Unknown word: refused, nothing written. |
| `tools/test-fixed-tick-movement.cjs` | 14 offline `node --test` tests on stand-ins; every game object is a Proxy that records each property set. `FIXED_TICK_MOVEMENT=<file>` runs them on another copy. |
| `tools/pending/v65-fixed-tick-movement-setup.patch` | Changes only mod/configure-native-local.js: lines 20-22 (two comments and the assignment) become a four-line comment; the property is no longer written. |

### The candidate's reply

One JSON string, always with `word` first and `problems` (collected read errors) last.
- `report`: `net-mode`; `controller` {name, role}; `bodies[]` {name, role, possessed, value, value-type,
  fixed-tick-authority, actor-location [x,y,z], state-location [x,y,z] from `SpectreMovement.GetMovementStateLocation()`};
  `fixed-frame` = `LibFixedTick.GetCurrentFrame(<possessed body>)` (the body is passed as the world context; the only
  other use in mod/ passes the world, mod/activate-simulation.js 1 and mod/candidate/record-original-presentation.js 37;
  whether the body is accepted is not known: if not, the cell is 'error' and the reason is in `problems`).
- `off` / `on`: `written` (the value), `bodies[]` {name, possessed, before, before-type, wrote, after, after-type, took},
  `all-took`. `took` is true only when the write did not throw and a fresh read-back is strictly equal to the value
  written. If the movement state reads back as a copy (a struct), the write is lost and this shows as `took:false`.
- Refusals: `refused` = 'unknown word', 'net mode unreadable', 'not standalone', 'not the shooting range controller',
  'merged mode', 'avatars unreadable', 'exactly two avatars required' (with `avatars`). Nothing is written before
  every guard holds. No world: 'Aux'.

### Conventions followed

- Word taken once from `global.scriptStageWord` and cleared: mod/probe/frame-cap.js 16; mod/candidate/enemy-presentation.js 80-81.
  The runner sets it in the stage text: tools/run-hands-off-session.ps1 341; the word must match `^[A-Za-z0-9._-]*$` (333)
  and the file `^mod/(probe|candidate)/...\.js$` (332). Stage: `script:mod/candidate/fixed-tick-movement.js:off`.
- 'Aux' when there is no world: frame-cap.js 15, configure-native-local.js 4.
- Guards as mod/configure-native-local.js 6-9 (net mode 0, 'ShootingRangeController', `global.Merged`, two avatars),
  returned as a refusal rather than thrown, as enemy-presentation.js 101.
- One `say` that always returns a string and falls back when the reply cannot be serialized: enemy-presentation.js 73-76.
- Lower-case hyphenated labels, because the engine rewrites reflected names in script text, string literals included:
  run-hands-off-session.ps1 326-327, frame-cap.js 12-13, feel-probe-start.js 61-63. The property is therefore spelled in
  its rewritten form, exactly as configure-native-local.js 22 spells it.
- Test file shape (vm context with stand-ins, Proxy write recorder, env var for a copy): tools/test-sprint-speed-facts.cjs 9-14.

## Tests (MEASURED, node v24.18.0)

`node --test tools/test-fixed-tick-movement.cjs`: **14 of 14 pass**. Covered: report (values, typeof, possessed,
authority, both locations, frame, no write, no timer, word cleared); no word = report; off; on; off/on/report in a row;
the net-mode guard (1, 2, 3, and a throwing read), the controller guard, the merged guard, the avatar-count guard (0, 1, 3);
unknown words; a state that does not take the write (one body and both); a body whose reads throw (report and off,
nothing thrown, other body handled, only the one property written); every reply of 12 cases parses; the property is the
one the setup step names.

### Breaks (scratch: `...\scratchpad\switch\breaks.cjs`, run as `node breaks.cjs <project root>`)

**15 breaks of a copy, 15 caught** (failing tests in brackets): wrong property name (7), on writes false (3), off skips the
second pawn (5), report writes (3), net-mode guard removed (1), avatar-count guard removed (1), controller guard removed (1),
merged guard removed (1), read-back ignored (2), throws on a failing read (2), answer not JSON (13), writes a second
property (3), word not taken (1), starts a timer (1), unknown word treated as off (1).

## The patch

Built in `git -c core.autocrlf=false worktree add --detach <scratch>\switch\wt HEAD` (the repository has core.autocrlf=true;
a plain worktree checked the file out with CRLF, 30 CR, while the main tree's copy and the HEAD blob are LF only: the
worktree was made again with autocrlf off so the copy was byte-equal, `cmp` MEASURED). Patched file: 0 CR, 31 lines,
`node --check` passes. `git diff --stat`: 1 file, 4 insertions, 3 deletions. Patch file 0 CR, sha256
b3a07c7938a2a8dd877c2df68d38762760f7296d8318db51708c16d6ad77b415. From the main tree:
`git -c core.autocrlf=false apply --check tools/pending/v65-fixed-tick-movement-setup.patch` passes; `apply -R --check`
passed in the patched worktree.

The comment says the switch was set true "from November 3": that date is the brief's. Git cannot confirm it: the line's
history begins with the baseline commit af19cfa of 2026-11-26 (`git log -S`).

### Does anything pin the file? No (READ and MEASURED)

- tools/test-range-setup-manifest.ps1 pins no hash or content of the step: for each script step it checks existence, size
  <= 65534 bytes (40), and that the keys of its success text ('configured', 'firstPerson', tools/range-setup-manifest.ps1 23)
  occur in the source (42-46). The patch keeps both. MEASURED in the patched worktree: PASS (25 steps without a version,
  32 from v60). No manifest change is needed, so the patch has none.
- tools/build-recovery.ps1 25 runs `node --check` on it (passes; the build script itself was not run, it compiles DLLs).
- tools/start-merged.ps1 268 runs it by name. No Get-FileHash/createHash over mod/ files anywhere in tools (grep).
- No node test, tools/tests file or python test names the file or the property except the new test (grep).

### Offline tests run in the patched worktree (MEASURED)

- `node --test tools/test-*.cjs tools/tests/*.cjs` (52 files with the new one): **614 tests, 613 pass, 1 fail**. The one
  failure is test-enemy-runs.cjs 'enemysetup2: the .cmd ...', assertion 'CRLF line ends' on
  tools/pending/block-1201/run-enemysetup2.cmd: an artefact of checking the worktree out with autocrlf off (the main tree
  has it with CRLF); unrelated to the patch.
- Before that, without git-ignored files, 49 failed: runtime/ is git-ignored (.gitignore 2), so the worktree lacked
  runtime/JS_AreaControl_SlowTrap_Placeable.original.js, runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js
  and runtime/ArmorExecution.original.js (the last only gives a note). They were copied into the worktree (read from the
  main tree, not changed) and the run above repeated.
- tools/test-range-setup-manifest.ps1 PASS; tools/tests/runner-stage-dry-run.ps1 0 problems; tools/tests/match-experiment-dry-run.ps1
  0 problems; tools/test-range-handoff.ps1 PASS; tools/test-launcher-build.ps1 PASS; tools/tests/test-count-aim-backsteps.py OK
  (1 skipped); tools/tests/test-read-aim-trace.py OK.
- Not run: tools/test-menu-flow.ps1 and tools/test-session-contention.ps1 (the first needs runtime/dotnet; both make fixture
  folders under runtime/; neither reads this file); the C++ harnesses in tools/tests (need the zig toolchain under runtime/; they do not read it).

The worktree was removed (`git worktree remove --force`, `git worktree prune`); `git status --short` afterwards showed only
FIRST-PRINCIPLES.md modified and the new or earlier untracked files.

## Not tested

- Nothing here has run in the game. Unknown until a run: whether `SpectreMovementState[...]` writes through (or is a copy),
  whether the read comes back boolean, whether `GetMovementStateLocation` and `GetCurrentFrame(<body>)` are callable as
  written, and whether off restores the game's own sprint at 240 frames a second. A write made by this candidate lasts
  for the session only; the setup sets true again at the next range entry while the patch is not applied.
- The candidate's `on` reproduces the setup's write but not its timing (the setup writes it before the view target is set).

## Commands

- Run (from the runner, for example): stages `script:mod/candidate/fixed-tick-movement.js:report`, then `...:off`, `...:report`.
- Apply the patch: `git -c core.autocrlf=false apply tools/pending/v65-fixed-tick-movement-setup.patch`
- Take it out again: `git -c core.autocrlf=false apply -R tools/pending/v65-fixed-tick-movement-setup.patch`
- Check first: add `--check` to either.
