"""Write tools/pending/block-1129/run-block.cmd from tools/pending/block-1129/runs.json: the runs one after another,
stopping if a game process is running; the setup-step patch is applied before the first run that needs it and taken
out again at the end whatever happened. Usage: make_block.py <project root>"""
import json, io, re, os, sys
root = sys.argv[1]
BS = chr(92)
runs = json.loads(io.open(os.path.join(root, 'tools/pending/block-1129/runs.json'), encoding='utf-8').read())
log = 'logs' + BS + 'block-1129.txt'
patch = 'tools' + BS + 'pending' + BS + 'v65-actor-state-machines-setup.patch'
need = {'asmsetup2', 'asmrecon2'}
head = 'powershell -NoProfile -ExecutionPolicy Bypass -File tools' + BS + 'run-hands-off-session.ps1 '
lines = ['@echo off', 'cd /d "%~dp0..' + BS + '..' + BS + '.."', 'echo block started %date% %time% > ' + log]
tags, patched = [], False
for r in runs:
    c = r['command'].strip()
    tag = re.search(r'-Tag (\S+)', c).group(1)
    assert tag not in tags, tag
    tags.append(tag)
    assert c.startswith(head), c[:100]
    assert not os.path.exists(os.path.join(root, 'logs', 'hands-off-%s.txt' % tag)), 'tag used: ' + tag
    assert not any(ch in c for ch in '%"&><|^'), 'a character cmd would interpret in ' + tag
    if tag in need and not patched:
        patched = True
        lines += ['git -c core.autocrlf=false apply ' + patch + ' >> ' + log + ' 2>&1',
                  'if errorlevel 1 (echo %time% the patch did not apply; the runs that need it are skipped >> ' + log + ' & goto done)',
                  'echo %time% patch applied >> ' + log]
    assert (tag in need) == patched, 'a run without the patch after one with it: ' + tag
    lines += ['tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before ' + tag + '; the block stops >> ' + log + ' & goto done)',
              'echo %time% starting ' + tag + ' >> ' + log,
              c + ' > logs' + BS + 'runner-' + tag + '.out 2> logs' + BS + 'runner-' + tag + '.err',
              'echo %time% finished ' + tag + ' >> ' + log,
              # A runner that refused to start (another full-screen application in front) writes no session log:
              # the block stops there, so that the later tags stay unused.
              'if not exist logs' + BS + 'hands-off-' + tag + '.txt (echo %time% ' + tag + ' did not start; the block stops >> ' + log + ' & goto done)',
              'timeout /t 8 /nobreak > nul']
lines += [':done',
          'git -c core.autocrlf=false apply -R --check ' + patch + ' > nul 2>&1 && (git -c core.autocrlf=false apply -R ' + patch + ' >> ' + log + ' 2>&1 & echo %time% patch taken out >> ' + log + ')',
          'echo %time% block finished >> ' + log]
out = os.path.join(root, 'tools', 'pending', 'block-1129', 'run-block.cmd')
io.open(out, 'w', encoding='ascii', newline='\r\n').write('\n'.join(lines) + '\n')
print('tags', tags)
print('lines', len(lines), '; longest line', max(len(x) for x in lines), '; patch before', [t for t in tags if t in need][:1])
