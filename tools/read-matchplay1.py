"""Reader of the sessions matchplay1 (attack) and matchside1 (defend) (tools/pending/match/play1/terms.md). File-only: it
reads the session's files under logs/ and prints one line per reading, a line marked '!!' where a reading the terms need
is missing or a guard does not hold, then one letter per part and a last ANSWER line.

A part's letter: r = every stage of the part ran and its replies were read; s = the part was skipped by its stated rule
(a reply's "skip-to", named on its line); x = a stage of the part did not run, its reply could not be read, or its reply
says it did not do its work (see not_done: a script that threw, a start-up step not configured, an 'until' not done). What a part
FOUND is a reading, never a failure. 'ANSWER complete' (exit 0) only when every part is r or s, the guards hold and no
line is marked; otherwise 'ANSWER INCOMPLETE' (exit 1).

usage: python tools/read-matchplay1.py [matchplay1|matchside1] [--logs <folder>]
The plans PLANS below are the stage lists the commands send (-MatchStages); make_matchplay1_cmd.py takes them from here."""
import glob
import json
import math
import os
import re
import sys

P = 'script:mod/probe/match-play.js:'
U = 'until:mod/probe/match-play.js:'
BOTS = 'script:mod/candidate/match-bots.js:'
SIDES = 'script:mod/candidate/match-sides.js:'
SHOT = 'script:mod/probe/screen-shot.js:shot-'
STARTUP = ['bridge:recoverylocal', 'script:mod/candidate/match-input-focus.js', 'script:mod/candidate/match-native-local.js',
           'script:mod/candidate/match-input-preferences.js', 'bridge:localpresentation', 'bridge:restoreweapons']
BOTSTOP = [BOTS + 'stop-b3', BOTS + 'read-b3a', 'wait:5', BOTS + 'read-b3b', U + 'round4:60',
           BOTS + 'stop-b4', BOTS + 'read-b4a', 'wait:5', BOTS + 'read-b4b']
TRAVEL = 'travel-bodies3-Greenbelt_P'


def turn(label):
    return [P + 'view-' + label, SHOT + label + '-view', P + 'turn-' + label + ':4', SHOT + label + '-turned', P + 'result-turn-' + label]


PLAY = (
    [('T', P + 'wait-read'),
     ('A', 'script:mod/candidate/match-admission-2.js:admit-bots1'), ('A', U + 'round3:150'),
     ('F', P + 'facts-f1')] +
    [('S', s) for s in STARTUP + [P + 'bodies-s1', SHOT + 's-bodies']] +
    [('B', s) for s in BOTSTOP] +
    [('V', s) for s in turn('v0') + [P + 'cure-equip:4', U + 'result-cure-equip:8'] + turn('v1') + ['bridge:meshes'] + turn('v2') +
     [P + 'cure-pulse'] + turn('v3') + ['mark:view-end']] +
    [('E', s) for s in [P + 'shoot-enemy:3', SHOT + 'e-shot', P + 'result-shoot-enemy']] +
    [('G', P + 'gate-bomb')] +
    [('P', s) for s in [P + 'bomb-go:3', SHOT + 'p-bomb', P + 'result-bomb-go']] +
    [('L', s) for s in [P + 'site-go:2', P + 'result-site-go', SHOT + 'l-site', P + 'equip-bomb:3', P + 'result-equip-bomb',
                        P + 'plant:2', SHOT + 'l-during', U + 'result-plant:14', SHOT + 'l-after',
                        P + 'plant-fire:2', SHOT + 'l-fire-during', U + 'result-plant-fire:14', SHOT + 'l-fire-after',
                        'mark:plant-end', 'mark:bomb-end']] +
    [('W', s) for s in [P + 'swaps:6', U + 'result-swaps:10']] +
    [('Z', P + 'end')])
SIDE = (
    [('T', P + 'wait-read'),
     ('D', SIDES + 'read-d0'), ('D', SIDES + 'defend'),
     ('A', 'script:mod/candidate/match-admission-2.js:admit-bots3'), ('A', SIDES + 'read-d1'), ('A', U + 'round3:150'),
     ('F', P + 'facts-f1')] +
    [('S', s) for s in STARTUP + [P + 'bodies-s1', SHOT + 's-bodies']] +
    [('B', s) for s in BOTSTOP] +
    [('V', s) for s in [P + 'view-v0', SHOT + 'v0-view']] +
    [('M', s) for s in [P + 'mate-move', P + 'teams-m1', SHOT + 'm-teams']] +
    [('Z', P + 'end')])
PLANS = {'matchplay1': PLAY, 'matchside1': SIDE}
PARTS = {'matchplay1': 'TAFSBVEGPLWZ', 'matchside1': 'TDAFSBVMZ'}
NAMES = {'T': 'travel with three bodies', 'D': 'the side (defend)', 'A': 'admission and MaxBots', 'F': 'first preparation read',
         'S': 'the start-up and the bodies', 'B': 'the bots stopped', 'V': 'the view', 'E': 'one shot at an enemy',
         'G': 'the gate before the bomb', 'P': 'the bomb picked up', 'L': 'the plant', 'W': 'two swaps', 'M': 'the team mate moved',
         'Z': 'the end'}
BOT_STILL_CM = 20.0   # a bot that travels less than this between two reads 5 s apart counts as standing still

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


def suffix_of(stage):
    """The reply file's suffix the runner gives a stage, or None for a stage without a reply file."""
    kind = stage.split(':')[0]
    parts = stage.split(':')
    if kind in ('script', 'until'):
        base = os.path.splitext(os.path.basename(parts[1]))[0]
        word = parts[2] if len(parts) > 2 else ''
        return base + ('-' + word if word else '')
    return None


def find(logs, tag, suffix):
    pat = re.compile(r'^feel-%s-script-([0-9]+)-%s\.json$' % (re.escape(tag), re.escape(suffix)))
    return sorted(f for f in glob.glob(os.path.join(logs, 'feel-%s-script-*-%s.json' % (tag, suffix))) if pat.match(os.path.basename(f)))


def parse(path):
    try:
        return json.loads(load(path))
    except (TypeError, ValueError):
        return None


def place(value):
    try:
        v = json.loads(value) if isinstance(value, str) else value
        return [float(x) for x in v[:3]]
    except (TypeError, ValueError, IndexError):
        return None


def flat(a, b):
    return math.hypot(b[0] - a[0], b[1] - a[1]) if a and b else None


def short(v, n=200):
    s = v if isinstance(v, str) else json.dumps(v)
    return s if len(s) <= n else s[:n] + '...'


def not_done(stage, r):
    """Why a stage that answered did not do its work, or ''. A probe or step that threw answers "failed":true (its trial
    never started, its reads were not made); a start-up step answers configured/installed other than true; an 'until'
    stage whose last reply is not "done":true ran out of time. Such a stage counts as not run (its part is x). A word that
    refuses by its stated rule ("started":false with a why, no enemy, no bomb) is a reading, not this. The side call
    'defend' is left out: a refusal there is a reading by the terms (the game state's role not 3)."""
    if not isinstance(r, dict):
        return 'the reply is not an object'
    if stage == SIDES + 'defend':
        return ''
    if r.get('failed') is True:
        return '; '.join(str(e) for e in r.get('errors') or []) or 'failed'
    for step, key in (('match-input-focus', 'configured'), ('match-native-local', 'configured'), ('match-input-preferences', 'installed')):
        if stage == 'script:mod/candidate/%s.js' % step and r.get(key) is not True:
            return '%s=%s %s' % (key, r.get(key), r.get('error', ''))
    if stage.startswith('until:') and r.get('done') is not True:
        return 'not done in its time'
    return ''


def main():
    args = sys.argv[1:]
    logs = 'logs'
    if '--logs' in args:
        i = args.index('--logs')
        logs = args[i + 1]
        del args[i:i + 2]
    tag = args[0] if args else 'matchplay1'
    if tag not in PLANS:
        print('ANSWER INCOMPLETE; unknown tag %s (matchplay1 or matchside1)' % tag)
        return 1
    plan = PLANS[tag]
    letters = {k: 'x' for k in PARTS[tag]}
    transcript = load(os.path.join(logs, 'hands-off-%s.txt' % tag))
    if transcript is None:
        say('no transcript logs/hands-off-%s.txt: the session did not run' % tag, True)
        return finish(tag, letters)
    first = transcript.splitlines()[0] if transcript.splitlines() else ''
    # ---- the build, the travel, the map
    launcher = load(os.path.join(logs, 'launcher-%s.txt' % tag)) or ''
    bridge = load(os.path.join(logs, 'range-bridge-%s.txt' % tag)) or ''
    sel = re.findall(r'selected build v([0-9]+)', launcher)
    build_ok = 'build v82' in first and sel == ['82']
    say('build: the runner asked %s; the launcher selected %s' % ('v82' if 'build v82' in first else 'NOT v82', ', '.join('v' + s for s in sel) or 'nothing'), not build_ok)
    accepted = re.findall(r'Match world accepted=(\S+) package=(\S+)', bridge)
    say('bridge: match world accepted %s' % ('; '.join(a[0] for a in accepted) or 'NEVER'), not any(a[0] == 'Greenbelt_P' for a in accepted))
    travel = find(logs, tag, 'match-play-' + TRAVEL)
    tr = parse(travel[0]) if len(travel) == 1 else None
    travel_ok = bool(tr and tr.get('travel-asked') is True and 'MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3' in str((tr.get('travel') or {}).get('options')))
    say('travel: %s' % ('asked with the three-body options: ' + short((tr.get('travel') or {}).get('options'), 160) if travel_ok else 'NOT asked as planned (%d reply files)' % len(travel)), not travel_ok)
    ready = load(os.path.join(logs, 'feel-%s-match-ready.json' % tag)) or ''
    map_ok = 'match: the new world answered ready' in transcript and '"level":"Greenbelt_P"' in ready
    say('map: Greenbelt_P %s' % ('answered ready' if map_ok else 'did NOT answer ready'), not map_ok)
    # ---- the stages: each ran (a reply), was skipped by a stated mark, or is missing
    skipped = set(re.findall(r"match stages: skipped '([^']+)' \(skip to mark ([a-z0-9-]+)\)", transcript))
    skipped_stages = {s for s, _ in skipped}
    late = re.search(r"match stages: '([^']+)' answered late", transcript)
    all_run = 'match stages: all run' in transcript
    say('stages: %s; %d skipped by a mark' % ('all run' if all_run else ('stopped late after ' + late.group(1) if late else 'NOT all run'), len(skipped_stages)), not all_run)
    replies = {}
    status = {}
    bridge_files = {}
    for name in sorted(glob.glob(os.path.join(logs, 'feel-%s-bridge-*.txt' % tag))):
        m = re.match(r'^feel-%s-bridge-([0-9]+)-([a-z]+)\.txt$' % re.escape(tag), os.path.basename(name))
        if m:
            bridge_files[m.group(2)] = load(name) or ''
    for part, stage in plan:
        if stage in skipped_stages:
            status[stage] = 'skipped'
            continue
        if stage.startswith('wait:') or stage.startswith('mark:'):
            status[stage] = 'ran' if (all_run or stage.startswith('wait:')) else 'unknown'
            continue
        if stage.startswith('bridge:'):
            status[stage] = 'ran' if stage[7:] in bridge_files else 'missing'
            continue
        files = find(logs, tag, suffix_of(stage))
        if len(files) == 1:
            r = parse(files[0])
            if r is None:
                status[stage] = 'unreadable'
            else:
                status[stage] = 'ran'
                replies[stage] = r
                why = not_done(stage, r)
                if why:
                    status[stage] = 'failed'
                    say('%s: its reply says it did not do its work: %s' % (stage.split(':', 1)[1], short(why, 160)))
        else:
            status[stage] = 'missing' if not files else 'several'
    for k in PARTS[tag]:
        own = [s for p, s in plan if p == k and not s.startswith('wait:') and not s.startswith('mark:')]
        st = [status.get(s) for s in own]
        if own and all(x == 'skipped' for x in st):
            letters[k] = 's'
        elif all(x in ('ran', 'skipped') for x in st):
            letters[k] = 'r'
        else:
            bad = [s for s in own if status.get(s) not in ('ran', 'skipped')]
            say('part %s (%s): not run or not read: %s' % (k, NAMES[k], ', '.join('%s (%s)' % (s.split(':', 1)[1], status.get(s)) for s in bad[:4])), True)
    for s in sorted(skipped_stages):
        say('skipped by its mark: %s' % s)
    rp = lambda s: replies.get(s)
    # ---- T
    t = rp(P + 'wait-read')
    if t:
        three = t.get('maxAvatars') == 3 and t.get('avatarStates') == 3
        say('T: the game\'s avatar number %s (mode %s/%s); the owner\'s avatar states %s (valid %s), pawns %s; options %s' % (
            t.get('maxAvatars'), t.get('modeMaxAvatars'), t.get('modeInitialAvatars'), t.get('avatarStates'), t.get('validAvatarStates'), t.get('pawns'), short(t.get('options'), 140)))
        say('T: three bodies by the travel options: %s' % ('Y' if three else 'N'))
    # ---- D
    if tag == 'matchside1':
        d = rp(SIDES + 'defend')
        if d:
            ok = d.get('defend') is True and not d.get('failed')
            say('D: cycleTeamRoles %s; roles %s -> %s; offense %s -> %s; starts %s -> %s; predicted role of team 0 for round 0 %s' % (
                'called' if d.get('changed') else 'NOT called', (d.get('before') or {}).get('teamRoles'), (d.get('after') or {}).get('teamRoles'),
                (d.get('before') or {}).get('offense'), (d.get('after') or {}).get('offense'), (d.get('before') or {}).get('starts'), (d.get('after') or {}).get('starts'),
                (d.get('after') or {}).get('predicted0')) + ('' if ok else '; ' + short('; '.join(d.get('errors', [])), 160)))
        d1 = rp(SIDES + 'read-d1')
        if d1:
            say('D: after the admission the roles read %s, offense %s' % ((d1.get('before') or {}).get('teamRoles'), (d1.get('before') or {}).get('offense')))
    # ---- A
    adm = rp('script:mod/candidate/match-admission-2.js:' + ('admit-bots1' if tag == 'matchplay1' else 'admit-bots3'))
    if adm:
        ok = adm.get('admitted') is True and not adm.get('errors')
        say('A: admission %s; MaxBots %s -> %s (asked %s)' % ('made' if ok else 'NOT made: ' + short('; '.join(adm.get('errors', [])), 160),
                                                             adm.get('maxBotsBefore'), adm.get('maxBotsRead'), adm.get('maxBotsAsked')), not ok)
    r3 = rp(U + 'round3:150')
    if r3:
        say('A: round 0 preparation %s%s' % ('reached' if r3.get('done') else 'NOT reached', ' (first seen already in state 4)' if r3.get('missed3') else ''), not r3.get('done'))
        if not r3.get('done'):
            letters['A'] = 'x'
    # ---- F
    f = rp(P + 'facts-f1')
    if f:
        players = f.get('players') or []
        bots = [p for p in players if p.get('bot') is True]
        say('F: %d players, %d bots (MaxBots %s, NumBots %s); teams %s; bomb carrier %s; team roles %s, offense %s' % (
            len(players), len(bots), f.get('maxBots'), f.get('numBots'), [p.get('team') for p in players], f.get('carrier'), f.get('teamRoles'), f.get('offense')))
        for p in players:
            say('F:   %s team %s%s: avatar states %s, pawns %d%s' % (short(p.get('name'), 50), p.get('team'), ' bot' if p.get('bot') else ' (owner)' if p.get('owner') else '',
                                                                p.get('avatarStates'), len(p.get('pawns') or []),
                                                                '; brain running %s, tree %s' % ((p.get('ai') or {}).get('running'), short(str((p.get('ai') or {}).get('tree')), 50)) if p.get('ai') else ''))
        for b in f.get('bombs') or []:
            say('F:   bomb %s at %s, pawn owner %s' % (short(b.get('name'), 50), b.get('place'), b.get('pawnOwner')))
    # ---- S
    for word, pattern in (('recoverylocal', r'Recovery configured=([01])'), ('localpresentation', r'Local presentation groups=([0-9]+)'),
                          ('restoreweapons', r'Original weapon initialization (enabled)'), ('meshes', r'Update first-person meshes=(-?[0-9]+)')):
        if word == 'meshes' and tag != 'matchplay1':
            continue
        if word in bridge_files:
            m = re.search(pattern, bridge_files[word])
            say('bridge %s: %s' % (word, m.group(1) if m else 'its line NOT in the log'))
    for step, key in (('match-input-focus', 'configured'), ('match-native-local', 'configured'), ('match-input-preferences', 'installed')):
        r = rp('script:mod/candidate/%s.js' % step)
        if r:
            say('S: step %s %s=%s%s' % (step, key, r.get(key), '' if r.get(key) is True else '; ' + short(str(r.get('error', '')), 140)))
    b = rp(P + 'bodies-s1')
    if b:
        say('S: %d bodies, held %s; controller Role %s authority %s; bodies [Role, authority] %s; team %s, roles %s, offense %s; nearest start %s' % (
            len(b.get('bodies') or []), b.get('heldIndex'), (b.get('controller') or {}).get('pcRole'), (b.get('controller') or {}).get('pcAuthority'),
            [[x.get('role'), x.get('authority')] for x in b.get('bodies') or []], b.get('team'), b.get('teamRoles'), b.get('offense'), b.get('start')))
    # ---- B
    for when in ('b3', 'b4'):
        s = rp(BOTS + 'stop-' + when)
        if s:
            say('B: stop at %s (round state %s): %d controllers; brain running before %s, after %s' % (
                when, (s.get('round') or {}).get('state'), len(s.get('stopped') or []), [x.get('before') for x in s.get('stopped') or []],
                [x.get('after') for x in s.get('stopped') or []]))
        a, c = rp(BOTS + 'read-%sa' % when), rp(BOTS + 'read-%sb' % when)
        if a and c:
            moved = []
            for x in a.get('bots') or []:
                y = next((z for z in c.get('bots') or [] if z.get('controller') == x.get('controller')), None)
                d = flat(place(x.get('place')), place((y or {}).get('place')))
                if d is not None:
                    moved.append(round(d, 1))
            say('B: %s: %d bot bodies read twice 5 s apart; travel %s cm -> standing still %s' % (
                when, len(moved), moved, ('Y' if moved and max(moved) < BOT_STILL_CM else 'N') if moved else '?'))
    # ---- V
    held = None
    labels = ['v0', 'v1', 'v2', 'v3'] if tag == 'matchplay1' else ['v0']
    for lab in labels:
        v = rp(P + 'view-' + lab)
        if v:
            y = v.get('yaws') or {}
            w = v.get('weapon') or {}
            say('V %s: control yaw %s, camera yaw %s (camera minus control %s), fov %s; weapon Role %s owner %s, item in camera %s; Role %s authority %s' % (
                lab, y.get('control'), y.get('camera'), y.get('cameraMinusControl'), v.get('fov'), w.get('role'), short(str(w.get('owner')), 40),
                w.get('itemInCamera'), (v.get('roles') or {}).get('role'), (v.get('roles') or {}).get('authority')))
        tr_ = rp(P + 'result-turn-' + lab)
        if tr_:
            rec = tr_.get('record') or {}
            j = rec.get('judge') or {}
            say('V %s turn: turned %s deg%s; camera minus control %s, walked %s cm, heading minus camera %s -> holds %s; stop %s' % (
                lab, rec.get('turnedBy'), ' (test aid: ' + rec.get('fallback') + ')' if rec.get('fallback') else '', j.get('cameraMinusControl'),
                j.get('walked'), j.get('headingMinusCamera'), 'Y' if tr_.get('holds') else 'N', rec.get('stopReason')))
            if tr_.get('holds') and held is None and lab != 'v0':
                held = lab
    if tag == 'matchplay1':
        ce = rp(U + 'result-cure-equip:8')
        if ce:
            rec = ce.get('record') or {}
            say('V cure 1 (re-equip): %s; melee item %s; pistol back %s, clip as before %s' % (rec.get('stopReason'), short(str(rec.get('meleeItem')), 50), rec.get('pistolBack'), rec.get('clipAsBefore')))
        cp = rp(P + 'cure-pulse')
        if cp:
            say('V cure 3 (role pulse): roles put back %s; after %s' % (cp.get('restored'), short(cp.get('after'), 160)))
        cure = {'v1': 're-equip', 'v2': 'the bridge word meshes', 'v3': 'the role pulse'}
        say('V: the first cure that held through a turn: %s' % (cure[held] if held else 'none'))
        g = rp(P + 'gate-bomb')
        if g:
            say('G: Role 3 with authority after V: %s%s' % ('Y' if g.get('pass') else 'N', '' if g.get('pass') else ' -> the bomb parts are skipped: ' + str(g.get('skipWhy'))))
        e = rp(P + 'result-shoot-enemy')
        if e and not e.get('found'):
            say('E: not started: %s' % (rp(P + 'shoot-enemy:3') or {}).get('why'))
        elif e:
            rec = e.get('record') or {}
            bf, af = rec.get('before') or {}, rec.get('after') or {}
            say('E: target %s; teleported %s; enemy health %s -> %s, armor %s -> %s, alive %s; damage done %s -> %s; clip %s -> %s -> hit %s' % (
                short(str(rec.get('target')), 40), rec.get('teleported'), bf.get('health'), af.get('health'), bf.get('armor'), af.get('armor'), af.get('alive'),
                bf.get('damageDone'), af.get('damageDone'), bf.get('clip'), af.get('clip'), 'Y' if rec.get('hit') else 'N'))
        elif rp(P + 'shoot-enemy:3'):
            say('E: not started: %s' % rp(P + 'shoot-enemy:3').get('why'))
        pb = rp(P + 'result-bomb-go')
        if pb and pb.get('found'):
            rec = pb.get('record') or {}
            say('P: the bomb carried %s%s' % ('Y' if rec.get('carried') else 'N', ' (' + str(rec.get('how')) + ')' if rec.get('carried') else ''))
        elif rp(P + 'bomb-go:3'):
            say('P: %s' % (rp(P + 'bomb-go:3').get('skipWhy') or rp(P + 'bomb-go:3').get('why')))
        sg = rp(P + 'result-site-go')
        if sg:
            a = (sg.get('record') or {}).get('after') or {}
            say('L: in the site: zone %s, on the ground %s, site state %s, can plant %s' % (short(str(a.get('zone')), 50), a.get('onGround'), a.get('siteState'), a.get('canPlant')))
        eb = rp(P + 'result-equip-bomb')
        if eb:
            say('L: the bomb in hand %s' % ('Y' if (eb.get('record') or {}).get('inHand') else 'N'))
        for w in ('plant', 'plant-fire'):
            pl = rp(U + 'result-%s:14' % w)
            if pl:
                rec = pl.get('record') or {}
                say('L: %s (%s held %s ms): planted %s%s' % (w, rec.get('action'), rec.get('holdMs'), 'Y' if rec.get('planted') else 'N',
                                                          ' at %s ms, fuse %s s' % (rec.get('plantedAt'), rec.get('fuse')) if rec.get('planted') else '; why: ' + str(rec.get('why'))))
        sw = rp(U + 'result-swaps:10')
        if sw:
            for i, x in enumerate((sw.get('record') or {}).get('swaps') or []):
                a = (x or {}).get('after') or {}
                say('W: swap %d: body %s -> %s, moved %s; Role %s, authority %s' % (i + 1, ((x or {}).get('before') or {}).get('held'), a.get('held'), 'Y' if (x or {}).get('moved') else 'N', a.get('role'), a.get('authority')))
    else:
        mm = rp(P + 'mate-move')
        if mm:
            say('M: team mate moved %s%s' % ('Y' if mm.get('moved') else 'N', ' (' + short(str(mm.get('mate')), 50) + ' to team ' + str(mm.get('to')) + '; alive ' + str((mm.get('after') or {}).get('alive')) + ')' if mm.get('moved') else ': ' + str(mm.get('why'))))
        tm = rp(P + 'teams-m1')
        if tm:
            say('M: teams %s; pawn teams %s; alive %s' % ([p.get('team') for p in tm.get('players') or []], [p.get('pawnTeams') for p in tm.get('players') or []], tm.get('alive')))
    z = rp(P + 'end')
    if z:
        say('Z: bots left %s; test aids used %d; held body %s; planted %s; changes %s' % (
            [x.get('running') for x in z.get('bots') or []], len(z.get('testAidsUsed') or []), z.get('held'), z.get('planted'), short(z.get('changes'), 160)))
    # ---- the late guard and the round's end
    for s, r in replies.items():
        if isinstance(r, dict) and (r.get('round') or {}).get('state') == 5:
            say('round state 5 was read in %s: the trials stopped' % s, True)
            break
    # ---- pictures and the guards
    asked = sum(1 for s, r in replies.items() if s.startswith(SHOT) and r.get('taken') is True)
    pics = re.search(r'pictures: ([0-9]+) moved to logs', transcript)
    say('pictures: %s moved to logs, %d taken by the picture probe' % (pics.group(1) if pics else 'none', asked), (int(pics.group(1)) if pics else 0) != asked)
    if 'saved settings unchanged' in transcript:
        say('saved settings unchanged (the runner)')
    elif re.search(r'saved settings changed by this run and restored: (.*)', transcript):
        say('saved settings CHANGED by the run (restored by the runner): ' + re.search(r'saved settings changed by this run and restored: (.*)', transcript).group(1)[:160], True)
    else:
        say('the runner did not report the saved settings', True)
    if 'NEW FILES written by this run' in transcript:
        say('new files in the saved folders', True)
    if 'closed by this runner' not in transcript:
        say('the game was NOT closed by this runner (read the engine\'s crash dump before naming a cause)', True)
    if 'runner finished' not in transcript:
        say('the runner did not finish', True)
    series = (load(os.path.join(logs, 'series-%s.txt' % tag)) or '').splitlines()
    last = max([i for i, l in enumerate(series) if 'series started' in l] or [0])
    series = series[last:]
    for row in series:
        if '!!!!!' in row:
            say('series: ' + row.strip()[:200], True)
    for pattern, label in ((r'files the session depends on have the hashes', 'the files the session depends on as made for'),
                           (r'build v82 is registered', 'build v82 registered'),
                           (r'session patch taken out|are byte for byte as before the session, the patch is not in', 'the session patch out, runner and launcher as before'),
                           (r'saved settings files are byte for byte as before the run', 'the command: saved settings as before'),
                           (r'mod\\candidate holds the same files as before', 'mod\\candidate as before')):
        ok = any(re.search(pattern, l) for l in series)
        say('%s: %s' % (label, 'yes' if ok else 'NO line in the series file'), not ok)
    for when in ('before', 'after'):
        text = (load(os.path.join(logs, '%s-database-%s.txt' % (tag, when))) or '').strip()
        good = text.startswith('database folder ') and ('newest ' in text or 'not there' in text)
        say('database folder %s the run (file times only): %s' % (when, short(text.splitlines()[0] if text else 'missing', 160)), not good)
    text = (load(os.path.join(logs, '%s-database-after.txt' % tag)) or '').splitlines()[1:]
    say('database files written during the run: %d listed%s' % (len(text), (': ' + short(', '.join(r.strip() for r in text[:6]), 160)) if text else ''))
    return finish(tag, letters)


def finish(tag, letters):
    for row in lines:
        print(row)
    parts = ' '.join('%s=%s' % (k, letters[k]) for k in PARTS[tag])
    complete = all(v in ('r', 's') for v in letters.values()) and not marked
    print('PARTS %s (r ran and read, s skipped by its stated rule, x not run or not read)' % parts)
    print('ANSWER %s; %s; marked %d' % ('complete' if complete else 'INCOMPLETE', tag, len(marked)))
    return 0 if complete else 1


if __name__ == '__main__':
    sys.exit(main())
