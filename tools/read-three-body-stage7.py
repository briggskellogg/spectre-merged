"""Read the result files of the three-body stage 7 session (tag threebody7: the puck's textures). File-only.

usage: read-three-body-stage7.py <tag> [--logs DIR] [--pictures DIR]

Stage 7 is stage 6's route (the staged test build v81, the launcher's in-game setup with the travel word, two range
entries; the live launcher installs mod/three-body-puck-key.js and mod/three-body-colours.js itself) with stage 3's
session-runner.patch (the runner only). The probe mod/probe/three-body-puck-textures.js reads the puck's materials,
has the engine write the puck's textures out as picture files under runtime/puck-textures/original/, shows the
exported pictures crosswise on the puck in hand (apply-swap) and puts the game's materials back (restore).
Terms: tools/pending/three-body/stage7/terms.md.

Prints the OUTCOME of the route first and last (A to D, the stage 2 reader's own decision through the stage 6 reader,
with 42 setup steps), then one line per reading: mark | reading | value | file: field. A line marked !! is a reading
the terms need that is missing or wrong. Before the last OUTCOME line it prints the ANSWER: Y (the textures were read,
written, shown and put back), or one letter per failing group in this order: S setup, R read, E export (the files),
W the way back (the swap), B back to the game's (the restore), X anything else; '-' when the outcome is not A.
Exit code 0 only for Y with no line marked !!.

The picture files are checked by their first bytes, their size in bytes, the PNG header (width, height, bit depth,
colour type) and whether the alpha channel varies (a yes or no, read from the file); nothing of a picture is printed,
copied or kept.

Two plans. The tags threebody7 and threebody7b ran with PLAN and are read as above (their output is kept byte for
byte). Every other tag (the third try threebody7c, run-stage7c.cmd) is read with PLAN2: full-size, export-early,
export, full-size-off and apply-same before the swap (terms.md, "After threebody7b"). For PLAN2 the answer letters are
S R E M W B X in that order: M when a file the export wrote into runtime/puck-textures/original/ does not read as at its
own size (factor 1) by file_magnification() of tools/check-puck-textures.py (about 4 seconds a file). The full-size
reply and the early files under original-early/ are printed with no letter; full-size-off must say all-back true
(else X); apply-same must show each slot the picture of its own colour texture at the texture's size (else W); four
screen pictures are asked (else X).
"""
import glob
import importlib.util
import json
import os
import re
import struct
import sys
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
COLOUR = 'Base Color + Linework'
STEPS = 42

P = 'script:mod/probe/three-body-puck-textures.js:'
S = 'script:mod/probe/screen-shot.js:'
F = 'script:mod/probe/three-body-facts.js:read'
KW = 'script:mod/probe/three-body-key-walk.js:'
CR = 'script:mod/probe/three-body-colour-read.js:'
PLAN = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
        (P + 'routines', 'routines'), (P + 'take-out:3', 'take-out'), (P + 'read', 'read'), (P + 'page-2', 'read-page-2'),
        (S + 'shot-puck-original:1', 'shot-original'), (P + 'export:2', 'export'),
        (P + 'apply-swap:2', 'swap'), (S + 'shot-puck-swapped:1', 'shot-swapped'), (P + 'state', 'state-swapped'),
        (P + 'restore:2', 'restore'), (S + 'shot-puck-restored:1', 'shot-restored'), (P + 'state', 'state-restored'),
        (S + 'state', 'shots'), (P + 'put-away:2', 'put-away'), (P + 'watch', 'watch'), ('gate', None), ('idle', None),
        (P + 'watched', 'watched'), (P + 'page-2', 'watched-page-2'), (P + 'state', 'state-after-gate'), (P + 'dispose', 'dispose-1'),
        (F, 'facts-after-gate'), (KW + 'state', 'key-after-gate'), (CR + 'state', 'colours-after-gate'),
        ('threebody', None), ('leave', None), ('reenter', None),
        (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'),
        (P + 'read', 'read-2'), (P + 'page-2', 'read-2-page-2'), (P + 'dispose', 'dispose-2'),
        ('threebody', None), ('leave', None)]
STAGES = [s for s, _ in PLAN]
# The third try (threebody7c and every later tag; terms.md, "After threebody7b"): before the export the probe asks the
# engine to hold the textures at their full size (full-size), writes an early copy into original-early (export-early),
# then the export as before, puts back what full-size set (full-size-off) and shows each slot its own exported picture
# (apply-same) with a picture of the screen; from apply-swap on the list of PLAN, renumbered.
PLAN2 = [('threebody', None), (F + ':2', 'facts-first'), (KW + 'state', 'key-state-1'), (CR + 'state', 'colours-state-1'),
         (P + 'routines', 'routines'), (P + 'take-out:3', 'take-out'), (P + 'read', 'read'), (P + 'page-2', 'read-page-2'),
         (S + 'shot-puck-original:1', 'shot-original'), (P + 'full-size:8', 'full-size'), (P + 'export-early:6', 'export-early'),
         (P + 'export:2', 'export'), (P + 'full-size-off:2', 'full-size-off'), (P + 'apply-same:2', 'same'), (S + 'shot-puck-same:1', 'shot-same'),
         (P + 'apply-swap:2', 'swap'), (S + 'shot-puck-swapped:1', 'shot-swapped'), (P + 'state', 'state-swapped'),
         (P + 'restore:2', 'restore'), (S + 'shot-puck-restored:1', 'shot-restored'), (P + 'state', 'state-restored'),
         (S + 'state', 'shots'), (P + 'put-away:2', 'put-away'), (P + 'watch', 'watch'), ('gate', None), ('idle', None),
         (P + 'watched', 'watched'), (P + 'page-2', 'watched-page-2'), (P + 'state', 'state-after-gate'), (P + 'dispose', 'dispose-1'),
         (F, 'facts-after-gate'), (KW + 'state', 'key-after-gate'), (CR + 'state', 'colours-after-gate'),
         ('threebody', None), ('leave', None), ('reenter', None),
         (F, 'facts-entry-2'), (KW + 'state', 'key-state-2'), (CR + 'state', 'colours-state-2'),
         (P + 'read', 'read-2'), (P + 'page-2', 'read-2-page-2'), (P + 'dispose', 'dispose-2'),
         ('threebody', None), ('leave', None)]
STAGES2 = [s for s, _ in PLAN2]
# The tags that ran with the first plan; their readings stay as they were.
FIRST_PLAN_TAGS = ('threebody7', 'threebody7b')
SHOTS = ['puck-original', 'puck-swapped', 'puck-restored']
SHOTS2 = ['puck-original', 'puck-same', 'puck-swapped', 'puck-restored']
SECOND = [False]


def _numbers(plan=None):
    """role -> script stage number, and number -> (probe file base name, word), as the runner numbers and names them."""
    roles, names, n = {}, {}, 0
    for stage, role in (PLAN if plan is None else plan):
        if not stage.startswith('script:'):
            continue
        n += 1
        parts = stage.split(':')
        names[n] = (os.path.splitext(os.path.basename(parts[1]))[0], parts[2] if len(parts) > 2 else '')
        roles[role] = n
    return roles, names


NUMBERS, EXPECTED = _numbers()
NUMBERS2, EXPECTED2 = _numbers(PLAN2)


def use_plan(tag):
    """The first plan for the tags that ran with it, PLAN2 for every other tag. Returns True for PLAN2."""
    global PLAN, STAGES, NUMBERS, EXPECTED
    if tag in FIRST_PLAN_TAGS:
        return False
    PLAN, STAGES, NUMBERS, EXPECTED = PLAN2, STAGES2, NUMBERS2, EXPECTED2
    SECOND[0] = True
    return True


FAILS = set()
MARKED = [0]
COUNTS = {'ok': 0, 'marked': 0}


def show(v, limit=220):
    try:
        s = json.dumps(v, ensure_ascii=True)
    except (TypeError, ValueError):
        s = repr(v)
    return s if len(s) <= limit else s[:limit] + '...'


def line(reading, value, where, ok=True, letter=None, wanted=None):
    mark = '  ' if ok else '!!'
    if not ok:
        MARKED[0] += 1
        if letter:
            FAILS.add(letter)
    print('%s | %s | %s | %s%s' % (mark, reading, show(value), where, '' if ok or wanted is None else '  (wanted: %s)' % wanted))


def head(text):
    print()
    print('== ' + text)


# ---------------------------------------------------------------- the replies
def replies(logs, tag):
    out = {}
    pattern = re.compile(r'feel-%s-script-(\d+)-(.+)\.json$' % re.escape(tag))
    for p in glob.glob(os.path.join(logs, 'feel-%s-script-*.json' % tag)):
        h = pattern.search(os.path.basename(p))
        if not h:
            continue
        try:
            with open(p, encoding='utf-8-sig') as handle:
                data = json.load(handle)
        except (OSError, ValueError) as problem:
            data = {'error': 'ERROR: not readable as JSON: %s' % problem}
        out[int(h.group(1))] = {'name': os.path.basename(p), 'base-word': h.group(2), 'data': data}
    return out


def at(files, role):
    f = files.get(NUMBERS[role])
    return f['data'] if f and isinstance(f['data'], dict) else None


def where(role, field=''):
    n = NUMBERS[role]
    base, word = EXPECTED[n]
    return 'feel-<tag>-script-%d-%s%s.json%s' % (n, base, ('-' + word) if word else '', (': ' + field) if field else '')


def numbering(logs, tag, files):
    head("1. The session's stage list and the replies at their numbers")
    text = read_lines(os.path.join(logs, 'hands-off-%s.txt' % tag))
    found = [l for l in text if re.search(r'session \S+ starting: .*stages ', l)]
    plain = [s.strip() for s in found[-1].split(' stages ', 1)[1].split(';', 1)[0].split(', ')] if found else None
    name = 'PLAN2' if SECOND[0] else 'PLAN'
    line('the whole stage list', 'as ' + name if plain == STAGES else (plain[:6] if plain else 'MISSING'), 'hands-off-%s.txt' % tag,
         plain == STAGES, 'X', 'the list of %s, in order (%d stages)' % (name, len(STAGES)))
    misplaced = []
    for n, f in sorted(files.items()):
        base, word = EXPECTED.get(n, (None, None))
        name = None if base is None else (base + ('-' + word if word else ''))
        if name != f['base-word']:
            misplaced.append([n, name, f['base-word']])
    line('every reply at the number of its stage', misplaced or 'yes (%d replies)' % len(files), 'feel-%s-script-<n>-*.json' % tag, not misplaced, 'X')
    missing = [n for n in sorted(EXPECTED) if n not in files]
    line('script stages without a reply', missing or 'none', 'feel-%s-script-<n>-*.json' % tag, not missing, 'X', 'none')
    errors = [[n, f['data'].get('error')] for n, f in sorted(files.items()) if isinstance(f['data'], dict) and f['data'].get('error')]
    notobj = [n for n, f in sorted(files.items()) if not isinstance(f['data'], dict)]
    line('replies with an error field or not an object', errors + notobj or 'none', 'feel-%s-script-<n>-*.json' % tag, not errors and not notobj, 'X', 'none')


def read_lines(p):
    try:
        with open(p, encoding='utf-8-sig', errors='replace') as handle:
            return handle.read().splitlines()
    except OSError:
        return []


# ---------------------------------------------------------------- the steps' state at each entry
def states(files):
    head('2b. The two steps as the setup left them (key-walk and colour-read state words)')
    for e in (1, 2):
        k, c = at(files, 'key-state-%d' % e), at(files, 'colours-state-%d' % e)
        step = k.get('step') if k else None
        v = [step.get(x) for x in ('installed', 'active', 'world-current')] if isinstance(step, dict) else 'MISSING'
        line('entry %d: puck key installed, active, world-current' % e, v, where('key-state-%d' % e, 'step'), v == [True, True, True], 'S', '[true, true, true]')
        st = c.get('state') if c else None
        v = [st.get('installed'), st.get('active'), st.get('version')] if isinstance(st, dict) else 'MISSING'
        line('entry %d: colour step installed, active, version' % e, v, where('colours-state-%d' % e, 'state'), v == [True, True, 2], 'S', '[true, true, 2]')


# ---------------------------------------------------------------- 3. the read
def materials_of(files, role, page_role):
    mats = {}
    for r in (role, page_role):
        d = at(files, r)
        if d and isinstance(d.get('materials'), dict):
            mats.update(d['materials'])
    return mats


def colour_of(mats, path, depth=0):
    """The texture a material shows under the colour parameter: its own entry, else its parent's (from the read)."""
    d = mats.get(path)
    if not isinstance(d, dict) or depth > 10:
        return None
    for t in d.get('textures') or []:
        if isinstance(t, list) and t and t[0] == COLOUR:
            return t[1]
    return colour_of(mats, d.get('parent'), depth + 1) if d.get('parent') else None


def short(p):
    return None if p is None else str(p).split('.')[-1].split(':')[-1]


def read_section(files):
    head('3. The read: the puck in hand, its slots, the material chain and its parameter entries')
    d = at(files, 'read')
    if d is None:
        line('the read', 'MISSING', where('read'), False, 'R')
        return None
    hand = (d.get('subjects') or {}).get('hand') or {}
    line('puck in hand, throw state', [hand.get('in-hand'), hand.get('throw-state')], where('read', 'subjects.hand'),
         hand.get('in-hand') is True, 'R', '[true, "Targeting"]')
    mats = materials_of(files, 'read', 'read-page-2')
    line('pages of the read (all read)', [d.get('pages') or 1, 'page 2 read' if at(files, 'read-page-2') else 'no page 2'], where('read', 'pages'),
         (d.get('pages') or 1) <= 2, 'X', 'at most 2 pages (the session asks for page 2 only)')
    slots = []
    for mesh in hand.get('meshes') or []:
        line('mesh', [mesh.get('component'), mesh.get('mesh-asset'), mesh.get('slot-count'), mesh.get('slot-names')], where('read', 'subjects.hand.meshes'))
        for i, path in enumerate(mesh.get('slots') or []):
            chain, x = [], path
            while x and len(chain) < 8:
                m = mats.get(x) or {}
                chain.append([short(x), m.get('class')])
                x = m.get('parent')
            tex = colour_of(mats, path)
            slots.append({'slot': i, 'material': path, 'colour': tex})
            line('slot %d: chain (name, class), colour texture' % i, [chain, short(tex)], where('read', 'materials'))
    for path, m in sorted(mats.items()):
        if not isinstance(m, dict):
            continue
        line('material %s: scalars, vectors' % short(path), [len(m.get('scalars') or []), len(m.get('vectors') or [])], where('read', 'materials'))
        for t in m.get('textures') or []:
            line('  texture parameter (name, texture, width, height, sRGB)', [t[0], short(t[1])] + list(t[2:]) if isinstance(t, list) else t, where('read', 'materials'))
    names = sorted(set(t[0] for m in mats.values() if isinstance(m, dict) for t in (m.get('textures') or []) if isinstance(t, list)))
    line('texture parameter names read', names or 'none', where('read', 'materials'), COLOUR in names, 'R', '"%s" among them' % COLOUR)
    line('slots with a colour texture', len([s for s in slots if s['colour']]), where('read', 'materials'),
         len([s for s in slots if s['colour']]) >= 2, 'R', 'two (the two shell halves)')
    textures = d.get('textures') or []
    line('textures known to the probe', [[t.get('name'), t.get('width'), t.get('height'), t.get('srgb')] for t in textures], where('read', 'textures'), bool(textures), 'R')
    return {'slots': slots, 'textures': {t.get('name'): t for t in textures if isinstance(t, dict)}}


# ---------------------------------------------------------------- 4. the export and the files
MAGIC = [(b'\x89PNG\r\n\x1a\n', 'png'), (b'#?RADIANCE', 'hdr'), (b'#?RGBE', 'hdr'), (b'\x76\x2f\x31\x01', 'exr'), (b'BM', 'bmp'), (b'\xff\xd8\xff', 'jpeg')]


def kind_of(first):
    for magic, k in MAGIC:
        if first.startswith(magic):
            return k
    return 'not a picture by its first bytes'


def png_header(data):
    """(width, height, bit depth, colour type, interlace) from IHDR, and the joined IDAT bytes."""
    pos, ihdr, idat = 8, None, []
    while pos + 8 <= len(data):
        length = struct.unpack('>I', data[pos:pos + 4])[0]
        kind = data[pos + 4:pos + 8]
        body = data[pos + 8:pos + 8 + length]
        pos += 12 + length
        if kind == b'IHDR' and len(body) >= 13:
            ihdr = struct.unpack('>IIBBBBB', body[:13])
        elif kind == b'IDAT':
            idat.append(body)
        elif kind == b'IEND':
            break
    return ihdr, b''.join(idat)


def alpha_varies(ihdr, idat):
    """True if the alpha channel of an 8-bit RGBA, non-interlaced PNG holds more than one value; None if not read.
    Only the alpha bytes are reconstructed (each PNG filter works per channel); no value is kept or printed."""
    w, h, depth, ctype, _, _, inter = ihdr
    if depth != 8 or ctype != 6 or inter != 0:
        return None
    raw = zlib.decompress(idat)
    stride = w * 4
    if len(raw) < h * (stride + 1):
        return None
    prev = bytearray(w)
    low, high = 255, 0
    for y in range(h):
        row = raw[y * (stride + 1):(y + 1) * (stride + 1)]
        f = row[0]
        cur = bytearray(w)
        for x in range(w):
            v = row[1 + x * 4 + 3]
            a = cur[x - 1] if x else 0
            b = prev[x]
            c = prev[x - 1] if x else 0
            if f == 1:
                v = (v + a) & 255
            elif f == 2:
                v = (v + b) & 255
            elif f == 3:
                v = (v + ((a + b) >> 1)) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                v = (v + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
            cur[x] = v
        low, high = min(low, min(cur)), max(high, max(cur))
        prev = cur
    return low != high


def picture_row(p):
    size = os.path.getsize(p)
    with open(p, 'rb') as handle:
        data = handle.read()
    k = kind_of(data[:16])
    row = {'bytes': size, 'kind': k}
    if k == 'png':
        ihdr, idat = png_header(data)
        if ihdr:
            row.update({'width': ihdr[0], 'height': ihdr[1], 'bit-depth': ihdr[2], 'colour-type': ihdr[3]})
            try:
                row['alpha-varies'] = alpha_varies(ihdr, idat)
            except (zlib.error, IndexError, ValueError) as problem:
                row['alpha-varies'] = 'ERROR: %s' % problem
    return row


def export_section(files, logs, tag, pictures, known):
    head('4. The export: what the engine said, and the files under runtime/puck-textures/original/ (sizes, never contents)')
    d = at(files, 'export')
    if d is None:
        line('the export', 'MISSING', where('export'), False, 'E')
        return
    if d.get('missing'):
        line('the export refused: missing', d.get('missing'), where('export', 'missing'), False, 'E', 'nothing missing')
        return
    line('format source', d.get('format-source'), where('export', 'format-source'))
    start = os.path.join(logs, '%s-settings-before.txt' % tag)
    since = os.path.getmtime(start) if os.path.exists(start) else None
    line('the time mark of the start', 'found' if since else 'MISSING', '%s-settings-before.txt' % tag, since is not None, 'X')
    rows = d.get('files') or []
    expected = set(known or [])
    for r in rows:
        name = r.get('texture')
        line('export of %s: steps, return' % name, [r.get('steps'), r.get('export-return'), r.get('format'), r.get('skipped')], where('export', 'files'),
             (r.get('steps') or {}).get('export') is True, 'E', 'every step true')
        if r.get('seen') is not None:
            # version 3 of the probe: what the texture's read-only fields read at the moment of the draw (no letter)
            line('export of %s: at the draw: cached bias, loading pending, cinematic in use, held until' % name, r.get('seen'), where('export', 'files'))
        if not r.get('file'):
            continue
        p = os.path.join(pictures, r['file'])
        if not os.path.exists(p):
            line('file %s' % r['file'], 'MISSING', 'runtime/puck-textures/original/', False, 'E', 'there')
            continue
        info = picture_row(p)
        fresh = since is not None and os.path.getmtime(p) > since
        info['written-in-this-session'] = fresh
        size_ok = info.get('width') == r.get('width') and info.get('height') == r.get('height')
        ok = info['kind'] == 'png' and fresh and size_ok and info['bytes'] > 0
        line('file %s' % r['file'], info, 'runtime/puck-textures/original/', ok, 'E',
             'a PNG written in this session, of the texture\'s own size (%sx%s)' % (r.get('width'), r.get('height')))
        if info.get('kind') == 'png' and info.get('colour-type') != 6:
            line('file %s: colour and alpha in one file' % r['file'], 'no: colour type %s (alpha not kept)' % info.get('colour-type'),
                 'runtime/puck-textures/original/', False, 'E', 'colour type 6 (RGBA)')
    written = set(r.get('texture') for r in rows if (r.get('steps') or {}).get('export') is True)
    line('textures the read knows that were not written', sorted(expected - written) or 'none', where('export', 'files'), not (expected - written), 'E', 'none')
    others = sorted(os.path.basename(x) for x in glob.glob(os.path.join(pictures, '*')) if os.path.basename(x) not in set(r.get('file') for r in rows))
    line('other files in the folder (names only)', others or 'none', 'runtime/puck-textures/original/')


# ---------------------------------------------------------------- 5. the way back, and back to the game's
def swap_section(files, read):
    head('5. apply-swap: the exported pictures loaded and shown crosswise on the puck in hand')
    d = at(files, 'swap')
    if d is None:
        line('the swap', 'MISSING', where('swap'), False, 'W')
        return
    if d.get('missing'):
        line('the swap refused: missing', d.get('missing'), where('swap', 'missing'), False, 'W', 'nothing missing')
        return
    rows = d.get('slots') or []
    for r in rows:
        line('slot %s: picture, loaded, set, slot holds ours, parameter reads the picture' % r.get('slot'),
             [r.get('picture'), r.get('loaded'), r.get('set'), r.get('slot-holds-ours'), r.get('parameter-reads-the-loaded-picture'), r.get('left')],
             where('swap', 'slots'), r.get('set') is True and r.get('slot-holds-ours') is True and r.get('parameter-reads-the-loaded-picture') is True, 'W')
    line('slots changed', d.get('changed'), where('swap', 'changed'), d.get('changed') == 2, 'W', '2')
    if read:
        want = dict((s['slot'], short(s['colour'])) for s in read['slots'])
        crossed = [[r.get('slot'), r.get('colour-texture-before'), os.path.splitext(os.path.basename(str(r.get('picture'))))[0]] for r in rows]
        ok = len(crossed) == 2 and crossed[0][2] == want.get(crossed[1][0]) and crossed[1][2] == want.get(crossed[0][0])
        line('each slot shows the other slot\'s picture', crossed, where('swap', 'slots'), ok, 'W', 'slot 0 the picture of slot 1\'s texture, and the other way')
    if SECOND[0]:
        # After apply-same the swap sets the picture on the instances apply-same made: instance-made false is right there.
        line('instances: made by this word (false = the ones apply-same made, reused)', [[r.get('slot'), r.get('instance-made')] for r in rows], where('swap', 'slots'))
    st = at(files, 'state-swapped')
    slots = ((st or {}).get('hand') or {}).get('slots') or []
    line('state after the swap: ours, colour texture', [[s.get('slot'), s.get('ours'), s.get('colour-texture')] for s in slots] or 'MISSING', where('state-swapped', 'hand.slots'),
         len(slots) >= 2 and all(s.get('ours') is True for s in slots), 'W', 'every slot ours, showing a loaded picture')


def restore_section(files, read):
    head('6. restore: the game\'s materials back in the slots')
    d = at(files, 'restore')
    rows = (d or {}).get('restored')
    if not rows:
        line('the restore', 'MISSING' if d is None else 'nothing restored', where('restore', 'restored'), False, 'B')
        return
    for r in rows:
        line('slot %s: restored, colour texture as before' % r.get('slot'), [r.get('restored'), r.get('colour-texture-now'), r.get('colour-texture-as-before')],
             where('restore', 'restored'), r.get('restored') is True and r.get('colour-texture-as-before') is True, 'B', '[true, <texture>, true]')
    st = at(files, 'state-restored')
    slots = ((st or {}).get('hand') or {}).get('slots') or []
    got = [[s.get('slot'), s.get('ours'), s.get('material'), s.get('colour-texture')] for s in slots]
    ok = bool(slots) and all(s.get('ours') is False for s in slots)
    if read and ok:
        want = dict((s['slot'], [s['material'], short(s['colour'])]) for s in read['slots'])
        ok = all(want.get(s.get('slot')) == [s.get('material'), s.get('colour-texture')] for s in slots)
    line('state after the restore = the read before (material, colour texture)', got or 'MISSING', where('state-restored', 'hand.slots'), ok, 'B',
         'each slot as the read found it')


# ---------------------------------------------------------------- the third try (PLAN2 only)
CHECKER = []


def checker():
    """tools/check-puck-textures.py, loaded once by its path (its name has hyphens)."""
    if not CHECKER:
        spec = importlib.util.spec_from_file_location('check_puck_textures', os.path.join(HERE, 'check-puck-textures.py'))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        CHECKER.append(mod)
    return CHECKER[0]


def magnification_of(p):
    """(factor, per plane [across, down, share at two places in every 8 across, twin across], why) of a picture file;
    factor None when it cannot be read or every plane is flat. Numbers only: nothing of the picture is kept."""
    c = checker()
    try:
        with open(p, 'rb') as handle:
            info = c.read_png(handle.read())
    except (OSError, c.Bad) as problem:
        return None, {}, 'not read whole: %s' % str(problem)[:120]
    if info.get('pixels') is None:
        return None, {}, 'not read: %s' % info.get('why')
    mag = c.file_magnification(info)
    planes = {}
    for name, m in mag['planes'].items():
        a, d = m['across'], m['down']
        share = (a['numbers'].get('share-in-two-of') or {}).get(8) if a['numbers'] else None
        twin = a['numbers'].get('twin') if a['numbers'] else None
        planes[name] = [a['factor'], d['factor'], None if share is None else round(share, 2), None if twin is None else round(twin, 2)]
    return mag['factor'], planes, '' if mag['factor'] is not None else 'every plane flat'


def size_word(factor):
    if factor == 1:
        return 'at its own size (factor 1)'
    if factor is None:
        return 'no factor read'
    return 'enlarged %d times (factor %d)' % (factor, factor)


def full_size_section(files):
    head('4a. full-size: what the probe asked of the engine so that the textures are held at their full size (informational)')
    d = at(files, 'full-size')
    if d is None:
        line('the full-size reply', 'MISSING', where('full-size'), False, 'X')
        return
    if d.get('missing'):
        line('full-size refused: missing', d.get('missing'), where('full-size', 'missing'), False, 'X', 'nothing missing')
    f = d.get('full-size')
    if not isinstance(f, dict):
        line('the full-size field', 'MISSING', where('full-size', 'full-size'), False, 'X')
        return
    line('on, already, prestream seconds', [f.get('on'), f.get('already'), f.get('prestream-seconds')], where('full-size', 'full-size'))
    if 'cinematic-groups' in f:
        line('cinematic groups handed to the prestream (0: none, -1: every group)', f.get('cinematic-groups'), where('full-size', 'full-size.cinematic-groups'))
    line('kinds (read-int, read-float, command)', f.get('kinds'), where('full-size', 'full-size.kinds'))
    for label, v in sorted((f.get('variables-before') or {}).items()):
        line('variable %s before (int, float)' % label, v, where('full-size', 'full-size.variables-before'))
    for a in f.get('asked') or []:
        after, asked = a.get('after'), a.get('value')
        took = None
        if isinstance(after, list) and asked is not None:
            v = after[1] if len(after) > 1 and after[1] is not None else (after[0] if after else None)
            took = v is not None and float(v) == float(asked)
        line('variable %s asked: before, asked, after, set, why, TOOK' % a.get('variable'), [a.get('before'), asked, after, a.get('set'), a.get('why'), took],
             where('full-size', 'full-size.asked'))
    line('the fully-load fallback asked', f.get('fully-load-used-asked'), where('full-size', 'full-size.fully-load-used-asked'))
    for c in f.get('components') or []:
        line('component %s: flag kind, prestream kind, flag, prestream' % c.get('component'), [c.get('flag-kind'), c.get('prestream-kind'), c.get('flag'), c.get('prestream')],
             where('full-size', 'full-size.components'))
    if f.get('components-note'):
        line('components', f.get('components-note'), where('full-size', 'full-size.components-note'))
    for t in f.get('textures') or []:
        line('texture %s: fields before' % t.get('texture'), t.get('before'), where('full-size', 'full-size.textures'))
        line('texture %s: fields after' % t.get('texture'), t.get('after'), where('full-size', 'full-size.textures'))
        line('texture %s: facts' % t.get('texture'), t.get('facts'), where('full-size', 'full-size.textures'))
        seen = t.get('seen')
        if isinstance(seen, dict):
            line('texture %s: read-only fields before (cached bias, loading pending, cinematic in use, held until)' % t.get('texture'), seen.get('before'), where('full-size', 'full-size.textures'))
            line('texture %s: read-only fields after' % t.get('texture'), seen.get('after'), where('full-size', 'full-size.textures'))
            b, a = (seen.get('before') or {}).get('cached-lod-bias'), (seen.get('after') or {}).get('cached-lod-bias')
            if isinstance(b, (int, float)) and not isinstance(b, bool) and b > 0:
                line('texture %s: cached bias %s asked 0: TOOK' % (t.get('texture'), b), a == 0, where('full-size', 'full-size.textures'))
        for k in sorted(k for k in t if k.startswith('write-error-')):
            line('texture %s: %s' % (t.get('texture'), k), t.get(k), where('full-size', 'full-size.textures'))
    line('textures told to stay', f.get('textures-told-to-stay'), where('full-size', 'full-size.textures-told-to-stay'))


def early_section(files, pictures):
    head('4b. export-early: the copy some seconds after full-size, under runtime/puck-textures/original-early/ (informational)')
    d = at(files, 'export-early')
    if d is None:
        line('the early export', 'MISSING', where('export-early'))
        return
    if d.get('missing'):
        line('the early export refused: missing', d.get('missing'), where('export-early', 'missing'))
        return
    folder = os.path.join(os.path.dirname(pictures), 'original-early')
    line('folder, written, full size on', [d.get('folder'), d.get('written'), d.get('full-size-on')], where('export-early'))
    for r in d.get('files') or []:
        line('early export of %s: steps, return' % r.get('texture'), [r.get('steps'), r.get('export-return'), r.get('skipped')], where('export-early', 'files'))
        if r.get('seen') is not None:
            line('early export of %s: at the draw: cached bias, loading pending, cinematic in use, held until' % r.get('texture'), r.get('seen'), where('export-early', 'files'))
        if not r.get('file'):
            continue
        p = os.path.join(folder, r['file'])
        if not os.path.exists(p):
            line('early file %s' % r['file'], 'not there', 'runtime/puck-textures/original-early/')
            continue
        info = picture_row(p)
        line('early file %s' % r['file'], info, 'runtime/puck-textures/original-early/')
        factor, planes, why = magnification_of(p)
        line('early file %s: %s' % (r['file'], size_word(factor)), {'factor': factor, 'planes (across, down, share in 8, twin)': planes, 'why': why or None},
             'runtime/puck-textures/original-early/')


def own_size_section(files, pictures):
    head('4c. M: every file the export wrote into runtime/puck-textures/original/ at its own size (tools/check-puck-textures.py)')
    d = at(files, 'export')
    rows = [r for r in ((d or {}).get('files') or []) if r.get('file') and (r.get('steps') or {}).get('export') is True]
    if not rows:
        line('files the export wrote', 'none', where('export', 'files'), False, 'M', 'the files of the export, each read at its own size')
        return
    for r in rows:
        p = os.path.join(pictures, r['file'])
        if not os.path.exists(p):
            line('file %s: own size' % r['file'], 'MISSING', 'runtime/puck-textures/original/', False, 'M', 'there, factor 1')
            continue
        factor, planes, why = magnification_of(p)
        line('file %s: %s' % (r['file'], size_word(factor)), {'factor': factor, 'planes (across, down, share in 8, twin)': planes, 'why': why or None},
             'runtime/puck-textures/original/', factor == 1, 'M', 'factor 1 (at its own size)')


def full_off_section(files):
    head('4d. full-size-off: what full-size set, put back')
    d = at(files, 'full-size-off')
    f = (d or {}).get('full-size')
    if not isinstance(f, dict):
        line('the full-size-off reply', 'MISSING', where('full-size-off', 'full-size'), False, 'X')
        return
    held = f.get('held-until-now')
    line('what still held until now', held if held is not None else 'not given', where('full-size-off', 'full-size.held-until-now'))
    undone = f.get('undone')
    if not isinstance(undone, dict):
        line('put back', f.get('note') or 'MISSING', where('full-size-off', 'full-size.undone'), False, 'X', 'all-back true')
        return
    for v in undone.get('variables') or []:
        line('variable %s back to %s: done, now, as before' % (v.get('variable'), v.get('back-to')), [v.get('done'), v.get('now'), v.get('as-before')],
             where('full-size-off', 'full-size.undone.variables'))
    for c in undone.get('components') or []:
        line('component %s: flag off' % c.get('component'), c.get('off'), where('full-size-off', 'full-size.undone.components'))
    for t in undone.get('textures') or []:
        line('texture %s: put back, fields now' % t.get('texture'), [t.get('back'), t.get('now')], where('full-size-off', 'full-size.undone.textures'))
        if t.get('seen-now') is not None:
            line('texture %s: read-only fields now' % t.get('texture'), t.get('seen-now'), where('full-size-off', 'full-size.undone.textures'))
    line('variables after', f.get('variables-after'), where('full-size-off', 'full-size.variables-after'))
    line('all back', undone.get('all-back'), where('full-size-off', 'full-size.undone.all-back'), undone.get('all-back') is True, 'X',
         'true (else something full-size set was not put back)')


def same_section(files, read):
    head('5a. apply-same: each slot shows the exported picture of its OWN colour texture')
    d = at(files, 'same')
    if d is None:
        line('apply-same', 'MISSING', where('same'), False, 'W')
        return
    if d.get('missing'):
        line('apply-same refused: missing', d.get('missing'), where('same', 'missing'), False, 'W', 'nothing missing')
        return
    own = dict((s['slot'], short(s['colour'])) for s in (read or {}).get('slots') or [])
    sizes = dict((n, [t.get('width'), t.get('height')]) for n, t in ((read or {}).get('textures') or {}).items())
    rows = d.get('slots') or []
    for r in rows:
        tex = own.get(r.get('slot'))
        want = 'runtime/puck-textures/original/%s.png' % tex
        loaded = r.get('loaded') if isinstance(r.get('loaded'), dict) else {}
        size = [loaded.get('width'), loaded.get('height')]
        ok = (tex is not None and r.get('picture') == want and size == sizes.get(tex) and r.get('set') is True
              and r.get('slot-holds-ours') is True and r.get('parameter-reads-the-loaded-picture') is True)
        line('slot %s: picture, loaded size, set, slot holds ours, parameter reads the picture' % r.get('slot'),
             [r.get('picture'), size, r.get('set'), r.get('slot-holds-ours'), r.get('parameter-reads-the-loaded-picture'), r.get('instance-made'), r.get('left')],
             where('same', 'slots'), ok, 'W', '[%s, %s, true, true, true]' % (show(want), show(sizes.get(tex))))
    line('slots changed', d.get('changed'), where('same', 'changed'), d.get('changed') == 2, 'W', '2')


# ---------------------------------------------------------------- 7. pictures, the throw, the second entry
def pictures_section(files, logs, tag):
    head('7. The pictures of the screen (logs/shot-<tag>-*), the thrown puck and the disc, the second entry')
    shots = at(files, 'shots')
    asked = (shots or {}).get('asked') or []
    labels = [a[1] for a in asked if isinstance(a, list) and len(a) > 1]
    want = SHOTS2 if SECOND[0] else SHOTS
    line('pictures asked (labels)', labels or 'MISSING', where('shots', 'asked'), labels == want, 'X',
         show(want))
    files_ = sorted(os.path.basename(x) for x in glob.glob(os.path.join(logs, 'shot-%s-*' % tag)))
    line('picture files of this session (names; the owner looks at them)', files_ or 'none', 'logs/shot-%s-*' % tag, len(files_) >= len(want), 'X',
         'four' if SECOND[0] else 'three')
    w = at(files, 'watched')
    if w is None:
        line('the watch of the throw', 'MISSING', where('watched'), False, 'X')
    else:
        mats = materials_of(files, 'watched', 'watched-page-2')
        for k in ('flight', 'disc'):
            s = (w.get('subjects') or {}).get(k)
            if not s:
                line('%s: seen' % k, 'not seen (listed, not judged)', where('watched', 'subjects.' + k))
                continue
            for part in ('first', 'settled'):
                sub = s.get(part) or {}
                for mesh in sub.get('meshes') or []:
                    slots = [[short(p), short(colour_of(mats, p))] for p in mesh.get('slots') or []]
                    line('%s (%s, %s ms): mesh, slots (material, colour texture)' % (k, part, s.get('first-ms') if part == 'first' else s.get('settled-ms')),
                         [short(mesh.get('mesh-asset')), slots], where('watched', 'subjects.' + k))
        line('watch ended', (w.get('watch') or {}).get('why'), where('watched', 'watch.why'))
    r2 = at(files, 'read-2')
    hand = ((r2 or {}).get('subjects') or {}).get('hand') or {}
    mats = materials_of(files, 'read-2', 'read-2-page-2')
    slots = [[short(p), short(colour_of(mats, p))] for mesh in hand.get('meshes') or [] for p in mesh.get('slots') or []]
    line('second entry: the puck item\'s slots (material, colour texture)', slots or 'MISSING', where('read-2', 'subjects.hand'), bool(slots), 'X')
    for role in ('dispose-1', 'dispose-2'):
        d = at(files, role)
        line('%s: present, restored' % role, [d.get('present'), d.get('restored')] if d else 'MISSING', where(role), d is not None, 'X')


# ---------------------------------------------------------------- 8. the owner's things and the session's guards
def guards(logs, tag):
    head('8. The guards of the command (series file)')
    series = read_lines(os.path.join(logs, 'series-%s.txt' % tag))
    sep = [i for i, l in enumerate(series) if l.startswith('===== series started')]
    series = series[sep[-1]:] if sep else series

    def last(pattern):
        hits = [l for l in series if re.search(pattern, l)]
        return hits[-1] if hits else None
    for reading, pattern, good in (
            ('saved settings files as before the run', r'saved settings files (are byte for byte|DIFFER)', 'byte for byte as before the run'),
            ('mod\\candidate as before', r'mod\\candidate holds|MOD\\CANDIDATE DIFFERS', 'the same files as before the session'),
            ('the runner, the launcher and the readiness step as before', r'byte for byte as before the session|NOT PROVEN|COULD NOT BE TAKEN OUT|DIFFERS FROM BEFORE THE SESSION', 'byte for byte as before the session'),
            ('the launcher holds the two steps', r'the live launcher (puts|does not put)', 'the live launcher puts')):
        v = last(pattern)
        line(reading, v[v.find(' ') + 1:][:160] if v else 'MISSING', 'series-%s.txt' % tag, bool(v) and good in v and '!!!!!' not in v, 'X', good)
    alarms = [l[:160] for l in series if '!!!!!' in l]
    line('alarms in the series file', alarms or 'none', 'series-%s.txt' % tag, not alarms, 'X', 'none')


# ---------------------------------------------------------------- the route (through the stage 6 reader, as it is)
def route(logs, tag):
    try:
        spec = importlib.util.spec_from_file_location('stage6_reader', os.path.join(HERE, 'read-three-body-stage6.py'))
        s6 = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(s6)
    except Exception as problem:  # the rest is still printed
        return None, '?', 'the stage 6 reader could not be loaded: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    s6.s2.STEPS = STEPS
    run = s6.m.Run(logs, tag)
    try:
        letter, reason, launcher = s6.s2.outcome(run)
    except Exception as problem:
        letter, reason, launcher = '?', 'the reader could not decide the outcome: %s: %s' % (type(problem).__name__, str(problem)[:160]), []
    return (s6, run), letter, reason, launcher


def route_sections(handle, launcher):
    s6, run = handle
    before = s6.m.s0.marked
    try:
        s6.setup_steps(run, launcher, STEPS)
    except Exception as problem:
        line('section "setup"', 'ERROR: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    s6.m.guarded('owner', s6.m.owner, run)
    if 'S' in s6.FAILS:
        FAILS.add('S')
    other = s6.m.s0.marked - before
    if other and 'S' not in s6.FAILS:
        FAILS.add('X')
    MARKED[0] += other


ORDER = 'SREMWBX'
NAMES_OF = {'S': 'the setup did not install both steps', 'R': 'the read (the puck in hand, the colour parameter, the textures)',
            'E': 'the export (the files)', 'M': 'the files are not at their own size (or could not be read so)',
            'W': 'the way back (the swap)', 'B': 'back to the game\'s (the restore)', 'X': 'anything else (see the marked lines)'}


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    logs = os.path.join(ROOT, 'logs')
    pictures = os.path.join(ROOT, 'runtime', 'puck-textures', 'original')
    for flag in ('--logs', '--pictures'):
        if flag in argv:
            value = argv[argv.index(flag) + 1]
            args = [a for a in args if a != value]
            if flag == '--logs':
                logs = value
            else:
                pictures = value
    if not args:
        print(__doc__)
        return 2
    tag = args[0]
    second = use_plan(tag)
    handle, letter, reason, launcher = route(logs, tag)
    print('OUTCOME: %s  %s' % (letter, reason))
    determined = letter in ('A', 'B', 'C', 'D')
    if not determined:
        line('the outcome', letter, '(route)', False, 'X', 'one of A to D')
    files = replies(logs, tag)
    reached = letter in ('A', 'A?')
    sections = []
    if handle and reached:
        sections.append(('route', lambda: route_sections(handle, launcher)))
    sections.append(('numbering', lambda: numbering(logs, tag, files)))
    if reached:
        sections.append(('states', lambda: states(files)))
    holder = {}
    sections.append(('read', lambda: holder.__setitem__('read', read_section(files))))
    if second:
        sections.append(('full-size', lambda: full_size_section(files)))
        sections.append(('export-early', lambda: early_section(files, pictures)))
    sections.append(('export', lambda: export_section(files, logs, tag, pictures, list(((holder.get('read') or {}).get('textures') or {}).keys()))))
    if second:
        sections.append(('own-size', lambda: own_size_section(files, pictures)))
        sections.append(('full-size-off', lambda: full_off_section(files)))
        sections.append(('same', lambda: same_section(files, holder.get('read'))))
    sections.append(('swap', lambda: swap_section(files, holder.get('read'))))
    sections.append(('restore', lambda: restore_section(files, holder.get('read'))))
    sections.append(('pictures', lambda: pictures_section(files, logs, tag)))
    sections.append(('guards', lambda: guards(logs, tag)))
    for name, section in sections:
        try:
            section()
        except Exception as problem:  # the rest is still printed
            line('section "%s"' % name, 'ERROR: the reader could not read this section: %s: %s' % (type(problem).__name__, str(problem)[:160]), '(reader)', False, 'X')
    print()
    print('lines marked !!: %d' % MARKED[0])
    if letter != 'A':
        said, why = '-', "the route's outcome is %s, not A: nothing about the textures follows" % letter
    elif not FAILS and not MARKED[0]:
        said, why = 'Y', ('the puck\'s textures were read, written as pictures at their own size, shown as they are and crosswise from the files and put back'
                          if second else 'the puck\'s textures were read, written as pictures, shown crosswise from the files and put back')
    else:
        if not FAILS:
            FAILS.add('X')
        said = ''.join(x for x in ORDER if x in FAILS)
        why = 'failing: ' + '; '.join(NAMES_OF[x] for x in said)
    print('ANSWER: %s  %s' % (said, why))
    print('OUTCOME: %s  %s' % (letter, reason))
    return 0 if determined and said == 'Y' and MARKED[0] == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
