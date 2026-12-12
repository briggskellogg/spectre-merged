# Session store1: what the game's store shows with three bodies (terms)

Written 2026-12-11, before any run. Nothing here has been launched. The study this session measures for is
`study-2026-12-11.md` here (read only). The owner's words it serves: a gun for each of the three bodies, any gun and
any sponsor, with the option of one sponsor locked across all three; "Can we replicate the UX elements? They seem
pretty basic."; "also send me pictures of the new store"; the chosen design "Pick body, any gun". This session builds
nothing of that: it reads what the game has, takes pictures of the two menus, and makes three small trials at its very
end.

## What is run

One unattended session, tag `store1`, started by `run-store1.cmd` here (made by `make_store1_cmd.py`), only on the
owner's go-ahead; one go-ahead covers one launch. Stage 10's route: the staged test build v81, the launcher's in-game
setup with the travel word, the paint step installed by the three-body start's own setup. ONE range entry; no
`leave`, no `reenter`.

- The session patch is stage 3's `session-runner.patch` alone (the runner's `-ThreeBodies` and its `threebody`
  stage), applied for this session only and taken out afterwards; the runner, the launcher and the readiness step are
  compared by their SHA-256 before the patch and after it is out (the command takes the hashes at run time; no hash is
  written into any file here).
- The live launcher must name the paint step and the small step ("kept": checked before and after the session). The
  generator stops in any other state.
- The launcher's key-step line is NOT checked: another stage may change it today. The command checks only that the
  launcher puts the colours step into the setup. The setup's step 39 (the key step) is listed by the reader, not judged;
  only its result (ok) counts with every other step.
- Two probes, both new: `mod/probe/store-facts.js` (reads only) and `mod/probe/store-menu.js` (menu words, parts
  readings, three trials). Offline test: `tools/test-store-probes.cjs`. Reader: `tools/read-store1.py`.

### The launcher states

| live launcher | session patch | the command's launcher guards |
|---|---|---|
| names the paint step and the small step (now) | stage 3's runner patch alone, 6,134 bytes | names them before (else nothing starts) and after; puts the colours step |
| anything else | - | the generator writes nothing |

## The plan (from `tools/read-store1.py` PLAN; the generator writes exactly this list)

Entry (alpha in control, measured as the read's own answer):

1. `threebody`; `three-body-facts.js:read:2` (the route's own first read); `idle`.
2. store-facts, every topic, every planned page: bodies 1-2, inventory 1-4, state 1-3, catalog 1-12, sponsor 1-4,
   hud 1-2 (26 stages; a page past a topic's last is an empty reply, not an error).
3. Picture `nomenu1`; store-menu `state`; `open-sponsor:3`; `sponsor-parts-1..4`; picture `sponsor`;
   `close-sponsor:2`; picture `nomenu2`; `idle`.
4. `gate` (walk and throw: the body the puck places comes into control); `idle`.
5. store-facts, the pages that can differ: bodies 1-2, inventory 1-4, state 1-3, hud 1-2.
6. `open-buy:2`; `buy-parts-1..20`; picture `buy-primary`; `tab-sidearm:1`; `buy-brief-1..6`; picture
   `buy-sidearm`; `tab-primary:1`; `buy-brief-1..6`; screen-shot `state` (the pictures asked so far).

Nothing below is part of the read answer:

7. `trial-make`; store-facts inventory 1-4, state 1-3, hud 1-2.
8. `trial-give:2`; the same pages; picture `give`; `buy-brief-1..6`.
9. `trial-pair:2`; the same pages; picture `pair`; `buy-brief-1..6`.
10. screen-shot `state`; `threebody`. The runner's end closes the client (no leave).

Numbers (the generator, 2026-12-11, after the independent check raised the planned pages of inventory to 4, of the buy
menu's parts to 20 and of its brief reading to 6): 138 stages, 132 of them script stages, 87 before the first trial; 7
pictures, 5 before the first trial; the command 30,812 bytes, 191 lines, the longest line 5,869 characters (under 8,000); the
runner's own waits 37 s. Estimated run time, INFERRED: the runner's time per script stage was MEASURED at about 0.7 s
in threebody9, so about 95 s of script stages, 37 s of waits, the gate (its own wait is up to 85 s; stage 10's took
well under that), and the start and the in-game setup (about two minutes in stage 10): about 5 minutes in all, then
the command's own checks and the reader (under a minute).

## Departures from the lead's plan, and why

- **The buy menu is never closed.** The buy menu's `OnExit` calls `playerController.GetSaveGame().SaveIfDirty()`
  (bundle 117136-117146). Closing it (its key's toggle clears the layer, 100967-100985) or putting another screen over
  it runs that save routine from the script. The rules forbid calling a routine that can save settings; so
  `close-buy` is not built (the word is always refused and calls nothing), the buy menu is opened ONCE, after the
  sponsor menu has been read and closed and after the gate, and it stays open through the trials. The session ends
  without `leave`: the runner's end stops the client with `Stop-Process` (tools/stop-client.ps1), so no script
  `OnExit` runs (INFERRED: a terminated process runs no script). The lead's entry-1 opening of the buy menu, its
  close, and the open-buy / close-buy pairs after each trial are therefore cut; after give and pair the open menu is
  pictured and read briefly instead.
- **The tabs never reach a save.** Opening the menu selects a tab (`Construct`, 116990-117005), and the tab words
  select one through the same routine (`menu.Tabs.SelectTab`). The tab handler calls `setQuickBuyTabActive(false)`,
  whose `saveRecommendedMode` would call the save-game setter `SetBuyMenuRecommendedMode`; it returns before that when
  `shouldDisplayQuickBuyTab()` is false, which it is when the HUD says practice (116859-116881). `open-buy` and the
  tab words refuse unless the HUD says practice and `shouldDisplayQuickBuyTab()` answers false.
- **The sponsor menu** is opened and closed by `hud.ToggleSponsorSelectionScreen()` (the F2 path, 95232-95234,
  101138-101150), not by a controller method as the task text said. No save routine was found on that path in the
  script (`JS_PracticeSponsorSelectMenu` 178061-, `JS_Screen` 167177-); what the engine does natively there is not
  known.
- **The buy-menu reading in the first body is cut** (it needs the menu closed before the gate). Both menus are read in
  the body that is in control when they are open: the sponsor menu with alpha, the buy menu with the body after the
  gate.
- **The sidearm and primary tab readings are the brief reading** (tabs, the grid switcher, the two body panels, the 16
  gun buttons, the 4 sidearm buttons, the money texts), the full parts once after `open-buy`.
- **Close-buy, leave**: not in the plan, by the reason above.

## The probes

`store-facts.js` words `<topic>-<page>`: page 1 reads the topic and keeps its rows as text; later pages come from that
reading (at most 120 s old, else read anew and marked `rebuilt`). Every read is guarded: a failure becomes the text
`ERROR: ...` in its own place. Replies stay under 7,000 bytes, ASCII (other characters escaped). It calls only getters
and query routines (its header lists them); no setter, no purchase, no menu. One kind-only line (`typeof`, never a
call) for five routines the study names.

`store-menu.js` words: `state`, `open-buy`, `close-buy` (always refused), `tab-sidearm`, `tab-primary`,
`open-sponsor`, `close-sponsor`, `buy-parts-N`, `buy-brief-N`, `sponsor-parts-N`, `trial-make`, `trial-give`,
`trial-pair`. Each menu word refuses unless the layer is in the state it expects and says what it found. A parts
row: path, class, the parent's class, the slot's class, visibility, and the geometry of the widget's last paint
(`GetCachedGeometry`): `a` the absolute top-left (`LocalToAbsolute`, used by the game), `s` the absolute size
(`GetAbsoluteSize`, not used by the game: guarded), `l` the local size (`GetLocalSize`, used by the game), `px` the
viewport pixel (`LocalToViewport`, not used by the game: guarded). It never clicks a gun, an item or a sponsor.

### The trials: their calls, line by line, and what they change in the game

T1 `trial-make` (refused without a buy menu instance on the HUD):
1. `menu.PlayerStatusBody1.GetClass()`, then `new <that class>(menu)`.
2. `menu.PrimaryWeaponGridWidget.WeaponButton1.GetClass()`, then `new <that class>(grid)`.
3. On each: `IsInViewport()`, `GetParent()`, the bound members read (present or not); `BodyDisplayType` on the panel.
4. Nothing added to any panel or the screen; the probe keeps no reference.
Changes: two widget objects exist until the engine collects them (INFERRED); nothing of the menu, the bodies or the
money.

T2 `trial-give` (refused unless our buying step is installed and active for this controller and the factory in
place is ours, not the game's original):
1. The target: the first body whose valid-avatar index is 2 or more and that is not in control (omega after the
   gate); else another body not in control.
2. The gun: the first primary-category gun of `gs.GetShopItemsForPlayer(ps)` whose id no body holds.
3. `Role = 3` on the controller and every pawn; `global.debug._ShopEconomy.GiveWeaponToPawn(pawn, class, null,
   null)` (our factory, mod/restore-local-buying.js 16-39: it checks the pawn, spawns the gun, puts it into the
   body's inventory with `TryReplaceItemAtSlotIndex`, applies the cosmetics and equips it); in `finally` the roles back.
4. No `OnRep_ShopTransactions`, no `OnInitialLoadoutStateUpdated.Broadcast` (our dispatch calls them after a
   purchase; this trial is not a purchase).
Changes: one gun actor spawned into omega's inventory and equipped; the gun it replaces goes to the shared inventory or
the game's cache; no money, no transaction.

T3 `trial-pair` (refused unless our buying step is active for this controller, the purchase request is the
controller's own property (ours), and the game's weapon-data cache holds entries):
1. From the cache: every primary generalist (index 0) with every primary specialist (index 1 or more) whose two guns
   no body holds and whose pair is not already a valid transaction; each priced by
   `GetRelativePurchaseDataForStoreItem(ps, gs.GetShopItemForPlayer(ps, tag, category, index))`; the cheapest.
2. `ps.TransactionIndex = -1`; `pc.ServerRequestPurchaseShopItemForSelf(generalist's shop item tag, its category,
   the specialist's split index)` (as `dispatchBuyCommand`, 182313-182322), which our buying step hands to the game's
   `HandleServerRequestPurchaseShopItem` (searched: no "save" in 80410-80470, nor in the economy's 43400-45220 but
   the loadout type named 'Save'; the deeper native calls are not known).
Changes: money falls; the first two valid avatars get the pair (a gun replaced goes to the shared inventory or the
game's cache); a shop transaction is added; an earlier different pair may be refunded.

Every trial reports the bodies' guns, the money, the valid transactions, the buy store's owned ids and our buying
step's counts before and after. The trials write nothing to disk.

### Routines not called, and why

- The buy menu's close (`TogglePurchaseMenu` while open, `ClearScreens`, or a screen over it): `OnExit` saves
  (above).
- `SetBuyMenuRecommendedMode`, `SetBuyMenuStatsView`, `SaveIfDirty`, any `SaveLoadout...`: save-game routines.
- Any click handler of a gun, an item, a sponsor tile; `weaponItemClicked`; `ServerSetSponsor` or any sponsor choice:
  the read session chooses nothing.
- `ServerRequestRefundForItemType`, `ServerRequestRefundOrBuyFromTeammates`: refunds are not part of the trials.
- `OnRep_ShopTransactions`, `OnInitialLoadoutStateUpdated.Broadcast` in T2: T2 is not a purchase.
- The study's own-property check on the player state (A, last item): it writes a property; the probes write nothing
  of the game's.
- `FindEquippableBySlotAndIndex` (A's list): not in the game's script; slot 16 is read in the inventory's order as
  `getPrimaryEquipment/Secondary/Tertiary` take it (8279-8290).
- `pc.Client_PrecacheSponsor`, `InitializeAvatarInventoryBySponsor`, `OnActiveAvatarChanged.Add`, `GetSpawnInventory`,
  `BP_GetPlayerSpawnInventory`: their kind only (typeof), never called.

## The criteria

R, the read answer, is "complete" only when no line of these letters is marked (the reader's order; R names the first):

- **E** the route's outcome A; the launcher's one loaded line with 44 steps and the paint sentence; the result file's
  44 steps all ok, steps 40-43 the colours step, the small step, the paint step, the readiness step.
- **S** the whole stage list as PLAN; the transcript's stage lines in order up to the first trial; every reply at its
  number (a store reply also by the word it echoes); no reply of the read answer missing (pages: under P) or carrying an error field; no store reply of the read answer at or over
  7,000 bytes (the later ones are listed).
- **M** no screen before the sponsor menu; open-sponsor puts it in the layer; its parts read with it and without the
  buy menu; close-sponsor leaves no screen; open-buy makes the buy menu the top screen (a toggle's effect is judged
  at its own reply or, when the engine makes it later, at the next reading that looks at the layer: the sponsor menu
  opens by `setScreenAsync`, 101134-101136 and 167490-167503, whose promise puts it into the layer only after the
  word's own run; open-sponsor at its reply or at the sponsor parts reading, close-sponsor at its reply or at the HUD
  reading after the gate, open-buy at its reply or at the parts reading); tab-sidearm gives grid 1,
  tab-primary grid 0; the parts and brief readings with the buy menu on top.
- **P** each reading of the read answer: page 1 says how many pages (at most the planned number), every one arrived,
  labelled, from the same reading, the rows all there; pages past the last empty; nothing cut.
- **N** the three bodies, each once, in the order getValidAvatarStates gives (that order is native and not known,
  study A F20: it is read and listed, not judged); a body in control at the entry and after the gate; each
  body's slots 1 and 2; the money; the catalog with guns; the sponsors; the HUD store's avatar rows and the buy menu's
  class; 16 gun buttons with an id and a place; both body panels with a place; every sponsor tile with a place.
- **I** the five pictures of the read answer asked in order; picture files of more than 0 bytes for every picture
  asked by the last picture list read (the end's, else the one before the first trial), at least five (the files carry
  no label: one file fewer than asked in all may be a picture of the read answer).
- **W** the gate result says the body swapped; another body in control after it.
- **G** the series file: made for the kept state; saved settings byte for byte as before; mod\candidate the same; the
  runner, the launcher and the readiness step byte for byte as before (the patch out); the colours step in the
  launcher; the paint step named before and after; the ready folder; the setup watch; no alarm; the engine's pictures
  folder the same count before and after; the runner's own "saved settings unchanged" and no new settings file; the
  runtime/puck-textures list the same.

The reader exits 0 only when R is complete. Each trial has its own line: predicted, measured, and "as predicted",
"differently (...)", "failed (...)" or "not measured (...)". The trials never change R.

Predictions: T1 both objects made, bodies, money and buying records unchanged. T2 omega gets the gun in slot 1, no
other body changes, no money, roles restored. T3 the money falls by the pair's cost, the first two valid avatars hold
the pair, omega unchanged, one more valid transaction, no new error of our buying step.

For a person, the reader also prints the catalog table, each body's guns at every reading, the buy menu's parts with
their places, the sponsor tiles, and the study's probe questions one by one with the read that answers each.

## The study's probe questions and the reads that answer them

| question (study, "To measure", A then B) | read |
|---|---|
| A1 which menu is in use | hud: menu (class, instance, freeform, ShopData.bIsFreeform, BuyMenuV3 flag) |
| A2 the open menu's tree | buy-parts: body panels (class, display type, parent chain, index), grids, switcher, request slots |
| A3 the catalog; same specialists on every primary item | catalog: item rows, `specialists-as-item-1` |
| A4 one generalist with each specialist index, the price | catalog: specialist rows (price, shop weapons, requirements) |
| A5 the body lists, before and after a swap | bodies at the entry and after the gate (the gate, not a puck-key press) |
| A6 the HUD store row | hud: player row (incl. ownedWeaponIds, requestedItemToBuy, money) |
| A7 the buy store with omega holding another gun | hud after T2 |
| A8 the economy state | state: loadouts, transactions, answers; catalog: round-valid |
| A9 our buying step's record after a purchase | state after T3: local-buying |
| A10 each pawn: alive, authority, role; slot guns | bodies rows; inventory rows |
| A11 an own property on the player state | not read (it writes) |
| B1 roles | state: roles |
| B2 bodies, limit, our sponsor step | bodies head; state: local-sponsors |
| B3 every sponsor's classes, slot, index, limit, id | sponsor rows |
| B4 the sponsor fields; primary handle; order by id | sponsor head; bodies head |
| B5 each body's equipment; the sponsor's items found | inventory: equipment, sponsor-items |
| B6 who holds the granted abilities | inventory: equipment ability owner and avatar |
| B7 the HUD stores' sponsor, slot-16 items, view target, before and after a swap | hud at the entry and after the gate |
| B8 the initial loadout's charges | state: loadout-initial charges |
| B9 the kinds of five routines | state: kinds |
| B10 the open sponsor menu's tiles | sponsor-parts |
| B11 the open buy menu's instance and parts; identity across two openings | buy-parts; the second opening is cut (the menu is never closed) |
| B12 a native call's view; sounds at a sponsor change | not measurable read-only (the study says so) |

## Rehearsals (offline, stand-in folders, never a game)

The reader on folders built in the scratch folder from the stage 10 rehearsal's good folder (one entry kept, the kept
state's series lines, this command's colours line) and the replies of a stand-in session (the two probes run in order
against the offline test's stand-in world):

| folder | R | trials | exit |
|---|---|---|---|
| good | complete | T1, T2, T3 as predicted | 0 |
| a catalog page missing | incomplete: P | as predicted | 1 |
| a needed read failed (alpha's slot 1) | incomplete: N | as predicted | 1 |
| pictures missing (4 files) | incomplete: I | as predicted | 1 |
| the buy menu open before the sponsor menu | incomplete: M | as predicted | 1 |
| saved settings differ | incomplete: G | as predicted | 1 |
| two stage lines out of order | incomplete: S | as predicted | 1 |
| the patch not taken out | incomplete: G | as predicted | 1 |
| the gate did not swap | incomplete: W | as predicted | 1 |
| T2 failed (the factory threw) | complete | T2 failed | 0 |
| T3 went differently (money unchanged) | complete | T3 differently | 0 |
| T1 reply missing | complete | T1 not measured | 0 |
| the game ended during T2 | complete | T3 not measured | 0 |
| an empty folder | incomplete: E | not measured | 1 |

Added by the independent check (its own stand-in folders, on the reader after its changes):

| folder | R | trials | exit |
|---|---|---|---|
| open-sponsor's reply without the menu (asynchronous opening), the parts reading with it | complete | as predicted | 0 |
| open-sponsor's reply and the parts reading both without the sponsor menu | incomplete: M | as predicted | 1 |
| close-sponsor's reply still with the sponsor menu, the HUD reading after the gate without | complete | as predicted | 0 |
| close-sponsor's reply and the HUD reading after the gate both with the sponsor menu | incomplete: M | as predicted | 1 |
| a page from another word (a catalog page holding the sponsor reply) | incomplete: S | as predicted | 1 |
| the buy parts read while the menu was closed (the word refused) | incomplete: M | as predicted | 1 |
| the buy parts' head saying the menu is not on top | incomplete: M | as predicted | 1 |
| a picture of zero bytes | incomplete: I | as predicted | 1 |
| a picture of the read answer missing, the trials' two there (6 files of 7 asked) | incomplete: I | as predicted | 1 |
| the second body's reads missing (every e2 page) | incomplete: P | as predicted | 1 |
| the trial-pair reply missing | complete | T3 not measured | 0 |
| the facts saying two bodies | incomplete: N | as predicted | 1 |
| the valid order beta, alpha, omega | complete | as predicted | 0 |
| a trial reply over 7,000 bytes | complete | as predicted | 0 |

Dry runs of the command (stand-in runner, a scratch copy holding the live launcher, no game process at the time):
`ok` and `kill`: the stand-in received the whole stage list (117 stages, the plan before the independent check; not repeated for the plan of 138) with `-ThreeBodies`; the patch went in and
came out; the three files byte for byte as before; the live files unchanged.

## What could fail although the store is as read (false failures)

- Another stage changes `tools/start-merged.ps1` while this session runs: the launcher's hash after the session
  differs and G is marked although the session changed nothing (the command then tries to take the runner patch out
  and says the files differ). Before starting, make sure no other stage edits the launcher during the run.
- The real catalog, parts or sponsor list need more pages than planned (catalog 12, parts 20, brief 6, sponsor parts
  4, inventory 4): P names it. The stand-in needed 3, 4, 3, 1, 1 with its short class paths; with paths of about 95
  characters, as a blueprint's are, it needs 4, 6, 4, 2, 2 (the independent check's measurement on the stand-in). The
  game's numbers are not measured.
- The sponsor menu opens asynchronously: the reply of `open-sponsor` cannot show it in the layer (see M); it is judged
  at the sponsor parts reading 3 s later.
- The sponsor menu loads asynchronously; if it is not in the layer 3 s after the toggle, M is marked.
- After the menus, the gate's inputs may meet a UI input mode; the gate then fails and W is marked.
- A picture is written by the engine later than asked; the files are counted after the run, so a late picture still
  counts. A trial's picture that is never written marks I although the read answer's five are there: the files carry
  no label, so that case cannot be told from a missing picture of the read answer.
- The menu classes are reached as the globals `JS_BuyMenu` and `JS_PracticeSponsorSelectMenu` (INFERRED: a script class
  is a global of the script context; `JS_SpectrePlayerController` was measured as a function there). If they are not,
  every menu read says ERROR, every menu word refuses and M is marked: a refusal, nothing opened.
- The valid order is not known (study A F20): if omega is not at valid index 2, T2 gives to another body and says so
  (differently); R does not depend on the order.

## What this session does not establish

- Anything about a store for three bodies that does not exist yet: no change is made to the game's menus or
  purchases.
- Whether the buy menu, once closed, would save anything that matters: it is never closed.
- Whether the same buy menu instance is used at a second opening (B11), and anything about the buy menu in the first
  body.
- What the engine does natively when the sponsor menu opens and closes.
- Whether the widgets made in T1 would draw correctly if added to a panel (they are not added).
- Whether a gun given outside a purchase (T2) survives a later purchase, refund or round change.
- The pictures are taken and counted; nothing in them is judged by the reader.
