# Three bodies in the practice range, three coloured pucks: the design (December 9, read only, nothing run)

Nothing was built, launched or changed for this note. It rests on `scout.md`, `bodies.md`, `puck-swap.md` and `ours.md` in this folder, and on my own check of the facts it leans on most.
Marks: READ (file and line, or image address), MEASURED (a log file), INFERRED (from what is said).
Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Image = the saved client image read with `tools/image-dis.py`.

## Short form

1. **Third body:** ask the game mode for three in the way the original reads it, the travel options `?MaxAvatarsPerPlayer=3` (and `?InitialAvatarsPerPlayer=3`), so the game's own round start makes three bodies and every reader of "the number" agrees. Needs one opt-in word on the bridge's travel command (new bridge build) and the "exactly two" guards in six of our steps changed to "the number the game states".
2. **Swap and pucks:** the game already has one place that says "the other body": the next-body slot of the player state. The swap target, the native possession, the puck's permission, preview and landing check, our puck factory, the swap queue and the HUD countdown all read it. The game fills it by a ring in list order (found in this round, INFERRED from the disassembly). The only new design is one operation, "choose the other teammate", which puts the other live body into that same slot. Nothing else of ours changes: the puck factory and the swap queue keep their lines.
3. **Colours:** follow the slot: the puck shows the colour of the body it would move. Trail by the original's own parameter `'Color'`; the model by a dynamic instance of its own material, once its parameters are read.
4. **Controls:** scout.md's proposal is kept, on one condition to be measured first (what the original does with a second puck-key press).
5. **Stages:** 0 reading (two bodies), 1 the third body, 2 reading (three bodies, the game untouched), 3 the selection, 4 the key, 5 the trail colour, 6 the model colour.

## 1. What I checked myself

| # | Fact | Mark |
|---|---|---|
| F1 | The game mode's option reader. Function at 0x314c0e0 calls its parent first (0x314c108), builds a 20-character name from the constant at 0x766ef90 (0x314c129, 0x314c148; address computed from the instruction), loads the current value of `this+0x3d0` as the default (0x314c175), parses the options argument (0x314c18c), converts a non-empty result to a number (0x314c1ad) and stores it back (0x314c1d5). The same again with a 24-character name from 0x766ef60 and `this+0x3d4` (0x314c245, 0x314c29e), and an 11-character name and `this+0x3c0`. "MaxAvatarsPerPlayer=" has 20 characters, "InitialAvatarsPerPlayer=" 24, "MinPlayers=" 11. | READ image. The strings at those two addresses were read by `bodies.md`, not by me again. That this function is `InitGame` is INFERRED from its shape; a byte search finds no direct call to it (so it is reached through a table, as a virtual routine would be). |
| F2 | `GetNextUncontrolledAvatar` (0x31c5140) reads one stored place and does not search: X = result of 0x31bbc30(player state); avatar state = `[X+0x108]`; pawn = `[avatar state+0x838]`; class check; null if that body is dead (0x3193cb0). X is the object at `[ps+0xaf8]` (call it O) or O's inner object `[O+0x38]`, depending on three flag bytes (0x31bbc30-0x31bbca4). | READ image |
| F3 | **New.** The native possession. The function at 0x31c54e0 takes the player state, reads the current pawn (`[ps+0x300]`), calls `GetNextUncontrolledAvatar` (0x31c5518), returns false if that is null, the same pawn, being destroyed or dead (0x31c5520-0x31c559f), then takes the controller (`[ps+0x100]`) and calls 0x57d9790(controller, that pawn) (0x31c55f7), raises an event with the old and the new pawn (0x31c5642-0x31c5685) and returns true. | READ image. That this is the body of `TryPossessOtherPawn()` is INFERRED from the shape: no argument, a yes/no result, an event with old and new pawn (`OnPossessOtherPawn(OldPawn, NewPawn)`, bundle 81090). The symbol table's entry for it was not resolved by the readers. |
| F4 | **New.** The game's own rule for the next body. The function at 0x31c51d0: works only with authority (0x31c51d6-0x31c51e9); empties the cell that `[O+0x110]` points to, with two change marks (0x31c5205-0x31c5240); finds the place of the current pawn's avatar in the player state's list (`ps+0xa80`, count `+0xa88`) by avatar id (`+0x840`) (0x31c526d-0x31c52be); then walks the list from the place after it, wrapping to the start (0x31c52f0-0x31c5313), skipping an empty entry, the current pawn, a pawn being destroyed and a dead body (0x31c5317-0x31c53b8); stores the first one left into the same cell with the same two marks (0x31c53cf-0x31c5424). Its script-call thunk (0x36d6ab0-0x36d6ac5) takes no parameter. The script calls `playerState.UpdateNextAvatarState()` with no argument just before `TryPossessOtherPawn()` (bundle 34660-34661). Five native places call it (0x319388a, 0x3194e3b, 0x3198960, 0x31c03cf, 0x31c56c2); 0x3194e3b is the avatar death path (`tools/pending/death/kill-server-half.md` 356-358). | READ image and bundle. That 0x31c51d0 is `UpdateNextAvatarState` is INFERRED from the thunk's shape and the script call; the name was not resolved. |
| F5 | The swap: `TargetNextPawn = GetNextUncontrolledAvatar()` at activation (bundle 19709); `tryPossess` calls `TryPossessOtherPawn()` only when the controller's pawn is not yet the target (19611-19618); the prep-phase teleport asks `GetNextUncontrolledAvatar()` again (19600). | READ |
| F6 | The redeploy: the projectile takes `GetNextUncontrolledAvatar()` for its landing check (68176-68177) and calls `LibDuality.SpawnRedeployDiscForPlayer(playerState, ...)` with no body (68200); the disc's `StartPawnRedeploy(redeployPawn, scale)` takes the body (42285-42294); our factory takes `ps.GetNextUncontrolledAvatar()` (`mod/restore-local-puck.js` 22) and hands it to `StartPawnRedeploy` (37). | READ |
| F7 | The puck ability blocks abilities tagged Swap while it is active (bundle 16676) and may start only if the next body is alive and not blocked (16722-16735). | READ |
| F8 | The flying puck's trail: `this.NiagaraTrail.SetColorParameter('Color', LibScript.GetAbilityTeamColor(ownerTeam, null))` (bundle 68129), at BeginPlay, after `playerState.SetActiveRedeployActor(this)` (68122). | READ |
| F9 | `setInitialPlayerLoadout` returns early with fewer valid avatar states than `GetMaxAvatarsPerPlayer()` and asserts three arrays have exactly that length (bundle 80596-80609). | READ |
| F10 | The bridge builds the range URL itself: `wchar_t path[128]`, the fixed map path, optional `?listen` and `?game=` (`tools/LocalRangeBridge.cpp` 827-830). The map path has 51 characters; both options together add 48. | READ |
| F11 | `mod/recovery-status.js` 32 requires `avatars.length === 2` for `cleanBaseline`, and its reply lists every body (23-31). The manifest's check words for the base steps are `cleanBaseline`, `configured`, `installed`, `ready` and the like; none contains a number of bodies (`tools/range-setup-manifest.ps1` 20-48). | READ |
| F12 | The runner has a stage `script:<file>[:<word>[:<seconds>]]` that sends one file under `mod/probe` or `mod/candidate` and saves the reply as `logs/feel-<Tag>-script-<n>-<file name>[-<word>].json` (`tools/run-hands-off-session.ps1` 74-77). Its stages `swap` and `puck` press the original actions by name (1555-1563). | READ |
| F13 | Action names: `UseDualitySwap` (default X), `DualityEquipment` (default V), both buffered (`Config/DefaultInput.ini` 180-181, 303, 321). The owner's own keys were not read and do not matter: everything below goes by action name. | READ |

What F2, F3 and F4 give together (INFERRED): the game keeps "the next body" in one place; the puck, the swap target and the possession all read it; the game refills it itself with a ring over the list of bodies. So with three bodies the untouched game would let the player go Alpha → Beta → Omega → Alpha with the swap key, and each body's puck would move the next body of the ring. That is the original's own answer for more than two bodies. What it has no answer for is choosing between the two others; that is the one piece of new design.

## 2. Where the notes disagree or leave a gap

1. **Which slot is which.** `kill-server-half.md` 358 and, after it, `puck-swap.md` call the cell behind `[O+0x110]` the "active-avatar slot" and `+0x108` the next-body slot. The routine that writes through `[O+0x110]` never stores the current pawn (0x31c5343-0x31c5346 skips it), so what it stores is a body the player is NOT in. I read it as the writer of the next-body slot. The reader takes `[X+0x108]` directly; the writer stores through the pointer at `[O+0x110]`. **That these are the same cell is INFERRED, not read.** Closed by measurement in stage 1 (a read-only bridge print) and stage 2 (behaviour).
2. **Who writes the slot, and when.** `puck-swap.md` could not find the writer. F4 is my answer; when the game calls it (after a possession, a death, a respawn) is known only for the death path. Stage 2 measures it.
3. **The possession's choice.** `bodies.md` and `puck-swap.md` say it is not established. F3 is my answer by shape. Stage 2 measures it: the body possessed after each swap against the slot before the press.
4. **Line numbers.** The notes give 16675 for the Swap block; it is 16676 (16675 is the puck's own status tag). No effect on the design.
5. **Not closed by any note or by me:** the range's own values of the two numbers; how the game state's `GetMaxAvatarsPerPlayer()` is filled; who makes avatar states and when; what the second puck-key press does; the puck materials' parameter names; whether the HUD has room for a third body. Each is a field of stage 0 or stage 1 below.

## 3. The third body

**Chosen: the game mode's own number, set before the player's bodies are made, through the travel options.** The bridge appends `?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3` to the range URL when, and only when, the travel command carries a new opt-in word. The game mode's own reader (F1) takes the number; the game's own round start (`SpawnRemainingAvatars`, bundle 50369) makes the bodies; the game's own per-body work (default items, initial weapon, inventory, abilities, sponsor items, range cheats at match start: `bodies.md` section 2) runs for three as it does for two.

Why:
- It is the original's own way to be told a number (F1). Nothing of ours makes, owns or equips a body.
- The number is in place before anything counts: the loadout arrays and their asserts (F9), the HUD's player store, which is built once when the player state is ready (`bodies.md`: bundle 183324-183337), the range's cheats, which run once at match start (51820-51825, 51860-51869).
- If the game ignores the option, the result is today's two-body range, unharmed.

Whether `InitialAvatarsPerPlayer` must be given too is not known: stage 0 reads the range's own two values. If the initial number reads 2, both are given; if it reads 0 or is unused, only the maximum.

What it costs: one new bridge build (the opt-in word), a switch in the launcher to send the word, and the guards below.

**Rejected:**
- *One more body asked from `gm.SpawnAvatarsForPlayer(pc, 1)` after the two exist.* The maximum stays 2, so the game's own rules object: the three loadout asserts (F9) and the spending assert (bundle 204827); the HUD store was built without the body and the HUD's active body becomes null on switching into it (`bodies.md`: 183332, 183400-183408); the range's cheats have already run. What the native spawn does past the maximum is unknown.
- *Setting `gm.MaxAvatarsPerPlayer = 3` from a setup step and then calling the game's own `SpawnRemainingAvatarsForPlayer(pc)`.* No bridge build, and both calls are the game's. But the body still arrives late (HUD store, cheats), and whether the game state's number follows is unknown. **Kept only as the fallback** if stage 1 shows the travel option is not honoured; it would need its own reading first.
- *The hand-made adoption of November 2.* Not an option (recreation).

**Our own guards.** Six files refuse or go silent unless there are exactly two bodies (`ours.md`): `mod/recovery-status.js` 32 (steps 2 and 37), `mod/configure-native-local.js` 9, `mod/restore-local-sponsors.js` 30, `mod/restore-local-swap-queue.js` 15 and 43, `mod/restore-local-siphon-wave.js` 49 and 286, `mod/candidate/finish-practice-readiness.js` 11. Each "2" becomes the number the game itself states, read with the script's own reader `GetGameStateIfExists().GetMaxAvatarsPerPlayer()` (bundle 80596). In today's range that number is 2 (MEASURED `logs/feel-ver60-server-collect.json`), so nothing changes there. The loops behind the guards are already general (`ours.md`). These are files the build loads: they change only as a patch for the authorised run.

The three-body range is a separate way to start (a launcher switch). The owner's shortcut and the two-body range stay as they are until the owner says otherwise.

## 4. The swap and the pucks with three bodies

### Which body has which colour

By place in the player state's own list of bodies (the list the game's ring walks): first = Alpha, yellow, the body the player starts in; second = Beta, blue; third = Omega, red. This is new design (the original has no colours per body). Stage 1 must show that the first is the primary body and the one possessed at the start.

### What the game does by itself (INFERRED from F2-F4, measured in stage 2)

- In Alpha the next body is Beta; in Beta, Omega; in Omega, Alpha.
- The swap key goes to the next body. The puck moves the next body. Every "on your Spectre" ability acts on the next body.

### The new design: one operation, "choose the other teammate"

- **What it is.** It puts the other live body the player is not in into the game's own next-body slot. Nothing else. There is no second record of "the selection": whoever wants to know asks `ps.GetNextUncontrolledAvatar()`.
- **What then follows it without any change of ours** (all READ): the puck's permission (16722-16735), its path preview and duration (`puck-swap.md`: 16187-16210), the landing check (68176-68177), our puck factory's target (`restore-local-puck.js` 22, unchanged), the disc's own state machine through `StartPawnRedeploy` (42285-42294), the swap's target (19709), the native possession (F3), our swap queue's rule "the next body must be the swap's target" (`restore-local-swap-queue.js` 29-32, unchanged), the HUD countdown (93620), the forced possession on death (81068-81080).
- **When it is allowed.** Only with three bodies; only while no swap state machine is active on any body, no redeploy actor is registered (`ps.GetActiveRedeployActor()`) and no redeploy is in progress (`ps.IsRedeployInProgress()`); only for a body that is alive. So a puck in flight and a swap under way keep their body, and the camera can never go to one body while another is possessed.
- **When the game refills the slot itself** (after a possession, a death, a respawn: stage 2 measures which), the choice falls back to the ring. We keep no memory against the game's own value.
- **Where it lives.** The rule (when, which body) in one new optional setup step, `mod/three-body-selection.js`. The write itself:
  - first choice, if stage 0 finds one: a property with a plain name that the script can set (none is known; names that are not plain are left alone);
  - otherwise a small bridge routine that makes the same stores the game's own routine makes at 0x31c53cf-0x31c5424 (the two change marks, then the avatar state pointer, taken from the player state's own list). It writes a heap object only; it checks first that the cell holds a pointer from that list, and refuses otherwise.
- **How a script call reaches the bridge** is not settled. The only precedent read is the death presentation's doorbell on a heap function object (`tools/LocalDeathPresentation.h` 17, 212-222). The form is chosen when stage 3 is written.

**Rejected:** naming the body only in our puck factory (through `StartPawnRedeploy`'s parameter). The permission, the preview, the landing check and the HUD would judge a different body from the one moved, and the swap could not follow at all, because the possession reads the slot (F3).

**If the owner does not want the bridge to write that slot, or the write does not hold:** the game's ring alone. Three bodies, the swap key walks the ring, each body has one puck (for the next body). The "two pucks to switch between" would then not exist. This is question 1 for the owner.

## 5. The colours

- The puck in hand, the flying puck, its trail and the landed disc show the colour of the body the slot names: yellow for Alpha, blue for Beta, red for Omega. In hand the colour changes with the choice; in flight and on the ground it cannot change, because the choice is refused then.
- **Trail:** `NiagaraTrail.SetColorParameter('Color', colour)` on the projectile, the very parameter the original sets (F8). The projectile is found through `ps.GetActiveRedeployActor()` (it registers itself at BeginPlay, 68122). The original sets its team colour at BeginPlay and the Blueprint sets team visuals again on `TeamNumChanged` (`puck-swap.md` section 4), so our colour is set after BeginPlay and again after each team change, by an added listener; nothing is replaced. The order is INFERRED and measured in stage 0.
- **Model** (in hand `ItemMesh` and the ability's `ProjectileMesh`; in flight `Mesh`; landed `PuckStaticMesh`): a dynamic instance whose parent is the mesh's own material, with only parameters that material has, as the original does for the RC car (bundle 5514-5516, per `puck-swap.md`). Never another material. The parameter names of `MI_DualityPuck_Body`, `MI_DualityPuck_Body_2` and what the disc's Blueprint sets are NOT READ; stage 0 reads what a script can see (the parameters the instances override, up the parent chain). Parameters of the base material that no instance overrides cannot be listed from script; if the lever is there, it has to be found by trying named parameters in a test run.
- **The owner's pictures** show four colour-carrying parts (painted half, glowing core, bracket and trim, marking). Whether the game's material has these as separate parameters is not known. If it has one colour only, the pictures cannot be met by parameters, and the options go to the owner before anything is made.
- **The three colour values** are new design. Proposal: taken from the owner's three pictures (`reference/puck-*.webp`), and shown to the owner in a picture from a test run before they are fixed.
- With two bodies the colour step does nothing: today's puck stays exactly as it is.

## 6. The controls (no key binding changed, no saved setting touched)

scout.md's proposal is kept:
- **Puck key** (the owner's key for the action `DualityEquipment`): the first press takes the puck in hand, as today. Each further press while the puck is in hand chooses the other teammate; the puck changes colour. The throw is the original throw.
- **Swap key** (`UseDualitySwap`): the original swap. It goes to the chosen body because the game's own swap reads the slot.

How the press is seen: the new step reads the action's held state each fixed tick with the game's own `LibSpectreGameplay.IsPlayerActionHeld(pawn, 'DualityEquipment')` (READ: the original uses it at bundle 10751, 10935, 12716 for `Fire`) and acts on the press edge. It binds nothing and consumes nothing. It counts a press only if the puck was already in hand and aiming (the throw state machine in `Targeting`) before the press, and never while a swap is active, where this key keeps its original meaning "take the puck out in the new body" (19253-19256, 19580-19582).

Why kept: it is the only press that has no other use in that moment, if the original does nothing with it; and it puts the choice where the owner's words put it (switching between the pucks).

**The condition, measured in stage 0:** what the original does when the puck key is pressed again with the puck in hand. Not read, never measured (`puck-swap.md`). If the puck stays in hand: as above. If the original puts the puck away: the choice moves to the swap key while the puck is in hand, which the original blocks then (F7), provided stage 0 shows the buffered press is not replayed as a swap afterwards.

What this leaves out, plainly: there is no way to choose without the puck in hand. To swap into the body that is not chosen, the player takes the puck out, chooses, puts it away and swaps; or swaps twice along the ring. Right mouse, the wheel and left mouse are not used: each would take an original action away (`puck-swap.md` section 5).

## 7. The staged plan

Every stage is one unattended run; the next stage is written only after the run is read. Each run needs the owner's go-ahead and a new tag. "Patch" means a patch file kept under `tools/pending/` and applied only for that run. All new setup steps are optional steps: their whole body is inside try/catch, they answer `"installed":true` in every case, and with two bodies they answer `"active":false` and do nothing.

### Stage 0: reading run, two bodies, today's build, nothing changed

- **New files:** `mod/probe/three-body-facts.js` (reads only); `mod/probe/three-body-keys.js` (presses original actions the way `mod/probe/item-switch.js` schedules them, reads, leaves nothing behind). Sent with the runner's existing `script:` stage (F12). No patch.
- **Bridge build:** no.
- **The run must show** (`logs/feel-<tag>-script-<n>-three-body-facts-*.json` and `...-three-body-keys-*.json`); every field present and none an error text:
  - `gm.MaxAvatarsPerPlayer`, `gm.InitialAvatarsPerPlayer`, `gm.bCanRecycleExistingAvatars`, `gs.GetMaxAvatarsPerPlayer()`;
  - the player's list of avatar states: length, each avatar id, pawn, alive, which is primary, which is possessed; the three loadout arrays' lengths; the same for one dummy;
  - `ps.GetNextUncontrolledAvatar()` read twice (same answer both times), `typeof ps.UpdateNextAvatarState`;
  - any property of the player state with a plain name whose value is the next body's avatar state;
  - the number of avatar stores in the HUD's player store;
  - for the puck in hand, the flying puck and the landed disc (one original throw, as the runner's `puck` stage does): each mesh's material names, parent chain and the parameter names the instances override; the Niagara assets' names; how many `TeamNumChanged` events follow the projectile's BeginPlay;
  - keys, sequence 1: puck action, 1.5 s, puck action again: the equipped item, whether the puck ability is active and the throw state's name, before and after the second press;
  - keys, sequence 2: puck action, swap action, cancel, 3 s wait: whether a swap started (possessed pawn changed or a swap state machine became active).
- **It decides:** the option text for stage 1; the control (section 6); the colour levers (stages 5 and 6); whether a script-settable slot exists (stage 3).
- **What could go wrong:** a field cannot be read from script (then it is named as not established, not guessed); the keys probe leaves the puck in hand or a body moved (it ends by putting the puck away and the run ends anyway). It must not install anything.

### Stage 1: the third body

- **New files:** none loaded. Reuses `three-body-facts.js`.
- **Patches:** (a) bridge: an opt-in word on the travel command appends the options to the URL (with the word absent the URL is byte for byte today's); a read-only print `avatarslots` for the local player state: O, `[O+0x38]`, which of them the reader uses, `[X+0x108]`, the pointer at `[O+0x110]` and the cell behind it, and the list's entries with their ids; (b) launcher: a switch that sends the word; (c) the "exactly two" guards of section 3 in six files.
- **Bridge build:** yes, staged, not in the live folder.
- **The run must show**, in this order:
  1. `logs/range-setup-result.txt`, step 2 (`recovery-status.js`): `avatars` has 3 entries and `"cleanBaseline":true`. If it has 2, the option was not honoured: the stage has failed safely, nothing else counts, and the fallback of section 3 gets its reading.
  2. All forty steps ok; step 6 `"avatars":3`, step 22 `"bodies":3`, step 40 ready.
  3. Facts: game mode and game state both say 3; three valid avatar states with three different ids and three live pawns; the first is primary and possessed; the loadout arrays have length 3; no text `mismatch in length` and no new script error in the run's logs; each body has an equipped weapon, a puck item in slot 32 and one swap ability; the HUD store holds three avatar stores; each dummy has the same number of pawns as in stage 0.
  4. `avatarslots`: the cell behind `[O+0x110]` and `[X+0x108]` hold the same avatar state, and it is the second of the list while the player is in the first.
- **What could go wrong:** the option is ignored or overridden by the range's Blueprint; the dummy gets more bodies; the three bodies spawn on one spot; a native fault with three (read the engine's crash dump before naming a cause); an assert in the shop, loadout or spending code; kit inventory or Siphon Wave not wired for three (the loops are general but unmeasured); the bridge's `weaponpresentationstatus` passes on two and says nothing about the third (left as it is in this stage).
- **Must not disturb:** the two-body range: without the word the URL is unchanged and every guard reads the game's own 2. The new bridge build goes live only after an ordinary two-body acceptance run of its own.

### Stage 2: reading run, three bodies, the game untouched

- **New files:** `mod/probe/three-body-ring.js` (presses the original swap and puck actions, reads). Nothing loaded changes beyond stage 1's patch.
- **Bridge build:** no.
- **The run must show:**
  - three swaps from Alpha: the place in the list of the possessed body after each is 1, 2, 0; the next body read before each press is 1, 2, 0; the tick at which the next body changes around each swap; the HUD's active body is not null in any of the three;
  - one puck throw from Alpha: `global.localPuckFactory.attempts` last record: `target` is the second body, `success` true, that body moved to the landing, the third body did not move;
  - one swap pressed during a recall: `global.localSwapQueue.resumed` goes up by one, `cancelled` stays;
  - `avatarslots` after each swap agrees with `ps.GetNextUncontrolledAvatar()`.
- **Pass:** the ring holds exactly as F3 and F4 say. If it does not (for example the swap only ever goes between two bodies), my reading of F3 or F4 is wrong and stage 3 is not written until the native routines are read again against what was measured.
- **What could go wrong:** the next body is refilled at a moment that breaks the swap queue's rule (a queued swap cancelled: seen in `cancelled`); the HUD shows nothing for the third body (expected: its containers hold two; recorded, not repaired here).
- **Must not disturb:** nothing new is loaded.

### Stage 3: the selection, driven by the test, no key yet

- **New files:** `mod/three-body-selection.js` (optional step; in the manifest only by patch, after `restore-local-swap-queue.js`); the bridge's selection write with its script entry (patch to the bridge); `mod/probe/three-body-choose.js`.
- **Bridge build:** yes, unless stage 0 found a plain-named property the script can set; then no.
- **The run must show** (`...three-body-choose-*.json`):
  - in Alpha: next is 1; after "choose": next is 2, still 2 after two seconds and at every fixed tick between; `avatarslots` agrees;
  - puck: the ability may start; the throw's factory record has `target` = the third body, `success` true; the third body moved, the second did not;
  - "choose" during the flight and the recall is refused (`refused` = `redeploy`, count 1) and the next body stays;
  - swap: the possessed body is the third, equal to the swap's `TargetNextPawn` read at activation; afterwards the next body is what the ring says;
  - a second run of the same build with two bodies is not needed for the proof, but the step's reply there must read `"installed":true,"active":false`: taken from the next ordinary two-body run before anything goes live.
- **What could go wrong:** the written value is overwritten by the game's history or replication (seen as next flipping back within ticks); the cell is not where F4 puts it (guarded: stage 1 item 4 must have passed, and the routine refuses unless the cell holds a pointer from the list); the game refills the slot between the choice and the press; an "on your Spectre" ability in use while choosing (not tested here; named as open).
- **Must not disturb:** with two bodies the step is inert and the bridge routine refuses; `restore-local-puck.js` and the swap queue's resume rule are not touched.

### Stage 4: the key

- **New files:** `mod/three-body-puck-key.js` (optional step: the observer of section 6; or the variant on the swap key if stage 0 said so); `mod/probe/three-body-key-walk.js`.
- **Bridge build:** no.
- **The run must show:** puck action: puck in hand, `choices` 0; second press: `choices` 1, next body changed, the puck still in hand and aiming; third press: `choices` 2, next body back; throw: factory `target` = the body chosen; a puck-key press during a swap's transfer: `ignored` = `swap`, count 1, `choices` unchanged, and the puck is in hand in the new body (the original's own behaviour).
- **What could go wrong:** a press shorter than one fixed tick is missed; a buffered press is counted twice; the original reacts to the second press after all (then stage 0 was misread).
- **Must not disturb:** with two bodies the step is inert, so the puck key and the swap key behave exactly as today.

### Stage 5: the trail's colour

- **New files:** `mod/three-body-puck-colours.js` (optional step); `tools/read-puck-colour.py` (reads the hue of the brightest trail pixels in a picture); a probe that throws and takes pictures with the existing `mod/probe/screen-shot.js`.
- **Bridge build:** no.
- **The run must show:** for one throw at each of the three bodies: the step's record names the target's place and colour, `appliedAfterBeginPlay` true and how often it was set again after a team change; the picture 0.3 s after the throw has the trail in that colour's hue (reader's output: `yellow`, `blue` or `red`, matching the record). Pictures cost a frame each, so no timing is taken in this run.
- **What could go wrong:** the Blueprint's team visuals overwrite the colour one frame later (seen in the picture, not in the record); the trail's colour reads differently against the range's light; the reader cannot find the trail (then a person reads the contact sheet and the reader is not called a proof).
- **Must not disturb:** with two bodies nothing is set and the trail keeps its team colour.

### Stage 6: the colour on the puck itself

- Written only after stage 0's material fields are read. **New files:** an addition to the colour step by patch, a probe with pictures of the puck in hand, in flight and landed. **Bridge build:** no.
- **The run must show:** the step's record lists, per mesh, the parent material's name (the puck's own) and the parameters set; the pictures show the three colourways; after the puck is put away and in a later two-body run the puck's own material is unchanged (the step makes instances on the component only and never edits a shared asset).
- **What could go wrong:** the material has one colour parameter or none (then the owner's pictures cannot be met this way: back to the owner with the options); the in-hand, flying and landed pucks use different materials.

### Not in these stages (each needs its own reading first)

The third body on the HUD (the game's containers hold two; `ours.md` section 5); the agent socket's snapshot and an executor; input for a body the player is not in; the runner's standing stages and the probes that expect two bodies; `weaponpresentationstatus` counting three; death and respawn with three; buying for the third body.

## 8. For the owner to decide

1. May the bridge put the body you chose into the game's own "next body" place in memory, so that the swap and the puck both follow your choice? Recommended: yes. Without it you get the game's ring only: one puck per body, and the swap key walks Alpha, Beta, Omega in turn.
2. Is a second press of the puck key, with the puck in hand, the right way to switch between the two pucks? Recommended: yes, if the reading run shows the original does nothing with that press; otherwise the swap key while the puck is in hand.
3. To swap into the body you have not chosen you would take the puck out, choose, put it away and swap, or swap twice. Is that enough for now? Recommended: yes.
4. After you arrive in a body the choice goes back to the game's own order (in Alpha blue, in Beta red, in Omega yellow) and does not remember your last choice. Acceptable? Recommended: yes; nothing of ours then runs beside the game's own value.
5. Should the three-body range start by its own switch, with your shortcut and the two-body range untouched until three bodies are proven? Recommended: yes.
6. Is Beta (blue) the second body the game makes and Omega (red) the third? Recommended: yes.
7. Colours first on the trail and as one tint of the puck's own material; the four-part look of your pictures only if the game's material has those parts, otherwise you get the options first. Agreed? Recommended: yes.
8. May the three colour values be taken from your three pictures and shown to you in a test picture before they are fixed? Recommended: yes.
9. The game's HUD has room for two bodies. Leave the third off the HUD until the bodies and pucks work? Recommended: yes.
10. Should today's two-body puck stay exactly as it is (team colour, no yellow or blue)? Recommended: yes.

## 9. Not established

1. The range's own `MaxAvatarsPerPlayer` and `InitialAvatarsPerPlayer`; whether the travel options are honoured in this client; what the game does with 3. (Stages 0 and 1.)
2. That the cell written by 0x31c51d0 is the one `GetNextUncontrolledAvatar` reads; that 0x31c54e0 is `TryPossessOtherPawn` and 0x31c51d0 is `UpdateNextAvatarState`. Read by shape only. (Stages 1 and 2.)
3. When the game refills the next-body slot, and whether a written value survives the game's history and replication handling. (Stages 2 and 3.)
4. How a script call reaches the bridge for the choice. Only one precedent read.
5. What the original does with a second puck-key press, and whether a buffered swap press is replayed. (Stage 0.)
6. The puck materials' parameters; the disc's and the in-hand puck's colour levers; whether the Niagara systems other than the trail take a `Color`. (Stage 0, stage 6.)
7. How the launcher's command reaches the bridge's text (the exact form of the opt-in word); how the runner ends a run whose setup stops. Not read in this round.
8. Whether the third body gets its kit, its puck item and its swap ability from the game's own paths. (Stage 1, item 3.)
9. What the "on your Spectre" abilities, death, respawn and the shop do with three. Not staged here.
10. I did not open the owner's three pictures or read any colour value from them.

## Second reading

Second reader, December 9. Read only: nothing was built, launched or changed except this section. Marks as above: READ (file and line, or image address), MEASURED (a log file), INFERRED (from what). Verdict: **sound with changes**. The shape holds (the game's own number, the game's own slot, one new operation), but the plan has one effect on the range it does not plan for (the dummy's bodies), one stage whose claim it cannot keep (stage 2 cannot see when the game refills the slot), one guard change that could stop today's two-body range, and two tests that can pass while the thing is broken (trail colour, the key).

### What I checked myself

| # | Fact | What I found |
|---|---|---|
| R1 | F2, the reader's name | READ: `logs/native-symbols.tsv` lists `SpectrePlayerState GetNextUncontrolledAvatar` with entry 0x36d6c60, and that thunk calls 0x31c5140 (0x36d6c7e). So F2's name is now READ, not inferred. |
| R2 | F3, the possession's name | READ: the symbol table does list `TryPossessOtherPawn` (entry 0x35c6940), but that entry is a jump through a table (0x35c6940-0x35c6947). I did not follow it. That 0x31c54e0 is that routine stays INFERRED. The design's "not resolved by the readers" is right in effect, not in wording. |
| R3 | F4, the script call | READ: bundle 34660-34661 is inside `JS_RedeployPuck.onExitStateMachine` (class at 34627, a pawn the controller possesses, 34652). It is not the swap. This is the only script call to `UpdateNextAvatarState`. If that puck variant ever ran, it would refill the ring right before possessing and undo a choice. Our factory admits only behaviour 0 (`mod/restore-local-puck.js` 20), so it does not run today. |
| R4 | F5, the swap | READ 19595-19618, 19700-19715. One more thing: the camera goes to `TargetNextPawn`, taken when the swap starts (19260, 19575-19578). The possession calls `TryPossessOtherPawn()`, which reads the slot at that moment (19611-19618; F3). `tryPossess` only checks that the controller's pawn is not already the target. So any refill of the slot between start and possession splits camera and body. Stage 3's term "possessed = `TargetNextPawn`" catches this. Keep it. |
| R5 | F6, the factory | READ `mod/restore-local-puck.js` 22: the target is read when the disc is spawned (at landing), not at the throw. The choice must hold from take-out to landing. Refusing it while a redeploy actor is registered covers the flight, because the projectile registers at BeginPlay (bundle 68122). |
| R6 | F7 | READ 16676 and 16723-16735, as stated. |
| R7 | F8, the trail | READ 68126-68129. The colour is set only inside `if (Entry_1.IS_CLIENT)` and `if (this.bShowProjectileTrail)`. The design does not mention either gate. Stage 0 should record both values in standalone. |
| R8 | F9 and the other readers of the number | READ 80596-80609, 100921, 204827. In the HUD, 183328-183337 loops over **all** of `playerState.AvatarStates` when it is built. So if the round start makes three, the HUD's player store holds three. "The containers hold two" can only mean the widgets. |
| R9 | F10, the URL | READ `tools/LocalRangeBridge.cpp` 827-830: 51 + 7 (`?listen`) + 48 = 106 characters, which fits in 128. The launcher sends `rangebatch` (`tools/start-merged.ps1` 193). The bridge's `:range` test also matches `:rangebatch` (820-821), so this URL is the one the owner's start uses. Confirmed. |
| R10 | F11 and the guards | READ `mod/recovery-status.js` 32; `mod/configure-native-local.js` 9 (and its reply, `avatars`, at 29); `mod/restore-local-swap-queue.js` 15, 43 (reply `bodies` at 47); `mod/restore-local-sponsors.js` 30; `mod/restore-local-siphon-wave.js` 49, 286; `mod/candidate/finish-practice-readiness.js` 11. I found no other count of two in the loaded steps (grep over `mod/*.js` and the three loaded candidates). |
| R11 | Step numbers | READ by calling the manifest's own `Get-RangeSetupSteps 68` (the file says it is file-only): 2 and 37 `recovery-status.js`, 6 `configure-native-local.js`, 22 `restore-local-swap-queue.js`, 38 `weaponpresentationstatus`, 40 `finish-practice-readiness.js`. Stage 1's step numbers are right for the working-tree manifest. Note: that manifest is uncommitted and names untracked steps (git status). |
| R12 | F12 | READ `tools/run-hands-off-session.ps1` 74-77 (the `script:` stage) and 1555-1563 (swap and puck by action name). |
| R13 | The range's own spawn rule | READ bundle 51880-51886: the range computes `AvatarsToSpawn = 1` for an AI controller, then passes the unclamped `NumAvatarsToSpawn` to the parent. The clamp has no effect. |
| R14 | F1 | READ only the first length: `lea edx,[rsi+0x14]` at 0x314c129 is 20. I did not read the strings again. |
| R15 | F13 | NOT checked: `Config/DefaultInput.ini` is not at the repository root, and I did not search further. |

### Where it breaks or needs a change

1. **The dummy will very likely get three bodies too.** MEASURED in `logs/feel-ver60-server-collect.json`: today the dummy's player state has `avatarStates: 2`, while the game state's number is 2. The range's own clamp for bots has no effect (R13), and the travel option sets one number for the whole game mode. So with `?MaxAvatarsPerPlayer=3` the bot's player state will most likely get three bodies (INFERRED). The design lists "the dummy gets more bodies" as a risk only. It has no remedy, and stage 1's pass term "each dummy has the same number of pawns as in stage 0" would then fail for a reason the plan cannot repair. Clamping the bot ourselves would be recreating. The fallback route has the same problem: it also sets `gm.MaxAvatarsPerPlayer`, and the dummy's respawn goes through `RestartPlayer`, then `SpawnRemainingAvatarsForPlayer` (7752-7764, 50381-50399). Change: stage 0 reads the bot's avatar states and its live and hidden pawns. The design states the expected outcome (a third dummy body) and puts it to the owner as a question before stage 1. `restore-local-dummy-lifecycle.js` and the range's spawners have not been measured with a bot that has three bodies.
2. **Stage 2 cannot measure when the game refills the slot.** In the untouched game a refill writes the ring's value again. Unless the possessed body has just changed, that is the value already there, so the refill cannot be seen. Section 4 ("stage 2 measures which") and section 9, item 3 claim more than the run can show. Four of the five native callers of 0x31c51d0 have no name. READ: the one at 0x31c56b0 calls the writer as its first act, then tests two tags (0x3bbb060, then 0x55d1710 twice) and returns yes or no. That is the shape of a "may this act now" check, which could run when the puck or the swap starts and wipe a choice (INFERRED from shape only). Change: drop the claim from stage 2. Stage 3's probe records the slot at every fixed tick from the choice through take-out, the ability's start, the throw, the flight, the landing and the swap's start, and names the first tick at which it changes.
3. **The guard change could stop today's two-body range.** Step 2 runs as soon as the range pawn exists. The number 2 was MEASURED later (`roundState 4`, `combatStarted true`). If `GetGameStateIfExists()` is null, or the number is not yet set at step 2, the patched required step fails and the owner's range stops at step 2. Change: the guard keeps today's rule (exactly 2). It also accepts 3 only when the game itself states 3. If the number cannot be read, it falls back to today's rule. No stage proves the guard alone: measure it in the two-body acceptance run before anything goes live.
4. **Stage 1's failure would be unreadable.** With the patched guards, suppose the game states 3 and makes 2, or states 2 and makes 3. Step 2 or step 6 then throws and the setup stops. `three-body-facts.js` is sent by the runner only after setup, and what the runner does after a stopped setup is "not read" (section 9, item 7). The design's sentence "failed safely; the fallback gets its reading" cannot then be read off any file. Change: in the three-body build, step 2 records the number and the bodies in its reply before deciding. The stage's terms name the reply line in `logs/range-setup-result.txt` as the result, not the facts file.
5. **Stage 5 can pass with the colour step doing nothing.** The original trail already carries the team's ability colour (68129). If the player's own team colour is blue or yellow-ish, the Beta (or Alpha) case passes unchanged. Change: in the same run, throw once with the colour step inert (or read `LibScript.GetAbilityTeamColor(team, null)` and record it). Each of the three pictures must differ from that control and match its own record.
6. **Stage 4 tests an injected press, not the owner's key.** The probe presses through the game's input library (`mod/probe/feel-probe-start.js` 37, 125). It is not established that `IsPlayerActionHeld(pawn,'DualityEquipment')` sees an injected press the way it sees a key, and the design itself says a tap shorter than a fixed tick may be missed. A pass proves the injected path only. Change: stage 0 records `IsPlayerActionHeld` at every tick during its injected puck presses. Before going live, the owner presses the key once by hand in an authorised session and the result is read from the step's counters.
7. **The swap-key fallback may take the swap away.** F7 blocks Swap only while the puck **ability is active**. Whether the ability is already active while the puck is only in hand (before aiming or the throw) is not read. If it is not, the original swap works with the puck in hand today, and the fallback ("choose with the swap key while the puck is in hand") would remove it without saying so. Change: stage 0 also records whether the swap starts when pressed with the puck in hand but before aiming.
8. **Gamepad schemes join the two actions.** READ bundle 59153 and 59334: in some schemes one gamepad button sends `DualityEquipment` on press and `UseDualitySwap` on a quick release (also 58739). There, the "second puck press" would also send a swap. The owner plays on keyboard, as far as the notes say, so this is not a block, but section 6 should say the control is meant for keyboard schemes only.
9. **A pass term with no reader.** Stage 2's "the HUD's active body is not null" is held in the HUD's script store (183400-183408). No route from a probe to that store is named, and I did not find one. Name the route in stage 0, or drop the term.
10. **Two-body places in the game's own script the design does not list** (they do not block stages 1-4; they belong under "Not in these stages"):
    - the combat report: two tabs and `AvatarStates[0]`/`[1]`; a third body's damage is never shown, and the tab index is 1 for any body that is not the first (90339-90362);
    - the placement map: `worldPositionValidForAvatar[0]`/`[1]` (124097);
    - the "on your Spectre" abilities: the other body is the next one, or the active one (17681, 17694, 22400). From the third body they act on the active body, not on the next one.
11. **The bridge's selection write is a hand copy of half of the game's routine.** I found no setter for the next body: in script only `UpdateNextAvatarState` exists, and the symbol table names none. So the write is new design, not a stand-in for the server's work, and it repeats by hand the stores at 0x31c53cf-0x31c5424, including two "change marks" whose meaning is NOT READ. That is acceptable only as the owner's question 1. The question should say plainly that it is a copy of the game's own store, not a call to it, and stage 3 should name what the two marks are before the routine is written.
12. **The bridge itself.** READ `tools/LocalRangeBridge.cpp` 528-549: `weaponpresentationstatus` stops counting at two and passes with three, so step 38 cannot show a third body whose weapon is not bound. Weapons are bound for every body that exists at `restoreweapons` (750-762), with room for 256, so a third body made at round start would be covered (INFERRED). A body made later (the fallback route, a respawn) would not be. The step table has room for 48 steps (`lifeSteps[48]`): 40 now, plus the three new optional steps, fits. I found no other two-body array in `tools/Local*.h`. The two-element arrays in `LocalOverlapIdentity.h` hold two classes, not two bodies.

### What I did not establish

- The range Blueprint's own values for the two numbers, and whether the game state copies the number from the game mode after `InitGame`.
- Which routines call 0x31c51d0 at 0x319388a, 0x3198960 and 0x31c03cf, and what 0x31c56b0 is.
- Whether `Entry_1.IS_CLIENT` is true in standalone.
- The input defaults in F13.
- Whether the dummy really gets a third body (point 1 is inferred, not measured).

### Key bindings and saved settings

Nothing in the design changes a binding or a saved setting. All its presses go by action name, and its new steps bind and consume nothing (READ, section 6). The launcher switch and the bridge's opt-in word touch neither. The runner's own copy-and-restore of the input settings is not new here.
