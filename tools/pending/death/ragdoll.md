# The dummy's death: is there a ragdoll, and what is missing

File-only notes, 2026-11-29. Nothing was launched. Only this file was written in the project. The scratch
listings are in the session scratchpad (`report-v65/death-full.txt`, `ragdoll-start*.txt`, `ondeath-ctx.txt`,
`callers.py`, a direct-call scanner).

This builds on `tools/pending/presentation2/death-presentation.md` (sections 1.3 and V2), which already walked
the client death routine. It does not repeat that walk. It adds the ragdoll start, the payload of the timer
that starts it, the per-tick undo, and a frame-by-frame reading of the two watch files.

Labels. READ means seen at the named image offset or file line. MEASURED means a number in the named log. INFERRED
means a conclusion, and its basis is given. Image offsets are image-relative (`tools/image-dis.py`).

## 0. Answer first

1. **The ragdoll does start here, and the measurements show it.** In both watched kills, the watch's `physics`
   column (`mesh.IsAnySimulatingPhysics()`, mod/probe/hit-reaction-watch.js:203) turns from 0 to 1 when the death
   montage ends. That was 613 ms after the kill hit in `logs/feel-death65b-script-2-hit-reaction-watch-collect.json`
   and 755 ms after it in `logs/feel-death2-script-6-hit-reaction-watch-collect.json`. After that the bones
   collapse:
   - the head drops from z 68.1 to about -48 to -66 cm (actor space) within about 600 ms;
   - the pelvis drops from 5.5 to about -68 cm;
   - the bones settle by about 1,300 ms, and the new dummy appears at 1,497 to 1,505 ms. (MEASURED, rows of both
     files.)
   The 45.5 cm reported as "movement in 600 ms" was the first few milliseconds of this ragdoll, not the montage.
2. **What the player saw is a body standing still for 0.6 to 0.75 s, then going limp straight down.**
   - Throughout the death montage, the bones do not move at all. In death65b the montage position runs from 0 to
     0.528 s, while head, spine, pelvis, hand and foot stay exactly at the standing pose, to 0.1 cm. One sample
     breaks this: at +39 ms the whole pose is turned 90 degrees about z, (x,y) to (-y,x), and it is back at +42 ms.
     death2 shows the same. (MEASURED.)
   - So the death animation itself is never seen. Then the ragdoll starts with no push, from a standing pose.
3. **In the original, a ragdoll after a death montage also gets no push.**
   - The timer that starts the ragdoll after the montage carries its "apply impulse" byte hard-coded to 0. The
     payload builder writes `mov byte [rbx+0x20], 0` at 0x32eb0ff (READ).
   - The impulse (death context +0xf0 × 0.1, applied through mesh virtual 0xa50) is used only on the immediate
     path. That path is taken when there is no montage, when context flag +0x11d is set, or when the montage
     length is not positive. Even then it is applied only when context flag +0x11c is set (READ 0x32d0ef9,
     0x32d1741, 0x32d1750, 0x32d2a86 to 0x32d2afb).
   - So in the original, the "ragdoll effect" after a standing death is:
     - the direction-chosen death montage, visibly animating the fall;
     - the mesh turned toward the hit;
     - then a limp ragdoll at the montage's end, the hand-off. (INFERRED from the code paths.)
4. **What is missing here (INFERRED, ranked):**
   - (a) **The montage's pose is not applied.** It is MEASURED that the pose is not applied. The cause is not in
     the files. The candidates, all tied to the fact that the dummy's death state is never written here
     (`IsDead()` false), are listed in section 3.
   - (b) **The death context is empty.** The death context is the data that picks the montage by direction
     (+0x118), turns the mesh toward the hit (+0xd0) and gives the impulse (+0xf0, +0x11c). Here it is all
     zeros, so the montage is always a "Forward" one (MEASURED: Forward01, 04, 05), and the mesh yaw becomes
     atan2(0,0) = 0 for one frame (MEASURED: the 90-degree sample).
   - (c) **The respawn cuts the ragdoll short, but the original's own graph does the same.** The 1.5 s respawn
     belongs to the range's own graph. The ragdoll then shows for about 0.75 to 0.9 s before the body is
     replaced. MEASURED here: 1,497 ms with the piece on, 1,500 ms without it, so the timing is the original's
     own.
5. **Smallest recovery: not decided by the files yet.** A probe must first say why the montage pose is frozen
   (section 5). If the cause is the unwritten death state, the game's own writer is the server's Die → OnDeath
   chain (SetDeathContext at 0x32d04de). It needs a real effect context, and the server code that called Die
   with one is not in the image. Section 4 gives the options and their stand-ins.

## 1. What makes a body go limp, and who calls it (READ unless marked)

**The ragdoll start, image+0x32d2690** (name INFERRED). Its arguments:
- rcx: the pawn;
- rdx: a pointer to the impulse vector;
- r8: a pointer to the location vector;
- r9b: the apply-impulse flag;
- the 5th argument ([rbp+0x110]): the montage, which may be null.

It does the following, in order:
1. Clears the death timer pawn+0x980 and the delegate pawn+0x988/+0x990 (0x32d26ee to 0x32d27c8).
2. On mesh pawn+0x428, calls virtual 0x690 with a 7-character name (length at 0x32d27be). By length and by the
   profile list this is SetCollisionProfileName("Ragdoll") (INFERRED). The profile list is bundle 45264 and
   DefaultEngine.ini:248, which defines Ragdoll as QueryAndPhysics, PhysicsBody, ignoring Pawn and Visibility.
3. Sets a 12-character profile on the body instance at mesh+0x480 (0x2486aa0, 0x32d2961). The candidates by
   length are PhysicsActor, Destructible and SpectreClone; which one is not decided.
4. Sets mesh+0x373 bit 4 and calls 0x5aed5d0, then mesh virtual 0x680(1) and 0x55dfe20(pawn, 1). These are not
   named.
5. **Stops here when the pawn is pending kill** (object flags bit 29, 0x32d29a8 to 0x32d2a09) **or the mesh has
   no physics asset** (mesh+0x6a8, else [mesh+0x500]+0x170; 0x32d2a1f to 0x32d2a41).
6. **Starts the physics.** It calls 0x5c36670(mesh, 1), then mesh virtual 0x5f8(1), then virtual 0x7d8, and sets
   mesh+0x9ea |= 0x20 (0x32d2a47 to 0x32d2a7f). The shape is SetSimulatePhysics / SetAllBodiesSimulatePhysics
   and WakeAllRigidBodies (INFERRED). Its only other caller is 0x32d1ef1, inside the revive routine 0x32d1cb0 (a
   direct-call scan).
7. Then one of three paths runs:
   - **If the impulse flag is set:** mesh virtual 0xa50 with (impulse × 0.1, location, bone none, true). The 0.1
     is the constant at image+0x7d75100. The shape is AddImpulseAtLocation or AddImpulse with bVelChange
     (INFERRED) (0x32d2a8f to 0x32d2afb).
   - **Otherwise, if a montage is given and its instance is still active and playing** (0x5618b20, then
     instance+0x28): for each bone index in mesh+0x1018, it extracts that bone's transform from the montage at
     the current position and at one step earlier (0x33108c0 twice). This is the hand-off of the animation's
     motion into the ragdoll (INFERRED) (0x32d2b11 to 0x32d2d04).
   - **Otherwise:** mesh virtual 0x668 with a global name and 0 (0x32d2d17 to 0x32d2d41).
8. Then the common tail:
   - stops movement ([pawn+0x438]+0x488 → 0x3280270);
   - stops all montages (0x32d9430 → 0x5615f70);
   - sets mesh+0x9f1 |= 0x40 and calls 0x57995f0(mesh, 2), a collision-enabled change (INFERRED);
   - attaches the pawn's other components to the mesh (0x57a7990).
   If physics started, it also:
   - sets a second timer pawn+0x978 with delay pawn+0x90c, on function 0x32d3e00 (not read);
   - binds a 23-character event on mesh+0x484 (0x30e0720).
   If physics did not start, it calls virtual 0x680 and, when a global is 0, virtual 0x320(1), which may hide the
   actor (not named) (0x32d2e2f to 0x32d2e65).

**Who calls the ragdoll start** (direct-call scan, READ):
- 0x32d17c5, the client death routine's immediate path;
- 0x32dfcf5, in an unnamed function starting near 0x32df990 with no stored pointer. That one is not death.
- The timer delegate, bound at 0x32d1574 (`lea rax,[rip+0x1115]` = 0x32d2690) and called when pawn+0x980 fires.

**Who does not call it** (READ):
- The server death routine OnDeath (0x32cf520 to 0x32d0720) does not. OnDeath only stops montages (0x32cfca8)
  and sets the same 7-character profile on the mesh (0x32cfcf1).
- The script bundle does not either. It has "Ragdoll" once, as a collision-profile constant (45264). There is no
  call of SetSimulatePhysics, PhysicsBlendWeight or PhysicalAnimation in it, by grep.
- No dissolve or teleport-out call was found (death-presentation.md 1.4).

**What the unpacked assets hold.** Only `runtime/inspected-assets/Spectre/Config/*.ini` and the bundle. No
montage, anim Blueprint or physics asset was unpacked, so montage lengths, anim notifies and the
ABP_SpectreCharacter_3P graph cannot be read. The object census lists `/Game/Characters/Rigging/SK_Human_3P_Physics`
(`logs/native-objects.tsv`, READ), and the ragdoll's physics asset test passed here (MEASURED: physics = 1).

## 2. The client death routine 0x32d0720, as it bears on the body (READ; earlier walk in death-presentation.md 1.3)

| step | offsets | bears on the body? | decided by |
|---|---|---|---|
| weapons, first-person, component list [pawn+0x518]+0x1b8 | 0x32d0788 to 0x32d0944 | no | null checks; pawn+0x518 must be non-null |
| reads the death context, holder or copy | 0x32d0949 to 0x32d09e7 | it supplies all the data below | holder bytes +0x32/+0x31, [holder+0x78]+0x158 → +0xb9; default-constructed when no holder |
| montage = table pawn+0x998 or +0xa58 (flag +0x119), +0x40 or +0x80 (flags +0x11a, +0x11b), index direction +0x118 → pawn+0x8f8 | 0x32d09b2 to 0x32d0a39 | yes: which death | context |
| hit effect (world object 0x308fab0) | 0x32d0a43 to 0x32d0bac | no | world has the object |
| OnPawnDeath broadcast, OnDeathBP | 0x32d0bc2 to 0x32d0d53 | indirect: the range graph respawns at 1.5 s | none |
| **mesh rotation toward the hit**: pitch and yaw from context +0xd0 (atan2 × 57.2958, constant at image+0x7d75e50), +45 degrees for some directions (image+0x7d75e34); applied with 0x5788ef0 on mesh pawn+0x428 | 0x32d0d58 to 0x32d0da0, 0x32d0f16 to 0x32d0f6f | yes | context +0xd0 (zero here gives yaw 0) |
| capsule pawn+0x320: +0x16c set to 1, a component call; when capsule +0x16d is set, pawn virtual 0x530 (a launch, INFERRED) | 0x32d0da8 to 0x32d0e2f | possibly | capsule bytes +0x16c/+0x16d |
| 0x32e8c30(pawn,0), 0x32e5e60, movement stop, 0x32d7dc0 | 0x32d0e35 to 0x32d0e69 | movement only | none |
| location for the ragdoll: pawn+0x888, or the context's impact point +0x10c when its +0x110/+0x10c test holds | 0x32d0e6e to 0x32d0ebc | the impulse location | context |
| **0x32e2390(pawn, false)**: mesh+0x100a = 1; **only when the pawn's Role is 3 and the mesh owner's Role is 3**: pawn+0x4f0 = 0 and, on an anim instance of class getter 0x355f670, instance+0x600 = 1 | 0x32d0ec5; body 0x32e2390 to 0x32e2436 | **yes, the anim instance** | **Role** (a server branch); the meaning of the three bytes is not named |
| montage path when pawn+0x8f8 is set, context +0x11d is clear and mesh pawn+0x428 is non-null; otherwise the immediate ragdoll | 0x32d0eec to 0x32d0f10 | yes | context +0x11d |
| delay = montage length (0x3310630) + rand/32767 × pawn+0x900, minimum 0.1 | 0x32d0f91 to 0x32d0fd7, 0x32d15d4 | yes: when the ragdoll starts | pawn+0x900 |
| up to three room sweeps, then Montage_Play(montage, rate 1.0, ...) on [mesh]+0x7c8 | 0x32d1080 to 0x32d153a | yes: the visible fall | mesh choice by virtual 0x7d8 (+0x420 or +0x428) |
| profile on pawn+0x428 (virtual 0x690, global name) | 0x32d153f to 0x32d1566 | collision | none |
| **binds the ragdoll start**: payload +0x08 impulse = context +0xf0 unscaled, +0x14 location, **+0x20 apply-impulse = 0**, +0x28 montage; timer pawn+0x980 | 0x32d1574 to 0x32d1678; payload builder 0x32eb0e6 to 0x32eb0f9, 0x32eb0ff | **yes: limp ragdoll, no push** | none |
| immediate path: impulse = context +0xf0 × 1.0 (or max(1 - x, pawn+0x550)), flag = context +0x11c | 0x32d1733 to 0x32d17c5 | yes | context +0x11c, +0x11d |
| camera and spectator, only for the local viewed pawn | 0x32d17ca onward | no (dummy) | 0x32c0cd0 |

No net-mode test, and no Role test except the one inside 0x32e2390 (READ in the listing; the full-routine
check is in death-presentation.md V2). No console variable or gore setting was found on this path. Two
thread-local "once" guards (0x32d0ee0, 0x32d0f85) protect static initializers and are not settings.

**The death multicast body 0x31bec60** (death-presentation.md section 3, READ there) does not touch the victim's
body. It drives the HUD kill feed, the controller's broadcast and `BP_InformAboutKill`. It has no physics.

**The server's OnDeath 0x32cf520** also does not start physics. As it bears on the body, it:
- stops montages and sets the 7-character profile on the mesh;
- calls 0x32e2390 twice (0x32cf5e4, 0x32cf956);
- builds the context: +0xd0 and +0xf0 from the effect context's origin (context virtual 0xa0 at 0x32d01cc)
  against the pawn's root transform, and +0x118 from two dot products (0x32d0341 to 0x32d0448);
- stores it with SetDeathContext 0x31938b0 (0x32d04de).
Only then does `IsDead()` become true.

## 3. Why it looks wrong here

MEASURED, from the two watch files:

| ms after kill hit | montage (pos) | physics | head (actor space) | pelvis |
|---|---|---|---|---|
| 0 | none | 0 | -3.2, -2.9, 68.1 | -8.6, -7.5, 5.5 |
| 39 | Forward01 (0) | 0 | 2.9, -3.2, 68.1 (turned 90 degrees) | 7.5, -8.6, 5.5 |
| 42 to 554 | Forward01 (0.016 to 0.528) | 0 | -3.2, -2.9, 68.1 (unchanged) | unchanged |
| 613 | ended | **1** | unchanged | unchanged |
| 692 / 896 / 1217 | none | 1 | 17.8, 3.9, 62.7 / 4.4, 3, 24.8 / -104.8, -44.3, -66.8 | ... / -16.7, -17, -31.1 / -42.9, -32.7, -70 |
| 1492 | none | 1 | -114.3, -48.9, -47.8 (settled) | -55.7, -38.2, -68.1 |
| 1609 | weapon-draw | 0 | the new dummy | |

(death65b. death2 is the same, with Forward05, physics from 755 ms and the new dummy at 1,505 ms.) On the new
pawn, the weapon-draw montage does move the bones (head z 39 to 70, MEASURED), so this anim Blueprint does
show montages on a fresh pawn.

What the files say about the cause:
- **The death state is never written.** Nothing here calls SetDeathContext. So the avatar's and the pawn's
  `IsDead()` stay false after the death, and pawn `IsDead` is avatar `IsDead` (READ 0x36c6aae). That this
  matters is INFERRED: it follows from 1.2 of death-presentation.md and from no OnDeath having run (MEASURED
  ver60 counts). The adapter reads `dummy.bIsDead` (mod/restore-local-dummy-lifecycle.js:17), not `IsDead()`.
  The native image calls IsDead (0x3193cb0) from 85 sites (direct-call scan), so every one of them treats the
  dummy as alive.
- **The pawn's tick undoes the routine's anim switch.** The pawn's tick (0x32dec00, stored in the pawn table at
  image+0x768daa0) calls 0x32e2390(pawn, !IsDead) on one of its branches (0x32dedc4 to 0x32dede1, READ). With
  `IsDead()` false, that puts back what the death routine's 0x32e2390(pawn, false) changed, presumably every
  tick (INFERRED).
- **The dummy is probably on the server branch.** It is probably Role 3 here (INFERRED: configure-native-local.js
  lowers only the local bodies), so 0x32e2390 takes the Role-3 branch and writes the anim instance's +0x600. In
  the original, the dummy on a player's screen was a remote client copy (Role 1), and that branch was skipped
  (INFERRED: the game was played on dedicated servers).
- **Candidates for the frozen pose (INFERRED, not decided):**
  - (i) the anim graph blends the death slot only while the pawn reads as dead (IsDead false here);
  - (ii) the Role-3 write to instance+0x600, or the mesh+0x100a write, stops pose evaluation while the montage
    clock still runs. This would be a server-side optimisation that a client never runs;
  - (iii) the per-tick undo above.
  Any one of them fits the data: the montage clock runs while the pose stays exactly at the static rest pose.
- **The direction is lost because the context is empty.** The 90-degree sample at +39 ms is the routine's own
  mesh rotation applied from a zero vector (yaw 0 instead of the mesh's rest yaw; that the rest yaw is -90 is
  INFERRED from the rotation seen). Something puts the mesh back by +42 ms; what does is not in the files.
- **Would the original range have shown a ragdoll in the time?** Yes. The 1.5 s respawn is the range's own
  graph (the same with the piece off, MEASURED). The ragdoll timer fired at 0.61 to 0.76 s here, so about 0.8 s
  of ragdoll is seen, in the original as here.
- **The dummy compared with a player pawn.** It is the same native routine. It uses the same anim Blueprint
  (MEASURED anim instance `ABP_SpectreCharacter_3P_C`), and the physics asset test passes. The class overrides
  OnDeathBP with its respawn graph (MEASURED in death2 status 4: "the override"). The only difference found is
  the Role (above). Nothing gives the dummy its own ragdoll rule.

## 4. Recovery: what the files allow

The files cannot yet decide a recovery. The probe in section 5 comes first, because the frozen pose has three
candidate causes and only one of them is fixed by the death state.

If the probe shows the death state is the cause, **the game's own writer is Die → OnDeath**, which writes the
context and makes `IsDead()` true. The client routine, which the bridge already calls, then reads a real
context. Two entries exist:
- **(A) Through the pawn's 8-character BlueprintCallable function `^AAQF9Ig5ryf5ZfIXkbdqW+80-`** (float, FGameplayTag&;
  thunk 0x36c4040). It makes an effect context from the pawn's own ability system and calls Die with no killer
  and no causer (death-presentation.md 1.2).
  - It can be called from a JavaScript adapter (BlueprintCallable; reachable by hashed key, INFERRED) or from the
    bridge.
  - The stand-ins are the caller and the moment, plus a context with no origin or hit. The death state becomes
    true, but the direction stays zero, so it is still Forward and the yaw is still wrong.
- **(B) The bridge calls Die (0x32cf3e0) with the killing execution's own effect context, the shooter's avatar,
  the weapon and the tags.** This gives the real direction, impulse and turn.
  - The stand-in is only the caller. The server code that called Die is not in the image
    (death-presentation.md 1.5).
  - What is missing for (B) is a place where the bridge can take the killing execution's effect context. The
    attribute callback the adapter uses gives only (value, previous).
- **Both need the following:**
  - CanDie passes only when the dummy pawn is Role 3, which is not measured.
  - Order: Die first, then the existing client call. On a network, the server ran OnDeath and then each client
    ran the client routine.
  - OnDeathBP is then called twice, once by OnDeath (0x32cfa08) and once by the client routine (0x32d0d53). The
    bridge's existing doorbell on the dummy class's OnDeathBP must pass only one, and that is a named stand-in.
  - The v59 adapter's own `BP_InformAboutKill` call must go, because the death multicast makes it.
  - OnDeath stops montages before the client routine plays one. Running both halves on one pawn is something the
    original never did.
  - The bridge writes heap objects only. Nothing above needs an image write.

If the probe shows cause (ii), the death state alone will not fix the pose. The Role-3 branch of 0x32e2390 is
then the difference, and the files do not show a game-owned way around it.

## 5. What a probe should read (on the dummy, before the kill and at +0, +40, +100, +300, +600 and +900 ms)

| fact | object | expected in the original (INFERRED) |
|---|---|---|
| `IsDead()` (pawn) and `AvatarState.IsDead()` | dummy, its avatar | true from the death on; here expected false |
| `GetLocalRole()` / Role byte +0x114 | dummy pawn, its mesh's owner | 1 on a client; here probably 3 |
| bytes mesh+0x100a, pawn+0x4f0, anim instance+0x600, and the anim instance's class | dummy, mesh pawn+0x428, `mesh.GetAnimInstance()` | after the death 1 / (server only) 0 / (server only) 1; watch whether the tick resets them |
| `GetAnimInstance().Montage_GetPosition(m)`, `Montage_GetBlendingWeight` / `GetSlotMontageGlobalWeight` and `Montage_IsPlaying` | the anim instance, the death montage | weight about 1 during the montage; here suspected 0 |
| `mesh.GetPlayRate()`, `bPauseAnims`, `VisibilityBasedAnimTickOption`, `bNoSkeletonUpdate`, `bEnableUpdateRateOptimizations` | the dummy's mesh | animation evaluated |
| `GetPlayLength()` of the chosen montage, pawn+0x900, pawn+0x90c, pawn+0x980 timer remaining | montage at pawn+0x8f8, the pawn | ragdoll at the length plus a random share |
| `mesh.K2_GetComponentRotation()` / `RelativeRotation` at +0, +40 and +42 ms | the dummy's mesh | turned toward the shot and kept |
| `IsAnySimulatingPhysics()`, `GetCollisionProfileName()` (expected "Ragdoll"), `GetPhysicsAsset()` | the dummy's mesh | Ragdoll, simulating from the timer |
| death context: [[avatar+0x6d8]+0x380] bytes +0xa0, +0x118 to +0x11d; vectors +0xd0, +0xf0, +0x10c | the avatar's state holder | dead, a real direction, non-zero vectors |
| ProcessEvent count of `OnDeathBP` per kill, and the time of the next dummy | the dummy class | one, about 1.5 s |

## Second reading (2026-11-29, file-only)

Re-derived by a second reader from the image, the watch files and the code. Scratch: report-v65/watch2.py, report-v65/callers.py, report-v65/tick2.txt.

Confirmed:
- MEASURED (logs/feel-death65b-script-2-hit-reaction-watch-collect.json, own reader watch2.py): first row with hp 0 at ms 13461; `physics` 0 -> 1 at +613; montage-at 0 -> 0.528 over +39..+554 with head (-3.2,-2.9,68.1) unchanged; +39 row has head x/y swapped (2.9,-3.2), back at +42; last dead-pawn row +1492 head-z -47.8, pelvis-z -68.1; pawn 1 first row +1497. death2: physics at +755, pawn 1 at +1497, pawn 1 head-z 80.3 -> 69.3 under montage 1.
- READ image+0x32eb0ff `mov byte [rbx+0x20],0` in the timer payload.
- READ direct calls of 0x32d2690 only at 0x32d17c5 and 0x32dfcf5; 0x32d1574 `lea rax,[rip+0x1115]` = 0x32d2690 (the delegate).
- READ 0x36c6aae: the exec thunk reads [pawn+0xc50] and calls 0x3193cb0 (pawn IsDead = avatar IsDead).
- READ 0x32d0ec5: `xor edx,edx; call 0x32e2390` in the death routine.

Corrected:
- 0x32e2390 (READ 0x32e2390-0x32e2436): mesh+0x100a = !arg is written for every Role whenever the mesh exists. pawn+0x4f0 = arg only when pawn Role (+0x114) == 3. anim instance (mesh+0x7c8)+0x600 = !arg additionally needs the mesh owner's Role (mesh+0xa8 -> +0x114) == 3 and the instance IsA the class returned by 0x355f670. So the original Role-1 copy also had mesh+0x100a written by the tick: the Role-3 branch is not the main difference. IsDead is (INFERRED).
- The pawn tick does not always call 0x32e2390(pawn, !IsDead) (READ 0x32dec77-0x32dede1). There are three paths, chosen by an object at [vfunc+0x170 result]+0x688, its class (0x366d9b0, IsA check) and its byte +0x438:
  - Object missing, not of that class, or byte 0: call with !IsDead (avatar null counts as dead).
  - Object present with the byte set and pawn Role 3: if 0x32e6580(pawn) is false, a visibility path. When dead it passes 1 while [pawn+0x4f4] is above a threshold and 0 after. When alive it passes 1 unless 0x25d72a0 and the other checks say otherwise.
  - Object present with the byte set and Role not 3: no call at all.
  Which path runs here, and which ran in the original client, is not in the files.
- 0x32e2390 has six direct callers, not two: 0x32c0a9f, 0x32cf5e4, 0x32cf956, 0x32d0ec5, 0x32deda4 and 0x32dede1 (READ, callers.py). Any of them can rewrite the bytes after the death routine.
- The dummy's bones never moved before the kill either. MEASURED: the 6 pawn-0 rows in the 12.5 s before the kill all have head-z 68.1, the watch records only changes over 0.5 cm, and the montage was -1 in every row. A frozen pose during the death montage therefore does not by itself show that the death state did it. The new dummy's spawn montage does move its bones (MEASURED), so montages can drive this skeleton.

Still open:
- Not re-derived by this reader: the 8-character BlueprintCallable kill function (A), CanDie needing Role 3, OnDeath writing SetDeathContext at 0x32d04de, and the yaw routine at 0x32d0d58.
- The probe should also read the tick's path selector: the object at [pawn->vfunc 0x170]+0x688, its class name, its byte +0x438, and 0x32e6580(pawn). It should also read the three bytes every frame, which the note already proposes.
- The frozen pose has three candidate causes, all unmeasured: IsDead false, the anim-instance byte, or an anim-update setting on the dummy's mesh.
