# abil3, Pinnacle (Sponsor_Soldier): splinter-grenade, flash-front, flash-back, adrena-full, adrena-early

## Summary (30 lines at most)

1. Splinter children explode 83-101 ms after they truly come to rest (record rows) = the live field
   ExplosionTimeAfterProjectileRest 0.1 s (digest 96) used by OnBounceStuck (bundle 68561-68564). The earlier "half a
   second after appearing" is flight plus 0.1 s; 2.5 s is only the script default (68477). Works as the original.
2. Digest 97-103 ("at rest 0 ms after first ... moved again") is the probe's fault: its rest rule (probe 833-838)
   takes the zero-speed spawn tick before launch as rest.
3. Splinter damage 3 x 40 (dummy 150 -> 30, digest 91) from the three children 86-220 cm away; fields 40/40, clamp 220
   (digest 96), so no falloff (68553); each child gone 2.0 s after its explosion = SetLifeSpan(2) (68496). Works.
4. Splinter burst NOT drawn in six pictures 21-56 ms after child explosions (shot-abil3-009, 011, 013, 015, 016, 022).
   Differs. INFERRED cause: ExplosionGameplayCueTag (67891) is executed by nothing in the client
   (restore-local-explosion-actors.js 56-58; range-setup-manifest.ps1 117-119).
5. Two hidden ownerless "Proxy" actors at children 6 and 7 never go (digest 62-63, 106-107). Open; INFERRED native
   projectile proxies (bundle 68023-68027).
6. Flash INVALID marks are the rule's fault, CONFIRMED: probe 498 wants |yaw-off| <= 3 deg against the DUMMY bearing
   (490-491) while dummy-front/back-200 aim beside it (475-476); bearings 109.0 / 131.0 / 102.1 deg give exactly 22
   and -6.9; aim-off 0.
7. (Invalid-by-rule trials) the "front" grenade touched the floor 19 cm from its aim (6023), bounced on, struck an
   upright object (6419), rested at [-1321,-8804] and exploded 525 cm from the dummy, 97 deg off its facing: a side
   trial. Back: 159 cm, 158 deg (digest 150, 194). Fuse about 1.6 s from the throw.
8. Effect.Flashed on dummy and thrower: 837 / 500 ms and 2560 / 3401 ms (digest 597). Original duration =
   max(CurveLookAngle x CurveDistance, FlashDurationMin) (68374-68383): curves are assets, so equality is not
   measurable; the order agrees with duration falling with look angle. Screen effect drawn (035-038, 042-045).
9. Adrena-Link: WaitForInject 1085 ms, Apply 9795 ms, PullOut, machine ends 11004 ms after start = 11.0 s HealTimer
   (17594, 17777); early release ends it in one tick without PullOut (17677-17678). Works.
10. Holder heal/slow tags during Apply only; other body's Stimulant / move-speed / ThermalVision tags from Apply start
    to end (17690-17697); the other body never moved, so the speed is not measurable. Heal not measurable
    (unlimited health); original: curve x period for the InjectRemove time (17544-17551, 17691).
11. adrena-early "no new actor" (digest 273, 298) is expected: adrena-full's three cue actors were still there,
    hidden (INFERRED reuse). Open for all five uses: charges did not fall despite commitAbility (17701).

Scratch evidence in this folder: rec-*.txt (record chunks joined from the collect pages), splinter-dump.txt,
adrena-dump.txt, sheet-*.png (contact sheets of whole frames).

---

## Sources and method

- Digest: logs/abil3-readings.txt (lines cited as "digest N").
- Records: the "chunk" of feel-abil3-script-10/15/20/25/30-ability-measure3-run-collect-1.json (one page each;
  collect-2..4 are "beyond"), joined into scratch rec-splinter.txt, rec-flashfront.txt, rec-flashback.txt,
  rec-adrenafull.txt, rec-adrenaearly.txt and read with a raw JSON decoder. Times are ms from the use's word.
- Bundle: runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js ("bundle N").
- Probe: mod/probe/ability-measure3-run.js ("probe N").
- Pictures: logs/shot-abil3-001..056 (my uses), looked at as whole frames and as whole-frame contact sheets.
  Mapping from the record's "pictures" list and file order: splinter 001 before, 002 burst1, 003 m1100, 004-016
  burst2-14, 017 m2400, 018-031 burst15-28, 032 m5000; flash-front 033 before, 034 m500, 035 boom+100, 036 boom+500,
  037 m3000, 038 boom+1500, 039 m6000; flash-back 040-046 in the same order; adrena-full 047 before, 048 m1000,
  049 m3000, 050 m6000, 051 m10000, 052 m13500; adrena-early 053 before, 054 m1000, 055 m2500, 056 m4500.

## 1. Splinter Grenade (primary, BP_Soldier_SplinterGrenade_Equipment_C) - valid (digest 42)

### 1.1 Measured
- Stand 351 cm, aim floor-short-120 at [-761,-8983,2], yaw-off 0, pitch -33.4 (digest 47-49). Presses (51).
- ThrowSM None > Equipping@784 > Equipped@1388 > WindUp@1728 > Release@1868 > ThrowProjectile@1944 > None@2326 (52).
- Parent GAP_Soldier_Splinter_C: from 1944; first floor contact 2048 at [-770,-8956,3] (record row); bounced off an
  upright surface at 2346 near [-910,-8552,62] (velocity Y reversed); came to rest and exploded on the same tick
  2763 at [-999,-8682,2] (rows; digest 66). Actor = simulation 0 cm in all rows (66, 75).
- Spawner BP_Soldier_SplinterSpawner_C 2905-3966, life-span 1.19, state SpawnWaiting at 2905 (55; record
  actor-states).
- Eight children (digest 67-74, rows): each spawned at [-999,-8682,7] with speed 0 for one to three ticks, then
  launched along one of eight world-aligned directions 45 deg apart (horizontal 516 cm/s, vertical 871, speed 1012).
  Spawn times 2763, 2926, 3127, 3248, 3426, 3566, 3724, 3924 (gaps 121-201 ms; the bridge's own spawn lines
  range-bridge-abil3.txt 273-288 give gaps 125-188 ms).
- True rest (first zero-speed row after flight) and explosion (first row with exploded = 1):

  | child | rest at | rest place | exploded | after rest | gone | gone after explosion |
  |---|---|---|---|---|---|---|
  | 0 | 3248 | [-999,-8921,12] floor | 3344 | 96 | 5348 | 2004 |
  | 1 | 3426 | [-830,-8851,12] floor | 3524 | 98 | 5524 | 2000 |
  | 2 | 3627 | [-760,-8682,12] floor | 3724 | 97 | 5724 | 2000 |
  | 3 | 3627 | [-882,-8565,99] wall | 3710 | 83 | 5683 | 1973 |
  | 4 | 3648 | [-999,-8566,113] wall | 3744 | 96 | 5746 | 2002 |
  | 5 | 3828 | [-1087,-8594,113] wall | 3924 | 96 | 5926 | 2002 |
  | 6 | 3924 | [-1090,-8682,106] wall | 4025 | 101 | 6023 | 1998 |
  | 7 | 4425 | [-1169,-8851,12] floor | 4508 | 83 | 6489 | 1981 |

  No child bounced: each stopped at its first impact, four of them on vertical surfaces in mid-air (rows).
- Child fields (first child, live object, 2763): ExplosionTimeAfterProjectileRest 0.1 s, damage 40 to 40, clamp
  220 cm, friendly fire false (digest 96).
- Dummy 100/50 -> 86/24 at 3406 -> 70/0 at 3606 -> 30/0 at 3808 (digest 91): three changes of 40. Explosion places'
  3D distance from the dummy's centre [-800,-8870,90] (my arithmetic on the rows): child 0 220 cm, child 1 86, child
  2 207, child 3 316, the others farther. The three changes follow explosions 0 (3344), 1 (3524) and 2/3/4
  (3710-3744) by 62-98 ms.
- Thrower tags: only PreventVaultAnimation during the throw (92). Charges 1 -> 1 (53).
- Proxy#0 / Proxy#1 (digest 62-63, 106-107; record tracked): class Proxy (<<AProxy>>), owner None, hidden at first
  sight and at the end; first seen 3966, Proxy#0 at child 6's rest place [-1090,-8682,106], Proxy#1 at
  [-1017,-8699,46] beside child 7 in flight and from 4508 at child 7's rest place [-1169,-8851,12]; never gone
  (8684) and listed as leftovers in flash-front, flash-back, adrena-full, adrena-early (149, 193, 244, 294).
- Picture series: 28 of 28 from 2763 to 5510 (105; files 002-031, gaps 96-107 ms, digest 624).

### 1.2 The original (READ)
- Child class JS_Soldier_SplinterSubProjectile (bundle 68474-68631): script defaults ExplosionTimeAfterProjectileRest
  2.5, clamp 220, damage 30 to 20, no friendly fire, NumBounces 0, MaxBounceResponse 1 (68477-68484); all are
  'EditDefaultsOnly' fields (68569-68592), so the Blueprint asset can override them. OnBounceStuck ->
  SetExplodeTimer(ExplosionTimeAfterProjectileRest) (68561-68564): the timer starts when the child sticks/rests.
- OnExplode: SetLifeSpan(2) (68496); overlap of ExplosionCollisionComp, bone traces, damage to enemies only
  (68498-68550); damage = MapRangeClamped(distance, 0, clamp, Max, Min) (68553). Client_OnExploded hides the mesh
  (68490-68493) after the base class spawns ExplosionSystem if one is set (67786-67791).
- Spawner (68632-68705): WaitingToSpawnSplinterState waits ProjectileSpawnDelay (68640), SpawnSplinter spawns a child
  at the spawner + SubProjectileBaseSpawnOffset with zero rotation and Shoot()s it along
  ProjectileSpawnTrajectories[i] (68669-68676), until all trajectories are used (68679-68684). Delay, offset,
  trajectories and speed are asset values the session did not read.
- The burst: JS_BaseProjectile has ExplosionGameplayCueTag (67889-67891); nothing in the client script reads it
  (only its declaration; restore-local-explosion-actors.js 56-58 says the same). The earlier note
  tools/pending/abilities/measure/abil1b-judgement.md 204-206 records (from the takeover notes) that the explosion
  cue GameplayCue.Ability.Soldier.Splinter.Explosion was executed by the server only.

### 1.3 Comparison
- Explosion after rest: WORKS AS THE ORIGINAL (83-101 ms vs 0.1 s, sampling 20 ms, max gap 47 ms, digest 94).
- Damage per child and its independence of distance: WORKS (40 = the live fields; min = max so no falloff).
- Which children hit: consistent with a ~220 cm sphere (220/86/207 hit, 316+ did not) but the sphere's radius is an
  asset (NOT MEASURABLE HERE as an equality).
- Lifetime after explosion: WORKS (1973-2004 ms vs 2 s).
- Spawn count 8 and directions: measured; asset values not read (NOT MEASURABLE HERE as an equality). Spawn gaps
  121-201 ms are irregular for a single timer value; not settled (the census tick and the bridge's 15.6 ms clock
  both blur it).
- Burst drawing: DIFFERS (see 1.4).
- Proxy actors: open; not in the script (no "Proxy" class in the bundle); INFERRED native projectile proxies
  (GetProjectileProxy / HandleProjectileProxyAssigned_BP, bundle 68023-68027, 68136-68141).
- The digest's child lines 97-103: THE TEST'S OWN FAULT (probe 833-838 sets rest-at on the first tick under 1 cm/s,
  which is the spawn tick at [-999,-8682,7] before Shoot; the reader then prints "moved again" at the launch). Child 4
  and 7 lines are right only because their first row is already moving. Fix: count rest only after the child has
  moved once (or reset rest-at on movement).

### 1.4 Pictures (whole frames)
- 001 before: dummy, range wall, pistol in hand. 002-003: blue trail of the parent grenade passing the dummy.
- 005-016, 018-021: red curved trails of the children around the dummy and the corner to its right; 013 shows a few
  tiny orange sparks near the dummy's feet and the standing target. 022-032: nothing of the grenade left.
- Pictures 21-56 ms after a child explosion: 009 (child 0 +21), 011 (child 1 +42), 013 (children 3, 2, 4 +22..56),
  015 (child 5 +42), 016 (child 6 +43), 022 (child 7 +55). None shows a burst, flash, smoke or debris; the dummy
  shows no visible hit reaction in any frame.
- Missing against the original: the explosion burst of each child (and of the parent, 2763: no picture at it).

### 1.5 Sound (digest 600-602)
- PrimaryEquipment press: rise 6.0 dB, read as no rise. Fire/AbilityConfirm: 13.8 dB rise starting +240 ms, which is
  where ThrowProjectile falls (1944 - 1708 = 236 ms).
- Cannot show: any explosion (parent at Fire +1055 ms, children at +1636..+2800 ms): the reader measures only after
  press marks. Next session: level windows at the explosion times (capture time = Fire mark + record offsets).

## 2. Flash Grenade (tertiary, BP_Soldier_FlashGrenade_Equipment_C) - both trials marked INVALID

### 2.1 The INVALID marks are the rule's fault (CONFIRMED)
- probe 32: FACING_LIMIT_DEG = 3. probe 490-491: yaw-off = view yaw minus the bearing from the eye to the DUMMY.
  probe 498: valid only if |yaw-off| <= 3 and aim-off <= 3. probe 475-476: dummy-front-200 / dummy-back-200 put the
  aim point 200 cm along the dummy's yaw, i.e. beside the eye-dummy line.
- Bearings from the eye [-686,-9201] (my arithmetic): to the dummy [-800,-8870] 109.0 deg; to the front point
  [-800,-9070] 131.0; to the back point [-800,-8670] 102.1. Differences 22.0 and -6.9 = the measured yaw-off (digest
  118-119, 164-165); aim-off 0 and control-yaw-off equal to yaw-off show the view and the controller were exactly on
  the aim point. Splinter passes only because floor-short-120 lies on the line (yaw-off 0, digest 48).
- So the throws are as designed; the rule should compare against the aim point (aim-off) for these aims.

### 2.2 Measured (read from trials the session's own rule counts invalid)
- ThrowSM front: Equipping@4801 > Equipped@5398 > WindUp@5759 > Release@5884 > ThrowProjectile@5940 > None@6342
  (122); back: ...ThrowProjectile@5927 > None@6332 (168). Charges 2 -> 2 (123, 169).
- Front flight (rows): leaves at 5940 with 2821 cm/s; first floor contact 6023 at [-813,-9056,3] (19 cm from the aim
  point); bounces on at ~1438 cm/s; at 6419 near [-1122,-8700,87] its velocity turns from (-811,932) to (-484,-278)
  (it struck an upright object at 87 cm height); two more floor bounces; at rest at [-1321,-8804,2] by 7044;
  exploded 7523 (digest 127, 150): 525 cm from the dummy horizontally, 97.2 deg off its facing. 1583 ms after the
  throw, 479 ms after rest.
- Back flight: leaves 5927; reaches the floor at 6171 near [-815,-8620,3] (50 cm beyond the aim point) with its Y
  velocity reversed (an upright surface there), rolls back to rest at [-859,-8722,2] by 6491; exploded 7547 (171,
  194): 159 cm from the dummy, 158.3 deg off its facing. 1620 ms after the throw, 1056 ms after rest.
- Tags (record tag-changes): front +Effect.Flashed, GameplayCue.Effects.Flashed, GameplayCue.Effects on dummy and
  thrower at 7523; dummy - at 8360 (837 ms), thrower - at 10083 (2560 ms) (152-153). Back: + at 7547; dummy - at
  8047 (500 ms), thrower - at 10948 (3401 ms) (196-197). Dummy health 30/0 unchanged (144, 188).
- Cue actors GC_FlashBlend_C: two from 7680 in front, at the thrower and at the dummy, never gone, hidden at the end
  (record tracked, hidden-end true); none new in back (left-wait: both still standing, 161).
- Bridge: "Original local screen cue started" twice at each explosion (range-bridge-abil3.txt 307-308, 325-326),
  1594 ms after the projectile's spawn line (306) in front.
- Angles and distances for the duration rule (my arithmetic; the game uses GetActorEyesViewPoint): thrower front
  eye [-686,-9201,154], view yaw 131 pitch -41.1 -> 33.2 deg, 764 cm; thrower back yaw 102.1 pitch -15.6 -> 7.5 deg,
  531 cm; dummy (head point and pitch 0 assumed, INFERRED) front 96.6 deg, 545 cm; back 131.4 deg, 221 cm.

### 2.3 The original (READ)
- JS_Soldier_FlashProjectile.OnExplode (bundle 68356-68408): with authority, every live ASpectrePlayerPawn overlapping
  ExplosionCollisionComp, allies too when bCanFlashAllies (default true, 68350), with line of sight to the grenade
  (68372-68373), gets FlashedGameplayEffectClass with set-by-caller Effect.Flashed =
  max(CurveFlashLookAngle(angle between the pawn's view and the direction to the grenade) x
  CurveFlashDistance(distance from the eye), FlashDurationMin) (68374-68390); an active flash is removed first
  (68397-68400). FlashDurationMin default 0 (68351); the two curves, the effect class and the sphere are assets.
- The screen effect: JSGC_Flashed (bundle 53156ff), a pawn post-process cue.
- Fuse: not in the script (JS_GrenadeProjectile 68002-68012 sets only air friction 0.2 and gravity 0.825).

### 2.4 Comparison
- Flash applied to both pawns with the tag and cue, health untouched: WORKS AS THE ORIGINAL (rule 68364-68401).
- Durations against the rule: NOT MEASURABLE HERE (curves are assets). The order is consistent with a look-angle
  curve that falls with angle; the dummy-back 500 ms may be FlashDurationMin (INFERRED, unread). To settle: read
  on the live grenade (or its class default) CurveFlashLookAngle.GetFloatValue(a), CurveFlashDistance.GetFloatValue(d)
  at the four measured (a, d), FlashDurationMin, and each pawn's GetActorEyesViewPoint at the explosion.
- Why the "front" grenade was 525 cm away: the aim point was a first-contact point and the grenade bounces; same
  physics as the original (no step of ours touches it). THE TEST'S OWN FAULT in design: the pair measured "side"
  (97 deg) against "behind" (158 deg), not front against back.
- Fuse ~1.6 s from the throw, not from rest: measured; asset value not read (NOT MEASURABLE HERE as an equality).
- GC_FlashBlend_C never gone: INFERRED reuse of hidden cue actors (same in Adrena-Link); the census of new actors
  cannot see a reused one.

### 2.5 Pictures (whole frames)
- Front: 033 before (view on the floor beside the dummy), 034 m500 (a thin cyan vertical streak above the crosshair,
  INFERRED the grenade's trail; grenade "1 1" in the ammo box), 035 boom+100 (whole screen washed grey-white with
  radial streak distortion; dummy smeared), 036 boom+500 and 037 m3000 (+1199 ms) and 038 boom+1500: entirely white
  with a faint vignette, no HUD, 039 m6000: clear, pistol back.
- Back: 040 before (dummy in view), 041 m500 (a small cyan mark near the crosshair, the throwing hand), 042
  boom+100 (radial distortion, dummy smeared at centre), 043/044/045 white, 046 m6000 clear.
- Matches a thrower flashed for 2560 / 3401 ms. Missing: nothing that can be judged; the burst in the world is
  hidden by the white screen; the dummy's own cue cannot be seen from the thrower's view.

### 2.6 Sound (digest 603-608)
- TertiaryEquipment: 1.5 / 5.0 dB, no rise. Fire: 24.5 / 23.8 dB rise from +240 ms (the throw at +222 / +200 ms).
- Cannot show: the bang (about Fire +1805 / +1820 ms) or any flash tinnitus sound.

## 3. Adrena-Link (secondary, held; BP_Soldier_Stim_Equipment_Offhand_C) - both valid (digest 203, 263)

### 3.1 Measured
- adrena-full: key held from 601 (record hold); AdrenalineSM None@25 > WaitForInjectState@622 > ApplyAdrenaline@1707 >
  PullOutAdrenaline@11502 > None@11626 (211). Released at 11946 by "machine-ended" (machine None for 300 ms),
  11345 ms after the press (245). Wait 1085 ms, Apply 9795 ms, PullOut 124 ms, whole machine 11004 ms.
- adrena-early: press 4629; WaitForInjectState@4654 > ApplyAdrenaline@5737 > None@6757 (271); released 6737 by
  "one-second-after-heal" (295); the machine ended 20 ms (one tick) after the release, without PullOut.
- Holder tags (record tag-changes; 247, 297): GameplayCue...Adrenaline.Lifetime (and parents) from WaitForInject to
  None; Ability.Status.Effect.Positive.Healing, GameplayCue...Adrenaline.Healing, Ability.Status.Walking from Apply's
  start to its end (full 1707-11502; early 5737-6757).
- Other body BP_Spectre_Pawn_FT_C_2147479418 at [431,-8930,62], 1149 cm away, InactiveAvatar and Crouched, moved 0 cm,
  health 100 (251, 301): +Effect.IgnoreWeaponMoveSpeedModifier, Ability.Status.Effect.Positive.Stimulant,
  GameplayCue...Adrenaline.ThermalVision at Apply's start (1707 / 5737), all removed at Apply's end (11502 / 6757).
- Cue actors (full): GC_Soldier_Adrenaline_Lifetime_C from 802 at the holder; GC_Soldier_Adrenaline_HealOverTime_C
  from 1846 at the holder; GC_SoldierAdrenaline_ThermalVision_C from 1846 at the other body (213-215, 248); none
  gone; all three hidden at the end (record tracked hidden-end true). Early: no new actor (273, 298); the three
  were still standing when it began (265).
- Charges 2 -> 2 in both (212, 272). Dummy unchanged.

### 3.2 The original (READ, bundle 17534-17839)
- WaitForInjectState: timer to the 1P montage's AnimNotify_StimInjected (17650-17656), then ApplyAdrenaline.
- ApplyAdrenaline (17668-17711): owner effects HealGameplayEffectClass and HealSlowMoveSpeedGameplayEffectClass
  (17674-17675); release of the item's equip input -> exitStateMachine (17677-17678); the other avatar (next
  uncontrolled, or the active one if this pawn is inactive) gets InactivePawnMoveSpeedBuffGameplayEffectClass with
  forceRemoveEffectOnEnd (17694-17697) and a CallAvatarToAction marker (17681-17684, 72089-72113, client HUD only);
  heal and buff durations = the AnimNotify_InjectRemove time (17688-17691); commitAbility (17701); at the notify ->
  PullOutAdrenaline (17708-17709). First person: the 'Drain' material parameter falls (17703-17706).
- The group (17564-17601): LifetimeGameplayCue for the whole machine, InjectRemove sound, team VO, and a HealTimer of
  AdrenalineApplicationDuration (script default 11.0, 17777) that ends the machine (17594, 17599-17600).
- Heal per period = ActivePawnHealOverTimeCurve(time elapsed in Apply) x period (17544-17551); the curve is an asset.

### 3.3 Comparison
- States, order and the two endings (timer at 11.0 s when held; release from Apply): WORKS AS THE ORIGINAL (11004 ms
  vs 11.0 s; release -> None within one tick).
- Wait 1085 ms and Apply 9795 ms: measured; the montage notify times are assets (NOT MEASURABLE HERE as equality).
- Holder heal/slow tags and the other body's buff tags, applied at Apply and removed at its end: WORKS (17674-17697).
- The speed itself: NOT MEASURABLE HERE (the other body never moves).
- Heal amount and rate: NOT MEASURABLE HERE (unlimited health). To settle: read
  ActivePawnHealOverTimeCurve.GetFloatValue(t) for t in 0..10 s and the heal effect's period on the live ability,
  or hold Adrena-Link on a body below full health without Cheat.UnlimitedHealth (a change these terms exclude).
- adrena-early's empty census (273, 298): THE TEST'S OWN FAULT / expected, not a difference: the census counts only
  new actors, and the cue actors of adrena-full were present and hidden (INFERRED reused by the cue manager). To
  settle: read bHidden of the three standing cue actors every tick in an early-release trial.
- Charges unchanged despite commitAbility: open for every Pinnacle use (the range may refill; not read).
- CallAvatarToAction marker on the other body: not read.

### 3.4 Pictures (whole frames)
- adrena-full: 047 before; 048 m1000 (in WaitForInject) the red Adrena-Link injector in the left hand, pistol in the
  right; 049 m3000, 050 m6000, 051 m10000: yellow plus-shaped particles around the screen edges, a "HEALING" label
  above the health box, the health number green, injector and pistol both in hand; 052 m13500: normal view.
- adrena-early: 053 before; 054 m1000 (5633, still in WaitForInject): injector in hand; 055 m2500 (after the end):
  pistol only, health box tinted teal (INFERRED the HUD's end of heal); 056 m4500: normal. No picture falls inside
  this trial's Apply (5737-6757).
- Missing against the original: nothing judged missing; the ThermalVision cue on the other body is out of view.

### 3.5 Sound (digest 609-610)
- Press: 30.6 dB rise from +10 ms (full), 22.9 dB from +20 ms (early): something sounds at once (INFERRED the
  injector's equip/use). Cannot show: the InjectRemove sound at Apply's end, team VO, any loop; no marks there.

## 4. What a next session must measure to settle what is open
- Splinter: the sub projectile's ExplosionGameplayCueTag, ExplosionSystem and AkExplodeEvent on the live object; the
  explosion-notice step's report counts for GAP_Soldier_Splinter_SubProjectile_C; the Proxy actors' class path,
  components and whether each child had one; the spawner's ProjectileSpawnDelay and trajectories; the probe's rest
  rule fixed.
- Flash: the curve values and FlashDurationMin at the measured angle and distance; each pawn's eye view at the
  explosion; a front trial whose grenade rests in front (aim point closer to the dummy or a lower, softer throw), and
  the validity rule taken against the aim point.
- Adrena-Link: the heal curve and period; bHidden of reused cue actors; whether a charge is spent.
- Sound: level windows at explosion and state times, not only at presses.
