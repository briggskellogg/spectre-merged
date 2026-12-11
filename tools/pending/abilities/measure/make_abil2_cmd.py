"""Make the two commands of the second ability measuring round (run-abil2a.cmd, run-abil2b.cmd) from the first
round's commands (run-abil1a.cmd, run-abil1b.cmd), so that the difference is only:
  - the session name (abil1a -> abil2a, abil1b -> abil2b),
  - the probe's and the reader's names (mod\\probe\\ability-measure-run.js -> ability-measure2-run.js,
    tools\\read-ability-measure.py -> read-ability-measure2.py) and the terms' name in the first comment line
    (terms.md -> terms-2.md),
  - the stage list after -Stages (built here from the order below and the probe's own table: each use's wait is the
    probe's 'stage-wait-s', each fresh-dummy step's wait its 'fresh-wait-s').
Every guard of the first round's commands is kept as it is (they are copied, not rewritten).

usage: python make_abil2_cmd.py            writes run-abil2a.cmd and run-abil2b.cmd beside this file
       python make_abil2_cmd.py --check    writes nothing; exit 0 if both files are what this script makes
       python make_abil2_cmd.py --diff     writes nothing; prints every line that differs from the first round's
The probe's table is read by running its 'abilities' word in node with no game (the word reads nothing of the game).
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..', '..'))
PROBE = 'mod/probe/ability-measure2-run.js'
RUN = 'script:mod/probe/ability-measure2-run.js:'
KIT = 'script:mod/probe/ability-measure-kit.js:'
# The order of the uses, each under its sponsor (terms-2.md section 2). A kit is asked only when it changes.
ORDER = {
    'abil2a': [('monark', 'prepared-wall'), ('ghostlink', 'partition'), ('vector', 'vector-wall'), ('morrgen', 'smoke-shift'),
               ('muu', 'hyper-dome'), ('monark', 'forcefield'), ('bloom', 'hex-barrier')],
    'abil2b': [('muu', 'patches'), ('muu', 'dazzler'), ('umbra', 'pulsefinder'), ('pinnacle', 'splinter-grenade'),
               ('vector', 'nano-sphere'), ('morrgen', 'meltdown')],
}
FIRST = {'abil2a': 'abil1a', 'abil2b': 'abil1b'}
SOUND = {'abil2a': 'start-walls', 'abil2b': 'start-thrown'}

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


def stages(session, tab):
    s = ['gate', 'idle', 'script:mod/probe/screen-shot.js:follow-on', 'script:mod/probe/sound-capture.js:' + SOUND[session],
         RUN + 'abilities']
    kit = None
    for k, use in ORDER[session]:
        if k != kit:
            s += [KIT + 'kit-' + k, 'script:mod/probe/kit-select.js::3', KIT + 'report']
            kit = k
        c = tab[use]
        if c['fresh-wait-s']:
            s.append('%sfresh-dummy-%s:%d' % (RUN, use, c['fresh-wait-s']))
        s.append('%suse-%s:%d' % (RUN, use, c['stage-wait-s']))
        s += [RUN + 'collect-%d' % n for n in range(1, 5)]
    s += [KIT + 'restore', 'script:mod/probe/kit-select.js::3', KIT + 'report', RUN + 'state',
          'script:mod/probe/sound-capture.js:stop', 'script:mod/probe/screen-shot.js:follow-off',
          'script:mod/probe/screen-shot.js:state', 'leave']
    return s


def make(session, tab):
    first = FIRST[session]
    with open(os.path.join(HERE, 'run-%s.cmd' % first), 'rb') as f:
        text = f.read().decode('ascii')
    lines = text.split('\r\n')
    outl = []
    for line in lines:
        if 'run-hands-off-session.ps1 -Tag' in line:
            head, rest = line.split('-Stages ', 1)
            tail = rest[rest.index(' > logs\\runner-%TAG%.out'):]
            line = head + '-Stages ' + ','.join(stages(session, tab)) + tail
        line = line.replace(first, session)
        line = line.replace('ability-measure-run.js', 'ability-measure2-run.js')
        line = line.replace('read-ability-measure.py', 'read-ability-measure2.py')
        line = line.replace('measure\\terms.md', 'measure\\terms-2.md')
        outl.append(line)
    return '\r\n'.join(outl), lines


def main(argv):
    tab = table()
    status = 0
    for session in ('abil2a', 'abil2b'):
        made, old = make(session, tab)
        path = os.path.join(HERE, 'run-%s.cmd' % session)
        if '--diff' in argv:
            for i, (a, b) in enumerate(zip(old, made.split('\r\n'))):
                if a != b:
                    print('%s line %d:\n  - %s\n  + %s' % (session, i + 1, a[:300], b[:300]))
        elif '--check' in argv:
            try:
                with open(path, 'rb') as f:
                    same = f.read().decode('ascii') == made
            except OSError:
                same = False
            print('%s: %s' % (path, 'as made' if same else 'DIFFERS from what this script makes'))
            status |= 0 if same else 1
        else:
            with open(path, 'wb') as f:
                f.write(made.encode('ascii'))
            print('wrote %s (%d characters; runner line %d characters)' % (
                path, len(made), max(len(l) for l in made.split('\r\n') if 'run-hands-off-session.ps1 -Tag' in l)))
    return status


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
