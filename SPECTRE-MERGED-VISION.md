# Spectre Merged — Complete Project Vision

**Prepared November 15, 2026**  
**Purpose:** A conceptual project brief for continuing the existing work, or orienting a new team as though it were approaching the project for the first time.  
**Status:** An active restoration with substantial partial progress. The intended experience described here is not a claim that every system already works.

## 1. The project in one page

Spectre Merged is a locally playable restoration and extension of Spectre Divide. Its foundation is the original game's feel: responsive movement, a stable first-person camera, distinctive weapons, accurate hit interactions, readable effects, complete sound, and the relationship between a player and their second body.

The first complete experience should be simple. The player opens the launcher, enters the original-style menu, customizes their characters and equipment, selects Practice, and arrives in a fully functioning training range. They can move, aim, fire, reload, buy, use equipment, throw the puck, and switch bodies with the consistency they remember from the original game. Leaving the range, changing settings, and returning should work just as reliably.

The next defining feature is a voice-commandable clone. The human directly controls one body, while an ElevenLabs voice agent can control the other. When the human switches bodies, agent control follows the newly inactive body. The game remains responsible for movement, collision, weapons, damage, and whether an action is allowed. The agent expresses intent and carries out supported actions within those rules.

The longer-term experience expands onto one restored production map with opposing teams, complete match mechanics, and characters that can receive either direct player input or agent input. Agents may eventually follow voice orders, act independently within assigned roles, or participate in designed scenarios. This creates a foundation for AI-driven gameplay and content without making the basic game depend on an AI system.

The working approach is preservation first. Keep the progress, recovered knowledge, useful community work, original assets, working integrations, and test evidence. Improve or replace individual pieces when necessary, while maintaining a dependable way to return to the previous state.

## 2. The intended identity

The user-facing project is **Spectre Merged**. Its launcher, shortcuts, local session labels, and project-facing messaging should use that identity consistently.

The player should not encounter obsolete Revival bug-reporting prompts, unavailable community services, or references that make the experience appear to belong to another active launcher. Where an action is unavailable, the interface should explain that plainly or keep it appropriately locked.

Community restoration work is part of the project's foundation. Keep its provenance, credits, and applicable notices in the project records. Removing obsolete product messaging does not mean erasing the origins of the work.

The visual and mechanical baseline remains Spectre Divide. New agent features should feel like a coherent extension of that baseline. They should not require replacing recognizable menus, weapon behavior, or character presentation simply to make integration easier.

## 3. Scope and order of importance

The project has three major horizons. They share a foundation, but they are not all prerequisites for the next playable build.

| Horizon | Intended outcome | Priority |
|---|---|---|
| Original Practice restoration | A reliable menu-to-range experience with the human and their original body double | Immediate |
| Voice-controlled clone | A useful, interruptible voice companion inhabiting the inactive body | After core gameplay is dependable |
| One-map team experience | Opposing teams, original match systems, and agent-ready characters | Later expansion |

Within Practice restoration, the current priority is loading and movement stability, original recoil, gun effects, and audible, synchronized weapon sound. These are central to whether the game feels playable. Damage, target reactions, equipment, buying, settings, cosmetics, and the surrounding interface must then reach the same standard.

Online multiplayer is deferred. Local play should not require matchmaking, a public game server, or a community population. That does not mean future networked play is excluded; it means the present architecture should not make it necessary.

A full competitive ecosystem, ranked progression, storefront transactions, and live-service account infrastructure are outside the immediate restoration target. Their absence should not prevent customization, Practice, or later local matches from functioning.

## 4. What already exists and must be preserved

This is a fresh statement of the vision, not a request to discard the implementation.

The existing project contains a local launcher and backend, original client assets, restoration adapters, native integration work, recovered gameplay knowledge, an inventory, development plans, test tools, and substantial logs. These collectively represent progress that would be expensive to recreate.

The latest completed build identified in the local launcher record is **v50**, built on November 4, 2026. The following is an evidence snapshot from existing files, not a new playtest performed while preparing this document.

| Area | Progress worth retaining | Remaining qualification |
|---|---|---|
| Launcher and local services | Menu-first launch, local backend and database, explicit Practice selection, and selection of the newest completed build | Reliable recovery across failures and repeated sessions remains part of acceptance |
| Original two-body range | Successful range entry with two original avatars and the camera attached to the active body | A successful startup does not establish sustained movement stability |
| Input and recoil settings | Recovery of the original saved input-preference handoff; a short v50 pistol observation recorded three shots with weapon aim and camera rotation responding together | Full recoil feel, all weapons, aiming modes, and physical input remain broader requirements |
| Loading readiness | Initialization checks and an input hold/release sequence exist | The original loading screen can disappear before restoration finishes; rare blackouts remain unresolved |
| Weapon damage | Earlier bounded tests exercised all 19 firearms against a humanoid dummy, with original damage and armor calculations in tested cases | Full hit reactions, death state, penetration, distance behavior, and current-build regression are not complete |
| Puck and body switching | Original throw, collision, placement validation, redeployment, queued switching, and some switch effects have bounded evidence | Invalid, interrupted, moving-body, and repeated-use behavior still needs comprehensive acceptance |
| Equipment | Selected smoke, flash, splinter, and damage-over-time behavior has been recovered and tested in limited cases | The complete equipment catalog and its audiovisual presentation remain unfinished |
| Buying, menus, and settings | Original buy flows, customization previews, local UI restrictions, and selected settings persistence have worked | Every visible control and every cosmetic has not been verified end to end |
| Voice foundation | An ownership and command-routing foundation exists with isolated checks | Inactive-body execution, live possession integration, voice authentication, and microphone/session integration are unfinished |

The existing inventory identifies **19 firearms, nine sponsors, 27 equipment items, and 203 live settings entries**. The settings count includes headers and dynamic entries; it is not a count of 203 independent working features. The broader checklist contains 294 rows. These inventories define investigation and acceptance scope, not completion.

The user's reports remain essential evidence: weak or absent recoil feel, missing or incorrect gun audio, inconsistent animations, delayed interactions, loading or movement blackouts, and inadequate hit reactions. A narrow numerical test cannot invalidate those observations.

Some older project documents still describe v49 and an earlier no-launch period. Retain those records as history, but use newer evidence and the latest user instructions to establish current status. The last explicit launch instruction allows testing when needed; future restrictions from the user take precedence.

## 5. Principles for recovery and continued development

### Recover original behavior wherever it survives

Use the original game as the behavioral reference. Preserve authored recoil, movement, timing, damage, equipment rules, animations, sound events, and interactions wherever they can be recovered.

An asset being present does not prove that it loads or receives the correct event. A visible animation does not prove that the underlying gameplay state is correct. Recovery must connect both sides of that relationship.

### Reconstruct missing responsibilities explicitly

Some required behavior may have lived in unavailable services or server-only logic. When a necessary responsibility is genuinely missing, reconstruct it against available original rules, data, and evidence. Record what is reconstructed, what supports it, and what remains uncertain.

Do not claim complete recovery merely because a substitute produces a superficially similar result. Avoid accumulating hidden teleports, forced health changes, repeated camera resets, or artificial effect triggers to conceal deeper failures.

### Maintain one consistent gameplay state

The character, camera, weapon, inventory, damage system, and interface must agree about what is happening. Local operation should give the necessary authority to the right systems without running actions twice or skipping the presentation that normally accompanies them.

The human and future agents should participate in the same gameplay rules. An agent command should not grant a separate physics model or bypass weapon readiness, collision, charges, death, or body ownership.

### Preserve a usable baseline

Keep a recoverable previous build and enough evidence to explain why a change was made. Experimental modes and diagnostic tools should be distinguishable from normal play. A successful experiment can inform production work without silently becoming a permanent dependency.

### Make claims proportional to evidence

Distinguish code that exists, assets that are listed, isolated checks that pass, behavior observed in a short session, and functionality accepted through repeated play. “Implemented,” “observed,” and “complete” are different states.

## 6. The complete Practice experience

### Arrival and first use

The normal experience begins in the launcher and menu. It should not force the player directly into the range or require development commands to make the character functional.

The player can inspect and customize their characters, choose available equipment, adjust settings, and deliberately start Practice. Unavailable modes are clearly locked. Loading provides an honest transition into a ready world.

The first controllable frame matters. By that point, the active body, second body, equipment, camera, input, audio listener, and required map systems should be usable together. A map becoming visible is not sufficient readiness.

If initialization cannot complete, the player needs a clear failure and a usable route back. They should not be left in a half-loaded world, as an unpossessed camera, or in a repeated loading loop.

### Movement, camera, and physical interaction

Movement should preserve the original relationship between input, acceleration, stopping, crouching, jumping, landing, collision, slopes, steps, and camera height. Recoil and aiming should compose correctly with ordinary look input.

Any original fatigue or movement-resource behavior should be recovered from evidence. Do not add a generic stamina system simply because movement restoration is being discussed.

The camera should remain attached to the appropriate body through movement, equipment use, swapping, damage, death, and menu transitions. Ordinary walking must never produce a blank screen followed by an unexplained relocation.

The level should provide the expected physical responses. Distinguish an authored interactive or destructible object from scenery that was never intended to react. Restore the intended interaction rather than making every prop artificially destructible.

### Gunplay and recoil

Each firearm needs its full action lifecycle: equip, ready, aim, fire, recover, reload, interrupt, switch, run out of ammunition, and return to a valid state.

Recoil includes more than shaking the camera. The original relationship between weapon aim, view response, spread, weapon model motion, recovery, firing cadence, and player preferences should be preserved. Hip fire and aimed fire must behave correctly, including scopes and alternate zoom states where supported.

Magazine counts, reserve ammunition, animation timing, shot events, and the ability to fire must agree. Fast switching or interruption should not produce invisible reloads, stuck animations, early shots, or a weapon that only works after an artificial delay.

Treat bullet behavior according to the original weapon implementation. Recover its traces or projectiles, collision, material response, penetration, falloff, and hit-location rules where applicable. Do not assume that every original weapon used a physically simulated traveling bullet.

### Sound and visual effects

Restore the original sound design as part of gameplay. The objective is clear, correctly timed and situated audio, including gunfire, reloads, equipment, footsteps, landing, impacts, character cues, menus, and later match announcements.

Sound should have the correct relationship to distance, listener position, walls, perspective, and body ownership. Switching bodies must transfer the listening perspective cleanly. Returning to the menu or ending an effect must not leave audio loops behind.

Muzzle flashes, shells, trails, impacts, smoke, flashes, and other screen effects should follow the real action and its original timing. One shot should not produce duplicate effects; a valid shot should not remain visually or audibly silent.

Audio acceptance requires actual output and listening checks. Sound-bank names, event calls, and numerical meters can help locate a failure, but do not by themselves prove that the intended sound is heard correctly.

### Damage, dummies, death, and recovery

Training targets should respond to hits through the correct damage and interaction systems. Damage, armor changes, hit feedback, target reactions, death, and respawn should form a consistent sequence.

Where a dummy has a special training lifecycle, preserve it. Where a player or clone has a different death lifecycle, preserve that distinction. A health value reaching zero is not sufficient if the actor still behaves as alive.

Human-readable feedback should match the result: the correct target reacts, the appropriate material responds, damage indicators reflect the event, and a dead body cannot continue acting or be selected incorrectly.

### Duality, puck, and switching

The foundational model is one player with two original bodies. Each body's position, inventory, equipment state, health, and availability must remain coherent within the original rules.

The puck needs its complete interaction: selection, throw, flight, contact, landing validation, feedback, redeployment timing, cancellation, and applicable alternate behavior. Valid relocation is the result of the original puck mechanic, not a general-purpose workaround for movement.

Body switching must honor the recovered eligibility rules. The game should correctly handle movement or redeployment in progress, blocked states, queued requests, cancellation, death, and repeated input. Transitions need their intended animation, sound, screen effect, and camera behavior.

The exact conditions should come from the recovered game rather than assumptions about what a tactical shooter normally allows.

### Sponsors and equipment

Every available sponsor and equipment item needs a complete lifecycle. That includes selecting and equipping it, primary and alternate use, placement or throwing, activation, charges, duration, cancellation, team effects, visual and audio feedback, and cleanup.

Equipment must remain correct when a body swaps, dies, changes loadout, leaves the range, or returns. Effects should not retain stale ownership, damage the wrong team, disappear prematurely, or remain permanently active.

Multiple overlapping effects should coexist under the original rules. Completing one smoke or grenade example does not establish that all equipment is restored.

### Buying and training controls

The original buying interface should select and deliver the correct weapon, armor, or equipment to the correct body. Prices, affordability, refunds, limits, and ammunition should follow the relevant original context.

Practice-specific conveniences can differ from competitive match economy where the original training mode intended that difference. Do not mistake a deliberate training rule for a defect and overwrite it globally.

Range buttons, target distances, drills, ammunition options, and other present controls should perform their authored actions, show the correct state, and remain usable after repeated interactions.

## 7. Menus, settings, customization, and presentation

The interface is part of the restoration. It should not be treated as a decorative layer around a debug session.

Every supported local flow needs a complete path: opening, selecting, confirming, cancelling, returning, and persisting where appropriate. This includes the launcher, main menu, Locker, weapon customization, sponsor selection, Practice setup, pause screen, buying, HUD, and settings.

Settings must affect the active game as well as save correctly. Cover input and key bindings, sensitivity, aiming and recoil preferences, audio, display, graphics, crosshair, accessibility, and supported diagnostic displays. Respect the user's saved choices instead of forcing developer display or audio preferences during normal launch.

All locally available cosmetic content is in scope for eventual verification. The menu preview, first-person presentation, third-person body, alternate body, equipped weapon, and any relevant pickup presentation should agree. Cosmetic selections should survive travel and restart and should not alter gameplay values accidentally.

An entry in a catalog is not proof that its complete assets are present. If a skin, variant, or dependent asset is missing or unavailable, describe the limitation honestly. Do not report “all skins working” based only on previews or a list of identifiers.

The HUD must reflect the body and game state that actually exist: health, ammunition, equipment, teammate and clone identity, available actions, damage, and later objective or round information. It should remain readable at supported resolutions and scales.

Unavailable online functions should have a clear locked or unavailable state. Avoid endless reconnect notices, dead buttons, template text, misleading purchase flows, or leftover third-party reporting prompts.

## 8. The voice-commandable clone

### Intended experience

Once the range is dependable, the inactive body becomes a companion the player can address naturally. The player might ask it to follow, move to a specified nearby location, hold a position, watch a direction, or stop. Additional combat and equipment commands can follow once their execution is reliable.

These are target capabilities, not statements of what the current implementation supports. The agent should advertise only actions that the local game integration can actually carry out.

The user specifically wants an ElevenLabs voice agent. That is the intended voice experience; the game-facing control design should remain understandable independently of any particular SDK or service arrangement.

### Ownership and handoff

At any moment, the human has exclusive control of the possessed body. Agent control belongs only to the eligible inactive body.

| Situation | Required behavior |
|---|---|
| Human controls body A | Agent may control body B if it is alive and available |
| Human begins switching | Suspend agent actions that could conflict and release held agent input |
| Game confirms human possession of B | Agent may become responsible for A after checking its state |
| A body dies or becomes unavailable | Stop actions for that body and report its availability accurately |
| Loading, menu travel, or uncertain ownership | Release agent input and wait for a valid world and ownership state |
| Voice disconnects or player stops the agent | Cancel the agent's actions while preserving human control |

Old commands must not leak into the body the human has just entered. A delayed response, unfinished movement instruction, or held trigger cannot survive a handoff and unexpectedly take control away from the player.

One agent whose controlled body changes is the current conceptual default. Two body-associated agents, with the human-occupied one idle, remain a possible later design. Either arrangement must satisfy the same exclusivity and cancellation rules.

### Command meaning and feedback

Voice commands should express bounded gameplay intentions rather than arbitrary code or unrestricted control of the computer. The local game decides whether the requested action is valid and possible.

“Move there” requires a meaningful destination and movement that respects navigation and collision. “Cover that angle” requires a real direction or region. If a reference is ambiguous, the agent should clarify or describe the limitation rather than invent a successful action.

Acknowledging an instruction, beginning an action, reaching a destination, and completing an objective are different events. The agent's spoken feedback should reflect actual progress and failure. It must not say it has arrived merely because it accepted a command.

The player needs an immediate stop or idle control that does not depend on a long voice round trip. Manual possession always takes precedence.

### Responsiveness and information

High-level voice reasoning should not sit in the path of frame-by-frame movement or weapon simulation. The local executor should carry out a valid intention through ordinary game rules while remaining interruptible.

Give the agent the information needed for its role: its body, its allowed actions, relevant world observations, and command outcomes. Do not expose unrelated desktop activity. Any deliberate omniscient training mode should be identified as such rather than becoming an invisible advantage in ordinary play.

Voice session state should be visible and controllable. Starting or stopping voice, muting, losing connectivity, or exhausting service access should leave the local game usable. Voice use may require an internet connection even though Practice itself is local.

## 9. Later squad agents and AI-driven content

The long-term goal is a playable world whose characters can receive reliable inputs from a human or an agent. Voice is one way to direct them; it is not the only possible source of intent.

The first expanded roster can be stationary. It should still consist of valid gameplay participants with identities, teams, bodies, equipment, health, damage interactions, and an appropriate future input interface. Spawned figures that only look like players are not sufficient.

As autonomy develops, the requested roles provide initial behavioral directions:

| Role | Intended tendency |
|---|---|
| Aggressor | Seek initiative, create pressure, and take space within the team's plan |
| Defender | Hold useful positions, protect an area or teammate, and respond to threats |
| Lurker | Operate with separation, watch routes, gather opportunities, and time pressure |

Roles should influence decisions without overriding direct orders or breaking game rules. They need understandable priorities, interruption behavior, and feedback. Difficulty and personality can develop later, after basic execution and team awareness work.

AI-driven content is a broader direction rather than a fully specified content-generation product. Potential extensions include configurable training scenarios, coordinated encounters, role-based challenges, and repeatable experiments with team behavior. Procedural maps, generated art, narrative campaigns, or a particular learning system are not established requirements.

Keep an ordinary manual test path available. It should remain possible to determine whether a failure belongs to gameplay, command interpretation, navigation, or autonomous decision-making.

## 10. One production map and complete local match systems

After Practice is dependable, select one original production map based on the completeness of its recoverable assets and gameplay dependencies, unless the user chooses a specific map. A visible level is only part of a playable map: collision, spawn data, interactive objects, lighting, audio, navigation, barriers, and objective context also matter.

The intended original-format roster is **three players per side, each with one clone**. That means **six players and six clones: twelve physical bodies in total**. Keep the distinction between a player identity and a body explicit throughout the project.

The first map milestone can allow stationary participants for inspection and interaction. The complete later match milestone requires coherent team behavior, buying, spawning, death, resets, and the original mode lifecycle.

The latest broader match request includes spawn barriers, sounds, announcers, and fully functioning game-mode mechanics. The earlier suggestion of a mode-free arena or an existing deathmatch can remain useful for diagnostics, but it does not replace that later objective.

Use the original match rules as the default reference. Recover preparation and buy periods, restrictions, barrier release, active play, win conditions, round transitions, economy, scoring, side changes, and match completion where the chosen mode requires them. For the original objective mode, that includes the complete objective interaction and interruption lifecycle.

World effects, HUD, economy, and announcer calls should follow the same authoritative phase changes. A barrier should physically block when it appears closed and open when the phase permits movement. An announcement should describe a real event once, not conceal an unfinished rule behind a sound cue.

Local match completion is the target before online service expansion. Multiplayer hosting will require its own assessment of the recovered server capabilities, latency, synchronization, and deployment needs.

## 11. Preserve the earlier colored-puck concept as an optional branch

> **Update, November 26, 2026.** The user has since named this concept as the project's ultimate goal: one player on a map with three characters, Alpha (yellow), Beta (blue) and Omega (red), holding the other two's pucks and switching between them, with a socket for an agent to drive the characters not being played. The agent itself is out of scope. Their exact words and what follows from them are recorded in FIRST-PRINCIPLES.md. The text below is kept as written on November 15.

An earlier Spectre Merged idea involved directly cycling among three allied characters identified as yellow, red, and blue. Each character would carry pucks corresponding to the other two teammates and could throw a selected puck to reposition the corresponding teammate.

That concept remains part of the creative history and a possible future mode. It is separate from the current original two-body restoration and voice-clone milestone.

Do not silently merge the three-character model into the original player-and-clone rules. If revisited, define its roster, ownership, switching eligibility, placement restrictions, cooldowns, team implications, and relationship to agents as an explicit design. Existing experimental work can inform it without becoming a hidden dependency of Practice.

## 12. Conceptual system responsibilities

The project should have clear responsibilities even if the eventual implementation combines some of them.

| Responsibility | What it must own |
|---|---|
| Game simulation | Physical movement, collision, weapon actions, damage, equipment, body state, and mode rules |
| Presentation | Camera, animation, visual effects, sound, and feedback synchronized with real game state |
| Local session services | Profile, customization, supported persistence, and local menu/session needs |
| Launcher and lifecycle | Selecting the intended build, preparing a session, reporting readiness or failure, and clean recovery |
| Agent control | Supported intentions, local action execution, ownership, cancellation, and truthful outcomes |
| Voice connection | Conversation, authentication, microphone/session state, and delivery of supported requests |
| Evidence and diagnostics | Observations, inventories, reproducible checks, known issues, and build history |

Prefer clear event and ownership relationships to continual corrective loops. Normal play should not require diagnostic observers, repeated console interventions, or manual initialization steps.

When the environment changes—entering a map, switching bodies, dying, returning to menus—each responsibility should release or renew the state it owns. Stale callbacks and references are lifecycle defects, not acceptable background noise.

## 13. Code, storage, hosting, and preservation

The designated repository is [briggskellogg/spectre-merged](https://github.com/briggskellogg/spectre-merged). GitHub is intended to hold the project's development history, restoration code, launcher, tests, documentation, and appropriate dependency references. This document does not assert that the local project has already been imported there.

The working recommendation is a local-first arrangement:

- The game and its active services run on the PC with dependable local storage.
- The repository preserves reviewable development history.
- A separate backup location preserves dated recovery archives, relevant original material, and restorable database exports.
- Voice services are connected when that feature is enabled.
- Hosted shared services are added when a concrete need emerges.

Proton Drive was recommended for backup archives; iCloud Drive remains an alternative. This is a proposed storage choice, not a dependency of the gameplay design or a claim that backups are already configured. Avoid relying on synchronization of a running database or changing build folder as the sole recovery mechanism.

Keep game assets, machine-specific runtime state, credentials, generated caches, and private backups separate from the public code history. Preserve third-party provenance and the information required to reconstruct dependencies.

A hosted server such as Fly.io may eventually support shared authentication, voice-session access, or other common services. The personal local game and initial voice companion should not require a paid always-on server merely to exist. The final multiplayer host remains undecided until the actual server requirements are known.

Preservation means being able to restore the working project, not merely knowing that a folder was uploaded. Maintain enough information to identify the code version, original inputs, dependencies, local state, and build that belong together.

## 14. Launcher, updates, and the everyday workflow

The user's standing preference is explicit: **the desktop shortcut should always open the newest completed build**.

Keep one stable, clearly named **Spectre Merged** shortcut. It should lead through a launcher that resolves the latest successfully completed build, including development candidates under the current preference. A failed or partial build must not become the launch target. Building an older comparison version should not silently downgrade it.

“Newest” and “accepted” must remain separate labels. A candidate may be the current launch selection while still carrying known issues. Keep an intentional way to return to a prior build without making normal startup confusing.

Moving the project or changing how builds are distributed must preserve or update the shortcut. The player should not have to locate a differently named executable after each development session.

Normal use should be self-contained: launch, customize, start, play, leave, and close. Failures should identify the affected step and preserve useful evidence. Diagnostic details can remain available without taking over the player-facing interface.

Development should respect the user's current PC usage. Offline analysis and builds are useful when launching is inconvenient. Live testing should follow the latest authorization and should not change unrelated games, applications, or desktop preferences.

## 15. Progression through meaningful milestones

These are outcome gates, not a prescribed implementation sequence or technology checklist. Work may overlap where useful, but later demonstrations should not conceal unfinished foundations.

| Milestone | Experience that should be possible | Evidence needed to move forward |
|---|---|---|
| Preserve and reconcile | Continue from the existing project with a recoverable baseline and an honest status | Known build, retained evidence, current limitations, clear experimental boundaries |
| Reliable arrival and movement | Enter Practice and immediately move and look normally | Repeated starts and reentries, held input, stable camera, no unexplained blackout or relocation |
| Complete weapon experience | Use every firearm with coherent aim, recoil, animation, sound, impacts, and damage | Coverage across weapons, bodies, aiming modes, interruptions, and real listening/playtests |
| Complete Practice | Use puck, switching, equipment, targets, buying, settings, and cosmetics together | End-to-end sessions, lifecycle cleanup, persistence, and resolution of blocking fidelity issues |
| Voice companion | Command the inactive clone and switch bodies without losing human control | Valid movement/action outcomes, correct handoff, stop behavior, and graceful disconnect handling |
| One-map local match | Play through the chosen map's full local match lifecycle with the intended roster | Coherent spawning, barriers, damage/death, economy, objectives, announcements, and resets |
| Agent team scenarios | Assign roles and direct characters in repeatable scenarios | Reliable inputs, understandable decisions, interruption, team rules, and measurable outcomes |

The full competitive-map restoration does not have to precede the first voice-clone milestone. Conversely, a successful voice conversation should not be treated as proof that the clone can safely navigate or participate in combat.

## 16. What “finished” means

### A finished training-range milestone

The player can repeatedly open the normal launcher, customize, change settings, enter Practice, use both bodies and all supported equipment, interact with targets and range controls, buy, leave, and return without development intervention.

Movement and camera behavior remain stable. Guns sound and feel correct. Effects, animations, damage, and feedback agree. Puck placement and switching obey the intended rules. Supported cosmetics and settings persist and function in play. Unavailable features are clearly represented.

No known blocking recoil, audio, input, blackout, damage, or core interaction failure should remain hidden behind a “fully restored” label. Any remaining deviation should be documented by feature and consequence.

### A finished initial voice-clone milestone

The player can issue a defined set of useful commands to the inactive body, see the correct actions occur, interrupt them, and switch bodies repeatedly without agent input leaking into human control. Failures and unsupported requests are explained accurately. Voice loss does not break the game.

### A finished first-map milestone

The intended teams and original clones exist as complete gameplay participants. A local match can proceed through the required phases, buying, barriers, combat, death, objectives, scoring, reset, and completion, with correct presentation and a clean return to the menu.

Each milestone requires both focused checks and integrated play. Repeating a short successful test does not substitute for covering the combinations that previously failed.

## 17. Decisions and uncertainties to keep visible

Some questions should remain open until evidence or product direction resolves them:

- Which production map has the most complete recoverable gameplay dependencies, or which map the user prefers.
- Which missing behaviors are recoverable original logic, absent authority responsibilities, unavailable assets, or restoration defects.
- The exact causes of remaining loading and movement blackouts and inconsistent audio presentation.
- Which cosmetics and dependent variants are actually complete in the available material.
- The supported first set of voice commands and how the player specifies locations or targets naturally.
- Whether the eventual companion identity follows the inactive body or becomes two persistent body-associated personalities.
- The limits of agent knowledge, autonomy, difficulty, and role behavior in ordinary versus experimental scenarios.
- Whether and when the three-character colored-puck mode should return as a separate experience.
- Backup provider and retention choices, repository import status, and eventual shared-service needs.
- Whether future online play can use recovered server components directly or requires additional server development.

Do not invent answers to these questions simply to make the project appear more complete. Resolve low-level implementation choices independently where evidence permits, while keeping consequential changes to the intended experience explicit.

## 18. Instructions for a future collaborator

Treat this document as the product intent and acceptance standard. Read the existing implementation and evidence before proposing a restart. Preserve original behavior and existing progress, investigate the currently reported failures, and make each improvement independently understandable and recoverable.

Prioritize the original Practice experience, especially recoil, sound, effects, loading, and movement stability. Build the voice companion on a reliable game-facing input and ownership foundation. Expand to teams and full match systems after that foundation can support them.

Do not mistake original asset availability for a working feature, a successful build for a playable session, or numerical observations for complete audiovisual fidelity. Report progress in terms of what the player can actually do, what was tested, and what remains uncertain.

Keep the desktop shortcut current. Keep the project recognizable as Spectre Merged. Preserve an honest route from the current partial restoration to the complete experience described here.

## 19. Existing reference material

The working project currently lives at `C:\Users\FLP02\Documents\MineScape\SpectreMerge`. The following files support this brief and should travel with the project's development history as appropriate. Some contain older checkpoints, so their dates and limitations matter.

- [Recovery history and evidence](C:/Users/FLP02/Documents/MineScape/SpectreMerge/SPECTRE-MERGED.md)
- [Local play notes](C:/Users/FLP02/Documents/MineScape/SpectreMerge/LOCAL-PLAY.md)
- [Detailed restoration plan](C:/Users/FLP02/Documents/MineScape/SpectreMerge/restoration-plan.json)
- [Feature and acceptance inventory](C:/Users/FLP02/Documents/MineScape/SpectreMerge/restoration-inventory.json)
- [Voice ownership and integration contract](C:/Users/FLP02/Documents/MineScape/SpectreMerge/agent/integration-contract.json)
- [Current completed-build record](C:/Users/FLP02/Documents/MineScape/SpectreMerge/runtime/native/latest-build.json)
- [Recorded v50 startup](C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/launcher-v50a.txt)
- [Recorded v50 readiness result](C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/practice-readiness-latest.json)
- [Bounded v50 pistol observation](C:/Users/FLP02/Documents/MineScape/SpectreMerge/logs/presentation-pistol-v50c.json)

This vision adds no hosting deployment, repository publication, voice connection, or gameplay change. It establishes the shared direction for those future decisions while retaining the current work.
