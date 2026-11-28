# Run sounds1: what the game's script asked to play (presentation census, first run)

File-only notes, 2026-11-28. Nothing was launched, nothing in the build was changed; only this file was written.
Sources, each read in full or by the lines named:

- `logs/hands-off-sounds1.txt` (the transcript; "census" lines 125-386, bridge cue-census lines 288-382)
- `logs/feel-sounds1-census2-*.json` (install, stand, pistol, respawn, reload, kit-soldier, kit-guardian,
  kit-areacontrol, after-kit-areacontrol, report)
- `logs/feel-sounds1-kit-census2-Sponsor_*.json` (the kit walk's own records: key presses, tags, actors)
- `logs/feel-sounds1-world-sounds-1.json`, `-2.json` (the world-sounds fix's counters)
- `logs/range-bridge.log` lines 82157-82461 (the same cue-census lines with the bridge's own timestamps, which
  place each line in its phase)
- `mod/probe/presentation-census.js` (labels), `tools/run-hands-off-session.ps1` 956-1030 (the stage),
  `tools/LocalDiagnostics.h` 164-227 (the bridge cue census), `tools/pending/presentation/sounds.md`
- Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; a bare number is its line.

READ means seen in a file at the place named. INFERRED means concluded, with what from. "Returned an id" means the
call came back with a non-zero playing id or an AkComponent. Nobody has listened: the runner sets master volume to 0
(sounds.md section 0 item 8). An id is not a heard sound.

## 0. Short version

1. The census ran cleanly in the second range entry: 59 entry points wrapped, 190 records, 0 dropped, 0 errors, all
   59 put back (READ transcript 127, 384-386; report). The world-sounds fix (R1) was active in that entry.
2. With the fix, every vision-manager sound the script asked for came back with an id except one: the Hex
   Barrier's loop `MedicShieldActor` returned 0 (READ kit-guardian, `69135`). The census's own vision counts
   (46 instant, 1 by name, 3 loop starts, 2 loop stops, 3,436 loop updates) equal the fix's counters in
   `world-sounds-2.json` exactly, so nothing reached the vision manager from script around the census
   (READ). The first entry's counters (`world-sounds-1.json`) are the same, so the first, uncensused walk
   asked for the same things (INFERRED from the identical counts of a scripted walk).
3. Asked for and answered: grenade bounces and explosions for all five thrown abilities, the eight splinter
   spawns, the smoke's activation, the barrier's deploy, Adrena-Link's seamless loop pair and its remove sound,
   Twin Mend's invalid-target sound, and every interface hit, armour-break and kill sound.
4. Asked for and dropped by the script itself: seven team voice lines (`PostVOEventToTeam`, empty body 70396).
5. Not asked for at all although the action happened (findings): anything from Morrgen's trap ("Hidden Grasp",
   `BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C`): no loop, no state sound, no voice. No Adrena-Link
   inject sound at the injection (it came 6 s later, when the walk switched items). No heal-over-time
   loops. No ear-ring state when the player was flashed. No body-hit, hit-reaction or death request for the
   dummy from script.
6. The pistol and reload phases asked for nothing in script except the interface hit and kill sounds. Weapon
   fire, impacts and reload sounds are native or Blueprint and need the native census (P5 in sounds.md).
7. Two possible doubles to listen for: the cue manager handed `OnActive` and `WhileActive` twice per application
   for the Flashed cue (on both pawns), Adrena-Link Healing and ThermalVision; and `BulletTrail` was handled twice
   per pistol shot.

## 1. Per phase

Census times ("at") are milliseconds since the census was installed (14:36:18.4). Bridge times convert with
census at = bridge ms - 52,491,851 (READ: the splinter radial-damage request at bridge 52533500 and the census's
`NS_FragGrenadeReaction` at 41649 are the same happening; the pistol's second shot gives the same offset,
bridge 52501718 against the hit sound at 9863).

Labels: `audio-*` = `LibAudio`, `vision-*` = the vision manager's prototype functions, `ak-*` = Wwise statics. A
`vision-*` row recorded "inside" an `audio-*` row is the same request one level down (READ 69997-70026 and
70133-70151), and `ak-spawn-component-at-location` inside `audio-ui-sound` is how `PlayUISound` posts when it is
given no component (READ 70250-70257). Those are one sound, not two. In every vision row the caller passed
"as-server" true (READ records). The fix then passed false (READ `world-sounds-2.json`: `changed` equals `calls`).

### 1.1 stand (2 s standing still; at 3003)

Nothing asked through any of the 59 entry points (READ `census2-stand.json`, transcript 130). No bridge cue lines
in this phase (READ bridge log: the first handled cue after the cue census started is the first pistol shot).
Expected: the script has no idle or ambient sound for a standing pawn (INFERRED: no such caller in sounds.md
section 1).

### 1.2 pistol (six taps at the dummy; at 7500; 16 calls, 10 distinct)

| at | entry | sound | emitter | came back |
|---|---|---|---|---|
| 8973 | audio-ui-sound | S_HitMarker_Armor | none | AkComponent |
| 9863 | audio-ui-sound | S_HitMarker_Armor | none | AkComponent |
| 10763 | audio-ui-sound | S_Break_Armor | none | AkComponent |
| 10764 | audio-ui-sound | S_HitMarker_Armor | none | AkComponent |
| 11664 | audio-ui-sound | S_HitMarker_Body | none | AkComponent |
| 12564 | audio-ui-sound | S_HitMarker_Body | none | AkComponent |
| 13465 | audio-ui-sound | S_HUD_Kill_2ndBody | none | AkComponent |
| 13465 | audio-ui-sound | S_HUD_Kill_Trial_Epic_Kill1 | none | AkComponent |

Each has its `ak-spawn-component-at-location` (owner `ShootingRange_P`) inside it. Totals: S_HitMarker_Armor 3,
S_Break_Armor 1, S_HitMarker_Body 2, kill 1+1 (READ `census2-pistol.json`). It matches the hit probe: 6 damage
notifications, 8 interface sounds (transcript 134). Montages, effects, cues asked from script: none.

Bridge cue census, this phase (READ bridge log 82157-82247, transcript 289-306): for each of the six shots,
`GameplayCue.Weapon.BulletTrail` (event 2, Executed) on `BP_Pistol_SemiAuto_C` whose collision line is the dummy at
about 342 cm, `GameplayCue.Impact.WeaponInstant` (event 2) once, then a second `BulletTrail` (event 2) whose
collision line is the wall `SM__Art_Merged_TL_10` at about 695 cm. 12 trails, 6 impacts. Each went through the
bridge's local shot route ("Original local shot presentation cue=trail/impact result=1"). No effect-cue request.

### 1.3 respawn (until the new dummy stands; at 17251) and reload (one reload; at 22509)

Nothing asked in script in either (READ `census2-respawn.json`, `census2-reload.json`, transcript 149, 153). No
bridge cue lines. Both expected for script: the dummy's replacement has no script sound (sounds.md section 3,
"Dummy respawn"), and `GA_WeaponReload` (21381-21725) has none (sounds.md). The reload's sounds are native or
montage notifies and cannot be seen by this census.

### 1.4 kit-soldier (Pinnacle; at 35250; 3,531 calls, 95 records, 32 distinct)

Walk time = census at - about 38,260 (INFERRED from the Lifetime cue's loop at 45613 and the slot key at walk 7353;
the throw voice lines then fall 50-60 ms after each left release).

Slot 0, splinter grenade (left released at about 39870):

| entry | sound | emitter | count | ids |
|---|---|---|---|---|
| audio-voice-to-team | VO.UTL.Kit2.Primary | BP_Spectre_Pawn_FT_C | 1 | nothing (empty function) |
| audio-play-sound → vision-play-instant-sound | S_Global_GrenadeBounce | GAP_Soldier_Splinter_C | 4 | 298, 301, 303, 304 |
| same | S_Soldier_Splinter_Spawn | BP_Soldier_SplinterSpawner_C | 8 | 305, 307, 308, 309, 312, 315, 319, 324 |
| same | S_Global_GrenadeBounce | GAP_Soldier_Splinter_SubProjectile_C | 8 | 310 ... 329 |
| same | S_Soldier_Splinter_Explo | GAP_Soldier_Splinter_SubProjectile_C | 8 | 311 ... 330 |
| fx-spawn-system-attached | NS_FragGrenadeReaction | Mesh on the dummy | 1 | NiagaraComponent |
| fx-spawn-emitter-at-location | null template | Default__GC_RadialDamage_C | 1 | null |
| audio-ui-sound | S_HitMarker_Armor | none | 1 (41652) | AkComponent |

No explosion sound for the main splinter projectile (it "exploded yes (event)", kit file slot 0). INFERRED: its
`AkExplodeEvent` is empty, the eight spawn sounds standing in its place; `OnExplode` posts only when the field is
set (READ 67781-67784). Not settled without the class defaults.

Slot 1, Adrena-Link (slot key at about 45613, left press at about 46717):

| at | entry | sound | emitter | came back |
|---|---|---|---|---|
| 45613 | fx-spawn-emitter-at-location, fx-spawn-system-at-location | null templates | GC_Soldier_Adrenaline_Lifetime_C | null, null |
| 45613 | audio-play-looping-sound → vision-start-looping-sound (x2) | Soldier_Adrenaline_Inject | pawn's viewable | 331, 332 |
| 45614 | audio-voice-to-team | VO.UTL.Kit2.Secondary | pawn | nothing |
| 45614-52771 | audio-update-looping-sound | id 331 and id 332 | pawn's viewable | 1,718 each (240 a second) |
| 46687 | widget-play-animation | HealthGainAnim_INST (PlayerStatusHealthWidget), FadeIn_INST (PlayerStatusWarning) | | UMGSequencePlayer |
| 46719 | audio-ui-sound | S_HitMarker_Armor | none | AkComponent |
| 52771 | vision-play-instant-sound (inside nothing) | S_Soldier_Stim_Inject_Remove_1P | pawn's viewable | 341 |
| 52771 | audio-stop-looping-sound → vision-stop-looping-sound | id 331, id 332 | | 0 / nothing |
| 52772 | widget-play-animation | FadeIn_INST | PlayerStatusWarning | UMGSequencePlayer |

The armour hit at 46719 is a pistol shot: the walk's left press with an offhand item fired the held pistol (bridge
log 82372-82383: trail to the dummy, impact, trail to the wall, at census 46727). So "dummy lost health" in the walk's
Adrena-Link slot is that shot, not the ability (INFERRED from the timing).

The remove sound and the loop stops came at 52771, which is walk 14511, the moment the walk released the slot-2
key (kit file: slot 2 key released at 14504; Adrena-Link tags removed at 14606). See section 3, Adrena-Link.

Slot 2, flash (left released at about 53866):

| entry | sound | emitter | count | ids |
|---|---|---|---|---|
| audio-voice-to-team | VO.UTL.Kit2.Tertiary | pawn | 1 | nothing |
| audio-play-sound → vision-play-instant-sound | S_Global_GrenadeBounce | GAP_Soldier_Flash_C | 7 (54146, 54434, 54671, 54738, 54751, 54767, 54784) | 347, 350, 352 ... 356 |
| same | S_Soldier_Flash_Explo | GAP_Soldier_Flash_C | 1 (55505) | 357 |

The player and the dummy were both flashed (kit file: `Effect.Flashed` on self and dummy at walk 17306).

Bridge cue census, this phase (READ bridge log 82343-82461, transcript 307-382):
- splinter: request `GE_RadialDamage_Splinter_Grenade` for the dummy (tags RadialDamage, Camera.Shake.Medium),
  then handled `GameplayCue.RadialDamage` and `GameplayCue.Camera.Shake.Medium` on the dummy, event 2.
- Adrena-Link: handled `...Adrenaline.Lifetime` on the player's body 2147472995, events 0, 1 (once);
  `...Adrenaline.Healing` on the same body, events 0, 1, 0, 1; `...Adrenaline.ThermalVision` on the other body
  2147473268, events 0, 1, 0, 1; then the pistol shot (trail, impact, trail); then 47 requests
  `GE_Soldier_Adrenaline_Heal` for the player (`GameplayCue.Ability.Soldier.Adrenaline.Healing`), one about every
  100 ms, none followed by a handled Executed cue; then, at the switch, events 3 (Removed) for Lifetime, Healing
  and ThermalVision.
- flash: handled `GameplayCue.Effects.Flashed` on the player, events 0, 1, 0, 1; on the dummy, events 0, 1, 0, 1;
  then 3 on the dummy (about 1 s later) and 3 on the player (about 2.6 s later). "Original local screen cue
  started" once per pawn (bridge log 82448, 82453).
- The request limit (48) was used up at bridge 52543250 (census about 51400), inside the Adrena-Link slot. From
  there to the end, no effect-cue request was logged however many there were. The handled limit was not reached
  (45 of 96 used).

### 1.5 kit-guardian (Bloom; at 64500; 52 calls, 17 distinct)

Walk time = census at - about 67,426 (shield seen at walk 1709, census 69135).

| at | entry | sound | emitter | came back |
|---|---|---|---|---|
| 69135 | audio-play-looping-sound → vision-start-looping-sound | MedicShieldActor (type 25, 3P) | BP_Medic_Shield_TS_C | **0** |
| 69135 | audio-play-sound → vision-play-sound (by name) | MedicShieldActorDeploy | BP_Medic_Shield_TS_C | 363 |
| 69135 | audio-voice-to-team | VO.UTL.Kit3.Primary | pawn | nothing |
| 75973, 76969 | ak-post-event-at-location | S_Guardian_Heal_Fail | TargetSelection | 370, 371 |
| 83185 | audio-voice-to-team | VO.UTL.Kit3.Tertiary | pawn | nothing |
| 83423, 83712 | audio-play-sound → vision-play-instant-sound | S_Global_GrenadeBounce | GAP_ToxinGrenade_C | 377, 380 |
| 83712 | same | S_Guardian_Toxin_Explo | GAP_ToxinGrenade_C | 381 |
| 83749-85237 | audio-ui-sound | S_HitMarker_Armor x4, S_Break_Armor x1 | none | AkComponent |
| 85733-92243 | audio-ui-sound | S_HitMarker_Body x14, one every ~496 ms | none | AkComponent |

The two heal-fail sounds are the left press (walk 8547) and the right press (walk 9543) of Twin Mend with no valid
target and the owner at full health (kit file slot 1; sounds.md section 3: that is the game's rule). The hit sounds
are the toxin sphere's damage ticks on the dummy (dummy 77 → 44 in the slot; kit file).

Bridge cue census, this phase: no line at all, neither handled (limit not reached) nor request (limit used up)
(READ bridge log: no "Cue census" line after 82461).

### 1.6 after-kit-guardian (at 92248; 8 calls, 8 records, 6 distinct): NOT SAVED

The report counts 8 calls here (READ report `phases`), but the stage saves only the phase that is open when a kit
ends and the last "after" phase (READ run-hands-off-session.ps1 1010-1016), so their content is not on disk. The
dummy in the AreaControl walk is a new one (2147469894 against 2147471262; kit files), so the dummy died between
the two walks. INFERRED: the 8 calls are the toxin's last hit sounds and the kill sounds (6 distinct = 3 interface
sounds each with its inner `ak-spawn` row).

### 1.7 kit-areacontrol (Morrgen; at 94499; 19 calls, 15 distinct)

Walk time = census at - about 97,532 (voice Kit6.Primary at walk 1607 release).

| at | entry | sound | emitter | came back |
|---|---|---|---|---|
| 95237, 95732 | audio-ui-sound | S_HitMarker_Body, S_HitMarker_Armor | none | AkComponent (toxin still ticking, INFERRED) |
| 99139 | audio-voice-to-team | VO.UTL.Kit6.Primary | pawn | nothing |
| 99375, 99662 | audio-play-sound → vision-play-instant-sound | S_SmokeGrenade_Bounce | GAP_AreaControl_VisionBlocker_C | 413, 416 |
| 99663 | same | S_SmokeGrenade_Break | BP_AreaControl_VisionBlockerOverlap_C | 417 |
| 106193 | audio-voice-to-team | VO.UTL.Kit6.Secondary | pawn | nothing |
| 106432, 106720 | audio-play-sound → vision-play-instant-sound | S_Molotov_Bounce | GAP_AreaControl_Secondary_C | 422, 426 |
| 106720 | same | S_Molotov_AcidBreak | GAP_AreaControl_Secondary_C | 427 |
| 113420 | anim-montage-play | AN_CameraShake_Medium_1P_Montage | BP_Spectre_Pawn_FT_C | 1 |

`S_SmokeGrenade_Break` is the smoke actor's `ActivateAK` from `ReceiveBeginPlay` under `IS_CLIENT` (READ 12337-12338;
the emitter is the overlap actor). `S_Molotov_AcidBreak` comes from the projectile (`OnExplode`, 67781).

Slot 2, the trap (left press walk 15455, release 15605; the trap actor appeared, kit file slot 2): nothing was asked
through any sound entry point. The only record near it is the camera-shake montage at walk 15888. INFERRED origin:
`JS_AnimNotify_TriggerMontage.Received_Notify` (78620-78629), a notify in the placing animation, because no cue was
handed out in this phase (next paragraph) and the other two script callers of `Montage_Play` are a map-placement
input (2507) and a cue (54141). Not settled.

Bridge cue census, this phase: no line.

### 1.8 after-kit-areacontrol (the starting sponsor selected again; at 123754)

Nothing asked (READ `census2-after-kit-areacontrol.json`). No bridge cue line.

## 2. Entry points never asked for during the whole census (42), and whether that is expected

From the report's `never-called` (READ; transcript 385). "Not exercised" means nothing in these phases calls it.

| entry point | judgement |
|---|---|
| audio-play-sound-local-pawn | expected: only caller is the bomb defuse (39278) |
| audio-play-sound-to-viewer, audio-play-sound-to-team | expected: callers are purchase, puck recall, other kits (list in sounds.md 1.1; grep 2522 ... 80459); none in these phases |
| audio-play-local-sound | mostly expected (throw-mode toggle 20106 and trap stealth 11771/11787 not exercised; other kits). One caller would have been reached: the pawn cue's 1P one-shot `InstantAKEvent1P` (53512-53515) when the Adrena-Link Lifetime cue activated on the first-person player. INFERRED: that cue's `InstantAKEvent1P` is empty (its `SpawnSystemAttached` branch was skipped, which happens only in first person, 53503, so the 1P branch was taken). Not a fault unless the class default says otherwise |
| audio-post-global-sound | expected (empty body, no caller here) |
| audio-stop-one-shot, vision-stop-one-shot | expected: callers 2946 and 74913 (`PlaySound1P3POperation.internal_stopSound`, only for an OnEnterState sound; Adrena-Link's is ManualOneShot, 17567-17569) |
| audio-play-local-looping-sound, audio-update-local-looping-sound, audio-stop-local-looping-sound, vision-start-local-looping-first-person / third-person | expected: callers 5536, 31462, 63004 are other kits and world volumes |
| audio-set-gameplay-state, audio-set-match-state, spectre-audio-state | expected: they run at begin play and on round or match changes; the range setup's step re-ran them before the census was installed (sounds.md section 2) |
| audio-player-voice, spectre-audio-player-voice | expected: callers are other kits' throws (1071, 1129, 12854 AR wall), bomb (13214, 15398), pings (27715), round start (46676), sponsor lock (83578), and the victim's damage voice (81166-81178), which needs `PlayerDamaged.Victim` (never sent here) |
| audio-generic-voice, audio-generic-voice-by-tag, spectre-audio-generic-voice(-by-tag, -params-by-tag) | expected in these phases. The range welcome line (48534) belongs to the loading-screen moment, before the census |
| audio-voice-locally | expected: no caller in the bundle (grep: 0 call sites) |
| audio-voice-globally | expected: no caller in these phases |
| script-play-ak-event, script-play-delayed-ak-event, ak-post-event | expected: callers are match flow (47203-47237), bomb (39108), buy menu (117118), `Client_PlayVOEvent` (79346), menus |
| ak-stop-actor | expected: bomb only (39348, 39374) |
| ak-set-state | **finding**: the player was flashed by their own flash (`Effect.Flashed` on self, kit file walk 17306), and `JSGC_Flashed.OnActive` sets `EarRing` with this function when the target is first person (53161-53165). It never ran. Also absent: the `SpawnEmitterAtLocation` / `SpawnSystemAtLocation` that every `JSGC_PawnPostProcessCue.OnActive` makes (53508-53509). So the Flashed cue in use did not run that script class's `OnActive`. The actor that appeared is `GC_FlashBlend_C` x2 (kit file), and the bridge started a native `SpectreGameplayCueBlendComponent` screen cue for it (bridge log 82448; tools/LocalPostProcessPresentation.h 88-90). INFERRED: the shipped flashed cue is a Blueprint blend cue, not `JSGC_Flashed`, or it does not call the script parent. sounds.md's "ear ring should work (read)" rested on `JSGC_Flashed` being the cue; this run does not support it |
| ak-event-post-on-component, ak-component-post-event | expected: `PlayUISound` was never given a component; the component posts are menus (116693, 116699, 157780) |
| vision-play-instant-to-viewer | expected in these phases (swap's transfer, 73693). But see the trap in section 3: its `InstantPlaySoundOperation`s (11724) would have shown under `vision-play-instant-sound` and did not |
| vision-play-local-sound-first-person / third-person, vision-play-instant-local-sound | consistent with `audio-play-local-sound` never called |
| item-montage-play | expected: `PlayEquippableMontage` callers are a map-placement input (2510, 2518) |
| widget-play-animation-forward, widget-play-animation-reverse | expected (menus) |
| pawn-hit-reaction | expected for the census (empty script body, no script caller, probe header 76-79). It is the owner's "enemy hits" point: the dummy took 6 pistol hits, a splinter blast, toxin ticks and a kill, and no hit reaction reached the script function. If native code or a Blueprint calls it, it would pass through the wrapper; INFERRED that nothing called it through the script class |
| cue-execute | expected: callers are the barrier section's hit and break (24228, 24243; the barrier was not shot), other kits, knife (45955) |
| cue-add-local, cue-remove-local | expected: Twin Mend's targeting cue only with a valid target (13955); there was none |

Also never reached because the census cannot reach them (READ report `not-reachable`): the state machines'
animation operations, their cue operation, the cue notify handlers, and which state-machine sound operation made a
vision call. The last matters once: the remove sound at 52771 has no `audio-*` parent, so it came from a state
operation, and the only one that names `S_Soldier_Stim_Inject_Remove_1P` is Adrena-Link's `InjectRemoveSound`, a
`PlaySound1P3POperation` (17567-17569, 74876-74904) (INFERRED from the name and the missing parent).

## 3. Against the category table of sounds.md section 3

Route names: "vision" = `LibAudio.playSound`/`playLoopingSound` → vision manager, client branch through R1;
"UI" = `PlayUISound`; "Wwise" = direct `LibAkAudio`; "stripped" = empty script body.

| category | exercised? | asked for in this run | route | id? |
|---|---|---|---|---|
| Weapon fire (own) | yes, 6 + 1 shots | nothing in script (expected: native) | native, bridge copies | not visible to this census |
| Weapon loop position | no (semi-auto pistol) | n/a | | not exercised |
| Reload, equip, dry fire | reload yes; equip yes (12 slot changes); dry fire no | nothing in script (expected) | native or montage notify | not visible; open (P5) |
| Bullet impact on world | yes (second trail segment reaches the wall every shot) | nothing in script; no `Impact.WeaponInstant` was handed out for the wall, only for the dummy | native cue | not visible. Whether a wall impact should follow the second trail is open (see section 4) |
| Impact on body/armour (3D) | yes | nothing in script; one `Impact.WeaponInstant` per shot handed out natively | native cue | not visible |
| Hit, armour-break, kill UI | yes | every hit and kill: 3 armour, 1 break, 2 body, kill 2 (pistol); 1 armour (splinter); 1 armour (shot in Adrena-Link slot); 4 armour, 1 break, 14 body (toxin) | UI | yes, every one |
| Footsteps, jump, land | no | n/a | | not exercised |
| Puck throw/flight/bounce/recall, disc arrival | no | n/a | | not exercised |
| Swap transfer, queue, denied | no | n/a | | not exercised |
| Throw mode toggle | no | n/a | | not exercised |
| Ability equip, throw, place (own non-voice) | yes, 9 slots | nothing in script (expected: montage notify or native) | | not visible |
| Team voice lines | yes | 7 requests: Kit2 Primary, Secondary, Tertiary; Kit3 Primary, Tertiary; Kit6 Primary, Secondary | stripped | no (nothing returned). Missing even as a request: Kit6 Tertiary (the trap; finding below) |
| Pinnacle splinter | yes | bounce 4 + 8, spawn 8, sub explosions 8 | vision | yes, all 28 |
| Pinnacle Adrena-Link | yes | seamless loop pair (2 ids), remove one-shot (1 id), team voice (stripped). **Finding:** the inject sound was not asked for at the injection; `InjectRemoveSound` is a ManualOneShot played on the heal montage's `InjectRemove` notify or, failing that, on the group's exit (17567-17569, 17577-17579, 17596-17598, 74821-74829). It played once, at the exit, 6 s after the heal began (Healing tag at walk 8508, sound at walk 14511). So the montage notify never arrived: either the 1P montage `AdrenalineUseMontage1P` did not play, or the operation did not pass its notify on (the census cannot see state-animation operations). **Finding:** no heal-over-time loop (`AkHeal*GameSoundName`, 23935, 23946) and no `stopLoopingSound(0)` from `JSGC_HealOverTime` although `GC_Soldier_Adrenaline_HealOverTime_C` appeared and the Healing cue was handed out (events 0, 1): its script `OnActive` (23921-23927) did not run, as with the flash | vision; stripped | loops and remove yes |
| Pinnacle flash | yes | bounce 7, bang 1; **no** `EarRing` state although the player was flashed (section 2, ak-set-state) | vision; Wwise state not asked | bounce and bang yes |
| Bloom Hex Barrier | yes | deploy by name (id 363); in-world loop `MedicShieldActor` (24103) returned **0**, so no loop and no stop later (24111 is skipped for id 0); team voice stripped | vision | deploy yes; **loop no (finding)** |
| Bloom Twin Mend | yes (no valid target) | `S_Guardian_Heal_Fail` x2 at `TargetSelection` | Wwise | yes (370, 371). Valid-target voice, cue and loops: not exercised |
| Bloom Swarm (toxin) grenade | yes | bounce 2, explode 1; the toxin sphere `BP_ToxinSphere_C` asked nothing in script | vision | yes; sphere: Blueprint, unknown |
| Morrgen smoke | yes | bounce 2, activation `S_SmokeGrenade_Break` | vision | yes. No smoke loop exists in the script for it; no explosion sound from the smoke projectile itself (INFERRED: its `AkExplodeEvent` is empty) |
| Morrgen Meltdown (acid) | yes | bounce 2, `S_Molotov_AcidBreak` | vision | yes; puddle `BP_AreaControl_Secondary_AcidPuddle_C`: nothing in script (Blueprint, unknown) |
| Morrgen Hidden Grasp (trap) | yes (placed; actor `BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C` appeared) | **nothing at all** (finding). `JS_AreaControl_SlowTrap_Placeable.ReceiveBeginPlay` starts `LifetimeLoop` under `IS_CLIENT` (12001-12007); the Inactive state posts the deploy team voice on entry (11694-11702); the Active state plays `ActivateAudioEvent` through `InstantPlaySoundOperation` (11722-11727, which in standalone reaches `vision-play-instant-sound`, 73696); `GA_PlaceObject.onActorSpawned` posts the place voice when the ability has a tag (14942-14947), as it did for the barrier. None of the four was seen in the 10 s after placing, and the fix's loop-start count is 3 in both entries (2 Adrena-Link, 1 barrier), so the first entry's trap asked for no loop either. INFERRED: the placed actor's script side did not run (class not derived from `JS_AreaControl_SlowTrap_Placeable`, or its begin-play and state machine not started), or every one of those fields is empty in the class defaults. Not settled | none | n/a |
| Dummy hit (its body) | yes | nothing in script (no hit reaction, no 3D body sound, no victim-side sound: `HandlePlayerTookDamageSounds` needs the victim event, 81827-81830, sounds.md 1.5) | none | **finding for the owner's priority**, though expected from the reading |
| Dummy killed | yes (pistol phase; and by toxin after the Guardian walk, INFERRED) | killer-side UI kill sounds only; no death sound, montage or effect from script | UI | UI yes; 3P death presentation: none asked |
| Dummy respawn | yes | nothing (expected) | | |
| Buy menu, purchase, denied, sponsor screen, welcome announcer, match announcer | no | n/a | | not exercised (the walk changes sponsor by script, not through the screen) |

Effects seen on the way (for the animations work): the only script effects were the splinter's
`NS_FragGrenadeReaction` on the dummy's mesh and two null-template spawns (`GC_RadialDamage`,
`GC_Soldier_Adrenaline_Lifetime`). No grenade's `ExplosionSystem` was spawned from script although five projectiles
exploded: `JS_BaseProjectile.Client_OnExploded` spawns it when set (67786-67791). INFERRED: either those fields are
empty or `Client_OnExploded` is not called in standalone. Worth one check before the effects work.

## 4. Possible double sounds now that the fix is in

1. **None at the vision manager.** Every happening produced one script request; the `vision-*` rows are the same
   request one level down (`inside` = `audio-play-sound`), and the fix's counters equal the census's counts (46, 1,
   3, 2). So the fix did not add a second path (READ). The native de-duplication by `PlayingID` (sounds.md 1.2) was
   never needed here.
2. **Adrena-Link's two loops (331 and 332)** are the game's seamless pair: the same name started once with
   `bForce3P` false and once true, both with RTPC `FirstPerson` = 1 (READ 53584-53591). On an original client the
   cue ran there with `IS_SERVER` false, so both loops started there too (INFERRED from 53584-53591 and the client
   branch, sounds.md 1.2). By design, if Wwise uses the RTPC to mute one. Listen for it.
3. **Cue events handed out twice.** The bridge logged `OnActive` (0) and `WhileActive` (1) twice in the same
   millisecond for one application of: Flashed on the player, Flashed on the dummy, Adrena-Link Healing, and
   ThermalVision, but once for Lifetime (READ bridge log 82355-82371, 82447-82456). Today none of those cues asked
   for a script sound, so nothing doubled in this run. But `JSGC_PawnPostProcessCue.OnActive` plays its 1P/3P
   one-shot with no guard (53512-53522), so any such cue that starts working would play its one-shot twice. Whether
   the original client also received both is not known (INFERRED: one from the effect's application, one from the
   active-cue container, which a networked client would have merged). Measure before fixing those cues.
4. **`BulletTrail` twice per shot.** For each pistol shot: a trail whose trace ends on the dummy, the impact, and a
   second trail whose trace ends on the wall at about 695 cm (READ bridge log 82212-82247). INFERRED: the second is
   the penetration segment through the dummy, which the original also drew; but no impact cue followed it on the
   wall. If the trail cue carries a sound (a whiz or crack), it plays twice. Open.
5. **Not doubles, by the game's own rules (READ):** `S_Break_Armor` with `S_HitMarker_Armor` on the armour-breaking
   shot (81772-81791); `S_HUD_Kill_2ndBody` with `S_HUD_Kill_Trial_Epic_Kill1` on the kill (kill sound plus kill
   confirmation, 81792-81825; the confirmation index stays 0 because the kill count stays 0, FIRST-PRINCIPLES 533);
   the flash's four bounces within 46 ms (54738-54784), each a separate bounce faster than 60 (67792-67800); a
   splinter spawn and a sub-projectile bounce in the same millisecond (different events).
6. **Toxin hit sounds every ~496 ms** (14 in the Guardian walk, more after it): one `HandleDidDamageSounds` per
   damage tick (READ 81772-81791). By design per tick; whether the original sphere ticked that often is the
   sphere's Blueprint (not readable).

## 5. The ten most useful next measurements or repairs for sound, in order

1. **Morrgen's trap: why its script side asked nothing.** Read once, on the placed
   `BP_AreaControl_Tertiary_SlowTrap_Placeable_ts_C`: its class chain (as the kit walk prints `item-chain`),
   `LifetimeLoop`, `TeamVODeployGameplayTag`, `ActivateAudioEvent`, `ActivateLoopAudioEventId`, `LifetimeLoopID`,
   and its state machine's current state 1 s and 5 s after placing. Evidence: kit-areacontrol has nothing between
   106720 and 113420 except the camera shake; loop-start count 3 in both entries; code 11694-11727, 12001-12007.
2. **The barrier loop returning 0.** P4 of sounds.md: `LibAudio.Does3PLoopingSoundExist(25,'MedicShieldActor')` and
   `Does1PLoopingSoundExist` with Bloom selected, `ps.PlayerSponsor.GrantedItemClassesLoaded.length` before the
   switch, and a count of `loadSounds` (add it to the census; 69970). The deploy one-shot by name resolved (363), so
   the one-shot table is there; the looping one is the question. If the name is missing because the sponsor
   database was not reloaded after Soldier → Guardian, R5 (the game's own `loadSounds`, 80989) is the repair.
   Evidence: 69135 `value 0`; `world-sounds-1/-2` `loop-start silent 1`.
3. **Adrena-Link's inject sound and montage.** Find whether `AdrenalineUseMontage1P` plays and its `InjectRemove`
   notify reaches `Pawn1P3PMontageOperation.OnAnimNotifyEventExecuted` (17577-17579). A script read of
   `Mesh1P.GetAnimInstance().Montage_IsPlaying(...)` every 100 ms after the slot key, plus a bridge counter on the
   native montage start, would settle it. Evidence: the only `S_Soldier_Stim_Inject_Remove_1P` came at the group
   exit (52771, walk 14511), 6 s after the heal (walk 8508). If the montage does not play, the visible injection is
   missing as well ("abilities not working" in the player's words).
4. **Which cue classes are in use for Flashed and heal-over-time.** Read the class chains of `GC_FlashBlend_C`,
   `GC_Soldier_Adrenaline_HealOverTime_C`, `GC_SoldierAdrenaline_ThermalVision_C` and
   `GC_Soldier_Adrenaline_Lifetime_C` (the last did run script). If the first two derive from `JSGC_Flashed` /
   `JSGC_HealOverTime`, find why `OnActive` was not called. If they are Blueprint blend cues, their sounds (ear ring,
   heal loop) live in Blueprint graphs and only the native census (item 5) can show them. Evidence: no `ak-set-state`,
   no heal loops, no `stopLoopingSound(0)`, no post-process fx calls for these cues; native blend components started
   (bridge log 82361, 82448, 82453).
5. **The native sound census (P5).** Bridge counters on 0x3426bc0, 0x3426f70, 0x3428780, 0x3429150 and 0x3429970 by
   return address, with the return value, over the same walk plus the pistol and reload phases. This census saw
   nothing for weapon fire, reload, equip, impacts, montage-notify sounds, Blueprint cue sounds, the toxin sphere
   and the acid puddle, and 0 for the dummy's body. Those are all native or Blueprint. Also count the eight
   authority-gated sites (sounds.md 1.6).
6. **Enemy hits on the dummy.** With item 5 running: count the dummy's `OnTakeAnyDamage`, any montage started on the
   dummy's mesh, and any native sound posted at the dummy for the six pistol hits and the kill. Evidence: the pistol
   phase asked only interface sounds; `pawn-hit-reaction` never; the victim-side sounds need the event that is not
   sent (FIRST-PRINCIPLES 533). This is the owner's first item.
7. **Team voice (R3), after P7.** Seven requests per walk went into the empty `PostVOEventToTeam` (70396). One call of
   `ps.ClientPostVOEvent(tag, pawn, -1, null, null)` with one of these tags (for example `VO.UTL.Kit2.Primary`) in an
   audible session shows whether the client end plays (80627). Then the stand-in that calls it. Its stand-in part
   (who hears one's own team line) has to be said.
8. **Cue events handed out twice.** Count per application how many times each cue actor's `OnActive` and
   `WhileActive` run (a census entry on the script cue classes, or the bridge's handled-cue log with the cue actor),
   and decide from the original's net-mode behaviour whether one of the two is the stand-in's. Do this before
   repairing items 3 and 4, so that their one-shots do not come back doubled. Evidence: section 4 item 3.
9. **An audible session with the owner (P8).** The 46 instant ids, the barrier deploy and the Adrena-Link pair are
   now posted and nobody has heard them. Listen for: the seamless pair (one or two loops?), the flash's bounce burst,
   splinter spawn plus bounce at once, the two bullet trails, and the toxin's half-second hit sounds. Run with
   `-Audible`.
10. **Make the next census complete.** Save every "after-kit" phase (the 8 calls of after-kit-guardian are lost,
    run-hands-off-session.ps1 1010-1016); let the bridge cue census skip or count periodic requests, which used up
    the 48 at the Adrena-Link heal ticks (47 of them) and hid every request of the flash, Guardian and AreaControl;
    add `loadSounds`, `SetRTPCValue` and `Montage_JumpToSection` as watched entry points; and walk the uncovered
    categories: footsteps (walk, jump, land), a puck throw and recall, a swap, a purchase, a dry fire, and a shot
    at the barrier (its section hit and break cues, 24228, 24243).

Also noted, not in the ten: the 47 periodic heal requests (`GE_Soldier_Adrenaline_Heal`) were never followed by a
handled Executed cue, unlike the splinter's request, which was handed out at once (bridge log 82343-82345 against
82384-82436). Per-tick heal presentation, if it has any, does not reach the screen or speakers (INFERRED; the route
for requests from applied effects ends at the replication proxy, tools/LocalDiagnostics.h 166-172).
