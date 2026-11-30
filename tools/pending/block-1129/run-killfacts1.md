# Run killfacts1: judged against its written terms

Terms: tools/pending/block-1129/runs.json, entry "kit": "killfacts1".
Files read: logs/hands-off-killfacts1.txt, logs/runner-killfacts1.out (same lines as the session log tail), logs/runner-killfacts1.err (empty), logs/feel-killfacts1-script-1..6-kill-facts-*.json, logs/feel-killfacts1-feedback-1.json, logs/blackbox-killfacts1.bin (via tools/read-blackbox.py), tools/read-crash-dump.py list. No term asks for a picture; none was opened.

## Verdict

Every term holds. Decision on A for the round: **SAFE**, by the clause "elimination-rules 0": C = 0 at kill+0 and in-round-combat 1 at kill+0, but mode.elimination-rules = 0 (script 1 and kill+0).

## Terms

**Preamble (build, stages)**: session log 23:47:08.632 "(NativeLocal, v65): 34 setup steps ran in-game in 313 ms". Six script files present, labelled read, arm, read, read, report, stop. Script 3 reading.ms 13499, script 4 reading.ms 17250 (3,751 ms later). kill+0 reading.ms 8209, kill+1000 reading.ms 9216.

**Time** (not a limit): session log 23:46:27.781 start to 23:48:29.216 "runner finished", about 2.0 min.

**T0 (feedback gate)**: holds. Session log 23:47:38.298 "feedback-1: rounds 12 -> 6 ..." and 23:47:38.857 "damage feedback from the range setup (feedback-1): PASS - six hits told, the expected eight sounds in order, counters exact, no errors". See observation 1: the words are in the session log line about feedback-1, not as text inside feel-killfacts1-feedback-1.json (grep of the json for PASS/rounds finds nothing; its stopReason "duration", dropped 0).

**T1 (session)**: holds. Session log: 23:46:27.781 "session killfacts1 starting"; 23:47:08.632 "(NativeLocal, v65): 34 setup steps ran in-game"; 23:48:25.259 "game still running 30 s after leaving the range"; 23:48:25.589 "session killfacts1 completed with the game still running"; 23:48:29.068 "game exit code 0xFFFFFFFF at 23:48:25 (closed by this runner)"; 23:48:29.210 "saved settings unchanged". read-blackbox.py line 3: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading" (contains "exit path:", no "unhandled exception" anywhere in the output). read-crash-dump.py list: newest folder 2026-11-29 01:31:13, older than the run start 23:46:27.

**T2 (probe)**: holds. Script 2: armed true, why "", dummies-seen 1. Script 3 arm: why "kill readings taken", kill-dummy 0, kill-readings 2, kill-ms 8209, ended 9216; kill-readings[0].label "kill+0" after-kill-ms 0; [1].label "kill+1000" after-kill-ms 1007 (in 1000..1100). Script 5 report.counters: tick-errors 0, readings-dropped 0 (also cell-errors 0, poll-errors 0, scan-errors 0, polls 467, readings 5; errors []). Script 6: removed true, report.arm.active false, stopped.already true. The arm did not end by no-kill/range-check/time cap, so Q1, Q2, Q7 are read.

**T3 (readable)**: holds. In script 1 reading, script 3 kill-readings[0], script 4 reading, every listed cell is a value (no "error:", no "none" where a value is required): mode.name BP_ShootingRangeGameMode_C_2147480321, class "function BP_ShootingRangeGameMode_C()", elimination-rules 0 (kind "boolean"), round-state 4, in-round-combat 1, match-state "InProgress"; state.round-state 4, round-state-property 4, match-state-property "InProgress", num-teams 2; teams[0].alive-count and teams[1].alive-count numbers; dummy-pawns[0] local-role 3, is-dead 0, health number, kill-function "function"; dummy-player-state num-alive number, avatar-count 2, both avatars with is-dead, current-health, pawn, is-active; local-player-state num-alive 2 and avatars (2). Avatar 1's pawn is "none" in all three: that is a value of the pawn cell (the terms themselves expect it in Q2), not a read error. Script 5 counters cell-errors 0. No error cells to write down.

**Q1**: T = kill-readings[0].dummy-player-state.avatars[0].team = 1; dummy-pawns[0].team = 1. **C = kill-readings[0].teams[1].alive-count = 0.** By Q1 alone not SAFE (C < 1). Written down: C at kill+1000 = 0; script 1 = 1; script 4 = 1. Player team (team 0) alive-count 1 in all.

**Q2** (consistency check, not pass/fail): dummy-player-state (num-alive-kind "function" in all):
| reading | num-alive | active-avatar | av0 is-dead / is-alive / current-health / pawn / is-active / active-flag / last-living | av1 same |
|---|---|---|---|---|
| script 1 | 1 | ..._2147479097 | 0/1/100/Dummy_C_2147478737/1/1/1 | 0/0/100/none/0/0/1 |
| kill+0 | 0 | ..._2147479097 | 0/0/0/Dummy_C_2147478737/1/1/1 | 0/0/100/none/0/0/1 |
| kill+1000 | 0 | ..._2147479097 | 0/0/0/Dummy_C_2147478737/1/1/1 | 0/0/100/none/0/0/1 |
| script 4 | 1 | ..._2147479097 | 0/1/100/Dummy_C_2147477483/1/1/1 | 0/0/100/none/0/0/1 |

Consistent: at kill+0 no dummy avatar has current-health > 0 together with a pawn (av0 health 0 with pawn; av1 health 100 with pawn "none"), and C = 0, num-alive 0. Script 1 and 4: av0 health 100 with pawn, C = 1, num-alive 1. The inference (GetTeamAliveCount = 0x31311e0) is not contradicted here (still INFERRED). The second avatar has pawn "none", which the terms say makes UNSAFE likely; Q3 overrides it here.

**Q3**: script 1 mode.elimination-rules = 0 (kind "boolean"); also 0 at kill+0, kill+1000, script 3, script 4. **SAFE** (notifyTeamEliminated does nothing). mode.class: BP_ShootingRangeGameMode_C (name string "<<ASpectreMatchGameMode>>"); see observation 3.

**Q4**: script 1 and kill+0: mode.round-state 4, in-round-combat 1, state.round-state 4, state.round-state-property 4, mode.match-state "InProgress", state.match-state-property "InProgress". put-down-weapons 0. In-round-combat is 1, so Q4 alone is not SAFE. Control: round state 4 in script 1, script 3 (reading) and script 4 (reading), unchanged; also 4 at kill+0 and kill+1000. Holds (nothing else ended the round).

**Q5**: script 1 dummy-pawns[0]: local-role 3, is-dead 0, pending-kill 0, kill-function "function", kill-function-in 1; suicide-function "function". A is callable by this name. CanDie's match-state name test not read; match-state "InProgress" written beside it.

**Q6**: script 1 and kill+0: local-player-state num-alive 2, team 0 alive-count 1, local-pawn is-dead 0 (local-pawn BP_Spectre_Pawn_FT_C_2147479144, local-role 2). With C = 0 at kill+0 the player's team would be the surviving team (would matter only with elimination-rules 1).

**Q7** (written down): active avatar is avatar 0 (is-active 1, active-flag 1; avatar 1 is-active 0, active-flag 0) in script 1, kill+0, kill+1000 and script 4. Script 4 dummy-pawns: one pawn, BP_Spectre_Bot_ShootingRange_Dummy_C_2147477483, different from script 1's ..._2147478737; its avatar is BP_SpectreAvatarState_C_2147479097, the same avatar 0 again, as expected. Script 4: is-dead 0, health 100, dummy team alive-count 1. Baseline as expected.

**Decision on A**: SAFE, because elimination-rules = 0 (script 1 and kill+0). The other two SAFE routes do not apply (C = 0 at kill+0; in-round-combat 1 at kill+0), so with elimination-rules 1 this mode would have been UNSAFE. Not decided by this run: ProcessKillScore, NetMulticastBroadcastDeath, the double OnDeathBP, 0x31c51d0.

## Observations (not foreseen by the terms)

1. T0 names "logs/feel-killfacts1-feedback-1.json line PASS"; the PASS line and "rounds 12 -> 6" are in logs/hands-off-killfacts1.txt (23:47:38.298, 23:47:38.857), not as text in the json. Judged on the session log line about feedback-1.
2. At kill+0 and kill+1000 the dummy pawn reads is-dead 0 with dead-flag 1, and avatar 0 reads is-dead 0 with is-alive 0 and current-health 0: the "is-dead" cells stay 0 through the kill, while dead-flag/health show it. Avatar 0 stays is-active 1 / active-flag 1 while dead.
3. The running mode is BP_ShootingRangeGameMode_C (the terms expected JS_ShootingRangeGameMode, a JS_MatchGameMode); the object name carries "<<ASpectreMatchGameMode>>". INFERRED: the BP class is the range mode the terms meant.
4. Blackbox exit path reads "NOT OBSERVED: the process was killed ... without unloading", consistent with "closed by this runner" (exit code 0xFFFFFFFF); the term only asks for "exit path:" without "unhandled exception", so this does not fail T1.
5. Script 4 is 3,751 ms after script 3 (reading.ms 13499 -> 17250), and the kill happened 8209 ms after arm start (arm started 751), during hitsetup.
6. elimination-rules is 0 on the range mode, contrary to the terms' expectation that bundle 49711 sets it true and only deathmatch sets false: the first measurement says the range runs with elimination rules off.
