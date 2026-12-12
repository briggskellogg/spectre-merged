"""Make tools/pending/three-body/stage15/session.patch and run-twopucks1.cmd (session twopucks1), or check them.

session.patch: the runner change of stage 3 (../stage3/session-runner.patch, the runner only) followed by the launcher
change of stage 15 (launcher.patch here: the three-body setup list names the key step version 5, the two-pucks step, the
colours step version 3, the small root step and the paint step version 5, in the place of version 3 of the key step, the
colours step version 2 and the paint step version 4), byte for byte, one after the other. Neither is changed here. The
live launcher (tools/start-merged.ps1, read only) must hold stage 10's paint change and stage 12's key change (version 3
with its check text) and must not name the two-pucks step; the launcher patch's index line must name the live
launcher's blob; else nothing is written.

run-twopucks1.cmd, from stage 13's command (../stage13/run-stage13.cmd): every guard of it kept (the refusal of a second
start and of a running game, the required files, the refusal of a copy of either setup step under mod\\candidate, the
ready folder, the patch-in and patch-out proof by the hashes of the runner, the launcher and the readiness step, the
settings backup and checks, the mod\\candidate and runtime\\puck-textures listings before and after, the root file's
lines, the setup watch, the copies of the readiness reply, the setup result and the bridge log). Changed: the tag, the
header, the patch, the required files (the stage 15 reader and the five new files), the stage list
(tools/read-three-body-stage15.py PLAN, checked here), the reader and its exit sentence, the series line of the launcher
state it was made for, and the launcher guards:
  before the session  the live launcher names the paint step and the small step, version 3 of the key step with its check
                      text, and not the two-pucks step (else nothing starts);
  once the patch is in  the patched launcher names the five steps of stage 15 with their check texts, and no longer the
                      line of any step they replace (else the patch comes out and nothing starts);
  after the session   the live launcher does not name the two-pucks step, names version 3 with its check text, the paint
                      step and the small step.

Asserted on the plan: every trial has its start, all its pages of rows, its summary and its end right after it; the
runner's wait after a start is at least the trial's expected length; the words sent to setup steps are only 'key-state'
(the key step), 'state' (the paint step) and the two-pucks step's own words; no install word of the key step, the paint
step or the colours step; no stage names a store, buy or sponsor file; three entries (two reenters), a gate in entries 2
and 3 only; the command's longest line under 8,000 characters (cmd.exe cuts at 8,191). Every replacement must match
exactly the stated number of times.

usage: python make_twopucks1_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'twopucks1'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage15')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage13', 'run-stage13.cmd')
spec = importlib.util.spec_from_file_location('stage15_reader', os.path.join(root, 'tools', 'read-three-body-stage15.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_V3 = 'three-body-puck-key:3:cancel:installed'
V3_LINE = "@('mod/candidate/three-body-puck-key-2.js',"
FIVE = ["@('mod/candidate/three-body-puck-key-5.js',", 'three-body-puck-key:5:cancel:installed', "@('mod/candidate/three-body-two-pucks.js',",
        'three-body-two-pucks:1:installed', "@('mod/candidate/three-body-colours-2.js',", "@('mod/candidate/three-body-puck-paint-2.js',", 'three-body-paint-root']
OLD_LINES = [V3_LINE, "@('mod/three-body-colours.js',", "@('mod/candidate/three-body-puck-paint.js',"]

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher_bytes = handle.read()
launcher = launcher_bytes.decode('utf-8', 'replace')
names_paint = "@('mod/candidate/three-body-puck-paint.js'," in launcher
names_root = 'three-body-paint-root' in launcher
names_v3 = V3_LINE in launcher and CHECK_V3 in launcher
names_two = 'three-body-two-pucks' in launcher
if not (names_paint and names_root and names_v3) or names_two:
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows (names the paint step %s, the small step %s, '
             'version 3 of the key step with its check text %s, the two-pucks step %s; wanted yes, yes, yes, no)' % (names_paint, names_root, names_v3, names_two))
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
LAUNCHER_PATCH = os.path.join(here, 'launcher.patch')
parts = []
for path, target in ((RUNNER_PATCH, b'tools/run-hands-off-session.ps1'), (LAUNCHER_PATCH, b'tools/start-merged.ps1')):
    with open(path, 'rb') as handle:
        data = handle.read()
    assert data.startswith(b'diff --git a/' + target + b' b/' + target + b'\n'), path
    assert data.endswith(b'\n') and b'\r' not in data, path
    assert data.count(b'diff --git ') == 1, path
    assert all(ch < 128 for ch in data), path
    parts.append(data)
blob = hashlib.sha1(b'blob %d\0' % len(launcher_bytes) + launcher_bytes).hexdigest()
m = re.search(rb'\nindex ([0-9a-f]{7,40})\.\.([0-9a-f]{7,40}) ', parts[1])
assert m and blob.startswith(m.group(1).decode()), 'launcher.patch was not made against the live launcher (its index line %s, the live blob %s)' % (
    m.group(1) if m else None, blob[:12])
added = [l for l in parts[1].split(b'\n') if l.startswith(b'+') and not l.startswith(b'+++')]
removed = [l for l in parts[1].split(b'\n') if l.startswith(b'-') and not l.startswith(b'---')]
assert [l for l in removed if not l.startswith(b'-#')] == [
    b"-        @('mod/candidate/three-body-puck-key-2.js', \"${q}check${q}:${q}" + CHECK_V3.encode() + b"${q}\"),",
    b"-        @('mod/three-body-colours.js', \"${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true\"),",
    b"-        @('mod/candidate/three-body-puck-paint.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")"], removed
code_added = [l for l in added if not l.startswith(b'+#')]
assert code_added == [
    b"+        @('mod/candidate/three-body-puck-key-5.js', \"${q}check${q}:${q}three-body-puck-key:5:cancel:installed${q}\"),",
    b"+        @('mod/candidate/three-body-two-pucks.js', \"${q}check${q}:${q}three-body-two-pucks:1:installed${q}\"),",
    b"+        @('mod/candidate/three-body-colours-2.js', \"${q}step${q}:${q}three-body-colours${q},${q}installed${q}:true\"),",
    b"+        @('mod/candidate/three-body-puck-paint-2.js', \"${q}step${q}:${q}three-body-puck-paint${q},${q}installed${q}:true\")"], code_added
patch = b''.join(parts)

# ---- 2. the plan
stages = reader.STAGES
D, TP, K, PAINT, CR, F = reader.D, reader.TP, reader.K, reader.PAINT, reader.CR, reader.F
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle', 'gate', 'leave', 'reenter'])
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 2 and stages.count('gate') == 2 and stages.count('leave') == 3
r1, r2 = [i for i, s in enumerate(stages) if s == 'reenter']
g1, g2 = [i for i, s in enumerate(stages) if s == 'gate']
assert r1 < g1 < r2 < g2, 'one gate in entry 2 and one in entry 3, none in entry 1'
# Words: the key step only 'key-state'; the paint step only 'state'; the two-pucks step only its own words; the picture
# probe only follow-on, follow-off and state (the driver takes the pictures itself); no file of the old steps, the
# colours step never sent (the colour-read probe reads it).
words = {}
for s in numbered:
    q = s.split(':')
    words.setdefault(q[1], set()).add(q[2] if len(q) > 2 else '')
assert words[K.split(':')[1]] == set(['key-state']) and words[PAINT.split(':')[1]] == set(['state']), words
assert words[TP.split(':')[1]] <= set(['pucks-state', 'pucks-remove', 'pucks-install', 'pucks-hold-on', 'pucks-hold-off'])
SS = reader.SS
assert words[SS.split(':')[1]] == set(['follow-on', 'follow-off', 'state']), words[SS.split(':')[1]]
assert not [s for s in stages if re.search(r'three-body-colours|three-body-puck-key-2|three-body-puck-key-4|three-body-puck-key\.js|three-body-puck-paint\.js|paint-root', s)]
assert not [s for s in stages if re.search(r'store|buy|sponsor|shop', s, re.I)]
assert set(words) == set(['mod/probe/three-body-facts.js', 'mod/probe/three-body-colour-read.js', 'mod/probe/three-body-two-pucks-drive.js',
                          'mod/candidate/three-body-two-pucks.js', 'mod/candidate/three-body-puck-key-5.js', 'mod/candidate/three-body-puck-paint-2.js',
                          'mod/probe/screen-shot.js']), sorted(words)
# The trials: start, all pages, summary, end, in the order of TRIALS.
starts = [i for i, s in enumerate(stages) if s.startswith(D + 'start-')]
labels = []
for i in starts:
    mm = re.match(r'^start-([a-z0-9]+):(\d+)$', stages[i][len(D):])
    assert mm, stages[i]
    t, wait = mm.group(1), int(mm.group(2))
    labels.append(t)
    assert wait == reader.WAIT[t] and 8 <= wait <= 20, stages[i]
    pages = reader.PAGES[t]
    assert stages[i + 1:i + 1 + pages] == [D + 'rows-%s-%d' % (t, p) for p in range(1, pages + 1)], t
    assert stages[i + 1 + pages:i + 3 + pages] == [D + 'trial-' + t, D + 'end-' + t], t
assert labels == reader.TRIALS == ['p1', 'g1', 'c1', 't5on', 't5off', 't2', 't6', 'z1'], labels
assert len([s for s in stages if s.startswith(D)]) == sum(3 + reader.PAGES[t] for t in labels) + 3
# p1 right after the removal (and an idle); c1 right after the install; t5off between the hold words; z1 after the removal.
assert stages[starts[0] - 2:starts[0]] == [TP + 'pucks-remove', 'idle'] and stages[starts[0] - 3] == D + 'fields'
assert stages[starts[2] - 2:starts[2]] == [TP + 'pucks-install', SS + 'follow-on'] and stages[starts[4] - 1] == TP + 'pucks-hold-off'
# The pictures: the picture probe follows only around c1 (entry 1) and t2 (entry 2); its list read and following ended
# right after each.
for k in (2, 5):
    tt = labels[k]
    assert stages[starts[k] + 3 + reader.PAGES[tt]:starts[k] + 5 + reader.PAGES[tt]] == [SS + 'state', SS + 'follow-off'], tt
assert [s for s in stages if s.startswith(SS)] == [SS + 'follow-on', SS + 'state', SS + 'follow-off'] * 2
assert sorted(reader.PICTURES) == ['c1', 't2']
assert stages[starts[4] + 3 + reader.PAGES['t5off']] == TP + 'pucks-hold-on'
assert stages[starts[7] - 1] == TP + 'pucks-remove' and stages[starts[7] + 3 + reader.PAGES['z1']] == TP + 'pucks-state'
assert stages[starts[5] - 5:starts[5]] == ['idle', 'gate', 'idle', D + 'fields', SS + 'follow-on'] and stages[starts[6] - 4:starts[6]] == ['idle', 'gate', 'idle', D + 'fields']
# Each entry opens with the facts and the four states, and every leave follows a 'threebody' stage.
for i, s in enumerate(stages):
    if s == 'leave':
        assert stages[i - 1] == 'threebody', i
for i in (0, r1, r2):
    assert stages[i + 1].startswith(F) and stages[i + 2:i + 6] == [TP + 'pucks-state', K, PAINT, CR + 'state'], stages[i:i + 6]

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 13 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

REQUIRED_OLD = 'tools\\read-three-body-stage13.py mod\\candidate\\three-body-puck-key-4.js mod\\candidate\\three-body-puck-key-2.js mod\\probe\\three-body-pullout.js)'
REQUIRED_NEW = ('tools\\read-three-body-stage15.py mod\\candidate\\three-body-puck-key-5.js mod\\candidate\\three-body-puck-key-2.js mod\\candidate\\three-body-two-pucks.js '
                'mod\\candidate\\three-body-colours-2.js mod\\candidate\\three-body-puck-paint-2.js mod\\probe\\three-body-two-pucks-drive.js)')
HEADER = ['@echo off',
          'rem Three bodies, stage 15: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). Made for: ' + MADE_FOR + '.',
          'rem The session patch is stage 3\'s session-runner.patch followed by stage 15\'s launcher.patch (the three-body setup',
          'rem list names the key step version 5, the two-pucks step, the colours step version 3, the small step and the paint',
          'rem step version 5, 45 steps), applied for this session only and taken out afterwards (the runner, the launcher and the',
          'rem readiness step checked by their hashes). The start\'s own setup installs the five steps at each of three range',
          'rem entries. The driver mod\\probe\\three-body-two-pucks-drive.js makes every press of the trials through the engine\'s',
          'rem test input: DualityEquipment (the puck), Fire, UseDualitySwap (the swap) and AbilityCancel; the runner\'s gate stage',
          'rem (entries 2 and 3) presses DualityEquipment, Fire and UseDualitySwap and moves by the MoveForward and MoveRight axes.',
          'rem The driver asks five pictures of the picture probe (mod\\probe\\screen-shot.js, following only around c1 and t2) and',
          'rem may write the view toward the discs before one as a named test aid, written back after it.',
          'rem The buy and sponsor menus are never opened. Terms: terms.md here. Made by make_twopucks1_cmd.py from',
          'rem ..\\stage13\\run-stage13.cmd. The lead films the game window beside it (record-game-window.ps1); not part of this.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
NAMED = FS + '"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && ' + FS + '"three-body-paint-root" tools\\start-merged.ps1 > nul'
KEY4 = FS + '"three-body-puck-key-4" tools\\start-merged.ps1 > nul'
TWO = FS + '"three-body-two-pucks" tools\\start-merged.ps1 > nul'
V3 = FS + '"' + V3_LINE + '" tools\\start-merged.ps1 > nul && ' + FS + '"' + CHECK_V3 + '" tools\\start-merged.ps1 > nul'
V3_STEP = FS + '"' + V3_LINE + '" tools\\start-merged.ps1 > nul'
ALL_FIVE = ' && '.join(FS + '"' + x + '" tools\\start-merged.ps1 > nul' for x in FIVE)
ANY_OLD = ' || '.join(FS + '"' + x + '" tools\\start-merged.ps1 > nul' for x in OLD_LINES)
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody13\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage13\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\stage15\\session.patch\n')
swap('-before-threebody13 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
MADE_FOR_13 = ('this command was made for a live launcher that names version 3 of the key step with its check text, the paint step and the small step, '
               'and not version 4 (session patch: the runner and the key step line)')
swap('echo %time% ' + MADE_FOR_13 + ' >> %SERIES%\n', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
# Before the session: the two-pucks step not named (in the place of stage 13's version 4 refusal).
lines = text.split('\n')
before4 = [l for l in lines if l.startswith(KEY4 + ' && (echo %time% !!!!! the live launcher NAMES version 4 of the key step')]
assert len(before4) == 1
swap('rem step with its check text (stage 12\'s change, kept) and must not name version 4 before the session: the session patch\n'
     'rem puts version 4 in for this session only. Read only.\n',
     'rem step with its check text (stage 12\'s change, kept) and must not name the two-pucks step before the session: the session\n'
     'rem patch puts the five steps of stage 15 in for this session only. Read only.\n')
swap(before4[0] + '\n',
     TWO + ' && (echo %time% !!!!! the live launcher NAMES the two-pucks step ^(tools\\start-merged.ps1^): these terms do not hold; nothing is started >> %SERIES% '
     '& echo !!!!! the live launcher names the two-pucks step; see %SERIES% & goto done) || (echo %time% the live launcher does not name the two-pucks step >> %SERIES%)\n')
# Once the patch is in: stage 13's three patched checks (the paint step's line, version 4, version 3's line) become two:
# the five steps of stage 15 with their check texts, and no line of a step they replace.
lines = text.split('\n')
pp = [l for l in lines if l.startswith(NAMED + ' && (echo %time% the patched launcher names the paint step and the small step')]
p4 = [l for l in lines if l.startswith(KEY4 + ' && ' + FS + '"three-body-puck-key:4:cancel-early-ask:installed"')]
p3 = [l for l in lines if l.startswith(V3_STEP + ' && (echo %time% !!!!! the patched launcher still names version 3')]
assert len(pp) == 1 and len(p4) == 1 and len(p3) == 1
swap('rem The patched launcher must name the paint step and the small step now (the setup installs them). Read only.\n' + pp[0] + '\n', '')
swap('rem The patched launcher must name version 4 of the key step with its check text, and no longer version 3\'s step line. Read only.\n' + p4[0] + '\n' + p3[0] + '\n',
     'rem The patched launcher must name the five steps of stage 15 with their check texts, and no longer the line of a step they replace. Read only.\n'
     + ALL_FIVE + ' && (echo %time% the patched launcher names the five steps of stage 15 with their check texts >> %SERIES%) || '
     '(echo %time% !!!!! the patched launcher does NOT name the five steps of stage 15 with their check texts ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% '
     '& echo !!!!! the patched launcher does not name the five steps; see %SERIES% & goto restore)\n'
     + '(' + ANY_OLD + ') && (echo %time% !!!!! the patched launcher still names a replaced step '
     '^(tools\\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the patched launcher still names a replaced step; see %SERIES% & goto restore) || '
     '(echo %time% the patched launcher no longer names a replaced step >> %SERIES%)\n')
# After the session: the two-pucks step out (in the place of stage 13's version 4 check).
lines = text.split('\n')
after4 = [l for l in lines if l.startswith(KEY4 + ' && (echo %time% !!!!! after the session the live launcher NAMES version 4 of the key step')]
assert len(after4) == 1
swap('rem After the session the live launcher must not name version 4 of the key step (the patch is out) and must still name version 3\n',
     'rem After the session the live launcher must not name the two-pucks step (the patch is out) and must still name version 3\n')
swap(after4[0] + '\n',
     TWO + ' && (echo %time% !!!!! after the session the live launcher NAMES the two-pucks step ^(tools\\start-merged.ps1^) >> %SERIES% & echo !!!!! after the '
     'session the live launcher names the two-pucks step; see %SERIES%) || (echo %time% after the session the live launcher does not name the two-pucks step >> %SERIES%)\n')
swap('" tools\\read-three-body-stage13.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage15.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody13' not in text and 'threebody12' not in text, [l for l in text.split('\n') if 'threebody1' in l][:3]
assert 'read-three-body-stage13.py' not in text and 'stage13\\session.patch' not in text and 'three-body-pullout' not in text
assert KEY4 not in text and 'version 4 of the key step' not in text
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             'set PATCH=tools\\pending\\three-body\\stage15\\session.patch\n', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell',
             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'the live launcher names version 3 of the key step with its check text >>', 'the live launcher NAMES the two-pucks step',
             'the patched launcher names the five steps of stage 15 with their check texts', 'the patched launcher still names a replaced step',
             'the patched launcher no longer names a replaced step', 'after the session the live launcher does not name the two-pucks step',
             'after the session the live launcher names version 3 of the key step with its check text',
             'after the session the live launcher names the paint step and the small step'):
    assert kept in text, kept
assert text.count(NAMED) == 2 and text.count(TWO) == 2 and text.count(V3) == 2 and text.count(ALL_FIVE) == 1
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'the live launcher puts mod/candidate/three-body-puck-key-2.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names version 3 of the key step with its check text >>',
                             'the live launcher does not name the two-pucks step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'the patched launcher names the five steps of stage 15 with their check texts', 'the patched launcher no longer names a replaced step',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'after the session the live launcher does not name the two-pucks step',
                             'after the session the live launcher names version 3 of the key step with its check text',
                             'after the session the live launcher names the paint step and the small step', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    row = max(text.split('\n'), key=len)
    sys.exit('STOPPED, nothing written: line %d of the command is %d characters, over %d (cmd.exe cuts a line at 8,191): %s ... %s'
             % (text.split('\n').index(row) + 1, longest, LIMIT, row[:60], row[-60:]))
command = text.replace('\n', '\r\n').encode('ascii')
total = sum(5 for s in stages if s == 'idle') + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
pictures = sum(len(v) for v in reader.PICTURES.values())
summary = ('session.patch %d bytes; run-twopucks1.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d trials, %d pictures by the driver, '
           '2 gates, 3 entries); the runner\'s own waits %d s' % (len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered), len(labels), pictures, total))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-twopucks1.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-twopucks1.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-twopucks1.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
