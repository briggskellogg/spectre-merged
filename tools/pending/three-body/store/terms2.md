# Three bodies, the store: the probe's second short session `store2` (terms, written before any run)

Nothing here has run. The command `run-store2.cmd` (made by `make_store2_cmd.py` from `run-store1.cmd`) is started only on
the owner's go-ahead; one go-ahead covers this one launch. The tag `store2` was unused when this was written
(`logs/hands-off-store2.txt` was not there).

Every statement is labelled READ (file and line), MEASURED (result file or test) or INFERRED (from what).

## Why a second session

store1 (2026-12-11 18:00, `logs/store1-readings.txt`) answered "incomplete" and refused its give trial. Both had one cause:

- The game's gun ids are text, such as `"weapon_shotgun_heavy"` (MEASURED: `logs/feel-store1-script-81-store-menu-buy-brief-1.json`,
  rows gun-1 to gun-16; `feel-store1-script-115-store-menu-trial-pair.json`, its `before.bodies[*].slot-2`).
- store1's reader counted a gun cell only when its id was a number (READ: `tools/read-store1.py` 161-162 `num()`, used at 371),
  so it counted 0 of 16 (MEASURED: `logs/store1-readings.txt`, "gun buttons with an id and a place | 0 (wanted 16)").
  Its rule also wanted 16 ids, while the grid has 15 guns and one empty cell (MEASURED: brief rows, gun-9 has no id, its name
  "Weapon Name", can-purchase false).
- store1's probe took only number ids as held (READ: `mod/probe/store-menu.js` near 316, `heldIds`) and as candidates for the
  give (READ: the same file, 382, `typeof id==='number'`). No text id passed, so the give found no gun and refused
  (MEASURED: `feel-store1-script-98-store-menu-trial-give.json`, "no primary gun of the catalog that no body holds").
  The pair trial worked because it compares cache ids directly, with no number test (MEASURED: T3 as predicted in store1's readings).

store1's files stay as they are. store2 uses new files: `mod/probe/store-menu-2.js` (version 2), `tools/read-store2.py`,
`tools/test-store2-probes.cjs`, this file, `make_store2_cmd.py`, `run-store2.cmd` and `session2.patch`.
`mod/probe/store-facts.js` is unchanged. Only its hud pages are used here, and they read only, also under text ids
(MEASURED: `node tools/test-store2-probes.cjs`, section 8).

## What is run

- **Route.** The route is store1's (stage 2's): the staged test build v81, the launcher's in-game setup with the travel word,
  and the three-body start's own 44 setup steps. These include step 39, the candidate key step version 3 with the check text
  `three-body-puck-key:3:cancel:installed`, and steps 41 and 42, the paint root and the paint step
  (READ: `tools/start-merged.ps1` line 70 and the lines after it; git blob e3e344d).
- **One range entry.** There is no gate, no leave and no re-entry.
- **The session patch.** `session2.patch` is store1's `session.patch` byte for byte, which is stage 3's `session-runner.patch`
  (the runner only: `-ThreeBodies` and the `threebody` stage). The command applies it for this session only and takes it out
  afterwards. The runner, the launcher and the readiness step are proven by their hashes.
- **The buy menu is never closed.** Its OnExit calls the save game's `SaveIfDirty` (READ: the shipping bundle, 117136-117146),
  which can write the owner's saved settings. The word `close-buy` is refused by the probe itself (MEASURED: the test, section 3).
  The session ends inside the range: the runner stops the client.
- **The launcher state the command was made for.** Before the session it must hold:
  - git blob e3e344d (full id `e3e344d3b29282ab9a5f26bb07178b57ba9cfe30`, checked by `git hash-object` with `core.autocrlf=false`);
  - the paint step and the small step;
  - the colours step;
  - the candidate key step with its check text;
  - no line for version 1 of the key step (`@('mod/three-body-puck-key.js',`).

  In any other state the command starts nothing. After the session it says again whether the launcher names the paint step,
  the small step and the candidate key step, and whether it is still the same blob. All of store1's other guards are kept:
  - a second start, or a running game, is refused;
  - the required files must be present;
  - no copy of either setup step may be under `mod\candidate`;
  - the ready folder;
  - the settings backup and its byte-for-byte check;
  - `mod\candidate` and `runtime\puck-textures` listed before and after;
  - the root file;
  - the setup watch;
  - copies of the readiness reply, the setup result and the bridge log.

### The plan (27 stages; `tools/read-store2.py` PLAN, which the generator writes into the command and checks)

| # | stage | reply number |
|---|---|---|
| 1 | `threebody` (status) | |
| 2 | `three-body-facts.js:read:2` | 1 |
| 3 | `idle` (5 s) | |
| 4 | `store-menu-2.js:state` | 2 |
| 5 | `store-menu-2.js:open-buy:2` (the key's own routine `hud.TogglePurchaseMenu()`) | 3 |
| 6-10 | `store-menu-2.js:buy-brief-1` to `-5` (store1 needed 3 pages; MEASURED) | 4-8 |
| 11 | picture `shot-buy` | 9 |
| 12 | **T1** `store-menu-2.js:trial-give:2` | 10 |
| 13-14 | `store-facts.js:hud-1`, `hud-2` | 11-12 |
| 15 | picture `shot-give` | 13 |
| 16 | **T2** `store-menu-2.js:trial-pair:2` | 14 |
| 17-18 | `store-facts.js:hud-1`, `hud-2` | 15-16 |
| 19 | picture `shot-pair` | 17 |
| 20 | **T3** `store-menu-2.js:place-add:2` | 18 |
| 21 | `store-menu-2.js:place-read` | 19 |
| 22 | picture `shot-place` (the third panel in the row) | 20 |
| 23 | `store-menu-2.js:place-remove:2` | 21 |
| 24 | `store-menu-2.js:place-check` | 22 |
| 25 | picture `shot-after` (the row as before) | 23 |
| 26 | `screen-shot.js:state` (the labels asked) | 24 |
| 27 | `threebody` (status) | |

- **Length.** The runner's own waits add up to 22 s. store1's 132 script stages took 2 min 27 s from the first stage to the
  last, and its whole runner took 3 min 27 s (MEASURED: `logs/hands-off-store1.txt`, 17:59:33 to 18:03:00). With 24 script
  stages, store2 is expected to take about 2.5 min for the runner and about 3 to 4 min for the whole series (INFERRED from
  store1's times).
- **No make trial.** The place trial makes a panel the same way and goes further. store1's make trial already answered as
  predicted (MEASURED: `logs/store1-readings.txt`, T1).

### What the words do (READ: `mod/probe/store-menu-2.js`; MEASURED offline: `node tools/test-store2-probes.cjs`)

- **trial-give.**
  - The target is the body that is not in control and not among the first two valid avatars (omega, valid index 2; MEASURED
    in store1).
  - The gun is the first gun, in the catalog's order, of the first primary item whose weapon class's default object gives a
    text id that no body holds and that is a weapon by `ASpectreWeapon.Cast`. This is the same test our buying step's
    factory makes (READ: `mod/restore-local-buying.js` 20).
  - The gun is given through our buying step's own factory and `TryReplaceItemAtSlotIndex` (the same file, 28), with the
    roles turned for that call and restored after it.
  - The reply names every item passed over and why, and the ids held.
  - The change from version 1: a gun id may be a non-empty text that is not an error text, as well as a number. The same
    rule applies to what the bodies hold and to `IsWeaponOwned`.
- **trial-pair.** As in store1: the cheapest pair of the cache that no body holds, bought by the game's own purchase request.
  The pair can no longer contain the gun given in T1, because that gun is now held.
- **place-add.** This word makes the third panel and adds it to the row, using only routines the game's own script uses:
  1. It makes one panel of the class of `PlayerStatusBody1` (`Freeform_BuyMenuPlayerStatusItem_C`; MEASURED in store1) by
     `new <class>(menu)` (READ: bundle 118325).
  2. It adds the panel to the row that holds the two panels by `AddChildToHorizontalBox` (READ: bundle 118327, 146109).
  3. It gives the new slot the second panel's padding (`SetPadding`, bundle 118328), size (`SetSize`, 146116) and horizontal
     alignment (`SetHorizontalAlignment`, 146112).

  It does NOT call `SetPlayerState`, because that starts an autorun on the panel (READ: bundle 121388 onwards). The panel
  therefore shows its designer defaults and no body. It refuses when:
  - the buy menu is not on top or is not the freeform menu;
  - the two panels do not share one parent;
  - that parent is not a `UMG.HorizontalBox`;
  - the parent does not have exactly the two panels at 0 and 1;
  - a panel of an earlier place-add is still out.

  It reads the row before the change (each child's place, size and slot; the primary grid and the main area).
- **place-read.** Reads the same rows with the third panel in, and the viewport.
- **place-remove.** Removes the panel by `RemoveChild` (READ: bundle 60624, 91925, 124567). It refuses unless the panel of
  place-add is a child of the row. It lets the panel go only when the panel is out of the row.
- **place-check.** Reads the row again and compares it with the reading from before place-add: the same children, places
  and sizes within 0.5 units, the same slots, and 2 children.

## Pass terms (judged by the letter by `tools/read-store2.py`)

Each reading is one line. A line marked `!!` carries its group's letter:

- **E** the setup:
  - outcome A;
  - one range entry of 44 steps;
  - every step's last result ok;
  - steps 39 to 43 as above, step 39 with the check text;
  - the paint sentence.
- **S** the stage list:
  - the starting line's list and every stage line equal PLAN;
  - every reply is at the number of its stage, with its probe and its word;
  - no reply is missing and none has an error field;
  - every store reply is under 7,000 bytes.
- **P** pages: every page of one reading arrived, the counts agree and nothing was cut.
- **N** the reads, the fixed rule:
  - 16 gun cells with a place and a size;
  - 15 of them with a gun id (a non-empty text that is not an error text), all different;
  - exactly one placed cell without a gun id;
  - the two body panels placed, their row a `UMG.HorizontalBox`, at indexes 0 and 1, of 2 children.
- **M** the menu:
  - no screen before open-buy;
  - the toggle called;
  - the buy menu on top after it, or at the brief reading;
  - the brief read with the buy menu on top, freeform, in practice, with no quick-buy tab.
- **I** the pictures: the five labels asked in order, and at least five picture files.
- **G** the guards:
  - every series line listed above, and no `!!!!!` alarm;
  - the pictures folder count the same before and after;
  - the runner's "saved settings unchanged", and no new files in the settings folders;
  - `runtime/puck-textures` listed the same before and after.

R is "complete" only when no line is marked.

The trials, each "as predicted" only when all of the following hold:

- **T1 give:**
  - the reply is not refused and has no give error;
  - the target is omega, not in control before;
  - the chosen gun id is a text, held by no body before (slot 1 or 2), and it is in omega's slot 1 after;
  - alpha's and beta's slot 1 are unchanged;
  - the money was read and is unchanged;
  - the roles are restored.
- **T2 pair:**
  - not refused, no purchase error;
  - the money falls by exactly the pair's cost;
  - both guns of the pair are text ids held in slot 1 by alpha and beta;
  - the pair does not hold the gun given in T1;
  - omega's slot 1 is unchanged and still holds the given gun;
  - one more valid transaction;
  - no new error from our buying step.
- **T3 place:**
  - place-add: no add error; after it, 3 children, the panel at 2, the two panels at 0 and 1; padding, size and alignment set;
  - place-read: the panel is out, and the children are body-1, body-2 and the placed panel in that order, each with a place
    and a size above 0;
  - place-remove: `RemoveChild` answered true or nothing; after it, 2 children, the panel without a parent, the two panels
    at 0 and 1; the panel let go;
  - place-check: as before is true, 2 children, every compared row the same;
  - the reader's own comparison (not the probe's word): place-add's five rows of before (the row, the two panels, the grid,
    the main area) and place-check's rows are the same rows, with the same places and sizes within 0.5 units, the same
    panels at 0 and 1, the same slots and the same child count;
  - the third panel's slot as place-read reads it has the second panel's padding, size and horizontal alignment.

**ANSWER: pass** only when R is complete and T1, T2 and T3 are all as predicted. The reader exits 0 only then. The command
says the reader's exit code in the series file.

## What a pass would establish, and what not

It would establish, for this build in the practice range:

- the buy menu's grid as it is: 15 guns with text ids and one empty cell;
- a gun can be given to the third body (omega) by our buying step's own factory while the menu is open, with nothing else
  changed;
- the game's own purchase still arms the first two bodies after that, and omega keeps its gun;
- a third body panel of the game's class can stand in the row of the two;
- that panel can be read, pictured and taken out again, leaving the row as it was.

It would NOT establish:

- that a third panel shows omega: `SetPlayerState` is not called, so it shows the class's defaults;
- that the third panel stays laid out well when the menu is reopened or the round changes;
- that clicking it does anything (no click is sent);
- that the given gun is usable, visible in omega's hand, kept over a round or paid for (it is given without money);
- anything about the sponsor menu (not opened in store2) or about a store for a match;
- anything about the owner's live session.

The pictures are counted by the reader. A person looks at them.

## Possible false failures (named before the run)

- **N:** the brief page could be read while the grid is still filling, giving a cell without a place. store1's first reading,
  one stage after open-buy, already had places and sizes for the panels and the cells (MEASURED:
  `feel-store1-script-51-store-menu-buy-parts-1.json`).
- **T1:** if the catalog's first primary items all hold guns a body already holds, the give passes over more items. It
  refuses only when none is left (the reply names every item passed over).
- **T2:** if the cheapest pair is not affordable after T1 (T1 costs nothing), the purchase refuses. In store1 the money was
  9000 and fell to 7800 at the pair (MEASURED: `logs/store1-readings.txt`, A9).
- **T3:**
  - the row could size the third panel to 0 at the first read after the add, if layout has not run. place-add waits 2 s
    and place-read is a stage later (INFERRED: the cached geometry is the last paint's);
  - `RemoveChild` may answer nothing through the binding: allowed, and the row after it is what is judged.
- **G:** a `%time%` before 10 o'clock starts with a space. The reader's patterns allow it.
- **E:** the stage 6 reader's outcome uses the same rules as for store1, which answered A.
- **I:** the engine may write fewer pictures than asked if the window was covered. The pictures folder before and after is
  counted.
