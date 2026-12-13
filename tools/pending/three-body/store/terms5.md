# Three bodies, the store in a start of its own: the session `storestart1` (terms, written before the generator and before any run)

Nothing here has run. The command `run-storestart1.cmd` (made by `make_storestart1_cmd.py` from `run-store4.cmd`) is
started only on the owner's go-ahead; one go-ahead covers this one launch, and the lead films it. The tag `storestart1`
was unused when this was written (no file of `logs/` names it). **No dry run was made** (the owner may be playing; a
dry run's stand-in would be taken for a game by other sessions). The generator's `--check` and `git apply --check` of
the session patch were run offline; the offline tests are named at the end.

Every statement is labelled READ (file and line), MEASURED (result file or test) or INFERRED (from what). Line numbers
without a file are lines of `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.

## What is new

- **The launcher's switch** (`launcher.patch` here, a change of `tools/start-merged.ps1`, applied for this session
  only, kept only on the owner's word): `-ThreeBodyStore`, off by default. It is refused without `-ThreeBodies` and
  refused off the in-game setup route (build older than v81). When on, `Add-ThreeBodySetupSteps` adds the store step
  `mod/candidate/three-body-store-2.js` with its check text `"check":"three-body-store:2:installed"` (flag 1, as the
  four three-body steps) after the paint step and before the readiness step: 45 setup steps instead of 44, the store
  step at number 43 and the readiness step at 44 (READ: `logs/range-setup-result-store4.txt`, steps 39 to 43 today).
  The launcher prints one line when the switch is on. Without the switch the list and the launcher's behaviour are
  byte for byte as today (MEASURED offline: `tools/test-three-body-launcher-store.ps1`, the patched function run with
  and without the switch on scratch copies).
- **The word that installs it**: the setup list has no field for a word (READ: `tools/range-setup-manifest.ps1`, a line
  is `kind`, `flag`, `target`, check texts); the step installs when it finds no word of its own (READ: the step, lines
  77-78 and 136-139). So the step goes into the list with no word, and the install is that. This is how the brief's
  "with the word that installs it" is met.
- **The start file**: `Start Spectre Merged - Three Bodies Store.cmd` here, as it would stand in the repository root
  after a pass: the three-body start (`Start Spectre Merged - Three Bodies.cmd`) with `-ThreeBodyStore` added. It stays
  here; nothing in the root changes.
- **The hold probe** `mod/probe/store-close-hold.js` (a named test aid, below).
- **The runner change** `runner5.patch` here: stage 3's runner patch (`../stage3/session-runner.patch`: `-ThreeBodies`,
  the `threebody` stage, the three-body ready line) plus two switches: `-ThreeBodyStore` (passed on to the launcher) and
  `-ReenterWithoutAim` (the second entry records no aim: the runner's `aim-reentry` probe presses AltFire, READ:
  `tools/run-hands-off-session.ps1` 2105 and `mod/probe/feel-probe-start.js` 134). `session5.patch` is `runner5.patch`
  followed by `launcher.patch`; the command applies it, checks the patched launcher names the store step, and takes it
  out on every path, the runner, the launcher and the readiness step checked by their hashes (store4's guards).

## The test aid: the hold of the save call at a close (`mod/probe/store-close-hold.js`)

The buy menu's close runs its `OnExit` (117136-117147), which calls `playerController.GetSaveGame().SaveIfDirty()`
(117145), the player controller taken by `JS_SpectrePlayerController_1.JS_SpectrePlayerController.Cast(this.GetOwning
Player())` (117143). No session has closed the buy menu (READ: `mod/probe/store-menu-2.js` 23-25, close-buy not built).
Exactly how the call is held: on the save object the game's route gives (`Cast(menu.GetOwningPlayer()).GetSaveGame()`),
the probe sets an **own property** `SaveIfDirty`, a function of the probe that records the time of each call and calls
nothing; the game's own `SaveIfDirty` is not called while it stands. The game's `OnExit` reaches it only if the save
object is the same script object at every call (INFERRED from store4's try-wrapper, which MEASURED that for widgets).
It is put back by deleting the own property, and read back: no own property, and the class's own routine seen through
the menu's route, the controller's `GetSaveGame()` and the object kept. The probe refuses `hold-off` while the buy menu
is in the menu layer or while a close under the hold has not yet reached the held call (its `OnExit` may still be to
come): the hold then stays on and the game's routine is still not called. It never calls the game's `SaveIfDirty`.
The other calls of the close write nothing to the save game (READ: the menu's `Destruct` 117092-117112, the cells'
`Destruct` 117991, the panels' `Destruct` 121378-121380). The runner's own settings copy-and-restore and the command's
settings comparison stay as in every session.

**Tried alone first, on a call that changes nothing**: `hold-try-set` sets an own `GetBuyMenuStatsView` (it counts and
calls the class's own getter; the game's form `playerController.GetSaveGame().GetBuyMenuStatsView()`, 116912) and reads
the save object by three routes (the menu's `OnExit` route; `LocalRangeController.GetSaveGame()`;
`LibScript.GetLocalPlayerController().GetSaveGame()`, the form of 96347); `hold-try-read`, a later stage, calls the
getter in the game's form (the own one must be reached once and give the class's value), deletes it and reads back.
Then `hold-on` / `hold-state` / `hold-off` with no close. **If the try or the hold alone fails, every later `hold-on`
refuses** (it requires a passed try in this world), so no `close` runs (it requires a standing hold seen through the
menu's route at that moment): parts K and C are then not run and the reader says so. The menu opened in part O then
stays open (every later `open-buy` refuses while a screen is in the layer: READ `mod/probe/store-menu-2.js` 153), and
the runner's `leave` stage still runs with the buy menu open: the plan has no way to skip it. Whether a leave runs the
menu's `OnExit` (and so the game's own `SaveIfDirty`, not held) is NOT read: the screen layer that calls `OnExit` is
native (no caller of it in the bundle), and no session has left the range with the buy menu open (INFERRED unknown;
store4 ended with the menu open, but the runner closed the client and did not leave: MEASURED "saved settings
unchanged"). The backstop is the runner's own copy-and-restore of the saved settings and the command's comparison of
them before and after (part G would mark a change). Part E then runs in a new world and can be read; the removal of
part Z runs there. The same holds if a hold stands at the leave because a close's call never came (the hold then
holds the leave's call too, if one comes).

## The engine call forms no session has run, and the stage that tries each first

| form | the game's own use | first tried at |
| --- | --- | --- |
| the save object by script through `Cast(GetOwningPlayer()).GetSaveGame()` | 117143-117145; 116911-116912 | stage `hold-try-set` (H1) |
| `LibScript.GetLocalPlayerController().GetSaveGame()` by script | 96347-96350 | `hold-try-set` (H1) |
| an own property on the save object, seen through the game's route, deleted | none (the project's form on widgets, MEASURED store4 try-wrapper) | `hold-try-set`, `hold-try-read` (H1) |
| `GetBuyMenuStatsView()` by script | 116912 | `hold-try-read` (H1) |
| an own `SaveIfDirty` on the save object | none | `hold-on-alone` to `hold-off-alone` (H2), no close |
| `hud.TogglePurchaseMenu()` with the buy menu in the layer: `MainLayer.ClearScreens()`, then the menu's `OnExit` and `Destruct`, the cells' `Destruct` (two-argument Remove of an absent binding, its form MEASURED accepted in store4 try-delegate) | 95235-95237, 100973-100974, 117136-117147, 117092-117112, 117991 | `close-1` (K1): the close alone, nothing bought, after H1 and H2 |
| the same buy menu opened a second time with the step installed (the cells' `Construct` again, 117979; the step's opening hook on `PlayerStatusBody1.SetPlayerState`, called by the menu's Construct, 117069) | 100977-100983 | `open-2` (K2) |
| the store step installed by the in-game setup (sent with no word, retried by the bridge until its check text, up to 10 s) | none | the setup at the first entry (S1); it runs before any stage and cannot be tried before |
| the setup's install at a second range entry; if the first world's record were still there, its removal on the first world's widgets | none | the second entry's setup (E1); cannot be tried before. INFERRED it finds no record: a picture probe's list did not carry across a range entry (MEASURED: `logs/feel-twopucks1-script-33-screen-shot-state.json` 1 label, `-71-` only the 4 labels of the second entry) and the paint step found nothing to dispose at entries 2 and 3 of twopucks1 |

The leave and the second entry themselves are the runner's own stages, MEASURED in twopucks1 (three entries, 45 steps
each, "saved settings unchanged").

## What is run

`run-storestart1.cmd`: store4's command with every guard kept, and: the session patch `session5.patch`; the hold
probe and the reader among the required files; the hold probe held by its git blob before the run; after the patch is
in, a guard that the patched launcher names the store step with its check text and its switch (else the patch comes
out and nothing starts); after the session, a guard that the live launcher no longer names the store step; the runner
started with `-ThreeBodies -ThreeBodyStore -ReenterWithoutAim -BuildVersion 81` (the launcher starts as the new start
file starts it: `-ThreeBodies -ThreeBodyStore -BuildVersion 81`, plus the runner's own `-WindowedTest`).

### The plan (88 stages, 80 script stages; `tools/read-storestart1.py` PLAN, written into the command)

- **S** `threebody`; `three-body-facts read`; `idle`; menu probe `state` (no screen in the layer); the step's `state`
  (installed by the setup, no opening seen, the menu closed). The session never sends the step to install it.
- **H** `hold-try-set`, `hold-try-read`, `hold-on`, `hold-state`, `hold-off`.
- **O** `open-buy` (the game's own opening, as store4), the five brief pages, the step's `state`, the row, a picture.
- **K** the close alone: `hold-on`, `close` (2 s), `hold-state`, the step's `state`, `hold-off`, a picture; then
  `open-buy`, the step's `state`, the row, a picture.
- **B** beta (`click-beta`, `select-beta`, `press-weapon_smg_tactical`, `buy-weapon_smg_tactical`), omega
  (`weapon_sniper_semiauto`), alpha (`weapon_ar_standard`), a `state` and a picture after each (store4's guns).
- **C** the close with the guns bought, as K; the opening again, as K; one more gun (`select-omega`,
  `buy-weapon_pistol_suppressed`, `state`, a picture); the close for the leave, as K (no reopening); `hold-state`; the
  picture list; menu probe `state` (no screen; the last script stage before the leave).
- **E** `threebody`; `leave`; `reenter` (no aim recording); `threebody`; `three-body-facts read`; `idle`; menu probe
  `state`; the step's `state` (installed again by the setup); `open-buy`; the step's `state`; the row; the HUD pages
  (`store-facts hud-1`, `hud-2`); a picture.
- **Z** `remove`; the step's `state`; the row; a picture; the picture list; `threebody`. The menu stays open at the
  end, as in store4, and the runner closes the client.

The runner's own waits: 42 s of stage waits and two `idle` of 5 s; with the start, the leave (the menu back in about
9 s, MEASURED twopucks1) and the second entry, about three to four minutes (INFERRED).

### Every key or action the session presses or sends

No key is pressed by the session. The runner's start-up does what it always does (the launcher, Practice started by
the lobby's own calls, `mod/probe/start-practice.js`); its second entry is the same call. The buy menu is opened by
the game's own toggle (`hud.TogglePurchaseMenu()`, the buy key's action) four times and closed by the same toggle three
times, each close only under the hold. Clicks on panels are the step's own click routine executed by script (store4's
C1); one press goes through a cell's button by the step's own `press-` word (store4's C2). No sponsor menu; no tab; the
runner's `aim-reentry` probe is not run (`-ReenterWithoutAim`).

## Pass terms (judged by the letter by `tools/read-storestart1.py`)

R complete: no line of L (stage list, replies at their numbers, no error field, the second entry's two runner lines),
S (the route A; 45 steps at each of two entries, every step ok, step 43 the store step with its check text, step 44 the
readiness step, the launcher's store line once), P (the brief and HUD pages), N (the planned guns among the cells; no
screen at the range entries and before the leave; every opening called and on top), I (the picture labels of each
entry; at least 12 picture files) or G (the series file's guards, among them both settings lines "byte for byte as
before", `mod\candidate` unchanged, the patch taken out, the patched launcher naming the store step, and after the
session the live launcher naming it no longer) is marked. ANSWER pass: R complete and every trial as predicted:

- **S1** the setup's step 43 reply holds the check text; the step's state: active, no opening, the menu closed, no
  swap, 20 own handlers, the hook, the third panel, three displays, a row of three, no error.
- **H1** the save object the same by the three routes; the own getter seen through the menu's and the controller's
  routes; the try's second part ok; nothing left behind.
- **H2** the hold on, seen through both routes, no call; put back and read back by every route; nothing left behind.
- **O1** one opening seen, all 20 bindings swapped by this opening, the third panel bound, three panels named and
  coloured, the game's look read first; the row of three alike side by side (store4's T2).
- **K1, C1, and the close of C4** the toggle called; no screen in the layer after it; the held call reached exactly
  once; the step still installed with the close seen (`swap.closed-after` true), its parts in place; guns and money as
  before; the hold put back and read back after one held call; nothing left behind.
- **K2, C2** openings 2 and 3 seen by the hook, all 20 swapped again, three panels, the row of three; every gun and the
  money as before the close.
- **B1-B3, C3** as store4's T3-T5 (one purchase at the table price, only that body changed, the money down by the
  price), C3 into slot 2 (`weapon_pistol_suppressed`, 200).
- **C4** also: the hold off before the leave, three closes each with no screen after it, no screen before the leave.
- **E1** as S1 at the second entry (if a first-world record was removed, it threw nothing and left nothing).
- **E2** as O1 at the second entry.
- **Z1** removed with the menu open, the game's bindings back, nothing left behind, nothing of the step in place,
  money and guns kept, the row of the game's two panels with the game's slots (store4's T7).

Reported, not judged: **Q1** the guns and the money at the second entry against before the leave (predicted INFERRED:
the range starts the bodies anew; a reading only, as the brief asks); **Q2** what the second install found of the
first world; **Q3** whether each close reached the hold within its own call or later.

## What a pass would establish, and what not

It would establish that the launcher's switch puts the step into the setup and that the setup installs it at both
entries; that the buy menu can be closed and opened again with the store installed and the guns kept; and that the
hold kept the close's save call from running. It would not establish a person's own click on a panel or a cell (the
clicks are the step's routine executed by script), a close by the buy key or by Escape (both reach the same toggle or
another screen's routine: not run), the step at a third entry, a match, or how the owner's own close saves the
settings (in the owner's start nothing is held: the menu's close saves as the game always does).

## Possible false failures (named before the run)

- The HUD's buy menu may not exist yet when the setup runs the step (the HUD makes it in `ReceiveInitGameplayReady`,
  100809-100828; when the setup runs relative to it is not measured): the step is then inert with "no buy menu on the
  HUD", the bridge retries for 10 s, and if it never appears the setup stops and the launcher goes back to the menu
  (route letter B, S marked). That is a finding about the switch, not about the store.
- The close's `OnExit` may come after the close's own call (a screen's leave transition): the hold then stays until
  `hold-off` sees the call; if it never comes in the 2 s wait and the stages after it, `hold-off` refuses, K1 or C1 is
  "differently", and the later closes refuse (no close without a hold that reached its earlier closes).
- `JS_SpectrePlayerController` may not be a global in a script stage: the probe then takes
  `ASpectrePlayerControllerBase.Cast` (the class of 152312) and says so in `route`; if that route gave another object
  than `OnExit`'s, H1's "same" would still hold only if `Cast` returns the controller itself (INFERRED, the usual
  behaviour of a cast).
- Another screen's `SaveIfDirty` during a hold would be counted: K1 would read two calls (INFERRED unlikely in the range).
- The setup's install may also be inert for reasons other than the HUD's buy menu while the bridge retries it (the
  step's other conditions at install: three body states and the game's cap of three, the HUD saying practice, the
  freeform menu, our buying step active with its factory: READ the step, lines 301-319). Any of these at the setup's
  moment stops the setup the same way (route letter B, S marked); none is measured at that moment.
- If the hold cannot be made (H1 or H2 not as predicted), the leave runs with the buy menu open (see the test aid
  above): a reading of a risk, not a false failure; part G reads the saved settings.

## Rehearsal and offline tests

`tools/test-three-body-store-start.cjs` runs the real step and the real hold probe in a stand-in of the engine (a copy
of store4's stand-in, under its own name, with a save object, the owning player, the toggle with `ClearScreens`,
`OnExit` and `Destruct`, and a second world), the plan's script stages in order (the plan read from the reader through
Python), with the replies of the other probes written in the form their sessions gave. Variants: `OnExit` in the
close's own call, at the next moment, long after, never; a new save wrapper at every `GetSaveGame`; no
`JS_SpectrePlayerController` global; the first world's record carried to the second (alive, or its widgets refusing);
no buy menu on the HUD at the setup. It then writes result folders from those replies into the system's temporary
folder and runs the reader on each: four variants must pass (in the close's own call, at the next moment, no class
global, the first record carried and removed), the five others and ten wrong copies of the good folder (the settings
differ in the series file, the runner's settings line changed, the patched-launcher guard line missing, a reply
missing, 44 steps, no aim line, a picture missing, the step's older check text, the held call twice, a gun lost) must
not. It checks that every good series line the reader wants is a line
the command writes, and plants ten faults in copies of the probe (8) and of the step (2). Last line, run by the
author: `153 passed, 0 failed; 10 of 10 faults caught`. The independent checker added 28 checks (marked `[checker]`
in the test): seven wrong copies of the good folder (a call at the hold alone, the hold alone not put back, the try's
getter left behind, the hold on before the leave, two closes under one hold, a screen in the layer after a close, the
guard line that the live launcher no longer names the store step missing), each also requiring the named trial not to
read "as predicted"; eight trials of the hold probe's refusals in stand-in worlds the plan never meets (the
controller's route not seeing the hold, the menu's route losing it before a close, a screen loading, a delete that
does not take, a getter call that never reaches the own getter, an own getter or own `SaveIfDirty` already there, the
held routine reached twice); and the generator's own `--check` run by the test (on the project; with the hold probe
or the step at 64,001 bytes and the hold probe at 64,000 in a scratch tree of sizes; on a copy of its inputs as is,
with a line appended to the command, and with the session patch changed). MEASURED by the checker: `181 passed, 0
failed; 10 of 10 faults caught`; of twenty faults the checker planted in copies (eight in the probe, eight in the
reader, three in the generator, one in the command), the author's test caught three and the test with these checks
catches all twenty.

`tools/test-three-body-launcher-store.ps1` tests the launcher patch on scratch copies: structure, apply, reverse byte
for byte; the patched launcher undone hunk by hunk equals the live one; the switch a parameter with no default; the
patched function run beside the live one in scratch folders (without the switch: list, small root step and output
byte for byte the live one's in five cases; with it: 45 lines, the store step at 43); the launcher's own call line run
with the switch off and on; the refusal lines run for all eight combinations of `-ThreeBodies`, the setup route and
the switch; the start file against the three-body start; fifteen planted faults, each but one caught by a check of
what the text does. Last line, run by the author: `36 passed, 0 failed; 15 of 15 faults caught`. Neither test
launches anything; the stand-in is ours, not the engine.
