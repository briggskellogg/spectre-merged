"""Read the result files of the SECOND ability measuring round (abil2a: the walls, abil2b: the thrown objects), on the
owner's build (tags abil2a, abil2b) and on a build named by number (tags abil2a-v81, abil2b-v81). File-only: it reads
files under logs/ and writes nothing. Terms: tools/pending/abilities/measure/terms-2.md.

usage: read-ability-measure2.py <tag> [--logs DIR] [--expect a,b,...] [--full] [--stdin-files]
       read-ability-measure2.py --compare <tagA> <tagB> [--logs DIR] [--stdin-files]

A copy of tools/read-ability-measure.py (the first round) changed where the first round's judgements require:
  - records arrive as pieces (mod/probe/ability-measure2-run.js): one JSON text per line, packed into pages; each
    page carries the length and hash it had when it was packed, and the hash and NUL count it had when it was sent.
    A page whose text does not match is named DAMAGED, with the place and number of NUL characters and the record
    character they stand at; every piece that still parses is read; what was lost is named. A damaged record is
    never reported as missing.
  - the traces run past the dummy (forward) and past the body (back): each trace line says which case it is:
    [target first] the dummy (forward) or the body (back) is the first thing met: nothing blocks before it;
    [own before target] / [leftover before target] / [other before target]: that actor is met before the target;
    [nothing, not even the target] the whole line met nothing: no blocker on that channel, and the line missed
    the target; [beyond target] the first hit lies beyond the target's centre (the line missed the target).
  - the moment the dummy died within a use ('dummy-died') voids only the readings taken after it (marked INVALID
    one by one); the use's own validity does not change for it.
  - per use: the fresh-dummy step before it, the wait for what the previous use left, the dummy's health at the
    start against what the use's shots need, the section shot (Hex Barrier), the placement of the wall on the line,
    and the geometry of parts with a radius or bounds against the eye and the dummy (sphere only, INFERRED).
--stdin-files: the files are not read from DIR but from one JSON object on standard input, {name: text}; used by
the offline test, so that it writes no file.

Marks as in the first round: ok, null, .. (shown, never counted); !! INVALID, !! ERROR, !! MISSING (counted; exit 1).
"""
import collections
import fnmatch
import json
import math
import os
import re
import sys

WALLS = ['prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'forcefield', 'hex-barrier']
THROWN = ['patches', 'dazzler', 'pulsefinder', 'splinter-grenade', 'nano-sphere', 'meltdown']
SESSIONS = {'abil2a': WALLS, 'abil2b': THROWN}
KIT_OF = {'forcefield': 'monark', 'prepared-wall': 'monark', 'partition': 'ghostlink', 'vector-wall': 'vector',
          'smoke-shift': 'morrgen', 'hyper-dome': 'muu', 'hex-barrier': 'bloom', 'nano-sphere': 'vector',
          'patches': 'muu', 'dazzler': 'muu', 'recon-wing': 'umbra', 'glare-burst': 'umbra', 'pulsefinder': 'umbra',
          'splinter-grenade': 'pinnacle', 'meltdown': 'morrgen', 'dead-zone': 'ghostlink', 'wave-scan': 'ryker',
          'arc-sentry': 'ryker'}
SPONSOR = {'monark': 'Remnant', 'ghostlink': 'AugmentedReality', 'vector': 'Momentum', 'morrgen': 'AreaControl',
           'muu': 'Kit8', 'bloom': 'Guardian', 'umbra': 'Recon', 'ryker': 'Lookout', 'pinnacle': 'Soldier'}
PULSE_WAVE = 'GAP_Primary_Recon_Sensor_Projectile_C'
STAND_MIN_CM, STAND_MAX_CM = 150, 700
BASELINE_BUILD = 68
DUMMY_CLASS = 'BP_Spectre_Bot_ShootingRange_Dummy_C'
TRACE_KEYS = ('sight-body-to-dummy', 'sight-dummy-to-body', 'vis-forward', 'vis-back', 'shot-forward', 'shot-back')
RUN_PROBE, KIT_PROBE = 'ability-measure2-run', 'ability-measure-kit'
FULL = False
COUNT = {'!!': 0}
VFS = None  # {name: text} when --stdin-files


# ---------- files ----------
def f_exists(path):
    return os.path.basename(path) in VFS if VFS is not None else os.path.exists(path)


def f_read(path):
    if VFS is not None:
        return VFS[os.path.basename(path)]
    with open(path, encoding='utf-8', errors='replace') as f:
        return f.read()


def f_list(logs, pattern):
    names = list(VFS) if VFS is not None else (os.listdir(logs) if os.path.isdir(logs) else [])
    return sorted(n for n in names if fnmatch.fnmatchcase(n, pattern))


def out(mark, ability, reading, value):
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    if not FULL and len(text) > 400:
        text = text[:400] + ' ...'
    prefix = '!! ' if mark in ('INVALID', 'ERROR', 'MISSING') else '   '
    if mark in ('INVALID', 'ERROR', 'MISSING'):
        COUNT['!!'] += 1
    print('%s%-7s | %-16s | %-26s | %s' % (prefix, mark, ability, reading, text))


def session_of(tag):
    m = re.match(r'^(.*)-v(\d+)$', tag)
    return (m.group(1), int(m.group(2))) if m else (tag, None)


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


def is_trimmed(v):
    return isinstance(v, dict) and v.get('trimmed') is True


def dist(a, b):
    if not (isinstance(a, list) and isinstance(b, list) and len(a) == 3 and len(b) == 3):
        return None
    if not all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in a + b):
        return None
    return math.sqrt(sum((a[i] - b[i]) ** 2 for i in range(3)))


def load(logs, tag):
    files = {'run': [], 'kit': []}
    pat = re.compile(r'^feel-%s-script-(\d+)-(%s|%s)-(.+)\.json$' % (re.escape(tag), RUN_PROBE, KIT_PROBE))
    for name in f_list(logs, 'feel-%s-script-*-ability-measure*.json' % tag):
        m = pat.match(name)
        if not m:
            continue
        n, probe, word = int(m.group(1)), 'run' if m.group(2) == RUN_PROBE else 'kit', m.group(3)
        try:
            data = json.loads(f_read(os.path.join(logs, name)))
        except Exception as e:
            data = {'error': 'ERROR: unreadable file: %s' % str(e)[:80]}
        if not isinstance(data, dict):
            data = {'error': 'ERROR: the reply is not an object'}
        files[probe].append((n, word, data, name))
    for k in files:
        files[k].sort(key=lambda x: x[0])
    return files


# ---------- pages and pieces ----------
def fnv(s):
    """FNV-1a, 32 bits, over UTF-16 code units: the probe's own page hash."""
    h = 2166136261
    data = s.encode('utf-16-le', 'surrogatepass')
    for i in range(0, len(data), 2):
        h ^= data[i] | (data[i + 1] << 8)
        h = (h * 16777619) & 0xffffffff
    return h


def nul_runs(s):
    runs, i = [], 0
    while i < len(s):
        if s[i] == '\x00':
            j = i
            while j < len(s) and s[j] == '\x00':
                j += 1
            runs.append((i, j - i))
            i = j
        else:
            i += 1
    return runs


def assemble(pages):
    """pages: the collect replies of one serial. Returns (record or None, why, damage lines)."""
    for p in pages:
        if p.get('error'):
            return None, 'page %s: %s' % (p.get('page'), p.get('error')), []
    total, meta = None, {}
    for p in pages:
        if isinstance(p.get('pages'), int):
            total = p['pages']
        if isinstance(p.get('chunk'), str) and isinstance(p.get('page'), int):
            meta[p['page']] = p
    if total is None:
        return None, 'no page says how many pages there are', []
    damage, pieces = [], []
    start = 0
    # Checker, 2026-12-10: after a missing page the record character cannot be counted (its length is unknown).
    counted = True
    for i in range(1, total + 1):
        p = meta.get(i)
        if p is None:
            damage.append('page %d of %d is missing: every piece on it is lost' % (i, total))
            counted = False
            continue
        c = p['chunk']
        made, now, got = p.get('page-hash'), p.get('hash-now'), fnv(c)
        length = p.get('page-characters')
        runs = nul_runs(c)
        if made != got or runs or (isinstance(length, int) and length != len(c)):
            what = '; '.join('%d NUL characters from page character %d (%s)' % (
                n, a, 'record character %d' % (start + a) if counted else
                'record character not known: an earlier page is missing')
                for a, n in runs[:4]) or 'no NUL character'
            damage.append('page %d DAMAGED: %s; length made %s, received %d; hash made %s, at sending %s, of the text '
                          'received %d (%s)' % (i, what, length, len(c), made, now, got,
                                                'the page changed inside the game before it was sent' if made != now
                                                else 'the page changed after it was sent' if now != got else
                                                'the hashes agree'))
        for k, line in enumerate(c.split('\n')):
            try:
                pieces.append(json.loads(line))
            except Exception:
                damage.append('page %d line %d does not parse and is lost: %s' % (i, k + 1, json.dumps(line[:60])))
        start += length if isinstance(length, int) else len(c)
    rec, arrays, moments, mcount = {}, {}, {}, None
    for pc in pieces:
        if not isinstance(pc, list) or not pc:
            continue
        if pc[0] == 'k' and len(pc) == 3:
            rec[pc[1]] = pc[2]
        elif pc[0] == 'n' and len(pc) == 3:
            if pc[1] == 'moments':
                mcount = pc[2]
            else:
                arrays.setdefault(pc[1], {'n': None, 'items': {}})['n'] = pc[2]
        elif pc[0] == 'a' and len(pc) == 4 and isinstance(pc[3], list):
            a = arrays.setdefault(pc[1], {'n': None, 'items': {}})
            for j, x in enumerate(pc[3]):
                a['items'][pc[2] + j] = x
        elif pc[0] == 'm' and len(pc) == 4:
            moments.setdefault(pc[1], {})[pc[2]] = pc[3]
    if 'error' in rec and isinstance(rec['error'], str) and not arrays and not moments and 'config' not in rec:
        return None, rec['error'], damage
    for key, a in arrays.items():
        n = a['n'] if isinstance(a['n'], int) else (max(a['items']) + 1 if a['items'] else 0)
        lost = [j for j in range(n) if j not in a['items']]
        if lost:
            damage.append('%s: %d of %d elements lost (%s)' % (key, len(lost), n, lost[:10]))
        rec[key] = [a['items'][j] for j in range(n) if j in a['items']]
    if moments or mcount is not None:
        n = mcount if isinstance(mcount, int) else (max(moments) + 1 if moments else 0)
        lost = [j for j in range(n) if j not in moments]
        if lost:
            damage.append('moments: %d of %d lost (%s)' % (len(lost), n, lost))
        rec['moments'] = [moments[j] for j in sorted(moments)]
    for key in ('config', 'end', 'valid', 'baseline', 'dummy-died'):
        if key not in rec:
            damage.append('the field %s is lost' % key)
    if not rec:
        return None, 'no piece could be read', damage
    return rec, None, damage


def records_of(files):
    """Returns (schedule replies by use, fresh-dummy replies by use, records by use, problems)."""
    sched, fresh, pages, problems = {}, {}, {}, []
    for n, w, d, name in files['run']:
        if w.startswith('use-'):
            sched[w[4:]] = d
        elif w.startswith('fresh-dummy-'):
            fresh[w[len('fresh-dummy-'):]] = d
        elif re.match(r'^collect-\d$', w):
            if d.get('serial') is None:
                problems.append(('collect', 'page without a use', d.get('error') or d))
            else:
                pages.setdefault(d['serial'], []).append(d)
    records = {}
    for serial, ps in pages.items():
        use = ps[0].get('use')
        rec, why, damage = assemble(ps)
        if rec is None:
            problems.append((use or '?', 'record', 'serial %s: %s%s' % (serial, why, ('; ' + '; '.join(damage)) if damage else '')))
            records.setdefault(use, {'_unreadable': why, '_damage': damage})
            continue
        rec['_damage'] = damage
        rec['_pages'] = len(ps)
        records[use] = rec
    return sched, fresh, records, problems


# ---------- traces ----------
def hit_text(h):
    if h is None:
        return 'none'
    if is_err(h):
        return h
    if not isinstance(h, dict):
        return str(h)
    own = ' (OWN)' if h.get('own') is True else ''
    left = ' (LEFT BY AN EARLIER USE)' if h.get('leftover') is True else ''
    return '%s%s%s %s cm' % (h.get('actor'), own, left, h.get('distance'))


def first_hit(t, key):
    v = t.get(key) if isinstance(t, dict) else None
    if key.startswith('sight-'):
        return v.get('first') if isinstance(v, dict) else None
    return v


def trace_case(t, key):
    """Which case a past-the-target trace is (see the header)."""
    h = t.get(key) if isinstance(t, dict) else None
    target_cm = t.get('dummy-cm') if 'forward' in key else t.get('body-cm')
    if not isinstance(h, dict) or is_err(h):
        return None
    if h.get('blocking') is not True and h.get('actor') is None:
        return 'nothing, not even the target'
    if h.get('target') is True:
        return 'target first'
    d = h.get('distance')
    if isinstance(d, (int, float)) and isinstance(target_cm, (int, float)) and d > target_cm:
        return 'beyond target'
    if h.get('own') is True:
        return 'own before target'
    if h.get('leftover') is True:
        return 'leftover before target'
    return 'other before target'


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
        if key not in t:
            parts.append('%s MISSING' % key)
            continue
        case = trace_case(t, key)
        parts.append('%s %s%s' % (key, hit_text(t.get(key)), ' [%s]' % case if case else ''))
    parts.append('dummy at %s cm, body at %s cm' % (t.get('dummy-cm'), t.get('body-cm')))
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
        parts.append('%s %s (%s cm off the line): vis blocked by own %d/%d, shot blocked by own %d/%d' % (
            c.get('actor'), c.get('centre'), c.get('off-line-cm'), counts.get('vis', (0, 0))[1],
            counts.get('vis', (0, 0))[0], counts.get('shot', (0, 0))[1], counts.get('shot', (0, 0))[0]))
    return '; '.join(parts) if parts else 'no actor to trace across'


def parts_text(comp):
    f = comp.get('fields') or {}
    p = comp.get('parts') or {}
    lst = p.get('list') if isinstance(p, dict) else None
    summary = ''
    if isinstance(lst, list):
        def setof(key):
            return sorted(set(str(x.get(key)) for x in lst))
        summary = 'components %s (%s effect parts skipped): enabled %s, profiles %s, vis-response %s, shot-response %s' % (
            p.get('count'), p.get('skipped'), setof('enabled'), setof('profile'), setof('vis-response'), setof('shot-response'))
    elif isinstance(p, dict) and p.get('error'):
        summary = p['error']
    machines = comp.get('machines') or []
    return '%s#%s: %s; fields %s; machines %s' % (comp.get('actor'), comp.get('n'), summary,
                                                 json.dumps(f, ensure_ascii=False), machines)


def geometry_text(comp, eye, dummy):
    """Parts with a radius or bounds against the eye and the dummy's centre (as spheres: INFERRED)."""
    p = comp.get('parts') or {}
    res = []
    for x in (p.get('list') if isinstance(p, dict) else None) or []:
        b = x.get('bounds')
        if not (isinstance(b, list) and len(b) == 3 and isinstance(b[0], list)):
            continue
        if x.get('enabled') in (0, '0'):
            continue
        r = x.get('radius') if isinstance(x.get('radius'), (int, float)) else b[2]
        if not isinstance(r, (int, float)):
            continue
        de, dd = dist(b[0], eye), dist(b[0], dummy)
        name = re.sub(r'^\[([^ ]+).*$', r'\1', str(x.get('name')))
        res.append('%s r %s%s: eye %s cm from its centre (%s), dummy %s cm (%s)' % (
            name, r, ' (sphere)' if 'radius' in x else ' (bounds)', None if de is None else round(de),
            'inside' if de is not None and de <= r else 'outside', None if dd is None else round(dd),
            'inside' if dd is not None and dd <= r else 'outside'))
    return '%s#%s: %s' % (comp.get('actor'), comp.get('n'), '; '.join(res) if res else 'no part with a radius or bounds')


SHOT_AFTER_MS = 710


def dead_reading(d):
    """A dummy reading of the probe (dummyState) that shows the use's dummy dead or another dummy answering."""
    if not isinstance(d, dict):
        return False
    h = d.get('health')
    # The probe's own rule (slow(): health 0 or less, another dummy, or no dummy at all).
    return (d.get('same') is False or d.get('error') == 'ERROR: no dummy' or
            (isinstance(h, (int, float)) and not isinstance(h, bool) and h <= 0))


def shot_text(s, died):
    if not isinstance(s, dict):
        return None, 'not recorded'
    if s.get('skipped'):
        return 'MISSING', 'skipped: %s' % s['skipped']
    if 'dummy-after' not in s:
        return 'MISSING', 'no reading after the shot (in hand %s)' % s.get('in-hand')
    b, a = s.get('dummy-before') or {}, s.get('dummy-after') or {}
    fac = s.get('facing') or {}
    tgt = s.get('target')
    val = '%sdummy %s/%s -> %s/%s; trace first %s; facing yaw-off %s aim-off %s; actors %s -> %s' % (
        'target %s#%s %s at %s (%s%s cm off the line); ' % (
            tgt.get('actor'), tgt.get('n'), tgt.get('part'), tgt.get('at'),
            '%s, blocks shots %s; ' % (tgt.get('point'), tgt.get('blocks-shot')) if 'point' in tgt else '',
            tgt.get('off-line-cm')) if isinstance(tgt, dict) else '',
        b.get('health'), b.get('armour'), a.get('health'), a.get('armour'), hit_text(s.get('trace')),
        fac.get('yaw-off'), fac.get('aim-off'), s.get('actors-before'), s.get('actors-after'))
    fired = s.get('fired-ms')
    # Checker, 2026-12-10: the after-reading is taken 710 ms after the press (probe: press at +300, reading at +1010),
    # not 650; and a reading that itself shows a dead or another dummy is void whatever the sampled death time says.
    if died is not None and isinstance(fired, (int, float)) and fired + SHOT_AFTER_MS >= died:
        return 'INVALID', val + ' (the dummy died at %s ms, before this shot was read)' % died
    if dead_reading(a) or dead_reading(b):
        return 'INVALID', val + ' (the shot\'s own dummy reading shows a dead dummy or another dummy)'
    if fac.get('valid') is not True:
        return 'INVALID', val
    if has_err([b, a, s.get('trace')]):
        return 'ERROR', val
    return 'ok', val


def flight_summaries(rec):
    by = collections.OrderedDict()
    for p in rec.get('projectiles') or []:
        if isinstance(p, dict):
            by.setdefault(p.get('cls') or '?', []).append(p)
    result = []
    for cls, ps in by.items():
        first_s, after, early_rows, early_within, unread = [], [], 0, 0, 0
        for p in ps:
            first = p.get('first') or 0
            for r in p.get('rows') or []:
                if not (isinstance(r, list) and len(r) >= 3 and isinstance(r[0], (int, float))):
                    continue
                d = dist(r[1], r[2])
                age = r[0] - first
                if d is None:
                    unread += 1
                if age <= 500:
                    early_rows += 1
                    if d is not None and d <= 1:
                        early_within += 1
                if d is None:
                    continue
                (first_s if age <= 1000 else after).append(d)
        result.append({'cls': cls, 'objects': len(ps), 'first-second': round(max(first_s)) if first_s else None,
                       'after': round(max(after)) if after else None, 'early-rows': early_rows,
                       'early-within': early_within, 'unread': unread,
                       'pass': early_rows > 0 and early_within == early_rows})
    return result


def flight_text(s):
    return ('%s x%d: actor-to-simulation max %s cm in 0-1000 ms, %s cm after 1000 ms; within 1 unit in %d of %d '
            'rows of 0-500 ms (%s)%s') % (
        s['cls'], s['objects'], s['first-second'], s['after'], s['early-within'], s['early-rows'],
        'all' if s['pass'] else 'NOT all', '; %d rows without a simulated place' % s['unread'] if s['unread'] else '')


def leftover_hits(rec):
    base = (rec.get('baseline') or {}).get('traces')
    if not isinstance(base, dict):
        return []
    alive = {}
    for x in rec.get('leftovers') or []:
        if isinstance(x, dict) and x.get('alive') is True:
            alive.setdefault(x.get('cls'), x.get('use'))
    found = []
    for key in TRACE_KEYS:
        h = first_hit(base, key)
        if not isinstance(h, dict) or str(h.get('actor')).startswith(DUMMY_CLASS) or h.get('target') is True:
            continue
        if h.get('leftover') is True:
            found.append('%s first meets %s, left by %s' % (key, h.get('actor'), alive.get(h.get('actor'), 'an earlier use')))
        elif 'leftover' not in h and h.get('actor') in alive:
            found.append('%s first meets %s, a class an earlier use (%s) left standing' % (key, h.get('actor'), alive[h.get('actor')]))
    return found


def placement_text(rec):
    """Where the use's own actor first stands on the forward lines, against the dummy's centre."""
    res = []
    for m in rec.get('moments') or []:
        t = m.get('traces') if isinstance(m, dict) else None
        if not isinstance(t, dict):
            continue
        for key in ('vis-forward', 'shot-forward'):
            h = t.get(key)
            if isinstance(h, dict) and h.get('own') is True and isinstance(h.get('distance'), (int, float)) and isinstance(t.get('dummy-cm'), (int, float)):
                res.append('%s ms %s: own %s at %s cm, the dummy\'s centre at %s cm (%s)' % (
                    m.get('at'), key, h.get('actor'), h.get('distance'), t.get('dummy-cm'),
                    '%d cm before it' % (t['dummy-cm'] - h['distance']) if h['distance'] < t['dummy-cm']
                    else '%d cm beyond it' % (h['distance'] - t['dummy-cm'])))
    return '; '.join(res) if res else 'no own actor is the first thing met on a forward line at any moment'


# ---------- one use ----------
def read_use(key, rec, sched, fresh_reply=None):
    A = key
    if sched is None:
        out('MISSING', A, 'scheduled', 'no use-%s reply' % key)
    elif sched.get('scheduled') is True:
        out('ok', A, 'scheduled', 'serial %s, stage wait %s s' % (sched.get('serial'), sched.get('stage-wait-s')))
    else:
        out('ERROR', A, 'scheduled', sched.get('error') or sched)
    if isinstance(fresh_reply, dict) and fresh_reply.get('error'):
        out('ERROR', A, 'fresh-dummy-stage', fresh_reply['error'])
    if rec is None:
        out('MISSING', A, 'record', 'no page of a record for this use')
        return
    if '_unreadable' in rec:
        out('ERROR', A, 'record', 'the record\'s pages arrived but cannot be read: %s' % rec['_unreadable'])
        for d in rec.get('_damage') or []:
            out('ERROR', A, 'record-damaged', d)
        return
    damage = rec.get('_damage') or []
    if damage:
        for d in damage:
            out('ERROR', A, 'record-damaged', d)
        out('..', A, 'record', 'read from %s pages with the damage above: every piece that parsed is read below' % rec.get('_pages'))
    else:
        out('ok', A, 'record', '%s pages, every page as packed' % rec.get('_pages'))
    if rec.get('error'):
        out('ERROR', A, 'record-error', rec['error'])
    cfg = rec.get('config') or {}
    out('..', A, 'table', cfg)
    end = rec.get('end') or {}
    out('ok' if end.get('why') == 'window-end' else 'ERROR', A, 'end', '%s at %s ms' % (end.get('why'), end.get('ms')))
    out('ok' if rec.get('valid') is True else 'INVALID', A, 'valid',
        'valid' if rec.get('valid') is True else 'invalid: %s' % rec.get('invalid-why'))
    need = cfg.get('need') or 0
    fd = rec.get('fresh-dummy')
    if isinstance(fd, dict):
        good = fd.get('why') in ('not-needed', 'replaced') and not fd.get('still-held')
        out('ok' if good else 'ERROR', A, 'fresh-dummy', '%s: health and armour %s -> %s, %s shots, died %s ms, replaced %s ms '
            '(need %s, full %s)%s' % (fd.get('why'), fd.get('health-before'), fd.get('health-after'), fd.get('shots'),
                                     fd.get('died-ms'), fd.get('replaced-ms'), fd.get('need'), fd.get('full'),
                                     '; errors %s' % fd.get('errors') if fd.get('errors') else ''))
    elif need or cfg.get('fresh'):
        out('MISSING', A, 'fresh-dummy', 'no fresh-dummy step ran before this use (its shots need %s, full health %s)' % (need, cfg.get('fresh')))
    k = rec.get('dummy-at-k')
    if isinstance(k, dict):
        out('ok', A, 'dummy-at-start', 'health and armour %s; the use\'s shots need more than %s%s' % (
            k.get('health-and-armour'), k.get('need'), '; a damage reading: full (%s) needed' % k.get('full') if k.get('needs-full') else ''))
    lw = rec.get('left-wait')
    if isinstance(lw, dict):
        out('..', A, 'left-wait', 'waited %s ms for what use serial %s left: gone %s; still standing %s' % (
            lw.get('waited'), lw.get('previous-serial'), lw.get('gone'), lw.get('still-standing')))
    died = rec.get('dummy-died')
    # Checker, 2026-12-10: the probe dates a death by its 100 ms health sample, while each moment reads the dummy on its
    # own timer; a moment whose own dummy reading shows the death is the death's latest possible time. And when the
    # dummy-died piece itself was lost to damage, the moments' own readings are all there is.
    if 'dummy-died' not in rec:
        out('ERROR', A, 'dummy-died', 'the field is lost: readings are judged by their own dummy reading only')
    for m in rec.get('moments') or []:
        if isinstance(m, dict) and isinstance(m.get('ms'), (int, float)) and dead_reading(m.get('dummy')):
            if died is None or m['ms'] < died:
                out('..', A, 'dummy-died-seen', 'the moment at %s ms (run %s ms) reads a dead or another dummy, before the '
                    'sampled death time %s' % (m.get('at'), m['ms'], died))
                died = m['ms']
            break
    if died is not None:
        out('..', A, 'dummy-died', 'the dummy of this use died (or another dummy answered) at %s ms of the run: the readings '
            'after it are marked one by one; those before it stand' % died)
    if rec.get('dummy-replaced') is not None:
        out('..', A, 'dummy-replaced', 'a new dummy appeared at %s ms of the run' % rec['dummy-replaced'])
    kit = rec.get('kit')
    if not isinstance(kit, dict):
        out('MISSING', A, 'kit', 'no kit reading')
    else:
        want = SPONSOR.get(KIT_OF.get(key, ''), None)
        sponsor = kit.get('player-sponsor')
        sponsor_ok = want is None or (isinstance(sponsor, str) and want in sponsor)
        charge_ok = isinstance(kit.get('count'), (int, float)) and not isinstance(kit.get('count'), bool) and kit['count'] >= 1
        good = kit.get('match') is True and kit.get('complete') is True and sponsor_ok and charge_ok
        out('ok' if good else 'INVALID', A, 'kit',
            'slot item %s (expected %s), complete %s, sponsor %s (asked %s), charge %s (at least 1 needed)' % (
                kit.get('slot-item'), rec.get('item-expected'), kit.get('complete'), sponsor,
                'Sponsor_' + want if want else 'not known for this use', kit.get('count')))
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
        val = 'yaw-off %s, aim-off %s, dummy-off %s, pitch %s, control-yaw-off %s, %s cm' % (
            f.get('yaw-off'), f.get('aim-off'), f.get('dummy-off'), f.get('pitch'), f.get('control-yaw-off'), f.get('dummy-cm'))
        if f.get('error'):
            out('ERROR', A, which, f['error'])
        elif is_err(f.get('control-yaw-off')):
            out('ERROR', A, which, val)
        else:
            out('ok' if f.get('valid') is True else 'INVALID', A, which, val)
    if cfg.get('left') is True:
        h = rec.get('in-hand-at-use')
        if not isinstance(h, dict):
            out('INVALID', A, 'in-hand-at-use', 'not read at the left press: what Fire went to is not known')
        elif is_err(h.get('item')):
            out('ERROR', A, 'in-hand-at-use', h.get('item'))
        else:
            out('ok' if h.get('match') is True else 'INVALID', A, 'in-hand-at-use',
                '%s at %s ms (expected %s; the slot item: %s)%s' % (
                    h.get('item'), h.get('ms'), rec.get('item-expected'), h.get('is-slot-item'),
                    '' if h.get('match') is True else ': Fire went to this item, so a hit on the dummy is not the ability\'s'))
    elif cfg.get('left') is False:
        out('..', A, 'in-hand-at-use', 'used on the slot key alone; no left press')
    held = end.get('still-held')
    presses = [s[1] for s in rec.get('steps') or [] if isinstance(s, list) and len(s) == 2 and
               str(s[1]).startswith(('press ', 'release '))]
    out('ok' if held == [] else 'ERROR', A, 'presses', 'still held %s; %s' % (held, ', '.join(presses)))
    states = rec.get('ability-states') or []
    out('ok' if states else 'null', A, 'ability-states',
        ' > '.join('%s %s@%s' % (s[1], s[2], s[0]) for s in states if isinstance(s, list) and len(s) >= 3) or
        'no state machine of the ability seen (or no ability instance)')
    cb, ce = rec.get('count-before'), rec.get('count-end')
    out('ERROR' if has_err([cb, ce]) else 'ok', A, 'charges', '%s -> %s; changes %s; at the moments %s' % (
        cb, ce, rec.get('count-changes'), [m.get('count') for m in rec.get('moments') or [] if isinstance(m, dict)]))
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
        val = ('%s first %s ms, gone %s, exploded %s at %s; rows %d%s; actor-to-simulation max %s cm in 0-500 ms, %s cm in '
               'all; collision-to-actor max %s cm; simulation readable %s; life-span %s') % (
            p.get('cls'), first, p.get('gone'), p.get('exploded-at'), p.get('exploded-place'), len(rows),
            ' (capped at %s)' % p['rows-cap'] if p.get('rows-cap') else '', mx(early),
            mx(every), mx(coll), p.get('simulation-readable'), p.get('life-span'))
        out('ERROR' if has_err(rows[:5]) or p.get('simulation-readable') is not True else 'ok', A, 'projectile', val)
    for s in flight_summaries(rec):
        out('ok' if s['early-rows'] and not s['unread'] else 'ERROR', A, 'flight-summary', flight_text(s))
    if rec.get('projectiles-dropped'):
        out('..', A, 'projectiles-not-rowed', rec['projectiles-dropped'])
    if key != 'pulsefinder':
        waves = [p for p in rec.get('projectiles') or [] if isinstance(p, dict) and p.get('cls') == PULSE_WAVE]
        dropped = [d for d in rec.get('projectiles-dropped') or [] if isinstance(d, list) and d and d[0] == PULSE_WAVE]
        if waves or dropped:
            out('INVALID', A, 'pulsefinder-carry-over', '%d wave(s) of Pulsefinder (%s) were taken for this use\'s own' % (
                len(waves) + sum(d[1] for d in dropped if len(d) > 1), PULSE_WAVE))
    if key == 'pulsefinder' or any(isinstance(c, list) and len(c) >= 4 and 'Detected' in str(c[3]) for c in rec.get('tag-changes') or []):
        read_detected(A, rec)
    base = rec.get('baseline') or {}
    if not base:
        out('MISSING', A, 'traces-before', 'not read')
    else:
        out('ERROR' if has_err(base.get('traces')) else 'ok', A, 'traces-before', traces_text(base.get('traces')))
        bd0 = base.get('dummy') or {}
        out('ERROR' if has_err(bd0) else 'ok', A, 'dummy-pose-before', 'at %s head %s yaw %s capsule %s mesh %s' % (
            bd0.get('at'), bd0.get('head'), bd0.get('yaw'), bd0.get('capsule'), bd0.get('mesh')))
    if rec.get('leftovers'):
        hits = leftover_hits(rec)
        out('INVALID' if hits else 'ok', A, 'leftover-in-the-way', '; '.join(hits) if hits else
            'no trace before the use first meets an actor an earlier use left standing')
    if cfg.get('kind') == 'wall':
        t = base.get('traces') if isinstance(base.get('traces'), dict) else {}
        sight = t.get('sight-body-to-dummy')
        if isinstance(sight, dict) and sight.get('seen') is True:
            out('ok', A, 'wall-comparison', 'before the use the body\'s sight test sees the dummy, so a wall can be judged by it')
        else:
            out('INVALID', A, 'wall-comparison', 'void: before the use the body\'s sight test does not see the dummy (%s)' % (
                'first meets %s' % hit_text(sight.get('first')) if isinstance(sight, dict) else sight if sight is not None else 'not read'))
        out('..', A, 'placement', placement_text(rec))
    moments = rec.get('moments') or []
    want = cfg.get('moments') or []
    if len(moments) < len(want):
        out('MISSING', A, 'moments', '%d of %d moments recorded' % (len(moments), len(want)))
    aim = rec.get('aim') or {}
    for m in moments:
        tag = 'at %s ms' % m.get('at')
        after = died is not None and isinstance(m.get('ms'), (int, float)) and m['ms'] >= died
        void = ' (AFTER THE DUMMY DIED at %s ms: of another dummy or none)' % died if after else ''

        def mk(bad, good='ok'):
            return 'INVALID' if after else ('ERROR' if bad else good)
        out(mk(has_err(m.get('traces'))), A, 'traces ' + tag, traces_text(m.get('traces')) + void)
        fac = m.get('facing') or {}
        out('..', A, 'view ' + tag, 'yaw-off %s aim-off %s control-yaw-off %s' % (fac.get('yaw-off'), fac.get('aim-off'), fac.get('control-yaw-off')))
        out('ok', A, 'actors ' + tag, m.get('actors'))
        if cfg.get('kind') == 'wall':
            cross = m.get('cross')
            if is_trimmed(cross):
                out('MISSING', A, 'across ' + tag, 'thinned away to fit the record into four pages (trimmed level %s)' % rec.get('trimmed'))
            elif cross is None and 'cross' not in m:
                out('MISSING', A, 'across ' + tag, 'not in the record (lost or not read)')
            else:
                out('ERROR' if has_err(cross) else 'ok', A, 'across ' + tag, cross_text(cross))
            comps = m.get('components')
            if is_trimmed(comps):
                out('MISSING', A, 'parts ' + tag, 'thinned away to fit the record into four pages (trimmed level %s)' % rec.get('trimmed'))
            elif not comps:
                out('null', A, 'parts ' + tag, 'no wall actor standing to read')
            else:
                for c in comps if isinstance(comps, list) else []:
                    out('ERROR' if has_err(c) else 'ok', A, 'parts ' + tag, parts_text(c))
                    out('..', A, 'geometry ' + tag, geometry_text(c, aim.get('eye'), aim.get('dummy-at')))
        d = m.get('dummy') or {}
        out(mk(has_err(d)), A, 'dummy ' + tag, '%s/%s tags %s; at %s head %s yaw %s capsule %s mesh %s%s' % (
            d.get('health'), d.get('armour'), d.get('tags'), d.get('at'), d.get('head'), d.get('yaw'), d.get('capsule'),
            d.get('mesh'), void))
    for which, label in (('control', 'control-shot'), ('shot', 'shot-shot'), ('section-shot', 'section-shot')):
        if (which != 'section-shot' and cfg.get('shot')) or (which == 'section-shot' and cfg.get('section')):
            mark, val = shot_text(rec.get(which), died)
            out(mark or 'MISSING', A, label, val)
    bd = (base.get('dummy') or {})
    ed = end.get('dummy') or {}
    added = [c[3] for c in rec.get('tag-changes') or [] if c[1] == 'dummy' and c[2] == '+']
    out('ERROR' if has_err([bd.get('health'), bd.get('armour'), ed.get('health'), ed.get('armour')]) else 'ok', A, 'dummy',
        '%s/%s -> %s/%s; changes %s; tags gained %s' % (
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
    if rec.get('too-large'):
        out('MISSING', A, 'too-large', 'pieces replaced by their size because one piece was too large: %s' % rec['too-large'])
    if rec.get('trimmed'):
        out('..', A, 'trimmed', 'rows thinned at level %s to fit four pages' % rec['trimmed'])
    if rec.get('leftovers'):
        out('..', A, 'leftovers', rec['leftovers'])


def read_detected(A, rec):
    u = (rec.get('times') or {}).get('t-use')
    rel = (lambda t: t - u) if isinstance(u, (int, float)) else (lambda t: t)
    changes = [c for c in rec.get('tag-changes') or [] if isinstance(c, list) and len(c) >= 4 and c[1] == 'dummy'
               and 'Detected' in str(c[3])]
    if changes:
        out('ok', A, 'detected-on-dummy', '; '.join('%s%s at %s ms' % (c[2], c[3], rel(c[0])) for c in changes) +
            ' (ms from the use; read every 100 ms)')
    else:
        out('null', A, 'detected-on-dummy', 'no Detected tag came on the dummy in the window')
    waves = [p for p in rec.get('projectiles') or [] if isinstance(p, dict) and p.get('cls') == PULSE_WAVE]
    dropped = sum(d[1] for d in rec.get('projectiles-dropped') or [] if isinstance(d, list) and len(d) > 1 and d[0] == PULSE_WAVE)
    if not waves:
        out('null', A, 'waves', 'no %s seen%s' % (PULSE_WAVE, ' (%d not rowed)' % dropped if dropped else ''))
        return
    parts = []
    for p in waves:
        ds = [dist(r[1], r[2]) for r in p.get('rows') or [] if isinstance(r, list) and len(r) >= 3]
        ds = [d for d in ds if d is not None]
        parts.append('%s ms: max %s cm' % (rel(p.get('first') or 0), round(max(ds)) if ds else None))
    out('ok', A, 'waves', '%d waves rowed%s; first seen and largest actor-to-simulation distance: %s' % (
        len(waves), ', %d more not rowed' % dropped if dropped else '', '; '.join(parts)))


# ---------- the session ----------
def read_session(logs, tag):
    transcript = os.path.join(logs, 'hands-off-%s.txt' % tag)
    ended_by_itself = False
    if f_exists(transcript):
        lines = f_read(transcript).splitlines()
        session, build = session_of(tag)
        start = [l for l in lines if re.search(r'session %s starting: build (\S+?),' % re.escape(tag), l)]
        if start:
            got = re.search(r'starting: build (\S+?),', start[-1]).group(1)
            if build is None:
                out('ok' if got == 'latest' else 'ERROR', 'session', 'build', '%s (asked: the newest completed build)' % got)
            else:
                out('ok' if got == 'v%d' % build else 'ERROR', 'session', 'build', '%s (asked: v%d)' % (got, build))
        else:
            out('MISSING', 'session', 'build', 'no starting line')
        launcher = os.path.join(logs, 'launcher-%s.txt' % tag)
        named = re.search(r'Spectre Merged: (?:newest completed|selected) build v(\d+)\.', f_read(launcher)) if f_exists(launcher) else None
        want = BASELINE_BUILD if build is None else build
        if named is None:
            out('MISSING', 'session', 'built from', 'logs/launcher-%s.txt names no build' % tag)
        else:
            out('ok' if int(named.group(1)) == want else 'INVALID', 'session', 'built from',
                'the launcher loaded v%s (%s v%d)' % (named.group(1), 'the baseline of the comparison is' if build is None
                                                       else 'asked:', want))
        end = [l for l in lines if re.search(r'session %s (completed|stopped)' % re.escape(tag), l)]
        if not end:
            out('ERROR', 'session', 'runner end', 'no end line')
        elif 'the game had already ended' in end[-1]:
            ended_by_itself = True
            out('ERROR', 'session', 'runner end', end[-1] + ' (the game ended before the stage list did)')
        else:
            out('ok' if 'completed' in end[-1] else 'ERROR', 'session', 'runner end', end[-1])
        exits = [l for l in lines if re.search(r'game exit code|no game process was ever seen|exit code unavailable', l)]
        if not exits:
            out('MISSING', 'session', 'game exit', 'no line')
        elif any('ENDED BY ITSELF' in l for l in exits):
            ended_by_itself = True
            out('ERROR', 'session', 'game exit', [l for l in exits if 'ENDED BY ITSELF' in l][-1])
        else:
            out('ok' if 'closed by this runner' in exits[-1] else 'ERROR', 'session', 'game exit', exits[-1])
        if ended_by_itself:
            out('ERROR', 'session', 'crash dump', 'the game ended by itself: run python tools/read-crash-dump.py latest '
                'before any cause is named')
        gates = [l for l in lines if 'gate result' in l]
        if not gates:
            out('MISSING', 'session', 'gate', 'no gate result line')
        for g in gates:
            m = re.search(r'gate result: (.*?); body swapped: .*?; (-?\d+|\?) cm from the dummy', g)
            if 'gate result: no result' in g:
                out('ERROR', 'session', 'gate', g + ' (the gate gave no result)')
            elif not m or m.group(2) == '?':
                out('ERROR', 'session', 'gate', g + ' (no distance from the dummy)')
            elif not re.search(r'gate result: arrived; body swapped: True;', g):
                out('ERROR', 'session', 'gate', g + ' (the body is not through the gate)')
            elif not (STAND_MIN_CM <= int(m.group(2)) <= STAND_MAX_CM):
                out('INVALID', 'session', 'gate', g + ' (the distance is outside %d to %d cm)' % (STAND_MIN_CM, STAND_MAX_CM))
            else:
                out('ok', 'session', 'gate', g)
        got = [l for l in lines if re.search(r'saved settings (unchanged|changed)|could not restore', l)]
        out('ok' if got and 'unchanged' in got[-1] and not any('could not restore' in l for l in got) else
            ('ERROR' if got else 'MISSING'), 'session', 'runner settings', got[-1] if got else 'no line')
        sound = [l for l in lines if re.search(r'sound recording', l)]
        if not sound:
            out('MISSING', 'session', 'sound', 'no sound recording line')
        elif any(re.search(r'no file was found|could not be moved|sound recordings: ', l) for l in sound):
            out('ERROR', 'session', 'sound', ' | '.join(sound[:3]))
        else:
            out('ok', 'session', 'sound', ' | '.join(sound[:3]))
    else:
        out('MISSING', 'session', 'transcript', transcript)
    series = os.path.join(logs, 'series-%s.txt' % tag)
    if f_exists(series):
        last = f_read(series).split('==== attempt started')[-1]
        if 'byte for byte as before' in last:
            out('ok', 'session', 'settings compare', 'saved settings files are byte for byte as before the run')
        elif 'DIFFER' in last:
            out('ERROR', 'session', 'settings compare', 'SAVED SETTINGS FILES DIFFER: see logs/%s-settings-*.txt' % tag)
        else:
            out('MISSING', 'session', 'settings compare', 'no comparison line in the last attempt')
    else:
        out('MISSING', 'session', 'series log', series)


def bridge_facts(logs, tag):
    path = os.path.join(logs, 'range-bridge-%s.txt' % tag)
    if not f_exists(path):
        return None
    lines = f_read(path).splitlines()
    f = {'lines': len(lines), 'installs': [], 'installed-classes': [], 'refused': [], 'selected': collections.Counter(),
         'selected-without-class': 0, 'declined': [], 'declined-count': collections.Counter()}
    for l in lines:
        m = re.search(r'Original projectile display initialization installed on (\d+) of (\d+) projectile classes', l)
        if m:
            f['installs'].append((int(m.group(1)), int(m.group(2))))
            continue
        m = re.search(r'Original projectile display initialization installed class=(\S+)', l)
        if m:
            f['installed-classes'].append(m.group(1))
            continue
        if re.search(r'projectile display initialization refused|Projectile display initialization rejected', l, re.I):
            f['refused'].append(l.strip()[:200])
            continue
        m = re.search(r'Original projectile display selected simulated state actor=\S+ movement=\S+ class=(\S+)', l)
        if m:
            f['selected'][m.group(1)] += 1
            continue
        if re.search(r'Original projectile display selected simulated state', l):
            f['selected-without-class'] += 1
            continue
        m = re.search(r'Original projectile display declined class=(\S+) actor=([0-9A-Fa-fx]+): (.*)$', l)
        if m:
            f['declined'].append((m.group(1), m.group(3).strip()))
            f['declined-count'][(m.group(1), m.group(3).strip())] += 1
    return f


def read_bridge(logs, tag):
    session, build = session_of(tag)
    f = bridge_facts(logs, tag)
    if f is None:
        out('MISSING', 'bridge', 'log of the run', 'logs/range-bridge-%s.txt is not there (the command copies it)' % tag)
        return
    out('..', 'bridge', 'log of the run', '%d lines in logs/range-bridge-%s.txt' % (f['lines'], tag))
    for n, total in f['installs']:
        out('ok' if n == total else 'ERROR', 'bridge', 'display install',
            'Original projectile display initialization installed on %d of %d projectile classes' % (n, total))
    if not f['installs']:
        if build is not None and build >= 81:
            out('ERROR', 'bridge', 'display install', 'no line "installed on N of N projectile classes": build v%d '
                'should print it (thrown-objects.patch)' % build)
        else:
            out('..', 'bridge', 'display install', 'no line "installed on N of N" (v68 prints none: it installs four '
                'classes by name)')
    out('..', 'bridge', 'installed by name', '%d "installed class=" lines: %s' % (
        len(f['installed-classes']), ', '.join(f['installed-classes'])))
    for r in f['refused']:
        out('ERROR', 'bridge', 'display refused', r)
    sel = ', '.join('%s x%d' % (c, n) for c, n in sorted(f['selected'].items()))
    out('..', 'bridge', 'selected per class', sel if sel else 'no "selected simulated state ... class=" line')
    out('..', 'bridge', 'selected, no class', '%d "selected simulated state" lines without a class (v68 names none)' %
        f['selected-without-class'])
    if f['declined']:
        for (c, why), n in sorted(f['declined-count'].items()):
            out('..', 'bridge', 'declined', 'class=%s x%d: %s' % (c, n, why))
    else:
        out('..', 'bridge', 'declined', 'no "declined class=" line')


def read_kits(files):
    asked = None
    for n, w, d, name in files['kit']:
        m = re.match(r'^kit-([a-z]+)$', w)
        if m:
            asked = m.group(1)
            if d.get('error'):
                out('ERROR', 'kit', 'request script %d' % n, d['error'])
            continue
        if w == 'restore':
            asked = 'restore'
            if d.get('error'):
                out('ERROR', 'kit', 'request script %d' % n, d['error'])
            continue
        if w != 'report':
            continue
        items = None
        try:
            items = [i.get('item-class') for i in (d.get('bodies') or [{}])[0].get('items') or []]
        except Exception:
            items = None
        sponsor, requested = d.get('player-sponsor'), d.get('requested')
        if asked is None:
            want_ok, want_text = False, 'no sponsor was asked before this report'
        elif asked == 'restore':
            want_ok = isinstance(requested, str) and requested == sponsor
            want_text = 'asked: the sponsor the session started with (%s)' % requested
        else:
            frag = SPONSOR.get(asked)
            want_ok = bool(frag) and isinstance(sponsor, str) and frag in sponsor and (
                requested is None or (isinstance(requested, str) and frag in requested))
            want_text = 'asked: kit-%s, Sponsor_%s' % (asked, frag)
        if d.get('error'):
            mark = 'ERROR'
        elif d.get('complete') is True and want_ok:
            mark = 'ok'
        else:
            mark = 'INVALID'
        out(mark, 'kit', 'report script %d' % n, '%s complete %s items %s; %s %s' % (
            sponsor, d.get('complete'), items, want_text, d.get('error') or ''))


def main(argv):
    global FULL, VFS
    logs = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logs')
    expect, args, compare = None, [], False
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--logs' and i + 1 < len(argv):
            logs = argv[i + 1]
            i += 1
        elif a == '--expect' and i + 1 < len(argv):
            expect = [x for x in argv[i + 1].split(',') if x]
            i += 1
        elif a == '--full':
            FULL = True
        elif a == '--compare':
            compare = True
        elif a == '--stdin-files':
            VFS = json.loads(sys.stdin.read())
        elif a.startswith('--'):
            print(__doc__)
            return 2
        else:
            args.append(a)
        i += 1
    if compare:
        if len(args) != 2:
            print(__doc__)
            return 2
        return main_compare(logs, args[0], args[1])
    if len(args) != 1:
        print(__doc__)
        return 2
    tag = args[0]
    session, build = session_of(tag)
    if expect is None:
        expect = SESSIONS.get(session)
    files = load(logs, tag)
    print('ability measuring, second round, tag %s (session %s, build %s), %d run files, %d kit files, logs %s' % (
        tag, session, 'v%d' % build if build else 'the newest completed', len(files['run']), len(files['kit']),
        'standard input' if VFS is not None else os.path.abspath(logs)))
    read_session(logs, tag)
    read_bridge(logs, tag)
    read_kits(files)
    sched, fresh, records, problems = records_of(files)
    for use, reading, why in problems:
        out('ERROR', use, reading, why)
    for key in expect or sorted(set(list(records) + list(sched))):
        print('')
        read_use(key, records.get(key), sched.get(key), fresh.get(key))
    print('')
    print('lines marked !!: %d' % COUNT['!!'])
    return 1 if COUNT['!!'] else 0


def main_compare(logs, a, b):
    sums, ok, order = {}, True, []
    for tag in (a, b):
        sched, fresh, records, problems = records_of(load(logs, tag))
        session, _ = session_of(tag)
        good = {u: r for u, r in records.items() if isinstance(r, dict) and '_unreadable' not in r}
        if not good:
            ok = False
        named = [u for u in good if isinstance(u, str)]
        uses = SESSIONS.get(session) or sorted(named)
        for use in uses + sorted(set(named) - set(uses)):
            rec = good.get(use)
            for s in flight_summaries(rec) if isinstance(rec, dict) else []:
                k = (use, s['cls'])
                if k not in order:
                    order.append(k)
                sums.setdefault(tag, {})[k] = s
        print('%s: %d records%s' % (tag, len(good), '' if good else ' (no records found)'))
    print('')
    print('Largest distance between a thrown object\'s actor and its simulated place, in cm (rows of the 20 ms timer).')
    print('%-16s | %-40s | %-44s | %s' % ('use', 'class', a, b))

    def cell(s):
        if s is None:
            return 'not seen'
        return 'x%d 0-1000 max %s, after %s, 0-500 within 1 %d/%d %s' % (
            s['objects'], s['first-second'], s['after'], s['early-within'], s['early-rows'], 'PASS' if s['pass'] else 'no')
    for use, cls in order:
        print('%-16s | %-40s | %-44s | %s' % (use, cls, cell(sums.get(a, {}).get((use, cls))), cell(sums.get(b, {}).get((use, cls)))))
    print('')
    for tag in (a, b):
        f = bridge_facts(logs, tag)
        if f is None:
            print('bridge %s: logs/range-bridge-%s.txt is not there' % (tag, tag))
            continue
        print('bridge %s: installs %s; "installed class=" %d; selected per class %s; selected without class %d; '
              'declined %s; refused %d' % (
                  tag, ['%d of %d' % x for x in f['installs']] or 'none', len(f['installed-classes']),
                  dict(sorted(f['selected'].items())) or 'none', f['selected-without-class'],
                  ['%s: %s x%d' % (c, w, n) for (c, w), n in sorted(f['declined-count'].items())] or 'none',
                  len(f['refused'])))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
