"""Read the result files of the three-body stage 3 session (tag threebody3). File-only.

usage: read-three-body-stage3.py <tag> [--full] [--logs DIR]

Stage 3 is stage 2's route (the staged test build v81, the launcher's in-game setup with the travel word) with one
experiment on it: mod/probe/three-body-choice.js asks the game's own routine for the OTHER teammate as the next
body, and the session then presses the swap action and throws the puck through the gate to see where they go.
Terms: tools/pending/three-body/stage3/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision), then one line per
reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is missing or
wrong. Exit code 0 only if the outcome is A, B, C or D and no line is marked !!, else 1.

The route's sections (the session, the setup steps, the bridge) are the stage 2 reader's, and the line format, the
marks and the run object are the stage 1 reader's; both are loaded as they are and nothing of them is copied here.
"""
import glob
import importlib.util
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('stage2_reader', os.path.join(HERE, 'read-three-body-stage2.py'))
s2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(s2)
m = s2.m
MISSING = m.MISSING
CHOOSES = 5


def choice_files(run):
    """The choice probe's replies in the order they were asked (the stage 1 run object does not know this probe)."""
    found = []
    pattern = re.compile(r'feel-%s-script-(\d+)-three-body-choice(?:-(.+))?\.json$' % re.escape(run.tag))
    for path in glob.glob(os.path.join(run.logs, 'feel-%s-script-*-three-body-choice*.json' % run.tag)):
        hit = pattern.search(os.path.basename(path))
        if hit:
            found.append({'n': int(hit.group(1)), 'probe': 'three-body-choice', 'word': hit.group(2) or 'read',
                          'name': os.path.basename(path), 'data': run.json(path)})
    return sorted(found, key=lambda f: f['n'])


def get(f, path):
    """A field of a reply, or MISSING: never a throw."""
    if f is None:
        return MISSING
    try:
        return m.field(f, path)
    except Exception:
        return MISSING


def around(reads, n):
    before = [r for r in reads if r['n'] < n]
    after = [r for r in reads if r['n'] > n]
    return (before[-1] if before else None), (after[0] if after else None)


# ---------------------------------------------------------------- 2. the choice
def choice(run, reached):
    m.head('2. The choice of the other teammate (mod/probe/three-body-choice.js, word choose)')
    if not reached:
        m.note('not reached')
        return
    files = choice_files(run)
    for f in files:
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
    chooses = [f for f in files if f['word'] == 'choose']
    reads = run.all('three-body-facts', 'read')
    m.need('choose replies', len(chooses) if chooses else MISSING, 'feel-%s-script-<n>-three-body-choice-choose.json' % run.tag, CHOOSES)
    for i, c in enumerate(chooses, 1):
        tag = 'choose %d' % i
        refused = get(c, ['refused'])
        if refused is not MISSING and refused is not None:
            m.line('%s: refused' % tag, 'ERROR: refused: %s' % refused, m.where(c, ['refused']))
            continue
        m.line('%s: in control, next before, other asked (index)' % tag,
               [get(c, ['asked', 'in-control-index']), get(c, ['asked', 'next-index']), get(c, ['asked', 'other-index'])],
               m.where(c, ['asked']), counted=False)
        m.line('%s: order before/wanted/written/put back (ids)' % tag,
               [get(c, ['write', 'order-before']), get(c, ['write', 'order-wanted']), get(c, ['write', 'order-written']),
                get(c, ['write', 'order-restored'])], m.where(c, ['write']), counted=False)
        written = get(c, ['write', 'list-written'])
        took = get(c, ['list-took-the-write'])
        if written is True:
            m.need('%s: the list read back as written' % tag, took, m.where(c, ['list-took-the-write']), True)
        else:
            m.line('%s: list not written (already in place)' % tag, written,
                   m.where(c, ['write', 'list-written']), counted=False)
        m.need("%s: the game's routine called, no throw" % tag, [get(c, ['write', 'called']), get(c, ['write', 'threw'])],
               m.where(c, ['write']), lambda v: v == [True, None], 'called true, threw null')
        m.need('%s: the list is as before afterwards' % tag, get(c, ['order-as-before']), m.where(c, ['order-as-before']), True)
        m.need('%s: the body in control did not change' % tag, get(c, ['in-control-unchanged']), m.where(c, ['in-control-unchanged']), True)
        m.need('%s: the game now names the other body as next' % tag, get(c, ['chosen']), m.where(c, ['chosen']), True)
        m.line('%s: next body after (index, avatar id)' % tag, [get(c, ['after', 'next-index']), get(c, ['after', 'next-id'])],
               m.where(c, ['after']), counted=False)
        # The facts probe's own reading right after it, where no other choice word lies between.
        _, fa = around(reads, c['n'])
        later = [f for f in files if f['n'] > c['n']]
        if fa is not None and (not later or fa['n'] < later[0]['n']):
            want = get(c, ['after', 'next-index'])
            m.need('%s: facts probe reads the same next body' % tag, get(fa, ['player', 'next', 'body-index']),
                   m.where(fa, ['player', 'next', 'body-index']), lambda v, w=want: m.is_int(w) and v == w, 'index %s' % want)
    if len(chooses) >= 4:
        m.need('choose 3 and 4 (same body in control): there and back',
               [get(chooses[2], ['before', 'next-index']), get(chooses[2], ['after', 'next-index']), get(chooses[3], ['after', 'next-index'])],
               '%s / %s' % (chooses[2]['name'], chooses[3]['name']),
               lambda v: all(m.is_int(x) for x in v) and v[0] == v[2] and v[0] != v[1], 'first = third, second different')
    for r in [f for f in files if f['word'] == 'ring']:
        c, a = get(r, ['after', 'in-control-index']), get(r, ['after', 'next-index'])
        m.need("ring: next is the body after the one in control", [c, a], m.where(r, ['after']),
               lambda v: all(m.is_int(x) for x in v) and v[1] == (v[0] + 1) % 3, 'next index = (in control + 1) mod 3')


# ---------------------------------------------------------------- 3. where the swap goes
def swaps(run, reached):
    m.head('3. The swap action after a choice: which body it goes to')
    if not reached:
        m.note('not reached')
        return
    reads = run.all('three-body-facts', 'read')
    presses = run.all('first-aim-2', 'swap')
    m.need('swap presses', len(presses) if presses else MISSING, 'feel-%s-script-<n>-first-aim-2-swap.json' % run.tag, 2)
    for i, p in enumerate(presses, 1):
        fb, fa = around(reads, p['n'])
        nxt, now = get(fb, ['player', 'next', 'body-index']), get(fa, ['player', 'in-control-index'])
        m.line('press %d: control before, next before, control after' % i,
               [get(fb, ['player', 'in-control-index']), nxt, now], '%s / %s' % (fb['name'] if fb else '?', fa['name'] if fa else '?'), counted=False)
        m.need('press %d: the swap went to the body that was next' % i, now, m.where(fa, ['player', 'in-control-index']) if fa else '?',
               lambda v, w=nxt: m.is_int(w) and v == w, 'index %s' % nxt)
        m.line("press %d: next body after the swap (game's refill)" % i, get(fa, ['player', 'next', 'body-index']),
               m.where(fa, ['player', 'next', 'body-index']) if fa else '?', counted=False)


# ---------------------------------------------------------------- 4. where the puck goes
def gate(run, reached):
    m.head("4. The puck through the gate after a choice (the runner's 'gate' stage): which body it places")
    if not reached:
        m.note('not reached')
        return
    reads = run.all('three-body-facts', 'read')
    chooses = [f for f in choice_files(run) if f['word'] == 'choose']
    if len(chooses) < CHOOSES or len(reads) < 3:
        m.line('the choice before the gate and the facts reads around it', MISSING, 'choose %d and the last two facts reads' % CHOOSES)
        return
    c = chooses[CHOOSES - 1]
    _, before = around(reads, c['n'])
    after = reads[-1]
    if before is None or after['n'] <= before['n']:
        m.line('facts reads before and after the gate stage', MISSING, 'the read after choose %d and the last read' % CHOOSES)
        return
    want = get(c, ['after', 'next-index'])
    m.line('before the throw: in control, next (the chosen body)', [get(before, ['player', 'in-control-index']), get(before, ['player', 'next', 'body-index'])],
           m.where(before, ['player']), counted=False)
    gname = 'feel-%s-gate.json' % run.tag
    record = run.json(os.path.join(run.logs, gname)) if os.path.exists(os.path.join(run.logs, gname)) else None
    if record is None:
        m.line("the runner's gate record", MISSING, gname)
    else:
        m.need('gate: how it ended', record.get('why', record.get('error')), gname + ': why', 'arrived')
        m.need('gate: body swapped', record.get('swapped'), gname + ': swapped', True)
    pb, pa = m.bodies_of(before), m.bodies_of(after)
    moved = []
    if pb and pa and len(pb) == len(pa):
        for i, (x, y) in enumerate(zip(pb, pa)):
            p, q = x.get('position'), y.get('position')
            if isinstance(p, list) and isinstance(q, list) and len(p) == 3 and len(q) == 3 and all(isinstance(v, (int, float)) for v in p + q):
                d = math.sqrt(sum((p[j] - q[j]) ** 2 for j in range(3)))
                if d > 50:
                    moved.append([i, round(d)])
    m.line('bodies moved over 50 cm across the stage [index, cm]', moved if moved else 'none moved',
           '%s / %s: player.bodies[].position' % (before['name'], after['name']), counted=False)
    m.need('the puck placed, and the swap took, the chosen body', get(after, ['player', 'in-control-index']),
           m.where(after, ['player', 'in-control-index']), lambda v, w=want: m.is_int(w) and v == w, 'index %s' % want)
    m.need('the chosen body is among the bodies that moved', [row[0] for row in moved], 'player.bodies[].position',
           lambda v, w=want: w in v, 'index %s' % want)


# ---------------------------------------------------------------- 5. what a colour step could use
def engine(run, reached):
    m.head('5. Kinds of the engine routines a colour step would need (word engine; nothing is called)')
    if not reached:
        m.note('not reached')
        return
    files = [f for f in choice_files(run) if f['word'] == 'engine']
    if not files:
        m.line('engine kinds', MISSING, 'feel-%s-script-<n>-three-body-choice-engine.json' % run.tag)
        return
    kinds = get(files[0], ['kinds'])
    if not isinstance(kinds, dict):
        m.line('engine kinds', MISSING, m.where(files[0], ['kinds']))
        return
    for name in sorted(kinds):
        m.line('kind of %s' % name, kinds[name], m.where(files[0], ['kinds', name]), counted=False)
    m.line('of these, functions', sorted(k for k, v in kinds.items() if v == 'function'), m.where(files[0], ['kinds']), counted=False)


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
    for f in run.files + run.status:
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
    reached = letter in ('A', 'A?')
    m.guarded('the session', s2.session, run, letter, launcher)
    m.guarded('numbers', m.numbers, run, reached)
    m.guarded('choice', choice, run, reached)
    m.guarded('swaps', swaps, run, reached)
    m.guarded('gate', gate, run, reached)
    m.guarded('engine', engine, run, reached)
    m.guarded('pictures', m.pictures, run, reached)
    m.guarded('setup', s2.setup, run, letter)
    m.guarded('bridge', s2.bridge, run, letter)
    m.guarded('owner', m.owner, run)
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
