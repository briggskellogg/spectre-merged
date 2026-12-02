"""Read what mod/probe/aim-matrix.js recorded in one unattended run and print, for every
trial and every situation, the timings of aiming in and out.

usage: python tools/pending/allnight/aim/read-aim-matrix.py <tag> [logs folder]
       options: --stuck-ms 400   --late-ms 80   --rows <trial index> (print that trial's rows)

It reads logs/feel-<tag>-script-<n>-aim-matrix-<word>.json in the order of n: a 'run-<set>'
reply opens a run, the 'collect' and 'collect-<n>' replies after it are its pages.

Per press (times in ms; '-' = not reached before the next input):
  key      press sent -> the controller reads the right mouse button down
  delay    press sent -> the weapon's own aim progress first moves (more than 0.002)
  in       press sent -> the weapon's progress at 1
  s-first  press sent -> the drawn sight (pawn.GetADSFrac) first moves
  s-in     press sent -> the drawn sight at 1
  lag      largest (weapon progress - sight) on the way in, as a fraction
Per release:
  out-d    release sent -> the weapon's progress first falls
  out      release sent -> the weapon's progress at 0
  s-out    release sent -> the drawn sight at 0
  back     rows on which the sight steps against the direction (by more than 0.001);
           'back-w' the same for the weapon's own progress
Flags:
  LATE     the sight first moved more than --late-ms after the weapon did (or never)
  STUCK    the sight was still above 0.02 --stuck-ms after the weapon's progress
           reached 0 (or the weapon's progress itself had not reached 0 600 ms after the release)
  NOANSWER the weapon's progress did not move within 250 ms of the press
A trial's flags are the complaint as the owner described it: LATE is "the timing to get in
is inconsistent", STUCK is "sometimes youll get stuck in it". Thresholds are wider than the
sampling interval (4 to 17 ms) and than one simulation step (16 ms); a normal sight starts
11 to 32 ms after the weapon (logs/aim-watch-1.json, the owner's own unfrozen aims).
"""
import glob
import json
import os
import re
import statistics
import sys

COLUMNS = ['ms', 'frame', 'button', 'key', 'weapon-aim', 'sight', 'view', 'speed', 'sprint', 'weapon-state', 'weapon', 'trial']
C = {name: i for i, name in enumerate(COLUMNS)}


def load_runs(tag, logs):
    """The runs of a tag: [{'set', 'reads', 'head' (collect page 1 or None), 'rows', 'problems', 'files'}]."""
    files = []
    for path in glob.glob(os.path.join(logs, 'feel-%s-script-*-aim-matrix-*.json' % tag)):
        m = re.search(r'-script-(\d+)-aim-matrix-(.+)\.json$', os.path.basename(path))
        if m:
            files.append((int(m.group(1)), m.group(2), path))
    files.sort()
    runs = []
    for number, word, path in files:
        try:
            with open(path, encoding='utf-8-sig') as handle:
                reply = json.load(handle)
        except (OSError, ValueError) as error:
            problem = 'script %d (%s): not readable as JSON (%s)' % (number, word, str(error)[:60])
            if runs:
                runs[-1]['problems'].append(problem)
            else:
                runs.append({'set': '?', 'reads': '?', 'head': None, 'rows': [], 'problems': [problem], 'files': [], 'started': None})
            continue
        if not isinstance(reply, dict):
            continue
        if word.startswith('run-'):
            started = reply.get('run') or {}
            runs.append({'set': started.get('set', word[4:]), 'reads': started.get('reads', '?'), 'head': None, 'rows': [], 'problems': [],
                         'files': [os.path.basename(path)], 'started': started})
            if not started.get('started'):
                runs[-1]['problems'].append('script %d: the run did not start: %s' % (number, started.get('error') or reply.get('refused') or reply.get('error') or 'no reason given'))
            continue
        if word == 'collect' or re.match(r'collect-\d+$', word):
            if not runs:
                runs.append({'set': reply.get('set', '?'), 'reads': '?', 'head': None, 'rows': [], 'problems': ['pages without a run before them'], 'files': [], 'started': None})
            run = runs[-1]
            run['files'].append(os.path.basename(path))
            if reply.get('error'):
                # A spare 'collect-<n>' stage beyond the last page answers 'no such page': not a problem.
                if 'no such page' not in str(reply['error']):
                    run['problems'].append('script %d (%s): %s' % (number, word, reply['error']))
                continue
            if 'trials' in reply:
                run['head'] = reply
                if reply.get('set'):
                    run['set'] = reply['set']
                if reply.get('reads'):
                    run['reads'] = reply['reads']
            expected = len(run['rows'])
            if reply.get('from') is not None and reply['from'] != expected:
                run['problems'].append('script %d (%s): page starts at row %s, %d rows were read before it' % (number, word, reply['from'], expected))
            run['rows'].extend(reply.get('rows') or [])
    for run in runs:
        head = run['head']
        if head is None:
            run['problems'].append('no first page (collect) was saved for this run')
        elif head.get('total') is not None and head['total'] != len(run['rows']):
            run['problems'].append('%d of %d rows were saved (pages missing: stages collect-2 .. collect-%s)' % (len(run['rows']), head['total'], head.get('pages')))
    return runs


def first_after(rows, start, end, test):
    for row in rows:
        if row[0] < start:
            continue
        if end is not None and row[0] >= end:
            return None
        if test(row):
            return row[0] - start
    return None


def value_at(rows, when, column):
    """The last value of a column at or before a time (the first one after it when there is none before)."""
    found = None
    for row in rows:
        if row[0] > when:
            break
        if row[column] is not None:
            found = row[column]
    if found is None:
        for row in rows:
            if row[column] is not None:
                return row[column]
    return found


def backward(rows, start, end, column, rising):
    count = 0
    previous = None
    for row in rows:
        if row[0] < start or row[column] is None:
            continue
        if end is not None and row[0] >= end:
            break
        if previous is not None:
            step = row[column] - previous
            if (rising and step < -1) or (not rising and step > 1):
                count += 1
        previous = row[column]
    return count


def analyse_trial(trial, rows, weapons, stuck_ms=400, late_ms=80, horizon=None):
    """One trial -> {'name', 'presses': [...], 'flags': [...], ...}. rows: all rows of the run from this trial's first row on."""
    aim, sight, key = C['weapon-aim'], C['sight'], C['key']
    result = {'name': trial['name'], 'presses': [], 'flags': [], 'rows': sum(1 for r in rows if horizon is None or r[0] < horizon)}
    presses, releases = trial.get('press') or [], trial.get('release') or []
    if not presses:
        result['flags'].append('NOT-SENT')
        return result
    for index, pressed in enumerate(presses):
        released = next((r for r in releases if r >= pressed), None)
        following = presses[index + 1] if index + 1 < len(presses) else None
        until = released if released is not None else (following if following is not None else horizon)
        after_end = following if following is not None else horizon
        a0 = value_at(rows, pressed, aim) or 0
        s0 = value_at(rows, pressed, sight) or 0
        one = {'press': pressed, 'release': released}
        one['weapon'] = (lambda i: weapons[i] if isinstance(i, int) and 0 <= i < len(weapons) else None)(value_at(rows, pressed, C['weapon']))
        one['state'] = value_at(rows, pressed, C['weapon-state'])
        one['speed'] = value_at(rows, pressed, C['speed'])
        one['sprint'] = value_at(rows, pressed, C['sprint'])
        one['key'] = first_after(rows, pressed, until, lambda r: r[key] == 1)
        one['delay'] = first_after(rows, pressed, after_end, lambda r: r[aim] is not None and r[aim] > a0 + 2)
        one['in'] = first_after(rows, pressed, until, lambda r: r[aim] is not None and r[aim] >= 999)
        one['s-first'] = first_after(rows, pressed, after_end, lambda r: r[sight] is not None and r[sight] > s0 + 2)
        one['s-in'] = first_after(rows, pressed, until, lambda r: r[sight] is not None and r[sight] >= 999)
        way_in_end = pressed + one['in'] if one['in'] is not None else until
        gaps = [r[aim] - r[sight] for r in rows if r[0] >= pressed and (way_in_end is None or r[0] <= way_in_end) and r[aim] is not None and r[sight] is not None]
        one['lag'] = round(max(gaps) / 1000.0, 3) if gaps else None
        one['back-in'] = backward(rows, pressed, until, sight, True)
        one['back-w-in'] = backward(rows, pressed, until, aim, True)
        if one['delay'] is None or one['delay'] > 250:
            one.setdefault('flags', []).append('NOANSWER')
        elif one['s-first'] is None or one['s-first'] - one['delay'] > late_ms:
            one.setdefault('flags', []).append('LATE')
        if released is not None:
            a1 = value_at(rows, released, aim) or 0
            one['out-d'] = first_after(rows, released, after_end, lambda r: r[aim] is not None and r[aim] < a1 - 2) if a1 > 2 else None
            one['out'] = first_after(rows, released, after_end, lambda r: r[aim] is not None and r[aim] <= 1)
            one['s-out'] = first_after(rows, released, after_end, lambda r: r[sight] is not None and r[sight] <= 1)
            out_end = released + one['s-out'] + 1 if one['s-out'] is not None else after_end
            one['back-out'] = backward(rows, released, out_end, sight, False)
            one['back-w-out'] = backward(rows, released, released + one['out'] + 1 if one['out'] is not None else after_end, aim, False)
            stuck = False
            if following is None or following - released > 600:
                window = [r for r in rows if after_end is None or r[0] < after_end]
                # The weapon's own progress still up 600 ms after the release, or the sight still up a stated time after the weapon came down.
                stuck = any(r[0] >= released + 600 and r[aim] is not None and r[aim] > 1 for r in window)
                if not stuck and one['out'] is not None:
                    limit = released + one['out'] + stuck_ms
                    stuck = any(r[0] >= limit and r[sight] is not None and r[sight] > 20 for r in window)
            if stuck:
                one.setdefault('flags', []).append('STUCK')
        result['presses'].append(one)
        for flag in one.get('flags', []):
            if flag not in result['flags']:
                result['flags'].append(flag)
    return result


def analyse_run(run, stuck_ms=400, late_ms=80):
    head = run['head']
    if head is None:
        return []
    rows = [r for r in run['rows'] if isinstance(r, list) and len(r) >= len(COLUMNS)]
    trials = head.get('trials') or []
    weapons = head.get('weapons') or []
    results = []
    for index, trial in enumerate(trials):
        if trial.get('quiet'):
            continue
        later = [t for t in trials[index + 1:] if not t.get('quiet')]
        horizon = (later[0]['press'][0] if later and later[0].get('press') else (later[0]['start'] if later else None))
        mine = [r for r in rows if r[C['trial']] == index]
        result = analyse_trial(trial, mine, weapons, stuck_ms, late_ms, horizon)
        result['index'] = index
        results.append(result)
    return results


def cell(value):
    return '-' if value is None else str(value)


def spread(values):
    values = [v for v in values if v is not None]
    if not values:
        return '-'
    if min(values) == max(values):
        return str(values[0])
    return '%s..%s (median %s)' % (min(values), max(values), int(statistics.median(values)))


def report(tag, logs, stuck_ms=400, late_ms=80, show_rows=None, out=sys.stdout):
    runs = load_runs(tag, logs)
    if not runs:
        print('no files logs/feel-%s-script-*-aim-matrix-*.json' % tag, file=out)
        return 2
    by_situation = {}
    flagged = []
    for number, run in enumerate(runs, 1):
        head = run['head'] or {}
        facts = head.get('facts') or (run.get('started') or {}).get('facts') or {}
        print('run %d: set %s, reads %s, ended by: %s; in hand %s; ads-in %s ms, ads-out %s ms; rows %d; samples %s; dropped %s' % (
            number, run['set'], run['reads'], head.get('why', '?'), facts.get('in-hand', '?'), facts.get('ads-in-ms', '?'), facts.get('ads-out-ms', '?'),
            len(run['rows']), head.get('samples', '?'), head.get('dropped', '?')), file=out)
        for name in ('maps-before', 'maps-before-menu', 'maps-in-menu', 'maps-after', 'menu-opened', 'menu-closed', 'yaw-before', 'yaw-after'):
            if name in facts and (name.startswith('menu') or name.startswith('maps-in') or run['set'] in ('menu', 'turn', 'swap')):
                print('  %s: %s' % (name, facts[name]), file=out)
        for problem in run['problems']:
            print('  PROBLEM: %s' % problem, file=out)
        if head.get('errors'):
            print('  probe errors: %s' % head['errors'][:3], file=out)
        if head.get('why') not in (None, 'duration', 'collected'):
            print('  NOT A FULL RUN (ended by: %s)' % head.get('why'), file=out)
        results = analyse_run(run, stuck_ms, late_ms)
        if results:
            print('  %-3s %-24s %-22s %4s %5s %4s %7s %5s %6s | %5s %4s %5s %4s %6s  %s' % (
                '#', 'trial', 'weapon', 'key', 'delay', 'in', 's-first', 's-in', 'lag', 'out-d', 'out', 's-out', 'back', 'back-w', 'speed sprint flags'), file=out)
        for result in results:
            if not result['presses']:
                print('  %-3d %-24s %s' % (result['index'], result['name'], ' '.join(result['flags'])), file=out)
            for one in result['presses']:
                back = one.get('back-in', 0) + one.get('back-out', 0)
                back_w = one.get('back-w-in', 0) + one.get('back-w-out', 0)
                print('  %-3d %-24s %-22s %4s %5s %4s %7s %5s %6s | %5s %4s %5s %4d %6d  %s %s %s' % (
                    result['index'], result['name'], (one.get('weapon') or '?')[:22], cell(one['key']), cell(one['delay']), cell(one['in']), cell(one['s-first']), cell(one['s-in']),
                    cell(one['lag']), cell(one.get('out-d')), cell(one.get('out')), cell(one.get('s-out')), back, back_w,
                    cell(one.get('speed')), cell(one.get('sprint')), ' '.join(one.get('flags', []))), file=out)
                key = (run['set'], result['name'], one.get('weapon') or '?', run['reads'])
                by_situation.setdefault(key, []).append(one)
                if one.get('flags'):
                    flagged.append((number, result['index'], result['name'], one.get('flags')))
            if show_rows is not None and result['index'] == show_rows:
                for row in (r for r in run['rows'] if r[C['trial']] == show_rows):
                    print('      ' + ' '.join('%s=%s' % (COLUMNS[i], row[i]) for i in range(len(COLUMNS) - 1)), file=out)
        verdicts = {v.get('trial'): v for v in (head.get('verdicts') or [])}
        for result in results:
            mine = verdicts.get(result['index'])
            if mine and result['presses']:
                first = result['presses'][0]
                late_here = 'LATE' in first.get('flags', [])
                if bool(mine.get('sight-late')) != late_here and 'NOANSWER' not in first.get('flags', []):
                    print('  NOTE: trial %d: the probe\'s own verdict (sight-late %s) differs from this reading' % (result['index'], mine.get('sight-late')), file=out)
        print('', file=out)
    print('situations (set, trial, weapon, reads): presses; delay; in; s-first; s-in; out; s-out; backward steps; LATE; STUCK; NOANSWER', file=out)
    for key in sorted(by_situation):
        ones = by_situation[key]
        count = lambda flag: sum(1 for o in ones if flag in o.get('flags', []))
        back = sum(o.get('back-in', 0) + o.get('back-out', 0) for o in ones)
        print('  %-7s %-24s %-22s %-2s n=%d delay %s; in %s; s-first %s; s-in %s; out %s; s-out %s; back %d; LATE %d; STUCK %d; NOANSWER %d' % (
            key[0], key[1], key[2][:22], key[3], len(ones), spread([o['delay'] for o in ones]), spread([o['in'] for o in ones]), spread([o['s-first'] for o in ones]),
            spread([o['s-in'] for o in ones]), spread([o.get('out') for o in ones]), spread([o.get('s-out') for o in ones]), back, count('LATE'), count('STUCK'), count('NOANSWER')), file=out)
    print('', file=out)
    if flagged:
        print('FLAGGED: %d presses (run, trial, name, flags): %s' % (len(flagged), '; '.join('%d/%d %s %s' % (a, b, c, '+'.join(d)) for a, b, c, d in flagged[:40])), file=out)
    else:
        print('no press was flagged LATE, STUCK or NOANSWER', file=out)
    return 0


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    options = {}
    index = 0
    while index < len(argv):
        if argv[index] in ('--stuck-ms', '--late-ms', '--rows') and index + 1 < len(argv):
            options[argv[index]] = int(argv[index + 1])
            args = [a for a in args if a != argv[index + 1]]
            index += 1
        index += 1
    if not args:
        print(__doc__)
        return 2
    root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
    logs = args[1] if len(args) > 1 else os.path.join(root, 'logs')
    return report(args[0], logs, options.get('--stuck-ms', 400), options.get('--late-ms', 80), options.get('--rows'))


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
