"""Read the result files of the three-body stage 3 session (tag threebody3). File-only.

usage: read-three-body-stage3.py <tag> [--full] [--logs DIR]

Stage 3 is stage 2's route (the staged test build v81, the launcher's in-game setup with the travel word) with one
experiment on it: mod/probe/three-body-choice.js asks the game's own routine for the OTHER teammate as the next
body, and the session then presses the swap action and throws the puck through the gate to see where they go.
Terms: tools/pending/three-body/stage3/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision), then one line per
reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is missing or
wrong. Exit code 0 only if the outcome is A, B, C or D and no line is marked !!, else 1.
Before the last OUTCOME line it prints the ANSWER of the terms: S, L, R or O as the terms define them, X for
anything else (named), '-' when the outcome is not A. Replies are matched by their script stage number (CHOOSE_AT,
PRESS_AT, RING_AT below, from run-stage3.cmd's stage list), and the transcript's own stage list is checked against them.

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
# The runner numbers every 'script:' stage it sends, whether a reply comes or not (tools/run-hands-off-session.ps1,
# Invoke-ScriptStage), so each reply of stage 3 is known by its number in run-stage3.cmd's stage list. A reply is
# matched by that number, never by its place among the replies that came: a lost reply must not shift the others.
CHOOSE_AT = (5, 10, 14, 15, 21)
PRESS_AT = (8, 12)
RING_AT = 16
EXPECTED = dict([(n, ('three-body-choice', 'choose')) for n in CHOOSE_AT] + [(n, ('first-aim-2', 'swap')) for n in PRESS_AT] +
                [(RING_AT, ('three-body-choice', 'ring')), (3, ('three-body-choice', 'engine'))])


def stage_numbers(run):
    """The script stages of the session's own stage list (the transcript's 'starting' line): {number: (probe, word)}."""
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


def numbering(run, reached):
    m.head("1d. The session's stage list against the numbers this reader reads replies by")
    if not reached:
        m.note('not reached')
        return
    found = stage_numbers(run)
    wrong = MISSING if found is None else [[n, '%s:%s' % want, '%s:%s' % found.get(n, ('-', '-'))] for n, want in sorted(EXPECTED.items()) if found.get(n) != want]
    m.need('choose, swap, ring and engine stages at the expected numbers', wrong if wrong is MISSING else (wrong or 'all at %s' % sorted(EXPECTED)),
           'hands-off-%s.txt: session ... starting: stages' % run.tag, lambda v: isinstance(v, str), 'every one at its number (rows: number, expected, found)')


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
    """Prints the choice lines; returns per choose k (1 to 5) what the answer needs."""
    m.head('2. The choice of the other teammate (mod/probe/three-body-choice.js, word choose)')
    if not reached:
        m.note('not reached')
        return None
    files = choice_files(run)
    for f in files:
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
    by_n = dict((f['n'], f) for f in files)
    for f in files:
        if f['word'] == 'choose' and f['n'] not in CHOOSE_AT:
            m.note('!! %s: a choose reply at script number %d, where the stage list has none' % (f['name'], f['n']))
    reads = run.all('three-body-facts', 'read')
    found = [n for n in CHOOSE_AT if n in by_n and by_n[n]['word'] == 'choose']
    m.need('choose replies at their stage numbers %s' % list(CHOOSE_AT), len(found) if found else MISSING,
           'feel-%s-script-<n>-three-body-choice-choose.json' % run.tag, CHOOSES)
    summary = {}
    for k, n in enumerate(CHOOSE_AT, 1):
        tag = 'choose %d' % k
        c = by_n.get(n)
        s = summary[k] = {'n': n, 'file': c, 'state': 'missing'}
        if c is None or c['word'] != 'choose':
            m.line('%s: reply (script %d)' % (tag, n), MISSING, 'feel-%s-script-%d-three-body-choice-choose.json' % (run.tag, n))
            continue
        if not isinstance(c['data'], dict) or m.mark_of(m.g(c['data'], 'error')) == 'ERROR':
            s['state'] = 'error'
        refused = get(c, ['refused'])
        if refused is not MISSING and refused is not None:
            m.line('%s: refused' % tag, 'ERROR: refused: %s' % refused, m.where(c, ['refused']))
            s['state'] = 'refused'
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
        elif written is False:
            m.line('%s: list not written (already in place)' % tag, written,
                   m.where(c, ['write', 'list-written']), counted=False)
        else:
            m.line('%s: list written or not' % tag, written, m.where(c, ['write', 'list-written']), null_ok=False)
        call = [get(c, ['write', 'called']), get(c, ['write', 'threw'])]
        m.need("%s: the game's routine called, no throw" % tag, call,
               m.where(c, ['write']), lambda v: v == [True, None], 'called true, threw null')
        m.need('%s: the list is as before afterwards' % tag, get(c, ['order-as-before']), m.where(c, ['order-as-before']), True)
        m.need('%s: the body in control did not change' % tag, get(c, ['in-control-unchanged']), m.where(c, ['in-control-unchanged']), True)
        m.need('%s: the game now names the other body as next' % tag, get(c, ['chosen']), m.where(c, ['chosen']), True)
        m.line('%s: next body after (index, avatar id)' % tag, [get(c, ['after', 'next-index']), get(c, ['after', 'next-id'])],
               m.where(c, ['after']), counted=False)
        s.update({'state': s['state'] if s['state'] == 'error' else 'answered', 'written': written, 'took': took, 'called': call == [True, None],
                  'as-before': get(c, ['order-as-before']), 'control-same': get(c, ['in-control-unchanged']),
                  'chosen': get(c, ['chosen']), 'next-before': get(c, ['before', 'next-index']), 'next-after': get(c, ['after', 'next-index']),
                  'facts': None})
        # The facts probe's own reading right after it, where no other stage of this probe lies between.
        _, fa = around(reads, n)
        later = [f for f in files if f['n'] > n] + [{'n': x} for x in CHOOSE_AT + (RING_AT,) if x > n]
        nearest = min([f['n'] for f in later]) if later else None
        if fa is not None and (nearest is None or fa['n'] < nearest):
            want = s['next-after']
            seen = get(fa, ['player', 'next', 'body-index'])
            m.need('%s: facts probe reads the same next body' % tag, seen,
                   m.where(fa, ['player', 'next', 'body-index']), lambda v, w=want: m.is_int(w) and v == w, 'index %s' % want)
            s['facts'] = m.is_int(want) and seen == want
            s['facts-file'] = fa['name']
    c3, c4 = summary[3].get('file'), summary[4].get('file')
    if c3 is not None and c4 is not None:
        m.need('choose 3 and 4 (same body in control): there and back',
               [get(c3, ['before', 'next-index']), get(c3, ['after', 'next-index']), get(c4, ['after', 'next-index'])],
               '%s / %s' % (c3['name'], c4['name']),
               lambda v: all(m.is_int(x) for x in v) and v[0] == v[2] and v[0] != v[1], 'first = third, second different')
    else:
        m.line('choose 3 and 4 (same body in control): there and back', MISSING, 'scripts %d and %d' % CHOOSE_AT[2:4])
    rings = [f for f in files if f['word'] == 'ring']
    if not rings:
        m.line('ring reply', MISSING, 'feel-%s-script-%d-three-body-choice-ring.json' % (run.tag, RING_AT))
    for r in rings:
        c, a = get(r, ['after', 'in-control-index']), get(r, ['after', 'next-index'])
        m.need("ring: next is the body after the one in control", [c, a], m.where(r, ['after']),
               lambda v: all(m.is_int(x) for x in v) and v[1] == (v[0] + 1) % 3, 'next index = (in control + 1) mod 3')
    return summary


# ---------------------------------------------------------------- 3. where the swap goes
def swaps(run, reached, chosen):
    m.head('3. The swap action after a choice: which body it goes to')
    if not reached:
        m.note('not reached')
        return None
    reads = run.all('three-body-facts', 'read')
    by_n = dict((p['n'], p) for p in run.all('first-aim-2', 'swap'))
    for n in sorted(by_n):
        if n not in PRESS_AT:
            m.note('!! %s: a swap press at script number %d, where the stage list has none' % (by_n[n]['name'], n))
    found = [n for n in PRESS_AT if n in by_n]
    m.need('swap presses at their stage numbers %s' % list(PRESS_AT), len(found) if found else MISSING, 'feel-%s-script-<n>-first-aim-2-swap.json' % run.tag, 2)
    summary = {}
    for i, n in enumerate(PRESS_AT, 1):
        p = by_n.get(n)
        s = summary[i] = {'n': n, 'to-next': None, 'to-chosen': None}
        if p is None:
            m.line('press %d: reply (script %d)' % (i, n), MISSING, 'feel-%s-script-%d-first-aim-2-swap.json' % (run.tag, n))
            continue
        m.need('press %d: sent' % i, get(p, ['swap']), m.where(p, ['swap']), 'scheduled')
        fb, fa = around(reads, n)
        nxt, now = get(fb, ['player', 'next', 'body-index']), get(fa, ['player', 'in-control-index'])
        m.line('press %d: control before, next before, control after' % i,
               [get(fb, ['player', 'in-control-index']), nxt, now], '%s / %s' % (fb['name'] if fb else '?', fa['name'] if fa else '?'), counted=False)
        m.need('press %d: the swap went to the body that was next' % i, now, m.where(fa, ['player', 'in-control-index']) if fa else '?',
               lambda v, w=nxt: m.is_int(w) and v == w, 'index %s' % nxt)
        # The body choose i named (choose 1 before press 1, choose 2 before press 2): read for the answer, judged above.
        want = (chosen or {}).get(i, {}).get('next-after', MISSING)
        m.line('press %d: in control after = the body choose %d named' % (i, i),
               ('yes' if now == want else 'no: in control %s, choose %d named %s' % (m.show(now), i, m.show(want))) if m.is_int(now) and m.is_int(want) else MISSING,
               m.where(fa, ['player', 'in-control-index']) if fa else '?', counted=False)
        s['to-next'] = m.is_int(nxt) and now == nxt
        s['to-chosen'] = (now == want) if m.is_int(now) and m.is_int(want) else None
        m.line("press %d: next body after the swap (game's refill)" % i, get(fa, ['player', 'next', 'body-index']),
               m.where(fa, ['player', 'next', 'body-index']) if fa else '?', counted=False)
    return summary


# ---------------------------------------------------------------- 4. where the puck goes
def gate(run, reached, chosen):
    m.head("4. The puck through the gate after a choice (the runner's 'gate' stage): which body it places")
    if not reached:
        m.note('not reached')
        return None
    reads = run.all('three-body-facts', 'read')
    s = {'arrived': None, 'placed-chosen': None}
    c = (chosen or {}).get(CHOOSES, {}).get('file')
    if c is None:
        m.line('the choice before the gate (choose %d, script %d)' % (CHOOSES, CHOOSE_AT[-1]), MISSING, 'feel-%s-script-%d-three-body-choice-choose.json' % (run.tag, CHOOSE_AT[-1]))
        return s
    _, before = around(reads, c['n'])
    after = reads[-1] if reads else None
    if before is None or after is None or after['n'] <= before['n']:
        m.line('facts reads before and after the gate stage', MISSING, 'the read after choose %d and the last read' % CHOOSES)
        return s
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
        s['arrived'] = record.get('why') == 'arrived' and record.get('swapped') is True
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
    now = get(after, ['player', 'in-control-index'])
    m.need('the puck placed, and the swap took, the chosen body', now,
           m.where(after, ['player', 'in-control-index']), lambda v, w=want: m.is_int(w) and v == w, 'index %s' % want)
    m.need('the chosen body is among the bodies that moved', [row[0] for row in moved], 'player.bodies[].position',
           lambda v, w=want: w in v, 'index %s' % want)
    if m.is_int(now) and m.is_int(want):
        s['placed-chosen'] = now == want and want in [row[0] for row in moved]
    return s


# ---------------------------------------------------------------- the answer (terms: S, L, R, O; anything else X)
def answer(letter, chosen, pressed, thrown, marks):
    """(answer letter, reason). marks: lines marked in the sections choice, swaps and gate."""
    if letter != 'A':
        return '-', 'the route\'s outcome is %s, not A: nothing about the choice follows' % letter
    if not chosen:
        return 'X', 'the choice section was not read'
    fault = ['choose %d' % k for k, s in sorted(chosen.items()) if s.get('state') == 'answered' and (s.get('as-before') is not True or s.get('control-same') is not True)]
    if fault:
        return 'X', 'a fault of the probe: the list not as before, or the body in control changed, after %s' % ', '.join(fault)
    first = chosen[1]
    if first.get('state') != 'answered':
        return 'X', 'choose 1 %s' % {'missing': 'gave no reply', 'refused': 'was refused', 'error': 'threw'}.get(first.get('state'), first.get('state'))
    if first.get('written') is True and first.get('took') is False:
        return 'L', 'in choose 1 the list did not read back as written'
    if first.get('took') is True and first.get('called') and first.get('chosen') is False and first.get('next-after') == first.get('next-before'):
        return 'R', 'in choose 1 the list read back as written, the routine ran, and the game still named the same body'
    broken = ['choose %d' % k for k, s in sorted(chosen.items()) if not (s.get('state') == 'answered' and s.get('called') and s.get('chosen') is True
                                                                          and (s.get('written') is not True or s.get('took') is True))]
    if broken:
        return 'X', 'not every choose was answered with the other body named: %s' % ', '.join(broken)
    elsewhere = ['the facts read after choose %d' % k for k, s in sorted(chosen.items()) if s.get('facts') is False]
    elsewhere += ['press %d' % i for i, s in sorted((pressed or {}).items()) if s.get('to-chosen') is False or s.get('to-next') is False]
    if thrown and thrown.get('arrived') and thrown.get('placed-chosen') is False:
        elsewhere.append('the puck')
    if elsewhere:
        return 'O', 'every choose named the other body, and then another body was next or taken: %s' % ', '.join(elsewhere)
    if marks == 0 and pressed and all(s.get('to-chosen') is True for s in pressed.values()) and thrown and thrown.get('arrived') and thrown.get('placed-chosen') is True:
        return 'S', 'questions 1 to 4 hold'
    return 'X', '%d marked lines in the choice, swap and gate sections, and none of S, L, R or O fits: see them' % marks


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
    m.guarded('numbering', numbering, run, reached)
    found = {}

    def kept(name, section, *args):
        try:
            found[name] = section(*args)
        except Exception as problem:  # the rest is still printed
            m.line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')
    before = m.s0.marked
    kept('choice', choice, run, reached)
    kept('swaps', swaps, run, reached, found.get('choice'))
    kept('gate', gate, run, reached, found.get('choice'))
    marks = m.s0.marked - before
    m.guarded('engine', engine, run, reached)
    m.guarded('pictures', m.pictures, run, reached)
    m.guarded('setup', s2.setup, run, letter)
    m.guarded('bridge', s2.bridge, run, letter)
    m.guarded('owner', m.owner, run)
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    try:
        said, why = answer(letter, found.get('choice'), found.get('swaps'), found.get('gate'), marks)
    except Exception as problem:
        said, why = 'X', 'the reader could not decide the answer: %s: %s' % (type(problem).__name__, str(problem)[:160])
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
