# Item switching: "if i switch between items fast enough they break" (switch agent, night of November 30)

File-only. Nothing was started; no file the owner's build loads was changed; no bridge source was touched.
New files: `mod/probe/item-switch.js`, `tools/test-item-switch.cjs`, this note. Marks: READ (file:line or image
offset), MEASURED (named log of a named run), INFERRED.

## Verdict

The cause is **not settled offline**. The reading found no stand-in of ours that answers, queues or acknowledges an
item switch, and no server message on that path that we would have to stand in for. What decides a switch is native
code inside the fixed-tick simulation, whose names are hashed and which was not read tonight. So no candidate and no
setup patch are prepared; the measurement is (probe + test + stage list + terms below).

## 1. How switching works in the original client (what was read)

- Input actions, READ `runtime/inspected-assets/Spectre/Config/DefaultInput.ini`: PrimaryWeapon (One), SecondaryWeapon
  (Two), MeleeWeapon (Three), AuxiliaryWeapon (Four), NextWeapon/PrevWeapon (wheel), PrimaryEquipment (Q),
  SecondaryEquipment (E), TertiaryEquipment (C), DualityEquipment (V), DropItem (G). The owner's own file may bind
  other keys; the probe sends action names and never reads or writes a binding.
- The keyboard weapon actions have no script handler (READ: the bundle names PrimaryWeapon etc. only in the RC car's
  "unequip" listener, shipping-bundle.js 1587-1590, and the gamepad schemes 58736-59444). So the switch itself is
  native. The pawn's reflected natives near it, READ `logs/native-symbols.tsv`: SpectrePlayerPawn OnPrimaryEquipment
  image+0x36c8550, OnSecondaryEquipment +0x36c8520, OnTertiaryEquipment +0x36c84f0, OnDualityEquipment +0x36c84d0,
  OnEquipItemInputDenied (an event the script implements, 78260: plays a denial sound by slot); SpectreEquippableItem
  has ~90 natives at image+0x35c1cd0..0x35c6e90, almost all hashed (BP_OnBeginEquip, BP_OnBeginHolster,
  BP_OnEquipFinished, BP_OnHolsterFinished, ShouldInstantEquipItem 0x35c4a30, K2_CanEquip are plain).
- What script can read of the state (READ bundle): pawn.GetPrimaryEquippedItem, GetItemPendingEquip (19276),
  LastItemEquipped / LastWeaponEquipped (457, 32661), EquipItem(item, a, b[, c]) (25 callers), HolsterItem (32677),
  CancelPrimaryItemHolster / CancelOffhandItemHolster (19279-19281), GetItemEquipInputName (801 ...), item.GetSlot
  (1 primary, 2 secondary, 16 equipment, 32 puck: 8258-8288, 19277), GetItemEquipProgress (15243),
  HasItemBeenEquipped and weapon GetEquipTimeRemaining (20661, 20710), weapon GetCurrentState (3 equipping, 3/4/5
  "equipped" states, 6 reloading, 1 and 2 refuse aiming: 45862, 20650-20700).
- Ability items in hand are driven by their ability's state machine: e.g. the throw machine's TP_EquippedState sets
  the item's desired state 2 on entry and goes to Holstering when the item's state changes under it (10804-10849);
  abilities re-equip LastItemEquipped on exit (457, 1626, 1973, 24658, 24935 ...). Item equipping is blocked per
  reason by controller.SetItemEquippingAllowed(false, reason) in ItemEquipInputDisableOperation (73268-73310), whose
  start and stop are skipped while the machine is rolling back (`bIsRollingBack`, 73271, 73291). 20 reasons are set
  by the script (Equipping, Duality_Swap, Reflection_Place, ...).
- Prediction and server correction: READ `logs/native-symbols.tsv`: the pawn's only server function is
  ServerSetWalking and none of the controller's 26 (listed there) concerns equipping. So a switch is not sent as an
  RPC; INFERRED: it travels in the fixed-tick input stream and the item states are fixed-tick state holders,
  predicted locally and corrected by state history (the script's IsLocalStateHolder / bIsRollingBack). In standalone
  the local simulation is the authority (pawns HasFixedTickAuthority, configure-native-local.js 18).
- Not read: the native routine that turns a weapon action into EquipItem, how it treats a second request while the
  first is holstering or raising, and how the item's state machine is stepped (fixed step vs. sub-tick replay).
  Where to start: the callers of the four pawn natives above and of ShouldInstantEquipItem; the action names as
  FName strings in the image.

## 2. Our stand-ins on that path, and what a second switch meets

| piece | what it does on the path | second switch before the first ends |
|---|---|---|
| `mod/configure-native-local.js` 17-22 (READ) | controller and both bodies role 2; movement state +0x108 (sub-tick) true | no queue or answer of ours; roles fixed for the session |
| bridge `recoverylocal` (`LocalRangeBridge.cpp` 238-254, 175-198, READ) | the manager's tick through a verified copy; every fixed-tick state holder with +0x31 gets a table whose Interpolate (slot 9) is a verified copy | nothing per request; INFERRED the item and weapon states are among those holders. The movement state's interpolation copy is known corrupt in this setup (FIRST-PRINCIPLES.md 1531); whether item states' copies are sound is not measured |
| bridge weapon registration (`LocalRangeBridge.cpp` 91-131; `LocalWeaponPresentation.h`) | weapon table copy with the Role==Authority visual skip removed (Tick 0x490), fire-ability grant | found by a sweep of the object array every 750 ms (210-229): a weapon bought less than 750 ms before a switch may lack its fire ability and its drawn tick. Not a second-switch effect |
| `mod/restore-local-buying.js` 14-37 | purchase: spawn, TryReplaceItemAtSlotIndex, EquipItem(item,true,true) | only at purchase |
| `restore-local-swap-queue.js`, `-puck.js`, `-grenades.js` | swap resume, puck factory, grenade effects | not on the switch path |
| `restore-local-*-sounds.js` | Object_IsServer answered yes for sound operations only (all-operation-sounds 97-133) | not on the switch path |
| `local-controls.js`, `local-armory.js`, `setup-squad.js`, `squad-pucks.js` | the old merged squad | not in the v65 setup (READ manifest 17-45) |

No acknowledgement, timer or queue of ours exists for an equip request (READ: grep of `mod/*.js` and the bridge for
equip/holster/slot/inventory/swap/switch). `LocalServerCalls.h` is diagnostic and routes nothing (24).

Earlier runs: MEASURED by grep, none of the 93 `logs/hands-off-*.txt` shows a weapon-slot action ever sent by a probe
(PrimaryWeapon/SecondaryWeapon/MeleeWeapon never appear); the equip lines there are the kit listings. The equipment
actions and DualityEquipment have been sent (kits, gate) and work slowly: run nbase1,
`logs/feel-nbase1-kit-three-Sponsor_AreaControl.json`: PrimaryEquipment put the smoke item in hand, its machine
"Equipped", at +950 ms. So no earlier run shows the symptom.

## 3. The probe `mod/probe/item-switch.js` (offline test `tools/test-item-switch.cjs`: 13 tests pass)

Input entry: `UMTInputBlueprintFunctionLibrary['^AAgNh6FqdtXuHkP3IqNE87lBE'](pc, action, 0|1)`, as first-aim.js and
kit-abilities.js. The action for each item is the game's own `pawn.GetItemEquipInputName(item)` (default names only
if empty). Roles: P rifle (base), S pistol, M melee, A the first equipment item a slow press takes in hand, D puck.
Patterns ab, aba, abc, ability (A P), puck (D P), shot (S, Fire one interval later), aim (S, AltFire 300 ms), mash
(S P S P S) at 400, 200, 120, 80, 50, 30, 16 ms, slowest first; switch presses held min(40, max(8, iv/2)) ms. After each:
settle (no pending item, equip time out, row unchanged 300 ms; cap 3.5 s), settled facts (held item, expected, weapon
state, equip left/progress, pending, last, arms shown, held item's visible meshes / hidden / attach parent and socket,
other items shown, blocking reasons, active abilities, sight), one Fire tap with rounds before and 500 ms after
(reload first if empty), then restore to P (twice at most; otherwise the run stops "could-not-restore"). Rows per
script tick on change. `collect` compares each case with the same pattern at 400 ms ("differs") and lists "breaks"
(wrong-item, empty-hand, no-shot, restore-failed, never-settled) and the slowest interval each pattern differs at.
Deliberate breaks of the probe caught by the test: 10 of 11 (the uncaught one, dropping the pending check from
"settled", is covered by the stillness rule). Guards: movement key or hand-turned view stops and releases; 600 s cap.

## 4. Discovery run (tag `switch1`, unused)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag switch1 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/probe/item-switch.js:kit-areacontrol:8,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/item-switch.js:setup,script:mod/probe/item-switch.js:run:300,script:mod/probe/item-switch.js:state:90,script:mod/probe/item-switch.js:collect,script:mod/probe/item-switch.js:cases-1,script:mod/probe/item-switch.js:cases-2,script:mod/probe/item-switch.js:cases-3,script:mod/probe/item-switch.js:cases-4,script:mod/probe/item-switch.js:rows-1,...,script:mod/probe/item-switch.js:rows-20,leave

(write rows-1 to rows-20 out; empty pages answer `rows: []`). Kit AreaControl (its Q is MEASURED to go in hand);
it is asked before the rifle so that the sponsor's inventory set-up cannot take the rifle away. The rifle: first-aim's
give-ar-heavy, the range's own buy path, with body 0 in control (it was refused in `timeslice1` only with body 1 in
control after a kit walk). If `setup` reports P missing, the run is refused and nothing is pressed. Duration: the
probe's estimate is about 225 s for 56 cases (stand-in times); real equip times are unknown, the cap is 600 s. Stage
time about 7 minutes, the session about 9. Pictures: none (a timing run). The run decides nothing; it is usable when
setup finds P, S, M, A, D, the warm-up reaches every role, and every 400 ms case is hand-ok with a shot fired and the
restore ok.

## 5. Terms for a proving run once a repair exists (same stage list, new tag; control = that run's 400 ms cases)

- T0: setup lists P, S, M, A, D; every warm-up step `reached` 1; `state.why` "finished"; 56 cases, none skipped.
- T1 (control): every 400 ms case: `ok` 1, weapons in state 4, `rounds` >= 1 where tested, `restore` 1,
  `settle-why` "settled".
- T2 (deciding): every case at 200 to 16 ms has `breaks` [] and `differs` [] in `collect` (held item, weapon state,
  pending, arms shown, held item's meshes/hidden/attached, other items shown, blocking reasons, active abilities,
  first person, sight down, shot fired, restore as in the control); `slowest-break-by-pattern` is {}.
- Written down, not deciding: `settle-ms` per case against the control; whether the Fire of the shot pattern was
  eaten (`clips-before` / `clips-after-inputs`); `ads-max` of the aim pattern.
- As every run: closed by the runner, saved settings unchanged, no crash folder.

## Unknown

Which items the owner switched and what they saw; whether the engine's test input reaches the weapon-slot actions as
a key does (the warm-up shows it; equipment slots and V are MEASURED to work); the native switch path; whether the
item and weapon state holders' interpolation copies are sound under the bridge (a candidate cause, by analogy with the
movement state, not read); the probe's own cost per frame (about 20 reason checks and 7 items read per tick).

## 6. Run `switch1` read (23:17 to 23:25, November 30; v65, 36 steps, silent)

Session lines (MEASURED, `logs/hands-off-switch1.txt`):
- 36 setup steps (line 11).
- Kit AreaControl asked (19).
- The rifle given to body 0 through the buy path (22).
- `setup` found P rifle, S pistol, M knife, A smoke (Q) and D puck (25).
- The warm-up reached all six steps, with settle times of 312 to 959 ms (collect).
- The run ended "finished" after 123.7 s, 56 of 56 cases, no errors, nothing held.
- Leave OK; the game was still running 30 s after leaving; closed by the runner.
- The saved-settings line reads "changed by this run and restored: GameUserSettings.ini, Engine.ini". That is the runner's restore of the frame cap; the key file is not named.
- The transcript names no crash. I did not look in the crash folder.

**Usable, with one flaw of the probe.** By my rule every 400 ms case should hold. Seven of eight do. `mash` at 400 had rounds 0. Its Fire went out while the pistol was still in state 3: the probe called the hand "settled" once the equip time was out (equip-left 0, progress 1.001), a few frames before state 4. The shot of `shot` at 120 failed the same way (states [3,4]). Fixed in the probe: "settled" now also waits for the weapon to leave state 3 (13 tests pass).

**No break at any interval (MEASURED, collect, case pages and 11,870 rows).**
- Every one of the 56 cases settled on the expected item (`ok` 1), down to 16 ms, in all eight patterns.
- Every case restored the rifle (at most one slow press).
- Every shot fired except the two state-3 cases above.
- In every row: the held item's mesh is shown (hand-meshes 1), and the only item shown is the one in hand (visible-items = the bit of the held item).
- In every row: first person, no blocking reason, no active ability at settle, the sight down.
- In every row: the item is attached to the body on the same socket.
- No row has an empty hand or a hidden held item.
- Every "differs" is weapon state 3 against 4 (the settle flaw), or 6, which is the game's own automatic reload of an emptied pistol (cases 30 and 54, clip 0).
- `arms-visible` read 0 in every row, the control included: Mesh1P.IsVisible tells nothing here.
- The rows cover cases 0 to 42 only: the 12,000-row cap was reached, and 25 cases hit the 300-row cap.

So the instrument reproduces nothing a player would call "they break". With no symptom there is no routine to read and no recovery to propose.

What the probe does not cover and a player does:
- Real key timing: the keyboard path rather than the engine's test input. Long or overlapping holds, such as the next key going down before the last is up.
- The mouse wheel (NextWeapon/PrevWeapon) and AuxiliaryWeapon (4).
- Switching while moving, sprinting (Left Alt, which is also RemoteThrowUtility), crouching or jumping. Switching with Fire held, or mid-reload.
- Switching right after a purchase: the bridge's 750 ms weapon registration sweep.
- Switching after a body swap (the other body) or right after a throw.
- The other kits' ability items: E and C, and other sponsors.
- What is drawn: no pictures were taken; this run covers attachment and visibility flags only.

Next, by my judgement: ask the owner which items they switched and what they saw (empty hands, a gun that won't fire, a stuck animation). Or record their own switching with the passive rows (a `watch` word, not built) while they play.

## 7. Run `switch2`: the owner's own way of switching (prepared; nothing run)

From the owner's key file (read by the lead): the wheel down is NextWeapon; the weapons are on 1 to 4; the equipment is on E, X and C; the puck is on F4.

`mod/probe/item-switch.js` has a new word, `run2` (also `run2-wheel`, `run2-kit`, `run2-cond`). The `run` word and the switch1 cases are unchanged, apart from the settle fix of section 6. Each family has its 400 ms cases, which are the control for the same pattern; `collect` compares against them as before.

- **(a) The wheel, 72 cases.** A notch is NextWeapon pressed and released in the same tick, with at most one notch per tick, so an interval of 1 means consecutive frames.
  - Bursts of 2, 3, 5 and 8 notches.
  - Gaps of one frame, 16, 30, 50, 100 and 400 ms.
  - Starting from P, S and M. The case first makes one slow switch to its start weapon; it stops the run if that fails twice.
  - There is no expected item: the control decides what the right result is.
- **(b) The kit, 30 cases.** The kit is Soldier (`kit-soldier`). E1 is the splinter grenade (E), E2 the stim (X), E3 the flash grenade (C), MEASURED in earlier kit logs. Patterns, at the same six gaps, never throwing:
  - E then C
  - E then 1
  - E then a notch
  - a notch then E
  - E X C E
- **(c) The conditions, 18 cases.** Patterns ab and mash at 400, 50 and 16 ms, under three conditions:
  - moving: the MoveForward axis through the engine's test axis call, forward and back on alternate cases, from 300 ms before the first switch to 300 ms after the last;
  - Fire held: from 150 ms before the first switch to 300 ms after the last;
  - during a reload: one shot, then Reload 150 ms before the switch.
- The warm-up adds E3. After each case comes the same settled record, the one shot, and the restore to P.

The game's own rule for a notch is not readable offline. NextWeapon has no handler in the script; the bundle names only the gamepad's CycleMainWeapon (58736 and on). There is also no plain-named native for it (READ, `logs/native-symbols.tsv`). Whether a notch during an equip queues, replaces or is dropped is what the 400 ms control against the one-frame and 16 ms bursts will show.

Tests: `node --test tools/test-item-switch.cjs`, 16 pass. Among them a stand-in wheel that drops notches closer than 20 ms is found at 16 ms and one frame only, and the movement axis is set back to 0 on stop. The probe estimates 384 s; the stand-in run took 250 s.

Command (tag unused; cap 240; silent; no pictures):

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag switch2 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/probe/item-switch.js:kit-soldier:8,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/item-switch.js:setup,script:mod/probe/item-switch.js:run2:390,script:mod/probe/item-switch.js:state:30,script:mod/probe/item-switch.js:collect,script:mod/probe/item-switch.js:cases-1,script:mod/probe/item-switch.js:cases-2,script:mod/probe/item-switch.js:cases-3,script:mod/probe/item-switch.js:cases-4,script:mod/probe/item-switch.js:cases-5,script:mod/probe/item-switch.js:cases-6,script:mod/probe/item-switch.js:rows-1,script:mod/probe/item-switch.js:rows-2,script:mod/probe/item-switch.js:rows-3,script:mod/probe/item-switch.js:rows-4,script:mod/probe/item-switch.js:rows-5,script:mod/probe/item-switch.js:rows-6,script:mod/probe/item-switch.js:rows-7,script:mod/probe/item-switch.js:rows-8,leave

Expected: about 7 minutes of stages, and the session about 9 minutes.

The run is usable when all of the following hold:
1. 36 setup steps.
2. `setup` names P, S, M, A, D, E1, E2 and E3.
3. Every warm-up step reached, E3 included.
4. "finished", 120 cases, none skipped.
5. Every 400 ms case settled, its restore ok, and one round fired where tested.
6. The wheel acts: `wheel-2-p` at 400 ends on an item other than P. If every wheel case ends on its start, the notches did nothing, the wheel family measured nothing, and it must not be read as "no break".
7. Closed by the runner, settings restored, no crash.

Break, for this run: a case whose `differs` or `breaks` is not empty while its 400 ms control holds. Weapon state 6 against 4 is the game's own reload, not a break.

What it could trip over:
- The stim (X) uses a charge on each press. Once the charges are gone, later `kit-alt` cases can differ from their control for that reason alone; read them against the charges.
- Moving 2 s or more (mash at 400) may reach a wall; the direction alternates to keep the body near where it started.
- NextWeapon is sent as a literal name, like Fire and AltFire. Unlike those, it has never been measured through this entry; term 6 shows whether it worked.
- The rows cap of 12,000 again keeps only the first cases' rows.

## 8. Run `switch2` read (23:48 to 23:57, November 30; v65, 36 steps, nothing applied)

Read December 2, offline. Sources: `logs/hands-off-switch2.txt`, and `logs/feel-switch2-script-{4,5,6,7}-*.json` (setup, run2, state, collect). Also `-8/-9/-10` (case pages 1 to 3, all 102 cases) and `-14` to `-21` (row pages 1 to 8 of 16).

### Usable or not, by the letter of section 7

**Not usable as a whole run: term 4 fails.** The wheel and kit families are readable on their own, because every other term holds for them.

| term | result | source (MEASURED unless marked) |
|---|---|---|
| 1. 36 setup steps | holds | transcript line 11 |
| 2. setup names P S M A D E1 E2 E3 | holds: `missing` [], all eight roles | script-4 setup |
| 3. every warm-up step reached, E3 included | holds: 8 of 8 `reached` 1. Settle times: M 354, S 1355, A 367, P 1554, D 363, E3 354 ms | script-7 `warm` |
| 4. "finished", 120 cases, none skipped | **fails.** `why` "player-input-detected (movement key)" at 273.4 s; 102 done, 17 left, case 102 (move-ab 400) stopped in its inputs | transcript 31, script-6 |
| 5. every 400 ms case settled, restore ok, a round where tested | holds for all 17 controls reached (n 0, 6, ... 96). Shot tested only in kit-e-1 and kit-e-n (rifle, rounds 1) | case pages |
| 6. the wheel acts | holds. `wheel-2-p` at 400 ends on hand 2, the knife (slot 4), not P | case 0 |
| 7. closed by the runner, settings restored, no crash | holds. Closed by the runner (line 90). "changed by this run and restored: GameUserSettings.ini, Engine.ini" (line 99). The newest folder in `%LOCALAPPDATA%\Spectre\Saved\Crashes` is from 2026-11-29 01:31 (listing) | as named |

The stop is the probe's own fault (READ `mod/probe/item-switch.js` before the fix, lines 166-167 and 340). Its key guard reads W A S D SpaceBar LeftControl LeftShift with `pc.IsInputKeyDown`. Then the move condition pushed MoveForward through the engine's test axis call. That call presses the key bound to the axis: READ `mod/probe/feel-probe-start.js` 52-54, which MEASURED it, "every movement probe stopped itself 17 ms after its first input". So the guard stopped the run on the probe's own key. INFERRED from that note and from the stop at the first moving case. The stand-in reproduces it exactly: 102 done, 17 left, case 102 move-ab 400 in its inputs (`tools/test-item-switch.cjs`, run against the probe before the fix).

Also in the logs:
- The rows cap of 12,000 was reached at case 39 (`rows` 0 from case 40). The 8 row stages fetched 8 of 16 pages, so rows exist for cases 0 to 20 only (6,035 rows).
- Page 5 holds two entries that are the number 150929408 instead of a row (case 10). Cause unknown; it does not touch the reading.

### Break or no break, by the numbers

**No break in 102 cases.** I compared every case with its own 400 ms control. The fields: hand, hand-ok, slot, weapon state, pending, meshes, hidden, attached, socket, others-shown, visible-items, blocked, ability-active, first person, sight, shot fired, restore ok and tries. Two kinds of difference exist, and the probe explains both (MEASURED, case pages; my own comparison agrees with `collect`).

- Every case `settle-why` "settled".
- Every restore ok, 1 try (0 in kit-e-1 and kit-e-n, which end with P already in hand).
- `held` 0 at the end.
- In every case: `others-shown` [], `hand-meshes` 1, `hand-hidden` 0, `hand-attached` 1 on the same socket as its control, `blocked` 0, first person 1.
- In the 6,035 rows of cases 0 to 20: no empty hand, `hand-meshes` 1. `visible-items` is exactly the held item's bit in every row, so no item was shown twice and none was missing. `blocked` 0, first person 1.

The two differences:
1. **`ability-active` only, 35 wheel cases** (13-17, 20-23, 31-35, 37-41, 44-47, 49-53, 56-59, 64, 65, 71). The hand is the knife in both case and control; only bit 4 differs (the knife's `GetPrimaryAbilityInstance().bIsActive`).
   - In the three rowed cases where it turns on (12, 18, 19), it turns on 704, 721 and 704 ms after the knife entered the hand, with no input at that moment (MEASURED, rows).
   - In every other rowed case the restore press came less than 704 ms after the knife arrived, and the bit stayed 0. Example: case 6, 676 ms.
   - So the bit only says whether the probe's settle point fell before or after about 0.7 s of holding the knife. A faster pattern settles sooner.
   - The same rule predicts all 72 wheel results. Start M: about 300 ms of pre-settle plus the last notch plus about 300 ms of settle. Start S: the knife arrives about 50 ms after the first notch. INFERRED, because the pre-settle time of the M cases was not recorded and those cases have no rows.
   - Not a break: like the state-3 settle flaw of switch1, it is the probe's timing.
2. **Case 101, `kit-alt` at one frame: ends on E3 (flash, hand 5), expected E1.** `breaks` wrong-item; `differs` hand-ok, hand, visible-items, ability-active.
   - Its `sent`: A down 0, then E2, E3 and A down **all at 4 ms in one tick**, A up 8, ups at 12.
   - The second E press went out while the first E was still held (hold 8 ms). On one key no player can do that, and the game was never given a second E press. The probe explains it: only notches were limited to one per tick.
   - Cases 96 to 100 at 400 to 16 ms all end on E1, like the control.

`last` (LastItemEquipped) changes with the interval and is outside the signature. Example: wheel-2-p at 400 has last 1, at 30 ms last 0. That is because S never reached the hand at the fast gaps; see below.

### The wheel (NextWeapon, sent by a test for the first time)

- **wheel-2-p at 400 moves off the rifle**: P to S, then S to M (case 0 rows):
  - notch at 0 ms, pending S at 9 ms, S in hand 50 ms;
  - notch at 400 ms, pending M at 408 ms, knife in hand 450 ms.
- **All 72 wheel cases end on the knife (hand 2), and so do their controls.** That covers starts P, S and M, 2, 3, 5 and 8 notches, and gaps from 400 ms down to one frame.
  - With the knife in hand a notch does nothing: no pending item and no change. Cases 6, 12 and 18 have notches at 804, 800, 1201, 1601 ms and later.
  - So in this setup NextWeapon steps P, S, M and stops at the knife: no wrap, and the equipment is not on the wheel.
  - Whether the original wraps from the knife is not readable offline: NextWeapon has no script handler, and `GetNextItemForCycleMainWeapon`, bundle 92550, serves the gamepad's cycle. Since the control does the same, it is not a break by this run's rule.
- **A burst of notches inside a few frames ends where the same number of slow notches ends: on M.** Each notch is taken even at one frame. Case 5, notches at 0 and 4 ms: pending S at 8 ms, pending M at 12 ms, knife in hand at 54 ms. A second notch that comes while S is still pending (gaps up to 33 ms: cases 3-5, 9-11, 15-17) moves the pending item straight to M, and S never reaches the hand. At 50 ms and slower, S is in hand first, for 45 ms (cases 2, 14) up to 400 ms (case 0).
- Because the wheel saturates at the knife, a dropped third or later notch would not show. That only 2 notches from P were all counted is MEASURED; that 5 or 8 were all counted is not.
- From the splinter grenade in hand, one notch goes to the rifle at every gap (kit-e-n, hand 0, a round fired each).

### The three equipment actions in quick alternation (kit Soldier: E1 splinter, E2 stim, E3 flash)

| pattern | ends on, at all six gaps | notes |
|---|---|---|
| kit-e-c | E3 | ability-active 32 (the flash's) in all six |
| kit-n-e | E1 | ability-active 8 (the splinter's) in all six |
| kit-e-1 | the rifle | one round each, state 4 |
| kit-alt (E X C E) | E1 at 400, 100, 50, 30 and 16 ms | the one-frame case is the probe fault above |

None was thrown. The stim's charges did not change any end item (MEASURED; charges are not recorded).

### Not covered by switch2

Not reached:
- moving, Fire held and reload (18 cases);
- rows for cases 21 to 101;
- the timing of the knife's ability in the M-start cases.

Never in any run:
- the keyboard itself;
- Left Alt sprint;
- the other body;
- right after a purchase or a throw;
- other kits;
- pictures.

## 9. Run `switch3` (prepared December 2; nothing run)

### Probe changes (`mod/probe/item-switch.js`; `node --test tools/test-item-switch.cjs`: 20 pass)

- **The guard fault (switch2's stop):**
  - While the probe's own MoveForward axis is pushed, the key guard is off; the view guard stays.
  - Once the probe sets the axis back to 0, the key guard returns as soon as no movement key is down.
  - A key still down 250 ms (`AXIS_GRACE`) after that is taken as a player's, and the run stops.
- **One switch input per tick** (a notch or a switch press), as a player's:
  - releases that are due go out first;
  - a press sent late keeps its full hold;
  - a press of an action that is still held sends that release first and waits for the next tick.
  - This was switch2's case-101 fault. Intervals of 16 ms and slower are not changed.
- **New records:**
  - `moved-cm` per case: horizontal distance from the first input to the end of the inputs (`K2_GetActorLocation`, as in `mod/probe/ability-check.js` 254);
  - `start-held-ms`: how long the start item was held at the first input (for the knife's ability timing).
- **New word `run3`:** the conditions, 18 cases, `move`, `firehold` and `reload` × `ab`, `mash` × 400, 50 and 16 ms. Then `kit-alt` at 400, 100, 50, 30, 16 and 1 (6), and `wheel-2-m` and `wheel-5-m` at the same six gaps (12). 36 cases in all.
- **Fixture:** the stand-in's test axis now holds W (forward) or S (back) as the engine's does, and its body walks while the axis is pushed.
- **New tests:**
  - the probe's own movement is not taken for a player's key, and every moving case moves;
  - a player's key still down after the probe's movement stops the run within the grace;
  - no action is pressed while still held, and the one-frame kit-alt presses go out one tick apart and end on E1;
  - `run3` finishes 36 cases with the axis pressing its key, under the rows cap.
- **Against the probe as it was before:**
  - five tests fail: the run2 test stops exactly as switch2 did, the two guard tests fail, the overlap test fails, and `run3` is unknown;
  - fifteen pass.
- The view-turn test now turns the view in the warm-up. At 20 000 ms the stand-in's turn fell inside the 1.2 s recoil allowance after a shot, once the schedule moved by a few ms.
- Stand-in run: estimate 132 s, run at most 95 s, 6,175 rows. switch2 ran about 1.3 times slower than the stand-in (273 s for 102 cases, against 250 s for 120), so expect about 125 to 175 s.

### Command

The tag is unused: `logs/hands-off-switch3.txt` does not exist (checked December 2). Cap 240, silent, no pictures.

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag switch3 -Stages script:mod/probe/frame-cap.js:cap-240:2,script:mod/probe/item-switch.js:kit-soldier:8,script:mod/probe/first-aim.js:give-ar-heavy:3,script:mod/probe/item-switch.js:setup,script:mod/probe/item-switch.js:run3:240,script:mod/probe/item-switch.js:state:30,script:mod/probe/item-switch.js:collect,script:mod/probe/item-switch.js:cases-1,script:mod/probe/item-switch.js:cases-2,script:mod/probe/item-switch.js:cases-3,script:mod/probe/item-switch.js:rows-1,script:mod/probe/item-switch.js:rows-2,script:mod/probe/item-switch.js:rows-3,script:mod/probe/item-switch.js:rows-4,script:mod/probe/item-switch.js:rows-5,script:mod/probe/item-switch.js:rows-6,script:mod/probe/item-switch.js:rows-7,script:mod/probe/item-switch.js:rows-8,script:mod/probe/item-switch.js:rows-9,script:mod/probe/item-switch.js:rows-10,script:mod/probe/item-switch.js:rows-11,script:mod/probe/item-switch.js:rows-12,script:mod/probe/item-switch.js:rows-13,script:mod/probe/item-switch.js:rows-14,script:mod/probe/item-switch.js:rows-15,script:mod/probe/item-switch.js:rows-16,leave

Expected: about 5 minutes of stages, and the session about 7 to 8 minutes. 36 cases × 300 rows is at most 10,800 rows, under the 12,000 cap, so 16 row pages cover them all; empty pages answer `rows: []`.

### Usable when all of the following hold

1. 36 setup steps.
2. `setup` `missing` [] and roles P, S, M, A, D, E1, E2, E3.
3. The 8 warm-up steps all `reached` 1.
4. `state.why` "finished", 36 cases in `collect`, none skipped.
5. Every 400 ms case `settle-why` "settled", `restore.ok` 1, and `shot.rounds` >= 1 where tested.
6. The conditions acted:
   - every `move-*` case has `sent` axis [dir, 0] and `moved-cm` >= 100. That is a wide floor; the speed was not read.
   - every `firehold-*` case has `clips-after-inputs.P` below `clips-before.P`.
   - every `reload-*` case has a row with hand 0 (P) and `wstate` 6 before its first S press (`sent`).
7. `kit-alt` at 1: four presses, each one tick after the one before. No action is pressed again before its release.
8. Closed by the runner, saved settings restored, no crash folder newer than the run.

**Break, for this run:** a case whose `differs` or `breaks` is not empty while its 400 ms control holds. These are not breaks:
- weapon state 6 against 4 (the game's reload);
- a knife `ability-active` difference, when the case's rows plus `start-held-ms` show the bit came on at about 0.7 s of holding the knife (section 8).

A `firehold` or `reload` difference in `wstate` or `shot` is read against the rows before it is called anything.

## Unknown, after switch2

- What the owner did: which items, how fast, by key or wheel, and while doing what (moving, Left Alt sprint, firing, reloading, after a swap or a purchase, on which body). Also what "break" looked like: an empty hand, a gun that won't fire, a wrong or stuck animation. No run has reproduced it: 56 + 102 cases, no break.
- Whether the original's wheel wraps from the knife back to the rifle (native; not readable offline).
- Whether the engine's test input stands for the keyboard path (the input buffer, DefaultInput.ini 310-335 `BufferActions`, applies to both: INFERRED, not read in the image).
- What is drawn: no pictures have been taken in any switch run.
