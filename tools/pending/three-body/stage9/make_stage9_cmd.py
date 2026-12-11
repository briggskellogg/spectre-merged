"""Make tools/pending/three-body/stage9/run-stage9.cmd from stage 8's command (../stage8/run-stage8.cmd): every guard of
it kept as it is (the refusal of a second start and of a running game, the required files, the refusal of a copy of
either setup step under mod\\candidate, the read-only checks that the live launcher puts both three-body steps into the
setup's step list and does not name the paint step, the patch-in and patch-out proof by the hashes of the runner, the
launcher and the readiness step, the series file, the settings backup and checks, the mod\\candidate listing before and
after, the listing of the files under runtime\\puck-textures before and after (names, sizes, times; never contents), the
pictures-folder count, the copies of the readiness reply, the setup result and the bridge log). The patch stays stage
3's session-runner.patch (the runner only). Changed: the tag (threebody9), the header's words, the required files (the
three ready pictures of the top half, T_DualityPuck_BCL, instead of six; the stage 9 reader), the stage list
(tools/read-three-body-stage9.py PLAN, the list the reader reads replies by; for version 4 of the step, nine light modes,
each with its series of four pictures), the reader. Added: a read-only check that
no ready picture of the other half (T_DualityPuck_BCL_02) is there without the owner's painted copy of it (the owner's
words: the other half keeps the game's colour; tools/prepare-puck-textures.py merge makes one only from the owner's
copy). Every replacement must match exactly the stated number of times. It stops, writing nothing, when a line of the
command would pass 8,000 characters (cmd.exe cuts a line at 8,191), and prints the longest line's length.

usage: python make_stage9_cmd.py <project folder>   (writes <project folder>/tools/pending/three-body/stage9/run-stage9.cmd)"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
TAG = 'threebody9'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage9')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage8', 'run-stage8.cmd')
spec = importlib.util.spec_from_file_location('stage9_reader', os.path.join(root, 'tools', 'read-three-body-stage9.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 8 command is not CRLF throughout'
original = original.replace('\r\n', '\n')

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
# The script stages as the terms list them (terms.md, "The stage list"), written out here and compared with the
# reader's own list, one per line: <file letter> <word>.
WRITTEN = """F read:2|KW state|CR state|PAINT state
P take-out:3|P read|P page-2|KW state|S shot-c1-game-1:1
P put-away:2|KW arm|P take-out:4|P read|P page-2|KW state|S shot-c1-game-2:1
PAINT on:2|PAINT state|KW state|S shot-c1-paint-2:1
P put-away:2|KW arm|P take-out:4|PAINT state|KW state|S shot-c1-paint-1:1
PAINT light-none|PAINT state|KW state|S series-4-130-light-none:1
PAINT light-emissive-top|PAINT state|KW state|S series-4-130-light-emissive-top:1
PAINT light-emissive-other|PAINT state|KW state|S series-4-130-light-emissive-other:1
PAINT light-point-top|PAINT state|KW state|S series-4-130-light-point-top:1
PAINT light-point-other|PAINT state|KW state|S series-4-130-light-point-other:1
PAINT light-emissive-top-point-other|PAINT state|KW state|S series-4-130-light-emissive-top-point-other:1
PAINT light-emissive|PAINT state|KW state|S series-4-130-light-emissive:1
PAINT light-point|PAINT state|KW state|S series-4-130-light-point:1
PAINT light-both|PAINT state|KW state|S series-4-130-light-both:1
PAINT light-emissive-top
P read|P page-2
P put-away:4|KW state|P watch|P watched|P page-2|PAINT state|F read|KW state|CR state
P take-out:3|P read|P page-2|PAINT state|KW state|S shot-c2-paint-1:1
P put-away:2|KW arm|P take-out:4|P read|P page-2|PAINT state|KW state|S shot-c2-paint-2:1
PAINT off:1|PAINT state|P read|P page-2|KW state|S shot-c2-off-2:1
P put-away:2|KW arm|P take-out:4|P read|P page-2|KW state|S shot-c2-off-1:1
P put-away:2|S state|P dispose|KW state
F read|KW state|CR state|PAINT state
P take-out:3|P read|P page-2|KW state|S shot-e2-c1-game-1:1
P put-away:4|KW state|KW state
P take-out:3|P read|P page-2|KW state|S shot-e2-c2-game-1:1
P put-away:2|KW arm|P take-out:4|P read|P page-2|KW state|S shot-e2-c2-game-2:1
P put-away:2|S state|P dispose"""
PREFIX = {'P': P, 'S': S, 'F': 'script:mod/probe/three-body-facts.js:', 'KW': KW, 'CR': CR, 'PAINT': PAINT}
WANT = [PREFIX[x.split(' ')[0]] + x.split(' ', 1)[1] for row in WRITTEN.split('\n') for x in row.split('|')]
stages = reader.STAGES
numbered = [s for s in stages if s.startswith('script:')]
assert numbered == WANT, [(i + 1, a, b) for i, (a, b) in enumerate(zip(numbered, WANT)) if a != b][:3] or (len(numbered), len(WANT))
assert len(set(r for _, r in reader.PLAN if r)) == len([r for _, r in reader.PLAN if r]) == len(numbered), 'every script stage has one role of its own'
assert all(',' not in s and ' ' not in s for s in stages)
# The runner splits a stage at ':' into file, word and seconds and refuses a word outside [A-Za-z0-9._-] and a file
# outside mod/probe and mod/candidate (tools/run-hands-off-session.ps1 334-336): no word may carry a ':' of its own.
for s in numbered:
    parts = s.split(':')
    assert len(parts) <= 4 and all(c.isalnum() or c in '._-' for c in (parts[2] if len(parts) > 2 else '')), s
    assert len(parts) < 4 or parts[3].isdigit(), s
    assert parts[1].startswith('mod/probe/') or parts[1] == 'mod/candidate/three-body-puck-paint.js', s
# The only step the session sends is the paint step, by its words; neither setup step is sent or copied.
assert not [s for s in stages if 'three-body-colours.js' in s or 'three-body-puck-key.js' in s or ':install' in s]
MODES = ('none', 'emissive-top', 'emissive-other', 'point-top', 'point-other', 'emissive-top-point-other', 'emissive', 'point', 'both')
assert tuple(reader.LIGHTS) == MODES and sorted(reader.MODES) == sorted(MODES) and reader.DEFAULT == 'emissive-top' and reader.VERSION == 4
assert sorted(set(s for s in stages if s.startswith(PAINT))) == sorted([PAINT + w for w in ('state', 'on:2', 'off:1')] + [PAINT + 'light-' + m for m in MODES])
assert stages.count(PAINT + 'on:2') == 1 and stages.count(PAINT + 'off:1') == 1
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 2
i_on, i_off, i_re = stages.index(PAINT + 'on:2'), stages.index(PAINT + 'off:1'), stages.index('reenter')
gates = [i for i, s in enumerate(stages) if s == 'gate']
assert i_on < gates[0] < i_off < i_re < gates[1]
# Every light word with the step on, before the gate; the default light again before the gate.
lights = [i for i, s in enumerate(stages) if s.startswith(PAINT + 'light-')]
assert all(i_on < i < gates[0] for i in lights) and stages[lights[-1]] == PAINT + 'light-emissive-top'
assert [stages[i][len(PAINT + 'light-'):] for i in lights] == list(MODES) + ['emissive-top']
# Each light word is followed by the step's state, the key-walk state and its own series of 4 pictures 130 ms apart.
for i in lights[:-1]:
    m = stages[i][len(PAINT + 'light-'):]
    assert stages[i + 1:i + 4] == [PAINT + 'state', KW + 'state', S + 'series-4-130-light-%s:1' % m], stages[i:i + 4]
# Before on: the game's look of both next bodies. Every picture right after a key-walk 'state'; every picture with the
# step on also right after the step's 'state'; nothing of the step after the leave but 'state'.
shots = [i for i, s in enumerate(stages) if s.startswith(S + 'shot-') or s.startswith(S + 'series-')]
for i in shots:
    assert stages[i - 1] == KW + 'state', stages[i]
    if i_on < i < i_off:
        assert stages[i - 2] == PAINT + 'state', stages[i]
for label in ('c1-game-1', 'c1-game-2'):
    assert stages.index(S + 'shot-%s:1' % label) < i_on
assert reader.SHOTS[:4] == ['c1-game-1', 'c1-game-2', 'c1-paint-2', 'c1-paint-1'] and len(reader.SHOTS) == 11 + 4 * len(MODES)
assert not [s for s in stages[i_re:] if s.startswith(PAINT) and s != PAINT + 'state']
# A series must have ended before the next stage: its last picture is (count - 1) x gap ms after its first, which the
# probe takes before it replies; the runner then waits the stage's trailing seconds (tools/run-hands-off-session.ps1
# 346-348: Start-Sleep after the reply). At least 0.5 s to spare.
for i in shots:
    word = stages[i].split(':')[2]
    if word.startswith('series-'):
        count, gap = int(word.split('-')[1]), int(word.split('-')[2])
        assert int(stages[i].split(':')[3]) * 1000 - (count - 1) * gap >= 500, stages[i]
# Each gate with the puck away (a put-away and an idle before it) and no key-walk sequence running (KW state right before
# it or before the watch).
for g in gates:
    k = g - 1 if stages[g - 1] == KW + 'state' else g - 2
    assert stages[k] == KW + 'state' and stages[k - 1] == 'idle' and stages[k - 2] == P + 'put-away:4', g
# Each 'arm' comes with the puck away (a put-away or an idle before it) and a take-out right after it. An arm presses
# only while the puck is in hand and aiming, at the latest about 12.4 s after its start (key-walk 226-236); so from each
# arm to the next stage that can bring the puck out other than its own take-out (a later take-out, a gate's tap) at
# least 13 s of the runner's own waits, round trips not counted; the same between two arms (stage 8's rule).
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
assert len(arms) == 5
for i in arms:
    assert stages[i + 1].startswith(P + 'take-out:') and (stages[i - 1].startswith(P + 'put-away:') or stages[i - 1] == 'idle'), i
outs = [i for i, s in enumerate(stages) if s.startswith(P + 'take-out:') or s == 'gate']
for i in arms:
    end = i_re if i < i_re else len(stages)
    later = [j for j in outs if i + 1 < j < end]
    if later:
        assert waits(i, later[0]) >= 13, (i, later[0], waits(i, later[0]))
for a, b in zip(arms, arms[1:]):
    if not a < i_re < b:
        assert waits(a, b) >= 13, (a, b, waits(a, b))

READY = ' '.join('runtime\\puck-textures\\ready\\%s\\T_DualityPuck_BCL.png' % b for b in ('alpha', 'beta', 'omega'))
REQUIRED = ('tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
            'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-puck-key.js mod\\three-body-colours.js '
            'mod\\candidate\\three-body-puck-paint.js ' + READY + ' '
            'mod\\probe\\three-body-facts.js mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js mod\\probe\\three-body-puck-textures.js '
            'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\check-puck-textures.py tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py '
            'tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-three-body-stage9.py')

HEADER = ['@echo off',
          'rem Three bodies, stage 9: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68) with stage 3\'s session-runner.patch',
          'rem (the runner only). The live launcher puts mod\\three-body-puck-key.js and mod\\three-body-colours.js into the setup\'s',
          'rem step list itself (checked read-only below; else nothing starts) and must not name the paint step (checked too).',
          'rem The session sends version 4 of the candidate step mod\\candidate\\three-body-puck-paint.js by the runner\'s script',
          'rem stage (words on, state, off and light-<mode> for nine light modes: none, emissive-top, emissive-other, point-top,',
          'rem point-other, emissive-top-point-other, emissive, point, both; it loads the pictures under runtime\\puck-textures\\ready',
          'rem and writes nothing): the top half of the puck and its light in the colour of the body the puck will move, the other',
          'rem half the game\'s (no ready picture of it without the owner\'s copy: checked below). On its default light, emissive-top,',
          'rem the step writes nothing on the other half. The probes take the puck out, press the puck key by its action name',
          'rem (key-walk arm), read the puck\'s materials and take pictures of the screen (single pictures on the default light, and',
          'rem a series of four for each light mode); the gate throws with the step on (the default light) while the textures probe',
          'rem watches; then off; then a second range entry without the step, gate included (the control).',
          'rem Terms: terms.md here. Made by make_stage9_cmd.py from ..\\stage8\\run-stage8.cmd. The patch is taken out again',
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
swap('set TAG=threebody8\n', 'set TAG=' + TAG + '\n')
swap('-before-threebody8 and', '-before-' + TAG + ' and')
a = text.index('for %%F in (%PATCH% ') + len('for %%F in (%PATCH% ')
b = text.index(') do if not exist %%F (echo %time% %%F is missing', a)
text = text[:a] + REQUIRED + text[b:]
swap('rem git, for the patch only: from PATH, else the usual install.\n',
     'rem The other half of the puck keeps the game\'s colour unless the owner painted it: a ready picture of it without the owner\'s\n'
     'rem copy beside it (runtime\\puck-textures\\<body>) stops everything. Read only.\n'
     'for %%B in (alpha beta omega) do if exist runtime\\puck-textures\\ready\\%%B\\T_DualityPuck_BCL_02.png if not exist runtime\\puck-textures\\%%B\\T_DualityPuck_BCL_02.png '
     '(echo %time% !!!!! runtime\\puck-textures\\ready\\%%B\\T_DualityPuck_BCL_02.png is there without the owner\'s copy ^(runtime\\puck-textures\\%%B^): '
     'these terms do not hold; nothing is started >> %SERIES% & echo !!!!! a ready picture of the other half without the owner\'s copy; see %SERIES% & goto done)\n'
     'echo %time% the ready folder holds no picture of the other half without the owner\'s copy >> %SERIES%\n'
     'rem git, for the patch only: from PATH, else the usual install.\n')
swap('" tools\\read-three-body-stage8.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage9.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody8' not in text, [l for l in text.split('\n') if 'threebody8' in l][:3]
assert 'read-three-body-stage8.py' not in text and 'T_DualityPuck_BCL_02.png runtime' not in text
# The guards of the stage 8 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo',
             'apply --check %PATCH% 2>> %SERIES% ||', ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt',
             'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt', 'call :backup', 'call :settings logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'call :shots before', 'call :shots after', 'core.autocrlf=false',
             'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt',
             '/c:"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1', '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1',
             '/c:"three-body-puck-paint" tools\\start-merged.ps1', 'set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n',
             '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ', '(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)'):
    assert kept in text, kept
# The order of the read-only checks: the setup steps, the paint step, the other half; all before git and the patch.
o = [text.index(x) for x in ('the live launcher puts mod/three-body-puck-key.js', 'three-body-puck-paint" tools', 'ready\\%%B\\T_DualityPuck_BCL_02.png if not', 'set "GIT=git"')]
assert o == sorted(o), o
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
# cmd.exe cuts a line at 8,191 characters: no line of the command may pass 8,000.
LIMIT = 8000
longest = max(len(l) for l in text.split('\n'))
if longest > LIMIT:
    row = max(text.split('\n'), key=len)
    sys.exit('STOPPED, nothing written: line %d of the command is %d characters, over %d (cmd.exe cuts a line at 8,191): %s ... %s'
             % (text.split('\n').index(row) + 1, longest, LIMIT, row[:60], row[-60:]))
with io.open(os.path.join(here, 'run-stage9.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
total = sum(WAIT.get(s, 0) for s in stages) + sum(int(s.split(':')[3]) for s in numbered if len(s.split(':')) == 4)
print('written run-stage9.cmd: %d lines, longest %d characters, %d stages (%d script stages, %d pictures); the runner\'s own waits %d s'
      % (text.count('\n'), longest, len(stages), len(numbered), len(reader.SHOTS), total))
