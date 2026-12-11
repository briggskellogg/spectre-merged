"""Read the result files of the three-body stage 10 session (tag threebody10: the paint of the puck in hand installed by
the three-body start's own in-game setup; version 4 of the step on its default light). File-only.

usage: read-three-body-stage10.py <tag> [--logs DIR] [--root DIR]
  --root DIR  the project folder whose runtime/three-body-paint-root.js is read and whose name's length the small
              step's reply must give (default: the folder this reader lies in, one up). For rehearsals only.

Stage 10 is stage 9's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries) with one session patch for this session only (tools/pending/three-body/stage10/session.patch: stage 3's runner
change and stage 10's launcher change). With the launcher change the setup's step list holds two more steps after the
colours step and directly before the readiness step: runtime/three-body-paint-root.js (written by the launcher at every
three-body start: the project folder and the light mode as two globals) and mod/candidate/three-body-puck-paint.js
(version 4, installed with no word). The session sends the paint step only the words state, off and on (on only after
off, in the same entry); the probes take the puck out, press the puck key by its action name before every picture that
is compared (mod/probe/three-body-key-walk.js 'arm'), read the puck's materials and take pictures of the screen.
Terms: tools/pending/three-body/stage10/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader),
then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is
missing or wrong. Before the last OUTCOME line it prints the ANSWER: Y, or one letter per failing group in this order:
S setup, I the step installed by the setup, H the hand (the top half), B the other half, L the light lever, T the thrown
puck and the disc, O off and on again, E the second entry, C the pictures as numbers, X anything else; '-' when the
outcome is not A. Exit code 0 only for Y with no line marked !!.

The screen pictures (logs/shot-<tag>-*.png) are read as numbers only: two boxes on the puck and the share of strongly
coloured pixels in five hue bands in the region where the puck is held. Nothing of a picture is printed, copied or
kept. The project folder is never printed: only its length and whether the small step's folder equals it.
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
COLOUR_OF = {'alpha': 'yellow', 'beta': 'blue', 'omega': 'red'}
BCL, BCL2 = 'T_DualityPuck_BCL', 'T_DualityPuck_BCL_02'
BODY_MAT, BODY2_MAT = 'MI_DualityPuck_Body', 'MI_DualityPuck_Body_2'
COLOUR = 'Base Color + Linework'
# The light lever of the step on its default light (READ mod/candidate/three-body-puck-paint.js 141-148, version 4):
# emissive-top writes 'Emissive Color' at the body's hue times 10 on the top half and nothing at all on the other half.
VERSION = 4
HUE = {'alpha': (1, 0.9911, 0.0018), 'beta': (0, 0.557, 1), 'omega': (1, 0.0018, 0)}
STRENGTH = {'emissive': 10, 'point': 30}
MODES = {'emissive-top': (['emissive'], [])}
DEFAULT = 'emissive-top'
# The setup's step list with the launcher change (tools/pending/three-body/stage10/launcher-paint.patch): the 0-based
# step numbers the bridge writes into logs/range-setup-result.txt. MEASURED logs/range-setup-result-threebody9.txt (42
# steps): 39 the puck key, 40 the colours, 41 the readiness step; the two new steps go after the colours and directly
# before the readiness step.
KEY_STEP, COLOUR_STEP = 'mod/three-body-puck-key.js', 'mod/three-body-colours.js'
ROOT_STEP, PAINT_STEP = 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
AT = {39: KEY_STEP, 40: COLOUR_STEP, 41: ROOT_STEP, 42: PAINT_STEP, 43: READY_STEP}
# The paint step's reply at its install starts so (READ step 659; the FACTS of the session's brief).
PAINT_PREFIX = '{"step":"three-body-puck-paint","installed":true,"bodies":3,'
# The launcher's sentence with the change (launcher-paint.patch, its last hunk).
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
# Every picture that is compared with another is taken the same way (terms.md, "The pictures"): the puck away, an idle,
# the key-walk 'arm' (it presses the puck key once the puck is in hand and aimed), the take-out with TAKE_OUT seconds of
# the runner's own wait after it, the probe's read, the step's state, the key-walk state, the picture.
TAKE_OUT = 9
# The throw: a series of THROW_COUNT pictures THROW_GAP ms apart, started right before the runner's gate (listed only).
THROW_COUNT, THROW_GAP = 24, 450


def _block(label, put_away=True):
    out = [(P + 'put-away:2', 'put-away-' + label)] if put_away else []
    return out + [('idle', None), (KW + 'arm', 'arm-' + label), (P + 'take-out:%d' % TAKE_OUT, 'take-out-' + label),
                  (P + 'read', 'read-' + label), (P + 'page-2', 'read-' + label + '-page-2'),
                  (PAINT + 'state', 'paint-' + label), (KW + 'state', 'kw-' + label), (S + 'shot-%s:1' % label, 'shot-' + label)]


def _first(label, press):
    """The take-out added for a body newly in control (the first take-out of its time in control), before the compared
    ones: never compared, its picture listed only (section 9b). With or without a press of the puck key."""
    return ([('idle', None)] + ([(KW + 'arm', 'arm-' + label)] if press else []) +
            [(P + 'take-out:%d' % TAKE_OUT, 'take-out-' + label), (PAINT + 'state', 'paint-' + label), (KW + 'state', 'kw-' + label),
             (S + 'shot-%s:1' % label, 'shot-' + label)])


def _later(label):
    """A later take-out without a press (listed only, section 9b)."""
    return [(P + 'put-away:2', 'put-away-' + label)] + _first(label, False)


def _plan():
    """The stage list (terms.md, "The stage list"). c1 = the body in control at the start, c2 = the body the gate's
    throw puts in control; -2 = the next body after an odd number of presses in that body, -1 after an even number (the
    next body when the puck first came out there). Each compared picture after its own press, in a take-out that is not
    the first of its body's time in control: each time a body newly comes into control (entry 1, after the gate, entry
    2) one take-out comes first whose picture is listed only (CAUSES)."""
    p = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
         (PAINT + 'state', 'paint-entry-1')]
    # 1. c1: the first take-out, no press (listed); then the step as the setup installed it (no word sent), both next bodies
    p += _first('c1-first-nopress', False)
    p += _block('c1-paint-2') + _block('c1-paint-1')
    # 2. off, the game's look for both next bodies
    p += [(PAINT + 'off:1', 'off-c1'), (PAINT + 'state', 'paint-ended-c1'), (P + 'read', 'read-c1-off-now'), (P + 'page-2', 'read-c1-off-now-page-2')]
    p += _block('c1-off-2') + _block('c1-off-1')
    # 3. on again (the same entry), both next bodies
    p += [(PAINT + 'on:2', 'on-c1'), (PAINT + 'state', 'paint-on-c1'), (P + 'read', 'read-c1-on-now'), (P + 'page-2', 'read-c1-on-now-page-2')]
    p += _block('c1-on-2') + _block('c1-on-1')
    # 4. the gate with the step on, the probe watching, a series of pictures from right before it
    p += [(P + 'put-away:4', 'put-away-gate'), ('idle', None), (KW + 'state', 'kw-before-gate'), (P + 'watch', 'watch'),
          (S + 'series-%d-%d-throw' % (THROW_COUNT, THROW_GAP), 'series-throw'), ('gate', None), ('idle', None),
          (P + 'watched', 'watched'), (P + 'page-2', 'watched-page-2'), (PAINT + 'state', 'paint-after-gate'),
          (F, 'facts-after-gate'), (KW + 'state', 'key-after-gate'), (CR + 'state', 'colours-after-gate')]
    # 5. c2: the first take-out, with a press (listed); then the step on, both next bodies; then off, both next bodies.
    # The press of the first take-out moves the next body once, so here the -1 pictures come before the -2 ones, the
    # pictures after off in the same order as those with the step on.
    p += _first('c2-first-press', True)
    p += _block('c2-paint-1') + _block('c2-paint-2')
    p += [(PAINT + 'off:1', 'off-c2'), (PAINT + 'state', 'paint-ended-c2'), (P + 'read', 'read-c2-off-now'), (P + 'page-2', 'read-c2-off-now-page-2')]
    p += _block('c2-off-1') + _block('c2-off-2')
    p += [(P + 'put-away:2', 'put-away-end-1'), (S + 'state', 'shots-1'), (P + 'dispose', 'dispose-1'), (KW + 'state', 'key-end-1'),
          ('threebody', None), ('leave', None), ('reenter', None)]
    # 6. the second entry: the setup installs the step again (no word sent); the first take-out, no press (listed); one
    # next body; then a later take-out without a press (listed)
    p += [(F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (PAINT + 'state', 'paint-entry-2')]
    p += _first('e2-first-nopress', False)
    p += _block('e2-c1-paint-2')
    p += _later('e2-later-nopress')
    p += [(P + 'put-away:2', 'put-away-end-2'), (S + 'state', 'shots-2'), (P + 'dispose', 'dispose-2'), ('threebody', None), ('leave', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
# The pictures in the order they are asked (a series' pictures are labelled '<label> <n>'); the runner moves them to
# logs/shot-<tag>-<nnn>.png in the order written.
SHOTS = []
for _s, _role in PLAN:
    if _s.startswith(S + 'shot-'):
        SHOTS.append(_s.split(':')[2][len('shot-'):])
    elif _s.startswith(S + 'series-'):
        _w = _s.split(':')[2]
        SHOTS += ['%s %d' % (_w.split('-', 3)[3], k) for k in range(int(_w.split('-')[1]))]
SINGLES = [x for x in SHOTS if ' ' not in x]
THROW_LABELS = ['throw %d' % k for k in range(THROW_COUNT)]
# The states with the step on and the puck in hand (all on the default light): H, B and L.
PAINTED = ['c1-paint-2', 'c1-paint-1', 'c1-on-2', 'c1-on-1', 'c2-paint-2', 'c2-paint-1', 'e2-c1-paint-2']
OFFS = ['c1-off-2', 'c1-off-1', 'c2-off-2', 'c2-off-1']
# Each single picture with the step on and the picture of the game's look (after off, the same entry) with the same body
# in control and the same next body, taken the same way and in the same order (2 before 1).
PARTNER = {'c1-paint-2': 'c1-off-2', 'c1-paint-1': 'c1-off-1', 'c1-on-2': 'c1-off-2', 'c1-on-1': 'c1-off-1',
           'c2-paint-2': 'c2-off-2', 'c2-paint-1': 'c2-off-1', 'e2-c1-paint-2': 'c1-off-2'}
# Every picture that takes part in a comparison (C, O).
COMPARED = PAINTED + OFFS
# The pictures listed only, to tell apart what ends the game's arcs across the puck (section 9b, never judged):
# label: (the first take-out of its body's time in control, a press in it) as planned.
CAUSES = {'c1-first-nopress': (True, False), 'c2-first-press': (True, True), 'e2-first-nopress': (True, False), 'e2-later-nopress': (False, False)}
assert sorted(COMPARED + list(CAUSES)) == sorted(SINGLES) and sorted(PARTNER) == sorted(PAINTED)
# The game's settled look, MEASURED with numbers() below on threebody9's pictures 002 (c1-game-2: alpha in control, omega
# next) and 047 (e2-c2-game-2: beta in control, alpha next), both taken after a press of the puck key in their take-out:
# [top box mean, other box mean]. The pictures after off must stay within OTHER_TOL of the one for their body in control
# (letter O). MEASURED with the same routine: threebody9's settled pictures of the game's look differ from these by 6.3
# (top) and 3.5 (other) at most (002, 043, 044, 047 among themselves); the pictures with the game's arcs 001 and 046
# differ by 43.1 (001, top, against 002) and 52.9 (046, other, against 047).
REF = {'alpha': {'from': 'threebody9 002 (c1-game-2)', 'top': [89.8, 109.3, 83.9], 'other': [49.3, 71.3, 54.9]},
       'beta': {'from': 'threebody9 047 (e2-c2-game-2)', 'top': [84.1, 108.7, 86.0], 'other': [45.8, 71.3, 56.6]}}
# A compared picture must come at least SETTLE_S seconds after the reply of the take-out that brought the puck out (from
# the transcript's own lines, the round trips in them), with a press of the puck key in that take-out. MEASURED in
# logs/hands-off-threebody9.txt: the four pictures with the game's arcs (001, 041, 045, 046) were the only single
# pictures with no press in their take-out, taken 6.04 to 6.75 s after the take-out's reply; the 43 without arcs had a
# press, 6.06 to 40.20 s after the take-out's reply and 5.42 to 39.57 s after the press. So time alone did not tell them
# apart (004: 6.06 s, a press, no arcs); the press is required and the wait is the longest arc picture's 6.75 s plus a
# third (chosen, not measured). The checker, with this reader's earlier routine (the seconds as takeouts() counts them)
# on the same transcript: arcs 5.97 to 6.75 s, settled
# singles 6.17 (004) to 13.58 s. The four arcs pictures are also exactly the first take-out of a body newly in control,
# so the press and the first take-out are not told apart there; that a first take-out has settled at 9 s is NOT measured.
# Therefore every compared picture must also come from a take-out that is not the first of its body's time in control
# (at least MIN_EARLIER take-outs before it since the session's start, the gate or the re-entry), judged from the
# transcript by takeouts() below: the three properties every settled single picture of threebody9 had.
SETTLE_S = 9.0
MIN_EARLIER = 1
# Which key-walk 'state' follows each 'arm' of a compared picture (its record of the press; judged under H).
ARM_READ = [('arm-' + x, 'kw-' + x) for x in COMPARED]

# ---- the pictures as numbers; every picture is 1280 by 720 (as stage 9, unchanged).
SIZE = (1280, 720)
TOP_BOX = (215, 265, 500, 540)
OTHER_BOX = (380, 420, 590, 630)
BODY_HUE = {'alpha': 51.0, 'beta': 209.0, 'omega': 359.0}
HUE_TOL = 20.0
TOP_SAT = 0.5
OTHER_TOL = 42.4
REGION = (0.10, 0.60, 0.55, 1.0)
BANDS = [('red', 340, 20), ('orange', 20, 40), ('yellow', 40, 75), ('olive', 75, 160), ('blue', 175, 255)]
BODY_BANDS = ('yellow', 'blue', 'red')
RISE = 3.0

FAILS = set()
MARKED = [0]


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


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where, ok=True, letter=None, wanted=None):
    mark = '  ' if ok else '!!'
    if not ok:
        MARKED[0] += 1
        if letter:
            FAILS.add(letter)
    print('%s | %s | %s | %s%s' % (mark, reading, show(value), where, '' if ok or wanted is None else '  (wanted: %s)' % wanted))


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
            with open(p, encoding='utf-8-sig') as handle:
                data = json.load(handle)
        except (OSError, ValueError) as problem:
            data = {'error': 'ERROR: not readable as JSON: %s' % problem}
        out[int(h.group(1))] = {'name': os.path.basename(p), 'base-word': h.group(2), 'data': data}
    return out


def at(files, role):
    f = files.get(NUMBERS[role])
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def name_of(i):
    return NAMES[i] if isinstance(i, int) and not isinstance(i, bool) and 0 <= i < 3 else None


def short(p):
    return None if p is None else str(p).split('.')[-1].split(':')[-1]


def same4(a, b):
    return (isinstance(a, list) and isinstance(b, list) and len(a) == 4 and len(b) == 4 and
            all(isinstance(x, (int, float)) and isinstance(y, (int, float)) and abs(x - y) <= 1e-3 + 1e-4 * abs(y) for x, y in zip(a, b)))


def want_light(lever, body, before):
    s, h = STRENGTH[lever], HUE[body]
    alpha = before[3] if isinstance(before, list) and len(before) == 4 else 1
    return [h[0] * s, h[1] * s, h[2] * s, alpha]


def folder_of(root):
    """The project folder as the launcher's small step spells it: forward slashes, no slash at the end."""
    return root.replace('\\', '/').rstrip('/')


# ---------------------------------------------------------------- the ready folder (the command's lists)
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
def numbering(logs, tag, files):
    head("1. The session's stage list and the replies at their numbers")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    line('the whole stage list', 'as PLAN' if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'X', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'X')
    missing = [n for n in sorted(EXPECTED) if n not in files]
    line('script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'X', 'none')
    errors = [[n, f['data'].get('error')] for n, f in sorted(files.items()) if isinstance(f['data'], dict) and f['data'].get('error')]
    notobj = [n for n, f in sorted(files.items()) if not isinstance(f['data'], dict)]
    line('replies with an error field or not an object', errors + notobj or 'none', 'feel-%s-script-<n>-*.json' % tag, not errors and not notobj, 'X', 'none')
    big = [[n, len(json.dumps(f['data'], separators=(',', ':')))] for n, f in sorted(files.items())
           if EXPECTED.get(n, ('',))[0] == 'three-body-puck-paint' and len(json.dumps(f['data'], separators=(',', ':'))) >= 7000]
    line("the step's replies under 7,000 bytes", big or 'yes', 'feel-%s-script-<n>-three-body-puck-paint-*.json' % tag, not big, 'X', 'every one')
    return text


def stage_time(text, stage, word):
    """Milliseconds from the transcript's 'stage:' line of a stage to its 'answered' line (the round trip in it)."""
    start = None
    for l in text:
        if l.endswith('stage: ' + stage):
            start = clock(l)
        elif start is not None and ('(%s) answered' % word) in l and 'three-body-puck-paint.js' in l:
            end = clock(l)
            return None if end is None else (end - start) % 86400000
    return None


def clock(l):
    h = re.match(r'\[(\d\d):(\d\d):(\d\d)\.(\d{3})\]', l)
    return None if not h else ((int(h.group(1)) * 60 + int(h.group(2))) * 60 + int(h.group(3))) * 1000 + int(h.group(4))


# ---------------------------------------------------------------- 2. the setup (S): launcher lines, result files, the small step
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')


def rows_of(lines):
    rows = [r for r in (SETUP_ROWS.match(l) for l in lines) if r]
    final = {}
    for r in rows:
        final[int(r.group(1))] = r
    return rows, final


def entry_copies(logs, tag):
    """The watcher's copies of logs/range-setup-result.txt, grouped by range entry: a copy whose earlier copy is a start
    of it belongs to the same entry (the setup appends while a step waits). [(names, final text lines), ...]."""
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
    head('2. The setup: 44 steps at both entries, the small step and the paint step ok (launcher lines, the result files)')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS, STEPS], 'S',
         '[%d, %d]: two entries of %d steps each' % (STEPS, STEPS, STEPS))
    line("launcher: the changed sentence at each entry (the patched launcher ran)", [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == 2 and all(SENTENCE in l for l in loaded), 'S', '[true, true]')
    missing_pics = [l[:160] for l in launcher if l.startswith('Three bodies: no puck picture for')]
    line('launcher: bodies without a puck picture', missing_pics or 'none', lname, not missing_pics, 'X', 'none')
    folder = folder_of(root)
    runner_copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    groups = entry_copies(logs, tag)
    line("the setup watch: range entries found in its copies (copies per entry)", [len(g[0]) for g in groups] or 'none',
         'range-setup-result-%s-entry-<n>.txt' % tag, len(groups) == 2, 'S', 'two entries')
    if groups:
        last = groups[-1][1].decode('utf-8', 'replace').splitlines()
        line("the runner's copy is the last entry's final copy", runner_copy == last if runner_copy else 'the runner\'s copy MISSING',
             'range-setup-result-%s.txt' % tag, bool(runner_copy) and runner_copy == last, 'S', 'byte for byte the same lines')
    entries = [('entry %d' % (i + 1), g[1].decode('utf-8', 'replace').splitlines(), ', '.join(g[0])) for i, g in enumerate(groups[:2])]
    if len(entries) < 2:
        entries.append(('the last entry (the runner\'s copy)', runner_copy, 'range-setup-result-%s.txt' % tag))
    for label, lines, name in entries:
        if not lines:
            line('%s: the result file' % label, 'MISSING', name, False, 'S', 'the setup\'s result file')
            continue
        rows, final = rows_of(lines)
        line('%s: distinct step numbers (lines in all)' % label, [len(final), len(rows)], name, len(final) == STEPS and sorted(final) == list(range(STEPS)), 'S',
             '%d distinct steps, 0 to %d' % (STEPS, STEPS - 1))
        for n, target in sorted(AT.items()):
            r = final.get(n)
            line('%s: step %d (target, last result)' % (label, n), [r.group(3), r.group(4)] if r else 'MISSING', name,
                 bool(r) and [r.group(3), r.group(4)] == [target, 'ok'], 'S', [target, 'ok'])
        tries = [[r.group(1), r.group(3), r.group(4), r.group(5)[:80]] for r in rows if int(r.group(1)) in (41, 42) and final[int(r.group(1))] is not r]
        line('%s: steps 41 and 42: earlier tries before the last (flag 1 allows them)' % label, tries or 'none', name)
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
        line("%s: step 41: the folder's length in the reply against the project folder's" % label, [n, len(folder)], name,
             isinstance(n, int) and not isinstance(n, bool) and n == len(folder), 'S', 'the two numbers equal')
        r = final.get(42)
        reply = r.group(5) if r else ''
        line('%s: step 42 reply starts as the step\'s install reply' % label, reply.startswith(PAINT_PREFIX) if reply else 'MISSING', name,
             reply.startswith(PAINT_PREFIX), 'S', PAINT_PREFIX)
        line('%s: step 42 reply length (bytes)' % label, len(reply.encode('utf-8')), name, len(reply.encode('utf-8')) < 7000, 'X', 'under 7,000')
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
             '["three-body-paint-root", "%s", "emissive", "", "three-body-paint-light", %d, 0]' % (DEFAULT, VERSION))
        line('%s: step 42 (disposed earlier, textures found, loaded per body, in control, next)' % label,
             [d.get('disposed-earlier'), d.get('textures'), d.get('loaded'), name_of(d.get('in-control')), name_of(d.get('next'))], name)
        r = final.get(39)
        if r:
            try:
                key = json.loads(r.group(5))
            except ValueError:
                key = {}
            att = key.get('attached') if isinstance(key, dict) else None
            line('%s: step 39 (installed at the top of the reply, machines attached)' % label,
                 [key.get('installed') if isinstance(key, dict) else None, len(att) if isinstance(att, list) else None], name,
                 isinstance(key, dict) and key.get('installed') is True and isinstance(att, list) and len(att) == 6, 'S', '[true, 6]')
    # The small step's file as the launcher wrote it (read, never printed): its folder against the project folder.
    path = os.path.join(root, 'runtime', 'three-body-paint-root.js')
    exists = os.path.isfile(path)
    line('runtime/three-body-paint-root.js after the run', 'there' if exists else 'MISSING', 'runtime/three-body-paint-root.js', exists, 'S', 'there')
    if not exists:
        return
    mark = os.path.join(logs, '%s-settings-before.txt' % tag)
    fresh = os.path.isfile(mark) and os.path.getmtime(path) > os.path.getmtime(mark)
    line('runtime/three-body-paint-root.js written during the run', fresh, 'runtime/three-body-paint-root.js and %s-settings-before.txt' % tag, fresh, 'S',
         'written after the list of the start')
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
    line("its folder, decoded, against the project folder (equal; equal letter for letter; the two lengths)",
         [same, decoded == folder, len(decoded) if decoded is not None else None, len(folder)], 'runtime/three-body-paint-root.js', same, 'S',
         'equal (Windows does not tell letter case apart), the two lengths equal')
    lights = re.findall(r"global\.threeBodyPaintLight='([a-z-]+)';", text)
    line('its light mode', lights or 'MISSING', 'runtime/three-body-paint-root.js', lights == [DEFAULT], 'S', [DEFAULT])
    line("it answers 'Aux' outside the world", "if(typeof GWorld==='undefined')return 'Aux';" in text, 'runtime/three-body-paint-root.js',
         "if(typeof GWorld==='undefined')return 'Aux';" in text, 'S', 'true')


# ---------------------------------------------------------------- 3. the two three-body steps of before, at each entry
def states(files):
    head('3. The two earlier setup steps at each entry (key-walk and colour-read state words)')
    for e in (1, 2):
        k, c = at(files, 'key-state-%d' % e), at(files, 'colours-state-%d' % e)
        step = k.get('step') if k else None
        v = [step.get(x) for x in ('installed', 'active', 'world-current')] if isinstance(step, dict) else 'MISSING'
        line('entry %d: puck key installed, active, world-current' % e, v, where('key-state-%d' % e, 'step'), v == [True, True, True], 'S', '[true, true, true]')
        st = c.get('state') if c else None
        v = [st.get('installed'), st.get('active'), st.get('version')] if isinstance(st, dict) else 'MISSING'
        line('entry %d: colour step installed, active, version' % e, v, where('colours-state-%d' % e, 'state'), v == [True, True, 2], 'S', '[true, true, 2]')


# ---------------------------------------------------------------- the probe's read of the puck in hand
def materials_of(files, role, page_role):
    mats = {}
    for r in (role, page_role):
        d = at(files, r)
        if d and isinstance(d.get('materials'), dict):
            mats.update(d['materials'])
    return mats


def colours_up(mats, path, depth=0):
    d = mats.get(path)
    if not isinstance(d, dict) or depth > 10:
        return []
    own = [(path, t[1]) for t in d.get('textures') or [] if isinstance(t, list) and len(t) > 1 and t[0] == COLOUR]
    return own + (colours_up(mats, d.get('parent'), depth + 1) if d.get('parent') else [])


def slot_rows(files, role, page_role):
    d = at(files, role)
    hand = ((d or {}).get('subjects') or {}).get('hand') or {}
    mats = materials_of(files, role, page_role)
    rows = []
    for mesh in hand.get('meshes') or []:
        for p in mesh.get('slots') or []:
            m = mats.get(p) or {}
            up = colours_up(mats, p)
            game = next((short(t) for _, t in up if str(short(t)).startswith('T_DualityPuck_')), None)
            shown = short(up[0][1]) if up else None
            size = None
            for t in (m.get('textures') or []):
                if isinstance(t, list) and len(t) > 3 and t[0] == COLOUR:
                    size = [t[2], t[3]]
            rows.append({'material': short(p), 'class': m.get('class'), 'parent': short(m.get('parent')), 'shows': shown, 'game': game,
                         'own-size': size, 'scalars': m.get('scalars'), 'vectors': [v[0] for v in m.get('vectors') or [] if isinstance(v, list) and v]})
    return rows, hand.get('in-hand'), hand.get('throw-state')


def by_game(rows):
    return dict((r['game'], r) for r in rows if r['game'] in (BCL, BCL2))


def present(d):
    """The step's state reply says it is there: its report (installed true), not {present: false}."""
    return isinstance(d, dict) and d.get('present') is not False and d.get('installed') is True and d.get('step') == 'three-body-puck-paint'


def pictures_held(d, owner, letter, label, where_):
    """The pictures per body in a reply's report: the top half loaded, held, none lost, 2048 by 2048, no error; the other
    half absent or not loaded with no error, unless the owner's copy is in ready."""
    per = (d or {}).get('bodies') or {}
    for b in NAMES:
        pics = dict((p.get('texture'), p) for p in (per.get(b) or {}).get('pictures') or [] if isinstance(p, dict))
        top, other = pics.get(BCL) or {}, pics.get(BCL2)
        v = [top.get('loaded'), top.get('held'), top.get('lost'), top.get('width'), top.get('height'), top.get('error')]
        line('%s: %s: the top half\'s picture (loaded, held, lost, width, height, error)' % (label, b), v, where_, v == [True, True, 0, 2048, 2048, None],
             letter, '[true, true, 0, 2048, 2048, null]')
        if b in owner:
            ok = isinstance(other, dict) and [other.get('loaded'), other.get('held'), other.get('lost')] == [True, True, 0]
            wanted = 'loaded and held (an owner\'s copy is in ready)'
        else:
            ok = other is None or (other.get('loaded') is False and other.get('error') is None)
            wanted = 'absent, or not loaded with no error (no owner\'s copy in ready)'
        line('%s: %s: the other half\'s picture (optional, loaded, held, error)' % (label, b),
             [other.get('optional'), other.get('loaded'), other.get('held'), other.get('error')] if isinstance(other, dict) else 'not listed', where_, ok, letter, wanted)


# ---------------------------------------------------------------- 4. the step installed by the setup (I)
def install(files, owner):
    head('4. The step as the setup left it, before any word was sent to it (entry 1), and once the puck is in hand')
    d = at(files, 'paint-entry-1')
    if d is None:
        line('the step at entry 1', 'MISSING', where('paint-entry-1'), False, 'I')
        return
    rl = d.get('light') or {}
    v = [present(d), d.get('active'), d.get('version'), d.get('folder-source'), d.get('ended-why')]
    line('entry 1, before any word: present, active, version, folder source, ended why', v, where('paint-entry-1'),
         v == [True, True, VERSION, 'three-body-paint-root', None], 'I', '[true, true, %d, "three-body-paint-root", null]' % VERSION)
    v = [rl.get('mode'), rl.get('top'), rl.get('other'), rl.get('source')]
    line('entry 1: the light (mode, top, other, source)', v, where('paint-entry-1', 'light'), v == [DEFAULT, 'emissive', '', 'three-body-paint-light'], 'I',
         '["%s", "emissive", "", "three-body-paint-light"] (taken from the global the small step set)' % DEFAULT)
    errs = d.get('errors') or {}
    line('entry 1: errors (count, last)', [errs.get('count'), errs.get('last')], where('paint-entry-1', 'errors'), errs.get('count') == 0, 'I', '[0, []]')
    # Before the puck is in hand: listed (what the state shows then).
    per = d.get('bodies') or {}
    line('entry 1, the puck away: the pictures per body (texture, loaded, held) [listed]',
         dict((b, [[p.get('texture'), p.get('loaded'), p.get('held')] for p in (per.get(b) or {}).get('pictures') or []]) for b in NAMES), where('paint-entry-1', 'bodies'))
    line('entry 1, the puck away: slot rows, counts [listed]', [len(d.get('slots') or []), d.get('counts')], where('paint-entry-1', 'slots'))
    line('entry 1: in control, next, the puck key present [listed]', [name_of(d.get('in-control')), name_of(d.get('next')), (d.get('puck-key') or {}).get('present')],
         where('paint-entry-1'))
    # Once the puck is in hand (the first picture's state): every body's top-half picture loaded.
    first = at(files, 'paint-c1-paint-2')
    if first is None:
        line('the first state with the puck in hand', 'MISSING', where('paint-c1-paint-2'), False, 'I')
        return
    pictures_held(first, owner, 'I', 'the puck in hand (c1-paint-2)', where('paint-c1-paint-2', 'bodies'))


# ---------------------------------------------------------------- 5. the hand: the top half (H), the other half (B), the light (L)
def kw_now(files, role):
    d = at(files, role)
    return (d or {}).get('now') or {}


def hand_rows(d):
    rows = [s for s in (d or {}).get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand']
    return rows, [s for s in rows if s.get('texture') == BCL], [s for s in rows if s.get('texture') == BCL2]


def hand(files, owner):
    head("5. The hand, every state with the step on (the default light): the top half (H), the other half (B), the light's lever (L)")
    shown = {}
    for label in PAINTED:
        role = 'paint-' + label
        d = at(files, role)
        if d is None:
            line('%s: the step\'s state' % label, 'MISSING', where(role), False, 'H')
            continue
        nxt, ctl = d.get('next'), d.get('in-control')
        want = name_of(nxt)
        line('%s: present, active, in control, next' % label, [present(d), d.get('active'), name_of(ctl), want], where(role),
             present(d) and d.get('active') is True and want is not None and nxt != ctl, 'H', '[true, true, a body, another body]')
        rows, top, other = hand_rows(d)
        line('%s: hand rows (texture)' % label, [s.get('texture') for s in rows] or 'none', where(role, 'slots'),
             len(rows) == 2 and len(top) == 1 and len(other) == 1, 'H', 'two rows, one per colour texture')
        t = top[0] if top else {}
        line('%s: top half (shows, paint, reads back, in slot, parent, route, not taken)' % label,
             [t.get('shows'), t.get('paint'), t.get('reads-back'), t.get('in-slot'), t.get('parent'), t.get('route'), t.get('not-taken')], where(role, 'slots'),
             want is not None and t.get('shows') == want and t.get('paint') is True and t.get('reads-back') is True and t.get('in-slot') is True
             and t.get('parent') == BODY_MAT and t.get('not-taken') is False, 'H',
             '["%s", true, true, true, "%s", a route, false]' % (want, BODY_MAT))
        o = other[0] if other else {}
        if want not in owner:
            # On the default light the step has not touched the other half: no paint, no light, no lever values, and no
            # instance of the step's (no route, no parent, no entries of its own listed).
            line('%s: other half untouched (paint, light, lever values, route, parent, own, not taken)' % label,
                 [o.get('paint'), o.get('light'), [k for k in ('emissive', 'point', 'light-skipped') if k in o], o.get('route'), o.get('parent'), o.get('own'),
                  o.get('not-taken')], where(role, 'slots'),
                 bool(o) and o.get('paint') is False and o.get('light') == '' and not [k for k in ('emissive', 'point', 'light-skipped') if k in o]
                 and o.get('route') is None and 'parent' not in o and 'own' not in o and o.get('not-taken') is False, 'B',
                 '[false, "", [], null, absent, absent, false] (nothing of the step\'s on that half)')
        else:
            line('%s: other half (paint, in slot, parent) with the owner\'s copy' % label, [o.get('paint'), o.get('in-slot'), o.get('parent')], where(role, 'slots'),
                 bool(o) and o.get('paint') is True and o.get('in-slot') is True and o.get('parent') == BODY2_MAT and o.get('not-taken') is False, 'B',
                 'painted, in its slot over %s' % BODY2_MAT)
        sl = d.get('light') or {}
        v = [sl.get('mode'), sl.get('top'), sl.get('other'), sl.get('source')]
        line('%s: the light (mode, top, other, source)' % label, v, where(role, 'light'), v == [DEFAULT, 'emissive', '', 'three-body-paint-light'], 'L',
             [DEFAULT, 'emissive', '', 'three-body-paint-light'])
        for s in rows:
            levers = MODES[DEFAULT][0] if s.get('texture') == BCL else MODES[DEFAULT][1] if s.get('texture') == BCL2 else None
            got = s.get('light')
            vals = dict((k, s.get(k)) for k in ('emissive', 'point') if k in s)
            ok = levers is not None and got == '+'.join(levers) and 'light-skipped' not in s and sorted(vals) == sorted(levers)
            for k in levers or []:
                v = vals.get(k)
                ok = ok and isinstance(v, list) and len(v) == 2 and want is not None and same4(v[1], want_light(k, want, v[0]))
            if levers:
                ok = ok and s.get('reads-back') is True
            line('%s: %s levers (written; per lever [before, now]; skipped)' % (label, s.get('texture')), [got, vals, s.get('light-skipped')], where(role, 'slots'),
                 ok, 'L', '"%s", each now = the hue of %s times its strength, read back' % ('+'.join(levers or []), want))
        per = d.get('bodies') or {}
        held = dict((b, [[p.get('texture'), p.get('loaded'), p.get('held'), p.get('lost')] for p in (per.get(b) or {}).get('pictures') or []]) for b in NAMES)
        line('%s: the top half\'s picture per body (texture, loaded, held, lost)' % label, held, where(role, 'bodies'),
             all(any(x[0] == BCL and x[1] is True and x[2] is True and x[3] == 0 for x in v) for v in held.values()), 'H',
             'loaded and held for each body, none lost')
        errs = d.get('errors') or {}
        line('%s: errors (count, last)' % label, [errs.get('count'), errs.get('last')], where(role, 'errors'), errs.get('count') == 0, 'H', '[0, []]')
        line('%s: rows of the hand (texture, painted, written again, own entries)' % label,
             [[s.get('texture'), s.get('applied'), s.get('reapplied'), s.get('own')] for s in rows] or 'none', where(role, 'slots'))
        now = kw_now(files, 'kw-' + label)
        line('%s: key-walk at the picture: in control, next, puck in hand, throw state' % label,
             [name_of(now.get('in-control-index')), name_of(now.get('next-index')), now.get('puck-in-hand'), now.get('throw-state')],
             where('kw-' + label, 'now'),
             now.get('next-index') == nxt and now.get('in-control-index') == ctl and now.get('puck-in-hand') is True, 'H',
             'the same bodies as the step\'s state, the puck in hand')
        shown[label] = want
    for role, kw in ARM_READ:
        a = at(files, role)
        run = (a or {}).get('run') or {}
        k = at(files, kw)
        seqs = [s for s in (k or {}).get('sequences') or [] if isinstance(s, dict) and s.get('name') == 'arm']
        last = seqs[-1] if seqs else {}
        recs = dict((r.get('name'), r) for r in last.get('records') or [] if isinstance(r, dict))
        before = (recs.get('armed') or {}).get('next-index')
        after = (recs.get('after-arm') or {}).get('next-index')
        line('%s: started; pressed; next before, after the press' % role,
             [run.get('started'), (last.get('findings') or {}).get('pressed'), name_of(before), name_of(after)], where(role, 'run') + ' and ' + where(kw, 'sequences'),
             run.get('started') is True and (last.get('findings') or {}).get('pressed') is True and before is not None and after is not None and before != after,
             'H', '[true, true, one body, the other]')
    c1 = [shown.get('c1-paint-2'), shown.get('c1-paint-1')]
    c2 = [shown.get('c2-paint-2'), shown.get('c2-paint-1')]
    line('first body in control: the two bodies the key offered, shown', c1, where('paint-c1-paint-2') + ', ' + where('paint-c1-paint-1'),
         None not in c1 and c1[0] != c1[1], 'H', 'two different bodies')
    line('second body in control: the two bodies the key offered, shown', c2, where('paint-c2-paint-2') + ', ' + where('paint-c2-paint-1'),
         None not in c2 and c2[0] != c2[1], 'H', 'two different bodies')
    line('every body shown on the puck in hand at least once', sorted(set(x for x in shown.values() if x)), 'the states above',
         sorted(set(x for x in shown.values() if x)) == sorted(NAMES), 'H', NAMES)


def reads_on(files, owner):
    head("5b. The probe's reads with the step on (what the hand slots hold: the instance, its parent, its own entries)")
    for label in PAINTED:
        role = 'read-' + label
        rows, inhand, throw_state = slot_rows(files, role, role + '-page-2')
        line('%s: puck in hand, throw state' % role, [inhand, throw_state], where(role, 'subjects.hand'), inhand is True, 'X', '[true, "Targeting"]')
        g = by_game(rows)
        t, o = g.get(BCL) or {}, g.get(BCL2) or {}
        line('%s: top half (material, class, parent, shows, own size)' % role,
             [t.get('material'), t.get('class'), t.get('parent'), t.get('shows'), t.get('own-size')], where(role, 'materials'),
             t.get('class') == 'UMaterialInstanceDynamic' and t.get('parent') == BODY_MAT and t.get('shows') not in (None, BCL, BCL2)
             and t.get('own-size') == [2048, 2048], 'H',
             'a dynamic instance over %s showing a picture of ours (not %s), 2048 by 2048' % (BODY_MAT, BCL))
        nxt = name_of((at(files, 'paint-' + label) or {}).get('next'))
        if nxt in owner:
            ok, wanted = o.get('shows') not in (None, BCL, BCL2), 'a picture of ours (an owner\'s copy)'
        else:
            ok = o.get('shows') == BCL2 and ((o.get('material') == BODY2_MAT and o.get('class') == 'UMaterialInstanceConstant') or
                                             (o.get('class') == 'UMaterialInstanceDynamic' and o.get('parent') == BODY2_MAT))
            wanted = '%s (the game\'s): %s itself or a dynamic instance over it' % (BCL2, BODY2_MAT)
        line('%s: other half (material, class, parent, shows)' % role, [o.get('material'), o.get('class'), o.get('parent'), o.get('shows')],
             where(role, 'materials'), bool(o) and ok, 'B', wanted)


# ---------------------------------------------------------------- 6. the thrown puck and the disc (as stage 9)
def watch_slots(w, mats, part):
    s = (w.get('subjects') or {}).get(part)
    if not s:
        return None
    sub = s.get('settled') or {}
    out = []
    for mesh in sub.get('meshes') or []:
        for p in mesh.get('slots') or []:
            up = colours_up(mats, p)
            game = next((short(t) for _, t in up if str(short(t)).startswith('T_DualityPuck_')), None)
            out.append({'material': short(p), 'parent': short((mats.get(p) or {}).get('parent')), 'shows': short(up[0][1]) if up else None, 'game': game})
    return out


def throw(files, owner):
    head('6. The thrown puck and the disc with the step on (the runner\'s gate throws; the probe watches)')
    k = kw_now(files, 'key-after-gate')
    body = name_of(k.get('in-control-index'))
    line('after the gate: the body in control (the body the puck moved)', body, where('key-after-gate', 'now.in-control-index'), body is not None, 'T', 'a body')
    before = kw_now(files, 'kw-before-gate')
    line('before the gate: in control, next, puck in hand', [name_of(before.get('in-control-index')), name_of(before.get('next-index')), before.get('puck-in-hand')],
         where('kw-before-gate', 'now'), before.get('puck-in-hand') is False, 'X', 'the puck away (the gate takes it out)')
    st = (at(files, 'kw-before-gate') or {}).get('state') or {}
    line('before the gate: no key-walk sequence running', st.get('running'), where('kw-before-gate', 'state.running'), st.get('running') is False, 'X', 'false')
    d = at(files, 'paint-after-gate')
    if d is None:
        line("the step's state after the gate", 'MISSING', where('paint-after-gate'), False, 'T')
    else:
        ch = d.get('changes') or {}
        last = [c for c in ch.get('last') or [] if isinstance(c, dict)]
        line('changes (total, listed)', [ch.get('total'), len(last)], where('paint-after-gate', 'changes'))
        for part in ('flight', 'disc'):
            rows = [[c.get('slot'), c.get('texture'), c.get('from'), c.get('to'), c.get('paint'), c.get('light')] for c in last if c.get('part') == part]
            want_top = '+'.join(x for x in MODES[DEFAULT][0] if not (part == 'disc' and x == 'emissive'))
            want_other = '+'.join(x for x in MODES[DEFAULT][1] if not (part == 'disc' and x == 'emissive'))
            top = [r for r in rows if r[1] == BCL and r[3] == body and r[4] is True]
            top_wrong = [r for r in top if (r[5] or '') != want_top]
            other_wrong = [r for r in rows if r[1] == BCL2 and ((r[4] is True and body not in owner) or (r[5] or '') not in ('', want_other))]
            ok = body is not None and len(top) >= 1 and not top_wrong and not other_wrong
            line('%s: changes (slot, texture, from, to, paint, light)' % part, rows or 'none listed', where('paint-after-gate', 'changes.last'), ok, 'T',
                 'the top half painted %s with the light "%s"; the other half %s, no light%s' % (
                     body, want_top, 'painted (an owner\'s copy)' if body in owner else 'never painted',
                     '' if len(last) >= (ch.get('total') or 0) else ' (NOTE: earlier changes were dropped from the list)'))
        errs = d.get('errors') or {}
        bad = [e for e in errs.get('last') or [] if re.match(r'(paint|instance|give back) (flight|disc)', str(e))]
        line('errors of the thrown puck or the disc', bad or 'none', where('paint-after-gate', 'errors.last'), not bad, 'T', 'none')
        line('errors (count, last)', [errs.get('count'), errs.get('last')], where('paint-after-gate', 'errors'), errs.get('count') == 0, 'T', '[0, []]')
        line('counts', d.get('counts'), where('paint-after-gate', 'counts'))
        line('active after the gate', d.get('active'), where('paint-after-gate', 'active'), d.get('active') is True, 'T', 'true')
    w = at(files, 'watched')
    if w is None:
        line('the watch of the throw', 'MISSING', where('watched'), False, 'T')
        return
    mats = materials_of(files, 'watched', 'watched-page-2')
    for part in ('flight', 'disc'):
        slots = watch_slots(w, mats, part)
        if slots is None:
            line('watch: %s (settled)' % part, 'not seen', where('watched', 'subjects.' + part), False, 'T', 'seen and settled')
            continue
        g = by_game(slots)
        t, o = g.get(BCL) or {}, g.get(BCL2) or {}
        ok = t.get('shows') not in (None, BCL, BCL2) and (body in owner or o.get('shows') == BCL2)
        line('watch: %s (settled): top half, other half (material, parent, shows)' % part,
             [[t.get('material'), t.get('parent'), t.get('shows')], [o.get('material'), o.get('parent'), o.get('shows')]], where('watched', 'subjects.' + part),
             ok, 'T', 'the top half a picture of ours; the other half %s' % BCL2)
    line('watch ended', (w.get('watch') or {}).get('why'), where('watched', 'watch.why'))
    s = at(files, 'series-throw')
    line('the throw\'s series of pictures: started, count, gap [listed]', [(s or {}).get('started'), (s or {}).get('count'), (s or {}).get('gap')] if s else 'MISSING',
         where('series-throw'), s is not None and s.get('started') is True and s.get('count') == THROW_COUNT and s.get('gap') == THROW_GAP, 'X',
         '[true, %d, %d]' % (THROW_COUNT, THROW_GAP))


# ---------------------------------------------------------------- 7. off and on again (O)
def slots_back(files, role, letter):
    rows, inhand, throw_state = slot_rows(files, role, role + '-page-2')
    line('%s: puck in hand, throw state' % role, [inhand, throw_state], where(role, 'subjects.hand'), inhand is True, letter, '[true, "Targeting"]')
    g = by_game(rows)
    for tex, const in ((BCL, BODY_MAT), (BCL2, BODY2_MAT)):
        r = g.get(tex) or {}
        ok = bool(r) and r.get('shows') == tex and (
            (r.get('material') == const and r.get('class') == 'UMaterialInstanceConstant') or
            (r.get('class') == 'UMaterialInstanceDynamic' and r.get('parent') == const))
        line('%s: the %s slot (material, class, parent, shows)' % (role, tex), [r.get('material'), r.get('class'), r.get('parent'), r.get('shows')],
             where(role, 'materials'), ok, letter, '%s itself, or a dynamic instance over it, showing %s' % (const, tex))


def off_and_on(files, text):
    head("7. Off: every row given back and the game's look in the slots (both bodies); on again: the paint back (the first body)")
    for c in ('c1', 'c2'):
        d = at(files, 'off-' + c)
        if d is None:
            line('off (%s)' % c, 'MISSING', where('off-' + c), False, 'O')
        else:
            rep = d.get('report') or {}
            line('off (%s): present, off, active after' % c, [d.get('present'), d.get('off'), rep.get('active')], where('off-' + c),
                 [d.get('present'), d.get('off'), rep.get('active')] == [True, True, False], 'O', '[true, true, false]')
            back = [r for r in rep.get('restored') or [] if isinstance(r, dict)]
            line('off (%s): restored (part, slot, texture, restored, how)' % c, [[r.get('part'), r.get('slot'), r.get('texture'), r.get('restored'), r.get('how')] for r in back] or 'none',
                 where('off-' + c, 'report.restored'), bool(back) and all(r.get('restored') in (True, 'not ours') for r in back), 'O', 'every row true or "not ours"')
            held = [p.get('held') for b in NAMES for p in (((rep.get('bodies') or {}).get(b) or {}).get('pictures') or [])]
            line('off (%s): pictures let go' % c, held, where('off-' + c, 'report.bodies'), bool(held) and not any(held), 'O', 'every held false')
        for role in ['paint-ended-' + c] + ['paint-%s-off-%d' % (c, k) for k in (2, 1)]:
            e = at(files, role)
            v = [e.get('active'), e.get('ended-why'), len(e.get('slots') or [])] if e else 'MISSING'
            line('the step after off: active, ended why, slots listed', v, where(role), v == [False, 'off', 0], 'O', '[false, "off", 0]')
        for role in ['read-%s-off-now' % c] + ['read-%s-off-%d' % (c, k) for k in (2, 1)]:
            slots_back(files, role, 'O')
    ms = stage_time(text, PAINT + 'off:1', 'off')
    line('the first off: ms from the stage line to its reply (MEASURED; the round trip is in it)', ms if ms is not None else 'not found', 'hands-off-<tag>.txt')
    d = at(files, 'on-c1')
    if d is None:
        line('on again', 'MISSING', where('on-c1'), False, 'O')
        return
    rep = d.get('report') or {}
    rl = rep.get('light') or {}
    v = [d.get('installed'), d.get('bodies'), d.get('disposed-earlier'), d.get('folder-source'), d.get('light'), rl.get('source'), rep.get('version'),
         (rep.get('errors') or {}).get('count')]
    line('on again: installed, bodies, an earlier install put back, folder source, light, its source, version, errors', v, where('on-c1'),
         v == [True, 3, True, 'three-body-paint-root', DEFAULT, 'three-body-paint-light', VERSION, 0], 'O',
         '[true, 3, true, "three-body-paint-root", "%s", "three-body-paint-light", %d, 0]' % (DEFAULT, VERSION))
    ms = stage_time(text, PAINT + 'on:2', 'on')
    line('on again: ms from the stage line to its reply (MEASURED; the round trip is in it)', ms if ms is not None else 'not found', 'hands-off-<tag>.txt')
    e = at(files, 'paint-on-c1')
    rows, top, _ = hand_rows(e)
    t = top[0] if top else {}
    want = name_of((e or {}).get('next'))
    v = [present(e), (e or {}).get('active'), t.get('shows'), t.get('paint'), t.get('reads-back'), t.get('in-slot')]
    line('on again, the puck in hand: present, active; top half (shows, paint, reads back, in slot)', v, where('paint-on-c1'),
         want is not None and v == [True, True, want, True, True, True], 'O', '[true, true, "%s", true, true, true]' % want)
    rows, inhand, _ = slot_rows(files, 'read-c1-on-now', 'read-c1-on-now-page-2')
    t = by_game(rows).get(BCL) or {}
    line('read-c1-on-now: top half (class, parent, shows)', [t.get('class'), t.get('parent'), t.get('shows')], where('read-c1-on-now', 'materials'),
         t.get('class') == 'UMaterialInstanceDynamic' and t.get('parent') == BODY_MAT and t.get('shows') not in (None, BCL, BCL2), 'O',
         'a dynamic instance over %s showing a picture of ours' % BODY_MAT)


# ---------------------------------------------------------------- 8. the second entry (E)
def entry2(files, text):
    head("8. The second range entry: the setup installed the step again, no word sent; the puck in hand painted again")
    d = at(files, 'paint-entry-2')
    rl = (d or {}).get('light') or {}
    v = [present(d), (d or {}).get('active'), (d or {}).get('version'), (d or {}).get('folder-source'), (d or {}).get('ended-why'), rl.get('mode'), rl.get('source')] if d else 'MISSING'
    line('entry 2, before any word: present, active, version, folder source, ended why, light, its source', v, where('paint-entry-2'),
         v == [True, True, VERSION, 'three-body-paint-root', None, DEFAULT, 'three-body-paint-light'], 'E',
         '[true, true, %d, "three-body-paint-root", null, "%s", "three-body-paint-light"] (the step was off when the range was left)' % (VERSION, DEFAULT))
    # The install seen at entry 2 began after the re-entry began (added by the checker): its own ms-running is no longer
    # than the time from the transcript's last 'stage: reenter' line to the first answer of the step's state after it.
    since = None
    marks = [i for i, l in enumerate(text) if l.endswith('stage: reenter')]
    if marks:
        a = clock(text[marks[-1]])
        for l in text[marks[-1]:]:
            if 'script mod/candidate/three-body-puck-paint.js (state) answered' in l:
                b = clock(l)
                since = None if a is None or b is None else (b - a) % 86400000
                break
    ran = (d or {}).get('ms-running')
    line("entry 2: the install's ms-running against the ms from the re-entry stage to this state's answer", [ran, since], where('paint-entry-2', 'ms-running') + ' and hands-off-<tag>.txt',
         isinstance(ran, int) and not isinstance(ran, bool) and since is not None and 0 <= ran <= since, 'E',
         'the first no larger than the second: installed during the re-entry, not left from entry 1')
    e = at(files, 'paint-e2-c1-paint-2')
    rows, top, _ = hand_rows(e)
    t = top[0] if top else {}
    want = name_of((e or {}).get('next'))
    v = [t.get('shows'), t.get('paint'), t.get('reads-back'), t.get('in-slot'), t.get('parent')]
    line('entry 2, the puck in hand: top half (shows, paint, reads back, in slot, parent)', v, where('paint-e2-c1-paint-2', 'slots'),
         want is not None and v == [want, True, True, True, BODY_MAT], 'E', '["%s", true, true, true, "%s"]' % (want, BODY_MAT))
    k = at(files, 'key-end-1')
    line('the end of entry 1: in control, next [listed]', [name_of(kw_now(files, 'key-end-1').get('in-control-index')), name_of(kw_now(files, 'key-end-1').get('next-index'))] if k else 'MISSING',
         where('key-end-1', 'now'))
    for role in ('dispose-1', 'dispose-2'):
        x = at(files, role)
        line('%s: present, restored' % role, [x.get('present'), x.get('restored')] if x else 'MISSING', where(role), x is not None, 'X')


# ---------------------------------------------------------------- G. the game's own state (listed, never failing)
def game_state(files):
    head("G. The game's own state of the puck in hand, side by side (listed, not judged)")
    for label in ['c1-off-now', 'c1-off-2', 'c2-off-now', 'c2-off-2', 'c1-paint-2', 'c2-paint-2', 'e2-c1-paint-2']:
        role = 'read-' + label
        rows, inhand, _ = slot_rows(files, role, role + '-page-2')
        g = by_game(rows)
        print('   | %s: per half (material, class, parent, scalars, vectors) | %s | %s' % (
            role, show(dict((tex, [r.get('material'), r.get('class'), r.get('parent'), r.get('scalars'), r.get('vectors')]) for tex, r in sorted(g.items())) or 'MISSING', 700),
            where(role, 'materials')))
    for label in ('c2-paint-2', 'c2-paint-1'):
        d = at(files, 'paint-' + label)
        rows = [s for s in (d or {}).get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand']
        print("   | %s: the step's rows (texture, route, own entries [scalars, vectors, textures]) | %s | %s" % (
            label, show([[s.get('texture'), s.get('route'), s.get('own')] for s in rows] or 'MISSING'), where('paint-' + label, 'slots')))


# ---------------------------------------------------------------- 9. the pictures as numbers
CHECKER = []


def checker():
    if not CHECKER:
        spec = importlib.util.spec_from_file_location('check_puck_textures', os.path.join(HERE, 'check-puck-textures.py'))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        CHECKER.append(mod)
    return CHECKER[0]


def hue(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    d = mx - mn
    if d == 0:
        return None
    if mx == r:
        h = ((g - b) / d) % 6
    elif mx == g:
        h = (b - r) / d + 2
    else:
        h = (r - g) / d + 4
    return h * 60


def numbers(path):
    """The two boxes (mean colour, hue, saturation) and the band shares in REGION; or the reason it could not be
    read. Nothing of the picture is kept. (Stage 9's routine, unchanged.)"""
    c = checker()
    try:
        with open(path, 'rb') as handle:
            info = c.read_png(handle.read())
    except (OSError, c.Bad) as problem:
        return None, 'not read: %s' % problem
    if info.get('pixels') is None:
        return None, 'not read: %s' % info.get('why')
    w, h, ch, px = info['width'], info['height'], c.CHANNELS[info['ctype']], info['pixels']
    if ch < 3:
        return None, 'not read: a grey picture'
    if (w, h) != SIZE:
        return None, 'not read: %d by %d, not %d by %d (the boxes are for that size)' % (w, h, SIZE[0], SIZE[1])
    out = {}
    for name, (x0, x1, y0, y1) in (('top', TOP_BOX), ('other', OTHER_BOX)):
        acc = [0, 0, 0]
        n = 0
        for y in range(y0, y1):
            for x in range(x0, x1):
                k = (y * w + x) * ch
                acc[0] += px[k]
                acc[1] += px[k + 1]
                acc[2] += px[k + 2]
                n += 1
        m = [round(a / float(n), 1) for a in acc]
        mx = max(m)
        hh = hue(*m)
        out[name] = {'mean': m, 'hue': None if hh is None else round(hh, 1), 'sat': round((mx - min(m)) / mx, 3) if mx else 0.0}
    x0, x1, y0, y1 = int(REGION[0] * w), int(REGION[1] * w), int(REGION[2] * h), int(REGION[3] * h)
    count = dict((b[0], 0) for b in BANDS)
    n = 0
    for y in range(y0, y1, 2):
        base = y * w * ch
        for x in range(x0, x1, 2):
            k = base + x * ch
            r, g, b = px[k], px[k + 1], px[k + 2]
            n += 1
            mx, mn = max(r, g, b), min(r, g, b)
            if mx < 64 or (mx - mn) * 2 < mx:
                continue
            hh = hue(r, g, b)
            for name, lo, hi in BANDS:
                if (lo <= hh < hi) if lo < hi else (hh >= lo or hh < hi):
                    count[name] += 1
                    break
    out['shares'] = dict((k, round(100.0 * v / n, 2)) for k, v in count.items())
    return out, '%d by %d, %d pixels counted in the region' % (w, h, n)


def top_ok(nb, body):
    t = nb['top']
    if t['hue'] is None or body not in BODY_HUE:
        return False
    dh = abs((t['hue'] - BODY_HUE[body] + 180) % 360 - 180)
    return dh <= HUE_TOL and t['sat'] >= TOP_SAT


def box_diff(a, b, box):
    return round(max(abs(x - y) for x, y in zip(a[box]['mean'], b[box]['mean'])), 1)


def named_colour(nb, partner, skip=None):
    rise = dict((k, round(nb['shares'][k] - partner['shares'][k], 2)) for k in nb['shares'])
    top = max([k for k in BODY_BANDS if k != skip], key=lambda k: rise[k])
    return rise, (top if rise[top] >= RISE else None)


def base_label(label):
    return label.split(' ')[0]


STAGE_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] stage: (\S+)$')
ANSWER_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] script mod/(?:probe|candidate)/([A-Za-z0-9._-]+)\.js \(([A-Za-z0-9._-]+)\) answered')


def arm_seqs(d):
    return [s for s in (d or {}).get('sequences') or [] if isinstance(s, dict) and s.get('name') == 'arm']


def takeouts(text, files):
    """For every single picture, from the transcript's own lines (the script stages numbered in the order of their
    'stage:' lines, as the runner numbers the reply files) and the key-walk replies they point to:
      take-out  the last take-out answered before the picture's answer with no put-away answered between (else none);
      earlier   the take-outs answered before that one in the same time in control: since the transcript's first
                stage, or since the last 'stage: gate' or 'stage: reenter' line (a body newly in control);
      pressed   a press of the puck key between that take-out and the picture: (1) a key-walk 'arm' answered after the
                put-away answered before the take-out (or after the start of the time in control), and (2) the key-walk
                'state' answered after the take-out and before the picture holds, as its last arm sequence, one the
                key-walk 'state' answered before that 'arm' did not hold (another 'began'), with pressed true, its
                'armed' record taken with the puck in hand and an 'after-arm' record (the press waits for the puck in
                hand: READ mod/probe/three-body-key-walk.js 225-238);
      secs      seconds from the take-out's answer to the picture's answer (round trips in both);
      after     the next body the 'after-arm' record saw (None without a press).
    Returns {label: dict}; a picture with no take-out has take-out None."""
    out = {}
    n, period, earlier, cur, arm, last_kw = 0, 0, 0, None, None, None
    for l in text:
        h = STAGE_LINE.match(l)
        if h:
            if h.group(1).startswith('script:'):
                n += 1
            elif h.group(1) in ('gate', 'reenter'):
                period, earlier, cur, arm = period + 1, 0, None, None
            continue
        h = ANSWER_LINE.match(l)
        if not h:
            continue
        base, word = h.group(1), h.group(2)
        if base == 'three-body-puck-textures' and word == 'put-away':
            cur, arm = None, None
        elif base == 'three-body-puck-textures' and word == 'take-out':
            cur = {'clock': clock(l), 'earlier': earlier, 'kw': None, 'arm': arm}
            earlier += 1
        elif base == 'three-body-key-walk' and word == 'arm':
            arm = (n, last_kw)
            if cur is not None:
                cur['arm'] = arm
        elif base == 'three-body-key-walk' and word == 'state':
            last_kw = n
            if cur is not None:
                cur['kw'] = n
        elif base == 'screen-shot' and word.startswith('shot-'):
            label = word[len('shot-'):]
            r = {'period': period, 'take-out': None, 'earlier': None, 'pressed': False, 'secs': None, 'after': None, 'why': 'no take-out before it'}
            if cur is not None:
                b = clock(l)
                r.update({'take-out': True, 'earlier': cur['earlier'], 'why': None,
                          'secs': None if cur['clock'] is None or b is None else round(((b - cur['clock']) % 86400000) / 1000.0, 2)})
                if cur['arm'] is None:
                    r['why'] = 'no arm answered since the puck was put away'
                elif cur['kw'] is None:
                    r['why'] = 'no key-walk state answered between the take-out and the picture'
                else:
                    k = files.get(cur['kw'])
                    seqs = arm_seqs(k['data'] if k and isinstance(k['data'], dict) else None)
                    before = files.get(cur['arm'][1]) if cur['arm'][1] is not None else None
                    old = set(s.get('began') for s in arm_seqs(before['data'] if before and isinstance(before['data'], dict) else None))
                    last = seqs[-1] if seqs else {}
                    recs = dict((x.get('name'), x) for x in last.get('records') or [] if isinstance(x, dict))
                    new = isinstance(last.get('began'), (int, float)) and not isinstance(last.get('began'), bool) and last.get('began') not in old
                    ok = (new and (last.get('findings') or {}).get('pressed') is True and (recs.get('armed') or {}).get('puck-in-hand') is True
                          and 'after-arm' in recs)
                    r['pressed'] = ok
                    r['after'] = (recs.get('after-arm') or {}).get('next-index') if ok else None
                    r['why'] = None if ok else ('the last arm sequence at the picture is not new since the arm' if not new else
                                                'the new arm sequence did not press with the puck in hand')
            out[label] = r
    return out


def pictures(files, logs, tag, owner, text):
    head('9. The pictures of the screen as numbers (logs/shot-<tag>-*.png)')
    print('   Whether a player sees the cue is judged by a person looking at the pictures, not by these numbers. The throw\'s')
    print('   series is listed, never judged. (1) Boxes: top half x %d-%d, y %d-%d; other half x %d-%d, y %d-%d (1280 by 720).' % (TOP_BOX + OTHER_BOX))
    print('   A single picture with the step on: the top half reads the body\'s hue within %.0f degrees at saturation %.2f or more,' % (HUE_TOL, TOP_SAT))
    print('   the other half within %.1f (a channel\'s mean) of its partner after off. (2) The body\'s band rose most (the band of the' % OTHER_TOL)
    print('   body in control aside), by %.1f points or more. Every compared picture from a take-out that is not the first of its' % RISE)
    print('   body\'s time in control, with a press between the take-out and the picture, %.1f s or more after the take-out.' % SETTLE_S)
    asked = []
    for role in ('shots-1', 'shots-2'):
        d = at(files, role)
        for a in (d or {}).get('asked') or []:
            if isinstance(a, list) and len(a) > 1 and a not in asked:
                asked.append(a)
        line('%s: a series still running' % role, (d or {}).get('running'), where(role, 'running'), d is not None and d.get('running') is False, 'X', 'false')
    labels = [a[1] for a in sorted(asked, key=lambda a: a[0] if isinstance(a[0], (int, float)) else 0)]
    line('pictures asked (labels, in order)', labels or 'MISSING', where('shots-1', 'asked') + ' and ' + where('shots-2', 'asked'), labels == SHOTS, 'X',
         '%d labels as planned' % len(SHOTS))
    files_ = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('picture files of this session', len(files_), 'logs/shot-%s-*.png' % tag, len(files_) == len(SHOTS), 'X', '%d files' % len(SHOTS))
    for label in SINGLES + ['throw']:
        series = label == 'throw'
        n = len([x for x in labels if ((base_label(x) == label and ' ' in x) if series else x == label)])
        want = THROW_COUNT if series else 1
        if n != want:
            line('%s: pictures asked' % label, n, where('shots-1', 'asked'), False, 'X', want)
    if len(files_) != len(labels) or not labels:
        line('the pictures as numbers', 'not read: which file is which picture is not established (%d labels asked, %d files)' % (len(labels), len(files_)),
             'logs/shot-%s-*.png' % tag, False, 'C')
        nums = {}
    else:
        nums = {}
        for label, path in zip(labels, files_):
            if label not in SHOTS:
                line('%s (%s): a picture of no planned label' % (label, os.path.basename(path)), 'not read', where('shots-1', 'asked'), False, 'X', 'a planned label')
                continue
            nb, why = numbers(path)
            nums[label] = nb
            series = label in THROW_LABELS
            if not series:
                now = kw_now(files, 'kw-' + label)
                line('%s (%s): in control, next, puck in hand' % (label, os.path.basename(path)),
                     [name_of(now.get('in-control-index')), name_of(now.get('next-index')), now.get('puck-in-hand')], where('kw-' + label, 'now'),
                     now.get('puck-in-hand') is True, 'X', 'the puck in hand')
            line('%s: boxes (mean, hue, saturation) and shares (%s)%s' % (label, why, '; the throw: listed, not judged' if series else ''),
                 [[nb['top']['mean'], nb['top']['hue'], nb['top']['sat']], [nb['other']['mean'], nb['other']['hue'], nb['other']['sat']], nb['shares']] if nb else 'not read',
                 os.path.basename(path), nb is not None, 'C' if label in COMPARED else 'X')
    for label in [s for s in SINGLES if s not in nums]:
        line('%s: the numbers' % label, 'no picture of this label', 'logs/shot-%s-*.png' % tag, False, 'C' if label in COMPARED else 'X')
    # The lesson of threebody9: every compared picture settled, judged from the transcript (takeouts above): a take-out
    # that is not the first of its body's time in control, a press between it and the picture, SETTLE_S or more after it.
    outs = takeouts(text, files)
    staged = [h.group(1) for h in (STAGE_LINE.match(l) for l in text) if h]  # takeouts() numbers and divides the times in control by these
    line("the transcript's 'stage:' lines (by which takeouts() counts the take-outs of each time in control)", 'as PLAN' if staged == STAGES else [len(staged), staged.count('gate'), staged.count('reenter')],
         'hands-off-<tag>.txt', staged == STAGES, 'X', 'the list of PLAN, in order (%d stages, 1 gate, 1 reenter)' % len(STAGES))
    for label in COMPARED:
        f = outs.get(label) or {}
        now = kw_now(files, 'kw-' + label)
        after = f.get('after')
        same = after is not None and after == now.get('next-index')
        line('%s: take-outs before its own in this time in control; a press between the take-out and the picture; seconds after the '
             'take-out\'s reply; the next body after the press = the next at the picture' % label,
             [f.get('earlier'), f.get('pressed'), f.get('secs'), same] + ([f['why']] if f.get('why') else []) if f else 'the picture\'s answer not found',
             'hands-off-<tag>.txt and ' + where('kw-' + label, 'sequences'),
             bool(f) and isinstance(f.get('earlier'), int) and f['earlier'] >= MIN_EARLIER and f.get('pressed') is True
             and f.get('secs') is not None and f['secs'] >= SETTLE_S and same, 'C',
             '[%d or more, true, %.1f or more, true]' % (MIN_EARLIER, SETTLE_S))
    for label in PAINTED:
        if label not in nums:
            continue
        partner = PARTNER[label]
        a, b = nums.get(label), nums.get(partner)
        np_, ng = kw_now(files, 'kw-' + label), kw_now(files, 'kw-' + partner)
        same = [np_.get('in-control-index'), np_.get('next-index')] == [ng.get('in-control-index'), ng.get('next-index')] and np_.get('next-index') is not None
        line('%s against %s: the same body in control and the same next body' % (label, partner),
             [[name_of(np_.get('in-control-index')), name_of(np_.get('next-index'))], [name_of(ng.get('in-control-index')), name_of(ng.get('next-index'))]],
             where('kw-' + label, 'now') + ', ' + where('kw-' + partner, 'now'), same, 'X', 'the same pair of bodies')
        body = name_of((at(files, 'paint-' + label) or {}).get('next'))
        if a is None or b is None:
            line('%s: the numbers' % label, 'not read', 'the two pictures', False, 'C')
            continue
        line('%s: (1) top half (hue, saturation) for %s (hue %s)' % (label, body, BODY_HUE.get(body)), [a['top']['hue'], a['top']['sat']], 'the picture',
             top_ok(a, body), 'C', 'within %.0f degrees of %s, saturation %.2f or more' % (HUE_TOL, BODY_HUE.get(body), TOP_SAT))
        diff = box_diff(a, b, 'other')
        if body in owner:
            line('%s: (1) other half against %s (largest channel difference; an owner\'s copy: listed)' % (label, partner), diff, 'the two pictures')
        else:
            line('%s: (1) other half against %s (largest channel difference)' % (label, partner), diff, 'the two pictures', diff <= OTHER_TOL, 'C',
                 '%.1f or less' % OTHER_TOL)
        rise, named = named_colour(a, b, COLOUR_OF.get(name_of(np_.get('in-control-index'))))
        want = COLOUR_OF.get(body)
        line('%s: (2) rise over %s per band; the colour named; the body; its colour' % (label, partner), [rise, named or 'none', body, want],
             'the two pictures', want is not None and named == want, 'C', 'the colour of the body the step shows')
        if label.startswith('c1-on-'):
            line('%s: on again, the paint back in the picture: top half (hue, saturation) for %s' % (label, body), [a['top']['hue'], a['top']['sat']], 'the picture',
                 top_ok(a, body), 'O', 'within %.0f degrees of %s, saturation %.2f or more' % (HUE_TOL, BODY_HUE.get(body), TOP_SAT))
    # O: the pictures after off against the game's settled look measured in threebody9 (REF), by the body in control.
    for label in OFFS:
        a = nums.get(label)
        ctl = name_of(kw_now(files, 'kw-' + label).get('in-control-index'))
        ref = REF.get(ctl)
        if a is None or ref is None:
            line('%s against the game\'s settled look (%s)' % (label, ctl), 'not read' if a is None else 'no reference for this body in control', 'the picture', False, 'O',
                 'a picture, and alpha or beta in control')
            continue
        v = [round(max(abs(x - y) for x, y in zip(a['top']['mean'], ref['top'])), 1), round(max(abs(x - y) for x, y in zip(a['other']['mean'], ref['other'])), 1)]
        line('%s against the game\'s settled look, %s (%s in control): top half, other half (largest channel difference)' % (label, ref['from'], ctl), v,
             'the picture and REF', max(v) <= OTHER_TOL, 'O', 'both %.1f or less' % OTHER_TOL)
    causes(files, nums, outs)


def causes(files, nums, outs):
    """Section 9b: the pictures of the take-outs added for each body newly in control, listed only."""
    head('9b. For a person to read, never judged: what ends the game\'s arcs across the puck (the first take-out, the press, or time)')
    print('   In threebody9 the four pictures with arcs were each the first take-out of a body newly in control and had no press')
    print('   after the take-out (5.97 to 6.75 s after it). These pictures are never compared and no line here is marked. Per')
    print('   picture: as measured (take-outs before its own in this time in control, a press, seconds after the take-out) and as')
    print('   planned; the step\'s top row and the key-walk at the picture; the largest channel difference of each box (top, other)')
    print('   from the game\'s settled look REF for the body in control, and from this session\'s compared picture of the same pair')
    print('   (in control, next) with the step on, the same time in control first. Numbers only; a person looks at the pictures.')
    for label in CAUSES:
        f = outs.get(label) or {}
        first, press = CAUSES[label]
        got = [f.get('earlier'), f.get('pressed'), f.get('secs')]
        line('%s: measured [take-outs before, a press, seconds]; planned [first take-out, a press] [listed]' % label,
             [got, [first, press], 'as planned' if f and (f.get('earlier') == 0) == first and f.get('pressed') is press else 'NOT as planned'],
             'hands-off-<tag>.txt and ' + where('kw-' + label, 'sequences'))
        d = at(files, 'paint-' + label)
        _, top, _ = hand_rows(d)
        t = top[0] if top else {}
        now = kw_now(files, 'kw-' + label)
        pair = [now.get('in-control-index'), now.get('next-index')]
        line('%s: the step\'s top row (shows, paint); in control, next, puck in hand [listed]' % label,
             [t.get('shows'), t.get('paint'), name_of(pair[0]), name_of(pair[1]), now.get('puck-in-hand')], where('paint-' + label, 'slots') + ', ' + where('kw-' + label, 'now'))
        a = nums.get(label)
        if a is None:
            line('%s: the numbers [listed]' % label, 'no picture read', 'logs/shot-<tag>-*.png')
            continue
        ref = REF.get(name_of(pair[0]))
        v = ([round(max(abs(x - y) for x, y in zip(a['top']['mean'], ref['top'])), 1), round(max(abs(x - y) for x, y in zip(a['other']['mean'], ref['other'])), 1)]
             if ref else 'no reference for this body in control')
        line('%s: from the game\'s settled look REF (%s in control): top, other [listed]' % (label, name_of(pair[0])), v, 'the picture and REF')
        same = [x for x in PAINTED if [kw_now(files, 'kw-' + x).get('in-control-index'), kw_now(files, 'kw-' + x).get('next-index')] == pair
                and pair[1] is not None and nums.get(x) is not None]
        mine = [x for x in same if (outs.get(x) or {}).get('period') == f.get('period')]
        pick = (mine or same or [None])[0]
        if pick is None:
            line('%s: from a compared picture of the same pair [listed]' % label, 'none', 'the pictures')
        else:
            b = nums[pick]
            line('%s: from %s (the same pair, step on): top, other; the top half\'s hue, saturation [listed]' % (label, pick),
                 [box_diff(a, b, 'top'), box_diff(a, b, 'other'), a['top']['hue'], a['top']['sat']], 'the two pictures')


# ---------------------------------------------------------------- 10. the guards
def guards(logs, tag):
    head('10. The guards of the command (series file), the setup watch and the pictures folders')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    for reading, pattern, good in (
            ('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
            ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
            ('the runner, the launcher and the readiness step as before', r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION', 'byte for byte as before the session'),
            ('the launcher holds the two steps of before', r'the live launcher (puts|does not put)', 'the live launcher puts'),
            ('before the session: the paint step is not in the launcher', r'^\S+ (!!!!! )?the live launcher (does not name|NAMES) the paint step', 'does not name'),
            ('during the session: the patched launcher names the paint step and the small step', r'the patched launcher (names|does NOT name) the paint step', 'names the paint step and the small step'),
            ('after the session: the launcher does not name the paint step', r'after the session the live launcher (does not name|NAMES) the paint step', 'does not name'),
            ('no ready picture of the other half without the owner\'s copy', r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without', 'holds no picture of the other half'),
            ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started')):
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'X', good)
    v = last(r'runtime\\three-body-paint-root\.js (before|after) the run')
    line('runtime\\three-body-paint-root.js lines [listed]', [l[l.find(' ') + 1:][:120] for l in series if re.search(r'runtime\\three-body-paint-root\.js (before|after) the run', l)] or 'MISSING',
         'series-%s.txt' % tag)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'X', 'none')
    watch = read_lines(os.path.join(logs, '%s-setup-watch.txt' % tag))
    ended = [l for l in watch if l.startswith('watch ended')]
    line('the setup watch: its own lines (started, copies, ended)', [len(watch), ended[-1][:80] if ended else 'no end line'], '%s-setup-watch.txt' % tag,
         bool(ended) and 'TIME LIMIT' not in ended[-1], 'X', 'an end line, not at its time limit')
    a, b = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, x))) for x in ('before', 'after'))
    line('runtime/puck-textures: files (names, sizes, times) before and after the run', 'the same (%d files)' % len(a) if a and a == b else [len(a), len(b)],
         '%s-puck-textures-before.txt, -after.txt' % tag, bool(a) and a == b, 'X', 'the same lists: nothing written there')
    top, other, owner, _ = ready_files(logs, tag)
    line('ready pictures of the top half before the run (bodies)', sorted(top), '%s-puck-textures-before.txt' % tag, sorted(top) == NAMES, 'X', NAMES)
    line('ready pictures of the other half, and the owner\'s copies of it (bodies)', [sorted(other), sorted(owner)], '%s-puck-textures-before.txt' % tag,
         other <= owner, 'X', 'a ready picture of the other half only where the owner\'s copy is listed')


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
    """The stage 1 reader's check that nothing of the owner's was touched (as stage 9 runs it)."""
    s6, run = handle
    before = s6.m.s0.marked
    s6.m.guarded('owner', s6.m.owner, run)
    other = s6.m.s0.marked - before
    if other:
        FAILS.add('X')
    MARKED[0] += other


ORDER = 'SIHBLTOECX'
NAMES_OF = {'S': 'the setup (44 steps, the small step and the paint step at both entries)', 'I': 'the step as the setup installed it (entry 1)',
            'H': 'the hand: the top half (each body the key offered)', 'B': 'the other half untouched', 'L': 'the light lever on the top half',
            'T': 'the thrown puck and the disc', 'O': "off (the game's look back) and on again (the paint back)", 'E': 'the second entry',
            'C': 'the pictures as numbers', 'X': 'anything else (see the marked lines)'}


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
    _, _, owner, _ = ready_files(logs, tag)
    holder = {'text': []}
    sections = []
    if handle and reached:
        sections.append(('owner', lambda: route_owner(handle)))
    sections.append(('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))))
    sections.append(('setup', lambda: setup(logs, tag, launcher, root)))
    if reached:
        sections.append(('states', lambda: states(files)))
    sections.append(('install', lambda: install(files, owner)))
    sections.append(('hand', lambda: hand(files, owner)))
    sections.append(('reads-on', lambda: reads_on(files, owner)))
    sections.append(('throw', lambda: throw(files, owner)))
    sections.append(('off-and-on', lambda: off_and_on(files, holder['text'])))
    sections.append(('entry-2', lambda: entry2(files, holder['text'])))
    sections.append(('game-state', lambda: game_state(files)))
    sections.append(('pictures', lambda: pictures(files, logs, tag, owner, holder['text'])))
    sections.append(('guards', lambda: guards(logs, tag)))
    for name, section in sections:
        try:
            section()
        except Exception as problem:  # the rest is still printed
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    print()
    print('lines marked !!: %d' % MARKED[0])
    if letter != 'A':
        said, why = '-', "the route's outcome is %s, not A: nothing about the paint follows" % letter
    elif not FAILS and not MARKED[0]:
        said, why = 'Y', ("the three-body start's own setup ran 44 steps at both entries and installed the paint step with the project folder "
                          "and the light from the small step; without any word the step painted the top half of the puck in hand in the next "
                          "body's picture for every body the key offered and left the other half untouched, wrote and read back the light "
                          "on the top half, painted the thrown puck's and the disc's top half; off gave the game's look back and on brought "
                          "the paint back; the setup installed it again at the second entry; the numbers of every picture agree (a person "
                          "judges the pictures themselves, and the throw from its series)")
    else:
        if not FAILS:
            FAILS.add('X')
        said = ''.join(x for x in ORDER if x in FAILS)
        why = 'failing: ' + '; '.join(NAMES_OF[x] for x in said)
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and said == 'Y' and MARKED[0] == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
