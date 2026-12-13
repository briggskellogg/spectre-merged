# Three bodies, stage 15, second issue: the second-puck fixes (session `twopucks2`)

Written before the generator and before any run. Nothing here has been launched; no dry run was made. The session is
started only on the owner's go-ahead (one go-ahead covers one launch), on the staged test build v81 through the
three-body start's route (the launcher's in-game setup with the travel word), as `twopucks1` ran, filmed by the lead with
`tools/session-helpers/record-game-window.ps1 -Tag twopucks2` beside it (the film is not part of the command).

The owner's words (2026-12-12): "If I throw one puck I shouldnt be blocked from pulling out the other puck. It blocks me
from pulling out my second puck until the other guy gets to the new location". What `twopucks1` showed (its readings,
`logs/twopucks1-readings.txt`, and the lead's diagnosis): a press of the puck key made after the release while the thrown
puck was still the item in hand was neither held nor carried out (A2); the step's history read three bodies at their
starting places at their discs' ends, a read made before the game moved them (A1); several presses meant for a travel
came after the arrival, because a close throw's travel lasts about 0.4 s and the driver waited fixed times (B3, B7); no
travel showed the HUD's countdown under the local factory (A4, A3).

## What is under test

| file | what | made from |
| --- | --- | --- |
| `mod/candidate/three-body-two-pucks-2.js` | version 2 of the two-pucks step: A1 the arrival from the local factory's own record of each disc (the first read kept, named); A4 its header on the countdown | version 1 (unchanged on disk) |
| `mod/candidate/three-body-puck-key-6.js` | version 6 of the key step: A2 Release, ThrowProjectile, ProjectileThrownButNotActive and CooldownState are a flight with the puck in hand; the return on "puck in hand" and the drop of a held press apply only in Equipping and Targeting; one owner per press | version 5 (unchanged on disk) |
| `mod/candidate/restore-local-puck-order-2.js` | A3, optional: once the factory has started a disc, the disc is registered again (nothing first, then the disc, in the same call), so the travelling state's set-up sees it running; its word `order-on`, `order-off` puts the old order back; in no start and in no setup list | new |
| `mod/probe/three-body-two-pucks-drive-2.js` | the session's driver and recorder, version 2 (a probe; in no start) | version 1 (unchanged on disk) |

The colours step version 3 and the paint step version 5 are those of `twopucks1`, unchanged. The session patch is stage
3's `session-runner.patch` followed by this stage's `launcher.patch` (the three-body step list: key step version 6, the
two-pucks step version 2, colours version 3, the small root step, paint version 5, in the place of version 3 of the key
step, the colours step version 2 and the paint step version 4; 45 setup steps), applied for this session only and taken
out afterwards (the runner, the launcher and the readiness step checked by their hashes). The start's own setup installs
the five steps at each of the four range entries. The factory order step is not in the patch; the session sends it its
own words in entry 4 only. The launcher change kept after a pass is the same `launcher.patch` (its test:
`tools/test-three-body-launcher-two-pucks-2.ps1`).

## Keys and actions the session itself presses

Every press is the engine's test input (`UMTInputBlueprintFunctionLibrary`, press then release), never a key of the
keyboard, and never while one of twelve keys reads down (the driver refuses the press and records it):

* `DualityEquipment` (the puck key), `Fire`, `UseDualitySwap` (the swap key), `AbilityCancel` (the cancel), by the driver;
* in the runner's `gate` stage (once in entry 2 and once in entry 3; none in entries 1 and 4): `DualityEquipment`,
  `Fire`, `UseDualitySwap`, the `MoveForward` and `MoveRight` axes and the view writes of `mod/probe/through-gate.js`.

**Test aids** (every film caption names them):

* **The aim, and the sweep before it (aim away).** Before X's throw, with X's puck in hand, the driver writes the view
  (`ForceViewRotation`, `SetControlRotation`) to twelve headings 30 degrees apart, 10 degrees above level, 200 ms each,
  and reads at each the game's predicted travel time for X; then it writes the chosen heading. A heading whose
  prediction is within 0.4 s of X's time to the owner's own feet is never chosen (in entries 2 and 3 of `twopucks1` an
  object 1 m in front made the throw land at the owner's feet); nor one whose point lies within 3 m of a body. For Y it
  turns the view from X's heading by 90, -90, 135, -135, 180 degrees until the point lies 6 m or more from X's real
  landing and the prediction is not Y's time to the owner's feet.
* **The view toward the subjects of a picture** (c2 and t2 only), written back after the picture, as in `twopucks1`.
* No body is placed by the session; the gate stage moves the body in control as in `twopucks1`.

The buy menu and the sponsor menu are never opened; no stage names a store, buy or sponsor file; no saved setting is
written.

## Every press waits on its state; a press not arranged is judged by nothing

The driver never waits a fixed time before a press meant for a state. It waits on the redeploy machine
(`ps.RedeploySM.GetCurrentStateName()`), the throw machine of the body in control (`ThrowSM.GetCurrentStateName()`), the
item in hand, and the disc's time left (`disc.GetRedeployTimeRemaining()`), within a bound; at the press it records the
state it read (`<press>-state`: ms, machine, throw machine, hand, slot, X's and Y's time left, flight, selected, in
control) and what was meant (`<press>-meant`). When the state does not come within the bound, the press is not made, the
puck is put away and the trial ends `not-arranged-<press>`: every line that needs that press is marked `!?` (not
measured), never `!!`, and nothing after it is judged. The reader also checks the recorded state against what was meant;
a press whose state was not as meant is `!?`. A trial that threw, timed out on a fatal step (`out`, `switch`, `fire`,
`disc`), was still running, or whose reply is missing is `!!` on every line that needs it.

## Engine call forms no session has run, each tried alone first

| form | the game's own use (bundle line) | where tried alone first |
| --- | --- | --- |
| `LibDuality.GetRedeployDurationForPawnWithScale(pawn, location, 1.0)` | 42100 (defined 70586-70592) | `fields`, each body (`duration-to-owner`) |
| `LibDuality.GetNearestValidSpawnLocation(location, FVector.upVector)` | 68167, 1931 (defined 70514) | `fields` (`nearest-valid-spawn`) |
| `FVector.makeVector(x, y, z)` | 1260, 1406 (used by mod/probe/ability-measure-run.js; whether a session reached that line is not checked) | `fields` (`vector-make`) |
| `LibScript.GetCurrentTime()` | 93413, 93448 (the HUD's countdown) | `fields` (`script-time`) |
| `ps.RedeploySM.PredictedRedeployDuration` read | 77749-77761 (the machine's own reads), written by 16203 | `fields` (`predicted-duration-field`) |
| `ps.RedeploySM.GetRedeployTimeRemaining()` while Targeting (the predicted time) | 77759-77761; the game writes it at 16201-16203 | `fields` reads the call outside Targeting (`machine-time-left`); g1's sweep is its first use in Targeting |
| the HUD store row's `redeployState`, `redeployDuration`, `redeployFinishTime` read (`global.debug.MobXStore.players`, the row whose owner is the player state) | 77821-77824 (written), 93406-93413 (read) | `fields` (`store-row`) |
| the local factory's record read (`global.localPuckFactory.attempts`: `disc`, `success`, `after`, `finished`) | `mod/restore-local-puck.js` 9, 13, 29, 35 | `fields` (`factory-records`), then g1 (the driver's `x-record`, the two-pucks step removed) |
| the paint step's and the colours step's `report()` called from the driver at each kept row with a disc | their own words `state` (run by every earlier session) | `fields` (`paint-disc-slots`) |
| `ps.SetActiveRedeployActor(null)` then `ps.SetActiveRedeployActor(disc)` in one call, inside a third wrap of `LibDuality.SpawnRedeployDiscForPlayer` (the order step) | 80315-80317 (the setter), 42377 (null at a disc's end), `mod/restore-local-puck.js` 34; each form alone ran in `twopucks1` p1 | entry 4 alone: `order-on`, o1, `order-state`, `order-off` |

Forms already run: the throw machine's state names (`twopucks1` g1 rows), `pawn.GetControlRotation()`, the test input of
the four actions, `ForceViewRotation`/`SetControlRotation`, the redeploy machine's `RedeployFinishTime` and
`RedeployDuration`, `LibFixedTick.GetCurrentTime(GWorld)`, the second wrap of the factory function. No new file uses the
two-argument delegate `Add` with a closure, nor the controller's `GetControlRotation`.

## The plan

Four range entries (three re-entries). The stage list is `tools/read-three-body-stage15b.py` PLAN; the generator writes
exactly that list. Every trial: `start-<trial>:<wait>`, its row pages, `trial-<trial>`, `end-<trial>`. X is the body
farthest from the one in control (its colour switched in with the puck key before the throw), Y the other. The runner's
waits after a start: 18 s (z1 17, t2 26, t6 28; the driver ends any trial at 34 s). Row pages read: up to 7 for g1 and
o1 and 9 for t2, whose rows are judged; the first 3 of c2, e1, e2, e3, z1 and 5 of t6, whose rows are only listed (all
pages of every trial would put the command's stage line over 8,000 characters).

* **Entry 1.** The facts; the states of the two-pucks step, the key step, the paint step and the colours step;
  `fields`; `pucks-remove`; **g1** (H, A): one throw with the factory as it is and the game's rule (the sweep, the aim);
  every gate value and the clock in the rows; X's arrival from the factory's record and the driver's own read 300 ms
  after its disc's end. `pucks-install`, the picture probe's `follow-on`; **c2** (C): the swap key only when the machine
  is Traveling and X's disc has 1 s or more left; one picture (`x-travels`); the owner arrives in X; the probe's `state`
  and `follow-off`. **e1** (E, hold on): the puck key 150 ms or more after the fire tap, while the thrown puck is the item
  in hand and the throw machine in Release, ThrowProjectile or ProjectileThrownButNotActive, no disc yet: held, then
  carried out once the disc has started (Y's puck out while X travels); then the puck key with Y aiming and X with 0.6 s
  or more left (R4, refused); the cancel. **e2** (E, hold on): the puck key after the puck has left the hand while it
  flies (no disc yet): held, then carried out.
* **Entry 2.** The gate; `fields`; `follow-on`; **t2** (T, A): X's throw with a travel of 3.5 s or more (by the sweep);
  the puck key when X has 2 s or more left: Y's puck out; Y aimed 6 m or more from X's real landing and thrown when X has
  1 s or more left (two discs); the puck key with both travelling, each with 0.5 s or more (R3: X selected, no puck); the
  swap key with X selected and 0.4 s or more left (queued into X); the owner in X after X's arrival; both arrivals; four
  pictures (`x-landed`, `y-landed`, `x-arrived`, `y-arrived`); the clock in the rows (one travel registered again by the
  step); the colour column with two discs; `state`, `follow-off`.
* **Entry 3.** The gate; `fields`; `pucks-hold-off`; **e3** (E, hold off): the press as in e1, its throw landing 3 m or
  more from every body: nothing after it; `pucks-hold-on`; **t6** (X): Y's puck out while X travels, the R4 press, Y
  thrown when X has between 0.05 and 0.6 s left so that X arrives while Y's puck flies; Y's disc starts anyway; both
  arrivals. `pucks-remove`; **z1** (Z): the puck key while X travels with 1 s or more left: nothing; `pucks-state` after.
* **Entry 4.** `fields`; `order-on` (the factory order step installed over the two-pucks step); **o1** (O, A): one throw;
  X's travel with the clock in the rows; `order-state`; `order-off`; the states at the end.

## Pass terms (the reader's lines; ANSWER Y only when no line is marked)

Marks: `!!` a reading the terms need that is wrong or missing; `!?` not measured (never counts as met).

* **S, the setup.** The route's outcome A (the stage 6 reader, as `twopucks1`). 45 steps at each of four entries; step 39
  the key step version 6 with `"check":"three-body-puck-key:6:cancel:installed"`; step 40 the two-pucks step version 2
  with `"check":"three-body-two-pucks:2:installed"`; steps 41 to 44 as in `twopucks1`; no row of a replaced step; no row
  of the factory order step. At each entry the two-pucks state (present, installed, version 2, hold on, factory `ours`,
  no error) and the key step version 6 in mode cancel with its travel part reading the two-pucks step.
* **P, the forms.** Every read of `fields` at each entry answered, none refused (the view read listed). A refusal of
  `script-time` or `store-row` makes the HUD value a reading (listed, `!?` in O), not a fault of the steps.
* **H, one throw (g1).** g1 `done`; all row pages read; no gap over 150 ms; the slot went `proj`, `disc-<X>`, `-`. The
  sweep (headings, predictions, the routine's times, the choice) and **the clock of the game's own flow** (each
  Traveling row's duration, finish time, fixed-tick time and the HUD value) are readings: listed, never judged.
* **A, arrivals.** In g1, c2, t2 (X and Y), t6 (X and Y) and o1: the factory record of each disc says success, its body's
  place there within 100 cm of the landing read back from the disc, and the driver's own read 300 ms after the disc's
  end within 100 cm. Where the two-pucks step runs (all but g1): each history entry's `arrival-source` is
  `factory-record`, `success` true, its `distance-cm` within 100 cm; the first read is kept (listed, with its distance).
* **C, control.** c2 `done`; the swap press arranged (Traveling, X 1 s or more); the owner in X after the swap; the
  two-pucks step wrote nothing (R1), saw no foreign change, no error; its picture taken. Both gate crossings end with the
  body swapped.
* **E, the early press.** e1: the press arranged (puck in hand, a thrown state, 150 ms or more after Fire, no disc); then
  held and carried out (holds, held-done, in-hand-flight each 1 or more; Y's puck out while X travelled); the R4 press
  arranged, then refused (puck kept, Y selected, the `travelling` refusals 1 or more). e2: the press arranged (no puck in
  hand, in flight, no disc); Y's puck out while X travelled. e3: the press arranged and the landing 3 m or more from
  every body (else `!?`); no puck in hand and X still selected after it; `flight-hold-off` 1 or more.
* **T, two discs (t2).** t2 `done`; the presses arranged; Y's puck out while X travelled; two discs alive; the landings
  5 m or more apart (else `!?`); R3: X selected, no puck in hand; the owner in X after the swap, not before X's disc
  ended; no write from one disc to another; no foreign change; no error; four pictures taken, view aids written back or
  why not said.
* **X, the crossing (t6).** t6 `done`; the R4 press refused; Y fired with X's last 0.6 s (arranged, else `!?`); X ended
  with Y's puck in the air (else `!?`); Y's disc started.
* **Z, removal.** The removal reply: the factory `put-back`; z1 `done`; the press arranged (X 1 s or more); after it no
  puck in hand and X still selected; the two-pucks state afterwards not present.
* **O, the factory order (A3).** `order-on` installed with `"check":"restore-local-puck-order:2:installed"`; o1 `done`;
  the order step registered o1's disc again (`registered-again` 1 or more, `not-taken` 0, no error); o1's Traveling rows
  after the registration with the duration above 0 and the finish time within 0.1 s of the fixed-tick time plus X's time
  left; the HUD value a number in those rows (when `script-time` and `store-row` were readable; else `!?`); `order-off`
  puts the factory function back. g1's and o1's clock columns side by side are listed.
* **G, guards.** As `twopucks1`: every stage of PLAN in order with its reply at its number; no reply with an error field;
  replies under their bounds; no press refused for a key down; saved settings, mod\candidate and runtime\puck-textures
  as before; the runner, the launcher and the readiness step byte for byte as before; the command's launcher lines; no
  alarm; the pictures counted (taken, listed by the probe, moved).

Listed, never judged: the sweep and the aims; the clock of g1 and t2; the first read of each arrival; the paint and
colour columns (the lead judges the colours from the pictures and the film); the order of the list of bodies; the
driver's events.

Added by the independent checker, before any run: in t2 and o1, whose rows are judged, a line "every page of rows read"
(the driver's pages within the pages read, none absent, no row dropped by the driver's bound) is `!?` when not met; in
g1 the same line counts the dropped rows too. e2's "held and carried out" counts only what the key step added after
e1's end (the counters run through the range entry; e1's press alone would otherwise meet it).

## What a pass would NOT establish, part by part

* **S**: that the owner's own start (two bodies, build v68) is untouched is shown by the launcher test, not by this run;
  the order step is in no start, so nothing here says it belongs in one.
* **P**: that each form answers in this range only; not that its value is right (the routine's time and the predicted
  time are listed, not checked against a travel).
* **H**: nothing is judged of the game's own clock; g1 shows it as it is.
* **A**: the record says where the body was when the game broadcast the end; not that the body could be controlled there,
  nor where it stood later. Every throw lands on open floor chosen by the sweep: a blocked landing (`Recall Failed`,
  bundle 42381) is not tried, nor is the step's write of a failed record in the game.
* **C**: the swap queued into the selected travelling body with the factory as it is; not with the order step.
* **E**: presses made by the engine's test input at a state the driver waited for; not a person's key at an arbitrary
  moment. The CooldownState window with the puck still in hand (A2's fourth state) is not pressed on purpose.
* **T**: two discs with X (selected) arriving first. The other order (Y, not selected, arriving first) is never tried:
  every disc's end empties the slot (bundle 42377), and in the offline stand-in the queued swap then started into X while
  X still travelled (MEASURED in the stand-in only; in the game INFERRED, not measured). A pass says nothing of that order.
* **X**: that X's arrival while Y's puck flies leaves Y's disc able to start; not the slot and HUD in the frames between.
* **Z**: the removal in one range entry; not a removal while two discs run.
* **O**: the clock numbers and the countdown VALUE computed as the widget computes it; not that the widget showed it
  (the film is the lead's to look at), and not the order step with two discs, a swap queued at the registration, or the
  minimap icon (bundle 66648-66655).
* **G**: the owner's files as before this run; nothing about later runs.

## What could fail falsely, and what is not established

* **A fourth range entry** has never been run by a session. The runner's re-entry waits for "practice range loaded"
  to have appeared twice; for the third and fourth entries this returns at once (READ, tools/run-hands-off-session.ps1;
  `twopucks1`'s third entry worked that way, MEASURED). That the fourth behaves as the third is INFERRED.
* The sweep cannot make a travel longer than the range allows: when no heading gives the needed time, the sweep says so
  (`ok` false, the longest chosen) and the presses that need time left are not arranged (`!?`).
* The predicted time read while Targeting is the game's own (bundle 16201-16203); whether the range writes it every
  frame there is INFERRED. The routine's time beside it is computed from a point estimated with the last real throw's
  distance (900 cm before any throw).
* That the HUD's countdown widget reads the same store row the driver reads (the widget reads
  `DataStores.local.viewTargetPlayer`, bundle 93404) is INFERRED; the HUD value in the rows is computed as the widget
  computes it, never read from the widget.
* The order step's two writes are made in one call with no engine frame between them (INFERRED from the script running
  to its end in one call); a swap queued in that moment is counted (`with-swap-queued`) and listed.
* e1's 150 ms is the driver's bound; the press is made at the first look after it where the state is as meant (up to
  450 ms after the tap).
* A picture taken while the game swaps bodies may show the swap's own view.
