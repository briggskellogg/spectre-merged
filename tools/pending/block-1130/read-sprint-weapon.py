"""Read a sprint-with-a-weapon run (sprintrifle1, tools/pending/block-1130/extra-runs.md). File-only.

usage: read-sprint-weapon.py <Tag> [logs folder]      (default folder: logs next to tools)

Reads logs/feel-<Tag>-script-<n>-sprint-facts-<word>.json in the order of <n>; a 'start'
opens a pass, the collect pages after it are its rows. For each pass and each of the four
sprint windows (k = 1 to 4, in the order of the runner's sprint stage: out, back, key,
key-back) it prints:
  Fk        ms of the k-th row with fwd >= 0.707 after a row with fwd 0
  run       median speed, rows Fk+700..Fk+999 (before the press at Fk+1000)
  factor    median max-speed of those rows / 600
  usable    rows Fk+1050..Fk+2150 with fwd >= 0.707, up to the first row whose speed is
            below half the run speed or more than 5 % below the row before it (the wall)
  above     longest run of consecutive usable rows with speed > run x 1.02
  verdict   'gain' (above >= 5), 'no gain' (5 or more usable rows, none above run x 1.02),
            'not read' (fewer than 5 usable rows), else 'undecided'
  also      max-speed over the usable rows, rows with sprinting 1 and machine-state
            'sprinting' in Fk+1100..Fk+2200
A pass is 'gain' when window 1 or 2 is, 'no gain' when windows 1 and 2 both are.
Windows 3 and 4 (the second action pressed too) are printed, not judged.
Then the runner's recordings sprint-out/-back (pass 1) and sprint-out-2/-back-2 (pass 2):
the weapon named, the median speed 1400-1699 ms, and over the usable frames from 1750 ms
(same wall rule, to 2850 ms) the median speed. Written down only.
"""
import glob
import json
import os
import re
import statistics
import sys


def load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None


def windows(rows, col):
    fwd, ms = col('fwd'), col('ms')
    starts = []
    for i in range(1, len(rows)):
        a, b = rows[i - 1][fwd], rows[i][fwd]
        if isinstance(a, (int, float)) and isinstance(b, (int, float)) and a == 0 and b >= 0.707:
            starts.append(rows[i][ms])
    return starts


def usable_after(seq, start, end, run, at, speed, ok=lambda r: True):
    out, prev = [], None
    for r in seq:
        t = at(r)
        if t < start or t > end or not ok(r):
            continue
        v = speed(r)
        if not isinstance(v, (int, float)):
            break
        if v < 0.5 * run or (prev is not None and v < 0.95 * prev):
            break
        out.append(r)
        prev = v
    return out


def longest(values, limit):
    best = cur = 0
    for v in values:
        cur = cur + 1 if v > limit else 0
        best = max(best, cur)
    return best


def judge_pass(n, rows, columns):
    col = columns.index
    ms, fwd, sp, mx = col('ms'), col('fwd'), col('speed'), col('max-speed')
    tag, state = col('sprinting'), col('machine-state')
    verdicts = {}
    starts = windows(rows, col)
    print('pass %d: %d rows (%s to %s ms), %d windows found at %s' % (n, len(rows), rows[0][ms] if rows else '-', rows[-1][ms] if rows else '-', len(starts), starts))
    for k, f in enumerate(starts[:4], 1):
        pre = [r for r in rows if f + 700 <= r[ms] < f + 1000 and isinstance(r[fwd], (int, float)) and r[fwd] >= 0.707 and isinstance(r[sp], (int, float))]
        if not pre:
            print('  k%d F=%d: no rows before the press: not read' % (k, f))
            verdicts[k] = 'not read'
            continue
        run = statistics.median(r[sp] for r in pre)
        factor = statistics.median(r[mx] for r in pre if isinstance(r[mx], (int, float))) / 600 if any(isinstance(r[mx], (int, float)) for r in pre) else None
        last = rows[-1][ms]
        use = usable_after(rows, f + 1050, f + 2150, run, lambda r: r[ms], lambda r: r[sp],
                           lambda r: isinstance(r[fwd], (int, float)) and r[fwd] >= 0.707)
        above = longest([r[sp] for r in use], run * 1.02)
        if len(use) < 5:
            verdict = 'not read'
        elif above >= 5:
            verdict = 'gain'
        elif all(r[sp] <= run * 1.02 for r in use):
            verdict = 'no gain'
        else:
            verdict = 'undecided'
        if last < f + 1050 + 5 * 50:
            verdict = 'not read (sample cap)'
        verdicts[k] = verdict
        tagged = [r for r in rows if f + 1100 <= r[ms] <= f + 2200]
        print('  k%d F=%d run %.1f factor %s usable %d (%s..%s ms after F) speeds %s above %d -> %s' % (
            k, f, run, '%.4f' % factor if factor else '-', len(use),
            use[0][ms] - f if use else '-', use[-1][ms] - f if use else '-',
            [r[sp] for r in use], above, verdict))
        print('     max-speed over usable %s; sprinting-1 rows %d, machine sprinting rows %d of %d in F+1100..F+2200' % (
            sorted(set(r[mx] for r in use)), sum(1 for r in tagged if r[tag] == 1), sum(1 for r in tagged if r[state] == 'sprinting'), len(tagged)))
    pair = [verdicts.get(1), verdicts.get(2)]
    whole = 'gain' if 'gain' in pair else ('no gain' if pair == ['no gain', 'no gain'] else 'undecided')
    print('  pass %d: windows 1 and 2 %s -> %s' % (n, pair, whole))
    return whole


def recording(folder, tag, name):
    data = load(os.path.join(folder, 'feel-%s-%s.json' % (tag, name)))
    if not data:
        print('  %s: not found' % name)
        return
    rows, c = data.get('rows') or [], data.get('columns') or []
    at, sp = c.index('at'), c.index('speed')
    pre = [r[sp] for r in rows if 1400 <= r[at] < 1700]
    if not pre:
        print('  %s: weapon %s, no rows 1400-1699 ms' % (name, data.get('weapon')))
        return
    run = statistics.median(pre)
    use = usable_after(rows, 1750, 2850, run, lambda r: r[at], lambda r: r[sp])
    print('  %s: weapon %s, ended by %s; run %.1f; usable frames %d (%s..%s ms), median %.1f, max %.1f' % (
        name, data.get('weapon'), data.get('stopReason'), run, len(use), use[0][at] if use else '-', use[-1][at] if use else '-',
        statistics.median(r[sp] for r in use) if use else float('nan'), max((r[sp] for r in use), default=float('nan'))))


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    tag = argv[1]
    folder = argv[2] if len(argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'logs')
    files = []
    for path in glob.glob(os.path.join(folder, 'feel-%s-script-*-sprint-facts-*.json' % tag)):
        m = re.search(r'-script-(\d+)-sprint-facts-(.*)\.json$', path)
        if m:
            files.append((int(m.group(1)), m.group(2), path))
    files.sort()
    passes, current = [], None
    for n, word, path in files:
        data = load(path)
        if word == 'start':
            current = {'rows': [], 'columns': None}
            passes.append(current)
        elif word.startswith('collect') and current is not None and data:
            if data.get('columns'):
                current['columns'] = data['columns']
            current['rows'] += data.get('rows') or []
    if not passes:
        print('no sprint-facts replies for tag %s in %s' % (tag, folder))
        return 1
    for i, p in enumerate(passes, 1):
        if not p['columns']:
            print('pass %d: no rows' % i)
            continue
        judge_pass(i, p['rows'], p['columns'])
        suffix = '' if i == 1 else '-%d' % i
        for name in ('sprint-out', 'sprint-back', 'sprint-key', 'sprint-key-back'):
            recording(folder, tag, name + suffix)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
