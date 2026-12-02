"""Stretches of a bridge aim trace (logs/aim-trace-*.tsv, command 'aimtrace') in which the pawn's presentation
history is not applied: historyApplied stays more than one frame behind simulationFrame.

usage: python tools/pending/allnight/aim/trace-stalls.py <trace.tsv> [more traces]
       python tools/pending/allnight/aim/trace-stalls.py --test

For each stall: its rows, times and frames, how far the weapon's own progress (holderProgress) moved while the
presentation copy (copyProgress, what the sight is drawn from) stood still, and whether that makes it a
visible one ('SIGHT WRONG': the two differ by more than 0.15 on some row of the stall).
A stall while nothing moves is the game's own saving (image+0x22a7cf5: nothing changed since the frame last
applied); a stall while the weapon's progress moves is the fault the owner sees.
Known results (MEASURED, 2026-11-30): aim-trace-player-2.tsv 5 stalls, 2 of them SIGHT WRONG (rows 177-422 and
957-1121); aim-trace-player-3.tsv 3, player-4 2, player-1 none; aim-trace-ver60-1, -2 and aim-trace-aim1-1 to -3
(scripted) none at all.
"""
import csv
import sys


def stalls(rows):
    lag = lambda r: int(r['historyApplied']) - int(r['simulationFrame'])
    found, i = [], 0
    while i < len(rows):
        if lag(rows[i]) < -1:
            j = i
            while j < len(rows) and lag(rows[j]) < -1:
                j += 1
            part = rows[i:j]
            holder = [float(r['holderProgress']) for r in part]
            copy = [float(r['copyProgress']) for r in part]
            found.append({'first': i, 'last': j - 1, 'ms': (float(part[0]['ms']), float(part[-1]['ms'])),
                          'frames': (int(part[0]['simulationFrame']), int(part[-1]['simulationFrame'])),
                          'holder': (holder[0], holder[-1]), 'copy': (copy[0], copy[-1]),
                          'holder-moved': max(holder) - min(holder), 'wrong-rows': sum(1 for h, c in zip(holder, copy) if abs(h - c) > 0.15),
                          'open': j == len(rows)})
            i = j
        else:
            i += 1
    return found


def report(path, out=sys.stdout):
    with open(path, newline='') as handle:
        rows = list(csv.DictReader(handle, delimiter='\t'))
    if not rows or 'historyApplied' not in rows[0]:
        print('%s: no history columns' % path, file=out)
        return None
    found = stalls(rows)
    moving = sum(1 for a, b in zip(rows, rows[1:]) if a['holderProgress'] != b['holderProgress'])
    print('%s: %d rows, frames %s-%s, %d rows with the weapon\'s progress moving, %d stalls, %d of them with the sight wrong' % (
        path, len(rows), rows[0]['simulationFrame'], rows[-1]['simulationFrame'], moving, len(found), sum(1 for s in found if s['wrong-rows'])), file=out)
    for s in found:
        print('  rows %d-%d, %.0f-%.0f ms (%.0f ms), frames %d-%d%s: weapon %.3f -> %.3f, copy %.3f -> %.3f%s' % (
            s['first'], s['last'], s['ms'][0], s['ms'][1], s['ms'][1] - s['ms'][0], s['frames'][0], s['frames'][1], ' (still open at the end)' if s['open'] else '',
            s['holder'][0], s['holder'][1], s['copy'][0], s['copy'][1],
            '  SIGHT WRONG on %d rows' % s['wrong-rows'] if s['wrong-rows'] else ('  (weapon moved %.3f)' % s['holder-moved'] if s['holder-moved'] > 0.002 else '')), file=out)
    return found


def self_test():
    def row(i, frame, applied, holder, copy):
        return {'ms': str(i * 4.17), 'simulationFrame': str(frame), 'historyApplied': str(applied), 'holderProgress': str(holder), 'copyProgress': str(copy)}
    rows = [row(i, 100 + i // 4, 99 + i // 4, 1.0, 1.0) for i in range(40)]                       # applied one frame behind: no stall
    rows += [row(40 + i, 110 + i // 4, 109, max(0.0, 1.0 - i * 0.02), 1.0) for i in range(80)]       # applied stands; the weapon comes down, the copy does not
    rows += [row(120 + i, 130 + i // 4, 129 + i // 4, 0.0, 0.0) for i in range(20)]
    rows += [row(140 + i, 135 + i // 4, 134, 0.0, 0.0) for i in range(40)]                          # an idle stall, open at the end
    found = stalls(rows)
    assert len(found) == 2, found
    assert found[0]['first'] == 44 and found[0]['last'] == 119, found[0]     # the lag passes -1 one frame (4 rows) after the last applied frame
    assert found[0]['wrong-rows'] > 60 and abs(found[0]['holder-moved'] - 1.0) < 0.1
    assert found[1]['wrong-rows'] == 0 and found[1]['open'] and found[1]['holder-moved'] == 0
    assert stalls(rows[:40]) == []
    print('3 checks passed')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    if sys.argv[1] == '--test':
        self_test()
        sys.exit(0)
    for name in sys.argv[1:]:
        report(name)
