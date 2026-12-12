# Three bodies, the store: the session `store4`, the fix after store3 (terms, written before the generator and before any run)

Nothing here has run. The command `run-store4.cmd` (made by `make_store4_cmd.py` from `run-store3.cmd`) is started only
on the owner's go-ahead; one go-ahead covers this one launch. The tag `store4` was unused when this was written (no file
of `logs/` names it). **No dry run was made**: test sessions may be running on this machine, and a dry run's stand-in
would be taken for a game by them. The command's guards are those of `run-store3.cmd`, which ran on 2026-12-12 at 10:54
with every guard line good (MEASURED: `logs/store3-readings.txt`, section 7 unmarked), with the store step's file and
blob changed to version 2's (below). The generator's `--check` and the session patch's `git apply --check` were run.

Every statement is labelled READ (file and line), MEASURED (result file or test) or INFERRED (from what). Line numbers
without a file are lines of `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.

## Why a second version

store3 (MEASURED: `logs/store3-readings.txt`, ANSWER "not a pass (R incomplete: S)"):

- the install of version 1 threw at its first gun cell with the engine's own message "TMulticastDelegate.Add: Closures
  inherit 'this' and do not support binding; use the 1-param version of .Add" (store3 reply 11), at
  `d.Remove(w,c.proto.press);d.Add(w,c.ours.press)` (`mod/candidate/three-body-store.js` 581): the two-argument Add
  given a function of the step. The function was a plain function expression, not an arrow, and was still refused
  (READ: version 1 line 576): the engine's "closure" is wider than arrow functions;
- its put-back said `left-behind: []`, but the first panel's slot stayed Fill (`size [1,1]`, store3 replies 13 and 43;
  `[0,1]` before, reply 9). Version 1 kept the slot's `Size` as the struct read from the slot; INFERRED: a struct read
  from a slot is the live struct (the game itself writes `cellSlot.Size.SizeRule = 1` in place, 116368-116369), so
  "the value before" had become the value after. The `h-align` it kept as a number did come back (0, reply 13);
- the first cell's game binding was taken off (its Remove ran) and not put back (INFERRED from the order in line 581
  and the throw at the Add; not read in the game: a delegate's list cannot be read).

The message is in no readable file (searched: `runtime/inspected-assets` and the repository; it appears only in the
record and the store3 logs): the rule is native. READ in the bundle: the two-argument forms are only ever given the
object's own class method (`Add(this, this.<method>)` 750 times, `Remove(this, this.<method>)` 348 times, none with a
function made in place); functions made in place go to the one-argument forms (`OnPressed.Add(this.RequestsMiniView-
Pressed.bind(this))` 118762; `OnPressed.Add(() => ...)` 137158, 138354, 139764, 180454; a function expression added
and removed by value, `OnScreenCreateFinished.Add/Remove`, 167455-167467; a bound handle kept for its removal,
34637/34669/34673 and 74675/74686/74689).

## What version 2 does differently (`mod/candidate/three-body-store-2.js`, check text `"check":"three-body-store:2:installed"`)

- The step's own press function goes only to the one-argument `OnPressed.Add(fn)` and `Remove(fn)`, kept for its
  removal. The two-argument forms get only the cell's own class method, exactly the game's forms:
  `Remove(cell, cell.handlePurchasePressed)` to take the game's binding off (117991), `Add(cell, cell.handlePurchase-
  Pressed)` to put it back (117979).
- No own `handlePurchasePressed` on a cell: the game's `Construct` binds that property with the two-argument Add
  (117979), so version 1, installed before an opening, would have met the refusal at every cell's construction
  (shown offline: section V of the test). The two own properties left (`handleRefundPressed`,
  `updateOtherVisualState`) are bound to no delegate anywhere (READ: no `Add(this, this.handleRefundPressed)` or
  `Add(this, this.updateOtherVisualState)` in the bundle; called as `this.<name>()` at 118024, 118064, 122290).
- **Install before the first opening (the order of real use).** The step then swaps nothing: the cells' `Construct`
  has not run (it sets `PlayerState`, 117978, and adds the game's binding, 117979). It gives `PlayerStatusBody1` an own
  `SetPlayerState` (the hook). The menu's `Construct` constructs its children first (its `SetStoreData`, 117004,
  needs every cell's `PlayerState`, 118033) and then calls `this.PlayerStatusBody1.SetPlayerState(playerState)`
  (117069) as a plain script call: the hook calls the game's own routine first, then binds the third panel and swaps
  every cell's binding for this opening. Nothing binds `SetPlayerState` to a delegate (READ: no
  `Add(this, this.SetPlayerState)` in the bundle).
- **All or nothing.** Every change is recorded as it is made; a failure anywhere puts all of it back, the game's binding
  of a half-swapped cell included. `left-behind` is read from the widgets (own properties, visibilities, colours,
  texts, the slot's numbers, the third panel's parent, a border's `IsBound`), not from the step's flags.
- **The first slot** is kept as numbers and set back from new structs (`new FSlateChildSize`, as the game makes one at
  116374-116377; `new FMargin`, 60298).
- **The game's look of the two game panels** (texts, bars, icons, armor) is read at each opening before the step paints
  them, and put back at `remove`.
- **Five try words**, each run alone before the install, for the engine forms no earlier session ran (below).
- Kept from version 1: the words, the panels' names and colours, the buying (price, gates, factory, the money by the
  game's `ps.addMoney`, the refund rule `REFUND_ON_REPLACE = true`), the inert cases. The version 1 refusal of a menu
  "opened before and closed now" is dropped (an install while closed now waits for the next opening).

Offline: `tools/test-three-body-store-2.cjs` (MEASURED: `125 passed, 0 failed; 49 of 49 faults caught`). Its stand-in
refuses the two-argument Add or Remove of a function that is not one of the object's class methods with the engine's
message, refuses `GetControlRotation` on the player controller ("function is not defined on type"), and gives slot
structs as live objects; version 1 run in it fails as in the game (V1-V3: the closure message at install with the menu
open, `left-behind []` with the first slot still Fill, the first cell's game binding gone) and, installed before an
opening, makes the game's own `Construct` throw at all 20 cells (V4).

## The engine call forms of version 2 that no earlier session ran, and the stage that tries each alone

| form | where the game's own script uses the same form | tried alone by |
|---|---|---|
| `button.OnPressed.Add(fn)`, one argument, a function of the step | 118762 (`OnPressed.Add(this.RequestsMiniViewPressed.bind(this))`), 137158 (`OnPressed.Add(() => ...)`) | `try-delegate` (stage 6) |
| `button.OnPressed.Remove(fn)`, one argument, by value | 167455 (`OnScreenCreateFinished.Remove(handleScreenCreated)`, added at 167467), 34673 | `try-delegate` |
| `OnPressed.Broadcast()` from script | 179215 (`NewSponsorTile.MenuButton.OnPressed.Broadcast()`), 57814 | `try-delegate` |
| `OnPressed.IsBound()` (multicast) | 40668 | `try-delegate` |
| `OnPressed.Add(cell, cell.handlePurchasePressed)` from outside the cell | 117979 (`this.PurchaseButton.OnPressed.Add(this, this.handlePurchasePressed)`) | `try-delegate` (its game-form part) |
| `OnPressed.Remove(cell, cell.handlePurchasePressed)` from outside the cell, also on an absent binding | 117991 (in the cell's `Destruct`; store3 ran it once on a bound cell without a throw, its effect not read) | `try-delegate` |
| `border.OnMouseButtonDownEvent.IsBound()` (single-cast) | 37916 | `try-click` (stage 7) |
| `new FGeometry()`, `new FPointerEvent()`, `OnMouseButtonDownEvent.Execute(g, e)` | none: the bundle makes neither struct and never executes this delegate (0 times); `Execute` on other delegates 124168, 37925 | `try-click` (open question C1, not judged) |
| `ps.addMoney(n)` | 43464 (`addMoney(itemCost * -1)`), the routine 8556-8562 | `try-money` (stage 8) |
| `new FSlateChildSize()`, `new FMargin()`, fields written, then `SetPadding`/`SetSize`/`SetHorizontalAlignment` with them | 116374-116377, 60298 | `try-struct` (stage 9: the first slot set to the numbers it has and read back) |
| an own property on `PlayerStatusBody1` seen through another route (the hook's premise) | the game's call `this.PlayerStatusBody1.SetPlayerState(playerState)` 117069 | `try-wrapper` (stage 5); the call itself only at the opening (T2: `hooks` 1) |

Already run in the game (not tried again): `new <panel class>(menu)`, `AddChildToHorizontalBox`, `RemoveChild`,
`CleanupDisposers`, the made panel's `SetPlayerState`, `UpdateWeaponDisplay`, `OnMouseButtonDownEvent.Bind(arrow)` and
`Unbind()`, own properties set and deleted, `GiveWeaponToPawn` through our buying step (MEASURED: store2 and store3
replies). No call to `GetControlRotation` is made.

Each try refuses while the step is installed or while any screen is in the menu layer, puts back what it changed and
says what it left (`left-behind`). `try-delegate` works only on a cell never constructed (`PlayerState` null,
`bCanPurchase` false): the game's handler returns at its first line there (122460) and the cell's later `Construct`
adds the game's binding as always.

## What is run

- **Route.** store3's: the staged test build v81, the launcher's in-game setup with the travel word, the three-body
  start's own 44 setup steps, step 39 the candidate key step version 3 with its check text (READ: `tools/start-merged.ps1`,
  git blob e3e344d). One range entry; no gate, no leave, no re-entry. The runner presses the welcome screen's play
  button through its own handler (MEASURED: `logs/hands-off-store3.txt` line 4), as in every session.
- **The session patch.** `session4.patch` is `session3.patch` byte for byte (the runner only); applied for this session
  only and taken out afterwards, proven by the hashes of the runner, the launcher and the readiness step.
- **The guards.** Every guard of `run-store3.cmd`, with the store step's file `mod\candidate\three-body-store-2.js` and
  its git blob `2b11f597e250f74bfea6fff3d9a003441ccb8a5b` (by `git hash-object` with `core.autocrlf=false`) before the
  session (else nothing starts) and after it (said); the live launcher must not name `three-body-store`; the step and
  `tools/read-store4.py` among the required files.

### The plan (65 stages, 62 script stages, 34 of them the step's; `tools/read-store4.py` PLAN, written into the command)

| # | stage | reply |
|---|---|---|
| 1 | `threebody` (status) | |
| 2 | `three-body-facts.js:read:2` | 1 |
| 3 | `idle` (5 s) | |
| 4 | `store-menu-2.js:state` (no screen in the layer) | 2 |
| 5-9 | step `try-wrapper`, `try-delegate`, `try-click`, `try-money`, `try-struct` | 3-7 |
| 10 | **step `install:2`, the menu never opened** | 8 |
| 11 | step `state` | 9 |
| 12 | `store-menu-2.js:open-buy:2` (`hud.TogglePurchaseMenu()`, the buy key's own routine; the game's opening) | 10 |
| 13-17 | `store-menu-2.js:buy-brief-1` to `-5` | 11-15 |
| 18 | step `state` (after the opening) | 16 |
| 19 | `store-menu-2.js:place-read` (the row with three panels) | 17 |
| 20 | picture `shot-panels` | 18 |
| 21-28 | beta: step `click-beta`, `select-beta`, `press-weapon_smg_tactical:2`, `buy-weapon_smg_tactical:2`, `state`; `store-facts.js:hud-1`, `hud-2`; picture `shot-beta` | 19-26 |
| 29-35 | omega: `click-omega`, `select-omega`, `buy-weapon_sniper_semiauto:2`, `state`; `hud-1`, `hud-2`; `shot-omega` | 27-33 |
| 36-42 | alpha: `click-alpha`, `select-alpha`, `buy-weapon_ar_standard:2`, `state`; `hud-1`, `hud-2`; `shot-alpha` | 34-40 |
| 43-46 | the replacement: `select-alpha`, `buy-weapon_ar_burst:2`, `state`; `shot-replace` | 41-44 |
| 47-50 | step `remove:2`, `state`; `place-read` (row after 1); `shot-after` | 45-48 |
| 51-54 | **part 2, the menu still open**: step `install:2`, `state`; `place-read`; `shot-panels-2` | 49-52 |
| 55-59 | `select-beta`, `press-weapon_pistol_suppressed:2`, `buy-weapon_pistol_suppressed:2`, `state`; `shot-sidearm` | 53-57 |
| 60-63 | step `remove:2`, `state`; `place-read` (row after 2); `shot-after-2` | 58-61 |
| 64 | `screen-shot.js:state` (the labels asked) | 62 |
| 65 | `threebody` (status) | |

- **The order of real use first** (part 1): the step installed while the buy menu has never been opened, then the
  game's own opening, then panels, three buys, a replacement, the removal. **Part 2** installs on the menu already
  open (the case store3 failed), one sidearm by a press, then removes again. The second range entry is left out: the
  menu would have to close, and its `OnExit` calls the save game's `SaveIfDirty` (117136-117147, line 117145).
- **Prices** (READ: `FREEFORM_WEAPON_PRICES`, 43364-43385; store2's pair matched it, MEASURED): smg_tactical 500,
  sniper_semiauto 700, ar_standard 1200, ar_burst 800 (1200 given back), pistol_suppressed 200 (beta's starting
  pistol was not sold by the step: nothing given back). Predicted money (INFERRED, from 9000 as store2 and store3
  measured; try-money nets 0): 9000, 8500, 7800, 6600, 7000, 6800.
- **Length.** The runner's own waits add up to 40 s. store3's 48 stages ran in 60 s (10:55:27 to 10:56:27, MEASURED:
  `logs/hands-off-store3.txt`) with 30 s of waits, and its series took 126 s. store4 is expected to take about 85 s of
  stages and about 2.5 minutes for the whole series (INFERRED from store3).

### Every key or action the session itself presses or sends

- **No key is pressed** by any stage. The runner's start-up presses the welcome screen's play button through its own
  handler (as in every session).
- `hud.TogglePurchaseMenu()` once (stage 12): the buy key's own routine, opening the buy menu. Nothing closes it.
- `PurchaseButton.OnPressed.Broadcast()` on the first gun cell four times in `try-delegate` (stage 6, before any
  opening; the game's handler, bound there for one broadcast, returns at its first line); on `weapon_smg_tactical`'s
  cell once (stage 23) and on `weapon_pistol_suppressed`'s cell once (stage 56): the press words.
- `OnMouseButtonDownEvent.Execute` on a panel border: once in `try-click` (stage 7) and three times in the click words
  (stages 21, 29, 36), each only if a geometry and a pointer event could be made.
- `ps.addMoney(-1)` then `ps.addMoney(1)` (stage 8).
- The step's buys: `GiveWeaponToPawn` through our buying step's factory and `ps.addMoney(-price)` (stages 23-24, 31,
  38, 44, 56-57), `ps.addMoney(+1200)` for the replacement.
- Nine pictures by `mod/probe/screen-shot.js`.

## Pass terms (judged by the letter by `tools/read-store4.py`)

Each reading is one line; a line marked `!!` carries its group's letter:

- **E** the setup: outcome A; one range entry of 44 steps, every last result ok; steps 39 to 43 as in store3, step 39
  with its check text; the paint sentence; no store step among the setup's steps.
- **S** the stage list: the starting line's list and every stage line equal PLAN; every reply at the number of its
  stage with its probe or step and its word (the step's replies: `step` three-body-store, `version` 2); no reply
  missing; none with an error field; every store reply under 7,000 bytes; no step reply with its panels cut.
- **F** the tries, each alone before the install: `try-wrapper` ok (the same objects by three routes, the marker seen
  through the HUD and gone); `try-delegate` ok (Add, one call, Remove, no call, the game's form added, bound, removed,
  `IsBound` false, exactly one call of the step's function in all); `try-click`: Bind, Unbind and `IsBound` false
  afterwards (its Execute is C1, not judged here); `try-money` ok (9000, 8999, 9000 within the reply); `try-struct` ok
  (both structs made and read back, the slot set to its own numbers and read back the same); every try with
  `left-behind` empty and no refusal.
- **P** pages: every page of the brief and of the three hud readings arrived, the counts agree, nothing cut.
- **N** the reads: 16 gun cells placed; 15 with a gun id, all different; the five guns of the plan among the grids'
  cells (the four primary guns among the gun cells; `weapon_pistol_suppressed` among the four sidearm cells, which
  store3's brief read with ids, `sidearm-3` this gun, MEASURED store3 reply 6); the two body panels placed in a `UMG.HorizontalBox` at 0 and 1, the row holding 3
  (the step's panel already in it).
- **M** the menu: no screen before the tries; the step's `menu-open` false at the state before the opening; the
  toggle called and the buy menu on top; the brief read on top, freeform, practice, no quick-buy tab; `menu-open` true
  at every later state reading (11); none of the five row readings refused.
- **I** the pictures: the nine labels asked in order (panels, beta, omega, alpha, replace, after, panels-2, sidearm,
  after-2); at least nine picture files.
- **G** the guards: every series line of the command, no `!!!!!` alarm; the pictures folder the same before and
  after; the runner's "saved settings unchanged", no new files in the settings folders; `runtime/puck-textures` the
  same before and after.

R is "complete" only when no line is marked. A reply that threw, or a stage without a reply, marks its line; the
reader never prints a trial "as predicted" for a stage that threw or did not run.

The trials, each "as predicted" only when all of the following hold:

- **T1 install before the opening**: installed with the check text, `menu-open` false; the state: active, 0 openings,
  0 hooks, 0 cells swapped now, 20 cells with own handlers, 0 own purchase handlers, the opening hook in place, the
  third panel in the row (3 children), the first slot set like the second (not as before), `slot-before` the slot
  store3 measured before (`size [0,1]`, `h-align 0`, padding `[0,0,0,0]`, MEASURED store3 reply 9).
- **T2 the opening**: the state after the game's opening: `menu-open` true, 1 opening, 1 hook, 20 cells swapped now, 20
  of the step's bindings and 20 game bindings off recorded, 0 own purchase handlers, the third panel bound (`binding`
  "game" or "own-autorun"); panels alpha, beta, omega at 0, 1, 2, named `ALPHA`, `BETA`, `OMEGA` with ` (YOU)` on the
  body in control, each bar in its body's hue (within 0.01), alpha 1 on the selected and 0.35 on the others, each
  panel with a border bound; the two game panels' look read in this opening (`captured` true, a name read); the row
  read: body-1, body-2 and a third, each placed with a size above 0, side by side left to right, alike in size within
  0.5 units, the three slots alike.
- **T3 beta, T4 omega, T5 alpha**: as store3's T2-T4 (one purchase of the gun for that body at the table price,
  nothing given back, roles restored; it holds the gun alone in slot 1, its slot 2 and the other bodies as before; the
  money fell by exactly the price; the sale in the record). For beta: a press that bought and then "already-held", or
  a press that did not and then the word's purchase.
- **T6 replace**: as store3's T5 (charged 800, given back 1200 under the rule; +400).
- **T7 remove 1**: removed with the menu open, `game-bindings-back` true, `left-behind` empty, `not-readable` empty;
  the state: not active, row of 2, no own handler, no cell swapped, no panel display, no bound border, no hook, no
  third panel, `first-slot-as-before` true; money and guns as before the remove; the row read after: body-1 and body-2
  only, the first slot `size [0,1]`, `h-align 0`, padding `[0,0,0,0]` and the second `size [1,1]`, `h-align 3` (as
  store3's reading before any step, reply 9), the row's width as in the reading with three panels.
- **T8 install while open**: installed with the check text, `menu-open` true, 20 cells swapped now, 0 own purchase
  handlers, the third panel bound; names and bars as in T2; the row read: three alike side by side, the row's width
  the same as after remove 1.
- **T9 beta's sidearm**: beta selected; one purchase of `weapon_pistol_suppressed` for beta at 200, nothing given back
  (the pistol it replaces was not sold by the step), roles restored; beta's slot 2 holds it alone, its slot 1 and the
  other bodies as before; the money fell by exactly 200.
- **T10 remove 2**: as T7, and the reader's own comparison: the five rows read after remove 2 equal those read after
  remove 1 (places and sizes within 0.5 units, the same panels, slots and child counts).

**ANSWER: pass** only when R is complete and T1 to T10 are all as predicted. The reader exits 0 only then.

Reported by their own letters and NOT part of the answer:

- **Q1** the game's `Remove(cell, cell.handlePurchasePressed)` on an absent binding (try-delegate): "accepted" or the
  error. It is what the game's own `Destruct` of each cell runs when the owner closes the menu while the step is
  installed (117991): an error here would mean the owner's close of the menu meets an error at each cell; not judged
  because this session never closes the menu.
- **C1 click**: `try-click`'s Execute and the three click words (sent, events made, reached, selected before and
  after). "reached" only when all three reached and selected their body.
- **C2 press**: the two press words (sent, reached, the outcome of the step's handler). "reached" only when both did.

## What a pass would establish, and what not

It would establish, for this build in the practice range:

- every engine form version 2 uses works alone in the game (F);
- the step installed before the buy menu's first opening takes over the game's opening: the three panels, the swap of
  all 20 bindings by the forms the engine accepts, with no throw of the game's own construction;
- the store works in the open menu: one gun per body, the replacement and its refund, a sidearm by a press;
- `remove` leaves the row and its slots as the game had them (compared by numbers with store3's reading before any
  step) and puts the game's bindings back with the menu open; a second install on the open menu and its removal leave
  the row exactly as the first removal did.

It would NOT establish:

- a real mouse click (C1 and C2 are script calls through the bound delegates; a real click goes through the engine's
  hit test);
- the owner's close of the menu with the step installed and a reopening (offline only: sections E of the test; the
  close runs `SaveIfDirty`, and Q1 only says whether the game's `Destruct` form is accepted on an absent binding);
- leaving and re-entering the range, a match, the sponsor menu, a tab switch to the sidearm grid;
- how the panels look (the nine pictures are for a person);
- that the bought guns are usable or kept over a round;
- that the game's binding put back by `remove` reaches the game's pair flow: the session never presses a cell after
  `remove` (a press would buy by the game's pair flow). The put-back is judged by the step's calls, which raised no
  error, and by `try-delegate`'s measurement of the same form;
- anything about the owner's live session.

## Possible false failures (named before the run)

- **T1, `slot-before`:** predicted from store3's reading (reply 9). If the menu's first slot is not yet laid out
  before the first opening, its numbers could read otherwise (they are properties, not layout: INFERRED unlikely).
- **T2, the hook:** if the menu's `Construct` reaches the panel through a script object other than the one the step
  set the hook on (`try-wrapper` tests the premise by other routes, not the menu's own `this`), `hooks` stays 0: the
  step then swaps nothing and the game's own binding stays (offline N1-N3); T2 reads "differently" and T3-T5 buy by
  the word only (the press of beta does not reach the step: C2 "not reached").
- **T2, the look:** if the game's autorun writes a panel's look after the step's paint in the same opening, the names
  could read the game's. The state is read 5 stages after the opening.
- **T3-T6, the price and the money:** as store3 (a tweak value could set another price; the money read one stage after
  each buy). `try-money` measures whether the money shows within the reply.
- **T7, T10, the row sizes:** the layout may still be the last frame's at the reading two stages after a remove (2 s).
- **F, try-delegate:** if the first cell had been constructed before (its `PlayerState` set), the try refuses (F
  marked) and nothing is bound or removed.
- **G:** a `%time%` before 10 o'clock starts with a space (the reader allows it). **I:** a covered window may give
  fewer pictures.

## Rehearsal of the reader (offline, folders in a scratch folder)

The reader was run against a good stand-in folder and ten wrong ones built in a scratch folder (not in the repository):
store3's own result files under the tag where the stages are the same (the launcher's words, the setup result, the
facts reply, the menu probe's state, open-buy and brief pages with the row of 3, the hud pages, the series file with
version 2's blob), the transcript written from the plan, the row readings made from store3's reading before any step
(reply 9) and, for the three panels, the same with a third child alike, the step's replies from the real step run in
the offline test's stand-in along the plan (the largest 2,724 characters, none cut), the picture replies written from
the plan and nine one-byte files in place of the pictures. Results (MEASURED, the reader's ANSWER and exit code): good:
pass, 0; the reply of `buy-omega` missing: S, 1 (T4 "not measured"); the install reply with an error field: S, 1 (T1
"failed"); `try-delegate` leaving the game's handler bound: F, 1; the session stopping after stage 40: S, 1 (only
T1-T5, whose stages ran, as predicted); the hook not seen at the opening: T2, 1; the first slot still Fill after the
first remove (store3's fault): T7, 1; the remove saying something left behind: T7, 1; the menu not on top at one
state: M, 1; a series alarm about the step's blob after the session: G, 1; the sidearm press not reaching the step
(the word then buying): pass with C2 "not reached (1 of 2)", 0.
