"""Read the result files of the session bodyctl1 (can a body the player is not in be made to move, look and shoot by
the game's own AI controller; mod/probe/body-control.js). File-only. Terms: tools/pending/command/probe1/terms.md.

usage: read-bodyctl1.py <tag> [--logs DIR]

Prints one line per reading: mark | reading | value | file: field. A line marked !! is a reading the pass needs that
is missing or wrong; it carries the letter of its group:
  E  the setup and the route (one three-body range entry of 44 setup steps, every step ok)
  S  the stage list and the replies at their numbers (every reply of the probe echoes its word, no error field)
  T  every trial ran or was skipped by a rule stated in the terms, and was read (A, B, C, D, E, F)
  R  the release: the probe's controller and its player state gone, every body free, the counts as at the start
  G  the swap (twice) and the puck after the release, each confirmed by who holds which body
  Z  the end state as the start state (the probe's own comparison, and the presentation still running)
  I  the pictures (one per picture stage)
  K  the guards: the runner's close, the saved settings unchanged, the session patch out, mod\\candidate unchanged
Then the outcome letters, one per trial (moved / stirred / did not move, with how far and how fast; looked; shot;
state kept; released clean; swapped; puck thrown), which are measurements and never change the pass.
The last line: ANSWER Y when no line is marked, else ANSWER N <letters of the marked groups, in the order above>.
Exit code 0 only for ANSWER Y.

The screen pictures (logs/shot-<tag>-*.png) are counted only. The project folder is never printed.
"""
import glob
import json
import os
import re
import sys

STEPS = 44
B = 'script:mod/probe/body-control.js:'
S = 'script:mod/probe/screen-shot.js:'
ORDER = 'ESTRGZIK'


def _plan():
    def b(word, wait=None, role=None):
        return (B + word + (':%d' % wait if wait else ''), role or word)

    def shot(label):
        return (S + 'shot-%s:1' % label, 'shot-' + label)
    p = [('threebody', None), ('idle', None), b('facts'), shot('start')]
    for t in 'abc':
        p += [b('move-' + t, 5), b('report-' + t), shot(t)]
    p += [b('hold', 1), shot('hold'), b('look', 3), b('report-d'), shot('d'), b('shoot', 3), b('report-e'), shot('e'), b('unhold', 1)]
    p += [b('release', 2), shot('release'), b('who-1')]
    p += [b('swap-1', 4), b('report-swap-1'), b('who-2'), shot('swap-1')]
    p += [b('swap-2', 4), b('report-swap-2'), b('who-3'), shot('swap-2')]
    p += [b('puck', 7), b('report-puck'), b('who-4'), shot('puck')]
    p += [b('final'), (S + 'state', 'shots'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
SHOTS = [r for _, r in PLAN if r and r.startswith('shot-')]


def _numbers():
    roles, expected, n = {}, {}, 0
    for stage, role in PLAN:
        if not stage.startswith('script:'):
            continue
        n += 1
        parts = stage.split(':')
        expected[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
        roles[role] = n
    return roles, expected


NUMBERS, EXPECTED = _numbers()
assert len(NUMBERS) == len(EXPECTED), 'every script stage has one role of its own'
# The rules by which a trial may be skipped and still count as read (terms, "Skips that count as read").
SKIP_RULES = [r'^by the rule: neither A nor B moved beta', r'^(Error: )?missing routine', r'^(Error: )?the player is in ',
              r'^no body held', r'^the held body has no firearm in hand', r'^the clip is empty']
FAILS = []


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where_, ok=True, letter=None, wanted=None):
    if not ok:
        FAILS.append(letter or 'X')
    print('%s | %s%s | %s | %s%s' % ('  ' if ok else '!!', ('[%s] ' % letter) if letter and not ok else '', reading, show(value), where_,
                                     '' if ok or wanted is None else '  (wanted: %s)' % wanted))


def info(reading, value, where_=''):
    print('   | %s | %s | %s' % (reading, show(value, 400), where_))


def head(text):
    print()
    print('== ' + text)


def read_lines(p):
    try:
        with open(p, encoding='utf-8-sig', errors='replace') as handle:
            return handle.read().splitlines()
    except OSError:
        return []


def replies(logs, tag):
    out = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag))
    for p in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
        h = pattern.search(os.path.basename(p))
        if not h:
            continue
        try:
            with open(p, 'rb') as handle:
                data = json.loads(handle.read().decode('utf-8-sig'))
        except (OSError, ValueError) as problem:
            data = {'error': 'ERROR: not readable as JSON: %s' % str(problem)[:80]}
        out[int(h.group(1))] = {'base-word': h.group(2), 'data': data}
    return out


def at(files, role):
    f = files.get(NUMBERS.get(role))
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def by_rule(why):
    return isinstance(why, str) and any(re.search(r, why) for r in SKIP_RULES)


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith('--'):
        print(__doc__)
        return 2
    tag = args[0]
    logs = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'logs')
    if '--logs' in args:
        logs = args[args.index('--logs') + 1]
    print('session %s: %d stages, %d script stages, %d pictures planned' % (tag, len(STAGES), len(NUMBERS), len(SHOTS)))
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    files = replies(logs, tag)

    # ---- E
    head('E. The setup and the route')
    line('the transcript', 'there' if text else 'MISSING', 'hands-off-%s.txt' % tag, bool(text), 'E')
    ready = [l for l in text if re.search(r'Three-body practice range loaded \(NativeLocal, v81\): (\d+) setup steps ran in-game', l)]
    counts = [int(re.search(r'(\d+) setup steps ran in-game', l).group(1)) for l in ready]
    line('three-body range entries and their setup steps', counts or 'MISSING', 'hands-off-%s.txt' % tag, counts == [STEPS], 'E', [STEPS])
    rows = {}
    for l in read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag)):
        h = re.match(r'^(\d+)\t([SC])\t(\S+)\t(\S+)', l)
        if h:
            rows[int(h.group(1))] = (h.group(3), h.group(4))
    notok = [[n, t, r] for n, (t, r) in sorted(rows.items()) if r != 'ok']
    line('the setup result: steps 0 to %d, each last result ok' % (STEPS - 1), notok or (len(rows) if rows else 'MISSING'),
         'range-setup-result-%s.txt' % tag, sorted(rows) == list(range(STEPS)) and not notok, 'E', '%d steps, all ok' % STEPS)
    info('step 39 (the key step: target, result) [listed]', rows.get(39), 'range-setup-result-%s.txt' % tag)

    # ---- S
    head('S. The stage list and the replies at their numbers')
    started = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    listed = [s.strip() for s in started[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if started else None
    line('the stage list', 'as PLAN' if listed == STAGES else (listed[:4] if listed else 'MISSING'), 'hands-off-%s.txt' % tag,
         listed == STAGES, 'S', '%d stages of PLAN' % len(STAGES))
    misplaced, bad = [], []
    for n, (base, word) in sorted(EXPECTED.items()):
        f = files.get(n)
        if not f:
            misplaced.append([n, 'MISSING'])
            continue
        if f['base-word'] != base + ('-' + word if word else ''):
            misplaced.append([n, f['base-word']])
        d = f['data']
        if base == 'body-control':
            if not isinstance(d, dict) or d.get('word') != word or d.get('probe') != 'body-control':
                misplaced.append([n, 'reply of another word'])
            elif d.get('error'):
                bad.append([n, str(d.get('error'))[:90]])
    extra = sorted(set(files) - set(EXPECTED))
    line('every script stage has its reply, at its number, of its word', misplaced or 'yes (%d)' % len(EXPECTED), 'feel-%s-script-<n>-*.json' % tag,
         not misplaced and not extra, 'S', 'none missing or misplaced')
    line('replies of the probe with an error field', bad or 'none', 'feel-%s-script-<n>-*.json' % tag, not bad, 'S', 'none')

    # ---- T
    head('T. Every trial ran, or was skipped by its stated rule, and was read')
    facts = at(files, 'facts') or {}
    base = facts.get('baseline') or {}
    line('the start readings (three bodies, the player body, the counts)', [len(base.get('bodies') or []), base.get('player-body'),
         base.get('ai-controllers'), base.get('player-array')] if base else 'MISSING', where('facts', 'baseline'),
         len(base.get('bodies') or []) == 3 and base.get('player-body') in ('alpha', 'beta', 'omega') and isinstance(base.get('ai-controllers'), int), 'T')
    line('the player in alpha at the start (the trials are planned on beta and omega)', base.get('player-body') if base else 'MISSING', where('facts', 'baseline.player-body'),
         base.get('player-body') == 'alpha', 'T', 'alpha')
    info('the start: per body [name, role, controller-is, charges, clip]', [[b.get('body'), b.get('role'), b.get('controller-is'), b.get('charges'),
         (b.get('gun') or {}).get('clip')] for b in base.get('bodies') or []], where('facts'))
    info('the start: next-uncontrolled, num-bots, money, sponsor, dummy', [base.get('next-uncontrolled'), base.get('num-bots'), base.get('money'),
         base.get('sponsor'), base.get('dummy')], where('facts'))
    outcome = {}
    halted = None
    for t in 'abc':
        r = (at(files, 'report-' + t) or {}).get('trial') or {}
        st, why = r.get('state'), r.get('why')
        if st == 'done':
            j = r.get('judged') or {}
            # Read only when it ended by its own 3 s, or by a move the game refused (its own letter).
            ended = r.get('ended')
            ok = ((j.get('letter') in ('moved', 'stirred', 'did not move') and ended == '3 s recorded') or
                  (j.get('letter') == 'move refused' and ended == 'move refused')) and (r.get('release') or {}).get('clean') == 1
            outcome[t] = '%s (%s cm at most, top %s cm/s, %s rows; body %s, %s; ended: %s; move code %s)' % (
                j.get('letter'), j.get('max-from-start-cm'), j.get('top-speed-cm-s'), j.get('rows'), r.get('body'), r.get('mode'),
                ended, r.get('move-code'))
            line('trial %s: ran, judged by places, released clean' % t.upper(), outcome[t], where('report-' + t, 'trial'), ok, 'T')
        elif st == 'skipped' and by_rule(why):
            outcome[t] = 'skipped: ' + str(why)
            line('trial %s: skipped by its stated rule' % t.upper(), why, where('report-' + t, 'trial'), True)
        elif st == 'halted':
            halted = halted or why
            outcome[t] = 'halted: ' + str(why)
            line('trial %s: halted after an earlier fault' % t.upper(), why, where('report-' + t, 'trial'), False, 'T')
        else:
            outcome[t] = 'not read: ' + str(st)
            line('trial %s' % t.upper(), [st, why], where('report-' + t, 'trial'), False, 'T', 'done, or skipped by its stated rule')
    hold = (at(files, 'hold') or {}).get('trial') or {}
    f = hold.get('f') or {}
    if hold.get('state') == 'holding' and f:
        outcome['f'] = ('state kept' if f.get('kept') == 1 else 'state not kept') + ' (pawn player state the AI\'s: %s; owning and avatar player state the player\'s: %s, %s)' % (
            f.get('pawn-player-state-is-ai'), f.get('owning-player-state-is-player'), f.get('avatar-player-state-is-player'))
        line('trial F: read while held', outcome['f'], where('hold', 'trial.f'), True)
        info('trial F: charges before and during, money (player, AI), sponsor (player, AI)', [f.get('charges-before'), f.get('charges-during'),
             f.get('player-money'), f.get('ai-money'), f.get('player-sponsor'), f.get('ai-sponsor')], where('hold', 'trial.f'))
    elif hold.get('state') == 'skipped' and by_rule(hold.get('why')):
        outcome['f'] = 'skipped: ' + str(hold.get('why'))
        line('trial F (the hold): skipped by its stated rule', hold.get('why'), where('hold', 'trial'), True)
    else:
        outcome['f'] = 'not read: ' + str(hold.get('state'))
        line('trial F (the hold)', [hold.get('state'), hold.get('why')], where('hold', 'trial'), False, 'T', 'holding, with its reads')
    for t, role, letters in (('d', 'report-d', ('looked (body turned)', 'looked (controller only)', 'did not look')),
                             ('e', 'report-e', ('shot', 'not shot', 'shot, trigger still held', 'not shot, trigger still held'))):
        r = (at(files, role) or {}).get('trial') or {}
        if r.get('state') == 'done' and r.get('letter') in letters:
            extra_ = ('body %s deg off, controller %s deg off' % (r.get('body-off-deg'), r.get('controller-off-deg'))) if t == 'd' else \
                ('clip %s -> %s, rounds spent %s' % ((r.get('before') or [None])[0], (r.get('after') or [None])[0], r.get('spent')))
            outcome[t] = '%s (%s)' % (r.get('letter'), extra_)
            line('trial %s: ran and was read' % t.upper(), outcome[t], where(role, 'trial'), 'trigger still held' not in r.get('letter'), 'T')
        elif r.get('state') == 'skipped' and by_rule(r.get('why')):
            outcome[t] = 'skipped: ' + str(r.get('why'))
            line('trial %s: skipped by its stated rule' % t.upper(), r.get('why'), where(role, 'trial'), True)
        else:
            outcome[t] = 'not read: ' + str(r.get('state'))
            line('trial %s' % t.upper(), [r.get('state'), r.get('why')], where(role, 'trial'), False, 'T', 'done, or skipped by its stated rule')
    u = at(files, 'unhold') or {}
    uh = u.get('unhold')
    line('the unhold: beta let go clean (or nothing held after a stated skip)', uh if not isinstance(uh, dict) else {'clean': uh.get('clean'), 'steps': uh.get('steps')},
         where('unhold', 'unhold'), (isinstance(uh, dict) and uh.get('clean') == 1) or (uh == 'nothing held' and outcome.get('f', '').startswith('skipped')), 'T')
    if halted:
        info('the probe halted (a fault left a body in an unknown state)', halted)

    # ---- R
    head('R. The release')
    rel = (at(files, 'release') or {}).get('released') or {}
    line('released clean (controller and its player state gone, bodies free, counts as at the start, no release error)',
         {k: rel.get(k) for k in ('clean', 'controller-left', 'ai-player-state-left', 'ai-controllers-as-start', 'player-array-as-start', 'bodies-free')} if rel else 'MISSING',
         where('release', 'released'), rel.get('clean') == 1, 'R', 'clean 1')
    info('the release steps, the controller role read before removal', [rel.get('steps'), rel.get('controller-role')], where('release'))

    # ---- G
    head('G. The swap and the puck after the release')
    whos = {}
    for k in ('1', '2', '3', '4'):
        w = (at(files, 'who-' + k) or {}).get('who') or {}
        whos[k] = w
        line('who-%s: the player holds exactly one body, no other controller holds one' % k, [w.get('player-body'), [b.get('controller-is') for b in w.get('bodies') or []]] if w else 'MISSING',
             where('who-' + k, 'who'), w.get('one') == 1, 'G')
        info('who-%s: next uncontrolled, AI controllers, NumBots, per body [owner the player, pawn player state]' % k,
             [w.get('next-uncontrolled'), w.get('ai-controllers'), w.get('num-bots'),
              [[b.get('body'), b.get('owner-is-player'), b.get('pawn-player-state')] for b in w.get('bodies') or []]] if w else 'MISSING', where('who-' + k))
    for k in ('1', '2'):
        g = (at(files, 'report-swap-' + k) or {}).get('g') or {}
        ok = g.get('state') == 'done' and str(g.get('letter', '')).startswith('swapped') and whos.get(str(int(k) + 1), {}).get('player-body') == g.get('after')
        outcome['swap-' + k] = g.get('letter') or 'not read: %s' % g.get('state')
        line('swap %s: another body in control, and who-%d says the same' % (k, int(k) + 1), outcome['swap-' + k], where('report-swap-' + k, 'g'), ok, 'G')
    g = (at(files, 'report-puck') or {}).get('g') or {}
    outcome['puck'] = g.get('letter') or 'not read: %s' % g.get('state')
    line('the puck: a redeploy seen or a body moved 100 cm or more', [outcome['puck'], g.get('moved-cm')], where('report-puck', 'g'),
         g.get('state') == 'done' and str(g.get('letter', '')).startswith('puck thrown'), 'G')

    # ---- Z
    head('Z. The end state as the start state')
    fin = at(files, 'final') or {}
    c = fin.get('final') or {}
    line('the probe\'s comparison with the start', c.get('as-start') if c else 'MISSING', where('final', 'final'), c.get('as-start') == 1, 'Z', 1)
    info('the comparison by item', c, where('final', 'final'))
    status = [l for l in text if re.search(r'three-body status \d+: ', l)]
    last = status[-1] if status else ''
    line('the presentation still running at the end (the runner\'s last three-body status)', 'active' if '"active":true' in last else (last[-120:] if last else 'MISSING'),
         'hands-off-%s.txt' % tag, len(status) == 2 and '"active":true' in last, 'Z', 'two status lines, the last active')

    # ---- I
    head('I. The pictures')
    moved = [l for l in text if re.search(r'pictures: \d+ moved to logs', l)]
    n_moved = int(re.search(r'pictures: (\d+) moved', moved[-1]).group(1)) if moved else 0
    pngs = len(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    line('pictures moved to logs, one per picture stage', [n_moved, pngs], 'hands-off-%s.txt; shot-%s-*.png' % (tag, tag),
         n_moved == len(SHOTS) and pngs == len(SHOTS), 'I', len(SHOTS))

    # ---- K
    head('K. The guards')
    for label, pattern in (('the runner closed the game', r'game exit code .*\(closed by this runner\)'),
                           ('saved settings unchanged (the runner)', r'saved settings unchanged'),
                           ('the runner finished', r'runner finished')):
        line(label, 'yes' if any(re.search(pattern, l) for l in text) else 'MISSING', 'hands-off-%s.txt' % tag,
             any(re.search(pattern, l) for l in text), 'K')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    after = series[max([i for i, l in enumerate(series) if l.startswith('===== series started')] or [0]):]
    for label, pattern in (('the session patch out, the three files as before', r'(session patch taken out; .* byte for byte as before the session|byte for byte as before the session, the patch is not in)'),
                           ('saved settings files as before (the command)', r'saved settings files are byte for byte as before the run'),
                           ('mod\\candidate as before', r'mod\\candidate holds the same files as before the session')):
        line(label, 'yes' if any(re.search(pattern, l) for l in after) else 'MISSING', 'series-%s.txt' % tag, any(re.search(pattern, l) for l in after), 'K')
    alarms = [l[:100] for l in after if '!!!!!' in l]
    line('no alarm line in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'K', 'none')

    # ---- the outcome
    head('The outcome, one letter per trial (measurements; they never change the pass)')
    for k in ('a', 'b', 'c', 'd', 'e', 'f'):
        print('   %s: %s' % (k.upper(), outcome.get(k, 'not read')))
    print('   released: %s' % ('released clean' if rel.get('clean') == 1 else 'not released clean' if rel else 'not read'))
    for k in ('swap-1', 'swap-2', 'puck'):
        print('   %s: %s' % (k, outcome.get(k, 'not read')))
    marked = ''.join(x for x in ORDER if x in FAILS)
    print()
    print('ANSWER Y' if not FAILS else 'ANSWER N %s' % marked)
    return 0 if not FAILS else 1


if __name__ == '__main__':
    sys.exit(main())
