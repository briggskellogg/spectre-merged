"""Read the result files of the three-body stage 9 session (tag threebody9: the top half of the puck and its light in the
colour of the body it will move; version 4 of the step). File-only.

usage: read-three-body-stage9.py <tag> [--logs DIR]

Stage 9 is stage 8's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries; the live launcher installs mod/three-body-puck-key.js and mod/three-body-colours.js itself) with stage 3's
session-runner.patch (the runner only). The session sends the candidate step mod/candidate/three-body-puck-paint.js
(version 4) by the runner's 'script:' stage (words on, state, off and light-<mode> for the nine light modes, which say
which light lever is written on which half); the probes take the puck out, press the puck key by its action name (mod/probe/three-body-key-walk.js 'arm'), read the
puck's materials and take pictures of the screen (single pictures and series of four).
Terms: tools/pending/three-body/stage9/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader,
with 42 setup steps), then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the
terms need that is missing or wrong. Before the last OUTCOME line it prints the ANSWER: Y, or one letter per failing
group in this order: S setup, I the step's install, H the hand (the top half), B the other half, L the light levers,
T the thrown puck and the disc, O off, E the second entry, C the pictures as numbers, X anything else; '-' when the
outcome is not A. G (the game's own state of the second body's puck) is listed and never fails the run. Exit code 0
only for Y with no line marked !!.

The screen pictures (logs/shot-<tag>-*.png) are read as numbers only: two boxes on the puck and the share of strongly
coloured pixels in five hue bands in the region where the puck is held. Nothing of a picture is printed, copied or
kept. Whether a player sees the cue, and which light lights the middle of the puck, is judged by a person looking at
the pictures; the numbers say only what the terms say they say. The single pictures with the step on (all on the
default light, emissive-top) are judged as numbers (C); the series pictures of the nine light modes are listed only.
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STEPS = 42
NAMES = ['alpha', 'beta', 'omega']
COLOUR_OF = {'alpha': 'yellow', 'beta': 'blue', 'omega': 'red'}
BCL, BCL2 = 'T_DualityPuck_BCL', 'T_DualityPuck_BCL_02'
BODY_MAT, BODY2_MAT = 'MI_DualityPuck_Body', 'MI_DualityPuck_Body_2'
COLOUR = 'Base Color + Linework'
# The light levers of the step (READ mod/candidate/three-body-puck-paint.js 141-148, version 4): the hue per body,
# number for number, the strength per lever, and per mode the levers written on the top half (the slot whose colour
# texture is T_DualityPuck_BCL) and those written on the other half (T_DualityPuck_BCL_02). The reader's own copy: the
# step's state reports light.mode, light.top and light.other, and they are compared with this table.
VERSION = 4
HUE = {'alpha': (1, 0.9911, 0.0018), 'beta': (0, 0.557, 1), 'omega': (1, 0.0018, 0)}
STRENGTH = {'emissive': 10, 'point': 30}
MODES = {'none': ([], []), 'emissive': (['emissive'], ['emissive']), 'point': (['point'], ['point']),
         'both': (['emissive', 'point'], ['emissive', 'point']),
         'emissive-top': (['emissive'], []), 'emissive-other': ([], ['emissive']), 'point-top': (['point'], []), 'point-other': ([], ['point']),
         'emissive-top-point-other': (['emissive'], ['point'])}
DEFAULT = 'emissive-top'
# The light block of the stage list, in this order (terms.md, "The stage list", 3).
LIGHTS = ['none', 'emissive-top', 'emissive-other', 'point-top', 'point-other', 'emissive-top-point-other', 'emissive', 'point', 'both']
assert sorted(LIGHTS) == sorted(MODES) and DEFAULT in MODES

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'
SERIES = 4          # pictures per series
SERIES_GAP = 130    # ms between them (the game's light pulses about twice a second: 'Emiss Pulse Freq' 2, MEASURED
                    # threebody8 reply 47 on MI_DualityPuck_Body)


def _plan():
    """The stage list (terms.md, "The stage list"). c1 = the body in control at the start, c2 = the body the gate's
    throw puts in control; -1 = the next body when the puck first came out in that body, -2 = after one press of the
    key. Every picture comes right after a key-walk 'state'; every picture with the step on right after the step's own
    'state' (the light series after the step's 'state' too)."""
    p = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
         (PAINT + 'state', 'paint-before'),
         # 1. c1, the game's look, for each of the two next bodies
         (P + 'take-out:3', 'take-out-1'), (P + 'read', 'read-game'), (P + 'page-2', 'read-game-page-2'),
         (KW + 'state', 'kw-c1-game-1'), (S + 'shot-c1-game-1:1', 'shot-c1-game-1'),
         (P + 'put-away:2', 'put-away-1'), (KW + 'arm', 'arm-1'), (P + 'take-out:4', 'take-out-2'),
         (P + 'read', 'read-game-2'), (P + 'page-2', 'read-game-2-page-2'),
         (KW + 'state', 'kw-c1-game-2'), (S + 'shot-c1-game-2:1', 'shot-c1-game-2'),
         # 2. on (the light: its default, emissive-top), for each of the two next bodies
         (PAINT + 'on:2', 'on'), (PAINT + 'state', 'paint-c1-paint-2'), (KW + 'state', 'kw-c1-paint-2'), (S + 'shot-c1-paint-2:1', 'shot-c1-paint-2'),
         (P + 'put-away:2', 'put-away-2'), ('idle', None), (KW + 'arm', 'arm-2'), (P + 'take-out:4', 'take-out-3'),
         (PAINT + 'state', 'paint-c1-paint-1'), (KW + 'state', 'kw-c1-paint-1'), (S + 'shot-c1-paint-1:1', 'shot-c1-paint-1')]
    # 3. one next body held: each light, its state, a series of pictures; then the default light again
    for m in LIGHTS:
        p += [(PAINT + 'light-' + m, 'light-' + m), (PAINT + 'state', 'paint-light-' + m), (KW + 'state', 'kw-light-' + m),
              (S + 'series-%d-%d-light-%s:1' % (SERIES, SERIES_GAP, m), 'series-light-' + m)]
    p += [(PAINT + 'light-' + DEFAULT, 'light-back'),
          # 4. the probe's read with the step on
          (P + 'read', 'read-on'), (P + 'page-2', 'read-on-page-2'),
          # 5. the throw, with the step on
          (P + 'put-away:4', 'put-away-3'), ('idle', None), (KW + 'state', 'kw-before-gate'), (P + 'watch', 'watch'), ('gate', None), ('idle', None),
          (P + 'watched', 'watched'), (P + 'page-2', 'watched-page-2'), (PAINT + 'state', 'paint-after-gate'),
          (F, 'facts-after-gate'), (KW + 'state', 'key-after-gate'), (CR + 'state', 'colours-after-gate'),
          # 6. c2, the step on, for each of its two next bodies
          (P + 'take-out:3', 'take-out-4'), (P + 'read', 'read-c2-paint-1'), (P + 'page-2', 'read-c2-paint-1-page-2'),
          (PAINT + 'state', 'paint-c2-paint-1'), (KW + 'state', 'kw-c2-paint-1'), (S + 'shot-c2-paint-1:1', 'shot-c2-paint-1'),
          (P + 'put-away:2', 'put-away-4'), (KW + 'arm', 'arm-3'), (P + 'take-out:4', 'take-out-5'),
          (P + 'read', 'read-c2-paint-2'), (P + 'page-2', 'read-c2-paint-2-page-2'),
          (PAINT + 'state', 'paint-c2-paint-2'), (KW + 'state', 'kw-c2-paint-2'), (S + 'shot-c2-paint-2:1', 'shot-c2-paint-2'),
          # 7. off, for each next body
          (PAINT + 'off:1', 'off'), (PAINT + 'state', 'paint-ended'), (P + 'read', 'read-off-2'), (P + 'page-2', 'read-off-2-page-2'),
          (KW + 'state', 'kw-c2-off-2'), (S + 'shot-c2-off-2:1', 'shot-c2-off-2'),
          (P + 'put-away:2', 'put-away-5'), ('idle', None), (KW + 'arm', 'arm-4'), (P + 'take-out:4', 'take-out-6'),
          (P + 'read', 'read-off-1'), (P + 'page-2', 'read-off-1-page-2'), (KW + 'state', 'kw-c2-off-1'), (S + 'shot-c2-off-1:1', 'shot-c2-off-1'),
          (P + 'put-away:2', 'put-away-6'), (S + 'state', 'shots-1'), (P + 'dispose', 'dispose-1'), (KW + 'state', 'key-end-1'),
          ('threebody', None), ('leave', None), ('reenter', None),
          # 8. the second entry: the control (the step not installed)
          (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (PAINT + 'state', 'paint-entry-2'),
          (P + 'take-out:3', 'take-out-e1'), (P + 'read', 'read-e2-c1'), (P + 'page-2', 'read-e2-c1-page-2'),
          (KW + 'state', 'kw-e2-c1-game-1'), (S + 'shot-e2-c1-game-1:1', 'shot-e2-c1-game-1'),
          (P + 'put-away:4', 'put-away-e1'), ('idle', None), (KW + 'state', 'kw-before-gate-2'), ('gate', None), ('idle', None),
          (KW + 'state', 'key-after-gate-2'),
          (P + 'take-out:3', 'take-out-e2'), (P + 'read', 'read-e2-c2-game-1'), (P + 'page-2', 'read-e2-c2-game-1-page-2'),
          (KW + 'state', 'kw-e2-c2-game-1'), (S + 'shot-e2-c2-game-1:1', 'shot-e2-c2-game-1'),
          (P + 'put-away:2', 'put-away-e2'), ('idle', None), (KW + 'arm', 'arm-5'), (P + 'take-out:4', 'take-out-e3'),
          (P + 'read', 'read-e2-c2-game-2'), (P + 'page-2', 'read-e2-c2-game-2-page-2'),
          (KW + 'state', 'kw-e2-c2-game-2'), (S + 'shot-e2-c2-game-2:1', 'shot-e2-c2-game-2'),
          (P + 'put-away:2', 'put-away-e3'), (S + 'state', 'shots-2'), (P + 'dispose', 'dispose-2'),
          ('threebody', None), ('leave', None)]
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
# The states with the step on and the puck in hand, and the light mode each must carry.
PAINTED = [('c1-paint-2', DEFAULT), ('c1-paint-1', DEFAULT)] + [('light-' + m, m) for m in LIGHTS] + \
          [('c2-paint-1', DEFAULT), ('c2-paint-2', DEFAULT)]
# The states on the default light: there the step has not touched the other half at all (letter B).
ON_DEFAULT = ['c1-paint-2', 'c1-paint-1', 'c2-paint-1', 'c2-paint-2']
# Each single picture with the step on (all on the default light), and the picture of the game's look with the same
# body in control and the same next body (so the same throw arc, which mod/three-body-colours.js colours by the next
# body, is in both). For the second body the partners are the control's (the second entry, nothing of the step there).
# The series pictures of the light modes have no partner: their numbers are listed, never judged (a light on the other
# half is what some of the modes are for); a person looks at them.
PARTNER = {'c1-paint-1': 'c1-game-1', 'c1-paint-2': 'c1-game-2', 'c2-paint-1': 'e2-c2-game-1', 'c2-paint-2': 'e2-c2-game-2'}
SERIES_LABELS = ['light-%s %d' % (_m, _k) for _m in LIGHTS for _k in range(SERIES)]
# The pictures after off, beside the control's: both boxes must stay within OTHER_TOL (letter O). Added by the checker:
# threebody8's see-through puck after off (007, 008) differs in the top box by 53.3 to 85.2 from the game's look (001,
# 002, 009), which differ among themselves by 26.1 at most (MEASURED with numbers() on those pictures).
LISTED = {'c2-off-2': 'e2-c2-game-2', 'c2-off-1': 'e2-c2-game-1'}
# Which key-walk 'state' follows each 'arm' (its record of the press).
ARM_READ = [('arm-1', 'kw-c1-game-2'), ('arm-2', 'kw-c1-paint-1'), ('arm-3', 'kw-c2-paint-2'), ('arm-4', 'kw-c2-off-1'),
            ('arm-5', 'kw-e2-c2-game-2')]

# ---- the pictures as numbers (terms.md, "The pictures as numbers"); every picture is 1280 by 720.
# (1) Two boxes, MEASURED on threebody8's pictures 001 (the game's look) and 003 (the step's version 2, red): the top
# half (the half with the chevron) at x 215-265, y 500-540 (mean 91,112,87 and 237,9,13), the other half at x 380-420,
# y 590-630 (48,70,58 and 213,14,16). End coordinates exclusive.
SIZE = (1280, 720)
TOP_BOX = (215, 265, 500, 540)
OTHER_BOX = (380, 420, 590, 630)
# The top-half box of a single picture with the step on must read the body's hue within HUE_TOL degrees with an HSV
# saturation of TOP_SAT or more. The shell colours of the ready pictures (MEASURED 2026-12-10, FIRST-PRINCIPLES.md):
# hue 51 (alpha), 209 (beta), 359 (omega). MEASURED on threebody8: the box read hue 359.0 (003, omega) and 213.4 (004,
# beta), saturation 0.96 and 0.95; the grey block of 005 and 006 read saturation 0.108 and 0.153. HUE_TOL is chosen,
# not measured: under half of the smallest gap between two bodies' hues (52 degrees, alpha to omega).
BODY_HUE = {'alpha': 51.0, 'beta': 209.0, 'omega': 359.0}
HUE_TOL = 20.0
TOP_SAT = 0.5
# The other-half box must stay within OTHER_TOL (the largest difference of a channel's mean) of the same box in the
# partner picture. MEASURED on threebody8's pictures of the same look (the first body, the game's look: 001, 002,
# 009): the largest such difference is 21.2 (001 against 009, blue), so OTHER_TOL is twice that. The other half painted
# by version 2 differed by 162.7 (003 against 002) and 163.0 (004 against 001).
OTHER_TOL = 42.4
# (2) The share rule of stage 8 (the region where the puck is held; every second pixel across and down; a pixel counts
# when its largest channel is 64 or more and its HSV saturation 0.5 or more), the threshold re-derived for half the
# shell: MEASURED on threebody8, of the rise of the red share of 003 over 002 (14.81 points) 7.49 points lie where 002
# reads the top half's hue (80 to 125 degrees), 5.39 where it reads the other half's (125 to 185), 2.54 elsewhere; of the
# blue rise of 004 over 001 (14.05): 7.03, 6.40 and 1.34. The largest spread of a band over threebody8's pictures of the
# same look (001, 002, 009) is 1.50 points (blue: 0.10 to 1.60). RISE is twice that spread.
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


# ---------------------------------------------------------------- the ready folder (the command's lists)
def ready_files(logs, tag):
    """(top-half bodies with a ready picture, other-half bodies with a ready picture, bodies with an owner's copy of the
    other half) from the list of runtime/puck-textures made before the run; and the list itself."""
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
    # Measured in the step's own compact form, as the step bounds and sends it (stage 8's checker).
    big = [[n, len(json.dumps(f['data'], separators=(',', ':')))] for n, f in sorted(files.items())
           if EXPECTED.get(n, ('',))[0] == 'three-body-puck-paint' and len(json.dumps(f['data'], separators=(',', ':'))) >= 7000]
    line("the step's replies under 7,000 bytes", big or 'yes', 'feel-%s-script-<n>-three-body-puck-paint-*.json' % tag, not big, 'X', 'every one')
    return text


def stage_time(text, stage, word):
    """Milliseconds from the transcript's 'stage:' line of a stage to its 'answered' line (MEASURED, with the bridge's
    round trip in it); None when either line is not there."""
    def ms(l):
        h = re.match(r'\[(\d\d):(\d\d):(\d\d)\.(\d{3})\]', l)
        return None if not h else ((int(h.group(1)) * 60 + int(h.group(2))) * 60 + int(h.group(3))) * 1000 + int(h.group(4))
    start = None
    for l in text:
        if l.endswith('stage: ' + stage):
            start = ms(l)
        elif start is not None and ('(%s) answered' % word) in l and 'three-body-puck-paint.js' in l:
            end = ms(l)
            return None if end is None else (end - start) % 86400000
    return None


# ---------------------------------------------------------------- 2. the two setup steps at each entry
def states(files):
    head('2. The two setup steps at each entry (key-walk and colour-read state words)')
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
    """The 'Base Color + Linework' entries up the chain from a material: [(material path, texture path), ...]."""
    d = mats.get(path)
    if not isinstance(d, dict) or depth > 10:
        return []
    own = [(path, t[1]) for t in d.get('textures') or [] if isinstance(t, list) and len(t) > 1 and t[0] == COLOUR]
    return own + (colours_up(mats, d.get('parent'), depth + 1) if d.get('parent') else [])


def slot_rows(files, role, page_role):
    """Per slot of the puck in hand as the probe's read found it: material, class, parent, the colour texture it shows
    (the first entry up the chain), the game's own colour texture (the first entry up the chain whose name is one of
    the puck's: T_DualityPuck_...), the size of the one it shows, its own scalars. And in-hand, throw state."""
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


def read_game(files):
    head("3. Before the step: the puck in hand with the game's materials (the probe's read)")
    d = at(files, 'paint-before')
    line('the step before on: present', d.get('present') if d else 'MISSING', where('paint-before', 'present'),
         d is not None and d.get('present') is False, 'I', 'false (nothing installed it)')
    for role in ('read-game', 'read-game-2'):
        rows, inhand, throw = slot_rows(files, role, role + '-page-2' if role != 'read-game' else 'read-game-page-2')
        line('%s: puck in hand, throw state' % role, [inhand, throw], where(role, 'subjects.hand'), inhand is True, 'X', '[true, "Targeting"]')
        line('%s: the slots (material, class, colour texture shown)' % role, [[r['material'], r['class'], r['shows']] for r in rows] or 'MISSING',
             where(role, 'materials'), sorted(r['shows'] for r in rows if r['shows']) == [BCL, BCL2], 'X',
             'the two colour textures %s and %s' % (BCL, BCL2))


# ---------------------------------------------------------------- 4. the install
def install(files, text, owner):
    head("4. The step's on (installs; loads each body's pictures from runtime/puck-textures/ready/<body>/)")
    d = at(files, 'on')
    if d is None:
        line('on', 'MISSING', where('on'), False, 'I')
        return
    line('installed, bodies', [d.get('installed'), d.get('bodies')], where('on'), [d.get('installed'), d.get('bodies')] == [True, 3], 'I', '[true, 3]')
    line('folder source', d.get('folder-source'), where('on', 'folder-source'), d.get('folder-source') == 'logs-folder', 'I', '"logs-folder"')
    line('an earlier install put back', d.get('disposed-earlier'), where('on', 'disposed-earlier'), d.get('disposed-earlier') is None, 'I', 'null (none)')
    line('colour textures found on the item', d.get('textures'), where('on', 'textures'), sorted(d.get('textures') or []) == [BCL, BCL2], 'I', [BCL, BCL2])
    rep = d.get('report') or {}
    line("the step's version", rep.get('version'), where('on', 'report.version'), rep.get('version') == VERSION, 'I', VERSION)
    rl = rep.get('light') or {}
    line('light at on (mode; top, other; source)', [d.get('light'), rl.get('top'), rl.get('other'), rl.get('source')], where('on', 'light') + ' and report.light',
         [d.get('light'), rl.get('top'), rl.get('other'), rl.get('source')] == [DEFAULT, '+'.join(MODES[DEFAULT][0]), '+'.join(MODES[DEFAULT][1]), 'default'], 'I',
         '["%s", "%s", "%s", "default"] (the default: nothing on the other half)' % (DEFAULT, '+'.join(MODES[DEFAULT][0]), '+'.join(MODES[DEFAULT][1])))
    loaded = d.get('loaded') or {}
    want = dict((b, 2 if b in owner else 1) for b in NAMES)
    line('pictures loaded per body', loaded, where('on', 'loaded'), all(loaded.get(b) == want[b] for b in NAMES), 'I',
         '%s (the top half; the other half only where the owner painted a copy)' % want)
    for b in NAMES:
        pics = dict((p.get('texture'), p) for p in ((rep.get('bodies') or {}).get(b) or {}).get('pictures') or [] if isinstance(p, dict))
        top, other = pics.get(BCL) or {}, pics.get(BCL2)
        line('%s: the top half (loaded, held, lost, width, height, error)' % b,
             [top.get('loaded'), top.get('held'), top.get('lost'), top.get('width'), top.get('height'), top.get('error')], where('on', 'report.bodies.' + b),
             [top.get('loaded'), top.get('held'), top.get('lost'), top.get('width'), top.get('height'), top.get('error')] == [True, True, 0, 2048, 2048, None],
             'I', '[true, true, 0, 2048, 2048, null]')
        if b in owner:
            ok = isinstance(other, dict) and [other.get('loaded'), other.get('held'), other.get('lost')] == [True, True, 0]
            wanted = 'loaded and held (an owner\'s copy is in ready)'
        else:
            ok = other is None or (other.get('loaded') is False and other.get('error') is None)
            wanted = 'absent, or not loaded with no error (no owner\'s copy in ready)'
        line('%s: the other half (optional, loaded, held, error)' % b,
             [other.get('optional'), other.get('loaded'), other.get('held'), other.get('error')] if isinstance(other, dict) else 'not listed',
             where('on', 'report.bodies.' + b), ok, 'I', wanted)
    errs = rep.get('errors') or {}
    line("the step's errors at on", [errs.get('count'), errs.get('last')], where('on', 'report.errors'), errs.get('count') == 0, 'I', '[0, []]')
    line('in control, next at on', [name_of(d.get('in-control')), name_of(d.get('next'))], where('on'))
    ms = stage_time(text, PAINT + 'on:2', 'on')
    line('on: ms from the stage line to its reply (MEASURED; the round trip is in it)', ms if ms is not None else 'not found', 'hands-off-<tag>.txt')


# ---------------------------------------------------------------- 5. the hand: the top half (H), the other half (B), the light (L)
def kw_now(files, role):
    d = at(files, role)
    return (d or {}).get('now') or {}


def hand(files, owner):
    head("5. The hand, every state with the step on: the top half (H), the other half (B), the light's levers (L)")
    print('   Which light lights the middle of the puck is NOT judged here: a person looks at the series pictures.')
    shown = {}
    for label, mode in PAINTED:
        role = 'paint-' + label
        d = at(files, role)
        if d is None:
            line('%s: the step\'s state' % label, 'MISSING', where(role), False, 'H')
            continue
        nxt, ctl = d.get('next'), d.get('in-control')
        want = name_of(nxt)
        line('%s: active, in control, next' % label, [d.get('active'), name_of(ctl), want], where(role),
             d.get('active') is True and want is not None and nxt != ctl, 'H', '[true, a body, another body]')
        rows = [s for s in d.get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand']
        top = [s for s in rows if s.get('texture') == BCL]
        other = [s for s in rows if s.get('texture') == BCL2]
        line('%s: hand rows (texture)' % label, [s.get('texture') for s in rows] or 'none', where(role, 'slots'),
             len(rows) == 2 and len(top) == 1 and len(other) == 1, 'H', 'two rows, one per colour texture')
        t = top[0] if top else {}
        line('%s: top half (shows, paint, reads back, in slot, parent, route, not taken)' % label,
             [t.get('shows'), t.get('paint'), t.get('reads-back'), t.get('in-slot'), t.get('parent'), t.get('route'), t.get('not-taken')], where(role, 'slots'),
             want is not None and t.get('shows') == want and t.get('paint') is True and t.get('reads-back') is True and t.get('in-slot') is True
             and t.get('parent') == BODY_MAT and t.get('not-taken') is False, 'H',
             '["%s", true, true, true, "%s", a route, false]' % (want, BODY_MAT))
        o = other[0] if other else {}
        paint_other = want in owner
        if label in ON_DEFAULT and not paint_other:
            # On the default light the step has not touched the other half: no paint, no light, no lever values, and no
            # instance of the step's (no route, no parent, no entries of its own listed).
            line('%s: other half untouched (paint, light, lever values, route, parent, own, not taken)' % label,
                 [o.get('paint'), o.get('light'), [k for k in ('emissive', 'point', 'light-skipped') if k in o], o.get('route'), o.get('parent'), o.get('own'),
                  o.get('not-taken')], where(role, 'slots'),
                 bool(o) and o.get('paint') is False and o.get('light') == '' and not [k for k in ('emissive', 'point', 'light-skipped') if k in o]
                 and o.get('route') is None and 'parent' not in o and 'own' not in o and o.get('not-taken') is False, 'B',
                 '[false, "", [], null, absent, absent, false] (nothing of the step\'s on that half)')
        else:
            # A light state (or an owner's copy): the other half is never painted unless the owner's copy is there, and an
            # instance listed for it sits in the slot over the game's constant _Body_2. Its levers are judged under L.
            has_obj = 'parent' in o
            line('%s: other half (paint, light, in slot, parent, reads back)' % label,
                 [o.get('paint'), o.get('light'), o.get('in-slot'), o.get('parent'), o.get('reads-back')], where(role, 'slots'),
                 bool(o) and o.get('paint') is paint_other and (not has_obj or (o.get('in-slot') is True and o.get('parent') == BODY2_MAT))
                 and o.get('not-taken') is False, 'B',
                 'paint %s%s' % ('true (an owner\'s copy)' if paint_other else 'false (the game\'s texture)', ', in the slot over %s where an instance is listed' % BODY2_MAT))
        # L: the mode as the step reports it against the reader's own table; each half's row carries exactly the levers of
        # the mode for that half, each read back at the body's hue times its strength.
        sl = d.get('light') or {}
        want_top, want_other = '+'.join(MODES[mode][0]), '+'.join(MODES[mode][1])
        line('%s: the light mode (mode, top, other)' % label, [sl.get('mode'), sl.get('top'), sl.get('other')], where(role, 'light'),
             [sl.get('mode'), sl.get('top'), sl.get('other')] == [mode, want_top, want_other], 'L', [mode, want_top, want_other])
        for s in rows:
            levers = MODES[mode][0] if s.get('texture') == BCL else MODES[mode][1] if s.get('texture') == BCL2 else None
            got = s.get('light')
            vals = dict((k, s.get(k)) for k in ('emissive', 'point') if k in s)
            ok = levers is not None and got == '+'.join(levers) and 'light-skipped' not in s and sorted(vals) == sorted(levers)
            for k in levers or []:
                v = vals.get(k)
                ok = ok and isinstance(v, list) and len(v) == 2 and want is not None and same4(v[1], want_light(k, want, v[0]))
            if levers:
                ok = ok and s.get('reads-back') is True
            line('%s: %s levers (written; per lever [before, now]; skipped)' % (label, s.get('texture')), [got, vals, s.get('light-skipped')], where(role, 'slots'),
                 ok, 'L', '"%s" (the mode %s on this half), each now = the hue of %s times its strength (%s), read back' % (
                     '+'.join(levers or []), mode, want, ', '.join('%s %d' % (k, STRENGTH[k]) for k in levers or []) or 'none'))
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
    # The light words themselves.
    for m in LIGHTS + ['back']:
        role = 'light-' + m
        d = at(files, role)
        mode = DEFAULT if m == 'back' else m
        rl = ((d or {}).get('report') or {}).get('light') or {}
        v = [d.get('present'), d.get('active'), d.get('light'), d.get('took'), rl.get('mode'), rl.get('top'), rl.get('other')] if d else 'MISSING'
        wanted = [True, True, mode, True, mode, '+'.join(MODES[mode][0]), '+'.join(MODES[mode][1])]
        line('%s: present, active, light, took; the report\'s mode, top, other' % role, v, where(role), v == wanted, 'L', wanted)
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
    c2 = [shown.get('c2-paint-1'), shown.get('c2-paint-2')]
    line('first body in control: the two bodies the key offered, shown', c1, where('paint-c1-paint-2') + ', ' + where('paint-c1-paint-1'),
         None not in c1 and c1[0] != c1[1], 'H', 'two different bodies')
    line('second body in control: the two bodies the key offered, shown', c2, where('paint-c2-paint-1') + ', ' + where('paint-c2-paint-2'),
         None not in c2 and c2[0] != c2[1], 'H', 'two different bodies')
    line('the light states: one next body held throughout', sorted(set(shown.get('light-' + m) for m in LIGHTS), key=str),
         'paint-light-<mode> states', len(set(shown.get('light-' + m) for m in LIGHTS)) == 1 and shown.get('light-none') is not None, 'H', 'one body')
    line('every body shown on the puck in hand at least once', sorted(set(x for x in shown.values() if x)), 'the states above',
         sorted(set(x for x in shown.values() if x)) == sorted(NAMES), 'H', NAMES)


def reads_on(files, owner):
    head("5b. The probe's reads with the step on (what the hand slots hold: the instance, its parent, its own entries)")
    for role, state in (('read-on', 'paint-light-both'), ('read-c2-paint-1', 'paint-c2-paint-1'), ('read-c2-paint-2', 'paint-c2-paint-2')):
        rows, inhand, throw = slot_rows(files, role, role + '-page-2')
        line('%s: puck in hand, throw state' % role, [inhand, throw], where(role, 'subjects.hand'), inhand is True, 'X', '[true, "Targeting"]')
        g = by_game(rows)
        t, o = g.get(BCL) or {}, g.get(BCL2) or {}
        line('%s: top half (material, class, parent, shows, own size)' % role,
             [t.get('material'), t.get('class'), t.get('parent'), t.get('shows'), t.get('own-size')], where(role, 'materials'),
             t.get('class') == 'UMaterialInstanceDynamic' and t.get('parent') == BODY_MAT and t.get('shows') not in (None, BCL, BCL2)
             and t.get('own-size') == [2048, 2048], 'H',
             'a dynamic instance over %s showing a picture of ours (not %s), 2048 by 2048' % (BODY_MAT, BCL))
        nxt = name_of((at(files, state) or {}).get('next'))
        if nxt in owner:
            ok, wanted = o.get('shows') not in (None, BCL, BCL2), 'a picture of ours (an owner\'s copy)'
        else:
            ok = o.get('shows') == BCL2 and ((o.get('material') == BODY2_MAT and o.get('class') == 'UMaterialInstanceConstant') or
                                             (o.get('class') == 'UMaterialInstanceDynamic' and o.get('parent') == BODY2_MAT))
            wanted = '%s (the game\'s): %s itself or a dynamic instance over it' % (BCL2, BODY2_MAT)
        line('%s: other half (material, class, parent, shows)' % role, [o.get('material'), o.get('class'), o.get('parent'), o.get('shows')],
             where(role, 'materials'), bool(o) and ok, 'B', wanted)


# ---------------------------------------------------------------- 6. the thrown puck and the disc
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
        # The throw happens on the default light (emissive-top): the thrown puck's top half painted with the emissive lever;
        # the disc's top half painted with no lever ('Emissive Color' on the disc is mod/three-body-colours.js's, never the
        # step's, and the default writes no point light); the other half of either with nothing of the step's (no change
        # that paints it or writes a light there) unless the owner's copy is there (then painted, still no light).
        for part in ('flight', 'disc'):
            rows = [[c.get('slot'), c.get('texture'), c.get('from'), c.get('to'), c.get('paint'), c.get('light')] for c in last if c.get('part') == part]
            want_top = '+'.join(k for k in MODES[DEFAULT][0] if not (part == 'disc' and k == 'emissive'))
            want_other = '+'.join(k for k in MODES[DEFAULT][1] if not (part == 'disc' and k == 'emissive'))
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


# ---------------------------------------------------------------- 7. off
def off(files, text):
    head("7. Off: every row given back; the hand slots hold the game's constant, or a dynamic instance over it showing the game's texture")
    d = at(files, 'off')
    if d is None:
        line('off', 'MISSING', where('off'), False, 'O')
    else:
        rep = d.get('report') or {}
        line('present, off, active after', [d.get('present'), d.get('off'), rep.get('active')], where('off'),
             [d.get('present'), d.get('off'), rep.get('active')] == [True, True, False], 'O', '[true, true, false]')
        back = [r for r in rep.get('restored') or [] if isinstance(r, dict)]
        line('restored (part, slot, texture, restored, how)', [[r.get('part'), r.get('slot'), r.get('texture'), r.get('restored'), r.get('how')] for r in back] or 'none',
             where('off', 'report.restored'), bool(back) and all(r.get('restored') in (True, 'not ours') for r in back), 'O', 'every row true or "not ours"')
        held = [p.get('held') for b in NAMES for p in (((rep.get('bodies') or {}).get(b) or {}).get('pictures') or [])]
        line('pictures let go', held, where('off', 'report.bodies'), bool(held) and not any(held), 'O', 'every held false')
        ms = stage_time(text, PAINT + 'off:1', 'off')
        line('off: ms from the stage line to its reply (MEASURED; the round trip is in it)', ms if ms is not None else 'not found', 'hands-off-<tag>.txt')
    e = at(files, 'paint-ended')
    v = [e.get('active'), e.get('ended-why'), len(e.get('slots') or [])] if e else 'MISSING'
    line('the step after off: active, ended why, slots listed', v, where('paint-ended'), v == [False, 'off', 0], 'O', '[false, "off", 0]')
    for role in ('read-off-2', 'read-off-1'):
        rows, inhand, throw_state = slot_rows(files, role, role + '-page-2')
        line('%s: puck in hand, throw state' % role, [inhand, throw_state], where(role, 'subjects.hand'), inhand is True, 'O', '[true, "Targeting"]')
        g = by_game(rows)
        for tex, const in ((BCL, BODY_MAT), (BCL2, BODY2_MAT)):
            r = g.get(tex) or {}
            ok = bool(r) and r.get('shows') == tex and (
                (r.get('material') == const and r.get('class') == 'UMaterialInstanceConstant') or
                (r.get('class') == 'UMaterialInstanceDynamic' and r.get('parent') == const))
            line('%s: the %s slot (material, class, parent, shows)' % (role, tex), [r.get('material'), r.get('class'), r.get('parent'), r.get('shows')],
                 where(role, 'materials'), ok, 'O', '%s itself, or a dynamic instance over it, showing %s' % (const, tex))


# ---------------------------------------------------------------- 8. the second entry
def entry2(files):
    head("8. The second range entry: the step not there or not active (the control)")
    d = at(files, 'paint-entry-2')
    v = [d.get('present'), d.get('active')] if d else 'MISSING'
    line('the step at the second entry: present, active', v, where('paint-entry-2'),
         d is not None and (d.get('present') is False or d.get('active') is False), 'E', 'present false, or active false')
    k = kw_now(files, 'key-after-gate-2')
    line('after the second gate: the body in control', name_of(k.get('in-control-index')), where('key-after-gate-2', 'now'),
         k.get('in-control-index') is not None, 'X', 'a body')
    before = kw_now(files, 'kw-before-gate-2')
    st = (at(files, 'kw-before-gate-2') or {}).get('state') or {}
    line('before the second gate: puck in hand, a sequence running', [before.get('puck-in-hand'), st.get('running')], where('kw-before-gate-2'),
         before.get('puck-in-hand') is False and st.get('running') is False, 'X', '[false, false]')
    for role in ('dispose-1', 'dispose-2'):
        x = at(files, role)
        line('%s: present, restored' % role, [x.get('present'), x.get('restored')] if x else 'MISSING', where(role), x is not None, 'X')


# ---------------------------------------------------------------- G. the game's own state (listed, never failing)
def game_state(files):
    head("G. The game's own state of the puck in hand, side by side (listed, not judged)")
    print("   The second body's hand slots in the control (nothing of ours touched them), with the step on, and after off;")
    print('   the first body\'s for comparison. Per slot: material, class, parent, own scalars, own vector names.')
    for role in ('read-game', 'read-on', 'read-e2-c1', 'read-e2-c2-game-1', 'read-e2-c2-game-2', 'read-c2-paint-1', 'read-c2-paint-2', 'read-off-2', 'read-off-1'):
        rows, inhand, _ = slot_rows(files, role, role + '-page-2' if role != 'read-game' else 'read-game-page-2')
        g = by_game(rows)
        print('   | %s: per half (material, class, parent, scalars, vectors) | %s | %s' % (
            role, show(dict((tex, [r.get('material'), r.get('class'), r.get('parent'), r.get('scalars'), r.get('vectors')]) for tex, r in sorted(g.items())) or 'MISSING', 700),
            where(role, 'materials')))
    for label in ('c2-paint-1', 'c2-paint-2'):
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
    read. Nothing of the picture is kept."""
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
    """(1), the top half: the body's hue within HUE_TOL, saturation TOP_SAT or more."""
    t = nb['top']
    if t['hue'] is None or body not in BODY_HUE:
        return False
    dh = abs((t['hue'] - BODY_HUE[body] + 180) % 360 - 180)
    return dh <= HUE_TOL and t['sat'] >= TOP_SAT


def other_diff(nb, partner):
    return round(max(abs(a - b) for a, b in zip(nb['other']['mean'], partner['other']['mean'])), 1)


def named_colour(nb, partner, skip=None):
    """The band that rose most over the partner, of the bodies' bands. The band of the body in control (skip) is no
    candidate: the puck never shows that body's colour (the next body is always another one), and where the second body
    stands after the gate the wall behind the puck is that very colour (MEASURED threebody8: blue is 41.96 to 47.97 percent
    of the region in pictures 005 to 008 and moves by up to 6.01 points between them). A top half in the colour of the
    body in control is still caught by (1): the top box must read the NEXT body's hue."""
    rise = dict((k, round(nb['shares'][k] - partner['shares'][k], 2)) for k in nb['shares'])
    top = max([k for k in BODY_BANDS if k != skip], key=lambda k: rise[k])
    return rise, (top if rise[top] >= RISE else None)


def base_label(label):
    return label.split(' ')[0]


def pictures(files, logs, tag, owner):
    head('9. The pictures of the screen as numbers (logs/shot-<tag>-*.png)')
    print('   Whether a player sees the cue, and which light lights the middle, is judged by a person looking at the pictures, not')
    print('   by these numbers. The series pictures of the light modes are listed, never judged here.')
    print('   (1) Boxes: top half x %d-%d, y %d-%d; other half x %d-%d, y %d-%d (1280 by 720); in a single picture with the' % (TOP_BOX + OTHER_BOX))
    print('   step on the top half must read the body\'s hue within %.0f degrees at saturation %.2f or more, and the other half stay' % (HUE_TOL, TOP_SAT))
    print('   within %.1f (a channel\'s mean) of its partner picture. (2) Shares: strongly coloured pixels per hue band in the region' % OTHER_TOL)
    print('   x %d%% to %d%%, y %d%% to %d%%; the body\'s band must have risen most (the band of the body in control aside), by %.1f points or more.' % (
        tuple(int(100 * v) for v in REGION) + (RISE,)))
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
    # Every series wrote its pictures and every single picture was asked once (X; the labels line above says it too).
    for label in [s for s in SHOTS if ' ' not in s] + ['light-' + m for m in LIGHTS]:
        series = label.startswith('light-')
        n = len([x for x in labels if ((base_label(x) == label and ' ' in x) if series else x == label)])
        want = SERIES if series else 1
        if n != want:
            line('%s: pictures asked' % label, n, where('shots-1', 'asked'), False, 'X', want)
    # Which file is which picture: the files in the order written are the labels in the order asked (the runner moves
    # them so). When the two counts differ nothing can be told apart and no picture is read.
    if len(files_) != len(labels) or not labels:
        line('the pictures as numbers', 'not read: which file is which picture is not established (%d labels asked, %d files)' % (len(labels), len(files_)),
             'logs/shot-%s-*.png' % tag, False, 'C')
        return
    nums = {}
    for label, path in zip(labels, files_):
        if label not in SHOTS:
            line('%s (%s): a picture of no planned label' % (label, os.path.basename(path)), 'not read', where('shots-1', 'asked'), False, 'X', 'a planned label')
            continue
        nb, why = numbers(path)
        nums[label] = nb
        now = kw_now(files, 'kw-' + base_label(label))
        line('%s (%s): in control, next, puck in hand' % (label, os.path.basename(path)),
             [name_of(now.get('in-control-index')), name_of(now.get('next-index')), now.get('puck-in-hand')], where('kw-' + base_label(label), 'now'),
             now.get('puck-in-hand') is True, 'X', 'the puck in hand')
        # A series picture: listed only (a person looks at it); one that cannot be read is X, not C.
        series = label in SERIES_LABELS
        line('%s: boxes (mean, hue, saturation) and shares (%s)%s' % (label, why, '; a series picture: listed, not judged' if series else ''),
             [[nb['top']['mean'], nb['top']['hue'], nb['top']['sat']], [nb['other']['mean'], nb['other']['hue'], nb['other']['sat']], nb['shares']] if nb else 'not read',
             os.path.basename(path), nb is not None, 'X' if series else 'C')
    for label in [s for s in SHOTS if s in PARTNER and s not in nums]:
        line('%s: the numbers' % label, 'no picture of this label', 'logs/shot-%s-*.png' % tag, False, 'C')
    for label in SHOTS:
        if label not in nums or label not in PARTNER:
            continue
        partner = PARTNER[label]
        a, b = nums.get(label), nums.get(partner)
        np_, ng = kw_now(files, 'kw-' + base_label(label)), kw_now(files, 'kw-' + partner)
        same = [np_.get('in-control-index'), np_.get('next-index')] == [ng.get('in-control-index'), ng.get('next-index')] and np_.get('next-index') is not None
        line('%s against %s: the same body in control and the same next body' % (label, partner),
             [[name_of(np_.get('in-control-index')), name_of(np_.get('next-index'))], [name_of(ng.get('in-control-index')), name_of(ng.get('next-index'))]],
             where('kw-' + base_label(label), 'now') + ', ' + where('kw-' + partner, 'now'), same, 'X', 'the same pair of bodies')
        body = name_of((at(files, 'paint-' + base_label(label)) or {}).get('next'))
        if a is None or b is None:
            line('%s: the numbers' % label, 'not read', 'the two pictures', False, 'C')
            continue
        line('%s: (1) top half (hue, saturation) for %s (hue %s)' % (label, body, BODY_HUE.get(body)), [a['top']['hue'], a['top']['sat']], 'the picture',
             top_ok(a, body), 'C', 'within %.0f degrees of %s, saturation %.2f or more' % (HUE_TOL, BODY_HUE.get(body), TOP_SAT))
        diff = other_diff(a, b)
        if body in owner:
            line('%s: (1) other half against %s (largest channel difference; an owner\'s copy: listed)' % (label, partner), diff, 'the two pictures')
        else:
            line('%s: (1) other half against %s (largest channel difference)' % (label, partner), diff, 'the two pictures', diff <= OTHER_TOL, 'C',
                 '%.1f or less' % OTHER_TOL)
        rise, named = named_colour(a, b, COLOUR_OF.get(name_of(np_.get('in-control-index'))))
        want = COLOUR_OF.get(body)
        line('%s: (2) rise over %s per band; the colour named; the body; its colour' % (label, partner), [rise, named or 'none', body, want],
             'the two pictures', want is not None and named == want, 'C', 'the colour of the body the step shows')
    for label, partner in sorted(LISTED.items()):
        a, b = nums.get(label), nums.get(partner)
        if a and b:
            v = [round(max(abs(x - y) for x, y in zip(a['top']['mean'], b['top']['mean'])), 1), other_diff(a, b)]
            line('%s against %s (after off): top half, other half (largest channel difference)' % (label, partner), v, 'the two pictures',
                 max(v) <= OTHER_TOL, 'O', 'both %.1f or less (the game\'s look back, not see-through)' % OTHER_TOL)


# ---------------------------------------------------------------- 10. the guards
def guards(logs, tag):
    head('10. The guards of the command (series file) and the pictures folders')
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
            ('the launcher holds the two steps', r'the live launcher (puts|does not put)', 'the live launcher puts'),
            ('the paint step is not in the launcher', r'the live launcher (does not name|NAMES) the paint step', 'does not name'),
            ('no ready picture of the other half without the owner\'s copy', r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without', 'holds no picture of the other half')):
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'X', good)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'X', 'none')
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


def route_sections(handle, launcher):
    s6, run = handle
    before = s6.m.s0.marked
    try:
        s6.setup_steps(run, launcher, STEPS)
    except Exception as problem:
        line('section "setup"', 'ERROR: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    s6.m.guarded('owner', s6.m.owner, run)
    if 'S' in s6.FAILS:
        FAILS.add('S')
    other = s6.m.s0.marked - before
    if other and 'S' not in s6.FAILS:
        FAILS.add('X')
    MARKED[0] += other


ORDER = 'SIHBLTOECX'
NAMES_OF = {'S': 'the setup did not install both steps', 'I': "the step's install (on)", 'H': 'the hand: the top half (each body the key offered)',
            'B': 'the other half kept the game\'s texture (untouched on the default light)', 'L': 'the light levers of each mode, per half', 'T': 'the thrown puck and the disc',
            'O': "off (the game's look back)", 'E': 'the second entry', 'C': 'the pictures as numbers', 'X': 'anything else (see the marked lines)'}


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    logs = os.path.join(ROOT, 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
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
        sections.append(('route', lambda: route_sections(handle, launcher)))
    sections.append(('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))))
    if reached:
        sections.append(('states', lambda: states(files)))
    sections.append(('read-game', lambda: read_game(files)))
    sections.append(('install', lambda: install(files, holder['text'], owner)))
    sections.append(('hand', lambda: hand(files, owner)))
    sections.append(('reads-on', lambda: reads_on(files, owner)))
    sections.append(('throw', lambda: throw(files, owner)))
    sections.append(('off', lambda: off(files, holder['text'])))
    sections.append(('entry-2', lambda: entry2(files)))
    sections.append(('game-state', lambda: game_state(files)))
    sections.append(('pictures', lambda: pictures(files, logs, tag, owner)))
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
        said, why = 'Y', ("the step painted the top half of the puck in hand in the next body's picture for every body the key offered and "
                          "kept the other half the game's (untouched on the default light), wrote and read back the levers of each "
                          "light mode on its half, painted the thrown puck's and the disc's top half, gave the game's materials back at "
                          "off and was gone at the second entry; the numbers of every single picture with the step on agree (a person "
                          "judges the pictures themselves, and the light from the series)")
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
