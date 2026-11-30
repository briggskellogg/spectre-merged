# Why the dummy is a statue, and where its flinch lives

File-only notes, 2026-11-29. Nothing was launched. Only this file was written in the project. The scratch scripts are in
the session scratchpad `death-kill/`: `disp.py` finds instructions by displacement, `ptr.py` finds stored pointers
(saved-image base 0x7ff7831e0000, fixed by the pawn-tick slot at image+0x768daa0) and direct calls, `lens.py` decodes
hashed-name lengths, and `ubnames.py` scans Blueprint bytecode.

Labels:
- READ: seen at the named image offset or file line.
- MEASURED: a number in the named log.
- INFERRED: a conclusion; its basis is given.

This builds on `ragdoll.md` (with its second reading) and does not repeat it.

## 0. Answer first

1. **The mesh class has two ways to animate, chosen by who owns the actor.** The dummy's mesh is a
   `USpectreSkeletalMeshComponent` (MEASURED, `logs/fidelity-inventory-v38b.txt:4`). Its own tick, 0x30d39f0 (READ,
   section 2), takes the server path when the owner has Role 3 or more and its net mode is not 3 (client). On that
   path the ordinary engine tick runs only when something has stored a time step in mesh+0x1028. The only writer found
   is 0x30d3810, and it skips owners of Role 3. Otherwise the mesh is animated by a fixed-tick interface function,
   0x30d3d50, which ticks the animation only while 0x30d4120 returns false.
   - mesh+0x100a = 1 makes 0x30d4120 true.
   - The death routine's `0x32e2390(pawn, false)` writes exactly that byte: mesh+0x100a = 1.
   - In this standalone game the dummy is Role 3 with net mode 0, so it takes the server path.
   - The player's two bodies are set to Role 2 by `mod/configure-native-local.js:16-19` (READ), so they take the
     client path, which ticks every frame.
   - **INFERRED: the dummy is animated as the server's copy, and the death routine was written for a client copy.**
     On a client, mesh+0x100a = 1 means "use the full engine evaluation" (section 1). On the server path it switches
     the animation off. That matches the measurement: the montage clock runs, the bones stay still, and physics is
     the only thing that moves them.
2. **The living dummy's stillness is not decided.** Two readings fit the files, and a probe must separate them
   (section 5):
   - (a) The idle is simply a still pose. The fresh dummy's weapon-draw montage blends out to exactly the statue pose
     (head -3.2, -2.9, 68.1; MEASURED below).
   - (b) The pawn tick's second path. It sets mesh+0x100a = 1 once the 1.0 s timer at pawn+0x4f4 runs out (the pawn
     constructor sets it to 1.0, READ 0x32baab1) and the vision query says nobody sees the dummy. That would also
     explain "only a fresh dummy animates".
3. **The flinch exists in the client, in Blueprint.**
   - The chain (READ, Blueprint bytecode in `logs/dummy-blueprint-v42d.txt`, section 3): `BP_Spectre_Pawn_FT_C` binds
     its `OnTakePointDamageEvent` to the actor's point-damage delegate. That event calls
     `HitReaction(BoneName, ShotFromDirection, HitLocation)` and then `StartHitReactionTimeline()`.
   - The Blueprint's `HitReaction` sets a bool on the pawn, computes a value from the direction and the origin, and
     calls one of its own functions with it. That function is INFERRED to be `PlayFlinchMontage`, a 1,455-byte function
     that picks from four arrays by a 2D direction.
   - `HandleFlinchEvent` calls `HitReaction(None, 0, 0)`.
   - `OnTakeAnyDamage`, the only delegate the v4 candidates broadcast, reaches only `CustomEvent_0` →
     `StartHitReactionTimeline`. That is a cooldown gate that stamps a time, and it plays nothing (READ). This is why
     hits1 term 5 failed.
   - Who raised point damage, or `HandleFlinchEvent`, on the original client is not in the files.
4. **Smallest recoveries.** None can be named before one probe run.
   - Statue first: until the pose updates, neither a flinch nor the death montage can be seen.
   - Section 4 gives the options for each. Section 5 lists what to read.

## 1. image+0x32e2390 and the bytes it writes (READ unless marked)

The body (0x32e2390 to 0x32e2436):
- mesh = pawn+0x428. If there is no mesh, it returns.
- If the pawn's Role (+0x114) is 3:
  - pawn+0x4f0 = arg;
  - if, in addition, the mesh owner's Role is 3 and the anim instance (mesh+0x7c8) IsA the class from 0x355f670, it
    sets instance+0x600 = !arg.
- Always: mesh+0x100a = !arg.

So the byte reads "arg false = dead, or reduced"; the pawn tick passes `!IsDead` on path 1.

Names and classes:
- **mesh+0x100a is a field of USpectreSkeletalMeshComponent itself.**
  - The constructor 0x3754d70 calls 0x5791b80 first (INFERRED: the parent constructor). It stores six table pointers
    (+0, +0x30, +0x228, +0x4f8, +0x798, +0x1000) and zeroes +0x1008 (a word: bytes 1008 and 1009), +0x100a, +0x1010,
    +0x1018, +0x1020 and +0x1028 (0x3754da2 to 0x3754f0e).
  - Its main table is image+0x76600c8. The interface table at +0x1000 is image+0x7660028.
  - `logs/range-properties.tsv` has no row for this class. Its rows are only for Actor, Pawn, PlayerController,
    PrimitiveComponent, SceneComponent, SpectrePlayerController and SpectrePlayerPawn, plus four functions. So **the
    reflected name of +0x100a cannot be given from the dumps.** A probe must list the class's properties with offsets
    (section 5).
- **pawn+0x4f0** is reflected: `^AAoEXWwBcueLVmGTOzcmaBHTm`, one byte, a 20-character name (decoded length,
  `lens.py`). The pawn constructor 0x32ba860 sets it to 1 (0x32baaaa).
- **pawn+0x4f4** is not reflected: no row at 0x4f4, and the row after 0x4f0 is AbilitySystemComponent at 0x4f8.
  - It is a float, 1.0 at construction (0x32baab1).
  - 0x32a6830 sets it from [x+0x214], or to 0 (0x32a68c3, 0x32a68d9).
  - The pawn tick counts it down (0x32dedb6).
- **anim instance+0x600**: the class getter 0x355f670 passes 0x1e (30), the name length (the method of
  `presentation2/death-presentation.md` line 15). The 30-character classes in /Script/Spectre include
  `SpectreCharacterAnimInstance3P` and `...1P` (`logs/range-objects.tsv`). The measured instance is
  `ABP_SpectreCharacter_3P_C`, so it is INFERRED to be the 3P class. Its properties are not in the dumps either.
- **[mesh+0x1010]** is a state holder, with the same shape as the avatar's death-context holder: bytes +0x31 and
  +0x32, [+0x78]+0x158 → +0xb9, [+0x38] IsA 0x374ba40, byte +0x138, and a pointer to a byte at +0x140
  (0x30d4163 to 0x30d4228, 0x30d3829 to 0x30d38eb).

The six callers of 0x32e2390:
- 0x32c0a9f: not read.
- 0x32cf5e4 and 0x32cf956: the server's OnDeath.
- 0x32d0ec5: the client death routine (false).
- 0x32deda4: tick path 2.
- 0x32dede1: tick path 1.

**Who reads mesh+0x100a** (`disp.py 100a`; three readers):

- **0x30a21a0** is at slot image+0x765a3e8 of a table whose parent slot holds 0x5628200.
  - 0x5628200 is a large routine that flips a double-buffer index (+0x298) over arrays at +0x168. INFERRED:
    `FAnimInstanceProxy::TickAssetPlayerInstances`.
  - The override skips the parent when all of these hold: the mesh is the Spectre class, the owner's net mode is 3
    (0x55e00b0 is GetNetMode, INFERRED: it compares NetDriverName at +0x108 and asks the driver), [proxy+0x798] > 0,
    and mesh+0x100a == 0.
- **0x30a1d00** is at slot image+0x765a410; the parent slot holds 0x5626990. INFERRED: Evaluate.
  - Under the same conditions it builds the pose its own way, from the array at proxy+0x790, instead of calling the
    parent's Evaluate_WithRoot (vfunc +0x40 with root proxy+0xe8, 0x30a2146).
  - So on a client, the living body uses a reduced Spectre evaluation, and mesh+0x100a = 1 (dead) gives the full
    engine evaluation.
  - In net mode 0 neither override takes its Spectre branch.
- **0x30d4120**, "animation off on the server" (INFERRED; it returns 1 = skip). It returns 1 when any of these holds:
  - the holder's [+0x140] byte is set;
  - 0x30d3c10 is true (false at once when the owner is Role 3);
  - byte +0x4f0 of the object at world+0x688;
  - **mesh+0x100a**;
  - [[world+0x688]+0x4f8]+0x2a8.

**The tick's path selector** (0x32dec77 to 0x32dede1, READ):
- The object is [pawn->vfunc 0x170]+0x688. The vfunc is GetWorld (INFERRED: it is used the same way at 0x55e00c0 and
  0x30d3ad0).
- It is checked IsA the class from 0x366d9b0. That getter passes 0x15 (21).
- 0x32e6580 asks that object `0x31311e0(obj, 0)` and `(obj, 1)`, which count the entries of a per-team list that pass
  0x31c59e0. It returns true when either team's count is 0.
- A 21-character class with team lists suggests `SpectreMatchGameState` (INFERRED). The range's game state is
  `BP_ShootingRangeGameState_C`, a SpectreMatchGameState (MEASURED, `logs/feel-aim1-info.json:4`).
- Byte +0x438 of that object turns on path 2. Its name is not in the dumps; no row is listed for that class.

The three paths, for the dummy (Role 3):
- **Path 1: no object, another class, or +0x438 = 0.** It calls `0x32e2390(pawn, !IsDead)`. With IsDead never true
  here, that writes mesh+0x100a = 0 every tick, which would undo the death routine's 1 at the next tick.
- **Path 2: +0x438 set and Role 3.** First, if 0x32e6580 is true (a team with no counted players), there is no call
  at all, and the byte keeps its last value. Otherwise:
  - Dead (or no avatar): it passes 1 while pawn+0x4f4 is above 0, then 0.
  - Alive: it passes 1 when any of these holds: the world subsystem from 0x308fab0 is missing; 0x25d72a0(subsystem,
    team flag, capsule, 1) is true (INFERRED: "seen by the vision system"); or the pawn moves slowly on the ground.
    Otherwise it passes 1 only while pawn+0x4f4 > 0.
  - It then counts pawn+0x4f4 down by the frame time.
- **Path 3: +0x438 set and Role not 3.** No call.

Which path runs here is not in the files.

## 2. The mesh tick and the fixed-tick driver (READ)

**0x30d39f0 is at mesh table image+0x7660430.** INFERRED: TickComponent(DeltaTime, TickType, TickFunction), because
it passes those arguments on to 0x57946a0, the parent's tick.

The server branch is taken when the owner has Role 3 or more and GetNetMode is not 3 (0x30d3a21 to 0x30d3a37):
- If mesh+0x1028 != 0: the parent tick runs with DeltaTime = mesh+0x1028. Then +0x1028 is set to 0, and if +0x1008
  is set, it is cleared and vfunc 0x960(0) is called.
- Otherwise nothing runs.

The client branch (any other owner):
- If 0x30d4120 is true, the parent tick runs with the frame time. Otherwise it uses +0x1028 the same way, and if
  +0x1028 is 0, it falls back to the frame time.
- So it ticks every frame.

The writers of +0x1028 (`disp.py 1028`): only the constructor and the reset above write it directly. 0x30d3810, at
interface slot image+0x7660068, stores the fixed step into [mesh+0x1000]+0x28 (0x30d39c2), but only when the owner is
not Role 3 (0x30d39a9) and 0x30d4120 is false. **So for a Role-3 dummy the engine tick never animates its mesh**
(INFERRED from the two routines).

**0x30d3d50, at interface slot image+0x7660060, is the server's fixed-tick animation.** It runs only for an owner of
Role 3 or more with net mode not 3 (0x30d3d64 to 0x30d3d8c). It does the following:
- It copies the anim instance's +0x600 into the holder's byte (0x30d3ddb to 0x30d3e24).
- If 0x30d4120 is false:
  - it sets mesh+0x9f2 |= 8;
  - it calls vfunc 0x970(DeltaTime, false). INFERRED: TickAnimation.
  - unless the holder's +0x138 is set, or bit 0x20 of the owner's +0x6c is set, it calls vfunc 0x960(0) (INFERRED:
    RefreshBoneTransforms);
  - it gets the pose from anim-instance vfunc 0x290;
  - it copies each bone listed at mesh+0x1018 (a list of 16-bit indices) into the holder (0x30d2100). INFERRED: the
    server's hit-box pose.
- If 0x30d4120 is true, it takes a different branch through anim instance+0x370 (0x30d3f9a onward, not read to the
  end).
- Bit 0x20 of actor+0x6c is the reflected bool `^AAsCwiDbloVleHLrJWqIfjq9H` (22 characters; mask 0x20 in its row of
  `logs/range-properties.tsv`).

**INFERRED consequence.** On the server path, any route that makes 0x30d4120 true stops the pose from refreshing:
mesh+0x100a = 1 (the death routine), the holder byte, or the game-state bytes. Montage time can still advance
somewhere else, which is what was MEASURED: Forward01 ran from 0 to 0.528 s with the bones unchanged to 0.1 cm
(ragdoll.md, section 3). On the real client, where the dummy was a Role-1 copy, the same death routine gave the full
engine evaluation.

**What the fresh dummy shows** (MEASURED, my reading of `logs/feel-death2-script-6/-7-...collect.json` and
`feel-death65b-script-2/-3-...`; times are from pawn 1's first row):
- the weapon-draw montage runs from position 0.02 to 1.19 s, with the head moving every sample (z 70 → 38.6 → 68.6);
- it ends at 983 to 1000 ms;
- the head settles at (-3.2, -2.9, 68.1). That is exactly the living statue's head, and the one the dying dummy kept.
- The watch then ends (its 16 s limit), so nothing after 1.0 s is recorded.

The montage's end and the 1.0 s timer at pawn+0x4f4 fall at the same moment, so these files cannot separate readings
(a) and (b) of section 0.

## 3. The flinch in the original (READ unless marked)

**Script.** `JS_SpectrePawnFT` declares `HitReaction(Bone, HitDirection, ImpactOrigin)` and `StartHitReactionTimeline()`
with empty bodies (shipping-bundle.js 78355 to 78358). The bundle never calls them.

**Blueprint.** `logs/dummy-blueprint-v42d.txt`, a dump from November 3, has the bytecode of `BP_Spectre_Pawn_FT_C`
(the parent of `BP_Spectre_Bot_ShootingRange_Dummy_C`). The functions bearing on the flinch:
- `HitReaction` (72 bytes), `HandleFlinchEvent`, `OnTakePointDamageEvent` (180 bytes), `OnTakeRadialDamageEvent` (144),
  `CustomEvent_0` (108), `StartHitReactionTimeline`, `PlayFlinchMontage` (1,455 bytes, 34 references) and
  `GetDeathAnimation` (3 bytes, empty).
- The dummy class adds only `OnDeathBP`, `ReceiveBeginPlay`, `OnRep_bisDead` and `OnRep_Spawner`.

What I decoded:

**The bindings** (ubergraph 0x017e, 0x01a8, 0x01d2: three BindDelegate + AddMulticastDelegate pairs):
- The pairs target three instance properties at 0x1c6b0a2f060, 0x1c6b0a2f100 and 0x1c6b0a2efc0. These are 0xa0 apart,
  the stride of the Actor rows `OnTakeAnyDamage`, `OnTakePointDamage` and `OnTakeRadialDamage` in
  `range-properties.tsv` (offsets 424 to 426).
- INFERRED from that: point damage is bound to 07786b34, radial to 07786b2e, and any damage to 07796c23_1, i.e.
  `CustomEvent_0`.

**The entries** (each event is `LocalFinalFunction ExecuteUbergraph(entry)`):

| event | entry |
|---|---|
| OnTakePointDamageEvent | 0x1a3c |
| OnTakeRadialDamageEvent | 0x1b4f |
| CustomEvent_0 | 0x1ca4 |
| HandleFlinchEvent | 0x2204 |
| HitReaction | 0x236e → Jump 0x1a74 |
| StartHitReactionTimeline | 0x2373 → Jump 0x1c24 |
| OnDeathBP | 0x1ada → broadcasts OnDeath(self) |

What each entry does:
- **0x1a3c (point damage):** VirtualFunction HitReaction(local, local, local), then StartHitReactionTimeline().
- **0x1a74 (the Blueprint's HitReaction body):**
  - LetBool on the pawn's instance bool = true;
  - local = a native final function (a 16-character name) of (HitDirection, ImpactOrigin);
  - LocalVirtualFunction 07786b8c(local). INFERRED to be `PlayFlinchMontage`: its references are a 7-character gate,
    two NOTs and an AND, four array reads, BreakVector2D, Abs and >=, then 12- and 15-character calls. A montage play
    on the anim instance fits those lengths.
- **0x1b4f (radial):** if a 1-argument virtual 07583f13 is false, it calls HitReaction(None, 0, 0).
- **0x2204 (HandleFlinchEvent):** HitReaction(None, 0, 0).
- **0x1ca4 (CustomEvent_0, any damage):** only StartHitReactionTimeline().
- **0x1c24 (StartHitReactionTimeline):**
  - t = time(self);
  - if t - LastHit >= the cooldown, jump to 0x1beb, which sets LastHit = time(self);
  - no montage or timeline call is in this range.

So the v4 candidates' `OnTakeAnyDamage` broadcasts reach no flinch. This agrees with hits1 (MEASURED: take-any-damage
6, no montages started, term 5 failed; FIRST-PRINCIPLES.md near line 740).

**Who sent it on the original client: not found.**
- The engine's own sender of `OnTakePointDamage` is `AActor::TakeDamage` with a point-damage event. The pawn's
  TakeDamage is a stub returning 0 (FIRST-PRINCIPLES.md line 161, image+0x24ce570), so `ApplyPointDamage` would not
  reach it.
- `HandleFlinchEvent` has no script caller, by grep.
- The tags `Effect.Flinch` and `GameplayCue.Flinch` exist (bundle 55303, 55466) with no use.
- Candidates (INFERRED):
  - a native or cue broadcast of `OnTakePointDamage` on clients;
  - a flinch cue calling `HandleFlinchEvent`.
- Either way the client-side receiver is present and callable: the delegate is reflected, and so is the Blueprint
  event.

## 4. Recovery options (INFERRED; none to be built before section 5 is measured)

**Statue.**
- If the probe shows that the dummy takes the server branch, that mesh+0x1028 stays 0, and that 0x30d4120 is true
  (mesh+0x100a = 1 or a game-state byte):
  - The game's own client path is the one the dummy had on a real client. It is reached by the owner's role, as
    `configure-native-local.js` already does for the player's bodies.
  - But a lower role on the dummy conflicts with what needs Role 3: CanDie, the health set, and the authority checks in
    the lifecycle adapter. That has to be weighed per item.
  - The narrower option: keep Role 3 and let the game's own path-1 writer decide mesh+0x100a. It writes IsDead, so
    writing the death state (ragdoll.md, option A or B) would make the server path give a dead pawn's animation as the
    server did, which was frozen. **So the death state alone will not show the montage on a Role-3 dummy**
    (INFERRED from 0x30d4120).
- If the probe instead shows mesh+0x100a = 1 on the living dummy through path 2 (timer at 0 and the vision query
  false): the cause is the vision system's "who sees whom", which a server answered. The recovery would be that
  query's own input, not a byte write.
- If it shows mesh+0x100a = 0 and 0x30d4120 false while the pose is still still, then the idle is a still pose
  (reading a), and only the death needs a fix.

**Flinch.**
- The smallest recovery is to hand the Blueprint's own entry its real data. That means a broadcast of the dummy pawn's
  `OnTakePointDamage` (damaged actor, damage, instigator controller, hit location, hit component, bone name,
  shot-from direction, damage type, causer), sent from the v4 consumer hook, which already knows the hit.
  - This is the same shape as the victim-events candidate's `OnTakeAnyDamage` broadcast.
  - The stand-in is the sender, because the original sender is not found.
  - It is useful only after the statue is fixed, or the montage will not show.
- Calling `HitReaction` directly would skip `StartHitReactionTimeline` and the Blueprint's own wiring.

**Death montage shown.** It follows the statue's cause (above). The empty death context, always Forward with no turn,
is separate: see ragdoll.md, section 4.

## 5. What the probe should read

Read each fact at once per frame, for 2 s each, on four bodies:
- the living dummy;
- the dying dummy, from the kill hit to 1.5 s;
- the fresh dummy, 0 to 2 s;
- the player's second body (Role 2), as the control.

**By reflected name (JavaScript):**
- pawn: `Role`, `GetLocalRole()`, `HasFixedTickAuthority()`, `IsDead()`, `AvatarState.IsDead()`,
  `['^AAoEXWwBcueLVmGTOzcmaBHTm']` (+0x4f0), `['^AAsCwiDbloVleHLrJWqIfjq9H']` (actor+0x6c bit 0x20);
  `LibJavascript.GetNetMode(GWorld)`;
- mesh: its class; `bPauseAnims`, `VisibilityBasedAnimTickOption`, `bNoSkeletonUpdate`,
  `bEnableUpdateRateOptimizations`, `GlobalAnimRateScale`, `IsComponentTickEnabled()`, `bRecentlyRendered`. Some may
  be hashed; list the class's properties with offsets first, which also names +0x1008 to +0x1028 if they are reflected;
- anim instance: class; `Montage_GetPosition` and `Montage_GetBlendingWeight` of the active montage;
  `GetSlotMontageGlobalWeight("DefaultSlot")`; its property list, to name +0x600;
- the game state: class; its property list with offsets, to name +0x438 and +0x4f0 and find +0x4f8;
- labels in the probe's output must be hyphenated words.

**By the bridge** (reads of heap objects only):
- mesh+0x1008, +0x1009, +0x100a, +0x1028 (float), [mesh+0x1010]+0x138, [[mesh+0x1010]+0x140];
- anim instance+0x600; pawn+0x4f4 (float);
- [world+0x688]: its class name, +0x438, +0x4f0, [+0x4f8]+0x2a8;
- the results of `0x31311e0(gs, 0)` and `(gs, 1)` (calls, not writes).

**What separates the readings:**
- Living dummy:
  - 0x100a = 0, with 0x30d4120's inputs all 0 and the bones still: reading (a).
  - 0x100a = 1 after pawn+0x4f4 reaches 0: reading (b).
- Fresh dummy: does the bone motion stop when pawn+0x4f4 reaches 0, or when the montage blends out?
- Dying dummy: does mesh+0x100a stay 1 after the death routine, or return to 0 at the next tick (path 1)?
- Control body: expected to animate with 0x100a = 0 (client branch).

Hooking the native routines to count calls would need a write to the image, so it is out. Bone change from frame to
frame is the measure.

## Open

- The reflected names of mesh+0x100a, anim+0x600 and the game state's +0x438 and +0x4f0 are not in any dump.
- The class at 0x366d9b0 and the meaning of world+0x688 are inferred only, from the name length and the team counts.
- The branch of 0x30d3d50 at 0x30d3f9a, the callers of the interface slots, and whether the fixed-tick manager ticks
  the dummy's mesh at all are not read.
- The flinch's original sender is not found. The identity of 07786b8c as `PlayFlinchMontage` is inferred. The
  bytecode decoding above is by hand, using the UE4.27 opcode table, and was not checked by a second reader.
- 0x32c0a9f, the sixth caller of 0x32e2390, was not read.

## Second reading (2026-11-29, file-only)

A second reader re-derived these claims from the image and the dumps. Nothing was launched.

Confirmed (READ):
- **0x32e2390** (0x32e2390-0x32e2436):
  - pawn+0x4f0 = arg, only when pawn+0x114 == 3;
  - anim (mesh+0x7c8)+0x600 = !arg, when the mesh owner's +0x114 == 3 and the instance IsA the class from 0x355f670;
  - mesh+0x100a = !arg always, when the mesh exists.
- **The mesh tick 0x30d39f0.** It takes the server branch when the owner (mesh+0xa8) exists, its +0x114 >= 3, and
  0x55e00b0 != 3 (0x30d3a21-0x30d3a32). That branch runs the parent tick only with +0x1028 as the time step
  (0x30d3a48-0x30d3a61); with +0x1028 == 0 nothing runs. The client branch runs the parent tick every frame.
- **0x30d4120 returns 1** on any of: the holder's [+0x140] byte, 0x30d3c10, [gs+0x4f0], mesh+0x100a (0x30d41e3), or
  [[gs+0x4f8]+0x2a8].
- **The reflected rows.** `logs/range-properties.tsv` holds rows only for Actor (77), Pawn (14), PlayerController (47),
  PrimitiveComponent (97), SceneComponent (25), SpectrePlayerController (42) and SpectrePlayerPawn (132), plus three
  function rows. pawn+0x4f0 is SpectrePlayerPawn `^AAoEXWwBcueLVmGTOzcmaBHTm` at offset 1264, size 1 (line 323); the
  next row is AbilitySystemComponent at 1272, so +0x4f4 has no row. `^AAsCwiDbloVleHLrJWqIfjq9H` is the Actor row at
  offset 108, size 1, with byte mask and field mask 0x20 (line 32). No row names mesh+0x100a, anim+0x600 or any game-state
  byte.

Corrected:
- **The delegate mapping's basis.** OnTakeAnyDamage, OnTakePointDamage and OnTakeRadialDamage sit at offsets 424, 425 and
  426, one byte apart (sparse delegates), not 0xa0 apart. The 0xa0 stride is that of the property objects' addresses
  (20fa34d0d80, ...0e20, ...0ec0, then OnActorBeginOverlap ...0f60 and OnActorEndOverlap ...1000). By the stride alone,
  the Blueprint's three addresses could also be (Point, Radial, BeginOverlap) or (Radial, BeginOverlap, EndOverlap). The
  pairing with the three damage events rests on their names (INFERRED). The conclusion stands; its basis is weaker.
- **What advances the montage clock is not established.** On the server branch the engine tick never runs for a Role-3
  owner with +0x1028 at 0 (READ). 0x30d3d50 skips its TickAnimation-shaped call when 0x30d4120 is true (READ in the notes).
  The MEASURED montage-at still rose from 0 to 0.528. Only the unread branch at 0x30d3f9a is left to explain it. "The
  clock runs, the pose does not" is therefore only partly accounted for.
- **Supporting point:** if [world+0x688] is not of the class, 0x30d4120 sets edi = 0 and then reads [0+0x4f0]
  (0x30d4161, 0x30d41db). A running range must always hold that class there (INFERRED), which supports the game-state
  reading.

Established (READ):
- The byte writes and branch conditions above.
- The dummy is Role 3 and the net mode is 0 (MEASURED in the info files and by the probes' start guard).
- The player's bodies are set to Role 2 (configure-native-local.js:16-19).

Guessed (INFERRED, not shown by any file):
- That 0x30d3d50 drives this dummy's mesh at all (the interface slot's callers are not read).
- The roles TickAnimation, RefreshBoneTransforms and vision query.
- Which tick path runs here.
- The 21-character class name.
- 07786b8c = PlayFlinchMontage.
- The original sender of point damage.

What the facts probe can and cannot settle:
- **It can read:** pawn+0x4f0 (the extra-0 column, written only on Role 3, so it shows whether the death routine's 0 stands
  or path 1 restores 1); actor bit 0x20 (extra-1); fixed-tick-auth; local-role.
- **It cannot read** mesh+0x100a, anim+0x600, +0x1028 or the game state's bytes by name. That needs the bridge's heap
  reads of section 5, which no probe in block-1129 makes.
