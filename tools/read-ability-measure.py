"""Read the result files of the ability measuring sessions (abil1a: the walls, abil1b: the thrown objects and
Pulsefinder), on the owner's build (tags abil1a, abil1b) and on a build named by number (tags abil1a-v81, abil1b-v81).
File-only: it reads files under logs/ and writes nothing.

usage: read-ability-measure.py <tag> [--logs DIR] [--expect a,b,...] [--full]
       read-ability-measure.py --compare <tagA> <tagB> [--logs DIR]

Reads logs/feel-<tag>-script-<n>-ability-measure-run-<word>.json and -ability-measure-kit-<word>.json (written by the
runner's 'script:' stage; mod/probe/ability-measure-run.js and ability-measure-kit.js), logs/hands-off-<tag>.txt,
logs/series-<tag>.txt and logs/range-bridge-<tag>.txt (the part of the bridge's log written during the run, cut out by
tools/pending/abilities/measure/run-<session>.cmd), and prints one line per ability and reading:

    mark | ability | reading | value

A use's record arrives in pages ('collect-1' to 'collect-4'): the pages of one use (same 'serial') are joined in page
order and read as one JSON record. Pages are grouped by the serial inside them, never by their place among the files.

Marks:  ok        the reading is there and holds a value (it says nothing about whether the ability works)
        null      the reading is there and the game answered "nothing" (for example no state machine found)
        ..        shown for the record, never counted (leftovers from earlier uses, the table of a use, bridge lines)
        INVALID   the use is not valid by the terms: the kit (item, sponsor, a charge of at least 1), the stand, the
                  dummy or the aim point more than 3 degrees off the view before or at the use, not the ability's item
                  in hand at the left press, a trace before the use that first meets an actor an earlier use left,
                  a wall whose 'before' sight test does not see the dummy (its comparison is void), a wave of
                  Pulsefinder taken for another use's own; a shot whose facing was off; the gate's distance from the
                  dummy outside 150 to 700 cm
        ERROR     the probe could not read it (an 'ERROR: ...' text), a use that did not end at its window, an input
                  left held, a picture not taken, a record that cannot be assembled, a session that did not end by
                  its stage list: a game that ended by itself, a gate with no result, a sound recording with no file
        MISSING   the file, the page or the reading is not there (also a reading thinned away to fit four pages)
Every INVALID, ERROR and MISSING line starts with '!!' and is counted; any one of them gives exit code 1.
--expect gives the abilities to look for (default: by session, abil1a the seven walls, abil1b the ten thrown objects and
Pulsefinder, in the order of the commands).
--full prints long values whole (otherwise cut at 400 characters).
--compare prints, for two tags (the same session on two builds), one line per use and thrown-object class with the
largest distance between the actor and its simulated place in the first second and afterwards, side by side, and the
bridge's projectile display lines of each. Exit code 0 when both tags have records, 1 otherwise.
"""
import collections
import glob
import json
import math
import os
import re
import sys

WALLS = ['prepared-wall', 'partition', 'vector-wall', 'smoke-shift', 'hyper-dome', 'hex-barrier', 'forcefield']
THROWN = ['patches', 'dazzler', 'recon-wing', 'glare-burst', 'pulsefinder', 'splinter-grenade', 'wave-scan',
          'arc-sentry', 'nano-sphere', 'meltdown', 'dead-zone']
SESSIONS = {'abil1a': WALLS, 'abil1b': THROWN}
# The sponsor asked for each ability (the kit words of mod/probe/ability-measure-kit.js) and each kit word's asset name.
KIT_OF = {'forcefield': 'monark', 'prepared-wall': 'monark', 'partition': 'ghostlink', 'vector-wall': 'vector',
          'smoke-shift': 'morrgen', 'hyper-dome': 'muu', 'hex-barrier': 'bloom', 'nano-sphere': 'vector',
          'patches': 'muu', 'dazzler': 'muu', 'recon-wing': 'umbra', 'glare-burst': 'umbra', 'pulsefinder': 'umbra',
          'splinter-grenade': 'pinnacle', 'meltdown': 'morrgen', 'dead-zone': 'ghostlink', 'wave-scan': 'ryker',
          'arc-sentry': 'ryker'}
SPONSOR = {'monark': 'Remnant', 'ghostlink': 'AugmentedReality', 'vector': 'Momentum', 'morrgen': 'AreaControl',
           'muu': 'Kit8', 'bloom': 'Guardian', 'umbra': 'Recon', 'ryker': 'Lookout', 'pinnacle': 'Soldier'}
PULSE_WAVE = 'GAP_Primary_Recon_Sensor_Projectile_C'
STAND_MIN_CM, STAND_MAX_CM = 150, 700
# The owner's build on the day these sessions were written: a tag without a build number is the comparison's baseline
# and must have been loaded from it (the transcript itself only says "latest").
BASELINE_BUILD = 68
DUMMY_CLASS = 'BP_Spectre_Bot_ShootingRange_Dummy_C'
TRACE_KEYS = ('sight-body-to-dummy', 'sight-dummy-to-body', 'vis-forward', 'vis-back', 'shot-forward', 'shot-back')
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


def session_of(tag):
    """abil1a-v81 -> (abil1a, 81); abil1a -> (abil1a, None)."""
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
    if not all(isinstance(x, (int, float)) for x in a + b):
        return None
    return math.sqrt(sum((a[i] - b[i]) ** 2 for i in range(3)))


def load(logs, tag):
    files = {'run': [], 'kit': []}
    pat = re.compile(r'^feel-%s-script-(\d+)-ability-measure-(run|kit)-(.+)\.json$' % re.escape(tag))
    for path in glob.glob(os.path.join(glob.escape(logs), 'feel-%s-script-*-ability-measure-*.json' % glob.escape(tag))):
        m = pat.match(os.path.basename(path))
        if not m:
            continue
        n, probe, word = int(m.group(1)), m.group(2), m.group(3)
        try:
            with open(path, encoding='utf-8') as f:
                data = json.load(f)
        except Exception as e:  # a reply that is not JSON
            data = {'error': 'ERROR: unreadable file: %s' % str(e)[:80]}
        if not isinstance(data, dict):
            data = {'error': 'ERROR: the reply is not an object'}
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


def records_of(files):
    """Returns (schedule replies by use, records by use, problems [(use, reading, why)])."""
    sched, pages, problems = {}, {}, []
    for n, w, d, name in files['run']:
        if w.startswith('use-'):
            sched[w[4:]] = d
        elif re.match(r'^collect-\d$', w):
            if d.get('serial') is None:
                problems.append(('collect', 'page without a use', d.get('error') or d))
            else:
                pages.setdefault(d['serial'], []).append(d)
    records = {}
    for serial, ps in pages.items():
        use = ps[0].get('use')
        rec, why = assemble(ps)
        if rec is None:
            problems.append((use or '?', 'record', 'serial %s: %s' % (serial, why)))
            records.setdefault(use, None)
            continue
        records[use] = rec
    return sched, records, problems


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


def flight_summaries(rec):
    """Per thrown-object class of one use: how far the actor was from its simulated place. One dict per class."""
    by = collections.OrderedDict()
    for p in rec.get('projectiles') or []:
        if not isinstance(p, dict):
            continue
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
    """The 'before' traces whose first hit is an actor an earlier use left standing."""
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
        if not isinstance(h, dict) or str(h.get('actor')).startswith(DUMMY_CLASS):
            continue
        if h.get('leftover') is True:
            found.append('%s first meets %s, left by %s' % (key, h.get('actor'), alive.get(h.get('actor'), 'an earlier use')))
        elif 'leftover' not in h and h.get('actor') in alive:
            # Records written before the probe gave 'leftover': judged by the class.
            found.append('%s first meets %s, a class an earlier use (%s) left standing' % (key, h.get('actor'), alive[h.get('actor')]))
    return found


def read_use(key, rec, sched, kind_of=None):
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
    replaced = rec.get('dummy-replaced')
    if replaced is not None:
        # The range puts a new dummy in the place of a killed one about 1.5 s after the kill (runs deathshow2, enemy1).
        if cfg.get('kind') == 'wall':
            out('INVALID', A, 'dummy-replaced', 'a new dummy appeared at %s ms of the run: the dummy was killed during this '
                'use, so the sight, trace and shot readings after that moment are of another dummy' % replaced)
        else:
            out('..', A, 'dummy-replaced', 'a new dummy appeared at %s ms of the run: the dummy was killed during this use; '
                'its health, armour and tags after that moment are those of the new dummy (the flight readings do not '
                'depend on the dummy)' % replaced)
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
        val = 'yaw-off %s, aim-off %s, dummy-off %s, pitch %s, camera-yaw-off %s, %s cm' % (
            f.get('yaw-off'), f.get('aim-off'), f.get('dummy-off'), f.get('pitch'), f.get('camera-yaw-off'),
            f.get('dummy-cm'))
        if f.get('error'):
            out('ERROR', A, which, f['error'])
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
    for s in flight_summaries(rec):
        out('ok' if s['early-rows'] and not s['unread'] else 'ERROR', A, 'flight-summary', flight_text(s))
    if rec.get('projectiles-dropped'):
        out('..', A, 'projectiles-not-rowed', rec['projectiles-dropped'])
    if key != 'pulsefinder':
        waves = [p for p in rec.get('projectiles') or [] if isinstance(p, dict) and p.get('cls') == PULSE_WAVE]
        dropped = [d for d in rec.get('projectiles-dropped') or [] if isinstance(d, list) and d and d[0] == PULSE_WAVE]
        if waves or dropped:
            out('INVALID', A, 'pulsefinder-carry-over', '%d wave(s) of Pulsefinder (%s) were taken for this use\'s own: the '
                'sensor of the earlier use was still running' % (len(waves) + sum(d[1] for d in dropped if len(d) > 1), PULSE_WAVE))
    if key == 'pulsefinder' or any(isinstance(c, list) and len(c) >= 4 and 'Detected' in str(c[3]) for c in rec.get('tag-changes') or []):
        read_detected(A, rec)
    base = rec.get('baseline') or {}
    if not base:
        out('MISSING', A, 'traces-before', 'not read')
    else:
        out('ERROR' if has_err(base.get('traces')) else 'ok', A, 'traces-before', traces_text(base.get('traces')))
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
            out('INVALID', A, 'wall-comparison', 'void: before the use the body\'s sight test does not see the dummy '
                '(%s), so what the wall changes cannot be read from it' % (
                    'first meets %s' % hit_text(sight.get('first')) if isinstance(sight, dict) else sight if sight is not None else 'not read'))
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
            cross = m.get('cross')
            if is_trimmed(cross):
                out('MISSING', A, 'across ' + tag, 'thinned away to fit the record into four pages (trimmed level %s)' % rec.get('trimmed'))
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
        out('..', A, 'trimmed', 'rows thinned at level %s to fit four pages (the first 40 rows of each projectile and '
            'the first 4 samples of each actor are always kept)' % rec['trimmed'])
    if rec.get('leftovers'):
        out('..', A, 'leftovers', rec['leftovers'])


def read_detected(A, rec):
    """Pulsefinder: the Detected tags on the dummy over time (ms from the use), and its waves."""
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


def read_session(logs, tag):
    transcript = os.path.join(logs, 'hands-off-%s.txt' % tag)
    ended_by_itself = False
    if os.path.exists(transcript):
        with open(transcript, encoding='utf-8', errors='replace') as f:
            lines = f.read().splitlines()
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
        # Which build the launcher loaded: the transcript says only "latest" for the owner's build.
        launcher = os.path.join(logs, 'launcher-%s.txt' % tag)
        named = None
        if os.path.exists(launcher):
            with open(launcher, encoding='utf-8', errors='replace') as f:
                named = re.search(r'Spectre Merged: (?:newest completed|selected) build v(\d+)\.', f.read())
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
                out('ERROR', 'session', 'gate', g + ' (the body is not through the gate: the gate did not arrive, or the '
                    'body was not swapped)')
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


def bridge_facts(logs, tag):
    """The projectile display lines of the part of the bridge's log written during the run, or None."""
    path = os.path.join(logs, 'range-bridge-%s.txt' % tag)
    if not os.path.exists(path):
        return None
    with open(path, encoding='utf-8', errors='replace') as f:
        lines = f.read().splitlines()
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
                'should print it (thrown-objects.patch); either another build ran or its install did not happen' % build)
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
    """Each kit report against the sponsor asked for by the stage before it."""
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
    global FULL
    logs = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'logs')
    expect = None
    args = []
    compare = False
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
    print('ability measuring, tag %s (session %s, build %s), %d run files, %d kit files, logs %s' % (
        tag, session, 'v%d' % build if build else 'the newest completed', len(files['run']), len(files['kit']),
        os.path.abspath(logs)))
    read_session(logs, tag)
    read_bridge(logs, tag)
    read_kits(files)
    sched, records, problems = records_of(files)
    for use, reading, why in problems:
        out('ERROR', use, reading, why)
    for key in expect or sorted(set(list(records) + list(sched))):
        print('')
        read_use(key, records.get(key), sched.get(key))
    print('')
    print('lines marked !!: %d' % COUNT['!!'])
    return 1 if COUNT['!!'] else 0


def main_compare(logs, a, b):
    """The flight summaries of two tags side by side, one line per use and class, and the bridge lines of each."""
    sums, ok = {}, True
    order = []
    for tag in (a, b):
        sched, records, problems = records_of(load(logs, tag))
        session, _ = session_of(tag)
        if not any(r for r in records.values()):
            ok = False
        named = [u for u in records if isinstance(u, str)]
        uses = SESSIONS.get(session) or sorted(named)
        for use in uses + sorted(set(named) - set(uses)):
            rec = records.get(use)
            for s in flight_summaries(rec) if isinstance(rec, dict) else []:
                k = (use, s['cls'])
                if k not in order:
                    order.append(k)
                sums.setdefault(tag, {})[k] = s
        print('%s: %d records%s' % (tag, sum(1 for r in records.values() if r), '' if records else ' (no records found)'))
    print('')
    print('Largest distance between a thrown object\'s actor and its simulated place, in cm (rows of the 20 ms timer).')
    print('"0-500 within 1": rows of the first 500 ms in which the actor is within 1 unit of its simulated place.')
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
