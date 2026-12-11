"""Make tools/pending/three-body/stage11/session.patch and run-stage11.cmd (session threebody11), or check them.

The paint step must be installed by the three-body start's own setup, as in stage 10. Which session patch does that
depends on the live launcher (tools/start-merged.ps1), read here (read only):
  - it does not name the paint step (the launcher change of stage 10 was not kept): the session patch is stage 10's
    session.patch unchanged (stage 3's runner change followed by stage 10's launcher change), and the command keeps
    stage 10's three launcher guards (not named before, named once the patch is in, not named after);
  - it names both the paint step and the small step (the change was kept): the session patch is stage 3's
    session-runner.patch alone, and the guards are turned: named before (else nothing starts), named after;
  - anything else (one of the two named, or the name in another form): nothing is written.
The command says in its header and in a series line which of the two it was made for, and refuses at run time when the
live launcher is not in that state any more.

run-stage11.cmd, from stage 10's command (../stage10/run-stage10.cmd, made by its generator): every guard of it kept
(the refusal of a second start and of a running game, the required files, the refusal of a copy of either setup step
under mod\\candidate, the launcher's two steps of before, the ready folder, the patch-in and patch-out proof by the
hashes of the runner, the launcher and the readiness step, the settings backup and checks, the mod\\candidate and
runtime\\puck-textures listings before and after, the root file's lines, the setup watch, the copies of the readiness
reply, the setup result and the bridge log). Changed: the tag, the header, the patch, the required files (the candidate
key step, the watcher probe, the stage 11 reader), the stage list (tools/read-three-body-stage11.py PLAN, checked
here), the reader and its exit sentence; added: the series line of the launcher state it was made for.

Asserted on the plan: every trial has its watcher start, all its pages of rows right after it (the put-away baseline:
the textures probe's put-away between), then the key step's and the paint step's state; every press ends before its
recording and the runner waits out the recording before its rows; every recording holds at least 1,500 ms after its
press (the put-away baseline: after the put-away, even when the stage that makes it takes twice the measured 0.7 s);
a second clean trial only for the modes the reader's SECOND_CLEAN names (W5; none fits now); the picture series right before its trial's start;
each mode's install right after a take-out and before its trials; the candidate's words are only its own; the last
script stage before each leave sets no word of the candidate; the command's longest line under 8,000 characters
(cmd.exe cuts at 8,191). Every replacement must match exactly the stated number of times.

usage: python make_stage11_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same (so the files are what this generator makes for the launcher as it is now)."""
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'threebody11'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage11')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage10', 'run-stage10.cmd')
spec = importlib.util.spec_from_file_location('stage11_reader', os.path.join(root, 'tools', 'read-three-body-stage11.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher = handle.read().decode('utf-8', 'replace')
names_paint = "@('mod/candidate/three-body-puck-paint.js'," in launcher
names_root = 'three-body-paint-root' in launcher
any_paint = 'three-body-puck-paint' in launcher
if not any_paint and not names_root:
    STATE = 'patch'
elif names_paint and names_root:
    STATE = 'kept'
else:
    sys.exit('STOPPED, nothing written: the live launcher names %s; neither state this generator knows (neither, or both the paint step '
             "in @('mod/candidate/three-body-puck-paint.js', and the small step)" % ', '.join(x for x, y in (('the paint step', any_paint), ('the small step', names_root)) if y))
MADE_FOR = reader.MADE_FOR[STATE]

# ---- 1. the session patch
STAGE10_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage10', 'session.patch')
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
with open(STAGE10_PATCH if STATE == 'patch' else RUNNER_PATCH, 'rb') as handle:
    patch = handle.read()
assert patch.endswith(b'\n') and b'\r' not in patch and all(ch < 128 for ch in patch)
assert patch.startswith(b'diff --git a/tools/run-hands-off-session.ps1 b/tools/run-hands-off-session.ps1\n')
assert patch.count(b'diff --git ') == (2 if STATE == 'patch' else 1)
if STATE == 'patch':
    with open(RUNNER_PATCH, 'rb') as handle:
        assert patch.startswith(handle.read()), "stage 10's session.patch does not begin with stage 3's runner patch"
    assert b'\ndiff --git a/tools/start-merged.ps1 b/tools/start-merged.ps1\n' in patch

# ---- 2. the plan
stages = reader.STAGES
P, S, W, K, PAINT, KW = reader.P, reader.S, reader.W, reader.K, reader.PAINT, reader.KW
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
# The runner (tools/run-hands-off-session.ps1 334-339): 'script:<file>[:<word>[:<seconds>]]', the file under mod/probe or
# mod/candidate, the word of [A-Za-z0-9._-] (empty allowed), the seconds a number.
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle', 'gate', 'leave', 'reenter'])
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 1 and stages.count('leave') == 2
i_re, i_gate = stages.index('reenter'), stages.index('gate')
# No setup step of before is sent; the paint step only 'state'; the candidate only its own words.
assert not [s for s in stages if 'three-body-colours.js' in s or 'three-body-puck-key.js' in s or 'three-body-paint-root' in s]
assert set(s for s in stages if s.startswith(PAINT)) <= set([PAINT + 'state', PAINT + 'state:4'])
cand = [s for s in stages if s.startswith(K)]
words = [(s.split(':')[2] if len(s.split(':')) > 2 else '') for s in cand]
assert set(words) == set(['key-state', ''] + ['pullout-' + m for m in reader.MODES]), sorted(set(words))
assert [w for w in words if w.startswith('pullout-')] == ['pullout-' + m for m in reader.MODES]
# The last script stage before each leave sets no word of the candidate.
for i, s in enumerate(stages):
    if s == 'leave':
        before = [x for x in stages[:i] if x.startswith('script:')][-1]
        assert not before.startswith(K), (i, before)
# Every trial: its watcher start, then its rows (all its pages, in order; the put-away baseline has the textures probe's
# put-away between), then the key step's state and the paint step's state; each label once; the press and its 80 ms hold
# inside the recording; the runner's own wait after the start at least the recording's length; at most 8,000 ms.
starts = [i for i, s in enumerate(stages) if s.startswith(W + 'start-')]
labels = []
for i in starts:
    m = re.match(r'^start-([a-z0-9]{1,24})-(\d+)(?:-press-(\d+))?:(\d+)$', stages[i][len(W):])
    assert m, stages[i]
    lab, ms, at, wait = m.group(1), int(m.group(2)), m.group(3), int(m.group(4))
    labels.append(lab)
    assert 1 <= ms <= 8000 and (at is None or int(at) + 80 < ms), stages[i]
    pages = reader.PUT_PAGES if lab == 'base2' else reader.PAGES
    k = i + 1
    if lab == 'base2':
        assert at is None and stages[k] == P + 'put-away:%d' % reader.PUT_WAIT and wait == 0
        k += 1
        # the put-away comes about one stage (reader.STAGE_MS, MEASURED in threebody9) after the start: at least 1,500 ms
        # recorded after it even if that stage takes twice as long; the put-away's own wait and the next stage's round
        # trip cover the recording before its rows are asked
        assert ms - 2 * reader.STAGE_MS >= 1500 and reader.PUT_WAIT * 1000 + reader.STAGE_MS >= ms, ms
    else:
        assert at is not None and wait * 1000 >= ms and ms - int(at) >= 1500, stages[i]
    assert stages[k:k + pages] == [W + 'rows-%s-%d' % (lab, p) for p in range(1, pages + 1)], (lab, stages[k:k + pages])
    assert stages[k + pages] == K + ':key-state' and stages[k + pages + 1].startswith(PAINT + 'state'), (lab, stages[k + pages:k + pages + 2])
assert labels == reader.TRIALS and len(set(labels)) == len(labels), labels
assert len([s for s in stages if s.startswith(W)]) == len(starts) + sum(reader.PUT_PAGES if l == 'base2' else reader.PAGES for l in labels)
# The picture trials: the series asked right before the start; a single picture after the states. No picture elsewhere.
for m in reader.MODES:
    c = reader.CODE[m]
    if m in reader.PICTURED:
        i = stages.index(W + 'start-%sb-%d-press-%d:%d' % (c, reader.MS, reader.PRESS_AT, reader.WAIT))
        assert stages[i - 1] == S + 'series-%d-%d-%sb' % (reader.SERIES_COUNT, reader.SERIES_GAP, c)
        assert stages[i + reader.PAGES + 3] == S + 'shot-%ss:1' % c and stages[i + reader.PAGES + 2] == PAINT + 'state:4'
assert len([s for s in stages if s.startswith(S + 'series-') or s.startswith(S + 'shot-')]) == 2 * len(reader.PICTURED)
# Each mode: a take-out (the puck in hand: take-out presses only when the puck is away) and the install right after
# it, then its trials before the next take-out; the install waits 1 s, the take-out 4 s (the puck in hand and aiming at
# least 3 s before the first press of the mode).
for m in reader.MODES:
    i = stages.index(K + ':pullout-%s:1' % m)
    assert stages[i - 1] == P + 'take-out:4', m
    c = reader.CODE[m]
    want = [W + 'start-%sa-%d-press-%d:%d' % (c, reader.MS, reader.PRESS_AT, reader.WAIT)] if m in reader.CLEAN else []
    want += [W + 'start-%sb-%d-press-%d:%d' % (c, reader.MS, reader.PRESS_AT, reader.WAIT)] if m in reader.SECOND_CLEAN else []
    nxt = next(j for j in range(i + 1, len(stages)) if stages[j] == P + 'take-out:4')
    got = [s for s in stages[i:nxt] if s.startswith(W + 'start-') and s.split(':')[2][len('start-'):].startswith(c)]
    want += [W + 'start-%sb-%d-press-%d:%d' % (c, reader.MS, reader.PRESS_AT, reader.WAIT)] if m in reader.PICTURED else []
    assert got == want, (m, got, want)
# The cut, in the design's order: the picture trials of none, montage and equip; the clean trials of the two '-first'
# modes; the entry 2 trial is kept.
assert reader.PICTURED == ['holster', 'cancel', 'holster-first', 'cancel-first'] and reader.CLEAN == ['none', 'montage', 'equip', 'holster', 'cancel']
# (W5) a second clean trial for montage or equip (their c4: a later press chooses again) only where the line allows: none
# fits now (terms.md, "What was cut").
assert set(reader.SECOND_CLEAN) <= set(['montage', 'equip']) and not set(reader.SECOND_CLEAN) & set(reader.PICTURED)
assert 'e2a' in labels and labels.index('e2a') > [l for l in labels].index('c2a') and starts[labels.index('e2a')] > i_re
# The default mode: installed with no word (its own default) before dfa and at entry 2; the throw through the gate with
# the puck away before it; a take-out of the second body after it.
assert stages[stages.index(W + 'start-dfa-%d-press-%d:%d' % (reader.MS, reader.PRESS_AT, reader.WAIT)) - 1] == K + '::1'
assert stages[i_gate - 3:i_gate] == [P + 'put-away:4', 'idle', K + ':key-state'] and stages[i_gate + 1] == 'idle'
assert stages[i_re + 1:i_re + 8] == ['script:mod/probe/three-body-facts.js:read', KW + 'state', reader.CR + 'state', PAINT + 'state', K + ':key-state',
                                    P + 'take-out:4', K + '::1']

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 10 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

REQUIRED_OLD = 'tools\\read-three-body-stage6.py tools\\read-three-body-stage10.py)'
REQUIRED_NEW = ('tools\\read-three-body-stage6.py tools\\read-three-body-stage11.py mod\\candidate\\three-body-puck-key-2.js '
                'mod\\probe\\three-body-pullout.js)')
HEADER = ['@echo off',
          'rem Three bodies, stage 11: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68), the paint step installed by the',
          'rem three-body start\'s own setup as in stage 10. Made for: ' + MADE_FOR + '.',
          ('rem The session patch is stage 10\'s session.patch unchanged (stage 3\'s runner change and stage 10\'s launcher change),'
           if STATE == 'patch' else 'rem The session patch is stage 3\'s session-runner.patch alone (the launcher already holds stage 10\'s change),'),
          'rem applied for this session only and taken out afterwards (the runner, the launcher and the readiness step checked by',
          'rem their hashes). The session installs the candidate key step mod\\candidate\\three-body-puck-key-2.js in each of seven',
          'rem modes in turn (none, montage, equip, holster, cancel, holster-first, cancel-first) and, for each, lets the watcher',
          'rem mod\\probe\\three-body-pullout.js press the puck key once with the puck in hand and aiming while it looks at every',
          'rem engine frame (2.5 s, the press at 0.3 s); three baselines first (a first take-out, a put-away, a later take-out);',
          'rem a series of 20 pictures in the',
          'rem trials of holster, cancel and the two -first modes; then the default mode once more, the throw through the gate and',
          'rem a trial in the second body; a second range entry where the setup\'s own key step is back and the candidate is',
          'rem installed again. Terms: terms.md here. Made by make_stage11_cmd.py from ..\\stage10\\run-stage10.cmd.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody10\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage10\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\stage11\\session.patch\n')
swap('-before-threebody10 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
swap('echo ===== series started %date% %time% =====>> %SERIES%\n',
     'echo ===== series started %date% %time% =====>> %SERIES%\n'
     'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
NOT_NAMED_REM = 'rem The live launcher must not name the paint step before the session: the session patch puts it in for this session only. Read only.\n'
lines = text.split('\n')
refuse = [l for l in lines if l.startswith('"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES')]
assert len(refuse) == 1
patched = [l for l in lines if 'the patched launcher names the paint step and the small step' in l and l.startswith('"%SystemRoot%')]
assert len(patched) == 1
after = [l for l in lines if l.startswith('"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! after the session')]
assert len(after) == 1
NAMED = ('"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && '
         '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-paint-root" tools\\start-merged.ps1 > nul')
if STATE == 'kept':
    swap(NOT_NAMED_REM + refuse[0] + '\n',
         'rem The live launcher must name the paint step and the small step (this command was made so: the setup installs them). Read only.\n'
         + NAMED + ' && (echo %time% the live launcher names the paint step and the small step >> %SERIES%) || '
         '(echo %time% !!!!! the live launcher does NOT name the paint step and the small step ^(tools\\start-merged.ps1^): this command was made for a launcher that names '
         'them; nothing is started >> %SERIES% & echo !!!!! the live launcher does not name the paint step; see %SERIES% & goto done)\n')
    swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 >> %SERIES%\n'
         'rem The patched launcher must name the paint step and the small step now (the setup installs them). Read only.\n' + patched[0] + '\n',
         'echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%\n')
    swap('rem After the session the launcher must not name the paint step (the patch is out). Read only.\n' + after[0] + '\n',
         'rem After the session the live launcher must still name the paint step and the small step (the patch held the runner only). Read only.\n'
         + NAMED + ' && (echo %time% after the session the live launcher names the paint step and the small step >> %SERIES%) || '
         '(echo %time% !!!!! after the session the live launcher does NOT name the paint step and the small step ^(tools\\start-merged.ps1^) >> %SERIES% '
         '& echo !!!!! after the session the live launcher does not name the paint step; see %SERIES%)\n')
    swap('the session patch does not fit tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js as they are now',
         'the session patch does not fit tools\\run-hands-off-session.ps1 as it is now')
    swap('THE SESSION PATCH IS ALREADY IN the runner and the launcher,', 'THE SESSION PATCH IS ALREADY IN the runner,')
else:
    swap(NOT_NAMED_REM, 'rem The live launcher must not name the paint step before the session (this command was made so): the session patch\n'
                        'rem puts it in for this session only. Read only.\n')
swap('" tools\\read-three-body-stage10.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage11.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer ' + reader.DEFAULT_MODE + ' with no line outside the per-mode criteria marked)')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody10' not in text, [l for l in text.split('\n') if 'threebody10' in l][:3]
assert 'read-three-body-stage10.py' not in text and 'stage10\\session.patch' not in text
# The guards of the stage 10 command, kept (both states).
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1', '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1',
             'set PATCH=tools\\pending\\three-body\\stage11\\session.patch\n', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell',
             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n'):
    assert kept in text, kept
if STATE == 'patch':
    for kept in ('/c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES', 'the patched launcher names the paint step and the small step',
                 'after the session the live launcher does not name the paint step'):
        assert kept in text, kept
else:
    assert 'the patched launcher' not in text and '%time% the live launcher does not name the paint step >>' not in text and 'does not name the paint step >>' not in text
    assert text.count(NAMED) == 2
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'the live launcher puts mod/three-body-puck-key.js', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not',
                             'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%', 'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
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
summary = ('launcher state %s; session.patch %d bytes; run-stage11.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d trials, '
           '%d pictures: %d single, %d in series); the runner\'s own waits %d s' % (STATE, len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered),
                                                                                   len(labels), len(reader.SHOTS), len(reader.SINGLES), len(reader.SHOTS) - len(reader.SINGLES), total))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-stage11.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-stage11.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-stage11.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
