"""Write a cmd file that runs the named sessions one after another, stopping if a game process is running or a
session could not start. Usage: make_runs_cmd.py <project root> <out cmd, relative> <log name under logs> <json files, comma separated> <tags, comma separated>
A json file is an array of run entries (or a single entry) with a 'command' holding '-Tag <tag>'."""
import json, io, re, os, sys
root, out_rel, logname, files, want = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(','), sys.argv[5].split(',')
BS = chr(92)
head = 'powershell -NoProfile -ExecutionPolicy Bypass -File tools' + BS + 'run-hands-off-session.ps1 '
entries = {}
for f in files:
    data = json.loads(io.open(os.path.join(root, f), encoding='utf-8').read())
    for r in (data if isinstance(data, list) else [data]):
        tag = re.search(r'-Tag (\S+)', r['command']).group(1)
        entries[tag] = r['command'].strip()
log = 'logs' + BS + logname
depth = out_rel.replace('/', BS).count(BS)
lines = ['@echo off', 'cd /d "%~dp0' + (('..' + BS) * depth) + '"', 'echo series started %date% %time% > ' + log]
for tag in want:
    c = entries[tag]
    assert c.startswith(head), c[:100]
    assert not os.path.exists(os.path.join(root, 'logs', 'hands-off-%s.txt' % tag)), 'tag used: ' + tag
    assert not any(ch in c for ch in '%"&><|^'), 'a character cmd would interpret in ' + tag
    lines += ['tasklist | find /i "Spectre" > nul && (echo %time% a game process is running before ' + tag + '; the series stops >> ' + log + ' & goto done)',
              'echo %time% starting ' + tag + ' >> ' + log,
              c + ' > logs' + BS + 'runner-' + tag + '.out 2> logs' + BS + 'runner-' + tag + '.err',
              'echo %time% finished ' + tag + ' >> ' + log,
              'if not exist logs' + BS + 'hands-off-' + tag + '.txt (echo %time% ' + tag + ' did not start; the series stops >> ' + log + ' & goto done)',
              'timeout /t 8 /nobreak > nul']
lines += [':done', 'echo %time% series finished >> ' + log]
out = os.path.join(root, out_rel)
io.open(out, 'w', encoding='ascii', newline='\r\n').write('\n'.join(lines) + '\n')
print('wrote', out_rel, 'tags', want, 'lines', len(lines), 'cd depth', depth)
