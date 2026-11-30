# Run deathpics1 (block 1129), judged by the letter of its terms

Terms and command from tools/pending/block-1129/runs.json (entry "kit": "deathpics1"). Term 1 refers to deathfacts1 term 1 in the same file: the log has 'starting', '(NativeLocal, v65): 34 setup steps', 'reenter: second range entry completed its in-game setup', 'game still running 30 s after leaving the range' twice, 'completed with the game still running'; no ENDED; no crash folder newer than the run's start.

Session log: logs/hands-off-deathpics1.txt (ran 23:42:31.798 to 23:46:19.088).

## Verdict per term

| Term | Verdict | Numbers and source |
|---|---|---|
| 0 | holds | hands-off log 23:43:41.329 "feedback-1: rounds 12 -> 6", 23:43:41.875 "(feedback-1): PASS"; 23:45:25.919 "feedback-2: rounds 12 -> 6", 23:45:26.710 "(feedback-2): PASS". |
| 1 | holds | 23:42:31.798 "session deathpics1 starting"; 23:43:10.574 "(NativeLocal, v65): 34 setup steps ran in-game in 312 ms"; 23:44:33.890 "reenter: second range entry completed its in-game setup"; "game still running 30 s after leaving the range" at 23:44:28.052 and 23:46:15.148 (twice); 23:46:15.490 "completed with the game still running". grep -c ENDED on the log = 0. `read-crash-dump.py list`: newest folder 2026-11-29 01:31:13 (UE4CC-...11D3A683...), before the run start 23:42. runner-deathpics1.err is 0 bytes. |
| 2 | holds | logs/feel-deathpics1-script-2-death-pictures-state.json (also the log line 23:45:27.379): record.why "pictures taken", failed 0, errors [], pictures array 7 entries, planned-ms 100/300/500/650/800/1000/1300, asked 1 on each. Log 23:46:19.066 "pictures: 7 moved to logs as shot-deathpics1-001 to shot-deathpics1-007 (first written 23:45:22.089, last 23:45:23.289 ...)". n-th file = n-th entry: file modification times (stat) 001 22.089, 002 22.294, 003 22.489, 004 22.642, 005 22.791, 006 22.990, 007 23.290; gaps from 001 = 0/205/400/553/702/901/1200 ms against planned gaps 0/200/400/550/700/900/1200 ms, same order. INFERRED from the times (no file names stored in the record). |
| 3 | holds | script-2 record: taken-ms 100/304/500/653/803/1001/1301 for planned 100/300/500/650/800/1000/1300; all at or after planned; lateness 0/4/0/3/3/1/1 ms, none over 50 ms, so no picture slipped. Frames 24918/24958/24996/25024/25051/25090/25153, all different, so no two pictures are one moment. |
| 4 | holds | script-2 record: physics 0 at 100/300/500; 1 at 650 (as in death65b); 1 at 800/1000/1300. montage "AN_Shared_Stand_Death_Forward04_3P_Montage" at 100/300/500 (montage-at 0.064/0.272/0.464); "none" at 650/800/1000/1300. kill-ms 13473, ended 14774. |
| 5 | holds | Log 23:45:31.269 "death presentation 4 ... call 1 ... outcome=the death routine ran and made the event call"; status line 23:45:31.781 "deferred calls 1: the death routine 1, it made the event call 1". Census: 23:43:48.069 "instances in the range world still on an image table: 0" and 23:45:34.515 same, 0. logs/feel-deathpics1-script-3-death-pictures-stop.json: "removed": true. Pictures not judged (per term). |

All deciding terms hold. Session clean: completed, closed by the runner (23:46:18.951 "game exit code 0xFFFFFFFF ... (closed by this runner)"), 23:46:19.082 "saved settings unchanged", no crash folder.

## Control (death65b), reported

Term 4 gives the control values itself (death65b physics 1 at 613 ms; death2 0 at 755). A quick pass over logs/feel-death65b-script-2-hit-reaction-watch-collect.json (page 0 rows, columns ms/physics/montage) shows changes at ms 13500 (montage 0 starts, physics 0) and 14074 (physics 1, montage -1). The control's own kill time was not read here, so the 613 ms figure is taken from the term, not re-derived.

## Pictures (described, not judged)

- shot-deathpics1-001.png (100 ms): the dummy stands upright facing the camera at the centre, outlined, crosshair on its chest; HUD shows 100 health, 6/48 ammo, "Bot 1" tag.
- shot-deathpics1-004.png (650 ms, physics 1 in the record): the dummy still stands nearly upright, slightly turned, right foot raised; no visible fall yet.
- shot-deathpics1-007.png (1300 ms): the dummy lies on the floor below the crosshair, legs toward the camera.
- 002, 003, 005, 006 were not opened (the term does not judge the pictures).

## Observations (not foreseen by the terms)

- At 650 ms the record says physics 1 and montage none, yet picture 004 still shows the body upright. Whether the screenshot lags the frame read or the body had not yet fallen is not decidable from these files.
- The first death status (23:43:30.574 onward) and the third (23:45:07.287) both show a fresh install with the doorbell; the third also logs a removal of the earlier install at re-entry, as expected for a new range.
- Overlap census 1 reports "elsewhere 1" on an image table (23:43:48.067); census 2 reports "elsewhere 0". Neither is in the range world.
