# Three bodies, stage 7: the puck's textures as picture files. Terms.

Written 2026-12-10 before any run. One unattended session, tag `threebody7`, started by `run-stage7.cmd` as a process of its own and only on the owner's go-ahead (one go-ahead covers one launch). The command is made by `make_stage7_cmd.py` here from `../stage6/run-stage6-baseline.cmd` (never edited by hand). Judged by the ANSWER and OUTCOME letters in `logs/threebody7-readings.txt` (reader `tools/read-three-body-stage7.py`) and a direct look at the raw files for every reading a conclusion rests on. The answers and their letters below were decided before the reader was written. Nothing here has run: the probe is written and checked offline against stand-ins (`tools/test-three-body-puck-textures.cjs`), nothing more.

## Why

The owner: "give me the asset for the puck. I can recolor it by hand". The puck's green shell is painted by two textures (`T_DualityPuck_BCL`, `T_DualityPuck_BCL_02`, parameter `Base Color + Linework`; MEASURED, see `../puck-textures-reading.md` section 1). The client's archives cannot be read as files and are not opened. The only route left is the running game: the engine draws its own texture into a render target and writes that out as a picture file; a picture file is loaded back as a texture by the engine's own import and set on the puck. This session asks whether both directions work, once, on the owner's machine, with the puck in hand.

## Before the go-ahead: one decision that is the owner's

The calling form of the five rendering routines and of the canvas draw is **not READ** in any file here (`../puck-textures-reading.md` section 2: the bundle has no typings for them and never calls them; the threebody3 reply has kinds only; the engine's object list has their names rewritten). The probe calls them as Unreal Engine 4.27 declares them (INFERRED), once each per file, with no variant tried. If they take other arguments in this build, the call throws or returns nothing, the probe records the error text per step, and nothing is written; a native fault inside the engine is not excluded (INFERRED: a wrong argument is normally refused by the script layer before the engine sees it, not shown for this build). The session is to be launched only if the owner accepts that.

## What is run

- **The route** is stage 6's: the staged test build v81, the launcher's in-game setup with the travel word, two range entries; the launch target stays v68. The command applies `../stage3/session-runner.patch` (the runner only, unchanged) for this one session and takes it out again, proven by the hashes of the runner, the launcher and the readiness step, exactly as the baseline command does.
- **The live launcher installs both three-body steps itself** (READ `tools/start-merged.ps1` 40-57 in the working copy). The command checks, read-only, that the launcher still names both steps (`findstr` on `tools/start-merged.ps1`) and starts nothing otherwise. No step is sent, copied or installed by the session; the command refuses to start if a copy of either step is under `mod/candidate`, as stage 6 did, and lists `mod/candidate` before and after.
- **The pictures folders**: the command makes `runtime\puck-textures\original`, `alpha`, `beta`, `omega` if not there (outside the repository) and lists the names, sizes and times of the files under `runtime\puck-textures` before and after the run (`logs/threebody7-puck-textures-before.txt`, `-after.txt`); never a picture's contents.
- **Probes**: `mod/probe/three-body-puck-textures.js` (P; words in `../puck-textures-reading.md` and the probe's header), `mod/probe/screen-shot.js` (pictures of the screen, as in stage 5), `three-body-facts.js` `read` (F), `three-body-key-walk.js` `state` (KW), `three-body-colour-read.js` `state` (CR). The runner's `gate` and `idle`.
- **What P changes in the game, and only there, and only in this session**: it presses the original puck action and the original cancel by name (as key-walk does); it makes one render target per exported texture (unreferenced afterwards); it loads the two exported pictures as two textures; it makes two dynamic material instances of its own, each with the game's dynamic instance of that slot as its parent, sets `Base Color + Linework` on them and puts them into the two slots of the puck in hand with `SetMaterial`; `restore` puts the game's instances back. The game's own instances are never written. Files: it writes only under `runtime/puck-textures/original/`.

## The stage list (script stage numbers in brackets)

P = the textures probe, S = screen-shot. The runner numbers every `script:` stage whether or not a reply comes; the reader matches replies by these numbers (`PLAN` in the reader, from which the command is made and against which `make_stage7_cmd.py` checks its own list).

First entry: `threebody`, F [1] (2 s), KW `state` [2], CR `state` [3] (both steps as the setup left them), P `routines` [4] (kinds and arities; calls nothing), P `take-out` [5] (3 s), P `read` [6], P `page-2` [7], S `shot-puck-original` [8] (1 s), P `export` [9] (2 s), P `apply-swap` [10] (2 s), S `shot-puck-swapped` [11] (1 s), P `state` [12], P `restore` [13] (2 s), S `shot-puck-restored` [14] (1 s), P `state` [15], S `state` [16], P `put-away` [17] (2 s), P `watch` [18], `gate`, `idle`, P `watched` [19], P `page-2` [20], P `state` [21], P `dispose` [22], F [23], KW `state` [24], CR `state` [25], `threebody`, `leave`, `reenter`.
Second entry: F [26], KW `state` [27], CR `state` [28], P `read` [29] (the puck item as the new range made it: the game's materials), P `page-2` [30], P `dispose` [31], `threebody`, `leave`.

## Must not change

Stage 2's six terms hold word for word (`../stage2/terms.md`, "Must not change"), as in stages 4 to 6: the owner's key bindings and saved settings (the runner's copy-and-restore; the command's lists before and after, byte for byte), the session patch taken out and proven by the files' hashes, `latest-build.json`, the session's ending, the engine's pictures folder, nothing written into the game image. And: **the three files the session patch touches** (`tools/run-hands-off-session.ps1`, `tools/start-merged.ps1`, `mod/candidate/finish-practice-readiness.js`) byte for byte as before (their hashes); **no file under `mod/candidate` made, changed or removed** (the lists before and after); **no picture of the game's textures anywhere but `runtime/puck-textures/`** (the probe's replies hold names and sizes only; checked by the test for every reply; the reader prints sizes and headers only). The reader checks these from the series file and the lists, except `latest-build.json` (by hand, as in stage 2) and the game image (READ, as in stage 2).

## The answers and how each is judged

The route's outcome is decided first, as in stage 2 (A to D), with 42 setup steps, through the stage 6 reader as it is. With anything but A the answer is **'-'**. With A, every failing group adds its letter, in the order S R E W B X.

- **S (the setup):** the stage 6 reader's setup section with 42 steps (steps 39 and 40 the two three-body steps, `ok`); or, at either entry, KW `state` not installed, active and world-current, or CR `state` not installed, active, version 2.
- **R (the read):** [6] does not show the puck in hand; or no material in the chain names `Base Color + Linework`; or fewer than two slots show a colour texture; or no texture is known to the probe.
- **E (the export, the files):** [9] reports a missing routine or object; or any texture of the read not written (`steps.export` true); or a file named in [9] is not under `runtime/puck-textures/original/`, not written after the session's start mark (`logs/threebody7-settings-before.txt`), not a PNG by its first bytes, or not of the texture's own width and height; or a PNG whose colour type is not 6 (RGBA: colour and alpha in one file).
- **W (the way back, the swap):** [10] reports a missing routine or object; or either slot is not set, does not hold our instance, or its parameter does not read the loaded picture; or the two slots do not show each other's exported picture; or [12] does not show both slots ours.
- **B (back to the game's):** [13] restores fewer than both slots, or a slot's colour texture is not the one before; or [15] does not show each slot holding the material the read found [6] with the same colour texture.
- **X (anything else):** the transcript's stage list not PLAN, a script stage without a reply, a reply that is not an object or carries an `error` field, fewer than three screen pictures asked or written, the watch reply [19] or the second entry's read [29] missing, a `dispose` reply missing, a series-file line of the guards missing or an alarm, a reader section that could not be read, any marked line no letter above names.
- **Y:** none of the above. **Exit code 0 only for Y with no line marked `!!`.**

Listed, not judged: the thrown puck's and the disc's materials from the watch ([19], [20]; the stage list allows only one throw and the disc stays about 1.3 to 1.5 s, `../stage5/terms.md`), whether the alpha channel varies per file, the routines' arities [4], the format source, the screen pictures themselves (the owner looks at `logs/shot-threebody7-001` to `-003`: the puck as it is, crosswise, as it is again).

## What stays not established, whatever the answer

- That the session works at all: nothing has run. The calling form of the rendering routines (above) is INFERRED.
- Whether the exported colours are exactly the game's: the sRGB route (`../puck-textures-reading.md` section 2) is INFERRED; a darker or lighter picture would show it, the reader cannot.
- Whether the sharpest level of each texture was in memory when it was drawn.
- Whether the alpha channel carries what the material uses it for (the reader says only whether it holds more than one value).
- Whether a picture recoloured by hand, loaded the same way, looks right on the puck (this session loads only the exported pictures; the owner's folders are not used).
- Whether the puck stays in hand and aiming for the whole time between [5] and [17] (about 20 to 30 s of script stages); if it leaves the hand, [10] reports it and changes nothing.
- The thrown puck and the disc are not repainted by this probe; how the owner's paint is shown on every puck of a body is a later step.

## After threebody7 (2026-12-10, 19:06:57 to 19:10:48): answer EWB, and the repeat threebody7b

- The session ran to its end by the letter of every "must not change" term (runner exit 0; the session patch out with the three files byte for byte as before; saved settings byte for byte; `mod\candidate` the same files; no game process afterwards). The setup installed both steps; the puck was in the hand; the read found the four textures (`T_DualityPuck_BCL`, `T_DualityPuck_BCL_02`, `T_DualityPuck_LightMasks`, `T_DualityPuck_FXMasks`, each 2048 by 2048, the two colour textures sRGB as read from the texture).
- MEASURED (reply 9): every export stopped at its first call, `CreateRenderTarget2D`, with "TypeError: Unable to assign value to property Format: Not a number". The probe had handed over a member of the script's enum object. No file was written, so the swap and the restore had nothing to do (letters E, W, B). Nothing crashed. So this build's script layer refuses a wrong argument before the engine sees it (the terms' INFERRED point, now MEASURED once).
- READ: the game's own script and the project's steps hand enums to native calls as plain numbers (bundle 4358, 2066; `mod/restore-local-offline-ui.js` 12).
- Corrected in the probe, nothing else: an enum argument is handed over as a NUMBER (the member itself when it is a whole number; else the index under which the script's enum object lists that name, its keys being MEASURED in reply 4; else the 4.27 number), and the reply says which. The reply of `BeginDrawCanvasToRenderTarget` is read by its own shape: where it has no `Canvas` / `Context` field, the canvas is the field that carries the draw routine and the context the field that carries a `RenderTarget`; the reply's field names are given.
- Offline test: 100 passed, 0 failed. Its stand-in now refuses a Format or a blend mode that is not a number, in the game's own words; against the probe as it ran in threebody7 eight of the new checks fail.
- The repeat is `run-stage7b.cmd`, tag `threebody7b`, made by `make_stage7_cmd.py . b`: it differs from `run-stage7.cmd` in the tag only (three lines). These terms hold for it word for word. It needs its own go-ahead.
