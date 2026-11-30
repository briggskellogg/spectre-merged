# Sprint: which caller steps the movement, and with what time slice (file-only reading, 2026-11-30)

Rules: file-only. No game, launcher, runner or build was started; no existing file was changed. Image offsets are
image-relative (runtime/client-image.bin, saved base 0x7ff7831e0000). Marks: READ (image offset or file:line),
MEASURED (a number in a named log), INFERRED (and from what). Scratch scripts:
C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\88bf9b70-7ff8-4353-a345-77c715e55e24\scratchpad\timeslice
(refs.py rel32/absolute references, findrip.py rip-relative references, q.py table dump, ctors.py property names of the
fixed-tick state constructors, selfptr.py, w108.py).

Short answer. The movement step 0x3271040 has two callers: FixedTick (slot +0x38, phase 4, always the fixed step
0.016 s) and ProcessSubTickInputStep (slot +0x60, reached only from the input component's record replay, with
dt = the time between two consecutive rendered-frame input records, cut into pieces of at most 1/144 s). Which one
steps is chosen by the movement state's property `bSubTickMovementEnabled` (holder+0x108). The authority copies a
console variable (default false) into it. The measured frame-rate dependence of sprint here matches only the
sub-tick caller, so the property is evidently 1 in this setup. Where that 1 comes from is not read.

## Q1. The table

READ, q.py 0x7686400..0x7686520: the movement component's interface subobject at comp+0x148 has its table at
**image+0x7686430**:

| slot | address | entry | key (mask bit) |
|---|---|---|---|
| [0] | 0x7686430 | 0x3286108 `sub rcx,0x148; jmp 0x32642d0` (destructor thunk) | |
| [1] | 0x7686438 | 0x30370dc `sub rcx,0x118; jmp 0x1ab1f90` (returns the object) | |
| [2] +0x10 | 0x7686440 | 0x3271eb0 `mov eax,0x17f; ret` (key mask = 1,2,4,8,0x10,0x20,0x40,0x100) | |
| [3] +0x18 | 0x7686448 | ret | 0x2000 |
| [4] +0x20 | 0x7686450 | 0x32722e0, a jump through a run-time table (`jmp [rdx+0x6828]`) | 1 (phase 2) |
| [6] +0x30 | 0x7686460 | 0x3270a60 | 2 (phase 3) |
| **[7] +0x38** | **0x7686468** | **F1 = 0x3270de0** | **4 (phase 4)** |
| [8] +0x40 | 0x7686470 | 0x3271ec0 (Interpolate; reads holder+0x108 at 0x3271ede) | 0x10 (phase 6) |
| [9] +0x48 | 0x7686478 | ret | 8 (phase 5) |
| [11] +0x58 | 0x7686488 | ret | 0x80 |
| **[12] +0x60** | **0x7686490** | **F2 = 0x3270e90** (not 0x3270e8e: 0x3270e8d is F1's `ret`) | **0x100** |
| [13] +0x68 | 0x7686498 | 0x3271770 | 0x20 |
| [14] +0x70 | 0x76864a0 | 0x3271e90, run-time table jump | 0x40 |

The slot-to-key map is READ from the eleven dispatchers (disp.py over the callers of 0x22629f0): key 1 0x2277000/0x2277270
-> +0x20 ... key 4 0x2277840 -> +0x38, key 0x10 0x2277b40 -> +0x40, key 8 0x2277e90 -> +0x48, key 0x80 0x2278140 -> +0x58,
**key 0x100 0x2278490 -> +0x60** (`call [r9+0x60]` at 0x22785e5 and 0x2278729), key 0x20 -> +0x68, key 0x40 -> +0x70.
It is the same fixed-tick interface the overlap component implements (tick-callers-and-hook-points.md 2).
Names, INFERRED: logs/input-components-v38a.txt lists the interface's script functions, among them FixedTick,
Interpolate, PreProcessSubTickInputStep, ProcessSubTickInputStep, IsSubTickInputStepProcessor. F1 is FixedTick (key 4);
F2 is ProcessSubTickInputStep (key 0x100, dispatched right after key 0x80, the pre-process, in 0x226f390). The names
are matched by role and order, not read from the table.

F1 and F2 have no rel32 callers and one absolute pointer each (0x7686468, 0x7686490) (READ refs.py). The step
0x3271040 has exactly the two rel32 callers 0x3270e88 (jmp, F1) and 0x3270fe9 (call, F2) and no absolute pointer
in the image (READ). It cannot be excluded that a run-time table (slots +0x20, +0x70 jump through heap tables)
reaches the step; those tables are not in the image.

## Q2. Call sites

| # | site | reaches | phase byte +0x200 | condition | dt handed over |
|---|---|---|---|---|---|
| A | 0x2272373 in the manager tick 0x2270890, the fixed-step loop | 0x2277840 -> slot +0x38 = F1 | 4 (0x22722cd) | group+0x190 bit 2, group+0xbc < frame +0x1e0 | **manager+0x1c8, the fixed step (0.016, rate 62.5; MEASURED interval=0.016000 in logs/range-bridge.log "Frame pacing")**, frame = +0x1e0, byte 0 (READ 0x227231e-0x227236e) |
| B | 0x2271764, same function, before the accumulator (re-simulation loop) | 0x2277840 -> F1 | 4 (0x22716cf) | group+0x190 bit 2, manager+0xa54 > entry+8 | manager+0x1c8, frame +0xa54, byte 1 (READ 0x227170b-0x227175f) |
| C | 0x226f5cb in 0x226f390 | 0x2278490 -> slot +0x60 = F2 | set to 0xb for the call, restored after (0x226f3df, 0x226f621) | group+0x190 bit 8 (0x100); the group's owner (group+0xa8, vcall +0x4e0) equals the input owner's (vcall +0x4e0); entry flag 0x100 | **xmm3 = record[i]+0x10 - record[i-1]+0x10** (0x226f462-0x226f468); for the first record, the value the caller passes; edx = frame (+0x1e0, minus 1 when the previous phase was 3; +0xa54 when manager+0x6a2), r8 = the record, stack byte = manager+0x6a2 |

How C is reached (READ):
- 0x226f390 is called only from 0x2268df3, inside **0x22688f0, the input component's record replay** (rcx = input object;
  table 0x7497398, the interface at input+0xb8). 0x22688f0 requires the byte behind the pointer at image+0x8cf9228 (a console
  variable, default **true**, registration 0x762ac0, `mov r8b,1` at 0x762ba4) and byte input+0x1a8, and walks the 0xf0-byte
  records in [input+0x248]+0x18 (count +0x20). A record is new unless input+0x3a8 (last frame) >= the frame argument and
  input+0x3ac (last time) >= record+0x10. For the new records it calls 0x226f390 when
  `dt0 = record[first]+0x10 - input+0x3ac + (frame - input+0x3a8) * manager+0x1c8` is > 0 (0x2268d18-0x2268df3), then sets
  +0x3ac to the last record's time and +0x3a8 to the frame (0x2268e00-0x2268e09).
- 0x22688f0 is entered from three input-interface slots: +0x30 = 0x2267ff0 (phase 3, via 0x2261d10 per group, called at
  0x2272220 for groups with +0x190 bit 1 and +0xbc < frame; passes frame-1; needs input+0xe8 and byte input+0xf8),
  +0x40 = 0x2268360 (phase 6, via 0x2261d80 at 0x2272a8b; frame = manager+0x204 when group +0xb8 and +0xb9 are both 0,
  else manager+0x1e0, 0x2272960-0x2272a78), and +0x70 = 0x2267fb0 (caller not read).
- The records are written in phase 2: slot +0x20 of the same interface = 0x22665e0, called per rendered frame by the loop
  at 0x2272004-0x22720c3 with xmm1 = the measured frame delta (xmm12), r8d = manager+0x1e0, xmm3 = manager+0x1d8 (the
  accumulator in seconds, after this frame's delta was added, before the steps). If that time is >= the step, the step is
  subtracted and the record also goes to a second list (+0x28) (0x2266783-0x22667a0, 0x22672a6-0x2267342). The record's
  time +0x10 is that value quantised to 1/838860 s (0x226691b-0x226699b). So a record is one rendered frame's input
  stamped with its time inside the current step, and the replay's dt is the time from the previous record: about one
  rendered frame (INFERRED from the three READ pieces).

Inside F2 (READ 0x3270f50-0x327102a): n = ceil(dt / comp+0x154), steps of comp+0x154, the last one the remainder.
**comp+0x154 = 0x3be38e39 = 1/144 s (6.944 ms)**, stored by the component's constructor at 0x326def0 (READ; whether the
class default or a property later changes it is not read).

Counts at 240 rendered frames a second, limiter off (manager+0x168 = 0), 62.5 steps a second:

(a) Here (current setup: the NativeLocal copy of the tick, MEASURED logs/range-bridge.log 124327-124716 "Local original-function
copies installed", "Recovery configured=1"; the copy removes the two authority jumps, LocalTickGates {0x176e,0x1eb4}
= image 0x2271ffe and 0x2272744, tools/NativeCopyMetadata.h 437; group +0xb8=1, +0xb9=0, LocalRangeBridge.cpp 735-736;
the bridge's own collectLocalInput, LocalRangeBridge.cpp 408-437, belongs to the older `:offline` path and its log line
is absent from the recent sessions):
- phase 2 runs every rendered frame: one record per frame, 240 a second (INFERRED, one input object: MEASURED "inputs=1" in
  the older log lines);
- F1 is called 62.5 times a second (A) plus re-simulation (B, count not measured) and steps **only when the condition is
  false**;
- F2 is called once per new record, about 240 a second, each with dt ~ 4.17 ms (MEASURED below), n = 1; so the step runs
  ~240 times a second with ~4.17 ms. Which of the phase-3 and phase-6 replays takes a given record, and how the buffer is
  emptied between steps (phase 5, slot +0x48 = 0x2268110, only partly read), is not settled.

(b) A real client (manager owner not authority, manager+0xb80 = 0; pawn role 2): phases 2 and 6 are not skipped there,
so the schedule is the same as (a). With bSubTickMovementEnabled = 1: F2 ~240 a second with ~4.17 ms, F1 returns without
stepping. With 0: F1 steps 62.5 a second with 0.016 s and F2 does nothing.
A dedicated server (authority): phases 2 and 6 are skipped (0x2271ffe, 0x2272744); only the phase-3 replay can call F2,
over records that must arrive from the client (how they arrive is not read).

## Q3. The condition

- **holder+0x108 is the property `bSubTickMovementEnabled`** of the movement state (READ: the state constructor that calls the state base 0x22889f0 at 0x36848e2,
  `lea r14,[rbx+0x108]; mov byte [r14],0` 0x36848f1-0x36848ff, the name (0x18 characters with terminator,
  `lea edx,[r12+0x18]` 0x3684907) copied from image+0x7731e20 (0x3684933), then
  +0x110 = &+0x108, +0x118 = the holder itself, 0x3684953-0x368495a; ctors.py lists its next properties CurrentClimbingPath,
  FloorMaterialFrictionFactor, FloorMaterialSurfaceType). It starts at 0.
- The F1/F2 preamble is a property set: when the pawn's role byte +0x114 is 3 (role: tools/LocalProjectileTrace.cpp 24),
  bSubTickMovementEnabled := g, marking the holder dirty (+0x98) and [holder+0x78]+0x2212. That this is replication to the
  client is INFERRED (the same wrapper shape as the state's other replicated properties, e.g. ADSProgress, Location).
  No other byte writer of holder+0x108 was found in 0x3260000-0x3290000 or 0x3680000-0x3690000 (w108.py; readers at
  0x326fb9b, 0x32704a4, 0x3270d50, 0x3271ede, 0x327538b). Writers through the property pointer (state restore) are not read.
- **g** = the bool behind the pointer at image+0x8d11868: an auto console variable registered at 0xad37a0 through the
  console manager (vtable +0x20), **default false** (`xor r8d,r8d` at 0xad3884); its name is an encrypted name built at
  0xad37ad-0xad3808 and **not read**. The project's DefaultEngine.ini sets no such variable (READ [SystemSettings],
  [ConsoleVariables]). The saved pointer is a heap address (0x1f3f25450f8), so the value in the saved process is not in the file.
- **[[comp+0x498]+0xc8]+0x248** is the input component's record buffer, the one phase 2 fills (READ: the same field is
  `[rcx+0x190]` with rcx = input+0xb8 in 0x22665e0, and `[rcx+0x248]` in 0x22688f0). Who allocates it is not read.
- **[this+0x37c]/+0x384 and [holder+0x1b8]/+0x1c0**: 12-byte values copied as 8+4 bytes (an FVector's shape), saved
  after the slices and restored into [comp+0x4a0]+0x178/+0x180 before them; 0x3270490 and 0x326fb90 read the same pair only
  when bSubTickMovementEnabled is set. Not a time stamp or frame number as far as read; what vector it is is not read.

Which caller stepped the local player's movement:
- Real dedicated server: F1 (0.016 s) when its g was false (the default); F2 with the client's record slices when true.
- Real client: whatever the server replicated into bSubTickMovementEnabled, so the same two cases. **The code cannot decide
  what value the live servers gave g.** Its default is false.
- Here: the logged pawn role is 2, not 3 (MEASURED logs/range-bridge.log, 34 "View state BP_Spectre_Pawn_FT_C... role=2"
  lines), so the preamble never writes the property here. The measured frame-rate dependence (Q4) fits only F2, so the
  property is 1 here (INFERRED). What set it to 1 is not read.

## Q4. Consistency with the measurements

- MEASURED logs/aim-trace-ver60-1.tsv and -2.tsv (2000 rendered frames each, v60, 240 a second): the slice
  `remaining - previous remaining + (frame change) x step` that a record replay would hand over has median 4.17 ms,
  5-95% 3.94-4.39 ms, maximum 11.2 ms; 2 rows of 2000 exceed 6.94 ms, 3 exceed 5.8 ms (managerDelta, the tick's own frame
  delta, gives the same figures).
- With F2: at 240 a second each step gets ~4.17 ms (n = 1). At 160 (6.25 ms) n = 1; at 120 (8.33 ms) n = 2 with the first
  piece 6.94 ms. Any frame longer than 6.94 ms gives a first piece of exactly 6.94 ms. With the speed.md threshold
  (first step passes only if dt > 0.0458 x T; T = item+0x1338) and T ~ 0.127 s, the threshold is 5.8 ms: 120 and 160 rise,
  180 (5.56 ms) borderline, 240 never, one long frame starts it (INFERRED arithmetic). This matches the measured pattern.
  It also gives an upper bound: if T > 6.944/0.0458 = 0.152 s, sub-tick sprint never starts at any frame rate.
- With F1 every step gets 0.016 s at every frame rate, so L would either always or never leave 0. That does not match.
- What makes the difference in this setup: holder+0x108 (bSubTickMovementEnabled) and the record buffer. The bridge's
  per-frame phase-2 call, the group bytes, and the limiter only change how many records exist and how long the slices are.
  The pawn's role of 2 here means the cvar g is not what set the property. The manager's authority byte changes nothing on
  this path, because the copy removes both authority jumps.
- The 0.1 snap is what makes the slicing matter: 0x309c0b0's exponential easing alone composes the same over any slicing
  (INFERRED arithmetic: (1-a)(1-b) = 10^-(dt1+dt2)/T).

## Q5. The aim (READ only)

- The view-state component's interface table is image+0x76b3d30. Its key mask is 0xbe (`mov eax,0xbe` 0x34551a0): keys
  2, 4, 8, 0x10, 0x20, 0x80. **There is no 0x100 key (slot +0x60 is `ret`), so the view state has no ProcessSubTickInputStep;
  it does not have the two-caller arrangement.** Slots: +0x30 0x3454df0, +0x38 FixedTick 0x3455cd0, +0x40 Interpolate
  0x34557f0, +0x48 0x34551d0, +0x58 PreProcessSubTickInputStep 0x3455c70 (copies a 12-byte value from +0x20 into
  [this+0x40]+0x184 and stores one at +0x7c; no dt).
- FixedTick 0x3455cd0 (dt = the fixed step) walks the same input record buffer ([[this+0x38]+0xc8]+0x248) and advances
  ADSProgress ([holder+0x118]+8) linearly by dt / aim-in time (0x32e19c0), capped at 1.0 (0x34561e2-0x3456229), or
  lowers it by dt / aim-out time (0x32e1a40, 0x3456256..). Linear, so it does not depend on slicing, and it is always
  stepped with the fixed step anyway. One 0.1 comparison at 0x34564d8 compares the difference of two calls
  (0x2256040 minus 0x345c930), not a step's dt; its meaning is not read.
- Interpolate 0x34557f0 (per rendered frame, dt = xmm1) eases w (component+0x1b8) with the same easing 0x309c0b0,
  T = 0.15 x (1-x) or 0.15 x x (0x3455bed-0x3455c28), **with no snap after it**. So it is dt-dependent only through the
  smooth easing and the per-frame comparison described in aim-cause-details.txt.
- GetADSFrac 0x32e1f10 takes no dt (calls only 0x36d0d90 and 0x1a2c870 before its formula).

## Open, not read

- What sets bSubTickMovementEnabled to 1 in this setup (the pawn role here is 2, so the cvar copy does not run). A bridge
  read of holder+0x108 and of the byte behind image+0x8d11868 would settle it (a build; not done).
- The name of the console variable at image+0x8d11868 (encrypted) and its value on the live servers.
- Whether something else (the run-time table slots +0x20/+0x70 of the movement interface) can reach the step 0x3271040.
- Which replay (phase 3 or phase 6) takes each record here, how phase 5 (0x2268110) empties the buffer, and whether any
  record is replayed twice. The input slot +0x70 (0x2267fb0) and its caller.
- byte input+0x1a8, the cvar at image+0x8cf9228 (default true; name encrypted), who allocates input+0x248, how a server
  receives client records.
- Whether comp+0x154 (1/144 s at construction) is changed later; the pistol's item+0x1338 (T).
- The meaning of holder+0x1b8 / comp+0x4c4 (12-byte vector shape).
- The function names F1 = FixedTick and F2 = ProcessSubTickInputStep are matched by role, not read from a table.

## Second reading (2026-11-30)

Rules as above: file-only, nothing started, nothing else changed. A second reader re-derived each claim from the image
(runtime/client-image.bin, tools/image-dis.py) to try to refute it. Scratch scripts:
C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\88bf9b70-7ff8-4353-a345-77c715e55e24\scratchpad\second
(lin.py: linear disassembly of a range to text; props.txt). The presentation question is in fixed-tick-presentation.md.

**A1. Holds, with one addition.**
- READ refs.py: the step 0x3271040 has exactly two rel32 references, 0x3270e88 (jmp, F1) and 0x3270fe9 (call, F2), and no
  absolute pointer; F1 0x3270de0 and F2 0x3270e90 have no rel32 callers and one table pointer each (0x7686468, 0x7686490);
  0x2277840 has exactly two callers, 0x2271764 and 0x2272373.
- READ: both call sites load `movss xmm0,[rbx+0x1c8]` into the parameter block (0x227231e, 0x227170b); 0x2277840 hands
  `xmm1=[r10]` to `call [r11+0x38]` (0x2277978-0x227797d) and to `call [rax+0x38]` at 0x2277ab9.
- The value, READ: 0x226a7b4 stores 0x427a0000 (62.5) at manager+0x1c4 (with +0x1cc, +0x1d0 beside it: an initialiser);
  0x2272f89-0x2272f99 stores `1.0 / [+0x1c4]` into +0x1c8 (the constant 1.0 is at image+0x7d75564). So 0.016 is
  1/62.5. MEASURED 0.016000 in logs/range-bridge.log "Frame pacing" (the first reading's figure). Whether +0x1c4 is
  later changed: not read beyond that measurement.
- Addition, READ 0x3270e4c-0x3270e88: with the property set, F1 still steps when the input record buffer
  `[[comp+0x498]+0xc8]+0x248` is missing; it returns without stepping only when that buffer exists.
- Not excluded (as the first reading said): a vcall through slot +0x38 from code other than 0x2277840, and the run-time
  table slots +0x20/+0x70.

**A2. Holds.**
- READ 0x22889f0: the state base sets +0x30 word 0, +0x32 0, +0x38 (the copy pointer) 0, +0x48 = 0.1f, +0x60 word 0,
  +0x98 1, +0xb2 1, fields to +0x100. READ 0x36848e2-0x3684968: the movement state then builds its first fixed-tick
  property: value byte +0x108 = 0, pointer +0x110 = &+0x108, owner +0x118 = the state, name FString +0x120/+0x128
  (0x18 characters copied from image+0x7731e20, which reads "bSubTickMovementEnabled"). The next property follows the same
  pattern at +0x130/+0x138/+0x140/+0x148.
- READ 0x326ea6f-0x326eab6: the movement component's constructor creates comp+0x488 as a default subobject of the class
  returned by 0x367dc20 (r8 = r9 = that class, call 0x3b4c3b0). 0x367dc20 registers that class with size 0x9e0
  (`mov r9d,0x9e0` 0x367dde3) and a 20-character name. So the holder is of the movement state class.

**A3. Holds with correction: the link is strong but INFERRED, not READ.**
- READ: the class parameters whose no-register function is 0x30b0b40 (`jmp 0x367dc20`) sit at image+0x8780bb0; their
  property array is image+0x7734130 with 0x33 (51) entries (image+0x8780bf0, +0x8780c08).
- READ: entry 0 (image+0x877f800) is `{0x21, 16 bytes, ..., flags 0x0010000000000020, gen 0x2c, element size 1,
  outer size 0x9e0, set-bit function image+0x2514070}`. 0x2c is a native bool. 0x2514070 is `mov byte [rcx+0x108],1; ret`;
  it is shared by six bool parameter records (identical code folding), and this is the only one with outer size 0x9e0.
  Flag 0x20 is the net (replicated) bit. 0x21 = 33 is the name length, the same as the script name's first 17 bits.
- READ: the first four entries have lengths 33, 29, 37, 34 and offsets (bool), 0x130, 0x158, 0x188. The constructor's
  first four native names have 23, 19, 27, 24 characters (bSubTickMovementEnabled, CurrentClimbingPath,
  FloorMaterialFrictionFactor, FloorMaterialSurfaceType: ctors.py and 0x3684907/0x36849b9) at the same offsets. Each
  reflected length is the native one plus 10, so the reflected list is in constructor order.
- Against it, READ: three other properties of the class also have length 33 (entries 35, 41, 42: struct properties at
  +0x770, +0x880, +0x8b0). The 16 bytes after the length (image+0x877f808) do not match a plain 6-bit decode of
  `ABCEV9TQHm60E+JETnxhPlGLe` in any byte or bit order that was tried, so the hash was not reproduced.
- Conclusion, INFERRED: the script writes `true`, and the only bool with a 33-character name in this class is the byte at
  +0x108. The setup's own comment names +0x108, and the measured frame-rate dependence fits only the sub-tick caller.
  None of the files settles it. A bridge read of holder+0x108 before and after the setup step would.

**A4. Holds with correction (one more reader).**
- READ: the byte writers of the holder's property are the two preambles only. F1: 0x3270dea `cmp byte [pawn+0x114],3`,
  `mov [ [holder+0x110] ],r10b` at 0x3270e49. F2: 0x3270ead, 0x3270f0b. They write through the pointer +0x110, which
  is &+0x108 from construction. The value is g = [image+0x8d11868] (0x3270df3, 0x3270eb6).
- Readers, READ: 0x326fb9b, 0x32704a4, 0x3270d50, 0x3270e05/0x3270e53 (F1), 0x3270ec8/0x3270f15 (F2), 0x3271ede,
  0x327538b, **and 0x3682027**, missed before. That last one is a script-callable thunk 0x3682000 with the same body as
  0x3270490: a location accessor. All of them read [comp+0x488]+0x108, the holder, never the copy's +0x108.
- Not read: the generic property (de)serialisers. The state's vtable +0x2b8 = 0x228b7c0 restores a snapshot, and
  +0x2e0 = 0x2296410 interpolates two snapshots into the copy at +0x38. They write every property, this one included,
  into the copy, and a re-simulation restore may write it into the holder. Because each snapshot is captured after the
  setup has set the value, such a restore would write back the same value (INFERRED). The client-side receive routine
  0x229e9a0 returns early when the owner's role is 3 and otherwise clears every state's +0x31 (0x229ea80-0x229ea8e). It is
  a network path and is not taken here (MEASURED holder authority stays 1).
