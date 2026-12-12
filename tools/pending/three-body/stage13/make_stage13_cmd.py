"""Make tools/pending/three-body/stage13/session.patch and run-stage13.cmd (session threebody13), or check them.

session.patch: the runner change of stage 3 (../stage3/session-runner.patch, the runner only) followed by the launcher
change of stage 13 (launcher-early.patch here, made by make_launcher_patch.py here: the key step line of the three-body
setup list names version 4 of the candidate, mod/candidate/three-body-puck-key-4.js, with the check text
"check":"three-body-puck-key:4:cancel-early-ask:installed", in the place of version 3), byte for byte, one after the
other. Neither is changed here. The live launcher (tools/start-merged.ps1, read only) must hold stage 10's paint change and
stage 12's key change (version 3 with its check text) and not version 4; the launcher patch's index line must name the
live launcher's blob (it was made against the launcher as it is); else nothing is written.

run-stage13.cmd, from stage 12's command (../stage12/run-stage12.cmd, made by its generator for a launcher that named
version 1 of the key step): every guard of it kept (the refusal of a second start and of a running game, the required
files, the refusal of a copy of either setup step under mod\\candidate, the ready folder, the patch-in and patch-out proof
by the hashes of the runner, the launcher and the readiness step, the settings backup and checks, the mod\\candidate and
runtime\\puck-textures listings before and after, the root file's lines, the setup watch, the copies of the readiness
reply, the setup result and the bridge log). Changed: the tag, the header, the patch, the required files (the stage 13
reader, version 4 and version 3 of the key step), the stage list (tools/read-three-body-stage13.py PLAN, checked here),
the reader and its exit sentence, the series line of the launcher state it was made for, and the launcher guards, made
for the live launcher as it is now (blob e3e344d: it names version 3 with the check text of mode cancel):
  before the session  the live launcher puts version 3 of the key step and the colours step into the list; names the
                      paint step and the small step; names version 3 with its check text; does not name version 4 (else
                      nothing starts);
  once the patch is in  the patched launcher names the paint step and the small step; names version 4 with its check
                      text; no longer names version 3's step line (else the patch comes out and nothing starts);
  after the session   the live launcher does not name version 4; names version 3 with its check text; names the paint
                      step and the small step.

Asserted on the plan: every trial has its watcher start, all its pages of rows right after it, then the key step's and
the paint step's state; every press of a recording after the one before with the 80 ms hold over, the last one's hold
over before the recording's end and at least 1,500 ms recorded after it; each body's and entry's later baseline right
after its first one, the puck put away in between; the runner waits out the recording before its rows; no word to the
key step but 'key-state' (never an install word, never the key step with no word: that would install it); no setup step
of before sent; the paint step only 'state'; a picture series right before the start of one trial of each body (a5, b2),
a single picture after the states of a5, b2 and e1; the last script stage before each leave is not the key step; the
command's longest line under 8,000 characters (cmd.exe cuts at 8,191). Every replacement must match exactly the stated
number of times.

usage: python make_stage13_cmd.py <project folder> [--check]
  --check  writes nothing: makes both files in memory and compares them byte for byte with the files here; exit 0
           only when both are the same (so the files are what this generator makes for the launcher as it is now)."""
import hashlib
import importlib.util
import io
import os
import re
import sys

root = sys.argv[1]
CHECK = '--check' in sys.argv[2:]
TAG = 'threebody13'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage13')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage12', 'run-stage12.cmd')
spec = importlib.util.spec_from_file_location('stage13_reader', os.path.join(root, 'tools', 'read-three-body-stage13.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
CHECK_TEXT = 'three-body-puck-key:4:cancel-early-ask:installed'
CHECK_V3 = 'three-body-puck-key:3:cancel:installed'
V3_LINE = "@('mod/candidate/three-body-puck-key-2.js',"

# ---- 0. the live launcher (read only)
with open(os.path.join(root, 'tools', 'start-merged.ps1'), 'rb') as handle:
    launcher_bytes = handle.read()
launcher = launcher_bytes.decode('utf-8', 'replace')
names_paint = "@('mod/candidate/three-body-puck-paint.js'," in launcher
names_root = 'three-body-paint-root' in launcher
names_v3 = V3_LINE in launcher and CHECK_V3 in launcher
names_v4 = 'three-body-puck-key-4' in launcher or CHECK_TEXT in launcher
if not (names_paint and names_root and names_v3) or names_v4:
    sys.exit('STOPPED, nothing written: the live launcher is not in the state this generator knows (names the paint step %s, the small step %s, '
             'version 3 of the key step with its check text %s, version 4 %s; wanted yes, yes, yes, no)' % (names_paint, names_root, names_v3, names_v4))
MADE_FOR = reader.MADE_FOR

# ---- 1. the session patch
RUNNER_PATCH = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'session-runner.patch')
LAUNCHER_PATCH = os.path.join(here, 'launcher-early.patch')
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
assert m and blob.startswith(m.group(1).decode()), 'launcher-early.patch was not made against the live launcher (its index line %s, the live blob %s)' % (
    m.group(1) if m else None, blob[:12])
added = [l for l in parts[1].split(b'\n') if l.startswith(b'+') and not l.startswith(b'+++')]
removed = [l for l in parts[1].split(b'\n') if l.startswith(b'-') and not l.startswith(b'---')]
assert removed == [b"-        @('mod/candidate/three-body-puck-key-2.js', \"${q}check${q}:${q}" + CHECK_V3.encode() + b"${q}\"),"], removed
assert b"+        @('mod/candidate/three-body-puck-key-4.js', \"${q}check${q}:${q}" + CHECK_TEXT.encode() + b"${q}\")," in added, added
assert len([l for l in added if not l.startswith(b'+#')]) == 1, added
patch = b''.join(parts)

# ---- 2. the plan
stages = reader.STAGES
P, S, W, K, PAINT, KW = reader.P, reader.S, reader.W, reader.K, reader.PAINT, reader.KW
assert K == 'script:mod/candidate/three-body-puck-key-4.js'
numbered = [s for s in stages if s.startswith('script:')]
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
# The runner (tools/run-hands-off-session.ps1): 'script:<file>[:<word>[:<seconds>]]', the file under mod/probe or
# mod/candidate, the word of [A-Za-z0-9._-] (empty allowed), the seconds a number.
for s in numbered:
    q = s.split(':')
    assert len(q) <= 4 and re.match(r'^mod/(probe|candidate)/[A-Za-z0-9._-]+\.js$', q[1]) and re.match(r'^[A-Za-z0-9._-]*$', q[2] if len(q) > 2 else ''), s
    assert len(q) < 4 or q[3].isdigit(), s
assert set(s for s in stages if not s.startswith('script:')) == set(['threebody', 'idle', 'gate', 'leave', 'reenter'])
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 1 and stages.count('leave') == 2
i_re, i_gate = stages.index('reenter'), stages.index('gate')
# No setup step of before is sent; the paint step only 'state'; the key step only 'key-state' (no install word, and
# never with no word: that would install it in the default mode); neither version 3 nor version 1 of the key step.
assert not [s for s in stages if 'three-body-colours.js' in s or 'three-body-puck-key.js' in s or 'three-body-paint-root' in s or 'three-body-puck-key-2.js' in s]
assert set(s for s in stages if s.startswith(PAINT)) <= set([PAINT + 'state', PAINT + 'state:%d' % reader.SETTLE])
cand = [s for s in stages if s.startswith(K)]
assert cand and set(cand) == set([K + ':key-state']), set(cand)
# The last script stage before each leave is not the key step.
for i, s in enumerate(stages):
    if s == 'leave':
        before = [x for x in stages[:i] if x.startswith('script:')][-1]
        assert not before.startswith(K), (i, before)
HOLD = 80
starts = [i for i, s in enumerate(stages) if s.startswith(W + 'start-')]
labels = []
for i in starts:
    mm = re.match(r'^start-([a-z0-9]{1,24})-(\d+)-press-(\d+(?:-\d+){0,2}):(\d+)$', stages[i][len(W):])
    assert mm, stages[i]
    lab, ms, at, wait = mm.group(1), int(mm.group(2)), [int(x) for x in mm.group(3).split('-')], int(mm.group(4))
    labels.append(lab)
    assert at == reader.presses_of(lab), (lab, at)
    assert 1 <= ms <= 8000 and all(at[k] + HOLD < at[k + 1] for k in range(len(at) - 1)) and at[-1] + HOLD < ms and ms - at[-1] >= 1500, stages[i]
    assert wait * 1000 >= ms, stages[i]
    k = i + 1
    assert stages[k:k + reader.PAGES] == [W + 'rows-%s-%d' % (lab, p) for p in range(1, reader.PAGES + 1)], (lab, stages[k:k + reader.PAGES])
    assert stages[k + reader.PAGES] == K + ':key-state' and stages[k + reader.PAGES + 1].startswith(PAINT + 'state'), (lab, stages[k + reader.PAGES:k + reader.PAGES + 2])
assert labels == reader.TRIALS and len(set(labels)) == len(labels), labels
assert len([s for s in stages if s.startswith(W)]) == len(starts) * (1 + reader.PAGES)
assert set(reader.PART.values()) == set('ADBE') and set(reader.MODE_OF.values()) == set(['cancel-early-ask'])
# a3 two presses 700 ms apart; a4 two presses 110 ms apart (the hold over in between).
assert reader.presses_of('a3') == [300, 1000] and reader.presses_of('a4') == [300, 410] and reader.accepted_of('a3') == [0, 1] and reader.accepted_of('a4') == [0]
# The pictures: a series right before the start of one trial of each body (a5 the first body, b2 the second), a single
# picture after the states of a5, b2 and e1.
for lab in ('a5', 'b2'):
    i = next(j for j in starts if stages[j].startswith(W + 'start-%s-' % lab))
    assert stages[i - 1] == S + 'series-%d-%d-%s' % (reader.SERIES_COUNT, reader.SERIES_GAP, lab)
for lab in ('a5', 'b2', 'e1'):
    i = next(j for j in starts if stages[j].startswith(W + 'start-%s-' % lab))
    assert stages[i + reader.PAGES + 2] == PAINT + 'state:%d' % reader.SETTLE and stages[i + reader.PAGES + 3] == S + 'shot-%ss:1' % lab
assert len([s for s in stages if s.startswith(S + 'series-') or s.startswith(S + 'shot-')]) == 5 and reader.SINGLES == ['a5s', 'b2s', 'e1s']
# The baselines: each the first take-out of its body's time in control.
assert labels[0] == 'base1' and stages.index(W + 'start-base1-2500-press-300:3') == stages.index('idle') + 1
assert next(j for j in starts if stages[j].startswith(W + 'start-c2base-')) == i_gate + 5
assert stages[i_gate - 3:i_gate] == [P + 'put-away:4', 'idle', K + ':key-state'] and stages[i_gate + 1:i_gate + 5] == ['idle', KW + 'state', PAINT + 'state', K + ':key-state']
assert stages[i_re + 1:i_re + 6] == [reader.F, KW + 'state', reader.CR + 'state', PAINT + 'state', K + ':key-state'] and stages[i_re + 6].startswith(W + 'start-e2base-')
for key, later in sorted(reader.LATER.items()):
    ib = next(j for j in starts if stages[j].startswith(W + 'start-%s-' % key))
    il = next(j for j in starts if stages[j].startswith(W + 'start-%s-' % later))
    assert il == ib + reader.PAGES + 4 and stages[il - 1] == P + 'put-away:2' and reader.presses_of(later) == [reader.PRESS_AT], (key, later)
    assert reader.GROUPS[key] == [key, later] and reader.PART[key] == reader.PART[later]
assert set(reader.BASELINES) == set(x for g in reader.GROUPS.values() for x in g) and len(reader.BASELINES) == 6
i6 = next(j for j in starts if stages[j].startswith(W + 'start-a6-'))
assert stages[i6 - 3:i6] == [P + 'put-away:2', P + 'take-out:4', K + ':key-state']
# The second entry ends with its trial e1, its picture, the puck put away, the pictures' state, the disposal, the leave.
assert stages[-6:] == [S + 'shot-e1s:1', P + 'put-away:2', S + 'state', P + 'dispose', 'threebody', 'leave'], stages[-6:]

# ---- 3. the command
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 12 command is not CRLF throughout'
text = original.replace('\r\n', '\n')

REQUIRED_OLD = 'tools\\read-three-body-stage6.py tools\\read-three-body-stage12.py mod\\candidate\\three-body-puck-key-2.js mod\\probe\\three-body-pullout.js)'
REQUIRED_NEW = ('tools\\read-three-body-stage6.py tools\\read-three-body-stage13.py mod\\candidate\\three-body-puck-key-4.js mod\\candidate\\three-body-puck-key-2.js '
                'mod\\probe\\three-body-pullout.js)')
HEADER = ['@echo off',
          'rem Three bodies, stage 13: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). Made for: ' + MADE_FOR + '.',
          'rem The session patch is stage 3\'s session-runner.patch followed by stage 13\'s launcher-early.patch (the key step line',
          'rem of the three-body setup list names version 4 of the candidate, mod\\candidate\\three-body-puck-key-4.js, in its default',
          'rem mode cancel-early-ask, with its check text, in the place of version 3), applied for this session only and taken out',
          'rem afterwards (the runner, the launcher and the readiness step checked by their hashes). The start\'s own setup installs',
          'rem the key step at both range entries; the session sends it no install word. The watcher mod\\probe\\three-body-pullout.js',
          'rem presses the puck key with the puck in hand and aiming while it looks at every engine frame (2.5 s, the press at',
          'rem 0.3 s; two presses in two trials), the paint the puck carries read at every look; two baseline take-outs per body',
          'rem and entry (the first and a later one); the throw through the gate; the second body; a second range entry. Two',
          'rem series of 20 pictures (one trial of each body) and three single pictures. Terms: terms.md here. Made by',
          'rem make_stage13_cmd.py from ..\\stage12\\run-stage12.cmd.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


FS = '"%SystemRoot%\\System32\\findstr.exe" /l /c:'
NAMED = FS + '"@(\'mod/candidate/three-body-puck-paint.js\'," tools\\start-merged.ps1 > nul && ' + FS + '"three-body-paint-root" tools\\start-merged.ps1 > nul'
KEY2 = FS + '"three-body-puck-key-2" tools\\start-merged.ps1 > nul'
KEY4 = FS + '"three-body-puck-key-4" tools\\start-merged.ps1 > nul'
V3 = FS + '"' + V3_LINE + '" tools\\start-merged.ps1 > nul && ' + FS + '"' + CHECK_V3 + '" tools\\start-merged.ps1 > nul'
V3_STEP = FS + '"' + V3_LINE + '" tools\\start-merged.ps1 > nul'
swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody12\n', 'set TAG=' + TAG + '\n')
swap('set PATCH=tools\\pending\\three-body\\stage12\\session.patch\n', 'set PATCH=tools\\pending\\three-body\\stage13\\session.patch\n')
swap('-before-threebody12 and', '-before-' + TAG + ' and')
swap(REQUIRED_OLD, REQUIRED_NEW)
MADE_FOR_12 = ('this command was made for a live launcher that names the paint step and the small step and not the candidate key step '
               '(session patch: the runner and the key step line)')
swap('echo %time% ' + MADE_FOR_12 + ' >> %SERIES%\n', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n')
# Before the session: the two steps of before (version 3 and the colours step) put into the list by the live launcher.
swap('rem The live launcher must put both steps into the setup\'s step list itself (this session sends no step). Read only.\n'
     + FS + '"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1 > nul && ' + FS + '"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1 > nul && '
     '(echo %time% the live launcher puts mod/three-body-puck-key.js and mod/three-body-colours.js into the setup\'s step list >> %SERIES%)',
     'rem The live launcher must put both steps into the setup\'s step list itself (this session sends no step): version 3 of the key\n'
     'rem step (stage 12\'s change) and the colours step. Read only.\n'
     + V3_STEP + ' && ' + FS + '"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1 > nul && '
     '(echo %time% the live launcher puts mod/candidate/three-body-puck-key-2.js and mod/three-body-colours.js into the setup\'s step list >> %SERIES%)')
# Before the session: the paint change there; version 3 with its check text there; version 4 not.
lines = text.split('\n')
refuse = [l for l in lines if l.startswith(KEY2 + ' && (echo %time% !!!!! the live launcher NAMES the candidate key step')]
assert len(refuse) == 1
swap('rem The live launcher must name the paint step and the small step (stage 10\'s change, kept) and must not name the candidate\n'
     'rem key step before the session: the session patch puts it in for this session only. Read only.\n',
     'rem The live launcher must name the paint step and the small step (stage 10\'s change, kept), must name version 3 of the key\n'
     'rem step with its check text (stage 12\'s change, kept) and must not name version 4 before the session: the session patch\n'
     'rem puts version 4 in for this session only. Read only.\n')
swap(refuse[0] + '\n',
     V3 + ' && (echo %time% the live launcher names version 3 of the key step with its check text >> %SERIES%) || '
     '(echo %time% !!!!! the live launcher does NOT name version 3 of the key step with its check text ^(tools\\start-merged.ps1^): this command was made for a launcher '
     'that names it; nothing is started >> %SERIES% & echo !!!!! the live launcher does not name version 3 of the key step; see %SERIES% & goto done)\n'
     + KEY4 + ' && (echo %time% !!!!! the live launcher NAMES version 4 of the key step ^(tools\\start-merged.ps1^): these terms do not hold; nothing is started >> %SERIES% '
     '& echo !!!!! the live launcher names version 4 of the key step; see %SERIES% & goto done) || (echo %time% the live launcher does not name version 4 of the key step >> %SERIES%)\n')
# Once the patch is in: version 4 with its check text, version 3's step line no longer.
lines = text.split('\n')
p1 = [l for l in lines if l.startswith(KEY2 + ' && ' + FS + '"three-body-puck-key:3:cancel:installed"')]
p2 = [l for l in lines if 'the patched launcher still names version 1' in l and l.startswith('"%SystemRoot%')]
assert len(p1) == 1 and len(p2) == 1
swap('rem The patched launcher must name the candidate key step with its check text, and no longer version 1. Read only.\n' + p1[0] + '\n' + p2[0] + '\n',
     'rem The patched launcher must name version 4 of the key step with its check text, and no longer version 3\'s step line. Read only.\n'
     + KEY4 + ' && ' + FS + '"' + CHECK_TEXT + '" tools\\start-merged.ps1 > nul && (echo %time% the patched launcher names version 4 of the key step with its check text >> %SERIES%) || '
     '(echo %time% !!!!! the patched launcher does NOT name version 4 of the key step with its check text ^(tools\\start-merged.ps1^); nothing is started >> %SERIES% '
     '& echo !!!!! the patched launcher does not name version 4 of the key step; see %SERIES% & goto restore)\n'
     + V3_STEP + ' && (echo %time% !!!!! the patched launcher still names version 3 of the key step '
     '^(tools\\start-merged.ps1^); nothing is started >> %SERIES% & echo !!!!! the patched launcher still names version 3; see %SERIES% & goto restore)\n')
# After the session: version 4 out, version 3 and the paint change still there.
lines = text.split('\n')
after = [l for l in lines if l.startswith(KEY2 + ' && (echo %time% !!!!! after the session the live launcher NAMES the candidate key step')]
assert len(after) == 1
swap('rem After the session the live launcher must not name the candidate key step (the patch is out) and must still name the paint step\n'
     'rem and the small step. Read only.\n' + after[0] + '\n',
     'rem After the session the live launcher must not name version 4 of the key step (the patch is out) and must still name version 3\n'
     'rem with its check text, the paint step and the small step. Read only.\n'
     + KEY4 + ' && (echo %time% !!!!! after the session the live launcher NAMES version 4 of the key step ^(tools\\start-merged.ps1^) >> %SERIES% & echo !!!!! after the '
     'session the live launcher names version 4 of the key step; see %SERIES%) || (echo %time% after the session the live launcher does not name version 4 of the key step >> %SERIES%)\n'
     + V3 + ' && (echo %time% after the session the live launcher names version 3 of the key step with its check text >> %SERIES%) || '
     '(echo %time% !!!!! after the session the live launcher does NOT name version 3 of the key step with its check text ^(tools\\start-merged.ps1^) >> %SERIES% '
     '& echo !!!!! after the session the live launcher does not name version 3 of the key step; see %SERIES%)\n')
swap('" tools\\read-three-body-stage12.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage13.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody12' not in text and 'threebody11' not in text, [l for l in text.split('\n') if 'threebody1' in l and TAG not in l][:3]
assert 'read-three-body-stage12.py' not in text and 'stage12\\session.patch' not in text
assert 'the candidate key step' not in text and 'version 1 of the key step' not in text and "@('mod/three-body-puck-key.js'," not in text
assert text.count('the patched launcher names the paint step and the small step >>') == 1 and '"three-body-puck-paint" tools' not in text
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo', 'apply --check %PATCH% 2>> %SERIES% ||',
             ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt', 'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt',
             'call :backup', 'call :settings logs\\%TAG%-settings-after.txt', 'fc.exe" logs\\%TAG%-settings-before.txt logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt',
             'call :shots before', 'call :shots after', 'core.autocrlf=false', 'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt', 'call :rootfile before', 'call :rootfile after',
             '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1',
             'set PATCH=tools\\pending\\three-body\\stage13\\session.patch\n', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not exist', 'start "" /b powershell',
             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', 'echo %time% ' + MADE_FOR + ' >> %SERIES%\n',
             'the live launcher names version 3 of the key step with its check text >>', 'the live launcher NAMES version 4 of the key step',
             'the patched launcher names version 4 of the key step with its check text', 'the patched launcher still names version 3',
             'after the session the live launcher does not name version 4 of the key step', 'after the session the live launcher names version 3 of the key step with its check text',
             'the patched launcher names the paint step and the small step >> %SERIES%', 'after the session the live launcher names the paint step and the small step'):
    assert kept in text, kept
assert text.count(NAMED) == 3 and text.count(KEY4) == 3 and text.count(V3) == 2 and text.count(V3_STEP) == 4 and KEY2 not in text
assert text.count('-File tools\\run-hands-off-session.ps1 -Tag') == 1 and text.count('find.exe" /i "Spectre"') == 1
o = [text.index(x) for x in ('echo ===== series started', 'echo %time% ' + MADE_FOR, 'the live launcher puts mod/candidate/three-body-puck-key-2.js',
                             'the live launcher names the paint step and the small step >>', 'the live launcher names version 3 of the key step with its check text >>',
                             'the live launcher does not name version 4 of the key step >>',
                             'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"', '"%GIT%" -c core.autocrlf=false apply %PATCH%',
                             'the patched launcher names the paint step and the small step >>',
                             'the patched launcher names version 4 of the key step with its check text', 'the patched launcher still names version 3',
                             'start "" /b powershell', '-File tools\\run-hands-off-session.ps1',
                             'echo stop> logs\\%TAG%-setup-watch-stop.txt', '\n:restore\n', '\n:restored\n', 'after the session the live launcher does not name version 4 of the key step',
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
summary = ('session.patch %d bytes; run-stage13.cmd %d bytes, %d lines, longest %d characters; %d stages (%d script stages, %d trials, '
           '%d pictures: %d single, %d in series); the runner\'s own waits %d s' % (len(patch), len(command), text.count('\n'), longest, len(stages), len(numbered),
                                                                                  len(labels), len(reader.SHOTS), len(reader.SINGLES), len(reader.SHOTS) - len(reader.SINGLES), total))
if CHECK:
    same = []
    for name, data in (('session.patch', patch), ('run-stage13.cmd', command)):
        try:
            with open(os.path.join(here, name), 'rb') as handle:
                same.append(handle.read() == data)
        except OSError:
            same.append(False)
    print('check (nothing written): session.patch %s, run-stage13.cmd %s; %s' % ('the same' if same[0] else 'DIFFERS', 'the same' if same[1] else 'DIFFERS', summary))
    sys.exit(0 if all(same) else 1)
with open(os.path.join(here, 'session.patch'), 'wb') as handle:
    handle.write(patch)
with open(os.path.join(here, 'run-stage13.cmd'), 'wb') as handle:
    handle.write(command)
print('written: ' + summary)
