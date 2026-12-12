"""Reader of the session matchmove1 (tools/pending/match/move1/terms.md). File-only: it reads the session's files under
logs/ and prints one line per reading, a line marked '!!' for a reading the terms need that is missing or wrong, and a last
ANSWER line. Exit 0 only when the session is complete by the terms (the build v82 loaded, the map loaded, the round began,
every read and press was carried out and read) and no line is marked.

usage: python tools/read-matchmove1.py [tag] [--logs <folder>]
The stage list STAGES below is the one the command sends (-MatchStages); make_matchmove1_cmd.py takes it from here."""
import glob
import json
import math
import os
import re
import sys

M = 'script:mod/probe/match-move.js:'
SHOT = 'script:mod/probe/screen-shot.js:shot-'
STAGES = (
    ['script:mod/candidate/match-admission.js:admit', 'until:mod/probe/match-move.js:round4:170'] +
    # pass a: before anything (the control): reads, the side, the forward press, the shot, pictures before and after each
    [M + 'read-a1', 'wait:1', M + 'read-a2', M + 'side-a1',
     SHOT + 'a-before-press:1', M + 'press-a:3', M + 'result-press-a', SHOT + 'a-after-press:1', M + 'fire-a:2', M + 'result-fire-a', SHOT + 'a-after-fire:1'] +
    # the range's simulation start-up, without the role change
    ['bridge:recoverylocal', 'script:mod/candidate/match-input-focus.js', 'script:mod/candidate/match-native-local.js',
     'script:mod/candidate/match-input-preferences.js', 'bridge:localpresentation', 'bridge:restoreweapons'] +
    # pass b: the same reads and presses; the bots' places twice, ten seconds apart
    [M + 'read-b1', 'wait:1', M + 'read-b2',
     SHOT + 'b-before-press:1', M + 'press-b:3', M + 'result-press-b', SHOT + 'b-after-press:1', M + 'fire-b:2', M + 'result-fire-b', SHOT + 'b-after-fire:1',
     M + 'side-b1', 'wait:10', M + 'side-b2'] +
    # pass c: with the range's role change; then the role put back and read (pass d)
    ['script:mod/candidate/match-role.js:set', M + 'read-c1', 'wait:1', M + 'read-c2',
     SHOT + 'c-before-press:1', M + 'press-c:3', M + 'result-press-c', SHOT + 'c-after-press:1', M + 'fire-c:2', M + 'result-fire-c', SHOT + 'c-after-fire:1',
     'script:mod/candidate/match-role.js:undo', M + 'read-d1', 'wait:1', M + 'read-d2', M + 'side-d1'])
PASSES = ('a', 'b', 'c')
SHOTS = [s.split(':')[2][5:] for s in STAGES if s.startswith(SHOT)]
MOVE_CM = 50.0      # the least horizontal travel in the one-second press that counts as moved (a run is about 503 cm/s)
BOT_MOVE_CM = 50.0  # the least travel of any bot body between side-b1 and side-b2 that counts as the bots moving

lines = []
marked = []


def say(text, bad=False):
    lines.append(('!! ' if bad else '   ') + text)
    if bad:
        marked.append(text)


def load(path):
    try:
        with open(path, 'r', encoding='utf-8', errors='replace') as handle:
            return handle.read()
    except OSError:
        return None


def one(logs, tag, suffix):
    """The one reply file feel-<tag>-script-<n>-<suffix>.json, parsed; None (and a marked line) otherwise."""
    found = sorted(glob.glob(os.path.join(logs, 'feel-%s-script-*-%s.json' % (tag, suffix))))
    found = [f for f in found if re.match(r'^feel-%s-script-[0-9]+-%s\.json$' % (re.escape(tag), re.escape(suffix)), os.path.basename(f))]
    if len(found) != 1:
        say('%s: %d reply files (one is needed)' % (suffix, len(found)), True)
        return None
    try:
        return json.loads(load(found[0]))
    except (TypeError, ValueError):
        say('%s: the reply is not JSON' % suffix, True)
        return None


def place(value):
    try:
        v = json.loads(value) if isinstance(value, str) else value
        return [float(x) for x in v[:3]]
    except (TypeError, ValueError, IndexError):
        return None


def flat(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1]) if a and b else None


def yn(v):
    return 'Y' if v is True else ('N' if v is False else '?')


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def main():
    args = [a for a in sys.argv[1:]]
    logs = 'logs'
    if '--logs' in args:
        i = args.index('--logs')
        logs = args[i + 1]
        del args[i:i + 2]
    tag = args[0] if args else 'matchmove1'
    transcript = load(os.path.join(logs, 'hands-off-%s.txt' % tag))
    if transcript is None:
        say('no transcript logs/hands-off-%s.txt: the session did not run' % tag, True)
        return finish(None)
    first = transcript.splitlines()[0] if transcript.splitlines() else ''
    # 1. the build
    launcher = load(os.path.join(logs, 'launcher-%s.txt' % tag)) or ''
    bridge = load(os.path.join(logs, 'range-bridge-%s.txt' % tag)) or ''
    sel = re.findall(r'selected build v([0-9]+)', launcher)
    build_ok = 'build v82' in first and sel == ['82']
    say('build: the runner asked for %s; the launcher selected %s' % (re.search(r'build (v[0-9]+|latest)', first).group(1) if re.search(r'build (v[0-9]+|latest)', first) else '?',
                                                                      ', '.join('v' + s for s in sel) or 'nothing'), not build_ok)
    accepted = re.findall(r'Match world accepted=(\S+) package=(\S+)', bridge)
    say('bridge (v82 only writes this line): match world accepted %s' % ('; '.join('%s in %s' % a for a in accepted) or 'NEVER'),
        not any(a[0] == 'Greenbelt_P' for a in accepted))
    build_ok = build_ok and any(a[0] == 'Greenbelt_P' for a in accepted)
    # 2. the map
    ready = load(os.path.join(logs, 'feel-%s-match-ready.json' % tag)) or ''
    map_ok = 'match: the new world answered ready' in transcript and '"level":"Greenbelt_P"' in ready
    say('map: %s' % ('Greenbelt_P answered ready' if map_ok else 'Greenbelt_P did NOT answer ready'), not map_ok)
    # 3. admission and the round
    adm = one(logs, tag, 'match-admission-admit') if map_ok else None
    if adm is not None:
        ok = adm.get('admitted') is True and not adm.get('errors')
        say('admission (MinPlayers 6 -> 1): %s%s' % ('made, read back 1' if ok else 'NOT made', '' if ok else ': ' + '; '.join(adm.get('errors', []))[:200]), not ok)
    rnd = one(logs, tag, 'match-move-round4') if map_ok else None
    round_ok = bool(rnd and rnd.get('done') is True)
    if rnd is not None:
        say('round: round 0 combat (state 4) %s; state 3 first seen at %s ms, state 4 at %s ms of the probe' % ('reached' if round_ok else 'NOT reached', rnd.get('seen3'), rnd.get('seen4')), not round_ok)
    elif map_ok:
        say('round: no reply of the wait for round state 4', True)
    complete = build_ok and map_ok and round_ok
    stages_all = 'match stages: all run' in transcript
    late = re.search(r"match stages: '([^']+)' answered late", transcript)
    if complete:
        say('stages: %s' % ('all run' if stages_all else ('stopped late at ' + late.group(1) if late else 'NOT all run')), not stages_all)
        complete = complete and stages_all
    # 4. the bridge stages
    bridge_files = {}
    for name in sorted(glob.glob(os.path.join(logs, 'feel-%s-bridge-*.txt' % tag))):
        m = re.match(r'^feel-%s-bridge-([0-9]+)-([a-z]+)\.txt$' % re.escape(tag), os.path.basename(name))
        if m:
            bridge_files[m.group(2)] = load(name) or ''
    facts = {}
    if round_ok:
        for word, pattern, label in (('recoverylocal', r'Recovery configured=([01])', 'recoverylocal configured'),
                                     ('localpresentation', r'Local presentation groups=([0-9]+)', 'local presentation groups'),
                                     ('restoreweapons', r'Original weapon initialization (enabled) for local player', 'original weapon initialization')):
            text = bridge_files.get(word)
            if text is None:
                say('bridge %s: not sent (no file)' % word, True)
                complete = False
                continue
            m = re.search(pattern, text)
            facts[word] = m.group(1) if m else None
            extra = ''
            if word == 'recoverylocal':
                w = re.search(r'Recovery on the match world=(\S+) configured=([01])', text)
                why = re.search(r'Recovery configured=[01] candidate=[01] reason=(.*)', text)
                extra = '; on the match world %s' % (w.group(1) if w else 'NOT NAMED') + ('; reason: ' + why.group(1)[:120] if why and why.group(1).strip() else '')
            say('bridge %s (sent): %s %s%s' % (word, label, facts[word] if facts[word] else 'NOT in its log lines', extra))
        for step, key in (('match-input-focus', 'configured'), ('match-native-local', 'configured'), ('match-input-preferences', 'installed')):
            r = one(logs, tag, step)
            if r is None:
                complete = False
                continue
            say('step %s: %s=%s%s' % (step, key, r.get(key), '' if r.get(key) is True else '; ' + str(r.get('error', ''))[:160]))
    # 5. the passes
    letters = {}
    reads = {}
    for p in PASSES + ('d',):
        for k in ('1', '2'):
            if not round_ok:
                break
            r = one(logs, tag, 'match-move-read-%s%s' % (p, k))
            if r is None or r.get('failed') or not isinstance(r.get('pawn'), dict):
                if r is not None:
                    say('read-%s%s: no pawn read (%s)' % (p, k, '; '.join(r.get('errors', []))[:160]), True)
                complete = False
                continue
            reads[p + k] = r
    for p in PASSES:
        if not round_ok:
            break
        r1, r2 = reads.get(p + '1'), reads.get(p + '2')
        # A letter is Y or N only from a value that was read; a value not read (missing, or 'error' from the probe's cell)
        # gives '?' and a marked line: the terms need every read read (checker's change, M2g).
        f = None
        if r1 and r2:
            a, b = (r1.get('round') or {}).get('fixedFrame'), (r2.get('round') or {}).get('fixedFrame')
            f = (a >= 0 and b > a) if num(a) and num(b) else None
            say('pass %s frames: fixed frame %s then %s about 1 s later -> %s' % (p, a, b, yn(f)), f is None)
        res = {}
        for kind in ('press', 'fire'):
            r = one(logs, tag, 'match-move-result-%s-%s' % (kind, p))
            rec = r.get('record') if r else None
            if not rec:
                complete = False
                if r is not None:
                    say('%s %s: no recording' % (kind, p), True)
                continue
            carried = rec.get('stopReason') == 'duration' and len(rec.get('inputs', [])) == 2
            if not carried:
                say('%s %s: NOT carried out (stop reason %s, %d inputs)' % (kind, p, rec.get('stopReason'), len(rec.get('inputs', []))), True)
                complete = False
            res[kind] = (rec, carried)
        m = s = None
        if 'press' in res and res['press'][1]:
            rec = res['press'][0]
            d = flat(place((rec.get('before') or {}).get('place')), place((rec.get('after') or {}).get('place')))
            ds = flat(place((rec.get('before') or {}).get('simPlace')), place((rec.get('after') or {}).get('simPlace')))
            m = None if d is None else d >= MOVE_CM
            say('pass %s moved: %s cm on the ground (simulation %s cm) in the one-second press -> %s' % (p, None if d is None else round(d, 1), None if ds is None else round(ds, 1), yn(m)), m is None)
        if 'fire' in res and res['fire'][1]:
            rec = res['fire'][0]
            c0, c1 = (rec.get('before') or {}).get('clip'), (rec.get('after') or {}).get('clip')
            s = (c1 < c0) if num(c0) and num(c1) else None
            say('pass %s fired: clip %s before, %s after -> %s' % (p, c0, c1, yn(s)), s is None)
        a = v = None
        if r2:
            pawn = r2['pawn']
            bodies = r2.get('bodies') or []
            # the pawn and every body (two at least: the roster) answered HasAuthority() with true or false
            auths = [pawn.get('authority')] + [b.get('authority') for b in bodies]
            if len(bodies) >= 2 and all(isinstance(x, bool) for x in auths):
                a = all(auths)
            if isinstance(pawn.get('armsVisible'), bool):
                v = pawn['armsVisible']
            say('pass %s pawn: Role %s (local %s), HasAuthority %s, bodies %s; first-person arms visible %s (hidden in game %s), first person %s, view target the pawn %s; weapon %s'
                % (p, pawn.get('role'), pawn.get('localRole'), pawn.get('authority'), [b.get('authority') for b in bodies],
                   pawn.get('armsVisible'), pawn.get('armsHiddenInGame'), pawn.get('firstPerson'), (r2.get('controller') or {}).get('viewTargetIsPawn'), str(pawn.get('weapon'))[:50]))
            if a is None:
                say('pass %s authority: not read (the pawn and two bodies are needed, each true or false)' % p, True)
            if v is None:
                say('pass %s view: the first-person mesh\'s visibility was not read' % p, True)
        letters[p] = (f, m, s, a, v)
    for word in ('set', 'undo'):
        if not round_ok:
            break
        r = one(logs, tag, 'match-role-' + word)
        if r is None:
            complete = False
            continue
        done = r.get('set' if word == 'set' else 'undone') is True and not r.get('errors')
        say('role %s: %s; before %s, after %s%s' % (word, 'made' if done else 'NOT made', r.get('before'), r.get('after'),
                                                    '' if done else '; ' + '; '.join(r.get('errors', []))[:160]), not done)
        complete = complete and done
    if round_ok and 'd2' in reads:
        pawn = reads['d2']['pawn']
        say('after the role was put back: Role %s, HasAuthority %s, arms visible %s' % (pawn.get('role'), pawn.get('authority'), pawn.get('armsVisible')))
    # 6. the side reads
    if round_ok:
        sides = {k: one(logs, tag, 'match-move-side-' + k) for k in ('a1', 'b1', 'b2', 'd1')}
        for k, r in sides.items():
            if r:
                say('side %s: bomb carrier %s; the owner\'s team %s; team roles %s' % (k, r.get('carrier'), r.get('team'), r.get('teamRoles')))
            else:
                complete = False
        b1, b2 = sides.get('b1'), sides.get('b2')
        if b1 and b2:
            moved = []
            for x, y in zip(b1.get('players', []), b2.get('players', [])):
                if x.get('bot') is True and x.get('name') == y.get('name'):
                    for pa, pb in zip(x.get('bodies', []), y.get('bodies', [])):
                        d = flat(place(pa), place(pb))
                        if d is not None:
                            moved.append(d)
            say('bots: %d bodies read twice; the largest travel %s cm -> bots moved %s' % (len(moved), round(max(moved), 1) if moved else None,
                                                                                       yn(bool(moved) and max(moved) >= BOT_MOVE_CM) if moved else '?'))
    # 7. pictures, settings, the end
    pics = re.search(r'pictures: ([0-9]+) moved to logs', transcript)
    say('pictures: %s moved to logs (%d asked)' % (pics.group(1) if pics else 'none', len(SHOTS)))
    settings = re.search(r'saved settings changed by this run and restored: (.*)', transcript)
    if settings:
        changed = settings.group(1)
        say('saved settings changed by the run and put back by the runner: %s' % changed, 'Input.ini' in changed or 'SpectreSettings.sav' in changed)
    elif 'saved settings unchanged' in transcript:
        say('saved settings unchanged')
    else:
        say('the runner did not report the saved settings', True)
    if 'NEW FILES written by this run' in transcript:
        say('new files in the saved folders: ' + re.search(r'NEW FILES written by this run[^:]*: (.*)', transcript).group(1)[:200], True)
    if 'closed by this runner' not in transcript:
        say('the game was NOT closed by this runner (read the engine\'s crash dump before naming a cause)', True)
    series = load(os.path.join(logs, 'series-%s.txt' % tag)) or ''
    for row in series.splitlines():
        if '!!!!!' in row:
            say('series: ' + row.strip()[:200], True)
    return finish(letters, complete)


def finish(letters, complete=False):
    for row in lines:
        print(row)
    def part(p):
        f, m, s, a, v = letters.get(p, (None,) * 5)
        return '%s frames=%s moved=%s fired=%s authority=%s view=%s' % (p.upper(), yn(f), yn(m), yn(s), yn(a), yn(v))
    if letters is None:
        letters = {}
    status = 'complete' if complete and not marked else 'INCOMPLETE'
    print('ANSWER %s; %s; without the role change: %s; with it: %s; marked %d' % (status, part('a') + ' (control, before the start-up)', part('b'), part('c'), len(marked)))
    return 0 if status == 'complete' else 1


if __name__ == '__main__':
    sys.exit(main())
