# The hit flinch: what plays it in the original, and a candidate that lets it play

File-only notes, 2026-11-29. Nothing was launched. Written in the project: `mod/candidate/dummy-flinch.js`,
`tools/test-dummy-flinch.cjs`, `tools/pending/death/flinch-runs.json` and this file. Nothing existing was changed.
Scratch (session scratchpad `dummy-candidates/`): `kdis.py` (a UE 4.27 Kismet bytecode disassembler for the dump),
`uber.txt` and `pfm.txt` (its listings of the pawn's ubergraph and of PlayFlinchMontage), `all.txt`, `ctl.py` (a
reader of the death65b watch file), `breaks.py` and `breaks-output.txt`.

Labels: READ (file and line, bytecode offset, or image offset), MEASURED (a number in a named log), INFERRED (a
conclusion, with its basis). Bytecode offsets are into the function's script in `logs/dummy-blueprint-v42d.txt`,
decoded with `kdis.py` (opcode table of UE 4.27, 8-byte pointers, 12-byte script names). The decoding was not checked
by a second reader.

## 0. Answer first

1. **What plays a hit reaction on a third-person body: a Blueprint chain behind the actor's point-damage
   delegate, ending in `Montage_Play` on the pawn's Mesh.**
   - `BP_Spectre_Pawn_FT_C` binds its `OnTakePointDamageEvent` to the pawn's `OnTakePointDamage` in BeginPlay
     (READ, ubergraph 0x13e3 → 0x017e). The delegate identity is INFERRED (section 1.1).
   - The event calls `HitReaction(BoneName, ShotFromDirection, HitLocation)`, then `StartHitReactionTimeline()`.
     It has no condition (READ 0x1a3c).
   - `HitReaction` sets a pawn bool, turns the direction into a 2D value with a native pawn function, and calls
     `PlayFlinchMontage(2D)` (READ 0x1a74).
   - `PlayFlinchMontage` returns unless the pawn is alive or an unnamed bool is true. It then stops any montage of
     its four arrays, picks one at random from one array by the 2D value, and calls
     `Mesh.GetAnimInstance().Montage_Play(m, 1.0, MontageLength, 0.0, false)` (READ, section 1.3).
   - `StartHitReactionTimeline` only stamps a time behind a cooldown. It plays nothing (READ 0x1c24).
   - The range dummy class overrides none of this (READ).
2. **Conditions on the way:**
   - none in the event or in HitReaction (READ);
   - **alive** (READ: the gate's thunk is `!IsDead(avatar)`), or a second bool whose name is not resolved;
   - no role, authority, locally-controlled, cooldown or setting test in the Blueprint (READ);
   - the server-side recorder that fed the client needs Role 3 (READ 0x32d25bf), and the client's sender is not in
     the image (section 2).
   - Whether a Role-3 dummy's mesh shows the montage is the statue question
     (`tools/pending/death/statue-and-flinch.md`); it is not settled here.
3. **The candidate** broadcasts the dummy pawn's own `OnTakePointDamage` for each non-killing hit that the damage
   feedback's hook reports, so the Blueprint's own bound event does the rest. Stand-ins: the sender, the moment, the
   shot direction (from the camera to the dummy), the hit location, component, bone and damage type (the last four
   are unused by the chain, READ), and the skip on the kill.
4. **Tests:** 19 offline tests pass, and **21 of 21 deliberate breaks are caught**.
5. **Runs:** `flinch1` and `flinch2` are proposed in `tools/pending/death/flinch-runs.json`. Neither has run.

## 1. The original's chain (READ unless marked)

### 1.1 The binding

The ubergraph's BeginPlay entry is 0x136d (`ReceiveBeginPlay` stub → `ExecuteUbergraph(4973)`). Its Sequence pushes
0x017e (0x13e3). There, three BindDelegate + AddMulticastDelegate pairs bind the events to the native Actor delegate
properties 0x1c6b0a2efc0, ...f060 and ...f100 (0x017e to 0x01e9).

Which event goes with which delegate (INFERRED, stronger than the statue reading's basis):
- The event stubs write 9, 7 and 5 parameters to the persistent frame. Those are `OnTakePointDamageEvent` (0x0000
  to 0x0090), `OnTakeRadialDamageEvent` and `CustomEvent_0`.
- Those counts are the counts of the point, radial and any-damage delegate signatures. An overlap signature (2) has
  no matching event.
- `CustomEvent_0` (5) must be on any-damage, which puts any-damage at efc0. The stride and the row order of
  `logs/range-properties.tsv` (OnTakeAnyDamage, OnTakePointDamage, OnTakeRadialDamage at offsets 424, 425 and 426)
  then put point damage at f060 and radial at f100. Matching each 9- or 7-parameter event to a delegate with the
  same count gives the same pairing.
- The binding runs for every pawn of this class at BeginPlay, the range dummy included. The dummy's BeginPlay calls
  the parent's (`BP_Spectre_Bot_ShootingRange_Dummy_C` ubergraph 0x00c1).
- The script names `OnTakePointDamage` nowhere (bundle grep), so the Blueprint is its only listener in script.

### 1.2 The event and HitReaction

- **0x1a3c, OnTakePointDamageEvent:** `HitReaction(BoneName, ShotFromDirection, HitLocation)`, then
  `StartHitReactionTimeline()`.
  - The calls are VirtualFunction by name. That is a call to a function declared above the Blueprint and resolved to
    its override: `JS_SpectrePawnFT` declares both with empty bodies (bundle 78355 to 78358).
  - The arguments are the persistent copies of parameters 6, 7 and 4. Taking parameter order as written by the stub,
    those are BoneName, ShotFromDirection and HitLocation of the engine's signature (INFERRED).
- **0x1a74, HitReaction's body** (the `HitReaction` stub → ExecuteUbergraph(0x236e) → jump 0x1a74):
  - `bool I:0x1c6b693ac40 = true`. This is a native pawn property, four property objects after the one used as the
    Mesh. Mapped by the same step onto `logs/range-properties.tsv`, that row is `^AAME0i5CBWOH4dCDU3L4uaMpd`,
    offset 1096 (0x448), one byte (INFERRED from the property-object order; the mesh mapping lands on `Mesh`,
    offset 1064).
  - `v = ^AAgPD1t3jgyOnoK44WBz2khUI(HitDirection, ImpactOrigin)`: SpectrePlayerPawn, flags 54820401, 0x20 bytes of
    parameters, thunk 0x36cce40 (`logs/native-symbols.tsv` 3260). Its body (0x36cce40 to 0x36cd0f3):
    - it reads both vectors and uses only the first;
    - the facing is the rotation from virtual 0x708 when pawn+0x2a8 passes an IsA test, else the root component's
      rotation (+0x190 → +0x1f0);
    - `F = Rotator.Vector()` (0x38ea2a0) and `R = F` turned 90 degrees about (0,0,1) (0x2cdcb40, 90.0 at
      image+0x7d75eac, axis at image+0x8862520);
    - it returns the FVector2D (dot(dir, F), dot(dir, R)).
  - `PlayFlinchMontage(v)`: LocalVirtualFunction to a Blueprint function of this class. That it is
    `PlayFlinchMontage` is INFERRED from its shape: it is the only function of the class that breaks a FVector2D
    parameter.
  - **BoneName is not read** in 0x1a74 to 0x1ac4.
- **0x2204, HandleFlinchEvent:** `HitReaction(None, (0,0,0), (0,0,0))`. **0x1b4f, radial:** the same call, only when
  the unnamed virtual `N07583f13()` is false. That virtual takes no argument, not one as statue-and-flinch.md
  says.
- **0x1c24, StartHitReactionTimeline:** `t = GameplayStatics ^AAcAfWfg5PtEwkAm3Ldzx84EE(self)` (a time function,
  `logs/range-objects.tsv` 20115); if `t - LastHit >= Cooldown` it sets `LastHit = t` (0x1beb). Nothing else. Both
  are Blueprint variables; their names are not in the dump. The cooldown does not gate the montage, which
  HitReaction has already started.

### 1.3 PlayFlinchMontage (1,455 bytes, `pfm.txt`)

1. **Gate (0x0005 to 0x009f).** `a = ^AAOKc1B136Bev-MVXVTu35u0-()`, `b = N07583f13()`; return when `!a && !b`.
   - `^AAOKc1...` on SpectrePlayerPawn has thunk 0x36c6a40: `byte = !IsDead([pawn+0xc50])`, false without an
     avatar. So it is IsAlive in effect (READ). The name is decoded as 7 characters by the method of `lens.py`.
   - `N07583f13` is a VirtualFunction on self returning a bool. Its name is not resolved, and the dump's name
     indices cannot be decoded into lengths (section 4). INFERRED candidates are non-final bool functions of the
     pawn: `IsFirstPerson` (SpectrePlayerPawn, flags 54020400), and the Pawn rows decoded as 15, 18 and 19
     characters (IsBotControlled, IsPlayerControlled and IsLocallyControlled by length).
   - So the montage plays when the pawn is alive **or** that bool is true.
2. **Stop (0x0455 to 0x05a7, first branch of the Sequence).** The four instance arrays are appended into one local.
   For each entry, the pawn's `^AAeEsuILMLM2A8CdQopLhr-wc(montage, -1.0)` is called (thunk 0x36c8a90, 12 bytes of
   parameters). It takes the mesh by virtual 0x7d8 and calls 0x5618b20 and 0x5615f70, the montage-instance lookup
   and stop that ragdoll.md names (INFERRED: StopMontage with the default blend).
3. **Choose and play (0x0173 to 0x0454).** `(x, y) = v`.
   - If `|x| >= 0.5`, it takes x >= 0 ? array ...ba00 : array ...b8c0. Otherwise y >= 0 ? array ...b640 :
     array ...b780.
   - It takes a random entry (KismetArrayLibrary `^AAYFUOOi19MPpLIoY-DHThMCL`, range-objects 20230).
   - It plays it with `I:Mesh.^AAeIZ2ujEt1sF0Jl7EM8r1vUU()` (SkeletalMeshComponent, range-objects 18001: GetAnimInstance
     by shape), then `.^AAYEijl3ye38jaENyYssfCR5a(m, 1.0, byte 0, 0.0, false)` (AnimInstance, 15150: by its five
     arguments, `Montage_Play(m, rate 1, MontageLength, start 0, bStopAllMontages false)`).
   - The four arrays are Blueprint instance variables (addresses of the 0x1c98 kind, like the locals). Their
     contents are class defaults and are not in any unpacked file, so **which montages they hold is not known**.
     The run names them.
   - In the engine's signature ShotFromDirection is the shot's own direction (INFERRED, UE 4.27
     `AActor::InternalTakePointDamage`). So x is about +1 for a shot into the back.

### 1.4 The anim side (INFERRED, partly READ)

- The bool HitReaction sets (INFERRED pawn+0x448) is read at 0x30a23c2. That instruction is in a function at
  0x30a2230, next to the anim proxy override 0x30a21a0. The function writes bytes +0x460 to +0x465 of its object from
  the pawn:
  - `+0x462 = pawn+0x448 != 0`, or else an encrypted ability-system value at [pawn+0x8c0]+0x138 compared with
    +0x468;
  - +0x465 comes from IsDead.
- The function's shape is an anim-instance update (INFERRED). The 0x448 bool is written only by the constructor
  (0x32baa08, a 16-bit zero) and by the revive routine (0x32d1dba), so once set it stays until a revive.
- This looks like a lasting "hit" or hurt state in the anim graph, possibly an additive pose (INFERRED from the
  shape only). It is not a per-hit flinch.
- The montage path is the per-hit one.

### 1.5 Is it different for the range dummy class?

No, as far as the files show (READ):
- the dummy class adds only OnDeathBP, ReceiveBeginPlay (it calls the parent's), OnRep_bisDead and OnRep_Spawner,
  the last two 3 bytes each and empty;
- it overrides none of the flinch functions;
- the dummy uses the same anim Blueprint (MEASURED, `ABP_SpectreCharacter_3P_C` in the death65b watch's `pawns`).

The difference that matters is outside the Blueprint: the dummy is Role 3 in net mode 0. MEASURED:
- the death montage's clock runs while no bone moves (death65b);
- a fresh dummy's weapon-draw montage does move its bones.

So a flinch montage on this dummy may run without showing. That is the statue reading, and flinch2 tests it.

## 2. Where each parameter came from on a real hit, and who sent it

- **On the server** (READ): the pawn's slot 0x810 = 0x32d25b0, for Role 3 only, wrote:
  - damage at +0x650;
  - a 12-byte vector at +0x65c;
  - a copy of the effect context, which holds the hit result, at +0x668 (0x248bc90);
  - a counter, +0x71c;
  - an expiry time, world+0x5e8 plus a constant, at +0x720.
- **The pawn's PreReplication** (0x32e0a90, READ 0x32e0af0 to 0x32e0b22) compares the world time with +0x720 for one
  replicated property per pass. That is the shape of `DOREPLIFETIME_ACTIVE_OVERRIDE` on the last-hit info
  (INFERRED).
- **On the client:** `OnRep_LastTakeHitInfo` (thunk 0x36c3990) jumps through the run-time table at +0x3d60
  (READ). Its body is not in the saved image, so **the sender of OnTakePointDamage (or of HitReaction) on the
  original client is not found**.
  - INFERRED: that OnRep, fed by the replicated hit info, raised the point damage.
  - In that case the client had the real damage, the vector, and the context's hit result: bone, impact point,
    trace start and end, so the shot direction.
- **Not the sender:** the pawn's TakeDamage, a stub returning 0 (FIRST-PRINCIPLES.md line 161). The engine's
  AActor::TakeDamage broadcasts OnTakePointDamage, but the pawn's override does not reach it (INFERRED from that
  line).
- **What the hook has** (READ, `mod/restore-local-damage-feedback.js` 102 to 135, 177 to 196):
  - the victim and shooter avatar states;
  - the weapon (equippable item);
  - the source tags (head, body or limb);
  - health and armour before and after;
  - kill and armour-break.
  - Not the bone, the impact point, the trace, the hit component or the damage type.

## 3. The candidate, `mod/candidate/dummy-flinch.js`

The conventions of `mod/candidate/kill-feed.js`:
- the global `localDummyFlinch`;
- the words install, report and remove;
- 'Aux' without GWorld;
- the word cleared;
- it attaches after the consumer already on the hook (in v65 the kill-feed step) and calls that one first;
- dispose puts the hook back only if it still holds this consumer;
- labels and local names lower-case or hyphenated.

Per hit reported by the hook:
- It acts only when all of these hold:
  - live (standalone, own controller);
  - the victim's pawn is a `BP_Spectre_Bot_ShootingRange_Dummy_C` and not one of the player's bodies;
  - not the kill;
  - the dummy's own `bIsDead` is not set;
  - damage above 0;
  - fewer than 60 broadcasts so far;
  - not halted, and not already inside its own broadcast.
- Then: `pawn.OnTakePointDamage.Broadcast(pawn, damage, pc, location, mesh, '', direction, damageType, weapon)`.
  This is the script's own call shape for a native actor delegate (bundle 204613). The arguments are in the
  docblock with their sources:
  - damage: health plus armour lost (real values, not sourced as the server's);
  - pc: the shooter's controller (real);
  - direction: STAND-IN, the unit vector from `pc.PlayerCameraManager.K2_GetActorLocation()` to the dummy's
    location;
  - location: STAND-IN, the dummy's location (unused, READ);
  - mesh: STAND-IN (unused, READ);
  - bone: STAND-IN, '' as HandleFlinchEvent's None (unused, READ);
  - damage type: STAND-IN, `UDamageType.GetDefaultObject()` as at 204613 (unused, READ);
  - causer: the weapon (real for this hit).
- **The skip on the kill is a stand-in** for the death state the original pawn had. Here `IsDead` is never written
  (ragdoll.md), so the Blueprint's own alive gate would pass. The original's kill gave no flinch only if the client
  saw the death before, or with, the hit (INFERRED). `bIsDead` is the dummy class's own flag, set by its OnDeathBP
  graph (READ, dummy ubergraph 0x00b1), which the lifecycle calls inside the damage application, before the hook's
  next-tick report.
- **Per hit it records:**
  - what was called, and with what (damage, direction, location, bone, component, damage type, causer, instigator,
    pawn yaw);
  - the delegate's IsBound before;
  - before and after: the active montage and its position, any-montage, and the Blueprint's hit bool read by its
    hashed key;
  - the gates: is-alive, plus first-person, locally-controlled, player-controlled, bot-controlled and local-role
    as candidates for `N07583f13`;
  - heard: its own listener on the delegate was called during the broadcast.
- **Errors:** a failure in the facts it needs (delegate, mesh, camera, positions), in building the arguments, or in
  the broadcast stops it at once (`halted`, `halt-reason`). Hits still pass to the earlier consumer. A failed
  report-only read is a null cell. Nothing is thrown to the adapter.
- It writes nothing into the game and applies no damage. The test records every property write on the stand-ins,
  and the record is empty.
- Unverified names (the bundle uses none of them; INFERRED to resolve like the others):
  - `OnTakePointDamage.Broadcast` with an FName given as '';
  - `IsAlive`, `IsLocallyControlled`, `IsPlayerControlled` and `IsBotControlled` from script;
  - reading the hashed bool.
  `IsFirstPerson`, `PlayerCameraManager.K2_GetActorLocation`, `GetAnimInstance`, `GetCurrentActiveMontage`,
  `Montage_GetPosition`, `IsAnyMontagePlaying` and `bIsDead` are used by other mod scripts.

## 4. Tests and breaks

`node --test tools/test-dummy-flinch.cjs`: **19 tests, 19 pass**. The dummy's delegate carries a restatement of
section 1, ending in a recorded `Montage_Play`. The tests cover:
- Aux and the refusals;
- the nine arguments in order;
- the kill and the dead flag;
- the player's bodies and non-dummies;
- no damage, and no direction;
- the halts: on a broadcast throw, a missing delegate and a missing camera;
- null report cells;
- no writes and no damage;
- the cap;
- re-entrancy;
- leaving the range;
- the chain and its restore;
- reinstall, and an adapter reinstalled;
- the sound marker;
- the names rule;
- the whole chain behind the real `mod/restore-local-damage-feedback.js` and `mod/restore-local-kill-feed.js`
  with death65b's six hits: 5 flinches of damage 26 each, none for the kill, the kill feed once, health untouched.

Breaks (`breaks.py`, `DUMMY_FLINCH=<copy>`, output `breaks-output.txt`): **21 of 21 caught**. They were:
- acting on the kill;
- no dead-flag check;
- acting on the player's bodies;
- acting on any pawn;
- location and direction swapped;
- direction reversed;
- damage from health only;
- the earlier consumer dropped;
- remove not restoring the earlier consumer;
- remove overwriting a later consumer;
- no halt on a failed broadcast;
- the halt ignored;
- no cap;
- a write into the game;
- an unguarded report read;
- no Aux;
- the word not cleared;
- the own listener left on remove;
- no re-entrancy guard;
- acting outside the range;
- a guessed bone name.

## 5. Runs (`tools/pending/death/flinch-runs.json`; not run)

- **flinch1:** death65b's two-entry shape. The first entry is an unwatched kill without the candidate. In the
  second entry the candidate is installed, the watch starts, the six shots follow, then four watch collects, the
  candidate's report, the watch stop and the candidate's remove, all before 'leave'.
  - Deciding terms:
    - T3, after each of the five non-killing hits: a montage that is neither Death nor WeaponDraw starts 0 to
      50 ms after the hit, and three consecutive rows move a bone more than 0.5 cm (post-600 at least 1.0 cm);
    - T4, hp per shot as death65b: 91/33, 82/16, 72/0, 46/0, 20/0, 0/0;
    - T5, the kill and the respawn as the control: Death montage at 0 to 100 ms, physics at 450 to 900 ms, the
      second pawn at 1,300 to 1,800 ms, status 4;
    - T6, the feedback-2 line and PASS.
  - The last term maps the five possible outcomes to what they mean.
- **flinch2:** the same, with `mod/candidate/dummy-client-copy.js:install-from-start` first in the second entry, and
  its report and remove after the flinch candidate's remove. Its own terms add the client copy's report and Role 1
  in the gates. A failure to apply damage under Role 1 makes the run unjudged.

## Open

- The name of the unnamed gate `N07583f13` and its value on the dummy. The run records five candidates.
- The original client's sender: the body of `OnRep_LastTakeHitInfo` is outside the image.
- Which montages the four arrays hold, and whether they are empty on this class's defaults.
- The bool at pawn+0x448: its identity is mapped by property-object order, and its anim use is inferred from the
  shape.
- The delegate mapping rests on parameter counts and property order, not on a decoded name. The FName indices in
  this dump (blocks 0x0742 to 0x0779) cannot be decoded into lengths: a 17-character name would not fit before its
  neighbour, so the pool layout differs from stock 4.27. statue-and-flinch.md's `lens.py` applies only to the
  hashed strings.
- Whether a Role-3 dummy shows a montage (flinch2), and whether the damage applies under Role 1 at all.
- The stand-in direction differs from the real shot direction by the gap between the camera-to-actor line and the
  real trace. It only matters near |x| = 0.5.
- Whether the flinch montages carry sound notifies (T6 writes down extra sounds).
- Nothing here has run in the game.

## Second reading

Second reader, 2026-11-29. I re-derived the chain from the dumped bytecode, using the first reader's decoder output (scratch all.txt) and the raw hex in logs/dummy-blueprint-v42d.txt. Nothing was launched.

**The chain: holds as written.**
- **OnTakePointDamageEvent.**
  - It is nine persistent-frame copies (opcode 0x64 nine times), then the ubergraph at 0x1a3c (`1d 3c1a0000`).
  - Nine parameters match only the engine's point-damage signature among the three actor damage delegates. A Blueprint binding must match the delegate's signature, so what is bound to `OnTakePointDamage` is this event (INFERRED, strong).
- **The parameter order.**
  - The event's copies go, in order, to ...5a60, 6580, 59c0, 5920, 5880, 6500, 57e0, 5740, 56a0.
  - The call at 0x1a3c passes (6500, 57e0, 5920): the 6th, 7th and 4th parameters, i.e. BoneName, ShotFromDirection, HitLocation.
  - That is the signature order the candidate broadcasts in.
- **HitReaction.** Its own body jumps to ubergraph 0x236e (`1d 6e230000`), and 0x236e is `jump 1a74`. So 0x1a74 is HitReaction's body. Then `virt N07427a4e()` (no arguments) follows unconditionally: StartHitReactionTimeline.
- **PlayFlinchMontage's gate.**
  - Bytecode 0x0005..0x0091 returns when `!A && !B`, so the montage needs A (the alive gate) or B (`N07583f13`, no argument).
  - Then: x if |x| >= 0.5, else y; and `Montage_Play(m, 1, 0, 0, false)` on `Mesh.GetAnimInstance()`.
- **No role test.** There is no role or authority test on the way.

**Names called: all present.**
- The pawn's `OnTakePointDamage` object (MEASURED, logs/dummy-death-contract-v43a.txt).
- The script's own `Broadcast` of an actor damage delegate and `UDamageType.GetDefaultObject()` (both bundle 204613).
- `GetCurrentActiveMontage`, `Montage_GetPosition`, `IsAnyMontagePlaying` and `PlayerCameraManager.K2_GetActorLocation`: mod/probe/hit-reaction-watch.js uses them, and they gave montage names in death65b (MEASURED).
- The rest of the gates are inside `read()` and can only become null.

**Chaining: holds both ways.**
- **Kill feed attached first** (the v65 setup, tools/range-setup-manifest.ps1 112-113): covered by the existing test.
- **Kill feed attached after the candidate:** I added a test for this.
  - Removing the candidate first leaves the kill feed on the hook and working: one kill shown and no more flinches.
  - Removing the kill feed last puts back the candidate's consumer, which then only passes through.
  - So "restores what was there" holds for the hook. One case does not return to null: the candidate's inactive consumer stays in the chain when something sat on it. That is harmless, and the runs remove in the safe order.
- `node --test tools/test-dummy-flinch.cjs`: 20 of 20 pass.

**No fault found in the candidate.**

**Unverified.**
- The alive-gate thunk (0x36c6a40 = !IsDead) and the 2D native 0x36cce40: not re-read.
- Which delegate property object belongs to which bind (property order): not re-read.
- What the arrays hold.
- Everything in the running game.
