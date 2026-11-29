# An enemy's death on a client, and how to start it locally with the game's own code

File-only notes, 2026-11-28. Nothing was launched, nothing a build loads was changed. Only this file was written.
Scratch scripts (a call index, a vtable reader, an FName-length reader) stayed in the session scratchpad.
This builds on `tools/pending/presentation/enemy-hits.md` (A4, B5, B6) and does not repeat what it settled.

Conventions. Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`; a bare number
is a line of it. Image offsets are RVAs in `runtime/client-image.bin` read with `tools/image-dis.py`. Pointers
stored in the image are absolute with base 0x7ff7831e0000. READ = seen at the named line or offset. MEASURED = in
a named run's log. INFERRED = a conclusion, with its evidence.

How names were identified. Most reflected names are hashed (`^AA...`). The first three characters of a hashed
name hold the original length in their top 17 bits (FIRST-PRINCIPLES.md line 99; checked here: `^AASFi...` = 9 =
"DidDamage"). Native code calls a script or Blueprint event by a static FName whose initializer passes the
name's length before `call 0x396a820` (for example `mov eax, 0x20` at image+0xb9be9c for the global the avatar
death stub uses, and "NetMulticastBroadcastAvatarDeath" is 32 characters). A name is called "identified by
length" below when the length, the parameter size and the owner class leave one candidate in the script or in
`logs/native-symbols.tsv`. That is INFERRED, never READ.

## 0. The answer, most important first

1. **On a client, a body died when the avatar state's replicated death context changed.** The callback is
   image+0x3192d20, reached through the interface the avatar state carries at +0x2a0 (its table, image+0x7676968,
   is written by the avatar constructor at 0x318f074; slot 0x48 holds 0x3192d20). It returns at once when the
   avatar state's Role is 3 (0x3192d78: `cmp byte [avatar+0x114], 3`). Otherwise it reads `bIsDead` (death
   context +0xa0), compares it with a cached copy at avatar+0x2f1, and on a change to dead calls the pawn's
   client death routine **image+0x32d0720**, then broadcasts the avatar delegate at +0x818 with the bool (READ
   0x3192df4 to 0x3192e61). That delegate is `OnDeathContextUpdated(bIsDead)` (INFERRED: the only bool
   broadcast in the routine, and the script's listener at 181420/181440 takes one bool). Avatar states carry
   Role 3 in standalone, so this never runs locally.
2. **The client death routine 0x32d0720 is the visible death.** It reads the death context, picks a death
   montage by hit direction, broadcasts the pawn's `OnPawnDeath`, calls the pawn's Blueprint event `OnDeathBP`,
   plays the montage on the mesh's anim instance and starts the ragdoll when the montage ends (or at once when
   there is no montage). It has no Role, net-mode or authority test (READ, section 1.3). It is also a reflected
   pawn function: thunk image+0x36c3f00 (`^AAYCfRBeJeIaocA1dGGufzG08`, 12 characters, flags 0x80401, no
   parameters) jumps straight to it (0x36c3f15). The flags lack BlueprintCallable, so script cannot see it (the
   same rule was measured for `ClientInformAboutKill`, `logs/feel-hits1-hit-facts.json`); the bridge can call it
   through its `invoke()` helper (tools/LocalRangeBridge.cpp:319) with a parameter size of 0.
3. **The server half is the pawn's Die chain, and it is the original sender of the kill feed.** Die
   (image+0x32cf3e0, pawn table slot 0x808) asks CanDie (slot 0x800, 0x32ceff0), then calls the game mode's
   kill handler image+0x314a130, then the server death routine OnDeath (slot 0x818, 0x32cf520). The kill
   handler calls, in order: `IsAllowedToKill`, `ProcessKillScore`, `ClientInformAboutKill` on the killer's player
   state, **`NetMulticastBroadcastDeath` on the victim's player state**, and `ReceiveKilled` (READ calls at
   0x314a18d, 0x314a491, 0x314a51b, 0x314a5e2, 0x314a67c; names identified by length 15, 16, 21, 26, 13 and by
   their parameter blocks). OnDeath builds the death context, calls `NetMulticastBroadcastAvatarDeath`, the
   player state's `OnPawnDeath`, broadcasts the pawn's `OnPawnDeath`, calls `OnDeathBP` and stores the context
   (section 1.2).
4. **CanDie requires the pawn to have Role 3** (READ 0x32cf06c). `mod/configure-native-local.js` sets only the
   local player's two bodies (and the controller) to Role 2 (lines 8 to 19), so the dummy's pawn is probably
   still Role 3 (INFERRED; not measured). In ver60 the game mode's `IsAllowedToKill`, `ProcessKillScore` and
   `ReceiveKilled` were wrapped and counted 0 at the kill, and the player states' `OnPawnDeath` counted 0
   (MEASURED, `logs/feel-ver60-combat-collect.json`). So nothing called Die at all. No caller of Die's slot
   that the damage path would use was found in the saved image (section 1.5).
5. **Parameter layouts** (READ from the thunks and from the kill handler that fills them, section 3):
   - `NetMulticastBroadcastAvatarDeath` (0x18): float damage @0x00, object @0x08 (killer), object @0x10
     (damage causer).
   - `NetMulticastBroadcastDeath` (0xd8): killer avatar state @0x00, effect-context struct **by value**
     @0x08 (0xa0 bytes, table image+0x74ee9d8), victim avatar state @0xa8, damage causer @0xb0,
     source tags `FGameplayTagContainer` @0xb8 (0x20).
   - HUD `ShowKillEvent` (0x50, stub 0x3620840): source @0x00, target @0x08, causer @0x10,
     `FGameplayEffectContextHandle` @0x18 (0x18), tags @0x30 (0x20).
6. **The range's rules.** `bShouldDestroyAndTearOffPawnsOnDeath = false` (51805) turns off a TearOff and
   SetLifeSpan branch at the end of OnDeath (READ 0x32d050f to 0x32d0536; that the byte at game mode +0x3e0 is
   this property is INFERRED). `bCanRecycleExistingAvatars = true` (51804): the avatar state survives the pawn;
   the new pawn's defaults routine (0x32c0960, pawn slot 0x6d8) writes a fresh, alive death context (READ
   0x32c0adb to 0x32c0af5). The death routines both call `OnDeathBP`, which is what the lifecycle adapter calls
   today to run the dummy's respawn graph.
7. **Smallest stand-in** (section 5): at the dummy's zero-health transition, the bridge calls the pawn's own
   12-character client death function **in place of** the lifecycle adapter's `dummy.OnDeathBP()`. The game's
   own routine then calls `OnDeathBP` once itself, so the respawn is unchanged, and adds the montage, the
   ragdoll and the `OnPawnDeath` broadcast. The stand-in parts are the trigger and a death context that nobody
   filled in. The full version adds the server half through Die, which brings the kill feed and the death
   delegates, but then `OnDeathBP` and `OnPawnDeath` would each run twice on the one local pawn; the probe must
   measure that first.

## 1. The native path, step by step

### 1.1 Where the death context lives (READ)

- Avatar state constructor image+0x318f010: table image+0x76762f0 at +0x0, interface tables at +0x298
  (0x7676a08), +0x2a0 (0x7676968), +0x2a8 (0x7676a28) (0x318f047 to 0x318f089). The state holder is created
  as a default subobject of class getter 0x3547a60 and stored at **avatar+0x6d8** (0x318fa15 to 0x318fa4b);
  holder+0x30 is set to 1 (0x318fb06).
- `IsDead` thunk 0x354e390 (reflected, `IsDead`, parms 1) calls 0x3193a70 and returns byte +0xa0 of the copy.
  0x3193a70 = GetDeathContext: it uses the holder itself when holder+0x32 or holder+0x31 is set (the flags the
  bridge already labels "local" and "authority", tools/LocalDiagnostics.h:239), or when
  [holder+0x78]+0x158 → +0xb9 is set; otherwise the copy at holder+0x38 if it is a holder. It copies the
  context from **[holder+0x380]** (0x3193af8, copier 0x3193b20). The reflected getter with 0x120 bytes of
  parameters (`^AAeBkTgpzUG8svBGFViikzYhP`, 15 characters, thunk 0x354e410) fits `GetDeathContext`
  (INFERRED by length and size).
- Native IsDead = 0x3193cb0 (same read, 0x3193cbe to 0x3193cc8). IsAlive = 0x3193360: health > 0 (health set
  at avatar+0x6f8, value +0x138, stored as `(v ^ 0xc747cb38) + 0x693e6dc9`), avatar+0x838 is a pawn, and not dead.
- SetDeathContext = image+0x31938b0: marks the holder's record [holder+0x388] dirty (+0x98 = 1 and
  [+0x78]+0x2212 = 1), then assigns the context into [holder+0x380] (0x3193920). It broadcasts nothing.
  Callers: OnDeath (0x32d04de) and the pawn defaults routine (0x32c0af5).

`FDeathContext` (0x120 bytes; READ from the copier 0x3193920, the builder in OnDeath and the reader in the
client routine; names of fields are INFERRED):

| offset | what | evidence |
|---|---|---|
| 0x00-0x9f | effect context (same layout and copier 0x248bc90 as the 0xa0 struct of the death multicast) | copied from the context pointer at 0x32cfd23; +0x08 weak instigator read at 0x32d0c6e; +0x70 points at a 0x90-byte hit result (default Time = 1.0) at 0x32d0bc2 |
| 0xa0 | bIsDead | set to 1 at 0x32cfd0d; read by IsDead |
| 0xa8, 0xc8, 0xe8 | three small structs with a table each (0x20 bytes: table + two vectors) | the setter re-stamps their tables before destroying the source (0x31938f3) |
| 0xb0 | the body's location at death | 0x32cfdb5 to 0x32cfe22 (root component +0x1d0) |
| 0xd0 | a second vector | 0x32cff21 |
| 0xf0 | the hit direction; used as the ragdoll impulse direction | built at 0x32d0394; read at 0x32d1771 |
| 0x108 | byte, 1 when no hit result | 0x32d04bf |
| 0x10c | impact point from the hit result (+0x78) | 0x32d0482 |
| 0x118 | cardinal direction 0..7 (enum `ECardinalDirection` follows `DeathContext` in `logs/native-objects.tsv` 6296-6297) | 0x32d03e9 to 0x32d0448 |
| 0x119-0x11d | five flags chosen by tag and movement tests | 0x32cff71, 0x32cfda3, 0x32cffd1, 0x32d00a6, 0x32d00f5 |

### 1.2 The server half (READ unless marked)

**Die, image+0x32cf3e0** (pawn table image+0x768d610, slot 0x808; the table is loaded by the pawn constructor
at 0x32ba8a0 right after its parent constructor, and its slot 0x818 holds OnDeath). Arguments: float damage
(xmm1), effect-context pointer (r8), killer (r9), damage causer (5th), source tags (6th) (INFERRED from use).
- calls CanDie (slot 0x800, 0x32ceff0). CanDie is false when the avatar is already dead (0x3193cb0), the pawn
  is pending kill, **the pawn's Role is not 3 (0x32cf06c)**, the world has no game mode at world+0x130, or
  the game state's match-state name at +0x300 equals one global name (0x32cf0ca to 0x32cf0fd).
- calls the game mode's kill handler 0x314a130(gameMode, killer, victim avatar = pawn+0xc50, causer, context,
  tags) (0x32cf484 to 0x32cf49e), copies a value to pawn+0x130, then calls OnDeath (slot 0x818).

**Game mode kill handler, image+0x314a130** (only caller: Die, 0x32cf49e):
- `IsAllowedToKill(Killer, Victim, DamageCauser)` returning a bool on the game mode (0x314a153 to 0x314a1d0);
  stops when false. The script's version is at 50947.
- `ProcessKillScore(Killer, Victim, KillerItemName, HitBoneName, EffectContextTags)` on the game mode
  (0x314a46a to 0x314a4c9). The item name comes from the causer's virtual 0x6b8 when the causer is an
  equippable (class 0x35c8500); the bone name is the hit result's +0x78; the tags come from the context's
  virtual +0x10. This answers enemy-hits A3's question of who called `ProcessKillScore`: this handler did.
- `ClientInformAboutKill(Victim)` on the killer's player state, when it exists and differs from the victim's
  (0x314a4ea to 0x314a548).
- `NetMulticastBroadcastDeath(Killer, Context, Victim, Causer, Tags)` on **the victim's player state**
  (victim avatar +0x100), only when a context pointer was given (0x314a555 to 0x314a610). This answers
  enemy-hits' open question.
- `ReceiveKilled(Killer, Victim, DamageCauser)` on the game mode (0x314a649 to 0x314a6aa). The range's
  `ShouldPlayerDropInventoryOnDeath` is false (51857), so nothing drops.

**OnDeath, image+0x32cf520** (slot 0x818; no direct caller other than Die):
- broadcasts the pawn delegate at **+0x7e0** with (pawn, instigator, 0x90-byte hit result) (0x32cf6d9 to
  0x32cf75e). This is `OnPawnDeath(PawnBeingKilled, DeathInstigator, DeathHitResult)` (78327) (INFERRED from the
  three parameters; the same delegate is broadcast by the client routine).
- calls the 11-character event with one object parameter on the pawn's player state (pawn+0x2c8, else
  +0xc28) (0x32cf768 to 0x32cf7c2): `OnPawnDeath(Pawn)` of the player state (81042; identified by length).
- calls `NetMulticastBroadcastAvatarDeath(damage, killer, causer)` on the avatar (0x32cf7c7 to 0x32cf7d8,
  through the stub 0x354e970).
- stops abilities and items and clears state (0x32cf7dd to 0x32cfa03; not read in detail).
- calls `OnDeathBP` through the stub 0x36cdc20 (0x32cfa08; the stub's FName global 0x8d339c0 is 9 characters,
  no parameters; of the pawn's two 9-character parameterless events, `OnDeathBP` and `OnRevived`, this is the
  death one: INFERRED).
- stops the mesh's montages (anim instance at mesh+0x7c8, 0x5615f70, 0x32cfc96 to 0x32cfca8) and sets a
  7-character collision profile on the mesh (0x32cfcc7 to 0x32cfcf1; among the profiles listed at 45250-45268
  the 7-character ones are Ragdoll, Trigger and Vehicle: INFERRED Ragdoll).
- builds the death context (section 1.1) and stores it with SetDeathContext (0x32d04c7 to 0x32d04de).
- when the game mode byte +0x3e0 is set: virtual 0x290 and virtual 0x3d0 with the float at pawn+0x904
  (0x32d050f to 0x32d0536), the shape of TearOff and SetLifeSpan (INFERRED). The range turns it off (51805).
- No Role, net-mode or authority test in OnDeath itself (READ: no access to +0x114 and no call to GetNetMode
  0x55e00b0 in 0x32cf520 to 0x32d0720).

Other paths into Die (READ): Suicide (reflected, 7 characters `^AAOFpLcISCdxuaDTGpciviJM6`, BlueprintCallable,
thunk 0x36c4250 → slot 0x7e8 = 0x32cea90) applies a full-health damage effect to itself and then calls slot
0x7f0 (0x32cec20), which calls Die; the script calls `Suicide()` from a kill volume at 65278. A second
reflected pawn function, `^AAQF9Ig5ryf5ZfIXkbdqW+80-` (8 characters, flags 0x4420401 = BlueprintCallable with
an out parameter, 0x10 bytes: float @0, `FGameplayTag` by reference @4), thunk 0x36c4040, makes an effect
context from the pawn's ability system (pawn+0x4f8, virtual 0x588), builds a tag container from the tag and
calls Die with **no killer and no causer** (0x36c4188 to 0x36c41d2). Both reach CanDie's Role test.

### 1.3 The client half (READ unless marked)

**State callback, image+0x3192d20** (avatar interface at +0x2a0, slot 0x48; `this` = avatar+0x2a0):
- if the owner is a player state and avatar+0x460 is set: decrements ps+0x768 and may call 0x31bf3e0 (not read).
- returns when avatar Role (+0x114) is 3 (0x3192d78).
- picks the holder or its copy exactly as GetDeathContext does, reads +0xa0 of [holder+0x380], compares with
  avatar+0x2f1. On dead-from-alive: client death 0x32d0720(pawn = avatar+0x838). On alive-from-dead: 0x32d1cb0
  (the revive routine; not read beyond its first calls). Then broadcasts avatar+0x818 with the bool and stores it
  in avatar+0x2f1.
- Who calls slot 0x48 of that interface is the state replication system (INFERRED; not traced).

**Client death, image+0x32d0720** (callers: the callback 0x3192e35 and the reflected thunk 0x36c3f15):
1. weapon and first-person handling: pawn+0x5c8 virtuals 0x770/0x778, 0x32e67a0, 0x32e73c0; pawn virtuals
   0x7d8/0x7d0 (0x32d0788 to 0x32d0824; not named).
2. walks a list of components at [pawn+0x518]+0x1b8 of class 0x6285920 and stops or detaches each
   (0x32d082a to 0x32d0944; class not identified).
3. reads the death context (same selection, 0x32d0949 to 0x32d09e7) and **picks the death montage**: table
   pawn+0x998 or pawn+0xa58 by flag +0x119, then +0x40 or +0x80 within it by flags +0x11b and +0x11a, indexed
   by the direction +0x118 (0x32ec310); the result is stored at **pawn+0x8f8** (0x32d09b2 to 0x32d0a39).
4. a hit effect through 0x32d31c0 and 0x3426bc0 when the world has the object at 0x308fab0 (0x32d0a43 to
   0x32d0bac; not named).
5. **broadcasts `OnPawnDeath`** (pawn+0x7e0) with (pawn, instigator from context +0x08, hit result from
   context +0x70) (0x32d0bc2 to 0x32d0cfd).
6. **calls `OnDeathBP`** (FName global 0x8d339c0, the same as the stub, no parameters) (0x32d0d02 to 0x32d0d53).
7. capsule or collision changes on pawn+0x320, a possible launch (virtual 0x530), movement stop
   ([pawn+0x438]+0x488 → 0x3280270), 0x32d7dc0, 0x32e2390 (0x32d0da8 to 0x32d0ec5; not named).
8. if a montage was chosen and flag +0x11d is clear and the mesh exists: up to three sweeps for room
   (0x5719860 / 0x5718a10, 0x32d1080 to 0x32d14ca), then **plays the montage** on the anim instance at
   mesh+0x7c8 with 0x5615b10 (montage, rate, return type 1, start 0, stop-all false: the shape of
   `Montage_Play`, INFERRED) (0x32d14d8 to 0x32d153a); mesh is pawn+0x420 or +0x428 by virtual 0x7d8.
   Then sets a collision profile on pawn+0x428 (virtual 0x690, 0x32d153f to 0x32d1566), binds the ragdoll
   start 0x32d2690 (0x32d1574) and sets a timer on pawn+0x980 for the montage's length plus a random share of
   pawn+0x900 (0x32d0f91 to 0x32d0fd7, 0x32d15d4 to 0x32d1678).
9. otherwise, or when the length is not positive: **starts the ragdoll at once**, impulse = context +0xf0
   times a scale (0x32d1750 to 0x32d17c5).
10. only for the local player's own or viewed pawn (0x32c0cd0, 0x32c0d60): camera and spectator handoff
    (0x32d17ca to 0x32d1a04). Not relevant to the dummy (INFERRED).
- No Role, net-mode or authority test in 0x32d0720 to 0x32d1a84 (READ: no +0x114 access, no GetNetMode call).

**Ragdoll start, image+0x32d2690** (INFERRED name): clears the timer pawn+0x980, sets the mesh's collision
profile to the same 7-character name (0x32d2799 to 0x32d287f), sets a 12-character profile on a body
(mesh+0x480, 0x32d2885 to 0x32d2961; PhysicsActor and Destructible are the 12-character profiles at 45257-45258),
skips the rest when the pawn is pending kill or the mesh has no physics asset (0x32d29a8 to 0x32d2a41), then
switches the mesh to simulated physics (0x5c36670, virtual 0x5f8, mesh+0x9ea |= 0x20) and applies impulses
(0x5618b20) (0x32d2a47 to 0x32d2bf2).

### 1.4 Hiding the mesh, dissolve, TeleportIn and TeleportOut

- No mesh-hide or dissolve call was found in either death routine (READ for the calls listed; several
  virtuals are unnamed, so a hide inside one of them is not excluded).
- `TeleportIn` and `TeleportOut(Duration, LinearColor)` are declared by the script class `JS_SpectrePawnFT`
  as `BlueprintImplementableEvent, BlueprintCallable` (78573-78584) with empty bodies (78359-78362). They are not
  in `logs/native-symbols.tsv`, and native code has no generated stub for a function the script declares, so
  any caller is a Blueprint (INFERRED). Nothing in the script calls them (enemy-hits). The dummy's `OnDeathBP`
  graph is a candidate; only a ProcessEvent watch can tell.
- `HandlePawnDeathServer` (78330) disabled the aim-assist sphere on death; only the client binding of
  `HandlePawnDeath` is left in `ReceiveBeginPlay` (78224-78228), so the server binding was removed from the
  shipped script (INFERRED; it matters only for aim assist).

### 1.5 What is not in the saved image

- No caller of Die (slot 0x808) on the damage path was found. The slot-0x808 calls in pawn code are Suicide's
  continuation (0x32ced12), slot 0x578 (0x32ce9a0, self-kill with current health; 0x32cea2c) and the 8-character
  reflected function (0x36c41d2). The server's "health reached zero" step is either in code the client places
  outside its image at start-up (FIRST-PRINCIPLES.md line 167) or was not shipped (INFERRED).
- `OnRep_LastTakeHitInfo` (reflected, thunk 0x36c3990) jumps through the run-time table (+0x3d60), so its body
  cannot be read here. By its name it is the usual per-hit replication; it is a lead for enemy-hits B3 (hit
  reaction), not for death (INFERRED).

## 2. Which call starts it locally, and who can make it

| step | call | script? | bridge? |
|---|---|---|---|
| client half (montage, ragdoll, OnPawnDeath, OnDeathBP) | pawn UFunction `^AAYCfRBeJeIaocA1dGGufzG08`, thunk 0x36c3f00 → 0x32d0720, 0 bytes | no (flags 0x80401, no BlueprintCallable) | yes, `invoke(pawn, fn, nullptr, 0)` |
| its normal trigger | SetDeathContext 0x31938b0 (a write to [holder+0x380]) plus the callback 0x3192d20 | no | not without changing the avatar's Role (the callback returns on Role 3); not recommended |
| server half (kill feed, kill score, OnAvatarDeath, death context) | Die 0x32cf3e0 (pawn slot 0x808) with damage, effect-context pointer, killer avatar, causer, tags | no | yes, as a native call; arguments must be real objects |
| server half, script entry | pawn UFunction `^AAQF9Ig5ryf5ZfIXkbdqW+80-` (float, FGameplayTag&) | yes in principle (BlueprintCallable; the script already reaches hashed names as keys, mod/configure-native-local.js:22) | yes |
| death delegates only | `NetMulticastBroadcastAvatarDeath` on the victim avatar, 0x18 bytes | no (MEASURED "undefined", hits1) | yes |
| kill feed only | `NetMulticastBroadcastDeath` on the victim's player state, 0xd8 bytes | no (MEASURED "undefined", hits1) | yes, but the 0xa0 context must be built |
| kill feed only, script | `ScriptHUD.ShowKillEvent(...)` | yes (a method of the script's own class, 101237; INFERRED, not measured) | not needed |

There is no OnRep for the death: the trigger is a state write plus the state system's callback, not a
property with an OnRep function.

The script entry calls Die with no killer and no causer, so the kill handler would call `IsAllowedToKill`,
`ProcessKillScore` and `ReceiveKilled` with a null killer, skip `ClientInformAboutKill`, and send the kill feed
with a null source; `ScriptHUD.ShowKillEvent` then adds no feed message (it needs both player states, 101243).
It is useful only to test the victim side.

## 3. Parameter layouts

**`NetMulticastBroadcastAvatarDeath`** (avatar state, 0x18, thunk 0x3549b30, body slot 0x668 = 0x3194dd0):
reads a float (0x3b80a90), an object (0x3b6bb00), an object, then calls slot 0x668 with (float, obj, obj)
(0x3549ce0 to 0x3549d08). The native stub 0x354e970 lays them out at +0x00, +0x08, +0x10 (0x354e992 to
0x354e9a2). Typed: damage (float), killer and damage causer (object pointers; classes not fixed by the code:
OnDeath passes its 4th and 5th arguments). Script receives them as `OnAvatarDeath(handle, Damage, Killer,
DamageCauser)` (enemy-hits B6). A second caller, thunk 0x3549480 (`^AAmCv+O7zICfEVLJNFRXeIGv1`, 19 characters,
protected, one 8-byte parameter), calls the stub with the current health and two nulls when the avatar has
authority and is alive (0x3549535 to 0x3549576); its name and purpose are unknown.

**`NetMulticastBroadcastDeath`** (player state, 0xd8, thunk 0x36dc100, body slot 0x808 = 0x31bec60):

| offset | size | read by | type and meaning | how known |
|---|---|---|---|---|
| 0x00 | 8 | 0x3b6bb00 | killer avatar state | the kill handler passes the killer (0x314a567); the body compares its +0x838 with the local controller's pawn (0x31bed4d) |
| 0x08 | 0xa0 | 0x3badb80 (struct) | effect context by value, table image+0x74ee9d8 | the kill handler copies the context with 0x248bc90 (0x314a595) |
| 0xa8 | 8 | 0x3b6bb00 | victim avatar state | kill handler 0x314a5b6 |
| 0xb0 | 8 | 0x3b6bb00 | damage causer | kill handler 0x314a5af |
| 0xb8 | 0x20 | 0x3badb80 | source tags `FGameplayTagContainer` | copied with 0x5481830 (0x314a5bd); two arrays freed at 0x36dc47b to 0x36dc493 |

The 0xa0 struct's defaults, from the thunk (0x36dc1ac to 0x36dc22d, constants at image+0x7d79150 and
+0x7d7b5a0): +0x08, +0x10, +0x18, +0x20 weak pointers (-1, 0); +0x28 int 1; +0x2c and +0x34 weak pointers;
+0x40, +0x50, +0x60 arrays; +0x70 a shared pointer (+0x78 its counter); +0x80 qword; +0x88 int; +0x8c a zero
vector; +0x98 flag byte (bits 0 and 1 cleared, bit 2 set). That matches an `FGameplayEffectContext` (instigator,
causer, ability, level 1, source object, ability system, actors, hit result, world origin) with two extra
arrays (INFERRED; the extras are unnamed). The HUD step duplicates it (virtual 0xc0) and wraps it in a
handle (table image+0x74dcc48) (0x32a20ba to 0x32a20f2).

What the body does with them (READ 0x31bec60 to 0x31beea7): for each local Spectre player controller,
0x32a2030(controller, killer, victim, &context, causer, &tags) → HUD stub 0x3620840 with (killer, victim,
causer, handle, tags); broadcast controller+0x720 with the victim; and on the killer's own controller, the
18-character event `BP_InformAboutKill(Killer, Victim, DamageCauser, bHeadshot)` on **this** (victim's) player
state, the causer coming from the context's virtual +0x58 and bHeadshot from a tag test on the context's tags.
So the multicast also plays the kill sounds: the v59 adapter's own `BP_InformAboutKill` call would double them
if the multicast ran.

**HUD `ShowKillEvent`** (stub 0x3620840, FName length 13; params 0x50): source @0x00, target @0x08, causer
@0x10, handle @0x18 (table, data pointer, counter; copied from the caller's handle at 0x362087c to 0x36208a6),
tags @0x30 (copied with 0x5481830) (0x3620855 to 0x36208ee). It is a ProcessEvent of the function object
`ShowKillEvent` on `SpectreHUD` (`logs/native-objects.tsv` 17328, outer 1508), overridden by the script class
`ScriptHUD` (`logs/native-objects.tsv` 28681; 101237, decorator 101628-101633 with types Object, Object, Object,
`FGameplayEffectContextHandle`, `FGameplayTagContainer`). The rest of 0x32a2030 after the HUD call
(0x32a213b to 0x32a3337) builds text; not read.

What `ScriptHUD.ShowKillEvent` needs (READ 101237-101270, 91556-91590): both avatar states with player states;
the source avatar's `GetKillCeremonyDataFor(tags)`; `victimPlayerState.NumAvatarStatesAlive()`;
`killerPlayerState.NumKillsThisRound` (stays 0, MEASURED ver60); the HUD's `getInGameMenuContainer().HudLayer`.
The obituary reads the context's owned tags through `LibAbilitySystem.EffectContextGetOwnedGameplayTags`
(91558) and the source tags, looking for a `Weapon` or `Item.Weapon` tag for the verb icon. An empty handle
leaves only the source tags.

## 4. The range's rules about a dead dummy

- `bShouldDestroyAndTearOffPawnsOnDeath = false` (51805); MEASURED `tearOffOnDeath: false` in
  `logs/feel-ver60-combat-collect.json`. OnDeath's TearOff and SetLifeSpan branch is then skipped.
- `bCanRecycleExistingAvatars = true` (51804); MEASURED `recycleAvatars: true` (same log). The dummy's avatar
  state outlives its pawn; the lifecycle adapter's comment says the same (mod/restore-local-dummy-lifecycle.js
  lines 26-28). The new pawn's defaults routine 0x32c0960 writes an alive death context.
- `ShouldPlayerDropInventoryOnDeath` returns false (51857); `K2_OnResetPlayer` renames reset bots (51887-51893);
  `EnableDemigod` tags the players' avatars with unlimited health and armour (51860-51870); MEASURED for the
  dummy: `unlimitedHealth: false`, `ownUnlimitedHealth: true`.
- The dummy's Blueprint events the script or measurements name: `OnDeathBP` (pawn, flags 0x8080800, no
  parameters), `OnRevived` (0x8020800), the spawner's `bAllowBotDeath` (read by the adapter), and the pawn's
  `HitReaction`, `StartHitReactionTimeline`, `OnTakePointDamageEvent` (MEASURED as functions, hits1).
- The conflict to avoid: both native death routines call `OnDeathBP`, and the lifecycle adapter calls it too.
  Any local death must take the adapter's call's place, not add to it. Running both halves would call it twice
  on the one pawn (on a network, once on the server's pawn and once on each client's copy).

## 5. The smallest stand-in, and what a probe must record first

**Stand-in, stage 1 (client half only).** In the lifecycle adapter's death transition, instead of
`dummy.OnDeathBP()`, ask the bridge to call the dummy pawn's `^AAYCfRBeJeIaocA1dGGufzG08` once (ProcessEvent,
0 bytes). Proposed change for `mod/restore-local-dummy-lifecycle.js` (a loaded file; not edited): replace the
line `dummy.OnDeathBP();state.deaths++;return 'Original range death graph';` with a request to the bridge that
returns whether the call ran, falling back to `dummy.OnDeathBP()` only when the bridge says it did not.
- The game's own: the whole client death routine, the montage tables and assets, the ragdoll, the
  `OnPawnDeath` broadcast and its script listeners (indicator, abilities), and the `OnDeathBP` call (so the
  respawn graph runs exactly as today).
- Stand-ins: the moment (the zero-health transition the adapter already detects, in place of a replicated
  context change), and the death context, which nobody writes in standalone: direction 0, no hit result, no
  instigator, flags clear. The montage is then the direction-0 entry and the ragdoll impulse is zero.
  `OnDeathContextUpdated` and the avatar's `IsDead()` stay as today.

**Stage 2 (server half).** The bridge calls Die (0x32cf3e0) on the dummy pawn with the damage, the killing
execution's effect context, the shooter's avatar, the weapon and the execution's source tags. This is the game's
own kill handler: `IsAllowedToKill`, `ProcessKillScore` (may advance `NumKillsThisRound`), `ClientInformAboutKill`,
`NetMulticastBroadcastDeath` (kill feed, `BP_InformAboutKill`), `ReceiveKilled`, then OnDeath (avatar death
multicast, both `OnPawnDeath`s, `OnDeathBP`, the real death context). With it, stage 1 reads a real context.
Before combining: drop the v59 adapter's own `BP_InformAboutKill` call (the multicast makes it), and measure
whether a second `OnDeathBP` (from the client routine) double-spawns the dummy. The stand-ins are only the
caller of Die and the moment.

**Record first** (one run, no experiment yet), for the dummy, before the kill and at +0, +100, +500, +1400 ms:
1. Roles: dummy pawn +0x114, its avatar state +0x114, the dummy's player state +0x114. CanDie needs pawn 3.
2. Avatar state: +0x838 (== pawn?), +0x2f1, +0x460; holder at +0x6d8: bytes +0x30, +0x31, +0x32, pointer
   +0x38 and its class; [holder+0x380]: byte +0xa0, bytes +0x118 to +0x11d, vectors +0xb0 and +0xf0; record
   [holder+0x388]+0x98. Binding count of avatar+0x818.
3. Pawn: +0x8f8 (montage chosen), +0x980 (timer), floats +0x900, +0x904, +0x908; the 0x40-byte entries at
   +0x998, +0x9d8, +0xa18, +0xa58, +0xa98, +0xad8 (montage tables); meshes +0x420 and +0x428 with the anim
   instance at +0x7c8 (active montage, position), collision profile name, simulating physics; binding count of
   +0x7e0.
4. Function objects, from the object walk: on SpectrePlayerPawn `^AAYCfRBeJeIaocA1dGGufzG08` (size at +0xec
   must be 0; decoded entry must be image+0x36c3f00), `^AAQF9Ig5ryf5ZfIXkbdqW+80-` (0x10; 0x36c4040), `OnDeathBP`,
   `OnRevived`; on SpectreAvatarState `NetMulticastBroadcastAvatarDeath` (0x18); on SpectrePlayerState
   `NetMulticastBroadcastDeath` (0xd8); their parameter properties (offset, size, class).
5. The game mode: its byte +0x3e0 next to the reflected offset of `bShouldDestroyAndTearOffPawnsOnDeath`;
   world+0x130 class; game state +0x300 (match-state name).
6. A ProcessEvent watch with callers for `OnDeathBP`, `OnRevived`, `TeleportIn`, `TeleportOut`,
   `BP_InformAboutKill`, `ShowKillEvent`, `AddToEventFeed`, and the player state's `OnPawnDeath`.
7. `typeof hud.ShowKillEvent` on the local controller's HUD, and the HUD's class.
8. The time from the zero-health transition to the pawn's destruction (ver60 measured about 1.5 s), to compare
   with the montage's play length.

Then one arm per run: (a) stage 1 alone; (b) stage 2 alone, recording CanDie's result, the four game-mode event
counts, `NumKillsThisRound`, the event feed, `OnAvatarDeath`, and the `OnDeathBP` count; (c) both.

## 6. Open questions

- Who called Die on the server when health reached zero? Not in the saved image's readable code.
- Is the dummy pawn Role 3 in the range? INFERRED from configure-native-local.js only.
- Does a second `OnDeathBP` on the dummy start a second respawn?
- Is the death montage longer than the 1.5 s before the dummy is replaced, so that the ragdoll is never seen?
- The real names of the 12-character client-death function and the 8-character kill function.
- What the native part of `SpectreHUD.ShowKillEvent` (the script's `super` call) does, and what the rest of
  0x32a2030 builds.
- Which Blueprint calls `TeleportIn` and `TeleportOut`, if any.
- The meaning of the five death-context flags +0x119 to +0x11d.

## Verification

A second reader checked this file offline on 2026-11-28. Nothing was launched and nothing else was edited. I
re-read the six claims the proposal depends on with `tools/image-dis.py`, a direct-call scan of the image
(E8 rel32 across the text section, scratch only), and bounded reads of the bundle and the two adapters. The
standalone roles assumed: local pawns and controller Role 2, avatar and player states Role 3, net mode 0.

**V1. Thunk 0x36c3f00 runs 0x32d0720; flags 0x80401; no parameters; not script-callable; the bridge can call it
with size 0. CONFIRMED.**
- READ 0x36c3f00 to 0x36c3f15: `mov rax,[rdx+0x20]` / `setne` / `add` / `mov [rdx+0x20],r8` (that is P_FINISH,
  stepping past the end-of-parameters byte), then `jmp 0x32d0720` with rcx still the object.
- READ `logs/native-symbols.tsv` line 3386: `SpectrePlayerPawn ^AAYCfRBeJeIaocA1dGGufzG08 80401 0 36c3f00`.
- 0x80401 decodes as Final, Native and Protected under the stock UE4.27 flag values. It has no Net bits, so a
  ProcessEvent runs it locally and does not route it as an RPC. It has no BlueprintCallable bit (0x04000000).
- READ: the bridge's `invoke()` (tools/LocalRangeBridge.cpp:319-329) checks the u16 at function+0xec against the
  expected size, then calls ProcessEvent at image+0x3bbb2b0.
- The direct-call scan finds one `call 0x32d0720`, at 0x3192e35 (the state callback). That matches the notes.
- Another reading, which does not change stage 1: every OnRep function in the tsv carries exactly 0x80401
  (`OnRep_AvatarState`, `OnRep_LastTakeHitInfo` and others). A 12-character name such as `OnRep_IsDead` would fit.
  The flag pattern is also used by non-OnRep protected handlers (`OnViewTargetChanged`), so this is not decided.
  If it is an OnRep function, the sentence in section 2, "There is no OnRep for the death", is not established.
  There may be a replicated pawn property whose OnRep is this function. Calling the function directly is
  unaffected.

**V2. 0x32d0720 has no Role, net-mode or authority test, and it plays the montage, starts the ragdoll and
broadcasts OnPawnDeath. CONFIRMED, with crash preconditions that the notes do not list.**
- READ: in the 0x1052-line listing 0x32d0720 to 0x32d1a83 (the `ret` is at 0x32d1a83), there is no access to
  +0x114 and no call to 0x55e00b0. The montage result is stored at pawn+0x8f8 (0x32d0a39), the OnPawnDeath
  broadcast is `lea rcx,[rdi+0x7e0]` then `call 0x1ab5470` (0x32d0c77 / 0x32d0cfd), the montage play is
  `call 0x5615b10` at 0x32d153a, and the immediate ragdoll is `call 0x32d2690` at 0x32d17c5.
- The routine never tests bIsDead itself. It runs in full whatever context it finds. If no holder is found, it
  default-constructs one (0x32d09a6 → 0x319ef20). A missing hit result is handled: when context +0x70 is null it
  fills a zeroed hit result with Time 1.0 (0x32d0bcd to 0x32d0c60). So the "empty context" stand-in does not
  crash on the hit result.
- **Not in the notes: there are unchecked dereferences.**
  - r13 = [pawn+0xc50] (0x32d077e) is used as `mov rax,[r13+0x6d8]` at 0x32d0949 with no null test.
  - The holder in rax is then read at +0x32 (0x32d0950), again with no null test.
  - [pawn+0x518] is dereferenced through `add rcx,0x1b8; call 0x30dfe90` at 0x32d082a to 0x32d0849.
  - The avatar pointer at pawn+0xc50, the holder at avatar+0x6d8 and pawn+0x518 must therefore all be non-null
    at the moment of the call. The probe should record all three. A null value means an access violation inside
    the game's code, not a clean failure. The bridge's `__try` around ProcessEvent may catch it, but it would
    leave the routine half-run.
  - The adapter's guard `dummy.AvatarState` is truthy (mod/restore-local-dummy-lifecycle.js:15). That pawn+0xc50
    holds the same object is INFERRED (Die passes pawn+0xc50 as the victim avatar at 0x32cf484), not measured.
- The first call, 0x32c6380 (0x32d0788), contains three calls to stub 0x36cdd00 (0x32c646d, 0x32c648f, 0x32c6540).
  That stub's FName global is 0x8d33a40. Its initializer passes length 0x12 = 18 at 0xd3483c, which fits
  `OnUpdatePawnMeshes` (INFERRED by length). So the client death also refreshes the pawn's meshes through a
  Blueprint event. This is harmless, but the ProcessEvent watch should include it.
- The camera and spectator branch (0x32d17ca onward) is gated by 0x32c0cd0. That routine compares a looked-up
  controller's virtual 0x6d8 result with this pawn (0x32c0d41 to 0x32c0d4a), and the second gate is 0x32c0d60.
  For the dummy, both are expected to be false (INFERRED, as the notes say).

**V3. The client routine calls the 9-character parameterless event once, and that event is OnDeathBP. The call
is CONFIRMED; the identity is INFERRED and the notes label it correctly.**
- READ 0x32d0d02: `movsd xmm0,[rip+0x5a62cb6]` resolves to 0x32d0d0a + 0x5a62cb6 = 0x8d339c0. Then
  FindFunction 0x3bbb060 (0x32d0d22) and ProcessEvent 0x55d1710 with null parameters (0x32d0d38, 0x32d0d53).
- The stub 0x36cdc20 uses the same global (0x36cdc2e + 0x5665d92 = 0x8d339c0), and its only direct caller is
  OnDeath (0x32cfa0b).
- READ: the initializer at 0xd33f3c passes `mov eax,9`.
- Pawn events in the tsv: `OnDeathBP` (8080800, 0 bytes, line 3363) and `OnRevived` (8020800, 0 bytes, line
  3398). The revive routine 0x32d1cb0 (0x32d1cb0 to 0x32d25ac) makes no FindFunction/ProcessEvent call of its
  own, so it could not be used to tell the two apart.
- That the server death routine calls this event, and the revive routine does not, supports OnDeathBP. Still
  INFERRED.
- **Consequence for "the respawn is unchanged":** this holds only if the 9-character event is OnDeathBP. If it
  were OnRevived, stage 1 would lose the respawn. The probe's ProcessEvent watch (section 5 item 6) settles this
  on the first run. Keep the adapter's fallback.

**V4. State callback 0x3192d20 returns on avatar Role 3, so it never runs locally. CONFIRMED; the branch is
read the right way round.**
- READ: the constructor stores table 0x7676968 at avatar+0x2a0 (0x318f074 lea → 0x318f07b + 0x44e78ed =
  0x7676968; stored at 0x318f07b). The qword at 0x76769b0 (slot 0x48) = image+0x3192d20.
- With rbx = avatar+0x2a0:
  - `cmp byte [rbx-0x18c],3` (avatar+0x114) followed by `je 0x3192e6a` (epilogue) at 0x3192d78 to 0x3192d7f:
    Role 3 skips everything.
  - The holder is [rbx+0x438] = avatar+0x6d8.
  - The cache is [rbx+0x51] = avatar+0x2f1 (0x3192e07, store 0x3192e61).
  - The pawn is [rbx+0x598] = avatar+0x838, gated by 0x3091900 (0x3192e1c).
  - On dead-from-alive it calls 0x32d0720 (0x3192e35); on alive-from-dead it calls 0x32d1cb0 (0x3192e43).
  - The delegate is [rbx+0x578] = avatar+0x818 (0x3192e4b to 0x3192e5c). It is broadcast on every change, even
    when the pawn test fails.
- Avatar states are Role 3 in standalone (the brief's fact), so the callback exits. This supports the decision
  to call the pawn function directly rather than write the context.

**V5. Die requires pawn Role 3 through CanDie; Die → kill handler → OnDeath. CONFIRMED, with two details the
notes leave out.**
- READ: the qwords at 0x768de10 / 0x768de18 / 0x768de28 (table 0x768d610 slots 0x800 / 0x808 / 0x818) are
  0x32ceff0 / 0x32cf3e0 / 0x32cf520.
- READ: the pawn constructor at 0x32ba8a0 loads 0x768d610 and stores it to [rdi] at 0x32ba8fb.
- CanDie (0x32ceff0 to 0x32cf10e) returns false (0x32cf107) in each of these cases:
  - pawn+0xc50 is null (0x32cf003);
  - the avatar is dead (0x3193cb0, 0x32cf010);
  - the object-flags bit 29 check passes (0x32cf064; pending kill);
  - `cmp byte [pawn+0x114],3 / jne false` (0x32cf06c to 0x32cf073);
  - world+0x130 is null (0x32cf085);
  - the match-state compare (0x32cf0ca to 0x32cf0fd) matches.
- A missing game state (0x32cf0a5 / 0x32cf0bb / 0x32cf0c8 jump to 0x32cf0ff) makes CanDie true, not false. So
  "a game mode exists" is correct, but the game-state test only refuses on a matching name.
- In Die, the kill handler runs only when world+0x130 passes the class test against 0x3666fb0 (0x32cf461 to
  0x32cf482). OnDeath (slot 0x818, 0x32cf4eb) runs after a true CanDie whether or not the kill handler ran.
- Scan: Die has no direct `call` anywhere (it is reached only through slot 0x808). The kill handler 0x314a130
  has one direct caller, 0x32cf49e. Both match the notes.
- The dummy pawn's Role is still unmeasured. The adapter file and mod/configure-native-local.js:8-19 set Role 2
  only on the controller and on `pc.PlayerState.getAvatarPawns()`, as the notes say (INFERRED, correctly
  labelled).

**V6. Kill handler order and the NetMulticastBroadcastDeath block layout. CONFIRMED.**
- The five addresses the notes cite (0x314a18d, 0x314a491, 0x314a51b, 0x314a5e2, 0x314a67c) are the
  FindFunction calls (0x3bbb060). The matching ProcessEvents are at 0x314a1c6, 0x314a4c9, 0x314a548, 0x314a610
  and 0x314a6aa, in that order.
- After `IsAllowedToKill`, `je 0x314a6e5` at 0x314a1d0 stops the handler.
- `ClientInformAboutKill` is skipped when r14 (the killer's player state) is null or equals r13 (0x314a4ea to
  0x314a4f2).
- The death multicast is skipped when r15 (the context pointer) is null (0x314a555 to 0x314a558).
- Block layout at rbp-0x10:
  - +0x00 = [rbp+0x128], which is the rdx home slot (the killer; Die passes its r9);
  - +0x08 = the 0xa0 context (0x248b7d0 constructs it, 0x248bc90 copies from r15);
  - +0xa8 = r12;
  - +0xb0 = [rbp+0x138], which is the r9 home slot (the causer);
  - +0xb8 = the tags (0x5481830).
- The multicast is sent on r13, the victim's player state (0x314a5d5 / 0x314a606).
- READ 0x3549b30: the avatar multicast's thunk reads a float (0x3b80a90), then two objects (0x3b6bb00 twice), and
  calls virtual 0x668 (0x3549d08). The table qword at 0x76762f0+0x668 = 0x3194dd0. The stub stores them at
  +0x30/+0x38/+0x40 of its frame, which is parameter offsets 0, 8 and 0x10 (0x354e992 to 0x354e9a2).
- tsv lines 1817 and 2522: both multicasts carry flags 0x24cc0, which includes NetMulticast. In standalone,
  ProcessEvent of a multicast runs locally (stock UE4.27 behaviour, not checked in this image).

**Overall.** No READ claim the proposal rests on was refuted, and the branch directions are as stated. Stage 1
stands, with three amendments:
1. Before calling the function, the bridge must verify that pawn+0xc50, [pawn+0xc50]+0x6d8 and pawn+0x518 are
   non-null, and that the pawn IsA SpectrePlayerPawn. The routine does not check them.
2. The identity of the 9-character event (OnDeathBP or OnRevived) is the single inference the "respawn
   unchanged" promise hangs on. Measure it before removing the adapter's direct OnDeathBP call.
3. Add `OnUpdatePawnMeshes` (the 18-character event the routine fires first, INFERRED by length) to the watch.
   Treat the 12-character name as possibly an OnRep function, which reopens "no OnRep for the death".

One more point the stage-1 plan should note: the adapter runs inside the Health attribute-change callback
(mod/restore-local-dummy-lifecycle.js:27-30). The native routine changes collision and starts physics from
that point, which is more than the current OnDeathBP call does. That this is safe there is not established.
