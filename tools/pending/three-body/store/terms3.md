# Three bodies, the store: the session `store3`, the buy menu's first test (terms, written before any run)

Nothing here has run. The command `run-store3.cmd` (made by `make_store3_cmd.py` from `run-store2.cmd`) is started only
on the owner's go-ahead; one go-ahead covers this one launch. The tag `store3` was unused when this was written (no file
of `logs/` names it). **No dry run was made**: test sessions were running on this machine while this was built, and a
dry run's stand-in would have been taken for a game by them. The command's guards are the guards of `run-store2.cmd`,
which ran on 2026-12-12 at 09:29 and passed (MEASURED: `logs/store2-readings.txt`, ANSWER pass), plus three new guards
(below); the generator's `--check` and the session patch's `git apply --check` were run.

Every statement is labelled READ (file and line), MEASURED (result file or test) or INFERRED (from what). Line numbers
without a file are lines of `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.

## What is tested and why

The owner chose the store's design "Pick body, any gun" and its layout: three body panels across the top of the game's
own buy menu, in the bodies' colours; click a body, then click any gun of the game's grid; that body gets the gun
(2026-12-11, the owner's words in the record). The step `mod/candidate/three-body-store.js` (version 1, check text
`"check":"three-body-store:1:installed"`) builds this inside the game's freeform buy menu by the game's own widget
routines. Its offline test is `tools/test-three-body-store.cjs` (MEASURED: `109 passed, 0 failed; 37 of 37 faults
caught`). This session is the step's first run in the game.

The step is **not in the launcher** and not in any start. It is sent as script stages, the way the store probes are sent
(the runner takes a script stage under `mod/candidate`, READ: `tools/run-hands-off-session.ps1` 337).

### What the step changes, in memory only

- The row of the two body panels gets a third panel of their class; the first panel's slot is set like the second's.
- Each panel shows its body: the name, the gun in the body's primary slot, the bar in the body's colour (the selected one
  at full colour, the others dimmed to alpha 0.35).
- Every one of the 20 gun cells gets its own press handler on the instance; the cell's button binding is swapped to it
  (the menu is open at install). A press gives the gun to the selected body by our buying step's factory and takes the
  gun's price by the game's own `ps.addMoney` (READ: 43464, the game's purchase calls `addMoney(itemCost * -1)`).
- `remove` puts all of this back. The guns bought and the money stay.

The money and the bodies' guns change in the game's memory. Nothing is written to a file by the step. The step never
closes the buy menu and adds no save call.

### What the owner's own closing of the buy menu does (the game's behaviour in every start, unchanged by the step)

The buy menu's `OnExit` calls `playerController.GetSaveGame().SaveIfDirty()` (READ: 117136-117147, line 117145). So when
the owner closes the buy menu, the game saves its save game if it is marked dirty. This is the game's own behaviour in
every start today, with or without the step. This session never closes the buy menu: the runner stops the client.

### The refund rule built (one constant: `REFUND_ON_REPLACE = true` in the step)

The game's rule (READ: 43436-43449): a purchase of a different item of the same type first refunds the earlier valid
transaction of that type (`OnHandleRefundInternal`, 43447), then checks the cost against the spendable money (43452),
then takes the cost (43464). The step does the same per body and slot: replacing a gun that the step sold to that body,
while the body still holds that very gun, gives back what was paid for it, once. Guns not sold by the step (the starting
pistol, guns of the game's pair purchase) give nothing back. The owner has not decided this rule; it is one constant.

### The prices (READ: 43364-43392)

The freeform table `FREEFORM_WEAPON_PRICES` (43364-43385) is used by `getWeaponPrice` when the BuyMenuV3 flag is on
(43388-43390), and a tweak value can override it (43391). store2's pair of `weapon_sniper_semiauto` and
`weapon_shotgun_heavy` cost 1200 = 700 + 500, the table's freeform prices (MEASURED: `logs/store2-readings.txt`, T2).
The guns of this session, all cells of the primary grid as store2 read it (MEASURED: `logs/store2-readings.txt`, cells
5, 13, 15 and 10):

| body | gun | price |
|---|---|---|
| beta | `weapon_smg_tactical` | 500 |
| omega | `weapon_sniper_semiauto` | 700 |
| alpha | `weapon_ar_standard` | 1200 |
| alpha, replaced | `weapon_ar_burst` | 800 (1200 given back) |

The money was 9000 at store2's start (MEASURED). Predicted (INFERRED from the table and the rule): 9000, 8500, 7800,
6600, then 7000 after the replacement.

## What is run

- **Route.** store2's route: the staged test build v81, the launcher's in-game setup with the travel word, the
  three-body start's own 44 setup steps, step 39 the candidate key step version 3 with its check text (READ:
  `tools/start-merged.ps1` line 70; git blob e3e344d). One range entry; no gate, no leave, no re-entry.
- **The session patch.** `session3.patch` is store2's `session2.patch` byte for byte (stage 3's `session-runner.patch`:
  the runner only). Applied for this session only and taken out afterwards; the runner, the launcher and the readiness
  step are proven by their hashes.
- **The guards.** Every guard of `run-store2.cmd` is kept (a second start and a running game refused; the required
  files; no copy of a setup step under `mod\candidate`; the colours, paint, small and candidate key steps in the live
  launcher and no version 1; the launcher's git blob e3e344d before and after; the ready folder; the settings backup and
  its byte-for-byte check; `mod\candidate` and `runtime\puck-textures` listed before and after; the root file; the
  setup watch; the copies of the readiness reply, the setup result and the bridge log). Added:
  - the live launcher must not name the store step (`three-body-store`); else nothing starts;
  - the store step must be git blob `9ed10fe40d9b864c519d1148d1548921cbeadd04` (by `git hash-object` with
    `core.autocrlf=false`), before the session (else nothing starts) and after it (said);
  - the store step and `tools/read-store3.py` among the required files.

### The plan (48 stages, 45 script stages; `tools/read-store3.py` PLAN, which the generator writes into the command)

| # | stage | reply |
|---|---|---|
| 1 | `threebody` (status) | |
| 2 | `three-body-facts.js:read:2` | 1 |
| 3 | `idle` (5 s) | |
| 4 | `store-menu-2.js:state` | 2 |
| 5 | `store-menu-2.js:open-buy:2` (the key's own routine `hud.TogglePurchaseMenu()`) | 3 |
| 6-10 | `store-menu-2.js:buy-brief-1` to `-5` | 4-8 |
| 11 | `store-menu-2.js:place-read` (the row before) | 9 |
| 12 | picture `shot-buy` | 10 |
| 13 | **step** `install:2` | 11 |
| 14 | step `state` | 12 |
| 15 | `store-menu-2.js:place-read` (the row with the step) | 13 |
| 16 | picture `shot-panels` | 14 |
| 17-24 | beta: step `click-beta`, `select-beta`, `press-weapon_smg_tactical:2`, `buy-weapon_smg_tactical:2`, `state`; `store-facts.js:hud-1`, `hud-2`; picture `shot-beta` | 15-22 |
| 25-31 | omega: step `click-omega`, `select-omega`, `buy-weapon_sniper_semiauto:2`, `state`; `hud-1`, `hud-2`; picture `shot-omega` | 23-29 |
| 32-38 | alpha: step `click-alpha`, `select-alpha`, `buy-weapon_ar_standard:2`, `state`; `hud-1`, `hud-2`; picture `shot-alpha` | 30-36 |
| 39-42 | the replacement: step `select-alpha`, `buy-weapon_ar_burst:2`, `state`; picture `shot-replace` | 37-40 |
| 43-46 | step `remove:2`, `state`; `store-menu-2.js:place-read` (the row after); picture `shot-after` | 41-44 |
| 47 | `screen-shot.js:state` (the labels asked) | 45 |
| 48 | `threebody` (status) | |

- **The order of the bodies.** Beta, omega, then alpha: at install the body in control (alpha) is selected, so every
  click word goes to a body that is not selected and its effect can be seen.
- **Length.** The runner's own waits add up to 30 s. store2's 24 script stages took about 1.5 minutes of the runner
  (MEASURED: `logs/series-store2.txt`, 09:29:38 to 09:31:08 for the runner). With 45 script stages store3 is expected to
  take about 3 minutes for the runner and 4 to 5 minutes for the whole series (INFERRED from store2's times).

### How a click on a panel and a press on a cell are sent (no real mouse event is made)

- **select-`<body>`**: the same code as a click on the panel (the step's `select`).
- **click-`<body>`**: the panel's own click routine called by script. The step bound a function on the panel's drawn
  borders by `OnMouseButtonDownEvent.Bind` (the game's way to take a click on a border, 85106, 115099, 190245). The word
  calls that delegate's `Execute`, as the game's script calls a bound delegate (37925, 124168), with a geometry and a
  pointer event made by their constructors if the engine has them. Whether this reaches the bound function is an open
  question (C1). The `select-<body>` word right after it makes sure the body is selected either way.
- **press-`<gun id>`**: a press sent through the cell's button the way the game's script sends a press to a button: the
  button's delegate broadcast (the game calls `<button>.OnClicked.Broadcast()` at 107921, 109232 and 110507; here
  `PurchaseButton.OnPressed.Broadcast()`). It reaches whatever is bound to the cell's button. Whether the step's handler
  is reached is an open question (C2). The `buy-<gun id>` word right after it does nothing when the press bought the gun
  ("already-held") and buys it when the press did not.
- **buy-`<gun id>`**: the same code as a press on the cell (the step's `press`).

The words `press-` and `click-` were added to the step for this session (S2), with section L of the offline test and
four planted faults.

## Pass terms (judged by the letter by `tools/read-store3.py`)

Each reading is one line. A line marked `!!` carries its group's letter:

- **E** the setup: outcome A; one range entry of 44 steps; every step's last result ok; steps 39 to 43 as in store2,
  step 39 with the check text; the paint sentence; the store step not among the setup's steps.
- **S** the stage list: the starting line's list and every stage line equal PLAN; every reply at the number of its stage
  with its probe or step and its word (the step's replies: `step` three-body-store, version 1); no reply missing, none
  with an error field; every store reply under 7,000 bytes; no step reply with its panels cut.
- **P** pages: every page of the brief and of the three hud readings arrived, the counts agree, nothing cut.
- **N** the reads: 16 gun cells placed; 15 with a gun id, all different; the four guns of the plan among them; the two
  body panels placed in a `UMG.HorizontalBox` at 0 and 1 of 2; the row before the step read with body-1 and body-2.
- **M** the menu: no screen before open-buy; the toggle called and the buy menu on top; the brief read on top,
  freeform, practice, no quick-buy tab; the step's `menu-open` true at all six state readings; none of the three row
  readings refused (they refuse unless the buy menu is the screen in the layer).
- **I** the pictures: the seven labels asked in order (buy, panels, beta, omega, alpha, replace, after); at least seven
  picture files.
- **G** the guards: every series line of the command (store2's, and the two new ones about the store step before and
  its blob after), no `!!!!!` alarm; the pictures folder count the same before and after; the runner's "saved settings
  unchanged" and no new files in the settings folders; `runtime/puck-textures` listed the same before and after.

R is "complete" only when no line is marked.

The trials, each "as predicted" only when all of the following hold:

- **T1 panels**:
  - install: installed, the check text, the menu open, the third panel bound (`binding` "game" or "own-autorun");
  - the state after: active; the selected body is the one in control; panels alpha, beta, omega at row indexes 0, 1, 2;
    names `ALPHA`, `BETA`, `OMEGA` with ` (YOU)` on the body in control; the three slot sizes the same; each bar in its
    body's hue (within 0.01; `mod/three-body-colours.js` 64), alpha 1 on the selected panel and 0.35 on the others;
    every panel with at least one border bound for a click; 20 cells replaced, 20 bindings swapped, 3 panel displays,
    the third panel in the row, the first slot set; the row holds 3;
  - the row read during: body-1, body-2 and a third child, each placed with a size above 0, side by side from left to
    right, the three sizes the same within 0.5 units, the three slots the same (padding, size, alignment), the row's own
    width as before.
- **T2 beta, T3 omega, T4 alpha**, each:
  - the select word answered "selected" for that body and the state says it is selected;
  - exactly one purchase among the body's press and buy words (for beta: a press that bought, then "already-held"; or a
    press that did not, then the word's purchase), for that body and that gun, at the table price, charged the price,
    nothing given back, roles restored;
  - in the state after: the body holds that gun alone in slot 1 (ids that are texts); its slot 2 as before; the other
    two bodies' slots as before; the money fell by exactly the price; the sale is in the step's record.
- **T5 replace**: the rule read; alpha selected; one purchase of `weapon_ar_burst` for alpha, charged 800, given back
  1200 when the rule is true (0 when false); alpha holds `weapon_ar_burst` alone in slot 1; the others as before; the
  money changed by exactly 1200 - 800 = +400 (or -800); one refund counted (or none).
- **T6 remove**: removed with the menu open and nothing left behind; the state after: not active, the row holds 2, no
  cell, panel display, bound border or swapped binding of the step, no third panel; money and guns as before the
  remove; the reader's own comparison of the row read before the install and after the remove: the same five rows
  (the row, the two panels, the grid, the main area) with the same places and sizes within 0.5 units, the same panels
  at 0 and 1, the same slots and child counts.

**ANSWER: pass** only when R is complete and T1 to T6 are all as predicted. The reader exits 0 only then. The command
says the reader's exit code in the series file.

The two open questions are reported by their own letters and are NOT part of the answer:

- **C1 click**: for each of the three click words: sent (true or the error), the geometry and event made, the step's
  click function reached, the selection before and after. "reached" only when all three reached and selected their body.
- **C2 press**: sent, reached, the number of presses, the outcome of the step's handler. "reached" when the broadcast was
  sent and the step's handler ran.

## What a pass would establish, and what not

It would establish, for this build in the practice range with the buy menu open:

- three body panels of the game's class stand side by side in the menu's row, sized alike, each naming its body in its
  colour, and come out again leaving the row as it was;
- one gun per body, a different one each, bought through the step for the selected body only, at the game's table
  price, by the game's own money routine; a replacement given back by the rule built;
- the step's words for selecting and buying work; the step can be removed with nothing of it left in place.

It would NOT establish:

- that a real mouse click on a panel or a cell reaches the step. C1 and C2 tell whether a script's call through the
  bound delegates reaches it; a real click goes through the engine's hit test (the panels set from visibility 3 to 4,
  the borders to 0, anything on top). If C2 says "not reached" while the press was sent, the press went to something
  other than the step's handler: then the owner's own clicks would not buy through the step, and the store is not ready
  for the owner even on a pass;
- how the panels look (a person looks at the pictures: store2's picture showed the second panel squeezed to 230 px
  beside a third; with three slots of Fill 1 each panel gets about a third of the row, 865 units, INFERRED from
  store2's row width of 2596 units);
- that the bought guns are usable, visible in the bodies' hands, kept over a round, or shown by the game's HUD
  (the hud pages are listed for a person, not judged);
- the sidearm tab (no tab word is sent: the tab words are guarded by the probe and not needed here);
- the sponsor menu, or a store for a match;
- what happens when the owner closes and reopens the menu, or leaves and re-enters the range (the step installs again
  on a new menu instance offline; not run here);
- anything about the owner's live session.

## Possible false failures (named before the run)

- **T2 to T5, the price:** a tweak value (`GET_TWEAK_VALUE('SHOP_<id>')`, 43391) could set a price other than the
  table's. Then the trial reads "differently" with the price named, though the step charged the game's own price.
  store2's pair matched the table (MEASURED).
- **T2 to T5, the money:** the money read by the state one stage after each buy (2 s later). If `addMoney` (a gameplay
  effect, READ: 8556-8562) showed later than that, the state could read the old money. store2's pair purchase showed its
  money within its own reply (MEASURED: T2 money [9000, 7800]).
- **T2, the press:** if the press reached the game's own handler as well as the step's, the game's pair flow could
  change the selection of the game's own buy store (READ: 182228-182238); one press makes no purchase by itself there
  (it needs a generalist and a specialist, 182282-182290). The judged trial reads the money and all three bodies.
- **T1, the row sizes:** the row's layout could still be the last frame's at the reading right after the state. The
  install waits 2 s, and the row reading is two stages later. If the sizes are not yet the same, T1 reads "differently"
  with the sizes listed.
- **T1, the binding:** if the game's `SetPlayerState` on the third panel asserts, the step uses its own autorun and says
  "own-autorun": allowed. "none" fails T1.
- **T6:** the first panel's slot is set back by its slot's own setters; if the row's layout is still the last frame's at
  the row reading after the remove (two stages after, 2 s wait), the sizes could differ; then T6 reads "differently".
- **G:** a `%time%` before 10 o'clock starts with a space. The reader's patterns allow it.
- **I:** the engine may write fewer pictures than asked if the window was covered. The pictures folder before and after
  is counted.

## Rehearsal of the reader (offline, stand-in folders)

The reader was run against a good stand-in folder and twelve wrong ones built in a scratch folder: store2's own result
files under the tag where the stages are the same (the facts reply, the launcher's words, the setup result, the menu
probe's state, open-buy and brief pages, the hud pages), the transcript and series file written from the plan and the
command's sentences, the row readings made from store2's place trial, and the step's replies from the real step run in
the offline test's stand-in at the table's prices. Results (MEASURED, the reader's ANSWER and exit code): good: pass, 0;
beta charged twice: T2, 1; no refund: T5, 1; the third panel left in the row: T6, 1; another body changed: T3, 1; a
panel misnamed: T1, 1; the step changed (series alarm): G, 1; a reply missing: S, 1; the press reaching only the game's
handler: pass with C2 "not reached", 0; the click not callable: pass with C1 "not reached", 0; the menu not on top at
one state: M, 1; a price not the table's: T3, 1; the three panels not alike in size: T1, 1.
