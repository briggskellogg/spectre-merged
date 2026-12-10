"""Read the result files of the three-body stage 4 session (tag threebody4). File-only.

usage: read-three-body-stage4.py <tag> [--full] [--logs DIR]

Stage 4 is stage 2's route (the staged test build v81, the launcher's in-game setup with the travel word) with one
optional step on it: mod/three-body-puck-key.js (sent as its session copy mod/candidate/three-body-puck-key.js),
which makes a further press of the puck action, with the puck in hand and the throw aiming, choose the OTHER
teammate as the next body. mod/probe/three-body-key-walk.js drives it and reads it; the runner's own gate stage
throws the puck after a choice made by the key. Terms: tools/pending/three-body/stage4/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision), then one line per
reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that is missing or
wrong. Before the last OUTCOME line it prints the ANSWER of the terms: K (the key cycle holds), N (a press was not
seen), D (a press counted twice), P (the second press put the puck away or the throw left Targeting), O (the choice
did not reach the swap or the throw), X (anything else, named), '-' when the outcome is not A.
Exit code 0 only for the answer K with no line marked !!, else 1.

Replies are matched by their script stage number (the constants below, from run-stage4.cmd's stage list), never by
their place among the replies that came, and the transcript's own stage list is checked against them.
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

KEY = 'three-body-puck-key'
WALK = 'three-body-key-walk'
FACTS = 'three-body-facts'
# Script stage numbers in run-stage4.cmd's stage list (the runner numbers every 'script:' stage it sends).
INSTALL_AT = (2, 15)
WALK_AT, WALK_STATE = 4, 5
SWAP_AT, SWAP_STATE = 8, 9
DEAD_STATE = 14
KEY_AT, KEY_STATE = 17, 18
FIRST_STATE, SECOND_STATE, AFTER_GATE_STATE = 3, 16, 22
FACTS_AT = {'first': 1, 'after-walk': 6, 'after-swap': 10, 'second-entry': 13, 'after-key': 19, 'after-gate': 21}
EXPECTED = dict([(n, (KEY, 'install')) for n in INSTALL_AT] +
                [(n, (WALK, 'state')) for n in (FIRST_STATE, WALK_STATE, SWAP_STATE, DEAD_STATE, SECOND_STATE, KEY_STATE, AFTER_GATE_STATE)] +
                [(WALK_AT, (WALK, 'walk')), (SWAP_AT, (WALK, 'during-swap')), (KEY_AT, (WALK, 'choose-by-key'))] +
                [(n, (FACTS, 'read')) for n in FACTS_AT.values()])
REASONS = ('not-in-hand', 'not-aiming', 'swap', 'redeploy', 'other')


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
    m.need('install, key-walk and facts stages at the expected numbers', wrong if wrong is MISSING else (wrong or 'all at %s' % sorted(EXPECTED)),
           'hands-off-%s.txt: session ... starting: stages' % run.tag, lambda v: isinstance(v, str), 'every one at its number (rows: number, expected, found)')


def own_files(run):
    """The step's and the key-walk probe's replies, by script number (the stage 1 run object does not know them)."""
    found = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(%s|%s)(?:-(.+))?\.json$' % (re.escape(run.tag), KEY, WALK))
    for path in glob.glob(os.path.join(run.logs, 'feel-%s-script-*.json' % run.tag)):
        hit = pattern.search(os.path.basename(path))
        if hit:
            n = int(hit.group(1))
            found[n] = {'n': n, 'probe': hit.group(2), 'word': hit.group(3) or '', 'name': os.path.basename(path), 'data': run.json(path)}
    return found


def get(f, path):
    if f is None:
        return MISSING
    try:
        return m.field(f, path)
    except Exception:
        return MISSING


def at(files, n, probe, word):
    f = files.get(n)
    return f if f is not None and f['probe'] == probe and f['word'] == word else None


def sequence(f, name):
    """The last sequence of that name in a key-walk state reply, or None."""
    seqs = get(f, ['sequences'])
    if not isinstance(seqs, list):
        return None
    hits = [s for s in seqs if isinstance(s, dict) and s.get('name') == name]
    return hits[-1] if hits else None


def record(seq, name):
    rows = seq.get('records') if isinstance(seq, dict) else None
    hits = [r for r in rows if isinstance(r, dict) and r.get('name') == name] if isinstance(rows, list) else []
    return hits[-1] if hits else None


def rv(rec, *path):
    v = rec
    for p in path:
        if isinstance(v, dict) and p in v:
            v = v[p]
        else:
            return MISSING
    return v


def facts(run):
    by_n = dict((f['n'], f) for f in run.all(FACTS, 'read'))
    return dict((k, by_n.get(n)) for k, n in FACTS_AT.items())


# ---------------------------------------------------------------- 2. the install
def install(run, reached, files):
    m.head('2. The step installed (mod/three-body-puck-key.js, session copy under mod/candidate)')
    if not reached:
        m.note('not reached')
        return None
    s = {}
    for k, n in enumerate(INSTALL_AT, 1):
        f = at(files, n, KEY, 'install')
        where = 'feel-%s-script-%d-%s-install.json' % (run.tag, n, KEY)
        if f is None:
            m.line('install %d: reply (script %d)' % (k, n), MISSING, where)
            s[k] = False
            continue
        m.need('install %d: installed' % k, get(f, ['installed']), m.where(f, ['installed']), True)
        m.need('install %d: bodies' % k, get(f, ['bodies']), m.where(f, ['bodies']), 3)
        att = get(f, ['attached'])
        m.need('install %d: machines attached (3 swap, 3 throw)' % k, len(att) if isinstance(att, list) else att, m.where(f, ['attached']), 6)
        m.line('install %d: attached to' % k, get(f, ['attached-to']), m.where(f, ['attached-to']), counted=False)
        if k == 2:
            m.need('install 2: the earlier one disposed first', get(f, ['disposed-earlier']), m.where(f, ['disposed-earlier']), True)
        s[k] = get(f, ['installed']) is True and get(f, ['bodies']) == 3
    st = at(files, FIRST_STATE, WALK, 'state')
    m.need('the step active before the walk', get(st, ['step', 'active']), m.where(st, ['step', 'active']) if st else 'script %d' % FIRST_STATE, True)
    m.line('before the walk: in control, next, puck in hand, throw state',
           [get(st, ['now', 'in-control-index']), get(st, ['now', 'next-index']), get(st, ['now', 'puck-in-hand']), get(st, ['now', 'throw-state'])],
           m.where(st, ['now']) if st else 'script %d' % FIRST_STATE, counted=False)
    return s


def judged(tag, rec, want_choices, want_next, want_hand, where, out):
    """One record of a sequence judged; returns the letter it points to, or None."""
    if rec is None:
        m.line('%s: record' % tag, MISSING, where)
        out['missing'] = True
        return 'X'
    d_choices, d_presses = rv(rec, 'since', 'choices'), rv(rec, 'since', 'presses')
    m.line('%s: presses / choices since the start, ignored' % tag, [d_presses, d_choices, rv(rec, 'since', 'ignored')], where, counted=False)
    m.need('%s: choices since the start' % tag, d_choices, where, want_choices)
    if want_next is not None:
        m.need('%s: next body index' % tag, rv(rec, 'next-index'), where, want_next)
    if want_hand:
        m.need('%s: puck in hand, throw aiming' % tag, [rv(rec, 'puck-in-hand'), rv(rec, 'throw-state')], where,
               lambda v: v == [True, 'Targeting'], '[true, "Targeting"]')
    else:
        m.need('%s: puck away' % tag, rv(rec, 'puck-in-hand'), where, False)
    if want_hand and (rv(rec, 'puck-in-hand') is not True or rv(rec, 'throw-state') != 'Targeting'):
        return 'P'
    if m.is_int(d_choices) and d_choices > want_choices:
        return 'D'
    if m.is_int(d_choices) and d_choices < want_choices:
        return 'N'
    if want_next is not None and rv(rec, 'next-index') != want_next:
        return 'O'
    return None


def presses_between(a, b):
    pa, pb = rv(a, 'since', 'presses'), rv(b, 'since', 'presses')
    return pb - pa if m.is_int(pa) and m.is_int(pb) else MISSING


# ---------------------------------------------------------------- 3. the walk
def walk(run, reached, files, fx):
    m.head('3. The walk: puck out, a second press, a third press, the cancel (key-walk walk)')
    if not reached:
        m.note('not reached')
        return None
    s = {'letters': []}
    start = at(files, WALK_AT, WALK, 'walk')
    m.need('walk: started', get(start, ['run', 'started']), m.where(start, ['run', 'started']) if start else 'script %d' % WALK_AT, True)
    st = at(files, WALK_STATE, WALK, 'state')
    seq = sequence(st, 'walk')
    where = (st['name'] + ': sequences[walk]') if st else 'feel-%s-script-%d-%s-state.json' % (run.tag, WALK_STATE, WALK)
    if seq is None:
        m.line('walk: the sequence in the state reply', MISSING, where)
        s['letters'].append('X')
        return s
    m.need('walk: how it ended', seq.get('why'), where, 'finished')
    m.need('walk: the puck in hand and aiming after the first press', (seq.get('findings') or {}).get('aiming-seen'), where, True)
    if seq.get('skip') or seq.get('error'):
        m.line('walk: skipped or threw', 'ERROR: %s' % (seq.get('skip') or seq.get('error')), where)
        s['letters'].append('X')
        return s
    first = record(seq, 'after-first')
    c0, n0 = rv(first, 'in-control-index'), rv(first, 'next-index')
    other = [i for i in range(3) if i not in (c0, n0)] if m.is_int(c0) and m.is_int(n0) and c0 != n0 else []
    other = other[0] if len(other) == 1 else MISSING
    m.line('walk: in control, next before the second press, the other teammate', [c0, n0, other], where + '.after-first', counted=False)
    letters = [judged('after the first press', first, 0, None, True, where + '.after-first', s)]
    second = record(seq, 'after-second')
    letters.append(judged('after the second press', second, 1, other if other is not MISSING else -1, True, where + '.after-second', s))
    third = record(seq, 'after-third')
    letters.append(judged('after the third press', third, 2, n0 if m.is_int(n0) else -1, True, where + '.after-third', s))
    for tag, a, b in (('second', first, second), ('third', second, third)):
        if a is not None and b is not None:
            d = presses_between(a, b)
            m.need('walk: presses counted for the %s press' % tag, d, where, 1)
            if m.is_int(d) and d == 0:
                letters.append('N')
            elif m.is_int(d) and d > 1:
                letters.append('D')
    cancel = record(seq, 'after-cancel')
    letters.append(judged('after the cancel', cancel, 2, n0 if m.is_int(n0) else -1, False, where + '.after-cancel', s))
    s['letters'] = [x for x in letters if x]
    s['after-walk-next'] = rv(cancel, 'next-index') if cancel else MISSING
    f = fx.get('after-walk')
    m.need('facts read after the walk: the same next body', get(f, ['player', 'next', 'body-index']), m.where(f, ['player', 'next', 'body-index']) if f else 'script %d' % FACTS_AT['after-walk'],
           lambda v, w=s['after-walk-next']: m.is_int(w) and v == w, 'index %s' % m.show(s['after-walk-next']))
    return s


# ---------------------------------------------------------------- 4. a press during a swap
def during_swap(run, reached, files, fx):
    m.head('4. The puck action pressed during a swap (key-walk during-swap)')
    if not reached:
        m.note('not reached')
        return None
    s = {'letters': []}
    start = at(files, SWAP_AT, WALK, 'during-swap')
    m.need('during-swap: started', get(start, ['run', 'started']), m.where(start, ['run', 'started']) if start else 'script %d' % SWAP_AT, True)
    st = at(files, SWAP_STATE, WALK, 'state')
    seq = sequence(st, 'during-swap')
    where = (st['name'] + ': sequences[during-swap]') if st else 'feel-%s-script-%d-%s-state.json' % (run.tag, SWAP_STATE, WALK)
    if seq is None:
        m.line('during-swap: the sequence in the state reply', MISSING, where)
        s['letters'].append('X')
        return s
    fnd = seq.get('findings') or {}
    m.need('during-swap: how it ended', seq.get('why'), where, 'finished')
    m.need('during-swap: the swap\'s transfer seen before the puck press', fnd.get('transfer-seen'), where, True)
    if fnd.get('transfer-seen') is not True:
        s['letters'].append('X')
        return s
    a, b = record(seq, 'at-puck-press'), record(seq, 'after-swap')
    m.line('during-swap: swap machine state at the press', [rv(a, 'swap-state'), rv(a, 'swap-transfer')], where + '.at-puck-press', counted=False)
    d_presses = presses_between(a, b) if a is not None and b is not None else MISSING
    d_swap = rv(b, 'since', 'ignored', 'swap')
    d_choices = rv(b, 'since', 'choices')
    m.need('during-swap: presses counted', d_presses, where + '.after-swap', 1)
    m.need('during-swap: ignored under swap', d_swap, where + '.after-swap', 1)
    m.need('during-swap: choices unchanged', d_choices, where + '.after-swap', 0)
    m.need('during-swap: the swap ended in another body', fnd.get('swap-ended-in-another-body'), where, True)
    m.need("during-swap: the original then took the puck out in the new body", fnd.get('puck-in-hand-in-new-body'), where, True)
    m.line('during-swap: the throw state in the new body', fnd.get('throw-state-in-new-body'), where, counted=False)
    m.line('during-swap: in control, next after the swap', [rv(b, 'in-control-index'), rv(b, 'next-index')], where + '.after-swap', counted=False)
    if m.is_int(d_presses) and d_presses == 0:
        s['letters'].append('N')
    elif (m.is_int(d_presses) and d_presses > 1) or (m.is_int(d_choices) and d_choices > 0):
        s['letters'].append('D' if m.is_int(d_presses) and d_presses > 1 else 'X')
    elif d_swap != 1 or d_choices != 0:
        s['letters'].append('X')
    f = fx.get('after-swap')
    m.line('facts read after the swap: in control, next', [get(f, ['player', 'in-control-index']), get(f, ['player', 'next', 'body-index'])],
           m.where(f, ['player']) if f else 'script %d' % FACTS_AT['after-swap'], counted=False)
    return s


# ---------------------------------------------------------------- 5. the old step after a new range entry
def second_entry(run, reached, files):
    m.head('5. The first entry\'s step after the new range entry (its report must say the world is gone, not throw)')
    if not reached:
        m.note('not reached')
        return
    st = at(files, DEAD_STATE, WALK, 'state')
    where = m.where(st, ['step']) if st else 'feel-%s-script-%d-%s-state.json' % (run.tag, DEAD_STATE, WALK)
    err = get(st, ['step', 'error'])
    if err is not MISSING and err is not None:
        m.line('the old step answers', 'ERROR: its report did not answer: %s' % m.show(err), where)
    else:
        m.need('the old step: world-current', get(st, ['step', 'world-current']), where, False)
    m.line('the old step: machines alive, note', [get(st, ['step', 'machines-alive']), get(st, ['step', 'note'])], where, counted=False)


# ---------------------------------------------------------------- 6. the key's choice, and the gate
def key_and_gate(run, reached, files, fx):
    m.head("6. A choice by the key, the puck away, then the runner's gate stage throws it (key-walk choose-by-key; gate)")
    if not reached:
        m.note('not reached')
        return None
    s = {'letters': []}
    start = at(files, KEY_AT, WALK, 'choose-by-key')
    m.need('choose-by-key: started', get(start, ['run', 'started']), m.where(start, ['run', 'started']) if start else 'script %d' % KEY_AT, True)
    st = at(files, KEY_STATE, WALK, 'state')
    seq = sequence(st, 'choose-by-key')
    where = (st['name'] + ': sequences[choose-by-key]') if st else 'feel-%s-script-%d-%s-state.json' % (run.tag, KEY_STATE, WALK)
    if seq is None:
        m.line('choose-by-key: the sequence in the state reply', MISSING, where)
        s['letters'].append('X')
        return s
    m.need('choose-by-key: how it ended', seq.get('why'), where, 'finished')
    if seq.get('skip') or seq.get('error'):
        m.line('choose-by-key: skipped or threw', 'ERROR: %s' % (seq.get('skip') or seq.get('error')), where)
        s['letters'].append('X')
        return s
    aim, ch, ca = record(seq, 'aiming'), record(seq, 'after-choice'), record(seq, 'after-cancel')
    c0, n0 = rv(aim, 'in-control-index'), rv(aim, 'next-index')
    other = [i for i in range(3) if i not in (c0, n0)] if m.is_int(c0) and m.is_int(n0) and c0 != n0 else []
    other = other[0] if len(other) == 1 else -1
    m.line('choose-by-key: in control, next before the press, the other teammate', [c0, n0, other], where + '.aiming', counted=False)
    s['letters'].append(judged('choose-by-key: after the press', ch, 1, other, True, where + '.after-choice', s))
    if aim is not None and ch is not None:
        d = presses_between(aim, ch)
        m.need('choose-by-key: presses counted for the press', d, where, 1)
        s['letters'].append('N' if d == 0 else ('D' if m.is_int(d) and d > 1 else None))
    s['letters'].append(judged('choose-by-key: puck away', ca, 1, other, False, where + '.after-cancel', s))
    s['chosen'] = other
    f = fx.get('after-key')
    seen = get(f, ['player', 'next', 'body-index'])
    m.need('facts read after the choice: the chosen body is next', seen, m.where(f, ['player', 'next', 'body-index']) if f else 'script %d' % FACTS_AT['after-key'],
           lambda v, w=other: v == w, 'index %s' % other)
    if m.is_int(seen) and seen != other:
        s['letters'].append('O')
    # The gate.
    gname = 'feel-%s-gate.json' % run.tag
    record_ = run.json(os.path.join(run.logs, gname)) if os.path.exists(os.path.join(run.logs, gname)) else None
    if record_ is None:
        m.line("the runner's gate record", MISSING, gname)
        s['letters'].append('X')
        return s
    m.need('gate: how it ended', record_.get('why', record_.get('error')), gname + ': why', 'arrived')
    m.need('gate: body swapped', record_.get('swapped'), gname + ': swapped', True)
    m.line('gate: the puck factory\'s last record', record_.get('puck', MISSING), gname + ': puck', counted=False)
    arrived = record_.get('why') == 'arrived' and record_.get('swapped') is True
    before, after = fx.get('after-key'), fx.get('after-gate')
    if before is None or after is None:
        m.line('facts reads before and after the gate stage', MISSING, 'scripts %d and %d' % (FACTS_AT['after-key'], FACTS_AT['after-gate']))
        s['letters'].append('X')
        return s
    pb, pa = m.bodies_of(before), m.bodies_of(after)
    moved = []
    if pb and pa and len(pb) == len(pa):
        for i, (x, y) in enumerate(zip(pb, pa)):
            p, q = x.get('position'), y.get('position')
            if isinstance(p, list) and isinstance(q, list) and len(p) == 3 and len(q) == 3 and all(isinstance(v, (int, float)) for v in p + q):
                d = math.sqrt(sum((p[j] - q[j]) ** 2 for j in range(3)))
                if d > 50:
                    moved.append([i, round(d)])
    m.line('bodies moved over 50 cm across the gate [index, cm]', moved if moved else 'none moved', '%s / %s: player.bodies[].position' % (before['name'], after['name']), counted=False)
    now = get(after, ['player', 'in-control-index'])
    m.need('the puck placed, and the swap took, the body chosen by the key', now, m.where(after, ['player', 'in-control-index']), lambda v, w=other: v == w, 'index %s' % other)
    m.need('the chosen body is among the bodies that moved', [r[0] for r in moved], 'player.bodies[].position', lambda v, w=other: w in v, 'index %s' % other)
    if arrived and m.is_int(now) and (now != other or other not in [r[0] for r in moved]):
        s['letters'].append('O')
    elif not arrived:
        s['letters'].append('X')
    # The gate's own puck press (with the puck not in hand): never a choice.
    sa, sb = at(files, KEY_STATE, WALK, 'state'), at(files, AFTER_GATE_STATE, WALK, 'state')
    cb, ca_ = get(sa, ['step', 'choices']), get(sb, ['step', 'choices'])
    pb_, pa_ = get(sa, ['step', 'presses']), get(sb, ['step', 'presses'])
    ib, ia = get(sa, ['step', 'ignored', 'not-in-hand']), get(sb, ['step', 'ignored', 'not-in-hand'])
    wg = '%s / %s: step' % (sa['name'] if sa else '?', sb['name'] if sb else '?')
    m.need('across the gate: choices unchanged', [cb, ca_], wg, lambda v: all(m.is_int(x) for x in v) and v[0] == v[1], 'the same number before and after')
    dp = pa_ - pb_ if m.is_int(pa_) and m.is_int(pb_) else MISSING
    di = ia - ib if m.is_int(ia) and m.is_int(ib) else MISSING
    if dp == 0:
        m.line("across the gate: the gate's puck press (puck not in hand) was not seen by the step (no machine ran then)", 'not seen', wg, counted=False)
    else:
        m.need("across the gate: the gate's puck press ignored under not-in-hand", [dp, di], wg, lambda v: v == [1, 1], '[1 press, 1 not-in-hand]')
    if m.is_int(cb) and m.is_int(ca_) and ca_ != cb:
        s['letters'].append('X')
    return s


# ---------------------------------------------------------------- 7. the step's health over the session
def health(run, reached, files):
    m.head("7. The step's own record at the end (key-walk state after the gate)")
    if not reached:
        m.note('not reached')
        return None
    st = at(files, AFTER_GATE_STATE, WALK, 'state')
    where = m.where(st, ['step']) if st else 'feel-%s-script-%d-%s-state.json' % (run.tag, AFTER_GATE_STATE, WALK)
    m.need('step still active', get(st, ['step', 'active']), where, True)
    m.need('step errors', get(st, ['step', 'errors']), where, 0)
    m.need('step: list not restored', get(st, ['step', 'list-not-restored']), where, 0)
    m.line('step: halted', get(st, ['step', 'halted']), where, counted=False)
    m.line('step: presses, choices, ignored', [get(st, ['step', 'presses']), get(st, ['step', 'choices']), get(st, ['step', 'ignored'])], where, counted=False)
    m.line('step: presses with no reading of the tick before', get(st, ['step', 'unobserved-before']), where, counted=False)
    m.line('step: ticks read, frames read', [get(st, ['step', 'ticks']), get(st, ['step', 'frames-read'])], where, counted=False)
    m.line('step: last choice', get(st, ['step', 'last-choice']), where, counted=False)
    m.line('step: last refusal, last error', [get(st, ['step', 'last-refusal']), get(st, ['step', 'last-error'])], where, counted=False)
    # Every press the step counts is a choice or ignored under one reason (mod/three-body-puck-key.js onPress): the
    # totals of each state reply, and each record's change since its sequence's start, must add up.
    for n in sorted(files):
        f = files[n]
        if f['probe'] != WALK or f['word'] != 'state' or not isinstance(f['data'], dict):
            continue
        sums = []
        s = get(f, ['step'])
        if isinstance(s, dict) and 'presses' in s:
            sums.append(('step', s.get('presses'), s.get('choices'), s.get('ignored')))
        for seq in (get(f, ['sequences']) if isinstance(get(f, ['sequences']), list) else []):
            for r in ((seq.get('records') or []) if isinstance(seq, dict) else []):
                d = r.get('since') if isinstance(r, dict) else None
                if isinstance(d, dict):
                    sums.append(('%s.%s' % (seq.get('name'), r.get('name')), d.get('presses'), d.get('choices'), d.get('ignored')))
        wrong = []
        for label, p, c, ig in sums:
            vals = list(ig.values()) if isinstance(ig, dict) else None
            if not (m.is_int(p) and m.is_int(c) and vals is not None and all(m.is_int(v) for v in vals) and p == c + sum(vals)):
                wrong.append([label, p, c, ig])
        m.need('%s: presses = choices + ignored (totals and every record)' % f['name'], wrong or 'all %d add up' % len(sums), f['name'],
               lambda v: isinstance(v, str), 'every one adds up (rows: where, presses, choices, ignored)')
    for n in sorted(files):
        f = files[n]
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
        if f['probe'] == WALK and f['word'] not in ('state', 'walk', 'during-swap', 'choose-by-key'):
            m.note('!! %s: a key-walk word the stage list does not have' % f['name'])
        if (n, (f['probe'], f['word'])) not in EXPECTED.items():
            m.note('!! %s: a reply at script number %d, where the stage list has %s' % (f['name'], n, '%s:%s' % EXPECTED.get(n, ('-', '-'))))
    return True


# ---------------------------------------------------------------- the answer
ORDER = ('N', 'D', 'P', 'O')


def answer(letter, inst, walked, swapped, keyed, marks):
    if letter != 'A':
        return '-', "the route's outcome is %s, not A: nothing about the key follows" % letter
    if not inst or not inst.get(1):
        return 'X', 'the step did not install in the first entry'
    found = []
    for name, part in (('the walk', walked), ('the press during a swap', swapped), ('the choice by the key and the gate', keyed)):
        if not part:
            return 'X', '%s was not read' % name
        for x in part.get('letters', []):
            if x:
                found.append((x, name))
    for x in ORDER:
        hits = [n for l, n in found if l == x]
        if hits:
            why = {'N': 'a press was not seen', 'D': 'a press was counted twice', 'P': 'a press put the puck away or the throw left Targeting',
                   'O': 'the choice did not reach the swap or the throw'}[x]
            return x, '%s (%s)' % (why, ', '.join(sorted(set(hits))))
    if any(l == 'X' for l, _ in found):
        return 'X', 'see the marked lines in %s' % ', '.join(sorted(set(n for l, n in found if l == 'X')))
    if not inst.get(2):
        return 'X', 'the step did not install again in the second entry'
    if marks:
        return 'X', '%d marked lines in the stage 4 sections, and none of N, D, P or O fits: see them' % marks
    return 'K', 'the key cycle holds: a second press chose the other teammate and a third chose back, with the puck in hand and aiming; a press during a swap was ignored; the puck placed the body the key chose'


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
    # The stage list's own check counts with the stage 4 sections: replies read at numbers the session did not
    # give them are not a K.
    before = m.s0.marked
    m.guarded('numbering', numbering, run, reached)
    files = own_files(run)
    fx = facts(run)
    found = {}

    def kept(name, section, *args):
        try:
            found[name] = section(*args)
        except Exception as problem:  # the rest is still printed
            m.line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')
    kept('install', install, run, reached, files)
    kept('walk', walk, run, reached, files, fx)
    kept('swap', during_swap, run, reached, files, fx)
    kept('second', second_entry, run, reached, files)
    kept('key', key_and_gate, run, reached, files, fx)
    kept('health', health, run, reached, files)
    marks = m.s0.marked - before
    m.guarded('pictures', m.pictures, run, reached)
    m.guarded('setup', s2.setup, run, letter)
    m.guarded('bridge', s2.bridge, run, letter)
    m.guarded('owner', m.owner, run)
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    try:
        said, why = answer(letter, found.get('install'), found.get('walk'), found.get('swap'), found.get('key'), marks)
    except Exception as problem:
        said, why = 'X', 'the reader could not decide the answer: %s: %s' % (type(problem).__name__, str(problem)[:160])
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if said == 'K' and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
