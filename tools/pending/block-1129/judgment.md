# Block 1129: the summary of ten judgments

Block of ten unattended sessions, 2026-11-29 23:35:15 to 2026-11-30 00:15:55 (logs/block-1129.txt). The terms are in tools/pending/block-1129/runs.json and were written before the runs. The per-run notes are tools/pending/block-1129/run-<tag>.md. All ten readers returned a judgment: none returned nothing. All ten sessions were clean by their session terms: the runner closed the game (0xFFFFFFFF), every blackbox prints 'exit path: NOT OBSERVED' with no unhandled exception, and the newest crash folder is 2026-11-29 01:31, before the block.

Nothing below is called fixed. Inferences are marked INFERRED.

## Runs by deciding terms

- **All deciding terms hold:** deathfacts1, deathpics1, killfacts1, flinch2, asmsetup2, asmrecon2.
- **The labelled deciding term holds, but other terms fail:**
  - deathshow1: term 6 (DECIDING) holds. Terms 2 and 8 fail, so its outcome (a), which needs 2 to 9, is **not** met.
  - deathshow2: term 3 (DECIDING) holds and its outcome (a) is met. Terms 2 and 8 fail.
  The deathshow1 and deathshow2 readers both reported decidingTermsAllHold true. That is right only for the term each run labels DECIDING.
- **A deciding term fails:**
  - sprint1: T5 fails (speed). K1 is undecided, case (c).
  - flinch1: T3 (b) fails (no bone movement). This is the outcome the terms foresaw as (2).

## (1) Sprint: which link fails (sprint1)

**What was measured**
- The game grants sprint. T1 holds in script-2 and script-7: GA_SprintAbility is 'hold' and GA_SprintToggleAbility is 'toggle'.
- T2 holds: the ability and the machine are active from Fk+1000 to Fk+2150.
- T3 holds: machine-state reads 'sprinting' over many consecutive rows.
- T4 holds: 96 'sprinting' rows per pass, each with sprinting 1 and sprint-effects 1.
- T6 holds: sprint is released on time.
- **T5 fails.**
  - In the sprinting rows the speed is 503.3, then 0, and never above 508.3.
  - The sprint-out and sprint-out-2 recordings have a median of 503.3 over 2200 to 2900 ms.
  - I re-read logs/feel-sprint1-script-2-sprint-facts-collect-0.json and script-7 collect-0. Column max-speed is 504 in all 400 of 400 rows in each file. The highest speed in any 'sprinting' row is 503.3.
- K1 is case (c): Vs = Vk = 503.3. Sprint fails without the second action, so K1 decides nothing.
- K2 does not name RemoteThrowUtility as a blocker: block-sprint is 0 and the state stays 'sprinting'.

**What the terms say it means.** The failing link is the speed. Every link before it holds: grant, activation, state machine, tag and effect, release.

**What stays open**
- Why max-speed never changes. The facts' once.speed reads max-move-speed 600 and current-max-speed-modifier 0.84. INFERRED: the sprint state never changes the modifier. This was not read.
- Every probe walks into an obstacle at about 2385 ms: out runs stop at posX 1482, back runs at posX 693.1. So T6 and most of the 2200 to 2900 median windows measure a stopped body. The free stretch from Fk+1000 to Fk+1600 is still 503.3 throughout.

## (2) The dummy's death as it is today (deathfacts1, deathpics1)

**deathfacts1**
- Terms 0 to 6 hold, so the death65b control reproduced.
- The Death_Forward02 montage starts at +33 ms. montage-at rises from 0 to 0.496 over 32 rows (+33 to +528).
- Physics comes on at +545 and stays 1.
- The second watch pawn appears at +1501. Dummy 1 appears in the facts at +1584.
- Term 7 is measured only. There are 0 moving rows under the montage: head-z stays 68.1 and pelvis-z 5.5. Dummy 1's weapon-draw rows do move, with a 24-row run (head-z 38.5 to 68.7).
- Term 8 is written down only: extra-0 is 0 on the living dummy 0 in all 130 pre-kill rows. The term expected 1.

**deathpics1**
- Every term holds. Seven pictures were taken at 100, 304, 500, 653, 803, 1001 and 1301 ms. None was more than 50 ms late, and all frames are distinct.
- Physics is 0 at 100 to 500 ms and 1 from 650 ms. The Death_Forward04 montage is named at 100 to 500 ms only.

**What the pictures show.** I opened logs/shot-deathpics1-001 to -007.png.

| Picture | Time | What it shows |
|---|---|---|
| 001 | 100 ms | The dummy standing upright, rifle held across the body, feet apart. |
| 002 | 304 ms | The same standing pose as 001. |
| 003 | 500 ms | The same standing pose as 001. |
| 004 | 653 ms | First change: the body leans to its left, the arms drop, and the right knee bends. |
| 005 | 803 ms | Bent over and lower, the legs buckling. |
| 006 | 1001 ms | On its knees, the upper body low. |
| 007 | 1301 ms | Lying on the floor. |

The kill-feed band (player and Bot 1) is on screen in every picture. The HUD is unchanged.

**Readers checked against each other.** They agree:
- deathfacts1 has 0 moving rows during the montage.
- The pictures show the same pose at 100, 304 and 500 ms, while the montage is named and physics is 0.
- The body moves only once physics is on.

What the terms say this means: with today's build (Role 3) the death montage plays on the clock, but the pose is frozen. The visible fall is the ragdoll.

**What stays open:** which cause freezes the pose. The candidates are named in deathfacts1 term 7(d): dead-flag, hp, collision-profile, montage-rate, and extra-0.

## (3) Would the game's own kill end the round? (killfacts1)

**What was measured.** Every term holds.
- At kill+0: the dummy team's alive count C is 0, num-alive is 0, round state is 4 and in-round-combat is 1.
- elimination-rules is 0 (boolean) in script 1 and in every later reading. The mode class is BP_ShootingRangeGameMode_C.

**What the terms say it means.** Decision A is SAFE by elimination-rules 0: notifyTeamEliminated would not end the round on the first kill. Without that flag it would have been UNSAFE, because C was 0 and in-round-combat was 1.

**What stays open**
- This is the first measurement of elimination-rules. The terms expected 1 (bundle 49711).
- The terms name JS_ShootingRangeGameMode. That it is the same mode as BP_ShootingRangeGameMode_C is INFERRED.
- The terms say this run does not decide A's other effects: ProcessKillScore, NetMulticastBroadcastDeath, the double OnDeathBP, and 0x31c51d0.

## (4) The death animation with a client copy's Role (deathshow1, deathshow2)

**Did the candidate act?** Yes, in both runs.
- deathshow1, script-7: writes 1, and deaths[0] has role 3 then 1. Facts local-role is 1 from the kill row to 16722 (T4 holds).
- deathshow2: facts local-role is 1 in 808 of 808 dummy-0 rows (T4 holds).

**The deciding movement holds in both runs**

| | deathshow1 (Role 1 from the death) | deathshow2 (Role 1 from the start) |
|---|---|---|
| Montage | Death_Forward05, first row +49 ms | Death montage at +33 ms |
| montage-at | rises 0.017 to 0.704 over 44 rows | rises 0.004 to 0.708 over 45 rows |
| Consecutive rows moving more than 0.5 cm | 43 (14275 to 14946) | 43 |
| head-z | 68.1 to 11.3 | (not restated by its reader) |
| Physics on | +753 ms, the row after the montage ends | +753 ms, in the next row |
| Damage on the living dummy | (not asked) | steps 91/82/72/46/20/0, as in the control (term 3, DECIDING, holds) |

The two runs agree, and the control (deathfacts1) had 0 moving rows. deathshow2's outcome (a) is met: by its terms, the cause of the frozen death is the Role.

**Failed terms, not softened**
- **Term 2 fails in both runs:** deaths-seen is 2, against 1 asked. A second adapter OnDeathBP comes at 14958 with graph-ran-in-call 1, so the graph ran inside the adapter's call under Role 1. The terms give this no meaning.
- **Term 8 fails in both runs:** the script-4 watch has 1 pawn, against exactly 2 asked. The facts' dummies-seen does list a dummy 1: at +1604 in deathshow1 and +1599 in deathshow2. lingering-dead is 1 in both.

**What the terms say these mean**
- deathshow1's outcome (a) is not met, because terms 2 and 8 fail.
- Outcomes (e) and (e') occur: the range did not remove the old body under Role 1. No setup step may use this order until the removal is read.

**What stays open**
- Why the corpse is not removed. The candidate cause in the terms (DestroyActor or the life-span timer refused for a non-authority actor) is INFERRED and not read.
- The double death call.
- INFERRED: term 8 may fail because the watch stays on the lingering body, not because the respawn is missing.
- In deathshow2 the respawned dummy's weapon-draw pose froze once its Role became 1.

## (5) Does the dummy flinch? (flinch1, flinch2)

**flinch1 (Role 3): T3 (b) fails, a deciding term**
- The flinch montage AN_Shared_Flinch_Backward_3P_Montage starts 0 to 1 ms after each of the five non-killing hits, so (a) holds.
- (b) fails: 0 moving rows in every window, and every post-600 value is 0 cm.
- This is outcome (2): the montage is started but not shown.

**flinch2 (dummy at Role 1 through the client copy): every deciding term holds**
- The same montage starts at 1, 1, 1, 0 and 0 ms after the hits.
- Runs of consecutive moving frames: 7, 7, 6, 9 and 10.
- Post-600 maxima: 7.8, 8.36, 6.95, 8.9 and 9.69 cm.

**What the terms say it means.** Outcome (a): the flinch is the Blueprint's own. It shows when the dummy takes the client branch, and the Role 3 server branch hides it.

**What stays open**
- Under Role 1 the idle dummy drifts: idle-600-max is about 2.6 to 2.9 cm, against 0 in flinch1. The drift stays below the movement rule.
- flinch2's watch also saw only one pawn. That is written down there, not failed, and it matches deathshow1 and deathshow2.
- The death montage differs between runs (Forward01 to 05). INFERRED: it is picked at random.

## (6) The kit-machines setup step (asmsetup2)

**Every deciding term, T0 to T9, holds**

| Term | What it covers | Numbers |
|---|---|---|
| T0 | Session and kits | 35 setup steps; all 3 kits walked |
| T1 | Script 4, the adapter | proven:: v2; the three keys seen 1 and started 1, first row 0 ms after seen; errors empty |
| T2 | Script 5 values | once-values 10/1, 6/1.5, 1/14 |
| T3 | The field | winding-down +9001 (9101 ± 250), gone +1103 (1000 ± 250) |
| T4 | The sphere | +500, +6001, +1500 |
| T5 | The dome | +1000, +14102 (13998 ± 250); shield-collision 0 |
| T6 | Loop sounds | AR_DistortionField 1/1; Vanguard_Tertiary_ShieldRecall 1/1 |
| T7 | Script 9, second entry | fresh install, seen 0, started 0 |
| T8 | Session end | both census lines 0; clean exit lines |
| T9 | Cost of the look | mean 0.01 ms (400 looks, script 8) and 0.008 ms (400 looks, script 10, worst 2, over-2 0), against at most 0.5 |

**What the terms say it means.** The patch tools/pending/v65-actor-state-machines-setup.patch stays and is not reversed.

**What stays open: the patch is not in the working tree now**
- The block script took the patch out by design: logs/block-1129.txt reads '0:15:55.14 patch taken out' (run-block.cmd line 68).
- A read-only check now: `git apply --check` (forward) passes, which agrees that the patch is not applied. The asmsetup2 reader's reverse check failed for the same reason.
- To keep the patch, as the terms say, it has to be applied again.
- Written down: Momentum_LightningBall played 1, 0, 1, 0 (written down only). The blackbox shows a 124 ms hitch during the second entry's setup.

## (7) The Glare Burst repeat (asmrecon2)

**What was measured.** Every deciding term holds.
- C1: without the adapter, the drone stays at 'none' for about 18.85 s (span INFERRED).
- C2: with the adapter, started 1 and errors empty. rows[0] comes 2 ms after the drone is seen.
- R1: the drone goes charging-up, flashing, flying-off and gone, with gaps of 1299, 1000 and 1700 ms. All are inside their bands. life-on is false before flying-off and true at it.
- R2 holds by its letter: Recon_ChargeFlash was asked 1 time.
- C4: removed true. C5: clean.

**What the terms say it means.** glare-burst gets proven:'asmrecon2' in the candidate and the step file. That is a change to a file the build loads: a patch, and a run, both still to come.

**What stays open**
- Both drone loops, Recon_ChargeFlash and Recon_ChargeFlash_Fly, were asked but played 0 and were silent 1. R2 does not ask that they play.
- The glare burst left the dummy's health and tags unchanged (91 to 91).
- Script 14 and script 15 disagree on the shut-down gap by 49 ms (1749 against 1700). Their clocks are 700 ms apart.
