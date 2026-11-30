# deathfacts1: judged against its written terms

Terms: the deathfacts1 entry in tools/pending/block-1129/runs.json. All files are under logs/. "Kill-ms" means the facts report's kill-ms, 14226. That value comes from feel-deathfacts1-script-6-death-facts-collect.json, overview.report.kill-ms. Times written "+N" are row ms minus 14226.

**Verdict: every term 0 to 6 holds. Terms 7 and 8 are recorded as values only, not judged. The session was clean.**

## Term 0 (the gate for judging): holds
- hands-off-deathfacts1.txt 23:39:40.849 reads `feedback-1: rounds 12 -> 6`. At 23:39:41.659 it reads `damage feedback from the range setup (feedback-1): PASS`.
- 23:41:25.428 reads `feedback-2: rounds 12 -> 6`. At 23:41:25.955 it reads `(feedback-2): PASS`.
- feel-deathfacts1-script-3-hit-reaction-watch-collect.json has hits-count 6 and dummy-hits 6. Each of the 6 entries in `hits` has victim-is-dummy true. Exactly one, hits[5] at 13461, has kill true.

## Term 1 (the session): holds
- The log has these lines:
  - 23:38:30.743 `session deathfacts1 starting`
  - 23:39:09.697 `(NativeLocal, v65): 34 setup steps ran in-game in 296 ms`
  - 23:40:34.427 `reenter: second range entry completed its in-game setup`
  - `game still running 30 s after leaving the range` twice, at 23:40:28.321 and 23:42:19.565
  - 23:42:19.904 `session deathfacts1 completed with the game still running`
- `grep -c ENDED` on the log gives 0.
- `python tools/read-crash-dump.py list`: the newest folder is 2026-11-29 01:31:13. That is before the run started at 23:38:30, so no folder is newer than the start.
- Other lines, outside the term:
  - 23:42:23.369 `game exit code 0xFFFFFFFF at 23:42:20 (closed by this runner)`.
  - 23:42:23.432 `saved settings unchanged`.
  - runner-deathfacts1.err is 0 bytes.

## Term 2 (the facts probe): holds
- **script-1** (feel-deathfacts1-script-1-death-facts-start.json):
  - started true.
  - dummies-seen has 1 entry: dummy 0, BP_Spectre_Bot_ShootingRange_Dummy_C_2147474618, seen-ms 0.
  - names-not-found is `["on-anim montage-weight"]`. The term only asks for this to be written down.
- **script-6 overview.report:**
  - why "after the kill"; kill-dummy 0.
  - counters: sample-errors 0, scan-errors 0, tick-errors 0, rows-dropped 0.
  - samples 1047. The minimum is 0.8 x ended/16 = 0.8 x 16739/16 = 836.95, and 1047 is at least that.
  - sample-ms-max 2, which is below 16.
  - Also there: cell-errors 238 (see the observations) and rows 282.
- **dummies-seen** (script-6 overview.dummies-seen) has 2 entries:
  - dummy 0: seen 0, gone-ms 15810.
  - dummy 1: BP_..._2147473291, seen-ms 15810.
  - 15810 - 14226 = 1584 ms after the kill. That is within 1300 to 1800. The control death65b had 1497.
- **done true:** script-7 (page 1) has done true. Script-6 (page 0) has 209 rows and script-7 has 73, which adds up to the total of 282. Scripts 8 to 11 (pages 2 to 5) have 0 rows and done true. No rows are missing.

## Term 3 (the bone watch): holds
All values are from feel-deathfacts1-script-3-hit-reaction-watch-collect.json.
- frames 4499 / ended-ms 17999 = 0.250. The minimum is 0.20; death65b had 0.25.
- The kill hit, hits[5] at 13461, has montages-started `AN_Shared_Stand_Death_Forward02_3P_Montage` with after-ms 43. The allowed range is 0 to 600; death65b had 39.
- pawns has 2 entries. The second has at 14962, which is 14962 - 13461 = 1501 ms after the kill hit. The allowed range is 1000 to 3000.

## Term 4 (death status 4): holds
- feel-deathfacts1-death-status-4.json has remembered 1, passed-inside 1, calls 1, routine-calls 1, routine-rang 1, dropped 0 and pending 0.
- The call line is in the session log, not in the status file. At 23:41:36.443 it reads `call 1: ring=1 ... delay=47 ms outcome=the death routine ran and made the event call (the graph ran once, inside it)`.

## Term 5 (census and removal): holds
- feel-deathfacts1-overlap-census-1.json and -2.json both have image-table-range-world 0.
- The log lines at 23:39:47.822 and 23:41:39.587 both read `instances in the range world still on an image table: 0 (must be 0: holds)`.
- feel-deathfacts1-script-12-death-facts-stop.json has removed true.

## Term 6 (the control: montage and physics): holds
Dummy 0's rows come from script-6 and script-7.
- **Montage start:**
  - The +0 row (ms 14226) has any-montage 0 and montage -1.
  - The +33 row (ms 14259) is the first with any-montage 1, montage index 0 and montage-playing 1. Index 0 is the first entry in overview.montages, `AN_Shared_Stand_Death_Forward02_3P_Montage`, which is a Death montage.
  - Its montage-at is 0, and the start is 33 ms after kill-ms. The allowed range is 0 to 100.
- **Montage progress:**
  - There are 32 consecutive montage rows, from +33 to +528.
  - montage-at rises strictly in every row, from 0 to 0.496, in steps of 0.016. That is 31 consecutive rising rows, at least the 20 required.
  - death65b had 0 to 0.528.
- **Physics:**
  - physics is 0 in every row up to +528, and 1 from the +545 row (ms 14771). The allowed range is 450 to 900; death65b had 613 and death2 had 755.
  - It stays 1 in all 59 readable rows up to +1471.
  - At +1488 every cell is an error ("pending kill" / "invalid object"). At +1584 every cell is "none", because the body is gone. Neither row reads physics as 0.

## Term 7 (measured, not pass/fail)
**(a) Pose under the montage.**
- In all 32 montage rows, head-z is 68.1 and pelvis-z is 5.5.
- head-x/y = (-3.2, -2.9) and pelvis-x/y = (-8.6, -7.5) are also constant.
- No head or pelvis coordinate changes by more than 0.5 cm between rows, so the longest moving run is 0. The pose does not move under the montage, the same as death65b.
- The pose starts moving in the first physics row (+545: head-x 0.2, head-z 67.9). It keeps moving through the ragdoll rows until about +1300 (for example head-z 61.6 at +624 and -65 at +1136).

**(b) Values by phase.** Dummy 0 has 130 pre-kill rows, 32 montage rows and 59 ragdoll rows. Dummy 1 has 56 weapon-draw rows, from +1584 to +2463.

| column | pre-kill | montage | ragdoll | dummy 1 draw |
|---|---|---|---|---|
| pawn-dead | 0 | 0 | 0 | 0 |
| avatar-dead | 0 | 0 | 0 | 0 |
| dead-flag | 0 | 1 | 1 | 0 |
| hp | 100 to 20 | 0 | 0 | 100 |
| local-role | 3 | 3 | 3 | 3 |
| remote-role | 1 | 1 | 1 | 1 |
| fixed-tick-auth | 1 | 1 | 1 | 1 |
| collision-profile | PawnMesh3P | Ragdoll | Ragdoll | PawnMesh3P |
| mesh-yaw | 0 | 0 | -88 to -174 (varies) | 0 |
| anim-class (index) | 0 | 0 | -1 | 1 |
| montage-playing | none | 1 | none | 1 |
| montage-rate | none | 1 | none | 1.2 |
| montage-weight | none | error (function not defined) | none | error |
| tick-option | 0 | 0 | 0 | 0 |
| pause-anims | 0 | 0 | **1** | 0 |
| no-skeleton-update | 0 | 0 | 0 | 0 |
| update-rate-opt | 0 | 0 | 0 | 0 |
| recently-rendered | 0, then 1 from -4768 | 1 | 1 | 1 |
| rendered-flag | 0 | 0 | 0 | 0 |
| mesh-tick-on | 1 | 1 | 1 | 1 |
| anim-rate-scale | 1 | 1 | 1 | 1 |
| extra-0 (pawn+0x4f0) | **0** | 0 | 0 | **1** |
| extra-1 (actor+0x6c bit 0x20) | 0 | 0 | 0 | 0 |

**(c) Dummy 1's draw rows move.**
- head-z goes from 38.5 at +1584 to a highest value of 68.7, and ends at 68.1 at +2463.
- The longest run of consecutive moving rows is 24, at more than 0.5 cm per row.
- montage-at goes from 0.135 to 1.191 at rate 1.2.
- death2 had 80.3 to 69.3.

**(d) Candidate causes.** These columns differ between dummy 0's montage rows and dummy 1's draw rows:
- dead-flag (1 vs 0)
- hp (0 vs 100)
- collision-profile (Ragdoll vs PawnMesh3P)
- montage-rate (1 vs 1.2)
- **extra-0 (0 vs 1)**
- the montage and anim instance themselves

All other listed columns are the same in both, including local-role 3, fixed-tick-auth 1, tick-option 0, pause-anims 0, no-skeleton-update 0, update-rate-opt 0, mesh-tick-on 1 and anim-rate-scale 1.

**(e) Values recorded once** (script-6 overview.once):
- names-not-found: `["on-anim montage-weight"]`.
- extra-names:
  - mesh+0x100a: is-named 0
  - pawn+0x4f0: is-named 1, boolean
  - anim+0x600: is-named 0
  - actor+0x6c-bit-0x20: is-named 1, boolean
- name-kinds: on-anim montage-weight is "undefined". All the others are function, boolean, number or object.
- anim-members: BlueprintUpdateAnimation, AnimGraphNode_Slot_12, bIsDominantArmSlot, bActiveBody, SpectreInactivePose, InactiveFloat, bIsPlayingMontage, InactiveSpectreIdleAdditive, UpdateFlinch, ClearInactivityTimer, UpdateTurnOnSpot, UpdateLocomotion, UpdateADS.

## Term 8 (written down, not pass/fail)
- The term expected extra-0 to be 1 on the living dummy. On dummy 0 it is **0 in all 130 pre-kill rows** and stays 0 through the kill, the montage and the ragdoll.
- So this run cannot show extra-0 being written to 0 at the death: it was already 0 before the first hit.
- The respawned dummy 1 has extra-0 1 from its first row (+1584) through +2480. Its last row, +2496, reads 0. That is a single sample with montage "none", so it is not a change over time.
- INFERRED: something keeps pawn+0x4f0 at 0 on the first dummy of this range entry before any hit. It is set on the respawned one. Which writer does this is not read.

## Observations (not foreseen by the terms)
- The Death montage is **Forward02**. The death65b control named Forward01 (as quoted in the deathshow1 terms). So the montage chosen varies between kills.
- The +528 row is the last with the montage playing, at montage-at 0.496. Physics turns on in the next row (+545). With that row, collision-profile is already "Ragdoll" from +33, while physics stays 0 until +545.
- From the first physics row, pause-anims becomes 1 and anim-class becomes -1.
- pawn-dead (IsDead) and avatar-dead stay 0 after the kill, while dead-flag is 1 and hp is 0.
- The 238 cell-errors are all montage-weight: "function is not defined on type ABP_SpectreCharacter_3P_C". That is the same name that names-not-found lists.
- The watch has read-failures 1, with the error "GetTransform on invalid object". The facts row at +1488 is all errors on the pending-kill body. Both match the old body being removed between +1471 and +1584.
- `python tools/read-blackbox.py logs/blackbox-deathfacts1.bin` prints `exit path: NOT OBSERVED: the process was killed or terminated itself without unloading`. This matches the runner's close, but deathfacts1's terms do not ask about it.
