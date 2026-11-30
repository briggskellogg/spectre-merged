# rangefacts1, judged by the letter of its terms

Terms: `tools/pending/block-1130/runs.json`, element 0 (`-Tag rangefacts1`). Session: `logs/hands-off-rangefacts1.txt`
(00:21:35.754 to 00:24:00.125), `logs/feel-rangefacts1-*.json`, `logs/blackbox-rangefacts1.bin`, `logs/block-1130.txt`.
No `logs/shot-rangefacts1-*.png` exists; no term asks for a picture. Every number below is MEASURED in the file named,
unless marked READ or INFERRED. Nothing was changed but this file.

## Verdict per term

| term | verdict | numbers (file, field) |
|---|---|---|
| 0 runner / build | holds | Expected count written down before the block: 34 (rangefacts.md line 204, "Later the same night (00:17) ... expected to run 34 steps"). Transcript line 11: "34 setup steps ran in-game in 312 ms"; blackbox marker "lifecycle range 34/34". One range entry, one 'leave' (line 54). Nine script files saved under the names the term lists (lines 20-52). Both swaps wrote `feel-rangefacts1-swap.json` (lines 44, 48). The runner patch was committed at 00:21:19 (9476c41), 16 s before the series started at 00:21:35 (`logs/block-1130.txt`). The command had no -MatchExperiment. |
| Time | written down | 00:21:35.754 to 00:24:00.125 = 2 min 24 s, against about 5 min INFERRED. This term sets no limit. |
| S0 safety | holds | Line 1 'session rangefacts1 starting'; line 11 '34 setup steps' (as written down); line 17 'gate result: arrived; body swapped: True'; lines 45 and 49 'probe swap: 1 rows, ended by: duration'; line 62 'game still running 30 s after leaving the range'; line 64 'completed with the game still running'; line 67 'game exit code 0xFFFFFFFF at 00:23:56 (closed by this runner)'; line 76 'saved settings unchanged'. read-blackbox: 'exit path: NOT OBSERVED: the process was killed or terminated itself without unloading', with no 'unhandled exception'. read-crash-dump list: the newest folder is 2026-11-29 01:31:13, older than the run's start. git status now: only `M FIRST-PRINCIPLES.md` plus untracked files that are not this block's and that the build does not load (mod/probe/first-aim-2.js, tools/test-first-aim-2.cjs, block-1130 extra-runs.*, read-*.py). The game did not end during script 6. |
| R0 readability | holds | All 14 feel files parse as JSON and have no top-level 'error'. Script 1 and script 9: word 'read', version 1, pawns 3. Script 2: started true. Script 6: acted true. Scripts 3 and 5: word 'collect'. Script 7: word 'report'. |
| F1 facts | holds (written down; every expectation met) | See the F1 table below. Expected and found: human body ..9144 holds-input 1; inactive body ..9418 holds-input 0; both bodies role 2; dummy role 3. Dummy controller BP_Spectre_AIController_Dummy_C_2147479120: is-ai 1, is-spectre-ai 1, brain BehaviorComp (UBehaviorTreeComponent), brain-is-tree 1, brain-running 1, a blackboard (UBlackboardComponent). No member value begins with BT_ or BB_; one member is `[BotDummyBehavior - <<UBehaviorTree>>]`. |
| F2 dummy and spawner | written down | spawner BP_ShootingRange_BotSpawn26_2; move-flag 0 (boolean), strafe-flag 0 (boolean); set-move-kind 'function'; move-button BP_ShootActivateButton_Small2; strafe-button 'none' (the range's own strafe control is absent in this world); arrays: PathNodes length 2 (Actor_1, Actor2), BotLoadout 1 (BP_AR_Standard_C), five others 0, one component array 4. |
| F3 mode | written down | class BP_ShootingRangeGameMode_C; min-players-call 1 (kind function), min-players-field 1, max-players-field 1, min-players-pie 1, num-players-field 1, num-players-call 1, num-bots-field 1 (number), max-bots-field 5 (number), match-state 'InProgress', round-state 4. Call and field are equal and 1, so by the term "the range's own defaults lowered it". |
| F4 matchfacts A | written down | defusal.loaded BP_DefusalGameMode_C, load-ms 10; min-players 6, max-players 6, min-players-pie 1, waiting-to-start-seconds 120, delayed-start 0, round-timers {SponsorSelection 30, RoundPreparation 40, RoundCombat 120, RoundPostCombat 8, PutDownWeapons 1, StartVODelay 1}, max-rounds-per-role 7, max-rounds-per-match 14, max-bots 5, player-controller-class BP_SpectrePlayerController_C, game-state-class BP_DefusalGameState_C. Also max-overtime-cycles 4, max-num-teams 2, max-players-per-team 3, elimination-rules 1. registry.reachable 0, why "no asset registry helper class in script". |
| F5 census and movement chain | census counts not read; movement chain written down | census.reachable 1; behavior-trees and blackboards are error cells, both "TypeError: An array is required to set ArrayProperty Results", so the census question is 'not read'. movement-chain.class USpectreMovementComponent; is-a: character-movement 0, pawn-movement 1, nav-movement 1, movement 1, actor-component 1, floating-pawn-movement 0, projectile-movement 0; super-classes-kind 'function'; super-classes UPawnMovementComponent, UNavMovementComponent, UMovementComponent, UActorComponent, UObject. |
| M1 switch ran | holds | Script 2: call 'made', changed 1, flag-before false, flag-after true, timer-running 1, errors []. Script 4: restore.called 1, restore.to false, restore.put-back 1. Script 5: flag-now false; ended.moving.why '10 s recorded'; ended.after.why '3 s recorded after stop'; timer-running 0; tick-errors 0. |
| M2 dummy (DECIDING) | (a) WALKS | Script 3: moving.max-from-first-cm 1180 (>= 100); statuses {0: 1, 3: 49}; rows: x moves on every 200 ms sample from 202 to 9803 ms (49 consecutive moving samples; the smallest step is 5 cm at 5203 to 5403 ms, the turn), from -800 to -1980 and back to -409, y between -8870 and -8900. path-cm 3604. |
| M3 after stop | STOPPED | Script 5 after-stop: last-second-cm 0 (< 10); 15 rows from 11997 to 14799 ms, all at (-1330, -8897), statuses {0: 15}; end-from-start-cm 531 = at-stop-from-start-cm 531, so not RETURNED. |
| E0 candidate | holds | Script 6: acted true, ok 1. |
| E1 other body (DECIDING) | (a) move-code 2, kind 'number'; outcome (c) STILL | Script 6 move-code 2, move-code-kind 'number'. Script 7 summary.max-from-first-cm 13 (< 30); all 30 rows status 3 and possessed 1. Rows: 431 to 418 in the first 100 ms, then (418, -8930, 62) for all of the remaining 29 rows; the speed column repeats 0, 171, 171, 171. summary.last-to-goal-cm 262 (goal [196, -9068, 1], path 8 points, 2064 cm, partial 0). (d): during.possessed 1; pawn-player-state BP_SpectrePlayerState_C_2147477560 (the spawned one); owning-player-state ..80210 (the player's); team 0; input 'none'; next-uncontrolled ..9418 (this body); player-array 3 (before 2); spawned-player-state ..77560; steps spawn, stop-logic-before, possess, stop-logic-after, move (value 2), all ok 1; errors []. |
| E2 release (DECIDING) | fails: controller-gone 0 | Script 7 released.why '3 s recorded'; released.check: no-controller 1, alive 1, player-same-body 1, **controller-gone 0**, player-array-as-before 1, owner-as-before 1, pawn-player-state-as-before 1; owning-player-state-as-before 1, team-as-before 1. Steps stop-movement:1, unpossess:1, destroy-controller:1, destroy-left-player-state:1, owner-put-back:1. Script 8 check-now (at 5246 ms): the same values, controller-gone 0. Script 9 (MEASURED) still lists the spawned controller BP_Spectre_AIController_Dummy_C_2147477561 in ai-controllers with pawn 'none', player-state 'none', brain BehaviorComp. The body itself is as before on every other value. Second reading: spawned-player-state was not 'none'. Script 9 mode.players has length 2, the same as script 1, and the spawned state is not in it; ai-controllers.count is 2 (see L1). `controller-gone` is `UJavascriptLibrary.IsPendingKill(ai)===true` (READ mod/candidate/other-body-ai-move.js 174). |
| E3 swap still works | undecided | Both 'probe swap' lines end by 'duration' (lines 45, 49). `feel-rangefacts1-swap.json` (the second swap) has 1 row (total 1), at 0 ms: posX -687.5, posY -9200.5. That is the human body's position in script 9 (-687, -9200). It has no rows from 1500 to 3300 ms and none after 5000 ms, so the position test cannot be made. The swap's four inputs were sent (702, 802, 3402, 3501 ms; errors []). `feel-rangefacts1-after-swap.json`: possessed true on BP_Spectre_Pawn_FT_C_2147479144, which is script 9 local.human ..9144, so the same body as before the swaps. The term's joint conclusion does not apply: E1 did not move the body and E2 fails. |
| L1 last reading | fails: one difference | ai-controllers.count 1 then **2** (the leftover controller ..77561, see E2). mode.players length 2 then 2. The inactive body ..9418 has controller-property 'none' and holds-input 0. The dummy's move-flag is 0. Not asked, also changed: mode.num-bots-field 1 then 2. Positions: ..9418 x 431 then 418; dummy (-800, -8870) then (-1330, -8897). |
| MEANING | see below | |
| Written down | see below | |

### F1 table (script 1; script 9 differs only where L1 says)

| field | ..9418 inactive body | ..9144 human body | ..8737 dummy |
|---|---|---|---|
| class | BP_Spectre_Pawn_FT_C | BP_Spectre_Pawn_FT_C | BP_Spectre_Bot_ShootingRange_Dummy_C |
| role / has-authority | 2 / 0 | 2 / 0 | 3 / 1 |
| team / alive | 0 / 1 | 0 / 1 | 1 / 1 |
| controller-property | none | BP_SpectreShootingRangeController_C_..80216 | BP_Spectre_AIController_Dummy_C_..79120 |
| controller.class, is-ai, is-spectre-ai | none | BP_SpectreShootingRangeController_C, 0, 0 | BP_Spectre_AIController_Dummy_C, 1, 1 |
| brain / brain-class / is-tree / running | none | none / none / none / none | BehaviorComp / UBehaviorTreeComponent / 1 / 1 |
| blackboard | none | none | UBlackboardComponent ^AAcKJDBIs... |
| members, BT_/BB_ values | none | none | none by prefix; BotDummyBehavior (UBehaviorTree) |
| ai-controller-class | AAIController | AAIController | none |
| pawn-player-state | none | ..80210 | ..79119 |
| owning-player-state | ..80210 | ..80210 | ..79119 |
| owner-is-bot | 0 | 0 | 1 |
| input-proxy | FixedTickInputProxy | FixedTickInputProxy | FixedTickInputProxy |
| input / holds-input | none / 0 | USpectreFixedTickInputComponent / 1 | none / 0 |
| movement-class | USpectreMovementComponent | USpectreMovementComponent | USpectreMovementComponent |
| abilities.count / swap-names | 15 / GA_Swap_C_..80154 | 15 / GA_Swap_C_..80003 | 10 / GA_Swap_C_..79092 |

mode.players[*].player-name are error cells: "TypeError: function is not defined on type 'BP_SpectrePlayerState_C'" (2; no term asks for them).

## MEANING, as the terms give it

- Stage 1. The registry is not reachable, so the map path comes from another route (A2). F3: call and field are both 1. That does not show whether GetMinPlayers() reads the field (INFERRED: equal values cannot separate the two), so the field write is not shown to be a stand-in that works. Defusal min-players is 6. Defusal max-bots is 5, not 0.
- Stage 2. M2 (a) WALKS: the range's own spawner moves the Role 3 dummy by an AI move. E1 (c) STILL: an AI MoveToLocation on a Role 2 player body is accepted (code 2, status 3) but the body does not follow (13 cm). The terms say "M2 (b) or E1 (c): route 1 is closed for fixed-tick bodies and the remaining route is new wiring". As measured, it is closed for the player body at Role 2, not for the Role 3 dummy.
- Stage 7. The census count is not read (error cell). A tree among the dummy controller's members (BotDummyBehavior, UBehaviorTree, run by a UBehaviorTreeComponent with brain-running 1): by the terms, trees ship and load in this client. M2 (a): a bot body can walk standalone. num-bots-field 1, max-bots-field 5.

## Written down, not pass/fail

- `logs/console-rangefacts1-end.txt`: 2 bytes; the runner says "1 lines saved". No assertion or getOwnerController line.
- Defusal load-ms: 10 in script 1, 0 in script 9 (already loaded, INFERRED).
- cost-ms in script 1: pawn-scan 1, dummy 0, local 0, mode 0, ai-controllers 0, movement-chain 0, census 0, defusal 10, registry 0, total 12. Script 9: pawn-scan 0, defusal 1, total 2.
- Blackbox: 14546 simulation frames, mean 4.19 ms, max 95.7 ms. 4191 exceptions reached structured handling (asmsetup2 7958, flinch2 7084, by the same reader). The last ones are at +99.1 s and after, which is after "command recoverystop" at +99.0 s.

## What the terms did not foresee

1. The swap probe recorded 1 row in each swap stage. The ten other 'probe swap' lines in logs/hands-off-*.txt record 59 to 65 rows. The stage still ended by duration at 6202 ms with its inputs sent. Why it recorded one row is not read. Because of it, E3 cannot say whether a swap happened in either stage.
2. K2_DestroyActor on the spawned controller returned without error (destroy-controller ok 1), yet the controller was not pending kill 2.2 s later. It was still listed in script 9, about 18 s later, with its brain. Its player state was destroyed, and player-array went back to 2. mode.num-bots-field went from 1 to 2 and stayed. Leaving the range ended the world 0.5 s after script 9; the game ran 30 s more and was closed by the runner without a crash folder.
3. E1's body moved 13 cm in the first 100 ms: x 431 to 418, which is where the gate walk had stopped it before the aim step (feel-rangefacts1-gate.json trail 3090 ms: 418; 4114 ms: 431). It then stood still while the speed column cycled 0/171.
4. The dummy's speed column (2369 to 2492 in the first second, then 8682 to 8718) does not match its positions. The positions give about 370 to 400 cm/s (73 to 80 cm per 200 ms). The column's unit is not read.
5. Commit 1281e40 (00:27:51, 57 s after the series ended at 00:26:54) changed tools/range-setup-manifest.ps1, tools/test-range-setup-manifest.ps1, tools/test-range-leave.cjs and mod/restore-local-navigation.js. That commit is block-1129's 35-step setup, made by the lead (INFERRED from its message), not by this session. It came after the block, so the git status line of S0 is judged on the tree as it is now.
