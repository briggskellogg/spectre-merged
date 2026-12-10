"""Read the result files of the three-body stage 6 sessions (tags threebody6 and threebody6base). File-only.

usage: read-three-body-stage6.py <tag> [--full] [--logs DIR] [--baseline]

Stage 6 is stage 2's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries) with both three-body steps put into the setup's own step list by the launcher (session.patch of
tools/pending/three-body/stage6): the game installs mod/three-body-puck-key.js and mod/three-body-colours.js itself on
every range entry; the session sends no step. threebody6 shows the steps installed on both entries, the puck key
(the walk, the press inside the gate's own aim, the choice by the key and the second gate), the colours following the
key, version 2's records, and the frames while the range is idle. threebody6base (a tag ending in 'base', or
--baseline) is a short session with neither step, for the frames only.
Terms: tools/pending/three-body/stage6/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision, with 42 setup steps; 40 for
the baseline), then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms
need that is missing or wrong. Before the last OUTCOME line it prints the ANSWER: Y (the finished start holds), or one
letter per failing group in this order: S setup, N D P O the key (stage 4's), W the colours not following the key,
H hand arcs, T trail, E disc path, ring or glow, F first moments, L labels, R re-applies, C cost in frames, X anything
else; '-' when the outcome is not A. For the baseline: Z, or S / X. Exit code 0 only for Y (Z) with no line marked !!.

The route's sections are the stage 2 reader's; the line format, the marks and the run object the stage 1 reader's;
the key's sections (walk, armed press and gate, choice by the key and gate, the step's health) are the stage 4
reader's; the colour helpers (look or watch, first moments, part lives, the colours and their tolerance, marker rows)
are the stage 5 reader's. All are loaded as they are; their stage-number constants are set below to this session's
numbers before any of their sections is called, and the stage 5 reader is made to use the stage 4 reader's copy of
the stage 1 and stage 2 readers, so that every line is counted by one counter and MISSING is one object.
"""
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def _load(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


s4 = _load('stage4_reader', 'read-three-body-stage4.py')
s5 = _load('stage5_reader', 'read-three-body-stage5.py')
s2 = s4.s2
m = s4.m
MISSING = m.MISSING
# One counter, one MISSING: the stage 5 reader's functions look these names up in their own module at call time.
s5.s2, s5.m, s5.MISSING = s2, m, MISSING
FAILS = set()
s5.FAILS = FAILS
judge = s5.judge
get = s5.get
wh = s5.wh
NAMES, HUE, wanted, close = s5.NAMES, s5.HUE, s5.wanted, s5.close

# ---------------------------------------------------------------- the stage lists (the commands are made from them)
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
L = 'script:mod/probe/three-body-look.js:'
STEPS_MAIN, STEPS_BASE = 42, 40


def _throw_tail(k):
    return [('gate', None), ('idle', None), (L + 'collect', 'collect-' + k), (L + 'hand', 'hand-' + k), (L + 'flight', 'flight-' + k),
            (L + 'disc', 'disc-' + k), (CR + 'watched', 'watched-' + k), (L + 'stop', 'look-stop-' + k), (CR + 'state', 'state-' + k)]


PLAN_MAIN = ([('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
              (CR + 'markers', 'markers-1'), ('frames', None),
              # the walk
              (CR + 'watch', 'watch-walk'), (KW + 'walk:12', 'walk'), (KW + 'state', 'walk-state'), (CR + 'watched', 'watched-walk'),
              (CR + 'state', 'colours-after-walk'), (F, 'facts-after-walk'),
              # the armed throw: the arm right before the gate, no wait of its own
              (CR + 'watch', 'watch-A'), (L + 'start', 'look-start-A'), (KW + 'arm', 'arm')] + _throw_tail('A') +
             [(F, 'facts-after-A'), (KW + 'state', 'arm-state'), (CR + 'markers', 'markers-after-1'),
              ('threebody', None), ('leave', None), ('reenter', None),
              (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), (CR + 'markers', 'markers-2'),
              # the choice by the key, then the gate's throw
              (CR + 'watch', 'watch-B'), (KW + 'choose-by-key:10', 'choose'), (KW + 'state', 'choose-state'), (F, 'facts-after-key'),
              (L + 'start', 'look-start-B')] + _throw_tail('B') +
             [(F, 'facts-after-B'), (KW + 'state', 'key-after-gate'), (CR + 'markers', 'markers-after-2'),
              ('threebody', None), ('leave', None)])
PLAN_BASE = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
             (CR + 'markers', 'markers-1'), ('frames', None), ('threebody', None), ('leave', None), ('reenter', None),
             (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'), ('threebody', None), ('leave', None)]
STAGES = [s for s, _ in PLAN_MAIN]
STAGES_BASE = [s for s, _ in PLAN_BASE]


def use_plan(plan):
    """Set the stage 5 reader's PLAN, EXPECTED and AT to this list, and the stage 4 reader's constants."""
    s5.PLAN = plan
    names, roles = s5._expected()
    s5.EXPECTED, s5.AT = names, roles
    if plan is PLAN_MAIN:
        a = roles
        s4.INSTALL_AT = ()
        s4.WALK_AT, s4.WALK_STATE = a['walk'], a['walk-state']
        s4.ARM_AT, s4.ARM_STATE = a['arm'], a['arm-state']
        s4.WALK2_AT = s4.WALK2_STATE = s4.SWAP_AT = None
        s4.SWAP_STATE = a['arm-state']          # stage 4's "first entry, last reading" of the step: here the state after the armed gate
        s4.DEAD_STATE = a['key-state-2']
        s4.KEY_AT, s4.KEY_STATE = a['choose'], a['choose-state']
        s4.FIRST_STATE, s4.SECOND_STATE, s4.AFTER_GATE_STATE = a['key-state-1'], a['key-state-2'], a['key-after-gate']
        s4.FACTS_AT = {'first': a['facts-first'], 'after-walk': a['facts-after-walk'], 'after-arm-gate': a['facts-after-A'],
                       'second-entry': a['facts-entry-2'], 'after-key': a['facts-after-key'], 'after-gate': a['facts-after-B']}
        s4.EXPECTED = dict((n, nw) for n, nw in names.items() if nw[0] == s4.WALK)
    return names, roles


# The numbers this reader reads by, written out (make_stage6_cmd.py checks its list against these).
use_plan(PLAN_MAIN)
NUMBERS_MAIN = dict(s5.AT)
use_plan(PLAN_BASE)
NUMBERS_BASE = dict(s5.AT)


def at(files, role):
    return s5.at(files, role)


def is_int(v):
    return m.is_int(v)


def body_of(colour, kind):
    """The body whose colour of this part the reading is (stage 5's tolerance), or 'other'."""
    for i in range(3):
        if close(colour, wanted(kind, i)):
            return i
    return 'other'


def folded(rows):
    out = []
    for r in rows:
        if not out or out[-1] != r:
            out.append(r)
    return out


# ---------------------------------------------------------------- 1d. numbering
def numbering(run, files):
    """Stage 5's numbering (read-three-body-stage5.py 229-249), without its session-copy line (no copy here)."""
    m.head("1d. The session's stage list and the replies against the numbers this reader reads by")
    found = s5.stage_numbers(run)
    E = s5.EXPECTED
    wrong = MISSING if found is None else [[n, '%s:%s' % want, '%s:%s' % found.get(n, ('-', '-'))] for n, want in sorted(E.items()) if found.get(n) != want]
    extra = [] if found is None else [n for n in found if n not in E]
    judge('X', "the transcript's script stages = PLAN (%d)" % len(E),
          wrong if wrong is MISSING else (wrong + [['extra', n] for n in extra] or 'all %d at their numbers' % len(E)),
          'hands-off-%s.txt: session ... starting: stages' % run.tag, lambda v: isinstance(v, str), 'every one at its number (rows: number, expected, found)')
    line = m.last(run.text('hands-off-%s.txt' % run.tag) or [], r'session \S+ starting: .*stages ')
    plain = [] if line is MISSING else [s.strip() for s in line.split(' stages ', 1)[1].split(';', 1)[0].split(', ')]  # the runner's line goes on after a ';' ("; 23 saved settings files copied")
    want = [s for s, _ in s5.PLAN]
    judge('X', 'the whole stage list (with gate, frames, leave, reenter)', 'as PLAN' if plain == want else ('ERROR: %d stages, first difference at %s' % (
        len(plain), next((i for i, (a, b) in enumerate(zip(plain, want)) if a != b), min(len(plain), len(want))))),
        'hands-off-%s.txt' % run.tag, lambda v: v == 'as PLAN', 'the list of PLAN, in order')
    judge('X', 'no install, dispose or mod/candidate stage', [s for s in plain if ':install' in s or ':dispose' in s or 'mod/candidate/' in s] or 'none',
          'hands-off-%s.txt' % run.tag, lambda v: v == 'none', 'none: the setup installs the steps')
    misplaced = []
    for n, f in sorted(files.items()):
        w = E.get(n)
        name = None if w is None else ('%s-%s' % w if w[1] else w[0])
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    judge('X', 'every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % run.tag,
          lambda v: isinstance(v, str), 'no reply of another probe or word at a number')
    missing = [n for n in sorted(E) if n not in files]
    judge('X', 'script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % run.tag,
          lambda v: v == 'none', 'every script stage of PLAN answered')


# ---------------------------------------------------------------- 2. the setup installed both steps (terms: S)
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')
KEY_STEP, COLOUR_STEP, READY_STEP = 'mod/three-body-puck-key.js', 'mod/three-body-colours.js', 'mod/candidate/finish-practice-readiness.js'


def top_level(reply):
    """The reply as an object, or (if the bridge's 8 KB cut it) the top-level fields read from its start by pattern."""
    try:
        v = json.loads(reply)
        return v if isinstance(v, dict) else {}
    except ValueError:
        out = {}
        hit = re.match(r'^\{"step":"[a-z-]+",(?:"version":(\d+),)?"installed":(true|false)', reply)
        if hit:
            out['installed'] = hit.group(2) == 'true'
            out['cut'] = True
        att = re.search(r'"attached":\[([^\]]*)\]', reply)
        if att:
            out['attached'] = re.findall(r'"([^"]*)"', att.group(1))
        return out


def setup_steps(run, launcher, steps):
    m.head('2. The setup itself installed both steps (launcher lines, the result file of the last entry)')
    lname = 'launcher-%s.txt' % run.tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    judge('S', 'launcher: setup steps per range entry', counts if loaded else MISSING, lname, lambda v: v == [steps, steps],
          '[%d, %d]: two entries of %d steps each' % (steps, steps, steps))
    name = 'range-setup-result-%s.txt' % run.tag
    lines = run.text(name)
    if lines is None:
        judge('S', 'setup result file of this run', MISSING, name, lambda v: False, 'the runner\'s copy')
        return
    rows = [r for r in (SETUP_ROWS.match(l) for l in lines) if r]
    final = {}
    for r in rows:
        final[int(r.group(1))] = r
    judge('S', 'distinct step numbers in the file (lines in all)', [len(final), len(rows)], name, lambda v: v[0] == steps, '%d distinct steps' % steps)
    if steps == STEPS_BASE:
        judge('S', 'neither three-body step in the baseline\'s list', [r.group(3) for r in rows if r.group(3) in (KEY_STEP, COLOUR_STEP)] or 'none', name,
              lambda v: v == 'none', 'none')
        return
    for n, target in ((39, KEY_STEP), (40, COLOUR_STEP), (41, READY_STEP)):
        r = final.get(n)
        judge('S', 'step %d: the step and its last result' % n, [r.group(3), r.group(4)] if r else MISSING, name,
              lambda v, t=target: v == [t, 'ok'], "['%s', 'ok']" % target)
    tries = [[r.group(1), r.group(3), r.group(4)] for r in rows if int(r.group(1)) in (39, 40) and final[int(r.group(1))] is not r]
    m.line('steps 39 and 40: earlier tries before the last (flag 1 allows them)', tries or 'none', name, counted=False)
    for n, target in ((39, KEY_STEP), (40, COLOUR_STEP)):
        r = final.get(n)
        if r is None or r.group(3) != target:
            continue
        reply = top_level(r.group(5))
        judge('S', "step %d: the reply's own top-level installed (not a nested one)" % n, reply.get('installed', MISSING), name,
              lambda v: v is True, 'true at the top of the reply')
        if target == KEY_STEP:
            att = reply.get('attached')
            judge('S', 'step 39: machines attached (3 swap, 3 throw)', len(att) if isinstance(att, list) else MISSING, name, lambda v: v == 6, '6')
        else:
            rep = reply.get('report') if isinstance(reply.get('report'), dict) else {}
            m.line('step 40: version, in control, next (from its reply)', [rep.get('version'), reply.get('in-control'), reply.get('next')] if rep else
                   ('cut by the bridge at 8 KB' if reply.get('cut') else MISSING), name, counted=False)


def state_checks(run, files, e, baseline):
    m.head('2.%d Entry %d: the probes\' state words before any other stage (the steps as the setup left them)' % (e, e))
    k, c = at(files, 'key-state-%d' % e), at(files, 'colours-state-%d' % e)
    step = get(k, ['step'])
    cs, cst = get(c, ['step']), get(c, ['state'])
    if baseline:
        judge('X' if k is None else 'S', 'key-walk state: the puck key not present', step, wh(k, ['step'], 'key-state-%d' % e),
              lambda v: v == {'present': False}, '{"present":false}')
        judge('X' if c is None else 'S', 'colour-read state: the colour step absent', [cs, cst], wh(c, ['state'], 'colours-state-%d' % e),
              lambda v: v == ['absent', 'absent'], '["absent","absent"]')
        return
    att = step.get('attached') if isinstance(step, dict) else None
    # machines-alive too (review 2026-12-10): six attached says what the install bound, not that the six are still live.
    v = [step.get('installed'), step.get('active'), step.get('world-current'), len(att) if isinstance(att, list) else None,
         step.get('machines-alive')] if isinstance(step, dict) else step
    judge('X' if k is None else 'S', 'puck key: installed, active, world-current, machines attached, machines alive', v, wh(k, ['step'], 'key-state-%d' % e),
          lambda x: x == [True, True, True, 6, 6], '[true, true, true, 6, 6]')
    m.line('puck key: presses, choices, errors, machines alive', [step.get(x) for x in ('presses', 'choices', 'errors', 'machines-alive')] if isinstance(step, dict) else step,
           wh(k, ['step'], 'key-state-%d' % e), counted=False)
    v = [cs.get('present') if isinstance(cs, dict) else cs] + ([cst.get('installed'), cst.get('active'), cst.get('version')] if isinstance(cst, dict) else [cst])
    judge('X' if c is None else 'S', 'colours: present, installed, active, version', v, wh(c, ['state'], 'colours-state-%d' % e),
          lambda x: x == [True, True, True, 2], '[true, true, true, 2]')
    m.line('colours: ended why, errors, looks', [cst.get('ended-why'), cst.get('errors'), cst.get('looks')] if isinstance(cst, dict) else cst,
           wh(c, ['state'], 'colours-state-%d' % e), counted=False)


# ---------------------------------------------------------------- 3. the key (stage 4's sections)
def bodies_of_sequence(files, state_role, name, record_names):
    st = at(files, state_role)
    st4 = None if st is None else {'name': st['name'], 'data': st['data']}
    seq = s4.sequence(st4, name) if st4 else None
    rec = None
    for r in record_names:
        rec = s4.record(seq, r) if seq else None
        if rec is not None:
            break
    c0, n0 = s4.rv(rec, 'in-control-index'), s4.rv(rec, 'next-index')
    other = [i for i in range(3) if i not in (c0, n0)] if is_int(c0) and is_int(n0) and c0 != n0 else []
    return c0, n0, (other[0] if len(other) == 1 else MISSING)


# ---------------------------------------------------------------- 4. the colours follow the key
def came_into_hand(before, after, where_role, label):
    def counts(f):
        p = get(f, ['state', 'parts', 'hand-arcs'])
        return [p.get('came-into-hand-ours'), p.get('came-into-hand-not-ours')] if isinstance(p, dict) else [None, None]
    a, b = counts(before), counts(after)
    d = [b[i] - (a[i] or 0) if is_int(b[i]) and (a[i] is None or is_int(a[i])) else None for i in range(2)]
    judge('X' if after is None else 'H', '%s: puck came into the hand already ours [ours, not ours]' % label, d if None not in d else MISSING,
          wh(after, ['state', 'parts', 'hand-arcs'], where_role), lambda v: v[0] >= 1 and v[1] == 0, 'at least one coming into the hand, none not ours')


def walk_colours(run, files):
    m.head('4a. The walk: the hand arcs follow the key (colour-read watch across the walk)')
    c0, n0, other = bodies_of_sequence(files, 'walk-state', 'walk', ('after-first',))
    m.line('walk: in control, the ring\'s next, the other teammate (walk record after-first)', [c0, n0, other], wh(at(files, 'walk-state'), ['sequences'], 'walk-state'), counted=False)
    w = at(files, 'watched-walk')
    if w is None:
        judge('X', 'the watch across the walk', MISSING, wh(w, ['watch'], 'watched-walk'), lambda v: False, 'its reply')
        return
    judge('W', 'the watch ended by the word watched (it ran across the walk)', get(w, ['watch', 'why']), wh(w, ['watch', 'why'], 'watched-walk'),
          lambda v: v == 'word', 'word')
    rows = get(w, ['watch', 'samples', 'hand-arcs'])
    rows = rows if isinstance(rows, list) else []
    seq = [body_of(r[2], 'hand-arcs') if isinstance(r, list) and len(r) > 2 else 'other' for r in rows]
    m.line('walk: hand-arcs samples [ms, component, colour]', rows or MISSING, wh(w, ['watch', 'samples', 'hand-arcs'], 'watched-walk'), counted=False)
    judge('W', 'walk: the arcs\' body, repeats folded (next, other, next)', folded(seq) if rows else MISSING, wh(w, ['watch', 'samples', 'hand-arcs'], 'watched-walk'),
          lambda v, x=[n0, other, n0]: is_int(n0) and is_int(other) and v == x, m.show([n0, other, n0]))
    judge('H', 'walk: the first hand-arcs sample already ours (the ring\'s next)', seq[0] if seq else MISSING, wh(w, ['watch', 'samples', 'hand-arcs', 0], 'watched-walk'),
          lambda v: is_int(n0) and v == n0, 'body %s' % m.show(n0))
    came_into_hand(at(files, 'colours-state-1'), at(files, 'colours-after-walk'), 'colours-after-walk', 'across the walk')


def throw_colours(run, files, k, n0, chosen, prior_role, what):
    m.head('4%s. %s: the colours of the throw against the chosen body (not the ring\'s next)' % ('b' if k == 'A' else 'c', what))
    m.line('throw %s: the ring\'s next before the press, the chosen body' % k, [n0, chosen], '(key-walk records)', counted=False)
    if not is_int(chosen) or not is_int(n0):
        judge('X', 'throw %s: the chosen body is known' % k, MISSING, '(key-walk records)', lambda v: False, 'an index')
        return
    t = chosen
    w = at(files, 'watched-' + k)
    lives = s5.part_lives(w)
    # The hand arcs before the flight was first seen: the ring's next, then the chosen one.
    rows = get(w, ['watch', 'samples', 'hand-arcs'])
    flight = get(w, ['watch', 'flight-first-ms'])
    rows = [r for r in rows if isinstance(r, list) and len(r) > 2 and (not is_int(flight) or r[0] < flight)] if isinstance(rows, list) else rows
    judge('W' if w is not None else 'X', 'throw %s: the arcs\' body before the flight, repeats folded' % k,
          folded([body_of(r[2], 'hand-arcs') for r in rows]) if isinstance(rows, list) and rows else MISSING,
          wh(w, ['watch', 'samples', 'hand-arcs'], 'watched-' + k), lambda v: v == [n0, t], m.show([n0, t]))
    h = at(files, 'hand-' + k)
    m.line('throw %s: look hand reading (listed: 600 ms may fall before or after the press)' % k,
           [get(h, ['subject', 'settled']), s5.niagara_colour(h, ['subject', 'niagara'], 'NS_Duality_Recall_Puck')], wh(h, ['subject'], 'hand-' + k), counted=False)
    # trail (stage 5's rules, read-three-body-stage5.py 380-391)
    fl, co = at(files, 'flight-' + k), at(files, 'collect-' + k)
    s5.look_or_watch('T', k, 'trail', fl, 'flight-' + k, get(fl, ['subject', 'trail-colour']), ['subject', 'trail-colour'], w, 'trail', lives['flight'], wanted('trail', t))
    samples = get(co, ['state', 'trail-samples'])
    ours = wanted('trail', t)

    def held(v):
        cols = [r[1] for r in v if isinstance(r, list) and len(r) > 1]
        firsts = [i for i, c in enumerate(cols) if close(c, ours)]
        return bool(firsts) and all(close(c, ours) for c in cols[firsts[0]:])
    judge('T' if co is not None else 'X', 'throw %s: trail samples end in ours, no change back' % k, samples, wh(co, ['state', 'trail-samples'], 'collect-' + k),
          lambda v: isinstance(v, list) and held(v), 'from the first sample in our colour on, only our colour')
    # disc: path and ring, the glow (stage 5's rules, read-three-body-stage5.py 393-403, D there is E here)
    d = at(files, 'disc-' + k)
    m.line('throw %s: disc pawn-to-redeploy; disc targets seen by the watch' % k, [get(d, ['subject', 'pawn-to-redeploy']), get(w, ['watch', 'disc-targets'])],
           wh(d, ['subject'], 'disc-' + k), counted=False)
    s5.look_or_watch('E', k, 'disc path', d, 'disc-' + k, s5.niagara_colour(d, ['subject', 'niagara'], 'NS_Duality_Recall_Path'), ['subject', 'niagara'],
                     w, 'path', lives['disc'], wanted('path', t))
    s5.look_or_watch('E', k, 'disc ring', d, 'disc-' + k, s5.niagara_colour(d, ['subject', 'niagara'], 'NS_Duality_Recall_Spawn'), ['subject', 'niagara'],
                     w, 'ring', lives['disc'], wanted('ring', t))
    for slot in (0, 1):
        rows = get(w, ['watch', 'samples', 'disc-emissive-%d' % slot])
        judge('E' if w is not None else 'X', 'throw %s: disc Emissive Color slot %d (watch, last)' % (k, slot), s5.last_sample(rows) if isinstance(rows, list) else rows,
              wh(w, ['watch', 'samples', 'disc-emissive-%d' % slot], 'watched-' + k),
              lambda v, x=wanted('disc-emissive', t): isinstance(v, list) and len(v) == 3 and close(v[2], x), '[ms, object, %s]' % m.show(wanted('disc-emissive', t)))
    # the step across this throw (stage 5's rules, read-three-body-stage5.py 407-421)
    st, prior = at(files, 'state-' + k), at(files, prior_role)
    judge('X', 'throw %s: the colour step still active' % k, get(st, ['state', 'active']), wh(st, ['state', 'active'], 'state-' + k), lambda v: v is True, 'true')
    now, then = s5.reapplies(st), s5.reapplies(prior)
    delta = dict((x, now[x] - (then.get(x) or 0)) for x in now if is_int(now[x]))
    judge('R' if st is not None else 'X', 'throw %s: re-applies by the step during the throw (fewer than 3 per part)' % k, delta if delta else MISSING,
          wh(st, ['state', 'parts'], 'state-' + k), lambda v: all(n < 3 for n in v.values()), 'every count below 3')
    m.line('throw %s: step errors' % k, get(st, ['state', 'errors']), wh(st, ['state', 'errors'], 'state-' + k), counted=False)
    if st is None:
        judge('X', 'throw %s: the step\'s state after the throw' % k, MISSING, wh(st, ['state'], 'state-' + k), lambda v: False, 'its reply')
        return
    s5.first_moments(k, st, prior, 'state-' + k)


# ---------------------------------------------------------------- 4d. labels
def labels(run, files, role):
    f = at(files, role)
    rows = s5.marker_rows(f)
    if not rows:
        judge('X' if f is None else 'L', '%s: marker rows' % role, MISSING, wh(f, ['markers'], role), lambda v: False, 'three rows')
        return
    for i in range(3):
        r = rows.get(i)
        if not isinstance(r, dict):
            judge('L', '%s: body %d' % (role, i), MISSING, wh(f, ['markers', i], role), lambda v: False, 'a row')
            continue
        if r.get('in-control') is True:
            judge('L', "%s: body %d in control: the game's own label" % (role, i), r.get('label'), wh(f, ['markers', i, 'label'], role),
                  lambda v: isinstance(v, str) and v not in NAMES, 'a label that is none of %s' % m.show(NAMES))
            continue
        judge('L', '%s: body %d waiting: label' % (role, i), r.get('label'), wh(f, ['markers', i, 'label'], role), lambda v, w=NAMES[i]: v == w, NAMES[i])
        judge('L', '%s: body %d waiting: icon colour (RGB)' % (role, i), r.get('colour'), wh(f, ['markers', i, 'colour'], role),
              lambda v, w=s5.marker_colour(i): close(v, w, rgb_only=True), m.show(s5.marker_colour(i)))


# ---------------------------------------------------------------- 5. the frames (terms: "The frames")
WINDOW_MS = 3000
COST = {'note': ''}


def frames_of(logs, tag):
    path = os.path.join(logs, 'feel-%s-frames-range.json' % tag)
    reply = m.Run.json(path) if os.path.exists(path) else None
    trace = None
    tpath = os.path.join(logs, 'frame-trace-%s-range.tsv' % tag)
    if os.path.exists(tpath):
        rows = []
        with open(tpath, encoding='utf-8', errors='replace') as handle:
            for l in handle.read().splitlines()[1:]:
                p = l.split('\t')
                try:
                    rows.append((float(p[0]), int(p[3])))
                except (ValueError, IndexError):
                    pass
        if rows:
            end = rows[-1][1]
            # 0 <= end - tick: a tick count that wrapped inside the trace (32 bits) does not pull old frames in.
            v = sorted(ms for ms, tick in rows if 0 <= end - tick <= WINDOW_MS)
            n = len(v)
            med = v[n // 2]
            trace = {'frames': n, 'median': round(med, 3), 'p99': round(v[min(n - 1, int(n * 0.99))], 3), 'longest': round(v[-1], 3),
                     'over-2x-median': sum(1 for x in v if x > 2 * med)}
    return reply, trace


def frames(run, baseline):
    m.head('5. The frames while the range is idle (the runner\'s frames stage)')
    own, own_trace = frames_of(run.logs, run.tag)
    keys = ('level', 'maxFps', 'engineFramesPerSecond', 'timerRunsPerSecond', 'fixedFramesPerSecond', 'timerGaps', 'engineFrameSteps')
    judge('X', 'frames reply of this session: level, cap, engine fps', [own.get('level'), own.get('maxFps'), own.get('engineFramesPerSecond')] if isinstance(own, dict) else MISSING,
          'feel-%s-frames-range.json' % run.tag, lambda v: v[0] == 'ShootingRange_P' and isinstance(v[2], (int, float)), 'the range, a number')
    judge('X', 'frame trace of this session (last %d ms)' % WINDOW_MS, own_trace or MISSING, 'frame-trace-%s-range.tsv' % run.tag, lambda v: v['frames'] > 0, 'frames')
    if baseline:
        if isinstance(own, dict):
            m.line('frames reply: %s' % ', '.join(keys), [own.get(x) for x in keys], 'feel-%s-frames-range.json' % run.tag, counted=False)
        return
    base_tag = run.tag + 'base'
    base, base_trace = frames_of(run.logs, base_tag)
    for x in keys:
        m.line('%s: this session | baseline' % x, [own.get(x) if isinstance(own, dict) else None, base.get(x) if isinstance(base, dict) else None],
               'feel-%s-frames-range.json | feel-%s-frames-range.json' % (run.tag, base_tag), counted=False)
    for x in ('frames', 'median', 'p99', 'longest', 'over-2x-median'):
        m.line('trace %s: this session | baseline' % x, [own_trace.get(x) if own_trace else None, base_trace.get(x) if base_trace else None],
               'frame-trace-%s-range.tsv | frame-trace-%s-range.tsv' % (run.tag, base_tag), counted=False)
    why = None
    if not isinstance(base, dict) or base_trace is None:
        why = 'the baseline\'s frames files are not there (logs/feel-%s-frames-range.json, frame-trace-%s-range.tsv)' % (base_tag, base_tag)
    elif not isinstance(own, dict) or own_trace is None:
        why = 'this session\'s frames files are missing'
    elif own.get('maxFps') != base.get('maxFps') or not isinstance(own.get('maxFps'), (int, float)) or own.get('maxFps') <= 0:
        why = 'not the same cap above 0 (maxFps %s and %s)' % (m.show(own.get('maxFps')), m.show(base.get('maxFps')))
    elif own.get('level') != 'ShootingRange_P' or base.get('level') != 'ShootingRange_P':
        why = 'not both in the range'
    elif not isinstance(own.get('engineFramesPerSecond'), (int, float)) or not isinstance(base.get('engineFramesPerSecond'), (int, float)):
        why = 'an engine frame rate is not a number'
    if why:
        COST['note'] = 'cost not compared: ' + why
        m.line('cost against the baseline', 'not compared: ' + why, '(terms: The frames)', counted=False)
        return
    COST['note'] = 'cost compared with %s' % base_tag
    judge('C', '(a) engine fps at least 97 % of the baseline\'s', [own['engineFramesPerSecond'], base['engineFramesPerSecond']],
          'feel-%s-frames-range.json' % run.tag, lambda v: v[0] >= 0.97 * v[1], 'this session >= 0.97 x the baseline')
    judge('C', '(b) trace p99 at most 0.5 ms above the baseline\'s', [own_trace['p99'], base_trace['p99']], 'frame-trace-%s-range.tsv' % run.tag,
          lambda v: v[0] <= v[1] + 0.5, 'this session <= the baseline + 0.5 ms')
    judge('C', '(c) frames over twice the median at most 3 beyond the baseline', [own_trace['over-2x-median'], base_trace['over-2x-median']],
          'frame-trace-%s-range.tsv' % run.tag, lambda v: v[0] <= v[1] + 3, 'this session <= the baseline + 3')


# ---------------------------------------------------------------- 6. mod/candidate
def candidates(run):
    m.head('6b. Nothing under mod/candidate made by the session (the command\'s lists before and after)')
    series = m.series_of(run, quiet=True)
    judge('X', 'mod/candidate before = after (series)', m.last(series, r'mod\\candidate (holds|listing)|MOD\\CANDIDATE'), 'series-%s.txt' % run.tag,
          lambda v: 'the same files as before the session' in v and '!!!!!' not in v, 'the line "mod\\candidate holds the same files as before the session ..."')


# ---------------------------------------------------------------- the answer
ORDER = 'SNDPOWHTEFLRCX'
NAMES_OF = {'S': 'the setup did not install both steps (or a state word shows a step missing)', 'N': 'a press was not seen', 'D': 'a press counted twice',
            'P': 'a press put the puck away or the throw left Targeting', 'O': 'the choice did not reach the swap or the throw',
            'W': 'the colours did not follow the key', 'H': 'hand arcs: the puck not already ours on coming into the hand',
            'T': 'trail', 'E': 'disc path, ring or glow', 'F': 'first moments (a new part not written within 2 engine frames)', 'L': 'labels',
            'R': 'something kept writing over ours', 'C': 'the steps cost frames (terms: The frames)', 'X': 'anything else (see the marked lines)'}


def answer(letter, baseline):
    if letter != 'A':
        return '-', "the route's outcome is %s, not A: nothing about the steps follows" % letter
    if not FAILS:
        if baseline:
            return 'Z', 'baseline: forty steps on both entries, neither step present, the frames measured'
        return 'Y', ('the finished start holds: both steps installed by the setup on both entries, the key\'s walk, armed press and choice, '
                     'the colours following the key, version 2\'s records, the labels; ' + (COST['note'] or 'cost not read'))
    said = ''.join(x for x in ORDER if x in FAILS)
    return said, 'failing: ' + '; '.join(NAMES_OF[x] for x in said) + ('; ' + COST['note'] if COST['note'] else '')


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
    tag = args[0]
    baseline = '--baseline' in argv or tag.endswith('base')
    use_plan(PLAN_BASE if baseline else PLAN_MAIN)
    steps = STEPS_BASE if baseline else STEPS_MAIN
    s2.STEPS = steps
    run = m.Run(logs, tag)
    try:
        letter, reason, launcher = s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    determined = letter in ('A', 'B', 'C', 'D')
    print('OUTCOME: %s  %s' % (letter, reason))
    if not determined:
        m.note('!! the outcome is not one of A to D: %s' % letter)
    files = s5.replies(run)
    for f in list(files.values()) + run.status:
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
            FAILS.add('X')
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
            FAILS.add('X')
    reached = letter in ('A', 'A?')
    general = [0]

    def plain(name, section, *a):
        """A section of the earlier readers that marks lines without a letter: its marked lines count as X."""
        before = m.s0.marked
        m.guarded(name, section, *a)
        general[0] += m.s0.marked - before

    def kept(name, section, *a):
        try:
            return section(*a)
        except Exception as problem:  # the rest is still printed
            FAILS.add('X')
            m.line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')
            return None
    plain('the session', s2.session, run, letter, launcher)
    plain('numbers', m.numbers, run, reached)
    if reached:
        kept('numbering', numbering, run, files)
        kept('setup', setup_steps, run, launcher, steps)
        for e in (1, 2):
            kept('state %d' % e, state_checks, run, files, e, baseline)
        if not baseline:
            m.head('3. The key: stage 4\'s sections at this session\'s numbers')
            before = m.s0.marked
            own = s4.own_files(run)
            fx = s4.facts(run)
            key = {}
            for name, section, extra in (('walk', s4.walk, ()), ('arm', s4.armed_gate, ()), ('key', s4.key_and_gate, ())):
                key[name] = kept(name, section, run, reached, own, fx, *extra)
            letters = []
            for name, part in key.items():
                if not part:
                    letters.append('X')
                    continue
                letters += [x for x in part.get('letters', []) if x]
                if part.get('too-late'):
                    letters.append('X')
            kept('health', s4.health, run, reached, own)
            if m.s0.marked - before and not [x for x in letters if x in 'NDPO']:
                letters.append('X')
            FAILS.update(letters)
            kept('walk colours', walk_colours, run, files)
            c0, n0, chosen = bodies_of_sequence(files, 'arm-state', 'arm', ('armed', 'aim-ended', 'before'))
            if key.get('arm') and is_int(key['arm'].get('chosen')) and key['arm']['chosen'] >= 0:
                chosen = key['arm']['chosen']
            kept('throw A', throw_colours, run, files, 'A', n0, chosen, 'colours-after-walk', 'The armed throw (entry 1)')
            c0, n0, chosen = bodies_of_sequence(files, 'choose-state', 'choose-by-key', ('aiming',))
            if key.get('key') and is_int(key['key'].get('chosen')) and key['key']['chosen'] >= 0:
                chosen = key['key']['chosen']
            kept('throw B', throw_colours, run, files, 'B', n0, chosen, 'colours-state-2', 'The choice by the key and the second gate (entry 2)')
            m.head('4d. The labels: each waiting body\'s marker')
            for role in ('markers-1', 'markers-after-1', 'markers-2', 'markers-after-2'):
                kept(role, labels, run, files, role)
        kept('frames', frames, run, baseline)
    else:
        m.head('2 to 5. The steps')
        m.note('not reached')
    kept('candidates', candidates, run)
    # The stage 2 reader's setup section judges the same result file as section 2 (distinct steps, every step ok, the
    # readiness reply, the swap queue): its marked lines count under S when section 2 found S already, else under X.
    before = general[0]
    plain('setup', s2.setup, run, letter)
    if general[0] > before and 'S' in FAILS:
        general[0] = before
    if baseline:
        # The baseline throws nothing, so the bridge's log has no "selected" line for a thrown object (MEASURED in
        # threebody6base, where the shared section marked it): listed there, not judged.
        real_need = m.need

        def need_without_throw(reading, value, where, wanted, wanted_text=None, **kw):
            if reading.startswith('projectile display: selected'):
                return m.line(reading + ' (nothing is thrown in the baseline: listed)',
                              'none' if value is MISSING else value, where, counted=False)
            return real_need(reading, value, where, wanted, wanted_text, **kw)
        m.need = need_without_throw
        try:
            plain('bridge', s2.bridge, run, letter)
        finally:
            m.need = real_need
    else:
        plain('bridge', s2.bridge, run, letter)
    plain('owner', m.owner, run)
    if general[0]:
        FAILS.add('X')
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    if m.s0.marked and not FAILS and letter == 'A':
        FAILS.add('X')
    try:
        said, why = answer(letter, baseline)
    except Exception as problem:
        said, why = 'X', 'the reader could not decide the answer: %s: %s' % (type(problem).__name__, str(problem)[:160])
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and said == ('Z' if baseline else 'Y') and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
