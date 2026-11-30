# Aiming on v65 against the judged build (Nov 28, 14:28): file-only report

Written 2026-11-29 for the lead. Nothing was launched. Basis tags: READ (a file at a line), MEASURED (a number in a named log or recording), INFERRED (reasoning, and what it rests on). Scripts used are in the session scratchpad `report-v65/` (trace_stats.py, hitches.py, reentry.py, sesslog.py).

## 1. The two builds

- Judged build: the player's session that starts at `logs/range-bridge.log` line 81030 (tick 51914687). Tonight's session starts at tick 159718328, about 20:23:29, so 107.80 M ms earlier is about 14:26:46 on Nov 28. That session is `Range lifecycle state=loading step=0/27` (line 81193), with bridge v60 (MEASURED, range-bridge.log). The next session, line 81485, has 28 steps: that is run sounds1 at 14:32 (MEASURED; FIRST-PRINCIPLES.md 569-578 READ).
- The 27 steps were the 25 base steps, damage-feedback v3 (from v59) and explosion-actors with a 30-minute watch (READ: manifest lines 17-60; `git diff 2757b6f 2e30558` on explosion-actors).
- Tonight: v65 with 34 steps (MEASURED, `logs/range-setup-result.txt`, 20:25; bridge line "step=34/34").
- Steps added since then (READ, `tools/range-setup-manifest.ps1` 66-116): world-sounds, more-sounds, operation-sounds, viewer-sounds, all-operation-sounds, barrier-sections, kill-feed. damage-feedback v3 became v4 (consumer hook only). explosion-actors' watch is now unlimited.
- Bridge changes from v60 to v65: v63 has class-constructor wrappers for the overlap components (`LocalOverlapIdentity.h`) and writes nothing into the image. v64/v65 add the death doorbell, the deferred death call from the 50 ms timer, and from v65 an automatic switch-on after setup (READ: `git diff 2757b6f HEAD` on `LocalRangeBridge.cpp` and `LocalPresentationGate.h`).

## 2. What changed that could touch aiming (READ unless marked)

The weapon's aim is the script state machine `UWeaponADS_SM` (bundle 20938) with the states AimingIn, AimedInSlow, AimingOut and AimingOutSlow (20733-20937). Its operations are only InputOperation, TimerOperation, PawnGameplayEffectOperation, InputActionMapOperation and UserWidgetOperation (bundle 20700-21100, by their design:type entries). It has no sound operation and never calls `Object_IsServer`. The only script callers of `Object_IsServer` are 34648 (puck possess), 73673 (InstantPlaySoundOperation) and 74703 (PlayLoopSoundOperation). So none of the sound wrappers is on the aim in or out path.

| Item | Since | When it runs | What one run does | Effect on the aim path |
|---|---|---|---|---|
| operation-sounds: `Object_IsServer` wrapper | v60, after 14:28 | every call (3 callers) | the original, then `live()` (3 engine calls); for a local body's one-shot sound operation it gets `localPawns()` and answers true | Not on the ADS path. Cannot throw out (try/catch returns the original answer). Once it answers true, the game's `internal_playSound` body runs, which has an `assert` (73677). That runs for sound operations, not for ADS. |
| all-operation-sounds: second wrapper on the same function | v65 | same; loop operations that play ask on every fixed tick (74693-74698) | the function below, then `live()`; true for owned one-shot and loop sound operations; a WeakSet records each loop once | Per fixed tick, per playing loop: two wrappers and two `live()` checks. Not on the ADS path. |
| world-sounds: 6 vision-manager wrappers | v60, after 14:28 | per sound call; loop-update runs per tick per loop | copies the arguments, sets the first one to false, calls the original | Event-driven; not on the ADS path |
| more-sounds, viewer-sounds | v60, after 14:28 | per audio-library call | the stripped original first, then a local play | Event-driven |
| barrier-sections: `setInterval` | v60, after 14:28 | 100 ms, game thread | `GetAllActorsOfClass(AMedicShieldActor)` plus a set difference | Small periodic script work; cost not measured |
| explosion-actors: `setInterval` | in the judged build (30 min limit); now no limit | 50 ms | `GetAllActorsOfClass(AAbilityProjectile)` plus a set difference | Same as the judged build for a 9-minute session |
| damage-feedback v4, kill-feed | v59 / v65 | per hit (`setTimeout 0` flush) and per kill | the hook calls `hud.ShowKillEvent` once per kill | Only on a kill |
| swap-queue `OnFixedTickBP` | judged build | per fixed tick | unchanged | none |
| input-preferences | unchanged since v59 (`git diff eac0030` is empty) | once at setup | `UpdateControllerFromUserSettings` (bundle 78945: applies the saved input settings, keybindings, scheme, preferences and glyph); delivers RecoilBehavior, pitch correction and EndWalkWhenFiring | Does not decide hold or toggle for aim; see section 5 |
| bridge 50 ms timer (`SetTimer`, LocalRangeBridge.cpp 1126) | v60 | 50 ms, game window thread | every 750 ms: mailbox, history, aim presentation (as in v60); then refresh and lifecycle | unchanged |
| + `timerDeathSetup` | v65 | each delivery | tries the switch-on until it is on, then returns | Small |
| + `timerDeathPresentation` | v64 | each delivery | prunes the done list; for a death that is pending, runs the pawn's death routine on the game thread | A kill while aimed runs the death routine inside one timer delivery. Its duration is never logged. |
| death doorbell on the dummy's event graph | v64/v65 | each event-graph call of the dummy | a frame read and a compare; on a death entry it remembers the death | Small; touches only the dummy |
| overlap class-constructor wrapper (guarded tick) | v63 | per frame, for every overlap component constructed after setup | the game's tick copy; the actor sort is guarded with per-actor live checks when 2 or more actors are sorted | Per-frame work on overlap components (the weapons own some: tonight's log shows component owner=21022f00100, the weapon). Not on the ADS SM. |

## 3. Recordings across builds

- The 'aim' stage (feel-<tag>-aim-toggle/hold) exists only up to v60 with 26 steps (ver57 to ver60). The aimtrace TSVs exist only for ver60 (26 steps) and aim1 (v60, 32 steps). **There is no aim-toggle, aim-hold or aimtrace recording on v63, v64 or v65.**
- But every run that re-enters records `feel-<tag>-aim-reentry` (2 AltFire holds of 550 ms, pistol, second range entry; runner line 1960). These exist for 27 runs from v58 to v65/34 (MEASURED, reentry.py):

| builds | aim-in to weapon done / sight full (ms) | aim-out (ms) | sight backward frames |
|---|---|---|---|
| v58/25, v59/26 | 203-205 / 211-217 | 171-172 / 178-184 | 32-37 of ~150 |
| v60/26 to v60/32 (12 runs) | 203-205 / 198-205 | 169-172 / 169-176 | 0 |
| v63/32, v64/32 (4 runs) | 204-205 / 199-205 | 170-172 / 170-176 | 0 |
| v65/32 to v65/34 (10 runs, 6 with 34 steps) | 203-205 / 200-205 | 170-172 / 170-176 | 0 |

- Row spacing during transitions is about 5 ms in all builds. The rows are recorded only on change (a gap of about 305 ms while fully aimed appears in every build, including v58; INFERRED from that), so whole-recording frame statistics mean nothing there.
- aimtrace: ver60-1 and -2 (26 steps) have an aim-in of 212-229 ms and an aim-out of 179-183 ms. Frames: mean 4.17 ms, worst 11 ms, 2 over twice the median. aim1-1 to -3 (32 steps) show 61 frames over twice the median, worst 45-50 ms, every ~80 ms. These are the screen-shot series (count 70, gap 80, started just before each aimtrace; `logs/hands-off-aim1.txt` 20-22, 50-52, 80-82). After the series ends (aim1-1 at 4.8 s), aim1 matches ver60: in 212.7 ms / 50 frames, out 179.2 / 42 (MEASURED).
- aim2 (v60/32, no pictures, rifle given, 3 aims): weapon done 224-225 ms, sight full 220-221, longest row gap 7-8 ms (MEASURED, read-first-aim.py).
- Conclusion: for scripted holds the recordings show **no difference** from v60/26 to v65/34.
- What they cannot show:
  - the mouse button and the key mapping (presses are sent as AltFire events by the probe);
  - the player's timing (taps, presses during equip, reload, swap or ability);
  - the first aim of a newly bought weapon on v65 (re-entry uses the pistol held since spawn);
  - an aim across a dummy kill, a grenade, an ability loop or a body swap;
  - anything after more than about a minute in the range.

## 4. The player's session tonight (`player-session-2033.log`, MEASURED)

- The range was entered about 94 s into the log (about 20:25), and the session ended at 20:33:57 (pragma log).
- The fixed simulation ran at 62.50 Hz in every 60 s window (Local history frame counts: 3750 per 60 s).
- `Frame pacing=client limiter enabled 1 -> 0` and `Frame rate cap: capped 240` are identical to the judged session.
- No external script command arrived during play: the last one was 9 s before the range.
- Three dummy kills, each with a death call delayed 15, 47 and 31 ms.
- Two new weapons were initialized at +541 s (`weapon visual tick initialized` 21296cee680 and 2101e1db380). So the player took new weapons tonight.
- The log has no aim facts at all (no recorder was running).
- pragma log: Practice started at 20:24:55. Then 82 `SavePlayerData` at 20:29, roughly every 200 ms (MEASURED). All of Nov 28 had about 16. This is consistent with the player working in a settings menu (INFERRED). Input.ini and SpectreSettings.sav were both written at 20:32.

## 5. Keys and saved settings

- Input.ini (READ):
  - aim: AltFire on RightMouseButton (line 80), AltFireToggle unbound (82-83); so aim is hold;
  - sprint: UseSprintHold on LeftAlt (138); walk: UseWalkHold on LeftShift (136); crouch: UseCrouchHold on F1 (133);
  - RemoteThrowUtility is also on LeftAlt (24).
- Defaults (DefaultInput.ini READ): sprint LeftShift (146), walk LeftAlt (148), crouch LeftControl (144), RemoteThrowUtility LeftAlt (185). So the player swapped sprint and walk. Sprint now shares LeftAlt with RemoteThrowUtility. That is a possible reason "sprint seems to not be working" (INFERRED, not measured).
- Hold or toggle aim depends only on which action the mouse button is bound to. The only toggle condition in the bundle is the gamepad scheme's `isToggleADS` (58741). The adapter delivers no aim setting. The ADS sensitivity scale is a saved user setting (`GetMouseSensitivityADSScale`, 79004) that the player could have changed. There is no earlier copy of SpectreSettings.sav to compare with; `runtime/player-settings/2026-11-29-2032/` is tonight's copy.
- Unattended runs never changed Input.ini or SpectreSettings.sav. All 40 restore lines name only GameUserSettings.ini and/or Engine.ini (MEASURED, `logs/hands-off-*.txt`). WindowsClient/GameUserSettings.ini is empty (2 bytes, 20:23).

## 6. Hypotheses, ranked

1. **Not a v65 regression: the first-aim sight lag of a newly taken weapon**, open since the judged build and never fixed (FIRST-PRINCIPLES 564). The player took two new weapons tonight (section 4).
   - Confirm: the passive recorder (mod/probe/aim-watch.js plus aim-watch-collect.js) in a player session that buys a weapon, on v65. Look for the first-aim `sight` against `weapon-aim`.
   - Unattended stand-in: aim1's give, watch and aimtrace stages on v65, without the screen-shot series.
2. **The game's own refusals, met in normal play** ("stuck", "inconsistent"): CanADS is false while vaulting, during the body swap's DualLife.Swap.Full cue, in weapon states 1 and 2, or during an equip without bAllowADSEquip (bundle 20635-20660). With an ability in hand, RMB is AbilityCancel. Bolt-action re-press waits about 1.53 s.
   - Measure: aim-watch with the weapon state, the equipped item and active cues beside each unanswered press.
3. **A dummy kill while aimed (v64/v65 death call on the timer)**: the death routine runs inside one timer delivery on the game thread. No aim recording crosses a kill on any build.
   - Measure: the bridge aimtrace taken across a kill on v65, against the same with `deathpresentation off` (v63 behaviour). Compare frame intervals and the sight in the kill frame.
4. **Ability loops answered yes by all-operation-sounds (v65)** add two wrapper calls per fixed tick per loop. Ruled out without loops (34-step re-entry). Not recorded with a loop playing.
   - Measure: aim-reentry with a looping ability active, with the word `pause` and without it.
5. **A saved setting the player changed tonight** (ADS sensitivity or similar; 82 saves at 20:29). It is not the adapter's doing.
   - Measure: compare the settings fields at the next session against `runtime/player-settings/2026-11-29-2032`.

Ruled out by existing recordings (scripted pistol holds, second entry):
- any change in steady-state aim-in or aim-out time;
- sight backward steps;
- frame cadence during transitions, from v60/26 through v63, v64 and v65/34;
- a loss of fixed simulation rate or a different frame cap tonight.

## Second reading (2026-11-29, file-only)

A second reader re-ran the recordings with its own reader, scratch report-v65/reentry2.py. It does not use reentry.py. For each press it times the first frame with adsFrac >= 0.999 or weaponAdsProgress >= 0.999; for each release, the first frame <= 0.001. It counts sight steps against the transition direction inside each input window.

Confirmed (MEASURED, logs/feel-<tag>-aim-reentry.json plus .p1):

| tag (build/steps) | in, weapon/sight (ms) | out, weapon/sight (ms) | sight steps backward |
|---|---|---|---|
| death65b (v65/32) | 205/205, 205/205 | 171/171, 170/170 | 0 |
| death65 | 204/200, 204/200 | 170/174, 170/170 | 0 |
| sound65 | 204/200, 205/201 | 171/175, 170/174 | 0 |
| asmar1 (v65/34) | 204/204, 204/204 | 171/174, 171/175 | 0 |
| killfeed2 (v65/34) | 203/203, 205/205 | 172/176, 170/175 | 0 |
| asmkit81 (v65/34) | 204/204, 205/201 | 170/175, 171/174 | 0 |
| sounds1 (v60/28) | 204/199, 205/200 | 169/169, 171/171 | 0 |
| v63all (v63/32) | 204/199, 204/201 | 171/171, 170/170 | 0 |
| ver58 | 205/217, 205/217 | 171/178, 172/184 | 44 |

- Periodic work: setInterval or setTimeout appears in only three of the 28 distinct files behind the 34 steps (READ, grep):
  - restore-local-barrier-sections.js:135, 100 ms, no limit (61);
  - restore-local-explosion-actors.js:211, 50 ms, no limit (95);
  - restore-local-damage-feedback.js:87, `setTimeout(flush,0)` per event, not periodic.
  Their candidate copies have one each (mod/candidate/barrier-sections.js, explosion-actors-2.js, damage-feedback-v4.js). The sound and kill-feed candidates have none. swap-queue uses an onFixedTick hook, present since before v59.

Corrected:
- Sight-out is 169-176 ms, not 169-172. The weapon is 169-172.
- ver58 has 44 backward sight steps by this reader's count. The first reader counted 32-37 because it used a different window. The conclusion stands.
- The explosion-actors 50 ms scan is not new since the judged build. Before 2e30558 it already ran at 50 ms with a 30-minute limit (git show 2e30558). Only the limit changed, which makes no difference in sessions under 30 minutes.
- Keys: in the defaults, walk shares LeftAlt with RemoteThrowUtility (READ DefaultInput.ini 148, 185). Sprint on LeftAlt beside RemoteThrowUtility (Input.ini 24, 138) is therefore the same kind of sharing the defaults already have. It is not evidence of a fault.
- The runner does write saved settings: at the end it puts back any file in Spectre\Saved\Config\WindowsClient or SaveGames that changed during the run (READ run-hands-off-session.ps1 131-138, 2004-2011). Every "restored" line in logs/hands-off-*.txt names only GameUserSettings.ini and/or Engine.ini: 36 + 1 + 3 lines (MEASURED). Input.ini was never one of them.

Which hypotheses the files support:
- They support only "no regression in the scripted AltFire path from v60 to v65".
- Each ranked cause of the player's report (first aim with a new weapon, refusals, a kill while aimed, ability loops, a changed setting) is INFERRED. None is measured. The scripted action skips the key, the mouse and the hold/toggle choice.
