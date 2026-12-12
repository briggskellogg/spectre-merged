"""Read the result files of the three-body stage 15 session (tag twopucks1: the second puck while the first body
travels). File-only. Terms: tools/pending/three-body/stage15/terms.md.

usage: read-three-body-stage15.py <tag> [--logs DIR] [--root DIR] [--rehearsal]
  --root DIR    the project folder whose runtime/three-body-paint-root.js is read and whose name's length the small
                step's reply must give (default: the folder this reader lies in, one up).
  --rehearsal   for a rehearsal folder only: the route (the stage 6 reader over the launcher's logs) is not read; its
                line is marked !? in no part, the ANSWER names the first part marked, or R when none is, and is never Y.

The session (the staged test build v81, the launcher's in-game setup with the travel word, three range entries) runs
with the session patch of stage 15 (stage 3's runner patch and tools/pending/three-body/stage15/launcher.patch: the
three-body setup list names the key step version 5, the two-pucks step, the colours step version 3, the small root step
and the paint step version 5; 45 steps). The driver mod/probe/three-body-two-pucks-drive.js makes every press of the
trials and records them; the two-pucks step's own words (pucks-state, pucks-remove, pucks-install, pucks-hold-off,
pucks-hold-on) are the only words sent to a setup step besides 'key-state' and 'state'.

Prints the OUTCOME of the route first and last, then one line per reading: mark | reading | value | file: field. A line
marked !! is a reading the terms need that is missing or wrong; a line marked !? is a reading the terms need that could
not be measured (it never counts as met). Every marked line carries the letter of its part: S the setup, P the new call
forms, H the gate values of one throw (g1), C control, F the hold (t5on, t5off), T the two discs (t2), X the crossing
(t6), Z the removal, G the guards. Lines marked [listed] decide nothing by themselves. A trial that threw, timed out on
a fatal step, was still running, or whose reply is missing never meets a line that needs it.

ANSWER: Y only when no line is marked (neither !! nor !?); else the letter of the first failing part in the order
S P H C F T X Z G, with the others named. Exit code 0 only for Y. Nothing of a picture is read (the pictures are counted
only: the ones the driver took in c1 and t2 against the picture probe's list and the files the runner moved; the lead
judges the colours from the pictures and the film); the project folder is never printed.
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STEPS = 45
NAMES = ['alpha', 'beta', 'omega']
KEY_STEP, TWO_STEP = 'mod/candidate/three-body-puck-key-5.js', 'mod/candidate/three-body-two-pucks.js'
COLOUR_STEP, ROOT_STEP, PAINT_STEP = 'mod/candidate/three-body-colours-2.js', 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint-2.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
REPLACED = ('mod/candidate/three-body-puck-key-2.js', 'mod/candidate/three-body-puck-key-4.js', 'mod/three-body-puck-key.js', 'mod/three-body-colours.js',
            'mod/candidate/three-body-puck-paint.js')
AT = {39: KEY_STEP, 40: TWO_STEP, 41: COLOUR_STEP, 42: ROOT_STEP, 43: PAINT_STEP, 44: READY_STEP}
CHECK_KEY = '"check":"three-body-puck-key:5:cancel:installed"'
CHECK_TWO = '"check":"three-body-two-pucks:1:installed"'
CHECK_COLOURS = '"step":"three-body-colours","installed":true'
PAINT_PREFIX = '{"step":"three-body-puck-paint","installed":true,"bodies":3,'
KEY_VERSION, TWO_VERSION, COLOURS_VERSION, PAINT_VERSION = 5, 1, 3, 5
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
MADE_FOR = ('this command was made for a live launcher that names version 3 of the key step with its check text, the colours step, the paint step '
            'and the small step, and not the two-pucks step (session patch: the runner and the three-body step list)')

F = 'script:mod/probe/three-body-facts.js:read'
CR = 'script:mod/probe/three-body-colour-read.js:'
D = 'script:mod/probe/three-body-two-pucks-drive.js:'
TP = 'script:mod/candidate/three-body-two-pucks.js:'
K = 'script:mod/candidate/three-body-puck-key-5.js:key-state'
PAINT = 'script:mod/candidate/three-body-puck-paint-2.js:state'
SS = 'script:mod/probe/screen-shot.js:'

# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command.
# Each trial: the driver's start (the runner then waits WAIT[t] s), PAGES[t] pages of its rows, its summary, its end.
WAIT = {'p1': 10, 'g1': 8, 'c1': 10, 't5on': 11, 't5off': 9, 't2': 18, 't6': 18, 'z1': 9}
PAGES = {'p1': 4, 'g1': 6, 'c1': 4, 't5on': 4, 't5off': 4, 't2': 7, 't6': 6, 'z1': 4}
# The pictures the driver takes (terms.md, "Pictures"): c1 one, t2 one at each landing and each arrival.
PICTURES = {'c1': ['x-travels'], 't2': ['x-landed', 'y-landed', 'x-arrived', 'y-arrived']}
CLOCK_READS = ('redeploy-finish-time', 'redeploy-duration', 'fixed-tick-time')
LISTED_READS = CLOCK_READS + ('pictures-following',)
PART = {'p1': 'P', 'g1': 'H', 'c1': 'C', 't5on': 'F', 't5off': 'F', 't2': 'T', 't6': 'X', 'z1': 'Z'}
FATAL = {'out', 'switch', 'fire', 'disc'}


def _trial(t):
    return ([(D + 'start-%s:%d' % (t, WAIT[t]), 'start-' + t)] + [(D + 'rows-%s-%d' % (t, k), 'rows-%s-%d' % (t, k)) for k in range(1, PAGES[t] + 1)] +
            [(D + 'trial-' + t, 'trial-' + t), (D + 'end-' + t, 'end-' + t)])


def _opening(e):
    return [(F + (':2' if e == 1 else ''), 'facts-%d' % e), (TP + 'pucks-state', 'pucks-%d' % e), (K, 'key-%d' % e), (PAINT, 'paint-%d' % e),
            (CR + 'state', 'colours-%d' % e)]


def _closing(e):
    return [(TP + 'pucks-state', 'pucks-end-%d' % e), (K, 'key-end-%d' % e), (PAINT, 'paint-end-%d' % e)]


def _plan():
    p = [('threebody', None)] + _opening(1) + [(D + 'fields', 'fields-1'), (TP + 'pucks-remove', 'remove-p1'), ('idle', None)]
    p += _trial('p1') + _trial('g1') + [(TP + 'pucks-install', 'install-c1'), (SS + 'follow-on', 'follow-1')] + _trial('c1')
    p += [(SS + 'state', 'shots-1'), (SS + 'follow-off', 'follow-off-1')] + _trial('t5on')
    p += [(TP + 'pucks-hold-off', 'hold-off')] + _trial('t5off') + [(TP + 'pucks-hold-on', 'hold-on')]
    p += _closing(1) + [('threebody', None), ('leave', None), ('reenter', None)]
    p += _opening(2) + [('idle', None), ('gate', None), ('idle', None), (D + 'fields', 'fields-2'), (SS + 'follow-on', 'follow-2')] + _trial('t2')
    p += [(SS + 'state', 'shots-2'), (SS + 'follow-off', 'follow-off-2')] + _closing(2)
    p += [('threebody', None), ('leave', None), ('reenter', None)]
    p += _opening(3) + [('idle', None), ('gate', None), ('idle', None), (D + 'fields', 'fields-3')] + _trial('t6') + _closing(3)
    p += [(TP + 'pucks-remove', 'remove-z')] + _trial('z1') + [(TP + 'pucks-state', 'pucks-after-z'), ('threebody', None), ('leave', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
TRIALS = [r[len('start-'):] for _, r in PLAN if r and r.startswith('start-')]
REPLY_BOUND = {'three-body-two-pucks-drive': 6900, 'three-body-two-pucks': 6900, 'three-body-puck-key-5': 6900, 'three-body-puck-paint-2': 7000}
FAILS = set()
MARKED = [0]
UNMEASURED = [0]


def _numbers():
    roles, names, n = {}, {}, 0
    for stage, role in PLAN:
        if not stage.startswith('script:'):
            continue
        n += 1
        parts = stage.split(':')
        names[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
        roles[role] = n
    return roles, names


NUMBERS, EXPECTED = _numbers()
assert len(NUMBERS) == len(EXPECTED), 'every script stage has one role of its own'


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where_, ok=True, letter=None, wanted=None):
    """ok True: met; False: marked !!; None: not measured, marked !? (never counts as met). letter: the part's letter,
    or 'listed' (decides nothing). A line with ok True and no letter is listed only."""
    mark = '  ' if ok is True else ('!?' if ok is None else '!!')
    tagged = reading
    if letter == 'listed':
        mark, tagged = '  ', reading + (' [listed]' if ok is True else (' [listed: NOT MEASURED]' if ok is None else ' [listed: NOT MET]'))
        ok = True
    elif ok is not True:
        if not letter:
            raise ValueError('a marked line needs its letter: ' + reading)
        FAILS.add(letter)
        if ok is None:
            UNMEASURED[0] += 1
        else:
            MARKED[0] += 1
    print('%s | %s | %s | %s%s' % (mark, tagged, show(value), where_, '' if ok is True or wanted is None else '  (wanted: %s)' % (wanted,)))


def head(text):
    print()
    print('== ' + text)


def read_lines(p):
    try:
        with open(p, encoding='utf-8-sig', errors='replace') as handle:
            return handle.read().splitlines()
    except OSError:
        return []


def replies(logs, tag):
    out = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag))
    for p in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
        h = pattern.search(os.path.basename(p))
        if not h:
            continue
        try:
            with open(p, 'rb') as handle:
                raw = handle.read()
            data = json.loads(raw.decode('utf-8-sig'))
        except (OSError, ValueError) as problem:
            raw, data = b'', {'error': 'ERROR: not readable as JSON: %s' % problem}
        out[int(h.group(1))] = {'name': os.path.basename(p), 'base-word': h.group(2), 'data': data, 'bytes': len(raw)}
    return out


FILES = {}


def at(role):
    f = FILES.get(NUMBERS.get(role))
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def folder_of(root):
    return root.replace('\\', '/').rstrip('/')


# ---------------------------------------------------------------- 1. the stage list and the replies (G)
STAGE_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] stage: (\S+)$')


def numbering(logs, tag):
    head("1. The session's stage list and the replies at their numbers (G)")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    line('the whole stage list', 'as PLAN' if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'G', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    lines_ = [STAGE_LINE.match(l).group(1) for l in text if STAGE_LINE.match(l)]
    line("the transcript's stage lines, in order", 'as PLAN' if lines_ == STAGES else [len(lines_), len(STAGES)], 'hands-off-%s.txt' % tag,
         lines_ == STAGES, 'G', 'one stage line per stage of PLAN, in order')
    misplaced = []
    for n, f in sorted(FILES.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(FILES), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'G')
    missing = [n for n in sorted(EXPECTED) if n not in FILES]
    line('script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'G', 'none')
    errors = [[n, str(f['data'].get('error'))[:100]] for n, f in sorted(FILES.items()) if isinstance(f['data'], dict) and f['data'].get('error')]
    notobj = [n for n, f in sorted(FILES.items()) if not isinstance(f['data'], dict)]
    line('replies with an error field or not an object', errors + notobj or 'none', 'feel-%s-script-<n>-*.json' % tag, not errors and not notobj, 'G', 'none')
    big = [[n, f['bytes']] for n, f in sorted(FILES.items()) if EXPECTED.get(n, ('',))[0] in REPLY_BOUND and f['bytes'] >= REPLY_BOUND[EXPECTED[n][0]]]
    line('the driver\'s and the steps\' replies under their bounds', big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'G', 'every one')
    return text


# ---------------------------------------------------------------- 2. the setup (S)
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')


def rows_of(lines):
    rows = [r for r in (SETUP_ROWS.match(l) for l in lines) if r]
    final = {}
    for r in rows:
        final[int(r.group(1))] = r
    return rows, final


def entry_copies(logs, tag):
    names = sorted(glob.glob(os.path.join(logs, 'range-setup-result-%s-entry-*.txt' % tag)),
                   key=lambda p: int(re.search(r'-entry-(\d+)\.txt$', p).group(1)) if re.search(r'-entry-(\d+)\.txt$', p) else 0)
    groups = []
    for p in names:
        with open(p, 'rb') as handle:
            data = handle.read()
        if groups and data.startswith(groups[-1][1]) and data != groups[-1][1]:
            groups[-1] = (groups[-1][0] + [os.path.basename(p)], data)
        else:
            groups.append(([os.path.basename(p)], data))
    return groups


def jload(text):
    try:
        v = json.loads(text)
        return v if isinstance(v, dict) else None
    except ValueError:
        return None


def setup(logs, tag, launcher, root):
    head('2. The setup (S): 45 steps at each of three entries; steps 39 to 44 the key step 5, the two-pucks step, the colours step 3, '
         'the small step, the paint step 5, the readiness step')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS] * 3, 'S', [STEPS] * 3)
    line('launcher: the paint sentence at each entry', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == 3 and all(SENTENCE in l for l in loaded), 'S', '[true, true, true]')
    folder = folder_of(root)
    runner_copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    groups = entry_copies(logs, tag)
    line('the setup watch: range entries found in its copies (copies per entry)', [len(g[0]) for g in groups] or 'none',
         'range-setup-result-%s-entry-<n>.txt' % tag, len(groups) == 3, 'S', 'three entries')
    if groups:
        last = groups[-1][1].decode('utf-8', 'replace').splitlines()
        line("the runner's copy is the last entry's final copy", runner_copy == last if runner_copy else "the runner's copy MISSING",
             'range-setup-result-%s.txt' % tag, bool(runner_copy) and runner_copy == last, 'S', 'the same lines')
    entries = [('entry %d' % (i + 1), g[1].decode('utf-8', 'replace').splitlines(), ', '.join(g[0])) for i, g in enumerate(groups[:3])]
    if not entries:
        entries.append(("the last entry (the runner's copy)", runner_copy, 'range-setup-result-%s.txt' % tag))
    for label, lines_, name in entries:
        if not lines_:
            line('%s: the result file' % label, 'MISSING', name, False, 'S')
            continue
        rows, final = rows_of(lines_)
        line('%s: distinct step numbers (lines in all)' % label, [len(final), len(rows)], name, len(final) == STEPS and sorted(final) == list(range(STEPS)), 'S',
             '%d distinct steps, 0 to %d' % (STEPS, STEPS - 1))
        for n, target in sorted(AT.items()):
            r = final.get(n)
            line('%s: step %d (target, last result)' % (label, n), [r.group(3), r.group(4)] if r else 'MISSING', name,
                 bool(r) and [r.group(3), r.group(4)] == [target, 'ok'], 'S', [target, 'ok'])
        old = sorted(set(int(r.group(1)) for r in rows if r.group(3) in REPLACED))
        line('%s: rows of a replaced step' % label, old or 'none', name, not old, 'S', 'none')
        reply = final[39].group(5) if final.get(39) else ''
        key = jload(reply) if reply else None
        v = [key.get('step'), key.get('version'), key.get('installed'), key.get('mode'), key.get('check')] if key else ('not readable' if reply else 'MISSING')
        want = ['three-body-puck-key', KEY_VERSION, True, 'cancel', 'three-body-puck-key:5:cancel:installed']
        line('%s: step 39, the key step (step, version, installed, mode, check)' % label, v, name, CHECK_KEY in reply and v == want, 'S', want)
        reply = final[40].group(5) if final.get(40) else ''
        two = jload(reply) if reply else None
        v = [two.get('step'), two.get('version'), two.get('installed'), two.get('check'), two.get('hold')] if two else ('not readable' if reply else 'MISSING')
        want = ['three-body-two-pucks', TWO_VERSION, True, 'three-body-two-pucks:1:installed', True]
        line('%s: step 40, the two-pucks step (step, version, installed, check, hold)' % label, v, name, CHECK_TWO in reply and v == want, 'S', want)
        reply = final[41].group(5) if final.get(41) else ''
        line('%s: step 41 reply holds the colours step\'s check text' % label, CHECK_COLOURS in reply if reply else 'MISSING', name, CHECK_COLOURS in reply, 'S', CHECK_COLOURS)
        reply = final[42].group(5) if final.get(42) else ''
        small = jload(reply) if reply else None
        n = small.get('length') if small else None
        line("%s: step 42, the small step: its folder's length against the project folder's" % label, [n, len(folder)], name,
             bool(small) and small.get('step') == 'three-body-paint-root' and num(n) and n == len(folder), 'S', 'equal')
        reply = final[43].group(5) if final.get(43) else ''
        d = jload(reply) if reply else None
        rep = (d or {}).get('report') or {}
        v = [reply.startswith(PAINT_PREFIX), rep.get('version'), (rep.get('errors') or {}).get('count')] if d else ('not readable' if reply else 'MISSING')
        line('%s: step 43, the paint step (install reply, version, errors)' % label, v, name, v == [True, PAINT_VERSION, 0], 'S', [True, PAINT_VERSION, 0])


# ---------------------------------------------------------------- 3. the states at each entry (S) and at its end (listed)
def states():
    head('3. At each entry: the two-pucks step, the key step, the paint step and the colours step as the setup left them (S)')
    for e in (1, 2, 3):
        t = at('pucks-%d' % e)
        r = (t or {}).get('report') or {}
        v = [t.get('present'), r.get('installed'), r.get('active'), r.get('version'), r.get('hold'), r.get('factory'), (r.get('errors') or {}).get('count')] if t else 'MISSING'
        want = [True, True, True, TWO_VERSION, True, 'ours', 0]
        line('entry %d: the two-pucks step (present, installed, active, version, hold, factory, errors)' % e, v, where('pucks-%d' % e), v == want, 'S', want)
        k = at('key-%d' % e)
        r = (k or {}).get('report') or {}
        tr = r.get('travel') or {}
        v = [k.get('installed-version'), r.get('installed'), r.get('active'), (r.get('pullout') or {}).get('mode'), tr.get('two-pucks'), r.get('errors')] if k else 'MISSING'
        want = [KEY_VERSION, True, True, 'cancel', True, 0]
        line('entry %d: the key step (version, installed, active, mode, travel reads the two-pucks step, errors)' % e, v, where('key-%d' % e), v == want, 'S', want)
        p = at('paint-%d' % e)
        v = [p.get('installed'), p.get('active'), p.get('version')] if p else 'MISSING'
        line('entry %d: the paint step (installed, active, version)' % e, v, where('paint-%d' % e), v == [True, True, PAINT_VERSION], 'S', [True, True, PAINT_VERSION])
        c = at('colours-%d' % e)
        st = (c or {}).get('state')
        v = [st.get('installed'), st.get('active'), st.get('version')] if isinstance(st, dict) else 'MISSING'
        line('entry %d: the colours step (installed, active, version)' % e, v, where('colours-%d' % e, 'state'), v == [True, True, COLOURS_VERSION], 'S', [True, True, COLOURS_VERSION])
    for e in (1, 2, 3):
        t = at('pucks-end-%d' % e)
        r = (t or {}).get('report') or {}
        line('entry %d end: the two-pucks step (writes, foreign, yielded, busy, refusals, errors)' % e,
             [(r.get('writes') or {}).get('count'), (r.get('foreign') or {}).get('count'), r.get('yielded'), r.get('busy'), (r.get('refusals') or {}).get('counts'),
              (r.get('errors') or {}).get('count')] if t else 'MISSING', where('pucks-end-%d' % e), bool(t), 'listed')
        p = at('paint-end-%d' % e)
        line('entry %d end: the paint step (errors, version)' % e, [(p.get('errors') or {}).get('count') if isinstance(p.get('errors'), dict) else p.get('errors'), p.get('version')] if p else 'MISSING',
             where('paint-end-%d' % e), bool(p), 'listed')


# ---------------------------------------------------------------- 4. the trials
class Trial(object):
    """One trial of the driver: its start reply, its row pages, its summary, its end. ok is True only when the trial
    started, ended 'done' with no fatal timeout and no error, and every reply is there."""

    def __init__(self, t):
        self.t = t
        self.letter = PART[t]
        self.start = at('start-' + t)
        self.summary = at('trial-' + t)
        self.endr = at('end-' + t)
        self.pages = [at('rows-%s-%d' % (t, k)) for k in range(1, PAGES[t] + 1)]
        self.findings = (self.summary or {}).get('findings') or {}
        self.rows = []
        self.page_count = None
        for pg in self.pages:
            if isinstance(pg, dict) and isinstance(pg.get('rows'), list):
                self.rows += pg['rows']
                if num(pg.get('pages')):
                    self.page_count = pg['pages']
        s = self.summary or {}
        self.problems = []
        if not self.start:
            self.problems.append('no start reply')
        elif self.start.get('started') is not True:
            self.problems.append('not started: %s' % str(self.start.get('error'))[:80])
        if not self.summary:
            self.problems.append('no summary reply')
        else:
            if s.get('running'):
                self.problems.append('still running when read')
            if s.get('ended') != 'done':
                self.problems.append('ended %s' % s.get('ended'))
            if s.get('errors'):
                self.problems.append('errors %s' % show(s.get('errors'), 120))
        self.timeouts = [x[0] for x in (s.get('timeouts') or []) if isinstance(x, list) and x]
        self.ok = not self.problems

    def f(self, k):
        return self.findings.get(k)

    def end_two(self):
        return ((self.endr or {}).get('end') or {}).get('two-pucks') or {}

    def end_key(self):
        return ((self.endr or {}).get('end') or {}).get('key') or {}

    def need(self, reading, value, ok, wanted=None, letter=None, src=None):
        """A line that needs the trial: never met when the trial itself is not whole."""
        letter = letter or self.letter
        src = src or where('trial-' + self.t, 'findings')
        if not self.ok:
            line(reading, [value, 'the trial is not whole: ' + '; '.join(self.problems)], src, False, letter, wanted)
        else:
            line(reading, value, src, ok, letter, wanted)

    def arranged(self, reading, value, ok, wanted=None):
        """A line whose condition the geometry may not allow: !? (not arranged) when it is not met, !! when the trial is not whole."""
        if not self.ok:
            line(reading, [value, 'the trial is not whole: ' + '; '.join(self.problems)], where('trial-' + self.t, 'findings'), False, self.letter, wanted)
        else:
            line(reading + ('' if ok else ' (not arranged)'), value, where('trial-' + self.t, 'findings'), True if ok else None, self.letter, wanted)


def trial_head(tr):
    s = tr.summary or {}
    line('%s: started, ended, steps done, timeouts, errors' % tr.t, [(tr.start or {}).get('started'), s.get('ended'), len(s.get('done') or []), s.get('timeouts'), s.get('errors')]
         if tr.summary else ['MISSING' if not tr.start else tr.start.get('started'), 'no summary'], where('trial-' + tr.t), tr.ok, tr.letter, 'started, done, no error')
    taps = [e for e in (s.get('events') or []) if isinstance(e, list) and len(e) > 1 and str(e[1]).startswith('tap-')]
    refused = [e for e in (s.get('events') or []) if isinstance(e, list) and len(e) > 1 and str(e[1]).startswith('refused-')]
    line('%s: the driver\'s presses (ms, action, frame)' % tr.t, taps or 'none', where('trial-' + tr.t, 'events'), True, 'listed')
    line('%s: presses refused for a key down' % tr.t, refused or 'none', where('trial-' + tr.t, 'events'), not refused, 'G', 'none')
    line('%s: x, y and the steps that timed out (a timeout of a step that is not fatal is listed)' % tr.t, [s.get('x'), s.get('y'), tr.timeouts], where('trial-' + tr.t), True, 'listed')


def history_lines(tr, want_bodies):
    two = tr.end_two()
    h = two.get('history') or []
    far = [x for x in h if not num(x.get('distance-cm')) or x.get('distance-cm') > 100]
    v = [[x.get('body'), x.get('distance-cm')] for x in h]
    bodies = sorted(set(x.get('body') for x in h))
    tr.need('%s: each disc\'s body arrived within 100 cm of its own landing (body, distance cm)' % tr.t, v,
            bool(h) and not far and all(b in bodies for b in want_bodies), 'bodies %s, each within 100 cm' % want_bodies, src=where('end-' + tr.t, 'end.two-pucks.history'))
    writes = (two.get('writes') or {}).get('last') or []
    d2d = [w for w in writes if isinstance(w, dict) and str(w.get('from') or '').startswith('AC_DualityRedeployDisc') and str(w.get('to') or '').startswith('AC_DualityRedeployDisc')]
    tr.need('%s: no write from one disc to another in the kept writes' % tr.t, d2d or 'none', not d2d, 'none', src=where('end-' + tr.t, 'end.two-pucks.writes'))
    fc = (two.get('foreign') or {}).get('count')
    ec = (two.get('errors') or {}).get('count')
    tr.need('%s: the two-pucks step saw no foreign change and had no error' % tr.t, [fc, ec, (two.get('errors') or {}).get('last')], fc == 0 and ec == 0, '[0, 0]',
            src=where('end-' + tr.t, 'end.two-pucks'))
    line('%s: the order of the list of bodies (the two-pucks step: changes, the last; the driver: its roster)' % tr.t,
         [two.get('order-changes'), two.get('order-last'), (tr.summary or {}).get('roster')], where('end-' + tr.t, 'end.two-pucks'), True, 'listed')
    line('%s: the writes kept (frame, why, from, to, took, state)' % tr.t, [[w.get('frame'), w.get('why'), w.get('from'), w.get('to'), w.get('took'), w.get('state')]
                                                                           for w in writes if isinstance(w, dict)] or 'none', where('end-' + tr.t, 'end.two-pucks.writes'), True, 'listed')


def forms():
    head('4. The new call forms, each alone (P): fields and p1 (the two-pucks step removed)')
    for e in (1, 2, 3):
        fd = (at('fields-%d' % e) or {}).get('fields')
        if not isinstance(fd, dict):
            line('entry %d: fields' % e, 'MISSING', where('fields-%d' % e), False, 'P')
            continue
        bad = [k for k, v in fd.items() if isinstance(v, str) and v.startswith('ERROR') and k not in LISTED_READS]
        for b in fd.get('bodies') or []:
            bad += ['body ' + k for k, v in b.items() if isinstance(v, str) and v.startswith('ERROR') and k != 'view']
        line('entry %d: every new read answered (ps.hasTag, the redeploy machine, the pending item, the ability\'s recharge, cooldown, cost)' % e, bad or 'yes',
             where('fields-%d' % e, 'fields'), not bad, 'P', 'no read refused')
        line('entry %d: the clock reads (finish time, duration, fixed-tick time) and the view read from each body (a refusal is a reading: '
             'the clock line of p1 is then not judged, the picture aid then always writes the view)' % e,
             [[fd.get(k) for k in CLOCK_READS], [b.get('view') for b in fd.get('bodies') or []], fd.get('roster')], where('fields-%d' % e, 'fields'), True, 'listed')
        line('entry %d: fields (in control, next, each body: ability, recharge, cooldown, cost, position)' % e,
             [fd.get('in-control'), fd.get('next')] + [[b.get('ability'), b.get('recharge-effect-class'), b.get('cooldown-effect-class'), b.get('item-stack-cost'), b.get('position')]
                                                      for b in fd.get('bodies') or []], where('fields-%d' % e), True, 'listed')
    rm = at('remove-p1')
    line('p1 setup: the two-pucks step removed by its word (removed, factory)', [rm.get('present'), (rm.get('report') or {}).get('factory')] if rm else 'MISSING',
         where('remove-p1'), bool(rm) and rm.get('present') is True and (rm.get('report') or {}).get('factory') == 'put-back', 'P', '[true, "put-back"]')
    tr = Trial('p1')
    trial_head(tr)
    n = tr.f('aid-null') or {}
    tr.need('p1 aid-null: ps.SetActiveRedeployActor(null) while X travels (error, machine after, X travelling, X time left)', [n.get('error'), n.get('after'), n.get('x-travelling'), n.get('x-remaining')],
            n.get('error') is None and n.get('after') == 'None' and n.get('x-travelling') is True and num(n.get('x-remaining')) and n.get('x-remaining') > 0, '[null, "None", true, > 0]')
    g = tr.f('aid-register') or {}
    tr.need('p1 aid-register: X\'s disc registered again from idle (error, state)', [g.get('error'), g.get('state')], g.get('error') is None and g.get('state') == 'Traveling',
            '[null, "Traveling"]')
    line('p1 aid-register: the machine\'s time left and the disc\'s (the same number read twice, bundle 77758-77766: never judged)',
         [g.get('machine-remaining'), g.get('x-remaining')], where('trial-p1', 'findings'), True, 'listed')
    clock_lines(tr)
    tr.need('p1 c7shut: the puck key with X\'s disc in the slot: no puck in hand (hand, next)', [tr.f('c7shut-hand'), tr.f('c7shut-next')], tr.f('c7shut-hand') != 32 and 'c7shut-hand' in tr.findings,
            'not 32')
    c = tr.f('aid-choose') or {}
    tr.need('p1 aid-choose: the slot to nothing and the choice from the timer (error, chosen, reason, next, y)', [c.get('error'), c.get('chosen'), c.get('reason'), c.get('next'), tr.f('y')],
            c.get('error') is None and c.get('chosen') is True and c.get('next') == tr.f('y'), 'chosen, next = y')
    tr.need('p1 c7open: the puck key with the slot empty while X travels: the puck in hand (ms after the start; X travelling at the press)',
            [tr.f('c7open-out-ms'), tr.f('c7open-x-travelling'), tr.f('c7open-gate')], num(tr.f('c7open-out-ms')) and tr.f('c7open-x-travelling') is True, 'a time; true')
    line('p1: the puck put away by its ability\'s cancel; X arrived at', [tr.f('aid-cancel'), tr.f('x-arrived-at')], where('trial-p1', 'findings'), True, 'listed')


def clock_lines(tr):
    """F2: the redeploy machine's finish time and duration before the write of nothing, after it, and after X's disc was
    registered again. Judged only when entry 1's fields read all three clock values as numbers; else a reading."""
    cb, cn, cr = (tr.f(k) or {} for k in ('clock-before', 'clock-null', 'clock-register'))
    v = [[c.get('finish'), c.get('duration'), c.get('now'), c.get('x-remaining')] for c in (cb, cn, cr)]
    fd = (at('fields-1') or {}).get('fields')
    readable = isinstance(fd, dict) and all(num(fd.get(k)) for k in CLOCK_READS)
    if not readable:
        line('p1 clock (F2): NOT READABLE from script in entry 1\'s fields (%s): a reading, not judged (before, after nothing, after the '
             're-registration: finish, duration, fixed-tick time, disc time left)' % ([fd.get(k) for k in CLOCK_READS] if isinstance(fd, dict) else 'fields MISSING'),
             v, where('trial-p1', 'findings'), True, 'listed')
        return
    def near(c):
        return all(num(c.get(k)) for k in ('finish', 'now', 'x-remaining')) and abs(c['finish'] - (c['now'] + c['x-remaining'])) <= 0.1
    ok = (num(cb.get('finish')) and cb['finish'] > 0 and num(cb.get('duration')) and cb['duration'] > 0 and cn.get('finish') == -1 and cn.get('duration') == -1
          and near(cr) and num(cr.get('duration')) and cr['duration'] > 0)
    tr.need('p1 clock (F2): the travelling state\'s set-up ran again from idle (before: finish, duration, now, disc left; after nothing; after the re-registration)', v, ok,
            'before: finish > 0, duration > 0; after nothing: -1, -1; after: finish within 0.1 s of now + disc left, duration > 0')


def gate_values():
    head('5. The gate values of one throw with the game\'s rule (H): g1, every row')
    tr = Trial('g1')
    trial_head(tr)
    pages = tr.page_count
    absent = [k for k in range(1, min(pages, PAGES['g1']) + 1) if not isinstance(tr.pages[k - 1], dict) or not isinstance(tr.pages[k - 1].get('rows'), list)] if num(pages) else []
    line('g1: every page of rows read (pages, read up to, pages absent)', [pages, PAGES['g1'], absent or 'none'], where('rows-g1-1', 'pages'),
         num(pages) and pages <= PAGES['g1'] and not absent, 'H', 'pages <= %d, none absent' % PAGES['g1'])
    rows = [r for r in tr.rows if isinstance(r, list) and len(r) >= 12]
    gaps = [rows[i + 1][0] - rows[i][0] for i in range(len(rows) - 1) if num(rows[i][0]) and num(rows[i + 1][0])]
    big = max(gaps) if gaps else None
    tr.need('g1: rows (count, the longest gap in ms)', [len(rows), big], bool(rows) and big is not None and big <= 150, 'rows; no gap over 150 ms', src=where('rows-g1-1', 'rows'))
    x = tr.f('x')
    seq = []
    for r in rows:
        if not seq or seq[-1] != r[2]:
            seq.append(r[2])
    want = 'disc-%s' % x
    ok = 'proj' in seq and want in seq and seq.index('proj') < seq.index(want) and '-' in seq[seq.index(want):]
    tr.need('g1: the slot\'s values in order (proj, then X\'s disc, then nothing)', seq, ok, ['-', 'proj', want, '-'], src=where('rows-g1-1', 'rows'))
    for col, name in ((3, 'machine'), (4, 'in progress'), (6, 'selected body'), (7, 'item in hand'), (8, 'throw machine'), (11, 'tags')):
        s = []
        for r in rows:
            if not s or s[-1][1] != r[col]:
                s.append([r[0], r[col]])
        line('g1: %s as it changed (ms, value)' % name, s[:24], where('rows-g1-1', 'rows'), True, 'listed')


def control():
    head('6. Control (C): c1, the swap into the travelling body with the two-pucks step installed; the gate crossings')
    ins = at('install-c1')
    line('c1 setup: the two-pucks step installed by its word (installed, check)', [ins.get('installed'), ins.get('check')] if ins else 'MISSING', where('install-c1'),
         bool(ins) and ins.get('installed') is True and ins.get('check') == 'three-body-two-pucks:1:installed', 'C', '[true, "three-body-two-pucks:1:installed"]')
    tr = Trial('c1')
    trial_head(tr)
    tr.need('c1: the owner in X after the swap tapped while X travelled (ms)', tr.f('in-x-ms'), num(tr.f('in-x-ms')), 'a time')
    two = tr.end_two()
    w = (two.get('writes') or {}).get('count')
    tr.need('c1: the two-pucks step wrote nothing (R1: the slot is the game\'s while the selected body travels)', w, w == 0, 0, src=where('end-c1', 'end.two-pucks.writes'))
    history_lines(tr, [tr.f('x')])


def hold():
    head('7. The hold (F): t5on (hold on; R5 then R2; R4) and t5off (hold off)')
    tr = Trial('t5on')
    trial_head(tr)
    k = (tr.end_key().get('travel') or {})
    tr.need('t5on: the press in the air held and carried out once the disc started (holds, held-done, take-outs or game-took-out)', [k.get('holds'), k.get('held-done'), k.get('take-outs'), k.get('game-took-out')],
            (k.get('holds') or 0) >= 1 and (k.get('held-done') or 0) >= 1 and ((k.get('take-outs') or 0) + (k.get('game-took-out') or 0)) >= 1, 'at least 1 each', src=where('end-t5on', 'end.key.travel'))
    tr.need('t5on: Y\'s puck in hand while X travelled (y-out ms, X travelling then)', [tr.f('y-out-ms'), tr.f('y-out-x-travelling')], num(tr.f('y-out-ms')) and tr.f('y-out-x-travelling') is True, 'a time; true')
    ig = tr.end_key().get('ignored') or {}
    tr.need('t5on T4: the puck key with Y\'s puck in hand while X travels: refused (hand, next, y, the key step\'s travelling refusals)', [tr.f('t4-hand'), tr.f('t4-next'), tr.f('y'), ig.get('travelling')],
            tr.f('t4-hand') == 32 and tr.f('t4-next') == tr.f('y') and (ig.get('travelling') or 0) >= 1, '32, y, at least 1')
    history_lines(tr, [tr.f('x')])
    off = at('hold-off')
    line('t5off setup: the hold turned off (present, hold)', [off.get('present'), off.get('hold')] if off else 'MISSING', where('hold-off'), bool(off) and off.get('hold') is False, 'F', '[true, false]')
    tr = Trial('t5off')
    trial_head(tr)
    k = (tr.end_key().get('travel') or {})
    tr.need('t5off: nothing after the press in the air (hand, next, x, flight-hold-off)', [tr.f('after-hand'), tr.f('after-next'), tr.f('x'), (k.get('ignored') or {}).get('flight-hold-off')],
            'after-hand' in tr.findings and tr.f('after-hand') != 32 and tr.f('after-next') == tr.f('x') and ((k.get('ignored') or {}).get('flight-hold-off') or 0) >= 1, 'not 32, x, at least 1')
    on = at('hold-on')
    line('after t5off: the hold turned on again (present, hold)', [on.get('present'), on.get('hold')] if on else 'MISSING', where('hold-on'), bool(on) and on.get('hold') is True, 'F', '[true, true]')


def gate_crossings(logs, tag, text):
    results = [l.split('gate result: ', 1)[1][:120] for l in text if re.search(r'\] gate result: ', l)]
    files = []
    for name in ('feel-%s-gate.json' % tag, 'feel-%s-gate-2.json' % tag):
        try:
            with open(os.path.join(logs, name), encoding='utf-8-sig') as handle:
                d = json.load(handle)
        except (OSError, ValueError):
            d = None
        files.append(d.get('swapped') if isinstance(d, dict) else 'MISSING')
    line('the gate crossings of entries 2 and 3 (the two-pucks step installed): the body swapped into the travelling body (R1)', [files, results],
         'feel-<tag>-gate.json, feel-<tag>-gate-2.json, the transcript', files == [True, True], 'C', '[true, true]')


def two_discs():
    head('8. Two discs (T): t2, entry 2 (R2, R3, the swap into the selected travelling body)')
    tr = Trial('t2')
    trial_head(tr)
    tr.need('t2: X selected for the throw (x, the press\'s next before)', [tr.f('x'), tr.f('press-next-before')], tr.f('press-next-before') == tr.f('x') and tr.f('x') is not None, 'x')
    tr.need('t2 R2: Y\'s puck out while X travelled (y-out ms, X travelling then)', [tr.f('y-out-ms'), tr.f('y-out-x-travelling')], num(tr.f('y-out-ms')) and tr.f('y-out-x-travelling') is True, 'a time; true')
    tr.arranged('t2: two discs alive at once (Y\'s disc started while X travelled)', [tr.f('y-disc-ms'), tr.f('two-alive')], tr.f('two-alive') is True, 'true')
    tr.need('t2 R3: the puck key with both travelling: X selected, no puck in hand (next, x, hand)', [tr.f('t3-next'), tr.f('x'), tr.f('t3-hand')],
            tr.f('t3-next') == tr.f('x') and 't3-hand' in tr.findings and tr.f('t3-hand') != 32, 'x, not 32')
    line('t2: the swap machine right after the swap key (state)', tr.f('swap-state'), where('trial-t2', 'findings'), True, 'listed')
    tr.need('t2: the owner in X after the swap (ms)', tr.f('in-x-ms'), num(tr.f('in-x-ms')), 'a time')
    history_lines(tr, [tr.f('x'), tr.f('y')])


def crossing():
    head('9. The crossing (X): t6, entry 3 (R4; X arrives while Y\'s puck is in the air)')
    tr = Trial('t6')
    trial_head(tr)
    ig = tr.end_key().get('ignored') or {}
    tr.need('t6 T4: the puck key with Y\'s puck in hand while X travels: refused (hand, next, y, travelling refusals)', [tr.f('t4-hand'), tr.f('t4-next'), tr.f('y'), ig.get('travelling')],
            tr.f('t4-hand') == 32 and tr.f('t4-next') == tr.f('y') and (ig.get('travelling') or 0) >= 1, '32, y, at least 1')
    tr.arranged('t6: X arrived while Y\'s puck was in the air (X arrival ms, Y fired ms)', [tr.f('x-arrived-ms'), tr.f('y-fired-ms'), tr.f('x-arrived-with-y-in-air')],
                tr.f('x-arrived-with-y-in-air') is True, 'true')
    tr.need('t6: Y\'s disc started after that (ms)', tr.f('y-disc-ms'), num(tr.f('y-disc-ms')), 'a time')
    history_lines(tr, [tr.f('x'), tr.f('y')])


def removal():
    head('10. The removal (Z): the word, then z1')
    rm = at('remove-z')
    rem = ((rm or {}).get('removed') or {}) if isinstance((rm or {}).get('removed'), dict) else {}
    v = [rm.get('present'), rem.get('factory'), rem.get('slot-before'), rem.get('newest'), rem.get('slot-after'), rem.get('list-at-removal')] if rm else 'MISSING'
    line('the removal (present, factory, slot before, newest, slot after, list)', v, where('remove-z'), bool(rm) and rm.get('present') is True and rem.get('factory') == 'put-back', 'Z',
         '[true, "put-back", ...]')
    tr = Trial('z1')
    trial_head(tr)
    tr.arranged('z1: X travelling at the press (otherwise the press says nothing of the removal)', tr.f('press-x-travelling'), tr.f('press-x-travelling') is True, 'true')
    tr.need('z1: the puck key while X travels after the removal: nothing (hand, next, x)', [tr.f('after-hand'), tr.f('after-next'), tr.f('x')],
            'after-hand' in tr.findings and tr.f('after-hand') != 32 and tr.f('after-next') == tr.f('x'), 'not 32, x')
    tr.need('z1: the driver ran without the two-pucks step', (tr.summary or {}).get('two-pucks-at-start'), (tr.summary or {}).get('two-pucks-at-start') is False, 'false')
    af = at('pucks-after-z')
    line('after z1: the two-pucks state (present)', af.get('present') if af else 'MISSING', where('pucks-after-z'), bool(af) and af.get('present') is False, 'Z', 'false')


# ---------------------------------------------------------------- 10b. the pictures (C, T, G)
def pictures(logs, tag, text):
    head('10b. The pictures (C, T, G): the driver\'s in c1 and t2, against the picture probe\'s list and the files moved '
         '(the lead judges the colours from the pictures and the film; nothing of a picture is read here)')
    for e, role in ((1, 'follow-1'), (2, 'follow-2')):
        f = at(role)
        line('entry %d: the picture probe follows (following, errors)' % e, [f.get('following'), f.get('errors')] if f else 'MISSING', where(role),
             bool(f) and f.get('following') is True and not f.get('errors'), 'C' if e == 1 else 'T', '[true, []]')
    taken = []
    for t, labels in sorted(PICTURES.items()):
        tr = Trial(t)
        pics = [x for x in ((tr.summary or {}).get('pictures') or []) if isinstance(x, dict)]
        got = [x.get('label') for x in pics]
        ok_all = got == labels and all(x.get('taken') is True for x in pics)
        tr.need('%s: the pictures taken (label, taken)' % t, [[x.get('label'), x.get('taken')] for x in pics] or 'none', ok_all, [[l, True] for l in labels])
        bad_back = [x.get('label') for x in pics if str(x.get('aid') or '').startswith('test-aid') and not re.match(
            r'^(test-aid: written back|not written back: the body in control changed)', str(x.get('back') or ''))]
        tr.need('%s: every view aid of a picture written back, or why not said' % t, bad_back or 'yes', not bad_back, 'yes')
        line('%s: the pictures\' view aids (label, aid, back, view read before, subjects)' % t, [[x.get('label'), x.get('aid'), x.get('back'), x.get('view'), x.get('subjects')] for x in pics] or 'none',
             where('trial-' + t, 'pictures'), True, 'listed')
        taken += ['twopucks %s %s' % (t, x.get('label')) for x in pics if x.get('taken') is True]
    asked = []
    for role in ('shots-1', 'shots-2'):
        s = at(role)
        for a in ((s or {}).get('asked') or []):
            if isinstance(a, list) and len(a) == 2 and a not in asked:
                asked.append(a)
        line('%s: the picture probe\'s list (asked, failed, errors)' % role, [(s or {}).get('asked-count'), (s or {}).get('failed'), (s or {}).get('errors')] if s else 'MISSING',
             where(role), bool(s) and not (s or {}).get('failed') and not (s or {}).get('errors'), 'G', 'no failure, no error')
    labels = [a[1] for a in asked]
    missing = [x for x in taken if x not in labels]
    line('every picture the driver took is in the picture probe\'s list', missing or 'yes (%d)' % len(taken), where('shots-1', 'asked') + ', ' + where('shots-2', 'asked'),
         not missing and len(taken) == sum(len(v) for v in PICTURES.values()), 'G', 'yes (%d)' % sum(len(v) for v in PICTURES.values()))
    others = [x for x in labels if x not in taken]
    line('pictures in the list not asked by the driver (another probe following)', others or 'none', where('shots-2', 'asked'), True, 'listed')
    moved = [re.search(r'pictures: ([0-9]+) moved to logs', l) for l in text]
    moved = [int(m.group(1)) for m in moved if m]
    files = len(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('pictures moved to logs by the runner against the pictures asked (moved, asked, files found)', [moved[-1] if moved else 'no line', len(asked), files],
         'hands-off-%s.txt, shot-%s-*.png' % (tag, tag), bool(moved) and moved[-1] == len(asked) == files, 'G', 'the three equal')


# ---------------------------------------------------------------- 11. the guards (G)
def guards(logs, tag):
    head('11. The guards of the command (series file), the setup watch and the owner\'s files (G)')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    made = [l for l in series if MADE_FOR in l]
    line('the launcher state the command was made for', 'the one this reader knows' if made else 'MISSING', 'series-%s.txt' % tag, bool(made), 'G', MADE_FOR)
    checks = [('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
              ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
              ('the runner, the launcher and the readiness step as before', r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION',
               'byte for byte as before the session'),
              ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
               'holds no picture of the other half'),
              ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started'),
              ('before the session: the live launcher names the paint step and the small step', r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) the paint step and',
               'names the paint step and the small step'),
              ('before the session: the live launcher names version 3 of the key step with its check text',
               r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) version 3 of the key step', 'names version 3 of the key step with its check text'),
              ('before the session: the live launcher does not name the two-pucks step', r'^\s*\S+ (!!!!! )?the live launcher (does not name|NAMES) the two-pucks step',
               'does not name the two-pucks step'),
              ('during the session: the patched launcher names the five steps of stage 15 with their check texts', r'the patched launcher (names|does NOT name) the five steps',
               'names the five steps of stage 15 with their check texts'),
              ('during the session: the patched launcher no longer names the steps they replace', r'the patched launcher (still names|no longer names) a replaced step',
               'no longer names a replaced step'),
              ('after the session: the live launcher does not name the two-pucks step', r'after the session the live launcher (does not name|NAMES) the two-pucks step',
               'does not name the two-pucks step'),
              ('after the session: the live launcher names version 3 of the key step with its check text', r'after the session the live launcher (names|does NOT name) version 3 of the key step',
               'names version 3 of the key step with its check text'),
              ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
               'names the paint step and the small step')]
    for reading, pattern, good in checks:
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'G', good)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'G', 'none')
    watch = read_lines(os.path.join(logs, '%s-setup-watch.txt' % tag))
    ended = [l for l in watch if l.startswith('watch ended')]
    line('the setup watch: its own lines (lines, ended)', [len(watch), ended[-1][:80] if ended else 'no end line'], '%s-setup-watch.txt' % tag,
         bool(ended) and 'TIME LIMIT' not in ended[-1], 'G', 'an end line, not at its time limit')
    a, b = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, x))) for x in ('before', 'after'))
    line('runtime/puck-textures: files (names, sizes, times) before and after the run', 'the same (%d files)' % len(a) if a and a == b else [len(a), len(b)],
         '%s-puck-textures-before.txt, -after.txt' % tag, bool(a) and a == b, 'G', 'the same lists')
    menus = [s for s in STAGES if re.search(r'store|buy|sponsor|shop', s, re.I)]
    line('no stage of the plan names a store, buy or sponsor file (the menus are never opened)', menus or 'none', 'PLAN', not menus, 'G', 'none')


# ---------------------------------------------------------------- the route (through the stage 6 reader, as it is)
def route(logs, tag):
    try:
        spec = importlib.util.spec_from_file_location('stage6_reader', os.path.join(HERE, 'read-three-body-stage6.py'))
        s6 = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(s6)
    except Exception as problem:  # the rest is still printed
        return None, '?', 'the stage 6 reader could not be loaded: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    s6.s2.STEPS = STEPS
    run = s6.m.Run(logs, tag)
    try:
        letter, reason, launcher = s6.s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    return (s6, run), letter, reason, launcher


def route_owner(handle):
    s6, run = handle
    before = s6.m.s0.marked
    s6.m.guarded('owner', s6.m.owner, run)
    other = s6.m.s0.marked - before
    if other:
        FAILS.add('G')
    MARKED[0] += other


ORDER = 'SPHCFTXZG'
NAMES_OF = {'S': 'the setup', 'P': 'the new call forms (p1, fields)', 'H': 'the gate values of one throw (g1)', 'C': 'control (c1, the gate crossings)',
            'F': 'the hold (t5on, t5off)', 'T': 'two discs (t2)', 'X': 'the crossing (t6)', 'Z': 'the removal (z1)',
            'G': 'the guards (numbering, replies, presses, the command, the owner\'s files)'}


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    logs = os.path.join(ROOT, 'logs')
    root = ROOT
    for opt in ('--logs', '--root'):
        if opt in argv:
            value = argv[argv.index(opt) + 1]
            args = [a for a in args if a != value]
            if opt == '--logs':
                logs = value
            else:
                root = value
    rehearsal = '--rehearsal' in argv
    if not args:
        print(__doc__)
        return 2
    tag = args[0]
    FILES.clear()
    FILES.update(replies(logs, tag))
    if rehearsal:
        handle, letter, reason, launcher = None, '?', 'REHEARSAL: the route is not read', read_lines(os.path.join(logs, 'launcher-%s.txt' % tag))
        print('OUTCOME: %s  %s' % (letter, reason))
        line("the route's outcome (rehearsal: not read; counted in no part, so that the ANSWER names the first part marked)", letter, '(route)', None, 'R', 'A')
    else:
        handle, letter, reason, launcher = route(logs, tag)
        print('OUTCOME: %s  %s' % (letter, reason))
        line("the route's outcome", letter, '(route)', letter == 'A', 'S', 'A')
    holder = {'text': []}
    sections = []
    if handle and letter in ('A', 'A?'):
        sections.append(('owner', 'G', lambda: route_owner(handle)))
    sections.append(('numbering', 'G', lambda: holder.__setitem__('text', numbering(logs, tag))))
    sections.append(('setup', 'S', lambda: setup(logs, tag, launcher, root)))
    sections.append(('states', 'S', states))
    sections.append(('forms', 'P', forms))
    sections.append(('gate values', 'H', gate_values))
    sections.append(('control', 'C', control))
    sections.append(('gate crossings', 'C', lambda: gate_crossings(logs, tag, holder['text'])))
    sections.append(('hold', 'F', hold))
    sections.append(('two discs', 'T', two_discs))
    sections.append(('crossing', 'X', crossing))
    sections.append(('removal', 'Z', removal))
    sections.append(('pictures', 'G', lambda: pictures(logs, tag, holder['text'])))
    sections.append(('guards', 'G', lambda: guards(logs, tag)))
    for name, letter_, section in sections:
        try:
            section()
        except Exception as problem:  # the rest is still printed
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, letter_)
    print()
    print('lines marked: %d !! and %d !? (not measured)' % (MARKED[0], UNMEASURED[0]))
    groups = [x for x in ORDER if x in FAILS]
    yes = not groups and MARKED[0] == 0 and UNMEASURED[0] == 0 and letter == 'A' and not rehearsal
    if yes:
        print('ANSWER: Y  the start\'s own setup installed the five steps of stage 15 at three entries (45 steps); the new call forms answered; '
              'the second puck came out while the first body travelled (R2, after a held press R5), a switch toward a travelling body was refused (R4), '
              'two discs travelled at once and each body arrived at its own landing, the swap landed in the selected travelling body, and the removal '
              'put back the game\'s rule; the pictures were taken and moved (the lead judges the colours from them and the film); no guard marked')
    elif rehearsal and not groups:
        print('ANSWER: R  rehearsal: no part marked; the route was not read, so the answer is never Y')
    else:
        first_ = groups[0] if groups else ('S' if letter != 'A' else 'G')
        print('ANSWER: %s  the first failing part: %s%s' % (first_, NAMES_OF[first_], ('; also failing: ' + ', '.join(NAMES_OF[x] for x in groups[1:])) if len(groups) > 1 else ''))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if yes else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
