"""Read the result files of session matchfacts1 (the read-only facts for a real map: Part A in the practice range with
the three bodies, Part B on Greenbelt_P with the Defusal mode and the travel option MaxRoundsPerRole=1). File-only.

usage: read-matchfacts1.py <tag> [--logs DIR]

Terms: tools/pending/match/facts1/terms.md. The probes: mod/probe/match-facts.js (words range, map-1 to map-5) and
mod/probe/match-load-2.js (the travel word). The session passes when every read was answered: the facts are findings
either way. A cell that says 'not there' (a routine, class or field the game does not have) IS an answer; a cell that
says 'error: ...' (a read that threw), a reply that is missing, refused (but map-5, whose refusal says where the client
is), paged or unreadable is NOT.

Prints one line per fact: mark | fact | value | file: field. A line marked !! is a read the answer needs that is
missing or not answered; it carries the letter of its group: R the route (the range entry, the leave, the travel),
A Part A (the range), B Part B (the map), E the end (map-5), G the guards (the runner's saved-settings line, the
database folder's times, the session patch out). Then the line OPEN with what was read for each open question, and
last the line ANSWER: "complete" when no line is marked, otherwise "incomplete" with the first marked group and line.
Exit code 0 only when complete. The project folder is never printed.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
F = 'script:mod/probe/match-facts.js:'
L = 'script:mod/probe/match-load-2.js:'
TRAVEL_WORD = 'travel-level-long-Greenbelt_P-rounds1'
# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command. Waits in seconds after
# each stage are the stage's fourth part. The runner numbers the script stages from 1 in this order.
STAGES = ['threebody', F + 'range', 'leave', L + TRAVEL_WORD + ':30', F + 'map-1:30', F + 'map-2:30', F + 'map-3:30', F + 'map-4:36', F + 'map-5']
SCRIPTS = [s for s in STAGES if s.startswith('script:')]


def file_of(stage, n):
    parts = stage.split(':')
    base = os.path.splitext(os.path.basename(parts[1]))[0]
    return 'feel-%%s-script-%d-%s%s.json' % (n, base, ('-' + parts[2]) if len(parts) > 2 and parts[2] else '')


FILES = {s.split(':')[2]: file_of(s, i + 1) for i, s in enumerate(SCRIPTS)}
MAPS = ['map-1', 'map-2', 'map-3', 'map-4', 'map-5']


class Out:
    def __init__(self):
        self.rows = []
        self.first = None

    def line(self, mark, fact, value, where, group=''):
        if mark == '!!' and self.first is None:
            self.first = '%s: %s' % (group, fact)
        self.rows.append('%s | %s | %s | %s' % ((mark + group) if mark == '!!' else '  ', fact, value, where))


def short(v, n=160):
    s = v if isinstance(v, str) else json.dumps(v, separators=(',', ':'))
    return s if len(s) <= n else s[:n - 3] + '...'


def answered(v):
    return v is not None and not (isinstance(v, str) and v.startswith('error: '))


def dct(v):
    # A part of a reply that should be an object but is a cell ('error: ...', 'none', 'not there'): read as empty, so the
    # line that needs it is marked, and the reader never stops on it.
    return v if isinstance(v, dict) else {}


MAP_LEVEL = 'Greenbelt_P'
MAP_MODE = 'BP_DefusalGameMode_C'


def load(logs, tag, name):
    path = os.path.join(logs, name % tag)
    if not os.path.exists(path):
        return None, 'missing'
    try:
        with open(path, 'r', encoding='utf-8') as handle:
            data = json.load(handle)
    except (OSError, ValueError) as e:
        return None, 'unreadable (%s)' % str(e)[:60]
    if not isinstance(data, dict):
        return None, 'not an object'
    return data, ''


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    tag = argv[1]
    logs = os.path.join(ROOT, 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
    out = Out()
    # ---- R: the route, from the runner's transcript
    tpath = os.path.join(logs, 'hands-off-%s.txt' % tag)
    lines = []
    if os.path.exists(tpath):
        with open(tpath, 'r', encoding='utf-8', errors='replace') as handle:
            lines = handle.read().splitlines()
    has = lambda pattern: [l for l in lines if re.search(pattern, l)]
    if not lines:
        out.line('!!', 'transcript', 'missing', 'hands-off-%s.txt' % tag, 'R')
    else:
        start = has(r'session %s starting: build v81, stages ' % re.escape(tag))
        planned = 'stages ' + ', '.join(STAGES) + ';'
        as_planned = bool(start) and planned in start[0]
        out.line('' if as_planned else '!!', 'session start (build v81, the planned stages)',
                 'as planned' if as_planned else ('other stages' if start else 'no start line'), 'transcript', 'R')
        ready = has(r'Three-body practice range loaded|Three-body Practice ready')
        out.line('' if ready else '!!', 'three-body range entered', 'yes' if ready else 'no ready line', 'transcript', 'R')
        menu = has(r'menu return: launcher reports the main menu ready again')
        out.line('' if menu else '!!', 'leave: the menu came back', 'yes' if menu else 'no', 'transcript', 'R')
        alive = has(r'after leaving: game still running 30 s after leaving the range')
        out.line('' if alive else '!!', 'the game ran on at the menu', 'yes' if alive else 'no', 'transcript', 'R')
        end = has(r'session %s (completed|stopped)' % re.escape(tag))
        out.line('', 'how the session ended', short(end[-1].split('] ', 1)[-1], 120) if end else 'no end line', 'transcript')
        exit_line = has(r'game exit code')
        if exit_line:
            itself = 'ENDED BY ITSELF' in exit_line[-1]
            out.line('!!' if itself else '', 'how the game ended', short(exit_line[-1].split('] ', 1)[-1], 120), 'transcript', 'R')
    status, why = load(logs, tag, 'feel-%s-three-body-status-1.json')
    out.line('', 'three-body status: max avatars per player', status.get('max-avatars') if status else why, 'feel-%s-three-body-status-1.json' % 'TAG')
    travel, why = load(logs, tag, FILES[TRAVEL_WORD])
    if not travel:
        out.line('!!', 'the travel to Greenbelt_P', why, FILES[TRAVEL_WORD] % 'TAG', 'R')
    else:
        asked = travel.get('travel-asked') is True
        t = travel.get('travel') if isinstance(travel.get('travel'), dict) else {}
        out.line('' if asked else '!!', 'the travel asked', 'yes' if asked else ('refused: ' + short(travel.get('refused') or travel.get('error') or '?', 100)), 'travel-asked / refused', 'R')
        out.line('', 'travel from', short((travel.get('where') or {}).get('level'), 40) + ', ' + short((travel.get('where') or {}).get('controller'), 70), 'where')
        out.line('', 'travel call and options', short(t.get('call'), 60) + ' | ' + short(t.get('options'), 120), 'travel.call / travel.options')
        out.line('', 'travel rounds asked and key', '%s / %s' % (t.get('rounds-asked'), t.get('rounds-key')), 'travel.rounds-asked / rounds-key')
    # ---- A: the range
    rng, why = load(logs, tag, FILES['range'])
    rfile = FILES['range'] % 'TAG'
    if not rng or rng.get('kind') != 'range' or rng.get('paged'):
        out.line('!!', 'the range reading', why or ('refused: ' + short(rng.get('refused'), 60) if rng.get('refused') else ('paged' if rng.get('paged') else short(rng.get('error') or rng, 80))), rfile, 'A')
    else:
        w = dct(rng.get('where'))
        out.line('' if answered(w.get('controller-class')) else '!!', 'range: the controller and its class', short(w.get('controller'), 70) + ' | ' + short(w.get('controller-class'), 70), rfile + ': where', 'A')
        out.line('', 'range: the controller role / authority', '%s / %s' % (w.get('controller-role'), w.get('controller-has-authority')), rfile + ': where')
        own = dct(rng.get('owner'))
        bodies = own.get('bodies')
        if not isinstance(bodies, list) or not bodies:
            out.line('!!', 'range: the owner\'s bodies', short(bodies), rfile + ': owner.bodies', 'A')
        else:
            out.line('' if len(bodies) == 3 else '!!', 'range: the owner\'s bodies', '%d (count %s)' % (len(bodies), own.get('body-count')), rfile + ': owner.bodies', 'A')
            for b in bodies:
                b = dct(b)
                a = b.get('avatar-state') if isinstance(b.get('avatar-state'), dict) else {}
                ab = b.get('abilities') if isinstance(b.get('abilities'), dict) else {}
                need = [b.get('role'), b.get('has-authority'), b.get('fixed-tick-authority'), a.get('local-holder'), ab.get('has-plant')]
                ok = all(answered(x) for x in need)
                out.line('' if ok else '!!', 'range body %s%s' % (b.get('index'), ' (controlled)' if b.get('controlled') == 1 else ''),
                         'role %s, remote %s, HasAuthority %s, fixed-tick authority %s, avatar state IsLocalStateHolder %s (its HasAuthority %s), swap machine IsLocalStateHolder %s, plant ability %s %s, abilities %s'
                         % (b.get('role'), b.get('remote-role'), b.get('has-authority'), b.get('fixed-tick-authority'), a.get('local-holder'), a.get('has-authority'),
                            ab.get('swap-machine-local-holder'), ab.get('has-plant'), short(ab.get('plant'), 60), ab.get('count')), rfile + ': owner.bodies[%s]' % b.get('index'), 'A')
        sites = dct(rng.get('sites'))
        ok = answered(sites.get('count')) and sites.get('class') in ('found', 'not there')
        out.line('' if ok else '!!', 'range: bomb sites (class JS_BombTargetZone)', 'class %s, count %s' % (sites.get('class'), sites.get('count') if sites else short(rng.get('sites'), 100)), rfile + ': sites', 'A')
        for x in sites.get('list') if isinstance(sites.get('list'), list) else []:
            x = dct(x)
            ok = all(answered(x.get(k)) for k in ('id', 'state', 'at', 'extent'))
            out.line('' if ok else '!!', '  range bomb site', 'id %s, state %s, at %s, bounds origin %s, extent %s' % (x.get('id'), x.get('state'), x.get('at'), x.get('origin'), x.get('extent')), rfile + ': ' + short(x.get('name'), 50), 'A')
        starts = dct(rng.get('team-starts'))
        out.line('', 'range: team starts', 'class %s, count %s' % (starts.get('class'), starts.get('count')), rfile + ': team-starts')
        plant = dct(rng.get('plant'))
        out.line('' if answered(plant.get('bodies-with-plant')) else '!!', 'range: plant ability (JSGA_PlantBomb class %s)' % plant.get('ability-class'),
                 'bodies with it: %s' % plant.get('bodies-with-plant'), rfile + ': plant', 'A')
        bomb = dct(rng.get('bomb'))
        out.line('' if answered(bomb.get('loaded')) else '!!', 'range: the bomb class by its path', '%s (default object %s, %s ms)' % (short(bomb.get('loaded'), 70), short(bomb.get('default-object'), 70), bomb.get('load-ms')), rfile + ': bomb', 'A')
        te = dct(rng.get('teams'))
        out.line('', 'range: team roles / offense team / owner team and side', '%s / %s / %s %s' % (te.get('team-roles'), te.get('offense-team'), te.get('owner-team'), te.get('owner-side')), rfile + ': teams')
        fr, fa = dct(rng.get('frames')), dct(rng.get('frames-after'))
        out.line('', 'range: fixed frame (before, after the reading)', '%s, %s (engine frame %s, %s)' % (fr.get('fixed-frame'), fa.get('fixed-frame'), fr.get('frame'), fa.get('frame')), rfile + ': frames')
        out.line('', 'range: cells not there / errors', '%s / %s %s' % (dct(rng.get('counters')).get('not-there'), dct(rng.get('counters')).get('cell-errors'), short(rng.get('errors') or [], 120)), rfile + ': counters')
    # ---- B: the map readings
    readings = {}
    for word in MAPS:
        data, why = load(logs, tag, FILES[word])
        readings[word] = (data, why)
    first = None
    for word in MAPS[:4]:
        data, why = readings[word]
        f = FILES[word] % 'TAG'
        if not data or data.get('kind') != 'map' or data.get('paged'):
            out.line('!!', 'map reading %s' % word, why or ('refused: %s (level %s)' % (data.get('refused'), (data.get('where') or {}).get('level')) if data.get('refused') else ('paged' if data.get('paged') else short(data.get('error') or data, 80))), f, 'B')
            continue
        if first is None:
            first = (word, data)
        m, s, fr, wh = dct(data.get('mode')), dct(data.get('state')), dct(data.get('frames')), dct(data.get('where'))
        # The planned route: Greenbelt_P with the Defusal mode. A reading of any other map or mode is not this session's.
        route = wh.get('level') == MAP_LEVEL and MAP_MODE in str(wh.get('mode-class'))
        out.line('' if route else '!!', 'map %s: the planned map and mode' % word, '%s | %s' % (short(wh.get('level'), 60), short(wh.get('mode-class'), 60)), f + ': where.level / where.mode-class', 'B')
        ok = all(answered(x) for x in (m.get('match-state'), m.get('max-rounds-per-role'), s.get('max-rounds-per-role'), fr.get('fixed-frame')))
        out.line('' if ok else '!!', 'map %s: level, match state, round state, remaining' % word, '%s, %s, %s, %s' % (wh.get('level'), m.get('match-state'), s.get('round-state'), s.get('remaining')), f + ': mode / state', 'B')
        out.line('', 'map %s: fixed frame, interpolation frame, engine frame, time' % word, '%s, %s, %s, %s' % (fr.get('fixed-frame'), fr.get('interpolation-frame'), fr.get('frame'), fr.get('epoch-ms')), f + ': frames')
    if first:
        word, d = first
        f = FILES[word] % 'TAG'
        w, m, s, te = dct(d.get('where')), dct(d.get('mode')), dct(d.get('state')), dct(d.get('teams'))
        out.line('' if answered(w.get('mode-class')) else '!!', 'map: mode and state classes', short(w.get('mode-class'), 60) + ' | ' + short(w.get('state-class'), 60), f + ': where', 'B')
        out.line('' if answered(m.get('max-rounds-per-role')) and answered(s.get('max-rounds-per-role')) else '!!', 'map: MaxRoundsPerRole (mode / state), overtime, per match',
                 '%s / %s, %s, %s' % (m.get('max-rounds-per-role'), s.get('max-rounds-per-role'), m.get('max-rounds-per-role-overtime'), m.get('max-rounds-per-match')), f + ': mode / state', 'B')
        out.line('', 'map: the mode\'s options', short(m.get('options'), 200), f + ': mode.options')
        out.line('' if all(answered(m.get(k)) for k in ('min-players-call', 'num-players', 'num-bots')) else '!!', 'map: MinPlayers (field / call), players, bots, waiting seconds',
                 '%s / %s, %s, %s, %s' % (m.get('min-players-field'), m.get('min-players-call'), m.get('num-players'), m.get('num-bots'), m.get('waiting-to-start-seconds')), f + ': mode', 'B')
        pl = d.get('players') or {}
        out.line('', 'map: player array (name, team, bot, avatars, bodies)', short(pl.get('list') if isinstance(pl, dict) else pl, 220), f + ': players')
        out.line('' if all(answered(te.get(k)) for k in ('owner-team', 'team-roles', 'owner-team-role')) else '!!', 'map: owner team, team roles, owner role, side',
                 '%s, %s, %s, %s (offense team %s; attacker index %s, defender index %s)' % (te.get('owner-team'), te.get('team-roles'), te.get('owner-team-role'), te.get('owner-side'),
                                                                                     te.get('offense-team'), te.get('attacker-team-index'), te.get('defender-team-index')), f + ': teams', 'B')
        ts = dct(d.get('team-starts'))
        out.line('' if answered(ts.get('count')) and ts.get('class') in ('found', 'not there') else '!!', 'map: team starts (class ASpectreTeamStart)',
                 'class %s, count %s, by StartingSpawnTeam %s' % (ts.get('class'), ts.get('count') if ts else short(d.get('team-starts'), 100), short(ts.get('by-starting-spawn-team'), 60)), f + ': team-starts', 'B')
        for t in (ts.get('list') or [])[:40] if isinstance(ts.get('list'), list) else []:
            t = dct(t)
            ok = all(answered(t.get(k)) for k in ('starting-spawn-team', 'spawn-team', 'at'))
            out.line('' if ok else '!!', '  team start', 'StartingSpawnTeam %s, SpawnTeam %s, GetTeam %s, at %s, yaw %s' % (t.get('starting-spawn-team'), t.get('spawn-team'), t.get('team'), t.get('at'), t.get('yaw')), f + ': ' + short(t.get('name'), 50), 'B')
        st = dct(d.get('sites'))
        out.line('' if answered(st.get('count')) and st.get('class') in ('found', 'not there') else '!!', 'map: bomb sites', 'class %s, count %s' % (st.get('class'), st.get('count') if st else short(d.get('sites'), 100)), f + ': sites', 'B')
        for x in (st.get('list') or []) if isinstance(st.get('list'), list) else []:
            x = dct(x)
            ok = all(answered(x.get(k)) for k in ('id', 'state', 'at', 'extent'))
            out.line('' if ok else '!!', '  bomb site', 'id %s, state %s, plant seconds %s, at %s, bounds origin %s, extent %s' % (x.get('id'), x.get('state'), x.get('plant-seconds'), x.get('at'), x.get('origin'), x.get('extent')), f + ': ' + short(x.get('name'), 50), 'B')
        own = dct(d.get('owner'))
        out.line('' if answered(w.get('pawn')) else '!!', 'map: the owner\'s pawn', short(w.get('pawn'), 80), f + ': where.pawn', 'B')
        bodies = own.get('bodies')
        out.line('' if answered(bodies) and bodies != 'none' else '!!', 'map: the owner\'s bodies', ('%d (count %s)' % (len(bodies), own.get('body-count'))) if isinstance(bodies, list) else short(bodies), f + ': owner.bodies', 'B')
        for b in bodies if isinstance(bodies, list) else []:
            b = dct(b)
            a = b.get('avatar-state') if isinstance(b.get('avatar-state'), dict) else {}
            ok = all(answered(x) for x in (b.get('role'), b.get('has-authority'), b.get('fixed-tick-authority')))
            out.line('' if ok else '!!', 'map body %s' % b.get('index'), 'role %s, HasAuthority %s, fixed-tick authority %s, avatar state IsLocalStateHolder %s, at %s'
                     % (b.get('role'), b.get('has-authority'), b.get('fixed-tick-authority'), a.get('local-holder'), b.get('at')), f + ': owner.bodies', 'B')
        for a in own.get('avatar-states') if isinstance(own.get('avatar-states'), list) else []:
            a = dct(a)
            out.line('', 'map avatar state %s' % a.get('index'), 'IsLocalStateHolder %s, HasAuthority %s, role %s, pawn %s' % (a.get('local-holder'), a.get('has-authority'), a.get('role'), short(a.get('pawn'), 50)), f + ': owner.avatar-states')
    # ---- E: the end (map-5): a reading, or a refusal that says where the client is
    data, why = readings['map-5']
    f5 = FILES['map-5'] % 'TAG'
    if not data:
        out.line('!!', 'the end (map-5)', why, f5, 'E')
    elif data.get('kind') == 'map' and not data.get('paged'):
        out.line('' if answered(dct(data.get('mode')).get('match-state')) else '!!', 'the end: level, match state, round state',
                 '%s, %s, %s' % (dct(data.get('where')).get('level'), dct(data.get('mode')).get('match-state'), dct(data.get('state')).get('round-state')), f5 + ': where / mode', 'E')
        out.line('', 'the end: fixed frame, players, bots', '%s, %s, %s' % (dct(data.get('frames')).get('fixed-frame'), dct(data.get('mode')).get('num-players'), dct(data.get('mode')).get('num-bots')), f5)
    elif data.get('refused') and isinstance(data.get('where'), dict) and answered(data['where'].get('level')):
        out.line('', 'the end: the client is no longer on a match map', 'refused (%s); level %s, controller %s' % (data.get('refused'), data['where'].get('level'), short(data['where'].get('controller'), 60)), f5 + ': where')
    else:
        out.line('!!', 'the end (map-5)', short(data.get('error') or data, 100), f5, 'E')
    # ---- G: the guards
    saved = has(r'saved settings (unchanged|changed by this run and restored)')
    out.line('' if saved else '!!', 'runner: saved settings', short(saved[-1].split('] ', 1)[-1], 160) if saved else 'no line', 'transcript', 'G')
    series = []
    spath = os.path.join(logs, 'series-%s.txt' % tag)
    if os.path.exists(spath):
        with open(spath, 'r', encoding='utf-8', errors='replace') as handle:
            series = handle.read().splitlines()
    # The series file is appended to by every try: only the lines of the last try (after its separator) count.
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else []
    out.line('' if sep else '!!', 'the command\'s series file (the last try)', ('%d lines' % len(series)) if sep else 'missing or no start line', 'series-%s.txt' % 'TAG', 'G')
    alarms = [l for l in series if '!!!!!' in l]
    out.line('!!' if alarms else '', 'the command\'s alarms in the last try', short(alarms[0], 160) if alarms else 'none', 'series-%s.txt' % 'TAG', 'G')
    sh = lambda pattern: [l for l in series if re.search(pattern, l)]
    for when in ('before', 'after'):
        p = os.path.join(logs, '%s-database-%s.txt' % (tag, when))
        text = ''
        if os.path.exists(p):
            with open(p, 'r', encoding='utf-8', errors='replace') as handle:
                text = handle.read().strip()
        good = text.startswith('database folder ') and ('newest ' in text or 'not there' in text)
        out.line('' if good else '!!', 'database folder %s the run (file times only)' % when, short(text.splitlines()[0] if text else 'missing', 200), '%s-database-%s.txt' % ('TAG', when), 'G')
    p = os.path.join(logs, '%s-database-after.txt' % tag)
    if os.path.exists(p):
        with open(p, 'r', encoding='utf-8', errors='replace') as handle:
            rows = handle.read().splitlines()[1:]
        out.line('', 'database files written during the run', '%d listed%s' % (len(rows), (': ' + short(', '.join(r.strip() for r in rows[:8]), 160)) if rows else ''), '%s-database-after.txt' % 'TAG')
    patch_out = sh(r'session patch taken out|are byte for byte as before the session, the patch is not in')
    out.line('' if patch_out else '!!', 'the session patch out, runner and launcher as before', 'yes' if patch_out else 'no line in the series file', 'series-%s.txt' % 'TAG', 'G')
    same = sh(r'the files the session depends on are as before')
    out.line('' if same else '!!', 'the probes, the reader and the steps as before', 'yes' if same else 'no line in the series file', 'series-%s.txt' % 'TAG', 'G')
    settings = sh(r'saved settings files are byte for byte as before the run|SAVED SETTINGS FILES DIFFER')
    out.line('', 'the command: saved settings before and after', short(settings[-1], 120) if settings else 'no line', 'series-%s.txt' % 'TAG')
    # ---- the open questions
    def q_site():
        if not rng or rng.get('kind') != 'range':
            return 'not read'
        s = dct(rng.get('sites'))
        if s.get('class') == 'not there':
            return 'not read: the site class is not there in the range\'s script'
        if not answered(s.get('count')):
            return 'not read (%s)' % short(s.get('count'), 60)
        return ('yes, %s' % s.get('count')) if s.get('count') else 'no (0 actors of JS_BombTargetZone)'

    def q_authority():
        if not rng or rng.get('kind') != 'range' or not isinstance((rng.get('owner') or {}).get('bodies'), list):
            return 'not read'
        b = [dct(x) for x in rng['owner']['bodies']]
        col = lambda k: ','.join(str(x.get(k)) for x in b)
        holder = ','.join(str((x.get('avatar-state') or {}).get('local-holder') if isinstance(x.get('avatar-state'), dict) else x.get('avatar-state')) for x in b)
        return 'HasAuthority %s; role %s; fixed-tick authority %s; avatar state IsLocalStateHolder %s' % (col('has-authority'), col('role'), col('fixed-tick-authority'), holder)

    def q_rounds():
        if not first:
            return 'not read'
        m, s = dct(first[1].get('mode')), dct(first[1].get('state'))
        a, b = m.get('max-rounds-per-role'), s.get('max-rounds-per-role')
        if a == 1 and b == 1:
            return 'yes (mode 1, state 1)'
        if not answered(a) or not answered(b):
            return 'not read (mode %s, state %s)' % (a, b)
        return 'no (mode %s, state %s; the default is 7)' % (a, b)

    def q_starts():
        if not first:
            return 'not read'
        t = dct(first[1].get('team-starts'))
        if t.get('class') == 'not there':
            return 'not read: the team start class is not there in the script'
        per = t.get('by-starting-spawn-team') if isinstance(t.get('by-starting-spawn-team'), dict) else {}
        if not answered(t.get('count')):
            return 'not read'
        both = per.get('0', 0) > 0 and per.get('1', 0) > 0
        return '%s (%s starts; by StartingSpawnTeam %s)' % ('yes' if both else 'no', t.get('count'), short(per, 60))

    def q_side():
        if not first:
            return 'not read'
        te = dct(first[1].get('teams'))
        return '%s (team %s, role %s, team roles %s)' % (te.get('owner-side'), te.get('owner-team'), te.get('owner-team-role'), te.get('team-roles'))

    for row in out.rows:
        print(row)
    print('OPEN | does the range hold a bomb site: %s | do the owner\'s bodies have authority in the range: %s | is MaxRoundsPerRole honoured: %s | are there team starts for both sides: %s | which side is the owner on: %s'
          % (q_site(), q_authority(), q_rounds(), q_starts(), q_side()))
    if out.first is None:
        print('ANSWER complete: every read was answered')
        return 0
    print('ANSWER incomplete: first missing %s' % out.first)
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
