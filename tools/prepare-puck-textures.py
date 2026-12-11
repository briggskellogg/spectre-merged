#!/usr/bin/env python3
"""Plain copies of the puck's colour pictures for painting, and painted copies put back together.

The game's two colour textures of the puck carry two things in one file: the colour, and a
see-through layer that is not transparency but the line work (MEASURED 2026-12-10: 0 in 95% of the
pixels). A paint program shows such a file nearly empty and may throw away the colour under the
see-through pixels. So:

  split   runtime/puck-textures/original/<name>.png  ->  runtime/puck-textures/to-paint/<name>.png
          (the colour alone, no see-through layer) and to-paint/<name>-lines.png (the line layer as
          a grey picture). Only pictures whose see-through layer varies are split; the masks are
          plain pictures already. Refuses pictures that are enlargements of a smaller copy unless
          --even-if-soft is given. Also writes "READ ME.txt" beside the folders.
  merge   for alpha, beta, omega: <body>/<name>.png (the painted colour; its own see-through layer,
          if it has one, is ignored) plus the line layer (<body>/<name>-lines.png if there is one,
          else the original's)  ->  runtime/puck-textures/ready/<body>/<name>.png, the file the
          game loads. A picture with no painted copy is left out (the game's own stays).

Everything is read and written under runtime/puck-textures/ only (git-ignored); nothing of the
pictures goes anywhere else, and the replies here are numbers and names. An existing file is not
overwritten by split unless --again is given; merge always rebuilds its own ready/ files.

Usage:
  python tools/prepare-puck-textures.py <project folder> split [--again] [--even-if-soft]
  python tools/prepare-puck-textures.py <project folder> merge [alpha] [beta] [omega]
  python tools/prepare-puck-textures.py --self-test
Exit code 0: done with nothing marked "!!".  1: something marked.  2: wrong call.
"""
import importlib.util
import os
import shutil
import struct
import sys
import tempfile
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('check_puck_textures', os.path.join(HERE, 'check-puck-textures.py'))
chk = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(chk)

BODIES = ('alpha', 'beta', 'omega')
LINES = '-lines'
README = """The puck's pictures (written by the game itself; they stay in this folder)

original\\   the game's own textures, exactly as the game wrote them. Do not change these.
to-paint\\   plain copies to start from:
              <name>.png        the colour (this is what you recolour)
              <name>-lines.png  the line work as a grey picture (white = line). Leave it alone
                                unless you want to change the lines themselves.
alpha\\      your painted copies for Alpha (yellow), with the SAME file names as in to-paint
beta\\       the same for Beta (blue)
omega\\      the same for Omega (red)
ready\\      made by tools\\prepare-puck-textures.py from your copies; the game loads these.
             Do not edit them: they are rebuilt.

Keep the size (the same width and height as the copy you started from) and save as an ordinary
8-bit PNG (not indexed, not interlaced). Transparency in your file is ignored: the line layer
comes from <name>-lines.png (yours if you put one beside your painted copy, else the game's).
A picture you do not paint keeps the game's own look for that body.
"""


def write_png(path, w, h, ctype, pixels):
    """An 8-bit PNG without filtering, written beside its place first and then moved into it."""
    bpp = chk.CHANNELS[ctype]
    stride = w * bpp
    assert len(pixels) == h * stride, (len(pixels), h * stride)
    raw = b''.join(b'\x00' + bytes(pixels[y * stride:(y + 1) * stride]) for y in range(h))

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    data = (chk.SIG + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ctype, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))
    tmp = path + '.part'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)
    return len(data)


def load(path):
    """(info, None) or (None, why): a picture whose pixels this tool can take."""
    try:
        with open(path, 'rb') as f:
            data = f.read()
        info = chk.read_png(data)
    except (OSError, chk.Bad) as e:
        return None, 'cannot be read as a whole PNG (%s)' % e
    if info['pixels'] is None:
        return None, '%s: save it as an ordinary 8-bit PNG, not indexed, not interlaced' % info['why']
    return info, None


def colour_of(info):
    """The picture's colour as RGB bytes, whatever kind it is."""
    px, ch, n = info['pixels'], chk.CHANNELS[info['ctype']], info['width'] * info['height']
    out = bytearray(3 * n)
    if ch >= 3:
        out[0::3], out[1::3], out[2::3] = px[0::ch], px[1::ch], px[2::ch]
    else:
        out[0::3] = out[1::3] = out[2::3] = px[0::ch]
    return out


def see_through_of(info):
    """The see-through layer as bytes, or None when the picture has none."""
    ch = chk.CHANNELS[info['ctype']]
    return bytes(info['pixels'][ch - 1::ch]) if ch in (2, 4) else None


def grey_of(info):
    """A line picture as one plane: the grey itself, or the green of a colour picture."""
    ch = chk.CHANNELS[info['ctype']]
    return bytes(info['pixels'][(1 if ch >= 3 else 0)::ch])


def base_of(root):
    return os.path.join(root, 'runtime', 'puck-textures')


def colour_originals(base):
    """{file name: info} for the original pictures whose see-through layer varies; plus the lines printed."""
    found, lines, bad = {}, [], 0
    folder = os.path.join(base, 'original')
    if not os.path.isdir(folder):
        return found, ['!! no folder runtime/puck-textures/original'], 1
    for name in sorted(os.listdir(folder)):
        if not name.lower().endswith('.png'):
            continue
        info, why = load(os.path.join(folder, name))
        if info is None:
            lines.append('!! original/%s %s' % (name, why))
            bad += 1
            continue
        layer = see_through_of(info)
        if layer is None or min(layer) == max(layer):
            lines.append('   original/%s: a plain picture already (no see-through layer that varies); not split' % name)
            continue
        found[name] = info
    return found, lines, bad


def split(root, again=False, even_if_soft=False):
    base = base_of(root)
    found, lines, bad = colour_originals(base)
    for line in lines:
        print(line)
    out = os.path.join(base, 'to-paint')
    made = 0
    for name, info in found.items():
        factor = chk.file_magnification(info)['factor']
        if factor is not None and factor > 1 and not even_if_soft:
            print('!! original/%s is enlarged %d times from a smaller copy: not split (a soft picture is no start for painting); '
                  '--even-if-soft splits it all the same' % (name, factor))
            bad += 1
            continue
        os.makedirs(out, exist_ok=True)
        stem = name[:-4]
        w, h = info['width'], info['height']
        for target, ctype, pixels, what in ((stem + '.png', 2, colour_of(info), 'the colour'),
                                            (stem + LINES + '.png', 0, see_through_of(info), 'the line layer')):
            path = os.path.join(out, target)
            if os.path.exists(path) and not again:
                print('   to-paint/%s is there already: left as it is (--again writes it anew)' % target)
                continue
            size = write_png(path, w, h, ctype, pixels)
            made += 1
            print('   to-paint/%s  %s of original/%s  %d x %d  %s bytes%s'
                  % (target, what, name, w, h, format(size, ','), ('  (SOFT: enlarged %d times)' % factor) if factor and factor > 1 else ''))
    # The note speaks of to-paint: it is written only once that folder holds a picture.
    if os.path.isdir(out) and any(n.lower().endswith('.png') for n in os.listdir(out)):
        note = os.path.join(base, 'READ ME.txt')
        with open(note, 'w', encoding='ascii', newline='\r\n') as f:
            f.write(README)
        for body in BODIES:
            os.makedirs(os.path.join(base, body), exist_ok=True)
    print('RESULT: %d file(s) written into runtime/puck-textures/to-paint%s' % (made, '' if not bad else '; %d line(s) marked !!' % bad))
    return 0 if not bad else 1


def merge(root, bodies):
    base = base_of(root)
    found, lines, bad = colour_originals(base)
    for line in lines:
        if line.startswith('!!'):
            print(line)
    made = 0
    for body in bodies:
        src = os.path.join(base, body)
        dst = os.path.join(base, 'ready', body)
        if os.path.isdir(dst):
            for old in os.listdir(dst):
                if old.lower().endswith('.png'):
                    os.remove(os.path.join(dst, old))
        if not os.path.isdir(src):
            print('%s: no such folder' % body)
            continue
        print('%s:' % body)
        for name, orig in found.items():
            stem = name[:-4]
            painted_path = os.path.join(src, name)
            if not os.path.exists(painted_path):
                print('   %s: no painted copy; the game\'s own stays for this body' % name)
                continue
            painted, why = load(painted_path)
            if painted is None:
                print('!! %s/%s %s' % (body, name, why))
                bad += 1
                continue
            w, h = orig['width'], orig['height']
            if (painted['width'], painted['height']) != (w, h):
                print('!! %s/%s is %d x %d where the original is %d x %d: keep the size; not used'
                      % (body, name, painted['width'], painted['height'], w, h))
                bad += 1
                continue
            own = see_through_of(painted)
            if own is not None and own.count(0) * 2 >= len(own):
                print('!! %s/%s is see-through in %.0f%% of its pixels: it looks painted on the game\'s own file, and the colour under '
                      'see-through pixels may be lost; paint the plain copy from to-paint instead (used all the same)'
                      % (body, name, 100.0 * own.count(0) / len(own)))
                bad += 1
            layer, source = see_through_of(orig), 'the game\'s line layer'
            lines_path = os.path.join(src, stem + LINES + '.png')
            if os.path.exists(lines_path):
                mine, why = load(lines_path)
                if mine is None or (mine['width'], mine['height']) != (w, h):
                    print('!! %s/%s%s.png %s: the game\'s line layer is used instead'
                          % (body, stem, LINES, why or 'is %d x %d, not %d x %d' % (mine['width'], mine['height'], w, h)))
                    bad += 1
                else:
                    layer, source = grey_of(mine), 'your line layer (%s%s.png)' % (stem, LINES)
            rgb = colour_of(painted)
            n = w * h
            out = bytearray(4 * n)
            out[0::4], out[1::4], out[2::4], out[3::4] = rgb[0::3], rgb[1::3], rgb[2::3], layer
            os.makedirs(dst, exist_ok=True)
            size = write_png(os.path.join(dst, name), w, h, 6, out)
            made += 1
            was = colour_of(orig)
            same = rgb == was
            print('   ready/%s/%s  %d x %d  %s bytes  colour from %s/%s (%s), lines from %s'
                  % (body, name, w, h, format(size, ','), body, name, 'the same as the game\'s: not painted yet' if same else 'painted', source))
    print('RESULT: %d file(s) written into runtime/puck-textures/ready%s' % (made, '' if not bad else '; %d line(s) marked !!' % bad))
    return 0 if not bad else 1


def self_test():
    passed = failed = 0

    def check(what, cond):
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print('FAILED: %s' % what)

    root = tempfile.mkdtemp(prefix='puck-prepare-test-')
    try:
        base = base_of(root)
        os.makedirs(os.path.join(base, 'original'))
        w = h = 24
        noise = chk._noise(w * h * 4, 11)
        for i in range(3, len(noise), 4):                       # a see-through layer: mostly 0, some lines
            noise[i] = 255 if (i // 4) % 7 == 0 else (90 if (i // 4) % 11 == 0 else 0)
        write_png(os.path.join(base, 'original', 'T_Colour.png'), w, h, 6, noise)
        mask = chk._noise(w * h * 4, 12)
        for i in range(3, len(mask), 4):
            mask[i] = 255
        write_png(os.path.join(base, 'original', 'T_Mask.png'), w, h, 6, mask)
        check('a written picture reads back the same', chk.read_png(open(os.path.join(base, 'original', 'T_Colour.png'), 'rb').read())['pixels'] == noise)

        check('split is clean', split(root) == 0)
        names = sorted(os.listdir(os.path.join(base, 'to-paint')))
        check('split made the colour and the line picture of the colour texture only', names == ['T_Colour-lines.png', 'T_Colour.png'])
        colour, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        lines_, _ = load(os.path.join(base, 'to-paint', 'T_Colour-lines.png'))
        orig, _ = load(os.path.join(base, 'original', 'T_Colour.png'))
        check('the colour copy is RGB and equals the original colour', colour['ctype'] == 2 and colour['pixels'] == colour_of(orig))
        check('the line copy is grey and equals the see-through layer', lines_['ctype'] == 0 and bytes(lines_['pixels']) == see_through_of(orig))
        check('the read-me and the three body folders are there', os.path.exists(os.path.join(base, 'READ ME.txt'))
              and all(os.path.isdir(os.path.join(base, b)) for b in BODIES))
        before = os.path.getmtime(os.path.join(base, 'to-paint', 'T_Colour.png'))
        marker = bytearray(colour['pixels'])
        marker[0:3] = b'\x01\x02\x03'
        write_png(os.path.join(base, 'to-paint', 'T_Colour.png'), w, h, 2, marker)
        split(root)
        kept, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        check('split does not overwrite a file that is there', kept['pixels'] == marker)
        split(root, again=True)
        anew, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        check('split --again does', anew['pixels'] == colour_of(orig))

        # a painted copy: RGB, every red value changed
        painted = bytearray(colour_of(orig))
        for i in range(0, len(painted), 3):
            painted[i] = 200
        write_png(os.path.join(base, 'alpha', 'T_Colour.png'), w, h, 2, painted)
        check('merge is clean', merge(root, ['alpha', 'beta']) == 0)
        ready, _ = load(os.path.join(base, 'ready', 'alpha', 'T_Colour.png'))
        check('the ready file is RGBA with the painted colour and the game\'s line layer',
              ready['ctype'] == 6 and colour_of(ready) == painted and see_through_of(ready) == see_through_of(orig))
        check('a body with no painted copy gets no ready file', not os.path.exists(os.path.join(base, 'ready', 'beta', 'T_Colour.png')))
        check('the mask is never merged', not os.path.exists(os.path.join(base, 'ready', 'alpha', 'T_Mask.png')))

        # a line layer of the owner's own
        mine = bytes((i * 5) & 255 for i in range(w * h))
        write_png(os.path.join(base, 'alpha', 'T_Colour-lines.png'), w, h, 0, mine)
        merge(root, ['alpha'])
        ready, _ = load(os.path.join(base, 'ready', 'alpha', 'T_Colour.png'))
        check('the owner\'s line picture is used when there is one', see_through_of(ready) == mine and colour_of(ready) == painted)
        os.remove(os.path.join(base, 'alpha', 'T_Colour-lines.png'))

        # painted on the game's own file: marked, the see-through layer of the painted file ignored
        write_png(os.path.join(base, 'beta', 'T_Colour.png'), w, h, 6, noise)
        check('a mostly see-through painted file is marked', merge(root, ['beta']) == 1)
        ready, _ = load(os.path.join(base, 'ready', 'beta', 'T_Colour.png'))
        check('and still merged with the game\'s line layer', see_through_of(ready) == see_through_of(orig))

        # a painted RGBA file that is solid everywhere: fine, its own layer ignored
        solid = bytearray(noise)
        for i in range(3, len(solid), 4):
            solid[i] = 255
        write_png(os.path.join(base, 'omega', 'T_Colour.png'), w, h, 6, solid)
        check('a solid RGBA painted file is clean', merge(root, ['omega']) == 0)
        ready, _ = load(os.path.join(base, 'ready', 'omega', 'T_Colour.png'))
        check('its colour is used, the line layer is the game\'s', colour_of(ready) == colour_of(orig) and see_through_of(ready) == see_through_of(orig))

        # another size: refused, and the stale ready file is gone
        write_png(os.path.join(base, 'omega', 'T_Colour.png'), 8, 8, 2, bytearray(8 * 8 * 3))
        check('another size is marked', merge(root, ['omega']) == 1)
        check('and leaves no ready file behind', not os.path.exists(os.path.join(base, 'ready', 'omega', 'T_Colour.png')))

        # a soft original is refused by split
        soft_root = tempfile.mkdtemp(prefix='puck-prepare-soft-')
        try:
            sbase = base_of(soft_root)
            os.makedirs(os.path.join(sbase, 'original'))
            sw = 48 * 8
            small = bytearray(48 * 48)
            for y in range(48):
                for x in range(48):
                    small[y * 48 + x] = 255 if (x + 2 * y) % 13 < 2 else 0

            def enlarge(plane, n0, n):
                def axis(vals):
                    res = []
                    for x in range(n0 * n):
                        u = (x + 0.5) / n - 0.5
                        i0 = int(u // 1)
                        f = u - i0
                        res.append((1 - f) * vals[min(max(i0, 0), n0 - 1)] + f * vals[min(max(i0 + 1, 0), n0 - 1)])
                    return res
                rows = [axis([plane[y * n0 + x] for x in range(n0)]) for y in range(n0)]
                cols = [axis([rows[y][x] for y in range(n0)]) for x in range(n0 * n)]
                return bytes(int(round(cols[x][y])) for y in range(n0 * n) for x in range(n0 * n))
            big = enlarge(small, 48, 8)
            rgba = bytearray()
            for v in big:
                rgba += bytes((90, 120, 60, v))
            write_png(os.path.join(sbase, 'original', 'T_Soft.png'), sw, sw, 6, rgba)
            check('a soft original is refused by split', split(soft_root) == 1 and not os.path.exists(os.path.join(sbase, 'to-paint', 'T_Soft.png')))
            check('and split all the same when asked', split(soft_root, even_if_soft=True) == 0 and os.path.exists(os.path.join(sbase, 'to-paint', 'T_Soft.png')))
        finally:
            shutil.rmtree(soft_root, ignore_errors=True)

        # nothing outside runtime/puck-textures
        outside = []
        for folder, _, files in os.walk(root):
            for name in files:
                rel = os.path.relpath(os.path.join(folder, name), root).replace(os.sep, '/')
                if not rel.startswith('runtime/puck-textures/'):
                    outside.append(rel)
        check('nothing written outside runtime/puck-textures (%s)' % outside, not outside)
        check('no part file left behind', not any(n.endswith('.part') for _, _, fs in os.walk(root) for n in fs))
        del before
    finally:
        shutil.rmtree(root, ignore_errors=True)
    print('%d passed, %d failed' % (passed, failed))
    return 0 if failed == 0 else 1


def main(argv):
    if len(argv) == 2 and argv[1] == '--self-test':
        return self_test()
    if len(argv) < 3 or argv[2] not in ('split', 'merge'):
        print(__doc__.strip())
        return 2
    rest = argv[3:]
    if argv[2] == 'split':
        if any(a not in ('--again', '--even-if-soft') for a in rest):
            print(__doc__.strip())
            return 2
        return split(argv[1], again='--again' in rest, even_if_soft='--even-if-soft' in rest)
    if any(a not in BODIES for a in rest):
        print(__doc__.strip())
        return 2
    return merge(argv[1], list(rest) or list(BODIES))


if __name__ == '__main__':
    sys.exit(main(sys.argv))
