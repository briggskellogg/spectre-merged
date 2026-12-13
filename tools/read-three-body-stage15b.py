"""Read the result files of the three-body stage 15 session, second issue (tag twopucks2: the second-puck fixes A1 to
A4). File-only. Terms: tools/pending/three-body/stage15b/terms.md.

usage: read-three-body-stage15b.py <tag> [--logs DIR] [--root DIR] [--rehearsal]
  --root DIR    the project folder whose name's length the small step's reply must give (default: this reader's
                folder, one up).
  --rehearsal   for a rehearsal folder only: the route (the stage 6 reader over the launcher's logs) is not read; its
                line is marked !? in no part, the ANSWER names the first part marked, or R when none is, and is never Y.

The session (the staged test build v81, the launcher's in-game setup with the travel word, four range entries) runs with
the session patch of stage15b (stage 3's runner patch and tools/pending/three-body/stage15b/launcher.patch: the
three-body setup list names the key step version 6, the two-pucks step version 2, the colours step version 3, the small
root step and the paint step version 5; 45 steps). The driver mod/probe/three-body-two-pucks-drive-2.js makes every press
of the trials, each on its state, and records the state at each press. The factory order step
mod/candidate/restore-local-puck-order-2.js gets its own words in entry 4 only.

Prints the OUTCOME of the route first and last, then one line per reading: mark | reading | value | file: field. A line
marked !! is a reading the terms need that is missing or wrong; !? a reading not measured (never counts as met): a press
whose state was not as meant, or a trial the driver cut there ('not-arranged-<press>'), is judged by nothing. Every
marked line carries its part's letter: S setup, P forms, H one throw (g1), A arrivals, C control, E the early press, T two
discs, X the crossing, Z removal, O the factory order, G guards. Lines marked [listed] decide nothing.

ANSWER: Y only when no line is marked; else the letter of the first failing part in the order S P H A C E T X Z O G.
Exit code 0 only for Y. Nothing of a picture is read (the pictures are counted only); the project folder is never printed.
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
ENTRIES = 4
KEY_STEP, TWO_STEP = 'mod/candidate/three-body-puck-key-6.js', 'mod/candidate/three-body-two-pucks-2.js'
COLOUR_STEP, ROOT_STEP, PAINT_STEP = 'mod/candidate/three-body-colours-2.js', 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint-2.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
ORDER_STEP = 'mod/candidate/restore-local-puck-order-2.js'
REPLACED = ('mod/candidate/three-body-puck-key-2.js', 'mod/candidate/three-body-puck-key-4.js', 'mod/candidate/three-body-puck-key-5.js', 'mod/three-body-puck-key.js',
            'mod/three-body-colours.js', 'mod/candidate/three-body-puck-paint.js', 'mod/candidate/three-body-two-pucks.js', ORDER_STEP)
AT = {39: KEY_STEP, 40: TWO_STEP, 41: COLOUR_STEP, 42: ROOT_STEP, 43: PAINT_STEP, 44: READY_STEP}
CHECK_KEY_TEXT, CHECK_TWO_TEXT = 'three-body-puck-key:6:cancel:installed', 'three-body-two-pucks:2:installed'
CHECK_KEY, CHECK_TWO = '"check":"%s"' % CHECK_KEY_TEXT, '"check":"%s"' % CHECK_TWO_TEXT
CHECK_ORDER_TEXT = 'restore-local-puck-order:2:installed'
CHECK_COLOURS = '"step":"three-body-colours","installed":true'
PAINT_PREFIX = '{"step":"three-body-puck-paint","installed":true,"bodies":3,'
KEY_VERSION, TWO_VERSION, COLOURS_VERSION, PAINT_VERSION = 6, 2, 3, 5
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
MADE_FOR = ('this command was made for a live launcher that names version 3 of the key step with its check text, the colours step, the paint step '
            'and the small step, and not the two-pucks step (session patch: the runner and the three-body step list)')

F = 'script:mod/probe/three-body-facts.js:read'
CR = 'script:mod/probe/three-body-colour-read.js:'
D = 'script:mod/probe/three-body-two-pucks-drive-2.js:'
TP = 'script:mod/candidate/three-body-two-pucks-2.js:'
K = 'script:mod/candidate/three-body-puck-key-6.js:key-state'
PAINT = 'script:mod/candidate/three-body-puck-paint-2.js:state'
SS = 'script:mod/probe/screen-shot.js:'
ORD = 'script:mod/candidate/restore-local-puck-order-2.js:'

# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command.
WAIT = {'g1': 18, 'c2': 18, 'e1': 18, 'e2': 18, 't2': 26, 'e3': 18, 't6': 28, 'z1': 17, 'o1': 18}
# Row pages read: all of g1, t2 and o1 (their rows are judged); the first pages of the others (their rows are only
# listed), so that the command's stage line stays under 8,000 characters.
PAGES = {'g1': 7, 'c2': 3, 'e1': 3, 'e2': 3, 't2': 9, 'e3': 3, 't6': 5, 'z1': 3, 'o1': 7}
PICTURES = {'c2': ['x-travels'], 't2': ['x-landed', 'y-landed', 'x-arrived', 'y-arrived']}
PART = {'g1': 'H', 'c2': 'C', 'e1': 'E', 'e2': 'E', 't2': 'T', 'e3': 'E', 't6': 'X', 'z1': 'Z', 'o1': 'O'}
THROWN_EARLY = ('Release', 'ThrowProjectile', 'ProjectileThrownButNotActive')
NEAR_CM = 100


def _trial(t):
    return ([(D + 'start-%s:%d' % (t, WAIT[t]), 'start-' + t)] + [(D + 'rows-%s-%d' % (t, k), 'rows-%s-%d' % (t, k)) for k in range(1, PAGES[t] + 1)] +
            [(D + 'trial-' + t, 'trial-' + t), (D + 'end-' + t, 'end-' + t)])


def _opening(e):
    return [(F + (':2' if e == 1 else ''), 'facts-%d' % e), (TP + 'pucks-state', 'pucks-%d' % e), (K, 'key-%d' % e), (PAINT, 'paint-%d' % e),
            (CR + 'state', 'colours-%d' % e)]


def _closing(e):
    return [(TP + 'pucks-state', 'pucks-end-%d' % e), (K, 'key-end-%d' % e), (PAINT, 'paint-end-%d' % e)]


def _plan():
    out = [('threebody', None)] + _opening(1) + [(D + 'fields', 'fields-1'), (TP + 'pucks-remove', 'remove-g1'), ('idle', None)]
    out += _trial('g1') + [(TP + 'pucks-install', 'install-c2'), (SS + 'follow-on', 'follow-1')] + _trial('c2')
    out += [(SS + 'state', 'shots-1'), (SS + 'follow-off', 'follow-off-1')] + _trial('e1') + _trial('e2')
    out += _closing(1) + [('threebody', None), ('leave', None), ('reenter', None)]
    out += _opening(2) + [('idle', None), ('gate', None), ('idle', None), (D + 'fields', 'fields-2'), (SS + 'follow-on', 'follow-2')] + _trial('t2')
    out += [(SS + 'state', 'shots-2'), (SS + 'follow-off', 'follow-off-2')] + _closing(2) + [('threebody', None), ('leave', None), ('reenter', None)]
    out += _opening(3) + [('idle', None), ('gate', None), ('idle', None), (D + 'fields', 'fields-3'), (TP + 'pucks-hold-off', 'hold-off')] + _trial('e3')
    out += [(TP + 'pucks-hold-on', 'hold-on')] + _trial('t6') + _closing(3)
    out += [(TP + 'pucks-remove', 'remove-z')] + _trial('z1') + [(TP + 'pucks-state', 'pucks-after-z'), ('threebody', None), ('leave', None), ('reenter', None)]
    out += _opening(4) + [('idle', None), (D + 'fields', 'fields-4'), (ORD + 'order-on', 'order-on')] + _trial('o1')
    out += [(ORD + 'order-state', 'order-state'), (ORD + 'order-off', 'order-off')] + _closing(4) + [('threebody', None), ('leave', None)]
    return out


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
TRIALS = [r[len('start-'):] for _, r in PLAN if r and r.startswith('start-')]
REPLY_BOUND = {'three-body-two-pucks-drive-2': 6900, 'three-body-two-pucks-2': 6900, 'three-body-puck-key-6': 6900, 'three-body-puck-paint-2': 7000,
               'restore-local-puck-order-2': 6900}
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
    or 'listed' (decides nothing)."""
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
    line("the driver's and the steps' replies under their bounds", big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'G', 'every one')
    sizes = [l for l in text if re.search(r'refus\w* .*(65,?534|too large|bytes)', l, re.I)]
    line('no script refused by the script sender for its size', sizes[:2] or 'none', 'hands-off-%s.txt' % tag, not sizes, 'G', 'none')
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
    head('2. The setup (S): 45 steps at each of four entries; steps 39 to 44 the key step 6, the two-pucks step 2, the colours step 3, '
         'the small step, the paint step 5, the readiness step; never the factory order step')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS] * ENTRIES, 'S', [STEPS] * ENTRIES)
    line('launcher: the paint sentence at each entry', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == ENTRIES and all(SENTENCE in l for l in loaded), 'S', [True] * ENTRIES)
    folder = folder_of(root)
    runner_copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    groups = entry_copies(logs, tag)
    line('the setup watch: range entries found in its copies (copies per entry)', [len(g[0]) for g in groups] or 'none',
         'range-setup-result-%s-entry-<n>.txt' % tag, len(groups) == ENTRIES, 'S', 'four entries')
    if groups:
        last = groups[-1][1].decode('utf-8', 'replace').splitlines()
        line("the runner's copy is the last entry's final copy", runner_copy == last if runner_copy else "the runner's copy MISSING",
             'range-setup-result-%s.txt' % tag, bool(runner_copy) and runner_copy == last, 'S', 'the same lines')
    entries = [('entry %d' % (i + 1), g[1].decode('utf-8', 'replace').splitlines(), ', '.join(g[0])) for i, g in enumerate(groups[:ENTRIES])]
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
        line('%s: rows of a replaced step or of the factory order step' % label, old or 'none', name, not old, 'S', 'none')
        reply = final[39].group(5) if final.get(39) else ''
        key = jload(reply) if reply else None
        v = [key.get('step'), key.get('version'), key.get('installed'), key.get('mode'), key.get('check')] if key else ('not readable' if reply else 'MISSING')
        want = ['three-body-puck-key', KEY_VERSION, True, 'cancel', CHECK_KEY_TEXT]
        line('%s: step 39, the key step (step, version, installed, mode, check)' % label, v, name, CHECK_KEY in reply and v == want, 'S', want)
        reply = final[40].group(5) if final.get(40) else ''
        two = jload(reply) if reply else None
        v = [two.get('step'), two.get('version'), two.get('installed'), two.get('check'), two.get('hold')] if two else ('not readable' if reply else 'MISSING')
        want = ['three-body-two-pucks', TWO_VERSION, True, CHECK_TWO_TEXT, True]
        line('%s: step 40, the two-pucks step (step, version, installed, check, hold)' % label, v, name, CHECK_TWO in reply and v == want, 'S', want)
        reply = final[41].group(5) if final.get(41) else ''
        line("%s: step 41 reply holds the colours step's check text" % label, CHECK_COLOURS in reply if reply else 'MISSING', name, CHECK_COLOURS in reply, 'S', CHECK_COLOURS)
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
    for e in range(1, ENTRIES + 1):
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
    for e in range(1, ENTRIES + 1):
        t = at('pucks-end-%d' % e)
        r = (t or {}).get('report') or {}
        line('entry %d end: the two-pucks step (writes, foreign, yielded, busy, arrivals, records, errors)' % e,
             [(r.get('writes') or {}).get('count'), (r.get('foreign') or {}).get('count'), r.get('yielded'), r.get('busy'), r.get('arrivals'), r.get('records'),
              (r.get('errors') or {}).get('count')] if t else 'MISSING', where('pucks-end-%d' % e), bool(t), 'listed')
        k = at('key-end-%d' % e)
        r = (k or {}).get('report') or {}
        line("entry %d end: the key step (presses, to-travel, ignored, travel's presses, holds, in-hand-flight, dropped)" % e,
             [r.get('presses'), r.get('to-travel'), r.get('ignored'), (r.get('travel') or {}).get('presses'), (r.get('travel') or {}).get('holds'),
              (r.get('travel') or {}).get('in-hand-flight'), (r.get('travel') or {}).get('dropped')] if k else 'MISSING', where('key-end-%d' % e), bool(k), 'listed')


# ---------------------------------------------------------------- 4. the trials
class Trial(object):
    """One trial of the driver. broken: it did not start, threw, timed out on a fatal step, was still running, or a reply
    is missing (every line that needs it is !!). cut: the driver ended it at a press whose state did not come
    ('not-arranged-<press>'): every line of it that is not met is !? (judged by nothing)."""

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
        ended = str(s.get('ended'))
        self.cut = ended[len('not-arranged-'):] if ended.startswith('not-arranged-') else None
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
            if ended != 'done' and not self.cut:
                self.problems.append('ended %s' % ended)
            if s.get('errors'):
                self.problems.append('errors %s' % show(s.get('errors'), 120))
        if not self.endr:
            self.problems.append('no end reply')
        self.timeouts = [x[0] for x in (s.get('timeouts') or []) if isinstance(x, list) and x]
        self.ok = not self.problems

    def f(self, k):
        return self.findings.get(k)

    def end_two(self):
        return ((self.endr or {}).get('end') or {}).get('two-pucks') or {}

    def end_key(self):
        return ((self.endr or {}).get('end') or {}).get('key') or {}

    def end_order(self):
        return ((self.endr or {}).get('end') or {}).get('order') or {}

    def state(self, press):
        s = self.f(press + '-state')
        return s if isinstance(s, dict) else None

    def press(self, press, test, meant):
        """The press's state at the press against what was meant: True when made and as meant; else None (not arranged)."""
        s = self.state(press)
        made = s is not None and num(self.f(press + '-ms'))
        good = made and bool(test(s))
        if not self.ok:
            line('%s: the press %s arranged (state at the press)' % (self.t, press), [s, 'the trial is not whole: ' + '; '.join(self.problems)],
                 where('trial-' + self.t, 'findings'), False, self.letter, meant)
            return False
        why = '' if good else (' (not arranged: the trial was cut at %s)' % self.cut if self.cut and not made else (' (not made)' if not made else ' (not as meant)'))
        line('%s: the press %s arranged (state at the press)%s' % (self.t, press, why), s, where('trial-' + self.t, 'findings: %s-state' % press), True if good else None,
             self.letter, meant)
        return good

    def need(self, reading, value, ok, wanted=None, letter=None, src=None, presses=None):
        """A line that needs the trial (and the presses named): !! when the trial is not whole; !? when a press it needs was
        not arranged, or the trial was cut and the line is not met."""
        letter = letter or self.letter
        src = src or where('trial-' + self.t, 'findings')
        if not self.ok:
            line(reading, [value, 'the trial is not whole: ' + '; '.join(self.problems)], src, False, letter, wanted)
            return
        unarranged = [p for p in (presses or []) if p not in ARRANGED.get(self.t, set())]
        if unarranged:
            line(reading + ' (judged by nothing: press %s not arranged)' % ', '.join(unarranged), value, src, True if ok else None, letter, wanted)
        elif self.cut and not ok:
            line(reading + ' (judged by nothing: the trial was cut at %s)' % self.cut, value, src, None, letter, wanted)
        else:
            line(reading, value, src, ok, letter, wanted)


ARRANGED = {}


def rows_whole(tr):
    """Whether every row the driver kept was read: the pages the driver had, all read within PAGES, and no row dropped
    by the driver's own bound (MAX_ROWS). Returns (whole, value) for a line."""
    pages = tr.page_count
    absent = [k for k in range(1, min(pages, PAGES[tr.t]) + 1) if not isinstance(tr.pages[k - 1], dict) or not isinstance(tr.pages[k - 1].get('rows'), list)] \
        if num(pages) else []
    dropped = (tr.summary or {}).get('rows-dropped')
    whole = num(pages) and pages <= PAGES[tr.t] and not absent and dropped == 0
    return whole, [pages, PAGES[tr.t], absent or 'none', dropped]


def arranged(tr, press, test, meant):
    if tr.press(press, test, meant):
        ARRANGED.setdefault(tr.t, set()).add(press)


def trial_head(tr):
    s = tr.summary or {}
    ok = tr.ok and not tr.cut
    v = [(tr.start or {}).get('started'), s.get('ended'), len(s.get('done') or []), s.get('timeouts'), s.get('errors')] if tr.summary else \
        ['MISSING' if not tr.start else tr.start.get('started'), 'no summary']
    line('%s: started, ended, steps done, timeouts, errors' % tr.t, v, where('trial-' + tr.t), True if ok else (None if tr.ok and tr.cut else False), tr.letter,
         'started, done, no error')
    taps = [e for e in (s.get('events') or []) if isinstance(e, list) and len(e) > 1 and str(e[1]).startswith('tap-')]
    refused = [e for e in (s.get('events') or []) if isinstance(e, list) and len(e) > 1 and str(e[1]).startswith('refused-')]
    line("%s: the driver's presses (ms, action, frame)" % tr.t, taps or 'none', where('trial-' + tr.t, 'events'), True, 'listed')
    line('%s: presses refused for a key down' % tr.t, refused or 'none', where('trial-' + tr.t, 'events'), not refused, 'G', 'none')
    line('%s: x, y, the steps that timed out, the hold and the order step at the start' % tr.t,
         [s.get('x'), s.get('y'), tr.timeouts, s.get('hold-at-start'), s.get('order-at-start')], where('trial-' + tr.t), True, 'listed')
    sw = tr.f('x-sweep')
    if isinstance(sw, dict):
        line("%s: the sweep (need, X's time to the owner's feet, the throw's distance used, by, ok, the heading chosen; samples: heading, prediction, "
             "routine, nearest body cm)" % tr.t, sw, where('trial-' + tr.t, 'findings: x-sweep'), True, 'listed')
    line("%s: X's landing read back (cm thrown, landing, to each body cm)" % tr.t, [tr.f('x-throw-cm'), tr.f('x-landing'), tr.f('x-landing-bodies-cm')],
         where('trial-' + tr.t, 'findings'), True, 'listed')


def arrivals(tr, whos, with_step=True):
    """A: the factory record and the driver's own read 300 ms after the end, for each body; the step's history."""
    for who in whos:
        rec = tr.f(who + '-record')
        cm = tr.f(who + '-arrived-cm')
        body = tr.f(who)
        v = [body, rec, cm]
        ok = isinstance(rec, dict) and rec.get('success') is True and num(rec.get('cm')) and rec['cm'] <= NEAR_CM and num(cm) and cm <= NEAR_CM
        tr.need("%s: %s's arrival: the factory record (success, place, cm from the landing) and the driver's read 300 ms after the end (cm)" % (tr.t, who.upper()),
                v, ok, 'success true; both within %d cm' % NEAR_CM, letter='A')
        line('%s: %s: the end of its disc (ms) and the body read then (the place before the game moved it, if it had not yet)' % (tr.t, who.upper()),
             [tr.f(who + '-end-ms'), tr.f(who + '-end-place')], where('trial-' + tr.t, 'findings'), True, 'listed')
    if not with_step:
        return
    two = tr.end_two()
    h = [x for x in (two.get('history') or []) if isinstance(x, dict)]
    bodies = [tr.f(w) for w in whos]
    mine = [x for x in h if x.get('body') in bodies]
    latest = {}
    for x in mine:
        latest[x.get('body')] = x
    got = [latest.get(b) for b in bodies]
    v = [[x.get('body'), x.get('arrival-source'), x.get('success'), x.get('distance-cm')] if x else None for x in got]
    ok = all(x and x.get('arrival-source') == 'factory-record' and x.get('success') is True and num(x.get('distance-cm')) and x['distance-cm'] <= NEAR_CM for x in got)
    tr.need("%s: the two-pucks step's history, each body's last entry (body, arrival source, success, cm)" % tr.t, v, ok,
            'factory-record, true, within %d cm' % NEAR_CM, letter='A', src=where('end-' + tr.t, 'end.two-pucks.history'))
    line("%s: the history's first reads (body, first read, its cm, the read at the entry)" % tr.t,
         [[x.get('body'), (x.get('first-read') or {}).get('at'), (x.get('first-read') or {}).get('distance-cm'), (x.get('read-at-entry') or {}).get('at')] for x in got if x],
         where('end-' + tr.t, 'end.two-pucks.history'), True, 'listed')


def step_lines(tr):
    two = tr.end_two()
    writes = (two.get('writes') or {}).get('last') or []
    d2d = [w for w in writes if isinstance(w, dict) and str(w.get('from') or '').startswith('AC_DualityRedeployDisc') and str(w.get('to') or '').startswith('AC_DualityRedeployDisc')]
    tr.need('%s: no write from one disc to another in the kept writes' % tr.t, d2d or 'none', not d2d, 'none', src=where('end-' + tr.t, 'end.two-pucks.writes'))
    fc = (two.get('foreign') or {}).get('count')
    ec = (two.get('errors') or {}).get('count')
    tr.need('%s: the two-pucks step saw no foreign change and had no error' % tr.t, [fc, ec, (two.get('errors') or {}).get('last')], fc == 0 and ec == 0, '[0, 0]',
            src=where('end-' + tr.t, 'end.two-pucks'))
    line('%s: the writes kept (frame, why, from, to, took, state)' % tr.t, [[w.get('frame'), w.get('why'), w.get('from'), w.get('to'), w.get('took'), w.get('state')]
                                                                           for w in writes if isinstance(w, dict)] or 'none', where('end-' + tr.t, 'end.two-pucks.writes'), True, 'listed')


def clock_rows(tr):
    """The Traveling rows' clock: [duration, finish, fixed-tick time, HUD value]."""
    return [r for r in tr.rows if isinstance(r, list) and len(r) >= 13 and r[3] == 'Traveling' and isinstance(r[12], list) and len(r[12]) == 4]


def clock_listing(tr):
    rows = clock_rows(tr)
    pick = rows[:2] + rows[len(rows) // 2:len(rows) // 2 + 1] + rows[-2:] if len(rows) > 5 else rows
    line('%s: the clock of each Traveling row (ms, slot, [duration, finish, fixed-tick time, HUD value]); a reading' % tr.t,
         [[r[0], r[2], r[12]] for r in pick] or 'no Traveling row', where('rows-%s-1' % tr.t, 'rows'), True, 'listed')


FIELDS_KEYS = ('redeploy-machine-state', 'redeploy-duration', 'redeploy-finish-time', 'predicted-duration-field', 'machine-time-left', 'fixed-tick-time', 'script-time',
               'store-row', 'vector-make', 'nearest-valid-spawn', 'factory-records', 'paint-disc-slots')
HUD_READS = ('script-time', 'store-row')


def forms():
    head('4. The new call forms, each alone (P): fields at each entry')
    for e in range(1, ENTRIES + 1):
        fd = (at('fields-%d' % e) or {}).get('fields')
        if not isinstance(fd, dict):
            line('entry %d: fields' % e, 'MISSING', where('fields-%d' % e), False, 'P')
            continue
        bad = [k for k in FIELDS_KEYS if k not in fd or (isinstance(fd.get(k), str) and fd[k].startswith('ERROR'))]
        for i, b in enumerate(fd.get('bodies') or []):
            bad += ['body %d %s' % (i, k) for k, v in b.items() if isinstance(v, str) and v.startswith('ERROR') and k != 'view']
            if not num(b.get('duration-to-owner')):
                bad.append('body %d duration-to-owner not a number' % i)
        line('entry %d: every new read answered (the routine\'s travel time per body, the nearest valid place, the vector, the script time, the store row, '
             'the predicted field, the factory records, the paint numbers)' % e, bad or 'yes', where('fields-%d' % e, 'fields'), not bad, 'P', 'no read refused')
        line('entry %d: the reads (state, duration, finish, predicted, time left, fixed-tick, script time, store row, nearest, factory records, paint numbers; '
             'per body: time to the owner, place, view)' % e, [[fd.get(k) for k in FIELDS_KEYS], [[b.get('duration-to-owner'), b.get('position'), b.get('view')]
                                                                  for b in fd.get('bodies') or []], fd.get('roster')], where('fields-%d' % e, 'fields'), True, 'listed')


def hud_readable():
    fd = (at('fields-1') or {}).get('fields')
    return isinstance(fd, dict) and num(fd.get('script-time')) and isinstance(fd.get('store-row'), list)


def gate_values():
    head("5. One throw with the factory as it is (H): g1 (the two-pucks step removed); its arrival (A)")
    rm = at('remove-g1')
    line('g1 setup: the two-pucks step removed by its word (present, factory)', [rm.get('present'), (rm.get('report') or {}).get('factory')] if rm else 'MISSING',
         where('remove-g1'), bool(rm) and rm.get('present') is True and (rm.get('report') or {}).get('factory') == 'put-back', 'H', '[true, "put-back"]')
    tr = Trial('g1')
    trial_head(tr)
    whole, wv = rows_whole(tr)
    line('g1: every page of rows read (pages, read up to, pages absent, rows dropped by the driver)', wv, where('rows-g1-1', 'pages'),
         whole, 'H', 'pages <= %d, none absent, 0 dropped' % PAGES['g1'])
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
    tr.need("g1: the slot's values in order (proj, then X's disc, then nothing)", seq, ok, ['-', 'proj', want, '-'], src=where('rows-g1-1', 'rows'))
    for col, name in ((3, 'machine'), (7, 'item in hand'), (8, 'throw machine')):
        s = []
        for r in rows:
            if not s or s[-1][1] != r[col]:
                s.append([r[0], r[col]])
        line('g1: %s as it changed (ms, value)' % name, s[:24], where('rows-g1-1', 'rows'), True, 'listed')
    clock_listing(tr)
    arrivals(tr, ['x'], with_step=False)


def control():
    head('6. Control (C): c2, the swap key while X really travels; the gate crossings')
    ins = at('install-c2')
    line('c2 setup: the two-pucks step installed by its word (installed, check)', [ins.get('installed'), ins.get('check')] if ins else 'MISSING', where('install-c2'),
         bool(ins) and ins.get('installed') is True and ins.get('check') == CHECK_TWO_TEXT, 'C', [True, CHECK_TWO_TEXT])
    tr = Trial('c2')
    trial_head(tr)
    arranged(tr, 'swap', lambda s: s.get('machine') == 'Traveling' and num(s.get('x-left')) and s['x-left'] >= 1.0, 'the machine Traveling, X with 1 s or more left')
    tr.need('c2: the owner in X after the swap tapped while X travelled (ms; X\'s end ms)', [tr.f('in-x-ms'), tr.f('x-end-ms')], num(tr.f('in-x-ms')), 'a time', presses=['swap'])
    w = (tr.end_two().get('writes') or {}).get('count')
    tr.need("c2: the two-pucks step wrote nothing (R1: the slot is the game's while the selected body travels)", w, w == 0, 0, src=where('end-c2', 'end.two-pucks.writes'))
    step_lines(tr)
    arrivals(tr, ['x'])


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


def early():
    head('7. The early press (E): e1 and e2 (hold on), e3 (hold off)')
    for t in ('e1', 'e2'):
        tr = Trial(t)
        trial_head(tr)
        if t == 'e1':
            arranged(tr, 'early', lambda s: s.get('hand') == 32 and s.get('throw') in THROWN_EARLY and not s.get('x-left'), 'the thrown puck in hand, Release, '
                     'ThrowProjectile or ProjectileThrownButNotActive, no disc')
            tr.need('e1: the press 150 ms or more after the fire tap (ms)', tr.f('early-after-fire-ms'), num(tr.f('early-after-fire-ms')) and tr.f('early-after-fire-ms') >= 150,
                    '150 or more', presses=['early'])
            press = 'early'
        else:
            arranged(tr, 'late', lambda s: s.get('hand') != 32 and s.get('flight') is True and not s.get('x-left'), 'the puck out of the hand and in the air, no disc')
            press = 'late'
        k = tr.end_key().get('travel') or {}
        names = ('holds', 'held-done', 'in-hand-flight', 'take-outs', 'game-took-out')
        # The key step's counters run through the whole range entry. e2 follows e1 in entry 1, so e2 is judged by what
        # it added since e1's end (the checker's change: the totals alone would pass on e1's press).
        base = {}
        if t == 'e2':
            prev = ((at('end-e1') or {}).get('end') or {}).get('key')
            if not isinstance(prev, dict):
                tr.need("e2: held and carried out once the disc started (e1's end reply is needed to count e2's own)", 'e1 end MISSING', False, "e1's end reply",
                        src=where('end-e1', 'end.key.travel'), presses=[press])
                base = None
            else:
                pk = prev.get('travel') or {}
                base = {n: (pk.get(n) or 0) for n in names}
        if base is not None:
            d = {n: (k.get(n) or 0) - base.get(n, 0) for n in names}
            v = [d[n] for n in names] if t == 'e2' else [k.get(n) for n in names]
            ok = d['holds'] >= 1 and d['held-done'] >= 1 and (d['take-outs'] + d['game-took-out']) >= 1
            if t == 'e1':
                ok = ok and d['in-hand-flight'] >= 1
            tr.need('%s: held and carried out once the disc started (holds, held-done, in-hand-flight, take-outs, game-took-out; %s)' % (
                t, "added since e1's end" if t == 'e2' else 'this entry so far'), v, ok,
                'holds, held-done%s and a take-out 1 or more' % (', in-hand-flight' if t == 'e1' else ''), src=where('end-' + t, 'end.key.travel'), presses=[press])
        tr.need("%s: Y's puck in hand while X travelled (y-out ms, X travelling then, X's time left then)" % t, [tr.f('y-out-ms'), tr.f('y-out-x-travelling'), tr.f('y-out-x-left')],
                num(tr.f('y-out-ms')) and tr.f('y-out-x-travelling') is True, 'a time; true', presses=[press])
        line("%s: the key step's tick: presses left to the travel look, ignored counts (this entry so far)" % t, [tr.end_key().get('to-travel'), tr.end_key().get('ignored')],
             where('end-' + t, 'end.key'), True, 'listed')
        if t == 'e1':
            arranged(tr, 't4', lambda s: s.get('throw') == 'Targeting' and s.get('hand') == 32 and num(s.get('x-left')) and s['x-left'] >= 0.6, 'Y aiming, X with 0.6 s or more left')
            ig = tr.end_key().get('ignored') or {}
            tr.need("e1 R4: the puck key with Y's puck in hand while X travels: refused (hand, next, y, the key step's travelling refusals)",
                    [tr.f('t4-hand'), tr.f('t4-next'), tr.f('y'), ig.get('travelling')], tr.f('t4-hand') == 32 and tr.f('t4-next') == tr.f('y') and (ig.get('travelling') or 0) >= 1,
                    '32, y, 1 or more', presses=['t4'])
        arrivals(tr, ['x'])
    off = at('hold-off')
    line('e3 setup: the hold turned off (present, hold)', [off.get('present'), off.get('hold')] if off else 'MISSING', where('hold-off'), bool(off) and off.get('hold') is False, 'E', '[true, false]')
    tr = Trial('e3')
    trial_head(tr)
    arranged(tr, 'early', lambda s: s.get('hand') == 32 and s.get('throw') in THROWN_EARLY and not s.get('x-left'), 'as e1')
    near = [v for v in (tr.f('x-landing-bodies-cm') or []) if num(v)]
    away = bool(near) and min(near) >= 300
    line('e3: the landing 3 m or more from every body (cm to each body)%s' % ('' if away or not tr.ok else ' (not arranged)'), tr.f('x-landing-bodies-cm'), where('trial-e3', 'findings'),
         True if away else (False if not tr.ok else None), 'E', '300 or more each')
    if away:
        ARRANGED.setdefault('e3', set()).add('away')
    k = tr.end_key().get('travel') or {}
    tr.need('e3: nothing after the press in the air (hand, next, x, flight-hold-off)', [tr.f('after-hand'), tr.f('after-next'), tr.f('x'), (k.get('ignored') or {}).get('flight-hold-off')],
            'after-hand' in tr.findings and tr.f('after-hand') != 32 and tr.f('after-next') == tr.f('x') and ((k.get('ignored') or {}).get('flight-hold-off') or 0) >= 1,
            'not 32, x, 1 or more', presses=['early', 'away'])
    on = at('hold-on')
    line('after e3: the hold turned on again (present, hold)', [on.get('present'), on.get('hold')] if on else 'MISSING', where('hold-on'), bool(on) and on.get('hold') is True, 'E', '[true, true]')


def two_discs():
    head('8. Two discs (T): t2, entry 2')
    tr = Trial('t2')
    trial_head(tr)
    arranged(tr, 'press', lambda s: num(s.get('x-left')) and s['x-left'] >= 2.0 and s.get('hand') != 32, 'X with 2 s or more left, no puck in hand')
    tr.need("t2 R2: Y's puck out while X travelled (y-out ms, X travelling then, X's time left)", [tr.f('y-out-ms'), tr.f('y-out-x-travelling'), tr.f('y-out-x-left')],
            num(tr.f('y-out-ms')) and tr.f('y-out-x-travelling') is True, 'a time; true', presses=['press'])
    line("t2: Y's aim (Y's time to the owner's feet, distance used, tries: heading, cm from X's landing, routine, prediction; chosen; ok)", tr.f('y-aim'),
         where('trial-t2', 'findings: y-aim'), True, 'listed')
    arranged(tr, 'y-fire', lambda s: s.get('throw') == 'Targeting' and s.get('hand') == 32 and num(s.get('x-left')) and s['x-left'] >= 1.0 and num(s.get('predicted')) and
             s['predicted'] > s['x-left'] + 0.3, "Y aiming, X with 1 s or more left, Y's predicted travel 0.3 s or more longer than X's time left")
    xe, ye = tr.f('x-end-ms'), tr.f('y-end-ms')
    first = num(xe) and num(ye) and xe < ye
    line("t2: X (selected) arrived first (X's end ms, Y's end ms)%s" % ('' if first or not tr.ok else ' (not arranged: Y first; the slot emptied at its arrival, bundle 42377)'),
         [xe, ye], where('trial-t2', 'findings'), True if first else (False if not tr.ok else None), 'T', "X's end before Y's")
    if first:
        ARRANGED.setdefault('t2', set()).add('order')
    tr.need('t2: two discs alive at once (Y\'s disc ms, X still travelling then)', [tr.f('y-disc-ms'), tr.f('two-alive')], tr.f('two-alive') is True, 'true', presses=['y-fire'])
    apart = tr.f('landings-apart-cm')
    line('t2: the two landings 5 m or more apart (cm)%s' % ('' if num(apart) and apart >= 500 or not tr.ok else ' (not arranged)'), apart, where('trial-t2', 'findings'),
         True if num(apart) and apart >= 500 else (False if not tr.ok else None), 'T', '500 or more')
    arranged(tr, 't3', lambda s: num(s.get('x-left')) and s['x-left'] >= 0.5 and num(s.get('y-left')) and s['y-left'] >= 0.5 and s.get('hand') != 32,
             'X and Y travelling, each with 0.5 s or more left')
    tr.need('t2 R3: the puck key with both travelling: X selected, no puck in hand (next, x, hand)', [tr.f('t3-next'), tr.f('x'), tr.f('t3-hand')],
            tr.f('t3-next') == tr.f('x') and 't3-hand' in tr.findings and tr.f('t3-hand') != 32, 'x, not 32', presses=['t3'])
    arranged(tr, 'swap', lambda s: s.get('next') == tr.f('x') and num(s.get('x-left')) and s['x-left'] >= 0.4, 'X selected and travelling with 0.4 s or more left')
    line('t2: the swap machine right after the swap key (state)', tr.f('swap-state'), where('trial-t2', 'findings'), True, 'listed')
    x = tr.f('x')
    ctl = [r[0] for r in tr.rows if isinstance(r, list) and len(r) > 5 and r[5] == x and num(r[0])]
    first_in = ctl[0] if ctl else None
    whole, wv = rows_whole(tr)
    line('t2: every page of rows read (pages, read up to, pages absent, rows dropped by the driver)', wv, where('rows-t2-1', 'pages'), True if whole else None, 'T',
         'pages <= %d, none absent, 0 dropped' % PAGES['t2'])
    if tr.ok and not whole and not num(first_in):
        line("t2: the owner in X after the swap, not before X's disc ended (judged by nothing: no row with X in control among the rows read)",
             [first_in, tr.f('x-end-ms'), tr.f('in-x-ms')], where('rows-t2-1', 'rows'), None, 'T', 'in X at or after the end')
    else:
        tr.need("t2: the owner in X after the swap, not before X's disc ended (the first row with X in control, ms; X's end ms; the driver's in-X ms)",
                [first_in, tr.f('x-end-ms'), tr.f('in-x-ms')], num(first_in) and num(tr.f('x-end-ms')) and first_in >= tr.f('x-end-ms'), 'in X at or after the end',
                src=where('rows-t2-1', 'rows'), presses=['swap', 'order'])
    step_lines(tr)
    arrivals(tr, ['x', 'y'])
    clock_listing(tr)
    two = [r for r in tr.rows if isinstance(r, list) and len(r) >= 14 and isinstance(r[10], str) and len(r[10].split(';')) == 2]
    line("t2: the paint and colour numbers in the rows with two discs (ms, discs, p:<body letter><paint slots>|c:<body letter><colour entries>)",
         [[r[0], r[10], r[13]] for r in two[:4]] or 'no row with two discs', where('rows-t2-1', 'rows'), True, 'listed')


def crossing():
    head("9. The crossing (X): t6, entry 3 (R4; X arrives while Y's puck is in the air)")
    tr = Trial('t6')
    trial_head(tr)
    arranged(tr, 'press', lambda s: num(s.get('x-left')) and s['x-left'] >= 1.6 and s.get('hand') != 32, 'X with 1.6 s or more left, no puck in hand')
    arranged(tr, 't4', lambda s: s.get('throw') == 'Targeting' and s.get('hand') == 32 and num(s.get('x-left')) and s['x-left'] >= 0.8, 'Y aiming, X with 0.8 s or more left')
    ig = tr.end_key().get('ignored') or {}
    tr.need("t6 R4: the puck key with Y's puck in hand while X travels: refused (hand, next, y, travelling refusals)", [tr.f('t4-hand'), tr.f('t4-next'), tr.f('y'), ig.get('travelling')],
            tr.f('t4-hand') == 32 and tr.f('t4-next') == tr.f('y') and (ig.get('travelling') or 0) >= 1, '32, y, 1 or more', presses=['t4'])
    arranged(tr, 'y-fire', lambda s: s.get('throw') == 'Targeting' and num(s.get('x-left')) and 0.05 < s['x-left'] <= 0.6, 'Y aiming, X with 0.05 to 0.6 s left')
    tr.need("t6: X's disc ended while Y's puck was in the air", tr.f('x-ended-with-y-in-air'), tr.f('x-ended-with-y-in-air') is True, 'true', presses=['y-fire'])
    tr.need("t6: Y's disc started after that (ms)", tr.f('y-disc-ms'), num(tr.f('y-disc-ms')), 'a time', presses=['y-fire'])
    step_lines(tr)
    arrivals(tr, ['x', 'y'])


def removal():
    head('10. The removal (Z): the word, then z1')
    rm = at('remove-z')
    rem = ((rm or {}).get('removed') or {}) if isinstance((rm or {}).get('removed'), dict) else {}
    v = [rm.get('present'), rem.get('factory'), rem.get('slot-before'), rem.get('newest'), rem.get('slot-after'), rem.get('list-at-removal')] if rm else 'MISSING'
    line('the removal (present, factory, slot before, newest, slot after, list)', v, where('remove-z'), bool(rm) and rm.get('present') is True and rem.get('factory') == 'put-back', 'Z',
         '[true, "put-back", ...]')
    tr = Trial('z1')
    trial_head(tr)
    arranged(tr, 'press', lambda s: num(s.get('x-left')) and s['x-left'] >= 1.0 and s.get('hand') != 32, 'X with 1 s or more left, no puck in hand')
    tr.need('z1: the puck key while X travels after the removal: nothing (hand, next, x)', [tr.f('after-hand'), tr.f('after-next'), tr.f('x')],
            'after-hand' in tr.findings and tr.f('after-hand') != 32 and tr.f('after-next') == tr.f('x'), 'not 32, x', presses=['press'])
    tr.need('z1: the driver ran without the two-pucks step', (tr.summary or {}).get('two-pucks-at-start'), (tr.summary or {}).get('two-pucks-at-start') is False, 'false')
    af = at('pucks-after-z')
    line('after z1: the two-pucks state (present)', af.get('present') if af else 'MISSING', where('pucks-after-z'), bool(af) and af.get('present') is False, 'Z', 'false')


def order():
    head("11. The factory order (O, A3): entry 4, order-on, o1, order-state, order-off")
    on = at('order-on')
    line('order-on: installed with its check text (installed, check, swaps found)', [on.get('installed'), on.get('check'), on.get('swaps')] if on else 'MISSING', where('order-on'),
         bool(on) and on.get('installed') is True and on.get('check') == CHECK_ORDER_TEXT, 'O', [True, CHECK_ORDER_TEXT])
    tr = Trial('o1')
    trial_head(tr)
    tr.need('o1: the order step installed at the start', (tr.summary or {}).get('order-at-start'), (tr.summary or {}).get('order-at-start') is True, 'true')
    o = tr.end_order()
    v = [o.get('active'), o.get('discs'), o.get('registered-again'), o.get('already-set'), o.get('not-taken'), o.get('with-swap-queued'), (o.get('errors') or {}).get('count')]
    tr.need("o1: the order step registered the trial's disc again (active, discs, registered-again, already-set, not-taken, with-swap-queued, errors)", v,
            o.get('active') is True and (o.get('registered-again') or 0) >= 1 and o.get('not-taken') == 0 and (o.get('errors') or {}).get('count') == 0,
            'active, 1 or more again, none not taken, no error', src=where('end-o1', 'end.order'))
    line('o1: the order step\'s last records (disc, in the call, before, after)', o.get('last'), where('end-o1', 'end.order.last'), True, 'listed')
    rows = clock_rows(tr)
    x = tr.f('x')
    mine = [r for r in rows if r[2] == 'disc-%s' % x]
    set_ = [r for r in mine if num(r[12][0]) and r[12][0] > 0]
    def near(r):
        lefts = [p for p in str(r[10]).split(';') if p.startswith('%s:' % x)]
        try:
            left = float(lefts[0].split(':')[1]) if lefts else None
        except ValueError:
            left = None
        return num(r[12][1]) and num(r[12][2]) and left is not None and abs(r[12][1] - (r[12][2] + left)) <= 0.1
    ok = bool(mine) and len(set_) == len(mine) and all(near(r) for r in mine)
    whole, wv = rows_whole(tr)
    line('o1: every page of rows read (pages, read up to, pages absent, rows dropped by the driver)', wv, where('rows-o1-1', 'pages'), True if whole else None, 'O',
         'pages <= %d, none absent, 0 dropped' % PAGES['o1'])
    tr.need("o1: every Traveling row of X's disc with the duration above 0 and the finish time within 0.1 s of the fixed-tick time plus X's time left "
            '(rows, rows set, rows near)', [len(mine), len(set_), len([r for r in mine if near(r)])], ok, 'all of them', src=where('rows-o1-1', 'rows'))
    if hud_readable():
        hud = [r for r in mine if num(r[12][3])]
        tr.need('o1: the HUD value (from the store row and the script time, as the widget computes it) a number in those rows (rows, with a value)',
                [len(mine), len(hud)], bool(mine) and len(hud) == len(mine), 'all of them', src=where('rows-o1-1', 'rows'))
    else:
        line("o1: the HUD value: entry 1's fields could not read the script time or the store row (judged by nothing)", None, where('fields-1', 'fields'), None, 'O', 'readable')
    clock_listing(tr)
    g = Trial('g1')
    line('g1 against o1: the clock in the first and the last Traveling row of each ([duration, finish, fixed-tick, HUD])',
         [[r[12] for r in clock_rows(g)[:1] + clock_rows(g)[-1:]], [r[12] for r in rows[:1] + rows[-1:]]], where('rows-g1-1', 'rows') + ', ' + where('rows-o1-1', 'rows'), True, 'listed')
    arrivals(tr, ['x'])
    st = at('order-state')
    line('order-state (present, active, registered-again)', [st.get('present'), ((st.get('report') or {}).get('active')), ((st.get('report') or {}).get('registered-again'))] if st else 'MISSING',
         where('order-state'), bool(st) and st.get('present') is True, 'O', 'present')
    off = at('order-off')
    v = [off.get('present'), (off.get('off') or {}).get('factory') if isinstance(off.get('off'), dict) else off.get('off')] if off else 'MISSING'
    line('order-off: the old order back (present, factory)', v, where('order-off'), bool(off) and v == [True, 'put-back'], 'O', [True, 'put-back'])


# ---------------------------------------------------------------- the pictures (C, T, G)
def pictures(logs, tag, text):
    head("12. The pictures (C, T, G): the driver's in c2 and t2, against the picture probe's list and the files moved "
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
        tr.need('%s: the pictures taken (label, taken)' % t, [[x.get('label'), x.get('taken')] for x in pics] or 'none', got == labels and all(x.get('taken') is True for x in pics),
                [[l, True] for l in labels])
        bad_back = [x.get('label') for x in pics if str(x.get('aid') or '').startswith('test-aid') and not re.match(
            r'^(test-aid: written back|not written back: the body in control changed)', str(x.get('back') or ''))]
        tr.need('%s: every view aid of a picture written back, or why not said' % t, bad_back or 'yes', not bad_back, 'yes')
        line("%s: the pictures' view aids (label, aid, back, view read before, subjects)" % t, [[x.get('label'), x.get('aid'), x.get('back'), x.get('view'), x.get('subjects')]
                                                                                              for x in pics] or 'none', where('trial-' + t, 'pictures'), True, 'listed')
        taken += ['twopucks2 %s %s' % (t, x.get('label')) for x in pics if x.get('taken') is True]
    asked = []
    for role in ('shots-1', 'shots-2'):
        s = at(role)
        for a in ((s or {}).get('asked') or []):
            if isinstance(a, list) and len(a) == 2 and a not in asked:
                asked.append(a)
        line("%s: the picture probe's list (asked, failed, errors)" % role, [(s or {}).get('asked-count'), (s or {}).get('failed'), (s or {}).get('errors')] if s else 'MISSING',
             where(role), bool(s) and not (s or {}).get('failed') and not (s or {}).get('errors'), 'G', 'no failure, no error')
    labels = [a[1] for a in asked]
    missing = [x for x in taken if x not in labels]
    line("every picture the driver took is in the picture probe's list", missing or 'yes (%d)' % len(taken), where('shots-1', 'asked') + ', ' + where('shots-2', 'asked'),
         not missing and len(taken) == sum(len(v) for v in PICTURES.values()), 'G', 'yes (%d)' % sum(len(v) for v in PICTURES.values()))
    others = [x for x in labels if x not in taken]
    line('pictures in the list not asked by the driver (another probe following)', others or 'none', where('shots-2', 'asked'), True, 'listed')
    moved = [re.search(r'pictures: ([0-9]+) moved to logs', l) for l in text]
    moved = [int(m.group(1)) for m in moved if m]
    files = len(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('pictures moved to logs by the runner against the pictures asked (moved, asked, files found)', [moved[-1] if moved else 'no line', len(asked), files],
         'hands-off-%s.txt, shot-%s-*.png' % (tag, tag), bool(moved) and moved[-1] == len(asked) == files, 'G', 'the three equal')


# ---------------------------------------------------------------- the guards (G)
def guards(logs, tag):
    head("13. The guards of the command (series file), the setup watch and the owner's files (G)")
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
              ('during the session: the patched launcher names the five steps with their check texts', r'the patched launcher (names|does NOT name) the five steps',
               'names the five steps of stage 15b with their check texts'),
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
    menus = [s for s in STAGES if re.search(r'\b(store|buy|sponsor|shop)', s, re.I)]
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


ORDER = 'SPHACETXZOG'
NAMES_OF = {'S': 'the setup', 'P': 'the new call forms (fields)', 'H': 'one throw with the factory as it is (g1)', 'A': 'the arrivals (A1)',
            'C': 'control (c2, the gate crossings)', 'E': 'the early press (e1, e2, e3; A2)', 'T': 'two discs (t2)', 'X': 'the crossing (t6)', 'Z': 'the removal (z1)',
            'O': 'the factory order (o1; A3)', 'G': "the guards (numbering, replies, presses, the command, the owner's files)"}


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
    ARRANGED.clear()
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
    sections.append(('one throw', 'H', gate_values))
    sections.append(('control', 'C', control))
    sections.append(('gate crossings', 'C', lambda: gate_crossings(logs, tag, holder['text'])))
    sections.append(('early press', 'E', early))
    sections.append(('two discs', 'T', two_discs))
    sections.append(('crossing', 'X', crossing))
    sections.append(('removal', 'Z', removal))
    sections.append(('order', 'O', order))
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
        print("ANSWER: Y  the start's own setup installed the five steps at four entries (45 steps); the new call forms answered; every arrival "
              "was read from the factory's record at the landing; a press with the thrown puck still in hand was held and carried out; the second "
              'puck came out while the first body travelled, two discs travelled at once, the swap landed in the selected body after its arrival; '
              "the removal put back the game's rule; the factory order gave the travel its clock and its countdown value; no guard marked")
    elif rehearsal and not groups:
        print('ANSWER: R  rehearsal: no part marked; the route was not read, so the answer is never Y')
    else:
        first_ = groups[0] if groups else ('S' if letter != 'A' else 'G')
        print('ANSWER: %s  the first failing part: %s%s' % (first_, NAMES_OF[first_], ('; also failing: ' + ', '.join(NAMES_OF[x] for x in groups[1:])) if len(groups) > 1 else ''))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if yes else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
