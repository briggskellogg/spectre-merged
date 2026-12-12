# Body control, probe 1: can a body the player is not in be made to move, look and shoot (session bodyctl1)

Written before any run. The run is judged by the letter of these terms; nothing here is changed after a run to make a
reading pass. Nothing has been launched for this session.

## Why

The owner's words (2026-12-11): "But I want them running on ElevenAgents" ("them": "My other bodies"); the two bodies
the owner is not in should act on orders. The game side is the unknown. What is known (each checked, see the list at
the end):

- The original game never moved a player's second body: in the original match every uncontrolled body had velocity 0
  (MEASURED, `logs/match-combat-facts-1-codexmatch1203q.json`, players[*].bodies[1]). Bodies acting on orders are new
  behaviour built from the game's parts.
- The one try (rangefacts1, two bodies, v65): the range dummy's own controller class `BP_Spectre_AIController_Dummy_C`,
  spawned by `LibSpectreGameplay.SpawnActorFromClass`, possessed the inactive body at role 2 and accepted a move
  request (code 2, move status 3); in 3 s the body's place changed by 13 cm once and then stood still while its
  velocity read 171 in three looks of four (MEASURED, `logs/feel-rangefacts1-script-7-other-body-ai-move-report.json`).
  While held, the body's `PlayerState` was the AI controller's new player state, its owning player state stayed the
  player's (same file, `during`). The release left the controller in the world (K2_DestroyActor returned without error;
  `controller-gone` 0; still listed 18 s later in script 9) and the game mode's bot count went from 1 to 2.
- After that try, the swap did not show (checked by the independent checker, V1g): both of rangefacts1's `swap` stages
  recorded one row each (`logs/hands-off-rangefacts1.txt` 45 and 49). The recorder writes a row only when the view, the
  place or the speed changes (READ `mod/probe/feel-probe-start.js` 118-120), and each stage pressed `UseDualitySwap`
  twice (`logs/feel-rangefacts1-swap.json` cfg.script); in the 12 other transcripts under `logs/` that have it, the stage recorded
  59 to 65 rows (15 stages). So no swap was seen after the AI trial there (INFERRED from these files; the cause is not
  established: the dummy's move switch ran before it in the same entry, and the controller was left behind). G here
  is the measurement of exactly this, and it may well fail.
- The same controller class, with its own behaviour tree, walks the range dummy (1,180 cm, record entry of the night
  of November 30; FIRST-PRINCIPLES.md 1495), and match bots (role 3) walked at about 420 cm/s (MEASURED,
  `logs/match-combat-facts-1-codexmatch1203q.json`).
- One call of the AI controller's own shot routine on the dummy's controller spent one round, 30 to 29
  (MEASURED, `logs/bot-shot-codexgrant1203j-release.json`).

So the session tries, with the game's own controller class and routines, whether a body the player is not in moves
(A as it is at role 2, B at role 3 put back, C the same on omega), looks (D), shoots (E), whose state it carries while
held (F), and whether everything comes back: the controller removed, the swap and the puck working (G).

## What is run

One unattended session, tag `bodyctl1`, by `run-bodyctl1.cmd` here (made by `make_bodyctl1_cmd.py` here from
`../../three-body/store/run-store1.cmd`, every guard of it kept). The route: the staged test build v81, the launcher's
in-game setup with the travel word (`-ThreeBodies -BuildVersion 81`), ONE three-body range entry of 44 setup steps, no
`leave`: the runner closes the client at the end. The session patch `session.patch` is stage 3's
`session-runner.patch`, byte for byte (the runner's `-ThreeBodies` and its `threebody` stage), applied for this session
only and taken out after; `git -c core.autocrlf=false apply --check` fits the runner as it is now (sha256
`a1a74a3230bd...`). The live launcher is not changed; the command requires it to name the colours step, the paint step
and the small step (as for store1), and does not check its key-step line.

The probe is `mod/probe/body-control.js` (new). Its header says exactly what each word changes. Bodies are named by the
order of the player state's `AvatarStates`: alpha, beta, omega (READ `mod/three-body-presentation.js` 226-232).

## The plan (tools/read-bodyctl1.py PLAN; the generator asserts it)

40 stages, 37 of them script stages (25 of the probe, 12 of `mod/probe/screen-shot.js`), 11 pictures; the runner's own
waits 56 s. In order:

1. `threebody` (the runner's read of the presentation and the swap queue), `idle`.
2. `facts`: the start: per body its role, controller, pawn player state, owning and avatar player state, alive, place,
   facing, the three equipment charges, the gun and its clip; which body the player is in; the next uncontrolled body;
   the count of AI controllers; the game state's player array; the game mode's `NumBots`; money; sponsor; the dummy.
   Picture `start`.
3. `move-a:5`, `report-a`, picture `a`. A: beta as it is (role 2). The probe's one controller is spawned here (the
   dummy's controller class, at beta's transform), its logic stopped; beta possessed, logic stopped again; one
   `MoveToLocation` toward the point about 300 cm along the game's navigation path from beta to the dummy; beta's place
   at every look (16 ms) for 3 s; then by itself: StopMovement, UnPossess, beta's owner and `Pawn.PlayerState` put back
   where they differ (as rangefacts1 did). A move request the game refuses (a code that is not a number or is 0) ends
   the trial at once with its own letter, "move refused". A look that throws ends the trial, lets go and halts.
4. `move-b:5`, `report-b`, picture `b`. B: as A with beta's `Role` set to 3 before the possession (read back 3, else
   refused) and put back to the value read before (read back) right after the UnPossess.
5. `move-c:5`, `report-c`, picture `c`. C: omega, in A's way if A's letter is "moved", else in B's way if B's is
   "moved"; else skipped by this rule.
6. `hold:1`, picture `hold`: beta possessed again (C's way, else as it is), held for D, E and F. F is read here: the
   body's pawn player state (the player's or the AI's), the owning and avatar player state, the charges before and
   during, the player's money and sponsor against the start, the AI player state's money and sponsor, the player array
   and `NumBots`. The hold lets go by itself 40 s after it began (the plan's hold is 11 s of waits in 9 script stages).
7. `look:3`, `report-d`, picture `d`. D: `K2_SetFocalPoint` on the controller at the dummy's chest (its place + 35 cm);
   the body's actor yaw and the controller's control yaw and pitch at every look for 2 s.
8. `shoot:3`, `report-e`, picture `e`. E: the held body's gun must be a firearm whose `MyPawn` is the body, with rounds
   in the clip and the trigger released; one call of the controller's shot routine; the clip and the trigger every
   100 ms for 2 s.
9. `unhold:1`: clear the focus (`K2_ClearFocus`), StopMovement, UnPossess, role, owner and `Pawn.PlayerState` put back.
10. `release:2`, picture `release`, `who-1`. The controller removed: its role is read first; then the game mode's own
    `DestroyBot` (if callable) and, if the controller is still listed, `K2_DestroyActor`; then, if its player state is
    still in the player array, `K2_DestroyActor` on that. Never while the controller still holds a body.
11. G: `swap-1:4`, `report-swap-1`, `who-2`, picture `swap-1`; `swap-2:4`, `report-swap-2`, `who-3`, picture `swap-2`;
    `puck:7`, `report-puck`, `who-4`, picture `puck`. The swap: `UseDualitySwap` pressed 60 ms by the engine's test
    input (as `mod/probe/through-gate.js` 92), the player's body at every look for 3 s. The puck: `DualityEquipment`
    60 ms, `Fire` 70 ms 1.1 s later (as `through-gate.js` 90-91), the redeploy actor and the bodies' places every
    100 ms for 5 s. `who-<n>`: which controller holds which body; each body's role, owner (the player controller or
    not) and pawn player state; the next uncontrolled body; the AI controller count and `NumBots` (reads only, so that
    a failed swap leaves its circumstances on record). No input is sent while the probe's controller still holds a
    body (a release that was not clean): the swap or the puck then answers skipped, and G is marked.
12. `final` (the end against the start), picture list (`state`), `threebody`.

## What changes in the game's state, and how it is undone

- One AI controller and its player state exist from A to the release (the player array and `NumBots` change while it
  lives; rangefacts1). Removed by `release`; what is left is reported (`controller-left`, `ai-player-state-left`).
- Beta's and omega's role (B, C, the hold in B's way): put back and read back at every let-go.
- Beta's and omega's owner and `Pawn.PlayerState`: put back where they differ (a plain property write for
  `Pawn.PlayerState`, as rangefacts1 did; a STAND-IN, named).
- NOT put back: the places and facing of beta and omega (the move and the look), one round of beta's clip (E), the
  bodies' places after the puck (G). The swaps leave the player in another body than at the start.
- Nothing writes the saved settings; no menu is opened or closed; nothing is bought; no round ends. The runner's close
  ends the session (its settings check and restore as in every session).
- It takes over the view and the inputs (G): never with a player at the controls.

## The criteria (read by tools/read-bodyctl1.py)

Each reading line is met or marked `!!` with its group's letter:

- E: one three-body range entry with 44 setup steps; the setup result's steps 0 to 43, each last result ok.
- S: the stage list as PLAN; every script stage's reply at its number, of its word (the probe echoes the word); no
  reply of the probe with an error field.
- T: the player in alpha at the start; A, B, C each either done (ended by its own 3 s and judged by places, or ended
  by a refused move with the letter "move refused"; released clean) or skipped by a stated rule; F read while held or skipped by a stated rule; D and E done or skipped by a stated rule; the unhold clean
  (or nothing held after a stated skip). A trial that halted, failed, was cut or has no reply is marked.
- R: released clean: the controller gone, its player state gone, every body free of other controllers, the AI
  controller count and the player array as at the start, no release step that threw.
- G: who-1 to who-4: the player holds exactly one body, no other controller holds one; each swap: another body in
  control, and the next `who` says the same; the puck: a redeploy seen or a body moved 100 cm or more.
- Z: the probe's `final` comparison all met (the same three bodies, alive, roles as at the start, one body held by the
  player and the others free, the AI controller count, the player array, `NumBots`, money and sponsor as at the start,
  every owning and avatar player state the player's, no timer of the probe left, nothing held); the runner's last
  three-body status shows the presentation active.
- I: 11 pictures moved to logs.
- K: the runner's close ("closed by this runner"), "saved settings unchanged", "runner finished"; in the series file:
  the patch out and the three files as before, the saved settings files as before, mod\candidate as before, no alarm.

Skips that count as read (the stated rules): C "by the rule: neither A nor B moved beta"; any trial: "missing routine"
(the routine is not on the object: not established, reported by name); A, B, the hold: "the player is in ..."; D and E:
"no body held"; E: "the held body has no firearm in hand", "the clip is empty". A halt (below) is not a skip.

The halt: at the first let-go that is not clean (a controller left on the body, a role not back, the player's body
changed, the owner or pawn player state not back, a release step that threw), or a look of a move trial that threw, or a
focus or shot call that threw, or a trigger still held 2 s after the shot, the probe lets go of everything it holds and answers "halted" to every later
trial word. Then T is marked.

The session passes (ANSWER Y, reader exit 0) when no line is marked. The outcome is letters, one per trial, printed
after the readings: A, B, C "moved" (100 cm or more from the first place), "stirred" (20 to 100), "did not move" (less),
"move refused" (the game refused the request; no look was taken),
with the farthest distance, the top speed from places over 250 ms, the rows; D "looked (body turned)" (the body's yaw
within 15 degrees of the wanted one at 2 s), "looked (controller only)", "did not look"; E "shot" (the clip one or more
lower) or "not shot"; F "state kept" (owning and avatar player state the player's, money, sponsor and charges as at the
start) or not; the release; the swaps; the puck. A pass with "did not move" everywhere is a valid reading: the session
measures an open question.

## What a pass would establish, and what it would not

A Y would establish, for this one session on build v81 in the three-body range only: which of the two ways (role as it
is, role 3) the game's own AI controller moves a body the player is not in, how far and how fast in 3 s; whether its
focal point turns the body; whether its shot routine spends a round of the held body's gun; whose player state the held
body carries; and that after the release the swap and the puck still work and the counts are as at the start.

It would not establish: that the body walks a whole path or arrives; behaviour longer than 3 s; any order beyond one
move, one look, one shot; that the shot hits anything (no hit is read); the effect of role 3 on anything but this
move; that the controller can be held for minutes or reused across range entries; what a round restart does with an
AI controller (the match game mode's `restartAllPawns` calls `RestartPlayer` on every AI controller that is not a clone
bot, READ bundle 50436-50460: a leftover controller could get a body there; not reached in this session); anything
about voices or a command layer.

## Possible false failures

- The player not in alpha at the start (T): the start puts the player in the first avatar as far as every three-body
  run read; not guaranteed.
- No dummy in the range at the facts (A to D need its place): the range spawns it; not read at that moment before.
- A gun that is not in hand (E skipped by rule, not a failure).
- The swap queue of the three-body start sends the second swap to omega, not back to alpha: either is a swap.
- The puck's redeploy shorter than a 100 ms look and the body moved less than 100 cm: G marked though the throw worked.
- The presentation reporting inactive for a reason of its own (Z).
- `NumBots` not lowered by the removal though the controller is gone (Z): a reading, not a probe fault.
- No swap after the trials (G), as in rangefacts1 (see Why): a measurement of the question, marked by the letter.

## Routines, and where they were read or measured

| Routine | Where |
|---|---|
| `LibSpectreGameplay.SpawnActorFromClass(world, class, transform)` | bundle 10606, 38413; spawned this class in rangefacts1 (script-6) |
| controller `Possess`, `UnPossess`, `StopMovement`, `MoveToLocation(goal, 50, true, true, true, false, null, true)`, `GetMoveStatus`, `StopLogic`, `K2_DestroyActor` | called on this class in rangefacts1 (script-6 and 7: ok, move code 2, status 3); the bundle calls none of them by these names (count 0; Possess at 1728, 1814, 34652 on player controllers) |
| controller `K2_SetFocalPoint`, `K2_ClearFocus` | present on the dummy's controller (MEASURED, `feel-codexdiag1203c-script-1-bot-control-facts-read.json` surfaces); never called before; no bundle call (count 0). D is in the plan because the routine is measured present on the game's own class; if it is absent the probe skips D by name |
| controller `^AAUPoB9NhwxFxvBLyyiwUupgv` (no arguments) | called by `BotShootEnemy_C` (MEASURED, `logs/bot-combat-blueprints-codexbot1203d.json`); owner SpectreAIController (`logs/match-functions-codexmatch1204a.json`); one call on the dummy's controller spent one round (`bot-shot-codexgrant1203j`) |
| game mode `DestroyBot(controller)` | bundle 50454 (`JS_MatchGameMode.restartAllPawns`, the range mode's parent, 51795); not defined in the bundle (INFERRED native); never called by this project |
| `UNavigationSystemV1.FindPathToLocationSynchronously` | `mod/probe/through-gate.js` 23; rangefacts1 |
| engine test input `^AAgNh6FqdtXuHkP3IqNE87lBE` (`UseDualitySwap`, `DualityEquipment`, `Fire`) | `mod/probe/through-gate.js` 20, 35, 90-92 |
| `Role` (property write) | `mod/configure-native-local.js` 21-23; `mod/candidate/enemy-presentation.js` 172 (STAND-IN, named) |
| `ps.GetMoney`, `GetSpendableAmountMoney`, `GetSponsor`, avatar `getPrimaryEquipment`... `GetItemCount` | `mod/probe/store-facts.js` 36-39, 201-205, 241 |
| `ps.GetActiveRedeployActor`, `GetNextUncontrolledAvatar` | `mod/probe/through-gate.js` 61; bundle 515 |

## Offline test, rehearsals, dry run

- `node tools/test-body-control.cjs`: the probe against a stand-in of the engine objects it touches (defaults as
  rangefacts1 measured; role 3 walks at 420 cm/s in the stand-in), nineteen scenarios, then thirty planted faults (among
  them a release that leaves a controller, a role not put back, "moved" judged by the velocity without a changed place,
  a missing routine passed silently, a removal while the controller holds a body; ten of them and eight scenarios
  added by the independent checker). Last line at the time of writing: `74 passed, 0 failed; 30 of 30 faults caught`.
- The reader, rehearsed on stand-in folders made from the same stand-in: a good folder gives ANSWER Y and exit 0;
  wrong folders each give their own marked line (a leftover controller: R and Z; a release that does not let go: T, R,
  G, Z; the player in beta: T; a missing reply: S and T; an error reply: S and G; no swap: G; two pictures missing: I;
  not closed by the runner: K; settings changed: K; a setup of 43 steps: E; a failed step: E; the patch not taken out:
  K). A folder whose focal routine is absent answers Y with D skipped by its rule.
- `python make_bodyctl1_cmd.py <project> --check` exits 0 on the files here. Dry run (2026-12-11, no process with
  Spectre in its name right before; `tools/session-helpers/dry-run-session-command.py` in scratch copies with a
  stand-in for the runner), modes `ok` and `kill`: both exit 0; the stand-in received PLAN's 40 stages exactly; the
  patch applied and taken out, the runner, the launcher and the readiness step byte for byte as before; the live files
  unchanged; the stand-in's own `!!!!!` line that the in-game setup did not run (no game).

## Open points before a go-ahead

- An independent check of these files (the brief's second section).
- The owner's go-ahead for this one launch.
- Whether the controller is removed at all is the session's own question (rangefacts1 left it); if it is left, the
  session fails R and Z by the letter, and the client is closed by the runner at the end.
