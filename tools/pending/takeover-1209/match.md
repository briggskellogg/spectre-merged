# Match question: why the simulation does not run in a match map when it runs in the practice range

Reader's note, December 9, 2026. Read only: nothing was launched, built or changed; no file but this one was written.
Marks: READ (seen in code, image or record, with place), MEASURED (a number or row in a log file), INFERRED (my conclusion,
with what it rests on). "image+0x..." is an offset from the client's image base, read with tools/image-dis.py.
"Branch" is codex/control-foundation (tip dcc7f0f), read with git show; "live" is the folder as it stands.

## Short answer

1. The match attempts never ran the range setup. A match session goes from the main menu straight to the map and sends
   scripts only; the forty steps of tools/range-setup-manifest.ps1 are not run, and the bridge's range commands could not
   run anyway, because the bridge finds its world only by the name "ShootingRange_P". (READ, MEASURED)
2. Frame -1 on v68: the fixed-tick manager's tick returns before simulating while the byte manager+0x2e3 is 0. In the range
   the bridge command `recoverylocal` sets that byte. Build v68 has no command that sets it for a match world, and the two
   script calls tried on December 5 (Activate, ReceiveInitGameplayReady) do not set it. (READ; INFERRED that this is the
   whole cause of -1, strongly supported by v70-v79 where setting the byte alone made the frames run.)
3. Frames advancing without movement or fire on v79: v79's `matchready` sets the same byte but deliberately installs
   nothing else. The game's own tick skips its input-collection phase (phase 2) and its presentation phase (phase 6)
   whenever the manager has authority (manager+0xb80 = 1), which it has in every standalone world. In the range the
   bridge runs the tick through a verified copy in which exactly those two skips are removed. No match build ever
   installed that copy. So the simulation steps, the bots act, the keys reach the controller, and nobody gathers the
   player's input into the simulation. (READ for every link; INFERRED that it is the cause; not yet measured in a match.)
4. The match attempts also left out, on purpose, the range's role step (controller and both bodies set to Role 2) and the
   group clock step; these explain the wrong first-person picture, and the role step may also matter for input. Which
   of the two matters for input is what the proposed reading tells apart.

## Part A. How the practice range gets a running simulation and working input

Order as in tools/range-setup-manifest.ps1 (READ lines 21-48; later builds insert more script steps, lines 56-149). The
launcher sends the list to the bridge, which runs it in one in-game pass. MEASURED: logs/hands-off-combat1205inputcontrol.txt
line 11: "Original two-body practice range loaded (NativeLocal, v68): 40 setup steps ran in-game in 485 ms".

### A1. How the bridge finds its objects (READ tools/LocalRangeBridge.cpp, live = a92bc9c)

- World: the object named exactly "ShootingRange_P" whose class is named World (line 321).
- Manager: an object named FixedTickManagerComponent_* whose class is FixedTickManagerComponent (line 317).
- Controller: GameplayStatics.GetPlayerController(world, 0) (lines 574-577); its fixed-tick input component is at
  controller+0x888, and that component's manager pointer at input+0x230 must equal the manager (line 586).

### A2. Native step `recoverylocal` (manifest line 23; bridge lines 569-609)

Guards (READ 584-591): on the game's window thread; world and manager found; input+0x230 == manager; manager+0xb80 != 0
(the manager has authority); manager+0x1c4 == 62.5 (rate); manager+0xb94 == 0 (not inside a tick); the manager's table
slot 109 is the original tick, image+0x2270890. Then:

a. `installNativeLocal(manager)` (READ 238-254):
   - makes a verified copy of the game's tick routine (LocalTickSpec: image+0x2270890, 0x2467 bytes, hash checked;
     tools/NativeCopyMetadata.h line 438) and of the state machines' interpolation routine (LocalInterpolateSpec:
     image+0x3394fb0, 0x1ba bytes; line 462). Copies live in the bridge's own memory; the image is not written.
   - In each copy the listed "gates" are six-byte conditional jumps replaced by no-operations (READ tools/LocalNativeCopy.h
     lines 91-98). For the tick these are offsets 0x176e and 0x1eb4 (NativeCopyMetadata.h line 437), that is:
       * image+0x2271ff7/0x2271ffe: `cmp byte [manager+0xb80],0 ; jne 0x22720d5`. The jump skips the block that begins
         `mov byte [manager+0x200],2` (phase 2): for every group in the manager's list (manager+0xaf8) whose flags
         (group+0x190) have bit 0, it calls the group's input object (group+0x130, interface at +0xb8, slot +0x20) with
         the step length, the frame and the remainder, then image+0x2277270 on the group (READ image 0x2272004-0x22720cf).
         This is the collection of the local player's input. The original skips it when the manager has authority.
       * image+0x227273d/0x2272744: `cmp byte [manager+0xb80],0 ; jne 0x2272c5a`. The jump skips the block that begins
         `mov byte [manager+0x200],6` and calls image+0x2281600 (phase 6, presentation between two steps).
     For the interpolation routine the gate is offset 0x7e: image+0x3395027 `cmp byte [object+0x31],0 ; jne` (the
     state holder has authority: skip the drawing blend).
   - The manager object's table pointer is replaced by a heap copy of its table whose tick slot points to the bridge's
     pass-through to the tick copy (lines 245-250). Applied to: this one manager object.
   - Every live object whose interface table at object+0x108 is the state-machine table image+0x76a47b8 and whose byte
     object+0x31 is set gets a heap copy of that table with the interpolation copy in slot 8 (lines 187-194); repeated
     for new objects every 750 ms (lines 204-229). Applied to: state machines with authority, found by walking the
     object array. MEASURED: logs/range-bridge.log "Local original-function copies installed states=92".
b. `manager+0x2e3 = 1` and a call of image+0x5cff5d0(manager+0x38, true) (READ 599-600): the readiness byte and the
   component's tick switched on.

Why the byte matters (READ image): the tick tests it at image+0x2271035 `cmp byte [manager+0x2e3],0 ; je 0x2272c94` (leave)
and then `cmp byte [manager+0x2e0],0 ; je 0x2272c94`. The frame counter manager+0x1e0 is only written after these tests
(the three writes in the routine are at image+0x227117b, 0x2272154 `inc edx ; mov [manager+0x1e0],edx` and 0x22726d8). In the address range image+0x2240000-0x22c0000 I found one write
of 1 to +0x2e3: image+0x226fd04, inside a routine that first compares a sample count (manager+0xb38) with a required
count (manager+0x2e4). INFERRED: that is the client's time synchronisation with the server finishing; with no server it
never finishes. The manager's reset routine image+0x2272f70 writes 0 to the byte when the manager has no authority.

Where authority comes from (READ image+0x226b7b0, the manager's start-up routine): `manager+0xb80 = (owner+0x114 == 3)`,
the owner (manager+0xa8) being the game state and +0x114 its role; 3 is the authority role. A standalone process owns
everything with role 3, so every standalone world has an authority manager.

### A3. Script step mod/configure-local-range.js (manifest line 24)

READ (one line of script): on the game mode, health tracking off and the round's combat timeout -1; then
`SetInputMode_GameOnly(pc)`, `SetFocusToGameViewport()`, `LocalRangePawn.EnableInput(pc)`, mouse cursor off.
Objects: LocalRangeController and LocalRangePawn, which the bridge hands to the script (bridge line 647).

### A4. Script step mod/configure-native-local.js (manifest line 26)

READ lines 6-28: refuses unless net mode 0 and the controller's name contains "ShootingRangeController"; requires exactly
two avatar pawns; tutorial off; `pc.Role=2`; for both pawns: requires `HasFixedTickAuthority()`, sets `p.Role=2`, and
sets the movement state's switch (state +0x108, encoded name) to true; adds one "client ignores server view target"
reason and sets the view target to the pawn; result must contain "firstPerson". SPECTRE-MERGED.md line 140 calls this the
"player presentation configuration ... Role=2 while original state holders retain fixed-tick authority".
Note: FIRST-PRINCIPLES.md line 1522 records that the +0x108 line is a stand-in of our own that was to be taken out
(tools/pending/v65-fixed-tick-movement-setup.patch); the live file still has it (READ line 22).

### A5. Script step mod/restore-local-input-preferences.js (manifest line 27)

READ: requires level ShootingRange_P; stands in for the empty client stub ServerSetInputPreferences by storing the value in
`pc.InputPreferences`; then calls the game's own `pc.UpdateControllerFromUserSettings()` (saved input settings, key
bindings, input scheme).

### A6. mod/prepare-local-identity-cache.js and native `overlapidentity` (manifest lines 29, 33)

READ: one UDemoNetDriver object made as the engine's identity cache owner, never attached; `overlapidentity` requires
`nativeLocalManager==f.manager` (bridge line 611). Serves the overlap sort (hits and overlaps), not movement.

### A7. Native `localpresentation` (manifest line 34; bridge lines 722-748)

READ: requires nativeLocalManager == manager, authority, not in a tick. For every group in the manager's list
(manager+0xaf8, count +0xb00): `group+0xb8 = 1`, `group+0xb9 = 0` ("Local fixed-tick presentation, distinct from
extrapolating a remote actor whose replicated clock never advances"). The same two writes are repeated for all groups by
the housekeeping pass recycleLocalHistory (lines 379-409). MEASURED: logs/range-bridge.log "Local presentation groups=26".
Also starts configureAimPresentation (the local bodies' step-start routine).

### A8. Native `restoreweapons` (manifest line 35; bridge lines 750 onward)

READ: requires nativeLocalManager == manager; registers the fire, aim and reload abilities on the weapons of the
player's bodies (history: SPECTRE-MERGED.md line 114, v24: "the native ability list was empty").

### A9. Frame pacing

READ bridge lines 461-481: the manager's own frame limiter (manager+0x148) is switched on by the start-up routine when the
owner is the authority (a server pacing itself); the bridge clears it for the range's manager ("client pacing").

### A9b. The project's own summary of what the range path consists of

READ FIRST-PRINCIPLES.md line 1522 (the entry on the +0x108 stand-in): "What stays ours on this path, as before: role 2
on the controller and the two bodies, the bridge's copy of the manager's tick with the two authority jumps removed (so
that input collection and presentation run), the group bytes that select the local clock, and the limiter switched off
with the 240 cap." Line 1518 of the same entry: the role step has native consequences ("The same step sets the bodies'
role to 2, after which the game's own copy of the console variable no longer runs"). These are the four pieces Part B
looks for in the match attempts. The frame pacing routine works only on nativeLocalManager (READ bridge 473-476), so it
is range only as well.

### A10. What the result is in the range

MEASURED on v68, run combat1205inputcontrol: forward input reaches about 503 cm/s (values 503.1 to 503.5 in
logs/feel-combat1205inputcontrol-move-forward.json); the other agent's record gives the pistol 12 to 9.

## Part B. What the match attempts apply

### B1. Is the range setup run when a match map is opened? No.

- READ tools/run-hands-off-session.ps1 lines 91-99 and 1399-1400 (live): "-MatchExperiment ... a session that never asks
  for Practice and sends no bridge range command"; "Only scripts are sent; no bridge command"; "the bridge cannot travel
  back from a match map: it finds its world only by the range's name".
- MEASURED logs/hands-off-combat1205input.txt: "session combat1205input starting: build v68, stages ;" then 'facts',
  'travel-level-long-Canal_P', 'state', 'watch', 'collect'. No setup line.
- READ: the scripts of A3, A4, A5, A6 each refuse outside the range (controller name or level name tests quoted above).
- READ: `recoverylocal` needs f.world, which in v68 is only ever "ShootingRange_P" (bridge line 321). In a match it would
  answer "Original range world or manager missing".

### B2. v68 in a match (runs combat1205*)

- READ runtime/native/build-v68-source.json: built from a25277c with flags WEAPON_FX, WEAPON_FIRE, AUTHORITY_SNAPSHOT,
  PRESENTATION_BUILD=68. No match flag. `git show a25277c:tools/LocalRangeBridge.cpp` does not include LocalMatchReady.h.
  So v68 has no way to set manager+0x2e3 for a match world.
- MEASURED: every watch row has fixed-frame -1: combat1205roster 73 of 73, combat1205input 73 of 73 (3 rows phase 0, 40
  rows phase 3, 30 rows phase 4), combat1205clock 83 of 83, combat1205readiness 84 of 84, combat1205baseline 17 of 17,
  combat1205localserver 15 of 15 (logs/feel-<tag>-script-*-match-load-collect-*.json).
- MEASURED logs/match-human-input-report-combat1205input.json (also ...clock.json, ...readiness.json): 22 samples, phase 4,
  frame -1, pawnFrame -1, fire key down in 1 sample, forward key down in 5, rawInput and movementInput zero in all,
  clip 12 in all, one position.
- MEASURED logs/match-clock-activation-combat1205clock.json: the manager belongs to the game state, has its connection
  object; "active" false to true after one Activate call; stateFrame, worldFrame, pawnFrame -1 before and after.
  INFERRED: "active" (the engine component's flag) is not the byte manager+0x2e3; the tick was already enabled
  ("tickEnabled": true) and still left at the readiness test.

### B3. v70 to v79 in a match

- READ branch tools/LocalMatchReady.h (v70 on, flag SPECTRE_MATCH_WORLD_CANDIDATE): command `matchready-disposable`.
  Preflight refuses if any range setup is active ("other-local-setup-active": nativeLocalManager, hookedManager,
  localPresentationManager, localWeaponPlayerState), requires world name in {Greenbelt_P, Junction_P, Metro_P, Commons_P,
  Canal_P} (MatchReadyIdentity.h), input+0x230 == manager, authority == 1, ready == 0, rate 62.5, original tick in slot
  109, and a script proof that the frame is -1. Apply: `manager+0x2e3 = 1` and image+0x5cff5d0(manager+0x38,true), and it
  checks that slot 109 is STILL the original tick. Its own header: "installs no function/table replacements ... changes
  no roles".
- READ branch diff of tools/LocalRangeBridge.cpp: the only change to the world search is that match commands may also
  take one of the five match map names; `recoverylocal`, `localpresentation`, `restoreweapons` are unchanged and still
  range only. Added commands: matchready, matchweapons (v71), matchoverlap (v73), matchhits (v75), matchdamage and
  matchtimermode (v79). None installs the tick copy, the interpolation tables or the group clock.
- MEASURED: logs/match-clock-codexmatch1204v.json: readyProof true, ok true, reason "native-clock-armed-observe-then-close".
  Because the preflight passed, at that moment authority was 1 and the readiness byte 0 (READ of the preflight's
  refusals). The other agent's note (branch tools/pending/match-clock-v70-live.md) quotes the bridge line "authority 1,
  in-tick 0, ready 0, rate 62.5 and frame -1"; I did not find that line in the live logs.
- MEASURED run codexmatch1204v (v79; runtime/match-tests/codexmatch1204v/plan.json: clock, early selection, weapons,
  overlap, hits, timer mode, view and input all on, damage off): 219 watch rows, 4 at -1, highest fixed frame 13387.
  logs/match-human-input-report-codexmatch1204v.json: 22 samples, frames 2796 to 2929 (133 frames in about 2.1 s, the
  62.5 Hz rate), fire key down in 1 sample, forward in 5, fireHeldByPawn 0, rawInput and movementInput zero, clip 12,
  one position. Runs t and u the same (frames 7499-7632 and 3421-3554).
- What made the frames advance on v79: nothing new in v79. It is the v70 `matchready` write of manager+0x2e3 plus the
  tick-enable call (READ; MEASURED already in the v70 note's table: frame 48 three seconds after arming). v79 itself adds
  (READ commit 4f3c022 subject and headers) an "owned engine context" for the damage hand-off and a weapon timer mode.
- Roles: READ branch mod/candidate/local-match-view-owned-reason.js, local-match-input-preferences.js,
  mod/probe/local-match-input-readiness.js: all REQUIRE `pc.GetLocalRole() === 3` and bodies at role 3 and write no role.
  The view script adds the view-target reason and removes it again before returning. The +0x108 switch is only read.
- EnableInput: one call in run v only (branch tools/pending/match-v79-input-evidence-20261204.md), no change measured.
  SetInputMode_GameOnly and SetFocusToGameViewport: not called (same note: "no ... UI input-mode calls").
- Input preferences: the v79 "ConfigureInput" step stands in for ServerSetInputPreferences once (READ header of
  local-match-input-preferences.js). `UpdateControllerFromUserSettings` is not called by it; the other agent's audit says
  the settings initialiser already runs for local controllers in a match (not checked by me).

## Part C. The answer

### C1. Table

| Piece | What it does in practice | v68 match | v79 match | Evidence |
|---|---|---|---|---|
| Range setup list (40 steps) | everything below | not run | not run | READ runner 91-99, 1400; MEASURED transcripts |
| Readiness byte manager+0x2e3 = 1, tick enabled | tick passes its first test; frames count | no (no command exists in v68) | yes (`matchready`) | READ image+0x2271035; bridge 599-600; LocalMatchReady.h; MEASURED -1 vs 2796-2929 |
| Tick copy, gate 1 (phase 2, input collection with authority) | the player's input is gathered each step | no | no | READ image+0x2271ffe; NativeCopyMetadata.h 437; LocalMatchReady.h header and slot check |
| Tick copy, gate 2 (phase 6, presentation with authority) | bodies drawn between steps | no | no | READ image+0x2272744 |
| Interpolation copy on state machines with authority | state machines drawn between steps | no | no | READ bridge 187-194; image+0x3395027 |
| Group clock group+0xb8 = 1, +0xb9 = 0 (`localpresentation`) | local presentation instead of waiting for a replicated clock | no | no | READ bridge 722-748, 389-390 |
| Role 2 on controller and the player's bodies | first-person presentation; the client's side of the pawn | no | no (role 3 required by its scripts) | READ configure-native-local.js 17-20; branch scripts |
| View-target reason + SetViewTarget | camera stays on the body | no | added and removed again | READ local-match-view-owned-reason.js 1-5 |
| Game-only input mode, viewport focus, EnableInput | keyboard and mouse go to the game | no | EnableInput once in run v only | READ configure-local-range.js; branch input note |
| Input preferences stand-in + UpdateControllerFromUserSettings | recoil settings, bindings, scheme | no | stand-in yes; initialiser not called | READ both scripts |
| Weapon abilities registered (`restoreweapons`) | fire, aim, reload exist on the weapons | no | yes, own command `matchweapons` | READ bridge diff; plan.json registerWeapons true |
| Identity cache + `overlapidentity` | overlap and hit sorting | no | yes, own commands | READ prepare-local-match-identity.js; plan.json |
| Frame limiter set to client pacing | no 62 fps hold | no | no | READ bridge 461-481 (range manager only) |
| +0x108 movement switch | (our own stand-in, due to be removed) | no | read only | READ; FIRST-PRINCIPLES.md 1522 |

### C2. The missing pieces

(i) Frame -1 on v68. Missing piece: the readiness byte manager+0x2e3.
- READ: the tick leaves at image+0x227103c while the byte is 0; the frame counter is advanced only after that test.
- READ: v68 contains no code that writes the byte for a world other than ShootingRange_P.
- MEASURED: with nothing else changed but that byte and the tick-enable call (v70 to v79), the frames run.
- INFERRED: this alone explains -1. It would be refuted by a reading of manager+0x2e3 = 1 in a v68 match with the frame
  still at -1 (then +0x2e0, the second byte tested, or a tick that is not called at all, would be next).
- Not a fault of the match map: the range's manager starts in the same state (the `recoverylocal` guard demands authority
  and then writes the byte; the older `offline` command's comment, bridge 620-622, says the same of the range).

(ii) Frames advancing without movement or fire on v79. Most likely missing piece: the tick copy's first gate, the input
collection phase.
- READ: the game's tick skips phase 2 when manager+0xb80 is set (image+0x2271ffe). READ: `matchready` demands authority 1
  and leaves the original tick in place. So in every v70-v79 match, phase 2 never ran. This part is certain.
- READ: the bridge's own early comment, lines 411-412: "The shipping client omits this input-collection phase for
  authoritative worlds."
- MEASURED: what the record shows fits: keys down at the controller, pawn raw input zero, fire not held at the pawn,
  no movement, no shot. In other v79 runs of the same kind the other agent records bots colliding, doing damage and
  reloading (runs o, p, r in tools/pending/match-current-status-20261204.md; not re-counted by me): the simulation steps
  for bodies whose input does not come from the keyboard.
- INFERRED: the player's input is never put into the simulation; that is why the pawn stands still. Refuted if a
  reading in a v79-style match shows the controller's input component being filled each frame (its frame number at
  input+0xfc following manager+0x1e0) although the original tick is installed; then the gap lies after collection.
- Second candidate, not excluded: Role 3 on the controller and the bodies. In the range they are set to 2 before any
  input is tested, and no range run exists with the tick copy but role 3, so the range cannot say whether the role
  matters for input. It is the likely cause of the separate fault "first-person mesh hidden, third-person visible"
  (MEASURED in the input reports: firstPerson false, firstMeshVisible false, thirdMeshVisible true), together with
  phase 6, the interpolation tables and the group clock, all absent. INFERRED from SPECTRE-MERGED.md line 140.
- Third, small: game-only input mode and viewport focus were never set in a match. The measured key-down state at the
  controller makes this unlikely as the cause for test input; for a person at the keyboard it is untested.

### C3. The smallest next step: one reading, no writes

It needs one authorised match run of the existing v79 kind (frames advancing, the bounded test input as in run v) and
one authorised practice run on the same build as the control. The readings themselves change nothing and need no new
bridge build. The live folder already has a reader for exactly these fields: tools/read-client-image.py (in the
repository since the v50 baseline) opens the recorded test client with query and read rights only (READ line 20,
access 0x410) and reads controller+0x888 (input component), +0x898 (coordinator), input+0x230 (manager), +0x240 (group),
+0x248 (pool) (READ lines 131-137). It takes the controller's address from runtime/range-player.json, which the bridge
writes for the range; for a match the address has to come the way the branch's outside readers get theirs (a script
names the objects, the reader finds them by name in the ordinary object array; tools/read-match-fire-state.py:
"VM_READ-only ... No game calls or writes"). The reader must stay with ordinary objects found by name: the branch also
holds tools/read-match-world-decoder.py from the stopped work on the protected world pointer, which is not to be used
or continued. MEASURED reference from the range
(logs/baseline-simulation.txt): localInput 1, frame 8128, inputFrame 8128, bufferEnabled 1; the controller's group has
flags 0x1e7f and the input pointer.

Read three times in the combat phase (before the keys, while forward is down, after release), in both runs:

1. Manager (= input+0x230): +0xb80, +0x2e3, +0x2e0, +0x1e0 (frame), and whether table slot 109 is image+0x2270890.
2. Controller's input component (controller+0x888): +0xf8 (local input flag), +0xfc (the frame it last collected for),
   +0x1a8 (buffering), and its pool at +0x248: +0x20, +0x30, +0x40.
3. Every group in the manager's list (manager+0xaf8, count +0xb00): +0x190 (flags), +0x130 (input object), +0xb8, +0xb9,
   and the owner's name. Mark the groups whose +0x130 is the controller's input component, and which bots' groups (if
   any) carry bit 0 and an input object.
4. From script, as before: controller and pawn role, IsFirstPerson, the pawn's raw and movement input, clip, position.

What each outcome means:
- Match: input+0xfc stands still (or -1) while manager+0x1e0 runs; practice: the two are equal. Then phase 2 is not
  running in the match and the first explanation holds.
- Match: input+0xfc follows the frame and the pool shows actions, pawn still inert. Then collection is not the gap; the
  role step (A4) is next, and the reading of roles in step 4 is the lead.
- Match: input+0xf8 is 0 where practice has 1, or no group points to the controller's input component with bit 0 set.
  Then the match's controller was never registered as the local input source and the copy alone would not help; the
  missing registration has to be found first (not established who sets +0xf8).
- Reading 3 also answers a question the recovery depends on: in a six-player match, which groups would phase 2 touch.
  If bots' groups carry bit 0 with an input object, running phase 2 for them must be understood before it is switched on.

The recovery, only if the reading supports the first outcome: do in the match what the range already does, with the
same verified pieces and nothing new: let `recoverylocal` (installNativeLocal: the tick copy with its two authority
skips removed, the interpolation tables) and `localpresentation` (group clock) accept the match's world and manager, then
the role and view step of configure-native-local.js for the player's controller and two bodies, the input-mode step and
the weapons step. This needs a new bridge build: the world is looked up by a name compiled into the bridge, v68 knows
only the range's name, and `matchready` and the NativeLocal pieces refuse each other by design (LocalMatchReady.h
"other-local-setup-active"). The scripts need their range-only guards widened in the same change (controller name,
level name). No values are invented by this: every write is one the range setup already makes. Whether the readiness
byte itself counts as recovered rather than a stand-in is the same question as in the range: the original set it when
time synchronisation with the server completed (image+0x226fd04), and there is no server.

Things to settle before such a build: the bodies of five bots (phase 6 and the group clock would apply to all twelve
bodies, the role step only to the player's two); the frame limiter; and that `matchready`'s one-shot, close-the-process
discipline would be replaced by the range's install-and-remove life cycle (removeNativeLocal, bridge 160-167).

### C4. What the original game did, and which role our process plays

In the real game the dedicated server was the authority and each client predicted its own pawn. Our process is one
standalone world (net mode 0) in which everything has role 3.

| Piece | Server (authority) | Client (own pawn) | Standalone here | Where it is decided |
|---|---|---|---|---|
| Manager authority flag | 1 | 0 | 1 | READ image+0x226b7cd: owner role == 3 |
| Readiness byte +0x2e3 | not established (server program not available) | set when time sync completes | never set by the game; set by the bridge | READ image+0x226fd04, 0x2272fac, test at 0x2271035 |
| Input collection, phase 2 | skipped (input arrives from clients) | runs | skipped by the game; the range's tick copy runs it: our process plays the client here | READ image+0x2271ffe |
| Simulation steps, phases 3-5 and the frame count | runs | runs (prediction) | runs as authority | READ image 0x2272152, 0x22721d5, 0x22722cd, 0x2272428 |
| Re-simulation after a server correction | skipped | runs | skipped (correct: nothing to correct) | READ image+0x22712a4 `jne 0x2271948`; frozen-sight.md section 10.2 |
| Presentation, phase 6, and state-machine blend | skipped | runs | skipped by the game; run through the copies in the range: client role | READ image+0x2272744, 0x3395027 |
| Frame limiter | on | off | on by the game; cleared by the bridge in the range | READ bridge 461-481 (routine image+0x226b7b0) |
| Script: server and client branches | IS_SERVER | IS_CLIENT | both true | READ shipping-bundle.js 7981-7982 (net mode 0 gives both) |
| Script: authority tests | true | false | true | READ bundle: 85 uses of HasAuthority(), 7 of GetLocalRole() (=== 3) |
| Server-call stubs (for example ServerSetInputPreferences) | has the body | empty stub that sends | empty stub, nothing arrives: stand-ins | READ restore-local-input-preferences.js; branch script header (bundle 79456) |
| Pawn and controller role | 3 | 2 for the own pawn | 3 by the engine; the range writes 2 on controller and both bodies | READ configure-native-local.js 17-20 |

So the standalone process is the authority for the simulation and must also be the local predictor's front and back
ends (gather input, draw the result). The client program decides both ends by the single byte manager+0xb80, and with
authority it leaves both out. The range's setup puts both back; the match attempts put back neither.

## What I could not establish

- That phase 2 is the only thing missing for input in a match. It is READ that it never runs there; that running it
  suffices is not measured anywhere.
- Whether Role 2 is needed for input (as distinct from first-person presentation). No run separates the two.
- How the dedicated server's program set the readiness byte, and what sets manager+0x2e0. I searched only two instruction
  forms in image+0x2240000-0x22c0000. +0x2e0 must have been 1 in the v70-v79 matches, since the frames ran (INFERRED).
- What the per-group input call does for a bot's group, and whether bots' groups carry bit 0 of group+0x190.
- The bridge's own log line of the match preflight (authority, ready, rate, frame): not found in the live logs; taken from
  the other agent's note and from the preflight's logic.
- The build line of the transcripts of combat1205baseline and combat1205localserver (my search pattern found none).
- Whether the pistol count 12 to 9 in the practice control is in the logs (I checked only the speed).
- Whether the settings initialiser really runs by itself in a match, as the other agent's audit says.

## Problems seen on the way

- mod/configure-native-local.js line 22 still writes the +0x108 movement switch, which FIRST-PRINCIPLES.md line 1522
  records as a stand-in to be removed (patch pending). A match port of this script must not carry it over unexamined.
- The other agent's match record (tools/pending/match-current-status-20261204.md) ends at "Input delivery needs its own
  verification once the clock advances" and looks for the cause in scripts, menus and bindings. It does not mention that
  its clock command leaves the original tick, with its authority skips, in place, although its own header says so.
- The Activate and ReceiveInitGameplayReady calls of December 5 (runs combat1205clock, combat1205readiness) were writes to
  a live match's manager made without a reading of the image first; they could not have set the byte the tick tests.
- `matchready` and the range pieces exclude each other in code. Any match recovery has to choose one life cycle.

## Second reading

Second reader, December 9, 2026. Read only: nothing launched, built or changed; this section is the only write.
Same marks as above. About 40 tool calls; what I did not re-open is listed at the end.

### Verdict

PARTLY confirmed. The account of the range path and the claim that no match attempt applies it are correct where I
checked them. The v68 explanation (readiness byte) is well supported and now also has a measured bridge line the first
reader did not find. The v79 explanation (phase-2 input collection skipped) rests on a correct reading of the image, but
two of its supporting measurements are misstated, and at least two other explanations fit the v79 records as well. The
proposed reading is read-only in itself but needs a launched run, its first outcome is already determined by the image,
and it leaves out the readings that would separate the competing explanations.

### (a) Part A, checked at the cited places

- READ tools/LocalRangeBridge.cpp 317 and 321: manager found by name prefix and class FixedTickManagerComponent; world only
  by the exact name "ShootingRange_P" with class World. Confirmed.
- READ bridge 569-609: `recoverylocal` guards exactly as stated (window thread, world+manager, input+0x230 == manager,
  no hookedManager, +0xb80 != 0, rate 62.5, +0xb94 == 0, slot 109 == image+0x2270890), then installNativeLocal, then
  `manager+0x2e3 = 1` and image+0x5cff5d0(manager+0x38, true) (lines 599-600). Confirmed. Controller found through
  GameplayStatics.GetPlayerController(world,0) and +0x888 (lines 574-577). Confirmed.
- READ bridge 238-254 installNativeLocal; tools/NativeCopyMetadata.h 437-438 (gates 0x176e, 0x1eb4; tick copy 0x2467
  bytes) and 461-462 (interpolation gate 0x7e); tools/LocalNativeCopy.h 91-96 (each gate must be 0f 85 and is replaced
  by six no-ops). Confirmed. 0x2270890+0x176e = 0x2271ffe and +0x1eb4 = 0x2272744.
- READ image: 0x2271035 `cmp byte [rbx+0x2e3],0 ; je 0x2272c94`, 0x2271042 the same for +0x2e0. 0x2271ff7
  `cmp byte [rbx+0xb80],0 ; jne 0x22720d5`, then 0x2272004 `mov byte [rbx+0x200],2`, loop over groups, test
  group+0x190 bit 0, call (group+0x130)+0xb8 slot +0x20 when non-null, then image+0x2277270 on the group.
  0x227273d/0x2272744 the second authority skip. 0x226b7cd `cmp byte [owner+0x114],3` -> +0xb80. 0x226fd04
  `mov byte [rbx+0x2e3],1` in a routine estimated to start at 0x226fa20. All confirmed. (The reset routine write at
  0x2272fac I could not disassemble cleanly; not confirmed.)
- READ bridge 722-748 (`localpresentation`, group +0xb8 = 1, +0xb9 = 0) and 379-390 (repeated by recycleLocalHistory);
  461-481 frame pacing on nativeLocalManager only. Confirmed.
- READ mod/configure-native-local.js 6-28 (net mode 0, "ShootingRangeController", two avatars, pc.Role=2, per pawn
  HasFixedTickAuthority, p.Role=2, the +0x108 switch, view-target reason, SetViewTarget); mod/configure-local-range.js
  (game-only input mode, viewport focus, pawn EnableInput); mod/restore-local-input-preferences.js (level
  ShootingRange_P guard, stand-in for ServerSetInputPreferences). Confirmed.
- READ tools/range-setup-manifest.ps1 21-48: recoverylocal is line 23, configure-local-range 24, configure-native-local 26,
  input preferences 27, identity cache 29, overlapidentity 33, localpresentation 34, restoreweapons 35. Confirmed.
- MEASURED logs/hands-off-combat1205inputcontrol.txt line 11 ("40 setup steps ... 485 ms") and
  logs/feel-combat1205inputcontrol-move-forward.json (503.1-503.5; 180 values of 503.5). Confirmed. Note that this range
  control drives the same test-input axis "MoveForward" as the match runs, so the input route is comparable.
- Not re-checked: "states=92" and "groups=26" in logs/range-bridge.log; pistol 12 to 9.

### (b) Claims that a match lacks a piece

- READ tools/run-hands-off-session.ps1 91-99 and 1399-1400: match experiment sends scripts only, no bridge range
  command. MEASURED logs/hands-off-combat1205input.txt line 1 "build v68, stages ;" and line 9 the match-experiment line.
  Confirmed: the forty steps do not run in a match.
- READ branch tools/LocalMatchReady.h lines 2-4 ("installs no function/table replacements ... changes no roles"), 50
  (refuses while nativeLocalManager, hookedManager, localPresentationManager, localWeaponPlayerState or recovery gates are
  active), 62-69 (authority, in-tick, ready, rate, slot 109), 76-78 (writes +0x2e3 = 1, calls image+0x5cff5d0, checks slot
  109 is STILL the original tick). READ branch tools/MatchReadyIdentity.h line 6: Greenbelt_P, Junction_P, Metro_P,
  Commons_P, Canal_P. Confirmed: no match build installs the tick copy, the interpolation tables or the group clock.
- Correction to the first reader's "not found": MEASURED logs/range-bridge.log lines 147767-153290, eight lines
  "Match clock native authority=1 inTick=0 ready=0 rate=62.500000 frame=-1". So in the match the manager has authority
  and the readiness byte is 0 before matchready. This strengthens C2(i).
- READ branch scripts local-match-view-owned-reason.js, local-match-input-preferences.js and
  mod/probe/local-match-input-readiness.js: all require pc.GetLocalRole() === 3 and bodies at role 3; none writes a role.
  Confirmed.
- MEASURED collect rows (logs/feel-<tag>-script-*-match-load-collect-*.json, field "fixed-frame"): combat1205input 73 rows,
  73 at -1 (phases 0:3, 3:40, 4:30); combat1205clock 83 of 83 at -1; codexmatch1204v 219 rows, 4 at -1, highest 13387.
  Confirmed. Note: run v was on Greenbelt_P, not Canal (transcript and collect rows; the branch note says "Mill").
- MEASURED logs/match-human-input-report-*.json, 22 samples each: v68 runs frame -1; v79 run v frames 2796-2929, run r
  9742-9875. Fire key down in 1 sample, forward in 5, fireHeldByController and fireHeldByPawn false in all, rawInput
  [0,0,0] and movementInput [0,0] in all, clip 12, one position, velocity [0,0,0]. Confirmed.
- CORRECTION: the first reader says the input reports measure "firstPerson false" (C2(ii), as evidence for the role
  explanation). That holds only for the v68 runs. In v79 runs v and r, firstPerson is true in all 22 samples (and the
  branch note says the same for u); firstMeshVisible false and thirdMeshVisible true in all runs. So "first-person false"
  cannot be tied to role 3 alone: v68 and v79 both keep role 3 but differ in IsFirstPerson.
- CORRECTION / not confirmed: "the simulation steps for bodies whose input does not come from the keyboard" (bots act on
  v79). In run v the one bot-facts capture (logs/match-bot-facts-codexmatch1204v.txt, captured-ms 1796433194314, about
  24 s before the input samples) shows all 12 bodies with velocity [0,0,0] and every bot's move-status 0 with the brain
  running. Run v therefore does not show any body moving. The other agent's claims for runs o, p, r were not re-counted by
  either reader. MEASURED.
- Not measured on v79 by anyone: the pawn's own fixed-tick frame. The v68 activation record has pawnFrame -1
  (logs/match-clock-activation-combat1205clock.json); no v79 file (r, t, u, v) has a pawn-frame field. The input report's
  "frame" is LibFixedTick.GetCurrentFrame(gameState) (READ branch tools/pending/match-input-20261204/
  match-human-input-check.js). So "frames advance" is proven for the game state's clock only.

### (c) Other explanations that fit the same measurements

Phase-2 skip (first reader) remains a real gap: READ that it never runs on v79. That it is THE cause is INFERRED. Others:

1. The player's groups are not registered as a local input source on a role-3 controller. In an authority world the
   group's input object (group+0x130) may be the server-side receiver of a client's stream (the image has a
   FixedTickInputProxyComponent class and a FixedTickInputComponent.StartServerInputStreamFile, logs/native-symbols.tsv),
   or the component's local flag input+0xf8 may be 0. The bridge's own older phase-2 reproduction (bridge 426-432) only
   calls the input object when input+0xf8 is set. Then removing the skip alone would collect nothing. Tells apart: class
   name of the object at group+0x130 for the player's body groups and input+0xf8, match versus range.
2. The break is upstream of the fixed tick: key state reaches PlayerInput (IsInputKeyDown true) but the Fire action is
   never "held" at the controller (IsPlayerControllerActionHeld false in all samples, even the one with the key down).
   If that getter reads the engine-side action mapping rather than the fixed-tick sample, the gap is in the controller's
   input stack, not in phase 2. Tells apart: what IsPlayerControllerActionHeld reads (not established by me), and the same
   getter read in a range run while the test input is held. No range run has that field (only match reports carry it).
   The branch note itself warns these getters run outside the fixed-tick callback and may not be meaningful there.
3. The body steps but the probe reads presented values. K2_GetActorLocation, GetVelocity and perhaps the clip are read
   from the actor, while phase 6 and the state-machine blend are skipped on v79 (READ 0x2272744, 0x3395027) and the group
   clock bytes are not set. SPECTRE-MERGED.md line 104 ("original simulation and actor positions agree") shows the project
   once had to verify that these agree. This fits "no movement" well, fits "no shot" less well (the fire-held getters
   are false too). Tells apart: the simulated body's position/frame in its own state history versus the actor location.
4. The player's own state group is not stepping at all (pawn frame unmeasured on v79), for example because its group
   lacks bit 0 of +0x190 or belongs to another manager. Tells apart: the pawn's fixed-tick frame on v79, and the group's
   flags. The run-v bot capture (all bodies still) is compatible with this as much as with idle bots.

### (d) The proposed next step

- Read-only in itself: yes. tools/read-client-image.py opens the process with 0x410 (query + VM read) (READ line 20) and
  reads controller+0x888, +0x898, input+0x230, +0x240, +0x248 (READ lines 131-137). It does need two authorised launches
  (a v79 match, which itself mutates the manager through matchready, and a range control).
- Practical gap: that reader takes the controller address from runtime/range-player.json, which only the range path
  writes. For a match, the first reader points at the branch readers. The branch reader tools/read-match-fire-state.py
  reads the object array table at image+0x8d81550 (READ line 78); the entries' object pointers are encoded (the bridge's
  objectAt, bridge line 78). An outside reader that walks the array "by name" would have to decode those entries, which
  is the kind of work the hard limits rule out. The address should come from an in-process source that already has it
  (the bridge's preflight holds `pc`, LocalMatchReady.h 88-89), which means a build change, or from a route the owner
  has already accepted. Not settled.
- Discrimination: outcome 1 (input+0xfc stands still while the frame runs) is already implied by the image (phase 2 never
  runs on v79); it confirms the gap but cannot show that filling it suffices. Outcomes 2 and 3 do separate useful cases.
  To separate (c)1-4 the reading should add: the class name of each object at group+0x130 for the player's two bodies
  (match and range); input+0xf8 in both; the pawn's own fixed-tick frame and simulated position against the actor
  location on v79; IsPlayerControllerActionHeld('Fire') and GetRawInputVector in the range control while the same test
  input is held; and one bot body's position over time while its move-status is non-zero.
- The recovery it sketches (letting recoverylocal and localpresentation accept match worlds, the role step for the
  player's controller and bodies) follows the range's own pieces and needs a new build, as it says. But it would apply
  four pieces at once (copy, interpolation tables, group clock, role 2), so a success would not tell which one mattered,
  and with twelve bodies the interpolation tables would reach the bots' state machines too. A step that adds only the
  tick copy first (phase 2 and 6) would test the first reader's own explanation directly.

### Could not establish

- What IsPlayerControllerActionHeld and GetRawInputVector read natively.
- Whether any range run ever had frames running (readiness only) without the phase-2 copy, and whether input then worked.
  The bridge's older input hook (lines 410-457, "the shipping client omits this input-collection phase") suggests the
  project once found input absent without it, but I found no measurement of that.
- Whether bots moved in any v79 run (run v's single capture shows none moving).
- The reset write at image+0x2272fac.
