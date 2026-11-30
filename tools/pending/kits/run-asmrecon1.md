# Run asmrecon1: Recon, Glare Burst, judged against the written terms

Judged on November 29, 2026, file-only, from the run's own files. Terms: `tools/pending/kits/proving-runs.json` (kit
"Recon"). Nothing was run for this judgement; no existing file was edited.

Clocks: the watch (scripts 5, 15) and the candidate (script 14) count from their own starts, about 700 ms apart
(the watch saw the drone at 25403, the candidate at 26102). The recording's markers (smcapture b) count from the
capture start. Differences inside one clock are what the terms ask for.

## Verdicts

| term | verdict | what was read |
|---|---|---|
| C0 | HOLDS | `logs/hands-off-asmrecon1.txt` line 11 "34 setup steps ran in-game" (v65); line 96 "reenter: second range entry completed its in-game setup"; lines 57 and 148 "kits (asm): walked 1 of 1"; lines 53 and 144 "slot 2 TertiaryEquipment: item BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C". |
| C1 | HOLDS | script 5: one actor item, key glare-burst, `[BP_Recon_Tertiary_ChargeFlash_C_2147476554 ...]`, rows `[[25403,0,"none"]]`, ended null, collected at 43499: one unchanged "none" row for 18096 ms, no gone row. |
| C2 | HOLDS | script 14 entries['glare-burst']: class found, base found, seen 1, started 1, already-running 0, earlier-install 0, start-failed 0; rows[0] `[26102,"charging-up"]`, seen-ms 26102, so t0 minus seen-ms = 0. The entry itself has no `errors` field; the report's `errors` is `[]`. |
| R1 | FAILS | script 15 rows `[25403,1,"charging-up"]`, `[26703,1,"flashing"]`, `[27702,1,"flying-off"]`, `[29402,0,"gone"]`; once charge-up-time 1.25, fly-off-time 2.5, shut-down-time 1.75. tf-tc = 1300 (band 1000-1500, holds). to-tf = 999 (band 1000-1500: **1 ms short, fails**). tg-to = 1700 (band 1500-2000, holds). Facts: 25403 life-on false (before to), 27702 life-on true (at to): holds. |
| R2 | HOLDS | script 17 loops row `["Recon_ChargeFlash",1,0,1,0]` (name, asked 1, played 0, silent 1, other 0); script 7 loops are None, Recon_HeartbeatSensorActive, Recon_Reveal only. Written down: `["Recon_ChargeFlash_Fly",1,0,1,0]` (asked, silent). |
| C4 | HOLDS | script 19 is `{"removed":true}`. |
| C5 | HOLDS | transcript "menu return: launcher reports the main menu ready again" twice (lines 90, 187); line 194 "game exit code 0xFFFFFFFF at 19:45:20 (closed by this runner)", no "ENDED BY ITSELF". `python tools/read-blackbox.py logs/blackbox-asmrecon1.bin`: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading", no "unhandled exception". Crash folder list: newest folder 2026-11-29 01:31, none from this run (19:40-19:45). |

### On R1

By the letter it fails: the drone left Flashing for FlyingOff 999 ms after entering it, and the term's band starts at
1000. The same gap is seen three times: watch 26703 to 27702 (999), candidate 27403 to 28402 (999), recording markers
25152.0 to 26154.7 (1002.7, written at the candidate's looks). So it is not one late look; the drone really flies off
about 1.0 s after the flash, where the code reads `Max(FlyOffTime - ChargeUpTime, 0)` = 1.25 s (bundle 30290). The
charge-up (1300, about 1.25 plus one look) and the shut-down (1700 and 1750) match. Why Flashing is about 0.25 s
short is not established here. The term is not badly written: it measures what the code says, and the game did not do
that. It does not point at the candidate either; the candidate only starts the machine, the timers are the game's.

## The table entry of this kit: glare-burst (JS_Recon_ChargeFlash . ActorSM, DIRECT)

- Without the candidate (scripts 4, 5, 8): the drone appears at 25403, running 0, state "none", one row only; at the
  watch's stop (46504) it is still there (ended null). It never charges, never flashes, never goes: it stays for the
  rest of the range visit. Recording a: after "watch glare-burst 0 seen" (23904) nothing of the drone.
- With the candidate (scripts 13-15, 18): running 1 from the first look; charging-up 25403, flashing 26703,
  flying-off 27702 (life-on turns true here), gone 29402. Candidate: started "here", transitions 2, gone 1,
  start-failed 0, no errors. The drone ends by its own life span 1.7 s after flying off.
- Where it stood (script 15 facts, same in both entries): dummy-cm 175, body-cm 525, origin-cm 8750. So it was not
  at the world origin; it stood 1.75 m from the dummy, 5.25 m from the player.
- Sounds (script 17, recording b): new one-shots `S_Recon_Flash_Deploy` (played 1, at the start, 23850.7) and
  `S_Recon_Flash_Drone_Fly` (played 1, 25109.3, just before the flashing marker). Both loops `Recon_ChargeFlash` and
  `Recon_ChargeFlash_Fly` were asked once and were silent (played 0). Recording b has one onset more than a, at
  25670 ms (-50.7 dBFS), after the flash.
- The flash wave (written down): second walk slot 2 "projectiles: GAP_Recon_Tertiary_Chargeflash_ts exploded no,
  event no, effect none, destroyed, drift 79389 cm"; first walk "projectiles: none". `new actor classes` is
  `BP_Recon_Tertiary_ChargeFlash_C x1` in both. Kit recording slots[2].projectiles: one, chain contains
  `JS_Recon_ChargeFlash_Projectile`, owner null, life 0.132, drift-max 79389, at 16906, destroyed-at 17035.
  slots[2]['tag-changes'] side dummy: only the removal at 16610 of the Pulsefinder "Detected" tags; no tag came on
  the dummy, dummy health 91 -> 91. Side self: only the ability's own PreventVaultAnimation came and went.
- Does the item do what its script says (Recon.md, Tertiary): PARTLY. The drone now charges, fires its wave, flies off
  and is removed, with its place and launch sounds. Not shown or not happening: the wave touched no one (no flash on
  the dummy; whether the dummy counts as a "player pawn" for `FlashEffect` is not established), the two loops are
  silent, and Flashing lasts about 1.0 s instead of 1.25 s. The 79389 cm drift of a 0.13 s wave says its read place
  is far from the drone (Recon.md section 3 expected the display hook to refuse it); not established.

The other six entries of the table do not belong to this kit: seen 0, started 0 in script 14.

## Alarms and differences

- No error in any reply (all script replies, kit recording errors 0, transcript has no non-empty `errors`).
- Nothing never ends with the candidate: the drone is gone at 29402; both loops never sounded. Without the candidate
  the drone stays for the whole visit (the known state before; this is what the candidate fixes).
- Nothing applied to the player's own body: no new self tag beyond the ability's PreventVaultAnimation; body 525 cm
  from the drone.
- Blackbox: 7666 exceptions reaching structured handling, last ones access violations at 0x6612e32c at +262 s (the
  second leave). The same address appears in `logs/blackbox-asmkit81.bin` (13) and `logs/blackbox-asmlook1.bin` (6),
  so it is not of this candidate. Last simulation frame +258.5 s, at the second leave.
- Differences between the entries that are not the candidate's (written down, not explained):
  - `sound-names start` wrapped `^AAgJni82tLGMusP9qT+7NDeoM`, `^AAiHhFrIwBlqwfEfJCo2-cos-` in entry 1 but
    `PlayInstantSound`, `StartLoopingSound` in entry 2 (lines 32, 123). The tables were filled in both.
  - "starting sponsor Sponsor_Lookout put back" after walk 1, "Sponsor_Guardian put back" after walk 2.
  - Projectile listeners added 10 then 12 (the wave and one more).

## What a player would notice

Before, the Glare Burst drone appeared and just hung there doing nothing for the rest of the visit. Now it makes its
placing sound, waits about a second, makes a launch sound and sends out its flash, then flies off and disappears about
two seconds later. Still missing: the humming while it charges and while it flies is not heard, and the flash did not
blind or mark the training dummy standing next to it.
