# Session matchplay2: the attack side again, the view read from the pawn, the pistol cure by a standing Role 2, three shots, walking to the bomb and into site A, and (only when the options hold) the round after

Written before the generator and before any run. Judged by the letter. One unattended session, one launch, ending by the
runner's close of the test game. It runs on the staged test build v82 (`runtime/native/build-v82.json`; the launch target
stays v68) on Greenbelt_P with the Defusal mode. It is started only on the owner's go-ahead; one go-ahead covers one
launch.

- `run-matchplay2.cmd`, made by `make_matchplay2_cmd.py` (`--check` compares and writes nothing). The stage list is
  `PLAN` in `tools/read-matchplay2.py`; the reader reads the session.

**No dry run.** This round has no dry run: nothing here has been run, in the game or as a stand-in command. The offline
proof is `node tools/test-match-play-2.cjs` (a stand-in of the engine objects; it proves the scripts' logic only), the
generator's `--check`, `git apply --check` of the session patch, and the reader's rehearsals on stand-in folders. The
first launch is the first time any of this meets the game.

Labels: READ (file and line), MEASURED (a result file), INFERRED (from what). Bundle lines are those of
`runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`.

## Why this session

`matchplay1` (MEASURED `logs/matchplay1-readings.txt`) planted at site A after 4,763 ms of the held plant input, but its
view part did not run: the probe read the control rotation from the player controller, which the script layer refuses
("function is not defined on type 'BP_SpectrePlayerController_C'"). Its one shot did no damage with the aim never read
back. Its three quick cures did not bring the low pistol up in the pictures. This session:

1. reads the view from the pawn (`Pawn.GetControlRotation()`, the game's own form at bundle 82344, 82355, 82451, 82629);
2. tries the cure the lead chose: Role 2 left standing, then the recorded roles back, judged by fixed numbers;
3. shoots three times with the aim read back;
4. walks onto the bomb and into site A where it can;
5. watches the bots after the plant;
6. asks for many rounds, and only when they read back as honoured lets round 0 end by the fuse and reads round 1's
   preparation (the bodies, the start-up sent again, the bots, the view, the bomb, the money).

## What the session never does

- **Never opens the buy menu or the sponsor menu.** Their exit path calls `SaveIfDirty`, which would write the owner's
  saved settings. No stage names a buy, sponsor or puck word; the generator refuses one.
- **Never throws the puck** (the shipped spawner throws on a map without a stand-in: studies c-check).
- **Never writes the owner's saved settings, key bindings or Engine.ini.** The runner and the command list the saved
  settings before and after; the command keeps a fresh copy before the run.
- **Never reaches the match end.** At most one round ends (round 0, by the fuse, only when honoured). The match end needs
  a team at the score goal with the lead (bundle 50186-50202) or no new round allowed (50320-50338); one round gives one
  point (`BombExplodePoints = 1`, bundle 49065, 49248). The late rule below leaves at 2 points.
- **No range-only step and no role step in the start-up.** `configure-local-range.js` and `match-role.js` are never sent.
- **Nothing writes the avatar count after the load.** Nothing is destroyed. No bot is removed.

## What the session changes (each said in its reply)

1. **The travel** (`mod/probe/match-play-2.js`, word `travel-rounds99-Greenbelt_P`): one call
   `LibGameplay.OpenLevel(GWorld, /Game/Maps/Production/Greenbelt/Greenbelt_P, true,
   game=<BP_DefusalGameMode_C>?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3?MaxRoundsPerRole=99?MaxRoundsPerMatch=99)`.
   The call form, the level, the mode and the avatar options are matchplay1's (MEASURED). `MaxRoundsPerRole` as a travel
   option is MEASURED honoured in matchfacts1 (value 1). The key `MaxRoundsPerMatch` has never been sent (READ: the game
   mode reads both keys with `GetIntOption`, bundle 49807-49808; 99 and 99 are the original's long-running Defusal values,
   bundle 49372-49373).
2. **The score-goal stand-in** (word `goal-99`), while the match waits to start, in memory: `TeamScoreGoal = 99` on the
   game mode, then on the game state. For each: first the field form (bundle 49375: `this.MatchScoreGoal.TeamScoreGoal =
   99`), read back; only if that does not read 99, the whole-struct form (bundle 49823: `SpectreGS.MatchScoreGoal =
   this.MatchScoreGoal`), read back. There is no option for it (READ d-check: the only options read are the two above).
   Not undone: the runner closes the test game. In this session it is not needed for safety (one round gives one point
   against a goal of 8, bundle 49059); it is the stand-in a later practice match would need, tried here.
3. **The admission** (`mod/candidate/match-admission-2.js`, word `admit-bots1`), as matchplay1: `MaxBots = 1` read back,
   then `MinPlayers = 1`. MEASURED in matchplay1: one enemy, no team mate.
4. **The bots stopped** (`mod/candidate/match-bots.js`), as matchplay1 at round 0's states 3 and 4 (`stop-b3`,
   `stop-b4`), plus `stop-p1` only if a brain reads running after the plant, `stop-r1` at round 1's state 3 and `stop-r1z`
   just before the end. Each: `StopLogic('match-bots')` and `StopMovement()` on every AI controller. Left stopped.
5. **The start-up** as matchplay1 (bridge `recoverylocal`, `match-input-focus`, `match-native-local`,
   `match-input-preferences`, bridge `localpresentation`, bridge `restoreweapons`), and in part R the same six again in
   round 1 (the three scripts with the word `r1`, which they ignore, so that their replies have their own file names).
6. **The cures** (part C): Role 2 written on the controller and the three bodies, standing, then the recorded roles back.
7. **The trials' inputs**: through the engine's own test input (actions and axes by name; nothing reaches the operating
   system); each trial lets go of every input it still holds when it stops.
8. **Pictures** taken by the probe itself during the cures (`global.screenShots.take`, after the picture probe's word
   `follow-on`; `follow-off` after part C).

## The new call forms (each tried alone before any trial depends on it)

No earlier session has run these forms (MEASURED by the replies of matchplay1, matchside1, matchmove1, matchfacts1 and
abil1a where named). Each is tried in its own `try`, alone, and reported with its value or its error:

| Form | Where the game's own script uses it | Tried alone in | What depends on it |
|---|---|---|---|
| `gm.MatchScoreGoal` read (`.TeamScoreGoal`, `.TeamScoreGoalMinDelta`) | 50194, 50174 | `forms-wait` (waiting) | `goal-99`, O |
| `gs.MatchScoreGoal` read | 49822 (written there) | `forms-wait` | `goal-99`, O |
| `o.MatchScoreGoal.TeamScoreGoal = 99` (field write in place) | 49375 | `goal-99`, per object, read back | O |
| `o.MatchScoreGoal = g` (whole-struct write), only if the field write did not hold | 49823 | `goal-99`, per object, read back | O |
| `gs.GetTeamScore(team)` | 47459, 47463 | `forms-wait` | the late rule's score guard, O |
| `gm.GetMatchWinnerTeam()` | 50093, 50130 (defined 50186) | `forms-wait` | the late rule, O |
| `gm.canStartNewRound()` | 50097, 50249 (defined 50320) | `forms-wait` | a reading only |
| `gs.GetRoundResultReason()` | 49123, 50328 | `forms-wait` | a reading only (R) |
| `ps.GetMoney()` | 44739, 45165 (the game's bot loadout code) | `forms-wait`, again in `forms-pawn` | a reading only |
| the travel option `MaxRoundsPerMatch=99` | 49808 | T (`wait-read` reads it back) | O |
| `pawn.GetControlRotation()` | 82344, 82355, 82629 | `forms-pawn` (after the start-up) | V, C, E, the trials' stillness check |
| `pawn.GetActorEyesViewPoint()` | 82326, 916, 1010 and many more (read in the range by recovery-status, never on a map) | `forms-pawn` | a reading only |
| `PlayerCameraManager.ViewTarget.POV` | none found | `forms-pawn` | a reading only |
| `JS_ActivatedBomb.HasBombExploded()` | 39746 | `after5` (the first stage where a planted bomb can have exploded), in its own cell | a reading only |
| bridge `recoverylocal`, `localpresentation`, `restoreweapons` sent a second time in one world | (bridge, not the bundle; READ e-check: `installNativeLocal` returns early when installed, LocalRangeBridge.cpp 238-239) | R, each its own stage | R's second read |
| `match-input-focus`, `match-native-local`, `match-input-preferences` sent a second time in one world | (the candidates; `match-native-local.js` adds the view-target reason once per controller) | R, each its own stage | R's second read |

Forms this session does NOT use because the engine refuses them (the offline stand-in refuses them too):
`pc.GetControlRotation()` on the player controller (MEASURED matchplay1), `PlayerCameraManager.GetCameraRotation()`
(MEASURED `logs/feel-abil1a-script-16-ability-measure-run-collect-1.json`: "function is not defined on type
'BP_SpectreCameraManager_C'"), and a two-argument delegate `Add` with a closure (MEASURED store3: "Closures inherit 'this'
and do not support binding; use the 1-param version of .Add", `logs/feel-store3-script-11-three-body-store-install.json`;
this probe adds no delegate at all).

The camera is read as matchplay1 read it: the camera manager's `K2_GetActorLocation()` and `K2_GetActorRotation()`
(MEASURED to answer in matchplay1: yaw 0, place 64 cm above the body). The item's place in camera space is computed in
that frame, as matchplay1 did, so that the numbers compare with matchplay1's `[38.3, 17.1, -26.3]`.

## The late rule (every reply on the map from `facts-f1` on)

A reply answers `"late":true`, and the runner then runs no further stage, when any of these holds:

1. the match state is not `InProgress`;
2. the round is neither round 0 nor round 1;
3. a team's score (`GetTeamScore`) reads 2 or more;
4. the game mode's `GetMatchWinnerTeam()` reads a number other than -1;
5. in round 0:
   - state 5 while the options were not honoured (O), or state 5 seen before while they were not;
   - a state other than 3 or 4 (or 5 when honoured);
   - without a planted bomb: state 4 with fewer than 15 s of combat left;
   - with a planted bomb and the options NOT honoured: more than 28 s since the plant was first seen, or fewer than
     20 s of fuse left;
6. in round 1: the options not honoured; or a state above 4; or state 4 with fewer than 100 s left (at most 20 s
   into round 1's combat). Round 1's states 0 to 3 (before and in its preparation) are allowed.

The `until` words `round5` and `round1` answer `"done":true` when late, so the list stops at once.

With the options honoured and a bomb planted, nothing in round 0 ends the list before the round state 5: the fuse runs
out. READ: while a bomb is planted the combat timer cannot end the round (bundle 49194-49200); the fuse is
`BombExplodeSeconds = 50.0` (39527).

Without the options honoured, the plant rule is matchplay1's with the time widened from 11 s to 28 s so that the after-
plant reads (Q, W: about 21 s, INFERRED from matchplay1's stage times) fit; the fuse guard (under 20 s left, that is 30 s
after the plant) is unchanged. With the fuse at 50 s the runner's close comes about 29 s after the plant at most
(INFERRED from matchplay1: the close within about 1 s of the last stage), 21 s before the fuse ends.

## Part O: the options honoured

`rounds-check`, once, at round 0's state 3 (before the combat): honoured only when ALL of these read back:
`gm.MaxRoundsPerRole` 99, `gs.MaxRoundsPerRole` 99, `gm.MaxRoundsPerMatch` 99, `gs.MaxRoundsPerMatch` 99,
`gm.MatchScoreGoal.TeamScoreGoal` 99, `gs.MatchScoreGoal.TeamScoreGoal` 99, both team scores 0 (so the score guard
works), `GetMatchWinnerTeam()` -1, and the read made in state 3. The decision is kept for the world. Not honoured: part R
is skipped by its rule (`gate-rounds` answers `"skip-to":"r-end"`) and the late rule stops the list before a round can
end.

## Part C: the cure and what "holds" means (numbers fixed here)

Three trials in this order, stopping at the first that holds (`result-cure-*` answers `"skip-to":"cure-end"`):

1. `cure-250`: Role 2 on the controller and the three bodies, standing 250 ms, then the recorded roles back;
2. `cure-1000`: the same, standing 1,000 ms;
3. `cure-1000-equip`: Role 2 written; MeleeWeapon tapped at once and SecondaryWeapon tapped when another item is in hand;
   Role 2 kept until the pistol is back in hand (weapon state 4) and then 1,000 ms more, at most 4,000 ms in all; then
   the recorded roles back.

Reads (the item's place in camera space, the control rotation from the pawn, the camera, the roles):
- **before**: just before Role 2 is written;
- **reference**: 50 ms before the roles are put back, while Role 2 stands (the brief: "the item's place in camera space
  read at Role 2 standing is the reference"); in `cure-1000-equip`, when the 4,000 ms cap comes less than 1,000 ms after
  the pistol was back, the reference is read at the cap just before the put-back, still at Role 2; when the cap comes
  before the pistol is back, there is no reference and the cure does not hold (a reference is never read after the
  put-back: added by the independent check);
- **a**: 300 ms after the roles are back; then a turn (Turn axis 0.5 from 400 to 700 ms; if the control yaw moved under
  1 degree, TEST AID: the view written 10 degrees on);
- **b**: 1,100 ms after the roles are back; then MoveForward 1 from 1,200 to 2,200 ms;
- **c**: 2,700 ms after the roles are back (500 ms after the walk);
- **d**: 10,000 ms after the roles are back; then TEST AID: the view written back to where the cure began.

`HOLD_CM = 4.0`, `DIFF_CM = 4.0` (cm, straight-line distance between two places in camera space).

- **decided**: the reference lies more than `DIFF_CM` from the before place (Role 2 moved the item); otherwise the
  verdict is "not decided" and the cure does not hold (the next is tried);
- **holds**: decided, AND a, b, c and d each lie within `HOLD_CM` of the reference, AND at a and at d the controller,
  the held body and every body read Role 3 with the held body's `HasAuthority()` true, AND the recorded roles read back
  right after the put-back.

Pictures: a stage picture before each cure; the probe's own pictures during (with the reference), back (with a) and held
(with d).

What C would establish: whether the item's place set by a standing Role 2 stays through a turn, a walk and 10 s at
Role 3 with authority. What it would NOT establish: why the pistol sits low; that the place equals the range's (no range
reference is read); how long beyond 10 s it lasts (R reads it again in round 1).

## Part E: three shots

`shoot-3`: TEST AID the body moved 400 cm from the stopped enemy; TEST AID the view written at the enemy's chest, taken
as 35 cm above the enemy's actor place (INFERRED from matchplay1's camera 64 cm above the owner's actor place; not read
from the game); 350 ms later the aim read back from the pawn and the camera: the angle between the view and the direction
from the camera to the chest point (`AIM_DEG = 1`). Fire tapped (80 ms) at 1,500, 1,900 and 2,300 ms; health, armor,
the damage count and the clip read 350 ms after each.

The reading (never a failure): a hit registered; or, with the angle within 1 degree (from the pawn's control rotation;
the camera's when the pawn form fails) and no damage, **"hits do not register on a map"**; or no hit with the aim not
within 1 degree: nothing concluded. Nothing is cured in this session.

## Parts P and L: walking where it can be done

- `bomb-walk`: TEST AID placed 300 cm from the free bomb on the side of the owner's start (the held body's place read in
  `bodies-s1`), 90 cm above the bomb's place; TEST AID the view written to face the bomb; MoveForward held from 1,200 ms
  until the bomb is carried (read every 50 ms), at most to 2,700 ms. If not carried: TEST AID placed onto the bomb as in
  matchplay1, reads at 0.25, 0.5 and 1 s, then one Use tap. The reply says how it was carried.
- `site-walk`: TEST AID placed outside site A, 200 cm beyond the edge of its bounds (`LibSystem.GetActorBounds`, MEASURED
  in matchfacts1) on the side of the owner's start, 100 cm above the site's place; TEST AID the view written at the
  site's middle; MoveForward held from 1,200 ms until the body has been inside an objective zone for 600 ms, at most to
  4,200 ms. If not inside at 4,500 ms: TEST AID placed into the site as in matchplay1. The reply says how it got in.
- Then `equip-bomb`, `plant` (AuxiliaryWeapon held), `plant-fire` (only without a plant) as matchplay1.

## Part Q: the bots after the plant (a reading, not a pass criterion)

`bots-watch`: every bot's brain (`IsRunning`) and place every 500 ms for 10 s, beside the swaps (it presses nothing).
If no brain read running, `result-bots-watch` answers `"skip-to":"restop-end"`. Otherwise `match-bots.js stop-p1` and
`bots-travel` (every bot's place every 500 ms for 5 s).

## Part R: the round after (only by part O and a plant)

`gate-rounds` answers `"skip-to":"r-end"` (R: s) unless the options were honoured, a plant was seen, and it is round 0.
Then: `until round5` (at most 70 s): the fuse runs out; `after5` at state 5: the scores, the reason, the winner,
`canStartNewRound`, `HasBombExploded`, the bodies' health; `until round1` (at most 40 s) to round 1's state 3; then
`r1-read-a` (the bodies: how many, new or not, roles, authority, fixed-tick authority; the view and its distance from the
cure's reference; the bots; the money; the scores), `stop-r1`, the six start-up stages again, `r1-read-b` (the same reads
after the start-up), the bots read twice, `view-r1`, `turn-r1` (does the view hold across a round), `facts-r1` (the bomb on
the ground, the sites, the money, the scores, the options and the stand-in), `stop-r1z`.

What R would establish: what a new round does to the three bodies and the start-up, whether the bots must be stopped
again, whether the cure's place survives a round, where the bomb lies, what money comes. What it would NOT establish:
anything about a second round end; a round end without the fuse.

**A finished round may make the game write records.** At the round end the game runs `recordRoundWinnerAnalytics`
(bundle 49118 for Defusal) and the economy's round-end handling (18558-18587). Whether anything reaches the local
backend is not known (the database file lists cannot tell a match's writes from a login's: MEASURED matchplay1). The
command lists the database folder's file times before and after. The match end (stats, quests, awards, match history,
bundle 50127-50145) is never reached.

**The explosion.** READ: the bomb's Exploded state only broadcasts `OnBombExploded` in the script (39346-39356); whether
a blueprint listener harms the body left beside the bomb (the planting body) is not known. `after5` reads the bodies'
health; a death would be a reading (no death has been measured on a map).

## The test aids

A test aid is a call no player could make. Each is named in its reply under `testAids`, every entry beginning
`test-aid `, and the probe's `end` lists them all. They are in no start file.

- `pawn.K2_TeleportTo(place, rotation)` (the vent's player teleport, bundle 62669; MEASURED in matchplay1): E (400 cm from
  the enemy), P (300 cm from the bomb; onto it as the fallback), L (outside site A; into it as the fallback).
- `pc.SetControlRotation(rotation)` (bundle 82330, 82631; MEASURED to answer in matchplay1): V and C (10 degrees on when
  the Turn axis turned under 1 degree; the view put back), E (at the chest), P (at the bomb), L (at the site's middle).
- The Role writes of part C are the trial itself, not aids; each is recorded under the probe's `changes`.

## Every key or action the session presses (for the clip captions)

All through the engine's test input (`UMTInputBlueprintFunctionLibrary`, by action or axis name; nothing reaches the
operating system; none of the owner's key bindings is read or written):

- **Turn** axis 0.5 for 300 ms: `turn-v0`, each cure, `turn-r1`.
- **MoveForward** axis 1: 1 s in `turn-v0`, each cure and `turn-r1`; up to 1.5 s in `bomb-walk`; up to 3 s in `site-walk`.
- **MeleeWeapon**, then **SecondaryWeapon** (80 ms taps): `cure-1000-equip` only.
- **Fire** three 80 ms taps 400 ms apart: `shoot-3`. **Fire** held: `plant-fire` only (only if `plant` did not plant).
- **Use** one 80 ms tap: `bomb-walk`, only if the walk and the placement did not pick the bomb up.
- **AuxiliaryWeapon** one 80 ms tap: `equip-bomb`; held for the plant seconds + the remaining equip time + 1 s (at most
  9 s): `plant`.
- **UseDualitySwap** two 60 ms taps about 3 s apart: `swaps`.

The probe's own pictures (`global.screenShots.take`) and the picture stages press nothing.

## The parts

| Part | Stages | Would establish | Would NOT establish | Could fail falsely when |
|---|---|---|---|---|
| T | `wait-read` | the avatar number, the options and the rounds fields as the map holds them | that the bodies spawn | the probe reads before the player state exists |
| K | `forms-wait`, `forms-pawn` | which new forms the script layer answers on this map | what the values mean | a form refused (a reading; the parts that depend on it say so) |
| O | `goal-99`, `rounds-check` | the stand-in written and read back; the many-round decision | that the match would never end in a long practice | the field write and the struct write both fail (not honoured: R s) |
| A | `admit-bots1`, `until round3` | as matchplay1 | | as matchplay1 |
| F | `facts-f1` | as matchplay1, plus scores, money, the goal | | as matchplay1 |
| S | six start-up stages, `bodies-s1`, picture | as matchplay1 | | as matchplay1 |
| B | as matchplay1 | as matchplay1 | | as matchplay1 |
| V | `view-v0`, picture, `turn-v0`, picture, result | the view from the pawn before any cure; a turn and a walk | why the view is wrong | the Turn axis does nothing (the aid turns the view, said) |
| C | `follow-on`, up to three cures with a picture before each, `cure-end`, `follow-off` | which cure holds by the numbers | why | the item animates more than 4 cm through a walk though the pistol is up (holds N); the reference equals the before place (not decided) |
| E | `shoot-3`, picture, result | the aim read back and three shots' effect | a death (none is tried) | the teleport lands behind cover; the chest point is off the body |
| G | `gate-bomb` | Role 3 with authority before the bomb | | a cure left another Role (P, L skipped: s) |
| P | `bomb-walk`, picture, result | whether walking onto the bomb picks it up | | the placement lands in a wall (fallback said) |
| L | `site-walk`, picture, result, picture, `equip-bomb`, result, `plant`, picture, result, ..., `plant-fire`, ... | walking into site A; the plant | | the place outside is blocked (fallback said) |
| W | `swaps`, result | two swaps after the plant | | as matchplay1 |
| Q | `bots-watch`, result, then `stop-p1`, `bots-travel`, result only if a brain ran | the bots' brains after the plant; whether a second stop holds | why the brain restarts | |
| R | `gate-rounds`, then (only by O and a plant) the round after | see part R above | | the second start-up's steps refuse on round 1's pawns (they count as not run: R x, their reasons printed); a death at the explosion |
| Z | `end` | what was changed and left | | the list stopped late before it |

## Timing (INFERRED from matchplay1's stage times: script 0.55-0.8 s, bridge words about 3 s, `until` polls 1 s)

- Preparation (40 s): F, O, S, K and B's first half, about 24 s.
- Combat (120 s): B's second half about 9 s, V about 8 s, C 13 to 45 s (one to three cures), E about 5 s, G, P about 6 s,
  L about 18 s with the plant. The plant comes with about 25 s of combat left at the latest when all three cures run.
- After the plant: W and Q about 13 to 21 s; R: the fuse (50 s from the plant), state 5 (7 s), round 1's state 3, then
  about 30 s of stages inside round 1's 40 s preparation.
- The whole match part about 5 minutes; with the menu and the launch about 7 minutes.

## The reader

`python tools/read-matchplay2.py [--logs <folder>]` prints one line per reading, marks a line `!!` where a guard does not
hold or a reading the terms need is missing, then one letter per part:

- **r**: the part ran and its replies were read;
- **s**: the part was skipped by its stated rule (a reply's `skip-to`, named on its line);
- **x**: a stage of the part did not run or could not be read, or its reply says it did not do its work: a probe or step
  that threw (`"failed":true`), a start-up step whose `configured`/`installed` is not true, an `until` whose last reply
  is not `"done":true`, or a reply that answered late (the list stopped there).

`ANSWER complete` (exit 0) only when every part is r or s, no line is marked, and the guards hold: build v82, the match
world accepted, the travel with the three-body and many-round options, the map ready, all stages run, no state 5 in round
0 unless honoured, no state 5 in round 1, the pictures counted, saved settings unchanged, no new saved files, closed by the
runner, the patch out, mod\candidate unchanged, both database lists made. What a part found (no hit, no plant, no cure
held, not honoured) is a reading, never a failure.

## The session patch

`session.patch` changes the runner only, for this session only. The command applies it and takes it out on every path,
proving both by hash. It is made from the committed runner (SHA-256 `a1a74a3230bd...`) with matchplay1's changes and:

- `-MatchProbe`: `mod/probe/match-load.js` (the default), `mod/probe/match-play.js` or `mod/probe/match-play-2.js`;
- the travel word `travel-rounds99-<Map>_P`, only with `-MatchProbe mod/probe/match-play-2.js`;
- the stage kinds: the picture probe's `follow-on` and `follow-off`; `until:mod/probe/match-play-2.js:<word>:<s>`; the
  bridge words `recoverylocal`, `localpresentation`, `restoreweapons` (no `meshes`).
