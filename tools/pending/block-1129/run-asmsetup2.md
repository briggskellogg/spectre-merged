# asmsetup2: judged against the terms in tools/pending/block-1129/runs.json

Session: logs/hands-off-asmsetup2.txt, 00:04:56.837 to 00:10:30.234 (2026-11-30). Verdict: every term T0 to T9 holds. Per the preface term, the patch stays.

## Preface (patch, script order)
- The patch was applied before the run: this cannot be read in the session files. INFERRED from the results: script 4 and script 9 report version 2 and word "proven::".
- Current working tree (read-only check, `git -c core.autocrlf=false apply --check -R tools/pending/v65-actor-state-machines-setup.patch`): the check FAILS ("patch does not apply" for tools/test-range-setup-manifest.ps1:88, tools/test-range-leave.cjs:15, tools/range-setup-manifest.ps1:101, mod/restore-local-navigation.js:24). So the patch is not cleanly applied to the working tree as it is now. INFERRED: it was reversed after the run, or those files changed since. I did not change anything. Whoever runs the block's follow-up should check this before they keep or revert the patch.
- Script order: files 1 to 10 exist in the session log in the written order: 1 watch start, 2 names start, 3 watch report, 4 adapter report, 5 watch collect, 6 names stop, 7 watch stop, 8 machine-scan-cost measure, 9 adapter report, 10 machine-scan-cost measure.

## T0: holds
All from logs/hands-off-asmsetup2.txt:
- 00:04:56.837 "session asmsetup2 starting: build latest, ..."
- 00:05:36.361 "(NativeLocal, v65): 35 setup steps ran in-game in 313 ms"
- 00:08:55.000 "reenter: second range entry completed its in-game setup"
- 00:06:05.798 "damage feedback from the range setup (feedback-1): PASS ..."; 00:09:37.277 the same line for feedback-2: PASS
- 00:07:38.150 "kits (setup): walked 3 of 3: AugmentedReality 3/3, Momentum 0/3, Kit8 1/3" (written down only: the counts are 3, 0 and 1 of 3, the same as the single runs)
- slot lines: 00:06:38.937 "slot 2 TertiaryEquipment: item BP_ARDevice_DistortionField_Equipment_C"; 00:07:06.719 "... item BP_Momentum_Tertiary_LightningBall_Equipment_C"; 00:07:35.303 "... item BP_Vanguard_Tertiary_Pathmaker_Equipment_C"
- No "NOT COMPLETE" in the log (grep found none), so all three kits are decided.

## T1: holds (logs/feel-asmsetup2-script-4-actor-state-machines-report.json)
- installed true, version 2, word "proven::", active true, enabled true, watching true, looks 2875, errors [].
- The entries are exactly dead-zone (proven asmar1), nano-sphere (asmmom1) and pathmaker-dome (asmkit81).
- For each key: class "found", base "found", seen 1, started 1, already-running 0, earlier-install 0, start-failed 0, no-machine 0, no-begun-test 0.
- First actor, first row compared with seen-ms:
  - dead-zone [55702,"active"], seen-ms 55702, so 0 ms
  - nano-sphere [82903,"starting-up"], seen-ms 82903, so 0 ms
  - pathmaker-dome [112102,"shield-grow"], seen-ms 112102, so 0 ms

## T2: holds (logs/feel-asmsetup2-script-5-actor-machine-watch-collect.json)
- page 0, pages 1, done true.
- The items are: one "overview", then one actor item each for dead-zone, nano-sphere and pathmaker-dome. There are no items for the other five keys.
- The once-values are as written: dead-zone total-duration 10, wind-down-duration 1; nano-sphere seek-duration 6, shutdown-duration 1.5 (plus drain-duration 2.5, which the term does not name); pathmaker-dome grow-lifetime 1, shield-active-lifetime 14.

## T3: holds (script 5, dead-zone rows)
- active 24500, winding-down 33501, gone 34604.
- active to winding-down: 9001 ms. The term asks for 9101 within 250 (8851 to 9351), so this is inside.
- winding-down to gone: 1103 ms. The term asks for 1000 within 250, so this is inside.
- The gone row comes after winding-down.

## T4: holds (script 5, nano-sphere)
- Rows: starting-up 51701, seeking 52201 (+500), shutting-down 58202 (+6001), gone 59702 (+1500). Each gap is within 250 of the term's 500, 6000 and 1500.
- No draining row.
- tracked is false in all 19 facts.
- overlap-collision is 1 in the facts from 52201 through 58002, which lie between seeking and shutting-down.

## T5: holds (script 5, pathmaker-dome)
- Rows: shield-grow 80900, shield-active 81900 (+1000; the term asks 1001 within 250), shield-shutting-down 96002 (+14102; the term asks 13998 within 250, and the difference is 104).
- The fact at ms 96002 (at shutting-down) has shield-collision 0.
- No gone row; ended null.

## T6: holds (logs/feel-asmsetup2-script-6-sound-names-stop.json, "loops")
- The field's loop-name is AR_DistortionField (script 5 once-value). Its loop row is ["AR_DistortionField",1,1,0,0]: asked 1, played 1.
- The dome's loop-name is Vanguard_Tertiary_ShieldRecall. Its loop row is ["Vanguard_Tertiary_ShieldRecall",1,1,0,0].
- Written down only: ["Momentum_LightningBall",1,0,1,0], that is asked 1, played 0, silent 1. This is the same as asmmom1.

## T7: holds (logs/feel-asmsetup2-script-9-actor-state-machines-report.json)
- installed true, version 2, word "proven::", active true, watching true, looks 864, errors [].
- The same three keys, each with seen 0, started 0 and actors [].

## T8: holds
- hands-off log:
  - 00:08:08.629 "overlap census 1: instances in the range world still on an image table: 0 (must be 0: holds)"; 00:09:45.208 the same line for census 2
  - 00:08:48.923 and 00:10:26.273 "after leaving: game still running 30 s after leaving the range"
  - 00:10:26.613 "session asmsetup2 completed with the game still running"
  - 00:10:30.101 "game exit code 0xFFFFFFFF at 00:10:26 (closed by this runner)"
- `python tools/read-blackbox.py logs/blackbox-asmsetup2.bin`, line 3: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading". The line "exit path:" is printed, and "unhandled exception" appears nowhere in the 74 lines. By the letter of the term this holds (see the observations).
- `python tools/read-crash-dump.py list`: the newest folder is 2026-11-29 01:31:13 (UE4CC-Windows-11D3A68342EC0AE840D0C1861340576F_0001). No folder is newer.

## T9: holds (deciding)
- Script 8 (logs/feel-asmsetup2-script-8-machine-scan-cost-measure.json): was-measured true, look-count 400, problems [], adapter-word "proven::", adapter-version 2, mean-ms 0.01.
- Script 10: was-measured true, look-count 400, problems [], adapter-word "proven::", adapter-version 2, mean-ms 0.008.
- Written down only:
  - script 8: worst-ms 1, over-2-ms 0, found-most 1, time-source "whole-ms"
  - script 10: worst-ms 2, over-2-ms 0, found-most 0, time-source "whole-ms"

## Observations (not foreseen by the terms)
- Script 4 (the adapter) and script 5 (the watch) use different clocks. Script 4 has the field seen at 55702 and script 5 has it at 24500, an offset of about 31 s, and the same holds for the other two keys. Measured on the adapter's own rows, the gaps agree with the watch's within about 100 ms:
  - field: 9050 then 999
  - sphere: 500, 6000, 1497
  - dome: 1050 then 14001
- The blackbox gives "exit path: NOT OBSERVED" (killed without unloading). This matches the runner stopping the client at 00:10:27 ("stop-client: Project test client stopped."), but the reader does not show a clean exit path. T8 asks only that "exit path:" is printed.
- The current working tree does not reverse-apply the patch cleanly (see the preface). INFERRED: the patch is not in the tree as committed by the patch file.
- The blackbox records 6 hitches of 25 ms or more. The worst is 135 ms at +32.8 s and 124 ms at +232.1 s (the second range entry's setup markers are at +231.9 s).
- logs/runner-asmsetup2.err holds the same window-guard lines as .out. It contains no error text.
