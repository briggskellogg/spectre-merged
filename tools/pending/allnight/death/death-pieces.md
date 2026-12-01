# A death, piece by piece: what the original shows, what runs in the owner's build (v65, 36 steps)

Night of 2026-11-30, file-only. Nothing was started. No file the build loads was changed. No bridge source was edited.
This note builds on `tools/pending/death/*.md` and `tools/pending/presentation2/death-presentation.md` and does not
repeat their walks; offsets below are cited from them unless I re-read them tonight (marked "tonight").
Marks: READ (code, data, image), MEASURED (named log/picture of a named run), INFERRED.

## 0. Answer first

1. **What the death looks like now (MEASURED, my own look at `logs/shot-nbase1-031..038.png`, 250 ms apart,
   v65 with 36 steps).** 031: the kill hit with the kill marker. 032 (+~250 ms): the kill-feed entry
   "SpectreMergeLoca... / Bot 1" is on screen; the body is in profile and lunges forward to screen right, arms out.
   033 (+~500): it dives forward and down. 034 (+~750): it is on the floor, nearer the camera and to the right. 035
   and 036 (+~1000, +~1250): it lies limp, a leg rises and moves between pictures, the rifle stays in its hand,
   and the yellow enemy outline stays on. 037 (+~1500): the old body is gone and a new dummy stands at the spawn
   point. So the flinch, an animated death, the ragdoll, the removal, the respawn and the kill feed are all
   seen now. The old complaint "their body just falls" is answered.
2. **What is still not the original (READ plus MEASURED): the choice of death animation, and with it the
   direction of the fall.** Every death plays one of `Stand_Death_Forward01..05` (MEASURED: these are the only
   death montages named in any log, enemy1-3 and enemysetup2). The client routine picks the montage by the
   death context's direction byte +0x118 (READ 0x32d09b2..0x32d0a39). Nothing writes that context here, so the
   direction byte is 0 ("Forward") on every kill (MEASURED IsDead false, deathfacts1). In the original, OnDeath
   computes the direction from the shot's travel direction against the body's facing (READ 0x32d03df..0x32d0448).
   For a shot from in front, forward-dot < -0.38, which gives 1, not 0. That is a different table entry,
   INFERRED "Backward" from the order Forward, Backward, Left, Right, then the diagonals. So the original's dummy
   shot from the front fell away from the shooter, by an animation from a different set. Ours always plays the
   from-behind set, and the body pitches forward across the shooter's view.
   The flinch now says "Backward" (MEASURED Flinch_Backward on every hit, enemysetup2), and the death that follows
   then says "Forward". That inconsistency is the likeliest thing the owner reads as "not fully recovered"
   (INFERRED; only the owner can say).
3. **The cause:** no death context. The dedicated server's Die → OnDeath built it from the killing effect's
   context (hit result trace start and end) and stored it with SetDeathContext (READ 0x32d04de). That server code
   is not in the client (kill-server-half.md 3). The same missing context also leaves the following at their
   empty values:
   - +0x119 (falling);
   - +0x11a (last of team);
   - +0x11b (heavy damage, another sub-table);
   - the bone +0x10c;
   - the facing +0xd0 for the routine's mesh turn;
   - IsDead.
4. **The recovery needs the bridge.** No script path gives a hit result. The script kill function (option A) builds
   its own context with no hit (READ 0x36c4040..0x36c41d2), so it would still choose "Forward". It also needs pawn
   role 3 for CanDie, and step 36 holds role 1 at the kill. The recovery is C1 of kill-server-half.md: the bridge
   captures the real effect context at the damage execution, then calls the game's own OnDeath before the client
   routine it already calls. Two pointer offsets of that capture were open. One was read tonight (spec+0x280, §3).
   The other is stock-engine INFERRED and must first be checked by a read-only bridge build (§3, stage B0).
   I prepared no script candidate, because no script piece of the repair exists.

## 1. Piece by piece

| piece | original (READ unless marked) | owner's build | mark |
|---|---|---|---|
| hit reaction (flinch) | HitReaction / PlayFlinchMontage from OnTakePointDamage, which a replicated hit info raised (candidate-flinch.md 1-2) | shown on every non-killing hit; the direction comes from the camera stand-in | MEASURED enemysetup2 (moving runs 6 to 9 on all 10 hits) |
| no flinch on the killing hit | the client saw the death with or before the hit (INFERRED) | the step skips the kill (stand-in) | READ enemy-presentation.js |
| death montage played and shown | client routine 0x32d0720 Montage_Play (0x32d153a) | shown: 43 and 114 moving rows; pictures 032-033 | MEASURED enemysetup2, nbase1 |
| **montage chosen by direction** | table pawn+0x998/+0xa58, sub +0x40/+0x80, index +0x118 | **always index 0 (Forward01-05)** | MEASURED names; cause READ |
| sub-tables: falling / last alive / heavy damage | context +0x119/+0x11a/+0x11b | always 0 | READ, by the missing context |
| headshot | not on the body's path; only in BP_InformAboutKill's bHeadshot (tag test) | the kill sounds come from the v59 stand-in call | READ death-presentation.md 3 |
| mesh turned to the body's facing | yaw from context +0xd0 (0x32d0d58..0x32d0f6f) | context zero, so yaw 0. During the montage the mesh's relative yaw stays 0 (rows 14214..14948) | MEASURED enemysetup2 death-facts. Whether a turn is drawn is not settled (actor yaw not recorded) |
| ragdoll hand-off at montage end | timer pawn+0x980, length + rand × pawn+0x900, apply-impulse byte 0 (0x32eb0ff) | physics in the row after the montage's last; role 3 the same row | MEASURED enemysetup2; picture 034 |
| impulse | only on the immediate path with tag flag +0x11c | none, as the original after a montage | READ |
| ragdoll seen | about 0.8 s before the range's graph removes the body | lies limp 034-036; the mesh's relative yaw drifts -90 → -52 under physics | MEASURED nbase1, enemysetup2 |
| hit effect at death | 0x32d31c0/0x3426bc0 when the world has the object 0x308fab0 | the routine runs, so it runs if that object exists; not named | not measured |
| held weapon | client routine step 1 (pawn+0x5c8 virtuals); range `ShouldPlayerDropInventoryOnDeath` false (bundle 51857) | stays in the hand while lying | MEASURED nbase1 035-036, deathpics1 007; INFERRED as the original (no drop rule in the range) |
| enemy outline on the body | not read (native stencil) | stays on while dead | MEASURED pictures; original unknown |
| OnPawnDeath broadcast | client routine 0x32d0bc2 | fires | MEASURED feedback "Target.OnPawnDeath" (enemysetup2, nbase1 +38 ms after the kill hit) |
| IsDead / OnDeathContextUpdated / player state OnAvatarDeath, OnAllAvatarsDeath | OnDeath → SetDeathContext; avatar multicast → 0x31c3a40 | none | MEASURED IsDead false (deathfacts1); the rest READ as unreached |
| announcer "one enemy left" | player state HandleAllAvatarsDeath → PlayRemainingEnemyVO (bundle 80659-80713) | not reached | READ; whether the range's single bot ever triggered it is not known |
| the victim's death sound (`S_Foley_Char_Death_Forward_3P`, `..._Short_3P`, objects in native-objects.tsv 41180/41187) | most likely an anim notify of the Forward death montages (INFERRED by name; montage notifies not read) | the montage is evaluated at role 1, so a notify can fire; not recorded | not measured |
| killer's confirmations (hit markers, `S_HUD_Kill_2ndBody`, `S_HUD_Kill_Trial_Epic_Kill1`) | death multicast's BP_InformAboutKill on the killer's controller | played by the v59 stand-in | MEASURED feedback-2 events, enemysetup2 |
| kill feed entry (and `S_HUD_KillFeed_EnemyDie`, if the HUD plays it) | multicast → HUD ShowKillEvent | entry on screen; sound not recorded | MEASURED picture nbase1 032; heard 1 (enemysetup2) |
| body removal and respawn | the spawner's graph after its Delay (KickBot) | +1502 to +1657 ms | MEASURED enemysetup2; picture 037 |
| the dying player themselves | the range's EnableDemigod gives every avatar Cheat.UnlimitedHealth and UnlimitedArmor (bundle 51860-51870) | the player's avatar carries the tag | MEASURED `ownUnlimitedHealth:true`, feel-ver60-combat-collect.json. So the original range had no death of your own (INFERRED; the tag's native effect is not read). The death screen pieces (alert widget "Elimination" 97074-97080, `SpectreEliminatedEvent` 80676-80681, death cam, spectator) belong to matches, not the range |

## 2. Why each missing piece does not run

All of them have one cause: the server's Die → OnDeath never runs. Nothing in the client calls Die on the damage
path (kill-server-half.md 3, slot-call scan). No stand-in of ours is in the way. Step 36's role 1 does not touch
the choice, which is made by the routine from the context. But role 1 at the kill would make CanDie refuse
(READ 0x32cf06c), so any repair must skip CanDie (OnDeath directly, as C1 does) or give role 3 for the call.

## 3. The recovery (bridge; described only, no source edited)

What is the game's own: OnDeath 0x32cf520 (pawn table slot 0x818) builds the context from the real effect context
and stores it; the client routine 0x32d0720 then reads it, picks the montage and sets the mesh turn.
Stand-ins: the caller and the moment (the zero-health ring the bridge already remembers), skipping Die's kill
handler (no ProcessKillScore/ReceiveKilled; the kill feed and kill sounds stay with today's steps), and the choice
of the tag container (the execution's source tags).

**B0, read only (build first, stage it).**
- Put a heap doorbell, the same mechanism as LocalDeathPresentation.h (function object +0x108, XOR key), on the
  helper function object that the armour execution calls with the params reference. The five are
  `logs/native-objects.tsv` 16355-16359, owner SpectreBaseGameplayEffectExecutionCalculation.
- **Not read: which hashed name is GetExecutionTags.** Ring all five and log the first argument's address.
- In the doorbell, for a victim that is a range dummy:
  - `spec = [params+0x50]`. INFERRED: the stock UE 4.27 layout puts the TMap ScopedModifierAggregators (0x50)
    first, then `OwningSpec`. Check that `[spec+0]` is a UGameplayEffect.
  - `ctx = [spec+0x280]`. READ tonight: AbilitySystemBlueprintLibrary.GetEffectContext, thunk 0x24ea180, reads the
    handle at spec+0x280/+0x288 (0x24ea254..0x24ea271). Check that `[ctx]` == image+0x74ee9d8.
  - `hit = [ctx+0x70]`.
  - Log `hit != 0`, TraceStart (+0x3c), TraceEnd (+0x48) and the bone at +0x78.
- No write, and no copy yet.

This decides whether C1 can give a direction at all. If the weapon's context carries no hit result in standalone,
C1 gives only IsDead and the facing, and the direction stays 0.

**C1 (after B0 shows a hit).**
- Copy the context with the game's copier 0x248bc90 into the bridge's own buffer of 0xa0 bytes, one per dummy
  avatar, and free it with 0x248b880.
- At the remembered death ring, call slot 0x818 with (pawn, damage xmm1, &copy, killer avatar, weapon, &tags)
  before the client routine. The bridge must do CanDie's other checks itself (not dead, not pending kill).
- **OnDeathBP then rings twice inside the bridge's own depth** (OnDeath 0x32cfa0b and the routine 0x32d0d53).
  LocalDeathPresentation.h lets both pass (lines 181-185). The bridge must let exactly one run the respawn graph,
  so that there is no double respawn.
- OnDeath also stops montages and sets Ragdoll collision before the routine plays its montage, which the original
  never did on one pawn.
- It reaches 0x31c51d0 (the active-avatar switch on the dummy's player state, avatar role 3), with an unknown
  effect on the range graph.
- It fires OnAvatarDeath and OnAllAvatarsDeath, which reach the announcer VO (80693) and IsDead true.
- All are heap writes; nothing goes into the image.

## 4. Measurement prepared (no new probe needed; every stage uses an existing, tested file)

Run tag `deathlook1` (unused). The build as it is. About 6 to 7 minutes.
One line (no `% " & > | ^ <`):

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag deathlook1 -MasterVolume 0.3 -Stages script:mod/probe/frame-cap.js:cap-240:2,gate,deathstatus,hitsetup,dummy,script:mod/candidate/enemy-presentation.js:report,deathstatus,leave,reenter,gate,deathstatus,script:mod/probe/death-facts.js:start,script:mod/probe/hit-reaction-watch.js:start:6,hitsetup,dummy,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:collect,script:mod/probe/hit-reaction-watch.js:stop,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:collect,script:mod/probe/death-facts.js:stop,script:mod/candidate/enemy-presentation.js:report,script:mod/candidate/kill-feed.js:report,deathstatus,leave,reenter,gate,script:mod/probe/sound-capture.js:start-death,script:mod/probe/screen-shot.js:series-80-150-death,hitsetup,idle,script:mod/probe/sound-capture.js:stop,deathstatus,overlapcensus,leave
```

- **Entry 1** is the ordinary path. **Entry 2** is the watched kill, with two kills: the fresh dummy, then the
  respawned one.
- **Entry 3** is the pictures, 80 of them 150 ms apart (12 s). They cover the six shots, the kill (about 6 to 7 s
  in), the fall, the ragdoll, the removal and the new dummy, with the sound recording over the same span. No
  timing term is judged in entry 3.
- Check before sending:
  - whether `idle` with no seconds waits long enough for the series to finish. nbase1 used `idle` after a 16 s
    series; if it is shorter, use `script:mod/probe/screen-shot.js:halt` after an `idle`.
  - that sound-capture accepts `start-death`. Its words are per the memory note.
- **Read:**
  - montage names per kill (death-facts);
  - mesh-yaw rows;
  - pictures: the body's facing and fall direction against the camera, the weapon, the outline, the moment of
    removal;
  - the sound recording: `tools/read-sound-capture.py <wav> --markers --groups`. It shows that something sounds
    after the kill, not which sound.
- The dying player's own death is **not staged**. The range's own demigod tag is on the player (MEASURED), so a
  self-grenade would only test the cheat. The pictures and the record cannot show the original's own-death screen
  in the range.

**Terms for a proving run of C1 (same stage list):**
- (a) each kill of entry 2 plays a montage whose name is not `Stand_Death_Forward*` when the dummy was shot from
  in front, while the camera-to-dummy flinch stand-in reads Backward;
- (b) under that montage, montage-at rises and head-z falls in at least 5 death-facts rows in a row (16 ms rows);
- (c) pawn-dead and avatar-dead read 1 from the first row after the kill (at or before +50 ms) until the body is
  gone;
- (d) physics comes on in the row after the montage's last row, with role 3 at most 7 rows later and before
  +1400 ms;
- (e) exactly one new dummy, 1400 to 1700 ms after each kill, and the old body pending kill or gone;
- (f) `deathstatus` routine-rang equals kills, and the respawn graph ran once per kill (no second dummy);
- (g) kill-feed calls = kills, heard 1, and both feedback lines PASS;
- (h) 36 setup steps in every entry, closed by the runner, saved settings unchanged, no new crash folder;
- (i) written down, not deciding: in the pictures the body falls away from the camera.

## 5. Open

- What the owner means by "not fully recovered" is not known. The direction is the leading candidate. The
  outline, the rifle in hand and the sound are the others. One question to the owner settles it.
- The actor yaw at death is not recorded, so whether the routine's yaw-0 turn is drawn under role 1 is not
  settled. The mesh relative yaw is 0 throughout the montage (MEASURED).
- The order of the montage table (index 1 = Backward) is INFERRED from the enum's arithmetic. The table's contents
  are not read; no Backward montage name has appeared in any log.
- OwningSpec at params+0x50 is INFERRED, and which hashed helper is GetExecutionTags is not read. B0 settles both.
- Whether the weapon's effect context carries a hit result in standalone is not known. B0 settles it. If it does
  not, the direction cannot be had by the owner's rule without the server's trace.
- Death foley notifies, the hit effect object 0x308fab0 and the outline at death are not read.
