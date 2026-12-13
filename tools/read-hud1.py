"""Read the result files of the session hud1 (three bodies, stage 16: two spectres on the HUD; the step
mod/candidate/three-body-hud-spectres.js sent as script stages, the facts and new forms of
mod/probe/three-body-hud-facts-2.js, the driver mod/probe/three-body-hud-drive.js). File-only.

usage: read-hud1.py <tag> [--logs DIR]

The session is store4's route (the staged test build v81, the launcher's in-game setup with the travel word) with ONE
range entry, no gate, no leave: F the facts, each alone; N each new engine form alone, then the gate; a picture; I the
install and a colour; B the three bodies in turn by the swap key; S the selection mark with the puck in hand; Z the
removal. Terms: tools/pending/three-body/hud/terms.md.

Prints the route's OUTCOME first (A to D, the stage 2 reader's own decision through the stage 6 reader), then one line
per reading: mark | reading | value | file: field. A line marked !! is missing or wrong; it carries the letter of its
group: E the setup and the route, S the stage list and the replies at their numbers, F the facts, P the tree's pages,
N the new forms, I the pictures, G the guards. A refused engine form is a reading of N, not a mark; a form that left
something behind is a mark. Then the trials T1 install, T2 colour, T3 to T5 the bodies in turn, T6 select, T7 mark-off,
T8 remove: predicted, measured, and one of "as predicted", "differently (...)", "failed (...)" or "not measured (...)".
Then, for a person, the geometry of both entries at every reading.

R: "complete" only when no line of E, S, F, P, N, I or G is marked; otherwise R names the first by its letter in that
order (a reader error, X, last). ANSWER: "pass" only when R is complete and the eight trials went as predicted;
otherwise "not a pass" with the first reason. Exit code 0 only for "pass". The look is judged by the owner only.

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
HUD_CHECK = 'three-body-hud-spectres:1:installed'
HUD_VERSION = 1
AT = {39: KEY_STEP, 40: 'mod/three-body-colours.js', 41: 'runtime/three-body-paint-root.js', 42: 'mod/candidate/three-body-puck-paint.js',
      43: 'mod/candidate/finish-practice-readiness.js'}
SENTENCE = ("The top half of the puck in hand and the light in its middle take the colour of the body the puck will move; "
            "the other half stays the game's green.")
REPLY_BOUND = 7000
# The bodies' marker hue (mod/three-body-colours.js 64, the step's HUE) and the step's dimming (92596, the step's DIM).
HUE = {'alpha': [1, 0.9911, 0.0018], 'beta': [0, 0.557, 1], 'omega': [1, 0.0018, 0]}
DIM = 0.2
TOL = 0.01

HF = 'script:mod/probe/three-body-hud-facts-2.js:'
ST = 'script:mod/candidate/three-body-hud-spectres.js:'
D = 'script:mod/probe/three-body-hud-drive.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
FACTS_BASE, STEP_BASE, DRIVE_BASE = 'three-body-hud-facts-2', 'three-body-hud-spectres', 'three-body-hud-drive'
STEP_NAME = 'three-body-hud-spectres'

TREE_PAGES = 4
FACT_WORDS = ['f-wrapper', 'f-parents'] + ['f-tree-%d' % n for n in range(1, TREE_PAGES + 1)] + ['f-widgets', 'f-bodies']
NEW_WORDS = ['n-owner', 'n-desired', 'n-outer', 'n-portrait-index', 'n-bound', 'n-make', 'n-set', 'n-release', 'n-opacity',
             'n-shadow', 'n-shadow-back', 'n-image', 'n-image-back', 'n-add']
# In control after each swap, as the owner describes the order (alpha, beta, omega, alpha).
TURNS = [('b1', 'beta'), ('b2', 'omega'), ('b3', 'alpha')]


def _shot(label):
    return (S + 'shot-%s:1' % label, 'shot-' + label)


def _plan():
    p = [('threebody', None), (F + ':2', 'facts-first'), ('idle', None), (D + 'fields', 'drive-fields')]
    # ---- F: facts, each alone, read only
    p += [(HF + w, w) for w in FACT_WORDS]
    # ---- N: each new form alone; the two carriers with a picture between the write and its put-back
    for w in NEW_WORDS:
        p.append((HF + w, w))
        if w in ('n-shadow', 'n-image'):
            p.append(_shot(w))
    p += [(HF + 'f-parents', 'parents-after-n'), (HF + 'gate', 'gate'), _shot('before')]
    # ---- I: the install and a colour
    p += [(ST + 'install:2', 'install'), (ST + 'state', 'state-installed'), (D + 'read-install', 'read-install'), _shot('install')]
    p += [(ST + 'colour-shadow', 'colour'), (D + 'read-colour', 'read-colour'), _shot('colour')]
    # ---- B: the three bodies in turn by the swap key
    for label, _body in TURNS:
        p += [(D + 'swap:4', 'swap-' + label), (D + 'state', 'swap-state-' + label), (ST + 'state', 'state-' + label), (D + 'read-' + label, 'read-' + label), _shot(label)]
    # ---- S: the selection mark with the puck in hand
    p += [(D + 'select:4', 'select'), (D + 'state', 'select-state'), (ST + 'state', 'state-select'), (D + 'read-select', 'read-select'), _shot('select')]
    p += [(ST + 'mark-off', 'mark-off'), (D + 'read-mark-off', 'read-mark-off'), _shot('mark-off'), (ST + 'mark-on', 'mark-on')]
    p += [(D + 'put-away:2', 'put-away'), (D + 'state', 'put-away-state')]
    # ---- Z: the removal
    p += [(ST + 'remove:2', 'remove'), (ST + 'state', 'state-removed'), (D + 'tree', 'tree'), _shot('after')]
    p += [(S + 'state', 'shots-end'), ('threebody', None)]
    return p


PLAN = _plan()
STAGES = [s for s, _ in PLAN]
SHOTS = [r[len('shot-'):] for _, r in PLAN if r and r.startswith('shot-')]
MADE_FOR = ('this command was made for a live launcher of git blob e3e344d that names the paint step, the small step and the candidate key '
            'step with its check text, and not version 1 of the key step, and does not name the HUD step (session patch: the runner only)')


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
TREE_ROLES = ['f-tree-%d' % n for n in range(1, TREE_PAGES + 1)]
PAGED = set(NUMBERS[r] for r in TREE_ROLES)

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


def near(a, b, tol=TOL):
    return num(a) and num(b) and abs(a - b) <= tol


def hue_ok(c, body):
    return isinstance(c, list) and len(c) >= 3 and body in HUE and all(near(c[k], HUE[body][k]) for k in range(3))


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
        elif base in (FACTS_BASE, DRIVE_BASE) and (d.get('probe') != base or d.get('word') != word):
            misplaced.append([n, word, 'reply of %s %s' % (str(d.get('probe'))[:24], str(d.get('word'))[:40])])
        elif base == STEP_BASE and (d.get('step') != STEP_NAME or d.get('word') != word or d.get('version') != HUD_VERSION):
            misplaced.append([n, word, 'reply of %s %s version %s' % (str(d.get('step'))[:24], str(d.get('word'))[:40], str(d.get('version'))[:6])])
    line('every reply at the number of its stage (a reply of this build also by its probe or step and the word it echoes)', misplaced or 'yes (%d replies)' % len(files),
         'feel-%s-script-<n>-*.json' % tag, not misplaced, 'S')
    missing = [n for n in sorted(EXPECTED) if n not in PAGED and n not in files]
    line('script stages without a reply (the tree pages: under P)', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'S', 'none')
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
    big = [[n, f['bytes']] for n, f in sorted(files.items()) if EXPECTED.get(n, ('',))[0] in (FACTS_BASE, STEP_BASE, DRIVE_BASE) and f['bytes'] >= REPLY_BOUND]
    line('the replies of this build under their bound (7,000 bytes)', big or 'yes', 'feel-%s-script-<n>-*.json' % tag, not big, 'S', 'every one')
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
    in_setup = [n for n, r in sorted(final.items()) if 'three-body-hud' in r.group(3)]
    line('the HUD step is not among the setup\'s steps (it is sent as script stages)', in_setup or 'not there', 'range-setup-result-%s.txt' % tag, bool(final) and not in_setup, 'E', 'not there')


# ---------------------------------------------------------------- F: the facts
def facts(files):
    head('3. The facts, each alone, read only (F)')
    for w in FACT_WORDS:
        if w in TREE_ROLES:
            continue
        d = at(files, w)
        ok = d is not None and not d.get('error') and not d.get('refused')
        line('%s: replied, not refused' % w, 'MISSING' if d is None else (d.get('refused') or d.get('error') or 'yes'), where(w), ok, 'F', 'yes')
    d = at(files, 'f-wrapper') or {}
    fo = d.get('found') or {}
    line('f-wrapper: one wrapper of the local player, chosen', [fo.get('via'), fo.get('count'), fo.get('owned'), fo.get('chosen')], where('f-wrapper', 'found'),
         fo.get('chosen') is True, 'F', '[via, n, 1, true]')
    lv = (at(files, 'f-parents') or {}).get('levels') or []
    info("f-parents: the wrapper's slot and its parent's class [the attach's case]", [(lv[0] or {}).get('slot') if lv else None, (lv[1] or {}).get('class') if len(lv) > 1 else None],
         where('f-parents', 'levels'))
    info('f-parents: the chain to the top (class, children, own index) [listed]', [[x.get('class'), x.get('children'), x.get('index')] for x in lv if isinstance(x, dict)], where('f-parents', 'levels'))
    w = at(files, 'f-widgets') or {}
    info("f-widgets: the switcher (active index, which widget) and each body widget's body", [(w.get('switcher') or {}).get('active-index'), (w.get('switcher') or {}).get('active-is'),
         [(s or {}).get('body') for s in w.get('status') or []]], where('f-widgets'))
    b = at(files, 'f-bodies') or {}
    info('f-bodies: the list, the maps the wrapper reads, in control, next', [[x.get('id') for x in b.get('list') or []], b.get('viewed-player-map'), b.get('in-control'), b.get('next')],
         where('f-bodies'))


# ---------------------------------------------------------------- P: the tree's pages
def pages(files):
    head("4. The tree's pages: page 1 says how many, every one of them arrived from the same reading, none cut (P)")
    first = at(files, TREE_ROLES[0])
    if first is None:
        line('tree: page 1', 'MISSING', where(TREE_ROLES[0]), False, 'P')
        return
    k = first.get('pages')
    problems = []
    if first.get('refused') or first.get('error'):
        problems.append('refused: %s' % str(first.get('refused') or first.get('error'))[:80])
    if not isinstance(k, int) or k < 1 or k > len(TREE_ROLES):
        problems.append('pages %s, planned %d' % (k, len(TREE_ROLES)))
    else:
        for n, r in enumerate(TREE_ROLES[:k], 1):
            d = at(files, r)
            if d is None:
                problems.append('page %d missing' % n)
                continue
            if d.get('page') != n or d.get('beyond') is not False or d.get('rows-on-page') != len(d.get('rows') or []):
                problems.append('page %d not as labelled' % n)
            if d.get('built-at') != first.get('built-at') or (n > 1 and d.get('rebuilt') is not False):
                problems.append('page %d from another reading' % n)
        for n, r in enumerate(TREE_ROLES[k:], k + 1):
            d = at(files, r)
            if d is None or d.get('beyond') is not True or d.get('rows'):
                problems.append('page %d past the last not empty (or missing)' % n)
        got = sum(len((at(files, r) or {}).get('rows') or []) for r in TREE_ROLES[:k])
        if got != first.get('rows-total') or not got:
            problems.append('rows %d of %s' % (got, first.get('rows-total')))
    if first.get('rows-cut'):
        problems.append('cut at the row limit')
    line('tree: pages (of %d planned), rows' % len(TREE_ROLES), problems or [k, first.get('rows-total')], where(TREE_ROLES[0], 'pages'), not problems, 'P',
         'every page of one reading, nothing cut')


# ---------------------------------------------------------------- N: the new forms
def new_forms(files):
    head('5. The new forms, each alone: replied, nothing left behind; a refusal is a reading (N)')
    out = {}
    for w in NEW_WORDS:
        d = at(files, w)
        if d is None:
            line('%s: the reply' % w, 'MISSING', where(w), False, 'N', 'a reply')
            continue
        if d.get('error') or d.get('refused'):
            line('%s: the reply' % w, d.get('refused') or d.get('error'), where(w), False, 'N', 'tried, not refused')
            continue
        left = d.get('left-behind')
        line('%s: nothing left behind' % w, left if left else 'nothing', where(w, 'left-behind'), left == [], 'N', '[]')
        out[w] = d
    def show_n(w, keys):
        d = out.get(w) or {}
        info('%s [reading]' % w, dict((k, d.get(k)) for k in keys), where(w))
    show_n('n-owner', ['wrapper', 'widget-0'])
    show_n('n-desired', ['wrapper', 'widget-0', 'widget-1'])
    show_n('n-outer', ['top', 'outers'])
    show_n('n-portrait-index', ['portraits'])
    show_n('n-bound', ['bound', 'bound-wrapper'])
    show_n('n-make', ['made', 'make-error', 'class', 'same-class', 'members', 'set-owning-player', 'owning-player'])
    show_n('n-set', ['not-tried', 'call', 'took', 'portrait', 'cleanup', 'unbind', 'after'])
    show_n('n-opacity', ['read', 'dim', 'after-dim', 'back', 'after-back'])
    show_n('n-shadow', ['portraits'])
    show_n('n-image', ['portraits'])
    show_n('n-add', ['parent-class', 'add', 'in-parent', 'set', 'entry-slot', 'desired', 'members', 'set-state', 'took', 'set-portrait', 'remove', 'out-of-parent',
                     'children-as-before', 'portrait-attached-after', 'unbind', 'portrait-bound-after'])
    pa = at(files, 'parents-after-n')
    line('the parent read back after the N words: replied', 'MISSING' if pa is None else (pa.get('refused') or pa.get('error') or 'yes'), where('parents-after-n'),
         pa is not None and not pa.get('error') and not pa.get('refused'), 'N', 'yes')
    before = ((at(files, 'f-parents') or {}).get('siblings')) or []
    after = ((pa or {}).get('siblings')) or []
    line("the parent's children after the N words as before them", 'the same (%d)' % len(after) if before == after and before else [len(before), len(after)],
         where('parents-after-n', 'siblings'), bool(before) and before == after, 'N', 'the same')
    g = at(files, 'gate')
    gate = (g or {}).get('gate') or {}
    line('the gate: replied', 'MISSING' if g is None else (g.get('refused') or g.get('error') or 'yes'), where('gate'), g is not None and not g.get('error') and not g.get('refused'), 'N', 'yes')
    info('the gate [the rule of part I]', [gate.get('ok'), gate.get('why'), gate.get('carriers'), gate.get('parent')], where('gate', 'gate'))
    return gate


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
    ('before the session: the live launcher does not name the HUD step', r'^\s*\S+ (!!!!! )?the live launcher (does not name|NAMES) the HUD step',
     'the live launcher does not name the HUD step'),
    ("before the session: the HUD step's blob", r'^\s*\S+ (!!!!! )?the HUD step is (git blob|NOT git blob)', 'the HUD step is git blob'),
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
    ("after the session: the HUD step's blob", r'after the session the HUD step is (git blob|NOT git blob)', 'after the session the HUD step is git blob'),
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


# ---------------------------------------------------------------- T: the trials
def pair_of(d):
    """From a driver read: (in control, selected, the game's page body, the entry's body, entry x, game x, entry opacity, game opacities, attached)."""
    st = (d or {}).get('step') or {}
    ge = (d or {}).get('geometry') or {}
    e, g = st.get('entry') or {}, st.get('game') or {}
    x = lambda k: ((ge.get(k) or {}).get('px') or [None])[0]
    return {'control': (d or {}).get('in-control'), 'selected': (d or {}).get('selected'), 'page': st.get('page'), 'entry': e.get('body'), 'ex': x('entry'), 'gx': x('wrapper'),
            'eo': e.get('opacity'), 'go': g.get('opacity'), 'go0': g.get('opacity-before'), 'attached': st.get('attached'), 'why': st.get('attach-why'),
            'ecol': e.get('colour'), 'gcol': g.get('colour'), 'gbodies': g.get('bodies'), 'errors': st.get('errors')}


def judge_pair(p, control_wanted):
    """The problems of one read against the rule (H2, H3, H5)."""
    why = []
    if p['attached'] is not True:
        return ['not attached: %s' % show(p['why'], 100)]
    if control_wanted and p['control'] != control_wanted:
        why.append('in control %s, wanted %s' % (p['control'], control_wanted))
    shown = [p['page'], p['entry']]
    waiting = [b for b in NAMES if b != p['control']]
    if sorted(x for x in shown if x) != waiting:
        why.append('shown %s, waiting %s' % (shown, waiting))
    if p['control'] in shown:
        why.append('the body in control shown')
    if num(p['ex']) and num(p['gx']) and p['page'] in NAMES and p['entry'] in NAMES:
        left_first = NAMES.index(p['entry']) < NAMES.index(p['page'])
        if (p['ex'] < p['gx']) != left_first:
            why.append('order on screen: entry x %s, game x %s' % (p['ex'], p['gx']))
    else:
        why.append('no geometry to order them (%s, %s)' % (p['ex'], p['gx']))
    sel = p['selected']
    go = p['go'] if isinstance(p['go'], list) else []
    go0 = p['go0'] if isinstance(p['go0'], list) else []
    if sel == p['entry'] and sel != p['page']:
        if not (near(p['eo'], 1) and len(go) == 2 and all(near(v, DIM) for v in go)):
            why.append('mark: the entry selected but opacities %s / %s' % (p['eo'], go))
    elif sel == p['page']:
        if not (near(p['eo'], DIM) and len(go) == 2 and len(go0) == 2 and all(near(a, b) for a, b in zip(go, go0))):
            why.append('mark: the game\'s body selected but opacities %s / %s' % (p['eo'], go))
    if p['errors']:
        why.append('step errors %s' % show(p['errors'], 100))
    return why


def trials(files, gate):
    head('8. The trials')
    out = {}
    closed = gate.get('ok') is not True

    def done(k, predicted, measured, problems, missing=None):
        if missing:
            v = 'not measured (%s)' % missing
        elif problems:
            v = 'differently (%s)' % '; '.join(problems)[:300]
        else:
            v = 'as predicted'
        out[k] = v
        print('   | %s | predicted: %s | measured: %s | %s' % (k, predicted, show(measured, 300), v))
    gate_why = 'the gate closed: %s' % show(gate.get('why') or 'no gate reply', 160)
    ins = at(files, 'install')
    r1 = at(files, 'read-install')
    p1 = pair_of(r1)
    if closed:
        done('T1', 'installed, attached, omega beside beta', [ins and ins.get('gated'), ins and ins.get('why')], [], gate_why)
    elif ins is None or r1 is None:
        done('T1', 'installed, attached, omega beside beta', None, [], 'no reply')
    else:
        pr = []
        if ins.get('installed') is not True or ins.get('attached') is not True:
            pr.append('install %s attached %s: %s' % (ins.get('installed'), ins.get('attached'), show(((ins.get('state') or {}).get('attach-why')), 120)))
        pr += judge_pair(p1, 'alpha')
        if p1['entry'] != 'omega':
            pr.append('the entry shows %s' % p1['entry'])
        par = ((r1.get('step') or {}).get('parent') or {})
        if par.get('kind') not in ('hbox', 'overlay', 'canvas') or not isinstance(par.get('entry-index'), int) or par.get('entry-index') < 0:
            pr.append('the entry not in the wrapper\'s parent (%s)' % show(par, 100))
        done('T1', 'installed, attached, omega beside beta', [p1['control'], p1['page'], p1['entry'], p1['ex'], p1['gx'], par.get('kind')], pr)
    c = at(files, 'colour')
    rc = at(files, 'read-colour')
    if closed:
        done('T2', 'colour-shadow accepted, each entry its body\'s hue', None, [], gate_why)
    elif 'shadow' not in (gate.get('carriers') or []):
        done('T2', 'colour-shadow accepted, each entry its body\'s hue', (c or {}).get('refused'), [], 'the carrier shadow was not accepted alone in N')
    elif c is None or rc is None:
        done('T2', 'colour-shadow accepted, each entry its body\'s hue', None, [], 'no reply')
    else:
        pc = pair_of(rc)
        pr = []
        if ((c.get('result') or {}).get('outcome')) != 'carrier':
            pr.append('the word: %s' % show(c.get('result') or c.get('refused'), 120))
        if not hue_ok(pc['ecol'], pc['entry']):
            pr.append('the entry %s colour %s' % (pc['entry'], pc['ecol']))
        gb, gc = pc['gbodies'] or [], pc['gcol'] or []
        for b, col in zip(gb, gc):
            if b in NAMES and not hue_ok(col, b):
                pr.append('the game\'s %s colour %s' % (b, col))
        done('T2', 'colour-shadow accepted, each entry its body\'s hue', [pc['entry'], pc['ecol'], gb, gc], pr)
    for k, (label, body) in zip(('T3', 'T4', 'T5'), TURNS):
        sw = at(files, 'swap-state-' + label) or {}
        seq = (sw.get('sequences') or [{}])[-1] if sw.get('sequences') else {}
        rd = at(files, 'read-' + label)
        pb = pair_of(rd)
        wanted = '%s in control; the other two shown in order; the mark on the selected' % body
        if closed:
            done(k, wanted, [seq.get('findings'), pb['control']], [], gate_why)
            continue
        if rd is None:
            done(k, wanted, None, [], 'no reply')
            continue
        pr = []
        if seq.get('name') != 'swap' or seq.get('done') is not True or seq.get('why') != 'done':
            pr.append('the swap: %s' % show([seq.get('name'), seq.get('done'), seq.get('why')], 80))
        pr += judge_pair(pb, body)
        done(k, wanted, [pb['control'], pb['page'], pb['entry'], pb['ex'], pb['gx'], pb['selected'], pb['eo'], pb['go']], pr)
    ss = at(files, 'select-state') or {}
    seq = (ss.get('sequences') or [{}])[-1] if ss.get('sequences') else {}
    fi = seq.get('findings') or {}
    rs = at(files, 'read-select')
    ps_ = pair_of(rs)
    if closed:
        done('T6', 'puck in hand, the selection changed, the mark moved', fi, [], gate_why)
    elif rs is None:
        done('T6', 'puck in hand, the selection changed, the mark moved', None, [], 'no reply')
    else:
        pr = []
        if seq.get('name') != 'select' or seq.get('why') != 'done':
            pr.append('the sequence: %s' % show([seq.get('name'), seq.get('why')], 80))
        if fi.get('puck-in-hand') is not True:
            pr.append('no puck in hand')
        if not fi.get('selected-with-puck') or fi.get('selected-with-puck') == fi.get('selected-after'):
            pr.append('the selection did not change (%s, %s)' % (fi.get('selected-with-puck'), fi.get('selected-after')))
        if ps_['selected'] != fi.get('selected-after'):
            pr.append('read selection %s' % ps_['selected'])
        pr += judge_pair(ps_, None)
        done('T6', 'puck in hand, the selection changed, the mark moved', [fi.get('selected-with-puck'), fi.get('selected-after'), ps_['eo'], ps_['go']], pr)
    mo = at(files, 'read-mark-off')
    pm = pair_of(mo)
    if closed:
        done('T7', 'every opacity back', None, [], gate_why)
    elif mo is None:
        done('T7', 'every opacity back', None, [], 'no reply')
    else:
        pr = []
        go, go0 = pm['go'] or [], pm['go0'] or []
        if not near(pm['eo'], 1):
            pr.append('the entry at %s' % pm['eo'])
        if len(go) != 2 or len(go0) != 2 or not all(near(a, b) for a, b in zip(go, go0)):
            pr.append('the game\'s at %s, before %s' % (go, go0))
        done('T7', 'every opacity back', [pm['eo'], go, go0], pr)
    rm = at(files, 'remove')
    tr = at(files, 'tree')
    if closed:
        done('T8', 'removed, nothing left', None, [], gate_why)
    elif rm is None or tr is None:
        done('T8', 'removed, nothing left', None, [], 'no reply')
    else:
        pr = []
        res = rm.get('result') or {}
        if rm.get('removed') is not True or res.get('left-behind') != []:
            pr.append('remove %s, left %s' % (rm.get('removed'), show(res.get('left-behind'), 160)))
        kids = ((tr.get('parent') or {}).get('children')) or []
        before = ((at(files, 'f-parents') or {}).get('siblings')) or []
        if len(kids) != len(before) or [x.get('class') for x in kids] != [x.get('class') for x in before]:
            pr.append('the parent\'s children %s, before %s' % ([x.get('class') for x in kids], [x.get('class') for x in before]))
        stray = [x for x in tr.get('instances') or [] if x.get('parent-is-wrappers-parent') is True or x.get('portrait-attached') is True and not x.get('game')]
        if stray:
            pr.append('instances left %s' % show(stray, 160))
        go = ((tr.get('game') or {}).get('opacity')) or []
        go0 = pair_of(r1)['go0'] or []
        if len(go) != 2 or not all(near(a, b, 0.05) for a, b in zip(go, go0)):
            pr.append('the game\'s opacity %s, before %s' % (go, go0))
        done('T8', 'removed, nothing left', [rm.get('removed'), res.get('left-behind'), len(kids), go], pr)
    return out


def for_a_person(files):
    head('9. For a person: the two entries at every reading (body, x and y on screen, size, opacity), nothing judged')
    for role in ['read-install', 'read-colour'] + ['read-' + l for l, _b in TURNS] + ['read-select', 'read-mark-off']:
        d = at(files, role)
        if d is None:
            continue
        st = d.get('step') or {}
        ge = d.get('geometry') or {}
        info(role, {'control': d.get('in-control'), 'selected': d.get('selected'), 'page': st.get('page'), 'entry': (st.get('entry') or {}).get('body'),
                    'wrapper': ge.get('wrapper'), 'entry-geo': ge.get('entry'), 'side': (st.get('entry') or {}).get('side')}, where(role))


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


ORDER = 'ESFPNIG'
NAMES_OF = {'E': 'the setup and the route', 'S': 'the stage list and the replies', 'F': 'the facts', 'P': 'the pages', 'N': 'the new forms',
            'I': 'the pictures', 'G': 'the guards', 'X': 'the reader itself'}
TRIALS = ['T%d' % k for k in range(1, 9)]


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
    holder = {'text': [], 'gate': {}}
    sections = [('numbering', lambda: holder.__setitem__('text', numbering(logs, tag, files))),
                ('setup', lambda: setup(logs, tag, launcher, letter)),
                ('facts', lambda: facts(files)),
                ('pages', lambda: pages(files)),
                ('new forms', lambda: holder.__setitem__('gate', new_forms(files))),
                ('pictures', lambda: pictures(files, logs, tag)),
                ('guards', lambda: guards(logs, tag, holder['text']))]
    for name, section in sections:
        try:
            section()
        except Exception as problem:
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    out = {}
    try:
        out = trials(files, holder['gate'] or {})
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
    for k in TRIALS:
        print('%s: %s' % (k, out.get(k, 'not measured (the reader could not read the trials)')))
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
