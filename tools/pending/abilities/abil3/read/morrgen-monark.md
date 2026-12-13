# abil3: Morrgen (Meltdown, Hidden Grasp, Smoke Shift underhand) and Monark (Siphon Wave, Forcefield), read against the original

Sources: digest logs/abil3-readings.txt (cited "D nnn"); records rebuilt from the collect pages
logs/feel-abil3-script-39..42 (meltdown), 44..47 (hidden-grasp), 52..55 (siphon-wave), 57..60 (forcefield),
65..68 (smoke-underhand) (cited "rec <use> <key>"); bundle = runtime/inspected-assets/.../shipping-bundle.js.
Record times ("rec ms") count from the use's start; digest times "from the use" count from the press.
Pictures by write time: meltdown 057-059, hidden-grasp 060-064, siphon-wave 065-069, forcefield 070-076,
smoke-underhand 077-080 (all 1280x720, looked at whole).

## Summary (at most 30 lines)
- Meltdown: the acid lands 46 cm from the aim, the puddle is drawn (058, 059) and lives 7.02 s, burning the dummy
  12 points every ~0.5 s from 20 ms after it lands until the dummy dies at 6.4 s. The damage, tick and puddle
  numbers are Blueprint data the script never names: no original figure to compare. The dummy (150) died before
  the puddle ended, so "burning stops with the puddle" was not seen this time; the radius was not measured.
- Hidden Grasp: the trap behaves as its script says once started: decal hidden, slow capsule on, mesh hidden,
  slow tags on the dummy for 9.995 s against DetonationDuration 10 s, trap gone after 10 s. But both its start and
  its trigger came from our step (it starts the machine itself and its entry snapshot calls the game's own
  CheckOverlap); the arrival delegate never fired. The thrower was slowed by its own trap (tags, cue, "SLOWED" on
  the HUD in 062/063); whether the original slows its owner is not in the script: open.
- Smoke Shift underhand (first measurement): AltFire with the smoke in hand throws GAP_AreaControl_SmokeAndPuck_C;
  the smoke appears (through our explosion step) and lives 13.78 s against InitialLifeSpan 14 s; the redeploy machine
  runs Throwing > Deploying > Traveling > None and the other body travels 1264 cm to the disc in 0.58 s, as the
  original's VisionBlockerAndPuck code drives it. The smoke blocks sight (not shots) at 1.5, 4 and 8 s; the view is
  filled with smoke (078-080). Its end of blocking and its radius were not read.
- Siphon Wave: life 1.856 s against 1.56 + 0.25 s, drain 20 against min(20, health-1), overheal tags and cues on both
  bodies as the script's all-avatars heal: works. The probe cannot read the overheal (health reads 100); the HUD
  shows 125 > 124 > 122. The wave's own actor place is read wildly wrong (up to 1.1 km off, wrapping near 65,536)
  while the simulation runs straight through the dummy: open. No floor marks, which the original's own code skips
  in net mode 0 (31550 with 7982).
- Forcefield: barrier Starting > Active > ShuttingDown with its HitMesh collision 0 > 1 > 0 exactly as 33416, 33439,
  33498; it blocks shots (3 of 4 lines) and not sight; wind-down 0.8 s as the script. Differences or open: the
  period before wind-down is 4.215 s against the script default 4.7 s (an asset may override it); barrier health
  300 against the script's 250; and the barrier actor is never removed (still standing, invisible, collision off,
  at 25 s and at the next use): the script's shut-down timer does nothing (33479-33480), so what removed it in
  the original is unread.
- Session-wide: all forms and kit lines ok; no charge was spent in any use (the range rule); the GameplayCue actors of
  each use stay alive and are hidden at the end (engine cue recycling, INFERRED), the barrier is the only non-cue
  leftover of this group; the bridge log has one guard refusal at the range entry, retried at once with success, and
  no errors. The ANSWER line is NOT COMPLETE only because of six flash lines outside this group.
- Sound: the digest gives only the level rise at each press; nothing at the trigger, puddle, smoke, wave or barrier
  loop, so no sound of these abilities' effects is established.

## Meltdown (Morrgen secondary; D 307-358)
1. Measured. Fresh dummy 30 -> 150 (D 312). Press SecondaryEquipment at rec 602, Fire+Confirm at rec 1707 (rec
   meltdown steps). ThrowSM WindUp 1749 > Release 1867 > ThrowProjectile 1950 > None 2325 (D 323). Projectile
   GAP_AreaControl_Secondary_C 1950-2207, exploded 2089 at [-805,-8855,2], 46 cm from the aim, flight 0 cm off its
   simulation (D 332-333). Puddle BP_AreaControl_Secondary_AcidPuddle_C rec 2103 -> 9127, life-span 6.99 at first
   sight (D 328); 402 -> 7426 ms from the use (D 353). Dummy health+armour (rec meltdown dummy-hp, D 351): 150 at
   -1676, then 138, 126, 114, 102, 90, 78, 66, 54, 42, 30, 18, 6, 0 at 422, 922, 1422, 1904, 2403, 2924, 3424, 3904,
   4405, 4925, 5425, 5905, 6405 ms: 12 per tick every ~500 ms. Split (rec meltdown dummy-changes): health -5,
   armour -7 per tick (100/50 -> 95/43 -> ... -> 65/1), then 54/0 and -12 health per tick. Burning tags (5 tags)
   402 -> 6502 ms (D 352; rec tag-changes 2103 +, 8203 -), i.e. until the death. Died rec 8106, a new dummy at rec
   9647 (100/0, then 100/50 at rec 9808), never burnt (the puddle was gone at rec 9127). GC_Burning_C,
   GC_Burning_SFX_3p_C, GC_Burning_SFX_C first 402 ms, two more GC_Burning_C first 6648 ms, all still there at the
   window end (D 354-358), hidden at the end (rec tracked hidden-end True). Charges 2 -> 2 (D 324).
2. Original. Not in script: the bundle has no Meltdown, AcidPuddle or GAP_AreaControl_Secondary class; only the
   Burning tags (bundle 54927, 55217, 55244, 55419). Earlier READ: the puddle's damage is Blueprint
   (tools/pending/abilities/measure/abil1b-judgement.md 275). Damage, tick, duration and radius live in assets.
3. Comparison: see findings meltdown-1..4.
4. Pictures: 057 (before: dummy, pistol), 058 (1.5 s: dark puddle with green swirl around the dummy's feet, green
   flames on the dummy), 059 (4 s: same, larger flame sprites). The projectile in flight is in no picture (none
   asked). No screen effect expected for the thrower (not burning).
5. Sound: D 611-613: SecondaryEquipment +10.0 dB at +200 ms; Fire/Confirm +20.1 dB at +190 ms. Only the throw;
   nothing read at the landing or during the burn.

## Hidden Grasp (Morrgen tertiary; D 360-411)
1. Measured. In hand at rec 5740 (D 371); PlaceSM Target 4823 > PlaceAnim 5761 > WindDownAnimState 6560 > None
   6664 (D 373). Targeting actor TA_..._Duality_SlowTrap_C rec 4844-6664, trap
   BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C rec 6664 -> 16799 at [-752,-9009,0], 4 cm from the aim, 147 cm
   from the dummy, 222 cm from the thrower (D 375-376, 406). Trap machine (rec actor-states): Inactive 6664,
   Triggered 6921; Active never seen. Slow tags on dummy AND thrower at rec 6845, off at 16840 (rec tag-changes);
   D 411: dummy Slowed 1108 -> 11103 ms (9995 ms). Trap at 3000 and 11000: state Triggered, decal hidden true /
   visible false, slow capsule collision 1 radius 589, trigger radius 366, mesh visible false, health 5, life-span 0
   (D 406-407; at 500 ms the trap did not exist yet, rec m0 trap []). Step counts (rec step-before/after, D 404):
   traps-seen 1, machines-started 1, entered-inactive 1, entered-active 0, entered-triggered 1, transitions 1,
   bound-overlap 1, call-check-overlap 1, check-overlap-true 1, entry-sweeps 1, entry-occupants 2, entry-checks 1,
   entry-triggered 1, errors 0. GC_AreaControl_Slow_C at the dummy and at the thrower from rec 6921, alive to the end,
   hidden at the end (D 377-378; rec tracked). Health 100/50 unchanged (D 398).
2. Original. Trap class JS_AreaControl_SlowTrap_Placeable (bundle 11950-11987): ActivationDelay 0.2,
   DetonationDuration 10, DestructionDuration 2 (11964-11966), SphereOverlap 600 (11986). Inactive starts a 0.2 s
   timer then Active (11694-11706). Active.CheckOverlap: a pawn of another team -> Triggered (11745-11755).
   Triggered: decal hidden (11857), TriggeredSlowCapsuleComponent collision 1 (11858), mesh NoCollision (11860),
   VFX with Duration, mesh invisible (11864-11867), timer DetonationDuration then exit and destroy (11876-11881).
   Active's CheckVisibility/EndVisibilityCheck un-hide/hide the mesh for enemies inside the visibility sphere
   (11759-11790). The slow itself (who is slowed, how much) is applied by the native overlap actor
   (JS_SpectreOverlapActor is an empty subclass of ASpectreOverlapActor, 60150-60151): not in script. Radii and
   health 5 are asset values.
3. Our step (mod/restore-local-hidden-grasp.js): it starts the trap's machine itself (`activateStateMachine
   ('Inactive')`, line 201) and, after the game's own Active.onEnterState, snapshots the occupants and calls the
   game's own CheckOverlap on each (lines 133-151); it also binds the detonation component's begin-overlap to
   CheckOverlap (lines 123-129). check-overlap-true counts every true return of that one helper (line 102), so the
   one call counted in both entry-triggered and check-overlap-true: the trigger came from the entry snapshot.
4. Pictures: 060 before; 061 (500 ms): the placement view (blue floor overlay, a ghost of the device, the device in
   hand, HUD charge 1/0); 062 (3 s): the triggered trap's cyan circuit pattern across the floor, a cyan screen tint
   and cracked-glass marks at the edges, "SLOWED" above the thrower's HUD; 063 (11 s): a cyan ring on the floor,
   tint and "SLOWED" still; 064 (13.5 s): nothing. The dummy shows no visible slow effect in any frame (static).
5. Sound: D 614-616: slot press +6.5 dB at +230 ms; Fire/Confirm +17.0 dB at +230 ms. Nothing read at the trigger
   (rec 6845) when the original plays TriggeredAudioEvent (11846-11847).

## Siphon Wave (Monark tertiary; D 413-467)
1. Measured. SiphonWaveSM Equipped 5012 > WaitingToSpawn 5735 > SpawnWave 5776 > None 6456 (D 426). Projectile
   GAP_SiphonWave_C rec 5776 -> 7632 (D 433), no explosion. Its rows (rec siphon-wave projectiles): the simulation
   column runs from the eye [-686,-9201,154] in a straight line about 26 cm per 21 ms, past the dummy
   ([-820,-8811,79] at rec 6013) and down to z -67 at rec 6477; the actor and collision columns jump by ~3000 cm per
   row and wrap near +-65,536 (e.g. -63035 -> 5561 -> 63114), except at rec 6013 where all three agree. Dummy 100/50
   -> 80/50 at rec 5915 (D 454, 461), Drained tags and cues from rec 5915 still on at 3000 ms (D 441-453).
   Overhealed tags on the thrower and on the other body at rec 5915; cooldown tags on both at rec 5818 (rec
   tag-changes; D 455, 463-467). GC_Medic_OverHeal_C at both bodies, GC_Drain_C and GC_ForceFeedback_Light_C at the
   dummy, alive and not hidden at the window end (D 429-432; rec tracked hidden-end False). The probe reads the
   thrower's health 100 -> 100 (D 455). Other body never moved (D 462). Step: spawnCalls 1, accepted 1, configured 1,
   overlapCalls 8, errors 0 (D 460). No other new actor (rec other-new []).
2. Original. JSGAP_SiphonArea_Overlap (31699-31720): HealAmount 40, DrainAmount 20, bDoOverheal true,
   DelayHealUntilEnd false, ActiveTimer 1.56, ShuttingDownTimer 0.25. Active: timer then ShuttingDown (31531-31534),
   ShuttingDown: timer then exit and destroy (31664-31671). Overlap: other team only; drain min(DrainAmount,
   health-1), first removing overheal stacks (31572-31591); on the first enemy hit, heal all valid owner avatars
   (31592-31607): heal up to missing health, the rest as overheal stacks capped by the effect's StackLimitCount
   (31609-31644). Floor marks JS_SiphonGeoOverlapActor spawned every 0.05 s by onFixedTick, which returns at once
   when IS_CLIENT (31549-31568); IS_CLIENT and IS_SERVER are both true in net mode 0 (7981-7982).
4. Pictures: 065 before; 066 (300 ms): white line constellation on the dummy, a purple glow at its feet, the device
   raised, HUD 125, "OVERHEALED", cooldown 4.7, cyan plus icons at the screen edges; 067 (800 ms): lines fading,
   125, cooldown 4.2; 068 (1.6 s): 124, 3.4; 069 (3 s): 122, 2.0. No distinct travelling wave body is seen in any
   frame (only the glow at 300 ms, when the simulation is at the dummy).
5. Sound: D 617-619: slot press +10.4 dB at +250 ms; Fire/Confirm +33.9 dB at +30 ms (the loudest press of the
   group). The hit sound (31597) and the overheal are not told apart.

## Forcefield (Monark primary, slot key alone; D 469-542)
1. Measured. IceBlockSM Applying 4637 > Active 5973 > WindingDown 8852 > None 9652 (D 482). Thrower tags (rec
   forcefield tag-changes): EquipmentDown, Invulnerable, BlockFire, BlockSprint 4714 -> 9714; the cue tag
   GameplayCue.Ability.Remnant.Invulnerable 4714 -> 6015. BP_Forcefield_Barrier_C first rec 4811 at the thrower
   (0 cm, D 485), BarrierSM Starting 4811 > Active 5856 > ShuttingDown 9777 (rec actor-states). Parts (D 495-530):
   500 ms Starting, collision enabled 0, hit-mesh 0; 2000 and 4000 ms Active, enabled 1, hit-mesh 1, HitMesh radius
   107 with the eye inside (D 503, 510); 6500, 10000, 20000 ms ShuttingDown, enabled 0, hit-mesh 0, visible
   [False] (D 540-542). Vis response 0, shot response 2 at every moment; across the line: shot blocked by own 3/4
   at 2000 and 4000, 0/4 otherwise; vis blocked 0/4 always (D 494-529); shot-back from the dummy meets the barrier at
   290 cm (D 498, 505). Barrier fields health 300, ignore-same-team false (D 495). Barrier not gone at window end
   (D 539), still standing 4 s into the next use (D 550), alive in the leftovers (rec smoke-underhand leftovers),
   bHidden false at the end (rec forcefield tracked hidden-end False). Dummy untouched (D 533).
2. Original. JSGA_IceBlock (32408-32427): ActiveDuration 4.7, WindDownDuration 0.8, DestroyedDuration 3, all
   EditDefaultsOnly (32440-32447). Applying and Active are in the PreWindDown group whose timer is ActiveDuration
   (32051-32056, 32099-32104, 32024-32031); WindingDown lasts WindDownDuration then ends (32200-32206). The
   BarrierUp group spawns the barrier at the owner, attaches it (31963-31979) and calls beginShutdown on exit
   (31987-31995). Barrier JS_IceBlock_Barrier (33543-33606): StartupTime 1.25, ShutdownTime 0.5, HitMesh profile
   BlockAllDamage (33565), InitialHealth 250 (33566), bIgnoreDamageFromSameTeam (33567); Starting: collision 0,
   timer 1.25 s then Active (33404-33419); Active: collision 1, same-team damage 0 (33438-33449); ShuttingDown:
   collision 0, tick off, and a timer whose callback is empty (33476-33500). Nothing in script destroys it.
4. Pictures: 070 before; 071 (500 ms): the device in the hand inside a translucent hexagonal ring, white beams at
   the corners, "INVULNERABLE"; 072 (2 s) and 073 (4 s): a violet tint over the whole view with white wireframe
   lines (the dome around the thrower), "INVULNERABLE"; 074 (6.5 s), 075 (10 s), 076 (20 s): no barrier drawn, pistol
   in hand. Drawn while up, gone when down: as the parts read.
5. Sound: D 620: the slot press +25.7 dB at +10 ms. The loop 'Remnant_Forcefield' (32106) and the wind-down and
   dissolve sounds (32196-32198, 33481-33486) are not read.

## Smoke Shift underhand (Morrgen primary + AltFire; D 544-595)
1. Measured. In hand at the AltFire press: BP_AreaControl_VisionBlocker_Equipment_C at 5725 (D 585-586). ThrowSM
   Equipped 5426 > WindUp 5746 > Release 5885 > ThrowProjectile 5926 > None 6328 (D 556). Projectile
   GAP_AreaControl_SmokeAndPuck_C 5926 -> 6266, exploded 6148 at [-827,-8793,0], life-span 4 (D 558, 562), 0 cm off
   its simulation (D 563). Smoke BP_AreaControl_VisionBlockerOverlap_C rec 6385 -> 20169, life-span 13.76 at first
   sight (D 561), 663 -> 14447 ms from the use (D 588). Disc AC_DualityRedeployDisc_C and AC_DualLife_ChannelingFX_C
   rec 6385 -> 7690 (D 559-560). Redeploy machine None > Throwing 163 > Deploying(SmokeAndPuck) 204 >
   Traveling(disc) 426 > None 1003 ms (D 590). Other body [431,-8930,62] -> [-826,-8793,62], 1264 cm (D 591);
   Ethereal 503 -> 1003 ms (D 595); it stays crouched and inactive (D 592-594). Thrower: Ability.Recalling 5926 ->
   6328 (rec tag-changes). Our explosion step: seen 14 -> 15, bound 0 -> 1, exploded 0 -> 1, spawned 0 -> 1, base
   calls 11 -> 12, grenade factory 2 -> 2 (D 589; rec step-before/after). Traces at 1500, 4000, 8000 ms: sight body
   to dummy blocked by the smoke at 55-59 cm, vis-forward at 60 cm, vis-back at 0 cm; shot-forward reaches the
   dummy at 354 cm (D 567, 571, 575). Charges 2 -> 2 (D 557).
2. Original. JSGA_AreaControl_VisionBlockerAndPuck (13000-13079): only for an underhand throw it begins the
   player's RedeploySM throwing (13001-13007), then makes the thrown projectile, cast as JS_RedeployThrow_Projectile,
   the active redeploy actor (13008-13020, 13041-13053); allowed when the next uncontrolled body is alive and no
   redeploy runs (13064-13078). Smoke actor JS_AreaControl_VisionBlockerOverlap (12318-12354): InitialLifeSpan 14,
   RevealTimeDuration 1 with a scale curve, Niagara smoke activated at begin play. Earlier READ: SmokeAndPuck names
   the same smoke class as its explosion actor (tools/pending/abilities2/workflow-result.json 484-485). The redeploy
   duration is native (LibDuality.GetRedeployDurationForPawn, 13036). Collision against sight/shots is asset data.
4. Pictures: 077 before; 078 (1.5 s), 079 (4 s), 080 (8 s): the whole view dark teal smoke, the dummy not visible,
   only the other body's blue scan-line outline and name tag at 4 m; two cyan curved lines at the lower right in 079
   and 080, not identified. Projectile and disc not in any frame (none asked at those times).
5. Sound: D 621-622: slot press +22.3 dB at +180 ms; AltFire +9.9 dB at +240 ms from an already raised -43.3 dBFS
   (the equip sound 1.1 s before still sounding, INFERRED). The smoke's ActivateAK (12338) and the redeploy are not
   read.

## Session-wide (D 1-36, leftovers, 597-627, bridge log)
- Forms D 20-30 all ok: other body found, redeploy reads ["None",0,null], hidden-grasp step v2 and siphon step v1
  installed, explosion step watching, grenade factory 0. Kits D 32-36 complete True each time; the session ended
  back on Sponsor_Guardian.
- Charges: no use of this group changed its charge (D 324, 374, 427, 483, 557): the range's own unlimited-items rule
  (tools/pending/takeover-1209/abilities-a.md 97, 195), so use and recharge are not measurable in the range.
- Leftovers (rec smoke-underhand leftovers, the last list, 20 entries): of this group GC_Burning x3 +
  GC_Burning_SFX_3p + GC_Burning_SFX (meltdown, at the dummy), GC_AreaControl_Slow_C x2 (at the dummy and the
  thrower), GC_Medic_OverHeal_C x2, GC_Drain_C, GC_ForceFeedback_Light_C (siphon), GC_Invulnerable_C and
  BP_Forcefield_Barrier_C (forcefield); all alive. Smoke-underhand left nothing (all four actors gone by rec 20169).
  Cue actors were hidden at their window end except siphon's, whose effects were still on.
- Pictures: 80 asked, 0 failed (D 623), 80 files present (counted); this group's 24 map one to one by write time.
- Bridge log (597 lines): line 158 "Local presentation group or original instruction guard rejected" at the range
  entry, the same command retried 110 ms later with "Local presentation groups=20" (lines 159-164); lines 565 and
  580 "unreadable objects 6" and "9" when putting the overlap constructors back; no line with error, fail, exception
  or declined.
- ANSWER (D 626-627) NOT COMPLETE: six INVALID lines, all flash-front and flash-back facing; none in this group.

## Findings (one claim each)
- meltdown-1 WORKS (as far as readable): the acid lands 46 cm from the aim and its puddle is drawn and lives 7.02 s,
  its own life-span (D 328, 332, 353; 058, 059). No original figure in script (abil1b-judgement.md 275).
- meltdown-2 NOT MEASURABLE HERE: 12 points per ~500 ms tick (armour 7 + health 5 while armour lasts), first tick
  20 ms after the puddle (D 351; rec dummy-changes) cannot be compared: damage and period are Blueprint data.
- meltdown-3 TEST'S OWN FAULT: a 150 dummy dies at 6.4 s (13 ticks) before the 7 s puddle ends, so burning ending
  with the puddle was not observable (tags end at the death, D 352; rec 8106/8203).
- meltdown-4 NOT MEASURABLE HERE: radius not measured; the dummy stood 16 cm (2D) from the puddle centre (D 318,
  328); no radius in script.
- grasp-1 DIFFERS (in flow): the trap's machine was started by our step (machines-started 1;
  restore-local-hidden-grasp.js 201) and triggered by our entry snapshot calling the game's own CheckOverlap
  (entry-checks 1, entry-triggered 1, call-check-overlap 1 total; D 404-405); the arrival delegate never fired.
  Cause INFERRED: the server/native start and overlap event the local client lacks.
- grasp-2 WORKS within resolution: Inactive to Triggered within 181-257 ms (slow tag rec 6845, Triggered read rec
  6921, Inactive rec 6664) against ActivationDelay 0.2 s (11964, 11696); Active itself is never seen (entered-active
  0) because Active and Triggered happen in one call: a reading gap, not a fault of the trap.
- grasp-3 WORKS: Triggered state as script: decal hidden, slow capsule collision 1, mesh invisible (D 406-407 vs
  11857-11867); slow on the dummy 9995 ms and trap gone ~9.95 s after the first slow tag vs DetonationDuration 10
  (D 409-411; 11965, 11876-11881). Radii 589/366 and health 5 are asset values.
- grasp-4 OPEN: the thrower was slowed by its own trap (tags rec 6845-16840, GC at the thrower D 378, "SLOWED" in
  062/063). The script filters only the trigger by team (11750); who the native overlap actor slows is unread.
- grasp-5 NOT MEASURABLE HERE: the Active-state stealth (CheckVisibility, 11759-11790) and a later entrant cannot be
  made with a static dummy inside the trigger radius at arming (D 408; steps.visibility false).
- siphon-1 WORKS: wave life 1856 ms (rec 5776-7632, D 433) vs ActiveTimer 1.56 + ShuttingDownTimer 0.25 = 1.81 s
  (31706-31707, 31531-31534, 31664-31671).
- siphon-2 WORKS: drain 20, health 100 -> 80, armour unchanged, Drained tags (D 454, 461) vs min(DrainAmount 20,
  health-1) (31579, 31703).
- siphon-3 WORKS / TEST'S OWN FAULT for the amount: overheal tags and cues on both bodies at rec 5915 (D 455,
  463-467) as the all-avatars heal (31601-31607); the probe reads health 100 and no overheal, while the HUD shows 125
  > 124 > 122 (066-069): 25 points, INFERRED the StackLimitCount cap (31635) of an asset effect.
- siphon-4 OPEN: the wave's actor place is read up to 110272 cm off its simulation, wrapping near +-65,536 cm, except
  one moment (rec 6013) where they agree (D 433-434; rec projectiles). Either the per-tick read is wrong for this
  class or the actor really jumps; no wave body is seen in 066-069.
- siphon-5 WORKS for standalone: no JS_SiphonGeoOverlapActor floor marks (rec other-new []) and the original's own
  onFixedTick returns when IS_CLIENT (31550), which is true in net mode 0 (7982).
- force-1 OPEN: Applying to WindingDown 4215 ms (D 482) vs the script default ActiveDuration 4.7 s (32411, 32025),
  485 ms short; the value is EditDefaultsOnly (32440-32443) and may be overridden by the asset. Wind-down 800 ms =
  0.8 s (32412, 32201): works.
- force-2 WORKS: barrier Starting (collision 0) > Active at rec 5856 (collision 1) > ShuttingDown at rec 9777
  (collision 0), drawn only while up (D 495-542; 072-076) vs 33416, 33439, 33498 and beginShutdown at the ability's
  end (31987-31995); startup >= 1045 ms vs 1.25 s with the spawn before first sight.
- force-3 WORKS: blocks shots (3 of 4 lines at 2 and 4 s, shot-back meets it at 290 cm) and not sight (0 of 4)
  (D 498-508) as the BlockAllDamage profile (33565). Its health under fire was not measured.
- force-4 OPEN: barrier health 300 (D 495) vs InitialHealth 250 in the script constructor (33566); an asset may set
  300.
- force-5 OPEN: the barrier actor is never removed: invisible, collision 0, still standing at 25 s and into the next
  use (D 539-542, 550; rec leftovers); the script's ShuttingDown timer callback is empty (33479-33480) and nothing in
  script destroys it, so the original's removal (Blueprint OnBeginDissolving 33490, or the native spawn op) is unread.
- smoke-1 WORKS: underhand AltFire with the smoke in hand throws GAP_AreaControl_SmokeAndPuck_C; the smoke appears
  where it lands and lives 13.78 s vs InitialLifeSpan 14 (D 558-562, 585-588; 12333). It was spawned through our
  explosion step (spawned 0 -> 1, D 589), INFERRED in place of the server's explode.
- smoke-2 WORKS: RedeploySM Throwing > Deploying(the puck) > Traveling(disc) > None and the other body travels
  1264 cm to the disc in 577 ms, Ethereal meanwhile (D 590-595) as 13001-13020; the travel time itself is native
  (13036) and not compared.
- smoke-3 WORKS / partly unmeasured: the smoke blocks sight at 1.5, 4 and 8 s (own smoke first at 55-60 cm) and not
  shots (dummy hit at 354 cm) (D 567-575; 078-080 all smoke); no reading after 8 s or at its end, radius unread.
- session-1 WORKS: forms ok (D 20-30), kits complete (D 32-36), 80 of 80 pictures (D 623), bridge log with one
  guard refusal at entry retried with success 110 ms later (log 158-164) and no error lines; charges never spent
  (range rule, abilities-a.md 97).
- session-2 OPEN: every use leaves its GameplayCue actors alive to the session end (12 of this group's 13
  leftovers; rec leftovers), hidden at their window end except siphon's (rec tracked hidden-end); INFERRED engine
  cue recycling, unverified for the original.
- sound-1 NOT MEASURABLE HERE: the digest reads only the rise at each press (D 611-622); no level at the trigger,
  puddle, smoke, wave hit or barrier loop, so none of these effect sounds is shown present or missing.

## What a next session must measure to settle the open points
- Meltdown: dummy at 168+ (or two dummies) to see the burn end with the puddle; puddle at offsets 100-400 cm from
  the dummy for the radius; read the puddle's own damage effect class and its period/magnitude fields if readable.
- Hidden Grasp: trap placed 700+ cm from the thrower (outside 589) to see if the owner is slowed only when inside;
  read the overlap actor's team filter fields; a second body walking in after arming (needs a moving pawn); read
  whether the begin-overlap delegate fires for an occupant at arming without our snapshot (steps.occupants off).
- Siphon: per tick, the wave's RootComponent world place and its movement component's UpdatedComponent place
  beside K2_GetActorLocation; pictures every 100 ms during its 1.8 s; the thrower's overheal stack count
  (GetGameplayEffectCount of OverhealEffect) and its decay.
- Forcefield: read ability.ActiveDuration on the instance; the barrier for 60 s after ShuttingDown and after a
  second use (one or two actors?); its health under enemy fire.
- Smoke underhand: a moment at 13 and 15 s for sight; the smoke's sphere scale and radius; RedeploySM's predicted
  duration against the travel time.
- Sound: rise at the event times (trap Triggered rec 6845, puddle 2103, smoke 6148, wave hit 5915, barrier Active
  5856) from the existing logs/smcapture-abil3-classes.wav markers.
