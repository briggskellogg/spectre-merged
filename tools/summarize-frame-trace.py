"""Summarize per-frame traces of the simulation tick. File-only.

usage: summarize-frame-trace.py <tag> [seconds]

Each logs/frame-trace-<tag>-<name>.tsv holds the last 8,192 calls of the tick:
milliseconds since the previous call, the frame delta the engine passed, and
the tick type. Only the final stretch of each file (default 5 seconds) belongs
to the condition it is named after, so only that stretch is summarized: calls
per second, how the intervals are distributed, how often a very short interval
follows a slightly short one (an extra frame squeezed in before a regular one),
and whether the delta the engine passed matches the real interval before it.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
tag = sys.argv[1]
window = float(sys.argv[2]) if len(sys.argv) > 2 else 5.0
LIMITS = [3, 6, 9, 13, 15, 17.5, 25, 50]
NAMES = ['<3', '<6', '<9', '<13', '<15', '<17.5', '<25', '<50', '>=50']
files = sorted((ROOT / 'logs').glob(f'frame-trace-{tag}-*.tsv'), key=lambda p: p.stat().st_mtime)
if not files:
    sys.exit(f'no frame traces for {tag}')
for path in files:
    rows = []
    for line in path.read_text().splitlines()[1:]:
        ms, delta, kind, tick = line.split('\t')
        rows.append((float(ms), float(delta), int(kind), int(tick)))
    if not rows:
        continue
    end = rows[-1][3]
    part = [r for r in rows if (end - r[3]) % (1 << 32) <= window * 1000]
    total = sum(r[0] for r in part)
    counts = [0] * len(NAMES)
    for ms, _d, _k, _t in part:
        index = next((i for i, limit in enumerate(LIMITS) if ms < limit), len(LIMITS))
        counts[index] += 1
    pairs = sum(1 for a, b in zip(part, part[1:]) if b[0] < 6 and 9 <= a[0] < 15.5)
    lonely = sum(1 for a, b in zip(part, part[1:]) if b[0] < 6 and not 9 <= a[0] < 15.5)
    lag = [abs(b[1] - a[0]) for a, b in zip(part, part[1:])]
    same = [abs(r[1] - r[0]) for r in part]
    kinds = {}
    for r in part:
        kinds[r[2]] = kinds.get(r[2], 0) + 1
    name = path.stem.split('-', 3)[3]
    print(f'{name}: {len(part)} calls in the last {total / 1000:.1f} s = {len(part) * 1000 / total:.1f} per second; mean {total / len(part):.2f} ms; tick types {kinds}')
    print('   intervals (ms): ' + '  '.join(f'{n}: {c}' for n, c in zip(NAMES, counts) if c))
    print(f'   very short interval right after a slightly short one: {pairs} ({pairs * 1000 / total:.1f} per second); other very short intervals: {lonely}')
    if lag:
        lag.sort(); same.sort()
        print(f'   delta passed vs the interval BEFORE it: median difference {lag[len(lag) // 2]:.2f} ms; vs its own interval: {same[len(same) // 2]:.2f} ms')
    sample = ' '.join(f'{r[0]:.1f}' for r in part[-48:])
    print('   last intervals: ' + sample)
