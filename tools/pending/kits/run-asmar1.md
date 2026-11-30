# Run asmar1: AugmentedReality (Ghostlink), Dead Zone, against the terms in proving-runs.json

Judged file-only on 2026-11-29 from the run's own files. Nothing was started, nothing was edited. The run started
19:34:39 and the runner finished at 19:40:08 (local, 2026-11-29). Entry 1 is the build as it is; entry 2 has
`mod/candidate/actor-state-machines.js install`.

## Terms

| term | verdict | read |
|---|---|---|
| C0 | HOLDS | hands-off-asmar1.txt line 11 "(NativeLocal, v65): 34 setup steps ran in-game in 484 ms"; line 96 "reenter: second range entry completed its in-game setup"; lines 58 and 149 "kits (asm): walked 1 of 1: AugmentedReality 3/3"; slot 2 lines 53 and 144 name `BP_ARDevice_DistortionField_Equipment_C` and both say "effect actor: yes (BP_AR_DistortionField)". |
| C1 | HOLDS | script-5 collect: one actor item, key dead-zone, actor-name `[BP_AR_DistortionField_C_2147476693 - <<ASpectreOverlapActor>>]`, seen-ms 26001, rows `[[26001,0,"none"]]`, ended null, no gone row; overview at 50252, so 24251 ms of watching (not under 2000). The only row is [*,0,'none']. |
| C2 | HOLDS | script-14 report entries['dead-zone']: class found, base found, seen 1, started 1, already-running 0, earlier-install 0, start-failed 0; errors []; actors[0] seen-ms 27453, rows[0] [27453,"active"], so t0 - seen-ms = 0 (in 0..300). |
| A1 | HOLDS | script-15 collect dead-zone: once total-duration 10, wind-down-duration 1, loop-name AR_DistortionField; rows [26703,1,"active"], [35804,1,"winding-down"], [36804,0,"gone"]. tw-ta = 9101 (9000 +/-250), tg-tw = 1000 (1000 +/-250); ended 36804. |
| A2 | HOLDS | script-17 loops `[["AR_DistortionField",1,1,0,0]]` (asked 1, played 1, silent 0). script-7 loops `[]`: no such row. |
| C4 | HOLDS | script-19 is `{"removed":true}`. |
| C5 | HOLDS | "menu return: launcher reports the main menu ready again" at lines 90 and 188; line 195 "game exit code 0xFFFFFFFF at 19:40:03 (closed by this runner)". read-blackbox prints "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading" and no "unhandled exception" anywhere. read-crash-dump list: newest folder 2026-11-29 01:31:13, older than the run's start 19:34. |
| Written down | (not deciding) | The kit file `feel-asmar1-kit-asm-Sponsor_AugmentedReality.json` is written once per walk under the same name, so it holds entry 2's walk only (saved 19:38:58, 28408 chars; entry 1's 28411-char copy was overwritten). slots[2]['tag-changes']: only side "self" (PreventVaultAnimation came at 15611, went at 16110); none on the dummy. names1: the same, self only (15710 / 16109), none on the dummy. The transcript says "tags on the dummy: no change" and "dummy health 91 -> 91" for slot 2 in both entries. |

All terms hold. No term was badly written for this kit. Small remark: the candidate's clock and the watch's clock have
different zeros (candidate saw the actor at 27453, the watch at 26703); each is consistent in itself (candidate:
active 27453, winding-down 36503, gone 37500; 9050 and 997 ms).

## The table entry of this kit: dead-zone (Dead Zone field, `JS_DistortionField_OverlapActor . DistortionFieldSM`)

Only dead-zone belongs to AugmentedReality; the other seven classes were found but saw no actor (seen 0), as expected.

- Without the candidate (scripts 4, 5, 8): one field actor seen at 26001; running flag 0, state "none" in every look;
  never ended: still there at the watch's stop at 53252, 27 s after it appeared (its script says 10 s). Its loop was
  never asked for (sound table loops []). Recording a: 9 onsets, above -60 dBFS 11.9% of the time; level at the
  29.2 s slot-2 read -64 dBFS, i.e. silence after the burst.
- With the candidate (scripts 13, 14, 15, 18): seen at 26703, running 1 "active" at once, "winding-down" at 35804,
  gone at 36804 (actor destroyed by its own machine). Loop `AR_DistortionField` asked 1, played 1; world sounds
  report 2: loop-start 1, loop-update 563, loop-stop 1 (so the loop was stopped). One-shot `S_AR_DistGrenade_WindDown`
  asked 1, played 1 (absent in entry 1). Recording b: above -60 dBFS 26.0% of the time; level at the 29.9 s slot-2
  read -53 dBFS (loop audible), a rise of 6.3 dB at the winding-down marker (34208), and -65 dBFS at the end.
- Does the item now do what its script says (AugmentedReality.md, Tertiary, part 1: burst, a 10 s field that loops
  its sound, winds down with a sound, then goes)? PARTLY: everything in script now happens (Active 9 s with the loop,
  wind-down sound, gone 1 s later). What the field does to someone inside is native or Blueprint and still not shown:
  the dummy got no tag and lost no health (the field landed about 300 cm from the dummy, per the watch's facts).

## Alarms

- None from the candidate: errors [] in the candidate, the watch, and the sound table; kit walks "errors 0", "inputs left
  held: none"; no crash folder; the loop and the actor both end in entry 2.
- Pre-existing, without the candidate: the field actor never goes away (seen 26001, still present at 53252, ended
  null) and stays until the range is left. The candidate fixes this.
- Nothing on the player's own body: the only self tags are PreventVaultAnimation coming and going during the throw,
  the same in both entries and in names1. The candidate's report touches only the field actor.
- Differences between entries that should not be there: the sound-name probe's start reply lists its wrapped functions
  as `^AAgJni82tLGMusP9qT+7NDeoM`, `^AAiHhFrIwBlqwfEfJCo2-cos-` in entry 1 and as `PlayInstantSound`,
  `StartLoopingSound` in entry 2 (the probe's own header says the engine rewrites names in script text). In entry 1 the
  one-shot sounds were still counted (3 kinds, 4 calls), and no loop was started at all (world sounds loop-start 0),
  so the empty loops table is not caused by this; but it is unexplained and worth a look. Also the kit file name is
  reused by both walks, so entry 1's kit recording is lost (only the transcript lines remain).
- operation-sounds report 2 shows 565 "other-object" calls against 0 in entry 1: these line up with the 563 loop
  updates of the field's loop; not an error.
- Blackbox: exit path not observed because the runner closed the game (expected), 7939 exceptions reached structured
  handling over the whole session (not compared to other runs here).

## What a player would notice

Before, the Dead Zone grenade burst with a sound and then nothing more could be heard; an invisible field object was
left lying where it landed for the rest of the session. Now, after the burst, the field hums with its looping sound
for about nine seconds, plays a closing sound, and disappears one second later. What still does not happen: anyone
standing in the field is not affected in any way that was measured (no status, no damage on the dummy).
