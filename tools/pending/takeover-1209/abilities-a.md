# abilities-a: nine equipment items (Pinnacle, Bloom, Morrgen), read-only audit 2026-12-09

Reader: one read-only agent. Nothing was run. Tags: READ (file:line / address), MEASURED (log file + field), INFERRED (my conclusion).

Items: Pinnacle/Soldier: Splinter Grenade, Adrena-Link, Flash Grenade. Bloom/Guardian: Hex Barrier, Twin Mend, Swarm Grenade. Morrgen/AreaControl: Smoke Shift, Meltdown, Hidden Grasp.

(Work in progress; sections added as read.)

## The other agent's matrix rows (READ tools/pending/ability-restoration-status-20261205.md lines 40-54)
- Its baseline evidence for all nine is logs/feel-death65b-kit-all-Sponsor_{Soldier,Guardian,AreaControl}.json, i.e. build v65, not v68.

## Raw kit walks (MEASURED, read by me with a small script)
Each walk: per slot press slot key, press left once (or left+right for heal items), read state for ~5 s. Tags Cheat.UnlimitedHealth/Armor on self; charges never change in any walk (before = end), so no charge/cooldown evidence anywhere.

### v65 walks (logs/feel-death65b-kit-all-Sponsor_*.json, logs/feel-sound65-kit-all-Sponsor_*.json): stand yaw-off 0 (facing the dummy, ~351 cm)
- Splinter (Soldier slot 0): commit 1; new classes GAP_Soldier_Splinter_C 1, BP_Soldier_SplinterSpawner_C 1, GAP_Soldier_Splinter_SubProjectile_C 8; samples "exploded" 9; dummy 100/50 -> 86/24 between t=3208 and 3708 ms. Only one left press with Splinter equipped, so this damage is the grenade's (not the pistol). Same numbers in sound65.
- Adrena-Link (slot 1): commit 1; self tags GameplayCue.Ability.Soldier.Adrenaline(.Lifetime) at 7408, Ability.Status.Effect.Positive.Healing + Adrenaline.Healing + Ability.Status.Walking at 8508; actors GC_Soldier_Adrenaline_HealOverTime_C, GC_SoldierAdrenaline_ThermalVision_C, GC_Soldier_Adrenaline_Lifetime_C; machine "ApplyAdrenaline" still running at 13705; tags removed at 14609 (start of next slot). Self health was 100 throughout (nothing to heal). Equipped item when left was pressed: the PISTOL, so dummy 86/24 -> 77/7 in this slot is a pistol hit, not the ability.
- Flash (slot 2): commit 1; GAP_Soldier_Flash_C fuse 1.6 s, exploded; GC_FlashBlend_C x2; Effect.Flashed on self AND dummy at 17309; dummy cleared 18310 (death65b) / 18410 (sound65), self cleared 19909.
- Hex Barrier (Guardian slot 0): commit 1; BP_Medic_Shield_TS_C 1 + BP_Medic_ShieldSection_TS_C 4 (parts-registered 4); shield still present at end of 5 s window; life-left 0 (no lifespan read).
- Twin Mend (slot 1): commit 0; machine stuck in "TargetSelection" at end; no actors, no tags (self at full health, no injured teammate).
- Swarm (slot 2): commit 1; GAP_ToxinGrenade_C -> BP_ToxinSphere_C (overlap actor); dummy tags Ability.Status.Burning + Ability.Status.Effect.Negative.Poisoned at 16307; dummy 77/7 -> 44/0 (death65b). Left was pressed with the toxin equipped, so the damage is the grenade's. Tags still on dummy at end; removed at start of next kit (AreaControl slot 0 at 508 ms).
- Smoke Shift (AreaControl slot 0): commit 1; GAP_AreaControl_VisionBlocker_C -> BP_AreaControl_VisionBlockerOverlap_C; self tag Ability.Recalling 1708-2108. No visibility measure in this walk.
- Meltdown (slot 1): commit 1; GAP_AreaControl_Secondary_C -> BP_AreaControl_Secondary_AcidPuddle_C; dummy 96/50 unchanged (no acid damage on the dummy in this walk).
- Hidden Grasp (slot 2): commit 1; TA_AreaControl_Tertiary_Duality_SlowTrap_C + BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C placed; no trigger (no enemy entered).

### v68 / forty steps walk: it is NOT in codexfollowup1205n
- logs/hands-off-codexfollowup1205n.txt line 1: stages frames, aim, sprint, gate, puck-to-bay, weapon-catalog, ground-item, leave. No kit walk. (READ)
- The v68 forty-step nine-kit walk is in run codexcoverage1205m (logs/hands-off-codexcoverage1205m.txt lines 1, 143-196; files logs/feel-codexcoverage1205m-kit-current-Sponsor_*.json). Stand: 349 cm from dummy, yaw-off -109 (the body faced 109 degrees away from the dummy), so no dummy result in this walk can be read as a hit or miss of an aimed throw.
- Splinter: commit 1, 1 parent + spawner + 8 children, 9 exploded; dummy 100/50 unchanged (facing away).
- Adrena-Link: identical tag/actor sequence to v65; dummy unchanged (pistol fired away from dummy).
- Flash: commit 1; Effect.Flashed on self and dummy at 17309; self cleared 17809 (0.5 s, facing away) vs 2.6 s in v65 when facing it; dummy cleared 20509. INFERRED: the flash strength depends on view, consistent with an original angle response, but no one measured that deliberately.
- Hex Barrier: commit 0. Only TA_Medic_Shield_C (the targeting actor) spawned; machine stuck in "Target" through the 5 s window; PreventVaultAnimation tag added at 608 and removed only at 7408 when the next slot started. NO barrier was placed in the only v68 forty-step walk.
- Twin Mend: commit 0, "TargetSelection", nothing (as v65).
- Swarm: commit 1; toxin sphere; dummy Burning+Poisoned at 16310; dummy 100/50 -> 80/30 by end of slot, and still dropping into the next kit (AreaControl starts at 52/2). Poison tags removed at 608 ms of next kit.
- Smoke Shift: commit 1, overlap actor spawned (dummy 52/2 -> 50/0 in this slot is the left-over poison, not smoke).
- Meltdown: commit 1, acid puddle spawned, dummy unchanged.
- Hidden Grasp: commit 0. Only TA_AreaControl_Tertiary_Duality_SlowTrap_C (targeting actor); machine stuck in "Target"; no trap placed in the v68 walk.
- INFERRED: the two placed items (Hex Barrier, Hidden Grasp) did not place when the body faced -109 degrees; whether that is an invalid ground-trace target at that view or a v68 regression is not established by these files.

## Splinter in v68 forty steps: logs/feel-codexability1205q-script-6-grenade-effects-1205-collect.json (MEASURED)
- Ordinary v68 40-step setup (hands-off line: "v68: 40 setup steps"); the probe grenade-effects-1205 install wraps (observes) client-exploded, bounce, FX spawners and cue-execute.
- Parent GAP_Soldier_Splinter_C exploded at 2061 ms on SM_TL_Bld_Floor2, destroyed 2162; factory attempt "splinter" spawned BP_Soldier_SplinterSpawner_C (life 1.3).
- 8 children: each exploded (2635..3752 ms), zero-normal, hidden-250 true, destroyed ~2 s later; client-calls 1 each (the notice-only step). Each child's "system" null, "fx-at-250" niagara/particles/decals all null. explode-sound field names S_Soldier_Splinter_Explo and cue-tag GameplayCue.Ability.Soldier.Splinter.Explosion (these are the authored fields, not proof of playback).
- fx list: only 3 x NS_FragGrenadeReaction attached to "Mesh" (INFERRED: the dummy's hit reaction) and 3 x GC_RadialDamage emitter with null template. No cue-execute record for the Splinter explosion cue (grep "cue-execute" in file: 0).
- Dummy 100/50 -> 30/0. Throw aimed at floor 232 cm ahead; damage is the grenade's (no pistol in this window).
- Explosion notice report (script 7): GAP_Soldier_Splinter_C called 1, SubProjectile called 8, errors 0, listening 0.
- Pictures: logs/shot-codexability1205o-001..025 (v68, 40 steps, same throw, 170 ms apart). I opened 022 and 025: pink-red streaks of the children around the dummy are visible; no explosion flash, smoke or burst is visible on either frame. (MEASURED by eye, two frames only.)
- Sound: no sound capture of a Splinter throw found for v68. The burst is an executed gameplay cue that only the server sent; the notes' route (tools/pending/allnight/grenade/note.md 14.3 item 3: a bridge call through the cue manager's already-replaced slot) is described, not built. Status: recovery worked out on paper only.

## Seen and heard: run listen1 (build v60, 30 setup steps, 2026-11-28) (READ FIRST-PRINCIPLES.md 692-703; MEASURED logs/read-listen1-a.txt)
- This is the only run with a sound recording and pictures of most of my items; it is on v60/30 steps, NOT v68/40. Pictures were judged by an agent on contact sheets, "a person has still not judged it" (FIRST-PRINCIPLES.md 698).
- Pictures (as recorded at FIRST-PRINCIPLES.md 699-701): Splinter in hand and its red traces; Adrena-Link device and yellow plus signs while healing; flash "turns the whole screen white with rays"; Hex Barrier blue preview, build-up, curved yellow honeycomb wall of four sections "still standing minutes later (it has no lifetime here)"; Swarm large yellow cloud; Twin Mend bee device in hand only; smoke dark teal dome; Hidden Grasp blue circle while placing and a cyan area afterwards.
- Sound (logs/read-listen1-a.txt lines 418-443; columns: requests, requests with a measured rise): S_Soldier_Splinter_Spawn 8/3, S_Soldier_Splinter_Explo 8/2 (overlapping, lines 58-78), Soldier_Adrenaline_Inject loop 2/2, S_Soldier_Stim_Inject_Remove_1 1/0, S_Soldier_Flash_Explo 1/1 (+38.9 dB), MedicShieldActor loop + Deploy 1/1, S_Guardian_Heal_Fail 2/0, S_Guardian_Toxin_Explo 1/1, S_SmokeGrenade_Bounce 2/0, S_SmokeGrenade_Break 1/0, S_Molotov_AcidBreak 1/1. No Hidden Grasp sound row.
- No sound capture and no picture of any of my nine items exists for v68 except the Splinter picture series codexability1205o (no audio).

## Flash history (MEASURED logs/pinnacle-flash-v47a.txt, build v47)
- Explosion event at 3899 ms; owner tags Effect.Flashed + GameplayCue.Effects.Flashed appear by 3912; the HUD widget "FlashEffect" stays visibility 2 (hidden) in every sample, so the white screen is not that widget (INFERRED: it is GC_FlashBlend_C, the post-process cue seen as an actor in the walks).
- The matrix's "historical whiteout observation" has no citation in the matrix; the only source I found is the listen1 contact-sheet description (FIRST-PRINCIPLES.md 699), build v60.

## Hidden Grasp (MEASURED logs/feel-codexstages1205g-script-6/7/8 and 39/40; build v68 with 38 steps; READ bundle 11690-11897)
- Original stages (READ shipping-bundle.js): Inactive (timer ActivationDelay, 11690-11705) -> Active (activation sound + loop 11724-11727; enemy overlap CheckOverlap 11745-11753 -> Triggered; CheckVisibility / EndVisibilityCheck 11759-11788 play stealth/unstealth sounds and show/hide the trap mesh to a nearby enemy) -> Triggered (triggered sound + loop 11847-11850; radius decal hidden, slow capsule collision on 11857-11858; mesh hidden; minimap icon; timer DetonationDuration 11876) -> cleanup K2_DestroyActor 11880; out of health -> Destroyed.
- Run g (38 steps; v68; restore-local-hidden-grasp.js v2 is the same file as the live one: tools/pending/takeover-1209/live-vs-branch.txt "live==tip (CRLF only)"): trap seen 27003, Inactive 27004, check-overlap true 27203, Triggered 27254, gone 37251 (about 10 s). Dummy tags after: Ability.Status.Effect.Negative.Slowed + GameplayCue.Ability.AreaControl.Slow; GC_AreaControl_Slow_C x2; dummy health unchanged (trap does no damage). Report 8 and 40: dummy tags empty afterwards.
- Caveats: report 7 says entered-active 0 while configure-active 1 (the Active state is reached but not recorded as a row); visibility step "false" and bound-visibility 0: the stealth/unstealth (show to enemy) branch is NOT handled by the adapter and never tested. All 8 fx requests in the slow cue have template null (no particle template). The dummy is passive, so a slow on it cannot be observed as slower movement; only the tag is measured.
- The trap was triggered only by an enemy ALREADY inside at activation (the adapter's entry sweep). A later entrant was never tested (needs a moving enemy).
- In the 40-step runs: codexstartup1205h never picked Morrgen (tracked-traps 0 in every report); in the 40-step kit walk codexcoverage1205m the trap was NOT placed (commit 0, machine stuck in "Target").
- So: with the exact forty-step build, no Hidden Grasp was ever placed and triggered in a raw log I found. Evidence for the trigger comes from the 38-step run (same adapter file).

### Correction: Hidden Grasp in a forty-step run (MEASURED logs/feel-codexability1205p-script-11-grenade-effects-1205-collect.json)
- Run codexability1205p: v68, 40 setup steps (hands-off line 11). Its kit choice "index2"/"index1" actually left Morrgen selected (script 6 threw the smoke, script 11 placed the trap). The trap aimed at the floor 231 cm ahead was placed (BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C) and the dummy received Slowed + GameplayCue.Ability.AreaControl.Slow (GC_AreaControl_Slow_C x2; all fx templates null). No lifecycle report in that run, so the 10 s expiry in forty steps is not recorded there; it is recorded in run g (38 steps, same adapter): Inactive 27004 / Triggered 27254 / gone 37251, and after re-entry (script 39) 38251 / 38501 / 48502.
- So the failed placement in the codexcoverage1205m walk is INFERRED to be the walk's aim (body 109 degrees off the dummy), not a build fault. The same INFERENCE probably applies to Hex Barrier there, but no v68 run ever placed a Hex Barrier with a valid aim (grep of all feel-codex*.json for BP_Medic_Shield_TS_C: no hit outside that walk).

### Smoke in forty steps (MEASURED logs/feel-codexability1205p-script-6-...collect.json)
- GAP_AreaControl_VisionBlocker_C exploded 106 ms after spawn on the floor, BP_AreaControl_VisionBlockerOverlap_C spawned; no fx requested; dummy unchanged. Vision blocking itself: never measured anywhere I found.

### Splinter history check (MEASURED logs/feel-codexsetup1205e-script-7/9/18-...collect.json, v68 37 steps)
- Three Splinter throws, each 8 children: exploded 8, hidden-250 8, destroyed 8; floor throws 100 -> 30; air throw 30 -> 30 (dummy already low, no new damage). Plus q script 6: 8 more. Total 32 children: matches the matrix.
- Swarm there (script 23): dummy 30 -> 88 with Burning/Poisoned: the dummy was replaced in between (a new dummy appears in q script 11 "new-classes": BP_Spectre_Bot_ShootingRange_Dummy_C 1), so the toxin damage size is not readable from these two runs; the clean reading is the v68 walk (100/50 -> 80/30, still dropping) and v65 walk (77/7 -> 44/0).

### Meltdown in v68: never measured
- No feel-codex*.json contains BP_AreaControl_Secondary_AcidPuddle_C except the codexcoverage1205m walk (puddle spawned, dummy unchanged; body faced away). Damage was measured only on v44: logs/acid-damage-avatarhook-v44a.txt (puddle life 7, dummy 100 -> 0 in ~0.5 s steps of about 12). In the v65 walks (facing the dummy, 351 cm) the puddle spawned and the dummy took no damage (INFERRED: puddle not under the dummy; position not recorded in the walk).

## Item by item

Legend for stage status: MW = MEASURED working; MN = MEASURED not working; NT = never tested. "v68/40" = the owner's build; "cand" = only with a candidate installed for the test.

### 1. Splinter Grenade (Pinnacle slot 1)
Original (READ tools/pending/allnight/grenade/note.md section 1 table; bundle JSGA_ThrowProjectile 11417-11498, JS_BaseProjectile 67781-67792, SplinterSubProjectile 68490-68563, SpawnSplinterProjectileState 68640-68680):
1. Equip, wind-up, throw on release: MW v68/40 (codexcoverage1205m walk commit 1; q script 6).
2. Bounce sound: NT for v68 (heard? not in read-listen1 rows).
3. Parent explosion -> spawner (stand-in factory) : MW v68/40 (q-6 factory attempt "splinter", spawner life 1.3).
4. 8 children spawned with spawn sound: children MW v68/40 (8 in q-6 and walk); spawn sound heard only v60 (read-listen1-a 418: 8 requests, 3 rises).
5. Child fuse and explosion, damage: MW v68/40 (q-6: 8 exploded, dummy 100/50 -> 30/0, no pistol in the window).
6. Child burst visual (ExplosionSystem, then mesh hidden): mesh hidden MW v68/40 (hidden-250 true, notice step); burst visual MN: each child "system" null, fx-at-250 null; pictures shot-codexability1205o-022/025 show the red traces but no burst.
7. Explosion cue GameplayCue.Ability.Soldier.Splinter.Explosion (server-executed): MN (no cue-execute in q-6). Cause: executed cue only the server sent (grenade note 14.1-14.3). Recovery: described (14.3 item 3, through the bridge's existing cue-manager copy), not built.
8. Child explosion sound S_Soldier_Splinter_Explo: heard on v60 only (8 requests, 2 clear rises among overlaps); NT on v68.
9. On target: GE_RadialDamage cues, NS_FragGrenadeReaction on dummy: MW v68/40 (3 x NS_FragGrenadeReaction on Mesh in q-6); camera shake NT.
10. Charge use/recharge: NT (range infinite-ammo rule, bloom-kit.md 0.3; charges unchanged in all walks).
11. Natural zero-normal parent airburst: NT (offline tests only, gameplay-repair 47-66).
Verdict: EFFECT-WORKS.

### 2. Adrena-Link (Pinnacle slot 2)
Original (READ bundle 17641-17712, placed-and-targeted.md 174-180): slot key activates; wait for StimInjected; ApplyAdrenaline: heal-over-time effect and slow (walking) effect on self for the inject time, speed buff on the OTHER (uncontrolled) body, commit; screen drain material parameter while first person; releasing the key exits early; pull-out; thermal-vision cue.
- Activation/commit: MW v68/40 (codexcoverage1205m walk: commit 1, machine ApplyAdrenaline).
- Cue actors HealOverTime, ThermalVision, Lifetime and tags Healing/Walking: MW v68/40 (tags at 7408/8508, removed 14609).
- Actual healing of missing health: NT (health 100 and Cheat.UnlimitedHealth in every run).
- Slow on self as movement: NT (tag only).
- Speed buff on the other body: NT (no read of the other body's effects).
- Early exit on key release: NT.
- Seen/heard: yellow plus signs seen and Adrenaline_Inject loop heard on v60 only (FIRST-PRINCIPLES.md 699; read-listen1-a 422); S_Soldier_Stim_Inject_Remove_1 requested without rise (424).
- The dummy damage in this slot of the v65 walks (86/24 -> 77/7) is the pistol: the pistol was the equipped item when left was pressed.
Verdict: STARTS-ONLY (the heal never measured).

### 3. Flash Grenade (Pinnacle slot 3)
Original (READ bundle 68356-68408): fuse 1.6 s; OnExplode under HasAuthority (true locally) checks each live pawn: team rule bCanFlashAllies, line-of-sight trace, view-angle and distance curves give the duration, applies FlashedGameplayEffect; cues GC_FlashBlend (white screen); explosion sound.
- Throw/fuse/explode: MW v68/40 (walk: fuse 1.6, exploded).
- Flash on self and dummy with durations: MW v68/40 (self 0.5 s when facing away, dummy 3.2 s) and v65 (self 2.6 s, dummy 1.0 s facing). INFERRED: the original angle rule runs (it is script, local).
- White screen: seen only on v60 (FIRST-PRINCIPLES.md 699); GC_FlashBlend_C x2 created on v68.
- Explosion sound: heard v60 (read-listen1-a 115, +38.9 dB); NT v68.
- Occlusion, ally rule, alternate throw: NT.
Verdict: EFFECT-WORKS.

### 4. Hex Barrier (Bloom slot 1)
Original (READ bloom-kit.md 130-182): target preview (TA_Medic_Shield), confirm, place montage, commit, BP_Medic_Shield_TS_C with four BP_Medic_ShieldSection_TS_C (150 health each, crack visuals, hit cue, break cue), deploy + loop sound, blocks shots and movement, end-of-life/round reset destroys it; lifetime unknown (not in script).
- Placement with 4 sections: MW on v65 (death65b walk: shield + 4 sections registered). MN in the only v68/40 test (codexcoverage1205m walk: commit 0, stuck in "Target", only the target actor) - INFERRED aim (body 109 degrees off), not proven.
- Blocking bullets/players: NT anywhere.
- Section health, breaking, break cue: NT.
- Lifetime/expiry: MN-ish: on v60 "still standing minutes later (it has no lifetime here)" (FIRST-PRINCIPLES.md 700); original lifetime unknown.
- Seen/heard: honeycomb wall seen and MedicShieldActor deploy + loop heard on v60 (read-listen1-a 127-128, 429-430).
Verdict: STARTS-ONLY.

### 5. Twin Mend (Bloom slot 2)
Original (READ bloom-kit.md 233-278; bundle 13920-14064): TargetSelection; alt-fire heals self only if missing health; primary fire on a valid injured friend should go to HealTarget, but the client script has only the voice line there (13970-13983) - the transition is INFERRED server-only; heal montage notify commits and applies the heal effect.
- Activation into TargetSelection: MW v68/40 (walk: machine TargetSelection, commit 0).
- Self-heal at full health refuses (original rule): MW (no commit; heal-fail sound requested 2x without rise on v60, read-listen1-a 432).
- Heal of an injured teammate: NT; and the transition is missing from the build. Candidate mod/candidate/twin-mend-transition.js only (not in the manifest); its one live call (g script 31) was "invalid-target" with target null.
- Heal of oneself when injured: NT (unlimited-health tag; no injury arranged).
Verdict: NEEDS-OTHER-PLAYER (and the heal-other path is also missing from the default build).

### 6. Swarm Grenade (Bloom slot 3)
Original (READ bloom-kit.md 321-356): throw; projectile explodes; toxin area actor BP_ToxinSphere_C (server spawn, stood in by restore-local-explosion-actors.js); poison damage over time, burning/poisoned status; NS_ToxinGrenade_Explosion and S_Guardian_Toxin_Explo.
- Throw/explode/sphere: MW v68/40 (walk; q-11).
- Poison and burning on dummy with health+armor damage: MW v68/40 (walk 100/50 -> 80/30 and still falling; tags at 16310). Left-press threw the grenade, no pistol.
- Explosion particle request NS_ToxinGrenade_Explosion: MW v68/40 (q-11 fx system-at). Whether it is visible: picture only on v60 (yellow cloud).
- Explosion sound: heard on v60 (1/1); NT v68.
- Duration, end, sphere removal, tag removal: NT (tags still on at end of window; they cleared only after a kit change).
- Team rules (self/ally): NT (self had unlimited health).
Verdict: EFFECT-WORKS.

### 7. Smoke Shift (Morrgen slot 1)
Original (READ projectiles.md section 3, Morrgen): throw GAP_AreaControl_VisionBlocker_C -> BP_AreaControl_VisionBlockerOverlap_C smoke that blocks vision for about 14 s; alternate underhand throw GAP_AreaControl_SmokeAndPuck_C (smoke with the puck) "not served".
- Throw and smoke actor: MW v68/40 (walk; p-6).
- Lifetime ~14 s: MW on v35 only (logs/smoke-lifetime-v35a.txt life 13.98 -> 0.03).
- Vision blocking: NT anywhere (no line-of-sight or visibility read).
- Seen: teal dome on v60 pictures; smoke break sound requested without rise on v60.
- Alternate smoke-with-puck: NT, and noted as not served.
Verdict: STARTS-ONLY.

### 8. Meltdown (Morrgen slot 2)
Original (READ projectiles.md section 3; SPECTRE-MERGED.md 29/48 via bloom-kit.md 351): throw GAP_AreaControl_Secondary_C -> BP_AreaControl_Secondary_AcidPuddle_C, 7 s, periodic damage, acid break sound.
- Throw and puddle: MW v68/40 (walk).
- Periodic damage: MW only on v44 (acid-damage-avatarhook-v44a: about 12 per 0.5 s, life 7); in the v65 and v68 walks the dummy took none (placement relative to dummy not recorded).
- Lifetime/cleanup: v44 only.
- Sound: acid break heard on v60 (1/1). Picture: none recorded for acid in FIRST-PRINCIPLES 699-701.
- Team rules, alternate throw: NT.
Verdict: STARTS-ONLY for v68 (effect proven only on v44).

### 9. Hidden Grasp (Morrgen slot 3)
Stages and status: see the Hidden Grasp section above.
- Place: MW v68/40 (p-11); MN in the codexcoverage1205m walk (aim).
- Inactive -> Active -> trigger on an enemy inside -> Slowed on dummy -> gone after ~10 s: MW v68 (38 steps, run g, twice, adapter in setup); trigger + Slowed also in v68/40 p-11.
- Trigger by a later entrant: NT (needs a moving enemy).
- Stealth/unstealth to a nearby enemy (sounds, mesh show/hide): NT, adapter does not bind it.
- Activation/triggered sounds: NT (no audio of the trap anywhere).
- Slow as slower movement: NT (passive dummy); slow cue fx templates null.
- Seen: blue placing circle and cyan area on v60 (FIRST-PRINCIPLES.md 701).
Verdict: EFFECT-WORKS (slow tag on the enemy measured; presentation and the later-entrant path unverified).

## The other agent's claims, checked against the raw files
1. Splinter "four default throws across three entries, 32 children exploded, hid within 250 ms, destroyed; floor 100 -> 30; latest throw zero listeners": HOLDS (codexsetup1205e scripts 7/9/18: 3 x 8; codexability1205q script 6: 8; q notice report "listening":0). Note three of the four throws were on 37 steps, one on 40.
2. Splinter "visible burst cue remains unresolved": HOLDS (q-6 child system null; pictures 022/025 show no burst).
3. Adrena-Link "commit, healing/thermal cue actors, healing tag, later tag removal": HOLDS (death65b slot 1; repeated in the v68 walk).
4. Flash "detonation; self/dummy flash tags applied and removed": HOLDS. "historical whiteout observation": PARTLY, no citation in the matrix; the only source is FIRST-PRINCIPLES.md 699 (v60 contact sheets judged by an agent).
5. Hex Barrier "barrier plus four registered sections": HOLDS for v65 (death65b). Not reproduced on v68: the only v68 attempt did not place.
6. Twin Mend "real enemy/no-target case correctly refuses without committing": PARTLY. g script 31 shows one call, decision invalid-target, target null: a no-target case. No enemy target is recorded. 16 offline tests not checked.
7. Swarm "projectile to toxin sphere; poison/burning; armor and health damage; later explosion-particle request": HOLDS (walks; q-11 NS_ToxinGrenade_Explosion).
8. Smoke "creation, visibility and ~14 s lifetime": PARTLY. Creation holds (v68), lifetime holds (v35a). No vision-blocking measurement exists.
9. Meltdown "acid actor/particles, ~7 s lifetime, original periodic damage": HOLDS for the old build v44 only (acid-damage-avatarhook-v44a); not seen in any v65/v68 run.
10. Hidden Grasp "default startup and re-entry: finds existing enemy, slows, expires ~10 s; tags clear; guards and errors clean": HOLDS on run g (38 steps), reports 7/39 and 8/40. Re-entry holds. The cited run is not the forty-step startup, but p-11 (40 steps) shows place + Slowed.
11. "The death65b and sound65 walks show an actor or effect in 26 slots; Twin Mend does not commit": HOLDS for my nine (8 actors, Twin Mend commit 0).
12. Orchestrator's pointer: "the walk inside run codexfollowup1205n": DOES NOT HOLD. That run has no kit stage; the v68/40 walk is codexcoverage1205m.

## Problems found
- No sound capture and (except Splinter) no picture of any of these nine items exists on v68. Everything "seen and heard" is v60 (listen1), judged by an agent, not by the owner.
- The v68/40 nine-kit walk stood 109 degrees off the dummy, so its dummy readings say nothing, and the two placed items did not place in it.
- No test anywhere consumed a charge or measured cooldown or recharge (range infinite-ammo rule, bloom-kit.md 0.3; all walks charges unchanged).
- Every heal (Adrena-Link, Twin Mend self) is untestable while Cheat.UnlimitedHealth keeps the player at 100.
- Twin Mend's heal-other transition is missing from the default build; the candidate is not in the manifest.
- Splinter's burst visual and explosion cue are missing (server-executed cue); route described in notes, not built.
- Dummy replacement between throws (q-11, e-23 "new-classes" dummy) makes Swarm damage numbers in those runs unreadable.
- The probe kit choice can silently pick a different kit (p: "index2" left Morrgen selected).
- No secrets were seen in the files I read.

## What I could not establish
- Whether Hex Barrier places on v68 with valid aim (never tried).
- The original lifetimes of Hex Barrier and Swarm cloud (Blueprint data, not in script).
- Whether any of the nine sound on v68.
