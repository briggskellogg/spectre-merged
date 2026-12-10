"""Stage 2, second try (tag threebody2b): session-b.patch = stage 2's session patch plus one change to the readiness
step for the session, and run-stage2b.cmd = stage 2's command with the third file in its patch proof.
Every replacement must match the stated number of times."""
import io
import os
import subprocess
import sys

root = sys.argv[1]
scratch = sys.argv[2]
git = sys.argv[3]
stage2 = os.path.join(root, 'tools', 'pending', 'three-body', 'stage2')
STEP = 'mod/candidate/finish-practice-readiness.js'

# ---- the readiness step's hunk
with io.open(os.path.join(root, STEP), 'r', encoding='utf-8', newline='') as handle:
    step = handle.read()
assert '\r' not in step, 'the readiness step is expected with LF line ends'
changed = step


def once(text, old, new):
    assert text.count(old) == 1, (text.count(old), old[:70])
    return text.replace(old, new)


changed = once(changed,
               " if(expected===3){\n"
               "  const presentation=global.localThreeBodyPresentation;\n"
               "  if(!presentation||typeof presentation.report!=='function'||!presentation.report().active)\n"
               "   throw Error('Three-body Practice presentation is not active');\n"
               " }\n", "")
changed = once(changed, "(function(){\n if(typeof GWorld==='undefined')return 'Aux';\n",
               "(function(){try{return (function(){\n if(typeof GWorld==='undefined')return 'Aux';\n")
assert changed.endswith("})();\n") and changed.count("\n})();\n") == 1
changed = changed[:-len("})();\n")] + "})();}catch(e){return JSON.stringify({ready:false,error:String(e).slice(0,160)});}})();\n"
work = os.path.join(scratch, 's2b-diff')
for side, body in (('a', step), ('b', changed)):
    folder = os.path.join(work, side, 'mod', 'candidate')
    os.makedirs(folder, exist_ok=True)
    with io.open(os.path.join(folder, 'finish-practice-readiness.js'), 'w', encoding='utf-8', newline='') as handle:
        handle.write(body)
diff = subprocess.run([git, '-c', 'core.autocrlf=false', 'diff', '--no-index', '--no-color', 'a/' + STEP, 'b/' + STEP],
                      cwd=work, capture_output=True)
hunk = diff.stdout.decode('utf-8')
assert diff.returncode == 1 and hunk.startswith('diff --git '), (diff.returncode, hunk[:200], diff.stderr[:200])
hunk = hunk.replace('a/a/' + STEP, 'a/' + STEP).replace('b/b/' + STEP, 'b/' + STEP)
assert 'a/a/' not in hunk and 'b/b/' not in hunk
with io.open(os.path.join(stage2, 'session.patch'), 'r', encoding='utf-8', newline='') as handle:
    base = handle.read()
assert base.endswith('\n')
with io.open(os.path.join(stage2, 'session-b.patch'), 'w', encoding='utf-8', newline='') as handle:
    handle.write(base + hunk)
with io.open(os.path.join(stage2, 'readiness-step-for-the-session.patch'), 'w', encoding='utf-8', newline='') as handle:
    handle.write(hunk)
print('session-b.patch written: %d + %d lines' % (base.count('\n'), hunk.count('\n')))

# ---- the command
with io.open(os.path.join(stage2, 'run-stage2.cmd'), 'r', encoding='ascii', newline='') as handle:
    text = handle.read()
assert '\n' not in text.replace('\r\n', '')
text = text.replace('\r\n', '\n')


def swap(old, new, times=1):
    global text
    assert text.count(old) == times, (text.count(old), old[:90])
    text = text.replace(old, new)


BS = chr(92)
two = 'tools' + BS + 'run-hands-off-session.ps1 and tools' + BS + 'start-merged.ps1'
three = 'tools' + BS + 'run-hands-off-session.ps1, tools' + BS + 'start-merged.ps1 and mod' + BS + 'candidate' + BS + 'finish-practice-readiness.js'
head_old = text[:text.index('setlocal DisableDelayedExpansion')]
head_new = '\n'.join([
    '@echo off',
    'rem Three bodies, stage 2, second try: ONE unattended session, tag threebody2b, on the staged test build v81 by the',
    'rem same route as the first try (threebody2), which stopped at the last setup step: the readiness step, as it stands',
    'rem in the live folder, asks for another route' + "'" + 's label display when there are three bodies. session-b.patch (here) is',
    'rem stage 2' + "'" + 's session patch plus one change to that step for this session: the demand is left out, and a failing',
    'rem step answers with its reason. The patch is put into the runner, the launcher and the readiness step and taken',
    'rem out again afterwards; both steps are checked by the three files' + "'" + ' hashes. Terms: terms.md here.',
    'rem It is started only on the owner' + "'" + 's go-ahead; one go-ahead covers this one launch.',
    'rem DO NOT CLOSE THE WINDOW THIS RUNS IN: the runner puts the saved settings back only when it ends by itself,',
    'rem and this command takes the patch out only when the runner has returned.',
    ''])
swap(head_old, head_new)
swap('set TAG=threebody2', 'set TAG=threebody2b')
swap('set PATCH=tools' + BS + 'pending' + BS + 'three-body' + BS + 'stage2' + BS + 'session.patch',
     'set PATCH=tools' + BS + 'pending' + BS + 'three-body' + BS + 'stage2' + BS + 'session-b.patch')
swap('-before-threebody2', '-before-threebody2b')
swap('for %%F in (%PATCH% tools' + BS + 'run-hands-off-session.ps1 tools' + BS + 'start-merged.ps1 ',
     'for %%F in (%PATCH% tools' + BS + 'run-hands-off-session.ps1 tools' + BS + 'start-merged.ps1 mod' + BS + 'candidate' + BS + 'finish-practice-readiness.js ')
print('lines naming the two patched files:', text.count(two))
text = text.replace(two, three)
swap("foreach($f in 'tools" + BS + "run-hands-off-session.ps1','tools" + BS + "start-merged.ps1'){",
     "foreach($f in 'tools" + BS + "run-hands-off-session.ps1','tools" + BS + "start-merged.ps1','mod" + BS + "candidate" + BS + "finish-practice-readiness.js'){")
swap('if($r.Count -ne 2){ exit 1 }', 'if($r.Count -ne 3){ exit 1 }')
swap("if($l -cnotmatch '^[0-9A-F]{64}  tools.'){ exit 1 }", "if($l -cnotmatch '^[0-9A-F]{64}  [a-z]+.'){ exit 1 }")
for old, new in (("two files' hashes", "three files' hashes"), ('their two hashes', 'their three hashes'), ('holds two', 'holds three'),
                 ('The two files', 'The three files'), ('of the runner and of the launcher', 'of the runner, the launcher and the readiness step'),
                 ('the hashes of the runner and the launcher', 'the hashes of the runner, the launcher and the readiness step'),
                 ('The runner and the launcher are NOT', 'The runner, the launcher and the readiness step are NOT'),
                 ('the runner and the launcher are NOT', 'the runner, the launcher and the readiness step are NOT'),
                 ('THE RUNNER AND THE LAUNCHER ARE NOT', 'THE RUNNER, THE LAUNCHER AND THE READINESS STEP ARE NOT'),
                 ('The runner and the launcher count as restored', 'The runner, the launcher and the readiness step count as restored'),
                 ('the runner or the launcher', 'the runner, the launcher or the readiness step')):
    print('  %-48s %d' % (old, text.count(old)))
    text = text.replace(old, new)
assert 'threebody2 ' not in text and 'threebody2,' not in text
assert all(ord(ch) < 128 for ch in text) and '\t' not in text
with io.open(os.path.join(stage2, 'run-stage2b.cmd'), 'w', encoding='ascii', newline='') as handle:
    handle.write(text.replace('\n', '\r\n'))
print('written run-stage2b.cmd: %d lines, longest %d characters' % (text.count('\n'), max(len(l) for l in text.split('\n'))))
