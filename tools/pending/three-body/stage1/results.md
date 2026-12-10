# Three bodies, stage 1: the other agent's version, one session. Results.

Session `threebody1`, 2026-12-09, 20:28:52 to 20:32:11, started as a process of its own, build v68, the launcher's `-ThreeBodies` route exactly as the other agent left it in the live folder. Terms: `terms.md` as committed in `a1a452a` before the start. Everything below is MEASURED in this session's files under `logs/` (`threebody1-readings.txt`, `feel-threebody1-*.json`, `shot-threebody1-<nnn>.png`, `launcher-threebody1.txt`, `range-bridge-threebody1.txt`) unless marked.

## Judged by the letter

**Outcome A**: the launcher said "Three-body Practice ready" (76 s after the start), the facts probe counts three bodies and `GetMaxAvatarsPerPlayer()` 3. The reader's exit code is 1 for one marked line: after the puck throw no landed disc was seen (below). 73 counted readings ok, 1 ERROR, 0 missing.

| must hold | result |
|---|---|
| the runner patch went in for this session only and came out | met: "runner patch taken out; tools\run-hands-off-session.ps1 is byte for byte as before the session" (SHA-256 a1a74a32... before and after); `git apply -R --check` refuses afterwards |
| the two-body batch did not run | met (no `rangebatch`, `logs\range-setup-result.txt` not written) |
| the session ended as others do | met ("completed with the game still running", "closed by this runner", runner exit 0) |
| the owner's key bindings and saved settings | met twice: the runner's "saved settings unchanged"; SHA-256 lists of the 23 files identical before and after |
| pictures folder | met (0 before, 0 after) |

## What it shows

1. **The game makes three bodies when asked through its own options.** Travel with `MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3` (the game's own `OpenLevel` from script): the mode's options string is `?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3`, its two numbers are 3 and 3, the game state says 3 both ways. The player has 3 valid avatar states with 3 pawns (avatar ids 1, 2, 3; the first is primary and in control), the stored loadout arrays have length 3, 3, 3, the HUD store has 3 avatar stores for the local player.
2. **Each body is equipped.** Read for all three (one after another in control): a pistol, a knife, a puck and the kit's equipment.
3. **Where they stand.** Body 0 at (910, -10050, 90); body 1 at (730, -10210, 308); body 2 at (806, -10210, 308): the third stands 76 cm beside the second. The second body's place is the same as in the ordinary two-body range (`threebody0`, script 1). Both waiting bodies are 218 cm higher than the body in control; whether that is the range's own spot for a waiting body or a body left hanging is not established.
4. **The game's own ring.** Three presses of the swap action: bodies in control 0, 1, 2, 0; each press possessed the body that the game's `GetNextUncontrolledAvatar()` named before it; the next body after each: 1, 2, 0, 1. This is the rule READ from the image (`../stage0/results.md`), now measured.
5. **The dummy** has 3 avatar states and still 1 pawn (ids 4, 5, 6; only 4 has a pawn); its stored loadout arrays stay 0, 0, 0. Four player pawns in the world. Nothing stopped on it in this session.
6. **The other agent's setup completed with three bodies** on its step-by-step route: swap queue `bodies: 3`, no errors, readiness `{"ready":true,"avatars":3}`. `localpresentation` and `restoreweapons` were each sent once and accepted. The pistol is drawn in the hand of each body in the pictures.
7. **What that route leaves out** (bridge log of the run): no change of frame pacing, no frame-rate cap, no death presentation at range setup. These are the three things only the batch does. So on this route the game runs on the old pacing.
8. **The other agent's labels and colours.** Its presentation reports `visibleLabels: 2`, `tintedSlots: 0`, `trail: false`, `puckBadge: false`, no error. The pictures show two text lines top left ("BODY Alpha / PUCK Beta", after each swap "BODY Beta / PUCK Omega", "BODY Omega / PUCK Alpha") and a label over a body and over the puck in the hand. The puck's shell is the game's green in every picture: nothing was tinted (it found no parameter to set, as `threebody0` predicts). The trail's colour changed during the flight from the game's (0.2, 3.102, 10) to its own blue (0.025, 0.24, 1).
9. **The puck throw: no landed disc, no body moved.** The runner's puck stage threw from the spawn point down the range; the flight was seen at 4.2 s; no `AC_DualityRedeployDisc_C` appeared in the 12.5 s the watch still ran; no body moved more than 50 cm; no redeploy actor afterwards. The same happened in `threebody0` with two bodies (first pass), while the throw of the gate stage, a short one onto the floor, gave a disc and a redeploy. So this is not a three-body matter. Whether the original refuses a landing there or the thrown puck is lost in our build is not established: it joins the thrown-object measurements of the ability work.

## Not shown by this session

- The batch route with three bodies (the forty steps run in the game, frame pacing, cap, death presentation).
- The choice between the two other bodies: not built in this version; the puck and the swap follow the ring.
- A kit change, an ability, a death, leaving and re-entering with three bodies.
- Whether the labels are readable and placed well: for the owner to judge in play.

## What follows

1. The third body comes from the game's own setting; no body is made by hand. What is missing for the owner's build is the same travel on the batch route: the bridge's range command with the two options appended on a word of its own (a bridge build from the sources of v68 plus that one change).
2. The guards the other agent rewrote to take the number of bodies from the game (six step files) are now measured in both modes: two bodies (`threebody0`, forty steps twice) and three (this session, on the step route).
3. The choice and the key as in `../stage0/results.md`; the paint as there.
