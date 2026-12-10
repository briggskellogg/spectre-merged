"""Read the result files of the three-body stage 1 session (tag threebody1). File-only.

usage: read-three-body-stage1.py <tag> [--full] [--logs DIR]

Stage 1 starts the game once with the other agent's three-body candidate exactly as it is in the live folder
(the launcher's -ThreeBodies route) and reads what happens. Terms: tools/pending/three-body/stage1/terms.md.

Reads, all under logs/ (or --logs DIR):
  hands-off-<tag>.txt, launcher-<tag>.txt and launcher-<tag>.txt.err      (the runner)
  runner-<tag>.out / .err                                                 (the runner's own console, if it never started)
  feel-<tag>-script-<n>-<probe>-<word>.json                               (the runner's 'script:' stage)
  feel-<tag>-three-body-status-<n>.json                                   (the patched runner's 'threebody' stage)
  feel-<tag>-puck.json, shot-<tag>-<nnn>.png                              (the runner's 'puck' stage, pictures)
  series-<tag>.txt, <tag>-settings-before.txt / -after.txt,
  practice-readiness-<tag>.json, range-bridge-<tag>.txt,
  range-setup-result-<tag>.txt (only if the two-body batch wrote one during the run)  (the command)

Prints the OUTCOME first and last:
  A  three bodies, and the launcher's whole three-body setup completed ('Three-body Practice ready')
  B  three bodies passed the launcher's roster check, then one of its LATER setup steps stopped (its warning)
  C  the roster check ended with two bodies ("The range reported 2")
  D  the session never reached a range it could read (refused, launcher ended, timed out, no menu ...)
  S  (marked, exit 1) setup stopped, bodies not established: the launcher's warning names no step after the
     roster check (a script without a structured result, a script time-out, the game exiting, anything unknown)
  A? R?  (marked, exit 1) the launcher said ready but the facts disagree; the roster check ended with a count not 2
Then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that
is missing or wrong. Readings the outcome makes impossible (the range readings in B, C, S and D) are printed as
'not reached' and not counted. Exit code 0 only if the outcome is A, B, C or D and no line is marked !!, else 1.
"""
import glob
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# The line format and marks are the stage 0 reader's (tools/read-three-body-stage0.py), kept here as a copy: that
# file was being changed by someone else while this one was written, so nothing is imported from it.
MISSING = object()


class _S0:
    counts = {'ok': 0, 'null': 0, 'ERROR': 0, 'MISSING': 0}
    marked = 0
    FULL = False


s0 = _S0()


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


def show(value, full=False):
    if value is MISSING:
        return '-'
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, separators=(',', ':'), default=lambda o: '-')
    return text if full or s0.FULL or len(text) <= 96 else text[:93] + '...'


def line(reading, value, where, counted=True, null_ok=True):
    mark = mark_of(value)
    if mark == 'null' and not null_ok:
        mark = 'MISSING'
    bad = mark in ('ERROR', 'MISSING') and counted
    if counted:
        s0.counts[mark] += 1
    if bad:
        s0.marked += 1
    print('%s %-7s | %-56s | %s | %s' % ('!!' if bad else '  ', mark, reading[:56], show(value), where))


def need(reading, value, where, wanted, wanted_text=None, **kw):
    """A line whose value the terms make a condition: anything else is an ERROR, not a reading."""
    if value is not MISSING and value is not None and mark_of(value) != 'ERROR':
        try:
            fits = wanted(value) if callable(wanted) else (type(value) is type(wanted) and value == wanted)
        except (TypeError, ValueError, AttributeError, KeyError, IndexError):
            fits = False
        if not fits:
            value = 'ERROR: %s (the terms need: %s)' % (show(value), wanted_text or json.dumps(wanted))
    line(reading, value, where, null_ok=False, **kw)


def note(text):
    if text.startswith('!!'):
        s0.marked += 1
        print('!! NOTE    | ' + text[2:].strip())
    else:
        print('           ' + text)


def head(text):
    print()
    print('== ' + text)


def field(f, path):
    return MISSING if f is None else dig(f['data'], path)


def where(f, path):
    return ('%s: %s' % (f['name'], '.'.join(str(p) for p in path))) if f else '(no such file)'


def put(reading, f, path, **kw):
    line(reading, field(f, path), where(f, path), **kw)


def is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def look(run):
    """The puck's look, one pass (the look probe's fields as in stage 0's reading 5)."""
    head("4a. The puck's look (look probe, one pass over the runner's puck stage)")
    pick = {}
    for f in run.files:
        if f['probe'] == 'three-body-look':
            pick.setdefault(f['word'], f)
    if 'start' not in pick:
        line('look probe started', MISSING, 'feel-%s-script-<n>-three-body-look-start.json' % run.tag)
    c = pick.get('collect')
    put('watch: how it ended', c, ['state', 'why'], counted=False)
    put('trail colour at each change in flight', c, ['state', 'trail-samples'], counted=False)
    for kind in ('hand', 'flight', 'disc'):
        s = pick.get(kind)
        put('%s: seen' % kind, c, ['state', 'subjects', kind, 'seen'], counted=False)
        if field(s, ['subject', 'seen']) is not True:
            line('%s: reading' % kind, MISSING if s is None else 'ERROR: not seen', where(s, ['subject']))
            continue
        put('%s: class' % kind, s, ['subject', 'class-name'])
        meshes = field(s, ['subject', 'meshes'])
        for i, m in enumerate(meshes if isinstance(meshes, list) else []):
            put('%s mesh %d: asset / slots' % (kind, i), s, ['subject', 'meshes', i, 'mesh-asset'])
            put('%s mesh %d: material per slot' % (kind, i), s, ['subject', 'meshes', i, 'slots'])
        if not isinstance(meshes, list):
            line('%s: mesh components' % kind, meshes if mark_of(meshes) != 'ok' else 'ERROR: not a list: ' + show(meshes), where(s, ['subject', 'meshes']))
        put('%s: Niagara components' % kind, s, ['subject', 'niagara'], counted=False)
        if kind == 'flight':
            for key in ('show-trail', 'is-client', 'trail-colour', 'ability-team-colour'):
                put('flight: %s' % key, s, ['subject', key])
    seen = 0
    for w in sorted(k for k in pick if k.startswith('materials-')):
        rows = field(pick[w], ['materials'])
        for m in rows if isinstance(rows, list) else []:
            if not isinstance(m, dict):
                line('material row', m if mark_of(m) != 'ok' else 'ERROR: not an object: ' + show(m), pick[w]['name'])
                continue
            seen += 1
            vectors = m.get('vectors')
            line('material %s' % str(m.get('path', '?')).rsplit('/', 1)[-1],
                 {'parent': m.get('parent'), 'instance': m.get('is-instance'), 'vectors': [v[0] if isinstance(v, list) and v else v for v in vectors] if isinstance(vectors, list) else vectors},
                 '%s: %s' % (pick[w]['name'], m.get('path')), counted=False)
    line('materials described', seen if seen else MISSING, 'three-body-look-materials-<n>')


PROBES = r'three-body-(?:facts|look|keys)|screen-shot|item-switch|first-aim-2'


class Run:
    """The stage 0 reader's Run, widened to the probes stage 1 uses, plus the status files of the patched runner."""

    def __init__(self, logs, tag):
        self.logs, self.tag, self.files, self.status = logs, tag, [], []
        pattern = re.compile(r'feel-%s-script-(\d+)-(%s)(?:-(.+))?\.json$' % (re.escape(tag), PROBES))
        for path in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
            found = pattern.search(os.path.basename(path))
            if found:
                self.files.append({'n': int(found.group(1)), 'probe': found.group(2), 'word': found.group(3) or '',
                                   'name': os.path.basename(path), 'data': self.json(path)})
        self.files.sort(key=lambda f: f['n'])
        status = re.compile(r'feel-%s-three-body-status-(\d+)\.json$' % re.escape(tag))
        for path in glob.glob(os.path.join(logs, 'feel-%s-three-body-status-*.json' % tag)):
            found = status.search(os.path.basename(path))
            if found:
                self.status.append({'n': int(found.group(1)), 'probe': 'status', 'word': '', 'name': os.path.basename(path), 'data': self.json(path)})
        self.status.sort(key=lambda f: f['n'])

    @staticmethod
    def json(path):
        try:
            with open(path, encoding='utf-8-sig') as handle:
                return json.load(handle)
        except (OSError, ValueError) as problem:
            return {'error': 'ERROR: file not readable as JSON: %s' % problem}

    def all(self, probe, word=None):
        return [f for f in self.files if f['probe'] == probe and (word is None or f['word'] == word)]

    def text(self, name):
        try:
            with open(os.path.join(self.logs, name), encoding='utf-8-sig', errors='replace') as handle:
                return handle.read().splitlines()
        except OSError:
            return None


def strip(l):
    return l.split('] ', 1)[-1] if l.startswith('[') else l


def last(lines, pattern):
    hits = [l for l in lines if re.search(pattern, l)]
    return strip(hits[-1]) if hits else MISSING


# Lines the launcher itself starts (tools/start-merged.ps1's Write-Output texts, and PowerShell's own prefixes). A
# wrapped warning's continuation is every following line up to the next of these, an empty line or a time stamp.
LAUNCHER_STARTS = re.compile(r'^(WARNING:|VERBOSE:|DEBUG:|Spectre Merged:|Three-body Practice selected|Three-body Practice ready|'
                             r'Main menu ready|Loading the local practice range|Original |Leaving the range|Exit code|\[)')


def joined(lines):
    """The launcher's lines with each 'WARNING:' line joined to its continuation lines. Write-Warning in the hidden,
    redirected launcher breaks its text at about 120 columns (MEASURED by the checker: '...The range ' / 'reported 2.'),
    so a warning read line by line loses its end. At most 12 continuation lines are joined."""
    out, i = [], 0
    while i < len(lines):
        l = lines[i]
        i += 1
        if l.lstrip().startswith('WARNING:'):
            parts = [l]
            while i < len(lines) and len(parts) < 13 and lines[i].strip() and not LAUNCHER_STARTS.match(lines[i].lstrip()):
                parts.append(lines[i])
                i += 1
            l = ' '.join(p.strip() for p in parts)
        out.append(l)
    return out


def error_blocks(lines):
    """The launcher's stderr with each Write-Error text put back together. Write-Error cuts its text at the console
    width (119 characters MEASURED by the checker), even inside a word, so the pieces are joined with nothing between
    them; a block ends at PowerShell's own 'At ...' or '+ ...' lines, a warning or an empty line."""
    out, buf = [], ''
    for l in lines:
        s = l.strip()
        if not s or s.startswith('At ') or s.startswith('+ ') or s.startswith('WARNING:'):
            if buf:
                out.append(buf)
            buf = ''
            continue
        buf += l.rstrip('\r\n')
    if buf:
        out.append(buf)
    return out


def squeezed(text):
    """Text without any white space: a match on this holds wherever the launcher's wrap fell, even inside a word."""
    return re.sub(r'\s+', '', text)


# The launcher's own failure texts that come AFTER its roster check (Wait-ThreeBodyRoster) has passed: READ
# tools/start-merged.ps1 273-355 and tools/three-body-practice.ps1 32-58. Only a warning whose reason starts with one
# of these is B. Anything else (a script without a structured result, a script time-out, the game exiting, a busy
# mailbox, the readiness arm before the roster check, a text not in this list) is S: bodies not established.
AFTER_ROSTER = (
    'The original simulation setup did not acknowledge this request.',
    'Original simulation setup failed:',
    'Local practice timeout protection was not applied.',
    'Original practice shop catalog could not be configured.',
    'Original local player presentation setup failed.',
    'Original input preferences did not reach the local player.',
    'Local training boundary setup failed.',
    'Original overlap identity-cache owner could not be initialized.',
    'Original overlap identity-cache initialization did not acknowledge this range.',
    'Original overlap identity-cache initialization failed.',
    'Unexpected range step before navigation.',
    'Three-body labels and puck colors did not initialize.',
    'Three-body Practice failed at ',
    'The swap queue did not bind all three bodies.',
    'The selected build is missing the Practice setup sequence.',
    'The 3-body Practice roster changed during setup.',
    'Weapon effects candidate did not acknowledge this range.',
    'Practice equipment presentation did not initialize.',
    'The loaded weapon presentation build does not match the selected build.',
    'Firing presentation candidate did not verify.',
    'Candidate original audio phase synchronization failed.',
    'Practice initialization did not complete for the requested roster.',
)


# ---------------------------------------------------------------- the outcome
def outcome(run):
    """(letter, reason, launcher lines). Decided from the launcher's own words and the first facts read only."""
    transcript = run.text('hands-off-%s.txt' % run.tag)
    out_lines = run.text('launcher-%s.txt' % run.tag) or []
    err_lines = run.text('launcher-%s.txt.err' % run.tag) or []
    # Each file joined on its own: a warning's continuation is in the same file as its first line.
    launcher = joined(out_lines) + joined(err_lines)
    if transcript is None:
        err = [l.strip() for l in (run.text('runner-%s.err' % run.tag) or []) if l.strip()]
        first = err[0] if err else 'logs/runner-%s.err is empty or not there' % run.tag
        return 'D', 'no transcript: the runner never started. Its own error: "%s" (see series-%s.txt, runner-%s.out/.err)' % (first, run.tag, run.tag), launcher
    # The launcher's own words only: the runner's wait messages quote the pattern 'Three-body Practice ready'.
    said = '\n'.join(launcher)
    if re.search(r'Original two-body practice range loaded', said):
        return 'D', 'the launcher ran its ordinary two-body route: -ThreeBodies did not reach it (patch not in?)', launcher
    if re.search(r'^Three-body Practice ready', said, re.M):
        f = (run.all('three-body-facts', 'read') or [None])[0]
        n, cap = field(f, ['player', 'avatar-states']), field(f, ['game-state', 'max-avatars-per-player'])
        if n == 3 and cap == 3:
            return 'A', 'the launcher said "Three-body Practice ready"; the facts probe counts 3 bodies and GetMaxAvatarsPerPlayer() 3', launcher
        return 'A?', 'the launcher said ready, but the first facts read shows bodies %s and GetMaxAvatarsPerPlayer() %s' % (show(n), show(cap)), launcher
    # The warning is matched on the joined lines with white space taken out, so a wrap anywhere in it (even inside
    # a word) cannot turn C into B. The reason shown is the joined text, in full.
    warnings = [l for l in launcher if 'couldnotfinishsetup' in squeezed(l)]
    if warnings:
        reason = re.sub(r'\s+', ' ', warnings[-1])
        reason = re.sub(r'^.*?could\s*not\s*finish\s*setup\.?\s*', '', reason).strip()
        flat = squeezed(reason)
        roster = re.search(r'expectedthreelocalavatars\.Therangereported(\d+)', flat)
        if roster and roster.group(1) == '2':
            return 'C', ('the roster check ended with two bodies: "%s" (the options ignored or not passed on, the third body not there '
                         'within the 10 s, or the check stopped early on a network mode or global.Merged)' % reason), launcher
        if roster and roster.group(1) == '3':
            return 'R?', ('the roster check saw 3 pawns but did not pass (cleanBaseline false or GetMaxAvatarsPerPlayer() not 3, '
                          'three-body-practice.ps1 17): "%s"' % reason), launcher
        if roster:
            return 'R?', 'the roster check ended with %s bodies (neither 2 nor 3): "%s"' % (roster.group(1), reason), launcher
        if re.search(r'expectedthreelocalavatars|Therangereported', flat):
            return 'R?', 'the warning names the roster check but its count could not be read: "%s"' % reason, launcher
        if any(flat.startswith(squeezed(t)) for t in AFTER_ROSTER):
            return 'B', 'three bodies passed the roster check, then a later setup step stopped: "%s"' % reason, launcher
        return 'S', 'setup stopped, bodies not established (the reason is not one of the launcher\'s steps after the roster check): "%s"' % reason, launcher
    # The launcher's stderr with each Write-Error text put back together, ahead of the runner's transcript: the
    # launcher's own reason wins over the runner's 'launcher exited'.
    text = '\n'.join(joined(out_lines) + error_blocks(err_lines) + transcript)
    for pattern, why in ((r'Three-body Practice could not start\.?.*', 'the travel was refused'),
                         (r'requires the complete local Practice build.*', 'the launcher refused the build'),
                         (r'The range did not become ready.*', 'the range never reported ready (90 s)'),
                         (r'Unable to return to the menu after incomplete three-body setup.*', 'setup failed and the menu did not return'),
                         (r'The launcher exited while waiting.*', 'the launcher ended before a range'),
                         (r'Timed out waiting for .*', 'the runner timed out (on its range wait the game may still have been setting up)'),
                         (r'Practice could not be started.*', 'Practice was never started'),
                         (r'A Spectre client is already running.*', 'a client was already running'),
                         (r'A full-screen application .*', 'a full-screen application was in front')):
        hit = re.search(pattern, text)
        if hit:
            return 'D', '%s: "%s"' % (why, hit.group(0)[:240]), launcher
    return 'D', 'no range was reported and no reason found in the launcher or transcript', launcher


def series_of(run, quiet=False):
    """The series file's lines of the LAST try only. The command appends to the file and starts each try with a line
    'series started <date> <time>', so that an earlier try's record is kept; that record is not this session's."""
    lines = run.text('series-%s.txt' % run.tag) or []
    starts = [i for i, l in enumerate(lines) if 'series started' in l]
    if not starts:
        return lines
    if not quiet and len(starts) > 1:
        note('series: %d tries are recorded in series-%s.txt; only the last (from "%s") is read' % (len(starts), run.tag, lines[starts[-1]].strip()[:80]))
        for l in lines[:starts[-1]]:
            if '!!!!!' in l:
                note('series, an EARLIER try: ' + l[:160])
    return lines[starts[-1]:]


# The command's own alarms about the runner patch (run-stage1.cmd :restore and the hash).
PATCH_ALARM = r'!!!!!.*(RUNNER|runner patch|hash)'


# ---------------------------------------------------------------- the session
def session(run, letter, launcher):
    head('0. The session, the launcher and the patch')
    name = 'hands-off-%s.txt' % run.tag
    lines = run.text(name)
    if lines is None:
        line('transcript', MISSING, name)
        for which in ('err', 'out'):
            for l in [l for l in (run.text('runner-%s.%s' % (run.tag, which)) or []) if l.strip()][:20]:
                note('runner-%s.%s: %s' % (run.tag, which, l[:170]))
        lines = []
    line('runner started with -ThreeBodies', last(lines, r'session \S+ starting'), name, counted=False)
    started = letter in ('A', 'A?', 'B', 'C', 'S', 'R?')
    line('launcher: three-body route selected', last(launcher, r'Three-body Practice selected'), 'launcher-%s.txt' % run.tag, counted=started)
    line('launcher: Practice requested', last(launcher, r'Loading the local practice range'), 'launcher-%s.txt' % run.tag, counted=started)
    line('launcher: ready line', last(launcher, r'Three-body Practice ready'), 'launcher-%s.txt' % run.tag, counted=letter in ('A', 'A?'))
    line('launcher: its warning (B, C, S)', last(launcher, r'could\s*not\s*finish\s*setup'), 'launcher-%s.txt(.err)' % run.tag, counted=letter in ('B', 'C', 'S', 'R?'))
    line('launcher: an error that ended it', last(launcher, r'could not start|requires the complete|did not become ready|Unable to return|Write-Error|^\S*\.ps1 :'), 'launcher-%s.txt.err' % run.tag, counted=False)
    batch = last(launcher, r'Original two-body practice range loaded')
    need('the two-body batch did NOT run', batch if batch is not MISSING else 'absent',
         'launcher-%s.txt' % run.tag, 'absent', 'absent: the -ThreeBodies route, not the batch')
    # How the session and the game ended (READ runner 2118-2134), required by outcome. A crash is never an end.
    ended = last(lines, r'^\[[^\]]*\] session \S+ (completed|stopped)')
    if letter in ('A', 'A?'):
        need('how the session ended', ended, name, lambda v: 'completed with the game still running' in v,
             'session ... completed with the game still running')
    elif letter in ('B', 'C', 'S', 'R?'):
        need('how the session ended', ended, name, lambda v: 'stopped: three bodies: the launcher went back to the menu' in v,
             "session ... stopped: three bodies: the launcher went back to the menu (the patch's own stop)")
    else:
        need('how the session ended', ended, name,
             lambda v: 'completed; the game had already ended' not in v and 'stopped: Timed out' not in v,
             'an end other than "the game had already ended" or "Timed out"')
    game = last(lines, r'game exit code|no game process')
    need('how the game ended', game, name, lambda v: 'closed by this runner' in v, 'game exit code ... (closed by this runner)')
    if (isinstance(game, str) and 'ENDED BY ITSELF' in game) or (isinstance(ended, str) and 'the game had already ended' in ended):
        note('!! the game ended by itself: read the engine\'s crash dump (python tools/read-crash-dump.py latest) before naming any cause')
    line('runner finished', last(lines, r'runner finished'), name)
    for l in lines:
        if re.search(r'gave no reply|script stage:|unknown stage|NOT A FULL RECORDING|ENDED|could not be started|three bodies: ', l):
            note('transcript: ' + l[:170])
    series = series_of(run)
    line('runner exit code (the command)', last(series, r'finished \S+ \(runner exit'), 'series-%s.txt' % run.tag, counted=False)
    line('runner patch applied before the session', last(series, r'runner patch applied'), 'series-%s.txt' % run.tag)
    need('runner patch taken out, runner as before', last(series, r'runner patch taken out|runner: .* byte for byte as before|' + PATCH_ALARM),
         'series-%s.txt' % run.tag, lambda v: '!!!!!' not in v, 'the line "runner patch taken out; ... byte for byte as before"')
    for l in series:
        if '!!!!!' in l and not re.search(PATCH_ALARM, l):
            line("the command's own alarm", 'ERROR: ' + l.strip(), 'series-%s.txt' % run.tag)
        elif '!!!!!' in l or 'stops' in l:
            note('series: ' + l[:170])
    copy = run.text('range-setup-result-%s.txt' % run.tag)
    if copy is not None:
        line('two-body batch setup file written during this run', 'ERROR: logs/range-setup-result.txt was written during this run: the batch ran, not the three-body route', 'range-setup-result-%s.txt' % run.tag)


# ---------------------------------------------------------------- 1. the numbers and the bodies
def bodies_of(f):
    rows = field(f, ['player', 'bodies'])
    return [r for r in rows if isinstance(r, dict)] if isinstance(rows, list) else []


BODY_KEYS = ('avatar-id', 'pawn', 'primary', 'alive', 'hidden', 'in-control', 'is-next', 'position', 'hand')


def body_rows(f):
    rows = field(f, ['player', 'bodies'])
    at = where(f, ['player', 'bodies'])
    if not isinstance(rows, list):
        line('body rows', rows if mark_of(rows) != 'ok' else 'ERROR: not a list: ' + show(rows), at)
        return
    need('body rows listed', len(rows), at, 3)
    for i, b in enumerate(rows):
        if not isinstance(b, dict):
            line('body %d' % i, b if mark_of(b) != 'ok' else 'ERROR: not an object: ' + show(b), where(f, ['player', 'bodies', i]))
            continue
        row = {k: b.get(k) for k in BODY_KEYS}
        flaw = b.get('error')
        bad = [k for k, v in row.items() if mark_of(v) == 'ERROR']
        if flaw is not None or bad:
            row = 'ERROR: %s%s' % (('error field: %s; ' % show(flaw)) if flaw is not None else '', show(row))
        line('body %d' % i, row, where(f, ['player', 'bodies', i]))


def numbers(run, reached):
    head('1. Did the range come up with three bodies (first facts read)')
    f = (run.all('three-body-facts', 'read') or [None])[0]
    if not reached:
        note('not reached: the launcher left the range (or never reached it) before any stage of the runner ran')
        return
    put('level', f, ['level'], counted=False)
    put('game mode class', f, ['mode', 'class-name'])
    put('game mode MaxAvatarsPerPlayer', f, ['mode', 'max-avatars-per-player'])
    put('game mode InitialAvatarsPerPlayer', f, ['mode', 'initial-avatars-per-player'])
    put('game mode options string', f, ['mode', 'options-string'])
    need('game state GetMaxAvatarsPerPlayer()', field(f, ['game-state', 'max-avatars-per-player']), where(f, ['game-state', 'max-avatars-per-player']), 3)
    put("the same through the script's own reader", f, ['game-state', 'max-avatars-by-script-reader'], counted=False)
    need("player's avatar states", field(f, ['player', 'avatar-states']), where(f, ['player', 'avatar-states']), 3)
    put('valid avatar states', f, ['player', 'valid-avatar-states'], counted=False)
    put('primary avatar id', f, ['player', 'primary-avatar-id'])
    put('index of the body in control', f, ['player', 'in-control-index'], null_ok=False)
    body_rows(f)
    head("1b. The dummy (every other player state)")
    put('other player states', f, ['others-count'])
    others = field(f, ['others'])
    if not isinstance(others, list):
        line('others', others if mark_of(others) != 'ok' else 'ERROR: not a list: ' + show(others), where(f, ['others']))
    for i, o in enumerate(others if isinstance(others, list) else []):
        if not isinstance(o, dict):
            line('other %d' % i, o if mark_of(o) != 'ok' else 'ERROR: not an object: ' + show(o), where(f, ['others', i]))
            continue
        for label, key in (('is a bot', 'bot'), ('avatar states', 'avatar-states'), ('pawns', 'pawns'), ('live pawns', 'live-pawns'),
                           ('hidden pawns', 'hidden-pawns'), ('primary index', 'primary-index'), ('active index', 'active-index')):
            put('other %d: %s' % (i, label), f, ['others', i, key], counted=key in ('avatar-states', 'pawns'))
        for key in ('primary-weapons', 'secondary-weapons', 'armor'):
            put('other %d: loadout stored %s' % (i, key), f, ['others', i, 'loadout', 'stored', key], counted=False)
    put('player pawns in the world', f, ['world-pawns', 'count'])
    head('1c. The loadout arrays and the HUD store')
    for key in ('primary-weapons', 'secondary-weapons', 'armor'):
        put('loadout stored: %s length' % key, f, ['loadout', 'stored', key])
    line('loadout built now (one per body by construction)', field(f, ['loadout', 'built']), where(f, ['loadout', 'built']), counted=False)
    put('HUD store kind', f, ['hud', 'store-kind'])
    put("HUD: avatar stores of the local player", f, ['hud', 'local-avatar-stores'])
    put("HUD: active body of the local player", f, ['hud', 'local-active-avatar-id'], counted=False)
    g2 = (run.all('three-body-facts', 'read') or [None, None])[1:2]
    g2 = g2[0] if g2 else None
    put('next body the same a moment later', g2, ['player', 'next', 'earlier', 'same'], counted=False)


# ---------------------------------------------------------------- 2. inventories
def inventories(run, reached):
    head('2. Each body\'s inventory in short (item-switch "setup": the body in control; read only)')
    if not reached:
        note('not reached')
        return
    setups = run.all('item-switch', 'setup')
    if not setups:
        line('inventory readings', MISSING, 'feel-%s-script-<n>-item-switch-setup.json' % run.tag)
    seen = set()
    for f in setups:
        items = field(f, ['setup', 'items'])
        body = field(f, ['setup', 'body'])
        if not isinstance(items, list):
            line('script %d: items' % f['n'], items if mark_of(items) != 'ok' else 'ERROR: not a list: ' + show(items), where(f, ['setup', 'items']))
            continue
        weapons = [x.get('kind') for x in items if isinstance(x, dict) and x.get('weapon') == 1 and x.get('melee') == 0]
        pucks = [x.get('kind') for x in items if isinstance(x, dict) and (x.get('slot') == 32 or 'RedeployThrow' in str(x.get('kind')))]
        value = {'body': body, 'weapons': weapons, 'puck': pucks, 'items': len(items), 'in-hand': field(f, ['setup', 'in-hand'])}
        if not weapons or len(pucks) != 1:
            value = 'ERROR: %s (the terms need at least one weapon and exactly one puck item)' % show(value)
        line('script %d: body in control' % f['n'], value, where(f, ['setup', 'items']))
        seen.add(str(body)[-10:])
    line('distinct bodies whose inventory was read', len(seen) if setups else MISSING, 'item-switch-setup: setup.body', counted=False)
    note('the swap ability is not an item: one GA_Swap per body is shown only by the swap queue\'s own check (section 5)')


# ---------------------------------------------------------------- 3. the swap order
def swaps(run, reached):
    head("3. The game's own order: three presses of the swap action (first-aim-2 'swap', one press each)")
    if not reached:
        note('not reached')
        return
    reads = run.all('three-body-facts', 'read')
    presses = run.all('first-aim-2', 'swap')
    def at(n):
        """The last facts read before script n."""
        before = [r for r in reads if r['n'] < n]
        return before[-1] if before else None
    def after(n):
        later = [r for r in reads if r['n'] > n]
        return later[0] if later else None
    if len(presses) != 3:
        line('swap presses sent', 'ERROR: %d (the terms need 3)' % len(presses) if presses else MISSING, 'first-aim-2-swap')
    ring = []
    pair = lambda v: isinstance(v, list) and len(v) == 2 and all(is_int(x) for x in v)
    for k, p in enumerate(presses, 1):
        b, a = at(p['n']), after(p['n'])
        # Only a read between this press and its neighbours belongs to it.
        low = presses[k - 2]['n'] if k > 1 else -1
        high = presses[k]['n'] if k < len(presses) else 10 ** 6
        b = b if b is not None and b['n'] > low else None
        a = a if a is not None and a['n'] < high else None
        put('press %d: sent' % k, p, ['swap'], counted=True)
        before = MISSING if b is None else [field(b, ['player', 'in-control-index']), field(b, ['player', 'next', 'body-index'])]
        afterv = MISSING if a is None else [field(a, ['player', 'in-control-index']), field(a, ['player', 'next', 'body-index'])]
        need('press %d: before [in control, next]' % k, before, where(b, ['player', 'in-control-index']), pair, 'two body indices, both read')
        need('press %d: after  [in control, next]' % k, afterv, where(a, ['player', 'in-control-index']), pair, 'two body indices, both read')
        if pair(before) and pair(afterv):
            moved = afterv[0] != before[0]
            to_next = afterv[0] == before[1]
            line('press %d: possessed the body that was next' % k, 'yes' if (moved and to_next) else ('ERROR: did not change body' if not moved else 'ERROR: went to %d, next was %d' % (afterv[0], before[1])), where(a, ['player', 'in-control-index']))
            ring.append(before[0])
            if k == len(presses):
                ring.append(afterv[0])
    if ring:
        line('order of bodies in control (indices)', ring, 'facts read before and after each press', counted=False)
        if len(ring) == 4:
            ok = ring[0] == ring[3] and len(set(ring[:3])) == 3
            note(('' if ok else '!! ') + 'a ring of three gives four indices with the first equal to the last and the middle three distinct: %s' % ('yes' if ok else 'NO'))
    events = field((run.all('first-aim-2', 'state') or [None])[-1], ['state', 'events'])
    for e in events if isinstance(events, list) else []:
        note('first-aim-2: %s' % (e[1] if isinstance(e, list) and len(e) > 1 else show(e)))
    if not isinstance(events, list):
        line("first-aim-2's own notes of the presses", events, 'first-aim-2-state: state.events', counted=False)


# ---------------------------------------------------------------- 4. the throw
def throw(run, reached):
    head('4. One puck throw: which body was redeployed')
    if not reached:
        note('not reached')
        return
    reads = run.all('three-body-facts', 'read')
    looks = [f for f in run.files if f['probe'] == 'three-body-look' and f['word'] == 'start']
    start = looks[0]['n'] if looks else None
    before = [r for r in reads if start is not None and r['n'] < start]
    afterr = [r for r in reads if start is not None and r['n'] > start]
    b, a = (before[-1] if before else None), (afterr[0] if afterr else None)
    line('next body before the throw (index)', field(b, ['player', 'next', 'body-index']), where(b, ['player', 'next', 'body-index']), null_ok=False)
    pb, pa = bodies_of(b), bodies_of(a)
    if pb and pa and len(pb) == len(pa):
        moved = []
        for i, (x, y) in enumerate(zip(pb, pa)):
            p, q = x.get('position'), y.get('position')
            if isinstance(p, list) and isinstance(q, list) and len(p) == 3 and len(q) == 3 and all(isinstance(v, (int, float)) for v in p + q):
                d = math.sqrt(sum((p[j] - q[j]) ** 2 for j in range(3)))
                if d > 50:
                    moved.append([i, round(d)])
        line('bodies that moved more than 50 cm across the throw [index, cm]', moved if moved else 'none moved', '%s / %s: player.bodies[].position' % (b['name'], a['name']))
        nxt = field(b, ['player', 'next', 'body-index'])
        if is_int(nxt) and moved:
            note('the redeployed body is the body that was next: %s' % ('yes' if [m[0] for m in moved] == [nxt] else 'NO'))
    else:
        line('body positions before and after the throw', MISSING, 'facts read before %s and after' % ('look start' if start else '?'))
    put('redeploy actor after the throw', a, ['player', 'redeploy-actor'], counted=False)
    puck = 'feel-%s-puck.json' % run.tag
    line("the runner's puck stage record", 'saved' if os.path.exists(os.path.join(run.logs, puck)) else MISSING, puck)


def pictures(run, reached):
    head('4b. Pictures (for a person to judge: labels, the puck colour)')
    if not reached:
        note('not reached')
        return
    states = run.all('screen-shot', 'state')
    asked = []
    for f in states:
        rows = field(f, ['asked'])
        for row in rows if isinstance(rows, list) else []:
            asked.append(row)
    line('pictures asked for', len(asked) if states else MISSING, 'screen-shot-state: asked')
    files = sorted(glob.glob(os.path.join(run.logs, 'shot-%s-*.png' % run.tag)))
    line('picture files in logs', len(files) if files else MISSING, 'shot-%s-<nnn>.png' % run.tag)
    if states and files:
        pair = '%d files, %d asked' % (len(files), len(asked))
        line('picture files = pictures asked', pair if len(files) == len(asked) else 'ERROR: ' + pair + ' (file numbers cannot be matched to labels)', 'shot-%s-<nnn>.png' % run.tag)
    for i, a in enumerate(asked):
        label = str(a[1]) if isinstance(a, list) and len(a) > 1 else str(a)
        if not re.match(r'^puck \d+$', label):
            note('shot-%s-%03d.png  %s' % (run.tag, i + 1, label))
    note('labels (Alpha, Beta, Omega over the bodies; BODY / PUCK lines top left) and the puck colour: judge in the pictures')


# ---------------------------------------------------------------- 5. the candidate's own answers
def candidate(run, letter):
    head("5. What the candidate's own scripts answered")
    reached = letter in ('A', 'A?')
    if not reached:
        note('the presentation and swap queue replies are not kept by the launcher; in %s only its warning text says which check failed' % letter)
    for f in run.status if reached else []:
        p = field(f, ['presentation'])
        if isinstance(p, dict):
            value = {k: p.get(k) for k in ('installed', 'active', 'controlled', 'target', 'flightTarget', 'tintedSlots', 'trail', 'visibleLabels', 'puckBadge', 'alphaWasPrimary', 'error')}
        else:
            value = p
        line('status %d: presentation report()' % f['n'], value, where(f, ['presentation']), counted=f['n'] == 1, null_ok=False)
        line('status %d: swap queue' % f['n'], field(f, ['swap-queue']), where(f, ['swap-queue']), counted=f['n'] == 1, null_ok=False)
        line('status %d: GetMaxAvatarsPerPlayer()' % f['n'], field(f, ['max-avatars']), where(f, ['max-avatars']), counted=False)
    if reached:
        first = run.status[0] if run.status else None
        need('swap queue bound three bodies (one GA_Swap each)', field(first, ['swap-queue', 'bodies']), where(first, ['swap-queue', 'bodies']), 3)
        need('presentation active at the start', field(first, ['presentation', 'active']), where(first, ['presentation', 'active']), True)
        lastf = run.status[-1] if run.status else None
        line('presentation at the end (null = disposed, reason lost)', field(lastf, ['presentation']) if lastf else MISSING, where(lastf, ['presentation']), counted=False)
        ready = run.text('practice-readiness-%s.json' % run.tag)
        try:
            ready = json.loads('\n'.join(ready)) if ready else MISSING
        except ValueError:
            ready = 'ERROR: not JSON'
        shown = {k: ready.get(k) for k in ('ready', 'avatars')} if isinstance(ready, dict) else ready
        need("readiness reply (launcher's copy)", shown, 'practice-readiness-%s.json' % run.tag,
             lambda v: isinstance(v, dict) and v.get('ready') is True and v.get('avatars') == 3, '{"ready":true,"avatars":3}')


def bridge_slice(run, letter):
    head("5b. The bridge's log during this run")
    bridge = run.text('range-bridge-%s.txt' % run.tag)
    if bridge is None:
        line('bridge log slice', MISSING, 'range-bridge-%s.txt' % run.tag, counted=letter != 'D')
        return
    def count(pattern):
        return len([l for l in bridge if re.search(pattern, l)])
    need('rangebatch commands (the batch; must be 0)', count(r'Command=\S*:rangebatch'), 'range-bridge-%s.txt' % run.tag, 0)
    rows = (('range commands (the bridge\'s own travel; expected 0)', r'Command=\S*:range$'),
            ('localpresentation commands', r'Command=\S*:localpresentation'),
            ('  accepted: Local presentation groups=', r'Local presentation groups='),
            ('  rejected by a guard', r'Local presentation .*rejected'),
            ('restoreweapons commands', r'Command=\S*:restoreweapons'),
            ('frame pacing changed (expected 0 on this route)', r'Frame pacing='),
            ('frame rate cap set (expected 0 on this route)', r'Frame rate cap'),
            ('death presentation at range setup (expected 0)', r'Death presentation at range setup'),
            ('menu commands', r'Command=\S*:menu'))
    for label, pattern in rows:
        line(label, count(pattern), 'range-bridge-%s.txt' % run.tag, counted=False)
    for l in bridge:
        if re.search(r'rejected|failed|Unexpected', l):
            note('bridge: ' + l[:160])
            break


# ---------------------------------------------------------------- 6. the owner's things
def owner(run):
    head("6. Nothing of the owner's was touched")
    name = 'hands-off-%s.txt' % run.tag
    lines = run.text(name) or []
    need("runner's copy-and-restore", last(lines, r'saved settings (unchanged|changed)'), name,
         lambda v: re.search(r'Input\.ini|SpectreSettings\.sav', v) is None, 'neither Input.ini nor SpectreSettings.sav named; REPORT THIS TO THE OWNER')
    for l in lines:
        if re.search(r'could not restore ', l):
            line('a saved settings file NOT put back by the runner', 'ERROR: ' + strip(l), name)
    series = series_of(run, quiet=True)
    kept = [re.search(r'fresh copy of the saved settings: (\d+) files? copied to (\S+)', l) for l in series]
    kept = [k for k in kept if k]
    line('fresh copy of the saved settings before the start', ('%s files in %s' % kept[-1].groups()) if kept else MISSING, 'series-%s.txt' % run.tag)
    before, after = run.text('%s-settings-before.txt' % run.tag), run.text('%s-settings-after.txt' % run.tag)
    if before is None or after is None:
        line('saved settings files, hashes before = after', MISSING, '%s-settings-before.txt / -after.txt' % run.tag)
    else:
        keys = [l for l in before if re.search(r'Input\.ini|SpectreSettings\.sav', l)]
        same = before == after and len(before) > 0
        value = ('%d files, identical; key files listed: %d' % (len(before), len(keys))) if same else 'ERROR: lists differ'
        if same and len(keys) < 2:
            value = 'ERROR: %s; Input.ini and SpectreSettings.sav are not both listed' % value
        line('saved settings files, hashes before = after', value, '%s-settings-before.txt / -after.txt' % run.tag)
    def said(pattern):
        hits = [re.search(pattern, l) for l in series]
        hits = [h for h in hits if h]
        return hits[-1] if hits else None
    a, b = said(r'pictures folder before the run: (\d+) files'), said(r'pictures folder after the run: (\d+) files')
    line("the engine's pictures folder as before", (('%s files before, %s after' % (a.group(1), b.group(1))) if a.group(1) == b.group(1) else 'ERROR: %s before, %s after' % (a.group(1), b.group(1))) if a and b else MISSING, 'series-%s.txt' % run.tag)


def guarded(name, section, *args):
    try:
        section(*args)
    except Exception as problem:  # the rest is still printed
        line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)')


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    s0.FULL = '--full' in argv
    logs = os.path.join(os.path.dirname(HERE), 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
    if not args:
        print(__doc__)
        return 2
    run = Run(logs, args[0])
    try:
        letter, reason, launcher = outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    determined = letter in ('A', 'B', 'C', 'D')
    print('OUTCOME: %s  %s' % (letter, reason))
    if not determined:
        note('!! the outcome is not one of A to D: %s' % letter)
    for f in run.files + run.status:
        if not isinstance(f['data'], dict):
            note('!! %s is not an object: %s' % (f['name'], show(f['data'])))
        elif mark_of(g(f['data'], 'error')) == 'ERROR':
            note('!! %s: %s' % (f['name'], show(f['data']['error'])))
    reached = letter in ('A', 'A?')
    guarded('the session', session, run, letter, launcher)
    guarded('numbers', numbers, run, reached)
    guarded('inventories', inventories, run, reached)
    guarded('swaps', swaps, run, reached)
    guarded('throw', throw, run, reached)
    if reached:
        guarded('look', look, run)
    guarded('pictures', pictures, run, reached)
    guarded('candidate', candidate, run, letter)
    guarded('bridge', bridge_slice, run, letter)
    guarded('owner', owner, run)
    c = s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], s0.marked))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
