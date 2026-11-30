# The time slice of the movement step: design of the recovery (2026-11-30)

Nothing was started for this note. Marks: READ (image offset or file:line), MEASURED (number, named log), INFERRED.
The readings it rests on: `time-slice.md` (first reader, with a second reading that tried to refute it),
`fixed-tick-presentation.md` (second reader), `run-design-facts.md` (the runner, the reader and the control numbers),
`switch-build.md` (the patch, the read-only switch script and their tests), `../block-1130/run-firstaim2.md`.

## What is wrong

The owner plays at 240 frames a second and sprint does not start. The game's own movement step (image+0x3271040)
eases a sprint quantity toward 1 by `1 - 10^(-dt/T)` per call and puts a result of 0.1 or less back to 0 (READ), so a
first call must get a time slice longer than about 5.8 ms (T about 0.13 s for the pistol, MEASURED).

The step has two callers and one switch (READ, both readers):

| | FixedTick (image+0x3270de0) | sub-tick entry (image+0x3270e90) |
|---|---|---|
| called from | the manager's step loop, 62.5 times a second | the input component's replay of its per-frame records |
| time slice | always 0.016 s (manager+0x1c8 = 1/62.5) | the time since the previous record, about one rendered frame, in pieces of at most 1/144 s |
| steps the movement when | state +0x108 is 0 (the game's default) | state +0x108 is 1 |

State +0x108 is registered by the state's constructor as `bSubTickMovementEnabled` and set to 0 (READ). In native code
only the authority writes it, from a console variable whose default is false (READ). **Our own range setup writes it:**
`mod/configure-native-local.js` line 22 has set it true on both bodies since November 3, to draw the body from the
simulated state because the interpolation copy was then corrupt (READ, `SPECTRE-MERGED.md` 118; the script's hashed
property is that byte: INFERRED from the reflection data, not READ). So the movement here is stepped once per
rendered frame: 4.17 ms at 240 (MEASURED from the v60 traces), below the 5.8 ms the sprint needs. At 120 and 160 the
slice is long enough, at 180 only a long frame starts it: exactly the pattern of run `sprintfps1`.

## The recovery

Take the stand-in out. `tools/pending/v65-fixed-tick-movement-setup.patch` removes that one line, so that the state
keeps the game's own default: the movement is stepped by the game's fixed tick of 16 ms and drawn between steps by
the game's own interpolation. No bridge build: the second reader found no authority branch on the drawing path
(unlike the aim's, image+0x3454df0, cured in v60), so there is nothing for the bridge to step around. Nothing is
tuned; no number is written anywhere.

What is the game's own: the fixed tick, the step, the sprint easing and its snap, the history snapshots, the
interpolation into the copy (state +0x38), the placement of the body from the copy (image+0x3271ec0).

What stays a stand-in of ours on this path, unchanged by the patch: role 2 on the controller and the two bodies
(`mod/configure-native-local.js`); the bridge's copy of the manager's tick with the two authority jumps removed, so
that input collection and presentation run although the game is its own authority; the group bytes that select the
local clock (`tools/LocalRangeBridge.cpp` 388-390); the limiter switched off with the 240 cap (v58).

What cannot be had or is not known:
- Server corrections do not exist here.
- What the live servers set the console variable to is not in the client. The default is false. Under the sub-tick
  mode the game's own code cannot start a pistol sprint above about 170 frames a second, which does not fit a live
  game played at 240 (INFERRED; the owner's memory of the original is the only other evidence).
- Whether the movement state's own interpolation copy is present and valid in this setup is not measured. For the
  view state of the same pawn it is (MEASURED, v60 aim traces: filled and linearly interpolated on every rendered
  frame, one to two steps behind). If the movement's copy is not valid the body would move only with the 62.5 steps
  (image+0x3271f79, 0x3271fb0). The run's term P3 measures exactly this.

What the player will meet if it is adopted, by the reading: sprint starts at any frame rate; the body's own motion is
drawn one to two simulation steps (16 to 32 ms) behind the simulation and a movement key takes effect at the next
16 ms step, as the game's default mode does on a real client; turning the view is not part of the movement state.
The crouch camera's height then comes from the interpolated copy on every frame.

## The proof

`timeslice-runs.json` (terms) and `run-timeslice-block.cmd` (the block), read with `read-timeslice.py <tag>`.
Two sessions with the same stage list, about sixteen minutes with the game closed, only on the owner's go-ahead:

1. `tscontrol1`: today's build untouched: the control. It must show today's fault (no sprint at 240).
2. `timeslice1`: the patch applied by the block file for this session and taken out again directly after it, whatever
   happened.

Each session: a first range entry (frame cap 240, the switch's read-only report, move, the sprint windows, aim,
recoil, gate, hitsetup, leave), a second entry (report, the sprint windows, gate, hitsetup), then a tail that
decides nothing about sprint (the walk through three ability kits; the heavy rifle taken and the sprint windows with
it). The control alone ends with the rifle's sprint windows at a cap of 120.

Deciding, in short (the letter is in the json): 36 setup steps in every entry; the switch reads false on both bodies
after the patched setup; at 240 frames a second with no picture the top speed rises above 600 within 300 ms in every
sprint window of both entries, reaches 670.3 and is back at 504 within 400 ms of release, and the body runs at 640 or
more; run 503.3, walk 261.1, crouch 170.5; what is drawn stays steady frame by frame (no stalls, no backward steps);
aim-in and aim-out as before with no backward step of the sight; recoil as in the control session; the puck, the swap
and the six hits with their feedback lines in both entries; the three kits not worse than in the control session; both
sessions closed by the runner with the settings unchanged. Written down beside the control: the response to a
movement key (today 8 to 9 ms), the jump, the crouch camera, and the rifle's sprint.

What the control's last windows are for: if the rifle's sprint does not start at a cap of 120 under today's
arrangement, where the pistol's does, its ease time is above 0.152 s and the sub-tick mode could never have started a
rifle sprint at any frame rate. The live game can then not have run that mode with sprint working. That would be
measured evidence, beyond the default, that the fixed tick is the original.

The block changes nothing in the owner's build: the patch is out again when it ends. Whether a passing patch goes in
is the owner's word.

## Not covered by this block

- The other three ability kits, the trap, the death and flinch presentation and the kill feed were all proven with
  the sub-tick switch on. None of them reads the movement mode as far as read, but none has run under the fixed tick.
- The second, uncontrolled body under the fixed tick beyond the swap in the `gate` stage.
- The sniper's sprint (434.2 before and during at 240: `sprintrifle1`).
- The aiming complaint: the aim does not pass through the sub-tick entry (READ, `time-slice.md` Q5), so this change is
  not expected to alter it. `firstaim2` at a cap of 160 did not reproduce the delayed first aim either.
- The feel of it. The response to a movement key grows by one to two simulation steps under the fixed tick (by the
  reading); only the owner can say whether that is how the game felt.
