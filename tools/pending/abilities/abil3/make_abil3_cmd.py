"""Make the command of the class session abil3 (run-abil3.cmd) from the command of abil2b
(tools/pending/abilities/measure/run-abil2b.cmd), which ran complete on 2026-12-12, so that the difference is only:
  - the session name (abil2b -> abil3) and the comment lines that say what the session is;
  - the probe's and the reader's names (ability-measure2-run.js -> ability-measure3-run.js,
    read-ability-measure2.py -> read-abil3.py) and the list of files that must be there;
  - one guard line more before the start: every file the session depends on has the SHA-256 written here when the
    command was made (else the series stops and nothing starts), and one closing line more after the run: the same
    files are hashed again and the series file says whether they are as before;
  - the stage list after -Stages (built here from ORDER and the probe's own table: each use's wait is the probe's
    'stage-wait-s', each fresh-dummy step's wait its 'fresh-wait-s').
Every guard of abil2b's command is kept as it is (copied, not rewritten). No patch goes into the runner or the launcher.

usage: python make_abil3_cmd.py            writes run-abil3.cmd beside this file
       python make_abil3_cmd.py --check    writes nothing; exit 0 if run-abil3.cmd is what this script makes now
       python make_abil3_cmd.py --diff     writes nothing; prints every line that differs from abil2b's command
       python make_abil3_cmd.py --stages   writes nothing; prints the stage list, one per line
The probe's table is read by running its 'abilities' word in node with no game (the word reads nothing of the game).
tools/read-abil3.py imports stage_names() from here: the stages the reader expects are the stages this command runs.
"""
import hashlib
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
TEMPLATE = os.path.join(ROOT, 'tools', 'pending', 'abilities', 'measure', 'run-abil2b.cmd')
SESSION, FIRST = 'abil3', 'abil2b'
PROBE = 'mod/probe/ability-measure3-run.js'
RUN = 'script:mod/probe/ability-measure3-run.js:'
KIT = 'script:mod/probe/ability-measure-kit.js:'
FORMS = 'script:mod/probe/abil3-forms.js:try'
SOUND = 'classes'
# The uses in the order of the terms (section 3), each under its sponsor. A kit is asked only when it changes.
ORDER = [('pinnacle', 'splinter-grenade'), ('pinnacle', 'flash-front'), ('pinnacle', 'flash-back'),
         ('pinnacle', 'adrena-full'), ('pinnacle', 'adrena-early'), ('morrgen', 'meltdown'), ('morrgen', 'hidden-grasp'),
         ('monark', 'siphon-wave'), ('monark', 'forcefield'), ('morrgen', 'smoke-underhand')]
# The uses that need a fresh dummy first (the probe's table says the same: 'fresh-wait-s' above 0; --check proves it).
FRESH = ('splinter-grenade', 'meltdown')
# The files the session depends on: hashed into the command when it is made, checked before the start and after.
DEPENDS = ['mod/probe/ability-measure3-run.js', 'mod/probe/abil3-forms.js', 'mod/probe/ability-measure-kit.js',
           'mod/probe/kit-select.js', 'mod/probe/screen-shot.js', 'mod/probe/sound-capture.js',
           'tools/run-hands-off-session.ps1', 'tools/start-merged.ps1', 'tools/range-setup-manifest.ps1',
           'mod/restore-local-sponsors.js', 'mod/restore-local-grenades.js', 'mod/restore-local-explosion-actors.js',
           'mod/restore-local-hidden-grasp.js', 'mod/restore-local-siphon-wave.js', 'mod/restore-local-dummy-lifecycle.js',
           'tools/read-abil3.py', 'tools/read-ability-measure2.py', 'tools/read-sound-capture.py',
           'tools/pending/abilities/abil3/make_abil3_cmd.py']

TABLE_JS = r"""
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(process.argv[1],'utf8');
const ctx={GWorld:{},JSON,Math,Number,String,Array,Object,Set,Map,Error,RegExp,Date};
ctx.global=ctx;ctx.scriptStageWord='abilities';vm.createContext(ctx);
process.stdout.write(vm.runInContext(src,ctx));
"""


def table():
    r = subprocess.run(['node', '-e', TABLE_JS, os.path.join(ROOT, PROBE)], capture_output=True, text=True, check=True)
    t = json.loads(r.stdout)
    if 'abilities' not in t:
        raise SystemExit('the probe gave no table: %s' % r.stdout[:200])
    return t['abilities']


def stage_names():
    """The stages without their waits, as (file, word) for script stages and (name, None) for the runner's own."""
    s = [('gate', None), ('idle', None), ('mod/probe/screen-shot.js', 'follow-on'), ('mod/probe/sound-capture.js', 'start-' + SOUND),
         ('mod/probe/ability-measure3-run.js', 'abilities'), ('mod/probe/abil3-forms.js', 'try')]
    kit = None
    for k, use in ORDER:
        if k != kit:
            s += [('mod/probe/ability-measure-kit.js', 'kit-' + k), ('mod/probe/kit-select.js', ''), ('mod/probe/ability-measure-kit.js', 'report')]
            kit = k
        if use in FRESH:
            s.append(('mod/probe/ability-measure3-run.js', 'fresh-dummy-' + use))
        s.append(('mod/probe/ability-measure3-run.js', 'use-' + use))
        s += [('mod/probe/ability-measure3-run.js', 'collect-%d' % n) for n in range(1, 5)]
    s += [('mod/probe/ability-measure-kit.js', 'restore'), ('mod/probe/kit-select.js', ''), ('mod/probe/ability-measure-kit.js', 'report'),
          ('mod/probe/ability-measure3-run.js', 'state'), ('mod/probe/sound-capture.js', 'stop'),
          ('mod/probe/screen-shot.js', 'follow-off'), ('mod/probe/screen-shot.js', 'state'), ('leave', None)]
    return s


def stages(tab):
    out = []
    for f, w in stage_names():
        if w is None:
            out.append(f)
        elif f == 'mod/probe/kit-select.js':
            out.append('script:mod/probe/kit-select.js::3')
        elif w.startswith('use-'):
            out.append('script:%s:%s:%d' % (f, w, tab[w[4:]]['stage-wait-s']))
        elif w.startswith('fresh-dummy-'):
            out.append('script:%s:%s:%d' % (f, w, tab[w[len('fresh-dummy-'):]]['fresh-wait-s']))
        else:
            out.append('script:%s:%s' % (f, w))
    return out


def sha(rel):
    with open(os.path.join(ROOT, rel.replace('/', os.sep)), 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest().upper()


def hash_lines():
    pairs = ','.join("'%s=%s'" % (rel.replace('/', '\\'), sha(rel)) for rel in DEPENDS)
    ps = ('"%%PS%%" -NoProfile -ExecutionPolicy Bypass -Command "$bad=@(); foreach($p in @(%s)){ $f,$h=$p.Split(\'=\'); '
          'if(!(Test-Path -LiteralPath $f) -or (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $h){ $bad+=$f } }; '
          'if($bad.Count){ Add-Content -LiteralPath \'%%SERIES%%\' -Encoding ascii -Value (\'%%1: not as when the command was made: \'+($bad -join \', \')); exit 1 }; '
          'Add-Content -LiteralPath \'%%SERIES%%\' -Encoding ascii -Value \'%%1: the %d files this session depends on are as when the command was made\'; exit 0"' % (pairs, len(DEPENDS)))
    return ps


COMMENT = [
    'rem Class session abil3: Pinnacle and Morrgen measured to the end, Monark\'s two open points (tools\\pending\\abilities\\abil3\\terms.md). ONE unattended session.',
    None, None, None,
    'rem Run it without an argument: v68, the owner\'s usual build, as abil2a and abil2b ran (terms.md, its head).',
    'rem It uses the runner\'s own \'gate\', \'idle\' and \'leave\' stages and sends through its own \'script:\' stage: the picture',
    'rem probe, the sound capture, mod\\probe\\abil3-forms.js (each read the trials need, alone, first), mod\\probe\\ability-measure-kit.js',
    'rem with the range\'s own sponsor request mod\\probe\\kit-select.js, and mod\\probe\\ability-measure3-run.js (one use per trial, then its',
    'rem record in up to four pages). No patch goes into the runner or the launcher for this session.',
]


def make(tab):
    with open(TEMPLATE, 'rb') as f:
        text = f.read().decode('ascii')
    lines = text.split('\r\n')
    outl = []
    for i, line in enumerate(lines):
        n = i + 1
        if 'run-hands-off-session.ps1 -Tag' in line:
            head, rest = line.split('-Stages ', 1)
            tail = rest[rest.index(' > logs\\runner-%TAG%.out'):]
            line = head + '-Stages ' + ','.join(stages(tab)) + tail
        line = line.replace(FIRST, SESSION)
        line = line.replace('ability-measure2-run.js', 'ability-measure3-run.js')
        line = line.replace('tools\\read-ability-measure2.py', 'tools\\read-abil3.py')
        line = line.replace('abilities\\measure\\run-abil3.cmd', 'abilities\\abil3\\run-abil3.cmd')
        if 3 <= n <= 11 and COMMENT[n - 3] is not None:
            line = COMMENT[n - 3]
        if line.startswith('for %%F in (mod\\probe\\ability-measure3-run.js '):
            line = ('for %%F in (' + ' '.join(r.replace('/', '\\') for r in DEPENDS) + ') do if not exist %%F (echo %time% %%F is missing; '
                    'the series stops >> %SERIES% & goto done)')
        if '0 means every reading is there and valid, 1 means lines marked !! there' in line:
            line = line.replace('0 means every reading is there and valid, 1 means lines marked !! there',
                                '0 means complete by the terms (every stage ran and every trial was read), 1 means lines marked !! there')
        outl.append(line)
        if line.startswith('if defined BUILDARG if not exist runtime\\native\\build-v%BUILD%.json'):
            outl.append('rem The files this session depends on, by SHA-256 as when this command was made (make_abil3_cmd.py). Read only.')
            outl.append('call :hashes before')
            outl.append('if errorlevel 1 (echo %time% a file this session depends on is not the one the terms were written for; the series stops >> %SERIES% & goto done)')
        if line.startswith('if errorlevel 1 (echo %time% SAVED SETTINGS FILES DIFFER FROM BEFORE THE RUN'):
            outl.append('call :hashes after')
            outl.append('if errorlevel 1 (echo %time% A FILE THIS SESSION DEPENDS ON CHANGED DURING THE RUN: see the line above >> %SERIES%)')
    # The hash routine, after the template's last routine.
    while outl and outl[-1] == '':
        outl.pop()
    outl += ['', ':hashes', 'rem %1 is before or after. Exit 0 only if every file is there with the hash written here.', hash_lines(), 'exit /b %errorlevel%', '']
    return '\r\n'.join(outl), lines


def check_table(tab):
    problems = []
    for k, use in ORDER:
        if use not in tab:
            problems.append('the probe has no use %s' % use)
            continue
        if (tab[use]['fresh-wait-s'] > 0) != (use in FRESH):
            problems.append('%s: fresh-wait-s %s but FRESH says %s' % (use, tab[use]['fresh-wait-s'], use in FRESH))
    return problems


def main(argv):
    tab = table()
    problems = check_table(tab)
    made, old = make(tab)
    path = os.path.join(HERE, 'run-%s.cmd' % SESSION)
    longest = max(len(l) for l in made.split('\r\n'))
    if '--stages' in argv:
        print('\n'.join(stages(tab)))
        return 0
    if '--diff' in argv:
        import difflib
        for d in difflib.unified_diff(old, made.split('\r\n'), 'run-%s.cmd' % FIRST, 'run-%s.cmd' % SESSION, n=0, lineterm=''):
            print(d[:300])
        return 0
    if problems:
        print('the probe\'s table and this script disagree: %s' % '; '.join(problems))
        return 1
    if longest >= 8000:
        print('the longest line has %d characters (8,000 is the bound)' % longest)
        return 1
    if '--check' in argv:
        try:
            with open(path, 'rb') as f:
                same = f.read().decode('ascii') == made
        except OSError:
            same = False
        print('%s: %s (%d stages, longest line %d characters)' % (path, 'as made' if same else 'DIFFERS from what this script makes', len(stages(tab)), longest))
        return 0 if same else 1
    with open(path, 'wb') as f:
        f.write(made.encode('ascii'))
    print('wrote %s (%d characters; %d stages; longest line %d characters)' % (path, len(made), len(stages(tab)), longest))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
