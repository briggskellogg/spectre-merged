"""Make tools/pending/match/play2b/session.patch and run-matchplay2b.cmd, or check them.

The second issue of the session matchplay2 (whose probe the bridge refused for its size). A copy of
tools/pending/match/play2/make_matchplay2_cmd.py with the names changed (the tag matchplay2b, the folder play2b, the
probe mod/probe/match-play-2b.js, the reader tools/read-matchplay2b.py), the -MatchProbe filter of the patch also
taking mod/probe/match-play-2b.js, one rem line, and the size rule (section 4): every script the session sends must be
at most 64,000 bytes (the bridge takes 65,534; the runner puts a line of its own in front of a stage script).

The session (terms.md here) runs build v82 (staged, runtime/native/build-v82.json) on Greenbelt_P with the Defusal mode,
the game's own three-body travel options and the many-round options, through the runner's -MatchExperiment route: the
menu, then the probe mod/probe/match-play-2b.js (-MatchProbe) with 'facts' and the travel word travel-rounds99-Greenbelt_P,
the wait for the new world; then, in place of the watch, the stage list tools/read-matchplay2b.py PLAN (-MatchStages).

session.patch: the runner as committed (git HEAD; it must equal the live file, SHA-256 below) with the edits below, as a
unified diff (difflib, three lines of context). Every edit must match exactly once. It is the session matchplay1's patch
(tools/pending/match/play1/make_matchplay1_cmd.py) with: -MatchProbe also mod/probe/match-play-2b.js; the travel word form
travel-rounds99-<Map>_P (only with -MatchProbe mod/probe/match-play-2b.js); the stage kinds
script:mod/probe/screen-shot.js:follow-on and follow-off; until:mod/probe/match-play-2b.js in place of match-play.js; the
bridge words without meshes.
The command: written here line by line, with the guards and closing checks of run-matchplay1.cmd. No -Force (but the one
listing of the database folder), no -Visible, no -Overwrite. The longest line under 8,000 characters.

usage: python make_matchplay2b_cmd.py <project folder> [--check] [--sizes-root <folder>]
  --check  writes nothing: makes the two files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same and the size rule holds.
  --sizes-root <folder>  the size rule reads the scripts' sizes under this folder instead of the project (for the
           offline test only: a copy with one script padded)."""
import difflib
import hashlib
import importlib.util
import os
import re
import subprocess
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
here = os.path.join(root, 'tools', 'pending', 'match', 'play2b')
V82_SHA256 = '3ad304866183af9383602bb3e4643e72999d39389770c6d89297ece1becb3a00'
RUNNER_SHA256 = 'a1a74a3230bdf3d14932fe3ac346aeb777aee70b07c34cf0fab6813e2a1fcef8'   # git blob 6bff106
LAUNCHER_BLOB = 'e3e344d3b29282ab9a5f26bb07178b57ba9cfe30'                           # the owner's uncommitted launcher
spec = importlib.util.spec_from_file_location('matchplay2b_reader', os.path.join(root, 'tools', 'read-matchplay2b.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)


def sha(rel):
    with open(os.path.join(root, rel.replace('\\', os.sep)), 'rb') as handle:
        return hashlib.sha256(handle.read()).hexdigest().upper()


def git(*args):
    return subprocess.run(['git', '-c', 'core.autocrlf=false'] + list(args), cwd=root, capture_output=True, check=True).stdout


# ---- 1. the session patch, from the committed runner
RUNNER = 'tools/run-hands-off-session.ps1'
committed = git('show', 'HEAD:' + RUNNER)
if hashlib.sha256(committed).hexdigest() != RUNNER_SHA256:
    sys.exit('STOPPED, nothing written: the committed runner is not the one this session was made for')
if sha('tools\\run-hands-off-session.ps1').lower() != RUNNER_SHA256:
    sys.exit('STOPPED, nothing written: the live runner differs from the committed one (a session patch may be in)')
if git('hash-object', 'tools/start-merged.ps1').decode().strip() != LAUNCHER_BLOB:
    sys.exit('STOPPED, nothing written: the live launcher is not blob e3e344d (a session patch may be in)')
live_runner = committed.decode('utf-8')
assert '\r' not in live_runner
text = live_runner


def swap(old, new):
    global text
    assert text.count(old) == 1, (text.count(old), old[:80])
    text = text.replace(old, new)


swap("""      [switch]$MatchExperiment, [string]$MatchTravel = 'travel', [int]$MatchLoadSeconds = 180, [int]$MatchWatchSeconds = 150, [string]$MatchPictures = 'series-6-25000-match')""",
     """      [switch]$MatchExperiment, [string]$MatchTravel = 'travel', [int]$MatchLoadSeconds = 180, [int]$MatchWatchSeconds = 150, [string]$MatchPictures = 'series-6-25000-match',
      [string]$MatchStages = '', [string]$MatchProbe = 'mod/probe/match-load.js')""")

swap("""if ($MatchExperiment -and $MatchTravel -notmatch '^travel(-guess|-[A-Za-z]+_P|-(level|console)-(long|short)-[A-Za-z]+_P)?$')""",
     """if ($MatchExperiment -and $MatchTravel -notmatch '^travel(-guess|-[A-Za-z]+_P|-(level|console)-(long|short)-[A-Za-z]+_P|-rounds99-[A-Za-z]+_P)?$')""")

swap("""if ($MatchExperiment) { $Stages = @(); $LoadStages = '' }
""", """if ($MatchExperiment) { $Stages = @(); $LoadStages = '' }
# Session matchplay2b (tools/pending/match/play2b/session.patch, for that session only).
# -MatchProbe: the probe the match route sends its words to ('facts', the travel word, the 'state' polls); the default is
# mod/probe/match-load.js as before; mod/probe/match-play-2b.js knows the travel word travel-rounds99-<Map>_P (the game's
# own OpenLevel with the Defusal mode and ?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3?MaxRoundsPerRole=99
# ?MaxRoundsPerMatch=99).
# -MatchStages: a comma list run on the match map once it answers ready, in place of the watch. Kinds: script:<file under
# mod/probe or mod/candidate whose name begins with match->[:<word>[:<seconds>]] and
# script:mod/probe/screen-shot.js:shot-<label>[:<seconds>] and script:mod/probe/screen-shot.js:follow-on|follow-off (the
# 'script:' stage as it is); bridge:<recoverylocal|localpresentation|restoreweapons> (the bridge's mailbox, its log lines
# kept); until:mod/probe/match-play-2b.js:<word>:<seconds> (sent every second until its reply says "done":true); wait:<seconds>;
# mark:<name> (does nothing). A reply that says "late":true ends the list (the probe saw the round near its end or over);
# a reply that says "skip-to":"<name>" skips the stages after it up to the stage mark:<name>.
if ($MatchProbe -notmatch '^mod/probe/match-(load|play|play-2|play-2b)\\.js$') { throw "-MatchProbe '$MatchProbe' refused." }
if ($MatchTravel -like 'travel-rounds99-*' -and $MatchProbe -ne 'mod/probe/match-play-2b.js') { throw '-MatchTravel travel-rounds99-* needs -MatchProbe mod/probe/match-play-2b.js.' }
$MatchStageList = @($MatchStages -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
if ($MatchStageList.Count -and !$MatchExperiment) { throw '-MatchStages is used only with -MatchExperiment.' }
foreach ($matchStage in $MatchStageList) {
    if ($matchStage -notmatch '^(script:mod/(probe|candidate)/match-[a-z0-9-]+\\.js(:[A-Za-z0-9-]*(:[0-9]{1,2})?)?|script:mod/probe/screen-shot\\.js:shot-[a-z0-9-]+(:[0-9]{1,2})?|script:mod/probe/screen-shot\\.js:follow-(on|off)|bridge:(recoverylocal|localpresentation|restoreweapons)|until:mod/probe/match-play-2b\\.js:[a-z0-9-]+:[0-9]{1,3}|wait:[0-9]{1,2}|mark:[a-z0-9-]+)$') { throw "-MatchStages: '$matchStage' refused." }
}
""")

swap("""    $reply = Invoke-GameScript $text 30
    if ($reply) { Save $name $reply; Say "script $relative""",
     """    $reply = Invoke-GameScript $text 30
    $script:lastScriptReply = "$reply"
    if ($reply) { Save $name $reply; Say "script $relative""")

swap("""+ (Get-Content -LiteralPath (Join-Path $root 'mod/probe/match-load.js') -Raw)
    $reply = $null""", """+ (Get-Content -LiteralPath (Join-Path $root $MatchProbe) -Raw)
    $reply = $null""")

swap("""        if ($reply) { Save ('script-{0}-match-load-{1}' -f $script:scriptStages, $Word) $reply;""",
     """        if ($reply) { Save ('script-{0}-{1}-{2}' -f $script:scriptStages, [IO.Path]::GetFileNameWithoutExtension($MatchProbe), $Word) $reply;""")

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
    $skipTo = ''
    foreach ($stage in $MatchStageList) {
        if ($skipTo) {
            if ($stage -eq "mark:$skipTo") { Say "match stages: mark $skipTo reached; the stages after it run"; $skipTo = '' }
            else { Say "match stages: skipped '$stage' (skip to mark $skipTo)" }
            continue
        }
        if ($stage -like 'mark:*') { Say "match stages: mark $($stage.Substring(5))"; continue }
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
                Start-Sleep -Seconds 1
            } while (([datetime]::UtcNow - $from).TotalSeconds -lt $limit)
            $script:scriptStages = [int]$script:scriptStages + 1
            $script:lastScriptReply = "$reply"
            $name = 'script-{0}-{1}-{2}' -f $script:scriptStages, [IO.Path]::GetFileNameWithoutExtension($parts[1]), $word
            if ($reply) { Save $name $reply }
            Say ("until '{0}': {1} after {2} polls in {3:0} s: {4}" -f $word, $(if ("$reply" -match '"done":true') { 'done' } else { 'NOT DONE' }), $polls, ([datetime]::UtcNow - $from).TotalSeconds, $(if ("$reply".Length -gt 900) { "$reply".Substring(0, 900) } else { "$reply" }))
        }
        if ($script:lastScriptReply -match '"late":true') { Say "match stages: '$stage' answered late (the round is near its end or over); the stages after it are not run"; return }
        if ($script:lastScriptReply -match '"skip-to":"([a-z0-9-]+)"') { $skipTo = $Matches[1]; Say "match stages: '$stage' asks to skip to the mark $skipTo" }
    }
    if ($skipTo) { Say "match stages: the mark $skipTo never came: every stage after the ask was skipped"; return }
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

# ---- 2. the plan (tools/read-matchplay2b.py PLAN), checked against the patch's filter and the probe's skip marks
pattern = re.compile(r'^(script:mod/(probe|candidate)/match-[a-z0-9-]+\.js(:[A-Za-z0-9-]*(:[0-9]{1,2})?)?|script:mod/probe/screen-shot\.js:shot-[a-z0-9-]+(:[0-9]{1,2})?|'
                     r'script:mod/probe/screen-shot\.js:follow-(on|off)|bridge:(recoverylocal|localpresentation|restoreweapons)|'
                     r'until:mod/probe/match-play-2b\.js:[a-z0-9-]+:[0-9]{1,3}|wait:[0-9]{1,2}|mark:[a-z0-9-]+)$')
assert "until:mod/probe/match-play-2b\\.js:[a-z0-9-]+:[0-9]{1,3}|wait:[0-9]{1,2}|mark:[a-z0-9-]+)$" in session_runner
probe_text = open(os.path.join(root, 'mod', 'probe', 'match-play-2b.js'), encoding='utf-8').read()
skip_names = set(re.findall(r"'skip-to'\]='([a-z0-9-]+)'", probe_text))
assert skip_names == {'cure-end', 'bomb-end', 'plant-end', 'restop-end', 'r-end'}, skip_names
assert set(reader.SKIPS.values()) == skip_names
P = reader.P
stages = [s for _, s in reader.PLAN]
assert all(',' not in s and ' ' not in s and '"' not in s for s in stages)
assert all(pattern.match(s) for s in stages), [s for s in stages if not pattern.match(s)]
marks = [s[5:] for s in stages if s.startswith('mark:')]
assert len(marks) == len(set(marks)) and set(marks) == skip_names, marks
pos = {}
for i, s in enumerate(stages):
    pos.setdefault(s, i)
# every skip a stage can ask for lands on a mark AFTER it
for i, s in enumerate(stages):
    w = s.split(':')[2] if s.startswith((P, reader.U)) else ''
    asks = reader.SKIPS.get(w)
    if asks:
        assert pos['mark:' + asks] > i, (s, asks)
# the start-up in e-check's order, without a role step, twice (S, then R); no range-only step, no buy menu, no puck
startup = [pos[s] for s in reader.STARTUP]
assert startup == list(range(startup[0], startup[0] + 6))
again = [stages.index(s, startup[-1] + 1) if s.startswith('bridge:') else stages.index(s) for s in reader.STARTUP_R1]
assert again == list(range(again[0], again[0] + 6)) and again[0] > pos[P + 'gate-rounds']
assert not any('match-role' in s or 'configure-local-range' in s or 'buy' in s or 'puck' in s or 'sponsor' in s or 'store' in s.replace('restoreweapons', '') or 'meshes' in s for s in stages)
assert not any('match-sides' in s or 'mate-move' in s for s in stages)
assert stages[0] == P + 'wait-read' and stages[-1] == P + 'end'
# the new forms are tried alone before anything that depends on them
assert pos[P + 'forms-wait'] < pos[P + 'goal-99'] < pos['script:mod/candidate/match-admission-2.js:admit-bots1'] < pos[P + 'rounds-check']
assert pos[P + 'forms-pawn'] < pos[P + 'view-v0'] and pos[reader.STARTUP[-1]] < pos[P + 'forms-pawn']
first_round = [i for i, s in enumerate(stages) if s.startswith(reader.U + 'round3:')]
assert len(first_round) == 1 and pos[reader.STARTUP[0]] > first_round[0] and pos[P + 'rounds-check'] > first_round[0]
assert pos[reader.U + 'round4:60'] > pos['script:mod/candidate/match-bots.js:stop-b3']
assert [s for s in stages if 'match-admission-2.js' in s] == ['script:mod/candidate/match-admission-2.js:admit-bots1']
order = [P + 'view-v0', reader.FOLLOW + 'on', P + 'cure-250:1', P + 'cure-1000:1', P + 'cure-1000-equip:1', 'mark:cure-end', reader.FOLLOW + 'off',
         P + 'shoot-3:2', P + 'gate-bomb', P + 'bomb-walk:3', P + 'site-walk:3', P + 'equip-bomb:2', P + 'plant:2', P + 'plant-fire:2', 'mark:plant-end',
         'mark:bomb-end', P + 'bots-watch', P + 'swaps:1', 'mark:restop-end', P + 'gate-rounds', reader.U + 'round5:70', reader.U + 'round1:40',
         P + 'facts-r1', 'mark:r-end', P + 'end']
assert [pos[s] for s in order] == sorted(pos[s] for s in order), 'matchplay2b order'
# the watch runs beside the swaps: its result is collected after the swaps' result
assert pos[P + 'bots-watch'] < pos[P + 'swaps:1'] < pos[reader.U + 'result-swaps:10'] < pos[reader.U + 'result-bots-watch:14']
plans = {'matchplay2b': stages}

# ---- 3. the commands
DEPENDS = ['tools\\run-hands-off-session.ps1', 'tools\\start-merged.ps1', 'tools\\run-local-script.ps1', 'tools\\launcher-build.ps1',
           'mod\\probe\\match-play-2b.js', 'mod\\probe\\screen-shot.js', 'mod\\candidate\\match-admission-2.js', 'mod\\candidate\\match-bots.js',
           'mod\\candidate\\match-input-focus.js', 'mod\\candidate\\match-native-local.js',
           'mod\\candidate\\match-input-preferences.js', 'tools\\read-matchplay2b.py']
pairs = ["'%s|%s'" % (sha(f), f) for f in DEPENDS]
LAUNCHER_SHA = sha('tools\\start-merged.ps1')
P_ = 'powershell -NoProfile -ExecutionPolicy Bypass -Command '
ADD = "Add-Content -LiteralPath '%SERIES%' -Encoding ascii -Value "
def command(tag, stages):
    stage_arg = ','.join(stages)
    L = ['@echo off',
         'rem A match map with three bodies, the attack side again: ONE unattended session, tag ' + tag + ', on the staged test build v82 (the launch target stays v68).',
         'rem The runner\'s match route with the probe mod\\probe\\match-play-2b.js (-MatchProbe): the menu, its facts and its travel word',
         'rem travel-rounds99-Greenbelt_P (the game\'s own OpenLevel with the Defusal mode and ?MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3',
         'rem ?MaxRoundsPerRole=99?MaxRoundsPerMatch=99), the wait for the new world; then, in place of the watch, the stage list of',
         'rem tools\\read-matchplay2b.py PLAN (-MatchStages, which the session patch adds to the runner for this session only): the new call forms',
         'rem tried alone, the score-goal stand-in, the bots asked 1 and stopped, the view read from the pawn, the cure by a standing Role 2,',
         'rem three shots, walking to the bomb and into site A, the plant, two swaps, the bots watched, and only when the many-round options',
         'rem read back as honoured the round after (round 1\'s preparation). TEST AIDS (in no start): the body moved, the view written.',
         'rem Terms: terms.md here. The session never opens the buy menu or the sponsor menu and never throws the puck.',
         'rem The second issue of matchplay2 (the bridge refused that probe for its size): the same stages, waits, pictures and guards;',
         'rem the probe is the same code without its comment lines.',
         'rem The session ends without leaving the map: the runner closes the client (the probe stops the list late by the terms\' late rule).',
         'rem Made by make_matchplay2b_cmd.py. It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
         'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
         'rem and this command takes the patch out only when the runner has returned.',
         'setlocal DisableDelayedExpansion',
         'cd /d "%~dp0..\\..\\..\\.."',
         'set TAG=' + tag,
         'set PATCH=tools\\pending\\match\\play2b\\session.patch',
         'set SERIES=logs\\series-%TAG%.txt',
         'if exist logs\\hands-off-%TAG%.txt (echo %date% %time% a second start was refused: logs\\hands-off-%TAG%.txt exists already; nothing is changed and nothing is started>> %SERIES% & echo A run tagged %TAG% exists already: logs\\hands-off-%TAG%.txt. Nothing is started. & exit /b 1)',
         'rem Appended to, never overwritten: an earlier try\'s record stays above this try\'s separator line.',
         'if not exist logs mkdir logs',
         'echo ===== series started %date% %time% =====>> %SERIES%',
         'rem Windows\' own tasklist, find and fc by their full paths (other tools of the same names may be in front).',
         '"%SystemRoot%\\System32\\tasklist.exe" | "%SystemRoot%\\System32\\find.exe" /i "Spectre" > nul && (echo %time% a game process is running before %TAG%; the series stops >> %SERIES% & goto done)',
         'for %%F in (%PATCH% ' + ' '.join(DEPENDS) + ') do if not exist %%F (echo %time% %%F is missing; the series stops >> %SERIES% & goto done)',
         'rem The files the session depends on must be the ones this command was made for (SHA-256 taken by make_matchplay2b_cmd.py). Read only.',
         P_ + '"$bad=@(); foreach($p in @(' + ','.join(pairs) + ')){ $h,$f=$p.Split(\'|\'); if((Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $h){ $bad+=$f } }; if($bad.Count){ '
         + ADD + "('!!!!! these files differ from the state this command was made for: ' + ($bad -join ', ') + '; nothing is started'); exit 1 }; " + ADD
         + "('the %d files the session depends on have the hashes this command was made for'); exit 0\" || (echo !!!!! files the session depends on differ; see %%SERIES%% & goto done)" % len(DEPENDS),
         'rem Build v82 must be registered (staged) and be the build made for the match sessions. Read only.',
         P_ + "\"$r='runtime\\native\\build-v82.json'; $d='runtime\\native\\LocalRangeBridge-v82-candidate.dll'; $w='" + V82_SHA256.upper() + "'; "
         "if(!(Test-Path -LiteralPath $r) -or !(Test-Path -LiteralPath $d)){ " + ADD + "'!!!!! build v82 is not registered (runtime\\native\\build-v82.json or its DLL missing); nothing is started'; exit 1 }; "
         "$j=Get-Content -LiteralPath $r -Raw | ConvertFrom-Json; if($j.version -ne 82 -or $j.file -ne 'LocalRangeBridge-v82-candidate.dll' -or ([string]$j.sha256).ToUpper() -ne $w -or (Get-FileHash -LiteralPath $d -Algorithm SHA256).Hash -ne $w){ "
         + ADD + "'!!!!! runtime\\native\\build-v82.json or its DLL is not the build v82 made for the match sessions; nothing is started'; exit 1 }; " + ADD + "('build v82 is registered and its DLL is the one made for the match sessions (' + $w.Substring(0,12) + ')'); exit 0\" || (echo !!!!! build v82 is not registered as made for the match sessions; see %SERIES% & goto done)",
         'rem git, for the patch only: from PATH, else the usual install.',
         'set "GIT=git"',
         'where git > nul 2> nul || set "GIT=%ProgramFiles%\\Git\\cmd\\git.exe"',
         '"%GIT%" --version > nul 2> nul || (echo %time% git was not found; the session patch cannot be applied; the series stops >> %SERIES% & goto done)',
         'rem The patch must not be in already, and must fit the runner as it is now. Both checks change nothing. core.autocrlf=false on every apply.',
         '"%GIT%" -c core.autocrlf=false apply -R --check %PATCH% > nul 2> nul && (echo %time% !!!!! THE SESSION PATCH IS ALREADY IN the runner, left by an earlier try. Take it out by hand: git -c core.autocrlf=false apply -R %PATCH%. Nothing is started >> %SERIES% & echo !!!!! The session patch is already in; see %SERIES% & goto done)',
         '"%GIT%" -c core.autocrlf=false apply --check %PATCH% 2>> %SERIES% || (echo %time% the session patch does not fit tools\\run-hands-off-session.ps1 as it is now; nothing is started >> %SERIES% & goto done)',
         'rem The runner\'s output of an earlier try is kept under another name, not overwritten; files of an earlier try that this command writes go.',
         'for %%F in (logs\\range-bridge-%TAG%.txt logs\\%TAG%-database-before.txt logs\\%TAG%-database-after.txt) do if exist %%F del %%F',
         'call :keep',
         'rem A fresh copy of the owner\'s saved settings (key bindings among them), kept in runtime\\player-settings.',
         'call :backup',
         'if errorlevel 1 (echo %time% the fresh copy of the saved settings could not be made or does not match; the series stops >> %SERIES% & goto done)',
         'rem The same files: names, sizes and hashes before the run. This list is also the time mark of the start.',
         'call :settings logs\\%TAG%-settings-before.txt',
         'call :candidates logs\\%TAG%-candidate-before.txt',
         'call :shots before',
         'rem The local database folder: file times only (nothing is opened).',
         'call :database before',
         'rem The runner\'s and the launcher\'s hashes before the patch, and where the bridge\'s log ends now (every session appends to it).',
         'call :hash logs\\%TAG%-runner-before.txt',
         'if errorlevel 1 (echo %time% the hashes of the runner and the launcher could not be taken before the patch; nothing is changed and nothing is started >> %SERIES% & goto done)',
         P_ + "\"$p='logs\\range-bridge.log'; if(Test-Path -LiteralPath $p){(Get-Item -LiteralPath $p).Length}else{0}\" > logs\\%TAG%-bridge-offset.txt",
         '"%GIT%" -c core.autocrlf=false apply %PATCH% 2>> %SERIES% || (echo %time% the session patch could not be applied; nothing is started >> %SERIES% & goto restore)',
         'echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%',
         'echo %time% starting %TAG% >> %SERIES%',
         'powershell -NoProfile -ExecutionPolicy Bypass -File tools\\run-hands-off-session.ps1 -Tag %TAG% -BuildVersion 82 -MatchExperiment -MatchProbe mod/probe/match-play-2b.js -MatchTravel travel-rounds99-Greenbelt_P -MatchStages '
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
         'call :database after',
         'rem Nothing under mod\\candidate made, changed or removed by the session.',
         'call :candidates logs\\%TAG%-candidate-after.txt',
         '"%SystemRoot%\\System32\\fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt > nul && (echo %time% mod\\candidate holds the same files as before the session ^(names, sizes and SHA-256^) >> %SERIES%) || (echo %time% !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION: compare logs\\%TAG%-candidate-before.txt and -after.txt >> %SERIES% & echo !!!!! MOD\\CANDIDATE DIFFERS FROM BEFORE THE SESSION; see %SERIES%)',
         'rem The bridge\'s log from the mark taken before the start to its end.',
         P_ + "\"$p='logs\\range-bridge.log'; $o=[int64](Get-Content -LiteralPath 'logs\\%TAG%-bridge-offset.txt' | Select-Object -First 1); if(!(Test-Path -LiteralPath $p)){ " + ADD + "'bridge log: not there'; exit 1 }; "
         "$s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]'ReadWrite, Delete'); try{ $whole=$s.Length -lt $o; if($whole){$o=0}; $null=$s.Seek($o,[IO.SeekOrigin]::Begin); "
         "$b=New-Object byte[] ($s.Length-$o); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() }; [IO.File]::WriteAllBytes((Join-Path (Get-Location) 'logs\\range-bridge-%TAG%.txt'),$b); "
         + ADD + "('bridge log: {0} bytes written during this run copied to logs\\range-bridge-%TAG%.txt{1}' -f $b.Length,$(if($whole){' (THE LOG WAS SHORTER THAN AT THE START: the whole file was copied)'}else{''}))\"",
         'rem The readings (file-only).',
         'if not exist "%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe" (echo %time% the reader was not run: Python was not found at %%LOCALAPPDATA%%\\Programs\\Python\\Python312\\python.exe >> %SERIES% & goto done)',
         'set PYTHONIOENCODING=utf-8',
         '"%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe" -B tools\\read-matchplay2b.py %TAG% > logs\\%TAG%-readings.txt 2>&1',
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
         P_ + "\"$f=@(); foreach($d in 'Spectre\\Saved\\Config\\WindowsClient','Spectre\\Saved\\SaveGames'){ $p=Join-Path $env:LOCALAPPDATA $d; if(Test-Path -LiteralPath $p){ $f+=Get-ChildItem -LiteralPath $p -File } }; $f | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.Name }\" > %1",
         'exit /b 0',
         '',
         ':backup',
         'rem Copies every file of the two settings folders to runtime\\player-settings\\<date-time>-before-' + tag + ' and compares each copy with its',
         'rem original by SHA-256. Exit 0 only if at least one file was copied and all match. Nothing is overwritten (a new folder each time).',
         P_ + "\"$t=Join-Path 'runtime\\player-settings' ((Get-Date -Format 'yyyy-MM-dd-HHmmss')+'-before-%TAG%'); if(Test-Path -LiteralPath $t){ exit 4 }; $n=0; foreach($d in 'Config\\WindowsClient','SaveGames'){ $p=Join-Path $env:LOCALAPPDATA (Join-Path 'Spectre\\Saved' $d); "
         "if(Test-Path -LiteralPath $p){ $o=Join-Path $t $d; if(!(Test-Path -LiteralPath $o)){ New-Item -ItemType Directory -Path $o | Out-Null }; foreach($f in Get-ChildItem -LiteralPath $p -File){ $c=Join-Path $o $f.Name; Copy-Item -LiteralPath $f.FullName -Destination $c; "
         "if((Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash){ exit 3 }; $n++ } } }; if($n -lt 1){ exit 2 }; " + ADD + "('fresh copy of the saved settings: {0} files copied to {1}' -f $n,$t); exit 0\"",
         'exit /b %errorlevel%',
         '',
         ':candidates',
         'rem Every file under mod\\candidate: SHA-256, size and path below mod\\candidate, sorted, into %1. Read only.',
         P_ + "\"$b=(Resolve-Path -LiteralPath 'mod\\candidate').Path; Get-ChildItem -LiteralPath $b -Recurse -File | Sort-Object FullName | ForEach-Object { '{0}  {1,10}  {2}' -f (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash, $_.Length, $_.FullName.Substring($b.Length) }\" > %1",
         'exit /b 0',
         '',
         ':shots',
         'rem How many files the engine\'s own pictures folder holds (the runner moves this run\'s pictures out of it). Read only.',
         P_ + "\"$p=Join-Path $env:LOCALAPPDATA 'Spectre\\Saved\\Screenshots'; $n=0; if(Test-Path -LiteralPath $p){ $n=@(Get-ChildItem -LiteralPath $p -Recurse -File).Count }; " + ADD + "('pictures folder %1 the run: {0} files' -f $n)\"",
         'exit /b 0',
         '',
         ':database',
         'rem The newest last-write time and the file count under runtime\\postgres-data into logs\\<tag>-database-%1.txt; after the run',
         'rem also every file written after the \'before\' list was made (time and path below the folder). File times only: nothing is',
         'rem opened. Read only.',
         P_ + "\"$p='runtime\\postgres-data'; $o='logs\\%TAG%-database-%1.txt'; if(!(Test-Path -LiteralPath $p)){ Set-Content -LiteralPath $o -Encoding ascii -Value 'database folder %1 the run: not there'; exit 0 }; $b=(Resolve-Path -LiteralPath $p).Path; "
         "$f=@(Get-ChildItem -LiteralPath $b -Recurse -File -Force -ErrorAction SilentlyContinue); $n=$f | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1; "
         "$l=@(('database folder %1 the run: newest {0} ({1}), {2} files' -f $(if($n){$n.LastWriteTimeUtc.ToString('o')}else{'none'}),$(if($n){$n.FullName.Substring($b.Length)}else{''}),$f.Count)); "
         "if('%1' -eq 'after' -and (Test-Path -LiteralPath 'logs\\%TAG%-database-before.txt')){ $m=(Get-Item -LiteralPath 'logs\\%TAG%-database-before.txt').LastWriteTimeUtc; $l+=@($f | Where-Object { $_.LastWriteTimeUtc -gt $m } | Sort-Object FullName | ForEach-Object { '  ' + $_.LastWriteTimeUtc.ToString('o') + '  ' + $_.FullName.Substring($b.Length) }) }; Set-Content -LiteralPath $o -Encoding ascii -Value $l\"",
         'exit /b 0',
         '',
         ':hash',
         'rem The SHA-256 of the runner and the launcher into %1, one line each. Exit 0 only if the file then holds two lines of 64 hex',
         'rem characters each followed by the file\'s name; otherwise there is no proof.',
         'if exist %1 del %1',
         P_ + "\"$o=@(); foreach($f in 'tools\\run-hands-off-session.ps1','tools\\start-merged.ps1'){ $h=(Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash; if($h -cnotmatch '^[0-9A-F]{64}$'){ exit 1 }; $o+=($h+'  '+$f) }; "
         "[IO.File]::WriteAllText((Join-Path (Get-Location) '%1'), (($o -join [Environment]::NewLine) + [Environment]::NewLine), [Text.Encoding]::ASCII); $r=@(Get-Content -LiteralPath '%1'); if($r.Count -ne 2){ exit 1 }; foreach($l in $r){ if($l -cnotmatch '^[0-9A-F]{64}  [a-z]+.'){ exit 1 } }; exit 0\"",
         'exit /b %errorlevel%',
         '']
    cmd_text = '\n'.join(L)
    # -Force only where the database folder is listed (Get-ChildItem's hidden files, read only, as run-matchfacts1.cmd)
    assert cmd_text.count('-Force') == 1 and cmd_text.count('Get-ChildItem -LiteralPath $b -Recurse -File -Force -ErrorAction SilentlyContinue') == 1
    for forbidden in ('-Visible', '-Overwrite', 'DirectRange', '-ThreeBodies', '-Audible', 'match-role', 'configure-local-range', 'Engine.ini'):
        assert forbidden not in cmd_text, forbidden
    assert cmd_text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and cmd_text.count('find.exe" /i "Spectre"') == 1
    assert all(ord(ch) < 128 for ch in cmd_text) and '\t' not in cmd_text
    assert all(l.count('"') == 2 for l in cmd_text.split('\n') if l.startswith(P_)), [l[:60] for l in cmd_text.split('\n') if l.startswith(P_) and l.count('"') != 2]
    return cmd_text


LIMIT = 8000
outputs = {'session.patch': patch}
summary = []
for tag in ('matchplay2b',):
    cmd_text = command(tag, plans[tag])
    longest = max(len(l) for l in cmd_text.split('\n'))
    if longest > LIMIT:
        sys.exit('STOPPED, nothing written: a line of run-%s.cmd is %d characters, over %d' % (tag, longest, LIMIT))
    data = cmd_text.replace('\n', '\r\n').encode('ascii')
    outputs['run-%s.cmd' % tag] = data
    stages = plans[tag]
    waits = sum(int(s.split(':')[-1]) for s in stages if s.startswith('wait:')) + sum(int(s.split(':')[3]) for s in stages if s.startswith('script:') and len(s.split(':')) == 4)
    summary.append('run-%s.cmd %d bytes, longest line %d; %d stages (%d script, %d until, %d bridge, %d pictures, %d marks); the runner\'s own waits %d s plus the until stages'
                   % (tag, len(data), longest, len(stages), sum(s.startswith('script:') for s in stages), sum(s.startswith('until:') for s in stages),
                      sum(s.startswith('bridge:') for s in stages), sum(s.startswith(reader.SHOT) for s in stages), sum(s.startswith('mark:') for s in stages), waits))

# ---- 4. the size rule (matchplay2b): every script the session sends, at most SIZE_LIMIT bytes
# The bridge takes a script of at most 65,534 UTF-8 bytes (tools/run-local-script.ps1 line 13; matchplay2's probe of 65,738
# was refused). The runner puts one line of its own in front of a stage script (the word, the tag and the logs folder
# in character codes); the margin of 1,534 bytes is kept for it. The scripts: every path mod/.../<name>.js named anywhere
# in the command (the stages, the guards' lists), the probe the match route sends by itself (-MatchProbe: 'facts', the
# travel word, the 'state' polls) and the two scripts the runner sends by itself at the menu (its frame probe).
SIZE_LIMIT = 64000
sizes_root = sys.argv[sys.argv.index('--sizes-root') + 1] if '--sizes-root' in sys.argv[2:] else root
RUNNER_SENDS = ['mod/probe/frame-rate-start.js', 'mod/probe/frame-rate-collect.js']
for rel in RUNNER_SENDS:
    assert ("'" + rel + "'") in session_runner, rel
size_bad = []
sizes = {}
for tag in ('matchplay2b',):
    cmd_text = outputs['run-%s.cmd' % tag].decode('ascii')
    named = set(m.replace('\\', '/') for m in re.findall(r'mod[\\/][A-Za-z0-9._\\/-]+?\.js', cmd_text))
    sent = re.findall(r'-MatchProbe (\S+)', cmd_text)
    assert sent == ['mod/probe/match-play-2b.js'], sent
    for rel in sorted(named | set(sent) | set(RUNNER_SENDS)):
        try:
            sizes[rel] = os.path.getsize(os.path.join(sizes_root, rel.replace('/', os.sep)))
        except OSError:
            size_bad.append('%s cannot be read' % rel)
            continue
        if sizes[rel] > SIZE_LIMIT:
            size_bad.append('%s is %d bytes, over %d' % (rel, sizes[rel], SIZE_LIMIT))
largest = sorted(sizes.items(), key=lambda x: -x[1])[:3]
size_line = 'size rule: %d scripts sent, %s; the three largest: %s' % (
    len(sizes), 'all at most %d bytes' % SIZE_LIMIT if not size_bad else 'REFUSED: ' + '; '.join(size_bad),
    ', '.join('%s %d bytes' % (k, v) for k, v in largest))
summary = 'session.patch %d bytes; %s; %d files held by hash; runner %s, launcher %s' % (len(patch), '; '.join(summary), len(DEPENDS), RUNNER_SHA256[:12], LAUNCHER_SHA[:12].lower())
print(size_line)
if size_bad and not CHECK:
    sys.exit('STOPPED, nothing written: ' + size_line)
if CHECK:
    same = {}
    for name, data in outputs.items():
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same[name] = handle.read() == data
        except OSError:
            same[name] = False
    print('check (nothing written): %s; %s' % (', '.join('%s %s' % (k, 'the same' if v else 'DIFFERS') for k, v in same.items()), summary))
    sys.exit(0 if all(same.values()) and not size_bad else 1)
for name, data in outputs.items():
    with open(os.path.join(here, name), 'wb') as handle:
        handle.write(data)
print('written: ' + summary)
