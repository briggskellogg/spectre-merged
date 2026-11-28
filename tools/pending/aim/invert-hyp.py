"""File-only check of the saved recording against the 'previous value overwritten on step frames' reading.

usage: invert-hyp.py <recording name> <fps> <max rows> <mode>
mode  prev  : every frame compares the new x with the previous frame's x (the model in inv-aim/invert.py)
      live  : on the first rendered frame after a simulation step the comparison value is the holder's
              own progress as it stood at the end of the previous rendered frame (what image+0x3454df0
              stores into component+0x1b4 during the step when holder+0x31 is set)
Prints the solved x per frame, the residual, and summary statistics for step frames and other frames.
"""
import json, sys, math
from pathlib import Path
L = Path(r'C:\Users\FLP02\Documents\MineScape\SpectreMerge\logs')
name = sys.argv[1]; fps = float(sys.argv[2]); maxrows = int(sys.argv[3]); mode = sys.argv[4]
rows = []; cols = None
for suf in ('.json', '.p1.json', '.p2.json'):
    p = L / (name + suf)
    if not p.exists(): continue
    d = json.loads(p.read_text(encoding='utf-8'))
    if cols is None and 'columns' in d: cols = d['columns']
    if 'rows' in d: rows += d['rows']
ix = {c: i for i, c in enumerate(cols)}
LN10 = 2.3025851
def S(x, w): return x**3 + w * (1 - (1 - x)**3 - x**3)
def stepw(w, x, xo, dt):
    if x == 1.0: w = w + (1 - w) * (1 - math.exp(-LN10 * dt / 0.0333333))
    elif x == 0.0: w = w + (0 - w) * (1 - math.exp(-LN10 * dt / 0.0333333))
    if x > xo:
        par = (1 - x) * 0.15
        w = 1.0 if par <= 0 else w + (1 - w) * (1 - math.exp(-LN10 * dt / par))
    elif x < xo:
        par = x * 0.15
        w = 0.0 if par <= 0 else w + (0 - w) * (1 - math.exp(-LN10 * dt / par))
    return w
w = 0.0; xo = 0.0; n = 0; started = False; prev_p = None; prev_frame = None
stats = {'step': [], 'other': []}; dxs = {'step': [], 'other': []}
quiet = len(sys.argv) > 5
for r in rows:
    p = r[ix['viewAdsFrac']]; a = r[ix['adsFrac']]; at = r[ix['at']]; frame = r[ix['frame']]
    if p is None or a is None: continue
    dt = 1.0 / fps
    stepped = prev_frame is not None and frame != prev_frame
    if not started:
        if 0 < p < 1: started = True
        else:
            xo = 1.0 if a >= 1 else 0.0; w = stepw(w, xo, xo, dt); prev_p = p; prev_frame = frame; continue
    old = xo
    if mode == 'live' and stepped and prev_p is not None: old = prev_p
    best = None
    for k in range(0, 4001):
        x = k / 4000.0
        ww = stepw(w, x, old, dt)
        e = abs(S(x, ww) - a)
        if best is None or e < best[0]: best = (e, x, ww)
    e, x, ww = best
    kind = 'step' if stepped else 'other'
    if 0.02 < p < 0.98:
        stats[kind].append(e); dxs[kind].append((x - xo) * 12)
    if not quiet:
        print('at=%s frame=%s %s live=%.3f ads=%.3f  x=%.4f w=%.3f residual=%.4f  x advance=%.2f steps  x behind live=%.2f steps' % (
            at, frame, 'STEP ' if stepped else '     ', p, a, x, ww, e, (x - xo) * 12, (p - x) * 12))
    w = ww; xo = x; prev_p = p; prev_frame = frame; n += 1
    if n >= maxrows: break
for kind in ('step', 'other'):
    v = stats[kind]; d = dxs[kind]
    if v:
        print('%s frames n=%d residual mean=%.4f max=%.4f | x advance mean=%.3f min=%.3f max=%.3f steps' % (
            kind, len(v), sum(v) / len(v), max(v), sum(d) / len(d), min(d), max(d)))
