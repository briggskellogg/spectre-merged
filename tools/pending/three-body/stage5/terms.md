# Three bodies, stage 5: the puck's colours and the bodies' labels. Terms.

Written 2026-12-10 before any run. One unattended session, tag `threebody5`, started by `run-stage5.cmd` (made by `make_stage5_cmd.py` here; never edited by hand) as a process of its own, and only on the owner's go-ahead; one go-ahead covers this one launch. Judged by the ANSWER letter and the OUTCOME letter in `logs/threebody5-readings.txt` (reader `tools/read-three-body-stage5.py`), and a direct look at the raw files for every reading a conclusion rests on. The pictures are for a person to judge; the reader judges none.

## Why

Three bodies stand in the range: index 0 of the player state's list is Alpha (yellow), 1 Beta (blue), 2 Omega (red). The puck moves the game's stored next body. The owner wants the puck to show the colour of the body it will move, and the bodies named alpha, beta, omega. The reading behind this stage is `../colours-and-labels.md`: every glow and effect of the puck is a plain colour parameter a script can set; the green shell is in textures and has no colour parameter; each waiting body already has the game's own marker (`PlayerIndicator`) with a label and an icon colour.

## What is run

- **The route** is stage 2's, as stage 3 ran it: the staged test build v81, stage 3's `session-runner.patch` in the runner for this one session (put in and taken out, proven by the hashes of the runner, the launcher and the readiness step), the launcher's in-game setup with the travel word, two range entries. The launch target stays v68.
- **The step** `mod/three-body-colours.js`. The runner's `script:` stage sends only files under `mod/probe` or `mod/candidate` (`tools/run-hands-off-session.ps1` 337), so the command copies the step to `mod/candidate/three-body-colours.js` after the patch is in, checks the copy byte for byte (`fc /b`), and deletes it under `:restore` on every path after it may have been made, saying in the series file that it is gone. If a file of that name is already there the command stops before changing anything. The step's words: `install` (also with no word), `report`, `dispose`. **Dispose is a word of the step**, not of the probe: the probe only reads.
- **The probe** `mod/probe/three-body-colour-read.js`, read-only. Words: `state` (the step's report), `markers` (per body: a marker or not, `IsVisible()`, the label as text, `IndicatorIcon.Color`, the icon texture's path), `originals` (the colour values the game's objects hold now: per body the puck item of its inventory and the `Color` of its `NS_Duality_Recall_Puck` component, and a projectile or disc if one is out), `watch` and `watched` (a watch with its own 20 ms timer that keeps every change of each part's colour while a throw runs, and ends by itself 2 s after the disc has gone or after 90 s). The watch exists because the look probe describes each material once, at its first sight (`three-body-look.js` 241-244), before the step has written the disc's `Emissive Color`; the disc's emissive is judged from the watch, everything else from the look probe.
- **The look probe** `mod/probe/three-body-look.js` as it is, around each gate throw as in `../stage2/run-stage2c.cmd`.

### The step: what it writes, when, and what it puts back

| part | object (how it is reached) | parameter | target (the body the puck will move) |
|---|---|---|---|
| hand arcs | the item in hand with `GetSlot()` 32; its Niagara component whose asset is `NS_Duality_Recall_Puck` | `Color` (`SetColorParameter`) | the next body (`GetNextUncontrolledAvatar()`), followed while held |
| trail | `GetActiveRedeployActor()` while `GetRedeployDisc()` is null; `NiagaraTrail` | `Color` | fixed at the projectile's first sight: the next body as it was while the puck was last in hand (within 1 s), else the next body then |
| path, ring | `GetRedeployDisc()`; its Niagara components `NS_Duality_Recall_Path`, `NS_Duality_Recall_Spawn` | `Color` | the disc's `PawnToRedeploy` (where the game keeps it) |
| disc emissive | the disc's `PuckStaticMesh` slots, only a slot that already holds a dynamic instance (one with `SetVectorParameterValue`) overriding `Emissive Color`; written into that very instance, no new instance | `Emissive Color` (`SetVectorParameterValue`) | `PawnToRedeploy` |
| labels | each **waiting** body's own `PlayerIndicator`: `Label` (`LibText.Conv_StringToText('alpha'/'beta'/'omega')`) and `IndicatorIcon.Color`, the two fields the game writes (bundle 78312-78313) | - | the body itself; the body in control keeps, or gets back, the game's own label and colour |

Mechanism: a 50 ms timer (`setInterval`), as the kept steps `mod/restore-local-hull-mine.js` (228) and `mod/restore-local-actor-state-machines.js` (271) use. No event fits: the bundle's player-state and disc events (`OnRedeployFinished`, `OnRedeploySuccess`, `OnRedeployFailure`, `OnRedeployProjectileFinished`, `OnRedeployProjectileInvalid`, `OnRedeployTimerChanged`) come at the end, `OnActiveAvatarChanged` is about control, not the next body, nothing signals the puck taken in hand or the projectile registering, and the swap queue's `OnFixedTickBP` (`mod/restore-local-swap-queue.js` 59) is the tick of the swap state machine, which runs only during a swap.

Each part is written when it first appears or when its target changes (an apply). Afterwards each tick only reads it back; it writes again only when the read differs (a re-apply, counted, with the value found). A part that comes into the hand again and is found changed is counted as found changed on appearance, not as a re-apply. A part whose colour cannot be read (no such parameter) is skipped and counted, never written. A write that does not read back as written is counted as not taken and not repeated on that object. With two bodies the step installs nothing and writes nothing. `dispose()` stops the timer and puts every value it overwrote back on every object still valid (objects gone are marked gone), then lets go of every engine object (its records keep text and numbers only); `report()` reads only the step's own records and never throws, also after a range change. A record dropped from the step's list (more than 12 of one part in one install) gets its original back first. A marker field whose original cannot be read (label or icon colour) is never written, and no marker is written while none of the three bodies is in control (during a swap). An install that finds an earlier one whose range or roster is gone ends that one (`out-of-scope`, `roster-changed`) and installs anew, instead of answering "already installed".

## The colours (new design, not recovered)

Rule: **the hue from the owner's three pictures, the strength from the game's own value of each parameter.**

- Sampled: the glowing core square of `../reference/puck-yellow.webp`, `puck-blue.webp`, `puck-red.webp` (1254 x 1254; decoded with Windows' own image decoder, Pillow is not installed), the median of the 41 x 41 box x 660-700, y 570-610, which lies inside the core in all three (spread at most 8 of 255): yellow sRGB (254, 253, 6), blue (0, 196, 254), red (254, 6, 0). Turned linear (the engine's colours are linear): yellow (0.9911, 0.9823, 0.0018), blue (0, 0.5520, 0.9911), red (0.9911, 0.0018, 0). Hue = that divided by its largest channel: **alpha (1, 0.9911, 0.0018), beta (0, 0.557, 1), omega (1, 0.0018, 0)**.
- Strength: the largest channel of the value the game itself puts on each part (MEASURED, `logs/feel-threebody2b-script-24/25/26/27-three-body-look-*.json`): hand arcs (0, 0.294, 1, 1) -> 1; trail (0.2, 3.102, 10, 1) -> 10; path (0, 0.296, 1, 1) -> 1; ring (0, 0.296, 1, 1) -> 1; disc `Emissive Color` (0.5, 3.313, 10, 1) -> 10. A stays the original's A. The markers: the hue at strength 1, A of the marker's own colour.

| part | alpha | beta | omega |
|---|---|---|---|
| hand arcs, path, ring, marker | (1, 0.9911, 0.0018, 1) | (0, 0.557, 1, 1) | (1, 0.0018, 0, 1) |
| trail, disc emissive | (10, 9.911, 0.018, 1) | (0, 5.57, 10, 1) | (10, 0.018, 0, 1) |

Beta's blue (0, 0.557, 1) differs from the game's team blue (0, 0.296, 1) in green only; a picture may not tell them apart, the read-back values do. The three values are to be shown to the owner in the pictures before they are kept.

## The stage list (script stage numbers in brackets)

The runner numbers every `script:` stage whether or not a reply comes; the reader matches replies by these numbers and checks the transcript's own stage list against them. The list is `PLAN` in the reader; the command is made from it.

First entry (planned: body 0 in control): `threebody`, facts [1] (2 s), facts [2], colour-read `originals` [3], `markers` [4], **step `install`** [5], `state` [6], `markers` [7], picture `shot-markers-1` [8], pictures `follow-on` [9].
**Throw A** (planned 0 -> target 1): facts [10], `watch` [11], look `start` [12], `gate`, `idle`, look `collect` [13], `hand` [14], `flight` [15], `disc` [16], `watched` [17], look `stop` [18], `state` [19], facts [20].
The swap action [21] (from the placed body 1 beyond the gate to the next, body 2, which stands at its start), facts [22].
**Throw B** (planned 2 -> target 0): facts [23], `watch` [24], look `start` [25], `gate`, `idle`, `collect` [26], `hand` [27], `flight` [28], `disc` [29], `watched` [30], `stop` [31], `state` [32], facts [33].
`markers` [34], `follow-off` [35], picture `shot-after-1` [36], pictures `state` [37], **step `dispose`** [38], `state` [39], `originals` [40], `markers` [41], `threebody`, `leave`, `reenter`.
Second entry: facts [42], `originals` [43], `markers` [44], **step `install`** [45], `state` [46], `markers` [47], the swap action [48] (planned: to body 1), facts [49], picture `shot-markers-2` [50], `follow-on` [51].
**Throw C** (planned 1 -> target 2): facts [52], `watch` [53], look `start` [54], `gate`, `idle`, `collect` [55], `hand` [56], `flight` [57], `disc` [58], `watched` [59], `stop` [60], `state` [61], facts [62].
`markers` [63], `follow-off` [64], picture `shot-after-2` [65], pictures `state` [66], **step `dispose`** [67], `state` [68], `originals` [69], `markers` [70], `threebody`, `leave`.

Why two throws in the first entry and one in the second: the gate stage walks the body in control to the gate and throws through it; after a throw the body in control is the placed one, beyond the gate, from where the gate stage would walk on without a throw (`mod/probe/through-gate.js` 66-67). The thrower stays at the gate's near side, and the body never moved stands at its start; the swap after throw A reaches that one (the game's ring: the next after 1 is 2). The runner supports one `reenter` only (`run-hands-off-session.ps1` 2097-2099), so the third body throws in the second entry after one swap. The colours are judged against the next body the facts probe reads before each throw, whatever the bodies are; the three throws must come from three different bodies.

## Must not change

Stage 2's six terms hold word for word (`../stage2/terms.md`, "Must not change"): the owner's key bindings and saved settings, the session patch taken out and proven by the files' hashes, `latest-build.json`, the session's ending, the engine's pictures folder, nothing written into the game image. In addition: `mod/candidate/three-body-colours.js` is not there after the session (the series file says so; an alarm otherwise). The step writes no setting, nothing of the player's saved files, no binding; only the values in the table above, each put back by `dispose`.

## The answers and how each is judged

The route's outcome is decided first, as in stage 2 (A to D). With anything but A the answer is **'-'**. With A, each group is judged and every failing group adds its letter, in this order (so a session can answer, for example, `DR`):

A colour reading "is" the wanted colour when each channel is within 0.005 plus 0.1 % of the wanted value (the look probe rounds to 3 decimals, the colour-read probe to 4).

- **T (trail)**, per throw: the look probe's settled `trail-colour` (150 ms after first sight) is the target's trail colour; and the look probe's trail samples, from the first sample in our colour on, show only our colour (no change back).
- **H (hand arcs)**, per throw: the look probe's settled hand reading (600 ms), the `NS_Duality_Recall_Puck` component's `colour-parameter`, is the target's arcs colour.
- **D (disc)**, per throw: the look probe's settled disc reading (600 ms): `NS_Duality_Recall_Path` and `NS_Duality_Recall_Spawn` colours are the target's; the watch's last sample of `Emissive Color` in slot 0 and slot 1 is the target's emissive colour.
- **L (labels)**, after each install and after the throws of each entry: each waiting body's marker reads label alpha/beta/omega (its index) and an icon colour whose RGB is the body's hue; the body in control reads the label it had before the install.
- **R (something kept writing over ours)**: the step's own re-apply count for any one part (or the markers together) grows by 3 or more across one throw. One or two re-applies are listed, not failed.
- **U (originals not restored)**, per entry after `dispose`: the dispose word answered, the step inactive, every entry of the step's report restored (or gone, or never written); each body's puck arcs colour and each marker's label and colour as read before the install.
- **X (anything else)**: an install not installed with three bodies; the step's palette not the table above; a gate stage not ending 'arrived' with the body swapped; the body in control after a throw not the target read before it; the three throws not from three different bodies; the transcript's stage list or any reply not at the numbers above; any script stage of the list without a reply; any reply that is not an object or carries an `error` field; the series file without the line saying the session copy of the step is gone (or with its alarm); a reader section that could not be read.
- **C**: none of the above.

Exit code 0 only for C with no line marked `!!` (the route's own sections included).

## Not shown by this session, whatever the answer

- **The shell stays the game's green.** Its paint is in the textures `T_DualityPuck_BCL` / `_BCL_02`; this stage colours only glow and effects. The owner's three pictures show a painted shell: that is not attempted here.
- **A person's eye on the hue.** The reader judges values only. Whether yellow, blue and red look right on screen, and whether beta's blue can be told from the game's blue, is for the owner in the pictures.
- **The body in control has no label** (no new element in this stage); only the waiting bodies' own markers are named. Whether the game draws a marker's label at all when the body is on screen, and whether a write to `IndicatorIcon.Color` from our layer reaches the drawn marker, is shown only by the read-back and the pictures.
- **Two bodies live.** The step's inertness with two bodies is shown offline only.
- **The choice by the puck key** (stage 4), and with it a change of the next body while the puck is in hand: shown offline only. In this session the next body changes only by swaps and throws.
- What else the disc draws (`DiscParticleSystem`, `ColumnParticleSystem`), the travelling body's cloud, the minimap line and the HUD puck icon: not touched, not read.
- Whether the puck can be thrown again about a minute after the first throw in the same entry (throw B uses body 2's own puck; a player-wide wait, if any, is not known): if throw B fails, the gate line says so and the answer has X.
- That any of this may go into the owner's build.

## Reader and offline checks

`python tools/read-three-body-stage5.py threebody5` prints the route's outcome first and last, one line per reading, and the ANSWER before the last outcome line.

Review (2026-12-10, before any run): five faults of the step were found and fixed, each with an offline case that fails on the step as first written (tests 16 to 20): a marker colour written although its original could not be read, so dispose could not put it back and still said restored; an install after a range change answered "already installed" while the old timer had not yet ticked; records dropped after 12 of one part were never restored; all three markers named while no body was in control; and engine objects held after dispose. The reader was made to mark X for a missing reply, a reply that threw and a missing "session copy gone" line (before, those fixtures answered C, three of them with exit 0).

Offline (2026-12-10): `node tools/test-three-body-colours.cjs` passes 81 of 81 (73 before the review) against stand-ins (player state, three bodies with their puck items, Niagara components, the projectile, a disc with two dynamic instances, the markers): each part coloured for each of the three targets; the next body changing with the puck in hand; a thrown puck keeping its colour when the next body changes afterwards; a foreign write re-applied once and counted (trail, a disc instance, a marker); a part without the parameter skipped and counted with no throw; a constant instance never written; a write that does not take counted once; two bodies inert; install twice; dispose restoring every original; dead objects after a range change; the probe's words read and write nothing. The reader was run on fixture folders built from the real `threebody2b` route files with the step's and probe's replies taken from the same stand-ins: C for the clean one, and R, U, T, H, L, X each as built. The stand-ins are ours: they show the step's and the reader's logic, not the game's answers.
