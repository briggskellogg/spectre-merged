# Three bodies, stage 8: the puck painted in the colour of the body it will move. Terms.

Written 2026-12-10 before any run. One unattended session, tag `threebody8`, started by `run-stage8.cmd` as a process of its own and only on the owner's go-ahead (one go-ahead covers one launch). The command is made by `make_stage8_cmd.py` here from `../stage7/run-stage7c.cmd` (never edited by hand). Judged by the ANSWER and OUTCOME letters in `logs/threebody8-readings.txt` (reader `tools/read-three-body-stage8.py`) and a direct look at the raw files for every reading a conclusion rests on. The answers and their letters below were decided before the reader was written. Nothing here has run. The step is checked offline against stand-ins (`tools/test-three-body-puck-paint.cjs`: 68 passed, 0 failed, 13 of 13 faults caught, by the step's author; after the independent checker added eleven checks and eight faults that no earlier check caught: 79 passed, 0 failed, 21 of 21 faults caught. The checker changed nothing in the step; after that the step was changed twice by the session's lead, version 2, see "The step itself" at the end: 93 passed, 0 failed, 27 of 27 faults caught; after a second independent checker of version 2 added four checks and two faults that no earlier check caught: 97 passed, 0 failed, 29 of 29 faults caught, the step unchanged). The reader was rehearsed on the step's own replies to that stand-in and on probe replies taken from threebody7c. The command was dry-run with a stand-in runner. Nothing more has been done.

## Why

The owner's words (2026-12-10): "the puck needs to be recolored"; "it does switch which puck you are using but there is no visual vue" (cue); "punchier colors". The step `mod/candidate/three-body-puck-paint.js` loads one pair of pictures per body from `runtime/puck-textures/ready/<body>/` and shows them. Today these are the automatic first pass of `tools/prepare-puck-textures.py` (yellow for alpha, blue for beta, red for omega); the owner's hand-painted copies will replace them. It shows them on the puck in hand (the NEXT body's pictures), on the thrown puck and on the landed disc. The route for the puck in hand is MEASURED in threebody7c (apply-same, apply-swap, restore). The routes for the thrown puck and the disc are INFERRED and have never been tried. This session asks four things, once, on the owner's machine:

- Does the step install in the game?
- Does the puck in hand show the right body's pictures for every body the puck key offers, in two bodies in control?
- Do the thrown puck and the disc take them?
- Does `off` give back the game's look, and is the step gone at the next range entry?

It also takes pictures of the screen, so that a person can judge the cue and the reader can put numbers on the colours.

## Before the go-ahead: what the owner accepts

- The step has never run in the game. Each of its routes may refuse in this build: the thrown puck's (an instance of ours put in with `SetMaterial`) and the disc's (the picture written into the game's own dynamic instance). If one refuses, the step records the error per slot and leaves that slot as it is. A native fault inside the engine is not excluded. That is INFERRED from threebody7, where this build's script layer refused a wrong argument before the engine saw it, MEASURED once.
- `on` loads six 2048 by 2048 PNG files with `ImportFileAsTexture2D` in one script call. Nobody has measured how long that takes. In threebody7c, `apply-same` loaded two of them, and its stage line and its reply are 0.28 s apart in the transcript (MEASURED). The runner waits up to 30 s for a reply (READ `tools/run-hands-off-session.ps1` 346). The reader prints the time `on` took.

## What is run

- **The route** is stage 7's: the staged test build v81, the launcher's in-game setup with the travel word, and two range entries. The launch target stays v68. The command applies `../stage3/session-runner.patch` (the runner only, unchanged) for this one session and takes it out again. The hashes of the runner, the launcher and the readiness step prove it, exactly as `run-stage7c.cmd` does.
- **The live launcher installs both three-body steps itself** (READ `tools/start-merged.ps1` in the working copy). The command checks this read-only and starts nothing otherwise. It also checks that the launcher does NOT name the paint step. If it did, the setup would install the step and this session's `on` would be a second install. In that case these terms do not hold and nothing is started.
- **The ready pictures**: the six files `runtime/puck-textures/ready/{alpha,beta,omega}/T_DualityPuck_BCL.png` and `T_DualityPuck_BCL_02.png` must be there, or nothing starts (the command's list of required files). They are made by `python tools/prepare-puck-textures.py . merge`. The command lists the names, sizes and times of the files under `runtime/puck-textures` before and after the run (`logs/threebody8-puck-textures-before.txt`, `-after.txt`), never their contents. Unlike stage 7, it makes no folder there.
- **The step** is sent by the runner's `script:` stage, as it is, with its words `state`, `on` and `off`. The runner prepends `global.scriptStageWord`, `global.scriptStageTag` and `global.scriptStageLogs` (READ runner 329-346). The step takes the project folder as the parent of that logs folder (its `folder-source` is `logs-folder`). It is not copied anywhere. `mod/candidate` is listed with hashes before and after the run and must be the same.
- **Probes**:
  - P: `mod/probe/three-body-puck-textures.js`, words `take-out`, `put-away`, `read`, `page-2`, `watch`, `watched`, `dispose`. No word of it that changes a material is used.
  - KW: `mod/probe/three-body-key-walk.js`, words `state` and `arm`.
  - S: `mod/probe/screen-shot.js`.
  - F: `three-body-facts.js` `read`.
  - CR: `three-body-colour-read.js` `state`.
  - The runner's own `gate` and `idle` stages.
- **How the puck key is pressed** (READ key-walk 21-26, 40-54, 166-173 and 225-241). The key-walk probe presses the original puck action `DualityEquipment` by its name through the engine's test input, and names and binds no key. Its `arm` sequence waits, up to 12 s, until the puck is in hand, aiming, and the puck action is not held. It then waits 150 ms, presses once (80 ms), and never puts the puck away. In threebody4b, `arm` pressed beside the gate's own tap, MEASURED. Here it is started with the puck away, right before P `take-out`. Its press then chooses the other teammate with the puck in hand (INFERRED from 4b: P `take-out` presses the same action by the same route).
- **How many bodies the key offers**: two, the two teammates of the body in control. With the puck in hand, a second press makes the other teammate next and a third press makes the first one next again (READ key-walk 21-26; MEASURED threebody4 `walk`). A choice outlives the puck being put away: in threebody4 `choose-by-key`, next was 2 after the press and still 2 after the cancel (MEASURED). So each body in control shows two bodies on its puck. After the gate the throw puts the next body in control, and the key then offers the other two. Over the two bodies in control, all three bodies appear on the puck in hand.
- **What the session changes in the game, and only there**: the step's instances in the slots of the puck in hand and of the thrown puck, and its pictures in the disc's own instances, until `off`. P's and KW's presses of the original puck and cancel actions. The runner's gate (walk, throw, swap). No key binding is touched. No setting is written. No file is written by the step or the probes.

## The stage list (script stage numbers in brackets)

`PLAN` in the reader. The command is made from it, and `make_stage8_cmd.py` checks its own written-out list against it. A trailing number is the seconds the runner waits after the word. `idle` is 5 s (`-IdleSeconds 5`). STEP = the paint step. c1 = the body in control at the start. c2 = the body the gate's throw puts in control. A picture labelled `-1` shows the next body as it was when the puck first came out in that body; `-2` shows the next body after one press of the key.

First entry:

- **Before the step.** `threebody`, F [1] (2 s), KW `state` [2], CR `state` [3], STEP `state` [4] (it must not be there yet).
- **c1, the game's look.**
  - P `take-out` [5] (3 s), P `read` [6], P `page-2` [7], KW `state` [8], S `shot-c1-game-1` [9] (1 s).
  - P `put-away` [10] (2 s), KW `arm` [11], P `take-out` [12] (4 s), KW `state` [13], S `shot-c1-game-2` [14] (1 s).
- **c1, the step on.**
  - STEP `on` [15] (2 s), STEP `state` [16], KW `state` [17], S `shot-c1-paint-2` [18] (1 s).
  - P `put-away` [19] (2 s), `idle`, KW `arm` [20], P `take-out` [21] (4 s), STEP `state` [22], KW `state` [23], S `shot-c1-paint-1` [24] (1 s).
- **The throw, with the step on.** P `put-away` [25] (4 s), `idle`, KW `state` [26], P `watch` [27], `gate`, `idle`, P `watched` [28], P `page-2` [29], STEP `state` [30], F [31], KW `state` [32], CR `state` [33].
- **c2, the step on.**
  - P `take-out` [34] (3 s), STEP `state` [35], KW `state` [36], S `shot-c2-paint-1` [37] (1 s).
  - P `put-away` [38] (2 s), KW `arm` [39], P `take-out` [40] (4 s), STEP `state` [41], KW `state` [42], S `shot-c2-paint-2` [43] (1 s).
- **Off, and the game's look again.**
  - STEP `off` [44] (1 s), KW `state` [45], S `shot-c2-off-2` [46] (1 s), P `read` [47], P `page-2` [48].
  - P `put-away` [49] (2 s), `idle`, KW `arm` [50], P `take-out` [51] (4 s), KW `state` [52], S `shot-c2-game-1` [53] (1 s).
- **End of the first entry.** P `put-away` [54] (2 s), S `state` [55], STEP `state` [56], P `dispose` [57], KW `state` [58], `threebody`, `leave`, `reenter`.

Second entry: F [59], KW `state` [60], CR `state` [61], STEP `state` [62], P `take-out` [63] (3 s), P `read` [64], P `page-2` [65], KW `state` [66], S `shot-e2-game` [67] (1 s), P `put-away` [68] (2 s), S `state` [69], P `dispose` [70], `threebody`, `leave`.

That is 81 stages, 70 of them script stages. The runner's own waits add up to 75 s, plus the round trips, the gate, the leave and the second range load. Why the list is built this way:

- **Pictures in pairs.** Every picture with the step on has a partner showing the game's look, taken with the same body in control and the same next body, so the same throw arc is in both. mod/three-body-colours.js colours that arc by the next body. The pairs:

  | Step on | Game's look |
  |---|---|
  | c1-paint-1 | c1-game-1 |
  | c1-paint-2 | c1-game-2 |
  | c2-paint-1 | c2-game-1 |
  | c2-paint-2 | c2-off-2 |

- **A record before every picture.** Each picture comes right after a KW `state`, which records the body in control, the next body, the puck in hand and the throw's state. Each picture with the step on also comes after the step's own `state`.
- **Spacing of the arms.** An `arm` presses at the latest about 12.4 s after its start. Between an `arm` and any later stage that brings the puck out (another `take-out`, the gate's tap), the runner's own waits are at least 13 s, round trips not counted. The same holds between two `arm`s. In the normal case an `arm` sequence ends about 8.8 s after its start. The generator checks all of this.
- **The gate.** The gate throws with the step on and the puck away. KW `state` [26] shows that no sequence is running before it.

## Must not change

These hold as in stages 4 to 7:

- Stage 2's six terms, word for word (`../stage2/terms.md`, "Must not change"):
  - the owner's key bindings and saved settings (the runner's copy-and-restore; the command's lists before and after, byte for byte);
  - the session patch taken out and proven by the files' hashes;
  - `latest-build.json`;
  - the session's ending;
  - the engine's pictures folder;
  - nothing written into the game image.
- The three files the session patch touches, byte for byte as before (their hashes): `tools/run-hands-off-session.ps1`, `tools/start-merged.ps1` and `mod/candidate/finish-practice-readiness.js`.
- No file under `mod/candidate` made, changed or removed (the lists before and after, with hashes). The paint step itself is among them.

New:

- **Nothing written under `runtime/puck-textures/`.** The lists of names, sizes and times are the same before and after.
- **No picture of the puck's textures anywhere else.** The step's replies hold the relative picture names and sizes only.
- **The step is gone when the session ends.** It is ended by `off` [44]. If `off` failed, it ends itself at the next world, by the step's scope check.

The reader checks these from the series file and the lists, except `latest-build.json` (by hand, as in stage 2) and the game image (READ, as in stage 2).

## The answers and how each is judged

The route's outcome is decided first, as in stage 2 (A to D), with 42 setup steps, through the stage 6 reader as it is. With anything but A the answer is **'-'**. With A, every failing group adds its letter, in the order S I H T O E C X.

- **S (the setup):**
  - the stage 6 reader's setup section with 42 steps fails; or
  - at either entry, KW `state` is not installed, active and world-current; or
  - CR `state` is not installed, active and at version 2.
- **I (the step's install):**
  - [4] does not say `present` false; or
  - [15] is not `installed` true with 3 bodies, `folder-source` `logs-folder`, no earlier install, and textures exactly `T_DualityPuck_BCL` and `T_DualityPuck_BCL_02`; or
  - fewer than two pictures loaded and held for any body, or one of them lost (found no longer alive and loaded again); or
  - an error in its report.
- **H (the hand, per body), for each of [16], [22], [35], [41]:**
  - the step must be active, with a next body other than the one in control;
  - exactly two hand slots, one per colour texture, each must show that next body's pictures, read back, hold our instance, and not be given up;
  - every body's two pictures must be loaded and held, with none lost and no error (`held` is the step asking the engine, at the reply, whether the picture is still alive);
  - the KW `state` right after must name the same two bodies, with the puck in hand.

  Also:
  - each `arm` [11], [20], [39], [50] must start, press, and change the next body (its records `armed` and `after-arm`, read from the next KW `state`);
  - the two pictures of c1 must show two different bodies, and so must the two of c2;
  - all three bodies must be shown on the puck in hand over the session.
- **T (the thrown puck and the disc):**
  - after the gate, KW [32] names the body in control; and
  - the step's state after the gate [30] lists, among its changes, both colour textures of the thrown puck (`flight`) and of the disc painted with that body; and
  - [30] shows no error, and the step is still active.

  The probe's watch [28], [29] of the same slots is printed and not judged. Also printed and not judged, for every state with the step on: how often each hand slot was painted and how often it was written again after the game set it back (`reapplied`), and the step's counts. If earlier changes were dropped from the step's list of 24, the line says so.
- **O (off):**
  - [44] must say `present`, `off`, and not active; both hand slots must be restored true, every row true or "not ours", and every picture let go;
  - P `read` [47]: the puck in hand with exactly the slots, materials and colour textures of [6] (the game's, before `on`);
  - [56]: not active, ended by `off`, no slot listed.
- **E (the second entry):**
  - [62]: the step is not there or not active; and
  - P `read` [64]: the puck in hand with the slots, materials and colour textures of [6].
- **C (the colour numbers):** for each picture with the step on, the reader computes its rise over its partner of the game's look (section below). The colour it names must be the colour of the body the step's state shows: yellow for alpha, blue for beta, red for omega. C is also marked when a picture cannot be read, or when which file is which picture cannot be established.
- **X (anything else):**
  - the transcript's stage list is not PLAN;
  - a script stage has no reply;
  - a reply is not an object, or carries an `error` field;
  - one of the step's replies is 7,000 bytes or more;
  - the pictures asked are not exactly the nine labels in order, or the picture files of the session are not nine;
  - a pair of pictures does not show the same body in control and the same next body;
  - before the gate the puck was not away, or a key-walk sequence was still running;
  - a picture's KW `state` does not have the puck in hand;
  - a `dispose` reply is missing;
  - a guard line of the series file is missing or carries an alarm (`!!!!!`);
  - the `runtime/puck-textures` lists differ, or do not list the six ready pictures;
  - a reader section could not be read;
  - any marked line that no letter above names.
- **Y:** none of the above. **Exit code 0 only for Y with no line marked `!!`.**

### The colour numbers (C)

All of the following was decided before any picture of this session exists.

- **The region**: x from 10% to 60% and y from 55% to 100% of the picture, which is where the puck is held. It is MEASURED on threebody7c's pictures, 1280 by 720, from the pixels that differ by more than 24 in a channel:
  - between `shot-threebody7c-001` and `-003` (the game's look, and the pictures crosswise): x 160 to 732 and y 424 to 714 (1st to 99th percentile);
  - between `-001` and `-002`, and between `-001` and `-004` (the puck sways): x 150 to 752 and y 440 to 716 (5th to 99th).
- **What is counted**: every second pixel across and down. A pixel counts when its largest channel is 64 or more and its HSV saturation is 0.5 or more. It is sorted into hue bands, in degrees:

  | Band | Hues |
  |---|---|
  | red | 340 to 20 |
  | orange | 20 to 40 |
  | yellow | 40 to 75 |
  | olive | 75 to 160 |
  | blue | 175 to 255 |

  The automatic pass painted hue 60 (alpha), 194 (beta) and 1 (omega) when these bands were decided, as the first author MEASURED from the ready files. Before the run its colours were changed to the shell colours MEASURED on the owner's three reference pictures (see the end): the ready files now read hue 51 (alpha), 209 (beta) and 359 (omega). The bands were NOT changed for that. Alpha's yellow is now 11 degrees from the lower edge of the yellow band; if the range's light moves it below 40, the reader names no colour for alpha and marks C, and a person's look at the picture decides, as written under "C alone".
- **The rule**: the colour named is whichever of yellow, blue and red rose most over the partner picture, provided it rose by at least **5.6 percentage points**; otherwise no colour is named. 5.6 is twice the largest spread MEASURED between pictures of the same look. Across the seven puck-in-hand pictures of threebody7b and threebody7c, the blue share in this region spread from 0.97 to 3.79 (2.82 points), yellow by 0.72 and red by 0.07.
- **Printed for every picture**: the five shares, the bodies, and the puck in hand. Also printed: each pair's rise per band, the colour named, the body and its colour, and the spread of the five pictures of the game's look (listed, not judged).

**Whether a player SEES the cue is judged by a person looking at the nine pictures (`logs/shot-threebody8-001` to `-009`), not by these numbers.** The reader says so and does not claim it.

## What each outcome will mean

- **Y:** On the owner's machine, the step showed the next body's pictures on the puck in hand for each of the four choices, painted the thrown puck and the disc with the moved body's pictures, gave the game's look back at `off`, and was gone at the next entry. In each pair, the numbers name the body's colour. The step is then ready to be proposed for the owner's start, as a patch (the first author's proposal: two setup steps, 42 to 44).
- **I:** The step did not install. The `missing` list or the error says why: a routine not there in this build, the folder, or a picture not loaded. Nothing else of the step can be judged.
- **H:** The puck in hand did not show what the step says it should, or the key's press did not change the next body. The lines say which picture, slot or press.
- **T:** The thrown puck's route (an instance of ours) or the disc's route (the picture written into the game's instance) did not take, or was not seen. The step's error lines and the probe's watch lines say which.
- **O or E:** The game's look did not come back, or the step outlived its world. Either must be fixed before the step goes anywhere near the owner's start.
- **C alone:** The step's own records say the slots show the right pictures, but the numbers in the region do not name the colour. Two causes are possible: too little of the shell is in view, or the game's lighting makes the colour weaker than the rule. A person's look at the pictures decides which, and whether the colours need to be stronger ("punchier"). This is a question about the pictures, not about the step's logic.

## What stays not established, whatever the answer

- That the session works at all: nothing has run.
- The thrown puck's and the disc's routes are INFERRED until this run.
- How the automatic colours look under the game's lighting. The first author's open point: full colour is reached at a linear brightening of about 4.5 times (BCL) and 8 times (BCL_02), and yellow may look over-bright. Only a person can judge that from the pictures.
- Whether the orange band left in the textures (hues 36 to 42, about 25% of each picture) shows on the puck.
- The picture files have one size only, with no smaller copies for distance (INFERRED for the engine's import). A painted puck may look different far away. The session does not judge that.
- Whether the numbers carry over to another screen size or another place in the range: the region is MEASURED at 1280 by 720 at the range's start and near the dummy only.
- How long `on` takes in the owner's own start, where it would run at every range entry. This session measures it once, with the round trip in it.
- The puck key's choice during a swap: the step leaves the slots as they are while no next body is reported. This session does not look at that moment.

## The step itself

(The session's author:) I read the step for this session and found no fault that needs a change; it is used exactly as the first author left it. Its words, the folder it reads, the bound on its replies and its scope check all fit the runner's `script:` stage as READ. The dry run (`tools/session-helpers/dry-run-session-command.py`, modes `ok` and `kill`) showed the following:

- the stand-in runner received this stage list exactly;
- the patch came out with the three files byte for byte as before;
- `mod\candidate` was the same before and after;
- the `runtime/puck-textures` lists were the same;
- the series file carried the line "the live launcher does not name the paint step".

### Added before the run (2026-12-10): version 2 of the step

After the three agents' work the session's lead read the step line by line and changed two things in it, before any run. Both are answers to points the independent checker left open; neither rests on a measurement, and the session measures both.

- **The bound on writing a slot again.** Version 1 gave a slot up for good once it had been written again 20 times in the life of its record. If the game sets the puck's materials back at every take-out (not measured), the paint would have ended silently after 20 take-outs in one body. Version 2 gives a slot up when it was written again more than 20 times within 5 seconds, which is the case the bound is for (the game setting it back again and again). `reapplied` still counts every one, per slot and in all; the reader prints it for every state.
- **A picture that is no longer alive.** That the step's record keeps a loaded picture alive is INFERRED. Version 2 asks the engine before every use; one found gone is counted (`lost`), loaded again (at most 3 times per picture) and after that left, with the game's look in its slot. `held` in the state reply is now the engine's answer at the reply, where version 1 only said that the record held a reference. The terms above mark a lost or not-held picture with I or H.

Checked offline by the lead only: the 79 earlier checks pass unchanged on version 2; 14 new checks and 6 new planted faults (93 passed, 0 failed, 27 of 27 faults caught); version 1 fails 10 of the new checks; the reader on the stand-in's replies of version 2 answers Y, on the bad rehearsal HTOECX as before, and on replies with a lost and a not-held picture planted IH. Whether an independent check of these two changes was made is said in the record entry of the same date.

Then checked by a second independent checker (offline only, the step not changed): of 19 faults of its own planted in A and B, 14 failed a check as the test stood and 2 passed every check while not being the same as the step (a window emptied when its oldest entry runs out instead of sliding; a picture loaded again without its width and height); a check and a planted fault for each were added (97 passed, 0 failed, 29 of 29 faults caught). The other 3 that passed are the same as the step in what it does (INFERRED by reading): clearing `error` in a good load is never reached with an error set, since a picture whose load failed is not loaded again; the picture's reference is already let go before every load again; and an entry exactly 5000 ms old counted in or out of the window is a matter of where "within 5 s" ends.

### Added before the run (2026-12-10): the automatic colours are the owner's reference colours

The first automatic pass used the light colours of `mod/three-body-colours.js` (hues 60, 194, 0). Those are the glow's colours; the blue came out nearer to cyan than the owner's reference picture. MEASURED on the owner's three reference pictures (`../reference/`; of the pixels with a largest channel of 100 or more and a chroma of at least half of it, the most common hue and the median colour of that band): yellow hue 51, sRGB (254, 216, 3); blue hue 209, (0, 131, 254); red hue 359, (250, 26, 29). `tools/prepare-puck-textures.py` now takes these as the shell's colours; `tint --again` and `merge` were run, and the six ready files MEASURED afterwards (one pixel in five): 62.4 and 62.3% of the pixels changed, of those the mean hue 50.9, 209.2 and 359.2 degrees, the mean saturation 0.98 to 0.999 (alpha, beta) and 0.89 to 0.90 (omega, as its reference), the line layer equal to the original's in all six. Three checks of the tool's self-test that assumed pure colours now judge the hue and the saturation in linear light (64 passed, 0 failed; the earlier colours pass them too; a blue 12 degrees off and a half-saturated red fail them). Nothing in the step, the command, the reader's rules or the stage list was changed for this. The ready files are listed before and after the run as before; their sizes are the new ones.
