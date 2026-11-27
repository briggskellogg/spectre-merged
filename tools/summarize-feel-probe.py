"""Summarize a feel-probe recording (logs/feel-<name>.json). File-only.

Per shot it reports how far each rotation moved from its value just before the
shot: the camera, and the three weapon-aim offsets the game exposes. It makes no
judgement about whether the result is the original feel.
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
d = json.loads((ROOT / f'logs/feel-{sys.argv[1]}.json').read_text(encoding='utf-8-sig'))
if 'rows' not in d:
    print(json.dumps(d, indent=1)[:4000])
    sys.exit(0)
cols = d['columns']
rows = [dict(zip(cols, r)) for r in d['rows']]
print('cfg', json.dumps(d['cfg']), '| stop', d.get('stopReason'), d.get('ended'), '| rows', len(rows), '| weapon', d.get('weapon', '')[:40])
print('inputs', [tuple(i.values()) for i in d['inputs']])
print('errors', d['errors'])
if len(rows) > 1 and rows[-1]['at'] > rows[0]['at']:
    rate = (rows[-1]['frame'] - rows[0]['frame']) * 1000 / (rows[-1]['at'] - rows[0]['at'])
    print(f'simulation rate over the probe: {rate:.1f} fixed frames/s (62.5 expected)')
kinds = {}
for e in d['events']:
    kinds.setdefault(e['type'] + ':' + e.get('tag', ''), []).append(e['at'])
for key, times in kinds.items():
    print('event', key, len(times), times[:10])
for e in d['events']:
    if e['type'] == 'DidDamage':
        print('  DidDamage', e['at'], e['victim'], e['info'][:300])


def moved(row, base, a, b):
    if row[a] is None or base[a] is None:
        return None
    dp, dy = row[a] - base[a], (row[b] - base[b] + 180) % 360 - 180
    return math.hypot(dp, dy), dp, dy


shots = [i for i in range(1, len(rows)) if rows[i]['clip'] is not None and rows[i - 1]['clip'] is not None and rows[i]['clip'] < rows[i - 1]['clip']]
print('shots', len(shots), 'clip', rows[0]['clip'], '->', rows[-1]['clip'])
for n, i in enumerate(shots):
    end = shots[n + 1] if n + 1 < len(shots) else len(rows)
    base = rows[i - 1]
    line = f"  shot {n + 1:2d} at {rows[i]['at']:5d}ms:"
    for label, a, b in (('cam', 'camP', 'camY'), ('view0', 'view0P', 'view0Y'), ('aim1', 'aim1P', 'aim1Y'), ('aim2', 'aim2P', 'aim2Y'), ('ctrl', 'ctrlP', 'ctrlY')):
        best = None
        for r in rows[i:end]:
            m = moved(r, base, a, b)
            if m and (best is None or m[0] > best[0][0]):
                best = (m, r['at'] - rows[i]['at'])
        if best is None:
            line += f' {label} n/a;'
        else:
            (mag, dp, dy), when = best
            direction = math.degrees(math.atan2(dy, dp)) if mag > 1e-6 else 0
            line += f' {label} {mag:.3f} (p{dp:+.3f} y{dy:+.3f} dir {direction:+.0f}, +{when}ms);'
    print(line)
if len(shots) > 1:
    print('  ms between shots:', [rows[shots[n + 1]]['at'] - rows[shots[n]]['at'] for n in range(len(shots) - 1)])
for key in ('fov', 'state', 'hp', 'armor', 'opticX', 'opticY'):
    seq = []
    for r in rows:
        if r[key] is not None and (not seq or seq[-1][1] != r[key]):
            seq.append((r['at'], r[key]))
    if len(seq) > 1:
        print(key, 'changes', len(seq), seq[:70])
