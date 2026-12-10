"""Read the result files of the ability measuring sessions (abil1a: the walls, abil1b: the thrown objects).
File-only: it reads files under logs/ and writes nothing.

usage: read-ability-measure.py <tag> [--logs DIR] [--expect a,b,...] [--full]

Reads logs/feel-<tag>-script-<n>-ability-measure-run-<word>.json and -ability-measure-kit-<word>.json (written by the
runner's 'script:' stage; mod/probe/ability-measure-run.js and ability-measure-kit.js), logs/hands-off-<tag>.txt and
logs/series-<tag>.txt (tools/pending/abilities/measure/run-<tag>.cmd), and prints one line per ability and reading:

    mark | ability | reading | value

A use's record arrives in pages ('collect-1' to 'collect-4'): the pages of one use (same 'serial') are joined in page
order and read as one JSON record. Pages are grouped by the serial inside them, never by their place among the files.

Marks:  ok        the reading is there and holds a value
        null      the reading is there and the game answered "nothing" (for example no state machine found)
        ..        shown for the record, never counted (leftovers from earlier uses, the table of a use)
        INVALID   the use is not valid by the terms (kit, stand, or the dummy or the aim point more than 3 degrees off
                  the view before or at the use), or a shot whose facing was off: its readings on the dummy say nothing
        ERROR     the probe could not read it (an 'ERROR: ...' text), a use that did not end at its window, an input
                  left held, a picture not taken, a record that cannot be assembled
        MISSING   the file, the page or the reading is not there
Every INVALID, ERROR and MISSING line starts with '!!' and is counted; any one of them gives exit code 1.
--expect gives the abilities to look for (default: by tag, abil1a the seven walls, abil1b the ten thrown objects).
--full prints long values whole (otherwise cut at 400 characters).
"""
import glob
import json
import math
import os
import re
import sys

WALLS = ['forcefield', 'prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'hex-barrier']
THROWN = ['nano-sphere', 'patches', 'dazzler', 'recon-wing', 'glare-burst', 'splinter-grenade', 'meltdown',
          'dead-zone', 'wave-scan', 'arc-sentry']
SESSIONS = {'abil1a': WALLS, 'abil1b': THROWN}
FULL = False
COUNT = {'!!': 0}


def out(mark, ability, reading, value):
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    if not FULL and len(text) > 400:
        text = text[:400] + ' ...'
    prefix = '!! ' if mark in ('INVALID', 'ERROR', 'MISSING') else '   '
    if mark in ('INVALID', 'ERROR', 'MISSING'):
        COUNT['!!'] += 1
    print('%s%-7s | %-16s | %-26s | %s' % (prefix, mark, ability, reading, text))


def is_err(v):
    return isinstance(v, str) and v.startswith('ERROR')


def has_err(v):
    if is_err(v):
        return True
    if isinstance(v, dict):
        return any(has_err(x) for x in v.values())
    if isinstance(v, list):
        return any(has_err(x) for x in v)
    return False


def dist(a, b):
    if not (isinstance(a, list) and isinstance(b, list) and len(a) == 3 and len(b) == 3):
        return None
    if not all(isinstance(x, (int, float)) for x in a + b):
        return None
    return math.sqrt(sum((a[i] - b[i]) ** 2 for i in range(3)))


def load(logs, tag):
    files = {'run': [], 'kit': []}
    pat = re.compile(r'^feel-%s-script-(\d+)-ability-measure-(run|kit)-(.+)\.json$' % re.escape(tag))
    for path in glob.glob(os.path.join(logs, 'feel-%s-script-*-ability-measure-*.json' % tag)):
        m = pat.match(os.path.basename(path))
        if not m:
            continue
        n, probe, word = int(m.group(1)), m.group(2), m.group(3)
        try:
            with open(path, encoding='utf-8') as f:
                data = json.load(f)
        except Exception as e:  # a reply that is not JSON
            data = {'error': 'ERROR: unreadable file: %s' % str(e)[:80]}
        files[probe].append((n, word, data, os.path.basename(path)))
    for k in files:
        files[k].sort(key=lambda x: x[0])
    return files


def assemble(pages):
    """pages: list of page replies of one serial. Returns (record, None) or (None, why)."""
    for p in pages:
        if p.get('error'):
            return None, 'page %s: %s' % (p.get('page'), p.get('error'))
    total = None
    chunks = {}
    for p in pages:
        if isinstance(p.get('pages'), int):
            total = p['pages']
        if isinstance(p.get('chunk'), str) and isinstance(p.get('page'), int):
            chunks[p['page']] = p['chunk']
    if total is None:
        return None, 'no page says how many pages there are'
    missing = [i for i in range(1, total + 1) if i not in chunks]
    if missing:
        return None, 'pages missing: %s of %d' % (missing, total)
    text = ''.join(chunks[i] for i in range(1, total + 1))
    try:
        return json.loads(text), None
    except Exception as e:
        return None, 'joined pages are not JSON: %s' % str(e)[:80]


def hit_text(h):
    if h is None:
        return 'none'
    if is_err(h):
        return h
    if not isinstance(h, dict):
        return str(h)
    own = ' (OWN)' if h.get('own') is True else ''
    return '%s%s %s cm' % (h.get('actor'), own, h.get('distance'))


def traces_text(t):
    if not isinstance(t, dict):
        return 'none'
    if t.get('error'):
        return t['error']
    parts = []
    for key in ('sight-body-to-dummy', 'sight-dummy-to-body'):
        v = t.get(key)
        if isinstance(v, dict):
            parts.append('%s seen=%s first=%s' % (key, v.get('seen'), hit_text(v.get('first'))))
        else:
            parts.append('%s %s' % (key, v if v is not None else 'MISSING'))
    for key in ('vis-forward', 'vis-back', 'shot-forward', 'shot-back'):
        parts.append('%s %s' % (key, hit_text(t.get(key)) if key in t else 'MISSING'))
    return '; '.join(parts)


def cross_text(cross):
    if not isinstance(cross, list):
        return str(cross)
    parts = []
    for c in cross:
        counts = {}
        for d in ('along', 'across'):
            for k, v in (c.get(d) or {}).items():
                kind = k.split('-')[0]
                tot, own = counts.get(kind, (0, 0))
                ok = isinstance(v, list) and len(v) == 4
                counts[kind] = (tot + 1, own + (1 if ok and v[0] == 1 and v[2] == 1 else 0))
        parts.append('%s %s: vis blocked by own %d/%d, shot blocked by own %d/%d' % (
            c.get('actor'), c.get('centre'), counts.get('vis', (0, 0))[1], counts.get('vis', (0, 0))[0],
            counts.get('shot', (0, 0))[1], counts.get('shot', (0, 0))[0]))
    return '; '.join(parts) if parts else 'no actor to trace across'


def parts_text(comp):
    f = comp.get('fields') or {}
    p = comp.get('parts') or {}
    lst = p.get('list') if isinstance(p, dict) else None
    summary = ''
    if isinstance(lst, list):
        def setof(key):
            return sorted(set(str(x.get(key)) for x in lst))
        summary = 'components %s: enabled %s, profiles %s, vis-response %s, shot-response %s' % (
            p.get('count'), setof('enabled'), setof('profile'), setof('vis-response'), setof('shot-response'))
    elif isinstance(p, dict) and p.get('error'):
        summary = p['error']
    machines = comp.get('machines') or []
    return '%s#%s: %s; fields %s; machines %s' % (comp.get('actor'), comp.get('n'), summary,
                                                 json.dumps(f, ensure_ascii=False), machines)


def shot_text(s):
    if not isinstance(s, dict):
        return None, 'not recorded'
    if s.get('skipped'):
        return 'MISSING', 'skipped: %s' % s['skipped']
    if 'dummy-after' not in s:
        return 'MISSING', 'no reading after the shot (in hand %s)' % s.get('in-hand')
    b, a = s.get('dummy-before') or {}, s.get('dummy-after') or {}
    fac = s.get('facing') or {}
    val = 'dummy %s/%s -> %s/%s; trace first %s; facing yaw-off %s dummy-off %s; actors %s -> %s' % (
        b.get('health'), b.get('armour'), a.get('health'), a.get('armour'), hit_text(s.get('trace')),
        fac.get('yaw-off'), fac.get('dummy-off'), s.get('actors-before'), s.get('actors-after'))
    if fac.get('valid') is not True:
        return 'INVALID', val
    if has_err([b, a, s.get('trace')]):
        return 'ERROR', val
    return 'ok', val


def read_use(key, rec, sched):
    A = key
    if sched is None:
        out('MISSING', A, 'scheduled', 'no use-%s reply' % key)
    elif sched.get('scheduled') is True:
        out('ok', A, 'scheduled', 'serial %s, stage wait %s s' % (sched.get('serial'), sched.get('stage-wait-s')))
    else:
        out('ERROR', A, 'scheduled', sched.get('error') or sched)
    if rec is None:
        out('MISSING', A, 'record', 'no record for this use')
        return
    cfg = rec.get('config') or {}
    out('..', A, 'table', cfg)
    end = rec.get('end') or {}
    out('ok' if end.get('why') == 'window-end' else 'ERROR', A, 'end', '%s at %s ms' % (end.get('why'), end.get('ms')))
    out('ok' if rec.get('valid') is True else 'INVALID', A, 'valid',
        'valid' if rec.get('valid') is True else 'invalid: %s' % rec.get('invalid-why'))
    kit = rec.get('kit')
    if not isinstance(kit, dict):
        out('MISSING', A, 'kit', 'no kit reading')
    else:
        out('ok' if kit.get('match') is True and kit.get('complete') is True else 'INVALID', A, 'kit',
            'slot item %s (expected %s), complete %s, sponsor %s' % (kit.get('slot-item'), rec.get('item-expected'),
                                                                   kit.get('complete'), kit.get('player-sponsor')))
    stand = rec.get('stand')
    if not isinstance(stand, dict):
        out('MISSING', A, 'stand', 'no stand reading')
    else:
        out('ok' if stand.get('ok') is True else 'INVALID', A, 'stand', '%s cm from the dummy; aim %s' % (
            stand.get('dummy-cm'), rec.get('aim')))
    for which in ('facing-before', 'facing-at-use'):
        f = rec.get(which)
        if not isinstance(f, dict):
            out('MISSING', A, which, 'not read')
            continue
        val = 'yaw-off %s, aim-off %s, dummy-off %s, pitch %s, camera-yaw-off %s, %s cm' % (
            f.get('yaw-off'), f.get('aim-off'), f.get('dummy-off'), f.get('pitch'), f.get('camera-yaw-off'),
            f.get('dummy-cm'))
        if f.get('error'):
            out('ERROR', A, which, f['error'])
        else:
            out('ok' if f.get('valid') is True else 'INVALID', A, which, val)
    held = end.get('still-held')
    presses = [s[1] for s in rec.get('steps') or [] if isinstance(s, list) and len(s) == 2 and
               str(s[1]).startswith(('press ', 'release '))]
    out('ok' if held == [] else 'ERROR', A, 'presses', 'still held %s; %s' % (held, ', '.join(presses)))
    states = rec.get('ability-states') or []
    out('ok' if states else 'null', A, 'ability-states',
        ' > '.join('%s %s@%s' % (s[1], s[2], s[0]) for s in states if isinstance(s, list) and len(s) >= 3) or
        'no state machine of the ability seen (or no ability instance)')
    cb, ce = rec.get('count-before'), rec.get('count-end')
    out('ERROR' if has_err([cb, ce]) else 'ok', A, 'charges', '%s -> %s; changes %s' % (cb, ce, rec.get('count-changes')))
    tracked = rec.get('tracked') or []
    if not tracked:
        out('null', A, 'new-actors', 'no new actor seen by the census')
    for t in tracked[:30]:
        s = t.get('samples') or []
        first = s[0] if s else None
        last = s[-1] if s else None
        out('ok', A, 'new-actor', '%s#%s first %s ms, gone %s; first %s; last %s; life-span %s' % (
            t.get('cls'), t.get('n'), t.get('first'), t.get('gone'),
            first and '%s (%s cm from aim, %s cm from thrower)' % (first[1], first[2], first[3]),
            last and '%s ms %s (%s cm from aim, %s cm from thrower)' % (last[0], last[1], last[2], last[3]),
            t.get('life-span')))
    if rec.get('other-new'):
        out('..', A, 'new-actors-not-tracked', rec['other-new'])
    for p in rec.get('projectiles') or []:
        rows = p.get('rows') or []
        first = p.get('first') or 0
        early = [dist(r[1], r[2]) for r in rows if isinstance(r, list) and len(r) >= 5 and r[0] - first <= 500]
        every = [dist(r[1], r[2]) for r in rows if isinstance(r, list) and len(r) >= 5]
        coll = [dist(r[1], r[3]) for r in rows if isinstance(r, list) and len(r) >= 5]
        def mx(xs):
            xs = [x for x in xs if x is not None]
            return round(max(xs)) if xs else None
        val = ('%s first %s ms, gone %s, exploded %s at %s; rows %d; actor-to-simulation max %s cm in 0-500 ms, %s cm in '
               'all; collision-to-actor max %s cm; simulation readable %s; life-span %s') % (
            p.get('cls'), first, p.get('gone'), p.get('exploded-at'), p.get('exploded-place'), len(rows), mx(early),
            mx(every), mx(coll), p.get('simulation-readable'), p.get('life-span'))
        out('ERROR' if has_err(rows[:5]) or p.get('simulation-readable') is not True else 'ok', A, 'projectile', val)
    if rec.get('projectiles-dropped'):
        out('..', A, 'projectiles-not-rowed', rec['projectiles-dropped'])
    base = rec.get('baseline') or {}
    if not base:
        out('MISSING', A, 'traces-before', 'not read')
    else:
        out('ERROR' if has_err(base.get('traces')) else 'ok', A, 'traces-before', traces_text(base.get('traces')))
    moments = rec.get('moments') or []
    want = cfg.get('moments') or []
    if len(moments) < len(want):
        out('MISSING', A, 'moments', '%d of %d moments recorded' % (len(moments), len(want)))
    for m in moments:
        tag = 'at %s ms' % m.get('at')
        out('ERROR' if has_err(m.get('traces')) else 'ok', A, 'traces ' + tag, traces_text(m.get('traces')))
        fac = m.get('facing') or {}
        out('..', A, 'view ' + tag, 'yaw-off %s aim-off %s' % (fac.get('yaw-off'), fac.get('aim-off')))
        out('ok', A, 'actors ' + tag, m.get('actors'))
        if cfg.get('kind') == 'wall':
            out('ERROR' if has_err(m.get('cross')) else 'ok', A, 'across ' + tag, cross_text(m.get('cross')))
            comps = m.get('components') or []
            if not comps:
                out('null', A, 'parts ' + tag, 'no wall actor standing to read')
            for c in comps if isinstance(comps, list) else []:
                out('ERROR' if has_err(c) else 'ok', A, 'parts ' + tag, parts_text(c))
        d = m.get('dummy') or {}
        out('ERROR' if has_err(d) else 'ok', A, 'dummy ' + tag, '%s/%s tags %s' % (d.get('health'), d.get('armour'), d.get('tags')))
    for which in ('control', 'shot'):
        if cfg.get('shot'):
            mark, val = shot_text(rec.get(which))
            out(mark or 'MISSING', A, which + '-shot', val)
    bd = (base.get('dummy') or {})
    ed = end.get('dummy') or {}
    added = [c[3] for c in rec.get('tag-changes') or [] if c[1] == 'dummy' and c[2] == '+']
    out('ERROR' if has_err([bd, ed]) else 'ok', A, 'dummy', '%s/%s -> %s/%s; changes %s; tags gained %s' % (
        bd.get('health'), bd.get('armour'), ed.get('health'), ed.get('armour'), rec.get('dummy-changes'), added))
    bt = (base.get('thrower') or {})
    et = end.get('thrower') or {}
    tadded = [c[3] for c in rec.get('tag-changes') or [] if c[1] == 'thrower' and c[2] == '+']
    out('ERROR' if has_err([bt, et]) else 'ok', A, 'thrower', '%s/%s -> %s/%s; tags gained %s' % (
        bt.get('health'), bt.get('armour'), et.get('health'), et.get('armour'), tadded))
    pics = rec.get('pictures') or []
    taken = sum(1 for p in pics if isinstance(p, list) and len(p) == 3 and p[2] is True)
    out('ok' if pics and taken == len(pics) else 'ERROR', A, 'pictures', '%d asked, %d taken: %s' % (
        len(pics), taken, ', '.join(str(p[1]) for p in pics if isinstance(p, list))))
    ticks = rec.get('ticks') or {}
    out('ok' if ticks.get('count') else 'MISSING', A, 'sampling', ticks)
    errs = rec.get('errors') or []
    out('ok' if not errs else 'ERROR', A, 'errors', '%d: %s' % (len(errs), errs[:4]))
    if rec.get('trimmed'):
        out('..', A, 'trimmed', 'rows thinned at level %s to fit four pages' % rec['trimmed'])
    if rec.get('leftovers'):
        out('..', A, 'leftovers', rec['leftovers'])


def main(argv):
    global FULL
    args = [a for a in argv if not a.startswith('--')]
    logs = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logs')
    expect = None
    i = 0
    while i < len(argv):
        if argv[i] == '--logs' and i + 1 < len(argv):
            logs = argv[i + 1]
            args = [a for a in args if a != argv[i + 1]]
            i += 1
        elif argv[i] == '--expect' and i + 1 < len(argv):
            expect = [x for x in argv[i + 1].split(',') if x]
            args = [a for a in args if a != argv[i + 1]]
            i += 1
        elif argv[i] == '--full':
            FULL = True
        i += 1
    if len(args) != 1:
        print(__doc__)
        return 2
    tag = args[0]
    if expect is None:
        expect = SESSIONS.get(tag)
    files = load(logs, tag)
    print('ability measuring, tag %s, %d run files, %d kit files, logs %s' % (tag, len(files['run']), len(files['kit']),
                                                                         os.path.abspath(logs)))
    # Session lines.
    transcript = os.path.join(logs, 'hands-off-%s.txt' % tag)
    if os.path.exists(transcript):
        with open(transcript, encoding='utf-8', errors='replace') as f:
            lines = f.read().splitlines()
        end = [l for l in lines if re.search(r'session %s (completed|stopped)' % re.escape(tag), l)]
        out('ok' if end and 'completed' in end[-1] else 'ERROR', 'session', 'runner end', end[-1] if end else 'no end line')
        for pat, name in (('gate result', 'gate'), ('saved settings (unchanged|changed)', 'runner settings'),
                          ('sound recording', 'sound'), ('game exit code', 'game exit')):
            got = [l for l in lines if re.search(pat, l)]
            if name == 'runner settings':
                out('ok' if got and 'unchanged' in got[-1] else ('ERROR' if got else 'MISSING'), 'session', name,
                    got[-1] if got else 'no line')
            elif name == 'sound':
                out('ok' if got else 'MISSING', 'session', name, ' | '.join(got[:3]) if got else 'no sound recording line')
            else:
                out('ok' if got else 'MISSING', 'session', name, got[-1] if got else 'no line')
    else:
        out('MISSING', 'session', 'transcript', transcript)
    series = os.path.join(logs, 'series-%s.txt' % tag)
    if os.path.exists(series):
        with open(series, encoding='utf-8', errors='replace') as f:
            text = f.read()
        last = text.split('==== attempt started')[-1]
        if 'byte for byte as before' in last:
            out('ok', 'session', 'settings compare', 'saved settings files are byte for byte as before the run')
        elif 'DIFFER' in last:
            out('ERROR', 'session', 'settings compare', 'SAVED SETTINGS FILES DIFFER: see logs/%s-settings-*.txt' % tag)
        else:
            out('MISSING', 'session', 'settings compare', 'no comparison line in the last attempt')
    else:
        out('MISSING', 'session', 'series log', series)
    # Kit reports, in stage order.
    reports = [(n, d) for n, w, d, _ in files['kit'] if w == 'report']
    for n, d in reports:
        items = None
        try:
            items = [i.get('item-class') for i in (d.get('bodies') or [{}])[0].get('items') or []]
        except Exception:
            items = None
        out('ok' if d.get('complete') is True else ('ERROR' if d.get('error') else 'INVALID'), 'kit',
            'report script %d' % n, '%s complete %s items %s %s' % (d.get('player-sponsor'), d.get('complete'), items,
                                                                   d.get('error') or ''))
    # Uses.
    sched = {}
    pages = {}
    for n, w, d, name in files['run']:
        m = re.match(r'^use-([a-z-]+?)(?:-\d+)?$', w)
        if w.startswith('use-'):
            key = w[4:]
            sched[key] = d
        elif re.match(r'^collect-\d$', w):
            if d.get('serial') is None:
                pages.setdefault(('none', n), []).append(d)
            else:
                pages.setdefault(d['serial'], []).append(d)
    records = {}
    for serial, ps in pages.items():
        if serial == 'none' or (isinstance(serial, tuple)):
            for p in ps:
                out('ERROR', 'collect', 'page without a use', p.get('error') or p)
            continue
        use = ps[0].get('use')
        rec, why = assemble(ps)
        if rec is None:
            out('ERROR', use or '?', 'record', 'serial %s: %s' % (serial, why))
            records.setdefault(use, None)
            continue
        records[use] = rec
    for key in expect or sorted(set(list(records) + list(sched))):
        print('')
        read_use(key, records.get(key), sched.get(key))
    print('')
    print('lines marked !!: %d' % COUNT['!!'])
    return 1 if COUNT['!!'] else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
