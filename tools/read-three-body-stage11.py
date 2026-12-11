"""Read the result files of the three-body stage 11 session (tag threebody11: the game's own pull-out of the puck
replayed at a press of the puck key that chooses the other teammate; the candidate key step version 2 in seven modes,
watched frame by frame). File-only.

usage: read-three-body-stage11.py <tag> [--logs DIR] [--root DIR]
  --root DIR  the project folder whose runtime/three-body-paint-root.js is read and whose name's length the small
              step's reply must give (default: the folder this reader lies in, one up). For rehearsals only.

Stage 11 is stage 10's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries; the paint step installed by the start's own setup) with the candidate key step
mod/candidate/three-body-puck-key-2.js installed by the session in each mode in turn, and the watcher probe
mod/probe/three-body-pullout.js recording each trial once per engine frame and making its press of the puck key.
Terms: tools/pending/three-body/stage11/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader),
then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is
missing or wrong; a line marked !? is a per-mode criterion line that could not be measured (c1's rows when the
recording ended before the replay did): its criterion is "not measured" and the mode is not the answer. The watcher
(version 2) keeps rows at step changes of the montage position (0.05 s) and the equip progress (0.1), with exact
values; c3 (a) reads the take-out window (from the puck's return until 100 ms after Targeting). Lines of the per-mode
criteria (c1 to c6) carry their mode and criterion; every other marked line
carries a letter: S setup, B the baselines, K the candidate's installs and words, N the control mode none, G the
second body, E the second entry, X anything else. Then a table of the modes and the criteria they meet, each trial's
timeline (the watcher's rows as a table, for a person) and what differs from the baseline.

ANSWER: the first mode in the order holster, cancel, equip, montage that meets every criterion, or '-'. The two
'-first' modes are only described. Exit code 0 only when the route's outcome is A, the answer is the default mode
(holster) and no line outside the per-mode criteria is marked.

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
VERSION = 4
DEFAULT = 'emissive-top'
KEY_STEP, COLOUR_STEP = 'mod/three-body-puck-key.js', 'mod/three-body-colours.js'
ROOT_STEP, PAINT_STEP = 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
AT = {39: KEY_STEP, 40: COLOUR_STEP, 41: ROOT_STEP, 42: PAINT_STEP, 43: READY_STEP}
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
K = 'script:mod/candidate/three-body-puck-key-2.js'

# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command.
MODES = ['none', 'montage', 'equip', 'holster', 'cancel', 'holster-first', 'cancel-first']
DEFAULT_MODE = 'holster'
JUDGED = ['holster', 'cancel', 'equip', 'montage']
CODE = {'none': 'no', 'montage': 'mo', 'equip': 'eq', 'holster': 'ho', 'cancel': 'ca', 'holster-first': 'hf', 'cancel-first': 'cf'}
# What was cut to keep the command's longest line under 8,000 characters (terms.md, "What was cut"), in the design's
# order: the picture trials of none, montage and equip; the clean trials of the two '-first' modes. The entry 2 trial
# is kept. (W5) A second clean trial of montage and equip ('mob', 'eqb', so that their c4 would be measured) does not
# fit: with 2,500 ms trials in 3 pages the longest line is 8,330 characters with both, 8,006 with one, 7,682 with none
# (made by the generator, 2026-12-11; each such trial costs 324 characters). SECOND_CLEAN is therefore empty; the
# reader and the generator handle a mode named in it.
CLEAN = ['none', 'montage', 'equip', 'holster', 'cancel']
SECOND_CLEAN = []
PICTURED = ['holster', 'cancel', 'holster-first', 'cancel-first']
# A trial (W1): the watcher records MS milliseconds and presses the puck action once at PRESS_AT ms, held 80 ms (the
# runner waits WAIT s after its reply, at least the recording, so it has ended before its rows are asked); then PAGES
# pages of its rows, the key step's state and the paint step's state. PAGES: the most pages a trial of the stand-in
# rehearsal needed at 144 frames a second (the watcher's version 2 rows: the montage position and the equip progress
# by their steps), plus one page of margin.
MS, PRESS_AT, WAIT, PAGES = 2500, 300, 3, 3
# The put-away baseline: PUT_MS without a press of the watcher; the textures probe presses the cancel in the stage after
# the start, about STAGE_MS later (the runner's time per script stage, MEASURED in threebody9: about 0.7 s), and waits
# PUT_WAIT s; the recording then still holds at least 1,500 ms after the put-away even if that stage took twice as long
# (asserted by the generator), and has ended before its rows are asked.
PUT_MS, PUT_WAIT, PUT_PAGES, STAGE_MS = 3000, 3, 2, 700
SERIES_COUNT, SERIES_GAP = 20, 100


def _trial(lab, settle=0):
    return ([(W + 'start-%s-%d-press-%d:%d' % (lab, MS, PRESS_AT, WAIT), 'start-' + lab)] +
            [(W + 'rows-%s-%d' % (lab, k), 'rows-%s-%d' % (lab, k)) for k in range(1, PAGES + 1)] +
            [(K + ':key-state', 'key-' + lab), (PAINT + 'state' + (':%d' % settle if settle else ''), 'paint-' + lab)])


def _plan():
    p = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
         (PAINT + 'state', 'paint-entry-1'), ('idle', None)]
    # Baselines, no key step of ours involved (the setup's version 1 is installed; the puck is away at both presses):
    # the first take-out of the entry (the watcher's press), a put-away (the textures probe's), a later take-out.
    p += _trial('base1')
    p += ([(W + 'start-base2-%d:0' % PUT_MS, 'start-base2'), (P + 'put-away:%d' % PUT_WAIT, 'put-away-base2')] +
          [(W + 'rows-base2-%d' % k, 'rows-base2-%d' % k) for k in range(1, PUT_PAGES + 1)] +
          [(K + ':key-state', 'key-base2'), (PAINT + 'state', 'paint-base2'), ('idle', None)])
    p += _trial('base3')
    # Each mode: the puck in hand and aiming (take-out:4 presses only when the puck is away), the candidate installed
    # in that mode, then a clean trial (no pictures) and a picture trial (a series of 20 pictures 100 ms apart asked
    # in the stage right before the watcher's start, then a single picture after the states).
    for m in MODES:
        c = CODE[m]
        p += [(P + 'take-out:4', 'take-out-' + c), (K + ':pullout-%s:1' % m, 'install-' + c)]
        if m in CLEAN:
            p += _trial(c + 'a')
        if m in SECOND_CLEAN:
            p += _trial(c + 'b')
        if m in PICTURED:
            p += [(S + 'series-%d-%d-%sb' % (SERIES_COUNT, SERIES_GAP, c), 'series-' + c + 'b')] + _trial(c + 'b', settle=4)
            p += [(S + 'shot-%ss:1' % c, 'shot-' + c + 's')]
    # The default mode (no word: the candidate's own default): one more press; the throw through the gate; one trial in
    # the second body.
    p += [(P + 'take-out:4', 'take-out-df'), (K + '::1', 'install-df')] + _trial('dfa')
    p += [(P + 'put-away:4', 'put-away-gate'), ('idle', None), (K + ':key-state', 'key-before-gate'), ('gate', None), ('idle', None),
          (KW + 'state', 'kw-after-gate'), (PAINT + 'state', 'paint-after-gate'), (P + 'take-out:4', 'take-out-c2'), (K + ':key-state', 'key-before-c2')] + _trial('c2a')
    p += [(P + 'put-away:2', 'put-away-end-1'), (S + 'state', 'shots-1'), (P + 'dispose', 'dispose-1'), (KW + 'state', 'key-end-1'),
          ('threebody', None), ('leave', None), ('reenter', None)]
    # Entry 2: the setup's own key step (version 1) back; the candidate installed again (default) and one trial.
    p += [(F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (PAINT + 'state', 'paint-entry-2'),
          (K + ':key-state', 'key-entry-2'), (P + 'take-out:4', 'take-out-e2'), (K + '::1', 'install-e2')] + _trial('e2a')
    p += [(P + 'put-away:2', 'put-away-end-2'), (S + 'state', 'shots-2'), (P + 'dispose', 'dispose-2'), ('threebody', None), ('leave', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
# The trials in the order they run (a trial is a watcher recording).
TRIALS = [r[len('start-'):] for _, r in PLAN if r and r.startswith('start-')]
BASELINES = ['base1', 'base2', 'base3']
BASE = 'base3'
# The trials of each mode in order; the first is judged on c1, c2, c3, c5, c6; every later one on c4.
TRIALS_OF = dict((m, ([CODE[m] + 'a'] if m in CLEAN else []) + ([CODE[m] + 'b'] if m in PICTURED or m in SECOND_CLEAN else [])) for m in MODES)
TRIALS_OF[DEFAULT_MODE] = TRIALS_OF[DEFAULT_MODE] + ['dfa']
MODE_OF = dict((t, m) for m in MODES for t in TRIALS_OF[m])
MODE_OF.update({'c2a': DEFAULT_MODE, 'e2a': DEFAULT_MODE})
# The install before each trial (the counts start from 0 at an install).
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
           'body-montage', 'item-montage', 'arcs-active', 'puck-held', 'key-choices', 'key-replays', 'key-done', 'test-press']
# c3: the replay's arms montage must start no later in it than the baseline's first position plus START_TOL seconds;
# the equip progress must go from under LOW to over HIGH after the press (as the baseline's: MEASURED switch1 0.012 to
# 0.993 in 250 ms). Chosen by the design (D7), not measured in this build.
START_TOL, LOW, HIGH = 0.05, 0.2, 0.9
# (W3) the take-out window ends this long after the throw machine is back in Targeting (the lead's number).
AIM_AFTER_MS = 100
LIMIT_MS = 1000 + 2000
REPLY_BOUND = {'three-body-puck-key-2': 6900, 'three-body-pullout': 7000, 'three-body-puck-paint': 7000}

FAILS = set()
MARKED = [0]
CRIT = {}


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
    """letter: a group letter, or (mode, criterion) for a per-mode criterion (counted apart). ok None (per-mode
    criteria only): not measured; marked '!?' and counted apart: the criterion is then not met, and not failed."""
    mark = '  ' if ok else ('!?' if ok is None else '!!')
    tagged = reading
    if isinstance(letter, tuple):
        tagged = '[%s %s] %s' % (letter[0], letter[1], reading)
        CRIT.setdefault(letter[0], {}).setdefault(letter[1], []).append(None if ok is None else bool(ok))
    elif not ok:
        MARKED[0] += 1
        if letter:
            FAILS.add(letter)
    print('%s | %s | %s | %s%s' % (mark, tagged, show(value), where_, '' if ok or wanted is None else '  (wanted: %s)' % wanted))
    if ok is None and not isinstance(letter, tuple):
        raise ValueError('not measured is for a per-mode criterion only')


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


def clock(l):
    h = re.match(r'\[(\d\d):(\d\d):(\d\d)\.(\d{3})\]', l)
    return None if not h else ((int(h.group(1)) * 60 + int(h.group(2))) * 60 + int(h.group(3))) * 1000 + int(h.group(4))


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
         plain == STAGES, 'X', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    lines_ = [STAGE_LINE.match(l).group(1) for l in text if STAGE_LINE.match(l)]
    line("the transcript's stage lines, in order", 'as PLAN' if lines_ == STAGES else [len(lines_), len(STAGES)], 'hands-off-%s.txt' % tag,
         lines_ == STAGES, 'X', 'one stage line per stage of PLAN, in order')
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'X')
    missing = [n for n in sorted(EXPECTED) if n not in files]
    line('script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'X', 'none')
    errors = [[n, str(f['data'].get('error'))[:100]] for n, f in sorted(files.items()) if isinstance(f['data'], dict) and f['data'].get('error')]
    notobj = [n for n, f in sorted(files.items()) if not isinstance(f['data'], dict)]
    line('replies with an error field or not an object', errors + notobj or 'none', 'feel-%s-script-<n>-*.json' % tag, not errors and not notobj, 'X', 'none')
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in REPLY_BOUND and f['bytes'] >= REPLY_BOUND[EXPECTED[n][0]]]
    line("the candidate's, the watcher's and the paint step's replies under their bounds (6,900; 7,000; 7,000 bytes)", big or 'yes',
         'feel-%s-script-<n>-*.json' % tag, not big, 'X', 'every one')
    return text


# ---------------------------------------------------------------- 2. the setup (S), as stage 10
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
    head('2. The setup: 44 steps at both entries, the small step and the paint step ok (as stage 10)')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS, STEPS], 'S', '[%d, %d]' % (STEPS, STEPS))
    line('launcher: the paint sentence at each entry', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == 2 and all(SENTENCE in l for l in loaded), 'S', '[true, true]')
    missing_pics = [l[:160] for l in launcher if l.startswith('Three bodies: no puck picture for')]
    line('launcher: bodies without a puck picture', missing_pics or 'none', lname, not missing_pics, 'X', 'none')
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
             v == ['three-body-paint-root', DEFAULT, 'emissive', '', 'three-body-paint-light', VERSION, 0], 'S',
             ['three-body-paint-root', DEFAULT, 'emissive', '', 'three-body-paint-light', VERSION, 0])
        r = final.get(39)
        if r:
            try:
                key = json.loads(r.group(5))
            except ValueError:
                key = {}
            att = key.get('attached') if isinstance(key, dict) else None
            line('%s: step 39, the key step version 1 (installed, machines attached)' % label,
                 [key.get('installed') if isinstance(key, dict) else None, len(att) if isinstance(att, list) else None], name,
                 isinstance(key, dict) and key.get('installed') is True and isinstance(att, list) and len(att) == 6, 'S', '[true, 6]')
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


def states(files):
    head('3. The setup steps of before at each entry (key-walk and colour-read state words), the paint step before any word')
    for e in (1, 2):
        k, c = at(files, 'key-state-%d' % e), at(files, 'colours-state-%d' % e)
        step = k.get('step') if k else None
        v = [step.get(x) for x in ('installed', 'active', 'world-current')] if isinstance(step, dict) else 'MISSING'
        line('entry %d: puck key installed, active, world-current' % e, v, where('key-state-%d' % e, 'step'), v == [True, True, True], 'S', '[true, true, true]')
        st = c.get('state') if c else None
        v = [st.get('installed'), st.get('active'), st.get('version')] if isinstance(st, dict) else 'MISSING'
        line('entry %d: colour step installed, active, version' % e, v, where('colours-state-%d' % e, 'state'), v == [True, True, 2], 'S', '[true, true, 2]')
        d = at(files, 'paint-entry-%d' % e)
        v = [d.get('installed'), d.get('active'), d.get('version'), d.get('folder-source'), d.get('ended-why')] if d else 'MISSING'
        line('entry %d: the paint step as the setup left it (installed, active, version, folder source, ended why)' % e, v, where('paint-entry-%d' % e),
             v == [True, True, VERSION, 'three-body-paint-root', None], 'S', [True, True, VERSION, 'three-body-paint-root', None])


# ---------------------------------------------------------------- 4. the watcher's recordings
class Rec(object):
    """One recording: every page asked, the rows in order, the names, the recording's state."""

    def __init__(self, files, lab):
        self.lab = lab
        self.start = at(files, 'start-' + lab)
        pages = PUT_PAGES if lab == 'base2' else PAGES
        self.pages = [at(files, 'rows-%s-%d' % (lab, k)) for k in range(1, pages + 1)]
        self.asked = pages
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
        if num(self.page_count) and self.page_count > pages:
            self.problems.append('%d pages, %d asked' % (self.page_count, pages))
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

    def press_ms(self):
        v = self.state.get('press-down-ms')
        return v if num(v) else None

    def after(self):
        t = self.press_ms()
        return [r for r in self.rows if t is not None and num(self.c(r, 'ms')) and self.c(r, 'ms') >= t]

    def before_press(self):
        t = self.press_ms()
        b = [r for r in self.rows if t is not None and num(self.c(r, 'ms')) and self.c(r, 'ms') < t]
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


def window(rec):
    """(W3) The take-out window of a recording: [rows, the row before the first] from the puck's return into the hand
    (the first row with the puck, slot 32, in hand after the hand held something else since the press; when the puck
    never left the hand: the first row after the press where a montage starts) until AIM_AFTER_MS after the throw
    machine is back in Targeting with the puck in hand (or the recording's end when it never is). None when there is
    no return."""
    after = rec.after()
    prev = rec.before_press()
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
    before = after[first - 1] if first > 0 else rec.before_press()
    return rows, before


def restart(rec, montage, limit):
    """(W3) c3 (a): in the take-out window, a row whose arms play `montage` at a position no larger than `limit`.
    [ms after the press, position] of the first such row, else None."""
    w = window(rec)
    if w is None or montage in (None, '-'):
        return None
    t = rec.press_ms()
    for r in w[0]:
        pos = rec.c(r, 'arms-at')
        if rec.n(rec.c(r, 'arms-montage')) == montage and num(pos) and pos <= limit:
            return [rec.c(r, 'ms') - t, pos]
    return None


def rise(rec):
    """[ms after the press of the first progress under LOW with the puck (slot 32) in hand, ms of the first later one
    over HIGH] or None. (The low reading must be one with the puck in hand: MEASURED switch1, 0.012 at the first row with
    the puck in hand; what the progress reads while the puck is away is not established.)"""
    t = rec.press_ms()
    low = None
    for r in rec.after():
        v = rec.c(r, 'equip-prog')
        if not num(v):
            continue
        if low is None and v < LOW and rec.c(r, 'hand-slot') == 32:
            low = rec.c(r, 'ms') - t
        elif low is not None and v > HIGH:
            return [low, rec.c(r, 'ms') - t]
    return None


def base_take_out(rec):
    """(W3) The baseline take-out, read by the rule of c3 from its own take-out window: the arms montage at the first
    row of the window where a montage starts (else at the window's first row, when its montage started after the press;
    else no montage: None), its position there, and the item in hand at the window's first row (the puck item)."""
    w = window(rec)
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
        # (checker, before any run) No start in the window: the window's first row counts only when its montage started
        # after the press (the last start between the press and the window is a start of that montage, as when the
        # take-out montage starts a few frames before the puck is in hand). A montage that was already playing at the
        # press and never started again is no take-out montage: none is found (the baseline line is marked), else its
        # position would widen the limit of c3 (a) for every trial.
        pick = rows[0]
        name0 = rec.n(rec.c(pick, 'arms-montage'))
        last, p_ = None, rec.before_press()
        for r in rec.after():
            if r is pick:
                break
            if starts(rec, p_, r):
                last = rec.n(rec.c(r, 'arms-montage'))
            p_ = r
        if last is None or last != name0:
            return None, rec.c(pick, 'arms-at'), rec.n(rec.c(rows[0], 'hand-item'))
    return rec.n(rec.c(pick, 'arms-montage')), rec.c(pick, 'arms-at'), rec.n(rec.c(rows[0], 'hand-item'))


def recording_lines(rec, letter, press=True):
    st = rec.state
    line('%s: the watcher started (started, label, asked ms, press at)' % rec.lab,
         [(rec.start or {}).get('started'), (rec.start or {}).get('recording-label'), (rec.start or {}).get('asked-ms'), (rec.start or {}).get('press-at')],
         where('start-' + rec.lab), bool(rec.start) and rec.start.get('started') is True and rec.start.get('recording-label') == rec.lab, letter,
         '[true, "%s", ms, press at]' % rec.lab)
    line('%s: every row read (rows read, rows total, pages, problems)' % rec.lab, [len(rec.rows), rec.total, rec.page_count, rec.problems or 'none'],
         where('rows-%s-1' % rec.lab), rec.ok, letter, 'all rows on the pages asked')
    line('%s: the recording ended by itself (why, ms run, looks, loop errors, rows dropped)' % rec.lab,
         [st.get('why'), st.get('ms-run'), st.get('look-count'), st.get('loop-errors'), st.get('rows-dropped')], where('rows-%s-1' % rec.lab, 'recording-state'),
         st.get('why') == 'finished' and not st.get('loop-errors') and not st.get('rows-dropped'), letter, '["finished", ..., 0 loop errors, 0 dropped]')
    if press:
        line('%s: its press (state, down ms, up ms, held ms, refused)' % rec.lab,
             [st.get('press-state'), st.get('press-down-ms'), st.get('press-up-ms'), st.get('press-held-ms'), st.get('press-refused')],
             where('rows-%s-1' % rec.lab, 'recording-state'), st.get('press-state') == 'up' and num(st.get('press-down-ms')), letter, 'pressed and released')
    errs = st.get('errors-by-column')
    named = dict((COLUMNS[i], v) for i, v in enumerate(errs or []) if v) if isinstance(errs, list) else 'MISSING'
    needed = ['body-index', 'next-index', 'hand-item', 'hand-slot', 'pending-item', 'equip-prog', 'throw-state', 'arms-montage', 'arms-at']
    line('%s: failed reads per column (the columns the criteria read must have none)' % rec.lab, named or 'none', where('rows-%s-1' % rec.lab, 'errors-by-column'),
         isinstance(named, dict) and not [c for c in needed if named.get(c)], letter, 'none in ' + ', '.join(needed))


def timeline(rec):
    """For a person: the rows as a table (names resolved), ms counted from the press."""
    t = rec.press_ms() or 0
    print('   timeline of %s (%d rows; ms from the press at %s; names resolved; - nothing, null a failed read)' % (rec.lab, len(rec.rows), rec.press_ms()))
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


def differs(rec, base):
    """For a person: what differs from the baseline take-out (the montages after the press in order, the times)."""
    def seq(r_):
        out = []
        for r in r_.after():
            name = r_.n(r_.c(r, 'arms-montage'))
            if not out or out[-1] != name:
                out.append(name)
        return out

    def first(r_, test):
        t = r_.press_ms()
        for r in r_.after():
            if test(r_, r):
                return r_.c(r, 'ms') - t
        return None
    out = {}
    for name, r_ in (('trial', rec), ('baseline', base)):
        if not r_ or not r_.rows:
            out[name] = 'no rows'
            continue
        out[name] = {'arms montages after the press': seq(r_),
                     'hand leaves the puck (ms)': first(r_, lambda q, r: q.c(r, 'hand-slot') != 32),
                     'puck in hand (ms)': first(r_, lambda q, r: q.c(r, 'hand-slot') == 32 and q.c(r, 'ms') >= (q.press_ms() or 0)),
                     'Targeting (ms)': first(r_, lambda q, r: q.n(q.c(r, 'throw-state')) == 'Targeting'),
                     'progress under %.1f, over %.1f (ms)' % (LOW, HIGH): rise(r_),
                     'arcs active at the end': r_.c(r_.rows[-1], 'arcs-active')}
    print('   | %s against the baseline %s | %s' % (rec.lab, BASE, show(out, 2000)))


# ---------------------------------------------------------------- 5. the baselines (B)
def baselines(recs):
    head('4. The baselines: the first take-out, a put-away and a later take-out, no key step of ours involved')
    for lab in BASELINES:
        recording_lines(recs[lab], 'B', press=lab != 'base2')
    b = recs[BASE]
    montage, pos, item = base_take_out(b)
    line('%s: the take-out montage of the arms, its first position, the item in hand' % BASE, [montage, pos, item], where('rows-%s-1' % BASE),
         montage not in (None, '-') and num(pos), 'B', 'a montage started after the press, and its position once the puck is in hand')
    r = rise(b)
    line('%s: the equip progress after the press (ms under %.1f, ms over %.1f)' % (BASE, LOW, HIGH), r, where('rows-%s-1' % BASE), r is not None, 'B',
         'from under %.1f to over %.1f' % (LOW, HIGH))
    rs = restart(b, montage, (pos if num(pos) else -1) + START_TOL)
    line('%s: the take-out montage in its own take-out window, by the rule of c3 (ms, position)' % BASE, rs, where('rows-%s-1' % BASE), rs is not None, 'B',
         'the rule c3 applies finds the baseline itself')
    m1, p1, _ = base_take_out(recs['base1'])
    line('base1 (the first take-out of the entry): its montage and first position [listed]', [m1, p1, rise(recs['base1'])], where('rows-base1-1'))
    b2 = recs['base2']
    seq = []
    for row in b2.rows:
        name = b2.n(b2.c(row, 'arms-montage'))
        if not seq or seq[-1] != name:
            seq.append(name)
    line('base2 (the put-away): the arms montages in order, the hand at the end [listed]', [seq, b2.n(b2.c(b2.rows[-1], 'hand-item')) if b2.rows else None],
         where('rows-base2-1'))
    return montage, pos, item


# ---------------------------------------------------------------- 6. the modes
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
    return {'presses': r.get('presses'), 'choices': r.get('choices'), 'errors': r.get('errors'), 'replays': p.get('replays'), 'done': p.get('done'),
            'away': (p.get('stalled') or {}).get('away'), 'draw': (p.get('stalled') or {}).get('draw'), 'interrupted': p.get('interrupted'),
            'perrors': p.get('errors'), 'rebound': p.get('rebound')}


ZERO = {'presses': 0, 'choices': 0, 'errors': 0, 'replays': 0, 'done': 0, 'away': 0, 'draw': 0, 'interrupted': 0, 'perrors': 0, 'rebound': 0}


def install_lines(files, role, mode, word):
    d = at(files, role)
    v = [d.get('step'), d.get('version'), d.get('installed'), d.get('mode'), d.get('word'), len(d.get('attached') or []), d.get('disposed-earlier')] if d else 'MISSING'
    line('%s: the candidate installed (step, version, installed, mode, word, machines attached, disposed earlier)' % role, v, where(role),
         v == ['three-body-puck-key', 2, True, mode, word, 6, True], 'K', ['three-body-puck-key', 2, True, mode, word, 6, True])


def from_end(rec, last, ms):
    """(W2) The rows from the replay's end to the last row. The end is placed on the watcher's rows by the engine frame
    the candidate's last look saw ('end-frame'; the watcher's 'frame' column counts the same frames) or, without it, by
    the wall clock (the candidate's 'press-wall-ms' + the total, against the watcher's 'began-wall-ms'). The rows are
    kept at changes only, so the row in effect at the end is the last row at or before it; it and every later row must
    show the puck (slot 32) in hand and the throw machine running in Targeting. When the recording's last row is before
    the end (the recording does not cover the replay's end), None: not measured. [value, ok]."""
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


def judge_trial(files, recs, lab, before, base, crit_tag, later=False):
    """Every criterion of one trial; letter crit_tag is (mode,) for a mode's trial or a group letter. Returns the
    report after the trial."""
    rec = recs[lab]
    rep = report_of(files, 'key-' + lab)
    kd = at(files, 'key-' + lab) or {}
    paint = at(files, 'paint-' + lab)
    mode = MODE_OF[lab]

    def L(c):
        # A later trial of a mode is judged as c4 (a later press chooses again): its c1 and c2 lines count there.
        return (crit_tag[0], 'c4' if later else c) if isinstance(crit_tag, tuple) else crit_tag
    a, b = counts(rep), before
    last = ((rep or {}).get('pullout') or {}).get('last') or {}
    line('%s: the key step state (installed version, report installed, world-current, mode)' % lab,
         [kd.get('installed-version'), (rep or {}).get('installed'), (rep or {}).get('world-current'), ((rep or {}).get('pullout') or {}).get('mode')],
         where('key-' + lab), kd.get('installed-version') == 2 and bool(rep) and rep.get('installed') is True and rep.get('world-current') is True
         and (rep.get('pullout') or {}).get('mode') == mode, L('c1'), '[2, true, true, "%s"]' % mode)
    delta = dict((k, a[k] - b[k]) for k in a if num(a.get(k)) and num(b.get(k))) if a and b else {}
    end = rec.rows[-1] if rec.rows else None
    first = rec.before_press()
    # c1: the replay ended in Targeting with the puck item in hand, within the limit, no error, no stall, the bound
    # machine still the body's (or rebound).
    ms = last.get('ms') or {}
    v = [last.get('ended'), last.get('press'), (rep or {}).get('presses'), last.get('end-throw-state'), (last.get('end-hand') or {}).get('slot'), ms.get('total'),
         last.get('binding'), last.get('bound-is-current')]
    line('%s: c1 the replay in the report (ended, its press, presses, throw state at the end, hand slot at the end, total ms, binding, bound is current)' % lab, v,
         where('key-' + lab, 'pullout.last'),
         last.get('ended') == 'done' and num(last.get('press')) and last.get('press') == (rep or {}).get('presses') and last.get('end-throw-state') == 'Targeting'
         and (last.get('end-hand') or {}).get('slot') == 32 and num(ms.get('total')) and ms.get('total') <= LIMIT_MS
         and last.get('binding') in ('same', 'rebound') and last.get('bound-is-current') is True, L('c1'),
         '["done", the last press, the same, "Targeting", 32, at most %d, "same" or "rebound", true]' % LIMIT_MS)
    v = [delta.get(k) for k in ('replays', 'done', 'away', 'draw', 'interrupted', 'perrors', 'errors')]
    line('%s: c1 counts since before the trial (replays, done, stalled away, stalled draw, interrupted, replay errors, errors)' % lab, v or 'MISSING',
         where('key-' + lab, 'pullout'), v == [1, 1, 0, 0, 0, 0, 0], L('c1'), [1, 1, 0, 0, 0, 0, 0])
    v, ok = from_end(rec, last, ms)
    if ok is None and not isinstance(crit_tag, tuple):
        # (checker) 'not measured' is for a per-mode criterion; for the second body (G) and the second entry (E) the
        # line is marked as not met, and the rest of the trial is still read (before, the section stopped here).
        ok = False
    line("%s: c1 the watcher from the replay's end to the last row (placed by, the end there, the last row there, rows read, all with the puck in hand "
         "and Targeting, the first that is not)" % lab, v, where('key-' + lab, 'pullout.last') + ' and ' + where('rows-%s-1' % lab), ok, L('c1'),
         'every row from the end on: slot 32, "Targeting", active 1; not measured when the recording ended before the replay did')
    # c2: exactly one choice; the next body afterwards is the other teammate.
    nb, ne = (rec.c(first, 'next-index') if first else None), (rec.c(end, 'next-index') if end else None)
    ctl = rec.c(first, 'body-index') if first else None
    lc = (rep or {}).get('last-choice') or {}
    kc = [rec.c(r, 'key-choices') for r in rec.rows if num(rec.c(r, 'key-choices'))]
    v = [delta.get('choices'), (kc[-1] - kc[0]) if len(kc) > 1 else None, name_of(ctl), name_of(nb), name_of(ne), lc.get('press'), name_of(lc.get('from')), name_of(lc.get('to'))]
    line('%s: c2 one choice (choices since before, key-choices in the rows, in control, next before, next after, last choice: press, from, to)' % lab, v,
         where('key-' + lab, 'last-choice') + ' and ' + where('rows-%s-1' % lab),
         delta.get('choices') == 1 and len(kc) > 1 and kc[-1] - kc[0] == 1 and name_of(nb) is not None and name_of(ne) is not None and len(set([ctl, nb, ne])) == 3
         and lc.get('press') == (rep or {}).get('presses') and lc.get('from') == nb and lc.get('to') == ne, L('c2'),
         '[1, 1, a body, another, the third, the last press, next before, next after]')
    out = {'next-after': ne, 'in-control': ctl}
    if later:
        return rep, out
    # c3: the game's own pull-out played: the baseline's take-out montage starting again from no later than its first
    # position plus START_TOL, and the equip progress from under LOW to over HIGH.
    bm, bp, bitem = base
    rs = restart(rec, bm, (bp if num(bp) else -1) + START_TOL) if bm not in (None, '-') else None
    line("%s: c3 the arms start the baseline's take-out montage after the press (ms, position; the montage, at most this position)" % lab,
         [rs, bm, round(bp + START_TOL, 3) if num(bp) else None], where('rows-%s-1' % lab), rs is not None and rec.ok, L('c3'),
         'a start of the baseline montage at a position no larger than the baseline first position + %.2f s' % START_TOL)
    rr = rise(rec)
    line('%s: c3 the equip progress after the press (ms under %.1f, ms over %.1f)' % (lab, LOW, HIGH), rr, where('rows-%s-1' % lab), rr is not None and rec.ok, L('c3'),
         'from under %.1f to over %.1f, as the baseline' % (LOW, HIGH))
    # c5: the paint on the top half after the replay, read back, the slot not given up.
    rows = [s for s in (paint or {}).get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand' and s.get('texture') == BCL]
    t = rows[0] if len(rows) == 1 else {}
    v = [(paint or {}).get('active'), (paint or {}).get('ended-why'), t.get('shows'), t.get('paint'), t.get('reads-back'), t.get('in-slot'), t.get('not-taken'),
         ((paint or {}).get('errors') or {}).get('count')]
    line("%s: c5 the paint step after the trial (active, ended why; top half: shows, paint, reads back, in slot, not taken; errors)" % lab, v, where('paint-' + lab, 'slots'),
         v == [True, None, name_of(ne), True, True, True, False, 0] and name_of(ne) is not None, L('c5'),
         [True, None, name_of(ne), True, True, True, False, 0])
    # c6: nothing but the puck item in hand at the end.
    v = [rec.n(rec.c(end, 'hand-item')) if end else None, rec.c(end, 'hand-slot') if end else None, rec.n(rec.c(end, 'pending-item')) if end else None,
         (last.get('end-hand') or {}).get('slot'), bitem]
    line('%s: c6 at the end (hand item, slot, pending item; the report\'s end hand slot; the baseline\'s puck item)' % lab, v, where('rows-%s-1' % lab),
         bool(end) and v[0] == bitem and v[1] == 32 and v[2] in ('-', bitem) and v[3] == 32 and bitem not in (None, '-'), L('c6'),
         '[the puck item, 32, nothing or the puck, 32, the same item]')
    return rep, out


def modes(files, recs, base):
    head('5. The modes: the candidate installed in each, its trials judged on c1 to c6 (terms.md, "The criteria")')
    nexts = {}
    for m in MODES:
        c = CODE[m]
        print()
        print('-- mode %s' % m)
        install_lines(files, 'install-' + c, m, 'pullout-' + m)
        before = dict(ZERO)
        for k, lab in enumerate(TRIALS_OF[m]):
            if lab == 'dfa':
                continue
            rec = recs[lab]
            recording_lines(rec, 'X')
            if m == 'none':
                rep = report_of(files, 'key-' + lab)
                a = counts(rep)
                rec_end = rec.rows[-1] if rec.rows else None
                first = rec.before_press()
                v = [a.get('choices') if a else None, a.get('replays') if a else None, ((rep or {}).get('pullout') or {}).get('timer-set'),
                     name_of(rec.c(first, 'next-index')) if first else None, name_of(rec.c(rec_end, 'next-index')) if rec_end else None]
                line('%s: none, as version 1 (choices, replays, a timer set, next before, next after)' % lab, v, where('key-' + lab), v[:3] == [1, 0, False]
                     and v[3] is not None and v[4] is not None and v[3] != v[4], 'N', '[1, 0, false, one body, the other]')
                if rec.ok:
                    rs = restart(rec, base[0], (base[1] if num(base[1]) else -1) + START_TOL)
                    line('%s: none: a start of the take-out montage, the progress rise [listed: the control shows what a press does without a replay]' % lab,
                         [rs, rise(rec)], where('rows-%s-1' % lab))
                before = a or before
                continue
            rep, out = judge_trial(files, recs, lab, before, base, (m,), later=k > 0)
            before = counts(rep) or before
            nexts[lab] = out
    return nexts


def default_more(files, recs, base, nexts, text):
    head('6. The default mode: one more press after a new install with no word, the throw through the gate, a trial in the second body')
    m = DEFAULT_MODE
    install_lines(files, 'install-df', m, None)
    recording_lines(recs['dfa'], 'X')
    rep, out = judge_trial(files, recs, 'dfa', dict(ZERO), base, (m,), later=True)
    nexts['dfa'] = out
    gate_key = report_of(files, 'key-before-gate')
    chosen = ((gate_key or {}).get('last-choice') or {}).get('to')
    kw = (at(files, 'kw-after-gate') or {}).get('now') or {}
    swapped = [l for l in text if re.search(r'\] gate result: ', l)]
    c2 = recs['c2a']
    first = c2.rows[0] if c2.rows else None
    v = [name_of(chosen), name_of(out.get('next-after')), swapped[-1].split('gate result: ', 1)[1][:60] if swapped else 'MISSING',
         name_of(kw.get('in-control-index')), name_of(c2.c(first, 'body-index')) if first else None]
    line('c4 the throw works and moves the chosen body (the last choice before the gate, next after dfa, the gate result, in control after it: key-walk, watcher)', v,
         where('key-before-gate', 'last-choice') + ', the transcript, ' + where('kw-after-gate', 'now') + ', ' + where('rows-c2a-1'),
         v[0] is not None and v[0] == v[1] and bool(swapped) and 'arrived; body swapped: True' in swapped[-1] and v[3] == v[0] and v[4] == v[0], (m, 'c4'),
         '[the chosen body, the same, "arrived; body swapped: True", the chosen body, the chosen body]')
    print()
    print('-- the second body (letter G)')
    recording_lines(recs['c2a'], 'G')
    judge_trial(files, recs, 'c2a', counts(report_of(files, 'key-before-c2')) or dict(ZERO), base, 'G')


def entry2(files, recs, base):
    head('7. The second entry (E): the setup\'s own key step back, the candidate installed again, one trial')
    d = at(files, 'key-entry-2') or {}
    r = d.get('report') or {}
    v = [d.get('word'), d.get('installed-version'), r.get('installed'), r.get('world-current'), len(r.get('attached') or []), 'pullout' in r]
    line("entry 2: the key step installed by the setup, before our install (word, installed version, installed, world-current, machines, a pull-out report)", v,
         where('key-entry-2'), v == ['key-state', 1, True, True, 6, False], 'E', ['key-state', 1, True, True, 6, False])
    install = at(files, 'install-e2') or {}
    v = [install.get('version'), install.get('installed'), install.get('mode'), install.get('word'), len(install.get('attached') or []), install.get('disposed-earlier')]
    line('entry 2: the candidate installed again (version, installed, mode, word, machines, disposed earlier)', v, where('install-e2'),
         v == [2, True, DEFAULT_MODE, None, 6, True], 'E', [2, True, DEFAULT_MODE, None, 6, True])
    recording_lines(recs['e2a'], 'E')
    judge_trial(files, recs, 'e2a', dict(ZERO), base, 'E')


# ---------------------------------------------------------------- 8. the pictures (counted; the singles as numbers, listed)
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
    head('8. The pictures: asked and found; the single (settled) pictures as numbers [listed, a person judges the pictures]')
    asked = []
    for role in ('shots-1', 'shots-2'):
        d = at(files, role)
        asked += [a[1] for a in (d or {}).get('asked') or [] if isinstance(a, list) and len(a) > 1]
    line('the labels asked, in order', 'as planned (%d)' % len(asked) if asked == SHOTS else [len(asked), len(SHOTS)], where('shots-1', 'asked') + ', ' + where('shots-2', 'asked'),
         asked == SHOTS, 'X', '%d labels in the plan\'s order' % len(SHOTS))
    found = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('picture files found', len(found), 'shot-%s-*.png' % tag, len(found) == len(SHOTS), 'X', len(SHOTS))
    for role in [r for _, r in PLAN if r and r.startswith('series-')]:
        d = at(files, role) or {}
        line('%s: the series started (started, count, gap)' % role, [d.get('started'), d.get('count'), d.get('gap')], where(role),
             [d.get('started'), d.get('count'), d.get('gap')] == [True, SERIES_COUNT, SERIES_GAP], 'X', [True, SERIES_COUNT, SERIES_GAP])
    if len(found) == len(SHOTS):
        for k, label in enumerate(SHOTS):
            if ' ' in label:
                continue
            trial = label[:-1] + 'b'
            nxt = name_of((nexts.get(trial) or {}).get('next-after'))
            line('%s: box means (top, other) with the next body %s [listed]' % (label, nxt), box_means(found[k]), os.path.basename(found[k]))


# ---------------------------------------------------------------- 9. the guards
MADE_FOR = {'patch': 'this command was made for a live launcher that does not name the paint step (session patch: the runner and the launcher)',
            'kept': 'this command was made for a live launcher that names the paint step and the small step (session patch: the runner only)'}


def guards(logs, tag):
    head('9. The guards of the command (series file), the setup watch and the pictures folders')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    made = [k for k, v in MADE_FOR.items() if [l for l in series if v in l]]
    line("the launcher state the command was made for", made or 'MISSING', 'series-%s.txt' % tag, len(made) == 1, 'X', 'one of %s' % sorted(MADE_FOR))
    checks = [('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
              ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
              ('the runner, the launcher and the readiness step as before', r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION',
               'byte for byte as before the session'),
              ('the launcher holds the two steps of before', r'the live launcher (puts|does not put)', 'the live launcher puts'),
              ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
               'holds no picture of the other half'),
              ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started')]
    if made == ['kept']:
        checks += [('before the session: the live launcher names the paint step and the small step', r'^\S+ (!!!!! )?the live launcher (names|does NOT name) the paint step and',
                    'names the paint step and the small step'),
                   ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
                    'names the paint step and the small step')]
    else:
        checks += [('before the session: the paint step is not in the launcher', r'^\S+ (!!!!! )?the live launcher (does not name|NAMES) the paint step', 'does not name'),
                   ('during the session: the patched launcher names the paint step and the small step', r'the patched launcher (names|does NOT name) the paint step',
                    'names the paint step and the small step'),
                   ('after the session: the launcher does not name the paint step', r'after the session the live launcher (does not name|NAMES) the paint step', 'does not name')]
    for reading, pattern, good in checks:
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'X', good)
    line('runtime\\three-body-paint-root.js lines [listed]', [l[l.find(' ') + 1:][:120] for l in series if re.search(r'runtime\\three-body-paint-root\.js (before|after) the run', l)] or 'MISSING',
         'series-%s.txt' % tag)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'X', 'none')
    watch = read_lines(os.path.join(logs, '%s-setup-watch.txt' % tag))
    ended = [l for l in watch if l.startswith('watch ended')]
    line('the setup watch: its own lines (lines, ended)', [len(watch), ended[-1][:80] if ended else 'no end line'], '%s-setup-watch.txt' % tag,
         bool(ended) and 'TIME LIMIT' not in ended[-1], 'X', 'an end line, not at its time limit')
    a, b = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, x))) for x in ('before', 'after'))
    line('runtime/puck-textures: files (names, sizes, times) before and after the run', 'the same (%d files)' % len(a) if a and a == b else [len(a), len(b)],
         '%s-puck-textures-before.txt, -after.txt' % tag, bool(a) and a == b, 'X', 'the same lists')
    top, other, owner, _ = ready_files(logs, tag)
    line('ready pictures of the top half before the run (bodies)', sorted(top), '%s-puck-textures-before.txt' % tag, sorted(top) == NAMES, 'X', NAMES)
    line("ready pictures of the other half, and the owner's copies of it (bodies)", [sorted(other), sorted(owner)], '%s-puck-textures-before.txt' % tag,
         other <= owner, 'X', "only where the owner's copy is listed")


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
        FAILS.add('X')
    MARKED[0] += other


ORDER = 'SBKNGEX'
NAMES_OF = {'S': 'the setup', 'B': 'the baselines', 'K': "the candidate's installs", 'N': 'the control mode none', 'G': 'the second body',
            'E': 'the second entry', 'X': 'anything else (see the marked lines)'}


def table():
    head('10. The modes and the criteria (c1 the replay ended well; c2 one choice, the other teammate; c3 the game\'s own pull-out played; '
         'c4 a later press chooses again (default: also the throw); c5 the paint after the replay; c6 nothing but the puck in hand)')
    met = {}
    for m in MODES:
        got = CRIT.get(m, {})
        cells = []
        allok = True
        for c in ('c1', 'c2', 'c3', 'c4', 'c5', 'c6'):
            v = got.get(c)
            if m == 'none':
                cells.append('-')
                continue
            if not v:
                cells.append('not measured')
                allok = False
            elif False in v:
                cells.append('NO')
                allok = False
            elif None in v:
                cells.append('not measured')
                allok = False
            else:
                cells.append('yes')
        met[m] = allok and m != 'none'
        print('   | %-14s | %s | %s' % (m, ' | '.join('%s %s' % (c, x) for c, x in zip(('c1', 'c2', 'c3', 'c4', 'c5', 'c6'), cells)),
                                      'every criterion' if met[m] else ('the control: judged under N' if m == 'none' else 'not every criterion')))
    return met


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
    determined = letter in ('A', 'B', 'C', 'D')
    if not determined:
        line('the outcome', letter, '(route)', False, 'X', 'one of A to D')
    files = replies(logs, tag)
    reached = letter in ('A', 'A?')
    holder = {'text': [], 'recs': {}, 'base': (None, None, None), 'nexts': {}}
    sections = []
    if handle and reached:
        sections.append(('owner', lambda: route_owner(handle)))
    sections.append(('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))))
    sections.append(('setup', lambda: setup(logs, tag, launcher, root)))
    if reached:
        sections.append(('states', lambda: states(files)))
    sections.append(('recordings', lambda: holder.__setitem__('recs', dict((lab, Rec(files, lab)) for lab in TRIALS))))
    sections.append(('baselines', lambda: holder.__setitem__('base', baselines(holder['recs']))))
    sections.append(('modes', lambda: holder.__setitem__('nexts', modes(files, holder['recs'], holder['base']))))
    sections.append(('default', lambda: default_more(files, holder['recs'], holder['base'], holder['nexts'], holder['text'])))
    sections.append(('entry-2', lambda: entry2(files, holder['recs'], holder['base'])))
    sections.append(('pictures', lambda: pictures(files, logs, tag, holder['nexts'])))
    sections.append(('guards', lambda: guards(logs, tag)))
    for name, section in sections:
        try:
            section()
        except Exception as problem:  # the rest is still printed
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    met = {}
    try:
        met = table()
    except Exception as problem:
        line('the table of the modes', 'ERROR: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    head('11. Each trial\'s timeline and what differs from the baseline (for a person; nothing here is judged)')
    for lab in TRIALS:
        rec = holder['recs'].get(lab)
        if rec is None:
            continue
        try:
            if lab != BASE and lab != 'base2':
                differs(rec, holder['recs'].get(BASE))
            timeline(rec)
        except Exception as problem:
            print('   | %s: not printed: %s: %s' % (lab, type(problem).__name__, str(problem)[:160]))
    print()
    per = sum(1 for m in CRIT.values() for v in m.values() for x in v if x is False)
    unm = sum(1 for m in CRIT.values() for v in m.values() for x in v if x is None)
    print('lines marked !!: %d outside the per-mode criteria; %d per-mode criterion lines not met; %d per-mode criterion lines not measured (!?)' % (MARKED[0], per, unm))
    answer = next((m for m in JUDGED if met.get(m)), '-')
    if letter != 'A':
        answer = '-'
        why = "the route's outcome is %s, not A: nothing about the pull-out follows" % letter
    else:
        why = ('the first mode in the order %s that meets every criterion' % ', '.join(JUDGED)) if answer != '-' else 'no mode of %s meets every criterion' % ', '.join(JUDGED)
    groups = ''.join(x for x in ORDER if x in FAILS)
    print('described only: %s' % '; '.join('%s %s' % (m, 'meets every criterion measured' if met.get(m) else 'does not meet every criterion') for m in ('holster-first', 'cancel-first')))
    print('ANSWER: %s  %s%s' % (answer, why, ('; failing outside the criteria: ' + '; '.join(NAMES_OF[x] for x in groups)) if groups else ''))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and letter == 'A' and answer == DEFAULT_MODE and MARKED[0] == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
