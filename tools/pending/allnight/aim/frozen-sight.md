# The frozen sight: why the drawn sight can stand still while the weapon's aim goes on

Reading only (client image build 173322, the bridge sources, `mod/`, one existing trace). Nothing built, nothing
run, no file of the build touched. Every claim is marked READ (image+0x offset or file:line), MEASURED (a named
log) or INFERRED. Companion to `notes.md` in this folder (not edited by this reading).

Names found in the image (READ, strings at image+0x749f580, +0x749f618, +0x749f5e8, +0x749f648, +0x749e9a0):
the lookup is `UStateReplicationComponent::Interpolate`; its per-state contexts are `InterpolateSnapshotNew`
and `InterpolateSnapshotOld`; the append's comparison context is `CompareStateOld`; the error text is
`%s in error state for actor '%s' (class '%s', authority %d, local %d, role %d), state holder '%s'`.

Objects: H = the presentation history (state+0x78); entries H+0x1e0 (count +0x1e8); requested frame H+0x1a4c,
applied frame H+0x1a50; error string H+0x1fb8 (count +0x1fc0); headers H+0x1fc8 (reference) and H+0x2050 (next),
"latest label" at header+0x80 (H+0x2048, H+0x20d0); flags H+0x220c/d/e, H+0x2212, +0x2213, +0x2214.
State: +0x30 carry-over flag, +0x38 interpolation copy, +0x98 dirty byte, +0xb4 label (frame of its last record).

## Short answer

1. READ. Nothing compares the aim fraction, or any field, to decide "changed". A step's snapshot is labelled
   per state; the lookup takes the largest label of the newest snapshot and exits early when that label is older
   than the previous snapshot (image+0x22a55f9-0x22a5615, 0x22a7cf5-0x22a7d0b).
2. READ. The aim setter does mark its state when the quantised fraction changes (image+0x345cab8-0x345cad8).
3. MEASURED + READ. The stall in the owner's trace does not fit the "nothing changed" exit as read: by the read
   label rules the applied frame would have advanced one more step at the start, and the sight would have blended
   rather than jumped at the end (section 4).
4. READ. The lookup has a second exit that leaves the applied frame and every later state's copy untouched: an
   error raised while one state is restored or interpolated aborts the loop (image+0x22a62a3, 0x22a6e64,
   0x22a7291, 0x22a760c, 0x22a7944, 0x22a7c3d -> 0x22a7c7f/0x22a7c8b/0x22a7c94 -> 0x22a9874, past the write of
   H+0x1a50 at 0x22a7ce8). The error is erased by the next header parse (image+0x227faa0-0x227fac0), so appends
   go on and nothing accumulates. The game writes this text to no log this setup keeps.
5. INFERRED, not proven. The stall is that error abort, on a state at or before the view holder in H's list. It
   fits the three measured features (section 4). Which state, and why, cannot be read offline.
6. No recovery can be named yet. One measurement (reads only) settles it: the error string's text after the tick.

## 1. (a) What decides that a step's state "changed"

Append head image+0x22a2ee0(H, frame, force), READ:
- returns if H+0x220e or H+0x220c is 0 (0x22a2ef0-0x22a2f0e);
- a non-authority history of a local group trims itself above [H+0x222c] = 200 entries through 0x229ce00
  (0x22a2f5b-0x22a3068); an authority history (H+0x220d) skips that (0x22a2f3e -> 0x22a3080);
- skips when the newest entry's frame >= frame, else calls 0x22a30d0 (0x22a3080-0x22a30ab).

Append image+0x22a30d0, READ:
- reference = newest entry; its header parsed into H+0x1fc8 (0x22a3350); a non-empty error string after that
  parse returns without appending (0x22a3355-0x22a35c4);
- whole-snapshot byte copy iff H+0x2214 != 0 and H+0x2212 == 0 and H+0x2213 == 0 (0x22a35f8-0x22a361e);
  H+0x2212 is cleared at 0x22a3628; the copy itself 0x22a4df9-0x22a4e2c runs no per-state pass and clears no
  dirty byte;
- full pass over H+0x180: `cmp byte [state+0x98],0` (0x22a385f); set -> cleared (0x22a388e) and counted dirty;
- carry-over of the old record (0x22a3910-0x22a3d7f) only for a state with +0x30 != 0 that is not dirty;
- otherwise the state is serialised (vtable +0x298, 0x22a3da6) and labelled state+0xb4 = frame (0x22a4145;
  [rbp+0x468] is the frame argument, saved at 0x22a30d0);
- only on an authority history (H+0x220d, 0x22a452b): if the state was not dirty (or a console variable says
  so, 0x22a4501-0x22a4516) and a previous record of the same size exists (0x2280210, 0x22a4930-0x22a4938), the
  new bytes are compared with the reference's (memcmp 0x22a497f); equal -> the label goes back to the OLD
  label (0x22a4988-0x22a499a); different -> it stays the step's frame (0x22a49a3).
- a mid-pass error leaves through 0x22a4dac -> 0x22a4e7b, past the entry's field writes (0x22a4e46-0x22a4e62).

So "changed" is the dirty byte and H+0x2212, and, on an authority history only, a byte comparison of the whole
record that can only withhold a new label. The aim fraction is not singled out anywhere.

image+0x227e8a0 is the engine's parallel-for (count, body, flags), not a comparison. Tick phase 5
(0x2272428-0x2272599) either appends directly from 0x2261ff0 or, when 0x226a530(world) is true, runs the body
0x227b530 -> 0x2273190 -> 0x22a2ee0 per history. The value of 0x226a530 in this setup is not read.

The dirty mark is inlined (521 sites): `cmp byte [owner+0x98],0; jne skip; mov rcx,[owner+0x78];
mov byte [owner+0x98],1; test rcx,rcx; je skip; mov byte [rcx+0x2212],1`. H is flagged only on the 0 -> 1
change of the state's byte. H+0x2213 is never set anywhere in the image (three references: 0x22a3610,
0x22a39a7, 0x22a4d2f). H+0x2214 is 1 from the constructor (0x229bf06-0x229bf24) and set to 0 for good when a
state with +0x30 == 0 registers (0x22aa165-0x22aa18c); the base state constructor sets +0x30 = 0 and
+0x98 = 1 (0x22889f0: 0x2288a05, 0x2288ab4); two classes set +0x30 = 1 (0x3699a03, 0x375554c). Other writers
of +0x30 are not read, so the value of H+0x2214 for the body's history is not known.

The aim setter image+0x345c9e0 (from the weapon script, thunk 0x37e8a51), READ: writes the float, quantises to
24 bits, and when the quantised value differs marks the owner [holder2+0x120] with the pattern above
(0x345cab8-0x345cad8).

## 2. The lookup (`UStateReplicationComponent::Interpolate`, image+0x22a4f40), READ

- F = requested frame, written to H+0x1a4c (0x22a4fb1); next = lowest entry with frame >= F, prev = highest
  with frame < F (0x22a4ff0-0x22a505a); next's header parsed into H+0x2050 (0x22a5081-0x22a508e). The header
  reader sets header+0x80 to the largest per-state label in the snapshot (0x227fac7, 0x22800d0-0x22800dc), and
  at its start empties the error string it was given (0x227faa0-0x227fac0; the pointer is header+0x78,
  set at 0x227fa0b).
- a non-empty error after that parse: the text is decorated and the routine leaves (0x22a5093, 0x22a55e0-0x22a55f3);
  the same after the previous header's parse (0x22a5b04).
- `mov ecx,[H+0x20d0]; cmp ecx,[prev]; jl 0x22a7cf5`: latest label of next < prev.frame -> the "nothing
  changed" path: leave if applied == next.frame or latest <= applied; else restore the newest once and
  applied = next.frame (0x22a7cf5-0x22a7d0b, 0x22a8911).
- otherwise the per-state loop over H+0x180. Per state: skip when a console variable is on and
  copy+0xb4 >= the state's label in next (0x22a5d9d-0x22a5dc3); label in next < prev.frame, or header bytes of
  prev and next differ, or no record in prev -> the record of next alone (0x22a5e32-0x22a5e53 -> 0x22a761b);
  [next header+1] != 0 -> next's record restored straight into the copy (0x22a6ecd-0x22a6ee3, vtable +0x2b8,
  the error string passed in r9, copy+0xb4 = the label at 0x22a6f00); else old record then interpolation
  (vtable +0x2e0, 0x22a62e4).
- after each of these steps `cmp dword [rsi+8],1` with rsi = H+0x1fb8 (0x22a4fe8): a non-empty error decorates
  the text and leaves the loop through 0x22a7c7f / 0x22a7c8b / 0x22a7c94 to 0x22a9874. That way out does NOT
  pass 0x22a7ce1-0x22a7ce8, the only place this path writes applied = prev.frame. States later in the list are
  not touched in that call.
- the loop's normal end 0x22a7c70 -> 0x22a7cba -> 0x22a7ce8 writes applied = prev.frame.
- the lookup writes no dirty byte and no H+0x2212.

The view component's per-frame routine image+0x34557f0 (table image+0x76b3d30, slot +0x40) draws the sight
from the copy [holder2+0x38] with no test of authority or local (0x3455b34-0x3455bb4).

## 3. (b), (c) What changes every step, and what the menu leaves

READ. View FixedTick image+0x3455cd0 (slot +0x38): with an authority holder1, the buffer id equal to the
group's history id (0x3455d5f-0x3455d6f) and at least one input record, every record counts as different,
because `cmp rcx,rbx; jne 0x3455e47` at 0x3455e2e compares the two elements' addresses; holder1 is therefore
marked on every fixed tick (0x3455e47-0x3455e67). The pre-snapshot routine 0x34551d0 (slot +0x48) writes an
int and three vectors and marks only on change (0x3455209-0x3455497). The record routine 0x22665e0 appends a
record on every rendered frame whatever the player does (0x22672a6-0x226735d), unless input+0xe8 or
input+0xf0 is null (0x2266632, 0x2266648-0x2266698).

MEASURED (`logs/aim-trace-player-2.tsv`, v60): the every-step change IS there in the owner's session right
before a stall (rows 947-950: historyApplied = frame - 1 on every row). So the buy menu has not switched it off
for the session.

READ, menu: bundle 100967-100985 `TogglePurchaseMenu` -> `setScreenWithObject` (167548-167555) or
`ClearScreens`; bundle 95340-95343 `SetMenuInputMode(...)`; bundle 58608-58625 `enableAxisInput(!inputBlocked)`.
The native body taken to be SetMenuInputMode (INFERRED from name length and signature; thunk 0x36a7ab0, body
0x36a7b6b-0x36a7c2f): on -> controller+0x99c = 1 and each listed action blocked through 0x2269ea0 (a release
event appended, the name added to input+0x3d8, 0x2269f26-0x226a070); off -> controller+0x99c = 0 and the set
emptied. By this reading the menu leaves nothing behind that stops records or marks. `enableAxisInput`,
`refreshEnableQueries` and the window's focus and capture are not read.

## 4. What the owner's trace says against each exit

MEASURED, `logs/aim-trace-player-2.tsv`:
- rows 951-956: holderProgress changes on every rendered frame (0.979, 0.956, 0.933, 0.910, 0.887, 0.864), four
  per step: the weapon's setter runs between steps, the capture once per step.
- rows 953-956 (frame 6740, applied 6739): copyProgress 0.99098, 0.97949, 0.96830, 0.95693 at fractions
  0.207, 0.471, 0.728, 0.989 of the step: a blend from 1.0 to 0.9564, which is holderProgress of row 952. So
  snapshot 6740 holds the changed value.
- row 957 on (frame 6741 to 6783): requested = newest = frame, count +1 per step, applied 6739, copy
  0.956931889 unchanged; the holder goes on to 0 (0 by row 1118).
- row 1122 (frame 6784, fraction 0.22): applied 6783 and copy, x, w all 0 on the first row.
- rows 173-178: the same shape at the first stall (applied 6536 through frame 6537, standing from 6538).
- historyFlags 00010101 throughout (H+0x220c, +0x220d, +0x220e set); group bytes 1,0.

Against "nothing changed" (INFERRED from the READ rules of sections 1 and 2):
- snapshot 6740 holds a changed aim record; every read path that serialises a changed record labels it with the
  step's frame (0x22a4145, 0x22a49a3), and a byte copy or carry-over keeps that label. Then the newest label at
  F = 6741 is >= 6740 = prev.frame, the test at 0x22a5615 is false, the loop runs and applied becomes 6740.
  MEASURED applied stays 6739.
- at the end the copy is 0 on the first row at fraction 0.22. A blend from a stale 0.9564 would read about 0.75.
  So snapshot 6783 already held 0: the snapshots taken during the stall held the moving value, which a chain of
  byte copies or carried-over records would not.
Both points hold only if the read label rules are complete; a rule not read could still make it this exit.

For the error abort (INFERRED): the applied frame is left where the last complete call put it (6739, written at
F = 6740); requested and the appends go on (the next append's header parse erases the error before its own
test); the snapshots hold true values, so the first complete call shows the sight at its true place at once.
Not explained by reading: which state raises the error, why it starts at an aim change (first stall: the step
the aim-in completed; second: the step after the release was first captured), why it ends, and why no scripted
session has shown it. The stall cannot be settled offline.

Other candidates read and not supported: the bridge's trim (rows 179, 360, 539, 719, 902, 1095 are not stall
starts or ends; 0x229cbd0 and 0x229ce00 only move entries between the list H+0x1e0 and the pool H+0x1f0);
a dirty byte standing at 1 with H+0x2212 clear (no path found, and it would give stale snapshots);
the forced re-capture and its restore 0x229d490 (only with force set, 0x22a313b-0x22a323a; phase 5 passes 0).

## 5. (d) Our own part

READ:
- `tools/NativeCopyMetadata.h` 437: the tick copy removes the jumps at image+0x2271ffe and 0x2272744; the
  second is what lets phase 6, the lookup, run for these bodies at all
  (`tools/pending/sprint/fixed-tick-presentation.md`). 461: gate removed in the state machine's per-frame copy.
  1835-1837 and `tools/LocalAimPresentation.h`: the step-start copy for local bodies.
- `tools/LocalRangeBridge.cpp` 379-409 and 733-737: every 750 ms group+0xb8 = 1, +0xb9 = 0, and for an
  authority history above 256 entries the game's own trim 0x229ce00 (403). 233-237: the trace sample runs after
  the tick copy returns. `tools/LocalAimTrace.h` 224-268: reads only.
- No write of H+0x2212, +0x2213, +0x2214, +0x222a, +0x1a50, the error string, or any state's +0x30 / +0x98 in
  `tools/LocalRangeBridge.cpp` or `tools/Local*.h` (grep). No write to a history, copy or holder field from
  `mod/*.js` (grep: only `HasFixedTickAuthority`, `LibFixedTick.GetCurrentFrame`, `FixedTickInputProxy` reads;
  `mod/activate-simulation.js` 1 activates the fixed-tick manager; `mod/restore-local-swap-queue.js` 40 binds
  `OnFixedTickBP`).

So both exits are the game's own code, and a real client drew its own sight from the same copy filled by the
same lookup. What is ours is the situation the code runs in: the body's history is an authority history
(H+0x220d = 1, MEASURED flags 00010101) read by a lookup that a real authority never ran. On an authority
history the append runs the `CompareStateOld` block and never trims; snapshots carry authority = 1 in their
header (entry+0x1f, 0x22a4e4d-0x22a4e54), and the restore is told the header's flags (r8b at 0x22a6edc).
Whether that is what makes a state's restore fail is INFERRED and unproven.

## 6. (e) A real client

READ: a client's own body had a non-authority history of a local group: it captured every step through the
same append (0x22a2f14-0x22a2f55), trimmed itself at 200 entries (0x22a2f5b-0x22a3068), and never entered the
comparison block (0x22a452b). INFERRED from that: on such a history every serialised state is labelled with the
step's frame, so the newest label equals the newest frame and the "nothing changed" exit is not taken unless
the byte copy or the carry-over applies (H+0x2214, state+0x30: values not read). The server's state for a
client's own body arriving every tick, and what applied it, is not read here: the routines that write a
received snapshot into H were not followed.

## 7. The one measurement (reads only)

In the bridge's aim trace, after the tick copy returns (`tools/LocalRangeBridge.cpp` 233-237), for the traced
view holder's history H: the error string, count at H+0x1fc0 and text at [H+0x1fb8] (UTF-16), written out
whenever it changes. It must be read there: the next append's header parse erases it (0x227faa0-0x227fac0).
- a stall row with count > 1: the abort is proven, and the text names the context (`InterpolateSnapshotNew`
  or `...Old`), the actor and the state holder. The recovery is then read from that state's restore.
- count <= 1 on every stall row: the abort is refuted and the exit is "nothing changed" after all. The same
  trace should therefore also carry H+0x20d0, H+0x2048, H+0x2212, H+0x2214, and for both view holders
  (view+0xd0, view+0xe8) +0x30, +0x98, +0xb4, to show which label rule was not read.
It needs a session in which the stall happens; no scripted session has shown one so far
(`mod/probe/aim-matrix.js` 11-13). The columns are a change to `tools/LocalAimTrace.h` (reads of heap fields).

## 8. Recovery

None can be named from reading. No routine of the game was found switched off that would prevent either exit,
and no server message was identified that this stands in for. Keeping some state changing, forcing a full
pass, or writing the applied frame would hide the fault and is not a recovery.

## 9. Open

- which state raises an error in the lookup, if any; the writers of the error text inside the states' restore
  and interpolation routines are not read.
- the value of H+0x2214 for the body's history, and the writers of state+0x30 other than the two constructors.
- the value of 0x226a530 (the parallel pass) in this setup.
- writer of view+0x130 (the int the pre-snapshot routine copies).
- `enableAxisInput`, `refreshEnableQueries`, window focus and capture after the buy menu.
- the SetMenuInputMode body is identified by signature only.
- how a received server snapshot entered a client's own history.
- whether the game logs the error text anywhere: the lookup itself calls no log routine on that path, and
  `%LOCALAPPDATA%\Spectre\Saved\Logs` holds no game log.

## 10. Second reader's check (December 2; an attempt to refute the reading above)

File-only. Nothing started, nothing built, no file touched but this section. I disassembled the append
(image+0x22a2ee0-0x22a4e9e), the lookup (0x22a4f40-0x22a98a8), the header reader (0x227fa30-0x2280155), the manager
tick (0x2270890-0x2272c00) and the routines named below myself, and read the traces row by row.

### 10.1 What holds (READ or MEASURED again by me)

- Claims 1, 3, 4, 5, 7, 8, 9, 13, 14, 15, 16 (structure), and the MEASURED claims 6, 10, 11, 17: confirmed at the
  offsets given. `[rbp+0x468]` in the append is the frame argument (entry rsp+0x10; 8 pushes, sub 0x518,
  rbp = rsp-0x418). The only writers of the applied frame in the image are 0x22a7ce8 (loop end), 0x22a8911
  ("unchanged" path), 0x22a89a5 (no pair of snapshots) and 0x226221b (sets 0 after a trim of newer entries); every
  way out of the per-state loop that does not pass 0x22a7ce8 is behind `cmp dword [rsi+8],1; jg`.
- The lookup's frame for these groups is manager+0x1e0 because group+0xb8 is 1 (0x2272994-0x2272a27), and that byte
  is the bridge's (`tools/LocalRangeBridge.cpp` 389-390, 736-737). MEASURED 1,0 on all 8,000 rows of player-1 to -4.

### 10.2 Corrections

1. Claim 2 is READ only at the call sites. image+0x2280160, 0x2280210, 0x2280290 and 0x2280300 are jumps through a
   run-time table (`mov rax,[rip+..]` = image+0x845eab0, which holds a heap address; slots +0x2d98, +0xc10, +0xa430,
   +0xd318). Their bodies are not in the image. "Has a record", "record size" and "old label" are INFERRED from use
   (carry-over 0x22a3d1d-0x22a3d73: the second's result times 8 is the bit count copied, the third's result is written
   to state+0xb4). The header table itself is READ: 12-byte entries, label at +8, largest kept (0x22800d0-0x22800dc).
2. A third caller of the append was not looked at: image+0x227185d, with force = 1, in the manager's re-simulation
   loop (0x227156b-0x2271893). READ: the whole block is skipped when manager+0xb80 is set (0x22712a4
   `jne 0x2271948`); MEASURED `authority` = 1 on every row. Not reachable here. No change to the reading.
3. The error contexts are seven, not two (READ, strings referenced in the lookup): `... Interpolate NewMetadata`
   (0x22a538c), `OldMetadata` (0x22a58d1), `InterpolateSnapshotOld` (0x22a6078), `InterpolateSnapshot` (0x22a6ca3),
   `LoadSnapshot` (0x22a70c0, 0x22a778b), `OldEntryMetadata EndScope` (0x22a743f), `NewEntryMetadata EndScope`
   (0x22a7a8d). The game's names: the append is `UStateReplicationComponent::SerializeAllStateData`.
4. Section 4, second point ("a blend from a stale 0.9564 would read about 0.75, so the snapshots held the moving
   value") does not prove what it says. Two READ paths set a copy at once without a blend: the state's label in the
   newer snapshot older than the previous frame (0x22a5e32 -> 0x22a761b), which is the ordinary case for an aim that
   stopped changing 30 steps earlier; and byte 1 of the newer header (0x22a5e59 -> 0x22a6ecd), which the append sets
   from H+0x222a (0x22a30ef, 0x22a36b0), a byte eleven game routines set to 1 (0x30c473a, 0x30cc5ac, 0x326f3aa,
   0x3270b9b, 0x327b327, 0x327b933, 0x3284009, 0x32e88d0, 0x3682267, 0x3682385, 0x36c1127). The second would give 0
   at once from stale snapshots too. The first point of section 4 carries the inference alone.
5. Section 7, "no scripted session has shown one so far", is out of date. MEASURED (run `aimmatrix1`, December 1,
   v65, scripted; `python tools/pending/allnight/aim/read-aim-matrix.py aimmatrix1`, runs 6, 7, 8): in every trial of
   the sets `air`, `move` and `sprint` the weapon's aim completes in 204-207 ms and the drawn sight never starts
   (s-first "-", flag LATE, 17 pistol trials; `notes.md` section 10 has the rifle's). The history's applied frame was
   not recorded in that run, so whether it is this stall is not known. But the drawn sight standing while the weapon's
   aim goes on has been produced by a script, on every aim made while the body moves or is in the air.

### 10.3 The first point of section 4, tried and not broken

READ: a state's label in a new snapshot is either the step's frame or the label it had in the reference (the newest
entry); so labels never fall from one snapshot to the next, and the largest cannot fall while the state stays
registered. MEASURED: snapshot 6740 differs from 6739 in the aim record (copy on rows 953-956 =
lerp(holder row 948, holder row 952) to six places). So its label is 6740 on every read path, the largest label of
6741 is at least 6740 = the previous frame, 0x22a5615 does not jump, the loop is entered, and every way out of the
loop without an error writes applied = 6740. MEASURED 6739. I found no read path that gives 6739 there.

A third case, not in the note (MEASURED, `logs/aim-trace-player-3.tsv`): an idle stall (applied 7096) is still
standing on rows 50-53 (frame 7120, copy 0), and rows 54-57 (frame 7121, applied 7120) are
lerp(holder row 49 = 0.0544, holder row 53 = 0.1098) to five places. So snapshot 7120 already held the first changed
value, and the lookup of frame 7120 still applied nothing. By the read rules that lookup entered the loop too.
So the stall also ends one step later than "nothing changed" allows, as it begins one step later in player-2.

With claim 5 this goes further (INFERRED): a controlled body's input-step state is marked on every fixed tick, so
its history's largest label is the newest frame on every step and the "nothing changed" exit is never open to it.
MEASURED in keeping with that: the scripted idle traces apply on every step. Then each of the owner's stalls on the
controlled body, the idle ones too, is either the abort or a lapse of that mark (no input record, ids unequal), and
a lapse alone does not explain a stall through an aim change.

It stays INFERRED: the four helpers of 10.2.1 are unread, and that the object the aim setter marks
([holder2+0x120]) is the state in H's list is not read.

### 10.4 What was not looked at: the movement state

- MEASURED and already in the record (`FIRST-PRINCIPLES.md` 1531-1534, run `timeslice1`, November 30): with the
  game's own fixed-tick movement the body is not placed by the interpolation while it moves ("the corrupt
  interpolation copy of November 3, still corrupt for the movement state"), and it comes back when the body stops.
  The reading asked for next there was this same pair of routines (0x22a2ee0, 0x22a4f40).
- MEASURED (10.2.5): the sight is not drawn in any scripted trial that moves or jumps, and is drawn again when the
  body is still.
- READ (claim 8): an error on one state leaves every later state's copy untouched.
- INFERRED, not proven: the state that raises the error is the body's movement state (or another state that changes
  only while the body moves), ahead of the view holder in H's list; the owner's stalls are the stretches in which
  the owner moved. Against it, unexplained: in player-3 the stall ends one step after the aim-in begins, and a body
  does not stop within one step; in player-2 two short idle stalls (rows 1632-1765) come after the body swap of
  6282 ms, on a body the owner no longer controls. No trace or recording of the owner's has a speed column, and no
  scripted aim trace was taken on a moving body (`logs/hands-off-ver60.txt` 1: stage `aimtrace` stands still).
  Whether the movement holder shares the view holder's history is not read (heap).

### 10.5 The recovery after this check

Stands, with three changes. None can be named from reading. The measurement of section 7 is the right one and is
reads only. Changed:

1. It need not wait for the owner's session. One unattended run can take it: the existing probe's `stand`, `move`,
   `stand` sets with the bridge's `aimtrace` beside the `move` set (`runner-aimtraceonly.patch`, `notes.md` 10.6).
   Even with today's columns that run says whether `historyApplied` stands still while the body moves.
2. Columns to add (heap reads, `tools/LocalAimTrace.h`, a staged build): H+0x1fc0 and the text at [H+0x1fb8]
   whenever it changes; H+0x20d0, H+0x2048, H+0x2212, H+0x2214, H+0x222a; for view+0xd0 and view+0xe8 the bytes
   +0x30, +0x98 and the label +0xb4; whether [holder1+0x148] and [holder2+0x120] are the holders themselves; the
   body's speed. The text can carry any of the seven contexts of 10.2.3; it names the actor and the state holder.
   INFERRED, not read: nothing between the lookup and the end of the manager's tick parses a header of H again
   (the next parse is the next tick's), so a read after the tick copy returns sees the text.
3. What the run decides. Move rows with applied more than one frame behind and a text: the abort is proven in a
   scripted session and the state is named; if it is the movement state, this and the open item of the sprint work
   are one fault, and the recovery is read from that state's restore and interpolation, not from the view state.
   Move rows with applied = frame - 1 and copy 0: the moving fault is a different one, and the owner's stall still
   needs a trace of the owner's own session. Stall rows with no text: the abort is refuted and the label columns
   show which rule was not read.

Not a recovery, as before: keeping a state changing, forcing a full pass, writing the applied frame, or clearing
the error string. No launch is allowed now; the run needs the owner's go-ahead.
