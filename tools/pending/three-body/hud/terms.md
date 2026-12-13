# Three bodies, stage 16: two spectres on the HUD. Session `hud1`, its terms (written before its generator)

The owner's words (2026-12-12): "i like that you can only switch between alpha, beta, and omegaq in those orders but
they all need to be visible in the hud as having 2 spectres not just one".

`hud1` is ONE session: the three-body build as the three-body start runs it (the staged test build v81, the launcher's
in-game setup with the travel word; the launch target stays v68), the practice range, ONE range entry, no gate, no
leave, about four minutes from start to the reader (INFERRED from store4: 65 stages with 40 s of the runner's own waits
took 2 min 16 s from the session's start to the runner's end, MEASURED in its transcript). It is filmed by the lead with
`tools/session-helpers/record-game-window.ps1 -Tag hud1` beside it (the film is not part of the command). It is started
only on the owner's go-ahead; one go-ahead covers this one launch. Line numbers are lines of
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js` unless a file is named.

## Files

| file | what |
| --- | --- |
| `mod/candidate/three-body-hud-spectres.js` | the step (rules H1 to H7 in its header); NOT in the launcher; sent as script stages |
| `mod/probe/three-body-hud-facts-2.js` | the facts probe: F words read only, N words each one new engine form alone, the word `gate` (its name has a 2: `mod/probe/three-body-hud-facts.js` is the older probe of the HUD cue and is left as it is) |
| `mod/probe/three-body-hud-drive.js` | the driver: reads both entries, taps the swap key, the puck key and the cancel by the engine's test input |
| `tools/test-three-body-hud-spectres.cjs` | the offline test (a stand-in of the wrapper's two-body rule and the engine's refusals; planted faults) |
| `tools/read-hud1.py` | the reader: the plan (`PLAN`), the readings, the trials, R and ANSWER |
| `tools/pending/three-body/hud/make_hud1_cmd.py` | the generator of `run-hud1.cmd` and `session.patch`; `--check` compares and checks every script's size |
| `tools/pending/three-body/hud/session.patch` | stage 3's `session-runner.patch` byte for byte (the runner's `-ThreeBodies` and `threebody` stage), applied for this session only and taken out afterwards, as store4's `session4.patch` |
| `tools/pending/three-body/hud/run-hud1.cmd` | the command, made from store4's `run-store4.cmd` with every guard kept |
| `tools/pending/three-body/hud/launcher.patch` | the launcher change that would be kept after a pass and the owner's word; applied nowhere; `tools/test-three-body-launcher-hud.ps1` tests it on copies |

The live launcher (`tools/start-merged.ps1`) must be git blob e3e344d: the three-body start's 44 setup steps, step 39 the
key step version 3 (`mod/candidate/three-body-puck-key-2.js`, mode cancel) with its check text, the colours step, the
small root step and the paint step; it must not name the HUD step. The command refuses to start otherwise.

## What the step does (summary; the rules are in its header)

The game's wrapper `JS_PlayerStatusSpectreStatusWrapper` (96588-96659) has two body widgets: widget 0 gets the player
store's first body and widget 1 its second (96594-96596), and its switcher shows widget 1 when widget 0's body is the
one viewed, else widget 0 (96602). With the store's order alpha, beta, omega (183328-183334) this shows beta while alpha
is in control and alpha while beta or omega is; omega is never shown (INFERRED from those lines; the offline test's
stand-in models exactly this and shows it, check A1). The step adds one entry: an instance of the wrapper's own body
widget class (`SpectreStatusWidget0.GetClass()`), made by the game's form for a run-time HUD widget (`new k(panel)`,
`SetOwningPlayer`, the panel's add form: 60603-60616, 75654-75665), put in the wrapper's own parent beside it, given the
waiting body the game's page does not show by the game's `SetWidgetAvatarState` (184644, 89776-89781); left or right of
the game's entry so that the two read alpha, beta, omega; the selected body (the one the swap key goes to) marked by
dimming the other entry to 0.2 (the game's dimming, 92595-92601); a colour carrier by a word (none by default). With
the game's order the entry is always right of the game's entry (INFERRED from 96595-96602): beta then omega with alpha
in control, alpha then omega with beta, alpha then beta with omega.

## The plan (the list `PLAN` of `tools/read-hud1.py`; the generator writes exactly it)

Stage names: `HF` = `script:mod/probe/three-body-hud-facts-2.js:`, `ST` = `script:mod/candidate/three-body-hud-spectres.js:`,
`D` = `script:mod/probe/three-body-hud-drive.js:`, `S` = `script:mod/probe/screen-shot.js:`. A `:n` at the end is the
runner's wait after the stage in seconds.

1. `threebody` (the runner's own stage: the range entry with three bodies), `script:mod/probe/three-body-facts.js:read:2`,
   `idle`, `D fields`.
2. **F, facts, each alone, read only**: `HF f-wrapper`, `HF f-parents`, `HF f-tree-1` to `f-tree-4` (one reading in
   pages), `HF f-widgets`, `HF f-bodies`.
3. **N, new forms, each alone**: `HF n-owner`, `n-desired`, `n-outer`, `n-portrait-index`, `n-bound`, `n-make`, `n-set`,
   `n-release`, `n-opacity`, `n-shadow`, `S shot-n-shadow:1`, `HF n-shadow-back`, `HF n-image`, `S shot-n-image:1`,
   `HF n-image-back`, `HF n-add`; then `HF f-parents` again (the parent read back after the N words) and `HF gate`.
4. `S shot-before:1` (the HUD before the install).
5. **I, install**: `ST install:2`, `ST state`, `D read-install`, `S shot-install:1`, `ST colour-shadow`, `D read-colour`,
   `S shot-colour:1`.
6. **B, the three bodies in turn** (three times): `D swap:4`, `D state`, `ST state`, `D read-b<k>`, `S shot-b<k>:1`
   for k = 1, 2, 3 (predicted: beta, omega, alpha in control).
7. **S, the selection mark**: `D select:4`, `D state`, `ST state`, `D read-select`, `S shot-select:1`, `ST mark-off`,
   `D read-mark-off`, `S shot-mark-off:1`, `ST mark-on`, `D put-away:2`, `D state`.
8. **Z, removal**: `ST remove:2`, `ST state`, `D tree`, `S shot-after:1`; then `S state` and `threebody`.

70 stages (67 script stages; 11 pictures); the runner's own waits 40 s.

### The rule of part I (the skip)

`HF gate` writes `global.threeBodyHudGate` from the N words' outcomes. It is open only when `n-owner` (the wrapper the
local player's), `n-desired` (a width), `n-make` (an instance of the class made and owned), `n-opacity` (written and
put back), and `n-add` (the parent one of HorizontalBox, Overlay, CanvasPanel; the add, every slot setter, the body
taken by `SetWidgetAvatarState` in the parent, the removal, the children as before, nothing left) went as the step
needs. When it is closed, `ST install` answers `installed: false, gated: true` with the reasons and makes nothing; the
stages of I, B, S and Z still run and read (the driver's swaps and the puck still happen), their trials are "not
measured (the gate closed: ...)", and the session is still complete as a facts session. A colour word is refused for a
carrier the gate does not list (written and put back alone in N).

## Every key or action the session itself presses or sends (for the film's captions)

- Every press is the engine's test input (`UMTInputBlueprintFunctionLibrary`, an action pressed then released after
  60 to 150 ms), never a key of the keyboard, and never while one of twelve keys reads down (the driver refuses the
  press and records it). No mouse movement, no view write.
- `UseDualitySwap` (the swap key) three times, in part B (`D swap`, stages 39, 44, 49 of the plan's numbering).
- `DualityEquipment` (the puck key) twice, in part S (`D select`, stage 54): the puck taken out, then the other waiting
  body chosen with the puck in hand (the key step version 3's choice; with mode cancel it replays the pull-out).
- `AbilityCancel` (the cancel) once, in part S (`D put-away`, stage 63), only if the puck is in hand.
- No `Fire`: no puck is thrown. No menu is opened or closed. No key binding, setting or saved file is touched.
- The runner's start-up presses the welcome screen's play button through its own handler (as in every session).
- Written to the HUD: one entry made, added, given bodies and removed (by the step, and three trial instances in N:
  one in memory only in `n-make` and `n-set`, one in the parent for one call in `n-add`); render opacity 0.2 on HUD
  widgets (in `n-opacity` for one call; by the mark in parts I to S); the portraits' shadow colour and image colour (in
  `n-shadow`/`n-image` until their `-back` word; `colour-shadow` from stage 36 to the removal).
- Eleven pictures by `mod/probe/screen-shot.js`.

## What each part would and would not establish

- **F**: the wrapper's place (its parent's class, the slot's class and numbers, the parent chain), its tree to depth 4,
  which body each of its widgets shows and which page is shown, the store's order against `ps.AvatarStates`. It does
  not show what is drawn on screen; the pictures do, for a person.
- **N**: whether the engine accepts each form the step uses, alone, before the step runs: `GetOwningPlayer`,
  `GetDesiredSize`, `LibSystem.GetOuterObject`, `GetAvatarStatePortraitFromIndex`, `IsBoundToObject` on the portrait
  event, `new <body class>(parent)` with `SetOwningPlayer` (never added), `SetWidgetAvatarState` on that in-memory
  instance (a reading: its portrait may not be bound before an add; INFERRED from the engine's widget life, not read),
  `GetRenderOpacity`/`RenderOpacity` and `SetRenderOpacity`, `Portrait.SetShadowColor`, `PortraitImage.SetColorAndOpacity`,
  the parent's add form with its slot setters and `SetWidgetAvatarState` on an added instance, `RemoveChild` and the
  portrait's own `unbindEvents`. The two carrier pictures show whether a colour is visible at all; nothing else.
- **I**: that the step attaches by its own rule (or refuses and says why), that the entry shows the waiting body the
  game's page does not, in the wrapper's parent, with the wrapper's numbers; where both are on screen (geometry).
- **B**: in each body, which two bodies the HUD's two entries show and in which order on screen; that the body in
  control is never one of them; that the swap goes alpha, beta, omega, alpha (or what it does instead).
- **S**: that the mark follows the selection made with the puck in hand; that `mark-off` puts the opacities back.
- **Z**: that the removal leaves nothing: the entry out of the parent, the parent's children as at `f-parents`, the
  game's opacities and colours back, no portrait binding left, the wrapper's slot as read at the attach.
- It would NOT establish: how the entry looks (size, spacing, overlap, readability, the colours' and the dimming's
  look): **judged by nobody but the owner**, from the pictures and the film; that the entry behaves in a match, after
  a death (the stored viewed body goes undefined when the body dies, 183175-183180), after a HUD rebuild in the game,
  or with damage sounds (the bottom bar plays a damage sound for a waiting body, 89797-89817: an entry showing the
  body the game's hidden widget also shows may play it twice; the range keeps health unlimited, so nothing is
  measured); that the step loads from the launcher (that is the launcher patch, untested in the game).

## Pass terms (judged by the letter by `tools/read-hud1.py`)

Each reading is one line; a line marked `!!` carries its group's letter: E the setup and the route (the stage 2 reader's
outcome through the stage 6 reader, 44 setup steps, step 39 the key step with its check text, the HUD step not among
the setup's steps), S the stage list and every reply at its number (no error field, every reply under 7,000 bytes),
F the facts (every F word replied, not refused), P the tree's pages (one reading, every page, nothing cut), N the new
forms (every N word replied; nothing left behind by any; a refused form is a reading, not a mark), I the pictures (the
eleven labels asked in order, at least eleven files), G the guards (the series file's lines, no alarm, settings, the
pictures folder, the puck textures list).

R is "complete" only when no line of E, S, F, P, N, I or G is marked. The trials (each "as predicted", "differently
(...)", "failed (...)" or "not measured (...)"):

- **T1 install**: installed and attached; the parent's class one of the three; the entry shows omega (alpha in control,
  the game's page beta); the entry in the wrapper's parent; no step error.
- **T2 colour**: `colour-shadow` accepted; each entry's shadow colour its body's hue (within 0.01).
- **T3, T4, T5 (b1, b2, b3)**: after each swap the body in control is beta, omega, alpha in turn; the two entries
  show the two waiting bodies, the body in control neither; on screen (the geometry's x) the earlier body left of the
  later; the selected body's entry at its own opacity and the other at 0.2.
- **T6 select**: the puck in hand; the selection changed by the second press; the mark moved with it.
- **T7 mark-off**: every opacity back to its value before the step.
- **T8 remove**: removed with nothing left behind; the driver's tree: the parent's children as at `f-parents`, no
  instance of the body class in the parent but the game's, the game's two opacities as before.

ANSWER: "pass" only when R is complete and the eight trials went as predicted; otherwise "not a pass" with the first
reason. A pass says the step does what it says in the range; the look is the owner's to judge.

## After the session

Nothing is kept automatically. After a pass and the owner's word on the look, `launcher.patch` would add the step to
the three-body start's list (45 steps). Its default carrier is `none`: a carrier stays a word until the owner chooses
one from the pictures.
