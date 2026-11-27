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

## Open decisions

- Whether a build must pass an automated start, fire and leave check before it becomes the shortcut's target. Your standing rule is "newest completed build"; this would tighten what "completed" means.
- What v50 felt like in your last session on November 4. Nothing in the files records it.
