# abil3, Morrgen and Monark uses: independent check

Sources: D = logs/abil3-readings.txt line; rec = the use's record, assembled by me from its collect pages
(scratch chk/asm.py, joined page by page; every line parsed); bundle = shipping-bundle.js line; pictures looked at
as whole frames (contact sheets in chk/, plus 066 alone). Picture numbers: the picture state reply
(feel-abil3-script-75) lists the 80 asks in order, so meltdown 057-059, hidden-grasp 060-064, siphon 065-069,
forcefield 070-076, smoke 077-080.

Sampling that matters for every timing below (READ, mod/probe/ability-measure3-run.js): TICK_MS 20, SLOW_EVERY 5,
CENSUS_MS 250 (line 31). New actors' first/gone times and actor state-machine states are read only in the census
(lines 897-925), so every 250 ms; tags are read every tick only when the use has `every` (line 867), and none of these
five uses has it (D309, 362, 415, 471, 546), so tags are read every 100 ms; ability states, dummy health (hp) and
redeploy states are read every tick.

## Verdicts

- meltdown-1 CONFIRMED. rec tracked: puddle first 2103, gone 9127 (7024 ms), life-span 6.99 at first sight (D328);
  both ends are census times (+-250 ms). Puddle drawn in 058 (m1500) and 059 (m4000), absent in 057 (before).
  The 7 s match is the actor's own life-span running out, which is what the reader says.
- meltdown-2 CONFIRMED. rec dummy-hp per tick: 2123, 2623, 3123, 3605, ... 8106, steps of 12; dummy-changes 95/43,
  90/36 ... 65/1, 54/0, then 12 of health. Small correction: the puddle's 2103 is a census time; the grenade exploded
  at 2089 (D332), so the first tick is 34 ms after the explosion. No AcidPuddle/Meltdown name in the bundle (grep);
  Burning tags at 54927, 55217, 55244, 55419.
- meltdown-3 PARTLY. Holds: death at 8106 (6405 ms from the use, t-use 1701), tags removed 8203 (100 ms tag reads),
  puddle gone 9127. But the question is not wholly unsettled: abil1b saw "the burning tags removed at 9106, 20 ms
  before the puddle went" (tools/pending/abilities/measure/abil1b-judgement.md 270-271). Also unmentioned: two more
  GC_Burning_C actors appeared at rec 8349 (D330-331, 357-358), after the death and the tag removal.
- meltdown-4 CONFIRMED. Puddle [-805,-8855], dummy [-800,-8870]: 5 and 15 cm, 15.8 cm horizontally (D318, 328).
- grasp-1 PARTLY. Holds: machines-started 1 (our activateStateMachine, restore-local-hidden-grasp.js 201),
  call-check-overlap 1 = entry-checks 1 = entry-triggered 1 (rec step-after), so the only CheckOverlap came from
  the entry snapshot (133-148). "The arrival delegate never fired" is not what the counters can show: the listener
  (line 126) counts only through checkOverlap and only while the trap is Active and ours (ownedActive, 94-98); the
  trap left Active inside the same call, so a firing at any other moment would leave no count.
- grasp-2 PARTLY. Holds: Inactive seen 6664, slow tags 6845, Triggered seen 6921 (rec actor-states, tag-changes);
  ActivationDelay 0.2 (bundle 11964), timer 11696, Activate 11704-11706; Active is passed inside one call because
  our entry wrapper calls CheckOverlap right after the original onEnterState (133-148), which explains entered-active 0.
  Wrong: the resolution is not about 50 ms. States are census reads (250 ms), tags 100 ms reads; Inactive may have
  begun up to about 250 ms before 6664. The run is consistent with 0.2 s but cannot tell it from 0.1 or 0.4 s.
- grasp-3 CONFIRMED. D406-407 (decal hidden, capsule 1, mesh invisible); bundle 11857-11867, 11876-11881, 11965
  (DetonationDuration 10). Slowed 1108 to 11103 ms (9995, 100 ms reads); trap gone 11062 (census), 9954 ms after the
  first slow tag. Pictures: 062 circuit pattern + SLOWED, 063 ring + SLOWED (at rec 16743, 56 ms before the trap
  was gone), 064 nothing, no SLOWED.
- grasp-4 CONFIRMED. rec tag-changes: thrower gains the same Slowed and cue tags at 6845 and loses them at 16840;
  trap 222 cm from the thrower (D375), slow radius 589 (D406); SLOWED on the HUD in 062 and 063; bundle 11750 (team
  filter in CheckOverlap only), 60150-60151 (JS_SpectreOverlapActor is an empty subclass of the native class).
- grasp-5 CONFIRMED. D408; steps.visibility false in step-before and step-after; bundle 11759-11790. Note: with
  visibility off, even a moving pawn would reach CheckVisibility only if the native side binds it.
- siphon-1 CONFIRMED. Projectile first 5776 (= SpawnWave@5776, D426), gone 7632 (D433): 1856 ms; bundle 31531-31534
  (ActiveTimer), 31664-31671 (ShuttingDown then destroy), 31706-31707 (1.56, 0.25).
- siphon-2 CONFIRMED. D454, 461: 100/50 -> 80/50 at 5915; Drained tags at 5915; bundle 31572-31591, 31703. Not said:
  the wave's spawn forwarding, Active handler and overlap binding are our step's (restore-local-siphon-wave.js 1-4;
  D460 spawnCalls 1, configured 1, overlapCalls 8): the original handler's code ran through our binding.
- siphon-3 CONFIRMED. rec tag-changes 5915: thrower and other body both + Overhealed and its cue. HUD looked at:
  065 100, 066 125, 067 125, 068 124, 069 122 with OVERHEALED. Bundle 31614-31635: heal clamped to 100 - health, the
  rest as overheal stacks capped by StackLimitCount; the 25 cap is INFERRED, as the reader marks.
- siphon-4 PARTLY. Numbers hold (rec projectile rows: 110272 cm max, values near +-65,536 such as 65365 / -65054,
  agreement only at 6013 with a non-zero velocity). Against "no travelling wave body is seen": picture 066 (m300 =
  rec 6013, the one row where actor and simulation agree, 62 cm from the dummy) shows a purple wedge-shaped glow on
  the floor at the dummy's feet with white line particles; whether it is the wave or the drain cue cannot be told
  from the frame. Also: abil1b saw the same far-off readings for Recon Wing (abil1b-judgement.md 386-388); and in
  the rows the read place moves in the simulation's own direction (steps about -3000/+8700/-1690 against -9/+26/-5),
  at a rate proportional to the row spacing (15 ms rows give about two thirds of a 21 ms row's step). INFERRED from
  both: a read pattern of the probe across classes is more likely than a real jump; not settled.
- siphon-5 PARTLY. Code reading right: onFixedTick returns when IS_CLIENT (bundle 31549-31551), IS_CLIENT true for net
  modes 0, 2, 3 (7982). But "works as the original" holds only for the original's standalone mode: on the live
  dedicated server (net mode 1, IS_CLIENT false) the marks were spawned and given a team by multicast (31562-31564),
  so players of the live game will have seen them (INFERRED from the multicast).
- force-1 CONFIRMED. D482: Applying 4637, WindingDown 8852 (4215), None 9652 (800); per-tick reads. Bundle 32024-32031
  (PreWindDown timer from group entry), 32051-32055 (Applying is in PreWindDown), 32200-32206, 32411-32412.
- force-2 PARTLY. Holds: Starting / Active / ShuttingDown with hit-mesh 0 / 1 / 0 (D495, 502, 516); bundle 33404-33419,
  33438-33440, 33493-33500, 33554. Not right: the barrier states are census reads, so "ShuttingDown 125 ms after the
  ability ended" is census lag (ShuttingDown began between about 9516 and 9777, the ability ended at 9652). The
  startup bracket: the barrier's spawn cannot precede the group entry (Applying first read 4637, None one tick
  earlier), Active was read at 5856 and not at the census before (about 5595): startup between about 785 and 1239 ms,
  which does not contain 1.25 s (marginally), INFERRED a possible asset value like ActiveDuration. "Drawn only while
  it is up": 071 (m500, rec 5110, Starting, collision 0) already shows the barrier forming.
- force-3 PARTLY. Measured: shot blocked 3/4 at 2 and 4 s, sight 0/4 (D501, 508), shot-back meets it at 290 cm (D498).
  But the measured profile is 'Custom' (D495, 502, 509), not 'BlockAllDamage' that the script sets (33565); what
  is measured is the responses: visibility 0, shot channel 2.
- force-4 CONFIRMED. D495/502: health 300 (GetCurrentHealth, probe 599); bundle 33566 InitialHealth 250. Missed beside
  it: ignore-same-team reads false (D495) while the script sets true (33567).
- force-5 CONFIRMED. D539-542, D550; rec tracked gone None, hidden-end False; bundle 33479-33480 empty timer, 33490,
  33581 empty OnBeginDissolving; no destroy or life-span call in 31940-33620 (grep).
- smoke-1 CONFIRMED. D558-562, 587-589; bundle 12333 InitialLifeSpan 14. 13.78 s is census-to-census; the life-span
  13.76 at first sight places the spawn about 6145, at the explosion (6148), so the life is about 14 s.
- smoke-2 PARTLY. D590-595 hold (577 ms Traveling, 1264 cm, Ethereal 503 to 1003). But only Throwing/Deploying come from
  the original's code (bundle 13001-13020); the disc's spawn is our stand-in restore-local-puck.js (manifest 38;
  tools/pending/abilities2/workflow-result.json 485: SpawnRedeployDiscForPlayer stripped, served by that step).
- smoke-3 CONFIRMED. D567, 571, 575; 078-080 filled with smoke (the other body's name marker [4m] shows through).
- session-1 PARTLY. Holds: D20-29 ok, D31-35 complete, 80 files, D623; bridge 158 refusal, accepted at 144950328
  (110 ms), no error lines. "The range's own unlimited-items rule" is a note, and the cited line marks charge use
  "NT" (takeover-1209/abilities-a.md 97). Not said: the session's answer is NOT COMPLETE (D626-627, the flash uses).
- session-2 CONFIRMED. rec smoke-underhand leftovers: 20; this group's 13 (meltdown 5, grasp 2, siphon 4, forcefield 2).
- sound-1 CONFIRMED. D611-622 rises 6.5 to 33.9 dB at presses only; bundle 11846-11847, 12338, 31597, 32106.

## Missed (at most 8)

1. Sampling: actor first/gone/states every 250 ms and tags every 100 ms in all five uses (probe 31, 867, 897-925);
   several durations above carry that error.
2. Barrier fields differ from the script beyond health: ignore-same-team false (D495) against 33567, profile Custom
   against 33565.
3. Barrier startup bracket excludes 1.25 s (D482 with rec actor-states 4811 / 5856).
4. abil1b already saw burning end 20 ms before the puddle went (abil1b-judgement.md 270-271).
5. Two GC_Burning_C actors appear after the dummy's death (D330-331, 357-358), unexplained, left standing.
6. Siphon drain and heal run through our step's binding (restore-local-siphon-wave.js 1-4; D460): 8 overlap calls,
   one drain.
7. The far-off actor readings were seen before for Recon Wing (abil1b-judgement.md 386-388); 066 shows a glow at the
   dummy at the one moment the reads agree.
8. Smoke radius has a measured lower bound: vis-back meets the smoke at 0 cm (dummy inside) and the eye's trace meets
   it 55-60 cm out while its centre is about 458 cm from the eye (D552, 561, 567): the blocking volume reaches about
   400 cm from its centre (INFERRED, sphere assumed).
