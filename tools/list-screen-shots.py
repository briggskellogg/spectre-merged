"""Say which picture of an unattended run is which.

    python tools/list-screen-shots.py <tag> [--match <text>] [--tsv out.tsv]

The engine numbers the pictures it writes by itself, and the runner moves them to logs/shot-<tag>-<nnn>.png in the
order they were written, keeping each file's time. mod/probe/screen-shot.js keeps the list of what it asked for,
with the clock time of each request, and the runner saves that list in logs/feel-<tag>-script-*-screen-shot-*.json.
This tool puts the two together by time: a picture belongs to the latest request made at or before the moment the
file was written, if that request is at most 3 s older. Two requests in the same frame give one picture, so there
can be fewer pictures than requests; the unanswered ones are counted.
It prints one line per picture: number, time of day, milliseconds after the request, and the request's label.
"""
import glob
import json
import os
import sys
import time


def load_requests(logs, tag):
    seen = {}
    for path in sorted(glob.glob(os.path.join(logs, 'feel-%s-script-*-screen-shot*.json' % tag))):
        try:
            data = json.load(open(path, encoding='utf-8'))
        except (OSError, ValueError):
            continue
        for entry in data.get('asked', []):
            if isinstance(entry, list) and len(entry) == 2:
                seen[(entry[0], entry[1])] = True
    return sorted(seen)


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    match = None
    tsv = None
    if '--match' in argv:
        match = argv[argv.index('--match') + 1]; args.remove(match)
    if '--tsv' in argv:
        tsv = argv[argv.index('--tsv') + 1]; args.remove(tsv)
    if len(args) != 1:
        print(__doc__)
        return 2
    tag = args[0]
    logs = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'logs')
    requests = load_requests(logs, tag)
    files = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    used = set()
    rows = []
    for path in files:
        written = os.path.getmtime(path) * 1000.0
        best = None
        for i, (at, label) in enumerate(requests):
            if at <= written + 20:
                best = i
            else:
                break
        label, delay = 'no request found', None
        if best is not None and written - requests[best][0] <= 3000:
            label, delay = requests[best][1], written - requests[best][0]
            used.add(best)
        rows.append((os.path.basename(path), written, delay, label))
    print('%d pictures, %d requests, %d requests without a picture of their own' % (len(files), len(requests), len(requests) - len(used)))
    out = []
    for name, written, delay, label in rows:
        if match and match not in label:
            continue
        stamp = time.strftime('%H:%M:%S', time.localtime(written / 1000.0)) + '.%03d' % (int(written) % 1000)
        line = '%s  %s  %s  %s' % (name, stamp, '+%4d ms' % delay if delay is not None else '        ', label)
        print(line)
        out.append('\t'.join([name, stamp, '' if delay is None else '%d' % delay, label]))
    if tsv:
        with open(tsv, 'w', encoding='utf-8') as handle:
            handle.write('\n'.join(out) + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
