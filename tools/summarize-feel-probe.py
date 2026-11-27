"""Summarize a feel-probe recording (logs/feel-<name>.json). File-only.

For an aim recording it reports, per shot, how far the camera and each of the
three weapon-aim offsets moved from their value just before the shot, and it
lists each aim-in/aim-out transition: how the field of view, the two aim
fractions, the weapon's aim progress and the sight's screen offset moved, and
the largest single-frame jump in the sight offset. For a movement recording it
reports speed, the largest per-frame steps and how far the simulated body, the
drawn body and the camera were apart. It makes no judgement about feel.
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
d = json.loads((ROOT / f'logs/feel-{sys.argv[1]}.json').read_text(encoding='utf-8-sig'))
# Long recordings are collected in pages: feel-<name>.p1.json, .p2.json, ...
page = 1
while 'rows' in d and (ROOT / f'logs/feel-{sys.argv[1]}.p{page}.json').exists():
    more = json.loads((ROOT / f'logs/feel-{sys.argv[1]}.p{page}.json').read_text(encoding='utf-8-sig'))
    d['rows'].extend(more.get('rows', []))
    page += 1
if 'rows' in d and d.get('total') is not None and d['total'] != len(d['rows']):
    print(f"NOTE: {len(d['rows'])} of {d['total']} recorded rows were collected.")
if d.get('dropped'):
    print(f"NOTE: {d['dropped']} rows were dropped in the game (row limit reached).")
if 'rows' not in d:
    print(json.dumps(d, indent=1)[:4000])
    sys.exit(0)
cols = d['columns']
rows = [dict(zip(cols, r)) for r in d['rows']]
print('cfg', json.dumps(d['cfg']), '| stop', d.get('stopReason'), d.get('ended'), '| rows', len(rows), '| weapon', d.get('weapon', '')[:40])
print('inputs', [tuple(i.values()) for i in d['inputs']])
print('errors', d['errors'])
if d.get('stopReason', '').startswith('player'):
    print('NOTE: a player was at the controls; this recording is not a clean measurement.')
if len(rows) > 1 and rows[-1]['at'] > rows[0]['at']:
    rate = (rows[-1]['frame'] - rows[0]['frame']) * 1000 / (rows[-1]['at'] - rows[0]['at'])
    gaps = [b['at'] - a['at'] for a, b in zip(rows, rows[1:])]
    print(f'simulation rate {rate:.1f} fixed frames/s (62.5 expected); sample gaps median {sorted(gaps)[len(gaps) // 2]} ms, max {max(gaps)} ms')
kinds = {}
for e in d['events']:
    kinds.setdefault(e['type'] + ':' + e.get('tag', ''), []).append(e['at'])
for key, times in kinds.items():
    print('event', key, len(times), times[:10])
for e in d['events']:
    # A damage notification: labelled 'hit-told' since November 27; earlier recordings carry
    # the delegate's own name, which the game's script engine had rewritten to its "^A..." form.
    if 'victim' in e and 'info' in e:
        print('  told of a hit', e['at'], e['victim'], e['info'][:300])


def changes(key, limit=70):
    seq = []
    for r in rows:
        if r.get(key) is not None and (not seq or seq[-1][1] != r[key]):
            seq.append((r['at'], r[key]))
    return seq


if 'posX' in cols:
    steps, speeds, sim_gap, cam_gap, cam_height = [], [], [], [], []
    for a, b in zip(rows, rows[1:]):
        if None in (a['posX'], b['posX']):
            continue
        dt = max(b['at'] - a['at'], 1)
        step = math.hypot(b['posX'] - a['posX'], b['posY'] - a['posY'])
        steps.append((step, step * 1000 / dt, b['at']))
    for r in rows:
        if None not in (r['posX'], r['simX'], r['camX']):
            sim_gap.append(math.dist((r['posX'], r['posY'], r['posZ']), (r['simX'], r['simY'], r['simZ'])))
            cam_gap.append(math.hypot(r['camX'] - r['posX'], r['camY'] - r['posY']))
            cam_height.append(r['camZ'] - r['posZ'])
        if r['speed'] is not None:
            speeds.append(r['speed'])
    travelled = sum(s for s, _, _ in steps)
    print(f'travelled {travelled / 100:.2f} m; reported speed max {max(speeds, default=0):.0f} cm/s')
    if steps:
        worst = sorted(steps, reverse=True)[:5]
        print('  largest per-sample steps (cm, implied cm/s, at ms):', [(round(s, 1), round(v), t) for s, v, t in worst])
        implied = sorted(v for _, v, _ in steps if v > 1)
        if implied:
            print(f'  implied speed while moving: median {implied[len(implied) // 2]:.0f}, 95th pct {implied[int(len(implied) * 0.95)]:.0f}, max {implied[-1]:.0f} cm/s')
    if sim_gap:
        print(f'  drawn body vs simulated body: max {max(sim_gap):.2f} cm; camera vs body horizontal: max {max(cam_gap):.2f} cm; eye height {min(cam_height):.1f}..{max(cam_height):.1f} cm')
    print('  height (posZ) changes:', changes('posZ')[:25])
    sys.exit(0)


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

# Aim transitions: every stretch in which the field of view is changing.
fov = [(r['at'], r['fov'], i) for i, r in enumerate(rows) if r['fov'] is not None]
transitions, current = [], None
for (t0, f0, i0), (t1, f1, i1) in zip(fov, fov[1:]):
    if abs(f1 - f0) > 0.02:
        if current is None:
            current = [i0, i1]
        current[1] = i1
    elif current is not None and t1 - rows[current[1]]['at'] > 150:
        transitions.append(tuple(current))
        current = None
if current is not None:
    transitions.append(tuple(current))
for n, (a, b) in enumerate(transitions):
    lo, hi = max(a - 2, 0), min(b + 12, len(rows) - 1)
    window = rows[lo:hi + 1]
    jumps = []
    for p, q in zip(window, window[1:]):
        if None not in (p['opticX'], q['opticX']):
            jumps.append((math.hypot(q['opticX'] - p['opticX'], q['opticY'] - p['opticY']), q['at']))
    biggest = max(jumps, default=(0, 0))
    total = math.hypot(window[-1]['opticX'] - window[0]['opticX'], window[-1]['opticY'] - window[0]['opticY']) if None not in (window[0]['opticX'], window[-1]['opticX']) else 0
    print(f"aim transition {n + 1}: fov {rows[a]['fov']} -> {rows[b]['fov']} over {rows[b]['at'] - rows[a]['at']} ms (from {rows[a]['at']} ms)")
    print(f"   sight offset moved {total:.4f} in total; largest single-frame jump {biggest[0]:.4f} at {biggest[1]} ms ({biggest[0] * 100 / total if total else 0:.0f}% of the move)")
    for key in ('adsFrac', 'viewAdsFrac', 'weaponAdsProgress'):
        if key in cols:
            series = [(r['at'] - rows[a]['at'], r[key]) for r in window if r[key] is not None]
            print(f'   {key}:', series[::2][:14])
for key in ('state', 'hp', 'armor'):
    seq = changes(key)
    if len(seq) > 1:
        print(key, 'changes', len(seq), seq[:40])
