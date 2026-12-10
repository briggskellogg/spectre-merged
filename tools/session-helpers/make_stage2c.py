"""Stage 2, third run (tag threebody2c): the same session and reader as threebody2b, through the launcher and the
readiness step as they are now kept in the live folder. Only the runner is patched for the session
(stage3/session-runner.patch). Every replacement must match the stated number of times."""
import io
import os
import sys

root = sys.argv[1]
stage2 = os.path.join(root, 'tools', 'pending', 'three-body', 'stage2')
BS = chr(92)
with io.open(os.path.join(stage2, 'run-stage2b.cmd'), 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\n' not in text.replace('\r\n', '')
text = text.replace('\r\n', '\n')


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 2, third run: ONE unattended session, tag threebody2c, on the staged test build v81: the',
    'rem same stages and reader as threebody2b, now through the launcher and the readiness step as they are kept in',
    'rem the live folder since that session. Only the runner is patched for the session (stage3' + BS + 'session-runner.patch,',
    'rem the runner part of stage 2' + "'" + 's session patch). It is put in and taken out again afterwards; both steps are',
    'rem checked by the hashes of the runner, the launcher and the readiness step. Terms: terms.md here.',
    'rem It is started only on the owner' + "'" + 's go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch out only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody2b', 'set TAG=threebody2c')
swap('set PATCH=tools' + BS + 'pending' + BS + 'three-body' + BS + 'stage2' + BS + 'session-b.patch',
     'set PATCH=tools' + BS + 'pending' + BS + 'three-body' + BS + 'stage3' + BS + 'session-runner.patch')
swap('-before-threebody2b', '-before-threebody2c')
assert 'threebody2b' not in text.replace('as threebody2b', ''), [l for l in text.split('\n') if 'threebody2b' in l][:3]
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
with io.open(os.path.join(stage2, 'run-stage2c.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage2c.cmd: %d lines' % text.count('\n'))
