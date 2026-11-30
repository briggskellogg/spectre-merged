# Sprint: how the body is presented when the movement is stepped by FixedTick (second reading, 2026-11-30)

Rules: file-only. No game, launcher, runner or build was started; the only existing file changed is time-slice.md (one
appended section). Image offsets are image-relative (runtime/client-image.bin). Marks: READ (image offset or file:line),
MEASURED (a number in a named log), INFERRED (and from what). "comp" is the movement component; its fixed-tick interface
is at comp+0x148, so in the interface routines `[rcx+0x340]` = comp+0x488 = the holder (the movement state),
`[rcx-0xa0]` = comp+0xa8 = the pawn, `[rcx+0x348]` = comp+0x490 = the updated (root) component, `[rcx+0x358]` =
comp+0x4a0. Scratch: C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\88bf9b70-7ff8-4353-a345-77c715e55e24\scratchpad\second.

## Short answer

With holder+0x108 = 0, the body is drawn from the interpolation copy at [holder+0x38]. Each rendered frame, Interpolate
(slot +0x40, 0x3271ec0) places the actor at the copy's Location. Earlier in the same manager tick, phase 6 has filled
that copy from two history snapshots at the accumulator's fraction. None of the routines on that path tests the
holder's authority (+0x31) or local (+0x32) byte for the choice of state or for the placement (READ). The tests that do
exist treat authority and local alike. The one branch that would spoil it does not depend on authority. It is the copy's
validity byte copy+0x60, tested at 0x3271f97 and 0x3271fb0. When that byte is 0, Interpolate leaves the actor where phase
3 put it. That is the holder's own Location, set once per step at 0x3270d50-0x3270d6b, so the body would move only 62.5
times a second (case a). In this setup the view state's copy, which belongs to the same pawn's history, is MEASURED to be
filled and smoothly interpolated on every rendered frame. So case (c) is not what happens here today, and no bridge
change is indicated by the reading. What is not measured is the movement copy's own presence and its +0x60.

## 1. What differs between +0x108 = 1 and = 0, routine by routine (READ)

| routine | +0x108 = 1 (sub-tick) | +0x108 = 0 (default) |
|---|---|---|
| F1 FixedTick 0x3270de0 (slot +0x38) | returns without stepping if the input record buffer exists (0x3270e53-0x3270e8d) | jumps to the step 0x3271040 with the fixed step 0.016 (0x3270e7e-0x3270e88) |
| F2 0x3270e90 (slot +0x60) | slices the record dt by comp+0x154 and calls the step (0x3270f15-0x3270fe9) | returns (0x3270f1c -> 0x3271030) |
| step head 0x327107b-0x32710dd | the same in both modes: steps the holder when holder+0x32, holder+0x31 or group+0xb9 is set, otherwise the copy at holder+0x38 | same |
| Interpolate 0x3271ec0 (slot +0x40), state chosen | bpl = 1 when the pawn's role is not 1: rdi = the holder itself (0x3271ede-0x3271eff, 0x3271f6a-0x3271f6f) | bpl = 0: rdi = [holder+0x38] if it is of the movement state class (0x3271f35-0x3271f68), otherwise nothing is done (0x3271f79) |
| Interpolate, actor placement | none in Interpolate (0x3271fc9 `test bpl; jne`) | if copy+0x60: first [comp+0x4a0]+0x178 = comp+0x4c4 (the previous placement), then 0x326feb0(comp, &[copy+0x1d0]+8), i.e. the actor goes to the copy's Location, then comp+0x4c4 = the updated component's new world location (0x3271fce-0x3272032) |
| Interpolate, eye height | not written here | pawn+0x2b0 = copy+0x580 + copy+0x550, and comp+0x4d0 the same (0x32720e3-0x3272100), when the pawn is of the player class |
| Interpolate, capsule | not applied here | 0x571eeb0 with [copy+0x5e0]+8 when it changed (0x3272125-0x3272160) |
| Interpolate, movement mode 1 | not here | if copy+0x964 == 1 and comp+0x445: placement at [copy+0x290]+8 plus a height (0x327219c-0x3272218) |
| Interpolate, velocity | from [rdi+0x210]+8 = the holder's | from [rdi+0x210]+8 = the copy's (0x32720bf), in both modes only when holder+0x31/+0x32/group+0xb9; otherwise it is derived from displacement / dt (0x3272069-0x32720ae) |
| phase 3, slot +0x30 0x3270a60 | no actor sync | once per step (when holder+0x600, the started flag set at 0x3275c3c): if the root component's location differs from holder+0x1b8 and there is a pawn, 0x326feb0(comp, &[holder+0x1d0]+8) puts the actor at the holder's Location (0x3270d0b-0x3270d6b) |
| 0x326fb90 (input direction) | comp+0x4d4 (a cached value) | the normalised first vector of the input record buffer (0x326fbc1-0x326fc8c) |
| 0x3270490 and script thunk 0x3682000 (a location) | [comp+0x4a0]+0x178 | [copy]+0x1b8 (0x32704d7-0x327051c) |
| 0x3275330 (start-up placement; sets holder+0x600 = 1) | takes an initial vector from the input component (0x3275398-) | other branch (0x3275482); not read further |

holder+0x1b8 is the Location value: phase 3 compares it with the root component's ComponentToWorld translation (+0x1d0),
and [holder+0x1d0]+8 is the same field reached through its property pointer (INFERRED from the property layout of A2:
value, pointer, owner, name). comp+0x4c4 (`[rcx+0x37c]` in the interface) is the actor's location after the last
placement, and [comp+0x4a0]+0x178 is the one before it. In sub-tick mode they are written by F2 around its slices (the
first reading's "comp+0x4c4 / holder+0x1b8 pair").

## 2. Default mode, authority and not local (this setup)

The chain, READ unless marked:
1. Phase 6 runs here only because the bridge's tick copy removes the manager-authority jump at 0x2272744 (`jne 0x2272c5a`
   after `cmp byte [rbx+0xb80],0` at 0x227273d; LocalTickGates 0x1eb4, tools/NativeCopyMetadata.h 437). On a dedicated
   server phase 6 and every copy fill are skipped.
2. Phase 6, first loop (0x2272980-0x2272a97). For each group with bit 0x10, the group bytes +0xb8/+0xb9 choose the clock.
   Local (either set): frame = manager+0x1e0, the last stepped frame (it is incremented at 0x227214c-0x2272154 before
   each step), with fraction xmm9 = the accumulator / step, quantised (0x2272862-0x22728d3). Remote (both 0): the
   delayed interpolation clock manager+0x204 / +0x218. It then calls 0x2261d80, which runs the input component's
   Interpolate and then 0x22a4f40(group+0x128 = the history, ...) (0x2261dca, 0x2261e21).
3. 0x22a4f40 looks for two snapshots around the frame (0x22a4ff0-0x22a505a), computes the fraction over their gap
   (0x22a5b20-0x22a5b72) and calls the state's vtable +0x2e0 = 0x2296410 (0x22a62e4). That routine reads a flag from each
   snapshot and stores the second one's in this+0x60 and copy+0x60 (0x229646e-0x229647c), then interpolates into the
   copy (+0x68 lists). Without a later snapshot it takes the newest with fraction 1.0 (0x22a8955-0x22a898a) and restores
   it into the copy through vtable +0x2b8. No test of +0x31/+0x32 occurs in 0x22a4f40 (a search of its 3,932 instructions
   finds none); its reads of the role byte +0x114 sit in logging blocks behind `cmp dword [rsi+8],1` (e.g. 0x22a5093).
4. Snapshots are taken after each step by 0x2261ff0 -> 0x22a2ee0 -> 0x22a30d0 with the step's frame. 0x22a2f14-0x22a2f55
   lets a group with +0xb8 or +0xb9 set capture always, and a remote group only when history+0x220d is set. A world
   test 0x226a530 can veto it (a dedicated-server or console-variable check, not fully read).
5. Phase 6, second loop (0x2272b60-0x2272bd2): 0x2261f80 -> 0x2277b40 -> slot +0x40, the movement Interpolate, which
   reads the copy filled in step 3 of the same tick.

MEASURED, logs/aim-trace-ver60-1.tsv and -2.tsv (2,000 rendered frames each, v60, 240 a second). These are columns
for the view-state holder, whose history is holder+0x78 and whose group is history+0x158 (tools/LocalAimTrace.h
238-267):
- holder authority 1, local 0, group +0xb8 = 1, +0xb9 = 0, group owns the history 1, copy present in 4,000 of 4,000 rows.
  History flags 0x00010101 (+0x220c, +0x220d, +0x220e set). Newest snapshot = simulation frame, and requested frame
  (history+0x1a4c) = simulation frame, in every row.
- The copy's ADSProgress equals `h(F-2) + (h(F-1) - h(F-2)) x remaining/0.016` exactly, where h(F) is the holder's
  value logged after frame F: 280 and 278 rows where h changed, relative error 0 at median, 95th percentile and maximum.
  So the copy is filled and interpolated linearly on every rendered frame. It runs 1 to 2 steps (16-32 ms) behind the
  newest stepped value.
- logs/range-bridge.log: "Local history recycled=1196 maxRetained=257 frame=3808". History is captured every step, and
  the bridge trims it (LocalRangeBridge.cpp 379-408, through the game's own 0x229ce00).

Answer to (2): **interpolated on every rendered frame, one to two steps behind**, provided the movement holder's copy
exists and carries copy+0x60 = 1. The deciding branches, READ:
- 0x3271f79 `test rdi,rdi; je 0x32722c1`: no copy of the right class means no presentation at all.
- 0x3271fb0 `cmp byte [rdi+0x60],0` / 0x3271fc7 `je 0x3272038`: copy invalid means no placement.

In either failing case the actor stays where phase 3 put it, at 0x3270d50 `cmp byte [rdx+0x108],0; jne`. That is the
holder's Location once per step: (a), 62.5 moves a second. It is not (b): phase 3 does snap the actor to the holder
once per step, but Interpolate overwrites that in phase 6 of the same manager tick, before anything is drawn (INFERRED
from the phase order 2-3-4-5-6 inside one tick, 0x22721d5, 0x22722cd, 0x227276b). It is not (c) for the view state
here (MEASURED). For the movement copy it is INFERRED only: same pawn, same history mechanism, but not the same object.
Why November 3 saw a "corrupt interpolation copy" is not read. A fitting explanation is that the groups were then remote
(+0xb8 = +0xb9 = 0). A remote group captures only with history+0x220d set and is interpolated on the clock +0x204, which
here never advances: the bridge comment at LocalRangeBridge.cpp 733-734 says exactly that. The puck's copy was MEASURED
up to 71,796 units from the simulated position in v30 (logs/puck-display-summary-v30a.txt "maxUnusedInterpolatedDistance").
The bridge now forces +0xb8 = 1, +0xb9 = 0 on every group at every history pass (LocalRangeBridge.cpp 388-390).

## 3. A real client's local player at the same branches

READ where an address is given. The client's holder state (local 1, authority 0) is INFERRED: 0x229ea80-0x229ea8e
clears +0x31 on a non-authority owner.
- step head 0x327108c/0x3271082: holder (local) -> the same as here (authority).
- Interpolate velocity 0x327203f-0x3272067 and the proxy block 0x3272224-0x3272254: the same branch as here.
- Interpolate state choice and placement 0x3271ede-0x3272032: no authority/local test, so the same.
- phase 3 sync 0x3270d50: no authority/local test, so the same.
- F1/F2 preamble: pawn role 2 on a client and 2 here (MEASURED role=2), so neither writes the property.
- phase 6 clock: chosen by the group bytes. A real client's own group values are not read. The bridge forces the local
  clock here.
Differences that remain: a real client never runs phase 6 behind a removed authority gate (its manager is not authority),
and it receives server corrections through 0x229e9a0, which this setup never does.

## 4. Other behaviour of the local player that differs between the modes (READ unless marked)

- Time slice: default mode steps 0.016 s 62.5 times a second at every frame rate, so the sprint easing's first call
  gets 16 ms > 5.8 ms (INFERRED from time-slice.md Q4). Sub-tick mode steps per rendered frame in slices of at most
  1/144 s.
- Delay: in default mode the camera follows an actor that is interpolated 1-2 steps behind the newest simulated state
  (MEASURED for the view-state copy). Movement input is applied at the next 16 ms step rather than at the next rendered
  frame (INFERRED: F1 steps only in phase 4). Aim (the view state) is a separate component and its path is unchanged.
- Eye height: in default mode pawn+0x2b0 and comp+0x4d0 come from the copy every frame (0x32720e8-0x3272100). In sub-tick
  mode they are written only by phase 3 from comp+0x5f8 when a height change is pending (0x3270cdd-0x3270ce3). So the
  camera's crouch height eases with the interpolated copy in default mode.
- Capsule size, movement mode 1 placement, velocity: taken from the copy in default mode (table above).
- 0x326fb90 and 0x3270490/0x3682000 return different sources (table above). Their callers are not read.
- Jumping, landing and the step's own handling of input in either mode: not read.

## 5. Part C

No branch in the movement presentation path was found that spoils it for an authority, non-local holder, so no bridge
change is described. If a run shows the body moving at 62.5 a second with +0x108 = 0, the cause is the copy being
absent or invalid (0x3271f79 / 0x3271fb0). Upstream of that is snapshot capture and interpolation (0x22a2ee0, 0x22a4f40,
0x2296410). There is no two-byte jump to remove there; read those before designing anything.

## Open, not read

- The movement holder's own [holder+0x38] (present? of the state class?) and copy+0x60 in this setup. Neither is
  measured. A bridge read of holder+0x108, [holder+0x38], copy+0x60, copy+0x1b8 against holder+0x1b8 and the actor's
  location over a few hundred frames settles it, along with A3.
- Whether the movement holder's history (+0x78) is the same object as the view state's.
- What the first flag of a snapshot (copy+0x60) means; base vtable +0x298 = 0x2289180 (capture) was not read far enough.
- The console variable behind the capture veto 0x226a530 and its value.
- Why the copy runs two steps rather than one behind h(F): the frame label of a capture against the step's own write
  order is not read.
- Why November 3 saw a corrupt copy (only the fitting explanation in 2 is offered).
- The phase of slot +0x68 = 0x3271770 (key 0x20), which places the actor at the holder's Location unconditionally
  (0x3271798-0x32717a3) and applies the capsule and movement mode. If it ran every step it would be the same
  once-per-step snap as phase 3. Its dispatcher is not read.
- The callers of 0x326fb90 and 0x3270490/0x3682000; jumping and landing under each mode; the second body (not
  controlled) under each mode.
