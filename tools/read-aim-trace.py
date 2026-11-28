"""Read logs/aim-trace.tsv (written by the bridge command `aimtrace`, draft aimtrace.h). File-only.

usage: read-aim-trace.py <aim-trace.tsv> [--all] [--limit N]

Prints, per simulation step (rows that share manager+0x1e0), how far x (component+0x1b4)
moved on each rendered frame, and flags:
  NO-ADVANCE   x did not move on a frame although the aim transition was under way
  BACKWARD     x moved against the direction of the transition
  W-KNOCK      w (component+0x1b8) moved toward the opposite curve on that frame
  NO-ENTRY     the history holder's newest entry is older than the simulation frame
  COPY!=X      x is not the presentation copy's value after the frame
Then it replays the game's rule for w (image+0x3455b98..0x3455c28) under two readings and
says which one reproduces the recorded w:
  previous-x   the comparison value is the x the previous rendered frame left
  step-start   on a frame in which a simulation step ran, the comparison value is what the
               step-start routine (image+0x3454df0) stored: the measured value when the trace
               was taken with `calls`, otherwise the holder's own progress as the previous
               rendered frame left it
Without --all only steps inside a transition (0 < x < 1) are listed.
"""
import math
import sys

LN10 = 2.3025851      # image+0x7d75940
RATE = 0.15           # image+0x7d75184
END_TIME = 0.0333333  # image+0x7d74ff4


def number(text):
    try:
        return float(text)
    except ValueError:
        return float('nan')


def load(path):
    with open(path, encoding='utf-8') as handle:
        lines = [line.rstrip('\n').rstrip('\r') for line in handle if line.strip()]
    if not lines:
        return []
    names = lines[0].split('\t')
    rows = []
    for line in lines[1:]:
        cells = line.split('\t')
        if len(cells) != len(names):
            continue
        row = {}
        for name, cell in zip(names, cells):
            row[name] = cell if name in ('fault', 'fieldFcBits', 'historyFlags') else number(cell)
        rows.append(row)
    return rows


def approach(w, target, time, dt):
    if not time > 0:
        return target
    return w + (target - w) * (1 - math.exp(-LN10 * dt / time))


def next_w(w, x, old, dt):
    """The rule in image+0x34557f0 for component+0x1b8."""
    if x == 1.0:
        w = approach(w, 1.0, END_TIME, dt)
    elif x == 0.0:
        w = approach(w, 0.0, END_TIME, dt)
    if x > old:
        w = approach(w, 1.0, (1 - x) * RATE, dt)
    elif x < old:
        w = approach(w, 0.0, x * RATE, dt)
    return w


def eased(x, w):
    """What the pawn's aim fraction getter returns (image+0x32e1f10)."""
    return x ** 3 + w * (1 - (1 - x) ** 3 - x ** 3)


def inside(x):
    """Strictly between the two ends, with room for rounding."""
    return 1e-6 < x < 1.0 - 1e-6


def analyse(rows):
    result = {'rows': len(rows), 'steps': [], 'flags': {}, 'fit': {}, 'faults': 0, 'counted': False}
    if len(rows) < 2:
        return result
    result['faults'] = sum(1 for r in rows if r['fault'] not in ('0', ''))
    result['counted'] = any(r['stepStartCalls'] >= 0 for r in rows)
    # Per-row facts.
    facts = []
    for i, r in enumerate(rows):
        p = rows[i - 1] if i else None
        stepped = bool(p) and r['simulationFrame'] != p['simulationFrame']
        dx = r['x'] - p['x'] if p else float('nan')
        dw = r['w'] - p['w'] if p else float('nan')
        moving = inside(r['x']) or (p is not None and inside(p['x']))
        facts.append({'row': r, 'previous': p, 'stepped': stepped, 'dx': dx, 'dw': dw, 'moving': moving})
    # Direction of the transition around each row: sign of x over a window of rows.
    for i, f in enumerate(facts):
        a = rows[max(0, i - 6)]['x']
        b = rows[min(len(rows) - 1, i + 6)]['x']
        f['direction'] = 1 if b > a + 1e-6 else (-1 if b < a - 1e-6 else 0)
    # Unit: the median size of x's movement over one whole simulation step inside a transition.
    totals = {}
    for f in facts[1:]:
        if f['moving'] and f['direction']:
            totals.setdefault(f['row']['simulationFrame'], 0.0)
            totals[f['row']['simulationFrame']] += f['dx']
    sizes = sorted(abs(v) for v in totals.values() if abs(v) > 1e-6)
    unit = sizes[len(sizes) // 2] if sizes else float('nan')
    result['unit'] = unit
    flags = {'NO-ADVANCE': 0, 'BACKWARD': 0, 'W-KNOCK': 0, 'NO-ENTRY': 0, 'COPY!=X': 0}
    where = {'NO-ADVANCE': [0, 0], 'BACKWARD': [0, 0], 'W-KNOCK': [0, 0]}   # [on a step frame, on another frame]
    for f in facts[1:]:
        r = f['row']
        marks = []
        if f['moving'] and f['direction'] and unit == unit:
            if abs(f['dx']) < 0.02 * unit:
                marks.append('NO-ADVANCE')
            elif f['dx'] * f['direction'] < 0:
                marks.append('BACKWARD')
            if inside(r['x']) and f['dw'] * f['direction'] < -1e-5:
                marks.append('W-KNOCK')
        if r['historyNewest'] >= 0 and r['simulationFrame'] >= 0 and r['historyNewest'] < r['simulationFrame']:
            marks.append('NO-ENTRY')
        if r['copyPresent'] == 1 and r['copyProgress'] == r['copyProgress'] and abs(r['copyProgress'] - r['x']) > 1e-6:
            marks.append('COPY!=X')
        for m in marks:
            flags[m] += 1
            if m in where:
                where[m][0 if f['stepped'] else 1] += 1
        f['marks'] = marks
    facts[0]['marks'] = []
    result['flags'] = flags
    result['where'] = where
    # Replay of the w rule under the two readings, one frame at a time from the recorded previous w.
    fit = {'previous-x': {'step': [], 'other': []}, 'step-start': {'step': [], 'other': []}}
    for f in facts[1:]:
        r, p = f['row'], f['previous']
        if not inside(r['x']) or not f['moving']:
            continue
        dt = r['interpolateDelta'] if r['interpolateDelta'] == r['interpolateDelta'] else r['managerDelta']
        if not dt > 0 or r['w'] != r['w'] or p['w'] != p['w']:
            continue
        kind = 'step' if f['stepped'] else 'other'
        fit['previous-x'][kind].append(abs(next_w(p['w'], r['x'], p['x'], dt) - r['w']))
        old = p['x']
        if f['stepped']:
            if r['stepStartCalls'] > 0 and r['stepStartStored'] == r['stepStartStored']:
                old = r['stepStartStored']
            elif r['stepStartCalls'] < 0 and p['holderProgress'] == p['holderProgress']:
                old = p['holderProgress']
        fit['step-start'][kind].append(abs(next_w(p['w'], r['x'], old, dt) - r['w']))
        f['old-seen'] = r['interpolateOldX'] if r['interpolateOldX'] == r['interpolateOldX'] else None
    result['fit'] = fit
    # With `calls`: what the routine itself saw as the previous x.
    seen = {'step': [0, 0], 'other': [0, 0]}    # [equal to the previous frame's x, different]
    calls = {'stepStart': 0, 'interpolateMoreThanOnce': 0, 'interpolateNone': 0}
    for f in facts[1:]:
        r, p = f['row'], f['previous']
        if r['stepStartCalls'] < 0:
            continue
        calls['stepStart'] += int(r['stepStartCalls'])
        if r['interpolateCalls'] > 1:
            calls['interpolateMoreThanOnce'] += 1
        if r['interpolateCalls'] == 0:
            calls['interpolateNone'] += 1
        if r['interpolateOldX'] == r['interpolateOldX'] and f['moving']:
            kind = 'step' if f['stepped'] else 'other'
            seen[kind][0 if abs(r['interpolateOldX'] - p['x']) <= 1e-6 else 1] += 1
    result['seen'] = seen
    result['calls'] = calls
    # Steps for printing.
    steps = []
    for f in facts:
        frame = f['row']['simulationFrame']
        if not steps or steps[-1]['frame'] != frame:
            steps.append({'frame': frame, 'facts': []})
        steps[-1]['facts'].append(f)
    result['steps'] = steps
    return result


def summary(values):
    if not values:
        return 'n=0'
    return 'n=%d mean=%.5f max=%.5f' % (len(values), sum(values) / len(values), max(values))


def report(result, everything=False, limit=None, out=sys.stdout):
    w = out.write
    w('rows=%d  rows with a read fault=%d  call counting=%s\n' % (result['rows'], result['faults'], 'yes' if result['counted'] else 'no'))
    if result['rows'] < 2:
        w('not enough rows\n')
        return
    unit = result['unit']
    w('x movement over one simulation step inside a transition (median): %s\n' % ('%.6f' % unit if unit == unit else 'no transition in this trace'))
    w('\nper simulation step: frame number, then for each rendered frame the movement of x in steps [flags]\n')
    printed = 0
    for step in result['steps']:
        facts = step['facts']
        if not everything and not any(f['moving'] and f.get('direction') for f in facts):
            continue
        if limit is not None and printed >= limit:
            w('... (limit reached)\n')
            break
        parts = []
        for f in facts:
            if f['dx'] != f['dx']:
                parts.append('first-row')
                continue
            text = '%+.2f' % (f['dx'] / unit) if unit == unit and unit > 0 else '%+.5f' % f['dx']
            if f['marks']:
                text += '[' + ','.join(f['marks']) + ']'
            parts.append(text)
        last = facts[-1]['row']
        w('step %d: %s   | x=%.4f w=%.4f eased=%.4f holder=%.4f newest entry=%d\n' % (
            step['frame'], '  '.join(parts), last['x'], last['w'], eased(last['x'], last['w']), last['holderProgress'], int(last['historyNewest'])))
        printed += 1
    w('\nflags (count; of those, on the first rendered frame after a step / on other frames)\n')
    for name, count in result['flags'].items():
        split = result['where'].get(name)
        w('  %-10s %d%s\n' % (name, count, '   (%d / %d)' % (split[0], split[1]) if split else ''))
    fit = result['fit']
    w('\nw replayed one frame at a time, |replayed - recorded|\n')
    for reading in ('previous-x', 'step-start'):
        w('  %-11s step frames %s | other frames %s\n' % (reading, summary(fit[reading]['step']), summary(fit[reading]['other'])))
    if result['counted']:
        seen, calls = result['seen'], result['calls']
        w('\nwith call counting: the x the routine compared against, at its entry\n')
        w('  step frames: equal to the previous frame\'s x on %d, different on %d\n' % (seen['step'][0], seen['step'][1]))
        w('  other frames: equal on %d, different on %d\n' % (seen['other'][0], seen['other'][1]))
        w('  step-start routine entered %d times; frames with more than one Interpolate=%d, with none=%d\n' % (
            calls['stepStart'], calls['interpolateMoreThanOnce'], calls['interpolateNone']))
    w('\nreading\n')
    step_prev, step_start = fit['previous-x']['step'], fit['step-start']['step']
    if not step_prev:
        w('  no simulation step fell inside a transition; nothing to decide\n')
        return
    mean_prev = sum(step_prev) / len(step_prev)
    mean_start = sum(step_start) / len(step_start)
    tolerance = 5e-4
    if mean_prev <= tolerance:
        w('  on step frames w follows the previous-x rule: the comparison value is NOT being replaced (no knock from that cause)\n')
    elif mean_start <= tolerance:
        w('  on step frames w is reproduced only when the comparison value is the step-start value: the knock is the step-start write\n')
    else:
        w('  neither reading reproduces w on step frames (previous-x %.5f, step-start %.5f): the cause is something else\n' % (mean_prev, mean_start))
    if result['flags']['NO-ADVANCE'] or result['flags']['BACKWARD']:
        w('  x itself stalled or went back on %d frames: look at the history columns for those rows\n' % (result['flags']['NO-ADVANCE'] + result['flags']['BACKWARD']))
    else:
        w('  x advanced on every frame of every transition: the history lookup is not the fault\n')
    if result['flags']['NO-ENTRY']:
        w('  the newest history entry was older than the simulation frame on %d rows\n' % result['flags']['NO-ENTRY'])


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    everything = '--all' in argv
    limit = None
    if '--limit' in argv:
        limit = int(argv[argv.index('--limit') + 1])
    report(analyse(load(argv[1])), everything, limit)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
