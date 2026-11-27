# Spectre Merged — first-principles rethink

Written November 26, 2026, from the vision brief, the recovery history, the plan, the launcher and bridge source, and the v49/v50 logs. Nothing was launched, built or changed to write this.

## The problem, reduced

Spectre Divide was a dedicated-server game. We have only the client, and we run it with no server. Everything that is broken falls into one of three classes:

| Class | What is missing | Example | Correct response |
|---|---|---|---|
| A. Stripped server script | The function body is absent or asserts on a client | puck spawn, purchase endpoints, grenade factories, dummy death | Reconstruct against original data, one adapter each |
| B. Presentation skipped on authority | The code is present, but an inline role check skips it because our local actor is the authority | weapon effects, view impulse, firing sound, optic zoom, swap screen effect | Unlock the branch |
| C. Lifecycle the server drove | Ordering and readiness that match flow used to provide | loading screen, input release, audio phase, menu return | Own it in one place |

Fifty builds found these one symptom at a time. That produced 18 copied native functions and about 14 script adapters, each well guarded. The work is sound. The method is unbounded: every remaining class B gate is still waiting to be found by a playtest that "feels wrong".

All four failures you reported (recoil, gun audio, hit reactions, blackout and lag after loading) are class B or class C. None is class A.

## What the evidence shows about the current structure

1. **Setup runs from outside the game, after the world is visible.** `tools/start-merged.ps1` configures the range through about 20 sequential file-mailbox round trips. Six of them carry a fixed 1.6 s sleep, the rest poll at 250 ms, and the bridge only reads the mailbox on a 750 ms window timer. From the code, that is on the order of 20 seconds in which the map is drawn but roles, weapons, buying, puck, grenades and audio phase are only partly configured. I estimated this from the code and did not measure it.
2. **The loading-screen hold never engaged.** `logs/practice-readiness-latest.json` (v50) records `originalLoadingQueries: 0`. The extended loading predicate was installed and never asked. Input was held and released, but the screen was not covering the half-built world. This matches "the loading screen can disappear before restoration finishes".
3. **The launcher keeps poking the game during play.** The last session's bridge log holds 5,692 injected script commands, one about every 3.75 s, each run in two script contexts, only to ask "are we still in the range?". The bridge also rescans for new weapons on the 750 ms timer on the game's window thread. Neither is needed for gameplay. Both are candidates for the periodic hitching. That is a hypothesis, not a finding.
4. **Roles are mixed.** The controller and pawns are set to role 2 so client presentation runs, while weapons stay role 3 so shots and damage work. Each presentation branch on a role-3 actor then needs its own patch. This is why class B keeps growing.
5. **Feel has no measurement.** The only v50 firing evidence is three pistol shots with a largest camera step of 0.22°, mixed with manual aim. Recoil and audio acceptance rest entirely on your senses, one playtest per build.
6. **There is no version control.** A `.gitignore` exists and no repository. Under the newest-build rule, a candidate that compiled but never ran becomes the desktop default.

## The rethought approach

**1. One lifecycle owner, inside the process.** The bridge keeps a small state machine keyed to the world and controller identity. When the range controller appears, the whole setup runs as one batch on the game thread, with the original loading screen forced up and input held, and both are released together when every step has verified. Nothing polls during play. Leaving the range is signalled by the game to the bridge. The PowerShell launcher shrinks to starting the backend and client, then waiting for exit. This removes the half-configured window, the 3.75 s pokes and the timer scan in one change, and it is the first-controllable-frame standard the vision asks for.

**2. A census in place of symptom hunting.** Scan the saved client image once for the authority-gate idiom inside the weapon, ability, character, audio and cue classes. Classify each hit as simulation or presentation. That yields the full list of class B gates, including the ones behind hit reactions and death animation, before anyone has to notice them. Do the same over the script bundle for every function that asserts or returns empty on a client: that is the full class A list, ranked by whether Practice needs it.

**3. Instrumented truth for feel.** Recoil: fire a scripted magazine with no mouse input and compare per-shot view deflection against the authored pattern already dumped in `logs/gun-presentation-v49a.txt`. Audio: capture the game process's own output during scripted fire, so "a sound played, once, in time with the shot" is measured. Your playtest becomes the final acceptance instead of the only detector.

**4. Keep everything that works.** The native-copy machinery, the guards, the adapters, the inventory and the voice ownership router all stay. The change is in who calls them and when.

## Order of work to finish

| Step | Outcome | Needs the game running |
|---|---|---|
| 0 | Git baseline of code, docs and tools; assets and runtime stay ignored | No |
| 1 | In-process lifecycle; loading screen held to readiness; no polling in play | Build offline, then one live session |
| 2 | Gate census and script-stub census | No |
| 3 | Recoil and audio harness; fix weapons against it; all 19 firearms | Yes |
| 4 | Hit reactions, death, equipment and the rest of the 294-row inventory | Yes |
| 5 | Per-avatar input executor for the inactive clone, then ElevenLabs session | Yes, plus your ElevenLabs account |
| 6 | One production map and local match | Later |

## What "finish" honestly requires

Steps 0 to 2 can be done without touching the game. Everything after needs live sessions on this PC, and steps 3 to 5 need you to listen and play at the acceptance points. The voice step needs credentials only you can provide. The project cannot be completed in one sitting, and no step from 3 onward can be called done from offline checks.

## Status after the first working session (November 26, 2026)

Nothing below has run in the game. v51 compiles and passes the file-only checks; its first live run is still to come.

**Step 0, done.** The project is a git repository. `master` holds the v50 baseline; the work below is on `rework/in-process-lifecycle`.

**Step 1, built, not live-tested: bridge v51.**

- The launcher writes one manifest of the 25 setup steps and sends a single `rangebatch` command. The bridge waits for the range pawn (checking every 250 ms during loading), then runs all 25 steps in one pass on the game thread. Each step is the same script or native command as before with the same success condition; `tools/test-range-setup-manifest.ps1` checks that parity against the step-by-step path.
- Two steps that depend on the game finishing its own initialization (weapon binding status, final readiness) may retry for up to 10 seconds. Every other step fails closed with input still held, and the launcher names the step.
- While you play, the launcher sends nothing to the game. It reads `runtime/range-lifecycle.json`, which the bridge writes on state changes. The bridge checks for a confirmed Leave Match once every 750 ms with a one-line script in the one script context that owns the world, then performs the same guarded menu travel as before.
- The every-750 ms walk over all 121,400 game objects is now spread over 15 ticks of 50 ms. New weapons and state machines are still picked up within 750 ms.
- v50 remains selectable: `Start Spectre Merged v50.cmd`, or `start-merged.ps1 -BuildVersion 50`. Registering a newer build now keeps the previous build's record.

Known limits of v51: the loading screen is not forced to stay up. The setup instead finishes within one pass of the pawn appearing, so the question for the live run is how many frames are drawn between the pawn existing and setup starting (at most 250 ms by design). The old flow left gaps of 0.25 to 1.6 s between steps; if any step silently relied on frames passing, v51 will stop at that step and say which.

**Step 2, done as a first pass.**

- Script census (`tools/census-script-stubs.py`): 25 functions are stripped outright in the client script. 21 are empty `Server*` request endpoints, 2 reject client access, 2 assert. Local adapters already name 8 of them. One of the asserting functions is `BP_HandleKill` in the player state, so player and clone death handling is a class A gap as well as a presentation one. That corrects the claim above that none of the reported failures is class A: hit reactions are partly class A.
- This count is a floor. Server code that was compiled out from inside a function leaves no trace, and 111 empty `On*`/`Handle*` methods cannot be told apart from genuinely empty ones by shape alone.
- Authority-gate census (`tools/census-authority-gates.py`): the saved image holds 358 direct compares of the actor role against authority, 270 of them in the gameplay code span. 11 are inside functions already copied, covering 9 of the 18 copies. That leaves 259 unexamined compares in about 180 clusters. This is the bounded worklist that replaces symptom hunting.
- Limits: 86 further places load the role into a register first and are counted but not located; the image's unwind table is blank, so hits are clustered by address and not yet attributed to exact functions; classifying each as presentation or simulation still requires reading it.

**Next.** A live run of v51 (start, enter Practice, move, fire, leave, re-enter), then the recoil and audio harness from step 3, using the census to choose which gates to read first.

## The goal, restated by the user (November 26, 2026)

In their words: "pay mind to the physics, menus, sounds, everything. Ultimate goal is a 3v3 setting where you can have 3 pucks, 1 red (omega), 1 blue (beta), and one yellow (alpha) and you can switch between 2 (because if you are using 1 character you cant use their puck) and its ready to go to have me on a map by myself commanding these guys around and tossing pucks and all it needs is an elevenagent or something baked in. You worry just about the recreation and getting it ready for something to be plugged in."

So the end state is one player on a map with three characters, Alpha (yellow), Beta (blue) and Omega (red): they play one, hold the other two's pucks, and can switch into either. The work in scope is the faithful recreation and a plain command socket for an agent that drives the characters not being played. The agent itself is out of scope. This promotes the three-character idea that section 11 of the vision brief had filed as an optional branch.

One design lead for it, read from the script and not yet tried: the number of bodies per player is a game-mode parameter (`MaxAvatarsPerPlayer`, `InitialAvatarsPerPlayer`, `SpawnAvatarsForPlayer(player, count)`), the player state keeps its bodies in an array, and switching asks for the "next uncontrolled" body. A third body may therefore be obtainable through the game's own rules instead of the retired prototype's separate controllers. What the original does not have is a choice of which teammate a puck is for; that part is new design.

## Second working session (November 26, late): what was learned and what went wrong

**Live runs of v51.** Setup ran in-game in 343 to 359 ms on three sessions. Three sessions ended with the game process gone and no record of why (no Windows crash event, no dump): once about four seconds after returning to the menu, twice during or just after my diagnostic probes. The project's earlier notes record the same kind of silent exit coinciding with diagnostic scripts. Nothing recorded how the process ended, so the cause is not known.

**My errors, recorded so they are not repeated.** The player uses any game window that is open. Twice my probes acted on their live play: one pressed and held their trigger and dropped their aim; a later one snapped their view and ran a 15-second scripted walk while only the trigger was guarded. I also told them hit feedback was missing because a server call was being dropped before measuring; the range turned out not to use that call (`IsGameClientAuthoritative()` is false there). Rules adopted: no diagnostic ever runs in a session the player can touch; my own runs use `tools/run-hands-off-session.ps1` (off-screen, unfocused, titled as an automated test, self-closing); builds I have not seen run are staged, not put on the desktop shortcut; nothing is stated as a cause until it is measured.

**Measured or read from code.**

- Aim-down-sights: one aim-in from the player's own session was captured. The field of view blended from 103 to 95.5 over about 200 ms, while 77% of the sight's travel on screen happened in a single frame, about 60 ms after the zoom finished. The aim logic is a script state machine (`UWeaponADS_SM`) that advances the weapon's view-state aim progress every input sub-step. The pawn exposes two fractions: an eased one read from the view-state component (+0x1b4, used by `GetADSFrac`) and the state holder's progress (+0x110 of the holder at view-state +0xe8, or of its copy at +0x38, chosen by the holder's authority flags and its group's flag; routine 0x34580a0). Which of these the sight alignment follows, and whether the copy is stale on this configuration, is the open question the next unattended run answers.
- Hits: no native code calls the weapon's damage function for guns (every call site was enumerated; only the script-callable wrapper reaches it). The bridge calls it directly for the range dummy class. During one recording the dummy was killed and the shooter's "did damage" delegate never fired, which is what the game's hit-marker sounds listen to. The outgoing and incoming damage functions on the avatar state only keep round statistics. Where the game's damage handling stops on the target is not yet known.
- Recoil: the only clean data is still the v50 pistol recording (0.37 degree view kick per spaced shot, direction matching the authored first shot). The setting labelled "Sync ADS" in the menu is what the code calls recoil behaviour; the player's value 2 is its default, "Center".
- Engine behaviour confirmed in the image: `AActor::GetFunctionCallspace` (0x55e02e0) absorbs a server function called on an actor whose role is below authority in a standalone world. The pawn class has exactly one server function, `ServerSetWalking`, so the walk toggle's server call is dropped on this configuration. The controller has 26.
- Names: reflected names are hashed in the image, with the original name's length kept in the first 17 bits of the encoded form. The November 3 live dumps hold 546 function objects; `tools/build-symbol-map.py` decodes them (entry point at +0x108 XOR 0xb7af68eb3ba6ff9c) into `runtime/offline-restoration/symbol-map.json`. Length plus parameter size identifies script-visible functions (confirmed for `IsAlive` against a runtime error message). 97 of the 546 entry points are jumps through a table that only exists at run time.

**Built, staged, not run in the game.**

- v52: flight recorder (`tools/LocalBlackBox.h`, decoded by `tools/read-blackbox.py`): heartbeats, what the bridge was doing, recent exceptions, per-frame pacing with a hitch list; survives a killed process. The launcher now records the game's exit code in `logs/session-ends.txt`.
- v53: v52 plus three diagnostics that run only on command: `symbols` (name to code table for every function, following the run-time jump table), `aimstate` (the view-state holder's flags and both aim-progress values for each body), `servercalls` (log-only census of server calls the engine absorbs from the local controller and bodies).
- Probes record the three aim fractions, the sight offset, the three weapon-aim offsets, the target's own damage delegates and a movement profile. `tools/tests/feel-probe-dry-run.cjs` checks the probe's logic offline, including that nothing is sent and the view is not touched when a player is present.
- The desktop shortcut still opens v51. This departs on purpose from "always the newest completed build" until a newer build has been seen to run.

**Next, when the player allows the game to be opened.** One unattended run of v53 (`run-hands-off-session.ps1 -BuildVersion 53`), about six minutes, then fixes chosen from what it shows, each verified the same way before promotion.

## Third working session (November 27, 2026, early hours): unattended runs, and the cause of the feel complaints

The player authorized unattended runs. Nine were made (tags `pre1` to `pre6`, `ver57`, `ver57b`, `ver58`); every figure below is from their recordings under `logs/`.

**The cause of "aiming has glitches" and "movement is wonky": the game was pacing itself like a server.**

- The fixed-tick manager contains its own frame limiter (manager+0x148; table at image+0x7496e50; routine 0x2273320). `UEngine::UpdateTimeAndHandleMaxTickRate` (0x5d1d0b0) asks registered limiters first; when this one is enabled it sleeps until the next simulation step and the engine's normal frame-rate handling is skipped.
- The manager's start-up routine (0x226b7b0) enables it when the manager's owner has the authority role. On a player's machine the owner is not the authority; here it is.
- Measured: 90% of 240 game-thread samples were inside that sleep. The frame loop ran at about 62 frames a second, plus an extra very short frame 11 to 22 times a second (the limiter sleeps whole milliseconds, wakes a little early, and a frame runs before the step is due). `t.MaxFPS` 240 and 0 changed nothing. Slowing the bridge's own window timer from 50 ms to 1000 ms changed nothing: the first guess, that the bridge's timer caused it, was wrong.
- Whenever two engine frames fall inside one simulation step, the presented aim fraction leaps ahead and stalls: 26 to 49% of the sight's travel in one sample.
- With the limiter's enabled byte cleared ("client pacing"): the simulation still steps 62.5 times a second; running speed 502 against 503 cm/s; jump 46.5 cm and about 0.35 s in the air both ways; shots 220 ms apart as commanded; reload 1.71 s both ways; the largest single step of the sight during an aim transition falls to 5 to 6% of its travel.
- Uncapped, an idle off-screen scene runs at over 1,000 frames a second, and at that rate a pistol shot kicks the view 0.61 degrees at -29 degrees. At 144 and 240 frames a second it kicks 0.36 to 0.37 degrees at -21 to -25, as under the old pacing and as authored (-19.85). So v58 caps the frame rate at 240 unless the player's own Frame Rate Limit setting is on.

**What else the runs established.**

- Movement responds correctly under either pacing: run 504 cm/s, crouch, slow walk (280 cm/s), jump.
- No server call from the controller or the two bodies was absorbed by the engine during aiming, firing or reloading. The earlier suspicion that absorbed calls explained the feel complaints is not supported.
- The aim progress, the "view state" fraction and the eased fraction are consistent with each other (the eased one is the cube of the progress two steps earlier). There is no stale copy.
- The main menu is capped at 60 frames a second by the game itself.
- The client's `-log` console exists but stays empty; it is not a source of the engine's log.
- Swapping bodies with the original input works both ways in about half a second (v57, client pacing).
- The range dummy stands behind a level-authored blocking volume (`BlockingVolume5_2`) on the game's own navigation route from the spawn point. It is a target to be shot from a distance, not walked up to. The eleven shots fired "at" it from where the route stops hit a container 4.6 m away. Hit feedback on enemies therefore remains untested by automation.

**The exit after leaving the range (November 26, 22:35).** The bridge's log shows the process ended within a second of the teardown that follows the return to the menu. Until v53 that teardown unmapped the code copies and freed the per-object tables. From v54 nothing an object may still point at is freed (a released copy reports address 0 but stays mapped). Five unattended leave and return cycles since then all survived, but so did the one made on v53, so this is a hardening, not a demonstrated fix. `logs/session-ends.txt` and `logs/sessions/` now record how every session ends.

**Mistakes made in this session, and what they changed.**

- Two workflows of twelve review and research agents exhausted the account's five-hour usage limit in about seven minutes and returned nothing. The work was then done directly.
- The first window guard relabelled every large window of the test client, including its log console. The bridge finds the game window by a title beginning with "Spectre", attached to the console, and the run stalled; the console also kept keyboard focus for about 18 seconds. The guard was rewritten and is checked against a stand-in program before use: it hides the console, parks the game window off screen, and gets the foreground back by asking a window to minimize itself. Measured since: 0.4 to 1.8 seconds of foreground per run, at start-up and during map loads.
- The automated Practice start called `StartMatchmaking`; the menu's own START button calls `StartCustomGame` for Practice. The wrong call left a lobby request in flight and the return to the menu never completed.
- v54's change made a pre-travel check believe weapon audio cleanup had not finished, so a second range entry was refused. Fixed in v56 (verified in three runs).

**Builds.** v51 ran the first sessions. v52 to v57 are staged test builds. v58 = client pacing with the 240 cap, the no-free hardening, the recorder, and the diagnostics (`symbols`, `aimstate`, `servercalls`, `frametrace`, `timerperiod`, `stacksample`, `pacing`), none of which runs unless commanded. A file `runtime/frame-pacing.txt` containing `server` restores the old pacing for comparison; `client 0` removes the cap.

**How to test without a person.** `tools/run-hands-off-session.ps1 -Tag <name> -BuildVersion <n> [-Stages a,b,c]`. Summaries: `summarize-session.py`, `summarize-feel-probe.py`, `summarize-frame-trace.py`, `summarize-stack-samples.py`, `summarize-fps-check.py`, `compare-pacing.py`, `read-blackbox.py`.

**Still open.**

- Hit feedback on enemies: the shooter's `DidDamage` never fired in the one recorded kill; the bridge still applies the dummy's damage itself. Needs a firing position with a clear line to the dummy, then the game's own damage chain.
- Recoil has only been compared with the authored direction of the first pistol shot. Bursts, recovery and other weapons are unmeasured.
- The puck: the smoke test pressed the inputs and saw no change in what it records; that says nothing either way.
- Frame pacing in a focused full-screen session has not been recorded (the recorder will now keep it for every session the player runs).
- The three-character goal and the game-side executor for the agent socket.

## Open decisions

- Whether a build must pass an unattended run (start, aim, fire, move, leave, return, re-enter) before it becomes the shortcut's target. Your standing rule is "newest completed build"; since November 27 builds have been held back until they pass, and v58 is the first promoted on that basis. Say so if you want the old rule back.
- What v50 felt like in your last session on November 4. Nothing in the files records it.
