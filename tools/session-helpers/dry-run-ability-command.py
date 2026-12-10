"""Dry run of an ability measuring command (tools/pending/abilities/measure/run-abil1a.cmd, run-abil1b.cmd) in a
scratch tree. NOTHING of the game is started and nothing of the owner's is read or written:
- the scratch tree holds neither the runner nor the launcher: under both names stands a dummy that leaves a marker
  file and exits 97, so no line of the command can reach either of them;
- the command's runner line is rewritten to call a stand-in that carries the real runner's own param() block, so the
  command's arguments must bind to the real runner's parameters; refused unless exactly one line was rewritten;
- LOCALAPPDATA points at a copy of a fake folder: the saved settings the command lists and copies are fakes;
- the line that finds Python under LOCALAPPDATA is rewritten to this Python (exactly one line);
- in every mode but 'guard' the line that looks for a game process is rewritten to look for a name no process has
  (exactly one line), because the command itself stops while a game process runs; 'guard' keeps the real line.

usage: dry-run-ability-command.py <live root> <scratch> <command relative to the root> <mode[:build]> [...]
modes: ok fail kill notranscript ended settings again clash badarg nobuild missing guard
       ok:81 gives the command the build number 81 (tag <session>-v81)
"""
import hashlib
import os
import re
import shutil
import subprocess
import sys
import time

live, scratch, command_rel = sys.argv[1:4]
specs = sys.argv[4:]
BS = chr(92)
fake = os.path.join(scratch, 's2check', 'fakelad')
session = os.path.basename(command_rel)[len('run-'):-len('.cmd')]
REAL = '-File tools' + BS + 'run-hands-off-session.ps1 -Tag'
STAND = '-File tools' + BS + 'standin-ability-runner.ps1 -Tag'
PYLINE = 'set "PY=%LOCALAPPDATA%' + BS + 'Programs' + BS + 'Python' + BS + 'Python312' + BS + 'python.exe"'
GUARD = 'find.exe" /i "Spectre"'
NOGUARD = 'find.exe" /i "NoProcessHasThisName"'
NEEDED = ['mod/probe/ability-measure-run.js', 'mod/probe/ability-measure-kit.js', 'mod/probe/kit-select.js',
          'mod/probe/screen-shot.js', 'mod/probe/sound-capture.js', 'tools/read-ability-measure.py']
WATCH = ['tools/run-hands-off-session.ps1', 'tools/start-merged.ps1', 'mod/candidate/finish-practice-readiness.js',
         command_rel]
MARKER = 'REAL-NAME-WAS-CALLED.txt'
SHARED = ('range-setup-result.txt', 'practice-readiness-latest.json', 'range-bridge.log', MARKER)
KEY = ('refused', 'stops', 'would delete', 'DIFFER', 'byte for byte', 'ENDED BY ITSELF', 'did not start',
       'runner returned', 'runner:', 'reader', 'PYTHON', 'NOT written', 'is copied', 'bridge log', 'kept from',
       'missing', 'error output', 'stand-in')
DUMMY = ("Set-Content -LiteralPath (Join-Path (Split-Path $PSScriptRoot -Parent) 'logs" + BS + MARKER
         + "') -Value \"$PSCommandPath $args\"\nexit 97\n")
BODY = r'''
$ErrorActionPreference = 'Stop'
$Stages = @($Stages | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
$mode = "$env:STANDIN_MODE"
$t = "logs\hands-off-$Tag.txt"
$sha = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes(($Stages -join ',')))).Replace('-', '').Substring(0, 12).ToLower()
$given = ($PSBoundParameters.Keys | Sort-Object) -join ','
if ($mode -eq 'notranscript') { [Console]::Error.WriteLine('stand-in: stopped before the transcript'); exit 1 }
Add-Content -LiteralPath $t -Value "[stand-in] session $Tag starting: build v$BuildVersion, $($Stages.Count) stages sha $sha; IdleSeconds=$IdleSeconds MasterVolume=$MasterVolume; given: $given; mode=$mode"
switch ($mode) {
    'fail' { Add-Content -LiteralPath $t -Value "session $Tag stopped: a stand-in failure"; exit 1 }
    'kill' { Stop-Process -Id $PID -Force }
    'ended' { Add-Content -LiteralPath $t -Value 'the game ENDED BY ITSELF: game exit code 1 (stand-in)'; exit 1 }
    'settings' {
        Add-Content -LiteralPath (Join-Path $env:LOCALAPPDATA 'Spectre\Saved\Config\WindowsClient\Input.ini') -Value '; changed by the stand-in'
        Add-Content -LiteralPath $t -Value "session $Tag completed with the game still running (stand-in)"
        exit 0
    }
    default {
        Set-Content -LiteralPath 'logs\range-setup-result.txt' -Value 'stand-in setup result'
        Set-Content -LiteralPath 'logs\practice-readiness-latest.json' -Value '{"ready":true}'
        Add-Content -LiteralPath 'logs\range-bridge.log' -Value "stand-in bridge line for $Tag"
        Add-Content -LiteralPath $t -Value @('gate result: arrived (stand-in)', "session $Tag completed with the game still running (stand-in)", 'saved settings unchanged (stand-in)')
        exit 0
    }
}
'''


def digest(names):
    out = []
    for name in names:
        with open(os.path.join(live, name), 'rb') as handle:
            out.append(hashlib.sha256(handle.read()).hexdigest()[:12])
    return out


def text_of(path):
    with open(path, 'r', encoding='utf-8', errors='replace') as handle:
        return handle.read()


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='ascii', newline='') as handle:
        handle.write(text)


def game_running():
    listing = subprocess.run([os.path.join(os.environ['SystemRoot'], 'System32', 'tasklist.exe')],
                             capture_output=True, text=True).stdout
    return 'spectre' in listing.lower()


runner_text = text_of(os.path.join(live, 'tools', 'run-hands-off-session.ps1')).replace('\r', '')
params = runner_text[runner_text.index('\nparam(') + 1:].split('\n$ErrorActionPreference', 1)[0].strip()  # comment lines stand before it
assert params.startswith('param(') and params.endswith(')'), 'the runner\'s param() block was not found'
with open(os.path.join(live, command_rel), 'r', encoding='ascii', newline='') as handle:
    original = handle.read()
stage_text = re.search(r'-Stages (\S+)', original).group(1)
stages = [s.strip() for s in stage_text.split(',') if s.strip()]
stage_sha = hashlib.sha256(','.join(stages).encode('utf-8')).hexdigest()[:12]
print('command %s: %d stages, sha %s' % (command_rel, len(stages), stage_sha))
live_before = digest(WATCH)
print('live files (runner, launcher, readiness step, the command): %s' % ' '.join(live_before))

for spec in specs:
    mode, _, build = spec.partition(':')
    arg = 'v81' if mode == 'badarg' else build
    tag = session + ('-v' + build if build and mode != 'badarg' else '')
    work = os.path.join(scratch, 'abildry', 'w-%s-%s' % (session, spec.replace(':', '-v')))
    lad = work + '-lad'
    for folder in (work, lad):
        if os.path.isdir(folder):
            shutil.rmtree(folder)
    shutil.copytree(fake, lad)
    for folder in ('logs', 'runtime/native', 'mod/candidate'):
        os.makedirs(os.path.join(work, folder))
    for name in NEEDED:
        os.makedirs(os.path.dirname(os.path.join(work, name)), exist_ok=True)
        shutil.copyfile(os.path.join(live, name), os.path.join(work, name))
    for name in ('tools/run-hands-off-session.ps1', 'tools/start-merged.ps1'):
        write(os.path.join(work, name), DUMMY)
    write(os.path.join(work, 'tools', 'standin-ability-runner.ps1'), params + '\n' + BODY)
    if build and mode != 'nobuild':
        shutil.copyfile(os.path.join(live, 'runtime', 'native', 'build-v%s.json' % build),
                        os.path.join(work, 'runtime', 'native', 'build-v%s.json' % build))
    if mode == 'clash':
        write(os.path.join(work, 'logs', 'feel-%s-v81-script-1-x.json' % session), '{}')
    if mode == 'missing':
        os.remove(os.path.join(work, 'mod', 'probe', 'kit-select.js'))
    body = original
    counts = [body.count(REAL), body.count(PYLINE), body.count(GUARD)]
    body = body.replace(REAL, STAND).replace(PYLINE, 'set "PY=%s"' % sys.executable)
    if mode != 'guard':
        body = body.replace(GUARD, NOGUARD)
    if counts != [1, 1, 1] or 'run-hands-off-session.ps1 -Tag' in body or body.count(STAND) != 1:
        raise SystemExit('REFUSED: lines rewritten (runner, python, guard) %s; nothing is run' % counts)
    command = os.path.join(work, command_rel)
    write(command, body)
    env = dict(os.environ)
    env['STANDIN_MODE'] = mode if mode in ('fail', 'kill', 'notranscript', 'ended', 'settings') else 'ok'
    env['LOCALAPPDATA'] = lad
    line = [os.path.join(os.environ['SystemRoot'], 'System32', 'cmd.exe'), '/c', command] + ([arg] if arg else [])
    expect = ''
    if mode == 'guard':
        expect = ' (a game process is running now: %s)' % ('yes, so the command must stop' if game_running() else 'no, so the command must go on')
    started = time.time()
    run = subprocess.run(line, cwd=scratch, env=env, capture_output=True, timeout=900)
    transcript = os.path.join(work, 'logs', 'hands-off-%s.txt' % tag)
    again = ''
    if mode == 'again':
        first = hashlib.sha256(open(transcript, 'rb').read()).hexdigest()
        run = subprocess.run(line, cwd=scratch, env=env, capture_output=True, timeout=900)
        again = ' | the first transcript unchanged by the second start: %s' % (
            'yes' if hashlib.sha256(open(transcript, 'rb').read()).hexdigest() == first else 'NO')
    said = ' / '.join(row.strip() for row in run.stdout.decode('ascii', 'replace').splitlines() if row.strip())
    print('== %-14s tag %s: cmd exit %d in %d s%s%s' % (spec, tag, run.returncode, time.time() - started, expect, again))
    if said:
        print('   said: ' + said[:230])
    series = os.path.join(work, 'logs', 'series-%s.txt' % tag)
    if os.path.exists(series):
        rows = [row.strip() for row in text_of(series).splitlines() if row.strip()]
        if mode == 'again':
            rows = rows[max(i for i, row in enumerate(rows) if 'attempt started' in row) - 1:] if any('attempt started' in row for row in rows) else rows
        for row in rows:
            if spec.startswith('ok') or any(word in row for word in KEY):
                print('   ' + row[:215])
    else:
        print('   no series file')
    if os.path.exists(os.path.join(work, 'logs', MARKER)):
        print('   !!!!! THE NAME OF THE REAL RUNNER OR LAUNCHER WAS CALLED: ' + text_of(os.path.join(work, 'logs', MARKER))[:150])
    if os.path.exists(transcript):
        head = text_of(transcript).splitlines()[0]
        wanted = 'build v%s, %d stages sha %s; IdleSeconds=3 MasterVolume=0.3; given: %s;' % (
            build or '0', len(stages), stage_sha,
            ','.join(sorted(['IdleSeconds', 'MasterVolume', 'Stages', 'Tag'] + (['BuildVersion'] if build else []))))
        print('   the stand-in got the tag, the build, the whole stage list, 3 s idle, volume 0.3 and nothing else: %s'
              % ('yes' if head.startswith('[stand-in] session %s starting: ' % tag) and wanted in head else 'NO: ' + head[:260]))
    else:
        print('   no transcript: the stand-in was not reached or wrote none')
    odd = [name for name in sorted(os.listdir(os.path.join(work, 'logs')))
           if tag not in name and name not in SHARED and mode != 'clash']
    print('   files under logs not named by the tag: %s' % (odd or 'none'))
    readings = os.path.join(work, 'logs', '%s-readings.txt' % tag)
    if os.path.exists(readings):
        rows = text_of(readings).splitlines()
        print('   readings: %d lines, a Python traceback in them: %s; last line: %s'
              % (len(rows), 'YES' if any('Traceback' in row for row in rows) else 'no', rows[-1][:150] if rows else ''))
    backups = os.path.join(work, 'runtime', 'player-settings')
    print('   settings copies made under runtime/player-settings: %s' % (sorted(os.listdir(backups)) if os.path.isdir(backups) else 'none'))
    if digest(WATCH) != live_before:
        raise SystemExit('THE LIVE FILES CHANGED DURING THE DRY RUN')
print('live files after all dry runs: unchanged')
