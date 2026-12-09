# Ops reading: tooling, the owner's settings, the voice companion (2026-12-09)

Read-only reading. Nothing was started, changed or installed. Marks: READ (code or record, with place),
MEASURED (log rows), INFERRED (my conclusion, with its basis).

Branch = codex/control-foundation (tip dcc7f0f). Base = a92bc9c (main). Live = this folder on disk.
The branch's worktree is C:/Users/FLP02/.codex/worktrees/spectre-control-foundation/SpectreMerge (READ: `git worktree list`).

## 1. Launcher and runner

### Is the manifest header comment true today?
- READ: live `tools/range-setup-manifest.ps1` lines 8-11 say the launcher "seals this list and its source files in a
  per-launch provenance record".
- READ: "Start Spectre Merged.cmd" runs `tools\start-merged.ps1` with no arguments.
- READ: live `tools/start-merged.ps1` is still as of a92bc9c (takeover-1209/live-vs-branch.txt, "live==base"), and
  `tools/launch-provenance.ps1` does not exist in the live folder (ls: no such file). The live launcher has no
  `New-LaunchSnapshot` call and writes the manifest with the old `Write-RangeSetupManifest`.
- READ: `runtime/launch-provenance/` does not exist in the live folder, so no launch ever wrote a provenance record here.
- INFERRED: the comment is FALSE for what the owner's shortcut runs today. The live manifest file came from the branch,
  the launcher that would make its comment true did not. Functionally nothing breaks (the old
  `Write-RangeSetupManifest` is still called by the live launcher; I did not check that the live manifest file still
  defines it - see "not established").

### What the branch changes in tools/start-merged.ps1 (10 lines; READ `git diff a92bc9c codex/control-foundation`)
1. Dot-sources the new `tools/launch-provenance.ps1`.
2. Before the client starts (only when a build record is selected, i.e. every normal launch): `New-LaunchSnapshot`
   - opens and holds read-only handles (share mode Read) on start-merged.ps1, every `tools/*.ps1` it names via
     `Join-Path $PSScriptRoot '...ps1'` (recursively), range-setup-manifest.ps1, launch-provenance.ps1, every `S`
     script of the selected build's setup list, every `Run-Mod` script, mod/backend-news.json,
     mod/local-menu-features.json, the selected bridge DLL and runtime/native/LocalPagePrimer-v3.dll;
   - hashes each, runs read-only `git rev-parse` / `git status --porcelain` to record HEAD and "dirty";
   - writes a new read-only JSON `runtime/launch-provenance/<guid>.json` (never overwritten) holding build record,
     options, the setup text, the step count and file hashes; prints its path and hash.
3. Before loading the bridge: `Assert-LaunchSnapshot` re-hashes every held file and throws if any differs.
4. Writes `runtime/range-setup-manifest.txt` from the sealed setup text (`Write-SealedRangeSetupManifest`) instead of
   recomputing it.
5. In the final cleanup: `Close-LaunchSnapshot` releases the handles.
- What it would change for the owner (INFERRED from the code above):
  - While the game runs, any edit or replace of a held file (the setup scripts in mod/, launcher scripts, bridge DLL)
    fails with a sharing error until the session ends. This is the stated purpose. It would also block an agent from
    editing setup scripts while the owner plays.
  - A new file per launch accumulates in runtime/launch-provenance (no pruning code in the diff). runtime/ is ignored by git.
  - A launch fails ("Cannot seal launch source ...") if any of those files is open for writing by something else
    (an editor holding a write lock), or if any of them sits behind a junction/symlink, or a path contains characters
    outside `[A-Za-z0-9_. /-]`.
  - Each launch runs `git` (read-only) if git is on PATH; failure is swallowed.
  - The record's own words: "not a runtime/assets backup or evidence of playtest acceptance".
  - Risk worth noting: `Hold-Source` follows the literal `Join-Path $PSScriptRoot '<x>.ps1'` pattern only; a helper
    reached any other way is not sealed (INFERRED from the regex at launch-provenance.ps1 line ~58).

### What the branch changes in tools/run-hands-off-session.ps1 (READ the diff, +176/-15)
1. New `-ProjectRoot`: the runner's runtime, logs and ALL helper scripts (start-merged.ps1, TestWindowGuard.cs,
   show-test-notice.ps1, run-local-script.ps1, read-game-console.ps1, stop-client.ps1) come from that folder, while
   `mod/probe/match-load.js` is taken from beside the runner's own source. Purpose: a runner in the worktree drives the
   live folder's game. INFERRED effect: a run can mix the worktree's runner and match probe with the live folder's
   launcher, setup list and bridge; its transcript does not record which runner source was used (provenance gap).
2. `-MatchWatchSeconds` limited to 1..350; the match watch's duration is passed to the probe
   (`global.matchLoadWatchSeconds`) and checked by a new `Get-MatchWatchIssue`; an abbreviated watch stops the
   experiment. Collection pages raised from 12 to 24.
3. New stages: `weapon-catalog` (buys every catalog firearm through mod/probe/first-aim-2.js, fires one shot at the
   dummy, reloads; optional `-PracticeWeapons` list), `ground-item` (DropItem then Use to pick up), `puck-to-bay`
   (throws the puck toward the dummy bay). New helper `Read-ProbeRows` (paged probe rows).
4. No change to the full-screen guard, the settings copy/restore, the watchdog or the aim-choice file.
- For the owner: only test behaviour changes; nothing in the owner's normal launch path. The new stages run game
  scripts that buy items in the Practice shop of the test client only.

## 2. Full-screen guard and the owner's saved settings

- READ (live runner lines 154-157, branch lines 169-171, identical): unless `-Visible` or `-Force`, the runner
  throws when `FullScreenForeground()` reports a full-screen application in front. `-Force` already existed at
  a92bc9c; the branch did not add an override to this runner.
- READ: the branch adds `tools/run-match-candidate-session.ps1` with `[switch]$AllowFullScreen` (line 20) that passes
  `-Force` to the runner (line 80). Its record `tools/pending/match-original-damage-v77.md` 121-125 says session
  codexmatch1204k stopped at the guard and that "The user explicitly approved hidden tests while remaining in the
  full-screen chat on December 4, 2026"; `match-v78-codexmatch1204m.md` line 7 says the override was used. That
  approval is the other agent's claim; I cannot verify it.
- So: yes, the guard still refuses by default, and yes, it can be overridden (-Force, or -AllowFullScreen in the new
  wrapper).
- Settings save/restore (READ live runner 158-165 and 2150-2157; unchanged in the branch): before the launch the runner
  reads into memory every file under 4 MB in `%LOCALAPPDATA%\Spectre\Saved\Config\WindowsClient` and
  `...\Saved\SaveGames`; at the end it rewrites any that changed or vanished and reports them. With
  -MatchExperiment it also lists (never removes) new files.
- "The two changed settings files": MEASURED `logs/hands-off-codexaim1205b.txt` line 106 "saved settings changed by
  this run and restored: GameUserSettings.ini, Engine.ini" (23 files copied, line 1). The windowed test start makes the
  game write those two; the runner puts them back. "Engine.ini restoration" in the match records is the same mechanism.
- Can a run that dies half way leave them changed? YES (INFERRED from the code): the copies live only in the runner's
  memory. The restore is in the runner's final block. If the runner process itself is killed (window closed, machine
  sleeps/reboots, Stop-Process), the watchdog (lines 219-228) only kills the test client and launcher and removes
  runtime/aim-presentation.txt; it does not restore settings. The owner would then start with the test run's windowed
  GameUserSettings.ini / Engine.ini. Key bindings (Input.ini) are in the same folder and are restored the same way, so
  they are only at risk if the game writes them during a test. A run that ends by a thrown error still reaches the
  final block (it is a `finally`-style end; I read only its end, see not established).

## 3. Publishing a build (December 5)

- READ: `Publish-LauncherBuild` is in `tools/launcher-build.ps1` lines 69-91 (branch; the live file equals the branch tip).
  It copies `runtime/native/build-v<N>.json` over `runtime/native/latest-build.json` after checking the DLL hash, and
  first saves the replaced record as `build-v<old>.json` if absent. `Write-LauncherBuild -Staged` writes only
  `build-v<N>.json` (lines 39-44).
- READ: live `runtime/native/latest-build.json` is v68, file LocalRangeBridge-v68-candidate.dll, completed
  2026-12-04T01:31:29Z. `runtime/native/build-v65.json` still exists (v65, sha 55678e4c...). Build records v66-v78 and
  `-source.json` records for v68-v78 exist.
- READ: `tools/pending/gameplay-repair-20261205.md` 105-111: after codexsetup1205e "the existing Publish-LauncherBuild
  selected v68", "the replaced scripts / previous latest record are backed up in this task's `backup-installed`
  directory. A deployment receipt records script hashes." Lines 193-198 repeat "separate task backups".
- NOT FOUND: no `backup-installed` directory and no deployment receipt in the live folder, in the worktree (depth 5),
  or anywhere under C:/Users/FLP02 to depth 6 (find, by name). The only "receipt" file is
  `runtime/voice/provision-receipt.json` in the worktree (voice, not deployment). INFERRED: the backups were kept in the
  other agent's own task area (outside these folders) or not kept; the owner cannot rely on them.
- What was replaced in the live folder (READ takeover-1209/live-vs-branch.txt): latest-build.json (v65 -> v68); live
  files equal to the branch tip (43 "live==tip", incl. tools/range-setup-manifest.ps1 now giving 40 steps for v68,
  the new restore-local-* and candidate scripts); 3 live-only files from Dec 5; FIRST-PRINCIPLES.md differs from every commit.
- How to go back to v65 with 36 steps (INFERRED; do not do it without the owner):
  1. Restore `runtime/native/latest-build.json` from `runtime/native/build-v65.json` (a copy; Publish-LauncherBuild
     itself refuses to go backwards, line 79-80 "The launch target is already v...").
  2. Restore the setup sources to a92bc9c: `git diff --stat a92bc9c` lists the modified tracked files (the 17 "M" in
     git status: range-setup-manifest.ps1, the restore-local-*.js, candidate scripts, tests); the untracked new scripts
     are not in v65's list. Because range-setup-manifest.ps1 keys the step list on the build version, the live
     manifest may already give v65 its old 36 steps; whether those 36 scripts are byte-identical to a92bc9c is a
     separate question (several restore-local-*.js are modified in place, e.g. restore-local-grenades.js), so a v65
     launch today is NOT the v65 that passed. A clean v65 needs `git checkout a92bc9c -- <those files>` (the owner's
     call) or a separate worktree at a92bc9c.
  3. Alternative without touching main's files: a launch with `-BuildVersion 65` selects v65's DLL but still uses the
     live scripts (same caveat).

## 4. runtime/frame-pacing.txt = "client 144"

- READ: the file holds `client 144`, written 2026-12-05 18:19 (file time); runtime/ is ignored by git
  (`.gitignore` line 2), so there is no history.
- Who reads it: only the bridge. READ `tools/LocalRangeBridge.cpp` (a92bc9c 988-1010, a25277c same lines, branch
  1039-1066): at the end of the range setup, unless the file says `server`, the bridge turns the client frame pacing
  on and runs a game script: if the player's saved Frame Rate Limit (`UGameUserSettings.GetFrameRateLimit()`) is above
  0 it is left alone, otherwise `t.MaxFPS <cap>` with cap 240 by default or the number after `client `. Neither
  start-merged.ps1 (base or branch) nor mod/ reads it (grep found no other reader).
- Who wrote it: no script in the branch writes it (git grep found only the bridge and two records). INFERRED: the other
  agent wrote it by hand at 18:19 on Dec 5, between runs codexcoverage1205m (log ends 18:28; record line 270 "At 144
  FPS in codexcoverage1205m") and codexfollowup1205n (record lines 278-289: "used the installed
  runtime/frame-pacing.txt fallback of client 144").
- Why (READ record 270-289): at 240 FPS sprint did not raise the rifle's speed (449.3 cm/s throughout); at 144 it rose
  to 598. "This restores the tested sprint path at the lower cap. The underlying high-frame-rate defect is still open."
- MEASURED `logs/range-bridge.log`: 168 "Frame rate cap: capped 240" then 12 "capped 144", the last at line 167567;
  the log was last written 2026-12-07 20:34, with no hands-off transcript after Dec 5 (latest 22:54 Dec 5).
  INFERRED: the owner's own launch on Dec 7 ran capped at 144.
- What the owner's game does: with saved limit 0, every range entry runs at 144 FPS on a 240 Hz display instead of the
  bridge's default 240. This is a chosen number that hides a defect (sprint at high frame rate), i.e. a tuning, which
  the owner's rule forbids; it is also invisible (gitignored, not in any build record or manifest). The owner can get
  240 back by deleting the file or writing `client 240`, or by setting their own Frame Rate Limit, which wins.

## 5. The voice companion

What it is (READ agent/voice/README.md; agent/ELEVENLABS-CONNECTION.md lines 3-9): a local web page to talk with a
private ElevenLabs conversational agent ("Spectre Voice Companion"). Start/Stop, mute, volume, meters, temporary
transcript. It is NOT connected to the game: its only tool `get_squad_state` reports that game control is not
connected (README "No game window, player input, pawn state or native game executor is connected").

- Start: "Start Voice Companion.cmd" runs `node agent\voice\start-voice.cjs --config runtime\voice\local-config.json
  --open` (READ the .cmd). Needs Node 22+ on PATH (package.json engines). Opens the default browser.
- Listens on: `server.listen(port, '127.0.0.1')` (READ agent/voice/server.cjs line 104), port 18779 from
  local-config.json (READ: config holds credentialPath, agentId, port 18779). This computer only. It checks Host,
  Origin, Sec-Fetch-Site (server.cjs line 48) and, per README, a per-process request token.
- Outbound: provider.ps1 calls https://api.elevenlabs.io (agent list, get-signed-url; lines 20, 34); the browser then
  opens the signed wss URL to api.elevenlabs.io (provider.cjs line 9 validates host). Microphone audio goes to
  ElevenLabs once the owner presses Start; each conversation uses the account's paid allowance, limited to 5 minutes.
- Key: read from the file named by `credentialPath` in `runtime/voice/local-config.json`; READ (structure only) it
  points to `runtime/voice/elevenlabs-key.dpapi` INSIDE the live folder (file dated 2026-12-03 17:49, 652 bytes,
  Windows DPAPI-encrypted for the current Windows user, decrypted only by the PowerShell child, provider.ps1 12-14).
  Ignored by git: root `.gitignore` line 2 `runtime/` (READ `git check-ignore` for runtime/frame-pacing.txt; same rule
  covers runtime/voice). agent/voice/.gitignore also ignores `local-config.json`, `node_modules/`, `public/vendor/`,
  `*.log`. INFERRED: the README's "stored outside the repository" is not literally true; it is inside the folder but
  ignored and encrypted to this Windows user. I did not open the key file.
- provision-agent.ps1 (READ lines 1-59): on the owner's ElevenLabs account it (a) lists agents and refuses if one named
  "Spectre Voice Companion" exists, (b) POSTs a new client tool `get_squad_state` (/v1/convai/tools), (c) POSTs a new
  agent from hosted-agent.json with that tool (/v1/convai/agents/create), (d) reads it back and requires private auth
  and max duration <= 300 s. It never edits existing agents. Hosted agent settings (READ hosted-agent.json): LLM
  "gpt-4.1-mini" (run by ElevenLabs), max_duration_seconds 300, enable_auth true, record_voice false, retention_days 7.
  A receipt `runtime/voice/provision-receipt.json` exists in both the live folder and the worktree with phase
  "verified" (READ, keys only): provisioning HAS been run once (Dec 4 21:56), so the agent and tool exist on the account.
- npm packages (READ package.json / package-lock.json v3): direct: @alexanderolsen/libsamplerate-js 2.1.2,
  @elevenlabs/client 1.39.1; dev: esbuild 0.28.2 (has an install script; README says `npm ci --ignore-scripts`).
  Transitive: @bufbuild/protobuf 1.10.1, @elevenlabs/types 0.32.0, @livekit/mutex 1.1.1, @livekit/protocol 1.54.2,
  @types/dom-mediacapture-record 1.0.22, @types/sdp-transform 2.15.0, events 3.3.0, jose 6.2.19, livekit-client
  2.26.2, loglevel 1.9.2, machina 7.0.1, rxjs 7.8.2, sdp 3.2.3, sdp-transform 2.15.0, tslib 2.8.1, typed-emitter
  2.1.0, webrtc-adapter 9.0.6, plus the 26 platform @esbuild/* binaries. All resolved from registry.npmjs.org (no
  other "resolved" host). No name looks misspelt; `machina` is the least common but a real, old state-machine library.
  I did not verify that these versions exist or their integrity hashes (no network).
- node_modules: absent in the live folder. Build output: `agent/voice/public/vendor/` present (elevenlabs.js 677 KB,
  libsamplerate.worklet.js 2.0 MB, two audio processors; Dec 4 21:41-42), ignored by agent/voice/.gitignore, not
  committed in the branch (25 tracked files under agent/voice). INFERRED: the vendor files are the only copy of the
  built SDK; they were built from npm packages on Dec 4 and are not reproducible from git without npm.
- Branch-only: `agent/eleven-squad-session.cjs` (WebSocket client-tool transport over the squad router; not used by
  the companion; only `tools/test-eleven-squad-session.cjs` and the doc reference it) and
  `tools/test-elevenlabs-connection.ps1` (read-only key check: lists agents, prints agent ids and names).
- What the README says is verified (Dec 4): 35 automated tests with fakes; live agent listing; one real provider
  session (six audio chunks, tool called, honest "not connected"), no microphone; page rendered. NOT verified:
  physical microphone capture, speaker playback, browser permission behaviour, microphone shutdown, any game
  integration. Other account agents appear in the selector but were not checked.

## 6. Secrets and personal data (file, line, kind; no values)

Scanned: the full `git diff a92bc9c codex/control-foundation` (38,825 lines, added lines only) and the 65 untracked
files of the live folder, for API-key shapes (sk_..., gh*_..., AKIA...), JWTs, agent_/tool_ identifiers, key/token/
password assignments, signed-URL tokens, DPAPI blobs, e-mail addresses, the owner's name and the Windows user path.
- No real key, token, password, agent id or tool id found in committed or untracked text (MEASURED, scan output).
- Test fixtures only: agent/voice/test-provider.cjs lines 22-25 (fake signed URLs with `token=test`,
  `conversation_signature=test`, and a `user:pass@` URL that the test expects to be rejected);
  tools/test-eleven-squad-session.cjs (branch) line 61 (same kind of fake). Harmless.
- No e-mail address and no personal name of the owner in the diff or untracked files.
- The Windows user name appears in absolute paths in tools/pending/match-input-20261204/ (input-phase-findings.md 6x,
  menu-closure-and-view-callbacks.md 2x, test-input-contract-and-fixed-readbacks.md 8x). Low sensitivity; it would be
  published if the branch were pushed.
- Not in git, in the live folder (ignored by `runtime/`): runtime/voice/elevenlabs-key.dpapi (encrypted ElevenLabs API
  key), runtime/voice/local-config.json (holds the private agent id), runtime/voice/provision-receipt.json (agent id
  and tool id). Copies of the last two also in the worktree's runtime/voice. These must never be committed or pasted.

## 7. If main moved to the branch tip: the 18 live files still at a92bc9c

READ takeover-1209/live-vs-branch.txt "live==base". What each would mean for the owner's launch:
| file | loaded by the owner's game? | change | safe without a test run? |
|---|---|---|---|
| tools/start-merged.ps1 | YES, every launch | adds the provenance seal (section 1) | NO: new code in the launch path; a failed seal stops the launch; needs one launch test. It also needs tools/launch-provenance.ps1 (branch only) or the launch throws. |
| tools/run-hands-off-session.ps1 | no (tests only) | -ProjectRoot, new stages, watch bounds | yes for the owner; tests should be re-checked |
| tools/LocalRangeBridge.cpp, LocalAimPresentation.h, LocalAimTrace.h, LocalNativeCopy.h | no (source; the DLL is prebuilt) | tip .cpp = commit 4f3c022 (v79 test build); headers = a25277c | yes at runtime (nothing rebuilt), but see below |
| mod/probe/grenade-effects.js, mod/probe/match-load.js | no (not in the setup list or start-merged; grep) | probe changes | yes |
| agent/squad-command-router.cjs | no (agent side, not the game) | reports release failure as not-ok | yes |
| tools/pending/allnight/aim/trace-stalls.py, tools/test-*.cjs/.ps1, tools/tests/* | no | test/reader changes | yes |

Source vs the running DLL (MEASURED by hashing): build-v68-source.json lists LocalRangeBridge.cpp sha 2fee133b..., which
is the a92bc9c/a25277c .cpp with CRLF line ends (LF hash 396814b2... = the live file). The three headers in the v68
record equal a25277c, NOT the live files (live headers are a92bc9c's). The tip's .cpp (23548f2d...) differs from v68's.
INFERRED: neither the live folder nor the branch tip holds the exact source of the v68 DLL the shortcut runs; commit
a25277c does. A rebuild from the live folder would not reproduce v68.

Mechanics (INFERRED, not tried): a plain fast-forward of main in the live folder would likely be refused by git,
because 17 tracked files are modified in the working tree and ~43 untracked files (agent/voice/*, the .cmd, etc.)
would be overwritten by branch files; FIRST-PRINCIPLES.md differs from every commit and would need a decision. The
3 live-only Dec 5 files (grenade-factory-repair-1205.js, ability-cue-assets.js, grenade-effects-1205.js) are not in
the branch and would stay untracked. Moving main also brings 233 branch-only files (match work); none enters the
v68 setup list unless the live range-setup-manifest.ps1 (already == tip) names them.

## Things that need attention before taking over (summary)
1. runtime/frame-pacing.txt "client 144" caps the owner's 240 Hz game at 144 to hide a sprint defect: a tuning, hidden
   in an ignored file, not in any record the owner sees at launch.
2. The manifest header claims a provenance seal that the live launcher does not perform.
3. Claimed `backup-installed` and deployment receipt: not found anywhere I could look. The v65 record remains.
4. The live folder's source does not match the v68 DLL; a25277c does.
5. Settings restore is in-memory in the runner: a killed runner leaves GameUserSettings.ini / Engine.ini as the test
   left them. Unchanged by the branch.
6. The full-screen guard can be forced; the branch's match wrapper adds -AllowFullScreen, used on Dec 4 on a claimed
   approval I cannot verify.
7. The voice companion is real, provisioned on the owner's ElevenLabs account (one agent, one tool), costs allowance
   per use, local-only listener, no game link.

## Not established
- Whether the runner's final restore block is reached on every thrown error (I read only its start and end).
- Who wrote runtime/frame-pacing.txt (no writer in code; time points to the other agent).
- That the Dec 7 launch (range-bridge.log, last "capped 144") was the owner's; no hands-off transcript exists for it.
- Where the claimed backups and deployment receipt are, if they exist (searched by name to depth 6 under the user folder).
- Whether the live 36-step v65 list scripts equal a92bc9c byte for byte (several restore-local-*.js are modified).
- Whether the npm versions exist and are untampered (no network); the vendor bundle's provenance.
- Whether the Dec 4 "explicit approval" for hidden tests over a full-screen chat was given by the owner.
