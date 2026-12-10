"""Read the result files of the three-body stage 5 session (tag threebody5). File-only.

usage: read-three-body-stage5.py <tag> [--full] [--logs DIR]

Stage 5 is stage 2's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries) with one step on it: mod/three-body-colours.js (sent for this session from a copy at
mod/candidate/three-body-colours.js) colours the puck's glow and effects in the colour of the body the puck will move,
and names the waiting bodies' own markers alpha, beta and omega. Three throws through the gate, one from each body.
Terms: tools/pending/three-body/stage5/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision), then one line per
reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is missing or
wrong. Before the last OUTCOME line it prints the ANSWER: C (all parts coloured and the labels set) or one letter
per failing group, in this order: T trail, H hand arcs, D disc path or ring or emissive, F first moments (step version 2
on), L labels, R something kept writing over ours, U originals not restored, X anything else; '-' when the outcome is not A. Exit code 0 only for
the answer C with no line marked !!, else 1.

Replies are matched by their script stage number in PLAN below (the same list make_stage5_cmd.py writes into
run-stage5.cmd), and the transcript's own stage list is checked against it. The route's sections (the session, the
setup steps, the bridge) are the stage 2 reader's, and the line format, the marks and the run object are the stage 1
reader's; both are loaded as they are. The pictures are listed for a person to judge; this reader judges none.
"""
import glob
import importlib.util
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('stage2_reader', os.path.join(HERE, 'read-three-body-stage2.py'))
s2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(s2)
m = s2.m
MISSING = m.MISSING

# ---------------------------------------------------------------- the colours (terms: "The colours")
NAMES = ['alpha', 'beta', 'omega']
HUE = [[1, 0.9911, 0.0018], [0, 0.557, 1], [1, 0.0018, 0]]
STRENGTH = {'hand-arcs': 1, 'trail': 10, 'path': 1, 'ring': 1, 'disc-emissive': 10}
# A reading counts as the wanted colour when every channel is within 0.005 plus 0.1 % of the wanted value.
TOL_ABS, TOL_REL = 0.005, 0.001


def wanted(kind, body, alpha=1):
    return [round(v * STRENGTH[kind], 4) for v in HUE[body]] + [alpha]


def marker_colour(body):
    return list(HUE[body])


def as_list(v):
    if isinstance(v, dict) and all(k in v for k in 'rgba'):
        return [v['r'], v['g'], v['b'], v['a']]
    if isinstance(v, list) and len(v) == 4 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v):
        return v
    return None


def close(got, want, rgb_only=False):
    g = as_list(got)
    if g is None and rgb_only and isinstance(got, list) and len(got) >= 3:
        g = got
    if g is None:
        return False
    n = 3 if rgb_only else 4
    return all(isinstance(g[i], (int, float)) and abs(g[i] - want[i]) <= TOL_ABS + TOL_REL * abs(want[i]) for i in range(n))


# ---------------------------------------------------------------- the stage list (run-stage5.cmd is made from it)
F = 'script:mod/probe/three-body-facts.js:read'
R = 'script:mod/probe/three-body-colour-read.js:'
K = 'script:mod/candidate/three-body-colours.js:'
L = 'script:mod/probe/three-body-look.js:'
S = 'script:mod/probe/screen-shot.js:'
SWAP = 'script:mod/probe/first-aim-2.js:swap:4'
PLAN = []
# The three throws: which entry, the body planned in control (the game's ring from the first body), and its target.
THROWS = [('A', 1, 0, 1), ('B', 1, 2, 0), ('C', 2, 1, 2)]


def _add(stage, role=None):
    PLAN.append((stage, role))


def _throw(k):
    _add(F, 'facts-before-' + k)
    _add(R + 'watch', 'watch-' + k)
    _add(L + 'start', 'look-start-' + k)
    _add('gate')
    _add('idle')
    _add(L + 'collect', 'collect-' + k)
    _add(L + 'hand', 'hand-' + k)
    _add(L + 'flight', 'flight-' + k)
    _add(L + 'disc', 'disc-' + k)
    _add(R + 'watched', 'watched-' + k)
    _add(L + 'stop', 'look-stop-' + k)
    _add(R + 'state', 'state-' + k)
    _add(F, 'facts-after-' + k)


def _entry_tail(e, shot):
    _add(R + 'markers', 'markers-late-%d' % e)
    _add(S + 'follow-off')
    _add(S + shot)
    _add(S + 'state')
    _add(K + 'dispose', 'dispose-%d' % e)
    _add(R + 'state', 'state-dispose-%d' % e)
    _add(R + 'originals', 'originals-after-%d' % e)
    _add(R + 'markers', 'markers-after-%d' % e)
    _add('threebody')
    _add('leave')


_add('threebody')
_add(F + ':2', 'facts-first')
_add(F, 'facts-entry-1')
_add(R + 'originals', 'originals-1')
_add(R + 'markers', 'markers-before-1')
_add(K + 'install', 'install-1')
_add(R + 'state', 'state-install-1')
_add(R + 'markers', 'markers-install-1')
_add(S + 'shot-markers-1')
_add(S + 'follow-on')
_throw('A')
_add(SWAP, 'swap-1')
_add(F, 'facts-swap-1')
_throw('B')
_entry_tail(1, 'shot-after-1')
_add('reenter')
_add(F, 'facts-entry-2')
_add(R + 'originals', 'originals-2')
_add(R + 'markers', 'markers-before-2')
_add(K + 'install', 'install-2')
_add(R + 'state', 'state-install-2')
_add(R + 'markers', 'markers-install-2')
_add(SWAP, 'swap-2')
_add(F, 'facts-swap-2')
_add(S + 'shot-markers-2')
_add(S + 'follow-on')
_throw('C')
_entry_tail(2, 'shot-after-2')

STAGES = [s for s, _ in PLAN]


def _expected():
    """{script number: (file base, word)} and {role: script number}, numbered as the runner numbers 'script:' stages."""
    names, roles, n = {}, {}, 0
    for stage, role in PLAN:
        if stage.startswith('script:'):
            n += 1
            parts = stage.split(':')
            names[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
            if role:
                roles[role] = n
    return names, roles


EXPECTED, AT = _expected()
FAILS = set()


# ---------------------------------------------------------------- files
def replies(run):
    """Every script reply of the session by number: {n: {'n', 'name', 'base-word', 'data'}}."""
    found = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(.+)\.json$' % re.escape(run.tag))
    for p in glob.glob(os.path.join(run.logs, 'feel-%s-script-*.json' % run.tag)):
        hit = pattern.search(os.path.basename(p))
        if hit:
            found[int(hit.group(1))] = {'n': int(hit.group(1)), 'name': os.path.basename(p), 'base-word': hit.group(2), 'data': run.json(p)}
    return found


def at(files, role):
    """The reply at the role's number, or None if none came or another probe answered there (that is marked in 1d)."""
    n = AT[role]
    f = files.get(n)
    base, word = EXPECTED[n]
    if f is None or f['base-word'] != ('%s-%s' % (base, word) if word else base):
        return None
    return f


def get(f, path):
    if f is None:
        return MISSING
    try:
        return m.field(f, path)
    except Exception:
        return MISSING


def wh(f, path, role=None):
    if f is not None:
        return m.where(f, path)
    n = AT.get(role) if role else None
    return '(no reply at script %s)' % n if n else '(no such file)'


def judge(group, reading, value, where, ok, text):
    fits = False
    if value is not MISSING and value is not None and m.mark_of(value) != 'ERROR':
        try:
            fits = bool(ok(value))
        except Exception:
            fits = False
    m.need(reading, value, where, lambda v, f=fits: f, text)
    if not fits:
        FAILS.add(group)
    return fits


# ---------------------------------------------------------------- 1d. numbering
def stage_numbers(run):
    line = m.last(run.text('hands-off-%s.txt' % run.tag) or [], r'session \S+ starting: .*stages ')
    if line is MISSING:
        return None
    found, n = {}, 0
    for stage in line.split(' stages ', 1)[1].split(', '):
        parts = stage.strip().split(':')
        if parts[0] == 'script' and len(parts) > 1:
            n += 1
            found[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
    return found


def numbering(run, reached, files):
    m.head("1d. The session's stage list and the replies against the numbers this reader reads by")
    if not reached:
        m.note('not reached')
        return
    found = stage_numbers(run)
    wrong = MISSING if found is None else [[n, '%s:%s' % want, '%s:%s' % found.get(n, ('-', '-'))] for n, want in sorted(EXPECTED.items()) if found.get(n) != want]
    extra = [] if found is None else [n for n in found if n not in EXPECTED]
    ok = judge('X', 'the transcript\'s script stages = PLAN (%d)' % len(EXPECTED),
               wrong if wrong is MISSING else (wrong + [['extra', n] for n in extra] or 'all %d at their numbers' % len(EXPECTED)),
               'hands-off-%s.txt: session ... starting: stages' % run.tag, lambda v: isinstance(v, str), 'every one at its number (rows: number, expected, found)')
    misplaced = []
    for n, f in sorted(files.items()):
        want = EXPECTED.get(n)
        name = None if want is None else ('%s-%s' % want if want[1] else want[0])
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    judge('X', 'every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % run.tag,
          lambda v: isinstance(v, str), 'no reply of another probe or word at a number')
    missing = [n for n in sorted(EXPECTED) if n not in files]
    judge('X', 'script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % run.tag,
          lambda v: v == 'none', 'every script stage of PLAN answered')
    # Terms, "Must not change": the session copy of the step is not there afterwards, and the series file says so.
    series = m.series_of(run, quiet=True)
    judge('X', 'the session copy of the step deleted (series)', m.last(series, r'session copy of the step is gone|SESSION COPY OF THE STEP'),
          'series-%s.txt' % run.tag, lambda v: 'session copy of the step is gone' in v and '!!!!!' not in v,
          'the line "... is not there: the session copy of the step is gone"')
    return ok


# ---------------------------------------------------------------- 2. originals and markers before, the install
def originals_rows(f):
    rows = get(f, ['pucks'])
    out = {}
    for r in rows if isinstance(rows, list) else []:
        if isinstance(r, dict) and isinstance(r.get('arcs'), list) and r['arcs'] and isinstance(r['arcs'][0], dict):
            out[r.get('index')] = r['arcs'][0].get('colour')
    return out


def marker_rows(f):
    rows = get(f, ['markers'])
    return dict((r.get('index'), r) for r in rows if isinstance(r, dict)) if isinstance(rows, list) else {}


def before_and_install(run, files, e):
    m.head('2.%d Entry %d: the originals, the markers before, and the install' % (e, e))
    o = at(files, 'originals-%d' % e)
    m.line('step present before the install', get(o, ['step']), wh(o, ['step'], 'originals-%d' % e), counted=False)
    arcs = originals_rows(o)
    for i in range(3):
        m.line('original arcs Color, puck item of body %d' % i, arcs.get(i, MISSING), wh(o, ['pucks', i, 'arcs'], 'originals-%d' % e))
    mk = marker_rows(at(files, 'markers-before-%d' % e))
    mf = at(files, 'markers-before-%d' % e)
    for i in range(3):
        r = mk.get(i)
        m.line('marker of body %d before: label, colour, visible, texture' % i,
               [r.get('label'), r.get('colour'), r.get('visible'), r.get('texture')] if r else MISSING, wh(mf, ['markers', i], 'markers-before-%d' % e))
    ins = at(files, 'install-%d' % e)
    judge('X', 'install: installed with three bodies', [get(ins, ['installed']), get(ins, ['bodies'])], wh(ins, ['installed'], 'install-%d' % e),
          lambda v: v == [True, 3], 'installed true, bodies 3')
    m.line('install: attached to', get(ins, ['attached-to']), wh(ins, ['attached-to'], 'install-%d' % e), counted=False)
    st = at(files, 'state-install-%d' % e)
    pal = get(st, ['state', 'palette'])
    ok = isinstance(pal, dict) and all(isinstance(pal.get(NAMES[i]), dict) and all(close(pal[NAMES[i]].get(k), wanted(k, i)) for k in STRENGTH) for i in range(3))
    judge('X', "the step's palette = the terms' numbers", 'yes' if ok else (pal if pal is not MISSING else MISSING), wh(st, ['state', 'palette'], 'state-install-%d' % e),
          lambda v: v == 'yes', 'every part of every body as in the terms')
    return {'arcs': arcs, 'markers': mk}


# ---------------------------------------------------------------- 3. the labels
def labels(run, files, e, role, originals):
    f = at(files, role)
    rows = marker_rows(f)
    if not rows:
        judge('L', '%s: marker rows' % role, MISSING, wh(f, ['markers'], role), lambda v: False, 'three rows')
        return
    for i in range(3):
        r = rows.get(i)
        if not isinstance(r, dict):
            judge('L', '%s: body %d' % (role, i), MISSING, wh(f, ['markers', i], role), lambda v: False, 'a row')
            continue
        if r.get('in-control') is True:
            first = (originals.get(i) or {}).get('label')
            judge('L', '%s: body %d in control keeps the game\'s label' % (role, i), r.get('label'), wh(f, ['markers', i, 'label'], role),
                  lambda v, w=first: isinstance(w, str) and v == w, 'the label read before the install: %s' % m.show(first))
            continue
        judge('L', '%s: body %d waiting: label' % (role, i), r.get('label'), wh(f, ['markers', i, 'label'], role), lambda v, w=NAMES[i]: v == w, NAMES[i])
        judge('L', '%s: body %d waiting: icon colour (RGB)' % (role, i), r.get('colour'), wh(f, ['markers', i, 'colour'], role),
              lambda v, w=marker_colour(i): close(v, w, rgb_only=True), m.show(marker_colour(i)))
        m.line('%s: body %d visible, texture' % (role, i), [r.get('visible'), r.get('texture')], wh(f, ['markers', i], role), counted=False)
        if 'draw-label-on-top' in r:
            m.line('%s: body %d draw flags: label on top, distance, health' % (role, i), [r.get('draw-label-on-top'), r.get('draw-distance'), r.get('show-health')],
                   wh(f, ['markers', i], role), counted=False)


# ---------------------------------------------------------------- 4. one throw
def last_sample(rows):
    return rows[-1] if isinstance(rows, list) and rows else MISSING


def niagara_colour(f, path, ending):
    rows = get(f, path)
    if not isinstance(rows, list):
        return rows if rows is not MISSING else MISSING
    hits = [r for r in rows if isinstance(r, dict) and isinstance(r.get('asset'), str) and r['asset'].endswith(ending)]
    return hits[0].get('colour-parameter', MISSING) if hits else 'ERROR: no component with the asset %s' % ending


def reapplies(state):
    parts = get(state, ['state', 'parts'])
    marks = get(state, ['state', 'markers'])
    out = {}
    if isinstance(parts, dict):
        for k in STRENGTH:
            if isinstance(parts.get(k), dict):
                out[k] = parts[k].get('reapplied')
    if isinstance(marks, list):
        out['markers'] = sum(x.get('reapplied') or 0 for x in marks if isinstance(x, dict))
    return out


def throw(run, files, k, entry, planned, planned_target, prior_state, gate_name):
    m.head('4%s. Throw %s (entry %d; planned: body %d in control, target %d)' % (k, k, entry, planned, planned_target))
    fb, fa = at(files, 'facts-before-' + k), at(files, 'facts-after-' + k)
    control, t = get(fb, ['player', 'in-control-index']), get(fb, ['player', 'next', 'body-index'])
    m.need('before the throw: in control, next (the target)', [control, t], wh(fb, ['player'], 'facts-before-' + k),
           lambda v: all(m.is_int(x) for x in v) and v[0] != v[1], 'two different body indices')
    if [control, t] != [planned, planned_target]:
        m.note('throw %s: the bodies are not the planned ones (in control %s, next %s); the colours are judged against the next body read' % (k, m.show(control), m.show(t)))
    record = run.json(os.path.join(run.logs, gate_name)) if os.path.exists(os.path.join(run.logs, gate_name)) else None
    if record is None:
        judge('X', 'gate %s: record' % k, MISSING, gate_name, lambda v: False, 'the runner\'s gate record')
    else:
        judge('X', 'gate %s: arrived, body swapped' % k, [record.get('why'), record.get('swapped')], gate_name, lambda v: v == ['arrived', True], "['arrived', true]")
    placed = get(fa, ['player', 'in-control-index'])
    judge('X', 'throw %s: the puck placed (and the swap took) the target' % k, placed, wh(fa, ['player', 'in-control-index'], 'facts-after-' + k),
          lambda v, w=t: m.is_int(w) and v == w, 'index %s' % m.show(t))
    if not m.is_int(t):
        for g in 'THDF':
            FAILS.add(g)
        return {'control': control}
    d, w = at(files, 'disc-' + k), at(files, 'watched-' + k)
    # Each look reading is judged as settled only when its own "settled" field is true (terms: "Settled or not").
    # Otherwise the part's lifetime is said and the part is judged by the colour-read watch's last sample instead.
    lives = part_lives(w)
    # hand arcs (look probe, the settled reading 600 ms after the puck came into the hand)
    h = at(files, 'hand-' + k)
    look_or_watch('H', k, 'hand arcs', h, 'hand-' + k, niagara_colour(h, ['subject', 'niagara'], 'NS_Duality_Recall_Puck'), ['subject', 'niagara'],
                  w, 'hand-arcs', lives['hand'], wanted('hand-arcs', t))
    # trail (look probe: settled reading 150 ms after first sight, and every change in flight)
    fl, co = at(files, 'flight-' + k), at(files, 'collect-' + k)
    look_or_watch('T', k, 'trail', fl, 'flight-' + k, get(fl, ['subject', 'trail-colour']), ['subject', 'trail-colour'],
                  w, 'trail', lives['flight'], wanted('trail', t))
    samples = get(co, ['state', 'trail-samples'])
    ours = wanted('trail', t)

    def held(v):
        rows = [r[1] for r in v if isinstance(r, list) and len(r) > 1]
        firsts = [i for i, c in enumerate(rows) if close(c, ours)]
        return bool(firsts) and all(close(c, ours) for c in rows[firsts[0]:])
    judge('T', 'throw %s: trail samples end in ours, no change back' % k, samples, wh(co, ['state', 'trail-samples'], 'collect-' + k),
          lambda v: isinstance(v, list) and held(v), 'from the first sample in our colour on, only our colour')
    # disc: path and ring (look probe, settled 600 ms after first sight), emissive (colour-read watch)
    m.line('throw %s: disc pawn-to-redeploy' % k, get(d, ['subject', 'pawn-to-redeploy']), wh(d, ['subject', 'pawn-to-redeploy'], 'disc-' + k), counted=False)
    m.line('throw %s: disc targets seen by the watch [ms, index]' % k, get(w, ['watch', 'disc-targets']), wh(w, ['watch', 'disc-targets'], 'watched-' + k), counted=False)
    look_or_watch('D', k, 'disc path', d, 'disc-' + k, niagara_colour(d, ['subject', 'niagara'], 'NS_Duality_Recall_Path'), ['subject', 'niagara'],
                  w, 'path', lives['disc'], wanted('path', t))
    look_or_watch('D', k, 'disc ring', d, 'disc-' + k, niagara_colour(d, ['subject', 'niagara'], 'NS_Duality_Recall_Spawn'), ['subject', 'niagara'],
                  w, 'ring', lives['disc'], wanted('ring', t))
    for slot in (0, 1):
        rows = get(w, ['watch', 'samples', 'disc-emissive-%d' % slot])
        judge('D' if w is not None else 'X', 'throw %s: disc Emissive Color slot %d (watch, last)' % (k, slot), last_sample(rows) if isinstance(rows, list) else rows,
              wh(w, ['watch', 'samples', 'disc-emissive-%d' % slot], 'watched-' + k),
              lambda v, x=wanted('disc-emissive', t): isinstance(v, list) and len(v) == 3 and close(v[2], x), '[ms, object, %s]' % m.show(wanted('disc-emissive', t)))
    for kind in ('hand-arcs', 'trail', 'path', 'ring'):
        m.line('throw %s: watch samples %s' % (k, kind), get(w, ['watch', 'samples', kind]), wh(w, ['watch', 'samples', kind], 'watched-' + k), counted=False)
    # the step's own counts across this throw
    st = at(files, 'state-' + k)
    m.need('throw %s: the step still active' % k, get(st, ['state', 'active']), wh(st, ['state', 'active'], 'state-' + k), True)
    now, then = reapplies(st), reapplies(prior_state)
    delta = dict((x, now[x] - (then.get(x) or 0)) for x in now if m.is_int(now[x]))
    judge('R', 'throw %s: re-applies by the step during the throw (fewer than 3 per part)' % k, delta if delta else MISSING, wh(st, ['state', 'parts'], 'state-' + k),
          lambda v: all(n < 3 for n in v.values()), 'every count below 3')
    parts = get(st, ['state', 'parts'])
    for kind in STRENGTH:
        p = parts.get(kind) if isinstance(parts, dict) else None
        last = (p.get('entries') or [None])[-1] if isinstance(p, dict) else None
        m.line('throw %s: step %s: applied, re-applied, not taken, last target/read back' % (k, kind),
               [p.get('applied'), p.get('reapplied'), p.get('not-taken'), last.get('target') if isinstance(last, dict) else None,
                last.get('read-back') if isinstance(last, dict) else None] if isinstance(p, dict) else MISSING, wh(st, ['state', 'parts', kind], 'state-' + k), counted=False)
    m.line('throw %s: step errors' % k, get(st, ['state', 'errors']), wh(st, ['state', 'errors'], 'state-' + k), counted=False)
    first_moments(k, st, prior_state, 'state-' + k)
    return {'control': control, 'target': t, 'state': st}


# ---------------------------------------------------------------- settled or not (terms: "Settled or not")
def part_lives(w):
    """How long each part lived in the watch's view (ms): hand until flight, flight until the disc, disc until gone."""
    def ms(name):
        v = get(w, ['watch', name])
        return v if m.is_int(v) else None

    def span(a, b):
        return [a, b, b - a] if a is not None and b is not None else [a, b, None]
    return {'hand': span(ms('hand-first-ms'), ms('flight-first-ms')), 'flight': span(ms('flight-first-ms'), ms('disc-first-ms')),
            'disc': span(ms('disc-first-ms'), ms('disc-gone-ms'))}


def look_or_watch(group, k, part, f, role, value, path, w, kind, life, want):
    settled = get(f, ['subject', 'settled'])
    if settled is True:
        judge(group, 'throw %s: %s Color (look, settled)' % (k, part), value, wh(f, path, role), lambda v, x=want: close(v, x), m.show(want))
        return
    m.line('throw %s: %s look reading NOT settled: settled, ms after first sight, the part [first ms, last ms, lived ms] (watch)' % (k, part),
           [settled, get(f, ['subject', 'ms-since-first-sight']), life], wh(f, ['subject', 'settled'], role), counted=False)
    m.note('throw %s: the look probe\'s %s reading is not a settled one (settled %s); the part is judged by the watch\'s last sample instead' % (k, part, m.show(settled)))
    rows = get(w, ['watch', 'samples', kind])
    # No watch reply: the colour is not known, which is X (a stage without a reply), not a part in the wrong colour.
    judge(group if w is not None else 'X', 'throw %s: %s Color (watch, last; look not settled)' % (k, part), last_sample(rows) if isinstance(rows, list) else rows,
          wh(w, ['watch', 'samples', kind], 'watched-' + k),
          lambda v, x=want: isinstance(v, list) and len(v) == 3 and close(v[2], x), '[ms, object, %s]' % m.show(want))


# ---------------------------------------------------------------- first moments (step version 2 on; terms: "First moments")
FIRST_FRAMES = 2


def first_moments(k, st, prior, role):
    version = get(st, ['state', 'version'])
    if not (m.is_int(version) and version >= 2):
        m.note('throw %s: step version %s: no first-look records and no came-into-hand counts (the step as run in threebody5); F and the puck\'s colour on coming out are not judged' % (k, m.show(version)))
        return
    parts, before = get(st, ['state', 'parts']), get(prior, ['state', 'parts'])
    since = get(prior, ['state', 'ms-running'])
    m.line('throw %s: the step\'s looks (runs, looks, full ticks, on change, without frame number, last frame)' % k, get(st, ['state', 'looks']),
           wh(st, ['state', 'looks'], role), counted=False)
    # The puck out of the pocket in the next body's colour: across the throw, every coming into the hand found it ours.
    h = parts.get('hand-arcs') if isinstance(parts, dict) else None
    hb = before.get('hand-arcs') if isinstance(before, dict) else None

    def delta(key):
        a = h.get(key) if isinstance(h, dict) else None
        b = (hb.get(key) if isinstance(hb, dict) else 0) or 0
        return a - b if m.is_int(a) and m.is_int(b) else MISSING
    came = [delta('came-into-hand-ours'), delta('came-into-hand-not-ours')]
    judge('H', 'throw %s: puck came into the hand already ours [ours, not ours] during the throw' % k, came if MISSING not in came else MISSING,
          wh(st, ['state', 'parts', 'hand-arcs'], role), lambda v: v[0] >= 1 and v[1] == 0, 'at least one coming into the hand, none not ours')
    # Each new part of this throw: written in the frame of its first look, at most FIRST_FRAMES engine frames unseen.
    for kind, n in (('trail', 1), ('path', 1), ('ring', 1), ('disc-emissive', 2)):
        p = parts.get(kind) if isinstance(parts, dict) else None
        rows = [e for e in (p.get('entries') or []) if isinstance(e, dict) and m.is_int(e.get('first-ms')) and (not m.is_int(since) or e['first-ms'] > since)] if isinstance(p, dict) else []
        rows = [e for e in rows if not e.get('skipped')][-n:]
        if len(rows) < n:
            judge('F', 'throw %s: first look of %s (records of this throw)' % (k, kind), MISSING, wh(st, ['state', 'parts', kind, 'entries'], role), lambda v: False,
                  '%d record(s) first seen after the state before the throw' % n)
            continue
        for e in rows:
            L, W = e.get('first-look') or {}, e.get('first-write') or {}
            got = [L.get('unseen-frames'), L.get('frame'), W.get('frame')]
            judge('F', 'throw %s: %s slot %s: [unseen frames, first-look frame, first-write frame]' % (k, kind, e.get('slot')), got,
                  wh(st, ['state', 'parts', kind, 'entries'], role),
                  lambda v: m.is_int(v[0]) and 1 <= v[0] <= FIRST_FRAMES and m.is_int(v[1]) and v[1] == v[2],
                  'unseen frames 1 to %d, written in the frame of the first look' % FIRST_FRAMES)
            m.line('throw %s: %s slot %s: ms since the bound, bound (look before or full tick before), actor age ms, cause' % (k, kind, e.get('slot')),
                   [L.get('ms-since-previous-look'), L.get('bound'), L.get('actor-age-ms'), L.get('cause')], wh(st, ['state', 'parts', kind, 'entries'], role), counted=False)


# ---------------------------------------------------------------- 5. dispose: originals back
def restored(run, files, e, before):
    m.head('5.%d Entry %d: dispose, and the originals afterwards' % (e, e))
    dz, st = at(files, 'dispose-%d' % e), at(files, 'state-dispose-%d' % e)
    judge('U', 'dispose word answered', get(dz, ['disposed']), wh(dz, ['disposed'], 'dispose-%d' % e), lambda v: v is True, 'true')
    judge('U', 'the step inactive afterwards', get(st, ['state', 'active']), wh(st, ['state', 'active'], 'state-dispose-%d' % e), lambda v: v is False, 'false')
    parts, marks = get(st, ['state', 'parts']), get(st, ['state', 'markers'])
    bad = []
    if isinstance(parts, dict):
        for kind, p in parts.items():
            for x in (p.get('entries') or []) if isinstance(p, dict) else []:
                if isinstance(x, dict) and x.get('restored') not in (True, 'never-written', 'gone'):
                    bad.append([kind, x.get('object'), x.get('restored')])
    for x in marks if isinstance(marks, list) else []:
        if isinstance(x, dict) and x.get('seen') and x.get('restored') not in (True, 'never-written', 'gone'):
            bad.append(['marker', x.get('body'), x.get('restored')])
    judge('U', "the step's own word: every written value put back", bad or ('yes' if isinstance(parts, dict) else MISSING), wh(st, ['state', 'parts'], 'state-dispose-%d' % e),
          lambda v: v == 'yes', 'restored true (or the object gone, or never written) everywhere')
    o = at(files, 'originals-after-%d' % e)
    arcs = originals_rows(o)
    for i in range(3):
        first = before['arcs'].get(i)
        judge('U', 'arcs Color of body %d\'s puck as before the install' % i, arcs.get(i, MISSING), wh(o, ['pucks', i, 'arcs'], 'originals-after-%d' % e),
              lambda v, w=first: as_list(w) is not None and close(v, as_list(w)), m.show(first))
    mf = at(files, 'markers-after-%d' % e)
    rows = marker_rows(mf)
    for i in range(3):
        r, first = rows.get(i), before['markers'].get(i)
        judge('U', 'marker of body %d: label as before' % i, r.get('label') if r else MISSING, wh(mf, ['markers', i, 'label'], 'markers-after-%d' % e),
              lambda v, w=first: isinstance(w, dict) and v == w.get('label'), m.show(first.get('label') if isinstance(first, dict) else MISSING))
        judge('U', 'marker of body %d: colour as before' % i, r.get('colour') if r else MISSING, wh(mf, ['markers', i, 'colour'], 'markers-after-%d' % e),
              lambda v, w=first: isinstance(w, dict) and as_list(w.get('colour')) is not None and close(v, w.get('colour')),
              m.show(first.get('colour') if isinstance(first, dict) else MISSING))


# ---------------------------------------------------------------- the answer
ORDER = 'THDFLRUX'


def answer(letter):
    if letter != 'A':
        return '-', "the route's outcome is %s, not A: nothing about the colours follows" % letter
    if not FAILS:
        return 'C', 'every part of the three throws in the target body\'s colour, the waiting bodies labelled, the originals back'
    said = ''.join(x for x in ORDER if x in FAILS)
    names = {'T': 'trail', 'H': 'hand arcs', 'D': 'disc path, ring or emissive', 'F': 'first moments (a new part not written within %d engine frames)' % FIRST_FRAMES, 'L': 'labels', 'R': 'something kept writing over ours',
             'U': 'originals not restored', 'X': 'anything else (install, gate, placed body, stage list, palette)'}
    return said, 'failing: ' + '; '.join(names[x] for x in said)


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    m.s0.FULL = '--full' in argv
    logs = os.path.join(os.path.dirname(HERE), 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
    if not args:
        print(__doc__)
        return 2
    run = m.Run(logs, args[0])
    try:
        letter, reason, launcher = s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    determined = letter in ('A', 'B', 'C', 'D')
    print('OUTCOME: %s  %s' % (letter, reason))
    if not determined:
        m.note('!! the outcome is not one of A to D: %s' % letter)
    files = replies(run)
    for f in list(files.values()) + run.status:
        # A reply that is not an object or that threw is a fault of the session (X), whichever stage it answered.
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
            FAILS.add('X')
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
            FAILS.add('X')
    reached = letter in ('A', 'A?')
    m.guarded('the session', s2.session, run, letter, launcher)
    m.guarded('numbers', m.numbers, run, reached)

    def kept(name, section, *a):
        try:
            return section(*a)
        except Exception as problem:  # the rest is still printed
            FAILS.add('X')
            m.line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')
            return None
    if reached:
        kept('numbering', numbering, run, reached, files)
        befores = {}
        for e in (1, 2):
            befores[e] = kept('before %d' % e, before_and_install, run, files, e) or {'arcs': {}, 'markers': {}}
            m.head('3.%d Entry %d: the labels (the waiting bodies\' own markers)' % (e, e))
            kept('labels %d' % e, labels, run, files, e, 'markers-install-%d' % e, befores[e]['markers'])
            kept('labels late %d' % e, labels, run, files, e, 'markers-late-%d' % e, befores[e]['markers'])
            for k, entry, planned, target in THROWS:
                if entry != e:
                    continue
                prior = {'A': 'state-install-1', 'B': 'state-A', 'C': 'state-install-2'}[k]
                gate = 'feel-%s-gate%s.json' % (run.tag, {'A': '', 'B': '-2', 'C': '-3'}[k])
                kept('throw %s' % k, throw, run, files, k, entry, planned, target, at(files, prior), gate)
            kept('restored %d' % e, restored, run, files, e, befores[e])
        m.head('4. The three throws together')
        controls = []
        for k, _, _, _ in THROWS:
            controls.append(get(at(files, 'facts-before-' + k), ['player', 'in-control-index']))
        judge('X', 'the three throws were made from three different bodies', controls, 'facts before each throw: player.in-control-index',
              lambda v: sorted(v) == [0, 1, 2], '0, 1 and 2 once each')
    else:
        m.head('2 to 5. The colours and labels')
        m.note('not reached')
    m.guarded('pictures', m.pictures, run, reached)
    m.note('for a person: the puck\'s glow in each picture of a throw against the target\'s colour, and the labels alpha, beta, omega on the waiting bodies\' markers; the shell stays green by design')
    m.guarded('setup', s2.setup, run, letter)
    m.guarded('bridge', s2.bridge, run, letter)
    m.guarded('owner', m.owner, run)
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    try:
        said, why = answer(letter)
    except Exception as problem:
        said, why = 'X', 'the reader could not decide the answer: %s: %s' % (type(problem).__name__, str(problem)[:160])
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and said == 'C' and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
