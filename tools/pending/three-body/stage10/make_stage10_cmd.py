"""Make tools/pending/three-body/stage10/session.patch and run-stage10.cmd.

session.patch: the runner change of stage 3 (../stage3/session-runner.patch, the runner only) followed by the launcher
change of stage 10 (launcher-paint.patch here, the launcher only), byte for byte, one after the other, as stage 6's
session.patch joined stage 3's patch and its own. Neither of the two is changed.

run-stage10.cmd, from stage 9's command (../stage9/run-stage9.cmd, which ran): every guard of it kept as it is (the
refusal of a second start and of a running game, the required files, the refusal of a copy of either setup step under
mod\\candidate, the read-only checks that the live launcher puts both three-body steps into the setup's step list and
does not name the paint step, the refusal of a ready picture of the other half without the owner's copy, the patch-in
and patch-out proof by the hashes of the runner, the launcher and the readiness step, the series file, the settings
backup and checks, the mod\\candidate listing before and after, the listing of runtime\\puck-textures before and after,
the pictures-folder count, the copies of the readiness reply, the setup result and the bridge log). Changed: the tag
(threebody10), the header's words, the patch (session.patch here: the runner and the launcher), the required files (the
stage 10 reader), the stage list (tools/read-three-body-stage10.py PLAN; checked here: every compared picture from a
take-out that is not the first of its body's time in control, with a press, in the same order as its partner; the
first take-out of each time in control and one later take-out without a press listed only), the reader. Added: after
the patch is in, a
read-only check that the patched launcher names the paint step and the small step (else nothing starts and the patch
comes out); right after the patch comes out (on every path), a read-only check that the launcher no longer names the
paint step; the state of runtime\\three-body-paint-root.js before and after the run (there or not, size, time; never its
contents); a watcher that keeps a copy of each finished version of logs\\range-setup-result.txt (the setup writes it
anew at every range entry), started right before the runner and stopped right after it. Every replacement must match
exactly the stated number of times. It stops, writing nothing, when a line of the command would pass 8,000 characters
(cmd.exe cuts a line at 8,191), and prints the longest line's length.

usage: python make_stage10_cmd.py <project folder>"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
TAG = 'threebody10'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage10')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage9', 'run-stage9.cmd')
spec = importlib.util.spec_from_file_location('stage10_reader', os.path.join(root, 'tools', 'read-three-body-stage10.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

# ---- 1. the session patch
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
LAUNCHER_PATCH = os.path.join(here, 'launcher-paint.patch')
parts = []
for path, target in ((RUNNER_PATCH, b'tools/run-hands-off-session.ps1'), (LAUNCHER_PATCH, b'tools/start-merged.ps1')):
    with open(path, 'rb') as handle:
        data = handle.read()
    assert data.startswith(b'diff --git a/' + target + b' b/' + target + b'\n'), path
    assert data.endswith(b'\n') and b'\r' not in data, path
    assert data.count(b'diff --git ') == 1, path
    assert all(ch < 128 for ch in data), path
    parts.append(data)
patch = b''.join(parts)

# ---- 2. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 9 command is not CRLF throughout'
original = original.replace('\r\n', '\n')

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
# The script stages as the terms list them (terms.md, "The stage list"), written out here and compared with the
# reader's own list. B <label> = the block of a compared picture: P put-away:2, idle, KW arm, P take-out:9, P read,
# P page-2, PAINT state, KW state, S shot-<label>:1. W <label> = the first take-out of a body newly in control, its
# picture listed only: idle, P take-out:9, PAINT state, KW state, S shot-<label>:1; WP <label> the same with KW arm
# after the idle; L <label> = a later take-out without a press: P put-away:2 and then as W. Non-script stages are
# written too.
WRITTEN = """threebody|F read:2|KW state|CR state|PAINT state
W c1-first-nopress
B c1-paint-2|B c1-paint-1
PAINT off:1|PAINT state|P read|P page-2
B c1-off-2|B c1-off-1
PAINT on:2|PAINT state|P read|P page-2
B c1-on-2|B c1-on-1
P put-away:4|idle|KW state|P watch|S series-24-450-throw|gate|idle|P watched|P page-2|PAINT state|F read|KW state|CR state
WP c2-first-press
B c2-paint-1|B c2-paint-2
PAINT off:1|PAINT state|P read|P page-2
B c2-off-1|B c2-off-2
P put-away:2|S state|P dispose|KW state|threebody|leave|reenter
F read|KW state|CR state|PAINT state
W e2-first-nopress
B e2-c1-paint-2
L e2-later-nopress
P put-away:2|S state|P dispose|threebody|leave"""
PREFIX = {'P': P, 'S': S, 'F': 'script:mod/probe/three-body-facts.js:', 'KW': KW, 'CR': CR, 'PAINT': PAINT}
WANT = []
for row in WRITTEN.split('\n'):
    for x in row.split('|'):
        if x.split(' ')[0] in ('W', 'WP', 'L'):
            kind, label = x.split(' ')
            WANT += (([P + 'put-away:2'] if kind == 'L' else []) + ['idle'] + ([KW + 'arm'] if kind == 'WP' else []) +
                     [P + 'take-out:9', PAINT + 'state', KW + 'state', S + 'shot-%s:1' % label])
        elif x.startswith('B '):
            label = x.split(' ')[1]
            WANT += [P + 'put-away:2', 'idle', KW + 'arm', P + 'take-out:9', P + 'read', P + 'page-2', PAINT + 'state', KW + 'state', S + 'shot-%s:1' % label]
        elif ' ' in x:
            WANT.append(PREFIX[x.split(' ')[0]] + x.split(' ', 1)[1])
        else:
            WANT.append(x)
stages = reader.STAGES
assert stages == WANT, [(i + 1, a, b) for i, (a, b) in enumerate(zip(stages, WANT)) if a != b][:3] or (len(stages), len(WANT))
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
# The runner splits a stage at ':' into file, word and seconds and refuses a word outside [A-Za-z0-9._-] and a file
# outside mod/probe and mod/candidate (tools/run-hands-off-session.ps1 334-336): no word may carry a ':' of its own.
for s in numbered:
    parts_ = s.split(':')
    assert len(parts_) <= 4 and all(c.isalnum() or c in '._-' for c in (parts_[2] if len(parts_) > 2 else '')), s
    assert len(parts_) < 4 or parts_[3].isdigit(), s
    assert parts_[1].startswith('mod/probe/') or parts_[1] == 'mod/candidate/three-body-puck-paint.js', s
# Neither setup step of before is sent or copied; the paint step is sent only state, off and on, and on only after an off.
assert not [s for s in stages if 'three-body-colours.js' in s or 'three-body-puck-key.js' in s or ':install' in s or 'three-body-paint-root' in s]
assert sorted(set(s for s in stages if s.startswith(PAINT))) == sorted([PAINT + 'state', PAINT + 'on:2', PAINT + 'off:1'])
assert stages.count(PAINT + 'on:2') == 1 and stages.count(PAINT + 'off:1') == 2
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 1
offs = [i for i, s in enumerate(stages) if s == PAINT + 'off:1']
i_on, i_re, i_gate = stages.index(PAINT + 'on:2'), stages.index('reenter'), stages.index('gate')
# The first word to the step is 'state' (the setup installed it), at each entry before any picture; on only after the
# first off, before the gate; the second off after the gate; nothing but 'state' after the leave.
first_paint = min(i for i, s in enumerate(stages) if s.startswith(PAINT))
assert stages[first_paint] == PAINT + 'state' and offs[0] < i_on < i_gate < offs[1] < i_re
assert not [s for s in stages[i_re:] if s.startswith(PAINT) and s != PAINT + 'state']
assert stages[i_re + 4] == PAINT + 'state'
shots = [i for i, s in enumerate(stages) if s.startswith(S + 'shot-')]
assert [stages[i].split(':')[2][len('shot-'):] for i in shots] == reader.SINGLES
label_of = dict((i, stages[i].split(':')[2][len('shot-'):]) for i in shots)
compared = [i for i in shots if label_of[i] in reader.COMPARED]
listed = [i for i in shots if label_of[i] in reader.CAUSES]
assert len(compared) == len(reader.COMPARED) and len(listed) == len(reader.CAUSES) and len(compared) + len(listed) == len(shots)
# Every compared picture is taken the same way: the nine stages before it are put-away:2, idle, arm, take-out:9, read,
# page-2, the step's state, the key-walk state (never the first block of a body: see below).
for i in compared:
    assert stages[i - 8:i] == [P + 'put-away:2', 'idle', KW + 'arm', P + 'take-out:%d' % reader.TAKE_OUT, P + 'read', P + 'page-2', PAINT + 'state',
                               KW + 'state'], stages[i - 9:i + 1]
# Every listed picture: idle, (arm,) take-out:9, the step's state, the key-walk state, the picture; a later one after a
# put-away:2, a first one after a stage that leaves the puck away (the step's state at an entry start, the colour-read
# state after the gate).
for i in listed:
    first, press = reader.CAUSES[label_of[i]]
    k = i - 4 - (1 if press else 0)
    assert stages[k:i] == ['idle'] + ([KW + 'arm'] if press else []) + [P + 'take-out:%d' % reader.TAKE_OUT, PAINT + 'state', KW + 'state'], stages[k - 1:i + 1]
    assert stages[k - 1] in ((PAINT + 'state', CR + 'state') if first else (P + 'put-away:2',)), stages[k - 1]


# The time in control of a stage: since the start, the gate or the re-entry. Each picture's take-out (the last
# take-out before it), the take-outs before that one in the same time in control, and whether an arm comes between
# the put-away before the take-out (or the start of the time in control) and the picture.
def period_start(i):
    return max([0] + [j for j, s in enumerate(stages[:i]) if s in ('gate', 'reenter')])


def take_out_of(i):
    j = max(j for j in range(period_start(i), i) if stages[j].startswith(P + 'take-out:'))
    assert not [x for x in range(j, i) if stages[x].startswith(P + 'put-away:')], i
    return j


def earlier_take_outs(i):
    j = take_out_of(i)
    return len([x for x in range(period_start(i), j) if stages[x].startswith(P + 'take-out:')])


def pressed_in(i):
    j = take_out_of(i)
    away = max([period_start(i)] + [x for x in range(period_start(i), j) if stages[x].startswith(P + 'put-away:')])
    return bool([x for x in range(away, i) if stages[x] == KW + 'arm'])


for i in compared:
    assert earlier_take_outs(i) >= reader.MIN_EARLIER and pressed_in(i), (label_of[i], earlier_take_outs(i), pressed_in(i))
for i in listed:
    first, press = reader.CAUSES[label_of[i]]
    assert (earlier_take_outs(i) == 0) == first and pressed_in(i) == press, (label_of[i], earlier_take_outs(i), pressed_in(i))
# Each time a body newly comes into control (the start, after the gate, after the re-entry), its first take-out is a
# listed one.
for start in [0] + [j for j, s in enumerate(stages) if s in ('gate', 'reenter')]:
    later = [i for i in shots if period_start(i) == start]
    assert later and label_of[later[0]] in reader.CAUSES and reader.CAUSES[label_of[later[0]]][0], start


# Each picture with its partner: the same number of presses before it in its body, modulo 2 (the same next body), and
# the same block. A picture '-2' comes after an odd number of presses in its body, '-1' after an even one.
def presses_before(i):
    start = period_start(i)
    return len([j for j in range(start, i) if stages[j] == KW + 'arm'])


for i in compared:
    label = label_of[i]
    assert presses_before(i) % 2 == (1 if label.endswith('-2') else 0), (label, presses_before(i))
# The order of the pictures of one comparison: in each time in control, the k-th picture with the step on and the k-th
# after off (the same next body) come in the same order (threebody9's fault: the control pictures in the other order).
for c in ('c1', 'c2'):
    on = [label_of[i][len(c) + 7:] for i in compared if label_of[i].startswith(c + '-paint-')]
    off = [label_of[i][len(c) + 5:] for i in compared if label_of[i].startswith(c + '-off-')]
    assert on == off, (c, on, off)
# Before the gate an even number of presses in the first body, so that the gate throws to the body it threw to in
# threebody9 (beta: MEASURED, its c2 pictures 041 to 044), whose settled look is the reference REF['beta'].
assert presses_before(i_gate) % 2 == 0
# The throw's series: right before the gate, after the watch. MEASURED logs/hands-off-threebody9.txt: the gate stage
# lasted 12.7 s (11:19:46.684 to the next stage at 11:19:59.413), the puck was thrown 5.55 s after the gate probe began
# (feel-threebody9-gate.json, step 'thrown' at 5554 ms) and the probe began 0.81 s after the stage line. The series' last
# picture (count - 1) x gap after its first must come before the gate stage ends: at most 10.5 s.
assert stages[i_gate - 1] == S + 'series-%d-%d-throw' % (reader.THROW_COUNT, reader.THROW_GAP) and stages[i_gate - 2] == P + 'watch'
assert (reader.THROW_COUNT - 1) * reader.THROW_GAP <= 10500
assert stages[i_gate - 3] == KW + 'state' and stages[i_gate - 4] == 'idle' and stages[i_gate - 5] == P + 'put-away:4'
# Each 'arm' comes with the puck away (an idle before it) and a take-out right after it. An arm presses only while the
# puck is in hand and aiming, at the latest about 12.4 s after its start (key-walk 226-236); so from each arm to the next
# stage that can bring the puck out other than its own take-out (a later take-out, the gate's tap) at least 13 s of the
# runner's own waits, round trips not counted; the same between two arms (stage 8's rule).
WAIT = {'idle': 5}


def waits(a, b):
    total = 0
    for s in stages[a + 1:b]:
        if s in WAIT:
            total += WAIT[s]
        elif s.startswith('script:') and len(s.split(':')) == 4:
            total += int(s.split(':')[3])
    return total


arms = [i for i, s in enumerate(stages) if s == KW + 'arm']
assert len(arms) == len(reader.COMPARED) + len([x for x in reader.CAUSES.values() if x[1]]) == 12
for i in arms:
    assert stages[i + 1].startswith(P + 'take-out:') and stages[i - 1] == 'idle', i
outs = [i for i, s in enumerate(stages) if s.startswith(P + 'take-out:') or s == 'gate']
for i in arms:
    end = i_re if i < i_re else len(stages)
    later = [j for j in outs if i + 1 < j < end]
    if later:
        assert waits(i, later[0]) >= 13, (i, later[0], waits(i, later[0]))
for a, b in zip(arms, arms[1:]):
    if not a < i_re < b:
        assert waits(a, b) >= 13, (a, b, waits(a, b))

REQUIRED = ('tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
            'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-puck-key.js mod\\three-body-colours.js '
            'mod\\candidate\\three-body-puck-paint.js ' + ' '.join('runtime\\puck-textures\\ready\\%s\\T_DualityPuck_BCL.png' % b for b in ('alpha', 'beta', 'omega')) + ' '
            'mod\\probe\\three-body-facts.js mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js mod\\probe\\three-body-puck-textures.js '
            'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\check-puck-textures.py tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py '
            'tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-three-body-stage10.py')

HEADER = ['@echo off',
          'rem Three bodies, stage 10: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68) with ONE session patch for this',
          'rem session only: stage10\\session.patch = stage 3\'s session-runner.patch (the runner) followed by stage 10\'s',
          'rem launcher-paint.patch (the launcher). With it the three-body start writes runtime\\three-body-paint-root.js (the',
          'rem project folder and the light mode emissive-top as two globals) and puts it and mod\\candidate\\three-body-puck-paint.js',
          'rem (version 4) into the setup\'s step list after the colours step and before the readiness step: 44 steps. The live',
          'rem launcher must not name the paint step before the session (checked), the patched one must name it (checked), and',
          'rem after the session it must not again (checked). No word is sent to the step before it shows: the setup installs it',
          'rem at every range entry. The session sends it only state, off and on (on once, after off): the probes take the puck',
          'rem out, press the puck key before every picture that is compared (key-walk arm), read the puck\'s materials and take',
          'rem pictures; the gate throws with the step on while the textures probe watches and a series of 24 pictures runs; off',
          'rem and on in the first body, off in the second; then a second range entry where the setup installs the step again.',
          'rem Each time a body newly comes into control (entry 1, after the gate, entry 2) one take-out comes first whose',
          'rem picture is never compared (with a press after the gate, without one at the entries), and one later take-out',
          'rem without a press ends entry 2: these four pictures are listed only, to tell apart what ends the game\'s arcs.',
          'rem A watcher keeps a copy of the setup\'s result file of each entry (logs\\range-setup-result-' + TAG + '-entry-N.txt).',
          'rem Terms: terms.md here. Made by make_stage10_cmd.py from ..\\stage9\\run-stage9.cmd. The patch is taken out again',
          'rem afterwards; the runner, the launcher and the readiness step are checked by their hashes.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']

text = original


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody9\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n', 'set PATCH=tools\\pending\\three-body\\stage10\\session.patch\n')
swap('-before-threebody9 and', '-before-' + TAG + ' and')
a = text.index('for %%F in (%PATCH% ') + len('for %%F in (%PATCH% ')
b = text.index(') do if not exist %%F (echo %time% %%F is missing', a)
text = text[:a] + REQUIRED + text[b:]
swap('rem The live launcher must not name the paint step (else the setup installs it and this session\'s on is a second one). Read only.\n',
     'rem The live launcher must not name the paint step before the session: the session patch puts it in for this session only. Read only.\n')
# The earlier try's copies: the watcher's too.
swap('for %%F in (logs\\range-setup-result-%TAG%.txt logs\\practice-readiness-%TAG%.json logs\\range-bridge-%TAG%.txt) do if exist %%F del %%F\n',
     'for %%F in (logs\\range-setup-result-%TAG%.txt logs\\practice-readiness-%TAG%.json logs\\range-bridge-%TAG%.txt logs\\%TAG%-setup-watch.txt '
     'logs\\%TAG%-setup-watch-stop.txt logs\\range-setup-result-%TAG%-entry-*.txt) do if exist %%F del %%F\n')
# The small step's file before the run (there or not, size, time).
swap('call :puckfiles logs\\%TAG%-puck-textures-before.txt\n',
     'call :puckfiles logs\\%TAG%-puck-textures-before.txt\n'
     'rem runtime\\three-body-paint-root.js (the launcher writes it at every three-body start; it holds this machine\'s folder):\n'
     'rem there or not, its size and time, never its contents. Read only.\n'
     'call :rootfile before\n')
swap('echo %time% session patch applied to tools\\run-hands-off-session.ps1 >> %SERIES%\n',
     'echo %time% session patch applied to tools\\run-hands-off-session.ps1 and tools\\start-merged.ps1 >> %SERIES%\n'
     'rem The patched launcher must name the paint step and the small step now (the setup installs them). Read only.\n'
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && '
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-paint-root" tools\\start-merged.ps1 > nul && '
     '(echo %time% the patched launcher names the paint step and the small step >> %SERIES%) || '
     '(echo %time% !!!!! the patched launcher does NOT name the paint step and the small step ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% '
     '& echo !!!!! the patched launcher does not name the paint step; see %SERIES% & goto restore)\n')
WATCH = ('powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=\'logs\\range-setup-result.txt\'; $stop=\'logs\\%TAG%-setup-watch-stop.txt\'; '
         '$log=\'logs\\%TAG%-setup-watch.txt\'; $seen=[datetime]::MinValue; if(Test-Path -LiteralPath $p){ $seen=(Get-Item -LiteralPath $p).LastWriteTimeUtc }; '
         'Add-Content -LiteralPath $log -Encoding ascii -Value (\'watch started; the result file before the run written \' + $seen.ToString(\'o\')); '
         '$n=0; $end=[datetime]::UtcNow.AddSeconds(1800); '
         'while(!(Test-Path -LiteralPath $stop) -and [datetime]::UtcNow -lt $end){ Start-Sleep -Milliseconds 500; '
         'if(!(Test-Path -LiteralPath $p)){ continue }; $t=(Get-Item -LiteralPath $p).LastWriteTimeUtc; '
         'if($t -le $seen -or ([datetime]::UtcNow - $t).TotalSeconds -lt 3){ continue }; $b=$null; '
         'try{ $s=[IO.FileStream]::new((Resolve-Path -LiteralPath $p).Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]\'ReadWrite, Delete\'); '
         'try{ $b=New-Object byte[] ($s.Length); $null=$s.Read($b,0,$b.Length) } finally { $s.Dispose() } } catch { continue }; '
         'if((Get-Item -LiteralPath $p).LastWriteTimeUtc -ne $t){ continue }; $n++; '
         '[IO.File]::WriteAllBytes((Join-Path (Get-Location) (\'logs\\range-setup-result-%TAG%-entry-\' + $n + \'.txt\')),$b); $seen=$t; '
         'Add-Content -LiteralPath $log -Encoding ascii -Value (\'copy {0}: {1} bytes, the result file written {2}\' -f $n,$b.Length,$t.ToString(\'o\')) }; '
         'Add-Content -LiteralPath $log -Encoding ascii -Value (\'watch ended: {0} copies{1}\' -f $n,$(if(Test-Path -LiteralPath $stop){\'\'}else{\' (TIME LIMIT)\'}))"')
swap('echo %time% starting %TAG% >> %SERIES%\n',
     'rem The in-game setup writes logs\\range-setup-result.txt anew at every range entry, and the runner\'s copy keeps only the last.\n'
     'rem A watcher (started here, in the background) copies each finished version (unchanged for 3 s) to\n'
     'rem logs\\range-setup-result-%TAG%-entry-N.txt and writes its own lines to logs\\%TAG%-setup-watch.txt. It reads the result\n'
     'rem file only (shared, as the bridge-log copy below reads the bridge log), and ends when logs\\%TAG%-setup-watch-stop.txt\n'
     'rem appears (written right after the runner returns) or after 1800 s.\n'
     'start "" /b ' + WATCH + '\n'
     'echo %time% the setup watch is started >> %SERIES%\n'
     'echo %time% starting %TAG% >> %SERIES%\n')
swap('echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%\n',
     'echo %time% finished %TAG% (runner exit %errorlevel%) >> %SERIES%\n'
     'echo stop> logs\\%TAG%-setup-watch-stop.txt\n')
swap(':restored\n',
     ':restored\n'
     'rem After the session the launcher must not name the paint step (the patch is out). Read only.\n'
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && '
     '(echo %time% !!!!! after the session the live launcher NAMES the paint step ^(tools\\start-merged.ps1^) >> %SERIES% '
     '& echo !!!!! after the session the live launcher names the paint step; see %SERIES%) || '
     '(echo %time% after the session the live launcher does not name the paint step >> %SERIES%)\n')
swap('call :puckfiles logs\\%TAG%-puck-textures-after.txt\n',
     'call :puckfiles logs\\%TAG%-puck-textures-after.txt\n'
     'call :rootfile after\n')
swap(':shots\n',
     ':rootfile\n'
     'rem Whether runtime\\three-body-paint-root.js is there, its size and last-write time, into the series file; never its contents.\n'
     'powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=\'runtime\\three-body-paint-root.js\'; $v=\'not there\'; '
     'if(Test-Path -LiteralPath $p){ $i=Get-Item -LiteralPath $p; $v=(\'there, {0} bytes, written {1}\' -f $i.Length,$i.LastWriteTimeUtc.ToString(\'o\')) }; '
     'Add-Content -LiteralPath \'%SERIES%\' -Encoding ascii -Value (\'runtime\\three-body-paint-root.js %1 the run: \' + $v)"\n'
     'exit /b 0\n'
     '\n'
     ':shots\n')
swap('" tools\\read-three-body-stage9.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage10.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody9' not in text, [l for l in text.split('\n') if 'threebody9' in l][:3]
assert 'read-three-body-stage9.py' not in text and 'session-runner.patch\n' not in text
# The guards of the stage 9 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo',
             'apply --check %PATCH% 2>> %SERIES% ||', ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt',
             'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt', 'call :backup', 'call :settings logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'call :shots before', 'call :shots after', 'core.autocrlf=false',
             'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt',
             '/c:"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1', '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1',
             '/c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES', 'set PATCH=tools\\pending\\three-body\\stage10\\session.patch\n',
             'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', '(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)'):
    assert kept in text, kept
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
# The order: the read-only checks (the setup steps, the paint step not named, the other half) before git and the patch;
# the patched launcher's check right after the patch went in and before the watcher and the runner; the stop file right
# after the runner; the check after the session right at ':restored', before anything else there.
o = [text.index(x) for x in ('the live launcher puts mod/three-body-puck-key.js', 'three-body-puck-paint" tools', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not',
                             'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%', 'the patched launcher names the paint step', 'start "" /b powershell',
                             '-File tools\\run-hands-off-session.ps1', 'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n',
                             'after the session the live launcher does not name', 'if not exist logs\\hands-off-%TAG%.txt (echo %time% %TAG% did not start')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    row = max(text.split('\n'), key=len)
    sys.exit('STOPPED, nothing written: line %d of the command is %d characters, over %d (cmd.exe cuts a line at 8,191): %s ... %s'
             % (text.split('\n').index(row) + 1, longest, LIMIT, row[:60], row[-60:]))
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with io.open(os.path.join(here, 'run-stage10.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
total = sum(WAIT.get(s, 0) for s in stages) + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
print('written session.patch (%d bytes: %d + %d) and run-stage10.cmd: %d lines, longest %d characters, %d stages (%d script stages, %d pictures: %d single, %d in the throw\'s series); '
      'the runner\'s own waits %d s' % (len(patch), len(parts[0]), len(parts[1]), text.count('\n'), longest, len(stages), len(numbered), len(reader.SHOTS),
                                       len(reader.SINGLES), reader.THROW_COUNT, total))
