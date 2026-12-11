"""Read the result files of the three-body stage 8 session (tag threebody8: the puck painted in the colour of the body it
will move). File-only.

usage: read-three-body-stage8.py <tag> [--logs DIR]

Stage 8 is stage 7's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries; the live launcher installs mod/three-body-puck-key.js and mod/three-body-colours.js itself) with stage 3's
session-runner.patch (the runner only). The session sends the candidate step mod/candidate/three-body-puck-paint.js by
the runner's 'script:' stage (words on, state, off); the probes take the puck out, press the puck key by its action name
(mod/probe/three-body-key-walk.js 'arm'), read the puck's materials and take pictures of the screen.
Terms: tools/pending/three-body/stage8/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader,
with 42 setup steps), then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the
terms need that is missing or wrong. Before the last OUTCOME line it prints the ANSWER: Y, or one letter per failing
group in this order: S setup, I the step's install, H the hand (per body), T the thrown puck and the disc, O off (the
game's look back), E the second entry, C the colour numbers of the screen pictures, X anything else; '-' when the outcome
is not A. Exit code 0 only for Y with no line marked !!.

The screen pictures (logs/shot-<tag>-*.png) are read as numbers only: in the region where the puck is held, the share of
strongly coloured pixels in five hue bands. Nothing of a picture is printed, copied or kept. Whether a player sees the
cue is judged by a person looking at the pictures; these numbers say only whether the shares tell the colours apart.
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
COLOUR = 'Base Color + Linework'

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PAINT = 'script:mod/candidate/three-body-puck-paint.js:'

# The stage list (terms.md, "The stage list"). Each picture of the screen comes right after a key-walk 'state' (the body
# in control, the next body, the puck in hand, the throw's state at that moment), and each picture with the step on right
# after the step's own 'state' as well. c1 = the body in control at the start, c2 = the body the gate's throw put in
# control; -1 = the next body when the puck first came out in that body, -2 = the next body after one press of the key.
PLAN = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
        (PAINT + 'state', 'paint-before'),
        (P + 'take-out:3', 'take-out-1'), (P + 'read', 'read-game'), (P + 'page-2', 'read-game-page-2'),
        (KW + 'state', 'kw-c1-game-1'), (S + 'shot-c1-game-1:1', 'shot-c1-game-1'), (P + 'put-away:2', 'put-away-1'),
        (KW + 'arm', 'arm-1'), (P + 'take-out:4', 'take-out-2'), (KW + 'state', 'kw-c1-game-2'), (S + 'shot-c1-game-2:1', 'shot-c1-game-2'),
        (PAINT + 'on:2', 'on'), (PAINT + 'state', 'paint-c1-paint-2'), (KW + 'state', 'kw-c1-paint-2'), (S + 'shot-c1-paint-2:1', 'shot-c1-paint-2'),
        (P + 'put-away:2', 'put-away-2'), ('idle', None),
        (KW + 'arm', 'arm-2'), (P + 'take-out:4', 'take-out-3'), (PAINT + 'state', 'paint-c1-paint-1'), (KW + 'state', 'kw-c1-paint-1'),
        (S + 'shot-c1-paint-1:1', 'shot-c1-paint-1'), (P + 'put-away:4', 'put-away-3'), ('idle', None),
        (KW + 'state', 'kw-before-gate'), (P + 'watch', 'watch'), ('gate', None), ('idle', None),
        (P + 'watched', 'watched'), (P + 'page-2', 'watched-page-2'), (PAINT + 'state', 'paint-after-gate'),
        (F, 'facts-after-gate'), (KW + 'state', 'key-after-gate'), (CR + 'state', 'colours-after-gate'),
        (P + 'take-out:3', 'take-out-4'), (PAINT + 'state', 'paint-c2-paint-1'), (KW + 'state', 'kw-c2-paint-1'),
        (S + 'shot-c2-paint-1:1', 'shot-c2-paint-1'), (P + 'put-away:2', 'put-away-4'),
        (KW + 'arm', 'arm-3'), (P + 'take-out:4', 'take-out-5'), (PAINT + 'state', 'paint-c2-paint-2'), (KW + 'state', 'kw-c2-paint-2'),
        (S + 'shot-c2-paint-2:1', 'shot-c2-paint-2'),
        (PAINT + 'off:1', 'off'), (KW + 'state', 'kw-c2-off-2'), (S + 'shot-c2-off-2:1', 'shot-c2-off-2'),
        (P + 'read', 'read-off'), (P + 'page-2', 'read-off-page-2'), (P + 'put-away:2', 'put-away-5'), ('idle', None),
        (KW + 'arm', 'arm-4'), (P + 'take-out:4', 'take-out-6'), (KW + 'state', 'kw-c2-game-1'), (S + 'shot-c2-game-1:1', 'shot-c2-game-1'),
        (P + 'put-away:2', 'put-away-6'), (S + 'state', 'shots-1'), (PAINT + 'state', 'paint-ended'), (P + 'dispose', 'dispose-1'),
        (KW + 'state', 'key-end-1'),
        ('threebody', None), ('leave', None), ('reenter', None),
        (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (PAINT + 'state', 'paint-entry-2'),
        (P + 'take-out:3', 'take-out-e2'), (P + 'read', 'read-2'), (P + 'page-2', 'read-2-page-2'),
        (KW + 'state', 'kw-e2-game'), (S + 'shot-e2-game:1', 'shot-e2-game'), (P + 'put-away:2', 'put-away-e2'),
        (S + 'state', 'shots-2'), (P + 'dispose', 'dispose-2'),
        ('threebody', None), ('leave', None)]
STAGES = [s for s, _ in PLAN]
# The pictures in the order they are asked; the runner moves them to logs/shot-<tag>-<nnn>.png in the order written.
SHOTS = ['c1-game-1', 'c1-game-2', 'c1-paint-2', 'c1-paint-1', 'c2-paint-1', 'c2-paint-2', 'c2-off-2', 'c2-game-1', 'e2-game']
# Each picture with the step on, and the picture of the game's look with the same body in control and the same next
# body (so the same throw arc, which mod/three-body-colours.js colours by the next body, is in both).
PAIRS = [('c1-paint-1', 'c1-game-1'), ('c1-paint-2', 'c1-game-2'), ('c2-paint-1', 'c2-game-1'), ('c2-paint-2', 'c2-off-2')]
PAINT_STATES = ['paint-c1-paint-2', 'paint-c1-paint-1', 'paint-c2-paint-1', 'paint-c2-paint-2']
# Which key-walk 'state' follows each 'arm' (its record of the press).
ARM_READ = [('arm-1', 'kw-c1-game-2'), ('arm-2', 'kw-c1-paint-1'), ('arm-3', 'kw-c2-paint-2'), ('arm-4', 'kw-c2-game-1')]

# The picture region where the puck is held, as fractions of the picture's width and height: MEASURED on the threebody7c
# pictures (1280 by 720): the pixels that differ by more than 24 in a channel between shot-threebody7c-001 and -003 (the
# game's look and the pictures crosswise) lie between x 160 and 732 and y 424 and 714 (1st to 99th percentile); the same
# between -001 and -002 and between -001 and -004 (the puck sways): x 150 to 752, y 440 to 716 (5th to 99th).
REGION = (0.10, 0.60, 0.55, 1.0)
# Hue bands in degrees (start inclusive, end exclusive; red wraps). A pixel counts as strongly coloured when its largest
# channel is at least 64 and its HSV saturation at least 0.5. The automatic first pass paints yellow (hue 60), blue
# (hue 194) and red (hue 1) (MEASURED by the first author on the ready files; tools/prepare-puck-textures.py tint).
BANDS = [('red', 340, 20), ('orange', 20, 40), ('yellow', 40, 75), ('olive', 75, 160), ('blue', 175, 255)]
BODY_BANDS = ('yellow', 'blue', 'red')
# A band counts as risen when its share is at least RISE percentage points above the share in the paired picture of the
# game's look. MEASURED: across the seven pictures of the puck in hand with the game's look (threebody7b 001 to 003,
# threebody7c 001 to 004) the shares in this region spread by at most 2.82 points (blue, 0.97 to 3.79); yellow by
# 0.72, red by 0.07. RISE is twice the largest spread.
RISE = 5.6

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
    # Measured in the step's own compact form (no spaces after ',' and ':'), as the step bounds and sends it; the
    # default json.dumps adds a space after each separator and would overstate a reply near the bound (checker).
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


# ---------------------------------------------------------------- 2. the two steps at each entry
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


# ---------------------------------------------------------------- 3. the read of the puck in hand (the probe's read)
def materials_of(files, role, page_role):
    mats = {}
    for r in (role, page_role):
        d = at(files, r)
        if d and isinstance(d.get('materials'), dict):
            mats.update(d['materials'])
    return mats


def colour_of(mats, path, depth=0):
    d = mats.get(path)
    if not isinstance(d, dict) or depth > 10:
        return None
    for t in d.get('textures') or []:
        if isinstance(t, list) and t and t[0] == COLOUR:
            return t[1]
    return colour_of(mats, d.get('parent'), depth + 1) if d.get('parent') else None


def hand_slots(files, role, page_role):
    """[[material path, colour texture name], ...] of the puck in hand as the probe's read found it, and in-hand."""
    d = at(files, role)
    hand = ((d or {}).get('subjects') or {}).get('hand') or {}
    mats = materials_of(files, role, page_role)
    slots = [[p, short(colour_of(mats, p))] for mesh in hand.get('meshes') or [] for p in mesh.get('slots') or []]
    return slots, hand.get('in-hand'), hand.get('throw-state')


def read_game(files):
    head("3. Before the step: the puck in hand with the game's materials (the probe's read)")
    d = at(files, 'paint-before')
    line('the step before on: present', d.get('present') if d else 'MISSING', where('paint-before', 'present'),
         d is not None and d.get('present') is False, 'I', 'false (nothing installed it)')
    slots, inhand, throw = hand_slots(files, 'read-game', 'read-game-page-2')
    line('puck in hand, throw state', [inhand, throw], where('read-game', 'subjects.hand'), inhand is True, 'X', '[true, "Targeting"]')
    line('the slots (material, colour texture)', [[short(p), t] for p, t in slots] or 'MISSING', where('read-game', 'materials'),
         sorted(t for _, t in slots if t) == [BCL, BCL2], 'X', 'the two colour textures %s and %s' % (BCL, BCL2))
    return slots


# ---------------------------------------------------------------- 4. the install
def install(files, text):
    head("4. The step's on (installs; loads each body's two pictures from runtime/puck-textures/ready/<body>/)")
    d = at(files, 'on')
    if d is None:
        line('on', 'MISSING', where('on'), False, 'I')
        return
    line('installed, bodies', [d.get('installed'), d.get('bodies')], where('on'), [d.get('installed'), d.get('bodies')] == [True, 3], 'I', '[true, 3]')
    line('folder source', d.get('folder-source'), where('on', 'folder-source'), d.get('folder-source') == 'logs-folder', 'I', '"logs-folder" (the runner\'s logs folder)')
    line('an earlier install put back', d.get('disposed-earlier'), where('on', 'disposed-earlier'), d.get('disposed-earlier') is None, 'I', 'null (none)')
    line('colour textures found on the item', d.get('textures'), where('on', 'textures'), sorted(d.get('textures') or []) == [BCL, BCL2], 'I', [BCL, BCL2])
    loaded = d.get('loaded') or {}
    line('pictures loaded per body', loaded, where('on', 'loaded'), all(loaded.get(b) == 2 for b in NAMES), 'I', 'two for each of alpha, beta, omega')
    rep = d.get('report') or {}
    for b in NAMES:
        pics = ((rep.get('bodies') or {}).get(b) or {}).get('pictures') or []
        # 'held' is the step asking the engine whether the picture is still alive (version 2 of the step); 'lost' counts
        # the times it was found gone and loaded again. A reply without 'lost' (version 1) is read as before.
        line('%s: pictures (texture, loaded, held, lost, width, height, error)' % b,
             [[p.get('texture'), p.get('loaded'), p.get('held'), p.get('lost'), p.get('width'), p.get('height'), p.get('error')] for p in pics] or 'MISSING',
             where('on', 'report.bodies.' + b),
             len(pics) == 2 and all(p.get('loaded') is True and p.get('held') is True and p.get('lost') in (0, None) for p in pics), 'I',
             'two, loaded and held, none lost')
    errs = rep.get('errors') or {}
    line("the step's errors at on", [errs.get('count'), errs.get('last')], where('on', 'report.errors'), errs.get('count') == 0, 'I', '[0, []]')
    line('in control, next at on', [name_of(d.get('in-control')), name_of(d.get('next'))], where('on'))
    ms = stage_time(text, PAINT + 'on:2', 'on')
    line('on: ms from the stage line to its reply (MEASURED; the round trip is in it; six pictures loaded)', ms if ms is not None else 'not found',
         'hands-off-<tag>.txt')


# ---------------------------------------------------------------- 5. the hand, per body
def kw_now(files, role):
    d = at(files, role)
    return (d or {}).get('now') or {}


def hand(files):
    head('5. The hand: per picture with the step on, what the step says the two slots show (the next body\'s pictures)')
    shown = []
    for role in PAINT_STATES:
        d = at(files, role)
        label = role[len('paint-'):]
        if d is None:
            line('%s: the step\'s state' % label, 'MISSING', where(role), False, 'H')
            shown.append(None)
            continue
        nxt, ctl = d.get('next'), d.get('in-control')
        line('%s: active, in control, next' % label, [d.get('active'), name_of(ctl), name_of(nxt)], where(role),
             d.get('active') is True and name_of(nxt) is not None and nxt != ctl, 'H', '[true, a body, another body]')
        rows = [s for s in d.get('slots') or [] if isinstance(s, dict) and s.get('part') == 'hand']
        want = name_of(nxt)
        line('%s: hand slots (texture, shows, reads back, holds ours, not taken)' % label,
             [[s.get('texture'), s.get('shows'), s.get('reads-back'), s.get('holds-ours'), s.get('not-taken')] for s in rows] or 'none',
             where(role, 'slots'),
             len(rows) == 2 and sorted(s.get('texture') for s in rows) == [BCL, BCL2] and want is not None and
             all(s.get('shows') == want and s.get('reads-back') is True and s.get('holds-ours') is True and s.get('not-taken') is False for s in rows),
             'H', 'two rows, %s and %s, each showing %s, reading back, holding ours' % (BCL, BCL2, want))
        # Printed, not judged: how often each hand slot was painted and written again after the game set it back
        # (MEASURED here for the first time: whether the game sets the puck's materials back at all).
        line('%s: hand slots (texture, painted, written again)' % label,
             [[s.get('texture'), s.get('applied'), s.get('reapplied')] for s in rows] or 'none', where(role, 'slots'))
        line('%s: the step\'s counts' % label, d.get('counts'), where(role, 'counts'))
        per = d.get('bodies') or {}
        held = {b: [[p.get('texture'), p.get('loaded'), p.get('held'), p.get('lost')] for p in (per.get(b) or {}).get('pictures') or []] for b in NAMES}
        line('%s: pictures per body (texture, loaded, held = still alive, lost)' % label, held, where(role, 'bodies'),
             all(len(v) == 2 and all(x[1] is True and x[2] is True and x[3] in (0, None) for x in v) for v in held.values()), 'H',
             'two loaded and held for each body, none lost')
        errs = d.get('errors') or {}
        line('%s: errors (count, last)' % label, [errs.get('count'), errs.get('last')], where(role, 'errors'), errs.get('count') == 0, 'H', '[0, []]')
        now = kw_now(files, 'kw-' + label)
        line('%s: key-walk at the picture: in control, next, puck in hand, throw state' % label,
             [name_of(now.get('in-control-index')), name_of(now.get('next-index')), now.get('puck-in-hand'), now.get('throw-state')],
             where('kw-' + label, 'now'),
             now.get('next-index') == nxt and now.get('in-control-index') == ctl and now.get('puck-in-hand') is True, 'H',
             'the same bodies as the step\'s state, the puck in hand')
        line('%s: the puck key\'s last choice (to)' % label, (d.get('puck-key') or {}).get('last-choice-to'), where(role, 'puck-key'))
        shown.append(want)
    for role, kw in ARM_READ:
        a = at(files, role)
        run = (a or {}).get('run') or {}
        k = at(files, kw)
        seqs = [s for s in (k or {}).get('sequences') or [] if isinstance(s, dict) and s.get('name') == 'arm']
        last = seqs[-1] if seqs else {}
        recs = {r.get('name'): r for r in last.get('records') or [] if isinstance(r, dict)}
        before = (recs.get('armed') or {}).get('next-index')
        after = (recs.get('after-arm') or {}).get('next-index')
        line('%s: started; pressed; next before, after the press' % role,
             [run.get('started'), (last.get('findings') or {}).get('pressed'), name_of(before), name_of(after)], where(role, 'run') + ' and ' + where(kw, 'sequences'),
             run.get('started') is True and (last.get('findings') or {}).get('pressed') is True and before is not None and after is not None and before != after,
             'H', '[true, true, one body, the other]')
    c1 = [shown[0], shown[1]]
    c2 = [shown[2], shown[3]]
    line('first body in control: the two bodies the key offered, shown', c1, where('paint-c1-paint-2') + ', ' + where('paint-c1-paint-1'),
         None not in c1 and c1[0] != c1[1], 'H', 'two different bodies')
    line('second body in control: the two bodies the key offered, shown', c2, where('paint-c2-paint-1') + ', ' + where('paint-c2-paint-2'),
         None not in c2 and c2[0] != c2[1], 'H', 'two different bodies')
    line('every body shown on the puck in hand at least once', sorted(set(x for x in shown if x)), 'the four states above',
         sorted(set(x for x in shown if x)) == sorted(NAMES), 'H', NAMES)


# ---------------------------------------------------------------- 6. the thrown puck and the disc
def throw(files):
    head('6. The thrown puck and the disc with the step on (the runner\'s gate throws; the probe watches)')
    k = kw_now(files, 'key-after-gate')
    body = name_of(k.get('in-control-index'))
    line('after the gate: the body in control (the body the puck moved)', body, where('key-after-gate', 'now.in-control-index'), body is not None, 'T', 'a body')
    before = kw_now(files, 'kw-before-gate')
    line('before the gate: in control, next, puck in hand', [name_of(before.get('in-control-index')), name_of(before.get('next-index')), before.get('puck-in-hand')],
         where('kw-before-gate', 'now'), before.get('puck-in-hand') is False, 'X', 'the puck away (the gate takes it out)')
    st =(at(files, 'kw-before-gate') or {}).get('state') or {}
    line('before the gate: no key-walk sequence running', st.get('running'), where('kw-before-gate', 'state.running'), st.get('running') is False, 'X', 'false')
    d = at(files, 'paint-after-gate')
    if d is None:
        line("the step's state after the gate", 'MISSING', where('paint-after-gate'), False, 'T')
        return
    ch = d.get('changes') or {}
    last = [c for c in ch.get('last') or [] if isinstance(c, dict)]
    line('changes (total, listed)', [ch.get('total'), len(last)], where('paint-after-gate', 'changes'))
    for part in ('flight', 'disc'):
        rows = [[c.get('slot'), c.get('texture'), c.get('from'), c.get('to')] for c in last if c.get('part') == part]
        painted = [r for r in rows if r[3] == body]
        line('%s: changes (slot, texture, from, to)' % part, rows or 'none listed', where('paint-after-gate', 'changes.last'),
             body is not None and sorted(r[1] for r in painted) == [BCL, BCL2], 'T',
             'both colour textures painted %s%s' % (body, '' if len(last) >= (ch.get('total') or 0) else ' (NOTE: earlier changes were dropped from the list)'))
    errs = d.get('errors') or {}
    bad = [e for e in errs.get('last') or [] if re.match(r'(paint|instance|give back) (flight|disc)', str(e))]
    line('errors of the thrown puck or the disc', bad or 'none', where('paint-after-gate', 'errors.last'), not bad, 'T', 'none')
    line('errors (count, last)', [errs.get('count'), errs.get('last')], where('paint-after-gate', 'errors'), errs.get('count') == 0, 'T', '[0, []]')
    line('counts', d.get('counts'), where('paint-after-gate', 'counts'))
    line('active after the gate', d.get('active'), where('paint-after-gate', 'active'), d.get('active') is True, 'T', 'true')
    w = at(files, 'watched')
    if w is None:
        line('the watch of the throw', 'MISSING', where('watched'), False, 'X')
        return
    mats = materials_of(files, 'watched', 'watched-page-2')
    for k2 in ('flight', 'disc'):
        s = (w.get('subjects') or {}).get(k2)
        if not s:
            line('watch: %s seen' % k2, 'not seen (listed, not judged)', where('watched', 'subjects.' + k2))
            continue
        for part in ('first', 'settled'):
            sub = s.get(part) or {}
            for mesh in sub.get('meshes') or []:
                slots = [[short(p), short(colour_of(mats, p)), (mats.get(p) or {}).get('class')] for p in mesh.get('slots') or []]
                line('watch: %s (%s, %s ms): mesh, slots (material, colour texture, class); listed, not judged' % (
                    k2, part, s.get('first-ms') if part == 'first' else s.get('settled-ms')), [short(mesh.get('mesh-asset')), slots], where('watched', 'subjects.' + k2))
    line('watch ended', (w.get('watch') or {}).get('why'), where('watched', 'watch.why'))


# ---------------------------------------------------------------- 7. off
def off(files, game_slots, text):
    head("7. Off: the step put back and ended; the puck in hand shows the game's materials again")
    d = at(files, 'off')
    if d is None:
        line('off', 'MISSING', where('off'), False, 'O')
    else:
        rep = d.get('report') or {}
        line('present, off, active after', [d.get('present'), d.get('off'), rep.get('active')], where('off'),
             [d.get('present'), d.get('off'), rep.get('active')] == [True, True, False], 'O', '[true, true, false]')
        back = [r for r in rep.get('restored') or [] if isinstance(r, dict)]
        line('restored (part, slot, texture, restored)', [[r.get('part'), r.get('slot'), r.get('texture'), r.get('restored')] for r in back] or 'none',
             where('off', 'report.restored'),
             len([r for r in back if r.get('part') == 'hand' and r.get('restored') is True]) == 2 and all(r.get('restored') in (True, 'not ours') for r in back),
             'O', 'both hand slots true; every row true or "not ours"')
        held = [p.get('held') for b in NAMES for p in (((rep.get('bodies') or {}).get(b) or {}).get('pictures') or [])]
        line('pictures let go', held, where('off', 'report.bodies'), held and not any(held), 'O', 'every held false')
        ms = stage_time(text, PAINT + 'off:1', 'off')
        line('off: ms from the stage line to its reply (MEASURED; the round trip is in it)', ms if ms is not None else 'not found', 'hands-off-<tag>.txt')
    slots, inhand, throw_state = hand_slots(files, 'read-off', 'read-off-page-2')
    line('after off: puck in hand, throw state', [inhand, throw_state], where('read-off', 'subjects.hand'), inhand is True, 'O', '[true, "Targeting"]')
    line("after off: the slots (material, colour texture) as before on", [[short(p), t] for p, t in slots] or 'MISSING', where('read-off', 'materials'),
         bool(slots) and slots == game_slots, 'O', [[short(p), t] for p, t in game_slots])
    e = at(files, 'paint-ended')
    v = [e.get('active'), e.get('ended-why'), len(e.get('slots') or [])] if e else 'MISSING'
    line('the step after off: active, ended why, slots listed', v, where('paint-ended'), v == [False, 'off', 0], 'O', '[false, "off", 0]')


# ---------------------------------------------------------------- 8. the second entry
def entry2(files, game_slots):
    head("8. The second range entry: the step is not there or not active; the puck's slots are the game's")
    d = at(files, 'paint-entry-2')
    v = [d.get('present'), d.get('active')] if d else 'MISSING'
    line('the step at the second entry: present, active', v, where('paint-entry-2'),
         d is not None and (d.get('present') is False or d.get('active') is False), 'E', 'present false, or active false')
    slots, inhand, throw_state = hand_slots(files, 'read-2', 'read-2-page-2')
    line('puck in hand, throw state', [inhand, throw_state], where('read-2', 'subjects.hand'), inhand is True, 'E', '[true, "Targeting"]')
    line("the slots (material, colour texture) as in the first entry before on", [[short(p), t] for p, t in slots] or 'MISSING', where('read-2', 'materials'),
         bool(slots) and slots == game_slots, 'E', [[short(p), t] for p, t in game_slots])
    for role in ('dispose-1', 'dispose-2'):
        x = at(files, role)
        line('%s: present, restored' % role, [x.get('present'), x.get('restored')] if x else 'MISSING', where(role), x is not None, 'X')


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
    if mx == r:
        h = ((g - b) / d) % 6
    elif mx == g:
        h = (b - r) / d + 2
    else:
        h = (r - g) / d + 4
    return h * 60


def shares(path):
    """Per band the share (percent) of strongly coloured pixels in REGION, every second pixel across and down; or the
    reason it could not be read. Nothing of the picture is kept."""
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
    out = dict((k, round(100.0 * v / n, 2)) for k, v in count.items()) if n else None
    return out, '%d by %d, %d pixels counted' % (w, h, n)


def pictures(files, logs, tag):
    head('9. The pictures of the screen as numbers (logs/shot-<tag>-*.png)')
    print('   Whether a player sees the cue is judged by a person looking at the pictures. The numbers below are the share (percent)')
    print('   of strongly coloured pixels (largest channel 64 or more, HSV saturation 0.5 or more) in each hue band, in the region')
    print('   x %d%% to %d%%, y %d%% to %d%% of the picture (where the puck is held), every second pixel across and down; a band has' % tuple(int(100 * v) for v in REGION))
    print('   risen when it is %.1f points above the paired picture of the game\'s look (twice the largest spread MEASURED' % RISE)
    print('   between pictures of the same look).')
    asked = []
    for role in ('shots-1', 'shots-2'):
        d = at(files, role)
        for a in (d or {}).get('asked') or []:
            if isinstance(a, list) and len(a) > 1 and a not in asked:
                asked.append(a)
    labels = [a[1] for a in sorted(asked, key=lambda a: a[0] if isinstance(a[0], (int, float)) else 0)]
    line('pictures asked (labels, in order)', labels or 'MISSING', where('shots-1', 'asked') + ' and ' + where('shots-2', 'asked'), labels == SHOTS, 'X', SHOTS)
    files_ = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('picture files of this session', [os.path.basename(x) for x in files_] or 'none', 'logs/shot-%s-*.png' % tag, len(files_) == len(SHOTS), 'X',
         '%d files' % len(SHOTS))
    if labels != SHOTS or len(files_) != len(SHOTS):
        line('the colour numbers', 'not read: which file is which picture is not established (labels or file count differ)', 'logs/shot-%s-*.png' % tag, False, 'C')
        return
    numbers = {}
    for label, path in zip(SHOTS, files_):
        s, why = shares(path)
        now = kw_now(files, 'kw-' + label)
        numbers[label] = s
        line('%s (%s): in control, next, puck in hand, throw state' % (label, os.path.basename(path)),
             [name_of(now.get('in-control-index')), name_of(now.get('next-index')), now.get('puck-in-hand'), now.get('throw-state')],
             where('kw-' + label, 'now'), now.get('puck-in-hand') is True, 'X', 'the puck in hand')
        line('%s: shares in the region (%s)' % (label, why), s if s is not None else 'not read', os.path.basename(path), s is not None, 'C')
    for paint, game in PAIRS:
        a, b = numbers.get(paint), numbers.get(game)
        np_, ng = kw_now(files, 'kw-' + paint), kw_now(files, 'kw-' + game)
        same = [np_.get('in-control-index'), np_.get('next-index')] == [ng.get('in-control-index'), ng.get('next-index')] and np_.get('next-index') is not None
        line('%s against %s: the same body in control and the same next body' % (paint, game),
             [[name_of(np_.get('in-control-index')), name_of(np_.get('next-index'))], [name_of(ng.get('in-control-index')), name_of(ng.get('next-index'))]],
             where('kw-' + paint, 'now') + ', ' + where('kw-' + game, 'now'), same, 'X', 'the same pair of bodies')
        st = at(files, 'paint-' + paint)
        body = name_of((st or {}).get('next'))
        if a is None or b is None:
            line('%s: the colour named' % paint, 'not read', 'the two pictures', False, 'C')
            continue
        rise = dict((k, round(a[k] - b[k], 2)) for k in a)
        line('%s: rise over %s, per band (points)' % (paint, game), rise, 'the two pictures')
        top = max(BODY_BANDS, key=lambda k: rise[k])
        named = top if rise[top] >= RISE else None
        want = COLOUR_OF.get(body)
        line('%s: the colour named by the numbers; the body the step shows; its colour' % paint, [named or 'none', body, want],
             where('paint-' + paint, 'next'), want is not None and named == want, 'C', 'the colour of the body the step shows')
    g = [numbers.get(x) for x in ('c1-game-1', 'c1-game-2', 'c2-off-2', 'c2-game-1', 'e2-game')]
    if all(x is not None for x in g):
        spread = dict((k, round(max(x[k] for x in g) - min(x[k] for x in g), 2)) for k in g[0])
        line("the game's look: spread of each band over its five pictures (listed, not judged)", spread, 'c1-game-1, c1-game-2, c2-off-2, c2-game-1, e2-game')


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
            ('the paint step is not in the launcher', r'the live launcher (does not name|NAMES) the paint step', 'does not name')):
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'X', good)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'X', 'none')
    a, b = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, x))) for x in ('before', 'after'))
    line('runtime/puck-textures: files (names, sizes, times) before and after the run', 'the same (%d files)' % len(a) if a and a == b else [len(a), len(b)],
         '%s-puck-textures-before.txt, -after.txt' % tag, bool(a) and a == b, 'X', 'the same lists: nothing written there')
    ready = [l for l in a if re.search(r'[\\/]ready[\\/](alpha|beta|omega)[\\/]T_DualityPuck_BCL(_02)?\.png$', l)]
    line('ready pictures present before the run', len(ready), '%s-puck-textures-before.txt' % tag, len(ready) == 6, 'X', 6)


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


ORDER = 'SIHTOECX'
NAMES_OF = {'S': 'the setup did not install both steps', 'I': "the step's install (on)", 'H': 'the hand (each body the key offered)',
            'T': 'the thrown puck and the disc', 'O': "off (the game's look back)", 'E': 'the second entry',
            'C': "the colour numbers of the screen pictures", 'X': 'anything else (see the marked lines)'}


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
    holder = {'text': [], 'game': []}
    sections = []
    if handle and reached:
        sections.append(('route', lambda: route_sections(handle, launcher)))
    sections.append(('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))))
    if reached:
        sections.append(('states', lambda: states(files)))
    sections.append(('read-game', lambda: holder.__setitem__('game', read_game(files))))
    sections.append(('install', lambda: install(files, holder['text'])))
    sections.append(('hand', lambda: hand(files)))
    sections.append(('throw', lambda: throw(files)))
    sections.append(('off', lambda: off(files, holder['game'], holder['text'])))
    sections.append(('entry-2', lambda: entry2(files, holder['game'])))
    sections.append(('pictures', lambda: pictures(files, logs, tag)))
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
        said, why = 'Y', ("the step painted the puck in hand in the next body's pictures for every body the key offered, the thrown puck "
                          "and the disc, put the game's materials back at off and was gone at the second entry; the numbers of every "
                          "picture with the step on name the body's colour (a person judges the pictures themselves)")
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
