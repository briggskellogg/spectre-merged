# Night of November 30 to December 1: common brief for every agent

You are one of several agents working tonight on "Spectre Merged" for its owner, who is away until morning.
Read this whole file first. It is short on purpose; the project's record is long.

## What the project is

- A local restoration of the shut-down game Spectre Divide (client build 173322, Unreal Engine 4.27 with the game's
  own JavaScript layer). The stock client runs standalone (net mode 0) with our bridge DLL injected (sources
  `tools/LocalRangeBridge.cpp` and `tools/Local*.h`) and with JavaScript adapters under `mod/` that the range setup
  runs as numbered steps (`tools/range-setup-manifest.ps1`; 36 steps in the owner's build, bridge v65).
- The owner plays the practice range with two bodies (callsigns Alpha and Omega, swapped with the puck) at 4K and
  240 frames a second. Their sprint key is Left Alt. Their feel reports are the acceptance test.
- Record: `FIRST-PRINCIPLES.md` (360 KB: grep it, never read it whole; the newest paragraphs stand just above
  "## Open decisions" near line 1535). Older record: `SPECTRE-MERGED.md`. Working notes: `tools/pending/**`.
- Unattended tests: `tools/run-hands-off-session.ps1` (a list of stages; a script stage `script:<file>:<word>` runs a
  probe from `mod/probe/` or a candidate from `mod/candidate/` inside the game and saves its JSON answer under
  `logs/`). `tools/pending/sprint/run-design-facts.md` has a stage map, durations and what each stage records.
  Every earlier run's logs are in `logs/` (`hands-off-<tag>.txt` is a run's transcript; `feel-<tag>-*.json` its data).
- Reading the client image: `tools/image-dis.py`, `tools/read-client-image.py`, `tools/disassemble-client.py`,
  `tools/build-symbol-map.py`. `tools/pending/sprint/time-slice.md` shows how a reading is cited (image+0x offsets).
  Reflected names that start with `^` are hashed; see how `mod/*.js` reach the game's objects.

## The owner's rule for all work

Recover the original; never recreate, tune or guess. The game's own code and data must do the work. Allowed: switch
back on a routine the standalone setup skips; stand in for a message the dedicated server would have sent (that code
is not in the client), with the game's own routines doing the rest. For every repair say which part is the game's own
and which is a stand-in.

## Hard limits for you tonight

1. Do not start the game, the runner, a launcher script or anything that opens a window. Only the lead starts runs.
2. Never write `%LOCALAPPDATA%\Spectre\Saved\Config\WindowsClient\Input.ini` or `SpectreSettings.sav`, and never
   change a key binding from a probe.
3. Do not edit a file the owner's build loads: `mod/*.js` (the top level), `tools/range-setup-manifest.ps1`,
   `tools/start-merged.ps1`, the launcher scripts, `tools/run-hands-off-session.ps1`. A change to one of them is
   prepared as a patch file under `tools/pending/` (made with `git diff`, the file restored byte for byte afterwards)
   or as a new file. New files are fine: probes in `mod/probe/`, candidates in `mod/candidate/`, tests in `tools/`,
   notes in your own folder under `tools/pending/allnight/`.
4. Bridge sources (`tools/Local*.h`, `tools/LocalRangeBridge.cpp`) are edited by one agent at a time, and only when
   your brief says you are that agent. A bridge build is staged (`tools/build-presentation-candidate.ps1 -Stage`),
   never made the shortcut's build, and writes nothing into the game image, neither code nor data: only the bridge's
   own memory and fields of heap objects. Seven of seven builds that wrote into the image were ended by the game's
   protection.
5. No git commit, stash, reset, checkout or branch change. The lead commits.
6. Keep the machine's load light (no parallel builds, no whole-disk scans). Other agents are working beside you:
   touch only your own files.

## How to claim

- Mark every claim READ (from code, data or the image, with file:line or image offset), MEASURED (from a named log
  file of a named run) or INFERRED. Nothing unmarked.
- Before reading the image for why a value is what it is, grep our own setup (`mod/`, the bridge, `SPECTRE-MERGED.md`)
  for a write to that object, and grep both records for the symptom. Several faults here were stand-ins of our own.
- If a cause cannot be settled offline, say so and prepare the measurement instead of naming a cause.

## If you prepare an unattended run

- Write the probe as a new file with an offline test (`tools/test-<name>.cjs`, run with `node --test <that file>`),
  with the guards existing probes have (see `mod/probe/sprint-facts.js`, `mod/probe/first-aim.js`,
  `mod/candidate/fixed-tick-movement.js`). Dry-run it offline; a probe that throws in the game wastes a run.
- Give the exact stage list and the terms. Terms name the exact file and column, use ranges wider than the sampling
  interval, and take expected numbers from a control with the same stage list. A term about an animation asks for
  movement over several samples in a row in the animation's direction. A term about a sound names a counter that
  belongs to that sound.
- No pictures beside a timing (a screenshot costs a frame of about 44 ms; picture stages go in a range entry of their
  own). A watched kill belongs in the second range entry. A run tag is never reused (check `logs/hands-off-<tag>.txt`).
  A repeated `move`, `aim` or `recoil` stage overwrites its own recordings. The kit follows the session's sponsor, so
  set it yourself (`kitsthree`, or `mod/probe/kit-select.js`). `give-ar-heavy` of `mod/probe/first-aim.js` is refused
  after a kit walk. A script context does not outlive a level change.

## What to hand back

A note in your folder (details, offsets, file lists) and a reply to the lead of at most 350 words: what you found
(with marks), what you prepared (paths), what a run must show, what is still unknown. No file dumps in the reply.
