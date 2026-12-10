# Three bodies: the puck, the redeploy and the swap (research note, December 9; nothing run)

Read only. Nothing was started, no existing file was changed, no git command that changes anything was run.
Marks: READ = seen in a file or the client image at the place named; MEASURED = from a log; INFERRED = reasoned, with the source said.
Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. "Image" = the saved client image read with `tools/image-dis.py`.

## The short answer

- **Everything in script that means "the other body" asks one native question: `playerState.GetNextUncontrolledAvatar()`.** The puck ability's permission, its path preview, the projectile's landing check, the swap's target, the HUD countdown, and both of our stand-ins all call it (READ, list below).
- **The redeploy can be given a body through its own parameter.** The disc's `StartPawnRedeploy(redeployPawn, speed)` takes the body; from there the disc's own state machine and `TryDeployPawnToLocation` act on `PawnToRedeploy` (READ 42285-42294, 42349-42358). The only place that chooses the body is the server-only `LibDuality.SpawnRedeployDiscForPlayer`. Its shipped body is `assert(false)` (READ 70483-70488), and our stand-in `mod/restore-local-puck.js` replaces it. **So choosing the body there is in our own stand-in already.**
- **The swap can be given a target for everything except the possession.** `USwapSM.TargetNextPawn` is chosen in script on activation (READ 19709). The camera, the effects, the cue and the "equip the puck" request all read it. But the possession itself is the native `playerState.TryPossessOtherPawn()`, which has no parameter (READ 19618; `logs/native-symbols.tsv`: TryPossessOtherPawn, parms size 1, which is the bool result only). The prep-phase teleport path also re-asks `GetNextUncontrolledAvatar()` (READ 19600). **The choice of the body that is possessed is made in native code.**
- INFERRED from the disassembly, not proven: native `GetNextUncontrolledAvatar` (image 0x31c5140) reads one stored slot, and does not search. It takes the player state's state object (0x31bbc30 on `[ps+0xaf8]`), then that object's `+0x108` (an avatar state), then the avatar state's `+0x838` (its pawn), with a class check and a death check. The active-avatar slot of the same object is `+0x110` (READ in `tools/pending/death/kill-server-half.md` 358). **I did not find who writes `+0x108`.** If the game keeps "the next body" in that slot, setting it to the selected body would make every original reader follow, including the native possession. That is the lever to research next; it is not established.

## 1. The throw and the redeploy, step by step

| # | Step | Where | Body chosen here? |
|---|---|---|---|
| 1 | Puck key `DualityEquipment` (default V, READ `Config/DefaultInput.ini` 181) → native `SpectrePlayerPawn.OnDualityEquipment` (image 0x36c84d0) → equip-by-slot (0x32db3c0 with slot 0x20 = 32, index 0) → native equip routine 0x32d5ef0 | READ image | no |
| 2 | Ability `JSGA_RedeployThrow` may activate: `K2_CanActivateAbility` needs no live redeploy disc, more than one live avatar, and `GetNextUncontrolledAvatar()` alive and without the Ethereal or PlantingBomb tags | READ 16722-16736 | **yes (check only): GetNextUncontrolledAvatar** |
| 3 | `RedeployThrowProjectileSM`: `Equipping` (16086-16117), then `Targeting` (16250-16270: AbilityConfirm → Release, AbilityCancel → cancel). The attached puck mesh in the hand is `abilityProps.ProjectileMesh` (16563-16568) | READ | no |
| 4 | Targeting's path preview: duration and minimap line for `GetNextUncontrolledAvatar()`; `playerState.RedeploySM.UpdateRedeployDuration` | READ 16187-16210 | **yes (preview): GetNextUncontrolledAvatar** |
| 5 | Release → `RT_ProjectileThrowState`: spawns `JS_RedeployThrow_Projectile` (GAP_RedeployThrowProjectile), sets its team, `Shoot(...)` | READ 16395-16449 | no |
| 6 | Projectile `ReceiveBeginPlay`: `playerState.SetActiveRedeployActor(this)`; trail `SetColorParameter('Color', LibScript.GetAbilityTeamColor(ownerTeam))` | READ 68109-68136 | no |
| 7 | Projectile `OnExplode`: landing point by `GetNearestValidSpawnLocation`; `pawnToRedeploy = GetNextUncontrolledAvatar()` if alive; `isRedeployValid` (`CanPawnTeleportToLocation`); then `LibDuality.SpawnRedeployDiscForPlayer(ps, sourceItem, discClass, location, speed)`. **The body is not passed on.** | READ 68160-68209, 68222-68236 | **yes (validation only)** |
| 8 | `LibDuality.SpawnRedeployDiscForPlayer`: shipped body is `assert(false); return null` (server-only) | READ 70483-70488 | (server's choice, lost) |
| 8' | Our stand-in `mod/restore-local-puck.js` 10-45: `target = ps.GetNextUncontrolledAvatar()` (22), checks it is alive and can teleport (23), spawns the disc with the game's `LibSpectre.SpectreSpawnActor` (26-27), sets `PawnDeployLocation` (33) and `ps.SetActiveRedeployActor(disc)` (34), then calls `disc.StartPawnRedeploy(target, speed)` (37). It admits only `RedeployBehavior` 0 (21) | READ | **yes: our stand-in names the body** |
| 9 | Disc `StartPawnRedeploy(redeployPawn, scale)`: `PawnToRedeploy = redeployPawn`; activates `RedeployDiscStateMachine` 'Deploy' | READ 42285-42294 | takes the body as a parameter |
| 10 | Disc `DeployState`: Ethereal tag on `PawnToRedeploy`, path visibility, duration (42077-42125); at the end `ValidatePawnDeployLocation(PawnToRedeploy, …)` → RecallSucceeded/Failed (42142-42151) | READ | uses the field |
| 11 | `OnRedeploySuccess`: `TryDeployPawnToLocation(PawnToRedeploy, PawnDeployLocation, [this])`, completion sound, `ps.RecordRedeploy`, `OnRedeployFinished` | READ 42348-42372 | uses the field |
| 12 | Player `RedeployStateMachine` (one per player state): ActiveRedeployActor, Throwing/Targeting/Deploying/Traveling, `IsRedeployInProgress`, `SetSwapPending` | READ 77632-77791 | no; one redeploy per player at a time |

What our two steps supply today (READ):
- `mod/restore-local-puck.js`: the lost server factory (step 8'). It names the body with `ps.GetNextUncontrolledAvatar()`.
- `mod/restore-local-swap-queue.js`: the lost authority-side resume of `SwapRecallQueued`. When the recall ends, it takes `ps.GetNextUncontrolledAvatar()` (29) and cancels unless that is `sm.TargetNextPawn` (32). It refreshes `TargetLocation`/`TargetRotation` (35-36) and calls the original `transitionTo('StartTransfer')` (37). It throws unless there are exactly two bodies (15) and two swap abilities (43). **With three bodies this step fails as written.** It is in the range setup, so the owner's rule that an optional step must never fail the setup applies to whatever replaces it.

What a choice of body needs in the puck path (INFERRED from the rows above):
- In our stand-in, `target` at `restore-local-puck.js` 22 can be the selected body. Every step after it is the game's own, because the body travels as `StartPawnRedeploy`'s parameter.
- Steps 2, 4 and 7 still check `GetNextUncontrolledAvatar()`, not the selected body. If those two differ:
  - the permission and the landing check judge the wrong body: a throw for a live selected body is refused when the "next" body is dead or Ethereal;
  - the preview line and its duration are drawn for the wrong body;
  - the HUD countdown follows the wrong body (93620).
  - Unless the native "next" slot is made to equal the selected body, those three are not fully the original's behaviour for the selected body.
- Only one puck can fly or redeploy per player at a time (READ 16723, 16733: `GetRedeployDisc(playerState)` and `IsRedeployInProgress`). That holds with three bodies too.

## 2. The swap, step by step

| # | Step | Where | Target |
|---|---|---|---|
| 1 | `UseDualitySwap` (default X, READ DefaultInput.ini 180) activates `GA_Swap` → `USwapSM.onActivateStateMachine`: `TargetNextPawn = getOwnerPlayerState().GetNextUncontrolledAvatar()`, `TargetLocation/Rotation` from it | READ 19703-19718 | **chosen here, in script, into a field** |
| 1b | `USwapSM.onConfigure`: `terminateStateMachineWhenDestroying(GetNextUncontrolledAvatar())` | READ 19696-19701 | asks again |
| 2 | While a redeploy is running: `SwapCooldownQueued` → `SwapRecallQueued` (19112-19125). This waits; on a second X it exits with the "queue disabled" sound (19144-19200). The server's resume is our `restore-local-swap-queue.js` | READ | field kept |
| 3 | `Swap_TransferGroup.onConfigure`: `setupTransition(ps, ownerPawn, getTargetNextPawn())`, camera path; X → teleport wish (prep phase only); **DualityEquipment during the transfer sets `bDoesPlayerWantToEquipPuck`** | READ 19237-19262 | field |
| 4 | `Swap_StartTransfer`: electricity cue on the target, `AvatarState.SetQueuedForActivation(true)`, swap gameplay effects on both bodies, mid-timer → FinishTransfer | READ 19435-19493 | field |
| 5 | `Swap_FinishTransfer.onEnterState`: view target blend to `getTargetNextPawn()` (`SpectreSetViewTargetWithBlend 'Duality Swap'`, 19732-19737); if the puck was requested, `target.EquipItemBySlot(32)` | READ 19543-19584 | field |
| 6 | `tryPossess`: `playerState.TryPossessOtherPawn()` (native, no parameter); then re-equip, crouch, `onSwapSuccess(target, old)`, `GameplayEvents.HandlePlayerSwap` | READ 19595-19640 | **native picks** |
| 6' | Teleport path (prep phase only, `isTeleportEnabled` = `IsInPrepPhase`, 19719-19721): `onSwapSuccess(ownerPawn, GetNextUncontrolledAvatar())` | READ 19598-19602 | asks again |
| 7 | Screen effect: `JS_PostProcessCameraModifier` (PP_Duality_Swap); our `mod/restore-local-screen-effects.js` only stops a null material override being added each frame (9-16) | READ | none |
| 8 | Player state `OnPossessOtherPawn(OldPawn, NewPawn)` event (script: moves MotionSensor, authority only) | READ 81090-81098 | none |

Answer to "can the target be handed to the game's own routines":
- **Redeploy: yes**, through `StartPawnRedeploy`'s parameter (READ). The choice sits in our server stand-in, where new design ("which teammate") is allowed.
- **Swap: only partly.** `TargetNextPawn` is a plain script field (UPROPERTY, READ 19739, 19773). Steps 3-5 would follow it if it were set after activation. `restore-local-swap-queue.js` already writes sibling fields of the same machine. But step 6 possesses whatever the native code takes as "the other pawn". INFERRED from the shape of `GetNextUncontrolledAvatar` (one stored slot, see the top): with three bodies, possession goes to that slot's body, whatever `TargetNextPawn` says. A camera that blends to one body while the player possesses another is a breakage to avoid.
- The way that keeps every routine the game's own: the game's own "next uncontrolled avatar" must equal the selected body. **NOT ESTABLISHED: what writes that slot, and when (possession? death? the swap?), and whether it is a fixed-tick state that rolls back.** Next reading: the native writers of `[[ps+0xaf8]+0x108]`. Start from `TryPossessOtherPawn`'s native body (its `native-symbols` entry 0x35c6940 lands mid-function, so the thunk was not resolved) and from the active-avatar routine 0x31c51d0, which writes `+0x110` and walks the avatar list `ps+0xa80` (count `+0xa88`) (READ `tools/pending/death/kill-server-half.md` 358).
- If the game writes that slot only in native code, two options must be laid before the owner; I am not choosing:
  - (a) the bridge sets that heap slot to the selected body before the swap or throw. This is a heap write, which the rules allow, but it stands in for client logic and not for the server's;
  - (b) accept that the swap goes to the "next" body and make the puck selection steer only the redeploy.

## 3. The prototype of November 2 (`mod/squad-pucks.js`, `mod/setup-squad.js` 100-135)

Recreations under the owner's rules (READ):
- `squad-pucks.js` 71-93 replaces `SpawnRedeployDiscForPlayer` with an immediate `TryDeployPawnToLocation` teleport. It spawns a disc only as a token, with `PawnToRedeploy` set by hand, `RedeployStatus = 1` and `SetLifeSpan(1)` (87-91). That skips the disc's own Deploy state machine, the travel time, the Ethereal tag, the effects and the completion sound. Today's `restore-local-puck.js` does it the game's way through `StartPawnRedeploy`.
- `squad-pucks.js` 9, 20, 65: the puck's own material is **replaced** by `/Game/Shared/MaterialInstances/MI_Unlit`, and only its `Emissive Color` is set (53, 66). That is replacement, not a tint.
- `setup-squad.js` 104-133, `switchTo`: `pc.Possess`, `ps.ActiveAvatar =` by hand, a hand-made `OnActiveAvatarChanged.Broadcast`, `CurrentViewTarget`, store writes and `EnableInput`, with the original swap blocked (the record `runtime/archive/SPECTRE-MERGED-three-body-20261102.md` line 9). This recreates the swap.
- `squad-pucks.js` 17-18: puck items given by `SpawnActorFromClass` plus `TryReplaceItemAtSlotIndex`, for a body that lacked one.
- Its own HUD panel (28-48) and fixed keys (R to change colour, X to cycle: the archive record's `LOCAL-PLAY` lines 26-27). The R key is the owner's reload key; it was read as a fixed key outside the owner's bindings.

Calls that are the game's own and could serve (READ):
- `NiagaraTrail.SetColorParameter('Color', …)` on the flying puck (`squad-pucks.js` 68). This is the very parameter the original sets on the same component (bundle 68129). **The best piece of the prototype.**
- `CreateDynamicMaterialInstance` on the item mesh (20). The original's own tint pattern makes the dynamic instance with the mesh's own material as parent: the RC car, `CreateDynamicMaterialInstance(this, CarBody.GetMaterial(0))` then `SetVectorParameterValue("Color", …)` (bundle 5514-5516). Used that way, with the puck's own material in place of `MI_Unlit`, it would be a tint.
- `ps.GetActiveRedeployActor()` to find the flying puck (57, 73). The original projectile registers itself there at BeginPlay (bundle 68122).
- `LibDuality.TryDeployPawnToLocation`: the original disc's own final call (42358), but only inside the disc's state machine.
- `SpectreSetViewTargetWithBlend`: the swap's own camera call (19736), but only inside the swap.
- MEASURED in the archive record (a table written by the agent of that time, not a log file): all six thrower→target pairs landed and moved the selected body, and a puck in flight kept its target when the selection changed (`runtime/archive/SPECTRE-MERGED-three-body-20261102.md`, "Puck routing" and "Flight target" rows).

## 4. Colour

The original colours by team relative to the viewer, not per body (READ):
- `LibScript.GetAbilityTeamColor(actorTeam, forcedFriendlyColor)` returns `forcedFriendlyColor` for the viewer's own team if one is given. Otherwise it returns `USpectreFunctionLibrary.GetRelativeTeamColorFor(GWorld, TeamColor.World, actorTeam)` (71361-71368).
- Its users set a material vector `"Color"` or `"TeamColor"` (5516, 6713, 7293, 7296), or a Niagara colour `'Color'` (7173, 67957, 68017, 68129).
- A per-body yellow/blue/red has no original answer. It is new design, which the owner's rules allow.

| Thing | What it is (READ) | What carries colour today | Tint lever |
|---|---|---|---|
| Puck in hand | `BP_RedeployThrow_Equipment_C` with `ItemMesh`, a `NiagaraSystem` component, and BeginEquip timelines (`logs/range-objects-codexmatch1203k.tsv`, members of the class and its CDO). During the throw the ability attaches `abilityProps.ProjectileMesh` with the ink asset `UseInkAssetMesh` (bundle 16563-16568) | no script colour code found | dynamic instance of the mesh's own material, parameter name NOT READ |
| Flying puck | `GAP_RedeployThrowProjectile_C`: `Mesh`, `Projectile Trail` (Niagara), `TeamAlignment`. The Blueprint has **"Event Update Team Visuals"** bound to `TeamAlignment.TeamNumChanged` (same tsv) | trail `'Color'` = team colour at BeginPlay (68129); the mesh probably by the Blueprint's team event (graph NOT READ) | trail: `SetColorParameter('Color', …)`, the original's own parameter. Mesh: own-material dynamic instance |
| Landed disc | `AC_DualityRedeployDisc_C`: `PuckStaticMesh`, `DiscParticleSystem`, `ColumnParticleSystem`, `SpawnFXNiagaraSystem`, `PathNiagaraSystem`, spline meshes; functions `SetDeployedPawnMaterialsVectorParameter/ScalarParameter`, `SetDeployedPawnInk` (same tsv) | Blueprint, NOT READ. Script sets no colour on the disc (no material or colour call in 41990-42720) | NOT READ |
| Travelling body | `MI_Duality_Recall_Traveler_Cloud`, `NS_Duality_Recall_Puck` (`logs/range-objects.tsv`) | the disc's `SetDeployedPawnMaterials*` | NOT READ |
| Path preview / minimap | minimap line `SetColor(FLinearColor.CYAN.alpha(0.75))` | fixed cyan (16752 for the puck ability; the same call at 42456) | — |
| HUD | `JS_RedeployEquipmentWidget` 92586, `JS_RedeployCountdownWidget` 93385 (reads `GetNextUncontrolledAvatar`, 93620), `JS_RedeployStatusWidget` 96718; icons `SpectrePuckIcon_Left/Right` | NOT READ | |

The puck's own assets, loaded in the range (READ `logs/range-objects.tsv`):
- mesh `/Game/Gameplay/Duality/Base/Meshes/SK_DualityPuck` (with `_InkData` and a physics asset);
- materials `/Game/Gameplay/Duality/Base/Materials/MI_DualityPuck_Body` and `MI_DualityPuck_Body_2`;
- textures `T_DualityPuck_BCL`, `T_DualityPuck_BCL_02`, `T_DualityPuck_LightMasks`, `T_DualityPuck_FXMasks`, `T_Puck_Center_Mask`;
- material function `/Game/Shared/MaterialFunctions/MF_Puck_Electric`.

INFERRED from the names only: two body material instances may mean two material slots (the two shell halves?), and the light, FX and centre masks suggest separately masked glowing parts (the core). That would fit the owner's pictures in `scout.md` 38-46, but **the parameter names of these materials are NOT READ**. No material asset is in `runtime/inspected-assets`; only the script bundle is.

Timing hazard: the original sets the team colour at BeginPlay and again on every `TeamNumChanged` (the Blueprint event). The ability sets the team right after the spawn (`SetTeamNumForActor`, 16440). A tint must therefore come after both, or it is overwritten. INFERRED; to measure.

## 5. Choosing the colour without a new binding

How input reaches script (READ):
- State-machine `InputOperation.onInputPressed(name, owner, fn, autoConsume = false)` binds by action name. It consumes only when `autoConsume` is true (73377-73390).
- `LibSpectreGameplay.IsPlayerActionHeld(pawn, name)` reads an action's held state without binding or consuming (used at 10751, 13306, 19560, and elsewhere). A setup step outside a state machine can poll it each tick and act on the press edge.
- Action names (READ DefaultInput.ini; the owner's own keys may differ and are not read):
  - puck `DualityEquipment` (V);
  - swap `UseDualitySwap` (X);
  - `Fire` and `AbilityConfirm` (left mouse);
  - `AltFire` and `AbilityCancel` (right mouse);
  - `NextWeapon` and `PrevWeapon` (wheel).
- All of these are in `BufferActions` (301-325). INFERRED: a press may be replayed after a block ends.

What each choice takes away:
- **Second press of the puck key while the puck is in hand** (the scout's proposal). The key reaches native `OnDualityEquipment` → equip slot 32 (READ image 0x36c84d0, 0x32db3c0). **What the native equip does when the puck is already in hand is NOT READ** (0x32d5ef0, 2768 bytes, with encoded strings) and has not been measured. The item-switch runs had no puck-then-puck case (`mod/probe/item-switch.js` 33-38 patterns; `logs/feel-codexcontrols1205l-script-7-item-switch-collect.json`). If the native code puts the puck away, the targeting group ends the ability when the item's state changes (READ 16159-16162), so the colour would change as the puck goes away. Also, during a swap transfer this key means "take the puck out in the new body" (READ 19253-19256, 19580-19582); an observer must ignore it while `GA_Swap` is active. **Takes away:** nothing if the second press does nothing in the original; the put-away if it does. Measure first.
- **The swap key while the puck is in hand.** The puck ability blocks abilities tagged Swap while active (`BlockAbilitiesWithTag … Ability.Swap`, READ 16675). INFERRED from that tag: X does nothing in the original while the puck is held, so this press would be free. Risks: input buffering might replay the X as a swap once the puck ability ends (INFERRED from `BufferActions`, to measure). It also gives the swap key two meanings. **Takes away:** nothing known, if the buffered replay does not happen.
- **Right mouse (`AbilityCancel`).** While targeting it cancels the throw (READ 16264-16266). **Takes away:** the original way to put the puck away without throwing. Not recommended.
- **Wheel (`NextWeapon`/`PrevWeapon`).** A native item switch. INFERRED: with the puck in hand it changes the item, which ends or cancels the puck ability (16101-16104, 16159-16162). **Takes away:** scrolling away from the puck.
- **Left mouse.** The throw itself (16257-16262). Not available.

My order (proposal, not the owner's): first measure what a second V press does in the original. If it does nothing, it is the cleanest choice, as scout.md proposes. If it puts the puck away, the swap key while the puck is held comes next, once the buffered replay is measured.

## What I could not establish

1. Who writes the native "next uncontrolled avatar" slot (`[[ps+0xaf8]+0x108]`, inferred), when, and how it behaves with three avatar states.
2. `TryPossessOtherPawn`'s native body (the thunk was not resolved), so how possession picks its pawn.
3. What a second puck-key press does in the original (native equip routine 0x32d5ef0, not read; never measured).
4. Whether a buffered X press made while the puck is held is replayed as a swap afterwards.
5. The parameter names of `MI_DualityPuck_Body`, `MI_DualityPuck_Body_2` and `MF_Puck_Electric`; what the projectile Blueprint's "Update Team Visuals" and the disc Blueprint set; whether the item mesh in hand uses the same materials.
6. Whether the Niagara systems of the item in hand and of the disc expose a `Color` user parameter (only the projectile trail's `'Color'` is READ).
