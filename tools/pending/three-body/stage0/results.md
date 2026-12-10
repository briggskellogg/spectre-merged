# Three bodies, stage 0: the reading run. Results.

Session `threebody0`, 2026-12-09, 20:06:30 to 20:11:42, started as a process of its own (no time cap), build v68, the owner's forty setup steps. Terms: `terms.md` as committed in `df94697` before the start. Everything below is MEASURED in this session's files under `logs/` (`threebody0-readings.txt` is the reader's output; `feel-threebody0-script-<n>-*.json` the replies; `shot-threebody0-<nnn>.png` the pictures) unless marked READ (from the saved client image or the script bundle) or INFERRED.

## The session, judged by the letter

| term | result |
|---|---|
| build v68, forty steps in the game | met ("40 setup steps ran in-game in 313 ms") |
| second range entry | met |
| every setup step ok | met (40 of 40, last line of each) |
| fresh copy of the saved settings before the start | met (23 files, `runtime\player-settings\2026-12-09-2006-before-threebody0`) |
| key bindings and saved settings as before | met twice: the runner's "saved settings unchanged", and the SHA-256 lists before and after identical (23 files, both key files named) |
| pictures folder as before | met (0 files before, 0 after) |
| session ended as others do | met ("completed with the game still running", "closed by this runner") |
| the keys probe left nothing behind | met (see reading 7) |
| the reader's exit code | **1**: two lines marked `!!` (below). 187 readings ok, 3 null, 1 ERROR, 0 missing |

The two marked lines:

1. `hud.store-kind` is `function`; the terms made `object` a condition. By the letter that reading is an ERROR. The counts read through the same route are there (2 avatar stores for the local player, active body id 1, primary body id 1, 2 player stores, 4 avatar stores in all), so the store was reached and the term's expected kind was wrong, not the route.
2. The wide look for a member that holds the next body (`slots`) was cut by its own bound: 342 members read, 40 objects entered one level down, 30 objects handed out by engine getters **not entered** (their names are in `feel-threebody0-script-43-three-body-facts-slots.json`, `slots.holders-not-read`). "No member holds the next body" is therefore established for what was read only.

The window guard reports the test window in the foreground for 0 ms.

## What each reading shows

**1. The numbers.** Game mode `BP_ShootingRangeGameMode_C`: `MaxAvatarsPerPlayer` 2, `InitialAvatarsPerPlayer` 2, `bCanRecycleExistingAvatars` true, options string empty. Game state `GetMaxAvatarsPerPlayer()` 2, the same through the script's own reader. Identical at the second range entry. Setup step 2 of the second entry answered at world time 0.0167 s with 2 bodies.

**2. The player's bodies.** Two avatar states, in the order [primary and in control, the other]. `GetNextUncontrolledAvatar()` gives the other body, twice in one call and again 2,249 ms later. After the gate stage's swap the body in control is index 1 and the next body is index 0. On the player state, `GetNextUncontrolledAvatar`, `UpdateNextAvatarState` (asked by its plain name; the engine's spelling is `^AAqBwsayfLe23kD2XAve35B0k`), `TryPossessOtherPawn` and `SetActiveRedeployActor` are functions. No member named `NextAvatarState`, `NextUncontrolledAvatar`, `NextAvatar` or `NextUncontrolledAvatarState` exists. `ActiveAvatar` and the list of avatar states are engine accessors whose descriptors have a setter. Of 710 member names, 255 are engine getters and none is a getter written in script (so `Function.prototype.toString` does tell the engine's getters). Among the 342 members read, the only ones whose value **is** the next body are the list's own entry and `Children[...]`; no number member equals its avatar id. **No slot that script could set was found** (with the limit of marked line 2).

**3. The dummy.** One other player state, a bot: 2 avatar states, 1 pawn (alive, not hidden), its second body has no pawn. Primary avatar id 3, primary and active index 0. Its stored loadout arrays have length 0, 0, 0; the record built now has 2, 2, 2. Three player pawns in the world.

**4. Loadout and HUD.** The player's stored loadout arrays: 2, 2, 2. HUD counts as in marked line 1. The game's team colour function for the owner's team (team 0): (0, 0.296, 1, 1). Client flag true.

**5. The puck's look.**

| where | class | mesh, slots | what carries colour |
|---|---|---|---|
| in the hand | `BP_RedeployThrow_Equipment_C` | `ItemMesh` = `SK_DualityPuck`; slot 0 `MI_DualityPuck_Body`, slot 1 `MI_DualityPuck_Body_2`. In the first range entry both were dynamic instances overriding only `Clone Filter Weight` 0, `ClippingEnable` 0, `ClippingPoint`, `ClippingNormal`; in the second entry the plain instances | one effect, `NS_Duality_Recall_Puck`: `Color` (0, 0.294, 1, 1); user parameters `Color`, `Thickness`, `Rate` |
| in flight | `GAP_RedeployThrowProjectile_C` | `Mesh` = `SM_DualityPuck`; slot 0 `MI_DualityPuck_Body_2`, slot 1 `MI_DualityPuck_Body`, both plain | trail `NS_ProjectileTrail`: `Color` (0.2, 3.102, 10, 1), one value for the whole flight; `bShowProjectileTrail` **false**, client flag true; user parameters `Alpha`, `DepthTestWeight`, `Electricity Texture Offset`, `IsPuck`, `Lifetime`, `Width`, `Color`, `Rate` |
| landed | `AC_DualityRedeployDisc_C` | `PuckStaticMesh` = `SM_DualityPuck`; two dynamic instances (parents `Body_2`, `Body`) overriding `Erosion Min` 0 and `Emissive Color` (0.5, 3.313, 10, 1) | `NS_Duality_Recall_Path` and `NS_Duality_Recall_Spawn`: `Color` (0, 0.296, 1, 1) |

Material chain: `MI_DualityPuck_Body` and `MI_DualityPuck_Body_2` → `MI_Spectre_Weapon_Master` → `M_Spectre_Weapon_Master`. `Body` overrides scalars `Emiss Max` 1, `Emiss Min` -1, `Emiss Multiply` 5, `Emiss Pulse Freq` 2, `Glare Noise Scale` 0.045, `Glare Sheer Tiling` 4, `Glare Threshold` 0.379, vectors `Highlight` (0.156, 0.153, 0.125), `Glare Sheen Color` (0.402, 0.246, 0.078), textures `Base Color + Linework` = `T_DualityPuck_BCL`, `Light Masks` = `T_DualityPuck_LightMasks`, `FX Masks` = `T_DualityPuck_FXMasks`. `Body_2` overrides `Point Light Radius` 7, `Point Light Weight` 0.3, `Point Light Position`, and the texture `Base Color + Linework` = `T_DualityPuck_BCL_02`. **No instance has a colour parameter for the painted shell: the paint is in the two base-colour textures.** (Parameters of the base material that no instance overrides cannot be listed from script; left out by the terms.)

Because `bShowProjectileTrail` is false, the script's own colouring of the trail (bundle 68109 to 68133) does not run for the puck; the trail has a colour all the same (INFERRED: set by the projectile's own blueprint, "Event Update Team Visuals").

The landed disc was seen in the second pass only (gate stage). In the first pass the puck was thrown from the spawn point down the range; the flight was seen at 4.2 s and **no landed disc appeared** in the 11.6 s the watch still ran, and the body in control and the next body were unchanged afterwards. Open: whether that is the game (no landing there) or our stand-in for the redeploy.

**6. Pictures.** 37 asked, 37 files. What they show (a person's judgement, mine): the puck in this build has the shape of the owner's three reference pictures. The marked half (chevron and bar, two dark clamps) is **olive green** with gold trim, the other half **dark green**, the square core dark; the glow on the landed puck, the trail and the effects are blue. The reference pictures show the same puck with the marked half blue, red or yellow, the other half matte black with a trim in the colour, and the core glowing in the colour. So the owner's three pucks are a new paint on the game's puck, and the game's own blue is only in the glow and the effects. Sheets: made with `tools/make-contact-sheet.ps1` from pictures 008, 010, 011 (hand), 014, 015, 033, 034 (flight), 035 to 037 (landed).

**7. The keys.** All conditions met: the run finished, three cases ran, each put back "as before", nothing left held, no swap left queued, the caps fit.

| question | answer |
|---|---|
| what a second press of the puck key does with the puck out | **nothing**: the puck stays in the hand, the puck ability stays active, the throw stays in `Targeting` |
| what puts the puck away | the cancel action |
| a swap pressed while the puck is coming to the hand (throw in `Equipping`, pressed before the aim) | the swap starts and the body changes (`StartTransfer`, `FinishTransfer`) |
| a swap pressed during the aim (`Targeting`) | the swap starts and the body changes |
| does `IsPlayerActionHeld` see an injected press | yes, for 150, 60 and 40 ms presses: first "held" 14 to 15 ms after the press, still "held" 3 to 4 timer ticks after the release (the probe's timer tick is 4 ms). Whether a short tap of the owner's own key is seen stays open, as the terms say |

## Read from the client image after the run: the game's rule for "the next body"

READ `python tools/image-dis.py fn 0x31c51d0` (the routine the script calls as `UpdateNextAvatarState`, bundle 34660) and `fn 0x31c5140` (`GetNextUncontrolledAvatar`).

- This is a second reading of what `../design.md` has as F2 and F4, made without looking at it first, and it agrees. The getter reads an avatar-state pointer at `[X + 0x108]`, X being what 0x31bbc30 returns for the player state (the object O at `[player state + 0xaf8]` or O's inner object `[O + 0x38]`). The refill writes the cell that `[O + 0x110]` points to and marks the change in two bytes first (`[[O + 0x118] + 0x98]` and `[[[O + 0x118] + 0x78] + 0x2212]`), 0x31c53cf to 0x31c5424. That the cell read and the cell written are one is INFERRED, as the design says (its point 1); a read-only print is planned to show it.
- The refill: only with authority; it empties the slot, finds the index of the body in control in the list (by avatar id, `+0x840`), then walks the list from the entry after it, wrapping, and takes the **first** entry whose pawn exists, is a player pawn, is not the body in control, is a live object and whose avatar state is not flagged by 0x3193cb0 (INFERRED: eliminated). It does not start from the slot's present value, so calling it again gives the same body.
- The getter reads the slot, returns that state's pawn (`+0x838`) if it is a player pawn and passes the same 0x3193cb0 test, else nothing. It does not search.

With three bodies the game's own ring is therefore: in the first body the next is the second, in the second the third, in the third the first. The game's routine can never give the other teammate.

## What this settles for the design (`../design.md`)

1. **The key (stage 4).** The owner's word of 2026-12-09, 20:08: "i think you can use the same key to pull out your puck to cycle through the different 2 colors of pucks." The second press has no function in the original, so the cycle takes nothing away. Cancel keeps putting the puck away, the swap key keeps working with the puck out.
2. **The choice (stage 3).** No script slot was found, so the design's second route stands: one operation "choose the other teammate" that puts the chosen body's avatar state into the game's own slot with the game's own two change marks, refused during a swap and a redeploy. The game's refill then keeps running as it does (after every redeploy and from its native callers) and puts the ring's body back; the choice is the player's until then. Before it is built: the 30 objects the wide look did not enter are read (a script route would need no bridge change), and whether the object O (or its inner object) is one script can reach.
3. **Colour (stages 5 and 6).** Present and settable by name: `Color` on four effects (in the hand, the trail, the path, the spawn), `Emissive Color` on the landed puck's two instances. Not present: any colour parameter for the paint. The owner's pictures need new paint textures for the two halves. Proposed route, every step with the engine's own routines and nothing of the game's files touched: read the two paint textures out of the running game (drawn to a render target and exported), repaint them outside the game (blue, red, yellow marked half; black other half with a trim in the colour), load the repainted files at setup (the engine's file import) and set them as `Base Color + Linework` on dynamic instances, the game's own tint idiom (bundle 5514 to 5516). Not established: whether the script layer reaches those engine routines; that is one reading run.
4. **The third body (stage 1).** The mode's two numbers are 2 and 2 and its options string is empty today. Whether the client honours `MaxAvatarsPerPlayer=3` is what session `threebody1` asks.
5. **Two-body guards.** The owner's two-body game with the other agent's changed step files: setup twice, puck throw, leave, re-entry, the gate's redeploy and swap, and four swaps of the keys part all ran in this session. Not exercised: a kit change, Siphon Wave, the sponsor re-grant.

## Open after this run

- The 30 unread objects of the wide look.
- No landed disc after the throw from the spawn point (first pass).
- The dummy's second body has no pawn (as before; the design's point 1 about the dummy with three bodies stands).
- The HUD store's kind is `function`: the terms of later stages must not require `object`.
- Parameters of the base material that no instance overrides; the count of team-change events on the projectile; the owner's own key press: left out by the terms, still open.
