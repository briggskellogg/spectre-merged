# Three bodies, stage 3: choosing the other teammate. Terms.

Written 2026-12-09 before the run. One unattended session, tag `threebody3`, started by `run-stage3.cmd` as a process of its own, and only after stage 2 (`threebody2`) has shown three bodies on this route. Judged by the ANSWER letter (S, L, R, O or X, below) and the OUTCOME letter from `logs/threebody3-readings.txt` (the reader `tools/read-three-body-stage3.py`), the pictures, and a direct look at the raw files for every reading a conclusion rests on.

## Why

With three bodies the game keeps one stored "next body" per player. The swap goes to it and the puck places it (`../design.md` F2 to F6). The game's own routine fills it by a ring: from the body in control, the following one in the player's list (MEASURED in `threebody1`: 0, 1, 2, 0). So in each body the player can reach only one of the two others with the puck. The owner's design is two pucks to choose between, with the puck key pressed again cycling the two colours. That needs one operation: make the OTHER teammate the next body. This session measures whether the game's own routine can be asked for that from script, with nothing of ours writing the stored value.

## What is run

- **The route** is stage 2's, unchanged: the staged test build v81, stage 2's `session.patch` in the runner and the launcher for this one session, the launcher's in-game setup with the travel word, two range entries. The launch target stays v68.
- **The experiment** is `mod/probe/three-body-choice.js`, sent by the runner's `script:` stage. It is in no build and no setup step.
  - `choose`: reads the player state's list of bodies; where the wanted body does not already stand right after the body in control, exchanges the places of the two bodies the player is not in; calls the game's own `UpdateNextAvatarState()` (the routine the original script itself calls at bundle 34660); puts the list back as it was. All inside one script call. Refused unless there are exactly three bodies, the body in control and the next body are in the list and are not the same body, no redeploy actor is registered, no redeploy is in progress, and the player's HUD store (the one the facts probe reads, `global.debug.MobXStore.players`) says false for both "swap in progress" and "swap pending"; a swap state that cannot be read refuses too. The swap is not a redeploy (`IsRedeployInProgress()`, bundle 77787, does not cover it), and a choice during a swap would split the swap's target (taken at activation) from the body the possession reads. A puck in hand, not yet thrown, is not refused.
  - `ring`: calls `UpdateNextAvatarState()` alone, refused on the same redeploy and swap conditions. `read` and `engine` only read; `engine` reads the kind (`typeof`) of sixteen engine routines and classes a later colour step would need and calls none of them.
- **Stages** (script stage numbers in brackets; the runner numbers every `script:` stage whether or not a reply comes, and the reader matches replies by these numbers and checks them against the transcript's stage list). First entry, in the first body: status, facts [1], facts [2], `engine` [3], `read` [4], **choose 1** [5], facts [6], a picture [7], the swap action [8], facts [9]; in the body reached: **choose 2** [10], facts [11], the swap action [12], facts [13]; in the body reached: **choose 3** [14], **choose 4** [15], `ring` [16], facts [17], the aim probe's state [18]; status; the pictures' state [19]; leave. Second entry, in the first body: facts [20], status, **choose 5** [21], facts [22], a picture [23], the runner's `gate` stage (the puck thrown through the gate onto the floor, the swap to the body it places), idle, facts [24], `read` [25], a picture [26], the pictures' state [27], status; leave.

## What the experiment writes (in this test session only)

The player state's list of bodies, at most twice per `choose` (changed, then as before), through the script engine's own property access; and whatever the game's routine stores. No file, no saved setting, no key binding, nothing in the game image, no listener, no wrapper. The swap action is pressed twice and the gate stage throws one puck, both through the runner's existing stages.

## Must not change

Stage 2's six terms hold here word for word (`../stage2/terms.md`, "Must not change"): the owner's key bindings and saved settings, the session patch taken out and proven by the two files' hashes, `latest-build.json`, the session's ending, the engine's pictures folder, nothing written into the game image.

## The questions, and what counts as which answer

The route's outcome is decided first, as in stage 2 (A to D). With B, C or D nothing about the choice follows. With A:

1. **Does the game's routine name the other body when asked this way?** For each of the five `choose`: a reply at its stage number; not refused; where the list was written, it read back as written; the routine was called and did not throw; the list is as before afterwards; the body in control is the same; the game's `GetNextUncontrolledAvatar()` then gives the other body (`chosen`); and the facts probe, where it runs right after with no other stage of the choice probe between (after choose 1, 2 and 5), reads the same next body.
2. **Does the swap go to the chosen body?** For each of the two presses: a reply at its stage number saying the press was scheduled; the body in control after the press is the body that was next before it (and, read for the answer, the body the choose before it named).
3. **Does the puck place the chosen body?** The gate stage ends "arrived" with the body swapped; the body in control afterwards is the body choose 5 named; that body is among those that moved.
4. **There and back, and the game's own rule.** Choose 3 and choose 4, in one body, give the other body and then the first again. `ring` gives the body after the one in control.

Answers (the reader prints one as `ANSWER:`, decided in this order):

- **'-':** the outcome is not A.
- **X (a fault of the probe):** after any `choose` the list is not as before, or the body in control changed. This fails the session whatever else it shows.
- **X:** choose 1 gave no reply, was refused or threw.
- **L (the list does not take the write):** in choose 1 the list did not read back as written. The script route is closed. What remains is the bridge writing the stored value as the game's routine does, which is a new design for the owner to decide, not a next step.
- **R (the routine does not follow the list):** in choose 1 the list read back as written, the routine ran without a throw, and the game still named the same body. The reading of the routine (`design.md` F4) is then wrong in some part, and that is the finding.
- **X:** any of the five `choose` missing, refused, threw, or did not name the other body (with choose 1 neither L nor R).
- **O (overridden):** all five `choose` named the other body (`chosen`), and then a facts read right after one, a press, or the puck (gate arrived and swapped) shows another body. Something fills the stored value again in between; the facts reads around it say where.
- **S (it holds):** none of the above, both presses went to the body the choose before them named, the puck placed choose 5's body, and no line of the reader's sections 2, 3 and 4 is marked: 1 to 4 all hold. The choice can be built as a setup step on the game's own routine, with no bridge write.
- **X:** anything else (for example the gate stage did not arrive), named by the marked lines.

## Not shown by this session, whatever the answer

- The key (the puck key pressed again with the puck in hand), the colours and the labels: not built.
- A choice with a body dead, during a swap or with a puck in flight. The probe refuses the last two; the refusal is not exercised in the game here.
- What the HUD shows after a choice: the pictures are for a person to judge.
- Whether the engine routines of `engine` work: only whether a script sees them.
- That any of this may go into the owner's build.

## Reader and offline checks

`python tools/read-three-body-stage3.py threebody3` prints the route's outcome first and last, one line per reading, and the ANSWER before the last outcome line; a line marked `!!` is a reading these terms need that is missing or wrong, and a stage list in the transcript that does not put choose, swap, ring and engine at the numbers above is marked too. Exit code 0 only for an outcome A to D with no marked line (so only S can come with exit 0). The route's sections are the stage 2 reader's own.

Offline (2026-12-10): `node tools/test-three-body-choice.cjs` passes 41 of 41 against a stand-in player state that keeps the ring rule as `design.md` F4 reads it (the first live body after the one in control, wrapping): choose and back from each body, the refusals (including a swap in progress or pending, a swap state that cannot be read, and the next body being the body in control, for `choose` and `ring`), a list that does not take the write, a write or the routine that throws, the other body dead. The reader was run on thirteen fixture folders built from the real `threebody2b` files with synthesized stage 3 replies: S only for the clean one (exit 0), L, R, O (facts read, press, puck) and X (reply missing, probe threw, routine threw, list not back, body in control changed, choose refused, another stage list) each as built, all exit 1. The stand-in is ours: it shows the probe's logic, not the game's answer. The command differs from stage 2's (dry-run by its checker on every path) in the tag, the stage list, the reader and two more required files.
