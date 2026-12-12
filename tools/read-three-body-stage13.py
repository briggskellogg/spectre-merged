"""Read the result files of the three-body stage 13 session (tag threebody13: version 4 of the candidate key step,
mod/candidate/three-body-puck-key-4.js, in its default mode cancel-early-ask, installed by the three-body start's own
setup in the place of version 3; the game's own pull-out replayed at a press of the puck key with the early ask and the
choice made at the ask, watched frame by frame). File-only. Made from tools/read-three-body-stage12.py (not changed).

usage: read-three-body-stage13.py <tag> [--logs DIR] [--root DIR]
  --root DIR  the project folder whose runtime/three-body-paint-root.js is read and whose name's length the small
              step's reply must give (default: the folder this reader lies in, one up). For rehearsals only.

Stage 13 is stage 12's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries; the paint step installed by the start's own setup), with the launcher change of stage 13 in the session patch
(tools/pending/three-body/stage13/launcher-early.patch: the key step line of the setup list names version 4 and its
check text "check":"three-body-puck-key:4:cancel-early-ask:installed"). The session sends no install word to the key
step at all; the watcher probe mod/probe/three-body-pullout.js (version 3, unchanged) records each trial once per engine
frame and makes its presses of the puck key. Terms: tools/pending/three-body/stage13/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader),
then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is
missing or wrong; a line marked !? is a reading the terms need that could not be measured (it never counts as met).
Every marked line carries the letter of its part: S the setup, A the first body, D the double presses, T the throw,
B the second body, E the second entry, P the paint at every look (c7), W the switch without another item and without
the old picture in the new take-out (c8), G the guards (numbering, replies, pictures, the command's guards, the owner's
files). Lines marked [listed] decide nothing by themselves.

ANSWER: Y only when no line is marked (neither !! nor !?); else the letter of the first failing part in the order
S A D T B E P W G, with the others named. Then OLD PICTURE (for a person, never the ANSWER): per press of each trial,
how many looks and ms the old body's picture stood after the new take-out began. The last line, PAINT: P0, P1, P2 or P?
over the baselines; it never changes the ANSWER or the exit code. Exit code 0 only for Y.

The screen pictures (logs/shot-<tag>-*.png) are counted; the single ones are read as numbers only (two boxes on the
puck, listed, never judged). Nothing of a picture is printed, copied or kept. The project folder is never printed.
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STEPS = 44
NAMES = ['alpha', 'beta', 'omega']
BCL = 'T_DualityPuck_BCL'
PAINT_VERSION = 4
KEY_VERSION = 4
DEFAULT = 'emissive-top'
KEY_STEP, KEY_V1, KEY_V3 = 'mod/candidate/three-body-puck-key-4.js', 'mod/three-body-puck-key.js', 'mod/candidate/three-body-puck-key-2.js'
COLOUR_STEP = 'mod/three-body-colours.js'
ROOT_STEP, PAINT_STEP = 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
AT = {39: KEY_STEP, 40: COLOUR_STEP, 41: ROOT_STEP, 42: PAINT_STEP, 43: READY_STEP}
CHECK = '"check":"three-body-puck-key:4:cancel-early-ask:installed"'
CHECK_V3 = '"check":"three-body-puck-key:3:cancel:installed"'
PAINT_PREFIX = '{"step":"three-body-puck-paint","installed":true,"bodies":3,'
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
W = 'script:mod/probe/three-body-pullout.js:'
K = 'script:mod/candidate/three-body-puck-key-4.js'

# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command.
DEFAULT_MODE = 'cancel-early-ask'
# A trial: the watcher records MS milliseconds and presses the puck action at the times of PRESSES (default PRESS_AT),
# each held 80 ms; the runner waits WAIT s after its reply; then PAGES pages of its rows, the key step's state and the
# paint step's state. PAGES: stage 11's (the most the stand-in needed plus one); threebody11's trials had at most 38
# rows (1 page).
MS, PRESS_AT, WAIT, PAGES = 2500, 300, 3, 3
# a3: two presses 700 ms apart (two replays); a4: the second press 110 ms after the first (as stage 12: the watcher's
# hold is 80 ms and must be over before the next press). MEASURED in threebody12: the cancel-early replays ended 20 ms
# (x1) after the press by the step's clock, so the second press of a4 may fall after the first replay (outcome B).
PRESSES = {'a3': [300, 1000], 'a4': [300, 410]}
# How each trial's presses count in the key step: accepted (a replay and a choice each) and ignored as 'replay'.
ACCEPTED = {'a3': [0, 1], 'a4': [0]}
SERIES_COUNT, SERIES_GAP = 20, 100
SETTLE = 4


def presses_of(lab):
    return PRESSES.get(lab, [PRESS_AT])


def accepted_of(lab):
    return ACCEPTED.get(lab, [0])


def _trial(lab, settle=0):
    return ([(W + 'start-%s-%d-press-%s:%d' % (lab, MS, '-'.join(str(x) for x in presses_of(lab)), WAIT), 'start-' + lab)] +
            [(W + 'rows-%s-%d' % (lab, k), 'rows-%s-%d' % (lab, k)) for k in range(1, PAGES + 1)] +
            [(K + ':key-state', 'key-' + lab), (PAINT + 'state' + (':%d' % settle if settle else ''), 'paint-' + lab)])


def _pictured(lab):
    return ([(S + 'series-%d-%d-%s' % (SERIES_COUNT, SERIES_GAP, lab), 'series-' + lab)] + _trial(lab, SETTLE) +
            [(S + 'shot-%ss:1' % lab, 'shot-%ss' % lab)])


def _settled(lab):
    return _trial(lab, SETTLE) + [(S + 'shot-%ss:1' % lab, 'shot-%ss' % lab)]


def _later(lab):
    return [(P + 'put-away:2', 'put-away-' + lab)] + _trial(lab)


def _plan():
    # Entry 1, the first body: the setup as the start made it (read only; no word to the key step).
    p = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
         (PAINT + 'state', 'paint-entry-1'), (K + ':key-state', 'key-entry-1'), ('idle', None)]
    # The baseline: the first take-out of the entry (the watcher's press with the puck away), then the trials.
    # (F5) A later take-out of the same body as a second baseline: the puck put away as before a6, then the watcher's
    # press with the puck away again.
    p += _trial('base1') + _later('base1later') + _trial('a1') + _trial('a2') + _trial('a3') + _trial('a4') + _pictured('a5')
    # The take-out's press (the puck away) is counted by the key step (MEASURED in threebody11: presses + 1, ignored
    # 'not-in-hand' + 1): the key step's state is read again right before a6, so that a6's counts start there.
    p += [(P + 'put-away:2', 'put-away-a'), (P + 'take-out:4', 'take-out-a6'), (K + ':key-state', 'key-before-a6')] + _trial('a6')
    # The throw through the gate (the runner's gate stage) must move the body chosen by a6.
    p += [(P + 'put-away:4', 'put-away-gate'), ('idle', None), (K + ':key-state', 'key-before-gate'), ('gate', None), ('idle', None),
          (KW + 'state', 'kw-after-gate'), (PAINT + 'state', 'paint-after-gate')]
    # The second body: its key step state, its first take-out as its baseline, two trials, the second with a picture
    # series (one trial of each body has one: a5 and b2) and a settled picture.
    p += [(K + ':key-state', 'key-c2-state')] + _trial('c2base') + _later('c2later') + _trial('b1') + _pictured('b2')
    p += [(P + 'put-away:2', 'put-away-end-1'), (S + 'state', 'shots-1'), (P + 'dispose', 'dispose-1'), (KW + 'state', 'key-end-1'),
          ('threebody', None), ('leave', None), ('reenter', None)]
    # Entry 2: the setup again (version 4 installed by the start's own setup again); a take-out as the baseline; one
    # trial and a picture. No install word is sent to the key step in this session.
    p += [(F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (PAINT + 'state', 'paint-entry-2'),
          (K + ':key-state', 'key-entry-2')] + _trial('e2base') + _later('e2later') + _settled('e1')
    p += [(P + 'put-away:2', 'put-away-end-2'), (S + 'state', 'shots-2'), (P + 'dispose', 'dispose-2'), ('threebody', None), ('leave', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
TRIALS = [r[len('start-'):] for _, r in PLAN if r and r.startswith('start-')]
# Each trial's part (its letter) and its baseline (the first take-out of the same body in the same entry).
PART = {'base1': 'A', 'base1later': 'A', 'a1': 'A', 'a2': 'A', 'a3': 'D', 'a4': 'D', 'a5': 'A', 'a6': 'A', 'c2base': 'B', 'c2later': 'B', 'b1': 'B',
        'b2': 'B', 'e2base': 'E', 'e2later': 'E', 'e1': 'E'}
BASE_OF = {'a1': 'base1', 'a2': 'base1', 'a3': 'base1', 'a4': 'base1', 'a5': 'base1', 'a6': 'base1', 'b1': 'c2base', 'b2': 'c2base',
           'e1': 'e2base'}
# (F5) each body and entry has two baselines: its first take-out and a later one; a trial's c3 holds against either.
GROUPS = {'base1': ['base1', 'base1later'], 'c2base': ['c2base', 'c2later'], 'e2base': ['e2base', 'e2later']}
LATER = {'base1': 'base1later', 'c2base': 'c2later', 'e2base': 'e2later'}
BASELINES = ['base1', 'base1later', 'c2base', 'c2later', 'e2base', 'e2later']
DEFAULT_TRIALS = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'b1', 'b2', 'e1']
PRESS_TRIALS = [t for t in TRIALS if t not in BASELINES]
MODE_OF = dict((t, DEFAULT_MODE) for t in TRIALS)
SHOTS = []
for _s, _role in PLAN:
    if _s.startswith(S + 'shot-'):
        SHOTS.append(_s.split(':')[2][len('shot-'):])
    elif _s.startswith(S + 'series-'):
        _w = _s.split(':')[2]
        SHOTS += ['%s %d' % (_w.split('-', 3)[3], k) for k in range(int(_w.split('-')[1]))]
SINGLES = [x for x in SHOTS if ' ' not in x]
COLUMNS = ['ms', 'frame', 'body-index', 'next-index', 'hand-item', 'hand-slot', 'pending-item', 'pending-primary', 'puck-state', 'equip-prog',
           'been-equipped', 'ability-active', 'throw-active', 'throw-state', 'redeploy-state', 'arms-montage', 'arms-at', 'arms-section',
           'body-montage', 'item-montage', 'arcs-active', 'puck-held', 'key-choices', 'key-replays', 'key-done', 'test-press',
           'paint-pic', 'paint-want']
# (F3) the paint read at every look (the watcher's columns paint-pic and paint-want, 'pic' and 'want' in the terms): a row
# with the puck in hand whose pic differs from want is STALE; one with ? or ! in either (or without the columns) is
# UNREADABLE (never stale); a stale row is EXPOSED when the equip progress is EXPOSED_AT or more, or the puck is settled
# (in hand, its throw machine running in Targeting).
EXPOSED_AT = 0.10
# c3 as stage 11 (chosen by the design, not measured): the baseline's take-out montage from no later than its first
# position + START_TOL s in the take-out window (until AIM_AFTER_MS after Targeting), the equip progress from under LOW
# to over HIGH; the replay's total at most LIMIT_MS (the step's own limits, 1,000 + 2,000 ms).
START_TOL, LOW, HIGH = 0.05, 0.2, 0.9
AIM_AFTER_MS = 100
LIMIT_MS = 1000 + 2000
REPLY_BOUND = {'three-body-puck-key-4': 6900, 'three-body-pullout': 7000, 'three-body-puck-paint': 7000}
MADE_FOR = ('this command was made for a live launcher that names version 3 of the key step with its check text, the paint step and '
            'the small step, and not version 4 (session patch: the runner and the key step line)')

FAILS = set()
MARKED = [0]
UNMEASURED = [0]
OLDPIC = []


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
ROLE_OF = dict((n, r) for r, n in NUMBERS.items())


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where_, ok=True, letter=None, wanted=None):
    """ok True: met; False: marked !!; None: not measured, marked !? (never counts as met). letter: the part's letter,
    or 'listed'. A line with ok True and no letter is listed only."""
    mark = '  ' if ok else ('!?' if ok is None else '!!')
    tagged = reading
    if letter == 'listed':
        # (F5) a reading that decides nothing by itself (a baseline's own lines): listed, with whether it holds.
        mark, tagged = '  ', reading + (' [listed]' if ok else (' [listed: NOT MEASURED]' if ok is None else ' [listed: NOT MET]'))
        ok = True
    elif ok is not True:
        if not letter:
            raise ValueError('a marked line needs its letter: ' + reading)
        FAILS.add(letter)
        if ok is None:
            UNMEASURED[0] += 1
        else:
            MARKED[0] += 1
    print('%s | %s | %s | %s%s' % (mark, tagged, show(value), where_, '' if ok or wanted is None else '  (wanted: %s)' % (wanted,)))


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


def at(files, role):
    f = files.get(NUMBERS.get(role))
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def name_of(i):
    return NAMES[i] if isinstance(i, int) and not isinstance(i, bool) and 0 <= i < 3 else None


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def folder_of(root):
    return root.replace('\\', '/').rstrip('/')


def ready_files(logs, tag):
    a = read_lines(os.path.join(logs, '%s-puck-textures-before.txt' % tag))
    top, other, owner = set(), set(), set()
    for l in a:
        h = re.search(r'[\\/]ready[\\/](alpha|beta|omega)[\\/](T_DualityPuck_BCL(?:_02)?)\.png$', l)
        if h:
            (top if h.group(2) == BCL else other).add(h.group(1))
        h = re.search(r'^\s*\d+\s+\S+\s+[\\/](alpha|beta|omega)[\\/]T_DualityPuck_BCL_02\.png$', l)
        if h:
            owner.add(h.group(1))
    return top, other, owner, a


# ---------------------------------------------------------------- 1. the stage list and the replies
STAGE_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] stage: (\S+)$')


def numbering(logs, tag, files):
    head("1. The session's stage list and the replies at their numbers")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    line('the whole stage list', 'as PLAN' if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'G', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    lines_ = [STAGE_LINE.match(l).group(1) for l in text if STAGE_LINE.match(l)]
    line("the transcript's stage lines, in order", 'as PLAN' if lines_ == STAGES else [len(lines_), len(STAGES)], 'hands-off-%s.txt' % tag,
         lines_ == STAGES, 'G', 'one stage line per stage of PLAN, in order')
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'G')
    missing = [n for n in sorted(EXPECTED) if n not in files]
    line('script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'G', 'none')
    errors = [[n, str(f['data'].get('error'))[:100]] for n, f in sorted(files.items()) if isinstance(f['data'], dict) and f['data'].get('error')]
    notobj = [n for n, f in sorted(files.items()) if not isinstance(f['data'], dict)]
    line('replies with an error field or not an object', errors + notobj or 'none', 'feel-%s-script-<n>-*.json' % tag, not errors and not notobj, 'G', 'none')
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in REPLY_BOUND and f['bytes'] >= REPLY_BOUND[EXPECTED[n][0]]]
    line("the key step's, the watcher's and the paint step's replies under their bounds (6,900; 7,000; 7,000 bytes)", big or 'yes',
         'feel-%s-script-<n>-*.json' % tag, not big, 'G', 'every one')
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


def setup(logs, tag, launcher, root):
    head('2. The setup: 44 steps at both entries; step 39 the candidate key step version 4 in mode cancel-early-ask with its check text; '
         'the small step and the paint step as stage 10')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS, STEPS], 'S', '[%d, %d]' % (STEPS, STEPS))
    line('launcher: the paint sentence at each entry', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == 2 and all(SENTENCE in l for l in loaded), 'S', '[true, true]')
    missing_pics = [l[:160] for l in launcher if l.startswith('Three bodies: no puck picture for')]
    line('launcher: bodies without a puck picture', missing_pics or 'none', lname, not missing_pics, 'G', 'none')
    folder = folder_of(root)
    runner_copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    groups = entry_copies(logs, tag)
    line('the setup watch: range entries found in its copies (copies per entry)', [len(g[0]) for g in groups] or 'none',
         'range-setup-result-%s-entry-<n>.txt' % tag, len(groups) == 2, 'S', 'two entries')
    if groups:
        last = groups[-1][1].decode('utf-8', 'replace').splitlines()
        line("the runner's copy is the last entry's final copy", runner_copy == last if runner_copy else "the runner's copy MISSING",
             'range-setup-result-%s.txt' % tag, bool(runner_copy) and runner_copy == last, 'S', 'the same lines')
    entries = [('entry %d' % (i + 1), g[1].decode('utf-8', 'replace').splitlines(), ', '.join(g[0])) for i, g in enumerate(groups[:2])]
    if len(entries) < 2:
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
        v1 = sorted(set(int(r.group(1)) for r in rows if r.group(3) in (KEY_V1, KEY_V3)))
        line('%s: rows of version 1 or version 3 (%s, %s)' % (label, KEY_V1, KEY_V3), v1 or 'none', name, not v1, 'S', 'none: neither is in the list')
        r = final.get(39)
        reply = r.group(5) if r else ''
        try:
            key = json.loads(reply)
        except ValueError:
            key = None
        line('%s: step 39 reply holds the check text %s' % (label, CHECK), CHECK in reply if reply else 'MISSING', name, CHECK in reply, 'S', 'the text, as the setup looks for it')
        line('%s: step 39 reply does not hold version 3\'s check text' % label, CHECK_V3 not in reply, name, CHECK_V3 not in reply, 'S', 'not held')
        if isinstance(key, dict):
            v = [key.get('step'), key.get('version'), key.get('installed'), key.get('mode'), key.get('word'), key.get('check'),
                 len(key.get('attached') or []) if isinstance(key.get('attached'), list) else None, 'error' in key]
        else:
            v = 'not readable' if reply else 'MISSING'
        want = ['three-body-puck-key', KEY_VERSION, True, DEFAULT_MODE, None, 'three-body-puck-key:4:cancel-early-ask:installed', 6, False]
        line('%s: step 39, the key step as the setup installed it (step, version, installed, mode, word, check, machines attached, an error)' % label,
             v, name, v == want, 'S', want)
        r = final.get(41)
        reply = r.group(5) if r else ''
        try:
            small = json.loads(reply)
        except ValueError:
            small = None
        ok = isinstance(small, dict) and sorted(small) == ['installed', 'length', 'step'] and small.get('step') == 'three-body-paint-root' and small.get('installed') is True
        line('%s: step 41 reply (step, installed; its keys)' % label, [small.get('step'), small.get('installed'), sorted(small)] if isinstance(small, dict) else (reply[:80] or 'MISSING'),
             name, ok, 'S', '["three-body-paint-root", true, ["installed", "length", "step"]]')
        n = small.get('length') if isinstance(small, dict) else None
        line("%s: step 41: the folder's length against the project folder's" % label, [n, len(folder)], name, num(n) and n == len(folder), 'S', 'equal')
        r = final.get(42)
        reply = r.group(5) if r else ''
        line("%s: step 42 reply starts as the paint step's install reply" % label, reply.startswith(PAINT_PREFIX) if reply else 'MISSING', name,
             reply.startswith(PAINT_PREFIX), 'S', PAINT_PREFIX)
        try:
            d = json.loads(reply)
        except ValueError:
            d = None
        if not isinstance(d, dict):
            line('%s: step 42 reply as an object' % label, 'not readable' if reply else 'MISSING', name, False, 'S')
            continue
        rep = d.get('report') or {}
        rl = rep.get('light') or {}
        v = [d.get('folder-source'), d.get('light'), rl.get('top'), rl.get('other'), rl.get('source'), rep.get('version'), (rep.get('errors') or {}).get('count')]
        line('%s: step 42 (folder source; light, top, other, its source; version; errors)' % label, v, name,
             v == ['three-body-paint-root', DEFAULT, 'emissive', '', 'three-body-paint-light', PAINT_VERSION, 0], 'S',
             ['three-body-paint-root', DEFAULT, 'emissive', '', 'three-body-paint-light', PAINT_VERSION, 0])
    path = os.path.join(root, 'runtime', 'three-body-paint-root.js')
    exists = os.path.isfile(path)
    line('runtime/three-body-paint-root.js after the run', 'there' if exists else 'MISSING', 'runtime/three-body-paint-root.js', exists, 'S', 'there')
    if not exists:
        return
    mark = os.path.join(logs, '%s-settings-before.txt' % tag)
    fresh = os.path.isfile(mark) and os.path.getmtime(path) > os.path.getmtime(mark)
    line('runtime/three-body-paint-root.js written during the run', fresh, 'runtime/three-body-paint-root.js', fresh, 'S', 'written after the list of the start')
    with open(path, 'r', encoding='utf-8', errors='replace') as handle:
        text = handle.read()
    codes = re.findall(r'global\.threeBodyPaintRoot=String\.fromCharCode\(([0-9,]+)\);', text)
    decoded = None
    if len(codes) == 1:
        try:
            decoded = ''.join(chr(int(c)) for c in codes[0].split(','))
        except ValueError:
            decoded = None
    same = decoded is not None and os.path.normcase(decoded) == os.path.normcase(folder)
    line('its folder, decoded, against the project folder (equal; the two lengths)', [same, len(decoded) if decoded is not None else None, len(folder)],
         'runtime/three-body-paint-root.js', same, 'S', 'equal')
    lights = re.findall(r"global\.threeBodyPaintLight='([a-z-]+)';", text)
    line('its light mode', lights or 'MISSING', 'runtime/three-body-paint-root.js', lights == [DEFAULT], 'S', [DEFAULT])


def key_state_line(files, role, letter, reading):
    """The key step state read by the word key-state (no install): version 4 as installed in this world, mode and
    default cancel-early-ask, six machines; replays [listed in the value]."""
    d = at(files, role) or {}
    r = d.get('report') or {}
    po = r.get('pullout') or {}
    v = [d.get('word'), d.get('installed-version'), r.get('version'), r.get('installed'), r.get('active'), r.get('world-current'), po.get('mode'), po.get('default'),
         len(r.get('attached') or []) if isinstance(r.get('attached'), list) else None]
    want = ['key-state', KEY_VERSION, KEY_VERSION, True, True, True, DEFAULT_MODE, DEFAULT_MODE, 6]
    line(reading + ' (word, installed version, report version, installed, active, world-current, mode, default, machines)', v, where(role), v == want, letter, want)
    return r


def states(files):
    head('3. At each entry before any press: the key-walk and colour-read states, the paint step, and the key step as the setup left it (no word sent)')
    for e, letter in ((1, 'S'), (2, 'E')):
        k, c = at(files, 'key-state-%d' % e), at(files, 'colours-state-%d' % e)
        step = k.get('step') if k else None
        v = [step.get(x) for x in ('installed', 'active', 'world-current')] if isinstance(step, dict) else 'MISSING'
        line('entry %d: puck key installed, active, world-current (key-walk)' % e, v, where('key-state-%d' % e, 'step'), v == [True, True, True], letter, '[true, true, true]')
        st = c.get('state') if c else None
        v = [st.get('installed'), st.get('active'), st.get('version')] if isinstance(st, dict) else 'MISSING'
        line('entry %d: colour step installed, active, version' % e, v, where('colours-state-%d' % e, 'state'), v == [True, True, 2], letter, '[true, true, 2]')
        d = at(files, 'paint-entry-%d' % e)
        v = [d.get('installed'), d.get('active'), d.get('version'), d.get('folder-source'), d.get('ended-why')] if d else 'MISSING'
        line('entry %d: the paint step as the setup left it (installed, active, version, folder source, ended why)' % e, v, where('paint-entry-%d' % e),
             v == [True, True, PAINT_VERSION, 'three-body-paint-root', None], letter, [True, True, PAINT_VERSION, 'three-body-paint-root', None])
        r = key_state_line(files, 'key-entry-%d' % e, letter, 'entry %d: the key step as the setup installed it' % e)
        po = r.get('pullout') or {}
        line('entry %d: the key step before the first press (presses, choices, replays) [listed]' % e, [r.get('presses'), r.get('choices'), po.get('replays')], where('key-entry-%d' % e))


# ---------------------------------------------------------------- 4. the watcher's recordings
class Rec(object):
    """One recording: every page asked, the rows in order, the names, the recording's state, its presses."""

    def __init__(self, files, lab):
        self.lab = lab
        self.start = at(files, 'start-' + lab)
        self.pages = [at(files, 'rows-%s-%d' % (lab, k)) for k in range(1, PAGES + 1)]
        self.rows, self.names, self.state, self.total, self.page_count, self.cols = [], [], {}, None, None, None
        self.problems = []
        for k, pg in enumerate(self.pages):
            if not isinstance(pg, dict) or not isinstance(pg.get('rows'), list):
                self.problems.append('page %d missing or without rows' % (k + 1))
                continue
            if pg.get('page') != k + 1 or pg.get('recording-label') != lab:
                self.problems.append('page %d is not page %d of %s' % (k + 1, k + 1, lab))
            self.rows += pg['rows']
            if isinstance(pg.get('names'), list) and len(pg['names']) >= len(self.names):
                self.names = pg['names']
            self.state = pg.get('recording-state') or self.state
            self.total = pg.get('rows-total')
            self.page_count = pg.get('pages')
            self.cols = pg.get('columns')
        if self.cols is not None and self.cols != COLUMNS:
            self.problems.append('columns not as the watcher names them')
        if self.total is not None and self.total != len(self.rows):
            self.problems.append('%d rows read of %s' % (len(self.rows), self.total))
        if num(self.page_count) and self.page_count > PAGES:
            self.problems.append('%d pages, %d asked' % (self.page_count, PAGES))
        self.ok = not self.problems and bool(self.rows) and self.total is not None

    def c(self, row, name):
        i = COLUMNS.index(name)
        return row[i] if isinstance(row, list) and i < len(row) else None

    def n(self, v):
        """A name column's text: an index into the names table, -1 nothing, -2 past the table, null a failed read."""
        if v is None:
            return None
        if v == -1:
            return '-'
        if v == -2:
            return '(past the names table)'
        return self.names[v] if num(v) and 0 <= v < len(self.names) else '?%s' % v

    def presses(self):
        """The presses of the recording state, in order: [{at, state, down, up, refused}]. The watcher (version 3) gives
        them in 'presses'; a reply without that list (one press, as version 2) gives the single-press fields."""
        st = self.state
        ps = st.get('presses')
        if isinstance(ps, list) and ps:
            return [{'at': p.get('at'), 'state': p.get('state'), 'down': p.get('down-ms'), 'up': p.get('up-ms'), 'refused': p.get('refused')}
                    if isinstance(p, dict) else {} for p in ps]
        return [{'at': st.get('press-at'), 'state': st.get('press-state'), 'down': st.get('press-down-ms'), 'up': st.get('press-up-ms'),
                 'refused': st.get('press-refused')}]

    def press_ms(self, k=0):
        ps = self.presses()
        v = ps[k].get('down') if k < len(ps) else None
        return v if num(v) else None

    def between(self, t0, t1=None):
        return [r for r in self.rows if num(self.c(r, 'ms')) and self.c(r, 'ms') >= t0 and (t1 is None or self.c(r, 'ms') < t1)]

    def before(self, t):
        b = [r for r in self.rows if num(self.c(r, 'ms')) and self.c(r, 'ms') < t]
        return b[-1] if b else (self.rows[0] if self.rows else None)


def aiming(rec, r):
    """The puck (slot 32) in hand and its throw machine running in Targeting."""
    return rec.c(r, 'hand-slot') == 32 and rec.n(rec.c(r, 'throw-state')) == 'Targeting' and rec.c(r, 'throw-active') == 1


def starts(rec, prev, r):
    """A montage starts at row r (after row prev): its name differs from prev's, or its position goes back."""
    name, pos = rec.n(rec.c(r, 'arms-montage')), rec.c(r, 'arms-at')
    if prev is None or name in (None, '-'):
        return False
    pname, ppos = rec.n(rec.c(prev, 'arms-montage')), rec.c(prev, 'arms-at')
    return pname != name or (num(ppos) and num(pos) and ppos > pos)


def window(rec, t0, t1=None):
    """(stage 11, W3) The take-out window after a press at t0 (the rows up to t1, the next accepted press, when given):
    from the puck's return into the hand (the first row with the puck, slot 32, in hand after the hand held something else
    since the press; when the puck never left the hand: the first row after the press where a montage starts) until
    AIM_AFTER_MS after the throw machine is back in Targeting with the puck in hand. [rows, the row before the first], or
    None when there is no return."""
    if t0 is None:
        return None
    after = rec.between(t0, t1)
    prev = rec.before(t0)
    left = prev is not None and rec.c(prev, 'hand-slot') != 32
    first = None
    for i, r in enumerate(after):
        if rec.c(r, 'hand-slot') != 32:
            left = True
        elif left:
            first = i
            break
    if first is None and not left:
        p_ = prev
        for i, r in enumerate(after):
            if starts(rec, p_, r):
                first = i
                break
            p_ = r
    if first is None:
        return None
    rows = after[first:]
    aim = next((rec.c(r, 'ms') for r in rows if aiming(rec, r)), None)
    if aim is not None:
        rows = [r for r in rows if num(rec.c(r, 'ms')) and rec.c(r, 'ms') <= aim + AIM_AFTER_MS]
    before = after[first - 1] if first > 0 else prev
    return rows, before


def restart(rec, montage, limit, t0, t1=None):
    """c3 (a): in the take-out window, a row whose arms play `montage` at a position no larger than `limit`. [ms after the
    press, position] of the first such row, else None."""
    w = window(rec, t0, t1)
    if w is None or montage in (None, '-'):
        return None
    for r in w[0]:
        pos = rec.c(r, 'arms-at')
        if rec.n(rec.c(r, 'arms-montage')) == montage and num(pos) and pos <= limit:
            return [rec.c(r, 'ms') - t0, pos]
    return None


def rise(rec, t0, t1=None):
    """c3 (b): [ms after the press of the first progress under LOW with the puck (slot 32) in hand, ms of the first later
    one over HIGH] or None."""
    if t0 is None:
        return None
    low = None
    for r in rec.between(t0, t1):
        v = rec.c(r, 'equip-prog')
        if not num(v):
            continue
        if low is None and v < LOW and rec.c(r, 'hand-slot') == 32:
            low = rec.c(r, 'ms') - t0
        elif low is not None and v > HIGH:
            return [low, rec.c(r, 'ms') - t0]
    return None


def base_take_out(rec):
    """The baseline take-out, by the rule of c3 from its own take-out window (stage 11, with the checker's rule): the
    arms montage at the first row of the window where a montage starts (else at the window's first row, when its
    montage started after the press; else none), its position there, and the item in hand at the window's first row."""
    t0 = rec.press_ms()
    w = window(rec, t0)
    if w is None or not w[0]:
        return None, None, None
    rows, prev = w
    pick = None
    for r in rows:
        if starts(rec, prev, r):
            pick = r
            break
        prev = r
    if pick is None:
        pick = rows[0]
        name0 = rec.n(rec.c(pick, 'arms-montage'))
        last, p_ = None, rec.before(t0)
        for r in rec.between(t0):
            if r is pick:
                break
            if starts(rec, p_, r):
                last = rec.n(rec.c(r, 'arms-montage'))
            p_ = r
        if last is None or last != name0:
            return None, rec.c(pick, 'arms-at'), rec.n(rec.c(rows[0], 'hand-item'))
    return rec.n(rec.c(pick, 'arms-montage')), rec.c(pick, 'arms-at'), rec.n(rec.c(rows[0], 'hand-item'))


def recording_lines(rec, letter):
    """The recording whole (terms: every trial and baseline). Returns True when every line holds."""
    held = []
    st = rec.state
    want_at = presses_of(rec.lab)
    s0 = rec.start or {}
    sp = s0.get('presses')
    asked_at = [p.get('at') for p in sp if isinstance(p, dict)] if isinstance(sp, list) and sp else [s0.get('press-at')]
    held.append(s0.get('started') is True and s0.get('recording-label') == rec.lab and s0.get('asked-ms') == MS and asked_at == want_at)
    line('%s: the watcher started (started, label, asked ms, the presses asked at)' % rec.lab, [s0.get('started'), s0.get('recording-label'), s0.get('asked-ms'), asked_at],
         where('start-' + rec.lab), s0.get('started') is True and s0.get('recording-label') == rec.lab and s0.get('asked-ms') == MS and asked_at == want_at, letter,
         [True, rec.lab, MS, want_at])
    held.append(rec.ok)
    line('%s: every row read (rows read, rows total, pages, problems)' % rec.lab, [len(rec.rows), rec.total, rec.page_count, rec.problems or 'none'],
         where('rows-%s-1' % rec.lab), rec.ok, letter, 'all rows on the pages asked')
    held.append(st.get('why') == 'finished' and not st.get('loop-errors') and not st.get('rows-dropped'))
    line('%s: the recording ended by itself (why, ms run, looks, loop errors, rows dropped)' % rec.lab,
         [st.get('why'), st.get('ms-run'), st.get('look-count'), st.get('loop-errors'), st.get('rows-dropped')], where('rows-%s-1' % rec.lab, 'recording-state'),
         st.get('why') == 'finished' and not st.get('loop-errors') and not st.get('rows-dropped'), letter, '["finished", ..., 0 loop errors, 0 dropped]')
    ps = rec.presses()
    v = [[p.get('state'), p.get('down'), p.get('up'), p.get('refused')] for p in ps]
    ok = len(ps) == len(want_at) and all(p.get('state') == 'up' and num(p.get('down')) and num(p.get('up')) and not p.get('refused') for p in ps)
    ok = ok and all(ps[k].get('down') >= want_at[k] for k in range(len(ps)))
    ok = ok and all(ps[k + 1].get('down') > ps[k].get('up') for k in range(len(ps) - 1))
    held.append(ok)
    line('%s: its presses (state, down ms, up ms, refused; each down after the one before is up)' % rec.lab, v, where('rows-%s-1' % rec.lab, 'recording-state'),
         ok, letter, '%d presses pressed and released, in order, none refused' % len(want_at))
    errs = st.get('errors-by-column')
    named = dict((COLUMNS[i], v) for i, v in enumerate(errs or []) if v) if isinstance(errs, list) else 'MISSING'
    needed = ['body-index', 'next-index', 'hand-item', 'hand-slot', 'pending-item', 'equip-prog', 'throw-state', 'arms-montage', 'arms-at']
    held.append(isinstance(named, dict) and not [c for c in needed if named.get(c)])
    line('%s: failed reads per column (the columns the criteria read must have none)' % rec.lab, named or 'none', where('rows-%s-1' % rec.lab, 'errors-by-column'),
         isinstance(named, dict) and not [c for c in needed if named.get(c)], letter, 'none in ' + ', '.join(needed))
    return all(held)


def timeline(rec):
    """For a person: the rows as a table (names resolved), ms counted from the first press."""
    t = rec.press_ms() or 0
    print('   timeline of %s (%d rows; ms from the first press at %s; presses %s; names resolved; - nothing, null a failed read)'
          % (rec.lab, len(rec.rows), rec.press_ms(), show([p.get('down') for p in rec.presses()])))
    short = ['ms', 'frame', 'body', 'next', 'hand', 'slot', 'pending', 'pend-prim', 'puck-st', 'prog', 'been', 'abil', 'thr-act', 'thr-state',
             'redeploy', 'arms', 'at', 'section', 'body-mont', 'item-mont', 'arcs', 'held', 'ch', 'rp', 'dn', 'press']
    print('   | ' + ' | '.join(short))
    named = set(['hand-item', 'pending-item', 'pending-primary', 'throw-state', 'redeploy-state', 'arms-montage', 'arms-section', 'body-montage', 'item-montage'])
    for r in rec.rows:
        cells = []
        for i, col in enumerate(COLUMNS):
            v = r[i] if i < len(r) else None
            if col == 'ms' and num(v):
                v = v - t
            elif col in named:
                v = rec.n(v)
            cells.append('null' if v is None else str(v))
        print('   | ' + ' | '.join(cells))


def other_in_hand(rec, t0, t1, puck):
    """[ms with another item than the puck in hand, the items, first ms, last ms] from t0 to t1 (or the last row), ms
    counted from t0. Rows are kept at changes, so a row holds until the next one."""
    rows = rec.rows
    total, items, first, last = 0, [], None, None
    end = t1 if t1 is not None else (rec.c(rows[-1], 'ms') if rows else t0)
    for k, r in enumerate(rows):
        a = rec.c(r, 'ms')
        b = rec.c(rows[k + 1], 'ms') if k + 1 < len(rows) else end
        if not num(a) or not num(b):
            continue
        a2, b2 = max(a, t0), min(b, end)
        item = rec.n(rec.c(r, 'hand-item'))
        if b2 <= a2 or item in ('-', None) or (item == puck and rec.c(r, 'hand-slot') == 32):
            continue
        total += b2 - a2
        if item not in items:
            items.append(item)
        first = a2 - t0 if first is None else first
        last = b2 - t0
    return [total, items, first, last]


def differs(rec, base):
    """For a person: what differs from the baseline take-out (the montages after the press in order, the times)."""
    def seq(r_):
        out = []
        for r in r_.between(r_.press_ms() or 0):
            name = r_.n(r_.c(r, 'arms-montage'))
            if not out or out[-1] != name:
                out.append(name)
        return out

    def first(r_, test):
        t = r_.press_ms()
        for r in r_.between(t or 0):
            if test(r_, r):
                return r_.c(r, 'ms') - (t or 0)
        return None
    out = {}
    for name, r_ in (('trial', rec), ('baseline', base)):
        if not r_ or not r_.rows:
            out[name] = 'no rows'
            continue
        out[name] = {'arms montages after the press': seq(r_),
                     'hand leaves the puck (ms)': first(r_, lambda q, r: q.c(r, 'hand-slot') != 32),
                     'Targeting (ms)': first(r_, lambda q, r: q.n(q.c(r, 'throw-state')) == 'Targeting'),
                     'progress under %.1f, over %.1f (ms)' % (LOW, HIGH): rise(r_, r_.press_ms()),
                     'arcs active at the end': r_.c(r_.rows[-1], 'arcs-active')}
    print('   | %s against the baseline %s | %s' % (rec.lab, base.lab if base else None, show(out, 2000)))


# ---------------------------------------------------------------- 5. the baselines
def baseline(recs, lab):
    """(F5) One baseline's own lines, listed (they decide nothing by themselves): its recording whole, its take-out montage,
    its equip progress, the rule of c3 finding it. Returns {lab, montage, pos, item, rise, usable}."""
    b = recs[lab]
    whole = recording_lines(b, 'listed')
    montage, pos, item = base_take_out(b)
    ok1 = montage not in (None, '-') and num(pos) and item not in (None, '-')
    line('%s: the take-out montage of the arms, its first position, the item in hand' % lab, [montage, pos, item], where('rows-%s-1' % lab), ok1, 'listed')
    r = rise(b, b.press_ms())
    line('%s: the equip progress after the press (ms under %.1f, ms over %.1f)' % (lab, LOW, HIGH), r, where('rows-%s-1' % lab), r is not None, 'listed')
    rs = restart(b, montage, (pos if num(pos) else -1) + START_TOL, b.press_ms()) if ok1 else None
    line('%s: the take-out montage in its own take-out window, by the rule of c3 (ms, position)' % lab, rs, where('rows-%s-1' % lab), rs is not None, 'listed')
    paint_block(b)
    usable = bool(whole and ok1 and r is not None and rs is not None)
    line('%s: usable as a baseline (all of the above)' % lab, usable, where('rows-%s-1' % lab), usable, 'listed')
    return {'lab': lab, 'montage': montage, 'pos': pos, 'item': item, 'rise': r, 'usable': usable}


def baselines(recs, key):
    """(F5) The two baselines of one body and entry (its first take-out and a later one): each listed, whether they
    differ (montage, start position, timing) printed, and one judged line: at least one is usable (the part's letter
    only when none is). Returns the usable ones, the first take-out first."""
    out = [baseline(recs, lab) for lab in GROUPS[key]]
    a, b = out
    diff = dict((k, [a[k], b[k]]) for k in ('montage', 'pos', 'item', 'rise') if a[k] != b[k])
    line('%s and %s: what differs between the two baselines (montage, start position, item, equip progress ms) [listed]' % (a['lab'], b['lab']),
         diff or 'nothing', where('rows-%s-1' % a['lab']) + ' and ' + where('rows-%s-1' % b['lab']))
    usable = [x for x in out if x['usable']]
    line('%s: at least one usable baseline of this body and entry (the first take-out, the later one)' % key, [x['lab'] for x in usable] or 'none',
         where('rows-%s-1' % a['lab']) + ' and ' + where('rows-%s-1' % b['lab']), bool(usable), PART[key], 'one or both')
    return usable


# ---------------------------------------------------------------- 6. the trials
def report_of(files, role):
    d = at(files, role)
    if not isinstance(d, dict):
        return None
    r = d.get('report')
    return r if isinstance(r, dict) else None


def counts(r):
    if not isinstance(r, dict):
        return None
    p = r.get('pullout') or {}
    ig = r.get('ignored') if isinstance(r.get('ignored'), dict) else {}
    out = {'presses': r.get('presses'), 'choices': r.get('choices'), 'errors': r.get('errors'), 'replays': p.get('replays'), 'done': p.get('done'),
           'away': (p.get('stalled') or {}).get('away'), 'draw': (p.get('stalled') or {}).get('draw'), 'interrupted': p.get('interrupted'),
           'perrors': p.get('errors'), 'ign-replay': ig.get('replay'), 'held-through': p.get('held-through')}
    others = [v for k, v in ig.items() if k != 'replay']
    out['ign-other'] = sum(others) if all(num(v) for v in others) else None
    return out


def from_end(rec, last, ms):
    """(stage 11, W2) The rows from the last replay's end to the last row: the end placed by the engine frame of the
    step's last look ('end-frame') or, without it, by the wall clock; the row in effect at the end and every later row
    must show the puck (slot 32) in hand and the throw machine running in Targeting. None when the recording does not
    cover the end (not measured). [value, ok]."""
    if not rec.rows:
        return 'no rows', False
    f, total = last.get('end-frame'), ms.get('total')
    pw, bw = last.get('press-wall-ms'), rec.state.get('began-wall-ms')
    if num(f) and all(num(rec.c(r, 'frame')) for r in rec.rows):
        by, key, at_ = 'engine frame', 'frame', f
    elif num(pw) and num(total) and num(bw):
        by, key, at_ = 'wall clock', 'ms', pw + total - bw
    else:
        return ['no end to place: end-frame, press-wall-ms, total, began-wall-ms', [f, pw, total, bw]], False
    lastpos = rec.c(rec.rows[-1], key)
    if at_ > lastpos:
        return ['NOT MEASURED: the recording ended before the replay did', by, at_, lastpos], None
    k = max([i for i, r in enumerate(rec.rows) if rec.c(r, key) <= at_] or [0])
    rows = rec.rows[k:]
    bad = next((r for r in rows if not aiming(rec, r)), None)
    first_bad = None if bad is None else [rec.c(bad, 'ms') - (rec.press_ms() or 0), rec.c(bad, 'hand-slot'), rec.n(rec.c(bad, 'throw-state')), rec.c(bad, 'throw-active')]
    return [by, at_, lastpos, len(rows), bad is None, first_bad], bad is None


# (F4) a4's two presses 110 ms apart: the three outcomes whose counts hold (since before the trial). Each: the presses the
# key step counted, the replays, done, choices, ignored as 'replay'; with the accepted presses (their place) it implies.
A4_OUTCOMES = [
    ('A', 'the second press fell inside the running replay and was ignored as replay: one replay, one choice', [0], {'presses': 2, 'replays': 1, 'done': 1, 'choices': 1, 'ign-replay': 1}),
    ('B', 'the second press fell after the replay\'s end and started a replay of its own: two replays, two choices, both done', [0, 1],
     {'presses': 2, 'replays': 2, 'done': 2, 'choices': 2, 'ign-replay': 0}),
    ('C', 'the second press was not seen as a separate press: one replay, one choice, the ignored counts unchanged', [0],
     {'presses': 1, 'replays': 1, 'done': 1, 'choices': 1, 'ign-replay': 0})]


def paint_frames(rec):
    """(F3) The paint read at every look, from the rows (a row holds until the next; the last row lasts 0 ms). Returns
    {runs: [[item, pic, want, from ms, to ms]], stretches: [[from ms, ms to the first row where pic equals want or None]],
    stale, exposed, unreadable: [rows, ms], top: the highest equip progress among the stale rows, exposed-at: [ms...]}."""
    rows = rec.rows
    out = {'runs': [], 'stretches': [], 'stale': [0, 0], 'exposed': [0, 0], 'unreadable': [0, 0], 'top': None, 'exposed-at': [], 'columns': True,
           'puck-rows': 0}
    if not rows or any(not isinstance(r, list) or len(r) < len(COLUMNS) for r in rows):
        out['columns'] = False
    cur = None
    for k, r in enumerate(rows):
        a = rec.c(r, 'ms')
        b = rec.c(rows[k + 1], 'ms') if k + 1 < len(rows) else a
        d = b - a if num(a) and num(b) and b >= a else 0
        item, pic, want = rec.n(rec.c(r, 'hand-item')), rec.c(r, 'paint-pic'), rec.c(r, 'paint-want')
        key = [item, pic, want]
        if out['runs'] and out['runs'][-1][:3] == key:
            out['runs'][-1][4] = b
        else:
            out['runs'].append(key + [a, b])
        puck = rec.c(r, 'hand-slot') == 32
        readable = isinstance(pic, str) and isinstance(want, str) and len(pic) == 2 and len(want) == 2 and not set('?!') & set(pic + want)
        if puck:
            out['puck-rows'] += 1
            if cur is None:
                cur = [a, None]
                out['stretches'].append(cur)
            if readable and pic == want and cur[1] is None:
                cur[1] = a - cur[0] if num(a) and num(cur[0]) else None
            if not readable:
                out['unreadable'][0] += 1
                out['unreadable'][1] += d
            elif pic != want:
                out['stale'][0] += 1
                out['stale'][1] += d
                prog = rec.c(r, 'equip-prog')
                if num(prog) and (out['top'] is None or prog > out['top']):
                    out['top'] = prog
                if (num(prog) and prog >= EXPOSED_AT) or aiming(rec, r):
                    out['exposed'][0] += 1
                    out['exposed'][1] += d
                    out['exposed-at'].append(a)
        else:
            cur = None
    return out


PAINTS = {}


def paint_block(rec):
    """(F3) PAINT BY FRAME for one recording, printed (listed), kept for the PAINT line. Returns paint_frames' result."""
    f = paint_frames(rec)
    f['whole'] = bool(rec.ok and rec.rows)
    PAINTS[rec.lab] = f
    st = [[x[0], 'never' if x[1] is None else x[1]] for x in f['stretches']]
    print('   PAINT BY FRAME %s | runs (item in hand, pic, want, from ms, to ms): %s' % (rec.lab, show(f['runs'], 1600)))
    print('   PAINT BY FRAME %s | stretches with the puck in hand (from ms, ms to the first row where pic equals want): %s | stale rows %d (%d ms), '
          'exposed %d (%d ms; at ms %s), unreadable %d (%d ms) | highest equip progress among the stale rows: %s%s'
          % (rec.lab, show(st, 400), f['stale'][0], f['stale'][1], f['exposed'][0], f['exposed'][1], show(f['exposed-at'][:8]), f['unreadable'][0], f['unreadable'][1],
             f['top'], ('' if f['columns'] else ' | the rows do not carry the paint columns') + ('' if f['puck-rows'] else ' | no row with the puck in hand')))
    return f


def readable(v):
    return isinstance(v, str) and len(v) == 2 and not set('?!-') & set(v)


def old_letters(pic, old, new):
    """(c8 b) A row's paint carries the old body's letters: its picture letter is the old one where the old and the new
    picture letters differ, or its light letter is the old one where the old and the new light letters differ."""
    return (pic[0] == old[0] and old[0] != new[0]) or (pic[1] == old[1] and old[1] != new[1])


def take_out_begun(rec, r, bases):
    """(c8 b) The new pull-out's take-out has begun at row r: the puck (slot 32) in hand and the arms play a usable
    baseline's take-out montage at a position no larger than that baseline's first position + START_TOL (the rule of
    c3). The puck item's state is not used: it reads 3 while the puck is settled in hand as well (threebody12 x1 and the
    stand-in). Returns 'arms' or None."""
    if rec.c(r, 'hand-slot') != 32:
        return None
    name, pos = rec.n(rec.c(r, 'arms-montage')), rec.c(r, 'arms-at')
    for bs in bases:
        if bs['montage'] not in (None, '-') and name == bs['montage'] and num(pos) and num(bs['pos']) and pos <= bs['pos'] + START_TOL:
            return 'arms'
    return None


def old_picture(rec, t0, t1, bases):
    """(c8 b) For the accepted press at t0 (its rows up to t1, the next accepted press, or the end): the old paint (the row
    in effect before the press, the puck in hand), the new paint (the paint-want of the last row with the puck in hand in
    the segment: the paint the choice asks for), the first row where the new take-out has begun (take_out_begun), and every
    row from there to the segment's end with the puck in hand whose paint carries the old letters (old_letters). Rows
    before that first row are the put-away (the old puck going down): listed, never a fault. Returns a dict with ok True
    (no old row), False (an old row) or None (not measured: no readable old or new paint, the two the same, no take-out
    found, or a row in the take-out with the puck in hand whose paint cannot be read)."""
    out = {'old': None, 'new': None, 'begin': None, 'how': None, 'old-rows': [], 'unreadable': 0, 'looks': None, 'ms': None,
           'away-old': 0, 'away-new': 0, 'ok': None, 'why': None}
    if t0 is None or not rec.rows:
        out['why'] = 'no press or no rows'
        return out
    prev = rec.before(t0)
    seg = rec.between(t0, t1)
    if prev is None or rec.c(prev, 'hand-slot') != 32 or not readable(rec.c(prev, 'paint-pic')):
        out['why'] = 'the paint before the press not readable with the puck in hand'
        return out
    old = rec.c(prev, 'paint-pic')
    puck_rows = [r for r in seg if rec.c(r, 'hand-slot') == 32]
    new = rec.c(puck_rows[-1], 'paint-want') if puck_rows else None
    out['old'], out['new'] = old, new
    if not readable(new) or new == old:
        out['why'] = 'the new paint not readable or the same as the old'
        return out
    k = next((i for i, r in enumerate(seg) if take_out_begun(rec, r, bases)), None)
    if k is None:
        out['why'] = 'no row where the new take-out began'
        return out
    b = seg[k]
    out['begin'] = [rec.c(b, 'ms') - t0, rec.c(b, 'frame'), take_out_begun(rec, b, bases), rec.c(b, 'equip-prog'), rec.n(rec.c(b, 'arms-montage')), rec.c(b, 'arms-at')]
    for r in seg[:k]:
        pic = rec.c(r, 'paint-pic')
        if rec.c(r, 'hand-slot') == 32 and readable(pic):
            if old_letters(pic, old, new):
                out['away-old'] += 1
            else:
                out['away-new'] += 1
    first_new = None
    for r in seg[k:]:
        if rec.c(r, 'hand-slot') != 32:
            continue
        pic = rec.c(r, 'paint-pic')
        if not readable(pic):
            out['unreadable'] += 1
        elif old_letters(pic, old, new):
            out['old-rows'].append(rec.c(r, 'ms') - t0)
        elif first_new is None:
            first_new = r
    if out['old-rows']:
        stop = first_new if first_new is not None else seg[-1]
        out['looks'] = rec.c(stop, 'frame') - rec.c(b, 'frame') if num(rec.c(stop, 'frame')) and num(rec.c(b, 'frame')) else None
        out['ms'] = rec.c(stop, 'ms') - rec.c(b, 'ms') if first_new is not None else '%s to the end' % (rec.c(stop, 'ms') - rec.c(b, 'ms'))
        out['ok'] = False
    else:
        out['looks'], out['ms'] = 0, 0
        out['ok'] = None if out['unreadable'] else True
        if out['unreadable']:
            out['why'] = 'rows of the take-out with the puck in hand whose paint cannot be read'
    return out


def switch_lines(rec, lab, ta, acc, bases, bitem):
    """c8 (letter W): (a) no row from the first press to the recording's end with another item than the puck in hand;
    (b) per accepted press, no row of the new take-out whose paint carries the old body's letters."""
    t0 = ta[0] if ta else None
    bad, empty = [], []
    for r in rec.between(t0) if t0 is not None else []:
        item, slot = rec.n(rec.c(r, 'hand-item')), rec.c(r, 'hand-slot')
        if item == '-':
            empty.append(rec.c(r, 'ms') - t0)
        elif item is None or slot != 32 or (bitem not in (None, '-') and item != bitem):
            bad.append([rec.c(r, 'ms') - t0, item, slot])
    ok = None if (t0 is None or not rec.ok or not rec.rows) and not bad else not bad
    line("%s: c8 (a) no row from the press to the recording's end with another item than the puck in hand (rows that have one: ms, item, slot)" % lab,
         bad[:6] or 'none', where('rows-%s-1' % lab), ok, 'W', 'none')
    line('%s: rows with nothing in hand after the press (ms) [listed]' % lab, empty[:12] or 'none', where('rows-%s-1' % lab))
    for j, k in enumerate(acc):
        a = ta[j] if j < len(ta) else None
        b = ta[j + 1] if j + 1 < len(ta) else None
        tag = '' if len(acc) == 1 else ' (press %d)' % (k + 1)
        o = old_picture(rec, a, b, bases)
        ok = o['ok'] if rec.ok else (False if o['ok'] is False else None)
        v = [o['old'], o['new'], o['begin'], o['old-rows'][:8], [o['looks'], o['ms']], o['unreadable']] + ([o['why']] if o['why'] else [])
        line("%s: c8 (b)%s no row of the new take-out with the old body's paint (old, new; the take-out began: ms after the press, frame, how, "
             "equip progress, arms montage, position; old rows: ms; the old paint stood after it began: looks, ms; unreadable rows)" % (lab, tag),
             v, where('rows-%s-1' % lab, 'paint-pic, paint-want, arms-montage, arms-at, puck-state'), ok, 'W', 'no old row; old and new readable and different; the take-out found')
        line("%s: c8%s the put-away before the take-out (rows with the puck in hand: with the old paint, with the new) [listed]" % (lab, tag),
             [o['away-old'], o['away-new']], where('rows-%s-1' % lab))
        OLDPIC.append([lab + tag, o['looks'], o['ms'], 'not measured: ' + o['why'] if o['ok'] is None and o['why'] else ('old rows' if o['ok'] is False else 'none'),
                       o['away-new']])


def a4_outcome(delta):
    for name, what, acc, want in A4_OUTCOMES:
        if all(delta.get(k) == v for k, v in want.items()):
            return name, what, acc, want['presses']
    return None, None, accepted_of('a4'), len(presses_of('a4'))


def judge_trial(files, recs, lab, before, bases):
    """c1, c2, c3, c5, c6 and (default mode) c7 of one trial (terms.md, "The criteria"), the lines under the trial's part
    (c7 under P). bases: the usable baselines of the same body and entry (F5). Returns the report after the trial and what
    the throw and the pictures need."""
    letter = PART[lab]
    rec = recs[lab]
    recording_lines(rec, letter)
    rep = report_of(files, 'key-' + lab)
    kd = at(files, 'key-' + lab) or {}
    paint = at(files, 'paint-' + lab)
    mode = MODE_OF[lab]
    acc = accepted_of(lab)
    asked = presses_of(lab)
    counted = len(asked)
    a, b = counts(rep), before
    delta = dict((k, a[k] - b[k]) for k in a if num(a.get(k)) and num(b.get(k))) if a and b else {}
    outcome = None
    if lab == 'a4':
        # (F4) which of the three outcomes happened; every later expectation follows the reports (the next trial's counts
        # start from this report, c2 reads the bodies from the rows and the report, the gate's from key-before-gate).
        name, what, acc, counted = a4_outcome(delta)
        outcome = name
        line('a4: the outcome of the two presses 110 ms apart (A, B or C; presses, replays, done, choices, ignored as replay, held through since before)',
             [name, what, [delta.get(k) for k in ('presses', 'replays', 'done', 'choices', 'ign-replay', 'held-through')]], where('key-a4', 'pullout'),
             name is not None, letter, 'A [2, 1, 1, 1, 1], B [2, 2, 2, 2, 0] or C [1, 1, 1, 1, 0] (held through: listed)')
    last = ((rep or {}).get('pullout') or {}).get('last') or {}
    po = (rep or {}).get('pullout') or {}
    line('%s: c1 the key step state (installed version, report installed, world-current, mode)' % lab,
         [kd.get('installed-version'), (rep or {}).get('installed'), (rep or {}).get('world-current'), po.get('mode')],
         where('key-' + lab), kd.get('installed-version') == KEY_VERSION and bool(rep) and rep.get('installed') is True and rep.get('world-current') is True
         and po.get('mode') == mode, letter, '[%d, true, true, "%s"]' % (KEY_VERSION, mode))
    bp = b.get('presses') if b else None
    want_last = (bp + acc[-1] + 1) if num(bp) else None
    ms = last.get('ms') or {}
    v = [last.get('ended'), last.get('press'), (rep or {}).get('presses'), last.get('end-throw-state'), (last.get('end-hand') or {}).get('slot'), ms.get('total'),
         last.get('binding'), last.get('bound-is-current')]
    line('%s: c1 the last replay in the report (ended, its press, presses, throw state at the end, hand slot at the end, total ms, binding, bound is current)' % lab, v,
         where('key-' + lab, 'pullout.last'),
         last.get('ended') == 'done' and want_last is not None and last.get('press') == want_last and (rep or {}).get('presses') == bp + counted
         and last.get('end-throw-state') == 'Targeting' and (last.get('end-hand') or {}).get('slot') == 32 and num(ms.get('total')) and ms.get('total') <= LIMIT_MS
         and last.get('binding') in ('same', 'rebound') and last.get('bound-is-current') is True, letter,
         '["done", press %s, presses %s, "Targeting", 32, at most %d, "same" or "rebound", true]' % (want_last, (bp + counted) if num(bp) else '?', LIMIT_MS))
    keys = ('presses', 'replays', 'done', 'away', 'draw', 'interrupted', 'perrors', 'errors', 'ign-replay', 'ign-other')
    v = [delta.get(k) for k in keys]
    want = [counted, len(acc), len(acc), 0, 0, 0, 0, 0, counted - len(acc), 0]
    line('%s: c1 counts since before the trial (presses, replays, done, stalled away, stalled draw, interrupted, replay errors, errors, ignored as replay, ignored otherwise)' % lab,
         v, where('key-' + lab, 'pullout'), v == want, letter, want)
    v, ok = from_end(rec, last, ms)
    line("%s: c1 the watcher from the last replay's end to the last row (placed by, the end there, the last row there, rows read, all with the puck in hand "
         "and Targeting, the first that is not)" % lab, v, where('key-' + lab, 'pullout.last') + ' and ' + where('rows-%s-1' % lab), ok, letter,
         'every row from the end on: slot 32, "Targeting", active 1; not measured when the recording ended before the replay did')
    t = [rec.press_ms(k) for k in range(len(asked))]
    ta = [t[k] if k < len(t) else None for k in acc]
    for k in range(1, len(ta)):
        r_ = rec.before(ta[k]) if ta[k] is not None else None
        v = [rec.c(r_, 'ms') - ta[0] if r_ and ta[0] is not None else None, rec.c(r_, 'hand-slot') if r_ else None, rec.n(rec.c(r_, 'throw-state')) if r_ else None]
        line('%s: c1 the replay of press %d ended before press %d (the row before press %d: ms from the first press, slot, throw state; aiming)' % (lab, k, k + 1, k + 1),
             v, where('rows-%s-1' % lab), bool(r_) and aiming(rec, r_), letter, 'the puck in hand, Targeting, the machine running')
    # c2: one choice per accepted press; the next body afterwards: the other teammate (one choice), the one before (two).
    first = rec.before(t[0]) if t and t[0] is not None else None
    end = rec.rows[-1] if rec.rows else None
    nb, ne = (rec.c(first, 'next-index') if first else None), (rec.c(end, 'next-index') if end else None)
    ctl = rec.c(first, 'body-index') if first else None
    nm = None
    if len(ta) > 1 and ta[1] is not None:
        mid = rec.before(ta[1])
        nm = rec.c(mid, 'next-index') if mid else None
    lc = (rep or {}).get('last-choice') or {}
    kc = [rec.c(r, 'key-choices') for r in rec.rows if num(rec.c(r, 'key-choices'))]
    v = [delta.get('choices'), (kc[-1] - kc[0]) if len(kc) > 1 else None, name_of(ctl), name_of(nb), name_of(nm), name_of(ne), lc.get('press'), name_of(lc.get('from')), name_of(lc.get('to'))]
    ok = delta.get('choices') == len(acc) and len(kc) > 1 and kc[-1] - kc[0] == len(acc) and None not in (name_of(ctl), name_of(nb), name_of(ne))
    ok = ok and lc.get('press') == want_last and lc.get('to') == ne
    if len(acc) == 1:
        ok = ok and len(set([ctl, nb, ne])) == 3 and lc.get('from') == nb
        want = '[1, 1, a body, another, -, the third, press %s, next before, next after]' % want_last
    else:
        ok = ok and name_of(nm) is not None and len(set([ctl, nb, nm])) == 3 and ne == nb and lc.get('from') == nm
        want = '[2, 2, a body, another, the third, the one before, press %s, the third, the one before]' % want_last
    line('%s: c2 the choices (since before, key-choices in the rows, in control, next before, next between the presses, next after, last choice: press, from, to)' % lab,
         v, where('key-' + lab, 'last-choice') + ' and ' + where('rows-%s-1' % lab), ok, letter, want)
    out = {'next-after': ne, 'in-control': ctl}
    # c3: the game's own pull-out after each accepted press, read in its own segment of the rows, against either usable
    # baseline of the same body and entry (F5); the line says which.
    bitem = bases[0]['item'] if bases else None
    for j, k in enumerate(acc):
        t0 = ta[j]
        t1 = ta[j + 1] if j + 1 < len(ta) else None
        tag = '' if len(acc) == 1 else ' (press %d)' % (k + 1)
        found = []
        for bs in bases:
            bm, bpos = bs['montage'], bs['pos']
            rs = restart(rec, bm, (bpos if num(bpos) else -1) + START_TOL, t0, t1) if bm not in (None, '-') else None
            found.append([bs['lab'], rs, bm, round(bpos + START_TOL, 3) if num(bpos) else None])
        match = [f[0] for f in found if f[1] is not None]
        line("%s: c3%s the arms start a baseline's take-out montage after the press (the baselines that match; per baseline: ms, position, its montage, at most this position)" % (lab, tag),
             [match or 'none', found or 'no usable baseline'], where('rows-%s-1' % lab), bool(match) and rec.ok, letter,
             'a start of either baseline\'s montage at a position no larger than its first position + %.2f s' % START_TOL)
        rr = rise(rec, t0, t1)
        if rr is None and outcome == 'B' and t1 is not None:
            # (F4, outcome B) the first replay's part ends at the second press, whose replay starts there: the rise to over
            # HIGH can fall past it, so the rows allow only its start: the puck (slot 32) back in hand under LOW.
            low = next((rec.c(r, 'ms') - t0 for r in rec.between(t0, t1) if num(rec.c(r, 'equip-prog')) and rec.c(r, 'equip-prog') < LOW and rec.c(r, 'hand-slot') == 32), None)
            line('%s: c3%s the equip progress after the press, as far as the rows allow before the next press (outcome B: ms under %.1f; the rise over %.1f in this part: none)'
                 % (lab, tag, LOW, HIGH), [low, None], where('rows-%s-1' % lab), low is not None and rec.ok, letter, 'the puck back in hand under %.1f before the next press' % LOW)
            continue
        line('%s: c3%s the equip progress after the press (ms under %.1f, ms over %.1f)' % (lab, tag, LOW, HIGH), rr, where('rows-%s-1' % lab), rr is not None and rec.ok, letter,
             'from under %.1f to over %.1f, as the baseline' % (LOW, HIGH))
    # c5: the paint on the top half after the trial, read back, the slot not given up.
    rows = [s for s in (paint or {}).get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand' and s.get('texture') == BCL]
    tt = rows[0] if len(rows) == 1 else {}
    v = [(paint or {}).get('active'), (paint or {}).get('ended-why'), tt.get('shows'), tt.get('paint'), tt.get('reads-back'), tt.get('in-slot'), tt.get('not-taken'),
         ((paint or {}).get('errors') or {}).get('count')]
    line("%s: c5 the paint step after the trial (active, ended why; top half: shows, paint, reads back, in slot, not taken; errors)" % lab, v, where('paint-' + lab, 'slots'),
         v == [True, None, name_of(ne), True, True, True, False, 0] and name_of(ne) is not None, letter, [True, None, name_of(ne), True, True, True, False, 0])
    # c6: nothing but the puck item in hand at the end.
    v = [rec.n(rec.c(end, 'hand-item')) if end else None, rec.c(end, 'hand-slot') if end else None, rec.n(rec.c(end, 'pending-item')) if end else None,
         (last.get('end-hand') or {}).get('slot'), bitem]
    line("%s: c6 at the end (hand item, slot, pending item; the report's end hand slot; the baseline's puck item)" % lab, v, where('rows-%s-1' % lab),
         bool(end) and v[0] == bitem and v[1] == 32 and v[2] in ('-', bitem) and v[3] == 32 and bitem not in (None, '-'), letter,
         '[the puck item, 32, nothing or the puck, 32, the same item]')
    # c7 (F3, default mode only): no exposed row; rows the puck is in hand that cannot be read: not measured. Letter P.
    f = paint_block(rec)
    if mode == DEFAULT_MODE:
        v = [f['exposed'][0], f['exposed-at'][:6], f['stale'][0], f['unreadable'][0], f['top']]
        # (checker g) a recording with no row with the puck in hand has measured nothing of the paint: not measured.
        ok = None if (f['unreadable'][0] or not rec.ok or not rec.rows or not f['columns'] or not f['puck-rows']) and not f['exposed'][0] else not f['exposed'][0]
        line("%s: c7 the paint at every look: no exposed row (exposed rows, at ms, stale rows, unreadable rows with the puck in hand, highest equip progress of a stale row)" % lab,
             v, where('rows-%s-1' % lab, 'paint-pic, paint-want'), ok, 'P', '[0, [], any, 0, any]')
    out['paint'] = f
    # Listed (D5): for how many ms another item than the puck was in hand during each replay, and which.
    segs = []
    for j, t0 in enumerate(ta):
        if t0 is None:
            continue
        t1 = ta[j + 1] if j + 1 < len(ta) else None
        segs.append(other_in_hand(rec, t0, t1, bitem))
    line('%s: another item than the puck in hand after each accepted press (ms, items, from ms, to ms) [listed]' % lab, segs, where('rows-%s-1' % lab))
    line('%s: the last replay (choice where, ms: away, hidden, draw, total; equip asked at ms) [listed]' % lab,
         [last.get('choice'), [ms.get('away'), ms.get('hidden'), ms.get('draw'), ms.get('total')], last.get('equip-asked-ms')], where('key-' + lab, 'pullout.last'))
    out['other'] = segs
    # c8 (W): the switch without another item in hand and without the old picture in the new take-out.
    switch_lines(rec, lab, ta, acc, bases, bitem)
    return rep, out


ZERO = {'presses': 0, 'choices': 0, 'errors': 0, 'replays': 0, 'done': 0, 'away': 0, 'draw': 0, 'interrupted': 0, 'perrors': 0, 'ign-replay': 0, 'ign-other': 0}


def first_body(files, recs, base):
    head('4. The first body (A) and the double presses (D): the baseline take-outs, then the trials of the default mode (cancel-early-ask)')
    nexts = {}
    before = counts(report_of(files, 'key-base1later')) or dict(ZERO)
    for lab in ('a1', 'a2', 'a3', 'a4', 'a5', 'a6'):
        if lab == 'a6':
            before = counts(report_of(files, 'key-before-a6')) or before
        print()
        print('-- trial %s (%s)' % (lab, 'presses at ' + ', '.join(str(x) for x in presses_of(lab))))
        rep, out = judge_trial(files, recs, lab, before, base)
        before = counts(rep) or before
        nexts[lab] = out
    return nexts


def throw(files, recs, nexts, text):
    head('5. The throw (T): the gate after a6 moves the body a6 chose')
    gate_key = report_of(files, 'key-before-gate')
    chosen = ((gate_key or {}).get('last-choice') or {}).get('to')
    kw = (at(files, 'kw-after-gate') or {}).get('now') or {}
    swapped = [l for l in text if re.search(r'\] gate result: ', l)]
    c2 = recs['c2base']
    first = c2.rows[0] if c2.rows else None
    v = [name_of(chosen), name_of((nexts.get('a6') or {}).get('next-after')), swapped[-1].split('gate result: ', 1)[1][:60] if swapped else 'MISSING',
         name_of(kw.get('in-control-index')), name_of(c2.c(first, 'body-index')) if first else None]
    line('the throw works and moves the body a6 chose (the last choice before the gate, next after a6, the gate result, in control after it: key-walk, watcher)', v,
         where('key-before-gate', 'last-choice') + ', the transcript, ' + where('kw-after-gate', 'now') + ', ' + where('rows-c2base-1'),
         v[0] is not None and v[0] == v[1] and bool(swapped) and 'arrived; body swapped: True' in swapped[-1] and v[3] == v[0] and v[4] == v[0], 'T',
         '[the chosen body, the same, "arrived; body swapped: True", the chosen body, the chosen body]')
    po = (gate_key or {}).get('pullout') or {}
    v = [(at(files, 'key-before-gate') or {}).get('installed-version'), (gate_key or {}).get('installed'), po.get('mode'), po.get('running')]
    line('before the gate: the key step (installed version, installed, mode, a replay running)', v, where('key-before-gate'),
         v == [KEY_VERSION, True, DEFAULT_MODE, False], 'T', [KEY_VERSION, True, DEFAULT_MODE, False])


def second_body(files, recs, nexts):
    head('6. The second body (B): the key step after the gate, its first take-out as its baseline, two trials')
    r = key_state_line(files, 'key-c2-state', 'B', 'second body: the key step')
    base = baselines(recs, 'c2base')
    before = counts(report_of(files, 'key-c2later')) or dict(ZERO)
    for lab in ('b1', 'b2'):
        print()
        print('-- trial %s' % lab)
        rep, out = judge_trial(files, recs, lab, before, base)
        before = counts(rep) or before
        nexts[lab] = out


def entry2(files, recs, nexts):
    head('7. The second entry (E): the setup again (section 2), the key step installed again by the start, a take-out as the baseline, one trial')
    base = baselines(recs, 'e2base')
    before = counts(report_of(files, 'key-e2later')) or dict(ZERO)
    print()
    print('-- trial e1')
    rep, out = judge_trial(files, recs, 'e1', before, base)
    nexts['e1'] = out
    return base, rep


# ---------------------------------------------------------------- 9. the pictures (counted; the singles as numbers, listed)
CHECKER = []


def checker():
    if not CHECKER:
        spec = importlib.util.spec_from_file_location('check_puck_textures', os.path.join(HERE, 'check-puck-textures.py'))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        CHECKER.append(mod)
    return CHECKER[0]


TOP_BOX = (215, 265, 500, 540)
OTHER_BOX = (380, 420, 590, 630)


def box_means(path):
    c = checker()
    try:
        with open(path, 'rb') as handle:
            info = c.read_png(handle.read())
    except (OSError, c.Bad) as problem:
        return 'not read: %s' % problem
    if info.get('pixels') is None:
        return 'not read: %s' % info.get('why')
    w, h, ch, px = info['width'], info['height'], c.CHANNELS[info['ctype']], info['pixels']
    if ch < 3 or (w, h) != (1280, 720):
        return 'not read: %d by %d, %d channels' % (w, h, ch)
    out = {}
    for name, (x0, x1, y0, y1) in (('top', TOP_BOX), ('other', OTHER_BOX)):
        acc, n = [0, 0, 0], 0
        for y in range(y0, y1):
            for x in range(x0, x1):
                k = (y * w + x) * ch
                acc[0] += px[k]
                acc[1] += px[k + 1]
                acc[2] += px[k + 2]
                n += 1
        out[name] = [round(a / float(n), 1) for a in acc]
    return out


def pictures(files, logs, tag, nexts):
    head('9. The pictures (G): asked and found; the single (settled) pictures as numbers [listed, a person judges the pictures and the film]')
    asked = []
    for role in ('shots-1', 'shots-2'):
        d = at(files, role)
        asked += [a[1] for a in (d or {}).get('asked') or [] if isinstance(a, list) and len(a) > 1]
    line('the labels asked, in order', 'as planned (%d)' % len(SHOTS) if asked == SHOTS else [len(asked), len(SHOTS)],
         where('shots-1', 'asked') + ', ' + where('shots-2', 'asked'), asked == SHOTS, 'G', '%d labels in the plan\'s order' % len(SHOTS))
    found = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('picture files found, one for each label asked', [len(found), len(asked)], 'shot-%s-*.png' % tag, len(found) == len(asked) == len(SHOTS), 'G',
         'as many as the labels asked')
    for role in [r for _, r in PLAN if r and r.startswith('series-')]:
        d = at(files, role) or {}
        line('%s: the series started (started, count, gap)' % role, [d.get('started'), d.get('count'), d.get('gap')], where(role),
             [d.get('started'), d.get('count'), d.get('gap')] == [True, SERIES_COUNT, SERIES_GAP], 'G', [True, SERIES_COUNT, SERIES_GAP])
    if len(found) == len(asked) and asked == SHOTS[:len(asked)]:
        for k, label in enumerate(SHOTS):
            if ' ' in label:
                continue
            if k >= len(found):
                break
            nxt = name_of((nexts.get(label[:-1]) or {}).get('next-after'))
            line('%s: box means (top, other) with the next body %s [listed]' % (label, nxt), box_means(found[k]), os.path.basename(found[k]))


# ---------------------------------------------------------------- 10. the guards
def guards(logs, tag):
    head('10. The guards of the command (series file), the setup watch and the pictures folders (G)')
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
              ('the launcher holds the two steps of before (version 3 of the key step and the colours step)', r'the live launcher (puts|does not put)',
               'the live launcher puts mod/candidate/three-body-puck-key-2.js and mod/three-body-colours.js'),
              ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
               'holds no picture of the other half'),
              ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started'),
              ('before the session: the live launcher names the paint step and the small step', r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) the paint step and',
               'names the paint step and the small step'),
              ('before the session: the live launcher names version 3 of the key step with its check text',
               r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) version 3 of the key step', 'names version 3 of the key step with its check text'),
              ('before the session: the live launcher does not name version 4 of the key step', r'^\s*\S+ (!!!!! )?the live launcher (does not name|NAMES) version 4 of the key step',
               'does not name version 4 of the key step'),
              ('during the session: the patched launcher names the paint step and the small step', r'the patched launcher (names|does NOT name) the paint step and the small step',
               'names the paint step and the small step'),
              ('during the session: the patched launcher names version 4 of the key step with its check text', r'the patched launcher (names|does NOT name) version 4 of the key step',
               'names version 4 of the key step with its check text'),
              ('after the session: the live launcher does not name version 4 of the key step', r'after the session the live launcher (does not name|NAMES) version 4 of the key step',
               'does not name version 4 of the key step'),
              ('after the session: the live launcher names version 3 of the key step with its check text', r'after the session the live launcher (names|does NOT name) version 3 of the key step',
               'names version 3 of the key step with its check text'),
              ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
               'names the paint step and the small step')]
    for reading, pattern, good in checks:
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'G', good)
    line('runtime\\three-body-paint-root.js lines [listed]', [l[l.find(' ') + 1:][:120] for l in series if re.search(r'runtime\\three-body-paint-root\.js (before|after) the run', l)] or 'MISSING',
         'series-%s.txt' % tag)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'G', 'none')
    watch = read_lines(os.path.join(logs, '%s-setup-watch.txt' % tag))
    ended = [l for l in watch if l.startswith('watch ended')]
    line('the setup watch: its own lines (lines, ended)', [len(watch), ended[-1][:80] if ended else 'no end line'], '%s-setup-watch.txt' % tag,
         bool(ended) and 'TIME LIMIT' not in ended[-1], 'G', 'an end line, not at its time limit')
    a, b = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, x))) for x in ('before', 'after'))
    line('runtime/puck-textures: files (names, sizes, times) before and after the run', 'the same (%d files)' % len(a) if a and a == b else [len(a), len(b)],
         '%s-puck-textures-before.txt, -after.txt' % tag, bool(a) and a == b, 'G', 'the same lists')
    top, other, owner, _ = ready_files(logs, tag)
    line('ready pictures of the top half before the run (bodies)', sorted(top), '%s-puck-textures-before.txt' % tag, sorted(top) == NAMES, 'G', NAMES)
    line("ready pictures of the other half, and the owner's copies of it (bodies)", [sorted(other), sorted(owner)], '%s-puck-textures-before.txt' % tag,
         other <= owner, 'G', "only where the owner's copy is listed")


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


def paint_line():
    """(F3) The PAINT line over the baselines (the first and the later take-outs); never the ANSWER."""
    labs = list(BASELINES)
    unmeasured, exposed, stale = [], [], []
    for lab in labs:
        f = PAINTS.get(lab)
        if f is None or not f['whole'] or not f['columns'] or f['unreadable'][0] or not f['puck-rows']:
            # (checker g) a recording with no row with the puck in hand is not measured either (a P0 must not be empty)
            unmeasured.append(lab if f is None or f['whole'] and f['columns'] and f['puck-rows'] else
                              lab + (' (no row with the puck in hand)' if f['whole'] and f['columns'] else ' (recording not whole or no paint columns)'))
        if f is not None and f['exposed'][0]:
            exposed.append('%s (%d rows, %d ms, at ms %s, highest progress %s)' % (lab, f['exposed'][0], f['exposed'][1], f['exposed-at'][:4], f['top']))
        if f is not None and f['stale'][0]:
            stale.append('%s (%d rows, %d ms, highest progress %s)' % (lab, f['stale'][0], f['stale'][1], f['top']))
    if exposed:
        return 'PAINT: P2  an exposed row in: %s%s' % ('; '.join(exposed), ('; not measured in: ' + ', '.join(unmeasured)) if unmeasured else '')
    if unmeasured:
        return 'PAINT: P?  not measured in: %s%s' % (', '.join(unmeasured), ('; stale rows in: ' + '; '.join(stale)) if stale else '')
    if stale:
        return 'PAINT: P1  stale rows but no exposed row in: %s' % '; '.join(stale)
    return 'PAINT: P0  no stale row in the baselines (%s)' % ', '.join(BASELINES)


ORDER = 'SADTBEPWG'
NAMES_OF = {'S': 'the setup', 'A': 'the first body', 'D': 'the double presses', 'T': 'the throw', 'B': 'the second body', 'E': 'the second entry',
            'P': 'the paint at every look in the trials of the default mode (c7)',
            'W': 'the switch without another item in hand and without the old picture in the new take-out (c8)',
            'G': 'the guards (numbering, replies, pictures, the command, the owner\'s files)'}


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
    if not args:
        print(__doc__)
        return 2
    tag = args[0]
    handle, letter, reason, launcher = route(logs, tag)
    print('OUTCOME: %s  %s' % (letter, reason))
    line("the route's outcome", letter, '(route)', letter == 'A', 'S', 'A')
    files = replies(logs, tag)
    reached = letter in ('A', 'A?')
    holder = {'text': [], 'recs': {}, 'nexts': {}, 'base1': [], 'e2': ([], None)}
    sections = []
    if handle and reached:
        sections.append(('owner', 'G', lambda: route_owner(handle)))
    sections.append(('numbering', 'G', lambda: holder.__setitem__('text', numbering(logs, tag, files))))
    sections.append(('setup', 'S', lambda: setup(logs, tag, launcher, root)))
    sections.append(('states', 'S', lambda: states(files)))
    sections.append(('recordings', 'G', lambda: holder.__setitem__('recs', dict((lab, Rec(files, lab)) for lab in TRIALS))))

    def first():
        head('4a. The baselines of the first body (A): its first take-out and a later one')
        holder['base1'] = baselines(holder['recs'], 'base1')
        holder['nexts'].update(first_body(files, holder['recs'], holder['base1']))
    sections.append(('first body', 'A', first))
    sections.append(('throw', 'T', lambda: throw(files, holder['recs'], holder['nexts'], holder['text'])))
    sections.append(('second body', 'B', lambda: second_body(files, holder['recs'], holder['nexts'])))
    sections.append(('second entry', 'E', lambda: holder.__setitem__('e2', entry2(files, holder['recs'], holder['nexts']))))
    sections.append(('pictures', 'G', lambda: pictures(files, logs, tag, holder['nexts'])))
    sections.append(('guards', 'G', lambda: guards(logs, tag)))
    for name, letter_, section in sections:
        try:
            section()
        except Exception as problem:  # the rest is still printed
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, letter_)
    head('11. Each trial\'s timeline and what differs from its baseline (for a person; nothing here is judged)')
    for lab in TRIALS:
        rec = holder['recs'].get(lab)
        if rec is None:
            continue
        try:
            if lab in BASE_OF:
                for bl in GROUPS[BASE_OF[lab]]:
                    differs(rec, holder['recs'].get(bl))
            timeline(rec)
        except Exception as problem:
            print('   | %s: not printed: %s: %s' % (lab, type(problem).__name__, str(problem)[:160]))
    print()
    print('lines marked: %d !! and %d !? (not measured)' % (MARKED[0], UNMEASURED[0]))
    groups = [x for x in ORDER if x in FAILS]
    if not groups and MARKED[0] == 0 and UNMEASURED[0] == 0 and letter == 'A':
        print('ANSWER: Y  the start\'s own setup installed version 4 in mode cancel-early-ask at both entries (44 steps), and every press trial of the first body, '
              'the double presses, the throw, the second body and the second entry met the criteria (c7, the paint at every look, and c8, no other item in hand '
              'and no old picture in the new take-out, included); no guard marked')
    else:
        first_ = groups[0] if groups else 'G'
        print('ANSWER: %s  the first failing part: %s%s' % (first_, NAMES_OF[first_], ('; also failing: ' + ', '.join(NAMES_OF[x] for x in groups[1:])) if len(groups) > 1 else ''))
    # (checker t5g) also the put-away rows already in the new paint (the old puck going down in the new colour): for a
    # person, never the ANSWER, as the terms list them.
    print('OLD PICTURE (per accepted press: looks and ms the old body\'s paint stood after the new take-out began; put-away rows with the puck in hand '
          'already in the new paint; never the ANSWER): %s'
          % '; '.join('%s %s looks, %s ms (%s; put-away rows in the new paint: %s)' % tuple(x) for x in OLDPIC) if OLDPIC else 'OLD PICTURE: no press read')
    print('OUTCOME: %s  %s' % (letter, reason))
    print(paint_line())
    return 0 if letter == 'A' and not groups and MARKED[0] == 0 and UNMEASURED[0] == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
