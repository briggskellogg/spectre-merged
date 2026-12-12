"""Make tools/pending/match/move1/session.patch and run-matchmove1.cmd (session matchmove1), or check them.

The session (terms.md here) runs build v82 (staged, registered by the lead after the check: build-v82.md) on the match
map Greenbelt_P with the Defusal mode, through the runner's -MatchExperiment route (the menu, mod/probe/match-load.js
'facts' and the travel word travel-level-long-Greenbelt_P, the wait for the new world), and then, in place of the watch,
the stage list tools/read-matchmove1.py STAGES (-MatchStages, which the session patch adds to the runner for this
session only).

session.patch: the live runner (tools/run-hands-off-session.ps1, read here, read only) with the edits below, as a unified
diff (difflib, three lines of context). Every edit must match exactly once.
run-matchmove1.cmd: written here line by line. Its guards: a second start (the tag's transcript exists), a game process,
the files it needs, the files the session depends on by SHA-256 (taken here from the live files: the runner before the
patch, the launcher, the mailbox script, the probes, the steps, the reader, the build selection), build v82 registered
(runtime\\native\\build-v82.json naming version 82 and the DLL's SHA-256 below, and the DLL itself with that hash), the
patch not in already and fitting. Its closing checks: the patch taken out and the runner and the launcher byte for byte as
before, the saved settings lists before and after, the pictures folder, mod\\candidate before and after, the bridge log of
the run copied, the reader. No -Force, no -Visible, no -Overwrite. The longest line under 8,000 characters.

usage: python make_matchmove1_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same."""
import difflib
import hashlib
import importlib.util
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'matchmove1'
here = os.path.join(root, 'tools', 'pending', 'match', 'move1')
# The staged build v82 (build-v82.md): the DLL's SHA-256 as built in the author's scratch folder.
V82_SHA256 = '3ad304866183af9383602bb3e4643e72999d39389770c6d89297ece1becb3a00'
spec = importlib.util.spec_from_file_location('matchmove1_reader', os.path.join(root, 'tools', 'read-matchmove1.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


def sha(rel):
    with open(os.path.join(root, rel.replace('\\', os.sep)), 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest().upper()


# ---- 1. the session patch
RUNNER = 'tools/run-hands-off-session.ps1'
with open(os.path.join(root, RUNNER), 'rb') as handle:
    live_runner = handle.read().decode('utf-8')
assert '\r' not in live_runner
text = live_runner


def swap(old, new):
    global text
    assert text.count(old) == 1, (text.count(old), old[:80])
    text = text.replace(old, new)


swap("""      [switch]$MatchExperiment, [string]$MatchTravel = 'travel', [int]$MatchLoadSeconds = 180, [int]$MatchWatchSeconds = 150, [string]$MatchPictures = 'series-6-25000-match')""",
     """      [switch]$MatchExperiment, [string]$MatchTravel = 'travel', [int]$MatchLoadSeconds = 180, [int]$MatchWatchSeconds = 150, [string]$MatchPictures = 'series-6-25000-match',
      [string]$MatchStages = '')""")

swap("""if ($MatchExperiment) { $Stages = @(); $LoadStages = '' }
""", """if ($MatchExperiment) { $Stages = @(); $LoadStages = '' }
# Session matchmove1 (tools/pending/match/move1/session.patch, for that session only): -MatchStages, a comma list run on the
# match map once it answers ready, in place of the watch. Kinds: script:<file under mod/probe or mod/candidate whose name
# begins with match->[:<word>[:<seconds>]] and script:mod/probe/screen-shot.js:shot-<label>[:<seconds>] (the 'script:'
# stage as it is); bridge:<recoverylocal|localpresentation|restoreweapons> (the bridge's mailbox, its log lines kept);
# until:mod/probe/match-move.js:<word>:<seconds> (sent every 2 s until its reply says "done":true); wait:<seconds>.
# A reply that says "late":true ends the list (the probe saw the round near its end).
$MatchStageList = @($MatchStages -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($MatchStageList.Count -and !$MatchExperiment) { throw '-MatchStages is used only with -MatchExperiment.' }
foreach ($matchStage in $MatchStageList) {
    if ($matchStage -notmatch '^(script:mod/(probe|candidate)/match-[a-z0-9-]+\\.js(:[A-Za-z0-9-]*(:[0-9]{1,2})?)?|script:mod/probe/screen-shot\\.js:shot-[a-z0-9-]+(:[0-9]{1,2})?|bridge:(recoverylocal|localpresentation|restoreweapons)|until:mod/probe/match-move\\.js:[a-z0-9-]+:[0-9]{1,3}|wait:[0-9]{1,2})$') { throw "-MatchStages: '$matchStage' refused." }
}
""")

swap("""    $reply = Invoke-GameScript $text 30
    if ($reply) { Save $name $reply; Say "script $relative""",
     """    $reply = Invoke-GameScript $text 30
    $script:lastScriptReply = "$reply"
    if ($reply) { Save $name $reply; Say "script $relative""")

swap("""function Invoke-MatchExperiment {
""", """function Invoke-MatchBridge([string]$Word) {
    # One bridge word through the mailbox (Send-BridgeCommand); the lines the bridge's log gained meanwhile are kept as
    # feel-<Tag>-bridge-<n>-<word>.txt, and for recoverylocal the result file the bridge writes, if written now.
    $script:bridgeStages = [int]$script:bridgeStages + 1
    $n = $script:bridgeStages
    $bridgeLog = Join-Path $logs 'range-bridge.log'
    $from = if (Test-Path -LiteralPath $bridgeLog) { (Get-Item -LiteralPath $bridgeLog).Length } else { 0 }
    $resultFile = Join-Path $runtime 'native-recovery-result.json'
    $resultBefore = if (Test-Path -LiteralPath $resultFile) { (Get-Item -LiteralPath $resultFile).LastWriteTimeUtc } else { [datetime]::MinValue }
    Send-BridgeCommand $Word
    Start-Sleep -Milliseconds 1200
    $added = ''
    try {
        $stream = [IO.FileStream]::new($bridgeLog, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
        try { if ($stream.Length -lt $from) { $from = 0 }; $null = $stream.Seek($from, [IO.SeekOrigin]::Begin); $bytes = New-Object byte[] ($stream.Length - $from); $null = $stream.Read($bytes, 0, $bytes.Length); $added = $utf8.GetString($bytes) } finally { $stream.Dispose() }
    } catch { $added = "bridge log not read: $_" }
    [IO.File]::WriteAllText((Join-Path $logs ('feel-{0}-bridge-{1}-{2}.txt' -f $Tag, $n, $Word)), $added, $utf8)
    $short = (($added -split "`r?`n" | Where-Object { $_ }) -join ' | ')
    Say ("bridge '{0}' (bridge stage {1}): {2}" -f $Word, $n, $(if ($short.Length -gt 1400) { $short.Substring(0, 1400) } else { $short }))
    if ($Word -eq 'recoverylocal') {
        if ((Test-Path -LiteralPath $resultFile) -and (Get-Item -LiteralPath $resultFile).LastWriteTimeUtc -gt $resultBefore) { Save ('bridge-{0}-recoverylocal-result' -f $n) ([IO.File]::ReadAllText($resultFile)) }
        else { Say "bridge 'recoverylocal': the bridge wrote no new result file" }
    }
}
function Invoke-MatchStages {
    Say "match stages: $($MatchStageList.Count) stages in place of the watch"
    foreach ($stage in $MatchStageList) {
        if (!(Test-GameAlive)) { Say "match stages: THE GAME ENDED before '$stage'"; return }
        $label = 'match-' + ($stage -replace '[^A-Za-z0-9]+', '-').Trim('-'); if ($label.Length -gt 60) { $label = $label.Substring(0, 60) }
        Snapshot-Recorder $label
        $script:lastScriptReply = ''
        if ($stage -like 'script:*') { Invoke-ScriptStage $stage }
        elseif ($stage -like 'bridge:*') { Invoke-MatchBridge $stage.Substring(7) }
        elseif ($stage -like 'wait:*') { Start-Sleep -Seconds ([int]$stage.Substring(5)) }
        elseif ($stage -like 'until:*') {
            $parts = $stage.Split(':'); $word = $parts[2]; $limit = [int]$parts[3]
            $codes = ($logs.Replace('\\', '/').ToCharArray() | ForEach-Object { [int]$_ }) -join ','
            $text = "if(typeof GWorld!=='undefined'){global.scriptStageWord='$word';global.scriptStageTag='$($Tag.ToLowerInvariant() -replace '[^a-z0-9]', '')';global.scriptStageLogs=String.fromCharCode($codes);}`n" + (Get-Content -LiteralPath (Join-Path $root $parts[1]) -Raw)
            $from = [datetime]::UtcNow; $polls = 0; $reply = $null
            do {
                if (!(Test-GameAlive)) { Say "match stages: THE GAME ENDED during '$stage'"; return }
                $polls++
                try { $reply = Invoke-GameScript $text 10 } catch { $reply = $null }
                if ("$reply" -match '"done":true') { break }
                Start-Sleep -Seconds 2
            } while (([datetime]::UtcNow - $from).TotalSeconds -lt $limit)
            $script:scriptStages = [int]$script:scriptStages + 1
            $script:lastScriptReply = "$reply"
            $name = 'script-{0}-match-move-{1}' -f $script:scriptStages, $word
            if ($reply) { Save $name $reply }
            Say ("until '{0}': {1} after {2} polls in {3:0} s: {4}" -f $word, $(if ("$reply" -match '"done":true') { 'done' } else { 'NOT DONE' }), $polls, ([datetime]::UtcNow - $from).TotalSeconds, $(if ("$reply".Length -gt 900) { "$reply".Substring(0, 900) } else { "$reply" }))
        }
        if ($script:lastScriptReply -match '"late":true') { Say "match stages: '$stage' answered late (the round is near its end); the stages after it are not run"; return }
    }
    Say 'match stages: all run'
}
function Invoke-MatchExperiment {
""")

swap("""    Set-Silence 'match map'
    Snapshot-Recorder 'match-watch'
""", """    Set-Silence 'match map'
    if ($MatchStageList.Count) { Invoke-MatchStages; Say ("match: game " + $(if (Test-GameAlive) { 'still running at the end of the match stages' } else { 'ENDED during the match stages' })); return }
    Snapshot-Recorder 'match-watch'
""")

session_runner = text
a_lines = live_runner.split('\n')
b_lines = session_runner.split('\n')
assert a_lines[-1] == '' and b_lines[-1] == ''
diff = list(difflib.unified_diff(a_lines[:-1], b_lines[:-1], 'a/' + RUNNER, 'b/' + RUNNER, n=3, lineterm=''))
patch = ('diff --git a/%s b/%s\n' % (RUNNER, RUNNER) + '\n'.join(diff) + '\n').encode('utf-8')
assert b'\r' not in patch and all(ch < 128 for ch in patch)

# ---- 2. the plan (tools/read-matchmove1.py STAGES)
stages = reader.STAGES
assert all(',' not in s and ' ' not in s and '"' not in s for s in stages)
pattern = re.compile(r'^(script:mod/(probe|candidate)/match-[a-z0-9-]+\.js(:[A-Za-z0-9-]*(:[0-9]{1,2})?)?|script:mod/probe/screen-shot\.js:shot-[a-z0-9-]+(:[0-9]{1,2})?|'
                     r'bridge:(recoverylocal|localpresentation|restoreweapons)|until:mod/probe/match-move\.js:[a-z0-9-]+:[0-9]{1,3}|wait:[0-9]{1,2})$')
assert all(pattern.match(s) for s in stages), [s for s in stages if not pattern.match(s)]
assert re.search(r"\$matchStage -notmatch '\^\(script:mod/\(probe\|candidate\)/match-", session_runner)
pos = {s: i for i, s in enumerate(stages)}
M = 'script:mod/probe/match-move.js:'
# The order the terms set: admission, the round, pass a, the start-up (recoverylocal first, the role change NOT in it),
# pass b, the role change, pass c, the role put back, the reads after it.
order = ['script:mod/candidate/match-admission.js:admit', 'until:mod/probe/match-move.js:round4:170', M + 'read-a1', M + 'press-a:3', M + 'fire-a:2',
         'bridge:recoverylocal', 'script:mod/candidate/match-native-local.js', 'bridge:restoreweapons', M + 'read-b1', M + 'press-b:3', M + 'fire-b:2',
         M + 'side-b1', M + 'side-b2', 'script:mod/candidate/match-role.js:set', M + 'read-c1', M + 'press-c:3', M + 'fire-c:2',
         'script:mod/candidate/match-role.js:undo', M + 'read-d2']
assert [pos[s] for s in order] == sorted(pos[s] for s in order), 'stage order'
assert stages.index('wait:10') == pos[M + 'side-b1'] + 1 and pos[M + 'side-b2'] == pos[M + 'side-b1'] + 2
assert sum(1 for s in stages if 'match-role.js' in s) == 2 and sum(1 for s in stages if s.startswith('bridge:')) == 3
for p in reader.PASSES:
    for k in ('press', 'fire'):
        i = [j for j, s in enumerate(stages) if s.startswith(M + '%s-%s:' % (k, p))]
        assert len(i) == 1 and stages[i[0] + 1] == M + 'result-%s-%s' % (k, p)
    assert stages.index(M + 'read-%s2' % p) == stages.index(M + 'read-%s1' % p) + 2
assert len(reader.SHOTS) == 9 and len(set(reader.SHOTS)) == 9
stage_arg = ','.join(stages)

# ---- 3. the command
DEPENDS = ['tools\\run-hands-off-session.ps1', 'tools\\start-merged.ps1', 'tools\\run-local-script.ps1', 'tools\\launcher-build.ps1',
           'mod\\probe\\match-load.js', 'mod\\probe\\screen-shot.js', 'mod\\probe\\match-move.js', 'mod\\candidate\\match-admission.js',
           'mod\\candidate\\match-input-focus.js', 'mod\\candidate\\match-native-local.js', 'mod\\candidate\\match-input-preferences.js',
           'mod\\candidate\\match-role.js', 'tools\\read-matchmove1.py']
pairs = ["'%s|%s'" % (sha(f), f) for f in DEPENDS]
LAUNCHER_SHA = sha('tools\\start-merged.ps1')
RUNNER_SHA = sha('tools\\run-hands-off-session.ps1')
P = 'powershell -NoProfile -ExecutionPolicy Bypass -Command '
ADD = "Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value "
L = []
L += ['@echo off',
      'rem Match map, moving and firing: ONE unattended session, tag ' + TAG + ', on the staged test build v82 (the launch target stays v68).',
      'rem The runner\'s match route: the menu, mod\\probe\\match-load.js facts and travel-level-long-Greenbelt_P (the game\'s own OpenLevel with',
      'rem the Defusal mode), the wait for the new world; then, in place of the watch, the stage list of tools\\read-matchmove1.py (-MatchStages,',
      'rem which the session patch adds to the runner for this session only): the admission MinPlayers=1, the wait for round 0\'s combat,',
      'rem reads, a one-second forward press and one shot (the control), the bridge\'s recoverylocal and the range\'s start-up steps for the',
      'rem match controller, the same reads and presses, the range\'s role change, the same again, the role put back. Terms: terms.md here.',
      'rem The session ends without leaving the map: the runner closes the client (before the round ends; the probe stops the list late).',
      'rem Made by make_matchmove1_cmd.py. It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
      'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
      'rem and this command takes the patch out only when the runner has returned.',
      'setlocal DisableDelayedExpansion',
      'cd /d "%~dp0..\\..\\..\\.."',
      'set TAG=' + TAG,
      'set PATCH=tools\\pending\\match\\move1\\session.patch',
      'set SERIES=logs\\series-%TAG%.txt',
      'if exist logs\\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)',
      'rem Appended to, never overwritten: an earlier try\'s record stays above this try\'s separator line.',
      'if not exist logs mkdir logs',
      'echo ===== series started %date% %time% =====>> %SERIES%',
      'rem Windows\' own tasklist, find and fc by their full paths (other tools of the same names may be in front).',
      '"%SystemRoot%\\System32\\tasklist.exe" | "%SystemRoot%\\System32\\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)',
      'for %%F in (%PATCH% ' + ' '.join(DEPENDS) + ') do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)',
      'rem The files the session depends on must be the ones this command was made for (SHA-256 taken by make_matchmove1_cmd.py). Read only.',
      P + '"$bad=@(); foreach($p in @(' + ','.join(pairs) + ')){ $h,$f=$p.Split(\'|\'); if((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $h){ $bad+=$f } }; if($bad.Count){ '
      + ADD + "('!!!!! these files differ from the state this command was made for: ' + ($bad -join ', ') + '; nothing is started'); exit 1 }; " + ADD
      + "('the %d files the session depends on have the hashes this command was made for'); exit 0\" || (echo !!!!! files the session depends on differ; see %%SERIES%% & goto done)" % len(DEPENDS),
      'rem Build v82 must be registered (staged) by the lead after the check, and be the build made for this session. Read only.',
      P + "\"$r='runtime\\native\\build-v82.json'; $d='runtime\\native\\LocalRangeBridge-v82-candidate.dll'; $w='" + V82_SHA256.upper() + "'; "
      "if(!(Test-Path -LiteralPath $r) -or !(Test-Path -LiteralPath $d)){ " + ADD + "'!!!!! build v82 is not registered (runtime\\native\\build-v82.json or its DLL missing): see tools\\pending\\match\\move1\\build-v82.md; nothing is started'; exit 1 }; "
      "$j=Get-Content -LiteralPath $r -Raw | ConvertFrom-Json; if($j.version -ne 82 -or $j.file -ne 'LocalRangeBridge-v82-candidate.dll' -or ([string]$j.sha256).ToUpper() -ne $w -or (Get-FileHash -LiteralPath $d -Algorithm SHA256).Hash -ne $w){ "
      + ADD + "'!!!!! runtime\\native\\build-v82.json or its DLL is not the build v82 made for this session; nothing is started'; exit 1 }; " + ADD + "('build v82 is registered and its DLL is the one made for this session (' + $w.Substring(0,12) + ')'); exit 0\" || (echo !!!!! build v82 is not registered as made for this session; see %SERIES% & goto done)",
      'rem git, for the patch only: from PATH, else the usual install.',
      'set "GIT=git"',
      'where git > nul 2> nul || set "GIT=%ProgramFiles%\\Git\\cmd\\git.exe"',
      '"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)',
      'rem The patch must not be in already, and must fit the runner as it is now. Both checks change nothing. core.autocrlf=false on every apply.',
      '"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)',
      '"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\\run-hands-off-session.ps1 as it is now; nothing is started >> %SERIES% & goto done)',
      'rem The runner\'s output of an earlier try is kept under another name, not overwritten; a copy of the bridge log of an earlier try goes.',
      'if exist logs\\range-bridge-%TAG%.txt del logs\\range-bridge-%TAG%.txt',
      'call :keep',
      'rem A fresh copy of the owner\'s saved settings (key bindings among them), kept in runtime\\player-settings.',
      'call :backup',
      'if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)',
      'rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.',
      'call :settings logs\\%TAG%-settings-before.txt',
      'call :candidates logs\\%TAG%-candidate-before.txt',
      'call :shots before',
      'rem The runner\'s and the launcher\'s hashes before the patch, and where the bridge\'s log ends now (every session appends to it).',
      'call :hash logs\\%TAG%-runner-before.txt',
      'if errorlevel 1 (echo %time% the hashes of the runner and the launcher could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)',
      P + "\"$p='logs\\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}\" > logs\\%TAG%-bridge-offset.txt",
      '"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)',
      'echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%',
      'echo %time% starting %TAG% >> %SERIES%',
      'powershell -NoProfile -ExecutionPolicy Bypass -File tools\\run-hands-off-session.ps1 -Tag %TAG% -BuildVersion 82 -MatchExperiment -MatchTravel travel-level-long-Greenbelt_P -MatchStages '
      + stage_arg + ' > logs\\runner-%TAG%.out 2> logs\\runner-%TAG%.err',
      'echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%',
      '',
      ':restore',
      'rem The patch comes out on every path after it may have gone in. The runner and the launcher count as restored only when their',
      'rem hashes (64 hex characters each, checked) equal the ones taken before the patch.',
      'call :hash logs\\%TAG%-runner-now.txt',
      'if errorlevel 1 goto nohashnow',
      '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt > nul && (echo %time% runner and launcher: tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 are byte for byte as before the session, the patch is not in >> %SERIES% & goto restored)',
      'goto takeout',
      ':nohashnow',
      'echo %time% the hashes could not be taken after the session; git is asked whether the patch is in >> %SERIES%',
      '"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && goto takeout',
      'echo %time% !!!!! the hashes could not be taken and git does not find the patch in the runner: the runner and the launcher are NOT proven unchanged >> %SERIES%',
      'echo !!!!! THE RUNNER AND THE LAUNCHER ARE NOT PROVEN UNCHANGED; see %SERIES%',
      'goto restored',
      ':takeout',
      '"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R --check refused. The runner is NOT as before; restore it by hand before any other session >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)',
      '"%GIT%" -c core.autocrlf=false apply -R %PATCH% 2>> %SERIES% || (echo %time% !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT: git apply -R failed. The runner is NOT as before >> %SERIES% & echo !!!!! THE SESSION PATCH COULD NOT BE TAKEN OUT; see %SERIES% & goto restored)',
      'call :hash logs\\%TAG%-runner-now.txt',
      'if errorlevel 1 (echo %time% !!!!! the patch was reversed but the hashes could not be taken: the runner and the launcher are NOT proven unchanged >> %SERIES% & echo !!!!! THE RUNNER AND THE LAUNCHER ARE NOT PROVEN UNCHANGED; see %SERIES% & goto restored)',
      '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt > nul && (echo %time% session patch taken out; tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 are byte for byte as before the session >> %SERIES%) || (echo %time% !!!!! the session patch was reversed but the runner or the launcher DIFFERS from before the session: compare logs\\%TAG%-runner-before.txt and -now.txt >> %SERIES% & echo !!!!! THE RUNNER OR THE LAUNCHER DIFFERS FROM BEFORE THE SESSION; see %SERIES%)',
      ':restored',
      'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start >> %SERIES% & goto done)',
      'powershell -NoProfile -Command "Start-Sleep -Seconds 8"',
      'rem The same list after the run (the runner has put back whatever the game rewrote), and the comparison.',
      'call :settings logs\\%TAG%-settings-after.txt',
      '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt > nul',
      'if errorlevel 1 (echo %time% !!!!! SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN: compare logs\\%TAG%-settings-before.txt and -after.txt >> %SERIES%) else (echo %time% saved settings files are byte for byte as before the run >> %SERIES%)',
      'call :shots after',
      'rem Nothing under mod\\candidate made, changed or removed by the session.',
      'call :candidates logs\\%TAG%-candidate-after.txt',
      '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt > nul && (echo %time% mod\\candidate holds the same files as before the session ^(names, sizes and SHA-256^) >> %SERIES%) || (echo %time% !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)',
      'rem The bridge\'s log from the mark taken before the start to its end.',
      P + "\"$p='logs\\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ " + ADD + "'bridge log: not there'; exit 1 }; "
      "$s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); "
      "$b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\\range-bridge-%TAG%.txt'),$b); "
      + ADD + "('bridge log: {0} bytes written during this run copied to logs\\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))\"",
      'rem The readings (file-only).',
      'if not exist "%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe" (echo %time% the reader was not run: Python was not found at %%LOCALAPPDATA%%\\Programs\\Python\\Python312\\python.exe >> %SERIES% & goto done)',
      'set PYTHONIOENCODING=utf-8',
      '"%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe" -B tools\\read-matchmove1.py %TAG% > logs\\%TAG%-readings.txt 2>&1',
      'echo %time% reader exit %errorlevel% (readings in logs\\%TAG%-readings.txt; 0 only when the session is complete by the terms and no line is marked) >> %SERIES%',
      ':done',
      'echo %time% series finished >> %SERIES%',
      'endlocal',
      'exit /b 0',
      '',
      ':keep',
      'rem Renames logs\\runner-<tag>.out and .err of an earlier try to runner-<tag>-earlier-<n>.out/.err (n = first free number).',
      'if not exist logs\\runner-%TAG%.out if not exist logs\\runner-%TAG%.err exit /b 0',
      'set N=0',
      ':keepnext',
      'set /a N+=1',
      'if exist logs\\runner-%TAG%-earlier-%N%.out goto keepnext',
      'if exist logs\\runner-%TAG%-earlier-%N%.err goto keepnext',
      'if exist logs\\runner-%TAG%.out ren logs\\runner-%TAG%.out runner-%TAG%-earlier-%N%.out',
      'if exist logs\\runner-%TAG%.err ren logs\\runner-%TAG%.err runner-%TAG%-earlier-%N%.err',
      'echo %time% an earlier try\'s runner output was kept as logs\\runner-%TAG%-earlier-%N%.out/.err>> %SERIES%',
      'exit /b 0',
      '',
      ':settings',
      P + "\"$f=@(); foreach($d in 'Spectre\\Saved\\Config\\WindowsClient','Spectre\\Saved\\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.Name }\" > %1",
      'exit /b 0',
      '',
      ':backup',
      'rem Copies every file of the two settings folders to runtime\\player-settings\\<date-time>-before-' + TAG + ' and compares each copy with its',
      'rem original by SHA-256. Exit 0 only if at least one file was copied and all match. Nothing is overwritten (a new folder each time).',
      P + "\"$t=Join-Path 'runtime\\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); if(Test-Path -LiteralPath $t){ exit 4 }; $n=0; foreach($d in 'Config\\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\\Saved' $d); "
      "if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; if(!(Test-Path -LiteralPath $o)){ New-Item -ItemType Directory -Path $o | Out-Null }; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; "
      "if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; " + ADD + "('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0\"",
      'exit /b %errorlevel%',
      '',
      ':candidates',
      'rem Every file under mod\\candidate: SHA-256, size and path below mod\\candidate, sorted, into %1. Read only.',
      P + "\"$b=(Resolve-Path -LiteralPath 'mod\\candidate').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }\" > %1",
      'exit /b 0',
      '',
      ':shots',
      'rem How many files the engine\'s own pictures folder holds (the runner moves this run\'s pictures out of it). Read only.',
      P + "\"$p=Join-Path $env:LOCALAPPDATA 'Spectre\\Saved\\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; " + ADD + "('pictures folder %1 the run: {0} files' -f $n)\"",
      'exit /b 0',
      '',
      ':hash',
      'rem The SHA-256 of the runner and the launcher into %1, one line each. Exit 0 only if the file then holds two lines of 64 hex',
      'rem characters each followed by the file\'s name; otherwise there is no proof.',
      'if exist %1 del %1',
      P + "\"$o=@(); foreach($f in 'tools\\run-hands-off-session.ps1','tools\\start-merged.ps1'){ $h=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash; if($h -cnotmatch '^[0-9A-F]{64}$'){ exit 1 }; $o+=($h+'  '+$f) }; "
      "[IO.File]::WriteAllText((Join-Path (Get-Location) '%1'), (($o -join [Environment]::NewLine) + [Environment]::NewLine), [Text.Encoding]::ASCII); $r=@(Get-Content -LiteralPath '%1'); if($r.Count -ne 2){ exit 1 }; foreach($l in $r){ if($l -cnotmatch '^[0-9A-F]{64}  [a-z]+.'){ exit 1 } }; exit 0\"",
      'exit /b %errorlevel%',
      '']
cmd_text = '\n'.join(L)
for forbidden in ('-Force', '-Visible', '-Overwrite', 'DirectRange', '-ThreeBodies'):
    assert forbidden not in cmd_text, forbidden
assert cmd_text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and cmd_text.count('find.exe" /i "Spectre"') == 1
assert all(ord(ch) < 128 for ch in cmd_text) and '\t' not in cmd_text
# Inside a powershell -Command "..." line a double quote would end cmd's quoting: none inside, two per such line.
assert all(l.count('"') == 2 for l in cmd_text.split('\n') if l.startswith(P)), [l[:60] for l in cmd_text.split('\n') if l.startswith(P) and l.count('"') != 2]
LIMIT = 8000
longest = max(len(l) for l in cmd_text.split('\n'))
if longest > LIMIT:
    sys.exit('STOPPED, nothing written: a line of the command is %d characters, over %d' % (longest, LIMIT))
command = cmd_text.replace('\n', '\r\n').encode('ascii')
waits = sum(int(s.split(':')[-1]) for s in stages if s.startswith('wait:')) + sum(int(s.split(':')[3]) for s in stages if s.startswith('script:') and len(s.split(':')) == 4)
summary = ('session.patch %d bytes; run-matchmove1.cmd %d bytes, %d lines, longest %d characters; %d match stages (%d pictures, 3 bridge words); '
           'the runner\'s own waits %d s plus the wait for round state 4 (at most 170 s); %d files held by hash; runner %s, launcher %s'
           % (len(patch), len(command), cmd_text.count('\n'), longest, len(stages), len(reader.SHOTS), waits, len(DEPENDS), RUNNER_SHA[:12].lower(), LAUNCHER_SHA[:12].lower()))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-matchmove1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-matchmove1.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-matchmove1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
