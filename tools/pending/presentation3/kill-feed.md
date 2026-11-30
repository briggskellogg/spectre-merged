# The kill feed entry for a kill of the range's dummy

File-only work, 2026-11-29. Nothing was launched and nothing a build loads was changed. Written:
`mod/candidate/kill-feed.js`, `tools/test-kill-feed.cjs`, `mod/restore-local-kill-feed.js` (no step list names
it), `tools/pending/v65-kill-feed-setup.patch` (not applied), this note. Scratch work (a reader-call scanner, the
disassembly of 0x32a2030, a scratch worktree, since removed) stayed in the session scratchpad.

Conventions as in `tools/pending/presentation2/death-presentation.md`: bundle = `runtime/inspected-assets/Spectre/
Content/ScriptBundles/shipping-bundle.js`, a bare number is a line of it; image offsets are RVAs of
`runtime/client-image.bin` read with `tools/image-dis.py`. READ = seen at the named line or offset. MEASURED = in a
named log. INFERRED = a conclusion, with its evidence.

## 0. The answer

1. On every machine, the victim player state's `NetMulticastBroadcastDeath` body walks the local Spectre player
   controllers and for each one (a) calls the controller's HUD's `ShowKillEvent`, (b) broadcasts an unidentified
   delegate of the controller with the victim, (c) on the killer's own controller only, calls
   `BP_InformAboutKill` on the victim's player state (section 1). The build's damage-feedback adapter already makes
   (c). (a) is the kill feed, and nothing makes it today.
2. The candidate makes (a) once per death of a body the local player killed, with the killer's and victim's avatar
   states and the causer the adapter already has, the execution's source tags copied by name, and an **empty**
   effect context handle: the killing effect's context cannot be reached from script (section 2).
3. It learns of the kill through the damage-feedback adapter's consumer hook (version 4,
   `mod/candidate/damage-feedback-v4.js`; MEASURED installed and hooked in run hits1,
   `logs/feel-hits1-script-13-damage-feedback-v4.json`). The build's adapter is version 3 and has no hook, so the
   setup patch also brings the hook into `mod/restore-local-damage-feedback.js` (section 3).
4. Kill score (`IsAllowedToKill`, `ProcessKillScore`, `ReceiveKilled`) is not built: it is not clean (section 4).
5. Offline: 18 tests of the candidate, 17 pass and 1 is skipped when the bundle is absent (it passes in the working
   folder, where the bundle exists); the patch applies and the patched tests pass in a scratch worktree (section 6).
   Unmeasured in the game: whether an entry is drawn. A proposed run is in section 7.

## 1. What the multicast body does (K1)

`NetMulticastBroadcastDeath` thunk image+0x36dc100 calls slot 0x808 (READ 0x36dc474); body image+0x31bec60 (READ
the whole function, 0x31bec60 to 0x31beed4). Arguments: rcx = this (the victim's player state, where the kill
handler sent it, 0x314a606), rdx = killer avatar state, r8 = the effect context pointer, r9 = victim avatar state,
fifth = damage causer, sixth = source tags (READ 0x31bec82 to 0x31bec88 and the stack loads at 0x31bed07 and
0x31bed16, against the handler's block at 0x314a567 to 0x314a5bd).

- 0x31bec8b: virtual 0x170 of this, the world (INFERRED: GetWorld; the list it gives is walked next).
- 0x31beca6 to 0x31becd4: walks an array of weak pointers at world+0x1c0/+0x1c8, resolving each with 0x3bfbbd0
  (INFERRED: the world's player controller list).
- 0x31becda to 0x31beced: the entry must be of the class from 0x36ac6d0 (INFERRED: SpectrePlayerController).
- 0x31becf3 to 0x31bed01: virtual 0x6e8 must return true (INFERRED: IsLocalController).
- 0x31bed25: **0x32a2030(controller, killer, victim, context, causer, tags)**. In it (READ 0x32a2030 to 0x32a213b):
  the HUD is controller+0x480 and must be of the class from 0x3621240 (INFERRED: SpectreHUD; MyHUD); the context
  is duplicated (virtual 0xc0) and wrapped in a handle (table image+0x74dcc48, 0x32a20d6); then the HUD stub
  0x3620840 with (hud, killer, victim, causer, handle, tags), the stub that puts them into `ShowKillEvent`'s 0x50
  bytes and calls the HUD's ProcessEvent (death note section 3). No killer, victim or causer test before it.
  After the HUD call 0x32a2030 compares an id of the controller's +0x328 object with the victim player state's
  +0x2d0 and only then builds text through virtual calls on an object from the world (0x32a213b to 0x32a32dd; not
  read in detail). INFERRED: that is the victim's own player id (the victim is the local player), which never holds
  for the dummy. NOT RECOVERED: what that text is for.
- 0x31bed2a to 0x31bed39: broadcast of the delegate at controller+0x720 with the victim avatar state. NOT
  IDENTIFIED: no script line binds a controller delegate with that shape (the script's controller delegates listed
  by name are OnPlayerSettingsChanged, OnInputDeviceChanged, OnViewTargetChanged, OnMapPlacementDataChanged,
  OnPlayerStateChanged, OnKillstreakMessage, OnControlledPawnEquipItemDenied, OnDeathMidSwap,
  OnAllClientReadyDelegate). Not stood in for.
- 0x31bed3e to 0x31bed5d: only when the killer is not null and the killer avatar's +0x838 (its pawn) equals the
  controller's virtual 0x6d8 (INFERRED: GetPawn). Then the context's virtual 0x10 fills two tag containers
  (INFERRED: GetOwnedGameplayTags), a tag test sets bHeadshot (0x31bed96 to 0x31bedd1), the causer is the context's
  virtual 0x58 kept only if of the class from 0x5db23e0 (0x31bedd4 to 0x31bee05), and **BP_InformAboutKill(killer,
  victim, causer, bHeadshot)** is called by name on this, the victim's player state (0x31bee22 to 0x31bee68; the
  18-character event, death note section 3). The adapter makes this call today
  (`mod/restore-local-damage-feedback.js:122-124`), so the candidate does not.

Conditions of the whole: the kill handler sends the multicast only when it was given a context pointer (READ
0x314a555) and only on the victim's player state (victim avatar +0x100, death note 1.2). Neither multicast is
callable from script (MEASURED "undefined", `logs/feel-ver59-hit-facts.json` `playerState.NetMulticastBroadcastDeath`).

## 2. The five arguments (K2)

What the HUD does with them, `ScriptHUD.ShowKillEvent` (READ 101237-101270): calls the native super; builds an
`FEventFeedMessage` only when both avatar states give a player state (101243); the names are
`GetShortPlayerName()`, the teams `getTeam()`, the victim's `NumAvatarStatesAlive()` (80715: health above 0 and a
pawn), the killer's `NumKillsThisRound`; the icon from `SourceAvatarState.GetKillCeremonyDataFor(tags)` and the tag
`Effect.Asset.Weapon.Shot.Critical` in the tags (101254-101263); `HudLayer.AddEventMessage` and the native
`AddToEventFeed`; then always `OnKillEvent.Broadcast` with the five. The HUD layer's `AddEventMessage` (97228-97256)
is the kill ceremony: only for the owner's kill, both names set, different teams, `bFeatureKillCelebration`
(default true, 94314). The obituary in the feed is `JS_EventFeedWidget.HandleKillEvent` (91556-91599), bound to
`OnKillEvent` (91534-91548); it takes the verb icon from the first `Weapon` or `Item.Weapon` tag of the context's
owned tags, then the source tags, then the actor tags, and modifier icons from `Effect.Damage.*` and `Effect.Asset.*`
tags; without a verb icon the kill entry uses the killer's sponsor picture (91262 on, `JS_EventFeedKillEntry`).

| argument | the original (server's kill handler) | the candidate | label |
|---|---|---|---|
| killer avatar state | Die's killer, forwarded (0x314a567) | `owned`: the source ability system's owner cast to an avatar state, as the adapter takes it (`restore-local-damage-feedback.js:177`) | READ; same object INFERRED |
| victim avatar state | pawn+0xc50 (0x32cf484 to 0x32cf49e) | `victim`: the target ability system's owner (174) | READ; same object INFERRED |
| damage causer | Die's fifth argument, forwarded (0x314a5af) | the execution's equippable item (`GetExecutionSourceEquippableItem`, 184), the object the adapter gives `BP_InformAboutKill` | NOT SOURCED: who called Die and with what is not in the image (death note 1.5). The HUD and the obituary only pass it on (101269, 91556) |
| effect context handle | a copy of Die's context, wrapped (0x32a20ba to 0x32a20f2) | `new FGameplayEffectContextHandle()`, empty | NOT RECOVERED: the execution library has five functions (`logs/native-objects.tsv` 16355-16359 under the class at 1385, identified by name length as AddModValueToExecutionOutput 28, GetAbilitySystemComponent and GetAttributeCapturedValue 25, GetExecutionSourceEquippableItem 32, GetExecutionTags 16: INFERRED), none returns the context, and no script delegate of the avatar or its ability system carries it at a hit (bundle search: the context appears in gameplay cue parameters, gameplay event payloads and health-component delegates of deployables only) |
| source tags | Die's sixth argument, forwarded unchanged (READ 0x314a5a8 to 0x314a5bd, copy 0x5481830) | a new container holding, by name and with the script's own `addTag` (8726), the tags `GetExecutionTags(params, 0)` gave for the killing hit, as the v4 hook passes them (`hit.tags`) | what Die received is NOT RECOVERED; that the execution's source tags are what the server passed is INFERRED only from the parameter name `EffectSourceTagContainer` and the usual shape of a health set's death call. MEASURED that the copy works: hits1's victim-events placed 42 of 42 tags asked over six hits (`logs/feel-hits1-script-19-victim-events-report.json`) |

What the differences would show as. With the empty handle the obituary finds no context tags (91559), so its verb
icon comes from the source tags (a `Weapon`/`Item.Weapon` tag, if the execution reports one; the tag names were not
recorded in any run) or else from the killer's sponsor picture; modifier icons only from source tags. The HUD's own
message uses only the source tags (101252-101263), so its icon choice is unchanged if the copied tags are the
server's. ProcessKillScore's "EffectContextTags" came from the context (death note 1.2) and are not available either.

The candidate adds nothing the HUD did not get from the server: no tag of its own, no name, no team.

## 3. How the candidate learns of the kill (K3)

- The build's adapter (version 3) keeps no object of a hit after announcing it (`recent` holds strings,
  `restore-local-damage-feedback.js:114`), so nothing it exposes is enough.
- Listening by itself: the local player state's `DidDamage` (the game's delegate, raised by the native
  `ClientNotifyDidDamage` the adapter calls, 81747) gives the two avatar states and `bKillShot` but no causer and no
  tags; watching the calculation's library calls again would repeat the adapter's work and disturb its counters
  (its `GetAbilitySystemComponent` watch opens a record on any call, 190-202). Rejected.
- Chosen: the v4 hook, `state.onAnnounce(entry, owned, victim, hit)`, called once per announced hit after the
  shooter's notification and the kill sounds (`damage-feedback-v4.js:129-130`), with `hit.weapon` and `hit.tags`.
  This needs a change to a shared file, so the patch carries it: `mod/restore-local-damage-feedback.js` becomes the
  v4 code (exactly `tools/pending/server/adapter-hook.diff`) plus a header paragraph. It changes nothing announced
  (`tools/test-damage-feedback.cjs` 23 of 23 pass on the patched file). Note: that file is read by every build from
  v59, so v59 to v64 would also load the hook (unused there).
- One kill, one entry. The adapter announces a kill only for the application that took health from above zero to
  zero (`restore-local-damage-feedback.js:106`); a shot into the dead dummy changes nothing and is not announced
  (MEASURED ver59, 52-53 of its header; offline in the last test). The two changes of health at zero that the
  dummy's lifecycle adapter sees (FIRST-PRINCIPLES.md, run death65b, "the adapter calls `OnDeathBP` twice") belong to
  that other adapter. On top, the candidate suppresses a second kill announced for the same victim avatar state with
  the same pawn and no damaging hit in between (`skipped-repeat`); a respawned dummy gets a new pawn on the recycled
  avatar state (51804; MEASURED two pawns in `logs/feel-death65b-script-4-hit-reaction-watch-stop.json`, "pawns":2).
- The hook has one slot. A consumer already there (for example `victim-events.js`) is kept and called first;
  dispose puts it back. A consumer installed after this one is refused by its own check (victim-events.js:100).

## 4. Kill score (K4): not built

Range game mode `JS_ShootingRangeGameMode` (51795) extends `JS_MatchGameMode` (49706):
- `IsAllowedToKill(Killer, Victim, DamageCauser)` (50947): script; false only in round state 5 with
  `bPostCombatHasPutDownWeapons`; no side effect.
- `ProcessKillScore(Killer, Victim, KillerItemName, HitBoneName, EffectContextTags)` (50977): the script only calls
  the native super, whose body was not found (no plain names in the image; not in `logs/native-symbols.tsv`).
  That it raises `NumKillsThisRound` is INFERRED from the handler's order and the name only. Its arguments come
  from the causer's virtual 0x6b8, the hit result and the context's tags (death note 1.2); the last two are not
  reachable from script.
- `ReceiveKilled(Killer, Victim, DamageCauser)` (50954): the range's `ShouldPlayerDropInventoryOnDeath` is false
  (51857), then `GetTeamAliveCount(victim team) === 0` calls `notifyTeamEliminated` (50880), which with
  `bEnableEliminationRules` (true for every match game mode, 49711; the range does not change it) runs
  `checkForEliminationWin` (50900): `endRound()` or a team score and `endRound()` while in round combat.
- MEASURED: the three counted 0 at a kill in ver60 (`logs/feel-ver60-combat-collect.json`, death note 0.4), and the
  killer's round kills stayed 0 (`logs/feel-ver59-hit-facts.json` "killCountProperty" 0).
Calling them in the handler's order would be the game's own functions, but with two of ProcessKillScore's arguments
made up, an unread native body, and a possible end of the range's round. Not clean, so no word was built. What it
would change: the feed's `KillerRoundKills` (101250) and the kill sounds' escalation (81809), and possibly the round.

## 5. The candidate (K2, K5)

`mod/candidate/kill-feed.js`; words through `global.scriptStageWord`, taken once: `install` (default), `report`,
`remove`; handle `global.localKillFeed`. Guards: standalone (net mode 0), the shooting-range controller, not Merged,
the adapter installed for this controller with `onAnnounce` present. Per announced hit: counts `hits-seen`; a
non-kill re-arms that victim; a kill counts `kills-seen`, then skips with a counter for no avatar state, a repeat,
no victim player state, no HUD (`pc.GetHUD()`, cast to `ASpectreHUD` when that class is visible); else one
`hud.ShowKillEvent(owned, victim, weapon, empty handle, tags)`, counted `feed-calls`. Its own listener on the HUD's
`OnKillEvent` counts `heard` only during that call (added in the one-argument `Add` form that was measured for
native delegates; unmeasured for this script-declared delegate). `recent` keeps killer and victim names as the HUD
reads them (`GetShortPlayerName`), the tag names passed, `placed`, the killer's `NumKillsThisRound`, the causer's
name, `sent`, `heard`. `dispose` puts back the hook's earlier consumer (only if the hook still holds this one) and
removes its HUD listeners. All labels and local names are lower-case or hyphenated (checked by a test).

## 6. Tests and the prepared step (K6, K7)

`"/c/Program Files/nodejs/node" --test tools/test-kill-feed.cjs` in the working folder: tests 18, pass 18 (the HUD
fixture runs a restatement of 101237-101270 whose text the first test compares with the bundle). Covered: one
entry per kill; none for a non-kill hit; none when the victim has no player state; a repeat suppressed and the next
death shown; no HUD; no tags; a throwing HUD; outside the range; the words; installing twice; chaining and restore;
a reinstalled adapter; the names rule; the setup copy equal from `(function(){` on; and one run behind the real v4
adapter driven like `tools/test-victim-events.cjs` (order notify, notify, kill sounds, ShowKillEvent; a shot into
the dead dummy gives nothing).

`tools/pending/v65-kill-feed-setup.patch` (made with `git -c core.autocrlf=false diff` in a scratch worktree
`git -c core.autocrlf=false worktree add --detach ... HEAD`, then removed):
- `tools/range-setup-manifest.ps1`: from v65, `S 0 mod/restore-local-kill-feed.js "installed":true` directly after
  the damage-feedback step (v65 list 33 → 34 steps: damage feedback 27, kill feed 28, leave handler 30).
- `mod/restore-local-damage-feedback.js`: the v4 hook (see section 3).
- `mod/restore-local-navigation.js`: `if(global.localKillFeed){global.localKillFeed.dispose();global.localKillFeed=null;}`.
- `tools/test-range-setup-manifest.ps1`: the step's place, text, v60 without it, v65 = v60 + two steps, the leave
  line, the adapter's hook. `tools/test-range-leave.cjs`: `localKillFeed` in the disposed list.
Checks: `git -c core.autocrlf=false apply --check tools/pending/v65-kill-feed-setup.patch` in the working folder:
no output, exit 0. In the worktree with the three new files copied in: `test-range-setup-manifest.ps1` PASS
("from v60 32 setup steps"), `test-range-leave.cjs` 3/3, `test-kill-feed.cjs` 17 pass 1 skipped (no bundle in the
worktree), `test-victim-events.cjs` 14/14, `test-damage-feedback.cjs` 23/23.

## 7. Proposed unattended run (K8; not run)

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag killfeed1 -BuildVersion 65 -Stages gate,hitsetup,script:mod/probe/screen-shot.js:shot-control,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/damage-feedback-v4.js,script:mod/candidate/kill-feed.js:install,hitsetup,script:mod/probe/screen-shot.js:shot-killfeed,script:mod/candidate/kill-feed.js:report,script:mod/candidate/kill-feed.js:remove,deathstatus,overlapcensus,leave

Against death65b (`logs/hands-off-death65b.txt` line 1), stage by stage. Entry 1: gate = gate; death65b's
deathstatus before hitsetup is left out (nothing changes before the first shot); hitsetup = hitsetup (control, v3
adapter, no candidate); new: the control picture right after it; deathstatus = deathstatus; death65b's kits and
its deathstatus are left out; overlapcensus = overlapcensus; leave = leave; reenter = reenter. Entry 2: gate =
gate; deathstatus = deathstatus; death65b's hit-reaction watch start is replaced by the v4 adapter and the
candidate (both after gate, before hitsetup, as hits1 sent v4 and victim-events); hitsetup = hitsetup; new: the
picture right after it, in place of death65b's two collect stages; then report and remove in place of the watch's
stop; deathstatus = deathstatus; overlapcensus = overlapcensus; leave = leave.

Timing of the picture. A feed entry hides 8 s after it is made (`K2_SetTimer(this, 'OnFadeOut', 8, false)`, 91055)
and is removed when its hide animation ends (91061-91066). In death65b's second hitsetup the stage began at
05:37:36.884, the adapter was read at 05:37:37.417, the probe (1 s later, shots 900 ms apart, the kill the sixth)
ran 7.2 s, and the next stage began at 05:37:47.944; so the kill is about 4.5 to 5 s before the next stage starts
(INFERRED from those times and the probe's settings at `run-hands-off-session.ps1:1636`). The picture right after
hitsetup lands about 5 to 6 s after the kill, inside the 8 s. The kill ceremony's length is its animation's end time
(98612), asset data, unknown.

Terms (files are logs/ of tag killfeed1):
1. `hands-off-killfeed1.txt`: both "damage feedback from the range setup (feedback-1)" and "(feedback-2)" lines PASS
   (hitsetup counts deltas, 1644-1647, so the reinstalled v4 adapter is judged the same way); feedback-2's eight
   sounds unchanged (the HUD call adds no interface sound).
2. `feel-killfeed1-script-2-damage-feedback-v4.json`: `installed` true, `hooked` true, `errors` [].
3. `feel-killfeed1-script-3-kill-feed-install.json`: `installed` true, `attached` true, `chained` false,
   `adapter-version` 4.
4. `feel-killfeed1-script-5-kill-feed-report.json`: `hits-seen` 6, `kills-seen` 1, `feed-calls` 1, every
   `skipped-*` 0, `tags-unavailable` 0, `errors` [], `attached` true; `recent` has one row with `sent` true, `killer`
   the player's short name, `victim` non-empty, `tags` non-empty and `placed` equal to its length.
5. Same file: `heard` 1 and `listening-huds` 1 (the HUD's own function ran to its broadcast). If `heard` is 0 with a
   `listen:` error, the listener form failed and this term cannot be judged; 0 without one fails it.
6. `shot-killfeed1-001.png` (entry 1, after the control kill) shows no feed entry; `shot-killfeed1-002.png` shows
   one with both names. `feel-killfeed1-script-4-screen-shot-shot-killfeed.json` says the picture was taken.
7. `feel-killfeed1-script-6-kill-feed-remove.json`: `disposed` true; the last leave line says the damage feedback
   was removed by the leave handler; "game still running 30 s after leaving"; no crash folder.
8. `feel-killfeed1-death-status-*.json` after each hitsetup: one deferred death call as in death65b (entry 2's
   status line "deferred calls 1"), so the visible death is undisturbed; overlap census "in the range world 0".

## 8. What is a stand-in, and what is not recovered

- The game's own: the HUD's `ShowKillEvent` and everything after it; the facts (avatar states, causer, tag names)
  read by the adapter from the game's damage execution; `addTag`.
- Stand-in (the server's step): the call itself, its trigger (the adapter's kill), the repeat rule, the empty
  handle, the tag copy by name.
- Not recovered: the killing effect's context (and with it the obituary's context tags, the hit result, the
  headshot test the multicast made from the context's tags); what the server passed to Die as causer and tags; the
  controller delegate at +0x720; the text 0x32a2030 builds for a local victim; the native `ShowKillEvent`,
  `AddToEventFeed` and `ProcessKillScore` bodies; the kill score; feed entries for kills by anyone else.

## 9. Open questions

1. Whether the range's HUD has the event feed widget and an `Obituary` template (`EventEntryClasses`, asset data;
   91609-91623 throws without one).
2. Whether the dummy's team differs from the player's (the kill ceremony needs it, 97243).
3. Whether `OnKillEvent.Add(fn)` with one argument works for a script-declared delegate (only native ones measured).
4. The v65 list passed with 33 steps (run sound65). The patch adds the step to v65 as asked; by the manifest's own
   rule ("an earlier build keeps exactly the list it passed with", manifest lines 8-12) the lead may prefer v66.
5. Applying the patch also gives builds v59 to v64 the v4 hook (same file); it changes nothing announced.
6. The hook has one slot: a later victim-events install is refused while the kill feed holds it.

## Review

Second reader, 2026-11-29, offline. I did not take the builder's report or this note on trust. I re-read the
image, the bundle, the build's adapter, the candidate, the patch and the runner. I changed only the builder's new
files and the patch. Nothing was launched, and nothing a build loads was changed. Scratch work is in the session
scratchpad under `killfeed/`: `scan_calls.py`, `scan_thunks.py`, `lists.ps1`, `mutate.cjs`, and the mutation trees
`mut/0` to `mut/20`. The scratch worktree has been removed.

### R1. What I re-read, and whether it holds

- **The body, READ image+0x31bec60 to 0x31beed4.** rcx is this. The killer is held in r15 (rdx), the context
  object in r14 (r8; it has a vtable, used at 0x31bed90), the victim in r12 (r9), the fifth argument at
  [rbp+0x77] and the sixth at [rbp+0x7f]. With rbp = entry rsp - 0x4f, these are entry rsp+0x28 and +0x30. The
  loop and the class and virtual tests are as section 1 states. **0x31bed25 calls 0x32a2030(controller, killer,
  victim, context, fifth, sixth) before any test of the killer.** Then comes the delegate at +0x720 with r12. Only
  after that, `test r15` and the pawn test (0x31bed3e to 0x31bed5d) guard the BP_InformAboutKill call on [rbp+0x57]
  = this (0x31bee68). The section is confirmed.
- **READ 0x32a2030 to 0x32a213b, and 0x32a213b to 0x32a2240.** The HUD is controller+0x480, with a class test.
  The context is dereferenced **unconditionally** (0x32a20ba `mov rax,[rbx]`). The stub 0x3620840 gets (hud,
  killer, victim, causer = [rbp+0x270] = the fifth, &handle, tags = the sixth), which is ShowKillEvent's order. The
  part after the call compares two unique-id-like objects: controller+0x328 cast to 0x606cfd0, its +0x60/+0x68
  shared pointer and virtual +0x28 (IsValid in shape), against victim avatar+0x100 cast to 0x36dfe50, then +0x2d0.
  Only when both are valid and equal (0x32a2259 to 0x32a2260) does it go on to 0x32a2246 and beyond. This
  supports, as INFERRED, "only when the victim is the local player".
- **READ handler 0x314a555 to 0x314a610.** The multicast is sent only with a context (r15). The killer is
  [rbp+0x128], the causer [rbp+0x138], and the tags are copied from [rbp+0x148] with 0x5481830. Confirmed.
- **New evidence on what Die is given as tags, READ 0x32cec20 to 0x32ced83 (the self-kill continuation).** It calls
  Die (slot 0x808, 0x32ced12) with a **zeroed tag container** (0x32cec85 to 0x32cec94, passed at 0x32ced02) and
  no causer (rsi = 0 at 0x32ced0d). The death note's section 1.2 has the 8-character reflected function passing a
  container built from its one tag argument. So the tags depend on the caller. The two readable callers do not
  pass an execution's source tags. That keeps "the execution's source tags are Die's tags" at INFERRED, and the
  inference is weaker than the table in section 2 suggests.
- **New evidence for the causer** (the death note's section 1.2, READ there, not re-read by me). The handler takes
  ProcessKillScore's item name from the causer's virtual 0x6b8 "when the causer is an equippable (class
  0x35c8500)". So Die's causer could be an equippable item, which is what the candidate passes. That supports, as
  INFERRED, the choice of `GetExecutionSourceEquippableItem`. It does not show that Die always got it.
- **READ bundle.** I re-read 101237-101270 (the fixture's text is word for word, and the first test checks it),
  101271-101275, 91534-91599 (the obituary adds listeners in the two-argument form `Add(this, fn)`), 91055 (8 s),
  97228-97256, 98599-98640 (the ceremony plays a widget animation and sets a timer), 50947-50979, and
  49711/50881. I also checked 51790-51900: the range overrides none of the three kill-score functions or the
  elimination rules. **K4 stands: not clean, nothing built.**
- The native part of `SpectreHUD.ShowKillEvent` (the script's `super` call) was still not found. I scanned the
  exec thunks near the stub (0x3618000 to 0x3628000) and none has its shape. NOT RECOVERED.

### R2. Findings

1. **Serious, not fixable offline: an empty effect context handle is a state no original client saw.**
   0x32a20ba dereferences the context with no test, and the handler sends nothing without one. So every original
   ShowKillEvent got a valid handle. The script side copes (`EffectContextGetOwnedGameplayTags` on an empty handle
   gives empty tags, 91558). The native super's body is not read, so whether it copes is unknown. A crash there
   would show in the proving run as a missing reply, the game not running, or a crash folder. Terms T5, T6 and T10
   catch it. Not changed: a made-up context would break the owner's rule, and the empty handle is the honest
   stand-in.
2. **Minor, fixed: the instrument could make a working entry look failed.** `heard` counted the HUD's broadcast
   only during the call. A broadcast delivered after the call returned was lost, and term 5 would then have failed
   a working entry. Now the candidate also counts `heard-outside` (broadcasts at any other moment while active).
   The term reads `heard + heard-outside = 1`. This also catches any second, foreign kill event in the window.
   I changed both copies; they are still equal from `(function(){` on.
3. **Minor, fixed: two holes in the tests** (R4). An error thrown in the candidate outside the guarded HUD call
   was never exercised, and neither was the rule that a kill skipped for want of a HUD is not a repeat. Three tests
   were added.
4. **Minor, fixed in the patch: a wrong word.** The patch's header paragraph for `mod/restore-local-damage-feedback.js`
   said v4 was "installed by itself in run 'hits1'". In hits1 it was sent by script stage 13 and then carried
   victim-events. It now reads "sent by a script stage in run 'hits1'". The line count is the same, and
   `apply --check` still passes.
5. **Minor, open: the order within the tick differs from the original.** The original body made the HUD call first
   and BP_InformAboutKill last, on the killer's controller. Here the adapter's BP_InformAboutKill (the kill sounds)
   runs first and the HUD call follows in the same flush (damage-feedback-v4.js:117-130). Both happen in one game
   tick. INFERRED: the difference cannot be seen or heard.
6. **Minor, open (the lead decides): the patch changes a file that v59 to v64 and the proven v65 load.** Every build
   before v65 keeps its step list. Measured with `lists.ps1`: the hashes of the v0 and v58 to v64 lists are the
   same before and after the patch, v65 goes from 33 to 34 steps, and the kill feed is step 28, directly after
   damage feedback (27) and before the leave handler (30). But `mod/restore-local-damage-feedback.js` becomes the
   v4 code, which differs only in the hook (null unless set) and `hit.tags`. Runs ver59 to sound65 therefore no
   longer describe the exact file those builds load. That is harmless by `test-damage-feedback.cjs` 23/23, but it
   is not "unchanged". Adding the step to the v65 list after v65 passed follows the precedent of the sound step
   (commit d68c5e2), but it is against the manifest's own sentence at lines 8-12.
7. **Not a defect: one entry per kill.** I checked each case against the code. Two zero-health changes: the
   adapter announces a kill only for the application that crosses from above zero (restore-local-damage-feedback.js:106).
   Several applications in one tick are chained through `later` (138-146), so at most one crosses. The repeat guard
   covers the rest. The dummy replaced after 1.5 s: a new pawn on the recycled avatar state, so it is a new death,
   as tested. A kill by an ability: the causer is whatever the execution names, or null. ShowKillEvent and the
   obituary only pass the causer on, and a null causer is tested. A hit on a dead body is notApplied, or a non-kill
   that re-arms nothing harmful. Its own bodies: the adapter's selfDamage, never announced. A second range entry:
   the script context is new, and the step or stage installs again. Installing twice: the already-installed path is
   tested.
8. **Not a defect: it would run.** All result labels and local names are lower-case or hyphenated (the test scans
   them). The game names used are the game's (`ShowKillEvent`, `OnKillEvent`, `TagName`, `GameplayTags`,
   `NumKillsThisRound`, `GetShortPlayerName`, `GetHUD`). The HUD is reached as the image reaches it: the
   controller's HUD with a SpectreHUD class test. Script methods on the game's objects are reachable from an
   injected script: MEASURED, through the adapter's BP_InformAboutKill kill sounds. Every path into the game is
   inside a try. The consumer never throws into the adapter (now tested). Dispose puts back the earlier consumer
   and removes its own listeners. The leave handler line is in the patch, and the patched `test-range-leave.cjs`
   fails without it (2 failures, measured in the worktree).

### R3. The patch, re-checked

`git -c core.autocrlf=false apply --check tools/pending/v65-kill-feed-setup.patch` in the working folder: exit 0.
The patch is LF only. I made a scratch worktree with `git -c core.autocrlf=false worktree add --detach`, applied the
patch and copied in the three new files. Results:
- `test-range-setup-manifest.ps1` PASS.
- `test-range-leave.cjs` 3/3.
- `test-kill-feed.cjs` 20 pass, 1 skipped (no bundle there).
- `test-victim-events.cjs` 14/14.
- `test-damage-feedback.cjs` 23/23.
- The patched adapter's code from `(function(){` on is byte-equal to `mod/candidate/damage-feedback-v4.js`.

The negative checks also hold. With the unpatched manifest, the patched manifest test fails ("v65: the kill-feed
step must follow the damage feedback step"). With the unpatched leave handler, `test-range-leave.cjs` has 2
failures.

A trap I hit on the way: a plain `git checkout -- .` inside that worktree, run without `-c core.autocrlf=false`,
rewrote the files with CRLF. The patch then did not apply, and the tests ran against the unpatched files. Always
recreate the worktree.

### R4. Breaking the candidate: what the tests catch

`mutate.cjs` makes each change in both copies, so that the setup-copy test does not catch it trivially.
Twenty-one changes:
- no repeat guard
- no re-arm on a damaging hit
- killer and victim swapped
- an extra BP_InformAboutKill (repeating the adapter)
- dispose not putting back the earlier consumer
- dispose leaving the HUD listener
- errors thrown into the adapter
- the word not taken once
- no `live()` check
- the earlier consumer not called
- the tags not passed
- a made-up context
- the causer dropped
- the repeat recorded before the HUD check
- feed-calls counted on failure
- the victim player-state check removed
- the repeat keyed by victim only
- `attached` always true
- the already-installed check dropped
- an upper-case label
- the hook check dropped

Before the review, 19 were caught and 2 MISSED: "errors thrown into the adapter" and "repeat recorded before the
HUD check". After the three added tests, all 21 are caught, and `tools/test-kill-feed.cjs` gives tests 21, pass 21.

### R5. The proving run, corrected

The stage list stands as the builder gave it. Compared stage by stage with `tools/run-hands-off-session.ps1`
(header lines 20-66, the hitsetup stage at 1625-1648, the script stage at 296-315) and `logs/hands-off-death65b.txt`,
nothing in it is unsupported:
- 'hitsetup' is used once per range entry.
- v4 and the candidate come after 'gate' and before 'hitsetup'. hits1 sent v4 before 'gate', and either order
  passes 'hitsetup', because it judges deltas.
- Script stages are numbered 1 to 6 in command order. Files are `feel-killfeed1-script-<n>-<file name without
  .js>[-<word>].json` (run-hands-off-session.ps1:307-308).
- **The run must use the unpatched tree.** With the patch applied, the v4 stage and the install stage would both
  answer "already installed", and term T4 would not hold.

Timing, corrected. The kill is not "about 5 s before the next stage". In death65b the adapter's kill row has
`at` 1795955864088 (`logs/feel-death65b-feedback-2-adapter.json`). The game's clock read 1795955810450 at the
practice start logged at 05:36:50.717. So the kill was at about 05:37:44.1, and the next stage began at 05:37:47.944:
about 3.9 s. A picture sent right after 'hitsetup' therefore lands about 4.5 s after the kill (INFERRED from those
times). The entry starts hiding at 8 s (91055), so there are about 3.5 s to spare. Because the margin is not large,
the run now measures it (term T8).

    powershell -NoProfile -ExecutionPolicy Bypass -File tools\run-hands-off-session.ps1 -Tag killfeed1 -BuildVersion 65 -Stages gate,hitsetup,script:mod/probe/screen-shot.js:shot-control,deathstatus,overlapcensus,leave,reenter,gate,deathstatus,script:mod/candidate/damage-feedback-v4.js,script:mod/candidate/kill-feed.js:install,hitsetup,script:mod/probe/screen-shot.js:shot-killfeed,script:mod/candidate/kill-feed.js:report,script:mod/candidate/kill-feed.js:remove,deathstatus,overlapcensus,leave

Terms (all files are under logs/; the tree is unpatched):
- **T1** `hands-off-killfeed1.txt`:
  - The first-entry load line says "33 setup steps ran in-game".
  - There is a line "reenter: second range entry completed its in-game setup".
  - Its last line is "session killfeed1 completed with the game still running".
- **T2** The line "damage feedback from the range setup (feedback-1): PASS". If it is FAIL (a lost shot in the
  first entry), the control terms T9 (the control picture) and T10's status-1 are not judged. Everything else is.
- **T3** The line "(feedback-2)" is PASS. Alternatively it is FAIL only in this way: its `sounds [...]` begins with
  the eight expected names in order (run-hands-off-session.ps1:1641), its counters read `executions +6, kills +1,
  leftToGame +0, notApplied +0, notAvatar +0, otherShooters +0, sent +6, unmatched +0, unsolicited +0`, and
  `feel-killfeed1-feedback-2-adapter.json` has `"errors":[]`. In that case the extra sounds are the HUD's own
  (probably the kill ceremony) and are named as an open question, not counted as a failure. The line before
  'hitsetup' in entry 2 ("damage feedback as the range setup left it") shows `"version":4`.
- **T4** `feel-killfeed1-script-2-damage-feedback-v4.json`: `installed` true, `hooked` true, `errors` [].
  `feel-killfeed1-script-3-kill-feed-install.json`: `installed` true, `attached` true, `chained` false,
  `adapter-version` 4.
- **T5** `feel-killfeed1-script-5-kill-feed-report.json`:
  - `hits-seen` 6, `kills-seen` 1, `feed-calls` 1.
  - `skipped-no-hud`, `skipped-no-avatar-state`, `skipped-no-victim-player-state`, `skipped-repeat` and
    `tags-unavailable` are all 0.
  - `errors` [], `attached` true, `listening-huds` 1.
  - `recent` has exactly 1 row with `sent` true.
  - In that row: `killer` and `victim` are non-empty, neither is "null", and they differ. `causer` begins with
    "[BP_Pistol_SemiAuto_C_". `tags` is non-empty. `placed` equals the number of distinct names in `tags`.
- **T6** The same file: `heard` + `heard-outside` = 1, meaning the HUD's own function ran to its broadcast and no
  other kill event came. `heard` 1 means delivery is synchronous. If `errors` has a "listen:" row, T6 cannot be
  judged. A sum of 0 without one fails T6.
- **T7** `feel-killfeed1-script-6-kill-feed-remove.json`: `disposed` true.
- **T8** Picture timing. Take the time of the last `asked` row in
  `feel-killfeed1-script-4-screen-shot-shot-killfeed.json`, whose label is "killfeed", and subtract `recent[0].at`
  from T5. The result is between 0 and 8000 ms. The same file says `taken` true and `failed` 0.
  `feel-killfeed1-script-1-screen-shot-shot-control.json` says `taken` true.
- **T9** The transcript says "pictures: 2 moved to logs". Only then are the files `shot-killfeed1-001.png` (the
  control, entry 1) and `shot-killfeed1-002.png` (the candidate's entry) as named.
  - On 001, the feed area shows no kill entry.
  - On 002, the feed area shows one entry with T5's `killer` and `victim` names.
  This term needs a person to look. T5, T6 and T8 do not, and they decide whether the HUD built the entry.
- **T10** Death status and overlap:
  - `feel-killfeed1-death-status-1.json`: the status line says "deferred calls 1", for the kill in entry 1.
  - `-2`: "deferred calls 0" (after 'gate' in entry 2).
  - `-3`: "deferred calls 1".
  - So the visible death runs as in death65b (status 2, 4 and 5 there).
  - Both "overlap census N: instances in the range world still on an image table: 0 (must be 0: holds)" lines are
    present.
  - Both leave lines contain `"damageFeedback":"removed by the leave handler"`.
  - There are two lines "after leaving: game still running 30 s after leaving the range".
  - No new crash folder.

### R6. Open, beyond those in section 9

- The native body of `SpectreHUD.ShowKillEvent`, and whether it accepts an empty handle (R2.1).
- Whether the kill ceremony plays an interface sound (T3's alternative).
- Section 0 item 5 and section 6 say 18 tests. There are now 21 (21 pass in the working folder; 20 pass and 1 is
  skipped where the bundle is absent).
