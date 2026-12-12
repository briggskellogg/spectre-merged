"""Read the result files of the store session (tag store1: what the game's store shows with three bodies, read by the
probes mod/probe/store-facts.js and mod/probe/store-menu.js, and three trials at the end). File-only.

usage: read-store1.py <tag> [--logs DIR] [--root DIR]
  --root DIR  the project folder whose runtime/three-body-paint-root.js is read and whose name's length the small
              step's reply must give (default: the folder this reader lies in, one up). For rehearsals only.

The session is stage 10's route (the staged test build v81, the launcher's in-game setup with the travel word, the
paint step installed by the three-body start's own setup, kept in the live launcher) with ONE range entry. Terms:
tools/pending/three-body/store/terms.md.

Prints the route's OUTCOME first (A to D, the stage 2 reader's own decision through the stage 6 reader), then one
line per reading: mark | reading | value | file: field. A line marked !! is a reading the read answer needs that is
missing or wrong; it carries the letter of its group: E the setup and the route, S the stage list and the replies at
their numbers, P the pages of every reading, N the reads the answer needs, M the menus opened and closed as planned,
I the pictures, W the gate (another body in control), G the guards (saved settings, the session patch, mod\\candidate,
the pictures folder). Then, for a person: the catalog as a table, each body's guns, the buy menu's parts with their
places, the sponsor menu's tiles, the study's probe questions one by one with the read that answers them. Then each
trial (T1 make, T2 give, T3 pair): predicted, measured, and one of "as predicted", "differently (...)", "failed
(...)" or "not measured". The trials never change R.

R: "complete" only when no line of E, S, M, P, N, I, W or G is marked; otherwise R names the first missing thing by
its letter in that order (a reader error, X, comes last). Exit code 0 only when R is complete.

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
COLOUR_STEP, ROOT_STEP, PAINT_STEP = 'mod/three-body-colours.js', 'runtime/three-body-paint-root.js', 'mod/candidate/three-body-puck-paint.js'
READY_STEP = 'mod/candidate/finish-practice-readiness.js'
# Step 39 is the key step; another stage may change which file the launcher names there: only its result is judged.
AT = {40: COLOUR_STEP, 41: ROOT_STEP, 42: PAINT_STEP, 43: READY_STEP}
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
REPLY_BOUND = 7000

SF = 'script:mod/probe/store-facts.js:'
SM = 'script:mod/probe/store-menu.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'

# ---- the plan (terms.md, "The plan"); the generator writes exactly this list into the command.
# The most pages each reading may take (planned with room: the stand-in rehearsal needed 1, 1, 1, 3, 1, 1; 4, 3, 1;
# the game's paths are longer and its catalog larger). A reading that says it has more pages than planned is a P.
# Raised by the independent check (2026-12-11): with class paths as long as a blueprint's (about 95 characters) the
# stand-in's own brief reading already takes 4 pages and its parts 6; the game's widget tree under the main area is
# larger than the stand-in's. The room costs stages only (a page past the last is an empty reply).
PAGES = {'bodies': 2, 'inventory': 4, 'state': 3, 'catalog': 12, 'sponsor': 4, 'hud': 2}
PARTS_PAGES, BRIEF_PAGES, SPONSOR_PAGES = 20, 6, 4
E1 = ['bodies', 'inventory', 'state', 'catalog', 'sponsor', 'hud']
E2 = ['bodies', 'inventory', 'state', 'hud']          # the pages that can differ after the gate
AFTER = ['inventory', 'state', 'hud']                 # the pages that can differ after a trial
WAIT = {'open-sponsor': 3, 'close-sponsor': 2, 'open-buy': 2, 'tab-sidearm': 1, 'tab-primary': 1, 'trial-give': 2, 'trial-pair': 2}


def _facts(group, topics):
    return [(SF + '%s-%d' % (t, n), '%s-%s-%d' % (group, t, n)) for t in topics for n in range(1, PAGES[t] + 1)]


def _menu(word, role=None):
    return (SM + word + (':%d' % WAIT[word] if word in WAIT else ''), role or word)


def _pages(kind, count, prefix):
    return [(SM + '%s-%d' % (kind, n), '%s-%d' % (prefix, n)) for n in range(1, count + 1)]


def _shot(label):
    return (S + 'shot-%s:1' % label, 'shot-' + label)


def _plan():
    p = [('threebody', None), (F + ':2', 'facts-first'), ('idle', None)]
    p += _facts('e1', E1)
    p += [_shot('nomenu1'), _menu('state', 'menu-state-1'), _menu('open-sponsor')] + _pages('sponsor-parts', SPONSOR_PAGES, 'sp-parts')
    p += [_shot('sponsor'), _menu('close-sponsor'), _shot('nomenu2'), ('idle', None), ('gate', None), ('idle', None)]
    p += _facts('e2', E2)
    p += [_menu('open-buy')] + _pages('buy-parts', PARTS_PAGES, 'buy-parts') + [_shot('buy-primary')]
    p += [_menu('tab-sidearm')] + _pages('buy-brief', BRIEF_PAGES, 'side-brief') + [_shot('buy-sidearm')]
    p += [_menu('tab-primary')] + _pages('buy-brief', BRIEF_PAGES, 'prim-brief') + [(S + 'state', 'shots-read')]
    # ---- nothing below is part of the read answer: the trials, each followed by the pages that can differ
    p += [_menu('trial-make')] + _facts('t1', AFTER)
    p += [_menu('trial-give')] + _facts('t2', AFTER) + [_shot('give')] + _pages('buy-brief', BRIEF_PAGES, 't2-brief')
    p += [_menu('trial-pair')] + _facts('t3', AFTER) + [_shot('pair')] + _pages('buy-brief', BRIEF_PAGES, 't3-brief')
    p += [(S + 'state', 'shots-end'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
FIRST_TRIAL = STAGES.index(SM + 'trial-make')
R_PLAN = PLAN[:FIRST_TRIAL]
SHOTS = [r[len('shot-'):] for _, r in PLAN if r and r.startswith('shot-')]
R_SHOTS = [r[len('shot-'):] for _, r in R_PLAN if r and r.startswith('shot-')]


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
R_NUMBERS = set(NUMBERS[r] for s, r in R_PLAN if s.startswith('script:'))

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


def failed(v):
    return isinstance(v, str) and v.startswith('ERROR: ')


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
    rlist = [s for s, _ in R_PLAN]
    line("the transcript's stage lines up to the first trial, in order", 'as PLAN' if got[:len(rlist)] == rlist else
         next(([k + 1, got[k] if k < len(got) else 'MISSING', rlist[k]] for k in range(len(rlist)) if k >= len(got) or got[k] != rlist[k]), None),
         'hands-off-%s.txt' % tag, got[:len(rlist)] == rlist, 'S', 'one stage line per stage of PLAN, in order (%d before the first trial)' % len(rlist))
    info('stage lines in all (the trials included) [listed]', [len(got), len(STAGES)], 'hands-off-%s.txt' % tag)
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
        # (independent check) the store probes echo their word: a reply of another word at this number is misplaced
        elif base in ('store-facts', 'store-menu') and n in R_NUMBERS and isinstance(f['data'], dict) and f['data'].get('word') != word:
            misplaced.append([n, word, 'reply of the word %s' % str(f['data'].get('word'))[:40]])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'S')
    # A page of a reading is judged under P (its own letter), not here.
    paged = set(NUMBERS[x] for _, roles, _k in groups() for x in roles)
    missing = [n for n in sorted(R_NUMBERS - paged) if n not in files]
    line('script stages of the read answer without a reply (pages: under P)', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'S', 'none')
    bad = []
    for n in sorted(R_NUMBERS):
        f = files.get(n)
        if not f:
            continue
        d = f['data']
        if not isinstance(d, dict):
            bad.append([n, 'not an object'])
        elif d.get('error'):
            bad.append([n, str(d.get('error'))[:100]])
    # A refusal of a menu word is judged under M, of a page under P: the letter of what was missing.
    line('replies of the read answer with an error field', bad or 'none', 'feel-%s-script-<n>-*.json' % tag, not bad, 'S', 'none')
    # The trials never change R (terms): only the replies of the read answer are judged here; the others are listed.
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in ('store-facts', 'store-menu') and f['bytes'] >= REPLY_BOUND and n in R_NUMBERS]
    line("the store probes' replies of the read answer under their bound (7,000 bytes)", big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'S', 'every one')
    info("store replies after the first trial at or over the bound [listed]", [[n, f['bytes']] for n, f in sorted(files.items())
         if EXPECTED.get(n, ('',))[0] in ('store-facts', 'store-menu') and f['bytes'] >= REPLY_BOUND and n not in R_NUMBERS] or 'none', 'feel-%s-script-<n>-*.json' % tag)
    return text


# ---------------------------------------------------------------- E: the setup and the route
SETUP_ROWS = re.compile(r'^(\d+)\t([SC])\t(\S+)\t(\S+)\t?(.*)$')


def setup(logs, tag, launcher, root, letter):
    head('2. The setup: one range entry of %d steps, every step ok, the paint step in (E)' % STEPS)
    line("the route's outcome", letter, '(the stage 2 reader through the stage 6 reader)', letter == 'A', 'E', 'A')
    lname = 'launcher-%s.txt' % tag
    loaded = [l for l in launcher if re.search(r'^Three-body practice range loaded', l)]
    counts = [int(h.group(1)) if h else None for h in (re.search(r'(\d+) setup steps ran in-game', l) for l in loaded)]
    line('launcher: setup steps per range entry', counts if loaded else 'MISSING', lname, counts == [STEPS], 'E', '[%d]' % STEPS)
    line('launcher: the paint sentence', [SENTENCE in l for l in loaded] if loaded else 'MISSING', lname, len(loaded) == 1 and SENTENCE in loaded[0], 'E', '[true]')
    copy = read_lines(os.path.join(logs, 'range-setup-result-%s.txt' % tag))
    rows = [r for r in (SETUP_ROWS.match(l) for l in copy) if r]
    final = {}
    for r in rows:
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
    info('step 39, the key step (target, last result) [listed: another stage may change it]', [r.group(3), r.group(4)] if r else 'MISSING', 'range-setup-result-%s.txt' % tag)
    entries = glob.glob(os.path.join(logs, 'range-setup-result-%s-entry-*.txt' % tag))
    info("the setup watch's copies [listed]", len(entries), 'range-setup-result-%s-entry-<n>.txt' % tag)


# ---------------------------------------------------------------- P: the pages of every reading
def groups():
    """Each reading: (group label, the roles of its pages in order, the probe's kind)."""
    out = []
    for g, topics in (('e1', E1), ('e2', E2), ('t1', AFTER), ('t2', AFTER), ('t3', AFTER)):
        for t in topics:
            out.append(('%s-%s' % (g, t), ['%s-%s-%d' % (g, t, n) for n in range(1, PAGES[t] + 1)], t))
    for prefix, count in (('sp-parts', SPONSOR_PAGES), ('buy-parts', PARTS_PAGES), ('side-brief', BRIEF_PAGES), ('prim-brief', BRIEF_PAGES),
                          ('t2-brief', BRIEF_PAGES), ('t3-brief', BRIEF_PAGES)):
        out.append((prefix, ['%s-%d' % (prefix, n) for n in range(1, count + 1)], prefix))
    return out


def rows_of(files, roles):
    first = at(files, roles[0]) or {}
    k = first.get('pages')
    rows = []
    for r in roles[:k if isinstance(k, int) else 0]:
        rows += (at(files, r) or {}).get('rows') or []
    return first, rows


def pages(files):
    head('3. The pages of every reading: page 1 says how many, every one of them arrived from the same reading, none cut (P)')
    r_roles = set(r for _, r in R_PLAN if r)
    for label, roles, kind in groups():
        if roles[0] not in r_roles:
            continue
        first = at(files, roles[0])
        if first is None:
            line('%s: page 1' % label, 'MISSING', where(roles[0]), False, 'P')
            continue
        k = first.get('pages')
        problems = []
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
            if got != first.get('rows-total'):
                problems.append('rows %d of %s' % (got, first.get('rows-total')))
        if first.get('rows-cut') or first.get('truncated'):
            problems.append('cut (rows-cut %s, truncated %s)' % (first.get('rows-cut'), first.get('truncated')))
        line('%s: pages (of %d planned), rows' % (label, len(roles)), problems or [k, first.get('rows-total')], where(roles[0], 'pages'), not problems, 'P', 'every page of one reading, nothing cut')


# ---------------------------------------------------------------- N: the reads the answer needs
def needed(files):
    head('4. The reads the answer needs (N)')
    _, e1b = rows_of(files, ['e1-bodies-%d' % n for n in range(1, PAGES['bodies'] + 1)])
    b1 = (at(files, 'e1-bodies-1') or {}).get('head') or {}
    # The order getValidAvatarStates gives is native and not known (study, A F20): it is read here, not predicted.
    vo = b1.get('valid-order')
    line('entry: the three bodies, each once, in the order getValidAvatarStates gives', vo, where('e1-bodies-1', 'head.valid-order'),
         isinstance(vo, list) and sorted(x for x in vo if isinstance(x, str)) == sorted(NAMES) and len(vo) == 3, 'N', 'alpha, beta and omega, each once, in any order')
    info('entry: the valid order is alpha, beta, omega [listed]', vo == NAMES, where('e1-bodies-1', 'head.valid-order'))
    line('entry: the body in control', b1.get('in-control'), where('e1-bodies-1', 'head.in-control'), b1.get('in-control') in NAMES, 'N', 'a body')
    _, inv = rows_of(files, ['e1-inventory-%d' % n for n in range(1, PAGES['inventory'] + 1)])
    ok = len(inv) == 3 and all(isinstance(r.get('slot-1'), list) and isinstance(r.get('slot-2'), list) for r in inv)
    line("entry: each body's slot 1 and slot 2", [[r.get('name'), len(r.get('slot-1') or []), len(r.get('slot-2') or [])] for r in inv] or 'MISSING',
         where('e1-inventory-1', 'rows'), ok, 'N', 'three bodies, both slots read')
    _, st = rows_of(files, ['e1-state-%d' % n for n in range(1, PAGES['state'] + 1)])
    money = next((r for r in st if r.get('section') == 'money'), {})
    line('entry: the money', money.get('spendable'), where('e1-state-1', 'rows'), num(money.get('spendable')), 'N', 'a number')
    c1, cat = rows_of(files, ['e1-catalog-%d' % n for n in range(1, PAGES['catalog'] + 1)])
    items = [r for r in cat if r.get('kind') == 'item']
    line('entry: the catalog (items; items with guns)', [(c1.get('head') or {}).get('items'), len([r for r in items if isinstance(r.get('weapons'), list) and r['weapons']])],
         where('e1-catalog-1', 'head.items'), num((c1.get('head') or {}).get('items')) and any(isinstance(r.get('weapons'), list) and r['weapons'] for r in items), 'N', 'items, some with guns')
    sp = (at(files, 'e1-sponsor-1') or {}).get('head') or {}
    line('entry: the sponsors', sp.get('sponsors'), where('e1-sponsor-1', 'head.sponsors'), num(sp.get('sponsors')) and sp.get('sponsors') > 0, 'N', 'a number')
    _, hud = rows_of(files, ['e1-hud-%d' % n for n in range(1, PAGES['hud'] + 1)])
    pr = next((r for r in hud if r.get('section') == 'player-row'), {})
    menu = next((r for r in hud if r.get('section') == 'menu'), {})
    line("entry: the HUD store's avatar rows; the buy menu's class", [pr.get('avatar-rows'), menu.get('buy-menu-class')], where('e1-hud-1', 'rows'),
         num(pr.get('avatar-rows')) and isinstance(menu.get('buy-menu-class'), str) and not failed(menu.get('buy-menu-class')), 'N', 'read')
    b2 = (at(files, 'e2-bodies-1') or {}).get('head') or {}
    line('after the gate: the body in control', b2.get('in-control'), where('e2-bodies-1', 'head.in-control'), b2.get('in-control') in NAMES, 'N', 'a body')
    _, parts = rows_of(files, ['buy-parts-%d' % n for n in range(1, PARTS_PAGES + 1)])
    by = dict((r.get('p'), r) for r in parts)
    placed = lambda r: isinstance(r, dict) and not r.get('missing') and isinstance((r.get('g') or {}).get('a'), list)
    guns = [k for k in range(1, 17) if placed(by.get('gun-%d' % k)) and num(by['gun-%d' % k].get('id'))]
    line('buy menu: gun buttons with an id and a place', len(guns), where('buy-parts-1', 'rows'), len(guns) == 16, 'N', 16)
    line('buy menu: the two body panels with a place', [placed(by.get('body-1')), placed(by.get('body-2'))], where('buy-parts-1', 'rows'), placed(by.get('body-1')) and placed(by.get('body-2')), 'N', [True, True])
    _, sprows = rows_of(files, ['sp-parts-%d' % n for n in range(1, SPONSOR_PAGES + 1)])
    tiles = [r for r in sprows if str(r.get('p', '')).startswith('tile-')]
    line('sponsor menu: tiles with a place', len([t for t in tiles if placed(t)]), where('sp-parts-1', 'rows'), bool(tiles) and all(placed(t) for t in tiles), 'N', 'every tile')
    return {'parts': parts, 'cat': cat, 'sprows': sprows}


# ---------------------------------------------------------------- M: the menus
def menus(files):
    head('5. The menus opened and closed as planned (M); the buy menu stays open: it is never closed (terms.md)')

    def after(role, key):
        return ((at(files, role) or {}).get('after') or {}).get(key)
    s1 = (at(files, 'menu-state-1') or {}).get('found') or {}
    line('before the sponsor menu: no screen in the menu layer', s1.get('no-screen'), where('menu-state-1', 'found.no-screen'), s1.get('no-screen') is True, 'M', True)
    # A toggle's effect is judged where it can be seen. The sponsor menu opens by setScreenAsync (bundle 101134-101136,
    # 167490-167503): it is put into the layer by a promise's callback, after the word's own synchronous run, so the
    # reply's 'after' cannot show it; the sponsor parts reading 3 s later does. A layer change the engine makes later
    # than the call (close, open-buy) is likewise accepted when the next reading that looks at the layer shows it.
    h = ((at(files, 'sp-parts-1') or {}).get('head') or {}).get('found') or {}
    o = at(files, 'open-sponsor') or {}
    seen = after('open-sponsor', 'sponsor-menu-in-layer') is True or h.get('sponsor-menu-in-layer') is True
    line('open-sponsor: the toggle called; the sponsor menu in the layer after it (at the reply or at the sponsor parts reading)',
         [o.get('called'), after('open-sponsor', 'sponsor-menu-in-layer'), h.get('sponsor-menu-in-layer'), o.get('refused')],
         where('open-sponsor'), o.get('called') == 'hud.ToggleSponsorSelectionScreen()' and seen and not o.get('refused'), 'M',
         ['hud.ToggleSponsorSelectionScreen()', 'true at one of the two', None])
    line('sponsor parts read with the sponsor menu in the layer, the buy menu not', [h.get('sponsor-menu-in-layer'), h.get('buy-menu-in-layer')], where('sp-parts-1', 'head.found'),
         h.get('sponsor-menu-in-layer') is True and h.get('buy-menu-in-layer') is False, 'M', [True, False])
    c = at(files, 'close-sponsor') or {}
    _, e2hud = rows_of(files, ['e2-hud-%d' % n for n in range(1, PAGES['hud'] + 1)])
    m2 = next((r for r in e2hud if r.get('section') == 'menu'), {})
    later = m2.get('buy-menu-in-layer') is False and m2.get('sponsor-menu-in-layer') is False and m2.get('top-screen') is None
    line('close-sponsor: the toggle called; no screen after it (at the reply or at the HUD reading after the gate)',
         [c.get('called'), after('close-sponsor', 'no-screen'), later, c.get('refused')], where('close-sponsor'),
         c.get('called') == 'hud.ToggleSponsorSelectionScreen()' and (after('close-sponsor', 'no-screen') is True or later) and not c.get('refused'), 'M',
         ['hud.ToggleSponsorSelectionScreen()', 'true at one of the two', None])
    o = at(files, 'open-buy') or {}
    bp = ((at(files, 'buy-parts-1') or {}).get('head') or {}).get('found') or {}
    line('open-buy: the toggle called; the buy menu the top screen after it (at the reply or at the parts reading)',
         [o.get('called'), after('open-buy', 'top-is-buy-menu'), bp.get('top-is-buy-menu'), o.get('refused')], where('open-buy'),
         o.get('called') == 'hud.TogglePurchaseMenu()' and (after('open-buy', 'top-is-buy-menu') is True or bp.get('top-is-buy-menu') is True) and not o.get('refused'), 'M',
         ['hud.TogglePurchaseMenu()', 'true at one of the two', None])
    for role, grid in (('tab-sidearm', 1), ('tab-primary', 0)):
        t = at(files, role) or {}
        line('%s: the tab bar selected, the active grid after' % role, [t.get('called'), after(role, 'active-grid'), t.get('refused')], where(role),
             bool(t.get('called')) and after(role, 'active-grid') == grid and not t.get('refused'), 'M', [grid])
    for role in ('buy-parts-1', 'side-brief-1', 'prim-brief-1'):
        h = ((at(files, role) or {}).get('head') or {}).get('found') or {}
        line('%s: read with the buy menu the top screen' % role, h.get('top-is-buy-menu'), where(role, 'head.found.top-is-buy-menu'), h.get('top-is-buy-menu') is True, 'M', True)


# ---------------------------------------------------------------- I: the pictures
def pictures(files, logs, tag):
    head('6. The pictures: asked and found (I); counted only, a person looks at them')
    d = at(files, 'shots-read') or {}
    asked = [a[1] for a in d.get('asked') or [] if isinstance(a, list) and len(a) > 1]
    line('the labels asked before the first trial, in order', asked if asked != R_SHOTS else 'as planned (%d)' % len(asked), where('shots-read', 'asked'), asked == R_SHOTS, 'I', R_SHOTS)
    found = sorted(glob.glob(os.path.join(logs, 'shot-%s-*.png' % tag)))
    # (independent check) A file of zero bytes is not a picture (its size is read, nothing of its content). The files
    # carry no label: when the trials asked pictures too, one file fewer than asked in all may be a picture of the read
    # answer, so the files must cover every picture asked by the last picture list read (the end's, else the one before
    # the first trial).
    sizes = [os.path.getsize(p) for p in found]
    e = at(files, 'shots-end') or {}
    asked_all = [a[1] for a in (e.get('asked') if e else d.get('asked')) or [] if isinstance(a, list) and len(a) > 1]
    need = max(len(R_SHOTS), len(asked_all))
    line('picture files of more than 0 bytes (every picture asked by the last list read; at least those of the read answer)',
         [len([s for s in sizes if s > 0]), len(found)], 'shot-%s-*.png' % tag, len([s for s in sizes if s > 0]) >= need, 'I', 'at least %d of more than 0 bytes' % need)
    info('the labels asked in all, the trials included [listed]', [a[1] for a in e.get('asked') or [] if isinstance(a, list) and len(a) > 1] or 'MISSING', where('shots-end', 'asked'))
    for k, label in enumerate(SHOTS):
        info('picture %d: %s [a person looks]' % (k + 1, label), os.path.basename(found[k]) if k < len(found) else 'MISSING')


# ---------------------------------------------------------------- W: the gate
def gate(files, text):
    head('7. The gate: another body in control for the second reading (W)')
    swapped = [l for l in text if re.search(r'\] gate result: ', l)]
    v = swapped[-1].split('gate result: ', 1)[1][:120] if swapped else 'MISSING'
    line('the gate result', v, 'hands-off-<tag>.txt', bool(swapped) and 'body swapped: True' in v, 'W', 'body swapped: True')
    a = ((at(files, 'e1-bodies-1') or {}).get('head') or {}).get('in-control')
    b = ((at(files, 'e2-bodies-1') or {}).get('head') or {}).get('in-control')
    line('in control at the entry and after the gate', [a, b], where('e1-bodies-1', 'head.in-control') + ', ' + where('e2-bodies-1', 'head.in-control'),
         a in NAMES and b in NAMES and a != b, 'W', 'two different bodies')


# ---------------------------------------------------------------- G: the guards
MADE_FOR = 'this command was made for a live launcher that names the paint step and the small step (session patch: the runner only)'


def guards(logs, tag, text):
    head('8. The guards of the command (series file), the runner\'s own settings line and the pictures folder (G)')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    line('the launcher state the command was made for', 'kept' if [l for l in series if MADE_FOR in l] else 'MISSING', 'series-%s.txt' % tag,
         bool([l for l in series if MADE_FOR in l]), 'G', 'kept')
    checks = [('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
              ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
              ('the runner, the launcher and the readiness step as before (the session patch taken out)',
               r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION', 'byte for byte as before the session'),
              ('the launcher puts the colours step into the setup', r'the live launcher (puts|does not put) mod/three-body-colours\.js', 'the live launcher puts'),
              ('before the session: the live launcher names the paint step and the small step', r'^\S+ (!!!!! )?the live launcher (names|does NOT name) the paint step and',
               'names the paint step and the small step'),
              ('after the session: the live launcher names the paint step and the small step', r'after the session the live launcher (names|does NOT name) the paint step',
               'names the paint step and the small step'),
              ("no ready picture of the other half without the owner's copy", r'ready folder holds no picture of the other half|T_DualityPuck_BCL_02.png is there without',
               'holds no picture of the other half'),
              ('the setup watch was started', r'the setup watch (is started|was NOT started)', 'is started')]
    for reading, pattern, good in checks:
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'G', good)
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


# ---------------------------------------------------------------- for a person: the catalog, the guns, the parts
def tables(files, got):
    head('9. For a person: the catalog, each body\'s guns, the buy menu\'s parts with their places, the sponsor tiles (nothing judged)')
    for r in got['cat']:
        if r.get('kind') == 'item':
            ws = r.get('weapons') if isinstance(r.get('weapons'), list) else []
            print('   | item %2s | %-36s | %-30s | cost %-6s | price %-14s | guns %s' % (
                r.get('i'), str(r.get('tag'))[:36], str(r.get('category'))[:30], r.get('cost'), show((r.get('price') or {}).get('cost') if isinstance(r.get('price'), dict) else r.get('price'), 14),
                ', '.join('%s %s' % (w.get('id'), w.get('name')) for w in ws[:9] if isinstance(w, dict))[:160]))
        elif r.get('kind') == 'specialist':
            print('   | specialist %s | %s %s | price %s' % (r.get('k'), r.get('id'), r.get('name'), show(r.get('price'), 80)))
    for group in ('e1', 'e2', 't1', 't2', 't3'):
        _, inv = rows_of(files, ['%s-inventory-%d' % (group, n) for n in range(1, PAGES['inventory'] + 1)])
        for r in inv:
            guns = lambda s: ', '.join('%s %s' % (w.get('id'), w.get('name')) for w in (s if isinstance(s, list) else []) if isinstance(w, dict))
            print('   | %s | %-5s | slot 1: %s | slot 2: %s | armor %s' % (group, r.get('name'), guns(r.get('slot-1'))[:90], guns(r.get('slot-2'))[:60], r.get('armor')))
    for r in got['parts']:
        g = r.get('g') or {}
        extra = ' '.join('%s=%s' % (k, show(r[k], 40)) for k in ('id', 'name', 'index', 'column', 'owned-in-store', 'display-type', 'body-name', 'weapon-name', 'text', 'selected', 'active') if k in r)
        print('   | %-28s | %-44s | v %s | at %s size %s px %s | %s' % (str(r.get('p'))[:28], str(r.get('c') or r.get('missing'))[-44:], r.get('v'), show(g.get('a'), 20),
                                                                 show(g.get('l'), 20), show(g.get('px'), 20), extra[:160]))
    for r in got['sprows']:
        g = r.get('g') or {}
        print('   | %-14s | %-40s | at %s size %s | sponsor %s highlighted %s' % (str(r.get('p'))[:14], str(r.get('c'))[-40:], show(g.get('a'), 20), show(g.get('l'), 20), r.get('sponsor'), r.get('highlighted')))


# The study's probe questions (study-2026-12-11.md, "To measure in a read-only probe run", A then B), each with the
# read that answers it (a role and a path in its reply, or None when this session does not read it, with why).
QUESTIONS = [
    ('A1 which menu is in use', 'e1-hud', 'menu', ['buy-menu-class', 'buy-menu-is-instance', 'freeform', 'shop-data-freeform', 'buy-menu-v3-flag']),
    ('A2 the open menu\'s tree: body panels, grids, switcher, request slots', 'buy-parts', 'parts', ['body-1', 'body-2', 'primary-weapon-grid', 'secondary-weapon-grid', 'weapon-tabs-switcher', 'teammate-request-slot-1', 'player-request-slot']),
    ('A3 the catalog, and whether every primary item carries item 1\'s specialists', 'e1-catalog', 'items', ['specialists-as-item-1']),
    ('A4 one generalist with each specialist index: the item, its guns, the price', 'e1-catalog', 'specialists', ['price', 'shop-weapons']),
    ('A5 the body lists in order, before and after a swap (the gate here, not a puck-key press)', 'e1-bodies', 'head', ['valid-order', 'avatar-states-order', 'in-control', 'next-pawn']),
    ('A6 the HUD store row', 'e1-hud', 'player-row', ['row-names', 'primary-id', 'secondary-id', 'active-id', 'owned-weapon-ids', 'requested-item', 'spendable-money']),
    ('A7 the buy store (with omega holding another gun: after T2)', 't2-hud', 'buy-store', ['owned-primary-ids', 'owned-generalist', 'owned-specialist', 'selection-state']),
    ('A8 the economy state', 'e1-state', 'state', ['loadout-initial', 'transactions', 'answers', 'kinds']),
    ('A9 our buying step\'s record after a purchase (after T3)', 't3-state', 'local-buying', ['requests', 'last-requests', 'errors', 'weapons']),
    ('A10 each pawn: alive, authority, role; slot 1 and 2 guns', 'e1-bodies', 'rows', ['alive', 'authority', 'role']),
    ('A11 an own JS property on the player state', None, 'not read: it writes a property onto the player state; the probes write nothing of the game\'s', []),
    ('B1 the roles of the player state, the controller, each body', 'e1-state', 'roles', ['player-state', 'player-state-local', 'player-state-authority', 'controller', 'bodies', 'pawns']),
    ('B2 the bodies, the limit, our sponsor step\'s record', 'e1-state', 'local-sponsors', ['active', 'initialized', 'errors']),
    ('B3 every sponsor: name, tag, granted and loaded classes with slot, index, limit, id', 'e1-sponsor', 'rows', ['name', 'tag', 'granted', 'loaded']),
    ('B4 the player\'s sponsor fields; active body; primary handle; the order by id', 'e1-sponsor', 'head', ['player-sponsor', 'pending', 'player-sponsor-field', 'legacy']),
    ('B5 each body\'s three equipment items and the sponsor\'s items found in it', 'e1-inventory', 'rows', ['equipment', 'sponsor-items']),
    ('B6 who holds the granted abilities', 'e1-inventory', 'rows', ['equipment']),
    ('B7 the HUD stores: the player\'s sponsor, slot-16 items per body, the view target, before and after a swap', 'e1-hud', 'player-row', ['players-sponsor', 'view-target-id']),
    ('B8 the initial loadout\'s charges', 'e1-state', 'loadout-initial', ['charges']),
    ('B9 the kinds of five routines (typeof only)', 'e1-state', 'kinds', ['precache-sponsor', 'inventory-by-sponsor', 'active-avatar-changed-add', 'spawn-inventory', 'game-state-spawn-inventory']),
    ('B10 the open sponsor menu: button class, tiles, a tile\'s class and parent', 'sp-parts', 'parts', ['sponsors-list', 'tile-0']),
    ('B11 the open buy menu: the instance, the body panels, equipment and armor classes, the same instance at a second opening', 'buy-parts', 'parts',
     ['menu', 'body-1', 'body-2', 'equipment-1', 'armor-light']),
    ('B12 a native call\'s view of an override; the sounds at a sponsor change', None, 'not measurable read-only (the study says so)', []),
]


def answer(files, got, role, kind, keys):
    if role is None:
        return kind
    if kind == 'parts':
        rows = got['parts'] if role == 'buy-parts' else got['sprows']
        by = dict((r.get('p'), r) for r in rows)
        return dict((k, ('there' if by.get(k) and not by[k].get('missing') else 'absent') if k in by else 'not listed') for k in keys)
    topic = role.split('-', 1)[1]
    n = PAGES.get(topic, 1)
    first, rows = rows_of(files, ['%s-%d' % (role, p) for p in range(1, n + 1)])
    if kind == 'head':
        return dict((k, (first.get('head') or {}).get(k)) for k in keys)
    if kind == 'rows':
        return [dict([('name', r.get('name'))] + [(k, r.get(k)) for k in keys]) for r in rows[:3]]
    if kind in ('items', 'specialists'):
        want = 'item' if kind == 'items' else 'specialist'
        return [dict((k, r.get(k)) for k in ['i', 'k'] + keys if k in r) for r in rows if r.get('kind') == want][:10]
    if kind == 'state':
        return dict((r.get('section'), True) for r in rows if r.get('section') in keys)
    r = next((x for x in rows if x.get('section') == kind), None)
    return dict((k, r.get(k)) for k in keys) if r else 'MISSING'


def questions(files, got):
    head("10. The study's probe questions, one by one, with the read that answers each (nothing judged)")
    for q, role, kind, keys in QUESTIONS:
        try:
            v = answer(files, got, role, kind, keys)
        except Exception as problem:
            v = 'ERROR: %s' % problem
        print('   | %s | %s | %s' % (q, show(v, 600), ('%s, %s' % (role, kind)) if role else '-'))


# ---------------------------------------------------------------- T: the trials (never part of R)
def bodies_of(snap):
    return dict((b.get('name'), b) for b in (snap or {}).get('bodies') or [] if isinstance(b, dict))


def verdict(name, predicted, measure):
    try:
        v = measure()
    except Exception as problem:
        v = ('differently', 'the reader could not compare: %s' % problem, None)
    word, why, value = v
    text = {'as': 'as predicted', 'differently': 'differently (%s)' % why, 'failed': 'failed (%s)' % why, 'not': 'not measured (%s)' % why}[word] \
        if word in ('as', 'differently', 'failed', 'not') else word
    print('   | %s | predicted: %s | measured: %s | %s' % (name, predicted, show(value, 400), text))
    return text


def trials(files):
    head('11. The trials (T1 make, T2 give, T3 pair): predicted, measured, verdict; they never change R')

    def get(role):
        d = at(files, role)
        if d is None:
            return None, ('not', 'no reply', None)
        if d.get('error'):
            return None, ('failed', str(d['error'])[:120], d.get('error'))
        if d.get('refused'):
            return None, ('failed', 'refused: ' + str(d['refused'])[:120], d.get('found'))
        return d, None

    def t1():
        d, bad = get('trial-make')
        if bad:
            return bad
        made = d.get('made') or []
        value = [[m.get('label'), m.get('made'), m.get('present'), m.get('of'), m.get('display-type')] for m in made]
        if len(made) != 2 or not all(m.get('made') for m in made):
            return 'failed', 'not both made: ' + show([m.get('error') for m in made], 120), value
        if d.get('before') != d.get('after'):
            return 'differently', 'the bodies, money or buying records changed', value
        return 'as', '', value

    def t2():
        d, bad = get('trial-give')
        if bad:
            return bad
        if d.get('give-error'):
            return 'failed', str(d['give-error'])[:120], d.get('give-error')
        tgt, gun = (d.get('target') or {}).get('name'), (d.get('gun') or {}).get('id')
        b, a = bodies_of(d.get('before')), bodies_of(d.get('after'))
        got = (a.get(tgt) or {}).get('slot-1') or []
        value = {'target': tgt, 'gun': gun, 'target-slot-1-after': got, 'roles-restored': d.get('roles-restored'), 'money': [(d.get('before') or {}).get('money'), (d.get('after') or {}).get('money')]}
        others = [n for n in NAMES if n != tgt and (a.get(n) or {}).get('slot-1') != (b.get(n) or {}).get('slot-1')]
        why = []
        if gun not in got:
            why.append('the gun is not in the target\'s slot 1')
        if others:
            why.append('other bodies changed: %s' % others)
        if (d.get('before') or {}).get('money') != (d.get('after') or {}).get('money'):
            why.append('the money changed')
        if d.get('roles-restored') is not True:
            why.append('roles not restored')
        if tgt != 'omega':
            why.append('the target is %s, not omega' % tgt)
        return ('differently', '; '.join(why), value) if why else ('as', '', value)

    def t3():
        d, bad = get('trial-pair')
        if bad:
            return bad
        if d.get('purchase-error'):
            return 'failed', str(d['purchase-error'])[:120], d.get('purchase-error')
        p = d.get('pair') or {}
        bf, af = d.get('before') or {}, d.get('after') or {}
        b, a = bodies_of(bf), bodies_of(af)
        value = {'pair': [p.get('generalist'), p.get('specialist'), p.get('cost')], 'money': [bf.get('money'), af.get('money')],
                 'valid-transactions': [bf.get('valid-transactions'), af.get('valid-transactions')], 'slot-1 after': dict((n, (a.get(n) or {}).get('slot-1')) for n in NAMES),
                 'new-buying-errors': d.get('new-buying-errors'), 'last-request': d.get('last-request')}
        why = []
        if not (num(bf.get('money')) and num(af.get('money')) and num(p.get('cost')) and bf['money'] - af['money'] == p['cost']):
            why.append('the money did not fall by the cost')
        held = [x for n in NAMES[:2] for x in ((a.get(n) or {}).get('slot-1') or [])]
        if p.get('generalist') not in held or p.get('specialist') not in held:
            why.append('the pair is not in the first two bodies\' slot 1')
        if (a.get('omega') or {}).get('slot-1') != (b.get('omega') or {}).get('slot-1'):
            why.append('omega\'s guns changed')
        if not (num(bf.get('valid-transactions')) and af.get('valid-transactions') == bf['valid-transactions'] + 1):
            why.append('not one more valid transaction')
        if d.get('new-buying-errors'):
            why.append('our buying step noted errors')
        return ('differently', '; '.join(why), value) if why else ('as', '', value)
    out = {}
    out['T1'] = verdict('T1 make', 'both objects made; the bodies, money and buying records unchanged', t1)
    out['T2'] = verdict('T2 give', 'omega (not in control, beyond the first two valid avatars) gets the gun in slot 1; no other body, no money changed; roles restored', t2)
    out['T3'] = verdict('T3 pair', 'the money falls by the pair\'s cost; the first two valid avatars hold the pair; omega unchanged; one more valid transaction; no new error', t3)
    return out


# ---------------------------------------------------------------- the route (through the stage 6 reader, as it is)
def route(logs, tag):
    try:
        spec = importlib.util.spec_from_file_location('stage6_reader', os.path.join(HERE, 'read-three-body-stage6.py'))
        s6 = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(s6)
    except Exception as problem:
        return None, '?', 'the stage 6 reader could not be loaded: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    s6.s2.STEPS = STEPS
    run = s6.m.Run(logs, tag)
    try:
        letter, reason, launcher = s6.s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    return (s6, run), letter, reason, launcher


ORDER = 'ESMPNIWG'
NAMES_OF = {'E': 'the setup and the route', 'S': 'the stage list and the replies', 'P': 'the pages', 'N': 'a needed read', 'M': 'the menus',
            'I': 'the pictures', 'W': 'the gate', 'G': 'the guards', 'X': 'the reader itself'}


def main(argv):
    # The readings are ASCII: a character outside it is written as a backslash escape.
    try:
        sys.stdout.reconfigure(encoding='ascii', errors='backslashreplace')
    except (AttributeError, ValueError):
        pass
    args = [a for a in argv[1:] if not a.startswith('--')]
    logs = os.path.join(ROOT, 'logs')
    root = ROOT
    for opt in ('--logs', '--root'):
        if opt in argv:
            value = argv[argv.index(opt) + 1]
            args = [a for a in args if a != value]
            if opt == '--logs':
                logs = value
            else:
                root = value
    if not args:
        print(__doc__)
        return 2
    tag = args[0]
    handle, letter, reason, launcher = route(logs, tag)
    print('OUTCOME: %s  %s' % (letter, reason))
    files = replies(logs, tag)
    holder = {'text': [], 'got': {'parts': [], 'cat': [], 'sprows': []}}
    sections = [('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))),
                ('setup', lambda: setup(logs, tag, launcher, root, letter)),
                ('pages', lambda: pages(files)),
                ('needed', lambda: holder.__setitem__('got', needed(files))),
                ('menus', lambda: menus(files)),
                ('pictures', lambda: pictures(files, logs, tag)),
                ('gate', lambda: gate(files, holder['text'])),
                ('guards', lambda: guards(logs, tag, holder['text']))]
    for name, section in sections:
        try:
            section()
        except Exception as problem:
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    for name, section in (('tables', lambda: tables(files, holder['got'])), ('questions', lambda: questions(files, holder['got']))):
        try:
            section()
        except Exception as problem:
            print('   | %s: not printed: %s: %s' % (name, type(problem).__name__, str(problem)[:160]))
    out = {}
    try:
        out = trials(files)
    except Exception as problem:
        print('   | the trials: not read: %s: %s' % (type(problem).__name__, str(problem)[:160]))
    print()
    first = None
    for x in ORDER + 'X':
        hit = [r for l, r in FAILS if l == x]
        if hit:
            first = (x, hit[0])
            break
    print('lines marked !!: %d' % MARKED[0])
    for k in ('T1', 'T2', 'T3'):
        print('%s: %s' % (k, out.get(k, 'not measured (the reader could not read the trials)')))
    print('R: %s' % ('complete' if first is None else 'incomplete: %s %s: %s' % (first[0], NAMES_OF[first[0]], first[1])))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if first is None else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
