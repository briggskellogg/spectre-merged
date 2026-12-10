"""Make tools/pending/three-body/stage4/run-stage4.cmd from stage 3's command: the same guards, the same session patch
(stage 3's session-runner.patch, unchanged) and proofs; another tag, stage list and reader; three more required files;
and the session copy of the step.

The runner's 'script:' stage sends only files under mod/probe or mod/candidate (tools/run-hands-off-session.ps1,
Invoke-ScriptStage). The step lives at mod/three-body-puck-key.js, so for this one session the command copies it,
byte for byte (checked with fc /b), to mod/candidate/three-body-puck-key.js after the patch is in, and deletes that
copy on every path that may have made it. It refuses to start if such a file is there already.
Every replacement must match exactly the stated number of times."""
import io
import os
import sys

root = sys.argv[1]
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3', 'run-stage3.cmd')
dst_dir = os.path.join(root, 'tools', 'pending', 'three-body', 'stage4')
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\r\n' in text and '\n' not in text.replace('\r\n', ''), 'stage 3 command is not CRLF throughout'
text = text.replace('\r\n', '\n')


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


F = 'script:mod/probe/three-body-facts.js:read'
K = 'script:mod/candidate/three-body-puck-key.js:install'
W = 'script:mod/probe/three-body-key-walk.js:'
S = 'script:mod/probe/screen-shot.js:'
# Script numbers in brackets: tools/read-three-body-stage4.py reads the replies by them.
stages = ['threebody', F + ':2',                                    # [1]
          K, W + 'state',                                           # [2] [3]
          W + 'walk:12', W + 'state', F, S + 'shot-after-walk',     # [4] [5] [6] [7]
          W + 'during-swap:14', W + 'state', F, S + 'shot-after-swap',   # [8] [9] [10] [11]
          'threebody', S + 'state', 'leave', 'reenter',            # [12]
          F, W + 'state', K, W + 'state',                           # [13] [14] [15] [16]
          W + 'choose-by-key:10', W + 'state', F, S + 'shot-before-gate',  # [17] [18] [19] [20]
          'gate', 'idle', F, W + 'state', S + 'shot-after-gate', S + 'state',  # [21] [22] [23] [24]
          'threebody', 'leave']
numbered = [s for s in stages if s.startswith('script:')]
assert len(numbered) == 24, len(numbered)
want = {2: K, 15: K, 4: W + 'walk:12', 8: W + 'during-swap:14', 17: W + 'choose-by-key:10', 14: W + 'state', 22: W + 'state',
        1: F + ':2', 6: F, 10: F, 13: F, 19: F, 21: F}
for n, s in want.items():
    assert numbered[n - 1] == s, (n, numbered[n - 1], s)

COPY = 'mod\\candidate\\three-body-puck-key.js'
head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 4: ONE unattended session, tag threebody4, on the staged test build v81, by stage 2\'s route',
    'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). On it one optional step:',
    'rem mod\\three-body-puck-key.js makes a further press of the puck action, with the puck in hand and aiming, choose the',
    'rem OTHER teammate as the next body; mod\\probe\\three-body-key-walk.js presses and reads; the gate stage throws the',
    'rem puck after a choice by the key. Terms: terms.md here. The step is sent from a byte-for-byte copy at',
    'rem ' + COPY + ', made after the patch is in and deleted on every path that may have made it.',
    'rem The launcher and the readiness step are the ones kept in the live folder; only the runner is patched for this',
    'rem one session (stage 3\'s session-runner.patch, unchanged) and the patch is taken out again afterwards; both steps are',
    'rem checked by the hashes of the runner, the launcher and the readiness step.',
    'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch out and deletes the copy only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody3', 'set TAG=threebody4')
swap('-before-threebody3', '-before-threebody4')
swap(' tools\\read-three-body-stage3.py mod\\probe\\three-body-choice.js) do if not exist',
     ' tools\\read-three-body-stage4.py mod\\probe\\three-body-key-walk.js mod\\three-body-puck-key.js) do if not exist')
# Before anything is changed: a file at the copy's place stops the series.
missing_line_end = 'is missing; the series stops >> %SERIES% & goto done)\n'
swap(missing_line_end, missing_line_end +
     'if exist ' + COPY + ' (echo %time% ' + COPY + ' exists already ^(a copy left by an earlier try, or another file^); remove it by hand; nothing is changed and nothing is started >> %SERIES% & goto done)\n')
# After the patch is in: the copy, checked byte for byte.
applied = 'echo %time% session patch applied to tools\\run-hands-off-session.ps1, tools\\start-merged.ps1 and mod\\candidate\\finish-practice-readiness.js >> %SERIES%\n'
swap(applied, applied +
     'copy /b /y mod\\three-body-puck-key.js ' + COPY + ' > nul 2>> %SERIES% || (echo %time% the session copy of the step could not be made; nothing is started >> %SERIES% & goto restore)\n'
     '"%SystemRoot%\\System32\\fc.exe" /b mod\\three-body-puck-key.js ' + COPY + ' > nul || (echo %time% the session copy of the step differs from mod\\three-body-puck-key.js; nothing is started >> %SERIES% & goto restore)\n'
     'echo %time% the step copied byte for byte to ' + COPY + ' for this session >> %SERIES%\n')
# On every path after the patch may have gone in: the copy goes.
swap(':restore\n', ':restore\n'
     'if exist ' + COPY + ' del ' + COPY + '\n'
     'if exist ' + COPY + ' (echo %time% !!!!! the session copy ' + COPY + ' could not be deleted: delete it by hand >> %SERIES% & echo !!!!! THE SESSION COPY OF THE STEP COULD NOT BE DELETED; see %SERIES%) else (echo %time% the session copy of the step is not in mod\\candidate ^(deleted or never made^) >> %SERIES%)\n')
swap('" tools\\read-three-body-stage3.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage4.py %TAG% > logs\\%TAG%-readings.txt')
swap('(readings in logs\\%TAG%-readings.txt; 0 only for an outcome A to D with no line marked)',
     '(readings in logs\\%TAG%-readings.txt; 0 only for the answer K with no line marked)')
swap('set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch', 'set PATCH=tools\\pending\\three-body\\stage3\\session-runner.patch')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody3' not in text, [l for l in text.split('\n') if 'threebody3' in l][:3]
assert 'three-body-choice' not in text and 'read-three-body-stage3' not in text
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
os.makedirs(dst_dir, exist_ok=True)
with io.open(os.path.join(dst_dir, 'run-stage4.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage4.cmd: %d lines, longest %d characters, %d stages (%d script stages)' % (text.count('\n'), longest, len(stages), len(numbered)))
