# Enemy hits and kills: what the player sees and hears, and what of it happens in the range

Investigation, November 28, 2026. Read-only: nothing was run, nothing in the build was changed.
Line numbers are lines of `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.
Image offsets are offsets in `runtime/client-image.bin`, read with `tools/image-dis.py`.
READ means I read it in that file or at that offset. INFERRED means a conclusion, and the evidence for it is given.
MEASURED means it was recorded in an earlier run, and the run is named.

## The short version

1. **Why last night's combat-event stand-in reached no listener (READ, new).** There were two reasons.
   - The probe listened on the player state's `EventReceived` (ps+0x6f0). Only the client half of `NetMulticastHandleGameplayEvents` broadcasts that delegate. Its body, image+0x31bf5e0, is player-state table slot 0x790. I found that table at image+0x767c138 from the three slots the bridge had already dumped. The body first calls `GetNetMode` (image+0x55e00b0) and returns at once unless the mode is 3, a network client (31bf5fa to 31bf602). A standalone game is mode 0, so that broadcast can never happen there. A dedicated server never ran it either; only clients did.
   - The ability-task listeners (the combat report, kills, death) belong to `JSGA_EventListenerDelegate` (17182 to 17213). It is a server-only, auto-activated ability that lives on an **avatar state's** ability system: `HandleRoundEnded` asserts that its owner is an avatar state (17437 to 17438). The candidate sent its events to the **player state's** system instead. The probe found no instance of the ability on any of the three systems (32 granted specs, `maps: []`, `logs/feel-ver60-combat-arm.json`), so in standalone it is probably not granted at all (INFERRED; the server granted it).
   - The delivery call's answer of 0 is the number of abilities that event triggered. It says nothing about listeners.
2. **The server's route for "an enemy was hit" (READ except where marked).** The native damage code sent `GameplayEvent.PlayerDamaged.Victim` to the victim avatar's system (INFERRED from where the listener lives). `JSGA_EventListenerDelegate.HandlePlayerTookDamage` then called `victimPlayerState.QueueGameplayEventForMulticast(Payload)` (17278). That fed `NetMulticastHandleGameplayEvents(TArray<FGameplayEventData>)` (thunk image+0x36d7c40; elements of 0xb8 bytes); the link between the queue and the multicast is INFERRED from their names and types. On every client the multicast broadcast `EventReceived` on the victim's player state, and the listener at 204607 to 204614 broadcast **the victim pawn's `OnTakeAnyDamage`**. That is the only per-hit, victim-side signal that reaches every machine, the shooter's included. Nothing in the script queues `PlayerDamaged.Attacker` for the multicast, and its `EventReceived` branch at 204581 is empty. On the attacker's side, presentation came only from `ClientNotifyDidDamage`.
3. **The kill feed is fed by `NetMulticastBroadcastDeath` (READ, partly INFERRED).** Its client body (image+0x31bec60, slot 0x808) loops over the world's controllers and, for each local Spectre player controller, calls image+0x32a2030. That routine takes the controller's HUD (controller+0x480) and calls image+0x3620840 with five arguments: source, target, damage causer, effect-context handle and tags. That is the signature of `ScriptHUD.ShowKillEvent` (101237). That the target is ShowKillEvent is INFERRED from the shape; the call itself is READ. ShowKillEvent fills the HUD event feed and broadcasts `OnKillEvent`, and the event-feed widget's obituary listens to that (91539, 91556). The death broadcast has no net-mode test in the part I read. Nothing in the client sends it.
4. **The death delegates are fed by `NetMulticastBroadcastAvatarDeath` (READ).** Its body (image+0x3194dd0, avatar-state slot 0x668) has no net-mode test. It calls image+0x31c3a40 on the owning player state. That routine broadcasts the player state's `OnAvatarDeath` (ps+0x788) and, once, `OnAllAvatarsDeath` (ps+0x798). Script listeners on those delegates end abilities, mark the body dead in the team panel, show the elimination alert and play the remaining-enemy voice. Nothing in the client sends this broadcast either.
5. **The hit marker on the HUD gets its input since v59 (READ).** The body of `ClientNotifyDidDamage` (image+0x31bf1d0) copies the damage info (0x34 bytes) and a value from the world (+0x5e8) into the HUD at controller+0x480 (+0x67c to +0x6b0), and only then broadcasts `DidDamage` (ps+0x6e0). Whether the HUD draws a marker from that record is native or Blueprint code I have not read.
6. **Hit reaction on the enemy's body: not settled.** `HitReaction(Bone, HitDirection, ImpactOrigin)` and `StartHitReactionTimeline()` are Blueprint-implemented events of the pawn (78355 to 78358 and 78561 to 78572). Nothing in the script calls them, so their caller is a Blueprint (INFERRED). The two candidates are the weapon-impact cue, which runs locally and would explain "somewhat reactive", and a Blueprint bound to the pawn's `OnTakeAnyDamage`, which is silent in standalone. Which one it is cannot be read offline; the probe below settles it.
7. **The single piece that would bring back the most:** standing in for the **client halves of the server's three broadcasts**, using the facts the v59 adapter already holds:
   - (a) for every applied hit, broadcast the victim player state's `EventReceived` with `PlayerDamaged.Victim`, exactly as the client's multicast body does (READ 31bf6b4 to 31bf734);
   - (b) on a kill, call `NetMulticastBroadcastAvatarDeath` on the victim's avatar state;
   - (c) on a kill, call `NetMulticastBroadcastDeath`, or `hud.ShowKillEvent` directly.

   Of these, (a) is script-only and is the one aimed at enemy hits. (b) and (c) need the bridge to call the function, because they are not script-callable (sixth session; their flags lack the BlueprintCallable bit in `logs/native-symbols.tsv`), and their parameter layouts must be read in the running game.

## The elements, one by one

### Shooter's side

**A1. Hit-marker sounds (armour, armour break, body, head).** These **work (MEASURED**: hits1, ver59, ver60; PlayUISound handed back a component; heard by nobody yet, because the tests run silenced).
- Chain (READ): `ClientNotifyDidDamage` (image+0x36dc910 thunk, body 0x31bf1d0) broadcasts `DidDamage` (ps+0x6e0). The listener at 81747 to 81753 calls `HandleDidDamageSounds` (81772 to 81791): nothing for a kill shot; armour break gives `HitMarkerArmorBreakEvent`; a headshot gives `HitMarkerHeadshotNoHelmetEvent`, otherwise armour or no-armour.
- `HitMarkerHeadshotHelmetEvent` (S_HitMarker_Helmet) is declared (68870) but this handler never chooses it (READ 81782 to 81787). Whatever played it is not in the script.
- The sender is the stand-in, `mod/restore-local-damage-feedback.js`. It fills only the four fields the script reads (lines 107 to 113). Other fields of FNotifyDidDamageInfo keep their defaults, but the HUD copies all 0x34 bytes (31bf266 to 31bf289), so a HUD hit marker that reads other fields would get defaults. Those other fields are not identified.

**A2. On-screen hit marker (crosshair) and its variants.** Status **unknown** (the input is READ, the drawing is not).
- Chain: ClientNotifyDidDamage's body checks that the player state's owner is a Spectre player controller (image+0x36ac6d0 class, 31bf206 to 31bf219). It takes controller+0x480 and checks its class (image+0x3621240; the same object later receives the kill event, so it is the HUD, INFERRED). It stores [world+0x5e8] at HUD+0x67c and the whole damage info at HUD+0x680 to +0x6b0 (31bf21f to 31bf289).
- The v59 adapter calls this function, so the HUD receives the record on every announced hit. Nothing in the script draws a hit marker (no reader of the DidDamage info apart from the sounds). So the drawing is native HUD code or a Blueprint widget, and was not read.
- Repair: probably none needed. The probe must say whether a marker appears.

**A3. Kill sounds (first body or last body, headshot variants, weapon override) and the kill confirmation.** These **work (MEASURED)**, with one gap.
- Chain (READ): `BP_InformAboutKill` (80834 to 80839) on the victim's player state asserts IS_CLIENT and calls `HandleKillShotSounds` (81792 to 81826). The kill sound is chosen by `!VictimAvatarState.IsLastLivingAvatar()` and the headshot flag. A weapon override comes from `GetOverrideKillSound`. The confirmation is `KillConfirmationEvents[NumKillsThisRound % length]`.
- Gap: `NumKillsThisRound` stays 0 (MEASURED ver60). The script never writes it, and a script write sticks (MEASURED). So the escalation always plays the first confirmation.
- Smallest repair to try: the game mode's `ProcessKillScore` (50977 to 50979) calls a native `super.ProcessKillScore`, which may be where the count was advanced (INFERRED, body unread). Call it once in a probe and read the count. If it does nothing, there is no original writer left, and a stand-in would be based only on the getter's name and the `% length` rule.

**A4. Kill feed (obituary) and kill banner or ceremony icon.** **Broken (READ / INFERRED).**
- Chain: `NetMulticastBroadcastDeath` (thunk 0x36dc100, parameters 0xd8, body 0x31bec60) calls, for each local controller, 0x32a2030, which calls HUD 0x3620840 with (source, target, causer, context handle, tags) (READ). That is `ScriptHUD.ShowKillEvent` (101237 to 101270; INFERRED from the shape). It fills `FEventFeedMessage` (killer, victim, `VictimNumAvatarStatesAlive`, `KillerRoundKills`, kill-ceremony icons: elimination icon when the victim's last body dies, critical-kill variants by `Effect.Asset.Weapon.Shot.Critical`), then `HudLayer.AddEventMessage` and `OnKillEvent.Broadcast`. The event-feed widget turns that into an "Obituary" entry (91539 to 91586).
- The 0x31bec60 body also broadcasts controller+0x720 with the target (31bed2a to 31bed39) and does more for the killer's own controller (31bed3e onward, unread).
- Where it stops: nothing in the client calls NetMulticastBroadcastDeath (the server did). Script cannot call it (sixth session).
- Smallest repair:
  - (i) the bridge calls the reflected NetMulticastBroadcastDeath on the player state (standalone runs a multicast locally) with its 0xd8 parameters filled from the kill. The layout must be read from the function's properties in the running game.
  - (ii) Smaller, and a stand-in for one more step: script calls `hud.ShowKillEvent(killerAvatar, victimAvatar, weapon, contextHandle, sourceTags)`. Which object (killer's or victim's player state) the server multicast on, and what went in the context and tags, are not in the client. The adapter has the weapon and the execution tags; the context could come from the execution parameters, but that is unverified.

**A5. Kill-streak announcement.** Round-end only (READ 51173 to 51184, 81015 to 81027: `AnnounceKillstreaks` runs from `updatePlayerCombatStats`). In the range there is no round end, so this is not part of hit or kill presentation there. Not pursued.

**A6. Combat report.** **Broken (READ / INFERRED)**, and hardly visible in the range anyway.
- Chain: `JSGA_EventListenerDelegate` (17182 to 17513): `AutoActivateOnGrant`, `NetExecutionPolicy = 3` (server only), on an avatar state's system (17437 to 17438). It builds `combatReportMap` from `PlayerDamaged.Attacker` (17222 to 17263) and `.Victim` (17272 to 17312), and shows it through the avatar's `ClientShowRoundDamageStats` on `Died` (17317 to 17348) or at round end (17436 to 17452).
- Where it stops: the ability is not found in standalone (MEASURED: no map on 3 systems and 32 specs; INFERRED not granted), and there is no sender of the events. In the range it would appear only when the player dies or a round ends.
- Repair, if wanted: grant the game's own ability class to the avatar systems the way the server did (the grant source is a Blueprint or data asset, not readable), then send the events to the **avatar** systems.

### The victim's body (as the shooter sees and hears it)

**B1. Impact effects on the body (blood, sparks, armour flash, decals).** **Should work (MEASURED that the cue is handed over; the visuals are not measured).**
- Chain: the weapon's local cues. The hits1 census logged 22 `GameplayCue.Weapon.BulletTrail` and 11 `GameplayCue.Impact.WeaponInstant` for 11 shots, all handed to their presentation.
- The tag tree also has `.Large`, `.Immune`, `.Exit.Large`, `Impact.HitConfirm`, `GameplayCue.PointDamage`, `GameplayCue.Flinch`, `GameplayCue.InactiveAvatarDamaged` (55471 to 55489, 55492 to 55500). None of these is named anywhere else in the script, so their senders are native or asset data (INFERRED).
- The damage effect `GE_DirectDamage_C` carries no cue (MEASURED ver59). So nothing on the victim comes from the damage effect itself.
- Open: whether `HitConfirm`, `PointDamage` or `Flinch` were ever executed, and by whom. The server's attribute-set code is the likely sender (INFERRED, unread).

**B2. Impact sounds on body, armour and head, as heard in the world.** **Unknown.** They are INFERRED to belong to the impact cue Blueprint (not readable). Nothing has been listened to.
- Cross-cutting: gameplay 3D sounds that go through `LibAudio.playSound` call `visionManagerSubsystem.PlayInstantSound(IS_SERVER, ...)` (69997 to 70026). In standalone the first argument is true. If the native side treats "server" as "send to the viewing clients" rather than "play here", world sounds played that way would be silent (INFERRED, native body unread). The candidates are the 0x6c, 0x84 and 0x88-parameter functions of SpectreVisionManagerWorldSubsystem in `logs/native-symbols.tsv`, for example image+0x37d11d0 and 0x37d16b0.

**B3. The victim's hit reaction (flinch, stagger, additive hit).** **Unknown.**
- Pieces READ: `HitReaction` and `StartHitReactionTimeline`, as in item 6 of the short version.
- Two candidate routes (both INFERRED):
  - (1) the impact cue's Blueprint calls `HitReaction` (its arguments are what an impact carries). That route runs locally and would explain the owner's "somewhat reactive".
  - (2) a Blueprint bound to the pawn's `OnTakeAnyDamage`, which the client got through 204607 to 204614. In standalone that broadcast never happens (see C1).
- The script's own known `OnTakeAnyDamage` listener is the possessing player controller's `Client_FeedbackDamage` (79286 to 79299; Blueprint-implemented, 79659). It belongs to the victim's own controller, so it does not apply to an enemy the player shoots.
- `Effect.Flinch` and `GameplayCue.Flinch` exist (55303, 55466). No script use.

**B4. The victim's pain voice.** **Not part of the shooter's presentation (READ).**
- `handleTakeDamageVO` (81164 to 81180) runs only from `HandlePlayerTookDamageSounds` (81827 to 81858). That handler returns unless the victim is the local view target (81828), and its caller is gated on `!playerState.HasAuthority()` (81756).
- For the local player being hurt, both are false in standalone, so the player's own hurt sounds, hurt voice and force feedback never play. That is a separate defect, with the same cause as C1 plus an authority gate.

**B5. The death itself (death animation, ragdoll, dissolve or teleport-out).** **Broken (MEASURED / INFERRED).**
- Measured (sixth session; ver60): the dummy stands at zero health for 1.5 s, then its pawn is destroyed and a new one stands (`mod/restore-local-dummy-lifecycle.js` calls the dummy's own `OnDeathBP`).
- Pieces READ:
  - the range mode does not destroy and tear off pawns on death (`bShouldDestroyAndTearOffPawnsOnDeath = false`, 51805);
  - `TeleportIn` and `TeleportOut(Duration, LinearColor)` are Blueprint-implemented pawn events with no script caller (78359 to 78362, 78573 to 78584);
  - `CloneBot` plays its own `BotDeathMontage` (38656);
  - the pawn's `OnPawnDeath` (signature: pawn, instigator, hit result; 78327) has listeners in abilities, the clone and the indicator (78227 to 78229: `IS_CLIENT` only).
- What fires the pawn's `OnPawnDeath`, and what plays a humanoid death animation, are not read: native code, probably behind the avatar state's death context and its `OnDeathContextUpdated(bIsDead)` (181420, 181440; INFERRED).
- The two death broadcasts are found and readable (A4, B6). The pawn's own death routine is not.

**B6. Death delegates (avatar died, all bodies dead).** **Broken (READ).**
- Chain: as in item 4 of the short version (3194dd0 to 3194e55; 31c3a40 to 31c3af5).
- Listeners: the player state's `HandleAvatarDeath` (80668 to 80687: inactive body gives `SpectreEliminatedEvent` for the local player only) and `HandleAllAvatarsDeath` (80659 to 80667: remaining-enemy voice); the elimination alert (97074 to 97079); the team-panel store (181421 to 181425); ability state machines through `onAvatarDeath` (76199; for example 24783 to 24792).
- Where it stops: no sender in the client.
- Repair: the bridge calls the reflected `NetMulticastBroadcastAvatarDeath` (parameters 0x18). From the thunk 3549c57 to 3549d08 and the body: a float (damage), killer and damage causer, as `OnAvatarDeath(handle, Damage, Killer, DamageCauser)` receives them (READ). Their exact offsets must be read from the function's properties.

**B7. Dropped items.** **Not in the range by the game's own rule (READ).** `JS_ShootingRangeGameMode.ShouldPlayerDropInventoryOnDeath` returns false (51857 to 51859); `ReceiveKilled` drops only when that is true (50957 to 50967).

**B8. What a second body ("spectre") does when its other body dies.** **Mostly not applicable to the range dummy (MEASURED / READ).**
- Read pieces:
  - the kill sound picks first body or last body by `IsLastLivingAvatar` (81838);
  - the kill feed uses the elimination icon when one body is left alive (101260 to 101263);
  - the inactive-body death path (80674 to 80683);
  - the swap on death (`TryQueueUpDeathPossess`, 81048 to 81060, authority, `GameplayEvent.Duality.DeathSwap` on the avatar's system);
  - abilities moving to the other body (24783 to 24793);
  - the cue `GameplayCue.InactiveAvatarDamaged`.
- Measured: the dummy's player state lists 2 avatar states and the dummy reports itself as the last living body (ver60 arm). The range replaces the dummy instead of swapping.

### C. The common pieces

**C1. Per-hit victim event (`PlayerDamaged.Victim` on EventReceived, then the victim pawn's OnTakeAnyDamage).** **Broken (READ).**
- Chain: as in items 1 and 2 of the short version.
- Smallest repair: one more consumer of the v59 adapter. For each hit it already announces, broadcast `victimPlayerState.EventReceived` with tag `GameplayEvent.PlayerDamaged.Victim`. That is what the client's multicast body does: copy each event and broadcast ps+0x6f0 (READ 31bf660 to 31bf734). The script itself broadcasts a native delegate at 204613, so the call shape exists.
- Payload, as the listeners read it:
  - `Target` is the victim avatar (204608, 81835).
  - `Instigator` is the shooter's avatar (204613).
  - `EventMagnitude` is negative for damage (204585). Whether it was health only or health plus armour is NOT SOURCED.
  - `InstigatorTags` are the execution's tags (81831 to 81843).
  - `ContextHandle` carries the hit result, causer and context tags (204589 to 204599, 81847 to 81848). Its source would be the execution's context; whether script can get it is unverified.
- Stand-in parts: the sender, the magnitude rule, and the order relative to `ClientNotifyDidDamage`.
- Not a repair for the local player's hurt sounds (81756 authority gate).

**C2. `QueueGameplayEventForMulticast` in standalone.** INFERRED useless: even if the script called it, its multicast body returns in mode 0 (31bf602). Its own body is unread.

## What a probe in the running game must record (six shots and a kill)

Record everything per shot, with a timestamp, for 600 ms after each hit; at the kill, record at +0, +100, +500 and +1400 ms.

1. **HUD hit marker.**
   - The HUD object at controller+0x480: its class name, and the 0x38 bytes at +0x67c before and after each notification.
   - A screenshot 50 ms after each hit, or the visibility of every widget the HUD layer holds, to see whether a marker is drawn.
2. **Who calls the presentation events.** A ProcessEvent watch in the bridge, counting calls and callers (the calling function's name) for:
   - on the dummy's pawn class: `HitReaction`, `StartHitReactionTimeline`, `TeleportOut`, `TeleportIn`, `OnDeathBP`;
   - on the HUD: `ShowKillEvent`, `AddToEventFeed`.

   This settles B3 (impact cue or another route) and B5.
3. **The body's motion.** The dummy mesh's anim instance: active montage name and position, `IsAnyMontagePlaying`, physics-blend or simulating state of the bodies, and the spine, head and pelvis bone transforms. This measures "somewhat reactive" and shows whether a death animation or ragdoll starts.
4. **Cues.** The cue census with every tag: `Impact.*` variants, `PointDamage`, `Flinch`, `HitConfirm`, `InactiveAvatarDamaged`, `Controller.Feedback.Damage`. For each: the handling cue class, the target actor, and whether an Ak component or playing id came back.
5. **Who is bound to the delegates.** Bindings (count, and each bound object and function) of:
   - the dummy pawn's `OnTakeAnyDamage`;
   - both player states' `EventReceived` (ps+0x6f0), `DidDamage` (ps+0x6e0), `OnAvatarDeath` (ps+0x788) and `OnAllAvatarsDeath` (ps+0x798);
   - the controller at +0x720.

   This settles whether any Blueprint is waiting on the victim-side signals.
6. **Granted abilities.** The class name of every granted ability spec on the local player state's system, the dummy player state's system, and each of the four avatar systems. This shows whether `JSGA_EventListenerDelegate` (or a Blueprint subclass) is granted anywhere.
7. **Parameter layouts.** From the running game, the reflected parameter properties (offset, size, property class; names may come back rewritten) of `NetMulticastBroadcastDeath` (0xd8), `NetMulticastBroadcastAvatarDeath` (0x18), `NetMulticastHandleGameplayEvents` (0x10) and `ClientInformAboutKill` (0x8).
8. **The dummy's death state at the kill.** `AvatarState.IsDead()`, `IsAlive()`, the pawn's `bIsDead`, the mesh's collision profile name and `IsSimulatingPhysics`, whether `OnPawnDeath` fires, and `NumKillsThisRound` before and after.
9. **Experiments.** One arm each, in separate entries, so that each effect can be attributed:
   - (a) on one hit, `dummyPlayerState.EventReceived.Broadcast(PlayerDamaged.Victim, payload)`, then items 2, 3 and 5;
   - (b) on the kill, `hud.ShowKillEvent(...)`, then the event-feed entries and the HUD layer's message count;
   - (c) on the kill, the bridge calls `NetMulticastBroadcastAvatarDeath` on the dummy's avatar, then the listeners in B6 and the elimination alert;
   - (d) `gameMode.ProcessKillScore(...)` once, then `NumKillsThisRound`;
   - (e) one 3D gameplay sound through `LibAudio.playSound` with the first argument true and then false, recording the playing id. This is for B2 and the ability sounds.
10. **Audibility.** One run with sound on and the owner listening, or an audio capture. No test so far has listened.

## Open questions

- Does the HUD draw a hit marker from HUD+0x67c to +0x6b0, and does it need fields of FNotifyDidDamageInfo that the adapter leaves at their defaults?
- Which Blueprint calls `HitReaction`: the impact cue, or something bound to OnTakeAnyDamage?
- What fires the pawn's `OnPawnDeath` and plays a humanoid death animation (native death-context path, unread)?
- Was the kill count advanced in the native `ProcessKillScore`, and is that code present in the client?
- Which player state (killer's or victim's) carried `NetMulticastBroadcastDeath`, and what context and tags went into it?
- Does `SpectreVisionManagerWorldSubsystem.PlayInstantSound` with `bIsServer` true play locally?
- Who granted `JSGA_EventListenerDelegate` on the server (Blueprint or data asset; not readable)?
