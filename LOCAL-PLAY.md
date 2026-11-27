# Spectre Merged — training-range recovery

Updated November 3, 2026. Current target: the original training range, one player and their original body double, followed by a voice-controlled inactive clone. Full squads and role autopilot are later milestones.

Latest steering: restore gun effects/audio, recoil, loading and movement first, then add an ElevenLabs voice agent controlling only the inactive clone, with ownership transfer on body switch. The six-player/twelve-body full match is later. Offline work is in progress; do not treat v47 as a full restoration. The latest playtest still fails recoil, audible gunfire, movement stability and hit reactions. See `restoration-plan.html` for the comprehensive plan.

**Restoration is still incomplete.** The previous prototype blacked out and displaced the player during ordinary movement; that earlier acceptance claim is withdrawn. The current original-gameplay recovery has passed the bounded live checks below. Full gameplay equivalence and held physical keyboard input are not yet certified.

The normal launcher now excludes the custom movement/camera adapter, three-body setup, colored-puck routing, local damage, replacement armory and added labels. Those experimental files remain available for reference. No original assets or weapon tables were replaced as part of this reset.

## Current state

- **Current launcher build: v49.** The usual desktop shortcut always selects the newest completed build, including candidates, and enables its required startup checks. v49 was built and checked offline; live gameplay remains untested. No game was launched to update this selection.
- The November 3 user playtest remains the acceptance baseline: intermittent animations and rare movement blackouts, missing body-switch effects/rules, and incomplete bullet/equipment behavior. Full original gameplay is **not** certified.
- **v44 restores humanoid dummy damage:** all 19 firearms passed real close-range damage checks across the two original bodies. Original damage calculations and armor absorption run; Carbon leg/torso/head damage was 22/26/74. Lethal hits now automatically run the original range respawn graph. Native avatar death animation/state, penetration and broader hit/falloff cases remain unfinished.
- **Equipment damage:** Morrgen Meltdown's original half-second damage ticks, seven-second effect and lethal-target respawn passed. The persistent original avatar health callback handles both equipment and weapon deaths. v45 removes the earlier per-pellet script handoff and caps repetitive hit logs; fresh entry, lethal bullet/acid damage, menu return and reentry passed.
- **Pinnacle grenades:** v47 reconnects Splinter's original eight-child spawner and fixes Flash/child projectile initialization. Real splinter damage, lethal target respawn, flash effect application/expiry and cleanup passed bounded tests. Alternate throws, all surfaces/teams and full audiovisual fidelity remain unverified.
- **Inventory:** `restoration-inventory.html` contains 294 searchable checklist rows covering all firearms, nine sponsors/27 equipment items, live settings, conditional controls and core behavior. The active settings screen has 203 entries including headers. This is an acceptance checklist, not a completion claim.
- **Settings/UI repairs:** offline chat no longer displays a perpetual connecting notice; pause shows LOCAL and hides the unusable match-ID action. The original saved audio-output preference is applied when the active engine configuration was left unset. FPS display changes and screen-reopen persistence passed; the test preference was restored.
- v40 reconnects original hit/trail cue delivery; a real native bullet collision activates the original concrete impact particle. Original queued swaps now finish after puck redeployment and still cancel on a second swap press.
- v41 restores the original body-switch screen effect in the offline world. Three-switch tests and a physical X press verified original chromatic distortion, blend-in/out and cleanup. A guarded optional-material fix prevents invalid material entries. The normal Morrgen smoke still completes its original 14-second lifetime and visibly obscures the view. v42 added the missing original acid-puddle factory; its live acceptance is recorded in SPECTRE-MERGED.md.
- The launcher stays in the original menu. Locker and outfit previews work in the live client.
- Casual, Ranked and Custom are locked using original feature flags; Crew, Career, Battlepass and Store are locked. Locker, Weapons and Sponsors remain available.
- Practice → Start now reaches the original local range through the original menu request. Verified live on November 2, 2026 with two original bodies and no custom squad modules.
- The NativeLocal candidate kept the original camera aligned during bounded engine movement, falling/landing and the original body-swap transition. Its v21 session ran 34 minutes before an intentional restart; original function bytes were verified unchanged. Sustained physical keyboard movement and broader terrain checks remain.
- v30 puck presentation now uses the original main simulated state. Two throws from opposite bodies completed original collision/navigation checks and timed redeploy, with the visible puck aligned to simulation. Invalid-location feedback and broader reliability still need testing.
- The original buy catalog, missing weapon ability registration, local purchase/refund requests and target notifications are restored in the NativeLocal candidate. v32 also delivers valid non-blocking bullet hits and reconnects the original shootable range controls. The 15 m distance and single-target drill controls passed live tests.
- Original fire, recoil, ADS and reload were exercised across the shop's weapon types; Duster target hits passed in v32b. v38 restores native optic interpolation, with Prototype-OP, Harpe and Blackout zoom verified after reentry. v44 humanoid damage evidence is above; penetration remains unverified. Armor=1 after refunds is the original range unlimited-armor clamp; it is preserved. Original crouch/stand/jump/landing kept camera XY aligned in controlled tests.
- The unwanted pause screen was traced to very short automation Escape taps leaving the original key state pressed. Paced original input passed later tests; no periodic input reset is installed. Integrated Leave Match → menu → Practice reentry passed in v32b. Sponsor selection reconnects the original load and two-body equipment initialization. See SPECTRE-MERGED.md for precise evidence and limits.
- v34 corrected grenade presentation and restored normal Morrgen smoke through the original collision event and original smoke actor, including its 14-second lifetime. This does not establish the alternate smoke/puck throw or other sponsor effects. Standard puck → body swap → movement and the original Prototype-OP/Blackout buy pair passed together in v34.
- v35 corrected the launcher's session-file lock failure; live reentry and lock regression checks pass. v37 passed the previously crashing nearby Morrgen smoke throw, on both first entry and reentry, using original overlap logic with its required engine cache initialized locally. v38 passed fresh weapon zoom, buying/refunds, physical puck throw and body swap after reentry; seven original executable function bodies remained unchanged.
- v38 sustained forward/backward/strafe input through the shipping game's original input-testing library passed, including stopping at collision and jumping/landing against the obstacle. Camera/body alignment held in all four tests. This exercises the configured original bindings; it is distinct from held physical WASD, which the desktop tool's short taps cannot validate. No replacement movement loop is installed.
- The original five-target reset drill passed: five aimed M67 shots, five hits, five rounds used, all targets reset by the original level logic. The original silhouette selector also works. The visible infinity controls select target behavior; they are not ammo switches. See SPECTRE-MERGED.md for exact evidence and limitations.
- The v38 session exceeded 32 minutes over two range visits, including two nearby smoke throws without a crash. A full smoke lifetime, exact actor/simulation positions for both bodies, and the attached first-person camera were verified at the end. The original unlimited-reserve ammo rule was restored after finite-ammo testing.

## Starting

Open **Start Spectre Merged.cmd**, click PRESS TO PLAY, and customize through LOCKER. Select PRACTICE, then START. Keep the launcher running. It now listens for that explicit button press instead of entering the range automatically. Start Local Menu.cmd uses the same flow.

The default is now the NativeLocal recovery candidate, with original movement/camera, weapon initialization, original buying requests and the standard-puck factory. It remains unfinished; the old diagnostic Baseline requires an explicit option. The former replacement movement/camera, squad, damage and free-armory scripts remain excluded. Do not treat a loaded range as proof that all gameplay works.

The backend and launcher use a per-launch request ID so old requests and repeated clicks do not cause extra map travel. Menu request tests cover session isolation, mode restrictions and reentry. The experimental NativeRecovery option remains for diagnosis only.

## Verification still required

Sustained movement and mouse look come first: walking, strafing, crouching, jumping, landing, stairs, slopes and collision, without blackouts, forced relocations or camera resets. Then verify original two-body swapping and separate inventories, original puck flight and timed redeploy, and every gun's firing, ADS, reload, recoil, spread, damage and penetration. Finally verify the original buy menu, refunds, armor and session stability.

No custom free armory, approximate damage trace, instant-puck teleport or hidden/reset enemy loop counts as evidence of original recovery.

## Offline development

`tools/build-recovery.ps1` compiles the bridge and runs a separate synthetic CPU test plus file audits. It does not start or attach to the game. `logs/recovery-audit.json` records source evidence, client hashes, missing-code candidates and remaining playtests. `SPECTRE-MERGED.md` describes the implementation and its limits.

The public community backend remains a profile/login service. It does not supply the missing gameplay simulation. It uses local ports 21330–21332 and project PostgreSQL port 55432. Original provenance and licenses are retained below; removing promotional UI does not remove authorship attribution.

## What was downloaded and built

| Component | Installed state |
| --- | --- |
| Original client | Public client archive referenced by SpectreLauncher 0.2.4; 11,211,630,346-byte ZIP, extracted successfully with path and CRC checks |
| Client version | **173322.shipping.local**, confirmed on the welcome screen and in client requests |
| Community patch | SpectrePatcher release 1.0, hash checked against release metadata |
| Community loader | SSE files bundled with SpectreLauncher 0.2.4; local launch configuration generated from its source |
| Current PragmaBackend | Commit `66bfd1ded3df519bf135193b5050cee8005f9a57`, built successfully in Release and run |
| .NET | Portable SDK 10.0.403; downloaded archive SHA-512 matched official release metadata |
| PostgreSQL | Portable 17.11-3 binaries, project-specific database and generated password |
| Asset inspection | QuickBMS 0.12.0 and the community wiki's decryptor; read-only inspection of original PAKs |

The original archive remains in `downloads/LATEST_STOCK.zip`. The client is in `runtime/client/LATEST_STOCK`. The original replaced DLL is preserved at `runtime/backups/BEClient_x64-stock.dll`. The only stock client file replaced is `Spectre/Binaries/Win64/BattlEye/BEClient_x64.dll`. No BattlEye system installer was run.

Archive SHA-256: `9877b51502a880360754fd15ecb0d65cc05efecc3077842685b2bd01e9a6c496`.

Original shipping executable SHA-256: `8119b255755d4b537b0adcaa4eacb5d6cb8bf1aa6c16c684758cfc19d84abd55`.

Community patch SHA-256: `35f0c36517a6c919d74e33f0a414785d8743bfa371d7ecb61cc065ceb7f9bdb8`.

PostgreSQL archive SHA-256: `4b8db0930c38f6ef845db919551dedda3b6b845aeb0927b3d79a6e8e9e4537cf`. This is a recorded local digest; no published expected digest was verified for that archive.


## Upstream provenance

- [SpectreLauncher 0.2.4](https://github.com/SpectreRevival/SpectreLauncher/releases/tag/0.2.4)
- [PragmaBackend](https://github.com/SpectreRevival/PragmaBackend), inspected commit `66bfd1ded3df519bf135193b5050cee8005f9a57`
- [SpectrePatcher 1.0](https://github.com/astroval0/SpectrePatcher/releases/tag/1.0)
- [Community build and asset wiki](https://github.com/SpectreRevival/PragmaBackend/wiki)

Upstream notices and licenses remain in the local source checkouts. Removing promotional UI does not remove that provenance. Original game assets and third-party components are not authored by Spectre Merged.

The original executable is hash-checked before loading the bridge. The stock replacement DLL backup is preserved. Downloads, runtime files, logs, extracted assets and upstream checkouts are excluded by `.gitignore`; no redistribution or publication has been performed.
