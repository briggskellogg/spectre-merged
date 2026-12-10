# Three bodies in the practice range, three coloured pucks: first scouting (December 9, nothing run)

## The owner's words

- December 9, in chat: "And I think its time to get 3 characters in the practice range with 3 colored pucks: blue puck - controls beta; yellow puck - controls alpha (main character); red puck - controls omega. Kind of like Protal or Portal 2 you can switch between these pucks."
- November 26, in chat: "Ultimate goal is a 3v3 setting where you can have 3 pucks, 1 red (omega), 1 blue (beta), and one yellow (alpha) and you can switch between 2 (because if you are using 1 character you cant use their puck) and its ready to go to have me on a map by myself commanding these guys around and tossing pucks and all it needs is an elevenagent or something baked in."

So: Alpha is yellow and the main character, Beta is blue, Omega is red. In one body the player holds the other two bodies' pucks and switches between those two; a thrown puck moves the body of its colour; the player can switch into either.

## What exists already (READ, December 9)

1. A three-body prototype of November 2 on the old foundation (bridge v15, the "offlineclient" route, a scripted input adapter and scripted damage), later set aside when the work restarted as a recovery of the original range. Its files are still tracked: `mod/setup-squad.js`, `mod/squad-pucks.js`, `mod/squad-labels.js`, `mod/local-armory.js`, `mod/local-controls.js`, `mod/local-combat.js`; its record is `runtime/archive/SPECTRE-MERGED-three-body-20261102.md` (git-ignored). What it did:
   - third body: spawned a second controller of the dummy's controller class, let the game mode's `RestartPlayer` make a full player pawn for it, then moved that avatar into the local player's state by hand (`AvatarStates` arrays, `SetOwner`, HUD stores) (`mod/setup-squad.js` 51-91);
   - switching: `pc.Possess(target)` plus hand-made broadcasts and view target calls (`mod/setup-squad.js` 104-133), the original swap ability blocked;
   - pucks: a key cycled the selected teammate; the held puck and the projectile were given the material `MI_Unlit` with an `Emissive Color` (`mod/squad-pucks.js` 7-9, 20, 53, 64-68); the server's `LibDuality.SpawnRedeployDiscForPlayer` was REPLACED by a script function that teleports the selected body with `TryDeployPawnToLocation` (`mod/squad-pucks.js` 71-93).
   Under the owner's rule (recover, never recreate) the adoption by hand, the possession by hand and the replaced redeploy are recreations. They show what is reachable from script; they are not the way to build it now.
2. The game's own script takes the number of bodies per player as a setting of the game mode (bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`):
   - `SpawnAvatarsForPlayer(OwningPlayer, NumAvatarsToSpawn)` loops over the number and calls `SpawnUnpossessedPawnAtTransform` for each (bundle 7680-7685); the range's game mode `JS_ShootingRangeGameMode` overrides it (51880-51886; it computes a clamp for AI controllers and then passes the unclamped number on);
   - the base game mode has `MaxAvatarsPerPlayer` and `InitialAvatarsPerPlayer` (defaults 0 in script, 52007-52009; the real values come from the Blueprint or native side, NOT READ yet);
   - the game state answers `GetMaxAvatarsPerPlayer()`; the loadout state's arrays are sized by it (80596-80609), the purchase menu waits for that many avatar states (100921), the spending statistics assert it (204827).
   Who calls `SpawnAvatarsForPlayer`, with which number, and when (native; NOT READ yet).
3. `agent/SQUAD-SOCKET.md` (November 26): the agent socket's rules exist; "How a third body is created" and "Which teammate a thrown puck is for" are listed there as not decided. `agent/DRIVING-BODIES.md` (November 29): how a body the player is not in could be given input.
4. Places in today's setup that assume exactly two bodies (first grep, not complete): `mod/recovery-status.js` 32, `mod/restore-local-siphon-wave.js` 286.

## Proposed default for the controls (my proposal, not the owner's words; no key binding is changed)

- In each body the player holds two pucks, the colours of the other two bodies. The puck key takes the puck in hand as today; pressing the puck key again while the puck is in hand changes its colour to the other teammate. The throw is the original throw; where it lands, the body of that colour is redeployed by the game's own redeploy.
- The swap key switches into the body whose colour is selected, by the game's own swap.
- The puck in hand, the flying puck and its trail carry the colour, on the puck's own model and material.

## Questions for the research round

1. Where the range gets its number of bodies (Blueprint default of the range's game mode, native reader), who spawns them and when; whether three can be asked for before the player's bodies are made, or one more asked for afterwards through `SpawnAvatarsForPlayer`, and what the game then does by itself for the third (inventory, loadout arrays, HUD stores, puck item).
2. Everything in the game's script and in the native swap and redeploy paths that picks "the other body" out of two, and what it does with three.
3. The puck's own material and trail: which parameters carry a colour.
4. Everything in our setup steps and in the bridge that is installed per body or assumes two.

## The owner's pictures of the three pucks (December 9, later the same day)

The owner sent three pictures with the words "Here is what the 3 pucks should look like." They are kept as `tools/pending/three-body/reference/puck-blue.webp`, `puck-red.webp` and `puck-yellow.webp`. Each shows the same puck in one colourway:

- one half of the shell painted in the body's colour (blue, red, yellow), with two black clamps on its edge and a chevron-and-bar marking: white on the blue and on the red puck, black on the yellow one;
- the core in the middle: a black frame around a square that glows in the body's colour, with four short glowing bars around it, held by a bracket in the body's colour;
- the other half of the shell matte black, with a thin trim in the body's colour along its outer edge.

What follows for the colour work (my reading, not the owner's words): a puck's colour is not one tint over the whole model. Four things carry it: the painted half, the glowing core, the bracket and trim, and the colour of the marking; the black half stays black. Whether the game's own puck model and material have these as separate parts or parameters is NOT READ yet, and the puck in hand, the flying puck and the landed disc may each differ. If the game's material offers only one colour parameter, the pictures cannot be met by a parameter alone, and the options (the game's own texture slots, further material instances) must be laid before the owner. Whether the pictures show the game's own puck model or a new shape has to be checked against a picture of the puck in the running game before anything is promised.
