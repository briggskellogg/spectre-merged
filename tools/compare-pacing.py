"""Compare recordings of the same inputs made under two frame pacings. File-only.

usage: compare-pacing.py <tag> [first second]     (default: server client)

Reads logs/feel-<tag>-aim-toggle-<name>.json and feel-<tag>-move-forward-<name>.json
(with their continuation pages). For aiming it reports, over every stretch in
which the presented aim fraction is changing: samples per second, how often the
fraction moved backwards, the largest single step, and the largest share of one
transition's sight travel that happened in a single sample. For movement:
samples per second while moving, and how even the distance covered per unit
of time was from one sample to the next. It makes no judgement about feel.
"""
import json
import math
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
tag = sys.argv[1]
names = sys.argv[2:4] if len(sys.argv) >= 4 else ['server', 'client']


def load(name):
    path = ROOT / f'logs/feel-{tag}-{name}.json'
    if not path.exists():
        return None
    d = json.loads(path.read_text(encoding='utf-8-sig'))
    page = 1
    while (ROOT / f'logs/feel-{tag}-{name}.p{page}.json').exists():
        d['rows'].extend(json.loads((ROOT / f'logs/feel-{tag}-{name}.p{page}.json').read_text(encoding='utf-8-sig')).get('rows', []))
        page += 1
    cols = d['columns']
    d['table'] = [dict(zip(cols, r)) for r in d['rows']]
    return d


for name in names:
    print(f'=== {name}')
    d = load(f'aim-toggle-{name}')
    if d is None:
        print('  no aim recording')
    else:
        rows = [r for r in d['table'] if r['adsFrac'] is not None]
        print(f"  aim: {len(rows)} rows, stop {d.get('stopReason')}, dropped {d.get('dropped')}, collected {len(d['rows'])} of {d.get('total')}")
        # Transitions: maximal runs where the presented fraction is strictly between 0 and 1 or changing.
        runs, current = [], []
        for a, b in zip(rows, rows[1:]):
            if a['adsFrac'] != b['adsFrac'] or 0 < b['adsFrac'] < 1:
                if not current:
                    current = [a]
                current.append(b)
            elif current:
                runs.append(current)
                current = []
        if current:
            runs.append(current)
        runs = [r for r in runs if len(r) >= 4]
        for i, run in enumerate(runs):
            up = run[-1]['adsFrac'] >= run[0]['adsFrac']
            steps = [(b['adsFrac'] - a['adsFrac']) * (1 if up else -1) for a, b in zip(run, run[1:])]
            span = (run[-1]['at'] - run[0]['at']) or 1
            travel = math.hypot(run[-1]['opticX'] - run[0]['opticX'], run[-1]['opticY'] - run[0]['opticY']) or 1
            jumps = [math.hypot(b['opticX'] - a['opticX'], b['opticY'] - a['opticY']) for a, b in zip(run, run[1:])]
            frames = (run[-1]['eframe'] - run[0]['eframe']) if run[0].get('eframe') is not None and run[-1].get('eframe') is not None else None
            print(f"  aim {'in ' if up else 'out'} {i + 1}: {span} ms, {len(run) - 1} samples ({(len(run) - 1) * 1000 / span:.0f}/s)"
                  + (f", {frames} engine frames ({frames * 1000 / span:.0f}/s)" if frames is not None else '')
                  + f"; backward steps {sum(1 for s in steps if s < -0.0005)}; largest step {max(steps):.3f}; largest share of sight travel in one sample {max(jumps) * 100 / travel:.0f}%")
    m = load(f'move-forward-{name}')
    if m is None:
        print('  no movement recording')
        continue
    rows = [r for r in m['table'] if r['posX'] is not None]
    rates = []
    for a, b in zip(rows, rows[1:]):
        dt = b['at'] - a['at']
        step = math.hypot(b['posX'] - a['posX'], b['posY'] - a['posY'])
        if dt > 0 and step > 0.05 and a['speed'] and a['speed'] > 450:
            rates.append((step * 1000 / dt, dt, step))
    if rates:
        speeds = [r[0] for r in rates]
        gaps = [r[1] for r in rates]
        frames = None
        if rows[0].get('eframe') is not None and rows[-1].get('eframe') is not None:
            frames = (rows[-1]['eframe'] - rows[0]['eframe']) * 1000 / max(rows[-1]['at'] - rows[0]['at'], 1)
        print(f"  movement at full speed: {len(rates)} samples, median gap {statistics.median(gaps)} ms; distance per unit time: median {statistics.median(speeds):.0f} cm/s, "
              f"spread (standard deviation) {statistics.pstdev(speeds):.0f} cm/s, min {min(speeds):.0f}, max {max(speeds):.0f}"
              + (f"; engine frames {frames:.0f}/s over the recording" if frames else ''))
    else:
        print(f"  movement: {len(rows)} rows, none at full speed (stop {m.get('stopReason')})")
