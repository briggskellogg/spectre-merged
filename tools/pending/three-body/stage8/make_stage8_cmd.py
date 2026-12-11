"""Make tools/pending/three-body/stage8/run-stage8.cmd from stage 7's third command (../stage7/run-stage7c.cmd): every
guard of it kept as it is (the refusal of a second start and of a running game, the required files, the refusal of a
copy of either setup step under mod\\candidate, the read-only check that the live launcher puts both three-body steps
into the setup's step list, the patch-in and patch-out proof by the hashes of the runner, the launcher and the readiness
step, the series file, the settings backup and checks, the mod\\candidate listing before and after, the listing of the
files under runtime\\puck-textures before and after (names, sizes, times; never contents), the pictures-folder count, the
copies of the readiness reply, the setup result and the bridge log). The patch stays stage 3's session-runner.patch (the
runner only). Changed: the tag (threebody8), the header's words, the required files (the paint step, the six pictures
under runtime\\puck-textures\\ready, the stage 8 reader), the stage list (tools/read-three-body-stage8.py PLAN, the list
the reader reads replies by), the reader and its exit words. Taken out: the making of the pictures folders (this session
writes no picture; a missing ready picture stops it before anything starts). Added: a read-only check that the live
launcher does NOT name the paint step (else the setup would install it and the session's 'on' would be a second one).
Every replacement must match exactly the stated number of times.

usage: python make_stage8_cmd.py <project folder>"""
import importlib.util
import io
import os
import sys

root = sys.argv[1]
TAG = 'threebody8'
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage8')
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage7', 'run-stage7c.cmd')
spec = importlib.util.spec_from_file_location('stage8_reader', os.path.join(root, 'tools', 'read-three-body-stage8.py'))
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
assert '\r\n' in original and '\n' not in original.replace('\r\n', ''), 'the stage 7 command is not CRLF throughout'
original = original.replace('\r\n', '\n')

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
# The script stage numbers as the terms list them (terms.md, "The stage list"), written out here and compared with the
# reader's own list and numbers.
WANT = {1: F + ':2', 2: KW + 'state', 3: CR + 'state', 4: PAINT + 'state', 5: P + 'take-out:3', 6: P + 'read', 7: P + 'page-2',
        8: KW + 'state', 9: S + 'shot-c1-game-1:1', 10: P + 'put-away:2', 11: KW + 'arm', 12: P + 'take-out:4', 13: KW + 'state',
        14: S + 'shot-c1-game-2:1', 15: PAINT + 'on:2', 16: PAINT + 'state', 17: KW + 'state', 18: S + 'shot-c1-paint-2:1',
        19: P + 'put-away:2', 20: KW + 'arm', 21: P + 'take-out:4', 22: PAINT + 'state', 23: KW + 'state', 24: S + 'shot-c1-paint-1:1',
        25: P + 'put-away:4', 26: KW + 'state', 27: P + 'watch', 28: P + 'watched', 29: P + 'page-2', 30: PAINT + 'state', 31: F,
        32: KW + 'state', 33: CR + 'state', 34: P + 'take-out:3', 35: PAINT + 'state', 36: KW + 'state', 37: S + 'shot-c2-paint-1:1',
        38: P + 'put-away:2', 39: KW + 'arm', 40: P + 'take-out:4', 41: PAINT + 'state', 42: KW + 'state', 43: S + 'shot-c2-paint-2:1',
        44: PAINT + 'off:1', 45: KW + 'state', 46: S + 'shot-c2-off-2:1', 47: P + 'read', 48: P + 'page-2', 49: P + 'put-away:2',
        50: KW + 'arm', 51: P + 'take-out:4', 52: KW + 'state', 53: S + 'shot-c2-game-1:1', 54: P + 'put-away:2', 55: S + 'state',
        56: PAINT + 'state', 57: P + 'dispose', 58: KW + 'state', 59: F, 60: KW + 'state', 61: CR + 'state', 62: PAINT + 'state',
        63: P + 'take-out:3', 64: P + 'read', 65: P + 'page-2', 66: KW + 'state', 67: S + 'shot-e2-game:1', 68: P + 'put-away:2',
        69: S + 'state', 70: P + 'dispose'}
ROLES = {'facts-first': 1, 'key-state-1': 2, 'colours-state-1': 3, 'paint-before': 4, 'take-out-1': 5, 'read-game': 6, 'read-game-page-2': 7,
         'kw-c1-game-1': 8, 'shot-c1-game-1': 9, 'put-away-1': 10, 'arm-1': 11, 'take-out-2': 12, 'kw-c1-game-2': 13, 'shot-c1-game-2': 14,
         'on': 15, 'paint-c1-paint-2': 16, 'kw-c1-paint-2': 17, 'shot-c1-paint-2': 18, 'put-away-2': 19, 'arm-2': 20, 'take-out-3': 21,
         'paint-c1-paint-1': 22, 'kw-c1-paint-1': 23, 'shot-c1-paint-1': 24, 'put-away-3': 25, 'kw-before-gate': 26, 'watch': 27,
         'watched': 28, 'watched-page-2': 29, 'paint-after-gate': 30, 'facts-after-gate': 31, 'key-after-gate': 32, 'colours-after-gate': 33,
         'take-out-4': 34, 'paint-c2-paint-1': 35, 'kw-c2-paint-1': 36, 'shot-c2-paint-1': 37, 'put-away-4': 38, 'arm-3': 39,
         'take-out-5': 40, 'paint-c2-paint-2': 41, 'kw-c2-paint-2': 42, 'shot-c2-paint-2': 43, 'off': 44, 'kw-c2-off-2': 45,
         'shot-c2-off-2': 46, 'read-off': 47, 'read-off-page-2': 48, 'put-away-5': 49, 'arm-4': 50, 'take-out-6': 51, 'kw-c2-game-1': 52,
         'shot-c2-game-1': 53, 'put-away-6': 54, 'shots-1': 55, 'paint-ended': 56, 'dispose-1': 57, 'key-end-1': 58, 'facts-entry-2': 59,
         'key-state-2': 60, 'colours-state-2': 61, 'paint-entry-2': 62, 'take-out-e2': 63, 'read-2': 64, 'read-2-page-2': 65,
         'kw-e2-game': 66, 'shot-e2-game': 67, 'put-away-e2': 68, 'shots-2': 69, 'dispose-2': 70}
stages = reader.STAGES
numbered = [s for s in stages if s.startswith('script:')]
assert len(numbered) == len(WANT), (len(numbered), len(WANT))
for n, s in WANT.items():
    assert numbered[n - 1] == s, (n, numbered[n - 1], s)
assert reader.NUMBERS == ROLES, sorted(set(reader.NUMBERS.items()) ^ set(ROLES.items()))
assert all(',' not in s and ' ' not in s for s in stages)
# The runner splits a stage at ':' into file, word and seconds and refuses a word outside [A-Za-z0-9._-] and a file
# outside mod/probe and mod/candidate (tools/run-hands-off-session.ps1 334-336): no word may carry a ':' of its own.
for s in numbered:
    parts = s.split(':')
    assert len(parts) <= 4 and all(c.isalnum() or c in '._-' for c in (parts[2] if len(parts) > 2 else '')), s
    assert len(parts) < 4 or parts[3].isdigit(), s
    assert parts[1].startswith('mod/probe/') or parts[1] == 'mod/candidate/three-body-puck-paint.js', s
# The only step the session sends is the paint step, by its three words; neither setup step is sent or copied.
assert not [s for s in stages if 'three-body-colours.js' in s or 'three-body-puck-key.js' in s or ':install' in s]
assert sorted(set(s for s in stages if s.startswith(PAINT))) == sorted([PAINT + 'state', PAINT + 'on:2', PAINT + 'off:1'])
assert stages.count(PAINT + 'on:2') == 1 and stages.count(PAINT + 'off:1') == 1
assert stages[0] == 'threebody' and stages[-2:] == ['threebody', 'leave'] and stages.count('reenter') == 1 and stages.count('gate') == 1
# Order: before on the game's look of both next bodies; on before the paint pictures; the gate with the step on and the
# puck away, the watch right before it; off before its picture and the read after it; everything of the step before the
# leave; the second entry reads only.
i_on, i_off, i_gate, i_re = stages.index(PAINT + 'on:2'), stages.index(PAINT + 'off:1'), stages.index('gate'), stages.index('reenter')
for label in ('c1-game-1', 'c1-game-2'):
    assert stages.index(S + 'shot-%s:1' % label) < i_on
for label in ('c1-paint-2', 'c1-paint-1', 'c2-paint-1', 'c2-paint-2'):
    i = stages.index(S + 'shot-%s:1' % label)
    assert i_on < i < i_off and stages[i - 1] == KW + 'state' and stages[i - 2] == PAINT + 'state', label
for label in ('c1-game-1', 'c1-game-2', 'c2-off-2', 'c2-game-1', 'e2-game'):
    i = stages.index(S + 'shot-%s:1' % label)
    assert stages[i - 1] == KW + 'state', label
assert i_on < i_gate < i_off < i_re
assert stages[i_gate - 1] == P + 'watch' and stages[i_gate - 2] == KW + 'state' and stages[i_gate - 3] == 'idle' and stages[i_gate - 4] == P + 'put-away:4'
assert stages[i_off + 1] == KW + 'state' and stages[i_off + 2] == S + 'shot-c2-off-2:1' and stages[i_off + 3] == P + 'read'
assert reader.SHOTS == [s.split(':')[2][len('shot-'):] for s in stages if s.startswith(S + 'shot-')]
assert not [s for s in stages[i_re:] if s.startswith(PAINT) and s != PAINT + 'state']
# Each 'arm' comes with the puck away (a put-away before it) and a take-out right after it. An arm presses only while the
# puck is in hand and aiming, at the latest about 12.4 s after its start (key-walk 226-236: a wait capped at 12 s, 150 ms,
# then the press); so from each arm to the next stage that can bring the puck out other than its own take-out (a later
# take-out, the gate's tap) at least 13 s of the runner's own waits, round trips not counted. An arm's sequence ends about
# 8.8 s after its start when the press is made (150 ms, 250 ms, the 6 s wait for a body change that does not come, 1.2 s),
# at the latest 19.2 s after it; a second arm while one runs is refused by the probe (key-walk 278) and the reader marks it.
WAIT = {'idle': 5}


def waits(a, b):
    """The runner's own waits between stage a and stage b (exclusive), in seconds, and the number of stages between."""
    total = 0
    for s in stages[a + 1:b]:
        if s in WAIT:
            total += WAIT[s]
        elif s.startswith('script:') and len(s.split(':')) == 4:
            total += int(s.split(':')[3])
    return total, b - a - 1


arms = [i for i, s in enumerate(stages) if s == KW + 'arm']
assert len(arms) == 4
for i in arms:
    assert stages[i + 1].startswith(P + 'take-out:') and (stages[i - 1].startswith(P + 'put-away:') or stages[i - 1] == 'idle'), i
outs = [i for i, s in enumerate(stages) if s.startswith(P + 'take-out:') or s == 'gate']
# (After 'reenter' the controller is a new one and a running sequence ends at its next tick, key-walk 259.)
for i in arms:
    later = [j for j in outs if i + 1 < j < i_re]
    if later:
        t, n = waits(i, later[0])
        assert t >= 13, (i, later[0], t)
for a, b in zip(arms, arms[1:]):
    t, n = waits(a, b)
    assert t >= 13, (a, b, t)

READY = ' '.join('runtime\\puck-textures\\ready\\%s\\%s.png' % (b, t) for b in ('alpha', 'beta', 'omega') for t in ('T_DualityPuck_BCL', 'T_DualityPuck_BCL_02'))
REQUIRED = ('tools\\run-hands-off-session.ps1 tools\\start-merged.ps1 mod\\candidate\\finish-practice-readiness.js tools\\three-body-practice.ps1 '
            'runtime\\native\\build-v81.json runtime\\native\\LocalRangeBridge-v81-candidate.dll mod\\three-body-puck-key.js mod\\three-body-colours.js '
            'mod\\candidate\\three-body-puck-paint.js ' + READY + ' '
            'mod\\probe\\three-body-facts.js mod\\probe\\three-body-key-walk.js mod\\probe\\three-body-colour-read.js mod\\probe\\three-body-puck-textures.js '
            'mod\\probe\\screen-shot.js mod\\probe\\through-gate.js tools\\check-puck-textures.py tools\\read-three-body-stage1.py tools\\read-three-body-stage2.py '
            'tools\\read-three-body-stage4.py tools\\read-three-body-stage5.py tools\\read-three-body-stage6.py tools\\read-three-body-stage8.py')

HEADER = ['@echo off',
          'rem Three bodies, stage 8: ONE unattended session, tag ' + TAG + ', on the staged test build v81, by stage 2\'s route',
          'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68) with stage 3\'s session-runner.patch',
          'rem (the runner only). The live launcher puts mod\\three-body-puck-key.js and mod\\three-body-colours.js into the setup\'s',
          'rem step list itself (checked read-only below; else nothing starts) and must not name the paint step (checked too).',
          'rem The session sends the candidate step mod\\candidate\\three-body-puck-paint.js by the runner\'s script stage (words on,',
          'rem state, off; it loads the pictures under runtime\\puck-textures\\ready and writes nothing). The probes take the puck',
          'rem out, press the puck key by its action name (key-walk arm), read the puck\'s materials and take pictures of the',
          'rem screen: the game\'s look and the step\'s for each body the key offers, in the body in control at the start and in the',
          'rem body the gate\'s throw puts in control; the gate throws with the step on while the textures probe watches; then off,',
          'rem and a second range entry. Terms: terms.md here. Made by make_stage8_cmd.py from ..\\stage7\\run-stage7c.cmd. The',
          'rem patch is taken out again afterwards; the runner, the launcher and the readiness step are checked by their hashes.',
          'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
          'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
          'rem and this command takes the patch out only when the runner has returned.']

text = original


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


swap(text[:text.index('setlocal DisableDelayedExpansion')], '\n'.join(HEADER) + '\n')
swap('set TAG=threebody7c\n', 'set TAG=' + TAG + '\n')
swap('IS THERE: this session sends no step and must not find a copy of one.', 'IS THERE: this session sends neither setup step and must not find a copy of one.')
swap('-before-threebody7c and', '-before-' + TAG + ' and')
a = text.index('for %%F in (%PATCH% ') + len('for %%F in (%PATCH% ')
b = text.index(') do if not exist %%F (echo %time% %%F is missing', a)
text = text[:a] + REQUIRED + text[b:]
swap('rem git, for the patch only: from PATH, else the usual install.\n',
     'rem The live launcher must not name the paint step (else the setup installs it and this session\'s on is a second one). Read only.\n'
     '"%SystemRoot%\\System32\\findstr.exe" /l /c:"three-body-puck-paint" tools\\start-merged.ps1 > nul && (echo %time% !!!!! the live launcher NAMES the paint step ^(tools\\start-merged.ps1^): these terms do not hold; nothing is started >> %SERIES% & echo !!!!! the live launcher names the paint step; see %SERIES% & goto done) || (echo %time% the live launcher does not name the paint step >> %SERIES%)\n'
     'rem git, for the patch only: from PATH, else the usual install.\n')
swap('rem The puck\'s pictures folders (runtime\\puck-textures, outside the repository), made if not there; the owner\'s recoloured\n'
     'rem pictures go into alpha, beta and omega later. What the folders hold before the run: names, sizes, times, never contents.\n'
     'for %%D in (original original-early alpha beta omega) do if not exist runtime\\puck-textures\\%%D mkdir runtime\\puck-textures\\%%D\n',
     'rem What the puck\'s pictures folders (runtime\\puck-textures, outside the repository) hold before the run: names, sizes, times,\n'
     'rem never contents. The session writes nothing there; the list after the run must be the same.\n')
swap('" tools\\read-three-body-stage7.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage8.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody7' not in text, [l for l in text.split('\n') if 'threebody7' in l][:3]
assert 'read-three-body-stage7.py' not in text and 'original-early' not in text and 'mkdir runtime' not in text
# The guards of the stage 7 command, kept.
for kept in ('if exist logs\\hands-off-%TAG%.txt (echo', 'tasklist.exe', 'apply -R --check %PATCH% > nul 2> nul && (echo',
             'apply --check %PATCH% 2>> %SERIES% ||', ':restore\nrem The patch comes out on every path', 'call :hash logs\\%TAG%-runner-before.txt',
             'fc.exe" logs\\%TAG%-runner-before.txt logs\\%TAG%-runner-now.txt', 'call :backup', 'call :settings logs\\%TAG%-settings-after.txt',
             'call :newer logs\\range-setup-result.txt logs\\range-setup-result-%TAG%.txt', 'call :shots before', 'call :shots after', 'core.autocrlf=false',
             'for %%F in (mod\\candidate\\three-body-puck-key.js mod\\candidate\\three-body-colours.js) do if exist %%F',
             'call :candidates logs\\%TAG%-candidate-before.txt', 'fc.exe" logs\\%TAG%-candidate-before.txt logs\\%TAG%-candidate-after.txt',
             'call :puckfiles logs\\%TAG%-puck-textures-before.txt', 'call :puckfiles logs\\%TAG%-puck-textures-after.txt',
             '/c:"@(\'mod/three-body-puck-key.js\'," tools\\start-merged.ps1', '/c:"@(\'mod/three-body-colours.js\'," tools\\start-merged.ps1',
             'set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch\n', '-ThreeBodies -BuildVersion 81 -IdleSeconds 5 -Stages ',
             '(readings in logs\\%TAG%-readings.txt; 0 only for the answer Y with no line marked)'):
    assert kept in text, kept
# The paint-step check comes before git and the patch, after the setup-steps check.
assert text.index('three-body-puck-paint" tools') > text.index('the live launcher puts mod/three-body-puck-key.js') and text.index('three-body-puck-paint" tools') < text.index('set "GIT=git"')
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
with io.open(os.path.join(here, 'run-stage8.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage8.cmd: %d lines, longest %d characters, %d stages (%d script stages)' % (text.count('\n'), longest, len(stages), len(numbered)))
