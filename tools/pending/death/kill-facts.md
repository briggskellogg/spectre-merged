# Kill facts: what the game's own kill would meet (probe, run, and the pictures fix)

File-only notes, 2026-11-29. Nothing was launched. Labels: READ (file:line or image offset), MEASURED (a number in a
named log), INFERRED (basis given). Image offsets are image-relative. Scratch: session scratchpad `dummy-candidates/`
(`death-pictures-unfixed.js`, the committed copy, and `kf-m1.js`, `kf-m3.js`, two broken copies of the probe).

New files: `mod/probe/kill-facts.js`, `tools/test-kill-facts.cjs`, `tools/pending/death/killfacts1-runs.json`, this note.
Changed (allowed by the brief): `mod/probe/death-pictures.js`, `tools/test-death-pictures.cjs`.

## 1. What the elimination check reads, and where (READ)

- `ReceiveKilled(Killer, Victim, DamageCauser)` (bundle 50954-50972): `SpectreGS = this.getGameState()`,
  `VictimTeamIndex = Victim.GetTeamNum()` (50956; Victim is the avatar state, the kill handler passes pawn+0xc50,
  kill-server-half.md 1), then `SpectreGS.GetTeamAliveCount(VictimTeamIndex)` (50969); 0 → `notifyTeamEliminated`.
- **The receiver is the game state**: `getGameState()` is `JS_MatchGameState.Cast(this.GameState)` (49788-49791).
  `GetTeamAliveCount` has no script body (grep): it is native.
- `notifyTeamEliminated` acts only when `this.bEnableEliminationRules` (50881). `checkForEliminationWin` returns unless
  `isInRoundCombat()` = `GetRoundState() === 4` (50707-50709, 50901). `getSurvivingTeamIndex` asks
  `GetTeamAliveCount(t)` for t < `GetNumTeams()` (50885-50897); with one surviving team: `AddTeamScore`,
  `setRoundWinnerTeam`, `endRound` (50906-50916).
- `bEnableEliminationRules = true` in JS_MatchGameMode's constructor (49711); false only in the deathmatch mode (7512).
  The range mode `JS_ShootingRangeGameMode extends JS_MatchGameMode` (51795) and does not set it.
- `NumAvatarStatesAlive()` is a script method of JS_SpectrePlayerState (80715-80722, BlueprintCallable 81515-81519):
  avatars with `GetCurrentHealth() > 0` and a pawn.
- **The native count, by shape.** image+0x31311e0 (129 bytes, READ): takes the team's player list (0x3131140: game
  state +0x408, 0x28-byte entries, count +0x410) and counts each entry that is null or for which 0x31c59e0 is true.
  0x31c59e0 (READ 0x31c59e0-0x31c5ae5): walks the player state's avatar list +0xa80/+0xa88, true for the first avatar
  whose health attribute (decoded float at [avatar+0x6f8]+0x138) is > 0, whose pawn +0x838 is set and of the class
  0x36d0d90 returns, and whose death context (0x3193a70) has bIsDead (+0xa0) clear. That 0x31311e0 is the body of
  `GetTeamAliveCount` is INFERRED (it is the count OnDeath uses for context +0x11a; the reflected thunk is not tied).
- **Order inside Die**: the kill handler (0x32cf49e) runs before OnDeath (0x32cf4eb), so ReceiveKilled meets the
  victim with health already 0 and the death state not yet written (READ, kill-server-half.md 1). Today the lifecycle
  calls at that same moment (zero-health callback, mod/restore-local-dummy-lifecycle.js 29-31). So a reading just
  after a kill today shows the count A would meet, up to one 16 ms poll (INFERRED from those two facts; whether
  anything changes the count in the first 16 ms is not read).
- The 8-character kill function: `^AAQF9Ig5ryf5ZfIXkbdqW+80-`, owner SpectrePlayerPawn, flags 4420401, thunk 0x36c4040
  (logs/native-symbols.tsv 3203; logs/native-objects.tsv 7972 and logs/range-objects.tsv 7972 list the object).

## 2. `mod/probe/kill-facts.js` (one global, `global.killFacts`)

Words: `read` (or none) one reading; `arm` a read-only 16 ms health poll that takes `kill+0` on the poll that sees a
dummy's health go from above 0 to 0 or below, and `kill+1000`, then ends (60 s limit before a kill, 62 s overall);
`report`; `stop`. Aux without GWorld; the word is cleared; labels hyphenated.

- **Why `arm` is there (beyond the brief's 'read'):** a `read` stage after `hitsetup` cannot be "at once". In death65b
  the hitsetup stage ran from 05:31:36.097 to 05:31:47.506 and its probe ends 700 ms after 7,200 ms of six shots
  900 ms apart (logs/hands-off-death65b.txt 30-37; runner 1656), so the stage ends seconds after the kill, after the
  1,497 ms respawn (INFERRED from those timestamps). The arm's `kill+0` is the only reading taken before the respawn.
- **Read only** (checked offline): no listener, no wrapper, no write (the test's write-recording proxies stay empty),
  no call of the kill function, the suicide function or ReceiveKilled (the stand-ins record any call; none).
  The kill function is looked at with `typeof` and `in` only. `NumAvatarStatesAlive`, `isInRoundCombat` and `getPawn`
  are script getters (READ above, 8254); every other call is a getter the bundle or another probe uses.
- Per reading: ms, frame; game mode (name, class, elimination-rules and its kind, round-state, in-round-combat,
  match-state, put-down-weapons, tear-off-on-death, kinds of ReceiveKilled and ShouldPlayerDropInventoryOnDeath);
  game state as `gm.GameState` (compared with `LibGameplay.GetGameState(GWorld)`: same-as-world), round-state and
  RoundState, MatchState, num-teams, `teams[t].alive-count` for t = 0, 1 and up to GetNumTeams() (at most 8); every
  dummy pawn (role, remote role, IsDead, bIsDead, health, avatar health, team, pending kill, kill-function kind and
  `in`, suicide-function kind); the dummy's player state (from the avatar's GetOwningPlayerState) and the local one:
  team, num-alive and its kind, active avatar, avatar counts (getter and property), in-player-array, and per avatar (at
  most 4) pawn, IsDead, IsAlive, GetCurrentHealth, getHealth, is-active, IsAvatarStateActive, IsLastLivingAvatar,
  team, the pawn's IsDead; the local pawn. Sources per cell are in the file header.
- Unverified names (not run in this build): `GetTeamAliveCount`, `GetNumTeams`, `GetActiveAvatar`,
  `IsAvatarStateActive`, `IsLastLivingAvatar`, `GetCurrentHealth`, `RoundState`, `MatchState` are used by the bundle;
  `GetClass` by mod/probe/first-aim.js 197; `bEnableEliminationRules` and `bPostCombatHasPutDownWeapons` are script
  properties (bundle). If the engine does not answer to one, its cell says `error: ...` and the run term says so.
- Safety: every read in `cell()`; the arm's tick tests the time limit first, before the range check; a throw counts
  `tick-errors` and ends the arm at 10; the interval wrapper never throws; a new controller or version disposes the
  old state and its timer; replies are kept under 38,000 characters (oldest readings dropped, counted); at most 24
  readings kept.

`node --test tools/test-kill-facts.cjs`: **13 tests, 13 pass**. Breaks each caught in its own cell or ending:
1 GetGameMode throws; 2 GetTeamAliveCount throws; 3 GetNumTeams throws (teams 0 and 1 still asked); 4
NumAvatarStatesAlive absent; 5 GetAvatarStates throws; 6 one avatar's IsDead throws; 7 a throwing getter for the
elimination flag; 8 the actor scan throws; 9 no kill function, and a pawn whose every read throws; 10 the range check
throws on every tick (the arm ends after 10, no timer); 11 occasional throws (the 60 s limit still ends it); plus a new
controller, the reply size, the arm's kill readings and the words. Two broken copies in scratch fail exactly their
test: `kf-m1.js` (no end after 10 failures) fails break 10; `kf-m3.js` (GetGameMode unguarded) fails break 1.

## 3. The run `killfacts1` (`tools/pending/death/killfacts1-runs.json`; not run)

`gate, read, arm, hitsetup, read:3, read, report, stop, leave`: one range entry. **No bone watch** (no
hit-reaction-watch.js). The arm's 16 ms poll is the only timer; whether it costs a shot is unmeasured (the first entry
of deathfacts-like runs lost a shot under a bone watch); term 0 (feedback-1 PASS, 'rounds 12 -> 6') decides, else
repeat with a first entry. Terms: the readable fields, Q1 to Q7 (alive count at kill+0, the avatars and the native
count's consistency, the elimination flag, round and match state, Role 3 and the kill function's presence, the
killer's side, the active-avatar and respawn baseline) and the decision:
- **A is SAFE for the round** if at kill+0 the dummy team's alive-count >= 1, or elimination-rules is 0, or
  in-round-combat is 0.
- **A is UNSAFE** (the first kill would end the round, AddTeamScore for the player's team) if the count is 0,
  elimination-rules 1 and in-round-combat 1 (MEASURED round state 4 in logs/feel-ver60-combat-collect.json).
- Not decided by this run: ProcessKillScore's native body with a null killer, NetMulticastBroadcastDeath, the double
  OnDeathBP, and 0x31c51d0 (kill-server-half.md 4 and its second reading).

## 4. `mod/probe/death-pictures.js`, the 60 s fault (fixed)

The fault (facts-probe.md, second reading): the tick's range check (GetPlayerController, line 75) ran inside the try
before the 60 s test; a throw went to `fail('tick')` on every tick, so the timer never ended. Fix, as death-facts.js:
the catch counts `tick-errors`, ends at the 60 s limit ('time cap') or after 10 failed ticks ('the range check
failed'), and clears the timer itself if even that throws. `tick-errors` is in the record. No other line changed.

`node --test tools/test-death-pictures.cjs`: **7 tests, 7 pass** (was 5). On the committed copy
(`DEATH_PICTURES=<scratch>/death-pictures-unfixed.js`): 5 pass, 2 fail. The fault test ("a range check that throws on
every tick ends the probe after 10 failed ticks, before and after the kill") fails there because the timer is still
running. The second new test (nine scattered failures, then the limit) fails there only for the missing `tick-errors`
counter: the committed copy already ends at 60 s when the checks do not keep throwing. `tools/test-death-facts.cjs`:
13 pass, unchanged.

## 5. Open

- None of the three probes has run in the game; kill-facts' names are unverified in this build (section 2).
- GetTeamAliveCount = 0x31311e0 is INFERRED; Q2 of the run checks it against NumAvatarStatesAlive.
- The kill+0 reading is up to one 16 ms poll after the zero-health moment.
- CanDie's match-state name global (image+0x8dd73d0) is still not read.

## Second reading

Second reader, 2026-11-29. I read mod/probe/kill-facts.js line by line. Nothing was launched.

**Reads only: holds.**
- **Bundle calls.** Every call is a getter or a script count. `isInRoundCombat` (bundle 50708-50709) and `NumAvatarStatesAlive` (80714-80722, a loop over `GetAvatarStates()` with `GetCurrentHealth`/`getPawn`) write nothing.
- **Engine reads.** `GetRoundState`, `GetMatchState`, `GetNumTeams`, `GetTeamAliveCount`, `IsDead`, `IsAlive`, `GetLocalRole`/`GetRemoteRole`, `IsPendingKill` and `GetFrameCount` are engine reads. Each is behind `cell()`, which counts and records a throw.
- **The kill and suicide functions.** They are only tested with `typeof` and `in`.
- **The arm.**
  - It tests the 60 s cap first in each tick and ends itself after 10 failed ticks; `stop` clears it.
  - It reads the avatar's health, which the respawn reuses, so a respawned dummy cannot look like a second kill.
- **The game state.** It is read as `gm.GameState`, the object `getGameState()` casts (bundle 49788-49791). The range's mode `JS_ShootingRangeGameMode` (51795) inherits `ReceiveKilled` from `JS_MatchGameMode` (49706) and does not override it.
- **The SAFE/UNSAFE rule matches the bundle.** `notifyTeamEliminated` acts only with `bEnableEliminationRules` (50880-50884), and `ReceiveKilled` calls it only when the victim team's count is 0 (50969-50971).

**death-pictures.js fix: correct.** A throw in the range check now counts as a tick error. It ends the probe at the limit or after 10 such errors, which the old copy could not.

**No fault found.** The cited line numbers are within a few lines of the bundle text, not exact everywhere (for example, `isInRoundCombat` is at 50708, not 50707).

**The run.** killfacts1 was checked against the runner:
- one range entry;
- script numbers 1 to 6 as written;
- `read:3` is word `read` with a 3 s wait (run-hands-off-session.ps1 303-307);
- `stop` before `leave`.

It is now the fourth run of tools/pending/block-1129/runs.json, at about 3 minutes (INFERRED from death2).

**Unverified.**
- That GetTeamAliveCount is image+0x31311e0.
- CanDie's match-state global.
- Every value in the running game.
