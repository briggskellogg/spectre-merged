"""Read the result files of the three-body stage 2 session (tag threebody2). File-only.

usage: read-three-body-stage2.py <tag> [--full] [--logs DIR]

Stage 2 starts the game once on the staged test build v81 and asks the launcher for three bodies. The launcher
(patched for this one session) then takes its ordinary in-game setup route with the travel word 'threebodies': the
bridge travels to the range with the game's own two options and the same forty setup steps as for two bodies run
inside the game in one pass. Terms: tools/pending/three-body/stage2/terms.md.

Reads, all under logs/ (or --logs DIR):
  hands-off-<tag>.txt, launcher-<tag>.txt and launcher-<tag>.txt.err      (the runner)
  runner-<tag>.out / .err                                                 (the runner's own console, if it never started)
  feel-<tag>-script-<n>-<probe>-<word>.json                               (the runner's 'script:' stage)
  feel-<tag>-three-body-status-<n>.json                                   (the patched runner's 'threebody' stage)
  feel-<tag>-gate.json, shot-<tag>-<nnn>.png                              (the runner's 'gate' stage, pictures)
  series-<tag>.txt, <tag>-settings-before.txt / -after.txt,
  practice-readiness-<tag>.json, range-bridge-<tag>.txt,
  range-setup-result-<tag>.txt                                            (the command)

Prints the OUTCOME first and last:
  A  the in-game setup completed ('Three-body practice range loaded') and the first facts read counts 3 bodies
  B  the range was asked for with the word, then one of the setup steps stopped ('Range setup stopped at step')
  C  the in-game setup completed but the range has two bodies: the travel word did not give three
  D  the session never reached a range it could read (refused, another route taken, launcher ended, timed out ...)
  A? (marked, exit 1) the launcher said loaded but the facts read is neither 3 and 3 nor 2 bodies
Then one line per reading: mark | reading | value | file: field. A line marked !! is a reading the terms need that
is missing or wrong. Exit code 0 only if the outcome is A, B, C or D and no line is marked !!, else 1.

The line format, the marks, the run object and the sections that do not depend on the route (the numbers, the
inventories, the swap order, the puck's look, the pictures, the owner's things) are the stage 1 reader's, loaded
from tools/read-three-body-stage1.py as it is; nothing of it is copied here.
"""
import importlib.util
import json
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('stage1_reader', os.path.join(HERE, 'read-three-body-stage1.py'))
m = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(m)

MISSING = m.MISSING
BUILD = 81
STEPS = 40
ENTRIES = 2


def loose(phrase):
    """A pattern for `phrase` that survives a line wrap anywhere in it, even inside a word."""
    return r'\s*'.join(re.escape(c) for c in phrase if not c.isspace())


def flat(lines):
    return ' '.join(l.strip() for l in lines)


# ---------------------------------------------------------------- the outcome
def outcome(run):
    """(letter, reason, launcher lines). Decided from the launcher's own words and the first facts read only."""
    transcript = run.text('hands-off-%s.txt' % run.tag)
    out_lines = run.text('launcher-%s.txt' % run.tag) or []
    err_lines = run.text('launcher-%s.txt.err' % run.tag) or []
    launcher = m.joined(out_lines) + m.joined(err_lines)
    if transcript is None:
        err = [l.strip() for l in (run.text('runner-%s.err' % run.tag) or []) if l.strip()]
        first = err[0] if err else 'logs/runner-%s.err is empty or not there' % run.tag
        return 'D', 'no transcript: the runner never started. Its own error: "%s" (see series-%s.txt, runner-%s.out/.err)' % (first, run.tag, run.tag), launcher
    said = '\n'.join(launcher)
    if re.search(r'^Three-body Practice ready', said, re.M):
        return 'D', ('the launcher took its step-by-step three-body route, not the in-game setup: the launcher part of the '
                     'session patch is not in, or the build is older than v%d' % BUILD), launcher
    if re.search(r'Original two-body practice range loaded', said):
        return 'D', 'the launcher ran its ordinary two-body route: -ThreeBodies did not reach it (session patch not in?)', launcher
    if re.search(r'^Three-body practice range loaded', said, re.M):
        f = (run.all('three-body-facts', 'read') or [None])[0]
        n, cap = m.field(f, ['player', 'avatar-states']), m.field(f, ['game-state', 'max-avatars-per-player'])
        if n == 3 and cap == 3:
            return 'A', 'the in-game setup completed with the travel word; the facts probe counts 3 bodies and GetMaxAvatarsPerPlayer() 3', launcher
        if n == 2:
            return 'C', 'the in-game setup completed, but the facts probe counts 2 bodies (GetMaxAvatarsPerPlayer() %s): the travel word did not give three' % m.show(cap), launcher
        return 'A?', 'the launcher said loaded, but the first facts read shows bodies %s and GetMaxAvatarsPerPlayer() %s' % (m.show(n), m.show(cap)), launcher
    # The launcher's stderr, each error text in one piece; the setup's own stop first.
    errors = flat(err_lines) + ' ' + flat(out_lines)
    stop = re.search(loose('Range setup stopped at step') + r'\s*(\d+)\s*' + loose('of') + r'\s*(\d+)\s*:\s*(.{0,400})', errors)
    if stop:
        detail = re.sub(r'\s+', ' ', stop.group(3)).strip()
        return 'B', 'the range was asked for with the travel word, then setup step %s of %s stopped: "%s"' % (stop.group(1), stop.group(2), detail), launcher
    text = '\n'.join(m.joined(out_lines) + m.error_blocks(err_lines) + transcript)
    for pattern, why in ((r'The in-game range setup did not report a result.*', 'the in-game setup never reported (120 s)'),
                         (r'The game closed while the range was loading.*', 'the game closed while the range was loading'),
                         (r'requires the complete local Practice build.*', 'the launcher refused the build'),
                         (r'The selected launcher build.*', 'the launcher refused the build record'),
                         (r'The kept build record.*', 'the launcher refused the build record'),
                         (r'The loaded weapon presentation build does not match.*', 'the loaded bridge is not the selected build'),
                         (r'The launcher exited while waiting.*', 'the launcher ended before a range'),
                         (r'Timed out waiting for .*', 'the runner timed out (on its range wait the game may still have been setting up)'),
                         (r'Practice could not be started.*', 'Practice was never started'),
                         (r'A Spectre client is already running.*', 'a client was already running'),
                         (r'A full-screen application .*', 'a full-screen application was in front')):
        hit = re.search(pattern, text)
        if hit:
            return 'D', '%s: "%s"' % (why, hit.group(0)[:240]), launcher
    return 'D', 'no range was reported and no reason found in the launcher or transcript', launcher


PATCH_ALARM = r'!!!!!.*(RUNNER|LAUNCHER|session patch|SESSION PATCH|hash)'


# ---------------------------------------------------------------- 0. the session
def session(run, letter, launcher):
    m.head('0. The session, the launcher and the patch')
    name = 'hands-off-%s.txt' % run.tag
    lines = run.text(name)
    if lines is None:
        m.line('transcript', MISSING, name)
        for which in ('err', 'out'):
            for l in [l for l in (run.text('runner-%s.%s' % (run.tag, which)) or []) if l.strip()][:20]:
                m.note('runner-%s.%s: %s' % (run.tag, which, l[:170]))
        lines = []
    lname = 'launcher-%s.txt' % run.tag
    m.need('runner started on the staged build', m.last(lines, r'session \S+ starting'), name,
           lambda v: ('build v%d,' % BUILD) in v, 'session ... starting: build v%d' % BUILD)
    started = letter in ('A', 'A?', 'B', 'C')
    m.need('launcher: the build it selected', m.last(launcher, r'Spectre Merged: (selected|newest completed) build'), lname,
           lambda v: ('selected build v%d.' % BUILD) in v, 'Spectre Merged: selected build v%d.' % BUILD, counted=letter != 'D')
    m.line('launcher: three bodies through the in-game setup', m.last(launcher, r'Three bodies through the in-game setup'), lname, counted=started)
    m.line('launcher: Practice requested', m.last(launcher, r'Loading the local practice range'), lname, counted=started)
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    if letter in ('A', 'A?', 'C'):
        m.need('launcher: range entries loaded with the word', len(loaded), lname, ENTRIES,
               '%d lines "Three-body practice range loaded" (the first entry and the one after leave)' % ENTRIES)
    for i, l in enumerate(loaded, 1):
        found = re.search(r'v(\d+)\): (\d+) setup steps ran in-game in (\d+) ms', l)
        if found:
            m.need('launcher: entry %d' % i, 'v%s, %s setup steps in %s ms' % found.groups(), lname,
                   lambda v, f=found: f.group(1) == str(BUILD) and f.group(2) == str(STEPS), 'v%d and %d setup steps' % (BUILD, STEPS))
        else:
            m.line('launcher: entry %d' % i, 'ERROR: not readable: ' + l[:120], lname)
    other = m.last(launcher, r'Original two-body practice range loaded|^Three-body Practice ready')
    m.need('no other route ran', other if other is not MISSING else 'absent', lname, 'absent',
           'absent: neither the two-body line nor the step-by-step route\'s "Three-body Practice ready"')
    m.line('launcher: an error that ended it', m.last(launcher, r'Range setup stopped|did not report a result|game closed while|requires the complete|Write-Error|^\S*\.ps1 :'), lname + '.err', counted=False)
    ended = m.last(lines, r'^\[[^\]]*\] session \S+ (completed|stopped)')
    if letter in ('A', 'A?', 'C'):
        m.need('how the session ended', ended, name, lambda v: 'completed with the game still running' in v,
               'session ... completed with the game still running')
    else:
        m.need('how the session ended', ended, name,
               lambda v: 'completed; the game had already ended' not in v,
               'an end other than "the game had already ended"')
    game = m.last(lines, r'game exit code|no game process')
    m.need('how the game ended', game, name, lambda v: 'closed by this runner' in v, 'game exit code ... (closed by this runner)',
           counted=letter in ('A', 'A?', 'C'))
    if (isinstance(game, str) and 'ENDED BY ITSELF' in game) or (isinstance(ended, str) and 'the game had already ended' in ended):
        m.note('!! the game ended by itself: read the engine\'s crash dump (python tools/read-crash-dump.py latest) before naming any cause')
    m.line('runner finished', m.last(lines, r'runner finished'), name)
    for l in lines:
        if re.search(r'gave no reply|script stage:|unknown stage|NOT A FULL RECORDING|ENDED|could not be started|three bodies: |reenter|gate result|leave', l) and 'session %s starting' % run.tag not in l:
            m.note('transcript: ' + l[:170])
    series = m.series_of(run)
    sname = 'series-%s.txt' % run.tag
    m.need('runner exit code (the command)', m.last(series, r'finished \S+ \(runner exit'), sname,
           lambda v: '(runner exit 0)' in v, 'finished ... (runner exit 0)', counted=letter in ('A', 'A?', 'B', 'C'))
    m.line('session patch applied before the session', m.last(series, r'session patch applied'), sname)
    m.need('session patch taken out, runner and launcher as before',
           m.last(series, r'session patch taken out|runner and launcher: .* byte for byte as before|' + PATCH_ALARM), sname,
           lambda v: '!!!!!' not in v, 'the line "session patch taken out; ... byte for byte as before the session"')
    for l in series:
        if '!!!!!' in l and not re.search(PATCH_ALARM, l):
            m.line("the command's own alarm", 'ERROR: ' + l.strip(), sname)
        elif '!!!!!' in l or 'stops' in l:
            m.note('series: ' + l[:170])


# ---------------------------------------------------------------- 3b. the second entry
def facts_around_look(run):
    reads = run.all('three-body-facts', 'read')
    looks = [f for f in run.files if f['probe'] == 'three-body-look' and f['word'] == 'start']
    start = looks[0]['n'] if looks else None
    before = [r for r in reads if start is not None and r['n'] < start]
    after = [r for r in reads if start is not None and r['n'] > start]
    return (before[-1] if before else None), (after[0] if after else None), start


def reentry(run, reached):
    m.head('3b. The second range entry (after leave): three bodies again')
    if not reached:
        m.note('not reached')
        return
    reads = run.all('three-body-facts', 'read')
    presses = run.all('first-aim-2', 'swap')
    b, _, start = facts_around_look(run)
    last_press = presses[-1]['n'] if presses else -1
    # The read after the re-entry is the one before the look probe starts; it must be later than the first entry's reads.
    after_first_entry = [r for r in reads if r['n'] > last_press]
    if b is None or len(after_first_entry) < 2 or b['n'] != after_first_entry[1]['n']:
        m.line('facts read after the re-entry', MISSING, 'the facts read between reenter and the look probe\'s start')
        return
    m.need('game state GetMaxAvatarsPerPlayer()', m.field(b, ['game-state', 'max-avatars-per-player']), m.where(b, ['game-state', 'max-avatars-per-player']), 3)
    m.need("player's avatar states", m.field(b, ['player', 'avatar-states']), m.where(b, ['player', 'avatar-states']), 3)
    m.put('game mode options string', b, ['mode', 'options-string'])
    m.put('index of the body in control', b, ['player', 'in-control-index'], null_ok=False)
    m.put('next body (index)', b, ['player', 'next', 'body-index'], null_ok=False)
    m.body_rows(b)
    m.put('other 0: avatar states', b, ['others', 0, 'avatar-states'], counted=False)
    m.put('other 0: pawns', b, ['others', 0, 'pawns'], counted=False)


# ---------------------------------------------------------------- 4. the throw through the gate
def throw(run, reached):
    m.head("4. The puck through the gate (the runner's 'gate' stage): which body it places")
    if not reached:
        m.note('not reached')
        return
    b, a, start = facts_around_look(run)
    nxt = m.field(b, ['player', 'next', 'body-index'])
    m.line('body in control before the throw (index)', m.field(b, ['player', 'in-control-index']), m.where(b, ['player', 'in-control-index']), null_ok=False)
    m.line('next body before the throw (index)', nxt, m.where(b, ['player', 'next', 'body-index']), null_ok=False)
    gname = 'feel-%s-gate.json' % run.tag
    gate = run.json(os.path.join(run.logs, gname)) if os.path.exists(os.path.join(run.logs, gname)) else None
    if gate is None:
        m.line("the runner's gate record", MISSING, gname)
    else:
        m.need('gate: how it ended', gate.get('why', gate.get('error')), gname + ': why', 'arrived')
        m.need('gate: body swapped', gate.get('swapped'), gname + ': swapped', True)
        m.line('gate: distance from the dummy (cm)', gate.get('distance'), gname + ': distance', counted=False)
    pb, pa = m.bodies_of(b), m.bodies_of(a)
    if pb and pa and len(pb) == len(pa):
        moved = []
        for i, (x, y) in enumerate(zip(pb, pa)):
            p, q = x.get('position'), y.get('position')
            if isinstance(p, list) and isinstance(q, list) and len(p) == 3 and len(q) == 3 and all(isinstance(v, (int, float)) for v in p + q):
                d = math.sqrt(sum((p[j] - q[j]) ** 2 for j in range(3)))
                if d > 50:
                    moved.append([i, round(d)])
        m.line('bodies that moved more than 50 cm across the stage [index, cm]', moved if moved else 'none moved',
               '%s / %s: player.bodies[].position' % (b['name'], a['name']), counted=False)
        now = m.field(a, ['player', 'in-control-index'])
        m.line('body in control after the stage (index)', now, m.where(a, ['player', 'in-control-index']), null_ok=False)
        if m.is_int(nxt) and m.is_int(now):
            m.line('the body the puck placed and the swap took is the body that was next',
                   'yes' if now == nxt else 'ERROR: in control %s, next was %s' % (now, nxt), m.where(a, ['player', 'in-control-index']))
        m.put('next body after the stage (index)', a, ['player', 'next', 'body-index'], counted=False)
    else:
        m.line('body positions before and after the stage', MISSING, 'facts read before %s and after' % ('look start' if start else '?'))
    m.put('redeploy actor after the stage', a, ['player', 'redeploy-actor'], counted=False)


# ---------------------------------------------------------------- 5. the setup steps
def setup(run, letter):
    m.head("5. The in-game setup: the forty steps, the readiness reply, the swap queue")
    reached = letter in ('A', 'A?', 'C')
    name = 'range-setup-result-%s.txt' % run.tag
    lines = run.text(name)
    if lines is None:
        m.line('setup result file of this run (the last range entry)', MISSING, name, counted=letter != 'D')
    else:
        rows = [re.match(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$', l) for l in lines]
        rows = [s for s in rows if s]
        # A step that may wait is written once per try (READ logs/range-setup-result-threebody0.txt: step 10
        # 'localpresentation' FAILED and then ok). The last line of a step number is its result.
        final = {}
        for s in rows:
            final[int(s.group(1))] = s
        steps = [final[k] for k in sorted(final)]
        bad = [s for s in steps if s.group(4) != 'ok']
        m.need('setup steps in the file (distinct step numbers)', len(steps), name, STEPS)
        retried = [s for s in rows if final[int(s.group(1))] is not s]
        m.line('earlier tries of a step that then went on', ['%s %s: %s' % (s.group(1), s.group(3), s.group(4)) for s in retried] if retried else 0, name, counted=False)
        m.line('setup steps not ok', ('ERROR: ' + '; '.join('%s %s: %s %s' % (s.group(1), s.group(3), s.group(4), s.group(5)[:120]) for s in bad)) if bad else 0, name)
        for s in steps:
            if s.group(3).endswith('finish-practice-readiness.js'):
                try:
                    reply = json.loads(s.group(5))
                    shown = {k: reply.get(k) for k in ('ready', 'avatars')}
                except ValueError:
                    shown = 'ERROR: not JSON: ' + s.group(5)[:120]
                m.need('readiness step reply in the file', shown, name,
                       lambda v: isinstance(v, dict) and v.get('ready') is True and v.get('avatars') == 3, '{"ready":true,"avatars":3}', counted=reached)
            if s.group(3).endswith('recovery-status.js') and s.group(1) == '1':
                try:
                    reply = json.loads(s.group(5))
                    avatars = reply.get('avatars')
                    m.line('recovery-status step: avatars listed', len(avatars) if isinstance(avatars, list) else avatars, name, counted=False)
                except ValueError:
                    pass
    if not reached:
        return
    ready = run.text('practice-readiness-%s.json' % run.tag)
    try:
        ready = json.loads('\n'.join(ready)) if ready else MISSING
    except ValueError:
        ready = 'ERROR: not JSON'
    shown = {k: ready.get(k) for k in ('ready', 'avatars')} if isinstance(ready, dict) else ready
    m.need("readiness reply (launcher's copy)", shown, 'practice-readiness-%s.json' % run.tag,
           lambda v: isinstance(v, dict) and v.get('ready') is True and v.get('avatars') == 3, '{"ready":true,"avatars":3}')
    for f in run.status:
        m.line('status %d: swap queue' % f['n'], m.field(f, ['swap-queue']), m.where(f, ['swap-queue']), counted=False, null_ok=False)
        m.line('status %d: GetMaxAvatarsPerPlayer()' % f['n'], m.field(f, ['max-avatars']), m.where(f, ['max-avatars']), counted=False)
        m.line("status %d: the other agent's presentation (not part of this route)" % f['n'], m.field(f, ['presentation']), m.where(f, ['presentation']), counted=False)
    first = run.status[0] if run.status else None
    m.need('swap queue bound three bodies (one GA_Swap each)', m.field(first, ['swap-queue', 'bodies']), m.where(first, ['swap-queue', 'bodies']), 3)
    again = [f for f in run.status if f['n'] >= 3]
    if again:
        m.need('swap queue bound three bodies after the re-entry', m.field(again[0], ['swap-queue', 'bodies']), m.where(again[0], ['swap-queue', 'bodies']), 3)
    else:
        m.line('swap queue after the re-entry', MISSING, 'feel-%s-three-body-status-3.json' % run.tag)


# ---------------------------------------------------------------- 5b. the bridge's log
def bridge(run, letter):
    m.head("5b. The bridge's log during this run")
    name = 'range-bridge-%s.txt' % run.tag
    log = run.text(name)
    if log is None:
        m.line('bridge log slice', MISSING, name, counted=letter != 'D')
        return
    reached = letter in ('A', 'A?', 'C')

    def count(pattern):
        return len([l for l in log if re.search(pattern, l)])
    m.need('rangebatch commands with the word', count(r'Command=\S*:rangebatch:threebodies'), name, ENTRIES, counted=reached)
    m.need('rangebatch commands without the word', count(r'Command=\S*:rangebatch$'), name, 0)
    m.need('travel requests with three bodies', count(r'Requesting direct local range travel with three bodies'), name, ENTRIES, counted=reached)
    m.need('range travel requests without them', count(r'Requesting direct local range travel$'), name, 0)
    for label, pattern in (('frame pacing changed', r'Frame pacing='), ('frame rate cap set', r'Frame rate cap'),
                           ('death presentation on after range setup', r'Death presentation at range setup: on after'),
                           ('local presentation accepted', r'Local presentation groups=')):
        m.need(label, count(pattern), name, lambda v: v >= ENTRIES, 'at least %d (one per range entry)' % ENTRIES, counted=reached)
    installs = [re.search(r'Original projectile display initialization installed on (\d+) of (\d+) projectile classes', l) for l in log]
    installs = [i for i in installs if i]
    m.need('projectile display: installs (one per range entry)', len(installs), name, lambda v: v >= ENTRIES, 'at least %d' % ENTRIES, counted=reached)
    for k, i in enumerate(installs, 1):
        m.need('projectile display: install %d' % k, '%s of %s projectile classes' % i.groups(), name,
               lambda v, i=i: i.group(1) == i.group(2) and int(i.group(2)) >= 18, 'N of N with N at least 18 (18 in run ver61)')
    m.need('projectile display: refused or rejected', count(r'projectile display initialization refused|Projectile display initialization rejected'), name, 0)
    selected = [re.search(r'selected simulated state .*class=(\S+)', l) for l in log]
    selected = [s.group(1) for s in selected if s]
    m.need('projectile display: selected (class of each thrown object)', selected if selected else MISSING, name,
           lambda v: any('RedeployThrow' in c for c in v),
           'at least one selected line with a RedeployThrow class (the puck of the gate stage)', counted=reached)
    declined = [re.search(r'declined class=(\S+) actor=\S+ (.*)$', l) for l in log]
    for d in [d for d in declined if d][:12]:
        m.note('bridge: declined %s %s' % d.groups())
    m.line('projectile display: declined lines', len([d for d in declined if d]), name, counted=False)
    m.line('menu commands', count(r'Command=\S*:menu'), name, counted=False)
    shown = 0
    for l in log:
        if re.search(r'rejected|failed|refus|Unexpected|exception', l) and shown < 8:
            m.note('bridge: ' + l[:170])
            shown += 1


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    m.s0.FULL = '--full' in argv
    logs = os.path.join(os.path.dirname(HERE), 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
    if not args:
        print(__doc__)
        return 2
    run = m.Run(logs, args[0])
    try:
        letter, reason, launcher = outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    determined = letter in ('A', 'B', 'C', 'D')
    print('OUTCOME: %s  %s' % (letter, reason))
    if not determined:
        m.note('!! the outcome is not one of A to D: %s' % letter)
    for f in run.files + run.status:
        if not isinstance(f['data'], dict):
            m.note('!! %s is not an object: %s' % (f['name'], m.show(f['data'])))
        elif m.mark_of(m.g(f['data'], 'error')) == 'ERROR':
            m.note('!! %s: %s' % (f['name'], m.show(f['data']['error'])))
    reached = letter in ('A', 'A?')
    m.guarded('the session', session, run, letter, launcher)
    m.guarded('numbers', m.numbers, run, reached)
    m.guarded('inventories', m.inventories, run, reached)
    m.guarded('swaps', m.swaps, run, reached)
    m.guarded('re-entry', reentry, run, reached)
    m.guarded('throw', throw, run, reached)
    if reached:
        m.guarded('look', m.look, run)
    m.guarded('pictures', m.pictures, run, reached)
    m.guarded('setup', setup, run, letter)
    m.guarded('bridge', bridge, run, letter)
    m.guarded('owner', m.owner, run)
    c = m.s0.counts
    print()
    print('counted readings: %d ok, %d null, %d ERROR, %d MISSING; %d lines marked !!' % (c['ok'], c['null'], c['ERROR'], c['MISSING'], m.s0.marked))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and m.s0.marked == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
