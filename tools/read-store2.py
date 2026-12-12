"""Read the result files of the store session store2 (the store probe's second short session: the buy menu's gun cells
counted as they are, one gun given to omega, one purchase of a pair, and a third body panel put into the row of the
two and taken out again; mod/probe/store-menu-2.js, the hud pages of mod/probe/store-facts.js). File-only.

usage: read-store2.py <tag> [--logs DIR]

The session is store1's route (the staged test build v81, the launcher's in-game setup with the travel word, the paint
step and the key step version 3 installed by the three-body start's own setup) with ONE range entry, no gate, no
leave: the buy menu is opened once and never closed (its exit runs the save game's SaveIfDirty, bundle 117136-117146);
the runner's end stops the client. Terms: tools/pending/three-body/store/terms2.md.

Prints the route's OUTCOME first (A to D, the stage 2 reader's own decision through the stage 6 reader), then one
line per reading: mark | reading | value | file: field. A line marked !! is missing or wrong; it carries the letter of
its group: E the setup and the route, S the stage list and the replies at their numbers, P the pages of every reading,
N the reads (the gun cells, the body panels and their row), M the menu opened as planned and on top, I the pictures,
G the guards (the launcher's state, saved settings, the session patch, mod\\candidate, the pictures folder). Then each
trial (T1 give, T2 pair, T3 place): predicted, measured, and one of "as predicted", "differently (...)", "failed
(...)" or "not measured (...)"; then, for a person, the places of the panels during the place trial.

R: "complete" only when no line of E, S, M, P, N, I or G is marked; otherwise R names the first by its letter in that
order (a reader error, X, last). ANSWER: "pass" only when R is complete and all three trials went as predicted;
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
KEY_STEP = 'mod/candidate/three-body-puck-key-2.js'
CHECK_TEXT = 'three-body-puck-key:3:cancel:installed'
AT = {39: KEY_STEP, 40: 'mod/three-body-colours.js', 41: 'runtime/three-body-paint-root.js', 42: 'mod/candidate/three-body-puck-paint.js',
      43: 'mod/candidate/finish-practice-readiness.js'}
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
REPLY_BOUND = 7000
EPS = 0.5

SF = 'script:mod/probe/store-facts.js:'
SM = 'script:mod/probe/store-menu-2.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
PROBE = 'store-menu-2'

# ---- the plan (terms2.md, "The plan"); the generator writes exactly this list into the command.
# The brief reading took 3 pages in store1 (MEASURED: logs/feel-store1-script-81-store-menu-buy-brief-1.json, pages 3,
# 30 rows); 5 are planned. The hud pages took 1 of 2 (feel-store1-script-27-store-facts-hud-1.json).
BRIEF_PAGES, HUD_PAGES = 5, 2
WAIT = {'open-buy': 2, 'trial-give': 2, 'trial-pair': 2, 'place-add': 2, 'place-remove': 2}


def _menu(word, role=None):
    return (SM + word + (':%d' % WAIT[word] if word in WAIT else ''), role or word)


def _pages(src, kind, count, prefix):
    return [(src + '%s-%d' % (kind, n), '%s-%d' % (prefix, n)) for n in range(1, count + 1)]


def _shot(label):
    return (S + 'shot-%s:1' % label, 'shot-' + label)


def _plan():
    p = [('threebody', None), (F + ':2', 'facts-first'), ('idle', None)]
    p += [_menu('state', 'menu-state'), _menu('open-buy')] + _pages(SM, 'buy-brief', BRIEF_PAGES, 'brief') + [_shot('buy')]
    # ---- the trials, last: give, pair, place (the place trial's four words in order)
    p += [_menu('trial-give')] + _pages(SF, 'hud', HUD_PAGES, 'give-hud') + [_shot('give')]
    p += [_menu('trial-pair')] + _pages(SF, 'hud', HUD_PAGES, 'pair-hud') + [_shot('pair')]
    p += [_menu('place-add'), _menu('place-read'), _shot('place'), _menu('place-remove'), _menu('place-check'), _shot('after')]
    p += [(S + 'state', 'shots-end'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
FIRST_TRIAL = STAGES.index(SM + 'trial-give:2')
SHOTS = [r[len('shot-'):] for _, r in PLAN if r and r.startswith('shot-')]
MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
            'step with its check text, and not version 1 of the key step (session patch: the runner only)')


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
GROUPS = [('brief', ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)], 'buy-brief'),
          ('give-hud', ['give-hud-%d' % n for n in range(1, HUD_PAGES + 1)], 'hud'),
          ('pair-hud', ['pair-hud-%d' % n for n in range(1, HUD_PAGES + 1)], 'hud')]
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
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
        elif base in ('store-facts', 'store-menu-2') and isinstance(f['data'], dict) and (f['data'].get('word') != word or
                                                                                          (base == 'store-menu-2' and f['data'].get('probe') != PROBE)):
            misplaced.append([n, word, 'reply of %s %s' % (str(f['data'].get('probe'))[:20], str(f['data'].get('word'))[:40])])
    line('every reply at the number of its stage (a store reply also by its probe and the word it echoes)', misplaced or 'yes (%d replies)' % len(files),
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
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in ('store-facts', 'store-menu-2') and f['bytes'] >= REPLY_BOUND]
    line("the store probes' replies under their bound (7,000 bytes)", big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'S', 'every one')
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
    head('4. The reads: the sixteen gun cells as they are, the two body panels and their row (N)')
    _, rows = rows_of(files, ['brief-%d' % n for n in range(1, BRIEF_PAGES + 1)])
    by = dict((r.get('p'), r) for r in rows if isinstance(r, dict))
    cells = [by.get('gun-%d' % k) for k in range(1, 17)]
    with_place = [k + 1 for k, c in enumerate(cells) if placed(c)]
    line('buy menu: gun cells with a place and a size', len(with_place), where('brief-1', 'rows'), len(with_place) == 16, 'N', 16)
    ids = [(k + 1, c.get('id')) for k, c in enumerate(cells) if placed(c) and gun_id(c.get('id'))]
    line('buy menu: placed cells with a gun id (a text, not an error text)', len(ids), where('brief-1', 'rows'), len(ids) == 15, 'N', 15)
    line('buy menu: the gun ids all different', len(set(i for _, i in ids)), where('brief-1', 'rows'), len(set(i for _, i in ids)) == len(ids) and len(ids) == 15, 'N', 15)
    empty = [[k + 1, c.get('id'), c.get('name')] for k, c in enumerate(cells) if placed(c) and not gun_id(c.get('id'))]
    line('buy menu: placed cells without a gun id (empty)', empty or 'none', where('brief-1', 'rows'), len(empty) == 1, 'N', 'exactly one')
    info('buy menu: the empty cell\'s name and place [listed]', [[e[0], e[2], (by.get('gun-%d' % e[0]) or {}).get('g', {}).get('px')] for e in empty], where('brief-1', 'rows'))
    info('buy menu: the gun ids by cell [listed]', ids, where('brief-1', 'rows'))
    b1, b2 = by.get('body-1'), by.get('body-2')
    line('buy menu: the two body panels with a place and a size', [placed(b1), placed(b2)], where('brief-1', 'rows'), placed(b1) and placed(b2), 'N', [True, True])
    row_ok = all(isinstance(b, dict) and str(b.get('par') or '').endswith('UMG.HorizontalBox') for b in (b1, b2)) and \
        (b1 or {}).get('index-in-parent') == 0 and (b2 or {}).get('index-in-parent') == 1 and (b1 or {}).get('parent-children') == 2
    line('buy menu: the panels\' row (its class; their indexes; its children)', [(b1 or {}).get('par'), (b1 or {}).get('index-in-parent'), (b2 or {}).get('index-in-parent'),
         (b1 or {}).get('parent-children')], where('brief-1', 'rows'), row_ok, 'N', ['/Script/UMG.HorizontalBox', 0, 1, 2])
    return by


# ---------------------------------------------------------------- M: the menu
def menus(files):
    head('5. The menu opened as planned and on top (M); it is never closed (terms2.md)')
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
    c = at(files, 'place-check')
    # place-check refuses unless the buy menu is the screen in the layer (judged under T3)
    info('the last word, place-check: refused? [listed]', 'MISSING' if c is None else (c.get('refused') or 'not refused: the buy menu was on top'), where('place-check'))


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
def bodies_of(snap):
    return dict((b.get('name'), b) for b in (snap or {}).get('bodies') or [] if isinstance(b, dict))


def verdict(name, predicted, measure):
    try:
        v = measure()
    except Exception as problem:
        v = ('differently', 'the reader could not compare: %s' % problem, None)
    word, why, value = v
    text = {'as': 'as predicted', 'differently': 'differently (%s)' % why, 'failed': 'failed (%s)' % why, 'not': 'not measured (%s)' % why}[word]
    print('   | %s | predicted: %s | measured: %s | %s' % (name, predicted, show(value, 500), text))
    return text


def get(files, role):
    d = at(files, role)
    if d is None:
        return None, ('not', 'no reply of %s' % role, None)
    if d.get('error'):
        return None, ('failed', '%s: %s' % (role, str(d['error'])[:120]), d.get('error'))
    if d.get('refused'):
        return None, ('failed', '%s refused: %s' % (role, str(d['refused'])[:120]), {'choice': d.get('choice'), 'found': d.get('found')})
    return d, None


def t_give(files):
    d, bad = get(files, 'trial-give')
    if bad:
        return bad
    if d.get('give-error'):
        return 'failed', str(d['give-error'])[:120], d.get('give-error')
    tgt, gun = (d.get('target') or {}).get('name'), (d.get('gun') or {}).get('id')
    b, a = bodies_of(d.get('before')), bodies_of(d.get('after'))
    got = (a.get(tgt) or {}).get('slot-1') or []
    value = {'target': tgt, 'valid-at': (d.get('target') or {}).get('valid-at'), 'gun': gun, 'target-slot-1': [(b.get(tgt) or {}).get('slot-1'), got],
             'roles-restored': d.get('roles-restored'), 'money': [(d.get('before') or {}).get('money'), (d.get('after') or {}).get('money')], 'choice': d.get('choice')}
    why = []
    if not gun_id(gun):
        why.append('no gun id chosen')
    if not isinstance(got, list) or gun not in got:
        why.append('the gun is not in the target\'s slot 1')
    held_before = [x for n in NAMES for s in ('slot-1', 'slot-2') for x in ((b.get(n) or {}).get(s) if isinstance((b.get(n) or {}).get(s), list) else [])]
    if gun_id(gun) and gun in held_before:
        why.append('the gun was held by a body before')
    if len(b) != 3 or len(a) != 3:
        why.append('not three bodies before and after')
    others = [n for n in NAMES if n != tgt and (a.get(n) or {}).get('slot-1') != (b.get(n) or {}).get('slot-1')]
    if others:
        why.append('other bodies changed: %s' % others)
    if not num((d.get('before') or {}).get('money')) or (d.get('before') or {}).get('money') != (d.get('after') or {}).get('money'):
        why.append('the money changed or was not read')
    if d.get('roles-restored') is not True:
        why.append('roles not restored')
    if tgt != 'omega':
        why.append('the target is %s, not omega' % tgt)
    if (b.get('omega') or {}).get('in-control') is not False:
        why.append('omega was in control (or not read)')
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def t_pair(files):
    d, bad = get(files, 'trial-pair')
    if bad:
        return bad
    if d.get('purchase-error'):
        return 'failed', str(d['purchase-error'])[:120], d.get('purchase-error')
    p = d.get('pair') or {}
    bf, af = d.get('before') or {}, d.get('after') or {}
    b, a = bodies_of(bf), bodies_of(af)
    g = at(files, 'trial-give') or {}
    given = (g.get('gun') or {}).get('id')
    value = {'pair': [p.get('generalist'), p.get('specialist'), p.get('cost')], 'money': [bf.get('money'), af.get('money')],
             'valid-transactions': [bf.get('valid-transactions'), af.get('valid-transactions')], 'slot-1 after': dict((n, (a.get(n) or {}).get('slot-1')) for n in NAMES),
             'new-buying-errors': d.get('new-buying-errors'), 'last-request': d.get('last-request')}
    why = []
    if not (num(bf.get('money')) and num(af.get('money')) and num(p.get('cost')) and bf['money'] - af['money'] == p['cost']):
        why.append('the money did not fall by the cost')
    held = [x for n in NAMES[:2] for x in ((a.get(n) or {}).get('slot-1') or [])]
    if not gun_id(p.get('generalist')) or not gun_id(p.get('specialist')) or p.get('generalist') not in held or p.get('specialist') not in held:
        why.append('the pair is not in the first two bodies\' slot 1')
    if given in (p.get('generalist'), p.get('specialist')):
        why.append('the pair holds the gun given to omega')
    if (a.get('omega') or {}).get('slot-1') != (b.get('omega') or {}).get('slot-1') or not (b.get('omega') or {}).get('slot-1'):
        why.append('omega\'s guns changed or were not read')
    if gun_id(given) and given not in ((a.get('omega') or {}).get('slot-1') or []):
        why.append('omega no longer holds the given gun')
    if not (num(bf.get('valid-transactions')) and af.get('valid-transactions') == bf['valid-transactions'] + 1):
        why.append('not one more valid transaction')
    if d.get('new-buying-errors') != []:
        why.append('our buying step noted errors (or they were not read)')
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def pair2(x, y):
    return isinstance(x, list) and isinstance(y, list) and len(x) == 2 and len(y) == 2 and all(num(v) for v in x + y) and abs(x[0] - y[0]) <= EPS and abs(x[1] - y[1]) <= EPS


def t_place(files):
    out = {}
    for role in ('place-add', 'place-read', 'place-remove', 'place-check'):
        d, bad = get(files, role)
        if bad:
            return bad
        out[role] = d
    a, r, m, c = out['place-add'], out['place-read'], out['place-remove'], out['place-check']
    aa = a.get('after') or {}
    kids = [x for x in r.get('rows') or [] if isinstance(x, dict) and str(x.get('p', '')).startswith('child-')]
    third = next((x for x in kids if x.get('is') == 'placed'), {})
    value = {'add': [a.get('add-error'), aa.get('children'), aa.get('panel-index'), a.get('layout')],
             'read': [[x.get('is'), (x.get('g') or {}).get('a'), (x.get('g') or {}).get('l')] for x in kids],
             'remove': [m.get('result'), (m.get('after') or {}).get('children'), m.get('let-go')], 'check': [c.get('as-before'), c.get('compared')]}
    why = []
    if a.get('add-error') or aa.get('children') != 3 or aa.get('panel-index') != 2 or aa.get('body-1-index') != 0 or aa.get('body-2-index') != 1 or aa.get('panel-in-the-row') is not True:
        why.append('place-add: the panel not third in the row of three')
    lay = a.get('layout') or {}
    if not all(lay.get(k) is True for k in ('padding', 'size', 'h-align')):
        why.append('place-add: the slot not set as the second panel\'s')
    if r.get('panel-out') is not True or [x.get('is') for x in kids] != ['body-1', 'body-2', 'placed']:
        why.append('place-read: not the two panels and the third, in order')
    if not all(placed(x) and all(v > 0 for v in x['g']['l']) for x in kids) or len(kids) != 3:
        why.append('place-read: a panel without a place or a size')
    mm = m.get('after') or {}
    # RemoveChild's own answer (true, or null when the binding gives nothing) is listed; the row after it is judged
    if m.get('result') not in (True, None) or mm.get('children') != 2 or mm.get('panel-parent') is not None or mm.get('body-1-is-child-0') is not True or \
            mm.get('body-2-is-child-1') is not True or m.get('let-go') is not True:
        why.append('place-remove: the row not as before')
    if c.get('as-before') is not True or c.get('children') != 2 or not c.get('compared') or not all(isinstance(x, list) and x[1] is True for x in c.get('compared')):
        why.append('place-check: not as before')
    # The reader's own comparison (not the probe's word): place-add's reading of before against place-check's rows.
    before = [x for x in a.get('before') or [] if isinstance(x, dict)]
    now = dict((x.get('p'), x) for x in c.get('rows') or [] if isinstance(x, dict))
    differ = []
    for x in before:
        y = now.get(x.get('p'))
        gx, gy = (x.get('g') or {}), ((y or {}).get('g') or {})
        if not y or not pair2(gx.get('a'), gy.get('a')) or not pair2(gx.get('l'), gy.get('l')) or x.get('is') != y.get('is') or \
                x.get('slot') != y.get('slot') or x.get('children') != y.get('children'):
            differ.append(x.get('p'))
    if len(before) != 5 or [x.get('p') for x in before] != ['parent', 'child-0', 'child-1', 'primary-grid', 'main-area'] or \
            [x.get('is') for x in before[1:3]] != ['body-1', 'body-2'] or differ or len(now) != len(before):
        why.append('place-check: the reader\'s own comparison of before and after differs (%s)' % (differ or 'rows'))
    # The third panel's slot as the second panel's (padding, size, horizontal alignment), as read during the trial.
    if len(kids) == 3:
        s1, s2 = kids[1].get('slot') or {}, kids[2].get('slot') or {}
        if s1.get('error') or s2.get('error') or not isinstance(s2.get('padding'), list) or not isinstance(s2.get('size'), list) or [s1.get(k) for k in ('padding', 'size', 'h-align')] != [s2.get(k) for k in ('padding', 'size', 'h-align')]:
            why.append('place-read: the third panel\'s slot not as the second\'s')
    return ('differently', '; '.join(why), value) if why else ('as', '', value)


def trials(files):
    head('8. The trials (T1 give, T2 pair, T3 place): predicted, measured, verdict')
    out = {}
    out['T1'] = verdict('T1 give', 'omega (not in control, valid index 2) gets a primary gun no body held in slot 1; no other body, no money changed; roles restored', lambda: t_give(files))
    out['T2'] = verdict('T2 pair', 'the money falls by the pair\'s cost; the first two valid avatars hold the pair (not the gun given to omega); omega keeps the given gun; '
                        'one more valid transaction; no new error', lambda: t_pair(files))
    out['T3'] = verdict('T3 place', 'a third panel of the panels\' class third in their row, its slot as the second\'s; read with the two, each with a place and a size; '
                        'taken out; the row, the two panels and the grid as before (within 0.5 units)', lambda: t_place(files))
    return out


def for_a_person(files):
    head('9. For a person: the places and sizes during the place trial, the HUD store after the give and the pair (nothing judged)')
    a = at(files, 'place-add') or {}
    for x in a.get('before') or []:
        if isinstance(x, dict):
            print('   | before  %-12s | %-8s | at %s size %s px %s | slot %s' % (x.get('p'), x.get('is') or '', show((x.get('g') or {}).get('a'), 24), show((x.get('g') or {}).get('l'), 24),
                                                                                show((x.get('g') or {}).get('px'), 24), show(x.get('slot'), 90)))
    r = at(files, 'place-read') or {}
    for x in r.get('rows') or []:
        if isinstance(x, dict):
            print('   | during  %-12s | %-8s | at %s size %s px %s | slot %s' % (x.get('p'), x.get('is') or '', show((x.get('g') or {}).get('a'), 24), show((x.get('g') or {}).get('l'), 24),
                                                                                show((x.get('g') or {}).get('px'), 24), show(x.get('slot'), 90)))
    info('viewport during the place trial (size, scale)', r.get('viewport'), where('place-read'))
    for label in ('give-hud', 'pair-hud'):
        _, rows = rows_of(files, ['%s-%d' % (label, n) for n in range(1, HUD_PAGES + 1)])
        bs = next((x for x in rows if x.get('section') == 'buy-store'), None)
        pr = next((x for x in rows if x.get('section') == 'player-row'), None)
        info('%s: the buy store\'s owned ids; the HUD row\'s owned weapon ids' % label, [(bs or {}).get('owned-primary-ids'), (pr or {}).get('owned-weapon-ids')], where(label + '-1', 'rows'))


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
    out = {}
    try:
        out = trials(files)
    except Exception as problem:
        print('   | the trials: not read: %s: %s' % (type(problem).__name__, str(problem)[:160]))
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
    for k in ('T1', 'T2', 'T3'):
        print('%s: %s' % (k, out.get(k, 'not measured (the reader could not read the trials)')))
    print('R: %s' % ('complete' if first is None else 'incomplete: %s %s: %s' % (first[0], NAMES_OF[first[0]], first[1])))
    trials_ok = all(out.get(k) == 'as predicted' for k in ('T1', 'T2', 'T3'))
    if first is None and trials_ok:
        answer = 'pass'
    elif first is not None:
        answer = 'not a pass (R incomplete: %s)' % first[0]
    else:
        k = next(k for k in ('T1', 'T2', 'T3') if out.get(k) != 'as predicted')
        answer = 'not a pass (%s %s)' % (k, out.get(k, 'not measured'))
    print('OUTCOME: %s  %s' % (letter, reason))
    print('ANSWER: %s' % answer)
    return 0 if answer == 'pass' else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
