# Run timeslice1: design facts (2026-11-30, file-only)

Rules kept: no game, launcher or runner was started; no existing file was changed. New files: this note,
`tools/pending/sprint/read-timeslice.py`, `tools/pending/sprint/test-read-timeslice.py`. Marks: READ (file:line),
MEASURED (a number from a named log, printed by read-timeslice.py), INFERRED.
Scratch (not in the project): `C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\88bf9b70-7ff8-4353-a345-77c715e55e24\scratchpad\reader`:
`sim-stages.ps1` runs the runner's own stage bodies, taken out of `tools/run-hands-off-session.ps1` with the
PowerShell parser, against stand-ins for every game, bridge and process call (the method of
`tools/tests/runner-stage-dry-run.ps1`), and lists the files each stage saves; `controls.py` prints the controls below.

## FINAL PLAN (supersedes the one-session proposal and its corrections A, B, C below)

Two one-purpose sessions, no candidate writes (the candidate is only asked `report`):

- **Session A, `tscontrol1`, today's build unpatched (the control):**
  `-Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,move,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,aim,recoil,gate,hitsetup,leave`
- **Session B, `timeslice1`, with tools/pending/v65-fixed-tick-movement-setup.patch applied (the change):** A's list, then
  `reenter,script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,gate,hitsetup,leave`

Checked with sim-stages.ps1 (the runner's own stage bodies against stand-ins): **no name is saved twice in either
session.** Neither tag has a file in logs/ (MEASURED, 0 files). The patch file exists.

File map (both tags; `feel-<tag>-` prefix, `.json`; `(.pN)` = pages when long):

| # | stage | A = B entry 1 | B entry 2 |
|---|---|---|---|
| 1 | frame-cap cap-240:2 | script-1-frame-cap-cap-240 | script-6-frame-cap-cap-240 |
| 2 | fixed-tick-movement report | script-2-fixed-tick-movement-report | script-7-fixed-tick-movement-report |
| 3 | move | move-forward(.p1), move-strafe(.p1), move-crouch, move-walk | - |
| 4 | sprint-facts start | script-3-sprint-facts-start | script-8-sprint-facts-start |
| 5 | sprint | sprint-out, sprint-back, sprint-key, sprint-key-back | sprint-out-2, sprint-back-2, sprint-key-2, sprint-key-back-2 |
| 6 | collect-0 | script-4-sprint-facts-collect-0 | script-9-sprint-facts-collect-0 |
| 7 | stop | script-5-sprint-facts-stop | script-10-sprint-facts-stop |
| 8 | aim | aim-toggle(.p1,.p2), aim-hold(.p1) | - |
| 9 | recoil | taps, rapid(.p1,.p2), ads-taps | - |
| 10 | gate | gate, after-gate | gate-2, after-gate-2 |
| 11 | hitsetup | feedback-1(.p1), feedback-1-adapter | feedback-2(.p1), feedback-2-adapter |
| 12 | leave | - | - |
| - | reenter (B only) | - | info-reentry, aim-reentry(.p1) |

Also, in both: frames-menu, info, console-<tag>-end.txt, blackbox-<tag>.bin. The coordinator's expected numbering
(A 1-5; B 1-5, then 6 cap, 7 report, 8 start, 9 collect-0, 10 stop) is right. Script numbers shift down if a
script file is missing (the runner then saves nothing and does not count it, READ 336-337).
Read each with `python tools/pending/sprint/read-timeslice.py <tag>`: A's numbers print under entry 1; B's change
is entry 1 and its entry 2 (sprint, gate, hitsetup, aim-reentry) is the same change after a leave and re-entry.

Durations (stage times MEASURED below): A about 45 + 5 + 157 + 4 = **about 210 s, 3.5 minutes**; B adds reenter
23 s and an entry of cap 2.8 + 4 scripts 2.5 + sprint 21 + gate 12.8 + hitsetup 11.2 + leave 40.5 = 91 s: **about
325 s, 5.5 minutes**.

### Is there a quick, judged ability-kit stage to append after hitsetup? (question 4, answer only)

Yes: **`kitsthree`** (READ runner 64-65). It selects Soldier, Guardian and AreaControl itself through the range's
own sponsor request (mod/probe/kit-select.js), presses the three equipment keys and both mouse buttons for each
(mod/probe/kit-abilities.js, 21.2 s per kit), prints the explosion-actor adapter's report after each kit, and
**puts the starting sponsor back** at the end. MEASURED duration 91-92 s (v65norm 05:41:02.9 to 05:42:34.7;
killfeed2 17:17:53.5 to 17:19:25.0). Judged counters, identical in both v65 controls: `kits (three): walked 3 of 3:
Soldier 2/3, Guardian 2/3, AreaControl 3/3; slots with an effect: 7 of 9`, each kit `ended (finished) after
21202-21207 ms; ... events 0; errors 0; inputs left held: none`, `starting sponsor ... put back: yes` (v65norm,
v65/32; killfeed2, v65/34; also v63swap, trap2 on v60). In killfeed2 `leave`, `reenter`, `gate` and `hitsetup`
followed it and passed (PASS feedback-2); in v65norm `leave` followed it. In both it came after puck and swap, not
straight after hitsetup; straight after hitsetup it ran in trap2 (v60/32) and `kits` did in the asm runs (v65/34,
e.g. asmkit81 with -Kits Kit8: one kit, about 34 s, 'walked 1 of 1'). `kits` without -Kits walks all nine (about
4.5 minutes). No v65 control exists at 35 or 36 steps, nor under the fixed tick. Not added to the commands.

---

`tools/tests/runner-stage-dry-run.ps1` starts nothing (it replaces Say, Save, Probe, Invoke-GameScript, Send-BridgeCommand,
Start-Sleep and Start-Process; READ lines 1-10, 46-75), but it runs a fixed set of cases and takes no stage list
(its only parameter is -Runner), so it cannot check this command. `sim-stages.ps1` was used instead.

## Task 1. The command against the runner (the earlier one-session proposal: SUPERSEDED by the final plan above; kept for the runner facts and checks, which still apply)

### Verdict

**Not sound as written: the second entry's `move`, `aim` and `recoil` overwrite the first entry's files.** The runner
gives a repeated `sprint` its own names (`sprint-out-2` ...; READ run-hands-off-session.ps1 1645-1653), a repeated
`gate` (`gate-2`, 1677-1678) and `hitsetup` (`feedback-2`, 1752-1753) too, but `move` (1634-1640), `aim` (1611-1616) and
`recoil` (1617-1622) call `Probe` with fixed names, and `Save` writes `logs/feel-<Tag>-<Name>.json` with
`WriteAllText` (266-269), which replaces the file. Simulated (sim-stages.ps1): nine names are saved twice:
move-forward, move-strafe, move-crouch, move-walk, aim-toggle, aim-hold, taps, rapid, ads-taps. A recording also
leaves its `.p1`, `.p2` pages (362); if the second entry's recording has fewer pages than the first, the first
entry's later pages stay behind and a reader joins them to the wrong recording. So the first entry's move, aim and
recoil (the change) would be lost and the second entry's could be mixed with stale pages.

Everything else in the list holds (below). Three ways out, in order of preference:

- **A (one patch to the runner, then the command as proposed).** In the `move`, `aim` and `recoil` clauses, count
  the uses as `sprint` does and append `-<n>` from the second use on: `$script:movePasses`, `$script:aimPasses`,
  `$script:recoilPasses`; names `move-forward$pass`, `move-strafe$pass`, `move-crouch$pass`, `move-walk$pass`,
  `aim-toggle$pass`, `aim-hold$pass`, `taps$pass`, `rapid$pass`, `ads-taps$pass`. The first use keeps today's
  names, so every existing reader and record is unaffected. A shared setup file, so a patch until the run is
  authorised; tools/tests/runner-stage-dry-run.ps1 should get a case for it. The reader's default (`--suffix2 -2`)
  reads this.
- **B (no runner change).** In the second entry, replace `move` and `aim` by `baseline` (READ 1561-1565: it sends
  the bridge's read-only `frametrace` and saves `frame-trace-<Tag>-server.tsv`, then records `aim-toggle-server`
  (4 aim toggles, every frame) and `move-forward-server` (the same forward/back inputs as `move-forward`, every
  frame)), and leave `recoil` out of the second entry. Entry 2 then has no walk, crouch, strafe, aim-hold or recoil
  control in the run. Read with `--suffix2 -server`. Simulated: no name is saved twice.
  `-Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,move,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,aim,recoil,gate,hitsetup,leave,reenter,script:mod/probe/frame-cap.js:cap-240:2,script:mod/candidate/fixed-tick-movement.js:report,script:mod/candidate/fixed-tick-movement.js:on,script:mod/candidate/fixed-tick-movement.js:report,baseline,script:mod/probe/sprint-facts.js:start,sprint,script:mod/probe/sprint-facts.js:collect-0,script:mod/probe/sprint-facts.js:stop,gate,hitsetup,leave`
- **C (two runs, one entry each)**: the change, then the control with `on`; the same stage list each, no reenter.
  Two launches, so two go-aheads.

### Stage by stage (command as proposed; script numbers count both entries together)

Script stage n saves `logs/feel-timeslice1-script-<n>-<file name>-<word>.json` and prints
`script <file> (<word>) answered: <first 1400 chars>` (READ 337-343). A missing file prints
`script stage: <file> not found`, saves nothing and **does not count** (336-337): later numbers would shift down.
`mod/candidate/fixed-tick-movement.js` exists (written 13:40 today). Every `Probe` prints
`probe <name>: <rows> rows, ended by: duration` and `- NOT A FULL RECORDING` when ended otherwise (369).
Every stage also prints `stage: <stage>` and copies the recorder to `blackbox-timeslice1-<nn>-<stage>.bin` (1507;
for a `script:` stage the label holds ':' and '/', so that copy fails silently inside Copy-Shared's catch, as in
every earlier run with script stages).

| # | stage | what it does | entry 1 files | entry 2 files |
|---|---|---|---|---|
| 1 / 14 | frame-cap cap-240:2 | `t.MaxFPS 240` through the engine's console command, then waits 2 s | script-1-frame-cap-cap-240 | script-6-frame-cap-cap-240 |
| 2 / 15 | fixed-tick-movement report | reads the switch on both avatar bodies | script-2-fixed-tick-movement-report | script-7-...-report |
| 16 | fixed-tick-movement on | writes true on both bodies (today's arrangement, the control) | - | script-8-...-on |
| 17 | fixed-tick-movement report | reads back | - | script-9-...-report |
| 3 / 18 | move | forward/back, strafe+jump, crouch, walk; 4 probes | move-forward(.p1), move-strafe(.p1), move-crouch, move-walk | **the same names: overwrite** |
| 4 / 19 | sprint-facts start | 50 ms samples, at most 400 (20 s) | script-3-sprint-facts-start | script-10-... |
| 5 / 20 | sprint | 4 probes, sprint held 1700-2900 ms | sprint-out, sprint-back, sprint-key, sprint-key-back | sprint-out-2, sprint-back-2, sprint-key-2, sprint-key-back-2 |
| 6 / 21 | sprint-facts collect-0 | page 0, ends the sampling | script-4-sprint-facts-collect-0 | script-11-... |
| 7 / 22 | sprint-facts stop | removes global.sprintFacts | script-5-sprint-facts-stop | script-12-... |
| 8 / 23 | aim | 5 aim toggles, then a 3 s hold with two bridge `aimstate` | aim-toggle(.p1,.p2), aim-hold(.p1) | **the same names: overwrite** |
| 9 / 24 | recoil | 3 taps, 5 rapid, 2 aimed taps (10 of 12 rounds) | taps, rapid(.p1,.p2), ads-taps | **the same names: overwrite** |
| 10 / 25 | gate | walks the route, throws the puck, swaps, walks on; prints `gate: ...` and `gate result: arrived; body swapped: True; <d> cm ...` | gate, after-gate | gate-2, after-gate-2 |
| 11 / 26 | hitsetup | 6 body shots at a fresh dummy; prints `damage feedback as the range setup left it: ...`, `feedback-N: rounds 12 -> 6; ... interface sounds 8 (...)`, `damage feedback from the range setup (feedback-N): PASS - ...` | feedback-1(.p1), feedback-1-adapter | feedback-2(.p1), feedback-2-adapter |
| 12 / 27 | leave | LeaveMatch; prints `leave: {...}`, `lobby after leaving: ...`, `hand-off: ...`, `menu return: launcher reports the main menu ready again`, after a 30 s watch `after leaving: game still running 30 s after leaving the range` | none | none |
| 13 | reenter | removes the aim choice file, starts Practice, waits for the 2nd `practice range loaded`; prints `reenter: second range entry completed its in-game setup`; then records 2 aim presses | info-reentry, aim-reentry(.p1) | (recorded **before** script 8 `on`: it is the change, not the control) |

Before the stages: `frames-menu`, `info`; the setup line `Original two-body practice range loaded (NativeLocal, v65): <n> setup steps ran in-game in <ms> ms` appears in hands-off only for the first entry (1501); the second entry's is only in `launcher-timeslice1.txt` (MEASURED enemysetup2: two lines in the launcher file, one in hands-off). After the stages: `console-timeslice1-end.txt`, `blackbox-timeslice1.bin`; lines `session timeslice1 completed with the game still running`, `stop-client: ...`, `game exit code 0x........ at hh:mm:ss (closed by this runner)` (any `ENDED BY ITSELF` there is a crash), window-guard lines, and `saved settings unchanged` or `saved settings changed by this run and restored: <files>` (2088-2127).

### Checks asked for

- `hitsetup` needs `gate` first (it aims at the dummy from the gate's side), not `dummy`. After `recoil` the gate's swap gives the other body, whose pistol is full: ver60 entry 2 ran aim, recoil, gate, hitsetup and printed `feedback-2: rounds 12 -> 6` and PASS (MEASURED hands-off-ver60.txt 82-111). Once per range entry (READ 38).
- `move`/`sprint` before `gate`: the gate takes its route from wherever the body stands (mod/probe/through-gate.js, `route(body)`); ver59 entry 1 ran move, gate, hitsetup: arrived, PASS (MEASURED hands-off-ver59.txt). Under the change the gate's own walk runs under the fixed tick; if it fails, the line `gate result: no result` and a `FAIL - sounds []` follow (as ver59 entry 2 did) and hitsetup measures nothing: written down as a risk, not predicted.
- `aim`/`recoil` leave nothing held: every Probe releases its inputs by its script; ver60 shows gate arriving after them.
- `reenter` needs a `leave` first: it is skipped unless the launcher has printed `Main menu ready` twice (2067).
- Frame cap across a leave: `t.MaxFPS` is not saved (frame-cap.js header); the bridge sets 240 itself after every completed range setup unless the player's own Frame Rate Limit is set (READ tools/LocalRangeBridge.cpp 1000-1011). Script 6 sets it again anyway.
- Limits: no stage-count or run-length limit in the runner. Waits: gate 85 s, leave 60 s + 30 s watch, reenter 120 s. sprint-facts samples 20 s; the `sprint` stage takes 21 s, its 4th window starts about 18.25 s after `start` and max-speed is back about 250 ms after its end, inside the 20 s (MEASURED sprintfps1 script 3).
- Tag: no file named `*timeslice*` in logs/ (MEASURED, 0 files). The runner refuses an existing tag without -Overwrite (124).
- Setup steps: today's build prints 36 (enemysetup2, step 36 committed in 8d22c41); the move and sprint controls ran at 34 and 35 steps. Whether the setup patch changes the count is for its author to state.

### Compared with earlier runs (stage pairs that ran and passed)

| sequence in timeslice1 | earlier run with it | result there |
|---|---|---|
| frame-cap, sprint-facts start, sprint, collect-0, stop | sprintfps1 (v65/35), four times | 4 x 4 probes ended by duration; 4 windows per sampling |
| move first in the range | sprintfps1, sprint1, sprintrifle1 | move 26.2 s, all probes by duration |
| sprint, then aim | sprint1, sprintfacts2 (v65/34) | aim-toggle 5 toggles, aim-hold |
| aim, recoil, gate, hitsetup | ver60 entry 2 (v60/26) | gate arrived, feedback-2 PASS |
| move ... gate, hitsetup | ver59 entry 1 | arrived, PASS |
| gate, hitsetup, leave, reenter, gate, hitsetup, leave | enemysetup2 (v65/36) and 20 others | both PASS |
| script stages straight after reenter | enemysetup2 (gate first), sprintrifle1 (script first) | answered |
| fixed-tick-movement.js | never ran | unmeasured |

### Duration (MEASURED stage times from hands-off-ver60/sprintfps1/enemysetup2/sprint1/sprintrifle1)

Start to setup line 40-45 s, +5 s to the first stage. Stage times: frame-cap with its 2 s wait 2.8 s; other script
stages 0.3-0.8 s; move 26.2; sprint 20.9-21.2; aim 17.2-17.5; recoil 21.3-21.9; gate 12.7-12.8 (15.9 in ver59);
hitsetup 11.1-11.4; leave 39.9-41.0; reenter 22.5-23.6; end 4 s.
Entry 1 about 157 s, reenter 23 s, entry 2 about 158 s: **about 390 s, 6.5 minutes** (6 to 7). ver60, a list of
similar size, took 354 s. Fallback B: about 5.7 minutes. C: about 3.5 minutes per run.

## Task 3. Control numbers from today's arrangement (sub-tick forced by the setup)

All MEASURED with read-timeslice.py functions (scratch controls.py). Pistol, bridge cap 240 unless named.

| quantity | value | runs (build/steps) | sampling |
|---|---|---|---|
| sprint at 240: rise above 600 | never in 4 of 4 windows; 96 of 96 sprinting rows at 504+-0.5; top max-speed 504; top speed first 600 ms 503.3 | sprintfps1 script 15 (v65/35); sprint1 scripts 2-4 and 7-9, 8 windows, the same (v65/34) | 50 ms |
| sprint at 120 | rise 50 ms after the window's first row in 4 of 4; 23 consecutive rows > 600 of 24; top 670.3; top speed first 600 ms 667.5-667.7; back to 504 249-251 ms after the window; 0 rows at 504 | sprintfps1 script 3 (v65/35) | 50 ms |
| sprint at 160 / 180 | 160: rise 49-55 ms, as 120. 180: rise 201, none, 549, 299 ms; 43 of 96 rows at 504 | sprintfps1 scripts 7, 11 | 50 ms |
| run speed (forward / back) | steady 503.3 / 503.2-503.3, max 503.3 | sprint1, sprintfacts2 (v65/34), sprintrifle1, sprintfps1 (v65/35) | every frame, 240.0-240.1 /s |
| walk (UseWalkHold + forward) | steady 261.1 in all four; max in the hold 463.9-464.5 (still slowing from a run) | same four | 16 ms |
| crouch + forward | steady 170.5, max 170.6 | same four | 16 ms |
| strafe right / left | 465.5-470.8 (max 494.7-495.5) / 499.6-499.9 (max 503.3) | same four | every frame |
| smoothness, move-forward, cam = pos = sim (identical in every run) | window 1202-1944 ms (the run meets a wall at x about 1482, about 1.25 s after the press; the window ends before the speed falls), 174-178 steps, 1 engine frame per row, median 2.1 cm per engine frame, p5 0.952, p95 1.048, stalls 0, backward 0, largest 1.095-1.143; tick steps n 46, median 1.0, stalls 0; between steps n 128-132, median 1.0, stalls 0. (An earlier version of the reader, without the wall cut, gave stalls 0.022: those were the wall rows.) | same four | every frame, 240 /s |
| smoothness, sprint-out (to 600 ms after the press) | at 240: median 1.9-2.1 cm/engine frame, p5 0.978-0.984, p95 1.012-1.013, stalls 0, largest 1.03 (sprint1, sprintrifle1); sprintfacts2 p95 1.238, largest 3.488 (pictures); at 120 (sprintfps1): median 4.3, p95 1.291 (the sprint's rise is inside) | sprint1, sprintrifle1, sprintfacts2, sprintfps1 | 16 ms rows (2 to 4 engine frames) |
| (f) response, move-forward press from rest | pos, cam and sim all first move 8-9 ms after the input; speed above 10 at 8-9 ms (both presses: forward at 702, back at 2902-2903) | sprint1, sprintfacts2, sprintrifle1, sprintfps1 | rows 4 ms apart |
| (f) response, move-forward release | forward release at 2202: not measurable (speed already 0: the wall); back release at 4300-4302: speed under 493 at 9 ms | same four | 4 ms |
| (f) response, sprint-out forward press | 17-22 ms for pos, cam, sim and speed alike (row interval 16-17 ms, so a resolution of one row) | same four | 16 ms |
| (g) jump, move-strafe (Jump at 3102-3103) | height pos = cam = sim 46.5 cm; left the ground (posZ above base + 0.5) 7-9 ms after the press; air 354-356 ms | same four | 4 ms |
| (h) crouch camera, move-crouch | camZ 154.3 -> 107.3 (drop 47.0); 10/50/90 percent at 37-51 / 178-180 / 403-405 ms after the press; 0 rows against the drop. Rise after release 107.3 -> 154.3: 37-54 / 183-184 / 312-313 ms; 0 rows against | same four | 16 ms (so +-16 ms) |
| aim stage on v65 (in sight/weapon; out sight/weapon) | sprint1 aim-toggle: in 204-205/204-205, out 174-176/171; aim-hold in 204/204, out 175/171 | sprint1 (v65/34) | every frame, rows about 4 ms |
| adsFrac backward | 0 of 372 (toggle), 0 of 75 (hold); opticX backward 2 of 372, 0 of 75 | sprint1 | every frame |
| aim-reentry (2 presses, 2nd entry) | in 200-205 / 204-205; out 170-176 / 170-172; adsFrac backward 0 of 150-152; opticX backward 0-2 | death65b (v65/32), asmar1, killfeed2, asmkit81 (v65/34), sprintrifle1 (v65/35), enemysetup2 (v65/36) | every frame |
| aim on v60 (for contrast) | ver60 aim-toggle in 200/204-208, out 171-175/170-171, adsFrac backward 0 of 380, opticX 3 of 380 | ver60 (v60/26, entry 2) | every frame |
| recoil kicks (largest camera move per shot, degrees) | ver60: taps 0.377 x3; rapid 0.377, 0.301, 0.364, 0.293, 1.188; aimed 0.404, 0.381. listen0: taps 0.373, 0.186, 0.376; rapid 0.377, 0.302, 0.357, 0.283, 1.165; aimed 0.397, 0.408. ver59: taps 0.370-0.377; rapid 0.373, 0.297, 0.360, 0.294, 1.162; aimed 0.386, 0.392 | ver60 (v60/26), listen0 (v60/30), ver59 (v59/26) | taps and aimed 16 ms; rapid every frame |
| gate and hitsetup | `gate result: arrived; body swapped: True; 397 cm`; `feedback-N: rounds 12 -> 6; ... damage notifications 6; interface sounds 8 (S_HitMarker_Armor, S_HitMarker_Armor, S_Break_Armor, S_HitMarker_Armor, S_HitMarker_Body, S_HitMarker_Body, S_HUD_Kill_2ndBody, S_HUD_Kill_Trial_Epic_Kill1)`; `PASS - six hits told, the expected eight sounds in order, counters exact, no errors`, both entries | enemysetup2 (v65/36) | - |
| session end | `game still running 30 s after leaving the range` per leave, `completed with the game still running`, exit `0xFFFFFFFF ... (closed by this runner)`, `saved settings unchanged` | enemysetup2, sprintfps1, ver60 | - |

Checks of the reader against the existing tools: the recoil numbers for ver60 equal FIRST-PRINCIPLES.md line 390
and tools/summarize-feel-probe.py's `cam` values exactly; the backward counts are tools/count-aim-backsteps.py's
own (imported); the aim-reentry times equal the second-reading table of tools/pending/aim/v65-report.md (death65b
205/205 in, 171/170 out; asmar1 204/204, 171-175 ...). Line 390's v60 "aim-in 191 to 192 ms" used an earlier rule
(not this reader's); the same ver60 recording gives 200-208 by this rule, so compare only numbers from one rule.

### Where no control exists

- **Recoil on v65**: no `recoil` stage ran after v60 (the newest are ver60 and listen0, v60; ver61's recoil files
  are not in logs/). Fallback B leaves recoil out of the control entry, so the change's recoil would be compared
  with v60 only.
- **Anything under the fixed tick on today's build**: every v65 move, sprint and aim recording ran with the
  sub-tick forced. Whether older builds ran with the switch false is not read here.
- **The smoothness shapes of a 62.5-step view or a knocked view**: only synthetic (test-read-timeslice.py). Today's
  build gives the steady case only.
- **Walk, crouch and sprint smoothness per frame**: those probes sample every 16 ms.
- **sprintfacts2** used another probe (`sprint-speed-facts`, no `sprinting` column): not readable as a sprint
  control; its aim-toggle has opticX backward on 165 of 385 frames, a session with pictures, so not used.
- **Rifle sprint**: sprintrifle1's max-speed is 450 / 435 (weapon-specific), never above 600; not a pistol control.
- **36 setup steps with move, sprint or aim**: those controls are at 34 and 35 steps; at 36 only aim-reentry
  (enemysetup2) and the hitsetup lines exist.
- **A within-run control for move, aim and recoil** with the command as written (overwritten).
