"""Read a time-slice proving run (two range entries) from its recordings. File-only; starts nothing.

usage: python tools/pending/sprint/read-timeslice.py <tag> [--json] [--logs DIR] [--suffix2 -2]

It reads whatever exists of logs/feel-<tag>-*.json, logs/hands-off-<tag>.txt and logs/launcher-<tag>.txt and
prints one compact block per range entry. A missing file is reported as "not found"; nothing is judged here.

Which file belongs to which entry (tools/pending/sprint/run-design-facts.md, file map):
  - probe recordings of the first entry carry the plain name (feel-<tag>-move-forward.json, sprint-out, aim-toggle,
    taps ...); those of the second entry the same name with the runner's repeat suffix (--suffix2, default '-2':
    sprint-out-2 is what the runner writes today; move, aim and recoil get it only with the runner patch named in
    the note, without it their second use overwrites the first and the second entry reads "not found"; for the
    fallback command of the note, whose second entry records with the 'baseline' stage, pass --suffix2 -server:
    move-forward-server and aim-toggle-server are then read, the others print "not found");
  - feel-<tag>-aim-reentry is recorded by 'reenter' (second entry, before any script stage of that entry);
  - script stages are numbered across the whole run (script-<n>-...); a script belongs to the second entry when
    the transcript saved it after the line "stage: reenter" (without a transcript: after the second frame-cap
    script, or else the first entry).
  Long recordings continue in <name>.p1.json, .p2.json ...; those pages are joined.

(a) sprint, from mod/probe/sprint-facts.js 'collect' pages (columns in the file; 50 ms samples). A sprint window
    is a run of rows with sprinting 1 (runs less than 300 ms apart are one window), from its first such row to its
    last. Per window: first row time; delay from it to the first row with max-speed > 600; the longest run of
    consecutive rows with max-speed > 600; the highest max-speed; the highest speed in the window's first 600 ms;
    after the window, the delay from its last row to the first row whose max-speed is within 0.5 of the value of
    the row before the window ("pre"), and that value. Also the count of rows with sprinting 1 and max-speed
    within 0.5 of 504.
(b) speeds, from move-forward/-walk/-crouch/-strafe: each hold is taken from the recording's own inputs list (an
    axis from a non-zero value to its next change; an action from event 0 to event 1, intersected with the axis
    holds; Jump ignored). Steady = median of `speed` over the middle half of the hold; max = highest `speed` in it.
(c) smoothness of what is drawn, from move-forward (and the sprint-out recordings, which have the same columns
    but are sampled every 16 ms, so their rows average about four engine frames and hide a 62.5-step pattern).
    Rows from 500 ms after the forward input to its release (in a sprint recording to 600 ms after the sprint
    press: the body meets a wall about 650 ms into each sprint, MEASURED in sprint1), and in any recording up to the
    last row before the speed first falls under 90 percent of the window's median (move-forward's run meets a wall
    at x about 1482 about 1.25 s after the press, MEASURED in sprintfps1, sprint1, sprintfacts2, sprintrifle1). For cam, pos and sim: the displacement along the
    direction of travel (the unit vector of pos's net move over those rows) between consecutive rows, divided by
    the engine frames between them (eframe difference; rows with no new engine frame are skipped). Printed:
    steps used, engine frames per row (median), median displacement per engine frame (cm), p5 and p95 as a ratio
    to the reference, stall share (below 10 percent of the reference), backward share (below 0), the largest step
    as a ratio to the reference, and the same split by whether the fixed-tick `frame` column changed between the
    two rows ("tick" steps) or not ("between" steps): count, median ratio, stall share. The reference is the
    median; when the median is under 10 percent of the mean (most steps are zero) the mean is used and "ref=mean"
    is printed. Also the rendered frame rate, (eframe last - first)/(at last - first)*1000.
    Positions are recorded to 0.1 cm; at 504 cm/s and 240 frames a second a frame moves about 2.1 cm, so about
    +-5 percent of scatter comes from the rounding alone.

    How the three cases look in these numbers (240 rendered frames a second, 62.5 simulation steps a second, one
    row per rendered frame):
      - a steady interpolated (or sub-ticked) view: every rendered frame moves about the same distance: p5 and p95
        near 1 (about 0.9 to 1.1 with the rounding), stalls 0, backward 0, largest step near 1, and tick and
        between steps alike (median ratio about 1 for both).
      - a view that moves only at the simulation's 62.5 steps: about 3 of 4 rendered frames do not move (stall
        share about 1 - 62.5/240 = 0.74), the median is 0 so the mean is the reference, the tick steps carry about
        240/62.5 = 3.84 times the mean and the between steps 0 (stall share 1), p95 and the largest step near 3.8.
      - a view knocked at each step (interpolation that is reset or overshoots when a new step arrives): between
        steps steady near 1, tick steps different from 1 (larger: a jump forward; smaller or below 0: a jump
        back, then backward share above 0), so the p5 or p95 ratio and the largest step move away from 1 while the
        stall share stays near 0; about one row in four carries the knock.
(d) aim, from aim-toggle, aim-hold and aim-reentry (and the second entry's suffixed copies): per AltFire press the
    time to the first row with adsFrac >= 0.999 (sight) and weaponAdsProgress >= 0.999 (weapon), per release the
    first row <= 0.001 (rule of the second reading in tools/pending/aim/v65-report.md); the backward-frame count of
    tools/count-aim-backsteps.py (imported: adsFrac backward of transition frames, opticX backward). Recoil, from
    taps, rapid and ads-taps: per shot (clip falls) the largest camera move (hypot of camP and wrapped camY from
    the row before the shot) until the next shot, as tools/summarize-feel-probe.py prints it as 'cam'.
(f) response, written down: in move-forward (every-frame rows; rows are kept only when something changed, so a
    still body has gaps), for each MoveForward change (press from 0, release to 0, reverse): ms from the input to
    the first row whose pos (and separately cam, sim) differs by at least 0.1 cm in the plane from the last row
    before the input (press only: a moving body changes on every row), and to the first row with speed above 10
    (press) or below 493 (release, reverse; not measured when the body is already slower, as at the wall); the same
    for sprint-out's forward press (16 ms rows). The median row interval in the first 300 ms after each input
    is printed beside it.
(g) jump, written down, from move-strafe: the Jump press time; the highest posZ (camZ, simZ) after it minus the
    value of the last row before it; time in the air from the first row with posZ above base + 0.5 to the first
    later row back within 0.5 of base; the median row interval while in the air.
(h) crouch camera, written down, from move-crouch (16 ms rows): camZ of the last row before UseCrouchHold is
    pressed; the lowest camZ while it is held; ms from the press to the first row at 10, 50 and 90 percent of that
    drop; the number of rows on which camZ rises by more than 0.01 between the press and the lowest row (against
    the drop). The same for the rise after the release: from the last camZ before the release to the highest camZ
    after it, 10/50/90 percent times, and rows falling by more than 0.01 before the highest row.
(e) transcript lines: setup steps (launcher and hands-off files), feedback, second range entry, game still
    running, completed, exit code, saved settings, any ENDED, recordings not ended by duration, script-stage
    refusals; and the answers of mod/candidate/fixed-tick-movement.js per body.
"""
import glob
import importlib.util
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
SPRINT_SPEED = 600.0
BASE_SPEED = 504.0


# ---------------------------------------------------------------- files

def load_json(path):
    try:
        with open(path, encoding='utf-8-sig') as handle:
            return json.load(handle)
    except (OSError, ValueError):
        return None


def load_recording(logs, tag, name):
    """(data of the first file with all pages' rows joined) or None when the first file does not exist."""
    first = os.path.join(logs, 'feel-%s-%s.json' % (tag, name))
    data = load_json(first)
    if not isinstance(data, dict):
        return None
    rows = list(data.get('rows') or [])
    for page in range(1, 13):
        more = load_json(os.path.join(logs, 'feel-%s-%s.p%d.json' % (tag, name, page)))
        if not isinstance(more, dict):
            break
        rows += list(more.get('rows') or [])
    data = dict(data)
    data['rows'] = rows
    return data


def num(value):
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def median(values):
    values = sorted(values)
    if not values:
        return None
    mid = len(values) // 2
    return values[mid] if len(values) % 2 else (values[mid - 1] + values[mid]) / 2.0


def percentile(values, share):
    values = sorted(values)
    if not values:
        return None
    index = min(len(values) - 1, max(0, int(math.ceil(share * len(values))) - 1))
    return values[index]


def rnd(value, digits=3):
    return None if value is None else round(value, digits)


# ---------------------------------------------------------------- (a) sprint

def sprint_windows(columns, rows, gap_ms=300):
    at = {name: columns.index(name) for name in columns}
    need = ('ms', 'max-speed', 'sprinting')
    if any(name not in at for name in need):
        return {'error': 'columns missing: %s' % [n for n in need if n not in at]}
    cell = lambda row, name: num(row[at[name]]) if at.get(name) is not None and at[name] < len(row) else None
    rows = [r for r in rows if cell(r, 'ms') is not None]
    rows.sort(key=lambda r: cell(r, 'ms'))
    sprinting = [i for i, r in enumerate(rows) if cell(r, 'sprinting') == 1]
    windows = []
    for i in sprinting:
        if windows and cell(rows[i], 'ms') - cell(rows[windows[-1][1]], 'ms') < gap_ms:
            windows[-1][1] = i
        else:
            windows.append([i, i])
    out = []
    for n, (a, b) in enumerate(windows):
        t0 = cell(rows[a], 'ms')
        inside = rows[a:b + 1]
        rise = next((cell(r, 'ms') - t0 for r in inside if (cell(r, 'max-speed') or 0) > SPRINT_SPEED), None)
        longest = run = 0
        for r in inside:
            run = run + 1 if (cell(r, 'max-speed') or 0) > SPRINT_SPEED else 0
            longest = max(longest, run)
        top = max((cell(r, 'max-speed') for r in inside if cell(r, 'max-speed') is not None), default=None)
        early = max((cell(r, 'speed') for r in inside if cell(r, 'ms') - t0 <= 600 and cell(r, 'speed') is not None), default=None) if 'speed' in at else None
        pre = cell(rows[a - 1], 'max-speed') if a > 0 else None
        back = back_value = None
        if pre is not None:
            t1 = cell(rows[b], 'ms')
            for r in rows[b + 1:]:
                v = cell(r, 'max-speed')
                if v is not None and abs(v - pre) <= 0.5:
                    back, back_value = cell(r, 'ms') - t1, v
                    break
        out.append({'window': n + 1, 'first-ms': t0, 'last-ms': cell(rows[b], 'ms'), 'rows': b - a + 1,
                    'rise-ms': rise, 'longest-above-600': longest, 'top-max-speed': rnd(top, 1),
                    'top-speed-600ms': rnd(early, 1), 'pre': rnd(pre, 1), 'back-ms': back, 'back-value': rnd(back_value, 1)})
    at504 = sum(1 for r in rows if cell(r, 'sprinting') == 1 and cell(r, 'max-speed') is not None and abs(cell(r, 'max-speed') - BASE_SPEED) <= 0.5)
    return {'windows': out, 'sprinting-rows': len(sprinting), 'sprinting-rows-at-504': at504, 'rows': len(rows)}


def sprint_samplings(scripts):
    """scripts: [(n, name, path, entry)] sorted by n. Each start ... stop of a sprint-facts probe is one sampling."""
    samplings = []
    current = None
    for n, name, path, entry in scripts:
        if 'sprint' not in name or 'facts' not in name:
            continue
        if name.endswith('-start'):
            current = {'start': n, 'entry': entry, 'collects': [], 'columns': None, 'rows': {}}
            samplings.append(current)
        elif re.search(r'-collect(-\d+)?$', name):
            if current is None:
                current = {'start': None, 'entry': entry, 'collects': [], 'columns': None, 'rows': {}}
                samplings.append(current)
            data = load_json(path)
            current['collects'].append(n)
            if isinstance(data, dict) and data.get('columns'):
                current['columns'] = current['columns'] or list(data['columns'])
                ms = current['columns'].index('ms') if 'ms' in current['columns'] else 0
                for r in data.get('rows') or []:
                    current['rows'][r[ms]] = r
        elif name.endswith('-stop'):
            current = None
    return samplings


# ---------------------------------------------------------------- (b) speeds

def holds(inputs):
    """Hold intervals from a recording's inputs list: [(label, start, end)]."""
    inputs = sorted((i for i in inputs or [] if isinstance(i, dict)), key=lambda i: i.get('at', 0))
    end = max((i.get('at', 0) for i in inputs), default=0)
    axes, actions, open_axis, open_action = [], [], {}, {}
    for i in inputs:
        if 'axis' in i:
            name, value = i['axis'], i.get('value', 0)
            if name in open_axis:
                start, held = open_axis.pop(name)
                axes.append(('%s=%g' % (name, held), start, i['at']))
            if value:
                open_axis[name] = (i['at'], value)
        elif 'action' in i and i['action'] != 'Jump':
            if i.get('event') == 0:
                open_action[i['action']] = i['at']
            elif i['action'] in open_action:
                actions.append((i['action'], open_action.pop(i['action']), i['at']))
    for name, (start, held) in open_axis.items():
        axes.append(('%s=%g' % (name, held), start, end))
    if not actions:
        return axes
    result = []
    for label, a0, a1 in actions:
        for axis, b0, b1 in axes:
            s, e = max(a0, b0), min(a1, b1)
            if e > s:
                result.append(('%s+%s' % (label, axis), s, e))
    return result


def speeds(data):
    cols = data.get('columns') or []
    if 'speed' not in cols or 'at' not in cols:
        return {'error': 'no speed column'}
    at, sp = cols.index('at'), cols.index('speed')
    out = []
    for label, s, e in holds(data.get('inputs')):
        q = (e - s) / 4.0
        middle = [num(r[sp]) for r in data['rows'] if num(r[at]) is not None and s + q <= r[at] <= e - q and num(r[sp]) is not None]
        whole = [num(r[sp]) for r in data['rows'] if num(r[at]) is not None and s <= r[at] <= e and num(r[sp]) is not None]
        out.append({'hold': label, 'from': s, 'to': e, 'rows': len(middle), 'steady': rnd(median(middle), 1), 'max': rnd(max(whole, default=None), 1) if whole else None})
    return {'holds': out}


# ---------------------------------------------------------------- (c) smoothness

def frame_rate(data):
    cols = data.get('columns') or []
    if 'eframe' not in cols:
        return None
    at, ef = cols.index('at'), cols.index('eframe')
    rows = [r for r in data['rows'] if num(r[at]) is not None and num(r[ef]) is not None]
    if len(rows) < 2 or rows[-1][at] <= rows[0][at]:
        return None
    return (rows[-1][ef] - rows[0][ef]) * 1000.0 / (rows[-1][at] - rows[0][at])


def smoothness(data, lead_ms=500):
    cols = data.get('columns') or []
    need = ('at', 'frame', 'eframe', 'posX', 'posY', 'camX', 'camY', 'simX', 'simY')
    if any(n not in cols for n in need):
        return {'error': 'columns missing: %s' % [n for n in need if n not in cols]}
    c = {n: cols.index(n) for n in cols}
    inputs = sorted((i for i in data.get('inputs') or [] if i.get('axis') == 'MoveForward'), key=lambda i: i['at'])
    start = next((i['at'] for i in inputs if i.get('value', 0) > 0), None)
    if start is None:
        return {'error': 'no forward input'}
    release = next((i['at'] for i in inputs if i['at'] > start), None)
    if release is None:
        release = max((r[c['at']] for r in data['rows']), default=start)
    # A sprint recording: the body meets a wall about 650 ms into the sprint (MEASURED, sprint1), so the window
    # ends 600 ms after the sprint press.
    sprint = next((i['at'] for i in data.get('inputs') or [] if i.get('action') == 'UseSprintHold' and i.get('event') == 0), None)
    if sprint is not None:
        release = min(release, sprint + 600)
    rows = [r for r in data['rows'] if num(r[c['at']]) is not None and start + lead_ms <= r[c['at']] <= release
            and all(num(r[c[n]]) is not None for n in need)]
    # The forward run meets a wall about 1.25 s after the press (MEASURED: x about 1482 in sprintfps1, sprint1,
    # sprintfacts2, sprintrifle1): the window ends at the first row whose speed is under 90 percent of the
    # window's median speed.
    if 'speed' in c and rows:
        typical = median([r[c['speed']] for r in rows if num(r[c['speed']]) is not None])
        if typical:
            cut = next((k for k, r in enumerate(rows) if num(r[c['speed']]) is not None and r[c['speed']] < 0.9 * typical), None)
            if cut is not None:
                release = rows[cut - 1][c['at']] if cut > 0 else release
                rows = rows[:cut]
    result = {'window-ms': [start + lead_ms, release], 'rows': len(rows), 'frame-rate': rnd(frame_rate(data), 1)}
    if len(rows) < 3:
        result['error'] = 'fewer than 3 rows in the steady window'
        return result
    dx = rows[-1][c['posX']] - rows[0][c['posX']]
    dy = rows[-1][c['posY']] - rows[0][c['posY']]
    length = math.hypot(dx, dy)
    if length < 1e-6:
        dx, dy = rows[-1][c['camX']] - rows[0][c['camX']], rows[-1][c['camY']] - rows[0][c['camY']]
        length = math.hypot(dx, dy)
    if length < 1e-6:
        result['error'] = 'no travel in the steady window'
        return result
    ux, uy = dx / length, dy / length
    per_row = []
    for p, q in zip(rows, rows[1:]):
        de = q[c['eframe']] - p[c['eframe']]
        if de > 0:
            per_row.append((p, q, de))
    result['steps'] = len(per_row)
    result['frames-per-row'] = rnd(median([de for _, _, de in per_row]), 2)
    for kind in ('cam', 'pos', 'sim'):
        X, Y = c[kind + 'X'], c[kind + 'Y']
        steps = [(((q[X] - p[X]) * ux + (q[Y] - p[Y]) * uy) / de, q[c['frame']] != p[c['frame']]) for p, q, de in per_row]
        values = [v for v, _ in steps]
        mid, mean = median(values), sum(values) / len(values) if values else 0.0
        ref, ref_name = mid, 'median'
        if mid is None or mean > 0 and mid < 0.1 * mean:
            ref, ref_name = mean, 'mean'
        entry = {'ref': ref_name, 'median': rnd(mid, 4), 'mean': rnd(mean, 4)}
        if not ref or ref <= 0:
            entry['error'] = 'no forward motion'
            result[kind] = entry
            continue
        entry.update({
            'p5': rnd(percentile(values, 0.05) / ref), 'p95': rnd(percentile(values, 0.95) / ref),
            'stalls': rnd(sum(1 for v in values if v < 0.1 * ref) / float(len(values))),
            'backward': rnd(sum(1 for v in values if v < 0) / float(len(values))),
            'largest': rnd(max(values) / ref),
        })
        for label, flag in (('tick', True), ('between', False)):
            part = [v for v, changed in steps if changed == flag]
            entry[label] = {'n': len(part), 'median': rnd(median(part) / ref) if part else None,
                            'stalls': rnd(sum(1 for v in part if v < 0.1 * ref) / float(len(part))) if part else None}
        result[kind] = entry
    return result


# ---------------------------------------------------------------- (d) aim and recoil

def _backsteps_module():
    path = os.path.join(ROOT, 'tools', 'count-aim-backsteps.py')
    if not os.path.exists(path):
        return None
    try:
        spec = importlib.util.spec_from_file_location('count_aim_backsteps', path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    except Exception:
        return None


BACKSTEPS = _backsteps_module()


def aim_times(data):
    cols = data.get('columns') or []
    c = {n: cols.index(n) for n in cols}
    if 'at' not in c or 'adsFrac' not in c:
        return {'error': 'no adsFrac column'}
    rows = [r for r in data['rows'] if num(r[c['at']]) is not None]
    presses = sorted((i for i in data.get('inputs') or [] if i.get('action') in ('AltFire', 'AltFireToggle')), key=lambda i: i['at'])
    ins, outs = [], []
    for k, i in enumerate(presses):
        until = presses[k + 1]['at'] if k + 1 < len(presses) else float('inf')
        window = [r for r in rows if i['at'] <= r[c['at']] < until]
        rising = i.get('event') == 0
        test = (lambda v: v >= 0.999) if rising else (lambda v: v <= 0.001)
        times = {}
        for key, label in (('adsFrac', 'sight'), ('weaponAdsProgress', 'weapon')):
            if key in c:
                hit = next((r[c['at']] for r in window if num(r[c[key]]) is not None and test(r[c[key]])), None)
                times[label] = None if hit is None else hit - i['at']
        (ins if rising else outs).append(times)
    result = {'in': ins, 'out': outs}
    if BACKSTEPS is not None:
        counted = BACKSTEPS.count(cols, data['rows'])
        result['transition-frames'] = counted['frames']
        result['adsFrac-backward'] = counted['adsBack']
        result['opticX-backward'] = counted['opticBack']
        result['opticX-frames'] = counted['opticFrames']
    return result


def recoil_kicks(data):
    cols = data.get('columns') or []
    c = {n: cols.index(n) for n in cols}
    if any(n not in c for n in ('clip', 'camP', 'camY', 'at')):
        return {'error': 'columns missing'}
    rows = data['rows']
    clip = lambda r: num(r[c['clip']])
    shots = [i for i in range(1, len(rows)) if clip(rows[i]) is not None and clip(rows[i - 1]) is not None and clip(rows[i]) < clip(rows[i - 1])]
    kicks = []
    for n, i in enumerate(shots):
        end = shots[n + 1] if n + 1 < len(shots) else len(rows)
        base = rows[i - 1]
        best = None
        for r in rows[i:end]:
            if None in (num(r[c['camP']]), num(base[c['camP']]), num(r[c['camY']]), num(base[c['camY']])):
                continue
            dp = r[c['camP']] - base[c['camP']]
            dy = (r[c['camY']] - base[c['camY']] + 180) % 360 - 180
            m = math.hypot(dp, dy)
            if best is None or m > best:
                best = m
        kicks.append(rnd(best, 3))
    return {'shots': len(shots), 'kicks': kicks}


# ---------------------------------------------------------------- (f) response, (g) jump, (h) crouch camera

def _cols(data, need):
    cols = (data or {}).get('columns') or []
    if any(n not in cols for n in need):
        return None
    return {n: cols.index(n) for n in cols}


def _rows(data, c):
    return sorted((r for r in data.get('rows') or [] if num(r[c['at']]) is not None), key=lambda r: r[c['at']])


def _interval(rows, c, t0, t1):
    times = [r[c['at']] for r in rows if t0 <= r[c['at']] <= t1]
    return median([b - a for a, b in zip(times, times[1:])])


def response(data):
    need = ('at', 'posX', 'posY', 'camX', 'camY', 'simX', 'simY', 'speed')
    c = _cols(data, need)
    if c is None:
        return {'error': 'columns missing'}
    rows = _rows(data, c)
    changes, value = [], 0
    for i in sorted((i for i in data.get('inputs') or [] if i.get('axis') == 'MoveForward'), key=lambda i: i['at']):
        new = i.get('value', 0)
        if new == value:
            continue
        kind = 'press' if value == 0 else ('release' if new == 0 else 'reverse')
        changes.append((kind, i['at'], value, new))
        value = new
    out = []
    for kind, t, old, new in changes:
        before = [r for r in rows if r[c['at']] < t]
        after = [r for r in rows if r[c['at']] >= t]
        entry = {'input': kind, 'at': t, 'from': old, 'to': new, 'row-ms': _interval(rows, c, t, t + 300)}
        if not before:
            entry['error'] = 'no row before the input'
            out.append(entry)
            continue
        base = before[-1]
        # The position rule means something only for a start from rest; a moving body changes on every row.
        for label in ('pos', 'cam', 'sim'):
            X, Y = c[label + 'X'], c[label + 'Y']
            hit = None
            if kind == 'press':
                hit = next((r[c['at']] for r in after if num(r[X]) is not None and num(base[X]) is not None
                            and math.hypot(r[X] - base[X], r[Y] - base[Y]) >= 0.1 - 1e-9), None)
            entry[label + '-ms'] = None if hit is None else hit - t
        if kind == 'press':
            hit = next((r[c['at']] for r in after if (num(r[c['speed']]) or 0) > 10), None)
            entry['speed-rule'] = '>10'
        else:
            entry['speed-rule'] = '<493'
            if num(base[c['speed']]) is not None and base[c['speed']] < 493:
                # MEASURED (sprintfps1, sprint1 ...): the forward run meets a wall at x about 1482 about 1.25 s
                # after the press, so the body is still before the release.
                entry['note'] = 'speed already %s before the input' % fmt(base[c['speed']])
                hit = None
            else:
                hit = next((r[c['at']] for r in after if num(r[c['speed']]) is not None and r[c['speed']] < 493), None)
        entry['speed-ms'] = None if hit is None else hit - t
        out.append(entry)
    return {'changes': out}


def jump(data, rise=0.5):
    c = _cols(data, ('at', 'posZ', 'camZ', 'simZ'))
    if c is None:
        return {'error': 'columns missing'}
    press = next((i['at'] for i in data.get('inputs') or [] if i.get('action') == 'Jump' and i.get('event') == 0), None)
    if press is None:
        return {'error': 'no Jump input'}
    rows = _rows(data, c)
    before = [r for r in rows if r[c['at']] < press]
    after = [r for r in rows if r[c['at']] >= press]
    if not before or not after:
        return {'error': 'no rows around the jump', 'jump-at': press}
    base = before[-1]
    out = {'jump-at': press}
    for label in ('pos', 'cam', 'sim'):
        Z = c[label + 'Z']
        values = [r[Z] for r in after if num(r[Z]) is not None]
        out[label + '-height'] = rnd(max(values) - base[Z], 2) if values and num(base[Z]) is not None else None
    Z = c['posZ']
    up = next((r[c['at']] for r in after if num(r[Z]) is not None and r[Z] > base[Z] + rise), None)
    down = None
    if up is not None:
        down = next((r[c['at']] for r in after if r[c['at']] > up and num(r[Z]) is not None and abs(r[Z] - base[Z]) <= rise), None)
    out['leave-ms'] = None if up is None else up - press
    out['air-ms'] = None if up is None or down is None else down - up
    out['row-ms'] = _interval(rows, c, up if up is not None else press, down if down is not None else press + 1000)
    return out


def _fractions(rows, c, t, start, end_value, sign):
    """ms from t to the first row past 10/50/90 percent of the move from start to end_value, and the rows moving
    against it (by more than 0.01) before the extreme row."""
    total = (end_value - start) * sign
    times = {}
    for share in (0.1, 0.5, 0.9):
        hit = next((r[c['at']] for r in rows if (r[c['camZ']] - start) * sign >= share * total - 1e-9), None)
        times['%d%%' % int(share * 100)] = None if hit is None else hit - t
    extreme = next((k for k, r in enumerate(rows) if r[c['camZ']] == end_value), len(rows) - 1)
    part = rows[:extreme + 1]
    against = sum(1 for p, q in zip(part, part[1:]) if (q[c['camZ']] - p[c['camZ']]) * sign < -0.01)
    return times, against


def crouch_camera(data):
    c = _cols(data, ('at', 'camZ'))
    if c is None:
        return {'error': 'columns missing'}
    acts = sorted((i for i in data.get('inputs') or [] if i.get('action') == 'UseCrouchHold'), key=lambda i: i['at'])
    t0 = next((i['at'] for i in acts if i.get('event') == 0), None)
    t1 = next((i['at'] for i in acts if i.get('event') == 1 and t0 is not None and i['at'] > t0), None)
    if t0 is None or t1 is None:
        return {'error': 'no crouch press and release'}
    rows = [r for r in _rows(data, c) if num(r[c['camZ']]) is not None]
    before = [r for r in rows if r[c['at']] < t0]
    held = [r for r in rows if t0 <= r[c['at']] <= t1]
    if not before or not held:
        return {'error': 'no rows around the crouch'}
    base = before[-1][c['camZ']]
    low = min(r[c['camZ']] for r in held)
    out = {'press-at': t0, 'release-at': t1, 'row-ms': _interval(rows, c, t0, t1), 'camZ-before': base, 'camZ-lowest': low,
           'drop': rnd(base - low, 2)}
    if base - low > 0.01:
        out['down-ms'], out['down-against'] = _fractions(held, c, t0, base, low, -1)
    last = [r for r in rows if r[c['at']] < t1]
    after = [r for r in rows if r[c['at']] >= t1]
    if last and after:
        start = last[-1][c['camZ']]
        top = max(r[c['camZ']] for r in after)
        out.update({'camZ-at-release': start, 'camZ-highest-after': top, 'rise': rnd(top - start, 2)})
        if top - start > 0.01:
            out['up-ms'], out['up-against'] = _fractions(after, c, t1, start, top, 1)
    return out


# ---------------------------------------------------------------- (e) transcript and candidate

TRANSCRIPT_PATTERNS = ('setup steps ran in-game', 'feedback-', 'second range entry', 'game still running', 'completed',
                       'game exit code', 'saved settings', 'ENDED', 'NOT A FULL RECORDING', 'script stage:',
                       'unknown stage', 'did not start', 'gave no reply', 'stopped:', 'gate result')


def transcript_lines(logs, tag):
    out = {}
    for kind in ('hands-off', 'launcher'):
        path = os.path.join(logs, '%s-%s.txt' % (kind, tag))
        try:
            with open(path, encoding='utf-8-sig', errors='replace') as handle:
                lines = handle.read().splitlines()
        except OSError:
            out[kind] = None
            continue
        if kind == 'launcher':
            out[kind] = [l for l in lines if 'setup steps ran in-game' in l or 'ENDED' in l]
        else:
            out[kind] = [l for l in lines if (any(p in l for p in TRANSCRIPT_PATTERNS) or 'stage: reenter' in l or 'menu return:' in l)
                         and 'session %s starting' % tag not in l and '] saved feel-' not in l]
    return out


def script_files(logs, tag):
    """[(n, name, path, entry)] sorted by n; entry from the transcript's 'stage: reenter' line."""
    found = []
    for path in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
        m = re.match(r'^feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag), os.path.basename(path))
        if m and not re.search(r'\.p\d+$', m.group(2)):
            found.append((int(m.group(1)), m.group(2), path))
    found.sort()
    boundary = None
    try:
        with open(os.path.join(logs, 'hands-off-%s.txt' % tag), encoding='utf-8-sig', errors='replace') as handle:
            seen_reenter = False
            for line in handle:
                if 'stage: reenter' in line:
                    seen_reenter = True
                m = re.search(r'saved feel-%s-script-(\d+)-' % re.escape(tag), line)
                if m and seen_reenter and boundary is None:
                    boundary = int(m.group(1))
    except OSError:
        caps = [n for n, name, _ in found if name.startswith('frame-cap')]
        boundary = caps[1] if len(caps) > 1 else None
    return [(n, name, path, 2 if boundary is not None and n >= boundary else 1) for n, name, path in found]


def candidate_answer(path):
    data = load_json(path)
    if not isinstance(data, dict):
        return {'error': 'unreadable'}
    out = {'word': data.get('word'), 'problems': data.get('problems')}
    if 'refused' in data:
        out['refused'] = data['refused']
    bodies = []
    for b in data.get('bodies') or []:
        name = str(b.get('name', ''))
        short = re.sub(r'^\[([^ ]+).*$', r'\1', name)
        entry = {'body': short, 'possessed': b.get('possessed')}
        for key in ('value', 'value-type', 'role', 'actor-location', 'state-location', 'fixed-tick-authority',
                    'before', 'before-type', 'after', 'after-type', 'took'):
            if key in b:
                entry[key] = b[key]
        bodies.append(entry)
    out['bodies'] = bodies
    if 'all-took' in data:
        out['all-took'] = data['all-took']
    for key in ('fixed-frame', 'net-mode', 'written'):
        if key in data:
            out[key] = data[key]
    return out


# ---------------------------------------------------------------- assembly

MOVES = ('move-forward', 'move-walk', 'move-crouch', 'move-strafe')
SPRINTS = ('sprint-out', 'sprint-back', 'sprint-key', 'sprint-key-back')
AIMS = ('aim-toggle', 'aim-hold')
RECOILS = ('taps', 'rapid', 'ads-taps')


def read_run(tag, logs, suffix2='-2'):
    scripts = script_files(logs, tag)
    report = {'tag': tag, 'logs': logs, 'entries': {}, 'transcript': transcript_lines(logs, tag)}
    samplings = sprint_samplings(scripts)
    for entry, suffix in ((1, ''), (2, suffix2)):
        e = {'sprint': [], 'speeds': {}, 'smoothness': {}, 'aim': {}, 'recoil': {}, 'candidate': [],
             'response': {}, 'jump': {}, 'crouch': {}}
        for s in samplings:
            if s['entry'] != entry:
                continue
            if not s['columns']:
                e['sprint'].append({'start-script': s['start'], 'collect-scripts': s['collects'], 'error': 'no collect page found'})
                continue
            rows = [s['rows'][k] for k in sorted(s['rows'])]
            res = sprint_windows(s['columns'], rows)
            res.update({'start-script': s['start'], 'collect-scripts': s['collects']})
            e['sprint'].append(res)
        for name in MOVES:
            data = load_recording(logs, tag, name + suffix)
            e['speeds'][name + suffix] = speeds(data) if data else 'not found'
        # The runner itself names a repeated 'sprint' with -2; move, aim and recoil take --suffix2.
        for name in ('move-forward' + suffix, SPRINTS[0] + ('-2' if entry == 2 else '')):
            data = load_recording(logs, tag, name)
            e['smoothness'][name] = smoothness(data) if data else 'not found'
        names = [n + suffix for n in AIMS] + (['aim-reentry'] if entry == 2 else [])
        for name in names:
            data = load_recording(logs, tag, name)
            e['aim'][name] = aim_times(data) if data else 'not found'
        for name in RECOILS:
            data = load_recording(logs, tag, name + suffix)
            e['recoil'][name + suffix] = recoil_kicks(data) if data else 'not found'
        for name in ('move-forward' + suffix, SPRINTS[0] + ('-2' if entry == 2 else '')):
            data = load_recording(logs, tag, name)
            e['response'][name] = response(data) if data else 'not found'
        data = load_recording(logs, tag, 'move-strafe' + suffix)
        e['jump']['move-strafe' + suffix] = jump(data) if data else 'not found'
        data = load_recording(logs, tag, 'move-crouch' + suffix)
        e['crouch']['move-crouch' + suffix] = crouch_camera(data) if data else 'not found'
        for n, name, path, ent in scripts:
            if ent == entry and name.startswith('fixed-tick-movement'):
                answer = candidate_answer(path)
                answer['script'] = n
                e['candidate'].append(answer)
        report['entries'][entry] = e
    return report


def fmt(value):
    if value is None:
        return '-'
    if isinstance(value, float):
        return ('%.3f' % value).rstrip('0').rstrip('.')
    return str(value)


def print_report(r):
    print('run %s (%s)' % (r['tag'], r['logs']))
    for entry in (1, 2):
        e = r['entries'][entry]
        print('\n=== range entry %d' % entry)
        print('-- candidate answers (fixed-tick-movement.js)')
        if not e['candidate']:
            print('  not found')
        for a in e['candidate']:
            bodies = '; '.join('%s%s %s' % (b['body'], ' (possessed)' if b.get('possessed') is True else '',
                                             ' '.join('%s=%s' % (k, fmt(b[k])) for k in ('value', 'before', 'after', 'took') if k in b)) for b in a.get('bodies', []))
            extra = (' refused: %s' % a['refused']) if 'refused' in a else ''
            extra += (' all-took=%s' % a['all-took']) if 'all-took' in a else ''
            print('  script %s %s: %s%s; problems %s' % (a['script'], a.get('word'), bodies or '-', extra, a.get('problems')))
            for b in a.get('bodies', []):
                print('    %s: value-type %s, role %s, actor-location %s, state-location %s%s' % (
                    b['body'], fmt(b.get('value-type', b.get('after-type'))), fmt(b.get('role')), fmt(b.get('actor-location')),
                    fmt(b.get('state-location')), (', fixed-tick-authority %s' % fmt(b['fixed-tick-authority'])) if 'fixed-tick-authority' in b else ''))
            if 'fixed-frame' in a:
                print('    fixed-frame %s' % fmt(a['fixed-frame']))
        print('-- (a) sprint (sprint-facts; 50 ms rows)')
        if not e['sprint']:
            print('  not found')
        for s in e['sprint']:
            print('  start script %s, collect scripts %s' % (s.get('start-script'), s.get('collect-scripts')))
            if 'error' in s:
                print('    ' + s['error'])
                continue
            print('    %d rows, %d with sprinting 1, of them %d with max-speed 504+-0.5' % (s['rows'], s['sprinting-rows'], s['sprinting-rows-at-504']))
            print('    win first-ms rows rise-ms run>600 top-max top-speed-600ms | pre back-ms back-value')
            for w in s['windows']:
                print('    %3d %8s %4s %7s %7s %7s %15s | %s %s %s' % (w['window'], fmt(w['first-ms']), w['rows'], fmt(w['rise-ms']), w['longest-above-600'],
                                                                     fmt(w['top-max-speed']), fmt(w['top-speed-600ms']), fmt(w['pre']), fmt(w['back-ms']), fmt(w['back-value'])))
        print('-- (b) speeds (median of speed over the middle half of each hold; max in the hold)')
        for name, res in e['speeds'].items():
            if not isinstance(res, dict):
                print('  %-16s %s' % (name, res))
                continue
            if 'error' in res:
                print('  %-16s %s' % (name, res['error']))
                continue
            print('  %-16s %s' % (name, '; '.join('%s [%s-%s] steady %s max %s' % (h['hold'], h['from'], h['to'], fmt(h['steady']), fmt(h['max'])) for h in res['holds']) or 'no holds'))
        print('-- (c) smoothness (displacement along travel per engine frame, from 500 ms after forward to release)')
        for name, res in e['smoothness'].items():
            if not isinstance(res, dict):
                print('  %-16s %s' % (name, res))
                continue
            print('  %-16s window %s ms, %s steps, %s engine frames per row, rendered %s frames/s%s' % (
                name, res.get('window-ms'), res.get('steps', res.get('rows')), fmt(res.get('frames-per-row')), fmt(res.get('frame-rate')),
                ('; ' + res['error']) if 'error' in res else ''))
            for kind in ('cam', 'pos', 'sim'):
                k = res.get(kind)
                if not k:
                    continue
                if 'error' in k:
                    print('    %s: %s' % (kind, k['error']))
                    continue
                print('    %s: median %s cm (mean %s, ref=%s) p5 %s p95 %s stalls %s backward %s largest %s | tick n=%s med %s stalls %s | between n=%s med %s stalls %s' % (
                    kind, fmt(k['median']), fmt(k['mean']), k['ref'], fmt(k['p5']), fmt(k['p95']), fmt(k['stalls']), fmt(k['backward']), fmt(k['largest']),
                    k['tick']['n'], fmt(k['tick']['median']), fmt(k['tick']['stalls']), k['between']['n'], fmt(k['between']['median']), fmt(k['between']['stalls'])))
        print('-- (d) aim (ms from the press/release to sight adsFrac / weapon weaponAdsProgress at 0.999 / 0.001)')
        for name, res in e['aim'].items():
            if not isinstance(res, dict):
                print('  %-16s %s' % (name, res))
                continue
            if 'error' in res:
                print('  %-16s %s' % (name, res['error']))
                continue
            ins = ', '.join('%s/%s' % (fmt(t.get('sight')), fmt(t.get('weapon'))) for t in res['in'])
            outs = ', '.join('%s/%s' % (fmt(t.get('sight')), fmt(t.get('weapon'))) for t in res['out'])
            back = ('; adsFrac backward %s of %s transition frames, opticX backward %s of %s' % (
                res['adsFrac-backward'], res['transition-frames'], res['opticX-backward'], res['opticX-frames'])) if 'transition-frames' in res else '; backstep counter not available'
            print('  %-16s in sight/weapon %s | out %s%s' % (name, ins or '-', outs or '-', back))
        print('-- (d) recoil (largest camera move per shot, degrees)')
        for name, res in e['recoil'].items():
            if not isinstance(res, dict):
                print('  %-16s %s' % (name, res))
            elif 'error' in res:
                print('  %-16s %s' % (name, res['error']))
            else:
                print('  %-16s %d shots: %s' % (name, res['shots'], ', '.join(fmt(k) for k in res['kicks'])))
        print_written_down(e)
    print('\n=== (e) transcript')
    for kind in ('launcher', 'hands-off'):
        lines = r['transcript'].get(kind)
        print('-- %s-%s.txt%s' % (kind, r['tag'], '' if lines is not None else ': not found'))
        for line in lines or []:
            print('  ' + (line if len(line) <= 400 else line[:400] + ' ...'))
    print('-- setup-step lines, by file')
    found = False
    for kind in ('launcher', 'hands-off'):
        for line in r['transcript'].get(kind) or []:
            m = re.search(r'\(NativeLocal, (v\d+)\): (\d+) setup steps ran in-game in (\d+) ms', line)
            if m:
                found = True
                print('  %s-%s.txt: %s, %s setup steps, %s ms' % (kind, r['tag'], m.group(1), m.group(2), m.group(3)))
    if not found:
        print('  not found')
    print('-- gate result lines')
    gates = [l for l in r['transcript'].get('hands-off') or [] if 'gate result:' in l]
    for line in gates or ['not found']:
        print('  ' + line)


def print_written_down(e):
    print('-- (f) response (ms from the MoveForward input to the first row moved >= 0.1 cm: pos/cam/sim; speed rule)')
    for name, res in e['response'].items():
        if not isinstance(res, dict) or 'error' in res:
            print('  %-16s %s' % (name, res if not isinstance(res, dict) else res['error']))
            continue
        for ch in res['changes']:
            if 'error' in ch:
                print('  %-16s %s at %s: %s' % (name, ch['input'], ch['at'], ch['error']))
                continue
            print('  %-16s %-7s at %5s: pos %s cam %s sim %s; speed %s at %s ms%s; rows %s ms apart' % (
                name, ch['input'], ch['at'], fmt(ch['pos-ms']), fmt(ch['cam-ms']), fmt(ch['sim-ms']), ch['speed-rule'],
                fmt(ch['speed-ms']), (' (%s)' % ch['note']) if 'note' in ch else '', fmt(ch['row-ms'])))
    print('-- (g) jump (height above the last row before the press, cm; air time from base+0.5 and back)')
    for name, res in e['jump'].items():
        if not isinstance(res, dict) or 'error' in res:
            print('  %-16s %s' % (name, res if not isinstance(res, dict) else res['error']))
            continue
        print('  %-16s jump at %s: height pos %s cam %s sim %s; left the ground %s ms after; air %s ms; rows %s ms apart' % (
            name, res['jump-at'], fmt(res['pos-height']), fmt(res['cam-height']), fmt(res['sim-height']), fmt(res['leave-ms']),
            fmt(res['air-ms']), fmt(res['row-ms'])))
    print('-- (h) crouch camera (camZ; ms from the input to 10/50/90 percent; rows against the move)')
    for name, res in e['crouch'].items():
        if not isinstance(res, dict) or 'error' in res:
            print('  %-16s %s' % (name, res if not isinstance(res, dict) else res['error']))
            continue
        down = res.get('down-ms') or {}
        up = res.get('up-ms') or {}
        print('  %-16s press %s: %s -> lowest %s (drop %s); 10/50/90%% at %s/%s/%s ms; against %s; rows %s ms apart' % (
            name, res['press-at'], fmt(res['camZ-before']), fmt(res['camZ-lowest']), fmt(res['drop']),
            fmt(down.get('10%')), fmt(down.get('50%')), fmt(down.get('90%')), fmt(res.get('down-against')), fmt(res['row-ms'])))
        if 'rise' in res:
            print('  %-16s release %s: %s -> highest %s (rise %s); 10/50/90%% at %s/%s/%s ms; against %s' % (
                '', res['release-at'], fmt(res['camZ-at-release']), fmt(res['camZ-highest-after']), fmt(res['rise']),
                fmt(up.get('10%')), fmt(up.get('50%')), fmt(up.get('90%')), fmt(res.get('up-against'))))


def main(argv):
    args = [a for a in argv[1:]]
    if not args or args[0].startswith('-'):
        sys.stdout.write(__doc__)
        return 2
    tag = args[0]
    logs = os.path.join(ROOT, 'logs')
    suffix2 = '-2'
    if '--logs' in args:
        logs = args[args.index('--logs') + 1]
    if '--suffix2' in args:
        suffix2 = args[args.index('--suffix2') + 1]
    report = read_run(tag, logs, suffix2)
    if '--json' in args:
        print(json.dumps(report, indent=1, default=str))
    else:
        print_report(report)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
