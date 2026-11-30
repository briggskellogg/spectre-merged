# The server's half of a kill: Die, OnDeath, the death context, and who called Die

File-only notes, 2026-11-29. Nothing was launched. Only this file was written in the project. Scratch (listings,
a slot-call scanner) is in the session scratchpad folder `death-kill` (`die.txt`, `ondeath.txt`, `killh.txt`,
`kill8.txt`, `slotscan.py`, `slot808ctx.txt`, `slot810ctx.txt`).

This builds on `tools/pending/presentation2/death-presentation.md` (sections 1.1 to 1.5, 3) and
`tools/pending/death/ragdoll.md`. Labels: READ (image offset or file:line), MEASURED (a number in a named log),
INFERRED (basis given). Image offsets are image-relative. The image base used for the absolute pointers in the
effect-context function table is 0x7ff7831e0000 (INFERRED: slot 0 - 0x248bc40 and slot 8 → 0x24cbca0 both land
on function starts).

## 0. Answer first

1. **Die is a native virtual, not reflected.** Pawn table image+0x768d610 slot 0x808 = image+0x32cf3e0.
   `Die(pawn, float Damage, FGameplayEffectContext* Context, AvatarState* Killer, AActor* Causer,
   const FGameplayTagContainer* Tags)` (READ 0x32cf3e0 to 0x32cf4eb). Only the bridge can call it. The only
   script-reachable way in is the 8-character BlueprintCallable pawn function (thunk 0x36c4040), which builds a
   context from the pawn's own ability system, so it has no hit result, no origin, no killer and no causer.
2. **The death context is built inside OnDeath** (slot 0x818 = 0x32cf520), from the effect context, the tags,
   the damage, the pawn's own root component and its movement component. There is no separate builder function.
   Two corrections to the earlier notes:
   - +0xd0 is the body's own facing at death, not the hit direction.
   - +0x10c is a 12-byte name copied from the hit result's +0x78 (the hit bone, INFERRED), not an impact point.
   The hit direction is +0xf0. It comes from the hit result's TraceEnd - TraceStart, flattened to the ground
   plane and normalised (section 2).
3. **Nothing in the readable image calls Die, or the pawn's hit recorder, on the damage path.** A scan of every
   `call [reg+0x808]` in the text section found 31 sites. The only ones on a pawn are the three known self-kill
   paths: 0x32cea2c, 0x32ced12 and 0x36c41d2. Likewise none of the 24 `call [reg+0x810]` sites calls the pawn's
   slot 0x810 with a hit. The script shows the stripped server shape around health:
   - `ArmorExecution` computes four health and armour values and never uses them (bundle 37938 to 37944);
   - `OnActiveBodyDeath(){}` and `OnInactiveBodyDeath(){}` are empty (80689 to 80692).
   The "health reached zero → Die" step was server code that is not in this image or bundle (INFERRED).
4. **The killing hit's effect context is not in JavaScript's reach.** At the damage execution the script holds
   an opaque `FGameplayEffectCustomExecutionParameters`. The five helpers of the calculation class
   (`logs/native-objects.tsv` 16355 to 16359; exactly the five names the bundle uses) give the ability systems,
   the captured values, the execution tags and the source item. None of them gives the context handle, the hit
   result or a direction.
   In reach in JavaScript, at the moment the lifecycle sees health reach 0: the killer avatar, the victim avatar,
   the weapon (causer), the execution's source tags, and the health and armour amounts.
   The bridge could take the real context without writing the image, through a heap doorbell on one of those
   helpers' function objects (+0x108). That is option B2 below.
5. **Calling Die can end the round.** Die calls the game mode's kill handler. That handler calls the script's
   `ReceiveKilled`, which calls `GetTeamAliveCount(victim team)`. With elimination rules on (bundle 49711; the
   range does not override them) and RoundState 4 (MEASURED), a count of 0 runs `checkForEliminationWin` →
   `AddTeamScore` + `setRoundWinnerTeam` + `endRound()` → `startRoundPostCombat` (bundle 50954 to 50971,
   50900 to 50916, 50423 to 50435). Whether the count reaches 0 is not in the files. The dummy's player state
   holds 2 avatar states (MEASURED, logs/feel-ver60-combat-collect.json `"avatarStates":2`). How the native
   count treats the second one is not read.
6. **The candidate with no kill-handler risk is (C1): the bridge calls OnDeath (slot 0x818) directly with the
   real context, then the existing client routine.** That is the game's own context builder and death-state
   writer. Its stand-ins are the caller, the skipped kill handler (score, kill feed, ReceiveKilled) and the
   moment. Its open risks are the avatar death multicast's Role-3 player-state branch (0x31c51d0, not read)
   and a second `OnDeathBP` (section 4).

## 1. The functions (READ unless marked)

### CanDie, slot 0x800 = 0x32ceff0 (native; arguments ignored)

It returns false when any of these holds:
- pawn+0xc50 (avatar) is null;
- `IsDead(avatar)` (0x3193cb0);
- the pawn's object flags bit 29 (pending kill) is set (0x32cf016 to 0x32cf066);
- **Role pawn+0x114 is not 3** (0x32cf06c);
- `GetWorld()` (virtual 0x170) +0x130 (the authority game mode) is null;
- the world's +0x688 object is of class 0x366d9b0 (the game state, INFERRED) and its 8-byte name at +0x300
  equals the global at image+0x8dd73d0 (0x32cf0ca to 0x32cf0fd).

Which name that global holds is not in the files. MEASURED: dummy pawn and avatar Role 3, remoteRole 1
(logs/feel-aim1-info.json, logs/feel-asmar1-info.json, "dummy" block); matchState "InProgress" and roundState 4
(logs/feel-ver60-combat-collect.json). So CanDie would pass for the dummy (INFERRED from those numbers;
the global's name is not read).

### Die, slot 0x808 = 0x32cf3e0 (native; no reflected entry)

Arguments: xmm1 damage, r8 the `FGameplayEffectContext*` (handle.Data.Get(); the 8-character thunk passes
[handle+8], 0x36c41bb), r9 the killer, 5th the causer, 6th a pointer to a tag container (0x32cf3ee, 0x32cf44d).
What it does, in order:
1. CanDie (0x32cf429); it returns false when CanDie fails.
2. When world+0x130 is of class 0x3666fb0 (the match game mode; MEASURED `<<ASpectreMatchGameMode>>`): the kill
   handler 0x314a130(gameMode, killer, victim avatar pawn+0xc50, causer, context, tags) (0x32cf484 to 0x32cf49e).
3. `pawn+0x130 = [[pawn+0x18]+0x110]+0x130` (meaning not named) (0x32cf4a3 to 0x32cf4cf).
4. OnDeath through slot 0x818 with the same six arguments (0x32cf4eb). Returns 1.

**The kill handler 0x314a130** makes five ProcessEvent calls (FindFunction 0x3bbb060, then 0x55d1710 each):
- `IsAllowedToKill` (0x314a18d);
- `ProcessKillScore` (0x314a491);
- `ClientInformAboutKill` on the killer's player state (0x314a51b);
- `NetMulticastBroadcastDeath` on the victim's player state (0x314a5e2);
- `ReceiveKilled` (0x314a67c).
The names and gates are in death-presentation.md 1.2; READ again here as five ProcessEvents.

What the script does with them:
- `IsAllowedToKill` is false only in RoundState 5 with weapons put down (bundle 50947 to 50953).
- `ProcessKillScore` is `super` only (50977).
- `ReceiveKilled` (50954 to 50972):
  - drops inventory only when `ShouldPlayerDropInventoryOnDeath`, and the range says false (51857);
  - then the elimination check of 0.5 above.
- `NetMulticastBroadcastDeath` body 0x31bec60:
  - for each local controller, the HUD's `ShowKillEvent` and the controller+0x720 broadcast;
  - `BP_InformAboutKill` on the killer's own controller (death-presentation.md 3).
  This is the kill feed and the kill sound.
- **Anything touching the killer:** `ClientInformAboutKill(victim)` on the killer's player state (the native
  body that may advance the kill count; not read), and `BP_InformAboutKill`.

### OnDeath, slot 0x818 = 0x32cf520 (native; no Role, net-mode or authority test, READ in the whole body)

In order:
1. Game mode = world+0x130 if of class 0x3666fb0 (0x32cf592 to 0x32cf5cb). If `0x32e6580(pawn)`:
   0x32e2390(pawn, 0) (0x32cf5e4).
2. Context: `hit = ctx->vfunc 0x80` (→ slot 0x78 = `return [ctx+0x70]`, the hit result; READ 0x248b9a0,
   0x248b9b0), `instigator = ctx->vfunc 0x28` (→ weak-pointer get of ctx+0x08; READ 0x248b900). Broadcast pawn
   delegate +0x7e0 `OnPawnDeath(pawn, instigator, hit copy or a zero hit with Time 1.0)` (0x32cf6d9 to 0x32cf75e).
3. Player state `OnPawnDeath(pawn)` by ProcessEvent (0x32cf768 to 0x32cf7c2); the script destroys the motion
   sensor (bundle 81042 to 81047).
4. Avatar `NetMulticastBroadcastAvatarDeath` stub 0x354e970(avatar, damage, killer, causer) (0x32cf7d8). Body
   0x3194dd0 (READ):
   - when the avatar is Role 3 and is its player state's active avatar (or there is none), it calls
     0x31c51d0(ps). That is a 784-byte Role-3 player-state routine, not read. It has IsDead calls. The script's
     `TryQueueUpDeathPossess` (81048, the DeathSwap event) is a candidate for what it reaches (INFERRED by name,
     not traced);
   - then 0x31c3a40(ps, avatar+0x840, damage, killer, causer), which broadcasts (1729 bytes, not read). The
     script's player-state `HandleAvatarDeath` (80668) ends in the empty `OnActiveBodyDeath`.
5. Ability and item stop, state clears, movement stop, 0x32e2390(pawn, 0) again (0x32cf7dd to 0x32cfa03).
6. **`OnDeathBP`** through the stub 0x36cdc20 (0x32cfa08).
7. Two native tag paths (0x32cfa10 to 0x32cfc42): a tag container built from a native tag, applied to the
   pawn's ability system (0x307b8a0), and 0x32d4a00(pawn, tags). Not named.
8. 0x32c6380(pawn) or pawn+0x8c8 = 1 (by a global). Montage stop on the mesh's anim instance (0x32cfca8).
   The 7-character profile on mesh pawn+0x428 (0x32cfcf1). 0x55dfe20(pawn, 0).
9. **The context build** (section 2), then `SetDeathContext(avatar, &context)` 0x31938b0 (0x32d04de). From
   here on `IsDead()` is true.
10. 0x3297030 on pawn+0x2a8 when 0x30951e0 passes; virtual 0x628; and when game mode +0x3e0 is set, the
    TearOff and SetLifeSpan pair (0x32d050f to 0x32d0536). MEASURED off: `tearOffOnDeath:false`, ver60 log.
11. Destroy the local context (0x248b880).
OnDeath calls neither the client routine 0x32d0720 nor the ragdoll start (ragdoll.md 1).

### The 8-character BlueprintCallable kill function `^AAQF9Ig5ryf5ZfIXkbdqW+80-`

Pawn, flags 0x4420401, 0x10 bytes; thunk 0x36c4040 (logs/native-symbols.tsv 3203).
- Parameters: float @0x00, `FGameplayTag` by reference @0x04 (READ 0x36c406c to 0x36c4177).
- Body:
  - `ctx = [pawn+0x4f8]->vfunc 0x588` (MakeEffectContext; handle at [rbp-9], data at [rbp-1]);
  - a container from the tag (AddTag 0x54820c0);
  - `Die(pawn, float, ctx.Data, killer=null, causer=null, &tags)` (0x36c4188 to 0x36c41d2).
- So: no hit result, no origin (INFERRED: a plain MakeEffectContext adds only instigator and causer), no
  killer.
- From script: by hashed key, `dummy['^AAQF9Ig5ryf5ZfIXkbdqW+80-'](damage, tag)`. INFERRED from the
  hashed-property use at mod/configure-native-local.js:22; a hashed function call is not measured.
- Other self-kill paths reach Die too, all with the own context:
  - Suicide `^AAOFpLcISCdxuaDTGpciviJM6` → slot 0x7f0 = 0x32cec20. It needs Role 3 and an alive avatar. Its
    damage is health + armor, its killer is the argument and its tags are empty (READ 0x32cec2a to 0x32ced12);
  - slot 0x578 = 0x32ce9a0 (current health, no killer, empty tags; READ).

### Side find: the pawn's hit recorder, slot 0x810 = 0x32d25b0 (READ)

- Role 3 only. It writes:
  - pawn+0x650 = damage;
  - +0x65c = a 12-byte value from r8;
  - +0x668 = a copy of the effect context (0x248bc90);
  - +0x71c += 1 (a replication counter);
  - +0x720 = world time + const.
- Then it calls the context's virtual 0x78 when the avatar is dead.
- By shape this is the server's write of `LastTakeHitInfo` (the reflected `OnRep_LastTakeHitInfo` exists,
  death-presentation.md 1.5) (INFERRED).
- No caller with a hit is in the readable image (scan, section 3). It is a lead for the missing flinch of the
  living dummy (hits1), not for death.

## 2. The death context (0x120 bytes), field by field

Local copy at OnDeath's rbp+0xd0, so field = rbp offset - 0xd0. Default-constructed by 0x319ef20 (0x32cfd08).

| field | written by OnDeath from | READ at | read by the client routine 0x32d0720 for |
|---|---|---|---|
| 0x00-0x9f | the effect context, copied (0x248bc90) | 0x32cfd23 | +0x08 instigator for `OnPawnDeath`; +0x70 hit result for `OnPawnDeath` (0x32d0bc2) |
| 0xa0 bIsDead | constant 1 | 0x32cfd0d | IsDead 0x3193cb0 / thunk 0x354e390 (via [holder+0x380]) |
| 0xa8 struct; 0xb0 vector, 0xbc vector | table, then **root component world location** (root pawn+0x190, +0x1d0), then a zero vector run through 0x22dcc20 per component (a quantizer, INFERRED) | 0x32cfda9 to 0x32cfe58 | not traced |
| 0xc8 struct; **0xd0 vector** | **the body's facing at death**: root +0x1f0 quaternion → rotator (0x38eafd0, cached at +0x1c0) → `Rotator.Vector()` (0x38ea2a0) | 0x32cfe62 to 0x32cff57 | mesh yaw and pitch by atan2 (0x32d0d58 to 0x32d0da0). Here it is zero, hence the MEASURED 90-degree sample |
| 0xe8 struct; **0xf0 vector** | **the hit direction**. Normally (hit present, +0x11c clear): (TraceEnd − TraceStart) of the hit result (+0x48..0x50 minus +0x3c..0x44), z dropped, normalised. When the squared length is below 1e-8, a vector from the data at image+0x8f2adc8 (run-time data, not read). When there is no hit result, or +0x11c is set, it is `ctx->vfunc 0xa0`, which returns &ctx+0x80, the **WorldOrigin**, raw and not made relative | 0x32d00fb to 0x32d01df, 0x32d0394 to 0x32d03da | ragdoll impulse only on the immediate path with +0x11c (×1.0 here, ×0.1 at the mesh call; ragdoll.md) |
| 0x108 byte | when a hit is present, `0x32e5720(pawn, &bone)`, which looks the name up in the map at pawn+0xb80 and returns entry byte +0xc; when there is no hit, 1. Skipped entirely when there is no hit and +0x11c is clear | 0x32d044e to 0x32d04c1 | not traced |
| 0x10c 12 bytes | the hit result's +0x78, 12 bytes (BoneName; FName is 12 bytes in this build, INFERRED from the 12-byte name copies at 0x32cfcc7 and 0x32cf768). Zero when there is no hit | 0x32d0482 to 0x32d04b7 | in place of pawn+0x888 when not None (0x32d0e6e to 0x32d0ebc); passed to the ragdoll start as its 3rd argument (the bone, INFERRED) |
| 0x118 direction 0..7 | dots of +0xf0 with the facing (fwd) and with the facing turned 90° about z (0x2cdcb40, axis (0,0,1) at image+0x8862520, 90.0 at image+0x7d75eac). Thresholds ±0.3826 = sin 22.5° (image+0x7d752d8, +0x7d76360). fwd > .38: right > .38 → 5, right < −.38 → 4, else 0. fwd < −.38: 7 / 6 / 1. Between: right > 0 → 3, < 0 → 2, exactly 0 → 0 | 0x32d03df to 0x32d0448 | montage index (0x32ec310); a zero +0xf0 gives 0 ("Forward", MEASURED) |
| 0x119 | the movement component pawn+0x438, virtual 0x598, is true (falling, INFERRED) | 0x32cff5c to 0x32cff7c | death montage table pawn+0x998 or +0xa58 |
| 0x11a | 1 when the game state's 0x31311e0(gs, team [pawn+0x568]+0xb8) returns 0 (a count over the team, INFERRED "last one standing"); else 0 when a context is given | 0x32cfd30 to 0x32cfda3 | montage sub-table +0x40 or +0x80 |
| 0x11b | `|damage| > pawn+0x54c` **and** the tags do not contain native tag A (tag singleton 0x3361ce0 +0x30c..0x310; if A is invalid, the damage test alone) | 0x32cff83 to 0x32d0039 | montage sub-table |
| 0x11c | the tags contain native tag B (singleton +0x348) | 0x32d0039 to 0x32d00a6 | immediate ragdoll: apply the impulse; also switches +0xf0 to the origin |
| 0x11d | the tags contain native tag C (singleton +0x3d8) | 0x32d009f to 0x32d00f5 | skip the montage: immediate ragdoll |

The tags are Die's 6th argument (OnDeath [rbp+0x2c8], read with 0x1ab33d0 on both the explicit and the parent
arrays). The names of tags A, B and C are not read: the singleton's initialiser that fills +0x30c, +0x348 and
+0x3d8 was not traced.

**Inputs the build needs:**
- an `FGameplayEffectContext*` with a hit result (+0x70) whose TraceStart and TraceEnd are set (for +0xf0 and
  +0x118) and whose bone is set (+0x10c, +0x108);
- the killing damage (+0x11b);
- the tag container Die is given (+0x11b to +0x11d);
- the pawn's root component and movement component (+0xb0, +0xd0, +0x119), and the game state (+0x11a).
Nothing reads the instigator's position.

The effect-context table image+0x74ee9d8 is the only one found with its slots 0x10 and 0x20 (a scan for those
two pointers). So there is no Spectre subclass with another GetOrigin or GetHitResult (INFERRED).

## 3. Who called Die when health reached zero

- Image: 31 `call [reg+0x808]` sites in the text section (scratch `slot808ctx.txt`). On a pawn there are only
  0x32cea2c (slot 0x578), 0x32ced12 (slot 0x7f0) and 0x36c41d2 (the 8-character thunk). The rest are other
  classes: weapon tables at 0x343446c and 0x3437c74; pawn+0x5c8 items at 0x3193209, 0x32cf97b and 0x36c8f20;
  engine code at 0x50f5b0c and 0x5941a34. The 24 sites of `call [reg+0x810]` include no hit-recording call on
  a pawn (scratch `slot810ctx.txt`).
- The health set `USpectreHealthSet` (logs/native-objects.tsv 1507) is native. Its PostGameplayEffectExecute
  was not located, and the record says 533 reflected functions and other bodies sit behind the run-time jump
  table (FIRST-PRINCIPLES.md line 167). So "in the image but unreadable" and "server-only, not shipped" are
  both open (INFERRED).
- Script: no `.Die(` and no script call of Die or the 8-character function (grep). The shapes around the cut:
  - `ArmorExecution.Execute` reads `rawPawnHealth`, `rawPawnArmor`, `rawAvatarHealth` and `rawAvatarArmor`
    and uses none of them (37938 to 37944);
  - the player state's `OnActiveBodyDeath` and `OnInactiveBodyDeath` are empty;
  - `BP_HandleKill` is an assert (damage-feedback header, mod/restore-local-damage-feedback.js:16).
  This is the same stripping as in the trap and kit machines (INFERRED).
- What the adapters have today at that moment:
  - The lifecycle (mod/restore-local-dummy-lifecycle.js:28 to 31) gets only `(value, previous)` from
    `AddCallback_AttributeChanged('Health')`. It runs synchronously inside the effect's application and calls
    `dummy.OnDeathBP()` (line 21).
  - The damage feedback (mod/restore-local-damage-feedback.js:177 to 196) has `record.params`, the execution
    parameters, opaque. From them it reads:
    - source and target ability systems → the killer avatar and the victim avatar;
    - `GetExecutionTags(params,0)`, the source tags;
    - `GetExecutionSourceEquippableItem`, the weapon;
    - the health and armour amounts.
    It decides the kill one script tick later (setTimeout 0, line 87).
  - None of them has the context handle, the hit result, the direction or the causer actor as the context
    holds it.
- **How it could reach a native call without writing the image** (INFERRED, the mechanism the bridge already
  uses):
  - The bridge puts a heap doorbell on the function object (+0x108, XOR key) of one of the five helpers the
    calculation calls with the same `params` reference (`GetExecutionTags` or `GetAbilitySystemComponent`).
  - In the doorbell it reads the parameters' `OwningSpec` → the spec's effect-context handle → Data.
  - It copies the context into its own 0xa0-byte heap buffer with the game's copier 0x248bc90, which keeps the
    hit result's shared reference. It destroys the copy later with 0x248b880.
  - Still to READ before that: the offset of OwningSpec in the parameters and the context handle's offset in
    the spec. Both can be read from one helper's native body, once the five hashed names are tied to thunks;
    only one of them appears in logs/native-symbols.tsv (4494, under another owner).

## 4. Candidate recoveries

Common facts:
- The bridge's v65 doorbell on the dummy class's OnDeathBP event graph remembers a ring and later calls the
  client routine 0x32d0720, whose own `OnDeathBP` passes once (tools/LocalDeathPresentation.h:12 to 22).
- Every OnDeathBP event call goes through that same graph entry, so OnDeath's call (0x32cfa08) rings too
  (INFERRED: same FName and stub as the client routine, death-presentation.md 1.2).
- The respawn is the class's OnDeathBP graph (MEASURED 1,497 to 1,505 ms). A new pawn's defaults routine writes
  an alive context into the recycled avatar (0x32c0adb to 0x32c0af5), so a written death state does not carry
  over to the next dummy (READ there; not measured).

**(A) The 8-character kill function from JavaScript**, in place of `dummy.OnDeathBP()`.

Gains:
- the death state (IsDead true, removing the per-tick undo candidate, ragdoll.md 3);
- **the real facing at +0xd0**, so no 90° snap (READ: +0xd0 does not depend on the hit).

Does not give: +0xf0 = origin = 0 (no hit, no origin), so +0x118 = 0 (Forward), no impulse, +0x10c none.

Stand-ins:
- the caller and the moment;
- the context (own ability system);
- the damage value;
- **the tag**, which is a choice that sets +0x11b, +0x11c and +0x11d (pass an empty tag to choose nothing; that
  AddTag accepts an empty tag is not read).

Risks:
- The full kill handler runs with a null killer and causer: IsAllowedToKill, ProcessKillScore(null, ...),
  no ClientInformAboutKill, NetMulticastBroadcastDeath with a null killer (no feed entry, ScriptHUD needs both
  player states, death-presentation.md 2), and ReceiveKilled, so **the round-end risk of 0.5**. Native
  ProcessKillScore with a null killer is not read.
- OnDeathBP twice: once from OnDeath, synchronously inside the script's call, and once from the client
  routine, if the bridge then also runs it. With the doorbell on, OnDeath's ring would be remembered, and the
  bridge's later client routine passes one; so one respawn (INFERRED). Without the doorbell, two graph runs.
- The kill feed does not double (a null killer gives no feed entry).
- OnDeath stops montages and sets Ragdoll before the client routine plays one; the original never ran both
  halves on one pawn.
- The avatar multicast's Role-3 branch (0x31c51d0) runs. Not read.

**(B) Die with the killing hit's real context.**
- B1, from JavaScript: there is no reflected path (section 1). Not possible.
- B2, from the bridge: the doorbell of section 3 captures and copies the context at the execution. At the
  zero-health ring the bridge calls `Die(dummy, damage, &copy, killerAvatar, weapon, &sourceTags)`, then the
  client routine.

Gains (the game's own code): direction (+0xf0, +0x118), bone (+0x10c, +0x108), facing, flags from the real
tags, the death state, and the kill handler: score, `ClientInformAboutKill` (may fix the kill-count gap),
the kill feed and `BP_InformAboutKill` from the multicast.

Stand-ins:
- the caller and the moment;
- which tag container is Die's 6th argument (the server's caller is missing; the execution's source tags are
  the nearest, INFERRED);
- the damage value (the killing application's health damage, or health + armor).

Risks:
- **The kill feed and the kill sound double**: the multicast makes both, so mod/restore-local-kill-feed.js and
  the damage feedback's `BP_InformAboutKill` (line 128) must stand down for that kill.
- The round end (0.5).
- OnDeathBP twice, as in A.
- The context copy's lifetime.
- Reading OwningSpec offsets first.

**(C) Other paths the code offers.**
- **C1, the bridge calls OnDeath (slot 0x818) directly with the B2 context copy**, killer, causer and tags,
  then the client routine. It gets the same context as B2 from the game's own builder, and the death state.
  - It skips CanDie and the kill handler, so there is no ProcessKillScore, no ReceiveKilled (**no round-end
    risk**) and no multicast, so the kill feed and sounds stay with today's adapters and do not double.
  - Stand-ins: B2's plus the skipped kill handler. The kill score and `ClientInformAboutKill` stay missing, as
    today.
  - The bridge must make CanDie's checks itself: not dead, not pending kill.
  - Risks: OnDeathBP twice (as A); 0x31c51d0's Role-3 player-state branch, possibly the DeathSwap; OnDeath's
    montage stop before the client montage.
- **C1 with the own context** (`[pawn+0x4f8]->vfunc 0x588`, as the 8-character thunk makes it) is the
  no-hook version: facing and death state, still no direction.
- **C2, SetDeathContext 0x31938b0 with a context the bridge fills**: a recreation of OnDeath's build. Rejected.
- **C3, the replicated path**: the avatar callback 0x3192d20 is the only receiver, and it returns at Role 3
  (MEASURED avatar Role 3). There is no reflected setter of the death context: the avatar's 0x120-byte
  function is the getter (0x354e410, flags 0x54020401, Const). Not usable without changing a Role.

## 5. What a probe should read first (no experiment)

- `GetTeamAliveCount(dummy team)` and `NumAvatarStatesAlive()` of the dummy's player state, before and right
  after a kill as today; whether the dummy's second avatar is alive.
- The name the global image+0x8dd73d0 holds (CanDie's match-state test).
- The five helper function objects' decoded natives, to read OwningSpec's offset.
- OnDeathBP ring count per kill with the doorbell on.
- The native tags at the tag singleton +0x30c, +0x348 and +0x3d8 (their tag names).

## Second reading (2026-11-29, file-only)

A second reader re-derived the central claims from the image, the bundle and the bridge source. Nothing was launched.
Scratch (session scratchpad `death-kill/`): `r2-ondeath.txt`, `r2-killh.txt`, `r2-31c51d0.txt`.

Confirmed (READ):
- The stored pointers at image+0x768d610 (base 0x7ff7831e0000): slot 0x800 = 0x32ceff0, 0x808 = 0x32cf3e0, 0x810 =
  0x32d25b0, 0x818 = 0x32cf520; the pawn tick slot image+0x768daa0 = 0x32dec00.
- Die 0x32cf3e0: CanDie through slot 0x800 at 0x32cf429 (Die passes its own out-struct at rsp+0x30 as r8); the kill
  handler 0x314a130(gameMode, rdx = Die's r9 killer, r8 = [pawn+0xc50], r9 = Die's 5th causer, 5th = context, 6th =
  tags) at 0x32cf49e, only when world+0x130 IsA the class from 0x3666fb0; then OnDeath through slot 0x818 at 0x32cf4eb.
- The kill handler has exactly five FindFunction + ProcessEvent pairs (0x314a18d/1c6, 491/4c9, 51b/548, 5e2/610,
  67c/6aa); the first result gates the rest (0x314a1cb).
- ReceiveKilled (bundle 50954-50972) -> GetTeamAliveCount(victim team) == 0 -> notifyTeamEliminated (50880) ->
  checkForEliminationWin (50900-50916): with a surviving team, AddTeamScore + setRoundWinnerTeam + endRound. The script
  game mode sets bEnableEliminationRules true (49711); only the deathmatch mode sets it false (7512); the range's script
  class does not touch it (51795-51870).
- OnDeath: +0xd0 is the root component's rotation turned into a vector (0x32cfe62-0x32cff21, stored at rbp+0x1a0 =
  context+0xd0). SetDeathContext is called at 0x32d04de.
- SetDeathContext 0x31938b0 calls only 0x3193920 and the copier 0x248bc90: it does not call the avatar's replication
  callback, so OnDeath does not by itself run the client routine a second time.

Corrected:
1. **OnDeath reaches a Role-3 routine that switches the dummy's active body.** 0x3194dd0 (the avatar death multicast's
   body) calls 0x31c51d0(ps) when the avatar is Role 3 and is the active one (0x3194e16-0x3194e3b). 0x31c51d0's body
   (0x31c51d0-0x31c5445) clears the active-avatar slot [[ps+0xaf8]+0x110] with two replication marks, then walks the
   avatar list ps+0xa80 (count +0xa88) and stores the first one whose pawn is not pending kill and whose IsDead is false
   (0x31c53a5-0x31c5424). That this is the death-swap choice of the next body is INFERRED from the shape. Every
   candidate (A, B2, C1) runs it. The dummy's player state holds 2 avatar states (MEASURED, ver60). What the switch does
   to the range's respawn graph or to GetTeamAliveCount is not read.
2. **The existing doorbell does not absorb OnDeath's OnDeathBP when the bridge makes the calls.** In
   tools/LocalDeathPresentation.h, every ring inside the bridge's own call passes (lines 181-185), and so does a ring for
   a pawn already pending or done (194-202). So B2 and C1 (OnDeath from the bridge, then the client routine) run the
   respawn graph twice, unless new bridge code drops one. Only A, where the script's call replaces the adapter's
   `OnDeathBP()`, gives a ring outside the bridge's depth: that ring is remembered, and the routine's later call passes
   once (INFERRED from the same lines). Whether a second graph run spawns a second dummy is not read.
3. **The 90-degree sample is not shown to come from the empty context.**
   - The client routine computes yaw = atan2(+0xd4, +0xd0) × 57.2958, adds 45 for directions 4 and 7, and applies it with
     0x5788ef0 (0x32d0d58-0x32d0f6f).
   - 0x5788ef0 branches on the component's attach parent at +0xd0 (0x5788eff). That is the shape of SetWorldRotation
     (INFERRED).
   - With a real context, +0xd0 is the actor's own forward (READ above), so the mesh's world yaw becomes the actor's yaw.
     A mesh whose rest relative yaw is -90 would turn +90 all the same. The MEASURED +90 turn in actor space fits a rest
     relative yaw of -90 (INFERRED).
   - So "A gives the real facing, so no 90-degree snap" is not supported. The rest yaw is the probe's `mesh-yaw` column.
4. OnDeath's OnDeathBP call is at 0x32cfa0b (0x32cfa08 is the `mov rcx, rbx` before it).

Which candidate the files support best: **none is ready to build.**
- A is the best supported. It is the game's own reflected entry, it needs no hook and no unread offset, and the
  existing doorbell gives one graph run (2 above).
- A gives only the death state (and a facing that may not remove the snap). It runs the full kill handler with a null
  killer: the round-end risk.
- C1 removes the round-end risk but has the double graph run, 0x31c51d0, and the unread OwningSpec offsets.
- If statue-and-flinch.md is right that a Role-3 dummy takes the server animation path, no death-state write shows the
  montage.

Measure before building:
1. `GetTeamAliveCount` of the dummy's team, `NumAvatarStatesAlive`, the dummy player state's active avatar and its second
   avatar's `IsDead()`, read right after a kill as it is today.
2. `bEnableEliminationRules` read by name on the running game mode (a Blueprint default may differ from the script's).
3. The deathfacts1 columns (statue cause; `mesh-yaw` at rest; pawn+0x4f0 through the death).
4. How the respawn graph takes a second `OnDeathBP` (status counters with two event calls; not in any file).
