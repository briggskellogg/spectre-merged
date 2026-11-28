# Every way the game makes a sound, and why some are silent in the standalone range

File-only notes, 2026-11-28. Nothing was launched or changed except this file.
Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`. A bare number is a line of it.
Image = `runtime/client-image.bin` through `tools/image-dis.py`. `image+0x...` is an image offset.
Each claim is marked READ (with the place) or INFERRED (from what). Blueprint graphs, class defaults and Wwise
banks cannot be read here. Where one of them decides a point, the read that would settle it is named.

## 0. Summary, most important first

1. **The main cause (READ, image).** Every world sound the script sends through the vision manager is dropped by
   the native code when its first argument, `bIsServer`, is true. In standalone that argument is
   `Entry_1.IS_SERVER`, and it is true there (7981). The six native functions are
   `USpectreVisionManagerWorldSubsystem.PlaySound`, `PlayInstantSound`, `StartLoopingSound`, `UpdateLoopingSound`,
   `StopLoopingSound` and `StopOneShotSound`. Each one plays the sound only on its client branch:
   `if (viewable && !bIsServer && rpcComponent) play-locally(...)`. The server branch, which sent the sound to the
   viewers' `VisionManagerRPCComponent`, is not in the client image. With `bIsServer` true the function returns
   without doing anything: it posts nothing and makes no other call (thunks image+0x37d2860, 0x37d24c0, 0x37d1ec0,
   0x37d1be0, 0x37d1990, 0x37d2260; §1.2). Four more vision-manager functions have empty bodies (server-only
   "remote/to-viewer" variants).
2. **What that silences (READ, bundle).** These calls go through that route: `LibAudio.playSound`,
   `playSoundWithLocalPawn`, `playLoopingSound`, `updateLoopingSound`, `stopLoopingSound`, `StopOneShotSound`
   (70018-70213); the state-machine operations `PlaySound1P3POperation` (74895, 74904), `PlayLoopSoundOperation`
   (74716) and `InstantPlaySoundOperation` (73693, 73696, which passes a literal `true`); and the clone bot's
   footsteps (38500-38677). Projectile bounces and explosions use this route for every grenade (67783, 67798).
   So do all gameplay-cue loops and the cues' third-person sounds (53520-53613, 23935-23971), placed objects
   (Hex Barrier 24103-24104, Hidden Grasp 12007, Morrgen smoke 12338), Adrena-Link's inject sound (17578) and the
   puck's arrival (42361).
3. **Server halves stripped in the script (READ).** These bodies are empty: `playSoundToViewer` (70054-70057,
   which `playSoundToTeam` also uses), `PostGlobalSound` (70086), `PostVOEventToTeam` (70396) and
   `PostVOEventGlobally` (70398). That silences all team voice lines for abilities, purchase confirm, refund and
   fail sounds (80391, 80448, 80459), puck recall success and invalid sounds (68191-68206), Pulsefinder and
   Recon scans, and others.
4. **What works (READ, and measured where said).** These routes do not go through the vision manager's server
   flag, so they work: `PlayUISound` (70250, measured since v59), `LibScript.PlayAkEvent` and `LibAkAudio.*`
   (Wwise statics, 197094), `playLocalSound` and `playLocalLoopingSound` (70067, 70152, which call the local
   functions directly), and voice through `PostPlayerVOEvent`, `PostGenericVOEvent(ByTag)` and
   `PostVOEventLocally` (gated on `IS_CLIENT`, which is true). That matches the owner's report: interface sounds
   are heard, ability and world sounds are not.
5. **Native presentation sounds skipped on authority (READ, image).** Eight native functions post a local sound
   only after `cmp byte [actor+0x114],3; je skip`, that is, only when the actor's Role is not Authority. Role
   3 holds for weapons, projectiles, placed actors, avatar states and the dummy here. The bridge already removes
   this test in copies of the weapon fire-sound and stop functions. The weapon loop-position update
   (image+0x343f0b2) and seven other sites are not covered. Their classes are not identified (§1.6).
6. **The audio state is set (READ).** The range setup re-runs the controller's own `SetAudioGameplayState` and
   `SetAudioMatchState` (`mod/candidate/synchronize-practice-audio-state.js`, manifest line 44). That is not the
   gap. One point is open: whether the sponsor's sound database is loaded (`LibAudio.loadSounds`, 80989). It is
   skipped whenever `SetSponsor` gets a sponsor whose `GrantedItemClassesLoaded` is already filled (80931-80936).
7. **The smallest repair** that uses the game's own code: in the standalone range, give those six native calls
   the value a client passes (`false`), with the local controller's `VisionManagerRPCComponent` where the caller
   passed none. That runs the client branch that is already in the image (§4, R1). The stripped to-viewer,
   to-team and team-voice halves need stand-ins that call the receiving ends still in the client:
   `VisionManagerRPCComponent.ClientCall*` → local play, and `ASpectrePlayerState.ClientPostVOEvent` (R2, R3).
8. **Nothing has ever been listened to.** The unattended runs set the game instance's master volume to 0
   (`Set-Silence`, tools/run-hands-off-session.ps1:212-221; `-Audible` skips it). Every "plays" below means
   "the call is made and returns a playing id", not "heard".

---

## 1. The entry points

### 1.1 `LibAudio` (module at 69940-70416, `global.LibAudio = _LibAudio` at 70414)

| Function | Lines | Route | Check before posting | Standalone |
|---|---|---|---|---|
| `loadSounds(tag, cb)` / `unloadSounds` | 69970-69996 | `VisionManagerSubsystem.LoadVisionManagerSoundAssets(tags)` | none | runs where called (see §2) |
| `playSound(viewable, sound, loc, rot, force3P)` | 69997-70026 | `PlaySound(IS_SERVER, viewable, opts, localPC.VisionManagerRPCComponent, force3P)` for a string; `PlayInstantSound(IS_SERVER, viewable, opts, rpc)` for a `UAkAudioEvent` | returns 0 if `!viewable` (70002); fetches the RPC only `if IS_CLIENT` (70006) | **dropped**: IS_SERVER true (§1.2) |
| `playSoundWithLocalPawn(localPawn, emitter, ...)` | 70027-70053 | same, with `localPawn.TryGetControlledVisionManagerRPCComponent()` | asserts | **dropped** |
| `playSoundToViewer(sound, player, loc, rot)` | 70054-70057 | none: the body is `return AK_INVALID_PLAYING_ID` | n/a | **nothing** (server half stripped) |
| `playSoundToTeam` | 70058-70066 | `playSoundToViewer` for each team member | n/a | **nothing** |
| `playLocalSound(sound, loc, rot, force3P)` | 70067-70085 | `PlayLocalSound_1P` / `_3P` (string) or `PlayInstantLocalSound` (event) | none in script | **plays** (native: §1.2, open point P5) |
| `PostGlobalSound` | 70086-70087 | empty | n/a | **nothing** |
| `StopOneShotSound` | 70088-70112 | `StopOneShotSound(IS_SERVER, opts, rpc)` | id != 0 | **dropped** (and the id is 0 anyway) |
| `Does1P/3POneShotSoundExist`, `Does1P/3PLoopingSoundExist` | 70113-70132, 70230-70249 | database lookup | name non-empty | read-only, usable by a probe |
| `playLoopingSound(name, type, viewable, ...)` | 70133-70151 | `StartLoopingSound(IS_SERVER, viewable, opts, rpc, force3P)` | none | **dropped**, returns 0 |
| `playLocalLoopingSound` | 70152-70167 | `StartLocalLoopingSound_1P/_3P` | `IS_CLIENT` | **plays** |
| `updateLoopingSound` / `stopLoopingSound` | 70168-70216 | `UpdateLoopingSound(IS_SERVER, ...)`, `StopLoopingSound(IS_SERVER, ...)` | stop: id != 0 | **dropped** (ids are 0) |
| `updateLocalLoopingSound` / `stopLocalLoopingSound` | 70186-70229 | local functions | `IS_CLIENT` | plays |
| `PlayUISound(event, comp)` | 70250-70258 | `event.PostOnComponent(comp)` or `LibAkAudio.SpawnAkComponentAtLocation(...)` (2D Wwise post) | none | **plays** (measured v59/v60: a component came back each time) |
| `PlayButtonHoverSound` / `PlayButtonClickSound` | 70268-70275 | `PlayUISound` of the menu audio table row | none | plays |
| `SetAudioGameplayState(round)` / `SetAudioMatchState(match)` | 70276-70351 | `LibSpectreAudio.SetAudioStateActive(tag from USpectreAudioSettings)` | `IS_CLIENT` | runs (§2) |
| `PostPlayerVOEvent` | 70355-70360 | `LibSpectreAudio.PostPlayerVOWithParams` | `IS_CLIENT` | runs (native beyond that not read) |
| `PostGenericVOEvent` / `PostGenericVOEventByTag` | 70361-70382 | `LibSpectreAudio.PostGenericVOEvent*` | `IS_CLIENT` | runs |
| `PostVOEventLocally` | 70383-70395 | as above | `IS_CLIENT` and `pawn.IsLocallyControlled()` | runs for the local pawn |
| `PostVOEventToTeam` / `PostVOEventGlobally` | 70396-70399 | empty | n/a | **nothing** (server half stripped) |
| `StopAllVO` | 70400-70412 | client: `USpectreAudioStatics.StopAllVO`; else each player state's `ClientStopAllVOEvents` | `IS_CLIENT` first | client branch runs |

`LibAkAudio` is `UAkGameplayStatics` itself (197094). Its users (`PostEventAtLocation` 13981, 13994, 63330;
`SetRTPCValue` 67799; `SetState` 116675; `StopActor` 39348, 39374) post straight to Wwise with no role, server
or vision test in the script (READ). `LibScript.PlayAkEvent` posts with `LibAkAudio.PostEvent(AkEvent, Actor, ...)`
(71158) (READ).

### 1.2 What the vision manager does with the "viewable component" (READ, image)

The exec thunks of `USpectreVisionManagerWorldSubsystem` are listed in `logs/native-symbols.tsv` with
encrypted names (rows owner `SpectreVisionManagerWorldSubsystem`). Only `UpdateLoopingSound` is resolved by name
(entry image+0x37d1be0, 0x48 bytes of parameters). The others were matched by what they call and by parameter size:

| Thunk | Params | Order of parameters read | Calls, and when |
|---|---|---|---|
| 0x37d2860 (= `PlayInstantSound`) | 0x88 | bool [rbp+0x6f], object [rbp+0x7f], options [rbp-0x49], object [rbp-0x59], bool [rbp+0x77] | `call 0x3426f70` only if `[rbp+0x7f]!=0 && !bool1 && [rbp-0x59]!=0` (0x37d2b9a-0x37d2bba) |
| 0x37d24c0 (= `PlaySound`) | 0x88 | same | `call 0x3426bc0(this, dl = !force3P, options)` under the same three tests (0x37d27fc-0x37d2828) |
| 0x37d1ec0 (= `StartLoopingSound`) | 0x88 | same | `call 0x3428780(this, dl = !force3P, options)` under the same tests (0x37d21fa-0x37d2226) |
| 0x37d1be0 `UpdateLoopingSound` | 0x48 | bool, object, options, object | `call 0x3429150` if viewable, id != 0, `!bIsServer`, rpc (0x37d1e6a-0x37d1e8c) |
| 0x37d1990 (= `StopLoopingSound`) | 0x30 | bool, options, object | `call 0x3429970` if `!bIsServer` (0x37d1bb2-0x37d1bbd) |
| 0x37d2260 (= `StopOneShotSound`) | 0x40 | bool, options, object | `call 0x3427260` if `!bIsServer` (0x37d2492-0x37d249d) |
| 0x37d11d0, 0x37d16b0 (0x84), 0x37d0f20 (0x48), 0x37d0d20 (0x30), 0x37d14a0 (0x40) | | parameters read | **no call at all**: read the parameters, return the options' id field, free |

The local counterparts call the same functions with no test: 0x37d08d0 → 0x3426f70 (`PlayInstantLocalSound`),
0x37d0bb0/0x37d0a40 → 0x3426bc0 with dl=1/0 (`PlayLocalSound_1P/_3P`), 0x37d0640/0x37d04d0 → 0x3428780
(`StartLocalLoopingSound_1P/_3P`), 0x37d03a0 → 0x3429150, 0x37d0280 → 0x3429970 (READ). Which local thunk is
1P and which 3P is INFERRED: dl=1 when `force3P` is false (0x37d2816-0x37d2826).

The receiving ends of the server branch are in the client. `VisionManagerRPCComponent.ClientCallPlayInstantSound`,
`ClientCallPlaySound_1P/_3P`, `ClientCallStartLoopingSound_1P/_3P`, `ClientCallUpdateLoopingSound`,
`ClientCallStopLoopingSound` and `ClientCallStopOneShotSound` (thunks 0x25decc0 ... 0x25de3e0) call virtual
implementations at image+0x341e1a0 ... 0x341e360. Each one is `subsystem = GetWorld()->GetSubsystem(); if
(subsystem) tail-jump to the same local function` (0x3426f70, 0x3426bc0 dl=1 and dl=0, 0x3428780 dl=1 and dl=0,
0x3429150, 0x3429970, 0x3427260). There is no role test (READ 0x341e1a0-0x341e38b).

So:
- On a client the viewable component is only tested for null. It is not passed to the local play function,
  which takes only `this`, the 1P flag and the options (READ: the calls above). It does not position, filter or
  attenuate the sound on the client.
- On the server (code not in this image), the viewable component together with `TeamNum` and `SoundType` must
  have chosen which viewers' RPC components received a `ClientCall*` (INFERRED from the receiving ends, the
  options' `TeamNum` set at 69960 and 74892, `SoundType` 10 for "2D team only" at 73682, and the to-viewer
  variants).
- On a real client the local player heard a vision-manager sound in two cases. (a) The script call ran on that
  client, so `IS_SERVER` was false, and the local controller had an RPC component: the sound plays as 1P unless
  `force3P`. (b) The server sent `ClientCall*` to that client's RPC component (INFERRED from the above). In
  standalone neither happens: the call carries `true`, and no server branch exists to send anything.
- The local functions (0x3426f70, 0x3426bc0) start with `call 0x2256380` and return if it is true
  (0x3426f8f-0x3426f96). 0x2256380 is an obfuscated indirect call, so what it tests is not known. INFERRED: a
  "no audio here" or dedicated-server test. They then look the options' `PlayingID` (+0x48) up in a set at
  subsystem+0x378..0x3c0 and return 0 if it is already there. INFERRED: de-duplication of a predicted sound
  against the same sound sent by the server.
- The return value with `bIsServer` true is the options' id field (`mov eax,[rsi+0x48]`), which the script
  leaves 0. So `playLoopingSound` returns 0 and every later update and stop is skipped by the script's own
  `!== AK_INVALID_PLAYING_ID` test (READ 70201, 53557).

### 1.3 State-machine sound operations

- `InstantPlaySoundOperation` (73630-73700): runs only `if (LibJavascript.Object_IsServer(this) &&
  this.SoundEmitter)` (73673). It calls `PlayInstantRemoteSound_ToViewer(true, vision, ownerViewer, opts)` for
  `bIsLocalOnly` (73693; native: one of the empty thunks), else `PlayInstantSound(true, vision, opts, null)`
  (73696; dropped, and the RPC is null as well). READ. On a real client this operation never ran; the owner
  heard it only through the server (INFERRED from the `Object_IsServer` test).
  Users: swap transfer (19454), Hidden Grasp activation, triggered and destroyed (11724, 11847, 11901), and in
  other kits Seeker, RC car, blockade, sky smoke, distortion field, bomb defuse and others (list at the end).
- `PlayLoopSoundOperation` (74671-74730): `shouldSimulate()` is true on the server, or when the emitter's
  `GetRemoteRole() === 2` (74699-74707). It then uses `LibAudio.playLoopingSound` / `updateLoopingSound` /
  `stopLoopingSound`, so it is **dropped**. Users: Hidden Grasp activation loop (11727, 11850), flash projectile
  loop (5320), smoke (7186), field (10396), and others.
- `PlaySound1P3POperation` (74780-74915): `attemptProcessSound` defers during resimulation or rewind (74853-74865).
  It picks the 1P or 3P alias by `IS_CLIENT && OwnerPawn.IsFirstPerson()` (74865-74872), then calls
  `PlaySound(IS_SERVER, ownerPawn viewable, opts, ownerPawn.TryGetControlledVisionManagerRPCComponent(), false)`
  or `PlayInstantSound(IS_SERVER, ...)` (74895, 74904). **Dropped.** Users: Adrena-Link `InjectRemoveSound`
  (17565, 17578, 17597), bomb plant (15477).
- `TeamVOEventOperation` (same module, 74947-74995): `LibAudio.PostVOEventToTeam` (74990). **Nothing.**
  Users: Adrena-Link (17570), flash (`GA_TriggerFlash` 3088), sky smoke (2649).

### 1.4 Sounds from gameplay cues

- Cue actors derived from `JSGC_PawnPostProcessCue` (53369; READ 53497-53613). On `OnActive`, if the target pawn
  `IsFirstPerson()` they play `InstantAKEvent1P` with `playLocalSound` (53514), which **plays**. Otherwise they
  play `InstantAKEvent3P` with `playSound` (53520), which is **dropped**. Their loop (`LoopGameSoundName`, and the
  seamless 1P and 3P pair) uses `playLoopingSound` (53557, 53590-53591), **dropped in both perspectives**.
- `JSGC_HealOvertime` (23897-23975; the heal-over-time cue of Adrena-Link and Twin Mend): only
  `playLoopingSound` loops, low and full health (23935, 23946). **Dropped.**
- `JS_PeriodicSoundCue_Actor` (54222-54300): `playLocalSound(PeriodicAKEvent)` (54296), which **plays**, subject
  to `PlayFor1P` and `PlayFor3P` (54271-54286).
- `JSGC_Flashed` (53137-53215): sets the Wwise state `EarRing` with `UAkGameplayStatics.SetState` when the
  target is first person. **Works.**
- Blueprint `GC_*` actors (for example `GC_FlashBlend_C`, `GC_Soldier_Adrenaline_HealOverTime_C`) may also post
  sounds in their own graphs. Not readable. Read that would settle it: the probe in §5 (P1) sees any of their
  sounds that go through `LibAudio`. Ones posted from a Blueprint graph straight to Wwise are only visible to the
  native hook in P5.
- Gameplay cue delivery itself also has vision-manager RPCs (`Client_CallOnInvokeGameplayCueExecuted*`,
  logs/native-symbols.tsv). Cue actors are measured appearing, so cue delivery is not what is missing.

### 1.5 Voice lines

- Own and announcer voice: `PostPlayerVOEvent`, `PostGenericVOEvent(ByTag)` and `PostVOEventLocally` are gated
  only on `IS_CLIENT` and go to native `LibSpectreAudio` (70355-70395). The script side runs. What the native
  side checks was not read.
- Team voice (every ability's "I'm throwing / healing / placing" line): `PostVOEventToTeam` is empty (70396).
  27 call sites, among them throw 11487, place 14947, heal 13976 and 13990, Hidden Grasp 11700 and 11873, and the
  `TeamVOEventOperation`. **Nothing.** The client's receiving end still exists:
  `ASpectrePlayerState.ClientPostVOEvent` (native thunk image+0x36dba50, 0x34 bytes of parameters,
  logs/native-symbols.tsv:2415). The script still calls it as
  `this.ClientPostVOEvent(tag, contextPawn, -1, null, VoiceTag)` (80627) (READ).
- `Client_PlayVOEvent` (79334-79347) on the controller: `LibScript.PlayAkEvent`, delayed or not. Its sender is
  the game mode's `BroadcastVO` (51196-51203). In standalone a client function runs locally, so it would play
  if the game mode called it. Nothing in the range calls it (INFERRED: `BroadcastVO` callers are match-flow
  code).
- Victim-side voice (`handleTakeDamageVO`, 81162-81180) and victim hurt sounds (81752-81770,
  `HandlePlayerTookDamageSounds`) need the `PlayerDamaged.Victim` event, which has no sender here (measured
  ver60), and also `!playerState.HasAuthority()` (81756), which fails for a role-3 player state. **Never** in
  standalone.

### 1.6 Native code that posts local sounds (READ, image)

Direct callers of the local post functions, found by scanning every `call`/`jmp rel32` in the text section:
- 0x3426bc0 (database one-shot): 0x316ef59, 0x3176627, 0x32c3e0d, 0x32d0bac, 0x32d3caa, 0x32d8c0e, 0x3368ec8,
  0x3442a26 (the weapon fire-sound function 0x3442600, which the bridge copies), plus the subsystem thunks.
- 0x3426f70 (instant): 0x3368be2, 0x341dcf6, 0x34354ce.
- 0x3428780 (loop start): 0x30558bc, 0x3068d37, 0x316f4cf, 0x3368137, 0x33686ea, 0x3442d90, 0x3442d9d (weapon),
  0x369042a.
- 0x3429150 (loop update): 0x3068853, 0x3070692, 0x30c88fb, 0x32e6e73, 0x3367c1d, 0x343f0c7, 0x3442ef1,
  0x34bf5e9. 0x3429970 (loop stop): 0x3055a4f, 0x3068f7b, 0x316f68f, 0x3368346, 0x33688ed, 0x344016c (weapon stop,
  copied).

Eight of these are preceded by `cmp byte ptr [actor+0x114], 3; je skip`, which skips the sound when the actor is
the authority. +0x114 is the Role byte, as the bridge reads it in tools/LocalServerCalls.h:37. The sites are
0x31764d0, 0x32c3df6, 0x32d8bf6, 0x3368123, 0x3368336 and 0x33686cd, 0x369040e, 0x32e6e5e, and 0x343f0b2.
Several also first fetch the controller's RPC component through 0x32e6600 (`pawn+0x2a8` → controller cast →
`+0x850`) or test `[r14+0x850]` (0x33686d6, 0x3690417). That is the native form of the same client rule: play
locally only when not authority and the controller has an RPC component (READ). Which classes these belong to is
not known: the names are encrypted and no resolved thunk is near them. 0x343ee00 is next to the weapon's fire
functions and calls 0x3442400, so INFERRED: the weapon's per-tick loop-position update, which the bridge does not
copy. 0x32e66f0 is next to the aim component (`GetADSFrac` image+0x32e1f10), so INFERRED: an aim or view sound.

---

## 2. The audio state

What a client sets when a match or the range starts (READ):
- `JS_SpectrePlayerController.ReceiveBeginPlay` (78854-78931) calls `SetAudioGameplayState(gs.RoundState)` and
  `SetAudioMatchState(gs.MatchState)` (78860-78861, `IS_CLIENT` inside). For the local controller it also sets
  the weapon firing-upgrade Wwise state (78884-78893) and `WeaponAimState` = `Default` (78901), both with
  `USpectreVisionManagerStatics.K2_SetState`. On round and match changes: `JS_MatchGameState` at 47124 and the
  player state's `onMatchStateChanged` at 80774. On leaving: back to 0 / `None` (79028-79029). Music:
  `loadingScreenDoneCallback` sets `MusicStingerStateTag` (78920-78924), and `loadingScreenReadyStart` stops the
  music (78925-78930).
- Menus: Play page enter and exit set `LobbyEnterStateTag` / `LobbyExitStateTag` (113500, 113509), lobby hidden
  sets `LobbyNoneStateTag` (113488), the buy menu sets opened and closed states (117122, 117139), splash 135354.
- Sponsor sounds: `startSponsorLoad` (80955-81003) → after the async load, `LibAudio.loadSounds(PendingSponsor.SponsorTag)`
  (80989) and `unloadSounds(previous)` (80992). `SetSponsor` (80931-80940) skips `startSponsorLoad` when the
  sponsor's `GrantedItemClassesLoaded` is already filled. `OnRep_PlayerSponsor` (80913-80922) does the same on a
  client. The sponsor-select game state's `loadSponsorAbilities` (48693-48723) also calls `loadSounds`, but that
  is not the range.
- Bounce: `SetRTPCValue(BounceVelocityRTPC, ...)` (67799), which is direct and works, but it goes with the
  bounce sound, which is dropped.

What the standalone range does with it:
- `mod/candidate/synchronize-practice-audio-state.js` re-runs exactly `SetAudioGameplayState(round)` and
  `SetAudioMatchState(match)` from the game state's real values as setup step 44 (tools/range-setup-manifest.ps1:44,
  expects `synchronized`). The controller's own `ReceiveBeginPlay` also ran (it is the same class). INFERRED: the
  phase states are set. The range was measured at round state 4 (tools/pending/abilities2/bloom-kit.md §0.1), so
  `RoundCombatPhaseStateTag`.
- Not settled: whether `loadSounds` ran in this world for the sponsor in use. It ran if the game mode's
  `EnsurePlayerHasSponsor` (51213-51238) or `restore-local-sponsors.js` (`ps.SetSponsor`) was given a sponsor
  whose `GrantedItemClassesLoaded` was empty (INFERRED from 80931-80936). Two cases may leave the database
  unloaded. (a) A kit walk that returns to a sponsor: startSponsorLoad unloaded it when switching away, and
  SetSponsor will not reload it. (b) A second range entry, which has a new world, so a new world subsystem,
  while the data asset may keep its filled array. Whether the original client had the same gap across matches,
  or whether the array is reset, cannot be told from the files. This only matters for the string-named
  ("database") sounds: `'MedicShieldActorDeploy'`, `GameSoundName`, `LifetimeLoop`, `LoopGameSoundName`,
  `AkHeal*GameSoundName` and others. `UAkAudioEvent` objects are referenced directly.
- Volume and mute: `USpectreGameInstance.SetMasterVolume(v)` from the audio settings (126478, 126488). The test
  runner calls `gi.SetMasterVolume(0)` (tools/run-hands-off-session.ps1:212) unless `-Audible` is given (line 53,
  216). This does not change the saved setting.

---

## 3. By category: should it play today, and where it stops

"Dropped" means the §1.2 vision-manager route with `bIsServer` true. "Stripped" means an empty script body.

| What the player hears | How the original makes it | Today | Status |
|---|---|---|---|
| Weapon fire (own) | native weapon fire-sound function 0x3442600 → 0x3426bc0 / 0x3428780 | the bridge's verified copies (tools/LocalWeaponPresentation.h:36-41, build-v60 `firingPresentation: true`) | should work (read); audibility never tested |
| Weapon looping-sound position | 0x343ee00 → 0x3429150 behind the authority test at 0x343f0b2 | skipped for a role-3 weapon | broken (read), class INFERRED |
| Reload, equip, dry fire | no script sound (GA_WeaponReload 21381-21725 has none); native or montage notifies | unknown | unknown |
| Bullet impact on the world | impact cue 0x3361e30, run for local shots by the bridge's copy (tools/LocalShotPresentation.h:28-33) | the copy runs (logs v40); whether it posts a sound is not read | should work (inferred) |
| Impact on a body, armour, head (3D, not the UI marker) | same cue with the hit surface, or Blueprint | unknown | unknown |
| Hit, armour-break, headshot, kill interface sounds | `ClientNotifyDidDamage` / `BP_InformAboutKill` → `PlayUISound` (81771-81825) | restore-local-damage-feedback.js | works (measured) |
| Footsteps, jump, land, crouch slide (own) | native; `HandleFootstepSound(Play1P, loc, team)` is the native callback into the controller, minimap only (79319-79333). The bot form shows the server's call: `PlaySound(true, viewable, {SoundType 1 or GetLandedSoundFor, SurfaceType}, null, true)` (38493-38500, 38610-38616) | local pawn is role 2, so native role tests pass (INFERRED) | unknown (should work if native plays 1P locally) |
| Puck: throw | `GA_RedeployThrow` / `RedeployThrowProjectileSM` (16550-16700): no script sound; montage or Blueprint | unknown | unknown |
| Puck: flight, bounce, landing | `JS_RedeployThrow_Projectile` → `JS_BaseRedeployThrow_Projectile` → `JS_BaseProjectile` (68100, 42719): bounce 67798 and explode 67783 | dropped | broken (read) |
| Puck: recall success or invalid | `playSoundToViewer(RedeploySuccessEvent / RedeployInvalidEvent)` (68191-68206) | stripped | broken (read) |
| Puck: disc arrival | `playSound(..., RedeployCompleteAudio)` (42361), interrupt `playSoundToViewer` (42193) | dropped / stripped | broken (read) |
| Swap: transfer sound | `InstantPlaySoundOperation` bIsLocalOnly 2D (19454) → `PlayInstantRemoteSound_ToViewer(true, ...)` | native body empty | broken (read) |
| Swap: queue on/off, denied | `PlayUISound` (19156, 19166, 19870) | direct | should work (read) |
| Throw mode toggle (all grenades) | `playLocalSound(ToggleAudioEvent)` (20106) | direct local | should work (read) |
| Ability equip, throw or place (all kits) | no script sound in `ThrowProjectileStateMachine` (10674-11500) or `GA_PlaceObject` (14739-15100) except denied (14864, `PlayUISound`) and team voice (11487, 14947, stripped). Equip and throw sounds are then montage notifies or native | unknown | unknown |
| Team voice lines of every ability | `PostVOEventToTeam` | stripped | broken (read) |
| **Pinnacle splinter grenade** | bounce 67798, explosion 67783, splinter-spawn sound 68677 (`playSound`); sub-projectile explosions 67783 | dropped | broken (read) |
| **Pinnacle Adrena-Link** | inject and remove: `PlaySound1P3POperation` (17565, 17578, 17597); heal-over-time loops: `JSGC_HealOvertime` (23935, 23946); team voice (17570) | dropped / dropped / stripped | broken (read) |
| **Pinnacle flash** | bounce and bang: `JS_BaseProjectile` (67798, 67783); the flashed player's ear ring: Wwise state `EarRing` (53164) plus any 1P cue event (53514) | dropped; ear-ring state and 1P cue work | broken (read), ear ring should work (read) |
| **Bloom Hex Barrier** | `JS_MedicShieldActor.ReceiveBeginPlay`: loop `GameSoundName` (24103) + `'MedicShieldActorDeploy'` (24104); stop 24111; place: team voice 14947 | dropped / stripped | broken (read) |
| **Bloom Twin Mend** | invalid target: `LibAkAudio.PostEventAtLocation(AkInvalidHealTargetSound)` (13981, 13994); valid: team voice (13976, 13990); heal-over-time loops `JSGC_HealOvertime` | invalid-target sound plays (the owner at full health gets only this, by the game's rule); voice stripped; loops dropped | invalid sound should work (read), rest broken (read) |
| **Bloom Swarm Grenade** | projectile bounce and explode (67798, 67783); toxin sphere `BP_ToxinSphere_C` sounds not in the script (Blueprint) | dropped; sphere unknown | broken (read) / unknown |
| **Morrgen smoke** | projectile 67798, 67783; smoke actor `JS_AreaControl_VisionBlocker.ReceiveBeginPlay`: `if (IS_CLIENT) playSound(ActivateAK, ..., true)` (12337-12338) | dropped | broken (read) |
| **Morrgen Meltdown (acid)** | projectile 67798, 67783; puddle `BP_AreaControl_Secondary_AcidPuddle_C`: no script sound | dropped; puddle unknown | broken (read) / unknown |
| **Morrgen Hidden Grasp** | lifetime loop `if (IS_CLIENT) playLoopingSound(LifetimeLoop, ...)` (12001-12008); activation, triggered, destroyed: `InstantPlaySoundOperation` (11724, 11847, 11901) and `PlayLoopSoundOperation` (11727, 11850); stealth and unstealth when an enemy enters or leaves the visibility radius: `playLocalSound` (11771, 11787); team voice (11700, 11873) | loop and operations dropped; stealth sounds work; voice stripped | broken (read), stealth should work (read) |
| Dummy hit (its body) | no script sound for the victim's body; the victim's hurt sounds and voice are victim-side only and need the missing event and a non-authority player state (81756) | unknown for world impact; victim-side never | unknown |
| Dummy killed | killer side works (kill sounds, measured). A 3P death sound would be Blueprint, a cue or a montage | unknown | unknown |
| Dummy respawn | no sound in the script; the stand-in `restore-local-dummy-lifecycle.js` destroys and replaces the pawn | none known | unknown |
| Buy menu open | `LibScript.PlayAkEvent(uiSound.BuyMenuOpen, ps)` (117118) | direct | should work (read) |
| Buy menu hover and click | `PlayUISound(GetButtonSounds(..., 19).HoverAudioEvent)` (118084, 119923) | direct | should work (read) |
| Purchase confirm, refund, fail | `playSoundToViewer(purchaseSFX / soundToPlay)` (80391, 80448), `playRefundSoundToViewer` (80454-80462) | stripped | broken (read) |
| Denied actions (ability or item can't equip) | `PlayUISound(AbilityItemDeniedEquipEvent / DualitySwapItemDeniedEquipEvent / GenericItemDeniedEquipEvent)` (78274-78280, 14864, 67815) | direct | should work (read) |
| Sponsor screen in the range | `JS_PracticeSponsorSelectMenu` (178035-178291): no script sound; button sounds from the shared button widgets | as menus | should work (inferred) |
| Range welcome announcer | `JS_ShootingRangeGameState.onLoadingScreenDone` → `if (IS_CLIENT) PostGenericVOEventByTag(VO.TUT.welcometorange, pawn, Voice.Announcer)` (48529-48536) | runs only if the loading-screen subsystem broadcasts `OnLoadingScreenDone` after the game state's `ReceiveBeginPlay` (48522-48527) | unknown |
| Match announcer and round stingers | `PostVOEventGlobally` (stripped), `LibScript.PlayAkEvent(GameplaySounds.PrepPhaseEndSound ...)` in match flow (47203-47237) | match flow does not run in the range | not applicable / broken (read) |

Also dropped in other kits (same route, for the record): RC car 5512-5586, Seeker 5894, blockade 6796-6802, partition
9797/9983, Kit8 bot 22832-22835, recall shield 23327, moving wall 24459/26233-26264, reflection 25307/26387-26418,
recon sensor 29840-29874, ice block 32197/33411-33588, prox mine 35244, pulse wave 35635-35701, clone bot 38500-38677,
bomb 39278-39375. Stripped (to-viewer, to-team): sky smoke 2522-2573, reflection 25358, recon 30010/30978, siphon
31545/31597, pulse 35713, watcher 36721, match game state 47861.

---

## 4. Repairs, smallest first, each using the game's own code

**R1. Run the vision manager's client branch in the standalone range.** This one change covers §0 items 1-2 and
most of the table. In standalone and the range only, call the six subsystem functions with their first argument
`false` and keep every other argument. With a script adapter that is six wrappers on
`USpectreVisionManagerWorldSubsystem.prototype` (`PlaySound`, `PlayInstantSound`, `StartLoopingSound`,
`UpdateLoopingSound`, `StopLoopingSound`, `StopOneShotSound`). Replacing a `LibAudio` static is shown to work by
`mod/probe/feel-probe-start.js:68`; whether a prototype method of a native class can be wrapped the same way is
for P1 to show. If it cannot, the alternative is to wrap the six `LibAudio` statics (copies of 69997-70216 with
`Entry_1.IS_SERVER` → `false`) plus the three operation methods (73671, 74714, 74876). What is the game's: the
client branch in the image, the 1P/3P choice (`!force3P`), the database, the position and the id. What is a
stand-in: the decision that in standalone the local machine is the one client. Where the caller passed no RPC
component (73696; clone bot 38500, 38616, 38651, 38677) the native test `rpc != 0` would still refuse. Supply
`LibScript.GetLocalPlayerControllerIfExists().VisionManagerRPCComponent`, the component `playSound` itself uses
(70007). That is a stand-in for the server's choice of recipient.
Expected effect: projectile bounce and explosion, splinter spawn, the barrier's deploy and loop, the smoke's
activation, the trap's loop and states, Adrena-Link's inject and remove, the heal-over-time loops, the cues' 3P
sounds and loops, and the puck's bounce, landing and arrival.
Risk to measure: a sound that a real game played once from each side could now play twice. The native
de-duplication by `PlayingID` (§1.2) may cover it. Count ids per event in P1.

**R2. `playSoundToViewer` / `playSoundToTeam` (stripped).** Stand-in: when the viewer pawn is one of the local
player's pawns (for team: the local player is on that team), call `LibAudio.playLocalSound(sound, location,
rotation)`. That is what the receiving end `ClientCallPlayInstantSound` → `PlayInstantLocalSound` does (READ
0x341e1a0-0x341e1c6). For a string sound use `PlayLocalSound_1P`, as `ClientCallPlaySound_1P` does. The stand-in
part: that the server sent to exactly that viewer, and which of the client functions it used (INFERRED from
`InstantPlaySoundOperation`'s `PlayInstantRemoteSound_ToViewer` for a `UAkAudioEvent`, 73693). The same stand-in
serves `InstantPlaySoundOperation`'s local-only branch when the viewer is the local player's
(`PlayInstantRemoteSound_ToViewer` has no client body). Effect: purchase confirm, refund and fail, puck recall
result, the swap transfer sound, scan results.

**R3. `PostVOEventToTeam` / `PostVOEventGlobally` (stripped).** Stand-in: call the local player state's own
`ClientPostVOEvent(tag, speakerPawnOrState, -1, overrideVoiceData, overrideVoiceTag)`. That is the client end
the server used; its argument order is as the script's own call at 80627 (INFERRED that this is what the server
sent). The stand-in parts: who receives it (the teammates, and whether the speaker heard their own line) and the
team argument. Settle it with P7 and the owner's memory of the game.

**R4. Native presentation sounds skipped on authority (8 sites, §1.6).** The bridge's existing method: verified
copies of the enclosing functions with the `je` after `cmp byte [x+0x114],3` removed, installed only for the
local player's actors, as for 0x3440030 (tools/LocalNativeCopy.h:133-136). Do this only for sites P5 shows to be
reached during play. No stand-in.

**R5. Sponsor sound database.** If P4 shows the sponsor's names unresolved, call the game's own
`LibAudio.loadSounds(ps.PlayerSponsor.SponsorTag)` (the call at 80989) once per range world and after each
sponsor change. The stand-in part is only the moment it is called.

Not repairable from the client: anything a Blueprint graph or a Wwise bank decides (toxin sphere and acid puddle
sounds, cue-actor graphs, montage notifies). Those need the probes first.

---

## 5. Probes that settle the open points (no change to the game's behaviour)

- **P1, sound census (script, read-only wrappers).** Wrap and pass through `LibAudio.playSound`,
  `playSoundWithLocalPawn`, `playLoopingSound`, `updateLoopingSound`, `stopLoopingSound`, `StopOneShotSound`,
  `playLocalSound`, `playLocalLoopingSound`, `playSoundToViewer`, `playSoundToTeam`, `PostGlobalSound`,
  `PostVOEventToTeam`, `PostVOEventGlobally`, `PostPlayerVOEvent`, `PostGenericVOEventByTag`, `loadSounds` and
  `PlayUISound`. Also wrap, if possible, the subsystem prototype methods `PlaySound`, `PlayInstantSound`,
  `StartLoopingSound`, `PlayInstantRemoteSound_ToViewer`, `PlayLocalSound_1P`, `PlayLocalSound_3P` and
  `PlayInstantLocalSound`. Record per call: the label, the first argument (expected `true`), whether the viewable
  and the RPC are null, the sound (string, or `LibJavascript.GetName` of the event), `SoundType`, the return value
  (`.$` or number; expected 0 for every vision call), the emitter's class and Role, and the first frames of
  `new Error().stack`. Do one slot of each of the three kits, a puck throw and recall, a swap, a purchase and a
  kill. This settles §0 items 1-3 in the running game and lists every Blueprint-defined sound that goes through
  the script.
- **P2, the components.** Read once:
  `LibScript.GetLocalPlayerControllerIfExists().VisionManagerRPCComponent` (null?), and for both local pawns and
  the dummy `TryGetControlledVisionManagerRPCComponent()` and `GetVisionManagerViewableComponent()`, plus each
  one's Role. Expected: the local controller has one, the local pawns resolve it, the dummy does not.
- **P3, the client branch, once.** Call `subsystem.PlayInstantSound(false, localPawn.GetVisionManagerViewableComponent(),
  opts{AkEvent_Path: path of a thrown grenade's AkExplodeEvent, SoundLocation: pawn location, SoundType: 8},
  controller.VisionManagerRPCComponent)` and the same with `true`. Record both returns: expected non-zero for
  `false` and 0 for `true`. With `-Audible`, the owner hears one explosion. This settles R1 before anything is
  built.
- **P4, the database.** With Bloom: `LibAudio.Does3POneShotSoundExist(8,'MedicShieldActorDeploy')`,
  `Does1POneShotSoundExist(8, same)`, `Does3PLoopingSoundExist(25, barrier.GameSoundName)`. Read
  `ps.PlayerSponsor.GrantedItemClassesLoaded.length` before each `SetSponsor`, and count `loadSounds` calls
  (P1), on the first entry, after Soldier → Guardian → Soldier, and on re-entry.
- **P5, native callers (bridge, read-only).** Count entries to 0x3426bc0, 0x3426f70, 0x3428780, 0x3429150 and
  0x3429970 by return address, with the return value. Separately, record per gate site (§1.6) how often the actor
  at the test is role 3 (a counter on the enclosing function's entry with the actor pointer, no patch). Also
  record the value 0x2256380 returns once. This identifies footstep, equip, reload and impact sounds, and whether
  any native gate stops them.
- **P6, the welcome line.** A counter on `JS_ShootingRangeGameState.onLoadingScreenDone` (48529) and on
  `LibSpectreAudio.PostGenericVOEventByTag` with its tag.
- **P7, team voice.** One call of `ps.ClientPostVOEvent(tagOfAnAbility, localPawn, -1, null, null)`: no error,
  and in an `-Audible` session the owner hears the line.
- **P8, listening.** Every point above ends with "the call returned an id". Only an `-Audible` session (the
  owner listening) or a capture of the game process's own audio output can establish that a sound is heard.
