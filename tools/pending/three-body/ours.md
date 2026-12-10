# Three bodies: what in OUR setup, bridge, tools and agent side assumes two (December 9, read only, nothing run)

Marks: READ (file:line or address), MEASURED (a log), INFERRED (from what). Nothing was built, launched or run for this note.

How the bodies are found, in short. Our scripts find the local player's bodies in four ways:
(a) the player state's list: `ps.getAvatarPawns()`, `ps.getValidAvatarStates()` or `ps.AvatarStates` plus `ps.getAvatarPawn()`;
(b) the pawn in control: `LocalRangeController.K2_GetPawn()` or the bridge's `LocalRangePawn`;
(c) "the other one" by the game's own `ps.GetNextUncontrolledAvatar()`;
(d) by player state only (owner/source player state equals the local one), which never counts bodies.
No script uses a fixed index such as `[0]`/`[1]` into the body list (READ, grep of every v68 step for `[1]`, `AvatarStates`, `getAvatarPawns`, `getValidAvatarStates`; the `[1]` hits are regex groups and pair records, not bodies).

## 1. The forty setup steps of build v68

Order computed by reading `Get-RangeSetupSteps` (READ, tools/range-setup-manifest.ps1:20-149): 25 base steps, +1 from v59, +6 from v60, +4 from v65, +4 from v68 = 40 (INFERRED from the code; the function was not executed). The same forty, in the same order, ran in the last recorded setup (MEASURED, logs/range-setup-result.txt of December 7, steps 0-39, all ok; `localpresentation` failed once and was accepted on retry; `configure-native-local` answered `"avatars":2`, `restore-local-swap-queue` `"bodies":2`, `finish-practice-readiness` `"avatars":2`, and runtime/native-weapon-presentation-result.json `"candidate":"v68","boundWeapons":2,"equippedBodies":2`). Step numbers below are 1-based. From v51 the launcher writes the list to runtime/range-setup-manifest.txt and the bridge runs it in one in-game pass (READ, tools/start-merged.ps1:187-193; tools/LocalRangeBridge.cpp:955-976). A step fails the whole setup unless its reply contains its check strings; only native steps marked `1` are retried, for 10 s (READ, LocalRangeBridge.cpp:948, 966-973). So every `throw` or a missing `"installed":true` below stops the range setup with the player's input held.

"Once" = acts on the player, controller or game once; "per body" = installs something for each body; "two" = requires exactly two.

| # | Step | Acts | Finds bodies by | With three bodies (INFERRED from the lines given) | Change |
|---|------|------|-----------------|------------------------------|--------|
| 1 | candidate/arm-practice-readiness.js | once (controller input hold) | none | unaffected | none |
| 2 | recovery-status.js | once, reads every body | (a) getAvatarPawns, (b) | `cleanBaseline` requires `avatars.length === 2` (READ, mod/recovery-status.js:32): reply lacks `"cleanBaseline":true`, setup FAILS at step 2 | script |
| 3 | C recoverylocal | per state machine, per weapon (bridge) | object-array walk | general, see section 2 | none |
| 4 | configure-local-range.js | once, pawn in control (`LocalRangePawn.EnableInput`) | (b) | unaffected | none |
| 5 | configure-original-shop.js | once (game state) | none | unaffected | none |
| 6 | configure-native-local.js | per body (Role 2, movement-state flag `+0x108`) | (a) | throws "Exactly two original avatars required" (READ, mod/configure-native-local.js:9): setup FAILS. The loop at 17-23 is already general | script |
| 7 | restore-local-input-preferences.js | once (controller) | none | unaffected | none |
| 8 | configure-local-boundaries.js | once (door) | none | unaffected | none |
| 9 | prepare-local-identity-cache.js | once | none | unaffected | none |
| 10 | C overlapidentity | per overlap component/class (bridge) | class constructors | general (INFERRED: keyed by class, LocalOverlapIdentity.h:84, 478, array of 256 at :9) | none |
| 11 | C localpresentation | per fixed-tick group, plus aim table per body | all groups of the manager; aim: controlled pawn + weapon owners | general; groups re-flagged every history pass (READ, LocalRangeBridge.cpp:379-391); aim walk up to 8 bodies (READ, LocalAimPresentation.h:171-181) | none |
| 12 | C restoreweapons | per weapon, per projectile class, per post-process component | player state of the pawn in control (`pawn+0x2c8`) | general: every weapon whose avatar's player state is the local one is registered, now and by the 750 ms refresh (READ, LocalRangeBridge.cpp:91-99, 175-229, 750-763) | none |
| 13 | restore-local-buying.js | once (economy hooks); per purchase on the named pawn | (a) membership check | general (READ, mod/restore-local-buying.js:18, 46) | none |
| 14 | restore-local-sponsors.js | per body (`InitializeAvatarInventoryBySponsor` for each avatar state) | (a) | `onChanged` returns early unless `avatars.length===2 && pawns.length===2` (READ, mod/restore-local-sponsors.js:30): the step still answers installed, but NO body gets its kit inventory and the inventory-ready subscribers (siphon wave) never fire. Silent loss, not a setup failure. The grant loop at :39 is general | script |
| 15 | restore-local-puck.js | once (replaces `LibDuality.SpawnRedeployDiscForPlayer`, the server's factory) | (b) owner, (c) `ps.GetNextUncontrolledAvatar()` for the target | the redeploy target is "the next uncontrolled avatar" (READ, mod/restore-local-puck.js:22): with two uncontrolled bodies the puck moves whichever the game's routine returns, not the body of the puck's colour. This is the one place where "which teammate a puck is for" must be decided | script (design: owner's colour choice) |
| 16 | restore-local-screen-effects.js | once (prototype) | none | unaffected | none |
| 17 | restore-local-world-sounds.js | once | player state only | unaffected (READ, mod/restore-local-world-sounds.js:64) | none |
| 18 | restore-local-more-sounds.js | once; own bodies computed per call | (a) AvatarStates + getAvatarPawn | general (READ, mod/restore-local-more-sounds.js:109-114) | none |
| 19 | restore-local-operation-sounds.js | once; per call | (a) | general (READ, mod/restore-local-operation-sounds.js:73-78) | none (comment at :18 says "two bodies") |
| 20 | restore-local-viewer-sounds.js | once; per call | (a) | general (READ, mod/restore-local-viewer-sounds.js:71-77) | none |
| 21 | restore-local-all-operation-sounds.js | once | player state, any owner | general; comments at :3 and :19 say "two bodies" (READ) | none |
| 22 | restore-local-swap-queue.js | per body (one binding per `GA_Swap_C_` ability) | (a) | throws "Two original bodies required" (READ, mod/restore-local-swap-queue.js:15) and "Expected one original swap ability per body" when bindings != 2 (:43): setup FAILS. The tick at :29-32 resumes only when `ps.GetNextUncontrolledAvatar()` equals the swap state machine's `TargetNextPawn`; with three bodies a queued swap to a body the game's "next" does not return would be cancelled (INFERRED from :29-32) | script |
| 23 | restore-local-grenades.js | once | player state (owner's) | general (READ, mod/restore-local-grenades.js:20, 28) | none |
| 24 | restore-local-explosion-actors.js | once | source player state | general (READ, :195) | none |
| 25 | restore-local-explosion-notice-only.js | once | none | unaffected | none |
| 26 | restore-local-hidden-grasp.js | per trap | source player state | general (READ, :55) | none |
| 27 | restore-local-hull-mine.js | per mine | source player state | general (READ, :44) | none |
| 28 | restore-local-siphon-wave.js | per body (one binding per avatar's Monark item) | (a) getValidAvatarStates | the manager waits unless `avatars.length===2` (READ, mod/restore-local-siphon-wave.js:49) and the core throws "two-owned-avatars-required" (:286). The step itself answers installed (manager only), so no setup failure; with three bodies Siphon Wave would never be wired (INFERRED from :49, :325-337) | script |
| 29 | restore-local-barrier-sections.js | once; per barrier, its own `pawn.AvatarState` | the placing pawn | general (READ, :70) | none |
| 30 | restore-local-dummy-lifecycle.js | per dummy | dummy class | unaffected | none |
| 31 | restore-local-damage-feedback.js | once | shooter's player state | general (READ, :106-110) | none |
| 32 | restore-local-kill-feed.js | once (HUD's own `ShowKillEvent`) | victim/killer states | general | none |
| 33 | restore-local-enemy-presentation.js | per dummy | "mine" = getAvatarPawns or pawn in control (to exclude own bodies) | general (READ, :117-118) | none |
| 34 | restore-local-offline-ui.js | once (chat, pause menu, lobby panels, audio output) | none | touches no body HUD (READ, whole file 1-73) | none |
| 35 | restore-local-actor-state-machines.js | per placed actor | source/instigator player state | general (READ, :154-156) | none |
| 36 | restore-local-navigation.js | once (leave handler disposes the others) | none | unaffected | none |
| 37 | recovery-status.js (again) | as step 2 | (a) | FAILS as step 2 | script (same line) |
| 38 | C weaponpresentationstatus | counts equipped bodies | weapon bindings | `equippedOwners[2]`, stops at 2, requires `equippedBodies==2` (READ, LocalRangeBridge.cpp:529, 543, 551): with three it still answers ok (counts the first two) and never checks the third | bridge (to check three) |
| 39 | candidate/synchronize-practice-audio-state.js | once | none | unaffected | none |
| 40 | candidate/finish-practice-readiness.js | per body check | (a), (b) | throws "Original avatar/view initialization incomplete" unless `pawns.length===2` (READ, mod/candidate/finish-practice-readiness.js:11): setup FAILS. The per-body checks at :12-16 are general | script |

The native commands are sent only from the manifest in v68 (steps 3, 10, 11, 12, 38). The older step-by-step path in tools/start-merged.ps1 (for builds before v51) carries its own two-body message: "Recovery requires a standalone original range with two player bodies" (READ, tools/start-merged.ps1:248); it is not used by v68 (READ, :187-189 require the in-game path for this build's options; INFERRED that v68 takes it).

Summary for the setup: five steps would stop the setup with three bodies (2, 6, 22, 37, 40), two would silently lose a feature (14 sponsors and, through it, 28 siphon wave), one decides the redeploy target by "the other body" (15 puck), and the bridge's status step (38) counts to two. Everything else is keyed to the player state or the pawn in control and is already general.

## 2. The bridge (tools/LocalRangeBridge.cpp and the tools/Local*.h it includes)

Nothing in the bridge counts the local player's bodies except one status command. It recognises "a body of the local player" by player state (pawn `+0x2c8`, or its avatar state `pawn+0xc50` then `+0x100`), and it finds bodies by walking the engine's object array or by the owners of the weapons it has bound. Every walk has room for at least eight bodies.

| Command / part | Installs per | How it reaches bodies | Two-body limit? |
|---|---|---|---|
| `recoverylocal` (`installNativeLocal`, LocalRangeBridge.cpp:238-253) | per state machine (each live state holder with local authority gets a copy of the table, up to 4096, :175-199) and per weapon (`registerOriginalWeapon`, :91-132) | walks the whole object array once, then again every 750 ms in slices (`refreshNativeLocalSlice`, :210-229) | none. A body or weapon made after setup is picked up by the next pass (INFERRED from :183-186, :213-229) |
| `overlapidentity` (LocalOverlapIdentity.h:667) | per overlap class and component (bindings[256], :9) | class constructors, not bodies | none |
| `localpresentation` (:722-749) | per fixed-tick group (flags `+0xb8`/`+0xb9`, all groups of the manager) | every group; the same flags are set again on every history pass (`recycleLocalHistory`, :379-391). Then `configureAimPresentation(pawn)`: aim table per body, walk of the controlled pawn plus weapon owners, `bodies[8]`, views[16] (LocalAimPresentation.h:43, 171-181), refreshed by a timer (LocalRangeBridge.cpp:1078-1080) | none |
| `restoreweapons` (:750-766) | per player (stores `localWeaponPlayerState` from the controlled pawn), then per weapon (bindings[256], LocalWeaponPresentation.h:21), per weapon ability (LocalTargetHits.h:6, [256]), per projectile (LocalProjectilePresentation.h:6, [64], decided by player state, :55-63), per post-process component ([512]) | player state | none |
| `weaponpresentationstatus` (:527-566) | nothing; a check | weapon bindings whose owner's avatar has the local player state | YES: `uintptr_t equippedOwners[2]` (:529), stops at two (`equippedBodies<2`, :543), success needs `equippedBodies==2` (:551). With three bodies it passes on the first two found and never looks at the third. A new bridge build is needed only if the third body's weapon is to be checked |
| `aimstate`, `servercalls` diagnostics (:681-713) | per body | controlled pawn + weapon owners, `bodies[4]` (:683) | room for four; general |
| death presentation (LocalDeathPresentation.h) | per dying dummy | excludes the local player's own bodies by player state (:148) | none for our bodies |
| script exposure (`LocalRangeController`, `LocalRangePawn`, :647, :888) | once | the controller and the pawn in control | one pawn by design |

Fixed arrays of two in the bridge: only `equippedOwners[2]` (READ, LocalRangeBridge.cpp:529). The 2-element arrays `localPostFunctions[2]` (LocalPostProcessPresentation.h:8) and `byName[2]`/`named[2]` (LocalOverlapIdentity.h:458) hold functions and class names, not bodies (READ). `check[2]` in `LifeStep` (:847) is the two success strings of a setup step.

Conclusion for the bridge (INFERRED from the reads above): the installs that matter for play (state machines, weapons, abilities, projectiles, aim tables, fixed-tick groups) already reach any number of the local player's bodies, including one made after setup, through the periodic refresh. The only change is the status count of step 38, and that is a check, not an install: it needs a new bridge build if it is to report three; leaving it as is would not fail the setup.

## 3. The tests and the runner

Runner (tools/run-hands-off-session.ps1) and launcher:
- The launcher's older step-by-step path throws unless `cleanBaseline` (READ, tools/start-merged.ps1:248 and :315, messages "two player bodies", "two-body range baseline"); `cleanBaseline` itself is the two-body test in mod/recovery-status.js:32. One script change there covers the manifest steps 2 and 37 and these two launcher lines; the messages would need new words.
- Stage `swap` (runner :1555-1558): "Swap to the other body and back" with the original `UseDualitySwap` input twice. With three bodies the second swap goes wherever the game's swap goes (its target is `GetNextUncontrolledAvatar`, bundle 19600, 19709), not necessarily back. A third-body form needs a stated target and a check of which body is possessed after each swap.
- Stage `puck` (:1560-1563) and stage `gate` (:1677-1695 with mod/probe/through-gate.js): throw, then swap "to the body it places". through-gate.js reports `swapped` as "the possessed body changed" (READ, mod/probe/through-gate.js:48, 57-97); with three it cannot tell the placed body from the third. A third-body form must record which body the puck moved (the puck factory's record already keeps `target`, mod/restore-local-puck.js:24) and compare it with the body swapped into.
- Probes that refuse anything but two bodies (READ): mod/probe/bot-control-facts.js:81, mod/probe/bot-fire-eligibility.js:74 ("Original two-body player roster required"), mod/probe/kit-select.js:133 (`missing: 'not two bodies'`, read by the runner's `kits`/`kitsthree` stages, runner :685-688, :1865). mod/probe/kit-abilities.js:96 checks membership only (general) but its message says "two bodies".
- Probes that assume "the other body" is one: mod/probe/first-aim.js:475-477 and first-aim-2.js:500-502 (finds the holder of a weapon among all bodies, general, then swaps with the game's swap, which goes to the game's "next" body, not necessarily the holder; INFERRED); mod/candidate/other-body-ai-move.js:97-99 skips unless exactly one body the player is not in.
- Probes already general (READ): mod/probe/ability-effect-state.js:15, hit-facts.js:80, server-facts.js:82/106, kill-facts.js:113-119, match-load.js:269-272, match-range-facts.js:231-233 (reads `next-uncontrolled` and the body list; useful as is to see what the game's "next" returns with three).
- Offline tests (tools/test-*.cjs) that build exactly two stand-in bodies: tools/test-practice-readiness.cjs:19 (`[0,1].map`), tools/test-other-body-ai-move.cjs (two bodies, "break 6", :114), tools/test-kit-probes.cjs:90/393, tools/test-match-range-facts.cjs:2. Each script change above needs a three-body case in its test; the swap-queue, sponsors, siphon-wave and recovery-status steps would need theirs added (whether such tests exist for them was not checked beyond the grep: tools/test-*.cjs naming `getAvatarPawns`/`getValidAvatarStates` are listed in this section's grep, and none of them is for swap-queue, sponsors or siphon-wave; NOT ESTABLISHED whether other tests cover those steps by another name).

## 4. The agent side

- `agent/squad-command-router.cjs` is already general to three: callsigns `alpha` yellow, `beta` blue, `omega` red (READ, :28); one slot per callsign (:48); a snapshot may hold one to three bodies (:99-104); the human's body is never commandable (:124, :147); each other body is leased and revoked on its own (:114-129). `agent/squad-tools.cjs` takes its enum from the same table (READ, :10, :21, :28). The voice server registers the same four tools (READ, agent/voice/server.cjs:8; its test uses `beta`, agent/voice/test-server.cjs:59).
- `agent/clone-command-router.cjs`, `agent/eleven-client-tools.cjs` and `agent/integration-contract.json` are the earlier two-body form ("the other body", integration-contract.json:17); per SQUAD-SOCKET.md:11 they are kept unchanged. Not to be used for three.
- What the socket expects from the game for a third body (READ, agent/SQUAD-SOCKET.md:37-38): snapshots `{sessionId, revision, ready, humanBodyId, bodies:[{id, callsign, alive, inTransition}]}` with callsigns assigned by the game side, and an executor that writes the original input of one body. None of this exists (READ, agent/DRIVING-BODIES.md:238-245, 262-272): no `revision`, no callsigns, no clean id string, no executor; the unpossessed body has no input of its own (DRIVING-BODIES.md:17-23). For three bodies the snapshot needs, per body: which callsign (the colour mapping is new design, the owner's), `inTransition` for a swap (the body's `GA_Swap` state machine, as restore-local-swap-queue.js reads it) and for a puck move (the active redeploy actor and its target; the puck factory's `record.target` names the body, restore-local-puck.js:24). The router itself needs no change for three.
- The router's rule "the human's body can never be commanded" fits the owner's rule "if you are using one character you can't use their puck" (INFERRED from SQUAD-SOCKET.md:27 and the owner's words in scout.md).

## 5. The HUD

What the game itself draws for the other body (READ in the bundle, runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js):
- `JS_PlayerStatusSpectreStatusWrapper` (UI/Hud/JS_PlayerStatusSpectreStatusWrapper.ts, from 96568): exactly two status widgets, `SpectreStatusWidget0` and `SpectreStatusWidget1`, filled from `avatarStateArray[0]` and `[1]` (96595-96596), and an `AvatarSwitcher` with two pages chosen by "is widget 0 the viewed avatar" (96602); the swap call-to-action looks for the one inactive avatar with `find` (96610-96611). A third avatar state is not shown at all.
- `PlayerStateWidget` (UI/Widgets/PlayerStateWidget.ts, from 195907): `AvatarWidgetPrimary` for the primary avatar, `AvatarWidgetSecondary` for every other one (195955-195962): with three, the secondary slot is set twice and shows the last one (INFERRED from the loop).
- Combat report: `PlayerTab1`/`PlayerTab2` with avatar indexes 0 and 1, `AvatarStates[0]`/`[1]` (90340-90356).
- The per-avatar widgets themselves are general: `AvatarStateWidget` (184623) with `SetWidgetAvatarState(playerState, avatarState, avatarIndex)`, `JS_AvatarBottomBarWidget` (89769, portrait, health, heal/damage sounds) and `JS_AvatarHeaderWidget` (102077, portrait, health bar, dead image).
- The puck's state: `JS_RedeployStatusWidget` (96718) and `JS_RedeployEquipmentWidget` (92586), `JS_RedeployCountdownWidget` (93385). How they choose which body they speak of was NOT READ.

What our steps touch there (READ): nothing. mod/restore-local-offline-ui.js only hides the chat widget, adapts the pause menu's match type, restricts lobby progression panels and applies the saved audio output (whole file, 1-73). mod/restore-local-kill-feed.js calls the HUD's own `ShowKillEvent` (kill feed, not bodies). No step sets a status widget, a portrait or an avatar index.

So a third body would be shown by none of the game's own two-slot HUD containers (INFERRED from the lines above). Whether the widget blueprints have room for a third slot was NOT READ (the layouts are assets, not script). Showing it at all means either a third instance of the game's own `AvatarStateWidget` subclass, given `SetWidgetAvatarState(ps, avatar, 2)`, placed by us (new design, since the original has no third slot), or the old prototype's way.

The old prototype's labels (READ, mod/squad-labels.js:1-43, with mod/setup-squad.js:102): one small widget per body made by hand (`UJavascriptWidget` with a `UBorder` and a `UTextBlock`, dark translucent background, 16-point text, 210x30), projected over each body 110 cm above it, 25 times a second, hidden for the body the player is in and while the buy menu is open; the text was the colour's name in capitals (`YELLOW`, `RED`, `BLUE`), tinted with the body's colour; enemies got `ENEMY n / <health> HP` or `/ RESETTING`. Roster order there: `[yellow, red, blue]` with `colors: ['yellow','red','blue']` (setup-squad.js:102). It drew names over bodies only: no health bar, portrait or puck state for the squad. It depended on `global.Merged`, which every current step refuses (e.g. mod/configure-native-local.js:6), so it cannot be loaded beside the current setup as it is.

## Sorted list

Already general (no change):
- Bridge installs: `recoverylocal` (state machines, weapons, by object walk and 750 ms refresh), `overlapidentity`, `localpresentation` (all groups, re-flagged each history pass; aim tables for up to 8 bodies), `restoreweapons` (by player state), projectile display, target hits, death presentation.
- Script steps keyed to the player state or the pawn in control: 1, 4, 5, 7-9, 13 (buying), 16-21 (screen effects and the five sound steps; own bodies computed per call), 23-27, 29-36, 39.
- Agent router and tools: three callsigns with colours, 1-3 bodies per snapshot.
- Probes reading all bodies: ability-effect-state, hit-facts, server-facts, kill-facts, match-load, match-range-facts.

Needs a script change:
- mod/recovery-status.js:32 (`avatars.length === 2`; steps 2 and 37; also the launcher's messages tools/start-merged.ps1:248, :315).
- mod/configure-native-local.js:9.
- mod/restore-local-sponsors.js:30 (silent: no kit inventory for any body; siphon wave never wired).
- mod/restore-local-swap-queue.js:15, :43, and the resume rule :29-32 (`GetNextUncontrolledAvatar` must equal the swap's `TargetNextPawn`).
- mod/restore-local-puck.js:22 (redeploy target = the game's "next uncontrolled"; the colour choice goes here, by the owner's design).
- mod/restore-local-siphon-wave.js:49, :286 (silent).
- mod/candidate/finish-practice-readiness.js:11.
- Probes/tests: bot-control-facts.js:81, bot-fire-eligibility.js:74, kit-select.js:133, through-gate.js:48/95, first-aim(-2) swap target, other-body-ai-move.js:99; runner stages `swap`, `puck`, `gate`; tests test-practice-readiness.cjs:19 and the tests of each changed step.
- Agent: the game-side snapshot (callsign per body, revision, clean id, inTransition per body) and an executor; none exist.
- A HUD for the third body: none of ours exists; the game's containers hold two.
- Comments saying "two bodies" in operation-sounds.js:18 and all-operation-sounds.js:3/19 (wording only).

Needs a new bridge build:
- Only `weaponpresentationstatus` (LocalRangeBridge.cpp:529, 543, 551) if it is to check three equipped bodies; as is it passes with the first two.

Not established:
- Whether the game's own HUD blueprints have a third slot (assets not read); how `JS_RedeployStatusWidget` picks its body.
- Which body `GetNextUncontrolledAvatar` returns with two uncontrolled bodies (native; the game-side readers' question).
- Whether a third body made after setup gets its kit inventory by the game's own path without our sponsor step.
- Whether any offline test besides those named covers swap-queue, sponsors or siphon wave.
- That the bridge's refresh really registers a third body's weapons and state machines: read, not measured.
