# Run asmkit81 (Kit8, Muu Robotics): judged against the terms written before the run

Judged on November 29, 2026, file-only. Nothing was run and no existing file was changed. The terms are the Kit8 entry of
`tools/pending/kits/proving-runs.json`; their reasoning is in `tools/pending/kits/actor-state-machines.md` (section 5 and
"## Review" R5), and the items are described in `tools/pending/kits/Kit8.md`. First entry = the build as it is (scripts
1-8), second entry = with the candidate `mod/candidate/actor-state-machines.js` installed (scripts 9-19).

## Verdict per term

| term | verdict | what was read |
|---|---|---|
| C0 | HOLDS | `logs/hands-off-asmkit81.txt` line 11 "(NativeLocal, v65): 34 setup steps ran in-game in 328 ms"; line 96 "reenter: second range entry completed its in-game setup"; lines 57 and 148 "kits (asm): walked 1 of 1"; lines 53 and 144 "slot 2 TertiaryEquipment: item BP_Vanguard_Tertiary_Pathmaker_Equipment_C ... effect actor: yes (BP_Vanguard_Tertiary_TS)". |
| C1 | HOLDS | script 5: exactly one item of key pathmaker-dome (actor-name `BP_Vanguard_Tertiary_TS_C_2147476515 - <<ASpectreOverlapActor>>`, so the Blueprint was found under `JS_Kit8_RecallShield`); rows `[[26200,0,"none"]]` only, no gone row; overview `at` 57747 (31.5 s after seen). The fault is reproduced: the dome's machine does not run on the build as it is. |
| C2 | HOLDS | script 14 entries['pathmaker-dome']: class "found", base "found", seen 1, started 1, already-running 0, earlier-install 0, start-failed 0, errors [] (top-level errors [] too); actors[0] seen-ms 26903, rows[0] [26904,"shield-grow"]: t0 minus seen-ms = 1 ms (range 0-300). |
| K1 | HOLDS | script 15: [26202,1,"shield-grow"], [27203,1,"shield-active"], [41201,1,"shield-shutting-down"]; once grow-lifetime 1, shield-active-lifetime 14. ta-tg = 1001 ms (1000 +/-250); tsd-ta = 13998 ms (14000 +/-250); fact at ms 41201 (= tsd) shield-collision 0 (the earlier fact at 26204 had 1). No gone row (ended null). |
| K2 | HOLDS | no item of key patches-robot in script 5 or script 15 (each has only the pathmaker-dome item); script 14 entries['patches-robot'].seen 0 (started 0). |
| K3 (sound, not deciding) | HOLDS | script 15 once['loop-name'] = "Vanguard_Tertiary_ShieldRecall". Script 17 loops: [["Vanguard_Tertiary_ShieldRecall",1,1,0,0]] (asked 1, played 1, silent 0). Script 7 loops: [] (no row of that name). |
| C4 | HOLDS | script 19 is exactly {"removed":true}. |
| C5 | HOLDS | read with the common C5 of section 5: "menu return: launcher reports the main menu ready again" at lines 90 and 187; line 194 "game exit code 0xFFFFFFFF at 20:01:41 (closed by this runner)"; `read-blackbox.py logs/blackbox-asmkit81.bin` prints "exit path: NOT OBSERVED: the process was killed ..." and no "unhandled exception" (0 matches); `read-crash-dump.py list` newest folder 2026-11-29 01:31:13, older than the run's start 19:56:11. |

Written down (a record, not a pass term):
- Second walk's slot 2 line against the first's (lines 144 / 53): the same in every part except the measured numbers:
  explosion event +908 ms vs +916 ms after the press, drift 77148 cm vs 82709 cm. Both: exploded (event), effect actor
  appeared, projectile destroyed, new classes the projectile and BP_Vanguard_Tertiary_TS_C x1, tags on self came and went
  (PreventVaultAnimation, Ability.Status), dummy no change, dummy 100 -> 100. As the terms expected, nothing differs
  inside the slot, because the dome's machine runs on after the slot ends.
- `logs/feel-asmkit81-kit-asm-Sponsor_Kit8.json` (the second walk) slots[2]['tag-changes']: self added
  PreventVaultAnimation + Ability.Status at 15710, removed at 16110; no dummy entry. names1's is the same (15709 / 16110).

All terms hold. The candidate has shown the Pathmaker dome's machine running in the game.

## The table's entries for this kit

pathmaker-dome (BP_Vanguard_Tertiary_TS_C, under JS_Kit8_RecallShield):
- Without the candidate (scripts 4, 5, 8): one dome seen at 26200 ms, running flag 0, state "none" at every look to the
  watch's stop at 60751 ms; one fact: shield-collision 1, health 300, 300 cm from the dummy, 650 cm from the body. It
  never ends (ended null): the dome stands, solid, with no timer, until the level changes. No loop asked (script 7 loops
  []), no grow or wind-down sound.
- With the candidate (scripts 13, 14, 15, 18): seen at 26202, running 1 from the first look, shield-grow -> after 1.0 s
  shield-active -> after 14.0 s shield-shutting-down (collision 0 from then on, health still 300). No shield-destroyed
  (nothing shot it). It also never ends (ended null at the stop, 61500 ms): after shutting down the dome stays, without
  collision, as the review predicted (nothing in the client ends ShieldShuttingDown or destroys the dome).
- Sound (script 17, world sounds report 2, recording b): new one-shots S_Vanguard_Tertiary_GrowToSize and
  S_Vanguard_Tertiary_WindDown (1 each, played), and the loop Vanguard_Tertiary_ShieldRecall started once and stopped once
  (world sounds: loop-start 1, loop-stop 1, loop-update 939). In the recordings, the 26-39 s stretch (shield active) is
  about 5 dB louder in b than in a (median -63.3 vs -68.4 dBFS; p90 -59.1 vs -63.8), and from 41 s on both are back at
  the same level (-69.2 vs -69.1), so the loop is audible while the shield is active and stops at the shutdown; an onset at
  39690 ms in b matches the shutdown marker at 39701 (the wind-down sound). The recording cannot say which sound it is.
- Values read from the actor itself differ from the script defaults quoted in Kit8.md: active 14 s, not 20 s; health
  300, not 150 (Blueprint values; the terms used the actor's own `once` values, as written).
- Does the item now do what its script says: PARTLY. Lands, grows with its sound, stands with its loop for its own
  lifetime, then winds down with its sound and loses its collision: all as the game's own states say. Not shown: the
  dome disappearing afterwards (it stays as an invisible-to-collision leftover; whether it still shows is not recorded),
  and its purpose, blocking and soaking enemy fire (needs another player; its damage handlers are still unbound).

patches-robot (JS_Kit8_HealingRobot):
- Without and with: never seen (no item in scripts 5 and 15; seen 0, started 0 in script 14), because nothing spawns the
  robot on this client (the stripped server half of the robot throw). Slot 0 lines are unchanged between the walks.
- Does the item do what its script says: NOT-SHOWN (inert entry, as the table says; the healing robot still never appears).

## Alarms

- No errors in any reply of the run's probes or candidate (all "errors" lists empty). The only non-empty one is the menu
  probe `feel-asmkit81-frames-menu.json` ("'GEngine' is not defined", ...), identical in asmar1 and trap3: an old probe
  limit, not this run.
- A machine that never ends: none. The dome's machine stops in ShieldShuttingDown, which has no exit by design of the
  graph; no state keeps working there.
- A looping sound that never ends: none. The dome's loop started once and stopped once; the recording confirms the drop.
- An actor that stays for ever: yes, the dome, in both entries (ended null at the watch's stop, ~35 s after it was
  placed). Without the candidate it stays solid; with it, it stays without collision after 15 s. Not new and not caused
  by the candidate; it is the missing end the notes already list as not recovered.
- Anything applied to the player's own body: nothing new. Tags on self are the same throw tags in both walks; the dome
  stood 650 cm from the body; no effect is applied by the dome's states.
- Differences between the entries that should not be there: none found in the walks. One difference not from the
  candidate (seen before install): sound-names' start reply lists encoded names in entry 1
  (`^AAgJni82...`, `^AAiHhFrI...`) and plain names in entry 2; asmar1 shows exactly the same, and the counting in script
  7 still worked. operation-sounds report 2 has 945 calls (941 "other-object") against 2 in report 1, matching the
  loop's 939 position updates; it counts, it does not play.
- Blackbox: "exit path: NOT OBSERVED" and 9221 recorded exceptions, the same picture as trap3 (8027), killfeed2 (7877),
  asmar1 (7939): the runner closes the game; not a fault of this run.
- Note on terms: K1's "+/-250" was read against once values from script 15 (14 s, not the 20 s in Kit8.md), as the term
  says. C5 was read with the full definition from section 5, since the Kit8 entry says only "the game survives".

## What a player would notice

Before, the Pathmaker dome landed and then just sat there for ever, silent, solid, and never went away. Now it grows in
with its sound, hums for about 14 seconds while it stands, then plays its wind-down sound and stops blocking. It still
does not disappear afterwards (it stays where it was, no longer solid), and nobody could test whether it stops enemy
shots, because there is no enemy here. The healing robot (Patches) still never comes out of its thrown device, and the
flash drone (Dazzler) still goes off far away from the range; neither was touched by this change.
