"""Read a recording of mod/probe/aim-watch.js (logs/aim-watch-<n>.json). File-only.

usage: read-aim-watch.py <recording.json> [--edges]

The recording keeps a row only when something changed, so each row holds until
the next. For every press and release of the right mouse button it reports how
the weapon's own aim progress answered, and it lists the two faults the player
described:
  STUCK    the button is up and the aim progress stays above one half without
           coming down for more than 120 ms (or goes up while the button is up)
  IGNORED  the button is down for more than 120 ms and the aim progress does not
           go up
Then, per weapon: how long after a press the aim starts, how long aiming in and
out take, and how the sight fraction lags. It makes no judgement about feel.
"""
import json
import statistics
import sys

WAIT = 120          # ms without the expected answer before it is called a fault
EPS = 0.0015


def load(path):
    with open(path, encoding='utf-8-sig') as handle:
        data = json.load(handle)
    names = data['columns']
    at = {name: names.index(name) for name in names}
    return data, at


def med(values):
    return '%.0f (%.0f to %.0f, n=%d)' % (statistics.median(values), min(values), max(values), len(values)) if values else 'none'


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    data, at = load(argv[1])
    rows = data['rows']
    if not rows:
        print('no rows')
        return 1
    weapons = data.get('weapons') or []
    T, R, A, S, W = at['ms'], at['right'], at['aim'], at['sight'], at['weapon']
    end = rows[-1][T]
    print('recording: %d rows over %.1f s; %d samples taken; ended by: %s; weapons: %s' % (
        len(rows), end / 1000.0, data.get('samples') or 0, data.get('why'), ', '.join(w.split(' ')[0] for w in weapons) or 'none'))
    if data.get('errors'):
        print('errors in the game:', data['errors'][:4])

    def name(index):
        return weapons[index].split(' ')[0] if isinstance(index, int) and 0 <= index < len(weapons) else 'no weapon'

    # Button edges.
    edges = []
    for i in range(1, len(rows)):
        if rows[i][R] != rows[i - 1][R] and rows[i][R] is not None and rows[i - 1][R] is not None:
            edges.append((i, 'down' if rows[i][R] else 'up'))
    presses = [e for e in edges if e[1] == 'down']
    print('right mouse: %d presses, %d releases' % (len(presses), len(edges) - len(presses)))

    per = {}
    faults = []
    detail = []
    for n, (i, kind) in enumerate(edges):
        t0 = rows[i][T]
        j_end = edges[n + 1][0] if n + 1 < len(edges) else len(rows)   # until the next edge
        t_end = rows[j_end][T] if j_end < len(rows) else end
        a0 = rows[i][A]
        want = 1 if kind == 'down' else -1
        first = None      # first row on which the aim progress moves the wanted way
        done = None       # row on which it arrives
        wrong = None      # first row on which it moves the other way
        for j in range(i, j_end):
            if j == 0 or rows[j][A] is None or rows[j - 1][A] is None:
                continue
            step = (rows[j][A] - rows[j - 1][A]) * want
            if step > EPS and first is None:
                first = rows[j][T]
            if step < -EPS and wrong is None and j > i:
                wrong = rows[j][T]
            if first is not None and done is None and ((want > 0 and rows[j][A] >= 0.99) or (want < 0 and rows[j][A] <= 0.01)):
                done = rows[j][T]
        held = t_end - t0
        w = name(rows[i][W])
        slot = per.setdefault(w, {'in-delay': [], 'in-time': [], 'out-delay': [], 'out-time': [], 'sight90': []})
        already = (want > 0 and a0 is not None and a0 >= 0.99) or (want < 0 and a0 is not None and a0 <= 0.01)
        line = '%7.0f ms  %-4s %-28s aim %.2f' % (t0, kind, w[:28], a0 if a0 is not None else -1)
        if already:
            line += '  (already there)'
        elif first is None:
            line += '  NO ANSWER in the %.0f ms until the next button change' % held
            if held > WAIT:
                faults.append(('IGNORED' if want > 0 else 'STUCK', t0, held, w, a0))
        else:
            line += '  answers after %.0f ms' % (first - t0)
            slot['in-delay' if want > 0 else 'out-delay'].append(first - t0)
            if first - t0 > WAIT:
                faults.append(('IGNORED' if want > 0 else 'STUCK', t0, first - t0, w, a0))
            if done is not None and (a0 <= 0.01 if want > 0 else a0 >= 0.99):
                line += ', arrives %.0f ms after it started' % (done - first)
                slot['in-time' if want > 0 else 'out-time'].append(done - first)
            if wrong is not None and (first is None or wrong > first):
                line += ', then goes the OTHER way at +%.0f ms with the button unchanged' % (wrong - t0)
                faults.append(('STUCK' if want < 0 else 'DROPPED', wrong, 0, w, a0))
        detail.append(line)
        # Sight fraction: how long after the weapon's own progress starts does the sight cover 90% of its way.
        if first is not None and want > 0 and (a0 is not None and a0 <= 0.01):
            for j in range(i, j_end):
                if rows[j][S] is not None and rows[j][S] >= 0.9:
                    slot['sight90'].append(rows[j][T] - first)
                    break

    print()
    if faults:
        print('FAULTS (%d):' % len(faults))
        for kind, when, how_long, w, a0 in faults[:40]:
            if kind == 'STUCK' and how_long:
                print('  STUCK   at %7.0f ms: button released, aim progress %.2f did not come down for %.0f ms (%s)' % (when, a0, how_long, w))
            elif kind == 'STUCK':
                print('  STUCK   at %7.0f ms: button up, and the aim went back IN by itself (%s)' % (when, w))
            elif kind == 'DROPPED':
                print('  DROPPED at %7.0f ms: button held, and the aim came OUT by itself (%s)' % (when, w))
            else:
                print('  IGNORED at %7.0f ms: button pressed, aim progress did not go up for %.0f ms (%s)' % (when, how_long, w))
    else:
        print('no fault: every press was answered within %d ms and every release too' % WAIT)
    print()
    for w, slot in per.items():
        print('%s:' % w)
        print('  press to first movement, ms:   %s' % med(slot['in-delay']))
        print('  release to first movement, ms: %s' % med(slot['out-delay']))
        print('  aim-in from rest, ms:          %s' % med(slot['in-time']))
        print('  aim-out from fully in, ms:     %s' % med(slot['out-time']))
        print('  sight 90%% there after start, ms: %s' % med(slot['sight90']))
    if '--edges' in argv:
        print()
        for line in detail:
            print(line)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
