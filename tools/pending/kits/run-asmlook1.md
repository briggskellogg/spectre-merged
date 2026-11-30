# Run asmlook1 (Lookout): judged against the terms written before it

Written 2026-11-29, file-only: nothing was started, no existing file was changed. Terms are the Lookout entry of
`tools/pending/kits/proving-runs.json`, with the fuller wording of `tools/pending/kits/actor-state-machines.md` section 5
and its "## Review" R5. Every value below is read from this run's own files (MEASURED). Two clocks appear: the watch's
(scripts 5, 13, 15, 18) and the candidate's (script 14), about 700 ms apart; terms compare times only within one clock.

## Verdicts

| term | verdict | what was read |
|---|---|---|
| C0 | HOLDS | `logs/hands-off-asmlook1.txt` line 11 "(NativeLocal, v65): 34 setup steps ran in-game in 281 ms" (the second entry: blackbox marker "lifecycle range 34/34"); line 95 "reenter: second range entry completed its in-game setup"; lines 57 and 147 "kits (asm): walked 1 of 1"; lines 51/141 "slot 0 PrimaryEquipment: item BP_Lookout_Primary_PulseScan_Equipment_C" and 53/143 "slot 2 TertiaryEquipment: item BP_Lookout_Tertiary_WatcherSentry_Equipment_C". |
| C1 | HOLDS | script 5 collect: one wave-scan-dagger item (rows [11501,0,none], [21502,0,gone]), one arc-sentry item (rows [25502,0,none] only, still there at overview at 45747), no wave-scan-device item. |
| C2 | HOLDS | script 14: wave-scan-dagger and arc-sentry each class "found", base "found", seen 1, started 1, already-running 0, earlier-install 0, start-failed 0; rows[0] [12202,"waiting"] (seen 12202, 0 ms) and [26154,"deploying"] (seen 26153, 1 ms); errors []; entries hold no wave-scan-device key. |
| L1 | HOLDS | script 15 dagger: [11502,1,waiting], [11602,1,spawn-device], [11802,0,gone]; tg-tsp 200 ms against shutdown-duration 0.2 s = 200 ms (+/-250). Script 14 agrees: 12202 waiting, 12352 spawn-device, 12552 gone. Not the hazard case. |
| L2 | HOLDS | line 141 (second walk): "projectiles: ... effect none, destroyed, ..." and "new actor classes: BP_Lookout_Primary_PulseScan_Device_C x1"; line 51 (first walk): no "destroyed", new classes "GAP_Lookout_Primary_PulseScan_Device_C x1" only. Written down: script 15 wave-scan-device item, actor-name BP_Lookout_Primary_PulseScan_Device_C, seen 11602, rows [11602,0,none] only, ended null, once initial-wave-delay 1.25, pre-wave-charge-time 1, delay-between-waves 3.5, total-waves-to-fire 3, shutdown-time 3, fact waves-fired 0, 350 cm from the dummy, 700 from the body. Kit recording slots[0]: new-classes {BP_Lookout_Primary_PulseScan_Device_C: 1}; projectiles[0] event-at 1809, destroyed-at 2017 (208 ms later). |
| L3 | FAILS | script 15 sentry: [25404,1,deploying], [27503,1,searching]: 2099 ms against deploy-duration 2 s (+/-250), that part holds. But the item has ONE fact, at 25404 (pivot-yaw 105, scan-collision 0, health 45); none after tse. The term asks for at least two facts after tse with different pivot-yaw. The watch reads facts every fifth look and keeps one only when something changed (mod/probe/actor-machine-watch.js 174-178), so 21 s of Searching with no new fact means the pivot's world yaw stayed in the 105-degree bucket (15-degree steps) the whole time. scan-collision 0 holds in the one fact there is. |
| L4 | HOLDS | script 17 loops [["Sentry",1,0,1,0]]: asked 1 (played 0, silent 1; "loop-silent":["Sentry"]); script 7 loops []. Name matches script 15 once loop-name "Sentry". |
| C4 | HOLDS | script 19: {"removed":true}. |
| C5 | HOLDS | two "menu return: launcher reports the main menu ready again" (lines 89, 186); "game exit code 0xFFFFFFFF at 19:55:59 (closed by this runner)"; read-blackbox: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading", no "unhandled exception" (7779 structured exceptions, the usual range: killfeed2 7877, trap3 8027); read-crash-dump list: newest folder 2026-11-29 01:31, before the run (19:50). |
| written down | - | arc-sentry once in scripts 5 and 15 alike: trigger-begin "multicast", source-item true, instigator-avatar true, dummy-pawn-ft true. |

C3 is not in the run's list; it would hold (script 15 has [11502,1,waiting] and [25404,1,deploying]).

On L3's letter: the term is well written and its failure is about the item, not about the instruments. It cannot say
why the sweep did not show: the rotation operation did not turn the pivot, turned another component than
`RotationPivot`, or turned it by less than one 15-degree step. Not established. The first entry's sentry had the same
yaw (105), so the sentry stood still in both entries.

## The table entries of this kit

- wave-scan-dagger. Without: never running ([11501,0,none]), gone at 21502 when its life ran out (10 s); no device.
  With: started at first sight, waiting 100 ms, spawn-device, destroyed itself 200 ms later. Works: YES (it plants the
  device and goes away, as its script says).
- wave-scan-device (not installed under `install`, by design). Without: never appears. With: the device appears
  (made by the dagger's own spawn), its machine never runs ([11602,0,none]), waves-fired 0, still there at the end of the
  watch (ended null). Works: NO (its script counts three pulses, then shuts down after 3 s and is destroyed; none of that
  happens, as expected while its INFERRED entry is off).
- arc-sentry. Without: placed, never running ([25502,0,none]), stays. With: deploying 2.1 s, then searching until the
  watch stops (ended null; Searching has no end but health), the warm-up sound S_LookOut_Tertiary_DeviceWarmUp played
  (script 17 instant 1/1; recording b marker at 23904 ms with a 18.8 dB rise, placement and warm-up together), the loop
  "Sentry" asked at 25920 ms but silent (played 0; no rise in recording b), pivot-yaw unchanged, scan-collision 0, health
  45. Works: PARTLY (unfolds and enters its scanning state with its warm-up sound; no audible loop, no visible sweep,
  no detection, which needs the INFERRED binding).

## Alarms

- The sentry's Searching state and its "Sentry" loop request never end in the range (by the script's own design; the
  world-sounds report 2 shows loop-start 1, loop-stop 0). The loop is silent, so nothing is heard.
- The planted Wave Scan device is new and stays for the rest of the range entry, idle, 3.5 m from the dummy (ended
  null). Whether it blocks shots or movement is not measured.
- Nothing on the player's body: self tags in both walks only Ability.Status.PreventVaultAnimation / Ability.Status,
  came and went; dummy health 100 -> 100 both walks; no errors in any reply (install, report, remove, watch, names).
- Differences between the entries that are not the candidate's: the first entry started with Sponsor_Lookout (no
  selection call), the second with Sponsor_Soldier (call made, index 6); projectile listeners "removed 2, left on
  destroyed 2" against "removed 0, left on destroyed 4" (the dagger is now destroyed); operation-sounds calls 3 against 5.
  None is a fault.

## What a player would notice

Thrown Wave Scan dagger: it now vanishes a moment after it sticks, and a scanner device appears where it hit, but the
device does nothing (no pulse counter, no charge-up, no waves). Arc Sentry: it now makes its warm-up sound when placed;
it still does not visibly sweep, its scanning hum is not heard, and it never spots anyone.
