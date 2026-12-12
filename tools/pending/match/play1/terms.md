# Sessions matchplay1 and matchside1: a match map with three bodies, attack with the bomb, and defend

Two unattended sessions, one launch each, each ending by the runner's close of the test game. They run on the staged
test build v82 (`runtime/native/build-v82.json`; the launch target stays v68) on Greenbelt_P with the Defusal mode. Each
is started only on the owner's go-ahead; one go-ahead covers one launch.

- `run-matchplay1.cmd`: the attack side, with the bomb.
- `run-matchside1.cmd`: the defend side.

Both commands are made by `make_matchplay1_cmd.py` (`--check` compares and writes nothing). The stage lists are
`PLANS` in `tools/read-matchplay1.py`, and the reader reads both tags.

**No dry run.** This round has no dry run of either command: nothing here has been run, in the game or as a stand-in
command. The offline proof is `node tools/test-match-play.cjs` (a stand-in of the engine objects; it proves the scripts'
logic only), the generator's `--check`, `git apply --check` of the session patch, and the reader's rehearsals on stand-in
folders. The first launch is the first time any of this meets the game.

Labels: READ (file and line), MEASURED (a result file), INFERRED (from what). Bundle lines are those of the shipping
bundle the earlier studies read.

## What the sessions never do

- **Never open the buy menu or the sponsor menu.** Their exit path calls `SaveIfDirty`, which would write the owner's
  saved settings. No stage names a buy, sponsor or puck word, and the generator refuses one.
- **Never throw the puck.** The owner's key bindings and saved settings are never written; Engine.ini is never written.
- **Never reach the match end.** The probe answers `"late":true`, and the runner then runs no further stage, when any of
  these holds:
  - round state 5 was ever seen;
  - the round is not round 0 of a match in progress, in state 3 or 4;
  - in state 4 without a planted bomb, fewer than 15 s of combat are left;
  - a plant was first seen more than 11 s ago;
  - a planted bomb has fewer than 20 s of fuse.

  READ: `JS_ActivatedBomb.BombExplodeSeconds = 50.0`, bundle 39527. A tweak or the site's override may change it; the
  plant reply records the fuse it read.

  matchplay1 ends its stages about 10 s after a plant (W, then Z), and the runner closes the game within about 1 s of the
  last stage. MEASURED in matchmove1: the stages ended at 09:21:16.008 and the game's exit time was 09:21:16. So the
  close comes at most about 12 s after the plant, against a fuse of about 50 s.
- **No range-only step and no role step in the start-up.** `configure-local-range.js` is never sent, and neither is
  `match-role.js`. The only role write is the one-call pulse of cure 3.
- **Nothing writes the avatar count after the load.** The three bodies come from the travel options alone.
- **Nothing is destroyed.** No bot is removed; the team-mate move changes a team number only.

## What the sessions change (each said in its reply)

1. **The travel** (`mod/probe/match-play.js`, word `travel-bodies3-Greenbelt_P`).
   - One call: `LibGameplay.OpenLevel(GWorld, /Game/Maps/Production/Greenbelt/Greenbelt_P, true,
     game=<BP_DefusalGameMode_C>?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3)`.
   - The call form, the level and the mode option are those of matchfacts1 (MEASURED: travelled and answered ready). The
     two avatar options are the three-body start's own literal (`mod/start-three-body-practice.js`; MEASURED in the
     range, threebody1). Neither has been measured on a match map.
2. **matchside1 only, the side** (`mod/candidate/match-sides.js`, word `defend`).
   - One call of the game's own `gs.cycleTeamRoles()` (READ bundle 46605-46621), made while the match waits to start
     (state 0, round 0).
   - Only when the roles read `2,3`, the offense team is 0, the game state's local role is 3 (the routine's own
     condition, bundle 46606), and it was not called before in this world. MEASURED in matchfacts1: `2,3` with offense
     team 0.
   - The routine broadcasts `OnTeamsSwitchedRoles` (READ 47335-47337). It is not undone: the runner closes the game.
3. **The admission** (`mod/candidate/match-admission-2.js`, word `admit-bots1` in matchplay1 and `admit-bots3` in
   matchside1).
   - It writes `gm.MaxBots = N` and reads it back. If the read-back differs, it writes the old value back and admits
     nothing.
   - Then it writes `gm.MinPlayers = 1`, the same write as matchmove1's admission (MEASURED there: it started the match
     with 5 bots).
   - The roster rule takes the game's own avatar number, `gs.GetMaxAvatarsPerPlayer()` (READ bundle 80596).
   - Not undoable usefully: the match starts.
4. **The bots stopped** (`mod/candidate/match-bots.js`, words `stop-b3` and `stop-b4`).
   - On every AI controller: `aic.StopLogic('match-bots')` (the game's own call at the round start, bundle 50510), then
     `aic.StopMovement()` (in the native object list, `logs/native-objects.tsv` line 7608; not used by the bundle).
   - Done once at the first read of state 3 and once just after state 4 begins. The game restarts the bots' AI at the
     preparation start: `StartBotAI`, READ bundle 51136-51146.
   - Left stopped. The word `undo` (`StartBotAI`) exists but no session sends it.
5. **The start-up** in the order of matchmove1's e-check, with no role step: the bridge words `recoverylocal`,
   `localpresentation` and `restoreweapons`, and the steps `match-input-focus`, `match-native-local` and
   `match-input-preferences`. MEASURED in matchmove1: after these the pawn read Role 3 with authority and moved and fired.
6. **The view cures** (matchplay1 only). They stop at the first that holds through a turn:
   1. re-equip by the game's own actions: MeleeWeapon, then SecondaryWeapon;
   2. the bridge word `meshes` (`LocalRangeBridge.cpp` 714: the pawn's own first-person mesh update);
   3. a role pulse: Role 2 on the controller and every body, then the recorded roles back, within one script call.
7. **The trials' inputs.** All go through the engine's own test input (actions and axes by name). Nothing reaches the
   operating system, and each trial lets go of every input it still holds when it stops.
8. **The team-mate move** (matchside1 only). `TeamAlignmentComp.SetTeamNum(1 - ownerTeam)` on the first bot of the
   owner's team: the game's own call in `AssignTeam`, READ bundle 7563. Not undone.

## The test aids

A test aid is a call no player could make. Each one is named in its reply under `testAids`, every entry beginning
`test-aid `, and the probe's `end` lists them all. They are in no start file.

- **The body moved:** `pawn.K2_TeleportTo(place, rotation)`, the vent's own player teleport (READ bundle 62669).
  - E: 400 cm from the enemy.
  - P: onto the bomb, plus 90 cm.
  - L: into site A, plus 100 cm.
- **The view written:** `pc.SetControlRotation(rotation)` (READ bundle 82630-82631), aimed with
  `LibMath.FindLookAtRotation` (83101).
  - E: to look at the enemy.
  - V: only when the Turn axis turned less than 1 degree (10 degrees on), and after every turn to put the view back.

## The parts

### matchplay1

| Part | Stages | Would establish | Would NOT establish | Could fail falsely when |
|---|---|---|---|---|
| T | `wait-read` while waiting | the game's avatar number, the mode's avatar fields and options, the owner's avatar states | that the bodies will spawn | the probe reads before the player state exists (it reads 0 and the reader marks T: N, but A's roster rule then refuses) |
| A | `admit-bots1`, `until round3` (150 s) | MaxBots written and read back; the match started | that FillBots honours MaxBots (native; F reads the players that came) | the read-back of MaxBots does not stick; round 3 is first seen already in state 4 (`missed3`, reported) |
| F | `facts-f1` at the first state-3 read | every player's team and avatar states, pawns with health; the bots' controller, brain and tree; the bomb's place and owner; the sites; roles; alive counts | the HUD's count | `JS_BombEquippable` is not a global and `UClass.Load` of the bomb class fails (no bomb listed, P then skips); the tree's reflected key differs on v82 (an 'error' cell only) |
| S | 3 bridge words, 3 steps, `bodies-s1`, a picture | the start-up as in matchmove1 with three bodies; the bodies' Role and authority; the team start nearest the held body | that the start-up holds for bodies not held | the bridge mailbox is slow (each word's log lines are kept); state 4 begins during S (the stages go on; B reads state 4) |
| B | `stop-b3`, two reads 5 s apart, `until round4`, `stop-b4`, two reads | the game's stop calls answered; the brains not running after; the bots' places unchanged 5 s apart (under 20 cm counts as still) | that a stopped bot cannot shoot | a bot is mid-step when stopped (it may slide a few cm); a bot dies or respawns between reads (the row is by controller) |
| V | `view-v0`, picture, `turn-v0`, picture, result; cure 1 with `view-v1`/`turn-v1`; cure 2 with `view-v2`/`turn-v2`; cure 3 with `view-v3`/`turn-v3`; `mark:view-end` | before any cure: control, actor and camera rotation, field of view, the item mesh and arms in camera space, the weapon's Role and owner; whether the camera follows a turn and the walk goes where the camera looks; which cure holds first | why the view is wrong; that a cure lasts beyond its turn | the Turn axis does nothing (the test aid turns the view instead, and the reply says so); the owner holds a key (the trial stops at once: `player-active-before-start`); a wall within 50 cm ahead stops the walk (holds N though the view is right) |
| E | `shoot-enemy` (test aids), picture, result | one shot with the pistol at a stopped enemy from 400 cm: the enemy's health and armor before and after, the game's damage count, the clip; whether a hit was raised | a death (none is tried); that aiming without the aid works | the teleport lands in a wall or out of sight (the reply keeps the place before and after); the enemy is behind cover from the new place |
| G | `gate-bomb` | the held body reads Role 3 with `HasAuthority()` | anything about the plant | a cure left a Role other than 3 (then P and L are skipped, s) |
| P | `bomb-go` (test aid), picture, result | whether standing on the bomb, or one Use tap, gives it to the held body | that a player would walk there | the bomb was handed to a bot (skipped, s, and said); the teleport puts the body above the bomb out of reach (reads at 0.25, 0.5, 1 s then Use) |
| L | `site-go` (test aid), result, picture, `equip-bomb`, result, `plant` (AuxiliaryWeapon held), picture, `until result-plant`, picture, the same with Fire, `mark:plant-end`, `mark:bomb-end` | the plant by the game's own input path: zone, on the ground, `CanPlantBomb()`, the bomb in hand, the site's `PlantingBombEquippable`, the manager's `IsBombBeingPlanted()`, read every 250 ms; a plant (site state 3) and its fuse, or the first reason it did not happen | that a plant without test aids would work | the teleport puts the body in the air (on-ground false, said); the plant needs the input held from before the equip ends (the hold is plant seconds + remaining equip + 1 s, capped at 9 s); the plant ends only with authority (READ 15437) |
| W | `swaps`, `until result-swaps` | two taps of the swap action, each watched 3 s: which body is held after, its Role and authority | the swap's look | the swap is refused during the plant animation (the first tap comes about 3 s after the plant) |
| Z | `end` | the bots left stopped, the test aids, the changes, the roles, the held body, the plant | anything after the runner's close | the list stopped late before it (Z: x); after a plant, script round trips slower than matchmove1's (0.3-0.8 s) can bring `result-swaps` or `end` past the 11 s plant clock: that reply answers late, "all run" is not written and the session reads INCOMPLETE although every trial ran |

### matchside1

| Part | Stages | Would establish | Would NOT establish | Could fail falsely when |
|---|---|---|---|---|
| T | as in matchplay1 | as in matchplay1 | | as in matchplay1 |
| D | `read-d0`, `defend` (while waiting), then `read-d1` after A | the game's own role switch before the start: roles `3,2`, offense team 1, the team starts by SpawnTeam before and after | that the spawn places follow the roles (S reads the nearest team start) | the game state's local role is not 3 on this build (refused, said; nothing changed) |
| A | `admit-bots3`, `read-d1`, `until round3` | as in matchplay1, with 3 bots asked | whether the game fills bots by role | as in matchplay1 |
| F, S, B | as in matchplay1 | the same reads on the defend side | | as in matchplay1 |
| V | `view-v0`, picture | the view reads before any cure (no turn, no cure) | anything about a cure | |
| M | `mate-move`, `teams-m1`, picture | the one bot on the owner's team moved to the other team by the game's own `SetTeamNum`; every player's team, its pawns' team, the alive counts | the HUD's team-mate count (no HUD field was named by the studies; not read) | no bot came on the owner's team (nothing changed, said) |
| Z | `end` | as in matchplay1 | | as in matchplay1 |

## Timing (INFERRED from matchmove1's timings)

- Script stages take about 0.55-0.8 s (MEASURED in matchmove1); bridge words about 3 s.
- Preparation lasts 40 s, and matchplay1 uses about 23 s of it: F, S, and B's first half.
- Combat lasts 120 s (about 119 s at the first read). matchplay1 uses about 72-92 s of it: the fallback plant runs only
  without a plant, and the cures stop at the first that holds.

## The reader

`python tools/read-matchplay1.py <matchplay1|matchside1> [--logs <folder>]` prints one line per reading, and marks a line
`!!` where a guard does not hold or a reading is missing. Then it prints one letter per part:

- **r**: the part ran and its replies were read;
- **s**: the part was skipped by its stated rule (a reply's `skip-to`, named on its line);
- **x**: the part did not run or could not be read. A stage whose reply says it did not do its work counts as not run:
  a probe or step that threw (`"failed":true`: its trial never started, its reads were not made), a start-up step whose
  `configured`/`installed` is not true, and an `until` stage whose last reply is not `"done":true`. A word that refuses
  by its stated rule (`"started":false` with a why: no enemy, no bomb, late) is a reading. The side call `defend` is left
  out of this rule: its refusal is a reading (part D). (Added by the independent check: before it, a session in which
  every trial threw would have read `ANSWER complete`.)

`ANSWER complete` (exit 0) only when every part is r or s, no line is marked, and the guards hold: build v82, the match
world accepted, the travel with the three-body options, the map ready, all stages run, no round state 5, the pictures
counted, saved settings unchanged, no new saved files, closed by the runner, the patch out, mod\candidate unchanged, and
both database lists made. What a part found (no hit, no plant, no swap) is a reading, never a failure.

## The session patch

`session.patch` changes the runner only, for the session only. The command applies it and takes it out on every path,
proving both by hash. It starts from matchmove1's patch, with these changes:

- `-MatchProbe`: only `mod/probe/match-load.js` (the default) or `mod/probe/match-play.js`. The menu words go to it, and
  their reply files take its name.
- The travel word form `travel-bodies3-<Map>_P`, accepted only with `-MatchProbe mod/probe/match-play.js`.
- The bridge word `meshes`.
- `until:mod/probe/match-play.js:<word>:<s>`, polled every second.
- `mark:<name>`, and a reply's `"skip-to":"<name>"`, which skips to that mark. A skip whose mark never comes is not
  "all run".
- A late reply still ends the list, and it is checked before a skip.
