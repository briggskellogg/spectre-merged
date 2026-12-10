"""Read the result files of the three-body stage 0 session (the reading run). File-only.

usage: read-three-body-stage0.py <tag> [--full] [--logs DIR]

Reads logs/feel-<tag>-script-<n>-three-body-{facts,look,keys}-<word>.json and
feel-<tag>-script-<n>-screen-shot-<word>.json (written by the runner's 'script:' stage),
logs/hands-off-<tag>.txt, logs/range-setup-result-<tag>.txt, logs/series-<tag>.txt and the
two settings lists logs/<tag>-settings-before.txt / -after.txt (written by
tools/pending/three-body/stage0/run-stage0.cmd), and prints every reading of
tools/pending/three-body/stage0/terms.md as one line:  mark | reading | value | file: field

The files are taken BY SCRIPT NUMBER, as the stage table of the terms numbers them (a stage that
gives no reply leaves no file, so counting files in order would shift every later one).

Marks:  ok        the field is there and holds a value
        null      the field is there and the game answered "nothing"
        ERROR     the probe could not read it (the value is its 'ERROR: ...' text), or the
                  value is not the one the terms make a condition of a valid reading (the
                  line then says which value the terms need)
        MISSING   the file or the field is not there
Every line that starts with '!!' (an ERROR or MISSING line, or a note marked '!!') is counted,
and any one of them gives exit code 1. Lines that start with '..' are readings the terms name
as tried or not counted (for example the list of Niagara user parameters): shown, never counted.
A section the reader itself cannot read (a reply of an unexpected shape) becomes one '!!' line
and the other sections are still printed.
--full prints long values whole and lists every material parameter.
Exit code 1 if any line is marked '!!', else 0.
"""
import glob
import json
import os
import re
import sys

MISSING = object()
counts = {'ok': 0, 'null': 0, 'ERROR': 0, 'MISSING': 0}
marked = {'!!': 0, '..': 0}
FULL = False

# The script numbers of the stage table in terms.md ("The stage list and the files it writes").
FACTS_READS = ((1, 'readings 1 to 4 (first range entry)'), (2, 'a moment after script 1'), (13, 'after the keys part'),
               (28, 'after the throw'), (29, 'the second range entry'), (42, 'at the end'))
MEMBERS, SLOTS = 3, 43
KEYS_RUN, KEYS_COLLECT, KEYS_STOP = 4, 7, 12
KEYS_ROWS = (8, 9, 10, 11)
LOOK_PASSES = ({'start': 15, 'collect': 18, 'hand': 19, 'flight': 20, 'disc': 21, 'materials-1': 22, 'materials-2': 23, 'materials-3': 24, 'stop': 25},
               {'start': 31, 'collect': 32, 'hand': 33, 'flight': 34, 'disc': 35, 'materials-1': 36, 'materials-2': 37, 'materials-3': 38, 'stop': 39})
SHOT_STATES = (27, 41)
A_MOMENT = (500, 8000)   # script 2 follows script 1 after the stage's 2 s wait: a few seconds, in milliseconds


def dig(obj, path):
    for key in path:
        if isinstance(obj, dict) and key in obj:
            obj = obj[key]
        elif isinstance(obj, list) and isinstance(key, int) and -len(obj) <= key < len(obj):
            obj = obj[key]
        else:
            return MISSING
    return obj


def g(obj, key):
    """A member of something that should be a dict; MISSING if it is not one."""
    return obj.get(key, MISSING) if isinstance(obj, dict) else MISSING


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
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(',', ':'), default=lambda o: '-')
    return text if FULL or len(text) <= 150 else text[:147] + '...'


def line(reading, value, where, counted=True, null_ok=True, optional=False):
    mark = mark_of(value)
    if mark == 'null' and not null_ok:
        mark = 'MISSING'
    bad = mark in ('ERROR', 'MISSING')
    if optional and bad:
        flag = '..'
        marked['..'] += 1
    else:
        if counted:
            counts[mark] += 1
        flag = '!!' if bad else '  '
        if bad:
            marked['!!'] += 1
    print('%s %-7s | %-56s | %s | %s' % (flag, mark, reading[:56], show(value), where))


def need(reading, value, where, wanted, wanted_text=None, **kw):
    """A line whose value the terms make a condition: anything else is an ERROR, not a reading."""
    if value is not MISSING and value is not None and mark_of(value) != 'ERROR':
        try:
            fits = wanted(value) if callable(wanted) else (type(value) is type(wanted) and value == wanted)
        except (TypeError, ValueError, AttributeError):
            fits = False
        if not fits:
            value = 'ERROR: %s (the terms need: %s)' % (show(value), wanted_text or json.dumps(wanted))
    line(reading, value, where, null_ok=False, **kw)


def note(text):
    if text.startswith('!!'):
        marked['!!'] += 1
        print('!! NOTE    | ' + text[2:].strip())
    else:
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

    def pick(self, n, probe, word):
        """The file of script n, if it is the probe and word the terms give that number. An absent file is a stand-in
        whose fields all read MISSING and whose name says so."""
        expected = 'feel-%s-script-%d-%s-%s.json' % (self.tag, n, probe, word)
        for f in self.files:
            if f['n'] == n:
                if f['probe'] == probe and f['word'] == word:
                    return f
                note('!! script %d on disk is %s, not %s: the numbering is not the one of the terms' % (n, f['name'], expected))
                break
        return {'n': n, 'probe': probe, 'word': word, 'name': expected + ' (NOT ON DISK)', 'data': MISSING, 'absent': True}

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


def absent(f):
    return f is None or f.get('absent') is True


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
    # The runner's end lines (tools/run-hands-off-session.ps1 2118, 2133): the game was still running at the end and this
    # runner closed it. 'completed; the game had already ended' and 'ENDED BY ITSELF' are a crash, not an end.
    need('how the session ended', last(r'^\[[^\]]*\] session \S+ (completed|stopped)'), name,
         lambda v: 'completed with the game still running' in v, 'session ... completed with the game still running')
    need('how the game ended', last(r'game exit code|no game process'), name, lambda v: 'closed by this runner' in v, 'game exit code ... (closed by this runner)')
    need("runner's copy-and-restore", last(r'saved settings (unchanged|changed)'), name,
         lambda v: re.search(r'Input\.ini|SpectreSettings\.sav', v) is None, 'neither Input.ini nor SpectreSettings.sav named; REPORT THIS TO THE OWNER')
    for l in lines:
        if re.search(r'could not restore ', l):
            line('a saved settings file NOT put back by the runner', 'ERROR: ' + l.split('] ', 1)[-1], name)
    line('pictures collected', last(r'^\[[^\]]*\] pictures:'), name, counted=False)
    guard = last(r'window guard: a test window was in the foreground')
    if guard is not MISSING:
        note(guard)
    for l in lines:
        if re.search(r'gave no reply|script stage:|unknown stage|did not start|NOT A FULL RECORDING|ENDED|reenter skipped|could not be started|never started|did NOT complete', l):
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
        # The copy is taken after the run, so it is the file of the last range entry (INFERRED: each entry writes it anew).
        try:
            reply = json.loads(second)
            line('setup step 2 (last entry): world time and bodies', {'world-time': reply.get('worldTime'), 'avatars': len(reply.get('avatars') or [])}, copy + ': second step', counted=False)
        except (TypeError, ValueError, AttributeError):
            line('setup step 2 (last entry): world time and bodies', MISSING, copy + ': second step', counted=False)
    # The series log keeps every attempt; only the last one (after its last '====' line) is this session's.
    series = run.text('series-%s.txt' % run.tag) or []
    starts = [i for i, l in enumerate(series) if l.startswith('====')]
    if starts:
        series = series[starts[-1]:]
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


BODY_KEYS = ('index', 'avatar-id', 'avatar-state', 'pawn', 'primary', 'is-active-state', 'in-control', 'is-next', 'alive', 'hidden', 'controller')
WHO = ('index', 'avatar-id', 'avatar-state', 'pawn')


def body_lines(label, f, path, keys=BODY_KEYS, counted=True, spare=()):
    """One line per body; a body whose fields hold an error text is an ERROR (fields in 'spare' excepted)."""
    bodies = field(f, path)
    if not isinstance(bodies, list):
        line(label + ': bodies', bodies if bodies is MISSING or mark_of(bodies) != 'ok' else 'ERROR: not a list: ' + show(bodies), where(f, path), counted=counted)
        return
    if not bodies:
        line(label + ': bodies', 'ERROR: no body in the list', where(f, path), counted=counted)
    for i, b in enumerate(bodies):
        if not isinstance(b, dict):
            line('%s: body %d' % (label, i), b if mark_of(b) != 'ok' else 'ERROR: not an object: ' + show(b), where(f, path + [i]), counted=counted)
            continue
        # Two lines a body, so that no field is cut off: which body it is, and its state.
        for part, group in (('which', [k for k in keys if k in WHO]), ('state', [k for k in keys if k not in WHO])):
            if not group:
                continue
            row = {k: b.get(k, MISSING) for k in group}
            flaws = [k for k, v in row.items() if k not in spare and mark_of(v) in ('ERROR', 'MISSING')]
            line('%s: body %d, %s' % (label, i, part), ('ERROR: fields ' + ','.join(flaws) + ' ' + show(row)) if flaws else row, where(f, path + [i]), counted=counted)


def numbers(run):
    f = run.pick(1, 'three-body-facts', 'read')
    head('1. The numbers (script 1)')
    put('game mode object', f, ['mode', 'object'])
    put('game mode class', f, ['mode', 'class-name'])
    put('game mode MaxAvatarsPerPlayer', f, ['mode', 'max-avatars-per-player'])
    put('game mode InitialAvatarsPerPlayer', f, ['mode', 'initial-avatars-per-player'])
    put('game mode bCanRecycleExistingAvatars', f, ['mode', 'can-recycle-existing-avatars'], counted=False)
    put('game mode options string', f, ['mode', 'options-string'])
    put('game state GetMaxAvatarsPerPlayer()', f, ['game-state', 'max-avatars-per-player'])
    put("the same through the script's own reader", f, ['game-state', 'max-avatars-by-script-reader'])
    head("2. The player's bodies (scripts 1 and 2)")
    put('avatar states in the list', f, ['player', 'avatar-states'])
    put('body in control', f, ['player', 'in-control'])
    put('index of the body in control', f, ['player', 'in-control-index'])
    body_lines('script 1', f, ['player', 'bodies'])
    put('next uncontrolled body, first reading', f, ['player', 'next', 'first'])
    put('next uncontrolled body, second reading', f, ['player', 'next', 'second'])
    put('both readings the same', f, ['player', 'next', 'same'])
    put('index of the next body', f, ['player', 'next', 'body-index'])
    # A moment apart: script 2's 'earlier' must be script 1's own reading, a few seconds before.
    s2 = run.pick(2, 'three-body-facts', 'read')
    earlier = field(s2, ['player', 'next', 'earlier'])
    put('a moment apart: same as the call before', s2, ['player', 'next', 'earlier', 'same'], null_ok=False)
    need('a moment apart: milliseconds between', field(s2, ['player', 'next', 'earlier', 'ms-ago']), where(s2, ['player', 'next', 'earlier', 'ms-ago']),
         lambda v: isinstance(v, (int, float)) and A_MOMENT[0] <= v <= A_MOMENT[1], 'a few seconds: %d to %d ms' % A_MOMENT)
    if absent(f):
        value = 'ERROR: script 1 is not on disk, so the earlier reading is not shown to be script 1\'s'
    elif earlier is MISSING or earlier is None:
        value = earlier if earlier is MISSING else MISSING
    else:
        same = g(earlier, 'value') == field(f, ['player', 'next', 'first'])
        value = 'yes' if same else 'ERROR: the earlier reading %s is not script 1\'s next body %s' % (show(g(earlier, 'value')), show(field(f, ['player', 'next', 'first'])))
    line("a moment apart: the earlier reading is script 1's", value, where(s2, ['player', 'next', 'earlier', 'value']))
    put('typeof UpdateNextAvatarState (never called)', f, ['player', 'next', 'update-kind'])
    m = run.pick(MEMBERS, 'three-body-facts', 'members')
    error = field(m, ['members', 'error'])
    if error is not MISSING:
        line('members: the walk stopped on an error', error if mark_of(error) == 'ERROR' else 'ERROR: ' + show(error), where(m, ['members', 'error']))
    put('member names read (count)', m, ['members', 'names'])
    put('plain names', m, ['members', 'plain'], counted=False)
    put('rewritten names', m, ['members', 'rewritten'], counted=False)
    put('engine getters', m, ['members', 'engine-getters'])
    put('getters written in script (named, never read)', m, ['members', 'script-getters'])
    if field(m, ['members', 'engine-getters']) == 0:
        note('!! not one getter was recognised as the engine\'s: members and slots read nothing through getters')
    put('names containing NextAvatar or Uncontrolled', m, ['members', 'matches'])
    matches = field(m, ['members', 'matches'])
    for row in matches if isinstance(matches, list) else []:
        note('member %s: %s%s%s' % (show(g(row, 'key')), show(g(row, 'kind')), ', has a setter' if g(row, 'has-setter') is True else '',
                                    (', holds ' + show(g(row, 'holds'))) if g(row, 'holds') is not MISSING else ''))
    needles = field(m, ['members', 'needles'])
    if isinstance(needles, list) and any(g(n, 'rewritten-by-the-engine') is True for n in needles):
        note('!! the engine rewrote a search word: the search was for one rewritten name, not for a part of plain names')
    lookups = field(m, ['members', 'lookups'])
    for row in lookups if isinstance(lookups, list) else []:
        note('asked by full name %s (spelled %s): %s%s' % (show(g(row, 'label')), show(g(row, 'spelled')), show(g(row, 'kind')),
                                                          (', holds ' + show(g(row, 'holds'))) if g(row, 'holds') is not MISSING else ''))
    if field(m, ['members', 'truncated']) is True:
        note('!! the member list was cut by its bound')
    head('3. The dummy and every other player state (script 1)')
    put('other player states found', f, ['others-count'])
    others = field(f, ['others'])
    for i, o in enumerate(others if isinstance(others, list) else []):
        for label, key in (('object', 'object'), ('is a bot', 'bot'), ('avatar states', 'avatar-states'), ('pawns', 'pawns'),
                           ('live pawns', 'live-pawns'), ('hidden pawns', 'hidden-pawns'), ('pawns in the world it owns', 'world-pawns-owned'),
                           ('primary avatar id', 'primary-avatar-id'), ('index of its primary body', 'primary-index'), ('index of its active body', 'active-index')):
            put('other %d: %s' % (i, label), f, ['others', i, key])
        for key in ('primary-weapons', 'secondary-weapons', 'armor'):
            put('other %d: loadout stored: %s length' % (i, key), f, ['others', i, 'loadout', 'stored', key])
        # The built record has one entry per valid avatar state by construction: printed, not counted (terms, reading 4).
        line('other %d: loadout built now (always one per body)' % i, field(f, ['others', i, 'loadout', 'built']), where(f, ['others', i, 'loadout', 'built']), counted=False, optional=True)
        # Whether GetController answers for a bot's pawn is what the run shows: that field is not counted (terms, reading 3).
        body_lines('other %d' % i, f, ['others', i, 'bodies'], keys=('avatar-id', 'primary', 'is-active-state', 'alive', 'hidden', 'controller'), counted=False, spare=('controller',))
    put('player pawns in the world', f, ['world-pawns', 'count'])
    head('4. The loadout arrays and the HUD store (script 1)')
    for key in ('primary-weapons', 'secondary-weapons', 'armor'):
        put('loadout stored: %s length' % key, f, ['loadout', 'stored', key])
    line('loadout built now (always one per body)', field(f, ['loadout', 'built']), where(f, ['loadout', 'built']), counted=False, optional=True)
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


def later_reads(run):
    head('The later readings of the facts probe (scripts 13, 28, 29, 42)')
    for n, label in FACTS_READS[2:]:
        r = run.pick(n, 'three-body-facts', 'read')
        print('  -- script %d: %s' % (n, label))
        if n == 29:
            # The numbers of the second range entry (terms, reading 1).
            for name, path in (('game mode MaxAvatarsPerPlayer', ['mode', 'max-avatars-per-player']),
                               ('game mode InitialAvatarsPerPlayer', ['mode', 'initial-avatars-per-player']),
                               ('game mode options string', ['mode', 'options-string']),
                               ('game state GetMaxAvatarsPerPlayer()', ['game-state', 'max-avatars-per-player']),
                               ("the same through the script's own reader", ['game-state', 'max-avatars-by-script-reader'])):
                put('script 29: ' + name, r, path)
        put('script %d: avatar states in the list' % n, r, ['player', 'avatar-states'])
        put('script %d: body in control' % n, r, ['player', 'in-control'])
        put('script %d: index of the body in control' % n, r, ['player', 'in-control-index'])
        put('script %d: next body' % n, r, ['player', 'next', 'first'])
        put('script %d: index of the next body' % n, r, ['player', 'next', 'body-index'])
        body_lines('script %d' % n, r, ['player', 'bodies'])


def wide_look(run):
    head('2, the wide look: a member that holds the next body (script 43, last stage before the leave)')
    s = run.pick(SLOTS, 'three-body-facts', 'slots')
    error = field(s, ['slots', 'error'])
    if error is not MISSING:
        line('slots: stopped on an error', error if mark_of(error) == 'ERROR' else 'ERROR: ' + show(error), where(s, ['slots', 'error']))
    put('accessors and plain fields read', s, ['slots', 'evaluated'])
    put('getters written in script, counted and not read', s, ['slots', 'script-getters-left-alone'])
    put('plain fields holding an object, not entered', s, ['slots', 'plain-objects-not-entered'], counted=False)
    put('reads that threw', s, ['slots', 'read-errors'], counted=False)
    put('members whose value is the next body', s, ['slots', 'matches'])
    matches = field(s, ['slots', 'matches'])
    for row in matches if isinstance(matches, list) else []:
        note('%s = %s (%s name%s)' % (show(g(row, 'path')), show(g(row, 'equals')), 'plain' if g(row, 'plain') is True else 'rewritten',
                                     ', descriptor has a setter' if g(row, 'has-setter') is True else ''))
    put("the next body's avatar id", s, ['slots', 'next-avatar-id'])
    put("number members equal to the next body's avatar id (hints)", s, ['slots', 'id-matches-total'])
    hints = field(s, ['slots', 'id-matches'])
    for row in hints if isinstance(hints, list) else []:
        note('%s = avatar id %s (%s name%s)' % (show(g(row, 'path')), show(field(s, ['slots', 'next-avatar-id'])), 'plain' if g(row, 'plain') is True else 'rewritten',
                                               ', descriptor has a setter' if g(row, 'has-setter') is True else ''))
    if field(s, ['slots', 'truncated']) is True:
        note('!! the look was cut by its bound (2.5 s, or 700 / 120 members, or 40 objects); not read: ' + show(field(s, ['slots', 'holders-not-read'])))


def look(run):
    head("5. The puck's look (pass 1: the runner's puck stage, scripts 15 to 25; pass 2: its gate stage, scripts 31 to 39)")
    passes = [{word: run.pick(n, 'three-body-look', word) for word, n in stages.items()} for stages in LOOK_PASSES]
    # A thing counts where it was first seen: the gate pass is the second chance for what the puck stage did not show.
    counting = {}
    for kind in ('hand', 'flight', 'disc'):
        by_reply = [i for i, p in enumerate(passes, 1) if field(p[kind], ['subject', 'seen']) is True]
        by_watch = [i for i, p in enumerate(passes, 1) if field(p['collect'], ['state', 'subjects', kind, 'seen']) is True]
        counting[kind] = (by_reply or by_watch or [1])[0]
    with_materials = [i for i, p in enumerate(passes, 1) if any(isinstance(field(p['materials-%d' % k], ['materials']), list) and field(p['materials-%d' % k], ['materials']) for k in (1, 2, 3))]
    for number, p in enumerate(passes, 1):
        c = p['collect']
        print('  -- pass %d' % number)
        need('look probe started', field(p['start'], ['started']), where(p['start'], ['started']), True)
        put('watch: how it ended', c, ['state', 'why'], counted=False)
        put('trail colour at each change in flight', c, ['state', 'trail-samples'], counted=False)
        for kind in ('hand', 'flight', 'disc'):
            s = p[kind]
            counted = number == counting[kind]
            watched = field(c, ['state', 'subjects', kind, 'seen'])
            put('%s: seen by the watch' % kind, c, ['state', 'subjects', kind, 'seen'], counted=False)
            if field(s, ['subject', 'seen']) is not True:
                if absent(s):
                    value = MISSING
                elif field(s, ['error']) is not MISSING or field(s, ['subject', 'seen']) is MISSING:
                    value = 'ERROR: the reply failed: ' + show(field(s, ['error']))
                elif watched is True:
                    value = 'ERROR: the watch saw it, the reply says not seen'
                else:
                    value = 'ERROR: not seen in this pass'
                if counted:
                    line('%s: reading' % kind, value, where(s, ['subject']))
                else:
                    note('%s: %s (counted in pass %d, where it was seen)' % (kind, show(value), counting[kind]))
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
                    # Tried; if script cannot list them the field is an error text (terms, "Left out" 3).
                    put('%s effect %d: user parameters' % (kind, i), s, base + ['user-parameters'], counted=False, optional=True)
            else:
                line('%s: Niagara components' % kind, effects, where(s, ['subject', 'niagara']), counted=counted)
            if kind == 'hand':
                put('hand: throw state at the reading', s, ['subject', 'throw-state'], counted=False, optional=True)
                put("hand: the ability's projectile mesh", s, ['subject', 'ability-projectile-mesh'], counted=False, optional=True)
                put('hand: that mesh attached to the body', s, ['subject', 'attached-puck-meshes'], counted=False, optional=True)
            if kind == 'flight':
                put('flight: bShowProjectileTrail', s, ['subject', 'show-trail'], counted=counted)
                put('flight: client flag', s, ['subject', 'is-client'], counted=counted)
                put("flight: the trail's colour", s, ['subject', 'trail-colour'], counted=counted)
                put("flight: the thrower's team", s, ['subject', 'thrower-team'], counted=counted)
                put('flight: team colour function, thrower', s, ['subject', 'ability-team-colour'], counted=counted)
        pages = field(c, ['state', 'material-pages'])
        got = [(w, p[w]) for w in ('materials-1', 'materials-2', 'materials-3')]
        if isinstance(pages, int) and pages > len([1 for w, f in got if isinstance(field(f, ['materials']), list)]):
            note('!! the probe holds %d pages of materials and fewer were read' % pages)
        seen = 0
        for w, f in got:
            listed = field(f, ['materials'])
            for m in listed if isinstance(listed, list) else []:
                if not isinstance(m, dict):
                    continue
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
                        names = [json.dumps(r, separators=(',', ':')) if FULL else (str(r[0]) if isinstance(r, list) and r else str(r)) for r in rows]
                        note('  %s: %s' % (key, ' '.join(names)))
        line('materials described', seen if seen else MISSING, 'three-body-look-materials-<n> of pass %d' % number,
             counted=number == (with_materials[0] if with_materials else 1), optional=number != (with_materials[0] if with_materials else 1))


def pictures(run):
    head('6. Pictures')
    # One list per script context: the list is lost at the level change between the two passes.
    states = [run.pick(n, 'screen-shot', 'state') for n in SHOT_STATES]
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
    present = [f for f in states if not absent(f)]
    line('pictures asked for (count, both lists)', len(asked) if present else MISSING, 'screen-shot-state (scripts 27 and 41): asked')
    files = sorted(glob.glob(os.path.join(run.logs, 'shot-%s-*.png' % run.tag)))
    line('picture files in logs', len(files) if files else MISSING, 'shot-%s-<nnn>.png' % run.tag)
    if present and files:
        pair = '%d files, %d asked' % (len(files), len(asked))
        line('picture files = pictures asked', pair if len(files) == len(asked) else 'ERROR: ' + pair + ' (the file numbers below cannot be trusted)', 'shot-%s-<nnn>.png' % run.tag)
    def named(pattern):
        return ['shot-%s-%03d.png (%s)' % (run.tag, i + 1, a[1]) for i, a in enumerate(asked) if isinstance(a, list) and len(a) > 1 and re.search(pattern, str(a[1]))]
    if present:
        # Only a picture asked for when the probe SAW the thing counts. A picture after the throw press may show no puck.
        for kind, pattern in (('in hand', r'^puck hand'), ('in flight', r'^puck flight'), ('landed disc', r'^puck disc')):
            hits = named(pattern)
            line('picture of the puck %s' % kind, hits if hits else MISSING, 'screen-shot-state: asked')
        line('pictures 60 and 200 ms after a throw press', named(r'^fire \+') or None, 'screen-shot-state: asked', counted=False)
        series = [i + 1 for i, a in enumerate(asked) if isinstance(a, list) and len(a) > 1 and re.match(r'^puck \d+$', str(a[1]))]
        if series:
            note('the timed series during the puck stage: shot-%s-%03d to -%03d' % (run.tag, series[0], series[-1]))
    note('whether the puck can be seen in a picture is for a person to judge')


def swap_started(f, base, prefix):
    """Decided from the body change and the swap states, not from the machine being active (a queued swap moves nothing)."""
    changed, states = field(f, base + [prefix + '-body-changed']), field(f, base + [prefix + '-states'])
    if changed is MISSING or states is MISSING:
        return MISSING
    if changed is True:
        return 'yes: the body in control changed (states %s)' % show(states)
    if not isinstance(states, list):
        return 'ERROR: states not a list: ' + show(states)
    ran = [x for x in states if 'queued' not in str(x).lower()]
    if ran:
        return 'yes: the swap machine ran %s; the body did not change' % ', '.join(str(x) for x in ran)
    if states:
        return 'no: queued only (%s); the body did not change' % ', '.join(str(x) for x in states)
    return 'no: no swap state, the body did not change'


def keys(run):
    head('7. The keys (original actions by name; scripts 4, 7, 8 to 11, 12)')
    started = run.pick(KEYS_RUN, 'three-body-keys', 'run')
    c = run.pick(KEYS_COLLECT, 'three-body-keys', 'collect')
    final = run.pick(KEYS_STOP, 'three-body-keys', 'stop')
    need('run started', field(started, ['run', 'started']), where(started, ['run', 'started']), True)
    if field(started, ['run', 'error']) is not MISSING:
        note('!! the run did not start: ' + show(field(started, ['run', 'error'])))
    need('how the run ended', field(c, ['state', 'why']), where(c, ['state', 'why']), 'finished')
    if field(c, ['state', 'running']) is True:
        note('!! the result was collected while the run was still under way')
    # The last keys reply (script 12) is the state the throws start from. Taken from script 12 itself, never from another.
    need('the range after the keys part (before the throws)', field(final, ['state', 'base-now']), where(final, ['state', 'base-now']), 'as before')
    need('releases of the test input that failed', field(final, ['state', 'releases-failed']), where(final, ['state', 'releases-failed']), lambda v: v == [], 'none')
    need('a swap queued when the run ended', field(final, ['state', 'swap-queued-at-end']), where(final, ['state', 'swap-queued-at-end']), False)
    need('a swap queued at the stop word', field(final, ['state', 'swap-queued-now']), where(final, ['state', 'swap-queued-now']), False)
    put('milliseconds per timer tick (not the fixed tick)', c, ['state', 'ms-per-tick'], counted=False)
    need('soft end + worst putting back fits the hard end', field(c, ['setup', 'caps', 'fits']), where(c, ['setup', 'caps']), True)
    put('the caps (ms)', c, ['setup', 'caps'], counted=False)
    put('getter used for "held"', c, ['setup', 'held-getter-kind'])
    need('swap machines found', field(c, ['setup', 'swap-machines']), where(c, ['setup', 'swap-machines']), lambda v: isinstance(v, int) and v >= 1, 'at least one')
    put('aim fraction at the start', c, ['setup', 'ads-at-start'])
    cases = field(c, ['cases'])
    by = {}
    for i, x in enumerate(cases if isinstance(cases, list) else []):
        if isinstance(x, dict) and isinstance(x.get('name'), str):
            by[x['name']] = (i, x)
    wanted = {
        'second-press': ['puck-in-hand-after-first-press', 'aiming-seen', 'puck-in-hand-before-second-press', 'hand-before-second-press',
                         'puck-ability-active-before-second-press', 'throw-running-before-second-press', 'throw-state-before-second-press',
                         'second-press-put-the-puck-away', 'hand-after-second-press', 'puck-ability-active-after-second-press',
                         'throw-running-after-second-press', 'throw-state-after-second-press'],
        'swap-in-hand': ['moment-at-swap-press', 'puck-in-hand-at-swap-press', 'puck-pending-at-swap-press', 'throw-running-at-swap-press',
                         'throw-state-at-swap-press', 'puck-ability-active-at-swap-press', 'pressed-before-aiming',
                         'swap-body-changed', 'swap-states', 'swap-machine-active'],
        'swap-in-aim': ['aiming-seen', 'swap-during-aim-body-changed', 'swap-during-aim-states', 'swap-during-aim-machine-active',
                        'puck-in-hand-before-cancel', 'cancel-put-the-puck-away',
                        'swap-after-cancel-body-changed', 'swap-after-cancel-states', 'swap-after-cancel-machine-active'],
    }
    watches = {'swap-in-hand': ['swap'], 'swap-in-aim': ['swap-during-aim', 'swap-after-cancel'], 'second-press': []}
    for name, fields in wanted.items():
        print('  -- case %s' % name)
        if name not in by:
            line('%s: case' % name, MISSING, where(c, ['cases']))
            continue
        i, x = by[name]
        if x.get('ran') is not True:
            line('%s: ran' % name, 'ERROR: not run (%s)' % (x.get('why') or 'the run stopped before it'), where(c, ['cases', i, 'ran']))
            continue
        if x.get('error'):
            line('%s: a step threw' % name, x['error'] if mark_of(x['error']) == 'ERROR' else 'ERROR: ' + show(x['error']), where(c, ['cases', i, 'error']))
        for key in fields:
            path = ['cases', i, 'findings', key]
            if key == 'pressed-before-aiming' or (name, key) == ('swap-in-aim', 'aiming-seen'):
                # Terms, reading 7: if the moment was not caught, the case's answer does not count.
                need('%s: %s' % (name, key), field(c, path), where(c, path), True)
            else:
                put('%s: %s' % (name, key), c, path)
        for prefix in watches[name]:
            line('%s: %s started (body and states)' % (name, prefix), swap_started(c, ['cases', i, 'findings'], prefix), where(c, ['cases', i, 'findings', prefix + '-states']))
        if x.get('cut'):
            line('%s: run to its end' % name, 'ERROR: cut short (%s) and put back; its findings are not complete' % x.get('cut'), where(c, ['cases', i, 'cut']))
        presses = x.get('presses')
        for j, p in enumerate(presses if isinstance(presses, list) else []):
            if not isinstance(p, dict):
                continue
            value = {k: p.get(k) for k in ('action', 'hold-ms', 'ticks', 'held-yes', 'held-unreadable', 'first-yes-ms', 'yes-after-release')}
            line('%s: press %s, IsPlayerActionHeld' % (name, p.get('name')), value, where(c, ['cases', i, 'presses', j]), counted=p.get('name') in ('first', 'second'))
        restore = ['cases', i, 'restore']
        put('%s: swap after the puck was put away' % name, c, restore + ['swap-after-put-away-started'], counted=False)
        if isinstance(field(c, restore + ['swap-after-put-away-states']), list):
            line('%s: swap after put-away started (body and states)' % name, swap_started(c, restore, 'swap-after-put-away'), where(c, restore + ['swap-after-put-away-states']), counted=False)
        put('%s: put back, steps used' % name, c, restore + ['steps'], counted=False)
        put('%s: put back, item as at the start' % name, c, restore + ['item-as-at-start'], counted=False)
        put('%s: put back, aim fraction' % name, c, restore + ['ads-frac'], counted=False)
        if field(c, restore + ['aim-back-pressed']) is True:
            need('%s: put back, the sight dropped after AltFire' % name, field(c, restore + ['aim-dropped']), where(c, restore + ['aim-dropped']), True)
        need('%s: put back, result' % name, field(c, restore + ['base']), where(c, restore + ['base']), 'as before')
        if x.get('left-behind'):
            line('%s: LEFT BEHIND' % name, 'ERROR: ' + str(x.get('left-behind')), where(c, ['cases', i, 'left-behind']))
    errors = field(c, ['state', 'errors'])
    if isinstance(errors, list) and errors:
        note('!! probe errors: ' + ' | '.join(str(e) for e in errors[:6]))
    # The per-tick record: every page the probe holds must have been fetched.
    held = field(c, ['row-pages'])
    pages = [run.pick(n, 'three-body-keys', 'rows-%d' % k) for k, n in enumerate(KEYS_ROWS, 1)]
    got = len([f for f in pages if isinstance(field(f, ['rows']), list) and field(f, ['beyond-last-page']) is not True])
    if isinstance(held, int):
        pair = '%d pages held, %d fetched' % (held, got)
        line('per-tick rows, all pages fetched', pair if got >= held else 'ERROR: ' + pair + ' (the record on disk is not whole)', where(c, ['row-pages']))
    else:
        line('per-tick rows, all pages fetched', held, where(c, ['row-pages']))
    if isinstance(field(c, ['state', 'dropped']), int) and field(c, ['state', 'dropped']) > 0:
        note('!! %d ticks came after the row bound was reached and were not kept' % field(c, ['state', 'dropped']))


def guarded(name, section, run):
    try:
        section(run)
    except Exception as problem:  # the rest is still printed
        line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')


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
        if not isinstance(f['data'], dict):
            note('!! %s is not an object: %s' % (f['name'], show(f['data'])))
            continue
        flaw = field(f, ['error'])
        refused = field(f, ['refused'])
        if flaw is not MISSING or refused is not MISSING:
            note('!! %s answered: %s' % (f['name'], show(flaw if flaw is not MISSING else refused)))
    for name, section in (('the session', session), ('numbers, bodies, dummy, loadout, HUD', numbers), ('later readings', later_reads),
                          ('look', look), ('pictures', pictures), ('keys', keys), ('wide look', wide_look)):
        guarded(name, section, run)
    print()
    print('readings of the terms: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!, %d optional lines marked ..'
          % (counts['ok'], counts['null'], counts['ERROR'], counts['MISSING'], marked['!!'], marked['..']))
    return 1 if marked['!!'] else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
