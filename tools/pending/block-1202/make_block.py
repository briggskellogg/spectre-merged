"""Write tools/pending/block-1202/run-block.cmd and runs.json: four unattended sessions one after another.
The block stops before a session if a game process is running, and after one that did not start. The setup patch for
grenade4 is applied just before that session and taken out again directly after it, whatever the session did.
The commands for switch3, grenade4c and grenade4 are taken from the notes that prepared them, not typed again.
Usage: make_block.py <project root>"""
import io, json, os, sys
root = sys.argv[1]
BS = chr(92)
HEAD = 'powershell -NoProfile -ExecutionPolicy Bypass -File tools' + BS + 'run-hands-off-session.ps1 '


def from_note(note, tag):
    text = io.open(os.path.join(root, note), encoding='utf-8').read()
    found = [l.strip() for l in text.splitlines() if l.strip().startswith('powershell -NoProfile') and ('-Tag %s ' % tag) in l]
    assert len(found) == 1, (tag, len(found))
    return found[0]


AIM = 'script:mod/probe/aim-matrix.js:'
COLLECT = [AIM + 'collect', AIM + 'collect-2', AIM + 'collect-3']
aim_stages = (['script:mod/probe/frame-cap.js:cap-240:2']
              + [AIM + 'run-stand', 'aimtraceonly', 'idle', 'idle'] + COLLECT
              + [AIM + 'run-move', 'aimtraceonly', 'aimtraceonly', 'idle', 'idle'] + COLLECT
              + [AIM + 'run-sprint', 'aimtraceonly', 'aimtraceonly', 'aimtraceonly', 'idle', 'idle'] + COLLECT
              + [AIM + 'run-air', 'aimtraceonly', 'idle'] + COLLECT
              + [AIM + 'run-stand', 'aimtraceonly', 'idle', 'idle'] + COLLECT
              + [AIM + 'dispose', 'leave', 'reenter', 'script:mod/probe/frame-cap.js:cap-240:2',
                 'script:mod/probe/screen-shot.js:series-64-400-aimmove', AIM + 'run-move:27'] + COLLECT
              + [AIM + 'dispose', 'leave'])
PATCH = 'tools' + BS + 'pending' + BS + 'allnight' + BS + 'grenade' + BS + 'explosion-notice-only-setup.patch'
runs = [
    {'tag': 'aimmove1', 'command': HEAD + '-Tag aimmove1 -IdleSeconds 5 -Stages ' + ','.join(aim_stages)},
    {'tag': 'switch3', 'command': from_note('tools/pending/allnight/switch/notes.md', 'switch3')},
    {'tag': 'grenade4c', 'command': from_note('tools/pending/allnight/grenade/note.md', 'grenade4c')},
    {'tag': 'grenade4', 'command': from_note('tools/pending/allnight/grenade/note.md', 'grenade4'), 'patch': PATCH},
]
log = 'logs' + BS + 'block-1202.txt'
GIT = 'git -c core.autocrlf=false '
lines = ['@echo off', 'cd /d "%~dp0..' + BS + '..' + BS + '.."', 'echo block started %date% %time% > ' + log]
for r in runs:
    tag, c = r['tag'], r['command']
    assert c.startswith(HEAD) and ('-Tag %s ' % tag) in c, tag
    assert not os.path.exists(os.path.join(root, 'logs', 'hands-off-%s.txt' % tag)), 'tag used: ' + tag
    assert not any(ch in c for ch in '%"&><|^()'), 'a character cmd would interpret in ' + tag
    for stage in c.split('-Stages ')[1].split(','):
        if stage.startswith('script:'):
            assert os.path.exists(os.path.join(root, stage.split(':')[1])), 'no such script: ' + stage
    lines += ['tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before ' + tag + '; the block stops >> ' + log + ' & goto done)']
    if r.get('patch'):
        lines += [GIT + 'apply ' + r['patch'] + ' >> ' + log + ' 2>&1',
                  'if errorlevel 1 (echo %time% the patch did not apply; ' + tag + ' is not run >> ' + log + ' & goto done)',
                  'echo %time% patch applied for ' + tag + ' >> ' + log]
    lines += ['echo %time% starting ' + tag + ' >> ' + log,
              c + ' > logs' + BS + 'runner-' + tag + '.out 2> logs' + BS + 'runner-' + tag + '.err',
              'echo %time% finished ' + tag + ' >> ' + log]
    if r.get('patch'):
        lines += [GIT + 'apply -R ' + r['patch'] + ' >> ' + log + ' 2>&1',
                  'if errorlevel 1 (echo %time% THE PATCH COULD NOT BE TAKEN OUT >> ' + log + ') else (echo %time% patch taken out >> ' + log + ')',
                  GIT + 'diff --quiet -- mod tools' + BS + 'range-setup-manifest.ps1 tools' + BS + 'start-merged.ps1 tools' + BS + 'test-range-setup-manifest.ps1',
                  'if errorlevel 1 (echo %time% SETUP FILES DIFFER FROM THE COMMIT >> ' + log + ') else (echo %time% setup files are as committed >> ' + log + ')',
                  'if exist mod' + BS + 'restore-local-explosion-notice-only.js echo %time% THE STEP FILE IS STILL THERE >> ' + log]
    lines += ['if not exist logs' + BS + 'hands-off-' + tag + '.txt (echo %time% ' + tag + ' did not start; the block stops >> ' + log + ' & goto done)',
              'timeout /t 8 /nobreak > nul']
lines += [':done', 'echo %time% block finished >> ' + log]
out = os.path.join(root, 'tools/pending/block-1202/run-block.cmd')
io.open(out, 'w', encoding='ascii', newline='\r\n').write('\n'.join(lines) + '\n')
io.open(os.path.join(root, 'tools/pending/block-1202/runs.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps(runs, indent=1) + '\n')
for r in runs:
    stages = r['command'].split('-Stages ')[1].split(',')
    print(r['tag'], 'stages', len(stages), 'patch' if r.get('patch') else '')
print('wrote run-block.cmd lines', len(lines))
