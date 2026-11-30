# Run asmmom1 (Momentum, Nano Sphere): judged against the terms in proving-runs.json

Read on 2026-11-29 from the run's own files only. Entry A = first range entry, build as it is. Entry B = second entry,
candidate `mod/candidate/actor-state-machines.js` installed. All values below are MEASURED from the files named.

## Terms

| Term | Verdict | Read |
|---|---|---|
| C0 | HOLDS | logs/hands-off-asmmom1.txt line 11 "34 setup steps ran in-game in 329 ms" (v65); line 96 "reenter: second range entry completed its in-game setup"; lines 57 and 147 "kits (asm): walked 1 of 1"; lines 53 and 144 "slot 2 TertiaryEquipment: item BP_Momentum_Tertiary_LightningBall_Equipment_C". |
| C1 | HOLDS | script-5 collect: one nano-sphere actor (index 0, seen 25502). rows `[[25502,0,"none"]]`, `ended` null, no gone row; facts run to 45000 and the collect is at 47998, so "none" for 22.5 s (>= 2000 ms). |
| C2 | HOLDS | script-14 entries['nano-sphere']: class found, base found, seen 1, started 1, already-running 0, earlier-install 0, start-failed 0. rows[0] `[26153,"starting-up"]`, seen-ms 26152, so t0 - seen = 1 ms. Note on the letter: the candidate keeps no per-entry `errors` field (source line 136/294: one `errors` list for the whole report); that list is `[]`, read as the entry's errors. |
| M1 | HOLDS | script-15 rows `[25402,0,none] [25503,1,starting-up] [26003,1,seeking] [32003,1,shutting-down] [33503,0,gone]`; once seek-duration 6, shutdown-duration 1.5. td-ts = 6000 (expected 6000 +/-250); facts 26003..31503 have overlap-collision 1; `tracked` false in all 17 facts; tg-td = 1500 (expected 1500 +/-250); no "draining" row. The interpolation event does fire here. |
| M2 | HOLDS (record) | script-17 loops row `["Momentum_LightningBall",1,0,1,0]` = asked 1, played 0, silent 1 (also in `loop-silent`); script-7 has no such row (only Momentum_ReflectionPoint). The loop is now asked for but makes no sound. |
| C4 | HOLDS | script-19 = `{"removed":true}`. |
| C5 | HOLDS | transcript: "game still running 30 s after leaving the range", "session asmmom1 completed with the game still running"; exit 0xFFFFFFFF is the runner's own close. No new crash folder (newest in `read-crash-dump.py list` is 2026-11-29 01:31:13, before the run at 19:45). |
| Written down | NOT-DECIDABLE (destroyed-at) | logs/feel-asmmom1-kit-asm-Sponsor_Momentum.json is the second walk's (actor _2147471835, the same as script 15); `slots[2].projectiles[0]` has no `destroyed-at` key at all (keys: at 15706, life 0, drift-max 101206, drift-at 20902 ...). The value asked for cannot be written down; the field does not exist in this recording. The slot-2 transcript lines (53 vs 144) are the same except drift 98388 cm (A) vs 101206 cm (B) and the order of the self-tags; both "dummy health 100 -> 100", "tags on the dummy: no change". As forecast, slot 2's reading ends before the ball does (capture b: slot 2 read 29152 ms, ball gone 32000 ms). |

All deciding terms (C0, C1, C2, M1, C4, C5) hold. The only non-HOLDS term is the record field that does not exist.

## The table entry for this kit: nano-sphere

- Without the candidate (script 5): running flag 0 the whole time, state "none", never ended; still present when the
  watch stopped (script 8). The ball has life 0, so nothing ever removes it until the range is left.
  `overlap-collision` reads 1 throughout (the sphere's default), `tracked` false.
- With it (script 15, script 14): started 1 ms after first seen; starting-up 0.5 s, seeking 6.0 s, shutting-down 1.5 s,
  then destroyed (gone). overlap-collision 0 / 1 / 0 across the three states, as the code says. `tracked` false: it
  never latched (its latch handler returns on the client, known and left out on purpose). No draining.
- Item verdict: PARTLY. The script (Momentum.md) is: fly, seek up to 6 s, latch onto an enemy in reach with a beam,
  drain 2.5 s with its own loop, wind down. Now: fly, seek 6 s, wind down and vanish. Not: latch, beam, drain,
  drain loop; and the seeking loop "Momentum_LightningBall" is asked but silent.

## Alarms and oddities

- None that harms the session: no errors in any reply (scripts 1-19, sound tables, world sounds), no machine left
  running (gone at 33503, before collect), no never-ending sound (the one new loop never played; world sounds 2:
  loop-start 2 = 1 played Reflection + 1 silent LightningBall, loop-stop 1).
- Entry A: the ball stays for ever (baseline, already known; life 0).
- Entry B: one instant sound named "None" asked and silent (script 17, operation-sounds-2 `"None"`). New against A;
  probably a state's sound field left empty (INFERRED, not read).
- S_LightningBall_HitObjects 10 in A against 2 in B: explained by the ball living about 8 s in B and to the end in A.
- Distances: within 100 ms of appearing the ball reads 266 m from the dummy and swings between about 200 and 960 m
  (both entries, drift-max ~1 km, as in names1). Where the ball really is stays an open question; at those distances
  it could not latch even if the client gate were lifted.
- Nothing applied to the player's body: the self tags are the same cooldown/vault tags in both entries; no new tag.
- Blackbox: 8161 exceptions reaching structured handling, all after the last simulation frame (+264 s, the leave);
  the same address game+0x396ae36 appears in run wide2. Not tied to this candidate. Exit path not observed (runner
  kill), as usual.
- Sound recording: b has the machine markers; the ball's shut-down and disappearance make no audible rise
  (-63 dBFS around 30.4-32.0 s). A has two late faint onsets (36.6 s, 43.5 s), B none after 24.4 s.

## What a player would notice

Before, the thrown Nano Sphere bounced off somewhere and simply stayed there for the rest of the session. Now it
behaves like a timed device: after half a second it switches to its hunting mode for six seconds, then shuts down and
disappears. It still never grabs onto the target dummy, never shows its beam, never drains, and its humming sound
does not play (the game asks for it, but it comes out silent).
