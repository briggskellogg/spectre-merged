"""Read the saved replies of mod/probe/first-aim.js from an unattended run. File-only.

usage: read-first-aim.py <Tag> [logs folder]      (default folder: logs next to tools)

Reads logs/feel-<Tag>-script-<n>-first-aim-<word>.json in the order of <n>
(the runner's 'script:' stage saves them so) and prints:
  - each give: the weapon, the offer and split index used, whether it is in
    hand, or why it was refused;
  - each take (aim or watch) at its 'collect': the weapon facts and the per-aim
    table the probe made in the game, all times in ms from the press:
      weapon-done  weapon.GetOwnerViewStateADSProgress() reached 0.999
      view-done    pawn.GetViewStateADSFrac() reached 0.999
      half/most/full  pawn.GetADSFrac() (the sight) reached 0.5 / 0.9 / 0.999
      gap          largest (weapon progress - sight) from press to release, and when
      frames, longest, step  in the first 500 ms: distinct engine frames, the
                   longest time between rows, and the largest step of the
                   engine frame number between rows (above 1: frames without a row)
      state, eq    weapon state and HasItemBeenEquipped at the press
      parts, anims, loads  changes of the weapon's mesh components and of the
                   anim classes, and script loads asked for, while that aim lasted
      montages     montages playing on the arms or the weapon during the aim
  - when every page of the take's rows was saved (collect, collect-2, ...), the
    same table worked out again from the rows here: "rows agree" or the
    differences.
It makes no judgement about the cause.
"""
import glob
import json
import os
import re
import sys

THRESHOLDS = (('weapon-done', 'weapon-aim', 0.999), ('view-done', 'view', 0.999),
              ('sight-half', 'sight', 0.5), ('sight-most', 'sight', 0.9), ('sight-full', 'sight', 0.999))


def load(path):
    with open(path, encoding='utf-8-sig') as handle:
        text = handle.read().strip()
    try:
        return json.loads(text)
    except ValueError:
        return None


def show(value):
    if value is None:
        return '-'
    if isinstance(value, float):
        return '%.3f' % value if abs(value) < 10 else '%.0f' % value
    return str(value)


def recompute(columns, rows, aims):
    at = {name: i for i, name in enumerate(columns)}
    t = at['ms']
    end = rows[-1][t] if rows else 0
    out = []
    for i, aim in enumerate(aims):
        press = aim['press-ms']
        until = aims[i + 1]['press-ms'] if i + 1 < len(aims) else end + 1
        release = aim['release-ms'] if aim.get('release-ms') is not None else until
        inside = [r for r in rows if press <= r[t] < until]
        found = {}
        for label, column, limit in THRESHOLDS:
            hit = next((r for r in inside if isinstance(r[at[column]], (int, float)) and r[at[column]] >= limit), None)
            found[label] = hit[t] - press if hit else None
        gap = None
        for r in inside:
            if r[t] > release:
                break
            a, s = r[at['weapon-aim']], r[at['sight']]
            if isinstance(a, (int, float)) and isinstance(s, (int, float)):
                d = round(a - s, 3)
                if gap is None or d > gap:
                    gap = d
        found['gap-largest'] = gap
        out.append(found)
    return out


def table(take, pages):
    summary = take.get('summary') or {}
    aims = summary.get('aims') or []
    facts = take.get('facts') or {}
    print('take %s (%s), ended by %s at %s ms; presses from %s; %s rows; in hand %s' % (
        take.get('name'), take.get('kind'), take.get('why'), take.get('ended'), summary.get('press-source'),
        take.get('total'), facts.get('in-hand')))
    print('  weapon facts: first-raise %s s, raise %s s, ads-in %s s, pawn ads-in %s s, equipped-before %s, '
          'Weapon.ForceFirstTimeEquipAnims %s, script loads watched %s' % tuple(show(facts.get(k)) for k in (
              'first-raise', 'raise', 'ads-in', 'pawn-ads-in', 'equipped-before', 'first-time-equip-anims', 'loads-watched')))
    if take.get('missing'):
        print('  not readable in the game: %s' % ', '.join(take['missing']))
    if take.get('errors'):
        print('  errors in the game: %s' % take['errors'][:3])
    if not aims:
        print('  no aims found')
        return
    head = ('aim', 'weapon-done', 'view-done', 'half', 'most', 'full', 'gap', 'gap-at', 'frames', 'longest', 'step', 'state', 'eq',
            'parts', 'anims', 'loads')
    print('  ' + ' '.join('%-11s' % h if h == 'weapon-done' else '%-9s' % h for h in head) + ' weapon / montages')
    for a in aims:
        cells = (a.get('aim'), a.get('weapon-done'), a.get('view-done'), a.get('sight-half'), a.get('sight-most'),
                 a.get('sight-full'), a.get('gap-largest'), a.get('gap-at'), a.get('frames'), a.get('frame-longest'),
                 a.get('frame-step-largest'), a.get('state-at-press'), a.get('equipped-before'), a.get('parts-changes'), a.get('anim-changes'), a.get('loads'))
        text = ' '.join('%-11s' % show(c) if i == 1 else '%-9s' % show(c) for i, c in enumerate(cells))
        print('  ' + text + ' ' + str(a.get('weapon')) + (' / ' + ', '.join(a['montages']) if a.get('montages') else ''))
    count = take.get('pages') or 1
    if len(pages) == count and all(p is not None for p in pages):
        rows = [r for p in pages for r in p.get('rows', [])]
        if len(rows) != take.get('total'):
            print('  rows: %d of %s saved' % (len(rows), take.get('total')))
            return
        again = recompute(take['columns'], rows, aims)
        differ = []
        for a, b in zip(aims, again):
            for key, value in b.items():
                mine = a.get(key)
                if (mine is None) != (value is None) or (mine is not None and abs(mine - value) > 0.0011):
                    differ.append('aim %s %s: game %s, rows %s' % (a.get('aim'), key, show(mine), show(value)))
        print('  rows agree with the table (%d rows)' % len(rows) if not differ else '  rows DIFFER: ' + '; '.join(differ[:6]))
    else:
        print('  rows: %d of %d pages saved; table not worked out again' % (len([p for p in pages if p]), count))


def main(argv):
    if len(argv) < 2:
        sys.stdout.write(__doc__)
        return 2
    tag = argv[1]
    folder = argv[2] if len(argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logs')
    files = []
    for path in glob.glob(os.path.join(folder, 'feel-%s-script-*-first-aim*.json' % tag)):
        m = re.search(r'-script-(\d+)-first-aim(?:-(.*))?\.json$', path)
        if m:
            files.append((int(m.group(1)), m.group(2) or '', path))
    files.sort()
    if not files:
        print('no replies of first-aim.js for tag %s in %s' % (tag, folder))
        return 1
    take, pages = None, []

    def finish():
        if take is not None:
            table(take, pages)

    for n, word, path in files:
        data = load(path)
        if data is None:
            print('%d %s: not readable' % (n, word))
            continue
        if data.get('error') or data.get('refused'):
            print('%d %s: %s' % (n, word, data.get('error') or data.get('refused')))
        if word.startswith('give-'):
            g = data.get('give') or {}
            if g.get('refused'):
                print('%d give %s: refused: %s' % (n, g.get('name'), g['refused']))
            elif g.get('swap'):
                print('%d give %s: held by the other body (%s); swap %s' % (n, g.get('name'), g.get('held-by-other-body'), g['swap']))
            else:
                print('%d give %s: %s split %s -> bodies %s; returned %s; in hand %s; taken %s; adapter errors %s' % (
                    n, g.get('name'), g.get('item-tag'), g.get('split'), g.get('weapons-by-body'), g.get('returned'),
                    g.get('in-hand'), g.get('taken'), g.get('adapter-errors') or 'none'))
        elif word.startswith('aim') or word.startswith('watch'):
            t = data.get('take') or {}
            print('%d %s: %s' % (n, word, 'started' if t.get('started') else 'NOT started: %s' % t.get('error')))
        elif word == 'swap':
            print('%d swap: %s' % (n, data.get('swap')))
        elif word == 'collect':
            finish()
            take = data
            pages = [data] + [None] * ((data.get('pages') or 1) - 1)
        elif re.match(r'^collect-\d+$', word) and take is not None:
            k = int(word.split('-')[1])
            if 1 < k <= len(pages) and data.get('name') == take.get('name'):
                pages[k - 1] = data
        elif word == 'list':
            for offer in (data.get('list') or {}).get('offers', []):
                print('%d list: %s (%s, split %s): %s' % (n, offer.get('item-tag'), offer.get('category'), offer.get('split'),
                      ', '.join('%s/%s held by %s' % (w.get('class-name'), w.get('weapon-id'), w.get('held-by')) for w in offer.get('weapons', []))))
    finish()
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
