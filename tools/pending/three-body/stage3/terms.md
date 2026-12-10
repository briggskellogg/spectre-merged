# Three bodies, stage 3: choosing the other teammate. Terms.

Written 2026-12-09 before the run. One unattended session, tag `threebody3`, started by `run-stage3.cmd` as a process of its own, and only after stage 2 (`threebody2`) has shown three bodies on this route. Judged by the letter from `logs/threebody3-readings.txt` (the reader `tools/read-three-body-stage3.py`), the pictures, and a direct look at the raw files for every reading a conclusion rests on.

## Why

With three bodies the game keeps one stored "next body" per player. The swap goes to it and the puck places it (`../design.md` F2 to F6). The game's own routine fills it by a ring: from the body in control, the following one in the player's list (MEASURED in `threebody1`: 0, 1, 2, 0). So in each body the player can reach only one of the two others with the puck. The owner's design is two pucks to choose between, with the puck key pressed again cycling the two colours. That needs one operation: make the OTHER teammate the next body. This session measures whether the game's own routine can be asked for that from script, with nothing of ours writing the stored value.

## What is run

- **The route** is stage 2's, unchanged: the staged test build v81, stage 2's `session.patch` in the runner and the launcher for this one session, the launcher's in-game setup with the travel word, two range entries. The launch target stays v68.
- **The experiment** is `mod/probe/three-body-choice.js`, sent by the runner's `script:` stage. It is in no build and no setup step.
  - `choose`: reads the player state's list of bodies; where the wanted body does not already stand right after the body in control, exchanges the places of the two bodies the player is not in; calls the game's own `UpdateNextAvatarState()` (the routine the original script itself calls at bundle 34660); puts the list back as it was. All inside one script call. Refused unless there are exactly three bodies, the body in control and the next body are in the list, no redeploy actor is registered and no redeploy is in progress.
  - `ring`: calls `UpdateNextAvatarState()` alone. `read` and `engine` only read; `engine` reads the kind (`typeof`) of sixteen engine routines and classes a later colour step would need and calls none of them.
- **Stages.** First entry, in the first body: status, facts, `engine`, `read`, **choose 1**, facts, a picture, the swap action, facts; in the body reached: **choose 2**, facts, the swap action, facts; in the body reached: **choose 3**, **choose 4**, `ring`, facts; status; leave. Second entry, in the first body: facts, status, **choose 5**, facts, a picture, the runner's `gate` stage (the puck thrown through the gate onto the floor, the swap to the body it places), facts, `read`, a picture, status; leave.

## What the experiment writes (in this test session only)

The player state's list of bodies, at most twice per `choose` (changed, then as before), through the script engine's own property access; and whatever the game's routine stores. No file, no saved setting, no key binding, nothing in the game image, no listener, no wrapper. The swap action is pressed twice and the gate stage throws one puck, both through the runner's existing stages.

## Must not change

Stage 2's six terms hold here word for word (`../stage2/terms.md`, "Must not change"): the owner's key bindings and saved settings, the session patch taken out and proven by the two files' hashes, `latest-build.json`, the session's ending, the engine's pictures folder, nothing written into the game image.

## The questions, and what counts as which answer

The route's outcome is decided first, as in stage 2 (A to D). With B, C or D nothing about the choice follows. With A:

1. **Does the game's routine name the other body when asked this way?** For each of the five `choose`: not refused; where the list was written, it read back as written; the routine was called and did not throw; the list is as before afterwards; the body in control is the same; the game's `GetNextUncontrolledAvatar()` then gives the other body (`chosen`); and the facts probe, where it runs right after, reads the same next body.
2. **Does the swap go to the chosen body?** For each of the two presses: the body in control after the press is the body that was next before it.
3. **Does the puck place the chosen body?** The gate stage ends "arrived" with the body swapped; the body in control afterwards is the body choose 5 named; that body is among those that moved.
4. **There and back, and the game's own rule.** Choose 3 and choose 4, in one body, give the other body and then the first again. `ring` gives the body after the one in control.

Answers:

- **S (it holds):** 1 to 4 all hold. The choice can be built as a setup step on the game's own routine, with no bridge write.
- **L (the list does not take the write):** in choose 1 the list did not read back as written. The script route is closed. What remains is the bridge writing the stored value as the game's routine does, which is a new design for the owner to decide, not a next step.
- **R (the routine does not follow the list):** the list read back as written and the game still named the same body. The reading of the routine (`design.md` F4) is then wrong in some part, and that is the finding.
- **O (overridden):** `chosen` holds, and the swap or the puck went to another body. Something fills the stored value again in between; the facts reads around it say where.
- Anything else is named as what it is. A list that is not as before after a `choose` is a fault of the probe and fails the session whatever else it shows.

## Not shown by this session, whatever the answer

- The key (the puck key pressed again with the puck in hand), the colours and the labels: not built.
- A choice with a body dead, during a swap or with a puck in flight. The probe refuses the last two; the refusal is not exercised in the game here.
- What the HUD shows after a choice: the pictures are for a person to judge.
- Whether the engine routines of `engine` work: only whether a script sees them.
- That any of this may go into the owner's build.

## Reader and offline checks

`python tools/read-three-body-stage3.py threebody3` prints the route's outcome first and last and one line per reading; a line marked `!!` is a reading these terms need that is missing or wrong. Exit code 0 only for an outcome A to D with no marked line. The route's sections are the stage 2 reader's own.

Offline (2026-12-09): `node tools/test-three-body-choice.cjs` passes 33 of 33 against a stand-in player state that keeps the ring rule as `design.md` F4 reads it (the first live body after the one in control, wrapping): choose and back from each body, the refusals, a list that does not take the write, a write or the routine that throws, the other body dead. The stand-in is ours: it shows the probe's logic, not the game's answer. The command differs from stage 2's (dry-run by its checker on every path) in the tag, the stage list, the reader and two more required files.
