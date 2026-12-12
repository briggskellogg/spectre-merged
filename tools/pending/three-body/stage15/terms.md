# Three bodies, stage 15: the second puck while the first body travels (session `twopucks1`)

Written before the generator and before any run. Nothing here has been launched; no dry run was made. The session is
started only on the owner's go-ahead (one go-ahead covers one launch), on the staged test build v81 through the
three-body start's route (the launcher's in-game setup with the travel word), filmed by the lead with
`tools/session-helpers/record-game-window.ps1 -Tag twopucks1` beside it (the film is not part of the command).

The owner's words (2026-12-12): "If I throw one puck I shouldnt be blocked from pulling out the other puck. It blocks me
from pulling out my second puck until the other guy gets to the new location". The rules are the lead's (brief of stage
15, R1 to R8); where the study's P3 moved the colour by itself, the brief wins.

## What is under test

| file | what | made from |
| --- | --- | --- |
| `mod/candidate/three-body-two-pucks.js` | version 1: the disc list, the slot pointer (R6), the hold (R5), the removal (R8) | new |
| `mod/candidate/three-body-puck-key-5.js` | version 5 of the key step: version 3 (mode cancel) with R2, R3, R4, R5 | `three-body-puck-key-2.js` (version 3), not version 4 |
| `mod/candidate/three-body-colours-2.js` | version 3 of the colours step: every listed disc and flight in its body's colour (R7) | `mod/three-body-colours.js` (version 2) |
| `mod/candidate/three-body-puck-paint-2.js` | version 5 of the paint step: the same for the paint (R7) | `three-body-puck-paint.js` (version 4) |
| `mod/probe/three-body-two-pucks-drive.js` | the session's driver and recorder (a probe; in no start) | new |

The session patch is stage 3's `session-runner.patch` followed by this stage's `launcher.patch` (the launcher's three-body
step list: key step version 5, the two-pucks step, colours version 3, the small root step, paint version 5, in the place of
version 3 of the key step, the colours step version 2 and the paint step version 4; 45 setup steps instead of 44), applied
for this session only and taken out afterwards (the runner, the launcher and the readiness step checked by their hashes).
The start's own setup installs all five steps at each of the three range entries. The session sends no install word to
the key step, the colours step or the paint step.

## Keys and actions the session itself presses

Every press is the engine's test input (`UMTInputBlueprintFunctionLibrary`, action press then release), never a key
of the keyboard, and never while one of twelve keys reads down (the driver refuses the press and records it):

* `DualityEquipment` (the puck key), `Fire`, `UseDualitySwap` (the swap key), `AbilityCancel` (the cancel), by the driver;
* in the runner's `gate` stage (twice: once in entry 2 and once in entry 3; none in entry 1): `DualityEquipment`, `Fire`
  and `UseDualitySwap` (the swap requested while the puck flies), the `MoveForward` and `MoveRight` axes and the view
  writes of `mod/probe/through-gate.js`. With the two-pucks step installed this crossing is also a check of R1: the swap
  queued into the travelling body must still land in it (the gate's `swapped`);
* the driver sets the view (`ForceViewRotation`, `SetControlRotation`) 15 degrees below level along the first leg of the
  game's navigation route toward the body the throw will move. It never reads the controller's control rotation (the
  script layer refuses `GetControlRotation` on the player controller); it reads the view from the body
  (`pawn.GetControlRotation()`, the game's own form, bundle 82344), tried alone in `fields`;
* **test aid of the pictures** (c1 and t2 only): when the view read from the body does not face the picture's subjects
  (the running discs of X and Y, else the bodies that arrived) within 25 degrees, or cannot be read, the driver writes
  the view toward their midpoint (`ForceViewRotation`, `SetControlRotation`), takes the picture 120 ms later and writes
  the view back 150 ms after it (to the view read before, else to its own last write for that body). Each picture's
  record names the aid and the put-back (or why there was none: the body in control changed, or no view was known).

Every film caption must name these presses and the view aid. The buy menu and the sponsor menu are never opened; no
stage names a store, buy or sponsor file.

## Pictures (R7, each disc in its body's colour)

The driver asks the picture probe `mod/probe/screen-shot.js` (following only between `follow-on` and `follow-off`,
around c1 in entry 1 and t2 in entry 2) for five pictures through `global.screenShots.take`: in c1 one (`x-travels`,
right after the swap key, X travelling); in t2 one after X's disc started (`x-landed`), one after Y's (`y-landed`,
two discs alive), one at X's arrival (`x-arrived`) and one at Y's (`y-arrived`). The probe's list is read after each
trial (`state`). **The lead judges the colours (each disc in its own body's colour for its whole life) from these
pictures and from the film**; the reader reads nothing of a picture: it counts them (every picture taken, every one in
the probe's list, the runner's "pictures: N moved to logs" equal to the probe's list and to the files found).

## Engine call forms the new files use that no earlier session ran

Each is tried alone in the first trial (`p1`, entry 1, with the two-pucks step removed by its word first) or in the
`fields` read, and reported; the reader marks part P when one is refused.

| form | the game's own use (bundle line) | where tried alone |
| --- | --- | --- |
| `ps.SetActiveRedeployActor(null)` while a disc travels | 42377, 42384 (unconditional at a disc's end), 42170 | p1 `aid-null` |
| `ps.SetActiveRedeployActor(disc)` re-registering a travelling disc from idle | 68122 (the projectile), `mod/restore-local-puck.js` 34 (the local factory) | p1 `aid-register` (state Traveling) |
| `ps.RedeploySM.RedeployFinishTime`, `ps.RedeploySM.RedeployDuration` read (fields of the machine, 77684-77691; set by the travelling state's set-up 77658-77667, -1 at the exit 77843-77847) | the machine's own `updateDataStore` (77815-77825) | `fields`, then p1 (`clock-before`, `clock-null`, `clock-register`) |
| `LibFixedTick.GetCurrentTime(GWorld)` | 21762, 61495 (the set-up's own form is `LibFixedTick.GetCurrentTime(this)`, 77662) | `fields`, then p1 |
| `pawn.GetControlRotation()` (the view read from the body) | 82344 | `fields` (each body), then the pictures of c1 and t2 |
| `disc.GetRedeployTimeRemaining()` read by a step | 77743, 80333 | p1 `aid-null`, every row |
| a second wrap of `LibDuality.SpawnRedeployDiscForPlayer` | `mod/restore-local-puck.js` 10 (the first wrap; the game calls it at 68200) | the setup's install (step 40), the list in c1 |
| `chooseOther` (the key step's measured choice) from a timer while the selected body travels | measured only at a press (threebody11, 12) | p1 `aid-choose` |
| `ps.hasTag(FGameplayTag)` | 16735 | `fields` |
| `ps.RedeploySM.IsActive()` | 77698-77716 (the machine's own) | `fields` |
| `pawn.PendingPrimaryItem` read | 16101 | `fields` |
| the puck ability's `RechargeEffectClass`, `CooldownGameplayEffectClass`, `ItemStackCost` read | 181909, 181915 | `fields` |

Forms already run by earlier sessions: `pawn.hasTag` (sprint1), `EquipItemBySlot(32)` from the pistol and the puck
ability's `K2_CancelAbility()` (the key step's cancel mode, threebody11 and 12), the test input of the four actions,
`ForceViewRotation` and `SetControlRotation` (every gate crossing), `FindPathToLocationSynchronously` (through-gate.js),
the one-argument delegate `Add` (the key step since version 1). The two-argument delegate `Add` with a closure is used by
no new file (the engine refuses it: "Closures inherit 'this' and do not support binding; use the 1-param version of .Add").

## The plan

Three range entries. The stage list is `tools/read-three-body-stage15.py` PLAN; the generator writes exactly that list.

* **Entry 1.** The setup's replies; the facts; the states of the two-pucks step, the key step, the paint step and the
  colours step; the driver's `fields`.
  * In p1, g1, t5on, z1, t2 and t6 the thrown body X is the body farthest from the one in control, its colour switched in
    with the puck key before the throw (so that X travels long enough for the presses during its travel); c1 and t5off throw toward
    the body already selected.
  * `pucks-remove`, then **p1** (the forms, alone): one throw toward X; while X travels: the slot written
    to nothing (`aid-null`), X's disc registered again from idle (`aid-register`), a puck press with X's disc in the slot
    (`c7shut`: the game must refuse the puck), the slot to nothing and the choice from the timer (`aid-choose`), a puck
    press with the slot empty (`c7open`: the puck must come out for the other body Y while X travels), the puck put away
    by its ability's cancel (`aid-cancel`); X's arrival.
  * **g1** (G): one throw with the game's rule (the two-pucks step removed; the key step installed: it acts only at a
    press with the puck in hand, and g1 has none); every gate value every 100 ms in the rows: slot, machine, in progress,
    body in control, selected body, item in hand, throw machine, swap machine, the running discs, the tags
    Recalling and Recalling.Accelerated on the player state, BlockRecall, BlockSwap and Recalling on the body in control,
    Ethereal on each body.
  * `pucks-install`, the picture probe's `follow-on`, then **c1** (C): one throw, the swap key tapped while the thrown
    body travels, one picture (`x-travels`): the owner arrives in that body as today; the two-pucks step writes nothing
    (R1); then the picture probe's `state` and `follow-off`.
  * **t5on** (T5, hold on, and T4): one throw; the puck key pressed while the puck is in the air: held, then carried out
    once the disc has started (R5 then R2: Y's puck in hand while X travels); then the puck key pressed again with Y's puck
    in hand: refused with reason `travelling`, no replay (R4); the cancel.
  * `pucks-hold-off`, **t5off**: the same press in the air: nothing happens (refused `flight-hold-off`); `pucks-hold-on`.
* **Entry 2.** The gate (one throw through the gate, as the runner's gate stage does; it spreads the bodies), `fields`,
  the picture probe's `follow-on`, then **t2** (T2, T3; its four pictures; afterwards the probe's `state` and `follow-off`): X is the body farthest from the one in control; its colour switched in (the game's replayed
  pull-out); thrown; the puck key while X travels: in one look the slot to nothing, the choice of Y, Y's take-out (R2);
  Y thrown while X travels (two discs alive); the puck key again: X (travelling) selected, no puck (R3); the swap key:
  queued into X; the owner arrives in X; Y arrives at its own landing.
* **Entry 3.** The gate, `fields`, then **t6** (T6, T4): X thrown, Y's puck taken out while X travels, the puck key with
  Y's puck in hand (R4), Y thrown so that X arrives while Y's puck is in the air (X's arrival empties the slot, bundle
  42377); Y's disc must start at Y's landing anyway (the body looked up at landing, bundle 68176).
  * **Z**: `pucks-remove`; **z1**: one throw, the puck key while X travels: nothing (the game's rule back: the factory
    function put back, the slot by the game's rule, the list empty); the two-pucks state after: not present.

Each trial: `start-<trial>:<wait>`, its row pages, `trial-<trial>` (its summary and findings), `end-<trial>` (the
two-pucks step's and the key step's reports when it ended).

## Pass terms (the reader's lines; ANSWER Y only when no line is marked)

Marks: `!!` a reading the terms need that is wrong or missing; `!?` not measured (never counts as met). A trial that
threw, timed out on a fatal step, did not end, or whose reply is missing is never read as met: every line that needs it
is marked.

* **S, the setup.** The route's outcome A (the stage 6 reader, as stage 13). 45 steps at each of three entries; step 39
  the key step version 5 with `"check":"three-body-puck-key:5:cancel:installed"`; step 40 the two-pucks step with
  `"check":"three-body-two-pucks:1:installed"`; step 41 the colours step version 3; step 42 the small root step; step 43
  the paint step version 5; step 44 the readiness step; no row of the steps they replace. At each entry the two-pucks
  state: present, installed, hold on, the factory `ours`, no error; the key step version 5 in mode cancel with the travel
  part reading the two-pucks step.
* **P, the forms.** `fields`: no read refused, except the three clock reads and the view read, which are listed (a
  refusal of one of them is a reading, see the clock below and the pictures above). p1: `aid-null` leaves the machine
  idle and X travelling with time left; `aid-register` gives Traveling. **The clock (F2).** The earlier term "the
  machine's remaining time within 0.1 s of the disc's" could not fail (the machine's `GetRedeployTimeRemaining` returns
  the disc's own, bundle 77758-77766): it is now listed, never judged. Judged instead, when entry 1's `fields` read
  `RedeployFinishTime`, `RedeployDuration` and `LibFixedTick.GetCurrentTime(GWorld)` all as numbers: before the write of
  nothing the finish time and the duration are above 0; after it both are -1 (the machine exited, 77843-77847); after
  X's disc is registered again the duration is above 0 and the finish time is within 0.1 s of the fixed-tick time plus
  X's disc's time left, read in the same call (the travelling state's set-up ran again from idle, 77658-77667). If
  `fields` cannot read one of the three as a number, the script layer does not give that value: the clock line is then a
  reading, reported and never judged. `c7shut`: no puck in hand;
  `aid-choose`: chosen, Y selected; `c7open`: the puck in hand (the second puck while the first body travels, with the
  slot empty); p1 ended `done` with no timeout.
* **G1, the gate values.** g1 ended `done`; all its row pages read; no gap over 150 ms between rows; the slot went
  `proj`, then `disc-<X>`, then `-`. The values are listed for the lead (not judged).
* **C, control.** c1 `done`; the owner in X after the swap; the two-pucks step wrote nothing, saw no foreign change, no
  error; one disc in its history; the picture probe following; its one picture taken, any view aid written back (or
  why not said). Both gate crossings (entries 2 and 3, the two-pucks step installed) end with the body
  swapped (`feel-<tag>-gate.json`, `feel-<tag>-gate-2.json`).
* **T5.** t5on `done`: the press held (holds 1, held-done 1), Y's puck in hand while X travelled; the T4 press: the puck
  still in hand, Y still selected, the key step's `travelling` refusals at least 1. t5off `done`: no puck in hand and X
  still selected after the press; `flight-hold-off` at least 1.
* **T2, T3.** t2 `done`; Y's puck out while X travelled; two discs alive (else `!?`: not arranged); the T3 press: X
  selected and no puck in hand; the owner in X after the swap; both bodies arrived within 100 cm of their own landings;
  in the kept writes no write from one disc to another; no foreign change; no error; the picture probe following; its
  four pictures taken in order (`x-landed`, `y-landed`, `x-arrived`, `y-arrived`), each view aid written back or why
  not said.
* **T6.** t6 `done`; the T4 press refused as in t5on; X arrived while Y's puck was in the air (else `!?`: not arranged);
  Y's disc started after that and Y arrived within 100 cm of its landing.
* **Z, removal.** The removal reply: the factory `put-back`; z1 `done`: after the press no puck in hand and X still
  selected; the two-pucks state afterwards not present.
* **G, guards.** Every stage of PLAN in order with its reply at its number; no reply with an error field; replies under
  6,900 bytes; no press refused for a key down; the saved settings byte for byte; mod\candidate and
  runtime\puck-textures listings the same before and after; the runner, the launcher and the readiness step byte for
  byte as before; the command's launcher lines (before, patched, after); no alarm line. The pictures: the probe's lists
  with no failure and no error; every picture the driver took in its list; the runner's "pictures: N moved to logs", the
  probe's list (joined, no repeats) and the files `shot-<tag>-*.png` found all equal.

Bodies are named by identity throughout (0 alpha, 1 beta, 2 omega: the place in the list the steps were installed with),
never by their place in `ps.AvatarStates` now. The two-pucks step ends only when the SET of bodies changes (one gone, a
new one, or not three); a new ORDER is adopted and counted (`order-changes`, with the last change's time and orders in
the state reply), as is the driver's (`roster` in each trial's summary); both are listed. Whether the game reorders the
list on a swap is not measured; the key step's choice writes and restores it within one call.

Listed, never judged: the paint step's and the colours step's states (the film and the pictures show the colours), the
clock line when `fields` could not read it, the machine's time left in `aid-register`, the pictures' view aids, the
order of the list of bodies, the gate values of
g1, the driver's events (each press with its frame), the native selection after the swap in t2 (whichever body the game
selects, the pointer follows it: the stand-in proves both answers), the history of each disc.

## What could fail falsely, and what is not established

* The overlap of t2 (two discs alive) and of t6 (X's arrival while Y's puck flies) depends on the travel lengths the
  gate leaves; a short travel makes them `!?`, not `!!`.
* Whether the throw machine ticks the key step's version 3 path in the range is unchanged from stage 12 (MEASURED there
  for presses with the puck in hand). The travel presses are read in the two-pucks step's look instead.
* The order of the game's input handling and the two-pucks look within one engine frame is not measured; the key step
  asks the take-out only when neither the hand nor the pending item is the puck.
* When two bodies travel and the swap is queued into the selected one, the arrival of the other empties the slot
  (bundle 42377) and the queue may resume into a body still travelling; the pointer pauses during a swap. t2 orders the
  arrivals so that X (selected) arrives first; the other order is not tried.
* The reply of a trial is read after the runner's wait; a trial still running then is marked.
* The pictures add about 0.3 s each to c1 and t2 (the view aid's settle and hold); the waits of c1 and t2 are 10 s and
  18 s. A picture taken while the game swaps bodies may show the swap's own view.
* If another setup step takes pictures while the probe follows (an earlier probe that takes pictures on Fire), the
  probe's list holds more than the driver's five; they are listed, and the count of files moved must still equal the
  list.
* The clock's 0.1 s assumes the disc's time left and the fixed-tick time come from the same clock in one call; a
  difference larger than that marks P without a fault in the steps.
