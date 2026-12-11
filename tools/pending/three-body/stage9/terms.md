# Three bodies, stage 9: only the top half of the puck, and its light, in the colour of the body it will move. Terms.

Written 2026-12-11 before any run; brought in line with version 4 of the step the same day. One unattended session, tag `threebody9`, started by `run-stage9.cmd` as a process of its own and only on the owner's go-ahead (one go-ahead covers one launch). The command is made by `make_stage9_cmd.py` here from `../stage8/run-stage8.cmd` (never edited by hand; the generator reproduces it byte for byte). Judged by the ANSWER and OUTCOME letters in `logs/threebody9-readings.txt` (reader `tools/read-three-body-stage9.py`) and a direct look at the raw files for every reading a conclusion rests on. Nothing here has run. The reader was rehearsed on the step's own replies to a stand-in and on probe replies shaped like threebody8's; the command was dry-run with a stand-in runner. Nothing more has been done.

## Why

The owner's words after threebody8: "only the top half of the puck should be the new color. and the light in the middle. the bottom or right half should be the original color."

Version 4 of `mod/candidate/three-body-puck-paint.js` (its head comment is its spec) paints only `T_DualityPuck_BCL` (the top half, with the chevron); the other half (`T_DualityPuck_BCL_02`) keeps the game's texture unless the owner paints a copy of it. Which light parameter lights the middle of the puck, and which half's material draws the middle, is not measured, so version 4 writes each light lever on one half or on both, by a light mode (the table below). Its default, `emissive-top`, writes the emissive lever on the top half and nothing at all on the other half (no instance made for it). `tools/prepare-puck-textures.py merge` writes a ready picture of the other half only from the owner's painted copy, and removes one an earlier merge left. Today `runtime/puck-textures/ready/<body>/` holds only `T_DualityPuck_BCL.png` (MEASURED 2026-12-11: 698,746 / 696,743 / 699,167 bytes for alpha / beta / omega).

This session asks, once:

- Does the top half of the puck in hand show the next body's colour, for every body the key offers, in two bodies in control, while the other half keeps the game's look?
- Which light lever, on which half, lights the middle of the puck? (A person judges this from the series pictures; no number decides it.)
- Do the thrown puck and the disc take the top half's picture, and is threebody8's grey block on the second body's puck gone?
- Does `off` give back the game's look, and is the step gone at the next range entry?

## The light modes

The words `light-<mode>`; `on` sets the default, `emissive-top` (READ step 85-97 and 145-148). emissive = `Emissive Color` at the body's hue x 10, point = `Point Light Color` at the body's hue x 30. On the landed disc the step never writes `Emissive Color` (that is `mod/three-body-colours.js`'s).

| mode | top half (`..._BCL`) | other half (`..._BCL_02`) |
| --- | --- | --- |
| none | nothing | nothing |
| emissive-top (default) | emissive | nothing |
| emissive-other | nothing | emissive |
| point-top | point | nothing |
| point-other | nothing | point |
| emissive-top-point-other | emissive | point |
| emissive | emissive | emissive |
| point | point | point |
| both | emissive and point | emissive and point |

## Before the go-ahead: what the owner accepts

- Version 4 has never run in the game (nor has version 3). Writing into the game's own dynamic instance (the second body's puck) is INFERRED from the engine's rule and from threebody8 reply 47 (MEASURED: the second body's hand slots after the gate are the game's dynamic instances over the constants, with their own Erosion scalars).
- What either light lever does on screen, on either half, is not known. Six of the nine modes write a light on the other half (emissive-other, point-other, emissive-top-point-other, emissive, point, both), for the length of their series only; that goes against the owner's words for those seconds, on purpose, to find which half draws the middle.

## What is run

As stage 8 (read `../stage8/terms.md`, "What is run"): build v81, the launcher's in-game setup with the travel word, `../stage3/session-runner.patch` (the runner only) in for this one session and out again, proven by hashes; the same probes; the same guards. Changed or added:

- **Required files**: the three ready top-half pictures (not six) and the stage 9 reader.
- **A new read-only refusal**: a `runtime/puck-textures/ready/<body>/T_DualityPuck_BCL_02.png` without the owner's copy `runtime/puck-textures/<body>/T_DualityPuck_BCL_02.png` stops everything (else the other half would be painted against the owner's words). It is checked after the launcher checks and before git.
- **The step's words**: `state`, `on`, `off`, and `light-<mode>` for the nine modes above. `on` sets the default light, emissive-top; every state outside the light block runs on it.

## The stage list

`PLAN` in the reader; written out again in `make_stage9_cmd.py` and compared. 147 stages, 132 of them script stages, 47 pictures (11 single, 36 in nine series of four). The command's longest line (the stage list) is 7,141 characters; the generator stops, writing nothing, above 8,000 (cmd.exe cuts a line at 8,191). c1 = the body in control at the start, c2 = the body the gate puts in control.

1. The game's look, both next bodies of c1: P read and a picture each (`c1-game-1`, `c1-game-2`, one key press between).
2. `on` (default light, emissive-top): step state and a picture for both next bodies (`c1-paint-2`, `c1-paint-1`).
3. One next body held, puck in hand: the nine modes in this order: none, emissive-top, emissive-other, point-top, point-other, emissive-top-point-other, emissive, point, both; each `light-<mode>` followed by step state, KW state and a series of 4 pictures 130 ms apart (`series-4-130-light-<mode>:1`; the series takes 390 ms, the runner then waits 1 s); then `light-emissive-top` again.
4. P read with the step on.
5. The gate, P watching (thrown puck and disc), on the default light.
6. c2: step state, P read and a picture for both next bodies (`c2-paint-1`, `c2-paint-2`).
7. `off`: step state, P read and a picture for both next bodies (`c2-off-2`, `c2-off-1`).
8. Leave and re-enter, the control: c1 read and picture; the gate; c2 read and picture for both next bodies (`e2-c1-game-1`, `e2-c2-game-1`, `e2-c2-game-2`).

The expected duration, about 6 minutes 15 seconds from start to end (INFERRED from threebody8's pace): threebody8, 81 stages (70 script stages) with 75 s of the runner's own waits, took 4 minutes 54 seconds from start to end (MEASURED: 23:36:04 to 23:40:58). MEASURED from its transcript, a script stage took on average 646 ms beyond its own wait (70 stages, the bridge's round trip in it). Stage 9 adds 62 script stages (about 40 s) and 39 s of waits (114 s against 75 s); the gate, leave and load are the same: 294 + 40 + 39 = 373 s. What a series of four pictures costs the game beyond that is not measured.

## The answers

ANSWER letters, in this order: S I H B L T O E C X. G (the game's own state) is listed only and never fails. **Y** = no letter: the pass. The reader prints every reading, marks a failing one with `!!`, prints the letters and exits 0 only for Y.

- **S**: the setup did not install both three-body steps.
- **I**: `on` did not install; the step's version is not 4; the light at `on` is not emissive-top (top emissive, other nothing, source default); or it did not load exactly the top half per body (an other-half picture loaded without the owner's copy fails it).
- **H**: in each state with the step on, the hand's top-half row does not show the next body, is not painted, is not in its slot, does not read back, or its parent is not `MI_DualityPuck_Body`.
- **B**: in the four states on the default light (`c1-paint-2`, `c1-paint-1`, `c2-paint-1`, `c2-paint-2`) the other half's row shows paint, a light, a lever value, a route or a parent (any sign of an instance of the step's): the step must not have touched that half. In the light states the other half is painted (without an owner's copy), or an instance listed for it is not in its slot over `MI_DualityPuck_Body_2`. In the probe's reads the other slot does not hold `MI_DualityPuck_Body_2` (the constant, or a dynamic instance over it) with the game's texture.
- **L**: a light word did not set its mode, or the step's reported mode, top and other levers are not the reader's own table; in any state with the step on a hand row does not carry exactly the levers of the mode for its half (the top half is the row with `..._BCL`), or a written lever did not read back at the body's hue times its strength.
- **T**: on the default light, the thrown puck's top half was not painted with the emissive lever, the disc's top half was not painted or carries a lever, either's other half was painted (without an owner's copy) or carries a lever, or the probe did not see them.
- **O**: `off` did not put every slot back (values and textures), or a probe read after `off` still finds our picture in an instance, or a picture after `off` is not the control's look (see C, 1).
- **E**: the step is still there at the second entry, or the control's slots are not the game's.
- **C**: the single pictures as numbers (below).
- **X**: anything else: a missing reply or picture, a series that did not write its 4 pictures, a picture taken without the puck in hand, a series picture that cannot be read, a wrong body, the series file's guard lines, the ready listing (top half for all three bodies; no other half without the owner's copy), the lists before and after not the same.

## The colour numbers (C)

C alone never decides that the colour is right or wrong to the eye; a person looks at every picture. Pictures are 1280 by 720; the boxes are in those pixels. C judges only the four single pictures with the step on (all on the default light) and, under O, the two after off. The 36 series pictures have their boxes and shares listed and are never judged by C: they exist for a person to look at, and a light on the other half is what some of the modes are for. When the number of picture files differs from the number of pictures asked, no file can be told apart and no picture is read (C and X).

1. **Two boxes.** Top half: x 215-265, y 500-540. Other half: x 380-420, y 590-630.
   - The top box must read the body's hue within 20 degrees (alpha 51, beta 209, omega 359) with an HSV saturation of 0.5 or more. MEASURED on threebody8: 003 (omega) hue 359.0, saturation 0.96; 004 (beta) 213.4, 0.952; the grey block of 005 and 006 reads 0.108 and 0.153, and fails. The 20 degrees are chosen, not measured.
   - The other box must stay within 42.4 (largest difference of a channel's mean) of its partner picture of the game's look. MEASURED on threebody8: same-look pictures differ by 2.4 (001/002), 21.2 (001/009) and 20.0 (002/009); 42.4 is twice the largest. Version 2's painted other half differs by 162.7 (003/002) and 163.0 (004/001), and fails.
   - Partners: `c1-paint-1` with `c1-game-1`, `c1-paint-2` with `c1-game-2`, `c2-paint-1` with `e2-c2-game-1`, `c2-paint-2` with `e2-c2-game-2`. That the control entry gives the same bodies is INFERRED. `c2-off-*` are compared with the control (`e2-c2-game-*`): both boxes must stay within 42.4, else O (added by the checker: threebody8's see-through puck after off, 007 and 008, differs in the top box by 53.3 to 85.2 from the game's look 001, 002 and 009, which differ among themselves by 26.1 at most; MEASURED with the reader's numbers()).
2. **Stage 8's share rule, for half the area**: the body's colour band must rise by 3.0 points or more over the partner and be the band that rises most among yellow, blue and red, the band of the body in control aside (the puck never shows that body's colour, and where the second body stands after the gate the wall behind the puck is blue: MEASURED threebody8, blue is 41.96 to 47.97 percent of the region in pictures 005 to 008 and moves by up to 6.01 points between them; a top half in the colour of the body in control is still caught by 1). MEASURED on threebody8 (halves): red over the game's look rose 7.49 in the top half and 5.39 in the other; blue 7.03 and 6.40; the spread of the same look (001, 002, 009) is 1.50 points at most (blue); 3.0 is twice that.

## What stays a person's judgement

- Which light lever, on which half, lights the middle of the puck: the 36 series pictures, looked at. No number in the reader decides it, and no letter fails on it.
- Whether a player sees the cue: every picture, looked at; C says only what is written above.
- Whether a light on the other half (six of the nine modes) changes the other half's look beyond "the light in the middle": the series pictures, looked at.

## What stays not established, whatever the answer

- That the two engine routines the step leans on can be called from this layer, the way the step calls them, has never been tried. READ in the game's own script: it calls `K2_GetVectorParameterValue(name)` on a material instance to learn a value it has not set itself (`shipping-bundle.js` 53471 and 53907), and `SetScalarParameterValueOnMaterials` on a weapon's item mesh (53886). `K2_GetVectorParameterValue` reads a light's value before it is written; where it cannot be called and no entry up the parent chain holds the value (READ step, readLight; `Emissive Color` is in no entry list of the hand's materials: MEASURED threebody7c reply 6), the step does not write that lever, because it could not give it back: the rows then say `light-skipped` and L fails, which would be a finding about the routine, not about the look. The component's own `CreateDynamicMaterialInstance(slot, material)` makes the instance for a constant slot; where it cannot be called the step takes the library route MEASURED in threebody7c, and the row's route says which.
- That the puck stays in hand through stage 3 (no key-walk press there) is INFERRED; the reader checks puck-in-hand at each picture.
- That every series writes all four pictures is INFERRED; the reader counts the labels asked per series and the files.
- That a light word changes what is drawn before its series is INFERRED: the step writes the new mode's levers within the word itself (READ step 579-583, setLight runs a full tick), and the series follows two stages later; when the engine draws the written value is not measured.
- The see-through background behind the puck in threebody8 007/008 reads blue with saturation 0.55: a top box that misses the puck could pass for beta (never the target in c2 here).
- In the control entry the blue share is near 47% with spreads near 5 points; the share rule therefore leaves the band of the body in control aside (see 2). MEASURED on threebody8's pictures 005 to 008 with the reader's numbers(): there the red share moves by 0.82 points (3.99 to 4.81) and the yellow by 0.01; those four pictures show the grey block and the see-through puck, though, not the game's look in the second body, which only the control of this session pictures.
- The duration above.
