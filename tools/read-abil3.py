"""Read the result files of the class session abil3 (Pinnacle and Morrgen measured to the end, Monark's two open
points) and print the readings with a last ANSWER line. File-only: it reads files under logs/ and writes nothing.
Terms: tools/pending/abilities/abil3/terms.md (section 5 says what "complete" means; this reader applies it).

usage: read-abil3.py <tag> [--logs DIR] [--full] [--stdin-files]
       read-abil3.py --sound <wav>     the press marks of a recording (any session's): level before and after each

It uses the second round's reader (tools/read-ability-measure2.py) for everything that round already read (the record
pages, the session lines, the kits, the uses' common lines) and the sound reader (tools/read-sound-capture.py) for the
recording, and adds:
  - the stage ledger: every stage the command runs (tools/pending/abilities/abil3/make_abil3_cmd.py stage_names), each
    named in the transcript and answered; a stage missing, one that gave no reply, or a reply that holds an error is
    marked (MISSING or ERROR): a stage that threw or did not run is never counted as read;
  - the first stage's tries (mod/probe/abil3-forms.js): each read alone, ok or ERROR, and the trials that depend on it;
  - per trial the readings of terms section 4 (Splinter children at rest and exploding, the picture series, the
    Proxy actors; the flash windows; the hold and its release, the other body; the health series and the burning
    cue actors; the trap's path, slow window and end; the Siphon step's counts; the barrier at 6.5, 10 and 20 s; the
    underhand smoke, the general step's counts and the redeploy machine);
  - the room sound at each press mark of each use.
Marks as in the second round: ok, null, .. (shown, never counted); !! INVALID, !! ERROR, !! MISSING (counted).
Exit 0 only for ANSWER: COMPLETE; 1 otherwise; 2 for a usage error.
--stdin-files: the files come from one JSON object on standard input, {name: text}; a .wav is given as
'base64:<data>'. Used by tools/test-abil3.cjs, so that it writes no file.
"""
import base64
import importlib.util
import io
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


M = _load('read_ability_measure2', os.path.join(HERE, 'read-ability-measure2.py'))
GEN = _load('make_abil3_cmd', os.path.join(ROOT, 'tools', 'pending', 'abilities', 'abil3', 'make_abil3_cmd.py'))
M.RUN_PROBE = 'ability-measure3-run'
M.KIT_OF.update({'flash-front': 'pinnacle', 'flash-back': 'pinnacle', 'adrena-full': 'pinnacle', 'adrena-early': 'pinnacle',
                 'hidden-grasp': 'morrgen', 'siphon-wave': 'monark', 'smoke-underhand': 'morrgen'})
USES = [u for k, u in GEN.ORDER]
BAD = ('INVALID', 'ERROR', 'MISSING')
FIRST_BAD = []
_orig_out = M.out


def out(mark, ability, reading, value):
    if mark in BAD and len(FIRST_BAD) < 6:
        FIRST_BAD.append('%s %s %s' % (mark, ability, reading))
    _orig_out(mark, ability, reading, value)


M.out = out
# The trials each first-stage read serves (terms section 2).
DEPENDS_ON = {'other-body': ['adrena-full', 'adrena-early', 'siphon-wave', 'smoke-underhand'], 'redeploy': ['smoke-underhand'],
              'owner-hidden': ['splinter-grenade'], 'hidden-in-game': ['hidden-grasp'], 'capsule-radius': ['hidden-grasp'],
              'control-view': USES, 'report-hidden-grasp': ['hidden-grasp'], 'report-siphon-wave': ['siphon-wave'],
              'report-explosion-actors': ['smoke-underhand'], 'grenade-factory': ['smoke-underhand']}
SUB = 'SubProjectile'


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def windows(changes, side, pred):
    """[(start, end or None, tag)] of the tags on one side whose name satisfies pred, from the probe's tag changes."""
    on, res = {}, []
    for c in changes or []:
        if not (isinstance(c, list) and len(c) >= 4 and c[1] == side and pred(str(c[3]))):
            continue
        if c[2] == '+':
            on.setdefault(c[3], c[0])
        elif c[2] == '-' and c[3] in on:
            res.append((on.pop(c[3]), c[0], c[3]))
    for tag, start in on.items():
        res.append((start, None, tag))
    return sorted(res, key=lambda x: x[0])


def wtext(ws, zero=0):
    if not ws:
        return 'never'
    return '; '.join('%s from %s to %s ms (%s)' % (t, s - zero, 'the end' if e is None else e - zero,
                                                   'still on at the end' if e is None else '%d ms' % (e - s)) for s, e, t in ws)


def deltas(before, after):
    b = dict((p[0], p[1]) for p in (before or {}).get('values') or [] if isinstance(p, list) and len(p) == 2)
    a = dict((p[0], p[1]) for p in (after or {}).get('values') or [] if isinstance(p, list) and len(p) == 2)
    d = {}
    for k in a:
        if num(a[k]) and num(b.get(k)) and a[k] != b[k]:
            d[k] = a[k] - b[k]
        elif not num(a[k]) and k in b and a[k] != b[k]:
            d[k] = '%s -> %s' % (b[k], a[k])
    return d, b, a


def step_lines(A, rec, label):
    sb, sa = rec.get('step-before'), rec.get('step-after')
    if not isinstance(sb, dict) or not isinstance(sa, dict):
        out('MISSING', A, label, 'the step\'s report before (%s) or after (%s) the use is not in the record' % (type(sb).__name__, type(sa).__name__))
        return None
    if not sb.get('installed') or not sa.get('installed'):
        out('ERROR', A, label, 'the step is not installed (before %s, after %s)' % (sb.get('installed'), sa.get('installed')))
        return None
    if M.is_err(sb.get('values')) or M.is_err(sa.get('values')):
        out('ERROR', A, label, 'the report threw: %s / %s' % (sb.get('values'), sa.get('values')))
        return None
    d, b, a = deltas(sb, sa)
    out('ok', A, label, 'changed during the use: %s%s' % (json.dumps(d) if d else 'nothing',
                                                          '; grenade factory attempts %s -> %s' % (sb.get('factory'), sa.get('factory')) if 'factory' in sa else ''))
    return d, b, a


def other_lines(A, rec):
    ob = rec.get('other-body')
    if not isinstance(ob, dict):
        out('MISSING', A, 'other-body', 'not read')
        return
    b, e = ob.get('before') or {}, ob.get('end') or {}
    if b.get('error') or e.get('error') or M.has_err([b, e]):
        out('ERROR', A, 'other-body', 'before %s; end %s' % (b.get('error') or b, e.get('error') or e))
        return
    moved = M.dist(b.get('at'), e.get('at'))
    out('ok', A, 'other-body', '%s at %s -> %s (moved %s cm); %s cm from the body at the start, %s at the end; health %s -> %s' % (
        b.get('name'), b.get('at'), e.get('at'), None if moved is None else round(moved), b.get('from-body-cm'), e.get('from-body-cm'),
        b.get('health'), e.get('health')))
    for m, st in ob.get('moments') or []:
        out('..', A, 'other-body at %s ms' % m, '%s; tags %s' % (st.get('at') if isinstance(st, dict) else st, (st or {}).get('tags') if isinstance(st, dict) else None))
    u = (rec.get('times') or {}).get('t-use') or 0
    gained = [c for c in rec.get('tag-changes') or [] if isinstance(c, list) and len(c) >= 4 and c[1] == 'other']
    out('..', A, 'other-body tags', '; '.join('%s%s at %s ms' % (c[2], c[3], c[0] - u) for c in gained[:16]) or 'no change of its tags in the window')


def pictures_of(rec, prefix):
    return [p for p in rec.get('pictures') or [] if isinstance(p, list) and len(p) == 3 and str(p[1]).startswith(prefix)]


def read_splinter(A, rec):
    cf = rec.get('child-fields')
    if not isinstance(cf, dict):
        out('MISSING', A, 'child-fields', 'no Splinter child was seen, so its fields were not read')
    else:
        bad = M.has_err(cf)
        out('ERROR' if bad else 'ok', A, 'child-fields', 'ExplosionTimeAfterProjectileRest %s s, damage %s to %s, clamp %s cm, friendly fire %s '
            '(the script\'s defaults: 2.5 s, 30 to 20, 220 cm, false; bundle 68474-68480)' % (
                cf.get('rest-delay-s'), cf.get('max-damage'), cf.get('min-damage'), cf.get('clamp-cm'), cf.get('friendly-fire')))
    kids = [p for p in rec.get('projectiles') or [] if isinstance(p, dict) and SUB in str(p.get('cls'))]
    if not kids:
        out('MISSING', A, 'children', 'no %s in the record' % SUB)
    for i, p in enumerate(kids):
        f, r, x = p.get('first'), p.get('rest-at'), p.get('exploded-at')
        if num(r):
            rest = 'at rest %s at %s (%s ms after first), explosion %s' % (r, p.get('rest-place'), r - f if num(f) else None,
                                                                        '%s ms after rest' % (x - r) if num(x) else 'not in the window')
        else:
            rest = 'not at rest before it exploded' if num(x) else 'never at rest and never exploded in the window'
        out('ok', A, 'child %d' % i, 'first %s, exploded %s (%s ms after first); %s%s' % (
            f, x, x - f if num(x) and num(f) else None, rest, '; moved again at %s' % p['moved-after-rest'] if p.get('moved-after-rest') else ''))
    b = rec.get('burst')
    if not isinstance(b, dict):
        out('MISSING', A, 'picture-series', 'the series never started (no child seen)')
    else:
        pics = pictures_of(rec, 'burst ')
        taken = sum(1 for p in pics if p[2] is True)
        good = b.get('why') == 'one-second-after-the-last-explosion' and taken == len(pics) and pics
        out('ok' if good else ('ERROR' if taken != len(pics) or not pics else '..'), A, 'picture-series',
            'from %s to %s ms (%s), %s asked, %s taken; the last child explosion at %s' % (
                b.get('started'), b.get('stopped'), b.get('why'), len(pics), taken, b.get('last-explosion')))
    proxies = [t for t in rec.get('tracked') or [] if isinstance(t, dict) and not re.match(r'^(BP_|GC_|GAP_|TA_)', str(t.get('cls')))]
    if not proxies:
        out('null', A, 'proxy-actors', 'no actor outside the BP_, GC_, GAP_ and TA_ classes appeared')
    for t in proxies:
        out('ERROR' if M.has_err([t.get('owner'), t.get('hidden')]) else 'ok', A, 'proxy-actor', '%s#%s: %s; owner %s; hidden %s at first sight, %s at the end; first %s, gone %s; life-span %s' % (
            t.get('cls'), t.get('n'), t.get('name'), t.get('owner'), t.get('hidden'), t.get('hidden-end'), t.get('first'), t.get('gone'), t.get('life-span')))


def read_flash(A, rec):
    bm = rec.get('boom')
    aim = rec.get('aim') or {}
    if not isinstance(bm, dict):
        out('MISSING', A, 'explosion', 'no explosion of the use\'s grenade was read')
        return None
    D, P = aim.get('dummy-at'), bm.get('place')
    yaw = aim.get('dummy-yaw')
    # On the floor, so horizontally (the dummy's place is its centre, 88 cm above the floor).
    dcm = M.dist(D[:2] + [0], P[:2] + [0]) if isinstance(D, list) and isinstance(P, list) and len(D) == 3 and len(P) == 3 else None
    ang = None
    if isinstance(D, list) and isinstance(P, list) and num(yaw):
        to = math.degrees(math.atan2(P[1] - D[1], P[0] - D[0]))
        ang = round(abs(((to - yaw) + 540) % 360 - 180), 1)
    out('ok', A, 'explosion', '%s at %s ms at %s: %s cm from the dummy (horizontally), %s degrees off the dummy\'s facing (yaw %s; 0 = in front)' % (
        bm.get('cls'), bm.get('at'), P, None if dcm is None else round(dcm), ang, yaw))
    pics = pictures_of(rec, 'boom+')
    out('ok' if len(pics) == 3 and all(p[2] is True for p in pics) else 'ERROR', A, 'explosion-pictures',
        ', '.join('%s at +%s ms' % (p[1], p[0] - bm['at']) for p in pics) or 'none')
    res = {}
    for side in ('dummy', 'thrower'):
        ws = windows(rec.get('tag-changes'), side, lambda t: 'Flashed' in t)
        res[side] = ws
        out('ok', A, 'flashed-' + side, wtext(ws, bm['at']) + ' (ms after the explosion; tags read every 20 ms)')
    return {'cm': dcm, 'angle': ang, 'flash': res}


def read_hold(A, rec):
    h = rec.get('hold')
    if not isinstance(h, dict):
        out('MISSING', A, 'hold', 'no hold record')
        return
    t = h.get('pressed-ms')
    rel = lambda v: v - t if num(v) and num(t) else None
    want = {'full': ('machine-ended', 'limit'), 'early': ('one-second-after-heal', 'fallback-no-heal-read')}.get(h.get('mode'), ())
    by = h.get('released-by')
    # The first rule of the mode is the expected one; the second (the limit, or no heal read) is an outcome, shown;
    # a key the probe's rule never released (the end of the use let it go) is an error.
    if h.get('released-ms') is None or by not in want:
        mark = 'ERROR'
    else:
        mark = 'ok' if by == want[0] else '..'
    out(mark, A, 'hold', 'slot key held from %s ms; heal began %s ms after (by %s); released %s ms after the press (by %s)%s' % (
        t, rel(h.get('apply-ms')), h.get('apply-by'), rel(h.get('released-ms')), by or 'NOT by the probe\'s rule: at the end of the use',
        '; released %s ms after the heal began' % (h['released-ms'] - h['apply-ms']) if num(h.get('released-ms')) and num(h.get('apply-ms')) else ''))
    states = [s for s in rec.get('ability-states') or [] if isinstance(s, list) and len(s) >= 3]
    out('ok' if states else 'null', A, 'adrenaline-states', ' > '.join('%s@%s' % (s[2], rel(s[0])) for s in states) or 'no machine of the ability read')
    ws = windows(rec.get('tag-changes'), 'thrower', lambda g: 'Adrenaline' in g or 'Healing' in g or 'Walking' in g)
    out('ok', A, 'holder-tags', wtext(ws, t))
    cues = [x for x in rec.get('tracked') or [] if isinstance(x, dict) and 'Adrenaline' in str(x.get('cls'))]
    out('ok' if cues else 'null', A, 'cue-actors', '; '.join('%s first %s gone %s' % (c.get('cls'), rel(c.get('first')), rel(c.get('gone'))) for c in cues) or 'none seen')
    bt = (rec.get('baseline') or {}).get('thrower') or {}
    tags = bt.get('tags') or []
    if (num(bt.get('health')) and bt['health'] >= 100) or any('UnlimitedHealth' in str(g) for g in tags):
        out('..', A, 'heal', 'not measurable: the holder reads %s/%s at the start%s; no body below full health can be had without a change the '
            'terms exclude' % (bt.get('health'), bt.get('armour'), ' and carries Cheat.UnlimitedHealth' if any('UnlimitedHealth' in str(g) for g in tags) else ''))
    else:
        out('ok', A, 'heal', 'the holder %s at the start; changes %s' % (bt.get('health'), rec.get('thrower-changes')))
    m1 = [p for p in rec.get('pictures') or [] if isinstance(p, list) and p[1] == 'm1000']
    out('ok' if m1 and m1[0][2] is True else 'ERROR', A, 'picture-1s', 'taken' if m1 and m1[0][2] is True else 'not taken')
    other_lines(A, rec)


def read_meltdown(A, rec):
    u = (rec.get('times') or {}).get('t-use') or 0
    hp = rec.get('dummy-hp') or []
    if not hp:
        out('MISSING', A, 'health-series', 'no health read every tick')
    else:
        out('ok', A, 'health-series', '%d changes (ms from the use, health and armour, same dummy): %s' % (
            len(hp), ', '.join('%s:%s%s' % (r[0] - u, r[1], '' if r[2] == 1 else '(other)') for r in hp[:40])))
    ws = windows(rec.get('tag-changes'), 'dummy', lambda g: 'Burning' in g)
    out('ok', A, 'burning-on-dummy', wtext(ws, u) + ' (ms from the use)')
    tr = [t for t in rec.get('tracked') or [] if isinstance(t, dict)]
    puddle = [t for t in tr if 'AcidPuddle' in str(t.get('cls'))]
    burn = [t for t in tr if 'Burning' in str(t.get('cls'))]
    pg = puddle[0].get('gone') if puddle else None
    out('ok' if puddle else 'MISSING', A, 'puddle', '%s first %s gone %s (ms from the use)' % (
        puddle[0].get('cls'), puddle[0].get('first') - u, None if pg is None else pg - u) if puddle else 'no puddle seen')
    for b in burn:
        g = b.get('gone')
        out('ok', A, 'burning-cue', '%s#%s first %s, gone %s: %s' % (b.get('cls'), b.get('n'), b.get('first') - u, None if g is None else g - u,
            'still there at the end of the window' if g is None else '%d ms after the puddle went' % (g - pg) if num(pg) else 'the puddle never went in the window'))
    if not burn:
        out('null', A, 'burning-cue', 'no burning cue actor seen')


def read_grasp(A, rec):
    r = step_lines(A, rec, 'step-counts')
    u = (rec.get('times') or {}).get('t-use') or 0
    if r:
        d = r[0]
        occ, arr = d.get('entry-triggered', 0), d.get('check-overlap-true', 0) - d.get('entry-triggered', 0)
        path = 'our step\'s occupants check at the arming (entry-triggered +%s)' % occ if occ else ''
        if arr > 0:
            path += ('; ' if path else '') + 'the overlap event into the game\'s CheckOverlap (+%s)' % arr
        out('ok', A, 'trigger-path', path or 'no path triggered the trap (entry-triggered and check-overlap-true unchanged)')
    traps = []
    for m in rec.get('moments') or []:
        for t in (m.get('trap') or []) if isinstance(m, dict) else []:
            traps.append((m.get('at'), t))
            out('ERROR' if M.has_err(t) else 'ok', A, 'trap at %s ms' % m.get('at'), 'state %s, decal hidden %s visible %s, slow capsule %s (radius %s), trigger radius %s, '
                'mesh visible %s, health %s, life-span %s, %s cm from the dummy' % (
                    t.get('state'), t.get('decal-hidden'), t.get('decal-visible'), t.get('slow-capsule'), t.get('slow-radius'), t.get('trigger-radius'),
                    t.get('mesh-visible'), t.get('health'), t.get('life-span'), t.get('dummy-cm')))
    if not traps:
        out('MISSING', A, 'trap', 'no trap read at any moment')
    else:
        first = traps[0][1]
        if num(first.get('trigger-radius')) and num(first.get('dummy-cm')):
            out('..', A, 'dummy-entering', 'the dummy is static: it stood %s cm from the trap with a trigger radius of %s cm, so it was %s the trap when it armed; '
                'an entry by a moving enemy cannot be made here' % (first['dummy-cm'], first['trigger-radius'], 'inside' if first['dummy-cm'] <= first['trigger-radius'] else 'outside'))
    trap = [t for t in rec.get('tracked') or [] if isinstance(t, dict) and 'SlowTrap' in str(t.get('cls')) and not str(t.get('cls')).startswith('GAP_')]
    st = [s for s in rec.get('actor-states') or [] if isinstance(s, list) and len(s) >= 5 and 'SlowTrap' in str(s[1]) and not str(s[1]).startswith('GAP_')]
    trig = [s[0] for s in st if 'Triggered' in str(s[4])]
    for t in trap:
        g = t.get('gone')
        out('ok', A, 'trap-life', '%s first %s, gone %s (ms from the use); states %s; gone %s ms after Triggered (the script: 10 s, bundle 11882)' % (
            t.get('cls'), t.get('first') - u, None if g is None else g - u, ' > '.join('%s@%s' % (s[4], s[0] - u) for s in st) or 'none read',
            g - trig[0] if num(g) and trig else None))
    ws = windows(rec.get('tag-changes'), 'dummy', lambda g: 'Slow' in g)
    out('ok', A, 'slowed-on-dummy', wtext(ws, u) + ' (ms from the use; the script\'s DetonationDuration is 10 s)')


def read_siphon(A, rec):
    step_lines(A, rec, 'step-counts')
    bd = (rec.get('baseline') or {}).get('dummy') or {}
    ed = (rec.get('end') or {}).get('dummy') or {}
    out('ok', A, 'drain-on-dummy', '%s/%s -> %s/%s; changes %s (the script: min(20, health-1), bundle 31572-31625)' % (
        bd.get('health'), bd.get('armour'), ed.get('health'), ed.get('armour'), rec.get('dummy-changes')))
    other_lines(A, rec)


def read_forcefield(A, rec):
    u = (rec.get('times') or {}).get('t-use') or 0
    bar = [t for t in rec.get('tracked') or [] if isinstance(t, dict) and 'Barrier' in str(t.get('cls'))]
    for b in bar:
        g = b.get('gone')
        out('ok', A, 'barrier-life', '%s first %s, gone %s (ms from the use)' % (b.get('cls'), b.get('first') - u, 'not in the window (21 s)' if g is None else g - u))
    if not bar:
        out('MISSING', A, 'barrier-life', 'no barrier seen')
    for m in rec.get('moments') or []:
        if not isinstance(m, dict) or m.get('at') not in (6500, 10000, 20000):
            continue
        comps = m.get('components') or []
        seen = []
        for c in comps if isinstance(comps, list) else []:
            if 'Barrier' not in str(c.get('actor')):
                continue
            parts = (c.get('parts') or {}).get('list') or []
            seen.append('%s: visible %s, collision %s; hit-mesh %s' % (c.get('actor'), [p.get('visible') for p in parts],
                                                                    [p.get('enabled') for p in parts], (c.get('fields') or {}).get('hit-mesh')))
        pic = [p for p in rec.get('pictures') or [] if isinstance(p, list) and p[1] == 'm%s' % m.get('at')]
        out('ok' if pic and pic[0][2] is True else 'ERROR', A, 'barrier at %s ms' % m.get('at'), ('; '.join(seen) or 'no barrier part read') +
            ('; picture taken' if pic and pic[0][2] is True else '; NO picture'))


def read_smoke(A, rec):
    h = rec.get('in-hand-at-use')
    if not isinstance(h, dict):
        out('INVALID', A, 'in-hand-at-use', 'not read at the AltFire press')
    else:
        out('ok' if h.get('match') is True else 'INVALID', A, 'in-hand-at-use', '%s at %s ms (expected %s)' % (h.get('item'), h.get('ms'), rec.get('item-expected')))
    presses = [s[1] for s in rec.get('steps') or [] if isinstance(s, list) and len(s) == 2 and str(s[1]).startswith('press ')]
    out('ok' if 'press AltFire' in presses and 'press Fire' not in presses else 'ERROR', A, 'underhand-press', ', '.join(presses))
    cls = sorted(set(str(p.get('cls')) for p in rec.get('projectiles') or [] if isinstance(p, dict)))
    out('ok' if cls else 'MISSING', A, 'projectile-classes', ', '.join(cls) or 'no projectile seen')
    smoke = [t for t in rec.get('tracked') or [] if isinstance(t, dict) and 'VisionBlocker' in str(t.get('cls')) and not str(t.get('cls')).startswith('GAP_')]
    u = (rec.get('times') or {}).get('t-use') or 0
    out('ok' if smoke else 'null', A, 'smoke-actor', '; '.join('%s first %s gone %s' % (s.get('cls'), s.get('first') - u, None if s.get('gone') is None else s['gone'] - u) for s in smoke)
        or 'no smoke actor appeared')
    step_lines(A, rec, 'general-step-counts')
    rs = rec.get('redeploy-states') or []
    out('ok' if rs else 'MISSING', A, 'redeploy-machine', ' > '.join('%s(%s, %s)@%s' % (r[1], r[2], r[3], r[0] - u) for r in rs if isinstance(r, list) and len(r) >= 4) or 'not read')
    other_lines(A, rec)


EXTRA = {'splinter-grenade': read_splinter, 'flash-front': read_flash, 'flash-back': read_flash, 'adrena-full': read_hold,
         'adrena-early': read_hold, 'meltdown': read_meltdown, 'hidden-grasp': read_grasp, 'siphon-wave': read_siphon,
         'forcefield': read_forcefield, 'smoke-underhand': read_smoke}


# ---------- the stage ledger ----------
def replies(logs, tag):
    res = []
    for name in M.f_list(logs, 'feel-%s-script-*.json' % tag):
        m = re.match(r'^feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag), name)
        if not m:
            continue
        try:
            d = json.loads(M.f_read(os.path.join(logs, name)))
        except Exception as e:
            d = {'error': 'ERROR: unreadable reply file: %s' % str(e)[:80]}
        res.append((int(m.group(1)), m.group(2), d if isinstance(d, dict) else {'error': 'ERROR: the reply is not an object'}, name))
    return sorted(res)


def ledger(logs, tag):
    want = GEN.stage_names()
    transcript = os.path.join(logs, 'hands-off-%s.txt' % tag)
    if not M.f_exists(transcript):
        out('MISSING', 'stages', 'transcript', 'no transcript: no stage can be counted as run')
        return
    lines = M.f_read(transcript).splitlines()
    ran = []
    # Checker: the runner numbers a script stage's reply file by the count of script stages it sent
    # (tools/run-hands-off-session.ps1 341-343); an answered stage must have its file, or what it said is not read.
    files = dict(((n, word), name) for n, word, d, name in replies(logs, tag))
    sent = 0
    for i, l in enumerate(lines):
        m = re.search(r'\] stage: (\S+)', l)
        if not m:
            continue
        st = m.group(1)
        status = 'runner stage'
        if st.startswith('script:'):
            status = 'no answer line'
            for l2 in lines[i + 1:]:
                if re.search(r'\] stage: ', l2):
                    break
                if re.search(r'\] script mod/\S+ (\(\S*\) )?answered', l2):
                    status = 'answered'
                    break
                if re.search(r'\] script mod/\S+ (\(\S*\) )?gave no reply', l2):
                    status = 'gave no reply'
                    break
            if status in ('answered', 'gave no reply'):
                sent += 1
                parts = st.split(':')
                base = os.path.splitext(os.path.basename(parts[1]))[0] if len(parts) >= 2 else ''
                want_word = base + ('-' + parts[2] if len(parts) >= 3 and parts[2] else '')
                if status == 'answered' and (sent, want_word) not in files:
                    status = 'answered, but its reply file feel-%s-script-%d-%s.json is not there' % (tag, sent, want_word)
        ran.append((st, status))
    k = 0
    missing = 0
    for f, w in want:
        name = f if w is None else '%s %s' % (f, w or '(no word)')
        found = None
        while k < len(ran):
            st, status = ran[k]
            k += 1
            if w is None and st == f:
                found = status
                break
            if w is not None and st.startswith('script:'):
                parts = st.split(':')
                if len(parts) >= 3 and parts[1] == f and parts[2] == w:
                    found = status
                    break
        if found is None:
            missing += 1
            out('MISSING', 'stages', 'not run', name)
            k = len(ran)
        elif found not in ('answered', 'runner stage'):
            out('MISSING', 'stages', found, name + ' (not counted as read)')
    for n, word, d, fname in replies(logs, tag):
        if d.get('error'):
            out('ERROR', 'stages', 'threw (script %d)' % n, '%s: %s' % (word, str(d['error'])[:200]))
    out('ok' if not missing else 'MISSING', 'stages', 'ledger', '%d of %d stages of the command named in the transcript in order' % (len(want) - missing, len(want)))


def read_forms(logs, tag):
    got = [r for r in replies(logs, tag) if r[1] == 'abil3-forms-try']
    if not got:
        out('MISSING', 'forms', 'first-stage tries', 'no reply of mod/probe/abil3-forms.js (try)')
        return
    d = got[-1][2]
    if d.get('error'):
        out('ERROR', 'forms', 'first-stage tries', d['error'])
        return
    names = set()
    for f in d.get('forms') or []:
        if not (isinstance(f, list) and len(f) == 3):
            continue
        names.add(f[0])
        if f[1] == 'ok':
            out('ok', 'forms', f[0], f[2])
        else:
            out('ERROR', 'forms', f[0], '%s; the trials that depend on it: %s' % (f[2], ', '.join(DEPENDS_ON.get(f[0], []))))
    for k in DEPENDS_ON:
        if k not in names:
            out('MISSING', 'forms', k, 'not tried')


# ---------- sound ----------
def sound_table(wav_bytes):
    """The press marks of a recording: per use, per press, the loudest 10 ms before and after, the rise."""
    snd = _load('read_sound_capture', os.path.join(HERE, 'read-sound-capture.py'))
    if isinstance(wav_bytes, str):
        fmt, samples, markers = snd.read_wav(wav_bytes)
    else:
        # Bytes from standard input: the sound reader's own read_wav, given the bytes in place of the file (no file is written).
        snd.open = lambda path, mode='rb': io.BytesIO(wav_bytes)
        fmt, samples, markers = snd.read_wav('<standard input>')
    level = snd.envelope(samples, fmt['rate'])
    rows = []
    for at, text in markers:
        if not text.startswith('press '):
            continue
        b, a, first = snd.around_marker(level, at, 300)
        rows.append((round(at), text, round(b, 1), round(a, 1), round(a - b, 1), first))
    return fmt, len(samples) / fmt['rate'], markers, rows


def read_sound(logs, tag):
    stop = [r for r in replies(logs, tag) if r[1] == 'sound-capture-stop']
    name = 'smcapture-%s-%s.wav' % (re.sub(r'[^a-z0-9]', '', tag.lower()), GEN.SOUND)
    path = os.path.join(logs, name)
    if not M.f_exists(path):
        out('MISSING', 'sound', 'recording', '%s is not there: the sound was not read' % name)
        return
    if M.VFS is not None:
        raw = M.VFS[name]
        src = base64.b64decode(raw[len('base64:'):]) if raw.startswith('base64:') else raw.encode('latin1')
    else:
        src = path
    try:
        fmt, seconds, markers, rows = sound_table(src)
    except Exception as e:
        out('ERROR', 'sound', 'recording', '%s could not be read: %s' % (name, str(e)[:160]))
        return
    sent = []
    if stop and isinstance(stop[-1][2].get('marks'), list):
        sent = [m[1] for m in stop[-1][2]['marks'] if isinstance(m, list) and len(m) == 2 and str(m[1]).startswith('press ')]
    out('ok', 'sound', 'recording', '%s: %.1f s, %d markers, %d press marks (the capture\'s own list: %d press marks)' % (name, seconds, len(markers), len(rows), len(sent)))
    for use in USES:
        mine = [r for r in rows if r[1].endswith(' ' + use)]
        if not mine:
            out('MISSING', 'sound', use, 'no press mark of this use in the recording')
            continue
        for at, text, b, a, rise, first in mine:
            out('ok', 'sound', use, '%s at %s ms: before %s dBFS, after %s dBFS, rise %s dB, %s' % (
                text, at, b, a, rise, 'sound begins +%d ms' % first if first is not None else 'no rise'))


def read_series_hashes(logs, tag):
    series = os.path.join(logs, 'series-%s.txt' % tag)
    if not M.f_exists(series):
        return
    last = M.f_read(series).split('==== attempt started')[-1]
    for when in ('before', 'after'):
        if 'A FILE THIS SESSION DEPENDS ON CHANGED' in last and when == 'after':
            out('ERROR', 'session', 'files ' + when, 'a file this session depends on changed during the run')
        elif re.search(r'%s: the \d+ files this session depends on are as when the command was made' % when, last):
            out('ok', 'session', 'files ' + when, 'as when the command was made')
        else:
            out('MISSING', 'session', 'files ' + when, 'no line on the files %s the run' % when)


def read_pictures(logs, tag):
    got = [r for r in replies(logs, tag) if r[1] == 'screen-shot-state']
    if not got:
        out('MISSING', 'pictures', 'picture probe state', 'no reply of mod/probe/screen-shot.js (state)')
        return
    d = got[-1][2]
    bad = d.get('error') or d.get('failed') or d.get('errors')
    out('ERROR' if bad else 'ok', 'pictures', 'picture probe state', '%s asked, %s failed, errors %s, %s left' % (
        d.get('asked-count'), d.get('failed'), d.get('errors'), d.get('left')))


def picture_spacing(logs, tag, rec_list):
    """The burst pictures' file times (metadata only; the pictures are not opened)."""
    if M.VFS is not None:
        return
    shots = [r for r in replies(logs, tag) if r[1] == 'screen-shot-state']
    if not shots:
        return
    asked = shots[-1][2].get('asked') or []
    files = M.f_list(logs, 'shot-%s-*.png' % tag)
    if len(files) != len(asked) or shots[-1][2].get('asked-count') != len(asked):
        out('..', 'pictures', 'file times', '%d pictures asked, %d files: which file is which picture is not known' % (len(asked), len(files)))
        return
    idx = [i for i, a in enumerate(asked) if isinstance(a, list) and len(a) == 2 and str(a[1]).startswith('splinter-grenade burst')]
    times = [os.path.getmtime(os.path.join(logs, files[i])) * 1000 for i in idx]
    gaps = sorted(round(b - a) for a, b in zip(times, times[1:]))
    if gaps:
        out('..', 'pictures', 'burst file times', '%d files (shot-%s-%03d to -%03d); gaps between their write times: least %s ms, median %s ms, most %s ms' % (
            len(idx), tag, idx[0] + 1, idx[-1] + 1, gaps[0], gaps[len(gaps) // 2], gaps[-1]))


def main(argv):
    logs = os.path.join(ROOT, 'logs')
    args = []
    i = 0
    if argv and argv[0] == '--sound':
        if len(argv) != 2:
            print(__doc__)
            return 2
        fmt, seconds, markers, rows = sound_table(argv[1])
        print('%s: %.1f s, %d markers, %d press marks' % (argv[1], seconds, len(markers), len(rows)))
        # The use of each press: named in the mark (abil3), else the use of the last picture mark 'shot <use> <label>' at or
        # before it (the second round marked its presses without the use; its picture marks carry it).
        pics = [(at, t.split(' ')[1]) for at, t in markers if t.startswith('shot ') and len(t.split(' ')) >= 3]
        for r in rows:
            words = r[1].split(' ')
            use = words[2] if len(words) >= 3 else ([u for at, u in pics if at <= r[0] + 1] or ['?'])[-1]
            print('  %8d ms  %-16s %-26s before %6.1f  after %6.1f  rise %5.1f dB  %s' % (
                r[0], use, ' '.join(words[:2])[:26], r[2], r[3], r[4], 'sound begins +%d ms' % r[5] if r[5] is not None else 'no rise'))
        return 0
    while i < len(argv):
        a = argv[i]
        if a == '--logs' and i + 1 < len(argv):
            logs = argv[i + 1]
            i += 1
        elif a == '--full':
            M.FULL = True
        elif a == '--stdin-files':
            M.VFS = json.loads(sys.stdin.read())
        elif a.startswith('--'):
            print(__doc__)
            return 2
        else:
            args.append(a)
        i += 1
    if len(args) != 1:
        print(__doc__)
        return 2
    tag = args[0]
    files = M.load(logs, tag)
    print('class session abil3, tag %s, %d run files, %d kit files, logs %s' % (
        tag, len(files['run']), len(files['kit']), 'standard input' if M.VFS is not None else os.path.abspath(logs)))
    M.read_session(logs, tag)
    read_series_hashes(logs, tag)
    M.read_bridge(logs, tag)
    print('')
    ledger(logs, tag)
    print('')
    read_forms(logs, tag)
    print('')
    M.read_kits(files)
    sched, fresh, records, problems = M.records_of(files)
    for use, reading, why in problems:
        out('ERROR', use, reading, why)
    flashes = {}
    for key in USES:
        print('')
        rec = records.get(key)
        M.read_use(key, rec, sched.get(key), fresh.get(key))
        if isinstance(rec, dict) and '_unreadable' not in rec:
            r = EXTRA[key](key, rec)
            if key.startswith('flash-'):
                flashes[key] = r
    if flashes.get('flash-front') and flashes.get('flash-back'):
        f, b = flashes['flash-front'], flashes['flash-back']

        def dur(x, side):
            ws = x['flash'][side]
            return [(e - s) if e is not None else 'to the end' for s, e, t in ws] or 'none'
        print('')
        out('..', 'flash', 'front against back', 'front: %s cm, %s degrees, dummy %s, thrower %s; back: %s cm, %s degrees, dummy %s, thrower %s (ms)' % (
            None if f['cm'] is None else round(f['cm']), f['angle'], dur(f, 'dummy'), dur(f, 'thrower'),
            None if b['cm'] is None else round(b['cm']), b['angle'], dur(b, 'dummy'), dur(b, 'thrower')))
    print('')
    read_sound(logs, tag)
    read_pictures(logs, tag)
    picture_spacing(logs, tag, records)
    print('')
    bad = M.COUNT['!!']
    print('lines marked !!: %d' % bad)
    if bad == 0:
        print('ANSWER: COMPLETE by the terms: every stage ran and answered, and all %d trials were read; their outcomes are the lines above' % len(USES))
        return 0
    print('ANSWER: NOT COMPLETE: %d lines marked !! (first: %s)' % (bad, '; '.join(FIRST_BAD)))
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
