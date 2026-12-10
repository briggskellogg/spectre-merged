"""Make tools/pending/three-body/stage3/run-stage3.cmd from stage 2's command: the same guards, patch and proofs,
another tag, stage list and reader. Every replacement must match exactly the stated number of times."""
import io
import os
import sys

root = sys.argv[1]
src = os.path.join(root, 'tools', 'pending', 'three-body', 'stage2', 'run-stage2c.cmd')
dst_dir = os.path.join(root, 'tools', 'pending', 'three-body', 'stage3')
with io.open(src, 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\r\n' in text and '\n' not in text.replace('\r\n', ''), 'stage 2 command is not CRLF throughout'
text = text.replace('\r\n', '\n')


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:80])
    text = text.replace(old, new)


F = 'script:mod/probe/three-body-facts.js:read'
C = 'script:mod/probe/three-body-choice.js:'
S = 'script:mod/probe/screen-shot.js:'
P = 'script:mod/probe/first-aim-2.js:'
stages = ['threebody', F + ':2', F, C + 'engine', C + 'read',
          C + 'choose', F, S + 'shot-chosen-first', P + 'swap:4', F,
          C + 'choose', F, P + 'swap:4', F,
          C + 'choose', C + 'choose', C + 'ring', F,
          P + 'state', 'threebody', S + 'state', 'leave', 'reenter',
          F, 'threebody', C + 'choose', F, S + 'shot-before-gate',
          'gate', 'idle', F, C + 'read', S + 'shot-after-gate', S + 'state', 'threebody', 'leave']

head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 3: ONE unattended session, tag threebody3, on the staged test build v81, by stage 2\'s route',
    'rem (the launcher\'s in-game setup with the travel word; the launch target stays v68). On it one experiment:',
    'rem mod\\probe\\three-body-choice.js asks the game\'s own routine for the OTHER teammate as the next body, then the',
    'rem session presses the swap action and throws the puck through the gate to see where they go. Terms: terms.md here.',
    'rem The launcher and the readiness step are the ones kept in the live folder; only the runner is patched for this',
    'rem one session (session-runner.patch here) and the patch is taken out again afterwards; both steps are checked by',
    'rem the hashes of the runner, the launcher and the readiness step.',
    'rem It is started only on the owner\'s go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch out only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody2c', 'set TAG=threebody3')
swap('-before-threebody2c', '-before-threebody3')
swap(' tools\\read-three-body-stage2.py tools\\read-three-body-stage1.py) do if not exist',
     ' tools\\read-three-body-stage2.py tools\\read-three-body-stage1.py tools\\read-three-body-stage3.py mod\\probe\\three-body-choice.js) do if not exist')
swap('" tools\\read-three-body-stage2.py %TAG% > logs\\%TAG%-readings.txt', '" tools\\read-three-body-stage3.py %TAG% > logs\\%TAG%-readings.txt')
start = text.index(' -Stages ') + len(' -Stages ')
end = text.index(' > logs\\runner-%TAG%.out', start)
assert text[start:end].startswith('threebody,') and text[start:end].endswith(',leave'), text[start:start + 40]
text = text[:start] + ','.join(stages) + text[end:]
assert 'threebody2' not in text, [l for l in text.split('\n') if 'threebody2' in l][:3]
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
longest = max(len(l) for l in text.split('\n'))
assert longest < 8000, longest
os.makedirs(dst_dir, exist_ok=True)
with io.open(os.path.join(dst_dir, 'run-stage3.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage3.cmd: %d lines, longest %d characters, %d stages' % (text.count('\n'), longest, len(stages)))
