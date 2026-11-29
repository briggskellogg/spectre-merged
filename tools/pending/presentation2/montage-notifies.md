# Ability montage notifies in standalone: where they come from, and whether the montage plays

File-only notes, 2026-11-28. Nothing was launched. Only this file was written; scratch scripts were in the session
scratchpad. This builds on `tools/pending/presentation/animations.md` (items 1, 2, 20) and does not repeat it.

Conventions. Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`, and a bare number
is a line in it. Image = `runtime/client-image.bin`, offsets are RVAs read with `tools/image-dis.py`; pointers in
the image's data are absolute with base 0x7ff7831e0000 (PE header, same base as
`tools/find-saved-native-references.py`). "op" = an instance of the native montage operation. Every claim is marked
READ (file and line, or image offset), MEASURED (a named run's log) or INFERRED (with the evidence).

## 0. Answer, most important first

1. **The notify does not come from the anim instance.** The native operation fires `OnAnimNotifyEventExecuted` from
   its own fixed-tick clock. When it is configured, it copies the 1P montage's notify events and keeps the ones
   named in `RelevantNotifies`. On each simulation step it works out the montage time from the step it started
   on, and broadcasts the delegate for every kept notify that time has just passed. Whether a mesh plays the
   montage makes no difference to this (READ, section 2).
2. **No role, net-mode, locally-controlled or dedicated-server test sits on that path.** The broadcast routine
   tests only that a start step has been recorded (op+0x258 != -1). The one role-like test on the way decides who
   records the start step. It reads "op+0x32 or op+0x31 or the history group's +0xb9", and a standalone holder
   with authority passes it, as a server and the owning client do (READ, section 3). There is no RPC and no
   multicast in the routines read. The operation is predicted the same way everywhere (READ for the routines
   listed, INFERRED for the whole class).
3. **Notifies do arrive in standalone.** In three ability families the only way into the next state is the
   notify listener, and that next state was measured to run:
   - thrown grenades: `TP_ProjectileThrowState`, entered only from 11318-11324; the Splinter projectile spawned
     104 ms after left release;
   - placements: Hex Barrier and Morrgen's trap commit only inside the notify callback, 14921-14930; commit = 1
     and the actors appeared;
   - Dupe: `DetermineSpawnPoint`, entered only from 17981-17982; the clone appeared.

   This is MEASURED, joined to the READ transitions (section 4).
4. **Adrena-Link's missing 'InjectRemove' is not shown to be a standalone gate.** In both runs the probe ended
   the ability by pressing the next slot key. That came 6.95 s after the ability's group began (sounds1 and
   barrier2: group entered at walk 7408/7409, next slot key at 14354/14355). The run's own timer says the notify
   time is more than 5.4 s into the montage (section 5), and nothing read rules out that it is more than 6.95 s.
   The most likely explanation is that the notify time was never reached (INFERRED). One read in the game
   settles it (section 7).
5. **The montage does play on a mesh, with no role test before `Montage_Play`.** The same per-frame routine is
   called from the fixed-tick callback and from a second callback. It plays `Montage1P` on the 1P anim instance or
   `Montage3P` on the 3P one, chosen by an owner-pawn virtual call (READ 0x3377380..0x337803d). The reload
   montage uses this same native class (`ReloadAnimOperation` is a `Pawn1P3PMontageOperation`, 21528-21530), and
   it was seen on Mesh1P (MEASURED `logs/reload-fidelity-v38b.txt`, per animations.md item 3). So the class plays
   montages in standalone. No ability montage has been sampled yet.
6. **One real difference in standalone, in presentation only:** in the per-frame routine, an authority
   operation (op+0x31) gets a correction tolerance of 0. It forces the mesh montage's position to the operation's
   clock whenever the two differ at all. A non-authority operation (the owning client) corrects only past a
   tolerance or under a mode test (READ 0x3377d37..0x3377d5e and 0x3377f38..0x3377f64). This could show as a
   stutter, or as anim-notify effects inside the montage firing twice, because a forward correction also triggers
   the skipped notifies on the anim instance. That last point is INFERRED and not measured. It does not affect
   `OnAnimNotifyEventExecuted`.
7. **Repair: none for the notify path.** The game's own routine already does what a stand-in would do. What to
   record before deciding anything is in section 7. A repair is described only for the presentation difference
   in item 6, and only if a measurement shows it.

## 1. The native classes and their tables (READ)

- Script wrappers (73926-74040): `Pawn1P3PMontageOperation extends USpectreState1P3PMontagePawnOperation`; it adds
  only listener helpers. `onFirstPersonAnimTimerFinished` binds `OnAnimMontageFinished` and `onAnimEventExecuted`
  binds `OnAnimNotifyEventExecuted` (73935-73940). `Item1P3PMontageOperation` and `Mesh1P3PMontageOperation`
  override `CanRunOperationLocallyBP` with `Montage1P !== null` and then call the native rule (73986-74013).
- The reflected thunks of `SpectreState1P3PMontageOperation` (`logs/native-symbols.tsv`, names encrypted):
  - 0x3767310 (0x40 bytes of parameters, the configuration struct) calls the virtual at +0x3a8: `ConfigureMontages`.
  - 0x3767230 and 0x3767150 (1 byte each) call +0x3b0 and +0x3b8: the two `SetStopMontagesOn...` setters. Their
    bodies (0x33760d0, 0x3376140) jump out of the saved image (`mov r9,[rip+..]; jmp [r9+..]`), so they cannot be
    read.
  - 0x3766f30 returns a float from 0x33761b0, the time of the start step (INFERRED: `GetMontageRelativeStartTime`).
  - 0x3767110 returns a 12-byte name from 0x3378740, the section that contains the current time (INFERRED:
    `GetCurrentSectionName`).
  - 0x3766f60 (name in, float out; INFERRED: `GetAnimNotifySeconds`).
  - 0x3766ee0 and 0x37670f0 jump out of the image.
- Function tables found in `.rdata`. All four share slots 0x360-0x3b8, and the subclasses differ only in slot
  0x3c0, the routine that finds the anim instances:

  | table | slot 0x3c0 | variant (INFERRED from what 0x3c0 reads) |
  |---|---|---|
  | 0x769d6c8 | (shared parent) | `USpectreState1P3PMontageOperation` |
  | 0x776cff8 | 0x33789d0: the item held by the state (+0x2a0) or the offhand/holster item by op+0x428, then the item mesh (+0x3b0) | item |
  | 0x776d3c0 | 0x3378960: pawn = state+0x2a8, meshes pawn+0x420 and pawn+0x428 | pawn |
  | 0x776d7b8 | 0x3378ad0: op+0x430 (the operation's `SkeletalMeshComponent`) | mesh |

- Base operation slots. In the plain-operation table 0x769cbb0, slots 0x370-0x390 each look up a function by an
  encrypted name and call `ProcessEvent` (slot 0x230): 0x33701c0, 0x3370230, 0x33702a0, 0x3370310, 0x3370380. These
  are the five Blueprint/script events. Their order is INFERRED from the declaration order of the reflected
  `On...OperationBP` names: Construct, Configure, Start, Stop, CleanUp. The montage operation overrides four of
  them. Each override calls the base first:
  - 0x378 Configure, 0x3375350: finds the anim instances (slot 0x3c0, into op+0x2a8 and op+0x2b0) and registers
    three callbacks on the owning state (op+0x108). They go on the state's lists at +0x198 → 0x33758e0, +0x240 →
    0x3375ab0 and +0x228 → 0x3375d40 (the function pointers are written at 0x337540c, 0x33754e2, 0x33755b4).
  - 0x380 Start, 0x3375610: if G (section 3), writes the current step through [op+0x260] as the start step and
    marks it dirty (op+0x268). It also writes the start position op+0x1e0 through [op+0x288]. op+0x1fc is always
    set to the current step.
  - 0x388 Stop, 0x3375700: if G, writes -1 through [op+0x260]. op+0x1fc is set to -1.
  - 0x390 CleanUp, 0x3375780: removes the three callbacks (0x1a28410 on state+0x240, +0x198 and +0x228).
  - 0x3a8 ConfigureMontages, 0x3375df0: copies the 0x40-byte configuration to op+0x198 (0x3376060), then sets up
    the timing and the notify list (0x3376240, section 2).
- Configuration fields inside op, INFERRED from how the code uses them:
  - +0x198 `StartSectionName`
  - +0x1a4 start time
  - +0x1ac `PlayRate` (multiplies elapsed time, 0x337848b)
  - +0x1b0 `bStopMontagesOnOperationStart` (stops other montages before playing, 0x3377648)
  - +0x1b1 `bStopMontageOnCompletion` (no replay after the end, 0x337745a)
  - +0x1b8 `RelevantNotifies` (an array of 12-byte names, the filter at 0x33818fa)
  - +0x1c8 `Montage1P`, +0x1d0 `Montage3P`
- Delegates: three multicast delegates at op+0x168, +0x178 and +0x188, set up and cleared together
  (0x33748c9-0x337498b). They are broadcast only through 0x1ab5470, which takes a delegate and its parameters
  (INFERRED: `ProcessMulticastDelegate`). There are exactly three broadcast sites in 0x3374000-0x337a000:
  - op+0x168 with a notify name, in the fixed-tick callback (0x3375a0b): **`OnAnimNotifyEventExecuted`**
  - op+0x188 with a section name, in 0x33780d0 (0x33782ec): INFERRED `OnMontageSectionFinished`
  - op+0x178 with no parameter, when the time equals the end time and the montage does not loop (0x3378325):
    INFERRED `OnAnimMontageFinished`

  The names are INFERRED from the parameter each one carries and from the script's three delegates.

## 2. How a notify reaches `OnAnimNotifyEventExecuted` (READ)

1. **Filter, at configuration (0x3376de5-0x3376e14).** op+0x2c8 is assigned a copy of `Montage1P`'s notify events
   (montage+0x88, the anim sequence's `Notifies`; 0x332bca0 is an array copy). 0x3381860 then removes every entry
   whose `NotifyName` (entry+0x40) is not in op+0x1b8 (`RelevantNotifies`). The entries are 0xc8 bytes each.
   Only the 1P montage's notifies are used, so `Montage3P` plays no part in the notify. Names are compared as
   whole 12-byte names (0x3381940-0x338194f).
2. **Clock, each simulation step: the callback on state+0x198, 0x33758e0.**
   - Returns at once if op+0x258 == -1, meaning no start step was recorded (0x33758e6). That is the only test.
   - time = 0x3378440(op, now), where now comes from 0x2256040(op). 0x3378440 gives
     (now - start time from 0x33761b0) × `PlayRate`, from the start position. It loops when the start section
     loops (op+0x1ec), walks the sections otherwise, and clamps at the end (op+0x1e4 and op+0x1e8). The time is
     stored in op+0x1dc.
   - Calls the presentation routine 0x3377380 (section 6).
   - If the time differs from the previous one (*[op+0x288]): for each kept notify, its trigger time is its
     linked time (by link method entry+0x19, from +0x1c, +0x20, +0x24) plus entry+0x34. If time >= trigger and
     time - trigger < |time - previous|, it broadcasts op+0x168 with the notify's name (0x3375990-0x3375a1f).
   - Calls 0x33780d0(previous, time): this broadcasts section ends (op+0x188) and the finish (op+0x178).
   - Writes the time back through [op+0x288] and marks it dirty (0x3375a5b-0x3375a9b).
3. **The other two callbacks do not broadcast.**
   - 0x3375ab0 on state+0x240: resolves the canonical holder when not G, recomputes the time, and calls the
     presentation routine if the step argument is not before the start step. It also builds a formatted string
     (0x38319d0), which looks like a debug draw.
   - 0x3375d40 on state+0x228 (step argument): sets op+0x1f8 and calls the presentation routine. INFERRED from the
     step argument to be the rollback or restore path.

   Which state list is the fixed tick and which is interpolation is INFERRED from the contents of the
   callbacks. I did not find where the state calls those lists.
4. **The anim instance is not involved.** Nothing on this path reads the anim instance's notify queue or binds
   to `OnPlayMontageNotifyBegin` or similar. The ability system's montage replication is not called either: no
   call into the 0x24fxxxx `AbilitySystemComponent` montage entries appears in any routine read here.

## 3. Every condition met on the way, and what standalone does with it (READ, roles from the brief)

| where | test | standalone |
|---|---|---|
| 0x33758e6 (fixed-tick callback) | op+0x258 != -1 (start step recorded) | set if G at Start (next row) |
| 0x337561e-0x337564e (Start), 0x337570e (Stop), 0x3375aba (second callback), 0x3375d4f, 0x33761ba (start-time getter), 0x33757e0 (CleanUp) | **G = op+0x32 \|\| op+0x31 \|\| [[op+0x78]+0x158]+0xb9**; when G is false the canonical holder copy (op+0x38 via 0x3767650) is used instead | op+0x31 is the authority byte of a holder (`tools/LocalAimTrace.h` 22-26, `tools/LocalRangeBridge.cpp` 177), +0x32 is the local-holder byte, and the group's +0xb9 is the byte the bridge sets to 0 (`tools/LocalRangeBridge.cpp` 694). The player's ability holders carry authority (READ bridge 175-182; animations.md 1.1), so G is true: the same branch as the server (authority) and the owning client (local). INFERRED: a ShootingRange dummy's ability machines, if they run any, also have authority. |
| 0x3377398-0x33773ac (presentation) | state+0x2a8 (the owner pawn) not null; otherwise stops both montages and clears the anim instances | the pawn exists |
| 0x337743e-0x3377489 | both anim instances found; `bStopMontageOnCompletion` and time at the end → do not replay | normal |
| 0x33774c2, 0x3377518 | owner pawn virtual +0x7d8 picks 1P (true) or 3P | INFERRED `IsFirstPerson`; the reflected `IsFirstPerson` thunk 0x36c70a0 jumps out of the image, so this is not confirmed |
| 0x3377d37-0x3377d5e | correction tolerance = 0 if op+0x1f8, or state+0x2d6, or **op+0x31**; otherwise a constant | authority → 0 (item 6 in section 0) |
| 0x3377f38-0x3377f64 | **op+0x31** set → always write the montage position; else only when 0x2256730(op) == 6 and the difference exceeds 0x2255ec0(op) | authority → always |
| 0x3378340 (anim instance of a mesh) | mesh+0x7c8 (anim instance) or its creation, unless mesh+0x9e8 == 2 | normal |
| 0x5615b10 (INFERRED `UAnimInstance::Montage_Play` from its body: montage, length > 0, slot check 0x562e790, instance+0x30) | engine | normal |

No `GetNetMode` (0x55e00b0), no actor role byte (+0x114), no "locally controlled", no "is cosmetic" and no RPC was
found in any routine listed above (READ: their call targets were listed and none of these is among them).
0x3375610 calls vslot 0x170 and 0x2255f40 for the step number, nothing else. Routines not read: the two setters
outside the image, and the state's own dispatch of its callback lists.

## 4. Evidence that notifies arrive in standalone (MEASURED joined to READ)

- **Thrown grenade.** `TP_ProjectileThrowState` (11417) spawns the projectile. The only way into it is
  `transitionTo('ThrowProjectile')` inside the `ThrowAnim.OnAnimNotifyEventExecuted` listener (11318-11324). It is
  the only `'ThrowProjectile'` transition in that state machine; the other is at 16334, the puck's. The release
  state's own comment reads "passes the time before the 'SpawnProjectile' anim notify" (11395). MEASURED
  `logs/feel-barrier2-kit-three-Sponsor_Soldier.json`, slot 0: left released at 1604, `GAP_Soldier_Splinter_C` at
  1708. The same holds for the Swarm Grenade, Morrgen's grenades and Dead Zone (`JSGA_ThrowProjectile` chains,
  projectiles present in the same files).
- **Placement.** In `PlaceObject_PlaceStateGroup`, `commitAbility()` and `transitionTo('Place')` are only in the
  `onAnimEventExecuted` callback (14921-14930; the module has no other commit, per the awk listing of
  14400-15200). MEASURED: `logs/feel-barrier1-kit-barrier-Sponsor_Guardian.json` slot 0 (Hex Barrier,
  `JSGA_PlaceObject`): commit 1, `BP_Medic_Shield_TS_C` and 4 sections. `logs/feel-barrier2-kit-three-Sponsor_AreaControl.json`
  slot 2 (the trap, `JSGA_PlaceObject`): commit 1, the trap actors.
- **Dupe.** `USpawnBotSM` reaches `DetermineSpawnPoint` only from the `'SpawnClone'` notify listener
  (17981-17982). It sets `bStopMontagesOnOperationStart = false`, as Adrena-Link does. MEASURED
  `logs/feel-kits1-kit-fix-Sponsor_AugmentedReality.json` slot 1: `BP_SpectreClone_C` appeared.
- The abilities that "do nothing" are not explained by this path. Twin Mend's heal-other never enters
  `HealTargetState`: FIRST-PRINCIPLES.md 411 says "its transition is gone", and the barrier1 slot 1 record shows
  commit 0. Glare Burst, Wave Scan and Patches stop at stripped server spawns (FIRST-PRINCIPLES.md 411, 461, 507,
  508, 513).

## 5. Adrena-Link, what the runs show (MEASURED, READ)

- Chain (READ):
  - The group `AdrenalineStimAnimationGroup` configures `HealAnimation` with `RelevantNotifies = ['InjectRemove']`
    and `bStopMontagesOnOperationStart = false`. Its listener plays `InjectRemoveSound` (17567-17579), a
    `ManualOneShot` that plays at most once (74821-74829). `onExitGroup` plays it again (17596-17597).
  - The group holds `AdrenalineWaitForInjectState` (initial) and `ApplyAdrenalineState`. Both run timers set to
    `LibSpectre.GetNotifyTriggerTimeForMontage(AdrenalineUseMontage1P, 'AnimNotify_StimInjected' / 'AnimNotify_InjectRemove')`
    (17650-17653, 17686-17690). They do not listen to the operation.
  - The heal effect's duration override is the InjectRemove time (17690). The group's `HealTimer` is
    `AdrenalineApplicationDuration` (17594), 11.0 by script default (17777); the Blueprint may override it.
- Runs: sounds1 (`logs/feel-sounds1-kit-census2-Sponsor_Soldier.json`, slot 1) and barrier2
  (`logs/feel-barrier2-kit-three-Sponsor_Soldier.json`, slot 1). MEASURED:
  - the lifetime cue at 7408 / 7409 (the group entered, so the montage starts here, INFERRED);
  - Healing added at 8508 / 8509 (`ApplyAdrenalineState` entered, so the StimInjected time is about 1.1 s);
  - Healing still on at 13903 / 13905;
  - the next slot key at 14354 / 14355;
  - the only `S_Soldier_Stim_Inject_Remove_1P` request at 14511 (census-sounds1.md line 281).
- What follows (INFERRED, from the above):
  - `ApplyAdrenalineState`'s timer had not run out 5.4 s after it started, so the InjectRemove time T is more than
    5.4 s.
  - The operation's notify would fire about T after 7408, assuming play rate 1, start at the montage's beginning
    and no looping section.
  - The ability was ended 6.95 s after 7408. So if T > 6.95 s the notify could not have come, and the observation
    is the probe's doing.
  - If 5.4 s < T < 6.95 s, or the name does not survive the filter, or a looping section holds the time before
    T, then it is something else. All of these would also have happened in the original game: the clock and the
    filter run the same way on client and server, and G is true in standalone.
- Naming caution (READ): the filter compares `NotifyName` with 'InjectRemove'. The script's own time query uses
  'AnimNotify_InjectRemove' (17688), the `AnimNotify_` + name form. A plain notify called `InjectRemove` would
  match both. How `GetNotifyTriggerTimeForMontage` compares names is native and was not read.

## 6. Does the montage play? (READ, with one MEASURED analogue)

- The presentation routine 0x3377380, called from all three callbacks (0x3375921, 0x3375b54, 0x3375dd5):
  - picks the anim instance and montage by the owner pawn's +0x7d8 and stops the montage on the other instance
    if it differs (0x33774bc-0x337750d);
  - stores the choice in op+0x2b8 / op+0x2c0;
  - if the montage has no active instance, stops other montages when op+0x1b0 is set (0x3377648-0x33777e8), then
    plays it with `Montage_Play(instance, montage, rate (0x33786f0), 0, start time, false)` (0x3377817-0x3377836);
  - then compares the instance's position (instance+0x128) with the operation's time and corrects it. Moving
    forward triggers the skipped notifies: the montage's virtual +0x2a8 gathers them and 0x5614f80 is called for
    each (0x33778e1-0x3377928, 0x3377ed0-0x3377f22).
- Roles: none before `Montage_Play`. The only authority tests are the correction ones in section 3, rows 6 and 7.
  So the montage plays in standalone (INFERRED from READ). The analogue is MEASURED: the reload montage played on
  Mesh1P in v38b and v40a, and it goes through this same native class.
- The mesh variant needs op+0x430 (`MeshAnimOperation.SkeletalMeshComponent = ...`, 11308). The item variant
  needs the state's item (+0x2a0) or the pawn's +0x630 or +0x5c8, chosen by op+0x428
  (`bAnimateOffhandEquippedItem`, 17583).
- So the gate question (3) has an answer: no gate stops both; nothing found stops either. What standalone changes
  is how hard the mesh is kept in step (section 0, item 6).

## 7. What a probe must record before any repair

All script-side reads, in one Adrena-Link activation held **at least 14 s** with no other key pressed. The kit
walk's 7 s slot is too short for this. Result labels are plain words.

1. Once, at activation:
   - `LibSpectre.GetNotifyTriggerTimeForMontage(ability.AdrenalineUseMontage1P, 'AnimNotify_InjectRemove')` and
     the same for `'AnimNotify_StimInjected'`;
   - `ability.AdrenalineUseMontage1P.GetPlayLength()`;
   - `ability.AdrenalineApplicationDuration`;
   - on the operation (`sm.AdrenalineAnimationGroup.HealAnimation`, the machine found the way
     `mod/probe/kit-abilities.js` finds machines): `MontageConfiguration.RelevantNotifies`,
     `GetAnimNotifySeconds('InjectRemove')` (zero or failure means the filter dropped it),
     `GetMontageSectionIndex` / `GetMontageSectionStartAndEndTime` for the first sections, and
     `IsAuthority()` / `IsLocalStateHolder()`.
2. Listeners, added the way the script adds them (`op.OnAnimNotifyEventExecuted.Add(owner, fn)`), on
   `HealAnimation`, `OnAnimMontageFinished` and `OnMontageSectionFinished`: the time since activation and the
   name for each broadcast.
3. Every 100 ms:
   - the state machine's active state name;
   - `HealAnimation.IsMontageCompleted()` and `GetCurrentSectionName()`;
   - `pawn.Mesh1P.GetAnimInstance()`: `Montage_IsPlaying(Montage1P)`, `Montage_GetPosition(Montage1P)`,
     `GetCurrentActiveMontage()`.
4. Optional, a bridge read with no writes, on the same operation (its address is the script object's native
   pointer): op+0x258 (start step), op+0x1dc (time), *[op+0x288] (previous time), op+0x2d0 (count of kept
   notifies), op+0x31, op+0x32, op+0x2b8, op+0x2c0.

Verdicts:
- (a) The listener fires at about T: there is no gate. Close the item in census-sounds1.md as a probe artefact,
  and lengthen the kit walk's Adrena-Link hold.
- (b) The time stops below T (a looping section) or the count of kept notifies is 0: the game's own behaviour,
  the same in the original, so nothing to restore.
- (c) op+0x258 stays -1 or the time does not advance: a real fault, then look at the state's callback dispatch.
  Nothing read predicts this.

For item 6 of section 0 (presentation only): while a grenade is thrown and the Hex Barrier is placed, record on
every rendered frame `Montage_GetPosition` of the 1P anim instance for the operation's `Montage1P`, and count the
frames where it steps backwards. Also count the anim-notify effects inside the montage. `JS_AnimNotify_TriggerMontage`
(78618-78632) already left one `AN_CameraShake_Medium_1P_Montage` record in sounds1 (census-sounds1.md line 209),
so count `Montage_Play` calls for that montage per placement: two would mean double firing.

## 8. Smallest repair, by case (game code first)

- Notify path: **none**. The routine that broadcasts is the game's own and has no standalone gate. A script
  stand-in that broadcasts the delegate at the notify time would duplicate 0x3375990-0x3375a1f and would be a
  recreation. Do not build one unless verdict (c) is reached.
- If verdict (a): only the probe changes (hold Adrena-Link past T). This needs a change to
  `mod/probe/kit-abilities.js`, which I was told not to edit. The change: for the `AdrenalineStateMachine` slot,
  keep the ability active (no other slot key) until `IsMontageCompleted()` or 14 s, whichever comes first.
- If the measurement in section 7 shows backward steps or doubled notify effects, the fix would be a verified
  bridge copy of 0x3377380 with the two authority tests answered as the owning client would answer them, the
  method of `tools/LocalAimPresentation.h`:
  - at 0x3377d50, treat op+0x31 as 0;
  - at 0x3377f38, take the non-authority branch.

  It would be installed only on operations whose owner pawn belongs to the local player state. Stand-in part:
  only the answer to "is this the authority" for presentation. Everything else is the game's. Not proposed
  until measured.

## 9. Open questions

1. The InjectRemove time T and the structure of Adrena-Link's montage (section 7). This settles the only
   reported missing notify.
2. Which state list (+0x198, +0x240, +0x228) is driven by which phase of the fixed-tick manager. The state's
   dispatch of those lists was not found.
3. Whether the authority-only correction (0x3377d37, 0x3377f38) is visible: backward steps, or anim-notify
   effects inside montages firing twice.
4. What the two setters outside the image (+0x3b0, +0x3b8) and `IsMontageCompleted` (0x3766ee0) do. Their code
   is not in the saved image.

## Verification (second reader, 2026-11-28, file-only)

Re-read with `tools/image-dis.py` (and a restartable linear scan of 0x3374000-0x337a000 in the scratchpad), bounded
bundle reads, and the cited logs. Nothing was launched and nothing above this section was changed.

1. **Broadcast only from 0x33758e0, only test op+0x258 != -1: CONFIRMED (READ).**
   - 0x33758e6 `cmp dword [rcx+0x258],-1; je 0x3375aa6` is the only early exit. The loop 0x3375990-0x3375a1f does
     what section 2 says. The trigger-time decode matches UE4.27 `FAnimNotifyEvent` exactly: CachedLinkMethod
     +0x19 (0 absolute: LinkValue +0x24; 1 relative: +0x24 + SegmentBeginTime +0x1c; 2 proportional: +0x24 x +0x20
     + +0x1c), then TriggerTimeOffset +0x34, NotifyName +0x40. This is strong support that op+0x2c8 holds the
     montage's notify events.
   - A scan of the region finds `call 0x1ab5470` only at 0x3375a0b, 0x33782ec and 0x3378325, and op+0x168 is used
     as a delegate only at 0x33759fa (broadcast) and 0x33748e1/0x3374967 (set up and clear).
   - New READ that closes a gap in section 1: at construction op+0x258 is set to -1 and op+0x260 is set to point to
     op+0x258 (0x3374bb7-0x3374bc7, 0x3374c17), with op+0x268 = op itself. So Start's write through [op+0x260]
     lands in op+0x258, at least while nothing redirects that pointer.
2. **G at Start, and that standalone passes it: code CONFIRMED, the standalone outcome is INFERRED, not READ.**
   - 0x337561e-0x337564e reads the right way round: +0x32 != 0 or +0x31 != 0 jumps to the write (0x3375654). The
     group path needs [op+0x78], [+0x158] and +0xb9 != 0, otherwise it skips to 0x33756d8. Stop (0x337570e) and
     the getter (0x33761ba) have the same test.
   - The evidence cited for "authority holders pass G" is about other objects. `tools/LocalRangeBridge.cpp`
     175-177 selects *state* objects (+0x108 == base+0x76a47b8) whose +0x31 is set. It says nothing about the
     *operation's* own +0x31 or +0x32. And the third term is false in v60: the bridge writes group+0xb9 = 0
     (`tools/LocalRangeBridge.cpp` 694). So in the running build G depends only on the operation's +0x31/+0x32.
     No read shows those bytes set on an operation.
   - What does hold G true is measurement: the Splinter's `ThrowAnim` notify ran in the same run (barrier2) as
     the Adrena-Link slot, on the same player. The notify can only come from 0x3375a0b, which needs op+0x258 of
     that operation itself (not the canonical copy) to be != -1. That makes G true for at least that operation in
     standalone (INFERRED from MEASURED + READ). The item 7 bridge read (op+0x31, op+0x32, op+0x258) is the
     direct check.
3. **Filter: CONFIRMED (READ), one small correction.** 0x3376de5-0x3376e14: op+0x2c8 = copy of [op+0x1c8]+0x88,
   then 0x3381860 with op as the predicate context. RelevantNotifies is [op+0x1b8], count [op+0x1c0], stride 0xc.
   The comparison 0x3381940-0x338194f compares **8 bytes** (two dwords) of the name, not 12. That is the name's
   comparison index and number, so the result is the same. 'InjectRemove' fits the UE convention: a skeleton
   notify keeps the bare `NotifyName`, and `AnimNotify_` + name is its event name. Which way round the filter
   works (keep the listed ones) is not separately traced. The measured grenade notify only fits that way round.
4. **Notifies arrive in standalone: CONFIRMED (MEASURED + READ).**
   - barrier2 Soldier slot 0: left released 1604, `GAP_Soldier_Splinter_C` at 1708, role 3, commit 1.
   - 11318-11324 is the only `'ThrowProjectile'` transition besides the puck's at 16334.
   - barrier1 Guardian slot 0: commit 1, `BP_Medic_Shield_TS_C`. barrier2 AreaControl slot 2: commit 1,
     `Trap_Placeable_C`. 14921-14930: commit only in `onAnimEventExecuted`. The other callback (14932-14937)
     only completes the placement.
   - kits1 AugmentedReality slot 1: `BP_SpectreClone_C`, 17981-17982.
   - No mod file stands in for these transitions. A grep of mod/ and tools/*.h/*.cpp for `ThrowProjectile`,
     `OnAnimNotifyEventExecuted`, `SpawnClone` and `commitAbility` finds only probe counters and a puck watcher
     (`mod/squad-pucks.js` 61).
   - Caveat: kits1 is from 2026-11-27, possibly an earlier bridge build than v60's group+0xb9 write. The barrier
     runs (11-27 and 11-28) carry the main weight.
5. **Adrena-Link, "the probe ended it before T": CONFIRMED as INFERRED, with one correction that strengthens it.**
   - The exit was not the next slot key's *press*. `census-sounds1.md` 136-137: the remove sound came at walk
     14511, 7 ms after the slot-2 key *release* at 14504, and the Adrena-Link tags were removed at 14606. So the
     montage clock ran about 14511 - 7408 = **7.10 s**, not 6.95 s. The open window is 5.4 s < T < 7.1 s.
   - The exit is tied to a probe key event, not to `HealTimer`: its script default is 11.0 s (17777), and the
     7 ms coincidence makes a timer unlikely. A Blueprint override is still not excluded.
   - The bound T > 5.4 s holds: Healing (duration override = T, 17690) was added at the 100 ms tag poll of 8508
     and was still present at 13903.
   - A second reading of the same data: the Healing tags came at 8508/8509, 51-54 ms after the walk's left press
     (8457/8454). On a 100 ms poll, "StimInjected time ~ 1.1 s" cannot be told apart from "the left press caused
     it". This does not change the T bound, which counts from `ApplyAdrenalineState`'s entry, at or before 8508.
   - The probe recipe must also avoid a trap: `ApplyAdrenalineState` exits the machine when the activation
     (slot) input is released (17678). A 14 s hold must not press *or release* the Adrena-Link slot key while
     that state runs, and no other key either.
6. **Montage_Play with no role test, and the authority correction: CONFIRMED (READ), identities stay INFERRED.**
   - 0x3377398-0x33773ac: the owner pawn is state+0x2a8; with no pawn, both montages are stopped and the
     instances cleared. 0x33774c2/0x3377518: [pawn vtable+0x7d8] true selects op+0x2a8/`Montage1P` (+0x1c8) to play
     and stops `Montage3P` on +0x2b0, so "true = 1P" is read correctly.
   - Between 0x3377552 and the call at 0x3377836, the only tests are the chosen montage not null, an active
     instance via 0x5618b20, op+0x1f8 and op+0x1b0. There is no +0x31, +0x32 or +0x114 and no net-mode call.
   - 0x3377d37-0x3377d5e: the tolerance is the constant only if op+0x1f8, state+0x2d6 and op+0x31 are all 0,
     otherwise 0. 0x3377f38: op+0x31 != 0 jumps straight to the position write at 0x3377f6a. Otherwise
     0x2256730 must return 6 and the difference must exceed 0x2255ec0. Both read the right way round.
   - The clock helpers 0x2256040 (now) and 0x22562f0 (step x manager+0x1c8) decode a protected pointer to the
     manager and contain no role test.
   - That op+0x31 means "authority" *for an operation* is INFERRED, as in item 2. It only matters for the
     conditional presentation repair.

**Proposal: stands.** No reading found here puts a standalone gate on the notify path. A script stand-in that
broadcasts the delegate would still be a recreation. Corrections to the section 7 recipe:
- `GetMontageSectionIndex` and `GetMontageSectionStartAndEndTime` are `LibSpectre` functions that take the montage
  (21494, 69889). They are not methods of the operation.
- The group is `sm.AdrenalineAnimationGroup` (17757). `ApplyAdrenaline` is followed by `PullOutAdrenaline` in
  the same group (17710, 17741-17744).
- The change to `mod/probe/kit-abilities.js` (not made here): for the `AdrenalineStateMachine` slot, after the
  usual slot-key press and release and the left press and release, send no key at all until
  `IsMontageCompleted()` or the machine stops running, or 14 s pass. Then go to the next slot.
- Record the walk times of the next key *release* as well as the press.
