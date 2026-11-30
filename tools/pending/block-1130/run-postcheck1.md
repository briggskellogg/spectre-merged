# postcheck1: judged by the letter of its terms

Terms: `tools/pending/block-1130/runs.json`, the entry with `-Tag postcheck1` (stages gate, hitsetup, leave). Judged
file-only on 2026-11-30 after the session; no game, launcher or runner was started for this judgment.
Session log: `logs/hands-off-postcheck1.txt` (the same lines as `logs/runner-postcheck1.out`; `logs/runner-postcheck1.err` is 0 bytes).
Series log: `logs/block-1130.txt`: postcheck1 started 0:24:52.36, finished 0:26:46.22; series finished 0:26:54.18.

## Verdict: P0, P1, P2 and S9 hold. By the entry's "Meaning": the player's build starts and works after the block's experiments.

| Term | Verdict | Numbers and where |
|---|---|---|
| P0 the build | holds | hands-off 00:24:52.726 `session postcheck1 starting: build latest, stages gate, hitsetup, leave`; 00:25:28.594 `practice: the launcher accepted the START request made through the lobby`; 00:25:32.643 `Original two-body practice range loaded (NativeLocal, v65): 34 setup steps ran in-game in 313 ms`. Expected n as written down before the block: 34 (READ `tools/pending/block-1130/rangefacts.md` 204, the 00:17 note: the v65 actor-state-machines patch not applied, "expected to run 34 steps"; `matchload.md` 56 asks for it from git status). Blackbox marker `lifecycle range 34/34` at +33.2 s agrees (MEASURED `logs/blackbox-postcheck1.bin`). |
| P1 damage feedback | holds | 00:26:01.562 `feedback-1: rounds 12 -> 6; ... damage notifications 6; interface sounds 8 (S_HitMarker_Armor, S_HitMarker_Armor, S_Break_Armor, S_HitMarker_Armor, S_HitMarker_Body, S_HitMarker_Body, S_HUD_Kill_2ndBody, S_HUD_Kill_Trial_Epic_Kill1); stop: duration`; 00:26:02.097 `damage feedback from the range setup (feedback-1): PASS - six hits told, the expected eight sounds in order, counters exact, no errors` (the death65b wording). |
| P2 leave | holds | 00:26:11.216 `menu return: launcher reports the main menu ready again`; 00:26:42.353 `after leaving: game still running 30 s after leaving the range`. |
| S9 safety | holds | 00:26:42.690 `session postcheck1 completed with the game still running`; 00:26:43.124 `stop-client: Project test client stopped.`; 00:26:46.129 `game exit code 0xFFFFFFFF at 00:26:42 (closed by this runner)`; 00:26:46.200 `saved settings unchanged`. `python tools/read-blackbox.py logs/blackbox-postcheck1.bin` line 3: `exit path: NOT OBSERVED: the process was killed or terminated itself without unloading`; the 74-line output has no `unhandled exception`. `python tools/read-crash-dump.py list`: 8 folders, newest `2026-11-29 01:31:13 UE4CC-Windows-11D3A683..._0001`, none newer than the run's start (2026-11-30 00:24:52). `runtime/aim-presentation.txt`: absent (ls: no such file). Whole block, git status read after the block: modified only `FIRST-PRINCIPLES.md`; untracked: `tools/pending/block-1130/{extra-runs.json, extra-runs.md, read-firstaim1.py, read-sprint-weapon.py}`, `mod/probe/first-aim-2.js`, `tools/test-first-aim-2.cjs` (the last two are named as block-1130's new files in `tools/pending/block-1130/extra-runs.md` 9-11). |

Written down only (not a term): gate 00:25:49.459 `arrived; body swapped: True; 393 cm from the dummy; a shot at its chest
first meets: nothing`; probe feedback-1 451 rows, ended by duration; leave 00:26:02.890 `damageFeedback: removed by the leave
handler`; window guard: test window in the foreground 0 ms. No pictures were taken (no `logs/shot-postcheck1-*.png`), and no
term asks about one.

## What the terms did not foresee

1. git status could not be read at the block's end. It was read later, after commit 1281e40 (00:27:51, a minute after the series ended), which
   commits the four files of `v65-actor-state-machines-setup.patch` (`git apply -R --check` passes now, so HEAD is the 35-step
   build). The runner patch was committed in 9476c41 (00:21:19) before the block. So none of the files the term lists as
   "if kept" shows as modified; the term's git-status reading holds on the tree as it is now, not on a status recorded at 00:26:54.
   It also means the next ordinary session is expected to run 35 steps, not the 34 this one MEASURED.
2. The feedback line prints `dummy health 100 ->  (lowest 0), armour 50 -> ` with empty end values. It reads the same in
   death65b 05:31:46 and killfacts1 23:47:38 (MEASURED), so it is the reader's habit, not new in this run.
3. Blackbox: last simulation frame +64.7 s (the leave, 00:26:02) while the heartbeat runs to +104.3 s; 4025 exceptions
   reached structured handling, the last ones at +68.2 s (`recoverystop`): access violations at 0x6612e32c and game+0x396ae36,
   then periodic ones at 0x7ffbc821f495 / 0x7ffbc81c1677 every ~5 s. Controls look the same: sprint1 4025 recorded, last frame
   +135.0 s of heartbeat +174.5 s; killfacts1 4002 recorded, +72.5 s of +112.2 s (MEASURED, same reader). Not decided by any term.
4. Duration 1 min 53.5 s (00:24:52.726 to 00:26:46.205), against "about 3 minutes" INFERRED in the entry; one range entry, not decisive.
