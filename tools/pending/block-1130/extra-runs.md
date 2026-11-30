# Two extra runs for block 1130: sprint with a rifle or sniper (sprintrifle1), and the first aim (firstaim1)

Written 2026-11-30. File-only: no game, launcher or runner was started, and no existing file was changed. The entries are
in `tools/pending/block-1130/extra-runs.json`; they have the same shape as `tools/pending/block-1129/runs.json`. Both
are on the build as it stands (v65, 34 setup steps, no patch). Tags: READ (a file and its line), MEASURED (a number
in a named log), INFERRED (my reasoning, and what it rests on).

New files:
- `mod/probe/first-aim-2.js`: a corrected copy of `mod/probe/first-aim.js`. The original file is unchanged.
- `tools/test-first-aim-2.cjs`: runs all 14 of version 1's tests against the copy, plus 6 new ones. `node --test`: 20 pass, 0 fail.
  Version 1's own test still passes 14 of 14.
- `tools/pending/block-1130/read-sprint-weapon.py`: reads sprintrifle1's sprint terms. On sprint1 it prints run 503.3,
  factor 0.8400, 12 usable rows and 'no gain' in all eight windows (MEASURED), which checks the reader against a known run.
- `tools/pending/block-1130/read-firstaim1.py`: reads firstaim1. It runs `tools/read-first-aim.py`, unchanged, on
  renamed copies, then prints the numbers the terms use. On aim2 it prints lag -4, -4, -4 (MEASURED), again as a check.

## What I read first

**The runner** (READ `tools/run-hands-off-session.ps1`):
- `script:` stages: lines 320-342 (line numbers corrected in the second reading; the runner has grown since). Stages are numbered in the order they are sent and saved as `feel-<Tag>-script-<n>-<file>-<word>.json`.
  After the reply the runner waits the given whole seconds. The word must match `[A-Za-z0-9._-]*`.
- `sprint`: lines 1634-1647. Four 4-second probes:
  - forward from 700 ms;
  - UseSprintHold pressed at 1700 and released at 2900;
  - out at yaw 0, back at yaw 180;
  - the two key probes also press RemoteThrowUtility;
  - a second use in the session adds `-2` to each file name.
- `reenter`: lines 2057-2071. Practice starts again. After the setup comes a pistol aim probe, `aim-reentry`, then 6 s.
- The saved-settings line: line 2120.

**first-aim.js** (READ):
- The give words: header lines 17-21. `give-ar-heavy` is BP_AR_Heavy_C; `give-sniper-boltaction` is BP_Sniper_BoltAction_C.
- `aimsoon-<x>` presses at 500, 2000 and 3500 ms after the word (lines 537-544).
- Each take lasts 5,600 ms and records a row on every frame.
- `collect` stops the take, gives the per-aim table and page 1; `collect-<n>` gives page n; `snaps-<n>` gives ten snapshots a page.
- The probe's give needs the setup's buying adapter (`global.localBuying`). It makes the buy button's own request and
  chooses the first offer and split index whose `GetShopWeapons` hands the weapon to the body in control (lines 485-494).

**Its header is out of date.** The header says the probe "has never run in the game". Versions of it did run:
- aim1 on 2026-11-28 ran `list`, `watch` and two gives (`logs/feel-aim1-script-*`);
- aim2 ran `give-ar-heavy`, `aimsoon-rifle:6` and `collect` (`logs/feel-aim2-script-*`; FIRST-PRINCIPLES.md 807-825).

aim2 is the rifle half of firstaim1, run on v60/32. Its result: the first aim was normal. The weapon finished at 225 ms and the
sight at 221 ms, three times (MEASURED).

## The fault in first-aim.js that would make the sniper half useless

MEASURED: in aim1 the sniper give was refused by the game. The reply in `logs/feel-aim1-script-13-first-aim-give-sniper-boltaction.json`:
- item-tag Store.Item.Sniper.BoltAction, split 0;
- weapons-by-body lists all nine weapons of the offer;
- returned false, and money 5,800 both before and after;
- taken false.

FIRST-PRINCIPLES.md 813 records "the sniper was not taken in hand". No reason was given there.

The reason, READ in the bundle:
- Every primary weapon offer in this range has nine weapons: the offered one first, then eight tier partners
  (`logs/feel-aim1-script-1-first-aim-list.json`).
- `GetShopWeapons` (43857-43866): a split above 0 hands `[Weapons[split], Weapons[0]]` to the two bodies. Split 0 hands
  out the whole list.
- So the offered weapon (index 0) reaches body 0 only with split 0. With every other split it goes to the **other** body.
- The price of split 0 (`GetPriceForShopItem` 43897-43949) is the sum of all nine weapons.
- With `FREEFORM_WEAPON_PRICES` (43364-43384) the sniper offer costs 15,700 (INFERRED from those lines).
- That is more than the 9,000 a range entry starts with (MEASURED: aim1 and aim2, money-before 9000).
- The rifle give works only because the heavy rifle is a tier partner (index 8) of the AR.Burst offer: split 8 costs 800 + 2,400 = 3,200,
  which matches the measured drop 9,000 → 5,800.

**The owner's own sniper was in the second body.** `logs/aim-watch-1.json`: weapon 5, BP_Sniper_BoltAction_C, appears with
body column 1 from 17,254 ms (MEASURED). That is the same body the pair purchase gives it to.

Version 1's give never looks at the other body unless that body already holds the weapon, and it never asks the price. So in any range entry its
`give-sniper-boltaction` buys split 0 and is refused (INFERRED for a fresh entry from the prices; MEASURED at 5,800).

**The fix, `mod/probe/first-aim-2.js`, version 2.** Only the give differs:
- It lists every offer and split that hands the weapon to either body (`candidates`, at most 12, in the reply).
- It prices each one with the game's own `GetRelativePurchaseDataForStoreItem` (44007) plus `GetPotentialRefundValue` (44065),
  against `GetSpendableAmountMoney`.
- It takes the first affordable split that gives the weapon to the body in control. If there is none, it takes the cheapest affordable split that gives it to the other body.
- After buying for the other body, it sends the body swap that version 1 already has: UseDualitySwap, after the 450 ms stillness check.
- If nothing is affordable it refuses and lists the candidates.

For the sniper this is split 1 at 5,500 (5,000 + 500 for the heavy shotgun that goes to body 0; INFERRED). The state lives in
`global.firstAim2`, so version 1 and version 2 do not dispose each other.

Test results (MEASURED, `node --test tools/test-first-aim-2.cjs`). The stand-in shop is built like the real catalogue:
- version 1 on the stand-in picks split 0 and is refused, as in aim1;
- version 2 buys split 1, sends the swap at 450 and 550 ms, and the sniper ends up in the body in control;
- the rifle comes out as AR.Burst split 8, 9,000 → 5,800, as measured.

What the test cannot show: the real game's price, refund and refusal, and whether the second entry really starts at 9,000. The run's
reply shows all four (`money-before`, `candidates`, `returned`).

Reader note: `tools/read-first-aim.py` would read a file named `first-aim-2-collect` as the word `2-collect`, so it
skips version 2's files. `read-firstaim1.py` works around this with renamed copies. For a give that swapped, the
version 1 reader prints only "held by the other body ...; swap scheduled". The purchase details are in the raw reply.

## Why the sniper is in the second range entry in both runs

The sniper could be bought in the same entry, after the rifle. That would go through the game's refund of the rifle pair
(`OnHandleShopPurchase` 43436-43446 calls `OnHandleRefundInternal` for a prior purchase of the same type: READ). What that
refund does to the two bodies' rifles I did not read (INFERRED: it takes them away), and that path has never run here. A fresh entry avoids it, and `leave,reenter` is a path many runs have already used. The cost is about 1.2 minutes per
run (INFERRED). The second entry also brings the runner's own pistol aim probe (`aim-reentry`), which is a free control.

## sprintrifle1

**Why `move` comes before the give.** sprint1's first sprint started where `move` had left the body. The room was measured from
there, so pass 1 starts on the same spot.

**The room in front of the body** (MEASURED, `logs/feel-sprint1-script-2/-7-sprint-facts-collect-0.json` and `logs/feel-sprint1-sprint-out.json`):
- In every one of sprint1's eight windows, speed drops from 503.3 to 0 at Fk+1650, which is 650 ms after the press.
- By then the body has travelled about 788 cm from Fk.
- The out recording stops at posX 1482 on the line posY -10284.3.
- So only the rows before the wall are speed data.

**Usable rows** (my rule, written into the reader): rows from Fk+1050 to Fk+2150 with fwd ≥ 0.707, up to but not including
the first row that is either below half the run speed or more than 5 % below the row before it.
- sprint1 by this rule: 12 rows, Fk+1050 to Fk+1600, in every window (MEASURED).
- Rifle and sniper (INFERRED): a slower run speed reaches the wall later, a sprint reaches it sooner, so about 10-14 rows.
- Pass 2 is run by the second body. In swap1 that body was 90 cm further along the same line (posX 783 against 693), so a few rows fewer.
- A window with fewer than 5 usable rows is 'not read'.

**Deciding, per weapon:**
- 'gain': at least 5 consecutive usable rows with speed above 1.02 × that window's own run speed. The run speed is the median of
  Fk+700 to Fk+999, before the press; it reflects the weapon's own factor, and max-speed/600 gives the factor itself. Window 1 or window 2 is enough.
- 'no gain': both windows have 5 or more usable rows, and none of them is above 1.02 × run.
- The sprint state, effect and tag must have come on (sprint1's T2-T4) for 'no gain' to mean anything.

**Outcomes:**
- A weapon gains: the game's sprint works on this build. sprint1's pistol result is then the pistol's own authored number
  (speed.md C3), and the player's sniper and rifle report is not explained by sprint speed.
- Neither gains: the fault is general (C1, C2 or C4).
- One gains and one does not: the non-gaining weapon has its own authored number.

Written down only: max-speed per row, the key windows, and the recordings' medians.

Script numbers and files are listed in the entry's first term. Time: about 4.5 minutes (INFERRED, from sprint1's 3.1 minutes, MEASURED).

## firstaim1

**First entry:** aim2's stages again on v65, with `list` before them and the snapshot pages and `dispose` after.

**Second entry:**
- the sniper by version 2, with 2 s for the swap;
- `aimsoon-sniper`;
- then `aim-again`, the plain aim word, once more with the same sniper, which by then is no longer new.

The swap timing is MEASURED in `logs/feel-swap1-swap.json` and `feel-swap5-swap.json`: the control rotation changes 535 ms after the swap's press. The probe sends the swap
450 ms after the give, so the body has changed about 1 s after the give. The aimsoon word comes about 2 s after the give and
first checks for 450 ms that the view is still. The first press is then about 1.8 s after the body changed; the owner's was 1.37 s
(aim-watch-1: 17,254 → 18,626 ms).

**The terms.** For each take, aims 1 to 3: weapon-done, sight-half, sight-full, lag (sight-full minus weapon-done), gap-largest,
and snap (half to full within 8 ms). The reference is the owner's recording, with the rifle's first aim at 216 ms against 375 ms, then
the third aim together; aim2 on v60 is the scripted control.

**Outcomes:**
- **A** (as corrected in the second reading, below): aim 1 with gap-largest at least 0.8 and sight-half at least 100 ms after aim 3's, while aim 3 has gap below 0.3. The late sight is there on v65 and reproduced.
- **B**: every aim with gap-largest below 0.3 and lag within ±20 ms. This cannot mean "gone": aim2 found nothing on the very build the owner recorded the
  lag on. So it means the probe's path does not reproduce a newly taken weapon. One part is new compared with aim2: the sniper reached through the
  other body, as the owner's was.
- **C**: a give or take fails its checks. That half decides nothing.

Time: about 3.5 minutes (INFERRED, from aim2's 1.6 minutes, MEASURED).

## Open issues

- first-aim-2.js has not run in the game. Its give uses two `ShopEconomy` statics (44007, 44065) that version 1 did not
  call; if either throws, that candidate is priced null, which counts as affordable, and the game's own refusal decides.
- The second range entry's starting money is not measured (INFERRED 9,000).
- The pair bought for the sniper also puts a heavy shotgun in body 0's hand. Nothing here reads that.
- In sprintrifle1's second entry, the first body stands roughly on the second body's line. A body in the way would look like a wall,
  and the usable-row rule treats it as one. Whether the bodies collide is not known.
- `read-first-aim.py` does not read `first-aim-2` file names (worked around, not fixed). The header of first-aim.js still says it never ran.
- The sniper reference was recomputed in the second reading (below).

## Second reading (2026-11-30)

File-only, as the first. Checked every stage against `tools/run-hands-off-session.ps1` and every word against the probes
themselves. Tags as above.

**Held (READ unless marked):**
- Script numbers in both entries' terms: correct. The runner counts every `script:` stage in send order (line 333) and names
  the file `feel-<Tag>-script-<n>-<file>-<word>.json` (334-335). So version 2's replies are `...-first-aim-2-<word>.json`.
- The second `sprint` saves under `-2`: lines 1638-1640 (`$script:sprintPasses`).
- `reenter`: the setup runs again and the runner's pistol probe `aim-reentry` follows (2057-2071). The range setup installs
  `mod/restore-local-buying.js` (`tools/range-setup-manifest.ps1` line 33), so the second entry has the buying adapter
  (INFERRED: as in every entry; no give has run in a second entry yet).
- Words: `list`, `give-<name>`, `aimsoon-<x>`, `aim-<x>` (`aim-again` is a take named 'again'), `collect`, `collect-<n>`,
  `snaps-<n>`, `state`, `dispose` all exist (first-aim.js 535-574). `collect` stops a take that still runs; the deciding
  per-aim table is computed from all rows in `collect` itself, so a page that a `collect-4` does not reach costs only rows,
  not a number of the terms. aim2: 1360 rows in 3 pages; 15 snapshots, so `snaps-1` and `snaps-2` (MEASURED).
- sprint-facts.js: `start`, `collect-<n>` (from 0), `stop` exist (66-81); it follows the body that is in control at `start`,
  and ends with 'the body changed' otherwise (221, 231), so pass 2's `start` after the swap samples the sniper's body.
- What the probes write to the game: the buy button's own request, the engine test input (AltFire, UseDualitySwap), and,
  during a take only, a pass-through wrapper on `LibJavascript.RequestAsyncLoad` that `stop` removes (first-aim.js 215-227,
  301-309). Every take stops by itself at 5600 ms through its 1 ms sampler; a held AltFire is released at stop; a swap press
  is released after 100 ms or by `dispose`. Nothing found that leaves an input pressed or a timer running into `leave`.
- The sniper's zoom-out is short enough for the probe's toggle check (450 ms after a release): in aim-watch-1 the field of view
  was back at 103 about 40 ms after the release at 20251 ms (MEASURED), so no false toggle-back press is expected.
- The readers: `read-firstaim1.py aim2` prints lag -4, -4, -4; `read-sprint-weapon.py sprint1` prints 503.3, 0.8400, 12 usable
  rows and 'no gain' throughout (MEASURED, rerun by the second reader).
- The price path: the game's own purchase handler calls the same `GetRelativePurchaseDataForStoreItem` (43451, in the purchase path, compared with GetSpendableAmountMoney at 43452) and in aim1
  refused split 0 by price, so the function runs in this standalone range (INFERRED from that refusal).

**Fixed:**
1. firstaim1 OUTCOME A could not recognise the owner's own sniper. Recomputed from `logs/aim-watch-1.json` (MEASURED, its rows,
   press = the right column going to 1): the sniper's first aim (17675 ms, body 1) had weapon-done 300, sight-half 267, sight-full
   300, gap-largest 0.875, so lag 0 and half to full 33 ms: no lag and no snap by the terms' rules. Its later aims: sight-half 100
   and 183, gap 0.065 and 0.069. The rifle's first aim: weapon-done 220, sight-half and sight-full 379, gap 1.0; second aim gap
   0.537; third 0.093. A now decides on gap-largest at least 0.8 with sight-half 100 ms or more after aim 3's (both owner's first
   aims meet it, aim2 does not); lag and snap are written down. B and 'between' follow; the N term carries the recomputed numbers.
2. firstaim1 G2 said script 12 would show 'player-active-before-start'. It cannot: `begin` replies before its 450 ms stillness
   check (first-aim.js 331-357); a stop shows in script 13's `why`. Reworded.
3. first-aim-2.js: a price that could not be read counted as affordable and the body in control came first, so one unreadable
   price would have bought split 0 of the nine-weapon offer again (the aim1 refusal). Priced candidates now come before unpriced
   ones. `tools/test-first-aim-2.cjs` has two new tests for it: 22 pass; version 1's test 14 of 14.
4. The runner line numbers above were stale; corrected.

**Still open (in addition to the list above):**
- The leave with the second body in control has not been measured: every earlier swap run (swap1) swapped twice and left from
  body 0. `LeaveMatch` is the controller's (INFERRED: the body does not matter). Both entries end that way.
- Run `sprintfacts2` (tools/pending/sprint/run.json, `mod/probe/sprint-speed-facts.js`) ran tonight at 00:17-00:20 on the same
  question (C1, C2, C3). Its result was not read here; sprintrifle1's MEANING should be read beside it.
- swap timings (535 ms) are as the composer cited them; not re-derived here.
