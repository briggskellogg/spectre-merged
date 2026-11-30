# Sprint speed: the reader's claims re-derived, and a probe in place of a candidate (2026-11-30)

File-only. No game, launcher or runner was started; no existing file was changed.
Marks: READ (file and line, or image offset), MEASURED (number in a named log), INFERRED.
Scratch: C:\Users\FLP02\AppData\Local\Temp\claude\e856347eab6ed6b9\7a7ce3dc-e4a5-47d3-bf39-a703a4c0dd28\scratchpad\sprint-speed
(refs.py: rel32 callers of one address; breaks.cjs: the breaks of the probe).

## 1. The claims the reading (speed.md) rests on, re-derived

1. **The modifier formula holds.** READ 0x32e1bf0-0x32e1d34: the tag struct (0x3361ce0) +0x420 is tested on
   `[pawn+0x4f8]+0x128` (vtable +0x18); true gives m = 1.0 (xmm7, the constant at 0x32e1cb4), false gives item vfunc 0x7f0;
   item = pawn+0x5c8, else +0x640; L = `[[pawn+0x438]+0x488]+0x9b8` (0 when pawn+0x438 is empty);
   result = m * ((item vfunc 0x860 - 1) * L + 1) (0x32e1d1b-0x32e1d34).
2. **The movement step is the only native place where the Sprinting tag moves L. That claim holds as written.** READ 0x3271040-0x327150f: the gate at
   0x32710e0-0x327110d (`[comp+0x498]`, its +0xc8, byte comp+0x230 == 0); the ASC is `0x2505dd0([comp+0xa8])` (0x327113b);
   Sprinting (+0x138) and not Walking (+0x144) and not vfunc 0x598 give target 1.0 with time item vfunc 0x858, otherwise
   target 0 with time vfunc 0x850 (0x32713eb-0x327147a); 0x309c0b0, the 0.1 snap (0x32714a1), the store to holder+0x9b8 (0x327150f).
   I did not re-scan the reader's "all 206 calls of 0x3361ce0" (that claim is taken from speed.md, not re-derived).
   New, READ: the step has exactly two callers, both thunks of a second table (`rcx - 0x148`): 0x3270e88 (jmp, the variable
   step) and 0x3270fe9 (call, inside a fixed-tick loop over [this+0x350]+0xc8 +0x248). Neither tests a net mode in the code
   shown (0x3270de0-0x3271030). New, READ: comp+0xa8 is the pawn: the same step reads its weapon at +0x5c8 (0x32713a8), the
   field the getter reads (0x32e1c88).
3. **The measurement holds.** MEASURED logs/feel-sprint1-script-2- and -7-sprint-facts-collect-0.json: 96 rows with
   sprinting 1 per pass, max-speed 504 on all of them; once.speed current-max-speed-modifier 0.84, max-move-speed 600.

One addition to the reader's candidates. READ 0x327107b-0x32710dd: when the holder's +0x32 and +0x31 are 0 (and the
+0x78/+0x158/+0xb9 test fails), the step writes L into the holder's copy (`[holder+0x38]`, class-checked), while the getter
(0x32e1d05), the gait (0x32dd760) and the weapon pose (0x3435a1d) all read the holder itself. This "copy" case behaves
like C1 from outside: no speed, no lowering. I count it under C1 (C1b). Both need native reads.

What a picture shows, READ: the gait 0x32dd750 returns 2 when the holder's +0x9b8 > 0, and the weapon code reads the same
holder at 0x3435a27. So a pistol lowered in a picture means L > 0 on the holder the speed getter reads. That L > 0 shows as a
lowered pistol on screen is INFERRED from the reader's naming of 0x3435a27; it is not measured.

## 2. Verdict: not decided. Probe built, no candidate

The files do not decide between C1 (gate or copy), C2 (another ASC) and C3 (the pistol's +0x1330 is 1). So, as the task
says, there is no candidate yet: `mod/candidate/sprint-speed.js` was **not** built, and no number is written anywhere.

- `mod/probe/sprint-speed-facts.js`: words start, collect / collect-n, stop, else report, in the conventions of
  sprint-facts.js. It writes nothing the game decides; its only effect is the engine's own picture command
  (screen-shot.js 60). It reads:
  - each ability system the script can reach (pawn, avatar-field, avatar, lookup = `LibAbilitySystem.GetAbilitySystemComponent(pawn)`,
    lookup-owner). Each object gets a letter by identity;
  - per 50 ms sample: fwd, speed, max-speed, modifier (`GetCurrentMaxSpeedModifier`), the Sprinting tag on every lettered
    system, `HasMatchingGameplayTag` on the lookup, Walking on the lookup, crouch, the lookup's letter;
  - pictures at +300 and +900 ms after the tag goes on and +900 ms after it goes off, 12 at most per start.
- `tools/test-sprint-speed-facts.cjs`: 9 tests, all passing (node --test). I applied 14 breaks of the probe and the tests
  caught every one (scratch breaks.cjs): identity letters, exact tag match, picture timing, the off picture, the cap, collect
  ending the sampling, the timer, clearing the word, a failing read, a lookup change, the body change, the net mode,
  match-lookup reading the wrong system, the shot's row.
- The run `sprintfacts2` is in tools/pending/sprint/sprintfacts2-run.json (runs.json shape). It uses sprint1's stage list
  with this probe. Terms F2 (C2), F3 (C1 against C3), F4 (the getter link) and F5 (the step's own blockers) say what each
  outcome means.

## 3. What each outcome leads to (no build here)

- **C2:** a candidate that, while the avatar system has Sprinting, adds the same tag to the lookup system with
  `LibSpectreGameplay.AddLooseGameplayTag` (bundle 8404, as `addGameplayTag` 8399-8406 does), and removes it on release.
  The game's step then makes L and the speed. The stand-in is only who places the tag.
- **C3:** nothing to recover. The original pistol does not run faster. The player's report would then be about the pistol's
  authored value; a test with another weapon would show it.
- **C1:** needs a bridge build. The bridge would read, for the player's movement component (the pawn's +0x438): byte +0x230,
  qword +0x498 and its +0xc8, the holder `[comp+0x488]` with its +0x31, +0x32, +0x38 and +0x9b8, and `[holder+0x38]+0x9b8`,
  once a second while the tag is on, in the style of `logViewState` (tools/LocalDiagnostics.h 228). It would write nothing.
  Which field fails names the fix. Until then no recovery can be named.

## Open issues

- The equality of the script lookup with the native 0x2505dd0 is INFERRED: both resolve the actor's ability-system
  interface. 0x2505dd0 calls 0x3a2bb50 on the object's class and then the object's vtable +0x230 (READ 0x2505e03-0x2505e40).
  That this is the interface lookup is INFERRED, and I did not read what +0x230 dispatches.
- That vtable +0x18 on ASC+0x128 is HasMatchingGameplayTag is INFERRED.
- That `shot showui` makes no hitch big enough to change the runner's probes is not measured here.
- The pistol's +0x1330/+0x1334/+0x1338 are still not in the files.
- The probe has never run in the game.

## Second reading (2026-11-30)

Reviewed line by line against the bundle (8241, 8326, 8380-8416, 18898, 19284), mod/probe/sprint-facts.js and
mod/probe/screen-shot.js 60; it writes nothing into the game (only global.sprintSpeedFacts, removed by stop), reads only the
possessed body, and nothing can throw out of the timer. Faults found and fixed in mod/probe/sprint-speed-facts.js, each with a
test in tools/test-sprint-speed-facts.cjs (now 12 tests, 12 pass; each fix reverted makes one fail; the builder's 14 breaks are
still caught 14 of 14):
1. A lookup that changes to a system first met after start got a letter, and the next samples added a tag column for it:
   rows grew longer than `columns` and every later column shifted. The tag columns are now fixed at start.
2. `once['match-function']` read the function outside any guard: a throwing read stopped the start. Now in a cell.
3. The step's crouch block is the movement's vfunc 0x598 (READ 0x327145f); WantsToCrouch is the wish. Added `is-crouching`
   (pawn.IsCrouching(), bundle 18898) beside `crouch`.

Terms corrected in tools/pending/sprint/run.json (the entry to start; sprintfacts2-run.json is the builder's and stays as it was):
- The sprint window ends at Fk+2100, not Fk+2200: in sprint1 the row at Fk+2200 already had the tag off in 3 of 8 windows,
  so T1 as written would have failed on sprint1's own data and left F2/F3 unread (MEASURED, scratch windows2.cjs).
- Pictures: 22, not 24. off-900-4 is due at about 20.35 s, after the 400-sample cap at 19.95 s (INFERRED from sprint1's timing).
- F3(b) now reads "C1 or C4": speed.md's second reading adds C4 (the 0.1 snap holds L at 0 when dt/(item+0x1338) <= 0.046).
- F5 includes is-crouching.
The stage list was checked against tools/run-hands-off-session.ps1: script stages are numbered 1-10 in order (line 312), the files
are feel-sprintfacts2-script-<n>-sprint-speed-facts-<word>.json (313-314), 'sprint' presses UseSprintHold at 1700 and releases it
at 2900 in each of four probes (1544-1550), and pictures are collected at the end of every run (2009, 572-583).

Fit to start: yes, as a read-only probe. Still unverified: it has never run; that the script lookup equals 0x2505dd0; that
vfunc +0x18 is HasMatchingGameplayTag; that a lowered pistol shows L > 0; how much 'shot showui' delays a sample; ASC wrapper
identity (MEASURED for the pawn only).
