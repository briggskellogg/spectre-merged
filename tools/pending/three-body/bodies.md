# Three bodies: how the game decides how many bodies a player has, makes them, and tells them apart (December 9, read only, nothing run)

Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. Image = `runtime/client-image.bin`, read with `tools/image-dis.py`. Marks: READ (file and line, or image address), MEASURED (log file), INFERRED (from what). Our own setup steps and the bridge are covered by the sibling note `ours.md`; the puck and swap paths in detail by `puck-swap.md`. This note is about the game's own code.

## Short answer

- The number of bodies is a game-mode setting, `MaxAvatarsPerPlayer` (and `InitialAvatarsPerPlayer`), held natively. The running range reports 2 (MEASURED). The game mode's native `InitGame` reads both from the map URL options, so `?MaxAvatarsPerPlayer=3` on the travel URL is the original game's own way to ask for a different number (INFERRED from the disassembly; never tried).
- Making a body is native (`SpawnRemainingAvatars...` → `SpawnAvatarsForPlayer` → `SpawnUnpossessedPawnAtTransform`). The script's follow-up work (default items, initial weapon, ability and inventory resets, inactive-body effect) loops over all avatar states and would serve a third body as it is. The loadout, the HUD's player store, the scoreboard, the combat report and the shop assume two.
- "The other body" is chosen in one place: the native `PlayerState.GetNextUncontrolledAvatar()` (and `...AvatarState()`), used by the swap, the puck throw, the redeploy and every ability that acts on the other body. With three bodies they would all get one body back; which one, and whether it rotates, is not established. The native swap `TryPossessOtherPawn()` takes no target at all.
- A body the player is not in keeps simulating (it falls and settles) and has no input; it stands (MEASURED and INFERRED in `agent/DRIVING-BODIES.md`).

## 1. The number

### Where the value lives

- `SpawnAvatarsForPlayer(OwningPlayer, NumAvatarsToSpawn)` is declared `BlueprintNativeEvent` (READ bundle 7842-7846 on the deathmatch mode). The deathmatch override loops `NumAvatarsToSpawn` times over `FindPlayerStart` + `SpawnUnpossessedPawnAtTransform` (READ 7680-7686).
- The range mode `JS_ShootingRangeGameMode extends JS_MatchGameMode` (READ 51795) overrides it (READ 51880-51886): it computes `AvatarsToSpawn = 1` for an AI controller but passes the unchanged `NumAvatarsToSpawn` to `super` (dead clamp, as `agent/SECOND-TEAM.md` 46 already says). `JS_MatchGameMode` has no override (READ: only two definitions in the whole bundle, 7680 and 51880), so the range's `super` is the native implementation.
- No script line calls `SpawnAvatarsForPlayer` (READ: grep finds only the two definitions). The script calls the native `SpawnRemainingAvatars()` and `SpawnRemainingAvatarsForPlayer(controller)` instead: `startRound` 50369, `initializePlayerPostRespawn` 50399, `HandleStartingNewPlayer` for a reconnecting player 49967, deathmatch `K2_OnRestartPlayer` 7761 (all READ). The count passed down is therefore computed natively (INFERRED: "remaining" = maximum minus existing; not read).
- The script never sets `MaxAvatarsPerPlayer` or `InitialAvatarsPerPlayer` for the range. The only assignments in the bundle are in the sponsor-select mode's constructor (both 0, READ 52007, 52009; that block sets `DefaultPragmaModeConfig = 'SponsorSelect'`, 51996). The range constructor sets neither (READ 51795-51809). So the range's values are a native or Blueprint default of `BP_ShootingRangeGameMode_C`; no file here shows them (READ: no config or asset under `runtime/inspected-assets` names them).
- The script readers of the number are all on the game state, `GetMaxAvatarsPerPlayer()`: `setInitialPlayerLoadout` 80596 (with three asserts 80607-80609), `ScriptHUD.isReadyToShowSponsorSelect` 100921, analytics `IncludePlayerSpending` 204827 (assert) (all READ). Nothing in the script reads the game mode's two fields.

### Measured value

- MEASURED `logs/feel-ver60-server-collect.json`: mode `BP_ShootingRangeGameMode_C`, state `BP_ShootingRangeGameState_C`, `"maxAvatarsPerPlayer":2`; local player `"avatarStates":2,"validAvatarStates":2,"bodies":2`; `"recycleAvatars":true,"tearOffOnDeath":false`.
- MEASURED `logs/feel-codexmatch1204c-script-3-match-load-watch.json`: the defusal match mode also reports `"max-avatars-per-player":2`.
- Not measured anywhere: the game mode's own `MaxAvatarsPerPlayer` and `InitialAvatarsPerPlayer` in the range.

### The native option reader (image)

- The wide strings `InitialAvatarsPerPlayer` and `MaxAvatarsPerPlayer` sit at image 0x766ef60 and 0x766ef90, next to `MinPlayers`, `MaxNumTeams`, `MaxBots`, `Bot %d` and `Team_` (READ, image bytes 0x766ef00-0x766f000).
- One function references them: it starts at 0x314c0e0 (READ, prologue at 0x314c0e0-0x314c0ef). It calls a parent routine first (0x314c108 `call 0x588d1a0`), then for each option builds the option name, parses it out of the options string (`call 0x58a1310`), and, if the result is not empty, converts it to an integer (`call [rip+...]` at 0x314c1ad) and stores it. Before parsing it loads the current value as the default. Stores: `MaxAvatarsPerPlayer` → `this+0x3d0` (0x314c175 load, 0x314c1d5 store); `InitialAvatarsPerPlayer` → `this+0x3d4` (0x314c245, 0x314c29e); an 11-character option (`MinPlayers`, INFERRED from its length) → `this+0x3c0` (0x314c30c, 0x314c365) (all READ). The parameters are (this, map name, options), so this is the game mode's `InitGame` (INFERRED from the shape: parent call first, options in the third argument, the same as `K2_InitGame(MapName, Options)` in the script, 51813).
- Therefore the original game takes `?MaxAvatarsPerPlayer=N` and `?InitialAvatarsPerPlayer=N` from the travel URL (INFERRED). The bridge builds the range URL itself, `/Game/Maps/Production/ShootingRange/ShootingRange_P` plus optional `?listen` (READ `tools/LocalRangeBridge.cpp` 826-833). Appending an option there would be a change to the bridge (a shared file: patch only, and the option must be harmless if the game ignores it).
- Not established: how the game state's `GetMaxAvatarsPerPlayer()` gets its value (copied from the game mode at `InitGameState`, or its own default); whether avatar states are created up to the maximum when the player state is made, or one per spawned pawn. One hint: the range dummy has two avatar states but one pawn (MEASURED per `agent/SECOND-TEAM.md` 44-45, `logs/feel-ver57b-scene.json`), so avatar states are not made one per pawn, at least for the dummy (INFERRED).

### What a read-only probe must read in the running range

1. `gm.MaxAvatarsPerPlayer`, `gm.InitialAvatarsPerPlayer` (reflected names; offsets 0x3d0 and 0x3d4 INFERRED above), `gm.bCanRecycleExistingAvatars`.
2. `gs.GetMaxAvatarsPerPlayer()`.
3. `ps.GetAvatarStates().length`, `ps.getValidAvatarStates().length`, `ps.getAvatarPawns().length`, `ps.GetPrimaryAvatarStateHandle().AvatarHandle`, each avatar state's `getAvatarId()`, pawn, `IsAvatarStateActive()`.
4. `ps.GetNextUncontrolledAvatar()` and `ps.GetNextUncontrolledAvatarState()` twice in a row (does a read move anything).
5. `ps.InitialLoadoutState.AvatarPrimaryWeapons.length`.
6. The same for the dummy's player state.
A second, separate run (needs the owner's go-ahead and a bridge patch): travel with `?MaxAvatarsPerPlayer=3` and read 1-6 again.

## 2. The making

### What the game does for each body (script side)

| Step | Where (READ) | Per body or fixed two | With a third body |
|---|---|---|---|
| Spawn each pawn | native `SpawnUnpossessedPawnAtTransform`, deathmatch loop 7680-7686 | loop over the count | works if the count says 3 (INFERRED) |
| Spawn inventory classes | `JS_MatchGameMode.BP_GetPlayerSpawnInventory` 51271-51276 → `PlayerState.GetSpawnInventory` 80941-80953 (sponsor's `GrantedItemClasses`); range returns empty for bots 51826-51833 | per avatar state | works |
| Grant default items and equip | `initializePlayerSpawnInventory` 50562-50569: `GrantDefaultItems()` + `EquipInitialWeapon()` for every avatar state | per avatar state | works; the puck is among the default items INFERRED (slot 32 equipped on the other body by the swap, 19580-19581); which list holds it is native, not read |
| Reset inventory, abilities, attributes | 50834-50855, `resetPlayerAttributes` 50862-50864 | per avatar state | works |
| Inactive-body effect | `JS_SpectreAvatarState.OnAvatarStateActivated/Deactivated` 78033-78042 | per avatar state | works |
| Sponsor items | `InitializeAvatarInventoryBySponsor` 78043 on | per avatar state | works |
| Range cheats | `EnableDemigod` 51860-51869, unlimited health and armour on every avatar state at match start | per avatar state, but only at match start | a body made later does not get the tags (INFERRED: it runs once from `K2_OnHandleMatchHasStarted` 51820-51825) |
| Initial loadout | `setInitialPlayerLoadout` 80586-80614, from `OnRep_AvatarStates` 80615-80624 | returns early if fewer than `GetMaxAvatarsPerPlayer()`; asserts the arrays have exactly that length | with max 2 and three bodies: the three asserts throw (`assert` throws an `Error`, READ 196682-196686) and `InitialLoadoutState` is not updated. With max 3: works |
| HUD player store | `PlayerDataStore` constructor 183324-183337: one avatar store per `playerState.AvatarStates`, built when the player state is created (`AddCallback_PlayerStateCreated` → `_PlayerStateReady`, 204556-204558; subscriber 183239-183240) | built once | a body added after the player state exists is never added (READ: `avatarStates.set` only at 183332 and 181577; no subscriber to `AddCallback_AvatarStateCreated`, 204443). Switching into it sets the HUD's `activeAvatar` to null (READ 183400-183408) |
| HUD "second body" | `get secondaryAvatar()` = the first avatar store that is not the primary (READ 183570-183572); used by the buy menu and armour readouts (117034-117037, 118444-118446, 121035, 123729) | fixed two | picks the first other one; the third is never shown |
| Scoreboard row | `FirstCharacter` index 0, `SecondCharacter` index 1 (READ 99661-99667) | fixed two | third not shown |
| Combat report | tabs for `AvatarStates[0]` and `[1]` (READ 90338-90362) | fixed two | third not shown |
| Portrait | finds the index of the avatar state, asserts found (READ 191140-191153) | general | works |
| Sponsor-select readiness | `valid avatar states < GetMaxAvatarsPerPlayer()` (READ 100921) | count | works if the maximum matches |

### Asking for one more after the two exist

- The script cannot call `SpawnRemainingAvatarsForPlayer` usefully while the maximum is 2: "remaining" would be zero (INFERRED from the name; native not read).
- `gm.SpawnAvatarsForPlayer(pc, 1)` is reflected and callable from script (it is a `UFUNCTION`, READ 51938-51942), and its own loop spawns one more pawn (READ 7680-7686 for the shape). What the native `SpawnUnpossessedPawnAtTransform` does when the player already has as many avatar states as the maximum (makes a third avatar state, reuses one, or refuses) is not established.
- What would object afterwards, in the game's own rules: the three loadout asserts (80607-80609) and the analytics assert (204827) if the maximum stays 2; the HUD store built without the third (above); the shop's weapon purchase uses `avatarStates[0]` and `[1]` only (43590-43596) and its refund uses `AvatarPrimaryWeapons[0]` and `[1]` (44376-44379) (the range gives maximum money and the shop's split logic is two-body; INFERRED that buying for the third body is not handled). No fixed-length native array was found; not established.
- Therefore the cleaner original route is to set the number before the player is made (the URL option above), so that the game's own `SpawnRemainingAvatars` at round start makes three and every "max" reader agrees. This is INFERRED and the first thing to measure.

## 3. Telling them apart

All "other body" choices go through the native `GetNextUncontrolledAvatar()` / `GetNextUncontrolledAvatarState()` (`SpectrePlayerState`, `logs/native-symbols.tsv` line 2462, thunk 0x36d6c60 → 0x31c5140, READ). Its body reads a sub-object at `PlayerState+0xaf8` (0x31bbc30, READ) and checks the result is a player pawn and alive-ish (0x31c5173-0x31c51b6, READ); how it orders three bodies was not read to the end. The native swap `TryPossessOtherPawn()` takes no argument (parms size 1, the bool return, native-symbols line 2571) and its thunk dispatches through an indirect table (0x35c6940, READ); its choice is not established.

| Line (READ) | What | With three bodies |
|---|---|---|
| 19700, 19709 `Swap_FinishTransfer` | swap target = `GetNextUncontrolledAvatar()` at activation | one fixed target; no way to pick |
| 19618 `tryPossess` | native `TryPossessOtherPawn()` with no target; script then treats `TargetNextPawn` as the new body | if native picks a different body than 19709, the two disagree (INFERRED) |
| 19600 | teleport branch uses `GetNextUncontrolledAvatar()` again | same as above |
| 19857 `JS_SwapBlendParams.K2_CanActivateAbility` | swap allowed only if next body alive | checks one body only |
| 19839 | cooldown over all `getAvatarPawns()` | works |
| 16727-16731 `JSGA_RedeployThrow.K2_CanActivateAbility` | puck allowed if `NumAvatarStatesAlive() > 1` and next body alive and not blocked | checks one body |
| 16190, 41961 prediction line and valid end | uses next body | one body |
| 68176-68177 `RedeployThrow_Projectile.OnExplode`, 68228 `isRedeployValid` | redeploy target = next body; then native `LibDuality.SpawnRedeployDiscForPlayer(playerState, ...)` with no body argument (68200) | one fixed body. But the disc's own `StartPawnRedeploy(redeployPawn, speed)` takes the body (42285-42294) |
| 20378 `SpectreThrow_SendEvent` | thrown utility event to other avatar state | one body |
| 34579, 34661 `RedeployPuck` | counts pawns; on exit calls `TryPossessOtherPawn()` | as swap |
| 81068-81080 `ShouldForcePossessOtherPawn` | death: force possession if next body dead or missing | looks at one body |
| 80674-80687 `HandleAvatarDeath` | active vs inactive body death | works |
| 50381-50390 `respawnPlayer` | respawn only when `NumAvatarStatesAlive() == 0` | works |
| 50516-50520 round start vision hooks, 50551, 50965 kill notices | active pawn + next body | the third is left out |
| 81009 `OtherAvatarHasBomb` | bomb on the other body | checks one body |
| 17681, 17694 Adrena-Link (`GA_Soldier_Adrenaline`) | buff the other body | first other one |
| 24643-24879 Dual Amp (`GA_Reflection`, name from `tools/pending/abilities2/placed-and-targeted.md` 255) | teleport to and watch the other body; 24793 adds a death listener on `GetNextUncontrolledAvatar().OnPawnDeath` with no null check | first other one; throws if none |
| 22400 `GA_Kit8_Primary` aura | attach aura to other body | first other one |
| 490, 515 Aggro Overclock; 832-1193 Prepared Wall; 2354-2422 Sky Smoke; 2851 Smoker passive (no null check); 12458-12541 clone passive; 13034, 13073 Vision Blocker; 1727, 1813 RC car; 32680 Siphon; 35995, 36137 Pulse Scanner; 93620 ability widget | "on Spectre" uses act on the next body | first other one |
| 62632, 62649 teleport vent | special case when only one alive | works |
| 66012, 66035 tutorial teleporters | move the other body along | the third stays behind |
| 66673 minimap footsteps | other body | first other one |
| 43518-43531 shop commit | two players committing to one buy (players, not bodies) | not a body question |
| 43590-43596, 44376-44379 shop split and refund | `[0]` and `[1]` | third ignored |
| 90338-90362, 99661-99667, 183570 | combat report, scoreboard, HUD second body | third not shown |
| 80596-80609, 204827, 100921 | count must equal the maximum | assert unless the maximum is 3 |

Summary: nothing in the script indexes a third body by number, and nothing loops "for the other body" over all bodies; it always asks the native selector for one. With three bodies, swap, puck, redeploy, death and the two-body abilities would all act on whichever body the native selector returns, and the player could not choose. The original has no answer for choosing between two others; that is the new design the owner allowed. The disc's `StartPawnRedeploy(pawn, ...)` and the swap's `TargetNextPawn` field are places where a body can be named; the native `TryPossessOtherPawn()` is not.

## 4. A body the player is not in

From `agent/DRIVING-BODIES.md` 85-116 (their marks kept):
- Input lives on the controller (`FixedTickInputComponent` +0x888); each pawn has only a proxy (+0x410) that points to it while possessed (READ there).
- MEASURED (`logs/range-setup-result.txt` steps 1 and 30): the unpossessed body has `input "null"`, fixed-tick authority, alive; its height changed 438.0 → 418.3, so its movement simulation runs (it settles under gravity) without input. MEASURED `groups=26 inputs=1` in `logs/range-bridge.log`: one input in the world.
- It stands: no walking, firing or turning by itself (INFERRED there). The script tells the bodies apart for input by `pawn.FixedTickInputProxy.FixedTickInput` (bundle 19555-19556, READ).
- Giving it input: three routes, none tried (the game's AI controller, a second input object, the input-stream player); route 1 recommended, P0 probe drafted, not run.
- Added here: the inactive body carries the avatar state's `InactiveAvatarEffectClass` effect while inactive (READ 78033-78042). Who ticks it: its own fixed-tick group (INFERRED from the 26 groups and the measured fall).

## Not established

1. The range game mode's own `MaxAvatarsPerPlayer` / `InitialAvatarsPerPlayer` values; how the game state's maximum is filled.
2. That the URL option is honoured in this client and what the game does with 3 (never run).
3. Who creates avatar states and when (player state creation or pawn spawn).
4. How the native `GetNextUncontrolledAvatar` orders three bodies; what the native `TryPossessOtherPawn` picks.
5. What native `SpawnUnpossessedPawnAtTransform` does past the maximum.
6. Which native list gives the puck item; whether a third body gets it.
7. Whether a thrown script assert from `OnRep_AvatarStates` stops anything beyond that call.
