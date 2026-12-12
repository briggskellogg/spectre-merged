"""Read the result files of the store session store3 (the three-body buy menu, "pick a body, then any gun": the step
mod/candidate/three-body-store.js sent as script stages; the buy menu opened and read by mod/probe/store-menu-2.js, the
hud pages of mod/probe/store-facts.js). File-only.

usage: read-store3.py <tag> [--logs DIR]

The session is store2's route (the staged test build v81, the launcher's in-game setup with the travel word, the paint
step and the key step version 3 installed by the three-body start's own setup) with ONE range entry, no gate, no
leave: the buy menu is opened once and never closed (its exit runs the save game's SaveIfDirty, bundle 117136-117146);
the runner's end stops the client. The step is NOT in the launcher: it is sent as script stages. Terms:
tools/pending/three-body/store/terms3.md.

Prints the route's OUTCOME first (A to D, the stage 2 reader's own decision through the stage 6 reader), then one
line per reading: mark | reading | value | file: field. A line marked !! is missing or wrong; it carries the letter of
its group: E the setup and the route, S the stage list and the replies at their numbers, P the pages of every reading,
N the reads (the gun cells, the planned guns among them, the body panels and their row), M the menu opened as planned
and on top at every reading, I the pictures, G the guards (the launcher's state, the step's own blob, saved settings,
the session patch, mod\\candidate, the pictures folder). Then each trial (T1 panels, T2 beta, T3 omega, T4 alpha,
T5 replace, T6 remove): predicted, measured, and one of "as predicted", "differently (...)", "failed (...)" or "not
measured (...)". Then the two open questions, reported by their own letters and NOT part of the answer: C1 the panel's
own click routine called by script (three times), C2 a press sent through a gun cell's button (once). Then, for a
person, the places of the panels and the HUD store after each buy.

R: "complete" only when no line of E, S, M, P, N, I or G is marked; otherwise R names the first by its letter in that
order (a reader error, X, last). ANSWER: "pass" only when R is complete and the six trials went as predicted;
otherwise "not a pass" with the first reason. Exit code 0 only for "pass".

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
STEPS = 44
NAMES = ['alpha', 'beta', 'omega']
LABELS = {'alpha': 'ALPHA', 'beta': 'BETA', 'omega': 'OMEGA'}
YOU = ' (YOU)'
KEY_STEP = 'mod/candidate/three-body-puck-key-2.js'
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
STORE_CHECK = 'three-body-store:1:installed'
AT = {39: KEY_STEP, 40: 'mod/three-body-colours.js', 41: 'runtime/three-body-paint-root.js', 42: 'mod/candidate/three-body-puck-paint.js',
      43: 'mod/candidate/finish-practice-readiness.js'}
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
REPLY_BOUND = 7000
EPS = 0.5
# The bodies' marker hue (mod/three-body-colours.js 64, the step's HUE) and the step's dimmed alpha (DIM_ALPHA).
HUE = {'alpha': [1, 0.9911, 0.0018], 'beta': [0, 0.557, 1], 'omega': [1, 0.0018, 0]}
DIM = 0.35

SF = 'script:mod/probe/store-facts.js:'
SM = 'script:mod/probe/store-menu-2.js:'
ST = 'script:mod/candidate/three-body-store.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
PROBE = 'store-menu-2'
STEP_NAME = 'three-body-store'

# The guns of the plan, one per body and one to replace alpha's, all of the primary grid as store2 read it
# (MEASURED: logs/store2-readings.txt, the gun ids by cell: 5 smg_tactical, 13 sniper_semiauto, 15 ar_standard,
# 10 ar_burst), and their prices in the game's freeform table (READ: shipping-bundle.js 43364-43385, FREEFORM_WEAPON_PRICES,
# used by getWeaponPrice 43386-43392 when the BuyMenuV3 flag is on; store2's pair of sniper_semiauto and shotgun_heavy cost
# 1200 = 700 + 500, MEASURED: logs/store2-readings.txt T2).
ORDER_OF_BODIES = [('beta', 'weapon_smg_tactical', 'press'), ('omega', 'weapon_sniper_semiauto', 'buy'), ('alpha', 'weapon_ar_standard', 'buy')]
REPLACE = ('alpha', 'weapon_ar_burst')
PRICE = {'weapon_smg_tactical': 500, 'weapon_sniper_semiauto': 700, 'weapon_ar_standard': 1200, 'weapon_ar_burst': 800}

# ---- the plan (terms3.md, "The plan"); the generator writes exactly this list into the command.
# The brief reading took 3 pages in store2 (MEASURED: logs/store2-readings.txt, brief [3, 30]); 5 are planned. The hud
# pages took 1 of 2 (the same file, give-hud and pair-hud [1, 7]).
BRIEF_PAGES, HUD_PAGES = 5, 2
WAIT = {'open-buy': 2, 'install': 2, 'remove': 2}


def _menu(word, role=None):
    return (SM + word + (':%d' % WAIT[word] if word in WAIT else ''), role or word)


def _step(word, role, wait=None):
    w = wait if wait is not None else WAIT.get(word)
    return (ST + word + (':%d' % w if w else ''), role)


def _pages(src, kind, count, prefix):
    return [(src + '%s-%d' % (kind, n), '%s-%d' % (prefix, n)) for n in range(1, count + 1)]


def _shot(label):
    return (S + 'shot-%s:1' % label, 'shot-' + label)


def _plan():
    p = [('threebody', None), (F + ':2', 'facts-first'), ('idle', None)]
    p += [_menu('state', 'menu-state'), _menu('open-buy')] + _pages(SM, 'buy-brief', BRIEF_PAGES, 'brief')
    p += [_menu('place-read', 'row-before'), _shot('buy')]
    # ---- the step: install, the three panels
    p += [_step('install', 'install'), _step('state', 'state-installed'), _menu('place-read', 'row-during'), _shot('panels')]
    # ---- for each body in turn: its panel's click routine, the select word, one gun, the state, the hud pages, a picture
    for body, gun, how in ORDER_OF_BODIES:
        p += [_step('click-' + body, 'click-' + body), _step('select-' + body, 'select-' + body)]
        if how == 'press':
            p += [_step('press-' + gun, 'press-' + body, 2)]
        p += [_step('buy-' + gun, 'buy-' + body, 2), _step('state', 'state-' + body)]
        p += _pages(SF, 'hud', HUD_PAGES, body + '-hud') + [_shot(body)]
    # ---- replace one body's gun (the refund rule read from the money)
    p += [_step('select-' + REPLACE[0], 'select-replace'), _step('buy-' + REPLACE[1], 'buy-replace', 2), _step('state', 'state-replace'), _shot('replace')]
    # ---- remove, the state, the row read again (compared with row-before), a picture; the buy menu is never closed
    p += [_step('remove', 'remove'), _step('state', 'state-removed'), _menu('place-read', 'row-after'), _shot('after')]
    p += [(S + 'state', 'shots-end'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
FIRST_STEP = STAGES.index(ST + 'install:2')
SHOTS = [r[len('shot-'):] for _, r in PLAN if r and r.startswith('shot-')]
MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
            'step with its check text, and not version 1 of the key step, and does not name the store step (session patch: the runner only)')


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
GROUPS = [('brief', ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)], 'buy-brief')] + \
    [('%s-hud' % b, ['%s-hud-%d' % (b, n) for n in range(1, HUD_PAGES + 1)], 'hud') for b, _g, _h in ORDER_OF_BODIES]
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
    """A gun id as the game gives it: a non-empty text that is not an error text (MEASURED in store1: 'weapon_ar_burst')."""
    return isinstance(v, str) and v != '' and not failed(v)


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
    d = at(files, role)
    s = (d or {}).get('state')
    return s if isinstance(s, dict) else None


# ---------------------------------------------------------------- S: the stage list and the replies
STAGE_LINE = re.compile(r'^\[\d\d:\d\d:\d\d\.\d{3}\] stage: (\S+)$')


def numbering(logs, tag, files):
    head("1. The session's stage list and the replies at their numbers (S)")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    line('the whole stage list', 'as PLAN' if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'S', 'the list of PLAN, in order (%d stages)' % len(STAGES))
    got = [STAGE_LINE.match(l).group(1) for l in text if STAGE_LINE.match(l)]
    line("the transcript's stage lines, every one, in order", 'as PLAN' if got == STAGES else
         next(([k + 1, got[k] if k < len(got) else 'MISSING', STAGES[k] if k < len(STAGES) else 'NONE'] for k in range(max(len(got), len(STAGES)))
               if k >= len(got) or k >= len(STAGES) or got[k] != STAGES[k]), None),
         'hands-off-%s.txt' % tag, got == STAGES, 'S', 'one stage line per stage of PLAN, in order (%d)' % len(STAGES))
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        d = f['data'] if isinstance(f['data'], dict) else {}
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
        elif base in ('store-facts', 'store-menu-2') and (d.get('word') != word or (base == 'store-menu-2' and d.get('probe') != PROBE)):
            misplaced.append([n, word, 'reply of %s %s' % (str(d.get('probe'))[:20], str(d.get('word'))[:40])])
        elif base == STEP_NAME and (d.get('step') != STEP_NAME or d.get('word') != word or d.get('version') != 1):
            misplaced.append([n, word, 'reply of %s %s version %s' % (str(d.get('step'))[:20], str(d.get('word'))[:40], str(d.get('version'))[:6])])
    line('every reply at the number of its stage (a store reply also by its probe or step, and the word it echoes)', misplaced or 'yes (%d replies)' % len(files),
         'feel-%s-script-<n>-*.json' % tag, not misplaced, 'S')
    missing = [n for n in sorted(EXPECTED) if n not in PAGED and n not in files]
    line('script stages without a reply (pages: under P)', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'S', 'none')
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
    line('replies with an error field', bad or 'none', 'feel-%s-script-<n>-*.json' % tag, not bad, 'S', 'none')
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in ('store-facts', 'store-menu-2', STEP_NAME) and f['bytes'] >= REPLY_BOUND]
    line("the store replies under their bound (7,000 bytes)", big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'S', 'every one')
    cut = [n for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] == STEP_NAME and isinstance(f['data'], dict) and
           isinstance(f['data'].get('state'), dict) and f['data']['state'].get('panels-cut')]
    line("the step's replies with their panels (none cut to keep the bound)", cut or 'none cut', 'feel-%s-script-<n>-three-body-store-*.json' % tag, not cut, 'S', 'none cut')
    return text


# ---------------------------------------------------------------- E: the setup and the route
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')


def setup(logs, tag, launcher, letter):
    head('2. The setup: one range entry of %d steps, every step ok, the key step version 3 and the paint step in (E)' % STEPS)
    line("the route's outcome", letter, '(the stage 2 reader through the stage 6 reader)', letter == 'A', 'E', 'A')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS], 'E', '[%d]' % STEPS)
    line('launcher: the paint sentence', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname, len(loaded) == 1 and SENTENCE in loaded[0], 'E', '[true]')
    copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    final = {}
    for r in (SETUP_ROWS.match(l) for l in copy):
        if r:
            final[int(r.group(1))] = r
    line('the result file: distinct step numbers', len(final) if copy else 'MISSING', 'range-setup-result-%s.txt' % tag,
         len(final) == STEPS and sorted(final) == list(range(STEPS)), 'E', '%d steps, 0 to %d' % (STEPS, STEPS - 1))
    notok = [[n, r.group(3), r.group(4)] for n, r in sorted(final.items()) if r.group(4) != 'ok']
    line('the result file: steps whose last result is not ok', notok or 'none', 'range-setup-result-%s.txt' % tag, bool(final) and not notok, 'E', 'none')
    for n, target in sorted(AT.items()):
        r = final.get(n)
        line('step %d (target, last result)' % n, [r.group(3), r.group(4)] if r else 'MISSING', 'range-setup-result-%s.txt' % tag,
             bool(r) and [r.group(3), r.group(4)] == [target, 'ok'], 'E', [target, 'ok'])
    r = final.get(39)
    line('step 39: the key step\'s check text in its reply', (CHECK_TEXT in r.group(5)) if r else 'MISSING', 'range-setup-result-%s.txt' % tag,
         bool(r) and CHECK_TEXT in r.group(5), 'E', True)
    in_setup = [n for n, r in sorted(final.items()) if 'three-body-store' in r.group(3)]
    line('the store step is not among the setup\'s steps (it is sent as script stages)', in_setup or 'not there', 'range-setup-result-%s.txt' % tag, bool(final) and not in_setup, 'E', 'not there')
    entries = glob.glob(os.path.join(logs, 'range-setup-result-%s-entry-*.txt' % tag))
    info("the setup watch's copies [listed]", len(entries), 'range-setup-result-%s-entry-<n>.txt' % tag)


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


# ---------------------------------------------------------------- N: the gun cells and the body panels
def placed(r):
    g = (r or {}).get('g') or {}
    return isinstance(r, dict) and not r.get('missing') and isinstance(g.get('a'), list) and len(g['a']) == 2 and all(num(x) for x in g['a']) \
        and isinstance(g.get('l'), list) and len(g['l']) == 2 and all(num(x) for x in g['l'])


def needed(files):
    head('4. The reads: the sixteen gun cells as they are, the planned guns among them, the two body panels and their row (N)')
    _, rows = rows_of(files, ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)])
    by = dict((r.get('p'), r) for r in rows if isinstance(r, dict))
    cells = [by.get('gun-%d' % k) for k in range(1, 17)]
    with_place = [k + 1 for k, c in enumerate(cells) if placed(c)]
    line('buy menu: gun cells with a place and a size', len(with_place), where('brief-1', 'rows'), len(with_place) == 16, 'N', 16)
    ids = [(k + 1, c.get('id')) for k, c in enumerate(cells) if placed(c) and gun_id(c.get('id'))]
    line('buy menu: placed cells with a gun id (a text, not an error text)', len(ids), where('brief-1', 'rows'), len(ids) == 15, 'N', 15)
    line('buy menu: the gun ids all different', len(set(i for _, i in ids)), where('brief-1', 'rows'), len(set(i for _, i in ids)) == len(ids) and len(ids) == 15, 'N', 15)
    planned = [g for _b, g, _h in ORDER_OF_BODIES] + [REPLACE[1]]
    there = [g for g in planned if g in [i for _, i in ids]]
    line('buy menu: the four guns of the plan are cells of the grid', there if there != planned else 'all four', where('brief-1', 'rows'), there == planned, 'N', planned)
    info('buy menu: the gun ids by cell [listed]', ids, where('brief-1', 'rows'))
    b1, b2 = by.get('body-1'), by.get('body-2')
    line('buy menu: the two body panels with a place and a size', [placed(b1), placed(b2)], where('brief-1', 'rows'), placed(b1) and placed(b2), 'N', [True, True])
    row_ok = all(isinstance(b, dict) and str(b.get('par') or '').endswith('UMG.HorizontalBox') for b in (b1, b2)) and \
        (b1 or {}).get('index-in-parent') == 0 and (b2 or {}).get('index-in-parent') == 1 and (b1 or {}).get('parent-children') == 2
    line('buy menu: the panels\' row (its class; their indexes; its children)', [(b1 or {}).get('par'), (b1 or {}).get('index-in-parent'), (b2 or {}).get('index-in-parent'),
         (b1 or {}).get('parent-children')], where('brief-1', 'rows'), row_ok, 'N', ['/Script/UMG.HorizontalBox', 0, 1, 2])
    rb = at(files, 'row-before') or {}
    kids = [x for x in rb.get('rows') or [] if isinstance(x, dict) and str(x.get('p', '')).startswith('child-')]
    line('the row before the step: read, two children, body-1 and body-2, each placed', 'refused: %s' % rb.get('refused') if rb.get('refused') else [x.get('is') for x in kids],
         where('row-before', 'rows'), not rb.get('refused') and [x.get('is') for x in kids] == ['body-1', 'body-2'] and all(placed(x) for x in kids), 'N', ['body-1', 'body-2'])
    return by


# ---------------------------------------------------------------- M: the menu
STATE_ROLES = ['state-installed'] + ['state-%s' % b for b, _g, _h in ORDER_OF_BODIES] + ['state-replace', 'state-removed']


def menus(files):
    head('5. The menu opened as planned and on top at every reading (M); it is never closed (terms3.md)')
    s1 = (at(files, 'menu-state') or {}).get('found') or {}
    line('before the buy menu: no screen in the menu layer', s1.get('no-screen'), where('menu-state', 'found.no-screen'), s1.get('no-screen') is True, 'M', True)
    o = at(files, 'open-buy') or {}
    bp = ((at(files, 'brief-1') or {}).get('head') or {}).get('found') or {}
    after = (o.get('after') or {}).get('top-is-buy-menu')
    line('open-buy: the toggle called; the buy menu the top screen after it (at the reply or at the brief reading)',
         [o.get('called'), after, bp.get('top-is-buy-menu'), o.get('refused')], where('open-buy'),
         o.get('called') == 'hud.TogglePurchaseMenu()' and (after is True or bp.get('top-is-buy-menu') is True) and not o.get('refused'), 'M',
         ['hud.TogglePurchaseMenu()', 'true at one of the two', None])
    line('brief-1: read with the buy menu the top screen, the freeform menu, practice, no quick-buy tab',
         [bp.get('top-is-buy-menu'), bp.get('freeform'), bp.get('is-practice'), bp.get('quick-buy-shown')], where('brief-1', 'head.found'),
         bp.get('top-is-buy-menu') is True and bp.get('freeform') is True and bp.get('is-practice') is True and bp.get('quick-buy-shown') is False, 'M', [True, True, True, False])
    opens = [[r, (state_of(files, r) or {}).get('menu-open')] for r in STATE_ROLES]
    line("the step's state at every reading: the buy menu the top screen", 'yes (%d readings)' % len(opens) if all(v is True for _, v in opens) else opens,
         'feel-<tag>-script-<n>-three-body-store-state.json: state.menu-open', all(v is True for _, v in opens), 'M', 'true at every one')
    reads = [[r, (at(files, r) or {}).get('refused')] for r in ('row-before', 'row-during', 'row-after')]
    line('the three row readings: the buy menu the screen in the layer (none refused)', 'none refused' if not any(v for _, v in reads) else reads,
         'feel-<tag>-script-<n>-store-menu-2-place-read.json', all(at(files, r) is not None and not v for r, v in reads), 'M', 'none refused')


# ---------------------------------------------------------------- I: the pictures
def pictures(files, logs, tag):
    head('6. The pictures: asked and found (I); counted only, a person looks at them')
    e = at(files, 'shots-end') or {}
    asked = [a[1] for a in e.get('asked') or [] if isinstance(a, list) and len(a) > 1]
    line('the labels asked, in order', 'as planned (%d)' % len(asked) if asked == SHOTS else asked or 'MISSING', where('shots-end', 'asked'), asked == SHOTS, 'I', SHOTS)
    found = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    sizes = [os.path.getsize(p) for p in found]
    line('picture files of more than 0 bytes', [len([s for s in sizes if s > 0]), len(found)], 'shot-%s-*.png' % tag, len([s for s in sizes if s > 0]) >= len(SHOTS), 'I',
         'at least %d' % len(SHOTS))
    for k, label in enumerate(SHOTS):
        info('picture %d: %s [a person looks]' % (k + 1, label), os.path.basename(found[k]) if k < len(found) else 'MISSING')


# ---------------------------------------------------------------- G: the guards
GOOD_SERIES = [
    ('the launcher state the command was made for', re.escape(MADE_FOR), MADE_FOR),
    # (cmd.exe's %time% has a leading space before 10 o'clock: the lines of before are anchored with \s*)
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
    ('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
    ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
    ('the runner, the launcher and the readiness step as before (the session patch taken out)',
     r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION', 'byte for byte as before the session'),
    ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
     'names the paint step and the small step'),
    ('after the session: the live launcher names the candidate key step with its check text',
     r'after the session the live launcher (names|does NOT name) the candidate key step', 'after the session the live launcher names the candidate key step with its check text'),
    ("after the session: the live launcher's blob", r'after the session the live launcher is (git blob e3e344d|NOT git blob e3e344d)',
     'after the session the live launcher is git blob e3e344d'),
    ("after the session: the store step's blob", r'after the session the store step is (git blob|NOT git blob)', 'after the session the store step is git blob'),
    ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
     'holds no picture of the other half'),
    ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started')]


def guards(logs, tag, text):
    head('7. The guards of the command (series file), the runner\'s own settings line and the pictures folder (G)')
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
    watch = read_lines(os.path.join(logs, '%s-setup-watch.txt' % tag))
    ended = [l for l in watch if l.startswith('watch ended')]
    info('the setup watch: its own lines (lines, end) [listed]', [len(watch), ended[-1][:80] if ended else 'no end line'], '%s-setup-watch.txt' % tag)


# ---------------------------------------------------------------- T: the trials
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


def bodies(st):
    return dict((b.get('body'), b) for b in (st or {}).get('bodies') or [] if isinstance(b, dict))


def ids(v):
    return [x for x in v if gun_id(x)] if isinstance(v, list) else None


def near(a, b, e=0.01):
    return num(a) and num(b) and abs(a - b) <= e


def t_panels(files):
    d, bad = get(files, 'install')
    if bad:
        return bad
    st = state_of(files, 'state-installed')
    if st is None:
        return 'not', 'no state after install', None
    rd = at(files, 'row-during') or {}
    rb = at(files, 'row-before') or {}
    ps = [p for p in st.get('panels') or [] if isinstance(p, dict)]
    ctl = st.get('in-control')
    kids = [x for x in rd.get('rows') or [] if isinstance(x, dict) and str(x.get('p', '')).startswith('child-')]
    value = {'install': [d.get('installed'), d.get('check'), d.get('menu-open'), d.get('binding'), d.get('inert'), d.get('why')],
             'selected': st.get('selected'), 'in-control': ctl, 'money': st.get('money'),
             'panels': [[p.get('body'), p.get('index'), p.get('name'), p.get('size'), p.get('bar'), p.get('clickable'), p.get('via'), p.get('weapon')] for p in ps],
             'replaced': st.get('replaced'), 'row': [[x.get('is'), (x.get('g') or {}).get('a'), (x.get('g') or {}).get('l'), (x.get('slot') or {}).get('size')] for x in kids]}
    why = []
    if d.get('installed') is not True or d.get('check') != STORE_CHECK:
        why.append('install: not installed with the check text (%s)' % str(d.get('why') or d.get('error'))[:80])
    if d.get('menu-open') is not True:
        why.append('install: not with the menu open')
    if d.get('binding') not in ('game', 'own-autorun'):
        why.append('install: the third panel bound to nothing (%s)' % d.get('binding'))
    if st.get('active') is not True or ctl not in NAMES or st.get('selected') != ctl:
        why.append('state: not active, or the body in control not the one selected')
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
    rp = st.get('replaced') or {}
    if rp.get('cells') != 20 or rp.get('bindings-swapped') != 20 or rp.get('panel-displays') != 3 or rp.get('third-panel') is not True or rp.get('first-slot-set') is not True:
        why.append('state: not every cell, binding and panel display replaced (%s)' % rp)
    if st.get('row-children') != 3:
        why.append('state: the row does not hold three')
    # The row as the menu probe reads it during: three children, the two panels and a third, each placed, alike in size.
    if rd.get('refused') or [x.get('is') for x in kids] != ['body-1', 'body-2', 'other']:
        why.append('row: not the two panels and a third, in order (%s)' % [x.get('is') for x in kids])
    elif not all(placed(x) and all(v > 0 for v in x['g']['l']) for x in kids):
        why.append('row: a panel without a place or a size')
    else:
        ls = [x['g']['l'] for x in kids]
        if not all(abs(l[0] - ls[0][0]) <= EPS and abs(l[1] - ls[0][1]) <= EPS for l in ls):
            why.append('row: the three panels not alike in size (%s)' % ls)
        xs = [x['g']['a'][0] for x in kids]
        if not xs[0] < xs[1] < xs[2]:
            why.append('row: the three not side by side from left to right')
        slots = [dict((k, (x.get('slot') or {}).get(k)) for k in ('padding', 'size', 'h-align')) for x in kids]
        if any(s != slots[1] for s in slots) or not isinstance(slots[1].get('size'), list):
            why.append('row: the three slots not alike (%s)' % slots)
        pb = next((x for x in rb.get('rows') or [] if isinstance(x, dict) and x.get('p') == 'parent'), None)
        pd = next((x for x in rd.get('rows') or [] if isinstance(x, dict) and x.get('p') == 'parent'), None)
        if not (placed(pb) and placed(pd) and abs(pb['g']['l'][0] - pd['g']['l'][0]) <= EPS):
            why.append('row: the row\'s own width changed with the third panel')
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def t_body(files, k):
    body, gun, how = ORDER_OF_BODIES[k]
    prev_role = 'state-installed' if k == 0 else 'state-' + ORDER_OF_BODIES[k - 1][0]
    for role in ['select-' + body, 'buy-' + body, 'state-' + body] + (['press-' + body] if how == 'press' else []):
        d, bad = get(files, role)
        if bad:
            return bad
    sel = (at(files, 'select-' + body) or {}).get('result') or {}
    before, after = state_of(files, prev_role), state_of(files, 'state-' + body)
    if before is None or after is None:
        return 'not', 'no state before or after', None
    b, a = bodies(before), bodies(after)
    buys = [r for r in (('press-' + body,) if how == 'press' else ()) + ('buy-' + body,)]
    results = []
    for r in buys:
        x = (at(files, r) or {}).get('result') or {}
        results.append(x.get('result') if r.startswith('press-') else x)
    sales = [x for x in results if isinstance(x, dict) and x.get('outcome') == 'bought']
    value = {'selected': [sel.get('outcome'), sel.get('body'), after.get('selected')], 'gun': gun,
             'outcomes': [(x or {}).get('outcome') if isinstance(x, dict) else x for x in results],
             'sale': [[x.get('price'), x.get('charged'), x.get('refunded'), x.get('roles-restored'), x.get('money-as-expected')] for x in sales],
             'money': [before.get('money'), after.get('money')], 'slot-1': [(b.get(body) or {}).get('slot-1'), (a.get(body) or {}).get('slot-1')]}
    why = []
    if sel.get('outcome') != 'selected' or sel.get('body') != body or after.get('selected') != body:
        why.append('%s not selected' % body)
    if len(sales) != 1:
        why.append('not exactly one purchase (%d)' % len(sales))
    else:
        s = sales[0]
        if s.get('body') != body or s.get('gun') != gun:
            why.append('the purchase was for %s %s' % (s.get('body'), s.get('gun')))
        if s.get('price') != PRICE[gun] or s.get('charged') != PRICE[gun] or s.get('refunded') != 0:
            why.append('price, charge or refund not as the game\'s table (%s, %s, %s; wanted %d, %d, 0)' % (s.get('price'), s.get('charged'), s.get('refunded'), PRICE[gun], PRICE[gun]))
        if s.get('roles-restored') is not True:
            why.append('roles not restored')
    if how == 'press' and isinstance(results[-1], dict) and results[-1].get('outcome') not in ('bought', 'already-held'):
        why.append('the buy word after the press: %s' % results[-1].get('outcome'))
    if ids((a.get(body) or {}).get('slot-1')) != [gun]:
        why.append('%s does not hold %s alone in slot 1 (%s)' % (body, gun, (a.get(body) or {}).get('slot-1')))
    if (a.get(body) or {}).get('slot-2') != (b.get(body) or {}).get('slot-2'):
        why.append('%s\'s slot 2 changed' % body)
    others = [n for n in NAMES if n != body and ((a.get(n) or {}).get('slot-1') != (b.get(n) or {}).get('slot-1') or (a.get(n) or {}).get('slot-2') != (b.get(n) or {}).get('slot-2'))]
    if others or len(a) != 3 or len(b) != 3:
        why.append('other bodies changed: %s' % (others or 'not three bodies read'))
    if not (num(before.get('money')) and num(after.get('money')) and before['money'] - after['money'] == PRICE[gun]):
        why.append('the money did not fall by exactly %d (%s to %s)' % (PRICE[gun], before.get('money'), after.get('money')))
    if [body, 1, gun, PRICE[gun]] not in (after.get('sales') or []):
        why.append('no sale record of %s for %s' % (gun, body))
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def t_replace(files):
    body, gun = REPLACE
    old = next(g for b, g, _h in ORDER_OF_BODIES if b == body)
    for role in ('select-replace', 'buy-replace', 'state-replace'):
        d, bad = get(files, role)
        if bad:
            return bad
    before, after = state_of(files, 'state-' + body), state_of(files, 'state-replace')
    if before is None or after is None:
        return 'not', 'no state before or after', None
    rule = (after.get('rule') or {}).get('refund-on-replace')
    s = (at(files, 'buy-replace') or {}).get('result') or {}
    b, a = bodies(before), bodies(after)
    refund = PRICE[old] if rule is True else 0
    value = {'rule': rule, 'sale': [s.get('outcome'), s.get('price'), s.get('charged'), s.get('refund'), s.get('refunded')], 'money': [before.get('money'), after.get('money')],
             'slot-1': [(b.get(body) or {}).get('slot-1'), (a.get(body) or {}).get('slot-1')], 'refunds': (after.get('counts') or {}).get('refunds')}
    why = []
    if rule not in (True, False):
        why.append('the rule was not read')
    if after.get('selected') != body:
        why.append('%s not selected' % body)
    if s.get('outcome') != 'bought' or s.get('body') != body or s.get('gun') != gun:
        why.append('no purchase of %s for %s (%s)' % (gun, body, s.get('outcome')))
    if s.get('price') != PRICE[gun] or s.get('charged') != PRICE[gun] or s.get('refunded') != refund:
        why.append('charge or refund not by the rule (%s, %s; wanted %d, %d)' % (s.get('charged'), s.get('refunded'), PRICE[gun], refund))
    if ids((a.get(body) or {}).get('slot-1')) != [gun]:
        why.append('%s does not hold %s alone in slot 1' % (body, gun))
    others = [n for n in NAMES if n != body and ((a.get(n) or {}).get('slot-1') != (b.get(n) or {}).get('slot-1') or (a.get(n) or {}).get('slot-2') != (b.get(n) or {}).get('slot-2'))]
    if others:
        why.append('other bodies changed: %s' % others)
    if not (num(before.get('money')) and num(after.get('money')) and before['money'] - after['money'] == PRICE[gun] - refund):
        why.append('the money did not change by exactly %+d (%s to %s)' % (refund - PRICE[gun], before.get('money'), after.get('money')))
    if (after.get('counts') or {}).get('refunds') != (1 if refund else 0):
        why.append('refunds counted %s' % (after.get('counts') or {}).get('refunds'))
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def pair2(x, y):
    return isinstance(x, list) and isinstance(y, list) and len(x) == 2 and len(y) == 2 and all(num(v) for v in x + y) and abs(x[0] - y[0]) <= EPS and abs(x[1] - y[1]) <= EPS


def t_remove(files):
    for role in ('remove', 'state-removed', 'row-after', 'row-before'):
        d, bad = get(files, role)
        if bad:
            return bad
    rm = at(files, 'remove')
    st, last = state_of(files, 'state-removed'), state_of(files, 'state-replace')
    rb, ra = at(files, 'row-before'), at(files, 'row-after')
    res = rm.get('result') or {}
    rp = (st or {}).get('replaced') or {}
    value = {'remove': [rm.get('removed'), res.get('menu-open'), res.get('left-behind')], 'state': [(st or {}).get('active'), (st or {}).get('row-children'), rp],
             'money': [(last or {}).get('money'), (st or {}).get('money')]}
    why = []
    if rm.get('removed') is not True or res.get('left-behind') != [] or res.get('menu-open') is not True:
        why.append('remove: not removed with the menu open and nothing left behind (%s)' % show(res.get('left-behind'), 120))
    if st is None or st.get('active') is not False or st.get('row-children') != 2:
        why.append('state: still active or the row not of two')
    if rp.get('cells') != 0 or rp.get('panel-displays') != 0 or rp.get('borders-bound') != 0 or rp.get('bindings-swapped') != 0 or rp.get('third-panel') is not False:
        why.append('state: something of the step still in place (%s)' % rp)
    if st is not None and last is not None and (st.get('money') != last.get('money') or bodies(st) != bodies(last)):
        why.append('remove changed the money or the guns')
    # The reader's own comparison of the row: the reading before the install against the reading after the remove.
    before = [x for x in rb.get('rows') or [] if isinstance(x, dict)]
    now = dict((x.get('p'), x) for x in ra.get('rows') or [] if isinstance(x, dict))
    differ = []
    for x in before:
        y = now.get(x.get('p'))
        gx, gy = (x.get('g') or {}), ((y or {}).get('g') or {})
        if not y or not pair2(gx.get('a'), gy.get('a')) or not pair2(gx.get('l'), gy.get('l')) or x.get('is') != y.get('is') or \
                x.get('slot') != y.get('slot') or x.get('children') != y.get('children'):
            differ.append(x.get('p'))
    if len(before) != 5 or [x.get('p') for x in before] != ['parent', 'child-0', 'child-1', 'primary-grid', 'main-area'] or \
            [x.get('is') for x in before[1:3]] != ['body-1', 'body-2'] or differ or len(now) != len(before):
        why.append('the row after the remove is not as before the install (%s)' % (differ or 'rows'))
    value['row'] = 'as before' if not differ and len(now) == len(before) == 5 else differ
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def trials(files):
    head('8. The trials (T1 panels, T2 beta, T3 omega, T4 alpha, T5 replace, T6 remove): predicted, measured, verdict')
    out = {}
    out['T1'] = verdict('T1 panels', 'installed with the menu open and the check text; three panels alpha, beta, omega at 0 to 2, named for their bodies (YOU on the one in '
                        'control), sized alike, the selected bar full and the others dimmed in their colours; every cell and binding replaced; the row read with three alike '
                        'panels side by side, its own width unchanged', lambda: t_panels(files))
    for k, (body, gun, how) in enumerate(ORDER_OF_BODIES):
        out['T%d' % (k + 2)] = verdict('T%d %s' % (k + 2, body), '%s selected; exactly one purchase of %s (%s) at the table price %d, no refund, roles restored; %s alone '
                                       'holds it in slot 1 and only %s changed; the money fell by exactly %d' % (body, gun, 'a press, then the word' if how == 'press' else 'the word',
                                                                                                             PRICE[gun], body, body, PRICE[gun]), lambda k=k: t_body(files, k))
    out['T5'] = verdict('T5 replace', '%s\'s %s replaced by %s: charged %d, and given back %d under the rule refund-on-replace true (0 if false); only %s changed' %
                        (REPLACE[0], ORDER_OF_BODIES[2][1], REPLACE[1], PRICE[REPLACE[1]], PRICE[ORDER_OF_BODIES[2][1]], REPLACE[0]), lambda: t_replace(files))
    out['T6'] = verdict('T6 remove', 'removed with the menu open, nothing left behind; no cell, display, border or binding of the step; money and guns kept; the row as before '
                        'the install (places, sizes, slots within 0.5 units)', lambda: t_remove(files))
    return out


# ---------------------------------------------------------------- C: the open questions (reported, not judged)
def open_questions(files):
    head('9. The open questions, reported by their own letters and not part of the answer: C1 the panel\'s click routine by script, C2 a press through a cell\'s button')
    clicks = []
    for body, _g, _h in ORDER_OF_BODIES:
        d = at(files, 'click-' + body)
        r = (d or {}).get('result') or {}
        clicks.append([body, 'MISSING' if d is None else (d.get('refused') or [r.get('sent'), r.get('event-made'), r.get('reached'), r.get('selected-before'), r.get('selected-after')])])
    reached = [c for c in clicks if isinstance(c[1], list) and c[1][0] is True and c[1][2] is True and c[1][4] == c[0]]
    c1 = 'reached (%d of 3: the step\'s click function ran and selected the body)' % len(reached) if len(reached) == 3 else \
        'not reached (%d of 3; see the values)' % len(reached)
    print('   | C1 click | %s | %s' % (show(clicks, 600), c1))
    d = at(files, 'press-' + ORDER_OF_BODIES[0][0])
    r = (d or {}).get('result') or {}
    inner = r.get('result') if isinstance(r.get('result'), dict) else {}
    v = 'MISSING' if d is None else (d.get('refused') or [r.get('sent'), r.get('reached'), r.get('presses'), inner.get('outcome'), inner.get('via')])
    c2 = 'reached (the step\'s handler ran through the button: %s)' % inner.get('outcome') if isinstance(v, list) and v[0] is True and v[1] is True else 'not reached'
    print('   | C2 press | %s | %s' % (show(v, 400), c2))
    return {'C1': c1, 'C2': c2}


def for_a_person(files):
    head('10. For a person: the places and sizes of the row before, during and after; the HUD store after each buy (nothing judged)')
    for label, role in (('before', 'row-before'), ('during', 'row-during'), ('after', 'row-after')):
        for x in (at(files, role) or {}).get('rows') or []:
            if isinstance(x, dict):
                print('   | %-7s %-12s | %-8s | at %s size %s px %s | slot %s' % (label, x.get('p'), x.get('is') or '', show((x.get('g') or {}).get('a'), 24),
                                                                              show((x.get('g') or {}).get('l'), 24), show((x.get('g') or {}).get('px'), 24), show(x.get('slot'), 90)))
    info('viewport during the step (size, scale)', (at(files, 'row-during') or {}).get('viewport'), where('row-during'))
    st = state_of(files, 'state-installed') or {}
    info('the step: the third panel\'s binding; each panel\'s display path', [st.get('binding'), [[p.get('body'), p.get('via'), p.get('display-type')] for p in st.get('panels') or [] if isinstance(p, dict)]],
         where('state-installed', 'state'))
    for body, _g, _h in ORDER_OF_BODIES:
        _, rows = rows_of(files, ['%s-hud-%d' % (body, n) for n in range(1, HUD_PAGES + 1)])
        bs = next((x for x in rows if isinstance(x, dict) and x.get('section') == 'buy-store'), None)
        pr = next((x for x in rows if isinstance(x, dict) and x.get('section') == 'player-row'), None)
        info('%s-hud: the buy store\'s owned ids; the HUD row\'s owned weapon ids' % body, [(bs or {}).get('owned-primary-ids'), (pr or {}).get('owned-weapon-ids')],
             where(body + '-hud-1', 'rows'))
    info('the step\'s errors at the end [listed]', (state_of(files, 'state-removed') or {}).get('errors'), where('state-removed', 'state.errors'))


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


ORDER = 'ESMPNIG'
NAMES_OF = {'E': 'the setup and the route', 'S': 'the stage list and the replies', 'P': 'the pages', 'N': 'a read', 'M': 'the menu',
            'I': 'the pictures', 'G': 'the guards', 'X': 'the reader itself'}
TRIALS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6']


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
    letter, reason, launcher = route(logs, tag)
    print('OUTCOME: %s  %s' % (letter, reason))
    files = replies(logs, tag)
    holder = {'text': []}
    sections = [('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))),
                ('setup', lambda: setup(logs, tag, launcher, letter)),
                ('pages', lambda: pages(files)),
                ('needed', lambda: needed(files)),
                ('menus', lambda: menus(files)),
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
    try:
        for_a_person(files)
    except Exception as problem:
        print('   | for a person: not printed: %s: %s' % (type(problem).__name__, str(problem)[:160]))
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
    for k in ('C1', 'C2'):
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
