"""Make tools/pending/three-body/stage4/run-stage4b.cmd from stage 4's own command run-stage4.cmd: every guard, the
session patch (stage 3's session-runner.patch, unchanged) and its proofs, the byte-for-byte session copy of the step
into mod/candidate with its check and its deletion on every path, the reader: all kept as they are. Changed: the tag
(threebody4b), the header's words, and the stage list (terms.md, "The second session").

The stage list adds, in the first entry: the probe's 'arm' right before the runner's 'gate' stage, with no wait of its
own (no ':<seconds>'), so that the arm's sequence and the gate run at once; then the walk again in the body the puck
placed. The script stage numbers are those tools/read-three-body-stage4.py reads by (asserted below).
Every replacement must match exactly the stated number of times.

usage: python make_stage4b_cmd.py <project folder>"""
import io
import os
import sys

root = sys.argv[1]
here = os.path.join(root, 'tools', 'pending', 'three-body', 'stage4')
src = os.path.join(here, 'run-stage4.cmd')
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\r\n' in text and '\n' not in text.replace('\r\n', ''), 'stage 4 command is not CRLF throughout'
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
          W + 'arm', 'gate', 'idle', F, W + 'state',                # [8] gate idle [9] [10]
          W + 'walk:12', W + 'state', F,                            # [11] [12] [13]
          W + 'during-swap:14', W + 'state', F, S + 'shot-after-swap',   # [14] [15] [16] [17]
          'threebody', S + 'state', 'leave', 'reenter',            # [18]
          F, W + 'state', K, W + 'state',                           # [19] [20] [21] [22]
          W + 'choose-by-key:10', W + 'state', F, S + 'shot-before-gate',  # [23] [24] [25] [26]
          'gate', 'idle', F, W + 'state', S + 'shot-after-gate', S + 'state',  # [27] [28] [29] [30]
          'threebody', 'leave']
numbered = [s for s in stages if s.startswith('script:')]
assert len(numbered) == 30, len(numbered)
want = {1: F + ':2', 2: K, 21: K, 3: W + 'state', 4: W + 'walk:12', 5: W + 'state', 6: F, 8: W + 'arm', 9: F, 10: W + 'state',
        11: W + 'walk:12', 12: W + 'state', 13: F, 14: W + 'during-swap:14', 15: W + 'state', 16: F, 19: F, 20: W + 'state',
        22: W + 'state', 23: W + 'choose-by-key:10', 24: W + 'state', 25: F, 27: F, 28: W + 'state'}
for n, s in want.items():
    assert numbered[n - 1] == s, (n, numbered[n - 1], s)
# The arm runs right before the first gate and has no wait of its own.
assert stages[stages.index(W + 'arm') + 1] == 'gate'
assert stages.count('gate') == 2 and stages.count('reenter') == 1 and stages.index('reenter') < len(stages) - 1 - stages[::-1].index('gate')
# The same numbers as the reader's constants (read from its text, not imported: it loads other readers on import).
reader = io.open(os.path.join(root, 'tools', 'read-three-body-stage4.py'), encoding='utf-8').read()
for needle in ('INSTALL_AT = (2, 21)', 'WALK_AT, WALK_STATE = 4, 5', 'ARM_AT, ARM_STATE = 8, 10', 'WALK2_AT, WALK2_STATE = 11, 12',
               'SWAP_AT, SWAP_STATE = 14, 15', 'DEAD_STATE = 20', 'KEY_AT, KEY_STATE = 23, 24',
               'FIRST_STATE, SECOND_STATE, AFTER_GATE_STATE = 3, 22, 28',
               "FACTS_AT = {'first': 1, 'after-walk': 6, 'after-arm-gate': 9, 'after-walk-2': 13, 'after-swap': 16, 'second-entry': 19,"):
    assert needle in reader, needle

head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 4, second session: ONE unattended session, tag threebody4b, on the staged test build v81, by',
    'rem stage 2\'s route (the launcher\'s in-game setup with the travel word; the launch target stays v68). On it one',
    'rem optional step: mod\\three-body-puck-key.js makes a further press of the puck action, with the puck in hand and',
    'rem aiming, choose the OTHER teammate as the next body; mod\\probe\\three-body-key-walk.js presses and reads. Added to',
    'rem the first session\'s list: the probe\'s arm beside the first gate stage (a choice inside the gate\'s own aim, which the gate then',
    'rem throws) and the walk again in the body the puck placed. Terms: terms.md here. Made by make_stage4b_cmd.py from',
    'rem run-stage4.cmd. The step is sent from a byte-for-byte copy at',
    'rem mod\\candidate\\three-body-puck-key.js, made after the patch is in and deleted on every path that may have made it.',
    'rem The launcher and the readiness step are the ones kept in the live folder; only the runner is patched for this',
    'rem one session (stage 3\'s session-runner.patch, unchanged) and the patch is taken out again afterwards; both steps are',
    'rem checked by the hashes of the runner, the launcher and the readiness step.',
    'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch out and deletes the copy only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody4\n', 'set TAG=threebody4b\n')
swap('-before-threebody4 and', '-before-threebody4b and')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
# Every threebody4 left is threebody4b; nothing of stage 3's is back.
assert all(text[i + len('threebody4'):i + len('threebody4') + 1] == 'b' for i in range(len(text)) if text.startswith('threebody4', i)), \
    [l for l in text.split('\n') if 'threebody4' in l.replace('threebody4b', '')][:3]
assert 'threebody3' not in text and 'three-body-choice' not in text and 'read-three-body-stage3' not in text
# The guards of run-stage4.cmd, kept.
for kept in ('if exist mod\\candidate\\three-body-puck-key.js (echo', 'copy /b /y mod\\three-body-puck-key.js mod\\candidate\\three-body-puck-key.js',
             'fc.exe" /b mod\\three-body-puck-key.js mod\\candidate\\three-body-puck-key.js', ':restore\nif exist mod\\candidate\\three-body-puck-key.js del',
             'apply -R --check %PATCH% > nul 2> nul && (echo', 'tasklist.exe', 'tools\\read-three-body-stage4.py %TAG% > logs\\%TAG%-readings.txt',
             'if exist logs\\hands-off-%TAG%.txt (echo', 'mod\\probe\\through-gate.js', 'mod\\probe\\three-body-key-walk.js mod\\three-body-puck-key.js'):
    assert kept in text, kept
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
with io.open(os.path.join(here, 'run-stage4b.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage4b.cmd: %d lines, longest %d characters, %d stages (%d script stages)' % (text.count('\n'), longest, len(stages), len(numbered)))
