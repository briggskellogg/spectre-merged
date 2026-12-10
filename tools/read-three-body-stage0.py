"""Read the result files of the three-body stage 0 session (the reading run). File-only.

usage: read-three-body-stage0.py <tag> [--full] [--logs DIR]

Reads logs/feel-<tag>-script-<n>-three-body-{facts,look,keys}-<word>.json and
feel-<tag>-script-<n>-screen-shot-<word>.json (written by the runner's 'script:' stage),
logs/hands-off-<tag>.txt, logs/range-setup-result-<tag>.txt, logs/series-<tag>.txt and the
two settings lists logs/<tag>-settings-before.txt / -after.txt (written by
tools/pending/three-body/stage0/run-stage0.cmd), and prints every reading of
tools/pending/three-body/stage0/terms.md as one line:  mark | reading | value | file: field

Marks:  ok        the field is there and holds a value
        null      the field is there and the game answered "nothing"
        ERROR     the probe could not read it (the value is its 'ERROR: ...' text), or the
                  value is not the one the terms make a condition of a valid reading (the
                  line then says which value the terms need)
        MISSING   the file or the field is not there
--full prints long values whole and lists every material parameter.
Exit code 1 if a reading of the terms is MISSING or ERROR, else 0.
"""
import glob
import json
import os
import re
import sys

MISSING = object()
counts = {'ok': 0, 'null': 0, 'ERROR': 0, 'MISSING': 0}
FULL = False


def dig(obj, path):
    for key in path:
        if isinstance(obj, dict) and key in obj:
            obj = obj[key]
        elif isinstance(obj, list) and isinstance(key, int) and -len(obj) <= key < len(obj):
            obj = obj[key]
        else:
            return MISSING
    return obj


def mark_of(value):
    if value is MISSING:
        return 'MISSING'
    if value is None:
        return 'null'
    if isinstance(value, str) and value.startswith('ERROR: '):
        return 'ERROR'
    return 'ok'


def show(value):
    if value is MISSING:
        return '-'
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return text if FULL or len(text) <= 96 else text[:93] + '...'


def line(reading, value, where, counted=True, null_ok=True):
    mark = mark_of(value)
    if mark == 'null' and not null_ok:
        mark = 'MISSING'
    if counted:
        counts[mark] += 1
    flag = '!!' if mark in ('ERROR', 'MISSING') else '  '
    print('%s %-7s | %-56s | %s | %s' % (flag, mark, reading[:56], show(value), where))


def need(reading, value, where, wanted, wanted_text=None, **kw):
    """A line whose value the terms make a condition: anything else is an ERROR, not a reading."""
    if value is not MISSING and value is not None and mark_of(value) != 'ERROR':
        try:
            fits = wanted(value) if callable(wanted) else (type(value) is type(wanted) and value == wanted)
        except (TypeError, ValueError):
            fits = False
        if not fits:
            value = 'ERROR: %s (the terms need: %s)' % (show(value), wanted_text or json.dumps(wanted))
    line(reading, value, where, null_ok=False, **kw)


def note(text):
    print('           ' + text)


def head(text):
    print()
    print('== ' + text)


class Run:
    def __init__(self, logs, tag):
        self.logs, self.tag, self.files = logs, tag, []
        pattern = re.compile(r'feel-%s-script-(\d+)-(three-body-(?:facts|look|keys)|screen-shot)(?:-(.+))?\.json$' % re.escape(tag))
        for path in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
            found = pattern.search(os.path.basename(path))
            if not found:
                continue
            try:
                with open(path, encoding='utf-8-sig') as handle:
                    data = json.load(handle)
            except (OSError, ValueError) as problem:
                data = {'error': 'ERROR: file not readable as JSON: %s' % problem}
            self.files.append({'n': int(found.group(1)), 'probe': found.group(2), 'word': found.group(3) or '',
                               'name': os.path.basename(path), 'data': data})
        self.files.sort(key=lambda f: f['n'])

    def all(self, probe, word):
        return [f for f in self.files if f['probe'] == probe and f['word'] == word]

    def text(self, name):
        try:
            with open(os.path.join(self.logs, name), encoding='utf-8-sig', errors='replace') as handle:
                return handle.read().splitlines()
        except OSError:
            return None


def field(f, path):
    return MISSING if f is None else dig(f['data'], path)


def where(f, path):
    return ('%s: %s' % (f['name'], '.'.join(str(p) for p in path))) if f else '(no such file)'


def put(reading, f, path, **kw):
    line(reading, field(f, path), where(f, path), **kw)


LOADED = r'v68\): 40 setup steps'


def session(run):
    head('The session itself (what must not have changed)')
    name = 'hands-off-%s.txt' % run.tag
    lines = run.text(name)
    if lines is None:
        line('transcript', MISSING, name)
        lines = []
    def last(pattern):
        hits = [l for l in lines if re.search(pattern, l)]
        return hits[-1].split('] ', 1)[-1] if hits else MISSING
    loaded = last(r'practice range loaded')
    this_session = loaded is not MISSING and re.search(LOADED, loaded) is not None
    need('range loaded, build and step count', loaded, name, lambda v: re.search(LOADED, v) is not None, '"... (NativeLocal, v68): 40 setup steps ..."')
    need('second range entry (before the gate)', last(r'reenter: '), name, lambda v: 'second range entry completed its in-game setup' in v, 'second range entry completed its in-game setup')
    need('how the session ended', last(r'^\[[^\]]*\] session \S+ (completed|stopped)'), name, lambda v: ' completed' in v, 'session ... completed')
    line('how the game ended', last(r'game exit code|no game process'), name)
    need("runner's copy-and-restore", last(r'saved settings (unchanged|changed)'), name,
         lambda v: re.search(r'Input\.ini|SpectreSettings\.sav', v) is None, 'neither Input.ini nor SpectreSettings.sav named; REPORT THIS TO THE OWNER')
    line('pictures collected', last(r'^\[[^\]]*\] pictures:'), name, counted=False)
    for l in lines:
        if re.search(r'gave no reply|script stage:|unknown stage|did not start|NOT A FULL RECORDING|ENDED|reenter skipped|could not be started|never started', l):
            note('transcript: ' + l[:170])
    # The setup result is a shared file with no mark of its session. The command copies it only if it was
    # written during this run; it is read here only if the transcript also says this session loaded the range.
    copy = 'range-setup-result-%s.txt' % run.tag
    steps = run.text(copy)
    if steps is None:
        line('setup steps, each ok', MISSING, copy)
    elif not this_session:
        line('setup steps, each ok', 'ERROR: not taken: the transcript has no "v68): 40 setup steps" line, so this file is not shown to be this session\'s', copy)
    else:
        final, second = {}, None
        for l in steps:
            parts = l.split('\t')
            if len(parts) >= 4 and parts[0].strip().isdigit():
                final[int(parts[0])] = (parts[2], parts[3])
                if int(parts[0]) == 1 and len(parts) > 4:
                    second = parts[4]
        bad = ['%d %s %s' % (i, v[0], v[1]) for i, v in sorted(final.items()) if v[1] != 'ok']
        value = '%d steps, last word of each: %s' % (len(final), 'all ok' if not bad else 'NOT OK: ' + '; '.join(bad))
        line('setup steps, each ok', value if len(final) == 40 and not bad else 'ERROR: ' + value, copy)
        # Step 2 (recovery-status.js) says in its own reply when it ran: the only reading of "at step 2" there is.
        try:
            reply = json.loads(second)
            line('setup step 2: world time and bodies', {'world-time': reply.get('worldTime'), 'avatars': len(reply.get('avatars') or [])}, copy + ': second step', counted=False)
        except (TypeError, ValueError):
            pass
    series = run.text('series-%s.txt' % run.tag) or []
    def said(pattern):
        hits = [re.search(pattern, l) for l in series]
        hits = [h for h in hits if h]
        return hits[-1] if hits else None
    kept = said(r'fresh copy of the saved settings: (\d+) files? copied to (\S+)')
    line('fresh copy of the saved settings before the run', ('%s files in %s' % (kept.group(1), kept.group(2))) if kept else MISSING, 'series-%s.txt' % run.tag)
    before, after = run.text('%s-settings-before.txt' % run.tag), run.text('%s-settings-after.txt' % run.tag)
    if before is None or after is None:
        line('saved settings files, hashes before = after', MISSING, '%s-settings-before.txt / -after.txt' % run.tag)
    else:
        keys = [l for l in before if re.search(r'Input\.ini|SpectreSettings\.sav', l)]
        same = before == after and len(before) > 0
        differ = sorted(set(before) ^ set(after))
        value = ('%d files, identical; key files listed: %d' % (len(before), len(keys))) if same else 'ERROR: lists differ: ' + ' | '.join(d[-60:] for d in differ[:6])
        if same and len(keys) < 2:
            value = 'ERROR: %s; Input.ini and SpectreSettings.sav are not both in the list, so the check did not see the key files' % value
        line('saved settings files, hashes before = after', value, '%s-settings-before.txt / -after.txt' % run.tag)
    shots_before, shots_after = said(r"pictures folder before the run: (\d+) files"), said(r"pictures folder after the run: (\d+) files")
    if shots_before and shots_after:
        pair = '%s files before, %s after' % (shots_before.group(1), shots_after.group(1))
        line("the engine's pictures folder as before", pair if shots_before.group(1) == shots_after.group(1) else 'ERROR: ' + pair + ' (pictures of this run were left in the folder under the saved-game data)', 'series-%s.txt' % run.tag)
    else:
        line("the engine's pictures folder as before", MISSING, 'series-%s.txt' % run.tag)


def numbers(run):
    reads = run.all('three-body-facts', 'read')
    f = reads[0] if reads else None
    head('1. The numbers')
    put('game mode object', f, ['mode', 'object'])
    put('game mode class', f, ['mode', 'class-name'])
    put('game mode MaxAvatarsPerPlayer', f, ['mode', 'max-avatars-per-player'])
    put('game mode InitialAvatarsPerPlayer', f, ['mode', 'initial-avatars-per-player'])
    put('game mode bCanRecycleExistingAvatars', f, ['mode', 'can-recycle-existing-avatars'], counted=False)
    put('game mode options string', f, ['mode', 'options-string'])
    put('game state GetMaxAvatarsPerPlayer()', f, ['game-state', 'max-avatars-per-player'])
    put("the same through the script's own reader", f, ['game-state', 'max-avatars-by-script-reader'])
    head("2. The player's bodies")
    put('avatar states in the list', f, ['player', 'avatar-states'])
    put('body in control', f, ['player', 'in-control'])
    put('index of the body in control', f, ['player', 'in-control-index'])
    bodies = field(f, ['player', 'bodies'])
    if isinstance(bodies, list):
        for i, b in enumerate(bodies):
            row = MISSING if not isinstance(b, dict) else {k: b.get(k) for k in ('index', 'avatar-id', 'primary', 'in-control', 'is-next', 'alive', 'hidden', 'pawn')}
            flaws = [k for k, v in (row.items() if isinstance(row, dict) else []) if mark_of(v) == 'ERROR']
            line('body %d' % i, ('ERROR: fields ' + ','.join(flaws) + ' ' + show(row)) if flaws else row, where(f, ['player', 'bodies', i]))
    else:
        line('bodies', bodies, where(f, ['player', 'bodies']))
    put('next uncontrolled body, first reading', f, ['player', 'next', 'first'])
    put('next uncontrolled body, second reading', f, ['player', 'next', 'second'])
    put('both readings the same', f, ['player', 'next', 'same'])
    put('index of the next body', f, ['player', 'next', 'body-index'])
    g = reads[1] if len(reads) > 1 else None
    put('a moment apart: same as the call before', g, ['player', 'next', 'earlier', 'same'], null_ok=False)
    put('a moment apart: milliseconds between', g, ['player', 'next', 'earlier', 'ms-ago'], null_ok=False)
    put('typeof UpdateNextAvatarState (never called)', f, ['player', 'next', 'update-kind'])
    m = (run.all('three-body-facts', 'members') or [None])[0]
    put('member names read (count)', m, ['members', 'names'])
    line('plain / rewritten names', [field(m, ['members', 'plain']), field(m, ['members', 'rewritten'])] if m else MISSING, where(m, ['members', 'plain']), counted=False)
    line('engine getters / getters written in script', [field(m, ['members', 'engine-getters']), field(m, ['members', 'script-getters'])] if m else MISSING, where(m, ['members', 'engine-getters']), counted=False)
    put('names containing NextAvatar or Uncontrolled', m, ['members', 'matches'])
    matches = field(m, ['members', 'matches'])
    for row in matches if isinstance(matches, list) else []:
        note('member %s: %s%s%s' % (row.get('key'), row.get('kind'), ', has a setter' if row.get('has-setter') else '', (', holds ' + str(row.get('holds'))) if 'holds' in row else ''))
    needles = field(m, ['members', 'needles'])
    if isinstance(needles, list) and any(isinstance(n, dict) and n.get('rewritten-by-the-engine') for n in needles):
        note('!! the engine rewrote a search word: the search was for one rewritten name, not for a part of plain names')
    lookups = field(m, ['members', 'lookups'])
    for row in lookups if isinstance(lookups, list) else []:
        note('asked by full name %s (spelled %s): %s%s' % (row.get('label'), row.get('spelled'), row.get('kind'), (', holds ' + str(row.get('holds'))) if 'holds' in row else ''))
    if field(m, ['members', 'truncated']) is True:
        note('!! the member list was cut by its bound')
    head('3. The dummy and every other player state')
    put('other player states found', f, ['others-count'])
    others = field(f, ['others'])
    for i, o in enumerate(others if isinstance(others, list) else []):
        for label, key in (('object', 'object'), ('is a bot', 'bot'), ('avatar states', 'avatar-states'), ('pawns', 'pawns'),
                           ('live pawns', 'live-pawns'), ('hidden pawns', 'hidden-pawns'), ('pawns in the world it owns', 'world-pawns-owned'),
                           ('index of its primary body', 'primary-index'), ('index of its active body', 'active-index')):
            put('other %d: %s' % (i, label), f, ['others', i, key])
        for key in ('primary-weapons', 'secondary-weapons', 'armor'):
            put('other %d: loadout stored: %s length' % (i, key), f, ['others', i, 'loadout', 'stored', key])
        rows = o.get('bodies') if isinstance(o, dict) else None
        for j, b in enumerate(rows if isinstance(rows, list) else []):
            row = {k: b.get(k) for k in ('avatar-id', 'primary', 'is-active-state', 'alive', 'hidden', 'controller')} if isinstance(b, dict) else b
            line('other %d: body %d' % (i, j), row, where(f, ['others', i, 'bodies', j]), counted=False)
    put('player pawns in the world', f, ['world-pawns', 'count'])
    head('4. The loadout arrays and the HUD store')
    for key in ('primary-weapons', 'secondary-weapons', 'armor'):
        put('loadout stored: %s length' % key, f, ['loadout', 'stored', key])
    # The built record has one entry per valid avatar state by construction (bundle 80564-80572): it cannot disagree.
    line('loadout built now (always one per body)', field(f, ['loadout', 'built']), where(f, ['loadout', 'built']), counted=False)
    put('route to the HUD store (a fixed text)', f, ['hud', 'route'], counted=False)
    need('HUD store reached by that route', field(f, ['hud', 'store-kind']), where(f, ['hud', 'store-kind']), 'object')
    put("HUD: avatar stores of the local player's store", f, ['hud', 'local-avatar-stores'])
    put("HUD: active body of the local player's store", f, ['hud', 'local-active-avatar-id'])
    put("HUD: primary body of the local player's store", f, ['hud', 'local-primary-avatar-id'], counted=False)
    put('HUD: player stores', f, ['hud', 'players'], counted=False)
    put('HUD: avatar stores of all players', f, ['hud', 'all-avatar-stores'], counted=False)
    put("team colour function for the owner's team", f, ['colour', 'ability-team-colour'])
    put("owner's team", f, ['colour', 'team'])
    put('client flag (the gate before the trail colour)', f, ['colour', 'is-client'])
    if len(reads) > 1:
        head('The later readings (the body in control and the next body after each part)')
        for r in reads[1:]:
            line('script %d: in control / next' % r['n'], [field(r, ['player', 'in-control']), field(r, ['player', 'next', 'first'])], r['name'], counted=False)


def look(run):
    files = [f for f in run.files if f['probe'] == 'three-body-look']
    passes, current = [], None
    for f in files:
        if f['word'] == 'start':
            current = {'start': f}
            passes.append(current)
        elif current is not None:
            current.setdefault(f['word'], f)
    head("5. The puck's look (pass 1: the runner's puck stage; pass 2: its gate stage)")
    if not passes:
        line('look probe started', MISSING, 'feel-%s-script-<n>-three-body-look-start.json' % run.tag)
    # A thing counts where it was first seen: the gate pass is the second chance for what the puck stage did not show.
    counting = {}
    for kind in ('hand', 'flight', 'disc'):
        seen_in = [i for i, p in enumerate(passes, 1) if field(p.get(kind), ['subject', 'seen']) is True]
        counting[kind] = seen_in[0] if seen_in else 1
    with_materials = [i for i, p in enumerate(passes, 1) if any(w.startswith('materials-') and field(f, ['materials']) for w, f in p.items())]
    for number, p in enumerate(passes, 1):
        c = p.get('collect')
        print('  -- pass %d' % number)
        put('watch: how it ended', c, ['state', 'why'], counted=False)
        put('trail colour at each change in flight', c, ['state', 'trail-samples'], counted=False)
        for kind in ('hand', 'flight', 'disc'):
            s = p.get(kind)
            counted = number == counting[kind]
            put('%s: seen' % kind, c, ['state', 'subjects', kind, 'seen'], counted=False)
            if field(s, ['subject', 'seen']) is not True:
                line('%s: reading' % kind, MISSING if s is None else 'ERROR: not seen in this pass', where(s, ['subject']), counted=counted)
                continue
            put('%s: settled reading' % kind, s, ['subject', 'settled'], counted=False)
            put('%s: class' % kind, s, ['subject', 'class-name'], counted=counted)
            put('%s: slots changed since first sight' % kind, s, ['subject', 'slots-changed-since-first-sight'], counted=False)
            meshes = field(s, ['subject', 'meshes'])
            if isinstance(meshes, list):
                for i, m in enumerate(meshes):
                    base = ['subject', 'meshes', i]
                    put('%s mesh %d: component' % (kind, i), s, base + ['component'], counted=counted)
                    put('%s mesh %d: mesh asset' % (kind, i), s, base + ['mesh-asset'], counted=counted)
                    put('%s mesh %d: material slots' % (kind, i), s, base + ['slot-count'], counted=counted)
                    put('%s mesh %d: material per slot' % (kind, i), s, base + ['slots'], counted=counted)
            else:
                line('%s: mesh components' % kind, meshes, where(s, ['subject', 'meshes']), counted=counted)
            effects = field(s, ['subject', 'niagara'])
            if isinstance(effects, list):
                if not effects:
                    line('%s: Niagara components' % kind, 'none on this actor', where(s, ['subject', 'niagara']), counted=False)
                for i, e in enumerate(effects):
                    base = ['subject', 'niagara', i]
                    put('%s effect %d: asset' % (kind, i), s, base + ['asset'], counted=counted)
                    put("%s effect %d: value of 'Color'" % (kind, i), s, base + ['colour-parameter'], counted=False)
                    put('%s effect %d: user parameters' % (kind, i), s, base + ['user-parameters'], counted=False)
            else:
                line('%s: Niagara components' % kind, effects, where(s, ['subject', 'niagara']), counted=counted)
            if kind == 'hand':
                put('hand: throw state at the reading', s, ['subject', 'throw-state'], counted=False)
                put("hand: the ability's projectile mesh", s, ['subject', 'ability-projectile-mesh'], counted=False)
                put('hand: that mesh attached to the body', s, ['subject', 'attached-puck-meshes'], counted=False)
            if kind == 'flight':
                put('flight: bShowProjectileTrail', s, ['subject', 'show-trail'], counted=counted)
                put('flight: client flag', s, ['subject', 'is-client'], counted=counted)
                put("flight: the trail's colour", s, ['subject', 'trail-colour'], counted=counted)
                put('flight: team colour function, thrower', s, ['subject', 'ability-team-colour'], counted=counted)
        pages = field(c, ['state', 'material-pages'])
        got = sorted((w, f) for w, f in p.items() if w.startswith('materials-'))
        if isinstance(pages, int) and pages > len([1 for w, f in got if field(f, ['beyond-last-page']) is not True]):
            note('!! the probe holds %d pages of materials and fewer were asked for' % pages)
        seen = 0
        for w, f in got:
            for m in field(f, ['materials']) if isinstance(field(f, ['materials']), list) else []:
                seen += 1
                def count(key):
                    v = m.get(key)
                    return len(v) if isinstance(v, list) else ('-' if v is None else 'ERROR')
                value = {'parent': m.get('parent'), 'base': m.get('base-material'), 'instance': m.get('is-instance'),
                         'scalars': count('scalars'), 'vectors': count('vectors'), 'textures': count('textures')}
                line('material %s' % str(m.get('path', '?')).rsplit('/', 1)[-1], value, '%s: %s' % (f['name'], m.get('path')), counted=False)
                for key in ('scalars', 'vectors', 'textures'):
                    rows = m.get(key)
                    if isinstance(rows, str):
                        note('  %s: %s' % (key, rows))
                    elif isinstance(rows, list) and rows:
                        names = [json.dumps(r, separators=(',', ':')) if FULL else (r[0] if isinstance(r, list) and r else str(r)) for r in rows]
                        note('  %s: %s' % (key, ' '.join(names)))
        line('materials described', seen if seen else MISSING, 'three-body-look-materials-<n> of pass %d' % number,
             counted=number == (with_materials[0] if with_materials else 1))


def pictures(run):
    head('6. Pictures')
    # One list per script context: the list is lost at the level change between the two passes.
    states = run.all('screen-shot', 'state')
    asked = []
    for f in states:
        rows = field(f, ['asked'])
        for row in rows if isinstance(rows, list) else []:
            if row not in asked:
                asked.append(row)
        if field(f, ['asked-count']) is MISSING:
            line('pictures asked for', MISSING, where(f, ['asked-count']))
        elif isinstance(field(f, ['failed']), int) and field(f, ['failed']) > 0:
            note('!! %s: the engine refused %d pictures' % (f['name'], field(f, ['failed'])))
    if len(states) < 2:
        note('!! %d lists of pictures asked for; the session writes two (one before the level change, one at the end)' % len(states))
    line('pictures asked for (count, both lists)', len(asked) if states else MISSING, 'screen-shot-state: asked')
    files = sorted(glob.glob(os.path.join(run.logs, 'shot-%s-*.png' % run.tag)))
    line('picture files in logs', len(files) if files else MISSING, 'shot-%s-<nnn>.png' % run.tag)
    if states and files:
        pair = '%d files, %d asked' % (len(files), len(asked))
        line('picture files = pictures asked', pair if len(files) == len(asked) else 'ERROR: ' + pair + ' (the file numbers below cannot be trusted)', 'shot-%s-<nnn>.png' % run.tag)
    def named(pattern):
        return ['shot-%s-%03d.png (%s)' % (run.tag, i + 1, a[1]) for i, a in enumerate(asked) if isinstance(a, list) and len(a) > 1 and re.search(pattern, str(a[1]))]
    if states:
        # Only a picture asked for when the probe SAW the thing counts. A picture after the throw press may show no puck.
        for kind, pattern in (('in hand', r'^puck hand'), ('in flight', r'^puck flight'), ('landed disc', r'^puck disc')):
            hits = named(pattern)
            line('picture of the puck %s' % kind, hits if hits else MISSING, 'screen-shot-state: asked')
        line('pictures 60 and 200 ms after a throw press', named(r'^fire \+') or None, 'screen-shot-state: asked', counted=False)
        series = [i + 1 for i, a in enumerate(asked) if isinstance(a, list) and len(a) > 1 and re.match(r'^puck \d+$', str(a[1]))]
        if series:
            note('the timed series during the puck stage: shot-%s-%03d to -%03d' % (run.tag, series[0], series[-1]))
    note('whether the puck can be seen in a picture is for a person to judge')


def keys(run):
    head('7. The keys (original actions by name)')
    c = (run.all('three-body-keys', 'collect') or [None])[-1]
    started = (run.all('three-body-keys', 'run') or [None])[0]
    need('run started', field(started, ['run', 'started']), where(started, ['run', 'started']), True)
    need('how the run ended', field(c, ['state', 'why']), where(c, ['state', 'why']), 'finished')
    if field(c, ['state', 'running']) is True:
        note('!! the result was collected while the run was still under way')
    replies = [f for f in run.files if f['probe'] == 'three-body-keys' and field(f, ['state', 'base-now']) is not MISSING]
    final = replies[-1] if replies else None
    need('the range after the keys part (before the throws)', field(final, ['state', 'base-now']), where(final, ['state', 'base-now']), 'as before')
    put('milliseconds per timer tick (not the fixed tick)', c, ['state', 'ms-per-tick'], counted=False)
    put('getter used for "held"', c, ['setup', 'held-getter-kind'])
    put('swap machines found', c, ['setup', 'swap-machines'], counted=False)
    cases = field(c, ['cases'])
    by = {x.get('name'): (i, x) for i, x in enumerate(cases)} if isinstance(cases, list) else {}
    wanted = {
        'second-press': ['puck-in-hand-after-first-press', 'puck-in-hand-before-second-press', 'hand-before-second-press',
                         'puck-ability-active-before-second-press', 'throw-running-before-second-press', 'throw-state-before-second-press',
                         'second-press-put-the-puck-away', 'hand-after-second-press', 'puck-ability-active-after-second-press',
                         'throw-running-after-second-press', 'throw-state-after-second-press'],
        'swap-in-hand': ['moment-at-swap-press', 'puck-in-hand-at-swap-press', 'puck-pending-at-swap-press', 'throw-state-at-swap-press',
                         'puck-ability-active-at-swap-press', 'pressed-before-aiming', 'swap-started', 'swap-body-changed', 'swap-states'],
        'swap-in-aim': ['aiming-seen', 'swap-during-aim-started', 'puck-in-hand-before-cancel', 'cancel-put-the-puck-away',
                        'swap-after-cancel-started', 'swap-after-cancel-body-changed', 'swap-after-cancel-states'],
    }
    for name, fields in wanted.items():
        print('  -- case %s' % name)
        if name not in by:
            line('%s: case' % name, MISSING, where(c, ['cases']))
            continue
        i, x = by[name]
        if x.get('ran') is not True:
            line('%s: ran' % name, 'ERROR: not run (%s)' % (x.get('why') or 'the run stopped before it'), where(c, ['cases', i, 'ran']))
            continue
        for key in fields:
            path = ['cases', i, 'findings', key]
            if key == 'pressed-before-aiming' or (name, key) == ('swap-in-aim', 'aiming-seen'):
                # Terms, reading 7: if the moment was not caught, the case's answer does not count.
                need('%s: %s' % (name, key), field(c, path), where(c, path), True)
            else:
                put('%s: %s' % (name, key), c, path)
        if x.get('cut'):
            line('%s: run to its end' % name, 'ERROR: cut short (%s) and put back; its findings are not complete' % x.get('cut'), where(c, ['cases', i, 'cut']))
        for j, p in enumerate(x.get('presses') or []):
            value = {k: p.get(k) for k in ('action', 'hold-ms', 'ticks', 'held-yes', 'held-unreadable', 'first-yes-ms', 'yes-after-release')}
            line('%s: press %s, IsPlayerActionHeld' % (name, p.get('name')), value, where(c, ['cases', i, 'presses', j]), counted=p.get('name') in ('first', 'second'))
        put('%s: swap after the puck was put away' % name, c, ['cases', i, 'restore', 'swap-after-put-away-started'], counted=False)
        put('%s: put back, steps used' % name, c, ['cases', i, 'restore', 'steps'], counted=False)
        need('%s: put back, result' % name, field(c, ['cases', i, 'restore', 'base']), where(c, ['cases', i, 'restore', 'base']), 'as before')
        if x.get('left-behind'):
            line('%s: LEFT BEHIND' % name, 'ERROR: ' + str(x.get('left-behind')), where(c, ['cases', i, 'left-behind']))
    errors = field(c, ['state', 'errors'])
    if isinstance(errors, list) and errors:
        note('!! probe errors: ' + ' | '.join(str(e) for e in errors[:6]))
    # The per-tick record: every page the probe holds must have been fetched.
    held = field(c, ['row-pages'])
    pages = [f for f in run.files if f['probe'] == 'three-body-keys' and f['word'].startswith('rows-')]
    got = len([f for f in pages if isinstance(field(f, ['rows']), list) and field(f, ['beyond-last-page']) is not True])
    if isinstance(held, int):
        pair = '%d pages held, %d fetched' % (held, got)
        line('per-tick rows, all pages fetched', pair if got >= held else 'ERROR: ' + pair + ' (the record on disk is not whole)', where(c, ['row-pages']))
    else:
        line('per-tick rows, all pages fetched', held, where(c, ['row-pages']))
    if isinstance(field(c, ['state', 'dropped']), int) and field(c, ['state', 'dropped']) > 0:
        note('!! %d ticks came after the row bound was reached and were not kept' % field(c, ['state', 'dropped']))
    head('The wide look for a member that holds the next body (last stage)')
    s = (run.all('three-body-facts', 'slots') or [None])[-1]
    put('accessors read', s, ['slots', 'evaluated'], counted=False)
    put('getters written in script, counted and not read', s, ['slots', 'script-getters-left-alone'], counted=False)
    put('members whose value is the next body', s, ['slots', 'matches'], counted=False)
    matches = field(s, ['slots', 'matches'])
    for row in matches if isinstance(matches, list) else []:
        note('%s = %s (%s name%s)' % (row.get('path'), row.get('equals'), 'plain' if row.get('plain') else 'rewritten', ', descriptor has a setter' if row.get('has-setter') else ''))
    put("number members equal to the next body's avatar id (hints)", s, ['slots', 'id-matches-total'], counted=False)
    hints = field(s, ['slots', 'id-matches'])
    for row in hints if isinstance(hints, list) else []:
        note('%s = avatar id %s (%s name%s)' % (row.get('path'), show(field(s, ['slots', 'next-avatar-id'])), 'plain' if row.get('plain') else 'rewritten', ', descriptor has a setter' if row.get('has-setter') else ''))
    if field(s, ['slots', 'truncated']) is True:
        note('!! the look was cut by its bound; not read: ' + show(field(s, ['slots', 'holders-not-read'])))


def main(argv):
    global FULL
    args = [a for a in argv[1:] if not a.startswith('--')]
    FULL = '--full' in argv
    logs = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
    if len(args) != 1:
        print(__doc__)
        return 2
    run = Run(logs, args[0])
    print('three bodies, stage 0, tag %s: %d result files in %s' % (run.tag, len(run.files), logs))
    for f in run.files:
        flaw = field(f, ['error'])
        refused = field(f, ['refused'])
        if flaw is not MISSING or refused is not MISSING:
            note('!! %s answered: %s' % (f['name'], show(flaw if flaw is not MISSING else refused)))
    session(run)
    numbers(run)
    look(run)
    pictures(run)
    keys(run)
    print()
    print('readings of the terms: %d ok, %d null, %d ERROR, %d MISSING' % (counts['ok'], counts['null'], counts['ERROR'], counts['MISSING']))
    return 1 if counts['ERROR'] or counts['MISSING'] else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
