# asmrecon2: judgment by the written terms

Terms: tools/pending/block-1129/runs.json, entry kit "asmrecon2". Files read: logs/hands-off-asmrecon2.txt, logs/feel-asmrecon2-script-{5,7,9,14,15,17,19}-*.json, logs/feel-asmrecon2-kit-asm-Sponsor_Recon.json, logs/blackbox-asmrecon2.bin (via tools/read-blackbox.py), tools/read-crash-dump.py list, logs/runner-asmrecon2.err (0 bytes), logs/launcher-asmrecon2.txt.err (two database NOTICE lines only). Session started 00:10:38.713 (hands-off line 1).

Verdict: every deciding term holds (C0, C1, R0, C2, R1, R2, C4, C5).

## C0 - holds
- hands-off line 11: "... (NativeLocal, v65): 35 setup steps ran in-game in 281 ms." (one such line; asmrecon1 34).
- line 96: "reenter: second range entry completed its in-game setup".
- lines 57 and 148: "kits (asm): walked 1 of 1: Recon 1/3" (two lines).
- lines 53 and 144: "slot 2 TertiaryEquipment: item BP_Recon_Tertiary_ChargeFlash_Equipment_ts_C" in each walk.

## C1 - holds
- script-5 collect: items has one actor item, key "glare-burst" (actor-name BP_Recon_Tertiary_ChargeFlash_C_2147476673).
- rows = [[25402,0,"none"]]; no gone row; all rows are [*,0,"none"].
- Span: seen-ms 25402, overview "at" 44252 -> 18,850 ms (INFERRED: measured as at minus seen-ms, the way asmrecon1's 18,096 appears to be). The stop report (hands-off line 72, at 47252) still shows rows [[25402,0,"none"]], state-changes 0. >= 2000 ms.

## R0 - holds
- script-9: installed true, word "one:glare-burst:", entries has only key "glare-burst", proven null (grade DIRECT, class found).

## C2 - holds
- script-14 entries["glare-burst"]: class "found", base "found", seen 1, started 1, already-running 0, earlier-install 0, start-failed 0; top-level errors []. (The entry itself carries no "errors" field; the file's errors is empty.)
- actors[0] seen-ms 26102, rows[0] = [26104,"charging-up"] -> t0 - seen-ms = 2 (band 0 to 300).
- entries has no other key.
- Written down: script-14 rows 26104 charging-up, 27403 flashing, 28403 flying-off, 30152 gone (asmrecon1: 26102, 27403, 28402, 30152).

## R1 - holds
script-15 actor rows: [25402,1,"charging-up"], [26701,1,"flashing"], [27701,1,"flying-off"], [29401,0,"gone"].
- tf - tc = 26701 - 25402 = 1299 (band 1000 to 1500).
- to - tf = 27701 - 26701 = 1000 (band 749 to 1249).
- tg - to = 29401 - 27701 = 1700 (band 1500 to 2000).
- facts: ms 25402 life-on false (before to); ms 27701 life-on true (at to). Two facts only, both consistent.
- Written down: once charge-up-time 1.25, fly-off-time 2.5, shut-down-time 1.75, loop-name "Recon_ChargeFlash", fly-loop-name "Recon_ChargeFlash_Fly"; actor-name BP_Recon_Tertiary_ChargeFlash_C_2147471438; origin-cm 8750, dummy-cm 175, body-cm 525 (both facts).

## R2 - holds
- script-17 loops row ["Recon_ChargeFlash",1,0,1,0]; columns per mod/probe/sound-names.js line 17/59 are name, asked, played, silent, other -> asked 1.
- script-7 loops: None, Recon_HeartbeatSensorActive, Recon_Reveal; no Recon_ChargeFlash.
- Written down: ["Recon_ChargeFlash_Fly",1,0,1,0] (asked 1, played 0, silent 1).

## C4 - holds
- script-19 file content: {"removed":true}.

## C5 - holds
- hands-off lines 90 and 187: "menu return: launcher reports the main menu ready again" (2 lines).
- line 194: "game exit code 0xFFFFFFFF at 00:15:43 (closed by this runner)".
- read-blackbox.py logs/blackbox-asmrecon2.bin line 3: "exit path: NOT OBSERVED: the process was killed or terminated itself without unloading"; no "unhandled exception" anywhere in the output.
- read-crash-dump.py list: newest folder 2026-11-29 01:31:13, older than the run start 2026-11-30 00:10:38.

## Written down (not deciding)
- Slot 2 transcript, first walk (line 53): "projectiles: none"; second walk (line 144): "projectiles: GAP_Recon_Tertiary_Chargeflash_ts exploded no, event no, effect none, destroyed, drift 78693 cm". "new actor classes: BP_Recon_Tertiary_ChargeFlash_C x1" in both.
- kit-asm-Sponsor_Recon.json slots[2].projectiles: one entry GAP_Recon_Tertiary_Chargeflash_ts_C_2147471381, chain includes JS_Recon_ChargeFlash_Projectile, at 16910, destroyed-at 17039, life 0.132, drift-max 78693, drift-reads 2.
- slots[2].tag-changes: at 14610 self +PreventVaultAnimation -BlockSprint; at 16610 self -PreventVaultAnimation -Ability.Status; at 16610 dummy lost the Recon Detected tags (Detected, GameplayCue.Ability.Recon.Detected, ...). No tag came on the dummy.

## Observations (not foreseen by the terms)
- Both drone loops were asked but silent: Recon_ChargeFlash and Recon_ChargeFlash_Fly each [asked 1, played 0, silent 1] and both are listed in script-17 "loop-silent". The instant sounds S_Recon_Flash_Deploy and S_Recon_Flash_Drone_Fly played (1,1,0,0).
- Script 14's clock and script 15's clock differ: script 14 sees the drone at 26102, script 15 at 25402 (700 ms apart); the state gaps agree within 1 ms (1299/1000 vs 1299/1000; shut-down 1749 in script 14 vs 1700 in script 15).
- The glare burst touched no tag on the dummy and dummy health stayed 91 -> 91 in both walks (lines 53, 144; "effect: none seen").
- The blackbox exit path is "NOT OBSERVED" (process killed), consistent with "closed by this runner" (exit code 0xFFFFFFFF).
- The second walk's slot 2 shows a JS_Recon_ChargeFlash_Projectile wave the first walk did not (only with the adapter installed).
