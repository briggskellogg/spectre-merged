"""Does the frame rate change what a shot, an aim transition or a run does? File-only.

usage: summarize-fps-check.py <tag>

Reads the recordings of the runner's 'fps' stage (the same inputs with the
engine capped at 144, 240 and with no cap). Per cap: the engine and simulation
frame rates measured, the peak and direction of the slow part of each shot's
camera kick (a 50 ms average removes the fast shake), the largest share of an
aim transition's sight travel that happened in one sample, and the running
speed fitted to position against time with how far the samples strayed from it.
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
tag = sys.argv[1]


def load(name):
    path = ROOT / f'logs/feel-{tag}-{name}.json'
    if not path.exists():
        return None, []
    d = json.loads(path.read_text(encoding='utf-8-sig'))
    page = 1
    while (ROOT / f'logs/feel-{tag}-{name}.p{page}.json').exists():
        d['rows'].extend(json.loads((ROOT / f'logs/feel-{tag}-{name}.p{page}.json').read_text(encoding='utf-8-sig')).get('rows', []))
        page += 1
    cols = d.get('columns', [])
    return d, [dict(zip(cols, r)) for r in d.get('rows', [])]


for limit in (144, 240, 0):
    print(f'=== cap {limit if limit else "none"}')
    f, _ = load(f'frames-limit{limit}')
    if f:
        print(f"  engine frames/s {f.get('engineFramesPerSecond')}, simulation frames/s {f.get('fixedFramesPerSecond')}, t.MaxFPS {f.get('maxFps')}")
    d, rows = load(f'taps-fps{limit}')
    rows = [r for r in rows if r.get('camP') is not None]
    shots = [i for i in range(1, len(rows)) if rows[i]['clip'] is not None and rows[i - 1]['clip'] is not None and rows[i]['clip'] < rows[i - 1]['clip']]
    for n, i in enumerate(shots):
        t0, base = rows[i]['at'], rows[i - 1]
        seg = [r for r in rows[i:] if r['at'] - t0 <= 700]
        best = None
        for r in seg:
            near = [q for q in seg if abs(q['at'] - r['at']) <= 25]
            mp = sum(q['camP'] - base['camP'] for q in near) / len(near)
            my = sum(((q['camY'] - base['camY'] + 180) % 360 - 180) for q in near) / len(near)
            if best is None or math.hypot(mp, my) > best[0]:
                best = (math.hypot(mp, my), mp, my, r['at'] - t0)
        if best:
            print(f"  shot {n + 1}: kick {best[0]:.3f} deg (pitch {best[1]:+.3f}, yaw {best[2]:+.3f}), direction {math.degrees(math.atan2(best[2], best[1])):+.0f} deg, peak at +{best[3]} ms ({len(seg)} samples)")
    if d and not shots:
        print(f"  no shots recorded (stop {d.get('stopReason')}, errors {d.get('errors')})")
    d, rows = load(f'aim-fps{limit}')
    rows = [r for r in rows if r.get('adsFrac') is not None]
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
    shares = []
    for run in [r for r in runs if len(r) >= 4]:
        travel = math.hypot(run[-1]['opticX'] - run[0]['opticX'], run[-1]['opticY'] - run[0]['opticY']) or 1
        shares.append((max(math.hypot(b['opticX'] - a['opticX'], b['opticY'] - a['opticY']) for a, b in zip(run, run[1:])) * 100 / travel, run[-1]['at'] - run[0]['at'], len(run) - 1))
    if shares:
        print('  aim transitions: ' + '; '.join(f'{ms} ms in {n} samples, largest single share of sight travel {s:.0f}%' for s, ms, n in shares))
    d, rows = load(f'move-fps{limit}')
    rows = [r for r in rows if r.get('posX') is not None and r.get('speed') and r['speed'] > 495]
    if len(rows) > 8:
        t = [r['at'] for r in rows]
        x = [math.hypot(r['posX'] - rows[0]['posX'], r['posY'] - rows[0]['posY']) for r in rows]
        n = len(rows); mt = sum(t) / n; mx = sum(x) / n
        v = sum((a - mt) * (b - mx) for a, b in zip(t, x)) / sum((a - mt) ** 2 for a in t)
        res = [b - (mx + v * (a - mt)) for a, b in zip(t, x)]
        print(f'  running: fitted speed {v * 1000:.0f} cm/s over {n} samples; departure from an even line rms {math.sqrt(sum(e * e for e in res) / n):.2f} cm, largest {max(abs(e) for e in res):.2f} cm')
d, rows = load('reload-fps')
if rows:
    states = []
    for r in rows:
        if r.get('state') is not None and (not states or states[-1][1] != r['state']):
            states.append((r['at'], r['state']))
    print('reload (no cap restored? see frames above): weapon state changes', states, 'clip', rows[0].get('clip'), '->', rows[-1].get('clip'))
