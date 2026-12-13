"""Read the result files of the session storestart1 (three bodies, the store in a start of its own). File-only.

usage: read-storestart1.py <tag> [--logs DIR]

The session (terms: tools/pending/three-body/store/terms5.md): the patched launcher (tools/pending/three-body/store/
launcher.patch, its -ThreeBodyStore switch) puts the store step mod/candidate/three-body-store-2.js into the three-body
setup list, so the start's own setup installs it at every range entry; the session never sends the step to install it.
Two range entries on the staged test build v81. Parts: S the setup installs it and the menu was never opened; H the save
call's hold tried alone (mod/probe/store-close-hold.js, on a call that changes nothing, then the hold with no close); O
the game's own opening; K the close alone (nothing bought) under the hold, then the game's own opening again; B one gun
for each body; C the close with the guns bought under the hold, the opening again, one more gun, the close for the leave;
E the second range entry: the setup installs the step again, the opening, the guns as the game keeps them (a reading);
Z the removal by its word. The buy menu is closed ONLY by the hold probe's 'close' word under the hold (its OnExit calls
the save game's SaveIfDirty, bundle 117145).

Prints the route's OUTCOME first (the stage 2 reader's own decision through the stage 6 reader), then one line per
reading: mark | reading | value | file: field. A line marked !! is missing or wrong; it carries the letter of its group:
L the stage list and the replies, S the setup, P the pages, N the reads, I the pictures, G the guards. Then the trials,
each predicted and measured: S1, H1, H2, O1, K1, K2, B1 to B3, C1 to C4, E1, E2, Z1; each "as predicted", "differently
(...)", "failed (...)" or "not measured (...)". Then, reported by their own letters and NOT part of the answer: Q1 the
guns and the money at the second entry, Q2 what the setup's install at the second entry found of the first world, Q3
when the close reached the hold (in the close's own reply or later).

R: "complete" only when no line of L, S, P, N, I or G is marked; otherwise R names the first by its letter in that order
(a reader error, X, last). ANSWER: "pass" only when R is complete and every trial went as predicted; otherwise "not a
pass" with the first reason. Exit code 0 only for "pass".

The screen pictures (logs/shot-<tag>-*.png) are counted only; nothing of a picture is read, printed, copied or kept.
The project folder is never printed.
"""
import glob
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STEPS = 45
ENTRIES = 2
NAMES = ['alpha', 'beta', 'omega']
LABELS = {'alpha': 'ALPHA', 'beta': 'BETA', 'omega': 'OMEGA'}
YOU = ' (YOU)'
STORE_STEP = 'mod/candidate/three-body-store-2.js'
STORE_CHECK = 'three-body-store:2:installed'
STORE_CHECK_TEXT = '"check":"three-body-store:2:installed"'
STORE_VERSION = 2
KEY_CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
AT = {39: 'mod/candidate/three-body-puck-key-2.js', 40: 'mod/three-body-colours.js', 41: 'runtime/three-body-paint-root.js',
      42: 'mod/candidate/three-body-puck-paint.js', 43: STORE_STEP, 44: 'mod/candidate/finish-practice-readiness.js'}
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
STORE_SENTENCE = 'The three-body store is in the setup: in the range open the buy menu, click a body, then choose any gun for it.'
REPLY_BOUND = 7000
EPS = 0.5
HUE = {'alpha': [1, 0.9911, 0.0018], 'beta': [0, 0.557, 1], 'omega': [1, 0.0018, 0]}
DIM = 0.35
# The row's first two slots as the game sets them (MEASURED: store3 and store4, logs/store4-readings.txt).
SLOT0 = {'padding': [0, 0, 0, 0], 'size': [0, 1], 'h-align': 0}
SLOT1 = {'padding': [0, 0, 0, 0], 'size': [1, 1], 'h-align': 3}

SF = 'script:mod/probe/store-facts.js:'
SM = 'script:mod/probe/store-menu-2.js:'
ST = 'script:' + STORE_STEP + ':'
H = 'script:mod/probe/store-close-hold.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
PROBE = 'store-menu-2'
HOLD_PROBE = 'store-close-hold'
STEP_NAME = 'three-body-store'
STEP_BASE = 'three-body-store-2'

# The guns (MEASURED in store4: the cells and the prices; READ: shipping-bundle.js 43364-43385).
ORDER_OF_BODIES = [('beta', 'weapon_smg_tactical', 'press'), ('omega', 'weapon_sniper_semiauto', 'buy'), ('alpha', 'weapon_ar_standard', 'buy')]
MORE = ('omega', 'weapon_pistol_suppressed')
PRICE = {'weapon_smg_tactical': 500, 'weapon_sniper_semiauto': 700, 'weapon_ar_standard': 1200, 'weapon_pistol_suppressed': 200}

# ---- the plan (terms5.md, "The plan"); the generator writes exactly this list into the command.
BRIEF_PAGES, HUD_PAGES = 5, 2
WAIT = {'open-buy': 2, 'remove': 2, 'close': 2}


def _menu(word, role):
    return (SM + word + (':%d' % WAIT[word] if word in WAIT else ''), role)


def _step(word, role, wait=None):
    w = wait if wait is not None else WAIT.get(word)
    return (ST + word + (':%d' % w if w else ''), role)


def _hold(word, role):
    return (H + word + (':%d' % WAIT[word] if word in WAIT else ''), role)


def _pages(src, kind, count, prefix):
    return [(src + '%s-%d' % (kind, n), '%s-%d' % (prefix, n)) for n in range(1, count + 1)]


def _shot(label):
    return (S + 'shot-%s:1' % label, 'shot-' + label)


def _close(n):
    """One close of the buy menu under the hold: the hold on, the game's own close, the hold read, the step read, the
    hold put back, a picture of the range without the menu."""
    return [_hold('hold-on', 'hold-on-%d' % n), _hold('close', 'close-%d' % n), _hold('hold-state', 'hold-state-%d' % n),
            _step('state', 'state-closed-%d' % n), _hold('hold-off', 'hold-off-%d' % n), _shot('closed-%d' % n)]


def _reopen(n):
    return [_menu('open-buy', 'open-%d' % (n + 1)), _step('state', 'state-reopened-%d' % n), _menu('place-read', 'row-reopened-%d' % n), _shot('reopened-%d' % n)]


def _plan():
    # ---- S: the range as the setup left it; the menu never opened; the step's state as the setup installed it
    p = [('threebody', None), (F + ':2', 'facts-first'), ('idle', None), _menu('state', 'menu-state'), _step('state', 'state-setup')]
    # ---- H: the hold tried alone, first on a call that changes nothing, then on the save call with no close
    p += [_hold('hold-try-set', 'try-set'), _hold('hold-try-read', 'try-read'), _hold('hold-on', 'hold-on-alone'), _hold('hold-state', 'hold-state-alone'),
          _hold('hold-off', 'hold-off-alone')]
    # ---- O: the game's own opening
    p += [_menu('open-buy', 'open-1')] + _pages(SM, 'buy-brief', BRIEF_PAGES, 'brief')
    p += [_step('state', 'state-opened'), _menu('place-read', 'row-opened'), _shot('opened')]
    # ---- K: the close alone (nothing bought yet), then the game's own opening again
    p += _close(1) + _reopen(1)
    # ---- B: one gun for each body
    for body, gun, how in ORDER_OF_BODIES:
        p += [_step('click-' + body, 'click-' + body), _step('select-' + body, 'select-' + body)]
        if how == 'press':
            p += [_step('press-' + gun, 'press-' + body, 2)]
        p += [_step('buy-' + gun, 'buy-' + body, 2), _step('state', 'state-' + body), _shot(body)]
    # ---- C: the close with the guns bought, the opening again, one more gun, the close for the leave
    p += _close(2) + _reopen(2)
    p += [_step('select-' + MORE[0], 'select-more'), _step('buy-' + MORE[1], 'buy-more', 2), _step('state', 'state-more'), _shot('more')]
    p += _close(3)
    p += [_hold('hold-state', 'hold-state-leave'), (S + 'state', 'shots-first'), _menu('state', 'menu-before-leave')]
    # ---- E: the second range entry; the setup installs the step again; the opening; the guns as the game keeps them
    p += [('threebody', None), ('leave', None), ('reenter', None), ('threebody', None), (F + ':2', 'facts-second'), ('idle', None),
          _menu('state', 'menu-state-2'), _step('state', 'state-setup-2'), _menu('open-buy', 'open-e')]
    p += [_step('state', 'state-opened-e'), _menu('place-read', 'row-opened-e')] + _pages(SF, 'hud', HUD_PAGES, 'e-hud') + [_shot('entry-2')]
    # ---- Z: the removal by its word
    p += [_step('remove', 'remove'), _step('state', 'state-removed'), _menu('place-read', 'row-removed'), _shot('removed'), (S + 'state', 'shots-end'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
LEAVE_AT = STAGES.index('leave')
SHOTS = [r[len('shot-'):] for _, r in PLAN if r and r.startswith('shot-')]
SHOTS_FIRST = [r[len('shot-'):] for s, r in PLAN[:LEAVE_AT] if r and r.startswith('shot-')]
SHOTS_SECOND = [r[len('shot-'):] for s, r in PLAN[LEAVE_AT:] if r and r.startswith('shot-')]
CLOSES = 3
MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
            'step with its check text, and not version 1 of the key step, and does not name the store step (session patch: the runner, then '
            'the launcher with its -ThreeBodyStore switch)')


def _numbers():
    roles, names, n = {}, {}, 0
    for stage, role in PLAN:
        if not stage.startswith('script:'):
            continue
        n += 1
        parts = stage.split(':')
        names[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
        roles[role] = n
    return roles, names


NUMBERS, EXPECTED = _numbers()
assert len(NUMBERS) == len(EXPECTED), 'every script stage has one role of its own'
GROUPS = [('brief', ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)], 'buy-brief'), ('e-hud', ['e-hud-%d' % n for n in range(1, HUD_PAGES + 1)], 'hud')]
PAGED = set(NUMBERS[r] for _, roles, _k in GROUPS for r in roles)

FAILS = []
MARKED = [0]


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where_, ok=True, letter=None, wanted=None):
    mark = '  ' if ok else '!!'
    if not ok:
        MARKED[0] += 1
        FAILS.append((letter or 'X', reading))
    print('%s | %s%s | %s | %s%s' % (mark, ('[%s] ' % letter) if letter and not ok else '', reading, show(value), where_,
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


def num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def failed(v):
    return isinstance(v, str) and v.startswith('ERROR: ')


def gun_id(v):
    return isinstance(v, str) and v != '' and not failed(v)


def jload(text):
    try:
        v = json.loads(text)
        return v if isinstance(v, dict) else None
    except ValueError:
        return None


def replies(logs, tag):
    out = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag))
    for p in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
        h = pattern.search(os.path.basename(p))
        if not h:
            continue
        try:
            with open(p, 'rb') as handle:
                raw = handle.read()
            data = json.loads(raw.decode('utf-8-sig'))
        except (OSError, ValueError) as problem:
            raw, data = b'', {'error': 'ERROR: not readable as JSON: %s' % problem}
        out[int(h.group(1))] = {'name': os.path.basename(p), 'base-word': h.group(2), 'data': data, 'bytes': len(raw)}
    return out


def at(files, role):
    f = files.get(NUMBERS.get(role))
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def state_of(files, role):
    s = (at(files, role) or {}).get('state')
    return s if isinstance(s, dict) else None


# ---------------------------------------------------------------- L: the stage list and the replies
STAGE_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] stage: (\S+)$')


def numbering(logs, tag, files):
    head("1. The session's stage list and the replies at their numbers (L)")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    line('the whole stage list', 'as PLAN' if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'L', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    got = [STAGE_LINE.match(l).group(1) for l in text if STAGE_LINE.match(l)]
    line("the transcript's stage lines, every one, in order", 'as PLAN' if got == STAGES else
         next(([k + 1, got[k] if k < len(got) else 'MISSING', STAGES[k] if k < len(STAGES) else 'NONE'] for k in range(max(len(got), len(STAGES)))
               if k >= len(got) or k >= len(STAGES) or got[k] != STAGES[k]), None),
         'hands-off-%s.txt' % tag, got == STAGES, 'L', 'one stage line per stage of PLAN, in order (%d)' % len(STAGES))
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        d = f['data'] if isinstance(f['data'], dict) else {}
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
        elif base in ('store-facts', 'store-menu-2') and (d.get('word') != word or (base == 'store-menu-2' and d.get('probe') != PROBE)):
            misplaced.append([n, word, 'reply of %s %s' % (str(d.get('probe'))[:20], str(d.get('word'))[:40])])
        elif base == HOLD_PROBE and (d.get('probe') != HOLD_PROBE or d.get('word') != word):
            misplaced.append([n, word, 'reply of %s %s' % (str(d.get('probe'))[:20], str(d.get('word'))[:40])])
        elif base == STEP_BASE and (d.get('step') != STEP_NAME or d.get('word') != word or d.get('version') != STORE_VERSION):
            misplaced.append([n, word, 'reply of %s %s version %s' % (str(d.get('step'))[:20], str(d.get('word'))[:40], str(d.get('version'))[:6])])
    line('every reply at the number of its stage (a store or hold reply also by its probe or step and the word it echoes)', misplaced or 'yes (%d replies)' % len(files),
         'feel-%s-script-<n>-*.json' % tag, not misplaced, 'L')
    missing = [n for n in sorted(EXPECTED) if n not in PAGED and n not in files]
    line('script stages without a reply (pages: under P)', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'L', 'none')
    bad = []
    for n in sorted(EXPECTED):
        f = files.get(n)
        if not f:
            continue
        d = f['data']
        if not isinstance(d, dict):
            bad.append([n, 'not an object'])
        elif d.get('error'):
            bad.append([n, str(d.get('error'))[:100]])
    line('replies with an error field', bad or 'none', 'feel-%s-script-<n>-*.json' % tag, not bad, 'L', 'none')
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in ('store-facts', 'store-menu-2', STEP_BASE, HOLD_PROBE) and f['bytes'] >= REPLY_BOUND]
    line('the store and hold replies under their bound (7,000 bytes)', big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'L', 'every one')
    cut = [n for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] == STEP_BASE and isinstance(f['data'], dict) and
           isinstance(f['data'].get('state'), dict) and f['data']['state'].get('panels-cut')]
    line("the step's replies with their panels (none cut to keep the bound)", cut or 'none cut', 'feel-%s-script-<n>-three-body-store-2-*.json' % tag, not cut, 'L', 'none cut')
    left = [l.split('] ', 1)[-1][:120] for l in text if re.search(r'\] leave: ', l)]
    info("the runner's leave lines [listed]", left[:3], 'hands-off-%s.txt' % tag)
    again = [l.split('] ', 1)[-1] for l in text if re.search(r'\] reenter: ', l)]
    line("the runner's second entry: completed its in-game setup; no aim recording",
         again or 'MISSING', 'hands-off-%s.txt' % tag,
         any('second range entry completed its in-game setup' in l for l in again) and any('no aim recording' in l for l in again)
         and not any('did NOT complete' in l or 'skipped' in l or 'could not be started' in l for l in again), 'L',
         'both lines, no failure line')
    return text


# ---------------------------------------------------------------- S: the setup at both entries
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')


def entry_copies(logs, tag):
    names = sorted(glob.glob(os.path.join(logs, 'range-setup-result-%s-entry-*.txt' % tag)),
                   key=lambda p: int(re.search(r'-entry-(\d+)\.txt$', p).group(1)) if re.search(r'-entry-(\d+)\.txt$', p) else 0)
    groups = []
    for p in names:
        with open(p, 'rb') as handle:
            data = handle.read()
        if groups and data.startswith(groups[-1][1]) and data != groups[-1][1]:
            groups[-1] = (groups[-1][0] + [os.path.basename(p)], data)
        else:
            groups.append(([os.path.basename(p)], data))
    return groups


def final_rows(lines_):
    final = {}
    for r in (SETUP_ROWS.match(l) for l in lines_):
        if r:
            final[int(r.group(1))] = r
    return final


SETUP_REPLIES = {}


def setup(logs, tag, launcher, letter):
    head('2. The setup (S): %d steps at each of %d entries, every one ok; step 43 the store step with its check text, step 44 the readiness step' % (STEPS, ENTRIES))
    line("the route's outcome", letter, '(the stage 2 reader through the stage 6 reader)', letter == 'A', 'S', 'A')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS] * ENTRIES, 'S', [STEPS] * ENTRIES)
    line('launcher: the paint sentence at each entry', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname,
         len(loaded) == ENTRIES and all(SENTENCE in l for l in loaded), 'S', [True] * ENTRIES)
    said = [l for l in launcher if STORE_SENTENCE in l]
    line("launcher: its own line for the store switch (once, at its start)", len(said), lname, len(said) == 1, 'S', 1)
    groups = entry_copies(logs, tag)
    line('the setup watch: range entries found in its copies (copies per entry)', [len(g[0]) for g in groups] or 'none',
         'range-setup-result-%s-entry-<n>.txt' % tag, len(groups) == ENTRIES, 'S', '%d entries' % ENTRIES)
    runner_copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    if groups:
        last = groups[-1][1].decode('utf-8', 'replace').splitlines()
        line("the runner's copy is the last entry's final copy", runner_copy == last if runner_copy else "the runner's copy MISSING",
             'range-setup-result-%s.txt' % tag, bool(runner_copy) and runner_copy == last, 'S', 'the same lines')
    entries = [('entry %d' % (i + 1), g[1].decode('utf-8', 'replace').splitlines(), ', '.join(g[0])) for i, g in enumerate(groups[:ENTRIES])]
    for k in range(len(entries), ENTRIES):
        entries.append(('entry %d' % (k + 1), [], 'range-setup-result-%s-entry-<n>.txt' % tag))
    for k, (label, lines_, name) in enumerate(entries):
        if not lines_:
            line('%s: the result file' % label, 'MISSING', name, False, 'S')
            continue
        final = final_rows(lines_)
        line('%s: distinct step numbers' % label, len(final), name, len(final) == STEPS and sorted(final) == list(range(STEPS)), 'S', '%d steps, 0 to %d' % (STEPS, STEPS - 1))
        notok = [[n, r.group(3), r.group(4)] for n, r in sorted(final.items()) if r.group(4) != 'ok']
        line('%s: steps whose last result is not ok' % label, notok or 'none', name, bool(final) and not notok, 'S', 'none')
        for n, target in sorted(AT.items()):
            r = final.get(n)
            line('%s: step %d (target, last result)' % (label, n), [r.group(3), r.group(4)] if r else 'MISSING', name,
                 bool(r) and [r.group(3), r.group(4)] == [target, 'ok'], 'S', [target, 'ok'])
        r = final.get(39)
        line('%s: step 39, the key step\'s check text in its reply' % label, (KEY_CHECK_TEXT in r.group(5)) if r else 'MISSING', name,
             bool(r) and KEY_CHECK_TEXT in r.group(5), 'S', True)
        r = final.get(43)
        line('%s: step 43, the store step\'s check text in its reply' % label, (STORE_CHECK_TEXT in r.group(5)) if r else 'MISSING', name,
             bool(r) and STORE_CHECK_TEXT in r.group(5), 'S', True)
        SETUP_REPLIES[k + 1] = (jload(r.group(5)) if r else None, r.group(5) if r else None)


# ---------------------------------------------------------------- P: the pages of every reading
def rows_of(files, roles):
    first = at(files, roles[0]) or {}
    k = first.get('pages')
    rows = []
    for r in roles[:k if isinstance(k, int) else 0]:
        rows += (at(files, r) or {}).get('rows') or []
    return first, rows


def pages(files):
    head('3. The pages of every reading: page 1 says how many, every one of them arrived from the same reading, none cut (P)')
    for label, roles, kind in GROUPS:
        first = at(files, roles[0])
        if first is None:
            line('%s: page 1' % label, 'MISSING', where(roles[0]), False, 'P')
            continue
        k = first.get('pages')
        problems = []
        if (first.get('kind') if kind == 'buy-brief' else first.get('topic')) != kind:
            problems.append('page 1 is not a %s reading' % kind)
        if first.get('refused'):
            problems.append('refused: %s' % str(first.get('refused'))[:80])
        if not isinstance(k, int) or k < 1 or k > len(roles):
            problems.append('pages %s, planned %d' % (k, len(roles)))
        else:
            for n, r in enumerate(roles[:k], 1):
                d = at(files, r)
                if d is None:
                    problems.append('page %d missing' % n)
                    continue
                if d.get('page') != n or d.get('beyond') is not False or d.get('rows-on-page') != len(d.get('rows') or []):
                    problems.append('page %d not as labelled' % n)
                if d.get('built-at') != first.get('built-at') or (n > 1 and d.get('rebuilt') is not False):
                    problems.append('page %d from another reading' % n)
            for n, r in enumerate(roles[k:], k + 1):
                d = at(files, r)
                if d is not None and (d.get('beyond') is not True or d.get('rows')):
                    problems.append('page %d past the last not empty' % n)
            got = sum(len((at(files, r) or {}).get('rows') or []) for r in roles[:k])
            if got != first.get('rows-total') or not got:
                problems.append('rows %d of %s' % (got, first.get('rows-total')))
        if first.get('rows-cut') or first.get('truncated'):
            problems.append('cut (rows-cut %s, truncated %s)' % (first.get('rows-cut'), first.get('truncated')))
        line('%s: pages (of %d planned), rows' % (label, len(roles)), problems or [k, first.get('rows-total')], where(roles[0], 'pages'), not problems, 'P', 'every page of one reading, nothing cut')


# ---------------------------------------------------------------- N: the reads
def placed(r):
    g = (r or {}).get('g') or {}
    return isinstance(r, dict) and not r.get('missing') and isinstance(g.get('a'), list) and len(g['a']) == 2 and all(num(x) for x in g['a']) \
        and isinstance(g.get('l'), list) and len(g['l']) == 2 and all(num(x) for x in g['l'])


def needed(files):
    head('4. The reads: the gun cells and the guns of the plan among them; the menu never opened before the opening of part O (N)')
    _, rows = rows_of(files, ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)])
    by = dict((r.get('p'), r) for r in rows if isinstance(r, dict))
    cells = [by.get('gun-%d' % k) for k in range(1, 17)]
    ids = [(k + 1, c.get('id')) for k, c in enumerate(cells) if placed(c) and gun_id(c.get('id'))]
    planned = [g for _b, g, _h in ORDER_OF_BODIES]
    there = [g for g in planned if g in [i for _, i in ids]]
    line('buy menu: the three primary guns of the plan are gun cells', there if there != planned else 'all three', where('brief-1', 'rows'), there == planned, 'N', planned)
    side = [(by.get('sidearm-%d' % k) or {}).get('id') for k in range(1, 5)]
    line('buy menu: the sidearm of the plan is one of the four sidearm cells', side, where('brief-1', 'rows'), MORE[1] in side, 'N', MORE[1])
    for role in ('menu-state', 'menu-state-2'):
        s1 = (at(files, role) or {}).get('found') or {}
        line('%s: no screen in the menu layer (the menu never opened since the range entry)' % role, s1.get('no-screen'), where(role, 'found.no-screen'), s1.get('no-screen') is True, 'N', True)
    s1 = (at(files, 'menu-before-leave') or {}).get('found') or {}
    line('before the leave: no screen in the menu layer', s1.get('no-screen'), where('menu-before-leave', 'found.no-screen'), s1.get('no-screen') is True, 'N', True)
    for role in ('open-1', 'open-2', 'open-3', 'open-e'):
        o = at(files, role) or {}
        after = (o.get('after') or {}).get('top-is-buy-menu')
        line('%s: the toggle called, the buy menu on top after it' % role, [o.get('called'), after, o.get('refused'), o.get('error')], where(role),
             o.get('called') == 'hud.TogglePurchaseMenu()' and after is True and not o.get('refused') and not o.get('error'), 'N', ['hud.TogglePurchaseMenu()', True, None, None])
    bp = ((at(files, 'brief-1') or {}).get('head') or {}).get('found') or {}
    line('brief-1: read with the buy menu the top screen, the freeform menu, practice, no quick-buy tab',
         [bp.get('top-is-buy-menu'), bp.get('freeform'), bp.get('is-practice'), bp.get('quick-buy-shown')], where('brief-1', 'head.found'),
         bp.get('top-is-buy-menu') is True and bp.get('freeform') is True and bp.get('is-practice') is True and bp.get('quick-buy-shown') is False, 'N', [True, True, True, False])
    reads = [[r, 'MISSING' if at(files, r) is None else (at(files, r) or {}).get('refused')] for r in ROW_ROLES]
    line('the row readings: none refused, none missing', 'none refused' if all(at(files, r) is not None and not v for r, v in reads) else reads,
         'feel-<tag>-script-<n>-store-menu-2-place-read.json', all(at(files, r) is not None and not v for r, v in reads), 'N', 'none refused')


ROW_ROLES = ['row-opened', 'row-reopened-1', 'row-reopened-2', 'row-opened-e', 'row-removed']


# ---------------------------------------------------------------- I: the pictures
def pictures(files, logs, tag):
    head('5. The pictures: asked and found (I); counted only, a person looks at them')
    e1 = at(files, 'shots-first') or {}
    a1 = [a[1] for a in e1.get('asked') or [] if isinstance(a, list) and len(a) > 1]
    line('the first entry: the labels asked, in order', 'as planned (%d)' % len(a1) if a1 == SHOTS_FIRST else a1 or 'MISSING', where('shots-first', 'asked'), a1 == SHOTS_FIRST, 'I', SHOTS_FIRST)
    e2 = at(files, 'shots-end') or {}
    a2 = [a[1] for a in e2.get('asked') or [] if isinstance(a, list) and len(a) > 1]
    # MEASURED in twopucks1 (logs/feel-twopucks1-script-71-screen-shot-state.json): the list a picture probe keeps did not
    # carry across a range entry; if it does here, the whole list is accepted as well.
    ok2 = a2 == SHOTS_SECOND or a2 == SHOTS
    line('the second entry: the labels asked, in order', 'as planned (%d)' % len(a2) if ok2 else a2 or 'MISSING', where('shots-end', 'asked'), ok2, 'I', SHOTS_SECOND)
    found = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    sizes = [os.path.getsize(p) for p in found]
    line('picture files of more than 0 bytes', [len([s for s in sizes if s > 0]), len(found)], 'shot-%s-*.png' % tag, len([s for s in sizes if s > 0]) >= len(SHOTS), 'I',
         'at least %d' % len(SHOTS))
    for k, label in enumerate(SHOTS):
        info('picture %d: %s [a person looks]' % (k + 1, label), os.path.basename(found[k]) if k < len(found) else 'MISSING')


# ---------------------------------------------------------------- G: the guards
GOOD_SERIES = [
    ('the launcher state the command was made for', re.escape(MADE_FOR), MADE_FOR),
    ("the live launcher's blob before the session", r'^\s*\S+ (!!!!! )?the live launcher is (git blob e3e344d|NOT git blob e3e344d)', 'the live launcher is git blob e3e344d'),
    ('the live launcher puts the colours step into the setup', r'the live launcher (puts|does not put) mod/three-body-colours\.js', 'the live launcher puts'),
    ('before the session: the live launcher names the paint step and the small step', r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) the paint step and',
     'names the paint step and the small step'),
    ('before the session: the live launcher names the candidate key step with its check text',
     r'^\s*\S+ (!!!!! )?the live launcher (names|does NOT name) the candidate key step', 'the live launcher names the candidate key step with its check text'),
    ('before the session: the live launcher does not name version 1 of the key step', r'^\s*\S+ (!!!!! )?the live launcher (does not name|NAMES) version 1',
     'the live launcher does not name version 1 of the key step'),
    ('before the session: the live launcher does not name the store step', r'^\s*\S+ (!!!!! )?the live launcher (does not name|NAMES) the store step',
     'the live launcher does not name the store step'),
    ("before the session: the store step's blob", r'^\s*\S+ (!!!!! )?the store step is (git blob|NOT git blob)', 'the store step is git blob'),
    ("before the session: the hold probe's blob", r'^\s*\S+ (!!!!! )?the hold probe is (git blob|NOT git blob)', 'the hold probe is git blob'),
    ('once the patch is in: the patched launcher names the store step with its check text and its switch',
     r'the patched launcher (names|does NOT name) the store step', 'the patched launcher names the store step with its check text and its switch'),
    ('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
    ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
    ('the runner, the launcher and the readiness step as before (the session patch taken out)',
     r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION', 'byte for byte as before the session'),
    ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
     'names the paint step and the small step'),
    ('after the session: the live launcher names the candidate key step with its check text',
     r'after the session the live launcher (names|does NOT name) the candidate key step', 'after the session the live launcher names the candidate key step with its check text'),
    ('after the session: the live launcher does not name the store step', r'after the session the live launcher (does not name|NAMES) the store step',
     'after the session the live launcher does not name the store step'),
    ("after the session: the live launcher's blob", r'after the session the live launcher is (git blob e3e344d|NOT git blob e3e344d)',
     'after the session the live launcher is git blob e3e344d'),
    ("after the session: the store step's blob", r'after the session the store step is (git blob|NOT git blob)', 'after the session the store step is git blob'),
    ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
     'holds no picture of the other half'),
    ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started')]


def guards(logs, tag, text):
    head('6. The guards of the command (series file), the runner\'s own settings line and the pictures folder (G)')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    for reading, pattern, good in GOOD_SERIES:
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'G', good[:80])
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'G', 'none')
    a = re.search(r'pictures folder before the run: (\d+) files', '\n'.join(series))
    b = re.search(r'pictures folder after the run: (\d+) files', '\n'.join(series))
    line("the engine's pictures folder: files before and after the run", [a.group(1) if a else None, b.group(1) if b else None], 'series-%s.txt' % tag,
         bool(a and b) and a.group(1) == b.group(1), 'G', 'the same')
    said = [l for l in text if re.search(r'\] saved settings (unchanged|changed)', l)]
    line("the runner's own settings line", said[-1].split('] ', 1)[1][:160] if said else 'MISSING', 'hands-off-%s.txt' % tag,
         bool(said) and said[-1].endswith('saved settings unchanged'), 'G', 'saved settings unchanged')
    new = [l for l in text if 'NEW FILES written by this run' in l]
    line('new files in the settings folders', [l.split('] ', 1)[1][:160] for l in new] or 'none', 'hands-off-%s.txt' % tag, not new, 'G', 'none')
    x, y = (read_lines(os.path.join(logs, '%s-puck-textures-%s.txt' % (tag, w))) for w in ('before', 'after'))
    line('runtime/puck-textures: the same list before and after', 'the same (%d files)' % len(x) if x and x == y else [len(x), len(y)], '%s-puck-textures-before.txt, -after.txt' % tag,
         bool(x) and x == y, 'G', 'the same lists')
    for n in range(1, 4):
        st = [l.split('] ', 1)[-1][:200] for l in text if re.search(r'\] three-body status %d: ' % n, l)]
        info('three-body status %d [listed]' % n, st[:1], 'hands-off-%s.txt' % tag)


# ---------------------------------------------------------------- the trials
def verdict(name, predicted, measure):
    try:
        v = measure()
    except Exception as problem:
        v = ('differently', 'the reader could not compare: %s: %s' % (type(problem).__name__, problem), None)
    word, why, value = v
    text = {'as': 'as predicted', 'differently': 'differently (%s)' % why, 'failed': 'failed (%s)' % why, 'not': 'not measured (%s)' % why}[word]
    print('   | %s | predicted: %s | measured: %s | %s' % (name, predicted, show(value, 600), text))
    return text


def get(files, role):
    d = at(files, role)
    if d is None:
        return None, ('not', 'no reply of %s' % role, None)
    if d.get('error'):
        return None, ('failed', '%s: %s' % (role, str(d['error'])[:120]), d.get('error'))
    if d.get('refused'):
        return None, ('failed', '%s refused: %s' % (role, str(d['refused'])[:120]), d.get('refused'))
    return d, None


def need(files, roles):
    for role in roles:
        _d, bad = get(files, role)
        if bad:
            return bad
    return None


def done(why, value):
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def bodies(st):
    return dict((b.get('body'), b) for b in (st or {}).get('bodies') or [] if isinstance(b, dict))


def ids(v):
    return [x for x in v if gun_id(x)] if isinstance(v, list) else None


def near(a, b, e=0.01):
    return num(a) and num(b) and abs(a - b) <= e


def kids_of(rd):
    return [x for x in (rd or {}).get('rows') or [] if isinstance(x, dict) and str(x.get('p', '')).startswith('child-')]


def slot3(x):
    sl = (x or {}).get('slot') or {}
    return dict((k, sl.get(k)) for k in ('padding', 'size', 'h-align'))


def panels_why(st):
    why = []
    ps = [p for p in st.get('panels') or [] if isinstance(p, dict)]
    ctl = st.get('in-control')
    if st.get('active') is not True or ctl not in NAMES:
        why.append('state: not active, or no body in control read')
    if [p.get('body') for p in ps] != NAMES or [p.get('index') for p in ps] != [0, 1, 2]:
        why.append('state: not alpha, beta, omega at 0, 1, 2')
    names = [p.get('name') for p in ps]
    if names != [LABELS[n] + (YOU if n == ctl else '') for n in NAMES]:
        why.append('state: the names are not the bodies\' (%s)' % names)
    sizes = [p.get('size') for p in ps]
    if len(sizes) != 3 or not isinstance(sizes[0], list) or sizes.count(sizes[0]) != 3:
        why.append('state: the three slots not sized alike (%s)' % sizes)
    for p in ps:
        b, n = p.get('bar'), p.get('body')
        a = 1 if n == st.get('selected') else DIM
        if not (isinstance(b, list) and len(b) == 4 and n in HUE and all(near(b[k], HUE[n][k]) for k in range(3)) and near(b[3], a)):
            why.append('state: %s\'s bar not its colour at alpha %s (%s)' % (n, a, b))
        if not num(p.get('clickable')) or p.get('clickable') < 1:
            why.append('state: %s\'s panel has no border bound for a click' % n)
    for p in ps[:2]:
        if p.get('captured') is not True or not isinstance(p.get('look-name'), str) or not p.get('look-name'):
            why.append('state: the game\'s look of %s\'s panel not read in this opening (%s, %s)' % (p.get('body'), p.get('captured'), p.get('look-name')))
    if st.get('row-children') != 3:
        why.append('state: the row does not hold three')
    return why


def row3_why(rd):
    why = []
    kids = kids_of(rd)
    if (rd or {}).get('refused') or [x.get('is') for x in kids] != ['body-1', 'body-2', 'other']:
        return ['row: not the two panels and a third, in order (%s)' % [x.get('is') for x in kids]]
    if not all(placed(x) and all(v > 0 for v in x['g']['l']) for x in kids):
        return ['row: a panel without a place or a size']
    ls = [x['g']['l'] for x in kids]
    if not all(abs(l[0] - ls[0][0]) <= EPS and abs(l[1] - ls[0][1]) <= EPS for l in ls):
        why.append('row: the three panels not alike in size (%s)' % ls)
    xs = [x['g']['a'][0] for x in kids]
    if not xs[0] < xs[1] < xs[2]:
        why.append('row: the three not side by side from left to right')
    slots = [slot3(x) for x in kids]
    if any(sl != slots[1] for sl in slots) or not isinstance(slots[1].get('size'), list):
        why.append('row: the three slots not alike (%s)' % slots)
    return why


def installed_closed_why(st, label):
    """The step as an install on a menu never opened in this world leaves it (store4's T1, MEASURED)."""
    why = []
    rp = st.get('replaced') or {}
    if st.get('active') is not True or st.get('openings') != 0 or st.get('hooks') != 0 or st.get('menu-open') is not False:
        why.append('%s: not active with no opening seen and the menu closed (%s, %s, %s, %s)' % (label, st.get('active'), st.get('openings'), st.get('hooks'), st.get('menu-open')))
    if rp.get('swapped-now') != 0 or rp.get('own-handlers') != 20 or rp.get('own-purchase-handlers') != 0 or rp.get('opening-hook') is not True \
            or rp.get('third-panel') is not True or rp.get('panel-displays') != 3:
        why.append('%s: not the install of a closed menu (no swap, 20 own handlers, no own purchase handler, the hook, the third panel, 3 displays)' % label)
    if st.get('row-children') != 3:
        why.append('%s: the row does not hold three' % label)
    if (st.get('errors') or []) != []:
        why.append('%s: errors %s' % (label, show(st.get('errors'), 120)))
    return why


def opened_why(st, openings, label):
    why = []
    rp = st.get('replaced') or {}
    sw = st.get('swap') or {}
    if st.get('menu-open') is not True or st.get('openings') != openings or st.get('hooks') != openings:
        why.append('%s: not %d openings seen by the hook with the menu open (%s, %s, %s)' % (label, openings, st.get('menu-open'), st.get('openings'), st.get('hooks')))
    if rp.get('swapped-now') != 20 or rp.get('bindings-ours-recorded') != 20 or rp.get('game-bindings-off-recorded') != 20 or rp.get('own-purchase-handlers') != 0:
        why.append('%s: not all 20 bindings swapped (%s, %s, %s, %s; failed: %s)' % (label, rp.get('swapped-now'), rp.get('bindings-ours-recorded'), rp.get('game-bindings-off-recorded'),
                                                                                       rp.get('own-purchase-handlers'), sw.get('failed')))
    if sw.get('opening') != openings or sw.get('via') != 'opening' or sw.get('closed-after') is not False:
        why.append('%s: the swap is not this opening\'s (%s)' % (label, show(sw, 120)))
    if st.get('binding') not in ('game', 'own-autorun'):
        why.append('%s: the third panel bound to nothing (%s)' % (label, st.get('binding')))
    if (st.get('errors') or []) != []:
        why.append('%s: errors %s' % (label, show(st.get('errors'), 120)))
    return why + panels_why(st)


def t_setup(files, entry, state_role):
    reply, raw = SETUP_REPLIES.get(entry, (None, None))
    bad = need(files, (state_role,))
    if bad:
        return bad
    st = state_of(files, state_role)
    if st is None:
        return 'not', 'no state of the step', None
    value = {'setup-reply': [reply.get('installed'), reply.get('check'), reply.get('menu-open'), 'removed-earlier' in reply] if reply else
             ('not readable as JSON' if raw else 'MISSING'),
             'state': [(at(files, state_role) or {}).get('installed'), st.get('active'), st.get('openings'), st.get('hooks'), st.get('menu-open'), st.get('row-children')],
             'replaced': st.get('replaced')}
    why = []
    if not raw or STORE_CHECK_TEXT not in raw:
        why.append('the setup\'s reply of step 43 does not hold the check text')
    if reply is not None and (reply.get('installed') is not True or reply.get('menu-open') is not False):
        why.append('the setup\'s install: not installed on a closed menu (%s, %s)' % (reply.get('installed'), reply.get('menu-open')))
    if (at(files, state_role) or {}).get('installed') is not True:
        why.append('the state word: not installed')
    why += installed_closed_why(st, 'state')
    return done(why, value)


def t_try(files):
    bad = need(files, ('try-set', 'try-read'))
    if bad:
        return bad
    a, b = (at(files, 'try-set') or {}).get('tried') or {}, (at(files, 'try-read') or {}).get('tried') or {}
    left = (at(files, 'try-read') or {}).get('left-behind')
    value = {'set': [a.get('routes'), a.get('same'), a.get('set'), a.get('own-set'), a.get('seen-through')],
             'read': [b.get('same-object-later'), b.get('held-reached'), b.get('value'), b.get('own-after'), b.get('class-back'), b.get('counted-after-delete'), b.get('ok')],
             'left-behind': left, 'route': (at(files, 'try-set') or {}).get('route')}
    why = []
    if a.get('routes') != [True, True, True] or a.get('same') != [True, True]:
        why.append('the save object not the same by the three routes')
    if a.get('set') is not True or a.get('own-set') is not True or a.get('seen-through') != [True, True]:
        why.append('the own getter not set or not seen through the menu\'s and the controller\'s routes')
    if b.get('ok') is not True:
        why.append('part 2 not ok (same object later, reached once, the class\'s value, deleted and the class\'s again)')
    if left != []:
        why.append('left behind: %s' % show(left, 100))
    return done(why, value)


def t_hold_alone(files):
    bad = need(files, ('hold-on-alone', 'hold-state-alone', 'hold-off-alone'))
    if bad:
        return bad
    on, hs, off = at(files, 'hold-on-alone'), at(files, 'hold-state-alone'), at(files, 'hold-off-alone')
    h = hs.get('hold') or {}
    t1, t3 = on.get('tried') or {}, off.get('tried') or {}
    value = {'on': [on.get('on'), t1.get('own-set'), t1.get('seen-through')], 'state': [h.get('on'), h.get('own-now'), h.get('seen-via-menu'), h.get('calls')],
             'off': [t3.get('deleted'), t3.get('own-after'), t3.get('class-back'), t3.get('held-calls'), t3.get('closes-under-hold'), t3.get('off')], 'left-behind': off.get('left-behind')}
    why = []
    if on.get('on') is not True or t1.get('own-set') is not True or t1.get('seen-through') != [True, True]:
        why.append('the hold not on, or not seen through both routes')
    if h.get('on') is not True or h.get('own-now') is not True or h.get('seen-via-menu') is not True or h.get('calls') != 0:
        why.append('the hold not read as standing with no call')
    if t3.get('deleted') is not True or t3.get('own-after') is not False or t3.get('class-back') != [True, True, True] or t3.get('held-calls') != 0 or t3.get('off') is not True:
        why.append('the hold not put back and read back (the class\'s own routine by every route)')
    if off.get('left-behind') != []:
        why.append('left behind: %s' % show(off.get('left-behind'), 100))
    return done(why, value)


def t_opening(files):
    bad = need(files, ('state-opened', 'row-opened'))
    if bad:
        return bad
    st, rd = state_of(files, 'state-opened'), at(files, 'row-opened')
    if st is None:
        return 'not', 'no state after the opening', None
    value = {'state': [st.get('menu-open'), st.get('openings'), st.get('hooks'), st.get('binding'), st.get('swap')], 'replaced': st.get('replaced'),
             'row': [[x.get('is'), (x.get('g') or {}).get('l'), slot3(x)] for x in kids_of(rd)]}
    return done(opened_why(st, 1, 'state') + row3_why(rd), value)


def t_close(files, n, compare_role):
    """A close under the hold: the hold on, the game's own close, the call held exactly once, the menu out of the layer, the
    step still installed with the guns and the money as before, the hold put back and read back."""
    roles = ('hold-on-%d' % n, 'close-%d' % n, 'hold-state-%d' % n, 'state-closed-%d' % n, 'hold-off-%d' % n)
    bad = need(files, roles + (compare_role,))
    if bad:
        return bad
    on, cl, hs, off = at(files, roles[0]), at(files, roles[1]), at(files, roles[2]), at(files, roles[4])
    st, before = state_of(files, roles[3]), state_of(files, compare_role)
    h, t3 = hs.get('hold') or {}, off.get('tried') or {}
    rp = (st or {}).get('replaced') or {}
    value = {'close': [cl.get('called'), cl.get('held-calls'), cl.get('top-after')], 'hold': [h.get('on'), h.get('calls'), hs.get('menu-top'), hs.get('screen-in-layer')],
             'step': [(st or {}).get('active'), (st or {}).get('menu-open'), ((st or {}).get('swap') or {}).get('closed-after'), rp.get('own-handlers'), rp.get('third-panel')],
             'off': [t3.get('deleted'), t3.get('own-after'), t3.get('class-back'), t3.get('held-calls'), t3.get('closes-under-hold'), t3.get('off')],
             'money': [(before or {}).get('money'), (st or {}).get('money')]}
    why = []
    if on.get('on') is not True:
        why.append('the hold not on')
    if cl.get('called') != 'hud.TogglePurchaseMenu()' or cl.get('top-after') is not None:
        why.append('the close not called, or a screen still in the layer after it (%s, %s)' % (cl.get('called'), cl.get('top-after')))
    if h.get('on') is not True or h.get('calls') != 1 or hs.get('menu-top') is not False or hs.get('screen-in-layer') is not False:
        why.append('the held call not reached exactly once, or the menu still in the layer (%s, %s, %s)' % (h.get('calls'), hs.get('menu-top'), hs.get('screen-in-layer')))
    if st is None or st.get('active') is not True or st.get('menu-open') is not False or (st.get('swap') or {}).get('closed-after') is not True:
        why.append('the step: not installed with the menu closed and the close seen')
    if rp.get('own-handlers') != 20 or rp.get('third-panel') is not True or rp.get('opening-hook') is not True:
        why.append('the step\'s parts not in place while closed (%s)' % show(rp, 120))
    if st is not None and before is not None and (bodies(st) != bodies(before) or st.get('money') != before.get('money')):
        why.append('the guns or the money changed at the close')
    if t3.get('deleted') is not True or t3.get('own-after') is not False or t3.get('class-back') != [True, True, True] or t3.get('held-calls') != 1 or \
            t3.get('closes-under-hold') != 1 or t3.get('off') is not True:
        why.append('the hold not put back and read back after one held call')
    if off.get('left-behind') != []:
        why.append('left behind: %s' % show(off.get('left-behind'), 100))
    return done(why, value)


def t_reopen(files, n, compare_role):
    roles = ('state-reopened-%d' % n, 'row-reopened-%d' % n)
    bad = need(files, roles + (compare_role,))
    if bad:
        return bad
    st, rd, before = state_of(files, roles[0]), at(files, roles[1]), state_of(files, compare_role)
    if st is None:
        return 'not', 'no state after the opening', None
    value = {'state': [st.get('menu-open'), st.get('openings'), st.get('hooks'), st.get('swap')], 'bodies': [bodies(before), bodies(st)], 'money': [(before or {}).get('money'), st.get('money')],
             'row': [[x.get('is'), (x.get('g') or {}).get('l')] for x in kids_of(rd)]}
    why = opened_why(st, n + 1, 'state') + row3_why(rd)
    if before is None or bodies(st) != bodies(before) or st.get('money') != before.get('money'):
        why.append('every gun and the money not as before the close')
    return done(why, value)


def t_body(files, body, gun, how, slot, roles, prev_role):
    bad = need(files, roles + [prev_role])
    if bad:
        return bad
    sel_role, press_role, buy_role, state_role = roles[0], (roles[1] if how == 'press' else None), roles[-2], roles[-1]
    sel = (at(files, sel_role) or {}).get('result') or {}
    before, after = state_of(files, prev_role), state_of(files, state_role)
    if before is None or after is None:
        return 'not', 'no state before or after', None
    b, a = bodies(before), bodies(after)
    results = []
    for r in ([press_role] if press_role else []) + [buy_role]:
        x = (at(files, r) or {}).get('result') or {}
        results.append(x.get('result') if r == press_role else x)
    sales = [x for x in results if isinstance(x, dict) and x.get('outcome') == 'bought']
    key, other = 'slot-%d' % slot, 'slot-%d' % (3 - slot)
    value = {'selected': [sel.get('outcome'), sel.get('body'), after.get('selected')], 'gun': gun,
             'outcomes': [(x or {}).get('outcome') if isinstance(x, dict) else x for x in results],
             'sale': [[x.get('price'), x.get('charged'), x.get('refunded'), x.get('roles-restored')] for x in sales],
             'money': [before.get('money'), after.get('money')], key: [(b.get(body) or {}).get(key), (a.get(body) or {}).get(key)]}
    why = []
    if sel.get('outcome') != 'selected' or sel.get('body') != body or after.get('selected') != body:
        why.append('%s not selected' % body)
    if len(sales) != 1:
        why.append('not exactly one purchase (%d)' % len(sales))
    else:
        x = sales[0]
        if x.get('body') != body or x.get('gun') != gun:
            why.append('the purchase was for %s %s' % (x.get('body'), x.get('gun')))
        if x.get('price') != PRICE[gun] or x.get('charged') != PRICE[gun] or x.get('refunded') != 0:
            why.append('price, charge or refund not as the game\'s table')
        if x.get('roles-restored') is not True:
            why.append('roles not restored')
    if how == 'press' and isinstance(results[-1], dict) and results[-1].get('outcome') not in ('bought', 'already-held'):
        why.append('the buy word after the press: %s' % results[-1].get('outcome'))
    if ids((a.get(body) or {}).get(key)) != [gun]:
        why.append('%s does not hold %s alone in %s (%s)' % (body, gun, key, (a.get(body) or {}).get(key)))
    if (a.get(body) or {}).get(other) != (b.get(body) or {}).get(other):
        why.append('%s\'s %s changed' % (body, other))
    others = [n for n in NAMES if n != body and ((a.get(n) or {}).get('slot-1') != (b.get(n) or {}).get('slot-1') or (a.get(n) or {}).get('slot-2') != (b.get(n) or {}).get('slot-2'))]
    if others or len(a) != 3 or len(b) != 3:
        why.append('other bodies changed: %s' % (others or 'not three bodies read'))
    if not (num(before.get('money')) and num(after.get('money')) and before['money'] - after['money'] == PRICE[gun]):
        why.append('the money did not fall by exactly %d (%s to %s)' % (PRICE[gun], before.get('money'), after.get('money')))
    if [body, slot, gun, PRICE[gun]] not in (after.get('sales') or []):
        why.append('no sale record of %s for %s' % (gun, body))
    if after.get('menu-open') is not True:
        why.append('the menu not open')
    return done(why, value)


def t_leave_ready(files):
    bad = need(files, ('hold-state-leave', 'menu-before-leave'))
    if bad:
        return bad
    hs = at(files, 'hold-state-leave')
    h = hs.get('hold') or {}
    s1 = (at(files, 'menu-before-leave') or {}).get('found') or {}
    value = {'hold': [h.get('on'), h.get('calls')], 'closes': hs.get('closes'), 'no-screen': s1.get('no-screen')}
    why = []
    if h.get('on') is not False:
        why.append('the hold still stands before the leave')
    cl = hs.get('closes') or []
    if len(cl) != CLOSES or any(not (isinstance(c, list) and len(c) == 3 and c[2] is False) for c in cl):
        why.append('not %d closes, each with the menu out of the layer after it (%s)' % (CLOSES, show(cl, 120)))
    if s1.get('no-screen') is not True:
        why.append('a screen in the menu layer before the leave')
    return done(why, value)


def t_entry2_open(files):
    bad = need(files, ('state-opened-e', 'row-opened-e'))
    if bad:
        return bad
    st, rd = state_of(files, 'state-opened-e'), at(files, 'row-opened-e')
    if st is None:
        return 'not', 'no state after the opening', None
    value = {'state': [st.get('menu-open'), st.get('openings'), st.get('hooks'), st.get('binding')], 'row': [[x.get('is'), (x.get('g') or {}).get('l')] for x in kids_of(rd)]}
    return done(opened_why(st, 1, 'state') + row3_why(rd), value)


def t_remove(files):
    bad = need(files, ('remove', 'state-removed', 'row-removed', 'state-opened-e'))
    if bad:
        return bad
    rm, st, ra, last = at(files, 'remove'), state_of(files, 'state-removed'), at(files, 'row-removed'), state_of(files, 'state-opened-e')
    res = rm.get('result') or {}
    rp = (st or {}).get('replaced') or {}
    kids = kids_of(ra)
    value = {'remove': [rm.get('removed'), res.get('menu-open'), res.get('game-bindings-back'), res.get('left-behind'), res.get('not-readable')],
             'state': [(st or {}).get('active'), (st or {}).get('row-children'), rp], 'row': [[x.get('is'), slot3(x)] for x in kids]}
    why = []
    if rm.get('removed') is not True or res.get('left-behind') != [] or res.get('menu-open') is not True or res.get('game-bindings-back') is not True:
        why.append('remove: not removed with the menu open, the game\'s bindings back and nothing left behind (%s)' % show(res.get('left-behind'), 160))
    if res.get('not-readable') != []:
        why.append('remove: something could not be read back (%s)' % show(res.get('not-readable'), 120))
    if st is None or st.get('active') is not False or st.get('row-children') != 2:
        why.append('state: still active or the row not of two')
    if rp.get('own-handlers') != 0 or rp.get('own-purchase-handlers') != 0 or rp.get('swapped-now') != 0 or rp.get('panel-displays') != 0 or rp.get('borders-bound') != 0 \
            or rp.get('third-panel') is not False or rp.get('opening-hook') is not False or rp.get('first-slot-as-before') is not True:
        why.append('state: something of the step still in place (%s)' % show(rp, 200))
    if st is not None and last is not None and (st.get('money') != last.get('money') or bodies(st) != bodies(last)):
        why.append('remove changed the money or the guns')
    if [x.get('is') for x in kids] != ['body-1', 'body-2'] or slot3(kids[0]) != SLOT0 or slot3(kids[1]) != SLOT1:
        why.append('the row after: not the two panels with the game\'s slots (%s)' % show([[x.get('is'), slot3(x)] for x in kids], 200))
    return done(why, value)


TRIALS = ['S1', 'H1', 'H2', 'O1', 'K1', 'K2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'C4', 'E1', 'E2', 'Z1']


def trials(files):
    head('7. The trials: predicted, measured, verdict')
    out = {}
    out['S1'] = verdict('S1 the setup installs the step (entry 1)', 'step 43 ok with the check text; the step installed on the menu never opened: no swap, 20 own handlers, the opening hook, '
                        'the third panel in a row of three', lambda: t_setup(files, 1, 'state-setup'))
    out['H1'] = verdict('H1 the hold tried on a call that changes nothing', 'the save object the same by three routes; an own GetBuyMenuStatsView seen through the menu\'s route, '
                        'reached once in the game\'s form with the class\'s value, deleted, the class\'s getter again; nothing left', lambda: t_try(files))
    out['H2'] = verdict('H2 the hold alone (no close)', 'the own SaveIfDirty set and seen through both routes, no call; deleted and the class\'s routine again by every route; nothing left',
                        lambda: t_hold_alone(files))
    out['O1'] = verdict('O1 the game\'s own opening', 'one opening seen by the hook, all 20 bindings swapped, three panels named and coloured, the row of three alike side by side',
                        lambda: t_opening(files))
    out['K1'] = verdict('K1 the close alone, under the hold', 'the game\'s close called; the held call reached exactly once; no screen in the layer; the step installed with the '
                        'close seen; guns and money as before; the hold put back and read back', lambda: t_close(files, 1, 'state-opened'))
    out['K2'] = verdict('K2 the opening again', 'two openings seen, all 20 swapped again, three panels, the row of three; guns and money as before the close',
                        lambda: t_reopen(files, 1, 'state-opened'))
    prev = 'state-reopened-1'
    for k, (body, gun, how) in enumerate(ORDER_OF_BODIES):
        roles = ['select-' + body] + (['press-' + body] if how == 'press' else []) + ['buy-' + body, 'state-' + body]
        out['B%d' % (k + 1)] = verdict('B%d %s' % (k + 1, body), '%s selected; one purchase of %s at %d; only %s changed; the money fell by %d' % (body, gun, PRICE[gun], body, PRICE[gun]),
                                       lambda body=body, gun=gun, how=how, roles=roles, prev=prev: t_body(files, body, gun, how, 1, roles, prev))
        prev = 'state-' + body
    out['C1'] = verdict('C1 the close with the guns bought, under the hold', 'as K1; every gun and the money kept at the close', lambda: t_close(files, 2, 'state-alpha'))
    out['C2'] = verdict('C2 the opening again', 'three openings seen, all 20 swapped, three panels; every gun bought and the money as before the close',
                        lambda: t_reopen(files, 2, 'state-alpha'))
    out['C3'] = verdict('C3 one more gun', '%s selected; one purchase of %s at %d into slot 2; only %s changed' % (MORE[0], MORE[1], PRICE[MORE[1]], MORE[0]),
                        lambda: t_body(files, MORE[0], MORE[1], 'buy', 2, ['select-more', 'buy-more', 'state-more'], 'state-reopened-2'))

    def c4():
        v = t_close(files, 3, 'state-more')
        if v[0] != 'as':
            return v
        w = t_leave_ready(files)
        return w if w[0] != 'as' else ('as', '', {'close': v[2], 'before-leave': w[2]})
    out['C4'] = verdict('C4 the close for the leave', 'as K1; then the hold off, three closes each with no screen after it, no screen before the leave', c4)

    def e1():
        v = t_setup(files, 2, 'state-setup-2')
        if v[0] != 'as':
            return v
        reply = SETUP_REPLIES.get(2, (None, None))[0] or {}
        early = reply.get('removed-earlier')
        if isinstance(early, dict) and (early.get('error') or early.get('left-behind')):
            return 'differently', 'the install found the first world\'s record and its removal left something or threw (%s)' % show(early, 160), v[2]
        return v
    out['E1'] = verdict('E1 the setup installs the step again (entry 2)', 'as S1, at the second entry (a removal of a first-world record, if any, leaves nothing)', e1)
    out['E2'] = verdict('E2 the opening at the second entry', 'as O1', lambda: t_entry2_open(files))
    out['Z1'] = verdict('Z1 the removal', 'removed with the menu open, the game\'s bindings back, nothing left behind; nothing of the step in place; money and guns kept; '
                        'the two panels with the game\'s slots', lambda: t_remove(files))
    return out


def open_questions(files):
    head('8. Reported by their own letters and NOT part of the answer: Q1 the guns and the money at the second entry, Q2 the first world at the second install, Q3 when the close reached the hold')
    a, b = state_of(files, 'state-more'), state_of(files, 'state-opened-e')
    ga = dict((k, [ids(v.get('slot-1')), ids(v.get('slot-2'))]) for k, v in bodies(a).items())
    gb = dict((k, [ids(v.get('slot-1')), ids(v.get('slot-2'))]) for k, v in bodies(b).items())
    kept = [n for n in NAMES if gb.get(n) and ga.get(n) and gb[n] == ga[n]]
    q1 = ('not read' if not a or not b else 'kept: every gun as before the leave' if len(kept) == 3 else
          'dropped or changed for %s' % [n for n in NAMES if n not in kept])
    print('   | Q1 guns | before the leave %s, money %s | at the second entry %s, money %s | %s' % (show(ga, 200), (a or {}).get('money'), show(gb, 200), (b or {}).get('money'), q1))
    _, rows = rows_of(files, ['e-hud-%d' % n for n in range(1, HUD_PAGES + 1)])
    bs = next((x for x in rows if isinstance(x, dict) and x.get('section') == 'buy-store'), None)
    info('Q1 the HUD buy store at the second entry: owned ids [listed]', (bs or {}).get('owned-primary-ids'), where('e-hud-1', 'rows'))
    reply = SETUP_REPLIES.get(2, (None, None))[0]
    q2 = 'not readable' if reply is None else ('no record of the first world found (a new script context)' if 'removed-earlier' not in reply else
                                               'the first world\'s record removed: %s' % show(reply.get('removed-earlier'), 200))
    print('   | Q2 first world | %s' % q2)
    q3 = []
    for n in range(1, CLOSES + 1):
        cl = at(files, 'close-%d' % n) or {}
        hc = cl.get('held-calls')
        q3.append('close %d: %s' % (n, 'in the close\'s own call' if isinstance(hc, list) and len(hc) == 2 and num(hc[0]) and num(hc[1]) and hc[1] > hc[0] else
                                    'later (%s)' % show(hc, 40)))
    print('   | Q3 when | %s' % '; '.join(q3))
    return {'Q1': q1, 'Q2': q2, 'Q3': '; '.join(q3)}


# ---------------------------------------------------------------- the route (through the stage 6 reader, as it is)
def route(logs, tag):
    try:
        spec = importlib.util.spec_from_file_location('stage6_reader', os.path.join(HERE, 'read-three-body-stage6.py'))
        s6 = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(s6)
    except Exception as problem:
        return '?', 'the stage 6 reader could not be loaded: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    s6.s2.STEPS = STEPS
    run = s6.m.Run(logs, tag)
    try:
        letter, reason, launcher = s6.s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    return letter, reason, launcher


ORDER = 'LSPNIG'
NAMES_OF = {'L': 'the stage list and the replies', 'S': 'the setup', 'P': 'the pages', 'N': 'a read', 'I': 'the pictures', 'G': 'the guards', 'X': 'the reader itself'}


def main(argv):
    try:
        sys.stdout.reconfigure(encoding='ascii', errors='backslashreplace')
    except (AttributeError, ValueError):
        pass
    args = [a for a in argv[1:] if not a.startswith('--')]
    logs = os.path.join(ROOT, 'logs')
    if '--logs' in argv:
        logs = argv[argv.index('--logs') + 1]
        args = [a for a in args if a != logs]
    if not args:
        print(__doc__)
        return 2
    tag = args[0]
    del FAILS[:]
    MARKED[0] = 0
    SETUP_REPLIES.clear()
    letter, reason, launcher = route(logs, tag)
    print('OUTCOME: %s  %s' % (letter, reason))
    files = replies(logs, tag)
    holder = {'text': []}
    sections = [('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))),
                ('setup', lambda: setup(logs, tag, launcher, letter)),
                ('pages', lambda: pages(files)),
                ('needed', lambda: needed(files)),
                ('pictures', lambda: pictures(files, logs, tag)),
                ('guards', lambda: guards(logs, tag, holder['text']))]
    for name, section in sections:
        try:
            section()
        except Exception as problem:
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    out, oq = {}, {}
    try:
        out = trials(files)
    except Exception as problem:
        print('   | the trials: not read: %s: %s' % (type(problem).__name__, str(problem)[:160]))
    try:
        oq = open_questions(files)
    except Exception as problem:
        print('   | the open questions: not read: %s: %s' % (type(problem).__name__, str(problem)[:160]))
    print()
    first = None
    for x in ORDER + 'X':
        hit = [r for l, r in FAILS if l == x]
        if hit:
            first = (x, hit[0])
            break
    print('lines marked !!: %d' % MARKED[0])
    for k in TRIALS:
        print('%s: %s' % (k, out.get(k, 'not measured (the reader could not read the trials)')))
    for k in ('Q1', 'Q2', 'Q3'):
        print('%s: %s' % (k, oq.get(k, 'not read')))
    print('R: %s' % ('complete' if first is None else 'incomplete: %s %s: %s' % (first[0], NAMES_OF[first[0]], first[1])))
    trials_ok = all(out.get(k) == 'as predicted' for k in TRIALS)
    if first is None and trials_ok:
        answer = 'pass'
    elif first is not None:
        answer = 'not a pass (R incomplete: %s)' % first[0]
    else:
        k = next(k for k in TRIALS if out.get(k) != 'as predicted')
        answer = 'not a pass (%s %s)' % (k, out.get(k, 'not measured'))
    print('OUTCOME: %s  %s' % (letter, reason))
    print('ANSWER: %s' % answer)
    return 0 if answer == 'pass' else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
