"""Reader of the session matchplay2b (tools/pending/match/play2b/terms.md), the second issue of matchplay2. A copy of
tools/read-matchplay2.py with the names changed (the tag, the probe mod/probe/match-play-2b.js and its reply files) and
one reading added: when the transcript says the bridge refused a script for its size, that is named first, in plain
words, and the answer is INCOMPLETE (exit 1). File-only: it reads the session's files under
logs/ and prints one line per reading, a line marked '!!' where a reading the terms need is missing or a guard does not
hold, then one letter per part and a last ANSWER line.

A part's letter: r = every stage of the part ran and its replies were read; s = the part was skipped by its stated rule
(a reply's "skip-to", named on its line); x = a stage of the part did not run, its reply could not be read, or its reply
says it did not do its work (see not_done: a script that threw, a start-up step not configured, an 'until' not done, a
reply that answered late). What a part FOUND is a reading, never a failure. 'ANSWER complete' (exit 0) only when every
part is r or s, the guards hold and no line is marked; otherwise 'ANSWER INCOMPLETE' (exit 1).

usage: python tools/read-matchplay2b.py [matchplay2b] [--logs <folder>]
The plan PLAN below is the stage list the command sends (-MatchStages); make_matchplay2b_cmd.py takes it from here."""
import glob
import json
import math
import os
import re
import sys

TAG = 'matchplay2b'
P = 'script:mod/probe/match-play-2b.js:'
U = 'until:mod/probe/match-play-2b.js:'
BOTS = 'script:mod/candidate/match-bots.js:'
SHOT = 'script:mod/probe/screen-shot.js:shot-'
FOLLOW = 'script:mod/probe/screen-shot.js:follow-'
STEPS = (('match-input-focus', 'configured'), ('match-native-local', 'configured'), ('match-input-preferences', 'installed'))
STARTUP = ['bridge:recoverylocal', 'script:mod/candidate/match-input-focus.js', 'script:mod/candidate/match-native-local.js',
           'script:mod/candidate/match-input-preferences.js', 'bridge:localpresentation', 'bridge:restoreweapons']
STARTUP_R1 = ['bridge:recoverylocal', 'script:mod/candidate/match-input-focus.js:r1', 'script:mod/candidate/match-native-local.js:r1',
              'script:mod/candidate/match-input-preferences.js:r1', 'bridge:localpresentation', 'bridge:restoreweapons']
TRAVEL = 'travel-rounds99-Greenbelt_P'
OPTIONS = 'MaxAvatarsPerPlayer=3?InitialAvatarsPerPlayer=3?MaxRoundsPerRole=99?MaxRoundsPerMatch=99'
CURES = ['cure-250', 'cure-1000', 'cure-1000-equip']
HOLD_CM = 4.0      # the terms' numbers; the probe applies them, the reader checks the probe's verdict against them
DIFF_CM = 4.0
BOT_STILL_CM = 20.0   # a bot that travels less than this between two reads counts as standing still


def turn(label):
    return [P + 'view-' + label, SHOT + label + '-view', P + 'turn-' + label + ':4', SHOT + label + '-turned', U + 'result-turn-' + label + ':6']


def cure(word, short):
    return [SHOT + short + '-before', P + word + ':1', U + 'result-' + word + ':25']


PLAN = (
    [('T', P + 'wait-read'), ('K', P + 'forms-wait'), ('O', P + 'goal-99'),
     ('A', 'script:mod/candidate/match-admission-2.js:admit-bots1'), ('A', U + 'round3:150'),
     ('F', P + 'facts-f1'), ('O', P + 'rounds-check')] +
    [('S', s) for s in STARTUP + [P + 'bodies-s1', SHOT + 's-bodies']] +
    [('K', P + 'forms-pawn')] +
    [('B', s) for s in [BOTS + 'stop-b3', BOTS + 'read-b3a', 'wait:5', BOTS + 'read-b3b', U + 'round4:60',
                        BOTS + 'stop-b4', BOTS + 'read-b4a', 'wait:5', BOTS + 'read-b4b']] +
    [('V', s) for s in turn('v0')] +
    [('C', s) for s in [FOLLOW + 'on'] + cure('cure-250', 'c250') + cure('cure-1000', 'c1000') + cure('cure-1000-equip', 'c1000e') +
     ['mark:cure-end', FOLLOW + 'off']] +
    [('E', s) for s in [P + 'shoot-3:2', SHOT + 'e-shot', U + 'result-shoot-3:8']] +
    [('G', P + 'gate-bomb')] +
    [('P', s) for s in [P + 'bomb-walk:3', SHOT + 'p-walk', U + 'result-bomb-walk:10']] +
    [('L', s) for s in [P + 'site-walk:3', SHOT + 'l-walk', U + 'result-site-walk:8', SHOT + 'l-site', P + 'equip-bomb:2', U + 'result-equip-bomb:6',
                        P + 'plant:2', SHOT + 'l-during', U + 'result-plant:14', SHOT + 'l-after',
                        P + 'plant-fire:2', SHOT + 'l-fire-during', U + 'result-plant-fire:14', SHOT + 'l-fire-after',
                        'mark:plant-end', SHOT + 'l-planted', 'mark:bomb-end']] +
    [('Q', P + 'bots-watch'), ('W', P + 'swaps:1'), ('W', U + 'result-swaps:10'), ('Q', U + 'result-bots-watch:14'),
     ('Q', BOTS + 'stop-p1'), ('Q', P + 'bots-travel:5'), ('Q', U + 'result-bots-travel:8'), ('Q', 'mark:restop-end')] +
    [('R', s) for s in [P + 'gate-rounds', U + 'round5:70', P + 'after5', SHOT + 'x-after5', U + 'round1:40',
                        P + 'r1-read-a', BOTS + 'stop-r1', BOTS + 'read-r1a', SHOT + 'r1-before'] + STARTUP_R1 +
     [P + 'r1-read-b', SHOT + 'r1-after', BOTS + 'read-r1b'] + turn('r1') + [P + 'facts-r1', BOTS + 'stop-r1z', 'mark:r-end']] +
    [('Z', P + 'end')])
PARTS = 'TKOAFSBVCEGPLWQRZ'
NAMES = {'T': 'travel with three bodies and many rounds', 'K': 'the new call forms tried alone', 'O': 'the options and the score-goal stand-in',
         'A': 'admission and MaxBots', 'F': 'first preparation read', 'S': 'the start-up and the bodies', 'B': 'the bots stopped',
         'V': 'the view before any cure', 'C': 'the cure by a standing Role 2', 'E': 'three shots at an enemy', 'G': 'the gate before the bomb',
         'P': 'walking onto the bomb', 'L': 'walking into site A and the plant', 'W': 'two swaps', 'Q': 'the bots after the plant',
         'R': 'the round after', 'Z': 'the end'}
# The skips a stage's reply may ask for (the probe's words), and the mark each lands on: the generator checks the marks.
SKIPS = {'result-cure-250': 'cure-end', 'result-cure-1000': 'cure-end', 'result-cure-1000-equip': 'cure-end', 'gate-bomb': 'bomb-end',
         'bomb-walk': 'bomb-end', 'result-bomb-walk': 'bomb-end', 'result-plant': 'plant-end', 'result-plant-fire': 'plant-end',
         'result-bots-watch': 'restop-end', 'gate-rounds': 'r-end'}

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
    """The reply file's suffix the runner gives a script or until stage."""
    parts = stage.split(':')
    base = os.path.splitext(os.path.basename(parts[1]))[0]
    word = parts[2] if len(parts) > 2 else ''
    return base + ('-' + word if word else '')


def find(logs, tag, suffix):
    pat = re.compile(r'^feel-%s-script-([0-9]+)-%s\.json$' % (re.escape(tag), re.escape(suffix)))
    return sorted(f for f in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)) if pat.match(os.path.basename(f)))


def parse(path):
    try:
        v = json.loads(load(path))
        return v if isinstance(v, dict) else None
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
    """Why a stage that answered did not do its work, or ''. Such a stage counts as not run (its part is x). A word that
    refuses by its stated rule ("started":false with a why, no enemy, no bomb) is a reading, not this. A reply that
    answered late ends the list: it counts as not done."""
    if not isinstance(r, dict):
        return 'the reply is not an object'
    if r.get('failed') is True:
        return '; '.join(str(e) for e in r.get('errors') or []) or 'failed'
    for step, key in STEPS:
        if stage.startswith('script:mod/candidate/%s.js' % step) and r.get(key) is not True:
            return '%s=%s %s' % (key, r.get(key), r.get('error', ''))
    if stage.startswith('until:') and r.get('done') is not True:
        return 'not done in its time'
    # (independent check) a trial whose own timers threw did not do its work, though its reply did not throw
    rec = r.get('record') if isinstance(r.get('record'), dict) else {}
    if stage.startswith('until:') and rec.get('errors'):
        return 'the trial\'s timers threw: %s' % short('; '.join(str(e) for e in rec.get('errors')), 120)
    if r.get('late') is True:
        return 'answered late: %s' % r.get('lateWhy')
    if stage.startswith(SHOT) and r.get('taken') is not True:
        return 'the picture was not taken: %s' % short(r.get('error') or r.get('errors') or '', 120)
    if stage.startswith(FOLLOW) and (r.get('following') is not (stage == FOLLOW + 'on') or r.get('error')):
        return 'following reads %s %s' % (r.get('following'), r.get('error') or '')
    return ''


def main():
    args = sys.argv[1:]
    logs = 'logs'
    if '--logs' in args:
        i = args.index('--logs')
        logs = args[i + 1]
        del args[i:i + 2]
    tag = args[0] if args else TAG
    letters = {k: 'x' for k in PARTS}
    if tag != TAG:
        say('unknown tag %s (only %s)' % (tag, TAG), True)
        return finish(tag, letters)
    transcript = load(os.path.join(logs, 'hands-off-%s.txt' % tag))
    if transcript is None:
        say('no transcript logs/hands-off-%s.txt: the session did not run' % tag, True)
        return finish(tag, letters)
    # ---- (added for matchplay2b) the bridge's size refusal, named first. matchplay2 ended so: its probe was 65,738 bytes
    # and the runner refuses a script over 65,534 (tools/run-local-script.ps1 line 13), so nothing was sent to the game.
    refused = [row for row in transcript.splitlines() if 'exceeds the bridge size limit' in row]
    if refused:
        say('A SCRIPT WAS TOO LARGE FOR THE BRIDGE: %d line(s) of the transcript say a script was refused by the bridge size '
            'limit (65,534 bytes) and so never ran in the game; nothing the session was to measure was measured. The first: %s'
            % (len(refused), short(re.sub(r'^\[[^\]]*\] *', '', refused[0]), 200)), True)
    first = transcript.splitlines()[0] if transcript.splitlines() else ''
    # ---- the build, the travel, the map
    launcher = load(os.path.join(logs, 'launcher-%s.txt' % tag)) or ''
    bridge = load(os.path.join(logs, 'range-bridge-%s.txt' % tag)) or ''
    sel = re.findall(r'selected build v([0-9]+)', launcher)
    build_ok = 'build v82' in first and sel == ['82']
    say('build: the runner asked %s; the launcher selected %s' % ('v82' if 'build v82' in first else 'NOT v82', ', '.join('v' + s for s in sel) or 'nothing'), not build_ok)
    accepted = re.findall(r'Match world accepted=(\S+) package=(\S+)', bridge)
    say('bridge: match world accepted %s' % ('; '.join(a[0] for a in accepted) or 'NEVER'), not any(a[0] == 'Greenbelt_P' for a in accepted))
    travel = find(logs, tag, 'match-play-2b-' + TRAVEL)
    tr = parse(travel[0]) if len(travel) == 1 else None
    travel_ok = bool(tr and tr.get('travel-asked') is True and OPTIONS in str((tr.get('travel') or {}).get('options')))
    say('travel: %s' % ('asked with the three-body and many-round options: ' + short((tr.get('travel') or {}).get('options'), 180) if travel_ok else 'NOT asked as planned (%d reply files)' % len(travel)), not travel_ok)
    ready = load(os.path.join(logs, 'feel-%s-match-ready.json' % tag)) or ''
    map_ok = 'match: the new world answered ready' in transcript and '"level":"Greenbelt_P"' in ready
    say('map: Greenbelt_P %s' % ('answered ready' if map_ok else 'did NOT answer ready'), not map_ok)
    # ---- the stages: each ran (a reply), was skipped by a stated mark, or is missing
    skipped_count = {}
    for s, _ in re.findall(r"match stages: skipped '([^']+)' \(skip to mark ([a-z0-9-]+)\)", transcript):
        skipped_count[s] = skipped_count.get(s, 0) + 1
    late = re.search(r"match stages: '([^']+)' answered late", transcript)
    all_run = 'match stages: all run' in transcript
    say('stages: %s; %d skipped by a mark' % ('all run' if all_run else ('stopped late after ' + late.group(1) if late else 'NOT all run'), sum(skipped_count.values())), not all_run)
    # A stage text that occurs twice in the plan (the bridge words, 'wait:5') is skipped from its LAST occurrences first:
    # a skip only goes forward, and no skip can be asked before part S.
    occurrences = {}
    for i, (_, s) in enumerate(PLAN):
        occurrences.setdefault(s, []).append(i)
    skipped_at = set()
    for s, n in skipped_count.items():
        for i in occurrences.get(s, [])[::-1][:n]:
            skipped_at.add(i)
    bridge_files = []
    for name in glob.glob(os.path.join(logs, 'feel-%s-bridge-*.txt' % tag)):
        m = re.match(r'^feel-%s-bridge-([0-9]+)-([a-z]+)\.txt$' % re.escape(tag), os.path.basename(name))
        if m:
            bridge_files.append((int(m.group(1)), m.group(2), load(name) or ''))
    bridge_files.sort()
    bridge_next = 0
    status = {}
    replies = {}
    bridge_text = {}
    for i, (part, stage) in enumerate(PLAN):
        if i in skipped_at:
            status[i] = 'skipped'
            continue
        if stage.startswith('wait:') or stage.startswith('mark:'):
            status[i] = 'pending'
            continue
        if stage.startswith('bridge:'):
            if bridge_next < len(bridge_files) and bridge_files[bridge_next][1] == stage[7:]:
                status[i] = 'ran'
                bridge_text[i] = bridge_files[bridge_next][2]
                bridge_next += 1
            else:
                status[i] = 'missing'
            continue
        files = find(logs, tag, suffix_of(stage))
        if len(files) == 1:
            r = parse(files[0])
            if r is None:
                status[i] = 'unreadable'
            else:
                status[i] = 'ran'
                replies[i] = r
                why = not_done(stage, r)
                if why:
                    status[i] = 'failed'
                    say('%s: its reply says it did not do its work: %s' % (stage.split(':', 1)[1], short(why, 160)))
        else:
            status[i] = 'missing' if not files else 'several'
    # A wait or a mark ran when the list was all run, or when a later stage answered.
    answered = [i for i, x in status.items() if x in ('ran', 'failed', 'unreadable', 'several')]
    last = max(answered) if answered else -1
    for i, x in list(status.items()):
        if x == 'pending':
            status[i] = 'ran' if (all_run or i < last) else 'unknown'
    if bridge_next != len(bridge_files):
        say('bridge files: %d found, %d matched to bridge stages in order' % (len(bridge_files), bridge_next), True)
    for k in PARTS:
        own = [i for i, (p, s) in enumerate(PLAN) if p == k and not s.startswith('wait:') and not s.startswith('mark:')]
        st = [status.get(i) for i in own]
        # s: the part's stages were skipped by a stated rule; a stage of the part that asked for the skip ran and answered.
        askers = [i for i in own if status.get(i) == 'ran' and isinstance(replies.get(i), dict) and replies[i].get('skip-to')]
        rest = [status.get(i) for i in own if i not in askers]
        if rest and all(x == 'skipped' for x in rest):
            letters[k] = 's'
        elif all(x in ('ran', 'skipped') for x in st):
            letters[k] = 'r'
        else:
            bad = [i for i in own if status.get(i) not in ('ran', 'skipped')]
            say('part %s (%s): not run or not read: %s' % (k, NAMES[k], ', '.join('%s (%s)' % (PLAN[i][1].split(':', 1)[1], status.get(i)) for i in bad[:4])), True)
    for i in sorted(skipped_at):
        say('skipped by its mark: %s' % PLAN[i][1])

    def rp(stage):
        for i, (_, s) in enumerate(PLAN):
            if s == stage and i in replies:
                return replies[i]
        return None
    # ---- T
    t = rp(P + 'wait-read')
    if t:
        rd = t.get('rounds') or {}
        say('T: the game\'s avatar number %s; the owner\'s avatar states %s; rounds per role %s/%s, per match %s/%s (mode/state); options %s' % (
            t.get('maxAvatars'), t.get('avatarStates'), rd.get('modePerRole'), rd.get('statePerRole'), rd.get('modePerMatch'), rd.get('statePerMatch'), short(t.get('options'), 160)))
        say('T: three bodies by the travel options: %s' % ('Y' if t.get('maxAvatars') == 3 and t.get('avatarStates') == 3 else 'N'))
    # ---- K
    for w in ('forms-wait', 'forms-pawn'):
        k = rp(P + w)
        if k:
            forms = k.get('forms') or {}
            say('K %s: answered %s; refused %s' % (w, ', '.join(k.get('formsOk') or []) or 'none', '; '.join('%s (%s)' % (n, short(str((forms.get(n) or {}).get('error')), 80)) for n in k.get('formsRefused') or []) or 'none'))
    # ---- O
    g = rp(P + 'goal-99')
    if g:
        objs = (g.get('goal') or {}).get('objects') or {}
        say('O: score-goal stand-in: %s' % '; '.join('%s %s -> %s by %s' % (n, o.get('before'), o.get('after'), 'the field form' if (o.get('field') or {}).get('value') == 99 else ('the struct form' if (o.get('struct') or {}).get('value') == 99 else 'NEITHER form'))
                                                       for n, o in objs.items()))
    rc = rp(P + 'rounds-check')
    honoured = bool(rc and rc.get('honoured') is True)
    if rc:
        v = rc.get('values') or {}
        say('O: options honoured %s (rounds per role %s/%s, per match %s/%s, goal %s/%s, scores %s, winner %s)%s' % (
            'Y' if honoured else 'N', v.get('modePerRole'), v.get('statePerRole'), v.get('modePerMatch'), v.get('statePerMatch'), v.get('modeGoal'), v.get('stateGoal'),
            [(v.get('scores') or {}).get('t0'), (v.get('scores') or {}).get('t1')], v.get('winner'), '' if honoured else ': ' + short('; '.join(rc.get('why') or []), 200)))
    # ---- A
    adm = rp('script:mod/candidate/match-admission-2.js:admit-bots1')
    if adm:
        ok = adm.get('admitted') is True and not adm.get('errors')
        say('A: admission %s; MaxBots %s -> %s (asked %s)' % ('made' if ok else 'NOT made: ' + short('; '.join(adm.get('errors', [])), 160),
                                                             adm.get('maxBotsBefore'), adm.get('maxBotsRead'), adm.get('maxBotsAsked')), not ok)
        if not ok:
            letters['A'] = 'x'
    r3 = rp(U + 'round3:150')
    if r3:
        say('A: round 0 preparation %s%s' % ('reached' if r3.get('done') else 'NOT reached', ' (first seen already in state 4)' if r3.get('missed3') else ''))
    # ---- F
    f = rp(P + 'facts-f1')
    if f:
        players = f.get('players') or []
        say('F: %d players, %d bots (MaxBots %s); teams %s; bomb carrier %s; roles %s, offense %s; money %s; scores %s' % (
            len(players), len([p for p in players if p.get('bot') is True]), f.get('maxBots'), [p.get('team') for p in players], f.get('carrier'),
            f.get('teamRoles'), f.get('offense'), f.get('money'), f.get('scores')))
        for b in f.get('bombs') or []:
            say('F:   bomb %s at %s, pawn owner %s' % (short(b.get('name'), 50), b.get('place'), b.get('pawnOwner')))
    # ---- S
    s_idx = [i for i, (p, s) in enumerate(PLAN) if p == 'S' and s.startswith('bridge:')]
    r_idx = [i for i, (p, s) in enumerate(PLAN) if p == 'R' and s.startswith('bridge:')]
    patterns = {'recoverylocal': r'Recovery configured=([01])', 'localpresentation': r'Local presentation groups=([0-9]+)', 'restoreweapons': r'Original weapon initialization (enabled)'}
    for label, idx in (('S', s_idx), ('R', r_idx)):
        for i in idx:
            if i in bridge_text:
                w = PLAN[i][1][7:]
                m = re.search(patterns[w], bridge_text[i])
                say('%s: bridge %s: %s' % (label, w, m.group(1) if m else 'its line NOT in the log'))
    for suffix, label in (('', 'S'), (':r1', 'R')):
        for step, key in STEPS:
            r = rp('script:mod/candidate/%s.js%s' % (step, suffix))
            if r:
                say('%s: step %s %s=%s%s' % (label, step, key, r.get(key), '' if r.get(key) is True else '; ' + short(str(r.get('error', '')), 140)))
    b = rp(P + 'bodies-s1')
    if b:
        say('S: %d bodies, held %s; controller Role %s authority %s; bodies [Role, authority] %s; nearest start %s' % (
            len(b.get('bodies') or []), b.get('heldIndex'), (b.get('controller') or {}).get('pcRole'), (b.get('controller') or {}).get('pcAuthority'),
            [[x.get('role'), x.get('authority')] for x in b.get('bodies') or []], b.get('start')))
    # ---- B (and the bots in R)
    for when, a_, c_ in (('b3', 'read-b3a', 'read-b3b'), ('b4', 'read-b4a', 'read-b4b'), ('r1', 'read-r1a', 'read-r1b')):
        s = rp(BOTS + 'stop-' + when)
        if s:
            say('B: stop at %s (round %s state %s): %d controllers; brain running before %s, after %s' % (
                when, (s.get('round') or {}).get('round'), (s.get('round') or {}).get('state'), len(s.get('stopped') or []),
                [x.get('before') for x in s.get('stopped') or []], [x.get('after') for x in s.get('stopped') or []]))
        a, c = rp(BOTS + a_), rp(BOTS + c_)
        if a and c:
            moved = []
            for x in a.get('bots') or []:
                y = next((z for z in c.get('bots') or [] if z.get('controller') == x.get('controller')), None)
                d = flat(place(x.get('place')), place((y or {}).get('place')))
                if d is not None:
                    moved.append(round(d, 1))
            say('B: %s: %d bot bodies read twice; travel %s cm -> standing still %s' % (when, len(moved), moved, ('Y' if moved and max(moved) < BOT_STILL_CM else 'N') if moved else '?'))

    def view_line(label, v):
        vw = v.get('view') or {}
        return '%s: control %s (from the pawn), camera %s (camera minus control %s), item in camera %s; weapon %s; Role %s authority %s%s' % (
            label, vw.get('control'), vw.get('camera'), vw.get('cameraMinusControl'), vw.get('item'), short(str(vw.get('weapon')), 40),
            (vw.get('roles') or {}).get('role'), (vw.get('roles') or {}).get('authority'),
            '' if v.get('fromCureReference') is None else '; %s cm from the cure\'s reference' % v.get('fromCureReference'))

    def turn_line(label, tr_):
        rec = tr_.get('record') or {}
        j = rec.get('judge') or {}
        return '%s turn: turned %s deg%s; camera minus control %s, walked %s cm, heading minus camera %s -> camera, control and walk agree %s; stop %s' % (
            label, rec.get('turnedBy'), ' (test aid: ' + str(rec.get('fallback')) + ')' if rec.get('fallback') else '', j.get('cameraMinusControl'),
            j.get('walked'), j.get('headingMinusCamera'), 'Y' if j.get('holds') else 'N', rec.get('stopReason'))
    # ---- V
    v = rp(P + 'view-v0')
    if v:
        say(view_line('V v0', v))
    tv = rp(U + 'result-turn-v0:6')
    if tv:
        say(turn_line('V v0', tv))
    # ---- C
    held = None
    for w in CURES:
        c = rp(U + 'result-' + w + ':25')
        if not c:
            continue
        rec = c.get('record') or {}
        j = rec.get('judge') or {}
        checks = j.get('checks') or {}
        # The reader re-applies the terms' numbers to the probe's own distances.
        ref_from = j.get('referenceFromBefore')
        decided = isinstance(ref_from, (int, float)) and ref_from > DIFF_CM
        within = all(isinstance((checks.get(k) or {}).get('fromReference'), (int, float)) and checks[k]['fromReference'] <= HOLD_CM for k in 'abcd')
        roles = bool((checks.get('a') or {}).get('roles3') and (checks.get('d') or {}).get('roles3'))
        holds = decided and within and roles and rec.get('restored') is True
        say('C %s: Role 2 stood %s ms%s; reference %s (from before %s cm); a/b/c/d from the reference %s cm; roles 3 with authority at a and d %s; restored %s -> %s' % (
            w, rec.get('standMs'), ' (re-equip: pistol back at %s ms, %s)' % (rec.get('pistolBackAt'), rec.get('backWhy')) if rec.get('equip') else '',
            j.get('reference'), ref_from, [(checks.get(k) or {}).get('fromReference') for k in 'abcd'], 'Y' if roles else 'N', rec.get('restored'),
            j.get('verdict')))
        if holds != (j.get('holds') is True):
            say('C %s: the probe\'s verdict (%s) differs from the terms\' numbers applied here (%s)' % (w, j.get('holds'), holds), True)
        if holds and held is None:
            held = w
        pics = rec.get('pictures') or []
        if any(not ok for _, ok in pics):
            say('C %s: a picture the probe asked for was not taken: %s' % (w, [l for l, ok in pics if not ok]))
    if letters['C'] != 'x':
        say('C: the first cure that held: %s' % (held or 'none'))
    # ---- E
    e = rp(U + 'result-shoot-3:8')
    if e and e.get('found'):
        rec = e.get('record') or {}
        a = rec.get('aimRead') or {}
        say('E: target %s; aim written %s, read back control %s camera %s; angle to the chest %s deg (control) / %s deg (camera); shots %s; damage %s -> %s; clip %s -> %s -> %s' % (
            short(str(rec.get('target')), 40), rec.get('aim'), a.get('control'), a.get('camera'), a.get('angleControl'), a.get('angleCamera'),
            [[x.get('health'), x.get('armor')] for x in rec.get('shots') or [] if x], (rec.get('before') or {}).get('damageDone'), (rec.get('after') or {}).get('damageDone'),
            (rec.get('before') or {}).get('clip'), (rec.get('after') or {}).get('clip'), rec.get('reading')))
    elif rp(P + 'shoot-3:2'):
        say('E: not started: %s' % rp(P + 'shoot-3:2').get('why'))
    gb = rp(P + 'gate-bomb')
    if gb:
        say('G: Role 3 with authority before the bomb: %s%s' % ('Y' if gb.get('pass') else 'N', '' if gb.get('pass') else ' -> the bomb parts are skipped: ' + str(gb.get('skipWhy'))))
    # ---- P, L
    pb = rp(U + 'result-bomb-walk:10')
    if pb and pb.get('found'):
        rec = pb.get('record') or {}
        say('P: the bomb carried %s%s; walked from %s to %s' % ('Y' if rec.get('carried') else 'N', ' (' + str(rec.get('how')) + ')' if rec.get('carried') else '', rec.get('walkFrom'), rec.get('walkTo')))
    elif rp(P + 'bomb-walk:3'):
        say('P: %s' % (rp(P + 'bomb-walk:3').get('skipWhy') or rp(P + 'bomb-walk:3').get('why')))
    sw_ = rp(U + 'result-site-walk:8')
    if sw_ and sw_.get('found'):
        rec = sw_.get('record') or {}
        a = rec.get('after') or {}
        say('L: into the site %s; zone %s, on the ground %s, site state %s, can plant %s' % (rec.get('how'), short(str(a.get('zone')), 50), a.get('onGround'), a.get('siteState'), a.get('canPlant')))
    eb = rp(U + 'result-equip-bomb:6')
    if eb and eb.get('found'):
        say('L: the bomb in hand %s' % ('Y' if (eb.get('record') or {}).get('inHand') else 'N'))
    for w in ('plant', 'plant-fire'):
        pl = rp(U + 'result-%s:14' % w)
        if pl and pl.get('found'):
            rec = pl.get('record') or {}
            say('L: %s (%s held %s ms): planted %s%s' % (w, rec.get('action'), rec.get('holdMs'), 'Y' if rec.get('planted') else 'N',
                                                      ' at %s ms, fuse %s s' % (rec.get('plantedAt'), rec.get('fuse')) if rec.get('planted') else '; why: ' + str(rec.get('why'))))
    # ---- W, Q
    sw = rp(U + 'result-swaps:10')
    if sw:
        for i, x in enumerate((sw.get('record') or {}).get('swaps') or []):
            a = (x or {}).get('after') or {}
            say('W: swap %d: body %s -> %s, moved %s; Role %s, authority %s' % (i + 1, ((x or {}).get('before') or {}).get('held'), a.get('held'), 'Y' if (x or {}).get('moved') else 'N', a.get('role'), a.get('authority')))
    bw = rp(U + 'result-bots-watch:14')
    if bw and bw.get('found'):
        rec = bw.get('record') or {}
        say('Q: after the plant (%s ms after it was first seen at the end): a brain read running %s%s; travel %s' % (
            rec.get('plantSeenAgo'), 'Y' if rec.get('anyRunning') else 'N', ' (first at %s ms of the watch)' % rec.get('firstRunningAt') if rec.get('anyRunning') else '', rec.get('travel')))
    sp = rp(BOTS + 'stop-p1')
    if sp:
        say('Q: stop again: brain running before %s, after %s' % ([x.get('before') for x in sp.get('stopped') or []], [x.get('after') for x in sp.get('stopped') or []]))
    bt = rp(U + 'result-bots-travel:8')
    if bt and bt.get('found'):
        rec = bt.get('record') or {}
        say('Q: over the 5 s after the second stop: travel %s; a brain read running %s' % (rec.get('travel'), 'Y' if rec.get('anyRunning') else 'N'))
    # ---- R
    gr = rp(P + 'gate-rounds')
    if gr:
        say('R: the round after %s' % ('runs' if gr.get('pass') else 'skipped by its rule: ' + str(gr.get('skipWhy'))))
    a5 = rp(P + 'after5')
    if a5:
        say('R: at state 5: scores %s, reason %s, winner %s, can start a new round %s, bomb exploded %s; bodies [health, alive] %s' % (
            a5.get('scores'), a5.get('reason'), a5.get('winner'), a5.get('canStartNewRound'), a5.get('exploded'), [[x.get('health'), x.get('alive')] for x in a5.get('bodies') or []]))
    for lab in ('a', 'b'):
        r = rp(P + 'r1-read-' + lab)
        if r:
            say('R r1-read-%s: %s bodies (%s new), held %s; all Role 3 with authority %s; bodies [Role, authority, fixed-tick authority] %s; first person %s, view target the pawn %s; money %s; scores %s' % (
                lab, r.get('count'), r.get('newBodies'), r.get('held'), r.get('rolesAll3'), [[x.get('role'), x.get('authority'), x.get('fixedTickAuthority')] for x in r.get('bodies') or []],
                r.get('firstPerson'), r.get('viewTargetIsPawn'), r.get('money'), r.get('scores')))
            say(view_line('R r1-read-%s view' % lab, r))
    v1 = rp(P + 'view-r1')
    if v1:
        say(view_line('R view-r1', v1))
    t1 = rp(U + 'result-turn-r1:6')
    if t1:
        say(turn_line('R r1', t1))
    fr = rp(P + 'facts-r1')
    if fr:
        say('R facts-r1: bombs %s; money %s; scores %s; goal %s; rounds %s; roles %s' % (
            [[b.get('place'), b.get('pawnOwner')] for b in fr.get('bombs') or []], fr.get('money'), fr.get('scores'), fr.get('goal'), fr.get('rounds'), fr.get('teamRoles')))
    z = rp(P + 'end')
    if z:
        say('Z: bots left %s; test aids used %d; held body %s; planted %s; honoured %s; changes %d' % (
            [x.get('running') for x in z.get('bots') or []], len(z.get('testAidsUsed') or []), z.get('held'), z.get('planted'), z.get('honoured'), len(z.get('changes') or [])))
    # ---- the round guard, read from every reply
    for i, r in replies.items():
        rd = (r or {}).get('round') or {}
        if rd.get('state') == 5 and rd.get('round') == 0 and not honoured:
            say('round state 5 read in round 0 in %s while the options were not honoured' % PLAN[i][1], True)
            break
    for i, r in replies.items():
        rd = (r or {}).get('round') or {}
        if (rd.get('round') == 1 and rd.get('state') == 5) or (isinstance(rd.get('round'), int) and rd.get('round') > 1) or (rd.get('match') not in (None, 'InProgress', 'WaitingToStart')):
            say('a reply read %s (round %s, state %s): past what the terms allow' % (PLAN[i][1], rd.get('round'), rd.get('state')), True)
            break
    # ---- pictures and the guards
    asked = sum(1 for i, r in replies.items() if PLAN[i][1].startswith(SHOT) and r.get('taken') is True)
    own = 0
    for w in CURES:
        c = rp(U + 'result-' + w + ':25')
        if c:
            own += sum(1 for _, ok in (c.get('record') or {}).get('pictures') or [] if ok)
    pics = re.search(r'pictures: ([0-9]+) moved to logs', transcript)
    say('pictures: %s moved to logs; %d by the picture stages and %d by the probe during the cures' % (pics.group(1) if pics else 'none', asked, own),
        (int(pics.group(1)) if pics else 0) != asked + own)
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
    parts = ' '.join('%s=%s' % (k, letters[k]) for k in PARTS)
    complete = all(v in ('r', 's') for v in letters.values()) and not marked
    print('PARTS %s (r ran and read, s skipped by its stated rule, x not run or not read)' % parts)
    print('ANSWER %s; %s; marked %d' % ('complete' if complete else 'INCOMPLETE', tag, len(marked)))
    return 0 if complete else 1


if __name__ == '__main__':
    sys.exit(main())
