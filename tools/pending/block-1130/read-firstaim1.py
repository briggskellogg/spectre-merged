"""Read run firstaim1 (tools/pending/block-1130/extra-runs.md). File-only.

usage: read-firstaim1.py <Tag> [logs folder]      (default folder: logs next to tools)

The run uses mod/probe/first-aim.js in its first range entry and mod/probe/first-aim-2.js
in its second. tools/read-first-aim.py reads only first-aim-<word> file names (it would
take 'first-aim-2-collect' as the word '2-collect'), so this copies the run's replies into
a temporary folder, the first-aim-2 ones renamed to first-aim-<word> with their script
number kept, runs that reader there unchanged, and then prints, per take, the deciding
numbers of the terms: for aims 1 to 3, the press, the weapon at the press and its state,
weapon-done, sight-half, sight-full, lag = sight-full - weapon-done, gap-largest, and
whether half and full came within 8 ms (a snap).
"""
import glob
import importlib.util
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.normpath(os.path.join(HERE, '..', '..'))


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    tag = argv[1]
    folder = argv[2] if len(argv) > 2 else os.path.join(TOOLS, '..', 'logs')
    found = []
    for path in glob.glob(os.path.join(folder, 'feel-%s-script-*-first-aim*.json' % tag)):
        m = re.search(r'-script-(\d+)-first-aim(-2)?(?:-(.*))?\.json$', os.path.basename(path))
        if m:
            found.append((int(m.group(1)), bool(m.group(2)), m.group(3) or '', path))
    found.sort()
    if not found:
        print('no first-aim replies for tag %s in %s' % (tag, folder))
        return 1
    spec = importlib.util.spec_from_file_location('read_first_aim', os.path.join(TOOLS, 'read-first-aim.py'))
    reader = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(reader)
    work = tempfile.mkdtemp(prefix='firstaim1-')
    try:
        for n, two, word, path in found:
            shutil.copyfile(path, os.path.join(work, 'feel-%s-script-%d-first-aim%s.json' % (tag, n, '-' + word if word else '')))
        print('== tools/read-first-aim.py on the copies (script numbers kept; %d from first-aim-2.js) ==' % sum(1 for f in found if f[1]))
        reader.main(['read-first-aim.py', tag, work])
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print('== per take: the terms\' numbers ==')
    for n, two, word, path in found:
        if word != 'collect':
            continue
        try:
            with open(path, encoding='utf-8') as f:
                data = json.load(f)
        except Exception:
            print('%d collect: not readable' % n)
            continue
        aims = ((data.get('summary') or {}).get('aims')) or []
        print('%d %s take %s: why %s, ended %s, aims %d, facts %s' % (n, 'first-aim-2' if two else 'first-aim', data.get('name'), data.get('why'), data.get('ended'), len(aims),
              {k: (data.get('facts') or {}).get(k) for k in ('in-hand', 'first-raise', 'raise', 'ads-in', 'equipped-before')}))
        for a in aims[:3]:
            wd, sh, sf = a.get('weapon-done'), a.get('sight-half'), a.get('sight-full')
            lag = sf - wd if isinstance(sf, (int, float)) and isinstance(wd, (int, float)) else None
            snap = (sf - sh) <= 8 if isinstance(sf, (int, float)) and isinstance(sh, (int, float)) else None
            print('   aim %s press %s weapon %s state %s equipped-before %s: weapon-done %s sight-half %s sight-full %s lag %s gap-largest %s snap %s frame-longest %s loads %s' % (
                a.get('aim'), a.get('press-ms'), a.get('weapon'), a.get('state-at-press'), a.get('equipped-before'), wd, sh, sf, lag, a.get('gap-largest'), snap,
                a.get('frame-longest'), a.get('loads')))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
