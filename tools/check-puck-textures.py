#!/usr/bin/env python3
"""Numbers about the puck's picture files under runtime/puck-textures.

The game writes its own puck textures into runtime/puck-textures/original (session threebody7b);
the owner paints copies with the same file names into alpha, beta and omega. This reader says
whether each file is a whole PNG, what it holds in numbers, and whether a painted copy still fits
its original (same width, height, bit depth, colour type; whether the see-through layer was kept).

It prints numbers only and writes nothing. The pictures stay where they are: runtime/ is
git-ignored, and nothing of them belongs in the repository, in logs/ or in a report.

Usage:
  python tools/check-puck-textures.py <project folder> [original] [alpha] [beta] [omega]
  python tools/check-puck-textures.py --self-test

Exit code 0: every file read is a whole PNG and every painted copy fits its original.
Exit code 1: something does not fit (each such line starts with "!!").  2: wrong call.
No dependency beyond Python's own library.
"""
import hashlib
import operator
import os
import struct
import sys
import zlib

SIG = b'\x89PNG\r\n\x1a\n'
TYPE_NAMES = {0: 'grey', 2: 'RGB', 3: 'palette', 4: 'grey+alpha', 6: 'RGBA'}
CHANNELS = {0: 1, 2: 3, 4: 2, 6: 4}
CHANNEL_NAMES = {1: ('grey',), 2: ('grey', 'alpha'), 3: ('red', 'green', 'blue'),
                 4: ('red', 'green', 'blue', 'alpha')}
FOLDERS = ('original', 'alpha', 'beta', 'omega')


class Bad(Exception):
    """The file is not a PNG this reader can take whole."""


def chunks(data):
    if data[:8] != SIG:
        raise Bad('not a PNG (the first eight bytes are not the PNG signature)')
    pos, n = 8, len(data)
    while pos < n:
        if pos + 8 > n:
            raise Bad('cut off inside a chunk header at byte %d' % pos)
        length, kind = struct.unpack('>I4s', data[pos:pos + 8])
        end = pos + 12 + length
        name = kind.decode('latin-1')
        if end > n:
            raise Bad('cut off inside the %s chunk at byte %d' % (name, pos))
        body = data[pos + 8:pos + 8 + length]
        crc = struct.unpack('>I', data[end - 4:end])[0]
        if zlib.crc32(kind + body) & 0xffffffff != crc:
            raise Bad('the %s chunk at byte %d fails its checksum' % (name, pos))
        yield kind, body
        pos = end
        if kind == b'IEND':
            return
    raise Bad('no end chunk: the file stops early')


def unfilter(raw, width, height, bpp):
    stride = width * bpp
    if len(raw) != height * (stride + 1):
        raise Bad('the picture data is %d bytes where %d rows of %d need %d'
                  % (len(raw), height, stride + 1, height * (stride + 1)))
    out = bytearray(height * stride)
    prev = bytearray(stride)
    pos = 0
    used = [0, 0, 0, 0, 0]
    for y in range(height):
        ft = raw[pos]
        pos += 1
        line = bytearray(raw[pos:pos + stride])
        pos += stride
        if ft > 4:
            raise Bad('row %d names filter %d, which PNG does not have' % (y, ft))
        used[ft] += 1
        if ft == 1:
            for i in range(bpp, stride):
                line[i] = (line[i] + line[i - bpp]) & 255
        elif ft == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 255
        elif ft == 3:
            for i in range(bpp):
                line[i] = (line[i] + (prev[i] >> 1)) & 255
            for i in range(bpp, stride):
                line[i] = (line[i] + ((line[i - bpp] + prev[i]) >> 1)) & 255
        elif ft == 4:
            for i in range(bpp):
                line[i] = (line[i] + prev[i]) & 255
            for i in range(bpp, stride):
                a = line[i - bpp]
                b = prev[i]
                c = prev[i - bpp]
                p = a + b - c
                pa = p - a if p >= a else a - p
                pb = p - b if p >= b else b - p
                pc = p - c if p >= c else c - p
                if pa <= pb and pa <= pc:
                    line[i] = (line[i] + a) & 255
                elif pb <= pc:
                    line[i] = (line[i] + b) & 255
                else:
                    line[i] = (line[i] + c) & 255
        out[y * stride:(y + 1) * stride] = line
        prev = line
    return out, used


def read_png(data, want_pixels=True):
    """Returns a dict: width, height, depth, ctype, interlace, pixels (or None), why (when None)."""
    head = None
    idat = []
    seen_end = False
    for kind, body in chunks(data):
        if kind == b'IHDR':
            if len(body) != 13:
                raise Bad('the header chunk is %d bytes, not 13' % len(body))
            w, h, depth, ctype, comp, flt, inter = struct.unpack('>IIBBBBB', body)
            head = {'width': w, 'height': h, 'depth': depth, 'ctype': ctype, 'interlace': inter}
        elif kind == b'IDAT':
            idat.append(body)
        elif kind == b'IEND':
            seen_end = True
    if head is None:
        raise Bad('no header chunk')
    if not seen_end:
        raise Bad('no end chunk: the file stops early')
    if not idat:
        raise Bad('no picture data chunk')
    head['pixels'] = None
    head['why'] = ''
    head['filters'] = None
    if head['ctype'] not in CHANNELS:
        head['why'] = 'a %s picture: the statistics are for grey, RGB and RGBA only' % TYPE_NAMES.get(head['ctype'], 'type-%d' % head['ctype'])
        return head
    if head['depth'] != 8:
        head['why'] = '%d bits a channel: the statistics are for 8 bits only' % head['depth']
        return head
    if head['interlace'] != 0:
        head['why'] = 'an interlaced picture: the statistics are for plain row order only'
        return head
    if not want_pixels:
        head['why'] = 'not asked for'
        return head
    try:
        raw = zlib.decompress(b''.join(idat))
    except zlib.error as e:
        raise Bad('the picture data does not unpack (%s)' % e)
    px, used = unfilter(raw, head['width'], head['height'], CHANNELS[head['ctype']])
    head['pixels'] = px
    head['filters'] = used
    return head


def channel_stats(px, ch):
    rows = []
    for c in range(ch):
        s = bytes(px[c::ch])
        rows.append({'min': min(s), 'max': max(s), 'mean': sum(s) / float(len(s)), 'distinct': len(set(s)),
                     'zero': s.count(0), 'full': s.count(255), 'n': len(s)})
    return rows


def sharpness(plane, w, h):
    """Numbers that tell a picture at its own size from one magnified out of a half-size copy.

    The engine's linear filter spreads every edge of a half-size picture over three steps of a
    quarter, a half and a quarter of its height when it magnifies it. So in a magnified picture no
    step between two neighbouring pixels is more than half the full range (127 of 255), and the
    steps at even and at odd places differ in size (energy ratio 2 at edges, up to 4 in noise).
    One step over 128 is therefore proof that the picture is not such a magnification; no such
    step proves nothing, and then the ratio is the only hint (near 1: own size).
    Returns a dict: across/down each {'max', 'over', 'ratio'}; ratio None when it cannot be formed.
    """
    sub, mul = operator.sub, operator.mul
    out = {}
    # across: pairs inside one row, by the parity of the left pixel's column
    mx = over = 0
    se = so = 0
    for y in range(h):
        r = plane[y * w:(y + 1) * w]
        e, o = r[0::2], r[1::2]
        de = list(map(sub, o, e))
        do = list(map(sub, e[1:], o))
        for d in (de, do):
            if d:
                m = max(max(d), -min(d))
                if m > mx:
                    mx = m
                if m > 128:
                    over += sum(1 for v in d if v > 128 or v < -128)
        se += sum(map(mul, de, de))
        so += sum(map(mul, do, do))
    ne, no_ = h * (w // 2), h * ((w - 1) // 2)
    ratio = None
    if se and so and ne and no_:
        r_ = (so / float(no_)) / (se / float(ne))
        ratio = r_ if r_ >= 1 else 1.0 / r_
    out['across'] = {'max': mx, 'over': over, 'ratio': ratio}
    # down: pairs of rows, by the parity of the upper row
    mx = over = 0
    sums = [0, 0]
    counts = [0, 0]
    for y in range(h - 1):
        d = list(map(sub, plane[(y + 1) * w:(y + 2) * w], plane[y * w:(y + 1) * w]))
        m = max(max(d), -min(d))
        if m > mx:
            mx = m
        if m > 128:
            over += sum(1 for v in d if v > 128 or v < -128)
        sums[y & 1] += sum(map(mul, d, d))
        counts[y & 1] += w
    ratio = None
    if sums[0] and sums[1] and counts[0] and counts[1]:
        r_ = (sums[1] / float(counts[1])) / (sums[0] / float(counts[0]))
        ratio = r_ if r_ >= 1 else 1.0 / r_
    out['down'] = {'max': mx, 'over': over, 'ratio': ratio}
    return out


def sharpness_line(label, sh):
    def part(d):
        return 'biggest step %d, steps over 128: %s, even/odd ratio %s' % (
            d['max'], format(d['over'], ','), ('%.2f' % d['ratio']) if d['ratio'] is not None else 'none')
    own = sh['across']['over'] > 0 and sh['down']['over'] > 0
    verdict = ('at its own size (a picture magnified from a smaller copy cannot step by more than 128)' if own
               else 'no step over 128 in both directions: this alone cannot tell whether it is at its own size')
    return ['      sharpness of %s, across: %s' % (label, part(sh['across'])),
            '      sharpness of %s, down:   %s' % (label, part(sh['down'])),
            '      -> %s' % verdict], own


def _bends(lines_):
    """Second differences of each line (a row or a column, as bytes): where they sit and how they pair."""
    sub, mul = operator.sub, operator.mul
    energy = [0] * 32   # by (position of the middle pixel) mod 32
    pair = [0, 0]       # sum of (d2[j+1] - d2[j])^2 for even j and for odd j
    total = 0
    step = 0            # the biggest step between two neighbours
    for line in lines_:
        d1 = list(map(sub, line[1:], line))
        if not any(d1):
            continue
        m = max(max(d1), -min(d1))
        if m > step:
            step = m
        d2 = list(map(sub, d1[1:], d1))        # d2[j] belongs to the pixel j + 1
        sq = list(map(mul, d2, d2))
        for r in range(32):
            s = sum(sq[(r - 1) % 32::32])
            if s:
                energy[r] += s
        dd = list(map(sub, d2[1:], d2))
        ddsq = list(map(mul, dd, dd))
        pair[0] += sum(ddsq[0::2])
        pair[1] += sum(ddsq[1::2])
        total += sum(sq)
    return energy, pair, total, step


def _factor(energy, pair, total, step):
    """(factor, numbers) from one direction's bends; factor None when the plane is flat that way."""
    if not total:
        return None, {}
    shares = {}
    for n in (4, 8, 16, 32):
        folded = [0] * n
        for r in range(32):
            folded[r % n] += energy[r]
        shares[n] = max(folded[q] + folded[(q + 1) % n] for q in range(n)) / float(total)
    low, high = min(pair), max(pair)
    twin = low / float(total)
    lopsided = (high / float(low)) if low else float('inf')
    numbers = {'share-in-two-of': shares, 'twin': twin, 'lopsided': lopsided, 'biggest-step': step}
    if step > 128:
        return 1, numbers            # proof: an enlargement cannot step by more than half the range
    if twin < 0.25 and lopsided >= 4:
        for n in (32, 16, 8, 4):
            if shares[n] >= 0.85:
                return n, numbers
        return 2, numbers
    return 1, numbers


def magnification(plane, w, h, every=4):
    """How many times a plane was enlarged by a linear filter: 1 (its own size), 2, 4, 8, 16 or 32.

    A plane enlarged N times is straight between the centres of the smaller picture's pixels. Its
    second difference along a row or a column is therefore zero except at the two pixels on either
    side of each such centre, and the two values there are equal. Read per direction:
      - a step of more than 128 between two neighbours: its own size, for certain (an enlargement
        spreads every edge over at least three steps of a quarter, a half and a quarter);
      - else the bends come as equal neighbours in one of the two pairings and not in the other
        (twin under 0.25, lopsided 4 or more): an enlargement; N is the largest of 32, 16, 8, 4 for
        which 85% or more of the bend energy sits at two neighbouring places in every N, else 2;
      - else its own size by this reading.
    MEASURED on the first export (session threebody7b): 97% at two places in every 8 with twin
    0.05 to 0.11, across and down, in the see-through layer and in both masks.
    Limits. Only a plane of plain values tells (a see-through layer, a mask): a colour plane stored
    as sRGB is bent between the centres too and showed the pattern at about half in that export,
    so a colour plane alone can hide an enlargement. An enlargement shows only where the picture
    has detail. A picture made of nothing but soft straight edges at the same columns in every row
    can be misread.
    Returns {'factor': the larger of the two directions or None for a flat plane, 'across', 'down'}.
    """
    across = _factor(*_bends(plane[y * w:(y + 1) * w] for y in range(0, h, every)))
    down = _factor(*_bends(plane[x::w] for x in range(0, w, every)))
    known = [f for f, _ in (across, down) if f is not None]
    return {'factor': max(known) if known else None,
            'across': {'factor': across[0], 'numbers': across[1]}, 'down': {'factor': down[0], 'numbers': down[1]}}


def file_magnification(info):
    """The enlargement of a read picture: the largest factor any of its varying planes shows.

    Returns {'factor': 1, 2, 4, ... or None (every plane flat), 'planes': {name: magnification(...)}}.
    """
    ch = CHANNELS[info['ctype']]
    planes = {}
    for c in range(ch):
        plane = bytes(info['pixels'][c::ch])
        if len(set(plane[::251])) < 2 and min(plane) == max(plane):
            continue
        planes[CHANNEL_NAMES[ch][c]] = magnification(plane, info['width'], info['height'])
    known = [m['factor'] for m in planes.values() if m['factor'] is not None]
    return {'factor': max(known) if known else None, 'planes': planes}


def magnification_lines(mag):
    lines = []
    for name, m in mag['planes'].items():
        parts = []
        for way in ('across', 'down'):
            d = m[way]
            if d['factor'] is None:
                parts.append('%s flat' % way)
            else:
                s = d['numbers']['share-in-two-of']
                parts.append('%s %d (biggest step %d; bend energy at two places in every 4: %.0f%%, 8: %.0f%%, 16: %.0f%%; twin %.2f, lopsided %.0f)'
                             % (way, d['factor'], d['numbers']['biggest-step'], 100 * s[4], 100 * s[8], 100 * s[16], d['numbers']['twin'],
                                min(d['numbers']['lopsided'], 999)))
        lines.append('      enlargement read from %s: %s' % (name if name != 'alpha' else 'the see-through layer', '; '.join(parts)))
    f = mag['factor']
    if f is None:
        lines.append('      -> every plane is flat: nothing to read an enlargement from')
    elif f == 1:
        lines.append('      -> at its own size by this reading')
    else:
        lines.append('      -> %s %d times enlargement of a smaller picture' % ('an' if f == 8 else 'a', f))
    return lines


def describe(path):
    """Returns (ok, lines, info). info is None when the file could not be read whole."""
    lines = []
    name = os.path.basename(path)
    try:
        with open(path, 'rb') as f:
            data = f.read()
    except OSError as e:
        return False, ['!! %s  cannot be opened (%s)' % (name, e.__class__.__name__)], None
    sha = hashlib.sha256(data).hexdigest()[:12]
    if not data:
        return False, ['!! %s  0 bytes: an empty file (the export opened it and wrote nothing)' % name], None
    try:
        info = read_png(data)
    except Bad as e:
        return False, ['!! %s  %s bytes  sha %s  NOT A WHOLE PNG: %s' % (name, format(len(data), ','), sha, e)], None
    info['sha'] = sha
    info['bytes'] = len(data)
    kind = TYPE_NAMES.get(info['ctype'], 'type-%d' % info['ctype'])
    lines.append('   %s  %s bytes  sha %s  %d x %d  %d-bit %s'
                 % (name, format(len(data), ','), sha, info['width'], info['height'], info['depth'], kind))
    if info['pixels'] is None:
        lines.append('      no statistics: %s' % info['why'])
        return True, lines, info
    ch = CHANNELS[info['ctype']]
    st = channel_stats(info['pixels'], ch)
    info['stats'] = st
    for c, row in enumerate(st):
        lines.append('      %-5s min %3d  max %3d  mean %6.1f  different values %3d'
                     % (CHANNEL_NAMES[ch][c], row['min'], row['max'], row['mean'], row['distinct']))
    colour = st[:ch - 1] if ch in (2, 4) else st
    if all(r['distinct'] == 1 for r in colour):
        lines.append('   !! one single colour over the whole picture (%s): a blank, not a texture'
                     % ', '.join(str(r['min']) for r in colour))
        return False, lines, info
    if ch in (2, 4):
        a = st[-1]
        lines.append('      see-through layer: %.1f%% of the pixels fully see-through (0), %.1f%% fully solid (255)'
                     % (100.0 * a['zero'] / a['n'], 100.0 * a['full'] / a['n']))
    info['own-size'] = {}
    planes = [(CHANNEL_NAMES[ch][1 if ch >= 3 else 0], 1 if ch >= 3 else 0)]
    if ch in (2, 4) and st[-1]['distinct'] > 1:
        planes.append(('the see-through layer', ch - 1))
    for label, c in planes:
        more, own = sharpness_line(label, sharpness(bytes(info['pixels'][c::ch]), info['width'], info['height']))
        lines.extend(more)
        info['own-size'][label] = own
    info['magnification'] = file_magnification(info)
    lines.extend(magnification_lines(info['magnification']))
    return True, lines, info


def compare(copy, orig):
    """Lines about a painted copy against its original; returns (ok, lines)."""
    lines = []
    ok = True
    for key, word in (('width', 'width'), ('height', 'height'), ('depth', 'bits a channel'), ('ctype', 'colour type')):
        if copy[key] != orig[key]:
            ok = False
            shown = (lambda v: TYPE_NAMES.get(v, v)) if key == 'ctype' else (lambda v: v)
            lines.append('   !! %s is %s where the original has %s' % (word, shown(copy[key]), shown(orig[key])))
    if not ok or copy['pixels'] is None or orig['pixels'] is None:
        return ok, lines
    ch = CHANNELS[copy['ctype']]
    n = copy['width'] * copy['height']
    for c in range(ch):
        a = bytes(copy['pixels'][c::ch])
        b = bytes(orig['pixels'][c::ch])
        diff = 0 if a == b else sum(map(operator.ne, a, b))
        label = CHANNEL_NAMES[ch][c]
        if label == 'alpha':
            if diff:
                lines.append('   !! the see-through layer differs from the original in %s of %s pixels (%.2f%%): '
                             'the game reads that layer, so a painting program that dropped or flattened it changes more than the colour'
                             % (format(diff, ','), format(n, ','), 100.0 * diff / n))
                ok = False
            else:
                lines.append('      see-through layer: the same as the original in every pixel')
        else:
            lines.append('      %-5s changed in %.2f%% of the pixels' % (label, 100.0 * diff / n))
    if copy['sha'] == orig['sha']:
        lines.append('      (byte for byte the original: not painted yet)')
    return ok, lines


def run(root, folders):
    base = os.path.join(root, 'runtime', 'puck-textures')
    if not os.path.isdir(base):
        print('!! no folder %s' % base)
        return 1
    bad = 0
    originals = {}
    for folder in folders:
        d = os.path.join(base, folder)
        if not os.path.isdir(d):
            print('%s: no such folder' % folder)
            continue
        names = sorted(os.listdir(d))
        pngs = [n for n in names if n.lower().endswith('.png')]
        others = [n for n in names if n not in pngs]
        print('%s: %d PNG file(s)%s' % (folder, len(pngs), (', and %d other entr%s' % (len(others), 'y' if len(others) == 1 else 'ies')) if others else ''))
        for n in others:
            print('   (not a .png name, left alone: %s)' % n)
        for n in pngs:
            ok, lines, info = describe(os.path.join(d, n))
            for line in lines:
                print(line)
            if not ok:
                bad += 1
            if folder == 'original':
                if info is not None:
                    originals[n.lower()] = info
                    factor = (info.get('magnification') or {}).get('factor')
                    if factor is not None and factor > 1:
                        print('   !! not the texture at its own size: the game drew it from a copy %d times smaller each way '
                              '(%d x %d), so it carries that much detail and no more'
                              % (factor, info['width'] // factor, info['height'] // factor))
                        bad += 1
            elif info is not None:
                orig = originals.get(n.lower())
                if orig is None:
                    print('   !! no original of this name in runtime/puck-textures/original: the game would not know which texture it replaces')
                    bad += 1
                else:
                    ok2, lines2 = compare(info, orig)
                    for line in lines2:
                        print(line)
                    if not ok2:
                        bad += 1
            if info is not None and folder != 'original':
                info['pixels'] = None
        if folder != 'original' and originals:
            missing = sorted(set(originals) - set(n.lower() for n in pngs))
            if missing:
                print('   no copy yet of: %s' % ', '.join(missing))
    print('RESULT: %s' % ('every file read is a whole PNG and fits' if bad == 0 else '%d line(s) marked !!' % bad))
    return 0 if bad == 0 else 1


# ---------------------------------------------------------------- self-test (in memory only)

def _filter_row(ft, line, prev, bpp):
    out = bytearray(len(line))
    for i in range(len(line)):
        a = line[i - bpp] if i >= bpp else 0
        b = prev[i]
        c = prev[i - bpp] if i >= bpp else 0
        x = line[i]
        if ft == 0:
            v = x
        elif ft == 1:
            v = x - a
        elif ft == 2:
            v = x - b
        elif ft == 3:
            v = x - ((a + b) >> 1)
        else:
            p = a + b - c
            pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
            pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
            v = x - pr
        out[i] = v & 255
    return out


def _chunk(kind, body):
    return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)


def _make_png(width, height, ctype, pixels, filters=(0, 1, 2, 3, 4), depth=8, interlace=0, split=3):
    bpp = CHANNELS[ctype]
    stride = width * bpp
    raw = bytearray()
    prev = bytearray(stride)
    for y in range(height):
        line = pixels[y * stride:(y + 1) * stride]
        ft = filters[y % len(filters)]
        raw.append(ft)
        raw += _filter_row(ft, line, prev, bpp)
        prev = line
    packed = zlib.compress(bytes(raw), 6)
    step = max(1, len(packed) // split)
    parts = [packed[i:i + step] for i in range(0, len(packed), step)]
    out = SIG + _chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, depth, ctype, 0, 0, interlace))
    for p in parts:
        out += _chunk(b'IDAT', p)
    return out + _chunk(b'IEND', b'')


def _noise(n, seed):
    out = bytearray(n)
    x = seed & 0xffffffff
    for i in range(n):
        x = (x * 1664525 + 1013904223) & 0xffffffff
        out[i] = (x >> 16) & 255
    return out


def self_test():
    passed = failed = 0

    def check(what, cond):
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print('FAILED: %s' % what)

    for ctype in (0, 2, 4, 6):
        bpp = CHANNELS[ctype]
        w, h = 37, 23
        px = _noise(w * h * bpp, 7 + ctype)
        # smooth stretches as well, so every filter has both small and wrapped differences
        for i in range(0, len(px) // 2):
            px[i] = (i * 3) & 255
        for filters in ((0,), (1,), (2,), (3,), (4,), (0, 1, 2, 3, 4), (4, 3, 2, 1, 0)):
            data = _make_png(w, h, ctype, px, filters)
            info = read_png(data)
            check('round trip type %d filters %s' % (ctype, filters), info['pixels'] == px)
            check('header type %d' % ctype, (info['width'], info['height'], info['depth'], info['ctype']) == (w, h, 8, ctype))
    w, h = 16, 8
    px = bytearray()
    for i in range(w * h):
        px += bytes((10, 200, i & 255, 0 if i < 32 else 255))
    info = read_png(_make_png(w, h, 6, px))
    st = channel_stats(info['pixels'], 4)
    check('red is one value', st[0]['min'] == 10 and st[0]['max'] == 10 and st[0]['distinct'] == 1)
    check('green mean', abs(st[1]['mean'] - 200.0) < 1e-9)
    check('blue distinct', st[2]['distinct'] == 128 and st[2]['min'] == 0 and st[2]['max'] == 127)
    check('alpha counts', st[3]['zero'] == 32 and st[3]['full'] == 96)
    good = _make_png(w, h, 6, px)
    for what, data in (('empty', b''), ('not a png', b'hello, not a picture'), ('cut', good[:len(good) // 2]),
                       ('no end', good[:-12]), ('bad checksum', good[:40] + bytes((good[40] ^ 1,)) + good[41:])):
        try:
            read_png(data)
            check('%s is refused' % what, False)
        except Bad:
            check('%s is refused' % what, True)
    info16 = read_png(_make_png(4, 4, 6, bytearray(64), depth=16))
    check('16-bit gives no pixels and says why', info16['pixels'] is None and '16 bits' in info16['why'])
    inter = read_png(_make_png(4, 4, 6, bytearray(64), interlace=1))
    check('interlaced gives no pixels and says why', inter['pixels'] is None and 'interlaced' in inter['why'])
    # compare: colour changed, see-through layer kept
    a = read_png(good)
    a['sha'] = 'a'
    painted = bytearray(px)
    for i in range(0, len(painted), 4):
        painted[i] = 99
    b = read_png(_make_png(w, h, 6, painted))
    b['sha'] = 'b'
    ok, lines = compare(b, a)
    check('a repaint that keeps the see-through layer fits', ok and any('red   changed in 100.00%' in l for l in lines) and any('the same as the original' in l for l in lines))
    flat = bytearray(px)
    for i in range(3, len(flat), 4):
        flat[i] = 255
    c = read_png(_make_png(w, h, 6, flat))
    c['sha'] = 'c'
    ok, lines = compare(c, a)
    check('a flattened see-through layer is marked', (not ok) and any(l.startswith('   !!') and '32 of 128' in l for l in lines))
    d = read_png(_make_png(8, 8, 6, bytearray(256)))
    d['sha'] = 'd'
    ok, lines = compare(d, a)
    check('another size is marked', (not ok) and any('width' in l for l in lines))
    e = read_png(_make_png(w, h, 2, bytearray(w * h * 3)))
    e['sha'] = 'e'
    ok, lines = compare(e, a)
    check('another colour type is marked', (not ok) and any('colour type is RGB where the original has RGBA' in l for l in lines))
    # sharpness: a picture at its own size against the same picture magnified from half size
    sw = sh_ = 64
    src = bytes(_noise(sw * sh_, 99))
    own = sharpness(src, sw, sh_)
    check('noise at its own size has steps over 128 both ways', own['across']['over'] > 0 and own['down']['over'] > 0)
    check('noise at its own size: even/odd ratio near 1', own['across']['ratio'] < 1.3 and own['down']['ratio'] < 1.3)

    def magnify(plane, w, h):
        # the engine's linear filter at twice the size: output pixel centres a quarter texel off the source's
        def axis(vals):
            n = len(vals)
            res = []
            for i in range(n):
                lo = vals[i - 1] if i else vals[0]
                hi = vals[i + 1] if i + 1 < n else vals[n - 1]
                res.append(0.25 * lo + 0.75 * vals[i])
                res.append(0.75 * vals[i] + 0.25 * hi)
            return res
        rows = [axis([plane[y * w + x] for x in range(w)]) for y in range(h)]
        cols = [axis([rows[y][x] for y in range(h)]) for x in range(2 * w)]
        return bytes(int(round(cols[x][y])) for y in range(2 * h) for x in range(2 * w))

    big = sharpness(magnify(src, sw, sh_), 2 * sw, 2 * sh_)
    check('the same noise magnified from half size has no step over 128', big['across']['over'] == 0 and big['down']['over'] == 0
          and big['across']['max'] <= 128 and big['down']['max'] <= 128)
    check('magnified: even/odd ratio well over 1', big['across']['ratio'] > 1.5 and big['down']['ratio'] > 1.5)
    lines_, own_ = sharpness_line('test', own)
    check('own size says so', own_ and 'at its own size' in lines_[2])
    lines_, own_ = sharpness_line('test', big)
    check('magnified does not claim own size', (not own_) and 'cannot tell' in lines_[2])
    flat = sharpness(bytes(64), 8, 8)
    check('a flat plane: no ratio, no step', flat['across']['ratio'] is None and flat['across']['max'] == 0 and flat['down']['over'] == 0)

    # enlargement: the factor read back from a plane enlarged N times as the engine's linear filter does it
    def enlarge(plane, w, h, n):
        def axis(vals):
            m = len(vals)
            res = []
            for x in range(m * n):
                u = (x + 0.5) / n - 0.5
                i0 = int(u // 1)
                f = u - i0
                a = vals[min(max(i0, 0), m - 1)]
                b = vals[min(max(i0 + 1, 0), m - 1)]
                res.append((1 - f) * a + f * b)
            return res
        rows = [axis([plane[y * w + x] for x in range(w)]) for y in range(h)]
        cols = [axis([rows[y][x] for y in range(h)]) for x in range(w * n)]
        return bytes(int(round(cols[x][y])) for y in range(h * n) for x in range(w * n))

    def linework(w, h):
        # mostly nothing, a few soft-edged lines: the shape of the see-through layer
        p = bytearray(w * h)
        for y in range(h):
            for x in range(w):
                for k, (cx, wd) in enumerate(((7.3, 1.2), (19.6, 2.0), (33.1, 0.8))):
                    d = abs((x if k != 1 else y) - cx)
                    v = max(0.0, min(1.0, wd + 0.5 - d))
                    p[y * w + x] = max(p[y * w + x], int(round(255 * v)))
        return bytes(p)

    def soften(plane, w, h):
        # each pixel with its neighbours (1 2 1 both ways), at 0.4 of the range: detail, but no step over 128
        def axis(vals):
            m = len(vals)
            return [(vals[max(i - 1, 0)] + 2 * vals[i] + vals[min(i + 1, m - 1)]) / 4.0 for i in range(m)]
        rows = [axis([plane[y * w + x] for x in range(w)]) for y in range(h)]
        cols = [axis([rows[y][x] for y in range(h)]) for x in range(w)]
        return bytes(int(round(0.4 * cols[x][y])) for y in range(h) for x in range(w))

    soft = soften(bytes(_noise(48 * 48, 5)), 48, 48)
    check('the soft noise has no step over 128', sharpness(soft, 48, 48)['across']['over'] == 0 and sharpness(soft, 48, 48)['down']['over'] == 0)
    sources = (('noise', bytes(_noise(48 * 48, 5)), 48, 48), ('soft noise', soft, 48, 48), ('line work', linework(48, 48), 48, 48))
    for label, srcp, w0, h0 in sources:
        got = magnification(srcp, w0, h0, every=1)
        check('%s at its own size reads 1' % label, got['factor'] == 1)
        # Soft detail enlarged 4 or 8 times bends by less than the rounding of 8 bits: not readable, not asserted.
        for n in ((2,) if label == 'soft noise' else (2, 4, 8)):
            got = magnification(enlarge(srcp, w0, h0, n), w0 * n, h0 * n, every=1)
            check('%s enlarged %d times reads %d (got %r)' % (label, n, n, got['factor']),
                  got['factor'] == n and got['across']['factor'] == n and got['down']['factor'] == n)
    check('a flat plane has no factor', magnification(bytes(64 * 64), 64, 64)['factor'] is None)
    rgba = bytearray()
    big = enlarge(linework(48, 48), 48, 48, 8)
    for v in big:
        rgba += bytes((90, 120, 60, v))
    info_ = read_png(_make_png(384, 384, 6, rgba, filters=(0,)))
    mag = file_magnification(info_)
    check('a picture whose see-through layer is enlarged 8 times reads 8', mag['factor'] == 8 and 'alpha' in mag['planes'] and 'red' not in mag['planes'])
    check('and says so', any('8 times enlargement' in l for l in magnification_lines(mag)))
    print('%d passed, %d failed' % (passed, failed))
    return 0 if failed == 0 else 1


def main(argv):
    if len(argv) == 2 and argv[1] == '--self-test':
        return self_test()
    if len(argv) < 2 or argv[1].startswith('-'):
        print(__doc__.strip())
        return 2
    folders = argv[2:] or list(FOLDERS)
    for f in folders:
        if f not in FOLDERS:
            print('unknown folder name %r (one of: %s)' % (f, ', '.join(FOLDERS)))
            return 2
    if 'original' not in folders:
        folders = ['original'] + list(folders)
    else:
        folders = ['original'] + [f for f in folders if f != 'original']
    return run(argv[1], folders)


if __name__ == '__main__':
    sys.exit(main(sys.argv))
