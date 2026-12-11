# Three bodies, stage 9: only the top half of the puck, and its light, in the colour of the body it will move. Terms.

Written 2026-12-11 before any run. One unattended session, tag `threebody9`, started by `run-stage9.cmd` as a process of its own and only on the owner's go-ahead (one go-ahead covers one launch). The command is made by `make_stage9_cmd.py` here from `../stage8/run-stage8.cmd` (never edited by hand; the generator reproduces it byte for byte). Judged by the ANSWER and OUTCOME letters in `logs/threebody9-readings.txt` (reader `tools/read-three-body-stage9.py`) and a direct look at the raw files for every reading a conclusion rests on. Nothing here has run. The reader was rehearsed on the step's own replies to a stand-in and on probe replies shaped like threebody8's; the command was dry-run with a stand-in runner. Nothing more has been done.

## Why

The owner's words after threebody8: "only the top half of the puck should be the new color. and the light in the middle. the bottom or right half should be the original color."

Version 3 of `mod/candidate/three-body-puck-paint.js` (its head comment is its spec) paints only `T_DualityPuck_BCL` (the top half, with the chevron) and writes the light levers; the other half (`T_DualityPuck_BCL_02`) keeps the game's texture unless the owner paints a copy of it. `tools/prepare-puck-textures.py merge` now writes a ready picture of the other half only from the owner's painted copy, and removes one an earlier merge left. Today `runtime/puck-textures/ready/<body>/` holds only `T_DualityPuck_BCL.png` (MEASURED 2026-12-11: 698,746 / 696,743 / 699,167 bytes for alpha / beta / omega).

This session asks, once:

- Does the top half of the puck in hand show the next body's colour, for every body the key offers, in two bodies in control, while the other half keeps the game's look?
- Which light lever lights the middle of the puck: none, the emissive lever, the point-light lever, or both? (A person judges this from the series pictures; no number decides it.)
- Do the thrown puck and the disc take the top half's picture, and is threebody8's grey block on the second body's puck gone?
- Does `off` give back the game's look, and is the step gone at the next range entry?

## Before the go-ahead: what the owner accepts

- Version 3 has never run in the game. Writing into the game's own dynamic instance (the second body's puck) is INFERRED from the engine's rule and from threebody8 reply 47 (MEASURED: the second body's hand slots after the gate are the game's dynamic instances over the constants, with their own Erosion scalars).
- The step writes `Point Light Color` = hue x 30 and `Emissive Color` = hue x 10 (READ step 125-127 and its head comment). What either does on screen is not known.

## What is run

As stage 8 (read `../stage8/terms.md`, "What is run"): build v81, the launcher's in-game setup with the travel word, `../stage3/session-runner.patch` (the runner only) in for this one session and out again, proven by hashes; the same probes; the same guards. Changed or added:

- **Required files**: the three ready top-half pictures (not six) and the stage 9 reader.
- **A new read-only refusal**: a `runtime/puck-textures/ready/<body>/T_DualityPuck_BCL_02.png` without the owner's copy `runtime/puck-textures/<body>/T_DualityPuck_BCL_02.png` stops everything (else the other half would be painted against the owner's words). It is checked after the launcher checks and before git.
- **The step's words**: `state`, `on`, `off`, `light-none`, `light-emissive`, `light-point`, `light-both`. `on` sets the default light, emissive.

## The stage list

`PLAN` in the reader; written out again in `make_stage9_cmd.py` and compared. 127 stages, 112 of them script stages, 27 pictures. c1 = the body in control at the start, c2 = the body the gate puts in control.

1. The game's look, both next bodies of c1: P read and a picture each (`c1-game-1`, `c1-game-2`, one key press between).
2. `on`: step state and a picture for both next bodies (`c1-paint-2`, `c1-paint-1`).
3. One next body held, puck in hand: `light-none`, `light-emissive`, `light-point`, `light-both`, each followed by step state, KW state and a series of 4 pictures 130 ms apart (`series-4-130-<word>:1`; the series takes 390 ms, the runner then waits 1 s); then `light-emissive` again.
4. P read with the step on.
5. The gate, P watching (thrown puck and disc).
6. c2: step state, P read and a picture for both next bodies (`c2-paint-1`, `c2-paint-2`).
7. `off`: step state, P read and a picture for both next bodies (`c2-off-2`, `c2-off-1`).
8. Leave and re-enter, the control: c1 read and picture; the gate; c2 read and picture for both next bodies (`e2-c1-game-1`, `e2-c2-game-1`, `e2-c2-game-2`).

The runner's own waits add to 109 s (stage 8: 75 s). Stage 8 took about 5 minutes from start to end (MEASURED: 23:36:04 to 23:40:58), 4 minutes 2 s of it from the first stage. With about 0.5 s per script stage round trip (threebody8, MEASURED) and the same gate, leave and load times, this session should take about 6 minutes (INFERRED).

## The answers

ANSWER letters, in this order: S I H B L T O E C X. G (the game's own state) is listed only and never fails. **Y** = no letter: the pass. The reader prints every reading, marks a failing one with `!!`, prints the letters and exits 0 only for Y.

- **S**: the setup did not install both three-body steps.
- **I**: `on` did not install, or did not load exactly the top half per body (an other-half picture loaded without the owner's copy fails it).
- **H**: in each state with the step on, the hand's top-half row does not show the next body, is not painted, is not in its slot, does not read back, or its parent is not `MI_DualityPuck_Body`.
- **B**: the other half (`T_DualityPuck_BCL_02`) was painted, or its slot does not hold `MI_DualityPuck_Body_2` (the constant, or a dynamic instance over it) with the game's texture; also in the probe's reads.
- **L**: a light word did not set its mode, or a written lever did not read back (emissive = hue x 10, point = hue x 30; none writes nothing).
- **T**: the thrown puck's or the disc's top half was not painted, their other half was, or the probe did not see them.
- **O**: `off` did not put every slot back (values and textures), or a probe read after `off` still finds our picture in an instance, or a picture after `off` is not the control's look (see C, 1).
- **E**: the step is still there at the second entry, or the control's slots are not the game's.
- **C**: the pictures as numbers (below).
- **X**: anything else: a missing reply or picture, a wrong body, the series file's guard lines, the ready listing (top half for all three bodies; no other half without the owner's copy), the lists before and after not the same.

## The colour numbers (C)

C alone never decides that the colour is right or wrong to the eye; a person looks at every picture. Pictures are 1280 by 720; the boxes are in those pixels.

1. **Two boxes.** Top half: x 215-265, y 500-540. Other half: x 380-420, y 590-630.
   - The top box must read the body's hue within 20 degrees (alpha 51, beta 209, omega 359) with an HSV saturation of 0.5 or more. MEASURED on threebody8: 003 (omega) hue 359.0, saturation 0.96; 004 (beta) 213.4, 0.952; the grey block of 005 and 006 reads 0.108 and 0.153, and fails. The 20 degrees are chosen, not measured.
   - The other box must stay within 42.4 (largest difference of a channel's mean) of its partner picture of the game's look. MEASURED on threebody8: same-look pictures differ by 2.4 (001/002), 21.2 (001/009) and 20.0 (002/009); 42.4 is twice the largest. Version 2's painted other half differs by 162.7 (003/002) and 163.0 (004/001), and fails.
   - Partners: `c1-paint-1` and every series picture with `c1-game-1`, `c1-paint-2` with `c1-game-2`, `c2-paint-1` with `e2-c2-game-1`, `c2-paint-2` with `e2-c2-game-2`. That the control entry gives the same bodies is INFERRED. `c2-off-*` are compared with the control (`e2-c2-game-*`): both boxes must stay within 42.4, else O (added by the checker: threebody8's see-through puck after off, 007 and 008, differs in the top box by 53.3 to 85.2 from the game's look 001, 002 and 009, which differ among themselves by 26.1 at most; MEASURED with the reader's numbers()).
2. **Stage 8's share rule, for half the area**: the body's colour band must rise by 3.0 points or more over the partner and be the band that rises most among yellow, blue and red, the band of the body in control aside (the puck never shows that body's colour, and where the second body stands after the gate the wall behind the puck is blue: MEASURED threebody8, blue is 41.96 to 47.97 percent of the region in pictures 005 to 008 and moves by up to 6.01 points between them; a top half in the colour of the body in control is still caught by 1). MEASURED on threebody8 (halves): red over the game's look rose 7.49 in the top half and 5.39 in the other; blue 7.03 and 6.40; the spread of the same look (001, 002, 009) is 1.50 points at most (blue); 3.0 is twice that.

## What stays not established, whatever the answer

- Which light lights the middle is a person's judgement of the series pictures.
- That the puck stays in hand through stage 3 (no key-walk press there) is INFERRED; the reader checks puck-in-hand at each picture.
- That every series writes all four pictures is INFERRED; the reader counts the files.
- The see-through background behind the puck in threebody8 007/008 reads blue with saturation 0.55: a top box that misses the puck could pass for beta (never the target in c2 here).
- In the control entry the blue share is near 47% with spreads near 5 points; the share rule therefore leaves the band of the body in control aside (see 2). MEASURED on threebody8's pictures 005 to 008 with the reader's numbers(): there the red share moves by 0.82 points (3.99 to 4.81) and the yellow by 0.01; those four pictures show the grey block and the see-through puck, though, not the game's look in the second body, which only the control of this session pictures.
