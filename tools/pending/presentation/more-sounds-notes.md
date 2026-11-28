# More sounds: viewer, team and global sounds, team voice, the sponsor sound database

File-only notes, 2026-11-28. Nothing was launched. No existing file was changed.
Files: `mod/candidate/more-sounds.js` (candidate adapter, global `localMoreSounds`),
`tools/test-more-sounds.cjs` (offline check, 10 tests). Bundle = `runtime/inspected-assets/Spectre/Content/ScriptBundles/shipping-bundle.js`;
a bare number is a line of it. READ = seen at that place. INFERRED = concluded, with the basis given.

## 1. What I verified in the bundle

| Claim | Where | |
|---|---|---|
| `playSoundToViewer(sound, playerObject, location, rotation)` only returns `AK_INVALID_PLAYING_ID` | 70054-70057 | READ |
| `AK_INVALID_PLAYING_ID` is 0 | 70415 | READ |
| `playSoundToTeam(sound, teamNum, location)` calls `_LibAudio.playSoundToViewer(sound, PlayerPawn, location)` for each member of `GetGameState().GetPlayerArrayOfTeam(teamNum)` whose `getAvatarPawn()` is set; returns nothing | 70058-70066 | READ |
| `global.LibAudio = _LibAudio`, so the team loop calls whatever `LibAudio.playSoundToViewer` is at the time | 70414, 70063 | READ |
| `playLocalSound(sound, location, rotation, force3P = false)`: a string goes to `PlayLocalSound_1P` (or `_3P` if force3P), an event to `PlayInstantLocalSound`; no location gives a zero vector and sound type 9, a location type 8 | 70067-70085 | READ |
| `PostGlobalSound(AudioEvent, Location)` is empty | 70086-70087 | READ |
| `PostVOEventToTeam(GameplayTag, TeamObject, OverrideVoiceTag, OverrideVoiceData)` and `PostVOEventGlobally(GameplayTag, OverrideVoiceTag)` are empty | 70396-70399 | READ |
| `ClientPostVOEvent` is called once in the script: `this.ClientPostVOEvent(VO.GAM.AFKDetect, this.getAvatarPawn(), -1, null, Voice.Announcer)` from the player state | 80627 | READ |
| The native function has 0x34 bytes of parameters | logs/native-symbols.tsv:2415 (`SpectrePlayerState ClientPostVOEvent 5020cc0 34 36dba50`) | READ |
| `loadSounds(tag, callback)` returns nothing; the callback, if given, is added to `OnSoundAssetsFinishedLoading` and never removed (no caller passes one: 48713, 80989) | 69970-69984 | READ |
| `SetSponsor` broadcasts `OnPlayerSponsorChanged` without loading when the sponsor's `GrantedItemClassesLoaded` is filled | 80931-80936 | READ |
| `startSponsorLoad`: sets `PendingSponsor` and broadcasts (80978-80979); when the async load ends, `loadSounds(PendingSponsor.SponsorTag)` (80989), `unloadSounds(PlayerSponsor.SponsorTag)` (80992), broadcast (81002); with null it unloads (80967) | 80955-81003 | READ |
| `getAvatarPawns` (living pawns only), `getAvatarPawn` (`ASpectrePlayerPawn.Cast(PawnPrivate)`), `ASpectreAvatarState.getPawn`, `ASpectrePlayerPawn.getTeam` = `GetTeamNum` | 8504-8513, 8527-8529, 8254-8256, 8459-8461 | READ |
| `IS_SERVER` and `IS_CLIENT` are both true in standalone | 7979-7983 | READ |

Callers I checked (every one in the bundle):

- `playSoundToViewer` (all pass a pawn as the viewer): 2522, 2528, 2573 (sky smoke targeting), 25358 (reflection kill reset), 30978 (recon reveal, `GetInstigator()` checked to be a player pawn), 31545, 31597 (siphon), 35713 (pulse scan), 36721 (watcher; a named sound, `TriggeredNotificationAudioEventName`), 42193 (puck interrupt, inside `if (IS_CLIENT)`), 47861 (match game state `playUISoundToPlayer`), 68191, 68202, 68206 (puck recall invalid and success), 80391, 80448 (purchase), 80459 (refund or fail), and 70063 (the team loop).
- `playSoundToTeam`: 30010 only (recon charge-up, `OwnerPawn.GetTeamNum()`).
- `PostGlobalSound`: 15416 (bomb plant alert, no location), 18763 (`"AbilitySpray"`, a named sound, with location).
- `PostVOEventToTeam`, 27 sites, three kinds of `TeamObject`:
  - a pawn: 5508, 11487, 11700, 11873, 13976, 13990, 14947, 24450, 26382, 29061, 29064, 32573, 33221, 47273 (a pawn chosen from the team by `PlayVOFromRandomTeammate`, skipping pawns already speaking, 47251-47275), 74990 (`TeamVOEventOperation`), 78291 (`this` is `JS_SpectrePawnFT`, class at 78182);
  - a player state: 47740, 47777 (with `receivingPlayer.GetCharacterVoice()` as the voice data), 78391, 78406, 78409, 78412 (`PS`), 80532 (`this` in `JS_SpectrePlayerState`, with its character voice);
  - a team number, always with `Voice.Announcer` as the voice tag: 50648, 50649, 80706, 80710.
- `PostVOEventGlobally`: 15419, 49102, 50644, 50654, 50658, 50662, always `Voice.Announcer`.
- `loadSounds`: 48713 (sponsor-select game state, not the range), 80989. `unloadSounds`: 80967, 80992.

Where my reading differs from `sounds.md`:

- R3 there says the second argument of `ClientPostVOEvent` is "speakerPawnOrState". The only call passes a pawn
  (`this.getAvatarPawn()`, 80627), so the adapter always passes a pawn: for a player state its avatar pawn.
- `sounds.md` does not mention that `TeamObject` can be a team number (50648-50649, 80706-80710). For that form
  the adapter uses 80627's own announcer form: the listener's own avatar pawn as context.
- R2 there says to use `PlayLocalSound_1P` for a string sound. `playLocalSound` already does that when
  `force3P` is false (70077), so the adapter always calls `playLocalSound` and leaves `force3P` out.
- 42193 calls `playSoundToViewer` inside `if (IS_CLIENT)`. On a real client that call also fell into the empty
  body, so either the original function had a client half that was also removed, or the puck interrupt sound
  never played from this line on a client. INFERRED either way; not settled by the files.

Measured already (run sounds1, `logs/feel-sounds1-census2-*.json`, read today):

- The census wrapped `LibAudio.playSoundToViewer`, `playSoundToTeam`, `PostGlobalSound`, `PostVOEventToTeam`
  and `PostVOEventGlobally` from a sent script and saw calls through them, so these statics can be replaced
  (READ: `census2-install.json` "wrapped"; `census2-kit-*.json` records).
- `PostVOEventToTeam` was called once per ability use, with the local pawn `BP_Spectre_Pawn_FT_C`:
  `VO.UTL.Kit2.Primary`, `.Secondary`, `.Tertiary`, `Kit3.Primary`, `Kit3.Tertiary`, `Kit6.Primary`, `Kit6.Secondary`.
  No duplicates. The to-viewer, to-team, global-sound and global-voice functions were never called in that run
  (no purchase, puck or scan).
- With the world-sounds step in, the Hex Barrier's loop `MedicShieldActor` still returned 0 while its one-shot
  `MedicShieldActorDeploy` returned an id (`census2-kit-guardian.json`). Whether that is the database (R5) or a
  name the database does not have is open.

## 2. What is a stand-in, and on what it is based

- **viewer.** Based on the client's receiving ends `ClientCallPlayInstantSound` and `ClientCallPlaySound_1P`,
  which run the same local functions as `playLocalSound` (sounds.md 1.2, read in the image there). Stand-in:
  that the server sent the sound to exactly that viewer (or every member of that team, or everyone), and that it
  used the 1P end for a named sound. The adapter serves a to-viewer call when the viewer is one of the local
  player's pawns (`AvatarStates[i].getPawn()` or `getAvatarPawn()`), a team call when `ps.GetTeamNum()` equals
  the team and the player has an avatar pawn (the stripped loop's own condition, 70061-70062), a global call
  always. The team call is served once, after the game's own loop has run; the loop's inner calls are only
  counted (`members`). Returns: 0, nothing, nothing, as the stripped functions.
- **voice.** Based on `ClientPostVOEvent`, the client function still in the image, called with the argument order
  of 80627: line, speaker pawn, -1, voice data or null, voice tag (only when the caller gave one). The team
  argument is -1 because that is the only value the script passes; what another value means is not known. Who
  heard a team line in the original is not known (whether the speaker heard their own line in particular). The
  narrowest reading is used: the local player hears lines of their own team, own lines included, and they are
  counted apart (`own-line`, `teammate-line`, `by-team-number`). In the range there are no teammates, so in
  practice every served team line is the player's own; if the original did not play a player their own line,
  this adds it. A global line is always heard, in the exact form of 80627.
- **database.** The game's own `loadSounds(ps.PlayerSponsor.SponsorTag)`, as at 80989. Stand-in: only the moment.
  Once at install (always), and on each `OnPlayerSponsorChanged` broadcast (the delegate
  `mod/restore-local-sponsors.js:27` listens to) unless the game's own load is pending (`PendingSponsor`; the game
  loads at 80989 itself) or the script's own calls, watched since install, show that sponsor loaded and not
  unloaded. Unloading is left to the game (80967, 80992). What `loadSounds` returned is recorded (`nothing`).
  The install-time call may load a sponsor that is already loaded; whether a second load does any harm is not
  known (the native `LoadVisionManagerSoundAssets` was not read).

Not covered: `InstantPlaySoundOperation`'s local-only branch (`PlayInstantRemoteSound_ToViewer(true, ...)`,
73692-73693; the swap transfer sound), which is a native method with an empty body (sounds.md 1.2). R4 (native
sounds skipped on authority). Victim-side voice and hurt sounds (81162-81180, 81752-81770).

## 3. What only the running game can settle

1. Whether `ps.ClientPostVOEvent(...)` called from a sent script in standalone runs its native body locally and
   speaks the line, and whether that body checks something more. The 0x34 bytes of parameters do not fit the five
   arguments of 80627 alone (8+8+4+pad+8+8 = 40). INFERRED: there may be one more parameter, which 80627 leaves
   at its default, as the adapter does.
2. Whether the voice-data argument (fourth) takes the `UCharacterVoice` that `GetCharacterVoice()` returns
   (47740, 47777, 80532), or a soft pointer (`PostVOEventLocally` wraps it in `TSoftObjectPtr` for another
   function, 70387). A wrong type shows as `failed` in the report and does not reach the game.
3. Whether `playLocalSound` plays (the native test 0x2256380 before the local post, sounds.md 1.2, P5).
4. Whether any to-viewer sound now plays twice (a client-side copy of the same sound). None found in the script
   for the purchase, refund and recall sounds (their only users are the to-viewer calls; 44561, 80389-80459,
   68191-68206).
5. Whether the sponsor database load changes anything: compare the world-sounds `loop-start` result for the
   barrier's `MedicShieldActor` with the adapter in and out.
6. Whether a player heard their own team lines in the original: the player's memory of the game.

## 4. What a test run should check

- Install reply: `installed` true; `parts.viewer.wrapped` = `to-viewer`, `to-team`, `global-sound`;
  `parts.voice.wrapped` = `team-voice`, `global-voice`; `parts.database.wrapped` = `load-watch`, `unload-watch`;
  every `missing` and `unreplaceable` empty; `parts.database.listening` true; one entry in `parts.database.loads`
  with `when` `install`; `errors` empty.
- After the three kits: `report().parts.voice.counts['team-voice']`: `calls` equal to the ability uses (the
  census saw 7 in sounds1), `served` equal to `calls`, `own-line` equal to `served`, no `failed`.
- After the kit walk: `parts.database.counts['sponsor-load']` with `game-loads` and `game-unloads` above 0 if a
  sponsor was loaded by the game, and a `change` entry in `loads` when the walk returns to a sponsor already
  seen. `sponsors` lists each sponsor tag and whether it is held loaded.
- A purchase in the buy menu: `to-viewer` served 1 and `played` 1. A puck recall: `to-viewer` served 1.
- `errors` empty throughout; `report().recent` lists the last 12 served sounds and lines with their names.
- Then, with the player listening (`-Audible`): purchase confirm, puck recall success or invalid, and each
  ability's voice line. Only the player's ears settle "heard" and "right".

## 5. Offline results

`"/c/Program Files/nodejs/node" --test tools/test-more-sounds.cjs`: 10 tests, 10 pass.
`"/c/Program Files/nodejs/node" --test tools/test-world-sounds.cjs`: 7 tests, 7 pass.
