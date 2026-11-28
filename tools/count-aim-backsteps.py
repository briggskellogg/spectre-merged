"""Count rendered frames on which the sight goes backwards during an aim transition. File-only.

usage: count-aim-backsteps.py <name> [logs folder]      name as in logs/feel-<name>.json (plus .p1.json ...)
       count-aim-backsteps.py <path to the first .json>

One line is printed. The rule is the one the figure "87 of 380" for logs/feel-ver59-aim-toggle was
measured with on November 27, 2026 (FIRST-PRINCIPLES.md, seventh session):
  - a frame is inside a transition when viewAdsFrac (GetViewStateADSFrac, the weapon's own progress)
    is strictly between 0.05 and 0.95 and differs from the previous row's;
  - rising when it increased against the previous row, falling when it decreased;
  - adsFrac (GetADSFrac, what the sight is drawn from) is backward on a rising frame when it fell by
    more than 0.0001 against the previous row, and the mirror on a falling frame.
For the sight offset opticX the direction is its own: consecutive transition frames of one direction
form a run, the direction of opticX in that run is the sign of its net change over the run (from the
row before the run to its last row), and a frame is backward when opticX moved against that by more
than 0.00002 (the recording keeps five decimals). A run whose net change is within that is not judged.
"""
import json
import os
import sys

ADS_STEP = 0.0001
OPTIC_STEP = 0.00002


def load(first):
    """Rows of a recording and its pages, as dictionaries keyed by column name (columns are in the first file only)."""
    with open(first, encoding='utf-8-sig') as handle:
        data = json.load(handle)
    columns = list(data.get('columns') or [])
    rows = list(data.get('rows') or [])
    stem = first[:-5] if first.lower().endswith('.json') else first
    for page in range(1, 12):
        more = '%s.p%d.json' % (stem, page)
        if not os.path.exists(more):
            break
        with open(more, encoding='utf-8-sig') as handle:
            rows += list(json.load(handle).get('rows') or [])
    return columns, rows


def count(columns, rows):
    need = {name: columns.index(name) if name in columns else -1 for name in ('viewAdsFrac', 'adsFrac', 'opticX')}
    result = {'rows': len(rows), 'frames': 0, 'adsBack': 0, 'opticFrames': 0, 'opticBack': 0, 'runs': 0,
              'missing': [name for name, at in need.items() if at < 0]}
    if need['viewAdsFrac'] < 0:
        return result

    def value(row, name):
        at = need[name]
        cell = row[at] if 0 <= at < len(row) else None
        return cell if isinstance(cell, (int, float)) and not isinstance(cell, bool) else None

    runs = []          # [direction, [row indexes]]
    for i in range(1, len(rows)):
        before, now = value(rows[i - 1], 'viewAdsFrac'), value(rows[i], 'viewAdsFrac')
        if before is None or now is None or not (0.05 < now < 0.95) or now == before:
            continue
        direction = 1 if now > before else -1
        result['frames'] += 1
        a0, a1 = value(rows[i - 1], 'adsFrac'), value(rows[i], 'adsFrac')
        if a0 is not None and a1 is not None and (a1 - a0) * direction < -ADS_STEP:
            result['adsBack'] += 1
        if runs and runs[-1][0] == direction and runs[-1][1][-1] == i - 1:
            runs[-1][1].append(i)
        else:
            runs.append([direction, [i]])
    result['runs'] = len(runs)
    for _, members in runs:
        start, end = value(rows[members[0] - 1], 'opticX'), value(rows[members[-1]], 'opticX')
        if start is None or end is None or abs(end - start) <= OPTIC_STEP:
            continue
        way = 1 if end > start else -1
        for i in members:
            o0, o1 = value(rows[i - 1], 'opticX'), value(rows[i], 'opticX')
            if o0 is None or o1 is None:
                continue
            result['opticFrames'] += 1
            if (o1 - o0) * way < -OPTIC_STEP:
                result['opticBack'] += 1
    return result


def line(name, result):
    if 'viewAdsFrac' in result['missing']:
        return '%s: no viewAdsFrac column in %d rows; nothing counted' % (name, result['rows'])
    text = '%s: %d frames inside aim transitions (%d runs, %d rows); adsFrac backward on %d of %d' % (
        name, result['frames'], result['runs'], result['rows'], result['adsBack'], result['frames'])
    if 'adsFrac' in result['missing']:
        text += ' (no adsFrac column)'
    text += '; opticX backward on %d of %d' % (result['opticBack'], result['opticFrames'])
    if 'opticX' in result['missing']:
        text += ' (no opticX column)'
    return text


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    name = argv[1]
    if name.lower().endswith('.json') or os.path.exists(name):
        first = name
        name = os.path.basename(name)[:-5] if name.lower().endswith('.json') else os.path.basename(name)
        if name.startswith('feel-'):
            name = name[5:]
    else:
        logs = argv[2] if len(argv) > 2 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'logs')
        first = os.path.join(logs, 'feel-%s.json' % name)
    if not os.path.exists(first):
        print('%s: no recording (%s)' % (name, first))
        return 1
    try:
        columns, rows = load(first)
    except (OSError, ValueError) as error:
        print('%s: recording unreadable: %s' % (name, error))
        return 1
    print(line(name, count(columns, rows)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
